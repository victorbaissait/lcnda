'use strict';
/**
 * 🎞️ Montage plus pro — la restauration d'un long film, l'écran et le Worker compris, sans navigateur.   node tests/test-montage-pro-film.js
 * Le vrai heritage-montage-pro-edit.js et le vrai montage-pro-restore-worker.js tournent avec une fausse vidéo (une image fabriquée par moment),
 * un faux disque (IndexedDB en mémoire) et un faux canevas : tranches gardées, arrêt, reprise, morceau recoupé, disque plein, place libérée.
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const W = 32, H = 24, SECONDS = 200, FPS = 10; // 2 000 images : au-delà de l'ancienne limite de 1 500

/** l'image du rush au moment s : un motif qui tremble un peu, une poussière qui change de place à chaque image */
const picture = s => { const i = Math.floor(s * FPS + 1e-6), d = new Uint8ClampedArray(W * H * 4), dx = Math.round(1.6 * Math.sin(i)); for (let q = 0; q < W * H; q++) { const x = q % W, y = (q - x) / W, v = ((x - dx) * 13 + y * 7) % 170 + 30; d[q * 4] = d[q * 4 + 1] = d[q * 4 + 2] = v; d[q * 4 + 3] = 255; } const p = (i * 37) % (W * H) * 4; d[p] = d[p + 1] = d[p + 2] = 255; return d; };
const wait = () => new Promise(r => setImmediate(r));

function makeWorld({quota = Infinity} = {}) {
    const S = {seeks: 0, alive: 0, most: 0, toasts: [], stores: {films: new Map(), tranches: new Map()}, written: 0, quota};
    const key = k => JSON.stringify(k), bytes = v => v?.blob?.size || 0;
    const store = name => ({
        get: k => ({result: S.stores[name].get(key(k))}), getAll: () => ({result: [...S.stores[name].values()].map(v => structuredClone(v))}),
        put(v, k) { const kk = key(k ?? v.key); if (name === 'tranches') { if (S.written + bytes(v) > S.quota) throw new Error('QuotaExceededError'); S.written += bytes(v); } S.stores[name].set(kk, name === 'films' ? structuredClone(v) : v); return {}; },
        delete(k) { if (k?.prefix) { for (const [q, v] of S.stores[name]) if (JSON.parse(q)[0] === k.prefix) { S.written -= bytes(v); S.stores[name].delete(q); } } else S.stores[name].delete(key(k)); return {}; },
    });
    const db = {transaction() { const x = {objectStore: store}; setImmediate(() => x.oncomplete?.()); return x; }};
    class ImageData { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } }
    const canvas = () => { let cur = null; const g = {drawImage: v => { cur = v.pic(); }, getImageData: () => ({data: new Uint8ClampedArray(cur)}), putImageData: im => { cur = im.data; }}; return {width: 0, height: 0, getContext: () => g, toBlob: cb => cb(new Blob([cur]))}; };
    const video = () => { const l = {}, v = {videoWidth: W, videoHeight: H, duration: SECONDS, addEventListener: (k, f) => { (l[k] ||= new Set()).add(f); }, removeEventListener: (k, f) => l[k]?.delete(f), removeAttribute() {}, load() {}, set src(_) { setImmediate(() => v.onloadeddata?.()); }, get currentTime() { return v._t || 0; }, set currentTime(x) { v._t = x; S.seeks++; setImmediate(() => [...(l.seeked || [])].forEach(f => f())); }, pic: () => { S.last = v._t; return picture(v._t); }}; return v; };
    class Worker {
        constructor(url) {
            S.alive++; this.dead = false; const me = this, self = {postMessage(m) { setImmediate(() => { if (!me.dead) me.onmessage?.({data: m}); }); }};
            const ctx = vm.createContext({self, console, Uint8ClampedArray, ImageData, importScripts: f => { assert.match(url, /v=2/); vm.runInContext(read(f.split('?')[0]).replace("typeof window !== 'undefined' ? window : globalThis", 'self'), ctx); }}); vm.runInContext(read('montage-pro-restore-worker.js'), ctx); this.self = self;
        }
        postMessage(m) { S.most = Math.max(S.most, m.frame ? 1 : 0); setImmediate(() => { if (!this.dead) this.self.onmessage({data: m}); }); }
        terminate() { if (!this.dead) { this.dead = true; S.alive--; } }
    }
    const win = {LCNDA_EXT: {}, LCNDA_APP: {toast: (m, k) => S.toasts.push([m, k])}};
    const ctx = vm.createContext({window: win, console, setTimeout: (f, ms) => { const h = setTimeout(f, ms); h.unref?.(); return h; }, clearTimeout, setImmediate, performance, Blob, URL, Worker, ImageData, Uint8ClampedArray, Uint8Array, structuredClone, location: {href: 'http://essai/'}, indexedDB: {open: () => { const q = {result: db}; setImmediate(() => q.onsuccess?.()); return q; }}, IDBKeyRange: {bound: a => ({prefix: a[0]})},
        navigator: {storage: {estimate: async () => (Number.isFinite(S.quota) ? {quota: S.quota, usage: S.written} : {})}}, createImageBitmap: async b => ({data: new Uint8ClampedArray(await b.arrayBuffer()), close() { this.closed = true; }}),
        document: {createElement: k => (k === 'video' ? video() : canvas()), querySelectorAll: () => [], body: {classList: {contains: () => false}}, documentElement: {classList: {contains: () => false}, lang: 'fr'}}});
    vm.runInContext(read('app-montage-pro-engine.js'), ctx); vm.runInContext(read('heritage-montage-pro-edit.js'), ctx); S.edit = win.LCNDA_EXT.montageProEdit; S.E = win.LCNDA_EXT.montageProEngine; S.win = win;
    win.LCNDA_EXT.montageAV = {layoutV1: P => { let at = 0; return P.v1.map(c => { const x = {c, at, end: at + (c.to - c.from) / (c.speed || 1), cross: 0}; at = x.end; return x; }); }, clen: c => (c.to - c.from) / (c.speed || 1)};
    return S;
}
const film = (to = SECONDS) => ({sources: [{src: 'media/super8.mp4', kind: 'video', w: W, h: H, dur: SECONDS}], v1: [{id: 'a', s: 0, from: 0, to, restore: {on: true, dust: 0.6, stab: true, sfps: FPS}}], v2: [], tracks: []});
const box = {querySelector: () => ({}), closest: () => box}, ctxOf = P => ({P, touch: async () => {}});
const same = (a, b, m) => assert.ok(Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0, m);

