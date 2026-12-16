/**
 * ✨ Trésors — lot 25 (3/4), avec les aides de heritage-tresors-lot25.js (ext.L25). Des jeux à imprimer (et à l'écran) :
 * 🌀 le labyrinthe de l'arbre (de toi à un ancêtre), ✏️ relie les points (la silhouette d'une maison ou d'un village, tirée d'une
 * photo de l'app, calculée ici même), ♟ les pions-portraits (le plateau et les pions à imprimer ; à l'écran, on les déplace librement),
 * 🧩 le taquin d'un portrait, 🎲 les dés à raconter (métier, lieu, objet), 🐦 la cocotte en papier des questions, 🔮 le tour de magie des âges.
 * Proches, mais différents (pas refaits) : 🌀 le labyrinthe, ♟ les échecs et ⛀ les dames des Jeux de la famille (avec leurs règles).
 * Règles : comme le lot (H.play dans les jeux, H.safe dans ce qui s'imprime ; la photo choisie sur l'ordinateur reste dans le
 * navigateur, rien n'est envoyé ; consultation : lecture seule ; réglages sous « genealogie-tresors-lot25 »).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, Y = () => ext.L24, X = ext.L25, A = () => window.LCNDA_APP;
    if (!X) return;
    const {i18n, esc, N} = X;

    /* ═════════ 🌀 2. Le labyrinthe de l'arbre ═════════ */
    /** un labyrinthe parfait (graine) : cells[r][c] = {n, e, s, w} (true = mur) */
    X.maze = (cols, rows, R) => { const cells = Array.from({length: rows}, () => Array.from({length: cols}, () => ({n: true, e: true, s: true, w: true, v: false}))), st = [[rows - 1, Math.floor(cols / 2)]];
        cells[st[0][0]][st[0][1]].v = true; const D = [['n', -1, 0, 's'], ['s', 1, 0, 'n'], ['e', 0, 1, 'w'], ['w', 0, -1, 'e']];
        while (st.length) { const [r, c] = st[st.length - 1], nb = D.filter(([, dr, dc]) => cells[r + dr]?.[c + dc] && !cells[r + dr][c + dc].v);
            if (!nb.length) { st.pop(); continue; } const [d, dr, dc, o] = nb[Math.floor(R() * nb.length)]; cells[r][c][d] = false; cells[r + dr][c + dc][o] = false; cells[r + dr][c + dc].v = true; st.push([r + dr, c + dc]); }
        return cells; };
    X.mazePath = (cells, from, to) => { const key = ([r, c]) => r * 1000 + c, prev = new Map([[key(from), null]]), q = [from];
        while (q.length) { const [r, c] = q.shift(); if (r === to[0] && c === to[1]) break; const m = cells[r][c];
            [['n', -1, 0], ['s', 1, 0], ['e', 0, 1], ['w', 0, -1]].forEach(([d, dr, dc]) => { const nx = [r + dr, c + dc]; if (!m[d] && !prev.has(key(nx))) { prev.set(key(nx), [r, c]); q.push(nx); } }); }
        const out = []; let cur = to; while (cur) { out.unshift(cur); cur = prev.get(key(cur)); } return out; };
    /** de la personne de départ à un ancêtre (numéro sosa) : la suite des personnes */
    X.chain = (tr, root, sosa) => { const bits = sosa.toString(2).slice(1), out = [root]; let p = root; for (const b of bits) { p = tr.byId.get(b === '0' ? p?.father : p?.mother); out.push(p || null); } return out; };
    const GEN = [N('ton parent'), N('ton grand-parent'), N('ton arrière-grand-parent'), N('ton arrière-arrière-grand-parent'), N('ton ancêtre')];
    async function renderMaze(host, T) {
        X.host(host); const tr = await T.tree(), st = T.start(tr);
        const anc = st ? X.tree(T, tr, st, 6).filter(a => a.gen >= 2 && H().safe(a.p)) : [];
        if (!anc.length) { host.innerHTML = T.empty(i18n('Il faut des grands-parents disparus dans l’arbre (à partir de la personne de départ).'), {icon: '🌀'}); return; }
        let seed = X.seed();
        const def = anc.slice().sort((a, b) => b.gen - a.gen)[Math.min(2, anc.length - 1)];
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un labyrinthe à imprimer : l’entrée, c’est toi ; la sortie, un ancêtre. Sur le bon chemin, on croise les générations dans l’ordre (parents, grands-parents…). La solution est sur la deuxième page.'))}</p>`,
            primary: {label: i18n('🔄 Un autre labyrinthe'), attrs: 'data-mz-new', run: () => { seed = X.seed() + 1; c.redraw(); }},
            controls: `<label>${esc(i18n('L’ancêtre à rejoindre'))}<select name="anc">${anc.sort((a, b) => a.gen - b.gen || a.sosa - b.sosa).map(a => `<option value="${a.sosa}" ${a === def ? 'selected' : ''}>${esc(`${T.name(a.p)} (${i18n('{n} générations', {n: String(a.gen)})})`)}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('size', [['s', i18n('Petit')], ['m', i18n('Moyen')], ['l', i18n('Grand')]], 'm')}</div>
                ${X.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}`,
            draw: form => {
                const sosa = Number(form.elements.anc.value) || def.sosa, a = anc.find(z => z.sosa === sosa) || def, chain = X.chain(tr, st, sosa), ink = X.color(form, 'ink', '#1f4e9a');
                const [cols, rows] = {s: [9, 11], m: [13, 16], l: [18, 22]}[H().segVal(form, 'size') || 'm'], R = T.rng(seed + sosa), cells = X.maze(cols, rows, R), cs = Math.min(180 / cols, 196 / rows), ox = 105 - cols * cs / 2, oy = 56, r = H().r, x = H().x;
                const from = [rows - 1, Math.floor(cols / 2)], to = [0, Math.floor(cols / 2)], path = X.mazePath(cells, from, to);
                cells[to[0]][to[1]].n = false; cells[from[0]][from[1]].s = false;
                let walls = ''; cells.forEach((row, i) => row.forEach((m, j) => { const X0 = ox + j * cs, Y0 = oy + i * cs;
                    if (m.n) walls += `M${r(X0)},${r(Y0)}h${r(cs)}`; if (m.w) walls += `M${r(X0)},${r(Y0)}v${r(cs)}`; if (i === rows - 1 && m.s) walls += `M${r(X0)},${r(Y0 + cs)}h${r(cs)}`; if (j === cols - 1 && m.e) walls += `M${r(X0 + cs)},${r(Y0)}v${r(cs)}`; }));
                const mid = chain.slice(1, -1), stones = mid.map((p, k) => ({p, at: path[Math.round(((k + 1) / (mid.length + 1)) * (path.length - 1))]}));
                const ctr = ([i, j]) => [r(ox + (j + 0.5) * cs), r(oy + (i + 0.5) * cs)];
                const page = sol => { let s = `<text x="105" y="16" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">${x(i18n('Le labyrinthe de l’arbre'))}</text>
                    <text x="105" y="23" text-anchor="middle" font-size="3.8">${x(i18n('Retrouve le chemin jusqu’à {name}, en passant par chaque génération !', {name: T.name(a.p)}))}</text>
                    ${H().face(T, a.p, 96, 26, 18, 22)}<text x="${r(105 + 12)}" y="40" font-size="4" font-weight="700">${x(T.name(a.p))}</text><text x="${r(105 + 12)}" y="45" font-size="3.2" fill="#555">${x(T.life(a.p))}</text>`;
                    if (sol) s += `<polyline points="${path.map(ctr).map(p => p.join(',')).join(' ')}" fill="none" stroke="#d00" stroke-width="${r(cs * 0.25)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>`;
                    s += `<path d="${walls}" stroke="${ink}" stroke-width="${r(Math.max(0.6, cs * 0.12))}" stroke-linecap="square" fill="none"/>`;
                    stones.forEach(({p, at}, k) => { const [cx, cy] = ctr(at); s += `<circle cx="${cx}" cy="${cy}" r="${r(cs * 0.36)}" fill="#fff6c8" stroke="#8a6b3a" stroke-width="0.3"/><text x="${cx}" y="${r(cy + cs * 0.14)}" text-anchor="middle" font-size="${r(cs * 0.36)}" font-weight="700">${k + 1}</text>`; });
                    const [ex, ey] = ctr(from); s += `<text x="${ex}" y="${r(oy + rows * cs + 7)}" text-anchor="middle" font-size="5" font-weight="700" fill="${ink}">${x(i18n('Toi'))} ↑</text>`;
                    s += H().lines(16, r(oy + rows * cs + 15), stones.map(({p}, k) => `${k + 1}. ${p && H().safe(p) ? T.name(p) : '?'} (${i18n(GEN[Math.min(k, GEN.length - 1)])})`), 3.4, 1.3);
                    return H().a4(s); };
                return {pages: [page(false), page(true)], title: i18n('Le labyrinthe de l’arbre'), name: 'labyrinthe-arbre'};
            }});
        X.setup(c.form, 'labyrinthe-arbre');
    }
    F.push({key: 'labyrinthe-arbre', group: 'jouer', icon: '🌀', title: 'Le labyrinthe de l’arbre', desc: 'Un labyrinthe à imprimer : l’entrée, c’est toi ; la sortie, un ancêtre. Sur le bon chemin, on croise chaque génération dans l’ordre. Avec la solution.', render: renderMaze});
    ext.tresorRelated['labyrinthe-arbre'] = [[i18n('🌀 Le labyrinthe à l’écran (Jeux)'), () => A().setModule('jeu')]];

    /* ═════════ ✏️ 3. Relie les points : la silhouette de la maison ou du village ═════════ */
    const SAMPLES = {maison: [N('Une maison (dessin)'), [[0, 100], [0, 52], [-6, 52], [40, 12], [52, 22], [52, 6], [62, 6], [62, 31], [86, 52], [80, 52], [80, 100], [52, 100], [52, 72], [32, 72], [32, 100]]],
        village: [N('Un village (dessin)'), [[0, 100], [0, 70], [14, 56], [28, 70], [28, 60], [46, 40], [64, 60], [64, 30], [70, 24], [76, 30], [76, 62], [94, 48], [112, 62], [112, 74], [124, 66], [136, 74], [136, 100]]]};
    /** le contour principal d'une image (seuil d'Otsu, plus grande tache, contour de Moore), N points espacés régulièrement */
    X.contour = async (src, n) => { const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
        const k = 200 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1), w = Math.max(8, Math.round((img.naturalWidth || 1) * k)), h = Math.max(8, Math.round((img.naturalHeight || 1) * k)), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const g = cv.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h), hist = new Array(256).fill(0);
        for (let i = 0; i < w * h; i++) { const v = Math.round(0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]); L[i] = d[i * 4 + 3] < 30 ? 255 : v; hist[Math.round(L[i])]++; }
        let sum = 0; hist.forEach((c, i) => { sum += i * c; }); let sB = 0, wB = 0, best = 0, th = 128; for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = w * h - wB; if (!wF) break; sB += t * hist[t]; const m1 = sB / wB, m2 = (sum - sB) / wF, v = wB * wF * (m1 - m2) ** 2; if (v > best) { best = v; th = t; } }
        const dark = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) dark[i] = L[i] <= th ? 1 : 0;
        let border = 0, bd = 0; for (let x = 0; x < w; x++) { border += 2; bd += dark[x] + dark[(h - 1) * w + x]; } for (let y = 0; y < h; y++) { border += 2; bd += dark[y * w] + dark[y * w + w - 1]; }
        const fgv = bd / border > 0.5 ? 0 : 1, lab = new Int32Array(w * h).fill(-1); let bestC = -1, bestN = 0;
        for (let i = 0; i < w * h; i++) { if (dark[i] !== fgv || lab[i] >= 0) continue; const q = [i]; lab[i] = i; let cnt = 0, touch = false;
            while (q.length) { const j = q.pop(); cnt++; const x = j % w, y = (j - x) / w; if (!x || !y || x === w - 1 || y === h - 1) touch = true; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const X2 = x + dx, Y2 = y + dy; if (X2 < 0 || Y2 < 0 || X2 >= w || Y2 >= h) return; const z = Y2 * w + X2; if (dark[z] === fgv && lab[z] < 0) { lab[z] = i; q.push(z); } }); }
            const score = cnt * (touch ? 0.6 : 1); if (score > bestN) { bestN = score; bestC = i; } }
        if (bestC < 0 || bestN < 30) return null;
        const inS = (x, y) => x >= 0 && y >= 0 && x < w && y < h && lab[y * w + x] === bestC; let s0 = -1; for (let i = 0; i < w * h && s0 < 0; i++) if (lab[i] === bestC) s0 = i;
        const M8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], pts = []; let cx = s0 % w, cy = (s0 - cx) / w, dir = 7, guard = 0; const sx = cx, sy = cy;
        do { pts.push([cx, cy]); let found = false; for (let k2 = 0; k2 < 8; k2++) { const di = (dir + 6 + k2) % 8, nx = cx + M8[di][0], ny = cy + M8[di][1]; if (inS(nx, ny)) { cx = nx; cy = ny; dir = di; found = true; break; } } if (!found) break; } while ((cx !== sx || cy !== sy) && ++guard < 20000);
        return X.resample(pts, n); };
    X.resample = (pts, n) => { if (pts.length < 3) return pts; const cl = [...pts, pts[0]], seg = []; let tot = 0; for (let i = 1; i < cl.length; i++) { const l = Math.hypot(cl[i][0] - cl[i - 1][0], cl[i][1] - cl[i - 1][1]); seg.push(l); tot += l; }
        const out = []; let i = 0, acc = 0; for (let k = 0; k < n; k++) { const want = (k / n) * tot; while (i < seg.length - 1 && acc + seg[i] < want) { acc += seg[i]; i++; } const t = seg[i] ? (want - acc) / seg[i] : 0; out.push([cl[i][0] + (cl[i + 1][0] - cl[i][0]) * t, cl[i][1] + (cl[i + 1][1] - cl[i][1]) * t]); }
        return out; };
    async function renderDots(host, T) {
        X.host(host); const rows = await A().api('tresor23', {what: 'placephotos'}).then(r => r.rows || []).catch(() => []), kiosk = X.kiosk(); let local = null;
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('La silhouette d’une maison ou d’un village, tirée d’une photo de l’app (le contour est calculé ici même, rien n’est envoyé), devient un jeu de points à relier dans l’ordre. La solution est sur la deuxième page.'))}</p>`,
            controls: `<label>${esc(i18n('L’image'))}<select name="src">${Object.entries(SAMPLES).map(([k, v]) => `<option value="s:${k}">${esc(i18n(v[0]))}</option>`).join('')}${rows.map((r, i) => `<option value="p:${i}">${esc(r.kind === 'house' ? '🏠 ' : '🖼 ')}${esc(r.title)}</option>`).join('')}${kiosk ? '' : `<option value="local">${esc(i18n('Une photo de cet ordinateur (gardée ici seulement)…'))}</option>`}</select></label>
                ${kiosk ? '' : '<input type="file" accept="image/*" name="file" data-nosave hidden>'}
                <label>${esc(i18n('Nombre de points'))}<input type="number" name="n" min="12" max="120" value="40" style="width:5em"></label>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('Relie les points !'))}"></label>`,
            draw: async form => {
                const v = form.elements.src.value, n = Math.max(12, Math.min(120, Number(form.elements.n.value) || 40)), x = H().x, r = H().r; let pts = null, name = '';
                if (v.startsWith('s:')) { const S = SAMPLES[v.slice(2)] || SAMPLES.maison; pts = X.resample(S[1], n); name = i18n(S[0]); }
                else { const src = v === 'local' ? local : rows[Number(v.slice(2))]?.src; if (!src) return {pages: [], empty: T.empty(i18n('Choisis une photo.'), {icon: '✏️'})}; pts = await X.contour(src, n).catch(() => null); name = v === 'local' ? '' : rows[Number(v.slice(2))]?.title || ''; }
                if (!pts || pts.length < 6) return {pages: [], empty: T.empty(i18n('Pas de silhouette nette sur cette photo : essaie une autre image, avec un fond clair et uni.'), {icon: '✏️'})};
                const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), a = Math.min(...xs), b = Math.min(...ys), k = Math.min(170 / Math.max(1, Math.max(...xs) - a), 210 / Math.max(1, Math.max(...ys) - b)), ox = 105 - (Math.max(...xs) - a) * k / 2, oy = 40;
                const P = pts.map(([px, py]) => [r(ox + (px - a) * k), r(oy + (py - b) * k)]);
                const page = sol => H().a4(`<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700">${x(form.elements.title.value.trim() || i18n('Relie les points !'))}</text>${name ? `<text x="105" y="28" text-anchor="middle" font-size="4" fill="#555">${x(name)}</text>` : ''}
                    ${sol ? `<polygon points="${P.map(p => p.join(',')).join(' ')}" fill="#eef4fb" stroke="#111" stroke-width="0.6"/>` : ''}
                    ${P.map(([px, py], i) => `<circle cx="${px}" cy="${py}" r="0.9" fill="#111"/><text x="${r(px + 1.4)}" y="${r(py - 1.2)}" font-size="2.8" font-family="system-ui,sans-serif">${i + 1}</text>`).join('')}
                    <text x="105" y="280" text-anchor="middle" font-size="3.6">${x(i18n('Relie les points de 1 à {n}, puis reviens au 1.', {n: String(P.length)}))}</text>`);
                return {pages: [page(false), page(true)], title: i18n('Relie les points'), name: 'relie-les-points'};
            }});
        X.setup(c.form, 'relie-points');
        c.form.addEventListener('change', e => { if (e.target.name === 'src' && e.target.value === 'local') c.form.elements.file?.click();
            if (e.target.name === 'file' && e.target.files?.[0]) { const fr = new FileReader(); fr.onload = () => { local = fr.result; c.redraw(); }; fr.readAsDataURL(e.target.files[0]); } });
    }
    F.push({key: 'relie-points', group: 'jouer', icon: '✏️', title: 'Relie les points : la maison ou le village', desc: 'La silhouette d’une maison ou d’un village, tirée d’une photo de l’app (contour calculé sur place), devient un jeu de points numérotés à relier. Avec la solution.', render: renderDots});
    ext.tresorRelated['relie-points'] = [[i18n('🖍️ Le coloriage d’une photo'), () => ext.tresors.open('coloriage-photo')]];

    /* ═════════ ♟ 8. Les pions-portraits (dames ou échecs) ═════════ */
    const CHESS = ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜'];
    X.sides = (T, tr) => { const st = T.start(tr), all = st ? X.tree(T, tr, st, 8) : []; const side = bit => all.filter(a => a.gen >= 1 && a.sosa.toString(2)[1] === bit && H().safe(a.p)).sort((a, b) => a.gen - b.gen || a.sosa - b.sosa).map(a => a.p);
        let A1 = side('0'), B1 = side('1'); if (A1.length + B1.length < 4) { const L = tr.people.filter(H().safe); A1 = L.filter((_, i) => i % 2 === 0); B1 = L.filter((_, i) => i % 2 === 1); } return [A1, B1]; };
    async function renderPawns(host, T) {
        X.host(host); const tr = await T.tree(), sides = X.sides(T, tr), saved = X.pref('pions-portraits');
        if (!sides[0].length && !sides[1].length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '♟'}); return; }
        let game = ['dames10', 'dames8', 'echecs'].includes(saved.game) ? saved.game : 'dames10', pos = new Map();
        const conf = () => ({dames10: {n: 10, rows: 4}, dames8: {n: 8, rows: 3}, echecs: {n: 8, rows: 2}}[game]);
        const tokens = () => { const {n, rows} = conf(), out = [];
            [0, 1].forEach(s => { const L = sides[s]; let i = 0;
                for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) { const row = s ? r : n - 1 - r; if (game !== 'echecs' && (row + c) % 2 === 0) continue;
                    const p = L.length ? L[i % L.length] : null, sym = game === 'echecs' ? (r === 0 ? CHESS[c] : '♟') : ''; out.push({id: `${s}-${i}`, s, p, sym, home: [row, c]}); i++; } });
            return out; };
        let toks = [];
        const reset = () => { toks = tokens(); pos = new Map(toks.map(t => [t.id, t.home.slice()])); draw(); };
        const COL = ['#f3e2c7', '#7a5230'], SIDE = ['#ffffff', '#222222'];
        const board = (S, print) => { const {n} = conf(), cs = S / n, x = H().x, r = H().r; let s = '';
            for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += `<rect x="${r(j * cs)}" y="${r(i * cs)}" width="${r(cs)}" height="${r(cs)}" fill="${(i + j) % 2 ? (print ? '#bbb' : COL[1]) : (print ? '#fff' : COL[0])}"/>`;
            if (!print) toks.forEach(t => { const [i, j] = pos.get(t.id), cx = r((j + 0.5) * cs), cy = r((i + 0.5) * cs), rad = r(cs * 0.42), u = t.p ? T.portraitUrl(t.p) : '';
                s += `<g data-pp-tok="${t.id}" transform="translate(${cx},${cy})" style="cursor:grab"><circle r="${rad}" fill="${SIDE[t.s]}" stroke="${t.s ? '#fff' : '#111'}" stroke-width="${r(cs * 0.05)}"/>${u ? `<clipPath id="ppc-${t.id}"><circle r="${r(rad * 0.82)}"/></clipPath><image href="${esc(u)}" x="${-rad}" y="${-rad}" width="${rad * 2}" height="${rad * 2}" clip-path="url(#ppc-${t.id})" preserveAspectRatio="xMidYMid slice"/>`
                    : `<text y="${r(cs * 0.12)}" text-anchor="middle" font-size="${r(cs * 0.32)}" font-weight="700" fill="${t.s ? '#fff' : '#111'}">${x(t.p ? `${(t.p.first || '?')[0]}${(t.p.last || '')[0] || ''}` : '')}</text>`}${t.sym ? `<text x="${r(rad * 0.55)}" y="${r(-rad * 0.35)}" font-size="${r(cs * 0.34)}" fill="${t.s ? '#fff' : '#111'}" stroke="${t.s ? '#111' : '#fff'}" stroke-width="0.6" paint-order="stroke">${t.sym}</text>` : ''}<title>${x(t.p ? T.name(t.p) : '')}</title></g>`; });
            return s; };
        const draw = () => { const S = 400;
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Un plateau de dames ou d’échecs avec des pions-portraits : les ancêtres du côté du père contre ceux du côté de la mère. À l’écran, on déplace les pions librement (sans règles) ; ou on imprime le plateau et les pions à découper.'))}</p>
                <div class="h-l21-panel h-tr-noprint">${H().seg('game', [['dames10', i18n('Dames 10 × 10')], ['dames8', i18n('Dames 8 × 8')], ['echecs', i18n('Échecs')]], game)}</div>
                <div class="h-l24-svg" style="max-width:560px"><svg viewBox="0 0 ${S} ${S}" data-pp-board role="img" aria-label="${esc(i18n('Le plateau'))}">${board(S, false)}</svg></div>
                <p class="h-l21-note">${esc(i18n('Blancs : {a} · Noirs : {b}', {a: i18n('le côté du père'), b: i18n('le côté de la mère')}))}</p>`; };
        let drag = null;
        host.addEventListener('pointerdown', e => { const g = e.target.closest('[data-pp-tok]'); if (!g) return; const svg = g.ownerSVGElement, pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; drag = {g, svg, id: g.dataset.ppTok}; g.parentNode.appendChild(g); g.setPointerCapture?.(e.pointerId); e.preventDefault(); });
        host.addEventListener('pointermove', e => { if (!drag) return; const pt = drag.svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const p = pt.matrixTransform(drag.svg.getScreenCTM().inverse()); drag.g.setAttribute('transform', `translate(${H().r(p.x)},${H().r(p.y)})`); drag.last = p; });
        const drop = () => { if (!drag) return; if (drag.last) { const n = conf().n, cs = 400 / n; pos.set(drag.id, [Math.max(0, Math.min(n - 1, Math.floor(drag.last.y / cs))), Math.max(0, Math.min(n - 1, Math.floor(drag.last.x / cs)))]); } drag = null; draw(); };
        host.addEventListener('pointerup', drop); host.addEventListener('pointercancel', drop);
        host.addEventListener('click', e => { const s = e.target.closest('[data-seg="game"] [data-v]'); if (s) { game = s.dataset.v; X.patchPref('pions-portraits', {game}); reset(); } });
        const sheet = () => { const x = H().x, r = H().r, pages = [H().a4(`<text x="105" y="16" text-anchor="middle" font-size="7" font-weight="700">${x(game === 'echecs' ? i18n('Le plateau d’échecs de la famille') : i18n('Le damier de la famille'))}</text><svg x="15" y="24" width="180" height="180" viewBox="0 0 400 400">${board(400, true)}</svg><rect x="15" y="24" width="180" height="180" fill="none" stroke="#111" stroke-width="0.8"/>
            ${H().lines(16, 216, H().wrap(i18n('Les pions des pages suivantes se découpent et se collent sur du carton, des bouchons ou des jetons. Blancs : le côté du père ; noirs : le côté de la mère.'), 90), 3.8, 1.4)}`)];
            const cs = 180 / conf().n, d = r(cs * 0.9), per = Math.floor(186 / (d + 3)), list = toks.length ? toks : tokens(); let s = '', k = 0;
            list.forEach(t => { if (k && k % (per * Math.floor(270 / (d + 7))) === 0) { pages.push(H().a4(s)); s = ''; } const i = k % (per * Math.floor(270 / (d + 7))), cx = r(12 + (i % per) * (d + 3) + d / 2), cy = r(16 + Math.floor(i / per) * (d + 7) + d / 2);
                s += `<circle cx="${cx}" cy="${cy}" r="${r(d / 2)}" fill="${t.s ? '#333' : '#fff'}" stroke="#111" stroke-width="0.3"/>${t.p ? H().face(T, t.p, r(cx - d * 0.3), r(cy - d * 0.34), r(d * 0.6), r(d * 0.6)) : ''}${t.sym ? `<text x="${r(cx + d * 0.32)}" y="${r(cy - d * 0.2)}" text-anchor="middle" font-size="${r(d * 0.3)}" fill="${t.s ? '#fff' : '#111'}">${t.sym}</text>` : ''}<text x="${cx}" y="${r(cy + d / 2 + 2.6)}" text-anchor="middle" font-size="2">${x(t.p ? T.name(t.p) : '')}</text>`; k++; });
            pages.push(H().a4(s)); return pages; };
        T.actions(host, {primary: {label: i18n('↺ Remettre les pions'), attrs: 'data-pp-reset', run: reset}, print: {attrs: 'data-l21-print', title: i18n('Le plateau et les pions à découper'), run: () => H().print(i18n('Les pions-portraits'), sheet())}});
        reset();
    }
    F.push({key: 'pions-portraits', group: 'jouer', icon: '♟', title: 'Dames ou échecs avec des pions-portraits', desc: 'Les ancêtres du côté du père contre ceux du côté de la mère : le plateau et les pions-portraits à imprimer et découper ; à l’écran, on les déplace librement.', render: renderPawns});
    ext.tresorRelated['pions-portraits'] = [[i18n('♟ Les échecs et les dames avec leurs règles (Jeux)'), () => A().setModule('jeu')]];

    /* ═════════ 🧩 9. Le taquin d'un portrait ═════════ */
    X.cardImage = (T, p) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="#f1ece0"/><circle cx="150" cy="120" r="80" fill="#c9a96e"/><text x="150" y="150" text-anchor="middle" font-size="90" font-family="Georgia,serif" font-weight="700" fill="#fff">${H().x(`${(p.first || '?')[0]}${(p.last || '')[0] || ''}`)}</text><text x="150" y="245" text-anchor="middle" font-size="24" font-family="Georgia,serif" font-weight="700" fill="#5a4320">${H().x(T.name(p))}</text><text x="150" y="275" text-anchor="middle" font-size="18" font-family="Georgia,serif" fill="#5a4320">${H().x(T.life(p))}</text></svg>`)}`;
    /** le taquin (aussi pour le 🧩 Taquin des Jeux, app-jeu-mots-moteur.js) : tiles[i] = le carré posé en case i, n² − 1 = la case vide */
    X.taquinSolved = tiles => tiles.every((t, i) => t === i);
    /** mélangé en faisant glisser la case vide au hasard (steps pas, jamais en arrière) : toujours faisable, jamais déjà rangé */
    X.taquinMix = (n, R, steps = n * n * 40) => { for (;;) { const tiles = Array.from({length: n * n}, (_, i) => i); let b = n * n - 1, prev = -1;
        for (let k = 0; k < steps; k++) { const r = Math.floor(b / n), c = b % n, nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, z]) => y >= 0 && z >= 0 && y < n && z < n).map(([y, z]) => y * n + z).filter(v => v !== prev); const t = nb[Math.floor(R() * nb.length)]; [tiles[b], tiles[t]] = [tiles[t], tiles[b]]; prev = b; b = t; }
        if (!X.taquinSolved(tiles)) return tiles; } };
    /** le carré de la case i glisse dans la case vide voisine → le nouveau taquin, ou null s'il n'est pas à côté */
    X.taquinSlide = (tiles, n, i) => { const b = tiles.indexOf(n * n - 1), rb = Math.floor(b / n), cb = b % n, ri = Math.floor(i / n), ci = i % n; if (Math.abs(rb - ri) + Math.abs(cb - ci) !== 1) return null;
        const t = tiles.slice(); [t[b], t[i]] = [t[i], t[b]]; return t; };
    async function renderTaquin(host, T) {
        X.host(host); const tr = await T.tree(), list = tr.people.filter(H().safe).sort((a, b) => (b.portrait ? 1 : 0) - (a.portrait ? 1 : 0)), saved = X.pref('taquin-portrait');
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🧩'}); return; }
        let who = tr.byId.get(Number(saved.who)) && H().safe(tr.byId.get(Number(saved.who))) ? tr.byId.get(Number(saved.who)) : list[0], n = [3, 4, 5].includes(Number(saved.n)) ? Number(saved.n) : 3, tiles = [], moves = 0, R = T.rng(X.seed());
        const img = () => (who.portrait ? T.portraitUrl(who) : X.cardImage(T, who));
        const solved = () => X.taquinSolved(tiles);
        const shuffle = () => { tiles = X.taquinMix(n, R); moves = 0; draw(); };
        const move = i => { if (solved()) return; const t = X.taquinSlide(tiles, n, i); if (!t) return;
            tiles = t; moves++; if (solved()) { const best = X.pref('taquin-portrait')['best' + n]; if (!best || moves < best) X.patchPref('taquin-portrait', {['best' + n]: moves}); } draw(); };
        const draw = () => { const best = X.pref('taquin-portrait')['best' + n], done = solved(), u = img();
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le portrait est découpé en carrés, et un carré manque : fais glisser les carrés (souris, doigt ou flèches du clavier) pour reconstituer le portrait.'))}</p>
                <form class="h-l21-panel h-l21-form h-tr-noprint" data-tq-form onsubmit="return false"><label>${esc(i18n('Le portrait'))}<select name="who">${H().personOptions(T, list, who.id)}</select></label><div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('n', [['3', '3 × 3'], ['4', '4 × 4'], ['5', '5 × 5']], String(n))}</div></form>
                <p class="h-l25-score" data-tq-score>${esc(done ? i18n('Bravo : {m} coups !', {m: String(moves)}) : i18n('{m} coups', {m: String(moves)}))}${best ? ' · ' + esc(i18n('record : {b}', {b: String(best)})) : ''}</p>
                <div class="h-l25-grid" data-tq-grid style="grid-template-columns:repeat(${n},1fr)">${tiles.map((t, i) => (t === n * n - 1 && !done ? `<button type="button" data-tq-i="${i}" aria-label="${esc(i18n('Case vide'))}" style="background:var(--card-bg,#eee)"></button>`
                    : `<button type="button" data-tq-i="${i}" aria-label="${t + 1}" style="background-image:url(&quot;${esc(u)}&quot;);background-size:${n * 100}% ${n * 100}%;background-position:${(t % n) / (n - 1) * 100}% ${Math.floor(t / n) / (n - 1) * 100}%"></button>`)).join('')}</div>`; };
        host.addEventListener('click', e => { const b = e.target.closest('[data-tq-i]'); if (b) { move(Number(b.dataset.tqI)); return; } const s = e.target.closest('[data-seg="n"] [data-v]'); if (s) { n = Number(s.dataset.v); X.patchPref('taquin-portrait', {n}); shuffle(); } });
        host.addEventListener('change', e => { if (e.target.name === 'who') { who = tr.byId.get(Number(e.target.value)) || who; X.patchPref('taquin-portrait', {who: who.id}); shuffle(); } });
        X.keys(host, e => { const b = tiles.indexOf(n * n - 1), r = Math.floor(b / n), c = b % n, m = {ArrowUp: [r + 1, c], ArrowDown: [r - 1, c], ArrowLeft: [r, c + 1], ArrowRight: [r, c - 1]}[e.key]; if (!m || m[0] < 0 || m[1] < 0 || m[0] >= n || m[1] >= n) return; e.preventDefault(); move(m[0] * n + m[1]); });
        const sheet = () => { const S = 150, cs = S / n, x = H().x, u = img(); let s = `<text x="105" y="18" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Le taquin de {name}', {name: T.name(who)}))}</text><image href="${esc(u)}" x="30" y="28" width="${S}" height="${S}" preserveAspectRatio="xMidYMid slice"/>`;
            for (let k = 0; k <= n; k++) s += `<path d="M${H().r(30 + k * cs)},28 V${28 + S} M30,${H().r(28 + k * cs)} H${30 + S}" stroke="#111" stroke-width="0.4" stroke-dasharray="2 1"/>`;
            s += `<rect x="${H().r(30 + (n - 1) * cs)}" y="${H().r(28 + (n - 1) * cs)}" width="${H().r(cs)}" height="${H().r(cs)}" fill="#fff" fill-opacity="0.85"/><text x="${H().r(30 + (n - 0.5) * cs)}" y="${H().r(28 + (n - 0.5) * cs)}" text-anchor="middle" font-size="3">${x(i18n('à enlever'))}</text>`;
            s += `<rect x="28" y="190" width="${S + 4}" height="${S + 4}" fill="none" stroke="#111" stroke-width="0.6"/>${H().lines(16, 186, H().wrap(i18n('Colle la feuille sur du carton, découpe les carrés et enlève celui du coin. Pose-les dans le cadre ci-dessous, mélange en les faisant glisser, puis reconstitue le portrait.'), 90), 3.4, 1.3)}`;
            return [H().a4(s)]; };
        T.actions(host, {primary: {label: i18n('🔀 Mélanger'), attrs: 'data-tq-new', run: shuffle}, print: {attrs: 'data-l21-print', title: i18n('Le taquin à découper'), run: async () => H().print(i18n('Le taquin d’un portrait'), [await H().inline(sheet()[0])])}});
        shuffle();
    }
    F.push({key: 'taquin-portrait', group: 'jouer', icon: '🧩', title: 'Le taquin d’un portrait', desc: 'Le puzzle à carrés glissants : le portrait d’un ancêtre découpé en 9, 16 ou 25 carrés, une case vide, et le record du moins de coups. Et le taquin à imprimer.', render: renderTaquin});
    ext.tresorRelated['taquin-portrait'] = [[i18n('🧩 Le puzzle à imprimer'), () => ext.tresors.open('puzzle-imprimable')]];

    /* ═════════ 🎲 14. Les dés à raconter ═════════ */
    const OBJ = [N('une lampe à pétrole'), N('une malle en bois'), N('un moulin à café'), N('une lettre cachetée'), N('une montre à gousset'), N('un vieux vélo'), N('une boîte à boutons'), N('une clé rouillée'), N('un chapeau de paille'), N('une carte postale')];
    const OCC = [N('meunier'), N('couturière'), N('forgeron'), N('institutrice'), N('cultivateur'), N('boulanger')], PLC = [N('au bord de la rivière'), N('au marché'), N('à la ferme'), N('à la gare'), N('dans le grenier'), N('à l’école')];
    X.diceFaces = (T, tr, R) => { const pick = (a, extra) => { const u = [...new Set(a.filter(Boolean))]; return X.shuffle(u, R).slice(0, 6).concat(extra.map(e => i18n(e))).slice(0, 6); };
        const safe = tr.people.filter(H().play); return [{key: 'occ', label: i18n('Le métier'), faces: pick(safe.map(p => p.occ), OCC)}, {key: 'place', label: i18n('Le lieu'), faces: pick(safe.flatMap(p => [T.place(tr, p.bplace), T.place(tr, p.dplace)]), PLC)}, {key: 'obj', label: i18n('L’objet'), faces: X.shuffle(OBJ.map(o => i18n(o)), R).slice(0, 6)}]; };
    async function renderDice(host, T) {
        X.host(host); const tr = await T.tree(), R = T.rng(X.seed()), L31 = ext.L31; let dice = X.diceFaces(T, tr, R), roll = null;
        // 🎲 lot 31 : le 4e dé, celui des ancêtres (portraits, disparus seulement), en option (décoché au départ), et la feuille d'histoire
        let anc = L31 ? L31.ancestorDie(T, tr, R) : null, withAnc = !!(anc?.people.length && X.pref('des-raconter').anc), ancRoll = null;
        const draw = () => { host.innerHTML = `<p class="h-l21-note">${esc(i18n('Trois dés : un métier, un lieu et un objet, tirés de l’arbre. Lance-les, puis invente une histoire qui commence par « Il était une fois… » avec les trois. Les dés se découpent et se plient aussi (2 feuilles).'))}</p>
            ${anc?.people.length ? `<label class="checkbox-line h-tr-noprint"><input type="checkbox" data-dc-anc ${withAnc ? 'checked' : ''}> ${esc(i18n('🧓 Le 4e dé : les ancêtres (portraits)'))}</label>` : ''}
            <div class="h-l21-grid" data-dc-dice>${withAnc ? `<div class="h-l21-card" data-dc-ancdie><h4>${esc(anc.label)}</h4><p class="h-l21-big" data-dc-face="anc" style="font-size:22px">${esc(ancRoll != null ? anc.faces[ancRoll] : '🎲')}</p><p class="h-l21-note">${esc(anc.faces.join(' · '))}</p></div>` : ''}${dice.map((d, i) => `<div class="h-l21-card"><h4>${esc(d.label)}</h4><p class="h-l21-big" data-dc-face="${d.key}" style="font-size:22px">${esc(roll ? d.faces[roll[i]] : '🎲')}</p><p class="h-l21-note">${esc(d.faces.join(' · '))}</p></div>`).join('')}</div>
            ${roll ? `<div class="h-l24-card"><p data-dc-story>${esc(withAnc && ancRoll != null ? i18n('Il était une fois {name}, qui voulait devenir {occ} {place}… avec {obj}.', {name: anc.faces[ancRoll], occ: dice[0].faces[roll[0]], place: dice[1].faces[roll[1]], obj: dice[2].faces[roll[2]]}) : i18n('Raconte une histoire avec : {a}, {b}, {c}.', {a: dice[0].faces[roll[0]], b: dice[1].faces[roll[1]], c: dice[2].faces[roll[2]]}))}</p></div>` : ''}
            ${withAnc && L31 ? L31.bar() : ''}`; };
        const throwIt = () => { roll = dice.map(d => Math.floor(R() * d.faces.length)); ancRoll = withAnc ? Math.floor(R() * anc.faces.length) : null; draw(); };
        host.addEventListener('change', e => { if (!e.target.matches('[data-dc-anc]')) return; withAnc = e.target.checked; X.patchPref('des-raconter', {anc: withAnc}); ancRoll = null; draw(); acts(); });
        const story = () => L31.storySheet(T, {p: ancRoll != null ? anc.people[ancRoll] : anc.people[0], occ: roll ? dice[0].faces[roll[0]] : dice[0].faces[0], place: roll ? dice[1].faces[roll[1]] : dice[1].faces[0], obj: roll ? dice[2].faces[roll[2]] : dice[2].faces[0]});
        const ancSheet = () => H().a4(`<text x="105" y="14" text-anchor="middle" font-size="7" font-weight="700">${H().x(i18n('Le patron du dé des ancêtres'))}</text>${L31.ancestorNet(T, anc, 58, 28)}${H().lines(14, 170, H().wrap(i18n('Couper, plier les pointillés, coller les languettes grises.'), 90), 3.6, 1.4)}`);
        const net = (d, ox, oy, s = 32) => { const x = H().x, r = H().r, sq = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, 3]]; let o = `<text x="${ox + s * 1.5}" y="${oy - 3}" text-anchor="middle" font-size="4" font-weight="700">${x(d.label)}</text>`;
            const tab = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = dy / L * 6, ny = -dx / L * 6; return `<path d="M${r(x1)},${r(y1)} L${r(x1 + nx + dx * 0.15)},${r(y1 + ny + dy * 0.15)} L${r(x2 + nx - dx * 0.15)},${r(y2 + ny - dy * 0.15)} L${r(x2)},${r(y2)}" fill="#eee" stroke="#111" stroke-width="0.3" stroke-dasharray="1 1"/>`; };
            o += tab(ox + s, oy, ox + 2 * s, oy) + tab(ox, oy + s, ox, oy + 2 * s) + tab(ox + 3 * s, oy + 2 * s, ox + 3 * s, oy + s) + tab(ox + s, oy + 4 * s, ox + s, oy + 3 * s) + tab(ox + 2 * s, oy + 3 * s, ox + 2 * s, oy + 4 * s);
            sq.forEach(([c, rr], i) => { o += `<rect x="${ox + c * s}" y="${oy + rr * s}" width="${s}" height="${s}" fill="#fff" stroke="#111" stroke-width="0.4"/>` + H().lines(r(ox + c * s + s / 2), r(oy + rr * s + s / 2 - 2), H().wrap(d.faces[i] || '', 14).slice(0, 3), 3.3, 1.2, 'text-anchor="middle"'); });
            return o; };
        const sheet = () => [H().a4(`<text x="105" y="14" text-anchor="middle" font-size="7" font-weight="700">${H().x(i18n('Les dés à raconter'))}</text>${net(dice[0], 8, 28)}${net(dice[1], 108, 28)}${H().lines(14, 170, H().wrap(i18n('Découpe chaque dé en suivant le trait, plie sur les lignes et colle les languettes grises à l’intérieur.'), 90), 3.6, 1.4)}`),
            H().a4(`${net(dice[2], 58, 28)}${H().lines(14, 170, H().wrap(i18n('Lancez les trois dés, et chacun invente à son tour une histoire avec le métier, le lieu et l’objet tirés.'), 90), 3.6, 1.4)}`)];
        const acts = () => T.actions(host, {primary: {label: i18n('🎲 Lancer les dés'), attrs: 'data-dc-roll', run: throwIt}, more: [{label: i18n('🔄 D’autres faces'), attrs: 'data-dc-new', run: () => { dice = X.diceFaces(T, tr, R); if (L31) anc = L31.ancestorDie(T, tr, R); roll = null; ancRoll = null; draw(); }}],
            print: withAnc ? [{label: i18n('Les trois dés à découper'), attrs: 'data-l21-print', run: () => H().print(i18n('Les dés à raconter'), sheet())}, {label: i18n('🖨 Imprimer le 4e dé'), run: async () => H().print(i18n('Le dé des ancêtres'), [await H().inline(ancSheet())])}, {label: i18n('La feuille d’histoire'), run: async () => H().print(i18n('Mon histoire'), [await H().inline(story())])}]
                : {attrs: 'data-l21-print', title: i18n('Les trois dés à découper'), run: () => H().print(i18n('Les dés à raconter'), sheet())},
            ...(withAnc ? {layout: () => L31.layout(T, i18n('Le dé des ancêtres'), ancSheet())} : {})});
        acts(); draw();
    }
    F.push({key: 'des-raconter', group: 'jouer', icon: '🎲', title: 'Les dés à raconter', desc: 'Trois dés tirés de l’arbre (un métier, un lieu, un objet d’autrefois) pour inventer des histoires : à lancer à l’écran, ou à découper et plier.', render: renderDice});
    ext.tresorRelated['des-raconter'] = [[i18n('✍️ Le cadavre exquis de la famille'), () => ext.tresors.open('cadavre-exquis')]];

    /* ═════════ 🐦 15. La cocotte en papier des questions ═════════ */
    const COLORS = [[N('Rouge'), '#f4b6b0'], [N('Bleu'), '#b7d3f2'], [N('Vert'), '#c6e6c0'], [N('Jaune'), '#f7e79a']];
    async function renderCocotte(host, T) {
        X.host(host); const tr = await T.tree(), R = T.rng(X.seed());
        const pool = X.shuffle(tr.people.filter(p => H().play(p) && (p.occ || p.bplace || p.by)), R), qs = [];
        pool.forEach(p => { if (qs.length >= 8) return; const q = (Y().tableQuestions ? Y().tableQuestions(T, tr, p) : [])[0]; if (q) qs.push({p, q: q[0], a: q[1]}); });
        if (qs.length < 4) { host.innerHTML = T.empty(i18n('Il faut au moins quatre ancêtres disparus avec un métier, un lieu ou une date.'), {icon: '🐦'}); return; }
        while (qs.length < 8) qs.push(qs[qs.length % 4]);
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('La cocotte en papier (le « pique-nique ») : on choisit une couleur, un chiffre, et la question cachée dessous parle d’un ancêtre. Imprime, découpe le carré, plie, et joue ! Les réponses sont sur la deuxième page.'))}</p>`, one: true,
            controls: `<label class="checkbox-line"><input type="checkbox" name="names" checked> ${esc(i18n('Le nom de l’ancêtre dans chaque question'))}</label>`,
            draw: form => {
                const S = 180, ox = 15, oy = 30, cx = ox + S / 2, cy = oy + S / 2, h = S / 2, x = H().x, r = H().r, names = form.elements.names.checked;
                let s = `<text x="105" y="18" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('La cocotte des questions'))}</text><rect x="${ox}" y="${oy}" width="${S}" height="${S}" fill="#fff" stroke="#111" stroke-width="0.6"/>`;
                const corners = [[ox, oy], [ox + S, oy], [ox + S, oy + S], [ox, oy + S]];
                corners.forEach(([px, py], i) => { const mx = (px + cx) / 2, my = (py + cy) / 2; s += `<polygon points="${px},${py} ${i % 2 ? px - h : px + h},${py} ${px},${i < 2 ? py + h : py - h}" fill="${COLORS[i][1]}" stroke="#111" stroke-width="0.3"/><text x="${r((px * 2 + mx) / 3)}" y="${r((py * 2 + my) / 3 + 1.5)}" text-anchor="middle" font-size="5" font-weight="700" transform="rotate(${[-45, 45, 135, -135][i]} ${r((px * 2 + mx) / 3)} ${r((py * 2 + my) / 3)})">${x(i18n(COLORS[i][0]))}</text>`; });
                const dia = [[cx, oy], [ox + S, cy], [cx, oy + S], [ox, cy]], sq = [[cx - h / 2, cy - h / 2], [cx + h / 2, cy - h / 2], [cx + h / 2, cy + h / 2], [cx - h / 2, cy + h / 2]];
                s += `<polygon points="${dia.map(p => p.join(',')).join(' ')}" fill="none" stroke="#111" stroke-width="0.4"/><polygon points="${sq.map(p => p.join(',')).join(' ')}" fill="none" stroke="#111" stroke-width="0.4"/>`;
                s += `<path d="M${ox},${oy} L${ox + S},${oy + S} M${ox + S},${oy} L${ox},${oy + S} M${cx},${oy} V${oy + S} M${ox},${cy} H${ox + S}" stroke="#999" stroke-width="0.25" stroke-dasharray="2 1.5"/>`;
                const ring = [[dia[0], sq[0], [cx, cy - h / 2]], [dia[0], sq[1], [cx, cy - h / 2]], [dia[1], sq[1], [cx + h / 2, cy]], [dia[1], sq[2], [cx + h / 2, cy]], [dia[2], sq[2], [cx, cy + h / 2]], [dia[2], sq[3], [cx, cy + h / 2]], [dia[3], sq[3], [cx - h / 2, cy]], [dia[3], sq[0], [cx - h / 2, cy]]];
                ring.forEach((t, i) => { const gx = (t[0][0] + t[1][0] + t[2][0]) / 3, gy = (t[0][1] + t[1][1] + t[2][1]) / 3; s += `<text x="${r(gx)}" y="${r(gy + 3)}" text-anchor="middle" font-size="9" font-weight="700">${i + 1}</text>`; });
                const inner = [[sq[0], [cx, cy - h / 2]], [[cx, cy - h / 2], sq[1]], [sq[1], [cx + h / 2, cy]], [[cx + h / 2, cy], sq[2]], [sq[2], [cx, cy + h / 2]], [[cx, cy + h / 2], sq[3]], [sq[3], [cx - h / 2, cy]], [[cx - h / 2, cy], sq[0]]];
                inner.forEach(([a, b], i) => { const gx = (a[0] + b[0] + cx) / 3, gy = (a[1] + b[1] + cy) / 3, ang = Math.atan2(gy - cy, gx - cx) * 180 / Math.PI + 90, q = qs[i], txt = names ? `${T.name(q.p)} : ${q.q}` : q.q;
                    s += `<path d="M${a.join(',')} L${b.join(',')} L${cx},${cy} Z" fill="none" stroke="#bbb" stroke-width="0.2"/><g transform="rotate(${r(ang + 180)} ${r(gx)} ${r(gy)})">${H().lines(r(gx), r(gy - 3), H().wrap(txt, 22).slice(0, 4), 2.3, 1.2, 'text-anchor="middle"')}</g>`; });
                const p1 = H().a4(s + `<text x="105" y="225" text-anchor="middle" font-size="3.6">${x(i18n('Découpe le carré.'))}</text>`);
                const steps = [i18n('1. Le carré face imprimée en dessous, plie les quatre coins vers le centre.'), i18n('2. Retourne-le, et plie de nouveau les quatre coins vers le centre.'), i18n('3. Plie en deux dans les deux sens, puis glisse les pouces et les index sous les carrés de couleur.'),
                    i18n('4. Un joueur choisit une couleur : épelle-la en ouvrant et fermant la cocotte. Puis un chiffre, et encore un : soulève le rabat et lis la question !')];
                const p2 = H().a4(`<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Comment la plier'))}</text>${H().lines(16, 34, steps.flatMap(t => H().wrap(t, 90)), 4, 1.45)}<text x="16" y="86" font-size="6" font-weight="700">${x(i18n('Les réponses'))}</text>${H().lines(16, 96, qs.map((q, i) => `${i + 1}. ${T.name(q.p)} — ${q.q} ${q.a}`).flatMap(t => H().wrap(t, 92)), 3.8, 1.4)}`);
                return {pages: [p1, p2], title: i18n('La cocotte des questions'), name: 'cocotte-questions'};
            }});
        X.setup(c.form, 'cocotte-questions');
    }
    F.push({key: 'cocotte-questions', group: 'jouer', icon: '🐦', title: 'La cocotte en papier des questions', desc: 'Le « pique-nique » en papier à plier : une couleur, un chiffre, et la question cachée dessous parle d’un ancêtre. À imprimer, avec le pliage et les réponses.', render: renderCocotte});
    ext.tresorRelated['cocotte-questions'] = [[i18n('🎡 La roue à tourner à table'), () => ext.tresors.open('roue-tirage')]];

    /* ═════════ 🔮 16. Le tour de magie des âges ═════════ */
    X.magicCards = max => { const K = max > 63 ? 7 : 6, top = 2 ** K - 1; return Array.from({length: K}, (_, k) => Array.from({length: top}, (_, i) => i + 1).filter(v => v & (1 << k))); };
    async function renderMagic(host, T) {
        X.host(host); const tr = await T.tree(), ages = tr.people.filter(p => H().safe(p) && p.by && p.dy && p.dy - p.by > 0 && p.dy - p.by < 128).map(p => ({p, n: p.dy - p.by}));
        const cards = X.magicCards(Math.max(63, ...ages.map(a => a.n))); let yes = new Set(), shown = false;
        const draw = () => { const sum = [...yes].reduce((s, k) => s + 2 ** k, 0), who = ages.filter(a => a.n === sum);
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le tour : quelqu’un pense à l’âge d’un ancêtre (à sa mort, dans la liste en bas) et dit, carte par carte, si le nombre y est. Le magicien additionne le premier nombre de chaque carte où il est… et trouve l’âge !'))}</p>
                <div class="h-l21-grid">${cards.map((c, k) => `<div class="h-l21-card"><p style="font-family:ui-monospace,monospace;font-size:13px;line-height:1.5">${c.map(v => String(v).padStart(3, ' ')).join(' ')}</p><label class="checkbox-line"><input type="checkbox" data-mg-k="${k}" ${yes.has(k) ? 'checked' : ''}> ${esc(i18n('Il est sur cette carte'))}</label></div>`).join('')}</div>
                ${shown ? `<div class="h-l25-pass" data-mg-out><p class="h-l21-big">${sum}</p><p>${esc(who.length ? i18n('C’est l’âge de {list} à sa mort !', {list: T.and(who.slice(0, 4).map(a => T.name(a.p)))}) : sum ? i18n('Personne n’est mort à cet âge dans l’arbre, mais c’est bien le nombre choisi !') : i18n('Coche au moins une carte.'))}</p></div>` : ''}
                <details class="h-l21-panel"><summary>${esc(i18n('Les âges des ancêtres'))}</summary><ul>${ages.slice(0, 60).map(a => `<li>${esc(T.name(a.p))} : ${esc(i18n('{n} ans', {n: String(a.n)}))}</li>`).join('')}</ul></details>`; };
        host.addEventListener('change', e => { const k = e.target.closest('[data-mg-k]'); if (!k) return; const v = Number(k.dataset.mgK); if (k.checked) yes.add(v); else yes.delete(v); shown = false; draw(); });
        const sheet = () => { const x = H().x, pages = []; let s = '';
            cards.forEach((c, k) => { const i = k % 6, ox = 12 + (i % 2) * 95, oy = 12 + Math.floor(i / 2) * 92, cols = 8; s += `<rect x="${ox}" y="${oy}" width="91" height="86" fill="#fffaf0" stroke="#111" stroke-width="0.5"/><text x="${ox + 45.5}" y="${oy + 9}" text-anchor="middle" font-size="5" font-weight="700">✦ ${k + 1} ✦</text>`;
                c.forEach((v, j) => { s += `<text x="${ox + 8 + (j % cols) * 10.5}" y="${oy + 18 + Math.floor(j / cols) * 7.5}" text-anchor="middle" font-size="4">${v}</text>`; }); if (i === 5 || k === cards.length - 1) { pages.push(H().a4(s)); s = ''; } });
            pages.push(H().a4(`<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Le secret du magicien'))}</text>${H().lines(16, 34, H().wrap(i18n('Additionne le premier nombre (en haut à gauche) de chaque carte où le spectateur voit son nombre : c’est son nombre ! Chaque carte est une puissance de 2 (1, 2, 4, 8, 16, 32, 64) : c’est l’écriture du nombre en binaire.'), 90), 4, 1.45)}
                <text x="16" y="70" font-size="5" font-weight="700">${x(i18n('Les âges des ancêtres'))}</text>${H().lines(16, 80, ages.slice(0, 40).map(a => `${T.name(a.p)} : ${i18n('{n} ans', {n: String(a.n)})}`), 3.6, 1.35)}`)); return pages; };
        T.actions(host, {primary: {label: i18n('🔮 Deviner l’âge'), attrs: 'data-mg-go', run: () => { shown = true; draw(); }}, more: [{label: i18n('↺ Recommencer'), attrs: 'data-mg-reset', run: () => { yes = new Set(); shown = false; draw(); }}],
            print: {attrs: 'data-l21-print', title: i18n('Les cartes à imprimer, et le secret'), run: () => H().print(i18n('Le tour de magie des âges'), sheet())}});
        draw();
    }
    F.push({key: 'magie-ages', group: 'jouer', icon: '🔮', title: 'Le tour de magie des âges', desc: 'Le tour des cartes magiques : pense à l’âge d’un ancêtre, dis sur quelles cartes il se trouve… et le magicien le devine. Les cartes à imprimer et le secret (le binaire).', render: renderMagic});
    ext.tresorRelated['magie-ages'] = [[i18n('🏆 Les records de la famille'), () => ext.tresors.open('records-famille')]];
})();
