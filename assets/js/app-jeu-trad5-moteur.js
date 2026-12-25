/* LCNDA — 🎲 Jeux traditionnels, 5e lot : le papier et les casse-tête (les moteurs, puis les dessins ; les réglages et la règle écrite sont dans app-jeu-trad5.js).
 * Chargé à la première partie (groupe « jeux-trad5 » de app-a-la-demande.js). Sans écran : essayé dans Node (tests/test-jeux-trad5.js).
 * Ce que chaque moteur donne : voir le haut de app-jeu-trad.js. window.LCNDA_JEUX_TRAD5 = {petitscarres, croix5, armoire, carreaux, riviere}
 *  - ✏️ petitscarres : carrés, triangles ou alvéoles ; l'ordinateur compte les chemins de la fin de partie ;
 *  - ✳️ croix5 : un point ajouté doit en aligner cinq ; la recherche au hasard dirigé sert au conseil et à « Regarder une partie » ;
 *  - 🚪 armoire : des blocs qui glissent dans les deux sens ; toutes les places possibles sont comptées, le conseil est donc le plus court chemin ;
 *  - 🟦 carreaux : un carreau, quatre sens, un motif à refaire ;
 *  - 🛶 riviere : des voyageurs, une barque, des disputes ; tous les voyages possibles sont essayés.
 * Le fichier a deux moitiés : les règles d'abord, « LES DESSINS » ensuite. Un dessin lit l'état et les places (API.<clé>._), une règle ne lit jamais un dessin.
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const node = typeof module !== 'undefined' && module.exports, API = {}, hyp = Math.hypot, PI = Math.PI;
    const T = (s, v) => (root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const nom = (c, i) => c.players?.[i]?.name || T('Joueur {n}', {n: i + 1});
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? clamp(n, a, b) : d; };
    const copy = v => JSON.parse(JSON.stringify(v));
    /** un nom au milieu d'une phrase : « Le loup » devient « le loup » ; « Jeanne » et « La Rochelle » ne changent pas */
    const ART = /^(l|les?|la|une?|des|mon|ma|mes|the|an?|my|el|los|las|una|mi|il|lo|gli|i|os?|as|uma?|het|een)$/, low = t => { const m = /^(\p{L}+)(?:\s+|[’'])(\p{L})/u.exec(t), a = m && m[1].toLowerCase(); return m && (/^(der|die|das|den|eine?|meine?)$/.test(a) || ART.test(a) && m[2] === m[2].toLowerCase()) ? t[0].toLowerCase() + t.slice(1) : t; };
    /** un hasard à soi, tiré d'un texte (le même texte donne toujours le même) : pour ce qui est calculé une fois et gardé */
    const seeded = t => { let h = 2166136261; for (const x of String(t)) h = Math.imul(h ^ x.charCodeAt(0), 16777619); let a = h >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let q = Math.imul(a ^ a >>> 15, 1 | a); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; };

    /* ═════════ ✏️ Les petits carrés : tracer un côté ; qui ferme une case la marque et rejoue ═════════ */
    {
        /** le village : en carrés, la hauteur de chaque colonne ; en triangles, des maisons (largeur, hauteur des murs) ; en alvéoles, trois maisons dont la tour */
        const VIL = {3: [2, 3, 2], 4: [3, 3, 4, 2], 5: [3, 3, 5, 4, 4], 6: [4, 4, 6, 5, 5, 3], 7: [4, 4, 7, 5, 5, 3, 3], 8: [5, 5, 5, 8, 6, 6, 4, 4], 9: [5, 5, 5, 9, 6, 6, 6, 4, 4]}, BAS = 816;
        const VILT = {3: [[1, 2], [2, 0]], 4: [[2, 0], [1, 4], [1, 2]], 5: [[2, 2], [1, 4], [2, 0]], 6: [[2, 2], [1, 6], [3, 2]], 7: [[3, 4], [1, 8], [3, 2]], 8: [[3, 4], [1, 8], [4, 2]], 9: [[4, 4], [1, 8], [4, 2]]};
        const HOUSES = [[140, 380, 480, 318], [380, 530, 270, 96], [530, 860, 540, 352]], inHouse = (x, y) => HOUSES.some(([a, b, t, r]) => x > a && x < b && y < BAS && (y > t || y > r + (t - r) * Math.abs(x - (a + b) / 2) / ((b - a) / 2)));
        /** en rond : jusqu'à quelle distance du milieu (en côtés) */
        const RT = {3: 2, 4: 2.65, 5: 3, 6: 3.61, 7: 4, 8: 4.36, 9: 4.6}, RH = {3: 1, 4: 2, 5: 2.65, 6: 3, 7: 3.47, 8: 3.61, 9: 4}, R3 = Math.sqrt(3);
        const GEO = {}, geo = c => { const n = num(c.n, 3, 9, 5), top = (c.players?.length || 2) > 3 ? 192 : 106, k = `${c.cell}|${c.sheet}|${n}|${top}`; return GEO[k] || (GEO[k] = build(c.cell || 'c', c.sheet || 'plein', n, top)); };
        /** la feuille : V (points), F (cases : v, e, x, y, r, R), E (traits : a, b, x, y, f, o, l, c, z), page (son cadre, sous les cartes des joueurs) ; les sommets sont sur un quadrillage entier (u, v) */
        function build(cell, sh, n, top) {
            const F = [], V = [], VK = new Map(), E = [], EK = new Map(), roofs = []; let ux, uy, X0, Y0, S;
            const vtx = (u, w) => { const k = `${u},${w}`; if (!VK.has(k)) { VK.set(k, V.length); V.push([X0 + u * ux, Y0 + w * uy]); } return VK.get(k); };
            const add = L => {
                const v = L.map(q => vtx(...q)), f = F.length, e = v.map((a, i) => { const b = v[(i + 1) % v.length], k = a < b ? `${a}-${b}` : `${b}-${a}`; if (!EK.has(k)) { EK.set(k, E.length); E.push({a, b, x: (V[a][0] + V[b][0]) / 2, y: (V[a][1] + V[b][1]) / 2, f: []}); } E[EK.get(k)].f.push(f); return EK.get(k); });
                F.push({v, e, x: v.reduce((t, i) => t + V[i][0], 0) / v.length, y: v.reduce((t, i) => t + V[i][1], 0) / v.length});
            };
            if (cell === 't') {
                const tri = (u, w, up) => (up ? [[u, w], [u + 1, w + 1], [u - 1, w + 1]] : [[u - 1, w], [u + 1, w], [u, w + 1]]);
                if (sh === 'plein') { S = 800 / n; ux = S / 2; uy = S * R3 / 2; X0 = 500; Y0 = 96 + (720 - n * uy) / 2; for (let j = 0; j < n; j++) { for (let i = 0; i <= j; i++) add(tri(2 * i - j, j, true)); for (let i = 0; i < j; i++) add(tri(2 * i - j + 1, j, false)); } }
                else if (sh === 'rond') {
                    const q = RT[n]; S = 368 / q; ux = S / 2; uy = S * R3 / 2; X0 = 500; Y0 = 456; const L = Math.ceil(372 / uy) + 1, K = Math.ceil(380 / ux) + 2;
                    for (let w = -L; w < L; w++) for (let u = -K; u <= K; u++) { const t = tri(u, w, !((u + w) & 1)); if (t.every(([a, b]) => hyp(a / 2, b * R3 / 2) <= q + .01)) add(t); }
                } else { // chaque maison : des murs (deux triangles par largeur et par rang), puis un grand toit
                    S = Math.max(80, 720 / (n + 1)); ux = S / 2; uy = S * R3 / 2; X0 = 500 - n * S / 2 + (n < 9 ? S * .1 : 0); Y0 = BAS; let x = 0;
                    for (const [w, h] of VILT[n]) {
                        for (let r = h + w - 1; r >= 0; r--) for (let u = 2 * x - 1; u <= 2 * (x + w) + 1; u++) { const up = !((u + r + 1) & 1), y = r + (up ? 1 / 3 : 2 / 3), ok = r < h ? u >= 2 * x && u < 2 * (x + w) : Math.abs(u / 2 - x - w / 2) < (w - (y - h)) / 2 - .01; if (ok) add(tri(u, -r - 1, up)); }
                        roofs.push({a: X0 + x * S, b: X0 + (x + w) * S, y: Y0 - h * uy, H: w * uy, t: w === 1 && h > 3}); x += w;
                    }
                }
            } else if (cell === 'h') {
                const hex = (u, w) => [[u, w - 2], [u + 1, w - 1], [u + 1, w + 1], [u, w + 2], [u - 1, w + 1], [u - 1, w - 1]];
                if (sh === 'plein') { S = 720 / n / R3; ux = 360 / n; uy = S / 2; X0 = 140; Y0 = 96 + (720 - S * (1.5 * n + .5)) / 2; for (let j = 0; j < n; j++) for (let i = 0; i < n - (j & 1); i++) add(hex(2 * i + 1 + (j & 1), 3 * j + 2)); }
                else {
                    const rond = sh === 'rond', q = RH[n], w1 = rond ? 368 / (q + .578) : 720 / n; S = w1 / R3; ux = w1 / 2; uy = S / 2; X0 = 500; Y0 = rond ? 456 : BAS - S; const L = Math.ceil(740 / (1.5 * S)), K = Math.ceil(380 / ux) + 2;
                    for (let j = -L; j <= (rond ? L : 0); j++) for (let u = -K; u <= K; u++) { if ((u + j) & 1) continue; if (rond ? hyp(u / 2, j * R3 / 2) <= q + .01 : inHouse(X0 + u * ux, Y0 + 3 * j * uy) && Math.abs(u * ux) + ux <= 362 && Y0 + 3 * j * uy - S > 104) add(hex(u, 3 * j)); }
                }
            } else {
                const vil = sh === 'village', H = VIL[n]; S = (vil ? 612 : 720) / n; ux = uy = S; X0 = 500 - n * S / 2; Y0 = vil ? BAS - n * S : 96;
                for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) { const m = (n - 1) / 2, ok = sh === 'plein' || (vil ? n - r <= H[k] : hyp(r - m, k - m) <= n / 2 - .1); if (ok) add([[k, r], [k + 1, r], [k + 1, r + 1], [k, r + 1]]); }
                if (vil) for (let k = 0; k < n;) { let z = k; while (z + 1 < n && H[z + 1] === H[k]) z++; const t = H[k] === n, a = X0 + k * S, b = X0 + (z + 1) * S; roofs.push({a, b, y: BAS - H[k] * S, H: t ? 78 : Math.min(74, (b - a) * .42), t, d: 1}); k = z + 1; }
            }
            // tout à la plus grande taille, au milieu de la page : 868 de côté au plus ; en rond, la feuille est un rond de 924
            const xs = [...V.map(q => q[0]), ...roofs.flatMap(r => [r.a, r.b])], ys = [...V.map(q => q[1]), ...roofs.map(r => r.y - r.H - (r.t ? 34 : 8))], x0 = Math.min(...xs), y0 = Math.min(...ys), w0 = Math.max(...xs) - x0, h0 = Math.max(...ys) - y0, mx = x0 + w0 / 2, my = y0 + h0 / 2, disc = sh === 'rond', K = disc ? 428 / Math.max(...V.map(q => hyp(q[0] - mx, q[1] - my))) : Math.min(868 / w0, 868 / h0), half = disc ? 432 : h0 * K / 2, X = x => 500 + (x - mx) * K, Y = y => top + 30 + half + (y - my) * K;
            for (const q of V) { q[0] = X(q[0]); q[1] = Y(q[1]); } for (const q of [...F, ...E]) { q.x = X(q.x); q.y = Y(q.y); } for (const r of roofs) { r.a = X(r.a); r.b = X(r.b); r.y = Y(r.y); r.H *= K; } S *= K;
            // les traits : rangés de haut en bas, chacun avec un nom (couché, debout ou penché ; la rangée, la place)
            const near = cell === 'c' ? S * .7 : cell === 't' ? S / 2 : S * .866; E.forEach((e, i) => { e.i = i; const dx = Math.abs(V[e.a][0] - V[e.b][0]), dy = Math.abs(V[e.a][1] - V[e.b][1]); e.o = dy < 1 ? 'h' : dx < 1 ? 'v' : 'd'; });
            const order = E.slice().sort((a, b) => (Math.abs(a.y - b.y) > 1 ? a.y - b.y : a.x - b.x)), to = []; order.forEach((e, i) => { to[e.i] = i; }); F.forEach(f => { f.e = f.e.map(i => to[i]); });
            for (const o of 'hvd') { const rows = []; for (const e of order) if (e.o === o) { let r = rows.find(q => Math.abs(q.y - e.y) < 2); if (!r) rows.push(r = {y: e.y, n: 0}); e.l = rows.indexOf(r) + 1; e.c = ++r.n; } }
            for (const e of order) { e.z = Math.max(20, near / 2); if (cell === 'c') { e.w = e.o === 'h' ? S * .6 : Math.max(40, S * .4); e.h = e.o === 'h' ? Math.max(40, S * .4) : S * .6; } delete e.i; }
            for (const f of F) { f.R = Math.max(...f.v.map(i => hyp(V[i][0] - f.x, V[i][1] - f.y))); f.r = Math.min(...f.e.map(i => hyp(order[i].x - f.x, order[i].y - f.y))); }
            // le tour des cases : des boucles de points, faites des traits qui ne touchent qu'une case
            const rim = [], used = new Set(), edge = order.filter(e => e.f.length < 2), other = (e, p) => (e.a === p ? e.b : e.a); for (const e0 of edge) { if (used.has(e0)) continue; const L = [e0.a]; let e = e0, at = e0.a; while (e) { used.add(e); at = other(e, at); L.push(at); e = edge.find(x => !used.has(x) && (x.a === at || x.b === at)); } rim.push(L); }
            return {V, F, E: order, S, roofs, rim, cell, sh, n, page: disc ? [38, top, 924, 924] : [500 - w0 * K / 2 - 30, top, w0 * K + 60, h0 * K + 60]};
        }

        /* ── l'ordinateur : d (traits faits), r (côtés qui manquent à chaque case), w (ce que vaut chaque case) ── */
        const tab = g => g.t || (g.t = {f0: Int16Array.from(g.E, e => e.f[0]), f1: Int16Array.from(g.E, e => e.f[1] ?? -1), fe: g.F.map(f => f.e), nE: g.E.length, nF: g.F.length});
        const load = (s, g) => { const d = Uint8Array.from(s.e, z => (z ? 1 : 0)); return {d, r: Int8Array.from(g.F, f => f.e.reduce((n, e) => n + 1 - d[e], 0)), w: Int8Array.from(g.F, (_, i) => (s.x2.includes(i) ? 2 : 1)), t: tab(g)}; };
        const dup = b => ({d: b.d.slice(), r: b.r.slice(), w: b.w, t: b.t});
        const trace = (b, e) => { const {f0, f1} = b.t, p = f0[e], q = f1[e]; let v = 0; b.d[e] = 1; if (--b.r[p] === 0) v += b.w[p]; if (q >= 0 && --b.r[q] === 0) v += b.w[q]; return v; };
        const closes = (b, e) => b.r[b.t.f0[e]] === 1 || (b.t.f1[e] >= 0 && b.r[b.t.f1[e]] === 1), safe = (b, e) => b.r[b.t.f0[e]] > 2 && (b.t.f1[e] < 0 || b.r[b.t.f1[e]] > 2);
        const list = (b, ok) => { const o = []; for (let e = 0; e < b.t.nE; e++) if (!b.d[e] && (!ok || ok(b, e))) o.push(e); return o; }, across = (b, e, f) => (b.t.f0[e] === f ? b.t.f1[e] : b.t.f0[e]), left = (b, f, not = -1) => { for (const e of b.t.fe[f]) if (!b.d[e] && e !== not) return e; return -1; };
        /** ferme tout ce qui peut l'être ; rend ce que cela rapporte */
        const eat = b => { let v = 0, go = true; while (go) { go = false; for (let f = 0; f < b.t.nF; f++) if (b.r[f] === 1) { v += trace(b, left(b, f)); go = true; } } return v; };
        /** les chemins : des cases à la suite, à qui il manque deux côtés ; v : leur valeur, last : celle des dernières qu'on peut laisser, ctl : on peut en laisser */
        const chains = b => {
            const seen = new Uint8Array(b.t.nF), out = [];
            for (let f = 0; f < b.t.nF; f++) {
                if (b.r[f] !== 2 || seen[f]) continue; seen[f] = 1; let loop = false;
                const side = e => { const L = []; let h = f; for (;;) { const n = across(b, e, h); if (n === f) { loop = true; break; } if (n < 0 || b.r[n] !== 2 || seen[n]) break; seen[n] = 1; L.push(n); h = n; e = left(b, n, e); } return L; };
                const a = left(b, f), A = side(a), B = loop ? [] : side(left(b, f, a)), c = [...A.reverse(), f, ...B], n = c.length, w = i => b.w[c[i]]; let v = 0; for (const x of c) v += b.w[x];
                out.push({c, v, loop, ctl: loop ? n > 3 : n > 2, last: loop ? (n > 3 ? w(0) + w(1) + w(2) + w(3) : 0) : n > 2 ? Math.min(w(0) + w(1), w(n - 1) + w(n - 2)) : 0});
            }
            return out;
        };
        const run = (b, ch) => { for (const f of ch.c) for (let e = left(b, f); e >= 0; e = left(b, f)) trace(b, e); return b; };
        const ends = b => b.r.some(z => z > 2), low = L => L.reduce((a, x) => (!a || x.v < a.v || (x.v === a.v && x.loop && !a.loop) ? x : a), null);
        /** ce que gagne (en écart) celui qui doit ouvrir un chemin : compte rapide, on ouvre toujours le plus petit */
        const quick = b => {
            let L = chains(b); if (!L.length) return 0; let q = []; if (!ends(b)) q = L.sort((x, y) => x.v - y.v || y.loop - x.loop); else { b = dup(b); while (L.length) { const ch = low(L); q.push(ch); run(b, ch); L = chains(b); } }
            let f = 0; for (let i = q.length - 1; i >= 0; i--) { const {v, ctl, last} = q[i]; f = -Math.max(v + f, ctl ? v - 2 * last - f : -999); } return f;
        };
        /** le même compte, en essayant tous les chemins (tant qu'il reste du temps) */
        const open = (b, memo, lim) => {
            const L = chains(b); if (!L.length) return 0; const key = b.d.join(''), z = memo.get(key); if (z !== undefined) return z; if (Date.now() > lim) return quick(b);
            const knot = ends(b), seen = new Set(); let best = -999;
            for (const ch of L.sort((x, y) => x.v - y.v).slice(0, 9)) { const k = `${ch.loop}|${ch.c.length}|${ch.v}|${ch.last}`; if (!knot && seen.has(k)) continue; seen.add(k); const rest = open(run(dup(b), ch), memo, lim); best = Math.max(best, -Math.max(ch.v + rest, ch.ctl ? ch.v - 2 * ch.last - rest : -999)); }
            memo.set(key, best); return best;
        };
        /** les derniers traits sûrs, tous essayés : l'écart pour celui qui doit jouer */
        const plan = (b, memo, lim) => { const key = b.d.join(''), z = memo.get(key); if (z !== undefined) return z; let best = -999; if (lim.n++ > 40000 || (lim.n % 64 === 0 && Date.now() > lim.t)) lim.out = true; if (!lim.out) for (let e = 0; e < b.t.nE; e++) if (!b.d[e] && safe(b, e)) { const q = dup(b); trace(q, e); best = Math.max(best, -plan(q, memo, lim)); } if (best === -999) best = quick(b); memo.set(key, best); return best; };
        /** une suite au hasard de traits sûrs, puis le compte rapide : l'écart pour celui qui doit jouer */
        const guess = (b, S, R) => { const q = dup(b), L = S.slice(); let k = 0; for (let i = L.length - 1; i >= 0; i--) { const j = Math.floor(R() * (i + 1)), e = L[j]; L[j] = L[i]; if (!q.d[e] && safe(q, e)) { trace(q, e); k++; } } const z = quick(q); return k % 2 ? -z : z; };
        const worth = (b, R, lim) => { const S = list(b, safe); if (!S.length) return open(b, new Map(), lim); if (S.length < 9) return plan(b, new Map(), {n: 0, t: lim}); let v = 0; for (let i = 0; i < 60; i++) v += guess(b, S, R); return v / 60; };
        /** les cases à prendre : « sure » quand il n'y a pas à hésiter ; sinon prendre, ou laisser les dernières pour garder la main */
        const grab = b => {
            const out = []; for (let f = 0; f < b.t.nF; f++) {
                if (b.r[f] !== 1) continue; const L = [f]; let e = left(b, f), h = f, cut = -1; const first = e;
                for (;;) { const n = across(b, e, h); if (n < 0 || b.r[n] > 2) { cut = L.length === 2 ? e : -1; break; } L.push(n); if (b.r[n] === 1) { cut = L.length === 4 ? b.t.fe[L[1]].find(x => !b.d[x] && b.t.fe[L[2]].includes(x)) : -1; break; } h = n; e = left(b, n, e); }
                out.push({e: first, cut, v: L.reduce((t, x) => t + b.w[x], 0)});
            }
            return out;
        };
        const pick = (L, R) => L[Math.floor(R() * L.length)];
        /** le trait qui ouvre un chemin : au milieu quand il n'a que deux cases (l'autre ne peut pas en laisser) */
        const opener = (b, ch, R) => { if (ch.c.length === 2) { const m = b.t.fe[ch.c[0]].find(e => !b.d[e] && b.t.fe[ch.c[1]].includes(e)); if (m != null) return m; } return pick(b.t.fe[ch.c[0]].filter(e => !b.d[e]), R); };
        const simple = (b, R) => { const C = list(b, closes); if (C.length) return pick(C, R); const S = list(b, safe); if (S.length) return pick(S, R); const ch = low(chains(b)); return ch ? opener(b, ch, R) : pick(list(b), R); };
        function hard(b, R, ms) {
            const lim = Date.now() + ms, G = grab(b);
            if (G.length) { const sure = G.find(x => x.cut < 0); if (sure) return sure.e; const cuts = new Set(G.map(x => x.cut)); if (cuts.size > 1) return G[0].e; const q = dup(b); eat(q); if (!list(q).length) return G[0].e; return worth(q, R, lim) < -G[0].v ? G[0].cut : G[0].e; }
            const S = list(b, safe);
            if (!S.length) { const memo = new Map(), L = chains(b); let best = null, top = -999; for (const ch of L) { const rest = open(run(dup(b), ch), memo, lim), u = -Math.max(ch.v + rest, ch.ctl ? ch.v - 2 * ch.last - rest : -999); if (u > top) { top = u; best = ch; } } return best ? opener(b, best, R) : pick(list(b), R); }
            if (S.length < 13) { const memo = new Map(), z = {n: 0, t: lim}, V = S.map(e => { const q = dup(b); trace(q, e); return -plan(q, memo, z); }); if (!z.out) { const top = Math.max(...V); return pick(S.filter((_, i) => V[i] === top), R); } }
            const C = S.slice(); while (C.length > 28) C.splice(Math.floor(R() * C.length), 1); const V = C.map(() => 0), B = C.map(e => { const q = dup(b); trace(q, e); return q; }); let n = 0; while (Date.now() < lim - ms * .25 && n < 400) { for (let i = 0; i < C.length; i++) V[i] -= guess(B[i], S, R); n++; }
            return C[V.indexOf(Math.max(...V))];
        }
        /** à trois ou quatre : quelques traits essayés, la fin de la partie jouée vite plusieurs fois */
        function crowd(b, s, R, ms) {
            const C = list(b, closes); if (C.length) return pick(C, R); let L = list(b, safe); if (!L.length) L = chains(b).sort((x, y) => x.v - y.v).slice(0, 5).map(ch => opener(b, ch, R)); while (L.length > 10) L.splice(Math.floor(R() * L.length), 1); if (L.length === 1) return L[0];
            const V = L.map(() => 0), end = Date.now() + ms, me = s.turn; do L.forEach((e, i) => { const q = dup(b), P = Array(s.pts.length).fill(0); let t = me, m = e, left1 = q.d.reduce((n, z) => n - z, q.t.nE); while (left1-- > 0) { const v = trace(q, m); if (v) P[t] += v; else t = (t + 1) % P.length; if (left1) m = simple(q, R); } V[i] += P[me] - Math.max(...P.filter((_, k) => k !== me)); }); while (Date.now() < end); return L[V.indexOf(Math.max(...V))];
        }

        const LAB = {h: 'Trait couché, rangée {l}, place {c}', v: 'Trait debout, rangée {l}, place {c}', d: 'Trait penché, rangée {l}, place {c}'}, label = e => [LAB[e.o], {l: e.l, c: e.c}];
        const free = s => s.e.map((z, i) => (z ? -1 : i)).filter(i => i >= 0);
        API.petitscarres = {
            size: c => { const [, y, , h] = geo(c).page; return [1000, Math.round(y + h + 28)]; },
            create(c, X) {
                const g = geo(c), nb = clamp(c.players?.length || 2, 2, 4), s = {turn: 0, over: false, e: g.E.map(e => (c.edge && e.f.length < 2 ? 9 : 0)), f: g.F.map(() => 0), k: g.F.map(() => 0), x2: [], pts: Array(nb).fill(0), got: Array(nb).fill(0)};
                if (c.double) { const L = g.F.map((_, i) => i); for (let k = Math.max(1, Math.round(L.length / 6)); k > 0; k--) s.x2.push(L.splice(Math.floor(X.rand() * L.length), 1)[0]); s.x2.sort((a, b) => a - b); }
                return s;
            },
            legal: s => (s.over ? [] : free(s).map(e => ({e}))),
            play(s, m, c) {
                const g = geo(c), p = s.turn; let n = 0; s.e[m.e] = p + 1;
                for (const f of g.E[m.e].f) if (!s.f[f] && g.F[f].e.every(e => s.e[e])) { s.f[f] = p + 1; s.k[f] = s.got[p]++; s.pts[p] += s.x2.includes(f) ? 2 : 1; n++; }
                s.over = s.f.every(Boolean); if (!n) s.turn = (p + 1) % s.pts.length;
                return {anim: {ms: 420}, snd: n ? 'prise' : 'pose', say: s.over || !n ? null : n > 1 ? ['Deux cases fermées d’un coup : on rejoue.'] : ['Une case fermée : on rejoue.']};
            },
            tell: (s, m, c) => label(geo(c).E[m.e]),
            points: (s, c) => (s.over ? [] : free(s).map(i => { const e = geo(c).E[i]; return {id: `e${i}`, x: e.x, y: e.y, ...(e.w ? {w: e.w, h: e.h} : {r: e.z}), label: label(e), k: 'pick'}; })),
            tap: (s, c, id) => { const e = Number(String(id).slice(1)); return s.e[e] === 0 ? {move: {e}} : {}; },
            score: (s, c, p) => s.pts[p],
            status: (s, c, N) => ['À {name} de tracer un trait.', {name: N[s.turn]}],
            result(s, c) {
                const P = s.pts, top = Math.max(...P), win = P.map((v, i) => (v === top ? i : -1)).filter(i => i >= 0), x2 = s.x2.length, [a, b, d] = win.map(i => nom(c, i));
                if (win.length === P.length) return {draw: true, win: [], pts: P, text: [x2 ? 'Égalité : {n} points chacun.' : 'Égalité : {n} cases chacun.', {n: top}]};
                if (win.length === 1) return {win, pts: P, text: P.length === 2 ? [x2 ? '{name} gagne, {a} points à {b}.' : '{name} gagne, {a} cases à {b}.', {name: a, a: top, b: Math.min(...P)}] : [x2 ? '{name} gagne avec {n} points.' : '{name} gagne avec {n} cases.', {name: a, n: top}]};
                return {win, pts: P, text: win.length === 2 ? ['{a} et {b} sont à égalité en tête : {n} chacun.', {a, b, n: top}] : ['{a}, {b} et {c} sont à égalité en tête : {n} chacun.', {a, b, c: d, n: top}]};
            },
            ai(s, c, level, X) {
                const b = load(s, geo(c)), R = X.rand; if (level === 'facile') { const C = list(b, closes); if (C.length && R() < .7) return {e: pick(C, R)}; const S = list(b, safe); return {e: pick(S.length && R() < .45 ? S : list(b), R)}; }
                return {e: level === 'moyen' ? simple(b, R) : s.pts.length > 2 ? crowd(b, s, R, 420) : hard(b, R, 700)};
            },
            _: {geo, load, chains, quick, open, eat, grab, hard, simple, list, safe, closes, trace, dup},
        };
    }

    /* ═════════ ✳️ La croix des cinq points : chaque point ajouté doit en aligner cinq (ou quatre) ; chaque trait est gardé ═════════ */
    {
        const N = 44, DIR = [[1, 0], [0, 1], [1, 1], [1, -1]], MAX = 300, len = c => (String(c.len) === '4' ? 4 : 5), touch = c => c.rule !== 'd';
        /** les formes de départ : des carrés pleins (1), dont on ne garde que le tour, un point tous les pas ; la croix a ainsi 36 points (ou 24) */
        const FONT = {A: '111/101/111/101/101', B: '110/101/110/101/110', C: '111/100/100/100/111', D: '110/101/101/101/110', E: '111/100/110/100/111', F: '111/100/110/100/100', G: '111/100/101/101/111', H: '101/101/111/101/101', I: '111/010/010/010/111', J: '001/001/001/101/111', K: '101/101/110/101/101', L: '100/100/100/100/111', M: '10001/11011/10101/10001/10001', N: '1001/1101/1011/1001/1001', O: '111/101/101/101/111', P: '111/101/111/100/100', Q: '111/101/101/111/001', R: '111/101/110/101/101', S: '111/100/111/001/111', T: '111/010/010/010/010', U: '101/101/101/101/111', V: '101/101/101/101/010', W: '10001/10001/10101/11011/10001', X: '101/101/010/101/101', Y: '101/101/010/010/010', Z: '111/001/010/100/111'}, CROSS = '010/111/010';
        const first = c => { const x = [...String(c.letter || c.players?.[0]?.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase()][0]; return FONT[x] ? x : ''; };
        const BASE = {}, base = c => { // les points de départ, au milieu de la feuille
            const L = c.start === 'ini' ? first(c) : '', k = L ? len(c) - 2 : c.start === '24' ? 2 : 3, key = `${L}${k}`; if (BASE[key]) return BASE[key];
            const R = (L ? FONT[L] : CROSS).split('/'), on = (x, y) => (R[y]?.[x] === '1' ? 1 : 0), S = new Map(), add = (x, y) => S.set(`${x},${y}`, [x, y]), W = R[0].length, H = R.length;
            for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) { if (on(x, y) !== on(x, y - 1)) for (let i = 0; i <= k; i++) add(x * k + i, y * k); if (on(x, y) !== on(x - 1, y)) for (let i = 0; i <= k; i++) add(x * k, y * k + i); }
            const ox = Math.round((N - 1 - W * k) / 2), oy = Math.round((N - 1 - H * k) / 2); return (BASE[key] = [...S.values()].map(([x, y]) => [x + ox, y + oy]));
        };
        /* la feuille : p (points), u (traits déjà faits, par direction), L (coups permis) ; un coup : direction, début du trait, place du point ajouté */
        const code = (d, x, y, i) => d | i << 2 | x << 5 | y << 11, dec = m => { const d = m & 3, i = m >> 2 & 7, x = m >> 5 & 63, y = m >> 11, [a, b] = DIR[d]; return {d, x, y, px: x + a * i, py: y + b * i}; };
        const same = (a, b) => a && b && a.d === b.d && a.x === b.x && a.y === b.y && a.px === b.px && a.py === b.py;
        /** le trait qui commence là : la place du seul point qui manque, ou −1 */
        const need = (b, d, x, y) => { const [a, e] = DIR[d], n = b.n, X = x + a * (n - 1), Y = y + e * (n - 1); if (x < 0 || y < 0 || Y < 0 || X >= N || Y >= N || y >= N) return -1; const u = b.u[d], t = b.t; let k = y * N + x, w = -1; const st = e * N + a; for (let i = 0; i < n; i++, k += st) { if (i < t && u[k]) return -1; if (!b.p[k]) { if (w >= 0) return -1; w = i; } } return w; };
        const put = (b, d, x, y, i) => { // trace, puis tient la liste des coups à jour
            const [a, e] = DIR[d], st = e * N + a, k0 = y * N + x, P = k0 + st * i; b.p[P] = 1; for (let j = 0; j < b.t; j++) b.u[d][k0 + st * j] = 1;
            const L = []; for (const m of b.L) { const D = m & 3, X = m >> 5 & 63, Y = m >> 11; if (need(b, D, X, Y) >= 0) L.push(m); }
            const px = x + a * i, py = y + e * i; for (let D = 0; D < 4; D++) for (let j = 0; j < b.n; j++) { const X = px - DIR[D][0] * j, Y = py - DIR[D][1] * j, w = need(b, D, X, Y); if (w >= 0) L.push(code(D, X, Y, w)); } b.L = L;
        };
        const load = (s, c) => { const b = {n: len(c), t: touch(c) ? len(c) - 1 : len(c), p: new Uint8Array(N * N), u: DIR.map(() => new Uint8Array(N * N)), L: []}; for (const [x, y] of base(c)) b.p[y * N + x] = 1; for (const [d, x, y, px, py] of s.l) { b.p[py * N + px] = 1; for (let j = 0; j < b.t; j++) b.u[d][(y + DIR[d][1] * j) * N + x + DIR[d][0] * j] = 1; } for (let d = 0; d < 4; d++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const w = need(b, d, x, y); if (w >= 0) b.L.push(code(d, x, y, w)); } return b; };
        const dup = b => ({n: b.n, t: b.t, p: b.p.slice(), u: b.u.map(z => z.slice()), L: b.L.slice()}), go = (b, m) => put(b, m & 3, m >> 5 & 63, m >> 11, m >> 2 & 7);
        let LM = {k: '', v: null}; const moves = (s, c) => { const k = `${c.start}|${first(c)}|${c.len}|${c.rule}|${s.l.join(';')}`; if (LM.k !== k) LM = {k, v: load(s, c).L.map(dec)}; return LM.v; };

        /* chercher une longue partie : des suites tirées au hasard, on garde la meilleure et on repart d'elle */
        let KEEP = {k: '', seq: []};
        const dig = (b, R, end) => { let cur = dup(b), best = []; const seq = []; while (cur.L.length) { for (const m of cur.L) { if (best.length && Date.now() > end) return best; const q = dup(cur), t = [...seq, m]; go(q, m); while (q.L.length && t.length < MAX) { const z = q.L[Math.floor(R() * q.L.length)]; t.push(z); go(q, z); } if (t.length > best.length) best = t; } const z = best[seq.length]; if (z == null) break; seq.push(z); go(cur, z); } return best; };
        /** la meilleure suite trouvée en ms millisecondes depuis cette feuille (elle est gardée pour les coups suivants) */
        function search(s, c, ms) {
            const b = load(s, c), k = `${c.start}|${first(c)}|${c.len}|${c.rule}`, past = s.l.map(([d, x, y, px, py]) => code(d, x, y, Math.max(Math.abs(px - x), Math.abs(py - y)))), end = Date.now() + ms, R = seeded(past.join()); if (!b.L.length) return [];
            let best = KEEP.k === k && past.every((m, i) => KEEP.seq[i] === m) ? KEEP.seq.slice(past.length) : []; do { const z = dig(b, R, end); if (z.length > best.length) best = z; } while (Date.now() < end); KEEP = {k, seq: [...past, ...best]}; return best.map(dec);
        }

        const TELL = ['Trait couché, colonnes {a} à {b}', 'Trait debout, rangées {a} à {b}', 'Trait qui descend, colonnes {a} à {b}', 'Trait qui monte, colonnes {a} à {b}'];
        const box = (s, c) => { let a = N, b = N, d = 0, e = 0; const see = (x, y) => { a = Math.min(a, x); d = Math.max(d, x); b = Math.min(b, y); e = Math.max(e, y); }; base(c).forEach(z => see(...z)); s.l.forEach(z => see(z[3], z[4])); return [a, b, d, e]; };
        const view = (s, c) => { const [a, b, d, e] = box(s, c), S = Math.min(80, 946 / (Math.max(d - a, e - b) + 2.8)); return {S, x: 493 - (a + d) / 2 * S, y: 493 - (b + e) / 2 * S, a, b}; };
        const say = (m, s, c) => { const [a, b] = box(s, c), n = len(c) - 1, q = m.d === 1 ? m.y - b + 2 : m.x - a + 2; return [TELL[m.d], {a: q, b: q + n}]; }, at = (s, c, x, y) => { const [a, b] = box(s, c); return {c: x - a + 2, l: y - b + 2}; };
        /** les points possibles : un par place, avec ses traits */
        const spots = (s, c) => { const M = new Map(); for (const m of moves(s, c)) { const k = `p${m.px}_${m.py}`; if (!M.has(k)) M.set(k, []); M.get(k).push(m); } return M; };
        /** le bout à toucher pour choisir un trait : pas le point ajouté, plutôt un bout que les autres traits ne couvrent pas, plutôt le plus loin */
        const tip = (m, L, n) => { const [a, b] = DIR[m.d], j = Math.max(Math.abs(m.px - m.x), Math.abs(m.py - m.y)), on = q => L.some(z => { const k = a ? (m.x + a * q - z.x) * a : m.y + b * q - z.y; return z !== m && z.d === m.d && k >= 0 && k <= n; }), cost = q => (q === j ? 100 : 0) + (on(q) ? 10 : 0) - Math.abs(q - j); return cost(0) <= cost(n) ? 0 : n; };

        API.croix5 = {
            size: () => [1000, 1000],
            create: (c, X) => ({turn: 0, over: false, l: [], a: 0, who: '', tree: 0}),
            legal: (s, c) => (s.over ? [] : moves(s, c)),
            play(s, m, c, X) {
                if (m.zero) { s.l = []; s.a = 0; return {say: ['Tout est remis en place.']}; }
                s.l.push([m.d, m.x, m.y, m.px, m.py]); if (m.a) s.a = 1; const n = s.l.length, p = X?.people?.[n - 1]; s.over = n >= MAX || !moves(s, c).length; if (s.over) { s.who = p?.name || ''; s.tree = X?.people?.length ? 1 : 0; }
                return {anim: {ms: s.over && c.film ? 1500 + 45 * n : 380}, film: !!(s.over && c.film), snd: 'pose', say: !s.over && p?.name ? ['N° {n} : {name}', {n, name: p.name}] : null};
            },
            tell: (s, m, c) => (m.zero ? ['Tout est remis en place.'] : say(m, s, c)),
            points(s, c, sel) {
                if (s.over) return []; const V = view(s, c), r = Math.max(20, V.S * .45), P = spots(s, c), xy = (x, y) => ({x: V.x + x * V.S, y: V.y + y * V.S, r}), out = [];
                if (sel?.id && P.has(sel.id)) {
                    const L = P.get(sel.id), n = len(c) - 1; out.push({id: sel.id, ...xy(L[0].px, L[0].py), k: 'sel', label: ['Changer de point']});
                    L.forEach((m, i) => { const [a, b] = DIR[m.d], q = tip(m, L, n); out.push({id: `t${i}`, ...xy(m.x + a * q, m.y + b * q), k: 'go', label: say(m, s, c)}); });
                } else if (c.show) for (const [id, L] of P) { const q = at(s, c, L[0].px, L[0].py); out.push({id, ...xy(L[0].px, L[0].py), k: 'pick', label: L.length > 1 ? ['Point possible, colonne {c}, rangée {l}, {n} traits au choix', {...q, n: L.length}] : ['Point possible, colonne {c}, rangée {l}', q]}); }
                else { // sans aide : toutes les places vides à côté d'un point
                    const b = load(s, c); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; if (b.p[k]) continue; let near = false; for (const e of [1, N, N + 1, N - 1]) if (b.p[k + e] || b.p[k - e]) near = true; if (near) out.push({id: `p${x}_${y}`, ...xy(x, y), k: 'pick', label: ['Place vide, colonne {c}, rangée {l}', at(s, c, x, y)]}); }
                }
                out.push({id: 'aide', k: 'btn', label: ['💡 Un bon point']}); if (s.l.length) out.push({id: 'zero', k: 'btn', label: ['↻ Recommencer']}); return out;
            },
            tap(s, c, id, sel) {
                if (id === 'zero') return {move: {zero: 1}}; if (id === 'aide') { const L = search(s, c, 450); return L.length ? {sel: {h: L[0]}, say: ['Essaie ce point : il peut mener à {n} traits.', {n: s.l.length + L.length}]} : {}; }
                const P = spots(s, c); if (sel?.id && id[0] === 't') { const m = P.get(sel.id)?.[Number(id.slice(1))]; return m ? {move: m} : {sel: null}; }
                if (sel?.id === id) return {sel: null}; const L = P.get(id); if (!L) return {sel: null, say: [len(c) === 4 ? 'Ce point n’en aligne pas quatre.' : 'Ce point n’en aligne pas cinq.']};
                if (L.length === 1) return {move: L[0]}; if (sel?.h && L.some(m => same(m, sel.h))) return {move: L.find(m => same(m, sel.h))}; return {sel: {id}, say: ['{n} traits passent par ce point : touche le bout de celui que tu veux.', {n: L.length}]};
            },
            score: s => s.l.length,
            status(s, c) {
                const n = s.l.length, m = moves(s, c).length; if (!n) return [c.show ? 'Touche un point possible pour tracer ton premier trait.' : len(c) === 4 ? 'Cherche un point qui en aligne quatre.' : 'Cherche un point qui en aligne cinq.'];
                if (!c.show) return n === 1 ? ['Un trait tracé.'] : ['{n} traits tracés.', {n}]; return n === 1 ? ['Un trait tracé, {m} coups possibles.', {m}] : m === 1 ? ['{n} traits tracés, un seul coup possible.', {n}] : ['{n} traits tracés, {m} coups possibles.', {n, m}];
            },
            result(s, c) {
                const n = s.l.length, v = {n, name: s.who}; if (s.a) return {win: [], text: ['L’ordinateur s’arrête après {n} traits.', v]}; if (n >= MAX) return {win: [0], pts: [n], text: ['La feuille est pleine : {n} traits !', v]};
                return {win: [0], pts: [n], text: n === 1 ? ['Bloqué après un seul trait.'] : s.who ? ['Bloqué après {n} traits : tu es monté jusqu’à l’ancêtre n° {n}, {name}.', v] : s.tree ? ['Bloqué après {n} traits. L’ancêtre n° {n} manque encore dans ton arbre : à toi de le trouver !', v] : c.start === '36' && len(c) === 5 && touch(c) ? ['Bloqué après {n} traits. Le record connu est de 178.', v] : ['Bloqué après {n} traits.', v]};
            },
            best: s => (s.a || !s.l.length ? null : {v: s.l.length, label: s.l.length === 1 ? ['Un trait'] : ['{n} traits', {n: s.l.length}]}),
            /** le coup de l'ordinateur pour « Regarder une partie » */
            auto(s, c, ms = 130) { const L = s.over ? [] : search(s, c, ms); return L.length ? {...L[0], a: 1} : null; },
            _: {base, FONT, load, moves, search, spots, view, first, len, DIR},
        };
    }

    /* ═════════ 🚪 L'armoire à sortir : des meubles qui glissent dans tous les sens ; toutes les places possibles sont comptées ═════════ */
    {
        const W = 4, H = 5, N = 20, S = 200, X0 = 100, Y0 = 34, DIM = [[0, 0], [1, 1], [1, 2], [2, 1], [2, 2]]; // 1 petit, 2 debout, 3 couché, 4 l'armoire
        const ROOMS = {f: ['BAACBAACDEEFD..F....', 8], m: ['BAACBAACD..EDFFEG..H', 13], d: ['BAACBAACDEEFDGHFI..J', 81]};
        const parse = R => Object.entries([...R].reduce((o, k, i) => { if (k !== '.') (o[k] = o[k] || []).push(i); return o; }, {})).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, l]) => { const w = new Set(l.map(i => i % W)).size, h = new Set(l.map(i => Math.floor(i / W))).size; return [w * h === 4 ? 4 : h === 2 ? 2 : w === 2 ? 3 : 1, l[0] % W, Math.floor(l[0] / W)]; });
        const free = (b, i, x, y) => { const [w, h] = DIM[b[i][0]]; return x >= 0 && y >= 0 && x + w <= W && y + h <= H && b.every(([z, X, Y], j) => j === i || x >= X + DIM[z][0] || X >= x + w || y >= Y + DIM[z][1] || Y >= y + h); };
        /** les places où le meuble i peut glisser : [x, y, rang de la place d'avant] ; la première est la sienne */
        const reach = (b, i) => { const Q = [[b[i][1], b[i][2], -1]], seen = new Set([Q[0].slice(0, 2).join()]); for (let h = 0; h < Q.length; h++) for (const [a, e] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const x = Q[h][0] + a, y = Q[h][1] + e; if (!seen.has(`${x},${y}`) && free(b, i, x, y)) { seen.add(`${x},${y}`); Q.push([x, y, h]); } } return Q; };
        const way = (b, i, x, y) => { const Q = reach(b, i), out = []; for (let k = Q.findIndex(q => q[0] === x && q[1] === y); k >= 0; k = Q[k][2]) out.unshift([Q[k][0], Q[k][1]]); return out; };

        /* toutes les places atteignables depuis un départ : vingt cases de trois bits dans deux nombres (deux meubles de même forme se valent), puis le nombre de coups jusqu'à la porte */
        const MASK = [[]], LO = [[]], HI = [[]], NEI = [[]];
        for (let z = 1; z < 5; z++) {
            const [w, h] = DIM[z]; MASK[z] = []; LO[z] = []; HI[z] = [];
            for (let p = 0; p < N; p++) { let m = 0, lo = 0, hi = 0; const x = p % W, y = Math.floor(p / W); if (x + w > W || y + h > H) m = -1; else for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = p + j * W + i, k = i || j ? 5 : z; m |= 1 << q; if (q < 10) lo |= k << 3 * q; else hi |= k << 3 * (q - 10); } MASK[z].push(m); LO[z].push(lo); HI[z].push(hi); }
            NEI[z] = MASK[z].map((m, p) => (m < 0 ? [] : [p % W ? p - 1 : -1, p % W < W - 1 ? p + 1 : -1, p - W, p + W].filter(q => q >= 0 && q < N && MASK[z][q] >= 0)));
        }
        const code = b => b.reduce((o, [z, x, y]) => [o[0] + LO[z][y * W + x], o[1] + HI[z][y * W + x]], [0, 0]);
        function world(b, cap = 90000) {
            let size = 1 << 15, tab = new Int32Array(size), A = new Int32Array(1 << 14), B = new Int32Array(1 << 14), n = 0; const Q = new Int32Array(N);
            const slot = (a, e) => { let h = Math.imul(a, 0x9E3779B1) ^ Math.imul(e, 0x85EBCA77); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h = ((h ^ h >>> 13) >>> 0) & size - 1; while (tab[h] && (A[tab[h] - 1] !== a || B[tab[h] - 1] !== e)) h = h + 1 & size - 1; return h; };
            const add = (a, e) => { const h = slot(a, e); if (tab[h]) return; if (n === A.length) { const x = new Int32Array(n * 2), y = new Int32Array(n * 2); x.set(A); y.set(B); A = x; B = y; } A[n] = a; B[n] = e; tab[h] = ++n; if (n * 2 > size) { size *= 2; tab = new Int32Array(size); for (let i = 0; i < n; i++) tab[slot(A[i], B[i])] = i + 1; } };
            const each = (i, f) => { const a = A[i], e = B[i]; let occ = 0; for (let q = 0; q < 10; q++) { if (a >> 3 * q & 7) occ |= 1 << q; if (e >> 3 * q & 7) occ |= 1 << q + 10; } for (let p = 0; p < N; p++) { const z = p < 10 ? a >> 3 * p & 7 : e >> 3 * (p - 10) & 7; if (!z || z === 5) continue; const M = MASK[z], o = occ & ~M[p]; let seen = 1 << p, h = 0, t = 1; Q[0] = p; while (h < t) for (const q of NEI[z][Q[h++]]) if (!(seen >> q & 1) && !(M[q] & o)) { seen |= 1 << q; Q[t++] = q; f(a - LO[z][p] + LO[z][q], e - HI[z][p] + HI[z][q]); } } };
            add(...code(b)); for (let h = 0; h < n && n < cap; h++) each(h, add);
            const D = new Int16Array(n).fill(-1); let F = []; for (let i = 0; i < n; i++) if ((B[i] >> 9 & 7) === 4) { D[i] = 0; F.push(i); } let d = 0; const wins = F.length; while (F.length) { d++; const G = []; for (const i of F) each(i, (a, e) => { const j = tab[slot(a, e)] - 1; if (j >= 0 && D[j] < 0) { D[j] = d; G.push(j); } }); F = G; }
            const get = i => { const o = []; for (let p = 0; p < N; p++) { const z = p < 10 ? A[i] >> 3 * p & 7 : B[i] >> 3 * (p - 10) & 7; if (z && z < 5) o.push([z, p % W, Math.floor(p / W)]); } return o.sort((q, r) => r[0] - q[0]); };
            return {n, D, full: n < cap, wins, max: wins ? d - 1 : -1, get, at: x => { const j = tab[slot(...code(x))] - 1; return j < 0 ? null : D[j]; }};
        }
        let NEAR = []; /** le plus petit nombre de coups jusqu'à la porte */ const far = b => { for (const w of NEAR) { const d = w.at(b); if (d != null) return d; } const w = world(b); NEAR = [w, ...NEAR].slice(0, 2); return w.D[0]; };
        const good = s => { const d = far(s.b); if (d < 1) return null; for (let i = 0; i < s.b.length; i++) for (const [x, y] of reach(s.b, i).slice(1)) if (far(s.b.map((z, j) => (j === i ? [z[0], x, y] : z))) === d - 1) return {m: {i, x, y}, d}; return null; };
        /* une chambre au hasard : un mélange de meubles (debout, couchés, petits, et le plus loin qu'il peut aller), toutes ses places comptées, puis une place à la distance voulue */
        const MIX = [[0, 4, 6, 56], [0, 5, 4, 56], [1, 4, 4, 97], [4, 0, 6, 44], [4, 1, 4, 72], [0, 5, 3, 44], [2, 4, 1, 54], [4, 2, 1, 92], [5, 0, 4, 19], [4, 1, 0, 11]], ROLL = new Map();
        function roll(seed, want) {
            const key = `${seed}|${want}`; if (ROLL.has(key)) return ROLL.get(key); const R = seeded(key), L = MIX.filter(m => m[3] >= want); let best = null;
            for (let t = 0; t < 40 && best?.d !== want; t++) {
                const [v, h, s] = L[Math.floor(R() * L.length)], b = []; let occ = 0, ok = true; for (const z of [4, ...Array(v).fill(2), ...Array(h).fill(3), ...Array(s).fill(1)]) { const P = MASK[z].map((m, p) => (m >= 0 && !(m & occ) ? p : -1)).filter(p => p >= 0); if (!P.length) { ok = false; break; } const p = P[Math.floor(R() * P.length)]; occ |= MASK[z][p]; b.push([z, p % W, Math.floor(p / W)]); }
                if (!ok) continue; const w = world(b, 50000), d = Math.min(want, w.max); if (!w.full || d < 1 || best && d <= best.d) continue; const Z = []; w.D.forEach((q, i) => { if (q === d) Z.push(i); }); best = {d, b: w.get(Z[Math.floor(R() * Z.length)])}; NEAR = [w, ...NEAR].slice(0, 2);
            }
            best = best || {d: ROOMS.m[1], b: parse(ROOMS.m[0])}; ROLL.set(key, best); if (ROLL.size > 8) ROLL.delete(ROLL.keys().next().value); return best;
        }

        /* les meubles : ce que chaque forme peut être ; l'objet lu dans l'inventaire (c.inv) d'abord */
        const SHAPE = {1: ['chaise', 'tabouret', 'berceau', 'panier', 'chaudron'], 2: ['lit', 'buffet', 'horloge'], 3: ['lit', 'coffre', 'table', 'banc', 'malle'], 4: ['armoire']};
        const NAME = {armoire: 'L’armoire', lit: 'Le lit', coffre: 'Le coffre', malle: 'La malle', banc: 'Le banc', table: 'La table', buffet: 'Le buffet', horloge: 'L’horloge', chaise: 'La chaise', tabouret: 'Le tabouret', berceau: 'Le berceau', panier: 'Le panier', chaudron: 'Le chaudron'};
        const dress = (b, c, X) => { const pool = (c.src === 'nom' ? [] : c.inv?.items || []).slice(), left = {}, R = X?.rand || Math.random; return b.map(([z]) => { const i = pool.findIndex(q => SHAPE[z].includes(q.k)); if (i >= 0) { const q = pool.splice(i, 1)[0]; return [q.k, String(q.t || '')]; } if (!left[z]?.length) left[z] = SHAPE[z].map(k => [R(), k]).sort((p, q) => p[0] - q[0]).map(q => q[1]); return [left[z].shift(), '']; }); };
        const called = (s, i) => s.k[i][1] || T(NAME[s.k[i][0]]);
        const TO = {'-1,0': '{what} : à gauche', '1,0': '{what} : à droite', '0,-1': '{what} : en haut', '0,1': '{what} : en bas', '-1,-1': '{what} : en haut à gauche', '1,-1': '{what} : en haut à droite', '-1,1': '{what} : en bas à gauche', '1,1': '{what} : en bas à droite'};
        const OUT = {chambre: 'La porte de la chambre', grenier: 'La trappe', cale: 'La passerelle', wagon: 'La porte du wagon'};
        const HAND = {from: null}; // d'où part le meuble qu'on vient de lâcher (glissé au doigt)

        API.armoire = {
            size: () => [1000, 1120],
            create(c, X) { const r = c.level === 'h' ? roll(X?.seed ?? 'a', num(c.coups, 5, 60, 20)) : null, z = ROOMS[c.level] || ROOMS.m, b = r ? r.b : parse(z[0]); return {turn: 0, over: false, b: copy(b), b0: copy(b), k: dress(b, c, X), n: 0, min: r ? r.d : z[1]}; },
            legal: s => (s.over ? [] : s.b.flatMap((_, i) => reach(s.b, i).slice(1).map(([x, y]) => ({i, x, y})))),
            play(s, m) { if (m.zero) { s.b = copy(s.b0); s.n = 0; return {say: ['Tout est remis en place.']}; } s.b[m.i] = [s.b[m.i][0], m.x, m.y]; s.n++; if (s.b[0][1] === 1 && s.b[0][2] === 3) s.over = true; else if (s.n >= 999) { s.over = true; s.lost = 1; } return {anim: {ms: s.over && !s.lost ? 900 : 320}, snd: s.over && !s.lost ? 'gagne' : 'pose'}; },
            tell: (s, m) => (m.zero ? ['Tout est remis en place.'] : [TO[[Math.sign(m.x - s.b[m.i][1]), Math.sign(m.y - s.b[m.i][2])]] || TO['0,1'], {what: called(s, m.i)}]),
            points(s, c, sel) {
                if (s.over) return []; const out = [], on = sel?.id ? Number(sel.id.slice(1)) : -1, go = [];
                s.b.forEach(([z, x, y], i) => { const R = reach(s.b, i), [w, h] = DIM[z], at = (X, Y) => ({x: X0 + (X + w / 2) * S, y: Y0 + (Y + h / 2) * S}); if (R.length < 2) return; out.push({id: `m${i}`, ...at(x, y), w: w * S - 16, h: h * S - 16, k: i === on ? 'sel' : 'pick', label: i === on ? ['Lâcher ce meuble'] : ['{what}, colonne {c}, rangée {l}', {what: called(s, i), c: x + 1, l: y + 1}]}); if (i === on) for (const [X, Y] of R.slice(1)) go.push({id: `c${X}_${Y}`, ...at(X, Y), w: S * .72, h: S * .72, k: 'go', label: ['Glisser jusqu’ici, colonne {c}, rangée {l}', {c: X + 1, l: Y + 1}]}); });
                out.push(...go, {id: 'aide', k: 'btn', main: !!sel?.h, label: sel?.h ? ['▶ Jouer ce coup'] : ['💡 Le bon coup']}); if (s.n) out.push({id: 'zero', k: 'btn', label: ['↻ Tout remettre en place']}); return out;
            },
            tap(s, c, id, sel) {
                if (id === 'zero') return {move: {zero: 1}}; if (id === 'aide') { if (sel?.h) return {move: sel.h}; const q = good(s); return q ? {sel: {h: q.m}, say: q.d === 1 ? ['C’est le dernier coup !'] : ['Suis la flèche : il reste {n} coups au plus court.', {n: q.d}]} : {}; }
                if (id[0] === 'c') { const [x, y] = id.slice(1).split('_').map(Number); return sel?.id ? {move: {i: Number(sel.id.slice(1)), x, y}} : {sel: null}; }
                const i = Number(id.slice(1)), R = reach(s.b, i); return sel?.id === id ? {sel: null} : R.length === 2 ? {move: {i, x: R[1][0], y: R[1][1]}} : R.length > 1 ? {sel: {id}} : {sel: null, say: ['Ce meuble est coincé.']};
            },
            /* glisser au doigt (les écouteurs sont dans la fiche) : quel meuble est là, où il peut aller au plus près du doigt, où il se pose */
            under: (s, x, y) => s.b.findIndex(([z, X, Y]) => x >= X0 + X * S && x < X0 + (X + DIM[z][0]) * S && y >= Y0 + Y * S && y < Y0 + (Y + DIM[z][1]) * S),
            slide(s, i, dx, dy) {
                const R = reach(s.b, i), [, x, y] = s.b[i], tx = x + dx / S, ty = y + dy / S, on = new Set(R.map(q => `${q[0]},${q[1]}`)); let best = [0, 0], d = Infinity; const test = (a, b) => { const q = hyp(a - tx, b - ty); if (q < d) { d = q; best = [(a - x) * S, (b - y) * S]; } };
                for (const [a, b] of R) { const r = on.has(`${a + 1},${b}`), u = on.has(`${a},${b + 1}`), fx = clamp(tx, a, a + 1), fy = clamp(ty, b, b + 1); test(a, b); if (r) test(fx, b); if (u) test(a, fy); if (r && u && on.has(`${a + 1},${b + 1}`)) test(fx, fy); } return best;
            },
            drop(s, i, [dx, dy]) { const [, x, y] = s.b[i]; let m = null, d = Infinity; for (const [a, b] of reach(s.b, i)) { const q = hyp((a - x) * S - dx, (b - y) * S - dy); if (q < d) { d = q; m = {i, x: a, y: b}; } } if (!m || m.x === x && m.y === y) return null; HAND.from = {i, x: x + dx / S, y: y + dy / S}; return m; },
            score: s => s.n,
            status: (s, c) => (!s.n ? c.way === 't' ? ['Touche un meuble, puis sa place. Au plus court : {m} coups.', {m: s.min}] : ['Fais glisser un meuble du doigt, ou touche-le. Au plus court : {m} coups.', {m: s.min}] : s.n === 1 ? ['Un coup joué. Au plus court depuis le départ : {m}.', {m: s.min}] : ['{n} coups joués. Au plus court depuis le départ : {m}.', {n: s.n, m: s.min}]),
            result: s => (s.lost ? {win: [], text: ['999 coups, et l’armoire est toujours là : la partie s’arrête.']} : {win: [0], pts: [s.n], text: s.n <= s.min ? ['L’armoire est sortie en {n} coups : impossible de faire mieux !', {n: s.n}] : ['L’armoire est sortie en {n} coups. Le plus court chemin en demande {m}.', {n: s.n, m: s.min}]}),
            best: s => { const n = s.n - s.min; return s.lost ? null : {v: Math.max(0, n), low: true, label: n <= 0 ? ['Sans un coup de trop'] : n === 1 ? ['Un seul coup de trop'] : ['{n} coups de trop', {n}]}; },
            _: {ROOMS, parse, reach, world, far, good, roll, SHAPE, X0, Y0, S, OUT, NAME, HAND, DIM, way},
        };
    }

    /* ═════════ 🟦 Les carreaux de la cuisine : un carreau, quatre sens, un sol à refaire ═════════ */
    {
        /* au bout de combien de quarts de tour le carreau est le même (4 : jamais avant un tour entier) */
        const SYM = {biais: 4, arcs: 2, petale: 4}, BASE = {biais: 4, moitie: 4, bande: 2, uni: 1}, COIN = {rien: 1, un: 4, deux: 2, quatre: 1}, MID = {rien: 1, rond: 1, losange: 1, fleur: 1, trait: 2};
        const sym = c => (c.tile === 'mien' ? (c.pic?.src ? 4 : Math.max(BASE[c.base] || 4, COIN[c.coin] || 1, MID[c.mid] || 1)) : SYM[c.tile] || 4), side = c => { const n = num(c.n, 4, 10, 6); return n - n % 2; };
        const turns = (s, i) => (((s.a[i] - s.b[i]) % s.q) + s.q) % s.q, wrong = s => s.a.reduce((o, _, i) => o + (turns(s, i) ? 1 : 0), 0);
        /** un sol : en miroir, répété, en étoile, petit motif de deux carreaux, ou en vagues */
        function pattern(n, R) {
            const h = n / 2, Q = Array.from({length: h * h}, () => Math.floor(R() * 4)), kind = Math.floor(R() * 5), P = [0, 0, 0, 0].map(() => Math.floor(R() * 4)), o = [], up = Math.floor(R() * 4), flip = q => [1, 0, 3, 2][q], fall = q => [3, 2, 1, 0][q];
            for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
                const fx = x >= h, fy = y >= h, u = fx ? n - 1 - x : x, v = fy ? n - 1 - y : y; let q = Q[v * h + u];
                if (kind === 0) { if (fx) q = flip(q); if (fy) q = fall(q); } else if (kind === 1) q = Q[(y % h) * h + x % h] + (Math.floor(x / h) + Math.floor(y / h)) * 2; else if (kind === 2) { const [a, b] = [Math.min(u, v), Math.max(u, v)]; q = Q[a * h + b] + (fx && fy ? 2 : fx ? 1 : fy ? 3 : 0); } else if (kind === 3) { q = P[(y % 2) * 2 + x % 2]; if (Math.floor(x / 2) % 2) q = flip(q); if (Math.floor(y / 2) % 2) q = fall(q); } else q = up + (x + y) % 2 * 2 + Math.floor((x + (y < h ? y : n - 1 - y)) / 2) % 2;
                o.push(((q % 4) + 4) % 4);
            }
            return new Set(o).size > 1 ? o : o.map((q, i) => (q + (i % n + Math.floor(i / n)) % 2 * 2 + (i % n) % 2) % 4);
        }
        const mix = (a, q, R) => { const b = a.map(v => (R() < .55 ? (v + 1 + Math.floor(R() * 3)) % 4 : v)); if (a.every((v, i) => (v - b[i]) % q === 0)) { const i = Math.floor(R() * b.length); b[i] = (b[i] + 1) % 4; } return b; };
        const deal = (s, c, R, a) => { s.a = a || pattern(s.n, R); s.b = s.free ? s.a.slice() : mix(s.a, s.q, R); s.k = 0; s.min = s.a.reduce((o, _, i) => o + turns(s, i), 0); };
        const area = () => [33, 396, 920]; // le sol du joueur : à gauche, en haut, son côté

        API.carreaux = {
            size: () => [1000, 1346],
            create(c, X) { const R = X?.rand || Math.random, s = {turn: 0, over: false, n: side(c), q: sym(c), free: c.jeu === 'libre' ? 1 : 0, a: [], b: [], k: 0, min: 0, t: 0}; deal(s, c, R, Array.isArray(c.sol) && c.sol.length === s.n * s.n ? c.sol.slice() : null); return s; },
            legal: s => (s.over ? [] : [...s.b.map((_, i) => ({i})), ...(s.free ? [{fin: 1}] : [])]),
            play(s, m, c, X) {
                const R = X?.rand || Math.random; s.t++; if (m.fin) { s.over = true; s.end = 1; return {snd: 'gagne'}; } if (m.autre) { deal(s, c, R); return {snd: 'des'}; } if (m.libre) { s.free = s.free ? 0 : 1; if (s.free) s.b = s.a.slice(); else deal(s, c, R, s.a); return {}; }
                s.b[m.i] = (s.b[m.i] + 1) % 4; s.k++; if (!s.free && !wrong(s)) s.over = true; else if (s.t >= 999) { s.over = true; s.lost = s.free ? 0 : 1; if (s.free) s.end = 1; } return {anim: {ms: 230}, snd: s.over && !s.lost ? 'gagne' : 'pose'};
            },
            tell: (s, m) => (m.fin ? ['Le sol est fini'] : m.autre ? ['Un autre motif'] : m.libre ? [s.free ? 'On suit un modèle' : 'Dessin libre'] : ['Un quart de tour, colonne {c}, rangée {l}', {c: m.i % s.n + 1, l: Math.floor(m.i / s.n) + 1}]),
            points(s, c, sel) {
                if (s.over) return []; const [x, y, L] = area(s), w = L / s.n, out = s.b.map((_, i) => ({id: `t${i}`, x: x + (i % s.n + .5) * w, y: y + (Math.floor(i / s.n) + .5) * w, w, h: w, k: 'pick', label: ['Carreau, colonne {c}, rangée {l}', {c: i % s.n + 1, l: Math.floor(i / s.n) + 1}]}));
                if (s.free) out.push({id: 'fin', k: 'btn', main: true, label: ['✓ Mon sol est fini']}); else out.push({id: 'aide', k: 'btn', label: ['💡 Un carreau à tourner']}); out.push({id: 'autre', k: 'btn', label: ['↻ Autre motif']}, {id: 'libre', k: 'btn', label: s.free ? ['🎯 Suivre un modèle'] : ['🎨 Dessin libre']}); return out;
            },
            tap(s, c, id, sel) {
                if (id === 'aide') { let i = Number.isInteger(sel?.h) && turns(s, sel.h) ? sel.h : s.a.findIndex((_, j) => turns(s, j)), k = i < 0 ? 0 : turns(s, i); return i < 0 ? {} : {sel: {h: i}, say: k === 1 ? ['Tourne le carreau entouré une fois.'] : k === 2 ? ['Tourne le carreau entouré deux fois.'] : ['Tourne le carreau entouré trois fois.']}; }
                return {move: id[0] === 't' ? {i: Number(id.slice(1))} : {[id]: 1}};
            },
            score: s => s.k,
            status: s => { const k = wrong(s); return s.free ? ['Dessin libre : touche les carreaux, invente ton sol.'] : k === 1 ? ['Encore un carreau à tourner.'] : ['Encore {n} carreaux à tourner. Un carreau touché fait un quart de tour.', {n: k}]; },
            result: s => (s.lost ? {win: [], text: ['999 coups, et le sol n’est pas fini : la partie s’arrête.']} : s.free ? {win: [0], text: ['Ton sol est fini. Tu peux l’imprimer en papier peint ou en couverture de livre.']} : {win: [0], pts: [s.k], text: s.k === 1 ? ['Le sol est refait en un seul quart de tour !'] : s.k <= s.min ? ['Le sol est refait en {n} quarts de tour : pas un de trop !', {n: s.k}] : ['Le sol est refait en {n} quarts de tour. Il en fallait {m}.', {n: s.k, m: s.min}]}),
            best: s => { const n = s.k - s.min; return s.lost || s.free ? null : {v: Math.max(0, n), low: true, label: n <= 0 ? ['Sans un coup de trop'] : n === 1 ? ['Un seul coup de trop'] : ['{n} coups de trop', {n}]}; },
            /** le sens de chaque carreau d'après une photo réduite à n × 8 points de côté : la moitié sombre va du côté le plus sombre */
            read(px, n) { const W = n * 8, o = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const Q = [0, 0, 0, 0]; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const p = ((y * 8 + j) * W + x * 8 + i) * 4; Q[j < 4 ? (i < 4 ? 0 : 1) : i < 4 ? 3 : 2] += px[p] * .3 + px[p + 1] * .59 + px[p + 2] * .11; } const v = [0, 1, 2, 3].map(r => Q[r] + .5 * (Q[(r + 1) % 4] + Q[(r + 3) % 4])); o.push(v.indexOf(Math.min(...v))); } return o; },
            _: {pattern, sym, turns, wrong, area},
        };
    }

    /* ═════════ 🛶 Le passage de la rivière : des voyageurs, une barque, des disputes ; tous les voyages possibles sont essayés ═════════ */
    {
        const plain = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' '), core = t => plain(t).trim().replace(/^(les?|la|l|une?|des|mon|ma|mes|ton|ta|tes|the|an?|my|el|los|las|una|mi|il|lo|gli|i|der|die|das|den|eine?|meine?|os?|as|uma?|het|de|een)\s+/, ''), words = t => t.split(/[^\p{L}\p{N}]+/u);
        const KIND = [['loup', /\bloups?\b|\blouve\b/], ['renard', /\brenarde?s?\b/], ['chien', /\bchiens?\b|\bchienne\b/], ['chevre', /\bchevres?\b|\bboucs?\b|\bchevreaux?\b|\bbiques?\b/], ['mouton', /\bmoutons?\b|\bbrebis\b|\bagneaux?\b|\bbeliers?\b/], ['poule', /\bpoules?\b|\bcoqs?\b|\bpoussins?\b|\bpoulets?\b|\boies?\b|\bcanards?\b|\bdindes?\b/], ['chou', /\bchoux?\b|\bsalades?\b|\blaitues?\b|\blegumes?\b/], ['sac', /\bsacs?\b|\bble\b|\bfarine\b|\bgrains?\b|\bfoin\b|\bfromages?\b|\bpains?\b|\bpommes?\b|\bpaniers?\b/]];
        /* ceux qui ont leur dessin, dans la langue de l'app aussi (« The wolf ») */
        const NOUN = {loup: 'Le loup', renard: 'Le renard', chien: 'Chien', chevre: 'La chèvre', mouton: 'Mouton', poule: 'La poule', chou: 'Le chou', sac: 'Le sac de blé'};
        const kindOf = t => KIND.find(k => k[1].test(plain(t)))?.[0] || Object.keys(NOUN).find(k => words(core(T(NOUN[k]))).some(x => x.length > 2 && words(plain(t)).includes(x))) || (/\benfants?\b|\bpetite?s?\b|\bfille\b|\bfils\b|\bgarcon\b|\bbebe\b/.test(plain(t)) ? 'enfant' : 'gens');
        /* les énigmes : qui voyage ; p : 1 pour une femme ou une fille ; w : les places qu'il prend ; h : la couleur de ses habits (0 à 2) */
        const SHE = /^(la|une|ma|mme|madame|mademoiselle)\b|\b(mere|fille|femme|tante|soeur|dame|reine|fiancee|mariee|bergere|marraine)\b/, HE = /^(le|un|mon|m|monsieur)\b/;
        /* des prénoms : jamais traduits (« Rose » est aussi une couleur, « Pierre » un caillou) ; en minuscules, pour que personne ne les prenne pour des textes */
        const [ANT, JEA, PIE, CAT, JAN, MAR, ROS, JUL] = 'antoine jeanne pierre catherine jean marie rose jules'.split(' ').map(x => x[0].toUpperCase() + x.slice(1)), said = n => (/^L[ea] /.test(n) ? T(n) : n);
        const WHO = {loup: [['Le passeur', 'gens', 0, 1, 0], [NOUN.loup, 'loup'], [NOUN.chevre, 'chevre'], [NOUN.chou, 'chou']], fam: [['Le père', 'gens', 0, 2, 0], ['La mère', 'gens', 1, 2, 1], [ROS, 'enfant', 1, 1, 2], [JUL, 'enfant', 0, 1, 2]], cou: [[ANT, 'gens', 0, 1, 0], [JEA, 'gens', 1, 1, 0], [PIE, 'gens', 0, 1, 1], [CAT, 'gens', 1, 1, 1], [JAN, 'gens', 0, 1, 2], [MAR, 'gens', 1, 1, 2]]};
        const rows = t => String(t || '').split(/\n+/).map(x => x.trim()).filter(Boolean), DEF = {voy: () => ['La bergère', NOUN.renard, NOUN.poule, NOUN.sac].map(n => T(n)), enn: () => [[1, 2], [2, 3]]};
        const mine = c => { const l = rows(c.voy).slice(0, 6).map(x => x.slice(0, 40)); return l.length > 1 ? l : DEF.voy(); };
        /** les disputes écrites : deux noms de voyageurs dans la même ligne */
        const pairs = c => { if (rows(c.voy).length < 2) return DEF.enn(); const L = mine(c).map(core); return rows(c.enn).map(t => { const q = ` ${plain(t).replace(/[^a-z0-9]+/g, ' ')} `, f = L.map((n, i) => [q.indexOf(` ${n.replace(/[^a-z0-9]+/g, ' ').trim()} `), i]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]); return f.length > 1 ? f.slice(0, 2) : null; }).filter(Boolean); };
        const own = c => { const l = rows(c.noms); return i => (l[i] || '').slice(0, 40); }, isMine = c => c.enigme === 'toi';
        /** les voyageurs de la partie : [{n: le nom, k: la sorte, p, w, h}] */
        const folk = c => { if (isMine(c)) return mine(c).map((n, i) => { return {n, k: kindOf(n), p: SHE.test(plain(n)) || !HE.test(plain(n)) && i % 2 === 1 ? 1 : 0, w: 1, h: i % 3}; }); const N = own(c); return (WHO[c.enigme] || WHO.loup).map(([n, k, p = 0, w = 1, h = 0], i) => ({n: N(i) || said(n), k, p, w, h})); };
        const seats = c => num(c.seats, 2, 4, 2), load = (g, F) => g.reduce((o, i) => o + F[i].w, 0), rower = c => (c.enigme === 'loup' || !WHO[c.enigme] && !isMine(c) || isMine(c) && c.rame !== 'tous');
        const can = (g, c, F) => g.length > 0 && load(g, F) <= seats(c) && (!rower(c) || g.includes(0));
        /** la dispute sur une rive : null, ou [ce qui se passe, qui, qui, sans qui] */
        const fight = (S, c) => { const on = i => S.includes(i); if (c.enigme === 'fam') return null; if (c.enigme === 'cou') { for (const k of [0, 2, 4]) if (on(k + 1) && !on(k) && [0, 2, 4].some(on)) return ['cou', k + 1, k, k]; return null; } if (on(0)) return null; for (const [a, b] of isMine(c) ? pairs(c) : [[1, 2], [2, 3]]) if (on(a) && on(b)) return ['seul', a, b, 0]; return null; };
        const bank = (w, s) => w.map((v, i) => (v === s ? i : -1)).filter(i => i >= 0), trouble = (w, c) => fight(bank(w, 0), c) || fight(bank(w, 1), c);
        const groups = (w, boat, c, F) => { const L = bank(w, boat), out = []; for (let m = 1; m < 1 << L.length; m++) { const g = L.filter((_, i) => m >> i & 1); if (can(g, c, F)) out.push(g); } return out; };
        /** le plus court voyage depuis ici : les groupes, dans l'ordre ; null s'il n'y en a pas */
        function solve(w0, boat, c) { const F = folk(c), key = (w, b) => w.join('') + b, Q = [{w: w0.slice(), b: boat, p: -1, g: null}], seen = new Set([key(w0, boat)]); for (let h = 0; h < Q.length; h++) { const q = Q[h]; if (q.w.every(Boolean)) { const o = []; for (let i = h; Q[i].p >= 0; i = Q[i].p) o.unshift(Q[i].g); return o; } for (const g of groups(q.w, q.b, c, F)) { const w = q.w.slice(); g.forEach(i => { w[i] = 1 - q.b; }); const k = key(w, 1 - q.b); if (seen.has(k) || trouble(w, c)) continue; seen.add(k); Q.push({w, b: 1 - q.b, p: h, g}); } } return null; }
        const names = (g, c) => { const F = folk(c); return g.map(i => low(F[i].n)).join(', '); };
        /* les places du dessin : la rive d'arrivée en haut, l'eau, la rive de départ en bas ; chacun garde sa place sur les deux rives */
        const GEO = {x: 14, w: 958, near: 340, far: 790, low: 1070, H: 1136}, spot = (n, s, i) => { const w = 924 / Math.max(n, 3), x = 493 + (i - (n - 1) / 2) * w; return [x, s ? 244 : 974, w]; };
        const PW = {2: 178, 3: 152, 4: 130}, boatY = k => 690 - k * 182;
        /** les places de la barque : [le milieu, le nombre de places prises] pour chacun de ceux qui sont montés, puis les places vides */
        const aboard = (c, k, on, F) => { const N = seats(c), pw = PW[N], x0 = 493 - N * pw / 2, y = boatY(k), out = []; let n = 0; for (const i of on) { out.push([x0 + (n + F[i].w / 2) * pw, y, F[i].w * pw]); n += F[i].w; } for (; n < N; n++) out.push([x0 + (n + .5) * pw, y, pw]); return out; };
        /** la taille d'un voyageur : sur la rive, puis dans la barque */
        const SIZE = {gens: 120, enfant: 92}, tall = f => SIZE[f.k] || 100, big = (n, on, c) => (on ? {2: 1.28, 3: 1.2, 4: 1.1}[seats(c)] : n > 4 ? 1.2 : 1.42);
        const FULL = {riviere: 'La barque n’a que {n} places.', gue: 'Pas plus de {n} à la fois sur les pierres du gué.', pont: 'Pas plus de {n} à la fois sur le vieux pont.'};

        API.riviere = {
            size: () => [1000, GEO.H],
            create(c, X) { const F = folk(c), w = F.map(() => 0), L = solve(w, 0, c); return {turn: 0, over: false, w, boat: 0, n: 0, t: 0, bad: null, p: null, q: L ? L.length : 0, J: Math.max(1, X?.n || c.players?.length || 1), who: (c.enigme || 'loup') === 'loup' && !rows(c.noms)[0] && X?.people?.[0]?.name || ''}; },
            legal: (s, c) => (s.over ? [] : s.bad ? [{back: 1}, {zero: 1}] : groups(s.w, s.boat, c, folk(c)).map(g => ({g}))),
            play(s, m, c) {
                s.t++; if (s.t >= 999 && !m.g) s.over = true; if (m.zero) { s.w = s.w.map(() => 0); s.boat = 0; s.n = 0; s.bad = s.p = null; return {say: ['Tout le monde revient au départ.']}; } if (m.back) { if (s.p) { s.w = s.p.w; s.boat = s.p.boat; } s.bad = s.p = null; return {}; }
                s.p = {w: s.w.slice(), boat: s.boat}; for (const i of m.g) s.w[i] = 1 - s.boat; s.boat = 1 - s.boat; s.n++; s.bad = trouble(s.w, c); if (!s.bad) { if (s.w.every(Boolean)) s.over = true; else s.turn = (s.turn + 1) % s.J; } if (s.t >= 999) s.over = true; return {anim: {ms: c.moves === 'vive' ? 800 : 1700}, snd: s.bad ? 'faux' : s.over ? 'gagne' : 'pose'};
            },
            tell: (s, m, c) => (m.zero ? ['Tout le monde revient au départ.'] : m.back ? ['On revient avant ce voyage.'] : s.boat ? ['Retour : {who}', {who: names(m.g, c)}] : ['Vers l’autre rive : {who}', {who: names(m.g, c)}]),
            points(s, c, sel) {
                if (s.over) return []; if (s.bad) return [{id: 'back', k: 'btn', main: true, label: ['↶ Défaire ce voyage']}, {id: 'zero', k: 'btn', label: ['↻ Recommencer']}]; const F = folk(c), N = F.length, on = sel?.on || [], out = [], B = aboard(c, s.boat, on, F);
                F.forEach((f, i) => { if (s.w[i] !== s.boat) return; const j = on.indexOf(i), [x, y, w] = j < 0 ? spot(N, s.boat, i) : B[j], h = tall(f) * big(N, j >= 0, c); out.push({id: `m${i}`, x, y: y - h / 2 + 22, w: Math.min(w - 4, 210), h: h + 56, k: j < 0 ? 'pick' : 'sel', label: j < 0 ? ['Faire monter : {who}', {who: low(f.n)}] : ['Faire descendre : {who}', {who: low(f.n)}]}); });
                out.push({id: 'go', k: 'btn', main: true, label: [{gue: '🥾 Traverser', pont: '🌉 Traverser'}[c.decor] || '🛶 Traverser']}, {id: 'aide', k: 'btn', label: ['💡 Le bon voyage']}); if (s.n) out.push({id: 'zero', k: 'btn', label: ['↻ Recommencer']}); return out;
            },
            tap(s, c, id, sel) {
                if (id === 'zero' || id === 'back') return {move: {[id]: 1}}; const F = folk(c), on = sel?.on || [], N = seats(c); if (id === 'aide') { const L = solve(s.w, s.boat, c); return L?.length ? {sel: {on: L[0]}, say: ['Fais traverser : {who}.', {who: names(L[0], c)}]} : {}; }
                if (id === 'go') return !on.length ? {say: [c.decor === 'gue' || c.decor === 'pont' ? 'Touche d’abord qui traverse.' : 'Touche d’abord qui monte dans la barque.']} : rower(c) && !on.includes(0) ? {say: ['Sans {who}, personne ne peut traverser.', {who: low(F[0].n)}]} : {move: {g: on.slice().sort((a, b) => a - b)}};
                const i = Number(id.slice(1)); if (on.includes(i)) return {sel: on.length > 1 ? {on: on.filter(k => k !== i)} : null}; if (load([...on, i], F) > N) return {say: c.enigme === 'fam' ? ['Trop lourd : un adulte prend deux places, un enfant une seule.'] : [FULL[c.decor] || FULL.riviere, {n: N}]}; return {sel: {on: [...on, i]}};
            },
            hint: (s, c) => { const L = s.bad ? null : solve(s.w, s.boat, c); return L?.length ? {g: L[0]} : null; },
            score: s => s.n,
            status(s, c) {
                if (s.bad) { const F = folk(c), [k, a, b, e] = s.bad, own1 = isMine(c) || rows(c.noms).length; return k === 'cou' ? ['Aïe : {a} est près d’un autre sans {b} !', {a: low(F[a].n), b: low(F[b].n)}] : own1 ? ['Aïe : {a} et {b} se retrouvent sans {c} !', {a: low(F[a].n), b: low(F[b].n), c: low(F[e].n)}] : a === 1 ? ['Aïe : le loup mange la chèvre !'] : ['Aïe : la chèvre mange le chou !']; }
                return !s.n ? ['Touche ceux qui traversent, puis « Traverser ».'] : s.n === 1 ? ['Une traversée. Au plus court : {m}.', {m: s.q}] : ['{n} traversées. Au plus court : {m}.', {n: s.n, m: s.q}];
            },
            result(s) { const win = s.w.every(Boolean) && !s.bad, v = {n: s.n, m: s.q}; if (!win) return {win: [], text: ['999 coups, et la rive est encore loin : la partie s’arrête.']}; return {win: Array.from({length: s.J}, (_, i) => i), text: s.n === 1 ? ['Tout le monde est passé en une seule traversée !'] : s.n <= s.q ? ['Tout le monde est passé en {n} traversées : impossible de faire mieux !', v] : ['Tout le monde est passé en {n} traversées. Le plus court voyage en demande {m}.', v]}; },
            best(s) { const n = s.n - s.q; return !s.w.every(Boolean) || s.bad ? null : {v: Math.max(0, n), low: true, label: n <= 0 ? ['Sans une traversée de trop'] : n === 1 ? ['Une seule traversée de trop'] : ['{n} traversées de trop', {n}]}; },
            _: {solve, folk, pairs, trouble, groups, kindOf, DEF, FULL, rower, seats, low, GEO, PW, SIZE, big, boatY, aboard, spot},
        };
    }


    /* ═════════════════════════════════ LES DESSINS ═════════════════════════════════
     * Tout ce qui se dessine est ici, à part des règles : chaque bloc ne lit que l'état et les places données par API.<clé>._ ; les règles ne lisent jamais un dessin.
     * L'allure de l'app : des aplats, un trait noir et net, des angles droits, une seule ombre bleue décalée ; les couleurs viennent de D.C (lu au moment de dessiner), des joueurs et des réglages. */

    /** la couleur d'un plateau ('blanc' : comme la page, 'bleu', 'noir', 'mien') et tout ce qui se lit dessus : l'encre, le trait, les gris, le juste et le faux ; à l'impression, toujours blanc */
    function under(D, kind, mine, print) {
        const C = D.C, face = print ? C.paper : kind === 'noir' ? '#080808' : kind === 'bleu' ? C.pale : kind === 'mien' ? mine || C.paper : C.paper, page = face === C.paper, ink = page ? C.ink : D.ink(face), night = !page && ink === '#ffffff' && D.ink(C.paper) !== '#ffffff', m = k => D.mixColor(face, ink, k);
        return {face, ink, line: kind === 'noir' && !print || !page && D.ink(face) !== D.ink(C.paper) ? ink : C.line, soft: page ? C.soft : m(.08), mid: page ? C.mid : m(.26), grey: page ? C.grey : m(.68), fine: m(.13), blue: night ? D.mixColor(C.blue, ink, .5) : C.blue, ok: night ? D.mixColor(C.ok, ink, .45) : C.ok, bad: night ? D.mixColor(C.bad, ink, .3) : C.bad};
    }
    /** un nom coupé en n lignes au plus, larges de m, à la taille z (mesuré) ; plus long : « … » */
    const wrap = (g, D, t, m, z, n = 2) => { const L = []; g.save(); g.font = `800 ${z}px ${D.F}`; for (const w of String(t || '').split(/\s+/)) { const q = L.length ? `${L[L.length - 1]} ${w}` : w; if (L.length && g.measureText(q).width <= m) L[L.length - 1] = q; else L.push(w); } g.restore(); return L.length > n ? [...L.slice(0, n - 1), `${L[n - 1]} …`] : L; };
    /** un texte qui tient dans une largeur o.m : il rapetisse juste assez, avec un cheveu de marge (sinon, à une taille à virgule, D.txt le couperait) */
    const fit = (g, D, t, x, y, z, o) => { g.save(); g.font = `800 ${z}px ${D.F}`; const w = g.measureText(t).width; g.restore(); return D.txt(g, t, x, y, w > o.m ? Math.max(Math.min(z, 12), z * .99 * o.m / w) : z, o); };
    /** la photo d'un ancêtre est-elle prête ? */
    const pictured = p => { const im = p && typeof p === 'object' ? p.img : null; return !!im && (im.naturalWidth || im.width) > 0; };
    /* ───── ✏️ Les petits carrés ───── */
    {
        const {geo} = API.petitscarres._;
        const HATCH = ['hachures', 'croise', 'points', 'lignes'];
        /** le village : un triangle par toit (s'il n'est pas déjà fait de cases), une cheminée, le fanion de la tour */
        const village = (g, D, z, U) => {
            for (const {a, b, y, H, t, d} of z.roofs) {
                const free = x => (d && !z.roofs.some(r => r.y < y - 1 && (Math.abs(r.a - x) < 1 || Math.abs(r.b - x) < 1)) ? 14 : 0), A = a - free(a), Z = b + free(b), m = (a + b) / 2, foot = y - (d ? 16 : 0), top = foot - H, X = m + (b - a) * .24, at = foot - H * (1 - (X - m) / (Z - m)), roof = q => { q.moveTo(A, foot); q.lineTo(m, top); q.lineTo(Z, foot); q.closePath(); };
                if (t) { D.line(g, [[m, top + 6], [m, top - 34]], {color: U.line, w: 5}); D.outline(g, q => { q.moveTo(m, top - 34); q.lineTo(m + 34, top - 22); q.lineTo(m, top - 10); q.closePath(); }, {fill: D.C.blue, line: U.line, lw: 3}); } else if (d) D.box(g, X - 9, at - 22, 20, 34, {fill: U.ink, line: U.line, lw: 3});
                if (d) D.outline(g, roof, {fill: t ? D.C.blue : U.face, line: U.line, lw: 5, motif: t ? '' : 'hachures', mc: U.mid, step: 14, mw: 3, box: [A, top, Z - A, H]});
            }
        };

        API.petitscarres.draw = function (g, s, c, v) {
            const {D} = v, C = D.C, z = geo(c), {V, F, E, S} = z, [px, py, pw, ph] = z.page, nb = s.pts.length, big = v.big ? 1.25 : 1, W = clamp(S * .078, 7, 13) * big, U = under(D, c.board, c.boardc, v.print), m = v.t < 1 && v.m && !v.m.zero ? v.m.e : -1, end = s.over && m < 0, mosaic = end && c.mosaic !== false, late = clamp((v.t - .6) / .4, 0, 1), col = i => v.colors[i] || D.PLAYERS[i % 10];
            // la feuille : blanche, à carreaux ou à lignes ; le quadrillage passe par les points
            v.cache(`petits:${c.paper}|${c.board}|${c.boardc}|${z.cell}|${z.sh}|${z.n}|${nb}`, h => {
                const step = z.cell === 'c' ? S / (S > 130 ? 4 : 2) : S / 4, shape = q => (z.sh === 'rond' ? q.arc(px + pw / 2, py + ph / 2, pw / 2, 0, 7) : q.rect(px, py, pw, ph)); D.outline(h, shape, {fill: U.face, lw: 0, shadow: 14});
                if (c.paper === 'carreaux' || c.paper === 'lignes') { const [x, y] = V[0]; h.save(); h.beginPath(); shape(h); h.clip(); h.translate(x, y); D.motif(h, null, c.paper === 'lignes' ? 'lignes' : 'quadrille', [px - x, py - y, pw, ph], {color: U.fine, step, lw: 2}); h.restore(); }
                D.outline(h, shape, {fill: '', lw: 6}); if (z.roofs.length) village(h, D, z, U);
            });
            const path = (f, k = 1) => { D.poly(g, F[f].v.map(i => [F[f].x + (V[i][0] - F[f].x) * k, F[f].y + (V[i][1] - F[f].y) * k])); }, B = Math.floor(v.people.length / nb), who = (o, k) => (B ? v.people[o * B + k % B] : (o * 3 + k * (nb > 1 ? 2 : 1)) % 12), first = p => (p && typeof p === 'object' ? p.first || p.name || '' : D.P[p % 12][0]);
            /* les cases fermées : l'aplat du joueur, et ce qu'on y met */
            if (mosaic) { g.save(); g.lineJoin = 'miter'; g.strokeStyle = U.line; g.lineWidth = 14 * C.k; g.beginPath(); for (const L of z.rim) { L.forEach((i, n) => (n ? g.lineTo(...V[i]) : g.moveTo(...V[i]))); g.closePath(); } g.stroke(); g.restore(); }
            s.f.forEach((o, i) => {
                const f = F[i], x2 = s.x2.includes(i); if (!o) { if (x2) fit(g, D, '×2', f.x, f.y, clamp(f.r * .66, 24, 58) * big, {c: U.grey, m: f.r * 1.6}); return; }
                const q = o - 1, I = col(q), k = m >= 0 && v.prev && !v.prev.f[i] ? D.ease(late) : 1, on = D.ink(I), mk = c.mark || 'i', hatch = mk === 'h' && !mosaic; if (!k) return; path(i, k); g.fillStyle = hatch ? U.face : I; g.fill();
                if (hatch) D.motif(g, () => path(i, k), HATCH[q % 4], [f.x - f.R, f.y - f.R, 2 * f.R, 2 * f.R], {color: I, step: q % 4 === 2 ? 22 : 18, lw: q % 4 === 2 ? 7 : q % 4 === 1 ? 5 : 8}); if (k < 1) return;
                if (mosaic || mk === 'p') { // un ancêtre de la branche du joueur : sa photo, sinon ses initiales
                    const p = who(q, s.k[i]); if (!pictured(p)) fit(g, D, D.initials(p), f.x, f.y + f.r * .05, f.r * .84 * (v.big ? 1.12 : 1), {c: D.inkIni ? D.inkIni(I) : on, m: f.r * 1.5});
                    else { const e = 1 - (mosaic ? 11 : W / 2 + 14) / f.r; g.save(); path(i, e); g.clip(); D.face(g, f.x, f.y, z.cell === 'c' ? f.r : f.R, p, {sq: true, bg: I}); g.restore(); path(i, e); g.strokeStyle = C.line; g.lineWidth = 2.5 * C.k; g.stroke(); }
                    if (mosaic) { path(i); g.strokeStyle = U.line; g.lineWidth = 3 * C.k; g.stroke(); }
                } else if (mk === 'i') { const w = c.word || 'ini', t = w === 'nom' ? nom(c, q) : w === 'pre' ? first(who(q, s.k[i])) : [...nom(c, q)][0]?.toLocaleUpperCase('fr-FR') || '?'; if (w === 'ini') D.txt(g, t, f.x, f.y + f.r * .05, f.r * (v.big ? 1.12 : .96), {c: on}); else fit(g, D, t, f.x, f.y, clamp(f.r * .42, 26, 34) * big, {c: on, m: (z.cell === 't' ? 1.5 : 1.62) * f.r}); }
                if (mosaic) return; const K = z.cell === 'c' ? .68 : 0, Y = z.cell === 'c' ? .68 : z.cell === 'h' ? .72 : .6, tz = clamp(f.r * .26, 18, 24) * big;
                if (v.sign) { const r = clamp(f.r * .12, 6, 11) * big; D.sign(g, q + 1, f.x - f.r * K, f.y - f.r * Y, r, hatch ? U.ink : on); } if (x2) D.tag(g, '×2', f.x + f.r * (K ? .62 : 0), f.y + f.r * (K ? .66 : Y), tz, {fill: C.paper, c: C.ink, px: 5});
            });
            /* les traits : à faire (fins et gris), faits (épais, cernés de noir), le dernier, le conseil */
            const seg = i => { const p = V[E[i].a], q = V[E[i].b]; return p[0] < q[0] - 1 || (Math.abs(p[0] - q[0]) <= 1 && p[1] < q[1]) ? [p, q] : [q, p]; }, stroke = (L, color, w, dash, off = 0) => { g.save(); g.strokeStyle = color; g.lineWidth = w; if (dash) { g.setLineDash(dash); g.lineDashOffset = off; } D.poly(g, L, false); g.stroke(); g.restore(); };
            const done = (L, i) => { const w = W * (v.contrast ? 1.15 : 1), I = col(i), e = 3 * C.k; if (c.pen === 'pointille') { const n = Math.max(2, Math.round(S / 34)), a = S / n; stroke(L, U.line, w + 2 * e, [a * .62 + 2 * e, a * .38 - 2 * e], -(a * .19 - e)); stroke(L, I, w, [a * .62, a * .38], -a * .19); } else { const b = c.pen === 'double' ? w * 1.3 : w; stroke(L, U.line, b + 2 * e); stroke(L, I, b); if (c.pen === 'double') stroke(L, U.line, w * .3); } };
            const around = (i, color, w, dash) => { const [p, q] = seg(i), n = W / 2 + 13; g.save(); g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); g.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash); g.strokeRect(-S / 2 + n + 4, -n, S - 2 * n - 8, 2 * n); g.restore(); };
            if (!mosaic) {
                s.e.forEach((o, i) => { if (!o || i === m) stroke(seg(i), U.mid, 3 * C.k); }); s.e.forEach((o, i) => { if (o === 9) stroke(seg(i), U.ink, W * .8); else if (o && i !== m) done(seg(i), o - 1); });
                if (m >= 0) { const [p, q] = seg(m), k = clamp(v.t / .6, 0, 1); done([p, [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]], s.e[m] - 1); }
                const d = Math.max((c.pen === 'double' ? W * .65 : W / 2) + 4.5 * C.k, 9); g.fillStyle = U.ink; for (const [x, y] of V) g.fillRect(x - d, y - d, 2 * d, 2 * d);
                if (!v.print && !end && m < 0 && v.last?.e != null && s.e[v.last.e]) around(v.last.e, U.blue, 3.5 * C.k, [9, 8]);
            }
            if (v.hint?.e != null && !s.e[v.hint.e]) { const [p, q] = seg(v.hint.e), k = (W + 14) / S, L = [[p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], [q[0] - (q[0] - p[0]) * k, q[1] - (q[1] - p[1]) * k]]; stroke(L, U.ok, W * 1.1, [18, 10]); }
            /* les joueurs */
            const rows = nb > 3 ? 2 : 1, n = nb > 3 ? 2 : nb, w = (pw - 24 * (n - 1)) / n;
            for (let i = 0; i < nb; i++) D.plate(g, px + (i % n) * (w + 24), 14 + (rows > 1 ? Math.floor(i / n) * 88 : 0), w, 74, {color: col(i), ...(v.sign ? {sign: i + 1} : {text: [...String(v.names[i] || '?')][0]?.toLocaleUpperCase('fr-FR')}), name: v.names[i] || '', value: s.pts[i], vw: 74, k: v.big ? 1.3 : 1.1, on: !v.print && !s.over && s.turn === i});
        };
    }


    /* ───── ✳️ La croix des cinq points ───── */
    {
        const {view, len, DIR, spots, base} = API.croix5._;
        /** les quatre couleurs, une par direction : des couleurs de joueurs ; k : éclaircies vers la feuille */
        const FIL = {vif: [[0], [3], [2], [1]], rouge: [[0], [0], [3], [3]], doux: [[6, .5], [3, .5], [2, .5], [5, .45]], lin: [[8], [9], [8, .45], [9, .45]]}, SHEET = [14, 14, 958, 958];
        const four = (D, k, face) => (FIL[k] || FIL.vif).map(([i, m]) => (m ? D.mixColor(D.PLAYERS[i], face, m) : D.PLAYERS[i]));
        API.croix5._.four = four;

        API.croix5.draw = function (g, s, c, v) {
            const {D} = v, C = D.C, U = under(D, c.board, c.boardc, v.print), n = len(c) - 1, [x0, y0, w0, h0] = SHEET, film = v.t < 1 && v.info?.film, k = v.prev && !film ? D.ease(v.t) : 1, A = view(s, c), B = v.prev && k < 1 ? view(v.prev, c) : A, mix = (a, b) => b + (a - b) * k, S = mix(A.S, B.S), OX = mix(A.x, B.x), OY = mix(A.y, B.y), XY = (x, y) => [OX + x * S, OY + y * S];
            v.cache(`croix:${c.board}|${c.boardc}`, h => D.box(h, x0, y0, w0, h0, {fill: U.face, lw: 6, shadow: 14}));
            const kind = c.paper || 'carreaux', W = clamp(S * .135, 4, 10) * (v.contrast ? 1.2 : 1), T0 = s.l.length, shown = film ? Math.min(T0, v.t * 1.04 * (T0 + .5)) : v.t < 1 && v.m && !v.m.zero ? T0 - 1 + clamp(v.t / .8, 0, 1) : T0;
            // la feuille : ses carreaux, ses points ou ses lignes passent par les places du jeu
            if (kind !== 'blanche') { const e = 4 * C.k, X = OX % S, Y = OY % S, R = [x0 + e - X, y0 + e - Y, w0 - 2 * e, h0 - 2 * e]; g.save(); g.translate(X, Y); if (kind === 'points') { g.fillStyle = U.mid; for (let y = S * Math.ceil((R[1] + 6) / S); y < R[1] + R[3] - 6; y += S) for (let x = S * Math.ceil((R[0] + 6) / S); x < R[0] + R[2] - 6; x += S) g.fillRect(x - 3, y - 3, 6, 6); } else D.motif(g, null, kind === 'lignes' ? 'lignes' : 'quadrille', R, {color: U.fine, step: S, lw: 2}); g.restore(); }
            const pal = four(D, c.fil, U.face), one = c.ctr || C.blue, color = (d, i) => (c.cols === 'b' ? one : c.cols === 'r' ? D.mixColor(D.PLAYERS[3], D.PLAYERS[0], T0 > 1 ? i / (T0 - 1) : 0) : pal[d]);
            const ends = (m, q = 1) => { const [a, b] = DIR[m.d]; return [XY(m.x, m.y), XY(m.x + a * n * q, m.y + b * n * q)]; };
            s.l.forEach(([d, x, y], i) => { if (i < shown) D.line(g, ends({d, x, y}, Math.min(1, shown - i)), {color: color(d, i), w: W, edge: U.line, ew: 2 * C.k, cap: 'square'}); });
            /* les points possibles : un rond bleu ; dedans, le nombre de traits au choix ; vert : le conseil */
            const live = v.t >= 1 && !v.print && !s.over, H = live && v.sel?.h, spot = (x, y, col, t) => { const [X, Y] = XY(x, y); D.outline(g, q => q.arc(X, Y, S * .28, 0, 7), {fill: C.pale, line: col, lw: clamp(S * .07, 3, 5)}); if (t) D.txt(g, t, X, Y + S * .02, S * .34, {c: col}); };
            if (live && c.show && !v.sel?.id && (v.pts.length || !T0)) for (const L of spots(s, c).values()) if (!H || L[0].px !== H.px || L[0].py !== H.py) spot(L[0].px, L[0].py, C.blue, L.length > 1 ? String(L.length) : '');
            /* les points du départ : des carrés ; les points ajoutés : des ronds, avec leur numéro ; bleu : cet ancêtre est dans l'arbre */
            const r0 = clamp(S * .19, 6, 14); g.fillStyle = c.cpt || U.ink; for (const [x, y] of base(c)) { const p = XY(x, y); g.fillRect(p[0] - r0, p[1] - r0, 2 * r0, 2 * r0); }
            s.l.forEach(([, , , x, y], i) => {
                if (i >= shown) return; const p = XY(x, y), q = clamp((shown - i) * 2.2, 0, 1), known = c.num && v.people[i]?.name, r = S * (c.num ? (v.big ? .46 : .41) : .24) * q, f = known ? C.blue : c.num ? C.paper : c.cpt || C.paper;
                D.outline(g, z => z.arc(p[0], p[1], r, 0, 7), {fill: f, lw: clamp(S * .06, 2.5, 4)}); if (c.num && q >= 1) fit(g, D, String(i + 1), p[0], p[1] + S * .02, S * (i > 98 ? .34 : .44) * (v.big ? 1.14 : 1), {c: D.ink(f), m: r * 1.75});
            });
            if (live && T0 && !v.sel) { const p = XY(s.l[T0 - 1][3], s.l[T0 - 1][4]); g.save(); g.strokeStyle = U.blue; g.lineWidth = Math.max(2, S * .052) * C.k; g.setLineDash([S * .088, S * .088]); g.beginPath(); g.arc(p[0], p[1], S * .528, 0, 7); g.stroke(); g.restore(); }
            if (H) { spot(H.px, H.py, U.ok, ''); const [p, q] = ends(H), w = S * (H.d > 1 ? .4 : .53); g.save(); g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); g.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); const l = hyp(q[0] - p[0], q[1] - p[1]) / 2 + w; g.strokeStyle = U.face; g.lineWidth = 11 * C.k; g.strokeRect(-l, -w, 2 * l, 2 * w); g.strokeStyle = U.ok; g.lineWidth = 6 * C.k; g.setLineDash([16, 9]); g.strokeRect(-l, -w, 2 * l, 2 * w); g.restore(); }
            /* plusieurs traits au choix : chacun dans son couloir, le long de ses points ; un carré bleu au bout à toucher */
            const pick = live && v.sel?.id ? spots(s, c).get(v.sel.id) || [] : []; pick.forEach((m, i) => {
                const same = pick.filter(z => z.d === m.d), [p, q] = ends(m), l = hyp(q[0] - p[0], q[1] - p[1]), o = (same.indexOf(m) - (same.length - 1) / 2) * S * .3, dx = -(q[1] - p[1]) / l * o, dy = (q[0] - p[0]) / l * o, t = v.pts.find(z => z.id === `t${i}`); D.line(g, [[p[0] + dx, p[1] + dy], [q[0] + dx, q[1] + dy]], {color: C.blue, w: clamp(S * .09, 4, 7), edge: C.paper, ew: 2.5});
                if (t) { const r = clamp(S * .15, 8, 13); D.box(g, t.x + dx - r, t.y + dy - r, 2 * r, 2 * r, {fill: C.blue, line: C.paper, lw: 3}); }
            });
            if (pick.length) { const p = XY(pick[0].px, pick[0].py); D.mark(g, p[0], p[1], S * .34, 'sel'); }
        };
    }

    /* ───── 🚪 L'armoire à sortir ───── */
    {
        const {X0, Y0, S, OUT, NAME, HAND, DIM, way} = API.armoire._;
        /** une couleur de joueur, ou un motif, par sorte de meuble */
        const TINT = {lit: 0, berceau: 6, coffre: 5, malle: 8, table: 1, banc: 1, buffet: 2, horloge: 7, chaise: 4, tabouret: 4, panier: 5, chaudron: 9}, WEAVE = {lit: 'lignes', berceau: 'points', coffre: 'hachures', malle: 'croise', table: 'quadrille', banc: 'lignes', buffet: 'damier', horloge: 'hachures', chaise: 'quadrille', tabouret: 'points', panier: 'croise', chaudron: 'damier'};
        const E = 10, X = X0 - E, Y = Y0 - E, W = 4 * S + 2 * E, H = 5 * S + 2 * E, B = Y + H, DX = X0 + S, DW = 2 * S; // les murs passent tout près des meubles ; la sortie, en bas au milieu

        /** la pièce vue de dessus : les murs (un trait), le sol (un motif), les fenêtres (dans le mur), la sortie et son nom ; à côté, ce qui dit le lieu */
        function room(g, v, c) {
            const {D} = v, C = D.C, k = c.place || 'chambre', side = c.win || 'h';
            if (k === 'cale') D.outline(g, q => { q.moveTo(X, Y); q.quadraticCurveTo(X - 126, Y + H / 2, X, B); q.lineTo(X + W, B); q.quadraticCurveTo(X + W + 126, Y + H / 2, X + W, Y); q.closePath(); }, {lw: 6, shadow: 14, motif: 'lignes', step: 26, mw: 3, box: [0, Y, 1000, H]}); // la coque
            if (k === 'grenier') D.box(g, X - 64, Y, W + 128, H, {lw: 6, shadow: 14, motif: 'hachures', step: 18, mw: 3}); // les deux pentes du toit
            if (k === 'wagon') { for (const y of [Y + H * .14, Y + H * .64]) for (const x of [X - 40, X + W]) D.box(g, x, y, 40, H * .22, {fill: C.ink, lw: 6, shadow: 14}); } // les roues
            D.box(g, X, Y, W, H, {lw: 6, shadow: k === 'cale' || k === 'grenier' ? 0 : 14, motif: c.fill || 'lignes', mc: c.fillc || C.mid, step: 25, mw: c.fill === 'points' ? 3 : 2.5});
            /* la sortie */
            g.fillStyle = C.paper; g.fillRect(DX, B - 5 * C.k, DW, 10 * C.k); D.box(g, DX, B - 4, DW, 66, {fill: C.pale, lw: 0}); for (const x of [DX - 12, DX + DW - 6]) D.box(g, x, B - 3, 18, 66, {fill: C.ink, lw: 0});
            const z = v.big ? 36 : 31, w = fit(g, D, T(OUT[k] || OUT.chambre), 500, B + 32, z, {m: DW - 120}); g.fillStyle = C.blue; for (const x of [500 - w / 2 - 30, 500 + w / 2 + 30]) { D.poly(g, [[x - 12, B + 24], [x + 12, B + 24], [x, B + 42]]); g.fill(); }
            /* les fenêtres : deux traits fins dans le mur ; sur un bateau, des hublots */
            const n = k === 'wagon' ? 4 : 2, L = S * (k === 'wagon' ? .5 : 1.1), len = side === 'h' ? W : H; for (let i = 0; i < n; i++) {
                const p = (i + .5) / n * len, [x, y] = side === 'h' ? [X + p, Y] : [side === 'g' ? X : X + W, Y + p]; if (k === 'cale') { D.outline(g, q => q.arc(x, y, 20, 0, 7), {lw: 5}); D.outline(g, q => q.arc(x, y, 10, 0, 7), {lw: 3, fill: C.pale}); continue; }
                const [a, b, e, f] = side === 'h' ? [x - L / 2, y - 9, L, 18] : [x - 9, y - L / 2, 18, L]; D.box(g, a, b, e, f, {lw: 3.5}); D.line(g, side === 'h' ? [[a, y], [a + e, y]] : [[x, b], [x, b + f]], {w: 2.5});
            }
        }

        /** un meuble vu de dessus : une boîte cernée de noir, un ou deux traits qui le font reconnaître, son nom ; sh : son ombre quand on le tient */
        function furniture(g, v, c, [k, t], x, y, w, h, sh) {
            const {D} = v, C = D.C, big = k === 'armoire', fur = c.fur || 'blanc', fill = big ? c.col || C.blue : fur === 'sorte' ? D.PLAYERS[TINT[k]] : fur === 'mien' ? c.furc || C.pale : C.paper, page = fill === C.paper, ink = page ? C.ink : D.ink(fill), line = page ? C.line : ink, woven = !big && fur === 'motif', up = h > w;
            x += 6; y += 6; w -= 12; h -= 12; const cx = x + w / 2, cy = y + h / 2; D.box(g, x, y, w, h, {fill, lw: 5, shadow: sh, motif: woven ? WEAVE[k] : '', step: 16, mw: 2.5});
            const L = (...p) => D.line(g, p, {color: line, w: 4}), R = (a, b, e, f, q = page ? C.paper : fill) => D.box(g, a, b, e, f, {fill: q, line, lw: 4}), O = (a, b, r, q = page ? C.paper : fill) => D.outline(g, u => u.arc(a, b, r, 0, 7), {fill: q, line, lw: 4});
            const named = c.names !== false, z = (big ? 44 : 29) * (t ? .84 : 1) * (v.big ? 1.18 : 1), room2 = k === 'malle' ? w - 150 : k === 'table' ? w - 208 : k === 'lit' && !up ? w - 146 : w - 22, M = !named ? [] : t ? wrap(g, D, t, room2, z, k === 'coffre' ? 2 : 3) : [T(NAME[k])], tall = M.length * z * 1.12; let tx = cx, ty = y + h - tall / 2 - 16;
            if (big) { const d = named ? y + h - Math.max(110, tall + 40) : y + h; L([cx, y], [cx, d]); if (named) L([x, d], [x + w, d]); for (const e of [-1, 1]) R(cx + e * 30 - 9, y + (d - y) / 2 - 24, 18, 48, line); for (const e of [-1, 1]) { const q = w / 2 - 78; g.strokeStyle = line; g.lineWidth = 3 * C.k; g.strokeRect(e < 0 ? x + 24 : cx + 54, y + 26, q, d - y - 52); } ty = (d + y + h) / 2 + 2; }
            else if (k === 'lit') { if (up) { R(x + 24, y + 24, w - 48, 76); L([x, y + 124], [x + w, y + 124]); ty = (y + 124 + y + h) / 2; } else { R(x + 24, y + 24, 76, h - 48); L([x + 124, y], [x + 124, y + h]); tx = (x + 124 + x + w) / 2; ty = cy; } }
            else if (k === 'coffre') { const q = y + h * .32; L([x, q], [x + w, q]); R(cx - 17, q - 15, 34, 38, line); ty = named ? q + (y + h - q) / 2 + 12 : ty; }
            else if (k === 'malle') { for (const q of [x + 38, x + w - 62]) R(q, y + 2, 24, h - 4, line); ty = cy; }
            else if (k === 'table') { for (const q of [x + 60, x + w - 60]) { O(q, cy, 38); O(q, cy, 22); } ty = cy; }
            else if (k === 'banc') { L([x, y + 34], [x + w, y + 34]); L([x, y + h - 34], [x + w, y + h - 34]); ty = cy; }
            else if (k === 'buffet') { L([x, cy], [x + w, cy]); O(cx, y + h / 4, 58); O(cx, y + h / 4, 36); ty = y + h * .75; }
            else if (k === 'horloge') { const r = 68, q = y + 26 + r; O(cx, q, r); L([cx, q], [cx, q - 42]); L([cx, q], [cx + 30, q + 18]); L([cx, q + r], [cx, q + r + 74]); O(cx, q + r + 80, 17, line); }
            else { // les petits meubles : leur dessin dans la case, au-dessus du nom
                const top = y + 14, foot = named ? ty - tall / 2 - 8 : y + h - 14, q = (top + foot) / 2, r = Math.min(62, (foot - top) / 2);
                if (k === 'chaise') { R(cx - r * .86, q - r * .62, r * 1.72, r * 1.6); R(cx - r, q - r, 2 * r, r * .42, line); }
                else if (k === 'tabouret') { O(cx, q, r); for (const a of [0, 1, 2]) O(cx + Math.sin(a * 2.0944) * r * .5, q - Math.cos(a * 2.0944) * r * .5, r * .13, line); }
                else if (k === 'berceau') { for (const e of [-1, 1]) R(cx + e * r * .92 - r * .1, q - r, r * .2, 2 * r, line); R(cx - r * 1.22, q - r * .66, r * 2.44, r * 1.32); R(cx - r * 1.04, q - r * .46, r * .54, r * .92); }
                else if (k === 'panier') { O(cx, q, r); D.motif(g, () => { g.beginPath(); g.arc(cx, q, r - 2, 0, 7); }, 'croise', [cx - r, q - r, 2 * r, 2 * r], {color: line, step: 18, lw: 3}); R(cx - r - 8, q - 7, 2 * r + 16, 14); }
                else { O(cx, q, r, line); g.strokeStyle = fill; g.lineWidth = 5 * C.k; g.beginPath(); g.arc(cx, q, r * .66, 0, 7); g.stroke(); for (const e of [-1, 1]) R(cx + e * (r + 9) - 9, q - 13, 18, 26, line); }
            }
            if (!named) return; if (woven) { const u = Math.min(room2, Math.max(...M.map(q => q.length)) * z * .6 + 18); D.box(g, tx - u / 2, ty - tall / 2 - 7, u, tall + 14, {lw: 3}); } M.forEach((q, i) => fit(g, D, q, tx, ty + (i - (M.length - 1) / 2) * z * 1.12, z, {c: woven ? C.ink : ink, m: room2 - (woven ? 12 : 0)}));
        }

        API.armoire.draw = function (g, s, c, v) {
            const {D} = v, C = D.C, m = v.t < 1 && v.prev && v.m && !v.m.zero ? v.m : null, drag = !m && v.aim?.drag, won = s.over && !s.lost, on = v.sel?.id ? Number(v.sel.id.slice(1)) : -1, H = v.sel?.h; if (v.t >= 1) HAND.from = null;
            v.cache(`armoire:${c.place}|${c.fill}|${c.fillc}|${c.win}|${v.big}|${T(OUT[c.place] || OUT.chambre)}`, h => room(h, v, c));
            const spot = i => { let [, x, y] = s.b[i]; if (m && m.i === i) { let L = way(v.prev.b, i, m.x, m.y); if (HAND.from?.i === i) L = [[HAND.from.x, HAND.from.y], [m.x, m.y]]; if (L.length > 1) [x, y] = D.along(L, D.ease(clamp(v.t / (won ? .5 : 1), 0, 1))); } if (won && i === 0) y += .3 * (v.t < 1 ? D.ease(clamp((v.t - .5) / .5, 0, 1)) : 1); if (drag && drag.i === i) { x += drag.d[0] / S; y += drag.d[1] / S; } return [X0 + x * S, Y0 + y * S]; };
            const frame = (x, y, w, h, col, dash) => { g.save(); g.strokeStyle = C.paper; g.lineWidth = 15; g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.strokeStyle = col; g.lineWidth = 9; if (dash) g.setLineDash([22, 13]); g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.restore(); };
            const top = m ? m.i : drag ? drag.i : on >= 0 ? on : H ? H.i : won ? 0 : -1, paint = i => { const [w, h] = DIM[s.b[i][0]].map(q => q * S), [x, y] = spot(i), held = drag && drag.i === i; furniture(g, v, c, s.k[i], x, y, w, h, held ? 14 : won && i === 0 ? 8 : 0); if (!v.print && (held || on === i)) frame(x, y, w, h, C.blue); else if (!v.print && H && H.i === i) frame(x, y, w, h, C.ok); };
            s.b.forEach((_, i) => { if (i !== top) paint(i); }); if (top >= 0) paint(top); if (v.print) return;
            if (on >= 0 && !drag) for (const p of v.pts) if (p.k === 'go') D.mark(g, p.x, p.y, 74, 'go', true);
            if (H && s.b[H.i]) { // le conseil : la flèche, et la place où poser le meuble
                const [w, h] = DIM[s.b[H.i][0]], L = way(s.b, H.i, H.x, H.y).map(([x, y]) => [X0 + (x + w / 2) * S, Y0 + (y + h / 2) * S]); if (L.length < 2) return; g.save(); g.strokeStyle = C.ok; g.lineWidth = 7; g.setLineDash([20, 13]); g.strokeRect(X0 + H.x * S + 8, Y0 + H.y * S + 8, w * S - 16, h * S - 16); g.restore();
                for (const [color, z, e] of [[C.paper, 26, 8], [C.ok, 13, 0]]) { if (L.length > 2) D.line(g, L.slice(0, -1), {color, w: z / C.k, cap: 'square'}); const [p, q] = L.slice(-2), r = Math.atan2(q[1] - p[1], q[0] - p[0]); D.arrow(g, ...p, q[0] + Math.cos(r) * e, q[1] + Math.sin(r) * e, {color, w: z / C.k, head: 46 + 2 * e}); }
            }
        };
    }

    /* ───── 🟦 Les carreaux de la cuisine ───── */
    {
        const {area, turns} = API.carreaux._;
        const MODEL = [33, 54, 300]; let PIC = null;
        /** les quatre couleurs du carreau : bleu, la page, l'encre et jaune, ou celles qu'on a choisies ; les deux dernières seulement si on les a demandées */
        const tints = (D, c) => { const C = D.C, n = Number(c.nc) || 2; return [c.c1 || C.blue, c.c2 || C.paper, n > 2 ? c.c3 || C.ink : '', n > 3 ? c.c4 || D.PLAYERS[1] : '']; };
        /** le carreau, posé dans son premier sens, au milieu de 0, 0 et large de s ; pic : l'image choisie */
        function face(g, D, c, s, pic) {
            const [A, B, K, F] = tints(D, c), h = s / 2, k = c.tile, lw = Math.max(1, s * .028) * Math.min(1.4, D.C.k), edge = () => { g.strokeStyle = D.C.line; g.lineWidth = lw; g.stroke(); };
            const poly = (col, ...p) => { g.fillStyle = col; D.poly(g, p); g.fill(); edge(); }, disc = (col, x, y, r) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); edge(); }, band = (col, w, draw) => { for (const [q, e] of [[D.C.line, w + 2 * lw], [col, w]]) { g.strokeStyle = q; g.lineWidth = e; g.beginPath(); draw(); g.stroke(); } };
            const arcs = () => { for (const [u, v, q] of [[-1, -1, 0], [1, 1, PI]]) { g.moveTo(u * h + Math.cos(q) * h, v * h + Math.sin(q) * h); g.arc(u * h, v * h, h, q, q + PI / 2); } }, slash = () => { g.moveTo(h * 1.2, -h * 1.2); g.lineTo(-h * 1.2, h * 1.2); };
            g.save(); g.beginPath(); g.rect(-h, -h, s, s); g.clip(); g.fillStyle = B; g.fillRect(-h, -h, s, s);
            if (k === 'arcs') { if (F) { disc(F, h, -h, s * .22); disc(F, -h, h, s * .22); } band(A, s * .24, arcs); if (K) { g.strokeStyle = K; g.lineWidth = s * .08; g.beginPath(); arcs(); g.stroke(); } }
            else if (k === 'petale') { g.fillStyle = A; g.beginPath(); g.moveTo(-h, -h); g.quadraticCurveTo(s * .44, -s * .44, h, h); g.quadraticCurveTo(-s * .44, s * .44, -h, -h); g.fill(); edge(); disc(K || A, h, -h, s * .24); if (F) disc(F, -h, h, s * .24); disc(B, -s * .1, -s * .1, s * .09); }
            else if (k === 'mien') {
                if (c.base === 'moitie') poly(A, [-h, -h], [h, -h], [h, 0], [-h, 0]); else if (c.base === 'bande') band(A, s * .42, slash); else if (c.base !== 'uni') poly(A, [-h, -h], [h, -h], [-h, h]);
                if (pic) { const w = pic.naturalWidth || pic.width, e = pic.naturalHeight || pic.height, q = Math.min(w, e); g.drawImage(pic, (w - q) / 2, (e - q) / 2, q, q, -h, -h, s, s); }
                const Q = K || A, r = s * .27; if (c.coin === 'un') disc(Q, h, h, r); else if (c.coin === 'deux') { disc(Q, h, -h, r); disc(Q, -h, h, r); } else if (c.coin === 'quatre') for (const x of [-h, h]) for (const y of [-h, h]) disc(Q, x, y, s * .2);
                const M = F || B; if (c.mid === 'rond') { disc(M, 0, 0, s * .2); disc(Q, 0, 0, s * .08); } else if (c.mid === 'losange') { poly(M, [0, -s * .25], [s * .25, 0], [0, s * .25], [-s * .25, 0]); poly(Q, [0, -s * .11], [s * .11, 0], [0, s * .11], [-s * .11, 0]); } else if (c.mid === 'fleur') { for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) disc(M, x * s * .14, y * s * .14, s * .1); disc(Q, 0, 0, s * .09); } else if (c.mid === 'trait') band(M, s * .09, () => { g.moveTo(-h, -h); g.lineTo(h, h); });
            } else { poly(A, [-h, -h], [h, -h], [-h, h]); if (F) poly(F, [-h, -h], [-h + s * .4, -h], [-h, -h + s * .4]); if (K) band(K, s * .12, slash); }
            g.restore();
        }
        /** ce qui ne tourne pas : le bord (un trait ou deux), les hachures d'un carreau cassé, l'initiale ; au milieu de 0, 0 */
        function over(g, D, c, s, broken) {
            const C = D.C, lw = Math.max(1, s * .024); g.strokeStyle = C.line; g.lineWidth = lw; if (c.bord === 'fin' || c.bord === 'double') for (const e of c.bord === 'fin' ? [.07] : [.05, .11]) g.strokeRect(-s / 2 + s * e, -s / 2 + s * e, s * (1 - 2 * e), s * (1 - 2 * e));
            if (broken) { g.save(); g.beginPath(); g.rect(-s / 2, -s / 2, s, s); g.clip(); for (const [col, w] of [[C.paper, s * .045], [C.line, s * .02]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = -7; i < 8; i++) { g.moveTo(-s / 2 + i * s * .143, s / 2); g.lineTo(s / 2 + i * s * .143, -s / 2); } g.stroke(); } g.restore(); }
            if (c.ini && c.iniw === 'tous') medal(g, D, c, 0, 0, s * .21);
        }
        const medal = (g, D, c, x, y, r) => { D.outline(g, q => q.arc(x, y, r, 0, 7), {lw: Math.max(1.5, r * .1) / D.C.k}); fit(g, D, String(c.ini).trim().toLocaleUpperCase('fr-FR'), x, y + r * .04, r * 1.1, {m: r * 1.5}); };
        const joint = (D, c) => (c.joint === 'page' ? D.C.paper : D.C.line), cracked = (D, c, n) => { const k = clamp(Number(c.cass) || 0, 0, 20) / 100, R = D.rng(n * 7 + 5); return Array.from({length: n * n}, () => R() < k); };
        /** tout un sol : chaque carreau dans son sens ; skip : celui qui tourne en ce moment */
        function floor(g, D, c, x, y, L, n, list, skip = -1) { const w = L / n, j = Math.max(1.5, w * .035) * D.C.k, B = cracked(D, c, n); g.fillStyle = joint(D, c); g.fillRect(x, y, L, L); list.forEach((r, i) => { if (i === skip) return; g.save(); g.translate(x + (i % n + .5) * w, y + (Math.floor(i / n) + .5) * w); g.save(); g.rotate(r * PI / 2); face(g, D, c, w - j, PIC); g.restore(); over(g, D, c, w - j, B[i]); g.restore(); }); }

        Object.assign(API.carreaux._, {face, tints});
        /** le motif répété sur une feuille de w × h, avec des carreaux de côté cell : le papier peint, la couverture de livre */
        API.carreaux.paper = function (D, c, s, w, h, cell, o = {}) {
            const j = o.joints === false ? 0 : Math.max(1.2, cell * .035), B = cracked(D, c, s.n), pic = q => D.off(cell, cell, g => { g.translate(cell / 2, cell / 2); q(g); }, 2), one = pic(g => face(g, D, c, cell - j + (j ? 0 : .8), PIC)), top = [false, true].map(b => pic(g => over(g, D, c, cell - j, b)));
            return D.off(w, h, g => { g.fillStyle = j ? joint(D, c) : tints(D, c)[1]; g.fillRect(0, 0, w, h); const nx = Math.ceil(w / cell), ny = Math.ceil(h / cell), ox = (w - nx * cell) / 2, oy = (h - ny * cell) / 2; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = (y % s.n) * s.n + x % s.n; g.save(); g.translate(ox + (x + .5) * cell, oy + (y + .5) * cell); g.save(); g.rotate(s.b[i] * PI / 2); D.put(g, one, -cell / 2, -cell / 2); g.restore(); D.put(g, top[B[i] ? 1 : 0], -cell / 2, -cell / 2); g.restore(); } }, o.k || 1);
        };

        API.carreaux.draw = function (g, s, c, v) {
            const {D} = v, C = D.C, n = s.n, [X, Y, L] = area(s), w = L / n, [mx, my, M] = MODEL, z = M / n, N = n * n, free = !!s.free; PIC = v.media?.pic || null;
            const m = v.t < 1 && v.m && v.m.i != null ? v.m.i : -1, at = i => [X + (i % n + .5) * w, Y + (Math.floor(i / n) + .5) * w];
            /* en haut : le modèle, le carreau dans ses quatre sens, et le compte des quarts de tour */
            const Q = free ? [X, 200, 40] : [375, 125, 26], look = [n, free, c.tile, c.nc, c.c1, c.c2, c.c3, c.c4, c.base, c.coin, c.mid, !!PIC, c.ini, c.iniw, c.bord, c.cass, c.joint, v.big].join('|');
            v.cache(`carreaux:${look}|${free ? '' : s.a.join('')}`, h => {
                D.box(h, X, Y, L, L, {lw: 12, shadow: 14}); fit(h, D, T('Un carreau, quatre sens'), Q[0], 34, v.size(27), {a: 'left', m: 4 * Q[1] + 3 * Q[2]});
                for (let i = 0; i < 4; i++) { const x = Q[0] + i * (Q[1] + Q[2]); D.box(h, x, 60, Q[1], Q[1], {lw: 8}); h.save(); h.translate(x + Q[1] / 2, 60 + Q[1] / 2); h.save(); h.rotate(i * PI / 2); face(h, D, c, Q[1], PIC); h.restore(); over(h, D, c, Q[1], false); h.restore(); }
                if (free) return; D.box(h, mx, my - 40, M, M + 40, {lw: 12, shadow: 14}); D.box(h, mx, my - 40, M, 40, {fill: C.ink, lw: 0}); fit(h, D, T('Le modèle'), mx + M / 2, my - 19, v.size(25), {c: C.paper, m: M - 20}); floor(h, D, c, mx, my, M, n, s.a);
            });
            D.plate(g, ...(free ? [30, 290, 926, 78] : [372, 266, 584, 86]), {color: C.blue, name: T('Quarts de tour'), value: s.k, vw: 150, k: v.big ? 1.18 : 1});
            floor(g, D, c, X, Y, L, n, s.b, m);
            if (m >= 0) { const [x, y] = at(m), q = D.ease(v.t), e = w * (1 + .12 * Math.sin(q * PI)); g.save(); g.translate(x, y); g.rotate((s.b[m] - 1 + q) * PI / 2); D.box(g, -e / 2, -e / 2, e, e, {lw: 5}); face(g, D, c, e - 3, PIC); g.restore(); }
            if (c.ini && c.iniw !== 'tous') { medal(g, D, c, X + L / 2, Y + L / 2, w * .42); if (!free) medal(g, D, c, mx + M / 2, my + M / 2, z * .42); }
            /* ce qui est juste : une coche verte ; le conseil : un cadre vert, sur le sol et sur le modèle */
            if (!free && c.ok && !v.print && !s.over) for (let i = 0; i < N; i++) if (i !== m && !turns(s, i)) { const [x, y] = at(i), r = Math.max(11, w * .15); D.box(g, x - r, y - r, 2 * r, 2 * r, {fill: C.ok, line: C.paper, lw: 3}); D.line(g, [[x - r * .52, y + r * .02], [x - r * .12, y + r * .44], [x + r * .56, y - r * .42]], {color: C.paper, w: Math.max(3, r * .28) / C.k}); }
            const H = v.sel?.h; if (Number.isInteger(H) && v.t >= 1 && !v.print) for (const [x, y, q] of [[...at(H), w], [mx + (H % n + .5) * z, my + (Math.floor(H / n) + .5) * z, z]]) { g.save(); g.strokeStyle = C.paper; g.lineWidth = Math.max(8, q * .15); g.strokeRect(x - q / 2, y - q / 2, q, q); g.strokeStyle = C.ok; g.lineWidth = Math.max(5, q * .09); g.setLineDash([q * .22, q * .11]); g.strokeRect(x - q / 2, y - q / 2, q, q); g.restore(); }
        };
    }

    /* ───── 🛶 Le passage de la rivière ───── */
    {
        const {folk, seats, GEO, PW, big, boatY, aboard, spot} = API.riviere._;
        /** la couleur des habits, ou du couple : 0, 1 ou 2 */
        const cloth = (D, c, h) => [c.h1 || D.C.blue, c.h2 || D.PLAYERS[0], c.h3 || D.PLAYERS[1]][h] || D.C.blue;
        /** un voyageur en quelques formes, posé sur 0, 0, dans une boîte de 100 de large ; z : l'échelle ; L : la couleur du trait */
        function figure(g, D, c, f, x, y, z, L = D.C.line) {
            const C = D.C, K = D.PLAYERS, lw = 4 / z, on = (fill, ...p) => D.outline(g, q => D.poly(q, p, true), {fill, line: L, lw}), sq = (fill, X, Y, w, h) => D.box(g, X, Y, w, h, {fill, line: L, lw}), disc = (fill, X, Y, r) => D.outline(g, q => q.arc(X, Y, r, 0, 7), {fill, line: L, lw});
            const dot = (X, Y, w, h = w, col = '#080808') => { g.fillStyle = col; g.fillRect(X - w / 2, Y - h / 2, w, h); }, eyes = (d, Y, w = 13) => { for (const e of [-1, 1]) { dot(e * d, Y, w, w, '#ffffff'); dot(e * d, Y, w * .55); } }, two = q => { q(-1); q(1); };
            g.save(); g.translate(x, y); g.scale(z, z); const W = C.paper;
            if (f.k === 'loup') { two(e => on(K[9], [e * 46, -98], [e * 46, -56], [e * 8, -72])); on(K[9], [-46, -72], [46, -72], [46, -40], [20, 0], [-20, 0], [-46, -40]); on(W, [-20, -38], [20, -38], [14, 0], [-14, 0]); two(e => on(W, [e * 20, -26], [e * 34, -20], [e * 17, -8])); eyes(26, -54); dot(0, -32, 18, 12); }
            else if (f.k === 'renard') { two(e => on(K[5], [e * 48, -100], [e * 48, -58], [e * 10, -70])); on(K[5], [-48, -70], [48, -70], [0, 0]); two(e => on(W, [e * 48, -70], [e * 14, -34], [0, 0])); eyes(18, -56); on('#080808', [-10, -14], [10, -14], [0, 2]); }
            else if (f.k === 'chien') { sq(K[8], -34, -90, 68, 72); two(e => sq('#080808', e > 0 ? 28 : -48, -94, 20, 52)); sq(W, -20, -44, 40, 44); eyes(16, -66); dot(0, -36, 18, 12); D.line(g, [[0, -30], [0, -14]], {w: 4 / z, color: L}); }
            else if (f.k === 'chevre') { two(e => on(C.mid, [e * 8, -74], [e * 24, -74], [e * 40, -106])); two(e => on(W, [e * 22, -70], [e * 50, -62], [e * 22, -50])); on(W, [-28, -78], [28, -78], [16, -18], [-16, -18]); on(K[9], [-12, -18], [12, -18], [0, 4]); eyes(12, -60, 12); dot(0, -28, 14, 8); }
            else if (f.k === 'mouton') { D.outline(g, q => { for (const [X, Y, r] of [[0, -78, 24], [-26, -66, 22], [26, -66, 22], [-32, -38, 22], [32, -38, 22], [-16, -18, 20], [16, -18, 20], [0, -46, 30]]) { q.moveTo(X + r, Y); q.arc(X, Y, r, 0, 7); } }, {fill: W, line: L, lw, union: true}); two(e => on('#080808', [e * 18, -56], [e * 38, -48], [e * 18, -40])); on('#080808', [-20, -62], [20, -62], [13, -14], [-13, -14]); for (const e of [-1, 1]) dot(e * 9, -46, 8, 8, '#ffffff'); }
            else if (f.k === 'poule') { for (const X of [-16, 0, 16]) on(K[0], [X - 11, -72], [X, X ? -94 : -102], [X + 11, -72]); on(W, [-32, -74], [32, -74], [44, 0], [-44, 0]); eyes(17, -56); on(K[0], [-9, -30], [9, -30], [0, -6]); on(K[1], [-14, -44], [14, -44], [0, -22]); }
            else if (f.k === 'chou') { const G = K[2], light = D.mixColor(G, '#ffffff', .62), leaf = (e, fill) => D.outline(g, q => { q.moveTo(0, 0); q.quadraticCurveTo(e * 62, 2, e * 48, -64); q.quadraticCurveTo(e * 14, -58, 0, 0); q.closePath(); }, {fill, line: L, lw}); disc(light, 0, -54, 40); g.strokeStyle = G; g.lineWidth = 5; g.beginPath(); g.moveTo(-6, -92); g.quadraticCurveTo(26, -66, 0, -18); g.moveTo(-30, -78); g.quadraticCurveTo(2, -62, 0, -18); g.stroke(); two(e => { leaf(e, G); D.line(g, [[e * 8, -10], [e * 36, -48]], {w: 5 / z / C.k, color: light}); }); }
            else if (f.k === 'sac') { on(W, [-20, -96], [20, -96], [12, -76], [-12, -76]); on(W, [-14, -76], [14, -76], [42, -48], [42, 0], [-42, 0], [-42, -48]); sq(C.blue, -18, -82, 36, 10); D.line(g, [[0, -8], [0, -52]], {w: 4 / z, color: L}); for (const Y of [-20, -34]) two(e => on(K[1], [0, Y], [e * 16, Y - 14], [e * 2, Y - 16])); on(K[1], [-7, -46], [0, -62], [7, -46]); }
            else { // des gens : une tête ronde, un habit de la couleur du couple ; une robe s'évase
                const e = f.k === 'enfant' ? .77 : 1; g.scale(e, e); const col = cloth(D, c, f.h), lines = {line: L, lw: lw / e}; D.outline(g, q => D.poly(q, f.p ? [[-15, -76], [15, -76], [42, 0], [-42, 0]] : [[-32, -76], [32, -76], [32, 0], [-32, 0]], true), {fill: col, ...lines}); D.outline(g, q => q.arc(0, -96, 22, 0, 7), {fill: W, ...lines});
                if (f.no) D.txt(g, String(f.no), 0, -30, 40, {c: D.ink(col), m: 50});
            }
            g.restore();
        }
        /** le grand bâton du gué ; la lanterne du vieux pont */
        const stick = (g, D, x, y) => { D.line(g, [[x, y], [x, y - 176]], {color: D.C.line, w: 10}); D.outline(g, q => D.poly(q, [[x + 4, y - 176], [x + 58, y - 152], [x + 4, y - 128]], true), {fill: D.C.blue, lw: 4}); };
        const lamp = (g, D, x, y) => { D.line(g, [[x - 40, y - 128], [x, y - 128], [x, y - 112]], {color: D.C.line, w: 8}); D.box(g, x - 24, y - 90, 48, 62, {fill: D.PLAYERS[1], lw: 5}); D.outline(g, q => D.poly(q, [[x - 32, y - 88], [x, y - 116], [x + 32, y - 88]], true), {fill: D.C.ink, lw: 0}); D.box(g, x - 30, y - 30, 60, 12, {fill: D.C.ink, lw: 0}); };

        Object.assign(API.riviere._, {figure, cloth});
        API.riviere.draw = function (g, s, c, v) {
            const {D} = v, C = D.C, F = folk(c), N = F.length, S = seats(c), pw = PW[S], half = S * pw / 2, {x: X0, w: W, near, far, low, H} = GEO, U = under(D, c.board, c.boardc, v.print), pont = c.decor === 'pont', gue = c.decor === 'gue', deck = pont || gue, wood = c.barque || C.paper, INK = D.ink(wood);
            if (c.enigme === 'cou') F.forEach((f, i) => { f.no = Math.floor(i / 2) + 1; });
            /* qui est dans la barque, et où elle en est ; à la fin du voyage, chacun rejoint sa place */
            const go = v.t < 1 && v.m?.g && v.prev ? v.m.g : null, on = go || (s.over || s.bad ? [] : v.sel?.on || []), from = go ? v.prev.boat : s.boat, k = go ? from + (1 - 2 * from) * D.ease(clamp(v.t / .8, 0, 1)) : from, out = go ? D.ease(clamp((v.t - .8) / .2, 0, 1)) : 0, w = go ? v.prev.w : s.w, boss = s.who ? v.people[0] : null;
            const side = go ? from : s.boat, live = !s.over;
            v.cache(`riviere:${c.decor}|${S}|${c.water}|${c.eau}|${wood}|${c.board}|${c.boardc}|${live ? side : 2}|${N}|${T('Départ', {ctx: 'start'})}`, h => {
                D.box(h, X0, 14, W, H - 34, {fill: U.face, lw: 12, shadow: 14}); const q = c.eau || C.pale, wave = c.eau ? D.mixColor(q, D.ink(q), .35) : D.mixColor(C.pale, C.blue, .45); D.motif(h, () => { h.beginPath(); h.rect(X0, near, W, far - near); }, c.water || 'ondes', [X0, near, W, far - near], {bg: q, color: wave, step: 30, lw: 4, cx: 493, cy: far + 900, r0: 900});
                if (pont) { D.box(h, 493 - half - 30, near, 2 * half + 60, far - near, {fill: wood, lw: 0}); for (let y = near + 45; y < far; y += 45) D.line(h, [[493 - half - 30, y], [493 + half + 30, y]], {color: D.mixColor(wood, INK, .3), w: 3, cap: 'butt'}); }
                if (gue) for (let y = 417; y < far - 20; y += 91) for (let i = 0; i < S; i++) D.box(h, 493 - half + i * pw + 9, y, pw - 18, 44, {fill: wood, lw: 4});
                for (const y of [near, far]) D.line(h, [[X0, y], [X0 + W, y]], {color: C.line, w: 6, cap: 'butt'}); if (pont) for (const e of [-1, 1]) D.line(h, [[493 + e * (half + 30), near - 12], [493 + e * (half + 30), far + 12]], {color: C.line, w: 14, cap: 'butt'});
                [[14, SENS('Arrivée', 'finish'), 1], [low, SENS('Départ', 'start'), 0]].forEach(([y, t, b]) => { const col = live && side === b ? C.blue : C.ink; D.box(h, X0, y, W, 46, {fill: col, lw: 0}); D.txt(h, T(t), 493, y + (b ? 27 : 21), v.size(28), {c: D.ink(col), m: 500}); }); D.box(h, X0, 14, W, H - 34, {fill: '', lw: 12});
                F.forEach((_, i) => { for (const b of [0, 1]) { const [x, y, w] = spot(N, b, i), a = Math.min(w - 26, 168) / 2; D.line(h, [[x - a, y], [x + a, y]], {color: U.mid, w: 4, cap: 'butt'}); } }); // la place de chacun, sur les deux rives
            });
            const y = boatY(k), B = aboard(c, k, on, F), z = big(N, true, c), Z0 = big(N), name = i => (i === 0 && s.who ? s.who : F[i].n), show = (i, x, y, z, L) => { if (i === 0 && boss) D.face(g, x, y - 52 * z, 50 * z, boss, {sq: true, rw: 5, bg: cloth(D, c, 0)}); else figure(g, D, c, F[i], x, y, z, L); };
            const put = (i, x, y, m, col, f, mid) => { if (c.ecrit === false) return; const q = v.size(f), L = wrap(g, D, name(i), m * 1.1, q); L.forEach((t, j) => fit(g, D, t, x, y + (j - (mid ? (L.length - 1) / 2 : 0)) * q * 1.1, q, {c: col, m})); };
            /* la barque, ou les pierres et les planches ; les places encore vides sont des cadres gris */
            if (!s.over || go) B.forEach(([x, , w], j) => { if (j >= on.length && !out) D.box(g, x - w / 2 + 16, y - 112, w - 32, 106, {line: C.grey, lw: 3}); });
            on.forEach((i, j) => { if (!out) show(i, B[j][0], y + (deck ? 0 : 6), z, C.line); });
            if (!deck) { const a = half + 40, b = half - 8; D.outline(g, q => D.poly(q, [[493 - a, y], [493 + a, y], [493 + b, y + 84], [493 - b, y + 84]], true), {fill: wood, lw: 6, shadow: 9}); D.line(g, [[493 + b - 26, y - 22], [493 + a + 26, y + 42]], {color: C.line, w: 10}); D.outline(g, q => { const [x0, y0, ux, uy] = [493 + a + 14, y + 32, .77, .64]; D.poly(q, [[x0 - uy * 13, y0 + ux * 13], [x0 + uy * 13, y0 - ux * 13], [x0 + uy * 13 + ux * 46, y0 - ux * 13 + uy * 46], [x0 - uy * 13 + ux * 46, y0 + ux * 13 + uy * 46]], true); }, {fill: C.paper, lw: 5}); }
            else on.forEach((i, j) => { if (!out && c.ecrit !== false) D.box(g, B[j][0] - B[j][2] / 2 + 9, y + 2, B[j][2] - 18, v.big ? 76 : 60, {fill: wood, lw: 4}); });
            on.forEach((i, j) => { if (!out) put(i, B[j][0], y + (deck ? (v.big ? 40 : 32) : 43), B[j][2] - (deck ? 30 : 14), INK, 26, true); });
            if (gue) stick(g, D, 493 + half + 60, y + 30); if (pont) lamp(g, D, 493 + half + 76, y + 30);
            /* les autres sont sur leur rive ; ceux qui débarquent y glissent */
            F.forEach((f, i) => { const j = on.indexOf(i); if (j >= 0 && !out) return; let [x, Y, m] = spot(N, j >= 0 ? 1 - from : w[i], i), e = Z0; if (j >= 0) { x = B[j][0] + (x - B[j][0]) * out; Y = y + (Y - y) * out; e = z + (Z0 - z) * out; } show(i, x, Y, e, j >= 0 ? C.line : U.line); if (j < 0 || out > .6) put(i, x, Y + 40, m - 12, U.ink, 28); });
            /* une dispute : un cadre rouge et une croix sur ceux qui se disputent */
            if (s.bad && v.t >= 1) for (const i of s.bad[0] === 'cou' ? [s.bad[1]] : s.bad.slice(1, 3)) { const [x, Y, m] = spot(N, s.w[i], i), a = Math.min(m - 14, 196) / 2; D.box(g, x - a, Y - 176, 2 * a, 246, {fill: '', line: U.bad, lw: 8}); D.box(g, x + a - 46, Y - 176, 46, 46, {fill: U.bad, lw: 0}); D.cross(g, x + a - 23, Y - 153, 13, {color: D.ink(U.bad), w: 7}); }
        };
    }

    if (node) module.exports = API;
    root.LCNDA_JEUX_TRAD5 = API;
})(typeof window !== 'undefined' ? window : globalThis);
