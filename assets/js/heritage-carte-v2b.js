/**
 * 🗺️ Carte (outil « Carte » des Outils de modification, mode Plan du dessin vectoriel : heritage-vector-map.js) — ajouts v2b :
 *  62 ➶ flèches de flux (naissance → décès, naissance → mariage, parents → enfants, ou à la main), épaisseur selon le nombre ;
 *  63 ▣ petite carte de situation (carton) : la région, le pays ou la France autour du plan, le cadre du plan en rouge ;
 *  64 🏷 placer les noms sans chevauchement (à droite, au-dessus, à gauche, en dessous ; ↶ Annuler) ;
 *  65 ⤒ importer un GeoJSON, un GPX ou un KML (fichiers de l'ordinateur : lecteurs stricts de Cartes à dessiner, taille bornée,
 *     rien n'est exécuté) → routes, zones et symboles du plan ;
 *  66 📏 mesurer : la règle (distance, et surface dès 3 points) et Σ la sélection ; la longueur d'un objet seul existait déjà ;
 *  67 ⛰ relief : l'estompage officiel de l'IGN (BD ALTI®, Licence Ouverte 2.0, déjà dans la liste des fonds de l'app),
 *     seulement en France et avec Internet — sinon le bouton est éteint et dit pourquoi ;
 *  68 🧩 impression en plusieurs feuilles (A4 / A3, recouvrement, repères de coupe, plan d'assemblage) : ext.tiledPrint,
 *     commun avec l'Arbre décoratif ; 📐 « Améliorer dans l'atelier de mise en page » : ext.v2bToLayout.
 * Réglages : genealogie-outils-v2b (.carte, .print). Textes : assets/i18n/src/outils-v2b.tsv. Essai : tests/test-outils-v2b.js
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A()?.toast?.(...a);
    const n2 = v => Math.round((Number(v) || 0) * 100) / 100;
    const num = (v, d = 0) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : d; };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const kiosk = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || A()?.state?.kiosk); // mode consultation / invité du réseau (lecture seule)
    const PKEY = 'genealogie-outils-v2b';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(PKEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const pref = (part, d = {}) => { const p = prefs()[part]; return p && typeof p === 'object' ? {...d, ...p} : {...d}; };
    const setPref = (part, v) => { try { const p = prefs(); p[part] = {...(p[part] || {}), ...v}; localStorage.setItem(PKEY, JSON.stringify(p)); } catch (_) {} };
    const P = (x, y) => ({x: n2(x), y: n2(y), i: null, o: null});
    // la place du champ couleur commun (UI.colorField) : il est posé à l'ouverture de la fenêtre (mountColors), avec ses écouteurs
    const colorField = (name, value) => `<span data-v2b-color="${esc(name)}" data-v2b-value="${esc(value)}"><input type="color" name="${esc(name)}" value="${esc(/^#[0-9a-f]{6}$/i.test(String(value)) ? value : '#111111')}"></span>`;
    const mountColors = root => root.querySelectorAll('[data-v2b-color]').forEach(sl => { const f = UI()?.colorField?.({name: sl.dataset.v2bColor, value: sl.dataset.v2bValue, compact: true}); if (f) sl.replaceChildren(f); });
    const colorVal = (f, name, d) => { const el = f.querySelector(`[name="${name}"]`); const v = el?.value || ''; return /^#[0-9a-f]{6}$/i.test(v) ? v : d; };
    const lbl = (text, field, cls = '') => `<label class="v2b-f${cls ? ' ' + cls : ''}"><span>${esc(T(text))}</span>${field}</label>`;
    const sel = (name, list, cur) => `<select name="${esc(name)}">${list.map(([k, l]) => `<option value="${esc(k)}" ${String(cur) === String(k) ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`;

    /* ═════════ géographie : Web Mercator, comme les tuiles ═════════ */
    const mercY = lat => { const r = clamp(lat, -85, 85) * Math.PI / 180; return Math.log(Math.tan(Math.PI / 4 + r / 2)); };
    const latOfY = y => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180 / Math.PI;
    const projOf = (g, W, H) => { const yn = mercY(g.n), ys = mercY(g.s); return (lat, lon) => [(lon - g.w) / (g.e - g.w) * W, (yn - mercY(lat)) / (yn - ys) * H]; };
    const mppOf = d => { const g = d?.map?.geo; if (g && num(g.e) !== num(g.w)) { const lat = (num(g.n) + num(g.s)) / 2; return (num(g.e) - num(g.w)) * 111320 * Math.cos(lat * Math.PI / 180) / (d.w || 1); } return clamp(num(d?.map?.scale, 1), 0.001, 1e6); };
    const fmtMKm = m => m >= 1000 ? `${String(+(m / 1000).toFixed(m >= 10000 ? 1 : 2)).replace('.', ',')} km` : `${Math.round(m)} m`;
    const fmtAKm = a => a >= 1e6 ? `${String(+(a / 1e6).toFixed(2)).replace('.', ',')} km²` : a >= 1e4 ? `${String(+(a / 1e4).toFixed(2)).replace('.', ',')} ha` : `${Math.round(a)} m²`;
    // 📏 km, miles ou les deux (app-distances.js) ; sans réglage, comme avant (les entrées restent en mètres)
    const fmtM = m => (globalThis.LCNDA_DIST && Number.isFinite(m) ? globalThis.LCNDA_DIST.wrap(m / 1000, fmtMKm(m), {small: true}) : fmtMKm(m));
    const fmtA = a => (globalThis.LCNDA_DIST && Number.isFinite(a) ? globalThis.LCNDA_DIST.area(a / 1e6, fmtAKm(a)) : fmtAKm(a));
    /** l'emprise centrée sur (lat, lon), large de km, aux proportions W × H */
    function boxAround(lat, lon, km, W, H) {
        const dLon = km / (111.32 * Math.cos(lat * Math.PI / 180)), x0 = (lon - dLon / 2 + 180) / 360, x1 = (lon + dLon / 2 + 180) / 360;
        const yc = (1 - mercY(lat) / Math.PI) / 2, hy = (x1 - x0) * H / W;
        return {n: latOfY((1 - 2 * (yc - hy / 2)) * Math.PI), s: latOfY((1 - 2 * (yc + hy / 2)) * Math.PI), w: lon - dLon / 2, e: lon + dLon / 2};
    }
    /** les tuiles d'un fond de l'app (liste commune) sur l'emprise g → une image JPEG (data:) de W × H ; lève une erreur sinon */
    async function stitch(bg, g, W, H, {maxTiles = 64, maxZ = 18, png = false} = {}) {
        const X = lon => (lon + 180) / 360, Y = lat => (1 - mercY(lat) / Math.PI) / 2;
        const x0 = X(g.w), x1 = X(g.e), y0 = Y(g.n), y1 = Y(g.s), outW = clamp(W, 200, 2400);
        let z = clamp(Math.round(Math.log2(outW / ((x1 - x0) * 256))), 1, maxZ);
        const cover = zz => { const n = 2 ** zz; return (Math.floor(x1 * n) - Math.floor(x0 * n) + 1) * (Math.floor(y1 * n) - Math.floor(y0 * n) + 1); };
        while (z > 1 && cover(z) > maxTiles) z--;
        const n = 2 ** z, tx0 = Math.floor(x0 * n), tx1 = Math.floor(x1 * n), ty0 = Math.floor(y0 * n), ty1 = Math.floor(y1 * n);
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round((x1 - x0) * n * 256)); c.height = Math.max(1, Math.round((y1 - y0) * n * 256));
        const ctx = c.getContext('2d'); if (!png) { ctx.fillStyle = '#f2efe9'; ctx.fillRect(0, 0, c.width, c.height); }
        const url = (tx, ty) => (bg === 'offline' ? A().offlineTileUrl(z, tx, ty) : A().mapTileUrl ? A().mapTileUrl(bg, z, tx, ty) : '');
        let ok = 0;
        const jobs = [];
        for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) {
            if (ty < 0 || ty >= n) continue;
            const u = url(((tx % n) + n) % n, ty); if (!u) continue;
            jobs.push(new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.onload = () => { ctx.drawImage(im, (tx - x0 * n) * 256, (ty - y0 * n) * 256, 256, 256); ok++; res(); }; im.onerror = () => res(); im.src = u; }));
        }
        await Promise.all(jobs);
        if (!ok) throw new Error(T('Aucune tuile n’a pu être chargée.'));
        const out = document.createElement('canvas'); out.width = Math.round(outW); out.height = Math.max(1, Math.round(outW * H / W)); out.getContext('2d').drawImage(c, 0, 0, out.width, out.height);
        return out.toDataURL(png ? 'image/png' : 'image/jpeg', .86);
    }

    /* ═════════ 🧩 Impression en plusieurs feuilles (commun : Carte, Arbre décoratif) ═════════ */
    const SHEETS = {a4: [210, 297], a3: [297, 420]};
    /** le découpage : colonnes, rangées, taille de l'affiche (mm) ; marge non imprimable 8 mm */
    function tilePlan({w, h, sheet = 'a4', orient = 'port', cols = 2, overlap = 10}) {
        const [sw0, sh0] = SHEETS[sheet] || SHEETS.a4, [sw, sh] = orient === 'land' ? [sh0, sw0] : [sw0, sh0], m = 8, aw = sw - 2 * m, ah = sh - 2 * m, ov = clamp(num(overlap, 10), 0, Math.min(aw, ah) / 3);
        cols = clamp(Math.round(num(cols, 2)), 1, 12);
        const posterW = cols * aw - (cols - 1) * ov, posterH = posterW * h / w, rows = Math.max(1, Math.ceil((posterH - ov) / (ah - ov) - 1e-9));
        return {sw, sh, m, aw, ah, ov, cols, rows, posterW, posterH, count: cols * rows};
    }
    const colName = i => String.fromCharCode(65 + i);
    function planSvg(pl) {
        const k = 150 / Math.max(pl.cols * (pl.aw - pl.ov) + pl.ov, pl.rows * (pl.ah - pl.ov) + pl.ov);
        let s = `<rect x="0" y="0" width="${n2(pl.posterW * k)}" height="${n2(pl.posterH * k)}" fill="var(--v2b-paper,#eaf2ff)" stroke="currentColor" stroke-width="1.5"/>`;
        for (let r = 0; r < pl.rows; r++) for (let c = 0; c < pl.cols; c++) { const x = c * (pl.aw - pl.ov) * k, y = r * (pl.ah - pl.ov) * k;
            s += `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(pl.aw * k)}" height="${n2(pl.ah * k)}" fill="none" stroke="currentColor" stroke-dasharray="3 2" stroke-width=".8"/><text x="${n2(x + pl.aw * k / 2)}" y="${n2(y + pl.ah * k / 2 + 4)}" text-anchor="middle" font-size="11" fill="currentColor">${colName(c)}${r + 1}</text>`; }
        return `<svg viewBox="-4 -4 ${n2(pl.cols * (pl.aw - pl.ov) * k + pl.ov * k + 8)} ${n2(pl.rows * (pl.ah - pl.ov) * k + pl.ov * k + 8)}" class="v2b-plan" role="img" aria-label="${esc(T('Plan d’assemblage'))}">${s}</svg>`;
    }
    const blobToDataUrl = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); });
    async function inlineMedia(svg) {
        const urls = [...new Set([...svg.matchAll(/href="(media\/[^"]+)"/g)].map(m => m[1]))];
        for (const u of urls) { try { const r = await fetch(u.replace(/&amp;/g, '&'), {credentials: 'same-origin'}); if (r.ok) svg = svg.split(`href="${u}"`).join(`href="${await blobToDataUrl(await r.blob())}"`); } catch (_) {} }
        return svg;
    }
    const svgOfDoc = async doc => { const VI = ext.vectorInternals; if (!VI?.docSvg) throw new Error(T('Le dessin vectoriel n’est pas chargé.')); let svg = VI.docSvg(doc); if (window.LCNDA_FONTS?.embedSvg) { try { svg = await window.LCNDA_FONTS.embedSvg(svg); } catch (_) {} } return inlineMedia(svg); };
    function svgToCanvas(svg, W, H, bg = '#ffffff') {
        return new Promise((ok, ko) => { const img = new Image(), url = URL.createObjectURL(new Blob([String(svg).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')], {type: 'image/svg+xml'})); // un caractère de contrôle (collé d'un PDF) : image illisible
            img.onload = () => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W)); c.height = Math.max(1, Math.round(H)); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c); };
            img.onerror = () => { URL.revokeObjectURL(url); ko(new Error(T('Image impossible à fabriquer.'))); }; img.src = url; });
    }
    /** les feuilles en PDF : chaque feuille porte sa part de l'image, ses repères de coupe, la zone de recouvrement et son nom (A1, B1…) */
    async function tiledPdf({doc, title = '', plan: pl, marks = true, assembly = true, dpi = 150}) {
        const mk = ext.vectorInternals?.makePdf; if (!mk) throw new Error(T('Le fabricant de PDF n’est pas chargé.'));
        const svg = await svgOfDoc(doc), pxmm = Math.min(dpi / 25.4, 7800 / pl.posterW, 7800 / pl.posterH);
        const big = await svgToCanvas(svg, pl.posterW * pxmm, pl.posterH * pxmm, doc.bg && /^#/.test(doc.bg) ? doc.bg : '#ffffff');
        const pages = [], pt = 72 / 25.4;
        const pushPage = async c => { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); pages.push({jpeg: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height, pw: pl.sw * pt, ph: pl.sh * pt}); };
        const label = (g, text, x, y, size) => { g.font = `${Math.round(size)}px Arial, sans-serif`; g.fillStyle = '#111'; g.fillText(text, x, y); };
        if (assembly) { const c = document.createElement('canvas'); c.width = Math.round(pl.sw * pxmm); c.height = Math.round(pl.sh * pxmm); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
            const k = Math.min((pl.sw - 30) / pl.posterW, (pl.sh - 60) / pl.posterH) * pxmm, ox = (c.width - pl.posterW * k) / 2, oy = 40 * pxmm;
            label(g, title || T('Plan d’assemblage'), 15 * pxmm, 18 * pxmm, 7 * pxmm); label(g, T('{c} × {r} feuilles, recouvrement {o} mm : colle B sur A, puis 2 sur 1 (les repères se superposent).', {c: pl.cols, r: pl.rows, o: Math.round(pl.ov)}), 15 * pxmm, 28 * pxmm, 3.6 * pxmm);
            g.globalAlpha = .55; g.drawImage(big, ox, oy, pl.posterW * k, pl.posterH * k); g.globalAlpha = 1; g.strokeStyle = '#055dff'; g.lineWidth = Math.max(1, .4 * pxmm);
            for (let r = 0; r < pl.rows; r++) for (let cc = 0; cc < pl.cols; cc++) { const x = ox + cc * (pl.aw - pl.ov) * k, y = oy + r * (pl.ah - pl.ov) * k; g.strokeRect(x, y, pl.aw * k, pl.ah * k); g.font = `bold ${Math.round(6 * pxmm)}px Arial, sans-serif`; g.fillStyle = '#055dff'; g.textAlign = 'center'; g.fillText(`${colName(cc)}${r + 1}`, x + pl.aw * k / 2, y + pl.ah * k / 2); g.textAlign = 'start'; }
            await pushPage(c); }
        for (let r = 0; r < pl.rows; r++) for (let cc = 0; cc < pl.cols; cc++) {
            const c = document.createElement('canvas'); c.width = Math.round(pl.sw * pxmm); c.height = Math.round(pl.sh * pxmm); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
            const sx = cc * (pl.aw - pl.ov) * pxmm, sy = r * (pl.ah - pl.ov) * pxmm, m = pl.m * pxmm, aw = pl.aw * pxmm, ah = pl.ah * pxmm;
            g.drawImage(big, sx, sy, aw, ah, m, m, aw, ah);
            if (marks) { g.strokeStyle = '#000'; g.lineWidth = Math.max(1, .25 * pxmm); const L = 5 * pxmm;
                [[m, m], [m + aw, m], [m, m + ah], [m + aw, m + ah]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x - L, y); g.lineTo(x + L, y); g.moveTo(x, y - L); g.lineTo(x, y + L); g.stroke(); });
                g.setLineDash([2 * pxmm, 1.5 * pxmm]); g.strokeStyle = '#055dff'; const ov = pl.ov * pxmm;
                if (cc < pl.cols - 1 && ov) { g.strokeRect(m + aw - ov, m, ov, ah); } if (r < pl.rows - 1 && ov) { g.strokeRect(m, m + ah - ov, aw, ov); } g.setLineDash([]);
                label(g, `${colName(cc)}${r + 1} — ${T('colonne {c}, rangée {r}', {c: cc + 1, r: r + 1})}${title ? ` · ${title}` : ''}`.slice(0, 120), m, m - 2.4 * pxmm, 3 * pxmm);
                label(g, T('Le bord en pointillés bleus passe sous la feuille voisine.'), m, m + ah + 5 * pxmm, 2.6 * pxmm); }
            await pushPage(c);
        }
        return mk(pages, title || T('Affiche en plusieurs feuilles'), {title: title || T('Affiche en plusieurs feuilles')});
    }
    function downloadBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    const fileName = (t, d) => (A()?.safeExportFilename ? A().safeExportFilename(t || d, d) : String(t || d).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || d);
    /** 🧩 la fenêtre : feuilles, sens, largeur en feuilles, recouvrement, repères, plan d'assemblage ; l'aperçu du découpage */
    function openTiledPrint({doc, title = ''} = {}) {
        if (!doc || !(doc.w > 0) || !(doc.h > 0)) return toast(T('Rien à imprimer.'), 'error');
        const pr = pref('print', {sheet: 'a4', orient: 'port', cols: 2, overlap: 10, marks: true, assembly: true});
        ext.openDialog({eyebrow: T('IMPRESSION'), title: `🧩 ${T('Imprimer en plusieurs feuilles')}`, submitLabel: T('Fabriquer le PDF'), wide: true,
            body: `<div class="v2b-form"><p class="muted">${esc(T('Pour un grand format sans imprimante géante : le dessin est découpé en feuilles A4 ou A3 qui se recouvrent un peu, avec des repères pour les coller bout à bout. Une première page montre l’assemblage.'))}</p>
                <div class="v2b-grid">${lbl(SENS('Feuilles', 'sheets'), sel('sheet', [['a4', 'A4'], ['a3', 'A3']], pr.sheet))}${lbl('Sens des feuilles', sel('orient', [['port', 'Portrait'], ['land', 'Paysage']], pr.orient))}
                ${lbl('Feuilles en largeur', `<input type="number" name="cols" min="1" max="12" value="${esc(pr.cols)}">`)}${lbl('Recouvrement (mm)', `<input type="number" name="overlap" min="0" max="40" value="${esc(pr.overlap)}">`)}</div>
                <div class="v2b-row"><label class="checkbox-line"><input type="checkbox" name="marks" ${pr.marks ? 'checked' : ''}> ${esc(T('Repères de coupe et zone de collage'))}</label><label class="checkbox-line"><input type="checkbox" name="assembly" ${pr.assembly ? 'checked' : ''}> ${esc(T('Page du plan d’assemblage'))}</label></div>
                <div class="v2b-preview" data-v2b-plan></div><p class="muted small" data-v2b-plantxt></p></div>`,
            onOpen: dg => { const f = dg.querySelector('form'), upd = () => { const pl = tilePlan({w: doc.w, h: doc.h, sheet: f.sheet.value, orient: f.orient.value, cols: f.cols.value, overlap: f.overlap.value});
                    dg.querySelector('[data-v2b-plan]').innerHTML = planSvg(pl); dg.querySelector('[data-v2b-plantxt]').textContent = T('{n} feuilles ({c} × {r}) : l’affiche fera {w} × {h} cm.', {n: pl.count, c: pl.cols, r: pl.rows, w: String(Math.round(pl.posterW / 10)), h: String(Math.round(pl.posterH / 10))}); };
                f.addEventListener('input', upd); f.addEventListener('change', upd); upd(); },
            onSubmit: async f => {
                const o = {sheet: f.sheet.value, orient: f.orient.value, cols: clamp(Math.round(num(f.cols.value, 2)), 1, 12), overlap: clamp(num(f.overlap.value, 10), 0, 40), marks: f.marks.checked, assembly: f.assembly.checked};
                setPref('print', o); const pl = tilePlan({w: doc.w, h: doc.h, ...o});
                if (pl.count > 60) { toast(T('Trop de feuilles (60 au plus) : diminue le nombre de feuilles en largeur.'), 'error'); return false; }
                toast(T('Fabrication des feuilles…'));
                try { const blob = await tiledPdf({doc, title, plan: pl, marks: o.marks, assembly: o.assembly}); downloadBlob(blob, `${fileName(title, 'affiche')}-${pl.count}-feuilles.pdf`); toast(T('PDF prêt : {n} feuilles.', {n: pl.count})); }
                catch (e) { toast(e.message || String(e), 'error'); return false; }
            }});
    }
    ext.tiledPrint = {open: openTiledPrint, plan: tilePlan, pdf: tiledPdf};

    /* ═════════ 📐 Améliorer dans l'atelier de mise en page (commun) ═════════ */
    /** une image (data:) et un titre → une page de l'atelier : l'image dans un cadre, le titre et la légende en blocs de texte modifiables */
    async function toLayout({src, title = '', caption = '', w = 1000, h = 700}) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const land = w > h, pw = land ? 297 : 210, ph = land ? 210 : 297, mg = 12, fw = pw - 2 * mg, fh = Math.min(ph - 2 * mg - 34, fw * h / w);
        const items = [K.textItem({x: mg, y: mg, w: fw, h: 14, html: `<p data-ps="ps-title">${esc(title || T('Ma carte'))}</p>`, name: T('Titre')}),
            K.shapeItem('frame', {x: mg, y: mg + 18, w: fw, h: fh, src, srcName: title, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: T('Image')}),
            K.textItem({x: mg, y: mg + 22 + fh, w: fw, h: 12, html: `<p data-ps="ps-caption">${esc(caption || T('Légende à écrire'))}</p>`, name: T('Légende')})];
        const df = K.defaults(), th = {titleFont: df.titleFont, bodyFont: df.bodyFont, bodySize: df.bodySize, lead: df.lead, accent: df.accent, paper: df.paper};
        const doc = {type: 'lcnda-mise-en-page', version: 1, title, page: {w: pw, h: ph, facing: false, margin: {t: mg, b: mg, i: mg, o: mg}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
            swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
            masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
        await K.openEditor({id: 0, name: title || T('Ma carte'), doc});
    }
    async function docToLayout(doc, title, caption) {
        try { const svg = await svgOfDoc(doc), k = Math.min(1, 2200 / Math.max(doc.w, doc.h)), c = await svgToCanvas(svg, doc.w * k * 1.5, doc.h * k * 1.5, doc.bg && /^#/.test(doc.bg) ? doc.bg : '#ffffff');
            await toLayout({src: c.toDataURL('image/jpeg', .9), title, caption, w: doc.w, h: doc.h}); }
        catch (e) { toast(e.message || String(e), 'error'); }
    }
    ext.v2bToLayout = {image: toLayout, doc: docToLayout, svgToCanvas, svgOfDoc};

    /* ═════════ les outils de la Carte (dans l'onglet 🗺️ Plan) ═════════ */
    const FR = [-5.5, 41.2, 9.8, 51.3];
    function reliefState(d) {
        const g = d?.map?.geo;
        if (!ext.mapBackgrounds?.ign_relief) return {ok: false, why: T('Le relief officiel (IGN) n’est pas dans la liste des fonds de cette app.')};
        if (!g) return {ok: false, why: T('Situe d’abord le plan (🗺️ Fond de carte d’un lieu) : le relief se cale sur le vrai terrain.')};
        const lat = (g.n + g.s) / 2, lon = (g.w + g.e) / 2;
        if (!(lon >= FR[0] && lon <= FR[2] && lat >= FR[1] && lat <= FR[3])) return {ok: false, why: T('Le seul relief officiel et libre déjà autorisé dans l’app est celui de l’IGN : il ne couvre que la France.')};
        if (navigator.onLine === false) return {ok: false, why: T('Pas d’Internet : le relief de l’IGN se télécharge (rien n’est inventé hors ligne).')};
        return {ok: true, why: ''};
    }
    function paneHtml(m, d) {
        if (!m?.on) return '';
        const rs = reliefState(d), B = (k, icon, label, title, dis = false) => `<button type="button" class="button small secondary" data-vm2b="${k}" data-vm-cmd="v2b" title="${esc(T(title))}"${dis ? ' disabled' : ''}>${icon} ${esc(T(label))}</button>`;
        return `<div class="v2b-pane"><h4>🧭 ${esc(T('Plus d’outils de carte'))}</h4>
            <div class="vx-row v2b-wrap">${B('flows', '➶', 'Flèches de flux', 'Migrations : naissance → décès, naissance → mariage, parents → enfants, ou à la main', !m.geo)}${B('inset', '▣', 'Carte de situation', 'Une petite carte de la région ou du pays, avec le cadre du plan', !m.geo)}
            ${B('labels', '🏷', 'Placer les noms', 'Les noms des symboles se rangent pour ne pas se chevaucher')}${B('import', '⤒', 'Importer GeoJSON, GPX, KML', 'Des traces, des limites, des points : depuis un fichier de l’ordinateur')}
            ${B('measure', '📏', 'Mesurer', 'Clique des points : distance, et surface dès 3 points')}${B('measuresel', 'Σ', 'Mesurer la sélection', 'Longueurs et surfaces des objets choisis, distance entre deux')}
            ${B('relief', '⛰', 'Relief (estompage)', rs.ok ? 'L’estompage officiel de l’IGN (BD ALTI®), Licence Ouverte 2.0' : rs.why, !rs.ok)}</div>
            ${rs.ok ? '' : `<p class="muted small v2b-why" data-v2b-relief-why>⛰ ${esc(rs.why)}</p>`}
            <div class="vx-row v2b-wrap">${B('tiles', '🧩', 'Imprimer en plusieurs feuilles', 'A4 ou A3, avec recouvrement et repères de coupe')}${B('layout', '📐', 'Améliorer dans l’atelier de mise en page', 'La carte en image dans une page, avec un titre et une légende à écrire')}</div></div>`;
    }
    const geoOf = ctx => ctx.mapDoc?.geo;
    const placeObjs = (ctx, objs, key, label) => { if (!objs.length) return; ctx.ed.place(objs, key); ctx.ed.commit(label); ctx.ed.paint?.(); };

    /* 62 ➶ flèches de flux */
    function flowObjs(list, proj, {color, wmax, curve, head}) {
        const mx = Math.max(1, ...list.map(f => f.n)), out = [];
        list.forEach((f, i) => {
            const [x1, y1] = proj(f.from.lat, f.from.lon), [x2, y2] = proj(f.to.lat, f.to.lon), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy); if (L < 4) return;
            const sw = clamp(1.2 + (wmax - 1.2) * Math.sqrt(f.n / mx), .8, 40), bend = curve ? .22 : 0, cx = (x1 + x2) / 2 - dy * bend, cy = (y1 + y2) / 2 + dx * bend;
            const tx = x2 - cx, ty = y2 - cy, tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl, hl = head ? Math.min(L * .35, 6 + sw * 2.6) : 0, hw = hl * .62;
            const ex = x2 - ux * hl * .9, ey = y2 - uy * hl * .9;
            const line = {id: 'v2bf' + Date.now().toString(36) + i, type: 'svgpath', name: T('Trait'), d: `M${n2(x1)} ${n2(y1)}Q${n2(cx)} ${n2(cy)} ${n2(ex)} ${n2(ey)}`, fill: 'none', stroke: color, sw: n2(sw), cap: 'round', op: .85};
            const kids = [line];
            if (head) kids.push({id: 'v2bh' + Date.now().toString(36) + i, type: 'svgpath', name: T('Pointe'), d: `M${n2(x2)} ${n2(y2)}L${n2(x2 - ux * hl - uy * hw)} ${n2(y2 - uy * hl + ux * hw)}L${n2(x2 - ux * hl + uy * hw)} ${n2(y2 - uy * hl - ux * hw)}Z`, fill: color, stroke: 'none', sw: 0, op: .9});
            out.push({id: 'v2bg' + Date.now().toString(36) + i, type: 'group', name: `${f.from.name} → ${f.to.name} (${f.n})`.slice(0, 120), children: kids});
        });
        return out;
    }
    async function flowsDialog(ctx) {
        const g = geoOf(ctx); if (!g) return toast(T('Situe d’abord le plan : « 🗺️ Fond de carte d’un lieu ».'), 'error');
        const p0 = pref('carte', {flowMode: 'naissance_deces', flowColor: '#c0392b', flowW: 9, flowCurve: true, flowHead: true, flowMin: 1});
        const PK = window.LCNDA_PICKER || A();
        ext.openDialog({eyebrow: T('CARTE'), title: `➶ ${T('Flèches de flux')}`, submitLabel: T('Dessiner les flèches'), wide: true,
            body: `<div class="v2b-form"><p class="muted">${esc(T('Des flèches d’un lieu à un autre, plus épaisses quand plus de personnes ont fait le même chemin. Seuls les lieux qui ont des coordonnées et qui tombent sur ce plan comptent ; aucun nom n’est écrit.'))}</p>
                ${lbl('Quels chemins', sel('mode', [['naissance_deces', 'Du lieu de naissance au lieu de décès'], ['naissance_mariage', 'Du lieu de naissance au lieu de mariage'], ['parents_enfants', 'Du lieu de naissance des parents à celui des enfants'], ['manuel', 'Une flèche à la main (deux lieux)']], p0.flowMode))}
                <div class="v2b-grid" data-v2b-manual ${p0.flowMode === 'manuel' ? '' : 'hidden'}><div class="v2b-f"><span>${esc(T('De'))}</span>${PK.pickerField({name: 'v2b_from', kind: 'place'})}</div><div class="v2b-f"><span>${esc(T('Vers'))}</span>${PK.pickerField({name: 'v2b_to', kind: 'place'})}</div>${lbl('Nombre de personnes', '<input type="number" name="n" min="1" max="9999" value="1">')}</div>
                <div class="v2b-grid">${lbl('Couleur', colorField('color', p0.flowColor))}${lbl('Épaisseur la plus forte', `<input type="number" name="wmax" min="2" max="40" value="${esc(p0.flowW)}">`)}${lbl('Au moins (personnes)', `<input type="number" name="min" min="1" max="999" value="${esc(p0.flowMin)}">`)}</div>
                <div class="v2b-row"><label class="checkbox-line"><input type="checkbox" name="curve" ${p0.flowCurve ? 'checked' : ''}> ${esc(T('Flèches courbes'))}</label><label class="checkbox-line"><input type="checkbox" name="head" ${p0.flowHead ? 'checked' : ''}> ${esc(T('Pointe de flèche'))}</label></div></div>`,
            onOpen: dg => { mountColors(dg); dg.querySelector('[name=mode]').addEventListener('change', e => { dg.querySelector('[data-v2b-manual]').hidden = e.target.value !== 'manuel'; }); },
            onSubmit: async f => {
                const mode = f.mode.value, color = colorVal(f, 'color', '#c0392b'), o = {flowMode: mode, flowColor: color, flowW: clamp(num(f.wmax.value, 9), 2, 40), flowMin: clamp(Math.round(num(f.min.value, 1)), 1, 999), flowCurve: f.curve.checked, flowHead: f.head.checked};
                setPref('carte', o);
                const d = ctx.ed.doc(), proj = projOf(g, d.w, d.h), inside = p => { const [x, y] = proj(p.lat, p.lon); return x >= -d.w * .05 && x <= d.w * 1.05 && y >= -d.h * .05 && y <= d.h * 1.05; };
                let list = [];
                if (mode === 'manuel') {
                    const pick = name => { const el = f.querySelector(`.pk input[type=hidden][name="${name}"]`)?.closest('.pk') || [...f.querySelectorAll('.pk')].find(x => x.querySelector(`[name="${name}"]`)); let v = []; try { v = JSON.parse(el?.dataset.pkValue || '[]'); } catch (_) {} return Array.isArray(v) ? v[0] : null; };
                    const a = pick('v2b_from'), b = pick('v2b_to'); if (!a || !b) { UI()?.fail?.(f.querySelector('.pk'), T('Choisis les deux lieux dans la liste.')); return false; }
                    const ca = a.lat != null ? a : await (ext.placeCoords ? ext.placeCoords(a) : {}), cb = b.lat != null ? b : await (ext.placeCoords ? ext.placeCoords(b) : {});
                    if (!Number.isFinite(+ca.lat) || !Number.isFinite(+cb.lat) || ca.lat === '' || cb.lat === '') { toast(T('Un des deux lieux n’a pas encore de coordonnées.'), 'error'); return false; }
                    list = [{from: {name: String(a.name || a.title || '').replace(/\s*\(.*\)$/, ''), lat: +ca.lat, lon: +ca.lon}, to: {name: String(b.name || b.title || '').replace(/\s*\(.*\)$/, ''), lat: +cb.lat, lon: +cb.lon}, n: clamp(Math.round(num(f.n.value, 1)), 1, 9999)}];
                } else {
                    let r; try { r = await A().api('v2b_flows', {mode}); } catch (e) { toast(e.message, 'error'); return false; }
                    list = (r.flows || []).filter(x => x.n >= o.flowMin && inside(x.from) && inside(x.to)).slice(0, 150);
                    if (!list.length) { toast(T('Aucun chemin entre deux lieux de ce plan (il faut des lieux avec coordonnées, dans le cadre).'), 'error'); return false; }
                }
                const objs = flowObjs(list, proj, {color, wmax: o.flowW, curve: o.flowCurve, head: o.flowHead});
                if (!objs.length) { toast(T('Les deux lieux sont trop proches sur ce plan.'), 'error'); return false; }
                placeObjs(ctx, [{id: 'v2bL' + Date.now().toString(36), type: 'group', name: T('Flux (migrations)'), children: objs}], 'genealogie', A()?.plural ? A().plural(objs.length, T('flèche de flux'), T('flèches de flux')) : T('Flèches de flux'));
            }});
    }

    /* 63 ▣ carte de situation */
    async function insetDialog(ctx) {
        const g = geoOf(ctx); if (!g) return toast(T('Situe d’abord le plan : « 🗺️ Fond de carte d’un lieu ».'), 'error');
        const p0 = pref('carte', {insetScale: 'x12', insetPos: 'bl', insetSize: 26, insetBg: ctx.mapDoc?.bm?.bg || 'offline'});
        const bgOpts = `<option value="offline">${esc(T('Hors ligne (contours des communes)'))}</option>${A()?.mapBackgroundSelectHtml ? A().mapBackgroundSelectHtml(p0.insetBg) : ''}`;
        ext.openDialog({eyebrow: T('CARTE'), title: `▣ ${T('Carte de situation')}`, submitLabel: T('Poser la carte de situation'),
            body: `<div class="v2b-form"><p class="muted">${esc(T('Une petite carte dans un coin, qui montre où se trouve le plan : un cadre rouge marque l’endroit dessiné.'))}</p>
                <div class="v2b-grid">${lbl('Elle montre', sel('scale', [['x5', 'Les environs (5 fois plus large)'], ['x12', 'La région (12 fois plus large)'], ['x40', 'Le pays (40 fois plus large)'], ['fr', 'Toute la France']], p0.insetScale))}
                ${lbl('Coin', sel('pos', [['bl', 'En bas à gauche'], ['br', 'En bas à droite'], ['tl', 'En haut à gauche'], ['tr', 'En haut à droite']], p0.insetPos))}
                ${lbl('Taille (% de la largeur)', `<input type="number" name="size" min="12" max="45" value="${esc(p0.insetSize)}">`)}${lbl('Fond', `<select name="bg">${bgOpts}</select>`)}</div></div>`,
            onOpen: dg => { const s = dg.querySelector('[name=bg]'); if ([...s.options].some(o => o.value === p0.insetBg)) s.value = p0.insetBg; },
            onSubmit: async f => {
                const o = {insetScale: f.scale.value, insetPos: f.pos.value, insetSize: clamp(num(f.size.value, 26), 12, 45), insetBg: f.bg.value}; setPref('carte', o);
                const d = ctx.ed.doc(), w = d.w * o.insetSize / 100, h = w * .78, m = Math.min(d.w, d.h) * .03, x = /r$/.test(o.insetPos) ? d.w - w - m : m, y = /^t/.test(o.insetPos) ? m : d.h - h - m;
                const lat = (g.n + g.s) / 2, lon = (g.w + g.e) / 2, km = (g.e - g.w) * 111.32 * Math.cos(lat * Math.PI / 180);
                const big = o.insetScale === 'fr' ? (() => { const b = boxAround(46.6, 2.4, 1150, w, h); return b; })() : boxAround(lat, lon, km * num(o.insetScale.slice(1), 12), w, h);
                toast(T('Chargement de la carte…'));
                let src; try { src = await stitch(o.insetBg, big, Math.max(400, w * 1.6), Math.max(300, h * 1.6), {maxTiles: 36}); }
                catch (_) { try { src = await stitch('offline', big, Math.max(400, w * 1.6), Math.max(300, h * 1.6), {maxTiles: 36}); } catch (e2) { toast(T('Carte de situation impossible à charger.'), 'error'); return false; } }
                const pj = projOf(big, w, h), [ax, ay] = pj(g.n, g.w), [bx, by] = pj(g.s, g.e), rw = Math.max(4, bx - ax), rh = Math.max(4, by - ay);
                const id = s => 'v2bi' + s + Date.now().toString(36);
                const grp = {id: id('g'), type: 'group', name: T('Carte de situation'), children: [
                    {id: id('f'), type: 'rect', name: T('Fond du carton'), x: n2(x - 3), y: n2(y - 3), w: n2(w + 6), h: n2(h + 6), fill: '#ffffff', stroke: '#111111', sw: 2},
                    {id: id('i'), type: 'image', name: T('Carte'), src, x: n2(x), y: n2(y), w: n2(w), h: n2(h)},
                    {id: id('r'), type: 'rect', name: T('Cadre du plan'), x: n2(x + ax), y: n2(y + ay), w: n2(rw), h: n2(rh), fill: 'none', stroke: '#c0392b', sw: 2.4},
                    ...(rw < 10 ? [{id: id('p'), type: 'ellipse', name: T('Repère'), x: n2(x + ax + rw / 2 - 6), y: n2(y + ay + rh / 2 - 6), w: 12, h: 12, fill: 'none', stroke: '#c0392b', sw: 2.4}] : [])]};
                placeObjs(ctx, [grp], 'habillage', T('Carte de situation'));
            }});
    }

    /* 64 🏷 placer les noms sans chevauchement */
    function placeLabels(ctx, {hideRest = false} = {}) {
        const d = ctx.ed.doc(), syms = [], fixed = [];
        const walk = arr => (arr || []).forEach(o => { if (o.hidden) return; if (o.children) walk(o.children);
            if (o.type === 'msym' && o.map && String(o.map.name || '').trim() && o.map.label !== false) syms.push(o);
            else if (o.type === 'msym') fixed.push({x: num(o.x), y: num(o.y), w: num(o.w), h: num(o.h)});
            if (o.type === 'text' && o.map?.k) { const s = num(o.size, 14), w = String(o.text || '').length * s * .58; fixed.push({x: num(o.x) - (o.align === 'middle' ? w / 2 : 0), y: num(o.y) - s, w, h: s * 1.2}); } });
        walk(d.objs);
        if (!syms.length) return toast(T('Aucun symbole avec un nom sur ce plan.'), 'error');
        syms.forEach(o => fixed.push({x: num(o.x), y: num(o.y), w: num(o.w), h: num(o.h)}));
        const boxOf = (o, pos) => { const s = clamp(num(o.map.ls, 11), 5, 80), tw = String(o.map.name).length * s * .56, x = num(o.x), y = num(o.y), w = num(o.w), h = num(o.h);
            return pos === 'below' ? {x: x + w / 2 - tw / 2, y: y + h + s * .15, w: tw, h: s * 1.1} : pos === 'above' ? {x: x + w / 2 - tw / 2, y: y - s * 1.3, w: tw, h: s * 1.1} : pos === 'left' ? {x: x - s * .4 - tw, y: y + h / 2 - s * .7, w: tw, h: s * 1.1} : {x: x + w + s * .4, y: y + h / 2 - s * .7, w: tw, h: s * 1.1}; };
        const over = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
        const outside = b => Math.max(0, -b.x) * b.h + Math.max(0, b.x + b.w - d.w) * b.h + Math.max(0, -b.y) * b.w + Math.max(0, b.y + b.h - d.h) * b.w;
        const before = syms.map(o => ({o, lpos: o.map.lpos, label: o.map.label})), placed = [];
        const rank = o => (o.map.k === 'dot_city' ? 0 : o.map.k === 'dot_village' ? 1 : 2) * 100 - num(o.map.ls, 11);
        let moved = 0, clash = 0;
        [...syms].sort((a, b) => rank(a) - rank(b)).forEach(o => {
            let best = null;
            ['right', 'above', 'left', 'below'].forEach((pos, i) => { const b = boxOf(o, pos); let cost = outside(b) * 2 + i * .5; fixed.forEach(f => { if (!(f.x === num(o.x) && f.y === num(o.y))) cost += over(b, f) * 1.5; }); placed.forEach(p => { cost += over(b, p) * 3; }); if (!best || cost < best.cost) best = {pos, b, cost}; });
            if (hideRest && best.cost > best.b.w * best.b.h * .3) { o.map.label = false; clash++; return; }
            if (best.cost > 2) clash++;
            if ((o.map.lpos || 'right') !== best.pos) moved++;
            o.map.lpos = best.pos; placed.push(best.b);
        });
        ctx.ed.commit(T('Noms placés')); ctx.ed.paint?.();
        const msg = T('{m} nom(s) déplacé(s) sur {n} ; {c} se touchent encore.', {m: moved, n: syms.length, c: clash});
        if (A()?.undoToast) A().undoToast(msg, {undo: () => { before.forEach(b => { b.o.map.lpos = b.lpos; if (b.label === undefined) delete b.o.map.label; else b.o.map.label = b.label; }); ctx.ed.commit(T('Noms remis')); ctx.ed.paint?.(); }}); else toast(msg);
        return {moved, clash, total: syms.length};
    }
    function labelsDialog(ctx) {
        ext.openDialog({eyebrow: T('CARTE'), title: `🏷 ${T('Placer les noms')}`, submitLabel: T('Placer les noms'),
            body: `<div class="v2b-form"><p class="muted">${esc(T('Chaque nom de symbole essaie la droite, le dessus, la gauche puis le dessous, et prend la place où il gêne le moins (les villes d’abord). Les noms de rues et de lieux écrits à la main ne bougent pas.'))}</p>
                <label class="checkbox-line"><input type="checkbox" name="hide"> ${esc(T('Cacher les noms qui ne tiennent nulle part'))}</label></div>`,
            onSubmit: f => { placeLabels(ctx, {hideRest: f.hide.checked}); }});
    }

    /* 65 ⤒ importer GeoJSON, GPX, KML */
    const MAXB = 10 * 1048576, MAXF = 3000, MAXP = 800;
    const thin = pts => { if (pts.length <= MAXP) return pts; const k = Math.ceil(pts.length / MAXP), out = pts.filter((_, i) => i % k === 0); if (out.at(-1) !== pts.at(-1)) out.push(pts.at(-1)); return out; };
    async function importDialog(ctx) {
        const VM = ext.vectorMap, CO = ext.carteLibreOutils;
        if (!CO?.readFile) return toast(T('Le lecteur de fichiers de cartes n’est pas chargé.'), 'error');
        const p0 = pref('carte', {impLine: 'track', impZone: 'field', impSym: 'pin', impNames: true});
        ext.openDialog({eyebrow: T('CARTE'), title: `⤒ ${T('Importer GeoJSON, GPX, KML')}`, submitLabel: T('Importer sur le plan'), wide: true,
            body: `<div class="v2b-form"><p class="muted">${esc(T('Le fichier est lu sur cet ordinateur, rien n’est envoyé ni exécuté : traces GPX, limites et points d’un GeoJSON ou d’un KML deviennent des routes, des zones et des symboles du plan, modifiables. 10 Mo et 3 000 éléments au plus.'))}</p>
                ${lbl('Fichier', '<input type="file" name="file" accept=".geojson,.json,.gpx,.kml,.kmz,application/geo+json,application/gpx+xml,application/vnd.google-earth.kml+xml">')}
                <div class="v2b-grid">${lbl('Les lignes deviennent', sel('line', (VM?.LINES || []).map(l => [l[0], l[1]]), p0.impLine))}${lbl('Les surfaces deviennent', sel('zone', (VM?.ZONES || []).map(z => [z[0], z[1]]), p0.impZone))}${lbl('Les points deviennent', sel('sym', (VM?.SYMS || []).filter(s => s[0]).slice(0, 40).map(s => [s[0], s[1]]), p0.impSym))}</div>
                <label class="checkbox-line"><input type="checkbox" name="names" ${p0.impNames ? 'checked' : ''}> ${esc(T('Écrire les noms (s’il y en a dans le fichier)'))}</label></div>`,
            onSubmit: async f => {
                const file = f.file.files?.[0]; if (!file) { UI()?.fail?.(f.file, T('Choisis un fichier.')); return false; }
                if (file.size > MAXB) { toast(T('Fichier trop gros ({n} Mo au plus).', {n: 10}), 'error'); return false; }
                if (!/\.(geo)?json$|\.gpx$|\.kmz?$/i.test(file.name)) { toast(T('Seuls les fichiers GeoJSON, GPX et KML sont lus ici.'), 'error'); return false; }
                const o = {impLine: f.line.value, impZone: f.zone.value, impSym: f.sym.value, impNames: f.names.checked}; setPref('carte', o);
                let sets; try { sets = await CO.readFile(file.name, new Uint8Array(await file.arrayBuffer())); } catch (e) { toast(e.message || String(e), 'error'); return false; }
                const feats = (sets || []).flatMap(s => s.fc?.features || []).slice(0, MAXF); if (!feats.length) { toast(T('Aucun élément de carte dans ce fichier.'), 'error'); return false; }
                return addFeatures(ctx, feats, o, file.name) ? undefined : false;
            }});
    }
    function addFeatures(ctx, feats, o, fname = '') {
        const d = ctx.ed.doc(), m = ctx.mapDoc; let g = m.geo;
        if (!g) { // un plan pas encore situé : il se cale sur les données (avec une marge)
            let w = 180, e = -180, s = 90, n = -90; const eat = c => { if (Array.isArray(c[0])) c.forEach(eat); else { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]); } };
            feats.forEach(f => Array.isArray(f.geometry?.coordinates) && eat(f.geometry.coordinates)); if (!(e > w) && !(n > s)) { e = w + .01; n = s + .01; }
            const lat = (n + s) / 2, lon = (w + e) / 2, km = Math.max((e - w) * 111.32 * Math.cos(lat * Math.PI / 180), (n - s) * 110.6 * d.w / d.h, .2) * 1.16;
            g = {...boxAround(lat, lon, km, d.w, d.h), lat, lon, name: String(fname).replace(/\.[^.]+$/, '').slice(0, 80)}; m.geo = g; m.on = true;
        }
        const proj = projOf(g, d.w, d.h), uid = () => (ctx.ed.uid ? ctx.ed.uid() : 'v2b' + Math.random().toString(36).slice(2));
        const lineK = (ext.vectorMap?.LINES || []).find(l => l[0] === o.impLine) || ['track', '', 3, '', 'routes'], zoneK = (ext.vectorMap?.ZONES || []).find(z => z[0] === o.impZone) || ['field', '', '', 'vegetation'];
        const by = {routes: [], vegetation: [], genealogie: []}, layerL = lineK[4] || 'routes', layerZ = zoneK[3] || 'vegetation';
        by[layerL] = by[layerL] || []; by[layerZ] = by[layerZ] || [];
        const nameOf = p => String(p?.name ?? p?.nom ?? p?.NOM ?? p?.title ?? p?.label ?? '').trim().slice(0, 80);
        let made = 0; const push = (list, obj) => { if (made < MAXF) { list.push(obj); made++; } }; // 3 000 objets au plus (les multi-lignes et multi-zones comptent chaque partie)
        feats.forEach(f => { const gm = f.geometry, nm = o.impNames ? nameOf(f.properties) : ''; if (!gm || !Array.isArray(gm.coordinates) || made >= MAXF) return;
            const pts = ring => thin(ring.map(c => proj(c[1], c[0]))).map(([x, y]) => P(x, y));
            if (gm.type === 'Point') { const [x, y] = proj(gm.coordinates[1], gm.coordinates[0]), s = 20; push(by.genealogie, {id: uid(), type: 'msym', name: nm || T('Point'), x: n2(x - s / 2), y: n2(o.impSym === 'pin' ? y - s : y - s / 2), w: s, h: s, map: {k: o.impSym, name: nm, label: !!nm, lpos: 'right', ls: 11}}); }
            else if (gm.type === 'LineString' || gm.type === 'MultiLineString') (gm.type === 'LineString' ? [gm.coordinates] : gm.coordinates).forEach(ln => { if (ln.length < 2) return; push(by[layerL], {id: uid(), type: 'path', name: nm || T('Trace'), pts: pts(ln), closed: false, fill: 'none', stroke: 'none', sw: 0, map: {k: lineK[0], w: lineK[2], name: nm, label: !!nm, smooth: false}}); });
            else if (gm.type === 'Polygon' || gm.type === 'MultiPolygon') (gm.type === 'Polygon' ? [gm.coordinates] : gm.coordinates).forEach(pg => { const r = pg?.[0]; if (!r || r.length < 4) return; push(by[layerZ], {id: uid(), type: 'path', name: nm || T('Zone'), pts: pts(r.slice(0, -1)), closed: true, fill: 'none', stroke: 'none', sw: 0, map: {k: zoneK[0], name: nm, label: !!nm}}); }); });
        let total = 0; Object.entries(by).forEach(([k, list]) => { if (list.length) { ctx.ed.place(list, k); total += list.length; } });
        if (!total) { toast(T('Aucun élément de carte dans ce fichier.'), 'error'); return false; }
        ctx.ed.commit(T('{n} élément(s) importé(s)', {n: total})); ctx.ed.paint?.(); toast(T('{n} élément(s) importé(s)', {n: total})); return true;
    }

    /* 66 📏 mesurer */
    const lenOf = pts => pts.reduce((a, q, i) => i ? a + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0, 0);
    const areaOf = pts => Math.abs(pts.reduce((a, q, i) => { const r = pts[(i + 1) % pts.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
    let ruler = null;
    function stopRuler() { if (!ruler) return; ruler.off(); ruler = null; }
    function startRuler(ctx) {
        stopRuler();
        const dlg = ctx.ed.dlg, svgEl = dlg?.querySelector('[data-vx-svg]'), world = dlg?.querySelector('[data-vx-world]'); if (!svgEl || !world) return toast(T('Ouvre d’abord le plan.'), 'error');
        const d = ctx.ed.doc(), mpp = mppOf(d), pts = []; let hover = null;
        const NS = 'http://www.w3.org/2000/svg', g = document.createElementNS(NS, 'g'); g.setAttribute('data-v2b-ruler', ''); g.setAttribute('pointer-events', 'none');
        const box = document.createElement('div'); box.className = 'v2b-ruler'; box.setAttribute('role', 'status');
        (dlg.querySelector('[data-vx-stage]') || dlg).appendChild(box);
        const toDoc = e => { const m = world.getScreenCTM(); if (!m) return [0, 0]; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; };
        const draw = () => { if (!g.isConnected) world.appendChild(g); const all = hover ? [...pts, hover] : pts, k = 1 / Math.max(.05, world.getCTM()?.a || 1);
            g.innerHTML = all.length ? `<path d="M${all.map(p => `${n2(p[0])} ${n2(p[1])}`).join('L')}${pts.length > 2 && !hover ? 'Z' : ''}" fill="${all.length > 2 ? 'rgba(5,93,255,.12)' : 'none'}" stroke="#055dff" stroke-width="${n2(2 * k)}" stroke-dasharray="${n2(6 * k)} ${n2(4 * k)}"/>${all.map(p => `<circle cx="${n2(p[0])}" cy="${n2(p[1])}" r="${n2(4 * k)}" fill="#fff" stroke="#055dff" stroke-width="${n2(1.5 * k)}"/>`).join('')}` : '';
            const L = lenOf(all) * mpp, Ar = all.length > 2 ? areaOf(all) * mpp * mpp : 0;
            box.innerHTML = `<b>📏 ${esc(T('Distance'))} : ${esc(fmtM(L))}</b>${Ar ? ` · ${esc(T('Surface'))} : <b>${esc(fmtA(Ar))}</b>` : ''}<br><small>${esc(T('Clique des points ; double-clic ou Entrée pour finir, Échap pour quitter.'))}</small>${d.map?.geo ? '' : `<br><small class="muted">${esc(T('(échelle à régler)'))}</small>`}
                <span class="v2b-ruler-acts"><button type="button" class="button small secondary" data-v2b-keep ${pts.length > 1 ? '' : 'disabled'}>📌 ${esc(T('Garder sur la carte'))}</button><button type="button" class="button small secondary" data-v2b-stop>${esc(T('Fermer'))}</button></span>`; };
        const keep = () => { if (pts.length < 2) return; const L = lenOf(pts) * mpp, Ar = pts.length > 2 ? areaOf(pts) * mpp * mpp : 0, last = pts.at(-1), uid = () => (ctx.ed.uid ? ctx.ed.uid() : 'v2bm' + Math.random().toString(36).slice(2));
            const grp = {id: uid(), type: 'group', name: T('Mesure'), children: [{id: uid(), type: 'path', name: T('Mesure'), pts: pts.map(p => P(p[0], p[1])), closed: pts.length > 2 && Ar > 0, fill: 'none', stroke: '#055dff', sw: 2, dash: 'dash'},
                {id: uid(), type: 'text', name: T('Mesure'), text: Ar ? `${fmtM(L)} · ${fmtA(Ar)}` : fmtM(L), x: n2(last[0] + 6), y: n2(last[1] - 6), size: 13, font: 'Arial', fill: '#055dff', halo: '#ffffff', sw: 0}]};
            ctx.ed.place([grp], 'habillage'); ctx.ed.commit(T('Mesure gardée')); stopRuler(); };
        const down = e => { if (e.button !== 0 || e.target.closest?.('.v2b-ruler')) return; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
        const click = e => { if (e.target.closest?.('.v2b-ruler')) return; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); if (e.detail > 1) { hover = null; draw(); return; } pts.push(toDoc(e)); draw(); };
        const move = e => { if (!pts.length) return; hover = toDoc(e); draw(); };
        const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stopRuler(); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); hover = null; draw(); } };
        const boxClick = e => { if (e.target.closest('[data-v2b-keep]')) keep(); else if (e.target.closest('[data-v2b-stop]')) stopRuler(); };
        svgEl.addEventListener('pointerdown', down, true); svgEl.addEventListener('mousedown', down, true); svgEl.addEventListener('click', click, true); svgEl.addEventListener('pointermove', move, true); dlg.addEventListener('keydown', key, true); box.addEventListener('click', boxClick);
        svgEl.classList.add('v2b-measuring');
        ruler = {pts, keep, off: () => { svgEl.removeEventListener('pointerdown', down, true); svgEl.removeEventListener('mousedown', down, true); svgEl.removeEventListener('click', click, true); svgEl.removeEventListener('pointermove', move, true); dlg.removeEventListener('keydown', key, true); svgEl.classList.remove('v2b-measuring'); g.remove(); box.remove(); }};
        draw();
    }
    function measureSelection(ctx) {
        const d = ctx.ed.doc(), mpp = mppOf(d), list = (ctx.ed.selObjs?.() || []).filter(Boolean);
        if (!list.length) return toast(T('Choisis d’abord un ou plusieurs objets (outil Sélection).'), 'error');
        const VI = ext.vectorInternals; let len = 0, area = 0;
        const ptsOf = o => (Array.isArray(o.pts) ? o.pts.map(q => [num(q.x), num(q.y)]) : null);
        list.forEach(o => { const p = ptsOf(o); if (p && p.length > 1) { len += lenOf(o.closed ? [...p, p[0]] : p); if (o.closed && p.length > 2) area += areaOf(p); } else if (o.type === 'rect' || o.type === 'msym') area += num(o.w) * num(o.h); });
        const c = o => { const b = VI?.box ? VI.box(o) : {x: num(o.x), y: num(o.y), w: num(o.w), h: num(o.h)}; return [b.x + b.w / 2, b.y + b.h / 2]; };
        const gap = list.length >= 2 ? Math.hypot(c(list[0])[0] - c(list[1])[0], c(list[0])[1] - c(list[1])[1]) * mpp : 0;
        const parts = [T('{n} objet(s)', {n: list.length}), len ? T('longueur : {v}', {v: fmtM(len * mpp)}) : '', area ? T('surface : {v}', {v: fmtA(area * mpp * mpp)}) : '', gap ? T('entre les deux premiers : {v}', {v: fmtM(gap)}) : ''].filter(Boolean);
        toast(`Σ ${parts.join(' · ')}${d.map?.geo ? '' : ` ${T('(échelle à régler)')}`}`);
        return {len: len * mpp, area: area * mpp * mpp, gap};
    }

    /* 67 ⛰ relief */
    function reliefDialog(ctx) {
        const d = ctx.ed.doc(), rs = reliefState(d); if (!rs.ok) return toast(rs.why, 'error');
        const src = ext.fondsLibres?.FONDS?.find(f => f.key === 'ign_relief'), p0 = pref('carte', {reliefOp: 45});
        const link = src?.source ? (UI()?.extLink ? UI().extLink(src.source, src.sourceLabel || src.source) : `<a href="${esc(src.source)}" target="_blank" rel="noopener">↗ ${esc(src.sourceLabel || src.source)}</a>`) : '';
        ext.openDialog({eyebrow: T('CARTE'), title: `⛰ ${T('Relief (estompage)')}`, submitLabel: T('Poser le relief'),
            body: `<div class="v2b-form"><p class="muted">${esc(T('L’ombrage du relief vient de l’IGN (BD ALTI®), une donnée officielle et libre (Licence Ouverte 2.0), déjà dans la liste des fonds de l’app. Il se pose dans le calque « Relief », sous le dessin, avec sa mention de source.'))}</p>
                <p class="small">${esc(src?.attr || '© IGN — Géoplateforme, estompage (BD ALTI®) · Licence Ouverte 2.0')} ${link}</p>
                ${lbl('Opacité (%)', `<input type="range" name="op" min="15" max="90" value="${esc(p0.reliefOp)}">`)}</div>`,
            onSubmit: async f => {
                const op = clamp(num(f.op.value, 45), 15, 90); setPref('carte', {reliefOp: op}); const g = d.map.geo;
                toast(T('Chargement du relief…'));
                let img; try { img = await stitch('ign_relief', g, Math.min(2400, d.w * 1.4), Math.min(2400, d.w * 1.4) * d.h / d.w, {maxZ: 15, maxTiles: 64}); }
                catch (e) { toast(T('Le relief de l’IGN n’a pas pu être chargé (réseau, ou le site refuse la copie) : rien n’a été inventé.'), 'error'); return false; }
                const uid = () => (ctx.ed.uid ? ctx.ed.uid() : 'v2br' + Math.random().toString(36).slice(2));
                const attr = String(src?.attr || '© IGN — Géoplateforme, estompage (BD ALTI®) · Licence Ouverte 2.0');
                ctx.ed.place([{id: uid(), type: 'image', name: T('Relief (estompage IGN)'), src: img, x: 0, y: 0, w: d.w, h: d.h, op: n2(op / 100), locked: true}], 'relief');
                ctx.ed.place([{id: uid(), type: 'text', name: T('Source du relief'), text: attr, x: n2(d.w - 8), y: n2(d.h - 8), size: n2(Math.max(7, d.w / 140)), font: 'Arial', align: 'end', fill: '#333333', halo: '#ffffff', sw: 0}], 'habillage');
                ctx.ed.commit(T('Relief posé')); ctx.ed.paint?.();
            }});
    }

    function run(k, ctx) {
        if (k === 'flows') return flowsDialog(ctx);
        if (k === 'inset') return insetDialog(ctx);
        if (k === 'labels') return labelsDialog(ctx);
        if (k === 'import') return importDialog(ctx);
        if (k === 'measure') return startRuler(ctx);
        if (k === 'measuresel') return measureSelection(ctx);
        if (k === 'relief') return reliefDialog(ctx);
        if (k === 'tiles') return openTiledPrint({doc: JSON.parse(JSON.stringify(ctx.ed.doc())), title: ctx.ed.name?.() || T('Ma carte')});
        if (k === 'layout') return docToLayout(JSON.parse(JSON.stringify(ctx.ed.doc())), ctx.ed.name?.() || T('Ma carte'), ctx.mapDoc?.geo?.name || '');
    }
    ext.vectorMapV2b = {paneHtml, run, placeLabels, addFeatures, flowObjs, measureSelection, startRuler, stopRuler, reliefState, stitch, boxAround, projOf, get ruler() { return ruler; }};

    if (!document.getElementById('v2b-css')) { const st = document.createElement('style'); st.id = 'v2b-css'; st.textContent = `
.v2b-form{display:grid;gap:12px}.v2b-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.v2b-f{display:grid;gap:4px;min-width:0}.v2b-f>span{font-weight:600}.v2b-f>input:not([type=checkbox]):not([type=radio]),.v2b-f>select,.v2b-f>textarea{width:100%;min-width:0;max-width:100%;box-sizing:border-box}
.v2b-row{display:flex;flex-wrap:wrap;gap:8px 16px}.v2b-wrap{flex-wrap:wrap;gap:6px}.v2b-pane{border-top:2px solid var(--line,#c9ced8);margin-top:8px;padding-top:8px}.v2b-pane .button{max-width:100%;white-space:normal;text-align:left}
.v2b-why{margin:4px 0 0}.v2b-preview{border:2px solid var(--ink,#111);padding:12px;background:var(--panel,#fff);color:var(--ink,#111);max-width:100%;overflow:hidden}.v2b-plan{width:100%;max-height:260px}
.v2b-ruler{position:absolute;left:12px;bottom:12px;z-index:30;max-width:calc(100% - 24px);background:var(--panel,#fff);color:var(--ink,#111);border:2px solid var(--ink,#111);box-shadow:4px 4px 0 #055dff;padding:8px 12px;font-size:13px}
.v2b-ruler-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}svg.v2b-measuring{cursor:crosshair!important}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .v2b-ruler,:root:not([data-theme=light]) .v2b-preview{background:#16181d;color:#f3f4f6;border-color:#f3f4f6}}
:root[data-theme=dark] .v2b-ruler,:root[data-theme=dark] .v2b-preview{background:#16181d;color:#f3f4f6;border-color:#f3f4f6}`; document.head.appendChild(st); }
})();
