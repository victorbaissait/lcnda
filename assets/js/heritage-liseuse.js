/* LCNDA — 📖 La Liseuse d'un recueil (Documents → Recueils → « 📖 Lire ») et 🖼 la ligne de l'image à côté de chaque ligne transcrite.
 *  - ext.liseuse.open({rid, title, pages, start}) : le recueil en plein écran (Fullscreen API, sinon toute la fenêtre), page à page ou
 *    deux pages côte à côte ; ← → · clic ou toucher sur les bords · glisser du doigt · la réglette et la case du numéro de page ;
 *    zoom (molette, pincer, double-clic), déplacer en glissant ; « ↔ Largeur » / « ⤢ Page entière ».
 *    En bas « ⓘ Notes et infos » : titre, date, cote, lieux, fonds, personnes reliées, notes de la page (api onglets&op=document : le
 *    serveur y cache déjà les vivants et les fiches confidentielles en consultation ; les pages sont celles que montre la liste).
 *    📜 Transcription (afficher / masquer) : posée sur l'image ligne par ligne à la place de ses zones (transparence du texte et de
 *    l'image), ou à côté ; sans zones, le texte à côté. ⚙️ Réglages : fond, police, taille, interligne, luminosité, contraste,
 *    négatif, gris, place du panneau, barre qui se cache. « ? » : les touches. Échap : sortir. Rien ne s'y modifie (consultation : pareil).
 *  - ext.lineCrops : html(texte, zones) → les lignes numérotées avec, à côté, le morceau d'image de la zone de chaque ligne ;
 *    mount(boîte, image) : les morceaux dessinés quand ils deviennent visibles. Employé par la page du document (bloc
 *    « Transcription », option « 🖼 Voir la ligne de l'image », éteinte au départ) et par la Liseuse (texte à côté).
 *  Réglages : une seule clé, genealogie-liseuse (aussi la page retenue de chaque recueil). Essai : tests/test-liseuse.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const T = (k, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? ''));
    const KEY = 'genealogie-liseuse';
    const DEF = {bg: 'dark', bgc: '#2b2620', spread: false, fit: 'page', tr: false, trMode: 'overlay', trOp: 85, imgOp: 100, font: '', fs: 18, lh: 1.5,
        panel: 'bottom', bright: 100, contrast: 100, invert: false, gray: false, autohide: true, lineImg: false, last: {}};
    const num = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
    function prefs() {
        let v = {}; try { v = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) { v = {}; }
        if (!v || typeof v !== 'object' || Array.isArray(v)) v = {};
        const p = {...DEF, ...v};
        p.bg = ['dark', 'paper', 'white', 'custom'].includes(p.bg) || /^(fond:[a-z]{2,20}|perso:[a-z0-9]{4,24})$/.test(String(p.bg)) ? p.bg : 'dark'; // 🧩 ou un fond du catalogue commun (app-fond-partout.js)
        p.bgc = /^#[0-9a-f]{6}$/i.test(p.bgc) ? p.bgc : DEF.bgc;
        p.fit = p.fit === 'width' ? 'width' : 'page'; p.trMode = p.trMode === 'side' ? 'side' : 'overlay'; p.panel = p.panel === 'side' ? 'side' : 'bottom';
        p.trOp = num(p.trOp, 0, 100, 85); p.imgOp = num(p.imgOp, 0, 100, 100); p.fs = num(p.fs, 11, 40, 18); p.lh = num(p.lh, 1, 2.6, 1.5);
        p.bright = num(p.bright, 30, 250, 100); p.contrast = num(p.contrast, 30, 250, 100); p.font = String(p.font || '').slice(0, 120);
        ['spread', 'tr', 'invert', 'gray', 'autohide', 'lineImg'].forEach(k => { p[k] = !!p[k]; });
        p.last = p.last && typeof p.last === 'object' && !Array.isArray(p.last) ? p.last : {};
        return p;
    }
    const save = patch => { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...patch})); } catch (_) {} };

    /* ═════ 🖼 la ligne de l'image à côté de la ligne écrite ═════ */
    /** les lignes du texte, avec leur place dans le texte (s, e) : les zones de l'Atelier sont reliées à ces places */
    const linesOf = text => { const out = []; let at = 0; String(text ?? '').split('\n').forEach((l, i) => { out.push({n: i + 1, s: at, e: at + l.length, text: l.replace(/\r$/, '')}); at += l.length + 1; }); return out; };
    /** la zone [x, y, w, h, s, e] qui couvre le plus la ligne */
    const zoneOf = (l, zl) => { let best = null, bo = 0; for (const z of zl || []) { const o = Math.min(z[5], l.e) - Math.max(z[4], l.s); if (o > bo) { bo = o; best = z; } } return best; };
    const imgs = new Map();
    function imgOf(src) {
        if (!imgs.has(src)) {
            if (imgs.size > 16) imgs.delete(imgs.keys().next().value);
            imgs.set(src, new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => { imgs.delete(src); rej(new Error('image')); }; im.src = src; }));
        }
        return imgs.get(src);
    }
    /** le morceau d'image de la zone dans le canevas (un peu de marge au-dessus et au-dessous) */
    function drawCrop(cv, im, z, {width = 420, maxH = 80, filter = ''} = {}) {
        const W = im.naturalWidth, H = im.naturalHeight; if (!W || !H) return false;
        const pad = Math.round(z[3] * .15), x = Math.max(0, z[0] - 4), y = Math.max(0, z[1] - pad), w = Math.min(W - x, z[2] + 8), h = Math.min(H - y, z[3] + pad * 2);
        if (!(w > 0 && h > 0)) return false;
        const k = Math.min(width / w, maxH / h, 2), dpr = Math.min(2, window.devicePixelRatio || 1);
        cv.width = Math.max(1, Math.round(w * k * dpr)); cv.height = Math.max(1, Math.round(h * k * dpr)); cv.style.width = `${Math.round(w * k)}px`;
        cv.dataset.crop = [x, y, w, h].join(',');
        const g = cv.getContext('2d'); if (!g) return false; if (filter) g.filter = filter; g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, cv.width, cv.height);
        return true;
    }
    /** les lignes numérotées (comme la page du document) avec, pour celles qui ont une zone, une place pour leur morceau d'image */
    //  zones d'une autre page de l'acte (7e valeur : l'image) : leur image vient de pages[id] = {filename, title, n}, avec « dans l'autre image »
    function cropsHtml(text, zl, {cls = '', pages = null} = {}) {
        const zz = (zl || []).filter(z => !z[6] || pages?.[z[6]]?.filename);
        return `<div class="tx-num lcr ${cls}">${linesOf(text).map(l => { const z = zoneOf(l, zz), o = z?.[6] ? pages[z[6]] : null;
            const where = o ? (o.n ? T('Dans l’autre image (page {n})', {n: o.n}) : T('Dans l’autre image')) + (o.title ? ` : ${o.title}` : '') : '';
            return `<span class="tx-ln lcr-ln${z ? ' has-z' : ''}${o ? ' is-other' : ''}" data-n="${l.n}" data-ls="${l.s}"><span class="lcr-tx">${esc(l.text) || '​'}</span>${z ? `<span class="lcr-crop" data-lcr="${z.slice(0, 4).join(',')}" data-lcr-se="${z[4]},${z[5]}"${o ? ` data-lcr-src="media/${esc(encodeURIComponent(o.filename))}"` : ''} title="${esc(where || T('La ligne de l’image'))}">${o ? `<small class="lcr-where">🖼 ${esc(where)}</small>` : ''}<span class="lcr-cv"><canvas role="img" aria-label="${esc(where || T('La ligne de l’image'))}"></canvas></span></span>` : ''}</span>`; }).join('')}</div>`;
    }
    /** dessine les morceaux quand ils deviennent visibles (une seule lecture de l'image) */
    function mountCrops(box, src, {filter = '', width} = {}) {
        if (!box || !src) return;
        const todo = [...box.querySelectorAll('[data-lcr]:not([data-lcr-done])')]; if (!todo.length) return;
        const draw = el => { el.dataset.lcrDone = '1'; const z = el.dataset.lcr.split(',').map(Number);
            imgOf(el.dataset.lcrSrc || src).then(im => { if (drawCrop(el.querySelector('canvas'), im, z, {filter, width: width || Math.max(160, Math.min(560, (el.clientWidth || 300)))})) el.classList.add('is-drawn'); else el.hidden = true; }).catch(() => { el.hidden = true; }); };
        if (!('IntersectionObserver' in window)) { todo.forEach(draw); return; }
        const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); draw(e.target); } }), {rootMargin: '200px', scrollMargin: '200px'});
        todo.forEach(el => io.observe(el));
    }
    /* 🔦 un mot choisi (souligné) dans le texte → son cadre sur le morceau d'image d'à côté, comme dans l'Atelier (≈ d'après la place des lettres) */
    function selBoxes() {
        document.querySelectorAll('.lcr-hl').forEach(x => x.remove());
        const sel = getSelection(); if (!sel || !sel.rangeCount || sel.isCollapsed) return;
        const r = sel.getRangeAt(0), col = ext.txCtx?.wordColor?.() || '#e8590c';
        const root = (r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement)?.closest?.('.lcr') || null;
        const lines = root ? [...root.querySelectorAll('.lcr-ln.has-z')] : [...document.querySelectorAll('.lcr .lcr-ln.has-z')].filter(ln => r.intersectsNode(ln));
        for (const ln of lines) {
            if (!r.intersectsNode(ln)) continue;
            const tx = ln.querySelector('.lcr-tx'), crop = ln.querySelector('.lcr-crop'), cv = crop?.querySelector('canvas'); if (!tx || !cv?.dataset.crop) continue;
            const full = tx.textContent.replace(/\u200b/g, ''), off = (node, o) => { const q = document.createRange(); q.setStart(tx, 0); q.setEnd(node, o); return q.toString().length; };
            let a = tx.contains(r.startContainer) ? off(r.startContainer, r.startOffset) : 0, b = tx.contains(r.endContainer) ? off(r.endContainer, r.endOffset) : full.length;
            if (!tx.contains(r.startContainer) && r.comparePoint(tx, 0) > 0) continue; // la ligne est avant le choix
            while (a < b && /\s/.test(full[a])) a++; while (b > a && /\s/.test(full[b - 1])) b--; if (b <= a) continue;
            const z = crop.dataset.lcr.split(',').map(Number), [zs, ze] = crop.dataset.lcrSe.split(',').map(Number), ls = Number(ln.dataset.ls) || 0;
            const zt = full.slice(Math.max(0, zs - ls), Math.max(0, ze - ls)), lead = zt.length - zt.replace(/^\s+/, '').length, core = Math.max(1, zt.trim().length), base = Math.max(0, zs - ls) + lead;
            const f0 = Math.min(1, Math.max(0, (a - base) / core)), f1 = Math.min(1, Math.max(f0 + .02, (b - base) / core));
            const [cx, cy, cw, ch] = cv.dataset.crop.split(',').map(Number), bx = z[0] + z[2] * f0, bw = z[2] * (f1 - f0), pad = z[3] * .1;
            const hl = document.createElement('span'); hl.className = 'lcr-hl'; hl.title = T('≈ place estimée d’après la position des mots dans la ligne');
            Object.assign(hl.style, {left: `${((bx - cx) / cw * 100).toFixed(2)}%`, width: `${(bw / cw * 100).toFixed(2)}%`, top: `${((z[1] + pad - cy) / ch * 100).toFixed(2)}%`, height: `${((z[3] - 2 * pad) / ch * 100).toFixed(2)}%`, '--c': col});
            cv.parentElement.appendChild(hl);
        }
    }
    let selRaf = 0; document.addEventListener('selectionchange', () => { if (!selRaf) selRaf = requestAnimationFrame(() => { selRaf = 0; if (document.querySelector('.lcr .lcr-ln.has-z')) selBoxes(); else document.querySelectorAll('.lcr-hl').forEach(x => x.remove()); }); });
    ext.lineCrops = {html: cropsHtml, selBoxes, mount: mountCrops, linesOf, zoneOf, draw: drawCrop, on: () => prefs().lineImg, set: v => save({lineImg: !!v})};

    /* ═════ 📖 la Liseuse ═════ */
    const BGS = [['dark', 'Sombre'], ['paper', 'Papier'], ['white', 'Blanc'], ['custom', 'Couleur à choisir']];
    const BG_COL = {dark: '#1d1b18', paper: '#efe6d2', white: '#ffffff'};
    const FP = () => window.LCNDA_FOND_PARTOUT || null;
    const isImg = d => String(d.media_type || '').toLowerCase() === 'image' && d.filename;
    const srcOf = d => `media/${encodeURIComponent(d.filename)}`;
    const filterOf = p => [p.bright !== 100 ? `brightness(${p.bright}%)` : '', p.contrast !== 100 ? `contrast(${p.contrast}%)` : '', p.invert ? 'invert(1)' : '', p.gray ? 'grayscale(1)' : ''].filter(Boolean).join(' ');
    const fontStack = k => (k && window.LCNDA_FONTS?.stack ? window.LCNDA_FONTS.stack(k) : '') || '';
    const KEYS = [['← →', 'Page d’avant, page suivante'], ['Début · Fin', 'Première page, dernière page'], ['+ −', 'Zoom avant, zoom arrière'], ['0', 'Toute la page'],
        ['T', 'Afficher ou masquer la transcription'], ['I', 'Notes et infos'], ['D', 'Une page ou deux pages'], ['S', 'Réglages'], ['F', 'Plein écran'], ['?', 'Ces touches'], ['Échap', 'Sortir de la liseuse']];
    let cur = null; // une seule liseuse à la fois

    function open({rid = 0, title = '', pages = [], start = null} = {}) {
        pages = (pages || []).filter(Boolean); if (!pages.length) { A()?.toast?.(T('Ce recueil est encore vide'), 'error'); return null; }
        if (cur) cur.close();
        const N = pages.length, det = new Map(), back = document.activeElement;
        let P = prefs(), idx = 0;
        const startAt = start != null ? pages.findIndex(d => Number(d.id) === Number(start)) : -1;
        idx = startAt >= 0 ? startAt : Math.min(N - 1, Math.max(0, Number(P.last[String(rid)]) || 0));
        const root = document.createElement('div');
        root.className = 'lis'; root.tabIndex = -1; root.dataset.uiOff = '1'; // les commandes de la liseuse gardent leur forme (pas de case de nombre ajoutée à côté des réglettes)
        root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T('📖 Liseuse : {t}', {t: title || T('Recueil')}));
        root.dataset.liseuse = String(rid);
        const btn = (k, label, txt, extra = '') => `<button type="button" class="lis-b" data-lis="${k}" title="${esc(label)}" aria-label="${esc(label)}" ${extra}>${txt}</button>`;
        root.innerHTML = `<header class="lis-bar" data-lis-bar>
                ${btn('close', T('Sortir de la liseuse (Échap)'), '✕')}
                <strong class="lis-title" title="${esc(title)}">📖 ${esc(title || T('Recueil'))}</strong>
                <span class="lis-nav">${btn('prev', T('Page d’avant'), '‹')}<label class="lis-pgbox"><span class="sr-only">${esc(T('Page'))}</span><input type="number" min="1" max="${N}" value="${idx + 1}" data-lis-pgin inputmode="numeric"><span>/ ${N}</span></label>${btn('next', T('Page suivante'), '›')}</span>
                <span class="lis-tools">
                    ${btn('spread', T('Une page ou deux pages'), '▯▯', 'aria-pressed="false"')}
                    ${btn('fit', T('Largeur ou page entière'), '↔')}
                    ${btn('zout', T('Zoom arrière'), '−')}<output class="lis-zk" data-lis-zk>100 %</output>${btn('zin', T('Zoom avant'), '＋')}
                    ${btn('tr', T('Afficher ou masquer la transcription'), '📜', 'aria-pressed="false"')}
                    ${btn('set', T('Réglages de la liseuse'), '⚙', 'aria-expanded="false"')}
                    ${btn('help', T('Les touches'), '?')}
                    ${btn('fs', T('Plein écran'), '⛶')}
                </span></header>
            <div class="lis-main" data-lis-main>
                <div class="lis-stage" data-lis-stage><div class="lis-spread" data-lis-spread></div>
                    <button type="button" class="lis-edge is-prev" data-lis="prev" aria-label="${esc(T('Page d’avant'))}"><span aria-hidden="true">‹</span></button>
                    <button type="button" class="lis-edge is-next" data-lis="next" aria-label="${esc(T('Page suivante'))}"><span aria-hidden="true">›</span></button></div>
                <aside class="lis-side" data-lis-side hidden aria-label="${esc(T('Transcription'))}"></aside>
                <aside class="lis-drawer" data-lis-drawer hidden aria-label="${esc(T('Notes et infos'))}"></aside>
            </div>
            <footer class="lis-foot" data-lis-foot>
                <input type="range" min="1" max="${N}" value="${idx + 1}" step="1" data-lis-slider aria-label="${esc(T('Aller à la page'))}" ${N < 2 ? 'disabled' : ''}>
                <button type="button" class="lis-infobtn" data-lis="info" aria-expanded="false">ⓘ ${esc(T('Notes et infos'))} <span aria-hidden="true" data-lis-caret>▴</span></button>
            </footer>
            <div class="lis-pop lis-set" data-lis-set hidden role="group" aria-label="${esc(T('Réglages de la liseuse'))}"></div>
            <div class="lis-pop lis-help" data-lis-help hidden role="note"><h3>${esc(T('Les touches'))}</h3><dl>${KEYS.map(([k, l]) => `<dt><kbd>${esc(T(k))}</kbd></dt><dd>${esc(T(l))}</dd>`).join('')}</dl>
                <p class="lis-muted">${esc(T('Toucher les bords ou glisser du doigt pour tourner les pages ; pincer ou double-cliquer pour zoomer.'))}</p>${btn('help', T('Fermer'), `× ${esc(T('Fermer'))}`)}</div>`;
        document.body.appendChild(root); document.documentElement.classList.add('lis-open');
        const $ = s => root.querySelector(s), stage = $('[data-lis-stage]'), spread = $('[data-lis-spread]'), side = $('[data-lis-side]'), drawer = $('[data-lis-drawer]'), setBox = $('[data-lis-set]'), help = $('[data-lis-help]');
        const z = {k: 1, x: 0, y: 0, w: 0, h: 0};
        let fsOn = false, closed = false, idleT = 0, layoutRaf = 0;

        /* — l'aspect (fond, filtres, police) — */
        /** 🧩 le fond : un des quatre de la liseuse, ou un du catalogue commun (le dessin des tableaux, derrière les pages) */
        function paintBg(bg) {
            const cat = !!FP()?.ok(bg), c = cat ? FP().css(bg, {base: '#ffffff'}) : null;
            root.dataset.bg = cat ? 'fond' : bg; root.classList.toggle('is-fond-dark', !!c?.dark);
            root.style.setProperty('--lis-bg', cat ? c.color : bg === 'custom' ? P.bgc : '');
            root.style.backgroundImage = c && c.image !== 'none' ? c.image : ''; root.style.backgroundSize = c ? c.size : ''; root.style.backgroundRepeat = c ? c.repeat : '';
        }
        function applyLook() {
            paintBg(P.bg);
            root.style.setProperty('--lis-filter', filterOf(P) || 'none'); root.style.setProperty('--lis-img-op', String(P.imgOp / 100)); root.style.setProperty('--lis-tr-op', String(P.trOp / 100));
            root.style.setProperty('--lis-font', fontStack(P.font) || 'Georgia, "Times New Roman", serif'); root.style.setProperty('--lis-fs', `${P.fs}px`); root.style.setProperty('--lis-lh', String(P.lh));
            root.classList.toggle('is-panel-side', P.panel === 'side'); root.classList.toggle('is-autohide', P.autohide);
            const pr = (k, v) => { const b = root.querySelector(`.lis-bar [data-lis="${k}"]`); if (b) b.setAttribute('aria-pressed', String(v)); };
            pr('spread', P.spread); pr('tr', P.tr); const fb = root.querySelector('.lis-bar [data-lis="fit"]'); if (fb) { fb.textContent = P.fit === 'width' ? '⤢' : '↔'; fb.title = P.fit === 'width' ? T('Page entière') : T('Largeur'); }
        }
        const setP = patch => { save(patch); P = prefs(); applyLook(); };

        /* — les pages montrées — */
        const shown = () => { if (!P.spread || N < 2) return [idx]; const a = idx - (idx % 2); return a + 1 < N ? [a, a + 1] : [a]; };
        const step = () => (P.spread && N > 1 ? 2 : 1);
        function detail(d) {
            if (det.has(d.id)) return det.get(d.id);
            const pr = A().api('onglets', {op: 'document', id: d.id}).then(r => r.document || d).catch(() => d);
            det.set(d.id, pr); return pr;
        }
        const actsOf = d => ((d.acts || []).filter(a => String(a.body || '').trim()).length ? d.acts.filter(a => String(a.body || '').trim()).map(a => ({body: String(a.body), zl: a.zl || [], zpages: a.zpages || {}, title: a.title || ''})) : (String(d.transcription || '').trim() ? [{body: String(d.transcription), zl: [], title: ''}] : []));
        const hasZones = d => actsOf(d).some(a => a.zl.some(z => !z[6]));
        function paint() {
            P = prefs(); applyLook(); help.hidden = true;
            const ids = shown(); idx = ids[0] === idx || ids.includes(idx) ? idx : ids[0];
            root.dataset.page = String(idx + 1);
            spread.innerHTML = ids.map(i => { const d = pages[i];
                return `<div class="lis-pg${isImg(d) ? '' : ' is-file'}" data-lis-pg="${d.id}" data-lis-n="${i + 1}">${isImg(d) ? `<img src="${srcOf(d)}" alt="${esc(d.title || '')}" draggable="false" decoding="async"><div class="lis-ov" data-lis-ov></div>` : `<span class="lis-fileico" aria-hidden="true">📄</span><small>${esc(d.title || '')}</small>`}<span class="lis-pgn">${esc(T('p. {n}', {n: String(d._num || i + 1)}))}</span></div>`; }).join('');
            $('[data-lis-pgin]').value = String(idx + 1); $('[data-lis-slider]').value = String(idx + 1);
            root.querySelectorAll('[data-lis="prev"]').forEach(b => { b.disabled = ids[0] <= 0; });
            root.querySelectorAll('[data-lis="next"]').forEach(b => { b.disabled = ids[ids.length - 1] >= N - 1; });
            z.k = 1; spread.querySelectorAll('img').forEach(im => { if (!im.complete) im.addEventListener('load', () => { layout(true); overlay(); }, {once: true}); });
            layout(true);
            const L = P.last || {}; L[String(rid)] = idx; const ks = Object.keys(L); if (ks.length > 40) delete L[ks[0]]; save({last: L});
            [ids[ids.length - 1] + 1, ids[ids.length - 1] + 2, ids[0] - 1].forEach(i => { const d = pages[i]; if (d && isImg(d)) imgOf(srcOf(d)).catch(() => {}); });
            Promise.all(ids.map(i => detail(pages[i]))).then(ds => { if (closed || shown().join() !== ids.join()) return; ids.forEach((i, j) => { pages[i]._det = ds[j]; }); overlay(); paintSide(); paintDrawer(); });
            paintSide(); paintDrawer();
        }
        /* — la place des pages (ajustées à la page entière ou à la largeur), puis le zoom et le déplacement — */
        function layout(reset = false) {
            const SW = stage.clientWidth, SH = stage.clientHeight; if (!SW || !SH) return;
            const els = [...spread.querySelectorAll('.lis-pg')]; const ratio = el => { const im = el.querySelector('img'); return im?.naturalWidth ? im.naturalWidth / im.naturalHeight : .72; };
            const gap = els.length > 1 ? 6 : 0, rs = els.map(ratio), tw = rs.reduce((a, b) => a + b, 0) * 1000 + gap;
            const base = P.fit === 'width' ? (SW - 24) / tw : Math.min((SW - 24) / tw, (SH - 24) / 1000);
            els.forEach((el, i) => { el.style.width = `${Math.round(rs[i] * 1000 * base)}px`; el.style.height = `${Math.round(1000 * base)}px`; });
            z.w = tw * base; z.h = 1000 * base;
            if (reset) { z.k = 1; z.x = (SW - z.w) / 2; z.y = P.fit === 'width' && z.h > SH ? 12 : (SH - z.h) / 2; }
            clampPan(); place(); overlayFonts();
        }
        function clampPan() {
            const SW = stage.clientWidth, SH = stage.clientHeight, w = z.w * z.k, h = z.h * z.k;
            z.x = w <= SW ? (SW - w) / 2 : Math.min(12, Math.max(SW - w - 12, z.x));
            z.y = h <= SH ? (SH - h) / 2 : Math.min(12, Math.max(SH - h - 12, z.y));
        }
        function place() { spread.style.transform = `translate(${Math.round(z.x)}px, ${Math.round(z.y)}px) scale(${z.k})`; $('[data-lis-zk]').textContent = `${Math.round(z.k * 100)} %`; root.classList.toggle('is-zoomed', z.k > 1.01 || z.h > stage.clientHeight + 2); }
        function zoomAt(f, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) { const k = Math.min(8, Math.max(.5, z.k * f)); z.x = cx - (cx - z.x) * (k / z.k); z.y = cy - (cy - z.y) * (k / z.k); z.k = k; clampPan(); place(); }

        /* — 📜 la transcription posée sur l'image (une ligne à la place de sa zone) — */
        function overlay() {
            spread.querySelectorAll('[data-lis-pg]').forEach(el => {
                const ov = el.querySelector('[data-lis-ov]'), im = el.querySelector('img'); if (!ov) return;
                const d = pages.find(x => String(x.id) === el.dataset.lisPg)?._det; ov.innerHTML = '';
                if (!P.tr || P.trMode !== 'overlay' || !d || !im?.naturalWidth) return;
                const W = im.naturalWidth, H = im.naturalHeight;
                ov.innerHTML = actsOf(d).map(a => linesOf(a.body).map(l => { const zz = zoneOf(l, a.zl.filter(z => !z[6])); if (!zz || !l.text.trim()) return '';
                    return `<span class="lis-ol" data-lis-zh="${zz[3] / H}" style="left:${(zz[0] / W * 100).toFixed(3)}%;top:${(zz[1] / H * 100).toFixed(3)}%;width:${(zz[2] / W * 100).toFixed(3)}%;height:${(zz[3] / H * 100).toFixed(3)}%">${esc(l.text)}</span>`; }).join('')).join('');
            });
            overlayFonts();
        }
        function overlayFonts() { spread.querySelectorAll('.lis-ol').forEach(o => { const ph = o.closest('.lis-pg')?.clientHeight || 0; o.style.fontSize = `${Math.max(6, ph * Number(o.dataset.lisZh) * .62 * (P.fs / 18)).toFixed(1)}px`; }); }
        /* — le texte à côté (ou sans zones) — */
        function paintSide() {
            const ids = shown(), ds = ids.map(i => pages[i]._det), anyZ = ds.some(d => d && hasZones(d));
            const on = P.tr && (P.trMode === 'side' || !anyZ);
            side.hidden = !on; root.classList.toggle('has-side', on);
            if (!on) { requestAnimationFrame(() => layout(false)); return; }
            side.innerHTML = `<div class="lis-sidehead"><strong>📜 ${esc(T('Transcription'))}</strong>${P.trMode === 'overlay' && !anyZ ? `<small class="lis-muted">${esc(T('Pas de zones sur cette page : le texte à côté.'))}</small>` : ''}</div>` + ids.map((i, j) => { const d = ds[j], acts = d ? actsOf(d) : null;
                const head = ids.length > 1 ? `<h4>${esc(T('p. {n}', {n: String(pages[i]._num || i + 1)}))}</h4>` : '';
                if (!acts) return `${head}<p class="lis-muted">${esc(T('Chargement…'))}</p>`;
                if (!acts.length) return `${head}<p class="lis-muted">${esc(T('Pas de transcription pour cette page.'))}</p>`;
                return head + acts.map(a => `${a.title && acts.length > 1 ? `<h5>${esc(a.title)}</h5>` : ''}<div class="lis-txt" data-lis-txt="${pages[i].id}">${P.lineImg && a.zl.length && isImg(pages[i]) ? cropsHtml(a.body, a.zl, {pages: a.zpages}) : (ext.txAligne ? ext.txAligne.numberedHtml(a.body) : `<div class="tx-plain">${esc(a.body)}</div>`)}</div>`).join('');
            }).join('');
            side.querySelectorAll('[data-lis-txt]').forEach(b => { const d = pages.find(x => String(x.id) === b.dataset.lisTxt); if (d && isImg(d)) mountCrops(b, srcOf(d), {filter: filterOf(P)}); });
            requestAnimationFrame(() => layout(false));
        }
        /* — ⓘ Notes et infos — */
        function paintDrawer() {
            if (drawer.hidden) return;
            const ids = shown();
            drawer.innerHTML = ids.map(i => { const lite = pages[i], d = lite._det || lite, f = (k, v) => (v ? `<dt>${esc(T(k))}</dt><dd>${esc(v)}</dd>` : '');
                const ppl = (d.people || []).map(p => `<li>${esc(p.name)}${p.role ? ` <small>${esc(p.role)}</small>` : ''}</li>`).join('');
                const acts = (d.acts || []).map(a => a.title).filter(Boolean);
                return `<section class="lis-info" data-lis-info="${lite.id}"><h3>${esc(T('p. {n}', {n: String(lite._num || i + 1)}))} · ${esc(d.title || '')}</h3><dl>
                    ${f('Date', d.date_text)}${f('Cote', d.cote)}${f('Lieu', (d.places || []).map(p => p.name).join(', ') || d.place)}${f('Fonds · série', [d.service, d.series].filter(Boolean).join(' › '))}
                    ${f('Pages', d.pages)}${f('Transcription', acts.join(' · '))}${f('Relié à', (d.links || []).map(l => l.label).join(' · '))}</dl>
                    ${ppl ? `<h4>${esc(T('Personnes reliées'))}</h4><ul class="lis-ppl">${ppl}</ul>` : ''}
                    ${d.description ? `<h4>${esc(T('Notes'))}</h4><p class="lis-notes">${esc(d.description)}</p>` : ''}
                    ${!lite._det ? `<p class="lis-muted">${esc(T('Chargement…'))}</p>` : (!d.description && !ppl && !d.date_text && !d.cote ? `<p class="lis-muted">${esc(T('Pas de notes pour cette page.'))}</p>` : '')}</section>`; }).join('');
        }
        function toggleDrawer(v = drawer.hidden) {
            drawer.hidden = !v; root.classList.toggle('has-drawer', v); const b = $('.lis-foot [data-lis="info"]'); b.setAttribute('aria-expanded', String(v)); $('[data-lis-caret]').textContent = v ? '▾' : '▴';
            paintDrawer(); requestAnimationFrame(() => layout(false));
        }
        /* — ⚙️ Réglages — */
        function paintSet() {
            const rg = (k, label, a, b, s, unit = '') => `<label class="lis-rg"><span>${esc(T(label))} <output>${P[k]}${unit}</output></span><input type="range" min="${a}" max="${b}" step="${s}" value="${P[k]}" data-lis-pref="${k}"></label>`;
            const seg = (k, opts) => `<span class="lis-seg" role="radiogroup">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${String(P[k]) === String(v)}" data-lis-seg="${k}" data-v="${v}">${esc(T(l))}</button>`).join('')}</span>`;
            const ck = (k, label) => `<label class="lis-ck"><input type="checkbox" data-lis-pref="${k}" ${P[k] ? 'checked' : ''}> ${esc(T(label))}</label>`;
            const fonts = window.LCNDA_FONTS?.options ? window.LCNDA_FONTS.options(P.font, {first: T('Comme au départ (Georgia)')}) : `<option value="">Georgia</option>`;
            setBox.innerHTML = `<div class="lis-sethead"><h3>⚙️ ${esc(T('Réglages de la liseuse'))}</h3>${btn('set', T('Fermer'), '×')}</div>
                <fieldset><legend>${esc(T('Fond'))}</legend>${seg('bg', BGS)}${P.bg === 'custom' ? `<span class="lis-ck">${esc(T('Couleur'))} <span data-lis-bgc>${window.LCNDA_UI?.colorField ? '' : `<input type="color" value="${P.bgc}" data-lis-pref="bgc">`}</span></span>` : ''}
                    ${FP() ? `<div class="lcp-row">${FP().button(P.bg, {attr: 'data-lis-fond', empty: T('Plus de fonds…')})}</div>` : ''}</fieldset>
                <fieldset><legend>${esc(T('Pages'))}</legend>${seg('spread', [['false', 'Une page'], ['true', 'Deux pages']])}${seg('fit', [['page', 'Page entière'], ['width', 'Largeur']])}</fieldset>
                <fieldset><legend>📜 ${esc(T('Transcription'))}</legend>${ck('tr', 'Afficher la transcription')}${seg('trMode', [['overlay', 'Sur l’image'], ['side', 'À côté']])}
                    ${rg('trOp', 'Texte : opacité', 0, 100, 5, ' %')}${rg('imgOp', 'Image : opacité', 0, 100, 5, ' %')}${ck('lineImg', '🖼 Voir la ligne de l’image')}</fieldset>
                <fieldset><legend>${esc(T('Texte'))}</legend><label class="lis-rg"><span>${esc(T('Police'))}</span><select data-lis-pref="font">${fonts}</select></label>${rg('fs', 'Taille du texte', 11, 40, 1, ' px')}${rg('lh', 'Interligne', 1, 2.6, .1)}</fieldset>
                <fieldset><legend>${esc(T('Image'))}</legend>${rg('bright', 'Luminosité', 30, 250, 5, ' %')}${rg('contrast', 'Contraste', 30, 250, 5, ' %')}${ck('invert', 'Négatif')}${ck('gray', 'Noir et blanc')}</fieldset>
                <fieldset><legend>${esc(T('Espace de lecture'))}</legend><span class="lis-lbl">${esc(T('Notes et infos'))}</span>${seg('panel', [['bottom', 'En bas'], ['side', 'Sur le côté']])}${ck('autohide', 'Cacher la barre quand on lit')}</fieldset>
                <button type="button" class="button small secondary" data-lis="reset" title="${esc(T('Tout remettre comme au départ'))}">${esc(T('↺ Remettre comme au départ'))}</button>`;
            const slot = setBox.querySelector('[data-lis-bgc]'), UI = window.LCNDA_UI;
            if (slot && UI?.colorField) { const w = UI.colorField({value: P.bgc, compact: true}); slot.appendChild(w); w.input.addEventListener('change', () => { if (/^#[0-9a-f]{6}$/i.test(w.value)) setP({bgc: w.value.toLowerCase()}); }); }
        }
        /** 🧩 « Plus de fonds… » : la grille commune, avec les quatre fonds de la liseuse en tête */
        function openFond(anchor) {
            if (!FP()) return;
            FP().open({anchor, title: T('Fond de la liseuse'), value: P.bg, zIndex: 10200,
                extra: {label: T('Liseuse'), items: BGS.map(([k, l]) => [k, T(l), '', {img: 'none', size: 'auto', color: k === 'custom' ? P.bgc : BG_COL[k]}])},
                onPreview: v => paintBg(v || P.bg), onPick: v => { setP({bg: v}); paintSet(); }});
        }
        function toggleSet(v = setBox.hidden) { setBox.hidden = !v; root.querySelector('.lis-bar [data-lis="set"]').setAttribute('aria-expanded', String(v)); if (v) { help.hidden = true; paintSet(); setBox.querySelector('button, input, select')?.focus(); } }
        function onPref(el) {
            const k = el.dataset.lisPref; let v = el.type === 'checkbox' ? el.checked : el.value;
            if (el.type === 'range') { v = Number(v); const o = el.closest('label')?.querySelector('output'); if (o) o.textContent = `${v}${o.textContent.replace(/^[\d.]+/, '')}`; }
            setP({[k]: v});
            if (['tr', 'lineImg', 'font', 'fs', 'lh'].includes(k)) { overlay(); paintSide(); }
            if (['bright', 'contrast', 'invert', 'gray'].includes(k) && P.lineImg) paintSide();
        }

        /* — aller à une page — */
        function go(i) { const n = Math.min(N - 1, Math.max(0, i)); if (n === idx && spread.children.length) return; idx = n; paint(); }
        const next = () => { const ids = shown(); if (ids[ids.length - 1] < N - 1) go(ids[ids.length - 1] + 1); };
        const prev = () => { const ids = shown(); if (ids[0] > 0) go(ids[0] - step()); };

        /* — plein écran (sinon : toute la fenêtre, c'est déjà le cas) — */
        async function enterFs() { if (!root.requestFullscreen) return; try { await root.requestFullscreen({navigationUI: 'hide'}); fsOn = true; } catch (_) { fsOn = false; } root.classList.toggle('is-fs', fsOn); }
        async function leaveFs() { fsOn = false; if (document.fullscreenElement === root) { try { await document.exitFullscreen(); } catch (_) {} } root.classList.remove('is-fs'); }
        const onFs = () => { if (closed) return; if (!document.fullscreenElement && fsOn) { fsOn = false; close(); return; } requestAnimationFrame(() => layout(false)); };
        document.addEventListener('fullscreenchange', onFs);

        /* — la barre qui se cache — */
        const wake = () => { root.classList.remove('is-idle'); clearTimeout(idleT); if (P.autohide) idleT = setTimeout(() => { if (!setBox.hidden || !help.hidden || root.contains(document.activeElement) && document.activeElement.closest('.lis-bar, .lis-foot, .lis-pop, .lis-side, .lis-drawer')) return; root.classList.add('is-idle'); }, 2800); };
        root.addEventListener('pointermove', wake); root.addEventListener('focusin', wake);

        /* — clics — */
        root.addEventListener('click', e => {
            const s = e.target.closest('[data-lis-seg]');
            if (s) { const k = s.dataset.lisSeg; let v = s.dataset.v; if (k === 'spread') v = v === 'true'; setP({[k]: v}); paintSet(); if (k === 'spread' || k === 'fit') paint(); else { overlay(); paintSide(); toggleDrawer(!drawer.hidden); } return; }
            const fb = e.target.closest('[data-lis-fond]'); if (fb) { openFond(fb); return; }
            const b = e.target.closest('[data-lis]'); if (!b) return;
            const k = b.dataset.lis;
            if (k === 'close') close();
            else if (k === 'prev') prev();
            else if (k === 'next') next();
            else if (k === 'spread') { setP({spread: !P.spread}); paint(); }
            else if (k === 'fit') { setP({fit: P.fit === 'width' ? 'page' : 'width'}); layout(true); }
            else if (k === 'zin') zoomAt(1.25);
            else if (k === 'zout') zoomAt(1 / 1.25);
            else if (k === 'tr') { setP({tr: !P.tr}); overlay(); paintSide(); }
            else if (k === 'set') toggleSet();
            else if (k === 'help') { help.hidden = !help.hidden; if (!help.hidden) toggleSet(false); }
            else if (k === 'fs') { if (fsOn) leaveFs().then(() => layout(false)); else enterFs(); }
            else if (k === 'info') toggleDrawer();
            else if (k === 'reset') { const last = prefs().last; try { localStorage.setItem(KEY, JSON.stringify({last})); } catch (_) {} P = prefs(); paintSet(); paint(); }
        });
        root.addEventListener('input', e => { const el = e.target.closest('[data-lis-pref]'); if (el && el.type !== 'checkbox' && el.tagName !== 'SELECT') onPref(el); const sl = e.target.closest('[data-lis-slider]'); if (sl) go(Number(sl.value) - 1); });
        root.addEventListener('change', e => { const el = e.target.closest('[data-lis-pref]'); if (el && (el.type === 'checkbox' || el.tagName === 'SELECT')) onPref(el); const pi = e.target.closest('[data-lis-pgin]'); if (pi) go((Number(pi.value) || 1) - 1); });

        /* — clavier — */
        const onKey = e => {
            if (closed || FP()?.isOpen?.()) return; // la grille des fonds ouverte : ses touches à elle
            const inField = e.target.closest?.('input, select, textarea') && !e.target.matches('[type="range"], [type="checkbox"]');
            if (e.key === 'Escape') { e.preventDefault(); if (!help.hidden) help.hidden = true; else if (!setBox.hidden) toggleSet(false); else if (!drawer.hidden) toggleDrawer(false); else close(); return; }
            if (inField || e.ctrlKey || e.metaKey || e.altKey) return;
            const k = e.key, act = {ArrowRight: next, ArrowLeft: prev, PageDown: next, PageUp: prev, ' ': next, Home: () => go(0), End: () => go(N - 1), '+': () => zoomAt(1.25), '=': () => zoomAt(1.25), '-': () => zoomAt(1 / 1.25), '0': () => layout(true),
                t: () => root.querySelector('.lis-bar [data-lis="tr"]').click(), i: () => toggleDrawer(), d: () => { setP({spread: !P.spread}); paint(); }, s: () => toggleSet(), f: () => root.querySelector('.lis-bar [data-lis="fs"]').click(), '?': () => { help.hidden = !help.hidden; if (!help.hidden) toggleSet(false); }}[k.length === 1 ? k.toLowerCase() : k];
            if (e.target.matches?.('[type="range"]') && /^Arrow|^Page|^Home|^End/.test(k)) return;
            if (act) { e.preventDefault(); act(); wake(); }
        };
        document.addEventListener('keydown', onKey, true);

        /* — molette, glisser, pincer, double-clic, balayer — */
        stage.addEventListener('wheel', e => { e.preventDefault(); const r = stage.getBoundingClientRect();
            if (P.fit === 'width' && !e.ctrlKey && z.h * z.k > stage.clientHeight) { z.y -= e.deltaY; z.x -= e.deltaX; clampPan(); place(); return; }
            zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, {passive: false});
        const pts = new Map(); let g0 = null;
        stage.addEventListener('pointerdown', e => { if (e.target.closest('.lis-edge')) return; pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); stage.setPointerCapture?.(e.pointerId);
            const L = [...pts.values()]; g0 = L.length === 2 ? {d: Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y), k: z.k, x: z.x, y: z.y, mx: (L[0].x + L[1].x) / 2, my: (L[0].y + L[1].y) / 2} : {sx: e.clientX, sy: e.clientY, x: z.x, y: z.y, t: Date.now(), moved: false};
            stage.classList.add('is-dragging'); });
        stage.addEventListener('pointermove', e => { if (!pts.has(e.pointerId) || !g0) return; pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); const L = [...pts.values()];
            if (L.length === 2 && g0.d) { const r = stage.getBoundingClientRect(), d = Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y), k = Math.min(8, Math.max(.5, g0.k * d / g0.d)), cx = g0.mx - r.left, cy = g0.my - r.top;
                z.x = cx - (cx - g0.x) * (k / g0.k); z.y = cy - (cy - g0.y) * (k / g0.k); z.k = k; clampPan(); place(); return; }
            if (g0.sx == null) return; const dx = e.clientX - g0.sx, dy = e.clientY - g0.sy; if (Math.abs(dx) + Math.abs(dy) > 6) g0.moved = true;
            if (root.classList.contains('is-zoomed')) { z.x = g0.x + dx; z.y = g0.y + dy; clampPan(); place(); } });
        const up = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); stage.classList.remove('is-dragging');
            if (g0 && g0.sx != null && !pts.size) { const dx = e.clientX - g0.sx, dy = e.clientY - g0.sy;
                if (!root.classList.contains('is-zoomed') && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - g0.t < 900) { if (dx < 0) next(); else prev(); }
                else if (!g0.moved && e.pointerType !== 'mouse' && P.autohide) root.classList.toggle('is-idle'); }
            if (!pts.size) g0 = null; };
        stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
        stage.addEventListener('dblclick', e => { if (e.target.closest('.lis-edge')) return; const r = stage.getBoundingClientRect(); if (z.k > 1.05) layout(true); else zoomAt(2.5, e.clientX - r.left, e.clientY - r.top); });
        const onResize = () => { cancelAnimationFrame(layoutRaf); layoutRaf = requestAnimationFrame(() => layout(false)); };
        window.addEventListener('resize', onResize);

        function close() {
            if (closed) return; closed = true; clearTimeout(idleT); if (FP()?.isOpen?.()) FP().close();
            document.removeEventListener('keydown', onKey, true); document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('resize', onResize);
            root.hidden = true; const gone = () => root.remove();
            if (document.fullscreenElement === root && document.exitFullscreen) document.exitFullscreen().then(gone, gone); else gone(); // le plein écran quitté d'abord, puis la liseuse retirée
            document.documentElement.classList.remove('lis-open'); if (cur === api) cur = null;
            try { back?.focus?.({preventScroll: true}); } catch (_) {}
        }
        const api = {close, go, next, prev, get index() { return idx; }, get shown() { return shown(); }, root, layout, zoomAt, get zoom() { return z.k; }};
        cur = api;
        paint(); root.focus({preventScroll: true}); wake();
        enterFs();
        return api;
    }
    ext.liseuse = {open, prefs, save, current: () => cur, KEY};
})();
