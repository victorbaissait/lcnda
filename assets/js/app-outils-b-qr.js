/* LCNDA — 🧰 Petits outils, lot B : ▦ QR code et 📷 Lire un QR / code-barres (maquette docs/design/petits-outils.html, partie 4).
 *  ▦ Créer : n'importe quel texte ou lien, jusqu'à la version 40 (≈ 2 900 caractères simples en correction L) : l'encodeur de l'app,
 *    heritage-qr.js (ext.qr), étendu pour l'occasion (versions 1 à 40, niveaux L / M / Q / H) ; chaque niveau a sa ligne ✓ · ✗.
 *    ⤓ PNG / SVG par la fenêtre d'export commune (UI.openExportDialog), 🖨 par UI.printDocument, taille, couleurs (UI.colorField)
 *    avec l'avertissement de contraste (un lecteur a besoin d'un code foncé sur fond clair), 📐 atelier de mise en page.
 *  📷 Lire : caméra (getUserMedia) ou photo. Le lecteur du navigateur (BarcodeDetector) s'il existe (QR et codes-barres) ; sinon
 *    jsQR (assets/vendor/jsqr, Apache-2.0, chargé à la demande) pour les QR seulement, et c'est dit clairement pour les codes-barres.
 *    Résultats : ⧉ copier, ↗ ouvrir le lien (bouton explicite, adresses http / https seulement), 📝 garder en note.
 *    La caméra n'est jamais enregistrée ; rien n'est envoyé ; elle s'éteint à la fermeture de la fenêtre.
 *    openLireQr({onText, useLabel}) : un autre écran demande le texte lu (ex. 🛠 Atelier de niveaux) : chaque résultat a alors
 *    un bouton « ✓ Utiliser » qui le lui rend et ferme la fenêtre.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const B = () => ext.outilsB;

    /* ═════ ▦ Créer un QR code ═════ */
    const LEVELS = [['L', 'L · 7 %', 'Le plus de texte dans le plus petit code', 'un code abîmé ou sali se lit mal'],
        ['M', 'M · 15 %', 'Le bon équilibre, pour presque tout', 'un peu moins de texte qu’en L'],
        ['Q', 'Q · 25 %', 'Résiste aux taches et à l’usure (plaque, étiquette dehors)', 'code plus grand pour le même texte'],
        ['H', 'H · 30 %', 'Se lit même abîmé ou avec un petit dessin par-dessus', 'le moins de texte, le code le plus dense']];
    const SIZES = [['512', '512 px'], ['1024', '1024 px'], ['2048', '2048 px']];
    function pngOf(text, {ecc, dark, light, quiet, px}) {
        const q = ext.qr.encode(text, {ecc, maxVersion: 40}), N = q.size + quiet * 2, sc = Math.max(1, Math.floor(px / N)), cv = document.createElement('canvas'); cv.width = cv.height = N * sc;
        const cx = cv.getContext('2d'); cx.fillStyle = light; cx.fillRect(0, 0, cv.width, cv.height); cx.fillStyle = dark;
        q.modules.forEach((row, y) => row.forEach((on, x) => { if (on) cx.fillRect((x + quiet) * sc, (y + quiet) * sc, sc, sc); }));
        return cv;
    }
    function openQr({text = ''} = {}) {
        const {T, esc, pc, adv, seg, segVal, bindSegs, dialog, pref, setPref, download, safeName, contrast, toLayout, layoutBtn, toast, UI} = B();
        if (!ext.qr?.svg) { toast(T('Le générateur de QR code n’est pas chargé.'), 'error'); return; }
        const p = pref('qr', {ecc: 'M', px: '1024', dark: '#000000', light: '#ffffff', quiet: 4});
        const body = `<p class="ob-sub">${esc(T('Un texte, un lien, une adresse, une cote d’archives… → un QR code à imprimer ou à poser sur une image. Tout se fait sur cet ordinateur.'))}</p>
            <div class="ob-grid2"><div>
                <label class="ob-lab" for="ob-qrt">${esc(T('Texte ou lien'))}</label><textarea id="ob-qrt" data-ob-qrt maxlength="4000" placeholder="https://…">${esc(text)}</textarea><span class="ob-count" data-ob-count aria-live="polite"></span>
                <p class="ob-lab">${esc(T('Résistance aux taches (correction d’erreurs)'))}</p>${seg('ecc', LEVELS.map(([v, l]) => [v, l]), p.ecc, 'Résistance aux taches (correction d’erreurs)')}<div data-ob-eccpc></div>
                <p class="ob-lab">${esc(T('Taille de l’image PNG'))}</p>${seg('px', SIZES, p.px, 'Taille de l’image PNG')}${pc('2048 px : net même imprimé en grand', 'fichier plus lourd')}
                <div class="ob-row" data-ob-colors><span class="ob-lab">${esc(T('Code'))}</span><span data-ob-c="dark"></span><span class="ob-lab">${esc(T('Fond'))}</span><span data-ob-c="light"></span></div>
                <div data-ob-contrast aria-live="polite"></div>
                ${adv(`<label class="ob-lab" for="ob-qz">${esc(T('Marge blanche autour (modules)'))}</label><input type="number" id="ob-qz" min="0" max="10" value="${Number(p.quiet) || 4}" data-ob-quiet style="width:5em">${pc('4 modules : ce que demande la norme, tous les lecteurs suivent', 'moins de marge = plus petit, mais certains téléphones ne lisent plus')}<p class="ob-pc" data-ob-ver></p>`)}
            </div><div>
                <div class="ob-qr-prev" data-ob-prev aria-label="${esc(T('Aperçu du QR code'))}" role="img"></div>
                <div class="ob-row"><button type="button" class="button small" data-ob-act="export">⤓ ${esc(T('PNG ou SVG…'))}</button><button type="button" class="button small secondary" data-ob-act="print">🖨 ${esc(T('Imprimer'))}</button>${layoutBtn('data-ob-act="layout"')}</div>
                ${pc('SVG : net à toutes les tailles, idéal pour imprimer', 'certains logiciels de messagerie ne l’affichent pas, prends alors le PNG')}
            </div></div>`;
        dialog({title: `▦ ${T('QR code')}`, body, onOpen: (d, root) => {
            const fields = {}; ['dark', 'light'].forEach(k => { const f = UI().colorField ? UI().colorField({name: 'qr_' + k, value: p[k], compact: true}) : Object.assign(document.createElement('input'), {type: 'color', value: p[k]}); fields[k] = f; root.querySelector(`[data-ob-c="${k}"]`).appendChild(f); (f.input || f).addEventListener('input', paint); (f.input || f).addEventListener('change', () => { setPref('qr', {[k]: val(k)}); paint(); }); });
            const val = k => { const v = String(fields[k].value || '').slice(0, 7); return /^#[0-9a-f]{6}$/i.test(v) ? v : (k === 'dark' ? '#000000' : '#ffffff'); };
            const ta = root.querySelector('[data-ob-qrt]'), opts = () => ({maxVersion: 40, ecc: segVal(root, 'ecc') || 'M', dark: val('dark'), light: val('light'), quiet: Math.max(0, Math.min(10, Number(root.querySelector('[data-ob-quiet]').value) || 0)), px: Number(segVal(root, 'px')) || 1024});
            function paint() {
                const o = opts(), bytes = new TextEncoder().encode(ta.value).length, max = ext.qr.maxBytes(o.ecc, {maxVersion: 40}), lv = LEVELS.find(l => l[0] === o.ecc);
                root.querySelector('[data-ob-eccpc]').innerHTML = pc(lv[2], lv[3]);
                const cnt = root.querySelector('[data-ob-count]'); cnt.textContent = T('{n} / {max} caractères simples (un accent compte pour 2)', {n: bytes, max}); cnt.classList.toggle('is-over', bytes > max);
                const ratio = contrast(o.dark, o.light), warn = root.querySelector('[data-ob-contrast]');
                warn.innerHTML = ratio < 4 ? `<p class="ob-warn">⚠️ ${esc(T('Pas assez de contraste entre le code et le fond : beaucoup de téléphones ne le liront pas. Prends un code foncé sur un fond clair.'))}</p>` : contrast(o.dark, '#000000') > contrast(o.light, '#000000') ? `<p class="ob-warn">⚠️ ${esc(T('Code plus clair que le fond : certains lecteurs ne savent pas lire un QR code inversé.'))}</p>` : '';
                const prev = root.querySelector('[data-ob-prev]');
                if (!ta.value) { prev.innerHTML = `<span class="ob-pc">${esc(T('Écris un texte ou colle un lien.'))}</span>`; root.querySelector('[data-ob-ver]').textContent = ''; return; }
                try { const s = ext.qr.svg(ta.value, o); prev.innerHTML = s.svg; root.querySelector('[data-ob-ver]').textContent = T('Version {v} : {n} × {n} modules.', {v: s.version, n: s.size}); }
                catch (e) { prev.innerHTML = `<p class="ob-err">${esc(T('Trop long pour un QR code à ce niveau : {max} caractères simples au plus. Raccourcis le texte ou choisis L.', {max}))}</p>`; }
            }
            bindSegs(root, (n, v) => { setPref('qr', {[n]: v}); paint(); });
            ta.addEventListener('input', paint); root.querySelector('[data-ob-quiet]').addEventListener('input', () => { setPref('qr', {quiet: opts().quiet}); paint(); });
            root.addEventListener('click', async e => {
                const a = e.target.closest('[data-ob-act]')?.dataset.obAct; if (!a) return;
                const o = opts(); if (!ta.value) return toast(T('Écris un texte ou colle un lien.'), 'error');
                let s; try { s = ext.qr.svg(ta.value, o); } catch (err) { return toast(err.message, 'error'); }
                const name = safeName(`qr-${ta.value.replace(/^https?:\/\//, '').slice(0, 30)}`);
                if (a === 'export') {
                    const go = fmt => (fmt === 'svg' ? download(new Blob([s.svg], {type: 'image/svg+xml'}), `${name}.svg`) : new Promise(res => pngOf(ta.value, o).toBlob(b => { if (b) download(b, `${name}.png`); res(); }, 'image/png')));
                    if (UI().openExportDialog) UI().openExportDialog({title: T('QR code'), defaultName: name, quality: false, formats: [{id: 'png', hint: T('{n} px, pour un message ou une image', {n: o.px}), run: o2 => (o2.filename ? new Promise(res => pngOf(ta.value, o).toBlob(b => { if (b) download(b, o2.filename); res(); }, 'image/png')) : go('png'))},
                        {id: 'svg', hint: T('net à toutes les tailles'), run: o2 => download(new Blob([s.svg], {type: 'image/svg+xml'}), o2.filename || `${name}.svg`)}]});
                    else go('png');
                }
                if (a === 'print') { const doc = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>${esc(T('QR code'))}</title><style>body{font:12pt Georgia,serif;text-align:center;margin:20mm}svg{width:80mm;height:80mm}p{word-break:break-all}</style>${s.svg}<p>${esc(ta.value.slice(0, 300))}</p></html>`;
                    if (UI().printDocument) UI().printDocument(doc, {title: T('QR code')}); }
                if (a === 'layout') toLayout({canvas: pngOf(ta.value, o), title: T('QR code')});
            });
            paint(); setTimeout(() => ta.focus(), 30);
        }});
    }

    /* ═════ 📷 Lire un QR / code-barres ═════ */
    let jsqrP = null;
    const loadJsQR = () => { if (window.jsQR) return Promise.resolve(window.jsQR); if (!jsqrP) { jsqrP = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'assets/vendor/jsqr/jsQR.js?v=1'; s.onload = () => (window.jsQR ? ok(window.jsQR) : ko(new Error('jsQR'))); s.onerror = () => { jsqrP = null; ko(new Error(B().T('Le lecteur de QR code (jsQR) est introuvable.'))); }; document.head.appendChild(s); }); } return jsqrP; };
    let detector = null;
    async function nativeDetector() {
        if (detector !== null) return detector || null;
        try { if ('BarcodeDetector' in window) { const f = await window.BarcodeDetector.getSupportedFormats(); detector = f?.length ? new window.BarcodeDetector({formats: f}) : false; } else detector = false; } catch (_) { detector = false; }
        return detector || null;
    }
    /** lit une image (canvas, bitmap, vidéo) → [{text, format}] */
    async function readCodes(src, w, h) {
        const det = await nativeDetector();
        if (det) { try { const r = await det.detect(src); if (r.length) return r.map(x => ({text: x.rawValue, format: x.format})); } catch (_) {} }
        const jsQR = await loadJsQR(), cv = document.createElement('canvas'), sc = Math.min(1, 1600 / Math.max(w, h)); cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
        const cx = cv.getContext('2d', {willReadFrequently: true}); cx.drawImage(src, 0, 0, cv.width, cv.height);
        const r = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, {inversionAttempts: 'attemptBoth'});
        return r ? [{text: r.data, format: 'qr_code'}] : [];
    }
    ext.outilsB = Object.assign(ext.outilsB || {}, {openQr, readCodes, loadJsQR});
    const FMT = {qr_code: 'QR code', ean_13: 'EAN-13', ean_8: 'EAN-8', upc_a: 'UPC-A', upc_e: 'UPC-E', code_128: 'Code 128', code_39: 'Code 39', code_93: 'Code 93', codabar: 'Codabar', itf: 'ITF', data_matrix: 'Data Matrix', aztec: 'Aztec', pdf417: 'PDF417'};
    async function openLireQr({onText = null, useLabel = ''} = {}) {
        const {T, esc, dialog, copy, saveNote, toast, dropZone, ro} = B();
        const det = await nativeDetector(), camOk = !!navigator.mediaDevices?.getUserMedia;
        const body = `<p class="ob-sub">${esc(T('Une plaque de tombe récente, un cartel de musée, une étiquette d’archives… La caméra n’est jamais enregistrée, rien n’est envoyé.'))}</p>
            ${det ? `<p class="ob-ok">${esc(T('Ce navigateur lit les QR codes et les codes-barres.'))}</p>` : `<p class="ob-warn">${esc(T('Les codes-barres (traits) ne se lisent pas sur cet ordinateur : son navigateur n’a pas de lecteur intégré. Les QR codes, oui.'))}</p>`}
            <div class="ob-row"><button type="button" class="button small" data-ob-act="cam"${camOk ? '' : ' disabled'}>📷 ${esc(T('Allumer la caméra'))}</button><button type="button" class="button small secondary" data-ob-act="stop" hidden>⏹ ${esc(T('Éteindre la caméra'))}</button></div>
            ${camOk ? '' : `<p class="ob-pc">${esc(T('Pas de caméra disponible ici : prends une photo du code avec le téléphone et choisis-la.'))}</p>`}
            <div class="ob-cam" data-ob-cam hidden><video playsinline muted aria-label="${esc(T('Image de la caméra'))}"></video></div>
            <div data-ob-drop></div>
            <ul class="ob-results" data-ob-res aria-live="polite"></ul>`;
        dialog({title: `📷 ${T('Lire un QR / code-barres')}`, body, onOpen: (d, root) => {
            let stream = null, loop = 0; const seen = new Set();
            const stop = () => { clearTimeout(loop); loop = 0; stream?.getTracks().forEach(t => t.stop()); stream = null; root.querySelector('[data-ob-cam]').hidden = true; root.querySelector('[data-ob-act="stop"]').hidden = true; root.querySelector('[data-ob-act="cam"]').hidden = false; };
            d.addEventListener('close', stop);
            const show = list => {
                const ul = root.querySelector('[data-ob-res]');
                list.forEach(r => { if (seen.has(r.text)) return; seen.add(r.text);
                    const link = /^https?:\/\/[^\s]+$/i.test(r.text.trim()) ? r.text.trim() : '', host = link ? (() => { try { return new URL(link).hostname; } catch (_) { return ''; } })() : '';
                    const li = document.createElement('li'); li.innerHTML = `<div class="ob-pc">${esc(FMT[r.format] || r.format)}</div><div class="ob-val">${esc(r.text)}</div><div class="ob-row">
                        ${typeof onText === 'function' ? `<button type="button" class="button small" data-r="use">✓ ${esc(useLabel || T('Utiliser'))}</button>` : ''}<button type="button" class="button small secondary" data-r="copy">⧉ ${esc(T('Copier'))}</button>${link && host ? `<button type="button" class="button small secondary" data-r="open" title="${esc(link)}">↗ ${esc(T('Ouvrir le lien ({site})', {site: host}))}</button>` : ''}${ro() ? '' : `<button type="button" class="button small secondary" data-r="note">📝 ${esc(T('Garder en note'))}</button>`}</div>`;
                    li.addEventListener('click', e => { const a = e.target.closest('[data-r]')?.dataset.r; if (a === 'use') { stop(); d.close?.(); onText(r.text); return; } if (a === 'copy') copy(r.text); if (a === 'open') window.open(link, '_blank', 'noopener,noreferrer'); if (a === 'note') saveNote({title: T('{f} lu', {f: FMT[r.format] || 'Code'}), body: r.text}); });
                    ul.prepend(li); });
            };
            root.querySelector('[data-ob-drop]').appendChild(dropZone({accept: 'image/*', text: T('🖼 Ou glisse ici une photo du code, ou choisis-la'), onFiles: async ([f]) => {
                try { const bmp = await createImageBitmap(f), r = await readCodes(bmp, bmp.width, bmp.height); if (!r.length) toast(T('Aucun code trouvé sur cette photo. Essaie plus près, bien à plat, sans reflet.'), 'error'); show(r); }
                catch (e) { toast(e.message || T('Cette image ne s’ouvre pas dans ce navigateur.'), 'error'); } }}));
            root.addEventListener('click', async e => {
                const a = e.target.closest('[data-ob-act]')?.dataset.obAct; if (!a) return;
                if (a === 'stop') return stop();
                try { stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false}); }
                catch (err) { return toast(T('La caméra n’a pas pu s’allumer : {e}', {e: err.message || err.name}), 'error'); }
                if (!d.open) return stop();
                const v = root.querySelector('video'); v.srcObject = stream; await v.play().catch(() => {});
                root.querySelector('[data-ob-cam]').hidden = false; root.querySelector('[data-ob-act="stop"]').hidden = false; root.querySelector('[data-ob-act="cam"]').hidden = true;
                const step = async () => { if (!stream) return; if (v.videoWidth) { try { show(await readCodes(v, v.videoWidth, v.videoHeight)); } catch (_) {} } loop = setTimeout(step, 250); };
                step();
            });
        }});
    }
    ext.outilsB.openLireQr = openLireQr;
})();