(async () => {
    const E = require('../assets/js/app-montage-pro-engine.js'), all = Array.from({length: SECONDS * FPS}, (_, i) => picture((i + 0.5) / FPS)), ref = (await E.restoreFrames(all, W, H, {dust: 0.6, stab: true, on: true})).frames;
    const shown = async (S, P, at) => { await S.edit.restoreReady(P, at); return S.edit.restoredFrame(P, P.v1[0], at)?.data; };
    let S = makeWorld(); const P = film();
    await t('un film de 2 000 images : tout est restauré (plus de limite de 1 500), chaque image exactement comme calculée d’un coup, et rangée sur le disque', async () => {
        await S.edit.restoreDo(P.v1[0], 'restoreprep', {closest: () => box}, ctxOf(P)); const e = [...S.edit._rcache.values()][0]; assert.ok(e, `rien de restauré : ${JSON.stringify(S.toasts)}`); assert.equal(e.imgs, 2000); assert.equal(S.stores.tranches.size, Math.ceil(2000 / e.size)); assert.equal(S.alive, 0, 'le Worker est fermé'); assert.match(S.toasts.at(-1)[0], /Restauration prête/);
        for (const i of [0, 1, 7, 8, 47, 48, 49, 777, 1499, 1500, 1777, 1999]) same(await shown(S, P, (i + 0.5) / FPS), ref[i], `image ${i}`); assert.ok(e.bm.size <= 90, 'peu d’images décodées à la fois');
    });
    await t('le lendemain : retrouvé sur le disque sans rien recalculer ; un morceau recoupé ou scindé non plus', async () => {
        const D = makeWorld(); D.stores = S.stores; D.written = S.written; const Q = film(); same(await shown(D, Q, 150.05), ref[1500]); await D.edit.readyRestore(Q); assert.equal(D.seeks, 0);
        const R = film(); R.v1 = [{...R.v1[0], id: 'x', from: 20, to: 31.4}, {...R.v1[0], id: 'y', from: 90, to: 95}]; await D.edit.readyRestore(R); assert.equal(D.seeks, 0); await D.edit.restoreReady(R, 11.45); same(D.edit.restoredFrame(R, R.v1[1], 90.05).data, ref[900]);
    });
    await t('⛔ Arrêter : les tranches finies sont gardées et déjà montrées ; « Reprendre » ne refait que le reste, à l’identique', async () => {
        const D = makeWorld(), Q = film(), going = D.edit.restoreDo(Q.v1[0], 'restoreprep', {closest: () => box}, ctxOf(Q)); for (let k = 0; k < 2e5 && D.stores.tranches.size < 5 && !D.toasts.length; k++) await wait(); await D.edit.restoreDo(Q.v1[0], 'restorestop', null, ctxOf(Q)); await going; assert.match(D.toasts.at(-1)[0], /ce qui est fait est gardé/); assert.equal(D.alive, 0);
        const e = [...D.edit._rcache.values()][0], n = e.done.size, s0 = D.seeks; assert.ok(n >= 5 && n < 40, `${n} tranches`); same(await shown(D, Q, 2.05), ref[20], 'déjà montrée'); assert.equal(D.edit.restoredFrame(Q, Q.v1[0], 199), null, 'pas encore calculée : l’image du film');
        await D.edit.restoreDo(Q.v1[0], 'restoreprep', {closest: () => box}, ctxOf(Q)); assert.ok(D.seeks - s0 <= 2000 - n * e.size + E.REST_BACK, `images relues : ${D.seeks - s0}`); assert.equal(e.done.size, Math.ceil(2000 / e.size)); for (const i of [n * e.size - 1, n * e.size, n * e.size + 1, 1999]) same(await shown(D, Q, (i + 0.5) / FPS), ref[i], `image ${i}, à la jointure`);
    });
    await t('disque plein ou trop petit : dit avec les nombres, rien de perdu ; la place se libère', async () => {
        const D = makeWorld({quota: 50000}), Q = film(); await D.edit.restoreDo(Q.v1[0], 'restoreprep', {closest: () => box}, ctxOf(Q)); assert.match(D.toasts.at(-1)[0], /Pas assez de place.*environ .*Mo.*reste/); assert.equal(D.toasts.at(-1)[1], 'error'); assert.equal(D.seeks, 0, 'dit avant de commencer');
        const F = makeWorld({quota: 700000}), R = film(); await F.edit.restoreDo(R.v1[0], 'restoreprep', {closest: () => box}, ctxOf(R)); assert.match(F.toasts.at(-1)[0], /disque est plein/); assert.ok(F.stores.tranches.size >= 1, 'ce qui est fait est gardé'); assert.ok(await shown(F, R, 0.05));
        await F.edit.restoreDo(R.v1[0], 'restorefree', null, ctxOf(R)); assert.equal(F.stores.tranches.size, 0); assert.equal(F.stores.films.size, 0); assert.equal(F.edit._rcache.size, 0);
    });
    await t('l’écran dit ce qui sera fait et la vraie limite : nombre d’images, taille, place ; une vidéo plus grande que 1 920 points est annoncée réduite', () => {
        const h = {sec: (k, l, b) => b, tog: () => '', rangeF: () => '', radios: () => '', adv: b => b}, Q = film(1200); Q.sources[0].w = 3840; Q.sources[0].h = 2160; Q.sources[0].dur = 1200; const html = makeWorld().edit.restoreHtml(Q.v1[0], Q, h);
        assert.match(html.replace(/[\s\u202f\u00a0,.]/g, ''), /12000imagesde1920×1080points/); assert.match(html, /3840 points de grand côté/); assert.match(html, /place libre/);
    });
    console.log(`\n${count} réussis, ${failed} en échec`); process.exit(failed ? 1 : 0);
})();
