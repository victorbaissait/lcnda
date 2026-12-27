#!/usr/bin/env node
/* L'écran d'attente de la version portable de Windows : electron/build/attente.svg → electron/build/attente.bmp (24 bits, ce que demande
 * l'installateur NSIS ; package.json : build.portable.splashImage). Demande Playwright et la police Arial (ou Liberation Sans, mêmes largeurs).
 *   node scripts/attente-windows.js */
'use strict';
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../electron/build');
/** 24 bits, lignes de bas en haut, chaque ligne complétée à 4 octets */
function bmp(w, h, rgba) {
    const ligne = Math.ceil(w * 3 / 4) * 4, b = Buffer.alloc(54 + ligne * h);
    b.write('BM'); b.writeUInt32LE(b.length, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14); b.writeInt32LE(w, 18); b.writeInt32LE(h, 22);
    b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28); b.writeUInt32LE(ligne * h, 34); b.writeInt32LE(2835, 38); b.writeInt32LE(2835, 42);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, d = 54 + y * ligne + x * 3; b[d] = rgba[s + 2]; b[d + 1] = rgba[s + 1]; b[d + 2] = rgba[s]; }
    return b;
}
module.exports = {bmp};
if (require.main === module) (async () => {
    const svg = fs.readFileSync(path.join(DIR, 'attente.svg'), 'utf8'), nav = await require('playwright').chromium.launch(), p = await nav.newPage();
    const r = await p.evaluate(async s => {
        const i = new Image(); i.src = URL.createObjectURL(new Blob([s], {type: 'image/svg+xml'})); await i.decode();
        const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
        return {w: c.width, h: c.height, d: Array.from(x.getImageData(0, 0, c.width, c.height).data)};
    }, svg);
    await nav.close();
    fs.writeFileSync(path.join(DIR, 'attente.bmp'), bmp(r.w, r.h, r.d)); console.log(`electron/build/attente.bmp : ${r.w} × ${r.h}`);
})();
