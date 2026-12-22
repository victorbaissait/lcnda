/* LCNDA — 🎬 Montage plus pro : les EXPORTS (calculs : app-montage-pro-engine.js ; écran : heritage-montage-pro.js).
 *   24 ⚡ export rapide : chaque image est calculée puis encodée par le navigateur (WebCodecs : VideoEncoder, AudioEncoder), le son est
 *      mélangé hors temps réel (OfflineAudioContext), puis rangé dans un MP4 ou un WebM par mp4-muxer / webm-muxer (MIT, assets/vendor,
 *      chargés à la demande). Jamais FFmpeg. Si le navigateur ne sait pas (ou un réglage du son n'a pas d'équivalent hors temps réel :
 *      la musique qui baisse pendant une voix, une vitesse qui garde la hauteur du son), l'enregistrement en temps réel d'avant prend le relais.
 *   25 🖼️ l'image en cours en PNG, une suite d'images PNG dans un ZIP (le fabricant de ZIP de l'app : LCNDA_SHEET.makeZip).
 * Rien ne part sur Internet.
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s));
    const A = () => root.LCNDA_APP || {}, E = () => ext.montageProEngine, AV = () => ext.montageAV;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const fmtT = s => { s = Math.max(0, Number(s) || 0); const m = Math.floor(s / 60); return `${m}:${(s % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`; };
    const spd = c => clamp(Number(c?.speed) || 1, 0.1, 10);

    function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    const baseName = C => (document.querySelector('dialog[open] [data-avx-name]')?.value || C?.name?.() || T('Montage')).trim() || 'montage';
    /** la taille du film (comme l'enregistrement : la première vidéo, le format choisi, la rotation) ; maxSide : plus petit si demandé */
    function filmSize(P, maxSide = 2000) {
        const first = P.sources[P.v1[0]?.s] || P.sources[P.v2[0]?.s] || {w: 1280, h: 720}, turn = (P.fx?.rotate || 0) % 180 !== 0, ad = AV().aspectDims(P.aspect);
        const W0 = first.w || 1280, H0 = first.h || 720, Wn = ad ? ad[0] : turn ? H0 : W0, Hn = ad ? ad[1] : turn ? W0 : H0, k = Math.min(1, maxSide / Math.max(Wn, Hn));
        return [Math.max(2, Math.round(Wn * k) & ~1), Math.max(2, Math.round(Hn * k) & ~1)];
    }
    /** un moteur de rendu à part (sans son joué), sur sa toile */
    function frameEngine(P, W, H) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const eng = AV().montageEngine(P, cv, {out: 'record'}); return {cv, eng}; }
    const pngOf = cv => new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error(T('Image impossible à fabriquer.')))), 'image/png'));

    /* ═════════ 25 🖼️ l'image en cours ═════════ */
    async function png(C) {
        const P = C.P, t = C.eng?.t || 0, [W, H] = filmSize(P); await ext.montageV3a?.ready?.(P);
        const {cv, eng} = frameEngine(P, W, H);
        try { await eng.renderAt(t); const b = await pngOf(cv); save(b, `${baseName(C)}-${fmtT(t).replace(/[:,]/g, '-')}.png`); toast(T('🖼️ Image du moment {t} enregistrée ({w} × {h}).', {t: fmtT(t), w: W, h: H})); return b; }
        finally { eng.destroy(); }
    }
    /* ═════════ 25 🖼️ une suite d'images (ZIP) ═════════ */
    function seqDialog(C) {
        const P = C.P, end = AV().montageEnd(P), pf = ext.montagePro?.prefs?.() || {seqFps: 10}, mk = ext.montagePro;
        const d = document.createElement('dialog'); d.className = 'modal mtp-dlg'; d.dataset.ownClose = '1';
        d.innerHTML = `<div class="mtp-in"><div class="mtp-head"><h3>${esc(T('🖼️ Exporter une suite d’images'))}</h3><button type="button" class="icon-button" data-mtp-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <p class="mtp-note">${esc(T('Des images PNG numérotées, rangées dans un ZIP : pour un diaporama, une impression, un autre logiciel.'))}</p>
            <div class="mtp-grid"><label class="mtp-f"><span>${esc(T('De'))}</span><input type="number" data-mtx="a" min="0" max="${end}" step="0.1" value="0"></label><label class="mtp-f"><span>${esc(T('À'))}</span><input type="number" data-mtx="b" min="0" max="${end}" step="0.1" value="${Math.round(end * 10) / 10}"></label>
            <label class="mtp-f"><span>${esc(T('Images par seconde'))}</span><select data-mtx="fps">${[1, 5, 10, 12, 24, 25, 30].map(f => `<option value="${f}" ${f === pf.seqFps ? 'selected' : ''}>${f}</option>`).join('')}</select></label></div>
            <div class="mtp-radios" role="radiogroup">${[['720', 'Taille : 1280 px au plus', 'fichier plus léger', 'moins de détails'], ['full', 'Taille : celle du film', 'tous les détails', 'ZIP bien plus lourd']].map(([v, l, p, c], i) => `<label><input type="radio" name="mtxsize" value="${v}" ${i ? '' : 'checked'}><span><b>${esc(T(l))}</b><span class="mtp-pc">✓ ${esc(T(p))} · ✗ ${esc(T(c))}</span></span></label>`).join('')}</div>
            <p class="mtp-note" data-mtx-n></p><progress max="1" value="0" hidden data-mtx-prog></progress>
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtx-stop hidden>⛔ ${esc(T('Arrêter'))}</button><button type="button" class="button small secondary" data-mtx-no>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtx-go>🖼️ ${esc(T('Exporter'))}</button></div></div>`;
        document.body.appendChild(d); d.showModal(); let stop = false;
        const $ = s => d.querySelector(s), close = () => { stop = true; try { d.close(); } catch (_) {} };
        d.addEventListener('close', () => { stop = true; d.remove(); }); $('[data-mtp-x]').addEventListener('click', close); $('[data-mtx-no]').addEventListener('click', close); $('[data-mtx-stop]').addEventListener('click', () => { stop = true; });
        const count = () => { const a = clamp(Number($('[data-mtx="a"]').value) || 0, 0, end), b = clamp(Number($('[data-mtx="b"]').value) || end, a, end), fps = Number($('[data-mtx="fps"]').value); const n = E().frameTimes(end, fps, a, b).length;
            $('[data-mtx-n]').textContent = n > E().SEQ_MAX ? T('{n} images : c’est trop (au plus {m}). Raccourcis le passage ou baisse les images par seconde.', {n, m: E().SEQ_MAX}) : T('{n} images.', {n}); $('[data-mtx-go]').disabled = n > E().SEQ_MAX; return {a, b, fps, n}; };
        d.addEventListener('input', count); d.addEventListener('change', count); count();
        $('[data-mtx-go]').addEventListener('click', async e => {
            const {a, b, fps} = count(), btn = e.currentTarget, prog = $('[data-mtx-prog]'), sb = $('[data-mtx-stop]'); mk?.savePrefs?.({seqFps: fps});
            const [W, H] = filmSize(P, d.querySelector('[name="mtxsize"]:checked')?.value === 'full' ? 2000 : 1280), times = E().frameTimes(end, fps, a, b), name = baseName(C);
            btn.disabled = true; prog.hidden = false; sb.hidden = false; stop = false; await ext.montageV3a?.ready?.(P);
            const {cv, eng} = frameEngine(P, W, H), files = []; let bytes = 0;
            try {
                for (const [i, t] of times.entries()) { if (stop) throw new Error('cancel'); await eng.renderAt(t); const bl = await pngOf(cv); bytes += bl.size; if (bytes > 1.5 * 1073741824) throw new Error(T('Plus de 1,5 Go d’images : raccourcis le passage.')); files.push({name: E().seqName(name, i, times.length), data: new Uint8Array(await bl.arrayBuffer()), date: new Date(), store: true}); prog.value = (i + 1) / times.length; }
                const zip = await root.LCNDA_SHEET.makeZip(files, 'application/zip', {level: 'store'}); save(zip, `${name}-images.zip`); toast(T('🖼️ {n} images exportées dans un ZIP.', {n: files.length})); close();
            } catch (err) { if (err.message === 'cancel') toast(T('Export arrêté.')); else toast(err.message || String(err), 'error'); }
            finally { eng.destroy(); btn.disabled = false; prog.hidden = true; sb.hidden = true; }
        });
        return d;
    }

    /* ═════════ 24 ⚡ export rapide ═════════ */
    const loaded = {};
    function loadScript(path, global) {
        if (root[global]) return Promise.resolve(root[global]); if (loaded[path]) return loaded[path];
        loaded[path] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL(path, location.href).href; s.async = true; s.onload = () => (root[global] ? res(root[global]) : rej(new Error(global))); s.onerror = () => { delete loaded[path]; rej(new Error(path)); }; document.head.appendChild(s); });
        return loaded[path];
    }
    const muxer = kind => (kind === 'mp4' ? loadScript('assets/vendor/mp4-muxer/mp4-muxer.js?v=1', 'Mp4Muxer') : loadScript('assets/vendor/webm-muxer/webm-muxer.js?v=1', 'WebMMuxer'));
    const can = () => !!(root.VideoEncoder && root.AudioEncoder && root.VideoFrame && root.AudioData && (root.OfflineAudioContext || root.webkitOfflineAudioContext));
    /** pourquoi l'export rapide ne peut pas rendre CE montage à l'identique ('' : il peut) */
    function blocker(P) {
        if (!can()) return T('ce navigateur ne sait pas encoder lui-même (WebCodecs)');
        const D0 = P.duck || {on: true}; if (D0.on !== false && P.audio.some(a => a.voice)) return T('la musique qui baisse pendant une voix');
        const clips = [...P.v1, ...P.v2, ...P.audio];
        if (clips.some(c => P.sources[c.s]?.kind !== 'image' && !c.mute && (c.vol ?? 1) > 0 && c.pitch !== false && (Math.abs(spd(c) - 1) > 1e-3 || c.scurve || c.ramp))) return T('une vitesse qui garde la hauteur du son');
        return '';
    }
    async function pickCodec(kind, W, H, fps, vbr) {
        const list = kind === 'mp4' ? [['avc1.640033', 'avc'], ['avc1.4d0033', 'avc'], ['avc1.42003e', 'avc'], ['vp09.00.40.08', 'vp9']] : [['vp09.00.40.08', 'V_VP9'], ['vp8', 'V_VP8']];
        for (const [codec, mux] of list) { const cfg = {codec, width: W, height: H, bitrate: vbr, framerate: fps, ...(codec.startsWith('avc') ? {avc: {format: 'avc'}} : {})}; try { const s = await VideoEncoder.isConfigSupported(cfg); if (s.supported) return {cfg, mux}; } catch (_) {} }
        return null;
    }
    async function pickAudio(kind, sr, abr) {
        const list = kind === 'mp4' ? [['mp4a.40.2', 'aac'], ['opus', 'opus']] : [['opus', 'A_OPUS']];
        for (const [codec, mux] of list) { const cfg = {codec, sampleRate: sr, numberOfChannels: 2, bitrate: abr * 1000}; try { const s = await AudioEncoder.isConfigSupported(cfg); if (s.supported) return {cfg, mux}; } catch (_) {} }
        return null;
    }
    /** le son du film, mélangé hors temps réel : mêmes volumes, fondus, traitements, égaliseur, panoramique, solo et muet qu'à l'aperçu */
    async function mixOffline(P, sr, level, onStep) {
        const end = AV().montageEnd(P), OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext, ctx = new OAC(2, Math.max(1, Math.ceil(end * sr)), sr), AE = ext.audioEngine;
        const master = ctx.createGain(), tail = AE?.liveChain ? AE.liveChain(ctx, master, P.fx) : master, outG = ctx.createGain(); outG.gain.value = (P.fx?.mute ? 0 : (P.fx?.volume ?? 1)) * level; tail.connect(outG);
        if (level > 1) { const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1; outG.connect(lim).connect(ctx.destination); } else outG.connect(ctx.destination);
        const L = AV().layoutV1(P), mainId = P.tracks.find(t => t.kind === 'main')?.id, mainOff = P.tracks.some(t => t.kind === 'main' && t.hidden), trOf = (c, l) => AV().trackOf(P, c, l), hidden = id => P.tracks.find(t => t.id === id)?.hidden;
        const items = [];
        if (!mainOff) L.forEach(x => items.push({c: x.c, at: x.at, len: x.end - x.at, cross: x.cross || 0, tid: mainId, kind: 'v1'}));
        P.v2.forEach(c => { const tid = trOf(c, 'v2'); if (!hidden(tid)) items.push({c, at: c.at, len: AV().clen(c), tid, kind: 'v2'}); });
        P.audio.forEach(c => { const tid = trOf(c, 'audio'); if (!hidden(tid)) items.push({c, at: c.at, len: AV().clen(c), tid, kind: 'a'}); });
        const bufs = new Map(), dec = async src => { if (!bufs.has(src)) bufs.set(src, (async () => { try { return await ctx.decodeAudioData(await (await fetch(src, {credentials: 'same-origin'})).arrayBuffer()); } catch (_) { return null; } })()); return bufs.get(src); };
        for (const [n, it] of items.entries()) {
            onStep?.(0.3 * n / Math.max(1, items.length)); const c = it.c, so = P.sources[c.s]; if (!so || so.kind === 'image' || c.freeze || c.rev) continue;
            const mix = E().trackMix(P.tracks, it.tid), base = (it.kind === 'a' ? (c.vol ?? 1) : (c.mute ? 0 : (c.vol ?? 1))) * mix.gain; if (base <= 0) continue;
            const b = await dec(so.src); if (!b) continue;
            const src = ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = spd(c);
            const g = ctx.createGain(), N = Math.max(2, Math.ceil(it.len * 100)), curve = new Float32Array(N);
            for (let i = 0; i < N; i++) { const x = i / (N - 1) * it.len; let v = base * (AE?.clipGain ? AE.clipGain(c, x, it.len, Number(c.from) + x * spd(c)) : 1); if (it.cross && x < it.cross) v *= x / it.cross; curve[i] = Math.max(0, v); }
            g.gain.setValueAtTime(curve[0], 0); g.gain.setValueCurveAtTime(curve, it.at, Math.max(0.01, it.len));
            let n0 = AE?.liveChain ? AE.liveChain(ctx, src, c.afx) : src; n0.connect(g); n0 = g;
            const eq = c.eq?.on !== false ? E().eqClean(c.eq) : null; if (eq) eq.bands.forEach(bd => { const f = ctx.createBiquadFilter(); f.type = bd.type; f.frequency.value = bd.f; f.Q.value = bd.q; f.gain.value = bd.g; n0.connect(f); n0 = f; });
            if (mix.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = mix.pan; n0.connect(p); n0 = p; }
            n0.connect(master); src.start(it.at, Number(c.from), (Number(c.to) - Number(c.from)));
        }
        onStep?.(0.3); return ctx.startRendering();
    }
    /**
     * l'export rapide : → Blob, ou null quand il ne peut pas (l'enregistrement en temps réel prend le relais).
     * mime : celui choisi pour l'enregistrement (MP4 ou WebM) ; o : {W, H, fps, vbr, abr, level}
     */
    async function fastRecord(P, mime, onStep, o) {
        if ((ext.montagePro?.prefs?.().fast || 'auto') === 'off') return null;
        const why = blocker(P); if (why) { fastRecord.last = why; return null; }
        const kind = /mp4/.test(mime) ? 'mp4' : 'webm', {W, H, fps, vbr, abr, level} = o, sr = 48000;
        const vc = await pickCodec(kind, W, H, fps, vbr), ac = await pickAudio(kind, sr, abr); if (!vc || !ac) { fastRecord.last = T('ce navigateur ne sait pas encoder ce format'); return null; }
        const M = await muxer(kind).catch(() => null); if (!M) { fastRecord.last = T('le rangement du fichier n’a pas pu se charger'); return null; }
        const audio = await mixOffline(P, sr, level, onStep);
        const end = AV().montageEnd(P), target = new M.ArrayBufferTarget();
        const mx = kind === 'mp4' ? new M.Muxer({target, video: {codec: vc.mux, width: W, height: H}, audio: {codec: ac.mux, numberOfChannels: 2, sampleRate: sr}, fastStart: 'in-memory', firstTimestampBehavior: 'offset'})
            : new M.Muxer({target, video: {codec: vc.mux, width: W, height: H, frameRate: fps}, audio: {codec: ac.mux, numberOfChannels: 2, sampleRate: sr}, firstTimestampBehavior: 'offset'});
        let err = null; const fail = e => { err = err || e; };
        const venc = new VideoEncoder({output: (ch, meta) => mx.addVideoChunk(ch, meta), error: fail}); venc.configure(vc.cfg);
        const aenc = new AudioEncoder({output: (ch, meta) => mx.addAudioChunk(ch, meta), error: fail}); aenc.configure(ac.cfg);
        // le son, par paquets d'une seconde
        const ch0 = audio.getChannelData(0), ch1 = audio.getChannelData(audio.numberOfChannels > 1 ? 1 : 0);
        for (let i = 0; i < ch0.length; i += sr) { const n = Math.min(sr, ch0.length - i), pl = new Float32Array(n * 2); pl.set(ch0.subarray(i, i + n), 0); pl.set(ch1.subarray(i, i + n), n);
            const ad = new AudioData({format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / sr * 1e6), data: pl}); aenc.encode(ad); ad.close(); }
        // les images, l'une après l'autre, chacune à son moment exact
        const {cv, eng} = frameEngine(P, W, H), times = E().frameTimes(end, fps), gop = fps * 2;
        try {
            for (const [i, t] of times.entries()) {
                if (err) throw err; await eng.renderAt(t);
                const vf = new VideoFrame(cv, {timestamp: Math.round(t * 1e6), duration: Math.round(1e6 / fps)}); venc.encode(vf, {keyFrame: i % gop === 0}); vf.close();
                if (venc.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 0));
                onStep?.(0.3 + 0.68 * (i + 1) / times.length);
            }
            await venc.flush(); await aenc.flush(); if (err) throw err; mx.finalize();
        } finally { eng.destroy(); try { venc.close(); } catch (_) {} try { aenc.close(); } catch (_) {} }
        onStep?.(1); fastRecord.last = '';
        return new Blob([target.buffer], {type: kind === 'mp4' ? 'video/mp4' : 'video/webm'});
    }
    /** le menu « ⚡ Export rapide… » : le réglage (marche / arrêt) et ce qu'il peut faire pour CE montage */
    function fastDialog(C) {
        const P = C.P, pf = ext.montagePro?.prefs?.() || {fast: 'auto'}, why = blocker(P);
        const d = document.createElement('dialog'); d.className = 'modal mtp-dlg'; d.dataset.ownClose = '1';
        d.innerHTML = `<div class="mtp-in"><div class="mtp-head"><h3>${esc(T('⚡ Export rapide'))}</h3><button type="button" class="icon-button" data-mtp-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <p class="mtp-note">${esc(T('Le film est calculé image par image et encodé par le navigateur lui-même, sans attendre la durée du film. Le bouton d’export habituel s’en sert tout seul.'))}</p>
            <div class="mtp-radios" role="radiogroup">${[['auto', 'Rapide quand c’est possible', 'souvent bien plus rapide (photos, titres)', 'une longue vidéo demande quand même du temps'], ['off', 'Toujours en temps réel', 'comme avant', 'aussi long que le film']].map(([v, l, p, c]) => `<label><input type="radio" name="mtxfast" value="${v}" ${pf.fast === v ? 'checked' : ''}><span><b>${esc(T(l))}</b><span class="mtp-pc">✓ ${esc(T(p))} · ✗ ${esc(T(c))}</span></span></label>`).join('')}</div>
            <p class="${why ? 'mtp-warn' : 'mtp-note'}">${why ? `ℹ️ ${esc(T('Pour ce montage, l’enregistrement se fera en temps réel : {why}.', {why}))}` : `✓ ${esc(T('Ce montage peut s’exporter rapidement.'))}`}</p>
            <div class="mtp-actions"><button type="button" class="button small" data-mtp-x2>${esc(T('Fermer'))}</button></div></div>`;
        document.body.appendChild(d); d.showModal(); const close = () => { try { d.close(); } catch (_) {} };
        d.addEventListener('close', () => d.remove()); d.querySelector('[data-mtp-x]').addEventListener('click', close); d.querySelector('[data-mtp-x2]').addEventListener('click', close);
        d.addEventListener('change', e => { if (e.target.name === 'mtxfast') { const old = ext.montagePro?.prefs?.().fast; ext.montagePro?.savePrefs?.({fast: e.target.value}); A().undoToast?.(T('Réglage de l’export changé'), {undo: () => ext.montagePro?.savePrefs?.({fast: old})}); } });
        return d;
    }

    ext.montageProExport = {
        cmd: (k, C) => (k === 'png' ? png(C).catch(e => toast(e.message || String(e), 'error')) : k === 'seq' ? seqDialog(C) : k === 'fast' ? fastDialog(C) : null),
        fastRecord, blocker, png, filmSize,
    };
})(typeof window !== 'undefined' ? window : globalThis);
