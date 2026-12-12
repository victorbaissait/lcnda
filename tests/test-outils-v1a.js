'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧰 Outils v1a : son (effets en plus, traitement par lot, fiche BWF), tableur (protection, liens, SOUNDEX / PHONETIQUE,
 * carte sans réseau, versions, formulaire, images, doublons approchants) et traitement de texte (numéros de ligne, renvois,
 * légendes numérotées, table des figures, concentration, objectif de mots, textes automatiques, protection et formulaires,
 * dictée sur l’appareil seulement).                                                       node tests/test-outils-v1a.js
 * Moteur dans Node, puis le navigateur (1440 px, puis 390 px en clair et en sombre) ; aucune erreur JS.
 * Le test fabrique ses sons, sa base et son serveur PHP dans un dossier temporaire, puis efface tout. V1A_SHOTS=dossier : captures.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0, proc = null, browser = null;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

/* ═════ 0. Sans navigateur : les fonctions du tableur, les textes automatiques ═════ */
const node = async () => {
    require(path.join(appRoot, 'assets/js/app-recherche-fr.js'));
    const S = require(path.join(appRoot, 'assets/js/app-tableur-engine.js'));
    require(path.join(appRoot, 'assets/js/app-tableur-fonctions-v1a.js'))(S);
    const wb = S.normalize({ sheets: [{ name: 'F', cells: {
        A1: { v: '=SOUNDEX("Durand")' }, A2: { v: '=SOUNDEX("Robert")' }, A3: { v: '=SOUNDEX("Ashcraft")' }, A4: { v: '=PHONETIQUE("Mazaud")' }, A5: { v: '=PHONETIQUE("Masaut")' },
        A6: { v: '=PHONETIQUE.PROCHE("Mazaud";"Mazeau")' }, A7: { v: '=LIEN_HYPERTEXTE("https://exemple.org";"site")' }, A8: { v: '=LIEN_HYPERTEXTE("javascript:alert(1)")' },
        A9: { v: '=IMAGE("media/acte.png";"Acte";"remplir")' }, A10: { v: '=IMAGE("https://exemple.org/x.png")' }, A11: { v: '=HYPERLINK("mailto:a@exemple.org")' } } }] });
    const c = new S.Calc(wb), v = r => { const p = S.parseAddr(r); return c.val(0, p[0], p[1]); };
    await t('moteur : SOUNDEX (Durand D653, Robert R163, Ashcraft A261)', () => assert.deepEqual([v('A1'), v('A2'), v('A3')], ['D653', 'R163', 'A261']));
    await t('moteur : PHONETIQUE (Mazaud = Masaut) et PHONETIQUE.PROCHE', () => { assert.equal(v('A4'), v('A5')); assert.ok(v('A4')); assert.equal(v('A6'), true); });
    await t('moteur : LIEN_HYPERTEXTE (lien sûr, javascript: refusé, nom anglais HYPERLINK)', () => {
        assert.ok(v('A7') instanceof S.SLink); assert.equal(v('A7').url, 'https://exemple.org'); assert.equal(v('A7').label, 'site');
        assert.ok(v('A8') instanceof S.SErr); assert.ok(v('A11') instanceof S.SLink);
    });
    await t('moteur : IMAGE (médiathèque seulement, ajustement)', () => { assert.ok(v('A9') instanceof S.SImage); assert.equal(v('A9').fit, 'cover'); assert.ok(v('A10') instanceof S.SErr); });
    await t('moteur : protection gardée par normalize / compact', () => {
        const w = S.normalize({ sheets: [{ name: 'F', cells: { A1: { v: 1 } }, protect: { on: true, open: ['B2:B4', 'zz'], hash: 'x' } }] });
        assert.deepEqual(w.sheets[0].protect, { on: true, open: ['B2:B4'], hash: '' }); assert.deepEqual(S.compact(w).sheets[0].protect, w.sheets[0].protect);
    });
    const T = require(path.join(appRoot, 'assets/js/heritage-traitement-texte-v1a.js'));
    await t('textes automatiques : « cad » + espace, pas au milieu d’un mot', () => {
        const L = T.AUTO0();
        assert.equal(T.autoMatch('je dis cad ', L).to, 'c’est-à-dire'); assert.equal(T.autoMatch('arcade ', L), null); assert.equal(T.autoMatch('a -> ', L).to, '→'); assert.equal(T.autoMatch('cad', L), null);
    });
    await t('réglages du document nettoyés (objectif, protection, numéros de ligne)', () => assert.deepEqual(T.cleanOpts({ goal: '500', protect: 'form', hash: 'x', lines: { on: 1, every: 7 }, autre: 1 }), { goal: 500, protect: 'form', lines: { on: true, every: 5, restart: 'page' } }));
};

let chromium = null;
for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({ chromium } = require(m)); break; } catch (_) { /* suivant */ } }
const phpPath = findPhp([devBundledPhp()]);
const shots = process.env.V1A_SHOTS || '';

