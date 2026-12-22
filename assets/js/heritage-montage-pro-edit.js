/* LCNDA — 🎬 Montage plus pro : les outils qui COUPENT ou RÉPARENT (calculs : app-montage-pro-engine.js ; écran : heritage-montage-pro.js).
 *   15 🤫 retirer les silences de la piste Vidéo 1 (le même calcul que l'éditeur son ; la liste avant de couper ; ↶ Annuler)
 *   16 📝 monter par le texte (whisper.cpp sur cet ordinateur, seulement au clic « Transcrire » ; barrer une phrase la coupe, la suite se resserre)
 *   17 🎬 détecter les changements de plan (écart des histogrammes, seuil réglable, liste des coupes avant de couper)
 *   23 🎞️ restaurer un film de famille (poussières, rayures, sautillement, cadence 16 / 18 images/s) — calcul dans un Worker, avec avancement et arrêt.
 * Rien ne part sur Internet. La transcription reste dans le projet (le rush), pour la reprendre plus tard sans tout refaire.
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s));
    const A = () => root.LCNDA_APP || {}, E = () => ext.montageProEngine;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const fmtN = v => String(Math.round(Number(v) * 100) / 100).replace('.', ',');
    const fmtT = s => { s = Math.max(0, Number(s) || 0); const m = Math.floor(s / 60); return `${m}:${(s % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`; };
    const spd = c => clamp(Number(c?.speed) || 1, 0.1, 10);
    const radios = (name, list, cur) => `<div class="mtp-radios" role="radiogroup">${list.map(([v, l, pro, con]) => `<label><input type="radio" name="${esc(name)}" value="${esc(v)}" ${String(cur) === String(v) ? 'checked' : ''}><span><b>${esc(T(l))}</b>${pro || con ? `<span class="mtp-pc">${pro ? `✓ ${esc(T(pro))}` : ''}${pro && con ? ' · ' : ''}${con ? `✗ ${esc(T(con))}` : ''}</span>` : ''}</span></label>`).join('')}</div>`;
    const adv = body => `<details class="mtp-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>${body}</details>`;
    const range = (k, label, min, max, step, v, unit = '') => `<label class="mtp-f"><span>${esc(T(label))}</span><input type="range" data-mtpe="${esc(k)}" min="${min}" max="${max}" step="${step}" value="${v}"><output>${fmtN(v)}${esc(unit)}</output></label>`;
    /** la petite fenêtre : celle de heritage-montage-pro.js (même allure) */
    function dialog(title, body) {
        const d = document.createElement('dialog'); d.className = 'modal mtp-dlg'; d.dataset.ownClose = '1';
        d.innerHTML = `<div class="mtp-in"><div class="mtp-head"><h3>${esc(title)}</h3><button type="button" class="icon-button" data-mtp-x aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>${body}</div>`;
        document.body.appendChild(d); const close = () => { try { d.close(); } catch (_) {} };
        d.querySelector('[data-mtp-x]').addEventListener('click', close); d.addEventListener('close', () => d.remove()); d.showModal();
        d.addEventListener('input', e => { if (e.target.type === 'range') { const o = e.target.parentElement.querySelector('output'); if (o) o.textContent = fmtN(e.target.value) + (o.textContent.match(/[^\d,.-]+$/)?.[0] || ''); } });
        return {d, close, $: s => d.querySelector(s)};
    }
    const videoClips = P => P.v1.map((c, i) => ({c, i})).filter(({c}) => P.sources[c.s]?.kind === 'video');
    const clipPick = (P, C, cur) => { const L = C.layoutV1(P); return `<label class="mtp-f"><span>${esc(T('Le morceau'))}</span><select data-mtpe-clip>${videoClips(P).map(({c, i}) => `<option value="${esc(c.id)}" ${c.id === cur ? 'selected' : ''}>${i + 1}. ${esc(P.sources[c.s].title || '')} (${fmtT(L[i].at)})</option>`).join('')}</select></label>`; };

    /* ═════════ le son d'un rush (8 kHz mono suffisent pour les silences) ═════════ */
    const pcmMem = new Map();
    async function pcmOf(src, sr = 8000) {
        const k = `${sr}|${src}`; if (pcmMem.has(k)) return pcmMem.get(k);
        const p = (async () => { const ab = await (await fetch(src, {credentials: 'same-origin'})).arrayBuffer(), OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext; const b = await new OAC(1, 1, sr).decodeAudioData(ab); return {x: b.getChannelData(0), sr: b.sampleRate}; })();
        pcmMem.set(k, p); p.catch(() => pcmMem.delete(k)); if (pcmMem.size > 6) pcmMem.delete(pcmMem.keys().next().value); return p;
    }

    /* ═════════ 15 🤫 retirer les silences ═════════ */
    async function silences(C) {
        const P = C.P, list = videoClips(P); if (!list.length) return toast(T('La piste Vidéo 1 n’a pas de vidéo avec du son.'), 'error');
        const {d, $, close} = dialog(T('🤫 Retirer les silences'), `<p class="mtp-note">${esc(T('Les blancs de la piste Vidéo 1 sont cherchés, puis montrés : décoche ceux à garder, puis « Couper ». La suite se resserre. Les autres pistes ne bougent pas.'))}</p>
            <div class="mtp-grid">${range('min', 'Blanc plus long que', 0.3, 5, 0.1, 1, ' s')}</div>
            ${adv(`<div class="mtp-grid">${range('keep', 'Blanc gardé (partagé de chaque côté)', 0, 1.5, 0.05, 0.3, ' s')}${range('k', 'Sensibilité', 1.5, 8, 0.5, 3)}</div><p class="mtp-pc">✓ ${esc(T('plus haut : plus de blancs trouvés'))} · ✗ ${esc(T('risque de couper des paroles douces'))}</p>`)}
            <div class="mtp-row"><button type="button" class="button small secondary" data-mtpe-go>🔍 ${esc(T('Chercher les blancs'))}</button><span data-mtpe-st class="mtp-note" role="status"></span></div>
            <ul class="mtp-list" data-mtpe-list></ul>
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtpe-no>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtpe-ok disabled>✂️ ${esc(T('Couper les blancs cochés'))}</button></div>`);
        let found = []; // [{id, r:{a,b}, on}]
        const st = $('[data-mtpe-st]');
        const look = async () => {
            st.textContent = T('Écoute du son…'); found = []; const o = {minS: Number($('[data-mtpe="min"]').value), keep: Number($('[data-mtpe="keep"]').value), k: Number($('[data-mtpe="k"]').value)};
            for (const {c} of list) { try { const {x, sr} = await pcmOf(P.sources[c.s].src), a = Math.floor(Number(c.from) * sr), b = Math.min(x.length, Math.ceil(Number(c.to) * sr));
                E().silenceRanges(x.subarray(a, b), sr, o).forEach(r => found.push({id: c.id, r: {a: r.a + Number(c.from), b: r.b + Number(c.from)}, on: true})); } catch (_) { /* sans son */ } }
            const L = C.layoutV1(P), place = f => { const i = P.v1.findIndex(c => c.id === f.id), c = P.v1[i]; return L[i].at + (f.r.a - Number(c.from)) / spd(c); };
            $('[data-mtpe-list]').innerHTML = found.map((f, i) => `<li><label class="ui-toggle"><input type="checkbox" data-mtpe-on="${i}" checked><i></i>${esc(T('{t} : blanc de {s} s', {t: fmtT(place(f)), s: fmtN(f.r.b - f.r.a)}))}</label><button type="button" class="button small secondary" data-mtpe-seek="${place(f)}">▶ ${esc(T('Voir'))}</button></li>`).join('') || `<li>${esc(T('Aucun blanc assez long.'))}</li>`;
            const tot = found.reduce((s, f) => s + f.r.b - f.r.a, 0);
            st.textContent = found.length ? T('{n} blancs, {s} s en tout.', {n: found.length, s: fmtN(tot)}) : ''; $('[data-mtpe-ok]').disabled = !found.length || kiosk();
        };
        $('[data-mtpe-go]').addEventListener('click', look);
        $('[data-mtpe-no]').addEventListener('click', close);
        d.addEventListener('change', e => { const cb = e.target.closest('[data-mtpe-on]'); if (cb) found[Number(cb.dataset.mtpeOn)].on = cb.checked; });
        d.addEventListener('click', e => { const s = e.target.closest('[data-mtpe-seek]'); if (s) C.eng?.seek(Number(s.dataset.mtpeSeek)); });
        $('[data-mtpe-ok]').addEventListener('click', async () => {
            if (kiosk()) return; const on = found.filter(f => f.on); let n = 0, sec = 0;
            for (let i = P.v1.length - 1; i >= 0; i--) { const c = P.v1[i], R = E().mergeRanges(on.filter(f => f.id === c.id).map(f => f.r)); if (!R.length) continue; const pcs = E().cutClip(c, R, () => C.nid('v')); P.v1.splice(i, 1, ...pcs); n += R.length; sec += R.reduce((s, r) => s + (r.b - r.a) / spd(c), 0); }
            close(); if (!n) return; await C.touch(1); C.undoable(T('🤫 {n} blancs retirés ({s} s de moins)', {n, s: fmtN(sec)}));
        });
        look();
    }

    /* ═════════ 16 📝 monter par le texte ═════════ */
    let libP = null, wctx = null;
    function whisperEngine() {
        const ob = ext.outilsB || {}; if (ob.whisperStub) return Promise.resolve(ob.whisperStub); // (essais)
        if (!libP) { libP = import(new URL('assets/vendor/whisper/index.js?v=1', location.href).href).then(m => { try { m.configureWasm({threads: false, modelCacheName: 'lcnda-whisper-ici-moteur'}); } catch (_) {} return m; }); libP.catch(() => { libP = null; }); }
        return libP;
    }
    async function transcribe(src, lang, onProg) {
        const W = ext.outilsB?.whisper; if (!W) throw new Error(T('La transcription n’est pas disponible ici.'));
        const stub = !!ext.outilsB.whisperStub, m = W.meta(); if (!m.cur && !stub) throw new Error(T('Aucun modèle de transcription sur cet ordinateur.'));
        const blob = m.cur ? await W.load(m.cur) : null; if (!blob && !stub) throw new Error(T('Le modèle n’est plus sur cet ordinateur : télécharge-le ou choisis-le à nouveau.'));
        const media = await (await fetch(src, {credentials: 'same-origin'})).blob(), {pcm, duration} = await W.pcm16k(media), lib = await whisperEngine();
        if (!wctx || wctx._file !== m.cur) { await wctx?.release?.(); const url = blob ? URL.createObjectURL(blob) : ''; try { wctx = await lib.initWhisper({filePath: url, cacheModel: false, useGpu: false}); wctx._file = m.cur; } finally { if (url) URL.revokeObjectURL(url); } }
        const run = wctx.transcribeData(pcm, {language: lang, maxLen: 60, tokenTimestamps: true, onProgress: v => onProg?.(Number(v) || 0)});
        const res = await run.promise; return W.linesOf(res, duration);
    }
    function textEdit(C) {
        const P = C.P, list = videoClips(P); if (!list.length) return toast(T('La piste Vidéo 1 n’a pas de vidéo avec du son.'), 'error');
        const cur = (C.sel?.track === 'v1' && list.find(x => x.c.id === C.sel.id)?.c.id) || list[0].c.id;
        const langs = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['pl', 'Polski'], ['nl', 'Nederlands'], ['auto', 'Deviner la langue']], ul = (document.documentElement.lang || 'fr').slice(0, 2);
        const {d, $, close} = dialog(T('📝 Monter par le texte'), `<p class="mtp-note">${esc(T('La parole du morceau est écrite par whisper.cpp, sur cet ordinateur (rien ne part sur Internet). Clique une phrase pour la barrer : « Couper » enlève les phrases barrées et resserre la suite.'))}</p>
            <div class="mtp-grid">${clipPick(P, C, cur)}<label class="mtp-f"><span>${esc(T('Langue parlée'))}</span><select data-mtpe-lang>${langs.map(([k, l]) => `<option value="${k}" ${k === ul ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
            <div class="mtp-row"><button type="button" class="button small secondary" data-mtpe-tx>🎙 ${esc(T('Transcrire ce morceau'))}</button><progress max="100" value="0" hidden data-mtpe-prog></progress><span class="mtp-note" data-mtpe-st role="status"></span></div>
            <ol class="mtp-list" data-mtpe-lines></ol>
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtpe-no>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtpe-ok disabled>✂️ ${esc(T('Couper les phrases barrées'))}</button></div>`);
        let struck = new Set();
        const clip = () => P.v1.find(c => c.id === $('[data-mtpe-clip]').value), linesOf = c => (P.sources[c.s].tx || []).map((l, i) => ({...l, i})).filter(l => l.end > Number(c.from) && l.t < Number(c.to));
        const paint = () => {
            const c = clip(); if (!c) return; const so = P.sources[c.s], L = linesOf(c);
            $('[data-mtpe-lines]').innerHTML = L.length ? L.map(l => `<li class="${struck.has(l.i) ? 'is-struck' : ''}"><button type="button" class="button small secondary" data-mtpe-seek="${l.t}">${fmtT(l.t)}</button><button type="button" class="mtp-tx" data-mtpe-line="${l.i}" aria-pressed="${struck.has(l.i)}" style="all:unset;cursor:pointer;flex:1 1 160px;min-width:0;overflow-wrap:anywhere">${esc(l.text)}</button></li>`).join('')
                : `<li>${esc(so.tx ? T('Pas de parole dans ce morceau.') : T('Pas encore transcrit : clique « Transcrire ce morceau ».'))}</li>`;
            $('[data-mtpe-ok]').disabled = !struck.size || kiosk();
            if (!ext.outilsB?.whisper?.meta?.().cur && !ext.outilsB?.whisperStub) $('[data-mtpe-st]').innerHTML = `${esc(T('Aucun modèle de transcription sur cet ordinateur.'))} <button type="button" class="button small secondary" data-mtpe-models>🎙 ${esc(T('Choisir un modèle…'))}</button>`;
        };
        $('[data-mtpe-clip]').addEventListener('change', () => { struck = new Set(); paint(); });
        $('[data-mtpe-no]').addEventListener('click', close);
        d.addEventListener('click', async e => {
            const ln = e.target.closest('[data-mtpe-line]'); if (ln) { const i = Number(ln.dataset.mtpeLine); if (struck.has(i)) struck.delete(i); else struck.add(i); paint(); return; }
            const sk = e.target.closest('[data-mtpe-seek]'); if (sk) { const c = clip(), i = P.v1.indexOf(c), L = C.layoutV1(P); C.eng?.seek(L[i].at + Math.max(0, Number(sk.dataset.mtpeSeek) - Number(c.from)) / spd(c)); return; }
            if (e.target.closest('[data-mtpe-models]')) { ext.outilsB?.openTranscrire?.(); return; }
        });
        $('[data-mtpe-tx]').addEventListener('click', async e => {
            const b = e.currentTarget, c = clip(); if (!c || kiosk()) return; const so = P.sources[c.s], prog = $('[data-mtpe-prog]'), st = $('[data-mtpe-st]');
            b.disabled = true; prog.hidden = false; prog.value = 0; st.textContent = T('Transcription en cours… (sur cet ordinateur)');
            try { so.tx = (await transcribe(so.src, $('[data-mtpe-lang]').value, v => { prog.value = clamp(v, 0, 100); })).map(l => ({t: l.t, end: l.end, text: l.text})); struck = new Set(); C.touch(0, false); st.textContent = T('✓ {n} phrases.', {n: so.tx.length}); }
            catch (err) { st.textContent = err.message || String(err); } finally { b.disabled = false; prog.hidden = true; paint(); }
        });
        $('[data-mtpe-ok]').addEventListener('click', async () => {
            const c = clip(); if (!c || kiosk()) return; const R = E().struckRanges(P.sources[c.s].tx || [], struck), i = P.v1.indexOf(c);
            const pcs = E().cutClip(c, R, () => C.nid('v')); P.v1.splice(i, 1, ...pcs); close(); await C.touch(1); C.undoable(T('📝 {n} phrases coupées', {n: struck.size}));
        });
        paint();
    }

    /* ═════════ 17 🎬 changements de plan ═════════ */
    async function seekV(v, t) { await new Promise(res => { const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = t; setTimeout(done, 2500); }); }
    async function openVideo(src) {
        const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.crossOrigin = 'anonymous'; v.src = src;
        await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error(T('Vidéo illisible.'))); setTimeout(() => rej(new Error(T('Vidéo trop longue à charger.'))), 20000); }); return v;
    }
    function scenes(C) {
        const P = C.P, list = videoClips(P); if (!list.length) return toast(T('La piste Vidéo 1 n’a pas de vidéo.'), 'error');
        const cur = (C.sel?.track === 'v1' && list.find(x => x.c.id === C.sel.id)?.c.id) || list[0].c.id, pf = ext.montagePro?.prefs?.() || {sceneThr: 0.35};
        const {d, $, close} = dialog(T('🎬 Détecter les changements de plan'), `<p class="mtp-note">${esc(T('Les images du morceau sont comparées (leurs couleurs) : un grand écart, c’est un nouveau plan. Règle le seuil, regarde la liste, puis coupe ou pose des marqueurs.'))}</p>
            ${clipPick(P, C, cur)}<div class="mtp-grid">${range('thr', 'Seuil (plus bas : plus de coupes)', 0.05, 0.95, 0.01, pf.sceneThr)}</div>
            ${adv(range('fps', 'Images regardées par seconde', 2, 12, 1, 5) + '<p class="mtp-pc">✓ ' + esc(T('plus : coupes plus précises')) + ' · ✗ ' + esc(T('plus long à calculer')) + '</p>')}
            ${radios('how', [['cut', 'Couper le morceau à chaque plan', 'chaque plan devient un morceau à déplacer', 'le morceau est découpé'], ['mark', 'Poser seulement des marqueurs 🔖', 'rien ne bouge', 'il reste à couper soi-même']], 'cut')}
            <div class="mtp-row"><button type="button" class="button small secondary" data-mtpe-go>🔍 ${esc(T('Analyser'))}</button><button type="button" class="button small secondary" data-mtpe-stop hidden>⛔ ${esc(T('Arrêter'))}</button><progress max="1" value="0" hidden data-mtpe-prog></progress><span class="mtp-note" data-mtpe-st role="status"></span></div>
            <ul class="mtp-list" data-mtpe-list></ul>
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtpe-no>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtpe-ok disabled>✓ ${esc(T('Appliquer'))}</button></div>`);
        let diffs = [], times = [], thumbs = [], stop = false, cuts = [];
        const clip = () => P.v1.find(c => c.id === $('[data-mtpe-clip]').value);
        const show = () => {
            const thr = Number($('[data-mtpe="thr"]').value); cuts = E().sceneCuts(diffs, times, thr, 0.6); const c = clip();
            $('[data-mtpe-list]').innerHTML = cuts.map(k => { const ti = times.indexOf(k.t); return `<li><span class="mtp-thumb-box" data-mtpe-th="${ti}"></span><b>${fmtT(k.t - Number(c.from))}</b><span class="mtp-pc">${esc(T('écart {p} %', {p: Math.round(k.d * 100)}))}</span></li>`; }).join('') || (times.length ? `<li>${esc(T('Aucun changement de plan au-dessus du seuil.'))}</li>` : '');
            d.querySelectorAll('[data-mtpe-th]').forEach(el => { const cv = thumbs[Number(el.dataset.mtpeTh)]; if (cv) { const cl = document.createElement('canvas'); cl.width = cv.width; cl.height = cv.height; cl.className = 'mtp-thumb'; cl.getContext('2d').drawImage(cv, 0, 0); el.replaceWith(cl); } });
            $('[data-mtpe-st]').textContent = times.length ? T('{n} changements de plan.', {n: cuts.length}) : ''; $('[data-mtpe-ok]').disabled = !cuts.length || kiosk();
        };
        $('[data-mtpe="thr"]').addEventListener('input', () => { ext.montagePro?.savePrefs?.({sceneThr: Number($('[data-mtpe="thr"]').value)}); if (times.length) show(); });
        $('[data-mtpe-clip]').addEventListener('change', () => { diffs = []; times = []; thumbs = []; show(); });
        $('[data-mtpe-no]').addEventListener('click', () => { stop = true; close(); });
        $('[data-mtpe-stop]').addEventListener('click', () => { stop = true; });
        d.addEventListener('close', () => { stop = true; });
        $('[data-mtpe-go]').addEventListener('click', async e => {
            const b = e.currentTarget, c = clip(); if (!c) return; const so = P.sources[c.s], fps = Number($('[data-mtpe="fps"]').value), prog = $('[data-mtpe-prog]'), sb = $('[data-mtpe-stop]');
            b.disabled = true; prog.hidden = false; sb.hidden = false; stop = false; diffs = []; times = []; thumbs = [];
            try { const v = await openVideo(so.src), cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; const g = cv.getContext('2d', {willReadFrequently: true}); let prev = null;
                const a = Number(c.from), z = Math.min(Number(c.to), v.duration || Number(c.to)), n = Math.max(2, Math.ceil((z - a) * fps));
                for (let i = 0; i <= n && !stop; i++) { const t = Math.min(z - 0.02, a + i / fps); await seekV(v, t); g.drawImage(v, 0, 0, 64, 36); const h = E().hist(g.getImageData(0, 0, 64, 36).data);
                    diffs.push(prev ? E().histDiff(prev, h) : 0); times.push(Math.round(t * 1000) / 1000); prev = h; const th = document.createElement('canvas'); th.width = 64; th.height = 36; th.getContext('2d').drawImage(cv, 0, 0); thumbs.push(th); prog.value = i / n; }
                v.removeAttribute('src'); v.load();
            } catch (err) { $('[data-mtpe-st]').textContent = err.message || String(err); }
            finally { b.disabled = false; prog.hidden = true; sb.hidden = true; } show();
        });
        $('[data-mtpe-ok]').addEventListener('click', async () => {
            const c = clip(); if (!c || kiosk() || !cuts.length) return; const how = d.querySelector('[name="how"]:checked')?.value || 'cut';
            if (how === 'mark') { const i = P.v1.indexOf(c), L = C.layoutV1(P); const ms = cuts.map(k => ({id: C.nid('m'), t: Math.round((L[i].at + (k.t - Number(c.from)) / spd(c)) * 1000) / 1000, note: T('Changement de plan'), color: '#f5a524'}));
                P.markers = E().markersClean([...(P.markers || []), ...ms]); close(); await C.touch(0); return C.undoable(T('🔖 {n} marqueurs posés', {n: ms.length})); }
            const i = P.v1.indexOf(c), pts = [Number(c.from), ...cuts.map(k => k.t).filter(t => t > Number(c.from) + 0.05 && t < Number(c.to) - 0.05), Number(c.to)];
            const pcs = pts.slice(0, -1).map((a, k) => { const x = JSON.parse(JSON.stringify(c)); x.id = k ? C.nid('v') : c.id; x.from = a; x.to = pts[k + 1]; if (k) x.tr = {type: 'none', d: 1}; delete x.scurve; delete x.kf; return x; });
            P.v1.splice(i, 1, ...pcs); close(); await C.touch(1); C.undoable(T('🎬 Morceau coupé en {n} plans', {n: pcs.length}));
        });
    }

    /* ═════════ 23 🎞️ restauration des films de famille ═════════ */
    const RS = {budget: 300 * 1048576, maxFrames: 1500};
    const rcache = new Map(); // clé → {times, bms, W, H}
    const rkey = (P, c) => { const r = E().restoreClean(c.restore) || {}; return JSON.stringify([P.sources[c.s]?.src, Number(c.from), Number(c.to), r.dust, r.stab, r.scratch, r.sfps || 0]); };
    const sampleFps = c => clamp(Number(c.restore?.sfps) || 15, 8, 25);
    function restoredFrame(P, c, local) {
        const e = rcache.get(rkey(P, c)); if (!e) return null; const ts = e.times; let lo = 0, hi = ts.length - 1;
        while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] < local) lo = m + 1; else hi = m; }
        if (lo > 0 && Math.abs(ts[lo - 1] - local) < Math.abs(ts[lo] - local)) lo--; return e.bms[lo] || null;
    }
    let job = null; // {cancel()}
    /** prépare la restauration d'un morceau : images lues, envoyées au Worker, rendues en images prêtes à dessiner */
    async function prepare(P, c, onStep) {
        const key = rkey(P, c); if (rcache.has(key)) return rcache.get(key);
        const so = P.sources[c.s], v = await openVideo(so.src), a = Number(c.from), z = Math.min(Number(c.to), v.duration || Number(c.to)), fps = sampleFps(c);
        let n = Math.max(3, Math.ceil((z - a) * fps)); n = Math.min(n, RS.maxFrames);
        const px = RS.budget / (n * 4), k = Math.min(1, Math.sqrt(px / (v.videoWidth * v.videoHeight)), 640 / Math.max(v.videoWidth, v.videoHeight));
        const W = Math.max(16, Math.round(v.videoWidth * k) & ~1), H = Math.max(16, Math.round(v.videoHeight * k) & ~1), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', {willReadFrequently: true});
        const frames = [], times = []; let cancelled = false, worker = null; job = {cancel: () => { cancelled = true; worker?.terminate(); }};
        try {
            for (let i = 0; i < n; i++) { if (cancelled) throw new Error('cancel'); const t = Math.min(z - 0.01, a + i * (z - a) / n); await seekV(v, t); g.drawImage(v, 0, 0, W, H); frames.push(g.getImageData(0, 0, W, H).data.buffer); times.push(t); onStep?.(0.4 * (i + 1) / n); }
            v.removeAttribute('src'); v.load();
            const out = await new Promise((res, rej) => {
                worker = new Worker(new URL('assets/js/montage-pro-restore-worker.js?v=1', location.href).href);
                worker.onmessage = e => { const m = e.data || {}; if (m.step != null) onStep?.(0.4 + 0.55 * m.step); else if (m.error) rej(new Error(m.error)); else res(m); };
                worker.onerror = ev => rej(new Error(ev.message || T('La restauration n’a pas pu se faire.')));
                job.cancel = () => { cancelled = true; worker.terminate(); rej(new Error('cancel')); };
                worker.postMessage({frames, W, H, opt: E().restoreClean(c.restore)}, frames);
            });
            worker.terminate();
            const bms = []; for (const [i, buf] of out.frames.entries()) { bms.push(await createImageBitmap(new ImageData(new Uint8ClampedArray(buf), W, H))); if (i % 20 === 0) onStep?.(0.95 + 0.05 * i / out.frames.length); }
            const ent = {times, bms, W, H, dust: out.dust}; rcache.set(key, ent);
            while (rcache.size > 6) { const [k0, e0] = rcache.entries().next().value; e0.bms.forEach(b => b.close?.()); rcache.delete(k0); }
            return ent;
        } finally { job = null; try { worker?.terminate(); } catch (_) {} }
    }
    /** avant l'export : les morceaux à restaurer qui ne sont pas encore prêts le deviennent */
    async function readyRestore(P) {
        const todo = [...P.v1, ...P.v2].filter(c => c.restore?.on && P.sources[c.s]?.kind === 'video' && !rcache.has(rkey(P, c)));
        for (const [i, c] of todo.entries()) { try { await prepare(P, c, p => { if (p === 1 || Math.random() < 0.05) toast(T('🎞️ Restauration {i}/{n} : {p} %', {i: i + 1, n: todo.length, p: Math.round(p * 100)})); }); } catch (_) { /* sans restauration */ } }
    }
    function restoreHtml(c, P, h) {
        const r = E().restoreClean(c.restore), on = !!r?.on, prep = r && rcache.has(rkey(P, c));
        return h.sec('restore', '🎞️ Restaurer un film de famille', `<p class="mtp-note">${esc(T('Pour les films 8 mm et Super 8 numérisés : poussières, rayures, image qui sautille, et la bonne vitesse.'))}</p>
            ${h.tog('restore.on', 'Restauration allumée', on)}
            ${r ? `${h.rangeF('restore.dust', 'Poussières : force', 0, 1, 0.05, r.dust)}${h.tog('restore.stab', 'Calmer l’image qui sautille', r.stab)}${h.tog('restore.scratch', 'Effacer les rayures verticales', r.scratch)}
            <b>${esc(T('Vitesse du film'))}</b>${h.radios('restore.film', [['', 'Comme le fichier', 'rien ne change', ''], ...E().CADENCES.map(([f, l]) => [String(f), l, f < 24 ? 'les gens ne marchent plus trop vite' : '', ''])], r.film || '')}
            ${h.adv(`${h.rangeF('restore.file', 'Images par seconde du fichier numérisé', 8, 60, 1, r.file || 25)}${h.radios('restore.sfps', [['10', 'Calcul : 10 images/s', 'rapide, peu de mémoire', 'moins fluide'], ['15', 'Calcul : 15 images/s', '', ''], ['25', 'Calcul : 25 images/s', 'fluide', 'plus long, plus de mémoire']], String(sampleFps(c)))}`)}
            <div class="mtp-row"><button type="button" class="button small secondary" data-mtp-do="restoreprep">${prep ? '✓ ' + esc(T('Prêt — refaire')) : '🎞️ ' + esc(T('Préparer la restauration'))}</button><button type="button" class="button small secondary" data-mtp-do="restorestop" hidden>⛔ ${esc(T('Arrêter'))}</button><progress max="1" value="0" hidden data-mtpe-rprog></progress></div>
            <p class="mtp-note">${esc(T('Le calcul se fait sur cet ordinateur ; l’aperçu montre la version restaurée une fois prête (elle est refaite à l’export si besoin).'))}</p>` : ''}`, on);
    }
    function restoreField(c, k, v) {
        const r = {...(E().restoreClean(c.restore) || {on: true})};
        if (k === 'restore.on') { if (!v && !c.restore) return false; r.on = !!v; }
        else if (k === 'restore.dust') r.dust = Number(v);
        else if (k === 'restore.stab' || k === 'restore.scratch') r[k.slice(8)] = !!v;
        else if (k === 'restore.film') { if (v) { r.film = Number(v); r.file = r.file || 25; c.speed = E().conformSpeed(r.film, r.file); } else { delete r.film; delete r.file; delete c.speed; } }
        else if (k === 'restore.file') { r.file = Number(v); if (r.film) c.speed = E().conformSpeed(r.film, r.file); }
        else if (k === 'restore.sfps') r.sfps = Number(v);
        else return false;
        c.restore = E().restoreClean(r); return true;
    }
    async function restoreDo(c, k, b, C) {
        if (k === 'restorestop') { job?.cancel(); return; }
        if (k !== 'restoreprep' || kiosk()) return; const P = C.P; if (P.sources[c.s]?.kind !== 'video') return;
        const box = b.closest('.mtp-row'), prog = box.querySelector('[data-mtpe-rprog]'), stopB = box.querySelector('[data-mtp-do="restorestop"]');
        rcache.delete(rkey(P, c)); b.disabled = true; prog.hidden = false; stopB.hidden = false;
        try { const e = await prepare(P, c, p => { prog.value = p; }); toast(T('🎞️ Restauration prête : {n} poussières réparées.', {n: Math.round(e.dust || 0).toLocaleString()})); C.touch(1, true); }
        catch (err) { toast(err.message === 'cancel' ? T('Restauration arrêtée.') : (err.message || String(err)), err.message === 'cancel' ? '' : 'error'); }
        finally { b.disabled = false; prog.hidden = true; stopB.hidden = true; }
    }

    ext.montageProEdit = {
        cmd: (k, C) => (k === 'silences' ? silences(C) : k === 'text' ? textEdit(C) : k === 'scenes' ? scenes(C) : null),
        restoredFrame: (P, c, local) => (c.restore?.on ? restoredFrame(P, c, local) : null), readyRestore, restoreHtml, restoreField, restoreDo,
        _rcache: rcache, // (essais)
    };
})(typeof window !== 'undefined' ? window : globalThis);
