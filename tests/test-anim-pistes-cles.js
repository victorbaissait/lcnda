#!/usr/bin/env node
/* 🎞 Studio d'animation : pistes son (comme le Montage vidéo), images clés ◆ façon After Effects, aller-retour avec le Montage vidéo,
 * fenêtre « ⤓ Exporter le film ».
 *  · dans Node : courbes d'accélération, valeurs entre deux images clés, boucle, préréglages, animateurs de texte, pistes son
 *    (anciens films : musique + voix), sons en boucle dépliés pour le moteur son commun, vitesse d'une scène ;
 *  · dans le navigateur (serveur PHP, base fictive MAZAUD, LACOMBE, DURAND, VALOMBRE) :
 *    - 🔊 trois pistes (Musique, Voix, Bruitages), la musique de fond comme un son posé, un son de voix ; onde dessinée ;
 *      glisser (moment), tirer le bord (durée), changer de piste ; ✂ couper ; ↶ Annuler ; muet / solo ; courbe de volume ;
 *      le mélange (moteur son commun) : la musique baisse sous la voix, muet = silence de la piste, fondu au début ;
 *    - ◆ images clés sur le titre : position, opacité, rotation, échelle, couleur → vérifiées sur des images rendues (drawFrame, le même
 *      dessin que l'export) à des temps précis ; losanges sur la ligne de temps (glisser, menu : courbe « Rebond », double-clic : enlever) ;
 *      copier-coller ; chemin de mouvement sur l'aperçu ; texte ajouté avec machine à écrire ; préréglage ; enregistré et relu ;
 *    - 🎬 « Continuer dans le Montage vidéo » : le morceau garde le lien vers son film ; « ✎ Modifier l'animation » rouvre le Studio ;
 *      « Mettre à jour dans le montage » refait le film et remplace la source du morceau (le lien reste) ;
 *    - ⤓ Exporter le film : les 4 formats sur une ligne (2 × 2 à 390 px), des marges, rien de collé, clair et sombre.
 *   node tests/test-anim-pistes-cles.js   (SHOT=/dossier : captures, deviceScaleFactor 2) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOT = process.env.SHOT || '';

/* ═════ dans Node ═════ */
async function nodePart() {
    global.window = global;
    const F = require('../assets/js/heritage-anim-fx.js');
    const R = require('../assets/js/heritage-anim-render.js');
    await t('Node : courbes d’accélération (linéaire, douce, rebond, élastique, Bézier) et valeurs entre deux images clés', () => {
        const L = [{t: 0, v: 0, e: 'linear'}, {t: 1, v: 10}];
        assert.equal(F.valueAt(L, .5, 'x'), 5); assert.equal(F.valueAt(L, -1, 'x'), 0); assert.equal(F.valueAt(L, 2, 'x'), 10);
        assert.ok(F.valueAt([{t: 0, v: 0, e: 'ease'}, {t: 1, v: 10}], .2, 'x') < 2, 'douce : lente au départ');
        assert.equal(F.valueAt([{t: 0, v: 0, e: 'hold'}, {t: 1, v: 10}], .9, 'x'), 0, 'saut : reste');
        assert.ok(Math.abs(F.EASE.bounce(1) - 1) < 1e-9 && F.EASE.bounce(.5) > .7);
        assert.ok(F.EASE.elastic(.2) > 1, 'élastique : dépasse');
        const bz = F.bezier(.42, 0, .58, 1); assert.ok(Math.abs(bz(.5) - .5) < .01 && bz(.1) < .05, 'Bézier douce');
        assert.equal(F.valueAt([{t: 0, v: '#000000'}, {t: 1, v: '#ffffff'}], .5, 'color'), '#808080', 'couleur mélangée');
        assert.equal(F.valueAt([{t: .5, v: 3}, {t: 0, v: 1, e: 'linear'}], .25, 'x'), 2, 'dans l’ordre du temps');
    });
    await t('Node : applyKf → les valeurs de l’instant dans scene.els ; boucle ; parent ; tremble reproductible ; les diagrammes restent fixes', () => {
        const s = {type: 'title', dur: 4, els: {heading: {color: '#ff0000'}}, kf: {heading: {x: [{t: 0, v: -.2, e: 'linear'}, {t: .5, v: .2}], op: [{t: 0, v: 0, e: 'linear'}, {t: .25, v: 1}]}, dgTitle: {x: [{t: 0, v: 1}]}}};
        const a = F.applyKf(s, .25, 4);
        assert.ok(Math.abs(a.els.heading.dx) < 1e-9); assert.equal(a.els.heading.op, 1); assert.equal(a.els.heading.color, '#ff0000', 'le réglage fixe reste');
        assert.ok(!a.els.dgTitle, 'pas d’image clé dans le SVG d’un diagramme'); assert.equal(s.els.heading.dx, undefined, 'la scène n’est pas touchée');
        const plain = {type: 'title'}; assert.strictEqual(F.applyKf(plain, .5), plain, 'sans image clé : la scène telle quelle (le cache des images reste)');
        const lp = {kf: {k: {x: [{t: 0, v: 0, e: 'linear'}, {t: .2, v: 1}]}}, els: {k: {loop: 'cycle'}}};
        assert.ok(Math.abs(F.effAt(lp, 'k', .3, 1).dx - .5) < 1e-9, 'boucle : recommence');
        lp.els.k.loop = 'pingpong'; assert.ok(Math.abs(F.effAt(lp, 'k', .3, 1).dx - .5) < 1e-9 && Math.abs(F.effAt(lp, 'k', .35, 1).dx - .25) < 1e-9, 'aller-retour');
        const par = {kf: {a: {x: [{t: 0, v: .3}]}}, els: {b: {parent: 'a', dx: .1}}};
        assert.ok(Math.abs(F.effAt(par, 'b', .5, 1).dx - .4) < 1e-9, 'parent : suit');
        const w = {els: {a: {wiggle: {amp: .05, freq: 3}}}};
        assert.equal(F.effAt(w, 'a', .4, 5).dx, F.effAt(w, 'a', .4, 5).dx, 'tremble : la même image donne la même valeur'); assert.ok(Math.abs(F.effAt(w, 'a', .4, 5).dx) <= .05);
    });
    await t('Node : préréglages, animateurs de texte, éléments ajoutés et images dans la liste des éléments', () => {
        const s = {type: 'race', dur: 10, layers: [{id: 'x1', kind: 'text', text: 'Les DURAND\narrivent'}, {id: 'x2', kind: 'adjust'}], pics: [{id: 'p1', media: {title: 'Pierre MAZAUD'}}]};
        assert.ok(F.applyPreset(s, 'L:x1', 'slideL', .1, .1)); assert.equal(s.kf['L:x1'].x[0].v, -.6); assert.equal(s.kf['L:x1'].x[1].t, .2);
        assert.deepEqual(F.textPieces('ABCD', 'type', .5).map(l => l.map(p => p.s).join('')), ['AB']);
        assert.equal(F.textPieces('un deux trois', 'words', .4)[0].filter(p => p.a > 0 && p.s.trim()).length, 2);
        const keys = R.elementsOf(s, null, {all: true}).map(e => e.key);
        ['title', 'year', 'picture', 'L:x1', 'L:x2', 'pic:p1', 'caption'].forEach(k => assert.ok(keys.includes(k), k));
        assert.deepEqual(R.elementsOf({type: 'race'}).map(e => e.key), ['title', 'year', 'caption'], 'sans « all » : la liste d’avant');
    });
    await t('Node : pistes son — un ancien film (musique + voix) donne Musique (fond, en boucle) et Voix ; sons en boucle dépliés ; vitesse d’une scène', () => {
        const old = {music: {media: {filename: 'm.wav'}, vol: .7, fadeIn: 2, fadeOut: 3, loop: true}, voices: [{media: {filename: 'v.wav'}, at: 2, vol: 1, len: 3}]};
        const plan = F.audioPlan(old, 20, {'m.wav': 6, 'v.wav': 2.5});
        assert.deepEqual(plan.map(x => x.track.id), ['music', 'voice', 'sfx']);
        assert.equal(plan[0].clips[0].bg, true); assert.equal(plan[0].clips[0].len, 20); assert.equal(plan[1].clips[0].len, 2.5, 'pas plus long que le son');
        const tr = F.engineTracks(plan, {'m.wav': 6, 'v.wav': 2.5}, 20);
        assert.equal(tr[0].clips.length, 4, 'la musique de 6 s dépliée sur 20 s'); assert.ok(Math.abs(tr[0].clips.reduce((a, c) => a + c.dur, 0) - 20) < 1e-6);
        assert.equal(tr[0].clips[0].fadeIn, 2); assert.equal(tr[0].clips[3].fadeOut, 3);
        const two = {voices: [{id: 'a', track: 'sfx', media: {filename: 'v.wav'}, at: 0, len: 1, env: [{t: 0, v: 1}, {t: 1, v: 0}]}]};
        const t2 = F.engineTracks(F.audioPlan(two, 5, {'v.wav': 2}), {'v.wav': 2}, 5); assert.equal(t2[2].clips.length, 1); assert.ok(t2[2].auto.vol.length >= 2, 'la courbe de volume du son');
        assert.equal(R.durOf({dur: 10, speed: 2}), 5); assert.equal(R.durOf({dur: 10}), 10);
    });
}

