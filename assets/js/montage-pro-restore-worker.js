/* LCNDA — 🎞️ restauration des films de famille, calculée à part (heritage-montage-pro-edit.js l'appelle ; arrêt : terminate()).
 * Reçoit {frames: [ArrayBuffer RVBA], W, H, opt} ; renvoie {step} pendant le calcul, puis {frames, dust}. Rien ne sort de l'ordinateur. */
/* global importScripts, LCNDA_EXT */
'use strict';
importScripts('app-montage-pro-engine.js?v=1');
self.onmessage = async e => {
    const {frames, W, H, opt} = e.data || {};
    try {
        const E = self.LCNDA_EXT.montageProEngine, arr = frames.map(b => new Uint8ClampedArray(b));
        let last = 0; const res = await E.restoreFrames(arr, W, H, opt || {}, p => { if (p - last > 0.02 || p >= 1) { last = p; self.postMessage({step: p}); } });
        const out = res.frames.map(f => f.buffer); self.postMessage({frames: out, dust: res.dust}, out);
    } catch (err) { self.postMessage({error: String(err && err.message || err)}); }
};
