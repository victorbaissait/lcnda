/* LCNDA — 🎲 Jeux traditionnels, 6e lot : les énigmes de famille (les moteurs et les dessins ; les réglages et les règles sont dans app-jeu-trad6.js).
 * Chargé à la première partie (groupe « jeux-trad6 » de app-a-la-demande.js). Sans écran : essayé dans Node (tests/test-jeux-trad6.js).
 * Ce que chaque moteur donne : voir le haut de app-jeu-trad.js. window.LCNDA_JEUX_TRAD6 = {champ, village, colporteur} ; l'acte déchiré, l'échelle de mots et
 * ses dictionnaires sont dans app-jeu-trad6-moteur-b.js (groupe « jeux-trad6b »), qui complète le même objet.
 * Pour chaque jeu, la règle d'abord ; le dessin (« LE DESSIN, à part ») est à la fin de son bloc : il se change sans toucher à la règle.
 * Des jeux « seul » (l'acte, l'énigme et l'échelle aussi « à deux ») : pas d'ordinateur. L'aide 💡 et l'abandon 🏳 sont des coups comme les autres :
 * ↶, « Revoir la partie » et « Reprendre d'ici » marchent sans rien de plus.
 */
(function (root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports;
    const API = root.LCNDA_JEUX_TRAD6 = root.LCNDA_JEUX_TRAD6 || {};
    const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), copy = v => JSON.parse(JSON.stringify(v));
    const shuf = (l, R) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    /** une suite de nombres au hasard, sa graine tirée une fois avec X.rand et gardée dans l'état */
    const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    /** les aides 💡 qu'il reste (réglage « Les conseils 💡 ») */
    const left = (s, c) => (Number(c.hints) >= 99 ? Infinity : Math.max(0, Number(c.hints ?? 3) - (s.used || 0)));
    /** le bouton d'aide : sans nombre si l'aide est libre */
    const helpBtn = (s, c, free, some) => { const n = left(s, c); return n > 0 ? [{id: 'help', k: 'btn', label: n === Infinity ? free : [some, {n}]}] : []; };
    const trim = s => String(s || '').trim();
    /** la taille à laquelle ce texte tient dans m (jamais plus que s) : pour ne couper aucun nom */
    const fit = (g, D, t, s, m, w = 800) => { g.save(); g.font = `${w} ${s}px ${D.F}`; const q = g.measureText(String(t)).width; g.restore(); return q > m ? s * m / q * .985 : s; };
    /** ✓ ou ✗ dans un petit carré, vert ou rouge : juste, faux */
    const badge = (D, g, x, y, r, ok) => { const C = D.C, f = ok ? C.ok : C.bad, k = r * .5; D.box(g, x - r, y - r, 2 * r, 2 * r, {fill: f, lw: Math.max(2, r * .16)}); if (ok) D.line(g, [[x - k, y + k * .1], [x - k * .25, y + k * .85], [x + k * 1.05, y - k * .85]], {color: D.ink(f), w: r * .28}); else D.cross(g, x, y, k * .85, {color: D.ink(f), w: r * .28}); };
    /** le point (x, y) est-il dans ce contour [[x, y], …] ? */
    const inside = (p, x, y) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) on = !on; } return on; };

    /* ═════════ 🌾 Le partage du champ : douze carrés d'un seul tenant pour chacun, avec ce qu'il lui faut ═════════ */
    {
        const PART = 12, INV = 'Antoine>Jeanne>Pierre>Catherine>Léonard>Marguerite'.split('>'), NEED = {mpa: 'mpa', mp: 'mp', m: 'm', mpar: 'mpar'};
        const near = (W, H, mask) => Array.from({length: W * H}, (_, i) => { if (!mask[i]) return []; const x = i % W, y = (i / W) | 0, o = []; if (x) o.push(i - 1); if (x < W - 1) o.push(i + 1); if (y) o.push(i - W); if (y < H - 1) o.push(i + W); return o.filter(j => mask[j]); });
        const NB = new Map(); // forme → voisins de chaque carré (gardé : le même champ sert à chaque coup)
        const nb = s => { const k = `${s.W}.${s.mask.join('')}`; let v = NB.get(k); if (!v) { if (NB.size > 30) NB.clear(); NB.set(k, v = near(s.W, s.H, s.mask)); } return v; };
        /** la forme du champ : 12 carrés par héritier, dans un rectangle, un L, ou sous une rivière qui serpente */
        const field = (shape, k, R) => {
            const W = 2 * k; let H = 6, top = Array(W).fill(0);
            if (shape === 'l') { H = 8; top = top.map((_, x) => (x < k ? 0 : 4)); }
            else if (shape === 'eau') { H = 7; let d = shuf(Array.from({length: k}, (_, i) => (i < Math.floor(k / 2) ? 0 : i < Math.floor(k / 2) * 2 ? 2 : 1)), R); top = top.map((_, x) => d[x >> 1]); }
            return {W, H, mask: Array.from({length: W * H}, (_, i) => (((i / W) | 0) >= top[i % W] ? 1 : 0))};
        };
        /** un partage juste tiré au sort : des parts en bandes, puis des milliers d'échanges qui gardent chaque part d'un seul tenant */
        const deal = (f, k, need, R) => {
            const {W, H, mask} = f, N = near(W, H, mask), n = W * H, A = Array(n).fill(-1);
            for (const up of [1, 0]) { const L = []; for (let x = 0; x < W; x++) { const col = []; for (let y = 0; y < H; y++) if (mask[y * W + x]) col.push(y * W + x); L.push(...((x + up) % 2 ? col.reverse() : col)); } if (L.every((a, i) => !i || N[a].includes(L[i - 1]))) { L.forEach((a, i) => { A[a] = Math.floor(i / PART); }); break; } }
            const whole = v => { let a = -1, c = 0; for (let i = 0; i < n; i++) if (A[i] === v) { c++; a = i; } const seen = new Set([a]), q = [a]; while (q.length) for (const j of N[q.pop()]) if (A[j] === v && !seen.has(j)) { seen.add(j); q.push(j); } return seen.size === c; };
            for (let t = 0; t < 2600; t++) {
                const a = Math.floor(R() * n), J = N[a].filter(j => A[j] !== A[a]); if (!J.length) continue; const va = A[a], vb = A[J[Math.floor(R() * J.length)]], C = [];
                for (let i = 0; i < n; i++) if (A[i] === vb && i !== a && N[i].some(j => A[j] === va && j !== a)) C.push(i);
                if (!C.length) continue; const b = C[Math.floor(R() * C.length)]; A[a] = vb; A[b] = va; if (!whole(va) || !whole(vb)) { A[a] = va; A[b] = vb; }
            }
            const it = Array(n).fill(''); for (let v = 0; v < k; v++) { const L = shuf(A.map((z, i) => (z === v ? i : -1)).filter(i => i >= 0), R); [...need].forEach((t, j) => { it[L[j]] = t; }); }
            return {sol: A, it};
        };
        const cells = (s, v, own = s.own) => { const o = []; for (let i = 0; i < own.length; i++) if (own[i] === v) o.push(i); return o; };
        /** la part de v est-elle juste ? douze carrés d'un seul tenant, chaque chose une fois */
        const right = (s, v, own = s.own) => {
            const L = cells(s, v, own); if (L.length !== PART) return false; const N = nb(s), seen = new Set([L[0]]), q = [L[0]]; while (q.length) for (const j of N[q.pop()]) if (own[j] === v && !seen.has(j)) { seen.add(j); q.push(j); }
            return seen.size === PART && [...s.need].every(t => L.filter(i => s.it[i] === t).length === 1);
        };
        const home = (s, v) => s.it.findIndex((t, i) => t === 'm' && s.sol[i] === v);
        /** ce qui n'est plus relié à la maison redevient libre */
        const prune = (s, v) => { const h = home(s, v), N = nb(s), seen = new Set([h]), q = [h]; while (q.length) for (const j of N[q.pop()]) if (s.own[j] === v && !seen.has(j)) { seen.add(j); q.push(j); } s.own = s.own.map((o, i) => (o === v && !seen.has(i) ? -1 : o)); };
        const fresh = s => s.it.map((t, i) => (t === 'm' ? s.sol[i] : -1));
        /** du bord de la part de v jusqu'au carré i, par des carrés libres (le dernier peut être à un autre) */
        const way = (s, v, i) => {
            if (!s.mask[i] || s.own[i] === v || s.it[i] === 'm') return null; const N = nb(s), from = new Map([[i, -1]]), q = [i];
            for (let h = 0; h < q.length; h++) for (const j of N[q[h]]) { if (from.has(j)) continue; if (s.own[j] === v) { const o = []; let x = q[h]; while (x >= 0) { o.push(x); x = from.get(x); } return o; } if (s.own[j] < 0 && s.it[j] !== 'm') { from.set(j, q[h]); q.push(j); } }
            return null;
        };
        const done = s => s.names.reduce((n, _, v) => n + (right(s, v) ? 1 : 0), 0), spot = (s, i) => `${String.fromCharCode(65 + (i % s.W))}${((i / s.W) | 0) + 1}`;
        /** ce dont dépend la fratrie trouvée dans l'arbre : si ces réglages ont changé, elle n'est plus la bonne */
        const famSig = c => JSON.stringify([c.kin, c.who?.id || 0, c.heirs, c.place]);
        /** la place du champ sur la feuille : le côté d'un carré, le coin du champ, la largeur et la hauteur de la feuille (une petite feuille pour un petit champ) */
        const plan = (W, H, eau) => { const S = Math.min(900 / W, (eau ? 596 : 640) / H, 106), w = Math.max(640, W * S + 100), Y0 = eau ? 88 : 34; return {S, w, X0: (w - W * S) / 2, Y0, h: Y0 + H * S + 36}; }, geo = s => plan(s.W, s.H, s.shape === 'eau');
        const family = c => (c.fam && c.fam.sig === famSig(c) && c.fam.names?.length > 1 ? c.fam : null), count = c => (family(c) ? Math.min(6, family(c).names.length) : clamp(Math.round(Number(c.heirs) || 4), 2, 6));
        /** le nom du champ, écrit dessous : seulement si on le demande et s'il en a un */
        const signed = c => !!c.panc && (c.kin === 'arbre' || !!trim(c.place));
        const act = (s, sel) => (sel == null ? s.cur : Number(sel));
        /** un carré touché, ou atteint en glissant : le chemin offert à la part choisie */
        const reach = (s, c, v, i) => { const L = way(s, v, i), room = PART - cells(s, v).length; if (!L) return {say: ['Ce carré n’est pas relié à la part de {name}.', {name: s.names[v]}]}; if (room <= 0) return {say: ['La part de {name} a déjà ses douze carrés.', {name: s.names[v]}]}; return {move: {v, cells: L.slice(0, room)}}; };


        API.champ = {
            size(c) { const z = plan(2 * count(c), {l: 8, eau: 7}[c.shape] || 6, c.shape === 'eau'); return [Math.round(z.w), Math.round(z.h + (signed(c) ? 76 : 0))]; }, famSig,
            create(c, X) {
                const fam = family(c), k = count(c);
                const mine = c.kin === 'mes' ? String(c.list || '').split(/[,;\n]+/).map(trim).filter(Boolean) : [], names = Array.from({length: k}, (_, i) => String(fam ? fam.names[i] : mine[i] || INV.filter(x => !mine.includes(x))[i - mine.length] || INV[i]).slice(0, 40));
                const need = NEED[c.need] || 'mpa', f = field(c.shape, k, X.rand), {sol, it} = deal(f, k, need, X.rand), s = {W: f.W, H: f.H, shape: ['l', 'eau'].includes(c.shape) ? c.shape : 'r', mask: f.mask, sol, it, own: [], need, names, father: fam?.father || '', place: trim(c.place) || fam?.place || '', cur: -1, turn: 0, over: false, n: 0, used: 0, quit: 0};
                s.own = fresh(s); return s;
            },
            legal(s, c) {
                if (s.over) return []; const N = nb(s), out = [], bad = s.names.map((_, v) => v).filter(v => !right(s, v));
                for (const v of bad) { const L = cells(s, v); if (L.length < PART) for (const i of new Set(L.flatMap(x => N[x]))) if (s.own[i] < 0) out.push({v, cells: [i]}); }
                if (!out.length) for (const v of bad) for (const i of cells(s, v)) if (s.it[i] !== 'm') out.push({x: i}); if (left(s, c) > 0) out.push({h: 1}); return out.length ? out : [{c: 1}];
            },
            play(s, m, c) {
                const was = s.own.slice(); if (!m.h && !m.f) s.n++;
                if (m.cells) { for (const i of m.cells) { if (!s.mask[i] || s.own[i] === m.v || s.it[i] === 'm' || cells(s, m.v).length >= PART || !nb(s)[i].some(j => s.own[j] === m.v)) continue; const u = s.own[i]; s.own[i] = m.v; if (u >= 0) prune(s, u); } s.cur = m.v; }
                else if (m.x != null) { const v = s.own[m.x]; if (v >= 0 && s.it[m.x] !== 'm') { s.own[m.x] = -1; prune(s, v); s.cur = v; } }
                else if (m.c) { s.own = fresh(s); s.cur = -1; }
                else if (m.h) { const v = s.names.map((_, j) => j).find(j => !right(s, j)); s.used++; if (v != null) { s.own = s.own.map((o, i) => (s.sol[i] === v ? v : o === v ? -1 : o)); s.names.forEach((_, u) => u !== v && prune(s, u)); s.cur = v; } }
                else if (m.f) { s.own = s.sol.slice(); s.quit = 1; s.cur = -1; }
                s.over = !!m.f || done(s) === s.names.length; const good = m.cells && right(s, m.v);
                return {anim: c.grow && !m.d && s.own.some((o, i) => o !== was[i]) ? {ms: m.f ? 1100 : 420} : null, snd: s.over && !m.f ? 'gagne' : good ? 'choc' : 'pose', say: good && !s.over ? ['La part de {name} est juste !', {name: s.names[m.v]}] : null};
            },
            result: s => ({win: s.quit ? [] : [0], draw: false, pts: [s.quit ? 0 : s.names.length], text: s.quit ? 'Voilà un partage juste. À toi d’en trouver un dans un autre champ !' : 'Partage réussi : chacun a ses douze carrés d’un seul tenant, avec tout ce qu’il lui faut.'}),
            score: s => `${done(s)}/${s.names.length}`,
            best: s => (s.quit || s.used ? null : {v: s.names.length, label: ['Un champ partagé entre {n} héritiers, sans aide', {n: s.names.length}]}),
            status(s) { const n = done(s), k = s.names.length; return n === 0 ? ['Aucune part juste pour l’instant, sur {k}.', {k}] : n === 1 ? ['Une part juste sur {k}.', {k}] : ['{n} parts justes sur {k}.', {n, k}]; },
            tell: (s, m) => (m.cells ? (m.cells.length === 1 ? ['{name} reçoit un carré', {name: s.names[m.v]}] : ['{name} reçoit {n} carrés', {name: s.names[m.v], n: m.cells.length}]) : m.x != null ? ['le carré {a} redevient libre', {a: spot(s, m.x)}] : m.c ? 'tout est effacé' : m.h ? '💡 une part juste' : 'la solution est montrée'),
            points(s, c, sel) {
                const {S, X0, Y0} = geo(s), a = act(s, sel), out = [];
                for (let i = 0; i < s.own.length; i++) { if (!s.mask[i]) continue; const v = s.own[i], t = s.it[i], w = {a: spot(s, i), name: v >= 0 ? s.names[v] : ''}; out.push({id: `c${i}`, x: X0 + (i % s.W + .5) * S, y: Y0 + (((i / s.W) | 0) + .5) * S, w: S, h: S, k: t === 'm' && v === a ? 'sel' : 'pick',
                    label: t === 'm' ? ['Maison de {name}, carré {a}', w] : v < 0 ? (t ? ({p: ['Carré {a}, libre, avec un puits', w], a: ['Carré {a}, libre, avec un arbre', w], r: ['Carré {a}, libre, avec une ruche', w]})[t] : ['Carré {a}, libre', w]) : t ? ({p: ['Carré {a}, part de {name}, avec un puits', w], a: ['Carré {a}, part de {name}, avec un arbre', w], r: ['Carré {a}, part de {name}, avec une ruche', w]})[t] : ['Carré {a}, part de {name}', w]}); }
                if (s.own.some((o, i) => o >= 0 && s.it[i] !== 'm')) out.push({id: 'clear', k: 'btn', label: 'Effacer'});
                out.push(...helpBtn(s, c, '💡 Une part juste', '💡 Une part juste (encore {n})'), {id: 'quit', k: 'btn', label: '🏳 Voir la solution'}); return out;
            },
            tap(s, c, id, sel) {
                if (id === 'clear') return {move: {c: 1}}; if (id === 'help') return {move: {h: 1}}; if (id === 'quit') return {move: {f: 1}};
                const i = Number(String(id).slice(1)), a = act(s, sel), v = s.own[i]; if (!s.mask[i]) return {};
                if (v >= 0 && v !== a) return {sel: v, say: ['Part de {name} : touche un carré libre, ou tire le doigt.', {name: s.names[v]}]}; if (v >= 0) return s.it[i] === 'm' ? {sel: -1} : {move: {x: i}};
                if (a >= 0) return reach(s, c, a, i); const L = [...new Set(nb(s)[i].map(j => s.own[j]).filter(u => u >= 0 && cells(s, u).length < PART))]; return L.length === 1 ? {move: {v: L[0], cells: [i]}} : {sel, say: 'Touche d’abord une maison : c’est sa part que tu agrandis.'};
            },
            /** glisser d'une maison jusqu'à un carré : le chemin le plus court (le doigt suivi carré par carré : voir la fiche) */
            dropAt(s, c, sel, {x, y}) { const {S, X0, Y0} = geo(s), a = act(s, sel), u = Math.floor((x - X0) / S), w = Math.floor((y - Y0) / S); return a < 0 || u < 0 || w < 0 || u >= s.W || w >= s.H ? null : reach(s, c, a, w * s.W + u).move || null; },
            /** pour la fiche : le carré sous un point, une part choisie par le doigt, l'état pendant qu'on peint */
            at(s, x, y) { const {S, X0, Y0} = geo(s), u = Math.floor((x - X0) / S), w = Math.floor((y - Y0) / S); return u < 0 || w < 0 || u >= s.W || w >= s.H || !s.mask[w * s.W + u] ? -1 : w * s.W + u; },
            paintTo(s, v, L) { const z = copy(s); API.champ.play(z, {v, cells: L}, {}); return z; },
            /** le trait du doigt, réduit aux carrés que la part gagne vraiment */
            brush(s, v, L) { const z = API.champ.paintTo(s, v, L); return [...new Set(L)].filter(i => z.own[i] === v && s.own[i] !== v); },
            right, field, deal, cells, way, home,
        };
        /* ═════ LE DESSIN, à part : la règle au-dessus n’en a pas besoin (seuls « points » et le doigt partagent avec lui la place des choses).
         * Un quadrillage net ; chaque part a la couleur (ou le motif) de son héritier ; maison, puits, arbre et ruche sont vus de face, faits de quelques formes. ═════ */
        /** les six motifs des héritiers [sorte, pas, trait] ; « uni » est un gris clair */
        const MOTIF = [['hachures', 16, 3], ['points', 17, 3.6], ['uni'], ['lignes', 13, 3], ['croise', 19, 2.6], ['ondes', 13, 3]];
        /** la maison (m), le puits (p), l'arbre (a), la ruche (r) : blanc et noir, cernés ; u : leur demi-taille */
        const thing = (D, g, t, x, y, u) => {
            const C = D.C, lw = Math.max(2.2, u * .11), W = C.white, B = C.black, l = f => (f === W ? B : C.line), R = (a, b, w, h, fill) => D.box(g, x + a * u, y + b * u, w * u, h * u, {fill, lw, line: l(fill)}), F = (fill, ...p) => D.outline(g, q => { p.forEach(([a, b], i) => q[i ? 'lineTo' : 'moveTo'](x + a * u, y + b * u)); q.closePath(); }, {fill, lw, line: l(fill)}), O = (a, b, r, fill, w = lw) => D.outline(g, q => q.arc(x + a * u, y + b * u, r * u, 0, 7), {fill, lw: w, line: l(fill)});
            if (t === 'm') { R(-.72, -.12, 1.44, 1.02, W); F(B, [-1.02, -.08], [0, -.98], [1.02, -.08]); R(-.2, .32, .4, .58, B); }
            else if (t === 'p') { R(-.62, -.42, .16, .8, B); R(.46, -.42, .16, .8, B); D.line(g, [[x, y - .4 * u], [x, y]], {w: lw * .8, color: C.line}); R(-.2, -.12, .4, .34, B); R(-.8, .3, 1.6, .6, W); D.line(g, [[x - .8 * u, y + .6 * u], [x + .8 * u, y + .6 * u]], {w: lw * .7, color: B}); F(W, [-.94, -.38], [0, -.98], [.94, -.38]); }
            else if (t === 'a') { R(-.15, .2, .3, .7, W); O(0, -.3, .68, B); for (const [a, b] of [[-.26, -.5], [.3, -.36], [-.06, -.02]]) O(a, b, .12, W, 0); }
            else { R(-.42, -.94, .84, .42, W); R(-.7, -.52, 1.4, .46, W); R(-.86, -.06, 1.72, .46, W); R(-.86, .4, 1.72, .5, W); R(-.2, .52, .4, .38, B); }
        };
        /** les côtés où deux parts se touchent, et le tour du champ (cote −9) */
        const edges = (s, own) => { const E = [], at = (x, y) => (x < 0 || y < 0 || x >= s.W || y >= s.H || !s.mask[y * s.W + x] ? -9 : own[y * s.W + x]); for (let y = 0; y <= s.H; y++) for (let x = 0; x <= s.W; x++) { if (y < s.H && at(x - 1, y) !== at(x, y)) E.push([x, y, x, y + 1, at(x - 1, y), at(x, y)]); if (x < s.W && at(x, y - 1) !== at(x, y)) E.push([x, y, x + 1, y, at(x, y - 1), at(x, y)]); } return E; };
        /** ce qui ne change pas d'un coup à l'autre : le tour, son ombre, l'eau, les carrés libres */
        const ground = (g, s, c, v) => {
            const {D} = v, C = D.C, {S, X0, Y0} = geo(s), field = q => s.mask.forEach((o, i) => { if (o) q.rect(X0 + (i % s.W) * S, Y0 + ((i / s.W) | 0) * S, S, S); }), up = 54, box = [X0, Y0 - up, s.W * S, s.H * S + up], top = x => { let y = 0; while (!s.mask[y * s.W + x]) y++; return y; };
            const water = q => { for (let x = 0; x < s.W; x++) q.rect(X0 + x * S, Y0 - up, S, up + top(x) * S); }, all = q => { field(q); if (s.shape === 'eau') water(q); };
            D.outline(g, all, {union: true, lw: 6, shadow: 14}); if (c.fill && c.fill !== 'uni') D.motif(g, () => { g.beginPath(); field(g); }, c.fill, box, {color: C.mid, step: S / 6});
            if (s.shape !== 'eau') return; g.save(); g.beginPath(); all(g); g.clip(); g.beginPath(); D.outline(g, water, {union: true, lw: 5, fill: C.pale, motif: 'lignes', mc: C.blue, mw: 3, step: 18, box}); g.restore();
        };
        API.champ.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, {S, X0, Y0} = geo(s), n = s.names.length, pr = v.print, mot = c.look === 'm', mv = v.m && v.prev && v.t < 1, a = pr || s.over ? -1 : act(s, v.sel), P = i => [X0 + (i % s.W) * S, Y0 + ((i / s.W) | 0) * S], ok = s.names.map((_, j) => right(s, j));
            const paint = (j, L, cut) => { if (!L.length) return; const path = () => { g.beginPath(); for (const i of L) { const [x, y] = P(i); if (cut) g.rect(x + S * cut[0], y + S * cut[1], S * cut[2], S * cut[3]); else g.rect(x, y, S, S); } }; if (mot) { const [sort, step, lw] = MOTIF[j]; D.motif(g, path, sort, [X0, Y0, s.W * S, s.H * S], {bg: sort === 'uni' ? C.mid : C.paper, color: C.ink, step, lw, cx: X0 - S, cy: Y0 - S}); } else { path(); g.fillStyle = D.PLAYERS[j]; g.fill(); } };
            v.cache(`champ.${s.shape}.${s.W}.${s.mask.join('')}`, h => ground(h, s, c, v));
            // un coup : les carrés gagnés se remplissent l'un après l'autre, depuis la part
            let own = s.own; const half = [];
            if (mv) { own = v.prev.own.slice(); const ch = s.own.map((o, i) => (o !== own[i] ? i : -1)).filter(i => i >= 0), L = [...(v.m.cells || []).filter(i => ch.includes(i)), ...ch.filter(i => !(v.m.cells || []).includes(i))], step = L.length > 1 ? .6 / (L.length - 1) : 0, len = L.length > 1 ? .4 : 1; L.forEach((i, q) => { const k = clamp((v.t - q * step) / len, 0, 1); if (k >= 1 || (s.own[i] < 0 && k > .5)) own[i] = s.own[i]; else if (k > 0 && s.own[i] >= 0) half.push([i, D.ease(k)]); }); }
            for (let j = 0; j < n; j++) paint(j, cells(s, j, own));
            for (const [i, k] of half) { const j = s.own[i], near = d => own[i + d] === j, w = i % s.W; paint(j, [i], w && near(-1) ? [0, 0, k, 1] : w < s.W - 1 && near(1) ? [1 - k, 0, k, 1] : near(s.W) ? [0, 1 - k, 1, k] : [0, 0, 1, k]); }
            // le quadrillage
            g.save(); g.strokeStyle = C.line; g.lineWidth = 2 * C.k; g.beginPath(); s.mask.forEach((o, i) => { if (!o) return; const [x, y] = P(i); if (i % s.W < s.W - 1 && s.mask[i + 1]) { g.moveTo(x + S, y); g.lineTo(x + S, y + S); } if (s.mask[i + s.W]) { g.moveTo(x, y + S); g.lineTo(x + S, y + S); } }); g.stroke(); g.restore();
            // les limites : un trait épais, double ou pointillé ; la part choisie est cernée de bleu
            const E = edges(s, own), side = (L, color, w, dash) => { g.save(); g.strokeStyle = color; g.lineWidth = w * C.k; g.lineCap = dash ? 'butt' : 'square'; if (dash) g.setLineDash(dash); g.beginPath(); for (const [ax, ay, bx, by] of L) { g.moveTo(X0 + ax * S, Y0 + ay * S); g.lineTo(X0 + bx * S, Y0 + by * S); } g.stroke(); g.restore(); };
            const inner = E.filter(e => e[4] !== -9 && e[5] !== -9), rim = E.filter(e => e[4] === -9 || e[5] === -9), kind = c.limit || 'plein';
            if (kind === 'double') { side(inner, C.line, 11); side(inner, C.paper, 4); } else if (kind === 'pointille') { side(inner, C.paper, 7); side(inner, C.line, 7, [S / 7, S / 7]); } else side(inner, C.line, 6); side(rim, C.line, 6);
            if (a >= 0) { const L = E.filter(e => e[4] === a || e[5] === a); side(L, C.paper, 15); side(L, C.blue, 8); }
            // un signe par héritier ; où la part choisie peut s'agrandir
            if (v.sign) own.forEach((o, i) => { if (o < 0 || s.it[i]) return; const [x, y] = P(i); D.sign(g, o + 1, x + S / 2, y + S / 2, S * .13, mot ? C.ink : D.ink(D.PLAYERS[o])); });
            if (a >= 0 && !mv && cells(s, a).length < PART) { const N = nb(s); for (const i of new Set(cells(s, a).flatMap(x => N[x]))) if (s.own[i] < 0 && !s.it[i]) { const [x, y] = P(i); D.mark(g, x + S / 2, y + S / 2, S * .3, 'go', true); } }
            const z = Math.min(v.size(Math.max(23, Math.min(27, S * .26))), S * .36), mu = c.names ? Math.min(S * .28, (S * .9 - z * 1.42) / 1.9) : S * .28, sit = y => y + S - z * 1.42 - mu * .9; // la taille des prénoms ; la maison, posée sur son étiquette
            s.it.forEach((t, i) => { if (!t) return; const [x, y] = P(i); if (mot && own[i] >= 0) D.box(g, x + S * .13, y + S * .13, S * .74, S * .74, {lw: 2.5}); thing(D, g, t, x + S / 2, t === 'm' && c.names ? sit(y) : y + S / 2, t === 'm' ? mu : S * .28); });
            // la surface de chaque part, puis les prénoms (✓ : la part est juste)
            if (c.area) for (let j = 0; j < n; j++) {
                const L = cells(s, j), F = L.filter(i => !s.it[i]), mx = L.reduce((q, i) => q + i % s.W, 0) / L.length, my = L.reduce((q, i) => q + ((i / s.W) | 0), 0) / L.length, far = (i, d) => hyp(i % s.W + d - mx, ((i / s.W) | 0) - my), two = F.filter(i => i % s.W < s.W - 1 && F.includes(i + 1)).sort((p, q) => far(p, .5) - far(q, .5))[0], one = F.sort((p, q) => far(p, 0) - far(q, 0))[0]; if (one == null) continue;
                const [x, y] = P(two ?? one), w = two != null ? 2 : 1; const sur = v.T('{n} ares', {n: L.length * (Number(c.ares) || 4)}); D.tag(g, sur, x + S * w / 2, y + S / 2, fit(g, D, sur, Math.min(v.size(26), S * .36), S * w - 32), {fill: C.paper, c: C.ink, line: C.line});
            }
            s.names.forEach((name, j) => {
                const h = home(s, j), [x, y] = P(h); if (!c.names) { if (ok[j]) badge(D, g, x + S - 4, y + 4, S * .15, true); return; }
                const free = d => { const i = h + d, u = h % s.W + d; return u < 0 || u >= s.W || !s.mask[i] ? -.05 : s.it[i] ? .2 : s.it[i + d] === 'm' && u + d >= 0 && u + d < s.W ? .45 : .9; }, l = free(-1), r = free(1), pad = z * .42, zz = fit(g, D, name, z, S * (1 + l + r) - 4 - 2 * pad); g.save(); g.font = `800 ${zz}px ${D.F}`; const w = g.measureText(name).width + 2 * pad; g.restore();
                const X = clamp(x + S / 2, x - l * S + w / 2, x + (1 + r) * S - w / 2), Y = y + S - z * .7; D.tag(g, name, X, Y, zz, {fill: ok[j] ? C.ok : C.paper, c: ok[j] ? D.ink(C.ok) : C.ink, line: C.line, lw: 3, px: pad, hgt: z * 1.42}); if (ok[j]) badge(D, g, X + w / 2, Y - z * .7, z * .5, true);
            });
            // la pancarte : de qui était le champ, et où
            const l1 = s.father ? v.T('Le champ de {name}', {name: s.father}) : s.place, l2 = s.father ? s.place : ''; if (!l1 || !signed(c)) return; const y = Y0 + s.H * S + 44;
            if (l2) D.eyebrow(g, l2, X0 - 3, y + 2, fit(g, D, l2.toUpperCase(), 22, s.W * S * .94)); D.txt(g, l1, X0 - 3, y + (l2 ? 36 : 20), fit(g, D, l1, v.size(34), s.W * S), {a: 'left'});
        };
    }

    /* ═════════ 🏘 L'énigme du village : qui est qui, d'après des indices ; une seule solution, vérifiée par le programme ═════════ */
    {
        const KINDS = ['job', 'place', 'year', 'thing', 'kids'], ON = {job: 'kJob', place: 'kPlace', year: 'kYear', thing: 'kThing', kids: 'kKids'};
        const FOLK = 'Antoine>m>0<Jeanne>f>1<Jean>m>8<Marie>f>7<Léonard>m>4<Marguerite>f>5<Pierre>m>2<Louise>f>11'.split('<').map(x => { const [f, g, i] = x.split('>'); return {f, g, i: Number(i)}; });
        const WORK = [['au moulin', 'Moulin'], ['à la forge', 'Forge'], ['à l’auberge', 'Auberge'], ['au lavoir', 'Lavoir'], ['à l’école', 'École']], THING = [['la lanterne', 'Lanterne'], ['le violon', 'Violon'], ['la montre', 'Montre'], ['le parapluie', 'Parapluie'], ['la longue-vue', 'Longue-vue']], TOWN = 'Uzerche>Tulle>Figeac>Ussel>Cahors>Aurillac>Bellac'.split('>'), YEAR = [1788, 1815, 1842, 1866, 1879, 1891];
        const tr = s => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s) : s);

        /* ── les phrases des indices : work (inventés : où l'on travaille) ou job (le vrai métier), place, year, thing, kids ── */
        const SAY = {
            work: ['{name} travaille {v}.', '{name} ne travaille pas {v}.'], job: ['{name} est {v} de son métier.', '{name} n’est pas {v}.'], place: ['{name} vient de {v}.', '{name} ne vient pas de {v}.'], year: ['{name} a vu le jour en {v}.', '{name} n’a pas vu le jour en {v}.'], thing: ['{name} a {v}.', '{name} n’a pas {v}.'], kids: ['{name} a {v} enfants.', '{name} n’a pas {v} enfants.'],
            'work-place': ['La personne qui travaille {u} vient de {v}.', 'La personne qui travaille {u} ne vient pas de {v}.'], 'work-year': ['La personne qui travaille {u} a vu le jour en {v}.', 'La personne qui travaille {u} n’a pas vu le jour en {v}.'], 'work-thing': ['La personne qui travaille {u} a {v}.', 'La personne qui travaille {u} n’a pas {v}.'], 'work-kids': ['La personne qui travaille {u} a {v} enfants.', 'La personne qui travaille {u} n’a pas {v} enfants.'],
            'job-place': ['La personne qui est {u} vient de {v}.', 'La personne qui est {u} ne vient pas de {v}.'], 'job-year': ['La personne qui est {u} a vu le jour en {v}.', 'La personne qui est {u} n’a pas vu le jour en {v}.'], 'job-thing': ['La personne qui est {u} a {v}.', 'La personne qui est {u} n’a pas {v}.'], 'job-kids': ['La personne qui est {u} a {v} enfants.', 'La personne qui est {u} n’a pas {v} enfants.'],
            'place-year': ['La personne qui vient de {u} a vu le jour en {v}.', 'La personne qui vient de {u} n’a pas vu le jour en {v}.'], 'place-thing': ['La personne qui vient de {u} a {v}.', 'La personne qui vient de {u} n’a pas {v}.'], 'place-kids': ['La personne qui vient de {u} a {v} enfants.', 'La personne qui vient de {u} n’a pas {v} enfants.'],
            'year-thing': ['La personne qui a vu le jour en {u} a {v}.', 'La personne qui a vu le jour en {u} n’a pas {v}.'], 'year-kids': ['La personne qui a vu le jour en {u} a {v} enfants.', 'La personne qui a vu le jour en {u} n’a pas {v} enfants.'], 'thing-kids': ['La personne qui a {u} a {v} enfants.', 'La personne qui a {u} n’a pas {v} enfants.'],
        };
        /** « avant » : une personne nommée ('') ou désignée par une autre réponse */
        const OLD = {
            '': {'': '{a} a vu le jour avant {b}.', work: '{a} a vu le jour avant la personne qui travaille {v}.', job: '{a} a vu le jour avant la personne qui est {v}.', place: '{a} a vu le jour avant la personne qui vient de {v}.', thing: '{a} a vu le jour avant la personne qui a {v}.', kids: '{a} a vu le jour avant la personne qui a {v} enfants.'},
            work: {'': 'La personne qui travaille {u} a vu le jour avant {b}.', work: 'La personne qui travaille {u} a vu le jour avant celle qui travaille {v}.'}, job: {'': 'La personne qui est {u} a vu le jour avant {b}.', job: 'La personne qui est {u} a vu le jour avant celle qui est {v}.'}, place: {'': 'La personne qui vient de {u} a vu le jour avant {b}.', place: 'La personne qui vient de {u} a vu le jour avant celle qui vient de {v}.'},
            thing: {'': 'La personne qui a {u} a vu le jour avant {b}.'}, kids: {'': 'La personne qui a {u} enfants a vu le jour avant {b}.'},
        };
        /** les indices racontés : une petite phrase avant l'indice */
        const TOLD = ['Le facteur l’a entendu ce matin.', 'Au lavoir, on ne parle que de cela.', 'C’est écrit dans un vieux registre.', 'Le maître d’école en est certain.', 'Un enfant l’a dit en passant.', 'Le garde champêtre l’a noté dans son carnet.', 'À la veillée, personne n’a dit le contraire.', 'La grand-mère s’en souvient très bien.', 'Le colporteur l’a appris en chemin.', 'C’est marqué au dos d’une photo.', 'Deux voisins en ont parlé au marché.', 'Le cocher l’a raconté à l’auberge.'];
        const kind = (s, t) => s.cats[t].k, word = (s, t, v) => { const x = s.cats[t].v[v]; return s.cats[t].tr ? tr(x) : x; }, short = (s, t, v) => { const C = s.cats[t]; return C.k === 'work' ? tr(WORK.find(x => x[0] === C.v[v])[1]) : C.k === 'thing' ? tr(THING.find(x => x[0] === C.v[v])[1]) : String(C.v[v]); };
        /** un indice, en mots : [phrase, variables] */
        const phrase = (s, q) => {
            const N = i => s.who[i].f; if (q.k === 'd' || q.k === 'n') return [SAY[kind(s, q.t)][q.k === 'd' ? 0 : 1], {name: N(q.p), v: word(s, q.t, q.v)}];
            if (q.k === 'l' || q.k === 'm') return [SAY[`${kind(s, q.a)}-${kind(s, q.b)}`][q.k === 'l' ? 0 : 1], {u: word(s, q.a, q.u), v: word(s, q.b, q.v)}];
            const A = q.a < 0 ? '' : kind(s, q.a), B = q.b < 0 ? '' : kind(s, q.b); return [OLD[A][B], {...(A ? {u: word(s, q.a, q.u)} : {a: N(q.u)}), ...(B ? {v: word(s, q.b, q.v)} : {b: N(q.v)})}];
        };
        /** l'indice est-il vrai ? P[t] : à qui est la réponse v de la catégorie t ; Y : le rang de l'année (y : la catégorie des années) */
        const holds = (q, P, y) => { if (q.k === 'd') return P[q.t][q.v] === q.p; if (q.k === 'n') return P[q.t][q.v] !== q.p; if (q.k === 'l') return P[q.a][q.u] === P[q.b][q.v]; if (q.k === 'm') return P[q.a][q.u] !== P[q.b][q.v]; const w = (t, i) => (t < 0 ? i : P[t][i]); return P[y].indexOf(w(q.a, q.u)) < P[y].indexOf(w(q.b, q.v)); };
        /** les solutions possibles, au plus « most » (deux suffisent pour savoir si elle est seule) ; D[t][v] : les personnes encore possibles, une par bit : on déduit tout ce qu'on peut, puis on essaie */
        const solve = (n, m, Q, y, most = 2, R = null, not = null) => {
            const one = x => (x & (x - 1)) === 0, out = [], who = Array.from({length: n}, (_, i) => i);
            const think = D => {
                for (let more = true; more;) {
                    more = false; const keep = (t, v, k) => { const x = D[t][v] & k; if (x !== D[t][v]) { D[t][v] = x; more = true; } return x !== 0; };
                    for (let t = 0; t < m; t++) {
                        for (let v = 0; v < n; v++) if (one(D[t][v])) for (let w = 0; w < n; w++) if (w !== v && !keep(t, w, ~D[t][v])) return false;
                        for (let p = 0; p < n; p++) { let at = -1, k = 0; for (let v = 0; v < n; v++) if (D[t][v] >> p & 1) { at = v; k++; } if (!k || (k === 1 && !keep(t, at, 1 << p))) return false; }
                    }
                    for (const q of Q) {
                        if (q.k === 'd') { if (!keep(q.t, q.v, 1 << q.p)) return false; } else if (q.k === 'n') { if (!keep(q.t, q.v, ~(1 << q.p))) return false; }
                        else if (q.k === 'l') { const k = D[q.a][q.u] & D[q.b][q.v]; if (!k || !keep(q.a, q.u, k) || !keep(q.b, q.v, k)) return false; }
                        else if (q.k === 'm') { if ((one(D[q.a][q.u]) && !keep(q.b, q.v, ~D[q.a][q.u])) || (one(D[q.b][q.v]) && !keep(q.a, q.u, ~D[q.b][q.v]))) return false; }
                        else {
                            const A = q.a < 0 ? 1 << q.u : D[q.a][q.u], B = q.b < 0 ? 1 << q.v : D[q.b][q.v], lo = [], hi = []; for (const i of who) { lo[i] = n; hi[i] = -1; for (let v = 0; v < n; v++) if (D[y][v] >> i & 1) { lo[i] = Math.min(lo[i], v); hi[i] = v; } }
                            let a = 0, b = 0; for (const i of who) if (A >> i & 1) for (const j of who) if (i !== j && B >> j & 1 && lo[i] < hi[j]) { a |= 1 << i; b |= 1 << j; } if (!a || !b || (q.a >= 0 && !keep(q.a, q.u, a)) || (q.b >= 0 && !keep(q.b, q.v, b))) return false;
                            if (one(a) && one(b)) { const i = who.find(x => a >> x & 1), j = who.find(x => b >> x & 1); for (let v = 0; v < n; v++) if ((v >= hi[j] && !keep(y, v, ~a)) || (v <= lo[i] && !keep(y, v, ~b))) return false; }
                        }
                    }
                }
                return true;
            };
            const go = D => {
                if (!think(D)) return false; let best = null; for (let t = 0; t < m; t++) for (let v = 0; v < n; v++) { let k = 0; for (const p of who) k += D[t][v] >> p & 1; if (k > 1 && (!best || k < best[2])) best = [t, v, k]; }
                if (!best) { const P = D.map(r => r.map(x => who.find(p => x >> p & 1))); if (Q.every(q => holds(q, P, y)) && !(not && P.every((r, t) => r.every((x, v) => x === not[t][v])))) out.push(P); return out.length >= most; }
                const [t, v] = best; for (const p of R ? shuf(who, R) : who) if (D[t][v] >> p & 1) { const Z = D.map(r => r.slice()); Z[t][v] = 1 << p; if (go(Z)) return true; } return false;
            };
            go(Array.from({length: m}, () => Array(n).fill((1 << n) - 1))); return out;
        };
        /** des indices vrais, juste assez pour une seule solution : chaque fois qu'une autre solution reste possible, on ajoute un indice qu'elle contredit ; puis on ôte les inutiles */
        const riddle = (n, cats, sol, hard, R) => {
            const m = cats.length, y = cats.findIndex(k => k === 'year'), L = [], rank = i => sol[y].indexOf(i), W = hard ? {d: 0, l: .55, m: 1.1, n: 1.1, o: 1.3} : {d: 1.6, l: 1.5, m: .5, n: .5, o: 1};
            for (let t = 0; t < m; t++) for (let v = 0; v < n; v++) for (let p = 0; p < n; p++) L.push({k: sol[t][v] === p ? 'd' : 'n', t, p, v}); for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) L.push({k: sol[a][u] === sol[b][v] ? 'l' : 'm', a, u, b, v});
            if (y >= 0) { const X = [[-1, '']]; cats.forEach((k, t) => t !== y && X.push([t, k])); for (const [a, ka] of X) for (const [b, kb] of X) if (OLD[ka]?.[kb]) for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) { const i = a < 0 ? u : sol[a][u], j = b < 0 ? v : sol[b][v]; if (i !== j && rank(i) < rank(j)) L.push({k: 'o', a, u, b, v}); } }
            const pool = L.filter(q => W[q.k] > 0).map(q => [R() ** (1 / W[q.k]), q]).sort((a, b) => b[0] - a[0]).map(x => x[1]); let Q = [], nd = 0;
            for (let k = 0; k < 400; k++) { const other = solve(n, m, Q, y, 1, R, sol)[0]; if (!other) break; const q = pool.find(z => !Q.includes(z) && !(z.k === 'd' && nd > 1) && !holds(z, other, y)); Q.push(q); if (q.k === 'd') nd++; }
            for (const q of shuf(Q, R).sort((a, b) => (a.k === 'd') - (b.k === 'd'))) { if (q.k === 'd' && !hard) continue; const Z = Q.filter(z => z !== q); if (!solve(n, m, Z, y, 1, null, sol).length) Q = Z; } return shuf(Q, R);
        };
        /** ce que de vrais ancêtres peuvent donner : une réponse différente pour chacun, dans chaque catégorie */
        const facts = (P, kids) => { const uniq = l => l.every(Boolean) && new Set(l.map(x => String(x).toLowerCase())).size === l.length ? l : null, out = {}; const j = uniq(P.map(p => (/^sans\b/i.test(p.job || '') ? '' : trim(p.job)))), b = uniq(P.map(p => trim(p.btown))), y = uniq(P.map(p => p.by)), k = kids ? uniq(P.map(p => (kids[p.id] > 1 ? kids[p.id] : 0))) : null; if (j) out.job = j; if (b) out.place = b; if (y) out.year = y; if (k) out.kids = k; return out; };
        const wanted = c => { const l = KINDS.filter(k => c[ON[k]]); for (const k of KINDS) if (l.length < 2 && !l.includes(k)) l.push(k); return KINDS.filter(k => l.includes(k)); };
        const total = s => s.n * s.cats.length, right = (s, t, p) => s.g[t][p] >= 0 && s.sol[t][s.g[t][p]] === p, good = s => s.g.reduce((a, r, t) => a + r.filter((_, p) => right(s, t, p)).length, 0), truth = (s, t, p) => s.sol[t].indexOf(p);

        /* ── la rue, ou la grille à cocher ── rue : w une colonne, hw la largeur d'une maison, sw et sh une pancarte ; grille : S une case, per grilles par rangée */
        const grid = c => c.view === 'grille', geo = (c, n, m) => {
            if (!grid(c)) { const w = 970 / n; return {w, hw: Math.min(w - 60, 236), H: 382 + m * 96, X: p => 8 + w * (p + .5), Y: t => 416 + t * 96, sw: Math.min(w - 18, 270), sh: 78}; }
            const per = Math.min(3, m), S = Math.min(82, Math.floor((1000 - 232 - (per - 1) * 24) / (per * n))), rows = Math.ceil(m / per), bw = n * S, x0 = 204 + Math.max(0, (1000 - 232 - per * bw - (per - 1) * 24) / 2), bh = 172 + n * S + 30; return {S, per, H: 8 + rows * bh + 6, X: (t, v) => x0 + (t % per) * (bw + 24) + (v + .5) * S, Y: (t, p) => 8 + ((t / per) | 0) * bh + 172 + (p + .5) * S, x0, bw, bh, rows};
        };

        const HEAD = {work: 'Métiers', job: 'Métiers', place: 'Villages', year: 'Années', thing: 'Objets', kids: 'Enfants'}, ONE = {work: 'Métier', job: 'Métier', place: 'Village', year: 'Année', thing: 'Objet', kids: 'Enfants'};
        const NAMED = {work: ['Métier de {name} : {v}', 'Métier de {name} : à trouver'], place: ['Village de {name} : {v}', 'Village de {name} : à trouver'], year: ['Année de naissance de {name} : {v}', 'Année de naissance de {name} : à trouver'], thing: ['Objet de {name} : {v}', 'Objet de {name} : à trouver'], kids: ['Nombre d’enfants de {name} : {v}', 'Nombre d’enfants de {name} : à trouver']}; NAMED.job = NAMED.work;
        API.village = {
            size(c) { return [1000, geo(c, clamp(Math.round(Number(c.n) || 4), 3, 5), wanted(c).length).H]; },
            create(c, X) {
                const n = clamp(Math.round(Number(c.n) || 4), 3, 5), W = wanted(c); let who = null, F = null, L = W; const P = (X.people || []).slice(0, n);
                if (c.who === 'arbre' && P.length === n) { F = facts(P, c.kids); L = W.filter(k => k === 'thing' || F[k]); if (L.length < 2 && !L.includes('thing')) L = KINDS.filter(k => L.includes(k) || k === 'thing'); if (L.length < 2) for (const k of KINDS) if (F[k] && !L.includes(k) && L.length < 2) L = KINDS.filter(q => L.includes(q) || q === k); if (L.length >= 2) { const same = P.map(p => trim(p.first)); who = P.map((p, i) => ({f: same.filter(x => x === same[i]).length > 1 && p.by ? `${same[i]} (${p.by})` : same[i], g: p.g, i})); } }
                const real = !!who; if (!real) { L = W; const m = shuf(FOLK, X.rand); who = m.slice(0, n).map(x => ({...x})); }
                const some = (l, k) => shuf(l, X.rand).slice(0, k), cats = L.map(k => { const v = k === 'thing' ? some(THING.map(x => x[0]), n) : real ? shuf(F[k], X.rand) : k === 'job' ? some(WORK.map(x => x[0]), n) : k === 'place' ? some(TOWN, n) : k === 'year' ? some(YEAR, n) : some([2, 3, 4, 5, 6, 7, 8], n); return {k: k === 'job' && !real ? 'work' : k, v: k === 'year' || k === 'kids' ? v.map(Number).sort((a, b) => a - b) : v, ...(k === 'thing' || (k === 'job' && !real) ? {tr: 1} : {})}; });
                // sol[t][v] : la personne à qui appartient la réponse v ; les vrais ancêtres gardent leurs vraies réponses
                const sol = cats.map(C => (real && C.k !== 'thing' ? C.v.map(x => F[C.k].findIndex(y => String(y) === String(x))) : shuf(Array.from({length: n}, (_, i) => i), X.rand)));
                return {n, real: real ? 1 : 0, who, cats, sol, clues: riddle(n, cats.map(C => C.k), sol, c.level === 'difficile', X.rand), told: Math.floor(X.rand() * 12), g: cats.map(() => Array(n).fill(-1)), x: [], chk: 0, tries: 0, used: 0, quit: 0, turn: 0, over: false, m: 0, duo: X.n > 1, pts: [0, 0]};
            },
            legal(s, c) {
                if (s.over) return []; const out = []; if (s.duo) { s.g.forEach((r, t) => r.forEach((v, p) => { if (v < 0) for (let q = 0; q < s.n; q++) if (!s.x.includes(`${t}.${p}.${q}`) && !r.includes(q)) out.push({t, p, v: q}); })); return out; }
                s.g.forEach((r, t) => r.forEach((v, p) => { if (v < 0 || (s.chk && !right(s, t, p))) for (let q = 0; q < s.n; q++) if (q !== v) out.push({t, p, v: q}); })); if (left(s, c) > 0) out.push({h: 1}); if (!s.g.some(r => r.includes(-1)) && !s.chk) out.push({ok: 1}); return out.length ? out : [{ok: 1}];
            },
            play(s, m, c, X) {
                s.m++; const me = s.turn; let snd = 'pose', say = null; if (m.x == null && !m.ok) s.chk = 0;
                if (m.ok) { s.tries++; s.chk = 1; const k = good(s); if (k === total(s)) s.over = true; else snd = 'faux'; }
                else if (m.f) { s.quit = 1; s.over = true; s.g = s.g.map((r, t) => r.map((_, p) => truth(s, t, p))); }
                else if (m.h) { const L = []; s.g.forEach((r, t) => r.forEach((_, p) => { if (!right(s, t, p)) L.push([t, p]); })); if (L.length) { const [t, p] = L[Math.floor(X.rand() * L.length)], v = truth(s, t, p); s.g[t] = s.g[t].map((q, i) => (i === p ? v : q === v ? -1 : q)); s.used++; say = 'Une pancarte juste vient d’être posée.'; snd = 'choc'; } if (s.duo && good(s) === total(s)) s.over = true; }
                else if (m.x) { const k = `${m.t}.${m.p}.${m.v}`; s.x = s.x.includes(k) ? s.x.filter(q => q !== k) : [...s.x, k]; }
                else if (s.duo) { const k = `${m.t}.${m.p}.${m.v}`; if (s.sol[m.t][m.v] === m.p) { s.g[m.t][m.p] = m.v; s.pts[me]++; snd = 'choc'; say = 'Juste : un point pour toi !'; } else { s.x.push(k); snd = 'faux'; say = 'Non, ce n’est pas cela.'; } s.turn = 1 - me; if (good(s) === total(s)) s.over = true; }
                else { s.g[m.t] = s.g[m.t].map((q, i) => (i === m.p ? m.v : q === m.v && m.v >= 0 && grid(c) ? -1 : q)); if (m.v >= 0) s.x = s.x.filter(q => q !== `${m.t}.${m.p}.${m.v}`); }
                return {anim: null, snd: s.over && !m.f ? 'gagne' : snd, say};
            },
            result(s) { if (s.duo && !s.quit) { const [a, b] = s.pts; return {win: a === b ? [] : [a > b ? 0 : 1], draw: a === b, pts: s.pts.slice(), text: null}; } return {win: s.quit ? [] : [0], draw: false, pts: [s.quit ? 0 : total(s)], text: s.quit ? 'Voilà qui est qui. Une autre énigme t’attend !' : 'Tout est juste : tu connais tes voisins !'}; },
            score: (s, c, p) => (s.duo ? s.pts[p] : `${s.g.reduce((a, r) => a + r.filter(v => v >= 0).length, 0)}/${total(s)}`),
            best: s => (s.quit || s.used || s.duo || s.tries > 1 ? null : {v: total(s), label: ['{n} pancartes justes du premier coup', {n: total(s)}]}),
            status(s, c, names) { if (s.duo) return ['À toi, {name} : choisis une pancarte et propose une réponse.', {name: names?.[s.turn]}]; if (s.chk) { const n = good(s), k = total(s); return n === 0 ? 'Aucune pancarte juste pour l’instant.' : n === 1 ? ['Une pancarte juste sur {k}.', {k}] : ['{n} pancartes justes sur {k}.', {n, k}]; } return grid(c) ? 'Touche une case : une croix pour non, une deuxième fois pour oui.' : 'Touche une pancarte pour changer ce qui est écrit dessus.'; },
            tell(s, m) { const name = m.p != null ? s.who[m.p].f : ''; return m.ok ? 'vérifie' : m.f ? 'la solution est montrée' : m.h ? '💡 une pancarte juste' : m.v < 0 ? ['efface une réponse de {name}', {name}] : m.x ? ['{name} : pas {v}', {name, v: short(s, m.t, m.v)}] : ['{name} : {v}', {name, v: short(s, m.t, m.v)}]; },
            points(s, c, sel) {
                const G = geo(c, s.n, s.cats.length), out = [];
                if (grid(c)) s.cats.forEach((C, t) => { for (let p = 0; p < s.n; p++) for (let v = 0; v < s.n; v++) { const on = s.g[t][p] === v, no = s.x.includes(`${t}.${p}.${v}`), w = {name: s.who[p].f, v: short(s, t, v)}; if (s.duo && (s.g[t][p] >= 0 || s.g[t].includes(v) || no)) continue; out.push({id: `x${t}-${p}-${v}`, x: G.X(t, v), y: G.Y(t, p), w: G.S, h: G.S, k: 'pick', label: on ? ['{name} et {v} : oui', w] : no ? ['{name} et {v} : non', w] : ['{name} et {v} : à trouver', w]}); } });
                else s.cats.forEach((C, t) => { for (let p = 0; p < s.n; p++) { const v = s.g[t][p], id = `s${t}-${p}`; if (s.duo && v >= 0) continue; out.push({id, x: G.X(p), y: G.Y(t), w: G.sw, h: G.sh, k: String(sel) === id ? 'sel' : 'pick', label: v >= 0 ? [NAMED[C.k][0], {name: s.who[p].f, v: short(s, t, v)}] : [NAMED[C.k][1], {name: s.who[p].f}]}); } });
                if (s.duo) { if (sel != null && !grid(c)) { const [t, p] = String(sel).slice(1).split('-').map(Number); s.cats[t].v.forEach((_, v) => { if (!s.x.includes(`${t}.${p}.${v}`) && !s.g[t].includes(v)) out.push({id: `v${t}-${p}-${v}`, k: 'btn', main: true, label: ['{name} : {v}', {name: s.who[p].f, v: short(s, t, v)}]}); }); } }
                else out.push({id: 'ok', k: 'btn', main: true, label: '✓ Vérifier'}, ...helpBtn(s, c, '💡 Une pancarte juste', '💡 Une pancarte juste (encore {n})')); out.push({id: 'quit', k: 'btn', label: '🏳 Voir la solution'}); return out;
            },
            tap(s, c, id, sel) {
                if (id === 'ok') return {move: {ok: 1}}; if (id === 'help') return {move: {h: 1}}; if (id === 'quit') return {move: {f: 1}}; const [t, p, v] = String(id).slice(1).split('-').map(Number);
                if (id[0] === 'v') return {move: {t, p, v}}; if (id[0] === 'x') { if (s.duo) return {move: {t, p, v}}; return s.g[t][p] === v ? {move: {t, p, v: -1}} : s.x.includes(`${t}.${p}.${v}`) ? {move: {t, p, v}} : {move: {t, p, v, x: 1}}; }
                if (s.duo) return {sel: String(sel) === id ? null : id}; const q = s.g[t][p]; return {move: {t, p, v: q >= s.n - 1 ? -1 : q + 1}};
            },
            phrase, told: (s, i) => TOLD[(s.told + i) % TOLD.length], solve, holds, riddle, facts, wanted, good, total, short, truth,
        };
        /* ═════ LE DESSIN, à part : la règle au-dessus n’en a pas besoin (seuls « points » et le doigt partagent avec lui la place des choses).
         * Des maisons de face : un carré et un triangle, le portrait (ou les initiales) à la fenêtre ; dessous, les pancartes. Ou bien les grilles à cocher. ═════ */
        const SHUT = {bleu: 3, vert: 2, rouge: 0}, ROOF = ['hachures', 'lignes', 'croise', 'quadrille', 'points'];
        /** écrit t à (x, y) ; trop long pour rester lisible (« cultivateur propriétaire », « Saint-Germain-les-Vergnes ») : en deux lignes, coupé à une espace ou à un tiret */
        const write = (D, g, t, x, y, s, m, o) => {
            const one = fit(g, D, t, s, m), W = String(t).match(/[^ -]+[ -]*/g) || []; if (one >= Math.min(s, 25) || W.length < 2) return D.txt(g, t, x, y, one, o);
            const cut = i => [W.slice(0, i).join('').trim(), W.slice(i).join('')], wide = i => Math.max(...cut(i).map(q => q.length)); let k = 1; for (let i = 2; i < W.length; i++) if (wide(i) < wide(k)) k = i;
            const L = cut(k), z = Math.min(23, ...L.map(q => fit(g, D, q, s, m))); L.forEach((q, i) => D.txt(g, q, x, y + (i - .5) * z * 1.08, z, o));
        };
        /** la même taille pour des mots côte à côte : celle du plus long (les très longs, eux, passent sur deux lignes) */
        const same = (D, g, L, s, m) => Math.max(Math.min(s, 25), Math.min(...L.map(t => fit(g, D, t, s, m))));
        const street = (g, s, c, v) => {
            const {D} = v, C = D.C, G = geo(c, s.n, s.cats.length), top = 124, hh = 208, hw = G.hw;
            for (let p = 0; p < s.n; p++) {
                const x = G.X(p), l = x - hw / 2, col = c.wall === 'couleur' ? D.PLAYERS[p] : C.paper, shut = D.PLAYERS[SHUT[c.shut] ?? (c.wall === 'couleur' ? p + 5 : p)], kind = !c.roof || c.roof === 'mixte' ? ROOF[p] : c.roof, r = Math.min(52, hw * .245), wy = top + 78, sw = r * .62;
                D.outline(g, q => { q.rect(x + hw * .22, 34, hw * .13, 70); q.moveTo(l - 14, top); q.lineTo(x, 24); q.lineTo(l + hw + 14, top); q.closePath(); q.rect(l, top, hw, hh); }, {union: true, lw: 5, shadow: 13});
                D.box(g, x + hw * .22, 34, hw * .13, 70, {lw: 5}); D.outline(g, q => { q.moveTo(l - 14, top); q.lineTo(x, 24); q.lineTo(l + hw + 14, top); q.closePath(); }, {lw: 5, fill: kind === 'uni' ? C.ink : C.paper, motif: kind, mc: C.ink, mw: 3, step: kind === 'damier' ? 14 : kind === 'points' ? 15 : 13, box: [l - 20, 20, hw + 40, top]});
                D.box(g, l, top, hw, hh, {lw: 5, fill: col, ...(c.wall === 'mur' ? {motif: 'quadrille', mc: C.mid, mw: 3, step: 26} : {})}); for (const d of [-1, 1]) D.box(g, x + d * (r + sw / 2) - sw / 2, wy - r, sw, 2 * r, {lw: 4, fill: shut, motif: 'lignes', mc: C.line, mw: 3, step: 13});
                D.box(g, l, top + hh - 60, hw, 60, {lw: 5, fill: C.ink});
            }
        };
        API.village.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, m = s.cats.length, G = geo(c, s.n, m), who = p => (s.real && v.people?.[s.who[p].i] ? v.people[s.who[p].i] : s.real ? {first: s.who[p].f} : s.who[p].i), seen = !s.quit && (s.chk || s.over || s.duo);
            if (grid(c)) {
                const S = G.S, big = v.size(1); s.cats.forEach((K, t) => {
                    const x0 = G.X(t, 0) - S / 2, y0 = G.Y(t, 0) - S / 2; D.box(g, x0, y0, G.bw, s.n * S, {lw: 6, shadow: 12}); const head = v.T(HEAD[K.k]).toLocaleUpperCase('fr-FR'); D.eyebrow(g, head, x0, y0 - 150, fit(g, D, head, 21 * big, G.bw - 8));
                    const words = K.v.map((_, q) => short(s, t, q)), wz = same(D, g, words, Math.min(27 * big, S * .5), 118); words.forEach((w, q) => { g.save(); g.translate(x0 + (q + .5) * S, y0 - 14); g.rotate(-Math.PI / 2); write(D, g, w, 0, 0, wz, 118, {a: 'left'}); g.restore(); });
                    for (let p = 0; p < s.n; p++) for (let q = 0; q < s.n; q++) {
                        const x = x0 + q * S, y = y0 + p * S, cx = x + S / 2, cy = y + S / 2, r = S * .22, on = s.g[t][p] === q, no = s.x.includes(`${t}.${p}.${q}`), auto = !on && !no && (s.g[t][p] >= 0 || s.g[t].includes(q)), ok = right(s, t, p), f = !on ? '' : !seen ? C.blue : ok ? C.ok : C.bad;
                        if (on) { g.fillStyle = f; g.fillRect(x, y, S, S); if (seen && !ok) D.cross(g, cx, cy, r, {color: D.ink(f), w: S * .11}); else D.line(g, [[cx - r, cy + r * .1], [cx - r * .25, cy + r * .8], [cx + r * 1.05, cy - r * .8]], {color: D.ink(f), w: S * .11}); } else if (no || auto) D.cross(g, cx, cy, r * .8, {color: auto ? C.mid : C.ink, w: S * .07});
                    }
                    for (let q = 1; q < s.n; q++) { D.line(g, [[x0 + q * S, y0], [x0 + q * S, y0 + s.n * S]], {w: 3}); D.line(g, [[x0, y0 + q * S], [x0 + G.bw, y0 + q * S]], {w: 3}); } D.box(g, x0, y0, G.bw, s.n * S, {lw: 6, fill: ''});
                    if (t % G.per === 0) { const r = Math.min(24, S * .4), w = 164 - 2 * r, nz = same(D, g, s.who.map(x => x.f), 26 * big, w); s.who.forEach((x, p) => { const y = G.Y(t, p); D.face(g, G.x0 - 194 + r, y, r, who(p), {sq: true, bg: C.pale, ring: true, rw: 3}); write(D, g, x.f, x0 - 16, y, nz, w, {a: 'right'}); }); }
                }); return;
            }
            v.cache(`rue.${s.n}.${m}`, h => street(h, s, c, v)); const {hw, sw, sh} = G, r = Math.min(52, hw * .245), nz = same(D, g, s.who.map(x => x.f), v.size(32), hw - 26), tz = s.cats.map((K, t) => same(D, g, K.v.map((_, q) => short(s, t, q)), v.size(33), sw - 32));
            for (let p = 0; p < s.n; p++) {
                const x = G.X(p), name = s.who[p].f; D.face(g, x, 202, r, who(p), {sq: true, bg: C.paper, ring: true, rw: 5 * C.k}); write(D, g, name, x, 303, nz, hw - 26, {c: C.paper});
                for (let t = 0; t < m; t++) {
                    const y = G.Y(t), q = s.g[t][p], K = s.cats[t].k, show = seen && q >= 0, ok = right(s, t, p), on = String(v.sel) === `s${t}-${p}`, l = x - sw / 2, w = q >= 0 ? short(s, t, q) : v.print ? '' : '?';
                    D.box(g, l, y - sh / 2, sw, sh, {lw: on || show ? 6 : 4, line: on ? C.blue : show ? (ok ? C.ok : C.bad) : C.line, fill: q < 0 && !v.print ? C.soft : C.paper, shadow: q < 0 && !on ? 0 : 7}); D.eyebrow(g, v.T(ONE[K]), l + 16, y - 21, 18, {c: C.grey}); write(D, g, w, l + 16, y + 13, q < 0 ? v.size(33) : tz[t], sw - 32 - (show ? 48 : 0), {a: 'left', c: q < 0 ? C.grey : C.ink}); if (show) badge(D, g, l + sw - 32, y + 3, 19, ok);
                }
            }
        };
    }

    /* ═════════ 🎒 La tournée du colporteur : les villes et les fleuves ═════════
     * Des positions connues de tous (latitude, longitude, au centième de degré), écrites ici à la main ; les contours viennent de Natural Earth (domaine
     * public) et de l'IGN (départements), déjà livrés avec l'app. Les fleuves sont tracés à peu près, comme sur une vieille carte. */
    const COL = (() => {
        const towns = t => t.split('>').map(x => { const [n, la, lo] = x.split(','); return [n, Number(la), Number(lo)]; });
        const REGION = towns('Limoges,45.83,1.26>Tulle,45.27,1.77>Cahors,44.45,1.44>Aurillac,44.93,2.44>Guéret,46.17,1.87>Figeac,44.61,2.03>Ussel,45.55,2.31>Uzerche,45.42,1.56>Souillac,44.89,1.48>Aubusson,45.96,2.17>Mauriac,45.22,2.33>Eymoutiers,45.74,1.74>Saint-Céré,44.86,1.89>Périgueux,45.18,.72>Clermont-Ferrand,45.78,3.09>Montluçon,46.34,2.60>Rodez,44.35,2.57>Sarlat,44.89,1.22>Saint-Flour,45.03,3.09>Bergerac,44.85,.48>Bellac,46.12,1.05>Nontron,45.53,.66>Brive,45.16,1.53>Issoire,45.54,3.25');
        /** un pays : nom français (déjà traduit dans l'app), la vue (sud, nord, ouest, est), ses villes dans la langue du pays */
        const LAND = {
            FR: ['France', [41.2, 51.4, -5.6, 9.9], towns('Paris,48.86,2.35>Lyon,45.76,4.84>Marseille,43.30,5.37>Toulouse,43.60,1.44>Bordeaux,44.84,-.58>Nantes,47.22,-1.55>Strasbourg,48.57,7.75>Lille,50.63,3.06>Rennes,48.11,-1.68>Clermont-Ferrand,45.78,3.09>Limoges,45.83,1.26>Dijon,47.32,5.04>Brest,48.39,-4.49>Nice,43.70,7.27>Perpignan,42.70,2.90>Tours,47.39,.69>Caen,49.18,-.37>Reims,49.26,4.03>Grenoble,45.19,5.72>Ajaccio,41.93,8.74>Bourges,47.08,2.40>Biarritz,43.48,-1.56')],
            BE: ['Belgique', [49.42, 51.58, 2.45, 6.5], towns('Bruxelles,50.85,4.35>Antwerpen,51.22,4.40>Gent,51.05,3.72>Brugge,51.21,3.22>Oostende,51.22,2.92>Liège,50.63,5.57>Namur,50.47,4.87>Charleroi,50.41,4.44>Mons,50.45,3.95>Tournai,50.61,3.39>Hasselt,50.93,5.34>Arlon,49.68,5.82>Bastogne,50.00,5.72>Dinant,50.26,4.91>Leuven,50.88,4.70>Spa,50.49,5.86>Ieper,50.85,2.89')],
            CH: ['Suisse', [45.75, 47.88, 5.85, 10.6], towns('Genève,46.20,6.15>Lausanne,46.52,6.63>Bern,46.95,7.45>Basel,47.56,7.59>Zürich,47.37,8.54>Luzern,47.05,8.31>Lugano,46.01,8.95>Sion,46.23,7.36>Neuchâtel,46.99,6.93>Fribourg,46.81,7.16>Chur,46.85,9.53>St. Gallen,47.42,9.38>Davos,46.80,9.83>Zermatt,46.02,7.75>Interlaken,46.69,7.86>Schaffhausen,47.70,8.63>Delémont,47.36,7.34')],
            ES: ['Espagne', [35.7, 44.2, -9.8, 4.6], towns('Madrid,40.42,-3.70>Barcelona,41.39,2.17>Valencia,39.47,-.38>Sevilla,37.39,-5.99>Zaragoza,41.65,-.89>Málaga,36.72,-4.42>Murcia,37.99,-1.13>Bilbao,43.26,-2.93>Valladolid,41.65,-4.72>Granada,37.18,-3.60>Oviedo,43.36,-5.85>Badajoz,38.88,-6.97>A Coruña,43.36,-8.41>Salamanca,40.97,-5.66>Almería,36.84,-2.46>Toledo,39.86,-4.03>Palma,39.57,2.65>Burgos,42.34,-3.70')],
            PT: ['Portugal', [36.8, 42.3, -9.8, -6], towns('Lisboa,38.72,-9.14>Porto,41.15,-8.61>Braga,41.55,-8.43>Coimbra,40.21,-8.43>Faro,37.02,-7.93>Évora,38.57,-7.91>Aveiro,40.64,-8.65>Viseu,40.66,-7.91>Guarda,40.54,-7.27>Bragança,41.81,-6.76>Beja,38.02,-7.86>Leiria,39.74,-8.81>Castelo Branco,39.82,-7.49>Vila Real,41.30,-7.74>Portalegre,39.29,-7.43>Sines,37.96,-8.87>Santarém,39.24,-8.69')],
            IT: ['Italie', [36.3, 47.4, 6.3, 18.9], towns('Roma,41.90,12.50>Milano,45.46,9.19>Napoli,40.85,14.27>Torino,45.07,7.69>Palermo,38.12,13.36>Genova,44.41,8.93>Bologna,44.49,11.34>Firenze,43.77,11.26>Bari,41.12,16.87>Venezia,45.44,12.32>Cagliari,39.22,9.12>Ancona,43.62,13.51>Reggio Calabria,38.11,15.65>Perugia,43.11,12.39>Pescara,42.46,14.21>Lecce,40.35,18.17>Sassari,40.73,8.56>Trento,46.07,11.12>Trieste,45.65,13.78')],
            DE: ['Allemagne', [47.1, 55.2, 5.6, 15.3], towns('Berlin,52.52,13.40>Hamburg,53.55,9.99>München,48.14,11.58>Köln,50.94,6.96>Frankfurt,50.11,8.68>Stuttgart,48.78,9.18>Leipzig,51.34,12.37>Dresden,51.05,13.74>Hannover,52.37,9.73>Nürnberg,49.45,11.08>Bremen,53.08,8.80>Rostock,54.09,12.13>Freiburg,48.00,7.85>Kassel,51.31,9.49>Erfurt,50.98,11.03>Regensburg,49.02,12.10>Kiel,54.32,10.14>Trier,49.76,6.64>Münster,51.96,7.63>Augsburg,48.37,10.90')],
            NL: ['Pays-Bas', [50.65, 53.65, 3.25, 7.3], towns('Amsterdam,52.37,4.90>Rotterdam,51.92,4.48>Utrecht,52.09,5.12>Eindhoven,51.44,5.48>Groningen,53.22,6.57>Leeuwarden,53.20,5.79>Maastricht,50.85,5.69>Arnhem,51.98,5.91>Zwolle,52.51,6.09>Middelburg,51.50,3.61>Enschede,52.22,6.89>Den Helder,52.95,4.76>Assen,52.99,6.56>Breda,51.59,4.78>Alkmaar,52.63,4.75>Den Haag,52.08,4.31>Venlo,51.37,6.17')],
            PL: ['Pologne', [48.9, 55, 13.9, 24.3], towns('Warszawa,52.23,21.01>Kraków,50.06,19.94>Łódź,51.76,19.46>Wrocław,51.11,17.03>Poznań,52.41,16.93>Gdańsk,54.35,18.65>Szczecin,53.43,14.55>Lublin,51.25,22.57>Białystok,53.13,23.16>Katowice,50.26,19.02>Rzeszów,50.04,22.00>Olsztyn,53.78,20.48>Toruń,53.01,18.60>Zielona Góra,51.94,15.51>Koszalin,54.19,16.18>Kielce,50.87,20.63>Opole,50.67,17.92>Suwałki,54.10,22.93')],
            GB: ['Royaume-Uni', [49.7, 59, -8.4, 2.2], towns('London,51.51,-.13>Birmingham,52.48,-1.90>Manchester,53.48,-2.24>Edinburgh,55.95,-3.19>Glasgow,55.86,-4.25>Cardiff,51.48,-3.18>Newcastle,54.98,-1.61>Belfast,54.60,-5.93>Aberdeen,57.15,-2.10>Inverness,57.48,-4.22>Norwich,52.63,1.30>Plymouth,50.38,-4.14>York,53.96,-1.08>Dover,51.13,1.31>Aberystwyth,52.42,-4.08>Carlisle,54.89,-2.93>Southampton,50.91,-1.40>Fort William,56.82,-5.11')],
            IE: ['Irlande', [51.3, 55.5, -10.8, -5.6], towns('Dublin,53.35,-6.26>Cork,51.90,-8.47>Galway,53.27,-9.05>Limerick,52.66,-8.63>Waterford,52.26,-7.11>Sligo,54.27,-8.47>Donegal,54.65,-8.11>Kilkenny,52.65,-7.25>Tralee,52.27,-9.70>Athlone,53.42,-7.94>Dundalk,54.00,-6.40>Wexford,52.34,-6.46>Westport,53.80,-9.52>Cavan,53.99,-7.36>Clifden,53.49,-10.02>Letterkenny,54.95,-7.73')],
            US: ['États-Unis', [24.2, 50, -125.5, -66], towns('New York,40.71,-74.01>Boston,42.36,-71.06>Washington,38.91,-77.04>Atlanta,33.75,-84.39>Miami,25.76,-80.19>Chicago,41.88,-87.63>New Orleans,29.95,-90.07>Dallas,32.78,-96.80>Denver,39.74,-104.99>Phoenix,33.45,-112.07>Los Angeles,34.05,-118.24>San Francisco,37.77,-122.42>Seattle,47.61,-122.33>Minneapolis,44.98,-93.27>Salt Lake City,40.76,-111.89>Kansas City,39.10,-94.58>Detroit,42.33,-83.05>Memphis,35.15,-90.05>Billings,45.78,-108.50>El Paso,31.76,-106.49')],
            CA: ['Canada', [41.5, 66, -140, -50], towns('Québec,46.81,-71.21>Montréal,45.50,-73.57>Toronto,43.65,-79.38>Winnipeg,49.90,-97.14>Regina,50.45,-104.62>Calgary,51.05,-114.07>Edmonton,53.55,-113.49>Vancouver,49.26,-123.11>Halifax,44.65,-63.57>St. John’s,47.56,-52.71>Whitehorse,60.72,-135.06>Yellowknife,62.45,-114.37>Thunder Bay,48.38,-89.25>Churchill,58.77,-94.17>Sept-Îles,50.20,-66.38>Iqaluit,63.75,-68.52>Prince Rupert,54.31,-130.32')],
            BR: ['Brésil', [-34, 5.5, -74.5, -33.5], towns('São Paulo,-23.55,-46.63>Rio de Janeiro,-22.91,-43.17>Brasília,-15.79,-47.88>Salvador,-12.97,-38.50>Recife,-8.05,-34.88>Fortaleza,-3.73,-38.52>Belém,-1.46,-48.50>Manaus,-3.12,-60.02>Porto Alegre,-30.03,-51.23>Curitiba,-25.43,-49.27>Belo Horizonte,-19.92,-43.94>Cuiabá,-15.60,-56.10>Porto Velho,-8.76,-63.90>Rio Branco,-9.97,-67.81>São Luís,-2.53,-44.30>Palmas,-10.18,-48.33>Campo Grande,-20.45,-54.62>Boa Vista,2.82,-60.67')],
        };
        /** les villes du monde, avec leur nom dans les huit langues de l'app : français, anglais, espagnol, allemand, italien, portugais, néerlandais, polonais */
        const TONGUES = 'fr en es de it pt nl pl'.split(' ');
        const WORLD = 'Paris/Paris/París/Paris/Parigi/Paris/Parijs/Paryż,48.86,2.35>Londres/London/Londres/London/Londra/Londres/Londen/Londyn,51.51,-.13>Rome/Rome/Roma/Rom/Roma/Roma/Rome/Rzym,41.90,12.50>Moscou/Moscow/Moscú/Moskau/Mosca/Moscovo/Moskou/Moskwa,55.76,37.62>Istanbul/Istanbul/Estambul/Istanbul/Istanbul/Istambul/Istanbul/Stambuł,41.01,28.98>Le Caire/Cairo/El Cairo/Kairo/Il Cairo/Cairo/Caïro/Kair,30.04,31.24>Alger/Algiers/Argel/Algier/Algeri/Argel/Algiers/Algier,36.75,3.06>Dakar,14.69,-17.45>Nairobi,-1.29,36.82>Le Cap/Cape Town/Ciudad del Cabo/Kapstadt/Città del Capo/Cidade do Cabo/Kaapstad/Kapsztad,-33.92,18.42>Antananarivo,-18.88,47.51>Kinshasa/Kinshasa/Kinsasa/Kinshasa/Kinshasa/Quinxassa/Kinshasa/Kinszasa,-4.32,15.31>Bombay/Mumbai/Bombay/Mumbai/Mumbai/Bombaim/Mumbai/Mumbaj,19.08,72.88>Pékin/Beijing/Pekín/Peking/Pechino/Pequim/Peking/Pekin,39.90,116.41>Tokyo/Tokyo/Tokio/Tokio/Tokyo/Tóquio/Tokio/Tokio,35.68,139.65>Hanoï/Hanoi/Hanói/Hanoi/Hanoi/Hanói/Hanoi/Hanoi,21.02,105.84>Jakarta/Jakarta/Yakarta/Jakarta/Giacarta/Jacarta/Jakarta/Dżakarta,-6.21,106.85>Sydney/Sydney/Sídney/Sydney/Sydney/Sydney/Sydney/Sydney,-33.87,151.21>Perth,-31.95,115.86>Auckland,-36.85,174.76>Nouméa/Nouméa/Numea/Nouméa/Numea/Nouméa/Nouméa/Numea,-22.28,166.46>New York/New York/Nueva York/New York/New York/Nova Iorque/New York/Nowy Jork,40.71,-74.01>La Nouvelle-Orléans/New Orleans/Nueva Orleans/New Orleans/New Orleans/Nova Orleães/New Orleans/Nowy Orlean,29.95,-90.07>San Francisco,37.77,-122.42>Mexico/Mexico City/Ciudad de México/Mexiko-Stadt/Città del Messico/Cidade do México/Mexico-Stad/Meksyk,19.43,-99.13>Lima,-12.05,-77.04>Rio de Janeiro/Rio de Janeiro/Río de Janeiro/Rio de Janeiro/Rio de Janeiro/Rio de Janeiro/Rio de Janeiro/Rio de Janeiro,-22.91,-43.17>Buenos Aires,-34.60,-58.38>Papeete,-17.54,-149.57>Honolulu,21.31,-157.86>Anchorage,61.22,-149.90>Reykjavik/Reykjavik/Reikiavik/Reykjavík/Reykjavík/Reiquiavique/Reykjavik/Reykjavík,64.15,-21.94>Stockholm/Stockholm/Estocolmo/Stockholm/Stoccolma/Estocolmo/Stockholm/Sztokholm,59.33,18.07>Novossibirsk/Novosibirsk/Novosibirsk/Nowosibirsk/Novosibirsk/Novosibirsk/Novosibirsk/Nowosybirsk,55.03,82.92>Samarcande/Samarkand/Samarcanda/Samarkand/Samarcanda/Samarcanda/Samarkand/Samarkanda,39.65,66.96>Caracas,10.49,-66.90'.split('>').map(x => { const [n, la, lo] = x.split(','); return [n.split('/'), Number(la), Number(lo)]; });
        /** les fleuves, à peu près : le chiffre du début dit de quelle distance on les voit (1 : le monde, 2 : un pays, 3 : une région) */
        const RIVERS = '3 45.7 2.1 45.72 2.05 45.74 1.743 45.84 1.45 45.82 1.262 45.9 1.05 46.01 .67 46.57 .65>3 45.62 2 45.537 1.797 45.424 1.563 45.2 1.48 45.05 1.2 44.88 .89>3 45.5 2.05 45.267 1.771 45.159 1.533 45.16 1.4>2 45.53 2.8 45.4 2.45 45.2 2.24 45.093 1.938 44.93 1.75 44.894 1.479 44.84 1.2 44.86 .8 44.85 .48 44.84 -.1 45.04 -.6>2 44.52 3.5 44.5 2.9 44.58 2.35 44.53 1.95 44.46 1.7 44.448 1.44 44.52 1.1 44.4 .8 44.32 .34>3 45.85 2.25 45.957 2.168 46.1 2 46.34 1.7 46.59 1.52 47 .6>3 45.55 1.2 45.38 1.02 45.18 .72 45.1 .3 44.95 -.15>2 44.75 3.85 45.3 3.38 45.78 3.2 46.13 3.42 46.56 3.33 46.97 3.08>3 46.1 2.5 46.34 2.6 46.72 2.5 47.08 2.3>3 44.4 3 44.35 2.57 44.35 2.04 44.1 1.6>1 44.84 4.22 45.75 4.2 46.48 3.98 46.99 3.16 47.9 1.9 47.39 .69 47.42 -.6 47.28 -2.15>2 47.49 4.72 48.3 4.07 48.38 2.95 48.86 2.35 49.09 1.49 49.44 1.1 49.43 .23>2 47.85 5.3 48.7 4.6 48.95 4.36 49.04 3.4 48.82 2.4>2 42.7 .8 43.1 .72 43.6 1.44 44.2 .62 44.84 -.58 45.55 -1.05>1 46.55 8.35 46.23 7.36 46.38 6.85 46.2 6.15 45.76 4.84 44.93 4.89 43.95 4.81 43.35 4.84>2 47.9 6.05 47.35 5.4 46.78 4.85 46.3 4.83 45.76 4.84>1 46.63 8.7 46.85 9.53 47.5 9.6 47.66 9.17 47.56 7.59 48.57 7.8 49.45 8.45 50 8.27 50.36 7.6 50.94 6.96 51.45 6.65 51.87 6.1 51.9 4.9 51.98 4.12>2 47.9 6.7 48.7 6.15 49.12 6.18 49.76 6.64 50.36 7.6>2 48 5.5 49.16 5.39 49.77 4.72 50.47 4.87 50.63 5.57 50.85 5.69 51.37 6.17 51.75 5.5 51.7 4.6>1 47.95 8.5 48.4 10 49.02 12.1 48.57 13.46 48.3 14.29 48.21 16.4 47.79 18.9 47.5 19.05 46.2 18.9 44.82 20.46 44.67 22.5 43.85 25.97 45.27 27.97 45.2 29.6>1 50.77 15.5 50.2 15.8 50.35 14.47 51.05 13.74 52.13 11.63 53.55 9.99 53.9 8.7>2 49.6 17.5 50.67 17.92 51.11 17.04 52.05 15.4 52.35 14.55 53.43 14.55 53.9 14.3>1 49.6 19 50.06 19.94 50.68 21.75 52.23 21.01 52.55 19.7 53.01 18.6 54.35 18.95>2 51.42 9.65 52.29 8.92 53.08 8.8 53.55 8.55>2 50 11.4 49.8 9.93 50.11 8.68 50 8.27>2 50.5 19.4 52.41 16.93 52.73 15.24 52.6 14.65>1 44.7 7.1 45.07 7.69 45.05 9.7 45.03 11 44.95 12.5>2 43.8 12.08 43.11 12.45 41.9 12.5 41.74 12.23>2 43.85 11.66 43.46 11.8 43.77 11.26 43.72 10.4 43.68 10.28>1 43.04 -4.1 42.47 -2.45 41.65 -.89 41.23 .55 40.72 .87>1 41.95 -2.9 41.76 -2.47 41.65 -4.72 41.5 -5.75 41.15 -7.2 41.15 -8.61>1 40.35 -1.7 40.04 -3.6 39.86 -4.03 39.72 -6.88 39.24 -8.69 38.7 -9.2>2 39.1 -3.7 38.92 -6.34 38.88 -6.97 38 -7.5 37.19 -7.4>2 37.95 -2.95 38.03 -4.05 37.88 -4.78 37.39 -5.98 36.78 -6.35>2 51.69 -2.03 51.75 -1.26 51.46 -.97 51.51 -.13 51.5 .6>2 52.47 -3.73 52.71 -2.75 52.19 -2.22 51.86 -2.25 51.55 -2.75>2 53 -2.1 52.95 -1.15 53.5 -.75 53.7 -.6>2 54.2 -7.9 53.42 -7.94 52.66 -8.63 52.58 -9.5>2 50.18 3.23 50.61 3.39 51.05 3.72 51.22 4.4 51.4 3.7>2 51.97 5.95 52.25 6.15 52.51 6.05 52.6 5.8>2 46.57 8.2 46.69 7.86 46.95 7.45 47.2 7.53 47.39 8.05 47.6 8.22>1 47.2 -95.2 44.98 -93.27 41.5 -90.6 38.63 -90.2 35.15 -90.05 32.3 -90.9 29.95 -90.07 29.2 -89.3>1 45.9 -111.5 47.5 -111.3 48 -104 46.8 -100.8 42.5 -96.4 41.25 -95.93 39.1 -94.58 38.8 -90.1>2 40.44 -80 39.1 -84.5 38.25 -85.75 37 -89.1>2 40.2 -105.8 39.1 -108.55 37 -111.5 36.1 -113.5 35 -114.6 32.5 -114.8>1 37.7 -107 35.1 -106.65 31.75 -106.5 29.55 -104.4 29.5 -101 27.5 -99.5 25.95 -97.2>2 50.2 -115.9 49 -117.6 46.2 -119.1 45.6 -121.2 46.2 -123.9>1 44.2 -76.4 45.5 -73.55 46.81 -71.21 48.4 -69 49.3 -66.5>1 61.2 -116.5 61.86 -121.35 65.3 -126.8 67.45 -133.7 69.2 -135>2 52 -116.5 53.55 -113.49 53.2 -105.75 53.2 -99.2 57 -92.5>1 -4.45 -73.5 -3.75 -73.25 -4.2 -69.9 -3.3 -64.7 -3.12 -60.02 -2.4 -54.7 -.5 -50.5>1 -20.2 -46.4 -17.3 -44.9 -13.25 -43.4 -9.4 -40.5 -10.5 -36.4>1 -20 -51 -23.5 -54 -25.5 -54.6 -27.4 -55.9 -27.45 -58.9 -31.7 -60.5 -34 -58.6>2 -15 -48.6 -12 -48.4 -10.18 -48.33 -5.35 -49.1 -1.75 -49.2>2 -11 -65.3 -8.76 -63.9 -3.4 -58.8>1 -.4 33.2 4.85 31.6 9.5 31.6 15.6 32.53 19.53 33.33 18.05 30.95 21.8 31.35 24.09 32.9 26.16 32.7 30.04 31.24 31.4 31.8>1 9.1 -10.7 12.65 -8 14.5 -4.2 16.77 -3 16.27 -.05 13.5 2.1 9.1 4.8 7.8 6.75 5.3 6.4>1 -11.5 26.5 -5.9 26.9 .52 25.2 2.18 22.47 .05 18.26 -4.32 15.31 -6 12.5>1 -11.4 24.3 -17.5 24.3 -17.9 25.86 -16.5 28.8 -15.6 30.4 -16.2 33.6 -18.6 36.3>1 57.2 32.5 56.86 35.9 57.62 39.9 56.33 44 55.8 49.1 53.2 50.15 51.5 46 48.7 44.5 46.35 48.05 45.8 47.8>1 54.8 32.05 53.9 30.35 50.45 30.5 48.45 35 46.6 32.6>1 52.5 85 55.03 82.92 58 82 61 69 66.5 66.6>1 51.7 94.4 56 92.9 61.6 90 66 87 69.4 86.2 71.8 82.7>1 54 107.5 57.8 108 60.4 120.4 62 129.7 66.8 123.4 72.4 126.7>1 30.9 78.9 26.45 80.35 25.3 83 25.6 85.15 24 88.3 22 90.5>1 32.5 79.5 34.2 77.6 35.5 74.6 33.9 72.2 28 69.7 24.3 67.7>1 33 92 29.9 99 26.9 100.2 28.8 104.6 29.56 106.55 30.7 111.3 30.6 114.3 32.06 118.8 31.4 121.8>1 35 98 36.06 103.8 40.6 107 40.65 110 37 110.5 34.8 113.6 36.7 117 37.8 119.1>1 32 95 22 100.8 19.9 102.1 17.96 102.6 15.1 105.8 11.55 104.9 9.8 106.5>1 -36.5 148 -36.1 146.9 -34.2 142.15 -34 140.7 -35.5 138.9>1 50.3 127.5 48.5 135.1 53.1 140.7'.split('>').map(x => { const [k, ...a] = x.split(' ').map(Number), p = []; for (let i = 0; i < a.length; i += 2) p.push([a[i], a[i + 1]]); return [k, p]; });
        return {REGION, LAND, WORLD, TONGUES, RIVERS};
    })();

    /* ═════════ 🎒 La tournée du colporteur : des villes à leur vraie place, et la meilleure tournée calculée ═════════ */
    {
        const RAD = Math.PI / 180, SPEED = {pied: 30, mule: 45, dil: 70}, W = 1000;
        const km = (a, b) => { const f = (b[0] - a[0]) * RAD / 2, l = (b[1] - a[1]) * RAD / 2, h = Math.sin(f) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(l) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); };
        const count = c => clamp(Math.round(Number(c.n) || 9), 5, 13), sig = c => [c.src, c.src === 'pays' ? c.country : '', count(c), c.seed].join('|');

        /* ── la carte : plate et à l'échelle pour un pays ou une région, toute la terre pour le monde ── */
        const mil = la => 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * la * RAD)) * 1000 / (2 * Math.PI);
        const EARTH = {k: 'm', la: 79, H: Math.round(mil(79) - mil(-57))};
        /** la vue [sud, nord, ouest, est] posée dans une carte de 1000 de large : même échelle partout */
        const view = ([s, n, w, e], lo = 620, hi = 1000) => { const m = (s + n) / 2, f = Math.max(.15, Math.cos(m * RAD)), dw = Math.max((e - w) * f, .02), dh = Math.max(n - s, .02), H = Math.round(clamp(1000 * dh / dw, lo, hi)), k = Math.min(1000 / dw, H / dh); return {k: 'e', la: m + H / 2 / k, lo: (w + e) / 2 - 500 / k / f, sx: k * f, sy: k, H}; };
        const px = (P, la, lo) => (P.k === 'm' ? [(lo + 180) / .36, mil(P.la) - mil(clamp(la, -85, 85))] : [(lo - P.lo) * P.sx, (P.la - la) * P.sy]), wide = P => (P.k === 'm' ? 40000 : 1000 / P.sy * 111.2);
        const AREA = view([44.12, 46.56, .9, 2.8], 900, 900);
        /** n villes bien séparées, dans l'ordre donné ; l'écart demandé baisse jusqu'à en trouver assez ; own : celles qui sont déjà choisies sur cette carte */
        const apart = (list, n, P, own = []) => { let best = []; for (const g of [128, 112, 98, 86, 76, 68, 62]) { const out = own.map(t => { const [x, y] = px(P, t[1], t[2]); return {t, x, y}; }); for (const t of list) { const [x, y] = px(P, t[1], t[2]); if (x < 62 || x > 938 || y < 66 || y > P.H - 56) continue; if (out.every(o => hyp(o.x - x, o.y - y) >= g && !(P.k === 'm' && W - Math.abs(o.x - x) < g / 2))) { out.push({t, x, y}); if (out.length === n) return {l: out.map(o => o.t), g}; } } if (out.length > best.length) best = out; } return {l: best.map(o => o.t), g: 62}; };
        /** la carte la plus large où n villages de l'arbre se distinguent bien ; s'il en manque, des villes connues des environs */
        const family = (places, n, R) => {
            const L = places.filter(t => Number.isFinite(t[1]) && Number.isFinite(t[2]) && Math.abs(t[1]) < 80); if (!L.length) return null; const box = l => { const a = l.map(t => t[1]), o = l.map(t => t[2]), s = Math.min(...a), N = Math.max(...a), w = Math.min(...o), e = Math.max(...o), m = Math.max((N - s) * .16, (e - w) * .1, .03); return [s - m, N + m, w - m * 1.5, e + m * 1.5]; };
            const fit = l => { const b = box(l); return b[3] - b[2] > 150 || b[1] - b[0] > 70 ? {...EARTH} : view(b, 660, 940); }; let best = null;
            for (const r of [1e5, 3000, 1400, 700, 350, 180, 90, 45, 22]) for (const o of r > 9e4 ? [L[0]] : shuf(L, R).slice(0, 14)) {
                const near = L.filter(t => km([t[1], t[2]], [o[1], o[2]]) <= r); if (near.length < Math.min(3, L.length)) continue; const P = fit(near), a = apart(shuf(near, R), n, P); if (!best || a.l.length > best.l.length) best = {P, ...a}; if (a.l.length >= n) return {P, ...a};
            }
            if (!best) best = {P: fit(L), l: L.slice(0, 1), g: 62}; if (best.l.length < n) { // pas assez de villages : on ajoute des villes connues, les plus proches
                const own = new Set(best.l.map(t => t[0])), known = [...COL.REGION, ...Object.values(COL.LAND).flatMap(x => x[2])].filter((t, i, l) => !own.has(t[0]) && l.findIndex(z => z[0] === t[0]) === i).map(t => [t[0], t[1], t[2], '']);
                const fill = (list, P) => apart(list, n, P, apart(best.l, n, P).l); if (best.P.k === 'e' && best.l.length > 2) { const a = fill(shuf(known, R), best.P); if (a.l.length >= n) return {P: best.P, ...a}; } // d'abord dans la même vue, bien réparties ; les villages de la famille restent tous
                const [la, lo] = [0, 1].map(k => best.l.reduce((q, t) => q + t[k + 1], 0) / best.l.length), all = known.sort((a, b) => km([a[1], a[2]], [la, lo]) - km([b[1], b[2]], [la, lo])), more = [];
                for (const t of all) { more.push(t); if (more.length >= 8) { const P = fit([...best.l, ...more]), a = fill(more, P); if (a.l.length >= n) return {P, ...a}; } if (more.length > 40) break; }
            }
            return best.l.length >= 5 ? best : null;
        };
        /** ce que la partie montre : la carte et ses villes [nom ou nom dans chaque langue, latitude, longitude, qui y est né] */
        const plan = (c, places, R) => {
            const n = count(c), out = {sig: sig(c), src: c.src}; if (c.src === 'monde') { const a = apart(shuf(COL.WORLD, R), n, EARTH); return {...out, P: {...EARTH}, v: a.l, g: a.g}; } if (c.src === 'pays') { const Q = COL.LAND[c.country] || COL.LAND.FR, P = view(Q[1]), a = apart(shuf(Q[2], R), n, P); return {...out, P, v: a.l, g: a.g}; }
            if (c.src === 'arbre') { const a = family(places || [], n, R); if (a) return {...out, P: a.P, v: a.l, g: a.g}; } const a = apart(shuf(COL.REGION, R), n, AREA); return {...out, P: {...AREA}, v: a.l, g: a.g, ...(c.src === 'arbre' ? {none: 1} : {})};
        };
        /** les contours vus par cette carte (TopoJSON) : [genre, x, y, x, y…] en pixels entiers ; genre 1 : le pays choisi, 0 : une autre terre, 2 : une limite de département */
        const outline = (topo, P, own = '', lines = false) => {
            const {scale: [kx, ky], translate: [tx, ty]} = topo.transform, m = 14, out = [], A = topo.arcs.map(a => { let x = 0, y = 0; return a.map(d => { x += d[0]; y += d[1]; return [y * ky + ty, x * kx + tx]; }); }), to = p => px(P, p[0], p[1]), thin = (l, tol) => { const o = []; for (const p of l) { const q = o[o.length - 1]; if (!q || hyp(p[0] - q[0], p[1] - q[1]) >= tol) o.push(p); } return o; }, flat = l => l.flatMap(p => [Math.round(p[0]), Math.round(p[1])]);
            if (lines) { for (const a of A) { let run = []; const end = () => { if (run.length > 1) out.push([2, ...flat(run)]); run = []; }; for (const p of thin(a.map(to), 2)) { if (p[0] > -40 && p[1] > -40 && p[0] < W + 40 && p[1] < P.H + 40) run.push(p); else end(); } end(); } return out; }
            const clip = l => { for (const [k, s, v] of [[0, 1, -m], [0, -1, -W - m], [1, 1, -m], [1, -1, -P.H - m]]) { const o = [], on = p => p[k] * s >= v; for (let i = 0; i < l.length; i++) { const a = l[(i + l.length - 1) % l.length], b = l[i], A1 = on(a), B1 = on(b); if (A1 !== B1) { const t = (v / s - a[k]) / (b[k] - a[k]); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } if (B1) o.push(b); } l = o; if (!l.length) break; } return l; };
            for (const g of topo.objects.z.geometries) for (const poly of g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []) for (const r of poly) {
                const l = []; for (const i of r) { const a = i < 0 ? A[~i].slice().reverse() : A[i]; l.push(...(l.length ? a.slice(1) : a)); } let turn = 0; const U = l.map((p, i) => { const d = i ? p[1] - l[i - 1][1] : 0; if (d > 180) turn -= 360; else if (d < -180) turn += 360; return [p[0], p[1] + turn]; }); // un pays à cheval sur la ligne de changement de date : d'un seul tenant, puis montré des deux côtés
                for (const shift of U.some(p => Math.abs(p[1]) > 180.01) ? [0, -360, 360] : [0]) { const q = thin(clip(U.map(p => to([p[0], p[1] + shift]))), 1.7); if (q.length < 3) continue; let area = 0; q.forEach((p, i) => { const z = q[(i + 1) % q.length]; area += p[0] * z[1] - z[0] * p[1]; }); if (Math.abs(area) > 14) out.push([own && g.properties.i === own ? 1 : 0, ...flat(q)]); }
            }
            return out;
        };

        /** la meilleure tournée, à coup sûr : on garde le plus court chemin pour chaque groupe de villes déjà vues (Held et Karp) */
        const tour = V => {
            const n = V.length, m = n - 1, N = 1 << m, D = V.map(a => V.map(b => km([a[1], a[2]], [b[1], b[2]]))), C = new Float64Array(N * m).fill(1e18), B = new Int8Array(N * m).fill(-1); for (let i = 0; i < m; i++) C[(1 << i) * m + i] = D[0][i + 1];
            for (let s = 1; s < N; s++) for (let i = 0; i < m; i++) { const d = C[s * m + i]; if (!(s >> i & 1) || d > 1e17) continue; for (let j = 0; j < m; j++) if (!(s >> j & 1)) { const t = (s | 1 << j) * m + j, z = d + D[i + 1][j + 1]; if (z < C[t]) { C[t] = z; B[t] = i; } } }
            let e = 0, bl = 1e18; for (let i = 0; i < m; i++) { const d = C[(N - 1) * m + i] + D[i + 1][0]; if (d < bl) { bl = d; e = i; } } const r = []; let s = N - 1; while (e >= 0) { r.push(e + 1); const q = B[s * m + e]; s ^= 1 << e; e = q; } return {o: [0, ...r.reverse()], l: bl};
        };
        const dist = (s, i, j) => km([s.v[i][1], s.v[i][2]], [s.v[j][1], s.v[j][2]]), full = s => s.T.length === s.v.length, loop = (s, L) => (L.length > 1 && L.length === s.v.length ? [...L, L[0]] : L), len = (s, L) => { const l = loop(s, L); let d = 0; for (let i = 1; i < l.length; i++) d += dist(s, l[i - 1], l[i]); return d; };
        const perfect = s => full(s) && len(s, s.T) <= s.best.l * 1.000001, more = s => (len(s, s.T) / s.best.l - 1) * 100, name = (s, i) => { const x = s.v[i][0]; return Array.isArray(x) ? x[Math.max(0, COL.TONGUES.indexOf(String(root.LCNDA_I18N?.lang || 'fr').slice(0, 2)))] || x[0] : x; }, num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '), days = (d, c) => Math.max(1, Math.ceil(d / (SPEED[c.go] || 30) - 1e-9));

        /* ── les chemins : droit, en pointillés (le même, tracé autrement) ou sinueux ; sur la carte du monde, un chemin peut sortir d'un côté et rentrer de l'autre ── */
        const at = (s, i) => px(s.P, s.v[i][1], s.v[i][2]).map(Math.round);
        const trace = (s, c, i, j) => {
            const a = at(s, i), b = at(s, j), d = a[0] - b[0], pairs = s.P.k === 'm' && Math.abs(d) > 500 ? (d < 0 ? [[a, [b[0] - W, b[1]]], [[a[0] + W, a[1]], b]] : [[a, [b[0] + W, b[1]]], [[a[0] - W, a[1]], b]]) : [[a, b]]; if (c.trail !== 'sinueux') return pairs;
            const R = rng(Math.min(i, j) * 97 + Math.max(i, j) * 7 + 3), f = R() * 6, w = 1.2 + R() * 1.1, up = i < j ? 1 : -1; return pairs.map(([p, q]) => { const x = q[0] - p[0], y = q[1] - p[1], l = hyp(x, y) || 1, A = Math.min(24, l * .1) * up; return Array.from({length: 25}, (_, k) => { const t = k / 24, u = i < j ? t : 1 - t, o = Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * w * u + f) * A; return [p[0] + x * t - y / l * o, p[1] + y * t + x / l * o]; }); });
        };


        const GO = {pied: ['À pied, cette tournée demande un jour.', 'À pied, cette tournée demande {n} jours.'], mule: ['Avec une mule, cette tournée demande un jour.', 'Avec une mule, cette tournée demande {n} jours.'], dil: ['En diligence, cette tournée demande un jour.', 'En diligence, cette tournée demande {n} jours.']};
        API.colporteur = {
            size(c) { const p = c.prep; return [W, p && p.sig === sig(c) && p.P ? p.P.H : c.src === 'monde' ? EARTH.H : c.src === 'pays' ? view((COL.LAND[c.country] || COL.LAND.FR)[1]).H : AREA.H]; },
            create(c, X) { const p = c.prep && c.prep.sig === sig(c) && c.prep.v ? c.prep : plan(c, [], X.rand), v = copy(p.v), t = tour(v), s = {sig: sig(c), P: copy(p.P), v, z: clamp(Math.round((p.g || 90) / 96 * 100) / 100, .72, 1) * (p.P.k === 'm' ? .82 : 1), T: [], best: {o: t.o, l: Math.round(t.l * 1000) / 1000}, seen: 0, over: false, turn: 0, n: 0}; if (p.none) s.none = 1; return s; },
            legal(s) { if (s.over) return []; if (full(s)) return [{t: s.T[s.T.length - 1]}, {f: 1}]; return s.v.map((_, i) => i).filter(i => !s.T.includes(i)).map(t => ({t})); },
            play(s, m, c) {
                s.n++; if (m.f) { s.seen = 1; s.over = true; return {anim: c.walk ? {ms: 4600} : null, snd: 'roule', say: null}; } if (m.c) { s.T = []; return {anim: null, snd: 'prise', say: null}; }
                const k = s.T.indexOf(m.t); if (k >= 0) { s.T = k === s.T.length - 1 ? s.T.slice(0, -1) : s.T.slice(0, k + 1); return {anim: null, snd: 'prise', say: null}; } s.T.push(m.t); if (perfect(s)) s.over = true;
                return {anim: c.walk && s.T.length > 1 ? {ms: full(s) ? 1500 : 750} : null, snd: s.over ? 'gagne' : 'pose', say: null};
            },
            result(s) { const d = num(s.best.l); return s.seen ? {win: [], draw: false, pts: [0], text: full(s) ? ['La meilleure tournée fait {km} km. La tienne en faisait {n}.', {km: d, n: num(len(s, s.T))}] : ['La meilleure tournée fait {km} km.', {km: d}]} : {win: [0], draw: false, pts: [s.v.length], text: ['Parfait : {km} km, c’est la tournée la plus courte !', {km: d}]}; },
            score: s => `${num(len(s, s.seen ? s.best.o : s.T))} km`,
            best: s => (s.seen || !perfect(s) ? null : {v: s.v.length, label: ['La tournée la plus courte entre {n} villes', {n: s.v.length}]}),
            status(s) { const k = s.v.length, n = s.T.length, d = num(len(s, s.T)); if (!n) return 'Touche la ville de départ.'; if (n === 1) return ['Une ville sur {k}. Touche la ville suivante.', {k}]; if (n < k) return ['{n} villes sur {k}, {km} km. Touche la ville suivante.', {n, k, km: d}]; const p = Math.round(more(s)); return p < 1 ? ['Ta tournée fait {km} km : moins de 1 % de plus que la meilleure. Touche une ville pour reprendre à partir d’elle.', {km: d}] : ['Ta tournée fait {km} km : {p} % de plus que la meilleure. Touche une ville pour reprendre à partir d’elle.', {km: d, p}]; },
            /** le nombre de jours, en une phrase */
            time(s, c) { const L = s.seen ? s.best.o : s.T; if (L.length < 2) return null; const n = days(len(s, L), c), t = GO[c.go] || GO.pied; return n === 1 ? t[0] : [t[1], {n: num(n)}]; },
            tell(s, m) { if (m.f) return 'regarde la meilleure tournée'; if (m.c) return 'recommence la tournée'; return s.T.includes(m.t) ? 'revient en arrière' : ['passe par {name}', {name: name(s, m.t)}]; },
            points(s) {
                if (s.over) return []; const last = s.T[s.T.length - 1], out = s.v.map((_, i) => { const [x, y] = at(s, i), w = {name: name(s, i)}, on = s.T.includes(i); return {id: `t${i}`, x, y, r: 30, k: i === last ? 'sel' : 'pick', label: !s.T.length ? ['Ville de départ : {name}', w] : i === last ? ['Enlever la dernière ville : {name}', w] : on ? ['Reprendre la tournée après {name}', w] : ['Ville suivante : {name}', w]}; });
                if (s.T.length) out.push({id: 'new', k: 'btn', label: '↻ Recommencer'}); out.push({id: 'best', k: 'btn', label: '🏁 La meilleure tournée'}); return out;
            },
            tap(s, c, id) { if (id === 'new') return {move: {c: 1}}; if (id === 'best') return {move: {f: 1}}; return {move: {t: Number(String(id).slice(1))}}; },
            COL, km, tour, plan, outline, view, sig, len, more, perfect, name, trace, wide, count,
        };
        /* ═════ LE DESSIN, à part : la règle au-dessus n’en a pas besoin (seuls « points » et le doigt partagent avec lui la place des choses).
         * Une carte au trait : la terre blanche, l'eau bleu pâle, les villes en petits carrés (avec leur rang quand on y est passé), le chemin en bleu, le colporteur : un pion et son ballot. ═════ */
        /** le début d'un chemin, jusqu'à la part k ; sa longueur */
        const part = (l, k) => { if (k >= 1) return l; const D = l.slice(1).map((p, i) => hyp(p[0] - l[i][0], p[1] - l[i][1])); let r = D.reduce((a, b) => a + b, 0) * Math.max(0, k); const o = [l[0]]; for (let i = 0; i < D.length; i++) { if (r >= D[i]) { o.push(l[i + 1]); r -= D[i]; } else { const t = D[i] ? r / D[i] : 0; o.push([l[i][0] + (l[i + 1][0] - l[i][0]) * t, l[i][1] + (l[i + 1][1] - l[i][1]) * t]); break; } } return o; };
        const plen = l => l.slice(1).reduce((a, p, i) => a + hyp(p[0] - l[i][0], p[1] - l[i][1]), 0);
        /** le tour L jusqu'à la part k : les morceaux de chemin, et où est le marcheur (d : vers la droite, 1, ou la gauche, −1) */
        const walkTo = (s, c, L, k) => { const legs = L.slice(1).map((v, i) => trace(s, c, L[i], v)), T = legs.map(l => plen(l[0])), all = T.reduce((a, b) => a + b, 0); let r = all * k; const out = []; let me = []; for (let i = 0; i < legs.length; i++) { const q = T[i] ? clamp(r / T[i], 0, 1) : 1; r -= T[i]; const cut = legs[i].map(l => part(l, q)); out.push(...cut); me = cut.map(l => { const p = l[l.length - 1], z = legs[i][0]; return [p[0], p[1], z[z.length - 1][0] >= z[0][0] ? 1 : -1]; }); if (q < 1) break; } return {out, me}; };
        const road = (D, g, L, color, c) => { for (const l of L) if (l.length > 1) D.line(g, l, {w: 10, color, dash: c.trail === 'pointille' ? [18, 11] : null}); };
        /* le cadre de la carte dans la feuille : son trait et son ombre tiennent dedans */
        const FR = P => [6, 6, W - 24, P.H - 24];
        /** ce que deux rectangles [x0, y0, x1, y1] ont en commun */
        const lap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
        /** où écrire le nom de chaque ville : dessous, à côté ou dessus, là où il ne gêne pas et où l'on voit de quelle ville il parle ; box : les villes */
        const names = (g, s, c, v) => {
            const {D} = v, z = s.z, F = 27 * z * (v.big ? 1.2 : 1), A = s.v.map((_, i) => at(s, i)), box = A.map(([x, y]) => [x - 23 * z, y - 23 * z, x + 23 * z, y + 23 * z]), h = F * (c.days ? 2 : 1.16), out = []; g.save(); g.font = `800 ${F}px ${D.F}`;
            const S = A.map((_, i) => { const w = g.measureText(name(s, i)).width, k = Math.min(1, 230 * z / w); return {w: w * k + 10, F: F * k * (k < 1 ? .985 : 1)}; }); g.restore();
            for (let r = 0; r < 4; r++) for (const [i, [x, y]] of A.entries()) {
                const {w, F: f} = S[i], u = y + 25 * z + h / 2, o = y - 25 * z - h / 2; let best = null;
                for (const [j, [a, b]] of [[x, u], [x + 28 * z + w / 2, y], [x - 28 * z - w / 2, y], [x, o], [x + w * .34, u], [x - w * .34, u], [x + w * .34, o], [x - w * .34, o]].entries()) {
                    const cx = clamp(a, w / 2 + 16, W - w / 2 - 34), cy = clamp(b, h / 2 + 14, s.P.H - h / 2 - 30), q = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; let sc = j * 4 + (Math.abs(cx - a) + Math.abs(cy - b)) * 4;
                    for (const [m, [ax, ay]] of A.entries()) { sc += lap(q, box[m]) * 3; if (m === i) continue; if (out[m]) sc += lap(q, out[m].q) * 2; const d = hyp(Math.max(q[0] - ax, 0, ax - q[2]), Math.max(q[1] - ay, 0, ay - q[3])); if (d < 42 * z) sc += (42 * z - d) * 12; }
                    if (!best || sc < best.sc) best = {sc, q, x: cx, y: cy - (c.days ? F * .5 : 0), F: f, dy: !c.days ? 0 : b === y ? F * .5 : b < y ? F : 0};
                } out[i] = best;
            }
            return {F, out, box};
        };
        const ground = (g, s, c, v) => {
            const {D} = v, C = D.C, {P} = s, H = P.H, F = FR(P), line = c.map === 'trait', dash = c.map === 'pointille' ? [9, 8] : null, geo = (c.prep && c.prep.sig === s.sig && c.prep.geo) || [], land = c.earth || C.paper, sea = c.water || (line ? C.paper : C.pale), busy = s.v.map((_, i) => at(s, i));
            const rings = geo.filter(r => r[0] < 2).map(r => { const p = []; for (let i = 1; i < r.length; i += 2) p.push([r[i], r[i + 1]]); return [r[0], p]; }), dry = (x, y) => { let on = !rings.length; for (const [, p] of rings) if (inside(p, x, y)) on = !on; return on; }, path = l => { g.beginPath(); for (const [, p] of l) { p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); } };
            D.box(g, ...F, {lw: 6, shadow: 14, fill: rings.length ? sea : land}); g.save(); g.beginPath(); g.rect(...F); g.clip(); g.lineJoin = 'round';
            if (rings.length) { g.fillStyle = land; path(rings); g.fill('evenodd'); if (c.src === 'pays' && !c.earth) { path(rings.filter(r => !r[0])); g.fillStyle = line ? C.paper : C.mid; g.fill('evenodd'); } }
            // les fleuves : un trait bleu pâle, seulement sur la terre
            const far = wide(P), lvl = far > 5000 ? 1 : far > 700 ? 2 : far > 60 ? 3 : 0, rivers = () => { g.save(); if (rings.length) { path(rings); g.clip('evenodd'); } for (const [k, r] of COL.RIVERS) if (k <= lvl && !(lvl === 1 && P.k !== 'm' && k > 1)) D.line(g, r.map(q => px(P, q[0], q[1])), {w: P.k === 'm' ? 3 : line ? 5 : 7, color: c.water || (line ? C.mid : C.pale)}); g.restore(); }; rivers();
            const draw = (l, color, w) => { path(l); g.strokeStyle = color; g.lineWidth = w * C.k; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); }, own = rings.filter(r => r[0]); if (own.length) { draw(rings.filter(r => !r[0]), C.grey, 2.5); draw(own, C.line, 4.5); } else if (rings.length) { draw(rings, C.line, P.k === 'm' ? 4.5 : 7); path(rings); g.fillStyle = land; g.fill('evenodd'); draw(rings, C.mid, P.k === 'm' ? 1.3 : 2); rivers(); }
            for (const r of geo) if (r[0] === 2) { const p = []; for (let i = 1; i < r.length; i += 2) p.push([r[i], r[i + 1]]); D.line(g, p, {w: 2.5, color: C.mid, dash}); }
            // une ville sur une île trop petite pour la carte : un carré de terre sous elle
            for (const [x, y] of busy) if (!dry(x, y) && ![[14, 0], [-14, 0], [0, 14], [0, -14]].some(d => dry(x + d[0], y + d[1]))) D.box(g, x - 30 * s.z, y - 30 * s.z, 60 * s.z, 60 * s.z, {fill: land, lw: 2.5});
            // le nord et l'échelle : seulement là où rien ne les gêne
            const N = names(g, s, c, v), taken = [...N.box, ...N.out.map(o => o.q)], free = b => b[0] > 14 && b[1] > 14 && b[2] < W - 32 && b[3] < H - 32 && !taken.some(q => b[0] < q[2] + 6 && b[2] > q[0] - 6 && b[1] < q[3] + 6 && b[3] > q[1] - 6);
            const corner = (w, h) => { for (const [x, y] of [[28, H - 34 - h], [W - 34 - w, H - 34 - h], [W - 34 - w, 24], [28, 24]]) if (free([x, y, x + w, y + h])) { taken.push([x, y, x + w, y + h]); return [x, y]; } return null; };
            const n = corner(44, 84); if (n) { const [x, y] = [n[0] + 22, n[1]]; D.txt(g, 'N', x, y + 14, 28); D.outline(g, q => { q.moveTo(x, y + 32); q.lineTo(x + 18, y + 82); q.lineTo(x, y + 70); q.lineTo(x - 18, y + 82); q.closePath(); }, {fill: C.ink, lw: 2}); }
            if (P.k !== 'm') { const one = P.sy / 111.2, m = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].filter(q => q * one <= 220).pop() || 1, l = m * one, t = `${num(m)} km`, w = Math.max(l, 96), q = corner(w, 56); if (q) { const x = q[0] + (w - l) / 2, y = q[1] + 46; D.txt(g, t, q[0] + w / 2, y - 28, 26); D.line(g, [[x, y - 11], [x, y], [x + l, y], [x + l, y - 11]], {w: 5}); } }
            g.restore(); D.box(g, ...F, {lw: 6, fill: ''});
        };

        /* ── le colporteur : un pion et son ballot ; avec sa mule, ou en diligence. (x, y) : au sol ; d : vers la droite (1) ou la gauche (−1) ── */
        const pack = (D, g, x, y, q) => { D.box(g, x - q, y - q, 2 * q, 2 * q, {lw: 3}); D.line(g, [[x, y - q], [x, y + q]], {w: 3}); D.line(g, [[x - q, y], [x + q, y]], {w: 3}); };
        const pedlar = (D, g, x, y, go, d, z, col) => {
            const C = D.C, B = (a, b, w, h, fill, lw = 3) => D.box(g, a, b, w, h, {fill, lw}), K = C.ink, wheel = a => D.outline(g, q => q.arc(a, -12, 11, 0, 7), {lw: 5}); g.save(); g.translate(x, y); g.scale(d * z, z);
            if (go === 'mule') { for (const a of [-20, -9, 9, 20]) B(a - 3, -20, 6, 20, K, 1); B(-25, -42, 50, 24, K, 1); B(17, -62, 14, 30, K, 1); B(19, -64, 27, 14, K, 1); B(20, -76, 5, 14, K, 1); B(28, -76, 5, 14, K, 1); pack(D, g, -4, -52, 12); }
            else if (go === 'dil') { B(-46, -58, 74, 40, col); B(28, -40, 20, 22, K, 2); for (const a of [-38, -15, 8]) B(a, -51, 15, 15, C.paper); D.line(g, [[48, -24], [66, -24]], {w: 5}); wheel(-28); wheel(26); pack(D, g, -30, -68, 9); D.pawn(g, 38, -52, 12, {color: col, depth: 0}); }
            else { D.pawn(g, 0, -20, 20, {color: col, ring: true, depth: 4}); pack(D, g, -20, -36, 11); } g.restore();
        };
        API.colporteur.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, pr = v.print, H = s.P.H, z = s.z, mv = v.m && v.prev && v.t < 1, last = s.T[s.T.length - 1], me = v.colors[0] || D.PLAYERS[0], F = FR(s.P), win = s.over && !s.seen && !mv, col = s.seen || win ? C.ok : c.path || C.blue; let walker = null;
            v.cache(`carte.${s.sig}.${s.v.map(t => t[1]).join()}`, h => ground(h, s, c, v)); g.save(); g.beginPath(); g.rect(F[0] + 3, F[1] + 3, F[2] - 6, F[3] - 6); g.clip();
            if (s.seen) { if (s.T.length > 1) for (const l of walkTo(s, c, loop(s, s.T), 1).out) D.line(g, l, {w: 4, color: C.grey, dash: [6, 8]}); const q = walkTo(s, c, [...s.best.o, s.best.o[0]], mv && v.m.f ? v.t : 1); road(D, g, q.out, col, c); if (mv && v.m.f) walker = q.me; }
            else if (s.T.length > 1) { const grow = mv && v.m.t != null && s.T.length > v.prev.T.length, L = loop(s, s.T), k = grow ? v.prev.T.length - 1 : L.length - 1, q0 = walkTo(s, c, L.slice(0, k + 1), 1), q = grow ? walkTo(s, c, L.slice(k), v.t) : {out: [], me: []}; road(D, g, [...(k ? q0.out : []), ...q.out], col, c); if (grow) walker = q.me; }
            g.restore(); const N = names(g, s, c, v), L = s.seen ? [...s.best.o, s.best.o[0]] : loop(s, s.T), rank = i => (walker && !s.seen && i === last && s.T.length < s.v.length ? -1 : (s.seen ? s.best.o : s.T).indexOf(i)), upTo = i => { let d = 0; for (let k = 1; k <= i; k++) d += dist(s, L[k - 1], L[k]); return d; };
            // les villes : un carré blanc ; un carré plein et son rang quand on y est passé
            for (let i = 0; i < s.v.length; i++) { const [x, y] = at(s, i), r = rank(i), q = (r < 0 ? 12 : 19) * z; D.box(g, x - q, y - q, 2 * q, 2 * q, {fill: r < 0 ? C.paper : col, lw: 4.5 * z}); if (r >= 0) D.txt(g, String(r + 1), x, y + 1, r > 8 ? 22 * z : 25 * z, {c: D.ink(col)}); }
            if (c.names !== false) for (const [i, o] of N.out.entries()) D.txt(g, name(s, i), o.x, o.y + (rank(i) < 0 ? o.dy : 0), o.F, {h: C.paper, hw: 7}); if (c.days) for (const [i, o] of N.out.entries()) { const r = rank(i); if (r < 0) continue; const home = r === 0 && L.length > s.v.length; D.txt(g, v.T('Jour {n}', {n: num(days(home ? upTo(L.length - 1) : r ? upTo(r) : 0, c))}), o.x, o.y + (c.names === false ? N.F * .5 : N.F), N.F * .82, {c: C.grey, h: C.paper, hw: 7}); }
            // la longueur de chaque étape, là où elle ne cache rien
            const put = [], busy = [...N.box, ...(c.names === false ? [] : N.out.map(x => x.q))]; if (c.km !== false && !(mv && v.m.f)) { const ks = v.size(22); for (let i = 1; i < L.length; i++) { if (walker && i >= v.prev.T.length) break; const t = num(dist(s, L[i - 1], L[i])), w = t.length * ks * .62 + ks * .9, h = ks * 1.4; let best = null; for (const q of trace(s, c, L[i - 1], L[i])) for (const k of [.5, .42, .58, .34, .66, .27, .73]) for (const e of [0, 1, -1, 2, -2]) { const o = part(q, k), u = o[o.length - 1], w0 = o[o.length - 2] || u, a = hyp(u[0] - w0[0], u[1] - w0[1]) || 1, px0 = u[0] - (u[1] - w0[1]) / a * e * h * .95, x = clamp(px0, 18 + w / 2, W - 36 - w / 2), y = clamp(u[1] + (u[0] - w0[0]) / a * e * h * .95, 18 + h / 2, H - 36 - h / 2), b = [x - w / 2, y - h / 2, x + w / 2, y + h / 2], sc = [...busy, ...put, ...put].reduce((n, r) => n + lap(b, r), 0) + Math.abs(k - .5) * 60 + Math.abs(e) * 30 + Math.abs(x - px0) * 9; if (!best || sc < best[0]) best = [sc, x, y, b]; } put.push(best[3]); D.tag(g, t, best[1], best[2], ks, {fill: C.paper, c: C.ink, line: col, lw: 3}); } }
            if (win) { const [x, y] = at(s, s.T[0]); badge(D, g, x + 22 * z, y - 24 * z, 14 * z, true); }
            if (pr) return; if (walker) { if (c.walk) for (const [x, y, d] of walker) pedlar(D, g, x, y + 4, c.go, d, z, me); return; } if (last == null || s.over) return;
            // il attend près de sa ville : au-dessus, ou à côté si un nom est là
            const [x, y] = at(s, last), w = {mule: 46, dil: 66}[c.go] * z || 32 * z, ox = clamp(x, 18 + w, W - 36 - w), wait = [[ox, y - 27 * z], [x + w + 27 * z, y + 24 * z], [x - w - 27 * z, y + 24 * z], [x - w - 6 * z, y - 30 * z], [x + w + 6 * z, y - 30 * z], [ox, y + 104 * z]].map(([a, b], i) => { const q = [a - w, b - 72 * z, a + w, b]; return [[...busy, ...put].reduce((n, r) => n + lap(q, r), 0) + i * 5 + (q[0] < 14 || q[1] < 14 || q[2] > W - 32 || q[3] > H - 32 ? 9e3 : 0), a, b]; }).sort((a, b) => a[0] - b[0])[0]; D.mark(g, x, y, 25 * z, 'sel', true); pedlar(D, g, wait[1], wait[2], c.go, x > W - 90 ? -1 : 1, z * .92, me);
        };
    }

    if (node) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
