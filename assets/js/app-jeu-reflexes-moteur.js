/* LCNDA — 🎯 Jeux d'adresse et de réflexes : le moteur, sans écran. Testé dans Node (tests/test-jeux-reflexes-des.js).
 * Rien n'existait de ce genre dans l'appli (aucun jeu en temps réel) : les écrans sont dans app-jeu-reflexes.js.
 *
 * 📦 Les cartons qui tombent : une réserve de 10 colonnes × 20 lignes ; des cartons d'archives de 7 formes à 4 cases tombent un à un.
 *    On les déplace, on les tourne (avec de petits décalages près des murs), on les fait descendre ; une ligne pleine disparaît.
 *    Points : 1, 2, 3 ou 4 lignes d'un coup = 100, 300, 500, 800 × le niveau ; le niveau monte toutes les 10 lignes.
 *    Les cartons arrivent par sacs de 7 (chaque forme une fois par sac, dans un ordre tiré au hasard : pas de longue disette).
 *    Option : la réserve (on met un carton de côté, une fois par carton). Le carton suivant est montré.
 * ✉️ Le serpent du facteur : une grille ; le facteur avance tout seul, on change sa direction. Il ramasse les lettres d'un nom,
 *    dans l'ordre (seule la bonne lettre est posée, plus des lettres pièges en option) ; il grandit à chaque lettre. Il perd s'il se
 *    mord, touche l'autre facteur ou (avec les murs) le bord. À deux : chacun son facteur, la même lettre à prendre.
 * 🧱 Le mur de briques : une balle, une raquette, des briques ; quand toutes les briques sont cassées, la photo est dévoilée.
 *    Le terrain fait 480 × 640 unités ; la balle rebondit sur les murs, la raquette (l'angle dépend de l'endroit touché) et les briques.
 * window.LCNDA_REFLEXES = {cartons, facteur, briques}
 */
