/**
 * 🧩 Tableaux (Enquêtes → Tableaux), façon Freeform : une toile sans bord où l'on pose ce qu'on veut —
 * formes, notes, textes, traits et flèches (qui suivent ce qu'ils relient), dessin à main levée (stylo, marqueur,
 * surligneur, crayon, gomme), images (fichier, glisser-déposer, coller, adresse web), sons, vidéos, PDF, GIF,
 * médias de l'app, fiches de personnes, écrans de l'app (une liste, un village, un diagramme… avec aperçu vivant),
 * widgets à soi, recueils, étiquettes, liens web, et des dossiers (un dossier est un sous-tableau).
 * Verrouiller, grouper / dégrouper, devant / derrière, dupliquer, copier-coller, annuler / rétablir, zoom, enregistrement tout seul.
 * Un tableau est libre ou rangé dans une enquête, une battue, un projet de l'Atelier (avec une « partie » : piste 1, piste 2…).
 * Serveur : lib/boards.php (structure n°36). Chargé après app.js et les autres heritage-*.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const deNom = x => globalThis.LCNDA_I18N?.de?.(x) ?? `de ${x}`; // « de Jean », « d’Anne »
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.lists = ext.lists || {};
    const esc = v => A().escapeHtml(v ?? '');
    const PKF = o => window.LCNDA_PICKER.pickerField(o); // le menu de choix unique (docs/PICKER.md)
    const api = (...a) => A().api(...a);
    const toast = (...a) => A().toast(...a);
    const S = () => A().state;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const plural = (n, w) => (A()?.plural ? A().plural(n, w) : `${n} ${w}`);
    const fmt = n => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(Number(n || 0)) : Number(n || 0).toLocaleString('fr-FR'));
    const uid = () => Math.random().toString(36).slice(2, 10);
    const clone = v => JSON.parse(JSON.stringify(v));
    const OWNERS = {'': 'Libre', investigation: 'Enquête', battue: 'Battue', atelier_project: 'Atelier'};
    const OWNER_ICONS = {'': '🧩', investigation: '🔍', battue: '🔦', atelier_project: '📚'};
    const COLORS = ['#111111', '#555555', '#d0021b', '#f5a623', '#f8e71c', '#7ed321', '#2a7de1', '#9013fe', '#ff6fb5', '#ffffff'];
    const NOTE_COLORS = ['#fff3a3', '#ffd6a5', '#caffbf', '#bde0fe', '#e4c1f9', '#ffc6d9', '#f1f1f1'];
    const SHAPES = [['rect', '▭ Rectangle'], ['round', '▢ Arrondi'], ['ellipse', '◯ Ovale'], ['triangle', '△ Triangle'], ['diamond', '◇ Losange'], ['star', '☆ Étoile'], ['hexagon', '⬡ Hexagone'], ['bubble', '💬 Bulle'], ['cloud', '☁ Nuage']].map(([k, l]) => [k, i18n(l)]);
    // Pinceaux (façon Freeform, et plus) : [clé, nom, icône, épaisseur proposée]
    const BRUSHES = [['pen', 'Stylo', '🖊', 3], ['mono', 'Monoligne', '✒︎', 3], ['marker', 'Marqueur', '🖍', 8], ['pencil', 'Crayon', '✏️', 2], ['pastel', 'Pastel', '🖍️', 12], ['fountain', 'Stylo-plume', '🖋', 5],
        ['calligraphy', 'Calame', '🪶', 10], ['brushstroke', 'Pinceau', '🖌', 12], ['watercolor', 'Aquarelle', '💧', 16], ['fill', 'Remplissage', '🪣', 3], ['highlight', 'Surligneur', '🟨', 18], ['chalk', 'Craie', '🧱', 10],
        ['neon', 'Néon', '💡', 5], ['spray', 'Aérographe', '💨', 10], ['dotted', 'Pointillé', '┈', 4]].map(([k, n, ...r]) => [k, i18n(n, {ctx: 'pinceau'}), ...r]);
    const WIDTHS = [1, 3, 6, 12, 24];
    /** Une police sûre pour le style (lettres, chiffres, espaces, virgules, tirets, apostrophes) */
    const cssFont = f => { const v = String(f || '').replace(/[^\w\s,'\-À-ÿ.]/g, '').trim(); return v ? (v.includes(',') || /^(serif|sans-serif|monospace|cursive|system-ui|inherit)$/.test(v) ? v : `'${v.replace(/'/g, '')}', sans-serif`) : 'inherit'; };
    /** Un PDF d'une page avec une image JPEG (taille A4 ou A4 paysage, image ajustée) */
    function jpegPdf(dataUrl, w, h, title) {
        const bin = atob(dataUrl.split(',')[1]), land = w > h, PW = land ? 842 : 595, PH = land ? 595 : 842, m = 28, k = Math.min((PW - 2 * m) / w, (PH - 2 * m) / h), dw = w * k, dh = h * k, dx = (PW - dw) / 2, dy = (PH - dh) / 2;
        const enc = new TextEncoder(), parts = [], offs = [];
        let len = 0; const push = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
        const img = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) img[i] = bin.charCodeAt(i);
        const content = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im0 Do Q`;
        const safeTitle = String(title || 'Tableau').replace(/[^\x20-\x7e]/g, '_').replace(/[()\\]/g, '');
        push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
        const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
        obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
        obj(2, () => push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
        obj(3, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
        obj(4, () => { push(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`); push(img); push('\nendstream'); });
        obj(5, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
        obj(6, () => push(`<< /Title (${safeTitle}) /Producer (LCNDA) >>`));
        const xref = len;
        push(`xref\n0 7\n0000000000 65535 f \n${[1, 2, 3, 4, 5, 6].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF`);
        return new Blob(parts, {type: 'application/pdf'});
    }
    /* ═════════ Tableur : cellules et formules (=SOMME(B2:B5), =A1*2…) ═════════ */
    const colName = c => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
    const cellRef = s => { const m = /^([A-Z]{1,2})(\d{1,3})$/.exec(String(s).toUpperCase()); if (!m) return null; let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; return [Number(m[2]) - 1, c - 1]; };
    const toNum = v => { if (typeof v === 'number') return v; const t = String(v ?? '').trim().replace(/\s/g, '').replace(/€$/, '').replace(',', '.'); return t !== '' && Number.isFinite(Number(t)) ? Number(t) : null; };
    const FUNCS = {SOMME: a => a.reduce((s, x) => s + x, 0), MOYENNE: a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0, MIN: a => a.length ? Math.min(...a) : 0, MAX: a => a.length ? Math.max(...a) : 0, NB: a => a.length, PRODUIT: a => a.reduce((s, x) => s * x, 1), ARRONDI: a => Math.round((a[0] || 0) * 10 ** (a[1] || 0)) / 10 ** (a[1] || 0), ABS: a => Math.abs(a[0] || 0)};
    Object.assign(FUNCS, {SUM: FUNCS.SOMME, AVERAGE: FUNCS.MOYENNE, MOY: FUNCS.MOYENNE, COUNT: FUNCS.NB, PRODUCT: FUNCS.PRODUIT, ROUND: FUNCS.ARRONDI});
    /** Les valeurs affichées d'une grille : les formules sont calculées (sans eval), les erreurs montrent #ERREUR */
    function tableValues(cells) {
        // le moteur commun du tableur (app-tableur-engine.js) : $A$1, SI, textes, dates d'actes, ~60 fonctions, erreurs nommées
        const SH = window.LCNDA_SHEET;
        if (SH) {
            try {
                const wb = SH.newWorkbook(), sc = wb.sheets[0].cells;
                cells.forEach((row, r) => (row || []).forEach((v, c) => { if (v === '' || v == null) return; const p = SH.parseInput(String(v)); if (p.v != null) sc[SH.addr(r, c)] = {v: p.v}; }));
                const calc = new SH.Calc(wb);
                return cells.map((row, r) => row.map((raw, c) => { const v = calc.val(0, r, c); if (v == null) return String(raw ?? '').startsWith('=') ? '' : String(raw ?? ''); if (SH.isErr(v)) return v.code; if (typeof v === 'number') return v; return SH.isFormula(String(raw ?? '')) ? SH.formatValue(v, {}, {approx: calc.isApprox(0, r, c)}) : (typeof v === 'boolean' ? SH.formatValue(v) : String(raw ?? '')); }));
            } catch (_) { /* l'ancien calcul, ci-dessous */ }
        }
        const memo = new Map(), busy = new Set();
        const raw = (r, c) => cells[r]?.[c] ?? '';
        const val = (r, c) => {
            const k = r + ':' + c; if (memo.has(k)) return memo.get(k);
            const s = String(raw(r, c));
            if (!s.startsWith('=')) { const n = toNum(s); memo.set(k, n ?? s); return n ?? s; }
            if (busy.has(k)) throw new Error('boucle'); busy.add(k);
            let out; try { out = formula(s.slice(1)); } finally { busy.delete(k); }
            memo.set(k, out); return out;
        };
        function formula(src) {
            const toks = src.match(/\s*([A-Za-z]{1,2}\d{1,3}:[A-Za-z]{1,2}\d{1,3}|[A-Za-zÀ-ÿ]+(?=\s*\()|[A-Za-z]{1,2}\d{1,3}|\d+(?:[.,]\d+)?%?|[-+*/^();]|"[^"]*")/g)?.map(t => t.trim()) || [];
            const noSp = t => t.replace(/"[^"]*"|\s+/g, m => m.startsWith('"') ? m : '');
            if (noSp(toks.join('')) !== noSp(src)) throw new Error('syntaxe');
            let i = 0;
            const peek = () => toks[i], next = () => toks[i++];
            const range = t => { const [a, b] = t.split(':').map(cellRef); const out = []; for (let r = Math.min(a[0], b[0]); r <= Math.max(a[0], b[0]); r++) for (let c = Math.min(a[1], b[1]); c <= Math.max(a[1], b[1]); c++) { const v = toNum(val(r, c)); if (v !== null) out.push(v); } return out; };
            const num = v => { const n = toNum(v); if (n === null) throw new Error('nombre'); return n; };
            function prim() {
                const t = next(); if (t === undefined) throw new Error('fin');
                if (t === '(') { const v = expr(); if (next() !== ')') throw new Error(')'); return v; }
                if (t === '-') return -prim(); if (t === '+') return prim();
                if (/^\d/.test(t)) return t.endsWith('%') ? Number(t.slice(0, -1).replace(',', '.')) / 100 : Number(t.replace(',', '.'));
                if (t.startsWith('"')) return t.slice(1, -1);
                if (t.includes(':')) throw new Error('plage');
                if (FUNCS[t.toUpperCase()] && peek() === '(') {
                    next(); const args = [];
                    if (peek() !== ')') for (;;) { const p = peek(); if (p?.includes(':')) { next(); args.push(...range(p)); } else { const v = toNum(expr()); if (v !== null) args.push(v); } if (peek() === ';') { next(); continue; } break; }
                    if (next() !== ')') throw new Error(')'); return FUNCS[t.toUpperCase()](args);
                }
                const ref = cellRef(t); if (ref) { const v = val(ref[0], ref[1]); return v === '' ? 0 : v; }
                throw new Error('inconnu');
            }
            function pow() { let v = prim(); while (peek() === '^') { next(); v = num(v) ** num(prim()); } return v; }
            function term() { let v = pow(); while (peek() === '*' || peek() === '/') { const op = next(), w = num(pow()); v = op === '*' ? num(v) * w : num(v) / w; } return v; }
            function expr() { let v = term(); while (peek() === '+' || peek() === '-') { const op = next(), w = num(term()); v = op === '+' ? num(v) + w : num(v) - w; } return v; }
            const v = expr(); if (i < toks.length) throw new Error('reste'); return v;
        }
        return cells.map((row, r) => row.map((_, c) => { try { const v = val(r, c); return typeof v === 'number' ? (Number.isFinite(v) ? v : '#DIV/0') : v; } catch (_) { return '#ERREUR'; } }));
    }
    /* Défense en profondeur : une couleur ou un masque venus d'un tableau importé ne peuvent rien glisser d'autre dans un style ou un attribut.
     * Couleur acceptée : #hex, rgb()/rgba(), hsl()/hsla(), un nom simple (transparent, red…) ; sinon la valeur par défaut de l'élément.
     * Masque accepté : seulement une image data:image/(png|jpeg|webp);base64,… */
    const safeCol = (c, fb = '') => { if (c == null || c === '') return c; const t = String(c).trim(); return /^#[0-9a-f]{3,8}$/i.test(t) || /^[a-z]{3,20}$/i.test(t) || /^(rgb|hsl)a?\([\d\s.,%]+\)$/i.test(t) ? t : fb; };
    const safeMask = m => /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(String(m || '')) ? String(m).replace(/\s+/g, '') : '';
    const SAFE_COLOR_KEYS = ['color', 'fill', 'stroke', 'lbColor', 'lbBg', 'lbBorder', 'hfill', 'headColor'];
    function safeItem(it) {
        if (!it || typeof it !== 'object') return it;
        const o = {...it};
        SAFE_COLOR_KEYS.forEach(k => { if (k in o) o[k] = safeCol(o[k]); });
        if ('mask' in o && o.mask) o.mask = safeMask(o.mask);
        if (o.cfill && typeof o.cfill === 'object') o.cfill = Object.fromEntries(Object.entries(o.cfill).map(([k, v]) => [k, safeCol(v)]));
        return o;
    }
    /** La grille d'un tableur, avec les cellules fusionnées (rowspan / colspan) */
    function tableHtml(it) {
        it = safeItem(it);
        const cells = it.cells?.length ? it.cells : [['']], vals = tableValues(cells), nrow = cells.length, ncol = Math.max(...cells.map(r => r.length)), cw = Array.from({length: ncol}, (_, c) => it.colw?.[c] || 100), tot = cw.reduce((s0, x) => s0 + x, 0);
        const cover = new Map(); // "r:c" → la fusion qui commence ici, ou true si la cellule est couverte
        for (const m of it.merges || []) { if (m.r >= nrow || m.c >= ncol) continue; const rs = Math.min(m.rs, nrow - m.r), cs = Math.min(m.cs, ncol - m.c); for (let r = m.r; r < m.r + rs; r++) for (let c = m.c; c < m.c + cs; c++) cover.set(r + ':' + c, r === m.r && c === m.c ? {rs, cs} : true); }
        return `<div class="h-bi-table${it.stripes ? ' is-striped' : ''}" style="font-size:${it.fs || 14}px;color:${it.color || '#111'};font-family:${esc(cssFont(it.font))};font-weight:${it.weight || (it.bold ? 700 : 400)};font-style:${it.italic ? 'italic' : 'normal'};text-decoration:${[it.underline && 'underline', it.strike && 'line-through'].filter(Boolean).join(' ') || 'none'};${['left', 'center', 'right', 'justify'].includes(it.align) ? `--ta:${it.align};` : ''}--hf:${it.hfill || '#e8eef7'}"><table><colgroup>${cw.map(w => `<col style="width:${(w / tot * 100).toFixed(2)}%">`).join('')}</colgroup><tbody>${cells.map((row, r) => `<tr style="height:${(100 / nrow).toFixed(3)}%">${Array.from({length: ncol}, (_, c) => {
            const cv = cover.get(r + ':' + c); if (cv === true) return '';
            const v = vals[r][c], isHead = (it.header && r === 0) || (it.hcol && c === 0), raw = String(row[c] ?? ''), shown = raw.startsWith('=') ? showVal(v) : raw;
            return `<td data-r="${r}" data-c="${c}"${cv ? ` rowspan="${cv.rs}" colspan="${cv.cs}"` : ''} class="${isHead ? 'is-head' : ''}${typeof v === 'number' ? ' is-num' : ''}${raw.startsWith('=') ? ' is-formula' : ''}${String(v).startsWith('#') && raw.startsWith('=') ? ' is-err' : ''}${cv ? ' is-merged' : ''}"${it.cfill?.[r + ':' + c] ? ` style="background:${it.cfill[r + ':' + c]}"` : ''}>${esc(shown)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    const showVal = v => typeof v === 'number' ? v.toLocaleString('fr-FR', {maximumFractionDigits: 6, useGrouping: Math.abs(v) >= 10000}) : String(v ?? ''); // 1905 reste 1905 (une année)
    /** Le contour d'un trait à largeur variable (stylo-plume, calame, pinceau) */
    function ribbon(pts, sw, kind) {
        if (pts.length < 2) return '';
        const n = pts.length, ws = [];
        for (let i = 0; i < n; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
            let w = sw;
            if (kind === 'fountain') w = sw * Math.max(.35, Math.min(1.5, 1.5 - d / (sw * 6)));
            if (kind === 'calligraphy') w = sw * (.18 + .82 * Math.abs(Math.sin(Math.atan2(dy, dx) - Math.PI / 4)));
            if (kind === 'brushstroke') { const t = i / (n - 1); w = sw * Math.max(.15, Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), .6)) * Math.max(.6, Math.min(1.2, 1.2 - d / (sw * 8))); }
            ws.push(w);
        }
        for (let k = 0; k < 2; k++) for (let i = 1; i < n - 1; i++) ws[i] = (ws[i - 1] + ws[i] * 2 + ws[i + 1]) / 4; // adoucir
        const L = [], R = [];
        for (let i = 0; i < n; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, h = ws[i] / 2;
            L.push([pts[i][0] + nx * h, pts[i][1] + ny * h]); R.push([pts[i][0] - nx * h, pts[i][1] - ny * h]);
        }
        return smooth(L) + ' L' + smooth(R.reverse()).slice(1) + ' Z';
    }
    const seeded = seed => { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) % 2147483647; s = s || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
    /** Le dessin d'un trait à main levée, selon son pinceau */
    function drawSvg(it) {
        if (it.pw?.length > 1 && ext.boardsPlusA?.pressureSvg) { const ps = ext.boardsPlusA.pressureSvg(it); if (ps) return ps; } // 🖊 trait au stylet sensible à la pression (heritage-boards-plus-a.js)
        const hard = it.hard ?? 100;
        if (hard < 100 && (it.sw || 3) > 0) { const sd = ((it.sw || 3) * (100 - hard) / 220).toFixed(2), fid = 'bdh-' + String(it.id || 'x').replace(/[^\w-]/g, ''); return `<defs><filter id="${fid}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${sd}"/></filter></defs><g filter="url(#${fid})">${drawSvg({...it, hard: 100})}</g>`; }
        const pts = it.points || [], c = it.color || '#111', sw = it.sw || 3, b = it.brush || 'pen';
        const da = it.dash ? `stroke-dasharray="${dashArray(it.dash, sw)}"` : '';
        const stroke = (d, extra = '', cap = 'round') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="${cap}" stroke-linejoin="round" ${da} ${extra}/>`;
        switch (b) {
            case 'mono': return stroke('M' + pts.map(p => p.join(',')).join(' L') + (pts.length === 1 ? ' l0.1,0' : ''));
            case 'marker': return stroke(smooth(pts), 'style="opacity:.9"', 'square');
            case 'pencil': return stroke(smooth(pts), 'filter="url(#bd-f-grain)" style="opacity:.85"');
            case 'pastel': return stroke(smooth(pts), 'filter="url(#bd-f-pastel)" style="opacity:.95"');
            case 'chalk': return stroke(smooth(pts), 'filter="url(#bd-f-chalk)"');
            case 'watercolor': return stroke(smooth(pts), 'filter="url(#bd-f-water)" style="opacity:.55;mix-blend-mode:multiply"');
            case 'highlight': return stroke(smooth(pts), 'style="opacity:.38;mix-blend-mode:multiply"', 'butt');
            case 'neon': return `<path d="${smooth(pts)}" fill="none" stroke="${c}" stroke-width="${sw * 1.6}" stroke-linecap="round" stroke-linejoin="round" filter="url(#bd-f-glow)"/><path d="${smooth(pts)}" fill="none" stroke="#fff" stroke-width="${Math.max(1, sw * .35)}" stroke-linecap="round" stroke-linejoin="round" style="opacity:.85"/>`;
            case 'dotted': return stroke(smooth(pts), `stroke-dasharray="0.1 ${sw * 2.2}"`);
            case 'fill': return `<path d="${smooth(pts)} Z" fill="${c}" stroke="${c}" stroke-width="${Math.min(sw, 3)}" stroke-linejoin="round" style="opacity:.9"/>`;
            case 'fountain': case 'calligraphy': case 'brushstroke': return pts.length < 2 ? `<circle cx="${pts[0]?.[0] || 0}" cy="${pts[0]?.[1] || 0}" r="${sw / 2}" fill="${c}"/>` : `<path d="${ribbon(pts, sw, b)}" fill="${c}"/>`;
            case 'spray': { const rnd = seeded(it.id), out = []; let budget = 3500; for (let i = 0; i < pts.length && budget > 0; i++) { const k = Math.min(14, budget); for (let j = 0; j < k; j++) { const a = rnd() * Math.PI * 2, r = Math.pow(rnd(), .7) * sw * 1.6; out.push(`<circle cx="${(pts[i][0] + Math.cos(a) * r).toFixed(1)}" cy="${(pts[i][1] + Math.sin(a) * r).toFixed(1)}" r="${(.4 + rnd() * .7).toFixed(2)}"/>`); } budget -= k; } return `<g fill="${c}">${out.join('')}</g>`; }
            default: return stroke(smooth(pts));
        }
    }
    const BOARD_FILTERS = `<svg class="h-board-defs" width="0" height="0" aria-hidden="true"><defs>
        <filter id="bd-f-grain" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2 1.25" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
        <filter id="bd-f-pastel" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.35" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>
        <filter id="bd-f-chalk" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 1.6" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
        <filter id="bd-f-water" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" result="d"/><feGaussianBlur in="d" stdDeviation="1.6"/></filter>
        <filter id="bd-f-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs></svg>`;

    /* ═════════ Pointes des traits : forme et taille de chaque bout ═════════ */
    const headOf = (l, side) => { const v = side === 'start' ? l.headStart : l.headEnd; if (v) return (KIT().headExists ? KIT().headExists(v) : v === 'none' || v === 'triangle') ? v : 'triangle'; return (side === 'start' ? l.arrowStart : l.arrowEnd) ? 'triangle' : 'none'; };
    const headSize = l => Math.max(10, (l.sw || 2) * 3);
    // les pointes viennent des réglages des tableaux (heritage-board-kit.js) : celles de l'app et celles qu'on a créées
    const HEAD_SVG = new Proxy({}, {get: (_, k) => c => KIT().headSvg ? KIT().headSvg(String(k), c) : `<path d="M0,0 L10,5 L0,10 z" fill="${c}"/>`});
    const HEAD_REF = new Proxy({}, {get: (_, k) => KIT().headRef ? KIT().headRef(String(k)) : 8});
    // pistes d'enquête : une note à vérifier, confirmée ou fausse
    const HYP = {todo: ['❓', i18n('À vérifier'), '#ffe8a3', '#e0a100'], ok: ['✅', i18n('Confirmée', {ctx: 'piste'}), '#c7f0c2', '#2b8a3e'], no: ['❌', i18n('Fausse', {ctx: 'piste'}), '#f6c3c3', '#c92a2a']};
    // 🏷 tampons de solidité (mêmes mots et couleurs que les niveaux de preuve, heritage-preuve.js) ; 🧵 fils rouges tout prêts
    const STAMPS = {proved: ['Prouvé', '#1a7f37'], probable: ['Probable', '#055dff'], supposed: ['Supposé', '#8a6a00'], refuted: ['Réfuté', '#c62828']};
    const FIL_LABELS = ['même témoin', 'même parrain', 'même maison'];
    const stampHtml = it => { const s0 = STAMPS[it.stamp]; return s0 ? `<span class="h-bi-stamp" style="--st:${s0[1]}" data-bd-stamp="${esc(it.stamp)}">${esc(i18n(s0[0]))}</span>` : ''; };
    /** 🧮 calculette d'âge : « 42 ans en 1793 » → né vers 1751 (entre 1750 et 1751) ; à l'envers, « né en 1751, en 1793 » → 42 ans */
    const ageCalc = it => {
        const y = Number(it.calcYear);
        if (it.calcMode === 'birth') { const b = Number(it.calcBorn); if (!it.calcBorn || !it.calcYear || y < b) return ['', '']; return [i18n('{n} ans', {n: String(y - b)}), y - b > 0 ? i18n('({n} si son anniversaire n’était pas encore passé)', {n: String(y - b - 1)}) : '']; }
        const a = Number(it.calcAge); if (it.calcAge === undefined || it.calcAge === '' || !it.calcYear) return ['', ''];
        return [i18n('né vers {y}', {y: String(y - a)}), i18n('entre {a} et {b}', {a: String(y - a - 1), b: String(y - a)})];
    };
    /** 📋 colonnes « À chercher / En cours / Trouvé » : des bandes calculées depuis le cadre ; ce qui y est lâché s'y range */
    const COLS0 = ['À chercher', 'En cours', 'Trouvé'], NOCOL = ['columns', 'frame', 'line', 'draw'];
    const colsOf = it => (it.cols?.length ? it.cols : COLS0.map(t => i18n(t))).slice(0, 6);
    const colAt = (c, i) => { const cx = i.x + i.w / 2, cy = i.y + i.h / 2; if (cx < c.x || cx > c.x + c.w || cy < c.y || cy > c.y + c.h) return -1; const n = colsOf(c).length; return Math.max(0, Math.min(n - 1, Math.floor((cx - c.x) / (c.w / n)))); };
    const HEADS_LIST = new Proxy([], {get: (t, k) => { const l = (KIT().allHeads?.() || ['none', 'triangle']).map(h => [h, KIT().headName?.(h) || h]); const v = l[k]; return typeof v === 'function' ? v.bind(l) : v; }});
    const LINE_PATHS = [['straight', '— droit'], ['curve', '⌒ courbe'], ['elbow', '⌐ coudé'], ['wave', '∿ vague'], ['zigzag', '⩘ zigzag'], ['avoid', '⤳ contourne les éléments']].map(([k, l]) => [k, i18n(l, {ctx: 'trait'})]);
    const LINE_DASHES = [['', '──── plein'], ['dash', '- - - tirets'], ['long', '— — — longs tirets'], ['dot', '· · · points'], ['dashdot', '-·-· tiret-point']];
    const dashArray = (dash, sw) => ({dash: `${3 * sw + 4} ${2 * sw + 4}`, long: `${7 * sw + 10} ${3 * sw + 5}`, dot: `0.1 ${2 * sw + 4}`, dashdot: `${4 * sw + 6} ${2 * sw + 4} 0.1 ${2 * sw + 4}`}[dash] || '');
    /** Le chemin d'un trait de P à Q, selon sa forme (droit, courbe, coudé, vague, zigzag) */
    function linePath(kind, P, Q, sw) {
        const dx = Q[0] - P[0], dy = Q[1] - P[1], len = Math.hypot(dx, dy) || 1;
        if (kind === 'curve') return `M${P.join(',')} Q${(P[0] + Q[0]) / 2 + dy * .25},${(P[1] + Q[1]) / 2 - dx * .25} ${Q.join(',')}`;
        if (kind === 'elbow') return Math.abs(dx) >= Math.abs(dy) ? `M${P.join(',')} H${P[0] + dx / 2} V${Q[1]} H${Q[0]}` : `M${P.join(',')} V${P[1] + dy / 2} H${Q[0]} V${Q[1]}`;
        if (kind === 'wave' || kind === 'zigzag') {
            const ux = dx / len, uy = dy / len, nx = -uy, ny = ux, step = Math.max(14, sw * 5), amp = Math.max(5, sw * 2), n = Math.max(2, Math.round(len / step));
            let d = `M${P.join(',')}`;
            for (let i = 1; i <= n; i++) {
                const t = i / n, x = P[0] + dx * t, y = P[1] + dy * t;
                if (i === n) { d += ` L${Q.join(',')}`; break; }
                const s = (i % 2 ? 1 : -1) * amp;
                if (kind === 'zigzag') d += ` L${x + nx * s},${y + ny * s}`;
                else { const tm = (i - .5) / n; d += ` Q${P[0] + dx * tm + nx * s * 1.4},${P[1] + dy * tm + ny * s * 1.4} ${x},${y}`; }
            }
            return d;
        }
        return `M${P.join(',')} L${Q.join(',')}`;
    }

    /* ═════════ Dessin d'un élément ═════════ */
    const KIT = () => ext.boardKit || {prefs: () => ({}), palette: () => [], shapeByKey: () => null};
    const pal = cat => { const l = KIT().palette?.(cat) || []; return l.length ? l : ({note: NOTE_COLORS, fill: ['transparent', ...COLORS.slice(2), '#bde0fe', '#fff3a3', '#caffbf'], stroke: ['transparent', ...COLORS]}[cat] || COLORS); };
    const P = () => KIT().prefs();
    /** Le dessin d'une forme dans sa boîte w × h : formes de la bibliothèque (chemins 100 × 100), formes à soi, arrondi réglable */
    const shapePath = (s, w, h, it = {}) => {
        const pts = arr => 'M' + arr.map(p => p.join(',')).join(' L') + ' Z';
        const r = it.radius !== undefined ? Math.min(Number(it.radius) || 0, w / 2, h / 2) : null;
        if (s === 'rect' && r) return `<rect x="0" y="0" width="${w}" height="${h}" rx="${r}"/>`;
        if (s === 'round') return `<rect x="0" y="0" width="${w}" height="${h}" rx="${r ?? Math.min(w, h) * .18}"/>`;
        const lib = it.svgpath ? {d: it.svgpath, eo: it.eo} : (['rect', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star', 'bubble', 'cloud'].includes(s) ? null : KIT().shapeByKey?.(s));
        if (lib?.d) { const bx = lib.s || 100; return `<path d="${lib.d}" transform="scale(${w / bx} ${h / bx})" ${lib.eo ? 'fill-rule="evenodd"' : ''} vector-effect="non-scaling-stroke"/>`; }
        switch (s) {
            case 'ellipse': return `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}"/>`;
            case 'triangle': return `<path d="${pts([[w / 2, 0], [w, h], [0, h]])}"/>`;
            case 'diamond': return `<path d="${pts([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]])}"/>`;
            case 'hexagon': return `<path d="${pts([[w * .25, 0], [w * .75, 0], [w, h / 2], [w * .75, h], [w * .25, h], [0, h / 2]])}"/>`;
            case 'star': { const a = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? .4 : .5, t = -Math.PI / 2 + i * Math.PI / 5; a.push([w / 2 + Math.cos(t) * w * r, h / 2 + Math.sin(t) * h * r]); } return `<path d="${pts(a)}"/>`; }
            case 'bubble': return `<path d="M${w * .08},0 H${w * .92} Q${w},0 ${w},${h * .1} V${h * .7} Q${w},${h * .8} ${w * .92},${h * .8} H${w * .35} L${w * .18},${h} L${w * .22},${h * .8} H${w * .08} Q0,${h * .8} 0,${h * .7} V${h * .1} Q0,0 ${w * .08},0 Z"/>`;
            case 'cloud': return `<path d="M${w * .25},${h * .85} C${w * .02},${h * .85} 0,${h * .5} ${w * .2},${h * .45} C${w * .15},${h * .15} ${w * .5},${h * .05} ${w * .55},${h * .3} C${w * .65},${h * .1} ${w * .95},${h * .2} ${w * .85},${h * .5} C${w},${h * .55} ${w},${h * .85} ${w * .78},${h * .85} Z"/>`;
            case 'round': return `<rect x="0" y="0" width="${w}" height="${h}" rx="${Math.min(w, h) * .18}"/>`;
            default: return `<rect x="0" y="0" width="${w}" height="${h}"/>`;
        }
    };
    const smooth = pts => {
        if (!pts.length) return '';
        if (pts.length < 3) return 'M' + pts.map(p => p.join(',')).join(' L') + (pts.length === 1 ? ` l0.1,0` : '');
        let d = `M${pts[0][0]},${pts[0][1]}`;
        for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; d += ` Q${pts[i][0]},${pts[i][1]} ${mx},${my}`; }
        const l = pts[pts.length - 1]; return d + ` L${l[0]},${l[1]}`;
    };
    const mediaUrl = m => m ? `media/${encodeURIComponent(m.filename)}` : '';
    const BT = () => ext.boardTx; // 📜 lignes d'actes transcrits, images légères à l'écran (heritage-board-tx.js)
    const kindOfMedia = m => { const t = String(m?.media_type || ''), f = String(m?.filename || '').toLowerCase(); if (/^(audio|video|pdf|table)$/.test(t)) return t; if (/\.(xlsx|ods|csv)$/.test(f)) return 'table'; if (/\.(mp3|m4a|wav|ogg|flac|aiff?)$/.test(f)) return 'audio'; if (/\.(mp4|mov|webm|m4v)$/.test(f)) return 'video'; if (/\.pdf$/.test(f)) return 'pdf'; return 'image'; };
    /* Les fiches posées : lues ensemble (une requête pour toutes), relues à chaque ouverture du tableau (elles suivent les fiches) */
    const personCache = new Map(), fullCache = new Map(), pq = new Map();
    let pqT = 0;
    const missingPerson = id => ({id, name: i18n('Fiche introuvable'), missing: true, parents: [], partners: [], children: [], events: []});
    function personData(id, full = false) {
        id = Number(id); const cache = full ? fullCache : personCache;
        if (cache.has(id)) return cache.get(id);
        if (full) { const pr = api('board_people', {ids: String(id), events: '1'}).then(d => d.people?.[id] || missingPerson(id)).catch(() => missingPerson(id)); cache.set(id, pr); return pr; }
        let res; const pr = new Promise(r => { res = r; }); cache.set(id, pr); pq.set(id, res);
        clearTimeout(pqT); pqT = setTimeout(async () => {
            const batch = new Map(pq); pq.clear(); let data = {};
            try { data = (await api('board_people', {ids: [...batch.keys()].join(',')})).people || {}; } catch (_) {}
            for (const [i, r] of batch) r(data[i] || missingPerson(i));
        }, 15);
        return pr;
    }
    const yearsOf = d => { const b = d.birth?.year || (d.birth?.date || '').match(/\d{4}/)?.[0] || '', x = d.death?.year || (d.death?.date || '').match(/\d{4}/)?.[0] || ''; return b || x ? `${b || '?'} – ${x || (d.living === 'living' ? '' : '?')}`.replace(/ – $/, '') : ''; };
    const personBrief = id => personData(id).then(d => ({...d, years: yearsOf(d)}));
    const peopleFull = ids => Promise.all(ids.map(i => personData(i, true)));

    // mes modèles de tableaux (gardés dans les réglages, comme le reste)
    const TPL_KEY = 'genealogie-board-templates';
    const myTemplates = () => { try { const l = JSON.parse(localStorage.getItem(TPL_KEY) || '[]'); return Array.isArray(l) ? l.filter(t => t && t.id && Array.isArray(t.items)) : []; } catch (_) { return []; } };

    /* ═════════ L'éditeur ═════════ */
    /* ═════════ 📊 Données téléchargées et 🧺 panier posés sur un tableau (heritage-atelier-donnees.js, heritage-connexions.js) ═════════
     * Un élément du panier {kind, ref_id, title, value, data, origin} devient : fiche → la fiche ; média → le média ; lieu → une carte avec
     * son repère (sinon une carte 📍) ; ensemble → un tableur (colonnes, lignes) avec sa source ; passage → une note ; le reste → une carte
     * (titre, ligne, ↗ source). Mode consultation : rien n'est posé. Essai : tests/test-tableau-donnees-panier.js */
    const kioskOn = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const okUrl = u => (/^https?:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '');
    const cxOrigin = o => {
        if (!o || typeof o !== 'object') return null; const out = {};
        for (const k of ['kind', 'label', 'field', 'screen']) if (o[k] != null && o[k] !== '') out[k] = String(o[k]).slice(0, 300);
        for (const k of ['id', 'person_id']) if (Number(o[k])) out[k] = Number(o[k]);
        if (okUrl(o.url)) out.url = okUrl(o.url);
        if (o.open && typeof o.open === 'object') { const op = {}; for (const [k, v] of Object.entries(o.open)) if (/^[a-z_]{1,30}$/i.test(k) && ['string', 'number', 'boolean'].includes(typeof v)) op[k] = typeof v === 'string' ? v.slice(0, 200) : v; if (Object.keys(op).length) out.open = op; }
        return Object.keys(out).length ? out : null;
    };
    /** d'où vient une chose prise : {source, url} (un ensemble : sa source et sa licence) */
    const cxSrc = it => { const o = it?.origin || {}, d = it?.data || {}, set = it?.kind === 'set';
        return {source: String((set ? [d.source, d.licence].filter(Boolean).join(' — ') : '') || o.label || '').slice(0, 300), url: okUrl(set ? d.url || o.url : o.url)}; };
    const CX_ICONS = {event: '📅', act: '📜', source: '🔖', note: '📝', investigation: '🕵️', datum: '✳️', row: '📋', data: '🧰', citation: '🔖', digest: '📜', courrier: '📮', reminder: '⏰', atelier: '📚', place: '📍'};
    /** une chose du panier → ce qu'on pose (taille comprise) */
    function cxSpec(it, media = {}) {
        const s = cxSrc(it), o = cxOrigin(it.origin), base = {cxkind: String(it.kind || ''), ...(Number(it.ref_id) ? {ref_id: Number(it.ref_id)} : {}), ...(o ? {origin: o} : {}), ...(s.source ? {source: s.source} : {}), ...(s.url ? {url: s.url} : {})};
        const title = String(it.title || '').slice(0, 300), sub = it.value && it.value !== it.title ? String(it.value).slice(0, 600) : '';
        if (it.kind === 'person' && Number(it.ref_id)) return {type: 'person', person_id: Number(it.ref_id), w: 230, h: 90};
        if (it.kind === 'actline' && BT()?.specOf && Number(it.data?.media_id)) return {...base, ...BT().specOf(it)}; // 📜 une ligne d'un acte, ou l'image et un extrait
        if (it.kind === 'media' && Number(it.ref_id)) { const k = kindOfMedia(media[it.ref_id] || it.data || {}); return {type: 'media', media_id: Number(it.ref_id), w: k === 'audio' ? 300 : 280, h: k === 'audio' ? 92 : 200}; }
        if (it.kind === 'place' && it.data && Number.isFinite(Number(it.data.lat)) && Number.isFinite(Number(it.data.lon)) && it.data.lat !== null && it.data.lon !== null)
            return {...base, type: 'map', title, pins: [{lat: Number(it.data.lat), lon: Number(it.data.lon), label: title, color: '#d0021b'}], w: 300, h: 230};
        if (it.kind === 'set') {
            const d = it.data || {}, rows = (Array.isArray(d.rows) ? d.rows : []).slice(0, 99).map(r => (Array.isArray(r) ? r : [r]).slice(0, 30).map(v => String(v ?? '').slice(0, 500)));
            const cols = (Array.isArray(d.columns) ? d.columns : []).slice(0, 30).map(v => String(v ?? ''));
            const cells = [cols.length ? cols : Array.from({length: Math.max(1, ...rows.map(r => r.length))}, (_, i) => colName(i)), ...rows], n = Math.max(1, ...cells.map(r => r.length));
            return {...base, type: 'table', title, cells: cells.map(r => Array.from({length: n}, (_, c) => r[c] ?? '')), colw: Array(n).fill(120), header: true, stripes: true, hfill: '#e8eef7', fs: 13, color: '#111111', w: Math.min(1400, n * 120), h: Math.min(2400, cells.length * 29)};
        }
        if (it.kind === 'text') return {...base, type: 'note', text: [title, sub].filter(Boolean).join('\n').slice(0, 5000), fill: NOTE_COLORS[0], fs: 16, color: '#111111', w: 240, h: 160};
        return {...base, type: 'card', icon: (it.kind === 'set' && it.data?.icon) || CX_ICONS[it.kind] || '📋', title: title || '—', sub, w: 260, h: 132};
    }
    /** une liste de choses posées en grille nette autour de (cx, cy) ; un ▭ cadre autour si on veut */
    function gridLayout(specs, cx, cy, frameTitle = '') {
        const gap = 24, n = specs.length, cols = specs.every(s => s.type === 'txcrop' && s.tx === 'line') ? 1 : Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * 1.4)))), cw = Math.max(...specs.map(s => s.w)); // 📜 des lignes d'un acte : l'une sous l'autre, comme dans l'acte
        const rowsH = []; specs.forEach((s, i) => { const r = Math.floor(i / cols); rowsH[r] = Math.max(rowsH[r] || 0, s.h); });
        const W = cols * cw + (cols - 1) * gap, H = rowsH.reduce((a, h) => a + h, 0) + (rowsH.length - 1) * gap, pad = frameTitle ? 30 : 0, head = frameTitle ? 34 : 0;
        const x0 = cx - W / 2, y0 = cy - H / 2;
        const out = specs.map((s, i) => { const r = Math.floor(i / cols), c = i % cols; return {id: uid(), ...s, x: x0 + c * (cw + gap), y: y0 + rowsH.slice(0, r).reduce((a, h) => a + h + gap, 0)}; });
        if (frameTitle) out.unshift({id: uid(), type: 'frame', title: String(frameTitle).slice(0, 300), x: x0 - pad, y: y0 - pad - head, w: W + pad * 2, h: H + pad * 2 + head, fill: '#eef4ff', stroke: '#9fb7d9'});
        return out;
    }
    /** les briefs des médias pris (pour savoir si c'est un son, une image…) */
    const mediaBriefs = async list => { const ids = [...new Set([...list.filter(x => x.kind === 'media' && Number(x.ref_id)).map(x => Number(x.ref_id)), ...list.filter(x => x.kind === 'actline' && Number(x.data?.media_id)).map(x => Number(x.data.media_id))])]; if (!ids.length) return {}; try { return (await api('media_brief', {ids: ids.join(',')})).media || {}; } catch (_) { return {}; } };
    /** b) une image posée à sa vraie forme (jamais rognée) : dans une boîte de 420 × 360 au plus, l'image entière */
    async function fitMediaSpecs(specs, media) {
        await Promise.all(specs.map(async s => {
            if (s.type !== 'media' || kindOfMedia(media[s.media_id]) !== 'image' || !media[s.media_id]?.filename || !BT()?.imageInfo) return;
            const {iw, ih} = await BT().imageInfo(mediaUrl(media[s.media_id])).catch(() => ({})); if (!iw || !ih) return;
            const k = Math.min(420 / iw, 360 / ih, 1); s.w = Math.max(60, Math.round(iw * k)); s.h = Math.max(40, Math.round(ih * k));
        }));
        return specs;
    }
    /** poser sur un tableau qui n'est pas ouvert : lu, complété à droite de ce qu'il contient, enregistré ; ↶ retire ce qui a été posé */
    async function placeOnClosedBoard(boardId, list) {
        const media = await mediaBriefs(list), nb = await api('board', {id: boardId}), old = nb.data?.items || [];
        let x1 = 0, y0 = 0; if (old.length) { x1 = Math.max(...old.map(i => (i.x || 0) + (i.w || 0))); y0 = Math.min(...old.map(i => i.y || 0)); }
        const specs = await fitMediaSpecs(list.map(x => cxSpec(x, media)), media), g0 = gridLayout(specs, 0, 0), minX = Math.min(...g0.map(i => i.x)), minY = Math.min(...g0.map(i => i.y));
        let z = old.reduce((m, i) => Math.max(m, i.z || 0), 0); const added = g0.map(i => ({...i, x: i.x - minX + x1 + (old.length ? 160 : 40), y: i.y - minY + y0 + (old.length ? 0 : 40), z: ++z}));
        const body = d => ({id: boardId, title: nb.title, icon: nb.icon, color: nb.color, status: nb.status, owner_type: nb.owner_type || '', owner_id: nb.owner_id || 0, part: nb.part || '', data: d});
        await api('save_board', {}, {method: 'POST', body: body({...nb.data, items: [...old, ...added]})});
        const ids = new Set(added.map(i => i.id));
        return {ids: [...ids], title: nb.title, undo: async () => { const cur = await api('board', {id: boardId}); await api('save_board', {}, {method: 'POST', body: {...body({...cur.data, items: (cur.data?.items || []).filter(i => !ids.has(i.id))}), title: cur.title}}); }};
    }
    /* 📍 « Mettre dans… → 🧩 Un tableau » (registre des destinations, heritage-connexions.js) */
    const boardOpen = () => { const c = ext.boardsInternals?.current; return c?.isOpen?.() ? c : null; };
    (ext.dropTargets = ext.dropTargets || []).push({
        id: 'board', icon: '🧩', label: 'Un tableau…', group: 'Créer', enabled: () => !kioskOn(),
        here: () => { const c = boardOpen(); return c && !c.locked() ? {board_id: c.id, title: c.title(), label: i18n('Ici : le tableau « {t} »', {t: c.title()})} : null; },
        choose: async () => {
            let list = []; try { list = (await api('boards', {owner_type: 'all'})).boards || []; } catch (_) {}
            if (!list.length) { toast(i18n('Aucun tableau : crée-en un dans Enquêtes → Tableaux.')); return null; }
            return new Promise(res => window.LCNDA_UI?.menuAt?.(document.activeElement || document.body, list.slice(0, 40).map(r => ({icon: r.icon || '🧩', label: r.title, run: () => res({board_id: Number(r.id), title: r.title})})), {title: i18n('Sur quel tableau ?'), onClose: () => setTimeout(() => res(null), 50)}));
        },
        explain: items => i18n('{n} posés sur le tableau, avec leur source', {n: plural(items.length, 'élément')}),
        receive: async (items, ctx) => {
            if (kioskOn()) throw new Error(i18n('Mode consultation : rien ne peut être ajouté au tableau.'));
            const c = boardOpen();
            if (c && Number(c.id) === Number(ctx.board_id)) { const r = await c.placeCx(items, {at: c.takeDrop()}); if (!r) throw new Error(i18n('Tableau verrouillé : 🔒 en haut pour le déverrouiller.')); return {message: i18n('🧩 Posé sur le tableau « {t} » : {n}', {t: c.title(), n: plural(r.ids.length, 'élément')}), undo: async () => c.removeIds(r.ids)}; }
            const r = await placeOnClosedBoard(ctx.board_id, items);
            return {message: i18n('🧩 Posé sur le tableau « {t} » : {n}', {t: r.title, n: plural(r.ids.length, 'élément')}), undo: r.undo};
        }});
    /* 📎 « Insérer une info » dans un texte du tableau : la source est gardée sur l'élément (« ↗ » en dessous) */
    function boardHooks() {
        const II = ext.insertInfo;
        if (II?.hosts && !II.hosts.some(h => h.id === 'board')) II.hosts.push({id: 'board', match: el => !!el.closest?.('.h-board'), context: () => ({}), cite: async (el, list) => boardOpen()?.cite?.(el, list) || null});
        const UI = window.LCNDA_UI;
        if (UI && !(UI.ctxExtras || []).some(f => f._board)) { // clic droit sur un élément du tableau : 🧺 Prendre, 📍 Mettre dans…
            const f = e => { const el = e.target.closest?.('.h-board [data-bi]') || (e.target.closest?.('.h-board-stage') ? document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest?.('.h-board [data-bi]')).find(Boolean) : null), c = boardOpen(); if (!el || !c || !ext.connexions?.take) return []; const list = c.asCx(el.dataset.bi); if (!list.length) return [];
                const short = list.length > 1 ? plural(list.length, 'élément') : `« ${String(list[0].title).slice(0, 38)} »`;
                return [{icon: '🧺', label: i18n('Prendre {w}', {w: short}), inEditor: true, run: () => ext.connexions.take(list)}, {icon: '📍', label: i18n('Mettre {w} dans…', {w: short}), inEditor: true, run: () => ext.connexions.putInto(list)}]; };
            f._board = true; (UI.ctxExtras = UI.ctxExtras || []).push(f);
        }
        if (UI && !(UI.ctxExtras || []).some(f => f._boardTools)) { // 🧵 Relier par un fil rouge à…, 🏷 Tampon ›
            const g = e => { const el = e.target.closest?.('.h-board [data-bi]') || (e.target.closest?.('.h-board-stage') ? document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest?.('.h-board [data-bi]')).find(Boolean) : null), c = boardOpen(); return el && c?.toolsFor ? c.toolsFor(el.dataset.bi) : []; };
            g._boardTools = true; (UI.ctxExtras = UI.ctxExtras || []).push(g);
        }
    }
    async function openBoard(id, host) {
        personCache.clear(); fullCache.clear(); // les fiches ont pu changer depuis la dernière fois
        boardHooks();
        let b; try { b = await api('board', {id}); } catch (error) { toast(error.message, 'error'); return; }
        const media = b.media || {};
        let items = (b.data?.items || []).map(it => ({...it}));
        const view = {x: 40, y: 40, k: 1, ...(b.data?.view || {})};
        let bg = b.data?.bg || 'dots', boardLocked = !!b.data?.locked;
        // tableau verrouillé : on regarde, on se déplace, on ouvre ; on ne change rien
        const ro = () => { if (!boardLocked) return false; toast(i18n('Tableau verrouillé : 🔒 en haut pour le déverrouiller.')); return true; };
        let tool = 'select', shapeKind = 'rect', brush = 'pen', penColor = '#111111', penWidth = 3, noteColor = NOTE_COLORS[0], eraserMode = 'pixel', eraserSize = 16, penHard = 100, brushPreset = null;
        // la couleur de ce qu'on va poser avec les outils Texte, Trait / Flèche et Formes (pastilles + « autre couleur » dans la barre)
        const toolColor = {text: '#111111', line: '#111111', shape: '#bde0fe', head: ''}; // head vide : pointes de la couleur du trait
        const toolSw = (k, list, hint = '') => `${list.map(c => `<button type="button" class="h-sw ${toolColor[k] === c ? 'is-on' : ''}" style="background:${c === 'transparent' ? 'repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0/8px 8px' : c}" data-bd-toolcolor="${k}" data-v="${c}" title="${c}"></button>`).join('')}<input type="color" class="h-bd-pencolor" value="${/^#[0-9a-f]{6}$/i.test(toolColor[k]) ? toolColor[k] : '#111111'}" data-bd-toolcustom="${k}" title="Autre couleur">${hint ? `<small class="muted h-bd-tooltip">${hint}</small>` : ''}`;
        let links = Array.isArray(b.data?.links) ? b.data.links.map(l => ({...l})) : [], cellSel = null;
        let sel = new Set(), clipboard = null, editing = null, history = [], hpos = -1, dirty = false, saveT = 0, thumbT = 0;
        let bgColor = b.data?.bgColor || '#ffffff', bgPattern = b.data?.bgPattern || '';
        // 🧩 le fond : un seul catalogue avec le fond des pages, Mes fonds, une image à moi (heritage-boards-fonds.js ; lib/boards_fonds.php)
        let bgFond = b.data?.bgFond && typeof b.data.bgFond === 'object' && !Array.isArray(b.data.bgFond) ? JSON.parse(JSON.stringify(b.data.bgFond)) : {};
        const fondState = () => ({bg, bgColor, bgPattern, fond: bgFond});
        // calques, étapes de présentation, grille aimantée
        let layers = Array.isArray(b.data?.layers) ? b.data.layers.map(l => ({...l})) : [], steps = Array.isArray(b.data?.steps) ? b.data.steps.map(x => ({...x})) : [], snapOn = !!b.data?.snap, activeLayer = '';
        const boardExtra = () => ({bgColor, bgPattern, ...(Object.keys(bgFond).length ? {bgFond} : {}), layers, steps, snap: snapOn});
        // barre d'outils et en-tête : dans l'ordre choisi (Réglages → Tableaux → Menus et options)
        const TOOL_DEFS = {select: ['↖', i18n('Choisir, déplacer'), 'V'], hand: ['✋', i18n('Se déplacer'), i18n('H ou Espace')], text: ['T', i18n('Texte'), 'T'], note: ['🗒', i18n('Note'), 'N'], shape: ['⬠', i18n('Formes'), 'S'], line: ['╱', i18n('Trait'), 'L'], arrow: ['➝', i18n('Flèche'), 'A'], pen: ['✍︎', i18n('Dessin à main levée'), 'P'], eraser: ['⌫', i18n('Gomme'), 'E'], table: ['▦', i18n('Tableur'), 'G']};
        const ordered = (order, hidden, all) => [...(order || []).filter(k => all.includes(k)), ...all.filter(k => !(order || []).includes(k))].filter(k => !(hidden || []).includes(k));
        const toolButtons = () => { const p = P(); return ordered(p.toolsOrder, (p.toolsHidden || []).filter(k => k !== 'select'), Object.keys(TOOL_DEFS)).map(k => `<button type="button" class="h-bt" data-bd-tool="${k}" title="${esc(TOOL_DEFS[k][1])}" data-shortcut="${esc(TOOL_DEFS[k][2])}"><span>${TOOL_DEFS[k][0]}</span></button>`).join(''); };
        const BG_LIST = [...[['dots', 'Fond à points'], ['grid', 'Quadrillé'], ['lines', SENS('Lignes', 'lines')], ['plain', 'Uni'], ['paper', 'Papier'], ['cork', 'Liège'], ['dark', 'Sombre'], ['custom', 'Couleur à choisir…']].map(([k, l]) => [k, i18n(l, {ctx: 'fond'})]),
            ...(window.LCNDA_FOND?.KINDS || []).filter(k => !ext.boardFonds?.LEGACY || !Object.values(ext.boardFonds.LEGACY).includes(k[0])).map(([k, l]) => [k, i18n(l)])]; // + le catalogue commun (app-fond.js) : la liste cachée suit le fond choisi
        const HEAD_DEFS = {
            undo: () => '<button type="button" class="button small secondary" data-bd-undo title="Annuler" data-shortcut="⌘Z">↶</button>', redo: () => '<button type="button" class="button small secondary" data-bd-redo title="Rétablir" data-shortcut="⇧⌘Z">↷</button>',
            // 🧩 « Fond » ouvre la grille commune (heritage-boards-fonds.js) ; l'ancienne liste reste, cachée, et suit le fond choisi
            bg: () => `<span class="h-bd-bgpick">${ext.boardFonds ? `<button type="button" class="button small secondary h-bd-fondbtn" data-bd-fond aria-haspopup="dialog" title="${esc(i18n('Fond du tableau : points, papiers, matières, mes fonds…'))}"><i class="h-bd-fondsw" data-bd-fondsw style="${esc(ext.boardFonds.swatch(fondState()))}"></i><span data-bd-fondname>${esc(ext.boardFonds.labelOf(fondState()))}</span> ▾</button>` : ''}<select data-bd-bg title="${i18n('Fond')}" ${ext.boardFonds ? 'hidden' : ''}>${BG_LIST.map(([k, l]) => `<option value="${k}" ${bg === k ? 'selected' : ''}>${l}</option>`).join('')}</select><input type="color" data-bd-bgcolor value="${esc(bgColor)}" title="Couleur du fond" ${bg === 'custom' && !ext.boardFonds ? '' : 'hidden'}><select data-bd-bgpattern title="Motif sur la couleur" ${bg === 'custom' && !ext.boardFonds ? '' : 'hidden'}>${[['', 'sans motif'], ['dots', 'points'], ['grid', 'quadrillé'], ['lines', 'lignes']].map(([k, l]) => `<option value="${k}" ${bgPattern === k ? 'selected' : ''}>${esc(i18n(l, {ctx: 'motif'}))}</option>`).join('')}</select></span>`,
            snaps: () => '<button type="button" class="button small secondary" data-bd-snaps title="Instantanés : figer l’état du tableau, y revenir, en faire un nouveau tableau">📸 Instantanés</button>',
            copy: () => '<button type="button" class="button small secondary" data-bd-copy title="Créer un nouveau tableau à partir de celui-ci">⧉ ' + i18n('Copie') + '</button>',
            export: () => '<span class="h-bd-menuwrap"><button type="button" class="button small secondary" data-bd-export title="PDF, image PNG ou JPG, impression, fichier du tableau, modèle">⤓ Exporter ▾</button></span>',
            hyp: () => '<button type="button" class="button small secondary h-bd-hypcount" data-bd-hypcount title="Les pistes à vérifier : clic pour aller à la suivante" hidden>❓ 0</button>',
            search: () => '<span class="h-bd-menuwrap"><button type="button" class="button small secondary" data-bd-search title="Chercher dans le tableau" data-shortcut="⌘F">🔍</button></span>',
            layers: () => '<span class="h-bd-menuwrap"><button type="button" class="button small secondary" data-bd-layers title="Calques : montrer, cacher, verrouiller">🗂</button></span>',
            snapgrid: () => `<button type="button" class="button small secondary ed-old-hidden ${snapOn ? 'is-on' : ''}" data-bd-snapgrid title="Grille aimantée et guides d’alignement">🧲</button>`,
            minimap: () => '<button type="button" class="button small secondary" data-bd-minimap title="Mini-carte du tableau (montrer ou cacher)">🗺</button>',
            timer: () => '<span class="h-bd-menuwrap"><button type="button" class="button small secondary" data-bd-timer title="Minuteur de séance : 25 minutes, puis ce qui a été ajouté ou changé">⏱ 25:00</button></span>',
            present: () => '<span class="h-bd-menuwrap"><button type="button" class="button small secondary" data-bd-present title="Présenter : un parcours d’étapes">▶ Présenter</button></span>',
            prefs: () => '<button type="button" class="button small secondary" data-bd-prefs title="Réglages des tableaux : disposition, ordre des outils, boutons montrés ou cachés">⚙️ Personnaliser</button>',
            full: () => '<button type="button" class="button small secondary" data-bd-full title="Plein écran">⛶</button>', lockall: () => '<button type="button" class="button small secondary" data-bd-lockall title="Verrouiller ou déverrouiller tout le tableau">🔓</button>',
            delete: () => '<button type="button" class="button small secondary danger" data-bd-delete title="Supprimer ce tableau (et ses dossiers)">🗑</button>', close: () => '<button type="button" class="icon-button" data-bd-close title="Revenir aux tableaux" aria-label="Fermer">×</button>',
        };
        // E1 : ↶ ↷ à côté du nom ; à droite, toujours dans cet ordre : ✓ Enregistré · ⚙️ Personnaliser · ⤓ Exporter ▾ · 💾 Enregistrer · ⛶ · ×
        const FIXED_HEAD = ['undo', 'redo', 'prefs', 'export', 'full', 'close'];
        const headOne = k => { const p = P(), shown = ordered(p.headerOrder, p.headerHidden, Object.keys(HEAD_DEFS)); return shown.includes(k) ? HEAD_DEFS[k]() : HEAD_DEFS[k]().replace(/^<(\w+)/, '<$1 hidden'); };
        // les boutons dont le tableau a besoin (fermer, verrou…) restent dans la page même cachés : on les cache seulement
        const headTools = () => { const p = P(), all = Object.keys(HEAD_DEFS).filter(k => !FIXED_HEAD.includes(k)), shown = ordered(p.headerOrder, p.headerHidden, all); return [...shown.map(k => HEAD_DEFS[k]()), ...all.filter(k => !shown.includes(k)).map(k => HEAD_DEFS[k]().replace(/^<(\w+)/, '<$1 hidden'))].join(''); };
        // E1 : ↶ ↷ près du nom, les autres outils ensuite, la fin de barre (✓ Enregistré … ×) tout à droite
        if (!document.getElementById('h-bd-e1-css')) document.head.insertAdjacentHTML('beforeend', `<style id="h-bd-e1-css">
            .h-board-head .h-board-title{flex:0 1 auto}.h-board-hist{display:inline-flex;gap:4px;align-items:center}
            .h-board-head .h-board-headtools{flex:1 1 auto;justify-content:flex-start}
            .h-board-headend{display:inline-flex;gap:6px;align-items:center;margin-left:auto;flex-wrap:wrap;justify-content:flex-end}
            .h-board-headend .h-board-status{min-width:0;text-align:right}
            .h-board-headend .icon-button{width:32px;height:32px}</style>`);
        const LY = P().layout || {};
        host.innerHTML = `<section class="h-board tb-${esc(LY.toolbar || 'top')} insp-${esc(LY.inspector || 'right')} btn-${esc(LY.size || 'm')} head-${esc(LY.title || 'show')}" tabindex="-1">
            <header class="h-board-head">
                <div class="h-board-title">${b.path?.length ? `<nav class="h-board-path"><button type="button" class="link-button" data-bd-open="${b.path[0].id}">${esc(b.path[0].title)}</button>${b.path.slice(1).map(p => ` › <button type="button" class="link-button" data-bd-open="${p.id}">${esc(p.title)}</button>`).join('')} › </nav>` : ''}
                    <input class="h-board-name" value="${esc(b.title)}" data-bd-title aria-label="Titre du tableau">
                    <span class="h-board-owner">${OWNER_ICONS[b.owner_type] || '🧩'} ${esc(b.owner_type ? i18n('{owner} : {name}', {owner: i18n(OWNERS[b.owner_type]), name: b.owner_label || '?'}) : i18n('Tableau libre'))}${b.part ? ` · <span data-i18n-off>${esc(b.part)}</span>` : ''} <button type="button" class="link-button" data-bd-place>${esc(i18n('changer'))}</button></span>
                    <span class="h-board-links" data-bd-links></span>
                    <select class="h-board-state" data-bd-state title="État du tableau">${Object.entries({open: '● En cours', paused: '⏸ En pause', closed: '✓ Terminé'}).map(([k, l]) => `<option value="${k}" ${(b.status || 'open') === k ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></div>
                <span class="h-board-hist ui-topbar-hist">${headOne('undo')}${headOne('redo')}</span>
                <span class="h-board-headtools">${headTools()}</span>
                <span class="h-board-headend"><span class="h-board-status ui-status" data-bd-status data-ui-status></span>${headOne('prefs')}${headOne('export')}<button type="button" class="button small" data-bd-save title="Enregistrer maintenant (le tableau s’enregistre aussi tout seul)" data-shortcut="⌘S">💾 Enregistrer</button>${headOne('full')}${headOne('close')}</span>
            </header>
            <div class="h-board-toolbar" role="toolbar">
                <button type="button" class="h-bt h-bt-add" data-bd-add title="Ajouter un fichier, un média, une fiche, un écran de l’app…"><span>＋</span> Ajouter</button>
                <button type="button" class="h-bt" data-bd-insert title="${esc(i18n('📎 Insérer une info : une date, un lieu, une ligne de liste… avec sa source'))}" aria-label="${esc(i18n('Insérer une info'))}"><span>📎</span></button>
                <button type="button" class="h-bt" data-bd-basket title="${esc(i18n('🧺 Le panier : ce que tu as mis de côté'))}" aria-label="${esc(i18n('Le panier'))}"><span>🧺</span></button>
                <span class="h-bt-sep"></span>
                <span class="h-bt-opts" data-bd-opts></span>
                <span class="spacer"></span>
                <span class="h-bt-zoom ed-old-hidden"><button type="button" class="h-bt" data-bd-zoom="-1" title="Dézoomer" data-shortcut="-">−</button><span class="h-bd-menuwrap"><button type="button" class="h-bt h-bd-zoomout" data-bd-zoomout title="Zoom : ajuster à la sélection, adapter à la fenêtre…">100 %</button></span><button type="button" class="h-bt" data-bd-zoom="1" title="Zoomer" data-shortcut="+">+</button><button type="button" class="h-bt" data-bd-fit title="Tout voir" data-shortcut="0">⤢</button><button type="button" class="h-bt" data-bd-groups title="Montrer ce qui est groupé">⧉</button></span>
            </div>
            <div class="h-board-main">
                <nav class="h-bd-rail" data-bd-rail aria-label="Outils">${toolButtons()}</nav>
                <div class="h-board-stage" data-bd-stage data-bg="${bg}" data-pattern="${esc(bgPattern)}" style="--bgc:${esc(bgColor)}">${BOARD_FILTERS}<div class="h-board-world" data-bd-world></div><div class="h-board-marquee" data-bd-marquee hidden></div>
                    <div class="h-board-drop" data-bd-drop hidden>Lâche ici : images, sons, vidéos, PDF…</div>
                    ${items.length ? '' : '<div class="h-board-empty" data-bd-empty><strong>Un tableau vide.</strong><span>Choisis un outil à gauche, ou glisse ici des photos, des sons, des PDF… « ＋ Ajouter » pose une fiche, un écran de l’app, un widget, un recueil, une étiquette ou un dossier. Double-clic pour écrire.</span></div>'}</div>
                <aside class="h-board-inspector" data-bd-inspector></aside>
            </div>
        </section>`;
        const root = host.querySelector('.h-board'), stage = root.querySelector('[data-bd-stage]'), world = root.querySelector('[data-bd-world]'), inspector = root.querySelector('[data-bd-inspector]');
        // K19 : les outils dans la colonne de 36 px à gauche ; K18 : la barre du bas commune (le tableau · l'aide de l'outil · 🧲 · zoom)
        const UIb = window.LCNDA_UI || {}; let bdBar = null;
        // E5 : la police se choisit dans la liste commune (openFontPicker) ; × revient à la police du thème
        const fontBtn = (key, cur) => `<div class="h-bd-fontrow"><span class="h-bd-flab">${i18n('Police')}</span><button type="button" class="button small secondary ui-fontbtn" data-bd-fontpick="${key}" title="Choisir la police (celles de l’app et de l’ordinateur)"${cur ? ` style="font-family:'${esc(cur)}'"` : ''}>Aa ${esc(cur || i18n('Police du thème'))} ▾</button>${cur ? `<button type="button" class="icon-button small" data-bd-fontreset="${key}" title="Revenir à la police du thème" aria-label="Revenir à la police du thème">×</button>` : ''}</div>`;
        const status = t => {
            const el = root.querySelector('[data-bd-status]'), UI = window.LCNDA_UI; t = String(t || ''); el.title = '';
            if (!UI?.savedStatus) { el.textContent = t; return; }
            if (/^Enregistré/.test(t)) UI.savedStatus(el, 'saved');
            else if (/^Modifié/.test(t)) UI.savedStatus(el, 'dirty');
            else if (/^⚠/.test(t)) { UI.savedStatus(el, 'error'); el.title = t.replace(/^⚠\s*/, ''); }
            else if (/^🔒/.test(t)) el.innerHTML = `<span class="ui-status-txt is-saved">${esc(i18n(t))} · ${esc(i18n('✓ Enregistré'))}</span>`;
            else el.innerHTML = `<span class="ui-status-txt is-saving"><span class="ui-spin" aria-hidden="true"></span>${esc(t)}</span>`;
        };
        status('Enregistré');
        const byId = id0 => items.find(i => i.id === id0);
        const topZ = () => items.reduce((m, i) => Math.max(m, i.z || 0), 0);
        const groupOf = it => it.group ? items.filter(x => x.group === it.group) : [it];
        // ── coordonnées ──
        const toWorld = (cx, cy) => { const r = stage.getBoundingClientRect(); return [(cx - r.left - view.x) / view.k, (cy - r.top - view.y) / view.k]; };
        const applyView = () => { bdBar?.sync(); world.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`; stage.style.setProperty('--bk', view.k); stage.style.backgroundPosition = `${view.x}px ${view.y}px`; stage.style.backgroundSize = `${24 * view.k}px ${24 * view.k}px`; ext.boardFonds?.paint(stage, fondState(), view); root.querySelector('[data-bd-zoomout]').textContent = Math.round(view.k * 100) + ' %'; }; // 🧩 les fonds du catalogue : posés par heritage-boards-fonds.js
        const zoomAt = (k, cx, cy) => { const r = stage.getBoundingClientRect(); cx ??= r.left + r.width / 2; cy ??= r.top + r.height / 2; const [wx, wy] = toWorld(cx, cy); view.k = Math.max(0.1, Math.min(6, k)); view.x = cx - r.left - wx * view.k; view.y = cy - r.top - wy * view.k; applyView(); queueSave(false); };
        const bbox = list => { if (!list.length) return null; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const i of list) { x0 = Math.min(x0, i.x); y0 = Math.min(y0, i.y); x1 = Math.max(x1, i.x + i.w); y1 = Math.max(y1, i.y + i.h); } return {x: x0, y: y0, w: x1 - x0, h: y1 - y0}; };
        const items0 = () => items;
        const fitTo = list => { const bb = bbox(list); if (!bb) return; const r = stage.getBoundingClientRect(); const k = Math.max(0.1, Math.min(4, Math.min((r.width - 80) / Math.max(bb.w, 1), (r.height - 80) / Math.max(bb.h, 1)))); view.k = k; view.x = (r.width - bb.w * k) / 2 - bb.x * k; view.y = (r.height - bb.h * k) / 2 - bb.y * k; applyView(); };
        const fitAll = () => { const bb = bbox(items); const r = stage.getBoundingClientRect(); if (!bb) { view.x = 40; view.y = 40; view.k = 1; return applyView(); } const k = Math.max(0.1, Math.min(2, Math.min((r.width - 80) / bb.w, (r.height - 80) / bb.h))); view.k = k; view.x = (r.width - bb.w * k) / 2 - bb.x * k; view.y = (r.height - bb.h * k) / 2 - bb.y * k; applyView(); };
        if (UIb.editorStatus) {
            UIb.editorRail?.(root.querySelector('[data-bd-rail]'), {breaks: ['[data-bd-tool="text"]', '[data-bd-tool="shape"]', '[data-bd-tool="pen"]', '[data-bd-tool="table"]']});
            root.querySelector('[data-bd-rail]').addEventListener('click', e => { const t0 = e.target.closest('[data-bd-tool]'); if (t0) setTool(t0.dataset.bdTool); });
            bdBar = UIb.editorStatus({magnetTitle: 'Aimanter : grille aimantée et guides d’alignement',
                magnet: {get: () => snapOn, set: () => root.querySelector('[data-bd-snapgrid]')?.click()},
                zoom: {get: () => view.k, set: k => zoomAt(k), fit: () => { fitAll(); queueSave(false); }, min: .1, max: 6}});
            root.appendChild(bdBar); bdBar.setWhere(`${b.title || i18n('Tableau', {ctx: 'enquete'})} · ${A().plural ? A().plural(items.length, 'élément') : items.length}`);
        }
        // ── traits et flèches : bouts accrochés aux éléments ──
        const centerOf = it => [it.x + it.w / 2, it.y + it.h / 2];
        const edgePoint = (it, toward) => { const [cx, cy] = centerOf(it), dx = toward[0] - cx, dy = toward[1] - cy; if (!dx && !dy) return [cx, cy]; const sx = Math.abs(dx) / (it.w / 2 + 6), sy = Math.abs(dy) / (it.h / 2 + 6), s = Math.max(sx, sy); return [cx + dx / s, cy + dy / s]; };
        const lineEnds = l => {
            let [p, q] = [l.points?.[0] || [l.x, l.y], l.points?.[l.points.length - 1] || [l.x + l.w, l.y + l.h]];
            const f = l.from && byId(l.from), t = l.to && byId(l.to), bd = l.bends || [];
            if (f) p = edgePoint(f, bd[0] || (t ? centerOf(t) : q)); if (t) q = edgePoint(t, bd[bd.length - 1] || (f ? centerOf(f) : p));
            return [p, q];
        };
        // les points du milieu d'un trait : ses coudes, ou le chemin qui contourne les éléments
        const routeCache = new Map(), lastRoute = new Map();
        function avoidRoute(l, p, q) {
            const pad = 14, obs = items.filter(o => o.id !== l.from && o.id !== l.to && !['line', 'draw', 'frame'].includes(o.type) && !hiddenIds.has(o.id)).map(o => [o.x - pad, o.y - pad, o.x + o.w + pad, o.y + o.h + pad]);
            const segHits = (a, b2) => obs.some(([x0, y0, x1, y1]) => { // le segment coupe-t-il ce rectangle ?
                let t0 = 0, t1 = 1; const dx = b2[0] - a[0], dy = b2[1] - a[1];
                for (const [pp, qq] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) { if (pp === 0) { if (qq < 0) return false; } else { const r = qq / pp; if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } }
                return t0 < t1; });
            if (!segHits(p, q)) { lastRoute.set(l.id, []); return []; }
            if (drag && ['move', 'resize', 'end', 'bend'].includes(drag.kind) && lastRoute.has(l.id) && !drag.start?.some(s0 => s0.id === l.id)) return lastRoute.get(l.id); // recalculé au lâcher
            const near = obs.filter(r => r[2] > Math.min(p[0], q[0]) - 400 && r[0] < Math.max(p[0], q[0]) + 400 && r[3] > Math.min(p[1], q[1]) - 400 && r[1] < Math.max(p[1], q[1]) + 400);
            const key = JSON.stringify([p.map(Math.round), q.map(Math.round), near.map(r => r.map(Math.round))]);
            if (routeCache.has(key)) { lastRoute.set(l.id, routeCache.get(key)); return routeCache.get(key); }
            const X0 = Math.min(p[0], q[0], ...obs.map(r => r[0])) - 60, Y0 = Math.min(p[1], q[1], ...obs.map(r => r[1])) - 60, X1 = Math.max(p[0], q[0], ...obs.map(r => r[2])) + 60, Y1 = Math.max(p[1], q[1], ...obs.map(r => r[3])) + 60;
            const cell = Math.max(16, Math.ceil(Math.max(X1 - X0, Y1 - Y0) / 140)), C = Math.ceil((X1 - X0) / cell) + 1, R = Math.ceil((Y1 - Y0) / cell) + 1;
            const blocked = new Uint8Array(C * R);
            obs.forEach(([x0, y0, x1, y1]) => { for (let r = Math.max(0, Math.floor((y0 - Y0) / cell)); r <= Math.min(R - 1, Math.floor((y1 - Y0) / cell)); r++) for (let c = Math.max(0, Math.floor((x0 - X0) / cell)); c <= Math.min(C - 1, Math.floor((x1 - X0) / cell)); c++) blocked[r * C + c] = 1; });
            const toC = pt => [Math.max(0, Math.min(C - 1, Math.round((pt[0] - X0) / cell))), Math.max(0, Math.min(R - 1, Math.round((pt[1] - Y0) / cell)))];
            const [sc, sr] = toC(p), [gc, gr] = toC(q), S0 = sr * C + sc, G = gr * C + gc; blocked[S0] = 0; blocked[G] = 0;
            // A* sur la grille, avec une pénalité pour chaque virage (des chemins nets)
            const N = C * R, cost = new Float64Array(N * 4).fill(Infinity), from = new Int32Array(N * 4).fill(-1), heap = [];
            const push = (f, s0) => { heap.push([f, s0]); let i = heap.length - 1; while (i) { const pi = (i - 1) >> 1; if (heap[pi][0] <= heap[i][0]) break; [heap[pi], heap[i]] = [heap[i], heap[pi]]; i = pi; } };
            const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l0 = 2 * i + 1, r0 = l0 + 1; let m = i; if (l0 < heap.length && heap[l0][0] < heap[m][0]) m = l0; if (r0 < heap.length && heap[r0][0] < heap[m][0]) m = r0; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
            const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], h0 = n => Math.abs(n % C - gc) + Math.abs(Math.floor(n / C) - gr);
            for (let d = 0; d < 4; d++) { cost[S0 * 4 + d] = 0; push(h0(S0), S0 * 4 + d); }
            let end = -1, guard = 0;
            while (heap.length && guard++ < 200000) {
                const [, st] = pop(), n = st >> 2, d = st & 3, c0 = cost[st];
                if (n === G) { end = st; break; }
                const c = n % C, r = Math.floor(n / C);
                for (let nd = 0; nd < 4; nd++) { const nc = c + D[nd][0], nr = r + D[nd][1]; if (nc < 0 || nr < 0 || nc >= C || nr >= R) continue; const m = nr * C + nc; if (blocked[m]) continue; const ns = m * 4 + nd, v = c0 + 1 + (nd !== d ? 4 : 0); if (v < cost[ns]) { cost[ns] = v; from[ns] = st; push(v + h0(m), ns); } }
            }
            let out = [];
            if (end >= 0) {
                const cells = []; for (let st = end; st >= 0; st = from[st]) cells.unshift(st);
                for (let i = 1; i < cells.length - 1; i++) if ((cells[i] & 3) !== (cells[i + 1] & 3)) { const n = cells[i] >> 2; out.push([X0 + (n % C) * cell, Y0 + Math.floor(n / C) * cell]); }
                // le premier et le dernier coude alignés sur les bouts (traits bien droits)
                if (out.length) { const d1 = cells[1] & 3; if (d1 < 2) out[0][1] = p[1]; else out[0][0] = p[0]; const dn = cells[cells.length - 1] & 3, L = out[out.length - 1]; if (dn < 2) L[1] = q[1]; else L[0] = q[0]; }
            }
            if (routeCache.size > 300) routeCache.clear(); routeCache.set(key, out); lastRoute.set(l.id, out);
            return out;
        }
        const routePts = l => { const [p, q] = lineEnds(l); const mid = l.bends?.length ? l.bends : l.path === 'avoid' ? avoidRoute(l, p, q) : []; return [p, ...mid, q]; };
        const fixLine = l => { const pts = routePts(l), xs = pts.map(v => v[0]), ys = pts.map(v => v[1]); l.points = [pts[0], pts[pts.length - 1]]; l.x = Math.min(...xs); l.y = Math.min(...ys); l.w = Math.max(4, Math.max(...xs) - l.x); l.h = Math.max(4, Math.max(...ys) - l.y); };
        // ── rendu ──
        const els = new Map(), sigs = new Map();
        let hiddenIds = new Set(), lockedIds = new Set(); // calques cachés ou verrouillés, cadres repliés
        // ce qui change le dessin d'un élément (pas sa place) ; un trait qui contourne change aussi quand un obstacle bouge
        const contentSig = it => { const {x, y, z, w, h, locked, ...rest} = it; if (it.type === 'line') return JSON.stringify(it) + (it.path === 'avoid' && !it.bends?.length ? JSON.stringify(routePts(it)) : ''); if (it.type === 'gaps') return JSON.stringify(rest) + items.filter(i => i.type === 'person').map(i => i.person_id).join(','); if (it.type === 'columns') return JSON.stringify({...rest, w, h}) + colCounts(it).join(','); return ['timeline', 'map', 'frame'].includes(it.type) ? JSON.stringify({...rest, w, h}) : JSON.stringify(rest); };
        function itemInner(it) {
            it = safeItem(it); // couleurs et masque filtrés (voir safeItem)
            const LIST_CSS = {bullet: 'disc', num: 'decimal', roman: 'upper-roman', alpha: 'lower-alpha', ALPHA: 'upper-alpha', dash: '"– "', check: '"☐ "'};
            const txt = v => { if (!it.list || !LIST_CSS[it.list] || !v) return esc(v || '').replace(/\n/g, '<br>'); const tag = ['num', 'roman', 'alpha', 'ALPHA'].includes(it.list) ? 'ol' : 'ul'; return `<${tag} class="h-bi-list" style="list-style-type:${LIST_CSS[it.list]}">${String(v).split('\n').map(li => `<li>${esc(li) || '&nbsp;'}</li>`).join('')}</${tag}>`; };
            const textStyle = `font-size:${it.fs || 18}px;color:${it.color || '#111'};font-weight:${it.weight || (it.bold ? 700 : 400)};font-style:${it.italic ? 'italic' : 'normal'};text-decoration:${[it.underline && 'underline', it.strike && 'line-through'].filter(Boolean).join(' ') || 'none'};text-align:${['left', 'center', 'right', 'justify'].includes(it.align) ? it.align : 'left'};font-family:${esc(cssFont(it.font))}`;
            switch (it.type) {
                case 'shape': if (it.mask) return `<div class="h-bi-mask" style="background:${it.fill || '#bde0fe'};-webkit-mask-image:url(${it.mask});mask-image:url(${it.mask})"></div><div class="h-bi-text is-center" data-bd-text style="${textStyle};text-align:${it.align || 'center'}">${txt(it.text)}</div>`;
                    return `<svg class="h-bi-svg" viewBox="0 0 ${it.w} ${it.h}" preserveAspectRatio="none" style="overflow:visible"><g fill="${it.fill || '#bde0fe'}" stroke="${it.stroke || '#1d3557'}" stroke-width="${it.sw ?? 2}" ${it.dash ? `stroke-dasharray="${dashArray(it.dash, it.sw ?? 2)}" stroke-linecap="round"` : ''} vector-effect="non-scaling-stroke">${shapePath(it.shape, it.w, it.h, it)}</g></svg><div class="h-bi-text is-center" data-bd-text style="${textStyle};text-align:${it.align || 'center'}">${txt(it.text)}</div>`;
                case 'note': return `<div class="h-bi-note${it.hyp ? ' is-hyp-' + it.hyp : ''}" style="background:${it.fill || NOTE_COLORS[0]}">${it.hyp ? `<span class="h-bi-hyp">${HYP[it.hyp]?.[0] || ''} ${esc(HYP[it.hyp]?.[1] || '')}</span>` : ''}<div class="h-bi-text" data-bd-text style="${textStyle}">${txt(it.text)}</div></div>`;
                case 'text': return `<div class="h-bi-text" data-bd-text style="${textStyle}">${txt(it.text) || '<span class="muted">' + i18n('Texte') + '</span>'}</div>`;
                case 'draw': return `<svg class="h-bi-svg" viewBox="0 0 ${it.vw || it.w} ${it.vh || it.h}" preserveAspectRatio="none" style="overflow:visible">${drawSvg(it)}</svg>`;
                case 'table': return tableHtml(it);
                case 'line': {
                    // la légende : position le long du trait, côté, décalage, angle, police, taille, cadre
                    const lineLabel = (it, dPath, x0, y0, P, Q) => {
                        const t = Math.max(0, Math.min(100, it.lbPos ?? 50)) / 100;
                        let at = [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t], ang = Math.atan2(Q[1] - P[1], Q[0] - P[0]);
                        try { const pe = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pe.setAttribute('d', dPath); const L = pe.getTotalLength(); if (L > 0) { const a = pe.getPointAtLength(L * t), b = pe.getPointAtLength(Math.min(L, L * t + 1)), c0 = pe.getPointAtLength(Math.max(0, L * t - 1)); at = [a.x, a.y]; ang = Math.atan2(b.y - c0.y, b.x - c0.x); } } catch (_) {}
                        const side = it.lbSide || 'on', off = side === 'on' ? 0 : (it.lbOffset ?? 14) * (side === 'above' ? -1 : 1);
                        let rot = it.lbRotate ? ang * 180 / Math.PI : 0; if (rot > 90) rot -= 180; if (rot < -90) rot += 180;
                        const nx = -Math.sin(it.lbRotate ? rot * Math.PI / 180 : 0), ny = Math.cos(it.lbRotate ? rot * Math.PI / 180 : 0);
                        const cx = at[0] + x0 - it.x + nx * off, cy = at[1] + y0 - it.y + ny * off;
                        const bg = it.lbBg ?? '#ffffff', bw = it.lbBw ?? 0, pad = it.lbPad ?? 4;
                        const st = [`left:${cx}px`, `top:${cy}px`, `font-size:${it.lbSize || 13}px`, `color:${it.lbColor || '#111111'}`, `font-family:${esc(cssFont(it.lbFont))}`, `font-weight:${it.lbBold ? 700 : 400}`, `font-style:${it.lbItalic ? 'italic' : 'normal'}`,
                            `background:${bg}`, `border:${bw}px solid ${it.lbBorder || '#111111'}`, `padding:${Math.round(pad * .5)}px ${pad + 2}px`, `border-radius:${it.lbRadius ?? 4}px`, `transform:translate(-50%,-50%)${rot ? ` rotate(${rot.toFixed(1)}deg)` : ''}`, bg === 'transparent' ? 'box-shadow:none' : ''].join(';');
                        return `<div class="h-bi-linelabel" style="${st}">${esc(it.text)}</div>`;
                    };
                    const all = routePts(it), p = all[0], q = all[all.length - 1], pad = 30, xs = all.map(v => v[0]), ys = all.map(v => v[1]), x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
                    const P = [p[0] - x0, p[1] - y0], Q = [q[0] - x0, q[1] - y0], w = Math.max(...xs) - Math.min(...xs) + pad * 2, h = Math.max(...ys) - Math.min(...ys) + pad * 2;
                    const loc = all.map(v => [+(v[0] - x0).toFixed(1), +(v[1] - y0).toFixed(1)]);
                    const dPath = all.length > 2 ? (it.path === 'curve' ? smooth(loc) : 'M' + loc.map(v => v.join(',')).join(' L')) : linePath(it.path === 'avoid' ? 'straight' : it.path || (it.curved ? 'curve' : 'straight'), P, Q, it.sw || 2), da = dashArray(it.dash, it.sw || 2);
                    const mk = `bdm-${it.id}`, hs = it.hs || headSize(it), c = it.color || '#111', hS = headOf(it, 'start'), hE = headOf(it, 'end');
                    const marker = (id0, shape) => shape === 'none' ? '' : `<marker id="${id0}" viewBox="0 0 10 10" refX="${HEAD_REF[shape]}" refY="5" markerWidth="${hs}" markerHeight="${hs}" markerUnits="userSpaceOnUse" orient="auto-start-reverse" overflow="visible">${HEAD_SVG[shape](it.headColor || c)}</marker>`;
                    return `<svg class="h-bi-line" style="left:${x0 - it.x}px;top:${y0 - it.y}px;width:${w}px;height:${h}px" viewBox="0 0 ${w} ${h}"><defs>${marker(mk + 's', hS)}${marker(mk + 'e', hE)}</defs>
                        <path class="h-bi-hit" d="${dPath}"/><path d="${dPath}" fill="none" stroke="${it.color || '#111'}" stroke-width="${it.sw || 2}" stroke-linecap="round" stroke-linejoin="round" ${da ? `stroke-dasharray="${da}"` : ''} ${hE !== 'none' ? `marker-end="url(#${mk}e)"` : ''} ${hS !== 'none' ? `marker-start="url(#${mk}s)"` : ''}/></svg>${it.text ? lineLabel(it, dPath, x0, y0, P, Q) : ''}`;
                }
                case 'media': {
                    const m = media[it.media_id]; if (!m) return `<div class="h-bi-card">${esc(i18n('Média introuvable'))}</div>`;
                    const k = kindOfMedia(m), title = esc(m.title || m.filename);
                    if (k === 'image') { const full = mediaUrl(m), now = BT()?.displayNow(full), url = BT() ? now?.url : full; return `<img class="h-bi-img" data-bd-full="${esc(full)}"${url ? ` src="${esc(url)}"` : ''} alt="${esc(ext.access?.mediaAlt?.(it.media_id) || it.text || m.title || '')}" draggable="false" decoding="async">${it.text ? `<div class="h-bi-caption">${esc(it.text)}</div>` : ''}`; } // c) à l'écran : la copie légère (≤ 2048 px, entière) ; l'original pour l'export
                    if (k === 'video') return `<video class="h-bi-img" src="${esc(mediaUrl(m))}" controls preload="metadata"></video>`;
                    if (k === 'audio') return `<div class="h-bi-card h-bi-audio"><strong>🎧 ${title}</strong><audio src="${esc(mediaUrl(m))}" controls preload="none"></audio></div>`;
                    if (k === 'table') return `<div class="h-bi-card h-bi-pdf"><span class="h-bi-big">📊</span><strong data-i18n-off>${title}</strong><small>${esc(i18n('Tableur · double-clic pour le télécharger'))}</small></div>`; // 📊 jamais d'aperçu vivant (lib/tableurs.php)
                    return it.preview ? `<iframe class="h-bi-frame" src="${esc(mediaUrl(m))}" title="${title}"></iframe>` : `<div class="h-bi-card h-bi-pdf"><span class="h-bi-big">📄</span><strong data-i18n-off>${title}</strong><small>${esc(i18n('PDF · double-clic pour l’ouvrir'))}</small></div>`;
                }
                case 'txcrop': return BT() ? BT().html(it, media) : `<div class="h-bi-card">📜 ${esc(it.title || '')}</div>`;
                case 'webimage': return `<img class="h-bi-img" src="${esc(it.url)}" alt="" draggable="false" referrerpolicy="no-referrer" loading="lazy">`;
                case 'weblink': { let host0 = ''; try { host0 = new URL(it.url).hostname; } catch (_) {} return `<div class="h-bi-card h-bi-web"><span class="h-bi-big">🌐</span><strong>${esc(it.title || host0 || it.url)}</strong><small>${esc(host0)}</small></div>`; }
                case 'tag': return `<span class="h-bi-tag" style="background:${it.fill || '#0066cc'};color:${it.color || '#fff'}">🏷 <span data-i18n-off>${esc(it.text || i18n('étiquette'))}</span></span>`;
                case 'folder': return `<div class="h-bi-card h-bi-folder" style="--fc:${it.fill || '#f5c542'}"><span class="h-bi-big">📁</span><strong data-i18n-off>${esc(it.title || i18n('Dossier'))}</strong><small>${esc(i18n('double-clic pour ouvrir'))}</small></div>`;
                case 'recueil': return `<div class="h-bi-card h-bi-recueil"><span class="h-bi-big">📚</span><strong data-i18n-off>${esc(it.title || i18n('Recueil'))}</strong><small>${esc(i18n('Recueil · double-clic pour l’ouvrir'))}</small></div>`;
                case 'person': return `<div class="h-bi-card h-bi-person" data-bd-person="${Number(it.person_id)}"><span class="h-bi-avatar">👤</span><span class="h-bi-pinfo"><strong data-i18n-off>${esc(it.title || i18n('Fiche'))}</strong><small></small></span></div>`;
                case 'timeline': return `<div class="h-bi-timeline"><header>🗓 <span data-i18n-off>${esc(it.title || i18n('Frise'))}</span></header><div class="h-bi-tlbody" data-bd-tl>${window.LCNDA_UI.spinner(i18n('Chargement de la frise…'))}</div></div>`;
                case 'map': return `<div class="h-bi-mapbox"><header>🗺 <span data-i18n-off>${esc(it.title || i18n('Carte'))}</span></header><div class="h-bi-mapbody" data-bd-map>${window.LCNDA_UI.spinner(i18n('Chargement de la carte…'))}</div></div>`;
                case 'frame': return `<div class="h-bi-section${it.collapsed ? ' is-collapsed' : ''}" style="--fc:${it.fill || '#eef4ff'};--fb:${it.stroke || '#9fb7d9'}"><header><button type="button" class="h-bi-fold" data-bd-fold title="${esc(i18n(it.collapsed ? 'Déplier' : 'Replier'))}">${it.collapsed ? '▸' : '▾'}</button><span data-i18n-off>${esc(it.title || i18n('Cadre'))}</span>${it.collapsed ? `<small>${esc(plural(framed(it).length, 'élément'))}</small>` : ''}</header></div>`;
                case 'gaps': return `<div class="h-bi-gaps"><header>🔎 <span data-i18n-off>${esc(it.title || i18n('Ce qui manque'))}</span></header><div class="h-bi-gapsbody" data-bd-gaps>${window.LCNDA_UI.spinner(i18n('Chargement…'))}</div></div>`;
                case 'agecalc': { const birth = it.calcMode === 'birth', [r1, r2] = ageCalc(it), num = (k, ph) => `<input type="number" inputmode="numeric" data-bd-calc="${k}" value="${esc(it[k] ?? '')}" placeholder="${esc(ph)}">`;
                    return `<div class="h-bi-agecalc"><header>🧮 <span data-i18n-off>${esc(it.title || i18n('Calculette d’âge'))}</span><button type="button" data-bd-inl="agemode" title="${esc(i18n(birth ? 'Calculer l’année de naissance' : 'Calculer l’âge'))}">⇄</button></header>
                        <div class="h-bi-agerow">${birth ? `<label>${esc(i18n('né en'))} ${num('calcBorn', '1751')}</label>` : `<label>${esc(i18n('âge'))} ${num('calcAge', '42')}</label>`}<label>${esc(i18n('en (année)'))} ${num('calcYear', '1793')}</label></div>
                        <output data-bd-calcout><b>${esc(r1 || '—')}</b><small>${esc(r2)}</small></output></div>`; }
                case 'checklist': { const l = it.checks || [];
                    return `<div class="h-bi-check"><header>☐ <span data-i18n-off>${esc(it.title || i18n('Liste à cocher'))}</span><span class="h-bi-ckcount">${l.filter(c => c.done).length}/${l.length}</span></header><ul>${l.map((c, i) => `<li class="${c.done ? 'is-done' : ''}"><input type="checkbox" data-bd-ck="${i}" ${c.done ? 'checked' : ''} aria-label="${esc(i18n('Cocher'))}"><input type="text" data-bd-cktext="${i}" value="${esc(c.t || '')}" placeholder="${esc(i18n('à faire…'))}"><button type="button" data-bd-inl="ckdel" data-i="${i}" title="${esc(i18n('Enlever cette ligne'))}">×</button></li>`).join('')}</ul><button type="button" class="h-bi-ckadd" data-bd-inl="ckadd">${esc(i18n('＋ Ajouter une ligne'))}</button></div>`; }
                case 'columns': { const c = colsOf(it), cnt = colCounts(it);
                    return `<div class="h-bi-cols">${c.map((t, i) => `<section><header><input type="text" data-bd-colname="${i}" value="${esc(t)}" maxlength="60" aria-label="${esc(i18n('Nom de la colonne'))}"><span class="h-bi-colcount" data-bd-colcount="${i}">${cnt[i]}</span></header></section>`).join('')}</div>`; }
                case 'compare': { const src = k => it[k ? 'media_id2' : 'media_id'] ? mediaUrl(media[it[k ? 'media_id2' : 'media_id']]) : okUrl(it[k ? 'url2' : 'url']) || '', z = it.cz || {k: 1, x: 0, y: 0}, tf = `transform:translate(${z.x}px,${z.y}px) scale(${z.k})`;
                    return `<div class="h-bi-cmp"><header>🔍 <span data-i18n-off>${esc(it.title || i18n('Deux actes côte à côte'))}</span><button type="button" data-bd-inl="cmpreset" title="${esc(i18n('Revenir à la taille normale'))}">1:1</button></header><div class="h-bi-cmpbody">${[0, 1].map(k => `<div class="h-bi-cmpimg" data-bd-cmp><img src="${esc(src(k))}" alt="" draggable="false" style="${tf}"></div>`).join('')}</div></div>`; }
                case 'widget': return `<div class="h-bi-widget" data-bd-widget="${esc(it.target)}">${window.LCNDA_UI.spinner(i18n('Chargement du widget…'))}</div>`;
                case 'card': { const u = okUrl(it.url), lab = it.source || (u ? (() => { try { return new URL(u).hostname; } catch (_) { return ''; } })() : '') || i18n('source');
                    return `<div class="h-bi-card h-bi-dcard"><span class="h-bi-big">${esc(it.icon || '📋')}</span><strong data-i18n-off>${esc(it.title || '—')}</strong>${it.sub ? `<small data-i18n-off>${esc(it.sub)}</small>` : ''}${u ? `<a class="h-bi-src" data-bd-src href="${esc(u)}" target="_blank" rel="noopener noreferrer" title="${esc(u)}">↗ <span data-i18n-off>${esc(lab)}</span></a>` : `<button type="button" class="h-bi-src" data-bd-openlink title="${esc(i18n('Revenir là d’où ça vient'))}">↗ <span data-i18n-off>${esc(lab)}</span></button>`}</div>`; }
                case 'data': return `<div class="h-bi-data"><div data-bd-live></div></div>`;
                case 'link': case 'screen': {
                    const sc = ext.appScreen, label = it.title || sc?.label(it.target) || it.target;
                    if (it.preview && sc?.valid(it.target)) return `<div class="h-bi-screen"><header>📺 <span data-i18n-off>${esc(label)}</span><button type="button" data-bd-openlink title="${esc(i18n('Ouvrir en grand'))}">↗</button></header><iframe src="${esc(sc.url({target: it.target, sidebar: false, layout: it.layout}))}" title="${esc(label)}" loading="lazy"></iframe></div>`;
                    return `<div class="h-bi-card h-bi-link"><span class="h-bi-big">📺</span><strong data-i18n-off>${esc(label)}</strong><small>${esc(i18n('Écran de l’app · double-clic pour l’ouvrir'))}</small></div>`;
                }
            }
            return '';
        }
        function render(keepInspector = false) {
            const hiddenL = new Set(layers.filter(l => l.hidden).map(l => l.id)), lockedL = new Set(layers.filter(l => l.locked).map(l => l.id));
            hiddenIds = new Set(items.filter(i => i.hidden || (i.layer && hiddenL.has(i.layer))).map(i => i.id)); lockedIds = new Set(items.filter(i => i.layer && lockedL.has(i.layer)).map(i => i.id)); // i.hidden : masqué seul (🗂 Calques et éléments)
            items.filter(f => f.type === 'frame' && f.collapsed).forEach(f => framed(f).forEach(i => hiddenIds.add(i.id)));
            items.forEach(i => { if (i.type === 'line' && (hiddenIds.has(i.from) || hiddenIds.has(i.to))) hiddenIds.add(i.id); });
            if (hiddenIds.size || lockedIds.size) sel = new Set([...sel].filter(k => !hiddenIds.has(k) && !lockedIds.has(k))); // caché ou verrouillé par son calque : ni choisi, ni bougé, ni supprimé
            items.forEach(it => { if (it.type === 'line') fixLine(it); });
            const seen = new Set();
            [...items].sort((a, b) => (a.z || 0) - (b.z || 0)).forEach((it, i) => { seen.add(it.id); paintOne(it, i); });
            for (const [k, el] of els) if (!seen.has(k)) { el.remove(); els.delete(k); sigs.delete(k); }
            drawGroups();
            drawSelection(keepInspector);
            root.querySelector('[data-bd-empty]')?.toggleAttribute('hidden', items.length > 0);
            afterRender();
        }
        /** un élément dessiné à sa place (i : son rang, pour zIndex ; sans rang, il garde le sien) */
        function paintOne(it, i) {
            let el = els.get(it.id);
            if (!el) { el = document.createElement('div'); el.className = 'h-bi'; el.dataset.bi = it.id; world.appendChild(el); els.set(it.id, el); }
            const sig = contentSig(it);
            if (sigs.get(it.id) !== sig) { el.innerHTML = itemInner(it) + cmtBubble(it) + srcLine(it) + stampHtml(it); sigs.set(it.id, sig); hydrate(el, it); }
            el.className = `h-bi is-type-${it.type}${sel.has(it.id) ? ' is-sel' : ''}${it.locked ? ' is-locked' : ''}${it.group ? ' is-grouped' : ''}${lockedIds.has(it.id) ? ' is-layerlocked' : ''}`;
            el.hidden = hiddenIds.has(it.id);
            Object.assign(el.style, {left: it.x + 'px', top: it.y + 'px', width: it.w + 'px', height: it.h + 'px', ...(i === undefined ? {} : {zIndex: String(10 + i)}), transform: it.rot ? `rotate(${it.rot}deg)` : '', opacity: it.opacity !== undefined && it.opacity < 1 ? String(it.opacity) : ''});
            // arrondi (notes, médias, tableurs, étiquettes) et contour des médias
            if (it.radius !== undefined && it.type !== 'shape') el.style.setProperty('--r', it.radius + 'px'); else el.style.removeProperty('--r');
            if ((it.bw || 0) > 0 && ['media', 'webimage'].includes(it.type)) { el.style.setProperty('--bw', it.bw + 'px'); el.style.setProperty('--bc', it.stroke || '#111111'); } else { el.style.removeProperty('--bw'); el.style.removeProperty('--bc'); }
            el.querySelectorAll('td.is-cell').forEach(td => td.classList.remove('is-cell'));
            if (cellSel?.id === it.id && sel.has(it.id)) { const r0 = Math.min(cellSel.r, cellSel.r2 ?? cellSel.r), r1 = Math.max(cellSel.r, cellSel.r2 ?? cellSel.r), c0 = Math.min(cellSel.c, cellSel.c2 ?? cellSel.c), c1 = Math.max(cellSel.c, cellSel.c2 ?? cellSel.c); el.querySelectorAll('td[data-r]').forEach(td => { const r = Number(td.dataset.r), c = Number(td.dataset.c); if (r >= r0 && r <= r1 && c >= c0 && c <= c1) td.classList.add('is-cell'); }); }
            return el;
        }
        /* 🐢→🐇 (tableaux-plus, c) glisser des éléments : une image par écran au plus (requestAnimationFrame) ; les éléments bougés
         * seulement déplacés (transform, will-change : pas de nouveau dessin de leur contenu, ni d'une grande image), les traits qui leur
         * sont accrochés redessinés, le panneau de droite laissé tel quel ; tout est remis à sa place (left / top) au lâcher. */
        let moveRaf = 0;
        function moveFrame() {
            moveRaf = 0; if (!drag || drag.kind !== 'move') return;
            const moved = new Set();
            for (const s0 of drag.start) {
                const it = byId(s0.id), el = it && els.get(it.id); if (!el) continue; moved.add(it.id);
                if (it.type === 'line') continue;
                el.classList.add('is-moving');
                el.style.transform = `translate(${it.x - s0.x}px,${it.y - s0.y}px)${it.rot ? ` rotate(${it.rot}deg)` : ''}`;
            }
            items.forEach(l => { if (l.type === 'line' && (moved.has(l.id) || moved.has(l.from) || moved.has(l.to))) { fixLine(l); paintOne(l); } });
            if (drag.start.some(s0 => byId(s0.id)?.group)) drawGroups();
            const s0 = drag.start.find(q => byId(q.id)?.type !== 'line') || drag.start[0], it0 = s0 && byId(s0.id); // le cadre de sélection suit, sans être refait
            if (it0 && !selLayer.hidden && !selLayer.classList.contains('is-line')) selLayer.style.transform = `translate(${it0.x - s0.x}px,${it0.y - s0.y}px)`; else drawSelection(true);
        }
        function endMoveFrame() { cancelAnimationFrame(moveRaf); moveRaf = 0; selLayer.style.transform = ''; world.querySelectorAll('.h-bi.is-moving').forEach(el => el.classList.remove('is-moving')); }
        // ── fiche posée : ce qu'elle montre (photo, dates, années, lieux, métier, âge, parents), lu dans la fiche ──
        const PSHOW = [['photo', 'Photo'], ['dates', 'Dates complètes'], ['years', 'Années'], ['places', 'Lieux'], ['job', 'Métier'], ['age', 'Âge'], ['parents', 'Parents']].map(([k, l]) => [k, i18n(l)]);
        function fillPersonCard(c, it, p) {
            const show = (it.pshow ?? 'photo,years').split(',');
            c.classList.add('gender-' + (p.gender || 'unknown')); c.classList.toggle('is-missing', !!p.missing);
            c.querySelector('strong').textContent = it.title || p.name;
            const av = c.querySelector('.h-bi-avatar'); av.hidden = !show.includes('photo');
            if (show.includes('photo') && window.LCNDA_UI?.avatarOn?.()) { av.classList.add('is-lc'); av.innerHTML = window.LCNDA_UI.avatar({...p, photo: p.portrait ? `media/${encodeURIComponent(p.portrait)}` : ''}, 48); } // K7 : le portrait commun
            else if (show.includes('photo') && p.portrait) av.innerHTML = `<img src="media/${encodeURIComponent(p.portrait)}" alt="">`;
            const age = (() => { const b = p.birth?.year, d = p.death?.year || (p.living === 'living' ? new Date().getFullYear() : null); return b && d && d >= b ? `${d - b} ans` : ''; })();
            const lines = [
                show.includes('dates') ? [p.birth?.date && `° ${p.birth.date}`, p.death?.date && `† ${p.death.date}`].filter(Boolean).join('  ') : show.includes('years') ? yearsOf(p) : '',
                show.includes('places') ? [p.birth?.place && `° ${p.birth.place}`, p.death?.place && `† ${p.death.place}`].filter(Boolean).join(' · ') : '',
                show.includes('job') ? p.occupation : '', show.includes('age') && age ? (p.death?.year ? i18n('mort à {age}', {age}) : age) : '',
            ].filter(Boolean);
            c.querySelector('small').innerHTML = lines.map(esc).join('<br>');
            if (show.includes('parents') && p.parents?.length) { const slot = document.createElement('em'); slot.className = 'h-bi-pparents'; c.querySelector('small').append(slot); Promise.all(p.parents.map(personBrief)).then(ps => { slot.innerHTML = `<br>${ps.map(x => esc(x.name)).join(' et ')}`; }); }
        }
        // ── frise vivante : les événements d'une personne (ou de sa famille) sur une ligne du temps ──
        async function fillTimeline(el, it) {
            const box = el.querySelector('[data-bd-tl]'); if (!box) return;
            if (!it.person_id) { box.innerHTML = `<p class="muted">${esc(i18n('Choisis la personne à droite.'))}</p>`; return; }
            const me = await personData(it.person_id, true);
            let evs = me.events.map(e => ({...e, who: ''}));
            if (it.tlMode === 'family') {
                const others = [...me.partners.map(x => x.id), ...me.children].filter(Boolean);
                const ps = await peopleFull(others);
                ps.forEach(o => o.events.filter(e => e.scope === 'person').forEach(e => evs.push({...e, who: o.first_name || o.name})));
            }
            const seen = new Set(); evs = evs.filter(e => e.year && !seen.has(e.id + e.scope) && seen.add(e.id + e.scope)).sort((a, b) => a.year - b.year);
            if (!evs.length) { box.innerHTML = '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📅</span><span class="empty-line-text">' + esc(i18n('Aucun événement daté.')) + '</span></p>'; return; }
            const W = Math.max(200, it.w - 16), H = Math.max(80, it.h - 34), y0 = Math.round(H / 2), pad = 30;
            const minY = evs[0].year, maxY = Math.max(evs[evs.length - 1].year, minY + 1), X = yr => pad + (yr - minY) / (maxY - minY) * (W - pad * 2);
            const step = [1, 2, 5, 10, 20, 25, 50, 100].find(s0 => (maxY - minY) / s0 <= 12) || 200;
            let ticks = ''; for (let yr = Math.ceil(minY / step) * step; yr <= maxY; yr += step) ticks += `<line x1="${X(yr)}" y1="${y0 - 5}" x2="${X(yr)}" y2="${y0 + 5}" stroke="#888"/><text x="${X(yr)}" y="${y0 + 18}" text-anchor="middle" font-size="10" fill="#777">${yr}</text>`;
            // étiquettes au-dessus et au-dessous, sur plusieurs rangs pour ne pas se chevaucher
            const lanes = {up: [], down: []}, fs = Math.max(9, Math.min(13, (it.fs || 12)));
            const marks = evs.map((e, n) => {
                const x = X(e.year), side = n % 2 ? 'down' : 'up', label = `${e.year} · ${e.kind}${e.who ? ' (' + e.who + ')' : ''}`, sub = e.place || '', wTxt = Math.max(label.length, sub.length) * fs * .55;
                const L = lanes[side]; let lane = 0; while (L[lane] !== undefined && L[lane] > x - wTxt / 2 - 6) lane++; L[lane] = x + wTxt / 2;
                const dy = (26 + lane * (fs * 2.6)) * (side === 'up' ? -1 : 1), ty = y0 + dy;
                return `<line x1="${x}" y1="${y0}" x2="${x}" y2="${ty + (side === 'up' ? 4 : -fs)}" stroke="${esc(e.color || '#2a7de1')}" stroke-opacity=".5"/><circle cx="${x}" cy="${y0}" r="5" fill="${esc(e.color || '#2a7de1')}" stroke="#fff" stroke-width="1.5"/>
                    <text x="${x}" y="${ty}" text-anchor="middle" font-size="${fs}" font-weight="600" fill="currentColor">${esc(label)}</text>${sub ? `<text x="${x}" y="${ty + fs * 1.15}" text-anchor="middle" font-size="${fs - 1}" fill="#777">${esc(sub)}</text>` : ''}`;
            }).join('');
            box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><line x1="${pad / 2}" y1="${y0}" x2="${W - pad / 2}" y2="${y0}" stroke="#333" stroke-width="2"/>${ticks}${marks}</svg>`;
        }
        // ── carte : les lieux d'une personne, de sa famille ou d'une enquête, et des repères posés à la main ──
        // la liste des enquêtes : lue une fois par tableau ouvert
        let invP = null;
        const invList = () => (invP ||= api('research_lists', {kind: 'investigations'}).then(r => r.rows || []).catch(() => { invP = null; return []; }));
        async function mapPoints(it) {
            let pid = 0, family = false;
            const [kind, val] = String(it.mapSrc || '').split(':');
            if (kind === 'person' || kind === 'family') { pid = Number(val); family = kind === 'family'; }
            if (kind === 'investigation') { try { const r = await invList(); pid = Number(r.find(x => Number(x.id) === Number(val))?.person_id) || 0; } catch (_) {} }
            const pts = [], paths = [];
            if (pid) {
                const me = await personData(pid, true), ppl = [me];
                if (family) ppl.push(...await peopleFull([...me.partners.map(x => x.id), ...me.children, ...me.parents].filter(Boolean)));
                ppl.forEach((p, n) => {
                    const evs = p.events.filter(e => Number.isFinite(e.lat) && Number.isFinite(e.lon));
                    evs.forEach(e => pts.push({lat: e.lat, lon: e.lon, label: `${p.first_name || p.name} — ${e.kind}${e.year ? ' ' + e.year : ''} — ${e.place}`, color: e.color || '#2a7de1'}));
                    if (it.mapPath && evs.length > 1) paths.push({coords: evs.map(e => [e.lat, e.lon]), color: n ? '#999' : '#b5523b', dashed: true, width: 2});
                });
            }
            (it.pins || []).forEach(pn => pts.push({lat: pn.lat, lon: pn.lon, label: pn.label || i18n('Repère'), color: pn.color || '#d0021b'}));
            // 🏙 Villes affichées (heritage-villes-carte.js) : des repères en plus, à la couleur choisie (les grandes villes et les lieux de la famille : autour des points)
            const VC = ext.villesCarte; if (VC?.active(it.mapCities)) { const c = VC.norm(it.mapCities); if (c.mode !== 'chosen') { try { await VC.warm(c.mode); } catch (_) {} }
                const bb = pts.length ? [Math.min(...pts.map(q => q.lon)) - 1, Math.min(...pts.map(q => q.lat)) - 1, Math.max(...pts.map(q => q.lon)) + 1, Math.max(...pts.map(q => q.lat)) + 1] : null;
                (VC.citiesFor(c, bb, 40) || []).forEach(v => pts.push({lat: v.lat, lon: v.lon, label: VC.nameOf(v, c), color: c.color})); }
            return {pts, paths};
        }
        async function fillMap(el, it) {
            const box = el.querySelector('[data-bd-map]'); if (!box) return;
            const {pts, paths} = await mapPoints(it);
            if (!ext.miniMap) { box.innerHTML = `<p class="muted">${esc(i18n('Carte indisponible.'))}</p>`; return; }
            const zv = it.mapZone && ext.zoneCarte?.okBox?.(it.mapZone.box) ? ext.zoneCarte.miniView(it.mapZone.box, Math.max(60, it.w), Math.max(60, it.h - 30)) : null; // 🌍 Zone… (heritage-zone-carte.js)
            box.innerHTML = ext.miniMap(pts, paths, {interactive: false, ...(zv ? {view: zv} : {}), height: Math.round(1000 * Math.max(60, it.h - 30) / Math.max(60, it.w)), emptyText: i18n(it.mapSrc || (it.pins || []).length ? 'Aucun lieu avec ses coordonnées.' : 'Choisis à droite une personne, une famille ou une enquête, ou pose des repères.')});
        }
        // ── 🔎 ce qui manque : pour les fiches posées, les dates et lieux clés absents (rien sur les vivants ni les fiches confidentielles) ──
        async function fillGaps(el, it) {
            const box = el.querySelector('[data-bd-gaps]'); if (!box) return;
            const ids = [...new Set(items.filter(i => i.type === 'person' && i.person_id).map(i => Number(i.person_id)))];
            if (!ids.length) { box.innerHTML = A().emptyState({icon: '🔎', text: i18n('Aucune fiche sur ce tableau'), hint: i18n('Pose des fiches : ce qui leur manque s’affichera ici.')}); return; }
            const ps = (await Promise.all(ids.map(personBrief))).filter(p => !p.missing && p.living !== 'living' && !p.private);
            const rows = ps.map(p => { const m = [];
                if (!p.birth?.date && !p.birth?.year) m.push(i18n('date de naissance')); if (!p.birth?.place) m.push(i18n('lieu de naissance'));
                if ((p.partners || []).length && p.partners.every(x => !x.marriage)) m.push(i18n('date et lieu du mariage'));
                if (!p.death?.date && !p.death?.year) m.push(i18n('date de décès')); if (!p.death?.place) m.push(i18n('lieu de décès'));
                return m.length ? `<button type="button" class="h-bi-gapline" data-bd-gapopen="${Number(p.id)}" title="${esc(i18n('Ouvrir la fiche'))}"><strong data-i18n-off>${esc(p.name)}</strong><small>${esc(m.join(' · '))}</small></button>` : ''; }).filter(Boolean);
            if (!box.isConnected) return;
            box.innerHTML = rows.length ? rows.join('') : `<p class="h-bi-gapok">${esc(i18n('✓ Rien ne manque pour les fiches posées.'))}</p>`;
        }
        // ── cadres : ce qui est dedans (entièrement) bouge avec eux ──
        const colCounts = c => { const n = colsOf(c).length, out = Array(n).fill(0); items.forEach(i => { if (!NOCOL.includes(i.type) && !hiddenIds.has(i.id)) { const k = colAt(c, i); if (k >= 0) out[k]++; } }); return out; };
        function snapCols(list) { // lâché dans une colonne : centré dedans, sous l'en-tête
            const moved = new Set(list.map(i => i.id)), cols = items.filter(c => c.type === 'columns' && !moved.has(c.id) && !hiddenIds.has(c.id)); let n0 = 0;
            list.forEach(i => { if (NOCOL.includes(i.type)) return; const c = cols.find(c0 => colAt(c0, i) >= 0); if (!c) return; const k = colAt(c, i), cw = c.w / colsOf(c).length;
                i.x = Math.round(c.x + k * cw + Math.max(6, (cw - i.w) / 2)); i.y = Math.round(Math.max(i.y, c.y + 46)); n0++; });
            if (n0) render();
        }
        const framed = f => items.filter(i => i !== f && i.type !== 'frame' && i.x >= f.x - 1 && i.y >= f.y - 1 && i.x + i.w <= f.x + f.w + 1 && i.y + i.h <= f.y + (f.collapsed ? (f.fh || f.h) : f.h) + 1);
        function hydrate(el, it) {
            if (it.type === 'media' && BT()) el.querySelectorAll('img[data-bd-full]').forEach(img => BT().displayUrl(img.dataset.bdFull).then(r => { if (img.isConnected && r.url && img.getAttribute('src') !== r.url) img.src = r.url; }));
            if (it.type === 'txcrop') BT()?.hydrate(el, it, media);
            if (it.type === 'person') personBrief(it.person_id).then(p => { const c = el.querySelector('.h-bi-person'); if (c) fillPersonCard(c, it, p); });
            if (it.type === 'timeline') fillTimeline(el, it);
            if (it.type === 'map') fillMap(el, it);
            if (it.type === 'data') fillData(el, it);
            if (it.type === 'gaps') fillGaps(el, it);
            if (it.type === 'widget' && ext.renderCustomWidgetInto) { const box = el.querySelector('[data-bd-widget]'); ext.renderCustomWidgetInto(box, it.target).catch?.(() => { box.innerHTML = '<p class="muted">Widget introuvable.</p>'; }); }
        }
        // cadre de sélection et poignées
        const selLayer = document.createElement('div'); selLayer.className = 'h-board-sel'; world.appendChild(selLayer);
        // ce qui est groupé : un cadre pointillé et une pastille « Groupe n » (clic : choisir le groupe)
        const grpLayer = document.createElement('div'); grpLayer.className = 'h-board-groups'; world.prepend(grpLayer);
        let showGroups = (() => { try { return localStorage.getItem('genealogie-board-groups') !== '0'; } catch (_) { return true; } })();
        const GROUP_COLORS = ['#7b2cbf', '#0a9396', '#e85d04', '#2b8a3e', '#c9184a', '#1d4ed8'];
        const groupNames = () => { const order = []; items.forEach(i => { if (i.group && !order.includes(i.group)) order.push(i.group); }); return order.filter(g => items.filter(i => i.group === g).length > 1); };
        function drawGroups() {
            const names = groupNames();
            grpLayer.hidden = !showGroups || !names.length;
            root.querySelector('[data-bd-groups]')?.classList.toggle('is-on', showGroups);
            if (grpLayer.hidden) { grpLayer.innerHTML = ''; return; }
            grpLayer.innerHTML = names.map((g, n) => { const l = items.filter(i => i.group === g), bb = bbox(l); return `<div class="h-bgrp${l.some(i => sel.has(i.id)) ? ' is-sel' : ''}" style="left:${bb.x - 8}px;top:${bb.y - 8}px;width:${bb.w + 16}px;height:${bb.h + 16}px;--g:${GROUP_COLORS[n % GROUP_COLORS.length]}"><button type="button" class="h-bgrp-tag" data-bd-grp="${esc(g)}" title="${esc(i18n('Choisir ce groupe'))}">⧉ ${esc(i18n('Groupe {n}', {n: String(n + 1)}))} · ${l.length}</button></div>`; }).join('');
        }
        let obPanel = null, obRaf = 0; // 🗂 le panneau Calques et éléments, s'il est ouvert
        function drawSelection(keepInspector = false) {
            obSync(); // 🗂 Calques et éléments : la ligne de l'élément choisi surlignée
            const list = [...sel].map(byId).filter(Boolean);
            if (!list.length) { selLayer.hidden = true; if (!keepInspector) renderInspector(); return; }
            const single = list.length === 1 ? list[0] : null;
            if (single?.type === 'line') {
                const [p, q] = lineEnds(single);
                selLayer.hidden = false; Object.assign(selLayer.style, {left: '0px', top: '0px', width: '0px', height: '0px'}); selLayer.className = 'h-board-sel is-line';
                const all = routePts(single), bends = single.bends || [];
                selLayer.innerHTML = single.locked ? '' : `<span class="h-bh" data-bd-end="0" style="left:${p[0]}px;top:${p[1]}px"></span><span class="h-bh" data-bd-end="1" style="left:${q[0]}px;top:${q[1]}px"></span>`
                    + bends.map((v, i) => `<span class="h-bh h-bh-bend" data-bd-bend="${i}" style="left:${v[0]}px;top:${v[1]}px" title="Glisser pour plier · double-clic pour enlever ce coude"></span>`).join('')
                    + all.slice(1).map((v, i) => `<span class="h-bh h-bh-addbend" data-bd-addbend="${i}" style="left:${(v[0] + all[i][0]) / 2}px;top:${(v[1] + all[i][1]) / 2}px" title="Glisser pour ajouter un coude">+</span>`).join('');
            } else {
                const bb = bbox(list); selLayer.hidden = false; selLayer.className = 'h-board-sel';
                Object.assign(selLayer.style, {left: bb.x + 'px', top: bb.y + 'px', width: bb.w + 'px', height: bb.h + 'px'});
                selLayer.innerHTML = list.some(i => i.locked) ? '<span class="h-bsel-lock">🔒</span>' : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(h => `<span class="h-bh h-bh-${h}" data-bd-handle="${h}"></span>`).join('');
            }
            world.appendChild(selLayer); // toujours au-dessus
            if (!keepInspector) renderInspector(); // pas pendant qu'on glisse un curseur ou qu'on choisit une couleur
        }
        ext.boardsInternals.current = {select: ids => { sel = new Set(ids); drawSelection(); }, get items() { return items; }}; // l'éditeur ouvert (pour les essais)
        // ── historique et enregistrement ──
        const snap = () => JSON.stringify({items, layers, steps});
        const commit = () => { const s = snap(); if (hpos >= 0 && history[hpos] === s) return; history = history.slice(0, hpos + 1); history.push(s); if (history.length > 150) history.shift(); hpos = history.length - 1; queueSave(true); };
        const restore = i => { if (i < 0 || i >= history.length || ro()) return; hpos = i; { const h0 = JSON.parse(history[i]); if (Array.isArray(h0)) items = h0; else { items = h0.items || []; layers = h0.layers || []; steps = h0.steps || []; } } sel = new Set([...sel].filter(byId)); clampCell(); render(); queueSave(true); };
        // H7 : une suppression faite sans question ; « ↶ Annuler » dans le message en bas à gauche (tant que rien d'autre n'a changé depuis)
        const undoable = message => { const at = hpos; A().undoToast?.(message, {undo: () => { if (!root.isConnected) throw new Error(i18n('le tableau est fermé')); if (hpos !== at) throw new Error(i18n('d’autres changements ont suivi : utilise ↶ dans la barre du tableau')); restore(at - 1); }, redo: () => { if (root.isConnected && hpos === at - 1) restore(at); }}); };
        const ownerData = {owner_type: b.owner_type, owner_id: b.owner_id, part: b.part};
        function queueSave(changed) {
            if (changed) { dirty = true; changes++; status('Modifié…'); }
            clearTimeout(saveT); saveT = setTimeout(save, changed ? 900 : 2500);
        }
        // les enregistrements passent l'un après l'autre (un ancien ne peut pas écraser un plus récent)
        let saveChain = Promise.resolve(), changes = 0, boardRev = b.rev || '', forceNext = false, conflictOpen = false, muted = false; // question fermée sans choisir : on se tait jusqu'au prochain 💾
        function save() { saveChain = saveChain.then(save1, save1); return saveChain; }
        const saveNow = () => { muted = false; clearTimeout(saveT); status('Enregistrement…'); return save(); };
        async function save1() {
            if (ext.boardsPlusA?.holdSave?.(root)) return; // ⏯ pendant le rejeu, le tableau montré n'est pas le vrai : rien n'est enregistré (heritage-boards-plus-a.js)
            clearTimeout(thumbT);
            let thumb = '';
            if (Date.now() - (save.lastThumb || 0) > 8000) { try { thumb = await thumbnail(320, 200); save.lastThumb = Date.now(); } catch (_) {} }
            const at = changes;
            const title = root.querySelector('[data-bd-title]').value.trim() || 'Tableau sans titre';
            const body = {id: b.id, title, icon: b.icon, color: b.color, status: root.querySelector('[data-bd-state]').value, ...ownerData, data: {items, view, bg, locked: boardLocked, links, ...boardExtra()}};
            if (thumb) body.thumb = thumb;
            if (boardRev) body.base_rev = boardRev; // deux onglets : le serveur refuse si le tableau a changé ailleurs
            if (forceNext) { body.force = 1; forceNext = false; }
            if (conflictOpen || muted) return; // la question « Recharger / Garder ma version » est déjà posée
            try { const res = await api('save_board', {}, {method: 'POST', body}); if ((res.result || res).rev) boardRev = (res.result || res).rev; if ((res.result || res).kept) toast(i18n('L’autre version est gardée sous « {name} ».', {name: (res.result || res).kept})); const sl = (res.result || res).links; if (Array.isArray(sl) && sl.length === links.length) { links = sl; renderLinks(); } if (at === changes) { dirty = false; status(boardLocked ? '🔒 Verrouillé' : 'Enregistré ✓'); } } catch (error) {
                if (!error.conflict) { status('⚠ ' + error.message); return; }
                status('⚠ Modifié dans une autre fenêtre'); conflictOpen = true;
                const choice = await (A().conflictBox?.({at: error.at}) ?? Promise.resolve(null)); conflictOpen = false;
                if (choice === 'copy' || choice === 'reload') { // 🔁 rien ne se perd : ce qui est ici part d'abord dans une copie
                    const mine = i18n(choice === 'copy' ? '{name} (copie)' : '{name} (ma version)', {name: title}), copy = {...body, id: 0, title: mine}; delete copy.base_rev; delete copy.force;
                    let made; try { const res = await api('save_board', {}, {method: 'POST', body: copy}); made = (res.result || res).id; } catch (e2) { status('⚠ ' + e2.message); return; }
                    dirty = false; clearTimeout(saveT); toast(i18n(choice === 'copy' ? 'Tu travailles maintenant sur la copie « {name} ».' : 'Voici l’autre version. La tienne est gardée sous « {name} ».', {name: mine})); go(choice === 'copy' ? made : b.id);
                }
                else if (choice === 'overwrite') { forceNext = true; saveNow(); }
                else muted = true;
            }
        }
        // ── miniature (et image PNG) : les éléments redessinés sur un canevas ──
        async function thumbnail(W, H, scale0 = 0, type = 'image/png', onlySel = false, noBg = false) {
            const items = (ext.boardsPlusA?.exportList || (l => l))((onlySel && sel.size ? items0().filter(i => sel.has(i.id)) : items0()).filter(i => !hiddenIds.has(i.id))); // masqué : ni dessiné, ni compté dans le cadrage ; 🛡 vivants masqués, une partie du tableau (heritage-boards-plus-a.js)
            const bb = bbox(items) || {x: 0, y: 0, w: W, h: H};
            const k = scale0 || Math.min(W / (bb.w + 40), H / (bb.h + 40));
            const cw = scale0 ? Math.ceil((bb.w + 80) * k) : W, ch = scale0 ? Math.ceil((bb.h + 80) * k) : H;
            const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
            const ox = scale0 ? (40 - bb.x) * k : (cw - bb.w * k) / 2 - bb.x * k, oy = scale0 ? (40 - bb.y) * k : (ch - bb.h * k) / 2 - bb.y * k;
            // 🧩 le fond suit (motif compris : heritage-boards-fonds.js) ; « Sans le fond » : du blanc, pour ne pas gâcher d'encre
            if (noBg) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, cw, ch); }
            else if (ext.boardFonds?.drawCanvas) await ext.boardFonds.drawCanvas(x, cw, ch, fondState(), {k, ox, oy});
            else { x.fillStyle = bg === 'custom' ? bgColor : bg === 'dark' ? '#1e2227' : bg === 'cork' ? '#c9a46b' : bg === 'paper' ? '#fbf6ea' : '#ffffff'; x.fillRect(0, 0, cw, ch); }
            x.translate(ox, oy); x.scale(k, k);
            const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
            const stampDraw = it => { const s0 = STAMPS[it.stamp]; if (!s0) return; x.save(); x.globalAlpha = .9; x.translate(it.x + it.w - 6, it.y + 4); x.rotate(-0.21); x.font = 'bold 13px sans-serif'; const t0 = i18n(s0[0]).toUpperCase(), tw = x.measureText(t0).width; x.strokeStyle = s0[1]; x.lineWidth = 2; x.strokeRect(-tw - 12, -2, tw + 12, 21); x.fillStyle = s0[1]; x.textBaseline = 'top'; x.fillText(t0, -tw - 6, 2); x.restore(); };
            for (const it of [...items].sort((a, b2) => (a.z || 0) - (b2.z || 0))) {
                if (hiddenIds.has(it.id)) continue; // calque caché, cadre replié
                x.save(); x.globalAlpha = it.opacity ?? 1;
                if (it.type === 'table') {
                    const cells = it.cells || [['']], rows = cells.length, cols = Math.max(1, ...cells.map(r => r.length)), cw = Array.from({length: cols}, (_, c) => it.colw?.[c] || 100), tot = cw.reduce((s, v) => s + v, 0), rh = it.h / rows, vals = tableValues(cells);
                    x.fillStyle = '#ffffff'; x.fillRect(it.x, it.y, it.w, it.h);
                    if (it.header) { x.fillStyle = it.hfill || '#e8eef7'; x.fillRect(it.x, it.y, it.w, rh); }
                    x.strokeStyle = '#c9ced6'; x.lineWidth = 1; x.font = `${Math.min(it.fs || 14, rh * .7)}px sans-serif`; x.fillStyle = it.color || '#111'; x.textBaseline = 'middle';
                    let cx0 = it.x; cw.forEach((w0, c) => { const ww = it.w * w0 / tot; for (let r = 0; r < rows; r++) { x.strokeRect(cx0, it.y + r * rh, ww, rh); const v = vals[r][c]; if (v !== '') { x.save(); x.beginPath(); x.rect(cx0, it.y + r * rh, ww, rh); x.clip(); x.fillText(String(cells[r][c] ?? '').startsWith('=') ? showVal(v) : String(cells[r][c] ?? ''), cx0 + 4, it.y + r * rh + rh / 2); x.restore(); } } cx0 += ww; });
                    x.restore(); stampDraw(it); continue;
                }
                if (it.type === 'shape' || it.type === 'note' || it.type === 'tag' || ['folder', 'recueil', 'person', 'link', 'screen', 'weblink', 'widget', 'timeline', 'map', 'frame', 'card', 'data', 'gaps', 'agecalc', 'checklist', 'columns', 'compare'].includes(it.type) || (it.type === 'media' && kindOfMedia(media[it.media_id]) !== 'image')) {
                    x.fillStyle = it.type === 'note' ? (it.fill || NOTE_COLORS[0]) : it.type === 'shape' ? (it.fill || '#bde0fe') : it.type === 'tag' ? (it.fill || '#0066cc') : it.type === 'folder' ? (it.fill || '#f5c542') : it.type === 'frame' ? (it.fill || '#eef4ff') : '#f3f5f8';
                    x.strokeStyle = it.type === 'shape' ? (it.stroke || '#1d3557') : '#c9ced6'; x.lineWidth = it.type === 'shape' ? (it.sw ?? 2) : 1;
                    if (it.type === 'shape' && it.shape === 'ellipse') { x.beginPath(); x.ellipse(it.x + it.w / 2, it.y + it.h / 2, it.w / 2, it.h / 2, 0, 0, Math.PI * 2); x.fill(); x.stroke(); }
                    else if (it.type === 'shape' && it.mask) { const im = await loadImg(it.mask); if (im) { const c2 = document.createElement('canvas'); c2.width = Math.max(1, Math.round(it.w)); c2.height = Math.max(1, Math.round(it.h)); const x2 = c2.getContext('2d'); x2.drawImage(im, 0, 0, c2.width, c2.height); x2.globalCompositeOperation = 'source-in'; x2.fillStyle = it.fill || '#bde0fe'; x2.fillRect(0, 0, c2.width, c2.height); x.drawImage(c2, it.x, it.y); } }
                    else if (it.type === 'shape' && (it.svgpath || (KIT().shapeByKey?.(it.shape)?.d && !['rect', 'round'].includes(it.shape)))) {
                        const d0 = it.svgpath || KIT().shapeByKey(it.shape).d, eo = it.svgpath ? it.eo : KIT().shapeByKey(it.shape).eo, bx = it.svgpath ? 100 : (KIT().shapeByKey(it.shape).s || 100);
                        x.save(); x.translate(it.x, it.y); x.scale(it.w / bx, it.h / bx); const p2 = new Path2D(d0); x.fill(p2, eo ? 'evenodd' : 'nonzero'); x.restore();
                        x.save(); x.translate(it.x, it.y); x.scale(it.w / bx, it.h / bx); x.lineWidth = (it.sw ?? 2) * bx / Math.max(1, Math.min(it.w, it.h)); if ((it.sw ?? 2) > 0 && it.stroke !== 'transparent') x.stroke(p2); x.restore();
                    }
                    else if (it.radius || (it.type === 'shape' && it.shape === 'round')) { const r0 = Math.min(it.radius ?? Math.min(it.w, it.h) * .18, it.w / 2, it.h / 2); x.beginPath(); x.roundRect(it.x, it.y, it.w, it.h, r0); x.fill(); x.stroke(); }
                    else { x.fillRect(it.x, it.y, it.w, it.h); x.strokeRect(it.x, it.y, it.w, it.h); }
                    const label = it.type === 'columns' ? colsOf(it).map((t, i) => `${t} (${colCounts(it)[i]})`).join('   |   ') : it.type === 'card' || it.type === 'data' ? exportLabel(it) : ['gaps', 'agecalc', 'checklist'].includes(it.type) ? (it.type === 'checklist' ? [it.title, ...(it.checks || []).map(c => (c.done ? '☑ ' : '☐ ') + c.t)].join('\n') : els.get(it.id)?.innerText || it.title) : it.text || it.title || els.get(it.id)?.querySelector('.h-bi-pinfo strong')?.textContent || i18n({folder: 'Dossier', recueil: 'Recueil', person: 'Fiche', link: 'Écran', screen: 'Écran', timeline: 'Frise', map: 'Carte', frame: 'Cadre'}[it.type] || '');
                    if (label) { x.fillStyle = it.type === 'tag' ? '#fff' : (it.color || '#111'); x.font = `${it.bold ? 'bold ' : ''}${Math.min(it.fs || 18, it.h * .5)}px sans-serif`; x.textBaseline = 'top'; String(label).split('\n').slice(0, 6).forEach((l, n) => x.fillText(l.slice(0, 60), it.x + 8, it.y + 8 + n * (it.fs || 18) * 1.2, it.w - 16)); }
                } else if (it.type === 'text') {
                    x.fillStyle = it.color || '#111'; x.font = `${it.bold ? 'bold ' : ''}${it.fs || 18}px sans-serif`; x.textBaseline = 'top';
                    String(it.text || '').split('\n').slice(0, 30).forEach((l, n) => x.fillText(l, it.x, it.y + n * (it.fs || 18) * 1.25, it.w));
                } else if (it.type === 'draw') {
                    const sx = it.w / (it.vw || it.w), sy = it.h / (it.vh || it.h);
                    x.translate(it.x, it.y); x.scale(sx, sy); x.strokeStyle = it.color || '#111'; x.lineWidth = it.sw || 3; x.lineCap = 'round'; x.lineJoin = 'round'; if (it.brush === 'highlight') x.globalAlpha = .38;
                    if (it.pw?.length > 1 && ext.boardsPlusA?.pressurePath) { x.fillStyle = it.color || '#111'; x.fill(new Path2D(ext.boardsPlusA.pressurePath(it))); } // 🖊 pression (heritage-boards-plus-a.js)
                    else if (['fountain', 'calligraphy', 'brushstroke'].includes(it.brush) && (it.points || []).length > 1) { x.fillStyle = it.color || '#111'; x.fill(new Path2D(ribbon(it.points, it.sw || 3, it.brush))); }
                    else if (it.brush === 'fill') { x.fillStyle = it.color || '#111'; x.fill(new Path2D(smooth(it.points || []) + ' Z')); }
                    else { if (it.brush === 'watercolor') x.globalAlpha = .5; if (it.brush === 'dotted') x.setLineDash([0.1, (it.sw || 3) * 2.2]); x.stroke(new Path2D(smooth(it.points || []))); }
                } else if (it.type === 'line') {
                    const all = routePts(it), p = all[all.length - 2], q = all[all.length - 1], p0 = all[0], q0 = all[1]; x.strokeStyle = it.color || '#111'; x.lineWidth = it.sw || 2; x.beginPath(); x.moveTo(all[0][0], all[0][1]); all.slice(1).forEach(v => x.lineTo(v[0], v[1])); x.stroke();
                    const tip = (to, from) => { const a = Math.atan2(to[1] - from[1], to[0] - from[0]), s = it.hs || headSize(it); x.fillStyle = it.headColor || it.color || '#111'; x.beginPath(); x.moveTo(to[0], to[1]); x.lineTo(to[0] - s * Math.cos(a - .45), to[1] - s * Math.sin(a - .45)); x.lineTo(to[0] - s * Math.cos(a + .45), to[1] - s * Math.sin(a + .45)); x.fill(); };
                    if (headOf(it, 'end') !== 'none') tip(q, p); if (headOf(it, 'start') !== 'none') tip(p0, q0);
                } else if (it.type === 'txcrop' && BT()) { await BT().drawTo(x, it, media, loadImg, !scale0);
                } else if (it.type === 'media' || it.type === 'webimage') {
                    const src0 = it.type === 'media' ? mediaUrl(media[it.media_id]) : it.url, src = (!scale0 && it.type === 'media' && BT()?.displayNow(src0)?.url) || src0; const im = src ? await loadImg(src) : null; // la miniature : la copie légère ; l'export : l'original
                    try { if (im) x.drawImage(im, it.x, it.y, it.w, it.h); else { x.fillStyle = '#ddd'; x.fillRect(it.x, it.y, it.w, it.h); } } catch (_) { x.fillStyle = '#ddd'; x.fillRect(it.x, it.y, it.w, it.h); }
                }
                x.restore(); stampDraw(it);
            }
            try { return c.toDataURL(scale0 ? type : 'image/jpeg', scale0 ? .92 : .8); } catch (_) { return ''; } // une image d'un autre site peut l'empêcher
        }
        // ── ajouter des éléments ──
        const place = (it, at, quiet = false) => { if (ro()) return null; const r = stage.getBoundingClientRect(); const [cx, cy] = at || toWorld(r.left + r.width / 2, r.top + r.height / 2); const n = {id: uid(), x: cx - (it.w || 160) / 2, y: cy - (it.h || 100) / 2, w: 160, h: 100, z: topZ() + 1, ...(activeLayer ? {layer: activeLayer} : {}), ...it};
            // posé au centre : on le décale tant qu'il couvre déjà quelque chose
            const covers = () => items.some(o => o.type !== 'line' && n.x < o.x + o.w && n.x + n.w > o.x && n.y < o.y + o.h && n.y + n.h > o.y);
            if (!at) { const x0 = n.x; for (let k = 1; k < 24 && covers(); k++) { n.x = x0 + (k % 5) * (n.w + 24); if (k % 5 === 0) n.y += n.h + 24; } }
            items.push(n); sel = new Set([n.id]); render(); if (!quiet) commit(); return n; }; // quiet : un texte vide n'entre dans l'historique qu'une fois écrit
        async function uploadAndPlace(files, at, audioOnly = false) {
            if (ro()) return;
            const list = [...files].filter(f => f.size > 0); if (!list.length) return;
            status('Envoi des fichiers…');
            const fd = new FormData(); fd.append('collection_type', 'board'); fd.append('collection_id', b.id); fd.append('collection_role', ''); fd.append('csrf', S().csrf); if (audioOnly) fd.append('audio_only', '1'); list.forEach(f => fd.append('files[]', f));
            let ids = [];
            try { const r = await fetch('upload.php', {method: 'POST', body: fd}); const j = await r.json(); if (!r.ok || j.error) throw new Error(j.error || 'Import impossible'); ids = j.media || []; }
            catch (error) { status('⚠ ' + error.message); toast(error.message, 'error'); return; }
            if (!ids.length) return;
            Object.assign(media, (await api('media_brief', {ids: ids.join(',')})).media || {});
            let [x0, y0] = at || toWorld(stage.getBoundingClientRect().left + 200, stage.getBoundingClientRect().top + 160);
            for (const mid of ids) {
                const m = media[mid], k = kindOfMedia(m);
                let w = 260, h = 190;
                if (k === 'image') { const im = new Image(); im.src = mediaUrl(m); try { await im.decode(); const r = im.naturalHeight / im.naturalWidth; w = Math.min(420, im.naturalWidth); h = w * r; } catch (_) {} }
                if (k === 'audio') { w = 300; h = 92; } if (k === 'pdf') { w = 200; h = 150; } if (k === 'video') { w = 400; h = 240; }
                items.push({id: uid(), type: 'media', media_id: Number(mid), x: x0, y: y0, w, h, z: topZ() + 1}); x0 += 30; y0 += 30;
            }
            render(); commit(); status('Enregistré ✓');
        }
        // ── outils et options ──
        const OPTS = {
            pen: () => `<span class="h-bd-brushpick"><button type="button" class="h-bt is-on" data-bd-brushmenu title="${esc(i18n('Choisir le pinceau'))}">${brushPreset ? `<span data-i18n-off>${esc(brushPreset.icon + ' ' + brushPreset.name)}</span>` : `${BRUSHES.find(x => x[0] === brush)?.[2] || '🖊'} ${esc(BRUSHES.find(x => x[0] === brush)?.[1] || i18n('Stylo', {ctx: 'pinceau'}))}`} ▾</button></span>
                <span class="h-bd-widths">${WIDTHS.map(w => `<button type="button" class="h-bt ${penWidth === w ? 'is-on' : ''}" data-bd-penwidth="${w}" title="${w} px"><i style="height:${Math.max(1.5, Math.min(14, w / 1.6))}px"></i></button>`).join('')}</span>
                <label class="h-bt-label"><input type="range" min="${P().strokeMin ?? 0.5}" max="${P().strokeMax ?? 60}" step="0.5" value="${Math.min(P().strokeMax ?? 60, penWidth)}" data-bd-penw><input data-unit="px" type="number" class="h-bd-numbox" min="0.5" max="500" step="0.5" value="${penWidth}" data-bd-penw></label>
                ${pal('pen').map(c => `<button type="button" class="h-sw ${penColor === c ? 'is-on' : ''}" style="background:${c}" data-bd-pencolor="${c}" aria-label="${c}"></button>`).join('')}<label class="h-bt-label" title="${esc(i18n('Dureté du bord : 100 % net, moins = flou'))}">${esc(i18n('Dureté'))} <input type="range" min="0" max="100" value="${penHard}" data-bd-penhard><output>${penHard} %</output></label><input type="color" class="h-bd-pencolor" value="${/^#[0-9a-f]{6}$/i.test(penColor) ? penColor : '#111111'}" data-bd-pencustom title="Autre couleur">`,
            eraser: () => `${[['pixel', '🩹 Gomme fine', 'efface seulement ce que tu touches'], ['stroke', '🧽 Gomme à traits', 'enlève le trait entier']].map(([k, l, h]) => `<button type="button" class="h-bt ${eraserMode === k ? 'is-on' : ''}" data-bd-erasemode="${k}" title="${esc(i18n(h))}">${esc(i18n(l))}</button>`).join('')}
                <label class="h-bt-label">${esc(i18n('Taille'))} <input type="range" min="2" max="120" value="${eraserSize}" data-bd-erasesize><input data-unit="px" type="number" class="h-bd-numbox" min="2" max="400" value="${eraserSize}" data-bd-erasesize></label><small class="muted">${esc(i18n('Les gommes n’effacent que les dessins à main levée.'))}</small>`,
            text: () => toolSw('text', pal('text'), esc(i18n('Clique où écrire.'))),
            line: () => toolSw('line', pal('text'), esc(i18n('Tire un trait ; posé sur un élément, il s’y accroche.'))),
            arrow: () => `<label class="h-bt-label" title="${esc(i18n('Un lien tout prêt : légende, couleur et style'))}">${esc(i18n('Lien'))} <select data-bd-connector><option value="">${esc(i18n('libre', {ctx: 'lien'}))}</option>${CONNECTORS.map(([k, l]) => `<option value="${k}" ${connector === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label><span class="h-bt-sep"></span>${toolSw('line', pal('text'))}<span class="h-bt-sep"></span><span class="h-bt-label">${esc(i18n('Pointes'))}</span><button type="button" class="h-bt ${toolColor.head ? '' : 'is-on'}" data-bd-toolcolor="head" data-v="" title="${esc(i18n('Pointes de la même couleur que le trait'))}">=</button>${toolSw('head', pal('text'), esc(i18n('Tire une flèche d’un élément à un autre : elle les suit.')))}`,
            shape: () => `${toolSw('shape', pal('fill'))}<span class="h-bt-sep"></span><span class="h-bd-shquick">${quickShapes().map(sh => `<button type="button" class="h-bt ${shapeKind === sh.k ? 'is-on' : ''}" data-bd-shapekind="${esc(sh.k)}" title="${esc(sh.n)}">${KIT().shapeSvg ? KIT().shapeSvg(sh, 18) : esc(sh.n)}</button>`).join('')}</span><button type="button" class="h-bt" data-bd-shapeall title="${esc(i18n('Toutes les formes, et créer la sienne'))}">${esc(i18n('Toutes les formes'))} ▾</button>`,
            note: () => pal('note').map(c => `<button type="button" class="h-sw ${noteColor === c ? 'is-on' : ''}" style="background:${c}" data-bd-notecolor="${c}"></button>`).join('') + `<input type="color" class="h-bd-pencolor" value="${/^#[0-9a-f]{6}$/i.test(noteColor) ? noteColor : '#fff3a3'}" data-bd-notecustom title="Autre couleur pour les notes">`,
        };
        const setTool = t => { if (boardLocked && !['select', 'hand'].includes(t)) { ro(); t = 'select'; }
            tool = t; root.querySelectorAll('[data-bd-tool]').forEach(x => x.classList.toggle('is-on', x.dataset.bdTool === t));
            const HINTS = Object.fromEntries(Object.entries({text: 'Clique où écrire.', line: 'Tire un trait ; posé sur un élément, il s’y accroche.', arrow: 'Tire une flèche d’un élément à un autre : elle les suit quand on les déplace.', table: 'Clique où poser le tableur.', hand: 'Glisse pour te déplacer ; molette ou deux doigts aussi ; ⌘ + molette pour zoomer.', select: 'Clic : choisir · ⇧ + clic : en ajouter · ⌥ / Alt + glisser : dupliquer · glisser dans le vide : en choisir plusieurs · double-clic : écrire ou ouvrir.'}).map(([k, v]) => [k, i18n(v)]));
            root.querySelector('[data-bd-opts]').innerHTML = OPTS[t]?.() || (HINTS[t] && !bdBar ? `<small class="muted">${HINTS[t]}</small>` : '');
            bdBar?.setHelp(HINTS[t] || TOOL_DEFS[t]?.[1] || '');
            stage.dataset.tool = t;
        };
        root.querySelector('.h-board-toolbar').addEventListener('click', e => {
            const t = e.target.closest('[data-bd-tool]'); if (t) return setTool(t.dataset.bdTool);
            const br = e.target.closest('[data-bd-brush]'); if (br) { brush = br.dataset.bdBrush; brushPreset = null; penHard = 100; penWidth = BRUSHES.find(x => x[0] === brush)?.[3] || penWidth; root.querySelector('.h-bd-brushmenu')?.remove(); setTool('pen'); return; }
            const cb = e.target.closest('[data-bd-cbrush]'); if (cb) { const b0 = (P().brushes || []).find(x => x.id === cb.dataset.bdCbrush); if (b0) { brushPreset = b0; brush = b0.base; penWidth = b0.sw; penHard = b0.hardness; if (b0.color) penColor = b0.color; } root.querySelector('.h-bd-brushmenu')?.remove(); setTool('pen'); return; }
            if (e.target.closest('[data-bd-brushmenu]')) { brushMenu(e.target.closest('[data-bd-brushmenu]')); return; }
            const pw = e.target.closest('[data-bd-penwidth]'); if (pw) { penWidth = Number(pw.dataset.bdPenwidth); setTool('pen'); return; }
            const em = e.target.closest('[data-bd-erasemode]'); if (em) { eraserMode = em.dataset.bdErasemode; setTool('eraser'); return; }
            // une pastille : seule la pastille choisie change, la barre n'est pas refaite (sinon le carré « autre couleur » se redessine et tout bouge)
            const markSw = (sel, on, custom, v) => { root.querySelectorAll(`[data-bd-opts] ${sel}`).forEach(x => x.classList.toggle('is-on', on(x))); const ci = custom && root.querySelector(`[data-bd-opts] ${custom}`); if (ci && /^#[0-9a-f]{6}$/i.test(v || '')) ci.value = v; };
            const pc = e.target.closest('[data-bd-pencolor]'); if (pc) { penColor = pc.dataset.bdPencolor; markSw('[data-bd-pencolor]', x => x.dataset.bdPencolor === penColor, '[data-bd-pencustom]', penColor); return; }
            const tc = e.target.closest('[data-bd-toolcolor]'); if (tc) { const k = tc.dataset.bdToolcolor; toolColor[k] = tc.dataset.v; markSw(`[data-bd-toolcolor="${CSS.escape(k)}"]`, x => x.dataset.v === toolColor[k], `[data-bd-toolcustom="${CSS.escape(k)}"]`, toolColor[k]); return; }
            const sk = e.target.closest('[data-bd-shapekind]'); if (sk) { shapeKind = sk.dataset.bdShapekind; setTool('shape'); return; }
            if (e.target.closest('[data-bd-shapeall]')) { shapeLibrary(e.target.closest('[data-bd-shapeall]'), k => { shapeKind = k; setTool('shape'); }); return; }
            const nc = e.target.closest('[data-bd-notecolor]'); if (nc) { noteColor = nc.dataset.bdNotecolor; markSw('[data-bd-notecolor]', x => x.dataset.bdNotecolor === noteColor, '[data-bd-notecustom]', noteColor); return; }
            const z = e.target.closest('[data-bd-zoom]'); if (z) return zoomAt(view.k * (z.dataset.bdZoom === '1' ? 1.25 : 0.8));
            if (e.target.closest('[data-bd-fit]')) { fitAll(); queueSave(false); return; }
            if (e.target.closest('[data-bd-groups]')) { showGroups = !showGroups; try { localStorage.setItem('genealogie-board-groups', showGroups ? '1' : '0'); } catch (_) {} drawGroups(); toast(i18n(showGroups ? 'Les groupes sont montrés.' : 'Groupes cachés.')); return; }
            if (e.target.closest('[data-bd-add]') && !ro()) addMenu();
            if (e.target.closest('[data-bd-insert]')) insertHere(e.target.closest('[data-bd-insert]'));
            if (e.target.closest('[data-bd-basket]')) ext.connexions?.openBasket?.(e.target.closest('[data-bd-basket]'));
        });
        root.querySelector('.h-board-toolbar').addEventListener('input', e => {
            const sync = sel0 => root.querySelectorAll(sel0).forEach(x => { if (x !== e.target) x.value = e.target.value; });
            if (e.target.matches('[data-bd-penw]') && e.target.value !== '') { penWidth = Number(e.target.value); sync('[data-bd-penw]'); root.querySelectorAll('[data-bd-penwidth]').forEach(x => x.classList.toggle('is-on', Number(x.dataset.bdPenwidth) === penWidth)); }
            if (e.target.matches('[data-bd-penhard]')) { penHard = Number(e.target.value); e.target.nextElementSibling.textContent = penHard + ' %'; }
            if (e.target.matches('[data-bd-erasesize]') && e.target.value !== '') { eraserSize = Number(e.target.value); sync('[data-bd-erasesize]'); }
            if (e.target.matches('[data-bd-toolcustom]')) { toolColor[e.target.dataset.bdToolcustom] = e.target.value; root.querySelectorAll(`[data-bd-toolcolor="${e.target.dataset.bdToolcustom}"]`).forEach(x => x.classList.remove('is-on')); }
            if (e.target.matches('[data-bd-notecustom]')) { noteColor = e.target.value; root.querySelectorAll('[data-bd-notecolor]').forEach(x => x.classList.remove('is-on')); }
            if (e.target.matches('[data-bd-pencustom]')) { penColor = e.target.value; root.querySelectorAll('[data-bd-pencolor]').forEach(x => x.classList.remove('is-on')); }
            if (e.target.matches('[data-bd-connector]')) connector = e.target.value;
        });
        // la liste des pinceaux, comme dans Freeform
        function brushMenu(btn) {
            const old = root.querySelector('.h-bd-brushmenu'); if (old) { old.remove(); return; }
            const m = document.createElement('div'); m.className = 'h-bd-brushmenu';
            m.innerHTML = `<div class="h-bd-brushwidths">${WIDTHS.map(w => `<button type="button" class="${penWidth === w ? 'is-on' : ''}" data-bd-penwidth="${w}" title="${w} px"><svg viewBox="0 0 40 24"><path d="M4,18 C10,4 18,4 20,12 S30,20 36,6" fill="none" stroke="currentColor" stroke-width="${Math.max(1, w / 2)}" stroke-linecap="round"/></svg></button>`).join('')}</div>
                ${(P().brushes || []).map(b0 => `<button type="button" class="h-bd-brushrow ${brushPreset?.id === b0.id ? 'is-on' : ''}" data-bd-cbrush="${esc(b0.id)}"><span class="h-bd-check">${brushPreset?.id === b0.id ? '✓' : ''}</span><span class="h-bd-bicon">${esc(b0.icon)}</span>${esc(b0.name)}<svg class="h-bd-bsample" viewBox="0 0 60 20">${drawSvg({id: 'mc' + b0.id, brush: b0.base, color: b0.color || '#222', sw: Math.min(6, b0.sw / 2 + 1), hard: b0.hardness, dash: b0.dash, points: [[4, 14], [14, 5], [24, 9], [34, 15], [44, 10], [56, 5]]})}</svg></button>`).join('')}${(P().brushes || []).length ? '<hr>' : ''}
                ${BRUSHES.map(([k, l, i]) => `<button type="button" class="h-bd-brushrow ${brush === k && !brushPreset ? 'is-on' : ''}" data-bd-brush="${k}"><span class="h-bd-check">${brush === k && !brushPreset ? '✓' : ''}</span><span class="h-bd-bicon">${i}</span>${esc(l)}<svg class="h-bd-bsample" viewBox="0 0 60 20">${drawSvg({id: 'm' + k, brush: k, color: '#222', sw: Math.min(6, (BRUSHES.find(x => x[0] === k)[3]) / 2 + 1), points: [[4, 14], [14, 5], [24, 9], [34, 15], [44, 10], [56, 5]]})}</svg></button>`).join('')}
                <button type="button" class="h-bd-brushrow" data-bd-tool="eraser"><span class="h-bd-check"></span><span class="h-bd-bicon">🧽</span>Gomme</button>`;
            btn.closest('.h-bd-brushpick').appendChild(m);
            setTimeout(() => document.addEventListener('pointerdown', function off(ev) { if (!m.contains(ev.target) && !btn.contains(ev.target)) { m.remove(); document.removeEventListener('pointerdown', off, true); } }, true), 0);
        }
        // ── la souris sur la toile ──
        let drag = null, spaceDown = false;
        stage.addEventListener('pointerdown', e => {
            if (filFrom && e.button === 0) { // 🧵 fil rouge : l'élément choisi au clic
                e.preventDefault(); const hit0 = e.target.closest('[data-bi]'), to = hit0 && byId(hit0.dataset.bi);
                if (!to || to.type === 'line' || to.id === filFrom) { filFrom = null; root.classList.remove('is-picking'); toast(i18n('Fil rouge annulé.')); return; }
                if (filFrom === '*') { filFrom = to.id; toast(i18n('🧵 Puis clique sur le second élément.')); return; }
                const from = filFrom; filFrom = null; root.classList.remove('is-picking'); filLabel(from, to.id, hit0); return;
            }
            if (e.target.closest('.h-bi-text[contenteditable="true"], audio, video, iframe, input, select, textarea, [data-bd-openlink], [data-bd-src], [data-bd-srcs], [data-bd-inl], [data-bd-gapopen], .h-bi-data a, .h-bi-data button')) return;
            const cmp = e.target.closest('[data-bd-cmp]'), cmpIt = cmp && byId(cmp.closest('[data-bi]')?.dataset.bi);
            if (cmpIt?.cz?.k > 1 && e.button === 0 && tool === 'select') {
                e.preventDefault(); const z = cmpIt.cz, sx = e.clientX, sy = e.clientY, x0 = z.x, y0 = z.y, sc = cmp.getBoundingClientRect().width / cmp.offsetWidth || 1;
                const mv = ev => { z.x = x0 + (ev.clientX - sx) / sc; z.y = y0 + (ev.clientY - sy) / sc; cmpApply(cmpIt); };
                const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); cmpKeep(cmpIt); };
                document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); return;
            }
            // un clic sur la toile quitte le champ du panneau où l'on écrivait (sinon les raccourcis du tableau ne marchent plus)
            const ae = document.activeElement; if (ae && ae !== document.body && root.contains(ae) && !stage.contains(ae) && ae.matches('input, select, textarea')) ae.blur();
            const [wx, wy] = toWorld(e.clientX, e.clientY);
            if (tool === 'hand' || spaceDown || e.button === 1) { drag = {kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y}; stage.setPointerCapture(e.pointerId); return; }
            if (boardLocked) { if (tool !== 'select' && ro()) return; const hit0 = e.target.closest('[data-bi]'); sel = hit0 ? new Set([hit0.dataset.bi]) : new Set(); render(); drag = {kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y}; stage.setPointerCapture(e.pointerId); return; }
            const fold = e.target.closest('[data-bd-fold]'); if (fold) { const f = byId(fold.closest('[data-bi]').dataset.bi); if (f) toggleFrame(f); return; }
            const cb = e.target.closest('[data-bd-cmt]'); if (cb && tool === 'select') { const it0 = byId(cb.closest('[data-bi]').dataset.bi); if (it0) { sel = new Set([it0.id]); render(); commentsDialog(it0); } return; }
            const bh = e.target.closest('[data-bd-bend], [data-bd-addbend]');
            if (bh) { const l = byId([...sel][0]); if (!l || l.type !== 'line' || l.locked) return;
                if (bh.dataset.bdAddbend !== undefined) { if (!l.bends?.length) l.bends = routePts(l).slice(1, -1).map(v => [...v]); l.bends.splice(Number(bh.dataset.bdAddbend), 0, [wx, wy]); drag = {kind: 'bend', line: l, i: Number(bh.dataset.bdAddbend)}; }
                else drag = {kind: 'bend', line: l, i: Number(bh.dataset.bdBend)};
                stage.setPointerCapture(e.pointerId); render(); return; }
            const handle = e.target.closest('[data-bd-handle]'), end = e.target.closest('[data-bd-end]');
            if (end) { const l = byId([...sel][0]); drag = {kind: 'end', line: l, i: Number(end.dataset.bdEnd)}; stage.setPointerCapture(e.pointerId); return; }
            if (handle) { const list = [...sel].map(byId); drag = {kind: 'resize', h: handle.dataset.bdHandle, bb: bbox(list), start: list.map(i => ({id: i.id, x: i.x, y: i.y, w: i.w, h: i.h, fs: i.fs})), wx, wy}; stage.setPointerCapture(e.pointerId); return; }
            const hitEl = e.target.closest('[data-bi]'), hit = hitEl && byId(hitEl.dataset.bi);
            const gt = e.target.closest('[data-bd-grp]');
            if (gt && tool === 'select') { sel = new Set(items.filter(i => i.group === gt.dataset.bdGrp).map(i => i.id)); render(); const mv = [...sel].map(byId).filter(i => i && !i.locked); drag = {kind: 'move', wx, wy, start: moveStart(mv), moved: false}; stage.setPointerCapture(e.pointerId); return; }
            if (hit?.type === 'table' && tool === 'select') { const td = e.target.closest('td[data-r]'); if (td && e.shiftKey && cellSel?.id === hit.id && sel.has(hit.id)) { cellSel = {...cellSel, r2: Number(td.dataset.r), c2: Number(td.dataset.c)}; render(); return; } cellSel = td ? {id: hit.id, r: Number(td.dataset.r), c: Number(td.dataset.c)} : null; }
            if (tool === 'eraser') { drag = {kind: 'erase'}; eraseAt(e); stage.setPointerCapture(e.pointerId); return; }
            if (tool === 'pen') { const d = {id: uid(), type: 'draw', brush, color: penColor, sw: penWidth, ...(penHard < 100 ? {hard: penHard} : {}), ...(brushPreset ? {opacity: brushPreset.opacity < 1 ? brushPreset.opacity : undefined, dash: brushPreset.dash || undefined} : {}), points: [[wx, wy]], x: wx, y: wy, w: 1, h: 1, z: topZ() + 1, ...(activeLayer ? {layer: activeLayer} : {})}; drag = {kind: 'draw', d, raw: [[wx, wy]]}; items.push(d); stage.setPointerCapture(e.pointerId); return; }
            if (tool === 'line' || tool === 'arrow') { const l = {id: uid(), type: 'line', points: [[wx, wy], [wx, wy]], color: toolColor.line, ...(toolColor.head && tool === 'arrow' ? {headColor: toolColor.head} : {}), sw: 2.5, arrowEnd: tool === 'arrow', headEnd: tool === 'arrow' ? (P().headEnd && P().headEnd !== 'none' ? P().headEnd : 'triangle') : 'none', headStart: tool === 'arrow' ? (P().headStart || 'none') : 'none', from: hit && hit.type !== 'line' ? hit.id : '', x: wx, y: wy, w: 4, h: 4, z: topZ() + 1, ...(activeLayer ? {layer: activeLayer} : {}), ...(connector && tool === 'arrow' ? connectorProps(connector) : {})}; items.push(l); drag = {kind: 'end', line: l, i: 1, fresh: true}; stage.setPointerCapture(e.pointerId); return; }
            if (tool === 'text') { const t = place({type: 'text', text: '', w: 260, h: 40, fs: 20, color: toolColor.text}, [wx + 130, wy + 20], true); setTool('select'); setTimeout(() => editText(t), 0); return; }
            if (tool === 'note') { const n = place({type: 'note', text: '', w: 180, h: 160, fill: noteColor, fs: 18}, [wx, wy], true); setTool('select'); setTimeout(() => editText(n), 0); return; }
            if (tool === 'table') { const t = place(newTable(), [wx + 180, wy + 70]); setTool('select'); sel = new Set([t.id]); cellSel = {id: t.id, r: 0, c: 0}; render(); return; }
            if (tool === 'shape') { drag = {kind: 'newshape', sx: wx, sy: wy, it: null}; stage.setPointerCapture(e.pointerId); return; }
            // choisir / déplacer
            if (hit) {
                const grp = groupOf(hit).map(i => i.id);
                if (e.shiftKey) { const has = sel.has(hit.id); grp.forEach(id0 => has ? sel.delete(id0) : sel.add(id0)); }
                else if (!sel.has(hit.id)) sel = new Set(grp);
                // ⌥ / Alt + glisser : on emporte une copie (comme dans Photoshop), l'original reste en place
                let dupOrig = null;
                if (e.altKey && !e.shiftKey && !boardLocked) {
                    const base = selItems().filter(i => !i.locked), src = [...new Set([...base, ...base.filter(i => i.type === 'frame').flatMap(f => framed(f).filter(i => !i.locked && !lockedIds.has(i.id)))])]; // un cadre emporte la copie de ce qu'il contient
                    if (src.length) { dupOrig = [...sel]; const copies = duplicateInPlace(src); sel = new Set(copies.map(c => c.id)); }
                }
                drawSelection(); render();
                const movable = [...sel].map(byId).filter(i => i && !i.locked);
                if (movable.length) drag = {kind: 'move', wx, wy, start: dupOrig ? movable.map(i => ({id: i.id, x: i.x, y: i.y, pts: i.type === 'line' ? clone(i.points) : null})) : moveStart(movable), moved: false, dupOrig};
                stage.setPointerCapture(e.pointerId); return;
            }
            if (!e.shiftKey) sel.clear();
            drag = {kind: 'marquee', wx, wy, sx: e.clientX, sy: e.clientY, base: new Set(sel)}; stage.setPointerCapture(e.pointerId); render();
        });
        // Comme Freeform : en glissant un élément (ou un trait, une forme, une sélection) contre le bord, la vue défile
        // toute seule et le tableau s'agrandit de ce côté ; plus on est près du bord, plus ça va vite.
        let edgeRaf = 0, edgeEv = null;
        const EDGE_KINDS = ['move', 'resize', 'newshape', 'draw', 'marquee', 'end', 'bend'];
        const edgeStep = () => {
            edgeRaf = 0;
            if (!drag || !edgeEv || !EDGE_KINDS.includes(drag.kind)) return;
            const r = stage.getBoundingClientRect(), E = 40, sp = d => Math.round(Math.min(E, Math.max(0, E - d)) / E * 18);
            const vx = sp(edgeEv.clientX - r.left) - sp(r.right - edgeEv.clientX), vy = sp(edgeEv.clientY - r.top) - sp(r.bottom - edgeEv.clientY);
            if (!vx && !vy) return;
            view.x += vx; view.y += vy; applyView();
            if (drag.kind === 'marquee') { drag.sx += vx; drag.sy += vy; } // le coin de départ suit le tableau
            onDragMove(edgeEv);
            edgeRaf = requestAnimationFrame(edgeStep);
        };
        stage.addEventListener('pointermove', e => {
            if (!drag) return;
            onDragMove(e);
            edgeEv = {clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, altKey: e.altKey};
            if (!edgeRaf && drag && EDGE_KINDS.includes(drag.kind)) edgeRaf = requestAnimationFrame(edgeStep);
        });
        function onDragMove(e) {
            if (!drag) return;
            const [wx, wy] = toWorld(e.clientX, e.clientY);
            if (drag.kind === 'pan') { view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; applyView(); return; }
            if (drag.kind === 'move') {
                let dx = wx - drag.wx, dy = wy - drag.wy;
                if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
                drag.moved = drag.moved || Math.hypot(dx, dy) > 1;
                if (snapOn && !e.altKey) [dx, dy] = snapMove(drag, dx, dy);
                for (const s0 of drag.start) { const it = byId(s0.id); if (s0.bends === undefined) s0.bends = it.bends ? clone(it.bends) : null; it.x = s0.x + dx; it.y = s0.y + dy; if (s0.pts) { it.points = s0.pts.map(p => [p[0] + dx, p[1] + dy]); } if (s0.bends) it.bends = s0.bends.map(p => [p[0] + dx, p[1] + dy]); }
                if (!moveRaf) moveRaf = requestAnimationFrame(moveFrame); return;
            }
            if (drag.kind === 'resize') {
                const {bb, h} = drag; let x0 = bb.x, y0 = bb.y, x1 = bb.x + bb.w, y1 = bb.y + bb.h;
                if (h.includes('w')) x0 = Math.min(wx, x1 - 10); if (h.includes('e')) x1 = Math.max(wx, x0 + 10);
                if (h.includes('n')) y0 = Math.min(wy, y1 - 10); if (h.includes('s')) y1 = Math.max(wy, y0 + 10);
                if (snapOn && !e.altKey) { const g = v => Math.round(v / 24) * 24; if (h.includes('w')) x0 = Math.min(g(x0), x1 - 10); if (h.includes('e')) x1 = Math.max(g(x1), x0 + 10); if (h.includes('n')) y0 = Math.min(g(y0), y1 - 10); if (h.includes('s')) y1 = Math.max(g(y1), y0 + 10); }
                if (e.shiftKey || drag.start.some(s0 => ['media', 'webimage'].includes(byId(s0.id).type))) { const r = bb.w / bb.h; if (h.length === 2 || h === 'e' || h === 'w') { const nh = (x1 - x0) / r; if (h.includes('n')) y0 = y1 - nh; else y1 = y0 + nh; } else { const nw = (y1 - y0) * r; if (h.includes('w')) x0 = x1 - nw; else x1 = x0 + nw; } }
                const sx = (x1 - x0) / bb.w, sy = (y1 - y0) / bb.h;
                for (const s0 of drag.start) { const it = byId(s0.id); it.x = x0 + (s0.x - bb.x) * sx; it.y = y0 + (s0.y - bb.y) * sy; it.w = Math.max(8, s0.w * sx); it.h = Math.max(8, s0.h * sy); if (it.type === 'text' && s0.fs && drag.start.length > 1) it.fs = Math.max(6, s0.fs * Math.min(sx, sy)); }
                render(); return;
            }
            if (drag.kind === 'bend') { const l = drag.line; if (l.bends?.[drag.i]) { let v = [wx, wy]; if (snapOn && !e.altKey) v = v.map(c => Math.round(c / 24) * 24); l.bends[drag.i] = v; render(); } return; }
            if (drag.kind === 'end') {
                const l = drag.line, el = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest?.('[data-bi]')).find(x => x && x.dataset.bi !== l.id), target = el && byId(el.dataset.bi);
                const key = drag.i === 0 ? 'from' : 'to';
                l[key] = target && target.type !== 'line' && target.id !== l.id ? target.id : '';
                l.points[drag.i] = [wx, wy]; render(); return;
            }
            if (drag.kind === 'draw') { const r0 = drag.raw[drag.raw.length - 1]; if (Math.hypot(wx - r0[0], wy - r0[1]) * view.k < 1.5) return; drag.raw.push([wx, wy]); const xs = drag.raw.map(p => p[0]), ys = drag.raw.map(p => p[1]); const x0 = Math.min(...xs), y0 = Math.min(...ys), d = drag.d; d.x = x0 - d.sw; d.y = y0 - d.sw; d.w = Math.max(...xs) - x0 + d.sw * 2; d.h = Math.max(...ys) - y0 + d.sw * 2; d.vw = d.w; d.vh = d.h; d.points = drag.raw.map(p => [p[0] - d.x, p[1] - d.y]); render(); return; }
            if (drag.kind === 'erase') { eraseAt(e); moveEraser(e); return; }
            if (drag.kind === 'newshape') {
                const x0 = Math.min(wx, drag.sx), y0 = Math.min(wy, drag.sy), w = Math.abs(wx - drag.sx), h = Math.abs(wy - drag.sy);
                if (!drag.it && w + h > 6) { drag.it = {id: uid(), ...newShape(), z: topZ() + 1, ...(activeLayer ? {layer: activeLayer} : {})}; items.push(drag.it); }
                if (drag.it) { Object.assign(drag.it, {x: x0, y: y0, w: Math.max(10, w), h: Math.max(10, e.shiftKey ? w : h)}); render(); }
                return;
            }
            if (drag.kind === 'marquee') {
                const m = root.querySelector('[data-bd-marquee]'), r = stage.getBoundingClientRect();
                const x0 = Math.min(e.clientX, drag.sx) - r.left, y0 = Math.min(e.clientY, drag.sy) - r.top;
                Object.assign(m.style, {left: x0 + 'px', top: y0 + 'px', width: Math.abs(e.clientX - drag.sx) + 'px', height: Math.abs(e.clientY - drag.sy) + 'px'}); m.hidden = false;
                const X0 = Math.min(wx, drag.wx), Y0 = Math.min(wy, drag.wy), X1 = Math.max(wx, drag.wx), Y1 = Math.max(wy, drag.wy);
                sel = new Set(drag.base); items.forEach(i => { if (hiddenIds.has(i.id) || lockedIds.has(i.id)) return; if (i.x < X1 && i.x + i.w > X0 && i.y < Y1 && i.y + i.h > Y0) groupOf(i).forEach(g => sel.add(g.id)); });
                render();
            }
        }
        const endDrag = () => {
            cancelAnimationFrame(edgeRaf); edgeRaf = 0; edgeEv = null;
            if (!drag) return;
            const d = drag; drag = null; root.querySelector('[data-bd-marquee]').hidden = true; guides.innerHTML = '';
            if (d.kind === 'move') { endMoveFrame(); render(); } // remis à sa place (left / top), le panneau de droite à jour
            if (d.kind === 'bend') { commit(); return; }
            if (d.kind === 'pan') { queueSave(false); return; }
            if (d.kind === 'draw') { if (d.raw.length < 2) { const p = d.d; p.points = [[p.sw, p.sw]]; p.w = p.h = p.vw = p.vh = p.sw * 2; } render(); commit(); return; }
            if (d.kind === 'end') { const l = d.line; if (d.fresh && Math.hypot(l.points[1][0] - l.points[0][0], l.points[1][1] - l.points[0][1]) < 6 && !l.to) { items = items.filter(i => i !== l); render(); return; } sel = new Set([l.id]); render(); commit(); if (d.fresh) setTool('select'); return; }
            if (d.kind === 'newshape') { if (!d.it) { place(newShape({w: 160, h: 110}), [d.sx, d.sy]); } else { sel = new Set([d.it.id]); render(); commit(); } setTool('select'); return; }
            if (d.kind === 'move' && !d.moved) { if (d.dupOrig) { const ids = new Set(d.start.map(s0 => s0.id)); items = items.filter(i => !ids.has(i.id)); sel = new Set(d.dupOrig); render(); } return; } // ⌥ + clic sans glisser : pas de copie
            if (d.kind === 'move') snapCols(d.start.map(s0 => byId(s0.id)).filter(Boolean));
            if (['move', 'resize', 'erase'].includes(d.kind)) commit();
        };
        stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);
        // ✋ un 2ᵉ doigt arrive (pincer, glisser à deux doigts) : ce que le 1er doigt commençait est défait, sans trace (heritage-boards-plus-a.js)
        const cancelDrag = () => {
            const d = drag; if (!d) return; drag = null; cancelAnimationFrame(edgeRaf); edgeRaf = 0; edgeEv = null; root.querySelector('[data-bd-marquee]').hidden = true; guides.innerHTML = '';
            const gone = d.kind === 'draw' ? d.d : d.kind === 'newshape' ? d.it : d.kind === 'end' && d.fresh ? d.line : null; if (gone) items = items.filter(i => i !== gone);
            if (d.kind === 'move') endMoveFrame();
            (d.start || []).forEach(s0 => { const it = byId(s0.id); if (it) Object.assign(it, {x: s0.x, y: s0.y}, s0.w ? {w: s0.w, h: s0.h} : {}, s0.pts ? {points: s0.pts} : {}); });
            if (d.dupOrig) { const ids = new Set(d.start.map(s0 => s0.id)); items = items.filter(i => !ids.has(i.id)); sel = new Set(d.dupOrig); }
            render();
        };
        function eraseAt(e) {
            if (eraserMode === 'stroke') {
                const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-bi]'), it = el && byId(el.dataset.bi);
                if (it && it.type === 'draw' && !it.locked) { items = items.filter(i => i !== it); render(); }
                return;
            }
            // gomme fine : les points touchés disparaissent, le trait est coupé en morceaux
            const [wx, wy] = toWorld(e.clientX, e.clientY), r = eraserSize / 2 / view.k;
            let changed = false;
            for (const it of items.filter(i => i.type === 'draw' && !i.locked && !hiddenIds.has(i.id) && !lockedIds.has(i.id) && wx > i.x - r && wx < i.x + i.w + r && wy > i.y - r && wy < i.y + i.h + r)) {
                const sx = (it.vw || it.w) / it.w, sy = (it.vh || it.h) / it.h, lx = (wx - it.x) * sx, ly = (wy - it.y) * sy, rr = r * Math.max(sx, sy) + (it.sw || 3) / 2;
                // la gomme coupe aussi entre deux points éloignés (trait tiré vite) : on ajoute des points là où elle passe
                const segD = (a, b2) => { const dx = b2[0] - a[0], dy = b2[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((lx - a[0]) * dx + (ly - a[1]) * dy) / L)); return Math.hypot(a[0] + dx * t - lx, a[1] + dy * t - ly); };
                const src = it.points || [];
                if (!src.some((p, i) => (i ? segD(src[i - 1], p) : Math.hypot(p[0] - lx, p[1] - ly)) <= rr)) continue;
                const pts = [], step = Math.max(.75, rr / 2);
                src.forEach((p, i) => { if (i) { const a = src[i - 1], d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > step && segD(a, p) <= rr * 2) { const n = Math.ceil(d / step); for (let j = 1; j < n; j++) pts.push([+(a[0] + (p[0] - a[0]) * j / n).toFixed(1), +(a[1] + (p[1] - a[1]) * j / n).toFixed(1)]); } } pts.push(p); });
                const keep = pts.map(p => Math.hypot(p[0] - lx, p[1] - ly) > rr);
                if (keep.every(Boolean)) continue;
                changed = true;
                const parts = []; let cur = [];
                pts.forEach((p, i) => { if (keep[i]) cur.push(p); else { if (cur.length > 1) parts.push(cur); cur = []; } });
                if (cur.length > 1) parts.push(cur);
                items = items.filter(i => i !== it);
                parts.forEach((pp, k) => items.push({...clone(it), id: k ? uid() : it.id, points: pp}));
            }
            if (changed) render();
        }
        // le rond de la gomme fine, sous la souris
        const ecur = document.createElement('div'); ecur.className = 'h-bd-ecursor'; ecur.hidden = true; stage.appendChild(ecur);
        function moveEraser(e) {
            if (tool !== 'eraser' || eraserMode !== 'pixel') { ecur.hidden = true; return; }
            const r = stage.getBoundingClientRect(); ecur.hidden = false;
            Object.assign(ecur.style, {left: e.clientX - r.left + 'px', top: e.clientY - r.top + 'px', width: eraserSize + 'px', height: eraserSize + 'px'});
        }
        stage.addEventListener('pointermove', e => { if (!drag) moveEraser(e); });
        stage.addEventListener('pointerleave', () => { ecur.hidden = true; });
        // 🔍 deux actes côte à côte : la molette grossit les deux images au même endroit, on glisse pour les promener ensemble
        let cmpT = 0;
        const cmpApply = it => { const z = it.cz || {k: 1, x: 0, y: 0}; els.get(it.id)?.querySelectorAll('[data-bd-cmp] img').forEach(im => { im.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.k})`; }); };
        const cmpKeep = it => { sigs.set(it.id, contentSig(it)); if (!boardLocked && !kioskOn()) commit(); };
        stage.addEventListener('wheel', e => {
            const cm = e.target.closest?.('[data-bd-cmp]'), ci = cm && byId(cm.closest('[data-bi]')?.dataset.bi);
            if (ci?.type === 'compare' && !e.ctrlKey && !e.metaKey) {
                e.preventDefault(); const z = ci.cz ||= {k: 1, x: 0, y: 0}, r = cm.getBoundingClientRect(), sc = r.width / cm.offsetWidth || 1, px = (e.clientX - r.left) / sc, py = (e.clientY - r.top) / sc, k2 = Math.max(1, Math.min(12, z.k * Math.exp(-e.deltaY * 0.002)));
                if (k2 === 1) delete ci.cz; else Object.assign(z, {x: px - (px - z.x) * k2 / z.k, y: py - (py - z.y) * k2 / z.k, k: k2});
                cmpApply(ci); clearTimeout(cmpT); cmpT = setTimeout(() => cmpKeep(ci), 400); return;
            }
            e.preventDefault();
            if (e.ctrlKey || e.metaKey) { zoomAt(view.k * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY); return; }
            view.x -= e.deltaX; view.y -= e.deltaY; applyView(); queueSave(false);
        }, {passive: false});
        // ── écrire dans un élément ──
        /** la petite fenêtre 📎 prend le curseur un instant : le texte reste en écriture jusqu'à ce qu'elle se ferme (elle rend le curseur) */
        function insertWait(el, done) {
            if (!ext.insertInfo?.isOpen?.()) return false;
            const step = () => { if (ext.insertInfo?.isOpen?.()) return setTimeout(step, 120); if (document.activeElement !== el && el.isConnected) done(); };
            setTimeout(step, 120); return true;
        }
        function editText(it) {
            if (!it || it.locked || ro()) return;
            const el = els.get(it.id)?.querySelector('[data-bd-text]'); if (!el) return;
            editing = it.id; el.contentEditable = 'true'; el.innerText = it.text || ''; el.focus();
            const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
            const done = () => {
                if (insertWait(el, done)) return; // 📎 « Insérer une info » ouverte : on écrit encore
                el.removeEventListener('blur', done); el.contentEditable = 'false'; editing = null;
                it.text = el.innerText.replace(/\n$/, '');
                if (it.type === 'text') { if (!it.text.trim()) { items = items.filter(i => i !== it); sel.delete(it.id); } else { it.h = Math.max(it.h, el.scrollHeight + 4); } }
                if (it.type === 'note') it.h = Math.max(it.h, el.scrollHeight + 24);
                sigs.delete(it.id); render(); commit();
            };
            el.addEventListener('blur', done);
            el.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); el.blur(); } ev.stopPropagation(); });
        }
        stage.addEventListener('dblclick', e => {
            // la capture du pointeur renvoie le double-clic sur la toile : on cherche l'élément sous la souris
            const under = document.elementFromPoint(e.clientX, e.clientY), el = under?.closest('[data-bi]'), it = el && byId(el.dataset.bi);
            if (under?.closest('[data-bd-fold], [data-bd-cmt]')) return;
            const bend = under?.closest('[data-bd-bend]'); if (bend && sel.size === 1) { const l = byId([...sel][0]); if (l?.bends && !ro()) { l.bends.splice(Number(bend.dataset.bdBend), 1); if (!l.bends.length) delete l.bends; render(); commit(); } return; }
            if (under?.closest('.h-board-sel') && sel.size === 1) { const one = byId([...sel][0]); if (one) { if (['text', 'note', 'shape'].includes(one.type)) return editText(one); if (one.type === 'table') { const td = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.matches?.('td[data-r]')); return editCell(one, td ? Number(td.dataset.r) : cellSel?.r || 0, td ? Number(td.dataset.c) : cellSel?.c || 0); } return openItem(one); } }
            if (!it) { if (tool === 'select' && !boardLocked) { const [wx, wy] = toWorld(e.clientX, e.clientY); const t = place({type: 'text', text: '', w: 260, h: 40, fs: 20, color: toolColor.text}, [wx + 130, wy + 20], true); setTimeout(() => editText(t), 0); } return; }
            if (['text', 'note', 'shape'].includes(it.type)) return editText(it);
            if (it.type === 'table') { const td = under.closest('td[data-r]'); return editCell(it, td ? Number(td.dataset.r) : 0, td ? Number(td.dataset.c) : 0); }
            openItem(it);
        });
        // ── 🧵 fil rouge, 🏷 tampons, 🧮 calculette, ☐ liste à cocher : ce qui se fait directement sur le tableau ──
        let filFrom = null;
        const startFil = fromId => { if (ro()) return; filFrom = fromId || '*'; root.classList.add('is-picking'); toast(i18n(fromId ? '🧵 Clique maintenant sur l’autre élément.' : '🧵 Clique sur le premier élément.')); };
        function makeFil(from, to, text, ask = false) {
            const a = byId(from), b0 = byId(to); if (!a || !b0 || ro()) return;
            const l = {id: uid(), type: 'line', kind: 'redstring', from, to, points: [centerOf(a), centerOf(b0)], x: 0, y: 0, w: 4, h: 4, z: topZ() + 1, color: '#c92a2a', sw: 2.5, path: 'curve', dash: 'dash', headStart: 'none', headEnd: 'none', arrowEnd: false,
                text, lbBg: '#ffffff', lbColor: '#c92a2a', lbBold: true, lbBw: 1, lbBorder: '#c92a2a', ...(activeLayer ? {layer: activeLayer} : {})};
            items.push(l); sel = new Set([l.id]); render(); commit();
            if (ask) setTimeout(() => inspector.querySelector('[data-bd-str="text"]')?.focus(), 60);
        }
        const filLabel = (from, to, anchor) => ext.boardsPlusB?.filMenu?.(from, to, anchor || stage, makeFil) || window.LCNDA_UI.menuAt(anchor || stage, [...FIL_LABELS.map(l => ({icon: '🧵', label: i18n(l), run: () => makeFil(from, to, i18n(l))})), '-', {icon: '✏️', label: i18n('Autre (à écrire)…'), run: () => makeFil(from, to, '', true)}], {title: i18n('🧵 Fil rouge')}); // 🧵 entre deux fiches : la parenté calculée d'abord (heritage-boards-plus-b.js)
        function placeCompare(two) {
            const [a, b2] = two, s0 = (i, n) => i.type === 'webimage' ? {['url' + n]: i.url} : {['media_id' + n]: i.media_id}, bb = bbox(two);
            place({type: 'compare', title: i18n('Deux actes côte à côte'), ...s0(a, ''), ...s0(b2, '2'), w: 680, h: 400}, [bb.x + bb.w / 2, bb.y + bb.h + 230]);
        }
        function setStamp(it, k) { if (ro()) return; (sel.has(it.id) ? selItems() : [it]).forEach(i => { if (k) i.stamp = k; else delete i.stamp; }); render(); commit(); }
        const stampMenu = (it, anchor) => window.LCNDA_UI.menuAt(anchor || stage, [...Object.entries(STAMPS).map(([k, [l]]) => ({icon: it.stamp === k ? '✓' : '🔖', label: i18n(l), run: () => setStamp(it, k)})), ...(it.stamp ? ['-', {icon: '✕', label: i18n('Retirer le tampon'), run: () => setStamp(it, '')}] : [])], {title: i18n('Tampon de solidité')});
        const toolsFor = id => { const it = byId(id); if (!it || boardLocked || kioskOn()) return []; const el = els.get(id);
            const imgs = selItems().filter(i => i.type === 'webimage' || (i.type === 'media' && kindOfMedia(media[i.media_id]) === 'image'));
            const cmpTool = imgs.length === 2 ? [{icon: '🔍', label: i18n('Deux actes côte à côte'), inEditor: true, run: () => placeCompare(imgs)}] : [];
            return [...cmpTool, ...(it.type !== 'line' ? [{icon: '🧵', label: i18n('Relier par un fil rouge à…'), inEditor: true, run: () => startFil(it.id)}] : []), {icon: '🏷', label: i18n('Tampon ›'), inEditor: true, run: () => stampMenu(it, el)},
                // l'ordre d'empilement (dans son calque) : aussi dans 🗂 Calques et éléments
                ...[['⇈', 'Mettre au premier plan', 'front', ']'], ['↑', 'Monter d’un cran', 'up'], ['↓', 'Descendre d’un cran', 'down'], ['⇊', 'Mettre à l’arrière-plan', 'back', '[']].map(([icon, label, how, shortcut]) => ({icon, label: i18n(label), shortcut, inEditor: true, run: () => orderItems(sel.has(it.id) ? selItems() : [it], how)}))]; };
        const inlItem = t => byId(t.closest('[data-bi]')?.dataset.bi);
        stage.addEventListener('click', e => {
            const b = e.target.closest('[data-bd-inl], [data-bd-gapopen]'); if (!b) return; const it = inlItem(b); if (!it) return;
            if (b.dataset.bdGapopen) return openItem({type: 'person', person_id: Number(b.dataset.bdGapopen)});
            if (ro() || it.locked) return;
            const k = b.dataset.bdInl;
            if (k === 'agemode') it.calcMode = it.calcMode === 'birth' ? 'age' : 'birth';
            if (k === 'ckdel') it.checks.splice(Number(b.dataset.i), 1);
            if (k === 'ckadd') { (it.checks ||= []).push({t: '', done: false}); it.h = Math.max(it.h, 70 + it.checks.length * 30); }
            if (k === 'cmpreset') delete it.cz;
            sigs.delete(it.id); render(); commit();
            if (k === 'ckadd') els.get(it.id)?.querySelector(`[data-bd-cktext="${it.checks.length - 1}"]`)?.focus();
        });
        stage.addEventListener('input', e => { // la calculette suit chaque chiffre tapé
            const f = e.target.closest('[data-bd-calc]'); if (!f) return; const it = inlItem(f); if (!it || boardLocked) return;
            if (f.value === '') delete it[f.dataset.bdCalc]; else it[f.dataset.bdCalc] = Number(f.value);
            const [r1, r2] = ageCalc(it), out = f.closest('.h-bi-agecalc')?.querySelector('[data-bd-calcout]'); if (out) out.innerHTML = `<b>${esc(r1 || '—')}</b><small>${esc(r2)}</small>`;
        });
        stage.addEventListener('change', e => {
            const t = e.target, it = t.closest?.('[data-bd-calc], [data-bd-ck], [data-bd-cktext], [data-bd-colname]') && inlItem(t); if (!it) return;
            if (ro() || it.locked) { sigs.delete(it.id); render(); return; }
            if (t.matches('[data-bd-ck]')) { const c = it.checks?.[Number(t.dataset.bdCk)]; if (c) c.done = t.checked; sigs.delete(it.id); render(); commit(); return; }
            if (t.matches('[data-bd-cktext]')) { const c = it.checks?.[Number(t.dataset.bdCktext)]; if (c) c.t = t.value.slice(0, 300); }
            if (t.matches('[data-bd-colname]')) { it.cols = [...colsOf(it)]; it.cols[Number(t.dataset.bdColname)] = t.value.slice(0, 60); }
            sigs.set(it.id, contentSig(it)); commit(); // le champ garde le curseur (pas redessiné)
        });
        stage.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-bd-cktext], [data-bd-calc], [data-bd-colname]')) { e.preventDefault(); e.target.blur(); } });
        stage.addEventListener('click', e => { const sm = e.target.closest('[data-bd-srcs]'); if (sm) { srcMenu(byId(sm.closest('[data-bi]').dataset.bi), sm); return; } const o = e.target.closest('[data-bd-openlink]'); if (o) { const it = byId(o.closest('[data-bi]').dataset.bi); openItem(it); } });
        // ── tableur : écrire dans une cellule (Tab, Entrée pour passer à la suivante ; coller un bout de tableur) ──
        function newTable() { // comme réglé dans Réglages → Tableaux → Tableur
            const t0 = {rows: 4, cols: 3, header: true, hcol: false, stripes: true, hfill: '#e8eef7', fs: 14, headers: i18n('Nom;Année;Lieu'), ...(P().table || {})};
            const heads = String(t0.headers || '').split(';').map(x => x.trim()), cols = Math.max(1, Math.min(30, t0.cols)), rows = Math.max(1, Math.min(100, t0.rows));
            const cells = Array.from({length: rows}, (_, r) => Array.from({length: cols}, (_, c) => r === 0 && t0.header ? heads[c] || '' : ''));
            const rh = t0.fs * 2.2;
            return {type: 'table', cells, colw: Array(cols).fill(120), header: !!t0.header, hcol: !!t0.hcol, stripes: !!t0.stripes, fs: t0.fs, color: '#111111', hfill: t0.hfill, w: Math.min(1400, cols * 120), h: Math.min(2400, rows * rh), ...(P().radius ? {} : {})};
        }
        function newShape(extra = {}) { const p = P(), o = shapeItem(shapeKind); Object.keys(o).forEach(k => o[k] === undefined && delete o[k]); return {type: 'shape', fill: toolColor.shape, stroke: '#1d3557', sw: 2, text: '', fs: 18, color: '#111111', ...(shapeKind === 'round' ? {radius: p.radius ?? 14} : {}), ...o, ...extra}; }
        function editCell(it, r, c) {
            if (!it || it.locked || ro()) return;
            const td = els.get(it.id)?.querySelector(`td[data-r="${r}"][data-c="${c}"]`); if (!td) return;
            sel = new Set([it.id]); cellSel = {id: it.id, r, c}; drawSelection();
            editing = it.id; td.contentEditable = 'true'; td.classList.add('is-editing'); td.textContent = it.cells[r]?.[c] ?? ''; td.focus();
            const rg = document.createRange(); rg.selectNodeContents(td); const s = window.getSelection(); s.removeAllRanges(); s.addRange(rg);
            let cancelled = false, after = null;
            const done = () => {
                if (!cancelled && insertWait(td, done)) return;
                td.removeEventListener('blur', done); td.contentEditable = 'false'; editing = null;
                if (!cancelled) { while (it.cells.length <= r) it.cells.push([]); it.cells[r][c] = td.textContent.replace(/\n+$/, ''); }
                sigs.delete(it.id); render(); if (!cancelled) commit();
                if (after) setTimeout(after, 0);
            };
            td.addEventListener('blur', done);
            td.addEventListener('keydown', ev => {
                ev.stopPropagation();
                const rows = it.cells.length, cols = Math.max(...it.cells.map(x => x.length));
                if (ev.key === 'Escape') { ev.preventDefault(); cancelled = true; td.blur(); return; }
                if (ev.key === 'Tab') { ev.preventDefault(); let nr = r, nc = c + (ev.shiftKey ? -1 : 1); if (nc >= cols) { nc = 0; nr++; } if (nc < 0) { nc = cols - 1; nr = Math.max(0, nr - 1); } after = () => { if (nr >= it.cells.length) tableOp(it, 'row+', it.cells.length - 1, 0, true); editCell(it, nr, nc); }; td.blur(); return; }
                if (ev.key === 'Enter' && !ev.shiftKey && !ev.altKey) { ev.preventDefault(); const nr = ev.metaKey || ev.ctrlKey ? r : r + 1; if (nr < rows) after = () => editCell(it, nr, c); td.blur(); }
            });
            td.addEventListener('paste', ev => {
                const t = ev.clipboardData?.getData('text/plain') || '';
                if (!/[\t\n]/.test(t.trim())) return; // un seul mot : collage normal
                ev.preventDefault(); cancelled = true;
                const grid = t.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t')).slice(0, 100);
                grid.forEach((row, i) => row.slice(0, 30).forEach((v, j) => { const R = r + i, C = c + j; if (R >= 100 || C >= 30) return; while (it.cells.length <= R) it.cells.push([]); it.cells[R][C] = v; }));
                normTable(it); it.h = Math.max(it.h, it.cells.length * ((it.fs || 14) * 1.9)); it.w = Math.max(it.w, (it.colw || []).reduce((s, w) => s + w, 0));
                td.blur(); commit(); toast(`${plural(grid.length, 'ligne collée', 'lignes collées')}.`);
            });
        }
        const normTable = it => { const cols = Math.min(30, Math.max(1, ...it.cells.map(r => r.length))); it.cells = it.cells.map(r => Array.from({length: cols}, (_, c) => r[c] ?? '')); it.colw = Array.from({length: cols}, (_, c) => it.colw?.[c] || 100); };
        function tableOp(it, op, r, c, quiet = false) {
            if (!it || ro()) return;
            normTable(it);
            const mine = cellSel?.id === it.id;
            r = Math.max(0, Math.min(it.cells.length - 1, r ?? (mine ? cellSel.r : it.cells.length - 1)));
            c = Math.max(0, Math.min(it.cells[0].length - 1, c ?? (mine ? cellSel.c : 0)));
            const rows = it.cells.length, cols = it.cells[0].length, rh = it.h / rows;
            let changed = false;
            const shiftFill = (fn) => { const nf = {}; Object.entries(it.cfill || {}).forEach(([k, v]) => { const [a, b2] = k.split(':').map(Number); const n = fn(a, b2); if (n) nf[n.join(':')] = v; }); it.cfill = nf; };
            if (op === 'row+' && rows < 100) { changed = true; it.cells.splice(r + 1, 0, Array(cols).fill('')); it.h += rh; shiftFill((a, b2) => [a > r ? a + 1 : a, b2]); }
            if (op === 'row-' && rows > 1) { changed = true; it.cells.splice(r, 1); it.h = Math.max(30, it.h - rh); shiftFill((a, b2) => a === r ? null : [a > r ? a - 1 : a, b2]); if (cellSel) cellSel.r = Math.min(cellSel.r, rows - 2); }
            if (op === 'col+' && cols < 30) { changed = true; it.cells.forEach(row => row.splice(c + 1, 0, '')); it.colw.splice(c + 1, 0, 100); it.w += it.w / cols; shiftFill((a, b2) => [a, b2 > c ? b2 + 1 : b2]); }
            if (op === 'col-' && cols > 1) { changed = true; it.cells.forEach(row => row.splice(c, 1)); const w0 = it.colw.splice(c, 1)[0]; it.w = Math.max(40, it.w - it.w * w0 / (it.colw.reduce((s, x) => s + x, 0) + w0)); shiftFill((a, b2) => b2 === c ? null : [a, b2 > c ? b2 - 1 : b2]); if (cellSel) cellSel.c = Math.min(cellSel.c, cols - 2); }
            if (op === 'wider' || op === 'narrower') { it.colw[c] = Math.max(30, Math.min(800, (it.colw[c] || 100) * (op === 'wider' ? 1.25 : 0.8))); }
            if (op === 'clear') { it.cells[r][c] = ''; }
            if (op === 'merge' && mine && cellSel.r2 !== undefined) {
                cellSel.r2 = Math.min(cellSel.r2, it.cells.length - 1); cellSel.c2 = Math.min(cellSel.c2, it.cells[0].length - 1);
                const r0 = Math.min(cellSel.r, cellSel.r2), c0 = Math.min(cellSel.c, cellSel.c2), rs = Math.abs(cellSel.r2 - cellSel.r) + 1, cs = Math.abs(cellSel.c2 - cellSel.c) + 1;
                // on retire les fusions qui chevauchent, on garde les textes en les mettant bout à bout dans la première cellule
                it.merges = (it.merges || []).filter(m => m.r + m.rs <= r0 || m.r >= r0 + rs || m.c + m.cs <= c0 || m.c >= c0 + cs);
                const texts = []; for (let rr = r0; rr < r0 + rs; rr++) for (let cc = c0; cc < c0 + cs; cc++) { const v = String(it.cells[rr]?.[cc] ?? '').trim(); if (v) texts.push(v); if (rr !== r0 || cc !== c0) it.cells[rr][cc] = ''; }
                it.cells[r0][c0] = texts.join(' ');
                it.merges.push({r: r0, c: c0, rs, cs}); cellSel = {id: it.id, r: r0, c: c0};
            }
            if (op === 'unmerge') it.merges = (it.merges || []).filter(m => !(r >= m.r && r < m.r + m.rs && c >= m.c && c < m.c + m.cs));
            // lignes et colonnes ajoutées ou enlevées : les fusions suivent
            if (changed && it.merges?.length) it.merges = it.merges.map(m => {
                const n = {...m};
                if (op === 'row+') { if (m.r > r) n.r++; else if (m.r + m.rs - 1 > r) n.rs++; }
                if (op === 'row-') { if (m.r > r) n.r--; else if (m.r + m.rs - 1 >= r) n.rs--; }
                if (op === 'col+') { if (m.c > c) n.c++; else if (m.c + m.cs - 1 > c) n.cs++; }
                if (op === 'col-') { if (m.c > c) n.c--; else if (m.c + m.cs - 1 >= c) n.cs--; }
                return n;
            }).filter(m => m.rs >= 1 && m.cs >= 1 && m.rs * m.cs > 1);
            clampCell();
            sigs.delete(it.id); render(); if (!quiet) commit();
        }
        // la cellule (ou la plage) choisie reste dans la grille après une ligne/colonne enlevée ou un retour en arrière
        function clampCell() {
            if (!cellSel) return; const t0 = byId(cellSel.id); if (!t0?.cells?.length) { cellSel = null; return; }
            const R = t0.cells.length - 1, C = Math.max(0, ...t0.cells.map(x => x.length)) - 1, cl = (v, m) => Math.max(0, Math.min(m, v));
            cellSel = {...cellSel, r: cl(cellSel.r, R), c: cl(cellSel.c, C), ...(cellSel.r2 !== undefined ? {r2: cl(cellSel.r2, R), c2: cl(cellSel.c2, C)} : {})};
        }
        /** 🧾 l'objet ▦ Tableur ouvert dans le tableur commun (heritage-tableur-cibles.js), puis revenu ici : cellules, formules, fusions, largeurs, fonds */
        function tableSheet(it) {
            if (!ext.openSheetEditor || ro()) return;
            ext.openSheetEditor({target: 'board', data: JSON.parse(JSON.stringify(it)), name: root.querySelector('[data-bd-title]')?.value.trim() || 'Tableau', onSave: v => {
                const cur = byId(it.id); if (!cur || !v) return;
                Object.assign(cur, {cells: v.cells, merges: v.merges, colw: v.colw, cfill: v.cfill}); if (!Object.keys(v.cfill || {}).length) delete cur.cfill;
                normTable(cur); clampCell(); sigs.delete(cur.id); render(); commit(); toast(i18n('Tableau repris du tableur.')); }});
        }
        function tableCsv(it) {
            const vals = tableValues(it.cells), q = v => /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
            const csv = window.LCNDA_SHEET?.toCSV ? window.LCNDA_SHEET.toCSV(vals, {sep: ';'}) : '\ufeff' + vals.map(r => r.map(v => q(typeof v === 'number' ? String(v).replace('.', ',') : (A().csvSafe || (x => String(x ?? '')))(String(v)))).join(';')).join('\n'); // pas de formule glissée dans un tableur
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})); a.download = (root.querySelector('[data-bd-title]').value.trim() || 'tableau') + ' - tableur.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        }
        async function openItem(it) {
            if (!it) return;
            if (it.type === 'folder') { if (dirty) await save(); return go(it.board_id); }
            if (it.type === 'recueil') return ext.openRecueil?.(it.recueil_id);
            if (it.type === 'person' || (it.type === 'timeline' && it.person_id)) { S().currentPersonId = Number(it.person_id); return A().setModule('personnes'); }
            if (it.type === 'map' && /^(person|family|investigation):/.test(it.mapSrc || '')) { const [k, v] = it.mapSrc.split(':'); if (k === 'investigation') { Object.assign(S(), {enquetesTab: 'enquetes', currentBattueId: 0, currentInvestigationId: Number(v)}); return A().setModule('enquetes'); } S().currentPersonId = Number(v); return A().setModule('personnes'); }
            if (it.type === 'frame') return toggleFrame(it);
            if (it.type === 'txcrop') return BT()?.openAct(it);
            if (it.type === 'data') return ext.atelierData?.open?.(it.cfg || {});
            if (it.type === 'card') { if (it.origin && ext.connexions?.openOrigin) return ext.connexions.openOrigin({kind: it.cxkind, ref_id: it.ref_id || 0, title: it.title, origin: it.origin, data: {url: it.url}}); if (okUrl(it.url)) return window.open(it.url, '_blank', 'noopener'); return; }
            if (it.type === 'link' || it.type === 'screen') return A().openCustomScreen(it.target);
            if (it.type === 'weblink' && it.url) return window.open(it.url, '_blank', 'noopener');
            if (it.type === 'media') { const m = media[it.media_id]; if (m) A().openLightbox?.([{...m, id: Number(it.media_id)}], 0, true); }
            if (it.type === 'webimage' && it.url) window.open(it.url, '_blank', 'noopener');
        }
        // ── déposer, coller ──
        // les fichiers : la zone de dépôt commune (bleue au survol), ils entrent dans les médias et se posent où on les lâche
        let dropAt = null;
        const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
        stage.addEventListener('dragover', e => { if (hasFiles(e)) root.querySelector('[data-bd-drop]').hidden = false; });
        stage.addEventListener('dragleave', e => { if (e.target === stage) root.querySelector('[data-bd-drop]').hidden = true; });
        stage.addEventListener('drop', e => {
            root.querySelector('[data-bd-drop]').hidden = true;
            if (!e.dataTransfer?.files?.length) { const url = e.dataTransfer?.getData('text/uri-list') || e.dataTransfer?.getData('text/plain'); if (/^https?:\/\//.test(url || '') && ![...(e.dataTransfer?.types || [])].includes('application/x-lcnda-cx')) { e.preventDefault(); addUrl(url.trim(), toWorld(e.clientX, e.clientY)); } return; }
            dropAt = toWorld(e.clientX, e.clientY);
        });
        if (window.LCNDA_UI?.bindFileDrop) window.LCNDA_UI.bindFileDrop(stage, files => { const at = dropAt; dropAt = null; uploadAndPlace(files, at || undefined); }, {paste: false}); // ⌘V : le collage du tableau, plus bas
        else stage.addEventListener('drop', e => { if (e.dataTransfer?.files?.length) { e.preventDefault(); uploadAndPlace(e.dataTransfer.files, dropAt); } });
        const onPaste = e => {
            if (!root.isConnected || editing || e.target.closest?.('input, textarea, [contenteditable="true"]')) return;
            const files = [...(e.clipboardData?.files || [])];
            if (files.length) { e.preventDefault(); uploadAndPlace(files); return; }
            const text = e.clipboardData?.getData('text/plain') || '';
            if (clipboard && (text === '' || text === clipMark)) { e.preventDefault(); pasteInternal(); return; }
            if (ro()) { e.preventDefault(); return; }
            if (/^https?:\/\/\S+$/.test(text.trim())) { e.preventDefault(); addUrl(text.trim()); return; }
            if (text.trim()) { e.preventDefault(); if (/[\t\n]/.test(text.trim())) return pasteDialog(text); place({type: 'text', text, w: 320, h: Math.min(600, 28 + text.split('\n').length * 26), fs: 18, color: '#111111'}); }
        };
        document.addEventListener('paste', onPaste);
        // ⌘C sur le tableau : on marque le presse-papiers du système, pour que ⌘V recolle nos éléments (et pas un vieux texte)
        let clipMark = '';
        const onCopy = e => {
            if (!root.isConnected || editing || !sel.size || e.target.closest?.('input, textarea, [contenteditable="true"]') || !(root.contains(document.activeElement) || document.activeElement === document.body)) return;
            clipboard = selItems().map(clone); clipMark = '⟦LCNDA-tableau ' + uid() + '⟧';
            e.clipboardData?.setData('text/plain', clipMark); e.preventDefault();
        };
        document.addEventListener('copy', onCopy);
        function addUrl(url, at) {
            if (/\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(url)) place({type: 'webimage', url, w: 320, h: 220}, at);
            else place({type: 'weblink', url, title: '', w: 240, h: 120}, at);
        }
        // ── clavier ──
        const typing = e => e.target.closest?.('input, textarea, select, [contenteditable="true"]');
        const selItems = () => [...sel].map(byId).filter(Boolean);
        // des copies posées au même endroit (traits entre copies raccrochés, groupes recréés)
        function duplicateInPlace(list) {
            const zTop = topZ() + 1, z0 = Math.min(...list.map(i => i.z || 0)), map = new Map(), group = new Map();
            const copies = list.map(i => { const n = {...clone(i), id: uid(), z: zTop + (i.z || 0) - z0}; map.set(i.id, n.id); if (i.group) { if (!group.has(i.group)) group.set(i.group, uid()); n.group = group.get(i.group); } delete n.cmt; return n; });
            // un trait copié seul garde sa forme mais ne reste pas accroché aux originaux (sinon il retomberait dessus)
            copies.forEach(n => { if (n.type !== 'line') return; if (n.from) n.from = map.get(n.from) || ''; if (n.to) n.to = map.get(n.to) || ''; });
            items.push(...copies); return copies;
        }
        function pasteInternal() {
            if (!clipboard?.length || ro()) return;
            const z0 = Math.min(...clipboard.map(i => i.z || 0)), zTop = topZ() + 1;
            const map = new Map(), group = new Map();
            const copies = clipboard.map(i => { const n = {...clone(i), id: uid(), x: i.x + 30, y: i.y + 30, z: zTop + (i.z || 0) - z0}; map.set(i.id, n.id); if (i.group) { if (!group.has(i.group)) group.set(i.group, uid()); n.group = group.get(i.group); } if (n.points && n.type === 'line') n.points = n.points.map(p => [p[0] + 30, p[1] + 30]); if (n.bends) n.bends = n.bends.map(p => [p[0] + 30, p[1] + 30]); return n; });
            copies.forEach(n => { if (n.from) n.from = map.get(n.from) || ''; if (n.to) n.to = map.get(n.to) || ''; });
            items.push(...copies); sel = new Set(copies.map(c => c.id)); clipboard = copies.map(clone); render(); commit();
        }
        const actions0 = {
            delete: () => { const ids = new Set(selItems().filter(i => !i.locked).map(i => i.id)); if (!ids.size) return; items = items.filter(i => !ids.has(i.id)); items.forEach(i => { if (ids.has(i.from)) i.from = ''; if (ids.has(i.to)) i.to = ''; }); sel.clear(); render(); commit(); },
            duplicate: () => { clipboard = selItems().map(clone); pasteInternal(); },
            copy: () => { clipboard = selItems().map(clone); toast(`${plural(clipboard.length, 'élément copié', 'éléments copiés')}.`); },
            toshape: () => shapeMaker(null, selItems().filter(i => i.type === 'draw')),
            group: () => { const l = selItems(); if (l.length < 2) return; const g = uid(); l.forEach(i => { i.group = g; }); render(); commit(); },
            ungroup: () => { selItems().forEach(i => { i.group = ''; }); render(); commit(); },
            lock: () => { const l = selItems(); const v = !l.every(i => i.locked); l.forEach(i => { i.locked = v; }); render(); commit(); },
            front: () => orderItems(selItems(), 'front'), back: () => orderItems(selItems(), 'back'), // dans son calque (🗂 Calques et éléments)
            up: () => orderItems(selItems(), 'up'), down: () => orderItems(selItems(), 'down'),
            all: () => { sel = new Set(items.map(i => i.id)); render(); },
        };
        const actions = Object.fromEntries(Object.entries(actions0).map(([k, f]) => [k, (...a) => (['all', 'copy'].includes(k) || !ro()) && f(...a)]));
        const onKey = e => {
            if (!root.isConnected || document.querySelector('dialog[open]') || root.classList.contains('is-present')) return; // en présentation, ses propres touches
            if (typing(e) || !root.contains(document.activeElement) && document.activeElement !== document.body) return;
            if (e.target.closest?.('.ui-ob, .h-bd-pop') && !((e.metaKey || e.ctrlKey) && ['z', 'y'].includes(e.key.toLowerCase()))) return; // 🗂 le panneau des calques a ses propres touches (↑ ↓, Échap)
            const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
            // nos raccourcis passent avant ceux de l'app (⌘Z annule ici, pas la dernière modification d'une fiche)
            const ours = mod ? ['z', 'y', 'd', 'g', 'l', 'a', 's', ...(sel.size ? ['c'] : [])].includes(k) : ['delete', 'backspace', 'escape', ' ', ']', '[', 'v', 'h', 't', 'n', 's', 'l', 'a', 'p', 'e', 'g', '+', '=', '-', '0'].includes(k) || (k.startsWith('arrow') && sel.size);
            if (ours) e.stopImmediatePropagation();
            if (boardLocked && ours && !['escape', ' ', '+', '=', '-', '0', 'v', 'h'].includes(k) && !(mod && ['a', 'c'].includes(k)) && !k.startsWith('arrow')) { e.preventDefault(); ro(); return; }
            if (boardLocked && k.startsWith('arrow')) return;
            if (mod && k === 's') { e.preventDefault(); e.stopImmediatePropagation(); saveNow(); return; }
            if (mod && k === 'z') { e.preventDefault(); restore(e.shiftKey ? hpos + 1 : hpos - 1); return; }
            if (mod && k === 'y') { e.preventDefault(); restore(hpos + 1); return; }
            if (mod && k === 'd') { e.preventDefault(); actions.duplicate(); return; }
            if (mod && k === 'c') { if (sel.size) { actions.copy(); } return; }
            if (mod && k === 'g') { e.preventDefault(); e.shiftKey ? actions.ungroup() : actions.group(); return; }
            if (mod && k === 'l') { e.preventDefault(); actions.lock(); return; }
            if (mod && k === 'a') { e.preventDefault(); actions.all(); return; }
            if (k === 'delete' || k === 'backspace') { if (sel.size) { e.preventDefault(); actions.delete(); } return; }
            if (k === 'escape') { sel.clear(); setTool('select'); render(); return; }
            if (k === ' ') { spaceDown = true; stage.dataset.tool = 'hand'; e.preventDefault(); return; }
            if (k === ']') { actions.front(); return; } if (k === '[') { actions.back(); return; }
            if (k.startsWith('arrow') && sel.size) { e.preventDefault(); const st = e.shiftKey ? 10 : 1; moveStart(selItems().filter(i => !i.locked)).map(s0 => byId(s0.id)).forEach(i => { if (k === 'arrowleft') i.x -= st; if (k === 'arrowright') i.x += st; if (k === 'arrowup') i.y -= st; if (k === 'arrowdown') i.y += st; const ddx = k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, ddy = k === 'arrowup' ? -st : k === 'arrowdown' ? st : 0; if (i.type === 'line') { i.points = i.points.map(p => [p[0] + ddx, p[1] + ddy]); if (i.bends) i.bends = i.bends.map(p => [p[0] + ddx, p[1] + ddy]); } }); render(); commit(); return; }
            if (mod) return;
            const tk = {v: 'select', h: 'hand', t: 'text', n: 'note', s: 'shape', l: 'line', a: 'arrow', p: 'pen', e: 'eraser', g: 'table'}[k]; if (tk) setTool(tk);
            if (k === '+' || k === '=') zoomAt(view.k * 1.25); if (k === '-') zoomAt(view.k * 0.8); if (k === '0') { fitAll(); }
        };
        const onKeyUp = e => { if (e.key === ' ') { spaceDown = false; stage.dataset.tool = tool; } };
        window.addEventListener('keydown', onKey, true); document.addEventListener('keyup', onKeyUp);
        // ── propriétés de la sélection ──
        // les réglages d'une légende, dans l'ordre choisi (Réglages → Tableaux → Menus et options)
        function legendParts(one) {
            const p = P(), tMin = p.textMin ?? 6, tMax = p.textMax ?? 200;
            const numField = (k, label, min, max, step, val, unit = 'px', boxMin = min, boxMax = max) => `<label>${label}<span class="h-bd-num"><input type="range" min="${min}" max="${max}" step="${step}" value="${Math.max(min, Math.min(max, val))}" data-bd-num="${k}"><input type="number" class="h-bd-numbox" min="${boxMin}" max="${boxMax}" step="${step}" value="${+Number(val).toFixed(2)}" data-bd-num="${k}"><small>${unit}</small></span></label>`;
            const sw = (k, list) => `<div class="h-bd-sws">${list.map(c => `<button type="button" class="h-sw ${one[k] === c ? 'is-on' : ''}" style="background:${c === 'transparent' ? 'repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0/8px 8px' : c}" data-bd-set="${k}" data-v="${c}" title="${c}"></button>`).join('')}<input type="color" data-bd-setc="${k}" value="${/^#[0-9a-f]{6}$/i.test(one[k] || '') ? one[k] : '#111111'}" title="Autre couleur"></div>`;
            const parts = {
                lbSize: () => numField('lbSize', 'Taille du texte', tMin, Math.min(tMax, 120), 1, one.lbSize || 13, 'px', 2, 500),
                lbFont: () => fontBtn('lbFont', one.lbFont),
                lbStyle: () => `<div class="h-bd-row">${[['lbBold', '<b>G</b>', 'Gras'], ['lbItalic', '<i>I</i>', 'Italique']].map(([k, h, lb]) => `<button type="button" class="h-bt ${one[k] ? 'is-on' : ''}" data-bd-toggle="${k}" title="${esc(i18n(lb))}">${i18n(h, {ctx: 'bouton'})}</button>`).join('')}</div>`,
                lbColor: () => `<label>Couleur du texte</label>${sw('lbColor', pal('label'))}`,
                lbBg: () => `<label>Fond du cadre</label>${sw('lbBg', pal('labelbg'))}`,
                lbBorder: () => `<label>Bord du cadre</label>${sw('lbBorder', pal('labelborder').filter(c => c !== 'transparent'))}`,
                lbBw: () => numField('lbBw', 'Épaisseur du bord', 0, 10, 0.5, one.lbBw ?? 0, 'px', 0, 20),
                lbPad: () => numField('lbPad', 'Marge dans le cadre', 0, 30, 1, one.lbPad ?? 4, 'px', 0, 40),
                lbRadius: () => numField('lbRadius', 'Arrondi du cadre', 0, 30, 1, one.lbRadius ?? 4, 'px', 0, 40),
                lbPos: () => numField('lbPos', 'Position le long du trait', 0, 100, 1, one.lbPos ?? 50, '%', 0, 100),
                lbSide: () => `<label>Côté <select data-bd-sel="lbSide">${[['on', 'sur le trait'], ['above', 'au-dessus'], ['below', 'en dessous']].map(([k, l]) => `<option value="${k}" ${(one.lbSide || 'on') === k ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>`,
                lbOffset: () => numField('lbOffset', 'Écart avec le trait', 0, 80, 1, one.lbOffset ?? 14, 'px', 0, 200),
                lbRotate: () => `<label class="ui-toggle"><input type="checkbox" data-bd-check="lbRotate" ${one.lbRotate ? 'checked' : ''}><i></i><span>suivre l’angle du trait</span></label>`,
            };
            return ordered(p.legendOrder, p.legendHidden, Object.keys(parts)).map(k => parts[k]()).join('');
        }
        /** 📜 un morceau d'acte posé : choisir à nouveau ses lignes (même place, même largeur) */
        async function relineTx(it) {
            if (!it || it.type !== 'txcrop' || ro() || !BT()) return;
            let act; try { act = await BT().loadAct(it.act_id); } catch (error) { toast(error.message, 'error'); return; }
            const choice = await BT().pickLines(act, {pre: (it.txl || []).map(l => l.n), mode: it.tx, showText: !!it.showText, okLabel: i18n('Appliquer')}); if (!choice || !byId(it.id)) return;
            const list = await BT().cxFromAct(act, choice); if (!list.length) return;
            const mids = list.map(c => Number(c.data.media_id)).filter(m => !media[m]); if (mids.length) Object.entries(await mediaBriefs(mids.map(m => ({kind: 'media', ref_id: m})))).forEach(([k, v]) => { media[k] = {...v, id: Number(k)}; });
            const specs = list.map(c => cxSpec(c, media)), k = it.w / (BT().sizeOf(it).w || it.w);
            const [first, ...more] = specs; Object.keys(it).forEach(key => { if (!['id', 'x', 'y', 'z', 'layer', 'group', 'locked', 'cmt', 'stamp', 'rot', 'opacity'].includes(key)) delete it[key]; });
            Object.assign(it, first, {w: Math.round(first.w * k), h: Math.round(first.h * k)});
            let y = it.y + it.h + 24, z = topZ(); more.forEach(sp => { items.push({...sp, id: uid(), x: it.x, y, w: Math.round(sp.w * k), h: Math.round(sp.h * k), z: ++z, ...(it.layer ? {layer: it.layer} : {})}); y += sp.h * k + 24; });
            sigs.delete(it.id); render(); commit();
        }
        function renderInspector() {
            const p = P(), l = selItems();
            if (!l.length) {
                inspector.innerHTML = `<h4>${esc(i18n('Tableau', {ctx: 'enquete'}))}</h4><p class="muted">${esc(i18n('{n}. Choisis un élément pour le régler.', {n: plural(items.length, 'élément')}))}</p>
                    <label>Fond du tableau</label><div class="h-bd-sws">${pal('bg').map(c => `<button type="button" class="h-sw" style="background:${c}" data-bd-bgset="${c}" title="${c}"></button>`).join('')}<input type="color" data-bd-bgset2 value="${esc(bgColor)}" title="Autre couleur"></div>
                    <p class="muted h-bd-keys">⌘Z annuler · ⌘D dupliquer · ⌘G grouper (⇧ pour dégrouper) · ⌘L verrouiller · ] [ devant / derrière · flèches pour pousser · espace pour se déplacer · ⌘ + molette pour zoomer · coller une image ou une adresse web.</p>
                    <p class="muted"><small>Couleurs, formes, polices, tailles, ordre des menus : Réglages → Tableaux.</small></p>`;
                return;
            }
            const one = l.length === 1 ? l[0] : null, t = one?.type, types = new Set(l.map(i => i.type)), any = (...ts) => ts.some(x => types.has(x));
            const numField = (k, label, min, max, step, val, unit = 'px', boxMin = min, boxMax = max) => `<label>${label}<span class="h-bd-num"><input type="range" min="${min}" max="${max}" step="${step}" value="${Math.max(min, Math.min(max, val))}" data-bd-num="${k}"><input type="number" class="h-bd-numbox" min="${boxMin}" max="${boxMax}" step="${step}" value="${+Number(val).toFixed(2)}" data-bd-num="${k}"><small>${unit}</small></span></label>`;
            const heads = (p.heads || HEADS_LIST.map(h => h[0])).filter(h => !(p.headsHidden || []).includes(h) || h === headOf(one || {}, 'start') || h === headOf(one || {}, 'end'));
            const headSel = (k, cur) => `<select data-bd-sel="${k}">${[...new Set([...heads, cur])].map(v => `<option value="${v}" ${cur === v ? 'selected' : ''}>${esc(HEADS_LIST.find(h => h[0] === v)?.[1] || v)}</option>`).join('')}</select>`;
            const swatches = (k, list) => `<div class="h-bd-sws">${list.map(c => `<button type="button" class="h-sw ${one?.[k] === c ? 'is-on' : ''}" style="background:${c === 'transparent' ? 'repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0/8px 8px' : c}" data-bd-set="${k}" data-v="${c}" title="${c}"></button>`).join('')}<input type="color" data-bd-setc="${k}" value="${/^#[0-9a-f]{6}$/i.test(one?.[k] || '') ? one[k] : '#111111'}" title="Autre couleur"></div>`;
            const grp = !one && l[0].group && l.every(i => i.group === l[0].group) && items.filter(i => i.group === l[0].group).length === l.length ? groupNames().indexOf(l[0].group) + 1 : 0;
            const cs = one && t === 'table' && cellSel?.id === one.id ? cellSel : null;
            const sMin = p.strokeMin ?? 0.5, sMax = p.strokeMax ?? 60, tMin = p.textMin ?? 6, tMax = p.textMax ?? 200;
            const textTypes = ['text', 'note', 'shape', 'table', 'tag'];
            const fontOpts = () => { const lists = p.fontLists || [], cur = one?.font || ''; const inLists = lists.some(L => L.fonts.includes(cur)); return `<option value="">Police du thème</option>${lists.map(L => `<optgroup label="${esc(L.name)}">${L.fonts.map(f => `<option value="${esc(f)}" ${cur === f ? 'selected' : ''} style="font-family:'${esc(f)}'">${esc(f)}</option>`).join('')}</optgroup>`).join('')}${cur && !inLists ? `<option value="${esc(cur)}" selected>${esc(cur)}</option>` : ''}`; };
            const merged = cs ? (one.merges || []).find(m => cs.r >= m.r && cs.r < m.r + m.rs && cs.c >= m.c && cs.c < m.c + m.cs) : null;
            const range = cs && (cs.r2 !== undefined) ? {r: Math.min(cs.r, cs.r2), c: Math.min(cs.c, cs.c2), rs: Math.abs(cs.r2 - cs.r) + 1, cs: Math.abs(cs.c2 - cs.c) + 1} : null;
            const SECTIONS = {
                fill: () => any('shape', 'note', 'tag', 'folder', 'frame') ? `<label>${i18n('Fond')}</label>${swatches('fill', t === 'note' ? pal('note') : pal('fill'))}` : '',
                stroke: () => any('shape', 'frame') ? `<label>Bord</label>${swatches('stroke', pal('stroke'))}`
                    : any('media', 'webimage') ? `<label>Contour</label>${swatches('stroke', pal('stroke'))}${numField('bw', 'Épaisseur du contour', 0, Math.min(sMax, 60), 0.5, one?.bw || 0, 'px', 0, 200)}` : '',
                color: () => any('text', 'note', 'shape', 'line', 'draw', 'tag', 'table') ? `<label>${t === 'line' || t === 'draw' ? 'Couleur' : 'Texte'}</label>${swatches('color', t === 'draw' ? pal('pen') : pal('text'))}` : '',
                sw: () => any('shape', 'line', 'draw') ? `${numField('sw', 'Épaisseur', sMin, sMax, 0.5, one?.sw ?? 2, 'px', 0, 500)}<label>Trait <select data-bd-sel="dash">${LINE_DASHES.map(([k, lb]) => `<option value="${k}" ${(one?.dash || '') === k ? 'selected' : ''}>${lb}</option>`).join('')}</select></label>` : '',
                shape: () => t === 'shape' ? `<label>${i18n('Forme')}</label><div class="h-bd-row h-bd-shrow">${quickShapes().map(sh => `<button type="button" class="h-bt ${one.shape === sh.k ? 'is-on' : ''}" data-bd-setshape="${esc(sh.k)}" title="${esc(sh.n)}">${KIT().shapeSvg ? KIT().shapeSvg(sh, 18) : esc(sh.n)}</button>`).join('')}<button type="button" class="h-bt h-bt-plus" data-bd-shapelib title="${esc(i18n('Toutes les formes'))}">${esc(i18n('Plus'))} ▾</button>${!one.mask ? `<button type="button" class="h-bt" data-bd-shapefrom title="${esc(i18n('Créer une forme à partir de celle-ci'))}">✏️</button>` : ''}</div>` : '',
                radius: () => (one && ((t === 'shape' && ['rect', 'round'].includes(one.shape)) || ['note', 'media', 'webimage', 'table', 'tag', 'folder', 'recueil', 'person', 'link', 'screen', 'weblink', 'widget'].includes(t))) ? numField('radius', 'Arrondi des coins', 0, 120, 1, one.radius ?? (t === 'shape' && one.shape === 'round' ? Math.round(Math.min(one.w, one.h) * .18) : 0), 'px', 0, 400) : '',
                text: () => any(...textTypes) ? `${numField('fs', 'Taille du texte', tMin, tMax, 1, one?.fs || 18, 'px', 2, 500)}<div class="h-bd-row">${[['bold', '<b>G</b>', 'Gras'], ['italic', '<i>I</i>', 'Italique'], ['underline', '<u>S</u>', 'Souligné'], ['strike', '<s>B</s>', 'Barré']].map(([k, h, lb]) => `<button type="button" class="h-bt ${one?.[k] ? 'is-on' : ''}" data-bd-toggle="${k}" title="${esc(i18n(lb))}">${i18n(h, {ctx: 'bouton'})}</button>`).join('')}<span class="h-bt-sep"></span>${[['left', '⇤', 'Aligner à gauche'], ['center', '↔', 'Centrer'], ['right', '⇥', 'Aligner à droite'], ['justify', '☰', 'Justifier']].map(([a, h, lb]) => `<button type="button" class="h-bt ${(one?.align || (t === 'shape' ? 'center' : 'left')) === a ? 'is-on' : ''}" data-bd-set="align" data-v="${a}" title="${esc(i18n(lb))}">${h}</button>`).join('')}</div>` : '',
                list: () => any('text', 'note', 'shape') ? `<label>Puces et numéros <select data-bd-sel="list">${[['', 'Aucune'], ['bullet', '• Puce'], ['num', '1. Nombres'], ['roman', 'I. Chiffres romains'], ['alpha', 'a. Lettres'], ['ALPHA', 'A. Lettres capitales'], ['dash', '– Tiret'], ['check', '☐ Cases à cocher']].map(([k, lb]) => `<option value="${k}" ${(one?.list || '') === k ? 'selected' : ''}>${esc(i18n(lb))}</option>`).join('')}</select></label>` : '',
                font: () => any(...textTypes) ? `${fontBtn('font', one?.font)}${(() => { const own = fontWeights(one?.font), cur = Number(one?.weight || (one?.bold ? 700 : 400)), list = own ? own.map(([w, s]) => [w, `${s} (${w})`]) : WEIGHTS; return `<label>Graisse <select data-bd-weight>${list.map(([w, l]) => `<option value="${w}" ${cur === w ? 'selected' : ''}>${esc(l)}</option>`).join('')}${list.some(x => x[0] === cur) ? '' : `<option value="${cur}" selected>${cur}</option>`}</select></label>${own ? '' : '<small class="muted">Les graisses exactes de la police : 🖥 ci-dessous (polices de l’ordinateur).</small>'}`; })()}<div class="h-bd-fontfree"><button type="button" class="h-bt" data-bd-localfonts title="Lire les graisses exactes des polices de l’ordinateur">🖥</button></div>` : '',
                heads: () => t === 'line' ? `<label>Couleur des pointes ${one.headColor ? '<button type="button" class="link-button" data-bd-headsame>même couleur que le trait</button>' : '<small class="muted">(comme le trait)</small>'}</label>${swatches('headColor', pal('text'))}<div class="h-bd-heads"><label>Pointe au début ${headSel('headStart', headOf(one, 'start'))}</label><label>Pointe à la fin ${headSel('headEnd', headOf(one, 'end'))}</label></div>${numField('hs', 'Taille des pointes', 4, 80, 1, one.hs || headSize(one), 'px', 2, 200)}` : '',
                linepath: () => t === 'line' ? `<label>Forme du trait <select data-bd-sel="path">${LINE_PATHS.map(([k, lb]) => `<option value="${k}" ${(one.path || (one.curved ? 'curve' : 'straight')) === k ? 'selected' : ''}>${lb}</option>`).join('')}</select></label><label>Légende <input data-bd-str="text" value="${esc(one.text || '')}" placeholder="frère de, a écrit à…"></label>
                    <details class="h-bd-lbopts" ${one.text ? 'open' : ''}><summary>${esc(i18n('Réglages de la légende'))}</summary>${legendParts(one)}</details>` : '',
                table: () => t === 'table' ? `<div class="h-bd-tbl"><p class="muted">${cs ? `${range && range.rs * range.cs > 1 ? i18n('Cellule <strong>{a}</strong> à <strong>{b}</strong>', {a: colName(cs.c) + (cs.r + 1), b: colName(range.c + range.cs - 1) + (range.r + range.rs)}) : i18n('Cellule <strong>{a}</strong>', {a: colName(cs.c) + (cs.r + 1)})}${String(one.cells?.[cs.r]?.[cs.c] ?? '').startsWith('=') ? ` : <code>${esc(one.cells[cs.r][cs.c])}</code>` : ''}` : esc(i18n('Clique une cellule pour la choisir'))} · ${esc(i18n('⇧ + clic : plusieurs · double-clic : écrire'))}</p>
                    <div class="h-bd-row"><button type="button" class="h-bt" data-bd-tbl="row+" title="Ajouter une ligne dessous">＋ ligne</button><button type="button" class="h-bt" data-bd-tbl="row-" title="Enlever la ligne">− ligne</button><button type="button" class="h-bt" data-bd-tbl="col+" title="Ajouter une colonne à droite">＋ ${i18n('colonne')}</button><button type="button" class="h-bt" data-bd-tbl="col-" title="Enlever la colonne">− ${i18n('colonne')}</button></div>
                    <div class="h-bd-row">${range && range.rs * range.cs > 1 ? '<button type="button" class="h-bt" data-bd-tbl="merge" title="Fusionner les cellules choisies">⊞ Fusionner</button>' : ''}${merged ? '<button type="button" class="h-bt" data-bd-tbl="unmerge" title="Séparer les cellules">⊟ Séparer</button>' : ''}<button type="button" class="h-bt" data-bd-tbl="narrower" title="Colonne plus étroite">⇤⇥ −</button><button type="button" class="h-bt" data-bd-tbl="wider" title="Colonne plus large">⇤⇥ ＋</button>${cs ? '<button type="button" class="h-bt" data-bd-tbl="clear" title="Vider la cellule">⌫ vider</button>' : ''}${ext.openSheetEditor ? '<button type="button" class="h-bt" data-bd-tbl="sheet" title="Le tableur en grand : plus de fonctions, tri, filtres, Excel… puis « ✓ Enregistrer et revenir »">🧾 Ouvrir dans le tableur</button>' : ''}<button type="button" class="h-bt" data-bd-tbl="csv" title="Télécharger en CSV (Excel, Numbers…)">⤓ Exporter en CSV</button></div>
                    <label class="ui-toggle"><input type="checkbox" data-bd-check="header" ${one.header ? 'checked' : ''}><i></i><span>première ligne en titre</span></label><label class="ui-toggle"><input type="checkbox" data-bd-check="hcol" ${one.hcol ? 'checked' : ''}><i></i><span>première colonne en titre</span></label><label class="ui-toggle"><input type="checkbox" data-bd-check="stripes" ${one.stripes ? 'checked' : ''}><i></i><span>une ligne sur deux teintée</span></label>
                    <label>Fond des titres</label>${swatches('hfill', ['#e8eef7', ...pal('fill').filter(c => c !== '#e8eef7')])}
                    ${cs ? `<label>${esc(i18n(range && range.rs * range.cs > 1 ? 'Fond de la cellule (les cellules choisies)' : 'Fond de la cellule'))}</label><div class="h-bd-sws">${pal('fill').map(c => `<button type="button" class="h-sw" style="background:${c === 'transparent' ? 'repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0/8px 8px' : c}" data-bd-cellfill="${c}"></button>`).join('')}<input type="color" data-bd-cellfill2 value="#fff3a3" title="Autre couleur"></div>` : ''}
                    <details class="h-bd-help"><summary>${esc(i18n('Formules'))}</summary><p class="muted">${i18n('Commence par <code>=</code> : <code>=B2+B3</code>, <code>=SOMME(B2:B9)</code>, <code>=MOYENNE(B2:B9)</code>, <code>=MIN(…)</code>, <code>=MAX(…)</code>, <code>=NB(…)</code>, <code>=PRODUIT(…)</code>, <code>=ARRONDI(B2;1)</code>, <code>=2026-B2</code> (âge), <code>="texte"</code>. Colle un bout de tableur (Excel, Numbers) dans une cellule : il se range dans la grille.')}</p></details></div>` : '',
                brush: () => t === 'draw' ? `<label>Pinceau <select data-bd-sel="brush">${BRUSHES.map(([k, lb, ic]) => `<option value="${k}" ${(one.brush || 'pen') === k ? 'selected' : ''}>${ic} ${esc(lb)}</option>`).join('')}</select></label>${numField('hard', 'Dureté', 0, 100, 1, one.hard ?? 100, '%')}` : '',
                title: () => [['folder', 'recueil', 'person', 'link', 'screen', 'weblink'].includes(t) ? `<label>Titre <input data-bd-str="title" value="${esc(one.title || '')}"></label>` : '',
                    ['frame', 'card', 'gaps', 'agecalc', 'checklist'].includes(t) ? `<label>${esc(i18n('Titre'))} <textarea data-bd-str="title" rows="2">${esc(one.title || '')}</textarea></label>` : '',
                    t === 'card' ? `<label>${esc(i18n('Ce qu’elle dit'))} <textarea data-bd-str="sub" rows="3">${esc(one.sub || '')}</textarea></label><p class="muted"><small>${esc(i18n('Source : {s}', {s: one.source || one.url || '—'}))}</small></p>` : '',
                    t === 'tag' ? `<label>Étiquette <input data-bd-str="text" value="${esc(one.text || '')}"></label>` : '',
                    t === 'media' && kindOfMedia(media[one.media_id]) === 'image' ? `<label>Légende <input data-bd-str="text" value="${esc(one.text || '')}"></label>` : '',
                    t === 'media' && one.media_id ? (ext.access?.altFieldHtml?.(one.media_id) || '') : '', // ♿ la description lue par les lecteurs d'écran (la même que dans la fenêtre du média)
                    t === 'weblink' ? `<label>Adresse <input data-bd-str="url" value="${esc(one.url || '')}"></label>` : ''].join(''),
                txcrop: () => t === 'txcrop' ? `<p class="muted"><small data-i18n-off>📜 ${esc(one.title || i18n('Transcription'))}</small><br><small>${esc(i18n(one.tx === 'excerpt' ? 'L’image complète + un extrait' : 'Une ligne'))} · ${esc(plural((one.txl || []).length, i18n('ligne')))}</small></p><label class="ui-toggle"><input type="checkbox" data-bd-txtext ${one.showText ? 'checked' : ''}><i></i><span>${esc(i18n('avec la transcription'))}</span></label><button type="button" class="button small secondary" data-bd-txlines>📜 ${esc(i18n('Choisir les lignes…'))}</button>` : '',
                preview: () => (t === 'link' || t === 'screen' || (t === 'media' && kindOfMedia(media[one.media_id]) === 'pdf')) ? `<label class="ui-toggle"><input type="checkbox" data-bd-check="preview" ${one.preview ? 'checked' : ''}><i></i><span>aperçu vivant dans le tableau</span></label>` : '',
                pshow: () => t === 'person' ? `<label>La fiche montre</label><div class="h-bd-checks">${PSHOW.map(([k, lb]) => `<label class="checkbox-line"><input type="checkbox" data-bd-pshow="${k}" ${(one.pshow ?? 'photo,years').split(',').includes(k) ? 'checked' : ''}> <span>${esc(lb)}</span></label>`).join('')}</div><p class="muted"><small>Lu dans la fiche à chaque ouverture du tableau : si la fiche change, la carte suit.</small></p>` : '',
                hyp: () => any('note') ? `<label>Piste d’enquête</label><div class="h-bd-row">${[['', '—', i18n('Simple note')], ...Object.entries(HYP).map(([k, v]) => [k, v[0] + ' ' + v[1], v[1]])].map(([k, h, lb]) => `<button type="button" class="h-bt ${(one?.hyp || '') === k ? 'is-on' : ''}" data-bd-hyp="${k}" title="${esc(lb)}">${esc(h)}</button>`).join('')}</div>` : '',
                tl: () => t === 'timeline' ? `<label>Titre <input data-bd-str="title" value="${esc(one.title || '')}" placeholder="Frise"></label><label>Événements <select data-bd-sel="tlMode"><option value="person" ${(one.tlMode || 'person') === 'person' ? 'selected' : ''}>de la personne</option><option value="family" ${one.tlMode === 'family' ? 'selected' : ''}>de la personne, son couple et ses enfants</option></select></label><button type="button" class="button small secondary" data-bd-pickperson>👤 Changer de personne</button>${numField('fs', 'Taille du texte', 9, 13, 1, one.fs || 12)}` : '',
                map: () => t === 'map' ? `<label>Titre <input data-bd-str="title" value="${esc(one.title || '')}" placeholder="${i18n('Carte')}"></label>
                    <label>${esc(i18n('Lieux de…'))} <select data-bd-mapkind>${[['', 'aucune fiche (seulement mes repères)'], ['person', 'une personne'], ['family', 'une personne et sa famille'], ['investigation', 'la personne d’une enquête']].map(([k, l]) => `<option value="${k}" ${String(one.mapSrc || '').split(':')[0] === k ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                    ${one.mapSrc ? `<p class="muted"><small data-bd-mapsrclabel>…</small></p>` : ''}${String(one.mapSrc || '').startsWith('investigation') ? '' : '<button type="button" class="button small secondary" data-bd-mapperson>👤 Choisir la personne</button>'}<div data-bd-mapinvbox ${String(one.mapSrc || '').startsWith('investigation') ? '' : 'hidden'}><span class="pk-lab">Enquête</span>${PKF({name: 'bd_mapinv', kind: 'investigation', value: String(one.mapSrc || '').startsWith('investigation:') ? Number(String(one.mapSrc).split(':')[1]) || null : null})}</div>
                    <label class="ui-toggle"><input type="checkbox" data-bd-check="mapPath" ${one.mapPath ? 'checked' : ''}><i></i><span>relier les lieux dans l’ordre (le parcours)</span></label>
                    ${ext.villesCarte ? `<p><button type="button" class="button small secondary" data-bd-villes>🏙 ${esc(i18n('Villes affichées…'))}</button></p>` : ''}
                    ${ext.zoneCarte ? `<p><button type="button" class="button small secondary" data-bd-zone>🌍 ${esc(i18n('Zone…'))}</button>${one.mapZone ? ` <small class="muted">${esc(one.mapZone.name || '')}</small>` : ''}</p>` : ''}
                    <label>Poser un repère</label><input type="search" placeholder="Une commune, un lieu…" data-bd-pinq><div class="h-bd-results" data-bd-pinres></div>
                    ${(one.pins || []).length ? `<ul class="h-bd-pins">${one.pins.map((pn, i) => `<li><span class="h-sw" style="background:${esc(pn.color || '#d0021b')}"></span><input data-bd-pinlabel="${i}" value="${esc(pn.label || '')}"><button type="button" class="h-bd-unlink" data-bd-pindel="${i}" title="${esc(i18n('Enlever ce repère'))}">×</button></li>`).join('')}</ul>` : ''}` : '',
                data: () => t === 'data' ? `<div class="h-bd-datacfg" data-bd-datacfg></div><div class="h-bd-row"><button type="button" class="button small" data-bd-dataapply>${esc(i18n('✓ Appliquer'))}</button><button type="button" class="button small secondary" data-bd-act="open">${esc(i18n('↗ Ouvrir la liste'))}</button></div>` : '',
                connector: () => t === 'line' ? `<label>Lien tout prêt <select data-bd-conn><option value="">—</option>${CONNECTORS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>${one.bends?.length ? `<button type="button" class="button small secondary" data-bd-unbend>${esc(i18n('Enlever : {n}', {n: plural(one.bends.length, 'coude')}))}</button>` : '<p class="muted"><small>Glisse un « ＋ » sur le trait pour le plier en plusieurs segments.</small></p>'}` : '',
                align: () => l.filter(i => i.type !== 'line').length > 1 ? `<label>Aligner</label><div class="h-bd-row">${[['left', '⇤', 'À gauche'], ['hcenter', '↔', 'Centrés (de gauche à droite)'], ['right', '⇥', 'À droite'], ['top', '⤒', 'En haut'], ['vcenter', '↕', 'Centrés (de haut en bas)'], ['bottom', '⤓', 'En bas']].map(([k, h, lb]) => `<button type="button" class="h-bt" data-bd-align="${k}" title="${esc(i18n(lb))}">${h}</button>`).join('')}</div>
                    <label>Répartir</label><div class="h-bd-row"><button type="button" class="h-bt" data-bd-align="dh" title="Même écart de gauche à droite">⇹ en largeur</button><button type="button" class="h-bt" data-bd-align="dv" title="Même écart de haut en bas">⇳ en hauteur</button><button type="button" class="h-bt" data-bd-align="sw" title="Même largeur que le premier choisi">═ même largeur</button><button type="button" class="h-bt" data-bd-align="sh" title="Même hauteur que le premier choisi">‖ même hauteur</button></div>` : '',
                layer: () => layers.length ? `<label>Calque <select data-bd-layersel><option value="">Calque principal</option>${layers.map(L => `<option value="${esc(L.id)}" ${l.every(i => (i.layer || '') === L.id) ? 'selected' : ''}>${esc(L.name)}</option>`).join('')}</select></label>` : '',
                comments: () => one ? `<button type="button" class="button small secondary" data-bd-comments>💬 ${(one.cmt || []).length ? i18n('Commentaires ({n} ouverts sur {total})', {n: one.cmt.filter(c => !c.done).length, total: one.cmt.length}) : 'Commenter'}</button>` : '',
                opacity: () => numField('opacity', 'Opacité', 5, 100, 1, Math.round((one?.opacity ?? 1) * 100), '%', 5, 100),
                actions: () => `<div class="h-bd-actions">
                    ${['folder', 'recueil', 'person', 'link', 'screen', 'weblink', 'media', 'timeline', 'card', 'txcrop'].includes(t) || (t === 'map' && one.mapSrc) ? '<button type="button" class="button small" data-bd-act="open">↗ Ouvrir</button>' : ''}
                    ${one && t === 'media' && kindOfMedia(media[one.media_id]) === 'image' && media[one.media_id]?.filename ? `${ext.retouchMedia && !boardLocked ? `<button type="button" class="button small secondary" data-bd-act="retouch" title="${esc(i18n('Ouvrir cette image dans la Retouche des photos'))}">🎚️ ${esc(i18n('Retoucher'))}</button>` : ''}${ext.sendTo ? `<button type="button" class="button small secondary" data-bd-act="sendimg" title="${esc(i18n('Envoyer cette image vers un autre outil'))}">📤 ${esc(i18n('Envoyer vers…'))}</button>` : ''}` : ''}
                    <button type="button" class="button small secondary" data-bd-act="duplicate" data-shortcut="⌘D">Dupliquer</button>
                    <button type="button" class="button small secondary" data-bd-act="lock" data-shortcut="⌘L">${esc(i18n(l.every(i => i.locked) ? '🔓 Déverrouiller' : '🔒 Verrouiller'))}</button>
                    ${l.length > 1 ? '<button type="button" class="button small secondary" data-bd-act="group" data-shortcut="⌘G">⧉ Grouper</button>' : ''}${l.some(i => i.group) ? '<button type="button" class="button small secondary" data-bd-act="ungroup" data-shortcut="⇧⌘G">Dégrouper</button>' : ''}
                    ${l.some(i => i.type === 'draw') ? '<button type="button" class="button small secondary" data-bd-act="toshape" title="Faire de ce dessin une forme à toi (réutilisable)">✏️ En faire une forme</button>' : ''}
                    <button type="button" class="button small secondary" data-bd-act="front" data-shortcut="]">Devant</button><button type="button" class="button small secondary" data-bd-act="up" title="Monter d’un cran" aria-label="Monter d’un cran">↑</button><button type="button" class="button small secondary" data-bd-act="down" title="Descendre d’un cran" aria-label="Descendre d’un cran">↓</button><button type="button" class="button small secondary" data-bd-act="back" data-shortcut="[">Derrière</button>
                    <button type="button" class="button small secondary danger" data-bd-act="delete" data-shortcut="Suppr">Supprimer</button></div>`,
            };
            const order = ordered(p.inspectorOrder, p.inspectorHidden, Object.keys(SECTIONS));
            inspector.innerHTML = `<h4>${esc(grp ? `⧉ ${i18n('Groupe {n}', {n: String(grp)})} · ${plural(l.length, 'élément')}` : one ? i18n({table: 'Tableur', shape: 'Forme', note: 'Note', text: 'Texte', draw: 'Dessin', line: headOf(one, 'end') !== 'none' || headOf(one, 'start') !== 'none' ? 'Flèche' : 'Trait', media: 'Média', webimage: 'Image du web', weblink: 'Lien web', tag: 'Étiquette', folder: 'Dossier', recueil: 'Recueil', person: 'Fiche', widget: 'Widget', timeline: 'Frise vivante', map: 'Carte', frame: 'Cadre', link: 'Écran de l’app', screen: 'Écran de l’app', card: 'Carte d’information', data: 'Données téléchargées'}[t] || 'Élément') : plural(l.length, 'élément'))}</h4>
                ${order.map(k => { const h = SECTIONS[k](); return h ? `<div class="h-bd-isec" data-isec="${k}">${h}</div>` : ''; }).join('')}`;
            if (t === 'data') mountDataCfg(one);
        }
        const setOnSel = (k, v, keep = false) => { if (ro()) return; selItems().forEach(i => { if (k === 'fill' && !['shape', 'note', 'tag', 'folder', 'frame'].includes(i.type)) return; if (k === 'stroke' && !['shape', 'media', 'webimage', 'frame'].includes(i.type)) return; if (k === 'shape' && i.type !== 'shape') return; i[k] = v; sigs.delete(i.id); }); render(keep); };
        inspector.addEventListener('click', e => {
            if (e.target.closest('[data-bd-txlines]')) { relineTx(selItems()[0]); return; }
            const s = e.target.closest('[data-bd-set]'); if (s) {
                // une pastille : seules les pastilles de ce réglage changent, le panneau n'est pas refait (sinon le carré « autre couleur » se redessine et tout bouge)
                const k = s.dataset.bdSet, v = s.dataset.v, quiet = s.classList.contains('h-sw') && k !== 'headColor';
                setOnSel(k, v, quiet); commit();
                if (quiet) { inspector.querySelectorAll(`.h-sw[data-bd-set="${CSS.escape(k)}"]`).forEach(x => x.classList.toggle('is-on', x.dataset.v === v)); if (/^#[0-9a-f]{6}$/i.test(v || '')) inspector.querySelectorAll(`[data-bd-setc="${CSS.escape(k)}"]`).forEach(x => { x.value = v; }); }
                return; }
            const tg = e.target.closest('[data-bd-toggle]'); if (tg) { const k = tg.dataset.bdToggle, v = !selItems()[0]?.[k]; if (k === 'bold') selItems().forEach(i => { delete i.weight; }); setOnSel(k, v); commit(); return; }
            const bs = e.target.closest('[data-bd-bgset]'); if (bs) { setBg(bs.dataset.bdBgset, true); const c2 = inspector.querySelector('[data-bd-bgset2]'); if (c2) c2.value = bgColor; return; } // le panneau n'est pas refait : rien ne bouge
            if (e.target.closest('[data-bd-headsame]')) { if (ro()) return; selItems().forEach(i => { delete i.headColor; sigs.delete(i.id); }); render(); commit(); return; }
            const ss = e.target.closest('[data-bd-setshape]'); if (ss) { applyShape(ss.dataset.bdSetshape); return; }
            if (e.target.closest('[data-bd-shapelib]')) { shapeLibrary(e.target.closest('[data-bd-shapelib]'), k => applyShape(k)); return; }
            if (e.target.closest('[data-bd-localfonts]')) { loadLocalFonts(); return; }
            // E5 : la liste de polices commune (recherche, récentes, polices de l'app et de l'ordinateur)
            const fr = e.target.closest('[data-bd-fontreset]'); if (fr) { setOnSel(fr.dataset.bdFontreset, ''); commit(); renderInspector(); return; }
            const fp = e.target.closest('[data-bd-fontpick]');
            if (fp && window.LCNDA_UI?.openFontPicker) { (async () => {
                const key = fp.dataset.bdFontpick, one0 = selItems()[0] || {}, sample = String(one0.text || one0.label || '').split('\n')[0].slice(0, 40).trim();
                const f = await window.LCNDA_UI.openFontPicker({value: one0[key] || '', sample: sample || 'Louise Borie'});
                if (!f) return; setOnSel(key, f); commit(); renderInspector();
            })(); return; }
            if (e.target.closest('[data-bd-shapefrom]')) { const one = selItems()[0]; if (!one) return; KIT().openComposer?.({base: one.shape, onSave: k => applyShape(k)}); return; }
            const tb = e.target.closest('[data-bd-tbl]'); if (tb) { const it = selItems()[0]; if (it?.type !== 'table') return; if (tb.dataset.bdTbl === 'csv') return tableCsv(it); if (tb.dataset.bdTbl === 'sheet') return tableSheet(it); tableOp(it, tb.dataset.bdTbl); return; }
            const cf = e.target.closest('[data-bd-cellfill]'); if (cf && cellSel && !ro()) { const it = byId(cellSel.id); if (!it) return; it.cfill = {...(it.cfill || {})}; const k = cellSel.r + ':' + cellSel.c; setCellFill(it, cf.dataset.bdCellfill); return; }
            const a = e.target.closest('[data-bd-act]'); if (a) { if (a.dataset.bdAct === 'open') return openItem(selItems()[0]);
                if (a.dataset.bdAct === 'retouch' || a.dataset.bdAct === 'sendimg') { const it = selItems()[0], m = it && media[it.media_id]; if (!m) return;
                    const mm = {id: Number(m.id || it.media_id), filename: m.filename, title: m.title || it.text || ''};
                    if (a.dataset.bdAct === 'retouch') return ext.retouchMedia?.(mm);
                    return ext.sendTo?.('image', {media: mm}, {anchor: a, title: mm.title}); }
                actions[a.dataset.bdAct]?.(); }
            inspectorMore(e);
        });
        inspector.addEventListener('input', e => {
            if (e.target.matches('[data-bd-num]')) {
                const k = e.target.dataset.bdNum, v = Number(e.target.value); if (!Number.isFinite(v) || e.target.value === '') return;
                inspector.querySelectorAll(`[data-bd-num="${k}"]`).forEach(x => { if (x !== e.target) x.value = v; });
                setOnSel(k, k === 'opacity' ? v / 100 : v, true);
            }
            if (e.target.matches('[data-bd-str]')) { setOnSel(e.target.dataset.bdStr, e.target.value, true); }
            if (e.target.matches('[data-bd-setc]')) { setOnSel(e.target.dataset.bdSetc, e.target.value, true); }
            if (e.target.matches('[data-bd-sel]')) { setOnSel(e.target.dataset.bdSel, e.target.value, true); }
            if (e.target.matches('[data-bd-bgset2]')) { setBg(e.target.value, true); }
            if (e.target.matches('[data-bd-cellfill2]') && cellSel) { const it = byId(cellSel.id); if (it) setCellFill(it, e.target.value, true); }
            inspectorInput(e);
        });
        inspector.addEventListener('change', e => { if (inspectorChange(e)) return; if (e.target.matches('[data-bd-fontfree]') && e.target.value.trim()) { setOnSel('font', e.target.value.trim()); commit(); renderInspector(); return; } if (e.target.matches('[data-bd-check]')) setOnSel(e.target.dataset.bdCheck, e.target.checked, true); if (e.target.matches('[data-bd-sel]')) setOnSel(e.target.dataset.bdSel, e.target.value, true); if (e.target.matches('input, select')) commit(); });
        // fond du tableau choisi depuis le panneau (couleur de la palette ou autre)
        function setBg(c, keep = false) {
            const sel0 = root.querySelector('[data-bd-bg]'); bg = 'custom'; bgColor = /^#[0-9a-f]{6}$/i.test(c) ? c : '#ffffff';
            stage.dataset.bg = 'custom'; stage.style.setProperty('--bgc', bgColor); sel0.value = 'custom';
            const ci = root.querySelector('[data-bd-bgcolor]'); ci.hidden = !!ext.boardFonds; ci.value = bgColor; root.querySelector('[data-bd-bgpattern]').hidden = !!ext.boardFonds;
            if (bgFond.paper) { bgFond = {...bgFond}; delete bgFond.paper; } fondSync(); // la pastille choisie est la couleur du fond (« Couleur à choisir »)
            if (!keep) renderInspector(); queueSave(true);
        }
        function setCellFill(it, c, keep = false) {
            if (ro() || !cellSel || cellSel.id !== it.id) return;
            it.cfill = {...(it.cfill || {})};
            const r0 = Math.min(cellSel.r, cellSel.r2 ?? cellSel.r), r1 = Math.max(cellSel.r, cellSel.r2 ?? cellSel.r), c0 = Math.min(cellSel.c, cellSel.c2 ?? cellSel.c), c1 = Math.max(cellSel.c, cellSel.c2 ?? cellSel.c);
            for (let r = r0; r <= r1; r++) for (let c2 = c0; c2 <= c1; c2++) { const k = r + ':' + c2; if (c === 'transparent') delete it.cfill[k]; else it.cfill[k] = c; }
            sigs.delete(it.id); render(true); if (!keep) commit(); else queueSave(true);
        }
        // ── formes : accès rapide, bibliothèque, formes à soi ──
        const quickShapes = () => { const p = P(), K = KIT(); const list = (p.quickShapes || []).map(k => K.shapeByKey?.(k)).filter(Boolean).filter(sh => !(p.shapesHidden || []).includes(sh.k)); return list.length ? list : SHAPES.map(([k, n]) => ({k, n, d: K.shapeByKey?.(k)?.d || ''})); };
        const shapeItem = k => { const sh = KIT().shapeByKey?.(k); const o = {shape: k}; if (k.startsWith('my_') && sh) { if (sh.mask) { o.mask = sh.mask; o.svgpath = undefined; } else { o.svgpath = sh.d; o.eo = !!sh.eo; o.mask = undefined; } } else if (sh?.lazy && KIT().shapeD100) { o.svgpath = KIT().shapeD100(sh); o.eo = !!sh.eo; o.mask = undefined; } /* grande bibliothèque (chargée à la demande) : le tracé est gardé dans l'élément */ else { o.svgpath = undefined; o.mask = undefined; } return o; };
        function applyShape(k) {
            if (ro()) return;
            const o = shapeItem(k);
            selItems().filter(i => i.type === 'shape').forEach(i => { Object.entries(o).forEach(([kk, v]) => { if (v === undefined) delete i[kk]; else i[kk] = v; }); sigs.delete(i.id); });
            shapeKind = k; render(); commit();
        }
        function shapeLibrary(anchor, onPick) {
            // la grande bibliothèque (heritage-board-shapelib.js : chargée à l'ouverture, défilement virtuel, recherche C1) ; sinon l'ancienne ci-dessous
            if (KIT().openShapeLibrary) { KIT().openShapeLibrary({anchor, root, current: shapeKind, onPick, onNew: () => shapeMaker(onPick), onFrom: () => KIT().openComposer?.({base: shapeKind, onSave: onPick})}); return; }
            root.querySelector('.h-bd-shapelib')?.remove();
            const K = KIT(), p = P(), cats = (K.CATS || []).filter(c => (p.shapeCats || []).includes(c[0]) && !(p.shapesHidden || []).includes('cat:' + c[0]));
            const ord = c => [...(p.shapeCats || [])].indexOf(c);
            cats.sort((a, b2) => ord(a[0]) - ord(b2[0]));
            const m = document.createElement('div'); m.className = 'h-bd-shapelib';
            const grid = (list) => list.length ? list.map(sh => `<button type="button" class="h-bd-shcell ${shapeKind === sh.k ? 'is-on' : ''}" data-shk="${esc(sh.k)}" title="${esc(sh.n)}">${K.shapeSvg(sh, 40)}</button>`).join('') : '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🧱</span><span class="empty-line-text">' + esc(i18n('Aucune forme.')) + '</span></p>';
            const visible = c => K.shapesOf(c).filter(sh => !(p.shapesHidden || []).includes(sh.k));
            let cur = 'all';
            const body = q => {
                if (q) { const n = q.toLowerCase(); const l = K.allShapes().filter(sh => !(p.shapesHidden || []).includes(sh.k) && (sh.n + ' ' + sh.tags + ' ' + (sh.fr || '')).toLowerCase().includes(n)); return `<div class="h-bd-shgrid">${grid(l)}</div>`; }
                return cats.filter(c => cur === 'all' || c[0] === cur).map(c => `<h5>${c[2]} ${esc(c[1])}</h5><div class="h-bd-shgrid">${grid(visible(c[0]))}${c[0] === 'mine' ? '<button type="button" class="h-bd-shcell h-bd-shnew" data-shnew title="Créer une forme">＋</button>' : ''}</div>`).join('');
            };
            m.innerHTML = `<div class="h-bd-shhead"><input type="search" placeholder="Rechercher une forme" data-shq><button type="button" class="button small" data-shnew>＋ Créer une forme</button><button type="button" class="button small secondary" data-shfrom title="Créer une forme à partir d’une autre (retourner, tourner, étirer, ajouter, percer)">🧩 À partir d’une forme</button></div>
                <div class="h-bd-shcats"><button type="button" class="is-on" data-shc="all">Toutes</button>${cats.map(c => `<button type="button" data-shc="${c[0]}">${c[2]} ${esc(c[1])}</button>`).join('')}</div><div class="h-bd-shbody">${body('')}</div>`;
            (anchor.closest('.h-bd-menuwrap, .h-bd-isec, .h-bt-opts') || root).appendChild(m);
            const bodyEl = m.querySelector('.h-bd-shbody');
            m.addEventListener('input', e => { if (e.target.matches('[data-shq]')) bodyEl.innerHTML = body(e.target.value.trim()); });
            m.addEventListener('click', e => {
                const c = e.target.closest('[data-shc]'); if (c) { cur = c.dataset.shc; m.querySelectorAll('[data-shc]').forEach(x => x.classList.toggle('is-on', x === c)); m.querySelector('[data-shq]').value = ''; bodyEl.innerHTML = body(''); return; }
                if (e.target.closest('[data-shnew]')) { m.remove(); shapeMaker(onPick); return; }
                if (e.target.closest('[data-shfrom]')) { m.remove(); KIT().openComposer?.({base: shapeKind, onSave: onPick}); return; }
                const sh = e.target.closest('[data-shk]'); if (sh) { m.remove(); onPick(sh.dataset.shk); }
            });
            setTimeout(() => { m.querySelector('[data-shq]').focus(); document.addEventListener('pointerdown', function off(ev) { if (!m.contains(ev.target) && !anchor.contains(ev.target)) { m.remove(); document.removeEventListener('pointerdown', off, true); } }, true); }, 0);
        }
        /** Créer sa forme : en traçant (traits et courbes), à partir d'un dessin du tableau, ou à partir d'une image */
        function shapeMaker(onDone, fromDraw = null) {
            const draws = fromDraw || selItems().filter(i => i.type === 'draw');
            let pen = null, imgMask = '', mode = draws.length ? 'draw' : 'trace';
            const drawPath = () => { const bb = bbox(draws); if (!bb) return ''; const s0 = 100 / Math.max(bb.w, bb.h, 1), ox = (100 - bb.w * s0) / 2, oy = (100 - bb.h * s0) / 2;
                return draws.map(d => { const sx = d.w / (d.vw || d.w), sy = d.h / (d.vh || d.h); const P0 = (d.points || []).map(q => [+(ox + (d.x + q[0] * sx - bb.x) * s0).toFixed(1), +(oy + (d.y + q[1] * sy - bb.y) * s0).toFixed(1)]); return P0.length > 2 ? smooth(P0) + ' Z' : ''; }).join(' '); };
            const tracePath = () => pen?.path() || '';
            const preview = () => { const d = mode === 'draw' ? drawPath() : mode === 'trace' ? tracePath() : ''; return mode === 'image' ? (imgMask ? `<span class="h-bk-shmask" style="width:200px;height:200px;-webkit-mask-image:url(${imgMask});mask-image:url(${imgMask})"></span>` : `<p class="muted">${esc(i18n('Choisis une image.'))}</p>`) : `<svg viewBox="0 0 100 100" width="200" height="200"><path d="${d}" fill="#2a7de1" fill-opacity=".8" ${mode === 'trace' ? 'fill-rule="evenodd"' : ''} stroke="#1d3557" stroke-width="1"/></svg>`; };
            ext.openDialog({eyebrow: 'TABLEAU', title: 'Créer une forme', wide: true, submitLabel: 'Créer la forme',
                body: `<div class="h-bd-maker"><div class="h-bd-makertabs">${[['trace', '✒️ Plume (tracé)'], ['draw', '✍︎ À partir de mon dessin'], ['image', '🖼 À partir d’une image']].map(([k, l]) => `<button type="button" class="${mode === k ? 'is-on' : ''}" data-mk="${k}">${esc(i18n(l))}</button>`).join('')}<button type="button" data-mkfrom>${esc(i18n('🧩 À partir d’une forme'))}</button></div>
                    <div class="h-bd-makerbody"><div class="h-bd-makerpane" data-mkpane="trace"><details class="h-bd-penhelp" open><summary>${esc(i18n('Comment tracer avec la plume'))}</summary><ul class="muted"><li>${i18n('<strong>Clic</strong> : un point d’angle (trait droit).')}</li><li>${i18n('<strong>Cliquer-glisser</strong> : un point arrondi ; tire pour régler la courbe.')}</li><li>${i18n('<strong>Clic sur le premier point</strong> (jaune) : la forme se ferme.')}</li><li>${i18n('Glisser un point pour le <strong>déplacer</strong> ; glisser une poignée (rond rouge) pour <strong>courber</strong> ; avec <kbd>⌥</kbd> / <kbd>Alt</kbd>, les deux poignées deviennent indépendantes.')}</li><li>${i18n('<kbd>⌥</kbd> / <kbd>Alt</kbd> + clic sur un point : angle ↔ arrondi ; <strong>double-clic</strong> : le supprimer.')}</li><li>${i18n('Une forme fermée, puis un nouveau tracé à l’intérieur : un <strong>trou</strong>.')}</li></ul></details>
                        <svg class="h-bd-tracer" viewBox="0 0 100 100" data-tracer></svg>
                        <div class="h-bd-row"><button type="button" class="h-bt" data-pen="close" title="Fermer le tracé en cours">◯ Fermer</button><button type="button" class="h-bt" data-pen="newPath" title="Commencer un autre tracé (un trou s’il est dans la forme)">＋ Nouveau tracé</button><button type="button" class="h-bt" data-pen="delSel" title="Supprimer le point choisi">✕ Point</button><button type="button" class="h-bt" data-pen="undo" title="Annuler le dernier point">↶ Annuler</button><button type="button" class="h-bt" data-pen="clear">Tout effacer</button></div></div>
                    <div class="h-bd-makerpane" data-mkpane="draw" hidden><p class="muted">${esc(draws.length ? i18n('{n} sur le tableau : chaque trait devient une partie remplie de la forme.', {n: plural(draws.length, 'dessin choisi', 'dessins choisis')}) : i18n('Choisis d’abord un ou plusieurs dessins à main levée sur le tableau (outil ✍︎), puis reviens ici.'))}</p></div>
                    <div class="h-bd-makerpane" data-mkpane="image" hidden><p class="muted">Une image PNG avec un fond transparent donne sa silhouette. Sinon, coche : ce qui est sombre devient la forme.</p><input type="file" accept="image/*" data-mkfile><label class="checkbox-line"><input type="checkbox" data-mkdark checked> <span>le sombre devient la forme (images sans transparence)</span></label></div>
                    <div class="h-bd-makerprev"><div data-mkprev>${preview()}</div><label>${esc(i18n('Nom de la forme'))}<input data-mkname value="${esc(i18n('Ma forme'))}" maxlength="60"></label></div></div></div>`,
                onOpen: d => {
                    const prev = () => { d.querySelector('[data-mkprev]').innerHTML = preview(); };
                    const show = () => { d.querySelectorAll('[data-mk]').forEach(x => x.classList.toggle('is-on', x.dataset.mk === mode)); d.querySelectorAll('[data-mkpane]').forEach(x => { x.hidden = x.dataset.mkpane !== mode; }); prev(); };
                    d.querySelector('.h-bd-makertabs').addEventListener('click', e => { if (e.target.closest('[data-mkfrom]')) { d.close(); KIT().openComposer?.({base: shapeKind, onSave: onDone}); return; } const k = e.target.closest('[data-mk]'); if (k) { mode = k.dataset.mk; show(); } });
                    pen = KIT().penEditor?.(d.querySelector('[data-tracer]'), () => { if (d.querySelector('[data-mkprev]')) prev(); });
                    d.querySelectorAll('[data-pen]').forEach(bt => bt.addEventListener('click', () => pen?.[bt.dataset.pen]?.()));
                    const readImg = async () => {
                        const f = d.querySelector('[data-mkfile]').files[0]; if (!f) return;
                        const url = URL.createObjectURL(f), im = await new Promise((res, rej) => { const i0 = new Image(); i0.onload = () => res(i0); i0.onerror = rej; i0.src = url; });
                        const S0 = 256, k = S0 / Math.max(im.width, im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
                        const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
                        const id0 = x.getImageData(0, 0, c.width, c.height), px = id0.data;
                        let transparent = false; for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { transparent = true; break; }
                        if (!transparent && d.querySelector('[data-mkdark]').checked) for (let i = 0; i < px.length; i += 4) { const lum = .299 * px[i] + .587 * px[i + 1] + .114 * px[i + 2]; px[i + 3] = Math.max(0, Math.min(255, (230 - lum) * 1.6)); px[i] = px[i + 1] = px[i + 2] = 0; }
                        x.putImageData(id0, 0, 0); imgMask = c.toDataURL('image/png'); prev();
                    };
                    d.querySelector('[data-mkfile]').addEventListener('change', readImg); d.querySelector('[data-mkdark]').addEventListener('change', readImg);
                    show();
                },
                onSubmit: form => {
                    const name = form.querySelector('[data-mkname]').value.trim() || 'Ma forme';
                    let dpath = mode === 'draw' ? drawPath() : mode === 'trace' ? tracePath() : '';
                    // un chemin trop long (grand dessin) : moins de décimales, puis on refuse
                    if (dpath.length > 29000) dpath = dpath.replace(/-?\d+\.\d+/g, m => String(Math.round(Number(m))));
                    if (dpath.length > 29000) { toast(i18n('Ce dessin est trop détaillé pour devenir une forme : prends un dessin plus simple (ou moins de traits).'), 'error'); return false; }
                    if (mode !== 'image' && !dpath) { toast(i18n(mode === 'draw' ? 'Choisis d’abord un dessin sur le tableau.' : 'Ferme la forme : au moins trois points, puis clic sur le premier (ou « ◯ Fermer »).'), 'error'); return false; }
                    if (mode === 'image' && !imgMask) return window.LCNDA_UI.fail('input[type=file], .mpk-field, .pk', i18n('Choisis une image.'));
                    const p = JSON.parse(JSON.stringify(P())), k = 'my_' + Date.now().toString(36);
                    p.customShapes.push({k, n: name, c: 'mine', d: dpath, eo: mode === 'trace' && (pen?.count() || 0) > 1, mask: mode === 'image' ? imgMask : ''});
                    if (!p.quickShapes.includes(k)) p.quickShapes.push(k);
                    KIT().savePrefs?.(p);
                    toast(i18n('Forme « {name} » créée : elle est dans « Mes formes ».', {name}));
                    shapeKind = k; onDone?.(k); if (tool === 'shape') setTool('shape');
                }});
        }
        let localFonts = null, fontStyles = null;
        // les graisses : celles que la police a vraiment (lues sur l'ordinateur), sinon les neuf graisses habituelles
        const WEIGHTS = [[100, 'Thin (100)'], [200, 'ExtraLight (200)'], [300, 'Light (300)'], [400, 'Regular (400)'], [500, 'Medium (500)'], [600, 'SemiBold (600)'], [700, 'Bold (700)'], [800, 'ExtraBold (800)'], [900, 'Black (900)']];
        const styleWeight = s => { const t = String(s).toLowerCase().replace(/[\s_-]/g, ''); return /hairline|thin/.test(t) ? 100 : /extralight|ultralight/.test(t) ? 200 : /light/.test(t) ? 300 : /semibold|demibold|demi/.test(t) ? 600 : /extrabold|ultrabold/.test(t) ? 800 : /black|heavy/.test(t) ? 900 : /bold/.test(t) ? 700 : /medium/.test(t) ? 500 : 400; };
        const fontWeights = fam => { const st = fam && fontStyles?.get(fam); if (!st) return null; const m = new Map(); [...st].forEach(s => { const w = styleWeight(s); if (!m.has(w) || !/italic|oblique/i.test(s)) m.set(w, s.replace(/\b(italic|oblique)\b/ig, '').trim() || s); }); return [...m.entries()].sort((x, y) => x[0] - y[0]); };
        async function loadLocalFonts() {
            if (!window.queryLocalFonts) { toast(i18n('Ce navigateur ne lit pas les polices de l’ordinateur : tape le nom de la police (ou fais des listes dans Réglages → Tableaux).'), 'error'); return; }
            try { const all = await window.queryLocalFonts(); localFonts = [...new Set(all.map(f => f.family))].sort((a, b2) => a.localeCompare(b2, 'fr')); fontStyles = new Map(); all.forEach(f => { if (!fontStyles.has(f.family)) fontStyles.set(f.family, new Set()); fontStyles.get(f.family).add(f.style); }); renderInspector(); toast(i18n('{n} de l’ordinateur lues : leurs graisses exactes sont proposées (et « Aa Toutes les polices… » les montre toutes).', {n: plural(localFonts.length, 'police')})); }
            catch (error) { toast(i18n('Lecture des polices refusée : {error}', {error: error.message}), 'error'); }
        }
        // ── importer un tableau exporté (fichier .lcnda-tableau.json) : un nouveau tableau ──
        async function importBoard(f) {
            let j; try { j = JSON.parse(await f.text()); } catch (_) { toast(i18n('Ce fichier n’est pas un tableau exporté.'), 'error'); return; }
            if (j?.format !== 'lcnda-board' || !j.data || !Array.isArray(j.data.items)) { toast(i18n('Ce fichier n’est pas un tableau exporté de l’app.'), 'error'); return; }
            // les numéros (fiches, médias, recueils, dossiers) viennent peut-être d'une autre base : on les vérifie, sinon l'élément devient une note
            status(i18n('Import : vérification des fiches et médias…'));
            const asNote = (it, txt) => ({id: it.id, type: 'note', text: txt, x: it.x, y: it.y, w: Math.max(180, it.w), h: Math.max(90, Math.min(it.h, 200)), z: it.z, fill: '#f1f1f1', fs: 16, group: it.group || ''});
            let lost = 0;
            const out = [], toUpload = [];
            for (const it of j.data.items) {
                if (!it || typeof it !== 'object') continue;
                try {
                    if (it.type === 'media') {
                        const m0 = j.media?.[it.media_id], fname = m0?.filename || '';
                        const hit = fname ? ((await api('heritage_media_search', {q: m0.title || fname})).media || []).find(m => m.filename === fname) : null;
                        if (hit) { out.push({...it, media_id: Number(hit.id)}); media[hit.id] = hit; }
                        else if (j.files?.[it.media_id]) { const n = {...it}; out.push(n); toUpload.push([n, it.media_id]); } // le fichier est dedans : ajouté à la base après
                        else { lost++; out.push(asNote(it, `🖼 ${i18n('Média absent ici : {name}', {name: m0?.title || fname || '#' + it.media_id})}`)); }
                    } else if (it.type === 'person') {
                        const name = j.people?.[it.person_id]; let ok = false;
                        if (name) { try { const d = await api('person', {id: it.person_id}); ok = A().personName(d.person) === name; } catch (_) {} }
                        if (ok) out.push(it); else { lost++; out.push(asNote(it, `👤 ${i18n('{name} (fiche absente ici)', {name: name || it.title || i18n('Fiche')})}`)); }
                    } else if (it.type === 'recueil') {
                        const hit = ((await api('recueils', {q: it.title || ''})).recueils || []).find(r => r.title === it.title);
                        if (hit) out.push({...it, recueil_id: Number(hit.id)}); else { lost++; out.push(asNote(it, `📚 ${i18n('{name} (absent ici)', {name: it.title || i18n('Recueil')})}`)); }
                    } else if (it.type === 'folder') { lost++; out.push(asNote(it, `📁 ${i18n('{name} (dossier non importé)', {name: it.title || i18n('Dossier')})}`)); }
                    else out.push(it);
                } catch (_) { out.push(it); }
            }
            try {
                // associations : gardées quand elles visent la même chose ici (même numéro et même nom, donc la même base)
                let keptLinks = []; const want = (j.data.links || []).length;
                if (want) { try { keptLinks = (await api('board_links_check', {links: JSON.stringify(j.data.links)})).links || []; } catch (_) {} }
                const r = await api('save_board', {}, {method: 'POST', body: {title: i18n('{name} (importé)', {name: j.title || i18n('Tableau importé')}), owner_type: '', data: {...j.data, items: out, links: keptLinks, locked: false}}});
                const linkMsg = !want ? '' : ' ' + (keptLinks.length === want ? i18n('Associations reprises.') : keptLinks.length ? i18n('{n} sur {total} reprises (les autres visent une autre base).', {n: plural(keptLinks.length, 'association'), total: fmt(want)}) : i18n('Les associations visent une autre base : non reprises.'));
                const nid = Number(r.result?.id || r.id);
                // les photos contenues dans le fichier : ajoutées à la base (rangées avec ce tableau), une fois chacune
                if (toUpload.length) {
                    const done = new Map(); let n = 0;
                    for (const [item, oldId] of toUpload) {
                        status(i18n('Import des photos : {n} / {total}…', {n: String(++n), total: String(toUpload.length)}));
                        if (!done.has(oldId)) {
                            let newId = 0;
                            try {
                                const url = j.files[oldId], mime = (/^data:([^;,]+)/.exec(url) || [])[1] || 'application/octet-stream', bin = atob(url.split(',')[1] || ''), u8 = new Uint8Array(bin.length);
                                for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
                                const m0 = j.media?.[oldId] || {}, fd = new FormData();
                                fd.append('collection_type', 'board'); fd.append('collection_id', nid); fd.append('collection_role', ''); fd.append('csrf', S().csrf);
                                fd.append('files[]', new File([u8], String(m0.filename || 'photo').split('/').pop(), {type: mime}));
                                const res = await fetch('upload.php', {method: 'POST', body: fd}), jj = await res.json();
                                if (res.ok && !jj.error) newId = Number((jj.media || [])[0]) || 0;
                            } catch (_) {}
                            done.set(oldId, newId);
                        }
                        const nm = done.get(oldId);
                        if (nm) item.media_id = nm; else { lost++; Object.assign(item, asNote(item, `🖼 ${i18n('Média non importé : {name}', {name: j.media?.[oldId]?.title || '#' + oldId})}`)); delete item.media_id; }
                    }
                    const nb = await api('board', {id: nid});
                    await api('save_board', {}, {method: 'POST', body: {id: nid, title: nb.title, status: nb.status, data: {...nb.data, items: out}}});
                }
                toast((lost ? i18n('Tableau importé. {n} (fiche, média, recueil ou dossier) devenus des notes.', {n: plural(lost, 'élément absent ici', 'éléments absents ici')}) : i18n('Tableau importé.')) + linkMsg);
                go(nid);
            } catch (error) { toast(error.message, 'error'); status('⚠ ' + error.message); }
        }
        /* ═════ 📊 données téléchargées, 🧺 panier, 📎 insérer : ce qui est posé garde sa source ═════ */
        if (!document.getElementById('h-bd-dp-css')) document.head.insertAdjacentHTML('beforeend', `<style id="h-bd-dp-css">
            .h-bi-dcard{align-content:start}.h-bi-dcard strong{font-size:14px;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}
            .h-bi-dcard small{overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}
            .h-bi-src,.h-bi-srcline a,.h-bi-srcline button,.h-bi-dsrc button{justify-self:start;max-width:100%;font:inherit;font-size:12px;color:#055dff;background:none;border:0;padding:2px 0;cursor:pointer;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
            .h-bi-src:hover,.h-bi-srcline a:hover,.h-bi-srcline button:hover,.h-bi-dsrc button:hover{text-decoration:underline}
            .h-bi-srcline{position:absolute;left:2px;top:100%;margin-top:2px;max-width:100%;overflow:hidden;font-size:12px;line-height:1.3}
            .h-bi-data{width:100%;height:100%;overflow:auto;box-sizing:border-box;padding:10px 12px;background:#fff;color:#111;border:1px solid #d6dbe2;border-radius:10px;box-shadow:0 2px 8px rgba(0,0,0,.1)}
            .h-bi-dsrc{margin:6px 0 0;font-size:12px}
            .h-bd-bklist{list-style:none;margin:8px 0;padding:0;max-height:260px;overflow:auto;display:grid;gap:4px}
            .h-bd-bklist label{display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border:1px solid #e2e6ec;border-radius:8px;cursor:pointer}
            .h-bd-bklist small{display:block;color:#667;overflow-wrap:anywhere}.h-bd-bklist .is-done{opacity:.72}
            .h-bd-dpgo{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
            :root[data-theme="dark"] .h-bi-data{background:#212121;color:#e8e8e8;border-color:#464b53}
            :root[data-theme="dark"] .h-bi-src,:root[data-theme="dark"] .h-bi-srcline a,:root[data-theme="dark"] .h-bi-srcline button,:root[data-theme="dark"] .h-bi-dsrc button{color:#8fb6ff}
            :root[data-theme="dark"] .h-bd-bklist label{border-color:#464b53}:root[data-theme="dark"] .h-bd-bklist small{color:#aab}</style>`);
        const boardTitle = () => root.querySelector('[data-bd-title]')?.value.trim() || b.title || i18n('Tableau', {ctx: 'enquete'});
        /** mode consultation ou tableau verrouillé : rien ne se pose */
        const noAdd = (quiet = false) => { if (kioskOn()) { if (!quiet) toast(i18n('Mode consultation : rien ne peut être ajouté au tableau.')); return true; } if (boardLocked) { if (!quiet) ro(); return true; } return false; };
        const srcsOf = it => [...(Array.isArray(it.srcs) ? it.srcs : []), ...(it.type !== 'card' && it.type !== 'weblink' && (it.source || okUrl(it.url)) ? [{label: it.source || okUrl(it.url), url: okUrl(it.url)}] : [])].filter(s => s && (s.label || s.url));
        /** « ↗ source » sous un texte, un tableur, un cadre, une carte posés avec une source */
        function srcLine(it) {
            if (!['note', 'text', 'shape', 'table', 'frame', 'map'].includes(it.type)) return '';
            const list = srcsOf(it); if (!list.length) return ''; const one = list.length === 1 ? list[0] : null;
            return `<div class="h-bi-srcline">${one && one.url ? `<a data-bd-src href="${esc(one.url)}" target="_blank" rel="noopener noreferrer" title="${esc(one.url)}">↗ <span data-i18n-off>${esc(one.label || one.url)}</span></a>` : `<button type="button" data-bd-srcs>↗ <span data-i18n-off>${esc(one ? one.label : i18n('{n} sources', {n: String(list.length)}))}</span></button>`}</div>`;
        }
        function srcMenu(it, anchor) {
            const list = it ? srcsOf(it) : []; if (!list.length) return;
            const go = s => (s.url ? window.open(s.url, '_blank', 'noopener') : it.origin && ext.connexions?.openOrigin ? ext.connexions.openOrigin({kind: it.cxkind, title: it.title, origin: it.origin}) : toast(s.label));
            if (list.length === 1 || !window.LCNDA_UI?.menuAt) return go(list[0]);
            window.LCNDA_UI.menuAt(anchor, list.map(s => ({icon: '↗', label: s.label || s.url, run: () => go(s)})), {title: i18n('Sources')});
        }
        const dataList = c => (ext.dataListsEngine?.list?.() || []).find(x => x.id === c?.src) || null;
        /** l'image et le PDF gardent la source (une carte d'info, des données) */
        const exportLabel = it => { if (it.type === 'card') return [it.title, it.sub, `↗ ${it.source || it.url || i18n('source')}`].filter(Boolean).join('\n'); const d = dataList(it.cfg);
            return [`📊 ${it.cfg?.title || (d ? i18n(d.label) : it.title || i18n('Données téléchargées'))}`, i18n('Source : {s}', {s: d?.source || (d ? i18n(d.label) : '—')})].join('\n'); };
        /** 📊 vivant : le même affichage que le widget « Données téléchargées » (lu seulement quand il est visible) ; ↗ source toujours là */
        function fillData(el, it) {
            const box = el.querySelector('[data-bd-live]'); if (!box) return;
            if (!ext.atelierData?.show) { box.innerHTML = `<p class="muted">${esc(i18n('Données indisponibles.'))}</p>`; return; }
            const cfg = {...(it.cfg || {}), showSource: true}; ext.atelierData.show(box, cfg);
            const d = dataList(cfg);
            if (!d?.source) box.insertAdjacentHTML('afterend', `<p class="h-bi-dsrc"><button type="button" data-bd-openlink>↗ ${esc(i18n('source'))} : <span data-i18n-off>${esc(d ? i18n(d.label) : cfg.src || cfg.ask || '')}</span></button></p>`);
        }
        /** ⚙️ Personnaliser dans le panneau de droite : la liste, les filtres, l'affichage (le réglage commun du widget) */
        function mountDataCfg(one) {
            const host = inspector.querySelector('[data-bd-datacfg]'); if (!host || !ext.atelierData?.chooser) return;
            ext.atelierData.chooser(host, one.cfg || {}, {display: true, buttons: false});
            const apply = () => { if (ro() || kioskOn()) return; const c = host._atd?.read?.(); const it = byId(one.id); if (!it || !c || (!c.src && !c.ask)) return; if (JSON.stringify(c) === JSON.stringify(it.cfg)) return; it.cfg = c; sigs.delete(it.id); render(true); commit(); };
            inspector.querySelector('[data-bd-dataapply]')?.addEventListener('click', apply);
            let tm = 0; host.addEventListener('change', () => { clearTimeout(tm); tm = setTimeout(apply, 450); });
        }
        /** poser une liste d'éléments en grille nette (près du centre de la vue, ou là où on a lâché), dans un ▭ cadre si on veut */
        function placeSpecs(specs, {at = null, frame = ''} = {}) {
            if (!specs.length || noAdd(true)) return null;
            const r = stage.getBoundingClientRect(), [cx, cy] = at || toWorld(r.left + r.width / 2, r.top + r.height / 2);
            const out = gridLayout(specs, cx, cy, frame);
            if (!at) { const [ox, oy] = freeSpot(bbox(out)); out.forEach(i => { i.x += ox; i.y += oy; }); }
            let z = topZ(); out.forEach(i => { i.z = ++z; if (activeLayer) i.layer = activeLayer; });
            items.push(...out); sel = new Set(out.filter(i => i.type !== 'frame').map(i => i.id)); render(); commit();
            if (!at) focusOn(out, view.k);
            return {ids: out.map(i => i.id)};
        }
        /** b) des médias posés en grille nette (au centre de la vue), chaque image à sa vraie forme ; ↶ les retire tous */
        async function placeMedias(ids) {
            if (!ids.length || noAdd()) return null;
            Object.entries(await mediaBriefs(ids.map(id => ({kind: 'media', ref_id: id})))).forEach(([k, v]) => { media[k] = {...v, id: Number(k)}; });
            const specs = ids.filter(id => media[id]).map(id => { const k = kindOfMedia(media[id]); return {type: 'media', media_id: id, w: k === 'audio' ? 300 : k === 'pdf' ? 200 : k === 'video' ? 400 : 280, h: k === 'audio' ? 92 : k === 'pdf' ? 150 : k === 'video' ? 240 : 200}; });
            await fitMediaSpecs(specs, media); if (noAdd(true)) return null;
            const r = placeSpecs(specs);
            if (r && specs.length > 1) A().undoToast?.(i18n('🖼 {n} posés sur le tableau', {n: plural(specs.length, 'média')}), {icon: '🖼', undo: () => removeIds(r.ids)});
            return r;
        }
        /** a) 📜 un acte transcrit : la fenêtre des lignes, puis ce qui a été choisi posé (une bande par ligne, ou l'image et l'extrait) */
        async function placeActLines(actId) {
            if (noAdd() || !BT()) return null;
            let act; try { act = await BT().loadAct(actId); } catch (error) { toast(error.message, 'error'); return null; }
            const choice = await BT().pickLines(act); if (!choice) return null;
            const list = await BT().cxFromAct(act, choice); if (!list.length) { toast(i18n('Rien à poser.')); return null; }
            return placeCx(list);
        }
        async function placeCx(list, o = {}) {
            list = (list || []).filter(Boolean); if (!list.length || noAdd(true)) return null;
            const m = await mediaBriefs(list); Object.entries(m).forEach(([k, v]) => { media[k] = {...v, id: Number(k)}; });
            const specs = await fitMediaSpecs(list.map(x => cxSpec(x, m)), media); if (noAdd(true)) return null;
            return placeSpecs(specs, o);
        }
        async function removeIds(ids) {
            const s0 = new Set(ids);
            if (!root.isConnected) { const cur = await api('board', {id: b.id}); await api('save_board', {}, {method: 'POST', body: {id: b.id, title: cur.title, icon: cur.icon, color: cur.color, status: cur.status, owner_type: cur.owner_type || '', owner_id: cur.owner_id || 0, part: cur.part || '', data: {...cur.data, items: (cur.data?.items || []).filter(i => !s0.has(i.id))}}}); return; }
            items = items.filter(i => !s0.has(i.id)); sel = new Set([...sel].filter(k => !s0.has(k))); render(); commit();
        }
        /** un élément du tableau → une chose pour 🧺 le panier ou 📍 Mettre dans… (avec d'où elle vient) */
        function asCx(id) {
            const pick = sel.has(id) && sel.size > 1 ? selItems() : [byId(id)].filter(Boolean), o = {kind: 'board', id: Number(b.id), label: i18n('Tableau « {t} »', {t: boardTitle()})};
            const one = it => {
                const src = srcsOf(it)[0], org = src?.url ? {...o, url: src.url, label: src.label || o.label} : o;
                switch (it.type) {
                    case 'person': return {kind: 'person', ref_id: Number(it.person_id), title: els.get(it.id)?.querySelector('.h-bi-pinfo strong')?.textContent || it.title || i18n('Fiche'), origin: o};
                    case 'media': { const m = media[it.media_id] || {}; return {kind: 'media', ref_id: Number(it.media_id), title: m.title || m.filename || i18n('Média'), data: m.filename ? {filename: m.filename} : null, origin: o}; }
                    case 'card': return {kind: it.cxkind && !['set', 'person', 'media'].includes(it.cxkind) ? it.cxkind : 'datum', ref_id: Number(it.ref_id) || 0, title: it.title || '—', value: it.sub || '', origin: it.origin || (okUrl(it.url) ? {...o, url: it.url, label: it.source || o.label} : o)};
                    case 'table': return {kind: 'set', title: it.title || i18n('Tableur'), data: {columns: it.cells?.[0] || [], rows: (it.cells || []).slice(1), source: it.source || o.label, url: okUrl(it.url)}, origin: org};
                    case 'data': { const d = dataList(it.cfg); return {kind: 'data', title: it.cfg?.title || (d ? i18n(d.label) : it.title || i18n('Données téléchargées')), value: d?.source || '', origin: {...o, ...(okUrl(d?.sourceUrl) ? {url: d.sourceUrl} : {}), open: {list: String(it.cfg?.src || '')}}}; }
                    case 'map': { const p = it.pins?.[0]; return p ? {kind: 'place', title: p.label || it.title || i18n('Lieu'), data: {lat: p.lat, lon: p.lon}, origin: org} : null; }
                    case 'weblink': return {kind: 'text', title: it.title || it.url, origin: {...o, url: okUrl(it.url)}};
                    case 'txcrop': return {kind: 'actline', ref_id: Number(it.act_id) || 0, title: it.title || i18n('Transcription'), value: BT()?.textOf(it) || '', data: {tx: it.tx, media_id: it.media_id, iw: it.iw, ih: it.ih, crop: it.crop, txl: it.txl, showText: !!it.showText}, origin: it.origin || o};
                    default: { const t = String(it.text || it.title || '').trim(); return t ? {kind: 'text', title: t.slice(0, 120), value: t.length > 120 ? t : '', origin: org} : null; }
                }
            };
            return pick.map(one).filter(x => x && String(x.title || '').trim());
        }
        /** 📎 une info insérée dans un texte du tableau : sa source gardée sur l'élément (« ↗ » dessous) ; ↶ l'enlève avec le texte */
        function citeInto(el, list) {
            const id = el.closest?.('[data-bi]')?.dataset.bi || (el.closest?.('.h-board-inspector') && sel.size === 1 ? [...sel][0] : null), it = byId(id); if (!it) return null;
            const add = list.map(cxSrc).filter(s => s.source || s.url).map(s => ({label: s.source || s.url, url: s.url})); if (!add.length) return null;
            const before = clone(it.srcs || []), td = el.matches?.('td[data-r]') ? el : null;
            it.srcs = [...before, ...add].slice(0, 20); if (editing !== it.id) { sigs.delete(it.id); render(true); commit(); }
            return async () => {
                const cur = byId(id); if (!cur) return;
                if (before.length) cur.srcs = before; else delete cur.srcs;
                if (editing !== id && !el.isConnected) { // le texte déjà enregistré : il revient comme avant l'insertion
                    if (td) { const r0 = Number(td.dataset.r), c0 = Number(td.dataset.c); if (cur.cells?.[r0]) cur.cells[r0][c0] = td.textContent; }
                    else if (el.matches?.('[data-bd-text]')) { const k = el.cloneNode(true); k.querySelectorAll('br').forEach(x => x.replaceWith('\n')); k.querySelectorAll('div, p').forEach(x => x.prepend('\n')); cur.text = k.textContent.replace(/^\n/, '').replace(/ /g, ' '); }
                }
                sigs.delete(id); render(true); commit();
            };
        }
        /** 📎 de la barre : dans le texte choisi (au bout), sinon posé au centre comme une carte avec sa source (un ensemble : un tableur) */
        function insertHere(btn) {
            if (noAdd()) return; const II = ext.insertInfo; if (!II?.open) { toast(i18n('« Insérer une info » n’est pas disponible.')); return; }
            const one = sel.size === 1 ? byId([...sel][0]) : null, atEnd = el => { try { const s = getSelection(); s.selectAllChildren(el); s.collapseToEnd(); } catch (_) {} };
            if (one && !one.locked && ['note', 'text', 'shape'].includes(one.type)) { editText(one); const el = els.get(one.id)?.querySelector('[data-bd-text]'); if (el) { atEnd(el); II.open(el); } return; }
            if (one && !one.locked && one.type === 'table' && cellSel?.id === one.id) { const {r, c} = cellSel; editCell(one, r, c); const td = els.get(one.id)?.querySelector(`td[data-r="${r}"][data-c="${c}"]`); if (td) { atEnd(td); II.open(td); } return; }
            II.open(btn, {onPick: async list => { const r = await placeCx(list); if (!r) return; A().undoToast?.(i18n('📎 Posé sur le tableau, avec sa source'), {icon: '📎', undo: () => removeIds(r.ids)}); }});
        }
        /** ＋ Ajouter → 📊 Des données téléchargées et 🧺 Mon panier */
        function addMenuData(dlg, close) {
            const dsec = dlg.querySelector('section[data-k="data"]'), host = dsec?.querySelector('[data-bd-datahost]');
            // le choix des listes (lourd) seulement quand on le demande
            dsec?.querySelector('[data-bd-datapick]')?.addEventListener('click', e => {
                e.currentTarget.hidden = true; host.hidden = false;
                if (!ext.atelierData?.chooser) { host.innerHTML = `<p class="muted">${esc(i18n('Données indisponibles.'))}</p>`; return; }
                ext.atelierData.chooser(host, {}, {pickRows: true, buttons: false});
                const mb = host.querySelector('[data-atd-modebox]'); if (mb) mb.style.display = 'none'; // les lignes se cochent ; « Poser » dit quoi
            });
            dsec?.querySelector('[data-bd-datalive]')?.addEventListener('click', () => {
                const c = host?._atd?.read?.(); if (!c || (!c.src && !c.ask)) { toast(i18n('Choisis une liste, ou pose une question.'), 'error'); return; }
                const d = dataList(c), t = placeSpecs([{type: 'data', cfg: c, title: d ? i18n(d.label) : c.ask, w: 380, h: 320}]);
                if (t) { close(); A().undoToast?.(i18n('📊 Données posées : elles restent à jour'), {icon: '📊', undo: () => removeIds(t.ids)}); }
            });
            dsec?.querySelector('[data-bd-datarows]')?.addEventListener('click', async e => {
                let ds; try { ds = (await host?._atd?.collect?.())?.ds; } catch (err) { toast(err.message, 'error'); return; }
                if (!ds || ds.mode !== 'rows' || !ds.rows?.length) { toast(i18n('Coche d’abord les lignes à poser.'), 'error'); return; }
                const d = dataList(ds.cfg), specs = ds.rows.map(r => ({type: 'card', cxkind: 'row', icon: ds.icon || '📋', title: String(r.t || '—').slice(0, 300), sub: String(r.s || '').slice(0, 600), source: String(ds.source || ds.label || '').slice(0, 300), ...(okUrl(r.u || ds.url) ? {url: okUrl(r.u || ds.url)} : {}), origin: {label: `${i18n('Listes')} · ${ds.label}`, open: {list: ds.list}}, w: 260, h: 132}));
                const t = placeSpecs(specs, {frame: dsec.querySelector('[data-bd-dataframe]')?.checked ? (d ? i18n(d.label) : ds.label) : ''});
                if (t) { close(); A().undoToast?.(i18n('🗒 {n} posées, chacune avec sa source', {n: plural(specs.length, 'ligne')}), {icon: '📊', undo: () => removeIds(t.ids)}); }
                e.currentTarget && (e.currentTarget.disabled = false);
            });
            const ksec = dlg.querySelector('section[data-k="basket"]'); if (!ksec) return;
            const CX = ext.connexions, K = CX?.kit || {}, box = ksec.querySelector('[data-bd-bkhost]');
            if (!CX?.enabled?.()) { box.innerHTML = `<p class="muted">${esc(i18n('Le panier est éteint (Réglages → 🧺 Panier et connexions).'))}</p>`; ksec.querySelectorAll('button').forEach(x => { x.disabled = true; }); return; }
            let bk = null; const picked = new Set();
            const paint = () => {
                const its = bk?.items || [];
                const selHtml = K.basketSelect ? K.basketSelect(bk, 'data-bd-bksel') : '';
                box.innerHTML = `${selHtml}${its.length ? `<label class="checkbox-line"><input type="checkbox" data-bd-bkall> <span>${esc(i18n('Tout cocher'))}</span></label><ul class="h-bd-bklist">${its.map(it => `<li class="${Number(it.done) ? 'is-done' : ''}"><label><input type="checkbox" data-bd-bki="${Number(it.id)}" ${picked.has(Number(it.id)) ? 'checked' : ''}><span aria-hidden="true">${esc(K.icon ? K.icon(it) : '•')}</span><span><b data-i18n-off>${esc(it.title)}</b>${it.value && it.kind !== 'set' ? `<small data-i18n-off>${esc(String(it.value).slice(0, 140))}</small>` : ''}${it.origin?.label ? `<small>${esc(i18n('de :'))} <span data-i18n-off>${esc(it.origin.label)}</span></small>` : ''}${Number(it.done) ? `<small>✓ ${esc(i18n('utilisé'))}</small>` : ''}</span></label></li>`).join('')}</ul>` : `<p class="muted">${esc(i18n('Ce panier est vide. Coche des choses n’importe où (« 🧺 Au panier »), ou « 📥 Prendre depuis… » ci-dessous.'))}</p>`}`;
                box.querySelectorAll('[data-bd-bksel] option[value="new"], [data-bd-bksel] option[value="newfolder"]').forEach(x => x.remove());
            };
            const load = async id => { box.innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Chargement…')) : '…'; try { bk = await api('cx_basket', {basket_id: id ?? (Number(JSON.parse(localStorage.getItem('genealogie-connexions-panier') || '0')) || 0)}); } catch (err) { box.innerHTML = `<p class="muted">${esc(err.message)}</p>`; return; } picked.clear(); paint(); };
            load();
            box.addEventListener('change', e => {
                if (e.target.matches('[data-bd-bksel]')) { try { localStorage.setItem('genealogie-connexions-panier', JSON.stringify(Number(e.target.value))); } catch (_) {} load(Number(e.target.value)); return; }
                if (e.target.matches('[data-bd-bkall]')) { (bk?.items || []).forEach(it => { if (e.target.checked) picked.add(Number(it.id)); else picked.delete(Number(it.id)); }); box.querySelectorAll('[data-bd-bki]').forEach(x => { x.checked = e.target.checked; }); return; }
                const c = e.target.closest('[data-bd-bki]'); if (c) { if (c.checked) picked.add(Number(c.dataset.bdBki)); else picked.delete(Number(c.dataset.bdBki)); }
            });
            ksec.querySelector('[data-bd-bkput]')?.addEventListener('click', async e => {
                const list = (bk?.items || []).filter(it => picked.has(Number(it.id))); if (!list.length) { toast(i18n('Coche d’abord ce que tu poses.'), 'error'); return; }
                const put = e.currentTarget; put.disabled = true;
                const r = await placeCx(list.map(x => K.cleanIt ? K.cleanIt(x) : x)); if (!r) { put.disabled = false; return; }
                close();
                // 🧺 comme ailleurs : ce qui a servi est marqué « ✓ utilisé » (il reste dans le panier) ; ↶ défait les deux
                const cxw = body => api('cx_write', {}, {method: 'POST', body}).then(x => x?.result ?? x);
                const todo = list.filter(x => !Number(x.done)).map(x => Number(x.id)); let before = [];
                try { if (todo.length) before = (await cxw({op: 'pn_status', ids: todo, status: 'utilise'})).before || []; } catch (_) {}
                CX.refresh?.();
                A().undoToast?.(i18n('🧺 {n} posés sur le tableau, marqués « utilisé »', {n: plural(r.ids.length, 'élément')}), {icon: '🧺', undo: async () => { await removeIds(r.ids); if (before.length) await cxw({op: 'pn_status_set', rows: before}); CX.refresh?.(); }});
            });
            ksec.querySelector('[data-bd-bktake]')?.addEventListener('click', () => { const t = (ext.dropTargets || []).find(x => x.id === 'board'); close(); CX.openTake?.({dest: t}); });
        }
        // 🧺 glissé du panier sur la toile : posé là où on lâche
        let cxDrop = null;
        window.LCNDA_PERF.tantQue(root, document, 'drop', function onCxDrop(e) { // le voile « Lâche ici » couvre la toile : on lit la place du pointeur
            if (![...(e.dataTransfer?.types || [])].includes('application/x-lcnda-cx')) return;
            const r = stage.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) cxDrop = {at: toWorld(e.clientX, e.clientY), t: Date.now()};
        }, true);
        Object.assign(ext.boardsInternals.current, {id: Number(b.id), title: boardTitle, isOpen: () => root.isConnected, locked: () => boardLocked || kioskOn(), placeCx, removeIds, asCx, toolsFor, startFil, cite: citeInto, focus: ids => focusOn(ids.map(byId).filter(Boolean), 1),
            takeDrop: () => { const d = cxDrop; cxDrop = null; return d && Date.now() - d.t < 3000 ? d.at : null; }, placeMedias, placeActLines, thumbnail}); // thumbnail : l'image exportée (pour les essais)
        // 🪄 v4a (heritage-boards-v4a.js) : relier les fiches posées, ranger, vue Kanban, votes, liens vers le tableau ou un élément
        Object.assign(ext.boardsInternals.current, {v4a: {get items() { return items; }, render, commit, ro, kiosk: kioskOn, isLocked: () => boardLocked, sel: () => [...sel], setSel: ids => { sel = new Set(ids); }, byId, topZ, uid, personData, focusOn, freeSpot, toWorld, root, stage, layer: () => activeLayer, hidden: id0 => hiddenIds.has(id0)}});
        ext.boardsV4a?.opened?.(ext.boardsInternals.current);
        // ＋ plus-a (heritage-boards-plus-a.js) : gestes au doigt, stylet, barre de téléphone, exports en plus, filtres, minuteur réglable, rejeu, focus, mise en page
        Object.assign(ext.boardsInternals.current, {plusA: {view, applyView, zoomAt, fitAll, cancelDrag, get drag() { return drag; }, setItems: l => { items = l; }, undo: () => restore(hpos - 1), thumbnail, bbox, framed, els, media, steps: () => steps, hiddenIds: () => hiddenIds,
            baseState: () => history[hpos], timerStart: m => tmStart(m), timerShow: () => { if (tmBtn) tmShow(); }, timerOn: () => !!tm, saveNow, tool: () => tool, setTool, title: boardTitle, place}});
        ext.boardsPlusA?.opened?.(ext.boardsInternals.current);
        // 🧵 plus-b (heritage-boards-plus-b.js) : fil qui calcule, points communs, modèles, notes du présentateur, verser dans l'enquête, fiche qui a changé
        Object.assign(ext.boardsInternals.current, {plusB: {board: b, steps: () => steps, queueSave, glideTo, makeFil, thumbnail, bbox, hiddenIds: () => hiddenIds, saveNow, title: boardTitle, els, place}});
        ext.boardsPlusB?.opened?.(ext.boardsInternals.current);
        // ── « Ajouter » : tout ce qu'on peut poser ──
        function addMenu() {
            if (noAdd()) return;
            const sc = ext.appScreen;
            const own = Object.entries(ext.customWidgetDefs?.() || {});
            ext.openDialog({eyebrow: 'TABLEAU', title: 'Ajouter au tableau', wide: true, submitLabel: 'Fermer',
                body: `<div class="h-bd-add">
                    <section data-k="files"><h4>📎 Des fichiers</h4><p class="muted">Images, GIF, sons, vidéos, PDF (ou glisse-les sur le tableau, ou colle une image).</p><input type="file" multiple accept="image/*,audio/*,video/*,application/pdf,.aif,.aiff" data-bd-files></section>
                    <section data-k="media"><h4>🖼 Un média de l’app</h4>${window.LCNDA_PICKER?.openMediaPicker ? `<p class="muted">${esc(i18n('Une ou plusieurs images (coche-les), des sons, des vidéos : posés en grille, chaque image entière.'))}</p><button type="button" class="button small" data-bd-medias>🖼 ${esc(i18n('Choisir des médias…'))}</button>` : PKF({name: 'bd_media', kind: 'media'})}</section>
                    <section data-k="txact"><h4>📜 ${esc(i18n('Des lignes d’un acte transcrit'))}</h4><p class="muted">${esc(i18n('Une ligne découpée dans l’image (avec ou sans son texte), ou l’image entière avec les lignes choisies surlignées et leur texte à côté.'))}</p><div data-bd-txbox><input type="search" data-btx-q placeholder="${esc(i18n('Titre, date ou lieu de l’acte'))}" aria-label="${esc(i18n('Chercher un acte'))}"><div class="h-bd-results h-btx-res" data-btx-res>${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Chargement…')) : ''}</div></div></section>
                    <section data-k="web"><h4>🌐 D’ailleurs</h4><label>Adresse d’une image ou d’un site<input data-bd-url placeholder="https://…"></label><button type="button" class="button small" data-bd-addurl>Poser</button></section>
                    <section data-k="person"><h4>👤 Une fiche</h4>${PKF({name: 'bd_person', kind: 'person'})}<button type="button" class="button small" data-bd-addperson>Poser la fiche</button></section>
                    <section data-k="data"><h4>📊 Des données téléchargées</h4><p class="muted">${esc(i18n('Une liste téléchargée (séismes, gares, Tour de France…) : vivante (elle reste à jour, avec son ⚙️ à droite), ou seulement les lignes cochées, chacune en carte avec sa source.'))}</p><button type="button" class="button small secondary" data-bd-datapick>📋 ${esc(i18n('Choisir la liste…'))}</button><div data-bd-datahost hidden></div>
                        <div class="h-bd-dpgo"><button type="button" class="button small" data-bd-datalive>📊 ${esc(i18n('Poser vivant'))}</button><button type="button" class="button small secondary" data-bd-datarows>🗒 ${esc(i18n('Poser les lignes cochées'))}</button><label class="checkbox-line"><input type="checkbox" data-bd-dataframe checked> <span>${esc(i18n('dans un cadre au nom de la liste'))}</span></label></div></section>
                    <section data-k="basket"><h4>🧺 Mon panier</h4><p class="muted">${esc(i18n('Ce que tu as mis de côté : coche, puis « Poser ». Chaque chose garde sa source et devient « ✓ utilisé ».'))}</p><div data-bd-bkhost></div>
                        <div class="h-bd-dpgo"><button type="button" class="button small" data-bd-bkput>🧺 ${esc(i18n('Poser sur le tableau'))}</button><button type="button" class="button small secondary" data-bd-bktake>📥 ${esc(i18n('Prendre depuis…'))}</button></div></section>
                    <section data-k="screen"><h4>📺 Un écran de l’app</h4><p class="muted">Une liste, un diagramme, une statistique, la carte, un village, une de tes listes…</p>${sc ? sc.select('list:villages', 'data-bd-screen') : ''}<label class="checkbox-line"><input type="checkbox" data-bd-screenprev checked> <span>avec l’aperçu vivant</span></label><button type="button" class="button small" data-bd-addscreen>Poser l’écran</button></section>
                    <section data-k="widget"><h4>✨ Un de mes widgets</h4>${own.length ? `<select data-bd-widgetsel>${own.map(([k, d]) => `<option value="${esc(k)}">${esc((d.icon || '🧱') + ' ' + (d.name || 'Mon widget'))}</option>`).join('')}</select><button type="button" class="button small" data-bd-addwidget>Poser le widget</button>` : '<p class="muted">Crée d’abord un widget (Réglages → Éditeur de widgets).</p>'}</section>
                    <section data-k="recueil"><h4>📚 Un recueil</h4><input type="search" placeholder="Titre du recueil" data-bd-rsearch><div class="h-bd-results" data-bd-rres></div></section>
                    <section data-k="tag"><h4>🏷 Une étiquette</h4>${PKF({name: 'bd_label', kind: 'label'})}<input placeholder="ou un mot à toi" data-bd-tsearch><button type="button" class="button small" data-bd-addtag>Poser ce mot</button></section>
                    <section data-k="table"><h4>▦ Un tableur</h4><p class="muted">Une grille à remplir, avec des formules (=SOMME…) ; on peut y coller un bout d’Excel ou de Numbers.</p><button type="button" class="button small" data-bd-addtable>Poser un tableur</button></section>
                    <section data-k="folder"><h4>📁 Un dossier</h4><p class="muted">Un tableau dans le tableau : double-clic pour y entrer.</p><input data-bd-foldername placeholder="Nom du dossier"><button type="button" class="button small" data-bd-addfolder>Créer le dossier</button></section>
                    <section data-k="tree"><h4>🌳 Un arbre automatique</h4><p class="muted">Une personne, et ses parents, grands-parents ou enfants posés en fiches reliées par des flèches.</p>${PKF({name: 'bd_tree', kind: 'person'})}
                        <div class="h-bd-row"><label>Montrer <select data-bd-treemode><option value="up">ses ancêtres</option><option value="down">ses descendants</option><option value="near">sa famille proche</option></select></label><label>Générations <input type="number" min="1" max="6" value="3" data-bd-treegens class="h-bd-numbox"></label></div>
                        <label class="checkbox-line"><input type="checkbox" data-bd-treespouse checked> <span>avec les conjoints</span></label><label class="checkbox-line"><input type="checkbox" data-bd-treearrow checked> <span>flèches (sinon des traits)</span></label><button type="button" class="button small" data-bd-addtree>Poser l’arbre</button></section>
                    <section data-k="timeline"><h4>🗓 Une frise vivante</h4><p class="muted">Les événements d’une personne (ou de sa famille) placés tout seuls sur une ligne du temps ; elle suit la fiche.</p>${PKF({name: 'bd_tl', kind: 'person'})}<label>Événements <select data-bd-tlmode><option value="person">de la personne</option><option value="family">de la personne, son couple et ses enfants</option></select></label><button type="button" class="button small" data-bd-addtl>Poser la frise</button></section>
                    <section data-k="map"><h4>🗺 Une carte</h4><p class="muted">Les lieux d’une personne, de sa famille ou d’une enquête ; tu peux y poser tes repères.</p>${PKF({name: 'bd_map', kind: 'person', placeholder: 'Nom de la personne (facultatif)'})}<label>Lieux de <select data-bd-mapmode><option value="person">la personne</option><option value="family">la personne et sa famille</option><option value="">personne : seulement mes repères</option></select></label><button type="button" class="button small" data-bd-addmap>Poser la carte</button></section>
                    <section data-k="frame"><h4>▭ Un cadre</h4><p class="muted">Une zone nommée (« Branche paternelle », « Sources à voir ») : ce qui est dedans bouge avec elle ; on peut la replier.</p><input data-bd-framename placeholder="Nom du cadre"><button type="button" class="button small" data-bd-addframe>Poser le cadre</button></section>
                    <section data-k="fil"><h4>🧵 Un fil rouge</h4><p class="muted">Relie deux éléments avec un mot (« même témoin », « même parrain »…) : choisis-les tous les deux avant, ou clique ensuite sur l’un puis l’autre.</p><button type="button" class="button small" data-bd-addfil>Tendre le fil</button></section>
                    <section data-k="gaps"><h4>🔎 Ce qui manque</h4><p class="muted">Pour les fiches posées sur le tableau : les dates et lieux de naissance, mariage et décès qui manquent encore.</p><button type="button" class="button small" data-bd-addgaps>Poser la liste</button></section>
                    <section data-k="agecalc"><h4>🧮 Une calculette d’âge</h4><p class="muted">« 42 ans en 1793 » → né vers 1751 ; ou l’inverse.</p><button type="button" class="button small" data-bd-addagecalc>Poser la calculette</button></section>
                    <section data-k="checklist"><h4>☐ Une liste à cocher</h4><p class="muted">Ce qui reste à faire, coché directement sur le tableau.</p><button type="button" class="button small" data-bd-addchecklist>Poser la liste</button></section>
                    <section data-k="columns"><h4>📋 Colonnes À chercher / En cours / Trouvé</h4><p class="muted">Lâche une carte dans une colonne : elle s’y range ; le chiffre en haut compte ce qu’il y a. Les noms se changent sur place.</p><button type="button" class="button small" data-bd-addcols>Poser les colonnes</button></section>
                    <section data-k="compare"><h4>🔍 Deux actes côte à côte</h4><p class="muted">Choisis d’abord deux images du tableau : la molette les grossit ensemble, au même endroit.</p><button type="button" class="button small" data-bd-addcmp>Les mettre côte à côte</button></section>
                    <section data-k="memo"${typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia ? ' hidden' : ''}><h4>🎙 Un mémo vocal</h4><p class="muted">Enregistre ta voix ici : le son est rangé avec le tableau et posé dessus.</p><button type="button" class="button small" data-bd-addmemo>🎙 Enregistrer</button></section>
                    <section data-k="import"><h4>⤒ Importer un tableau</h4><p class="muted">Un fichier « .lcnda-tableau.json » (⤓ Exporter → Fichier léger ou complet) : il devient un nouveau tableau.</p><input type="file" accept=".json,application/json" data-bd-import></section>
                </div>`,
                onOpen: dlg => {
                    const close = () => dlg.close();
                    // dans l'ordre choisi (Réglages → Tableaux → Menus et options)
                    { const p = P(), box = dlg.querySelector('.h-bd-add'), secs = [...box.querySelectorAll(':scope > section[data-k]')]; ordered(p.addOrder, [], secs.map(x => x.dataset.k)).forEach(k => box.appendChild(secs.find(x => x.dataset.k === k))); secs.forEach(x => { x.hidden = (p.addHidden || []).includes(x.dataset.k); }); }
                    dlg.querySelector('[data-bd-import]').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; close(); importBoard(f); });
                    dlg.querySelector('[data-bd-files]').addEventListener('change', e => { uploadAndPlace(e.target.files); close(); });
                    const live = (input, box, fn, pick) => { let t = 0; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => { const q = input.value.trim(); if (q.length < 1) { box.innerHTML = ''; return; } const rows = await fn(q).catch(() => []); box.innerHTML = rows.slice(0, 12).map((r, i) => `<button type="button" data-i="${i}">${r.html}</button>`).join('') || `<small class="empty-line"><span class="empty-line-ico" aria-hidden="true">🔍</span><span class="empty-line-text">${esc(i18n('Rien trouvé.'))}</span></small>`; box.querySelectorAll('[data-i]').forEach(bt => bt.addEventListener('click', () => { pick(rows[Number(bt.dataset.i)]); close(); })); }, 250); }); };
                    // b) 🖼 plusieurs médias d'un coup (la fenêtre unique des médias, cases à cocher) : en grille, chaque image entière
                    dlg.querySelector('[data-bd-medias]')?.addEventListener('click', async () => {
                        const list = await window.LCNDA_PICKER.openMediaPicker({multiple: true, types: ['image', 'video', 'audio', 'document'], eyebrow: 'TABLEAU', title: i18n('Des médias de l’app'), okLabel: i18n('Poser sur le tableau')});
                        if (!Array.isArray(list) || !list.length) return;
                        close(); await placeMedias(list.map(x => Number(x.id)).filter(Boolean));
                    });
                    // a) 📜 des lignes d'un acte transcrit
                    const txBox = dlg.querySelector('[data-bd-txbox]');
                    if (txBox && BT()) BT().chooseAct(txBox, async id => { close(); await placeActLines(id); });
                    // média et étiquette : le menu de choix unique ; la chose est posée dès qu'elle est choisie
                    dlg.addEventListener('picker-change', async e => {
                        const it = e.detail.item; if (!it?.id) return;
                        if (e.detail.name === 'bd_media') {
                            let m = null; try { m = (await api('media_brief', {ids: String(it.id)})).media?.[it.id]; } catch (_) {}
                            m = {...(m || {title: it.title}), id: Number(it.id)}; media[it.id] = m; const k = kindOfMedia(m);
                            place({type: 'media', media_id: Number(it.id), w: k === 'audio' ? 300 : 280, h: k === 'audio' ? 92 : 200}); close();
                        } else if (e.detail.name === 'bd_label') { place({type: 'tag', text: it.title, label_id: Number(it.id), fill: it.color || '#0066cc', color: '#ffffff', w: 160, h: 38}); close(); }
                    });
                    live(dlg.querySelector('[data-bd-rsearch]'), dlg.querySelector('[data-bd-rres]'), async q => ((await api('recueils', {q})).recueils || []).map(r => ({r, html: `${esc((r.icon || '📚') + ' ' + r.title)}`})), r => place({type: 'recueil', recueil_id: Number(r.r.id), title: r.r.title, w: 220, h: 130}));
                    dlg.querySelector('[data-bd-addtag]').addEventListener('click', () => { const v = dlg.querySelector('[data-bd-tsearch]').value.trim(); if (!v) return; place({type: 'tag', text: v, fill: '#0066cc', color: '#ffffff', w: Math.max(90, v.length * 10 + 50), h: 38}); close(); });
                    dlg.querySelector('[data-bd-addurl]').addEventListener('click', () => { const v = dlg.querySelector('[data-bd-url]').value.trim(); if (!/^https?:\/\//.test(v)) { toast(i18n('Une adresse qui commence par https://'), 'error'); return; } addUrl(v); close(); });
                    dlg.querySelector('[data-bd-addtable]').addEventListener('click', () => { const t = place(newTable()); sel = new Set([t.id]); cellSel = {id: t.id, r: 0, c: 0}; render(); close(); });
                    dlg.querySelector('[data-bd-addperson]').addEventListener('click', () => { const id0 = Number(dlg.querySelector('[name=bd_person]')?.value) || 0; if (!id0) return window.LCNDA_UI.fail(dlg.querySelector('[name=bd_person]'), i18n('Choisis la personne.')); place({type: 'person', person_id: id0, w: 230, h: 90}); close(); });
                    dlg.querySelector('[data-bd-addscreen]')?.addEventListener('click', () => { const target = dlg.querySelector('[data-bd-screen]').value; if (!sc?.valid(target)) { toast(i18n('Choisis un écran (pour une fiche ou une commune, passe par « Une fiche » ou l’Éditeur de widgets).'), 'error'); return; } const prev = dlg.querySelector('[data-bd-screenprev]').checked; place({type: 'link', target, title: sc.label(target), preview: prev, w: prev ? 640 : 240, h: prev ? 440 : 110}); close(); });
                    dlg.querySelector('[data-bd-addwidget]')?.addEventListener('click', () => { const target = dlg.querySelector('[data-bd-widgetsel]').value; place({type: 'widget', target, w: 420, h: 320}); close(); });
                    addMenuMore(dlg, close);
                    addMenuData(dlg, close);
                    dlg.querySelector('[data-bd-addfolder]').addEventListener('click', async () => {
                        const name = dlg.querySelector('[data-bd-foldername]').value.trim() || 'Dossier';
                        try { const r = await api('save_board', {}, {method: 'POST', body: {title: name, parent_id: b.id, icon: '📁'}}); place({type: 'folder', board_id: Number(r.result?.id || r.id), title: name, w: 200, h: 140, fill: '#f5c542'}); close(); } catch (error) { toast(error.message, 'error'); }
                    });
                },
                onSubmit: () => true,
            });
        }
        // ── en-tête ──
        root.querySelector('[data-bd-title]').addEventListener('input', () => queueSave(true));
        const showLock = () => { const bt = root.querySelector('[data-bd-lockall]'); bt.textContent = boardLocked ? '🔒' : '🔓'; bt.classList.toggle('is-on', boardLocked); bt.title = i18n(boardLocked ? 'Tableau verrouillé : clic pour le déverrouiller' : 'Verrouiller tout le tableau'); root.classList.toggle('is-locked', boardLocked); status(boardLocked ? '🔒 Verrouillé' : 'Enregistré ✓'); if (boardLocked) setTool('select'); };
        root.querySelector('[data-bd-lockall]').addEventListener('click', () => { boardLocked = !boardLocked; showLock(); save(); toast(i18n(boardLocked ? 'Tableau verrouillé : on peut le regarder et ouvrir ce qu’il contient, rien ne bouge.' : 'Tableau déverrouillé.')); });
        // ── associé à… (une fiche, une enquête, une partie d'enquête, une battue, un projet, un recueil, un autre tableau) ──
        const LINK_KINDS = Object.fromEntries(Object.entries({person: ['👤', 'Une personne'], investigation: ['🔎', 'Une enquête'], battue: ['🔦', 'Une battue'], atelier_project: ['🛠', 'Un projet de l’Atelier'], recueil: ['📚', 'Un recueil'], place: ['📍', 'Un lieu (sa commune)'], media: ['🖼', 'Un média (photo, acte, son…)'], label: ['🏷', 'Une étiquette'], family: ['💑', 'Une famille (un couple)'], event: ['📅', 'Un événement'], pet: ['🐾', 'Un animal'], board: ['🧩', 'Un autre tableau']}).map(([k, [i, l]]) => [k, [i, i18n(l)]]));
        // ces sortes se choisissent avec le menu de choix unique ; familles et événements gardent leur recherche
        const PICK_KINDS = ['person', 'investigation', 'battue', 'place', 'media', 'label'];
        const SEARCH_KINDS = {family: async q => (await api('board_family_search', {q})).families || [],
            event: async q => ((await api('list', {type: 'events', q})).rows || []).slice(0, 15).map(e => ({id: e.id, title: [e.type, e.date_text || e.year, e.person && '— ' + e.person, e.place && '(' + e.place + ')'].filter(Boolean).join(' ')}))};
        function renderLinks() {
            root.querySelector('[data-bd-links]').innerHTML = links.map((l, i) => `<span class="h-bd-link"><button type="button" class="link-button" data-bd-linkgo="${i}" title="${esc(i18n('Ouvrir'))}">${LINK_KINDS[l.kind]?.[0] || '🔗'} <span data-i18n-off>${esc(l.label || '#' + l.id)}${l.part ? ` · ${esc(l.part)}` : ''}</span></button><button type="button" class="h-bd-unlink" data-bd-unlink="${i}" title="${esc(i18n('Ne plus associer'))}" aria-label="${esc(i18n('Ne plus associer'))}">×</button></span>`).join('')
                + `<button type="button" class="link-button h-bd-linkadd" data-bd-linkadd title="Relier ce tableau à une personne, une enquête (ou une de ses parties), une battue…">🔗 Relier…</button>`;
        }
        renderLinks();
        root.querySelector('[data-bd-links]').addEventListener('click', e => {
            const go0 = e.target.closest('[data-bd-linkgo]'); if (go0) return openLink(links[Number(go0.dataset.bdLinkgo)]);
            const un = e.target.closest('[data-bd-unlink]'); if (un) { if (ro()) return; links.splice(Number(un.dataset.bdUnlink), 1); renderLinks(); save(); return; }
            if (e.target.closest('[data-bd-linkadd]') && !ro()) linkDialog();
        });
        async function openLink(l) {
            if (!l) return; if (dirty) await save();
            const st = S();
            if (l.kind === 'person') { st.currentPersonId = Number(l.id); return A().setModule('personnes'); }
            if (l.kind === 'investigation') { Object.assign(st, {enquetesTab: 'enquetes', currentBattueId: 0, currentInvestigationId: Number(l.id)}); return A().setModule('enquetes'); }
            if (l.kind === 'battue') { Object.assign(st, {enquetesTab: 'battue', currentInvestigationId: 0, currentBattueId: Number(l.id)}); return A().setModule('enquetes'); }
            if (l.kind === 'atelier_project') { st.atelier = {...(st.atelier || {}), project: Number(l.id), sel: []}; Object.assign(st, {enquetesTab: 'atelier', currentInvestigationId: 0, currentBattueId: 0}); return A().setModule('enquetes'); }
            if (l.kind === 'recueil') return ext.openRecueil?.(l.id);
            if (l.kind === 'board') return go(l.id);
            if (l.kind === 'place') { let key = l.key || ''; try { key = (await api('board_place_key', {id: l.id})).key || key; } catch (_) {} st.listType = 'villages'; st.hVillage = key; return A().setModule('listes'); }
            if (l.kind === 'label') { st.listType = 'labels'; return A().setModule('listes'); }
            if (l.kind === 'pet') return ext.openPet ? ext.openPet(Number(l.id)) : null;
            if (l.kind === 'family' || l.kind === 'event') { try { const pid = (await api('board_link_person', {kind: l.kind, id: l.id})).person_id; if (pid) { st.currentPersonId = Number(pid); return A().setModule('personnes'); } } catch (_) {} toast('Introuvable.', 'error'); return; }
            if (l.kind === 'media') { try { const m = (await api('media_brief', {ids: String(l.id)})).media?.[l.id]; if (m) A().openLightbox?.([{...m, id: Number(l.id)}], 0, true); else toast('Média introuvable.', 'error'); } catch (error) { toast(error.message, 'error'); } }
        }
        async function linkDialog() {
            const [ate, rec, brd, pts] = await Promise.all([api('research_lists', {kind: 'atelier'}), api('recueils', {q: ''}), api('boards', {owner_type: 'all'}), api('pets', {})].map(p => p.catch(() => ({}))));
            const opts = {atelier_project: ate.rows || [], recueil: (rec.recueils || []).map(r => ({id: r.id, title: (r.icon || '📚') + ' ' + r.title})), board: (brd.boards || []).filter(r => Number(r.id) !== Number(b.id)), pet: (pts.pets || []).map(x => ({id: x.id, title: x.title + (x.breed ? ' (' + x.breed + ')' : '')}))};
            let found = null;
            ext.openDialog({eyebrow: 'TABLEAU', title: 'Relier ce tableau', submitLabel: 'Relier',
                body: `<div class="form-grid"><label class="span-2">À quoi <select name="kind">${Object.entries(LINK_KINDS).map(([k, [i, lb]]) => `<option value="${k}">${i} ${lb}</option>`).join('')}</select></label>
                    <div class="span-2" data-bd-lpick></div>
                    <label class="span-2" data-bd-lother hidden>Laquelle <select name="target"></select></label>
                    <div class="span-2" data-bd-lsearch hidden><input type="search" placeholder="Chercher…" data-bd-lq><div class="h-bd-results" data-bd-lres></div><small class="muted" data-bd-lpicked></small></div>
                    <label class="span-2">Partie <small class="muted">(facultatif : piste 1, les témoins, la branche paternelle…)</small><input name="part" maxlength="120"></label>
                    <p class="muted span-2">${esc(i18n('Le tableau garde son rangement ({where}) ; il apparaît en plus là où tu l’associes (sur la fiche de la personne, dans l’enquête…).', {where: b.owner_type ? i18n(OWNERS[b.owner_type]) : i18n('libre', {ctx: 'rangement'})}))}</p></div>`,
                onOpen: d => {
                    const k = d.querySelector('[name=kind]'), s = d.querySelector('[name=target]');
                    let t0 = 0; const q = d.querySelector('[data-bd-lq]'), res = d.querySelector('[data-bd-lres]');
                    q.addEventListener('input', () => { clearTimeout(t0); t0 = setTimeout(async () => { const fn = SEARCH_KINDS[k.value]; if (!fn || q.value.trim().length < 2) { res.innerHTML = ''; return; } const rows = await fn(q.value.trim()).catch(() => []); res.innerHTML = rows.slice(0, 12).map((r, i) => `<button type="button" data-i="${i}">${esc(r.title)}</button>`).join('') || `<small class="empty-line"><span class="empty-line-ico" aria-hidden="true">🔍</span><span class="empty-line-text">${esc(i18n('Rien trouvé.'))}</span></small>`; res.querySelectorAll('[data-i]').forEach(bt => bt.addEventListener('click', () => { found = rows[Number(bt.dataset.i)]; d.querySelector('[data-bd-lpicked]').textContent = '✓ ' + found.title; res.innerHTML = ''; })); }, 250); });
                    // menu de choix unique : on garde la chose choisie (id, nom, et pour un lieu sa clé de commune)
                    d.addEventListener('picker-change', e => { if (e.detail.name !== 'bd_lpick') return; const it = e.detail.item; found = it?.id ? {id: it.id, title: it.kind === 'place' && it.county ? `${it.name || it.title} (${it.county})` : it.title, ...(it.kind === 'place' ? {key: 'n:' + String(it.name || it.title || '').toLowerCase().trim() + '|' + String(it.county || '').toLowerCase().trim()} : {})} : null; });
                    const fill = () => { const isP = PICK_KINDS.includes(k.value), isS = !!SEARCH_KINDS[k.value]; found = null; d.querySelector('[data-bd-lpicked]').textContent = ''; d.querySelector('[data-bd-lsearch]').hidden = !isS; const lp = d.querySelector('[data-bd-lpick]'); lp.hidden = !isP; lp.innerHTML = isP ? PKF({name: 'bd_lpick', kind: k.value}) : ''; d.querySelector('[data-bd-lother]').hidden = isP || isS; if (!isP && !isS) s.innerHTML = (opts[k.value] || []).map(r => `<option value="${r.id}">${esc(r.title || '#' + r.id)}</option>`).join('') || `<option value="">${esc(i18n('(aucun pour l’instant)'))}</option>`; };
                    k.addEventListener('change', fill); fill();
                },
                onSubmit: async form => {
                    const kind = form.elements.kind.value, part = form.elements.part.value.trim();
                    let id0 = 0, label = '';
                    if (kind === 'person') { id0 = Number(form.elements.bd_lpick?.value) || 0; if (id0) label = (await personBrief(id0)).name; }
                    else if (PICK_KINDS.includes(kind) || SEARCH_KINDS[kind]) { id0 = Number(found?.id) || 0; label = found?.title || ''; }
                    else { id0 = Number(form.elements.target.value) || 0; label = (opts[kind] || []).find(r => Number(r.id) === id0)?.title || ''; }
                    if (!id0) return window.LCNDA_UI.fail(form.elements.target, i18n('Choisis à quoi associer le tableau.'));
                    if (links.some(l => l.kind === kind && Number(l.id) === id0 && (l.part || '') === part)) { toast(i18n('Déjà associé.')); return; }
                    links.push({kind, id: id0, label, part, ...(found?.key ? {key: found.key} : {})}); renderLinks(); await save(); toast(i18n('Tableau associé.'));
                }});
        }
        // ── instantanés : figer l'état, y revenir, en faire un nouveau tableau ──
        /** L3 — les instantanés dans la fenêtre commune « 🕘 Versions » (app-versions.js) : aperçu en image, trait à glisser pour comparer */
        async function snapsDialog() {
            save.lastThumb = 0; try { await save(); } catch (_) {}
            const U = window.LCNDA_UI; if (!U?.openVersions) return toast('La fenêtre des versions n’est pas chargée.', 'error');
            const isAuto = l => /^(⏱|Avant le retour à)/.test(String(l || ''));
            const reopen = () => { dirty = false; go(b.id); };
            U.openVersions({title: root.querySelector('[data-bd-title]')?.value.trim() || b.title || 'Tableau', tool: 'Tableaux', kind: 'board',
                list: async () => ((await api('board_snapshots', {board_id: b.id})).snapshots || []).map(x => ({id: x.id, label: String(x.label || '').replace(/^⏱\uFE0F?\s*/u, '') || i18n('Instantané', {ctx: 'copie'}), created_at: x.created_at, auto: isAuto(x.label), info: plural(x.item_count, 'élément'), thumb: x.thumb})),
                now: {hint: i18n('le tableau à l’écran')},
                preview: async v => { const t = v ? v.thumb : (await api('board', {id: b.id}).catch(() => ({}))).thumb; return t ? {src: t, kind: 'image'} : {text: ''}; },
                restore: async v => { if (ro()) throw new Error('Tableau verrouillé : 🔒 en haut pour le déverrouiller.'); clearTimeout(saveT); await api('restore_board_snapshot', {}, {method: 'POST', body: {id: v.id}});
                    const back = ((await api('board_snapshots', {board_id: b.id})).snapshots || []).find(x => x.label === `Avant le retour à « ${v.label} »` || x.label === `Avant le retour à « ⏱ ${v.label} »`);
                    reopen(); return back ? {undo: async () => { await api('restore_board_snapshot', {}, {method: 'POST', body: {id: back.id}}); reopen(); }} : {}; },
                rename: (v, label) => api('rename_board_snapshot', {}, {method: 'POST', body: {id: v.id, label}}),
                copy: async v => { copyDialog(v.id, v.label); },
                exportOne: async v => { if (!v.thumb) return toast(i18n('Pas d’image pour cet instantané.')); download(v.thumb, `${fileBase()} — ${v.label.replace(/[\\/:*?"<>|]+/g, '-')}.png`); },
                remove: async v => ({undo: async () => {}, commit: () => api('delete_board_snapshot', {}, {method: 'POST', body: {id: v.id}})}),
                saveNow: async () => { const label = await A().askText({title: i18n('📸 Prendre un instantané'), message: i18n('Un nom (facultatif) :'), placeholder: i18n('avant la visite aux archives'), okLabel: i18n('Enregistrer')}); if (label === null) return;
                    save.lastThumb = 0; await save(); await api('save_board_snapshot', {}, {method: 'POST', body: {board_id: b.id, label: String(label).trim()}}); toast(i18n('Instantané pris.'), 'success'); }});
        }
        const snapRows = list => list.length ? list.map(s0 => `<article class="h-bd-snap">${s0.thumb ? `<img src="${esc(s0.thumb)}" alt="">` : '<span class="h-bd-snapblank">🧩</span>'}<div><strong data-i18n-off>${esc(s0.label)}</strong><small class="muted">${window.LCNDA_UI?.when?.(s0.created_at) || ''} · ${esc(plural(s0.item_count, 'élément'))}</small>
            <span class="h-bd-snapacts"><button type="button" class="button small secondary" data-bd-snap="restore" data-id="${s0.id}">${esc(i18n('↺ Revenir à cet état'))}</button><button type="button" class="button small secondary" data-bd-snap="copy" data-id="${s0.id}">${esc(i18n('⧉ En faire un tableau'))}</button><button type="button" class="button small secondary danger" data-bd-snap="delete" data-id="${s0.id}" aria-label="${esc(i18n('Supprimer'))}">🗑</button></span></div></article>`).join('') : A().emptyState({icon: '📸', text: i18n('Aucun instantané pour l’instant')});
        const snapList = list => { const auto = list.filter(x => String(x.label || '').startsWith('⏱')), mine = list.filter(x => !String(x.label || '').startsWith('⏱'));
            return snapRows(mine) + (auto.length ? `<details class="h-bd-autosnaps"><summary>⏱ ${esc(i18n('Versions automatiques ({n})', {n: String(auto.length)}))} <small class="muted">${esc(i18n('une par jour de travail au plus, les 30 dernières gardées'))}</small></summary>${snapRows(auto)}</details>` : ''); };
        function copyDialog(snapshotId = 0, snapLabel = '') {
            const title0 = root.querySelector('[data-bd-title]').value.trim() || 'Tableau';
            ext.openDialog({eyebrow: 'TABLEAU', title: i18n(snapshotId ? 'Nouveau tableau depuis un instantané' : 'Nouveau tableau à partir de celui-ci'), submitLabel: i18n('Créer le tableau'),
                body: `<div class="form-grid"><label class="span-2">${esc(i18n('Nom du nouveau tableau'))}<input name="title" value="${esc(snapshotId ? `${title0} — ${snapLabel}` : i18n('{name} (copie)', {name: title0}))}" maxlength="160" required></label>
                    <label class="checkbox-line span-2"><input type="checkbox" name="keep" checked> <span>${esc(i18n('même rangement ({where}) et mêmes associations', {where: b.owner_type ? i18n('{owner} : {name}', {owner: i18n(OWNERS[b.owner_type]), name: b.owner_label || ''}) : i18n('libre', {ctx: 'rangement'})}))}</span></label>
                    <p class="muted span-2">${esc(i18n(snapshotId ? 'Le contenu de l’instantané est recopié dans un tableau à part ; l’original ne change pas. Les dossiers posés dedans restent ceux de l’original.' : 'Tout le contenu actuel est recopié dans un tableau à part ; l’original ne change pas. Les dossiers posés dedans restent ceux de l’original.'))}</p></div>`,
                onSubmit: async form => {
                    if (dirty) await save();
                    try { const r = await api('copy_board', {}, {method: 'POST', body: {id: b.id, snapshot_id: snapshotId || 0, title: form.elements.title.value.trim(), keep_owner: form.elements.keep.checked}}); const nid = Number(r.result?.id || r.id);
                        toast(i18n('Nouveau tableau créé.')); go(nid); } catch (error) { toast(error.message, 'error'); }
                }});
        }
        root.querySelector('[data-bd-snaps]').addEventListener('click', snapsDialog);
        root.querySelector('[data-bd-copy]').addEventListener('click', () => copyDialog());
        root.querySelector('[data-bd-state]').addEventListener('change', () => { save(); toast(i18n('État du tableau changé.')); });
        root.querySelector('[data-bd-delete]').addEventListener('click', () => deleteBoard(b.id, root.querySelector('[data-bd-title]').value, async () => { dirty = false; go(b.parent_id || 0); }));
        root.querySelector('[data-bd-bg]').addEventListener('change', e => { bg = e.target.value; stage.dataset.bg = bg; root.querySelector('[data-bd-bgcolor]').hidden = root.querySelector('[data-bd-bgpattern]').hidden = bg !== 'custom' || !!ext.boardFonds; fondSync(); queueSave(true); });
        // 🧩 la grille des fonds (heritage-boards-fonds.js) : fondSet pose un état (aperçu, ou gardé avec save)
        function fondSync() { stage.dataset.bg = bg; stage.dataset.pattern = bgPattern; stage.style.setProperty('--bgc', bgColor); const s0 = root.querySelector('[data-bd-bg]'); if (s0) s0.value = bg; applyView();
            const sw = root.querySelector('[data-bd-fondsw]'), nm = root.querySelector('[data-bd-fondname]'); if (sw && ext.boardFonds) sw.setAttribute('style', ext.boardFonds.swatch(fondState())); if (nm && ext.boardFonds) nm.textContent = ext.boardFonds.labelOf(fondState()); }
        const fondSet = (st, save) => { bg = st.bg; bgColor = st.bgColor || bgColor; bgPattern = st.bgPattern ?? bgPattern; bgFond = JSON.parse(JSON.stringify(st.fond || {})); fondSync(); if (save) queueSave(true); };
        async function fondUpload(file) {
            const fd = new FormData(); fd.append('collection_type', 'board'); fd.append('collection_id', b.id); fd.append('collection_role', ''); fd.append('csrf', S().csrf); fd.append('files[]', file);
            try { const r = await fetch('upload.php', {method: 'POST', body: fd}), j = await r.json(); if (!r.ok || j.error) throw new Error(j.error || i18n('Import impossible')); const id = (j.media || [])[0]; if (!id) return null;
                const m = ((await api('media_brief', {ids: String(id)})).media || {})[id]; return m?.filename ? {id: Number(id), filename: m.filename} : null; }
            catch (error) { toast(error.message, 'error'); return null; }
        }
        root.querySelector('[data-bd-fond]')?.addEventListener('click', e => ext.boardFonds?.open({root, stage, anchor: e.currentTarget, get: fondState, set: fondSet, canEdit: () => !kioskOn() && !boardLocked, upload: fondUpload, boardId: b.id}));
        ext.boardFonds?.opened?.(fondState(), applyView);
        root.querySelector('[data-bd-bgcolor]').addEventListener('input', e => { bgColor = e.target.value; stage.style.setProperty('--bgc', bgColor); queueSave(true); });
        root.querySelector('[data-bd-bgpattern]').addEventListener('change', e => { bgPattern = e.target.value; stage.dataset.pattern = bgPattern; queueSave(true); });
        // ── exporter : images, PDF, impression, fichier du tableau ──
        const fileBase = () => (root.querySelector('[data-bd-title]').value.trim() || 'tableau').replace(/[\\/:*?"<>|]+/g, '-');
        const download = (href, name) => { const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
        function popMenu(anchor, rows, onPick) {
            root.querySelector('.h-bd-pop')?.remove();
            const m = document.createElement('div'); m.className = 'h-bd-pop'; m.setAttribute('role', 'menu');
            m.innerHTML = rows.map(r => r === '-' ? '<hr>' : `<button type="button" role="menuitem" data-k="${r[0]}" ${r[2] ? 'disabled' : ''}>${r[1]}</button>`).join('');
            (anchor.closest('.h-bd-menuwrap') || anchor.parentElement).appendChild(m);
            m.addEventListener('click', ev => { const bt = ev.target.closest('[data-k]'); if (!bt) return; m.remove(); onPick(bt.dataset.k); });
            // au clavier : ↑ ↓ d'une ligne à l'autre, Échap ferme (et rend la main au bouton)
            m.addEventListener('keydown', ev => { const bs = [...m.querySelectorAll('button:not([disabled])')], k = bs.indexOf(document.activeElement);
                if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); ev.stopPropagation(); bs[(k + (ev.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]?.focus(); }
                if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); m.remove(); anchor.focus?.(); } });
            m.querySelector('button:not([disabled])')?.focus({preventScroll: true});
            setTimeout(() => document.addEventListener('pointerdown', function off(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('pointerdown', off, true); } }, true), 0);
        }
        // le fichier du tableau : léger (sans les photos) ou complet (photos, sons, PDF dedans)
        async function exportFile(withFiles, filename = '') {
            const used = [...new Set(items.filter(i => i.type === 'media' && media[i.media_id]).map(i => Number(i.media_id)))];
            const people = {}; for (const it of items.filter(i => i.type === 'person')) people[it.person_id] = (await personBrief(it.person_id)).name;
            const data = {format: 'lcnda-board', version: 3, title: root.querySelector('[data-bd-title]').value.trim(), exported_at: new Date().toISOString(), data: {items, view, bg, bgColor, bgPattern, ...(Object.keys(bgFond).length ? {bgFond} : {}), links, layers, steps, snap: snapOn}, people,
                media: Object.fromEntries(Object.entries(media).map(([id0, m]) => [id0, {title: m.title, filename: m.filename, media_type: m.media_type}]))};
            if (withFiles && used.length) {
                data.files = {}; let n = 0, failed = 0;
                for (const mid of used) {
                    status(`Photos : ${++n} / ${used.length}…`);
                    try { const r = await fetch(mediaUrl(media[mid])); if (!r.ok) throw new Error(); const blob = await r.blob();
                        data.files[mid] = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); }); }
                    catch (_) { failed++; }
                }
                status(dirty ? 'Modifié…' : 'Enregistré ✓');
                if (failed) toast(i18n(failed > 1 ? '{n} n’ont pas pu être mis dedans (introuvables sur le disque).' : '{n} n’a pas pu être mis dedans (introuvable sur le disque).', {n: plural(failed, 'fichier')}), 'error');
            }
            const blob = new Blob([JSON.stringify(data)], {type: 'application/json'});
            download(URL.createObjectURL(blob), filename || fileBase() + (withFiles && used.length ? ' ' + i18n('(avec photos)') : '') + '.lcnda-tableau.json');
            toast(i18n('Fichier du tableau enregistré ({size}) : « ＋ Ajouter → Importer un tableau » le rouvre.', {size: blob.size > 1048576 ? i18n('{n} Mo', {n: fmt(Math.round(blob.size / 104857.6) / 10)}) : i18n('{n} ko', {n: fmt(Math.max(1, Math.round(blob.size / 1024)))})}));
        }
        // l'image du tableau (ou de la sélection) ; la qualité (ppp) règle l'échelle, réduite pour un grand tableau
        // (un navigateur ne fait pas d'image de plus de ~16 millions de points)
        async function boardImage(mime, quality, onlySel, noBg = false) {
            const bb0 = bbox(onlySel && sel.size ? selItems() : items) || {w: 800, h: 600};
            const lim = Math.max(0.1, Math.min(Math.sqrt(16e6 / Math.max(1, (bb0.w + 80) * (bb0.h + 80))), 16000 / (bb0.w + 80), 16000 / (bb0.h + 80)));
            const scale = Math.min(lim, Math.max(0.25, (Number(quality) || 150) / 150));
            status(i18n('Préparation…'));
            try { const url = await thumbnail(0, 0, scale, mime, onlySel, noBg); if (!url || url.length < 40) throw new Error(i18n('image impossible (une image d’un autre site l’empêche, ou le tableau est trop grand)')); return url; }
            finally { status(dirty ? 'Modifié…' : 'Enregistré ✓'); }
        }
        const loadImg = url => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
        // « Ranger aussi une copie dans les médias » : l'image entre dans les médias (la fenêtre de choix d'image la retrouve)
        async function copyToMedia(url, name) {
            if (!A().importMediaFile) return;
            try { const blob = await (await fetch(url)).blob(); await A().importMediaFile(new File([blob], name.replace(/\.pdf$/i, '.jpg'), {type: blob.type}), ['image']); toast(i18n('Une copie de l’image est rangée dans les médias.')); }
            catch (error) { toast(i18n('Copie dans les médias impossible : {error}', {error: error.message}), 'error'); }
        }
        function printImage(url, img) {
            if (window.LCNDA_UI?.openPrintDialog) { window.LCNDA_UI.openPrintDialog({title: fileBase(), key: 'tableau', photos: false, margin: 10, orientation: img.width > img.height ? 'landscape' : 'portrait', html: `<!doctype html><title>${esc(fileBase())}</title><style>html,body{margin:0}img{max-width:100%;max-height:96vh;display:block;margin:auto}</style><img src="${url}" alt="">`}); return; } // L1 : la fenêtre « Imprimer » commune ; sinon, le secours ci-dessous
            const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(fr);
            fr.contentDocument.write(`<!doctype html><title>${esc(fileBase())}</title><style>@page{size:${img.width > img.height ? 'landscape' : 'portrait'};margin:10mm}html,body{margin:0}img{max-width:100%;max-height:100vh;display:block;margin:auto}</style><img src="${url}">`); fr.contentDocument.close();
            setTimeout(() => { fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 60000); }, 300);
        }
        // E3 : tous les exports passent par la fenêtre d'export commune
        function openExport(onlySel = false) {
            const UI = window.LCNDA_UI; if (!UI?.openExportDialog) return;
            const used = new Set(items.filter(i => i.type === 'media' && media[i.media_id]).map(i => Number(i.media_id))).size;
            const img = (mime, ext0) => async o => { const url = await boardImage(mime, o.quality, onlySel, !!o.checks?.nobg); download(url, o.filename); if (o.saveCopy) await copyToMedia(url, o.filename); };
            const formats = [
                ...(onlySel ? [] : [{id: 'pdf', run: async o => { const url = await boardImage('image/jpeg', o.quality, false, !!o.checks?.nobg), im = await loadImg(url); if (!im) throw new Error('image impossible'); download(URL.createObjectURL(jpegPdf(url, im.width, im.height, fileBase())), o.filename); if (o.saveCopy) await copyToMedia(url, o.filename); }}]),
                {id: 'png', run: img('image/png')},
                {id: 'jpg', run: img('image/jpeg')},
                ...(onlySel ? [] : [
                    {id: 'print', quality: false, run: async o => { const url = await boardImage('image/jpeg', 150, false, !!o?.checks?.nobg), im = await loadImg(url); if (!im) throw new Error('image impossible'); printImage(url, im); }},
                    {id: 'file', label: i18n('💾 Fichier léger'), hint: i18n('sans les photos : petit, pour garder une copie'), ext: 'lcnda-tableau.json', run: o => exportFile(false, o.filename)},
                    {id: 'file2', label: i18n('💾 Fichier complet'), hint: used ? i18n('avec {n} : pour une autre base', {n: A().plural(used, 'photo')}) : i18n('pareil : pas de photo de l’app'), ext: 'lcnda-tableau.json', quality: false, run: o => exportFile(true, o.filename)}]),
            ];
            const plusA = ext.boardsPlusA?.exportExtras?.(ext.boardsInternals.current, onlySel) || {}; // 🛡 le bandeau des vivants et fiches confidentielles (heritage-boards-plus-a.js)
            UI.openExportDialog({title: fileBase() + (onlySel ? ' ' + i18n('(sélection)') : ''), defaultName: fileBase() + (onlySel ? ' ' + i18n('(sélection)') : ''), quality: 300, saveCopy: !!A().importMediaFile, fields: plusA.fields, checks: [...(plusA.checks || []), ...(ext.boardFonds?.exportChecks?.() || [])], onPick: plusA.onPick, // 🧩 « Sans le fond »
                info: onlySel ? A().plural(sel.size, 'élément choisi', 'éléments choisis') : A().plural(items.length, 'élément'),
                preview: () => thumbnail(360, 240, 0, 'image/png', onlySel), formats: [...formats, ...(plusA.formats || [])],
                // + WebP (et PDF de la sélection), 📤 le tableau en image vers un outil de l'app (Mise en page, Présentation, Montage…) : la fenêtre d'export commune (app-fiche-exports.js)
                content: {kind: 'image', title: fileBase(), image: async (mime, o) => (await fetch(await boardImage(mime, Number(o?.quality) || 150, onlySel))).blob()}});
        }
        // 📤 le tableau entier en image (PNG) → le menu commun « Envoyer vers… » (rangée d'abord dans les médias)
        async function sendBoardImage(anchor) {
            try { const url = await boardImage('image/png', 150, false), blob = await (await fetch(url)).blob();
                return await ext.sendTo('image', {blob}, {anchor, title: fileBase()}); }
            catch (e) { toast(e.message || String(e), 'error'); return null; }
        }
        // ⤓ Exporter ▾ : un seul menu (tout le tableau, la sélection, en faire un modèle)
        async function exportMenu(btn) {
            popMenu(btn, [['all', i18n('⤓ Exporter le tableau… (PDF, image, impression, fichier)')], ['sel', i18n('⤓ Exporter la sélection en image…'), !sel.size], ...(ext.sendTo ? ['-', ['send', i18n('📤 Envoyer le tableau en image vers…')]] : []), ...(ext.boardsPlusA?.exportMenuRows?.() || []), ...(ext.boardsPlusB?.exportMenuRows?.() || []), '-', ['tpl', i18n('⭐ En faire un modèle (pour les nouveaux tableaux)')]], k => {
                if (ext.boardsPlusA?.exportMenuPick?.(k, btn)) return; // 📐 Améliorer dans l'atelier de mise en page (heritage-boards-plus-a.js)
                if (ext.boardsPlusB?.exportMenuPick?.(k, btn)) return; // 🎞 une diapo par étape vers la Présentation (heritage-boards-plus-b.js)
                if (k === 'tpl') return saveTemplate();
                if (k === 'send') return sendBoardImage(btn);
                openExport(k === 'sel');
            });
        }
        // le menu du zoom (comme Freeform) : ajuster à la sélection, adapter le contenu à la fenêtre…
        root.querySelector('[data-bd-zoomout]').addEventListener('click', e => popMenu(e.currentTarget, [['sel', i18n('Ajuster à la sélection'), !sel.size], ['fit', i18n('Adapter le contenu à la fenêtre')], '-', ['50', '50 %'], ['100', '100 %'], ['200', '200 %']], k => {
            if (k === 'fit') { fitAll(); queueSave(false); return; }
            if (k === 'sel') { fitTo(selItems()); queueSave(false); return; }
            zoomAt(Number(k) / 100);
        }));
        root.querySelector('[data-bd-undo]').addEventListener('click', () => restore(hpos - 1));
        root.querySelector('[data-bd-redo]').addEventListener('click', () => restore(hpos + 1));
        root.querySelector('[data-bd-full]').addEventListener('click', () => { root.classList.toggle('is-full'); setTimeout(applyView, 50); });
        root.querySelector('[data-bd-prefs]')?.addEventListener('click', () => { const st = A().state; st.maintenanceTab = 'board_prefs'; try { sessionStorage.setItem('lcnda-bp-tab', 'menus'); } catch (_) {} A().setModule('maintenance'); });
        root.querySelector('[data-bd-export]').addEventListener('click', e => exportMenu(e.currentTarget));
        root.querySelector('[data-bd-save]').addEventListener('click', () => saveNow());
        root.querySelector('[data-bd-close]').addEventListener('click', async () => { if (dirty) await save(); go(0); });
        root.querySelectorAll('[data-bd-open]').forEach(x => x.addEventListener('click', async () => { if (dirty) await save(); go(Number(x.dataset.bdOpen)); }));
        root.querySelector('[data-bd-place]').addEventListener('click', () => placeDialog(ownerData, async () => { await save(); go(b.id); }));
        // quitter : on enregistre ; on enlève les écoutes du document
        const obs = new MutationObserver(() => { if (!root.isConnected) { obs.disconnect(); window.removeEventListener('keydown', onKey, true); document.removeEventListener('keyup', onKeyUp); document.removeEventListener('paste', onPaste); document.removeEventListener('copy', onCopy); window.removeEventListener('beforeunload', onUnload); if (dirty) save(); } });
        obs.observe(document.getElementById('workspace') || document.body, {childList: true});
        const onUnload = () => { if (dirty) save(); };
        window.addEventListener('beforeunload', onUnload);
        /* ═════ Arbre, frise, carte, cadres, calques, guides, recherche, mini-carte, présentation, commentaires, liens tout prêts, collage, modèles, mémo vocal ═════ */
        const guides = document.createElement('div'); guides.className = 'h-board-guides'; world.appendChild(guides);
        const pickPerson = (title, cb) => ext.openDialog({eyebrow: 'TABLEAU', title, submitLabel: 'Choisir', body: `<div class="form-grid"><div class="span-2">${PKF({name: 'bd_pp', kind: 'person'})}</div></div>`,
            onSubmit: form => { const id0 = Number(form.elements.bd_pp?.value) || 0; if (!id0) return window.LCNDA_UI.fail(form.elements.bd_pp, 'Choisis la personne.'); cb(id0); }});
        // centrer la vue sur des éléments, sans trop zoomer
        function focusOn(list, maxK = 1.2) {
            const bb = bbox(list); if (!bb) return; const r = stage.getBoundingClientRect();
            view.k = Math.max(0.1, Math.min(maxK, (r.width - 120) / Math.max(bb.w, 1), (r.height - 120) / Math.max(bb.h, 1)));
            view.x = r.width / 2 - (bb.x + bb.w / 2) * view.k; view.y = r.height / 2 - (bb.y + bb.h / 2) * view.k;
            world.classList.add('is-gliding'); applyView(); setTimeout(() => world.classList.remove('is-gliding'), 450); queueSave(false);
            list.forEach(i => { const el = els.get(i.id); if (el) { el.classList.remove('is-flash'); void el.offsetWidth; el.classList.add('is-flash'); } });
        }
        // où poser un ensemble (arbre, collage) : au milieu de la vue, ou à droite de tout s'il couvrirait quelque chose ; renvoie le décalage
        function freeSpot(bb) {
            const r = stage.getBoundingClientRect(), [cx, cy] = toWorld(r.left + r.width / 2, r.top + r.height / 2);
            let ox = cx - bb.x - bb.w / 2, oy = cy - bb.y - bb.h / 2;
            const vis = items.filter(i => !hiddenIds.has(i.id) && i.type !== 'line');
            if (vis.some(o => o.x < bb.x + ox + bb.w + 20 && o.x + o.w + 20 > bb.x + ox && o.y < bb.y + oy + bb.h + 20 && o.y + o.h + 20 > bb.y + oy)) { const all0 = bbox(vis); ox = all0.x + all0.w + 160 - bb.x; oy = all0.y - bb.y; }
            return [ox, oy];
        }
        // ── cadres : ce qu'ils contiennent bouge avec eux ; repliés, ils le cachent ──
        function moveStart(list) {
            const ids = new Set(list.map(i => i.id));
            list.filter(i => i.type === 'frame' || i.type === 'columns').forEach(f => framed(f).forEach(i => { if (!i.locked && !lockedIds.has(i.id)) ids.add(i.id); }));
            return [...ids].map(byId).filter(Boolean).map(i => ({id: i.id, x: i.x, y: i.y, pts: i.type === 'line' ? clone(i.points) : null}));
        }
        function toggleFrame(f) {
            if (ro()) return;
            if (f.collapsed) { f.h = f.fh || f.h; delete f.fh; f.collapsed = false; } else { f.fh = f.h; f.h = 44; f.collapsed = true; }
            sigs.delete(f.id); render(); commit();
        }
        // ── grille aimantée et guides : on s'aligne sur les bords et les milieux des autres éléments ──
        function snapMove(d, dx, dy) {
            if (!d.bb0) {
                const moving = new Set(d.start.map(s0 => s0.id)), boxes = d.start.map(s0 => ({...byId(s0.id), x: s0.x, y: s0.y})), solid = boxes.filter(i => i.type !== 'line');
                d.bb0 = bbox(solid.length ? solid : boxes); d.others = items.filter(i => !moving.has(i.id) && i.type !== 'line' && !hiddenIds.has(i.id));
            }
            const tol = 7 / view.k, bb = d.bb0, nx = bb.x + dx, ny = bb.y + dy;
            let bx = null, by = null;
            for (const o of d.others) {
                [o.x, o.x + o.w / 2, o.x + o.w].forEach(ox => [nx, nx + bb.w / 2, nx + bb.w].forEach(v => { const dd = ox - v; if (Math.abs(dd) < tol && (!bx || Math.abs(dd) < Math.abs(bx.d))) bx = {d: dd, at: ox, o}; }));
                [o.y, o.y + o.h / 2, o.y + o.h].forEach(oy => [ny, ny + bb.h / 2, ny + bb.h].forEach(v => { const dd = oy - v; if (Math.abs(dd) < tol && (!by || Math.abs(dd) < Math.abs(by.d))) by = {d: dd, at: oy, o}; }));
            }
            dx = bx ? dx + bx.d : Math.round(nx / 24) * 24 - bb.x;
            dy = by ? dy + by.d : Math.round(ny / 24) * 24 - bb.y;
            const fy = bb.y + dy, fx = bb.x + dx;
            guides.innerHTML = (bx ? `<i class="is-v" style="left:${bx.at}px;top:${Math.min(bx.o.y, fy) - 10}px;height:${Math.max(bx.o.y + bx.o.h, fy + bb.h) - Math.min(bx.o.y, fy) + 20}px"></i>` : '')
                + (by ? `<i class="is-h" style="top:${by.at}px;left:${Math.min(by.o.x, fx) - 10}px;width:${Math.max(by.o.x + by.o.w, fx + bb.w) - Math.min(by.o.x, fx) + 20}px"></i>` : '');
            return [dx, dy];
        }
        root.querySelector('[data-bd-snapgrid]').addEventListener('click', e => { snapOn = !snapOn; e.currentTarget.classList.toggle('is-on', snapOn); stage.classList.toggle('is-snap', snapOn); queueSave(true); toast(i18n(snapOn ? 'Grille aimantée : les éléments s’alignent sur la grille et sur les autres (⌥ / Alt en glissant pour s’en passer).' : 'Grille aimantée enlevée.')); });
        stage.classList.toggle('is-snap', snapOn);
        // ── aligner et répartir ──
        function alignSel(k) {
            if (ro()) return; const l = selItems().filter(i => i.type !== 'line' && !i.locked); if (l.length < 2) return; const bb = bbox(l);
            const sorted = (axis) => [...l].sort((a, b2) => a[axis] - b2[axis]);
            if (k === 'left') l.forEach(i => { i.x = bb.x; }); if (k === 'right') l.forEach(i => { i.x = bb.x + bb.w - i.w; }); if (k === 'hcenter') l.forEach(i => { i.x = bb.x + (bb.w - i.w) / 2; });
            if (k === 'top') l.forEach(i => { i.y = bb.y; }); if (k === 'bottom') l.forEach(i => { i.y = bb.y + bb.h - i.h; }); if (k === 'vcenter') l.forEach(i => { i.y = bb.y + (bb.h - i.h) / 2; });
            if (k === 'dh' && l.length > 2) { const s0 = sorted('x'), gap = (bb.w - s0.reduce((t, i) => t + i.w, 0)) / (s0.length - 1); let x0 = bb.x; s0.forEach(i => { i.x = x0; x0 += i.w + gap; }); }
            if (k === 'dv' && l.length > 2) { const s0 = sorted('y'), gap = (bb.h - s0.reduce((t, i) => t + i.h, 0)) / (s0.length - 1); let y0 = bb.y; s0.forEach(i => { i.y = y0; y0 += i.h + gap; }); }
            if (k === 'sw') l.forEach(i => { i.w = l[0].w; sigs.delete(i.id); }); if (k === 'sh') l.forEach(i => { i.h = l[0].h; sigs.delete(i.id); });
            if ((k === 'dh' || k === 'dv') && l.length < 3) toast(i18n('Pour répartir, choisis au moins trois éléments.'));
            render(); commit();
        }
        // ── liens tout prêts (frère de, épouse de…) ──
        const CONNECTORS = [['brother', 'frère de', '#2b8a3e', '', 'none'], ['sister', 'sœur de', '#2b8a3e', '', 'none'], ['husband', 'époux de', '#c2185b', '', 'none'], ['wife', 'épouse de', '#c2185b', '', 'none'],
            ['father', 'père de', '#1d4ed8', '', 'triangle'], ['mother', 'mère de', '#1d4ed8', '', 'triangle'], ['son', 'fils de', '#1d4ed8', '', 'triangle'], ['daughter', 'fille de', '#1d4ed8', '', 'triangle'],
            ['cousin', 'cousin de', '#0a9396', 'dash', 'none'], ['cousine', 'cousine de', '#0a9396', 'dash', 'none'], ['godfather', 'parrain de', '#7b2cbf', 'dot', 'triangle'], ['godmother', 'marraine de', '#7b2cbf', 'dot', 'triangle'],
            ['witness', 'témoin de', '#e85d04', 'dash', 'triangle'], ['neighbor', 'voisin de', '#6c757d', 'dash', 'none'], ['work', 'a travaillé pour', '#8d6e63', '', 'triangle'], ['wrote', 'a écrit à', '#555555', 'long', 'stealth'], ['same', 'même personne ?', '#c92a2a', 'dot', 'none']].map(([k, l, ...r]) => [k, i18n(l), ...r]); // la légende posée est écrite dans la langue choisie
        let connector = '';
        const connectorProps = k => { const c = CONNECTORS.find(x => x[0] === k); return c ? {text: c[1], color: c[2], dash: c[3], headEnd: c[4], headStart: 'none', arrowEnd: c[4] !== 'none', lbBg: '#ffffff', lbColor: c[2], lbBold: true} : {}; };
        // ── pistes à vérifier : le compteur en haut, clic pour aller à la suivante ──
        let hypAt = -1, mmRaf = 0;
        function afterRender() {
            const bt = root.querySelector('[data-bd-hypcount]');
            if (bt && !P().headerHidden?.includes('hyp')) {
                const all = items.filter(i => i.hyp), todo = all.filter(i => i.hyp === 'todo');
                bt.hidden = !all.length; bt.textContent = `❓ ${i18n('{n} à vérifier', {n: fmt(todo.length)})}`; bt.classList.toggle('is-done', !todo.length);
                bt.title = i18n('{todo} à vérifier · {ok} · {no} — clic : aller à la suivante à vérifier', {todo: fmt(todo.length), ok: plural(all.filter(i => i.hyp === 'ok').length, 'confirmée'), no: plural(all.filter(i => i.hyp === 'no').length, 'fausse')});
            }
            cancelAnimationFrame(mmRaf); mmRaf = requestAnimationFrame(drawMinimap);
            ext.boardsV4a?.afterRender?.(root); // 👍 les votes (heritage-boards-v4a.js)
            ext.boardsPlusA?.afterRender?.(root); // ⏷ filtres, 🎯 focus (heritage-boards-plus-a.js)
            ext.boardsPlusB?.afterRender?.(root); // 🔔 a changé, ⚖️ poids et totaux, 🌳 chemin sous le fil (heritage-boards-plus-b.js)
        }
        root.querySelector('[data-bd-hypcount]').addEventListener('click', () => {
            const todo = items.filter(i => i.hyp === 'todo' && !hiddenIds.has(i.id)).sort((a, b2) => a.y - b2.y || a.x - b2.x);
            if (!todo.length) { toast(i18n('Plus rien à vérifier : bravo !')); return; }
            hypAt = (hypAt + 1) % todo.length; const it = todo[hypAt]; sel = new Set([it.id]); render(); focusOn([it]);
        });
        // ── commentaires : une petite bulle sur l'élément, avec un mot choisi (« À vérifier », « Question »…) ──
        function cmtBubble(it) {
            const l = it.cmt || []; if (!l.length) return '';
            const open = l.filter(c => !c.done);
            return `<button type="button" class="h-bi-cmt ${open.length ? '' : 'is-done'}" data-bd-cmt title="${esc(l.map(c => (c.done ? '✓ ' : '') + (c.by ? c.by + ' · ' : '') + (c.w ? c.w + ' : ' : '') + c.t).join('\n'))}">💬 ${open.length ? `${esc(open[0].w || 'Note')}${open.length > 1 ? ` +${open.length - 1}` : ''}` : '✓'}</button>`;
        }
        function commentsDialog(it) {
            const words = () => P().cmtWords || [i18n('À vérifier'), i18n('Question'), i18n('Idée')];
            const list = () => (it.cmt || []).length ? (it.cmt || []).map((c, i) => `<article class="h-bd-cmtrow ${c.done ? 'is-done' : ''}"><label class="checkbox-line" title="${esc(i18n('Réglé'))}"><input type="checkbox" data-cdone="${i}" ${c.done ? 'checked' : ''}></label><div data-i18n-off>${c.by ? `<b class="h-bd-cmtby">${esc(c.by)}</b> · ` : ''}${c.w ? `<span class="h-bd-cmtword">${esc(c.w)}</span>` : ''} ${esc(c.t)}<small class="muted">${esc(String(c.at || '').slice(0, 16).replace('T', ' '))}</small></div><button type="button" class="h-bd-unlink" data-cdel="${i}" title="${esc(i18n('Supprimer'))}" aria-label="${esc(i18n('Supprimer'))}">×</button></article>`).join('') : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📝</span><span class="empty-line-text">${esc(i18n('Pas encore de commentaire sur cet élément.'))}</span></p>`;
            const wordSel = () => `<select data-cword>${words().map(w => `<option value="${esc(w)}">${esc(w)}</option>`).join('')}<option value="">${esc(i18n('(sans mot)'))}</option><option value="__new">${esc(i18n('＋ un autre mot…'))}</option></select>`;
            const save0 = () => { sigs.delete(it.id); render(); commit(); };
            ext.openDialog({eyebrow: 'TABLEAU', title: '💬 Commentaires', submitLabel: 'Fermer', onSubmit: () => true,
                body: `<div class="h-bd-cmts"><div data-clist>${list()}</div><div class="h-bd-cmtnew"><span data-cwordbox>${wordSel()}</span><input data-cnewword placeholder="Ton mot (ex. « Piste », « Archives »)" maxlength="30" hidden><textarea data-ctext rows="2" placeholder="Ton commentaire…" maxlength="2000"></textarea><button type="button" class="button small" data-cadd>Ajouter</button></div>
                    <details class="h-bd-cmtwords"><summary>Mes mots</summary><p class="muted">Les mots proposés pour les bulles (tu en ajoutes avec « ＋ un autre mot… »).</p><div data-cwords></div></details></div>`,
                onOpen: d => {
                    ext.boardsPlusA?.commentsOpened?.(d); // 💬 « Écrire en tant que… » (heritage-boards-plus-a.js)
                    const refresh = () => { d.querySelector('[data-clist]').innerHTML = list(); d.querySelector('[data-cwords]').innerHTML = words().map(w => `<span class="h-bd-chip">${esc(w)}<button type="button" data-cwdel="${esc(w)}" title="${esc(i18n('Retirer ce mot'))}" aria-label="${esc(i18n('Retirer'))}">×</button></span>`).join(''); };
                    refresh();
                    d.addEventListener('change', e => {
                        if (e.target.matches('[data-cword]')) d.querySelector('[data-cnewword]').hidden = e.target.value !== '__new';
                        if (e.target.matches('[data-cdone]')) { if (ro()) return; it.cmt[Number(e.target.dataset.cdone)].done = e.target.checked; save0(); refresh(); }
                    });
                    d.addEventListener('click', e => {
                        const del = e.target.closest('[data-cdel]'); if (del) { if (ro()) return; it.cmt.splice(Number(del.dataset.cdel), 1); if (!it.cmt.length) delete it.cmt; save0(); refresh(); return; }
                        const wd = e.target.closest('[data-cwdel]'); if (wd) { const p = JSON.parse(JSON.stringify(P())); p.cmtWords = (p.cmtWords || []).filter(w => w !== wd.dataset.cwdel); KIT().savePrefs?.(p); refresh(); d.querySelector('[data-cwordbox]').innerHTML = wordSel(); return; }
                        if (e.target.closest('[data-cadd]')) {
                            if (ro()) return;
                            let w = d.querySelector('[data-cword]').value; const t = d.querySelector('[data-ctext]').value.trim();
                            if (w === '__new') { w = d.querySelector('[data-cnewword]').value.trim(); if (w && !words().includes(w)) { const p = JSON.parse(JSON.stringify(P())); p.cmtWords = [...(p.cmtWords || []), w]; KIT().savePrefs?.(p); } }
                            if (!t && !w) return window.LCNDA_UI.fail(d.querySelector('[data-ctext]'), i18n('Écris un commentaire ou choisis un mot.'));
                            const by = ext.boardsPlusA?.commentBy?.(d) || ''; // 💬 le prénom, gardé sur cet ordinateur (heritage-boards-plus-a.js)
                            it.cmt = [...(it.cmt || []), {id: uid(), w, t, done: false, at: new Date().toISOString(), ...(by ? {by} : {})}];
                            d.querySelector('[data-ctext]').value = ''; d.querySelector('[data-cnewword]').value = ''; d.querySelector('[data-cwordbox]').innerHTML = wordSel(); d.querySelector('[data-cnewword]').hidden = true;
                            save0(); refresh();
                        }
                    });
                }});
        }
        // ── le panneau de droite : réglages en plus ──
        let pinT = 0;
        function inspectorMore(e) {
            const one = selItems()[0];
            const hy = e.target.closest('[data-bd-hyp]'); if (hy) { if (ro()) return; const k = hy.dataset.bdHyp; selItems().filter(i => i.type === 'note').forEach(i => { if (k) { i.hyp = k; i.fill = HYP[k][2]; } else delete i.hyp; sigs.delete(i.id); }); render(); commit(); return; }
            const al = e.target.closest('[data-bd-align]'); if (al) { alignSel(al.dataset.bdAlign); return; }
            if (e.target.closest('[data-bd-comments]') && one) { commentsDialog(one); return; }
            if (e.target.closest('[data-bd-unbend]') && one && !ro()) { delete one.bends; render(); commit(); return; }
            if (e.target.closest('[data-bd-pickperson]') && one && !ro()) { pickPerson(i18n('La personne de la frise'), id0 => { one.person_id = id0; sigs.delete(one.id); render(); commit(); }); return; }
            if (e.target.closest('[data-bd-mapperson]') && one && !ro()) { pickPerson(i18n('Les lieux de…'), id0 => { const k = String(one.mapSrc || '').split(':')[0]; one.mapSrc = `${k === 'family' ? 'family' : 'person'}:${id0}`; sigs.delete(one.id); render(); commit(); }); return; }
            if (e.target.closest('[data-bd-zone]') && one && !ro()) { const it0 = one, ZC = ext.zoneCarte; ZC?.open?.({title: i18n('🗺 Une carte'), current: () => it0.mapZone?.box || null, // 🌍 heritage-zone-carte.js : le cadrage gardé avec le widget
                apply: (box, {name}) => { const before = it0.mapZone || null; it0.mapZone = {box, name: name || ''}; sigs.delete(it0.id); render(); commit(); return () => { if (before) it0.mapZone = before; else delete it0.mapZone; sigs.delete(it0.id); render(); commit(); }; },
                reset: () => { const before = it0.mapZone || null; delete it0.mapZone; sigs.delete(it0.id); render(); commit(); return () => { if (before) it0.mapZone = before; sigs.delete(it0.id); render(); commit(); }; }}); return; }
            if (e.target.closest('[data-bd-villes]') && one && !ro()) { const it0 = one; ext.villesCarte?.open?.({title: i18n('🗺 Une carte'), get: () => it0.mapCities || null, set: v => { if (v) it0.mapCities = v; else delete it0.mapCities; sigs.delete(it0.id); render(); commit(); }}); return; }
            const pd = e.target.closest('[data-bd-pindel]'); if (pd && one && !ro()) { one.pins.splice(Number(pd.dataset.bdPindel), 1); sigs.delete(one.id); render(); commit(); return; }
            const pa = e.target.closest('[data-bd-pinadd]'); if (pa && one && !ro()) { const r = JSON.parse(pa.dataset.bdPinadd); one.pins = [...(one.pins || []), {lat: r.lat, lon: r.lon, label: r.name, color: '#d0021b'}]; sigs.delete(one.id); render(); commit(); toast(i18n('Repère « {name} » posé.', {name: r.name})); }
        }
        function inspectorChange(e) {
            const one = selItems()[0];
            if (e.target.matches('[data-bd-txtext]') && one?.type === 'txcrop') { if (ro()) { e.target.checked = !!one.showText; return true; } const o0 = BT()?.sizeOf(one); one.showText = e.target.checked; const sz = BT()?.sizeOf(one); if (o0 && sz) { const k = one.w / o0.w; one.w = Math.round(sz.w * k); one.h = Math.round(sz.h * k); } sigs.delete(one.id); render(true); commit(); return true; } // le texte montré ou non : la hauteur suit
            if (e.target.matches('[data-bd-weight]')) { if (ro()) return true; const w = Number(e.target.value) || 400; selItems().forEach(i => { i.weight = w; i.bold = w >= 600; sigs.delete(i.id); }); render(true); commit(); return true; }
            if (e.target.matches('[data-bd-pshow]')) { if (ro()) return true; const ks = [...inspector.querySelectorAll('[data-bd-pshow]:checked')].map(x => x.dataset.bdPshow).join(','); selItems().filter(i => i.type === 'person').forEach(i => { i.pshow = ks; sigs.delete(i.id); }); render(true); commit(); return true; }
            if (e.target.matches('[data-bd-conn]')) { if (ro() || !e.target.value) return true; const pr = connectorProps(e.target.value); selItems().filter(i => i.type === 'line').forEach(i => { Object.assign(i, pr); sigs.delete(i.id); }); render(); commit(); return true; }
            if (e.target.matches('[data-bd-layersel]')) { if (ro()) return true; selItems().forEach(i => { if (e.target.value) i.layer = e.target.value; else delete i.layer; }); render(); commit(); return true; }
            if (e.target.matches('[data-bd-pinlabel]') && one) { one.pins[Number(e.target.dataset.bdPinlabel)].label = e.target.value; sigs.delete(one.id); render(true); commit(); return true; }
            if (e.target.matches('[data-bd-mapkind]') && one) {
                if (ro()) return true; const k = e.target.value, [k0, v0] = String(one.mapSrc || '').split(':');
                if (!k) { one.mapSrc = ''; sigs.delete(one.id); render(); commit(); return true; }
                if (k === 'investigation') { one.mapSrc = ''; sigs.delete(one.id); render(); const box = inspector.querySelector('[data-bd-mapinvbox]'); if (box) box.hidden = false; return true; }
                if (v0 && k0 !== 'investigation') { one.mapSrc = `${k}:${v0}`; sigs.delete(one.id); render(); commit(); }
                else pickPerson(i18n('Les lieux de…'), id0 => { one.mapSrc = `${k}:${id0}`; sigs.delete(one.id); render(); commit(); });
                return true;
            }
            if (e.target.matches('[name=bd_mapinv]')) return true; // vu par picker-change ci-dessous
            return false;
        }
        // la carte d'une enquête : choisie avec le menu de choix unique (seulement une enquête sur une personne)
        inspector.addEventListener('picker-change', e => {
            if (e.detail.name !== 'bd_mapinv') return; const one = selItems()[0], it = e.detail.item; if (!one || ro() || !it?.id) return;
            if (!Number(it.person_id)) { toast(i18n('Cette enquête ne porte pas sur une personne : choisis-en une autre.'), 'error'); return; }
            one.mapSrc = 'investigation:' + Number(it.id); sigs.delete(one.id); render(); commit();
        });
        function inspectorInput(e) {
            if (!e.target.matches('[data-bd-pinq]')) return;
            clearTimeout(pinT); const q = e.target.value.trim(), box = inspector.querySelector('[data-bd-pinres]');
            pinT = setTimeout(async () => { if (q.length < 2) { box.innerHTML = ''; return; } const rows = ((await api('board_place_search', {q}).catch(() => ({}))).places || []); box.innerHTML = rows.map(r => `<button type="button" data-bd-pinadd="${esc(JSON.stringify({name: r.name, lat: r.lat, lon: r.lon}))}">📍 ${esc(r.name)} <small class="muted">${esc(r.detail || '')}</small></button>`).join('') || `<small class="empty-line"><span class="empty-line-ico" aria-hidden="true">📍</span><span class="empty-line-text">${esc(i18n('Aucun lieu avec ses coordonnées.'))}</span></small>`; }, 250);
        }
        const inspObs = new MutationObserver(async () => {
            const lb = inspector.querySelector('[data-bd-mapsrclabel]'), one = selItems()[0]; if (!lb || !one?.mapSrc) return;
            const [k, v] = one.mapSrc.split(':'); if (k !== 'investigation') { const p = await personBrief(v); lb.textContent = (k === 'family' ? 'Famille de ' : '') + p.name; }
            else lb.textContent = i18n('Enquête n° {n}', {n: String(v)});
        });
        inspObs.observe(inspector, {childList: true});
        // ── « Ajouter » : arbre, frise, carte, cadre, mémo vocal ──
        function addMenuMore(dlg, close) {
            const pid = name => Number(dlg.querySelector(`[name=${name}]`)?.value) || 0;
            dlg.querySelector('[data-bd-addtree]').addEventListener('click', async () => {
                const id0 = pid('bd_tree'); if (!id0) return window.LCNDA_UI.fail(dlg.querySelector('[name=bd_tree]'), 'Choisis la personne.');
                close(); await buildTree(id0, dlg.querySelector('[data-bd-treemode]').value, Math.max(1, Math.min(6, Number(dlg.querySelector('[data-bd-treegens]').value) || 3)), dlg.querySelector('[data-bd-treespouse]').checked, dlg.querySelector('[data-bd-treearrow]').checked);
            });
            dlg.querySelector('[data-bd-addtl]').addEventListener('click', async () => { const id0 = pid('bd_tl'); if (!id0) return window.LCNDA_UI.fail(dlg.querySelector('[name=bd_tl]'), 'Choisis la personne.'); const p = await personBrief(id0); place({type: 'timeline', person_id: id0, tlMode: dlg.querySelector('[data-bd-tlmode]').value, title: i18n('Frise de {name}', {name: p.name}), w: 960, h: 300, fs: 12}); close(); });
            dlg.querySelector('[data-bd-addmap]').addEventListener('click', async () => { const id0 = pid('bd_map'), mode = dlg.querySelector('[data-bd-mapmode]').value; if (mode && !id0) return window.LCNDA_UI.fail(dlg.querySelector('[name=bd_map]'), i18n('Choisis la personne (ou « seulement mes repères »).')); const p = id0 ? await personBrief(id0) : null; place({type: 'map', mapSrc: mode && id0 ? `${mode}:${id0}` : '', pins: [], title: p ? i18n('Les lieux de {name}', {name: p.name}) : i18n('Carte'), w: 640, h: 460}); close(); });
            dlg.querySelector('[data-bd-addframe]').addEventListener('click', () => {
                const name = dlg.querySelector('[data-bd-framename]').value.trim() || 'Cadre', z0 = items.reduce((m, i) => Math.min(m, i.z || 0), 0) - 1, inside = selItems().filter(i => !hiddenIds.has(i.id));
                if (inside.length) { const bb = bbox(inside); if (ro()) return; const f = {id: uid(), type: 'frame', title: name, x: bb.x - 30, y: bb.y - 64, w: bb.w + 60, h: bb.h + 94, z: z0, fill: '#eef4ff', stroke: '#9fb7d9', ...(activeLayer ? {layer: activeLayer} : {})}; items.push(f); sel = new Set([f.id]); render(); commit(); }
                else place({type: 'frame', title: name, w: 640, h: 420, z: z0, fill: '#eef4ff', stroke: '#9fb7d9'});
                close();
            });
            dlg.querySelector('[data-bd-addmemo]').addEventListener('click', () => { close(); memoDialog(); });
            dlg.querySelector('[data-bd-addcols]').addEventListener('click', () => { place({type: 'columns', cols: COLS0.map(t => i18n(t)), w: 780, h: 480, z: items.reduce((m, i) => Math.min(m, i.z || 0), 0) - 1}); close(); });
            dlg.querySelector('[data-bd-addcmp]').addEventListener('click', () => { const two = selItems().filter(i => i.type === 'webimage' || (i.type === 'media' && kindOfMedia(media[i.media_id]) === 'image')); if (two.length !== 2) { toast(i18n('Choisis d’abord deux images du tableau (⇧ + clic).'), 'error'); return; } close(); placeCompare(two); });
            dlg.querySelector('[data-bd-addfil]').addEventListener('click', () => { const two = selItems().filter(i => i.type !== 'line'); close(); if (two.length === 2) filLabel(two[0].id, two[1].id, els.get(two[1].id)); else startFil(''); });
            dlg.querySelector('[data-bd-addgaps]').addEventListener('click', () => { place({type: 'gaps', title: i18n('Ce qui manque'), w: 340, h: 300}); close(); });
            dlg.querySelector('[data-bd-addagecalc]').addEventListener('click', () => { place({type: 'agecalc', title: i18n('Calculette d’âge'), calcMode: 'age', w: 300, h: 170}); close(); });
            dlg.querySelector('[data-bd-addchecklist]').addEventListener('click', () => { place({type: 'checklist', title: i18n('À faire'), checks: [{t: '', done: false}], w: 280, h: 140}); close(); });
        }
        /** L'arbre automatique : des fiches reliées (ancêtres, descendants ou famille proche), groupées */
        async function buildTree(rootId, mode, gens, withSp, arrows) {
            if (ro()) return;
            status(i18n('Arbre : lecture des fiches…'));
            const CW = 220, CH = 92, GX = 34, GY = 96, nodes = new Map(), edges = [], spouseEdges = [], MAX = 250;
            const add = (pid, x, y) => { const k = pid + '@' + nodes.size; nodes.set(k, {pid, x, y}); return k; };
            const sexSort = async ids => { const ps = await Promise.all(ids.map(personBrief)); return ids.map((id0, i) => [id0, ps[i]]).sort((a, b2) => (a[1].gender === 'male' ? 0 : 1) - (b2[1].gender === 'male' ? 0 : 1)).map(x => x[0]); };
            if (mode === 'up') {
                const W = Math.pow(2, gens) * (CW + GX);
                const rec = async (id0, g, slot) => {
                    if (nodes.size >= MAX) return null;
                    const k = add(id0, (slot + .5) * W / Math.pow(2, g) - CW / 2, (gens - g) * (CH + GY));
                    if (g < gens) { const ps = await sexSort((await personData(id0)).parents.slice(0, 2)); for (const [i, par] of ps.entries()) { const pk = await rec(par, g + 1, slot * 2 + i); if (pk) edges.push([pk, k]); } if (withSp && ps.length === 2) spouseEdges.push([[...nodes.keys()].find(x => x.startsWith(ps[0] + '@')), [...nodes.keys()].find(x => x.startsWith(ps[1] + '@'))]); }
                    return k;
                };
                await rec(rootId, 0, 0);
            } else if (mode === 'down') {
                const seen = new Set([rootId]);
                const tree = async (id0, g) => {
                    const p = await personData(id0), sp = withSp ? p.partners.map(x => x.id).filter(x => x && !seen.has(x)) : [];
                    sp.forEach(x => seen.add(x));
                    const kids = [];
                    if (g < gens) for (const c of p.children) { if (seen.has(c) || seen.size >= MAX) continue; seen.add(c); kids.push(await tree(c, g + 1)); }
                    const own = (1 + sp.length) * (CW + GX), w = Math.max(own, kids.reduce((t, k0) => t + k0.w, 0));
                    return {id: id0, sp, kids, w, own};
                };
                const lay = (n, x0, g) => {
                    const k = add(n.id, x0 + (n.w - n.own) / 2, g * (CH + GY)); let sx = x0 + (n.w - n.own) / 2 + CW + GX;
                    n.sp.forEach(s0 => { const sk = add(s0, sx, g * (CH + GY)); spouseEdges.push([k, sk]); sx += CW + GX; });
                    let cx = x0 + (n.w - n.kids.reduce((t, k0) => t + k0.w, 0)) / 2; n.kids.forEach(c => { const ck = lay(c, cx, g + 1); edges.push([k, ck]); cx += c.w; });
                    return k;
                };
                lay(await tree(rootId, 0), 0, 0);
            } else {
                const me = await personData(rootId), pars = await sexSort(me.parents.slice(0, 2));
                const sibs = [...new Set((await Promise.all(pars.map(personData))).flatMap(p => p.children))].filter(x => x !== rootId).slice(0, 14);
                const sp = withSp ? me.partners.map(x => x.id).filter(Boolean).slice(0, 4) : [], kids = me.children.slice(0, 16);
                const row = (ids, y) => { const w = ids.length * (CW + GX); return ids.map((id0, i) => add(id0, -w / 2 + i * (CW + GX), y)); };
                const pk = row(pars, 0), mid = row([...sibs, rootId, ...sp], CH + GY), ck = row(kids, 2 * (CH + GY));
                const meK = mid[sibs.length];
                pk.forEach(p0 => mid.slice(0, sibs.length + 1).forEach(m => edges.push([p0, m])));
                if (pk.length === 2 && withSp) spouseEdges.push([pk[0], pk[1]]);
                mid.slice(sibs.length + 1).forEach(s0 => spouseEdges.push([meK, s0]));
                ck.forEach(c => edges.push([meK, c]));
            }
            if (!nodes.size) { status('Enregistré ✓'); return; }
            // posé au milieu de la vue, groupé
            const r = stage.getBoundingClientRect(), [cx, cy] = toWorld(r.left + r.width / 2, r.top + r.height / 2), all = [...nodes.values()];
            const bb = {x: Math.min(...all.map(n => n.x)), y: Math.min(...all.map(n => n.y)), w: Math.max(...all.map(n => n.x)) - Math.min(...all.map(n => n.x)) + CW, h: Math.max(...all.map(n => n.y)) - Math.min(...all.map(n => n.y)) + CH};
            const [ox, oy] = freeSpot(bb);
            const grp = uid(), ids = new Map(), out = []; let z = topZ() + 1;
            for (const [k, n] of nodes) { const id0 = uid(); ids.set(k, id0); out.push({id: id0, type: 'person', person_id: n.pid, x: n.x + ox, y: n.y + oy, w: CW, h: CH, z: z++, group: grp, pshow: 'photo,years', ...(activeLayer ? {layer: activeLayer} : {})}); }
            const line = (a, b2, extra) => ({id: uid(), type: 'line', from: ids.get(a), to: ids.get(b2), points: [[0, 0], [0, 0]], x: 0, y: 0, w: 4, h: 4, z: z++, group: grp, color: '#555555', sw: 2, headStart: 'none', ...(activeLayer ? {layer: activeLayer} : {}), ...extra});
            edges.forEach(([a, b2]) => { if (ids.has(a) && ids.has(b2)) out.push(line(a, b2, {path: 'elbow', headEnd: arrows ? 'triangle' : 'none', arrowEnd: arrows})); });
            spouseEdges.forEach(([a, b2]) => { if (ids.has(a) && ids.has(b2)) out.push(line(a, b2, {path: 'straight', headEnd: 'none', color: '#c2185b', dash: 'dash'})); });
            items.push(...out); sel = new Set(out.map(i => i.id)); render(); commit(); focusOn(out.filter(i => i.type === 'person'), 1);
            toast(i18n(nodes.size >= MAX ? 'Arbre posé : {n} (limite atteinte). Chaque carte reste liée à sa fiche (double-clic pour l’ouvrir).' : 'Arbre posé : {n}. Chaque carte reste liée à sa fiche (double-clic pour l’ouvrir).', {n: plural(nodes.size, 'fiche')}));
        }
        // ── mémo vocal : enregistré ici, rangé avec le tableau ──
        function memoDialog() {
            if (ro()) return;
            if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { toast(i18n('Pas de micro disponible ici.'), 'error'); return; }
            let rec = null, chunks = [], blob = null, t0 = 0, tick = 0, stream = null;
            const stopAll = () => { clearInterval(tick); try { rec?.state === 'recording' && rec.stop(); } catch (_) {} stream?.getTracks().forEach(t => t.stop()); };
            const d0 = ext.openDialog({eyebrow: 'TABLEAU', title: '🎙 Mémo vocal', submitLabel: 'Poser sur le tableau',
                body: `<div class="h-bd-memo"><button type="button" class="button" data-mrec>⏺ ${esc(i18n('Enregistrer'))}</button><span class="h-bd-memotime" data-mtime>0:00</span><audio controls data-maudio hidden></audio><label>${esc(i18n('Titre du mémo'))}<input data-mtitle value="${esc(i18n('Mémo du {date}', {date: window.LCNDA_I18N?.fmtDate ? window.LCNDA_I18N.fmtDate(new Date()) : new Date().toLocaleDateString('fr-FR')}))}" maxlength="160"></label><p class="muted">${esc(i18n('Le son est rangé avec ce tableau (et dans les médias de l’app).'))}</p></div>`,
                onOpen: d => {
                    const bt = d.querySelector('[data-mrec]'), tm = d.querySelector('[data-mtime]'), au = d.querySelector('[data-maudio]');
                    bt.addEventListener('click', async () => {
                        if (rec?.state === 'recording') { rec.stop(); return; }
                        try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (_) { toast(i18n('Micro refusé : autorise-le dans les réglages de l’ordinateur.'), 'error'); return; }
                        const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported?.(m)) || '';
                        rec = new MediaRecorder(stream, mime ? {mimeType: mime} : {}); chunks = []; blob = null; au.hidden = true;
                        rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
                        rec.onstop = () => { clearInterval(tick); stream.getTracks().forEach(t => t.stop()); blob = new Blob(chunks, {type: rec.mimeType || 'audio/webm'}); au.src = URL.createObjectURL(blob); au.hidden = false; bt.textContent = '⏺ Recommencer'; bt.classList.remove('is-rec'); };
                        rec.start(250); t0 = Date.now(); bt.textContent = i18n('⏹ Arrêter'); bt.classList.add('is-rec');
                        tick = setInterval(() => { const s0 = Math.round((Date.now() - t0) / 1000); tm.textContent = `${Math.floor(s0 / 60)}:${String(s0 % 60).padStart(2, '0')}`; if (s0 >= 1800) rec.stop(); }, 250);
                    });
                    d.addEventListener('close', stopAll);
                },
                onSubmit: async form => {
                    if (rec?.state === 'recording') { toast(i18n('Arrête d’abord l’enregistrement.'), 'error'); return false; }
                    if (!blob || !blob.size) { toast(i18n('Enregistre d’abord ton mémo.'), 'error'); return false; }
                    const ext0 = /mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm', title = form.querySelector('[data-mtitle]').value.trim() || i18n('Mémo vocal');
                    await uploadAndPlace([new File([blob], title.replace(/[\\/:*?"<>|]+/g, '-') + '.' + ext0, {type: blob.type})], null, true);
                    stopAll();
                }});
            return d0;
        }
        // ── coller plusieurs lignes ou un bout de tableur : choisir ce que ça devient ──
        function pasteDialog(text) {
            const lines = text.replace(/\r/g, '').split('\n').map(l => l.trimEnd()).filter(l => l.trim()), tabs = lines.some(l => l.includes('\t'));
            ext.openDialog({eyebrow: 'TABLEAU', title: 'Coller', submitLabel: 'Poser',
                body: `<div class="h-bd-expopt"><p class="muted">${esc(tabs ? i18n('{n}, en colonnes (un bout de tableur).', {n: plural(lines.length, 'ligne')}) : `${plural(lines.length, 'ligne')}.`)}</p>
                    ${tabs ? '<label class="h-bd-expchoice"><input type="radio" name="as" value="table" checked><span><strong>▦ Un tableur</strong><small>Les lignes et les colonnes gardées, avec les formules possibles.</small></span></label>' : ''}
                    <label class="h-bd-expchoice"><input type="radio" name="as" value="notes" ${tabs ? '' : 'checked'}><span><strong>🗒 Une note par ligne</strong><small>Chaque ligne devient une note, rangées en grille.</small></span></label>
                    ${tabs ? '<label class="h-bd-expchoice"><input type="radio" name="as" value="rows"><span><strong>🗂 Une note par ligne du tableur</strong><small>Les colonnes d’une ligne dans la même note.</small></span></label>' : ''}
                    <label class="h-bd-expchoice"><input type="radio" name="as" value="text"><span><strong>T Un seul texte</strong><small>Tout le texte collé, d’un bloc.</small></span></label>
                    <label class="checkbox-line"><input type="checkbox" name="grp" checked> <span>grouper ce qui est posé</span></label></div>`,
                onSubmit: form => {
                    if (ro()) return;
                    const as = form.querySelector('[name=as]:checked')?.value || 'notes', grp = form.elements.grp.checked ? uid() : '';
                    if (as === 'text') { place({type: 'text', text, w: 360, h: Math.min(900, 28 + lines.length * 26), fs: 18, color: '#111111'}); return; }
                    if (as === 'table') {
                        const grid = lines.slice(0, 100).map(l => l.split('\t').slice(0, 30)), cols = Math.max(...grid.map(r => r.length));
                        const t = newTable(); t.cells = grid.map(r => Array.from({length: cols}, (_, c) => r[c] ?? '')); t.colw = Array(cols).fill(120); t.w = Math.min(3600, cols * 120); t.h = Math.min(4000, grid.length * (t.fs || 14) * 2.2);
                        place(t); return;
                    }
                    const texts = lines.map(l => l.split('\t').map(c => c.trim()).filter(Boolean).join(as === 'rows' ? ' · ' : '\n')).slice(0, 200), per = Math.ceil(Math.sqrt(texts.length));
                    const W = 200, H = 140, G = 24, [x0, y0] = freeSpot({x: 0, y: 0, w: per * (W + G) - G, h: Math.ceil(texts.length / per) * (H + G) - G});
                    let z = topZ() + 1; const out = texts.map((t, i) => ({id: uid(), type: 'note', text: t, x: x0 + (i % per) * (W + G), y: y0 + Math.floor(i / per) * (H + G), w: W, h: H, z: z++, fill: pal('note')[i % pal('note').length] || NOTE_COLORS[0], fs: 16, ...(grp ? {group: grp} : {}), ...(activeLayer ? {layer: activeLayer} : {})}));
                    items.push(...out); sel = new Set(out.map(i => i.id)); render(); commit(); toast(`${plural(out.length, 'note posée', 'notes posées')}.`);
                }});
        }
        // ── mes modèles : un tableau (ou la sélection) gardé pour en commencer d'autres ──
        function saveTemplate() {
            ext.openDialog({eyebrow: 'TABLEAU', title: '⭐ En faire un modèle', submitLabel: 'Enregistrer le modèle',
                body: `<div class="form-grid"><label class="span-2">Nom du modèle<input name="name" value="${esc(root.querySelector('[data-bd-title]').value.trim() || i18n('Mon modèle'))}" maxlength="60" required></label><label>Icône<input name="icon" value="⭐" maxlength="4"></label>
                    <label class="span-2">Décris-le <small class="muted">(facultatif)</small><input name="hint" maxlength="120" placeholder="Pour une enquête sur un enfant trouvé…"></label>
                    ${sel.size ? '<label class="checkbox-line span-2"><input type="checkbox" name="only"> <span>seulement la sélection</span></label>' : ''}
                    <label class="checkbox-line span-2"><input type="checkbox" name="empty"> <span>sans les textes (garder les cases vides, les titres des cadres restent)</span></label>
                    <p class="muted span-2">Il apparaît dans « Nouveau tableau », avec les modèles de l’app. Les fiches, photos et sons posés sont gardés tels quels (ils pointent vers ta base).</p></div>`,
                onSubmit: form => {
                    const its = (form.elements.only?.checked ? selItems() : items).map(clone).map(i => { if (form.elements.empty.checked && i.type !== 'frame' && 'text' in i && ['note', 'text', 'shape'].includes(i.type)) i.text = ''; delete i.cmt; return i; });
                    const tpl = {id: 't' + Date.now().toString(36), name: form.elements.name.value.trim() || i18n('Mon modèle'), icon: form.elements.icon.value.trim() || '⭐', hint: form.elements.hint.value.trim(), items: its, bg, bgColor, bgPattern, ...(Object.keys(bgFond).length ? {bgFond: clone(bgFond)} : {}), layers: clone(layers)};
                    if (ext.boardsPlusB?.saveTemplate) { ext.boardsPlusB.saveTemplate(tpl); return; } // ⚙️ « mes modèles » gardés dans la généalogie (heritage-boards-plus-b.js)
                    const list = myTemplates(); list.push(tpl);
                    try { localStorage.setItem(TPL_KEY, JSON.stringify(list)); } catch (_) { toast(i18n('Modèle trop lourd pour être gardé (des formes faites d’une image ?).'), 'error'); return false; }
                    toast(i18n('Modèle « {name} » enregistré : il est dans « Nouveau tableau ».', {name: tpl.name}));
                }});
        }
        /* ── 🗂 Calques et éléments (le panneau commun LCNDA_UI.objectsPanel, assets/js/ui-objets.js) : chaque calque et, dedans, chaque élément
         *    (le haut de la liste = le devant) ; 👁 afficher / masquer, 🔒 verrouiller, ⠿ glisser pour l'ordre ou le calque, ↑ ↓ au clavier ;
         *    une ligne choisit l'élément, l'élément choisi surligne sa ligne ; tout s'enregistre avec le tableau et se défait avec ↶ ── */
        const OB_KINDS = {note: ['🗒', 'Note'], text: ['T', 'Texte'], shape: ['⬠', 'Forme'], draw: ['✍︎', 'Dessin'], table: ['▦', 'Tableur'], line: ['╱', 'Trait'], media: ['🖼', 'Photo'], txcrop: ['✂', 'Extrait d’acte'], webimage: ['🖼', 'Image du web'], weblink: ['🔗', 'Lien'], tag: ['🏷', 'Étiquette'], folder: ['📁', 'Dossier'], recueil: ['📚', 'Recueil'], person: ['👤', 'Fiche'], timeline: ['🗓', 'Frise'], map: ['🗺', 'Carte'], frame: ['▭', 'Cadre'], gaps: ['🔎', 'Ce qui manque'], agecalc: ['🧮', 'Calculette d’âge'], checklist: ['☐', 'Liste à cocher'], columns: ['▥', 'Colonnes'], compare: ['🔍', 'Deux actes côte à côte'], widget: ['🧩', 'Widget'], card: ['📋', 'Carte d’info'], data: ['📊', 'Données'], link: ['📺', 'Écran de l’app'], screen: ['📺', 'Écran de l’app']};
        const obKind = it => { if (it.type === 'line') return it.kind === 'redstring' ? ['🧵', 'Fil rouge'] : it.arrowEnd || (it.headEnd && it.headEnd !== 'none') ? ['➝', 'Flèche'] : ['╱', 'Trait'];
            if (it.type === 'media') { const k = kindOfMedia(media[it.media_id]); return k === 'image' ? ['🖼', 'Photo'] : k === 'audio' ? ['🔊', 'Son'] : k === 'video' ? ['🎬', 'Vidéo'] : k === 'pdf' ? ['📄', 'PDF'] : ['📎', 'Média']; }
            return OB_KINDS[it.type] || ['•', 'Élément']; };
        const obPeople = new Map();
        const obName = it => {
            const clean = v => String(v ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
            if (it.type === 'person') { const pid = Number(it.person_id); if (!obPeople.has(pid)) { obPeople.set(pid, ''); personData(pid).then(p => { obPeople.set(pid, p?.name || clean(it.title) || i18n('Personne sans nom')); obSync(); }).catch(() => {}); } return obPeople.get(pid) || clean(it.title) || '…'; } // (jamais « Fiche #N »)
            if (it.type === 'media') { const m = media[it.media_id] || {}; return clean(it.title || m.title || m.filename); }
            if (it.type === 'table') return clean((it.cells || []).flat().find(v => String(v || '').trim()));
            if (it.type === 'checklist') return clean(it.title || it.checks?.[0]?.t);
            const s = clean(it.title || it.text || it.label || (it.type === 'webimage' || it.type === 'weblink' ? it.url : ''));
            return s.length > 48 ? s.slice(0, 46) + '…' : s;
        };
        // l'ordre d'empilement, calque par calque (du fond vers le devant) ; le calque du haut de la liste passe devant
        const stackOf = () => { const by = new Map([['', []], ...layers.map(L => [L.id, []])]); [...items].sort((a, b2) => (a.z || 0) - (b2.z || 0)).forEach(i => by.get(i.layer && by.has(i.layer) ? i.layer : '').push(i)); return by; };
        const restackFrom = by => { let z = 0; ['', ...layers.map(L => L.id)].forEach(k => (by.get(k) || []).forEach(i => { i.z = ++z; })); };
        /** premier plan, un cran plus haut ou plus bas, arrière-plan : dans son calque ; rend vrai si l'ordre a changé */
        function reorder(list, how) {
            const ids = new Set(list.map(i => i.id)); if (!ids.size) return false;
            const before = JSON.stringify(items.map(i => [i.id, i.z])), by = stackOf();
            for (const [k, arr] of by) {
                if (!arr.some(i => ids.has(i.id))) continue;
                if (how === 'front') by.set(k, [...arr.filter(i => !ids.has(i.id)), ...arr.filter(i => ids.has(i.id))]);
                else if (how === 'back') by.set(k, [...arr.filter(i => ids.has(i.id)), ...arr.filter(i => !ids.has(i.id))]);
                else if (how === 'up') { for (let n = arr.length - 2; n >= 0; n--) if (ids.has(arr[n].id) && !ids.has(arr[n + 1].id)) [arr[n], arr[n + 1]] = [arr[n + 1], arr[n]]; }
                else if (how === 'down') { for (let n = 1; n < arr.length; n++) if (ids.has(arr[n].id) && !ids.has(arr[n - 1].id)) [arr[n], arr[n - 1]] = [arr[n - 1], arr[n]]; }
            }
            restackFrom(by);
            return JSON.stringify(items.map(i => [i.id, i.z])) !== before;
        }
        const orderItems = (list, how) => { if (ro() || !list.length) return; if (reorder(list, how)) { render(); commit(); } };
        /** une place précise : sur ce calque, à ce rang (0 = tout devant) */
        function placeItem(id0, layerId, index) {
            const it = byId(id0); if (!it || ro()) return;
            const by = stackOf(); for (const arr of by.values()) { const n = arr.indexOf(it); if (n >= 0) arr.splice(n, 1); }
            const key = layerId && by.has(layerId) ? layerId : '', arr = by.get(key);
            arr.splice(Math.max(0, Math.min(arr.length, arr.length - index)), 0, it);
            if (key) it.layer = key; else delete it.layer;
            restackFrom(by); render(); commit();
        }
        function obSync() { if (!obPanel?.isOpen) return; cancelAnimationFrame(obRaf); obRaf = requestAnimationFrame(() => obPanel?.refresh()); }
        const obData = () => {
            const by = stackOf(), row = it => { const [icon, kind] = obKind(it); return {id: it.id, icon, kind: i18n(kind), name: obName(it), hidden: !!it.hidden, locked: !!it.locked, sel: sel.has(it.id)}; };
            const top = arr => [...arr].reverse().map(row);
            return {readOnly: boardLocked || kioskOn(), layers: [...[...layers].reverse().map(L => ({id: L.id, name: L.name, active: activeLayer === L.id, hidden: !!L.hidden, locked: !!L.locked, items: top(by.get(L.id) || [])})),
                {id: '', main: true, name: i18n('Calque principal'), active: !activeLayer, items: top(by.get('') || [])}]};
        };
        function layersPanel(btn) {
            if (obPanel?.isOpen) { obPanel.close(); return; }
            if (!window.LCNDA_UI?.objectsPanel) return toast(i18n('Le panneau des calques n’est pas chargé.'), 'error');
            const L = id0 => layers.find(x => x.id === id0);
            obPanel = window.LCNDA_UI.objectsPanel({host: root, anchor: btn, title: i18n('🗂 Calques et éléments'), data: obData,
                hasSel: () => sel.size > 0,
                select: (id0, add) => { const it = byId(id0); if (!it) return; if (add) { if (sel.has(id0)) sel.delete(id0); else sel.add(id0); } else sel = new Set([id0]);
                    render(); if (sel.has(id0) && !hiddenIds.has(id0)) { const r = stage.getBoundingClientRect(), e0 = els.get(id0)?.getBoundingClientRect(); if (e0 && (e0.right < r.left || e0.left > r.right || e0.bottom < r.top || e0.top > r.bottom)) focusOn([it], view.k); } },
                toggle: (kind, id0, what) => { if (ro()) return; if (kind === 'layer') { const l0 = L(id0); if (!l0) return; l0[what] = !l0[what]; }
                    else { const it = byId(id0); if (!it) return; if (it[what]) delete it[what]; else it[what] = true; if (what === 'hidden' && it.hidden) sel.delete(id0); }
                    render(); commit(); },
                rename: (id0, name) => { const l0 = L(id0); if (!l0 || ro() || l0.name === name) return; l0.name = name; commit(); },
                newLayer: () => { if (ro()) return; const l0 = {id: 'l' + uid(), name: i18n('Calque {n}', {n: String(layers.length + 1)}), hidden: false, locked: false}; layers.push(l0); activeLayer = l0.id; render(); commit(); },
                activate: id0 => { activeLayer = id0 && L(id0) ? id0 : ''; },
                moveSelToActive: () => { if (ro()) return; const l = selItems(); if (!l.length) return; l.forEach(i => { if (activeLayer) i.layer = activeLayer; else delete i.layer; }); restackFrom(stackOf()); render(); commit(); },
                selectLayer: id0 => { sel = new Set(items.filter(i => (i.layer || '') === id0 && !hiddenIds.has(i.id) && !lockedIds.has(i.id)).map(i => i.id)); render(); },
                removeLayer: id0 => { if (ro()) return; const nm = L(id0)?.name || ''; items.forEach(i => { if (i.layer === id0) delete i.layer; }); layers = layers.filter(x => x.id !== id0); if (activeLayer === id0) activeLayer = ''; render(); commit();
                    undoable(nm ? i18n('Calque « {name} » supprimé (ses éléments restent sur le calque principal)', {name: nm}) : i18n('Calque supprimé (ses éléments restent sur le calque principal)')); },
                moveItem: (id0, layerId, index) => placeItem(id0, layerId, index),
                moveLayer: (id0, index) => { if (ro()) return; const shown = [...layers].reverse(), l0 = L(id0); if (!l0) return; const rest = shown.filter(x => x !== l0); rest.splice(Math.max(0, Math.min(rest.length, index)), 0, l0); layers = rest.reverse(); restackFrom(stackOf()); render(); commit(); },
                order: (id0, how) => orderItems(id0 && !sel.has(id0) ? [byId(id0)].filter(Boolean) : selItems(), how),
                onClose: () => { obPanel = null; }});
        }
        root.querySelector('[data-bd-layers]').addEventListener('click', e => layersPanel(e.currentTarget));
        // ── chercher dans le tableau : textes, titres, noms des fiches ──
        function searchPanel(btn) {
            const old = root.querySelector('.h-bd-search'); if (old) { old.remove(); return; }
            const m = document.createElement('div'); m.className = 'h-bd-pop h-bd-search';
            m.innerHTML = '<input type="search" placeholder="Chercher un mot, un nom…" data-sq><div class="h-bd-results" data-sres></div>';
            btn.closest('.h-bd-menuwrap').appendChild(m);
            const q = m.querySelector('[data-sq]'), res = m.querySelector('[data-sres]'); let hits = [], at = -1;
            const norm = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
            const textOf = i => [i.text, i.title, ...(i.cmt || []).map(c => c.w + ' ' + c.t), i.type === 'table' ? (i.cells || []).flat().join(' ') : '', els.get(i.id)?.textContent || '', i.type === 'media' ? media[i.media_id]?.title : '', (i.pins || []).map(p => p.label).join(' ')].join(' ');
            const go0 = n => { const it = hits[n]; if (!it) return; at = n; if (hiddenIds.has(it.id)) { items.filter(f => f.type === 'frame' && f.collapsed && framed(f).includes(it)).forEach(f => toggleFrame(f)); const L = layers.find(x => x.id === it.layer); if (L?.hidden) { L.hidden = false; render(); } } sel = new Set([it.id]); render(); focusOn([it]); res.querySelectorAll('[data-sn]').forEach(x => x.classList.toggle('is-on', Number(x.dataset.sn) === n)); };
            q.addEventListener('input', () => {
                const n = norm(q.value.trim()); at = -1;
                hits = n.length < 2 ? [] : items.filter(i => i.type !== 'draw' && norm(textOf(i)).includes(n));
                res.innerHTML = hits.slice(0, 40).map((i, k) => { const t = textOf(i).replace(/\s+/g, ' ').trim(), p0 = norm(t).indexOf(n); return `<button type="button" data-sn="${k}"><small class="muted">${esc(({note: '🗒', text: 'T', shape: '⬠', person: '👤', table: '▦', frame: '▭', timeline: '🗓', map: '🗺', media: '🖼', line: '➝', tag: '🏷'}[i.type]) || '•')}</small> ${esc(t.slice(Math.max(0, p0 - 20), p0 + 60))}</button>`; }).join('') || (n.length >= 2 ? '<small class="empty-line"><span class="empty-line-ico" aria-hidden="true">🔍</span><span class="empty-line-text">Rien trouvé.</span></small>' : '');
            });
            q.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && hits.length) { e.preventDefault(); go0((at + (e.shiftKey ? -1 + hits.length : 1)) % hits.length); } if (e.key === 'Escape') m.remove(); });
            res.addEventListener('click', e => { const b0 = e.target.closest('[data-sn]'); if (b0) go0(Number(b0.dataset.sn)); });
            setTimeout(() => { q.focus(); document.addEventListener('pointerdown', function off(ev) { if (!m.contains(ev.target) && !btn.contains(ev.target)) { m.remove(); document.removeEventListener('pointerdown', off, true); } }, true); }, 0);
        }
        root.querySelector('[data-bd-search]').addEventListener('click', e => searchPanel(e.currentTarget));
        window.addEventListener('keydown', function onFind(e) { if (!root.isConnected) { window.removeEventListener('keydown', onFind, true); return; } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f' && !document.querySelector('dialog[open]') && (root.contains(document.activeElement) || document.activeElement === document.body)) { e.preventDefault(); e.stopImmediatePropagation(); const bt = root.querySelector('[data-bd-search]'); if (!root.querySelector('.h-bd-search')) searchPanel(bt); else root.querySelector('.h-bd-search [data-sq]').focus(); } }, true);
        // ── mini-carte : tout le tableau en petit, la vue en cadre ; on la cache, on la déplace où on veut ──
        const MM_KEY = 'genealogie-board-minimap';
        const mmPref = (() => { try { return {hidden: true, x: null, y: null, ...JSON.parse(localStorage.getItem(MM_KEY) || '{}')}; } catch (_) { return {hidden: true, x: null, y: null}; } })();
        const mm = document.createElement('div'); mm.className = 'h-bd-minimap'; mm.innerHTML = '<header data-mmdrag title="Glisser pour déplacer la mini-carte">🗺 <span>Mini-carte</span><button type="button" data-mmhide title="Cacher la mini-carte">×</button></header><canvas width="220" height="150"></canvas>'; stage.appendChild(mm);
        const mmSave = () => { try { localStorage.setItem(MM_KEY, JSON.stringify(mmPref)); } catch (_) {} };
        const mmPlace = () => { mm.hidden = mmPref.hidden; root.querySelector('[data-bd-minimap]')?.classList.toggle('is-on', !mmPref.hidden); if (mmPref.x !== null) { mm.style.left = mmPref.x + '%'; mm.style.top = mmPref.y + '%'; mm.style.right = 'auto'; mm.style.bottom = 'auto'; } };
        mmPlace();
        let mmMap = null;
        function drawMinimap() {
            if (mm.hidden) return;
            const c = mm.querySelector('canvas'), x = c.getContext('2d'), r = stage.getBoundingClientRect(), vis = items.filter(i => !hiddenIds.has(i.id));
            const vw = {x: -view.x / view.k, y: -view.y / view.k, w: r.width / view.k, h: r.height / view.k}, bb = bbox([...vis, vw]) || vw;
            const k = Math.min((c.width - 8) / bb.w, (c.height - 8) / bb.h), ox = 4 - bb.x * k + (c.width - 8 - bb.w * k) / 2, oy = 4 - bb.y * k + (c.height - 8 - bb.h * k) / 2;
            mmMap = {k, ox, oy};
            x.clearRect(0, 0, c.width, c.height);
            vis.forEach(i => { x.fillStyle = i.type === 'note' ? (i.fill || NOTE_COLORS[0]) : i.type === 'frame' ? 'rgba(80,120,200,.18)' : i.type === 'line' ? 'transparent' : i.type === 'shape' ? (i.fill && i.fill !== 'transparent' ? i.fill : '#9fb7d9') : '#b8c2cf'; x.fillRect(ox + i.x * k, oy + i.y * k, Math.max(1.5, i.w * k), Math.max(1.5, i.h * k)); });
            x.strokeStyle = '#d0021b'; x.lineWidth = 1.5; x.strokeRect(ox + vw.x * k, oy + vw.y * k, vw.w * k, vw.h * k);
        }
        mm.addEventListener('pointerdown', e => {
            e.stopPropagation();
            if (e.target.closest('[data-mmhide]')) { mmPref.hidden = true; mmSave(); mmPlace(); return; }
            const r = stage.getBoundingClientRect();
            if (e.target.closest('[data-mmdrag]')) { const m0 = mm.getBoundingClientRect(), sx = e.clientX - m0.left, sy = e.clientY - m0.top; const mv = ev => { mmPref.x = Math.max(0, Math.min(100 - m0.width / r.width * 100, (ev.clientX - r.left - sx) / r.width * 100)); mmPref.y = Math.max(0, Math.min(100 - m0.height / r.height * 100, (ev.clientY - r.top - sy) / r.height * 100)); mmPlace(); }; const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); mmSave(); }; document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); return; }
            const c = mm.querySelector('canvas'), goTo = ev => { if (!mmMap) return; const cr = c.getBoundingClientRect(), wx = ((ev.clientX - cr.left) * c.width / cr.width - mmMap.ox) / mmMap.k, wy = ((ev.clientY - cr.top) * c.height / cr.height - mmMap.oy) / mmMap.k; view.x = r.width / 2 - wx * view.k; view.y = r.height / 2 - wy * view.k; applyView(); drawMinimap(); };
            goTo(e); const up = () => { document.removeEventListener('pointermove', goTo); document.removeEventListener('pointerup', up); queueSave(false); }; document.addEventListener('pointermove', goTo); document.addEventListener('pointerup', up);
        });
        mm.addEventListener('wheel', e => e.stopPropagation(), {passive: true});
        root.querySelector('[data-bd-minimap]').addEventListener('click', () => { mmPref.hidden = !mmPref.hidden; mmSave(); mmPlace(); drawMinimap(); });
        stage.addEventListener('wheel', () => { cancelAnimationFrame(mmRaf); mmRaf = requestAnimationFrame(drawMinimap); }, {passive: true});
        stage.addEventListener('pointermove', () => { if (drag?.kind === 'pan') { cancelAnimationFrame(mmRaf); mmRaf = requestAnimationFrame(drawMinimap); } });
        // ── présenter : un parcours d'étapes (des vues gardées) que le tableau suit en zoomant ──
        const stepRect = () => { const r = stage.getBoundingClientRect(); return {x: -view.x / view.k, y: -view.y / view.k, w: r.width / view.k, h: r.height / view.k}; };
        function presentMenu(btn) {
            popMenu(btn, [['play', steps.length ? i18n('▶ Lancer la présentation ({n})', {n: plural(steps.length, 'étape')}) : i18n('▶ Lancer la présentation')], '-', ['addview', i18n('＋ La vue actuelle comme étape')], ['addsel', i18n('＋ La sélection comme étape'), !sel.size], ['frames', i18n('＋ Une étape par cadre'), !items.some(i => i.type === 'frame')], '-', ['manage', i18n('☰ Les étapes (renommer, ordre…)'), !steps.length], ...(ext.boardsPlusB?.presentMenuRows?.() || [])], k => {
                if (ext.boardsPlusB?.presentMenuPick?.(k)) return; // 🎤 notes pour moi, minutes, vue présentateur (heritage-boards-plus-b.js)
                if (k === 'play') return present();
                if (k === 'manage') return stepsDialog();
                if (ro()) return;
                if (k === 'addview') steps.push({id: uid(), name: i18n('Étape {n}', {n: String(steps.length + 1)}), ...stepRect()});
                if (k === 'addsel') { const bb = bbox(selItems()); steps.push({id: uid(), name: selItems()[0]?.title || String(selItems()[0]?.text || '').split('\n')[0].slice(0, 60) || i18n('Étape {n}', {n: String(steps.length + 1)}), x: bb.x - 40, y: bb.y - 40, w: bb.w + 80, h: bb.h + 80}); }
                if (k === 'frames') items.filter(i => i.type === 'frame').sort((a, b2) => a.y - b2.y || a.x - b2.x).forEach(f => steps.push({id: uid(), name: f.title || 'Cadre', x: f.x - 30, y: f.y - 30, w: f.w + 60, h: (f.collapsed ? f.fh || f.h : f.h) + 60}));
                queueSave(true); toast(i18n('{n} dans la présentation.', {n: plural(steps.length, 'étape')}));
            });
        }
        function stepsDialog() {
            const rows = () => steps.map((st, i) => `<div class="h-bd-steprow"><span class="h-bd-stepn">${i + 1}</span><input data-sname="${i}" value="${esc(st.name)}" maxlength="80"><button type="button" class="h-bt" data-sgo="${i}" title="Y aller">👁</button><button type="button" class="h-bt" data-sset="${i}" title="Remplacer par la vue actuelle">⟳ vue</button><button type="button" class="h-bt" data-sup="${i}" title="Monter" ${i ? '' : 'disabled'}>↑</button><button type="button" class="h-bt" data-sdown="${i}" title="Descendre" ${i < steps.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="h-bd-unlink" data-sdel="${i}" title="${esc(i18n('Enlever'))}">×</button></div>`).join('') || `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📭</span><span class="empty-line-text">${esc(i18n('Aucune étape.'))}</span></p>`;
            ext.openDialog({eyebrow: 'TABLEAU', title: '▶ Les étapes de la présentation', submitLabel: 'Fermer', onSubmit: () => true, body: `<div class="h-bd-steps" data-slist>${rows()}</div>`,
                onOpen: d => {
                    const re = () => { d.querySelector('[data-slist]').innerHTML = rows(); queueSave(true); };
                    d.addEventListener('input', e => { const n = e.target.closest('[data-sname]'); if (n) { steps[Number(n.dataset.sname)].name = n.value; queueSave(true); } });
                    d.addEventListener('click', e => {
                        const g = (a) => e.target.closest(`[${a}]`); let b0;
                        if ((b0 = g('data-sgo'))) { glideTo(steps[Number(b0.dataset.sgo)]); return; }
                        if (ro()) return;
                        if ((b0 = g('data-sset'))) { Object.assign(steps[Number(b0.dataset.sset)], stepRect()); re(); toast(i18n('Étape remplacée par la vue actuelle.')); return; }
                        if ((b0 = g('data-sup'))) { const i = Number(b0.dataset.sup); [steps[i - 1], steps[i]] = [steps[i], steps[i - 1]]; re(); return; }
                        if ((b0 = g('data-sdown'))) { const i = Number(b0.dataset.sdown); [steps[i + 1], steps[i]] = [steps[i], steps[i + 1]]; re(); return; }
                        if ((b0 = g('data-sdel'))) { steps.splice(Number(b0.dataset.sdel), 1); re(); }
                    });
                }});
        }
        function glideTo(st) {
            const r = stage.getBoundingClientRect(), k = Math.max(0.05, Math.min(6, r.width / st.w, r.height / st.h));
            view.k = k; view.x = r.width / 2 - (st.x + st.w / 2) * k; view.y = r.height / 2 - (st.y + st.h / 2) * k;
            world.classList.add('is-gliding'); applyView(); setTimeout(() => world.classList.remove('is-gliding'), 750); drawMinimap();
        }
        function present() {
            const list = steps.length ? steps : items.filter(i => i.type === 'frame').sort((a, b2) => a.y - b2.y || a.x - b2.x).map(f => ({name: f.title || 'Cadre', x: f.x - 30, y: f.y - 30, w: f.w + 60, h: f.h + 60}));
            if (!list.length) { toast(i18n('Ajoute d’abord des étapes (▶ Présenter → ＋ La vue actuelle comme étape) ou des cadres.'), 'error'); return; }
            const saved = {...view}; let n = 0;
            sel.clear(); render(); root.classList.add('is-present');
            const bar = document.createElement('div'); bar.className = 'h-bd-presentbar'; stage.appendChild(bar);
            const show = () => { bar.innerHTML = `<button type="button" data-pv="-1" ${n ? '' : 'disabled'} title="${esc(i18n('Étape d’avant'))}" data-shortcut="←">◀</button><span><strong data-i18n-off>${esc(list[n].name || '')}</strong> <small>${n + 1} / ${list.length}</small></span><button type="button" data-pv="1" ${n < list.length - 1 ? '' : 'disabled'} title="${esc(i18n('Étape suivante'))}" data-shortcut="${esc(i18n('→ ou Espace'))}">▶</button><button type="button" data-pend title="${esc(i18n('Quitter'))}" data-shortcut="${esc(i18n('Échap'))}">✕</button>`; setTimeout(() => glideTo(list[n]), 30); ext.boardsPlusB?.presentShow?.(bar, n, list); }; // ⏱ minuteur dans la barre, 🎤 vue présentateur (heritage-boards-plus-b.js)
            let over = false;
            const onFs = () => { if (!document.fullscreenElement) end(); }; // Échap quitte d'abord le plein écran : la présentation s'arrête aussi
            const end = () => { if (over) return; over = true; ext.boardsPlusB?.presentEnd?.(); document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('keydown', key, true); bar.remove(); root.classList.remove('is-present'); Object.assign(view, saved); setTimeout(applyView, 30); try { document.fullscreenElement && document.exitFullscreen(); } catch (_) {} };
            const key = e => { if (!root.isConnected) return end(); const k = e.key; if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); if (n < list.length - 1) { n++; show(); } } else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); if (n) { n--; show(); } } else if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(); } else e.stopImmediatePropagation(); };
            bar.addEventListener('click', e => { const b0 = e.target.closest('[data-pv]'); if (b0) { n = Math.max(0, Math.min(list.length - 1, n + Number(b0.dataset.pv))); show(); } if (e.target.closest('[data-pend]')) end(); });
            bar.addEventListener('pointerdown', e => e.stopPropagation());
            ext.boardsPlusB?.presentStart?.({list, getN: () => n, go: i => { n = Math.max(0, Math.min(list.length - 1, i)); show(); }, end: () => end(), bar}); // 🎤 (heritage-boards-plus-b.js)
            window.addEventListener('keydown', key, true);
            try { root.requestFullscreen?.().then(() => document.addEventListener('fullscreenchange', onFs)).catch(() => {}); } catch (_) {}
            show();
        }
        root.querySelector('[data-bd-present]').addEventListener('click', e => presentMenu(e.currentTarget));
        // ── ⏱ minuteur de séance : 25 minutes (en pause d'un clic) ; à la fin, ce qui a été ajouté ou changé (d'après l'historique ↶) ──
        let tm = null; const tmBtn = root.querySelector('[data-bd-timer]');
        const tmMin = () => ext.boardsPlusA?.timerMinutes?.() || 25; // ⏱ la durée : de 5 à 90 min, la dernière choisie (heritage-boards-plus-a.js)
        const tmShow = () => { const s0 = tm ? Math.max(0, Math.ceil(tm.left / 1000)) : tmMin() * 60; tmBtn.textContent = `${tm?.paused ? '⏸' : '⏱'} ${Math.floor(s0 / 60)}:${String(s0 % 60).padStart(2, '0')}`; tmBtn.classList.toggle('is-on', !!tm); };
        const tmTick = () => { if (!root.isConnected) { clearInterval(tm?.iv); tm = null; return; } if (!tm || tm.paused) return; const now = Date.now(); tm.left -= now - tm.last; tm.last = now; tmShow(); if (tm.left <= 0) tmEnd(); };
        function tmEnd() {
            const t0 = tm; clearInterval(t0.iv); tm = null; tmShow(); ext.boardsPlusA?.timerEnd?.(); tmSummary(t0.base); // timerEnd : le petit son, si choisi
        }
        function tmSummary(base) { // le résumé de fin de séance (aussi pour le minuteur réglable de heritage-boards-plus-a.js)
            const h0 = JSON.parse(base || '{}'), old = new Map((Array.isArray(h0) ? h0 : h0.items || []).map(i => [i.id, JSON.stringify(i)]));
            const name = i => String(i.title || i.text || i.label || '').replace(/<[^>]*>/g, '').trim().slice(0, 70) || i18n({note: 'Note', text: 'Texte', shape: 'Forme', line: 'Trait', media: 'Média', person: 'Fiche', frame: 'Cadre', columns: 'Colonnes'}[i.type] || 'Élément');
            const added = items.filter(i => !old.has(i.id)), changed = items.filter(i => old.has(i.id) && old.get(i.id) !== JSON.stringify(i)), gone = [...old.keys()].filter(k => !byId(k)).length;
            const rows = (l, ic) => l.slice(0, 40).map(i => `<li><button type="button" class="h-bd-tmrow" data-tmgo="${esc(i.id)}">${ic} <span data-i18n-off>${esc(name(i))}</span></button></li>`).join('');
            ext.openDialog({eyebrow: 'TABLEAU', title: '⏱ Fin de la séance', submitLabel: 'Fermer', onSubmit: () => true,
                body: `<div class="h-bd-tmsum"><p><strong>${esc(i18n('{a} ajoutés, {c} changés, {d} enlevés.', {a: String(added.length), c: String(changed.length), d: String(gone)}))}</strong></p>${added.length + changed.length ? `<ul>${rows(added, '＋')}${rows(changed, '✎')}</ul>` : `<p class="muted">${esc(i18n('Rien n’a changé pendant cette séance.'))}</p>`}</div>`,
                onOpen: d => d.addEventListener('click', e => { const g = e.target.closest('[data-tmgo]'); const it = g && byId(g.dataset.tmgo); if (it) { d.close(); sel = new Set([it.id]); render(); focusOn([it]); } })});
        }
        tmBtn?.addEventListener('click', () => {
            if (!tm) { tmStart(tmMin()); return; }
            popMenu(tmBtn, [['pause', i18n(tm.paused ? '▶ Reprendre' : '⏸ Mettre en pause')], ['end', i18n('⏹ Finir la séance maintenant')], ...(ext.boardsPlusA?.timerRows?.() || [])], k => { if (!tm) return; if (k === 'pause') { tm.paused = !tm.paused; tm.last = Date.now(); tmShow(); } if (k === 'end') tmEnd(); if (k === 'plus5') { tm.left += 5 * 60000; tmShow(); } else ext.boardsPlusA?.timerPick?.(k, tmBtn); }); // plus5 : ＋ 5 min ; les autres (une autre durée) : heritage-boards-plus-a.js
        });
        function tmStart(min) { clearInterval(tm?.iv); tm = {left: min * 60000, last: Date.now(), paused: false, base: history[hpos], iv: setInterval(tmTick, 1000)}; tmShow(); toast(min === 25 ? i18n('⏱ Séance de 25 minutes : c’est parti.') : i18n('⏱ Séance de {n} minutes : c’est parti.', {n: String(min)})); }
        setTool('select'); applyView(); render(); history = [snap()]; hpos = 0; showLock();
        if (!b.data?.view && items.length) fitAll();
        root.focus();
        return {save};
    }

    /* ═════════ Supprimer un tableau (et ses dossiers) ═════════ */
    async function deleteBoard(id, title, done) {
        if (!await A().confirmBox(i18n('Supprimer le tableau « {name} » et tous ses dossiers ? Les photos, sons et fiches posés dessus restent dans l’app.', {name: title || i18n('sans titre')}), {title: i18n('Supprimer le tableau'), okLabel: i18n('Supprimer le tableau')})) return;
        try { const r = await api('delete_board', {}, {method: 'POST', body: {id}}); toast(i18n(Number(r.result?.deleted || r.deleted) > 1 ? 'Tableau et dossiers supprimés.' : 'Tableau supprimé.')); done?.(); }
        catch (error) { toast(error.message, 'error'); }
    }
    document.addEventListener('click', e => {
        const d = e.target.closest?.('[data-bd-del]'); if (!d) return;
        e.preventDefault(); e.stopPropagation();
        deleteBoard(Number(d.dataset.bdDel), d.dataset.title, () => { const host = d.closest('[data-board-host]'); if (host) { host.removeAttribute('data-bd-filled'); host.innerHTML = ''; } else if (S().module === 'listes') A().setModule('listes'); else ext.boards(++S().workspaceToken); });
    }, true);

    /* ═════════ Rangement d'un tableau : libre, enquête, battue, atelier, et sa partie ═════════ */
    async function placeDialog(o, done) {
        // enquête ou battue : le menu de choix unique ; les projets de l'Atelier gardent leur liste
        const ate = await api('research_lists', {kind: 'atelier'}).catch(() => ({rows: []}));
        const opts = {atelier_project: ate.rows};
        ext.openDialog({eyebrow: 'TABLEAU', title: 'Ranger le tableau', submitLabel: 'Ranger',
            body: `<div class="form-grid"><label>Où <select name="owner_type">${Object.entries(OWNERS).map(([k, l]) => `<option value="${k}" ${o.owner_type === k ? 'selected' : ''}>${OWNER_ICONS[k]} ${esc(i18n(l))}</option>`).join('')}</select></label>
                <label data-bd-ownerbox>Laquelle <select name="owner_id"></select></label><div data-bd-ownerpk hidden></div>
                <label class="span-2">Partie <small class="muted">(facultatif : pour avoir plusieurs tableaux, « Piste 1 », « Les témoins »…)</small><input name="part" value="${esc(o.part || '')}"></label></div>`,
            onOpen: d => {
                const t = d.querySelector('[name=owner_type]'), s = d.querySelector('[name=owner_id]'), box = d.querySelector('[data-bd-ownerbox]');
                const pkBox = d.querySelector('[data-bd-ownerpk]');
                const fill = () => { const pkKind = ['investigation', 'battue'].includes(t.value) ? t.value : '';
                    pkBox.hidden = !pkKind; pkBox.innerHTML = pkKind ? `<span class="pk-lab">Laquelle</span>${PKF({name: 'owner_pk', kind: pkKind, value: o.owner_type === pkKind ? Number(o.owner_id) || null : null})}` : ''; s.disabled = !!pkKind;
                    const rows = opts[t.value] || []; box.hidden = !t.value || !!pkKind; s.innerHTML = rows.map(r => `<option value="${r.id}" ${Number(o.owner_id) === Number(r.id) ? 'selected' : ''}>${esc(r.title || '#' + r.id)}</option>`).join('') || '<option value="">(aucune)</option>'; };
                t.addEventListener('change', fill); fill();
            },
            onSubmit: form => { o.owner_type = form.elements.owner_type.value; o.owner_id = Number((['investigation', 'battue'].includes(o.owner_type) ? form.elements.owner_pk : form.elements.owner_id)?.value) || 0; o.part = form.elements.part.value.trim(); if (o.owner_type && !o.owner_id) o.owner_type = ''; done(); },
        });
    }

    /* ═════════ Enquêtes → Tableaux : la galerie, ou un tableau ouvert ═════════ */
    const TEMPLATES = [
        ['blank', '⬜', 'Vide', 'Une toile libre.', () => []],
        ['clues', '📌', 'Mur d’indices', 'Fond de liège, une question au centre, des notes autour.', () => [{type: 'note', text: i18n('La question'), x: 300, y: 200, w: 240, h: 160, fill: '#ffd6a5', fs: 22, bold: true}, ...['Ce qu’on sait', 'Ce qui manque', 'Pistes', 'Sources à voir'].map((t, i) => ({type: 'note', text: i18n(t), x: [0, 600, 0, 600][i], y: [0, 0, 400, 400][i], w: 200, h: 160, fill: NOTE_COLORS[i + 1], fs: 18}))], 'cork'],
        ['mind', '🧠', 'Carte mentale', 'Une idée au centre, des branches.', () => { const c = {id: 'c', type: 'shape', shape: 'ellipse', text: i18n('Idée centrale'), x: 320, y: 220, w: 240, h: 130, fill: '#bde0fe', stroke: '#1d3557', sw: 2, fs: 22, bold: true}; const kids = [[0, 0], [700, 0], [0, 460], [700, 460]].map(([x, y], i) => ({id: 'k' + i, type: 'shape', shape: 'round', text: i18n('Branche {n}', {n: String(i + 1)}), x, y, w: 200, h: 90, fill: '#caffbf', stroke: '#2d6a4f', sw: 2, fs: 18})); return [c, ...kids, ...kids.map(k => ({type: 'line', from: 'c', to: k.id, points: [[0, 0], [0, 0]], color: '#555', sw: 2}))]; }],
        ['timeline', '🗓️', 'Frise', 'Une flèche du temps et des repères.', () => [{type: 'line', points: [[0, 300], [1400, 300]], color: '#111', sw: 4, arrowEnd: true}, ...[0, 1, 2, 3, 4].map(i => ({type: 'note', text: i18n('Date {n}', {n: String(i + 1)}), x: 40 + i * 280, y: i % 2 ? 340 : 120, w: 200, h: 140, fill: NOTE_COLORS[i % NOTE_COLORS.length], fs: 17}))]],
        ['family', '👪', 'Arbre à la main', 'Des cases pour une famille, à relier.', () => [{type: 'text', text: i18n('Arbre à la main'), x: 0, y: 0, w: 400, h: 40, fs: 28, bold: true}, ...[['Père', 100, 100], ['Mère', 420, 100], ['Enfant', 260, 330]].map(([t, x, y], i) => ({id: 'f' + i, type: 'shape', shape: 'round', text: i18n(t), x, y, w: 220, h: 90, fill: '#f1f1f1', stroke: '#444', sw: 2, fs: 18})), {type: 'line', from: 'f0', to: 'f2', points: [[0, 0], [0, 0]], color: '#444', sw: 2}, {type: 'line', from: 'f1', to: 'f2', points: [[0, 0], [0, 0]], color: '#444', sw: 2}]],
    ];
    async function newBoard(owner = {}) {
        if (ext.boardsPlusB?.newBoard) return ext.boardsPlusB.newBoard(owner, {TEMPLATES, api, go, uid, clone, personData, myTemplates, NOTE_COLORS}); // 🗂 13 modèles, ⚙️ gestionnaire (heritage-boards-plus-b.js)
        const mine = myTemplates();
        ext.openDialog({eyebrow: 'TABLEAUX', title: 'Nouveau tableau', submitLabel: 'Créer le tableau',
            body: `<div class="form-grid"><label class="span-2">Titre<input name="title" placeholder="Qui est le père de Marie ?" required></label>${owner.owner_type ? `<label class="span-2">Partie <small class="muted">(facultatif)</small><input name="part" placeholder="Piste 1, les témoins…"></label>` : ''}</div>
                <h4>Pour commencer</h4><div class="h-bd-templates">${TEMPLATES.map(([k, i, l, h], n) => `<label class="h-bd-tpl"><input type="radio" name="tpl" value="${k}" ${n ? '' : 'checked'}><span class="h-bd-tplicon">${i}</span><strong>${esc(i18n(l))}</strong><small>${esc(i18n(h))}</small></label>`).join('')}</div>
                ${mine.length ? `<h4>Mes modèles</h4><div class="h-bd-templates" data-bd-mytpl>${mine.map(t => `<label class="h-bd-tpl"><input type="radio" name="tpl" value="my:${esc(t.id)}"><span class="h-bd-tplicon">${esc(t.icon || '⭐')}</span><strong data-i18n-off>${esc(t.name)}</strong>${t.hint ? `<small data-i18n-off>${esc(t.hint)}</small>` : `<small>${esc(plural(t.items.length, 'élément'))}</small>`}<button type="button" class="h-bd-tpldel" data-bd-tpldel="${esc(t.id)}" title="${esc(i18n('Supprimer ce modèle'))}" aria-label="${esc(i18n('Supprimer ce modèle'))}">×</button></label>`).join('')}</div>` : '<p class="muted"><small>Pour faire tes propres modèles : dans un tableau, ⤓ Exporter → ⭐ En faire un modèle.</small></p>'}`,
            onOpen: d => d.querySelector('[data-bd-mytpl]')?.addEventListener('click', async e => { const x = e.target.closest('[data-bd-tpldel]'); if (!x) return; e.preventDefault(); const t = myTemplates().find(t0 => t0.id === x.dataset.bdTpldel); if (!t) return; const card = x.closest('.h-bd-tpl'), next = card.nextSibling, par = card.parentNode; A().undoLocalChange(i18n('Modèle « {name} » supprimé', {name: t.name}), [TPL_KEY], () => localStorage.setItem(TPL_KEY, JSON.stringify(myTemplates().filter(t0 => t0.id !== t.id))), w => { if (!par.isConnected) return; if (w === 'undo') par.insertBefore(card, next && next.parentNode === par ? next : null); else card.remove(); }); card.remove(); }),
            onSubmit: async form => {
                const title = form.elements.title.value.trim() || i18n('Tableau sans titre'), v = form.elements.tpl.value;
                let data;
                if (v.startsWith('my:')) {
                    const t = myTemplates().find(t0 => 'my:' + t0.id === v); if (!t) { toast(i18n('Modèle introuvable.'), 'error'); return false; }
                    // de nouveaux numéros pour les éléments (les traits et les groupes suivent)
                    const map = new Map(t.items.map(i => [i.id, uid()])), grp = new Map();
                    const its = t.items.map(i => ({...clone(i), id: map.get(i.id), ...(i.from ? {from: map.get(i.from) || ''} : {}), ...(i.to ? {to: map.get(i.to) || ''} : {}), ...(i.group ? {group: grp.get(i.group) || (grp.set(i.group, uid()), grp.get(i.group))} : {})}));
                    data = {items: its, bg: t.bg || 'dots', bgColor: t.bgColor, bgPattern: t.bgPattern, ...(t.bgFond ? {bgFond: t.bgFond} : {}), layers: t.layers || []};
                } else {
                    const tpl = TEMPLATES.find(t => t[0] === v) || TEMPLATES[0];
                    data = {items: tpl[4]().map((it, i) => ({id: it.id || uid(), z: i, w: 120, h: 80, x: 0, y: 0, ...it})), bg: tpl[5] || 'dots'};
                }
                data = ext.boardFonds?.forNew?.(data) || data; // 🧩 ⭐ le fond choisi pour les nouveaux tableaux
                const r = await api('save_board', {}, {method: 'POST', body: {title, part: form.elements.part?.value?.trim() || '', owner_type: owner.owner_type || '', owner_id: owner.owner_id || 0, data}});
                go(Number(r.result?.id || r.id));
            },
        });
    }
    function go(id) {
        const st = S();
        st.currentBoardId = Number(id) || 0; st.enquetesTab = 'tableaux'; st.currentInvestigationId = 0; st.currentBattueId = 0;
        // colonne de gauche comprise (onglet Tableaux), même si on était déjà dans Enquêtes
        if (st.module !== 'enquetes' || document.querySelector('.enquetes-tab-btn.is-active[data-enquetes-tab]')?.dataset.enquetesTab !== 'tableaux') return A().setModule('enquetes');
        ext.boards(++st.workspaceToken);
    }
    ext.openBoardById = go;
    ext.newBoard = owner => newBoard(owner); // « ＋ Nouveau tableau » d'ailleurs (raccourci de la barre du haut)
    ext.boardTemplatesKit = {TEMPLATES, api, go, uid, clone, personData, myTemplates, NOTE_COLORS}; // ⚙️ le gestionnaire des modèles, ouvert aussi des Réglages (heritage-boards-plus-b.js)
    // 🛠️ Listes → Outils de modification : les tableaux aussi (les dossiers d'un tableau restent dedans)
    ext.editToolsExtra = ext.editToolsExtra || [];
    ext.editToolsExtra.push({key: 'boards', icon: '🧩', label: 'Tableaux', what: 'tableau',
        load: async () => ((await api('boards', {owner_type: 'all'})).boards || []).map(r => ({id: r.id, name: r.title, date: r.updated_at, row: r,
            thumb: r.thumb ? `<img src="${r.thumb}" alt="">` : `<span class="h-et-ico">${esc(r.icon || '🧩')}</span>`,
            info: [`${OWNER_ICONS[r.owner_type] || '🧩'} ${r.owner_type ? (r.owner_label || i18n(OWNERS[r.owner_type])) : i18n('Libre')}`, r.part, r.status && r.status !== 'open' ? i18n(STATES[r.status]) : '', plural(r.item_count, 'élément')].filter(Boolean).join(' · ')})),
        open: id => go(id),
        create: () => newBoard(),
        rename: async (id, name) => { const r = ((await api('boards', {owner_type: 'all'})).boards || []).find(x => Number(x.id) === Number(id)); if (!r) throw new Error(i18n('Tableau introuvable.'));
            await api('save_board', {}, {method: 'POST', body: {id, title: name, icon: r.icon, color: r.color, owner_type: r.owner_type || '', owner_id: r.owner_id || 0, part: r.part || '', status: r.status}}); },
        remove: id => api('delete_board', {}, {method: 'POST', body: {id}}), createLabel: '＋ Nouveau tableau'});
    const STATES = {open: 'En cours', paused: 'En pause', closed: 'Terminé'};
    const cardHtml = r => `<div class="h-bd-cardwrap">${kioskOn() ? '' : `<button type="button" class="h-bd-del" data-bd-del="${r.id}" data-title="${esc(r.title)}" title="${esc(i18n('Supprimer ce tableau'))}">🗑</button>`}<button type="button" class="h-bd-card ${r.status && r.status !== 'open' ? 'is-' + r.status : ''}" data-bd-go="${r.id}"><span class="h-bd-thumb">${r.thumb ? `<img src="${r.thumb}" alt="">` : `<span>${esc(r.icon || '🧩')}</span>`}</span>
        <span class="h-bd-cardinfo"><strong data-i18n-off>${esc(r.title)}</strong><small>${OWNER_ICONS[r.owner_type] || '🧩'} ${r.owner_type ? (r.owner_label ? `<span data-i18n-off>${esc(r.owner_label)}</span>` : esc(i18n(OWNERS[r.owner_type]))) : esc(i18n('Libre'))}${r.part ? ` · <span data-i18n-off>${esc(r.part)}</span>` : ''}</small><small class="muted">${r.status && r.status !== 'open' ? `<span class="h-bd-state is-${r.status}">${esc(i18n(STATES[r.status]))}</span> · ` : ''}${esc(plural(r.item_count, 'élément'))}${Number(r.sub_count) ? ` · ${esc(plural(r.sub_count, 'dossier'))}` : ''}</small></span></button></div>`;
    /** ☰ Liste (« Liste | Fiches » de la colonne, retenu : « lcnda-view:enquetes-tableaux ») : une ligne par tableau (UI.listTableHtml) —
     *  rangement, partie, état, éléments, dossiers, modifié ; le nom ouvre ; ⋯ comme la fiche (🗑 Supprimer) ; pas de « Trier » : chaque colonne range à l'écran, retenu */
    const boardsTable = rows => window.LCNDA_UI.listTableHtml({label: 'Nom du tableau', cls: 'h-bd-ltab',
        cols: [{key: 'owner', label: 'Rangé dans', cls: 'is-wrap'}, {key: 'part', label: 'Partie', cls: 'is-opt'}, {key: 'status', label: 'État'}, {key: 'items', label: 'Éléments'}, {key: 'subs', label: 'Sous-dossiers', cls: 'is-opt'}, {key: 'updated', label: 'Modifié'}],
        items: rows.map(r => { const own = r.owner_type ? (r.owner_label || i18n(OWNERS[r.owner_type])) : i18n('Libre'), stt = i18n(STATES[r.status] || STATES.open), n = v => ({text: fmt(v), sort: Number(v || 0)});
            return {thumb: r.thumb ? `<img src="${esc(r.thumb)}" alt="" loading="lazy">` : `<span class="ui-card-ico">${esc(r.icon || '🧩')}</span>`, name: r.title || i18n('Tableau sans titre'), open: `data-bd-go="${r.id}"`, attrs: `data-bd-row="${r.id}"`, cls: r.status && r.status !== 'open' ? 'is-' + r.status : '',
                sub: [`${OWNER_ICONS[r.owner_type] || '🧩'} ${own}`, r.part || '', r.status && r.status !== 'open' ? stt : '', plural(r.item_count, 'élément')].filter(Boolean).join(' · '),
                menu: kioskOn() ? [] : [`<button type="button" data-bd-del="${r.id}" data-title="${esc(r.title)}">🗑 ${esc(i18n('Supprimer'))}</button>`],
                cells: {owner: {html: `${OWNER_ICONS[r.owner_type] || '🧩'} <span data-i18n-off>${esc(own)}</span>`, sort: own}, part: {html: r.part ? `<span data-i18n-off>${esc(r.part)}</span>` : '', sort: r.part || ''},
                    status: {html: window.LCNDA_UI.badge ? window.LCNDA_UI.badge(stt, r.status === 'closed' ? 'grey' : r.status === 'paused' ? 'yellow' : 'blue') : esc(stt), sort: stt},
                    items: n(r.item_count), subs: n(r.sub_count), updated: window.LCNDA_UI.listTableDate(r.updated_at)}}; })});
    ext.boards = async token => {
        const st = S(), ws = A().$('#workspace');
        if (st.currentBoardId) {
            ws.innerHTML = '<div class="h-board-host"></div>';
            await openBoard(st.currentBoardId, ws.querySelector('.h-board-host'));
            return;
        }
        let data; try { data = await api('boards', {owner_type: st.boardsFilter || 'all', q: st.boardsQ || '', status: st.boardsStatus && st.boardsStatus !== 'all' ? st.boardsStatus : undefined}); } catch (error) { toast(error.message, 'error'); return; }
        if (token !== st.workspaceToken || st.module !== 'enquetes') return;
        const rows = data.boards || [], UIx = window.LCNDA_UI || {}, asList = !!UIx.listTableHtml && UIx.viewOf?.('enquetes-tableaux', 'cards') === 'list';
        ws.innerHTML = `<section class="page h-boards"><header class="page-header"><div><span class="eyebrow">ENQUÊTES</span><h2>Tableaux</h2><p>Une toile libre, comme un grand tableau de liège : on y pose des notes, des formes, des flèches, des dessins, des photos, des sons, des PDF, des fiches, des écrans de l’app… Chaque tableau peut être libre ou rangé dans une enquête, une battue ou un projet de l’Atelier.</p></div><div class="page-actions">${kioskOn() ? '' : '<button type="button" class="button" data-bd-new>＋ Nouveau tableau</button>'}</div></header>
            ${rows.length ? (asList ? boardsTable(rows) : `<div class="h-bd-grid">${rows.map(cardHtml).join('')}</div>`) : (st.boardsQ || (st.boardsFilter && st.boardsFilter !== 'all') ? A().emptyState({icon: '🔍', text: 'Aucun tableau ici.'}) : A().emptyState({icon: '🧩', text: 'Aucun tableau pour l’instant', hint: 'Vide, mur d’indices, carte mentale, frise…', action: kioskOn() ? null : {label: '＋ Nouveau tableau', attrs: 'data-bd-new'}}))}</section>`;
        if (asList) UIx.listTableSort?.(ws.querySelector('.h-boards'), {key: 'enquetes-tableaux'});
        ext.boardsPlusA?.listShown?.(ws, st); // 🔎 chercher dans tout le contenu des tableaux (heritage-boards-plus-a.js)
        ws.querySelectorAll('[data-bd-new]').forEach(b => b.addEventListener('click', () => newBoard()));
        ws.querySelectorAll('[data-bd-go]').forEach(x => x.addEventListener('click', () => go(Number(x.dataset.bdGo))));
    };
    ext.boardsSidebar = (content, footer, tabs, signal) => {
        const st = S();
        content.innerHTML = `${tabs}<p class="enquetes-tab-help">Des toiles libres pour chercher, relier, montrer : notes, flèches, photos, sons, fiches…</p>
            <div class="search-box"><label for="boards-search">Rechercher un tableau</label><div data-bd-search>${window.LCNDA_UI?.searchField ? '' : `<input id="boards-search" type="search" value="${esc(st.boardsQ || '')}" placeholder="Chercher… (titre, partie)">`}</div></div>
            <div class="enq-bar ui-ltab-seg" data-bd-viewbar></div>
            <div class="side-menu">${[['all', '01', 'Tous'], ['free', '02', 'Libres'], ['investigation', '03', 'Dans une enquête'], ['battue', '04', 'Dans une battue'], ['atelier_project', '05', 'Dans l’Atelier']].map(([v, i, l]) => `<button class="side-menu-item ${(st.boardsFilter || 'all') === v ? 'is-active' : ''}" data-bd-filter="${v}"><span class="side-number">${i}</span>${esc(i18n(l))}</button>`).join('')}</div>
            <div class="side-menu h-bd-statusmenu">${[['all', 'É1', 'Tous les états'], ['open', 'É2', 'En cours'], ['paused', 'É3', 'En pause'], ['closed', 'É4', 'Terminés']].map(([v, i, l]) => `<button class="side-menu-item ${(st.boardsStatus || 'all') === v ? 'is-active' : ''}" data-bd-status="${v}"><span class="side-number">${i}</span>${esc(i18n(l))}</button>`).join('')}</div>`;
        footer.innerHTML = kioskOn() ? '' : '<button class="button small" id="new-board">＋ Nouveau tableau</button>';
        footer.querySelector('#new-board')?.addEventListener('click', () => newBoard());
        // ☰ Liste | ▦ Fiches des tableaux (retenu : « lcnda-view:enquetes-tableaux », comme les autres listes)
        const vb = content.querySelector('[data-bd-viewbar]');
        if (window.LCNDA_UI?.viewToggle && window.LCNDA_UI?.listTableHtml) vb.appendChild(window.LCNDA_UI.viewToggle({key: 'enquetes-tableaux', dflt: 'cards', what: 'tableaux', onChange: () => { st.currentBoardId = 0; ext.boards(++st.workspaceToken); }})); else vb.remove();
        content.addEventListener('click', e => { const s0 = e.target.closest('[data-bd-status]'); if (s0) { st.boardsStatus = s0.dataset.bdStatus; st.currentBoardId = 0; content.querySelectorAll('[data-bd-status]').forEach(x => x.classList.toggle('is-active', x === s0)); ext.boards(++st.workspaceToken); return; } }, {signal});
        content.addEventListener('click', e => { const f = e.target.closest('[data-bd-filter]'); if (f) { st.boardsFilter = f.dataset.bdFilter; st.currentBoardId = 0; content.querySelectorAll('[data-bd-filter]').forEach(x => x.classList.toggle('is-active', x === f)); ext.boards(++st.workspaceToken); } }, {signal});
        // C1 : la case de recherche commune (loupe, ×, Échap vide, « / » pour y aller)
        const slot = content.querySelector('[data-bd-search]'), UIx = window.LCNDA_UI;
        if (UIx?.searchField) { const f = UIx.searchField({placeholder: i18n('Chercher… (titre, partie)'), value: st.boardsQ || '', label: i18n('Rechercher un tableau')}); f.input.id = 'boards-search'; slot.appendChild(f); }
        let t = 0; content.querySelector('#boards-search').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { if (st.boardsQ === e.target.value) return; st.boardsQ = e.target.value; st.currentBoardId = 0; ext.boards(++st.workspaceToken); }, 300); });
    };

    /* ═════════ Dans une enquête, une battue, un projet : ses tableaux ═════════ */
    async function fillHost(box) {
        box.dataset.bdFilled = '1';
        const owner_type = box.dataset.boardOwner, owner_id = Number(box.dataset.boardKey);
        // ses tableaux, et ceux qui lui sont associés depuis un autre rangement
        let rows = []; try { rows = (await api('boards_linked', {kind: owner_type, id: owner_id})).boards || []; } catch (_) {}
        box.innerHTML = `<section class="h-bd-host"><div class="h-panel-head"><h3>🧩 Tableaux <small class="muted">${rows.length || ''}</small></h3><span class="h-bd-hostacts"><button type="button" class="button small secondary" data-bd-hostadd>${esc(i18n('＋ Un tableau existant…'))}</button> <button type="button" class="button small secondary" data-bd-hostnew>＋ Nouveau tableau ici</button></span></div>
            ${rows.length ? `<div class="h-bd-grid is-small">${rows.map(cardHtml).join('')}</div>` : '<p class="muted">Un tableau libre pour cette recherche : notes, flèches, photos, fiches… Tu peux en faire plusieurs (une « partie » chacun).</p>'}</section>`;
        box.querySelector('[data-bd-hostnew]').addEventListener('click', () => newBoard({owner_type, owner_id}));
        // ＋ un tableau existant : il garde son rangement et apparaît aussi ici (une association, comme « Associer à… » dans le tableau) ; ↶ la retire
        box.querySelector('[data-bd-hostadd]').addEventListener('click', async e => {
            const btn = e.currentTarget; let all = []; try { all = (await api('boards', {owner_type: 'all'})).boards || []; } catch (err) { toast(err.message, 'error'); return; }
            const here = new Set(rows.map(r => Number(r.id))), list = all.filter(b => !here.has(Number(b.id)));
            if (!list.length) { toast(i18n('Pas d’autre tableau à ajouter.')); return; }
            const label = (document.querySelector('#workspace .page-header h1, #workspace .page-header h2, #workspace h1')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160);
            window.LCNDA_UI?.menuAt?.(btn, list.slice(0, 60).map(b => ({icon: b.icon || '🧩', label: b.title || i18n('Tableau', {ctx: 'enquete'}), help: b.part || '', run: async () => {
                try {
                    const nb = await api('board', {id: b.id}), links = [...(nb.data?.links || [])];
                    if (links.some(l => l.kind === owner_type && Number(l.id) === owner_id)) { toast(i18n('Déjà associé.')); return; }
                    const body = d => ({id: nb.id, title: nb.title, icon: nb.icon, color: nb.color, status: nb.status, owner_type: nb.owner_type || '', owner_id: nb.owner_id || 0, part: nb.part || '', data: d});
                    await api('save_board', {}, {method: 'POST', body: body({...nb.data, links: [...links, {kind: owner_type, id: owner_id, label, part: ''}]})});
                    const refill = () => { delete box.dataset.bdFilled; fillHost(box); };
                    refill();
                    (A().undoToast || ((m) => toast(m)))(i18n('Tableau « {t} » ajouté ici.', {t: nb.title}), {icon: '🧩', undo: async () => { const cur = await api('board', {id: nb.id}); await api('save_board', {}, {method: 'POST', body: body({...cur.data, links: (cur.data?.links || []).filter(l => !(l.kind === owner_type && Number(l.id) === owner_id))})}); refill(); }});
                } catch (err) { toast(err.message, 'error'); }
            }})), {title: i18n('Ajouter un tableau existant')});
        });
        box.querySelectorAll('[data-bd-go]').forEach(x => x.addEventListener('click', () => go(Number(x.dataset.bdGo))));
    }
    const placeHosts = () => {
        const ws = document.getElementById('workspace'); if (!ws) return;
        // enquête et projet : à côté de leurs recueils ; battue : sous son en-tête
        ws.querySelectorAll('[data-rc-host][data-rc-type="investigation"], [data-rc-host][data-rc-type="atelier_project"]').forEach(rc => {
            const type = rc.dataset.rcType, key = rc.dataset.rcKey;
            if (!rc.parentElement.querySelector(`:scope > [data-board-host][data-board-key="${CSS.escape(key)}"]`)) rc.insertAdjacentHTML('beforebegin', `<div data-board-host data-board-owner="${type}" data-board-key="${esc(key)}"></div>`);
        });
        const bat = ws.querySelector('.battue-detail');
        if (bat && S().currentBattueId && !bat.querySelector('[data-board-host]')) bat.querySelector(':scope > header')?.insertAdjacentHTML('afterend', `<div data-board-host data-board-owner="battue" data-board-key="${Number(S().currentBattueId)}"></div>`);
        ws.querySelectorAll('[data-board-host]:not([data-bd-filled])').forEach(fillHost);
    };
    let hostT = 0;
    new MutationObserver(() => { clearTimeout(hostT); hostT = setTimeout(placeHosts, 120); }).observe(document.documentElement, {childList: true, subtree: true});

    /* ═════════ Listes : Enquêtes, Battues, Projets de l'Atelier, Tableaux ═════════ */
    const STATUS = {open: 'En cours', paused: 'En pause', closed: 'Terminée', active: 'En cours', done: 'Terminé', archived: 'Archivé', promising: 'Prometteuse'};
    const listPage = async (token, kind) => {
        const st = S();
        const conf = {
            investigations_list: ['Enquêtes', 'investigations', [['Enquête', r => `<button type="button" class="table-link" data-bd-inv="${r.id}">${esc(r.title)}</button>`, r => r.title], ['Personne', r => r.person_id ? `<button type="button" class="table-link" data-h-person="${r.person_id}">${esc(r.person)}</button>` : '', r => r.person], ['État', r => esc(i18n(STATUS[r.status] || r.status)), r => r.status], ['Pistes', r => fmt(r.items) + (Number(r.promising) ? ` <small class="muted">${esc(i18n('({n} prometteuses)', {n: fmt(r.promising)}))}</small>` : ''), r => Number(r.items)], ['Médias', r => fmt(r.media), r => Number(r.media)], ['Tableaux', r => fmt(r.boards), r => Number(r.boards)], ['Modifiée', r => window.LCNDA_UI?.when?.(r.updated_at) || '', r => r.updated_at]]],
            battues_list: ['Battues', 'battues', [['Battue', r => `<button type="button" class="table-link" data-bd-bat="${r.id}">${esc(r.title)}</button>`, r => r.title], ['Cherché', r => esc([r.target_type, r.target_text].filter(Boolean).join(' · ')), r => r.target_type], ['État', r => esc(i18n(STATUS[r.status] || r.status)), r => r.status], ['Communes faites', r => `${fmt(r.done)} / ${fmt(r.communes)}`, r => Number(r.done)], ['Recherches', r => fmt(r.searches), r => Number(r.searches)], ['Tableaux', r => fmt(r.boards), r => Number(r.boards)], ['Modifiée', r => window.LCNDA_UI?.when?.(r.updated_at) || '', r => r.updated_at]]],
            atelier_list: ['Projets de l’Atelier', 'atelier', [['Projet', r => `<button type="button" class="table-link" data-bd-ate="${r.id}">${esc((r.icon || '📚') + ' ' + r.title)}</button>`, r => r.title], ['Sorte', r => esc(r.kind), r => r.kind], ['État', r => esc(i18n(STATUS[r.status] || r.status)), r => r.status], ['Éléments', r => fmt(r.items), r => Number(r.items)], ['Dossiers', r => fmt(r.folders), r => Number(r.folders)], ['Échéance', r => esc(r.deadline || ''), r => r.deadline], ['Tableaux', r => fmt(r.boards), r => Number(r.boards)]]],
        }[kind];
        let rows;
        if (kind === 'boards_list') { try { rows = (await api('boards', {owner_type: 'all'})).boards || []; } catch (e) { toast(e.message, 'error'); return; } }
        else { try { rows = (await api('research_lists', {kind: conf[1]})).rows || []; } catch (e) { toast(e.message, 'error'); return; } }
        if (token !== st.workspaceToken || st.module !== 'listes') return;
        const colsFr = kind === 'boards_list' ? [['Tableau', r => `<button type="button" class="table-link" data-bd-go="${r.id}">${esc((r.icon || '🧩') + ' ' + r.title)}</button>`, r => r.title], ['Rangé dans', r => `${OWNER_ICONS[r.owner_type] || '🧩'} ${esc(r.owner_type ? r.owner_label || i18n(OWNERS[r.owner_type]) : i18n('Libre'))}`, r => r.owner_label], ['Partie', r => esc(r.part), r => r.part], ['Éléments', r => fmt(r.item_count), r => Number(r.item_count)], ['Dossiers', r => fmt(r.sub_count), r => Number(r.sub_count)], ['Modifié', r => window.LCNDA_UI?.when?.(r.updated_at) || '', r => r.updated_at]] : conf[2];
        const cols = colsFr.map(c => [i18n(c[0], c[0] === 'Tableau' ? {ctx: 'enquete'} : undefined), ...c.slice(1)]); // 🌐 les titres des colonnes dans la langue choisie (colsFr : pour reconnaître les dates)
        const title = kind === 'boards_list' ? 'Tableaux' : conf[0];
        st.bdListSort = st.bdListSort || {};
        // H10 : la barre commune (🔍 Chercher · Filtrer ▾ · Liste | Fiches · Trier), retenue pour chaque liste ; la liste se redessine seule
        const UI = window.LCNDA_UI, KEY = `listes:${kind}`, all = rows;
        const fold = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        const open = r => kind === 'boards_list' ? `data-bd-go="${r.id}"` : kind === 'investigations_list' ? `data-bd-inv="${r.id}"` : kind === 'battues_list' ? `data-bd-bat="${r.id}"` : `data-bd-ate="${r.id}"`;
        const strip = h => String(h ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
        const icon = r => kind === 'boards_list' ? (r.thumb ? `<img src="${esc(r.thumb)}" alt="">` : `<span class="ui-card-ico">${esc(r.icon || '🧩')}</span>`) : `<span class="ui-card-ico">${esc(kind === 'atelier_list' ? (r.icon || '📚') : kind === 'battues_list' ? '🔦' : '🔍')}</span>`;
        const dateCol = colsFr.findIndex(c => /^Modifi|^Échéance/.test(c[0]));
        const item = r => ({thumb: icon(r), name: r.title || i18n('Sans titre'), open: open(r), lines: [cols.slice(1).map((c, k) => { const t = k + 1 === dateCol ? '' : strip(c[1](r)); return t && /^\d/.test(t) ? i18n('{what} : {value}', {what: c[0], value: t}) : t; }).filter(Boolean).join(' · ')], date: dateCol >= 0 && strip(cols[dateCol][1](r)) ? i18n('{what} : {value}', {what: cols[dateCol][0], value: strip(cols[dateCol][1](r))}) : ''});
        const num = i => all.some(r => typeof cols[i][2](r) === 'number');
        const sortOptions = [['-1:1', i18n('Dans l’ordre de départ')], ...cols.flatMap(([h], i) => /^Modifi|^Échéance/.test(colsFr[i][0]) ? [[`${i}:-1`, i18n('{col} : les plus récents', {col: h})], [`${i}:1`, i18n('{col} : les plus anciens', {col: h})]] : num(i) ? [[`${i}:-1`, i18n('{col} : du plus grand au plus petit', {col: h})], [`${i}:1`, i18n('{col} : du plus petit au plus grand', {col: h})]] : [[`${i}:1`, i18n('{col} : A → Z', {col: h})], [`${i}:-1`, i18n('{col} : Z → A', {col: h})]])];
        const groupOf = r => kind === 'boards_list' ? String(r.owner_type || '') : String(r.status || '');
        const groupLabel = g => kind === 'boards_list' ? `${OWNER_ICONS[g] || '🧩'} ${i18n(g ? OWNERS[g] || g : 'Libre')}` : (i18n(STATUS[g] || g || '—'));
        const groups = [...new Set(all.map(groupOf))];
        const old = st.bdListSort[kind];
        const ws = A().$('#workspace');
        // K5 : l'en-tête commun (icône du menu, une phrase d'aide) ; le nombre va dans la barre H10
        const HEAD = {boards_list: ['🧩', 'Tous les tableaux : ceux des enquêtes, des battues, des projets, et les tableaux libres.'], atelier_list: ['📚', 'Les projets de l’Atelier de recherche, avec leur état et leur échéance.'], investigations_list: ['🔍', 'Toutes les enquêtes, avec leurs pistes et leurs tableaux.'], battues_list: ['🔦', 'Toutes les battues, commune par commune.']}[kind] || ['📋', ''];
        const NOUN = {boards_list: ['tableau', 'tableaux'], atelier_list: ['projet', 'projets'], investigations_list: ['enquête', 'enquêtes'], battues_list: ['battue', 'battues']}[kind] || ['ligne', 'lignes'];
        ws.innerHTML = `<section class="page">${UI.pageHeader({icon: HEAD[0], title: i18n(title), help: HEAD[1] ? i18n('{help} Un clic sur un titre l’ouvre ; un clic sur une colonne trie.', {help: i18n(HEAD[1])}) : i18n('Un clic sur un titre l’ouvre ; un clic sur une colonne trie.')})}
            ${all.length ? '<div data-bd-bar></div>' : ''}<div data-bd-body></div></section>`;
        const body = ws.querySelector('[data-bd-body]');
        const bar = all.length ? UI.listBar({key: KEY, search: {placeholder: i18n(kind === 'boards_list' ? 'Chercher un tableau… (titre, enquête, battue)' : kind === 'battues_list' ? 'Chercher une battue… (titre, commune, personne)' : kind === 'atelier_list' ? 'Chercher un projet… (titre, sorte)' : 'Chercher une enquête… (titre, personne)')},
            filters: groups.length > 1 ? [{id: 'group', label: i18n(kind === 'boards_list' ? 'Rangé dans' : 'État'), type: 'check', options: groups.map(g => [g, groupLabel(g)])}] : [],
            view: {what: 'lignes', onChange: () => paint()}, sort: {options: sortOptions, value: old ? `${old.i}:${old.i < 0 ? 1 : old.dir}` : '-1:1'},
            onChange: (b, {what}) => { if (what !== 'view') paint(); }}) : null;
        if (bar) ws.querySelector('[data-bd-bar]').replaceWith(bar);
        const paint = () => {
            if (!body.isConnected) return;
            const b = bar ? bar.state : {q: '', filters: {}, sort: '-1:1', view: 'list'}, q = fold(b.q).trim(), want = b.filters.group || [];
            const [si, sd] = String(b.sort || '-1:1').split(':').map(Number);
            st.bdListSort[kind] = {i: si, dir: sd || 1};
            let list = all.filter(r => (!q || fold(cols.map(c => strip(c[1](r))).join(' ')).includes(q)) && (!want.length || want.includes(groupOf(r))));
            if (si >= 0 && cols[si]) { const f = cols[si][2]; list = [...list].sort((a, c) => { const x = f(a), y = f(c); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'fr')) * (sd || 1); }); }
            bar?.setCount(list.length !== all.length ? i18n('{n} sur {total}', {n: A().plural(list.length, NOUN[0], NOUN[1]), total: fmt(all.length)}) : A().plural(list.length, NOUN[0], NOUN[1]));
            body.innerHTML = list.length && b.view === 'cards' && UI?.cardsHtml ? UI.cardsHtml(list.map(item)) : list.length ? `<div class="data-table-wrap"><table class="data-table"><thead><tr>${cols.map(([h], i) => `<th><button type="button" data-bd-sort="${i}">${esc(h)}${si === i ? (sd > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead><tbody>${list.map(r => `<tr>${cols.map(c => `<td>${c[1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
                : all.length ? A().emptyState({icon: '🔍', text: i18n('Rien ne correspond à ta recherche'), hint: i18n('Change les mots cherchés ou retire un filtre.')}) : A().emptyState({icon: '🧩', text: i18n(kind === 'boards_list' ? 'Aucun tableau pour l’instant' : 'Rien pour l’instant'), hint: i18n('Les tableaux se créent dans Enquêtes → Tableaux.')});
            A().bindTableLinks?.();
            body.querySelectorAll('[data-bd-sort]').forEach(x => x.addEventListener('click', () => { const i = Number(x.dataset.bdSort), v = `${i}:${si === i ? -(sd || 1) : 1}`; if (bar?.select) { bar.select.value = v; bar.select.dispatchEvent(new Event('change')); } }));
            body.querySelectorAll('[data-bd-go]').forEach(x => x.addEventListener('click', () => go(Number(x.dataset.bdGo))));
            body.querySelectorAll('[data-bd-inv]').forEach(x => x.addEventListener('click', () => { Object.assign(st, {enquetesTab: 'enquetes', currentBattueId: 0, currentInvestigationId: Number(x.dataset.bdInv)}); A().setModule('enquetes'); }));
            body.querySelectorAll('[data-bd-bat]').forEach(x => x.addEventListener('click', () => { Object.assign(st, {enquetesTab: 'battue', currentInvestigationId: 0, currentBattueId: Number(x.dataset.bdBat)}); A().setModule('enquetes'); }));
            body.querySelectorAll('[data-bd-ate]').forEach(x => x.addEventListener('click', () => { st.atelier = {...(st.atelier || {}), project: Number(x.dataset.bdAte), sel: []}; Object.assign(st, {enquetesTab: 'atelier', currentInvestigationId: 0, currentBattueId: 0}); A().setModule('enquetes'); }));
        };
        paint();
    };
    for (const k of ['investigations_list', 'battues_list', 'atelier_list', 'boards_list']) ext.lists[k] = token => listPage(token, k);
    // bloc de la fiche d'une personne : les tableaux qui lui sont associés
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks.boards = (index, detail) => {
        const list = detail.heritage?.boards || [];
        if (!list.length) return '';
        return A().card(index, '🧩 Tableaux', list.length, `<div class="h-bd-grid is-small h-bd-personblock">${list.map(r => cardHtml({...r, part: [r.part, ...(r.parts || [])].filter((v, i, a) => v && a.indexOf(v) === i).join(' · ')}).replace('class="h-bd-del"', 'class="h-bd-del" hidden')).join('')}</div>`, 'span-12');
    };
    document.addEventListener('click', e => {
        const g2 = e.target.closest?.('[data-bd-goto-board]'); if (g2) { go(Number(g2.dataset.bdGotoBoard)); return; }
        const g = e.target.closest?.('.h-bd-personblock [data-bd-go]'); if (!g) return;
        go(Number(g.dataset.bdGo));
    });
    ext.boardsInternals = {shapePath, smooth, tableValues, drawSvg, ribbon}; // pour les essais
})();