function wav(file, dur, fn, sr = 44100) {
    const n = Math.round(dur * sr), b = Buffer.alloc(44 + n * 2);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    let s = 7; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 * 2 - 1; };
    for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, fn(i / sr, rnd))) * 32767), 44 + i * 2);
    fs.writeFileSync(file, b);
}
// une image PNG d’un pixel
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-outils-v1a-'));
    try {
        await node();
        if (!chromium || !phpPath) { console.log(`— navigateur sauté : ${!chromium ? 'Playwright' : 'PHP'} absent`); return; }
        const mediaDir = path.join(tmp, 'media'); fs.mkdirSync(mediaDir);
        const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
        wav(path.join(mediaDir, 'cassette.wav'), 3, (x, r) => 0.3 * Math.sin(2 * Math.PI * 220 * x) * Math.abs(Math.sin(2 * Math.PI * 1.1 * x)) + 0.02 * r());
        wav(path.join(mediaDir, 'disque.wav'), 3, (x, r) => 0.25 * Math.sin(2 * Math.PI * 440 * x) + 0.03 * r());
        fs.writeFileSync(path.join(mediaDir, 'acte.png'), PNG);
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $p = db();
            $p->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Louis','DURAND','male')");
            $p->exec("INSERT INTO places(name,latitude,longitude) VALUES('Paris',48.8566,2.3522)");
            $p->exec("INSERT INTO media(title,media_type,filename) VALUES('Cassette VALOMBRE','audio','cassette.wav')"); $a = (int) $p->lastInsertId();
            $p->exec("INSERT INTO media(title,media_type,filename) VALUES('Disque LACOMBE','audio','disque.wav')"); $b = (int) $p->lastInsertId();
            $p->exec("INSERT INTO media(title,media_type,filename) VALUES('Acte MAZAUD','image','acte.png')"); $img = (int) $p->lastInsertId();
            echo json_encode(['a' => $a, 'b' => $b, 'img' => $img]);`], { cwd: appRoot, encoding: 'utf8', env: envFor(tmp) });
        if (r.status !== 0) throw new Error(r.stderr || r.stdout);
        const ids = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
        const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
        const port = await freePort();
        proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(tmp), stdio: 'ignore' });
        const base = `http://127.0.0.1:${port}/`;
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        const exe = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
        browser = await chromium.launch({ ...(fs.existsSync(exe) ? { executablePath: exe } : {}), args: ['--autoplay-policy=no-user-gesture-required'] });
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
        const p = await ctx.newPage(); const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.audioFxPlus && window.LCNDA_EXT?._av && window.LCNDA_EXT?.openWorkbook && window.LCNDA_EXT?.openTextDoc && window.LCNDA_EXT?.sheetV1a && window.LCNDA_EXT?.textDocV1a && window.LCNDA_EXT?.textDocTools?._v1a, null, { timeout: 60000 });
        const shot = async name => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: path.join(shots, name) }); };
        const api = (action, body, get = false) => p.evaluate(async ({ action, body, get }) => { try { const r = get ? await window.LCNDA_APP.api(action, body || {}) : await window.LCNDA_APP.api(action, {}, { method: 'POST', body }); return { ok: true, r: r.result || r }; } catch (e) { return { ok: false, e: e.message }; } }, { action, body, get });
        const closeModals = () => p.evaluate(() => document.querySelectorAll('dialog.h-modal[open]').forEach(d => d.close()));

        /* ═════ 1. Son : chaque effet change vraiment le son ═════ */
        const m = await p.evaluate(async () => {
            const E = window.LCNDA_EXT.audioEngine, sr = 44100, out = {};
            const make = (dur, ch, fn) => { const n = Math.round(dur * sr), b = new AudioBuffer({ length: n, numberOfChannels: ch, sampleRate: sr }); for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = fn(i / sr, c, i); } return b; };
            const fx = (type, params = {}) => E.newFx(type, params);
            const run = (b, f) => E.renderRack(b, [f], { source: b });
            const rms = (d, a = 0, z = d.length) => { a = Math.floor(a); z = Math.floor(z); let s = 0; for (let i = a; i < z; i++) s += d[i] * d[i]; return Math.sqrt(s / Math.max(1, z - a)); };
            out.keys = ['declip', 'wow', 'drift', 'riaa', 'gate', 'echo', 'chorus', 'polarity', 'channels', 'midside'].filter(k => E.FX[k]);
            // saturé : une sinusoïde coupée à 0,5 → les plateaux disparaissent
            const clip = make(1, 1, x => Math.max(-0.5, Math.min(0.5, 0.9 * Math.sin(2 * Math.PI * 200 * x))));
            const flat = d => { let n = 0; for (let i = 1; i < d.length; i++) if (Math.abs(d[i]) > 0.3 && Math.abs(d[i] - d[i - 1]) < 1e-6) n++; return n; };
            const dc = await run(clip, fx('declip', { thr: 98, gain: -6 }));
            out.declip = [flat(clip.getChannelData(0)), flat(dc.getChannelData(0))];
            // pleurage : 440 Hz qui tangue de ±12 Hz à 1 Hz → la hauteur se stabilise
            let ph = 0; const wob = make(4, 1, (x, c, i) => { if (!i) ph = 0; ph += 2 * Math.PI * (440 + 12 * Math.sin(2 * Math.PI * 1 * x)) / sr; return 0.4 * Math.sin(ph); });
            const spread = d => { const ps = []; let last = -1; for (let i = sr; i < d.length - sr; i++) if (d[i - 1] < 0 && d[i] >= 0) { if (last >= 0) ps.push(i - last); last = i; } const mean = ps.reduce((a, b) => a + b, 0) / ps.length; return Math.sqrt(ps.reduce((a, b) => a + (b - mean) ** 2, 0) / ps.length); };
            const ww = await run(wob, fx('wow', { ref: 440, amount: 100 }));
            out.wow = [spread(wob.getChannelData(0)), spread(ww.getChannelData(0))];
            // dérive : vitesse 100 % → 80 % : le son s’allonge
            const tone = make(2, 1, x => 0.3 * Math.sin(2 * Math.PI * 300 * x));
            const dr = await run(tone, fx('drift', { start: 100, end: 80, mode: 'manual' }));
            out.drift = [tone.duration, dr.duration];
            // courbe RIAA sur un bruit blanc : plus de graves que d’aigus
            let s = 3; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 * 2 - 1; };
            const noise = make(2, 1, () => 0.2 * rnd());
            const lowHigh = b => { const d = b.getChannelData(0); let lo = 0, hi = 0, prev = 0; for (let i = 0; i < d.length; i++) { const l = prev + 0.02 * (d[i] - prev); prev = l; lo += l * l; hi += (d[i] - l) ** 2; } return lo / hi; };
            const ri = await run(noise, fx('riaa', { curve: 'riaa' }));
            out.riaa = [lowHigh(noise), lowHigh(ri)];
            // porte : le bruit entre deux phrases baisse, la phrase reste
            const sp = make(3, 1, (x) => (x > 1 && x < 2 ? 0.5 * Math.sin(2 * Math.PI * 300 * x) : 0) + 0.004 * rnd());
            const gt = await run(sp, fx('gate', { thr: -40, ratio: 20, floor: -40 }));
            out.gate = [rms(sp.getChannelData(0), 0, sr * 0.8), rms(gt.getChannelData(0), 0, sr * 0.8), rms(sp.getChannelData(0), sr * 1.2, sr * 1.8), rms(gt.getChannelData(0), sr * 1.2, sr * 1.8)];
            // écho : une impulsion revient 350 ms plus tard
            const imp = make(1.5, 1, (x, c, i) => (i < 200 ? 0.8 : 0));
            const ec = await run(imp, fx('echo', { delay: 350, fb: 30, mix: 60 }));
            out.echo = [rms(imp.getChannelData(0), sr * 0.34, sr * 0.4), rms(ec.getChannelData(0), sr * 0.34, sr * 0.4)];
            const ch = await run(tone, fx('chorus', {}));
            out.chorus = [ch.length === tone.length, rms(ch.getChannelData(0)) > 0.05, ch.getChannelData(0).some((v, i) => Math.abs(v - tone.getChannelData(0)[i]) > 0.01)];
            const st = make(0.5, 2, (x, c) => (c ? 0.1 : 0.4) * Math.sin(2 * Math.PI * 300 * x));
            const pol = await run(st, fx('polarity', { which: 'left' }));
            out.polarity = [pol.getChannelData(0)[100] === -st.getChannelData(0)[100], pol.getChannelData(1)[100] === st.getChannelData(1)[100]];
            const sw = await run(st, fx('channels', { op: 'swap', balance: 0 }));
            out.swap = Math.abs(sw.getChannelData(0)[100] - st.getChannelData(1)[100]) < 1e-6 && Math.abs(sw.getChannelData(1)[100] - st.getChannelData(0)[100]) < 1e-6;
            const ms = await run(st, fx('midside', { op: 'width', width: 0 }));
            out.mono = Math.abs(ms.getChannelData(0)[100] - ms.getChannelData(1)[100]) < 1e-6;
            // la fiche d’archive BWF dans un WAV exporté
            const P = window.LCNDA_EXT.audioFxPlus;
            P.setMeta?.({ title: 'Cassette VALOMBRE', people: ['Louis DURAND'] });
            const blob = await E.encode('wav', tone, { tags: { title: 'Cassette VALOMBRE' } });
            const info = P.readBwf(await blob.arrayBuffer());
            out.bwf = { chunks: info.chunks, desc: info.bext?.description, orig: info.bext?.originator, ver: info.bext?.version, loud: info.bext?.loudness, ixml: /<BWFXML>/.test(info.ixml || ''), bytes: info.dataBytes };
            out.encoders = typeof window.LCNDA_EXT.audioEncoders?.wav === 'function';
            return out;
        });
        await t('son : les 10 effets en plus sont dans le rack commun', () => assert.equal(m.keys.length, 10));
        await t('son : réparer un son saturé (plateaux redessinés)', () => assert.ok(m.declip[1] < m.declip[0] / 4, JSON.stringify(m.declip)));
        await t('son : pleurage corrigé (la hauteur ne tangue presque plus)', () => assert.ok(m.wow[1] < m.wow[0] * 0.6, JSON.stringify(m.wow)));
        await t('son : dérive de vitesse (100 → 80 % : plus long)', () => assert.ok(m.drift[1] > m.drift[0] * 1.08, JSON.stringify(m.drift)));
        await t('son : courbe RIAA (les graves remontent)', () => assert.ok(m.riaa[1] > m.riaa[0] * 2, JSON.stringify(m.riaa)));
        await t('son : porte de bruit (le silence baisse, la voix reste)', () => { assert.ok(m.gate[1] < m.gate[0] / 3, JSON.stringify(m.gate)); assert.ok(m.gate[3] > m.gate[2] * 0.7, JSON.stringify(m.gate)); });
        await t('son : écho, chorus', () => { assert.ok(m.echo[1] > m.echo[0] + 0.05, JSON.stringify(m.echo)); assert.deepEqual(m.chorus, [true, true, true]); });
        await t('son : phase, échange des voies, mid-side mono', () => { assert.deepEqual(m.polarity, [true, true]); assert.ok(m.swap); assert.ok(m.mono); });
        await t('son : WAV exporté avec sa fiche BWF (bext v2 + iXML)', () => {
            assert.ok(m.bwf.chunks.includes('bext') && m.bwf.chunks.includes('iXML') && m.bwf.chunks.includes('data'), JSON.stringify(m.bwf));
            assert.match(m.bwf.desc, /Cassette VALOMBRE/); assert.equal(m.bwf.orig, 'LCNDA'); assert.equal(m.bwf.ver, 2); assert.ok(Number.isFinite(m.bwf.loud)); assert.ok(m.bwf.ixml); assert.ok(m.encoders);
        });

        await t('son : traitement par lot → nouvelle version de chaque son, puis ↶', async () => {
            const res = await p.evaluate(async ({ a, b }) => {
                const P = window.LCNDA_EXT.audioFxPlus, E = window.LCNDA_EXT.audioEngine, A = window.LCNDA_APP;
                const media = [{ id: a, filename: 'cassette.wav', title: 'Cassette VALOMBRE' }, { id: b, filename: 'disque.wav', title: 'Disque LACOMBE' }, { id: 0, filename: 'notes.txt', title: 'pas un son' }];
                const r = await P.runBatch(media, [E.newFx('gate', {}), E.newFx('normalize', { peak: -1 })], { note: 'essai' });
                const after = await Promise.all([a, b].map(id => A.api('media_versions', { id })));
                await P.undoBatch(r);
                const back = await Promise.all([a, b].map(id => A.api('media_versions', { id })));
                return { done: r.done.length, errors: r.errors.length, ids: r.done.map(d => d.version_id), after: after.map(x => (x.versions || []).length), back: back.map(x => (x.versions || []).filter(v => r.done.some(d => d.version_id === v.id)).length) };
            }, ids);
            assert.equal(res.done, 2, JSON.stringify(res)); assert.equal(res.errors, 1); assert.ok(res.ids.every(Boolean)); assert.deepEqual(res.back, [0, 0], JSON.stringify(res));
        });
        await t('son : fenêtre « Autres effets » (choisir, régler, ▶) et fenêtre du lot', async () => {
            const got = p.evaluate(async () => { const E = window.LCNDA_EXT.audioEngine; const b = new AudioBuffer({ length: 44100, numberOfChannels: 1, sampleRate: 44100 }); const f = await window.LCNDA_EXT.audioFxPlus.pick({ buf: b }); return f && f.type; });
            await p.waitForSelector('dialog.h-modal[open] [data-fxp-type="echo"]', { timeout: 10000 });
            await p.click('dialog.h-modal[open] [data-fxp-type="echo"]');
            await p.click('dialog[open] [type=submit]');
            assert.equal(await got, 'echo');
            await p.evaluate(() => window.LCNDA_EXT.audioFxPlus.batchDialog({}));
            await p.waitForSelector('dialog[open] [data-fxl-rack]');
            assert.ok(await p.locator('dialog[open] [data-fxl-rack] li').count() >= 1);
            await shot('v1a-lot.png'); await closeModals();
        });

        /* ═════ 2. Tableur ═════ */
        const wbData = { sheets: [{ name: 'Relevé', cells: {
            A1: { v: 'Nom' }, B1: { v: 'Lieu' }, C1: { v: 'Lien' }, D1: { v: 'Clé' },
            A2: { v: 'MAZAUD' }, B2: { v: 'Paris' }, C2: { v: '=LIEN_HYPERTEXTE("https://exemple.org";"site")' }, D2: { v: '=PHONETIQUE(A2)' },
            A3: { v: 'Mazeau' }, B3: { v: 'Paris' }, C3: { v: '=IMAGE("media/acte.png";"Acte")' }, D3: { v: '=PHONETIQUE(A3)' },
            A4: { v: 'LACOMBE' }, B4: { v: 'Lyon' }, D4: { v: '=SOUNDEX("Durand")' },
            A5: { v: 'DURAND' }, B5: { v: 'Zzyzx-Inconnu' } } }] };
        const sv = await api('save_workbook', { name: 'Relevé VALOMBRE', data: wbData });
        const wid = sv.r?.id;
        await t('tableur : classeur d’essai enregistré', () => assert.ok(sv.ok && wid > 0, JSON.stringify(sv)));
        await p.evaluate(id => window.LCNDA_EXT.openWorkbook({ id }), wid);
        await p.waitForFunction(() => window.LCNDA_EXT.tableurInternals?.current?.wb?.sheets?.[0]?.name === 'Relevé', null, { timeout: 15000 });
        await p.waitForTimeout(300);
        const XE = (fn, arg) => p.evaluate(fn, arg);
        await t('tableur : PHONETIQUE, SOUNDEX, lien ↗ et image dans les cases', async () => {
            const o = await XE(() => { const E = window.LCNDA_EXT.tableurInternals.current, S = window.LCNDA_SHEET; const v = r => { const q = S.parseAddr(r); return E.calc.val(E.si, q[0], q[1]); }; return { d2: v('D2'), d3: v('D3'), d4: v('D4'), go: !!E.dlg?.querySelector('[data-xl-go]') || !!document.querySelector('[data-xl-go]'), img: !!document.querySelector('img.xl-img') }; });
            assert.equal(o.d2, o.d3); assert.equal(o.d4, 'D653'); assert.ok(o.go, 'bouton ↗'); assert.ok(o.img, 'image');
        });
        await t('tableur : protéger la feuille (sélection libre), cases verrouillées, enregistrée', async () => {
            await XE(() => { const E = window.LCNDA_EXT.tableurInternals.current; E.setSel(1, 1, 4, 1); E.run('v1a:protect'); });
            await p.waitForSelector('dialog.h-modal[open] [name=sel]'); await p.click('dialog.h-modal[open] [type=submit]'); await p.waitForTimeout(200);
            const o = await XE(() => { const E = window.LCNDA_EXT.tableurInternals.current, sh = E.S(), X = window.LCNDA_EXT;
                const locked = X.sheetGuard(E, sh, 'A2'), free = X.sheetGuard(E, sh, 'B2');
                E.begin('essai'); E.put(sh, 'A2', { v: 'X' }); E.put(sh, 'B2', { v: 'Tulle' }); E.commit(); E.render();
                return { prot: sh.protect, locked, free, a2: sh.cells.A2.v, b2: sh.cells.B2.v, cls: !!document.querySelector('.xl-locked, .xl-free') }; });
            assert.equal(o.prot.on, true); assert.deepEqual(o.prot.open, ['B2:B5']); assert.equal(o.locked, true); assert.equal(o.free, false);
            assert.equal(o.a2, 'MAZAUD'); assert.equal(o.b2, 'Tulle');
            await XE(() => window.LCNDA_EXT.tableurInternals.current.save());
            await p.waitForTimeout(400);
            const back = await api('workbook', { id: wid }, true);
            assert.equal(back.r.data.sheets[0].protect?.on, true, JSON.stringify(back.r.data.sheets[0].protect));
            await XE(() => window.LCNDA_EXT.tableurInternals.current.run('v1a:protect')); await p.waitForTimeout(200);
            assert.equal(await XE(() => !!window.LCNDA_EXT.tableurInternals.current.S().protect), false, 'protection ôtée');
        });
        await t('tableur : carte des lieux sans réseau (trouvés / non trouvés)', async () => {
            const g = await api('sheet_geocode', { names: 'Paris\nZzyzx-Inconnu' }, true);
            const it = g.r.items; assert.equal(it.length, 2); assert.ok(Number.isFinite(Number(it[0].lat)) && it[0].lat !== null, JSON.stringify(it)); assert.equal(it[1].lat, null);
            await XE(() => { const E = window.LCNDA_EXT.tableurInternals.current; E.setSel(1, 1, 1, 1, true); E.act = [1, 1]; E.run('v1a:map'); });
            await p.waitForSelector('dialog.h-modal[open] .h-mini-map, dialog.h-modal[open] [class*="map"]', { timeout: 15000 });
            assert.match(await p.textContent('dialog.h-modal[open]'), /Zzyzx/);
            await closeModals();
        });
        await t('tableur : saisie en formulaire (une ligne par écran)', async () => {
            await XE(() => { const E = window.LCNDA_EXT.tableurInternals.current; E.setSel(0, 0, 0, 0); E.act = [0, 0]; E.run('v1a:form'); });
            await p.waitForSelector('dialog.h-modal[open] [data-xf-c="0"]');
            const pos0 = await p.textContent('dialog.h-modal[open] [data-xf-pos]');
            await p.fill('dialog.h-modal[open] [data-xf-c="0"]', 'MAZAUD Jean'); await p.click('dialog.h-modal[open] [data-xf="next"]');
            const pos1 = await p.textContent('dialog.h-modal[open] [data-xf-pos]');
            assert.match(pos0, /1 .*4 .*ligne 2/, pos0); assert.notEqual(pos0, pos1);
            await closeModals(); await p.waitForTimeout(100);
            assert.equal(await XE(() => window.LCNDA_EXT.tableurInternals.current.S().cells.A2.v), 'MAZAUD Jean');
        });
        await t('tableur : doublons approchants (Mazaud ≈ Mazeau), fusion puis ↶', async () => {
            const sim = await XE(() => window.LCNDA_EXT.sheetV1a.similar('MAZAUD', 'Mazeau'));
            assert.ok(sim >= 90, String(sim));
            assert.deepEqual(await XE(() => window.LCNDA_EXT.sheetV1a.fuzzyGroups([['MAZAUD', 'Paris'], ['Mazeau', 'Paris'], ['LACOMBE', 'Lyon']], 85)), [[0, 1]]);
            await XE(() => { const E = window.LCNDA_EXT.tableurInternals.current, sh = E.S(); E.begin('x'); E.put(sh, 'A2', { v: 'MAZAUD' }); E.put(sh, 'B2', { v: 'Paris' }); E.commit(); E.setSel(0, 0, 4, 1); E.act = [0, 0]; E.run('v1a:fuzzy'); });
            await p.waitForSelector('dialog.h-modal[open] [data-xz-g="0"]');
            await p.check('dialog.h-modal[open] [data-xz-g="0"]'); await p.click('dialog.h-modal[open] [type=submit]'); await p.waitForTimeout(200);
            assert.equal(await XE(() => window.LCNDA_EXT.tableurInternals.current.S().cells.A3.v), 'LACOMBE');
            await XE(() => window.LCNDA_EXT.tableurInternals.current.run('undo')); await p.waitForTimeout(100);
            assert.equal(await XE(() => window.LCNDA_EXT.tableurInternals.current.S().cells.A3.v), 'Mazeau');
        });
        await t('tableur : versions (garder, lister, remettre, supprimer)', async () => {
            const v1 = await api('save_workbook_version', { workbook_id: wid, label: 'Avant tri', data: wbData });
            assert.ok(v1.ok, JSON.stringify(v1));
            const list = await api('workbook_versions', { workbook_id: wid }, true); assert.deepEqual(list.r.items.map(x => x.label), ['Avant tri']);
            const one = await api('workbook_version', { id: v1.r.id }, true); assert.equal(one.r.data.sheets[0].cells.A2.v, 'MAZAUD');
            const del = await api('delete_workbook_version', { id: v1.r.id }); assert.ok(del.ok);
            const rest = await api('restore_workbook_version', { version: del.r.version }); assert.ok(rest.ok);
            assert.equal((await api('workbook_versions', { workbook_id: wid }, true)).r.items.length, 1);
            await XE(() => window.LCNDA_EXT.tableurInternals.current.run('v1a:versions'));
            await p.waitForSelector('dialog[open] :text("Avant tri")', { timeout: 10000 });
            await closeModals(); await p.keyboard.press('Escape');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { if (!d.classList.contains('xl-dlg') && !d.querySelector('.xl')) d.close(); }));
        });
        await XE(() => { const E = window.LCNDA_EXT.tableurInternals.current; E.dirty = false; E.close?.(); });
        await p.waitForTimeout(300);
        await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));

        /* ═════ 3. Traitement de texte ═════ */
        const filler = Array.from({ length: 45 }, (_, i) => `<p data-st="normal">Paragraphe ${i + 1} : la famille MAZAUD habitait Valombre, près de la rivière, depuis plusieurs générations.</p>`).join('');
        const docHtml = `<h1 data-st="h1">Origines</h1>
            <p data-st="normal">Renvois : <span class="wp-field" data-field="xref" data-ref="cB" data-fmt="v-both" contenteditable="false">?</span>, <span class="wp-field" data-field="xref" data-ref="fn:n1" data-fmt="num" contenteditable="false">?</span>, <span class="wp-field" data-field="xref" data-ref="perdu" data-fmt="page" contenteditable="false">?</span>.</p>
            <p data-st="caption"><span class="wp-field" data-field="cap" data-fmt="fig" data-ref="cA" contenteditable="false">x</span> : Carte de Valombre</p>
            <p data-st="normal">Une note<sup class="wp-fn" data-fn="n1" data-kind="foot" data-note="Archives de Valombre">1</sup> ici.</p>
            <div class="wp-gen" data-gen="figs" contenteditable="false"></div>
            ${filler}
            <p data-st="caption"><span class="wp-field" data-field="cap" data-fmt="fig" data-ref="cB" contenteditable="false">x</span> : Acte LACOMBE</p>
            <p data-st="caption"><span class="wp-field" data-field="cap" data-fmt="tab" data-ref="cT" contenteditable="false">x</span> : Relevé</p>
            <p data-st="normal">Formulaire : <span class="wp-field" data-field="ff" data-fmt="text" data-ff="{&quot;l&quot;:&quot;Nom&quot;,&quot;o&quot;:[]}" contenteditable="false">[Nom]</span> fin</p>`;
        const sd = await api('save_textdoc', { name: 'Histoire VALOMBRE', data: { sections: [{ html: docHtml }], page: { w: 210, h: 297, m: { t: 25, r: 25, b: 25, l: 25 } }, header: { html: '' }, footer: { html: '' }, styles: [], comments: [], opts: { goal: 300, lines: { on: true, every: 5 } } } });
        await t('texte : réglages du document gardés par le serveur (opts)', async () => {
            assert.ok(sd.ok, JSON.stringify(sd));
            const back = await api('textdoc', { id: sd.r.id }, true);
            assert.deepEqual(back.r.data.opts, { goal: 300, lines: { on: true, every: 5, restart: 'page' } });
            assert.match(back.r.data.sections[0].html, /data-ref="cB"/);
        });
        await p.evaluate(id => window.LCNDA_EXT.openTextDoc({ id }), sd.r.id);
        await p.waitForSelector('dialog.wp-dlg[open] .wp-body'); await p.waitForTimeout(900);
        const ED = (fn, arg) => p.evaluate(fn, arg);
        await t('texte : légendes numérotées, renvois tenus à jour, table des figures', async () => {
            const o = await ED(() => { const ed = window.LCNDA_EXT.textDocKit.current; ed.layout(); const q = s => [...ed.secs[0].body.querySelectorAll(s)].map(x => x.textContent);
                return { caps: q('.wp-field[data-field="cap"]'), xr: q('.wp-field[data-field="xref"]'), gen: ed.secs[0].body.querySelector('.wp-gen[data-gen="figs"]').textContent, pages: ed.totalPages }; });
            assert.deepEqual(o.caps, ['Figure 1', 'Figure 2', 'Tableau 1']);
            assert.ok(o.pages >= 2, String(o.pages));
            assert.match(o.xr[0], /^voir Figure 2, page [2-9]$/); assert.equal(o.xr[1], 'note 1'); assert.match(o.xr[2], /renvoi introuvable/);
            assert.match(o.gen, /Table des figures/); assert.match(o.gen, /Figure 1 : Carte de Valombre/); assert.match(o.gen, /Figure 2 : Acte LACOMBE/);
        });
        await t('texte : numéros de ligne dans la marge (toutes les 5 lignes, chaque page)', async () => {
            const n = await ED(() => [...document.querySelectorAll('dialog.wp-dlg[open] .wpv-ln span')].map(s => Number(s.textContent)));
            assert.ok(n.length > 5, String(n.length)); assert.ok(n.every(x => x % 5 === 0)); assert.equal(n[0], 5);
            assert.equal(await ED(() => window.LCNDA_EXT.textDocKit.current.secs[0].body.querySelector('.wpv-ln')), null, 'jamais dans le texte');
        });
        await t('texte : objectif de mots dans la barre du bas, puis réglé par la fenêtre', async () => {
            await ED(() => window.LCNDA_EXT.textDocKit.current.paintStatus());
            assert.match(await p.textContent('dialog.wp-dlg[open] [data-wpv-goal]'), /\/ 300/);
            await ED(() => window.LCNDA_EXT.textDocKit.current.run('wpvgoal')); await p.waitForSelector('dialog.h-modal[open] [name=goal]');
            await p.fill('dialog.h-modal[open] [name=goal]', '5000'); await p.click('dialog.h-modal[open] [type=submit]'); await p.waitForTimeout(200);
            await ED(() => window.LCNDA_EXT.textDocKit.current.paintStatus());
            assert.match(await p.textContent('dialog.wp-dlg[open] [data-wpv-goal]'), /5\s?000/);
        });
        await t('texte : légende, renvoi et champ de formulaire insérés par leurs fenêtres', async () => {
            const at = () => ED(() => { const ed = window.LCNDA_EXT.textDocKit.current, b = ed.secs[0].body, last = b.lastElementChild; const r = document.createRange(); r.selectNodeContents(last); r.collapse(false); ed.lastRange = r; ed.lastBody = b; });
            await at(); await ED(() => window.LCNDA_EXT.textDocKit.current.run('wpvcap')); await p.waitForSelector('dialog.h-modal[open] [name=text]');
            await p.fill('dialog.h-modal[open] [name=text]', 'Photo DURAND'); await p.click('dialog.h-modal[open] [type=submit]'); await p.waitForTimeout(300);
            await at(); await ED(() => window.LCNDA_EXT.textDocKit.current.run('wpvxref')); await p.waitForSelector('dialog.h-modal[open] [name=to]');
            await p.selectOption('dialog.h-modal[open] [name=to]', 'cA'); await p.selectOption('dialog.h-modal[open] [name=fmt]', 'num'); await p.click('dialog.h-modal[open] [type=submit]'); await p.waitForTimeout(300);
            await at(); await ED(() => window.LCNDA_EXT.textDocKit.current.run('wpvff')); await p.waitForSelector('dialog.h-modal[open] [name=label]');
            await p.fill('dialog.h-modal[open] [name=label]', 'Prénom'); await p.click('dialog.h-modal[open] [type=submit]'); await p.waitForTimeout(300);
            const o = await ED(() => { const ed = window.LCNDA_EXT.textDocKit.current; ed.layout(); const b = ed.secs[0].body; return { caps: [...b.querySelectorAll('.wp-field[data-field="cap"]')].map(x => x.textContent), xr: [...b.querySelectorAll('.wp-field[data-field="xref"]')].map(x => x.textContent), ff: [...b.querySelectorAll('.wp-field[data-field="ff"]')].map(x => x.textContent) }; });
            assert.deepEqual(o.caps, ['Figure 1', 'Figure 2', 'Tableau 1', 'Figure 3']); assert.ok(o.xr.includes('voir Figure 1'), JSON.stringify(o.xr)); assert.deepEqual(o.ff, ['[Nom]', '[Prénom]']);
        });
        await t('texte : textes automatiques pendant la frappe (« cad » → « c’est-à-dire »)', async () => {
            await ED(() => { const ed = window.LCNDA_EXT.textDocKit.current, b = ed.secs[0].body, p0 = b.querySelectorAll('p')[0]; b.focus(); const r = document.createRange(); r.setStart(p0.firstChild, 0); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); });
            await p.keyboard.type('Voir cad ');
            assert.match(await ED(() => window.LCNDA_EXT.textDocKit.current.secs[0].body.querySelectorAll('p')[0].textContent), /^Voir c’est-à-dire Renvois/);
        });
        await t('texte : mode concentration (barres cachées, Échap pour sortir)', async () => {
            await ED(() => window.LCNDA_EXT.textDocKit.current.run('wpvfocus'));
            assert.ok(await ED(() => window.LCNDA_EXT.textDocKit.current.dlg.classList.contains('wpv-focus')));
            assert.equal(await p.isVisible('dialog.wp-dlg[open] .wp-tools'), false); assert.ok(await p.isVisible('[data-wpv-focus-x]'));
            await shot('v1a-concentration.png');
            await p.keyboard.press('Escape'); await p.waitForTimeout(100);
            assert.equal(await ED(() => window.LCNDA_EXT.textDocKit.current.dlg.classList.contains('wpv-focus')), false);
            assert.ok(await p.isVisible('dialog.wp-dlg[open]'), 'le document reste ouvert');
        });
        await t('texte : protection en lecture seule puis formulaire (seuls les champs changent)', async () => {
            await ED(() => window.LCNDA_EXT.textDocKit.current.run('wpvprotect')); await p.waitForSelector('dialog.h-modal[open] [name=mode]');
            await p.click('dialog.h-modal[open] [type=submit]'); await p.waitForTimeout(200);
            const o = await ED(() => { const ed = window.LCNDA_EXT.textDocKit.current, b = ed.secs[0].body, h = b.querySelector('h1');
                const ce = b.getAttribute('contenteditable'); h.textContent = 'Changé'; const ok = ed.commit(); return { ce, ok, h1: b.querySelector('h1').textContent, bar: !!ed.dlg.querySelector('[data-wpv-lockbar]'), mode: ed.doc.opts.protect }; });
            assert.deepEqual(o, { ce: 'false', ok: false, h1: 'Origines', bar: true, mode: 'read' });
            await ED(() => window.LCNDA_EXT.textDocKit.current.run('wpvprotect')); await p.waitForTimeout(200); // pas de mot de passe : ôtée d’un clic
            assert.equal(await ED(() => window.LCNDA_EXT.textDocKit.current.doc.opts.protect || ''), '');
            await ED(() => window.LCNDA_EXT.textDocKit.current.run('wpvprotect')); await p.waitForSelector('dialog.h-modal[open] [name=mode]');
            await p.check('dialog.h-modal[open] [name=mode][value=form]'); await p.fill('dialog.h-modal[open] [name=pw]', 'secret'); await p.click('dialog.h-modal[open] [type=submit]'); await p.waitForTimeout(300);
            await p.click('dialog.wp-dlg[open] .wp-field[data-field="ff"]'); await p.waitForSelector('dialog.h-modal[open] [name=v]');
            await p.fill('dialog.h-modal[open] [name=v]', 'MAZAUD'); await p.click('dialog.h-modal[open] [type=submit]'); await p.waitForTimeout(200);
            const f = await ED(() => { const ed = window.LCNDA_EXT.textDocKit.current, b = ed.secs[0].body; const h = b.querySelector('h1'); h.textContent = 'Encore'; ed.commit(); return { ff: b.querySelector('.wp-field[data-field="ff"]').textContent, h1: b.querySelector('h1').textContent, hash: /^[0-9a-f]{64}$/.test(ed.doc.opts.hash || '') }; });
            assert.deepEqual(f, { ff: 'MAZAUD', h1: 'Origines', hash: true });
            await ED(() => window.LCNDA_EXT.textDocKit.current.save()); await p.waitForTimeout(500);
            const back = await api('textdoc', { id: sd.r.id }, true);
            assert.equal(back.r.data.opts.protect, 'form'); assert.match(back.r.data.sections[0].html, /data-field="ff"[^>]*>MAZAUD</);
        });
        await t('texte : dictée seulement sur l’appareil (sinon, conseil de la dictée du système)', async () => {
            assert.ok(await p.isVisible('dialog.wp-dlg[open] [data-wpv-dict]'));
            await ED(() => { window.LCNDA_EXT.textDocKit.current.doc.opts.protect = ''; window.LCNDA_EXT.textDocV1a.applyLock(window.LCNDA_EXT.textDocKit.current); });
            await p.click('dialog.wp-dlg[open] [data-wpv-dict]'); await p.waitForTimeout(400);
            assert.equal(await ED(() => !!window.LCNDA_EXT.textDocKit.current._wpvRec), false, 'aucun service en ligne lancé');
        });
        await t('texte : les menus montrent les nouveaux outils', async () => {
            const txt = await p.textContent('dialog.wp-dlg[open] .wp-menus');
            for (const s of ['Légende numérotée', 'Renvoi', 'Champ de formulaire', 'Numéros de ligne', 'Mode concentration', 'Objectif de mots', 'Textes automatiques', 'Protéger le document', 'Dicter']) assert.ok(txt.includes(s), s);
        });

        /* ═════ 4. 390 px, clair et sombre : rien ne déborde ═════ */
        for (const theme of ['light', 'dark']) {
            await t(`390 px (${theme === 'dark' ? 'sombre' : 'clair'}) : fenêtres sans débordement`, async () => {
                await p.setViewportSize({ width: 390, height: 844 });
                await p.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                const over = [];
                const check = async name => { await p.waitForTimeout(250); const o = await p.evaluate(() => { const d = [...document.querySelectorAll('dialog.h-modal[open]')].pop(); if (!d) return { none: true }; const r = d.getBoundingClientRect(); const wide = [...d.querySelectorAll('*')].filter(x => { const b = x.getBoundingClientRect(); return b.width && (b.right > innerWidth + 1 || b.left < -1); }).slice(0, 3).map(x => x.className || x.tagName); return { left: r.left, right: r.right, sw: document.documentElement.scrollWidth, wide }; }); if (o.none || o.right > 391 || o.left < -1 || o.wide.length) over.push(`${name} ${JSON.stringify(o)}`); await shot(`v1a-${name}-${theme}.png`); await closeModals(); };
                for (const cmd of ['wpvauto', 'wpvlines', 'wpvff', 'wpvgoal', 'wpvxref']) { await ED(c => window.LCNDA_EXT.textDocKit.current.run(c), cmd); await p.waitForSelector('dialog.h-modal[open]', { timeout: 5000 }).catch(async () => over.push(`${cmd} : pas de fenêtre ` + await p.evaluate(() => { const e = window.LCNDA_EXT.textDocKit.current; return JSON.stringify({ closed: e.closed, conn: e.dlg?.isConnected, open: [...document.querySelectorAll('dialog[open]')].map(d => d.className), cur: !!e, toast: document.querySelector('.toast, [class*=toast]')?.textContent }); }))); await check(cmd); }
                await p.evaluate(() => window.LCNDA_EXT.audioFxPlus.batchDialog({})); await p.waitForSelector('dialog.h-modal[open] [data-fxl-rack]'); await check('lot');
                await p.evaluate(() => window.LCNDA_EXT.audioFxPlus.bwfDialog()); await p.waitForSelector('dialog.h-modal[open]'); await check('bwf');
                assert.deepEqual(over, []);
            });
        }
        await p.setViewportSize({ width: 1440, height: 950 }); await p.evaluate(() => { delete document.documentElement.dataset.theme; });
        await ED(() => { const ed = window.LCNDA_EXT.textDocKit.current; ed.dirty = false; ed.close(); });
        await t('aucune erreur dans la page', async () => assert.deepEqual(errors, []));
    } catch (e) { failed++; console.error('✗ préparation', e && e.stack || e); }
    finally {
        try { await browser?.close(); } catch (_) {}
        try { proc?.kill(); } catch (_) {}
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(failed ? `\n${failed} vérification(s) en échec (${passed} réussies).` : `\n${passed} vérifications réussies.`);
    process.exit(failed ? 1 : 0);
})();
