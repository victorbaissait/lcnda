/**
 * 🔄 Convertir, compresser, recadrer — l'écran (maquette validée : docs/design/convertir-fichiers.html).
 * Le moteur sans écran : app-convertir-formats.js (window.LCNDA_CONVERT). Rien n'est recréé : ce fichier BRANCHE ce qui existait.
 *  - Le travail : les images par les fonctions de « ⚙️ Traitements par lot » (ext.batchInternals : imageCanvas, opCrop, opResize,
 *    encodeCanvas, runDoc, runSheet) ; le TIFF écrit par la Retouche (ext.rtTiff) ; les sons par ext.audioEngine (MP3 LAME, Opus,
 *    FLAC, WAV, AIFF) ; les vidéos par ext.animExport (muxeurs WebM et MP4, GIF, encodeAudio) ; les PDF par pdf.js (ext.loadPdfLibs),
 *    ext.vectorInternals.makePdf et ext.layoutPdfA.build ; l'OCR par A().loadOcrEngine ; les GEDCOM par le serveur (lib/convertir.php,
 *    rien n'est écrit dans la base) ; le ZIP par LCNDA_SHEET.makeZip ; le rangement par lot_begin / lot_item / lot_undo (lib/lots.php, ↶).
 *  - Lus en plus (chargés à la demande, jamais au démarrage) : TIFF (UTIF.js + pako, MIT), HEIC (libheif-js, LGPL-3.0).
 *  - MP4 (H.264) : l'encodeur de l'ordinateur (WebCodecs) s'il existe, sinon FFmpeg s'il est déjà installé (electron/ffmpeg.js),
 *    sinon une explication avec les étapes pour l'installer. M4A / AAC n'est pas proposé (pas d'encodeur libre) : Opus ou MP3.
 *  - La fenêtre « 🔄 Convertir, compresser » : Que veux-tu ? · Pour quoi faire ? · Avant → Après · ⚙️ Réglages avancés ▸ ·
 *    Et l'original ? · « ⚙️ Plus de réglages (Traitements par lot) » (la même recette passe au lot).
 *  - Le menu d'un fichier (clic droit, ⋯) : groupes Ouvrir / Transformer / Utiliser ; « ✏️ Retoucher » ouvre le bon outil.
 *  - L'entrée « 🔄 Convertir, compresser… » des ⤓ Exporter des outils (ext.convertEntry) ; 📤 Envoyer vers… (plusieurs images).
 *  - L'outil « 🔄 Convertisseur » (🛠️ Outils de modification → Données, et 🧰 Petits outils) : rien n'entre dans la base sans
 *    « ＋ Ajouter à mes documents ».
 * Réglage : genealogie-convertir (fenêtre avancée ouverte ou non, l'original, les derniers choix). Rien n'est envoyé en ligne.
 * Essai : tests/test-convertir.js
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = () => window.LCNDA_CONVERT;
    const B = () => window.LCNDA_BATCH;
    const BI = () => ext.batchInternals || {};
    const T = (s, v) => { const I = window.LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => (A()?.toast ? A().toast(m, k, o) : console.info(m));
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    const plural = (n, w, p) => (A()?.plural ? A().plural(n, w, p) : `${n} ${w}${n > 1 ? 's' : ''}`);
    const kiosk = () => !!(A()?.state?.kiosk || document.documentElement.dataset.kiosk === '1' || document.body?.classList.contains('kiosk-mode') || document.body?.classList.contains('is-kiosk'));
    const guest = () => !!(window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'));
    const readOnly = () => kiosk() || guest();
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error(T('le navigateur n’a pas pu écrire l’image')))), type, q));
    const u8of = async b => new Uint8Array(await b.arrayBuffer());
    const tick = () => new Promise(r => setTimeout(r, 0));
    const download = (blob, name) => { if (ext.downloadBlob) return ext.downloadBlob(blob, name); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
    const fmtDur = s => { s = Math.max(0, Math.round(Number(s) || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };

    /* ═════ Le réglage gardé ═════ */
    const prefs = () => { try { return C().cleanPrefs(JSON.parse(localStorage.getItem(C().KEY) || '{}')); } catch (_) { return C().cleanPrefs({}); } };
    const savePrefs = p => { try { localStorage.setItem(C().KEY, JSON.stringify(C().cleanPrefs({...prefs(), ...p}))); } catch (_) {} };

    /* ═════ Les bibliothèques en plus (à la demande) ═════ */
    const scripts = new Map();
    const loadScript = src => { if (!scripts.has(src)) { const p = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => { scripts.delete(src); ko(new Error(T('Un module de conversion est introuvable ({f}).', {f: src.split('/').slice(-2, -1)[0]}))); }; document.head.appendChild(s); }); scripts.set(src, p); } return scripts.get(src); };
    const VENDOR = {pako: 'assets/vendor/pako/pako_inflate.min.js?v=1', utif: 'assets/vendor/utif/UTIF.js?v=1', heif: 'assets/vendor/libheif/libheif.js?v=1'};
    async function loadUtif() { if (!window.pako) await loadScript(VENDOR.pako); if (!window.UTIF) await loadScript(VENDOR.utif); return window.UTIF; }
    let heifP = null;
    function loadHeif() {
        heifP ||= (async () => { if (!window.libheif) await loadScript(VENDOR.heif); let m = window.libheif(); if (m && typeof m.then === 'function') m = await m; if (m?.ready && typeof m.ready.then === 'function') await m.ready; return m; })();
        heifP.catch(() => { heifP = null; });
        return heifP;
    }
    /** une image → bitmap : ce que le navigateur sait lire, plus le TIFF (UTIF.js) et le HEIC (libheif-js) */
    async function bitmap(blob) {
        const head = new Uint8Array(await blob.slice(0, 64).arrayBuffer()), kind = C().sniff(head);
        if (kind === 'tiff') {
            const U = await loadUtif(), buf = await blob.arrayBuffer(), ifds = U.decode(buf);
            const page = ifds.filter(f => f.t256 && f.t257).sort((a, b) => b.t256[0] * b.t257[0] - a.t256[0] * a.t257[0])[0] || ifds[0];
            if (!page) throw new Error(T('TIFF illisible.'));
            U.decodeImage(buf, page, ifds); const rgba = U.toRGBA8(page);
            return createImageBitmap(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, page.width * page.height * 4), page.width, page.height));
        }
        if (kind === 'heic') {
            try { return await createImageBitmap(blob, {imageOrientation: 'from-image'}); } catch (_) { /* le navigateur ne sait pas : libheif */ }
            const m = await loadHeif(), img = new m.HeifDecoder().decode(await u8of(blob))[0];
            if (!img) throw new Error(T('HEIC illisible.'));
            const w = img.get_width(), h = img.get_height(), id = new ImageData(w, h);
            await new Promise((ok, ko) => img.display(id, r => (r ? ok() : ko(new Error(T('HEIC illisible.'))))));
            img.free?.();
            return createImageBitmap(id);
        }
        return createImageBitmap(blob, {imageOrientation: 'from-image'});
    }
    ext.convertBitmap = bitmap; // aussi pour ⚙️ Traitements par lot (heritage-lot.js)
    /** TIFF sans perte : l'écrivain de la Retouche (ext.rtTiff), avec ses points par pouce */
    ext.convertEncodeTiff = async (c, dpi = 300) => { if (!ext.rtTiff) throw new Error(T('La Retouche des photos n’est pas chargée : le TIFF ne peut pas s’écrire.')); return new Blob([ext.rtTiff(c, dpi || 300)], {type: 'image/tiff'}); };

    /* ═════ Ce que cet ordinateur sait faire ═════ */
    let capsP = null;
    function caps(again = false) {
        if (capsP && !again) return capsP;
        capsP = (async () => {
            const out = {avif: true, webp: true, opus: false, webcodecs: typeof window.VideoEncoder !== 'undefined', vp9: false, vp8: false, av1: false, avc: '', aac: false, ffmpeg: null, ffmpegChecked: false};
            try { out.avif = BI().canAvif ? await BI().canAvif() : true; } catch (_) { out.avif = false; }
            try { out.opus = ext.audioEngine?.opusSupported ? await ext.audioEngine.opusSupported() : false; } catch (_) {}
            try { if (ext.animExport?.capabilities) Object.assign(out, await ext.animExport.capabilities(1280, 720)); } catch (_) {}
            if (out.webcodecs) { try { out.av1 = (await VideoEncoder.isConfigSupported({codec: 'av01.0.04M.08', width: 1280, height: 720, bitrate: 2e6, framerate: 30})).supported; } catch (_) { out.av1 = false; } }
            try { if (window.lcnda?.ffmpeg?.detect) { const f = await window.lcnda.ffmpeg.detect(again); out.ffmpeg = f?.found ? f : null; } } catch (_) {}
            out.ffmpegChecked = true; out.electron = !!window.lcnda;
            return out;
        })();
        return capsP;
    }

    /* ═════ Les fichiers ═════ */
    /** un fichier à convertir : {uid, name, kind, ext, bytes, src: 'base'|'pc'|'tool', media?, blob?, info} */
    let seq = 0;
    const fromMedia = m => { const fn = String(m.filename || ''), e = C().extOf(fn); const title = String(m.title || '').trim(); return {uid: `c${++seq}`, src: 'base', media: {id: Number(m.id), filename: fn, title, media_type: m.media_type || ''}, name: `${(title || C().baseOf(fn) || `media-${m.id}`).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120)}.${e}`, ext: e, kind: C().kindOf(fn) === 'other' && m.media_type === 'image' ? 'image' : C().kindOf(fn), bytes: 0, info: {}}; };
    const fromBlob = (blob, name, src = 'pc') => { const e = C().extOf(name) || ''; return {uid: `c${++seq}`, src, blob, name: String(name || 'fichier').slice(0, 150), ext: e, kind: C().kindOf(name, blob.type), bytes: blob.size, info: {}}; };
    async function blobOf(it) {
        if (it.blob) return it.blob;
        const r = await fetch(`media/${encodeURIComponent(it.media.filename)}`, {cache: 'no-cache'});
        if (!r.ok) throw new Error(T('« {name} » : fichier introuvable dans le dossier des médias', {name: it.name}));
        it.blob = await r.blob(); it.bytes = it.blob.size; return it.blob;
    }
    const metaOf = (el, ev) => new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error('timeout')), 15000); el.addEventListener(ev, () => { clearTimeout(t); ok(); }, {once: true}); el.addEventListener('error', () => { clearTimeout(t); ko(new Error(T('fichier illisible'))); }, {once: true}); });
    /** ce qu'on sait du fichier : vraie sorte (premiers octets), taille, dimensions, durée, pages */
    async function probe(it) {
        try {
            const b = await blobOf(it); it.bytes = b.size;
            const real = C().sniff(new Uint8Array(await b.slice(0, 64).arrayBuffer()));
            if (real && real !== C().extOf(it.name).replace('jpeg', 'jpg').replace(/^tif$/, 'tiff').replace(/^heif$/, 'heic')) {
                const k = C().kindOf(`x.${real}`);
                if (k !== 'other' && (k !== it.kind || !it.ext)) { it.note = T('Le fichier est en réalité un {f} (son nom dit « .{e} »).', {f: real.toUpperCase(), e: it.ext || '?'}); it.kind = k; it.ext = real; }
            }
            if (it.kind === 'image') { const bm = await bitmap(b); it.info = {w: bm.width, h: bm.height, ext: it.ext.replace('jpeg', 'jpg')}; bm.close?.(); }
            else if (it.kind === 'audio' || it.kind === 'video') {
                const el = document.createElement(it.kind); el.preload = 'metadata'; el.muted = true; const url = URL.createObjectURL(b); el.src = url;
                try { await metaOf(el, 'loadedmetadata'); it.info = {dur: Number.isFinite(el.duration) ? el.duration : 0, w: el.videoWidth || 0, h: el.videoHeight || 0, ext: it.ext, channels: 2}; } finally { URL.revokeObjectURL(url); }
                if (it.kind === 'video' && !it.info.w) it.bad = T('Cette vidéo ne se lit pas dans l’appli (format ou codec inconnu).');
            } else if (it.kind === 'pdf') {
                try { const {pdfjs} = await ext.loadPdfLibs(); const d = await pdfjs.getDocument({data: await u8of(b), isEvalSupported: false}).promise; it.info = {pages: d.numPages, ext: 'pdf'}; d.destroy?.(); } catch (_) { it.info = {pages: 1, ext: 'pdf'}; }
            } else it.info = {ext: it.ext};
            it.info.bytes = it.bytes;
        } catch (err) { it.bad = it.kind === 'image' ? T('Image illisible : {e}', {e: err.message}) : err.message; }
        it.ready = true; return it;
    }

    /* ═════ Le travail : un fichier → des fichiers ═════ */
    const outName = (it, ext, suffix = '') => `${C().baseOf(it.name)}${suffix}.${ext}`;
    class Stop extends Error {}
    /** l'image : bitmap → (recadrer) → (réduire) → format ; Exif gardé pour JPG → JPG ; points par pouce */
    async function runImage(it, s, notes) {
        const blob = await blobOf(it), bm = await bitmap(blob);
        let c = canvas(bm.width, bm.height); c.getContext('2d').drawImage(bm, 0, 0); bm.close?.();
        if (s.crop && (s.crop.ratio || s.crop.rotate || s.crop.flipH)) c = BI().opCrop(c, {margin: 0, ratio: s.crop.ratio || '', rotate: s.crop.rotate || 0, flipH: !!s.crop.flipH, flipV: false});
        if (s.maxSide && Math.max(c.width, c.height) > s.maxSide) c = BI().opResize(c, {by: 'long', long: s.maxSide, noUp: true, keep: true});
        let out;
        if (s.out === 'tiff') out = await ext.convertEncodeTiff(c, s.dpi || 300);
        else if (s.out === 'gif') { const x = c.getContext('2d', {willReadFrequently: true}); out = new Blob([ext.animExport.gif({w: c.width, h: c.height, frames: [x.getImageData(0, 0, c.width, c.height).data], delay: 0, loop: false})], {type: 'image/gif'}); }
        else if (s.out === 'pdf') {
            const j = await toBlob(withWhite(c), 'image/jpeg', s.q / 100), k = 72 / (s.dpi || 150);
            out = ext.vectorInternals.makePdf([{jpeg: await u8of(j), w: c.width, h: c.height, pw: c.width * k, ph: c.height * k}], C().baseOf(it.name));
        } else {
            const q = s.lossless && s.out === 'webp' ? 1 : s.q / 100;
            out = await BI().encodeCanvas(c, s.out, q, s.maxKb || 0, notes);
            let u = null;
            if (s.meta === 'keep' && s.out === 'jpg' && ['jpg', 'jpeg'].includes(it.info.ext || it.ext)) { u = C().jpegCopyExif(await u8of(blob), await u8of(out)); }
            if (s.dpi && (s.out === 'jpg' || s.out === 'png')) { u = u || await u8of(out); u = s.out === 'jpg' ? C().jpegDpi(u, s.dpi) : C().pngDpi(u, s.dpi); }
            if (s.meta === 'keep' && s.out !== 'jpg' && !s.dpi) notes.push(T('Les informations de la photo (Exif) ne se gardent qu’en JPG.'));
            if (u) out = new Blob([u], {type: out.type});
            // « 🪶 Plus léger » ne rend jamais plus lourd : même format, même taille → l'original (sans ses informations privées)
            const e0 = (it.info.ext || it.ext || '').replace('jpeg', 'jpg');
            if (s.mode === 'light' && e0 === s.out && out.size >= blob.size && c.width === it.info.w && c.height === it.info.h && !s.dpi) {
                let o = await u8of(blob); if (s.meta === 'strip') o = B().noMeta(o); // (le sens de la photo est gardé)
                out = new Blob([o], {type: out.type}); notes.push(T('Déjà léger : l’image d’origine est gardée (sans ses informations privées).'));
            }
        }
        return [{blob: out, name: outName(it, s.ext)}];
    }
    const withWhite = c => { const w = canvas(c.width, c.height), x = w.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w.width, w.height); x.drawImage(c, 0, 0); return w; };

    /** le son : décodé, coupé, mono / stéréo, rééchantillonné, normalisé, puis écrit (MP3, Opus, FLAC, WAV 16/24/32, AIFF) */
    async function decodeAudio(blob) {
        const E = ext.audioEngine; if (!E?.decode) throw new Error(T('le moteur du son n’est pas chargé'));
        try { return await E.decode(await blob.arrayBuffer()); } catch (_) { throw new Error(T('Pas de son lisible dans ce fichier.')); }
    }
    function trimBuf(buf, start, end) {
        const E = ext.audioEngine, sr = buf.sampleRate, a = Math.max(0, Math.floor((start || 0) * sr)), b = end > start ? Math.min(buf.length, Math.floor(end * sr)) : buf.length;
        if (a === 0 && b === buf.length) return buf;
        if (E.sliceBuf) return E.sliceBuf(buf, a, b);
        const out = new AudioBuffer({length: Math.max(1, b - a), numberOfChannels: buf.numberOfChannels, sampleRate: sr});
        for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(a, b), c);
        return out;
    }
    function normalize(buf, peakDb = -1) {
        let pk = 0; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; } }
        if (!pk) return buf; const g = Math.pow(10, peakDb / 20) / pk;
        for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= g; }
        return buf;
    }
    async function encodeSound(buf, s, name) {
        const E = ext.audioEngine;
        if (s.out === 'm4a' || s.out === 'aac') throw new Error(T(C().NOT_WRITABLE.m4a.why));
        if (s.normalize) normalize(buf);
        if ((s.rate && s.rate !== buf.sampleRate) || (s.channels && s.channels !== buf.numberOfChannels)) buf = await E.resampleBuffer(buf, s.rate || buf.sampleRate, s.channels || buf.numberOfChannels);
        if (s.out === 'wav' && s.bits !== 16) return new Blob([C().wav(Array.from({length: buf.numberOfChannels}, (_, c) => buf.getChannelData(c)), buf.sampleRate, s.bits)], {type: 'audio/wav'});
        const tags = s.title || s.artist ? {title: s.title || '', artist: s.artist || ''} : {title: C().baseOf(name)};
        const out = await E.encode(s.out === 'ogg' ? 'ogg' : s.out, buf, {kbps: s.kbps, tags});
        return out instanceof Blob ? out : new Blob([out], {type: B().MIME[s.out] || 'application/octet-stream'});
    }
    async function runAudio(it, s, notes) {
        let buf = trimBuf(await decodeAudio(await blobOf(it)), s.start, s.end);
        if (s.out === 'ogg' && !(await caps()).opus) { notes.push(T('Cet ordinateur ne sait pas écrire l’Opus : MP3 à la place.')); s = {...s, out: 'mp3', ext: 'mp3'}; }
        return [{blob: await encodeSound(buf, s, it.name), name: outName(it, s.ext)}];
    }

    /** la vidéo : image par image (le lecteur du navigateur), encodée par l'ordinateur (WebCodecs), mise en boîte par ext.animExport */
    async function videoFrames(it, s, {fps, H, each, signal, onProgress}) {
        const blob = await blobOf(it), url = URL.createObjectURL(blob), v = document.createElement('video');
        v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = url;
        try {
            await metaOf(v, 'loadeddata');
            const vw = v.videoWidth, vh = v.videoHeight, dur = v.duration || 0;
            if (!vw || !vh) throw new Error(T('Cette vidéo ne se lit pas dans l’appli (format ou codec inconnu).'));
            const start = Math.min(dur, s.start || 0), end = s.end > start ? Math.min(dur, s.end) : dur;
            // le recadrage (au milieu) et la taille de sortie (paire, jamais plus grande que la source)
            let sx = 0, sy = 0, sw = vw, sh = vh;
            if (s.crop) { const [a, b] = s.crop.split(':').map(Number); if (a && b) { if (vw / vh > a / b) { sw = Math.round(vh * a / b); sx = Math.round((vw - sw) / 2); } else { sh = Math.round(vw * b / a); sy = Math.round((vh - sh) / 2); } } }
            const oh = Math.min(sh, H || sh), ow = Math.round(sw * oh / sh);
            const W2 = Math.max(2, ow - (ow % 2)), H2 = Math.max(2, oh - (oh % 2));
            const cv = canvas(W2, H2), g = cv.getContext('2d', {willReadFrequently: true});
            const n = Math.max(1, Math.floor((end - start) * fps));
            for (let i = 0; i < n; i++) {
                if (signal?.stop) throw new Stop(T('Arrêté'));
                const t = Math.min(end - 0.001, start + i / fps);
                if (Math.abs(v.currentTime - t) > 0.0005) { v.currentTime = t; await metaOf(v, 'seeked'); }
                g.drawImage(v, sx, sy, sw, sh, 0, 0, W2, H2);
                await each(cv, g, i, n, Math.round((t - start) * 1e6));
                if (i % 3 === 0) onProgress?.(i / n);
            }
            return {W: W2, H: H2, n, dur: end - start, start, end};
        } finally { v.removeAttribute('src'); v.load?.(); URL.revokeObjectURL(url); }
    }
    const av1C = codec => { const lvl = Number(/^av01\.\d\.(\d+)/.exec(codec)?.[1] || 4); return Uint8Array.from([0x81, lvl & 31, 0x0C, 0x00]); }; // profil 0, 8 bits, 4:2:0
    async function ffmpegMissing() {
        const c = await caps(true);
        const err = new Error(c.electron ? T('MP4 : il faut FFmpeg (libre et gratuit) sur cet ordinateur.') : T('MP4 : ce navigateur ne sait pas le fabriquer. Dans l’application de bureau, avec FFmpeg installé, c’est possible.'));
        err.ffmpeg = true; return err;
    }
    async function runVideo(it, s, notes, ctl) {
        const cp = await caps(), out = s.out;
        if (['mp3', 'ogg', 'wav', 'flac'].includes(out)) { // 🔊 le son seul
            const a = {...s, kbps: out === 'ogg' ? Math.min(256, s.akbps || 96) : Math.max(128, s.akbps || 192), bits: 16, rate: 0, channels: 0, ext: out};
            if (out === 'ogg' && !cp.opus) { notes.push(T('Cet ordinateur ne sait pas écrire l’Opus : MP3 à la place.')); a.out = 'mp3'; a.ext = 'mp3'; }
            const buf = trimBuf(await decodeAudio(await blobOf(it)), s.start, s.end);
            return [{blob: await encodeSound(buf, a, it.name), name: outName(it, a.ext)}];
        }
        const fps0 = s.fps || 30, onProgress = ctl.progress;
        if (['gif', 'webp-anim', 'apng', 'png-zip'].includes(out)) { // images animées, ou une image par seconde
            const fps = out === 'png-zip' ? (s.fps ? Math.min(s.fps, 5) : 1) : Math.min(fps0, out === 'gif' ? 15 : 20);
            const maxDur = out === 'png-zip' ? 600 : 60, s2 = {...s, end: s.end || 0};
            if (((s.end || it.info.dur) - (s.start || 0)) > maxDur) { s2.end = (s.start || 0) + maxDur; notes.push(T('Seulement les {n} premières secondes (au-delà, le fichier serait énorme).', {n: maxDur})); }
            const frames = [];
            const r = await videoFrames(it, s2, {fps, H: s.height || 360, signal: ctl, onProgress,
                each: async (cv, g) => {
                    if (out === 'gif') frames.push(g.getImageData(0, 0, cv.width, cv.height).data.slice());
                    else if (out === 'webp-anim') frames.push(await u8of(await toBlob(cv, 'image/webp', Math.max(0.3, s.quality / 10))));
                    else frames.push(await u8of(await toBlob(cv, 'image/png')));
                }});
            if (out === 'gif') return [{blob: new Blob([ext.animExport.gif({w: r.W, h: r.H, frames, delay: Math.round(100 / fps)})], {type: 'image/gif'}), name: outName(it, 'gif')}];
            if (out === 'webp-anim') { if (!frames.length || C().sniff(frames[0]) !== 'webp') throw new Error(T('Ce navigateur ne sait pas écrire le WebP.')); return [{blob: new Blob([C().webpAnim(frames, r.W, r.H, 1000 / fps)], {type: 'image/webp'}), name: outName(it, 'webp')}]; }
            if (out === 'apng') return [{blob: new Blob([C().apng(frames, 1000 / fps)], {type: 'image/png'}), name: outName(it, 'png')}];
            const files = frames.map((d, i) => ({name: `${C().baseOf(it.name)}-${String(i + 1).padStart(4, '0')}.png`, data: d, store: true}));
            return [{blob: await window.LCNDA_SHEET.makeZip(files), name: outName(it, 'zip')}];
        }
        // WebM (VP9, VP8, AV1) ou MP4 (H.264)
        const wantMp4 = out === 'mp4', wantAv1 = out === 'webm-av1';
        if (wantMp4 && !(cp.webcodecs && cp.avc)) { // l'ordinateur ne sait pas : FFmpeg ?
            if (!cp.ffmpeg) throw await ffmpegMissing();
            onProgress?.(0.05, T('FFmpeg travaille…'));
            const r = await window.lcnda.ffmpeg.toMp4(await u8of(await blobOf(it)), {ext: it.ext, height: s.height, quality: s.quality, akbps: s.akbps, start: s.start, end: s.end, fps: s.fps});
            if (!r?.ok) throw new Error(r?.error === 'ffmpeg-absent' ? T('MP4 : il faut FFmpeg (libre et gratuit) sur cet ordinateur.') : T('FFmpeg n’a pas réussi : {e}', {e: r?.error || '?'}));
            notes.push(T('Fait par FFmpeg (installé sur cet ordinateur).'));
            return [{blob: new Blob([r.data], {type: 'video/mp4'}), name: outName(it, 'mp4')}];
        }
        if (!cp.webcodecs || (!wantMp4 && !wantAv1 && !(cp.vp9 || cp.vp8)) || (wantAv1 && !cp.av1)) throw new Error(wantAv1 ? T('Cet ordinateur ne sait pas encore fabriquer d’AV1 : choisis le VP9.') : T('Cet ordinateur ne sait pas fabriquer de WebM.'));
        const fps = Math.min(30, fps0), chunks = []; let enc = null, err = null, desc = null, codec = '';
        const r = await videoFrames(it, s, {fps, H: s.height, signal: ctl, onProgress: k => onProgress?.(k * 0.9),
            each: async (cv, g, i, n, ts) => {
                if (!enc) {
                    codec = wantMp4 ? cp.avc : wantAv1 ? (cv.width * cv.height > 2073600 ? 'av01.0.08M.08' : 'av01.0.04M.08') : cp.vp9 ? (cv.width * cv.height > 2073600 ? 'vp09.00.51.08' : 'vp09.00.40.08') : 'vp8';
                    enc = new VideoEncoder({output: (chunk, meta) => { const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); chunks.push({data: d, ts: chunk.timestamp, key: chunk.type === 'key'}); const x = meta?.decoderConfig?.description; if (x && !desc) desc = new Uint8Array(x.buffer ? x.buffer.slice(x.byteOffset || 0, (x.byteOffset || 0) + x.byteLength) : x); }, error: e => { err = e; }});
                    const kbps = s.vkbps || C().videoKbps(cv.width, cv.height, fps, s.quality, out);
                    enc.configure({codec, width: cv.width, height: cv.height, bitrate: kbps * 1000, framerate: fps, ...(wantMp4 ? {avc: {format: 'avc'}} : {})});
                }
                if (err) throw err;
                const vf = new VideoFrame(cv, {timestamp: ts, duration: Math.round(1e6 / fps)});
                enc.encode(vf, {keyFrame: i % Math.max(1, Math.round(fps * (s.keyint || 2))) === 0}); vf.close();
                while (enc.encodeQueueSize > 4) await new Promise(res => setTimeout(res, 2));
            }});
        await enc.flush(); enc.close(); if (err) throw err;
        onProgress?.(0.93, T('Le son…'));
        let audio = null;
        if (s.akbps) {
            try {
                const E = ext.audioEngine; let buf = trimBuf(await decodeAudio(await blobOf(it)), r.start, r.end);
                if (buf.sampleRate !== 48000 || buf.numberOfChannels !== 2) buf = await E.resampleBuffer(buf, 48000, 2);
                if (wantMp4 && !cp.aac) notes.push(T('Cet ordinateur ne sait pas écrire le son AAC : la vidéo MP4 est muette.'));
                else if (!wantMp4 && !cp.opus) notes.push(T('Cet ordinateur ne sait pas écrire l’Opus : la vidéo est muette.'));
                else audio = await ext.animExport.encodeAudio(buf, wantMp4 ? 'mp4a.40.2' : 'opus', s.akbps);
            } catch (_) { notes.push(T('Pas de son dans cette vidéo.')); }
        }
        const bytes = wantMp4 ? ext.animExport.mp4({w: r.W, h: r.H, fps, frames: chunks, avcC: desc, audio})
            : ext.animExport.webm({w: r.W, h: r.H, codec: wantAv1 ? 'V_AV1' : codec === 'vp8' ? 'V_VP8' : 'V_VP9', frames: chunks, audio, durationMs: r.dur * 1000, vprivate: wantAv1 ? (desc || av1C(codec)) : null});
        return [{blob: new Blob([bytes], {type: wantMp4 ? 'video/mp4' : 'video/webm'}), name: outName(it, wantMp4 ? 'mp4' : 'webm')}];
    }

    /** le PDF : chaque page dessinée (pdf.js), puis un PDF plus léger, un PDF/A, des images, ou le texte (OCR si besoin) */
    async function runPdf(it, s, notes, ctl) {
        const {pdfjs} = await ext.loadPdfLibs(), doc = await pdfjs.getDocument({data: await u8of(await blobOf(it)), isEvalSupported: false}).promise;
        try {
            const n = doc.numPages, base = C().baseOf(it.name);
            if (s.out === 'pdf-txt') {
                const parts = []; let ocr = null, ocrPages = 0;
                for (let p = 1; p <= n; p++) {
                    if (ctl.stop) throw new Stop(T('Arrêté'));
                    const page = await doc.getPage(p), tc = await page.getTextContent();
                    let txt = tc.items.map(x => (x.str || '') + (x.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+\n/g, '\n').trim();
                    if (!txt && s.ocr) { ocr ||= await A().loadOcrEngine(); const c = await pageCanvas(page, 200, false); const res = await ocr.recognize(c, 'fra'); txt = String(res?.data?.text || '').trim(); ocrPages++; }
                    parts.push(n > 1 ? `── ${T('Page {n}', {n: p})} ──\n${txt}` : txt);
                    ctl.progress?.(p / n);
                }
                if (ocrPages) notes.push(T('{n} lue(s) par la lecture automatique (OCR) : vérifie le texte.', {n: plural(ocrPages, T('page'))}));
                return [{blob: new Blob(['\uFEFF' + parts.join('\n\n')], {type: 'text/plain;charset=utf-8'}), name: `${base}.txt`}];
            }
            const render = async (dpi, q) => {
                const pages = [];
                for (let p = 1; p <= n; p++) {
                    if (ctl.stop) throw new Stop(T('Arrêté'));
                    const page = await doc.getPage(p), vp1 = page.getViewport({scale: 1}), c = await pageCanvas(page, dpi, s.gray);
                    if (s.out === 'pdf-png') pages.push({name: `${base}-${String(p).padStart(3, '0')}.png`, data: await u8of(await toBlob(c, 'image/png')), store: true});
                    else { const j = await u8of(await toBlob(c, 'image/jpeg', q / 100)); pages.push(s.out === 'pdf-jpg' ? {name: `${base}-${String(p).padStart(3, '0')}.jpg`, data: j, store: true} : {jpeg: j, w: c.width, h: c.height, pw: vp1.width, ph: vp1.height, wPt: vp1.width, hPt: vp1.height}); }
                    ctl.progress?.(p / n * 0.9);
                }
                return pages;
            };
            if (s.out === 'pdf-png' || s.out === 'pdf-jpg') {
                const pages = await render(s.dpi, s.q);
                if (pages.length === 1) return [{blob: new Blob([pages[0].data], {type: s.out === 'pdf-png' ? 'image/png' : 'image/jpeg'}), name: pages[0].name}];
                return [{blob: await window.LCNDA_SHEET.makeZip(pages), name: `${base}.zip`}];
            }
            const make = pages => (s.out === 'pdf-a' && ext.layoutPdfA?.build ? new Blob([ext.layoutPdfA.build(pages, {title: base, lang: 'fr'})], {type: 'application/pdf'}) : ext.vectorInternals.makePdf(pages, base));
            let dpi = s.dpi, q = s.q, out = make(await render(dpi, q));
            for (let k = 0; k < 3 && s.maxKb && out.size > s.maxKb * 1024; k++) { dpi = Math.max(72, Math.round(dpi * 0.75)); q = Math.max(40, q - 10); out = make(await render(dpi, q)); }
            if (s.maxKb && out.size > s.maxKb * 1024) notes.push(T('⚠️ Plus lourd que voulu ({x}) : les pages ne peuvent pas être plus petites sans devenir illisibles.', {x: C().sizeText(out.size)}));
            if (s.out === 'pdf-light' && out.size >= it.bytes) notes.push(T('Ce PDF était déjà léger : la copie n’est pas plus petite.'));
            if (s.out === 'pdf-a' && !ext.layoutPdfA?.build) notes.push(T('PDF/A : le module n’est pas chargé, PDF ordinaire à la place.'));
            return [{blob: out, name: `${base}${s.out === 'pdf-a' ? ' (PDF-A)' : s.out === 'pdf-light' ? ' (léger)' : ''}.pdf`}];
        } finally { doc.destroy?.(); }
    }
    async function pageCanvas(page, dpi, gray) {
        const vp = page.getViewport({scale: dpi / 72}), c = canvas(vp.width, vp.height), x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        await page.render({canvasContext: x, viewport: vp}).promise;
        return gray ? BI().opGray(c, {mode: 'gray'}) : c;
    }

    /** documents et classeurs : les écrivains de « ⚙️ Traitements par lot » (LCNDA_TEXT, LCNDA_SHEET) ; le PDF par la fenêtre d'impression commune */
    const lotItem = async (it, s) => ({file: await blobOf(it), filename: it.name, name: it.name, title: C().baseOf(it.name)});
    const lotRow = (it, s) => ({encode: true, after: {ext: s.ext, base: C().baseOf(it.name), name: outName(it, s.ext)}, ops: ['format'], chain: []});
    async function runDoc(it, s, notes) {
        if (s.out === 'pdf') {
            const Tx = window.LCNDA_TEXT, r = await Tx.readFile(it.name, await (await blobOf(it)).arrayBuffer());
            const body = r.kind === 'html' ? String(r.html).replace(/^[\s\S]*?<body[^>]*>|<\/body>[\s\S]*$/gi, '').replace(/<script[\s\S]*?<\/script>/gi, '') : (r.doc.sections || []).map(x => Tx.htmlOf(x)).join('\n');
            await UI().printDocument(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(C().baseOf(it.name))}</title><style>body{font-family:Georgia,serif;line-height:1.5}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px}${r.doc ? Tx.stylesCss(r.doc.styles || [], 'body') : ''}</style></head><body>${body}</body></html>`);
            return {printed: true};
        }
        return [{blob: await BI().runDoc(await lotItem(it, s), lotRow(it, s), notes), name: outName(it, s.ext)}];
    }
    async function runSheet(it, s, notes) {
        const S = window.LCNDA_SHEET;
        if (s.out === 'pdf' || s.out === 'tsv') {
            const r = await S.readFile(it.name, await (await blobOf(it)).arrayBuffer()), calc = new S.Calc(r.wb);
            if (s.out === 'tsv') { notes.push(T('CSV : seulement la 1re feuille, sans mise en forme')); return [{blob: new Blob([S.toCSV(S.matrix(r.wb, calc, 0, null, {display: true}), {sep: '\t', bom: true})], {type: 'text/tab-separated-values;charset=utf-8'}), name: outName(it, 'tsv')}]; }
            const html = r.wb.sheets.map((sh, i) => { const rows = S.matrix(r.wb, calc, i, null, {display: true}); return `<h2>${esc(sh.name)}</h2><table>${rows.map((row, k) => `<tr>${row.map(v => `<${k ? 'td' : 'th'}>${esc(v ?? '')}</${k ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table>`; }).join('');
            await UI().printDocument(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(C().baseOf(it.name))}</title><style>@page{size:A4 landscape}body{font:11px system-ui,sans-serif}table{border-collapse:collapse;margin-bottom:1em}td,th{border:1px solid #888;padding:2px 4px}th{background:#eee}</style></head><body>${html}</body></html>`);
            return {printed: true};
        }
        return [{blob: await BI().runSheet(await lotItem(it, s), lotRow(it, s)), name: outName(it, s.ext)}];
    }
    /** GEDCOM : le serveur le relit dans une base vide en mémoire (rien n'est écrit dans la tienne) */
    async function runGedcom(it, s, notes) {
        const fd = new FormData(); fd.append('csrf', A().state.csrf); fd.append('target', s.out === 'xlsx' ? 'json' : s.out); fd.append('file', await blobOf(it), it.name);
        const r = await fetch('api.php?action=conv_gedcom', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state.csrf}});
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || T('Erreur {n}', {n: r.status})); }
        const n = Number(r.headers.get('X-Conv-Persons') || 0), from = decodeURIComponent(r.headers.get('X-Conv-From') || '');
        if (n) notes.push(T('{n} relues, rien n’a changé dans ta base.', {n: plural(n, T('personne'))}));
        if (s.out === 'utf8' && from) notes.push(T('Accents lus en {e}, écrits en UTF-8.', {e: from}));
        const base = C().baseOf(it.name);
        if (s.out === 'xlsx') {
            const j = await r.json(), S = window.LCNDA_SHEET, wb = S.newWorkbook(); wb.sheets[0].name = 'Personnes'; wb.sheets[0].cells = S.rowsToCells(j.rows || []);
            return [{blob: await S.toXlsx(S.normalize(wb)), name: `${base}.xlsx`}];
        }
        const blob = await r.blob(), name = /filename\*=UTF-8''([^;]+)/.exec(r.headers.get('Content-Disposition') || '')?.[1];
        return [{blob, name: name ? decodeURIComponent(name) : `${base}.${s.ext}`}];
    }
    const RUN = {image: runImage, audio: runAudio, video: runVideo, pdf: runPdf, doc: runDoc, sheet: runSheet, gedcom: runGedcom};

    /* ═════ Ranger le résultat : à côté (copie), à la place (version, ↶), ou ⤓ télécharger ═════ */
    async function store(results, mode, opts = {}) {
        const dl = results.filter(r => mode === 'download' || !r.src.media && !opts.addToDocs || !B().STORABLE.includes(C().extOf(r.name)));
        const keep = results.filter(r => !dl.includes(r));
        if (mode !== 'download') results.filter(r => dl.includes(r) && (r.src.media || opts.addToDocs)).forEach(r => r.notes.push(T('.{e} ne se range pas dans les médias : téléchargé.', {e: C().extOf(r.name)})));
        if (dl.length === 1) download(dl[0].blob, dl[0].name);
        else if (dl.length > 1) { const names = B().uniqueNames(dl.map(r => r.name)); download(await window.LCNDA_SHEET.makeZip(await Promise.all(dl.map(async (r, i) => ({name: names[i], data: await u8of(r.blob), store: /\.(jpe?g|png|webp|avif|gif|mp3|ogg|opus|flac|m4a|mp4|webm|zip|docx|xlsx|odt|ods|pdf)$/i.test(names[i])})))), `${T('Convertis')}.zip`); }
        if (!keep.length) return {stored: 0};
        const tok = (await post('lot_begin', {count: keep.length, name: T('🔄 Convertir')})).result.token;
        const ids = [];
        for (const r of keep) {
            const m = r.src.media, fam = f => ({image: 'image', pdf: 'pdf', audio: 'audio', video: 'video'}[C().kindOf(`x.${f}`)] || 'doc');
            let lm = m ? (mode === 'version' ? 'version' : 'copy') : 'new';
            if (lm === 'version' && (fam(C().extOf(r.name)) !== fam(C().extOf(m.filename)) || !['jpg', 'png', 'webp', 'avif', 'gif', 'pdf', 'mp3', 'wav', 'ogg', 'flac', 'mp4', 'webm', 'docx', 'odt', 'rtf', 'md', 'txt', 'html', 'xlsx', 'ods', 'csv'].includes(C().extOf(r.name)))) { lm = 'copy'; r.notes.push(T('Autre sorte de fichier : rangé à côté (copie), l’original ne bouge pas.')); }
            const fd = new FormData(); fd.append('csrf', A().state.csrf); fd.append('token', tok); fd.append('mode', lm); fd.append('media_id', m ? String(m.id) : ''); fd.append('name', r.name);
            fd.append('title', m ? (lm === 'copy' ? `${m.title || C().baseOf(m.filename)} (${C().extOf(r.name).toUpperCase()})` : m.title || '') : C().baseOf(r.name)); fd.append('file', r.blob, r.name);
            const res = await fetch('api.php?action=lot_item', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state.csrf}});
            const j = await res.json().catch(() => ({error: T('Réponse illisible du serveur')}));
            if (!res.ok || j.error) { r.notes.push(`⛔ ${j.error || res.status}`); r.failed = true; continue; }
            r.stored = j.result; ids.push(j.result?.media_id);
        }
        A().refreshMediaViews?.();
        const n = keep.filter(r => !r.failed).length;
        if (n) A().undoToast(mode === 'version' ? T('🔄 {n} : nouvelle version (l’original reste dans les versions)', {n: plural(n, T('fichier'))}) : T('🔄 {n} rangé(s) dans les médias', {n: plural(n, T('fichier'))}),
            {undo: async () => { await post('lot_undo', {token: tok}); A().refreshMediaViews?.(); }, undoneText: T('Conversion annulée')});
        return {stored: n, token: tok, ids};
    }

    /* ═════ La fenêtre « 🔄 Convertir, compresser » ═════ */
    const KIND_LABEL = k => T(C().KIND[k]?.[1] || 'Fichier');
    const sizeText = b => C().sizeText(b);
    function fileLine(it) {
        const i = it.info || {}, parts = [(it.ext || '?').toUpperCase()];
        if (i.w && i.h) parts.push(`${i.w} × ${i.h}`);
        if (i.dur) parts.push(fmtDur(i.dur));
        if (i.pages) parts.push(plural(i.pages, T('page')));
        if (it.bytes) parts.push(sizeText(it.bytes));
        return `<li class="cvr-file"><span class="cvr-ico" aria-hidden="true">${C().KIND[it.kind]?.[0] || '📁'}</span><span class="cvr-fname"><b>${esc(it.name)}</b><small>${esc(parts.join(' · '))}</small>${it.note ? `<small class="cvr-warn">${esc(it.note)}</small>` : ''}${it.bad ? `<small class="cvr-bad">⛔ ${esc(it.bad)}</small>` : ''}</span></li>`;
    }
    /**
     * openConvert(list, o) — list : fichiers (File, Blob avec name, média {id, filename…}, ou éléments déjà faits) ;
     * o : {mode, goal, out, title, standalone (l'outil Convertisseur : ⤓ Télécharger, « ＋ Ajouter à mes documents »), onDone}
     */
    async function openConvert(list, o = {}) {
        if (!C()) return toast(T('Le convertisseur n’est pas chargé.'), 'error');
        const items = (Array.isArray(list) ? list : [list]).filter(Boolean).map(x => (x.uid ? x : x instanceof Blob ? fromBlob(x, x.name || o.name || 'fichier', o.src || 'pc') : fromMedia(x)));
        if (!items.length) return toast(T('Rien à convertir.'), 'error');
        const pf = prefs(), standalone = !!o.standalone || items.every(it => it.src !== 'base');
        const st = {mode: o.mode || '', goal: o.goal || '', out: o.out || '', sizeKb: pf.sizeKb, advOpen: pf.advOpen, adv: {}, crop: {ratio: '', rotate: 0, flipH: false}, start: 0, end: 0, original: standalone ? 'download' : (readOnly() ? 'download' : pf.original), addToDocs: false, running: false};
        const dlg = document.createElement('dialog'); dlg.className = 'modal cvr-dlg'; dlg.setAttribute('aria-labelledby', 'cv-title');
        dlg.innerHTML = `<form method="dialog" class="cvr-form"><div class="modal-head"><div><span class="eyebrow">${esc(o.eyebrow || T('FICHIER'))}</span><h2 id="cv-title">🔄 ${esc(T('Convertir, compresser'))}</h2></div><button class="icon-button" type="button" data-cv-close aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="cvr-body" data-cv-body>${UI()?.spinner ? UI().spinner(T('On regarde le fichier…')) : esc(T('On regarde le fichier…'))}</div>
            <div class="modal-actions cvr-foot"><button type="button" class="link-button" data-cv-batch hidden>⚙️ ${esc(T('Plus de réglages (Traitements par lot)'))}</button><span class="spacer"></span><button type="button" class="button secondary" data-cv-close>${esc(T('Annuler'))}</button><button type="submit" class="button" data-cv-go disabled>▶ ${esc(T('Convertir'))}</button></div></form>`;
        document.body.appendChild(dlg);
        const $ = q => dlg.querySelector(q), body = $('[data-cv-body]'), go = $('[data-cv-go]');
        const ctl = {stop: false, progress: null};
        dlg.addEventListener('close', () => { ctl.stop = true; dlg.remove(); o.onClose?.(); });
        dlg.querySelectorAll('[data-cv-close]').forEach(b => b.addEventListener('click', () => { if (st.running) { ctl.stop = true; return; } dlg.close(); }));
        dlg.showModal();
        await Promise.all(items.map(probe));
        const cp = await caps();
        if (!dlg.isConnected) return null;
        const good = items.filter(it => !it.bad && it.kind !== 'other');
        const kinds = [...new Set(good.map(it => it.kind))], kind = kinds[0] || 'other';
        const first = good[0] || items[0];
        const infoOf = it => ({...it.info, bytes: it.bytes, ext: (it.info.ext || it.ext || '').replace('jpeg', 'jpg')});
        const last = pf.last[kind] || {};
        if (!st.mode) st.mode = (C().MODES_FOR[kind] || []).includes(last.mode) ? last.mode : (C().MODES_FOR[kind] || ['format'])[0];
        if (!st.goal) st.goal = last.goal || 'mail';
        if (!st.out && last.out) st.out = last.out;
        st.adv = {...(pf.adv[kind] || {})};
        const settingsOf = it => C().settings(it.kind, {mode: it.kind === kind ? st.mode : 'light', goal: st.goal, sizeKb: st.sizeKb, out: it.kind === kind ? st.out : '', adv: it.kind === kind ? st.adv : {}, advOpen: it.kind === kind && st.advOpen, info: infoOf(it), caps: cp, crop: st.mode === 'cut' && it.kind === 'image' ? st.crop : null, start: st.start, end: st.end});

        const segHtml = () => { const ms = C().MODES_FOR[kind] || []; return ms.length > 1 ? `<div class="cvr-q"><span class="cvr-ql">${esc(T('Que veux-tu ?'))}</span><div class="cvr-seg" role="radiogroup">${C().MODES.filter(m => ms.includes(m[0])).map(([k, ic, l]) => `<button type="button" role="radio" aria-checked="${st.mode === k}" class="${st.mode === k ? 'is-on' : ''}" data-cv-mode="${k}">${ic} ${esc(T(l))}</button>`).join('')}</div></div>` : ''; };
        const goalHtml = () => (st.mode !== 'light' ? '' : `<div class="cvr-q"><span class="cvr-ql">${esc(T('Pour quoi faire ?'))}</span><div class="cvr-chips">${C().GOALS.map(([k, ic, l, sub]) => `<button type="button" aria-pressed="${st.goal === k}" class="cvr-chip ${st.goal === k ? 'is-on' : ''}" data-cv-goal="${k}">${ic} ${esc(T(l))}${sub ? ` <small>${esc(T(sub))}</small>` : ''}</button>`).join('')}</div>${st.goal === 'size' ? `<label class="cvr-size">${esc(T('Au plus'))} <input type="number" min="10" max="4000000" step="10" value="${st.sizeKb}" data-cv-sizekb> Ko</label>` : ''}</div>`);
        const fmtHtml = () => {
            if (st.mode !== 'format') return '';
            const s = settingsOf(first), list = C().formatsFor(kind, cp);
            return `<div class="cvr-q"><span class="cvr-ql">${esc(T('Vers quel format ?'))}</span><div class="cvr-fmts" role="radiogroup">${list.map(f => `<label class="cvr-fmt ${f.off ? 'is-off' : ''}"><input type="radio" name="cv-out" value="${f.id}" ${s.out === f.id ? 'checked' : ''} ${f.off ? 'disabled' : ''}><span><b>${esc(T(f.label))}</b><small class="cvr-pc">${esc(C().proCon(f))}</small>${f.off ? `<small class="cvr-off">${esc(f.off)}${f.needs === 'h264' && cp.electron && !cp.ffmpeg ? ` <button type="button" class="link-button" data-cv-ffhelp>${esc(T('Comment l’installer'))}</button>` : ''}</small>` : ''}</span></label>`).join('')}</div>
                ${kind === 'audio' ? `<p class="cvr-note">ⓘ ${esc(T(C().NOT_WRITABLE.m4a.why))}</p>` : ''}${kind === 'image' ? `<p class="cvr-note">ⓘ ${esc(T(C().NOT_WRITABLE.heic.why))}</p>` : ''}</div>`;
        };
        const cutHtml = () => {
            if (st.mode !== 'cut') return '';
            if (kind === 'image') return `<div class="cvr-q"><span class="cvr-ql">${esc(T('Recadrer, pivoter'))}</span><div class="cvr-grid">
                <label>${esc(T('Format'))}<select data-cv-crop="ratio">${[['', T('Comme avant')], ['1:1', T('Carré')], ['4:3', '4:3'], ['3:2', '3:2'], ['16:9', '16:9'], ['3:4', '3:4'], ['2:3', '2:3'], ['9:16', '9:16']].map(([v, l]) => `<option value="${v}" ${st.crop.ratio === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                <label>${esc(T('Tourner'))}<select data-cv-crop="rotate">${[[0, T('Ne pas tourner')], [90, T('¼ de tour à droite')], [180, T('Demi-tour')], [270, T('¼ de tour à gauche')]].map(([v, l]) => `<option value="${v}" ${Number(st.crop.rotate) === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                <label class="checkbox-line"><input type="checkbox" data-cv-crop="flipH" ${st.crop.flipH ? 'checked' : ''}> ${esc(T('Miroir'))}</label></div>
                ${first.media && ext.retouchMedia && items.length === 1 ? `<button type="button" class="link-button" data-cv-retouch>✂️ ${esc(T('Recadrer à la main dans la Retouche…'))}</button>` : ''}</div>`;
            return `<div class="cvr-q"><span class="cvr-ql">${esc(T('Garder un passage'))}</span><div class="cvr-grid"><label>${esc(T('Début (s)'))}<input type="number" min="0" step="0.1" value="${st.start}" data-cv-cut="start"></label><label>${esc(T('Fin (s)'))}<input type="number" min="0" step="0.1" value="${st.end || ''}" placeholder="${esc(fmtDur(first.info.dur || 0))}" data-cv-cut="end"></label>${kind === 'video' ? `<label>${esc(T('Recadrer'))}<select data-cv-adv="crop">${[['', T('Ne pas recadrer')], ['16:9', '16:9'], ['4:3', '4:3'], ['1:1', T('Carré')], ['9:16', T('Vertical 9:16')]].map(([v, l]) => `<option value="${v}" ${(st.adv.crop || '') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : ''}</div></div>`;
        };
        const advField = sd => {
            const v = st.adv[sd.k] ?? (sd.type === 'format' ? '' : sd.def), help = `<small class="cvr-help">${esc(T(sd.help))}</small>`;
            if (sd.type === 'info') return `<div class="cvr-adv-f cvr-adv-info"><b>${esc(T(sd.label))}</b>${help}</div>`;
            if (sd.type === 'format') return `<label class="cvr-adv-f"><span>${esc(T(sd.label))}</span><select data-cv-adv="codec"><option value="">${esc(T('Selon le choix au-dessus'))}</option>${C().formatsFor(kind, cp).map(f => `<option value="${f.id}" ${v === f.id ? 'selected' : ''} ${f.off ? 'disabled' : ''}>${esc(T(f.label))} — ${esc(C().proCon(f))}</option>`).join('')}</select>${help}</label>`;
            if (sd.type === 'check') return `<label class="cvr-adv-f checkbox-line"><input type="checkbox" data-cv-adv="${sd.k}" ${v ? 'checked' : ''}> <span>${esc(T(sd.label))}</span>${help}</label>`;
            if (sd.type === 'select') return `<label class="cvr-adv-f"><span>${esc(T(sd.label))}</span><select data-cv-adv="${sd.k}">${sd.choices.map(([cv, cl, pc]) => `<option value="${esc(cv)}" ${String(v) === String(cv) ? 'selected' : ''}>${esc(T(cl))}${pc ? ` — ${esc(T(pc))}` : ''}</option>`).join('')}</select>${help}</label>`;
            if (sd.type === 'text') return `<label class="cvr-adv-f"><span>${esc(T(sd.label))}</span><input type="text" maxlength="120" value="${esc(v)}" data-cv-adv="${sd.k}">${help}</label>`;
            return `<label class="cvr-adv-f"><span>${esc(T(sd.label))}${sd.type === 'range' ? ` <output>${esc(v)}${sd.unit ? ' ' + esc(sd.unit) : ''}</output>` : ''}</span><input type="${sd.type === 'range' ? 'range' : 'number'}" min="${sd.min}" max="${sd.max}" step="${sd.step}" value="${esc(v)}" data-cv-adv="${sd.k}"${sd.unit ? ` data-unit="${esc(sd.unit)}"` : ''}>${help}</label>`;
        };
        const advHtml = () => { const list = C().advFor(kind); return list.length ? `<details class="cvr-adv" ${st.advOpen ? 'open' : ''} data-cv-advbox><summary>⚙️ ${esc(T('Réglages avancés'))}</summary><p class="cvr-note">${esc(T('Chaque réglage changé ici passe avant les choix du dessus.'))}</p><div class="cvr-adv-grid">${list.filter(sd => !(sd.k === 'crop' && st.mode === 'cut')).map(advField).join('')}</div><button type="button" class="link-button" data-cv-advreset>↺ ${esc(T('Revenir aux réglages conseillés'))}</button></details>` : ''; };
        const origHtml = () => {
            if (kind === 'gedcom') return `<div class="cvr-q cvr-ged"><p class="cvr-note">🔒 ${esc(T('Rien n’est changé dans ta base : le fichier est relu à part, puis téléchargé.'))}</p>${readOnly() ? '' : `<button type="button" class="button small secondary" data-cv-gedimport>⤒ ${esc(T('Importer dans ma base…'))}</button>`}</div>`;
            if (readOnly()) return `<div class="cvr-q"><p class="cvr-note">⤓ ${esc(T('Mode consultation : le résultat est seulement téléchargé.'))}</p></div>`;
            if (standalone) return `<div class="cvr-q"><span class="cvr-ql">${esc(T('Et après ?'))}</span><p class="cvr-note">⤓ ${esc(T('Le résultat est téléchargé ; rien n’entre dans ta base.'))}</p><label class="checkbox-line"><input type="checkbox" data-cv-adddocs ${st.addToDocs ? 'checked' : ''}> ＋ ${esc(T('Ajouter aussi à mes documents'))}</label></div>`;
            return `<div class="cvr-q"><span class="cvr-ql">${esc(T('Et l’original ?'))}</span><div class="cvr-radios" role="radiogroup">${[['copy', T('Garder l’original et ajouter une copie à côté')], ['version', T('Remplacer : l’original reste dans les versions (↶)')], ['download', T('Juste télécharger')]].map(([v, l]) => `<label class="checkbox-line"><input type="radio" name="cv-orig" value="${v}" ${st.original === v ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div></div>`;
        };
        const estHtml = () => {
            const rows = good.map(it => { const s = settingsOf(it); return {it, s, e: C().estimate(it.kind, s, infoOf(it))}; });
            if (!rows.length) return '';
            const before = rows.reduce((a, r) => a + (r.it.bytes || 0), 0), after = rows.reduce((a, r) => a + (r.e.bytes || 0), 0), r0 = rows[0];
            const b0 = rows.length === 1 ? [(r0.it.ext || '').toUpperCase(), r0.it.info.w ? `${r0.it.info.w} × ${r0.it.info.h} px` : r0.it.info.dur ? fmtDur(r0.it.info.dur) : '', sizeText(before)].filter(Boolean).join(' · ') : `${plural(rows.length, T('fichier'))} · ${sizeText(before)}`;
            const a0 = rows.length === 1 ? [r0.e.fmt, r0.e.detail, after ? `~ ${sizeText(after)}` : ''].filter(Boolean).join(' · ') : `~ ${sizeText(after)}`;
            const pct = before && after ? Math.round((1 - after / before) * 100) : 0, h = C().hint(r0.it.kind, r0.s);
            const mail = st.mode === 'light' && st.goal === 'mail' && after > C().MAIL_MB * 1048576 ? `<p class="cvr-warn">⚠️ ${esc(T('Plus de {n} Mo : trop lourd pour la plupart des messageries.', {n: C().MAIL_MB}))}</p>` : '';
            return `<div class="cvr-ba" aria-live="polite"><div><span class="cvr-bal">${esc(T('Avant'))}</span><b>${esc(b0)}</b></div><span class="cvr-arrow" aria-hidden="true">→</span><div><span class="cvr-bal">${esc(T('Après (environ)'))}</span><b>${esc(a0)}</b>${pct > 3 ? `<small class="cvr-gain">−${pct} %</small>` : pct < -3 ? `<small class="cvr-loss">+${-pct} %</small>` : ''}</div></div>${h ? `<p class="cvr-hint">💡 ${esc(h)}</p>` : ''}${mail}`;
        };
        const unknownHtml = () => { const bad = items.filter(it => it.bad || it.kind === 'other'); return bad.length ? `<div class="cvr-unknown">${bad.map(it => `<p>⛔ <b>${esc(it.name)}</b> : ${esc(it.bad || T('Format inconnu ici (.{e}). L’appli lit : {list}.', {e: it.ext || '?', list: Object.values(C().READS).flat().filter((x, i, a) => a.indexOf(x) === i).join(', ')}))}</p>`).join('')}</div>` : ''; };
        const draw = () => {
            const multi = items.length > 1, mixed = kinds.length > 1;
            body.innerHTML = `<ul class="cvr-files">${items.slice(0, 6).map(fileLine).join('')}${items.length > 6 ? `<li class="cvr-more">${esc(T('… et {n}', {n: plural(items.length - 6, T('autre fichier'), T('autres fichiers'))}))}</li>` : ''}</ul>${unknownHtml()}
                ${good.length ? `${mixed ? `<p class="cvr-note">ⓘ ${esc(T('Plusieurs sortes de fichiers : les réglages ci-dessous sont pour les {k} ; les autres prennent les réglages conseillés.', {k: KIND_LABEL(kind).toLowerCase()}))}</p>` : multi ? `<p class="cvr-note">ⓘ ${esc(T('Les mêmes réglages pour les {n}.', {n: plural(good.length, T('fichier'))}))}</p>` : ''}
                ${segHtml()}${goalHtml()}${fmtHtml()}${cutHtml()}<div data-cv-est>${estHtml()}</div>${advHtml()}${origHtml()}` : ''}`;
            go.disabled = !good.length; go.hidden = false;
            const bt = $('[data-cv-batch]'); bt.hidden = !good.length || readOnly() || !C().recipeFor(kind, settingsOf(first)) || !ext.openBatch;
            go.textContent = `▶ ${good.length > 1 ? T('Convertir les {n}', {n: good.length}) : T('Convertir')}`;
        };
        const redrawEst = () => { const e = $('[data-cv-est]'); if (e) e.innerHTML = estHtml(); };
        const remember = () => savePrefs({advOpen: st.advOpen, original: st.original === 'download' && standalone ? pf.original : st.original, sizeKb: st.sizeKb, adv: {...pf.adv, [kind]: st.adv}, last: {...pf.last, [kind]: {mode: st.mode, goal: st.goal, out: st.out}}});
        draw();
        body.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.cvMode) { st.mode = b.dataset.cvMode; draw(); return; }
            if (b.dataset.cvGoal) { st.goal = b.dataset.cvGoal; draw(); return; }
            if (b.matches('[data-cv-advreset]')) { st.adv = {}; draw(); return; }
            if (b.matches('[data-cv-ffhelp]')) { ffmpegHelp(); return; }
            if (b.matches('[data-cv-retouch]')) { dlg.close(); ext.retouchMedia(first.media, {crop: true}); return; }
            if (b.matches('[data-cv-gedimport]')) { dlg.close(); const S = A().state; S.maintenanceTab = 'import'; A().setModule('maintenance'); }
        });
        body.addEventListener('toggle', e => { if (e.target.matches?.('[data-cv-advbox]')) { st.advOpen = e.target.open; savePrefs({advOpen: st.advOpen}); } }, true);
        const onField = e => {
            const t = e.target;
            if (t.name === 'cv-out') { st.out = t.value; delete st.adv.codec; redrawEst(); return; }
            if (t.name === 'cv-orig') { st.original = t.value; return; }
            if (t.matches('[data-cv-adddocs]')) { st.addToDocs = t.checked; return; }
            if (t.matches('[data-cv-sizekb]')) { st.sizeKb = Math.max(10, Number(t.value) || 1024); redrawEst(); return; }
            if (t.dataset.cvCrop) { st.crop[t.dataset.cvCrop] = t.type === 'checkbox' ? t.checked : t.dataset.cvCrop === 'rotate' ? Number(t.value) : t.value; redrawEst(); return; }
            if (t.dataset.cvCut) { st[t.dataset.cvCut] = Math.max(0, Number(t.value) || 0); redrawEst(); return; }
            if (t.dataset.cvAdv) {
                const k = t.dataset.cvAdv; st.adv[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' || t.type === 'number' ? Number(t.value) : /^-?\d+(\.\d+)?$/.test(t.value) ? Number(t.value) : t.value;
                if (!st.advOpen && k !== 'crop') { st.advOpen = true; }
                const out = t.parentElement.querySelector('output'); if (out) out.textContent = `${t.value}${t.dataset.unit ? ' ' + t.dataset.unit : ''}`;
                if (k === 'codec' && t.value) { st.out = t.value; }
                redrawEst();
            }
        };
        body.addEventListener('input', onField); body.addEventListener('change', onField);

        // ⚙️ Plus de réglages : la même recette, dans « Traitements par lot » (les mêmes fichiers)
        $('[data-cv-batch]').addEventListener('click', () => {
            const recipe = C().recipeFor(kind, settingsOf(first), st.original === 'download' ? 'zip' : st.original === 'version' ? 'version' : 'copy'); if (!recipe) return;
            remember(); dlg.close();
            const media = good.filter(it => it.media).map(it => it.media.id), files = good.filter(it => !it.media).map(it => (it.blob instanceof File ? it.blob : new File([it.blob], it.name, {type: it.blob.type})));
            ext.openBatch({recipe, items: media, files});
        });
        // ▶ Convertir
        dlg.querySelector('form').addEventListener('submit', async e => {
            e.preventDefault(); if (st.running) return;
            remember(); st.running = true; go.disabled = true; dlg.classList.add('is-running');
            const done = [], printed = []; let failed = 0;
            const prog = document.createElement('div'); prog.className = 'cvr-prog'; prog.innerHTML = `<progress max="1" value="0" data-cv-bar></progress><p data-cv-now></p><ol class="cvr-done" data-cv-done></ol>`;
            body.innerHTML = ''; body.appendChild(prog);
            $('[data-cv-batch]').hidden = true; dlg.querySelector('.cvr-foot [data-cv-close]').textContent = `■ ${T('Arrêter')}`;
            const bar = prog.querySelector('[data-cv-bar]'), now = prog.querySelector('[data-cv-now]'), list = prog.querySelector('[data-cv-done]');
            for (const [k, it] of good.entries()) {
                if (ctl.stop) break;
                const s = settingsOf(it), notes = [];
                now.textContent = T('{a} sur {b} : {name}…', {a: k + 1, b: good.length, name: it.name});
                ctl.progress = (x, msg) => { bar.value = (k + Math.max(0, Math.min(1, x))) / good.length; if (msg) now.textContent = msg; };
                try {
                    if (it.kind === 'image' && s.out === 'webp' && !cp.webp) throw new Error(T('Ce navigateur ne sait pas écrire le WebP.'));
                    const r = await RUN[it.kind](it, s, notes, ctl);
                    if (r?.printed) { printed.push(it); list.insertAdjacentHTML('beforeend', `<li>🖨 ${esc(it.name)} <small>${esc(T('« ⤓ PDF » dans la fenêtre d’impression'))}</small></li>`); continue; }
                    r.forEach(x => { x.src = it; x.notes = notes; x.before = it.bytes; done.push(x); });
                } catch (err) {
                    if (err instanceof Stop) break;
                    failed++; list.insertAdjacentHTML('beforeend', `<li class="cvr-bad">⛔ ${esc(it.name)} : ${esc(err.message)}${err.ffmpeg ? ` <button type="button" class="link-button" data-cv-ffhelp2>${esc(T('Comment installer FFmpeg'))}</button>` : ''}</li>`);
                    list.querySelector('[data-cv-ffhelp2]:last-of-type')?.addEventListener('click', () => ffmpegHelp());
                }
                bar.value = (k + 1) / good.length; await tick();
            }
            let res = {stored: 0};
            if (done.length && !ctl.stop) {
                now.textContent = T('On range…');
                try { res = await store(done, kind === 'gedcom' || readOnly() ? 'download' : st.original === 'download' && !(standalone && st.addToDocs) ? 'download' : st.original === 'download' ? 'copy' : st.original, {addToDocs: standalone && st.addToDocs}); }
                catch (err) { failed++; list.insertAdjacentHTML('beforeend', `<li class="cvr-bad">⛔ ${esc(err.message)}</li>`); }
            }
            done.forEach(r => list.insertAdjacentHTML('beforeend', `<li>✓ <b>${esc(r.name)}</b> <small>${esc(sizeText(r.before))} → ${esc(sizeText(r.blob.size))}</small>${r.notes.length ? `<small class="cvr-note">${esc([...new Set(r.notes)].join(' · '))}</small>` : ''}</li>`));
            bar.value = 1; st.running = false; dlg.classList.remove('is-running');
            now.textContent = ctl.stop ? T('Arrêté.') : failed ? T('Fini, avec {n}.', {n: plural(failed, T('erreur'))}) : res.stored ? T('Fini : rangé dans les médias.') : T('Fini.');
            const cb = dlg.querySelector('.cvr-foot [data-cv-close]'); cb.textContent = T('Fermer'); go.hidden = true;
            dlg._cv.results = done; dlg._cv.stored = res;
            o.onDone?.(done, res);
        });
        dlg._cv = {items, state: st, settings: settingsOf, redraw: draw, results: [], stored: null};
        return dlg;
    }

    /** FFmpeg absent : ce que c'est et comment l'installer (Mac, Windows, Linux) ; « ↻ Chercher FFmpeg » une fois installé.
     *  o.why (texte déjà traduit) : une autre raison de l'installer (🌐 export du site web : retirer le GPS des vidéos et des sons,
     *  fait par le serveur de l'appli : on garde alors les étapes, sans le « ↻ Chercher » de l'application de bureau) */
    function ffmpegHelp(o = {}) {
        const os = /Mac/i.test(navigator.platform) ? 'mac' : /Win/i.test(navigator.platform) ? 'windows' : 'linux', S = C().FFMPEG_STEPS;
        const tab = k => `<section class="cvr-ff ${k === os ? 'is-mine' : ''}"><h4>${{mac: 'Mac', windows: 'Windows', linux: 'Linux'}[k]}${k === os ? ` <small>(${esc(T('cet ordinateur'))})</small>` : ''}</h4><ol>${S[k].filter(x => !o.why || !/Chercher FFmpeg/.test(x)).map(x => `<li>${esc(T(x))}</li>`).join('')}</ol></section>`;
        if (o.why) {
            return ext.openDialog({eyebrow: 'FFmpeg', title: `🎬 ${T('Installer FFmpeg')}`, submitLabel: T('Fermer'),
                body: `<p>${esc(o.why)}</p><p class="cvr-note">${esc(T('FFmpeg est un logiciel libre et gratuit. L’appli ne le livre pas, mais une fois installé, elle le trouve toute seule.'))}</p>${['mac', 'windows', 'linux'].sort((a, b) => (b === os) - (a === os)).map(tab).join('')}`,
                onSubmit: () => true, onOpen: dg => dg.classList.add('cv-ffdlg')});
        }
        const d = ext.openDialog({eyebrow: T('MP4 (H.264)'), title: `🎬 ${T('Fabriquer des MP4 : installer FFmpeg')}`, submitLabel: T('Fermer'),
            body: `<p>${esc(T('Le MP4 (H.264) est lu partout, mais il est protégé par des brevets : l’appli ne peut pas le livrer. FFmpeg est un logiciel libre et gratuit qui sait le faire ; une fois installé, l’appli le trouve toute seule.'))}</p><p class="cvr-note">${esc(T('En attendant : le WebM (VP9) est libre, plus léger, et se lit dans les navigateurs et VLC.'))}</p>${['mac', 'windows', 'linux'].sort((a, b) => (b === os) - (a === os)).map(tab).join('')}
                ${window.lcnda?.ffmpeg ? `<button type="button" class="button small secondary" data-cv-ffagain>↻ ${esc(T('Chercher FFmpeg'))}</button> <span data-cv-ffstate class="muted small"></span>` : `<p class="cvr-note">${esc(T('Ici, dans le navigateur, FFmpeg ne peut pas servir : c’est l’application de bureau qui s’en sert.'))}</p>`}`,
            onSubmit: () => true,
            onOpen: dg => { dg.classList.add('cv-ffdlg'); dg.querySelector('[data-cv-ffagain]')?.addEventListener('click', async () => { const c = await caps(true), s = dg.querySelector('[data-cv-ffstate]'); s.textContent = c.ffmpeg ? T('✓ FFmpeg {v} trouvé : le MP4 est possible.', {v: c.ffmpeg.version}) : T('Pas encore trouvé.'); }); }});
        return d;
    }

    /* ═════ ✏️ Retoucher : le bon outil selon la sorte ═════ */
    async function retouch(it) {
        const m = it.media, k = it.kind;
        if (k === 'image' && ext.retouchMedia) return ext.retouchMedia(m);
        if (k === 'audio' && ext.openAudioStudio) return ext.openAudioStudio(m);
        if (k === 'video' && ext.openAvEditor) return ext.openAvEditor(m);
        if (k === 'pdf' && ext.openPdfEditor) return ext.openPdfEditor({media: m});
        if (k === 'doc' && ext.openTextDoc && ext.textDocTools?.readAny) { const b = await blobOf(it); const r = await ext.textDocTools.readAny(new File([b], it.name)); return ext.openTextDoc({data: r.data, name: r.name || C().baseOf(it.name)}); }
        if (k === 'sheet' && ext.openWorkbook && window.LCNDA_SHEET) { const b = await blobOf(it); const r = await window.LCNDA_SHEET.readFile(it.name, await b.arrayBuffer()); return ext.openWorkbook({data: r.wb, name: C().baseOf(it.name)}); }
        toast(T('Pas d’outil pour retoucher ce fichier.'), 'error');
    }
    const RETOUCH_LABEL = {image: 'Retouche', audio: 'Studio son', video: 'Montage', pdf: 'Éditeur PDF', doc: 'Traitement de texte', sheet: 'Tableur'};

    /* ═════ Le menu d'un fichier (clic droit, ⋯) : Ouvrir · Transformer · Utiliser ═════ */
    const mediaCache = new Map();
    async function mediaRow(id) {
        if (mediaCache.has(id)) return mediaCache.get(id);
        const r = await api('picker_search', {kind: 'media', ids: String(id), limit: 1}), m = (r.groups || []).flatMap(g => g.items || [])[0] || null;
        if (m) mediaCache.set(id, m); return m;
    }
    /** le média sous la souris : data-media-id (et ses cousins, ext.toolConnexions.entityAt), ou une image /media/… */
    function mediaAt(target) {
        const ent = ext.toolConnexions?.entityAt?.(target);
        if (ent?.kind === 'media' && ent.ref_id) return {id: ent.ref_id, filename: ent.data?.filename || ''};
        const el = target.closest?.('[data-media-id], [data-media-card-id], [data-open-media]');
        if (el) { const id = Number(el.dataset.mediaId || el.dataset.mediaCardId || el.dataset.openMedia); if (id) return {id, filename: ''}; }
        return null;
    }
    function fileItems(ref) {
        const fn = ref.filename || '', k = fn ? C().kindOf(fn) : '';
        const get = async () => { const m = await mediaRow(ref.id); if (!m) throw new Error(T('Média introuvable.')); return fromMedia(m); };
        const run = f => async () => { try { await f(await get()); } catch (e) { toast(e.message, 'error'); } };
        const out = [];
        if (k !== 'other' || !fn) out.push({icon: '✏️', label: fn && RETOUCH_LABEL[k] ? T('Retoucher ({t})', {t: T(RETOUCH_LABEL[k])}) : T('Retoucher'), help: T('Le bon outil selon le fichier : Retouche, Studio son, Éditeur PDF, Traitement de texte, Montage.'), run: run(retouch), group: 'open'});
        out.push({icon: '🔄', label: T('Convertir, compresser…'), help: T('Plus léger, autre format, couper ou recadrer : avant → après, et l’original reste.'), run: run(it => openConvert([it])), group: 'transform'});
        if (!fn || k === 'image' || k === 'video' || k === 'audio') out.push({icon: '✂️', label: T('Recadrer, pivoter, couper…'), run: run(it => openConvert([it], {mode: 'cut'})), group: 'transform'});
        return out;
    }
    function ctxConvert(e) {
        if (readOnly()) return [];
        const t = e.target; if (!(t instanceof Element) || t.closest('.cvr-dlg, .ui-actmenu, [data-ctx-off]')) return [];
        let ref = mediaAt(t);
        if (!ref) { const img = t.closest('img'); const m = img && /(?:^|\/)media\/(?!thumbs\/)([^?#"/]+\.[a-z0-9]{2,5})(?:[?#]|$)/i.exec(img.getAttribute('src') || ''); if (m) return [{icon: '🔄', label: T('Convertir, compresser…'), run: async () => { try { const r = await fetch(img.src); const b = await r.blob(); openConvert([fromBlob(b, decodeURIComponent(m[1]))]); } catch (err) { toast(err.message, 'error'); } }}]; return []; }
        return fileItems(ref);
    }
    ctxConvert._convert = true;
    function wireMenus() {
        const U = UI(); if (!U?.menuAt) return false;
        if (!(U.ctxExtras || []).some(f => f._convert)) (U.ctxExtras = U.ctxExtras || []).unshift(ctxConvert); // en tête : Ouvrir, Transformer, puis Utiliser (📤, 🧺) et Ranger (🔒, 🏷, 🗑)
        // le ⋯ d'un média (clic gauche) : les mêmes entrées, rangées avant « 📤 Envoyer vers… » et « 🧺 Mettre dans… »
        if (!U.menuAt._convert) {
            const orig = U.menuAt;
            U.menuAt = function (anchor, items, opts) {
                try {
                    const viaCtx = U._menuPoint && Date.now() - (U._menuPoint.t || 0) < 1500;
                    if (anchor instanceof Element && Array.isArray(items) && !viaCtx && !readOnly() && opts?.reorder !== false && !anchor.closest('.page-header, .ui-ph, [data-bar-key], .ui-actmenu, .cvr-dlg') && !items.some(it => it && it.group === 'transform')) {
                        const ref = mediaAt(anchor); if (ref) items = [...fileItems(ref), '-', ...items];
                    }
                    if (Array.isArray(items) && items.some(it => it && it.group === 'transform')) items = groupItems(items); // aussi le clic droit (app-actions.js)
                } catch (_) {}
                return orig.call(this, anchor, items, opts);
            };
            U.menuAt._convert = true;
        }
        return true;
    }
    /** les groupes de la maquette : Ouvrir · Transformer · Utiliser (📤 🧺) · Ranger (🏷 🔒 🗑) — les autres lignes gardent leur place */
    function groupItems(items) {
        const name = it => (it && it !== '-' ? `${it.icon || ''} ${it.label || ''}` : '');
        const rank = it => { const n = name(it); if (it.group === 'open' || /^\s*(🖼|↗|👁)/.test(n) || /\bOuvrir\b/i.test(n)) return 0; if (it.group === 'transform') return 1; if (/📤|🧺|📍|Envoyer vers|Mettre dans/i.test(n)) return 3; if (/🏷|🔒|🗑|Étiquette|Visibilité|Supprimer/i.test(n) || it.danger) return 4; return 2; };
        const real = items.filter(it => it && it !== '-'), out = [];
        [0, 1, 2, 3, 4].forEach(g => { const part = real.filter(it => rank(it) === g); if (part.length) { if (out.length) out.push('-'); out.push(...part); } });
        return out;
    }
    ext.convertGroupItems = groupItems;

    /* ═════ ⤓ Exporter des outils : l'entrée « 🔄 Convertir, compresser… » (même fenêtre) ═════ */
    /** convertEntry({kind, name, get: async () => Blob, media}) → un format pour UI.openExportDialog */
    ext.convertEntry = ({name = 'fichier', get, media = null} = {}) => ({id: 'convert', label: `🔄 ${T('Convertir, compresser…')}`, hint: T('tous les formats, plus léger, avant → après'), ext: '', copy: false, quality: false, goLabel: `🔄 ${T('Choisir…')}`,
        run: async () => { const b = await get(); const e = (Object.entries(B().MIME).find(([, m]) => m.split(';')[0] === String(b.type).split(';')[0]) || [])[0] || 'bin'; const it = fromBlob(b, /\.[a-z0-9]{2,5}$/i.test(name) ? name : `${name}.${e}`, 'tool'); if (media?.id) { it.media = {id: Number(media.id), filename: media.filename || '', title: media.title || ''}; it.src = 'base'; } setTimeout(() => openConvert([it], {eyebrow: T('EXPORTER')}), 80); }});
    // 📤 Envoyer vers… : « 🔄 Convertir, compresser » pour une ou plusieurs images, un son, une vidéo
    const addSendTarget = () => { if (!Array.isArray(ext.sendTargets) || ext.sendTargets.some(t => t.key === 'convert')) return !!ext.sendTargets; ext.sendTargets.push({key: 'convert', icon: '🔄', label: 'Convertir, compresser…', group: 'Convertir', kinds: ['image', 'images', 'audio', 'video'], ready: () => !readOnly(),
        run: (k, d) => openConvert(k === 'images' ? d.medias : [d.media])}); return true; };

    /* ═════ L'outil « 🔄 Convertisseur » ═════ */
    function toolHtml() {
        const rows = [['🖼', 'Images', 'JPG, PNG, WebP, GIF, BMP, AVIF, TIFF, HEIC', 'JPG, PNG, WebP, AVIF, TIFF, GIF, PDF'], ['📄', 'PDF', 'PDF', T('plus léger, PDF/A, images (une par page), texte (OCR)')], ['📝', 'Documents', 'DOCX, ODT, RTF, MD, TXT, HTML', 'DOCX, ODT, RTF, MD, TXT, HTML, PDF'],
            ['🧾', 'Classeurs', 'XLSX, ODS, CSV, TSV', 'XLSX, ODS, CSV, TSV, PDF'], ['🎧', 'Sons', 'MP3, WAV, OGG, Opus, FLAC, M4A, AIFF', 'MP3, Opus, FLAC, WAV (16/24/32), AIFF'], ['🎬', 'Vidéos', 'MP4, MOV, WebM', T('WebM (VP9, AV1), MP4*, GIF, WebP animé, APNG, images, son seul')], ['🌳', 'Généalogie', 'GEDCOM 5.5.1, 7, ANSEL', T('GEDCOM 7 ⇄ 5.5.1, UTF-8, CSV, Excel')]];
        return `<div class="cvr-tool"><div class="cvr-drop" data-cv-drop tabindex="0" role="button" aria-label="${esc(T('Déposer des fichiers à convertir'))}"><span class="cvr-drop-ico" aria-hidden="true">🔄</span><b>${esc(T('Dépose ici les fichiers à convertir'))}</b><small>${esc(T('Ils ne vont pas dans ta base, sauf si tu le demandes (« ＋ Ajouter à mes documents »). Rien n’est envoyé en ligne.'))}</small>
            <span class="cvr-drop-btns"><button type="button" class="button small" data-cv-pick>📂 ${esc(T('Choisir des fichiers…'))}</button>${window.LCNDA_EXT?.archiver && !readOnly() ? `<button type="button" class="button small secondary" data-cv-archive>🗜 ${esc(T('En faire une archive…'))}</button>` : '' /* 🗜 app-archives.js */}${readOnly() ? '' : `<button type="button" class="button small secondary" data-cv-media>🖼 ${esc(T('Dans mes documents…'))}</button>`}</span><input type="file" multiple hidden data-cv-input></div>
            <details class="cvr-table"><summary>${esc(T('Ce qu’on peut convertir'))}</summary><table><thead><tr><th></th><th>${esc(T('Lit', {ctx: 'reads'}))}</th><th>${esc(T('Écrit', {ctx: 'writes'}))}</th></tr></thead><tbody>${rows.map(([i, k, r, w]) => `<tr><th>${i} ${esc(T(k))}</th><td>${esc(r)}</td><td>${esc(w)}</td></tr>`).join('')}</tbody></table>
            <p class="cvr-note">* ${esc(T('MP4 : si l’ordinateur sait le faire, ou avec FFmpeg installé (jamais livré avec l’appli). M4A / AAC : pas d’encodeur libre, Opus ou MP3 à la place.'))}</p><p class="cvr-note" data-cv-ffline></p></details></div>`;
    }
    function bindTool(root) {
        const input = root.querySelector('[data-cv-input]'), drop = root.querySelector('[data-cv-drop]');
        const go = files => { const list = [...files].filter(f => f.size); if (list.length && ext.archiver?.isArchive && list.every(f => ext.archiver.isArchive(f.name))) return ext.archiver.open(list); /* 🗜 une archive (ZIP, 7z, RAR, parties .001…) : app-archives.js l'ouvre */ if (list.length) openConvert(list.map(f => fromBlob(f, f.name)), {standalone: true, eyebrow: T('CONVERTISSEUR')}); };
        root.querySelector('[data-cv-pick]')?.addEventListener('click', e => { e.stopPropagation(); input.click(); });
        input?.addEventListener('change', () => { go(input.files); input.value = ''; });
        root.querySelector('[data-cv-archive]')?.addEventListener('click', e => { e.stopPropagation(); ext.archiver?.compressFiles([]); }); // 🗜 Compresser des fichiers (app-archives.js)
        root.querySelector('[data-cv-media]')?.addEventListener('click', async e => { e.stopPropagation(); const P = window.LCNDA_PICKER || A(); const list = await P.openMediaPicker({multiple: true, types: ['image', 'audio', 'video', 'document'], title: T('Choisir les fichiers à convertir'), allowImport: false}); if (list?.length) openConvert(list, {eyebrow: T('CONVERTISSEUR')}); });
        drop?.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
        drop?.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('is-over'); });
        drop?.addEventListener('dragleave', () => drop.classList.remove('is-over'));
        drop?.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); drop.classList.remove('is-over'); go(e.dataTransfer?.files || []); });
        caps().then(c => { const l = root.querySelector('[data-cv-ffline]'); if (l) l.textContent = c.ffmpeg ? T('✓ FFmpeg {v} trouvé sur cet ordinateur : le MP4 est possible.', {v: c.ffmpeg.version}) : c.avc ? T('✓ Cet ordinateur sait fabriquer du MP4.') : T('MP4 : ni l’ordinateur ni FFmpeg ne savent le faire ici.'); });
    }
    function openTool() {
        const d = ext.openDialog({eyebrow: T('PETITS OUTILS'), title: `🔄 ${T('Convertisseur')}`, submitLabel: T('Fermer'), body: toolHtml(), onSubmit: () => true, onOpen: dg => { dg.classList.add('cv-tooldlg'); bindTool(dg); }});
        return d;
    }
    ext.convert = {open: openConvert, openTool, help: ffmpegHelp, caps, probe, run: RUN, store, retouch, fromBlob, fromMedia, bitmap, loadHeif, loadUtif, fileItems, groupItems};
    ext.openConvert = openConvert;
    // 👁 Regarder un fichier (Petits outils) : ext.convertir.open({files}) — files : File[] (pris depuis l'ordinateur, rien n'entre dans la base)
    ext.convertir = {open: ({files = [], ...o} = {}) => openConvert([...(files || [])], {eyebrow: T('CONVERTISSEUR'), standalone: true, ...o}), openTool};

    // 🛠️ Outils de modification → Données : « 🔄 Convertisseur » (une page sans projets)
    ext.editToolsExtra = ext.editToolsExtra || [];
    if (!ext.editToolsExtra.some(t => t.key === 'convertisseur')) ext.editToolsExtra.push({key: 'convertisseur', icon: '🔄', label: 'Convertisseur', hub: true, what: T('conversion'), subtitle: 'Convertir, compresser, recadrer des fichiers, sans les mettre dans ta base.', createLabel: '🔄 Convertir', load: async () => [], hubHtml: toolHtml, onHub: bindTool});
    // 🧰 Petits outils (app-petits-outils.js) : s'inscrire, ou attendre dans la file
    const po = {key: 'convertisseur', group: 'fichiers', icon: '🔄', title: 'Convertisseur', desc: 'Images, sons, vidéos, PDF, documents, GEDCOM : autre format ou plus léger', open: () => openTool(), words: 'convertir compresser format mp3 jpg png heic tiff webm gif pdf gedcom zip plus leger'};
    if (ext.petitsOutils?.add) ext.petitsOutils.add(po); else { (ext.petitsOutils ||= {_pending: [], add(x) { this._pending.push(x); }}).add(po); (ext.petitsOutilsQueue ||= []).push(po); }

    /* ═════ ℹ️ À propos : les bibliothèques libres livrées avec l'appli ═════ */
    // assets/vendor/* : une ligne par dossier (sa licence est dans le dossier)
    const LIBS = [['lamejs', 'LGPL-3.0', 'MP3'], ['pdf.js', 'Apache-2.0', 'PDF'], ['pdf-lib', 'MIT', 'PDF'], ['Tesseract.js', 'Apache-2.0', 'OCR'], ['UTIF.js', 'MIT', 'TIFF'], ['pako', 'MIT', 'TIFF (Deflate)'], ['libheif-js (libheif, libde265)', 'LGPL-3.0', 'HEIC'],
        ['zip.js', 'BSD-3-Clause', 'ZIP'], ['7z-wasm (7-Zip)', 'LGPL-2.1 + unRAR', '7z'], ['libarchive.js (libarchive)', 'MIT, BSD-2-Clause', 'TAR, ISO…'], ['lz4js', 'ISC', 'LZ4'], ['zstd-wasm, fzstd', 'MIT', 'Zstandard'], ['jsQR', 'Apache-2.0', 'QR'], ['whisper.cpp (node-whisper-wasm)', 'MIT', ''], ['flag-icons', 'MIT', ''], ['Material Design Icons', 'Apache-2.0', ''], ['mp4-muxer', 'MIT', 'MP4 (⚡ export rapide du montage)'], ['webm-muxer', 'MIT', 'WebM (⚡ export rapide du montage)'], ['Three.js', 'MIT', '3D (🌳 arbre en 3D, 🌐 visite à 360°, 🏛️ pièce des archives)']];
    ext.aboutLibsHtml = () => `<article class="maintenance-panel cvr-libs"><h3>📚 ${esc(T('Bibliothèques libres livrées avec l’appli'))}</h3><p class="muted">${esc(T('Chacune garde sa licence, dans son dossier (assets/vendor/…/LICENSE). Les plus lourdes ne se chargent qu’au moment où elles servent.'))}</p><ul>${LIBS.map(([n, l, w]) => `<li><b>${esc(n)}</b> — ${esc(l)}${w ? ` · ${esc(w)}` : ''}</li>`).join('')}</ul><p class="muted small">${esc(T('FFmpeg n’est pas livré : s’il est installé sur l’ordinateur, l’appli s’en sert pour le MP4.'))}</p></article>`;

    // les branchements : le menu commun et 📤 (chargés avant ou après ce fichier)
    let tries = 0; const wire = () => { const a = wireMenus(), b = addSendTarget(); if ((!a || !b) && ++tries < 100) setTimeout(wire, 100); };
    wire();
})();
