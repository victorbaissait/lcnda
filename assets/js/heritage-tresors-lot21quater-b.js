/**
 * ✨ Trésors — lot 21 quater (2/4) : 🎲 Jeux sur papier (aides communes : ext.L21, ext.L21t, ext.L21q).
 *  Mots fléchés (un raccourci : la grille « ➡️ Mots fléchés » ajoutée au générateur des 🔠 mots croisés et mots mêlés, lot 21),
 *  rébus des prénoms (la première lettre de chaque dessin, des mots français), sudoku des portraits (4 × 4 ou 6 × 6, une seule solution),
 *  cherche-et-trouve (une foule dessinée où se cachent les médaillons des ancêtres), petit bac des ancêtres, cahier de vacances de la
 *  famille, cadavre exquis (à l'écran, rien n'est gardé), photo à gratter (à l'écran).
 *  Les jeux laissent de côté les vivants, les fiches confidentielles et les personnes « respect » (H.play) ; rien ne part sur Internet.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, L = () => ext.L21t, Q = () => ext.L21q;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const B = ext.L21qb = {};
    const players = tr => tr.people.filter(p => H().play(p));

    /* ═════════ ➡️ 12. Les mots fléchés (raccourci) ═════════ */
    F.push({key: 'mots-fleches', group: 'jouer', icon: '➡️', title: 'Les mots fléchés de la famille', desc: 'La grille des mots croisés, en mots fléchés : chaque définition courte (« Métier de Pierre », « Village natal de Rosalie ») dans la case qui précède son mot. Avec la solution.', render: (host, T) => H().renderWords(host, T, 'arrow')});
    ext.tresorRelated['mots-fleches'] = [[i18n('🔠 Mots croisés et mots mêlés'), () => ext.tresors.open('mots-croises')]];

    /* ═════════ 🧩 13. Le rébus des prénoms ═════════ */
    // les dessins et leur mot (en français : c'est la première lettre du mot français qui compte)
    B.PICS = {A: [['🐝', 'abeille'], ['🍍', 'ananas'], ['✈️', 'avion']], B: [['🍌', 'banane'], ['⛵', 'bateau'], ['🎈', 'ballon']], C: [['🐱', 'chat'], ['🥕', 'carotte'], ['🍒', 'cerise']], D: [['🐬', 'dauphin'], ['🎲', 'dé'], ['🦖', 'dinosaure']],
        E: [['🐘', 'éléphant'], ['🧽', 'éponge'], ['🪜', 'échelle']], F: [['🍓', 'fraise'], ['🌸', 'fleur'], ['🔥', 'feu']], G: [['🎂', 'gâteau'], ['🦒', 'girafe'], ['🐸', 'grenouille']], H: [['🦉', 'hibou'], ['🚁', 'hélicoptère'], ['🦔', 'hérisson']],
        I: [['🏝️', 'île'], ['🦎', 'iguane']], J: [['🧃', 'jus'], ['👖', 'jean']], K: [['🥝', 'kiwi'], ['🦘', 'kangourou']], L: [['🦁', 'lion'], ['🌙', 'lune'], ['🐰', 'lapin']], M: [['🏠', 'maison'], ['🐑', 'mouton'], ['🍯', 'miel']],
        N: [['☁️', 'nuage'], ['👃', 'nez'], ['🪺', 'nid']], O: [['🐦', 'oiseau'], ['🍊', 'orange'], ['👂', 'oreille']], P: [['🍐', 'poire'], ['🐧', 'pingouin'], ['🐟', 'poisson']], Q: [['🎳', 'quille']], R: [['🌹', 'rose'], ['🦊', 'renard'], ['🤖', 'robot']],
        S: [['🐍', 'serpent'], ['☀️', 'soleil'], ['🐭', 'souris']], T: [['🐢', 'tortue'], ['🍅', 'tomate'], ['🚂', 'train']], U: [['🏭', 'usine']], V: [['🚲', 'vélo'], ['🐄', 'vache'], ['🌋', 'volcan']], W: [['🚃', 'wagon']], Y: [['🪀', 'yoyo'], ['👀', 'yeux']], Z: [['🦓', 'zèbre']]};
    /** un prénom → [{e, w} | {l}] (une lettre sans dessin reste écrite) */
    B.rebus = (name, R = Math.random) => [...H().up(name)].map(ch => { const l = B.PICS[ch]; if (!l) return {l: ch}; const [e, w] = l[Math.floor(R() * l.length)]; return {e, w}; });
    async function renderRebus(host, T) {
        Q().css(); const tr = await T.tree(), names = [...new Set(players(tr).map(Q().first).filter(n => H().up(n).length >= 3 && H().up(n).length <= 9))];
        if (!names.length) { host.innerHTML = T.empty(i18n('Il faut des prénoms d’ancêtres dans l’arbre.'), {icon: '🧩'}); return; }
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Pour retrouver le prénom, prends la première lettre de chaque dessin. Les dessins se lisent en français (abeille, bateau, chat…).'))}</p>`,
            controls: `<label>${esc(i18n('Le tirage'))}<input type="number" name="seed" min="1" max="9999" value="1" style="width:80px"></label><label class="checkbox-line"><input type="checkbox" name="help"> ${esc(i18n('Avec le nombre de lettres'))}</label>`,
            draw: form => {
                const seed = Number(form.elements.seed.value) || 1, R = T.rng(seed), list = Q().shuffle(names, R).slice(0, 8), rows = list.map(n => ({n, r: B.rebus(n, R)}));
                const one = (x, i, sol) => { const y = 34 + i * 31, w = Math.min(15, 150 / x.r.length); let s = `<text x="16" y="${y + 6}" font-size="6" font-weight="700">${i + 1}.</text>`;
                    x.r.forEach((c, k) => { const cx = 30 + k * w + w / 2; s += c.e ? `<g data-rebus-pic="${esc(c.w)}">${Q().emo(cx, y + 2, Math.min(11, w * 0.8), c.e)}</g>${sol ? `<text x="${H().r(cx)}" y="${y + 13}" text-anchor="middle" font-size="2.6" fill="#555" data-i18n-off lang="fr">${H().x(c.w)}</text>` : ''}` : `<rect x="${H().r(cx - 5)}" y="${y - 5}" width="10" height="12" fill="#fff" stroke="#111" stroke-width="0.4"/><text x="${H().r(cx)}" y="${y + 4}" text-anchor="middle" font-size="8" font-weight="700">${c.l}</text>`; });
                    s += `<line x1="${185 - 46}" y1="${y + 8}" x2="195" y2="${y + 8}" stroke="#999" stroke-width="0.3"/>${sol ? `<text x="167" y="${y + 6}" text-anchor="middle" font-size="6" font-weight="700" fill="#1f4e9a" data-i18n-off>${H().x(x.n)}</text>` : form.elements.help.checked ? `<text x="167" y="${y + 6}" text-anchor="middle" font-size="5" fill="#999">${'_ '.repeat(H().up(x.n).length)}</text>` : ''}`; return s; };
                const head = t => `<text x="105" y="20" text-anchor="middle" font-size="9" font-weight="700">${H().x(t)}</text>`;
                return {pages: [H().a4(head(i18n('Le rébus des prénoms de la famille')) + rows.map((x, i) => one(x, i, false)).join('') + `<text x="105" y="290" text-anchor="middle" font-size="3.4" fill="#555">${H().x(i18n('Prends la première lettre de chaque dessin.'))}</text>`), H().a4(head(i18n('Solution')) + rows.map((x, i) => one(x, i, true)).join(''))],
                    title: i18n('Le rébus des prénoms'), name: 'rebus-prenoms', model: rows};
            }});
    }
    F.push({key: 'rebus-prenoms', group: 'jouer', icon: '🧩', title: 'Le rébus des prénoms', desc: 'Les prénoms des ancêtres cachés dans des dessins : une abeille, un nuage, un nez… prends la première lettre de chacun ! Huit rébus par page, avec la solution.', render: renderRebus});

    /* ═════════ 🔢 14. Le sudoku des portraits ═════════ */
    /** une grille n × n (4 : cases 2 × 2 ; 6 : cases 2 lignes × 3 colonnes) → {sol, puz} ; la grille n'a qu'une solution */
    B.sudoku = (n, seed) => B.sudokuCore(n, ext.tresors.T.rng(seed), {keep: n === 4 ? 5 : 14, shuffle: Q().shuffle});
    /**
     * le générateur, sans écran ni arbre (repris aussi par le 🔢 sudoku jouable de la page Jeu, app-jeu-casse-tete-moteur.js) :
     * n = 4 (cases 2 × 2), 6 (2 × 3) ou 9 (3 × 3) ; R : hasard à graine ; keep : nombre d'indices visés (on n'enlève un chiffre que si
     * la grille garde une seule solution) → {sol, puz, bh, bw} (valeurs 0 … n − 1, −1 = case vide)
     */
    B.sudokuCore = (n, R, {keep = n === 4 ? 5 : n === 6 ? 14 : 28, shuffle} = {}) => {
        const sh = shuffle || ((a, r) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; });
        const bh = n === 9 ? 3 : 2, bw = n / bh;
        const band = a => a.flatMap(x => x), rows = band(sh([...Array(n / bh).keys()], R).map(b => sh([...Array(bh).keys()], R).map(r => b * bh + r))), cols = band(sh([...Array(n / bw).keys()], R).map(b => sh([...Array(bw).keys()], R).map(c => b * bw + c))), sym = sh([...Array(n).keys()], R);
        const sol = rows.map(r => cols.map(c => sym[(bw * (r % bh) + Math.floor(r / bh) + c) % n]));
        const ok = (g, r, c, v) => { for (let i = 0; i < n; i++) if (g[r][i] === v || g[i][c] === v) return false; const r0 = r - r % bh, c0 = c - c % bw; for (let i = 0; i < bh; i++) for (let j = 0; j < bw; j++) if (g[r0 + i][c0 + j] === v) return false; return true; };
        // compter les solutions (jusqu'à lim) : on remplit d'abord la case qui a le moins de possibilités (rapide aussi en 9 × 9)
        const count = (g, lim = 2) => {
            let br = -1, bc = -1, bl = null;
            for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (g[r][c] < 0) { const l = []; for (let v = 0; v < n; v++) if (ok(g, r, c, v)) l.push(v); if (!l.length) return 0; if (!bl || l.length < bl.length) { br = r; bc = c; bl = l; } }
            if (!bl) return 1;
            let t = 0; for (const v of bl) { if (t >= lim) break; g[br][bc] = v; t += count(g, lim - t); g[br][bc] = -1; } return t; };
        const puz = sol.map(r => r.slice()), cells = sh([...Array(n * n).keys()], R);
        for (const k of cells) { const r = Math.floor(k / n), c = k % n, v = puz[r][c]; if (puz.flat().filter(x => x >= 0).length <= keep) break; puz[r][c] = -1; if (count(puz.map(x => x.slice())) !== 1) puz[r][c] = v; }
        return {sol, puz, bh, bw}; };
    async function renderSudoku(host, T) {
        Q().css(); const tr = await T.tree(), pool = players(tr).sort((a, b) => (b.portrait ? 1 : 0) - (a.portrait ? 1 : 0));
        if (pool.length < 4) { host.innerHTML = T.empty(i18n('Il faut au moins quatre ancêtres pour le sudoku.'), {icon: '🔢'}); return; }
        host.innerHTML = `<form class="h-l21-panel h-l21-form h-tr-noprint" data-sd-form data-lc-nosubmit><div><span class="pk-lab">${esc(i18n('La grille'))}</span>${H().seg('n', [['4', i18n('4 × 4 (petits)')], ...(pool.length >= 6 ? [['6', i18n('6 × 6')]] : [])], '4')}</div>
            <button type="button" class="button secondary" data-sd-new>${esc(i18n('🔄 Une autre grille'))}</button><button type="button" class="button secondary" data-sd-check>${esc(i18n('✓ Vérifier'))}</button></form>
            <p class="h-l21-note">${esc(i18n('Chaque portrait une seule fois par ligne, par colonne et par case épaisse. Clique sur une case vide pour changer de portrait.'))}</p><div class="h-l21q-row" data-sd-legend></div><div data-sd-grid></div><p data-sd-msg></p>`;
        const form = host.querySelector('[data-sd-form]'); let n = 4, seed = 1 + Date.now() % 9999, S = null, cur = null, who = [];
        const face = (p, sz = 40) => (T.portraitUrl(p) ? `<img src="${esc(T.portraitUrl(p))}" alt="${esc(T.name(p))}" title="${esc(T.name(p))}">` : `<span title="${esc(T.name(p))}" style="font-size:${sz < 40 ? 12 : 16}px">${esc(((p.first || '?')[0] + (p.last || '')[0]).toUpperCase())}</span>`);
        const draw = () => { const g = host.querySelector('[data-sd-grid]'), bw = n / 2;
            host.querySelector('[data-sd-legend]').innerHTML = who.map((p, i) => `<span class="h-l21-card" style="padding:4px 6px" data-sd-who="${i}">${i + 1}. ${esc(Q().first(p))}</span>`).join('');
            g.innerHTML = `<div class="h-l21q-grid" style="grid-template-columns:repeat(${n},1fr)" data-sd>${cur.map((row, r) => row.map((v, c) => `<button type="button" data-sd-cell="${r},${c}" class="${S.puz[r][c] >= 0 ? 'is-given' : ''}" style="${c % bw === bw - 1 && c < n - 1 ? 'margin-right:4px;' : ''}${r % 2 === 1 && r < n - 1 ? 'margin-bottom:4px;' : ''}">${v >= 0 ? face(who[v]) : ''}</button>`).join('')).join('')}</div>`; };
        const start = () => { n = Number(H().segVal(form, 'n')) || 4; who = pool.slice(0, n); S = B.sudoku(n, seed); cur = S.puz.map(r => r.slice()); draw(); host.querySelector('[data-sd-msg]').textContent = '';
            T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const cell = n === 4 ? 36 : 26, ox = (210 - n * cell) / 2, grid = (g, sol) => g.map((row, r) => row.map((v, c) => `<rect x="${ox + c * cell}" y="${40 + r * cell}" width="${cell}" height="${cell}" fill="${S.puz[r][c] >= 0 || !sol ? '#fff' : '#eef4fb'}" stroke="#111" stroke-width="0.4"/>${v >= 0 ? H().face(T, who[v], ox + c * cell + 3, 43 + r * cell, cell - 6, cell - 6) : ''}`).join('')).join('')
                + [...Array(n + 1).keys()].map(k => `${k % (n / 2) === 0 ? `<line x1="${ox + k * cell}" y1="40" x2="${ox + k * cell}" y2="${40 + n * cell}" stroke="#111" stroke-width="1.4"/>` : ''}${k % 2 === 0 ? `<line x1="${ox}" y1="${40 + k * cell}" x2="${ox + n * cell}" y2="${40 + k * cell}" stroke="#111" stroke-width="1.4"/>` : ''}`).join('');
                const legend = who.map((p, i) => `${H().face(T, p, 20 + (i % 3) * 60, 60 + n * cell + Math.floor(i / 3) * 22, 14, 16)}<text x="${37 + (i % 3) * 60}" y="${70 + n * cell + Math.floor(i / 3) * 22}" font-size="3.8">${H().x(Q().fit(T.name(p), 38, 3.8))}</text>`).join('');
                H().print(i18n('Le sudoku des portraits'), [H().a4(`<text x="105" y="22" text-anchor="middle" font-size="9" font-weight="700">${H().x(i18n('Le sudoku des portraits'))}</text><text x="105" y="31" text-anchor="middle" font-size="4">${H().x(i18n('Chaque portrait une seule fois par ligne, par colonne et par case épaisse.'))}</text>${grid(S.puz, false)}${legend}`), H().a4(`<text x="105" y="22" text-anchor="middle" font-size="7">${H().x(i18n('Solution'))}</text>${grid(S.sol, true)}`)]); }}}); };
        host.addEventListener('click', e => { const s = e.target.closest('[data-seg] [data-v]'); if (s) { s.parentElement.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b === s))); start(); return; }
            if (e.target.closest('[data-sd-new]')) { seed++; start(); return; }
            if (e.target.closest('[data-sd-check]')) { const bad = cur.some((row, r) => row.some((v, c) => v >= 0 && v !== S.sol[r][c])), full = cur.every(row => row.every(v => v >= 0)); const m = host.querySelector('[data-sd-msg]'); m.className = bad ? 'h-l21t-ko' : 'h-l21t-ok'; m.textContent = bad ? i18n('Il y a une erreur quelque part.') : full ? i18n('Bravo, la grille est juste !') : i18n('Pas d’erreur pour l’instant, continue !'); return; }
            const b = e.target.closest('[data-sd-cell]'); if (!b) return; const [r, c] = b.dataset.sdCell.split(',').map(Number); if (S.puz[r][c] >= 0) return; cur[r][c] = cur[r][c] + 1 >= n ? -1 : cur[r][c] + 1; draw(); });
        start();
    }
    F.push({key: 'sudoku-portraits', group: 'jouer', icon: '🔢', title: 'Le sudoku des portraits', desc: 'Un sudoku avec les portraits des ancêtres à la place des chiffres : 4 × 4 pour les petits, 6 × 6 pour les grands. À l’écran ou à imprimer, avec la solution.', render: renderSudoku});

    /* ═════════ 🔎 15. Le cherche-et-trouve ═════════ */
    B.seek = (T, tr, seed) => { const R = T.rng(seed), who = Q().shuffle(players(tr), R).slice(0, 6), objs = [['🐈', N('le chat')], ['🔑', N('la clé')], ['🎈', N('le ballon rouge')], ['🧺', N('le panier')]], spots = [], taken = [];
        const free = (w, h) => { for (let t = 0; t < 300; t++) { const x = 14 + R() * (182 - w), y = 50 + R() * (190 - h); if (!taken.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y)) { taken.push({x, y, w, h}); return {x, y}; } } return {x: 14 + R() * 170, y: 50 + R() * 180}; };
        who.forEach(p => { const {x, y} = free(9, 9); spots.push({p, x: x + 4.5, y: y + 4.5}); }); objs.forEach(([e, l]) => { const {x, y} = free(8, 8); spots.push({e, l, x: x + 4, y: y + 4}); });
        const crowd = []; for (let k = 0; k < 70; k++) { const {x, y} = free(7, 12); crowd.push({x: x + 3.5, y: y + 12, f: R() < 0.5, age: R() < 0.2 ? 'child' : R() < 0.15 ? 'old' : 'adult', c: ['#c0392b', '#2471a3', '#1e6b3a', '#a87b12', '#6a1b9a'][Math.floor(R() * 5)]}); }
        return {spots, crowd}; };
    async function renderSeek(host, T) {
        Q().css(); const tr = await T.tree();
        if (players(tr).length < 2) { host.innerHTML = T.empty(i18n('Il faut au moins deux ancêtres dans l’arbre.'), {icon: '🔎'}); return; }
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une grande fête de village dessinée : retrouve les médaillons des ancêtres cachés dans la foule, et quelques objets perdus. La solution est en page 2.'))}</p>`,
            controls: `<label>${esc(i18n('Le tirage'))}<input type="number" name="seed" min="1" max="9999" value="1" style="width:80px"></label>`,
            draw: form => {
                const {spots, crowd} = B.seek(T, tr, Number(form.elements.seed.value) || 1), r = H().r;
                let scene = `<rect x="10" y="30" width="190" height="215" fill="#dceefb" stroke="#111" stroke-width="0.8"/><rect x="10" y="120" width="190" height="125" fill="#cfe8b4"/>`;
                for (let k = 0; k < 6; k++) scene += `<g><rect x="${14 + k * 31}" y="${84 + (k % 2) * 6}" width="24" height="${30 - (k % 2) * 6}" fill="${['#f3e0c0', '#e8d2b0', '#f6ead6'][k % 3]}" stroke="#111" stroke-width="0.4"/><path d="M${12 + k * 31},${84 + (k % 2) * 6} L${26 + k * 31},${72 + (k % 2) * 6} L${40 + k * 31},${84 + (k % 2) * 6} Z" fill="#b5523b" stroke="#111" stroke-width="0.4"/></g>`;
                for (let k = 0; k < 9; k++) scene += `<path d="M${20 + k * 22},${122} q11,-8 22,0" fill="none" stroke="#7a2f2f" stroke-width="0.4"/>${[0, 1, 2].map(j => `<path d="M${22 + k * 22 + j * 7},${124} l3,4 l3,-4 Z" fill="${['#c0392b', '#f4d03f', '#2471a3'][j]}"/>`).join('')}`;
                crowd.forEach(c => { scene += L().figure(c.x, c.y, 7, {gender: c.f ? 'female' : 'male'}, c.age).replace(/fill="#(5a6e9e|3d5a3d)"/, `fill="${c.c}"`); });
                const target = (s, i, sol) => (s.p ? `<g data-seek="${s.p.id}"><circle cx="${r(s.x)}" cy="${r(s.y)}" r="4.4" fill="#fff" stroke="#a87b12" stroke-width="0.8"/>${T.portraitUrl(s.p) ? `<defs><clipPath id="l21q-sk${sol ? 's' : ''}${i}"><circle cx="${r(s.x)}" cy="${r(s.y)}" r="3.8"/></clipPath></defs><image href="${esc(T.portraitUrl(s.p))}" x="${r(s.x - 3.8)}" y="${r(s.y - 3.8)}" width="7.6" height="7.6" preserveAspectRatio="xMidYMid slice" clip-path="url(#l21q-sk${sol ? 's' : ''}${i})"/>` : `<text x="${r(s.x)}" y="${r(s.y + 1.4)}" text-anchor="middle" font-size="3.6" font-weight="700" fill="#a87b12">${H().x(((s.p.first || '?')[0] + (s.p.last || '')[0]).toUpperCase())}</text>`}</g>`
                    : `<g data-seek-obj="${i}">${Q().emo(s.x, s.y, 5.5, s.e)}</g>`) + (sol ? `<circle cx="${r(s.x)}" cy="${r(s.y)}" r="7" fill="none" stroke="#e53935" stroke-width="1"/>` : '');
                const list = spots.map((s, i) => { const x = 14 + (i % 2) * 96, y = 254 + Math.floor(i / 2) * 7.5; return `<text x="${x}" y="${y}" font-size="3.8">☐ ${H().x(s.p ? i18n('le médaillon de {name}', {name: T.name(s.p)}) : i18n(s.l))}</text>`; }).join('');
                const title = i18n('Cherche et trouve à la fête du village');
                return {pages: [H().a4(`<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700">${H().x(title)}</text>${scene}${spots.map((s, i) => target(s, i, false)).join('')}${list}`), H().a4(`<text x="105" y="20" text-anchor="middle" font-size="7">${H().x(i18n('Solution'))}</text>${scene}${spots.map((s, i) => target(s, i, true)).join('')}`)], title, name: 'cherche-et-trouve'};
            }});
    }
    F.push({key: 'cherche-trouve', group: 'jouer', icon: '🔎', title: 'Le cherche-et-trouve des ancêtres', desc: 'Une fête de village dessinée, avec une foule de petits personnages : retrouve les médaillons des ancêtres et les objets perdus. Avec la solution.', render: renderSeek});

    /* ═════════ 🅰️ 16. Le petit bac des ancêtres ═════════ */
    const BAC = [['prenom', N('Un prénom')], ['lieu', N('Un village ou une ville')], ['metier', N('Un métier d’autrefois')], ['objet', N('Un objet d’autrefois')], ['animal', N('Un animal de la ferme')], ['plat', N('Un plat ou un gâteau')]];
    B.BAC = BAC; // les colonnes, reprises par le petit bac jouable à l'écran (🎲 Jeu, app-jeu-mots3.js)
    B.bacFamily = (T, tr, letter) => { const pp = players(tr), st = w => H().up(w).startsWith(letter), u = a => [...new Set(a.filter(Boolean))];
        return {prenom: u(pp.map(Q().first)).filter(st), lieu: u(pp.flatMap(p => [T.place(tr, p.bplace), T.place(tr, p.dplace)])).filter(st), metier: u(pp.map(p => p.occ)).filter(st)}; };
    async function renderBac(host, T) {
        Q().css(); const tr = await T.tree(), pp = players(tr);
        const letters = [...new Set(pp.flatMap(p => [Q().first(p), p.last, T.place(tr, p.bplace)]).map(w => H().up(w)[0]).filter(c => c && !'KWXYZQ'.includes(c)))];
        host.innerHTML = `<div class="h-l21q-stage" data-bac><p class="h-l21-note">${esc(i18n('Tire une lettre, lance le sablier : chacun écrit un mot par colonne qui commence par cette lettre. Un mot que personne d’autre n’a trouvé vaut 2 points.'))}</p>
            <div class="h-l21q-row"><button type="button" class="button" data-bac-draw>${esc(i18n('🎲 Tirer une lettre'))}</button><span class="h-l21q-timer" data-bac-timer></span></div><div class="h-l21q-big" data-bac-letter>?</div>
            <ul class="h-l21-list">${BAC.map(([k, l]) => `<li data-bac-cat="${k}"><b>${esc(i18n(l))}</b></li>`).join('')}</ul><p><button type="button" class="button secondary" data-bac-show hidden>${esc(i18n('👀 Les réponses de la famille'))}</button></p><div data-bac-fam></div></div>`;
        let letter = '';
        host.addEventListener('click', e => {
            if (e.target.closest('[data-bac-draw]')) { const pool = letters.length ? letters : 'ABCDEFGHIJLMNOPRST'.split(''); letter = pool[Math.floor(Math.random() * pool.length)]; host.querySelector('[data-bac-letter]').textContent = letter; host.querySelector('[data-bac-fam]').innerHTML = ''; host.querySelector('[data-bac-show]').hidden = false;
                Q().timer(host.querySelector('[data-bac-timer]'), 120, () => T.toast(i18n('Stop ! Le temps est écoulé.'), 'success')); }
            if (e.target.closest('[data-bac-show]') && letter) { const f = B.bacFamily(T, tr, letter), rows = [['prenom', f.prenom], ['lieu', f.lieu], ['metier', f.metier]].filter(([, l]) => l.length);
                host.querySelector('[data-bac-fam]').innerHTML = rows.length ? `<ul class="h-l21-list" data-bac-answers>${rows.map(([k, l]) => `<li><b>${esc(i18n((BAC.find(x => x[0] === k) || [])[1]))}</b> : ${esc(l.slice(0, 8).join(', '))}</li>`).join('')}</ul>` : `<p class="h-l21-note">${esc(i18n('Aucun mot de l’arbre ne commence par {l}.', {l: letter}))}</p>`; } });
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const cw = 277 / (BAC.length + 1); let s = `<text x="148.5" y="16" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Le petit bac des ancêtres'))}</text>`;
            [i18n('Lettre', {ctx: 'alphabet'}), ...BAC.map(x => i18n(x[1])), i18n('Points', {ctx: 'points'})].forEach((h, i) => { const w = i === 0 || i === BAC.length + 1 ? cw / 2 : cw, x = 10 + (i === 0 ? 0 : cw / 2 + (i - 1) * cw); s += `<rect x="${H().r(x)}" y="24" width="${H().r(w)}" height="14" fill="#eef4fb" stroke="#111" stroke-width="0.4"/>${H().lines(H().r(x + w / 2), 30, H().wrap(h, Math.floor(w / 2.2)).slice(0, 2), 3.4, 1.2, 'text-anchor="middle" font-weight="700"')}`;
                for (let r = 0; r < 10; r++) s += `<rect x="${H().r(x)}" y="${38 + r * 16.5}" width="${H().r(w)}" height="16.5" fill="none" stroke="#111" stroke-width="0.3"/>`; });
            H().print(i18n('Le petit bac des ancêtres'), [H().a4(s, true)], true); }}});
    }
    F.push({key: 'petit-bac', group: 'jouer', icon: '🅰️', title: 'Le petit bac des ancêtres', desc: 'Une lettre, un sablier, et des colonnes : un prénom, un village, un métier d’autrefois, un objet, un animal de la ferme, un plat. Avec les réponses tirées de l’arbre, et la feuille à imprimer.', render: renderBac});

    /* ═════════ 📓 17. Le cahier de vacances de la famille ═════════ */
    async function renderHoliday(host, T) {
        Q().css(); const tr = await T.tree(), fam = Q().fam(T, tr), pp = players(tr);
        if (pp.length < 3) { host.innerHTML = T.empty(i18n('Il faut au moins trois ancêtres dans l’arbre.'), {icon: '📓'}); return; }
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un petit cahier de cinq pages pour les enfants : relier, calculer, chercher des mots, dessiner, vrai ou faux. Les réponses sont à la dernière page.'))}</p>`,
            controls: `<label>${esc(i18n('Le prénom de l’enfant (facultatif)'))}<input name="kid" maxlength="30"></label><label>${esc(i18n('Le tirage'))}<input type="number" name="seed" min="1" max="9999" value="1" style="width:80px"></label>`,
            draw: form => {
                const seed = Number(form.elements.seed.value) || 1, R = T.rng(seed), kid = form.elements.kid.value.trim(), sol = [];
                const head = (t, n) => `<text x="105" y="22" text-anchor="middle" font-size="8" font-weight="700">${H().x(t)}</text><text x="195" y="290" text-anchor="end" font-size="3.6" fill="#777">${n}</text>`;
                const cover = H().a4(`<rect x="15" y="15" width="180" height="267" fill="#fff8e1" stroke="#111" stroke-width="1.2"/><text x="105" y="90" text-anchor="middle" font-size="13" font-weight="800">${H().x(i18n('Mon cahier de vacances'))}</text><text x="105" y="104" text-anchor="middle" font-size="7" font-style="italic">${H().x(i18n('La famille {name}', {name: fam}))}</text>${Q().emo(105, 150, 40, '☀️')}<text x="105" y="220" text-anchor="middle" font-size="6">${H().x(kid ? i18n('Ce cahier appartient à {name}', {name: kid}) : i18n('Ce cahier appartient à : ____________________'))}</text>`);
                const jobs = Q().shuffle(pp.filter(p => p.occ), R).slice(0, 5), right = Q().shuffle(jobs.map(p => p.occ), R);
                let p2 = head(i18n('1. Relie chaque ancêtre à son métier'), 2) + jobs.map((p, i) => `<text x="20" y="${45 + i * 14}" font-size="5">${H().x(T.name(p))}</text><circle cx="98" cy="${44 + i * 14}" r="1.4" fill="#111"/><circle cx="118" cy="${44 + i * 14}" r="1.4" fill="#111"/><text x="124" y="${45 + i * 14}" font-size="5">${H().x(right[i])}</text>`).join('');
                sol.push(i18n('1. {list}', {list: jobs.map(p => `${Q().first(p)} → ${p.occ}`).join(' ; ')}));
                const ages = Q().shuffle(pp.filter(p => p.by && p.dy), R).slice(0, 3);
                p2 += `<text x="20" y="${60 + jobs.length * 14}" font-size="6" font-weight="700">${H().x(i18n('2. Calcule'))}</text>` + ages.map((p, i) => `${H().lines(20, 70 + jobs.length * 14 + i * 22, H().wrap(T.g(p, '{name} est né en {by} et mort en {dy}. Quel âge avait-il ?', '{name} est née en {by} et morte en {dy}. Quel âge avait-elle ?', {name: T.name(p), by: String(p.by), dy: String(p.dy)}), 80), 4.6, 1.3)}<text x="150" y="${80 + jobs.length * 14 + i * 22}" font-size="5">= ______ ${H().x(i18n('ans'))}</text>`).join('');
                sol.push(i18n('2. {list}', {list: ages.map(p => `${Q().first(p)} : ${p.dy - p.by}`).join(' ; ')}));
                const words = Q().shuffle(H().words(T, tr, {min: 3, max: 9}).map(x => x.w), R).slice(0, 8), ws = H().wordSearch(words, 10, false, seed);
                const p3 = head(i18n('3. Les mots mêlés de la famille'), 3) + ws.grid.map((row, r) => row.map((ch, c) => `<rect x="${40 + c * 13}" y="${36 + r * 13}" width="13" height="13" fill="#fff" stroke="#111" stroke-width="0.3"/><text x="${46.5 + c * 13}" y="${45 + r * 13}" text-anchor="middle" font-size="7" font-family="system-ui,sans-serif">${ch}</text>`).join('')).join('') + ws.placed.map((p, i) => `<text x="${30 + (i % 3) * 55}" y="${185 + Math.floor(i / 3) * 9}" font-size="5" font-family="system-ui,sans-serif">☐ ${p.w}</text>`).join('');
                sol.push(i18n('3. Les mots cachés : {list}', {list: ws.placed.map(p => p.w).join(', ')}));
                const old = pp.filter(p => p.by).sort((a, b) => a.by - b.by)[0] || pp[0];
                const p4 = head(i18n('4. Dessine'), 4) + `${H().lines(20, 40, H().wrap(i18n('Dessine la maison où {name} a pu grandir, {where}, vers {y}.', {name: T.name(old), where: T.place(tr, old.bplace) ? T.at(T.place(tr, old.bplace)) : '', y: String(old.by || '')}), 80), 5, 1.3)}<rect x="20" y="56" width="170" height="200" fill="#fff" stroke="#111" stroke-width="0.8"/>`;
                const tf = (ext.L21tb?.trueFalse ? ext.L21tb.trueFalse(T, tr, seed + 3, 6) : []);
                const p5 = head(i18n('5. Vrai ou faux ?'), 5) + tf.map((q, i) => `${H().lines(20, 44 + i * 26, H().wrap(`${i + 1}. ${q.text}`, 72), 5, 1.3)}<text x="20" y="${58 + i * 26}" font-size="5">☐ ${H().x(i18n('Vrai'))}    ☐ ${H().x(i18n('Faux'))}</text>`).join('');
                sol.push(...tf.map((q, i) => `5.${i + 1} ${q.ok ? i18n('Vrai') : i18n('Faux')} — ${q.fix}`));
                return {pages: [cover, H().a4(p2), H().a4(p3), H().a4(p4), H().a4(p5), ...L().textPages(i18n('Les réponses'), sol, {size: 4.4})], title: i18n('Mon cahier de vacances'), name: 'cahier-de-vacances'};
            }});
    }
    F.push({key: 'cahier-vacances', group: 'jouer', icon: '📓', title: 'Le cahier de vacances de la famille', desc: 'Un petit cahier d’exercices avec les ancêtres : relier chacun à son métier, calculer des âges, des mots mêlés, un dessin, un vrai ou faux. Avec les réponses.', render: renderHoliday});

    /* ═════════ ✍️ 18. Le cadavre exquis ═════════ */
    const PARTS = [['qui', N('Qui ?'), N('L’arrière-grand-mère Rosalie')], ['avec', N('Avec qui ?'), N('avec le facteur du village')], ['fait', N('Fait quoi ?'), N('danse la bourrée')], ['ou', N('Où ?'), N('au lavoir')], ['quand', N('Quand ?'), N('un soir de 1902')], ['pourquoi', N('Pourquoi ?'), N('pour gagner une poule')]];
    const IDEAS = {fait: [N('mange une soupe aux choux'), N('chante à tue-tête'), N('cherche ses sabots'), N('trait la vache'), N('écrit une lettre d’amour'), N('fait la sieste'), N('raconte une histoire'), N('perd son chapeau')], pourquoi: [N('pour gagner une poule'), N('parce qu’il pleut'), N('pour faire rire tout le monde'), N('sans savoir pourquoi'), N('pour fêter la moisson'), N('à cause du chat')]};
    B.idea = (T, tr, part, R = Math.random) => { const pp = players(tr), p = pp[Math.floor(R() * pp.length)], pick = a => a[Math.floor(R() * a.length)];
        if (!p) return ''; if (part === 'qui') return T.name(p); if (part === 'avec') return i18n('avec {name}', {name: T.name(pick(pp))});
        if (part === 'ou') { const pl = T.place(tr, pick(pp).bplace); return pl ? T.at(pl) : i18n('au lavoir'); } if (part === 'quand') { const q = pick(pp); return q.by ? i18n('en {y}', {y: String(q.by + 20)}) : i18n('un soir de 1902'); }
        return i18n(pick(IDEAS[part] || IDEAS.fait)); };
    async function renderExquis(host, T) {
        Q().css(); const tr = await T.tree(), done = []; let k = 0, cur = [];
        const draw = () => { const p = PARTS[k];
            host.innerHTML = `<div class="h-l21q-stage" data-cx><p class="h-l21-note">${esc(i18n('Chacun écrit à son tour un morceau de phrase sans voir ce que les autres ont écrit, puis passe l’ordinateur. À la fin, on lit la phrase : rien n’est gardé.'))}</p>
                ${p ? `<p class="h-l21t-q">${esc(i18n('Joueur {n} : {q}', {n: String(k + 1), q: i18n(p[1])}))}</p><form class="h-l21-form" data-cx-form data-lc-nosubmit><label class="h-l21t-wide">${esc(i18n('Ton morceau'))}<input name="w" maxlength="80" placeholder="${esc(i18n(p[2]))}" autocomplete="off"></label>
                    <div class="h-l21t-btns"><button type="button" class="button secondary" data-cx-idea>${esc(i18n('💡 Une idée tirée de l’arbre'))}</button><button type="submit" class="button" data-cx-next>${esc(i18n('Plier et passer →'))}</button></div></form><p class="h-l21-note">${esc(i18n('{n} morceau(x) déjà pliés.', {n: String(k)}))}</p>`
                : `<p class="h-l21t-q" data-cx-sentence>${esc(cur.join(' '))}.</p><button type="button" class="button" data-cx-again>${esc(i18n('🔄 Une autre phrase'))}</button>`}
                ${done.length ? `<h3>${esc(i18n('Les phrases de la partie'))}</h3><ol data-cx-done>${done.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}</div>`; host.querySelector('[name=w]')?.focus(); };
        host.addEventListener('click', e => { if (e.target.closest('[data-cx-idea]')) { host.querySelector('[name=w]').value = B.idea(T, tr, PARTS[k][0]); }
            if (e.target.closest('[data-cx-again]')) { k = 0; cur = []; draw(); } });
        host.addEventListener('submit', e => { if (!e.target.closest('[data-cx-form]')) return; e.preventDefault(); const v = host.querySelector('[name=w]').value.trim() || B.idea(T, tr, PARTS[k][0]); cur.push(k ? v : v.charAt(0).toUpperCase() + v.slice(1)); k++; if (k >= PARTS.length) done.push(cur.join(' ') + '.'); draw(); });
        draw();
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('La feuille à plier (et les phrases de la partie)'), run: () => { let s = `<text x="105" y="18" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Le cadavre exquis de la famille'))}</text>`;
            PARTS.forEach(([, q], i) => { const y = 28 + i * 42; s += `<rect x="15" y="${y}" width="180" height="40" fill="none" stroke="#111" stroke-width="0.5"/><text x="19" y="${y + 7}" font-size="5" font-weight="700">${H().x(`${i + 1}. ${i18n(q)}`)}</text><line x1="15" y1="${y + 40}" x2="195" y2="${y + 40}" stroke="#888" stroke-width="0.3" stroke-dasharray="3 2"/>`; });
            s += `<text x="105" y="288" text-anchor="middle" font-size="3.4" fill="#555">${H().x(i18n('Écris ton morceau, plie la bande vers l’arrière, passe la feuille.'))}</text>`;
            H().print(i18n('Le cadavre exquis de la famille'), [H().a4(s), ...(done.length ? L().textPages(i18n('Les phrases de la partie'), done, {size: 5.4}) : [])]); }}});
    }
    F.push({key: 'cadavre-exquis', group: 'jouer', icon: '✍️', title: 'Le cadavre exquis de la famille', desc: 'Chacun écrit un morceau de phrase sans voir les autres (qui, avec qui, fait quoi, où, quand, pourquoi), avec des idées tirées de l’arbre. Fous rires garantis ; rien n’est gardé.', render: renderExquis});

    /* ═════════ 🪙 19. La photo à gratter ═════════ */
    async function renderScratch(host, T) {
        Q().css(); const tr = await T.tree(), pics = (await Q().pics(T, tr)).filter(x => (x.people || []).every(id => H().play(tr.byId.get(id))));
        if (!pics.length) { host.innerHTML = T.empty(i18n('Aucune photo de famille à utiliser pour l’instant'), {icon: '🪙', hint: i18n('Rattache des photos aux fiches des personnes disparues (Médias) : elles viendront ici.')}); return; }
        let i = Math.floor(Math.random() * pics.length);
        host.innerHTML = `<div class="h-l21q-stage" data-scratch><p class="h-l21-note">${esc(i18n('Gratte l’image avec la souris ou le doigt : qui se cache dessous ? Tout se passe sur l’ordinateur.'))}</p>
            <div style="position:relative;max-width:480px"><canvas class="h-l21q-canvas" width="480" height="480" data-scratch-img style="width:100%"></canvas><canvas width="480" height="480" data-scratch-top style="position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair"></canvas></div>
            <div class="h-l21q-row" style="margin-top:8px"><span data-scratch-pct>0 %</span><button type="button" class="button" data-scratch-who>${esc(i18n('🙋 Qui est-ce ?'))}</button><button type="button" class="button secondary" data-scratch-next>${esc(i18n('🔄 Une autre photo'))}</button></div><p data-scratch-answer></p></div>`;
        const ci = host.querySelector('[data-scratch-img]'), ct = host.querySelector('[data-scratch-top]'), xi = ci.getContext('2d'), xt = ct.getContext('2d');
        const cover = () => { xt.globalCompositeOperation = 'source-over'; const g = xt.createLinearGradient(0, 0, 480, 480); g.addColorStop(0, '#b8bcc2'); g.addColorStop(0.5, '#e4e6ea'); g.addColorStop(1, '#a3a8af'); xt.fillStyle = g; xt.fillRect(0, 0, 480, 480);
            xt.fillStyle = '#555'; xt.font = 'bold 34px system-ui,sans-serif'; xt.textAlign = 'center'; xt.fillText(i18n('Gratte-moi !'), 240, 250); host.querySelector('[data-scratch-answer]').textContent = ''; host.querySelector('[data-scratch-pct]').textContent = '0 %'; };
        const load = () => { const im = new Image(); im.onload = () => { const k = Math.max(480 / im.naturalWidth, 480 / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; xi.fillStyle = '#fff'; xi.fillRect(0, 0, 480, 480); xi.drawImage(im, (480 - w) / 2, (480 - h) / 2, w, h); }; im.src = pics[i].src; cover(); };
        let down = false, n = 0;
        const pct = () => { const d = xt.getImageData(0, 0, 480, 480).data; let z = 0; for (let k = 3; k < d.length; k += 64) if (d[k] === 0) z++; return Math.round(z / (d.length / 64) * 100); };
        const scratch = e => { const r = ct.getBoundingClientRect(), x = (e.clientX - r.left) * 480 / r.width, y = (e.clientY - r.top) * 480 / r.height; xt.globalCompositeOperation = 'destination-out'; xt.beginPath(); xt.arc(x, y, 22, 0, Math.PI * 2); xt.fill(); if (++n % 6 === 0) host.querySelector('[data-scratch-pct]').textContent = `${pct()} %`; };
        ct.addEventListener('pointerdown', e => { down = true; ct.setPointerCapture?.(e.pointerId); scratch(e); }); ct.addEventListener('pointermove', e => { if (down) scratch(e); }); ct.addEventListener('pointerup', () => { down = false; host.querySelector('[data-scratch-pct]').textContent = `${pct()} %`; });
        host.addEventListener('click', e => { if (e.target.closest('[data-scratch-next]')) { i = (i + 1) % pics.length; load(); }
            if (e.target.closest('[data-scratch-who]')) { xt.clearRect(0, 0, 480, 480); const who = (pics[i].people || []).map(id => tr.byId.get(id)).filter(p => H().play(p)); host.querySelector('[data-scratch-answer]').innerHTML = `<b class="h-l21t-ok">${esc(who.length ? T.and(who.map(p => T.name(p))) : pics[i].l)}</b>${pics[i].l ? ` · ${esc(pics[i].l)}` : ''}`; } });
        load();
    }
    F.push({key: 'photo-gratter', group: 'jouer', icon: '🪙', title: 'La photo à gratter', desc: 'Une photo de famille cachée sous une couche argentée : gratte-la à l’écran avec la souris ou le doigt, et devine qui se cache dessous.', render: renderScratch});
})();
