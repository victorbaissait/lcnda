/* LCNDA — 🎬 Montage plus pro : les outils qui COUPENT ou RÉPARENT (calculs : app-montage-pro-engine.js ; écran : heritage-montage-pro.js).
 *   15 🤫 retirer les silences de la piste choisie, vidéo ou son (le même calcul que l'éditeur son ; la liste avant de couper ; ↶ Annuler) :
 *      partout en même temps (tout reste calé), ou sur cette piste seulement (resserrée, ou avec un trou)
 *   16 📝 monter par le texte (whisper.cpp sur cet ordinateur, seulement au clic « Transcrire » ; barrer une phrase la coupe, la suite se resserre)
 *   17 🎬 détecter les changements de plan (écart des histogrammes, seuil réglable, liste des coupes avant de couper)
 *   23 🎞️ restaurer un film de famille (poussières, rayures, sautillement, cadence 16 / 18 images/s) — calcul dans un Worker, par tranches gardées sur le
 *      disque (IndexedDB) : toute la longueur du film, sans remplir la mémoire ; avancement, arrêt et reprise là où on en était.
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

    /* ═════════ 15 🤫 retirer les silences (la piste choisie ; partout ensemble, ou elle seule) ═════════ */
    const LIST_OF = {main: 'v1', v: 'v2', a: 'audio', t: 'texts'}, tname = t => t.name || t.id;
    /** les éléments d'une piste, avec leur place dans le film : [{c, list, at, end}] */
    const onTrack = (C, tr) => { const P = C.P, l = LIST_OF[tr.kind]; return l === 'v1' ? C.layoutV1(P).map(x => ({c: x.c, list: l, at: x.at, end: x.end})) : (P[l] || []).filter(c => E().laneOf(P, c, l) === tr.id).map(c => ({c, list: l, at: Number(c.at) || 0, end: (Number(c.at) || 0) + (l === 'texts' ? Number(c.dur) || 0 : E().lenOf(c))})); };
    /** un morceau dont on peut écouter le son (une photo, un arrêt sur image ou un morceau à l'envers : laissés tels quels) */
    const audible = (P, c) => ['video', 'audio'].includes(P.sources[c.s]?.kind) && !c.rev && !(Number(c.freeze) > 0);
    async function silences(C) {
        const P = C.P, tracks = P.tracks.filter(t => ['main', 'v', 'a'].includes(t.kind) && onTrack(C, t).some(o => audible(P, o.c))); if (!tracks.length) return toast(T('Aucune piste n’a de vidéo ou de son à écouter.'), 'error');
        const sl = C.sel && C.selected?.(), mine = sl && ['v1', 'v2', 'audio'].includes(C.sel.track) ? E().laneOf(P, sl, C.sel.track) : '', cur = tracks.find(t => t.id === mine) || tracks.find(t => t.kind === 'main') || tracks[0];
        const {d, $, close} = dialog(T('🤫 Retirer les silences'), `<p class="mtp-note">${esc(T('Les blancs de la piste choisie sont cherchés, puis montrés : décoche ceux à garder, puis « Couper ».'))}</p>
            <label class="mtp-f"><span>${esc(T('La piste à écouter'))}</span><select data-mtpe-tr>${tracks.map(t => `<option value="${esc(t.id)}" ${t === cur ? 'selected' : ''}>${esc(`${t.kind === 'a' ? '🔊' : '🎬'} ${tname(t)}${t.locked ? ' 🔒' : ''}`)}</option>`).join('')}</select></label>
            <div data-mtpe-hows></div>
            <div class="mtp-grid">${range('min', 'Blanc plus long que', 0.3, 5, 0.1, 1, ' s')}</div>
            ${adv(`<div class="mtp-grid">${range('keep', 'Blanc gardé (partagé de chaque côté)', 0, 1.5, 0.05, 0.3, ' s')}${range('k', 'Sensibilité', 1.5, 8, 0.5, 3)}</div><p class="mtp-pc">✓ ${esc(T('plus haut : plus de blancs trouvés'))} · ✗ ${esc(T('risque de couper des paroles douces'))}</p>`)}
            <div class="mtp-row"><button type="button" class="button small secondary" data-mtpe-go>🔍 ${esc(T('Chercher les blancs'))}</button><span data-mtpe-st class="mtp-note" role="status"></span></div>
            <ul class="mtp-list" data-mtpe-list></ul>
            <p class="mtp-warn" data-mtpe-lock hidden></p>
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtpe-no>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtpe-ok disabled>✂️ ${esc(T('Couper les blancs cochés'))}</button></div>`);
        let found = [], run = 0, how = 'all'; // found : [{a, b (secondes du film), on}]
        const st = $('[data-mtpe-st]'), track = () => P.tracks.find(t => t.id === $('[data-mtpe-tr]').value) || cur, on = () => found.filter(f => f.on);
        const hows = () => { const main = track().kind === 'main', l = [['all', 'Partout en même temps', 'images, sons et titres restent calés ensemble', 'ce qui est sur les autres pistes à ce moment-là est coupé aussi'], ['one', 'Cette piste seulement : sa suite se resserre', 'les autres pistes ne bougent pas', 'la suite n’est plus calée avec les autres pistes'], ...(main ? [] : [['hole', 'Cette piste seulement : un trou à la place du blanc', 'rien ne se décale', 'le film ne raccourcit pas']])];
            if (main && how === 'hole') how = 'all'; $('[data-mtpe-hows]').innerHTML = radios('mtpehow', l, how); };
        /** les autres pistes qui ont quelque chose à ce moment-là */
        const others = f => P.tracks.filter(t => t.id !== track().id && onTrack(C, t).some(o => o.at < f.b - 1e-6 && o.end > f.a + 1e-6)).map(tname);
        /** les pistes verrouillées que la coupe changerait */
        const locked = () => { const l = on(); if (!l.length) return []; const first = Math.min(...l.map(f => f.a)); return P.tracks.filter(t => t.locked && (how === 'all' ? onTrack(C, t).some(o => o.end > first) : t.id === track().id)).map(tname); };
        const state = () => {
            const l = on(), lk = locked(), w = $('[data-mtpe-lock]'); w.hidden = !lk.length; w.textContent = lk.length ? T('🔒 Piste verrouillée : {l}. Clique sur 🔒 à côté de son nom pour la déverrouiller.', {l: lk.join(', ')}) : '';
            st.textContent = found.length ? T('{n} blancs, {s} s en tout.', {n: l.length, s: fmtN(l.reduce((s, f) => s + f.b - f.a, 0))}) : ''; $('[data-mtpe-ok]').disabled = !l.length || !!lk.length || kiosk();
        };
        const list = () => {
            $('[data-mtpe-list]').innerHTML = found.map((f, i) => { const o = how === 'all' ? others(f) : []; return `<li><label class="ui-toggle"><input type="checkbox" data-mtpe-on="${i}" ${f.on ? 'checked' : ''}><i></i>${esc(T('{t} : blanc de {s} s', {t: fmtT(f.a), s: fmtN(f.b - f.a)}))}</label><button type="button" class="button small secondary" data-mtpe-seek="${f.a}">▶ ${esc(T('Voir'))}</button>${o.length ? `<span class="mtp-pc">${esc(T('coupe aussi : {l}', {l: o.join(', ')}))}</span>` : ''}</li>`; }).join('') || `<li>${window.LCNDA_APP.empty(T('Aucun blanc assez long.'))}</li>`;
            state();
        };
        const look = async () => {
            const me = ++run, tr = track(), items = onTrack(C, tr).filter(o => audible(P, o.c)), o = {minS: Number($('[data-mtpe="min"]').value), keep: Number($('[data-mtpe="keep"]').value), k: Number($('[data-mtpe="k"]').value)}, got = []; found = []; let deaf = 0; $('[data-mtpe-ok]').disabled = true;
            for (const [i, {c, at}] of items.entries()) {
                st.textContent = `${T('Écoute du son…')} ${i + 1}/${items.length}`;
                try { const {x, sr} = await pcmOf(P.sources[c.s].src), a = Math.floor(Number(c.from) * sr), b = Math.min(x.length, Math.ceil(Number(c.to) * sr)); if (me !== run || !d.isConnected) return;
                    E().silenceRanges(x.subarray(a, b), sr, o).forEach(r => got.push({a: at + E().dtOf(c, r.a + Number(c.from)), b: at + E().dtOf(c, r.b + Number(c.from)), on: true})); } catch (_) { deaf++; /* sans son */ }
                if (me !== run || !d.isConnected) return;
            }
            found = E().mergeRanges(got, 0).map(r => ({...r, on: true})); list(); if (deaf && deaf === items.length) st.textContent = T('Cette piste n’a pas de son lisible.');
        };
        $('[data-mtpe-go]').addEventListener('click', look);
        $('[data-mtpe-no]').addEventListener('click', close);
        d.addEventListener('change', e => {
            const cb = e.target.closest('[data-mtpe-on]'); if (cb) { found[Number(cb.dataset.mtpeOn)].on = cb.checked; state(); return; }
            if (e.target.name === 'mtpehow') { how = e.target.value; list(); return; }
            if (e.target.closest('[data-mtpe-tr]')) { hows(); look(); }
        });
        d.addEventListener('click', e => { const s = e.target.closest('[data-mtpe-seek]'); if (s) C.eng?.seek(Number(s.dataset.mtpeSeek)); });
        $('[data-mtpe-ok]').addEventListener('click', async () => {
            if (kiosk() || !on().length || locked().length) return; const r = E().cutTimeline(P, on().map(f => ({a: f.a, b: f.b})), {how, track: track().id, nid: C.nid, layoutV1: C.layoutV1, isImg: c => P.sources[c.s]?.kind === 'image'});
            close(); if (!r.n) return toast(T('Rien n’a été coupé : ces blancs sont dans des fondus enchaînés.'), 'error'); await C.touch(1); C.undoable(T('🤫 {n} blancs retirés ({s} s de moins)', {n: r.n, s: fmtN(r.sec)}));
        });
        hows(); look();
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
            $('[data-mtpe-list]').innerHTML = cuts.map(k => { const ti = times.indexOf(k.t); return `<li><span class="mtp-thumb-box" data-mtpe-th="${ti}"></span><b>${fmtT(k.t - Number(c.from))}</b><span class="mtp-pc">${esc(T('écart {p} %', {p: Math.round(k.d * 100)}))}</span></li>`; }).join('') || (times.length ? `<li>${window.LCNDA_APP.empty(T('Aucun changement de plan au-dessus du seuil.'))}</li>` : '');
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

    /* ═════════ 23 🎞️ restauration des films de famille ═════════
     *  Images lues une à une → Worker (dix images en mémoire) → JPEG rangés par tranches dans IndexedDB → décodées autour de la tête de lecture. */
    const RS = {side: 1920, show: 120 * 1048576, bpp: 0.25}; // plus grand côté · mémoire des images décodées · octets par point (avant d'avoir mesuré)
    const rcache = new Map(); // clé → {key, W, H, size, fps, N, done: Set des tranches prêtes, parts, bm, wait, bytes, imgs, dust}
    const sampleFps = c => clamp(Number(c.restore?.sfps) || 15, 8, 25), sideOf = c => Number(c.restore?.side) || RS.side;
    const rkey = (P, c) => { const r = E().restoreClean(c.restore) || {}; return JSON.stringify([P.sources[c.s]?.src, r.dust, r.stab, r.scratch, sampleFps(c), sideOf(c)]); };
    const fmtO = b => (b >= 1073741824 ? T('{n} Go', {n: fmtN(Math.round(b / 107374182.4) / 10)}) : T('{n} Mo', {n: Math.max(1, Math.round(b / 1048576))}));
    /* ── le rangement sur le disque : « tranches » [clé, n° de tranche] → {blob, off} ; « films » clé → l'état ── */
    let dbP = null, diskUsed = null;
    const rdb = () => (dbP ||= new Promise((res, rej) => { const q = indexedDB.open('lcnda-montage-restauration', 1); q.onupgradeneeded = () => { q.result.createObjectStore('films', {keyPath: 'key'}); q.result.createObjectStore('tranches'); }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }).catch(() => null));
    const tx = async (stores, mode, fn) => { const db = await rdb(); if (!db) return null; return new Promise((res, rej) => { const t = db.transaction(stores, mode), r = fn(...stores.map(s => t.objectStore(s))); t.oncomplete = () => res(r?.result); t.onerror = t.onabort = () => rej(t.error || new Error('abort')); }); };
    const films = async () => (await tx(['films'], 'readonly', f => f.getAll()).catch(() => null)) || [];
    const used = async () => { diskUsed = (await films()).reduce((n, f) => n + (f.bytes || 0), 0); return diskUsed; };
    const dropFilm = async key => { const e = rcache.get(key); e?.bm.forEach(b => b.close?.()); rcache.delete(key); asked.delete(key); await tx(['films', 'tranches'], 'readwrite', (f, t) => { f.delete(key); t.delete(IDBKeyRange.bound([key], [key, []])); }).catch(() => {}); };
    const entry = m => ({...m, done: new Set(m.done || []), parts: new Map(), bm: new Map(), wait: new Map()});
    /** l'état gardé d'un film restauré, relu une fois du disque */
    const asked = new Map();
    function peek(key) { if (rcache.has(key)) return Promise.resolve(rcache.get(key)); if (!asked.has(key)) asked.set(key, tx(['films'], 'readonly', f => f.get(key)).catch(() => null).then(m => { if (m?.done?.length && !rcache.has(key)) rcache.set(key, entry(m)); return rcache.get(key) || null; })); return asked.get(key); }
    /** une image prête à dessiner (décodée une fois) ; celles qui suivent se préparent, les plus anciennes s'en vont */
    const idxAt = (e, local) => clamp(Math.floor(local * e.fps + 1e-6), 0, e.N - 1), room = e => clamp(Math.floor(RS.show / (e.W * e.H * 4)), 8, 90);
    function decode(e, i) {
        if (e.bm.has(i)) { const b = e.bm.get(i); e.bm.delete(i); e.bm.set(i, b); return Promise.resolve(b); } if (e.wait.has(i)) return e.wait.get(i);
        const s = Math.floor(i / e.size); if (i < 0 || i >= e.N || !e.done.has(s)) return Promise.resolve(null);
        const p = (async () => {
            let part = e.parts.get(s); if (!part) { part = await tx(['tranches'], 'readonly', t => t.get([e.key, s])); if (!part) { e.done.delete(s); return null; } e.parts.set(s, part); if (e.parts.size > 12 && !e.mem) e.parts.delete(e.parts.keys().next().value); }
            const k = i - s * e.size, b = await createImageBitmap(part.blob.slice(part.off[k], part.off[k + 1], 'image/jpeg')); e.bm.set(i, b); while (e.bm.size > room(e)) { const [k0, b0] = e.bm.entries().next().value; b0.close?.(); e.bm.delete(k0); } return b;
        })().catch(() => null).finally(() => e.wait.delete(i));
        e.wait.set(i, p); return p;
    }
    const ahead = (e, i, dir) => { const n = Math.floor(room(e) / 2); if (e.wait.size < n) for (let k = 1; k <= n; k++) if (!e.bm.has(i + k * dir)) decode(e, i + k * dir); };
    function restoredFrame(P, c, local) {
        const key = rkey(P, c), e = rcache.get(key); if (!e) { peek(key); return null; }
        const i = idxAt(e, local), dir = c.rev ? -1 : 1; if (!e.done.has(Math.floor(i / e.size))) return null; decode(e, i); ahead(e, i, dir);
        for (let k = 0; k < 6; k++) { const b = e.bm.get(i - k * dir) || e.bm.get(i + k * dir); if (b) return b; } return null;
    }
    /** avant de montrer (ou d'exporter) le moment t : les images restaurées de cet instant sont décodées (heritage-studio-av.js l'attend) */
    async function restoreReady(P, t) {
        const A2 = ext.montageAV; if (!A2 || ![...P.v1, ...P.v2].some(c => c.restore?.on)) return;
        const on = [...A2.layoutV1(P).map(x => [x.c, x.at, x.end]), ...P.v2.map(c => [c, c.at, c.at + A2.clen(c)])].filter(([c, a, z]) => c.restore?.on && t >= a - 1e-6 && t <= z);
        await Promise.all(on.map(async ([c, a]) => { const e = await peek(rkey(P, c)); if (!e) return; const local = ext.montageV3a ? ext.montageV3a.local(c, t - a) : Number(c.from) + (t - a) * spd(c); await decode(e, idxAt(e, local)); }));
    }
    const planOf = (c, vw, vh, dur) => E().restorePlan(Number(c.from), Math.min(Number(c.to), dur || Infinity), sampleFps(c), vw, vh, {maxSide: sideOf(c), dur});
    /** ce qui est prêt pour ce morceau : 0 … 1 */
    function readyPart(P, c) { const e = rcache.get(rkey(P, c)); if (!e) return 0; const a = Math.floor(idxAt(e, Number(c.from)) / e.size), z = Math.floor(idxAt(e, Math.max(Number(c.from), Number(c.to) - 1e-4)) / e.size); let n = 0; for (let s = a; s <= z; s++) if (e.done.has(s)) n++; return n / (z - a + 1); }
    let job = null; // {cancel()}
    /** prépare la restauration d'un morceau, tranche après tranche : chaque tranche finie est gardée ; arrêtée, elle reprend où elle en était. onStep(part, secondes restantes) */
    async function prepare(P, c, onStep) {
        const key = rkey(P, c), so = P.sources[c.s]; await peek(key); const v = await openVideo(so.src); let worker = null, stopped = false, fail = null; const me = job = {key, p: 0, cancel: () => { stopped = true; worker?.terminate(); fail?.(new Error('cancel')); }};
        try {
            const pl = planOf(c, v.videoWidth, v.videoHeight, v.duration); let e = rcache.get(key); if (e && (e.W !== pl.W || e.H !== pl.H || e.size !== pl.size || e.N !== pl.N)) { await dropFilm(key); e = null; }
            if (!e) e = entry({key, W: pl.W, H: pl.H, size: pl.size, fps: pl.fps, N: pl.N, bytes: 0, imgs: 0, dust: 0}); const runs = E().restoreRuns(pl, e.done), total = runs.reduce((n, r) => n + r.tail - r.warm, 0); if (!runs.length) return e;
            const need = () => runs.reduce((n, r) => n + r.b - r.a, 0) * (e.imgs ? e.bytes / e.imgs : pl.W * pl.H * RS.bpp), free = async () => { const q = await navigator.storage?.estimate?.().catch(() => null); return q?.quota ? q.quota - (q.usage || 0) : Infinity; };
            if (await free() < need()) for (const f of (await films()).filter(f => f.key !== key && ![...P.v1, ...P.v2].some(x => x.restore?.on && rkey(P, x) === f.key)).sort((x, y) => (x.at || 0) - (y.at || 0))) { await dropFilm(f.key); if (await free() >= need()) break; } // les restaurations les plus anciennes laissent la place
            const left = await free(); if (left < need()) throw new Error(T('Pas assez de place sur le disque : il faut environ {a}, il reste {b}. Choisis une image plus petite dans les réglages avancés.', {a: fmtO(need()), b: fmtO(left)}));
            const cv = document.createElement('canvas'); cv.width = pl.W; cv.height = pl.H; const g = cv.getContext('2d', {willReadFrequently: true}), t0 = performance.now(); let read = 0;
            const store = async (s, blobs) => {
                const off = [0]; blobs.forEach(b => off.push(off.at(-1) + b.size)); const blob = new Blob(blobs, {type: 'application/octet-stream'}), part = {blob, off}; e.bytes += blob.size; e.imgs += blobs.length; e.done.add(s); const {parts, bm, wait, ...m} = e;
                try { if (await tx(['films', 'tranches'], 'readwrite', (f, t) => { t.put(part, [key, s]); f.put({...m, done: [...e.done], at: Date.now()}); return {result: true}; }) === null) { e.mem = true; e.parts.set(s, part); } } // sans rangement sur le disque (navigation privée) : gardé le temps de la séance
                catch (_) { e.done.delete(s); e.bytes -= blob.size; e.imgs -= blobs.length; throw new Error(T('Le disque est plein : ce qui est fait est gardé. Libère de la place, puis reprends.')); }
                rcache.set(key, e); // déjà montré dans l'aperçu
            };
            for (const r of runs) {
                worker = new Worker(new URL('assets/js/montage-pro-restore-worker.js?v=2', location.href).href); let flight = 0, wake = null, i = r.warm, err = null, buf = [], saving = Promise.resolve();
                fail = x => { err = err || x; wake?.(); }; worker.onerror = ev => fail(new Error(ev.message || T('La restauration n’a pas pu se faire.')));
                worker.onmessage = ev => { const m = ev.data || {}; if (m.error) return fail(new Error(m.error));
                    saving = saving.then(async () => { for (const o of m.out) { const k = i++; if (k < r.a || k >= r.b) continue; e.dust += o.dust || 0; let b = o.blob; if (!b) { g.putImageData(new ImageData(new Uint8ClampedArray(o.buf), pl.W, pl.H), 0, 0); b = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.92)); } buf.push(b); if (buf.length === pl.size || k === r.b - 1) { const l = buf; buf = []; await store(Math.floor(k / pl.size), l); } } }).then(() => { flight--; wake?.(); }, fail); };
                const room2 = async n => { while (flight > n && !err) await new Promise(res => { wake = res; }); wake = null; if (err) throw err; if (stopped) throw new Error('cancel'); };
                worker.postMessage({W: pl.W, H: pl.H, opt: E().restoreClean(c.restore)});
                for (let k = r.warm; k < r.tail; k++) { await room2(2); await seekV(v, Math.min(pl.time(k), Math.max(0, v.duration - 0.01))); g.drawImage(v, 0, 0, pl.W, pl.H); const d = g.getImageData(0, 0, pl.W, pl.H).data.buffer; flight++; worker.postMessage({frame: d}, [d]); read++; const p = me.p = read / total; onStep?.(p, (performance.now() - t0) / 1000 * (1 - p) / p); }
                if (r.tail >= pl.N) { flight++; worker.postMessage({end: true}); } await room2(0); worker.terminate(); worker = null;
            }
            used(); return e;
        } finally { if (job === me) job = null; try { worker?.terminate(); v.removeAttribute('src'); v.load(); } catch (_) {} }
    }
    /** avant l'export : les morceaux à restaurer qui ne sont pas encore prêts le deviennent */
    async function readyRestore(P) {
        const list = [...P.v1, ...P.v2].filter(c => c.restore?.on && P.sources[c.s]?.kind === 'video'); await Promise.all(list.map(c => peek(rkey(P, c)))); const todo = list.filter(c => readyPart(P, c) < 1); let last = 0;
        for (const [i, c] of todo.entries()) { try { await prepare(P, c, p => { if (p >= 1 || Date.now() - last > 4000) { last = Date.now(); toast(T('🎞️ Restauration {i}/{n} : {p} %', {i: i + 1, n: todo.length, p: Math.round(p * 100)})); } }); } catch (err) { toast(T('🎞️ Un morceau est exporté sans sa restauration : {m}', {m: err.message === 'cancel' ? T('Restauration arrêtée.') : err.message || String(err)}), 'error'); } }
    }
    function restoreHtml(c, P, h) {
        const r = E().restoreClean(c.restore), on = !!r?.on, so = P.sources[c.s] || {}, key = r && rkey(P, c), busy = !!job, part = r ? readyPart(P, c) : 0, prep = part >= 1, pl = r && so.w && so.h ? planOf(c, so.w, so.h, Number(so.dur) || undefined) : null;
        if (key && !rcache.has(key) && !asked.has(key)) peek(key).then(e => { if (e) ext.montagePro?.repane?.(); }); // déjà calculé une autre fois : retrouvé sur le disque
        if (diskUsed === null) { diskUsed = 0; used(); }
        return h.sec('restore', '🎞️ Restaurer un film de famille', `<p class="mtp-note">${esc(T('Pour les films 8 mm et Super 8 numérisés : poussières, rayures, image qui sautille, et la bonne vitesse.'))}</p>
            ${h.tog('restore.on', 'Restauration allumée', on)}
            ${r ? `${h.rangeF('restore.dust', 'Poussières : force', 0, 1, 0.05, r.dust)}${h.tog('restore.stab', 'Calmer l’image qui sautille', r.stab)}${h.tog('restore.scratch', 'Effacer les rayures verticales', r.scratch)}
            <b>${esc(T('Vitesse du film'))}</b>${h.radios('restore.film', [['', 'Comme le fichier', 'rien ne change', ''], ...E().CADENCES.map(([f, l]) => [String(f), l, f < 24 ? 'les gens ne marchent plus trop vite' : '', ''])], r.film || '')}
            ${h.adv(`${h.rangeF('restore.file', 'Images par seconde du fichier numérisé', 8, 60, 1, r.file || 25)}${h.radios('restore.sfps', [['10', 'Calcul : 10 images/s', 'rapide, peu de mémoire', 'moins fluide'], ['15', 'Calcul : 15 images/s', '', ''], ['25', 'Calcul : 25 images/s', 'fluide', 'plus long, plus de mémoire']], String(sampleFps(c)))}<b>${esc(T('Taille des images calculées'))}</b>${h.radios('restore.side', [['1920', 'Celle du film, jusqu’à 1 920 points', 'toute la finesse', 'plus long, plus de place'], ['1280', 'Jusqu’à 1 280 points', '', ''], ['640', 'Jusqu’à 640 points', 'le plus rapide', 'moins net']], String(sideOf(c)))}
                <div class="mtp-row"><button type="button" class="button small secondary" data-mtp-do="restorefree">🗑 ${esc(T('Libérer la place des restaurations'))}${diskUsed ? ` (${esc(fmtO(diskUsed))})` : ''}</button></div>`)}
            ${pl ? `<p class="mtp-note">${esc(T('Tout le morceau est traité, par tranches : {n} images de {w} × {h} points, environ {m} sur le disque. Seule limite : la place libre.', {n: pl.n.toLocaleString(), w: pl.W, h: pl.H, m: fmtO(pl.n * pl.W * pl.H * RS.bpp)}))}${pl.reduced && sideOf(c) === RS.side ? ` ⚠️ ${esc(T('Ta vidéo fait {a} points de grand côté : les images restaurées en font {b}, le maximum de ce calcul.', {a: Math.max(so.w, so.h), b: RS.side}))}` : ''}</p>` : ''}
            <div class="mtp-row"><button type="button" class="button small secondary" data-mtp-do="restoreprep" ${busy ? 'disabled' : ''}>${prep ? '✓ ' + esc(T('Prêt — refaire')) : part > 0 ? '🎞️ ' + esc(T('Reprendre ({p} % déjà fait)', {p: Math.floor(part * 100)})) : '🎞️ ' + esc(T('Préparer la restauration'))}</button><button type="button" class="button small secondary" data-mtp-do="restorestop" ${busy ? '' : 'hidden'}>⛔ ${esc(T('Arrêter'))}</button><progress max="1" value="${busy ? job.p : 0}" ${busy ? '' : 'hidden'} data-mtpe-rprog></progress><span class="mtp-note" data-mtpe-rleft role="status"></span></div>
            <p class="mtp-note">${esc(T('Le calcul se fait sur cet ordinateur, et l’aperçu montre au fur et à mesure ce qui est prêt. Un long film demande du temps : arrête quand tu veux, ce qui est fait est gardé et la suite reprend là.'))}</p>` : ''}`, on);
    }
    function restoreField(c, k, v) {
        const r = {...(E().restoreClean(c.restore) || {on: true})};
        if (k === 'restore.on') { if (!v && !c.restore) return false; r.on = !!v; }
        else if (k === 'restore.dust') r.dust = Number(v);
        else if (k === 'restore.stab' || k === 'restore.scratch') r[k.slice(8)] = !!v;
        else if (k === 'restore.film') { if (v) { r.film = Number(v); r.file = r.file || 25; c.speed = E().conformSpeed(r.film, r.file); } else { delete r.film; delete r.file; delete c.speed; } }
        else if (k === 'restore.file') { r.file = Number(v); if (r.film) c.speed = E().conformSpeed(r.film, r.file); }
        else if (k === 'restore.sfps') r.sfps = Number(v);
        else if (k === 'restore.side') r.side = Number(v);
        else return false;
        c.restore = E().restoreClean(r); return true;
    }
    async function restoreDo(c, k, b, C) {
        if (k === 'restorestop') { job?.cancel(); return; } if (kiosk()) return;
        if (k === 'restorefree') { if (job) return; for (const f of await films()) await dropFilm(f.key); [...rcache.keys()].forEach(q => rcache.delete(q)); asked.clear(); await used(); await C.touch(0, true); return toast(T('Place libérée. Une restauration se refait quand tu veux.')); }
        if (k !== 'restoreprep' || job) return; const P = C.P; if (P.sources[c.s]?.kind !== 'video') return;
        const each = (sel, fn) => document.querySelectorAll(sel).forEach(fn); // le panneau peut être redessiné pendant le calcul
        await peek(rkey(P, c)); if (readyPart(P, c) >= 1) await dropFilm(rkey(P, c)); b.disabled = true; each('[data-mtpe-rprog], [data-mtp-do="restorestop"]', x => { x.hidden = false; }); let last = 0;
        try { const e = await prepare(P, c, (p, s) => { each('[data-mtpe-rprog]', x => { x.value = p; }); if (Date.now() - last > 1000) { last = Date.now(); each('[data-mtpe-rleft]', x => { x.textContent = `${Math.floor(p * 100)} % · ${s < 90 ? T('encore {n} s environ', {n: Math.round(s)}) : T('encore {n} min environ', {n: Math.round(s / 60)})}`; }); } }); toast(T('🎞️ Restauration prête : {n} poussières réparées.', {n: Math.round(e.dust || 0).toLocaleString()})); }
        catch (err) { toast(err.message === 'cancel' ? T('Restauration arrêtée : ce qui est fait est gardé.') : (err.message || String(err)), err.message === 'cancel' ? '' : 'error'); }
        finally { C.touch(1, true); }
    }

    ext.montageProEdit = {
        cmd: (k, C) => (k === 'silences' ? silences(C) : k === 'text' ? textEdit(C) : k === 'scenes' ? scenes(C) : null),
        restoredFrame: (P, c, local) => (c.restore?.on ? restoredFrame(P, c, local) : null), readyRestore, restoreReady, restoreHtml, restoreField, restoreDo,
        _rcache: rcache, // (essais)
    };
})(typeof window !== 'undefined' ? window : globalThis);
