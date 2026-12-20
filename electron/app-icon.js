'use strict';
/**
 * 🎨 Couleurs de l'icône de l'app (Réglages → 🎨 Apparence → « Icône de l'app » ; maquette validée docs/design/icone-couleurs.html).
 *
 * Trois couleurs : le fond (le carré aux coins arrondis), les trois rectangles (les deux parents et l'enfant), le trait de filiation.
 * L'icône est REDESSINÉE ici, pendant que l'app est ouverte, sans jamais toucher aux fichiers de l'app (icône livrée, paquet
 * signé) :
 *   - Mac : app.dock.setIcon(image) — le Dock, tant que l'app est ouverte ; « ↺ » remet l'icon.png d'origine ;
 *   - Windows / Linux : BrowserWindow.setIcon(image) pour chaque fenêtre (barre des tâches, coin de la fenêtre).
 * Quand l'app est fermée, le système montre l'icône rangée dans l'app (Finder, menu Démarrer, Dock d'une app fermée) :
 * la changer abîmerait la signature. Le choix est gardé (config.json, « appIcon ») et revient à chaque ouverture.
 *
 * Aucun SVG n'est lu ni interprété : les formes de electron/build/icon.svg (grille de 1024) sont écrites ci-dessous et
 * peintes point par point (4 × 4 échantillons par pixel), puis rangées dans un PNG (zlib de Node). Les couleurs sont
 * vérifiées strictement (« #rrggbb », rien d'autre) : aucune injection possible.
 * La page n'envoie que {bg, box, line} ; les couleurs de départ (#ffffff, #000000, #000000) = « remettre l'icône d'origine ».
 */
const zlib = require('node:zlib');

const DEFAULT = Object.freeze({ bg: '#ffffff', box: '#000000', line: '#000000' });
/** les formes de electron/build/icon.svg (grille 1024) : vérifiées contre le fichier par tests/test-icone-app.js */
const SHAPES = Object.freeze({
  round: Object.freeze({ x: 100, y: 100, w: 824, h: 824, r: 185 }),
  box: Object.freeze([[217, 300, 250, 78], [557, 300, 250, 78], [262, 610, 500, 122]]),
  line: Object.freeze([[332, 401, 20, 109], [672, 401, 20, 109], [332, 490, 360, 20], [502, 510, 20, 77]]),
});
const HEX = /^#[0-9a-f]{6}$/;
const KEYS = ['bg', 'box', 'line'];

/** « #rrggbb » (minuscules ou majuscules), sinon '' — aucune autre écriture (ni #abc, ni nom, ni url(), ni espace) */
function cleanHex(v) {
  if (typeof v !== 'string' || v.length !== 7) return '';
  const s = v.toLowerCase();
  return HEX.test(s) ? s : '';
}
/** {bg, box, line} : exactement ces trois clés, chacune « #rrggbb » ; sinon null */
function cleanColors(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  if (Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null) return null;
  const own = Object.keys(v);
  if (own.length !== 3 || !KEYS.every((k) => own.includes(k))) return null;
  const out = {};
  for (const k of KEYS) { const c = cleanHex(v[k]); if (!c) return null; out[k] = c; }
  return out;
}
const isDefault = (c) => !!c && KEYS.every((k) => c[k] === DEFAULT[k]);
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function inRound(x, y) {
  const { x: rx, y: ry, w, h, r } = SHAPES.round;
  if (x < rx || y < ry || x >= rx + w || y >= ry + h) return false;
  const cx = x < rx + r ? rx + r : x > rx + w - r ? rx + w - r : x;
  const cy = y < ry + r ? ry + r : y > ry + h - r ? ry + h - r : y;
  const dx = x - cx, dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}
const inAny = (list, x, y) => { for (let i = 0; i < list.length; i++) { const q = list[i]; if (x >= q[0] && x < q[0] + q[2] && y >= q[1] && y < q[1] + q[3]) return true; } return false; };

