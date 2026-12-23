/* LCNDA — 🛰 La boîte à dessin des diagrammes « vus d'en haut » (chargée avec les groupes haut-a … haut-f, app-a-la-demande.js).
 *
 * Tout est en traits et en surfaces (SVG), jamais en points d'image : net à toutes les tailles, chaque morceau se refait (🎨 Refaire le dessin).
 * Rien ne vient du hasard de l'ordinateur : D.rnd(spec, 'arbres') rend toujours la même suite pour la même version (🎲).
 *   const V = window.LCNDA_EXT.vuHaut, D = V.dessin;
 *
 *   Hasard     rnd(spec, sel) → f() 0…1 · bruit(n) → f(x, y) 0…1 · onde(n, x, y, tours) bruit à plusieurs tailles
 *   Couleurs   mix(a, b, t) · clair(c, t) · fonce(c, t) · jour(L) → J(c) : la couleur sous cette lumière (nuit bleutée, soir doré) · feuillage(saison, f)
 *   Tracés     poly(P, fermé) · lisse(P, fermé, tension) · tache(x, y, r, f, rude, n) → P · ruban(P, largeur | t → largeur) → P · suivre(P, pas) → [{x, y, a, t}]
 *              dedans(P, x, y) · aire(P) · centre(P) · boite(P) · rogne(P, A, B) → morceaux d'une ligne dans une forme · hachures(P, angle, pas) → tracé
 *              semis(W, H, écart, f, garde) → [[x, y]] (jamais deux trop près) · serre([{r}], W, H, f) → ronds rangés sans se toucher
 *              champ(f, W, H, pas) → grille · courbes(grille, niveau) → [anneaux] (courbes de niveau, côtes d'une île)
 *   Lumière    L = V.light(spec) · ombre(tracé, L, hauteur) · longue(P, L, hauteur) ombre portée d'un objet haut · halos(spec) → {au(x, y, r, couleur, force), defs()}
 *              la nuit : pas de voile, chaque couleur passe par J = jour(L) ; par-dessus tout, à la fin : soleil(spec, W, H, L) la lueur du matin et du soir + brume(spec, W, H, L, f)
 *              grain(spec, W, H, clair, sombre) · sols(spec) → [clair, sombre] · sol(spec, W, H, {J, f}) le sol et ses taches · eaux(spec) → [bord, large]
 *   Objets     arbre · sapin · buisson · haie · rocher · fleur · maison · eglise · moulin · puits · meule · barque · voilier · vapeur · personne · mouton · vache · chien · cheval · voiture · tracteur · reverbere
 *              tous : (x, y, taille, {a: angle en degrés, c: couleur, L, J, f: hasard, …}) → SVG
 *   Eau, chemins  eau(P, couleurs) · vagues(W, H, f, garde) · chemin(P, largeur, {c, J})
 *   Textes     mot(x, y, texte, {s, c, halo, a, w, r, font}) lisible sur tout · arc(texte, x, y, rayon, angle, {…}) · tient(texte, largeur, taille) → taille qui tient
 *   Prise de vue  cam(spec, W, H, {l, h}) → {k, p(x, y) → [X, Y], inv(X, Y), scene(svg), vue: [x0, y0, x1, y1]}
 * Essai : tests/test-diagrammes-haut.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, V = ext.vuHaut;
    if (!V || V.dessin) return;
    const PI = Math.PI, TAU = PI * 2, RAD = PI / 180, cos = Math.cos, sin = Math.sin, hyp = Math.hypot;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
    /** un nombre court dans le tracé */
    const q = v => { const r = Math.round(v * 10) / 10; return Object.is(r, -0) ? 0 : r; };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════════ Le hasard, toujours le même ═════════ */
    const hash = s => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    const suite = n => { let a = n >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const rnd = (spec, sel = '') => suite(hash(`${V.seed(spec)}|${sel}`));
    const BRUITS = new Map();
    /** un bruit doux : f(x, y) entre 0 et 1, sans couture tous les 64 */
    function bruit(n = 1) {
        if (BRUITS.has(n)) return BRUITS.get(n); const f = suite(hash('b' + n)), N = 64, G = Float32Array.from({length: N * N}, () => f());
        const b = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), a = (((j % N) + N) % N) * N, c = (((j + 1) % N + N) % N) * N, l = ((i % N) + N) % N, r = (l + 1) % N;
            const h = G[a + l] + (G[a + r] - G[a + l]) * su, d = G[c + l] + (G[c + r] - G[c + l]) * su; return h + (d - h) * sv; };
        if (BRUITS.size > 40) BRUITS.clear(); BRUITS.set(n, b); return b;
    }
    const onde = (n, x, y, tours = 4) => { const b = bruit(n); let s = 0, a = .5, t = 0; for (let i = 0; i < tours; i++) { s += a * b(x, y); t += a; x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s / t; };

    /* ═════════ Les couleurs ═════════ */
    const rgb = c => { let h = String(c || '#888888').slice(1); if (h.length === 3) h = h.replace(/./g, x => x + x); const n = parseInt(h.slice(0, 6), 16) || 0; return [n >> 16, n >> 8 & 255, n & 255]; };
    const hex = a => '#' + a.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
    const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => lerp(v, y[i], clamp(t, 0, 1)))); };
    const clair = (c, t = .2) => mix(c, '#ffffff', t), fonce = (c, t = .2) => mix(c, '#000000', t);
    /** la couleur d'une chose sous cette lumière : bleutée et sombre la nuit, dorée le matin et le soir */
    function jour(L) {
        if (!L || (!L.nuit && !L.chaud)) return c => c; const mem = new Map();
        return c => { if (!/^#/.test(String(c))) return c; let o = mem.get(c); if (!o) { o = c; if (L.chaud) o = mix(o, hex(rgb(o).map((v, i) => v * [1.1, .96, .78][i])), L.chaud * .7); if (L.nuit) { const [r, g, b] = rgb(o), y = r * .3 + g * .55 + b * .15; o = mix(o, hex([y * .15 + 5, y * .21 + 9, y * .35 + 22]), L.nuit * .93); } mem.set(c, o); } return o; };
    }
    const FEUILLES = {printemps: ['#8fc25a', '#a5d06b', '#7ab04f', '#f0c6d4', '#c4dd8a'], ete: ['#4f8a3c', '#5f9a45', '#3f7734', '#74a84f', '#4a7f45'], automne: ['#c9852e', '#b5562a', '#d9a53a', '#8f7a35', '#a03f2b'], hiver: ['#e8eef6', '#d5dfec', '#c3d0e0', '#dde6f1', '#b9c6d6']};
    const feuillage = (saison, f = () => .3) => { const l = FEUILLES[saison] || FEUILLES.ete; return l[Math.min(l.length - 1, Math.floor(f() * l.length))]; };

    /* ═════════ Les tracés ═════════ */
    const poly = (P, ferme = true) => (P.length ? 'M' + P.map(p => `${q(p[0])} ${q(p[1])}`).join('L') + (ferme ? 'Z' : '') : '');
    /** une courbe douce qui passe par tous les points */
    function lisse(P, ferme = true, k = 1) {
        const n = P.length; if (n < 3) return poly(P, false); const at = i => (ferme ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]), t = k / 6; let d = `M${q(P[0][0])} ${q(P[0][1])}`;
        for (let i = 0; i < (ferme ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2); d += `C${q(b[0] + (c[0] - a[0]) * t)} ${q(b[1] + (c[1] - a[1]) * t)} ${q(c[0] - (e[0] - b[0]) * t)} ${q(c[1] - (e[1] - b[1]) * t)} ${q(c[0])} ${q(c[1])}`; }
        return d + (ferme ? 'Z' : '');
    }
    /** une forme ronde un peu bosselée (buisson, étang, île) */
    function tache(x, y, r, f = () => .5, rude = .18, n = 12) { const w = [2, 3, 5].map(k => [k, (f() - .5) * rude * 2.2 / Math.sqrt(k), f() * TAU]); return Array.from({length: n}, (_, i) => { const a = i / n * TAU; let k = 1; w.forEach(([m, s, p]) => { k += s * sin(m * a + p); }); return [x + r * k * cos(a), y + r * k * sin(a)]; }); }
    function suivre(P, pas = 10) {
        const out = []; let left = 0, tot = 0; for (let i = 1; i < P.length; i++) tot += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); let done = 0;
        for (let i = 1; i < P.length; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i], l = hyp(x1 - x0, y1 - y0); if (!l) continue; const a = Math.atan2(y1 - y0, x1 - x0); let s = left; for (; s <= l; s += pas) out.push({x: x0 + (x1 - x0) * s / l, y: y0 + (y1 - y0) * s / l, a, t: tot ? (done + s) / tot : 0}); left = s - l; done += l; }
        return out;
    }
    /** les points d'une courbe de Bézier (départ, deux poignées, arrivée) */
    const bezier = (a, b, c, d, n = 24) => Array.from({length: n + 1}, (_, i) => { const t = i / n, u = 1 - t; return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]; });
    function ruban(P, larg) {
        const w = typeof larg === 'function' ? larg : () => larg, n = P.length, L = [], R = []; if (n < 2) return [];
        P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hyp(dx, dy) || 1, h = Math.max(.05, w(i / (n - 1))) / 2; L.push([p[0] - dy / l * h, p[1] + dx / l * h]); R.push([p[0] + dy / l * h, p[1] - dx / l * h]); });
        return [...L, ...R.reverse()];
    }
    const boite = P => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; P.forEach(([x, y]) => { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }); return [a, b, c, d]; };
    const aire = P => { let s = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return s / 2; };
    function centre(P) { let s = 0, x = 0, y = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const k = P[j][0] * P[i][1] - P[i][0] * P[j][1]; s += k; x += (P[j][0] + P[i][0]) * k; y += (P[j][1] + P[i][1]) * k; } if (Math.abs(s) < 1e-9) { const b = boite(P); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; } return [x / (3 * s), y / (3 * s)]; }
    const dedans = (P, x, y) => { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) o = !o; } return o; };
    /** les morceaux d'une ligne droite qui sont dans la forme */
    function rogne(P, A, B) {
        const dx = B[0] - A[0], dy = B[1] - A[1], T = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], ex = b[0] - a[0], ey = b[1] - a[1], d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue; const t = ((a[0] - A[0]) * ey - (a[1] - A[1]) * ex) / d, u = ((a[0] - A[0]) * dy - (a[1] - A[1]) * dx) / d; if (u >= 0 && u < 1 && t >= 0 && t <= 1) T.push(t); }
        T.sort((x, y) => x - y); const out = []; for (let i = 0; i + 1 < T.length; i += 2) if (T[i + 1] - T[i] > 1e-4) out.push([[A[0] + dx * T[i], A[1] + dy * T[i]], [A[0] + dx * T[i + 1], A[1] + dy * T[i + 1]]]); return out;
    }
    /** des lignes serrées dans une forme : sillons d'un labour, rangs de vigne, sable ratissé */
    function hachures(P, angle, pas, {f = null, jeu = 0} = {}) {
        const b = boite(P), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, R = hyp(b[2] - b[0], b[3] - b[1]) / 2 + pas, a = angle * RAD, ux = cos(a), uy = sin(a); let d = ''; if (!(pas > .4) || R / pas > 900) return '';
        for (let o = -R; o <= R; o += pas) { const k = o + (f ? (f() - .5) * jeu * pas : 0), x = cx - uy * k, y = cy + ux * k; rogne(P, [x - ux * R, y - uy * R], [x + ux * R, y + uy * R]).forEach(([m, n]) => { d += `M${q(m[0])} ${q(m[1])}L${q(n[0])} ${q(n[1])}`; }); }
        return d;
    }
    /** des points semés au hasard, jamais deux trop près l'un de l'autre ; garde(x, y) → faux pour laisser vide, ou un écart */
    function semis(W, H, ecart, f, garde = null, max = 4000) {
        const c = Math.max(1, ecart / Math.SQRT2), nx = Math.ceil(W / c), ny = Math.ceil(H / c), G = new Int32Array(nx * ny).fill(-1), P = [];
        for (let i = 0, essais = Math.min(60000, Math.round(W * H / (ecart * ecart) * 9)); i < essais && P.length < max; i++) {
            const x = f() * W, y = f() * H; if (garde && !garde(x, y)) continue; const a = Math.floor(x / c), b = Math.floor(y / c); let ok = true;
            for (let v = Math.max(0, b - 2); ok && v <= Math.min(ny - 1, b + 2); v++) for (let u = Math.max(0, a - 2); u <= Math.min(nx - 1, a + 2); u++) { const k = G[v * nx + u]; if (k >= 0 && hyp(P[k][0] - x, P[k][1] - y) < ecart) { ok = false; break; } }
            if (ok) { G[b * nx + a] = P.length; P.push([x, y]); }
        }
        return P;
    }
    /** des ronds de toutes les tailles rangés dans un rectangle, sans se toucher (le plus gros au milieu) ; rend [{…, x, y, r}] à l'échelle du rectangle */
    function serre(list, W, H, f, marge = 1.06) {
        const L = list.map((o, i) => ({...o, i, r: Math.max(1e-6, o.r)})).sort((a, b) => b.r - a.r || a.i - b.i), kx = W / H; const pose = [];
        L.forEach((o, n) => { if (!n) { o.x = 0; o.y = 0; pose.push(o); return; } let best = null; const a0 = f() * TAU;
            for (const p of pose) for (let k = 0; k < 26; k++) { const a = a0 + k / 26 * TAU, d = (p.r + o.r) * marge, x = p.x + cos(a) * d, y = p.y + sin(a) * d, s = (x / kx) ** 2 + y * y; if (best && s >= best[2]) continue; if (pose.some(z => hyp(z.x - x, z.y - y) < (z.r + o.r) * marge * .998)) continue; best = [x, y, s]; }
            [o.x, o.y] = best || [0, 0]; pose.push(o); });
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; L.forEach(o => { x0 = Math.min(x0, o.x - o.r); x1 = Math.max(x1, o.x + o.r); y0 = Math.min(y0, o.y - o.r); y1 = Math.max(y1, o.y + o.r); });
        const k = Math.min(W / (x1 - x0 || 1), H / (y1 - y0 || 1)); L.forEach(o => { o.x = W / 2 + (o.x - (x0 + x1) / 2) * k; o.y = H / 2 + (o.y - (y0 + y1) / 2) * k; o.r *= k; }); return L.sort((a, b) => a.i - b.i);
    }
    /** une grille de hauteurs, puis ses courbes de niveau (les côtes d'une île, les étages d'une montagne) */
    function champ(f, W, H, pas = 8) { const nx = Math.ceil(W / pas) + 3, ny = Math.ceil(H / pas) + 3, v = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = i && j && i < nx - 1 && j < ny - 1 ? f((i - 1) * pas, (j - 1) * pas) : -1e9; return {v, nx, ny, pas}; }
    function courbes(g, niveau, {min = 3} = {}) {
        const {v, nx, ny, pas} = g, seg = new Map(), at = (i, j) => { const k = v[j * nx + i]; return k < -1e8 ? niveau - 1 : k; }, cut = (a, b) => clamp((niveau - a) / (b - a || 1e-9), .02, .98);
        const add = (a, b, pa, pb) => { seg.set(a, {to: b, p: pa, e: pb}); };
        for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
            const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), m = (a > niveau ? 8 : 0) | (b > niveau ? 4 : 0) | (c > niveau ? 2 : 0) | (d > niveau ? 1 : 0); if (!m || m === 15) continue;
            const x = (i - 1) * pas, y = (j - 1) * pas, E = [`h${i},${j}`, `v${i + 1},${j}`, `h${i},${j + 1}`, `v${i},${j}`], pt = [() => [x + cut(a, b) * pas, y], () => [x + pas, y + cut(b, c) * pas], () => [x + cut(d, c) * pas, y + pas], () => [x, y + cut(a, d) * pas]];
            const T = {8: [[3, 0]], 4: [[0, 1]], 2: [[1, 2]], 1: [[2, 3]], 12: [[3, 1]], 6: [[0, 2]], 3: [[1, 3]], 9: [[2, 0]], 14: [[3, 2]], 13: [[2, 1]], 11: [[1, 0]], 7: [[0, 3]], 10: [[3, 0], [1, 2]], 5: [[0, 1], [2, 3]]}[m];
            T.forEach(([s, e]) => add(E[s], E[e], pt[s](), pt[e]()));
        }
        const rings = []; while (seg.size) { const [k0] = seg.keys(); let k = k0; const R = []; while (seg.has(k)) { const s = seg.get(k); seg.delete(k); R.push(s.p); k = s.to; if (R.length > 20000) break; } if (R.length >= min) rings.push(R); }
        return rings.sort((a, b) => Math.abs(aire(b)) - Math.abs(aire(a)));
    }
    /** un point sur deux (ou plus) : un tracé plus court quand la courbe est douce */
    const allege = (P, tol = 1) => { if (P.length < 8) return P; const out = [P[0]]; let last = P[0]; for (let i = 1; i < P.length; i++) if (hyp(P[i][0] - last[0], P[i][1] - last[1]) >= tol) { out.push(P[i]); last = P[i]; } return out.length > 3 ? out : P; };

    /* ═════════ La lumière ═════════ */
    const OMB = '#0b1220';
    const ombre = (d, L, h = 6, k = 1) => (L && L.op > 0 && h ? `<path d="${d}" transform="translate(${q(L.dx * h)} ${q(L.dy * h)})" fill="${OMB}" fill-opacity="${q2(L.op * k)}"/>` : '');
    const q2 = v => Math.round(v * 100) / 100;
    /** l'enveloppe de points */
    function enveloppe(P) { const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), demi = l => { const h = []; l.forEach(p => { while (h.length > 1 && x(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); }); h.pop(); return h; }; return [...demi(S), ...demi(S.reverse())]; }
    /** l'ombre d'une chose haute (maison, clocher) : de son pied jusqu'où tombe son sommet */
    const longue = (P, L, h = 10, k = 1) => (L && L.op > 0 && h ? `<path d="${poly(enveloppe([...P, ...P.map(([x, y]) => [x + L.dx * h, y + L.dy * h])]))}" fill="${OMB}" fill-opacity="${q2(L.op * k)}"/>` : '');
    /** des lueurs : un dégradé par couleur, posé autant de fois qu'on veut */
    function halos(spec, pre = 'h') { const id = (ext.diagramTard?.idOf?.(spec, pre)) || 'vh' + pre, seen = new Map(); return {
        au: (x, y, r, c = '#ffd58a', op = .8) => { if (!seen.has(c)) seen.set(c, seen.size); return `<circle cx="${q(x)}" cy="${q(y)}" r="${q(r)}" fill="url(#${id}${seen.get(c)})" fill-opacity="${q2(clamp(op, 0, 1))}"/>`; },
        defs: () => (seen.size ? `<defs>${[...seen].map(([c, i]) => `<radialGradient id="${id}${i}"><stop offset="0" stop-color="${mix(c, '#ffffff', .55)}" stop-opacity="1"/><stop offset=".18" stop-color="${c}" stop-opacity=".78"/><stop offset=".5" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>` : '')}; }
    /** la brume : de grands nuages pâles, plus denses vers les bords */
    function brume(spec, W, H, L, f) { if (!(L.brume > 0)) return ''; const id = (ext.diagramTard?.idOf?.(spec, 'br')) || 'vhbr', c = L.nuit > .5 ? '#5b6b88' : '#ffffff'; let s = `<defs><radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity=".85"/><stop offset=".6" stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><rect width="${q(W)}" height="${q(H)}" fill="${c}" fill-opacity="${q2(L.brume * .16)}"/>`;
        for (let i = 0; i < 16; i++) { const a = f() * TAU, d = .25 + f() * .42, r = (.16 + f() * .2) * W; s += `<ellipse cx="${q(W / 2 + cos(a) * W * d)}" cy="${q(H / 2 + sin(a) * H * d * 1.1)}" rx="${q(r)}" ry="${q(r * .52)}" fill="url(#${id})" fill-opacity="${q2(L.brume * (.35 + f() * .4))}"/>`; } return s; }
    /** la lumière du soir : un voile doré du côté du soleil */
    function soleil(spec, W, H, L) { if (!(L.chaud > .05)) return ''; const id = (ext.diagramTard?.idOf?.(spec, 'so')) || 'vhso', a = L.az * RAD, x = .5 + sin(a) * .5, y = .5 - cos(a) * .5; return `<defs><radialGradient id="${id}" cx="${q2(x)}" cy="${q2(y)}" r="1"><stop offset="0" stop-color="#ffb35c" stop-opacity="${q2(L.chaud * .34)}"/><stop offset="1" stop-color="#ff8f5c" stop-opacity="0"/></radialGradient></defs><rect width="${q(W)}" height="${q(H)}" fill="url(#${id})"/>`; }
    /** le grain du sol : de petits points clairs et sombres (o.vh.g), plus serrés avec les détails */
    function grain(spec, W, H, c1 = '#ffffff', c2 = '#1b2414', {f = rnd(spec, 'grain'), garde = null, pas = 1} = {}) {
        const v = V.read(spec); if (!(v.g > 0)) return ''; const n = Math.min(2600, Math.round(W * H / 330 * v.g * clamp(v.d, .5, 1.5) / pas)); let a = '', b = '';
        for (let i = 0; i < n; i++) { const x = f() * W, y = f() * H; if (garde && !garde(x, y)) continue; const s = `M${q(x)} ${q(y)}h0`; if (i % 2) a += s; else b += s; }
        return `<path d="${a}" stroke="${c1}" stroke-width="1.5" stroke-linecap="round" stroke-opacity="${q2(.1 + v.g * .22)}" fill="none"/><path d="${b}" stroke="${c2}" stroke-width="1.7" stroke-linecap="round" stroke-opacity="${q2(.06 + v.g * .16)}" fill="none"/>`;
    }

    /* ═════════ Les objets vus d'en haut ═════════
     * (x, y, taille, {a: angle, c: couleur, L: lumière, J: couleurs sous cette lumière, f: hasard}) ; la taille est la demi-largeur, ou la longueur (bateaux, voitures, bêtes) */
    const rond = (x, y, r) => `M${q(x - r)} ${q(y)}a${q(r)} ${q(r)} 0 1 0 ${q(2 * r)} 0a${q(r)} ${q(r)} 0 1 0 ${q(-2 * r)} 0Z`;
    const id1 = c => c, demi = () => .5;
    /** poser un dessin fait autour de (0, 0), tourné et mis à sa taille */
    const pose = (x, y, a, k, s) => `<g transform="translate(${q(x)} ${q(y)})${a ? ` rotate(${q(a)})` : ''}${k !== 1 ? ` scale(${Math.round(k * 1000) / 1000})` : ''}">${s}</g>`;
    /** l'ombre d'un dessin tourné : le décalage est refait dans son repère */
    const ombreT = (d, L, h, a, k = 1) => { if (!L || !(L.op > 0)) return ''; const r = -a * RAD, x = L.dx * h, y = L.dy * h; return `<path d="${d}" transform="translate(${q(x * cos(r) - y * sin(r))} ${q(x * sin(r) + y * cos(r))})" fill="${OMB}" fill-opacity="${q2(L.op * k)}"/>`; };
    function arbre(x, y, r, {c = '#5f9a45', L = null, J = id1, f = demi, fruits = ''} = {}) {
        const P = tache(x, y, r, f, .15, r > 14 ? 16 : 9).map((p, i) => { const k = r > 14 && i % 2 ? .93 : 1; return [x + (p[0] - x) * k, y + (p[1] - y) * k]; }), d = lisse(P), sx = L ? -L.dx / (L.len || 1) : -.6, sy = L ? -L.dy / (L.len || 1) : -.7, n = r > 20 ? 5 : r > 9 ? 3 : 1; let hi = '', lo = '';
        for (let i = 0; i < n; i++) { const a = f() * TAU, k = r * (.12 + f() * .3); hi += rond(x + sx * r * .3 + cos(a) * k, y + sy * r * .3 + sin(a) * k, r * (.2 + f() * .16)); if (r > 9) lo += rond(x - sx * r * .34 + cos(a) * k, y - sy * r * .34 + sin(a) * k, r * (.18 + f() * .14)); }
        let fr = ''; if (fruits && r > 8) for (let i = 0; i < Math.min(9, r / 3); i++) { const a = f() * TAU, k = r * Math.sqrt(f()) * .78; fr += `M${q(x + cos(a) * k)} ${q(y + sin(a) * k)}h0`; }
        return ombre(d, L, r * .62) + `<path d="${d}" fill="${J(c)}"/>${lo ? `<path d="${lo}" fill="${J(fonce(c, .2))}" fill-opacity=".45"/>` : ''}<path d="${hi}" fill="${J(clair(c, .26))}" fill-opacity=".62"/>${fr ? `<path d="${fr}" stroke="${J(fruits)}" stroke-width="${q(Math.max(1.6, r * .14))}" stroke-linecap="round"/>` : ''}`;
    }
    function sapin(x, y, r, {c = '#2f6240', L = null, J = id1, f = demi, neige = false} = {}) {
        const n = r > 16 ? 13 : 9, a0 = f() * TAU, star = (R, k) => Array.from({length: n * 2}, (_, i) => { const a = a0 + i / (n * 2) * TAU, rr = i % 2 ? R * k : R; return [x + cos(a) * rr, y + sin(a) * rr]; }), d = poly(star(r, .7)), cc = neige ? '#eaf1f9' : c;
        return ombre(d, L, r * .95) + `<path d="${d}" fill="${J(c)}"/><path d="${poly(star(r * .68, .66))}" fill="${J(clair(cc, neige ? 0 : .16))}"/><path d="${poly(star(r * .36, .6))}" fill="${J(clair(cc, neige ? .4 : .34))}"/>`;
    }
    const buisson = (x, y, r, o = {}) => arbre(x, y, r, {c: '#6f9a4a', ...o});
    /** une haie le long d'une ligne : des boules de verdure, serrées */
    function haie(P, w = 6, {c = '#4c7a38', L = null, J = id1, f = demi, trous = .08} = {}) { let d = '', hi = ''; suivre(P, w * .78).forEach(p => { if (f() < trous) return; const r = w * (.42 + f() * .26), x = p.x + (f() - .5) * w * .3, y = p.y + (f() - .5) * w * .3; d += rond(x, y, r); hi += rond(x - r * .25, y - r * .3, r * .42); }); return d ? ombre(d, L, w * .5) + `<path d="${d}" fill="${J(c)}"/><path d="${hi}" fill="${J(clair(c, .25))}" fill-opacity=".6"/>` : ''; }
    function rocher(x, y, r, {c = '#9a958b', L = null, J = id1, f = demi} = {}) { const P = tache(x, y, r, f, .5, 7), d = poly(P), m = [x - r * .12, y - r * .16]; return ombre(d, L, r * .5) + `<path d="${d}" fill="${J(c)}"/><path d="${poly([P[3], P[4], P[5], m])}" fill="${J(clair(c, .3))}"/><path d="${poly([P[0], P[1], P[6], m])}" fill="${J(fonce(c, .2))}" fill-opacity=".7"/>`; }
    function fleur(x, y, r, {c = '#e0304e', J = id1, n = 6, coeur = '#ffd84a', a = 0} = {}) { let d = ''; for (let i = 0; i < n; i++) { const t = a * RAD + i / n * TAU; d += rond(x + cos(t) * r * .56, y + sin(t) * r * .56, r * .42); } return `<path d="${d}" fill="${J(c)}"/><circle cx="${q(x)}" cy="${q(y)}" r="${q(r * .3)}" fill="${J(coeur)}"/>`; }
    /** une maison : son ombre, deux pans de toit (celui au soleil est plus clair), le faîte, la cheminée ; lit : les fenêtres éclairées */
    function maison(x, y, w, {h = w * .66, a = 0, c = '#b4553c', L = null, J = id1, f = demi, haut = w * .32, cheminee = true, halo = null, lueur = '#ffd27a'} = {}) {
        const X = w / 2, Y = h / 2, ca = cos(a * RAD), sa = sin(a * RAD), W2 = (u, v) => [x + u * ca - v * sa, y + u * sa + v * ca], P = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]].map(p => W2(...p)), sy = L ? -(L.dx * -sa + L.dy * ca) : -1, up = sy < 0;
        const pan = (u, v) => poly([W2(-X, u), W2(X, u), W2(X, v), W2(-X, v)]), t = J(c), k = w > 13; let s = longue(P, L, haut) + `<path d="${pan(-Y, 0)}" fill="${up ? clairJ(c, .16, J) : foncJ(c, .2, J)}"/><path d="${pan(0, Y)}" fill="${up ? foncJ(c, .2, J) : clairJ(c, .16, J)}"/>`;
        if (k) { let d = ''; for (let i = 1; i < 4; i++) for (const g of [-1, 1]) { const m = W2(-X, g * Y * i / 4), n = W2(X, g * Y * i / 4); d += `M${q(m[0])} ${q(m[1])}L${q(n[0])} ${q(n[1])}`; } s += `<path d="${d}" stroke="${foncJ(c, .34, J)}" stroke-width=".7" stroke-opacity=".5" fill="none"/>`; }
        const m = W2(-X, 0), n = W2(X, 0); s += `<path d="M${q(m[0])} ${q(m[1])}L${q(n[0])} ${q(n[1])}" stroke="${clairJ(c, .42, J)}" stroke-width="${q(Math.max(.8, w * .035))}" fill="none"/>`;
        if (cheminee && k) { const e = f() < .5 ? -1 : 1, z = w * .07, C = [[-z, -z], [z, -z], [z, z], [-z, z]].map(([u, v]) => W2(u + e * X * .56, v - Y * .3)); s += longue(C, L, haut * .4) + `<path d="${poly(C)}" fill="${J('#8d7f74')}"/>`; }
        if (halo && L?.nuit > .25) { const p = W2(X * (f() < .5 ? -1 : 1), (f() - .5) * h * .5); s += halo.au(p[0], p[1], w * .8, lueur, L.nuit * .85); }
        return s;
    }
    const clairJ = (c, t, J) => J(clair(c, t)), foncJ = (c, t, J) => J(fonce(c, t));
    function eglise(x, y, w, o = {}) { const {a = 0, L = null, J = id1, c = '#6d7681'} = o, r = a * RAD, u = (d, e) => [x + d * cos(r) - e * sin(r), y + d * sin(r) + e * cos(r)], t = u(-w * .62, 0), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const k = w * .17; return [t[0] + (i * cos(r) - j * sin(r)) * k, t[1] + (i * sin(r) + j * cos(r)) * k]; });
        return maison(...u(0, 0), w * .5, {...o, h: w * .9, c, haut: w * .3, cheminee: false}) + maison(...u(0, 0), w, {...o, h: w * .36, c, haut: w * .42, cheminee: false}) + longue(P, L, w * 1.05) + `<path d="${poly([P[0], P[1], t])}" fill="${clairJ(c, .3, J)}"/><path d="${poly([P[1], P[2], t])}" fill="${J(c)}"/><path d="${poly([P[2], P[3], t])}" fill="${foncJ(c, .28, J)}"/><path d="${poly([P[3], P[0], t])}" fill="${foncJ(c, .1, J)}"/>`; }
    function moulin(x, y, r, {a = 20, L = null, J = id1, c = '#d8cdb8'} = {}) { const ail = Array.from({length: 4}, (_, i) => { const t = (a + i * 90) * RAD; return poly(ruban([[x, y], [x + cos(t) * r * 1.9, y + sin(t) * r * 1.9]], r * .34)); }).join(''); return ombre(ail, L, r * 1.3) + ombre(rond(x, y, r), L, r * 1.1) + `<path d="${rond(x, y, r)}" fill="${J(c)}"/><path d="${rond(x - r * .15, y - r * .2, r * .6)}" fill="${J('#7b4a34')}"/><path d="${ail}" fill="${J('#f6efe0')}" stroke="${J('#7d6a4c')}" stroke-width=".8"/>`; }
    const puits = (x, y, r, {L = null, J = id1} = {}) => ombre(rond(x, y, r), L, r * .8) + `<path d="${rond(x, y, r)}" fill="${J('#b5ada0')}"/><path d="${rond(x, y, r * .62)}" fill="${J('#24485c')}"/>`;
    const meule = (x, y, r, {L = null, J = id1, c = '#dcb650'} = {}) => ombre(rond(x, y, r), L, r * 1.1) + `<path d="${rond(x, y, r)}" fill="${J(c)}"/><path d="${rond(x - r * .18, y - r * .2, r * .55)}" fill="${clairJ(c, .3, J)}"/>`;
    /* les bateaux : pointe vers la droite à 0° ; k = longueur */
    const COQUE = 'M-.5 -.17C-.3 -.23 .16 -.22 .5 0C.16 .22 -.3 .23 -.5 .17Z', PONT = 'M-.42 -.11C-.25 -.16 .12 -.15 .37 0C.12 .15 -.25 .16 -.42 .11Z';
    const num1 = (d, k) => d.replace(/-?\d*\.?\d+/g, m => q(Number(m) * k));
    const sillage = (k, n = 1) => `<path d="${num1('M-.46 -.1Q-.9 -.16 -1.5 -.42M-.46 .1Q-.9 .16 -1.5 .42M-.5 0H-1.25', k)}" stroke="#ffffff" stroke-opacity="${q2(.5 * n)}" stroke-width="${q(Math.max(.8, k * .03))}" fill="none" stroke-linecap="round"/>`;
    function barque(x, y, k, {a = 0, c = '#8a5a36', L = null, J = id1, sil = 0} = {}) { const d = num1(COQUE, k); return pose(x, y, a, 1, (sil ? sillage(k, sil) : '') + ombreT(d, L, k * .12, a) + `<path d="${d}" fill="${J(c)}"/><path d="${num1(PONT, k)}" fill="${clairJ(c, .3, J)}"/><path d="${num1('M-.2 -.14V.14M.08 -.13V.13', k)}" stroke="${foncJ(c, .25, J)}" stroke-width="${q(k * .05)}"/>`); }
    function voilier(x, y, k, {a = 0, c = '#7a4b2c', voile = '#fbf6ea', L = null, J = id1, sil = .8} = {}) { const d = num1(COQUE, k), v = num1('M.3 -.02Q.02 -.34 -.36 -.3Q-.1 -.12 .3 -.02ZM.06 .02Q-.16 .3 -.46 .2Q-.26 .06 .06 .02Z', k); return pose(x, y, a, 1, (sil ? sillage(k, sil) : '') + ombreT(d, L, k * .12, a) + `<path d="${d}" fill="${J(c)}"/><path d="${num1(PONT, k)}" fill="${J('#d8b98a')}"/>` + ombreT(v, L, k * .3, a, .8) + `<path d="${v}" fill="${J(voile)}" stroke="${foncJ(voile, .25, J)}" stroke-width="${q(Math.max(.5, k * .012))}"/>`); }
    function vapeur(x, y, k, {a = 0, c = '#26303e', L = null, J = id1, f = demi, fumee = 1, sil = 1} = {}) { const d = num1('M-.5 -.13C-.36 -.16 .3 -.16 .5 0C.3 .16 -.36 .16 -.5 .13Z', k); let s = (sil ? sillage(k, sil) : '') + ombreT(d, L, k * .12, a) + `<path d="${d}" fill="${J(c)}"/><path d="${num1('M-.42 -.09H.26L.34 0L.26 .09H-.42Z', k)}" fill="${J('#e9e2d3')}"/><path d="${num1('M-.2 -.05H.06V.05H-.2Z', k)}" fill="${J('#c0392b')}"/><path d="${rond(-k * .1, 0, k * .035)}${rond(k * .02, 0, k * .035)}" fill="${J('#1a1a1a')}"/>`; if (fumee) for (let i = 1; i < 5; i++) s += `<circle cx="${q(-k * (.08 + i * .17))}" cy="${q((f() - .5) * k * .12 - i * k * .03)}" r="${q(k * (.04 + i * .024))}" fill="#e8ebee" fill-opacity="${q2(.6 - i * .11)}"/>`; return pose(x, y, a, 1, s); }
    /** une personne vue d'en haut : épaules, tête, chapeau */
    function personne(x, y, k, {a = 0, c = '#3b6ea5', peau = '#e6b899', chapeau = '', L = null, J = id1, petit = false} = {}) { const z = petit ? k * .68 : k, d = num1('M-.3 -.62C.12 -.66 .3 -.4 .3 0C.3 .4 .12 .66 -.3 .62C-.42 .3 -.42 -.3 -.3 -.62Z', z), t = chapeau ? `<path d="${rond(z * .04, 0, z * .36)}" fill="${J(chapeau)}"/><path d="${rond(z * .02, 0, z * .2)}" fill="${clairJ(chapeau, .22, J)}"/>` : `<path d="${rond(z * .04, 0, z * .27)}" fill="${J('#4a3222')}"/><path d="${rond(z * .2, 0, z * .1)}" fill="${J(peau)}"/>`; return pose(x, y, a, 1, ombreT(d, L, z * .95, a) + `<path d="${d}" fill="${J(c)}"/>${t}`); }
    const bete = (corps, tete, w) => (x, y, k, {a = 0, c = '#f3efe6', c2 = '#3a322c', L = null, J = id1} = {}) => { const d = num1(corps, k); return pose(x, y, a, 1, ombreT(d, L, k * w, a) + `<path d="${d}" fill="${J(c)}"/><path d="${num1(tete, k)}" fill="${J(c2)}"/>`); };
    const mouton = bete('M-.42 0C-.46 -.2 -.3 -.3 -.16 -.27C-.02 -.34 .16 -.3 .24 -.2C.34 -.1 .34 .1 .24 .2C.16 .3 -.02 .34 -.16 .27C-.3 .3 -.46 .2 -.42 0Z', 'M.24 -.1C.4 -.13 .52 -.06 .52 0C.52 .06 .4 .13 .24 .1Z', .3);
    const vache = bete('M-.46 -.12C-.3 -.22 .1 -.22 .26 -.13V.13C.1 .22 -.3 .22 -.46 .12Z', 'M.26 -.09L.5 -.05V.05L.26 .09ZM-.2 -.16C-.05 -.18 .02 -.1 -.06 -.02C-.16 .04 -.28 -.02 -.2 -.16ZM-.02 .04C.1 .02 .14 .12 .06 .17H-.04Z', .3);
    const chien = bete('M-.34 -.1C-.2 -.15 .06 -.15 .2 -.09V.09C.06 .15 -.2 .15 -.34 .1ZM-.34 -.03L-.56 -.1L-.34 .03Z', 'M.2 -.1L.4 -.05V.05L.2 .1Z', .22);
    const cheval = bete('M-.44 -.12C-.26 -.19 .08 -.18 .22 -.1L.44 -.05V.05L.22 .1C.08 .18 -.26 .19 -.44 .12Z', 'M.06 -.03H.42V.03H.06ZM-.44 -.04L-.62 -.07V.07L-.44 .04Z', .34);
    function voiture(x, y, k, {a = 0, c = '#c0392b', L = null, J = id1, phares = null} = {}) { const d = num1('M-.46 -.2Q-.5 0 -.46 .2H.4Q.5 .12 .5 0Q.5 -.12 .4 -.2Z', k); const p = (u, v) => { const r = a * RAD; return [x + (u * cos(r) - v * sin(r)) * k, y + (u * sin(r) + v * cos(r)) * k]; }; return pose(x, y, a, 1, ombreT(d, L, k * .16, a) + `<path d="${d}" fill="${J(c)}"/><path d="${num1('M-.3 -.15H-.12V.15H-.3ZM.1 -.16L.22 -.13V.13L.1 .16Z', k)}" fill="${J('#1f2a36')}"/><path d="${num1('M-.1 -.15H.08V.15H-.1Z', k)}" fill="${clairJ(c, .25, J)}"/>`) + (phares && L?.nuit > .25 ? phares.au(...p(.95, 0), k * .75, '#fff1c4', L.nuit * .8) + phares.au(...p(-.5, 0), k * .3, '#ff5a46', L.nuit * .8) : ''); }
    const tracteur = (x, y, k, {a = 0, c = '#c4412b', L = null, J = id1} = {}) => { const d = num1('M-.4 -.3H-.06V-.16H.4V.16H-.06V.3H-.4Z', k); return pose(x, y, a, 1, ombreT(d, L, k * .3, a) + `<path d="${num1('M-.44 -.36H-.04V-.24H-.44ZM-.44 .24H-.04V.36H-.44ZM.16 -.24H.38V-.16H.16ZM.16 .16H.38V.24H.16Z', k)}" fill="${J('#22252a')}"/><path d="${num1('M-.3 -.2H-.02V-.13H.42V.13H-.02V.2H-.3Z', k)}" fill="${J(c)}"/><path d="${num1('M-.26 -.14H-.02V.14H-.26Z', k)}" fill="${J('#dfe7ea')}"/>`); };
    const reverbere = (x, y, r, {L = null, halo = null, c = '#ffd08a', J = id1} = {}) => ombre(rond(x, y, r * .3), L, r * 2) + `<path d="${rond(x, y, r * .3)}" fill="${J('#4b4f57')}"/>` + (halo && L?.nuit > .15 ? halo.au(x, y, r * 4.2, c, L.nuit * .8) + `<path d="${rond(x, y, r * .26)}" fill="#fff6dc"/>` : '');

    /* ═════════ L'eau et les chemins ═════════ */
    /** les deux couleurs de l'eau choisies : [bord, large] */
    const eaux = spec => { const v = V.read(spec), e = V.EAUX[v.eau] || V.EAUX.atlantique; return v.ec ? [v.ec, fonce(v.ec, .5)] : [e[1], e[2]]; };
    const sols = spec => { const v = V.read(spec), e = V.SOLS[v.sol] || V.SOLS.prairie; return v.wc ? [v.wc, fonce(v.wc, .18)] : [e[1], e[2]]; };
    /** de petites vagues : traits courts et clairs, semés là où garde(x, y) dit vrai */
    function vagues(W, H, f, {garde = null, n = 160, c = '#ffffff', op = .34, k = 9, a = 0} = {}) { let d = ''; semis(W, H, Math.max(8, Math.sqrt(W * H / n) * .8), f, garde, n).forEach(([x, y]) => { const s = k * (.6 + f() * .8); d += `M${q(x - s / 2)} ${q(y)}q${q(s / 4)} ${q(-s * .22)} ${q(s / 2)} 0t${q(s / 2)} 0`; }); return d ? `<path d="${d}" stroke="${c}" stroke-opacity="${op}" stroke-width="1.2" fill="none" stroke-linecap="round"${a ? ` transform="rotate(${a} ${q(W / 2)} ${q(H / 2)})"` : ''}/>` : ''; }
    /** un chemin de terre ou une route : bord, chaussée, ornières ou bande blanche */
    function chemin(P, w = 8, {c = '#dcc9a0', J = id1, route = false, ferme = false, l = true} = {}) { const d = l ? lisse(P, ferme) : poly(P, ferme), t = (s, cc, o = 1, x = '') => `<path d="${d}" fill="none" stroke="${J(cc)}" stroke-width="${q(s)}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` stroke-opacity="${o}"` : ''}${x}/>`; return route ? t(w + 3, '#c9c5ba') + t(w, c === '#dcc9a0' ? '#5a5f68' : c) + (w > 7 ? t(Math.max(.8, w * .06), '#f4efe0', .85, ` stroke-dasharray="${q(w * .8)} ${q(w * .7)}"`) : '') : t(w + 2.2, fonce(c, .22), .5) + t(w, c) + (w > 6 ? t(w * .34, clair(c, .3), .6) : ''); }

    /* ═════════ Les textes ═════════ */
    const largeur = (s, z) => ext.diagramRender?.textW?.(s, z) ?? String(s).length * z * .55;
    const tient = (s, w, z, min = 6) => { const l = largeur(s, z); return l <= w ? z : Math.max(min, z * w / l); };
    /** un mot posé sur le paysage : son contour le détache de tout (halo '' : sans contour) */
    function mot(x, y, s, {s: z = 13, c = '#ffffff', halo = '#0c141f', a = 'middle', w = 700, r = 0, op = .82, font = '', it = false} = {}) { return `<text x="${q(x)}" y="${q(y)}" font-size="${q(z)}" text-anchor="${a}" dominant-baseline="middle" font-weight="${w}" fill="${esc(c)}"${font ? ` font-family="${esc(font)}"` : ''}${it ? ' font-style="italic"' : ''}${r ? ` transform="rotate(${q(r)} ${q(x)} ${q(y)})"` : ''}${halo ? ` stroke="${esc(halo)}" stroke-width="${q(z / 4.4)}" stroke-opacity="${op}" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc(s)}</text>`; }
    /** un texte en rond : chaque lettre à sa place, à l'endroit en haut comme en bas ; angle du milieu en degrés (0 = à droite, -90 = en haut) */
    function arc(s, x, y, R, angle, o = {}) { const z = o.s || 13, L = [...String(s)], W = L.map(ch => largeur(ch, z) + z * (o.jeu ?? .06)), tot = W.reduce((a, b) => a + b, 0), bas = sin(angle * RAD) > .15, sens = bas ? -1 : 1; let t = angle * RAD - sens * tot / 2 / R, sous = '', sur = '';
        L.forEach((ch, i) => { const d = W[i] / 2 / R; t += sens * d; if (ch !== ' ') { const at = {...o, s: z, a: 'middle', r: t / RAD + sens * 90}, X = x + cos(t) * R, Y = y + sin(t) * R; if (o.halo !== '') sous += mot(X, Y, ch, at); sur += mot(X, Y, ch, {...at, halo: ''}); } t += sens * d; }); return sous + sur; } // les contours d'abord : une lettre ne mord pas sur sa voisine

    /* ═════════ La prise de vue ═════════
     * Le paysage est dessiné dans son repère (l × h, son milieu au milieu de l'image) ; scene(svg) le tourne, l'incline et le zoome ;
     * p(x, y) dit où un point du paysage tombe dans l'image : les textes y sont posés à l'endroit, toujours droits. */
    function cam(spec, W, H, {l = W, h = H, sans = []} = {}) {
        const v = V.read(spec), no = new Set(sans), z = no.has('z') ? 1 : v.z, r = no.has('r') ? 0 : v.r * RAD, i = no.has('i') ? 1 : cos(v.i * RAD), k = z * Math.min(W / l, H / h), ox = l / 2 + v.cx * l / 2, oy = h / 2 + v.cy * h / 2;
        const a = k * cos(r), b = k * sin(r) * i, c = -k * sin(r), d = k * cos(r) * i, e = W / 2 - (a * ox + c * oy), f = H / 2 - (b * ox + d * oy), det = a * d - b * c, neutre = !v.r && !v.i && z === 1 && !v.cx && !v.cy && Math.abs(k - 1) < 1e-6;
        const p = (x, y) => [a * x + c * y + e, b * x + d * y + f], inv = (X, Y) => [(d * (X - e) - c * (Y - f)) / det, (-b * (X - e) + a * (Y - f)) / det], m = v2 => Math.round(v2 * 1e4) / 1e4;
        return {k, p, inv, neutre, scene: s => (neutre ? s : `<g transform="matrix(${m(a)} ${m(b)} ${m(c)} ${m(d)} ${q(e)} ${q(f)})">${s}</g>`), vue: boite([[0, 0], [W, 0], [W, H], [0, H]].map(P => inv(...P)))};
    }
    /** ce qui dépasse de l'image n'est pas montré */
    const cadre = (spec, W, H, s) => { const id = (ext.diagramTard?.idOf?.(spec, 'cad')) || 'vhcad'; return `<defs><clipPath id="${id}"><rect width="${q(W)}" height="${q(H)}"/></clipPath></defs><g clip-path="url(#${id})">${s}</g>`; };
    /** le sol : sa couleur, de grandes taches un peu plus sombres, puis le grain */
    function sol(spec, W, H, {J = id1, f = rnd(spec, 'sol'), taches = 14, c = null} = {}) { const [a, b] = c || sols(spec); let d = ''; for (let i = 0; i < taches; i++) d += lisse(tache(f() * W, f() * H, (.05 + f() * .13) * Math.max(W, H), f, .5, 11)); return `<rect x="-2" y="-2" width="${q(W + 4)}" height="${q(H + 4)}" fill="${J(a)}"/>${d ? `<path d="${d}" fill="${J(b)}" fill-opacity=".2"/>` : ''}`; }

    V.dessin = {hash, suite, rnd, bruit, onde, rgb, hex, mix, clair, fonce, jour, feuillage, FEUILLES, poly, lisse, tache, suivre, bezier, ruban, boite, aire, centre, dedans, rogne, hachures, semis, serre, champ, courbes, allege, enveloppe,
        ombre, longue, halos, brume, soleil, grain, rond, pose, ombreT, arbre, sapin, buisson, haie, rocher, fleur, maison, eglise, moulin, puits, meule, barque, voilier, vapeur, personne, mouton, vache, chien, cheval, voiture, tracteur, reverbere, sillage,
        eaux, sols, vagues, chemin, largeur, tient, mot, arc, cam, cadre, sol, q, q2, esc, clamp, lerp, RAD, TAU};
})();
