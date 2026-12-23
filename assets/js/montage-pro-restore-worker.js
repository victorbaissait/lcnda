/* LCNDA — 🎞️ restauration des films de famille, calculée à part et au fil de l'eau (heritage-montage-pro-edit.js l'appelle ; arrêt : terminate()).
 * {W, H, opt} : on commence ; {frame: ArrayBuffer RVBA} : une image de plus → {ack, out: [{blob (JPEG) | buf, dust}]} ; {end: true} → {ack, end, out} : les dernières.
 * Une dizaine d'images en mémoire, quelle que soit la longueur du film. Rien ne sort de l'ordinateur. */
/* global importScripts, LCNDA_EXT, OffscreenCanvas */
'use strict';
importScripts('app-montage-pro-engine.js?v=2');
let R = null, W = 0, H = 0, cv = null, g = null, chain = Promise.resolve();
async function pack(list) {
    const out = [], move = [];
    for (const {d, dust} of list) {
        if (typeof OffscreenCanvas === 'function' && OffscreenCanvas.prototype.convertToBlob) {
            if (!cv) { cv = new OffscreenCanvas(W, H); g = cv.getContext('2d'); }
            g.putImageData(new ImageData(d, W, H), 0, 0); out.push({blob: await cv.convertToBlob({type: 'image/jpeg', quality: 0.92}), dust});
        } else { out.push({buf: d.buffer, dust}); move.push(d.buffer); }
    }
    return {out, move};
}
self.onmessage = e => {
    const m = e.data || {};
    chain = chain.then(async () => {
        if (m.opt) { ({W, H} = m); cv = g = null; R = self.LCNDA_EXT.montageProEngine.makeRestorer(W, H, m.opt); return; }
        const {out, move} = await pack(m.end ? R.end() : R.push(new Uint8ClampedArray(m.frame))); self.postMessage({ack: 1, end: !!m.end, out}, move);
    }).catch(err => self.postMessage({error: String(err && err.message || err)}));
};