/** l'icône peinte : RGBA (alpha non prémultiplié), size × size ; les coins hors du carré arrondi restent transparents */
function rgba(colors, size = 512) {
  const c = cleanColors(colors);
  if (!c) throw new TypeError('couleurs invalides');
  const n = Math.max(16, Math.min(1024, Math.round(Number(size) || 512)));
  const pal = { bg: rgbOf(c.bg), box: rgbOf(c.box), line: rgbOf(c.line) };
  const out = Buffer.alloc(n * n * 4);
  const S = 4, k = 1024 / n, step = k / S;
  // seuls les pixels traversés par un bord (ligne ou colonne d'un bord droit, coins arrondis) sont échantillonnés 4 × 4 ;
  // les autres ont une seule couleur (leur centre) : 10 fois plus rapide, le même dessin
  const { x: RX, y: RY, w: RW, h: RH, r: RR } = SHAPES.round;
  const all = [[RX, RY, RW, RH], ...SHAPES.box, ...SHAPES.line];
  const xs = [...new Set(all.flatMap(([x, , w]) => [x, x + w]))], ys = [...new Set(all.flatMap(([, y, , h]) => [y, y + h]))];
  const cut = (edges, p) => edges.some((e) => e > p * k && e < (p + 1) * k);
  const colEdge = Array.from({ length: n }, (_, p) => cut(xs, p)), rowEdge = Array.from({ length: n }, (_, p) => cut(ys, p));
  const arcX = (p) => (p + 1) * k > RX && p * k < RX + RR || (p + 1) * k > RX + RW - RR && p * k < RX + RW;
  const arcY = (p) => (p + 1) * k > RY && p * k < RY + RR || (p + 1) * k > RY + RH - RR && p * k < RY + RH;
  const colArc = Array.from({ length: n }, (_, p) => arcX(p)), rowArc = Array.from({ length: n }, (_, p) => arcY(p));
  const colorAt = (x, y) => (!inRound(x, y) ? null : inAny(SHAPES.line, x, y) ? pal.line : inAny(SHAPES.box, x, y) ? pal.box : pal.bg);
  for (let py = 0; py < n; py++) {
    for (let px = 0; px < n; px++) {
      const o = (py * n + px) * 4;
      if (!colEdge[px] && !rowEdge[py] && !(colArc[px] && rowArc[py])) {
        const col = colorAt((px + 0.5) * k, (py + 0.5) * k);
        if (col) { out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; out[o + 3] = 255; }
        continue;
      }
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < S; sy++) {
        const y = py * k + (sy + 0.5) * step;
        for (let sx = 0; sx < S; sx++) {
          const col = colorAt(px * k + (sx + 0.5) * step, y);
          if (!col) continue;
          r += col[0]; g += col[1]; b += col[2]; a++;
        }
      }
      if (a) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); out[o + 3] = Math.round((a / (S * S)) * 255); }
    }
  }
  return out;
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
/** RGBA → PNG (couleurs vraies + alpha, 8 bits, sans filtre) */
function encodePng(data, w, h) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; data.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const png = (colors, size = 512) => { const n = Math.max(16, Math.min(1024, Math.round(Number(size) || 512))); return encodePng(rgba(colors, n), n, n); };

/**
 * Ce que l'app de bureau fait de l'icône (les objets d'Electron sont donnés : essai possible dans Node, sans Electron).
 * @param {{app: any, BrowserWindow: any, nativeImage: any, platform?: string, defaultIconPath?: string, exists?: (p: string) => boolean, log?: (s: string) => void}} deps
 */
function createIconApplier({ app, BrowserWindow, nativeImage, platform = process.platform, defaultIconPath = '', exists = () => false, log = () => {} }) {
  let current = null; // {bg, box, line} choisies (null : l'icône d'origine)
  let image = null, original = null;
  const originalImage = () => {
    if (original) return original;
    try { if (defaultIconPath && exists(defaultIconPath)) { const img = nativeImage.createFromPath(defaultIconPath); if (img && !img.isEmpty()) original = img; } } catch { /* pas de fichier */ }
    if (!original) original = nativeImage.createFromBuffer(png(DEFAULT, platform === 'darwin' ? 512 : 256)); // les mêmes formes, les couleurs d'origine
    return original;
  };
  const setOn = (w, img) => { try { if (w && !w.isDestroyed() && typeof w.setIcon === 'function') w.setIcon(img); } catch (err) { log(`icône de la fenêtre : ${err.message}`); } };
  /** une nouvelle fenêtre (Windows / Linux) : la même icône que les autres, si une couleur est choisie */
  function applyTo(w) { if (platform !== 'darwin' && current && image) setOn(w, image); }
  /** colors : {bg, box, line} déjà vérifiées ; les couleurs de départ (ou null) remettent l'icône d'origine */
  function apply(colors) {
    const c = colors ? cleanColors(colors) : null;
    if (colors && !c) return { ok: false, error: 'Couleurs invalides.' };
    const reset = !c || isDefault(c);
    try {
      if (reset) {
        if (!current) return { ok: true, reset: true }; // déjà l'icône d'origine : rien à faire (on ne touche pas au Dock pour rien)
        current = null; image = null;
        const img = originalImage();
        if (platform === 'darwin') { if (app.dock) app.dock.setIcon(img); } // l'icon.png d'origine (lu, jamais modifié)
        else BrowserWindow.getAllWindows().forEach((w) => setOn(w, img));
        return { ok: true, reset: true };
      }
      image = nativeImage.createFromBuffer(png(c, platform === 'darwin' ? 512 : 256));
      current = c;
      if (platform === 'darwin') { if (app.dock) app.dock.setIcon(image); }
      else BrowserWindow.getAllWindows().forEach((w) => setOn(w, image));
      return { ok: true };
    } catch (err) {
      log(`icône de l'app : ${err.message}`);
      return { ok: false, error: 'L’icône n’a pas pu être changée.' };
    }
  }
  return { apply, applyTo, current: () => (current ? { ...current } : null) };
}

module.exports = { DEFAULT, SHAPES, cleanHex, cleanColors, isDefault, rgba, encodePng, png, crc32, createIconApplier };
