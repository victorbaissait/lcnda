/* LCNDA — 🧰 Petits outils, lot B : 🎙 Transcrire un enregistrement, sans Internet (maquette docs/design/petits-outils.html, partie 4).
 *  whisper.cpp compilé en WebAssembly (assets/vendor/whisper : @fugood/node-whisper-wasm 1.1.3, MIT ; version « un seul fil »,
 *  qui marche sans en-têtes spéciaux), chargé seulement ici, dans un travailleur (la page reste fluide).
 *  Le modèle (fichier ggml de Whisper, MIT) n'est PAS livré : on voit sa taille et sa source, il n'est téléchargé qu'après un clic
 *  (adresse officielle : huggingface.co/ggerganov/whisper.cpp), ou on choisit un fichier de modèle déjà sur l'ordinateur ; il est
 *  gardé sur CET ordinateur (Cache du navigateur « lcnda-whisper-ici » ; la liste : localStorage genealogie-transcrire-ici).
 *  Puis : un son ou une vidéo (de l'ordinateur ou de mes médias) → lu en 16 kHz mono sur l'ordinateur → texte avec l'heure de
 *  chaque passage, modifiable ; ⧉ copier, ⤓ .txt / .srt, 📝 garder en note, et pour un son de mes médias : « 🎧 Ranger avec le son »
 *  (la transcription du 🎧 Studio son : save_audio_transcript, une ligne par passage avec son heure).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const B = () => ext.outilsB;
    const HOST = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/';
    const MODELS = [
        {file: 'ggml-tiny-q5_1.bin', mb: 31, name: 'Très petit, compressé', pro: 'Le plus léger et le plus rapide', con: 'fait plus de fautes, surtout sur les noms'},
        {file: 'ggml-tiny.bin', mb: 75, name: 'Très petit', pro: 'Rapide sur tous les ordinateurs, bon pour essayer', con: 'des fautes sur les noms propres et les accents'},
        {file: 'ggml-base-q5_1.bin', mb: 57, name: 'Moyen, compressé', pro: 'Bien plus juste que « très petit », pour à peine plus lourd', con: 'deux à trois fois plus lent'},
        {file: 'ggml-base.bin', mb: 142, name: 'Moyen', pro: 'Le meilleur équilibre pour une interview', con: 'plus lourd à télécharger'},
        {file: 'ggml-small-q5_1.bin', mb: 181, name: 'Grand, compressé', pro: 'Le plus juste, même avec un accent ou du bruit', con: 'lent : compter plusieurs fois la durée du son'},
    ];
    const CACHE = 'lcnda-whisper-ici', META = 'genealogie-transcrire-ici';
    const keyOf = file => new URL(`lcnda-whisper-ici/${encodeURIComponent(file)}`, location.href).href;
    const meta = () => { try { const v = JSON.parse(localStorage.getItem(META) || '{}'); return v && typeof v === 'object' ? {models: Array.isArray(v.models) ? v.models : [], cur: String(v.cur || '')} : {models: [], cur: ''}; } catch (_) { return {models: [], cur: ''}; } };
    const setMeta = m => { try { localStorage.setItem(META, JSON.stringify(m)); } catch (_) {} };
    async function store(file, blob, label) {
        if (!window.caches) throw new Error(B().T('Ce navigateur ne peut pas garder de modèle sur l’ordinateur.'));
        const c = await caches.open(CACHE); await c.put(keyOf(file), new Response(blob, {headers: {'Content-Type': 'application/octet-stream', 'Content-Length': String(blob.size)}}));
        const m = meta(); m.models = [...m.models.filter(x => x.file !== file), {file, label, size: blob.size, at: new Date().toISOString()}]; m.cur = file; setMeta(m);
    }
    async function load(file) { if (!window.caches) return null; const c = await caches.open(CACHE), r = await c.match(keyOf(file)); return r ? r.blob() : null; }
    async function forget(file) { try { const c = await caches.open(CACHE); await c.delete(keyOf(file)); } catch (_) {} const m = meta(); m.models = m.models.filter(x => x.file !== file); if (m.cur === file) m.cur = m.models[0]?.file || ''; setMeta(m); }
    /** un vrai modèle ggml commence par « lmgg » (0x67676d6c en petit-boutiste) ; les GGUF par « GGUF » */
    // un fichier tronqué (moins d'1 Mo ; le plus petit vrai modèle en fait 31) fait tourner whisper.cpp sans fin : refusé ici
    async function looksLikeModel(blob) { if (!blob || blob.size < 1024 * 1024) return false; const h = new Uint8Array(await blob.slice(0, 4).arrayBuffer()); const s = String.fromCharCode(...h); return s === 'lmgg' || s === 'GGUF' || s === 'ggml' || s === 'ggjt'; }

    /* ═════ le moteur (chargé à la demande) ═════ */
    let libP = null;
    function engine() {
        if (ext.outilsB.whisperStub) return Promise.resolve(ext.outilsB.whisperStub); // (essais : un faux moteur, tests/test-outils-b.js)
        if (!libP) { libP = import(new URL('assets/vendor/whisper/index.js?v=1', location.href).href).then(m => { try { m.configureWasm({threads: false, modelCacheName: 'lcnda-whisper-ici-moteur'}); } catch (_) {} return m; }); libP.catch(() => { libP = null; }); }
        return libP;
    }
    /** un son ou une vidéo → Float32Array 16 kHz mono (tout se fait ici) */
    async function pcm16k(blob) {
        const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(); let buf;
        try { buf = await ac.decodeAudioData(await blob.arrayBuffer()); } catch (_) { const m = 'Ce fichier n’a pas de son lisible.'; throw new Error(window.LCNDA_I18N ? window.LCNDA_I18N.t(m) : m); } finally { ac.close?.(); } // le navigateur, lui, ne le dit qu'en anglais
        const len = Math.ceil(buf.duration * 16000), off = new OfflineAudioContext(1, Math.max(1, len), 16000), src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
        const out = await off.startRendering(); return {pcm: out.getChannelData(0), duration: buf.duration};
    }
    const stamp = s => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = Math.floor(s % 60); return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(x).padStart(2, '0')}`; };
    const srtTime = s => { const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), x = Math.floor(ms % 60000 / 1000); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
    /** les passages : t0 / t1 de whisper.cpp sont en centièmes de seconde ; si l'ensemble dépasse nettement la durée, ce sont des millièmes */
    function linesOf(result, duration) {
        const segs = (result?.segments || []).filter(s => String(s.text || '').trim()), maxT = Math.max(0, ...segs.map(s => Number(s.t1) || 0));
        const unit = duration && maxT / 100 > duration * 1.5 ? 1000 : 100;
        return segs.map(s => ({t: Math.round((Number(s.t0) || 0) / unit * 100) / 100, end: Math.round((Number(s.t1) || 0) / unit * 100) / 100, text: String(s.text).trim()}));
    }
    ext.outilsB = Object.assign(ext.outilsB || {}, {whisper: {MODELS, HOST, linesOf, pcm16k, store, load, forget, meta, looksLikeModel}});

    function openTranscrire(pre = null) { // pre : {blob, name, media?} — un son déjà choisi (le carré 🎧 Écouter, app-ecouter.js)
        const {T, esc, pc, adv, dialog, toast, size, ro, copy, saveNote, download, safeName, dropZone, pref, setPref} = B();
        const p = pref('transcrire', {lang: 'fr'});
        const LANGS = [['fr', 'Français'], ['auto', 'Deviner la langue'], ['en', 'English'], ['es', 'Español'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['pl', 'Polski'], ['nl', 'Nederlands'], ['oc', 'Occitan'], ['br', 'Brezhoneg'], ['eu', 'Euskara'], ['ca', 'Català']];
        const body = `<p class="ob-sub">${esc(T('Une interview, un message, un témoignage → du texte avec l’heure de chaque passage. Tout se fait sur cet ordinateur, sans Internet.'))}</p>
            <section class="ob-card"><p class="ob-lab">1 · ${esc(T('Le modèle (le « cerveau » qui écoute)'))}</p>
                <p class="ob-pc">${esc(T('Il n’est pas livré avec l’app. Télécharge-le une seule fois (source : {s}, licence libre MIT), ou choisis un fichier de modèle .bin déjà sur l’ordinateur. Il reste ensuite sur cet ordinateur.', {s: 'huggingface.co/ggerganov/whisper.cpp'}))}</p>
                <ul class="ob-models" data-ob-models></ul>
                <div class="ob-row"><label class="button small secondary">📁 ${esc(T('Choisir un modèle sur l’ordinateur'))}<input type="file" accept=".bin,.gguf" data-ob-pick hidden></label></div>
                <progress class="ob-prog" data-ob-prog max="100" value="0" hidden></progress><p class="ob-pc" data-ob-pstat aria-live="polite"></p></section>
            <section class="ob-card"><p class="ob-lab">2 · ${esc(T('L’enregistrement'))}</p>
                <div data-ob-drop></div>
                <div class="ob-row">${window.LCNDA_PICKER?.openMediaPicker ? `<button type="button" class="button small secondary" data-ob-act="media">🎧 ${esc(T('Un son ou une vidéo de mes médias'))}</button>` : ''}<span class="ob-meta" data-ob-src></span></div>
                <div class="ob-row"><label class="ob-lab" for="ob-tl">${esc(T('Langue parlée'))}</label><select id="ob-tl" data-ob-lang>${LANGS.map(([v, l]) => `<option value="${v}"${v === p.lang ? ' selected' : ''}>${esc(v === 'auto' ? T(l) : l)}</option>`).join('')}</select></div>
                ${pc('Dire la langue : plus juste et plus rapide', '« Deviner » se trompe parfois sur un patois')}
                ${adv(`<label class="checkbox-line"><input type="checkbox" data-ob-short${p.short ? ' checked' : ''}> ${esc(T('Passages courts (une phrase par ligne)'))}</label>${pc('Plus facile à relire et à corriger', 'des phrases coupées au milieu')}`)}
                <div class="ob-row"><button type="button" class="button small" data-ob-act="go" disabled>🎙 ${esc(T('Transcrire'))}</button><button type="button" class="button small secondary" data-ob-act="stop" hidden>⏹ ${esc(T('Arrêter'))}</button></div>
                <progress class="ob-prog" data-ob-tprog max="100" value="0" hidden></progress><p class="ob-pc" data-ob-tstat aria-live="polite"></p></section>
            <section class="ob-card" data-ob-out hidden><p class="ob-lab">3 · ${esc(T('Le texte (modifiable)'))}</p>
                <ol class="ob-lines" data-ob-lines></ol>
                <div class="ob-row"><button type="button" class="button small secondary" data-ob-act="copy">⧉ ${esc(T('Copier'))}</button><button type="button" class="button small secondary" data-ob-act="txt">⤓ .txt</button><button type="button" class="button small secondary" data-ob-act="srt">⤓ .srt</button>
                ${ro() ? '' : `<button type="button" class="button small secondary" data-ob-act="note">📝 ${esc(T('Garder en note'))}</button><button type="button" class="button small" data-ob-act="attach" hidden>🎧 ${esc(T('Ranger avec le son'))}</button>`}</div>
                ${pc('.srt : des sous-titres pour une vidéo', 'les corrections faites ici ne changent pas les heures')}</section>`;
        dialog({title: `🎙 ${T('Transcrire un enregistrement')}`, body, onOpen: (d, root) => {
            let src = pre?.blob || null, media = pre?.media || null, lines = [], running = null, ctx = null, busy = false;
            const $ = s => root.querySelector(s);
            const have = () => meta().models.map(x => x.file);
            const paintModels = () => { const m = meta(), mine = m.models.filter(x => !MODELS.some(y => y.file === x.file));
                $('[data-ob-models]').innerHTML = [...MODELS.map(x => ({...x, here: have().includes(x.file)})), ...mine.map(x => ({file: x.file, name: x.label || x.file, mb: Math.round(x.size / 1048576), here: true, mine: true}))].map(x => `<li class="${m.cur === x.file && x.here ? 'is-on' : ''}" data-file="${esc(x.file)}"><span class="ob-mname">${esc(T(x.name))} · ${esc(T('{n} Mo', {n: x.mb}))}${x.pro ? pc(x.pro, x.con) : ''}</span>
                    ${x.here ? `<span>${m.cur === x.file ? `✓ ${esc(T('choisi'))}` : `<button type="button" class="button small secondary" data-m="use">${esc(T('Prendre celui-ci'))}</button>`}</span><button type="button" class="button small secondary" data-m="del" aria-label="${esc(T('Retirer de cet ordinateur'))}" title="${esc(T('Retirer de cet ordinateur'))}">🗑</button>`
                    : `<button type="button" class="button small" data-m="dl" title="${esc(HOST + x.file)}">⤓ ${esc(T('Télécharger ({n} Mo, depuis {h})', {n: x.mb, h: 'huggingface.co'}))}</button>`}</li>`).join('');
                $('[data-ob-act="go"]').disabled = !(src && m.cur && have().includes(m.cur)) || busy; };
            const stat = (sel, txt, cls = '') => { const el = $(sel); el.textContent = txt; el.className = `ob-pc ${cls}`; };
            root.addEventListener('click', async e => {
                const mb = e.target.closest('[data-m]');
                if (mb) { const file = mb.closest('[data-file]').dataset.file, m = meta();
                    if (mb.dataset.m === 'use') { m.cur = file; setMeta(m); paintModels(); }
                    if (mb.dataset.m === 'del') { await forget(file); paintModels(); toast(T('Modèle retiré de cet ordinateur.'), 'success'); }
                    if (mb.dataset.m === 'dl') await download1(file);
                    return; }
                const a = e.target.closest('[data-ob-act]')?.dataset.obAct; if (!a) return;
                if (a === 'media') { const it = await window.LCNDA_PICKER.openMediaPicker({types: ['audio', 'video']}); if (!it) return;
                    try { const r = await fetch(`media/${encodeURIComponent(it.filename)}`, {credentials: 'same-origin'}); if (!r.ok) throw new Error(T('Le son n’a pas pu être lu.')); src = await r.blob(); media = it; $('[data-ob-src]').textContent = `🎧 ${it.title || it.filename}`; paintModels(); }
                    catch (err) { toast(err.message, 'error'); } return; }
                if (a === 'go') return run();
                if (a === 'stop') { running?.stop?.(); stat('[data-ob-tstat]', T('Arrêt demandé…')); return; }
                const text = lines.map(l => l.text).join('\n');
                if (a === 'copy') copy(lines.map(l => `[${stamp(l.t)}] ${l.text}`).join('\n'), T('la transcription'));
                if (a === 'txt') download(new Blob([lines.map(l => `[${stamp(l.t)}] ${l.text}`).join('\n') + '\n'], {type: 'text/plain;charset=utf-8'}), `${safeName(srcName())}-transcription.txt`);
                if (a === 'srt') download(new Blob([lines.map((l, i) => `${i + 1}\n${srtTime(l.t)} --> ${srtTime(l.end || (lines[i + 1]?.t ?? l.t + 3))}\n${l.text}\n`).join('\n')], {type: 'application/x-subrip;charset=utf-8'}), `${safeName(srcName())}.srt`);
                if (a === 'note') saveNote({title: T('🎙 Transcription : {n}', {n: srcName()}), body: lines.map(l => `[${stamp(l.t)}] ${l.text}`).join('\n') || text});
                if (a === 'attach' && media) { try { const before = await A().api('audio_transcript', {media_id: media.id, filename: media.filename}).catch(() => ({lines: []}));
                    await A().api('save_audio_transcript', {}, {method: 'POST', body: {media_id: media.id, filename: media.filename, lines: lines.map(l => ({t: l.t, who: '', text: l.text}))}});
                    (A().undoToast || toast)(T('Transcription rangée avec « {n} » (🎧 Studio son → Transcription)', {n: srcName()}), {undo: () => A().api('save_audio_transcript', {}, {method: 'POST', body: {media_id: media.id, filename: media.filename, lines: before.lines || []}})}); }
                    catch (err) { toast(err.message, 'error'); } }
            });
            const A = () => window.LCNDA_APP || {};
            const srcName = () => (media?.title || src?.name || T('enregistrement')).replace(/\.[^.]+$/, '');
            async function download1(file) {
                const prog = $('[data-ob-prog]'), x = MODELS.find(m => m.file === file);
                prog.hidden = false; prog.value = 0; stat('[data-ob-pstat]', T('Téléchargement de {f} depuis {h}…', {f: file, h: 'huggingface.co'}));
                try {
                    const r = await fetch(HOST + file, {mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer'});
                    if (!r.ok) throw new Error(`HTTP ${r.status}`);
                    const total = Number(r.headers.get('content-length')) || x.mb * 1048576, rd = r.body.getReader(), parts = []; let got = 0;
                    for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); got += value.length; prog.value = Math.min(100, Math.round(100 * got / total)); }
                    const blob = new Blob(parts); if (!await looksLikeModel(blob)) throw new Error(T('le fichier reçu n’est pas un modèle Whisper'));
                    await store(file, blob, T(x.name)); stat('[data-ob-pstat]', T('✓ Modèle gardé sur cet ordinateur ({s}).', {s: size(blob.size)}), 'ob-ok');
                } catch (err) { stat('[data-ob-pstat]', T('Le téléchargement n’a pas abouti ({e}). Sans Internet, choisis un fichier de modèle déjà sur l’ordinateur.', {e: err.message || err.name}), 'ob-err'); }
                prog.hidden = true; paintModels();
            }
            $('[data-ob-pick]').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
                if (!await looksLikeModel(f)) return stat('[data-ob-pstat]', T('Ce fichier n’est pas un modèle Whisper (ggml) : ils s’appellent par exemple ggml-base.bin.'), 'ob-err');
                try { await store(MODELS.some(m => m.file === f.name) ? f.name : `perso-${f.name}`, f, f.name); stat('[data-ob-pstat]', T('✓ Modèle gardé sur cet ordinateur ({s}).', {s: size(f.size)}), 'ob-ok'); }
                catch (err) { stat('[data-ob-pstat]', err.message, 'ob-err'); } paintModels(); });
            $('[data-ob-drop]').appendChild(dropZone({accept: 'audio/*,video/*', text: T('🎧 Glisse ici un son ou une vidéo, ou choisis-le'), onFiles: ([f]) => { if (!/^(audio|video)\//.test(f.type) && !/\.(mp3|wav|ogg|opus|m4a|flac|webm|mp4|mov|aac)$/i.test(f.name)) return toast(T('Il faut un son ou une vidéo.'), 'error'); src = f; media = null; $('[data-ob-src]').textContent = `🎧 ${f.name} · ${size(f.size)}`; paintModels(); }}));
            $('[data-ob-lang]').addEventListener('change', e => setPref('transcrire', {lang: e.target.value}));
            $('[data-ob-short]')?.addEventListener('change', e => setPref('transcrire', {short: e.target.checked}));
            const paintLines = () => { $('[data-ob-out]').hidden = !lines.length; const at = $('[data-ob-act="attach"]'); if (at) at.hidden = !media;
                $('[data-ob-lines]').innerHTML = lines.map((l, i) => `<li><button type="button" class="button small secondary" data-ob-seek="${i}" title="${esc(T('Heure du passage'))}">${stamp(l.t)}</button><input type="text" value="${esc(l.text)}" data-ob-line="${i}" aria-label="${esc(T('Passage à {t}', {t: stamp(l.t)}))}"></li>`).join(''); };
            $('[data-ob-lines]').addEventListener('input', e => { const i = Number(e.target.dataset.obLine); if (lines[i]) lines[i].text = e.target.value; });
            async function run() {
                const m = meta(); if (busy || !src || !m.cur) return;
                busy = true; paintModels(); const prog = $('[data-ob-tprog]'); prog.hidden = false; prog.value = 0; $('[data-ob-act="stop"]').hidden = false;
                try {
                    stat('[data-ob-tstat]', T('Lecture du son…'));
                    const {pcm, duration} = await pcm16k(src);
                    stat('[data-ob-tstat]', T('Chargement du modèle…'));
                    const blob = await load(m.cur); if (!blob) throw new Error(T('Le modèle n’est plus sur cet ordinateur : télécharge-le ou choisis-le à nouveau.'));
                    const lib = await engine(), url = URL.createObjectURL(blob);
                    try { if (!ctx || ctx._file !== m.cur) { await ctx?.release?.(); ctx = await lib.initWhisper({filePath: url, cacheModel: false, useGpu: false}); ctx._file = m.cur; } } finally { URL.revokeObjectURL(url); }
                    stat('[data-ob-tstat]', T('Transcription en cours… (environ {m} min de son)', {m: Math.max(1, Math.round(duration / 60))}));
                    lines = [];
                    running = ctx.transcribeData(pcm, {language: $('[data-ob-lang]').value, maxLen: $('[data-ob-short]')?.checked ? 60 : 0, tokenTimestamps: true,
                        onProgress: v => { prog.value = Math.max(0, Math.min(100, Number(v) || 0)); },
                        onNewSegments: r => { lines = lines.concat(linesOf({segments: r.segments || []}, duration)); paintLines(); }});
                    const res = await running.promise; running = null;
                    lines = linesOf(res, duration); paintLines();
                    stat('[data-ob-tstat]', res.isAborted ? T('Arrêté : voici ce qui était déjà écrit.') : T('✓ Fini : {n} passages. Relis et corrige si besoin.', {n: lines.length}), res.isAborted ? '' : 'ob-ok');
                } catch (err) { stat('[data-ob-tstat]', T('La transcription n’a pas pu se faire : {e}', {e: err.message || String(err)}), 'ob-err'); }
                busy = false; prog.hidden = true; $('[data-ob-act="stop"]').hidden = true; paintModels();
            }
            d.addEventListener('close', () => { try { running?.stop?.(); } catch (_) {} ctx?.release?.().catch?.(() => {}); });
            if (src) $('[data-ob-src]').textContent = `🎧 ${pre?.name || media?.title || ''}`;
            paintModels();
            ext.sc2Outils?.txMount?.(root, {getSrc: () => src, getMedia: () => media, setLines: l => { lines = l; paintLines(); }, lang: () => $('[data-ob-lang]').value, stat: (t, c) => stat('[data-ob-tstat]', t, c)}); // 🖥 sur mon serveur (heritage-services-cle2-outils.js)
        }});
    }
    ext.outilsB.openTranscrire = openTranscrire;
})();
