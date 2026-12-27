/* LCNDA — 🖌 Carte à dessiner : 📍 lieux imprécis en zones d'incertitude, et 🔎 Lire les noms écrits sur une vieille carte calée
 *  (maquette validée : docs/design/lieux-precision-ocr-homonymes.html, parties 1 et 2). Se branche sur le moteur (heritage-carte-libre.js)
 *  par ses crochets seulement : registerPlacer (les niveaux des lieux de « Ma généalogie » / « Lieux de ma famille »), filter (département
 *  et pays : pas de faux point), overlay (zones en pointillés, la liste « pas dessinés », le mot lu surligné), panel (calque image calé :
 *  « 🔎 Lire les noms de la carte »), registerTool.
 *  🔎 La lecture : le lecteur de texte livré avec l'app (assets/vendor/tesseract : tesseract.min.js, worker.min.js, et ici son moteur
 *  core/tesseract-core-lstm.wasm.js et le français lang/fra.traineddata.gz) — TOUT est lu sur l'ordinateur, rien n'est téléchargé
 *  (si un fichier manque : on le dit, on ne va pas le chercher en ligne). Une grande image est lue par morceaux (barre d'avancement,
 *  « ✕ Arrêter »). Les mots lus sont gardés DANS le calque (L.ocr : texte, confiance, cadre en pixels de l'image) : pas relu à chaque
 *  fois. Pixel → lieu : le calage (L.style.georef.m, heritage-carte-libre-sig.js). Recherche approchée : accents, vieilles écritures
 *  (y/i, ſ/s), lettres qui se confondent (n/r/u, i/l/t, c/e). « ✓ Utiliser cet endroit » : un lieu de la base SANS position prend
 *  celle du mot (précision : hameau), avec « ↶ Annuler ». Mode consultation : chercher seulement (ni lecture, ni écriture).
 *  Textes : assets/i18n/src/lieux-precision.tsv. Essai : tests/test-lieux-precision.js. API : LCNDA_EXT.lieuxCarteLibre
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const C = () => ext.carteLibre;
    const P = () => ext.lieuxPrecision;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => { try { (A().toast || console.info)(m, k); } catch (_) {} };
    const FAMILY = new Set(['famille', 'clo-genea']);
    const ck = (lon, lat) => `${Number(lon).toFixed(5)},${Number(lat).toFixed(5)}`;

    /* ═════════════ 📍 Précision : zones en pointillés, département / pays listés ═════════════ */
    const levelAt = new Map(); // « lon,lat » du lieu → niveau enregistré
    async function placer(features) {
        const ids = [...new Set(features.map(f => Number(f.properties?.place_id)).filter(x => x > 0))];
        if (!ids.length || !P()) return features;
        const lv = await P().levels(ids);
        features.forEach(f => { const id = Number(f.properties?.place_id), l = lv.get(id) || ''; if (!id || f.properties?.precise) return; const c = f.geometry?.coordinates; if (!c) return; if (l) levelAt.set(ck(c[0], c[1]), l); else levelAt.delete(ck(c[0], c[1])); });
        return features;
    }
    const perRender = new WeakMap(); // spec → {zones: [], listed: Map}
    function filter(fc, L, ctx) {
        if (!FAMILY.has(String(L?.source || '')) || !P() || !ctx?.spec) return fc;
        const box = perRender.get(ctx.spec) || {zones: [], listed: new Map()}; perRender.set(ctx.spec, box);
        if (L.visible === false) return fc;
        const keep = [];
        (fc.features || []).forEach(f => { const c = f.geometry?.type === 'Point' ? f.geometry.coordinates : null, l = c ? levelAt.get(ck(c[0], c[1])) || '' : '';
            if (l && P().isListed(l)) { const nm = String(f.properties?.place || f.properties?.name || '').slice(0, 80), k = nm + '|' + l, r = box.listed.get(k) || {name: nm, level: l, n: 0}; r.n += Number(f.properties?.n) || 1; box.listed.set(k, r); return; }
            if (l && P().isZone(l)) box.zones.push({lon: c[0], lat: c[1], level: l, name: String(f.properties?.place || f.properties?.name || '').slice(0, 80)});
            keep.push(f); });
        return keep.length === (fc.features || []).length ? fc : {...fc, features: keep};
    }
    function overlay(spec, {W, H, pr, th}) {
        let h = '';
        const box = perRender.get(spec); perRender.delete(spec);
        if (box && P()) {
            const seen = new Set();
            box.zones.forEach(z => { const k = ck(z.lon, z.lat); if (seen.has(k)) return; seen.add(k); const [x, y] = pr.p(z.lon, z.lat); if (x < -200 || y < -200 || x > W + 200 || y > H + 200) return;
                h += P().zoneSvg(x, y, P().radiusKm(z.level) * P().pxPerKm(pr, z.lon, z.lat), {level: z.level, label: `${z.name} — ${P().labelOf(z.level)}`, col: th?.acc || th?.ink || '#2f6bff', cls: 'lpr-zone-cl'}); });
            const rows = [...box.listed.values()].sort((a, b) => b.n - a.n).slice(0, 8);
            if (rows.length) {
                const lh = 15, bh = 22 + rows.length * lh, bw = Math.min(W - 20, 330), y0 = H - bh - 10, ff = 'font-family="system-ui, sans-serif"';
                h += `<g class="lpr-cl-listed" data-lpr-cl-listed="${box.listed.size}"><rect x="10" y="${y0}" width="${bw}" height="${bh}" fill="${esc(th?.bg || '#ffffff')}" fill-opacity=".9" stroke="${esc(th?.ink || '#111111')}" stroke-width="1"/>`
                    + `<text x="18" y="${y0 + 15}" ${ff} font-size="11" font-weight="700" fill="${esc(th?.ink || '#111111')}">${esc(T('Pas dessinés : connus seulement au département ou au pays'))}</text>`
                    + rows.map((r, i) => `<text x="18" y="${y0 + 15 + (i + 1) * lh}" ${ff} font-size="11" fill="${esc(th?.ink || '#111111')}">${esc(P().labelOf(r.level).split(' ')[0])} ${esc(r.name)} · ${esc(T('{n} événement(s)', {n: r.n}))}</text>`).join('') + '</g>';
            }
        }
        // 🔎 le mot lu choisi, surligné sur la carte
        const hl = OCR.hl; if (hl && (spec.layers || []).some(L => L.id === hl.lid && L.visible !== false)) { const pts = hl.ring.map(([lon, lat]) => pr.p(lon, lat)); if (pts.every(q => Number.isFinite(q[0]))) h += `<polygon class="lpr-ocr-hl" points="${pts.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="#ffd400" fill-opacity=".35" stroke="#ff5a36" stroke-width="2.5"/>`; }
        return h;
    }

    /* ═════════════ 🔎 La lecture (tesseract livré, tout en local) ═════════════ */
    const VENDOR = 'assets/vendor/tesseract/';
    const OCR = {hl: null, run: null};
    const abs = p => new URL(p, root.location?.href || 'http://localhost/').href;
    let engineP = null;
    /** le lecteur, seulement s'il est entièrement sur l'ordinateur (sinon : une erreur qui le dit ; rien n'est téléchargé) */
    function engine() {
        if (engineP) return engineP;
        engineP = (async () => {
            for (const f of ['core/tesseract-core-lstm.wasm.js', 'lang/fra.traineddata.gz', 'worker.min.js']) {
                const r = await fetch(VENDOR + f, {method: 'HEAD', credentials: 'same-origin'}).catch(() => null);
                if (!r?.ok) throw new Error(T('Le lecteur de texte n’est pas complet sur cet ordinateur ({f} manque) : rien n’est lu, rien n’est téléchargé.', {f}));
            }
            if (!root.Tesseract) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = VENDOR + 'tesseract.min.js'; s.onload = ok; s.onerror = () => ko(new Error(T('Impossible de charger le lecteur de texte.'))); document.head.appendChild(s); });
            if (!root.Tesseract) throw new Error(T('Impossible de charger le lecteur de texte.'));
            return root.Tesseract;
        })().catch(e => { engineP = null; throw e; });
        return engineP;
    }
    const TILE = 1800, OVER = 140;
    function loadImg(href) { return new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ko(new Error(T('L’image de la carte ne s’ouvre pas.'))); im.src = href; }); }
    /** lit l'image par morceaux → {w, h, words: [[texte, confiance, x0, y0, x1, y1, ligne]]} ; onProgress(0…1) ; job.cancel() */
    async function readImage(href, {onProgress = () => {}, job = {}} = {}) {
        // « ✕ Arrêter » à tout moment (même pendant le chargement) ; terminate() du lecteur ne rend jamais la main à un recognize() en cours :
        // on n'attend donc pas sa réponse (sinon la lecture restait « en cours » pour toujours et on ne pouvait plus relire)
        let worker = null, stopNow; const stopped = new Promise(ok => { stopNow = ok; });
        job.cancel = async () => { job.cancelled = true; stopNow(); try { await worker?.terminate(); } catch (_) {} };
        const Tess = await engine(), im = await loadImg(href), w = im.naturalWidth, h = im.naturalHeight;
        if (job.cancelled) return {w, h, words: [], cancelled: true};
        const tiles = []; for (let y = 0; y < h; y += TILE - OVER) { for (let x = 0; x < w; x += TILE - OVER) { tiles.push([x, y, Math.min(TILE, w - x), Math.min(TILE, h - y)]); if (x + TILE >= w) break; } if (y + TILE >= h) break; }
        let cur = 0;
        worker = await Tess.createWorker('fra', 1, {workerPath: abs(VENDOR + 'worker.min.js'), corePath: abs(VENDOR + 'core/tesseract-core-lstm.wasm.js'), langPath: abs(VENDOR + 'lang'), workerBlobURL: false, gzip: true, cacheMethod: 'none',
            logger: m => { if (m?.status === 'recognizing text') onProgress((cur + (Number(m.progress) || 0)) / tiles.length); }});
        if (job.cancelled) { try { await worker.terminate(); } catch (_) {} return {w, h, words: [], cancelled: true}; }
        const words = []; let line = 0;
        try {
            for (cur = 0; cur < tiles.length; cur++) {
                if (job.cancelled) break;
                const [tx, ty, tw, th] = tiles[cur], cv = document.createElement('canvas'); cv.width = tw; cv.height = th; cv.getContext('2d').drawImage(im, tx, ty, tw, th, 0, 0, tw, th);
                const res = await Promise.race([worker.recognize(cv), stopped]); if (job.cancelled || !res) break; const {data} = res;
                (data?.lines || []).forEach(ln => { line++; (ln.words || []).forEach(wd => { const t = String(wd.text || '').replace(/[|_]+/g, '').trim(); if (t.length < 2 || !/\p{L}/u.test(t)) return; const b = wd.bbox || {};
                    const box = [b.x0 + tx, b.y0 + ty, b.x1 + tx, b.y1 + ty];
                    // un mot lu deux fois (dans le recouvrement de deux morceaux) : gardé une fois, le plus sûr
                    const dup = words.findIndex(o => o[0] === t && Math.abs(o[2] - box[0]) < 12 && Math.abs(o[3] - box[1]) < 12);
                    const row = [t.slice(0, 60), Math.round(Number(wd.confidence) || 0), ...box.map(Math.round), line];
                    if (dup >= 0) { if (words[dup][1] < row[1]) words[dup] = row; } else words.push(row); }); });
                onProgress((cur + 1) / tiles.length);
            }
        } finally { if (!job.cancelled) { try { await worker.terminate(); } catch (_) {} } }
        return {w, h, words: words.slice(0, 4000), cancelled: !!job.cancelled};
    }

    /* ═════════════ Recherche approchée ═════════════ */
    const fold = s => String(s ?? '').toLowerCase().replace(/ſ/g, 's').replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/y/g, 'i').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const NEAR = ['nruvm', 'iltj1', 'ceo', 'sf', 'hb', 'ao'];
    const close = (a, b) => NEAR.some(g => g.includes(a) && g.includes(b));
    /** distance d'édition où les lettres qui se confondent à la lecture coûtent peu */
    function wdist(a, b) {
        const m = a.length, n = b.length; let prev = Array.from({length: n + 1}, (_, j) => j), cur = new Array(n + 1);
        for (let i = 1; i <= m; i++) { cur[0] = i; for (let j = 1; j <= n; j++) { const s = a[i - 1] === b[j - 1] ? 0 : close(a[i - 1], b[j - 1]) ? .35 : 1; cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + s); } [prev, cur] = [cur, prev]; }
        return prev[n];
    }
    const sim = (a, b) => { if (!a || !b) return 0; if (a === b) return 1; return Math.max(0, 1 - wdist(a, b) / Math.max(a.length, b.length)); };
    /** les noms lus qui ressemblent à q : [{text, conf, score, box: [x0, y0, x1, y1], exact}] (plusieurs mots d'une même ligne mis bout à bout) */
    function search(ocr, q) {
        // les mots gardés dans le fichier de la carte : on ne croit que ceux de la bonne forme (texte court, cadre en nombres), 4 000 au plus
        const W = (Array.isArray(ocr?.words) ? ocr.words : []).filter(w => Array.isArray(w) && typeof w[0] === 'string' && w[0].length <= 60 && [1, 2, 3, 4, 5].every(k => Number.isFinite(w[k]))).slice(0, 4000), fq = fold(String(q ?? '').slice(0, 80)), nq = fq ? fq.split(' ').length : 0, out = [];
        const byLine = new Map(); W.forEach(w => { const k = w[6]; (byLine.get(k) || byLine.set(k, []).get(k)).push(w); });
        byLine.forEach(list => { list.sort((a, b) => a[2] - b[2]);
            for (let i = 0; i < list.length; i++) for (let k = 1; k <= Math.min(list.length - i, Math.max(1, nq + 1)); k++) {
                const part = list.slice(i, i + k), text = part.map(w => w[0]).join(' '), ft = fold(text); if (!ft) continue;
                const score = !fq ? 1 : Math.max(sim(fq, ft), ft.includes(fq) && fq.length >= 3 ? .92 : 0);
                if (fq && score < .62) continue; if (!fq && k > 1) continue;
                out.push({text, conf: Math.round(part.reduce((t, w) => t + w[1], 0) / part.length), score, box: [Math.min(...part.map(w => w[2])), Math.min(...part.map(w => w[3])), Math.max(...part.map(w => w[4])), Math.max(...part.map(w => w[5]))], exact: ft === fq});
            } });
        out.sort((a, b) => b.score - a.score || b.conf - a.conf || b.text.length - a.text.length);
        const res = []; out.forEach(r => { if (!res.some(o => Math.abs(o.box[0] - r.box[0]) < 6 && Math.abs(o.box[1] - r.box[1]) < 6)) res.push(r); });
        return res.slice(0, 40);
    }
    /** pixel de l'image lue → [lon, lat] par le calage (l'image calée peut avoir une autre taille que celle lue) */
    function toLL(L, ocr, x, y) { const g = L.style?.georef; if (!g?.m) return null; const sx = (g.w || ocr.w) / (ocr.w || g.w), sy = (g.h || ocr.h) / (ocr.h || g.h), px = x * sx, py = y * sy; return [g.m[0] * px + g.m[1] * py + g.m[2], g.m[3] * px + g.m[4] * py + g.m[5]]; }
    const ringOf = (L, ocr, b) => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, y]) => { const c = toLL(L, ocr, x, y); return c && Number.isFinite(c[0]) && Number.isFinite(c[1]) ? c : null; });

    /* ═════════════ Le panneau « 🔎 Lire les noms de la carte » ═════════════ */
    const calees = spec => (spec.layers || []).filter(L => L.type === 'image' && L.style?.href && Array.isArray(L.style?.georef?.m));
    function dock(tool, html) {
        tool.el.querySelector('.lpr-ocr-dock')?.remove();
        const d = document.createElement('section'); d.className = 'sig-dock is-wide lpr-ocr-dock'; d.setAttribute('aria-label', T('Lire les noms de la carte'));
        d.innerHTML = `<header class="sig-dock-h"><h4>🔎 ${esc(T('Lire les noms de la carte'))}</h4><button type="button" class="cl-tb cl-x" data-lpr-ox aria-label="${esc(T('Fermer'))}">×</button></header><div class="sig-dock-b">${html}</div>`;
        (tool.el.querySelector('main.cl-canvas') || tool.el).appendChild(d);
        d.addEventListener('pointerdown', e => e.stopPropagation()); d.addEventListener('wheel', e => e.stopPropagation());
        return d;
    }
    function openOcr(tool, lid = '') {
        if (!tool) return;
        const s = tool.spec(), imgs = calees(s);
        if (!imgs.length) { toast(T('Cale d’abord une vieille carte : « 🧰 Outils » → « 🗺 Caler une vieille carte scannée… ».')); return; }
        lid = imgs.some(L => L.id === lid) ? lid : imgs.some(L => L.id === tool.sel?.()) ? tool.sel() : imgs[imgs.length - 1].id;
        const st = {lid, sel: -1, q: '', res: [], places: null};
        const L0 = () => tool.spec().layers.find(L => L.id === st.lid);
        const d = dock(tool, `<div class="clo-row"><label class="sig-inl">${esc(T('Vieille carte'))} <select data-lpr-olay>${imgs.map(L => `<option value="${esc(L.id)}"${L.id === lid ? ' selected' : ''}>${esc(L.name || T('Image'))}</option>`).join('')}</select></label></div>
            <div data-lpr-ostate></div>
            <label class="lpr-oq"><span>${esc(T('Chercher un nom'))}</span><input type="search" data-lpr-oq placeholder="${esc(T('ex. la Borie'))}" autocomplete="off"></label>
            <p class="cl-mini">${esc(T('Les noms lus approchants sont aussi proposés (vieilles écritures).'))}</p>
            <ol class="lpr-ores" data-lpr-ores aria-live="polite"></ol><div data-lpr-ouse></div>
            <p class="lpr-pc"><b>✓</b> ${esc(T('retrouver des lieux-dits disparus'))} · <i>✗</i> ${esc(T('la lecture des vieilles écritures se trompe : à vérifier d’un coup d’œil'))}</p>`);
        const stateBox = d.querySelector('[data-lpr-ostate]');
        const paintState = () => {
            const L = L0(), o = L?.ocr, run = OCR.run && OCR.run.lid === st.lid;
            if (run) { stateBox.innerHTML = `<div class="lpr-oprog"><progress max="100" value="${Math.round(OCR.run.p * 100)}" data-lpr-oprog></progress> <span data-lpr-opct>${Math.round(OCR.run.p * 100)} %</span> <button type="button" class="cl-tb" data-lpr-ostop>✕ ${esc(T('Arrêter'))}</button></div><p class="cl-mini">${esc(T('Lecture sur l’ordinateur, morceau par morceau…'))}</p>`; return; }
            stateBox.innerHTML = Array.isArray(o?.words) ? `<p class="cl-mini" data-lpr-ocount="${o.words.length}">${esc(T('{n} noms lus sur cette carte (gardés avec elle).', {n: o.words.length}))}${tool.ro ? '' : ` <button type="button" class="cl-tb" data-lpr-orun>↻ ${esc(T('Relire'))}</button>`}</p>`
                : tool.ro ? `<p class="cl-mini">${esc(T('Mode consultation : cette carte n’a pas encore été lue.'))}</p>`
                : `<p><button type="button" class="cl-tb cl-pri" data-lpr-orun>🔎 ${esc(T('Lire les noms de la carte'))}</button></p><p class="cl-mini">${esc(T('La lecture se fait sur l’ordinateur, avec l’outil de lecture de texte déjà dans l’app. Rien n’est envoyé.'))}</p>`;
        };
        const paintRes = () => {
            const L = L0(), o = L?.ocr, ul = d.querySelector('[data-lpr-ores]');
            if (!Array.isArray(o?.words)) { ul.innerHTML = ''; return; }
            st.res = search(o, st.q);
            ul.innerHTML = st.res.length ? st.res.map((r, i) => `<li class="${i === st.sel ? 'is-on' : ''}" data-lpr-oi="${i}" tabindex="0" role="button"><b>${esc(r.text)}</b> <small>${esc(T('lu à {p} %', {p: r.conf}))}${!r.exact && st.q ? ' · ' + esc(T('peut-être « {q} »', {q: st.q})) : ''}</small></li>`).join('')
                : `<li class="is-none">${esc(T('Aucun nom lu ne ressemble.'))}</li>`;
        };
        const pick = async i => {
            const L = L0(), r = st.res[i]; if (!L || !r) return; st.sel = i; paintRes();
            const ring = ringOf(L, L.ocr, r.box); if (ring.some(c => !c)) return;
            const s0 = tool.spec();
            OCR.hl = {lid: st.lid, ring};
            const lon = ring.reduce((t, c) => t + c[0], 0) / 4, lat = ring.reduce((t, c) => t + c[1], 0) / 4; st.at = [lon, lat];
            if (!tool.ro) { const bb = s0.view.bbox, dx = Math.min(bb[2] - bb[0], .08) / 2, dy = Math.min(bb[3] - bb[1], .05) / 2; s0.view.bbox = [lon - dx, lat - dy, lon + dx, lat + dy]; tool.set(s0); } else tool.redraw?.();
            // un lieu de la base sans position qui porte ce nom ?
            const use = d.querySelector('[data-lpr-ouse]'); use.innerHTML = '';
            if (tool.ro) return;
            try { const q = (st.q || r.text).trim(); const res = await A().api('lieux_precision', {unplaced: 1, q}); st.places = res.places || [];
                use.innerHTML = st.places.length ? st.places.map(p => `<p class="lpr-ouse">${esc(T('« {n} » n’a pas de coordonnées dans ta base.', {n: p.name}))} <button type="button" class="cl-tb cl-pri" data-lpr-ouse="${Number(p.id) || 0}">✓ ${esc(T('Utiliser cet endroit'))}</button> <small>${esc(T('(avec « ↶ Annuler », précision : hameau)'))}</small></p>`).join('')
                    : `<p class="cl-mini">${esc(T('Aucun lieu sans position de ce nom dans ta base.'))}</p>`; } catch (_) {}
        };
        const runOcr = async () => {
            if (tool.ro) return toast(T('Mode consultation : rien ne peut être modifié.'));
            if (OCR.run) return;
            const L = L0(); if (!L) return;
            const job = {}; OCR.run = {lid: st.lid, p: 0, job}; paintState();
            try {
                const r = await readImage(L.style.href, {job, onProgress: p => { if (!OCR.run) return; OCR.run.p = p; const pg = d.querySelector('[data-lpr-oprog]'); if (pg) { pg.value = Math.round(p * 100); d.querySelector('[data-lpr-opct]').textContent = Math.round(p * 100) + ' %'; } }});
                OCR.run = null;
                if (r.cancelled) { toast(T('Lecture arrêtée : rien n’a été gardé.')); paintState(); return; }
                const s1 = tool.spec(), L1 = s1.layers.find(x => x.id === st.lid); if (!L1) return;
                L1.ocr = {v: 1, at: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), w: r.w, h: r.h, lang: 'fra', words: r.words};
                tool.set(s1); toast(T('✓ {n} noms lus, gardés avec la carte (↶ pour revenir)', {n: r.words.length}));
            } catch (e) { OCR.run = null; toast(e.message || String(e), 'error'); }
            if (d.isConnected) { paintState(); paintRes(); }
        };
        d.addEventListener('click', async e => {
            const b = e.target.closest('button,[data-lpr-oi]'); if (!b) return;
            if (b.hasAttribute('data-lpr-ox')) { OCR.hl = null; d.remove(); tool.redraw?.(); return; }
            if (b.hasAttribute('data-lpr-orun')) return runOcr();
            if (b.hasAttribute('data-lpr-ostop')) { await OCR.run?.job?.cancel?.(); return; }
            if (b.dataset.lprOi != null) return pick(Number(b.dataset.lprOi));
            if (b.dataset.lprOuse) { const id = Number(b.dataset.lprOuse), p = (st.places || []).find(x => x.id === id); if (!p || !st.at) return;
                try { const res = (await A().api('lieux_precision_place', {}, {method: 'POST', body: {id, lat: st.at[1], lon: st.at[0], level: 'hameau'}})).result || {}; const before = res.before;
                    P()?.forget(id); b.closest('.lpr-ouse')?.remove();
                    A().undoToast?.(T('« {n} » placé d’après la vieille carte (précision : hameau)', {n: p.name}), {undo: async () => { await A().api('lieux_precision_undo', {}, {method: 'POST', body: {items: [before]}}); P()?.forget(id); },
                        redo: async () => { await A().api('lieux_precision_place', {}, {method: 'POST', body: {id, lat: st.at[1], lon: st.at[0], level: 'hameau'}}); P()?.forget(id); }});
                } catch (x) { toast(x.message || String(x), 'error'); } }
        });
        d.addEventListener('keydown', e => { const li = e.target.closest('[data-lpr-oi]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(Number(li.dataset.lprOi)); } });
        d.querySelector('[data-lpr-oq]').addEventListener('input', e => { st.q = e.target.value; st.sel = -1; paintRes(); });
        d.querySelector('[data-lpr-olay]').addEventListener('change', e => { st.lid = e.target.value; st.sel = -1; OCR.hl = null; paintState(); paintRes(); });
        paintState(); paintRes();
        return d;
    }

    /* ═════════════ Branchement ═════════════ */
    function install() {
        const CL = C(); if (!CL?.addHook || install.done) return !!install.done; install.done = true;
        CL.registerPlacer(placer);
        CL.addHook('filter', filter);
        CL.addHook('overlay', overlay);
        CL.addHook('panel', ({L, sec}) => (L?.type === 'image' && Array.isArray(L.style?.georef?.m) ? sec('lpr-ocr', '🔎 Lire les noms de la carte',
            `<p class="cl-mini">${Array.isArray(L.ocr?.words) ? esc(T('{n} noms lus sur cette carte (gardés avec elle).', {n: L.ocr.words.length})) : esc(T('Les noms écrits sur la vieille carte (hameaux, moulins, lieux-dits), lus sur l’ordinateur.'))}</p><div class="cl-row"><button type="button" class="cl-tb" data-lpr-ocr="${esc(L.id)}">🔎 ${esc(T(L.ocr?.words ? 'Chercher un nom' : 'Lire les noms de la carte'))}</button></div>`) : ''));
        CL.registerTool('lpr-ocr', {label: 'Lire les noms d’une vieille carte…', icon: '🔎', hint: 'les noms écrits sur une vieille carte calée, lus sur l’ordinateur', run: (spec, {tool} = {}) => { if (tool) openOcr(tool); return null; }});
        document.addEventListener('click', e => { const b = e.target.closest?.('[data-lpr-ocr]'); if (!b) return; const tool = C()?.current?.(); if (!tool || !tool.el.contains(b)) return; e.preventDefault(); openOcr(tool, b.dataset.lprOcr); });
        return true;
    }
    if (!install()) { document.addEventListener('lcnda:carte-libre-ready', install, {once: true}); document.addEventListener('DOMContentLoaded', () => install()); }
    ext.lieuxCarteLibre = {search, fold, sim, wdist, readImage, engine, openOcr, toLL, ringOf, placer, filter, overlay, levelAt, _ocr: OCR};
})();