(async () => {
    await nodePart();
    delete global.window;
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-animae-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$ty = fn($s) => (int) $pdo->query("SELECT id FROM event_types WHERE slug='$s' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,latitude,longitude) VALUES(1,'Tulle',45.27,1.77),(2,'Paris',48.86,2.35)");
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,?,'deceased',?)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)");
foreach ([[1,'Pierre','MAZAUD','male',1880,1940],[2,'Marie','LACOMBE','female',1885,1950],[3,'Jean','DURAND','male',1910,1980],[4,'Rose','VALOMBRE','female',1912,1990]] as [$id,$f,$l,$g,$b,$d]) { $ins->execute([$id,$f,$l,$g,$id === 3 ? 1 : 0]); $ev->execute([$id,$ty('birth'),$b,(string)$b,1]); $ev->execute([$id,$ty('death'),$d,(string)$d,2]); }
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
    const errs = [];
    const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|arcgis|openstreetmap|ERR_NAME|ERR_INTERNET/i.test(m.text())) errs.push('console : ' + m.text()); }); };
    const ready = p => p.waitForFunction(() => window.LCNDA_EXT?.openAnimStudio && window.LCNDA_EXT?.animExport && window.LCNDA_EXT?.animFx && window.LCNDA_EXT?.audioEngine && window.LCNDA_APP?.state?.csrf, null, {timeout: 40000});
    const tools = p => p.evaluate(() => {
        /** une image du film par le même dessin que l'export : les pixels proches d'une couleur → leur nombre, leur centre, leur cadre */
        window.__px = async (proj, tt, rgb, W = 640, H = 360) => {
            const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently: true});
            await window.LCNDA_EXT.animRender.drawFrame(g, proj, tt, W, H); const d = g.getImageData(0, 0, W, H).data; let n = 0, sx = 0, sy = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
            for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - rgb[0]) < 50 && Math.abs(d[i + 1] - rgb[1]) < 50 && Math.abs(d[i + 2] - rgb[2]) < 50) { const x = (i / 4) % W, y = Math.floor(i / 4 / W); n++; sx += x; sy += y; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
            return {n, cx: n ? sx / n : -1, cy: n ? sy / n : -1, w: n ? x1 - x0 : 0, h: n ? y1 - y0 : 0};
        };
        /** un son WAV (sinus), rangé dans les médias */
        window.__wav = async (name, sec, freq, amp = .5) => {
            const sr = 16000, n = Math.round(sr * sec), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
            w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
            for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin(2 * Math.PI * freq * i / sr) * 32767 * amp), true);
            const it = await window.LCNDA_MEDIA_PICKER.importMediaFile(new File([b], name, {type: 'audio/wav'}), ['audio']);
            return {id: Number(it.id), filename: it.filename, title: name.replace(/\.wav$/, '')};
        };
        /** un son « clic » (un battement toutes les « every » secondes) */
        window.__clicks = async (name, sec, every) => {
            const sr = 16000, n = Math.round(sr * sec), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
            w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
            for (let i = 0; i < n; i++) { const ph = (i / sr) % every, e = ph < .06 ? Math.exp(-ph * 60) : 0; v.setInt16(44 + i * 2, Math.round(Math.sin(2 * Math.PI * 180 * i / sr) * 30000 * e), true); }
            const it = await window.LCNDA_MEDIA_PICKER.importMediaFile(new File([b], name, {type: 'audio/wav'}), ['audio']);
            return {id: Number(it.id), filename: it.filename, title: name.replace(/\.wav$/, '')};
        };
        /** la force d'une fréquence dans un morceau du mélange (Goertzel) */
        window.__tone = (buf, a, z, f) => { const d = buf.getChannelData(0), sr = buf.sampleRate, i0 = Math.round(a * sr), i1 = Math.min(d.length, Math.round(z * sr)), w = 2 * Math.PI * f / sr, c = 2 * Math.cos(w); let s1 = 0, s2 = 0; for (let i = i0; i < i1; i++) { const s0 = d[i] + c * s1 - s2; s2 = s1; s1 = s0; } return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) / Math.max(1, i1 - i0); };
    });
    const D = p => p.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.__anim.P.data)));
    const settle = async p => { await p.evaluate(() => window.LCNDA_EXT.__anim.draw()); await sleep(250); };
    const setVal = (p, sel, v) => p.evaluate(([s, x]) => { const r = document.querySelector(s); r.value = String(x); r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }, [sel, v]);
    const at = (p, tt) => p.evaluate(tt => { window.LCNDA_EXT.__anim.t = tt; window.LCNDA_EXT.__anim.paintPane(); return window.LCNDA_EXT.__anim.draw(); }, tt);
    const box = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); e.scrollIntoView({block: 'nearest', inline: 'nearest'}); const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; }, sel);
    const drag = async (p, sel, dx, dy = 0, from = 'center') => { const b = await box(p, sel); const x = from === 'right' ? b.x + b.width - 3 : b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, {steps: 4}); await p.mouse.move(x + dx, y + dy, {steps: 4}); await p.mouse.up(); await sleep(250); };
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: SHOT ? 2 : 1});
        const p = await ctx.newPage(); watch(p);
        await p.goto(base); await ready(p); await tools(p);
        const mus = await p.evaluate(() => window.__wav('musique-valombre.wav', 3, 440, .4)), voix = await p.evaluate(() => window.__wav('voix-mazaud.wav', 1.2, 1000, .6));

        await t('🔊 trois pistes (Musique, Voix, Bruitages) ; la musique de fond est un son posé ; un son de voix ; ondes dessinées', async () => {
            await p.evaluate(([m]) => window.LCNDA_EXT.openAnimStudio({template: ''}), [mus]);
            await p.waitForSelector('.an-dlg [data-an-tl]');
            await p.evaluate(([m, v]) => { const A = window.LCNDA_EXT.__anim, d = A.P.data; d.scenes[0].dur = 6; d.scenes[0].title = 'La famille VALOMBRE'; d.quality = 240; d.fps = 10;
                d.music = {media: m, vol: .7, fadeIn: 0, fadeOut: 0, loop: true, duck: true, duckLevel: .2, start: 0}; d.voices = [{id: 'vx', track: 'voice', media: v, at: 3, in: 0, len: 1.2, vol: 1}]; A.changed(); A.tab('son'); }, [mus, voix]);
            await sleep(1500);
            const rows = await p.$$eval('.an-dlg [data-an-atrk]', l => l.map(x => [x.dataset.anAtrk, x.querySelectorAll('[data-an-clip]').length]));
            assert.deepEqual(rows, [['music', 1], ['voice', 1], ['sfx', 0]]);
            const ink = await p.evaluate(() => { const c = document.querySelector('.an-dlg [data-an-wave="vx"]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
            assert.ok(ink > 50, `l’onde de la voix est dessinée (${ink} pixels)`);
            assert.ok(await p.$('.an-dlg [data-an-tab="son"].is-active'), 'onglet 🔊 Son');
        });

        await t('🔊 glisser un son (moment), tirer son bord (durée), le passer sur la piste Bruitages ; ✂ couper ; ↶ Annuler', async () => {
            const tw = (await p.locator('.an-dlg [data-an-atrk="voice"]').boundingBox()).width;
            await drag(p, '.an-dlg [data-an-clip="vx"]', -tw / 6); // 6 s de film : −1 s
            let v = (await D(p)).voices[0]; assert.ok(Math.abs(v.at - 2) < .15, 'déplacé : ' + v.at);
            await drag(p, '.an-dlg [data-an-clip="vx"] [data-an-trim="r"]', -tw / 30, 0); // −0,2 s
            v = (await D(p)).voices[0]; assert.ok(v.len < 1.15 && v.len > .8, 'raccourci : ' + v.len);
            const sfx = await p.locator('.an-dlg [data-an-atrk="sfx"]').boundingBox(), cb = await p.locator('.an-dlg [data-an-clip="vx"]').boundingBox();
            await p.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await p.mouse.down(); await p.mouse.move(cb.x + cb.width / 2 + 6, sfx.y + sfx.height / 2, {steps: 6}); await p.mouse.up(); await sleep(250);
            assert.equal((await D(p)).voices[0].track, 'sfx', 'sur la piste Bruitages');
            await p.click('.an-dlg [data-an="undo"]'); await sleep(250); assert.equal((await D(p)).voices[0].track, 'voice', '↶ Annuler');
            // ✂ couper la musique de fond à 1,5 s : elle devient deux sons sur sa piste
            await p.evaluate(() => { window.LCNDA_EXT.__anim.t = 1.5; window.LCNDA_EXT.__anim.aSel = 'bg'; window.LCNDA_EXT.__anim.paintPane(); });
            await p.click('.an-dlg [data-an="clipcut"]'); await sleep(250);
            const d = await D(p), mm = d.voices.filter(x => x.track === 'music');
            assert.equal(d.music, null); assert.equal(mm.length, 2); assert.ok(Math.abs(mm[0].len - 1.5) < .02 && Math.abs(mm[1].at - 1.5) < .02 && Math.abs(mm[1].in - 1.5) < .02, JSON.stringify(mm));
            assert.equal(d.tracks.find(x => x.id === 'music').duck, true, 'la baisse sous la voix passe à la piste');
            await p.click('.an-dlg [data-an="undo"]'); await sleep(250); assert.ok((await D(p)).music?.media, '↶ : la musique de fond revient');
        });

        await t('🔊 le mélange (moteur son commun) : la musique baisse sous la voix ; muet = silence ; solo ; fondu ; courbe de volume', async () => {
            const r = await p.evaluate(async () => { const A = window.LCNDA_EXT.__anim, b = await A.mix(); return {len: b.duration, before: window.__tone(b, .5, 1.5, 440), under: window.__tone(b, 2.2, 2.8, 440), voice: window.__tone(b, 2.2, 2.8, 1000)}; });
            assert.ok(Math.abs(r.len - 6) < .05, 'la durée du film');
            assert.ok(r.voice > .05, 'la voix s’entend : ' + r.voice); assert.ok(r.under < r.before * .6, `la musique baisse sous la voix (${r.under.toFixed(3)} < ${r.before.toFixed(3)})`);
            await p.click('.an-dlg [data-an-tmute="voice"]'); await sleep(200);
            const m = await p.evaluate(async () => { const b = await window.LCNDA_EXT.__anim.mix(); return {voice: window.__tone(b, 2.2, 2.8, 1000), mus: window.__tone(b, 2.2, 2.8, 440)}; });
            assert.ok(m.voice < .005, 'piste Voix muette'); assert.ok(m.mus > r.under * 1.5, 'et la musique ne baisse plus');
            assert.equal((await D(p)).tracks.find(x => x.id === 'voice').mute, true);
            await p.click('.an-dlg [data-an-tmute="voice"]'); await p.click('.an-dlg [data-an-tsolo="voice"]'); await sleep(200);
            const so = await p.evaluate(async () => { const b = await window.LCNDA_EXT.__anim.mix(); return window.__tone(b, .5, 1.5, 440); });
            assert.ok(so < .002, 'solo Voix : la musique ne s’entend plus');
            await p.click('.an-dlg [data-an-tsolo="voice"]'); await sleep(150);
            // le son de voix : fondu au début + courbe de volume (un point à 0 % au milieu)
            await p.evaluate(() => { window.LCNDA_EXT.__anim.aSel = 'vx'; window.LCNDA_EXT.__anim.t = 2.5; window.LCNDA_EXT.__anim.tab('son'); });
            await setVal(p, '.an-dlg [data-an-cf="fadeIn"]', .4); await sleep(150);
            await p.selectOption('.an-dlg [data-an-envv]', '0'); await p.click('.an-dlg [data-an="envadd"]'); await sleep(200);
            const v = (await D(p)).voices.find(x => x.id === 'vx'); assert.equal(v.fadeIn, .4); assert.equal(v.env.length, 1); assert.equal(v.env[0].v, 0);
            const f = await p.evaluate(async () => { const b = await window.LCNDA_EXT.__anim.mix(); return {start: window.__tone(b, 2, 2.1, 1000), mid: window.__tone(b, 2.45, 2.55, 1000)}; });
            assert.ok(f.mid < .01, 'la courbe de volume coupe la voix au point 0 % : ' + f.mid);
            if (SHOT) await p.screenshot({path: path.join(SHOT, 'pistes-son-1440.png')});
        });

        await t('◆ images clés sur le titre : position, opacité, rotation, échelle, couleur — vérifiées sur des images rendues à des temps précis', async () => {
            await p.evaluate(() => { const A = window.LCNDA_EXT.__anim; A.P.data.scenes[0].color = '#ff0000'; A.P.data.scenes[0].subtitle = 'Les DURAND'; A.P.data.scenes[0].els = {subtitle: {color: '#ffffff'}}; A.changed(); A.tab('scene'); A.openEls('heading'); });
            await sleep(300);
            assert.ok(await p.$('.an-dlg [data-an-kfbox]'), 'le panneau ◆ Animer');
            // à 0 s : ◆ Position ← → à −25 % ; à 4 s : +25 % (la 2e se pose toute seule : la propriété est animée)
            await at(p, 0); await setVal(p, '.an-dlg [data-an-kv="x"]', -.25); await p.click('.an-dlg [data-an-kfk="x"]'); await sleep(150);
            let k = (await D(p)).scenes[0].kf?.heading?.x; assert.ok(k && k.length === 1 && k[0].t === 0 && Math.abs(k[0].v + .25) < 1e-6, JSON.stringify(k));
            await at(p, 4); await setVal(p, '.an-dlg [data-an-kv="x"]', .25); await sleep(150);
            k = (await D(p)).scenes[0].kf.heading.x; assert.equal(k.length, 2, 'une 2e image clé'); assert.ok(Math.abs(k[1].t - 4 / 6) < .01);
            // les images rendues (le dessin de l'export) : le centre du titre rouge = 50 % + la valeur de la courbe à cet instant (après l'entrée du titre)
            const px = (tt, rgb = [255, 0, 0]) => p.evaluate(([tt, rgb]) => window.__px(window.LCNDA_EXT.__anim.P.data, tt, rgb), [tt, rgb]);
            const want = tt => p.evaluate(tt => window.LCNDA_EXT.animFx.valueAt(window.LCNDA_EXT.__anim.P.data.scenes[0].kf.heading.x, tt / 6, 'x'), tt);
            const seen = {};
            for (const tt of [1.5, 2.5, 3.2, 4, 5.5]) { const r = await px(tt), dx = await want(tt); seen[tt] = r; assert.ok(r.n > 200, `le titre rouge se voit à ${tt} s`); assert.ok(Math.abs(r.cx - (320 + dx * 640)) < 16, `à ${tt} s : centre ${r.cx.toFixed(1)} px, attendu ${(320 + dx * 640).toFixed(1)} px`); }
            assert.ok(seen[2.5].cx > seen[1.5].cx + 30 && seen[3.2].cx > seen[2.5].cx + 30, 'il avance'); assert.ok(Math.abs(seen[5.5].cx - seen[4].cx) < 2, 'après la dernière image clé : il reste');
            // opacité : 0 à 1,5 s → 1 à 2,5 s
            await at(p, 1.5); await p.click('.an-dlg [data-an-kfk="op"]'); await setVal(p, '.an-dlg [data-an-kv="op"]', 0); await at(p, 2.5); await setVal(p, '.an-dlg [data-an-kv="op"]', 1); await sleep(100);
            const op = (await D(p)).scenes[0].kf.heading.op; assert.equal(op.length, 2); assert.equal(op[0].v, 0); assert.equal(op[1].v, 1);
            const O0 = await px(1.55), O1 = await px(2.6); assert.ok(O0.n < O1.n * .3, `presque invisible au début (${O0.n} < ${O1.n})`); assert.ok(O1.n > 200);
            // échelle 1 → 0,5 (de 4,2 s à 4,8 s), puis rotation 0° → 90° (de 5 s à 5,5 s)
            await at(p, 4.2); await p.click('.an-dlg [data-an-kfk="scale"]'); await at(p, 4.8); await setVal(p, '.an-dlg [data-an-kv="scale"]', .5); await sleep(100);
            const S0 = await px(4.1), S1 = await px(4.9); assert.ok(S1.n < S0.n * .4 && Math.abs(S1.w - S0.w / 2) < 20, `deux fois plus petit (${S0.w}×${S0.h} → ${S1.w}×${S1.h})`);
            await at(p, 5); await p.click('.an-dlg [data-an-kfk="rot"]'); await at(p, 5.5); await setVal(p, '.an-dlg [data-an-kv="rot"]', 90); await sleep(100);
            const R1 = await px(5.6); assert.ok(S1.w > S1.h * 2, 'couché avant'); assert.ok(R1.h > R1.w * 2 && Math.abs(R1.h - S1.w) < 20, `debout après la rotation de 90° (${R1.w}×${R1.h})`);
            const R5 = await px(5.25); assert.ok(R5.w > R1.w * 1.5 && R5.h > S1.h * 1.5, 'à mi-chemin : de biais');
            // couleur : rouge → bleu
            await at(p, 1); await p.click('.an-dlg [data-an-kfk="color"]'); await at(p, 2); await setVal(p, '.an-dlg [data-an-kv="color"]', '#0000ff'); await sleep(100);
            const B = await px(3, [0, 0, 255]), Rd = await px(3); assert.ok(B.n > 200 && Rd.n < 20, 'bleu à 3 s');
            if (SHOT) { await at(p, 2); await sleep(300); await p.screenshot({path: path.join(SHOT, 'images-cles-1440.png')}); }
        });

        await t('◆ les losanges sur la ligne de temps : glisser, menu (courbe « Rebond »), double-clic pour enlever ; chemin de mouvement sur l’aperçu', async () => {
            const n0 = await p.$$eval('.an-dlg [data-an-kftrk="heading"] [data-an-kd]', l => l.length); assert.ok(n0 >= 5, 'un losange par moment : ' + n0);
            assert.ok((await p.$$('.an-dlg [data-an-kp^="heading|x|"]')).length === 2, 'la ligne « Position » de l’élément choisi');
            const trk = await p.locator('.an-dlg [data-an-kftrk="heading"]').boundingBox();
            await drag(p, '.an-dlg [data-an-kp="heading|x|1"]', -trk.width / 6); // 4 s → 3 s
            let x = (await D(p)).scenes[0].kf.heading.x; assert.ok(Math.abs(x[1].t - .5) < .03, 'déplacée : ' + x[1].t + ' ' + JSON.stringify(await p.evaluate(() => { const k = document.querySelector('.an-dlg [data-an-kp="heading|x|1"]'), b = k?.getBoundingClientRect(); return b && [b.x, b.y, b.width, b.height, document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.outerHTML.slice(0, 200)]; })));
            { const b = await box(p, '.an-dlg [data-an-kp="heading|x|0"]'); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); } await p.click('.ui-actmenu [role="menuitem"]:has-text("Vers la suivante : Rebond")'); await sleep(200);
            assert.equal((await D(p)).scenes[0].kf.heading.x[0].e, 'bounce');
            assert.ok(await p.$('.an-dlg [data-an-kp="heading|x|0"].is-spring'), 'le losange montre la courbe');
            await at(p, 1.5); await sleep(300);
            const path0 = await p.evaluate(() => { const s = document.querySelector('.an-dlg [data-an-path]'); const r = s.getBoundingClientRect(); return {shown: !s.hasAttribute('hidden') && r.width > 0, handles: s.querySelectorAll('[data-an-pathk]').length}; });
            assert.ok(path0.shown && path0.handles === 2, 'le chemin et ses 2 poignées : ' + JSON.stringify(path0));
            const before = (await D(p)).scenes[0].kf.heading.x[1].v;
            await drag(p, '.an-dlg [data-an-pathk]:last-of-type', -60, 30);
            const after = await D(p); assert.ok(after.scenes[0].kf.heading.x[1].v < before - .02, 'poignée du chemin glissée : la position change'); assert.ok(after.scenes[0].kf.heading.y?.length, 'et la hauteur aussi');
            { const b = await box(p, '.an-dlg [data-an-kp="heading|x|1"]'); await p.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2); } await sleep(200);
            assert.equal((await D(p)).scenes[0].kf.heading.x.length, 1, 'double-clic : enlevée');
            await p.click('.an-dlg [data-an="undo"]'); await sleep(200); assert.equal((await D(p)).scenes[0].kf.heading.x.length, 2, '↶ Annuler la remet');
        });

        await t('◆ copier-coller des images clés ; ＋ un texte « machine à écrire » ; préréglage « Glisser depuis la gauche » ; enregistré et relu', async () => {
            await p.click('.an-dlg [data-an="kfcopy"]');
            await p.evaluate(() => window.LCNDA_EXT.__anim.openEls('subtitle')); await sleep(200); await at(p, 0);
            await p.click('.an-dlg [data-an="kfpaste"]'); await sleep(200);
            const d = await D(p), h = d.scenes[0].kf.heading, s2 = d.scenes[0].kf.subtitle; assert.deepEqual(Object.keys(s2).sort(), Object.keys(h).sort(), 'les mêmes propriétés'); assert.equal(s2.x.length, h.x.length);
            // ＋ Élément → Texte
            await p.click('.an-dlg [data-an-pane] [data-an="layeradd"]'); await p.click('.ui-actmenu [role="menuitem"]:has-text("Texte")'); await p.fill('dialog[open] input[type="text"], dialog[open] textarea', 'Pierre MAZAUD arrive à Tulle'); await p.keyboard.press('Enter'); await sleep(300);
            const L = (await D(p)).scenes[0].layers?.[0]; assert.ok(L && L.kind === 'text' && /MAZAUD/.test(L.text), JSON.stringify(L));
            await p.selectOption('.an-dlg [data-an-lf="anim"]', 'type'); await sleep(200); await setVal(p, '.an-dlg [data-an-lf="color"]', '#00ff00'); await setVal(p, '.an-dlg [data-an-lf="animDur"]', 2); await sleep(200);
            const g1 = await p.evaluate(() => window.__px(window.LCNDA_EXT.__anim.P.data, .5, [0, 255, 0])), g2 = await p.evaluate(() => window.__px(window.LCNDA_EXT.__anim.P.data, 2.5, [0, 255, 0]));
            assert.ok(g1.n > 10 && g2.n > g1.n * 2, `machine à écrire : le texte s’écrit peu à peu (${g1.n} → ${g2.n})`);
            await at(p, 0); await p.click('.an-dlg [data-an-sec="preset"] > summary'); await p.selectOption('.an-dlg [data-an-preset]', 'slideL'); await p.click('.an-dlg [data-an="preset"]'); await sleep(200);
            const kl = (await D(p)).scenes[0].kf['L:' + L.id]; assert.equal(kl.x[0].v, -.6); assert.equal(kl.op[0].v, 0);
            await p.evaluate(() => window.LCNDA_EXT.__anim.save()); await sleep(400);
            const id = await p.evaluate(() => window.LCNDA_EXT.__anim.P.id), saved = await p.evaluate(async id => (await window.LCNDA_APP.api('anim_project', {id})).project.data, id);
            assert.equal(saved.scenes[0].kf.heading.x[0].e, 'bounce'); assert.equal(saved.scenes[0].layers[0].anim, 'type'); assert.ok(saved.voices.find(v => v.id === 'vx').env.length === 1);
            if (SHOT) { await at(p, 1.2); await sleep(300); await p.screenshot({path: path.join(SHOT, 'texte-ajoute-1440.png')}); }
        });

        await t('🔖 repères nommés et colorés sur la ligne de temps : ＋ ici, glisser, renommer, enlever (↶) ; 🥁 temps forts de la musique ; 🧲 un son glissé se colle au temps', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.__anim.t = 1; window.LCNDA_EXT.__anim.paintTimeline(); }); await sleep(200);
            await p.click('.an-dlg [data-an="mkadd"]'); await sleep(200);
            let m = (await D(p)).markers; assert.equal(m.length, 1); assert.equal(m[0].t, 1); assert.ok(/^#[0-9a-f]{6}$/.test(m[0].color) && m[0].name);
            const tw = (await box(p, '.an-dlg [data-an-mktrk]')).width; await drag(p, '.an-dlg [data-an-mk]', tw / 6 * 1.5); // +1,5 s
            m = (await D(p)).markers; assert.ok(Math.abs(m[0].t - 2.5) < .12, 'glissé : ' + m[0].t);
            { const b = await box(p, '.an-dlg [data-an-mk]'); await p.mouse.dblclick(b.x + 3, b.y + b.height / 2); } await p.fill('dialog[open] input[type="text"]', 'Arrivée à Tulle'); await p.keyboard.press('Enter'); await sleep(250);
            assert.equal((await D(p)).markers[0].name, 'Arrivée à Tulle'); assert.match(await p.textContent('.an-dlg [data-an-mk] em'), /Arrivée à Tulle/);
            { const b = await box(p, '.an-dlg [data-an-mk]'); await p.mouse.click(b.x + 3, b.y + b.height / 2); } await p.click('.ui-actmenu [role="menuitem"]:has-text("Vert")'); await sleep(200);
            assert.equal((await D(p)).markers[0].color, '#2b8a3e');
            { const b = await box(p, '.an-dlg [data-an-mk]'); await p.mouse.click(b.x + 3, b.y + b.height / 2); } await p.click('.ui-actmenu [role="menuitem"]:has-text("Enlever le repère")'); await sleep(200);
            assert.equal((await D(p)).markers.length, 0); await p.click('.an-dlg [data-an="undo"]'); await sleep(250); assert.equal((await D(p)).markers.length, 1, '↶ : le repère revient');
            // 🥁 une musique « clic » toutes les 0,5 s → ses temps ; le son de voix glissé se colle au temps le plus proche
            const clicks = await p.evaluate(() => window.__clicks('battements-durand.wav', 6, .5));
            await p.evaluate(m => { const d = window.LCNDA_EXT.__anim.P.data; d.music = {media: m, vol: .5, loop: false}; window.LCNDA_EXT.__anim.changed(); }, clicks); await sleep(600);
            await p.click('.an-dlg [data-an="beats"]'); await p.waitForFunction(() => (window.LCNDA_EXT.__anim.P.data.beats || []).length > 5, null, {timeout: 20000});
            const beats = (await D(p)).beats; assert.ok(beats.length >= 9 && beats.length <= 13, 'environ 11 temps : ' + beats.length);
            const gaps = beats.slice(1).map((b, i) => b - beats[i]); assert.ok(gaps.filter(g => Math.abs(g - .5) < .03).length >= gaps.length - 1, 'un temps toutes les 0,5 s : ' + gaps.map(g => g.toFixed(2)));
            assert.ok((await p.$$('.an-dlg .an-beat')).length === beats.length, 'les temps se voient sur la ligne des repères');
            const v0 = (await D(p)).voices.find(x => x.id === 'vx').at, trk = (await box(p, '.an-dlg [data-an-atrk="voice"]')).width;
            await drag(p, '.an-dlg [data-an-clip="vx"]', (.53 / 6) * trk); // ≈ +0,53 s : se colle à un temps (ou au repère)
            const v1 = (await D(p)).voices.find(x => x.id === 'vx').at, cands = [...beats, ...(await D(p)).markers.map(x => x.t)];
            assert.ok(cands.some(b => Math.abs(b - v1) < .011), `collé à un temps : ${v0} → ${v1}`);
            if (SHOT) await p.screenshot({path: path.join(SHOT, 'reperes-temps-1440.png')});
        });

        await t('📐 cadres de sécurité, règles, repère d’alignement tiré de la règle ; 🧲 l’élément glissé se colle au centre (Alt : sans aimant)', async () => {
            await at(p, 2.5); await p.evaluate(() => window.LCNDA_EXT.__anim.openEls('subtitle')); await sleep(200);
            await p.click('.an-dlg [data-an="viewmenu"]'); await p.click('.ui-actmenu [role="menuitem"]:has-text("Cadres de sécurité")'); await sleep(150);
            await p.click('.an-dlg [data-an="viewmenu"]'); await p.click('.ui-actmenu [role="menuitem"]:has-text("Règles")'); await sleep(200);
            assert.deepEqual((await D(p)).view, {safe: true, rulers: true});
            const cvb = await box(p, '.an-dlg [data-an-cv]'), rx = await box(p, '.an-dlg [data-an-ruler="x"]');
            await p.mouse.move(cvb.x + cvb.width * .3, rx.y + rx.height / 2); await p.mouse.down(); await p.mouse.move(cvb.x + cvb.width * .25, rx.y + 40, {steps: 4}); await p.mouse.up(); await sleep(200);
            const gx = (await D(p)).guides.x; assert.equal(gx.length, 1); assert.ok(Math.abs(gx[0] - .25) < .01, 'repère à 25 % : ' + gx[0]);
            assert.ok((await p.$$('.an-dlg [data-an-guides] [data-an-g]')).length >= 1 && (await p.$$('.an-dlg [data-an-guides] rect[stroke-dasharray]')).length === 2, 'repère + cadres titre / action visibles');
            if (SHOT) await p.screenshot({path: path.join(SHOT, 'cadres-regles-1440.png')});
            // le sous-titre (centré) glissé de 4 pixels : l'aimant le garde au centre ; avec Alt, il bouge
            const sb = await p.evaluate(() => { const b = window.LCNDA_EXT.__anim.boxes().find(x => x.key === 'subtitle'), cv = document.querySelector('.an-dlg [data-an-cv]'), r = cv.getBoundingClientRect(), k = r.width / cv.width; return {x: r.left + (b.x + b.w / 2) * k, y: r.top + (b.y + b.h / 2) * k}; });
            const dx0 = (await D(p)).scenes[0].els?.subtitle?.dx || 0;
            await p.mouse.move(sb.x, sb.y); await p.mouse.down(); await p.mouse.move(sb.x + 2, sb.y, {steps: 2}); await p.mouse.move(sb.x + 4, sb.y, {steps: 2}); await p.mouse.up(); await sleep(200);
            assert.ok(Math.abs(((await D(p)).scenes[0].els.subtitle.dx || 0) - dx0) < .002, 'aimanté au centre');
            await p.keyboard.down('Alt'); await p.mouse.move(sb.x, sb.y); await p.mouse.down(); await p.mouse.move(sb.x + 2, sb.y, {steps: 2}); await p.mouse.move(sb.x + 4, sb.y, {steps: 2}); await p.mouse.up(); await p.keyboard.up('Alt'); await sleep(200);
            assert.ok(Math.abs((await D(p)).scenes[0].els.subtitle.dx - dx0) > .003, 'Alt : sans aimant');
            await drag(p, '.an-dlg [data-an-guides] [data-an-g]', 0, 0); // (rien)
            const gb = await p.evaluate(() => { const l = document.querySelector('.an-dlg [data-an-guides] line[data-an-g]').getBoundingClientRect(); return {x: l.x + l.width / 2, y: l.y + l.height / 2}; });
            await p.mouse.move(gb.x, gb.y); await p.mouse.down(); await p.mouse.move(gb.x - 2000, gb.y, {steps: 3}); await p.mouse.up(); await sleep(200);
            assert.equal((await D(p)).guides, undefined, 'repère sorti de l’image : enlevé'); await p.click('.an-dlg [data-an="undo"]'); await sleep(200); assert.equal((await D(p)).guides.x.length, 1, '↶ : il revient');
            await p.click('.an-dlg [data-an="viewmenu"]'); await p.click('.ui-actmenu [role="menuitem"]:has-text("Cadres de sécurité")'); await p.click('.an-dlg [data-an="viewmenu"]'); await p.click('.ui-actmenu [role="menuitem"]:has-text("Règles")'); await sleep(150);
        });

        await t('📈 éditeur de courbes : glisser une poignée de Bézier change la courbe (et l’image rendue) ; glisser ◆ change la valeur', async () => {
            await p.evaluate(() => window.LCNDA_EXT.__anim.openEls('heading')); await at(p, 1); await sleep(200);
            assert.ok(await p.$('.an-dlg [data-an-graph] [data-an-gcurve]'), 'le graphique');
            await p.selectOption('.an-dlg [data-an-gprop]', 'x'); await sleep(200);
            const mid = 2.6; // (bleu, opaque, droit à ce moment)
            await p.evaluate(() => { const d = window.LCNDA_EXT.__anim.P.data.scenes[0].kf.heading.x; d[0].e = 'linear'; window.LCNDA_EXT.__anim.changed({pane: true}); }); await sleep(200);
            const lin = await p.evaluate(tt => window.__px(window.LCNDA_EXT.__anim.P.data, tt, [0, 0, 255]), mid);
            const h = await box(p, '.an-dlg [data-an-gh="0|1"]'), g = await box(p, '.an-dlg [data-an-graph]');
            await p.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await p.mouse.down(); await p.mouse.move(h.x + h.width / 2, g.y + 4, {steps: 5}); await p.mouse.up(); await sleep(250);
            const k0 = (await D(p)).scenes[0].kf.heading.x[0]; assert.equal(k0.e, 'bez'); assert.ok(Array.isArray(k0.b) && k0.b.length === 4 && k0.b[1] > .6, 'poignée tirée vers le haut : ' + JSON.stringify(k0.b));
            const bz = await p.evaluate(tt => window.__px(window.LCNDA_EXT.__anim.P.data, tt, [0, 0, 255]), mid);
            const want = await p.evaluate(() => { const F = window.LCNDA_EXT.animFx, L = window.LCNDA_EXT.__anim.P.data.scenes[0].kf.heading.x; return [F.valueAt([{...L[0], e: 'linear'}, L[1]], 2.6 / 6, 'x'), F.valueAt(L, 2.6 / 6, 'x')]; });
            assert.ok(Math.abs(want[1] - want[0]) * 640 > 4, 'la courbe change la valeur : ' + want);
            assert.ok(Math.abs((bz.cx - lin.cx) - (want[1] - want[0]) * 640) < 6, `l’image rendue suit la courbe (${lin.cx.toFixed(1)} → ${bz.cx.toFixed(1)}, attendu ${((want[1] - want[0]) * 640).toFixed(1)} px)`);
            const v1 = (await D(p)).scenes[0].kf.heading.x[1].v, kb = await box(p, '.an-dlg [data-an-gk="1"]');
            await p.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2); await p.mouse.down(); await p.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2 + 25, {steps: 4}); await p.mouse.up(); await sleep(250);
            assert.ok((await D(p)).scenes[0].kf.heading.x[1].v < v1 - .01, '◆ glissé vers le bas : la valeur baisse');
            if (SHOT) { await p.evaluate(() => document.querySelector('.an-dlg [data-an-graph]').scrollIntoView({block: 'center'})); await sleep(200); await p.screenshot({path: path.join(SHOT, 'editeur-courbes-1440.png')}); }
            await p.click('.an-dlg [data-an="undo"]'); await sleep(200);
        });

        await t('📹 une vidéo dans la scène : ⏱ remappage temporel (❄ image figée, 🐢 ralenti) vu sur les images rendues', async () => {
            const vid = await p.evaluate(async () => { const EX = window.LCNDA_EXT.animExport, cap = await EX.capabilities(320, 180), fmt = cap.webcodecs && cap.avc ? 'mp4' : 'webm';
                const proj = {format: '16:9', scenes: [{id: 'r', type: 'title', dur: 1, bg: '#ff0000', title: '', subtitle: '', trans: 'cut'}, {id: 'b', type: 'title', dur: 1, bg: '#0000ff', title: '', subtitle: '', trans: 'cut'}]};
                const out = await EX.makeVideo(proj, {format: fmt, W: 320, H: 180, fps: 10});
                const it = await window.LCNDA_MEDIA_PICKER.importMediaFile(new File([out.blob], 'rouge-bleu-valombre.' + out.ext, {type: out.blob.type}), ['video']);
                return {id: Number(it.id), filename: it.filename, title: 'rouge-bleu'}; });
            await p.evaluate(m => { const A = window.LCNDA_EXT.__anim, s = A.P.data.scenes[0]; s.layers = s.layers || []; s.layers.push({id: 'vv', kind: 'video', media: m, x: .5, y: .5, size: 1, speed: 1, vdur: 2, t: 0}); A.changed({pane: true}); A.openEls('L:vv'); }, vid); await sleep(500);
            const col = async tt => { const r = await p.evaluate(tt => window.__px(window.LCNDA_EXT.__anim.P.data, tt, [255, 0, 0]), tt), b = await p.evaluate(tt => window.__px(window.LCNDA_EXT.__anim.P.data, tt, [0, 0, 255]), tt); return r.n > 640 * 360 * .5 ? 'rouge' : b.n > 640 * 360 * .5 ? 'bleu' : `? (${r.n} / ${b.n})`; };
            assert.equal(await col(.5), 'rouge'); assert.equal(await col(1.5), 'bleu', 'sans remappage : la vidéo joue');
            await at(p, .5); await p.click('.an-dlg [data-an="vidfreeze"]'); await sleep(200);
            console.log('DBG2', JSON.stringify((await D(p)).scenes[0].kf['L:vv']), JSON.stringify((await D(p)).scenes[0].els?.['L:vv']), JSON.stringify((await D(p)).scenes[0].layers.find(x => x.id === 'vv')), await p.evaluate(() => window.LCNDA_EXT.__anim.t));
            const vt = (await D(p)).scenes[0].kf['L:vv'].vt; assert.ok(vt.length >= 3, JSON.stringify(vt));
            assert.equal(await col(1.3), 'rouge', '❄ figée : encore rouge à 1,3 s'); assert.equal(await col(2.3), 'bleu', 'puis elle reprend : ' + JSON.stringify((await D(p)).scenes[0].kf['L:vv'].vt));
            await p.click('.an-dlg [data-an="undo"]'); await sleep(200); assert.equal(await col(1.3), 'bleu', '↶');
            await at(p, .2); await p.click('.an-dlg [data-an="vidslow"]'); await sleep(200);
            assert.equal(await col(1.5), 'rouge', '🐢 ralenti : à 1,5 s on n’est qu’à 0,85 s de la vidéo'); assert.equal(await col(2.7), 'bleu');
            if (SHOT) { await at(p, 1.5); await sleep(400); await p.screenshot({path: path.join(SHOT, 'video-remappage-1440.png')}); }
            await p.evaluate(() => { const A = window.LCNDA_EXT.__anim, s = A.P.data.scenes[0]; s.layers = s.layers.filter(x => x.id !== 'vv'); delete s.kf['L:vv']; A.changed({pane: true}); });
        });

        await t('⤓ Exporter le film (1440 px) : les 4 formats sur une seule ligne, des marges, rien de collé', async () => {
            await p.click('.an-dlg [data-an="export"]'); await p.waitForSelector('.an-exp [data-fmt]'); await sleep(200);
            const L = await p.evaluate(() => { const dg = document.querySelector('.an-exp'), r = dg.getBoundingClientRect(), bs = [...dg.querySelectorAll('[data-fmt] [data-v]')].map(b => b.getBoundingClientRect()), q = dg.querySelector('[data-q]').closest('label').getBoundingClientRect(), f = dg.querySelector('[data-fps]').closest('label').getBoundingClientRect(), tg = dg.querySelector('.an-exp-togs').getBoundingClientRect(), how = dg.querySelector('[data-how]').getBoundingClientRect(), body = dg.querySelector('.an-exp-body');
                return {tops: bs.map(b => Math.round(b.top)), left: bs[0].left - r.left, right: r.right - bs[3].right, q, f, tg, how, dl: r.left, over: body.scrollWidth > body.clientWidth + 1}; });
            assert.equal(new Set(L.tops).size, 1, 'une seule ligne : ' + L.tops); assert.ok(L.left >= 14 && L.right >= 14, `marges ${L.left} / ${L.right}`);
            assert.ok(L.f.left - L.q.right >= 8, 'Qualité et Images par seconde ne se touchent pas'); assert.ok(L.tg.top - L.q.bottom >= 8, 'espace avant les interrupteurs'); assert.ok(L.how.top - L.tg.bottom >= 6, 'espace avant le texte d’aide');
            assert.ok(L.how.left - L.dl >= 14, 'le texte d’aide n’est pas collé au bord'); assert.ok(!L.over);
            if (SHOT) await p.screenshot({path: path.join(SHOT, 'export-1440.png')});
            await p.click('.an-exp [data-x]'); await sleep(200);
        });

        await t('🎬 aller-retour avec le Montage vidéo : le morceau garde le lien ; « ✎ Modifier l’animation » rouvre le Studio ; au retour il est refait', async () => {
            const pid = await p.evaluate(() => window.LCNDA_EXT.__anim.P.id);
            await p.evaluate(() => { const d = window.LCNDA_EXT.__anim.P.data; d.scenes[0].dur = 1.5; window.LCNDA_EXT.__anim.changed(); });
            await p.click('.an-dlg [data-an="export"]'); await p.waitForSelector('.an-exp [data-montage]');
            await p.selectOption('.an-exp [data-q]', '720'); await p.selectOption('.an-exp [data-fps]', '24');
            await p.click('.an-exp [data-montage]');
            await p.waitForFunction(() => document.querySelector('dialog.h-avx [data-mt-tl] [data-mt-clip]') && !document.querySelector('.an-dlg'), null, {timeout: 120000}); await sleep(800);
            const so = await p.evaluate(() => { const m = document.querySelector('dialog.h-avx').__montage; return JSON.parse(JSON.stringify(m.P.sources)); });
            assert.equal(so.length, 1); assert.equal(so[0].anim?.id, pid, 'la source garde le lien vers le film : ' + JSON.stringify(so[0])); const src0 = so[0].src;
            await p.evaluate(() => { const m = document.querySelector('dialog.h-avx').__montage; m.select('v1', m.P.v1[0].id); }); await sleep(300);
            assert.ok(await p.$('dialog.h-avx [data-mt-anim]'), 'le bouton « ✎ Modifier l’animation »');
            if (SHOT) await p.screenshot({path: path.join(SHOT, 'montage-modifier-1440.png')});
            await p.click('dialog.h-avx [data-mt-anim]'); await p.waitForSelector('.an-dlg [data-an="backmontage"]', {timeout: 20000});
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.__anim.P.id), pid, 'le même film');
            await p.evaluate(() => { const d = window.LCNDA_EXT.__anim.P.data; d.scenes[0].title = 'La famille LACOMBE'; d.scenes[0].dur = 2; window.LCNDA_EXT.__anim.changed(); });
            await p.click('.an-dlg [data-an="backmontage"]');
            await p.waitForFunction(src0 => { const m = document.querySelector('dialog.h-avx')?.__montage; return m && m.P.sources[0].src !== src0 && !document.querySelector('.an-dlg'); }, src0, {timeout: 120000}); await sleep(600);
            const so2 = await p.evaluate(() => JSON.parse(JSON.stringify(document.querySelector('dialog.h-avx').__montage.P)));
            assert.equal(so2.sources[0].anim.id, pid, 'le lien reste'); assert.ok(so2.sources[0].dur > 1.8, 'la source a la nouvelle durée : ' + so2.sources[0].dur); assert.ok(Math.abs(so2.v1[0].to - so2.sources[0].dur) < .1, 'le morceau suit');
            await p.evaluate(() => { document.querySelector('dialog.h-avx').querySelector('[data-avx-close]')?.click(); }); await sleep(500);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        });

        await t('aucune erreur JavaScript (1440 px)', () => { assert.deepEqual(errs, []); });

        for (const [w, dark] of [[390, false], [390, true], [1440, true]]) await t(`${w} px${dark ? ', sombre' : ''} : le Studio (pistes, ◆) et la fenêtre d’export sans débordement ; les formats en 2 × 2`, async () => {
            const c2 = await browser.newContext({viewport: {width: w, height: w < 500 ? 844 : 900}, deviceScaleFactor: SHOT ? 2 : 1, colorScheme: dark ? 'dark' : 'light'});
            const q = await c2.newPage(); const e2 = []; q.on('pageerror', e => e2.push(e.message));
            await q.goto(base); await ready(q); if (dark) await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await q.evaluate(([m, v]) => window.LCNDA_EXT.openAnimStudio({template: ''}).then(() => {}), [mus, voix]); await q.waitForSelector('.an-dlg [data-an-tl]');
            await q.evaluate(([m, v]) => { const A = window.LCNDA_EXT.__anim, d = A.P.data; d.scenes[0].dur = 6; d.music = {media: m, vol: .7, loop: true}; d.voices = [{id: 'vx', track: 'voice', media: v, at: 2, len: 1.2}]; d.scenes[0].kf = {heading: {x: [{t: 0, v: -.2, e: 'ease'}, {t: .5, v: .2}]}}; A.changed(); A.openEls('heading'); }, [mus, voix]);
            await sleep(900);
            const ov = await q.evaluate(() => ({doc: document.documentElement.scrollWidth - window.innerWidth, dlg: [...document.querySelectorAll('.an-dlg .an-pane, .an-dlg .an-time-area')].map(x => x.scrollWidth - x.clientWidth)}));
            assert.ok(ov.doc <= 1, 'page : ' + ov.doc); ov.dlg.forEach(x => assert.ok(x <= 2, 'panneau : ' + x));
            if (SHOT) await q.screenshot({path: path.join(SHOT, `studio-${w}${dark ? '-sombre' : ''}.png`)});
            await q.click('.an-dlg [data-an="export"]'); await q.waitForSelector('.an-exp [data-fmt]', {timeout: 15000}).catch(async () => { await q.click('.an-dlg [data-an="export"]'); await q.waitForSelector('.an-exp [data-fmt]'); }); await sleep(250);
            const L = await q.evaluate(() => { const dg = document.querySelector('.an-exp'), r = dg.getBoundingClientRect(), bs = [...dg.querySelectorAll('[data-fmt] [data-v]')].map(b => b.getBoundingClientRect()), how = dg.querySelector('[data-how]').getBoundingClientRect(), body = dg.querySelector('.an-exp-body');
                return {tops: bs.map(b => Math.round(b.top)), lefts: bs.map(b => Math.round(b.left)), pad: bs[0].left - r.left, howPad: how.left - r.left, right: r.right, vw: innerWidth, over: body.scrollWidth > body.clientWidth + 1, bg: getComputedStyle(dg).backgroundColor}; });
            if (w < 500) { assert.equal(new Set(L.tops).size, 2, '2 lignes : ' + L.tops); assert.equal(L.tops[2], L.tops[3], '« Images (une par seconde) » n’est pas seul sur sa ligne'); }
            else assert.equal(new Set(L.tops).size, 1);
            assert.ok(L.pad >= 12 && L.howPad >= 12, `marges ${L.pad} / ${L.howPad}`); assert.ok(L.right <= L.vw + 1 && !L.over, 'rien ne déborde');
            if (dark) assert.ok(!/255, 255, 255/.test(L.bg), 'fond sombre : ' + L.bg);
            if (SHOT) await q.screenshot({path: path.join(SHOT, `export-${w}${dark ? '-sombre' : ''}.png`)});
            assert.deepEqual(e2, []); await c2.close();
        });
    } finally { await browser.close(); proc.kill(); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {} }
    console.log(fails ? `\n${fails} essai(s) raté(s).` : '\nPistes son, images clés, aller-retour avec le montage et fenêtre d’export : tout marche.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
