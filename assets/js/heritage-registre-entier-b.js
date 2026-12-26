/* LCNDA — 📚 « Tout un registre », la suite de heritage-registre-entier.js : la photo et la zone de chaque nom (zoom, déplacer, redessiner,
 * lignes d'écriture repérées quand personne n'a donné les zones), vérifier nom par nom, « Peut-être ta fiche ? », le tableau plus récent
 * comparé ligne à ligne, et les corrections rendues (texte, Excel, CSV). Même moteur, mêmes gestes que la maquette validée.
 * Une zone est une bande : quatre points au milieu de l'écriture et une demi-hauteur ; en % dans la base, en points de l'image ici. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, X = ext.registreEntier; if (!X) return;
    const {M, O, T, H, esc, nb, pl, RO, api, post, val, live, photosDe, relie, prise, source, $, qa, tour} = X;
    const A = () => window.LCNDA_APP || {}, SH = () => window.LCNDA_SHEET, NOMS = X.NOMS, MAIN = X.MAIN;
    const bt = (a, t, cls = 'small secondary', more = '') => `<button type="button" class="button ${cls}" ${a}${more}>${t}</button>`;

    /* ═════════ les zones ═════════ */
    /** une zone reçue en % passe en points dès que sa photo est ouverte (et repasse en % pour être gardée) */
    function enPoints(k, W, HH) {
        const R = X.R, f = z => { if (z?.p) { z.h = z.h / 100 * HH; z.q = z.q.map((v, i) => v / 100 * (i % 2 ? HH : W)); delete z.p; } };
        R.dim.set(k, [W, HH]); (R.pos[k] || []).forEach(f); for (const [id, z] of R.zfix) if (id.startsWith(k + '|')) f(z);
    }
    /** celles qu'on garde : données avec le tableau, ou dessinées par l'utilisateur */
    const zones = k => { const R = X.R, out = []; if (R.fit > .5) for (const e of R.pos[k] || []) if (!R.off.has(e.l) && !R.zfix.has(k + '|' + e.l)) out.push(e); for (const [id, z] of R.zfix) if (z && id.startsWith(k + '|') && !R.off.has(z.l)) out.push(z); return out; };
    const zoneSure = (k, i) => { const R = X.R, id = k + '|' + i; if (R.zfix.has(id)) return R.zfix.get(id); return R.fit > .5 ? (R.pos[k] || []).find(e => e.l === i) || null : null; };
    const zoneOf = (k, i) => (k && i ? zoneSure(k, i) || (X.R.zfix.has(k + '|' + i) ? null : X.R.prop.get(k)?.zones.find(z => z.l === i) || null) : null);
    const ordre = i => { const x = X.R.orig.get(i); return x?.n ?? i; };
    const nomsDe = k => [...new Set([...(X.R.lk.by.get(k) || []), ...zones(k).map(z => z.l)])].filter(i => !X.R.off.has(i) && X.R.orig.has(i)).sort((a, b) => ordre(a) - ordre(b));
    X.zoneOf = zoneOf;

    /* personne n'a donné les zones : on cherche les lignes d'écriture (le découpage de l'Atelier de transcription), et chaque nom reçoit la sienne,
     * dans l'ordre. Ce n'est qu'une proposition (en pointillé) : elle n'est gardée que si l'utilisateur le dit. */
    function repere(k) {
        const R = X.R, L = window.LCNDA_LIGNES; if (RO() || !L?.segment || R.prop.has(k) || !V.im) return;
        const noms = nomsDe(k), ids = noms.filter(i => !R.zfix.has(k + '|' + i) && !zoneSure(k, i)); if (ids.length < 2 || ids.length < noms.length * .5) return;
        const im = V.im; R.prop.set(k, {zones: []});
        setTimeout(() => {
            if (V.im !== im || X.R !== R) { R.prop.delete(k); return; }
            let B = []; try { const g = L.grayOf(im, 1600); B = L.segment(g.gray, g.w, g.h).bands.map(b => ({x: b.x / g.k, y: b.y / g.k, w: b.w / g.k, h: b.h / g.k})); } catch (_) { return; }
            const med = l => [...l].sort((a, b) => a - b)[l.length >> 1] || 0, mh = med(B.map(b => b.h)); B = B.filter(b => b.h > mh * .45 && b.h < mh * 2.6 && b.w > im.width * .12).sort((a, b) => a.y - b.y); if (B.length < 2) return;
            const n = ids.length; let s = 0;
            if (B.length > n) { let top = Infinity; for (let a = 0; a + n <= B.length; a++) { const y = B.slice(a, a + n).map(b => b.y + b.h / 2), g = y.slice(1).map((v, i) => v - y[i]), m = med(g) || 1, c = g.reduce((t, v) => t + Math.abs(v - m) / m, 0) / Math.max(1, g.length) - a * .004; if (c < top) { top = c; s = a; } } } // le titre et l'en-tête sont en haut
            else if (B.length < n) { const a = B[0], z = B[B.length - 1], p = (z.y - a.y) / (n - 1); B = ids.map((_, i) => ({x: a.x, y: a.y + p * i, w: Math.max(a.w, z.w), h: Math.min(mh, p * .9)})); }
            R.prop.set(k, {ids, B, s, zones: []}); placer(k); if (V.k === k && X.R === R) { const z = zoneOf(k, R.sel); if (z && O.zoom) vers(z); else paint(); loupe(); outils(); liste(); }
        }, 30);
    }
    function placer(k) { const p = X.R.prop.get(k); p.zones = p.ids.map((l, i) => { const b = p.B[i + p.s]; if (!b) return null; const m = b.y + b.h / 2; return {l, h: b.h * .56, q: [b.x, m, b.x + b.w / 3, m, b.x + b.w * 2 / 3, m, b.x + b.w, m], prop: 1}; }).filter(Boolean); }

    /* ═════════ la photo ═════════ */
    const V = X.V = {k: null, im: null, s: 1, x: 0, y: 0, mode: '', hold: null, pts: new Map(), z: null, R: null, rate: ''};
    let cv = null, ctx = null, vue = null;
    const css = n => getComputedStyle(cv).getPropertyValue(n).trim() || '#fff';
    function bord(z, m = 0) { // le tour d'une zone : ses quatre points, épaissis de sa demi-hauteur
        const q = z.q, h = z.h * (1 + m / 100), a = Math.atan2(q[7] - q[1], q[6] - q[0]), dx = -Math.sin(a) * h, dy = Math.cos(a) * h, u = Math.cos(a) * h * .35, v = Math.sin(a) * h * .35, P = [[q[0] - u, q[1] - v], [q[2], q[3]], [q[4], q[5]], [q[6] + u, q[7] + v]];
        return [...P.map(p => [p[0] - dx, p[1] - dy]), ...P.reverse().map(p => [p[0] + dx, p[1] + dy])];
    }
    const trace = P => { ctx.beginPath(); P.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.closePath(); };
    function size() { const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return d; }
    const fitS = () => Math.min(cv.clientWidth / V.im.width, cv.clientHeight / V.im.height) || .01;
    function entier() { if (!V.im) return; V.s = fitS(); V.x = (cv.clientWidth - V.im.width * V.s) / 2; V.y = (cv.clientHeight - V.im.height * V.s) / 2; clamp(); paint(); }
    function vers(z) { if (!V.im) return; const x = z.q.filter((_, i) => !(i % 2)), y = z.q.filter((_, i) => i % 2), w = Math.max(...x) - Math.min(...x), cx = (Math.max(...x) + Math.min(...x)) / 2, cy = (Math.max(...y) + Math.min(...y)) / 2; V.s = Math.max(fitS(), Math.min(cv.clientWidth * .72 / Math.max(w, 1), fitS() * 4)); V.x = cv.clientWidth / 2 - cx * V.s; V.y = cv.clientHeight / 2 - cy * V.s; clamp(); paint(); }
    function clamp() { const W = V.im.width * V.s, HH = V.im.height * V.s, a = cv.clientWidth, b = cv.clientHeight; V.x = W < a ? (a - W) / 2 : Math.min(0, Math.max(a - W, V.x)); V.y = HH < b ? (b - HH) / 2 : Math.min(0, Math.max(b - HH, V.y)); cv.style.touchAction = V.mode || V.s > fitS() * 1.02 ? 'none' : 'pan-y'; }
    function paint() {
        if (!cv?.isConnected || !cv.clientWidth) return; const R = X.R, d = size(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = css('--paper'); ctx.fillRect(0, 0, cv.width, cv.height);
        if (!V.im) { ctx.fillStyle = css('--muted'); ctx.font = `700 ${15 * d}px sans-serif`; ctx.textAlign = 'center'; if (V.k) ctx.fillText(V.rate || T('Ouverture de la photo…'), cv.width / 2, cv.height / 2, cv.width - 20 * d); return; }
        ctx.setTransform(V.s * d, 0, 0, V.s * d, V.x * d, V.y * d); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(V.im, 0, 0); const px = 1 / V.s, z = V.z || zoneOf(V.k, R.sel);
        if (O.noms || !z) for (const e of zones(V.k)) if (e !== z) { trace(bord(e, O.marge)); ctx.lineWidth = 1.5 * px; ctx.strokeStyle = '#055dff'; ctx.stroke(); }
        const P = R.prop.get(V.k); if (P?.zones.length && (O.noms || z?.prop)) { ctx.setLineDash([7 * px, 5 * px]); for (const e of P.zones) if (e !== z && !R.zfix.has(V.k + '|' + e.l)) { trace(bord(e, O.marge)); ctx.lineWidth = 1.5 * px; ctx.strokeStyle = '#055dff'; ctx.stroke(); } ctx.setLineDash([]); }
        if (z) {
            const B = bord(z, O.marge);
            if (O.montre === 'sombre') { ctx.beginPath(); ctx.rect(0, 0, V.im.width, V.im.height); B.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.closePath(); ctx.fillStyle = 'rgba(8,8,8,.62)'; ctx.fill('evenodd'); }
            if (O.montre === 'surligne') { trace(B); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = O.couleur; ctx.globalAlpha = .55; ctx.fill(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
            if (z.prop) ctx.setLineDash([9 * px, 6 * px]); trace(B); ctx.lineWidth = (O.montre === 'cadre' ? 5 : 2.5) * px; ctx.strokeStyle = O.montre === 'cadre' ? O.couleur : '#080808'; ctx.stroke(); ctx.setLineDash([]);
            if (V.mode === 'bouge') for (const p of poignees(z)) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#080808'; ctx.lineWidth = 2.5 * px; const r = 8 * px; ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); ctx.strokeRect(p[0] - r, p[1] - r, r * 2, r * 2); }
        }
        if (V.mode === 'neuve' && V.hold?.b) { const [a, b] = [V.hold.a, V.hold.b]; ctx.fillStyle = 'rgba(5,93,255,.25)'; ctx.strokeStyle = '#055dff'; ctx.lineWidth = 2.5 * px; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
    }
    const poignees = z => { const B = bord(z, O.marge), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = z.q, a = Math.atan2(q[7] - q[1], q[6] - q[0]), o = 13 / V.s, C = Math.cos(a) * o, D = Math.sin(a) * o, k = (p, x, y) => [p[0] + x, p[1] + y]; return [k(m(B[0], B[7]), -C, -D), k(m(B[3], B[4]), C, D), k(m(B[1], B[2]), D, -C), k(m(B[5], B[6]), -D, C)]; };
    async function photo(k) {
        if (!k) { V.k = null; V.im = null; return paint(); } if (V.k === k && V.im && V.R === X.R) return; const R = X.R; V.R = R; V.k = k; V.im = null; V.rate = ''; paint();
        try { const i = await X.image(k); if (V.k !== k || X.R !== R) return; enPoints(k, i.width, i.height); V.im = i; entier(); repere(k); }
        catch (_) { if (V.k === k && X.R === R) { V.rate = T('Cette photo ne s’ouvre pas.'); paint(); } }
    }
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - cv.clientLeft - V.x) / V.s, (e.clientY - r.top - cv.clientTop - V.y) / V.s]; };
    const dedans = (z, p) => { const B = bord(z, Math.max(10, O.marge)); let c = false; for (let i = 0, j = B.length - 1; i < B.length; j = i++) if ((B[i][1] > p[1]) !== (B[j][1] > p[1]) && p[0] < (B[j][0] - B[i][0]) * (p[1] - B[i][1]) / (B[j][1] - B[i][1]) + B[i][0]) c = !c; return c; };
    function zoom(f, cx = cv.clientWidth / 2, cy = cv.clientHeight / 2) { if (!V.im) return; const s = Math.max(fitS(), Math.min(fitS() * 12, V.s * f)), r = s / V.s; V.x = cx - (cx - V.x) * r; V.y = cy - (cy - V.y) * r; V.s = s; clamp(); paint(); }
    /** la photo est refaite à chaque ouverture de la page : ses gestes aussi (souris, doigt, pincement, molette) */
    X.ecran = () => {
        cv = $('cv'); vue?.disconnect(); if (!cv) return; ctx = cv.getContext('2d'); Object.assign(V, {k: null, im: null, mode: '', z: null, hold: null, R: null}); V.pts.clear();
        cv.addEventListener('wheel', e => { if (!V.im) return; if (!e.ctrlKey && V.s <= fitS() * 1.02 && e.deltaY > 0) return; e.preventDefault(); const r = cv.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0022), e.clientX - r.left, e.clientY - r.top); }, {passive: false});
        cv.addEventListener('pointerdown', e => {
            if (!V.im) return; V.pts.set(e.pointerId, [e.clientX, e.clientY]); if (cv.style.touchAction === 'none' || e.pointerType === 'mouse') try { cv.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
            const p = at(e); V.hold = {a: p, x: e.clientX, y: e.clientY, vx: V.x, vy: V.y, moved: false};
            if (V.mode === 'bouge' && V.z) { const P = poignees(V.z), r = 24 / V.s, dist = q => Math.hypot(q[0] - p[0], q[1] - p[1]), i = P.map((q, i) => i).sort((a, b) => dist(P[a]) - dist(P[b]))[0]; V.hold.g = dedans(V.z, p) && dist(P[i]) > 10 / V.s ? 9 : dist(P[i]) < r ? i : -1; V.hold.z = JSON.parse(JSON.stringify(V.z)); }
        });
        cv.addEventListener('pointermove', e => {
            if (!V.pts.has(e.pointerId) || !V.hold) return; const old = V.pts.get(e.pointerId); V.pts.set(e.pointerId, [e.clientX, e.clientY]);
            if (V.pts.size === 2) { const o = [...V.pts].find(x => x[0] !== e.pointerId)[1], r = cv.getBoundingClientRect(), a = Math.hypot(old[0] - o[0], old[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (a > 8) zoom(b / a, (o[0] + e.clientX) / 2 - r.left, (o[1] + e.clientY) / 2 - r.top); V.hold.moved = true; V.hold.b = null; return; }
            const p = at(e), h = V.hold, dx = p[0] - h.a[0], dy = p[1] - h.a[1]; if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > 5) h.moved = true; if (!h.moved) return;
            if (V.mode === 'neuve' && !h.pince) h.b = p; else if (V.mode === 'bouge' && h.g >= 0) {
                const z = h.z, q = z.q.slice(); let hh = z.h; if (h.g === 9) for (let i = 0; i < 8; i++) q[i] += i % 2 ? dy : dx; else if (h.g > 1) hh = Math.max(6, z.h + (h.g === 2 ? -dy : dy)); else { const s = h.g ? 6 : 0; q[s] += dx; q[s + 1] += dy; for (const [i, t] of [[2, 1 / 3], [4, 2 / 3]]) { q[i] = q[0] + (q[6] - q[0]) * t; q[i + 1] = q[1] + (q[7] - q[1]) * t; } }
                V.z = {l: z.l, h: hh, q}; loupe();
            } else { V.x = h.vx + e.clientX - h.x; V.y = h.vy + e.clientY - h.y; clamp(); }
            paint();
        });
        const fin = e => {
            if (!V.pts.delete(e.pointerId)) return; const h = V.hold; if (V.pts.size) { const [x, y] = [...V.pts.values()][0]; V.hold = {a: at({clientX: x, clientY: y}), x, y, vx: V.x, vy: V.y, moved: true, g: -1, pince: true}; return; } V.hold = null; // un doigt levé après un pincement : l'autre reprend d'où il est, sans saut ni zone tracée par erreur
            if (!h || e.type === 'pointercancel') return void paint();
            if (V.mode === 'neuve' && h.b) { const x = [h.a[0], h.b[0]].sort((a, b) => a - b), y = [h.a[1], h.b[1]].sort((a, b) => a - b); if (x[1] - x[0] > 12 && y[1] - y[0] > 6) { const m = (y[0] + y[1]) / 2, w = x[1] - x[0]; V.z = {l: X.R.sel, h: (y[1] - y[0]) / 2, q: [x[0], m, x[0] + w / 3, m, x[0] + w * 2 / 3, m, x[1], m]}; V.mode = 'bouge'; outils(); loupe(); } paint(); return; }
            if (!h.moved && !V.mode) { const z = zones(V.k).filter(z => dedans(z, h.a))[0] || (X.R.prop.get(V.k)?.zones || []).filter(z => !X.R.zfix.has(V.k + '|' + z.l) && dedans(z, h.a))[0]; if (z) { X.R.mode2 = true; montre(z.l, true); } }
        };
        cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
        vue = new ResizeObserver(() => { if (X.step === 4 && V.im && cv.clientWidth) { clamp(); paint(); loupe(); } }); vue.observe(cv);
    };
    new MutationObserver(() => { if (X.step === 4 && X.box?.isConnected && V.im) { paint(); loupe(); } }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'class']});
    X.repeint = () => { if (V.im) clamp(); paint(); loupe(); };
    /** la bande : la zone redressée et agrandie, au-dessus des cases à corriger */
    function loupe() {
        const c = $('bande'); if (!c) return; const z = V.z || zoneOf(V.k, X.R.sel), x = c.getContext('2d'), d = Math.min(2, devicePixelRatio || 1); c.hidden = !z || !V.im || z.p; if (c.hidden) return; const W = c.clientWidth, HH = c.clientHeight; if (!W) return; c.width = W * d; c.height = HH * d;
        const q = z.q, L = [0, 1, 2].map(i => Math.hypot(q[i * 2 + 2] - q[i * 2], q[i * 2 + 3] - q[i * 2 + 1])), tot = L[0] + L[1] + L[2] + z.h * 1.4, k = Math.min(W / tot, HH / (z.h * 2.5)); x.fillStyle = css('--paper'); x.fillRect(0, 0, c.width, c.height); let u = (W / k - tot) / 2;
        for (let i = 0; i < 3; i++) { const a = Math.atan2(q[i * 2 + 3] - q[i * 2 + 1], q[i * 2 + 2] - q[i * 2]), g = i ? 0 : z.h * .7, r = i === 2 ? z.h * .7 : 0, w = L[i] + g + r; x.save(); x.setTransform(k * d, 0, 0, k * d, 0, HH * d / 2); x.beginPath(); x.rect(u - .5, -HH / k / 2, w + 1, HH / k); x.clip(); x.translate(u + g, 0); x.rotate(-a); x.translate(-q[i * 2], -q[i * 2 + 1]); x.imageSmoothingQuality = 'high'; x.drawImage(V.im, 0, 0); x.restore(); u += w; }
    }

    /* ═════════ vérifier, nom par nom ═════════ */
    function file() { // les lignes à voir, selon le choix
        const R = X.R, L = live(), B = [], add = (i, m, a) => { if (!R.off.has(i) && R.orig.has(i)) B.push({i, m, a}); };
        if (R.q === 'doute') L.filter(x => x.sure !== 'sure').forEach(x => add(x.i, '')); else if (R.q === 'cote') L.filter(x => R.st.get(x.i) === 'doute').forEach(x => add(x.i, '')); else if (R.q === 'tout') L.forEach(x => add(x.i, '')); else if (R.q === 'reste') L.filter(x => !R.st.has(x.i)).forEach(x => add(x.i, '')); else if (R.q === 'hasard') M.sample(L, O.n).forEach(i => add(i, ''));
        else for (const c of R.checks) {
            if (c.key === 'saut') for (const [i, a, b] of c.trous) add(i, a === b ? T('Le numéro {a} manque juste avant : une ligne oubliée ?', {a: String(a)}) : T('Les numéros {a} à {b} manquent juste avant : des lignes oubliées ?', {a: String(a), b: String(b)}), ['ligne', a]);
            if (c.key === 'memerang') for (const i of c.rows) { const p = R.L[R.L.indexOf(R.orig.get(i)) - 1]; add(i, p && R.orig.has(i) && val(R.orig.get(i), 'nom') === val(p, 'nom') ? T('Même numéro que la ligne d’avant, et même nom : comptée deux fois ?') : T('Même numéro que la ligne d’avant.'), ['oter']); }
            if (c.key === 'prenom') for (const i of c.rows) { const p = R.orig.get(i)?.prenom.replace(/\?/g, '').trim(); add(i, T('« {a} » est rare ici, « {b} » est courant : une faute de lecture ?', {a: p, b: c.prop.get(p)}), ['prenom', c.prop.get(p)]); }
            if (c.key === 'pagevide') for (const k of c.photos) B.push({k, m: T('Cette photo montre une liste, mais le tableau n’en dit rien. Elle a peut-être été oubliée.'), a: ['relire']});
        }
        return B;
    }
    const QS = () => { const R = X.R, L = live(); return [['doute', T('Les lignes marquées douteuses'), L.filter(x => x.sure !== 'sure').length], ['faux', T('Ce qui paraît faux'), R.checks.filter(c => ['saut', 'memerang', 'prenom', 'pagevide'].includes(c.key)).reduce((s, c) => s + c.n, 0)], ['hasard', T('Quelques lignes au hasard'), M.sample(L, O.n).length], ['tout', T('Toutes les lignes, dans l’ordre'), L.length], ['reste', T('Celles que je n’ai pas encore vérifiées'), L.filter(x => !R.st.has(x.i)).length], ['cote', T('Celles que j’ai mises de côté'), [...R.st].filter(([i, v]) => v === 'doute' && !R.off.has(i)).length]]; };
    const choix = () => { const e = $('q'); if (e) e.innerHTML = QS().map(q => `<option value="${q[0]}"${X.R.q === q[0] ? ' selected' : ''}>${esc(q[1])} (${nb(q[2])})</option>`).join(''); };
    X.verifier = verifier;
    function verifier(garde) { // garde : la ligne à montrer (retour en arrière), même si elle n'est pas dans la liste choisie
        const R = X.R; if (RO()) { R.file = []; if (!R.pg) R.pg = 0; bilanRO(); if (R.sel && R.orig.has(R.sel)) return void montre(R.sel, true); return void feuille(R.pg); }
        if (!R.vu4) { // au premier passage : là où l'on s'était arrêté, sinon la première liste qui a quelque chose à montrer
            R.vu4 = true; const l = QS(); if (!l.find(q => q[0] === R.q)?.[2]) R.q = l.find(q => q[2])?.[0] || R.q;
            if (R.depart) { const i = file().findIndex(f => f.i === R.depart); if (i >= 0) R.at = i; }
        }
        choix(); R.file = file(); R.at = Math.min(R.at, Math.max(0, R.file.length - 1)); bilan(); if (garde && R.orig.has(garde)) { R.mode2 = true; return void montre(garde, true); }
        if (R.file.length) pas(0); else { R.sel = 0; V.z = null; V.mode = ''; $('carte').innerHTML = `<p class="rgt-note">${esc(T('Rien à voir ici.'))} ${esc(R.q === 'cote' ? T('Quand tu doutes d’une ligne, elle vient se ranger là.') : T('Choisis une autre liste au-dessus.'))}${X.undo.length ? ' ' + bt('data-a="undo"', '↶ ' + esc(T('Annuler ma dernière action'))) : ''}</p>`; photo(V.k && R.lk.have.has(V.k) && V.R === R ? V.k : R.F[0]?.[0]).then(() => { barrePhoto(); loupe(); outils(); liste(); }); }
    }
    function pas(d) {
        const R = X.R; R.mode2 = false; R.at = Math.max(0, Math.min(R.file.length - 1, R.at + d)); const f = R.file[R.at]; if (!f) return;
        if (f.i) { montre(f.i); const n = R.file[R.at + 1]; if (n?.i) { const k = R.orig.has(n.i) && photosDe(R.orig.get(n.i))[0]; if (k && R.src !== 'demo') setTimeout(() => { if (X.R === R && V.im && V.k !== k) X.image(k).catch(() => {}); }, 400); } } // la photo suivante se prépare
        else { R.sel = 0; V.z = null; V.mode = ''; photo(f.k).then(() => { barrePhoto(); outils(); liste(); }); $('carte').innerHTML = `${tete()}<div class="rgt-al">⚠ ${esc(f.m)}</div><div class="rgt-row">${bt('data-a="relire"', '📋 ' + esc(T('Demander ce relevé')), '')}${bt('data-a="suite"', esc(T('C’est normal')), 'secondary')}</div>`; $('bande').hidden = true; barrePhoto(); }
    }
    const tete = () => { const R = X.R; if (RO()) return ''; return R.mode2 ? `<p class="rgt-ou">${esc(T('Choisi sur la photo ou dans la liste'))} ${R.file?.length ? bt('data-a="retour"', '↩ ' + esc(T('Revenir où j’en étais'))) : ''}</p>` : `<p class="rgt-ou">${bt(`data-a="av" aria-label="${esc(T('Ligne précédente'))}"${R.at ? '' : ' disabled'}`, '←')} <span>${H('{a} sur {b}', {a: `<b>${nb(R.at + 1)}</b>`, b: nb(R.file.length)})}</span> ${bt(`data-a="ap" aria-label="${esc(T('Ligne suivante'))}"${R.at < R.file.length - 1 ? '' : ' disabled'}`, '→')}</p>`; };
    async function montre(i, garde) {
        const R = X.R, x = R.orig.get(i); if (!x) return; R.sel = i; V.z = null; V.mode = ''; const P = photosDe(x), k = garde && P.includes(V.k) ? V.k : P.find(k => zoneSure(k, i)) || P[0]; carte(); if (!RO()) X.garde(); if (!k) { V.k = null; V.im = null; paint(); const la = citee(x); $('ph').textContent = la ? T('Je n’ai pas la photo {k}.', {k: la}) : T('Cette ligne n’a pas de photo.'); $('bande').hidden = true; outils(); return void liste(); }
        const m = V.k === k && V.R === R; await photo(k); if (R.sel !== i || X.R !== R) return; const z = zoneOf(V.k, i); if (z && O.zoom && !garde) vers(z); else if (!m) entier(); else paint(); barrePhoto(); loupe(); outils(); liste();
    }
    X.montre = montre;
    const ETAT = {ok: ['✓', 'juste'], fix: ['✎', 'corrigée'], doute: ['?', 'à revoir']}, court = k => (k in M.FIELDS ? NOMS()[k] : k);
    function barrePhoto() { const R = X.R, x = R.orig.get(R.sel), P = x ? photosDe(x) : [], f = R.F.find(f => f.includes(V.k)), n = f ? X.pageName(f, R.F.indexOf(f)) : ''; $('photos').innerHTML = P.length > 1 ? P.map(k => bt(`data-ph="${esc(k)}" aria-pressed="${k === V.k}"`, `${esc(prise(k))} <small>${esc(k)}</small>`)).join('') : ''; $('ph').textContent = P.length === 1 || !x ? (V.k ? (n && n !== T('Photo {k}', {k: V.k}) ? T('{page}, photo {k}', {page: n, k: V.k}) : T('Photo {k}', {k: V.k})) : '') : n; window.LCNDA_EXT?.documentPortes?.dit($('photos').closest('.rgt-g'), V.k ? R.img?.get(X.fileOf(V.k))?.media : 0); /* 📄 ce qu’en disent tes documents */ }
    function carte() {
        const R = X.R, x = R.orig.get(R.sel), e = $('carte'); if (!x) { e.innerHTML = tete(); return; } if (RO()) return carteRO(x);
        const f = R.mode2 ? null : R.file[R.at], a = R.sh[R.main], K = MAIN.filter(k => k === 'nom' || k === 'prenom' || (k !== 'note' && (a?.cols.some(c => c.field === k) || val(x, k)))), st = R.st.get(x.i), prox = proches(x), P = photosDe(x), src = source(), ha = R.hist.get(x.i) || [];
        const ch = k => `<label${k === 'nom' || k === 'prenom' ? ' class="g"' : ''}>${esc(court(k))}<input type="text" id="rgt-i-${K.indexOf(k)}" data-c="${esc(k)}" value="${esc(val(x, k))}" autocomplete="off" spellcheck="false" maxlength="600"></label>`, autre = (k, t) => `<label>${esc(t)}<input type="text" data-c="${esc(k)}" value="${esc(val(x, k))}" autocomplete="off" maxlength="2000"></label>`;
        const lien = f?.a?.[0] === 'ligne' ? bt('data-a="ligne"', '＋ ' + esc(T('Ajouter la ligne {n}', {n: String(f.a[1])}))) : f?.a?.[0] === 'oter' ? bt('data-a="oter"', '✕ ' + esc(T('Retirer cette ligne'))) : f?.a?.[0] === 'prenom' ? bt(`data-a="prend" data-k="prenom" data-v="${esc(f.a[1])}"`, esc(T('Mettre « {x} »', {x: f.a[1]}))) : '';
        const dit = x.note || (x.sure !== 'sure' && x.lecture) ? [T('Le tableau dit : lecture {mot}', {mot: x.lecture || T('douteuse')}), x.note].filter(Boolean).join('. ') : '';
        e.innerHTML = `${tete()}${f?.m ? `<div class="rgt-al">⚠ ${esc(f.m)}${lien}</div>` : ''}${dit ? `<p class="rgt-ia">${esc(dit)}</p>` : ''}${x.viv ? `<p class="rgt-ia">${esc(T('Peut-être vivante : cachée aux invités.'))}</p>` : ''}
            <div class="rgt-ch">${K.map(ch).join('')}</div><details class="rgt-adv"><summary>${esc(T('Le reste de la ligne'))}</summary><div class="rgt-ch">${autre('photos', T('Photo(s) où il est écrit'))}${R.free.map(k => autre(k, k)).join('')}${autre('note', court('note'))}</div>${bt('data-a="oter"', '✕ ' + esc(T('Retirer ce nom du relevé')))}</details>
            ${prox.length ? `<p class="rgt-pr">${esc(T('Un nom proche, ailleurs dans le registre :'))} ${prox.map(p => bt(`data-a="prend" data-k="nom" data-v="${esc(p[0])}"`, esc(T('{nom} ({n} fois)', {nom: p[0], n: nb(p[1])})))).join(' ')}</p>` : ''}
            <div class="rgt-go">${bt('data-a="ok"', '✓ ' + esc(T('C’est juste')), 'pri')}${bt('data-a="doute"', '? ' + esc(T('Je doute')), 'secondary')}${bt('data-a="suite"', esc(T('Passer')), 'secondary')}</div>
            <div id="rgt-fiche"></div>${src ? `<p class="rgt-src"><b>${esc(T('Source gardée :'))}</b> ${esc(P.length ? T('{source}, photo {k}', {source: src, k: P[0]}) : src)}</p>` : ''}
            ${st || ha.length ? `<p class="rgt-hi">${st ? `<b class="rgt-st">${ETAT[st][0]} ${esc(T(ETAT[st][1]))}</b> ` : ''}${ha.map(h => `${esc(T('{champ} :', {champ: court(h[0])}))} <s>${esc(h[1] || T('vide'))}</s> → <b>${esc(h[2] || T('vide'))}</b>`).join(' · ')}${X.undo.length ? ' ' + bt('data-a="undo"', '↶ ' + esc(T('Annuler'))) : ''}</p>` : X.undo.length ? `<p class="rgt-hi">${bt('data-a="undo"', '↶ ' + esc(T('Annuler ma dernière action')))}</p>` : ''}`;
        barrePhoto(); fiche(x);
    }
    function proches(x) { // un nom à une lettre près, plus courant dans ce registre
        const R = X.R, n = M.fold(val(x, 'nom').replace(/\?/g, '')); if (n.length < 4 || (x.sure === 'sure' && !R.fix.has(x.i) && R.src !== 'demo')) return []; if (!R.freq) { R.freq = new Map(); for (const y of R.L) { const k = val(y, 'nom'); if (!/\?/.test(k)) R.freq.set(k, (R.freq.get(k) || 0) + 1); } }
        const me = R.freq.get(val(x, 'nom')) || 0; return [...R.freq].filter(([k, c]) => c > Math.max(1, me) && Math.abs(k.length - n.length) < 4 && M.fold(k) !== n && M.near(n, M.fold(k)) === 1).sort((a, b) => b[1] - a[1]).slice(0, 3);
    }
    const citee = x => [...(x?.photos || []), ...(x?.coupe || [])][0] || ''; // la photo dont parle le tableau, même si on ne l'a pas
    function outils() {
        const R = X.R, e = $('zt'); if (!e) return; if (RO()) { e.innerHTML = ''; return; } const z = V.z || zoneOf(V.k, R.sel), E = V.mode, p = R.prop.get(V.k), reste = p?.zones.filter(q => !R.zfix.has(V.k + '|' + q.l)).length || 0, b = (a, t, on) => bt(`data-z="${a}"`, t, on ? 'small' : 'small secondary');
        e.innerHTML = R.sel && !V.k && R.src === 'base' && citee(R.orig.get(R.sel)) ? `<span>${esc(T('Ajoute-la au recueil en gardant son nom de fichier : ses noms la retrouveront tout seuls.'))}</span><button type="button" class="button small secondary" data-rgt="ouvre-recueil">📚 ${esc(T('Ouvrir le recueil'))}</button>`
            : !R.sel || !V.im ? '' : E === 'neuve' ? `<span>${esc(T('Trace un cadre autour du nom, sur la photo.'))}</span>${b('non', esc(T('Annuler')))}` : E ? `<span>${esc(T('Tire le cadre ou ses quatre poignées.'))}</span>${b('oui', '💾 ' + esc(T('Garder la zone')), 1)}${b('non', esc(T('Annuler')))}`
            : z?.prop ? `<span>${esc(T('L’app a repéré les lignes : est-ce le bon nom qui est allumé ?'))}</span>${b('prop', '💾 ' + esc(reste > 1 ? T('Oui, garder les {n} zones', {n: nb(reste)}) : T('Garder la zone')), 1)}${b('haut', '↑ ' + esc(T('Une ligne plus haut')))}${b('bas', '↓ ' + esc(T('Une ligne plus bas')))}${b('bouge', '✥ ' + esc(T('Déplacer la zone')))}${b('neuve', '▭ ' + esc(T('La redessiner')))}`
            : z ? `${b('bouge', '✥ ' + esc(T('Déplacer la zone')))}${b('neuve', '▭ ' + esc(T('La redessiner')))}` : `<span>${esc(T('Ce nom n’a pas encore de zone sur cette photo.'))}</span>${b('neuve', '▭ ' + esc(T('La dessiner')), 1)}`;
        if (V.im) clamp();
    }
    function liste() { // les noms de la photo montrée
        const R = X.R, li = $('li'); if (!li) return; const ids = V.k ? nomsDe(V.k) : [];
        $('li-t').textContent = !V.k ? '' : ids.length ? (ids.length > 1 ? T('Les {n} noms de cette photo', {n: String(ids.length)}) : T('Le nom de cette photo')) : T('Aucun nom relevé sur cette photo');
        li.innerHTML = ids.map(i => { const x = R.orig.get(i), s = R.st.get(i), g = val(x, 'rang'); return `<button type="button" data-l="${i}"${i === R.sel ? ' aria-current="true"' : ''}><i${s ? ` title="${esc(T(ETAT[s][1]))}"` : x.sure !== 'sure' ? ` title="${esc(T('lecture douteuse'))}"` : ''}>${s ? ETAT[s][0] : x.sure !== 'sure' ? '·' : ''}</i><span>${esc(g ? g + ' · ' : '')}<b>${esc(val(x, 'nom'))}</b> ${esc(val(x, 'prenom'))}</span></button>`; }).join('');
        if (!RO()) { $('page-ok').hidden = !ids.length || ids.every(i => R.st.has(i)); $('neuf').hidden = !V.k; }
        const c = li.querySelector('[aria-current]'); if (c) li.scrollTop = c.offsetTop - li.clientHeight / 2;
    }
    function bilan() {
        const R = X.R, L = live(), v = L.map(x => R.st.get(x.i)).filter(Boolean), d = v.filter(s => s === 'doute').length, n = v.length - d, f = v.filter(s => s === 'fix').length, N = L.length; $('av').style.width = Math.min(100, n / Math.max(1, N) * 100) + '%';
        $('av-t').textContent = X.compte(n, f, d, N); const ici = R.src === 'base' && X.box.querySelector('.rgt-regs .ici'); if (ici) { ici.querySelector('small').textContent = [X.compte(n, f, d, N), R.cote].filter(Boolean).join(' · '); ici.querySelector('.rgt-av i').style.width = $('av').style.width; } // la liste du haut suit
        const S = R.q === 'hasard' ? M.sample(L, O.n).filter(i => ['ok', 'fix'].includes(R.st.get(i))) : [], ok = S.filter(i => R.st.get(i) === 'ok').length, j = S.length >= 5 ? M.justes(ok, S.length) : null; $('est').hidden = R.q !== 'hasard';
        $('est').textContent = j ? T('Sur {n} lignes tirées au hasard, {ok} étaient justes. Dans tout le registre, il y en a donc sans doute entre {a} et {b} sur 100. Plus tu en vérifies, plus c’est précis.', {n: String(S.length), ok: String(ok), a: String(Math.floor(j.a)), b: String(Math.ceil(j.b))}) : T('Vérifie au moins 5 de ces lignes : je te dirai combien sont sans doute justes dans tout le registre ({n} pour l’instant).', {n: String(S.length)});
    }
    /** ouvrir une page depuis l'étape 3 : ses noms, sa photo */
    X.voirPage = f => {
        const R = X.R, i = nomsDe(f[0])[0] || f.flatMap(k => nomsDe(k))[0]; R.vu4 = true; V.k = null; if (i) { R.mode2 = true; R.sel = i; } X.step = 4; X.draw(); $('outil').scrollIntoView({block: 'start'});
        if (i) { R.mode2 = true; montre(i); } else { R.sel = 0; $('carte').innerHTML = tete(); photo(f[0]).then(() => { barrePhoto(); loupe(); outils(); liste(); }); }
    };

    /* ── lecture seule (un invité, la borne, une base prêtée) : chercher, regarder, rien d'autre ── */
    function bilanRO() { const R = X.R; $('av-t').textContent = [pl(R.L.length, 'nom', 'noms'), pl(R.F.length, 'page', 'pages'), R.reg?.caches ? pl(R.reg.caches, 'nom caché : peut-être vivant', 'noms cachés : peut-être vivants') : ''].filter(Boolean).join(' · '); }
    function feuille(n) { const R = X.R; R.pg = Math.max(0, Math.min(R.F.length - 1, n)); R.sel = 0; const f = R.F[R.pg]; $('carte').innerHTML = pageRO(); if (f) photo(f[0]).then(() => { barrePhoto(); loupe(); outils(); liste(); }); }
    const pageRO = () => { const R = X.R; return `<p class="rgt-ou">${bt(`data-a="pp" aria-label="${esc(T('Page précédente'))}"${R.pg ? '' : ' disabled'}`, '←')} <span>${H('Page {a} sur {b}', {a: `<b>${nb(R.pg + 1)}</b>`, b: nb(R.F.length)})}</span> ${bt(`data-a="ps" aria-label="${esc(T('Page suivante'))}"${R.pg < R.F.length - 1 ? '' : ' disabled'}`, '→')}</p>`; };
    function carteRO(x) {
        const R = X.R, l = [...MAIN.filter(k => k !== 'nom' && k !== 'prenom'), ...R.free].map(k => [court(k), val(x, k)]).filter(e => e[1]), src = source(), j = R.F.findIndex(f => photosDe(x).some(k => f.includes(k))); if (j >= 0) R.pg = j;
        $('carte').innerHTML = `${pageRO()}<h4 class="rgt-nom">${esc([val(x, 'nom'), val(x, 'prenom')].filter(Boolean).join(' '))}</h4>${l.length ? `<dl class="rgt-dl">${l.map(e => `<dt>${esc(e[0])}</dt><dd>${esc(e[1])}</dd>`).join('')}</dl>` : ''}${x.sure !== 'sure' && !R.st.has(x.i) ? `<p class="rgt-ia">${esc(T('Lecture douteuse, pas encore vérifiée.'))}</p>` : ''}<div id="rgt-fiche"></div>${src ? `<p class="rgt-src"><b>${esc(T('Source :'))}</b> ${esc(src)}</p>` : ''}`; fiche(x);
    }

    /* ═════════ « Peut-être ta fiche ? » : l'app demande, l'utilisateur dit ═════════ */
    let tf = 0;
    function fiche(x) {
        const e = $('fiche'), R = X.R; if (!e) return; const f = R.fiche.get(x.i), id = R.ids.get(x.i); clearTimeout(tf);
        if (f) { e.innerHTML = `<p class="rgt-fi">🔗 ${H('Relié à la fiche de {nom}', {nom: `<button type="button" class="rgt-lien" data-a="fiche" data-v="${f.id}">${esc(f.nom)}</button>`})} ${RO() ? '' : bt('data-a="delie"', '✕ ' + esc(T('Délier')))}</p>`; return; }
        if (R.src !== 'base' || RO() || R.off.has(x.i)) { e.innerHTML = ''; return; }
        const autre = `<p class="rgt-fi">${bt('data-a="relier"', '🔗 ' + esc(T('Relier à une fiche…')))}</p>`; e.innerHTML = autre; if (!id) return;
        tf = setTimeout(async () => {
            let r = null; try { r = await api('rgt_maybe', {ligne: id}); } catch (_) { return; } if (X.R !== R || R.sel !== x.i || !e.isConnected) return; if (r.reliee) { R.fiche.set(x.i, {id: r.reliee.person_id, nom: r.reliee.name}); return fiche(x); }
            const non = R.non.get(x.i) || [], l = (r.fiches || []).filter(p => !non.includes(p.person_id)); if (l.length) e.innerHTML = l.map(p => `<div class="rgt-fi rgt-peut"><p>${H('Peut-être ta fiche : {nom} ?', {nom: `<button type="button" class="rgt-lien" data-a="fiche" data-v="${p.person_id}">${esc([p.name, p.years].filter(Boolean).join(' '))}</button>`})}</p><div class="rgt-row">${bt(`data-a="cest" data-v="${p.person_id}"`, '✓ ' + esc(T('C’est sa fiche')))}${bt(`data-a="non" data-v="${p.person_id}"`, esc(T('Ce n’est pas sa fiche')))}</div></div>`).join('') + autre;
        }, 220);
    }
    async function relier(x, pid) {
        const R = X.R; await X.flush(); const id = R.ids.get(x.i); if (!id) return A().toast(T('Ce nom n’est pas encore gardé : réessaie dans un instant.'), 'error');
        const r = await post('rgt_link', {id, person_id: pid, k: V.k || ''}); R.fiche.set(x.i, {id: pid, nom: r.fiche?.name || ''}); if (R.sel === x.i) fiche(x);
        X.dit(r.zone ? T('C’est noté : relié à {nom}, et la zone est maintenant son identification sur la photo.', {nom: r.fiche?.name || ''}) : r.verrou ? T('C’est noté : relié à {nom}. Sa fiche est verrouillée : rien d’autre n’a été ajouté.', {nom: r.fiche?.name || ''}) : T('C’est noté : relié à {nom}.', {nom: r.fiche?.name || ''}), () => delier(x, true));
    }
    async function delier(x, muet) { const R = X.R, f = R.fiche.get(x.i); await post('rgt_unlink', {id: R.ids.get(x.i)}); R.fiche.delete(x.i); if (R.sel === x.i && $('fiche')) fiche(x); if (!muet && f) X.dit(T('Ce nom n’est plus relié à une fiche.'), () => relier(x, f.id)); }
    const ouvreFiche = id => { const s = A().state; if (!s || !id) return; s.currentPersonId = Number(id); A().setModule?.('personnes'); };

    /* ═════════ les gestes de la vérification : tout s'annule ═════════ */
    /** (L et orig ne sont jamais changés sur place : ajoute() en fait de nouveaux ; inutile de recopier 17 000 lignes à chaque geste) */
    const snap = () => { const R = X.R; X.mot?.close?.(); X.mot = null; X.undo.push({R, fix: new Map([...R.fix].map(([k, v]) => [k, {...v}])), by: new Map(R.lk.by), st: new Map(R.st), zfix: new Map(R.zfix), hist: new Map([...R.hist].map(([k, v]) => [k, v.slice()])), off: new Set(R.off), non: new Map(R.non), L: R.L, orig: R.orig, checks: R.checks, at: R.at, q: R.q, vue: R.mode2 ? R.sel : 0}); if (X.undo.length > 40) X.undo.shift(); };
    /** v : {champ: valeur} ; la valeur du tableau n'est jamais touchée : ce qui est corrigé est à part, avec sa trace */
    function keep(x, v, quiet) {
        const R = X.R; if (!quiet) snap(); const f = {...R.fix.get(x.i)}, h = (R.hist.get(x.i) || []).slice(), lu = k => String((k === 'photos' ? x.photos.join(', ') : X.connu(k) ? x[k] : x.plus[k]) ?? '');
        for (const [k, n] of Object.entries(v)) { const o = val(x, k); if (o === n) continue; h.push([k, o, n]); if (n === lu(k)) delete f[k]; else f[k] = n; }
        if (Object.keys(f).length) R.fix.set(x.i, f); else R.fix.delete(x.i); R.hist.set(x.i, h); R.st.set(x.i, Object.keys(f).length ? 'fix' : 'ok'); R.freq = null; if ('photos' in v) relie(); X.garde();
    }
    X.keep = keep;
    function suite() { const R = X.R; bilan(); X.garde(); if (R.mode2) { carte(); liste(); return; } if (O.auto && R.at < R.file.length - 1) pas(1); else { carte(); liste(); if (R.at >= R.file.length - 1) X.dit(T('C’était la dernière de cette liste.')); } const q = $('q'), o = q.value; choix(); q.value = o; }
    const saisie = () => { const x = X.R.orig.get(X.R.sel), v = {}; if (x) qa('#rgt-carte [data-c]').forEach(i => { if (i.value.trim() !== String(val(x, i.dataset.c))) v[i.dataset.c] = i.value.trim(); }); return v; };
    const bouton = () => { const b = $('carte').querySelector('[data-a=ok]'); if (b) b.textContent = Object.keys(saisie()).length ? '💾 ' + T('Garder ma correction') : '✓ ' + T('C’est juste'); };
    /** un nom ajouté : la photo et les numéros viennent des voisins ; une colonne libre seulement si les deux voisins disent pareil (rien d'inventé) */
    function ajoute(apres, avant, k, rang) {
        const R = X.R, i = R.L.reduce((m, x) => Math.max(m, x.i), 0) + 1, r = (x, d) => (x ? ordre(x.i) : d), n0 = r(apres, 0), n1 = r(avant, n0 + 1), pls = {}; let id = Math.max(i, ...[...R.ids.keys()].slice(-1).map(v => v + 1)); while (R.orig.has(id) || R.ids.has(id)) id++;
        for (const c of Object.keys(apres?.plus || {})) if (!avant || avant.plus[c] === apres.plus[c]) pls[c] = apres.plus[c];
        const x = {i: id, n: (n0 + n1) / 2, src: 0, photos: k ? [k] : [...(apres || avant)?.photos || []], coupe: [], sure: 'sure', plus: pls, ajout: true}; for (const c of ['nom', 'prenom', 'rang', 'lecture', 'grade', 'metier', 'age', 'naissance', 'lieu', 'date', 'role', 'note']) x[c] = ''; x.rang = rang || '';
        R.L = R.L.slice(); R.L.splice(apres ? R.L.indexOf(apres) + 1 : avant ? R.L.indexOf(avant) : 0, 0, x); R.orig = new Map([...R.orig, [x.i, x]]); for (const p of photosDe(x)) R.lk.by.set(p, [...(R.lk.by.get(p) || []), x.i]); return x;
    }
    const PAREIL = k => ['nom', 'prenom', 'grade', 'metier', 'lieu', 'role'].includes(k) || !X.connu(k);
    async function act(a, b) {
        const R = X.R, x = R.orig.get(R.sel);
        if (a === 'av' || a === 'ap') return pas(a === 'av' ? -1 : 1); if (a === 'pp' || a === 'ps') return feuille(R.pg + (a === 'pp' ? -1 : 1)); if (a === 'suite') return suite(); if (a === 'retour') return pas(0);
        if (a === 'relire') return X.copie(consigne(R.file[R.at].k), T('La demande est copiée : envoie-la, avec la photo, à qui a fait le relevé.')); if (a === 'fiche') return ouvreFiche(b.dataset.v);
        if (a === 'undo') { X.mot?.close?.(); X.mot = null; const u = X.undo.pop(); if (!u || u.R !== R) return; Object.assign(R, {fix: u.fix, st: u.st, zfix: u.zfix, hist: u.hist, off: u.off, non: u.non, L: u.L, orig: u.orig, checks: u.checks, at: u.at, q: u.q, freq: null}); R.lk.by = u.by; X.garde(); V.mode = ''; V.z = null; return X.step === 4 ? verifier(u.vue) : X.draw(); }
        if (a === 'neuf') { snap(); const sur = V.k ? nomsDe(V.k) : [], y = R.orig.get(sur[sur.length - 1]), n = y ? ajoute(y, R.L[R.L.indexOf(y) + 1] || null, V.k, '') : ajoute(R.L[R.L.length - 1] || null, null, V.k, ''); return neuve(n); }
        if (!x) return;
        if (a === 'ligne') { snap(); const j = R.L.indexOf(x), p = R.L[j - 1] || null, n = ajoute(p, x, p ? null : photosDe(x)[0], String(R.file[R.at].a[1])); return neuve(n); }
        if (a === 'ok') {
            const v = saisie(); if (Object.keys(v).length) {
                const deja = Object.fromEntries(Object.keys(v).map(k => [k, val(x, k)])), k = Object.keys(v).find(k => PAREIL(k) && v[k] && deja[k] && !/^[\d\s.,/-]+$/.test(deja[k]) && live().some(y => y.i !== x.i && val(y, k) === deja[k] && R.fix.get(y.i)?.[k] == null)), m = k ? live().filter(y => y.i !== x.i && val(y, k) === deja[k] && R.fix.get(y.i)?.[k] == null) : []; keep(x, v);
                if (m.length) X.dit(m.length > 1 ? T('« {x} » est écrit {n} autres fois.', {x: deja[k], n: nb(m.length)}) : T('« {x} » est écrit une autre fois.', {x: deja[k]}), [T('Corriger partout'), () => { if (X.R !== R) return; snap(); m.forEach(y => keep(y, {[k]: v[k]}, true)); bilan(); liste(); carte(); X.dit(T('{n} : « {a} » devient « {b} ».', {n: pl(m.length, 'ligne corrigée', 'lignes corrigées'), a: deja[k], b: v[k]}), () => act('undo')); }]);
            } else { snap(); R.st.set(x.i, R.st.get(x.i) === 'fix' && R.fix.has(x.i) ? 'fix' : 'ok'); } return suite();
        }
        if (a === 'doute') { snap(); const v = saisie(); if (Object.keys(v).length) keep(x, v, true); R.st.set(x.i, 'doute'); return suite(); }
        if (a === 'prend') { const i = qa('#rgt-carte [data-c]').find(i => i.dataset.c === b.dataset.k); if (!i) return; i.value = b.dataset.v; i.focus(); return bouton(); }
        if (a === 'oter') { snap(); R.off.add(x.i); R.mode2 = false; X.garde(); X.dit(T('Ligne retirée.'), () => act('undo')); R.file = file(); R.at = Math.min(R.at, R.file.length - 1); bilan(); return R.file.length ? pas(0) : verifier(); }
        if (a === 'relier') { const p = await (window.LCNDA_PICKER || A().picker)?.openPicker({kind: 'person', title: T('La fiche de {nom}', {nom: [val(x, 'prenom'), val(x, 'nom')].filter(Boolean).join(' ') || '?'})}); return p?.id ? relier(x, Number(p.id)) : null; }
        if (a === 'cest') return relier(x, Number(b.dataset.v)); if (a === 'delie') return delier(x);
        if (a === 'non') { snap(); R.non.set(x.i, [...(R.non.get(x.i) || []), Number(b.dataset.v)]); X.garde(); fiche(x); X.dit(T('C’est noté : je ne te le redemanderai plus.'), () => act('undo')); }
    }
    X.act = act;
    function neuve(n) { const R = X.R; R.mode2 = true; X.garde(); bilan(); return montre(n.i, true).then(() => { if (R.sel !== n.i) return; if (V.im) { V.mode = 'neuve'; entier(); } outils(); $('i-0')?.focus({preventScroll: true}); }); }
    X.enter = () => act('ok');

    /* ═════════ un tableau plus récent ═════════ */
    const nomDe = x => `<b>${esc(x.nom)}</b> ${esc(x.prenom)}${x.rang ? ` <small>${esc(T('n° {n}', {n: x.rang}))}</small>` : ''}`;
    X.jour = jour;
    function jour() {
        const R = X.R, u = R.up, av = R.reg?.avant; $('maj-ex').hidden = R.src !== 'demo' || !!u; $('maj-f').classList.toggle('secondary', R.src === 'demo' || !!u); $('maj-f').disabled = X.occupe; $('maj-r').hidden = !u; $('origine').hidden = !(R.reg?.table || R.table?.blob); const n = [...R.fix.values()].filter(v => Object.keys(v).length).length;
        $('env').textContent = n ? T('{n} par toi.', {n: pl(n, 'ligne corrigée', 'lignes corrigées')}) : T('Tu n’as encore rien corrigé.'); $('maj-undo').hidden = !av || !!u; if (av) $('maj-undo').textContent = '↶ ' + T('Annuler la mise à jour du {date}', {date: jourDe(av.quand)}); if (!u) return;
        const d = u.d, seul = O.maj === 'neuves', max = k => (u.tout.has(k) ? 1e9 : 40), chg = l => l.filter(([k]) => k !== 'lecture' && k !== 'note').map(([k, a, b]) => `${esc(T('{champ} :', {champ: k === 'photos' ? T('Photo(s)') : court(k)}))} <s>${esc(a || T('vide'))}</s> → <b>${esc(b || T('vide'))}</b>`).join(' · ') || (l[0] ? `${esc(T('{champ} :', {champ: court(l[0][0])}))} ${esc(l[0][2] || T('vide'))}` : '');
        const L = (k, l, f) => l.slice(0, max(k)).map(f).join('') + (l.length > max(k) ? `<li>${bt(`data-tout="${k}"`, esc(T('Montrer les {n} autres', {n: nb(l.length - max(k))})))}</li>` : ''), ck = (k, i, t) => `<li><label><input type="checkbox" data-up="${k}|${i}"${u.non[k].has(i) ? '' : ' checked'}><span>${t}</span></label></li>`;
        const vu = c => (R.st.get(c.x.i) === 'ok' ? `<small class="rgt-vu">${esc(T('Tu l’avais vérifiée : elle reste comme elle est, sauf si tu la coches.'))}</small>` : '');
        $('maj-r').innerHTML = `<p><b>${esc(u.name)}</b> : ${esc(T('{n}, rien à faire.', {n: pl(d.pareilles, 'ligne pareille', 'lignes pareilles')}))}${u.moi ? ' ' + esc(T('{n} par toi : gardées.', {n: pl(u.moi, 'ligne ajoutée', 'lignes ajoutées')})) : ''}</p>
            ${d.conflits.length ? `<div class="rgt-up ko"><h4>⚠ ${esc(pl(d.conflits.length, 'ligne que tu avais corrigée', 'lignes que tu avais corrigées'))}</h4>${d.conflits.slice(0, max('k')).map((c, j) => { const reste = c.d.filter(([k]) => !c.c.some(e => e[0] === k) && k !== 'lecture' && k !== 'note'), v = u.choix.get(j); return `<fieldset><legend>${nomDe({...c.x, ...c.fix})}</legend>${c.c.map(([k, , b], h) => (h ? '' : `<label><input type="radio" name="rgt-k${j}" value="moi"${v === 'moi' ? ' checked' : ''}><span>${H('Garder ta correction : {x}', {x: c.c.map(e => `<b>${esc(c.fix[e[0]] || T('vide'))}</b>`).join(', ')})}</span></label><label><input type="radio" name="rgt-k${j}" value="neuf"${v === 'neuf' ? ' checked' : ''}><span>${H('Prendre le nouveau tableau : {x}', {x: c.c.map(e => `<b>${esc(e[2] || T('vide'))}</b>`).join(', ')})}</span></label>`)).join('')}${reste.length ? `<small>${esc(T('Change aussi :'))} ${chg(reste)}</small>` : ''}</fieldset>`; }).join('')}${d.conflits.length > max('k') ? bt('data-tout="k"', esc(T('Montrer les {n} autres', {n: nb(d.conflits.length - max('k'))}))) : ''}</div>` : ''}
            ${seul ? `<p class="rgt-note">${esc(T('D’après tes réglages, seules les lignes nouvelles seront ajoutées.'))}</p>` : ''}${d.changees.length && !seul ? `<div class="rgt-up"><h4>✎ ${esc(pl(d.changees.length, 'ligne changée', 'lignes changées'))}</h4><ul>${L('c', d.changees, (c, i) => ck('c', i, `${nomDe(c.x)}<small>${chg(c.d)}</small>${vu(c)}`))}</ul></div>` : ''}
            ${d.neuves.length ? `<div class="rgt-up"><h4>＋ ${esc(pl(d.neuves.length, 'ligne nouvelle', 'lignes nouvelles'))}</h4><ul>${L('n', d.neuves, (y, i) => ck('n', i, `${nomDe(y)}<small>${esc(T('photo {k}', {k: y.photos.join(', ')}))}${y.photos.some(k => !R.lk.have.has(k)) ? ' · ' + esc(T('photo que je n’ai pas : ajoute-la au recueil')) : ''}</small>`))}</ul></div>` : ''}
            ${d.retirees.length && !seul ? `<div class="rgt-up"><h4>－ ${esc(pl(d.retirees.length, 'ligne absente du nouveau tableau', 'lignes absentes du nouveau tableau'))}</h4><ul>${L('r', d.retirees, (x, i) => ck('r', i, H('Retirer {nom}', {nom: nomDe({nom: val(x, 'nom'), prenom: val(x, 'prenom'), rang: val(x, 'rang')})}) + (R.fix.has(x.i) || R.fiche.has(x.i) ? `<small class="rgt-vu">${esc(R.fiche.has(x.i) ? T('Reliée à une fiche : elle reste, sauf si tu la coches.') : T('Tu l’avais corrigée : elle reste, sauf si tu la coches.'))}</small>` : '')))}</ul></div>` : ''}
            <div class="rgt-row">${bt('data-rgt="applique"', esc(T('Mettre à jour le recueil')), '')}${bt('data-rgt="laisse"', esc(T('Ne rien changer')), 'secondary')}</div><p class="rgt-avt" id="rgt-maj-t" role="status"></p>`;
    }
    const jourDe = s => { const d = new Date(String(s).replace(' ', 'T') + 'Z'); return isNaN(d) ? String(s) : window.LCNDA_I18N.fmtDate(d, {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'}); };
    /** comparer : les lignes d'abord, puis celles que j'ai retirées (elles le restent) ; celles que j'ai ajoutées ne sont jamais proposées au retrait */
    function nouveau(list, name, pos, blob) {
        const R = X.R, old = R.sh[R.main], sh = M.sheets(list, R.files), a = sh.find(s => s.main && s.kind === 'lignes'); if (!a) return A().toast(T('Je ne trouve pas de liste de noms dans ce fichier.'), 'error');
        a.cols.forEach(c => { const o = old?.cols.find(o => M.fold(o.name) === M.fold(c.name)); if (o && c.field !== '-') { if (o.field) a.cols.forEach(e => { if (e !== c && e.field === o.field && o.field !== '-') e.field = ''; }); c.field = o.field; } });
        const B = M.lines(list[a.i], a, X.cles(R)).lines, L = live().filter(x => !x.ajout || x.nom || val(x, 'nom')), dehors = R.L.filter(x => R.off.has(x.i)), d = M.compare([...L, ...dehors], B, R.fix), dans = l => l.filter(c => !R.off.has((c.x || c).i));
        d.pareilles -= d.paires.filter(([x]) => R.off.has(x.i)).length - [...d.changees, ...d.conflits].filter(c => R.off.has(c.x.i)).length; d.changees = dans(d.changees); d.conflits = dans(d.conflits); const moi = d.retirees.filter(x => x.ajout && !R.off.has(x.i)); d.retirees = dans(d.retirees).filter(x => !x.ajout);
        const non = {c: new Set(), n: new Set(), r: new Set()}; d.changees.forEach((c, i) => { if (R.st.get(c.x.i) === 'ok' && c.d.some(e => e[0] !== 'lecture' && e[0] !== 'note')) non.c.add(i); }); d.retirees.forEach((x, i) => { if (R.fix.has(x.i) || R.fiche.has(x.i)) non.r.add(i); });
        R.up = {name, list, sh, main: a.i, B, d, blob, pos: pos && M.fit(X.zones2(pos), B) > .5 ? X.zones2(pos) : null, moi: moi.length, non, choix: new Map(O.maj === 'tout' ? [] : d.conflits.map((_, i) => [i, 'moi'])), tout: new Set(O.maj === 'tout' ? ['k'] : [])}; jour(); $('maj-r').scrollIntoView({block: 'nearest'});
    }
    X.nouveau = nouveau;
    /** ce que devient le registre : l'ordre du nouveau tableau, les lignes gardées à leur place, et mes corrections, zones, vérifications qui suivent */
    function futur() {
        const R = X.R, u = R.up, d = u.d, rien = O.maj === 'neuves', to = new Map(d.paires.map(([x, y]) => [x.i, y])), refus = new Set([...u.non.n].map(i => d.neuves[i])), part = new Set(rien ? [] : d.retirees.filter((_, i) => !u.non.r.has(i)).map(x => x.i));
        const parY = new Map(); for (const [i, y] of to) parY.set(y, i); const F = [], z0 = X.parLigne(R.pos, R.fit > .5), zN = u.pos ? X.parLigne(u.pos, true) : null, zf = new Map(), chg = new Map(d.changees.map((c, i) => [c.x.i, {c, i}])), cf = new Map(d.conflits.map((c, i) => [c.x.i, {c, i}]));
        for (const [id, z] of R.zfix) { const p = id.lastIndexOf('|'), i = Number(id.slice(p + 1)); if (!zf.has(i)) zf.set(i, []); zf.get(i).push([id.slice(0, p), z]); }
        const de = (x, y) => { // x : la ligne d'avant (ou null), y : celle du nouveau tableau (ou null : elle reste telle quelle)
            const i = x?.i || 0, f = {x: y && !(rien && x) ? y : x, de: i, fix: {...R.fix.get(i)}, st: R.st.get(i), hist: R.hist.get(i), off: R.off.has(i), non: R.non.get(i), z: new Map([...(z0.get(i) || []), ...(y && zN?.get(y.i) || [])]), zm: new Map(i ? zf.get(i) : [])};
            if (x && y && !rien) {
                const c = cf.get(i), g = chg.get(i); if (c && u.choix.get(c.i) === 'neuf') { for (const [k] of c.c.c) delete f.fix[k]; if (!Object.keys(f.fix).length) f.st = 'ok'; }
                if (g && u.non.c.has(g.i)) for (const [k, a] of g.c.d) if (f.fix[k] == null) f.fix[k] = a; // refusé : ta version reste, comme une correction
                for (const k of Object.keys(f.fix)) if (String((k === 'photos' ? y.photos.join(', ') : X.connu(k) ? y[k] : y.plus[k]) ?? '') === f.fix[k]) delete f.fix[k]; // le nouveau tableau dit enfin comme toi
            }
            return f;
        };
        const suit = new Map(); let last = null; for (const x of R.L) { if (to.has(x.i)) { last = to.get(x.i); continue; } if (part.has(x.i) || (R.off.has(x.i) && !x.ajout)) continue; suit.set(last, [...(suit.get(last) || []), x]); } // les lignes sans pareille restent après leur voisine d'avant
        for (const x of suit.get(null) || []) F.push(de(x, null));
        for (const y of u.B) { if (!refus.has(y)) F.push(de(parY.has(y) ? R.orig.get(parY.get(y)) : null, y)); for (const x of suit.get(y) || []) F.push(de(x, null)); }
        return F;
    }
    async function applique() {
        const R = X.R, u = R.up; if (!u || X.occupe) return; if (u.d.conflits.some((_, i) => !u.choix.get(i))) return A().toast(T('Choisis d’abord pour les lignes que tu avais corrigées.'), 'error');
        const F = futur(); if (!F.length) return; if (R.src === 'base') return envoieMaj(F);
        const N = {...R, up: null, fix: new Map(), st: new Map(), hist: new Map(), off: new Set(), non: new Map(), zfix: new Map(), prop: new Map(), pos: {}, freq: null, at: 0, sel: 0, list: u.list, sh: u.sh, main: u.main, name: u.name, table: u.blob ? {name: u.name, blob: u.blob} : R.table};
        N.L = F.map((f, j) => { const i = j + 1; if (Object.keys(f.fix).length) N.fix.set(i, f.fix); if (f.st) N.st.set(i, f.st); if (f.hist?.length) N.hist.set(i, f.hist); if (f.off) N.off.add(i); if (f.non) N.non.set(i, f.non); for (const [k, z] of f.z) (N.pos[k] = N.pos[k] || []).push({...z, l: i}); for (const [k, z] of f.zm) N.zfix.set(k + '|' + i, z && {...z, l: i}); return {...f.x, i, n: i}; });
        N.orig = new Map(N.L.map(x => [x.i, x])); N.free = M.lines(u.list[u.main], u.sh[u.main]).free; N.posn = 1; X.R = N; X.derive(true); X.undo = []; X.draw(); X.dit(T('Le recueil est à jour. Tes corrections sont gardées.'), () => { X.R = R; R.up = null; X.undo = []; X.draw(); });
    }
    /** dans l'app : les lignes arrivent à part, puis tout passe d'un coup ; l'état d'avant est gardé */
    async function envoieMaj(F) {
        const R = X.R, u = R.up, id = R.reg.id, dis = t => { const e = $('maj-t'); if (e) e.textContent = t; }, a = u.sh[u.main]; X.occupe = true; qa('#rgt-maj-r button').forEach(b => { b.disabled = true; }); dis(T('Je prépare la mise à jour…'));
        try {
            if (!await X.flush()) throw new Error(T('tes derniers gestes ne sont pas encore gardés')); // d'abord ce qui est en attente
            const s = await post('rgt_maj_debut', {id, fichier: u.name, n: F.length, cols: {feuille: a.name, cols: a.cols.map(c => ({c: c.c, name: c.name, field: c.field})), feuilles: u.sh.map(s => ({name: s.name, n: s.n, kind: s.kind}))}});
            if (u.blob) { try { const {u: oct, sha} = await X.hexa(await u.blob()), vu = sha ? Number((await post('lot_dup_check', {items: [{size: oct.length, sha256: sha}]}))?.dups?.[sha]) || 0 : 0, tk = vu ? '' : (await post('lot_begin', {count: 1, name: u.name.slice(0, 80)})).token; await post('rgt_table', {id: s.id, media_id: vu || await X.envoieFichier(tk, new Blob([oct]), u.name, T('Tableau d’origine : {t}', {t: R.titre})), nouveau: vu ? 0 : 1}); } catch (_) { /* format refusé par Documents : ses lignes, elles, sont prises */ } }
            const zo = l => { const o = {}; for (const [k, z] of l) { if (z === null) { o[k] = null; continue; } const p = X.enPct(k, z); o[p ? k : '!' + k] = p || [z.h, ...z.q].map(tour); } return o; };
            const lignes = F.map((f, j) => ({n: j + 1, vers: R.ids.get(f.de) || 0, sure: f.x.sure, lu: X.ligneLue(f.x), z: zo(f.z), zm: Object.fromEntries(Object.entries(zo(f.zm)).filter(([k]) => k[0] !== '!')), moi: f.fix, ...(f.fix.photos != null ? {mk: M.splitPhotos(f.fix.photos, R.lk.have)} : {}), suivi: f.hist || [], etat: f.st || '', hors: f.off ? 1 : 0, ajout: f.x.ajout ? 1 : 0, non: f.non || []}));
            for (let i = 0; i < lignes.length; i += 1000) { dis(T('{a} noms sur {b}', {a: nb(i), b: nb(lignes.length)})); await post('rgt_maj_lignes', {id: s.id, lignes: lignes.slice(i, i + 1000)}); }
            dis(T('J’écris la mise à jour…')); await post('rgt_maj', {id: s.id}); R.up = null; X.occupe = false; await X.ouvre({id}, 5); X.dit(T('Le recueil est à jour. Tes corrections sont gardées.'), () => annuleMaj(true)); X.accueil();
        } catch (e) { X.occupe = false; if (X.R === R && X.step === 5) jour(); A().toast(T('La mise à jour n’est pas faite, rien n’a changé : {err}', {err: e.message || e}), 'error'); }
    }
    async function annuleMaj(vite) {
        const R = X.R, id = R.reg?.id; if (!id) return; const fais = async () => { await X.flush(); await post('rgt_maj_undo', {id}); await X.ouvre({id}, 5); X.accueil(); if (!vite) A().toast(T('Le registre est revenu comme avant la mise à jour.')); return true; }; if (vite) return fais();
        ext.openDialog({eyebrow: '📚 ' + T('Tout un registre'), title: T('Revenir avant la mise à jour ?'), submitLabel: '↶ ' + T('Revenir avant'), body: `<p>${esc(T('Le registre redevient comme il était le {date}, juste avant le nouveau tableau. Ce que tu as vérifié depuis est perdu.', {date: jourDe(R.reg.avant?.quand)}))}</p>`, onSubmit: fais});
    }

    /* ═════════ rendre ses corrections ═════════ */
    const consigne = X.consigne = k => (k ? T('La photo {k} montre une liste de noms, mais ton tableau n’a aucune ligne pour elle. Relis-la nom par nom et rends-moi les lignes à ajouter, avec les mêmes colonnes que le tableau, la même façon d’écrire les doutes, et la zone de chaque nom.', {k}) : [
        T('Relève tous les noms de ces photos de registre dans un tableau Excel, une ligne par personne et par ligne écrite.'), T('Colonnes : Nom, Prénom, Photo(s), Rang, Lecture, À noter, puis toutes celles que donne le registre (métier, âge, grade, compagnie…).'),
        '- ' + T('Photo(s) : le numéro du fichier, sans « IMG_ ». Si la même page est sur plusieurs photos, mets-les toutes, séparées par des virgules.'), '- ' + T('Rang : l’ordre des lignes sur la page. N’en saute aucun ; une ligne illisible garde sa place.'),
        '- ' + T('Lecture : nette, douteuse, incomplète ou illisible. Mets « ? » à la place d’une lettre dont tu n’es pas sûr. N’invente jamais un nom.'), '- ' + T('Garde l’orthographe du registre.'),
        T('Deuxième feuille « Les photos » : Photo, Nature (liste de noms, page de titre, lettre, photo ratée), Ce que montre la photo, Autres photos de la même page, Netteté.'),
        T('Donne aussi un fichier zones.json avec la place de chaque nom : {exemple}, en points de la photo.', {exemple: `{"${T('numéro de photo')}": [[${T('numéro de la ligne du tableau')}, x, y, ${T('largeur')}, ${T('hauteur')}], …]}`})].join('\n'));
    X.corrections = () => {
        const R = X.R, o = [], ou = x => T('photo {k}, ligne {n}', {k: x.photos.join(', '), n: x.rang || String(x.i)}); for (const [i, h] of R.hist) { const x = R.orig.get(i); if (x && !x.ajout) for (const [k, a, b] of h) o.push(`${ou(x)} : ${court(k)} « ${a || T('vide')} » → « ${b || T('vide')} »`); }
        for (const x of R.L) if (x.ajout && !R.off.has(x.i) && val(x, 'nom')) o.push(`${T('photo {k}', {k: photosDe(x).join(', ')})} : ${T('à ajouter')} (${[val(x, 'rang') && T('n° {n}', {n: val(x, 'rang')}), val(x, 'nom'), val(x, 'prenom'), val(x, 'metier'), val(x, 'age')].filter(Boolean).join(', ')})`);
        for (const i of R.off) { const x = R.orig.get(i); if (x && !x.ajout) o.push(`${ou(x)} : ${T('à retirer')} (${x.nom} ${x.prenom})`); }
        return T('Voici mes corrections, vérifiées sur les photos. Applique-les dans ton tableau, cherche si la même erreur existe ailleurs, et rends-moi le tableau entier.') + '\n' + (o.length ? '- ' + o.join('\n- ') : '(' + T('aucune correction') + ')');
    };
    /** le tableau corrigé : ses colonnes, dans leur ordre ; à la fin, ce que j'ai vérifié ; les colonnes « (LCNDA) » ne reviennent pas si on le redonne */
    function tableau() {
        const R = X.R, C = (R.sh[R.main]?.cols || []).filter(c => c.field !== '-'), seen = new Set(C.map(c => c.field || c.name)), plus = R.free.filter(n => !seen.has(n)), L = live().filter(x => !x.ajout || val(x, 'nom') || val(x, 'prenom'));
        const titre = [...C.map(c => c.name), ...['nom', 'prenom', 'photos', 'note'].filter(k => !seen.has(k)).map(court), ...plus, T('Vérifié') + ' (LCNDA)'], cle = [...C.map(c => c.field || c.name), ...['nom', 'prenom', 'photos', 'note'].filter(k => !seen.has(k)), ...plus], st = {ok: T('juste'), fix: T('corrigé'), doute: T('à revoir')};
        const v = (x, k) => (k === 'coupe' ? x.coupe.join(', ') : k === 'lecture' && ['ok', 'fix'].includes(R.st.get(x.i)) ? 'nette' : String(val(x, k))); return {rows: [titre, ...L.map(x => [...cle.map(k => v(x, k)), st[R.st.get(x.i)] || ''])], L};
    }
    function zonesTab(L) { const R = X.R, num = new Map(L.map((x, j) => [x.i, j + 1])), out = [], met = (k, z) => { const p = z && num.has(z.l) ? X.enPct(k, z) : null; if (!p) return; const [h, ...q] = p, x = q.filter((_, i) => !(i % 2)), y = q.filter((_, i) => i % 2), a = Math.min(...x), b = Math.min(...y) - h; out.push([k, num.get(z.l), tour(a), tour(b), tour(Math.max(...x) - a), tour(Math.max(...y) + h - b)]); }; if (R.fit > .5) for (const [k, l] of Object.entries(R.pos)) for (const z of l) if (!R.zfix.has(k + '|' + z.l)) met(k, z); for (const [id, z] of R.zfix) if (z) met(id.slice(0, id.lastIndexOf('|')), z); return out.sort((a, b) => a[1] - b[1]); }
    const descend = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }, fichier = e => `${(X.R.titre || T('registre')).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 80)}, ${T('corrigé')}.${e}`;
    X.tableau = tableau; X.zonesTab = zonesTab;

    Object.assign(X.GESTES, {
        'page-ok': () => { const R = X.R, ids = nomsDe(V.k).filter(i => !R.st.has(i)); if (!ids.length) return; snap(); ids.forEach(i => R.st.set(i, 'ok')); X.garde(); bilan(); choix(); liste(); if (R.sel) carte(); X.dit(pl(ids.length, 'nom marqué juste.', 'noms marqués justes.'), () => act('undo')); },
        neuf: () => act('neuf'), 'maj-ex': () => { const t = X.DEMO.table(true); nouveau(t.sheets, X.DEMO.fichier2, M.positions(t.pos)); }, 'maj-f': () => $('in2').click(), applique, laisse: () => { X.R.up = null; jour(); }, 'maj-undo': () => annuleMaj(false),
        corr: () => X.copie(X.corrections(), T('Tes corrections sont copiées : envoie-les à qui a fait le relevé.')),
        xlsx: async () => { const S = SH(), t = tableau(), z = zonesTab(t.L), wb = S.newWorkbook(); wb.sheets[0].name = S.cleanSheetName(T('Noms'), []); wb.sheets[0].cells = S.rowsToCells(t.rows, {typed: false}); if (z.length) { const s = S.newSheet(S.cleanSheetName(T('Zones'), [wb.sheets[0].name])); s.cells = S.rowsToCells([['Photo', 'n°', 'x', 'y', 'w', 'h'], ...z]); wb.sheets.push(s); } descend(await S.toXlsx(wb), fichier('xlsx')); },
        csv: () => descend(new Blob([SH().toCSV(tableau().rows)], {type: 'text/csv'}), fichier('csv')),
        origine: async () => { const R = X.R, t = R.reg?.table; if (t) { const r = await fetch('media/' + encodeURIComponent(t.filename)); if (!r.ok) throw new Error(T('Le tableau d’origine n’est plus dans Documents.')); descend(await r.blob(), R.reg.fichier || t.title || t.filename); } else if (R.table?.blob) descend(await R.table.blob(), R.table.name); },
    });

    /* ═════════ clics, saisie, clavier ═════════ */
    const ici = e => X.box?.isConnected && X.box.contains(e.target) && X.R;
    document.addEventListener('click', e => {
        if (!ici(e)) return; const b = e.target.closest('button'); if (!b || b.disabled) return; const R = X.R, mal = x => A().toast(x.message || String(x), 'error');
        if (b.dataset.a) return void Promise.resolve(act(b.dataset.a, b)).catch(mal); if (b.dataset.l) { R.mode2 = true; return void montre(Number(b.dataset.l), true).then(() => { const z = zoneOf(V.k, R.sel); if (z && O.zoom) vers(z); }); }
        if (b.dataset.ph) return void photo(b.dataset.ph).then(() => { V.z = null; V.mode = ''; carte(); const z = zoneOf(V.k, R.sel); if (z && O.zoom) vers(z); else paint(); loupe(); outils(); liste(); });
        if (b.dataset.z) {
            const z = b.dataset.z, p = R.prop.get(V.k), k0 = V.k; if (z === 'haut' || z === 'bas') { p.s += z === 'haut' ? -1 : 1; placer(V.k); const n = zoneOf(V.k, R.sel); if (n && O.zoom) vers(n); }
            else if (z === 'prop') { const l = p.zones.filter(q => !R.zfix.has(k0 + '|' + q.l)); snap(); l.forEach(q => R.zfix.set(k0 + '|' + q.l, {l: q.l, h: q.h, q: q.q.slice()})); X.garde(); X.dit(pl(l.length, 'zone gardée.', 'zones gardées.'), () => act('undo')); }
            else if (z === 'bouge') { const {l, h, q} = zoneOf(V.k, R.sel); V.z = {l, h, q: q.slice()}; V.mode = 'bouge'; vers(V.z); } else if (z === 'neuve') { V.z = null; V.mode = 'neuve'; }
            else { if (z === 'oui' && V.z) { snap(); R.zfix.set(V.k + '|' + R.sel, V.z); X.garde(); X.dit(T('La zone est gardée.'), () => act('undo')); } V.z = null; V.mode = ''; } outils(); paint(); loupe(); if (z === 'oui') { carte(); liste(); } return;
        }
        if (b.dataset.zo) return void (b.dataset.zo === 'tout' ? entier() : zoom(b.dataset.zo === '+' ? 1.5 : 1 / 1.5)); if (b.dataset.t) { $('cher').value = ''; $('tr').hidden = true; R.mode2 = true; return void montre(Number(b.dataset.t)); }
        if (b.dataset.tout && R.up) { R.up.tout.add(b.dataset.tout); jour(); }
    });
    document.addEventListener('change', e => {
        if (!ici(e)) return; const t = e.target, R = X.R;
        if (t.id === 'rgt-q') { R.q = t.value; R.at = 0; X.garde(); return verifier(); }
        if (t.dataset.up && R.up) { const [k, i] = t.dataset.up.split('|'); R.up.non[k][t.checked ? 'delete' : 'add'](Number(i)); return; } if (/^rgt-k\d+$/.test(t.name) && R.up) { R.up.choix.set(Number(t.name.slice(5)), t.value); return; }
        if (t.id === 'rgt-in2') { const f = [...t.files]; t.value = ''; if (f.length) (async () => { let bon = null, pos = null; for (const x of f) { if (/\.(json|js)$/i.test(x.name)) { for (const [, v] of M.data(await x.text())) { const q = M.positions(v); if (q && (!pos || q.n > pos.n)) pos = q; } continue; } const l = await X.lisTableau(x.name, await x.arrayBuffer()), z = l.map(s => M.zonesTable(s.rows)).filter(Boolean).sort((a, b) => b.n - a.n)[0]; if (z && (!pos || z.n > pos.n)) pos = z; if (!bon && M.sheets(l, R.files).some(s => s.main && s.kind === 'lignes')) bon = {l, x}; } if (!bon) return A().toast(T('Je ne trouve pas de liste de noms dans ce fichier.'), 'error'); nouveau(bon.l, bon.x.name, pos, async () => bon.x); })().catch(x => A().toast(T('Je n’arrive pas à lire ce tableau : {err}', {err: x.message || x}), 'error')); }
    });
    document.addEventListener('input', e => {
        if (!ici(e)) return; const t = e.target; if (t.dataset.c) bouton();
        if (t.id === 'rgt-cher') { const q = M.fold(t.value).split(' ').filter(Boolean), r = q.join('').length < 2 ? [] : live().filter(x => { const n = M.fold(val(x, 'nom') + ' ' + val(x, 'prenom')); return q.every(w => n.includes(w)); }), e = $('tr'); e.hidden = !q.length; e.innerHTML = r.length ? r.slice(0, 30).map(x => `<button type="button" data-t="${x.i}"><b>${esc(val(x, 'nom'))}</b> ${esc(val(x, 'prenom'))} <small>${esc(T('photo {k}', {k: photosDe(x).join(', ')}))}</small></button>`).join('') + (r.length > 30 ? `<p>${esc(T('… et {n} autres : écris plus de lettres.', {n: nb(r.length - 30)}))}</p>` : '') : `<p>${esc(q.join('').length < 2 ? T('Écris au moins deux lettres.') : T('Aucun nom comme ça dans ce registre.'))}</p>`; }
    });
    window.addEventListener('keydown', e => { // sur la fenêtre : avant les raccourcis de l'app, posés plus tôt sur le document (Alt + ← quittait l'écran)
        if (X.step !== 4 || !X.box?.isConnected || !X.R || document.querySelector('dialog[open]')) return; const c = e.target.closest?.('#rgt-carte'), champ = e.target.matches?.('input,select,textarea');
        if (e.key === 'Enter' && c && champ && !RO()) { e.preventDefault(); act('ok'); } if (e.key === 'Escape' && V.mode) { V.mode = ''; V.z = null; outils(); paint(); loupe(); } if (e.key === 'Escape' && e.target.id === 'rgt-cher') { $('tr').hidden = true; }
        if (e.altKey && !e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && (X.box.contains(e.target) || e.target === document.body) && !(champ && /Mac/.test(navigator.platform))) { // avant « Écran précédent » de l'app (Alt + ←) ; sur Mac, ⌥ ← dans une case va au mot d'avant
            e.preventDefault(); e.stopPropagation(); if (RO()) feuille((X.R.pg || 0) + (e.key === 'ArrowRight' ? 1 : -1)); else if (!X.R.mode2) pas(e.key === 'ArrowRight' ? 1 : -1); }
    }, true);
    ext.rangerParts = ext.rangerParts || {}; ext.rangerParts.registre = {render: X.render};
})();
