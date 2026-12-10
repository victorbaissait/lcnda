/* LCNDA — 📷 zooms · 🎞 vidéo · 📰 fragments · 🔎 « Déjà dans l'app ? » : les calculs lourds dans un fil à part (la page reste libre).
 * Le moteur est le même que dans la page : app-epv-core.js (placer un zoom, netteté, couleurs, bords) et app-image-prints.js (empreintes).
 * Messages : {id, op: 'place', over: {data, w, h}, close: {data, w, h}} → {id, result}
 *            {id, op: 'sharp', frames: [{t, data, w, h}]} → {id, result: {best, all}}
 *            {id, op: 'colors', data, w, h, poly} → {id, result: {colors, dots}}
 *            {id, op: 'edges', frags: [{id, data, w, h, poly}]} → {id, result: [paires]}
 *            {id, op: 'variants', blob, which: ['r0', 'r90'…]} → {id, result: {w, h, prints: {r0: print, …}}}
 * Rien ne part sur Internet : seulement des pixels déjà dans la page. */
'use strict';
importScripts('app-epv-core.js?v=1', 'app-image-prints.js?v=1');
const C = self.LCNDA_EPV_CORE, P = self.LCNDA_IMGPRINT;
function printOf(rgba, w, h, orig) {
    const ws = P.workSize(w, h), c = new OffscreenCanvas(ws.w, ws.h), g = c.getContext('2d', {willReadFrequently: true});
    const src = new OffscreenCanvas(w, h); src.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, ws.w, ws.h); g.drawImage(src, 0, 0, ws.w, ws.h);
    return P.fromPixels(g.getImageData(0, 0, ws.w, ws.h).data, ws.w, ws.h, orig || {w, h});
}
self.onmessage = async e => {
    const m = e.data || {}, id = m.id;
    try {
        let result = null;
        if (m.op === 'place') result = C.placeZoom({rgba: m.over.data, w: m.over.w, h: m.over.h}, {rgba: m.close.data, w: m.close.w, h: m.close.h}, m.opts || {});
        else if (m.op === 'sharp') result = C.sharpest(m.frames.map(f => ({t: f.t, rgba: f.data, w: f.w, h: f.h})));
        else if (m.op === 'colors') { const mask = C.polyMask(m.poly, m.w, m.h); result = {colors: C.dominantColors(m.data, m.w, m.h, mask, 5), dots: C.dotScreen(C.gray(m.data, m.w, m.h), m.w, m.h, mask)}; }
        else if (m.op === 'edges') result = C.matchEdges(m.frags.map(f => ({id: f.id, edges: C.edgeProfiles(f.data, f.w, f.h, f.poly)})));
        else if (m.op === 'variants') {
            const bmp = await createImageBitmap(m.blob), W = bmp.width, H = bmp.height;
            const k = Math.min(1, 512 / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
            const cv = new OffscreenCanvas(w, h), g = cv.getContext('2d', {willReadFrequently: true}); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h); bmp.close?.();
            const base = g.getImageData(0, 0, w, h).data, prints = {};
            for (const t of m.which || C.DIHEDRAL) { const d = t === 'r0' ? {data: base, w, h} : C.dihedral(base, w, h, t); const sw = d.w === w ? W : H, sh = d.w === w ? H : W; prints[t] = printOf(new Uint8ClampedArray(d.data), d.w, d.h, {w: sw, h: sh}); }
            result = {w: W, h: H, prints};
        } else throw new Error('Calcul inconnu');
        self.postMessage({id, result});
    } catch (err) { self.postMessage({id, error: String(err?.message || err || 'Calcul impossible').slice(0, 150)}); }
};