(function (root) {
    'use strict';
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════════════════ 📦 LES CARTONS QUI TOMBENT ═════════════════ */
    // les 7 formes à 4 cases, chacune dans sa boîte (4 × 4 ou 3 × 3, 2 × 2 pour le carré) ; [ligne, colonne]
    const SHAPES = [
        null,
        {n: 'barre', box: 4, c: [[1, 0], [1, 1], [1, 2], [1, 3]]},
        {n: 'carre', box: 2, c: [[0, 0], [0, 1], [1, 0], [1, 1]]},
        {n: 'te', box: 3, c: [[0, 1], [1, 0], [1, 1], [1, 2]]},
        {n: 'esse', box: 3, c: [[0, 1], [0, 2], [1, 0], [1, 1]]},
        {n: 'zede', box: 3, c: [[0, 0], [0, 1], [1, 1], [1, 2]]},
        {n: 'jota', box: 3, c: [[0, 0], [1, 0], [1, 1], [1, 2]]},
        {n: 'equerre', box: 3, c: [[0, 2], [1, 0], [1, 1], [1, 2]]},
    ];
    /** les cases d'une forme t tournée r fois (sens des aiguilles d'une montre) */
    function cells(t, r) {
        const S = SHAPES[t]; let c = S.c.map(x => x.slice());
        for (let k = 0; k < ((r % 4) + 4) % 4; k++) c = c.map(([y, x]) => [x, S.box - 1 - y]);
        return c;
    }
    const LINE_PTS = [0, 100, 300, 500, 800];
    /** le temps (ms) pour descendre d'une ligne selon le niveau ; slow : mode lent (animations réduites) */
    const gravityMs = (level, slow = false) => Math.round(Math.max(70, 900 * Math.pow(0.82, clamp(level, 1, 30) - 1)) * (slow ? 1.8 : 1));
    function cCreate(o = {}) {
        const w = clamp(Number(o.w) || 10, 6, 16), h = clamp(Number(o.h) || 20, 12, 30);
        const s = {w, h, g: Array(w * h).fill(0), lab: Array(w * h).fill(-1), bag: [], cur: null, hold: 0, canHold: true, holdOn: o.hold !== false,
            score: 0, lines: 0, level: clamp(Number(o.level) || 1, 1, 15), start: clamp(Number(o.level) || 1, 1, 15), pieces: 0, over: false, last: null, labN: Math.max(1, Number(o.labels) || 1)};
        return s;
    }
    function nextType(s, rand) {
        if (!s.bag.length) { const b = [1, 2, 3, 4, 5, 6, 7]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } s.bag = b; }
        return s.bag.shift();
    }
    /** le carton suivant (sans le tirer) : on remplit le sac si besoin */
    function cPeek(s, rand) { if (!s.bag.length) { const keep = nextType(s, rand); s.bag.unshift(keep); } return s.bag[0]; }
    function fits(s, t, r, x, y) {
        for (const [dy, dx] of cells(t, r)) { const X = x + dx, Y = y + dy; if (X < 0 || X >= s.w || Y >= s.h) return false; if (Y >= 0 && s.g[Y * s.w + X]) return false; }
        return true;
    }
    function spawn(s, rand, t = 0) {
        t = t || nextType(s, rand);
        const box = SHAPES[t].box, x = Math.floor((s.w - box) / 2), y = t === 1 ? -1 : 0;
        s.cur = {t, r: 0, x, y, lab: s.pieces % s.labN}; s.pieces++;
        if (!fits(s, t, 0, x, y)) { s.over = true; }
        cPeek(s, rand);
        return s;
    }
    function cMove(s, dx) { const c = s.cur; if (!c || s.over) return false; if (fits(s, c.t, c.r, c.x + dx, c.y)) { c.x += dx; return true; } return false; }
    /** tourner (dir 1 : sens des aiguilles d'une montre, -1 : l'autre) ; essaie de petits décalages si un mur gêne */
    function cRotate(s, dir = 1) {
        const c = s.cur; if (!c || s.over || c.t === 2) return false;
        const r = (c.r + dir + 4) % 4;
        for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]]) if (fits(s, c.t, r, c.x + dx, c.y + dy)) { c.r = r; c.x += dx; c.y += dy; return true; }
        return false;
    }
    const ghostY = s => { const c = s.cur; if (!c) return 0; let y = c.y; while (fits(s, c.t, c.r, c.x, y + 1)) y++; return y; };
    /** poser le carton, effacer les lignes pleines, faire venir le suivant ; rend le nombre de lignes */
    function lock(s, rand) {
        const c = s.cur; let above = false;
        for (const [dy, dx] of cells(c.t, c.r)) { const Y = c.y + dy, X = c.x + dx; if (Y < 0) { above = true; continue; } s.g[Y * s.w + X] = c.t; s.lab[Y * s.w + X] = c.lab; }
        const full = [];
        for (let y = 0; y < s.h; y++) { let ok = true; for (let x = 0; x < s.w; x++) if (!s.g[y * s.w + x]) { ok = false; break; } if (ok) full.push(y); }
        if (full.length) {
            const g = [], lab = [];
            for (let y = 0; y < s.h; y++) if (!full.includes(y)) { g.push(...s.g.slice(y * s.w, (y + 1) * s.w)); lab.push(...s.lab.slice(y * s.w, (y + 1) * s.w)); }
            s.g = Array(full.length * s.w).fill(0).concat(g); s.lab = Array(full.length * s.w).fill(-1).concat(lab);
            s.score += LINE_PTS[full.length] * s.level; s.lines += full.length;
            s.level = Math.max(s.level, s.start + Math.floor(s.lines / 10));
        }
        s.last = {lines: full.length, rows: full};
        s.cur = null; s.canHold = true;
        if (above) { s.over = true; return full.length; }
        spawn(s, rand);
        return full.length;
    }
    /** descendre d'une ligne (la chute, ou « ↓ » : soft = 1 point) ; rend 'moved' | 'locked' */
    function cDown(s, rand, soft = false) {
        const c = s.cur; if (!c || s.over) return 'over';
        if (fits(s, c.t, c.r, c.x, c.y + 1)) { c.y++; if (soft) s.score += 1; return 'moved'; }
        lock(s, rand); return 'locked';
    }
    /** tout en bas d'un coup (2 points par ligne) */
    function cDrop(s, rand) { const c = s.cur; if (!c || s.over) return 0; const y = ghostY(s), n = y - c.y; c.y = y; s.score += 2 * n; return lock(s, rand); }
    /** mettre le carton dans la réserve (ou échanger) : une fois par carton */
    function cHold(s, rand) {
        if (!s.holdOn || !s.cur || !s.canHold || s.over) return false;
        const t = s.cur.t, h = s.hold; s.hold = t; s.cur = null; s.pieces--;
        spawn(s, rand, h || 0); s.canHold = false; return true;
    }
    function cStart(o, rand) { const s = cCreate(o); spawn(s, rand); return s; }
    /** un joueur automatique simple (pour les essais) : la place qui laisse le moins de trous et la tour la plus basse */
    function cAuto(s) {
        const c = s.cur; if (!c) return null;
        let best = null;
        for (let r = 0; r < 4; r++) for (let x = -3; x < s.w + 3; x++) {
            if (!fits(s, c.t, r, x, c.y)) continue;
            let y = c.y; while (fits(s, c.t, r, x, y + 1)) y++;
            const g = s.g.slice(); cells(c.t, r).forEach(([dy, dx]) => { if (y + dy >= 0) g[(y + dy) * s.w + x + dx] = 9; });
            let lines = 0, holes = 0, agg = 0, bump = 0, prev = -1;
            for (let yy = 0; yy < s.h; yy++) { let f = true; for (let xx = 0; xx < s.w; xx++) if (!g[yy * s.w + xx]) { f = false; break; } if (f) lines++; }
            for (let xx = 0; xx < s.w; xx++) { let top = s.h; for (let yy = 0; yy < s.h; yy++) if (g[yy * s.w + xx]) { top = yy; break; } const hh = s.h - top; agg += hh; if (prev >= 0) bump += Math.abs(hh - prev); prev = hh; for (let yy = top + 1; yy < s.h; yy++) if (!g[yy * s.w + xx]) holes++; }
            const v = lines * 7.6 - holes * 3.6 - agg * 0.51 - bump * 0.18;
            if (!best || v > best.v) best = {v, r, x};
        }
        return best;
    }

    /* ═════════════════ ✉️ LE SERPENT DU FACTEUR ═════════════════ */
    const DIRS = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
    const OPP = {up: 'down', down: 'up', left: 'right', right: 'left'};
    /** le nom en lettres à ramasser : capitales sans accents, seulement les lettres (« Marie-Anne DURAND » → MARIEANNEDURAND) */
    const letters = name => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').replace(/[^A-Z]/g, '');
    /** tick (ms) selon la vitesse 1 à 5 ; slow : mode lent */
    const snakeMs = (speed, slow = false) => Math.round([260, 200, 150, 115, 85][clamp(Number(speed) || 2, 1, 5) - 1] * (slow ? 1.7 : 1));
    function fCreate(o = {}, rand = Math.random) {
        const w = clamp(Number(o.w) || 16, 8, 40), h = clamp(Number(o.h) || 16, 8, 40), n = clamp(Number(o.players) || 1, 1, 2);
        const words = (o.words || []).map(letters).filter(x => x.length >= 2);
        if (!words.length) words.push('LETTRE');
        const y1 = Math.floor(h / 2) - (n === 2 ? 3 : 0), y2 = Math.floor(h / 2) + 3;
        const snakes = [{body: [[4, y1], [3, y1], [2, y1]], dir: 'right', queue: [], alive: true, got: 0, grow: 0}];
        if (n === 2) snakes.push({body: [[w - 5, y2], [w - 4, y2], [w - 3, y2]], dir: 'left', queue: [], alive: true, got: 0, grow: 0});
        const s = {w, h, walls: o.walls !== false, decoys: clamp(Number(o.decoys) || 0, 0, 4), words, wi: 0, li: 0, snakes, items: [], over: false, winner: -1, steps: 0, done: 0, last: null};
        place(s, rand);
        return s;
    }
    const word = s => s.words[s.wi % s.words.length];
    const occupied = (s, x, y) => s.snakes.some(sn => sn.alive && sn.body.some(([a, b]) => a === x && b === y)) || s.items.some(it => it.x === x && it.y === y);
    function freeCell(s, rand) {
        for (let k = 0; k < 400; k++) { const x = Math.floor(rand() * s.w), y = Math.floor(rand() * s.h); if (!occupied(s, x, y)) return [x, y]; }
        for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (!occupied(s, x, y)) return [x, y];
        return null;
    }
    /** poser la bonne lettre (et les pièges) */
    function place(s, rand) {
        s.items = [];
        const L = word(s)[s.li], p = freeCell(s, rand); if (!p) { s.over = true; return; }
        s.items.push({x: p[0], y: p[1], l: L, ok: true});
        for (let k = 0; k < s.decoys; k++) {
            const q = freeCell(s, rand); if (!q) break;
            let d; do { d = String.fromCharCode(65 + Math.floor(rand() * 26)); } while (d === L);
            s.items.push({x: q[0], y: q[1], l: d, ok: false});
        }
    }
    /** changer de direction (mise en file : deux appuis rapides font un virage serré) ; demi-tour refusé */
    function fTurn(s, p, dir) {
        const sn = s.snakes[p]; if (!sn || !sn.alive || !DIRS[dir]) return false;
        const last = sn.queue.length ? sn.queue[sn.queue.length - 1] : sn.dir;
        if (dir === last || dir === OPP[last] || sn.queue.length >= 3) return false;
        sn.queue.push(dir); return true;
    }
    /** un pas de tout le monde ; rend {ate: [p…], died: [p…], word: true si un nom est fini} */
    function fStep(s, rand) {
        if (s.over) return {ate: [], died: []};
        s.steps++;
        const heads = s.snakes.map(sn => {
            if (!sn.alive) return null;
            if (sn.queue.length) sn.dir = sn.queue.shift();
            const [dx, dy] = DIRS[sn.dir]; let x = sn.body[0][0] + dx, y = sn.body[0][1] + dy;
            if (!s.walls) { x = (x + s.w) % s.w; y = (y + s.h) % s.h; }
            return [x, y];
        });
        const ate = [], died = [], wrong = [];
        // ce que chacun mange (la queue avance sauf s'il grandit)
        const eat = heads.map(h => (h ? s.items.find(it => it.x === h[0] && it.y === h[1]) || null : null));
        // les corps après le pas (queue retirée si pas de croissance)
        const bodies = s.snakes.map((sn, i) => { if (!sn.alive) return []; const grow = sn.grow > 0 || (eat[i] && eat[i].ok); return grow ? sn.body : sn.body.slice(0, -1); });
        s.snakes.forEach((sn, i) => {
            const h = heads[i]; if (!h) return;
            let dead = s.walls && (h[0] < 0 || h[1] < 0 || h[0] >= s.w || h[1] >= s.h);
            if (!dead) dead = bodies.some(b => b.some(([a, c]) => a === h[0] && c === h[1]));
            if (!dead) dead = heads.some((o, j) => j !== i && o && o[0] === h[0] && o[1] === h[1]);
            if (dead) died.push(i);
        });
        s.snakes.forEach((sn, i) => {
            const h = heads[i]; if (!h) return;
            if (died.includes(i)) { sn.alive = false; return; }
            sn.body.unshift(h);
            const it = eat[i];
            if (it && it.ok) { sn.got++; sn.grow += 1; ate.push(i); }
            else if (it && !it.ok) { wrong.push(i); s.items = s.items.filter(x => x !== it); if (sn.body.length > 3) { sn.body.pop(); } }
            if (sn.grow > 0) sn.grow--; else sn.body.pop();
        });
        let finished = false;
        if (ate.length) {
            s.li++;
            if (s.li >= word(s).length) { s.done++; s.wi++; s.li = 0; finished = true; }
            place(s, rand);
        }
        const alive = s.snakes.map((sn, i) => (sn.alive ? i : -1)).filter(i => i >= 0);
        if (s.snakes.length === 1 ? !alive.length : alive.length <= 1) {
            s.over = true;
            if (s.snakes.length === 2) s.winner = alive.length === 1 ? alive[0] : (s.snakes[0].got > s.snakes[1].got ? 0 : s.snakes[1].got > s.snakes[0].got ? 1 : -1);
        }
        s.last = {ate, died, wrong, finished};
        return s.last;
    }
    /** un joueur automatique (essais, et le 💡) : la direction sûre qui rapproche de la bonne lettre */
    function fAuto(s, p) {
        const sn = s.snakes[p]; if (!sn?.alive) return null;
        const target = s.items.find(it => it.ok), [hx, hy] = sn.body[0];
        let best = null;
        for (const d of Object.keys(DIRS)) {
            if (d === OPP[sn.dir]) continue;
            let x = hx + DIRS[d][0], y = hy + DIRS[d][1];
            if (!s.walls) { x = (x + s.w) % s.w; y = (y + s.h) % s.h; } else if (x < 0 || y < 0 || x >= s.w || y >= s.h) continue;
            if (s.snakes.some(o => o.alive && o.body.slice(0, -1).some(([a, b]) => a === x && b === y))) continue;
            if (s.items.some(it => !it.ok && it.x === x && it.y === y)) continue;
            // la place libre autour (pour ne pas s'enfermer)
            const seen = new Set([x + ',' + y]), todo = [[x, y]]; let room = 0;
            while (todo.length && room < 60) { const [a, b] = todo.pop(); room++; for (const v of Object.values(DIRS)) { let u = a + v[0], w = b + v[1]; if (!s.walls) { u = (u + s.w) % s.w; w = (w + s.h) % s.h; } if (u < 0 || w < 0 || u >= s.w || w >= s.h || seen.has(u + ',' + w)) continue; if (s.snakes.some(o => o.alive && o.body.some(([q, r]) => q === u && r === w))) continue; seen.add(u + ',' + w); todo.push([u, w]); } }
            const dist = target ? Math.abs(target.x - x) + Math.abs(target.y - y) : 0;
            const v = (room >= Math.min(60, sn.body.length + 2) ? 100 : room) - dist;
            if (!best || v > best.v) best = {v, d};
        }
        return best ? best.d : null;
    }

    /* ═════════════════ 🧱 LE MUR DE BRIQUES ═════════════════ */
    const BW = 480, BH = 640;
    /** vitesse de la balle (unités par seconde) selon le niveau 1 à 5 ; slow : mode lent */
    const ballSpeed = (lv, slow = false) => [300, 360, 430, 510, 600][clamp(Number(lv) || 2, 1, 5) - 1] * (slow ? 0.65 : 1);
    function bCreate(o = {}) {
        const rows = clamp(Number(o.rows) || 6, 3, 12), cols = clamp(Number(o.cols) || 8, 4, 14), lv = clamp(Number(o.speed) || 2, 1, 5);
        const top = 70, gap = 4, bw = (BW - 20 - gap * (cols - 1)) / cols, bh = 22;
        const bricks = [];
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) bricks.push({x: 10 + c * (bw + gap), y: top + r * (bh + gap), w: bw, h: bh, hp: o.tough && r < 2 ? 2 : 1, r, c});
        const pw = [120, 100, 90, 80, 70][lv - 1] * (o.wide ? 1.35 : 1);
        return {W: BW, H: BH, rows, cols, bricks, left: bricks.length, total: bricks.length, paddle: {x: BW / 2, y: BH - 40, w: pw, h: 14}, ball: {x: BW / 2, y: BH - 40 - 10, vx: 0, vy: 0, r: 8, stuck: true},
            speed: ballSpeed(lv, !!o.slow), lives: clamp(Number(o.lives) || 3, 1, 9), score: 0, over: false, won: false, hits: 0, slow: !!o.slow};
    }
    /** déplacer la raquette (centre x) ; la balle posée suit */
    function bPaddle(s, x) { const p = s.paddle; p.x = clamp(x, p.w / 2, s.W - p.w / 2); if (s.ball.stuck) { s.ball.x = p.x; s.ball.y = p.y - s.ball.r - 2; } }
    function bLaunch(s, rand = Math.random) {
        const b = s.ball; if (!b.stuck || s.over) return false;
        const a = (-Math.PI / 2) + (rand() - 0.5) * 0.7; b.vx = Math.cos(a) * s.speed; b.vy = Math.sin(a) * s.speed; b.stuck = false; return true;
    }
    /** avancer de dt secondes ; rend {broke, lost, won, paddle} */
    function bStep(s, dt) {
        const out = {broke: 0, lost: false, won: false, paddle: false, wall: false};
        if (s.over) return out;
        const b = s.ball; if (b.stuck) return out;
        const steps = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * dt / (b.r * 0.8)));
        const h = dt / steps;
        for (let k = 0; k < steps; k++) {
            b.x += b.vx * h; b.y += b.vy * h;
            if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); out.wall = true; }
            if (b.x > s.W - b.r) { b.x = s.W - b.r; b.vx = -Math.abs(b.vx); out.wall = true; }
            if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); out.wall = true; }
            // la raquette
            const p = s.paddle;
            if (b.vy > 0 && b.y + b.r >= p.y - p.h / 2 && b.y - b.r <= p.y + p.h / 2 && b.x >= p.x - p.w / 2 - b.r && b.x <= p.x + p.w / 2 + b.r) {
                const off = clamp((b.x - p.x) / (p.w / 2), -1, 1), a = -Math.PI / 2 + off * 1.05, sp = Math.hypot(b.vx, b.vy);
                b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = p.y - p.h / 2 - b.r; out.paddle = true; s.hits++;
            }
            // les briques (une seule par petit pas)
            for (const br of s.bricks) {
                if (br.hp <= 0) continue;
                const nx = clamp(b.x, br.x, br.x + br.w), ny = clamp(b.y, br.y, br.y + br.h), dx = b.x - nx, dy = b.y - ny;
                if (dx * dx + dy * dy > b.r * b.r) continue;
                const penX = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r)), penY = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
                if (penX < penY) b.vx = b.x < br.x + br.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); else b.vy = b.y < br.y + br.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy);
                br.hp--; if (br.hp <= 0) { s.left--; out.broke++; s.score += 10 + (s.rows - br.r) * 2; }
                break;
            }
            // pas de balle presque horizontale (elle tournerait sans fin)
            const sp = Math.hypot(b.vx, b.vy); if (Math.abs(b.vy) < sp * 0.25) { b.vy = Math.sign(b.vy || -1) * sp * 0.25; b.vx = Math.sign(b.vx || 1) * Math.sqrt(sp * sp - b.vy * b.vy); }
            if (!s.left) { s.over = true; s.won = true; out.won = true; return out; }
            if (b.y - b.r > s.H) {
                s.lives--; out.lost = true;
                if (s.lives <= 0) { s.over = true; return out; }
                b.stuck = true; b.vx = b.vy = 0; bPaddle(s, s.paddle.x); return out;
            }
        }
        return out;
    }
    /** la part dévoilée (0 à 1) */
    const bRevealed = s => 1 - s.left / s.total;

    const API = {
        cartons: {SHAPES, cells, fits, create: cCreate, start: cStart, spawn, move: cMove, rotate: cRotate, down: cDown, drop: cDrop, hold: cHold, ghostY, peek: cPeek, gravityMs, LINE_PTS, auto: cAuto},
        facteur: {DIRS, OPP, letters, create: fCreate, turn: fTurn, step: fStep, word, auto: fAuto, ms: snakeMs},
        briques: {create: bCreate, paddle: bPaddle, launch: bLaunch, step: bStep, revealed: bRevealed, speed: ballSpeed, W: BW, H: BH},
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_REFLEXES = API;
})(typeof window !== 'undefined' ? window : globalThis);
