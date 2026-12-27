/* LCNDA — 📣 Préparer une annonce (maquette docs/design/recherche-origines.html, partie B) : un bouton de TOUTE enquête (barre du haut,
 * clé « annonce » de heritage-enquete-perso.js, et le bloc « 📣 Mes annonces ») et de l'enquête photo (barre du haut et ⤓ Exporter).
 * Une annonce complète à poster SOI-MÊME sur un forum de généalogie, dans un groupe d'entraide ou en petite annonce :
 *  ✏️ titre, texte court, ce que l'on sait, ce que l'on cherche, photos choisies, comment me répondre (tapé par la personne) — prérempli
 *     depuis l'enquête (question, ce que je sais, pistes jamais cochées d'office, photos ; indices et conclusion pour l'enquête photo) ;
 *  📋 texte simple, Markdown, BBCode (📋 Copier) ; 🖼 image carrée 1 080 px (PNG) ; ✂️ affiche A4 « Avis de recherche » à 8 languettes
 *     (🖨 Imprimer ou PDF) ; 📐 les deux dans l'atelier de mise en page (ext.v2bToLayout.image) ;
 *  🛡 avant tout Copier, Télécharger, Imprimer : le nom d'un vivant (d'après l'arbre), un téléphone, un courriel, une adresse, le
 *     visage d'un enfant ou d'un vivant (floutés d'office sur l'ordinateur, décochable : le même flou que « 🛡 Partager sans risque ») ;
 *     les images sont toujours ré-enregistrées (canvas) : ni EXIF ni GPS ; une fiche confidentielle n'est jamais reprise ;
 *  📌 « Où l'ai-je publiée ? » : à la main (où, date, lien, réponses) ; une réponse → « ➜ En faire une piste » (↶ Annuler).
 * L'app ne publie nulle part et ne se connecte à aucun forum : aucun appel en dehors de l'app. Consultation et appareil invité :
 * rien ne se prépare. Serveur : lib/annonces.php. Essai : tests/test-annonce.js
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const get = (op, q) => A().api('annonce', {op, ...q});
    const post = (op, b = {}) => A().api('annonce_write', {}, {method: 'POST', body: {op, ...b}}).then(r => (r && r.result !== undefined ? r.result : r));
    const STRIPS = 8, CARD = 1080, A4 = [1240, 1754];
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const safeName = s => (A().safeExportFilename ? A().safeExportFilename(s, 'annonce') : fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'annonce');

    /* ═════════ le cœur (sans écran) : formats, repérage ═════════ */
    const RE = {
        phone: /(?<![\d+])(?:(?:\+|00)\d{1,3}[\s.-]?(?:\(0\)[\s.-]?)?\d|0\d)(?:[\s.-]?\d{2}){4}(?!\d)/g,
        email: /(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, // (?<!…) : un seul départ par suite de signes (sinon le temps explose sur un long « ……… »)
        addr: /\b\d{1,4}(?:\s?(?:bis|ter))?,?\s+(?:rue|avenue|av\.|boulevard|bd|chemin|impasse|allée|allee|place|route|quai|cours|lieu-dit|résidence|square)\b[^\n,;]*|\b\d{5}\s+[A-ZÉÈÀÂÎÔÛ][\p{L}' -]{2,}/giu,
    };
    const scan = s => { const out = {}; for (const k of Object.keys(RE)) out[k] = [...new Set(String(s || '').match(RE[k]) || [])].map(x => x.trim()); return out; };
    const on = l => (l || []).filter(x => x && x.on && String(x.t || '').trim()).map(x => String(x.t).trim());
    /** remplace les noms donnés (tous les prénoms ou le premier + nom, dans un sens ou l'autre, avec ou sans accents) */
    function scrubText(s, names, by) {
        const ND = window.LCNDA_NOMS_DATES;
        let t = ND.nameScrubber((names || []).flatMap(n => ND.nameWritings(n, false))).scrub(s, by);
        for (const n of names || []) {
            const a = String(n.first || '').split(/[\s-]+/)[0], b = String(n.last || ''); if (!a || !b) continue;
            const q = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            t = t.replace(new RegExp(`(^|[^\\p{L}])(${q(a)}(?:-\\p{L}+)?\\s+${q(b)}|${q(b)}\\s+${q(a)}(?:-\\p{L}+)?)(?![\\p{L}])`, 'giu'), (m, pre) => pre + by); // un prénom composé (Paul-Henri) ; jamais par-dessus d'autres mots
        }
        return t;
    }
    /** l'annonce telle qu'elle part : les fiches confidentielles remplacées d'office */
    function view(d, conf = []) {
        const by = T('une personne de la famille'), s = x => scrubText(x, conf, by);
        return {title: s(d.title || ''), text: s(d.text || ''), known: on(d.known).map(s), sought: on(d.sought).map(s), reply: s(d.reply || '')};
    }
    const fmt = {
        text(v) { return [v.title, '', v.text, ...(v.known.length ? ['', T('Ce que l’on sait :'), ...v.known.map(x => `- ${x}`)] : []), ...(v.sought.length ? ['', T('Ce que l’on cherche :'), ...v.sought.map(x => `- ${x}`)] : []), ...(v.reply ? ['', T('Merci de me répondre : {r}', {r: v.reply})] : [])].join('\n').replace(/^\n+/, '').trim(); },
        md(v) { return [v.title ? `**${v.title}**` : '', '', v.text, ...(v.known.length ? ['', `**${T('Ce que l’on sait')}**`, ...v.known.map(x => `- ${x}`)] : []), ...(v.sought.length ? ['', `**${T('Ce que l’on cherche')}**`, ...v.sought.map(x => `- ${x}`)] : []), ...(v.reply ? ['', `> ${T('Merci de me répondre : {r}', {r: v.reply})}`] : [])].join('\n').replace(/^\n+/, '').trim(); },
        bb(v) { const list = l => ['[list]', ...l.map(x => `[*]${x}`), '[/list]']; return [v.title ? `[b]${v.title}[/b]` : '', '', v.text, ...(v.known.length ? ['', `[b]${T('Ce que l’on sait')}[/b]`, ...list(v.known)] : []), ...(v.sought.length ? ['', `[b]${T('Ce que l’on cherche')}[/b]`, ...list(v.sought)] : []), ...(v.reply ? ['', `[i]${T('Merci de me répondre : {r}', {r: v.reply})}[/i]`] : [])].join('\n').replace(/^\n+/, '').trim(); },
    };
    const allText = v => [v.title, v.text, ...v.known, ...v.sought].join('\n');

    /* ═════════ l'état de la fenêtre ═════════ */
    let S = null;
    // une photo d’un dossier, d’une fiche ou d’un album confidentiel arrive décochée (lib/annonces.php : ann_reasons)
    const WHY = {dossier: 'Photo décochée au départ : elle vient d’un dossier confidentiel.', fiche: 'Photo décochée au départ : elle vient d’une fiche confidentielle.',
        album: 'Photo décochée au départ : elle vient d’un album confidentiel.', photo: 'Photo décochée au départ : elle est confidentielle.'};
    const photoInfo = id => (S?.photos || []).find(p => Number(p.media_id) === Number(id));
    const chosen = () => (S?.draft.photos || []).filter(p => p.on).map(p => photoInfo(p.media_id)).filter(Boolean);
    const conf = () => (S?.names || []).filter(n => n.confidential);

    /* ═════════ les images : le flou sur l'ordinateur, jamais d'EXIF ═════════ */
    function loadImg(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(T('Image illisible.'))); im.src = src; }); }
    /** le même flou que « 🛡 Partager sans risque » (heritage-enquete-photo.js, composite) : flou puis carrés par-dessus */
    function blurRects(g, img, W, H, rects) {
        const u = Math.max(W, H) / 400;
        rects.forEach(s => { const x = Math.min(s.x, s.x + s.w) * W, y = Math.min(s.y, s.y + s.h) * H, w = Math.abs(s.w) * W, h = Math.abs(s.h) * H;
            g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.filter = `blur(${Math.max(6, u * 6)}px)`; g.drawImage(img, 0, 0); g.filter = 'none';
            const step = Math.max(6, Math.round(Math.min(w, h) / 6)); for (let yy = y; yy < y + h; yy += step) for (let xx = x; xx < x + w; xx += step) { const d = g.getImageData(Math.min(W - 1, Math.round(xx)), Math.min(H - 1, Math.round(yy)), 1, 1).data; g.fillStyle = `rgb(${d[0]},${d[1]},${d[2]})`; g.fillRect(xx, yy, step, step); }
            g.restore(); });
    }
    const toBlur = (ph, blur) => (blur ? (ph.faces || []).filter(f => f.private || f.child).map(f => ({...f, t: 'blur'})) : []);
    /** une photo choisie, prête à partir : ré-enregistrée dans un canvas (ni EXIF ni GPS), visages floutés si demandé */
    async function photoCanvas(mediaId, blur = S?.draft.blur !== false) {
        const ph = photoInfo(mediaId); if (!ph) throw new Error(T('Image illisible.'));
        const rects = toBlur(ph, blur), key = `${mediaId}:${blur ? 1 : 0}`;
        if (S.cache.has(key)) return S.cache.get(key);
        let cv = null;
        const im = S.api?.images?.find(x => Number(x.media_id) === Number(mediaId));
        if (im && S.api.composite) { try { cv = await S.api.composite(im, {layers: false, extraBlur: rects}); } catch (_) { cv = null; } } // 🔎 enquête photo : aussi ses zones ▦
        if (!cv) { const img = await loadImg(`media/${encodeURIComponent(ph.filename)}`); const W = img.naturalWidth || 1, H = img.naturalHeight || 1; cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.drawImage(img, 0, 0); blurRects(g, img, W, H, rects); }
        S.cache.set(key, cv); return cv;
    }
    const canvasBlob = (cv, type = 'image/png', q) => new Promise(res => cv.toBlob(b => res(b), type, q));
    function download(blob, name) { const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: name}); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

    /* ═════════ dessiner : texte coupé en lignes ═════════ */
    function wrap(g, text, maxW, maxLines) {
        const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let cur = '';
        for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } if (lines.length >= maxLines) break; }
        if (cur && lines.length < maxLines) lines.push(cur);
        if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) { let l = lines[maxLines - 1]; while (l && g.measureText(l + '…').width > maxW) l = l.slice(0, -1); lines[maxLines - 1] = l + '…'; }
        return lines;
    }
    function cover(g, cv, x, y, w, h) { const k = Math.max(w / cv.width, h / cv.height), sw = w / k, sh = h / k; g.drawImage(cv, (cv.width - sw) / 2, (cv.height - sh) / 2, sw, sh, x, y, w, h); }
    function contain(g, cv, x, y, w, h) { const k = Math.min(w / cv.width, h / cv.height), dw = cv.width * k, dh = cv.height * k; g.drawImage(cv, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); return [x + (w - dw) / 2, y + (h - dh) / 2, dw, dh]; }
    const accent = () => (/^#[0-9a-f]{6}$/i.test(S?.draft.accent || '') ? S.draft.accent : '#111111');
    async function qrImage(text) {
        if (!S.draft.qr || !text || !ext.qr?.svg) return null;
        try { const svg = ext.qr.svg(text, {dark: '#000000', light: '#ffffff', quiet: 2}); return await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)); } catch (_) { return null; }
    }
    /** 🖼 la carte carrée 1 080 × 1 080 */
    async function cardCanvas() {
        const v = view(S.draft, conf()), cv = document.createElement('canvas'); cv.width = CARD; cv.height = CARD; const g = cv.getContext('2d');
        g.fillStyle = '#f6f0e2'; g.fillRect(0, 0, CARD, CARD);
        g.fillStyle = accent(); g.fillRect(0, 0, CARD, 170);
        g.fillStyle = '#ffffff'; g.font = '800 54px system-ui, sans-serif'; g.textBaseline = 'top';
        wrap(g, '📣 ' + (v.title || T('Avis de recherche')).toUpperCase(), CARD - 80, 2).forEach((l, i) => g.fillText(l, 40, 28 + i * 62));
        const ph = chosen()[0]; let x0 = 40;
        if (ph) { try { const pc = await photoCanvas(ph.media_id); g.fillStyle = '#111'; g.fillRect(36, 206, 508, 668); cover(g, pc, 40, 210, 500, 660); x0 = 580; } catch (_) {} }
        const colW = CARD - x0 - 40; let y = 214;
        g.fillStyle = '#111'; g.font = 'italic 32px Georgia, serif';
        wrap(g, v.text, colW, 5).forEach(l => { g.fillText(l, x0, y); y += 42; }); y += 18;
        g.font = '30px Georgia, serif';
        v.known.slice(0, 3).forEach(t => wrap(g, '✔ ' + t, colW, 2).forEach(l => { if (y < 860) { g.fillText(l, x0, y); y += 40; } })); y += 10;
        v.sought.slice(0, 3).forEach(t => wrap(g, '❓ ' + t, colW, 2).forEach(l => { if (y < 860) { g.fillText(l, x0, y); y += 40; } }));
        g.fillStyle = '#ffffff'; g.fillRect(0, 900, CARD, 180); g.fillStyle = '#111'; g.fillRect(0, 900, CARD, 6);
        const qr = await qrImage(v.reply); const fw = qr ? CARD - 260 : CARD - 80;
        g.font = '700 32px system-ui, sans-serif'; wrap(g, v.reply ? T('Répondre : {r}', {r: v.reply}) : T('Même un petit souvenir peut aider. Merci !'), fw, 3).forEach((l, i) => g.fillText(l, 40, 930 + i * 42));
        if (qr) g.drawImage(qr, CARD - 200, 914, 160, 160);
        g.strokeStyle = '#111'; g.lineWidth = 8; g.strokeRect(4, 4, CARD - 8, CARD - 8);
        return cv;
    }
    const stripText = v => `${(v.title || T('Avis de recherche')).slice(0, 40)} · ${v.reply || T('voir l’affiche')}`;
    /** ✂️ l'affiche A4 dessinée (pour l'atelier) : même contenu que la page imprimée */
    async function flyerCanvas() {
        const v = view(S.draft, conf()), [W, H] = A4, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.textBaseline = 'top';
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = accent(); g.fillRect(0, 0, W, 170);
        g.fillStyle = '#ffffff'; g.font = '900 96px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(T('AVIS DE RECHERCHE'), W / 2, 36); g.textAlign = 'start';
        g.fillStyle = '#111'; g.font = '800 56px system-ui, sans-serif'; let y = 210;
        wrap(g, v.title, W - 120, 2).forEach(l => { g.fillText(l, 60, y); y += 66; }); y += 16;
        const ph = chosen()[0];
        if (ph) { try { const pc = await photoCanvas(ph.media_id); const r = contain(g, pc, 60, y, W - 120, 560); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(r[0], r[1], r[2], r[3]); y += 580; } catch (_) {} }
        g.font = '36px Georgia, serif'; wrap(g, v.text, W - 120, 4).forEach(l => { g.fillText(l, 60, y); y += 46; }); y += 12;
        if (v.known.length) { g.font = '700 34px system-ui, sans-serif'; g.fillText(T('Ce que l’on sait'), 60, y); y += 44; g.font = '32px Georgia, serif'; v.known.slice(0, 4).forEach(t => wrap(g, '✔ ' + t, W - 140, 1).forEach(l => { g.fillText(l, 80, y); y += 40; })); y += 8; }
        if (v.sought.length) { g.font = '700 34px system-ui, sans-serif'; g.fillText(T('Ce que l’on cherche'), 60, y); y += 44; g.font = '32px Georgia, serif'; v.sought.slice(0, 4).forEach(t => wrap(g, '❓ ' + t, W - 140, 1).forEach(l => { g.fillText(l, 80, y); y += 40; })); }
        const top = H - 360; g.font = 'italic 34px Georgia, serif'; g.fillText(T('Même un petit souvenir peut aider. Merci !'), 60, top - 60);
        g.setLineDash([14, 10]); g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, top); g.lineTo(W, top); g.stroke();
        const sw = W / STRIPS; g.font = '600 26px system-ui, sans-serif';
        for (let i = 0; i < STRIPS; i++) { if (i) { g.beginPath(); g.moveTo(i * sw, top); g.lineTo(i * sw, H); g.stroke(); }
            g.save(); g.translate(i * sw + sw / 2 + 12, H - 20); g.rotate(-Math.PI / 2); wrap(g, stripText(v), 320, 2).forEach((l, k) => g.fillText(l, 0, -30 + k * 30 - 12)); g.restore(); }
        g.setLineDash([]); g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
        return cv;
    }
    /** ✂️ la page imprimée (HTML : un texte net à l'impression) */
    async function flyerHtml() {
        const v = view(S.draft, conf()), ph = chosen()[0];
        let img = ''; if (ph) { try { const pc = await photoCanvas(ph.media_id), k = Math.min(1, 1600 / Math.max(pc.width, pc.height)), sm = document.createElement('canvas'); sm.width = Math.round(pc.width * k); sm.height = Math.round(pc.height * k); sm.getContext('2d').drawImage(pc, 0, 0, sm.width, sm.height); img = `<img src="${sm.toDataURL('image/jpeg', 0.9)}" alt="">`; } catch (_) {} }
        let qr = ''; if (S.draft.qr && v.reply && ext.qr?.svg) { try { qr = `<span class="qr">${ext.qr.svg(v.reply, {dark: '#000', light: '#fff', quiet: 2})}</span>`; } catch (_) {} }
        const css = `@page{size:A4;margin:8mm}*{box-sizing:border-box}body{margin:0;font:13pt/1.4 Georgia,serif;color:#111;background:#fff}.fly{border:3px solid #111;min-height:279mm;display:flex;flex-direction:column}
            h1{margin:0;background:${accent()};color:#fff;text-align:center;font:900 32pt system-ui,sans-serif;letter-spacing:.06em;padding:4mm}h2{font:800 20pt system-ui,sans-serif;margin:5mm 8mm 3mm}
            .ph{text-align:center;margin:0 8mm}.ph img{max-width:100%;max-height:95mm;border:2px solid #111}.tx{margin:3mm 8mm}.cols{display:grid;grid-template-columns:1fr 1fr;gap:6mm;margin:2mm 8mm}
            .cols b{font:700 12pt system-ui,sans-serif}.cols ul{margin:1mm 0;padding-left:5mm}.thanks{margin:3mm 8mm;font-style:italic}.qr{float:right;width:28mm;margin:0 0 2mm 4mm}.qr svg{width:100%;height:auto}
            .strips{margin-top:auto;display:grid;grid-template-columns:repeat(${STRIPS},1fr);border-top:2px dashed #111;height:58mm}
            .strip{border-left:1px dashed #111;writing-mode:vertical-rl;transform:rotate(180deg);font:600 9.5pt system-ui,sans-serif;padding:2mm 1mm;overflow:hidden;text-align:left}.strip:last-child{border-left:0}`;
        const list = l => `<ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
        return `<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><meta charset="utf-8"><title>${esc(v.title || T('Avis de recherche'))}</title><style>${css}</style><body><div class="fly">
            <h1>${esc(T('AVIS DE RECHERCHE'))}</h1><h2>${esc(v.title)}</h2>${img ? `<div class="ph">${img}</div>` : ''}<p class="tx">${qr}${esc(v.text)}</p>
            <div class="cols">${v.known.length ? `<div><b>${esc(T('Ce que l’on sait'))}</b>${list(v.known)}</div>` : '<div></div>'}${v.sought.length ? `<div><b>${esc(T('Ce que l’on cherche'))}</b>${list(v.sought)}</div>` : ''}</div>
            <p class="thanks">${esc(T('Même un petit souvenir peut aider. Merci !'))}</p>
            <div class="strips">${Array.from({length: STRIPS}, () => `<div class="strip">${esc(stripText(v))}</div>`).join('')}</div></div></body></html>`;
    }

    /* ═════════ 🛡 la vérification avant export ═════════ */
    async function findings() {
        const v = view(S.draft, []), body = allText(v);
        let names = [];
        try { names = (await post('check', {text: [body, v.reply].join('\n')})).names || []; } catch (_) { names = []; }
        // les personnes de l'enquête (vivantes, confidentielles) : même sans l'arbre complet
        const f = fold([body, v.reply].join('\n'));
        (S.priv || []).forEach(p => { const a = fold(String(p.first || '').split(/[\s-]+/)[0]), b = fold(p.last); if (a && b && f.includes(a) && f.includes(b) && !names.some(n => n.name === p.name)) names.push({...p, living: !p.confidential}); });
        names.forEach(n => { if (n.confidential && !S.names.some(x => x.name === n.name)) S.names.push(n); });
        const sc = scan(body), rs = scan(v.reply), photos = chosen(), blur = S.draft.blur !== false;
        const faces = photos.reduce((a, p) => { (p.faces || []).forEach(x => { if (x.child) a.child++; else if (x.private) a.living++; }); return a; }, {child: 0, living: 0});
        const warn = [];
        names.filter(n => !n.confidential).forEach(n => warn.push({k: 'name', n, msg: T('« {name} » est une personne vivante.', {name: n.name}), act: T('Remplacer par « une personne de la famille »')}));
        sc.phone.forEach(x => warn.push({k: 'phone', x, msg: T('Un numéro de téléphone dans le texte : {x}', {x}), act: T('Le retirer')}));
        sc.email.forEach(x => warn.push({k: 'email', x, msg: T('Une adresse électronique dans le texte : {x}', {x}), act: T('La retirer')}));
        sc.addr.forEach(x => warn.push({k: 'addr', x, msg: T('Une adresse dans le texte : {x}', {x}), act: T('La retirer')}));
        if (!blur && (faces.child || faces.living)) warn.push({k: 'faces', msg: T('{c} visage(s) d’enfant et {l} visage(s) de vivant sur les photos.', {c: faces.child, l: faces.living}), act: T('Flouter')});
        const info = [];
        names.filter(n => n.confidential).forEach(n => info.push(T('🔐 « {name} » : fiche confidentielle, jamais reprise (remplacée d’office).', {name: n.name})));
        if (blur && (faces.child || faces.living)) info.push(T('▦ {n} visage(s) flouté(s) sur l’ordinateur.', {n: faces.child + faces.living}));
        if (rs.phone.length || rs.email.length || rs.addr.length) info.push(T('ℹ️ Ton moyen de contact sera lu par tous : une adresse créée pour l’annonce est plus sûre.'));
        info.push(T('✅ Métadonnées EXIF et position GPS retirées des {n} photos.', {n: photos.length}));
        return {warn, info};
    }
    function fixOne(w) {
        const d = S.draft, map = fn => { d.title = fn(d.title); d.text = fn(d.text); d.known.forEach(x => { x.t = fn(x.t); }); d.sought.forEach(x => { x.t = fn(x.t); }); };
        if (w.k === 'name') map(t => scrubText(t, [w.n], T('une personne de la famille')));
        else if (w.k === 'faces') d.blur = true;
        else map(t => String(t || '').split(w.x).join('').replace(/[ \t]{2,}/g, ' ').trim());
        d.known = d.known.filter(x => x.t); d.sought = d.sought.filter(x => x.t);
        S.cache.clear(); fillEdit(); saveSoon();
    }
    /** avant tout Copier, Télécharger, Imprimer, 📐 : la vérification ; run() part avec « Tout est bon : exporter » */
    async function guard(label, run) {
        const box = S.dlg.querySelector('[data-ann-check]'); if (!box) return;
        const paint = async () => {
            const r = await findings();
            box.innerHTML = `<div class="ann-check-in"><h3>🛡 ${esc(T('Avant de partager'))}</h3><p class="ui-hint">${esc(T('Pour : {what}', {what: label}))}</p>
                <ul class="ann-warn">${r.warn.map((w, i) => `<li data-ann-w="${i}">⚠️ ${esc(w.msg)} <button type="button" class="button small secondary" data-ann-fix="${i}">${esc(w.act)}</button></li>`).join('')}</ul>
                <ul class="ann-info">${r.info.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
                <div class="ann-row"><button type="button" class="button secondary" data-ann-back>‹ ${esc(T('Revenir'))}</button><span class="spacer"></span><button type="button" class="button" data-ann-go>${esc(r.warn.length ? T('Exporter quand même') : T('Tout est bon : exporter'))}</button></div></div>`;
            box.hidden = false; box.dataset.warn = String(r.warn.length);
            box.querySelectorAll('[data-ann-fix]').forEach(b => b.addEventListener('click', async () => { fixOne(r.warn[Number(b.dataset.annFix)]); await paint(); }));
            box.querySelector('[data-ann-back]').addEventListener('click', () => { box.hidden = true; });
            box.querySelector('[data-ann-go]').addEventListener('click', async () => { box.hidden = true; try { await run(); } catch (e) { toast(e.message || String(e), 'error'); } });
            box.querySelector('[data-ann-go]').focus();
        };
        await paint();
    }

    /* ═════════ enregistrer ═════════ */
    let saveTimer = 0, saving = Promise.resolve();
    function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { saveNow().catch(e => toast(e.message, 'error')); }, 500); renderOutputs(); }
    async function saveNow() {
        clearTimeout(saveTimer); if (!S) return;
        const st = S, run = async () => { const r = await post('save', {id: st.id || 0, scope: st.scope, ref: st.ref, draft: st.draft}); st.id = r.annonce.id; refreshBlocks(); return r.annonce; };
        return saving = saving.then(run, run); // l'un après l'autre : le deuxième connaît le numéro donné au premier (jamais deux annonces pour une)
    }
    async function savePlaces(places, msg, before) {
        if (!S.id) await saveNow();
        const st = S, id = st.id, r = await post('places', {id, places}); st.places = r.annonce.places; paintWhere();
        if (msg && before) undoToast(msg, {undo: async () => { const b = await post('places', {id, places: before}); if (S === st) { st.places = b.annonce.places; paintWhere(); } refreshBlocks(); }});
        refreshBlocks();
    }

    /* ═════════ la fenêtre ═════════ */
    const TABS = [['edit', '✏️', 'L’annonce'], ['text', '📋', 'Texte à coller'], ['image', '🖼', 'Image carrée'], ['flyer', '✂️', 'Affiche A4'], ['where', '📌', 'Où l’ai-je publiée ?']];
    async function open(o = {}) {
        if (kiosk()) return toast(T('Mode consultation : rien ne peut être modifié.'), 'error');
        const scope = o.scope === 'ep' ? 'ep' : 'inv', ref = Number(o.ref) || 0; if (!ref) return;
        let list, pre;
        try { [list, pre] = await Promise.all([get('list', {scope, ref}), get('prefill', {scope, ref})]); } catch (e) { return toast(e.message, 'error'); }
        if (list.ro || pre.ro) return toast(T('Mode consultation : rien ne peut être modifié.'), 'error');
        const found = o.id ? list.annonces.find(a => a.id === Number(o.id)) : (!o.fresh ? list.annonces[0] : null);
        const p = pre.prefill || {};
        const draft = found && found.draft && found.draft.title !== undefined ? found.draft : {title: p.title || '', text: p.text || avisLine(), known: p.known || [], sought: p.sought || [], photos: (p.photos || []).map(x => ({media_id: x.media_id, on: !!x.on})), reply: '', blur: true, qr: false, accent: ''};
        draft.known = Array.isArray(draft.known) ? draft.known : []; draft.sought = Array.isArray(draft.sought) ? draft.sought : [];
        const have = new Set((draft.photos || []).map(x => Number(x.media_id)));
        draft.photos = [...(draft.photos || []).filter(x => (p.photos || []).some(y => Number(y.media_id) === Number(x.media_id))), ...(p.photos || []).filter(x => !have.has(Number(x.media_id))).map(x => ({media_id: x.media_id, on: false}))];
        if (draft.blur === undefined) draft.blur = true;
        S?.dlg?.close();
        S = {scope, ref, api: o.api || null, id: found?.id || 0, draft, places: found?.places || [], photos: p.photos || [], priv: pre.private_names || [], names: (pre.private_names || []).filter(n => n.confidential), cache: new Map(), tab: o.tab || 'edit', fmt: 'text', after: o.after};
        const dlg = document.createElement('dialog'); dlg.className = 'modal ann-dlg'; S.dlg = dlg;
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">📣 ${esc(T('PRÉPARER UNE ANNONCE'))}</span><h2>${esc(T('Une annonce à poster toi-même'))}</h2></div><button type="button" class="icon-button" data-ann-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <p class="ann-never">⛔ ${esc(T('L’app ne publie nulle part et ne se connecte à aucun forum. Tu copies ou télécharges, puis tu postes toi-même : un forum de généalogie, un groupe d’entraide, une petite annonce, un panneau.'))}</p>
            <nav class="ann-tabs" role="tablist">${TABS.map(([k, ic, l]) => `<button type="button" role="tab" data-ann-tab="${k}" aria-selected="${k === S.tab}" class="${k === S.tab ? 'is-active' : ''}">${ic} ${esc(T(l))}</button>`).join('')}</nav>
            <div class="ann-body">
                <section data-ann-pane="edit"></section>
                <section data-ann-pane="text" hidden><div class="segmented ann-fmt" role="group" aria-label="${esc(T('Format'))}">${[['text', 'Texte simple'], ['md', 'Markdown'], ['bb', 'BBCode']].map(([k, l]) => `<button type="button" data-ann-fmt="${k}" class="${k === 'text' ? 'is-active' : ''}" aria-pressed="${k === 'text'}">${esc(T(l))}</button>`).join('')}</div>
                    <p class="ui-hint">${esc(T('Texte simple pour une petite annonce ou un message ; Markdown et BBCode pour les forums de généalogie. Les photos sont fournies à côté, à joindre toi-même.'))}</p>
                    <textarea class="ann-out" data-ann-out readonly rows="14" aria-label="${esc(T('Texte à coller'))}"></textarea>
                    <div class="ann-row"><button type="button" class="button" data-ann-copy>📋 ${esc(T('Copier'))}</button><button type="button" class="button secondary" data-ann-photos>⤓ ${esc(T('Les photos, prêtes à joindre'))}</button></div></section>
                <section data-ann-pane="image" hidden><div class="ann-card-wrap"><canvas class="ann-card" data-ann-card width="${CARD}" height="${CARD}" role="img" aria-label="${esc(T('Aperçu de l’image carrée'))}"></canvas></div>
                    <div class="ann-row"><button type="button" class="button" data-ann-png>⤓ ${esc(T('Télécharger le PNG'))}</button><button type="button" class="button secondary" data-ann-layout="card">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></div></section>
                <section data-ann-pane="flyer" hidden><iframe class="ann-flyer" data-ann-flyer sandbox="" title="${esc(T('Aperçu de l’affiche'))}"></iframe>
                    <div class="ann-row"><button type="button" class="button" data-ann-print>🖨 ${esc(T('Imprimer ou PDF…'))}</button><button type="button" class="button secondary" data-ann-layout="flyer">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></div></section>
                <section data-ann-pane="where" hidden></section>
            </div><div class="ann-check" data-ann-check hidden></div>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('close', () => { const st = S; if (st && st.dlg === dlg) { if (saveTimer) saveNow().catch(e => toast(e.message, 'error')); S = null; } dlg.remove(); });
        dlg.querySelector('[data-ann-x]').addEventListener('click', () => dlg.close());
        dlg.querySelectorAll('[data-ann-tab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.annTab)));
        dlg.querySelectorAll('[data-ann-fmt]').forEach(b => b.addEventListener('click', () => { S.fmt = b.dataset.annFmt; dlg.querySelectorAll('[data-ann-fmt]').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); }); renderOutputs(); }));
        dlg.querySelector('[data-ann-copy]').addEventListener('click', () => guard(T('Copier le texte'), copyText));
        dlg.querySelector('[data-ann-photos]').addEventListener('click', () => guard(T('Télécharger les photos'), downloadPhotos));
        dlg.querySelector('[data-ann-png]').addEventListener('click', () => guard(T('Télécharger le PNG'), downloadPng));
        dlg.querySelector('[data-ann-print]').addEventListener('click', () => guard(T('Imprimer l’affiche'), printFlyer));
        dlg.querySelectorAll('[data-ann-layout]').forEach(b => b.addEventListener('click', () => guard(T('L’atelier de mise en page'), () => toLayout(b.dataset.annLayout))));
        fillEdit(); paintWhere(); setTab(S.tab);
        dlg.showModal();
        const st = S; findings().then(() => { if (S === st) renderOutputs(); }).catch(() => {}); // 🔐 une fiche confidentielle nommée dans le texte : remplacée dès l'aperçu
        return dlg;
    }
    /** la phrase d'ouverture de l'« Avis de recherche » du traitement de texte (heritage-traitement-texte-fusion.js, f_avis) */
    function avisLine() { return T('Je recherche tout renseignement sur cette personne.'); }
    function setTab(k) {
        if (!S) return; S.tab = k;
        S.dlg.querySelectorAll('[data-ann-tab]').forEach(b => { const a = b.dataset.annTab === k; b.classList.toggle('is-active', a); b.setAttribute('aria-selected', String(a)); });
        S.dlg.querySelectorAll('[data-ann-pane]').forEach(p => { p.hidden = p.dataset.annPane !== k; });
        renderOutputs();
    }
    let outTok = 0;
    async function renderOutputs() {
        if (!S) return; const st = S, tok = ++outTok, d = st.dlg;
        const v = view(st.draft, conf());
        const out = d.querySelector('[data-ann-out]'); if (out) out.value = fmt[st.fmt](v);
        if (st.tab === 'image') { const cv = await cardCanvas(); if (tok !== outTok || S !== st) return; const c = d.querySelector('[data-ann-card]'); c.getContext('2d').drawImage(cv, 0, 0); }
        if (st.tab === 'flyer') { const html = await flyerHtml(); if (tok !== outTok || S !== st) return; const f = d.querySelector('[data-ann-flyer]'); f.srcdoc = html; f.dataset.strips = String((html.match(/class="strip"/g) || []).length); }
    }

    /* ── ✏️ l'annonce ── */
    function listHtml(k, label) {
        const l = S.draft[k];
        return `<fieldset class="ann-list" data-ann-list="${k}"><legend>${esc(label)}</legend>${l.map((x, i) => `<div class="ann-li"><input type="checkbox" data-ann-on="${k}:${i}" ${x.on ? 'checked' : ''} aria-label="${esc(T('Mettre dans l’annonce'))}"><input type="text" data-ann-t="${k}:${i}" value="${esc(x.t)}" maxlength="300"><button type="button" class="icon-button small" data-ann-del="${k}:${i}" title="${esc(T('Retirer'))}" aria-label="${esc(T('Retirer'))}">×</button></div>`).join('')}
            <button type="button" class="button small secondary" data-ann-add="${k}">＋ ${esc(T('Ajouter une ligne'))}</button></fieldset>`;
    }
    function fillEdit() {
        if (!S) return; const pane = S.dlg.querySelector('[data-ann-pane="edit"]'), d = S.draft;
        const facesOf = p => { const c = (p.faces || []).filter(f => f.child).length, l = (p.faces || []).filter(f => f.private && !f.child).length; return c || l ? `<small class="ann-faces">👤 ${esc(T('{c} enfant(s), {l} vivant(s)', {c, l}))}</small>` : ''; };
        pane.innerHTML = `<div class="ann-form">
            <label>${esc(T('Titre'))}<input type="text" data-ann-f="title" maxlength="200" value="${esc(d.title)}" placeholder="${esc(T('Ex. Qui reconnaît ce mariage ?'))}"></label>
            <label>${esc(T('Texte court'))}<textarea data-ann-f="text" rows="3" maxlength="3000">${esc(d.text)}</textarea></label>
            <div class="ann-two">${listHtml('known', T('Ce que l’on sait'))}${listHtml('sought', T('Ce que l’on cherche'))}</div>
            <p class="ui-hint">${esc(T('Les notes privées et les pistes ne sont jamais cochées d’office. Une fiche confidentielle n’est jamais reprise.'))}</p>
            <fieldset class="ann-photos"><legend>${esc(T('Photos choisies par toi'))}</legend>${S.photos.length ? `<div class="ann-pgrid">${S.photos.map(p => { const x = d.photos.find(y => Number(y.media_id) === Number(p.media_id)); return `<label class="ann-ph"><input type="checkbox" data-ann-ph="${p.media_id}" ${x?.on ? 'checked' : ''}><img src="media/${encodeURIComponent(p.filename)}" alt=""><span>${esc(p.title || '')}</span>${facesOf(p)}</label>`; }).join('')}</div>` : `${window.LCNDA_APP.empty(T('Aucune image dans cette enquête.'))}`}${[...new Set(S.photos.map(p => p.why).filter(Boolean))].map(w => `<p class="ui-hint ann-why">${esc(T(WHY[w]))}</p>`).join('')}
                <label class="ui-toggle"><input type="checkbox" data-ann-f="blur" ${d.blur !== false ? 'checked' : ''}><i></i>▦ ${esc(T('Flouter les visages des enfants et des personnes vivantes (sur l’ordinateur)'))}</label></fieldset>
            <label>${esc(T('Comment me répondre'))}<textarea data-ann-f="reply" rows="2" maxlength="500" placeholder="${esc(T('Ex. par message privé sur le forum, ou une adresse que tu tapes'))}">${esc(d.reply)}</textarea></label>
            <div class="ann-row ann-look"><label class="ui-toggle"><input type="checkbox" data-ann-f="qr" ${d.qr ? 'checked' : ''}><i></i>▦ ${esc(T('Un QR code de ce contact sur l’image et l’affiche'))}</label><span class="ann-color"><span>${esc(T('Couleur du bandeau'))}</span><span data-ann-color></span></span></div></div>`;
        const host = pane.querySelector('[data-ann-color]');
        if (UI().colorField) { const cf = UI().colorField({value: d.accent || '#111111', allowNone: false, compact: true}); cf.input.dataset.annAccent = ''; host.appendChild(cf); cf.input.addEventListener('input', () => { d.accent = cf.input.value; saveSoon(); }); cf.input.addEventListener('change', () => { d.accent = cf.input.value; saveSoon(); }); }
        pane.oninput = e => { const t = e.target; const f = t.dataset.annF;
            if (f === 'title' || f === 'text' || f === 'reply') { d[f] = t.value; saveSoon(); return; }
            if (t.dataset.annT) { const [k, i] = t.dataset.annT.split(':'); d[k][Number(i)].t = t.value; saveSoon(); } };
        pane.onchange = e => { const t = e.target; const f = t.dataset.annF;
            if (f === 'blur' || f === 'qr') { d[f] = t.checked; S.cache.clear(); saveSoon(); return; }
            if (t.dataset.annOn) { const [k, i] = t.dataset.annOn.split(':'); d[k][Number(i)].on = t.checked; saveSoon(); return; }
            if (t.dataset.annPh) { const x = d.photos.find(y => Number(y.media_id) === Number(t.dataset.annPh)); if (x) x.on = t.checked; saveSoon(); } };
        pane.onclick = e => { const a = e.target.closest('[data-ann-add]'), r = e.target.closest('[data-ann-del]');
            if (a) { d[a.dataset.annAdd].push({t: '', on: true}); fillEdit(); S.dlg.querySelector(`[data-ann-list="${a.dataset.annAdd}"] .ann-li:last-of-type input[type=text]`)?.focus(); return; }
            if (r) { const [k, i] = r.dataset.annDel.split(':'), before = JSON.parse(JSON.stringify(d[k])), st = S; d[k].splice(Number(i), 1); fillEdit(); saveSoon();
                undoToast(T('Ligne retirée'), {undo: () => { if (S !== st) return; d[k] = before; fillEdit(); saveSoon(); }}); } };
    }

    /* ── 📋 🖼 ✂️ 📐 les sorties ── */
    async function copyText() {
        const txt = fmt[S.fmt](view(S.draft, conf())); ext.annonce._copied = txt;
        try { await navigator.clipboard.writeText(txt); } catch (_) { const ta = S.dlg.querySelector('[data-ann-out]'); ta.value = txt; ta.select(); try { document.execCommand('copy'); } catch (__) {} }
        toast(T('📋 Copié. Colle-le toi-même dans le forum ou l’annonce.'));
    }
    async function downloadPng() { const b = await canvasBlob(await cardCanvas(), 'image/png'); ext.annonce._lastBlob = b; download(b, `${safeName(S.draft.title || T('annonce'))}.png`); }
    async function downloadPhotos() {
        const list = chosen(); if (!list.length) return toast(T('Choisis d’abord une photo.'), 'error');
        for (const [i, p] of list.entries()) { const cv = await photoCanvas(p.media_id), b = await canvasBlob(cv, 'image/jpeg', 0.92); ext.annonce._lastPhoto = b; download(b, `${safeName(S.draft.title || T('annonce'))}-${i + 1}.jpg`); }
        toast(T('⤓ {n} photo(s) ré-enregistrée(s) : ni EXIF ni GPS.', {n: list.length}));
    }
    async function printFlyer() { const html = await flyerHtml(); if (!UI().openPrintDialog) return toast(T('L’impression n’est pas prête.'), 'error'); UI().openPrintDialog({title: S.draft.title || T('Avis de recherche'), key: 'annonce-affiche', html}); }
    async function toLayout(what) {
        const L = ext.v2bToLayout; if (!L?.image) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const cv = what === 'flyer' ? await flyerCanvas() : await cardCanvas(), v = view(S.draft, conf());
        S.dlg.close();
        await L.image({src: cv.toDataURL('image/png'), title: v.title || T('Avis de recherche'), caption: v.reply ? T('Répondre : {r}', {r: v.reply}) : '', w: cv.width, h: cv.height});
    }

    /* ── 📌 Où l'ai-je publiée ? ── */
    const PLACES = ['Un forum de généalogie', 'Un groupe d’entraide', 'Une petite annonce', 'Un journal local', 'Un panneau d’affichage'];
    function paintWhere() {
        if (!S) return; const pane = S.dlg.querySelector('[data-ann-pane="where"]'), st = S;
        const frD = s => (s ? new Date(s + 'T12:00').toLocaleDateString(document.documentElement.lang || 'fr-FR', {day: '2-digit', month: '2-digit', year: 'numeric'}) : '');
        pane.innerHTML = `<p class="ui-hint">${esc(T('Note ici, à la main, où tu as posté l’annonce et les réponses reçues. Une réponse utile → « ➜ En faire une piste » : jamais automatique.'))}</p>
            <form class="ann-addplace" data-ann-addplace><input type="text" name="where" list="ann-where-list" maxlength="200" required placeholder="${esc(T('Où ? Ex. un forum de généalogie (rubrique Corrèze)'))}" aria-label="${esc(T('Où'))}"><datalist id="ann-where-list">${PLACES.map(p => `<option value="${esc(T(p))}">`).join('')}</datalist>
                <input type="date" name="d" value="${today()}" aria-label="${esc(T('Le'))}"><input type="url" name="url" maxlength="1000" placeholder="${esc(T('Lien (facultatif)'))}" aria-label="${esc(T('Lien (facultatif)'))}"><button type="submit" class="button small">＋ ${esc(T('Ajouter'))}</button></form>
            ${st.places.length ? `<ul class="ann-places">${st.places.map(p => `<li class="ann-place" data-ann-place="${esc(p.id)}"><div class="ann-ph-head"><b>${esc(p.where)}</b>${p.url ? ` <a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}<small class="muted">${esc(frD(p.d))}</small><span class="ann-count">${esc(T('{n} réponse(s)', {n: p.replies.length}))}</span><button type="button" class="icon-button small" data-ann-pdel="${esc(p.id)}" title="${esc(T('Retirer cet endroit'))}" aria-label="${esc(T('Retirer cet endroit'))}">🗑</button></div>
                <ul class="ann-replies">${p.replies.map(r => `<li data-ann-reply="${esc(r.id)}"><span>« ${esc(r.t)} »</span>${r.d ? ` <small class="muted">${esc(frD(r.d))}</small>` : ''} ${r.lead ? `<span class="ann-lead-ok">✓ ${esc(T('Devenue une piste'))}</span>` : `<button type="button" class="button small secondary" data-ann-lead="${esc(p.id)}:${esc(r.id)}">➜ ${esc(T('En faire une piste'))}</button>`}<button type="button" class="icon-button small" data-ann-rdel="${esc(p.id)}:${esc(r.id)}" title="${esc(T('Retirer cette réponse'))}" aria-label="${esc(T('Retirer cette réponse'))}">×</button></li>`).join('')}</ul>
                <form class="ann-addreply" data-ann-addreply="${esc(p.id)}"><input type="text" name="t" maxlength="2000" required placeholder="${esc(T('Une réponse reçue'))}" aria-label="${esc(T('Une réponse reçue'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Réponse'))}</button></form></li>`).join('')}</ul>` : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📌</span><span class="empty-line-text">${esc(T('Pas encore publiée.'))}</span></p>`}`;
        const clone = () => JSON.parse(JSON.stringify(st.places));
        pane.querySelector('[data-ann-addplace]').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, w = f.where.value.trim(); if (!w) return; const before = clone();
            try { await savePlaces([...before, {id: uid('p'), where: w, d: f.d.value, url: f.url.value.trim(), replies: []}], T('Endroit ajouté'), before); } catch (er) { toast(er.message, 'error'); } });
        pane.querySelectorAll('[data-ann-addreply]').forEach(f => f.addEventListener('submit', async e => { e.preventDefault(); const t = f.t.value.trim(); if (!t) return; const before = clone(), next = clone(); next.find(p => p.id === f.dataset.annAddreply)?.replies.push({id: uid('r'), t, d: today(), lead: 0});
            try { await savePlaces(next, T('Réponse ajoutée'), before); } catch (er) { toast(er.message, 'error'); } }));
        pane.onclick = async e => {
            const pd = e.target.closest('[data-ann-pdel]'), rd = e.target.closest('[data-ann-rdel]'), ld = e.target.closest('[data-ann-lead]');
            try {
                if (pd) { const before = clone(); await savePlaces(before.filter(p => p.id !== pd.dataset.annPdel), T('Endroit retiré'), before); }
                if (rd) { const [pid, rid] = rd.dataset.annRdel.split(':'), before = clone(), next = clone(); const p = next.find(x => x.id === pid); if (p) p.replies = p.replies.filter(r => r.id !== rid); await savePlaces(next, T('Réponse retirée'), before); }
                if (ld) { ld.disabled = true; const [pid, rid] = ld.dataset.annLead.split(':'); await makeLead(pid, rid); }
            } catch (er) { toast(er.message, 'error'); if (ld) ld.disabled = false; }
        };
    }
    /** ➜ En faire une piste : jamais automatique ; ↶ Annuler la retire */
    async function makeLead(pid, rid) {
        const st = S, id = st.id;
        const r = await post('lead', {id, place: pid, reply: rid}); st.places = r.annonce.places; if (S === st) paintWhere();
        const after = async () => { refreshBlocks(); if (st.scope === 'inv') { const s = A().state; if (s?.module === 'enquetes' && Number(s.currentInvestigationId) === st.ref) await window.LCNDA_PARTS?.renderInvestigationDetail?.(st.ref); } else { await st.api?.reload?.().catch?.(() => {}); } };
        await after();
        undoToast(st.scope === 'inv' ? T('Piste « À explorer » ajoutée à l’enquête') : T('Indice « Supposé » ajouté à l’enquête photo'), {undo: async () => { const b = await post('unlead', {id, place: pid, reply: rid}); st.places = b.annonce.places; if (S === st) paintWhere(); await after(); }});
    }

    /* ═════════ 📣 Mes annonces : le bloc de la page d'une enquête (heritage-enquete-perso.js) ═════════ */
    function blockHtml(ref) { const k = uid('b'); setTimeout(() => fillBlock(document.querySelector(`[data-ann-bid="${k}"]`)), 0); return `<div class="ann-block" data-ann-block="inv:${Number(ref)}" data-ann-bid="${k}"><p class="muted">⏳ ${esc(T('Chargement…'))}</p></div>`; }
    async function fillBlock(el) {
        if (!el) return; const ref = Number(el.dataset.annBlock.split(':')[1]);
        if (kiosk()) { el.innerHTML = `<p class="muted">🔒 ${esc(T('Les annonces ne se montrent pas en consultation.'))}</p>`; return; }
        let r; try { r = await get('list', {scope: 'inv', ref}); } catch (e) { el.innerHTML = `<p class="muted">⚠️ ${esc(e.message)}</p>`; return; }
        if (r.ro) { el.innerHTML = `<p class="muted">🔒 ${esc(T('Les annonces ne se montrent pas en consultation.'))}</p>`; return; }
        el.innerHTML = `${r.annonces.length ? `<ul class="ann-blist">${r.annonces.map(a => { const n = a.places.reduce((s, p) => s + (p.replies || []).length, 0); return `<li><b>📣 ${esc(a.title || T('Annonce sans titre'))}</b><small class="muted">${esc(T('{p} endroit(s) · {n} réponse(s)', {p: a.places.length, n}))}</small><span class="ann-bact"><button type="button" class="button small secondary" data-ann-bopen="${a.id}">✎ ${esc(T('Ouvrir'))}</button><button type="button" class="button small secondary" data-ann-bwhere="${a.id}">📌 ${esc(T('Où l’ai-je publiée ?'))}</button><button type="button" class="icon-button small" data-ann-bdel="${a.id}" title="${esc(T('Supprimer cette annonce'))}" aria-label="${esc(T('Supprimer cette annonce'))}">🗑</button></span></li>`; }).join('')}</ul>` : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📣</span><span class="empty-line-text">${esc(T('Aucune annonce préparée.'))}</span></p>`}
            <button type="button" class="button small" data-ann-bnew>＋ ${esc(T('Nouvelle annonce'))}</button>`;
        el.onclick = async e => {
            const o = e.target.closest('[data-ann-bopen]'), w = e.target.closest('[data-ann-bwhere]'), d = e.target.closest('[data-ann-bdel]');
            if (e.target.closest('[data-ann-bnew]')) return open({scope: 'inv', ref, fresh: true});
            if (o) return open({scope: 'inv', ref, id: Number(o.dataset.annBopen)});
            if (w) return open({scope: 'inv', ref, id: Number(w.dataset.annBwhere), tab: 'where'});
            if (d) { try { const x = await post('delete', {id: Number(d.dataset.annBdel)}); refreshBlocks(); undoToast(T('Annonce supprimée'), {undo: async () => { await post('restore', {snapshot: x.snapshot}); refreshBlocks(); }}); } catch (er) { toast(er.message, 'error'); } }
        };
    }
    function refreshBlocks() { document.querySelectorAll('[data-ann-block]').forEach(el => fillBlock(el)); }

    /* ═════════ les portes d'entrée ═════════ */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-enq-annonce]'); if (!b) return;
        e.preventDefault(); b.closest('details')?.removeAttribute('open');
        open({scope: 'inv', ref: Number(b.dataset.enqAnnonce) || Number(A().state?.currentInvestigationId) || 0});
    });
    /** depuis l'enquête photo (heritage-enquete-photo.js : barre du haut et ⤓ Exporter) */
    const openPhoto = api => open({scope: 'ep', ref: api?.inq?.id, api});
    const button = (attrs, cls = 'button small secondary') => `<button type="button" class="${cls}" ${attrs} title="${esc(T('Une annonce complète à poster toi-même : forum de généalogie, groupe d’entraide, petite annonce'))}">📣 ${esc(T('Préparer une annonce'))}</button>`;

    ext.annonce = {open, openPhoto, blockHtml, refreshBlocks, button, photoCanvas, cardCanvas, flyerCanvas, flyerHtml,
        core: {scan, view, fmt, scrubText, RE, STRIPS, CARD}, _state: () => S, _copied: '', _lastBlob: null, _lastPhoto: null};
})();
