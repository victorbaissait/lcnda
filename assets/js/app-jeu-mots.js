/* LCNDA — 🔤 Jeux de mots (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-mots-moteur.js) :
 * 🔎 Mot mystère (mots mêlés avec les prénoms, noms, lieux et métiers de l'arbre, taille réglable, à imprimer),
 * 🪢 Pendu (seul contre l'arbre, à deux chacun son tour ou contre l'ordinateur), 🔀 Anagrammes (chronomètre, indices, course contre l'ordinateur).
 * Existaient déjà (trésors du lot 25, heritage-tresors-lot25.js) : « Le pendu des prénoms et des lieux » et « Les anagrammes des noms » —
 * leur logique est reprise (X.caps, X.scramble, X.gallows) ; ici ce sont de vrais jeux : parties gardées, joueurs, niveaux, ↶, records.
 * Les mots mêlés à imprimer du trésor « Mots croisés et mots mêlés » (lot 21) restent sur papier ; celui-ci se joue à l'écran et s'imprime aussi.
 * window.LCNDA_JEUX_MOTS_UI : les petites aides communes, aussi pour app-jeu-mots2.js (code secret, taquin, tangram).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, M = () => window.LCNDA_MOTS, P = () => window.LCNDA_JEUX_PLATEAU, Lg = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P() || !M()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const KIND_LAB = {first: 'Un prénom de la famille', last: 'Un nom de famille', places: 'Un lieu de la famille', jobs: 'Un métier de la famille', names: 'Un ancêtre (prénom et nom)'};
    const KIND_OPTS = [['first', '👤 Prénoms'], ['last', '🏷 Noms'], ['places', '📍 Lieux'], ['jobs', '🛠 Métiers']];
    const LEVELS = [['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile']];
    const cleanLevel = v => (['facile', 'moyen', 'difficile'].includes(v) ? v : 'moyen');
    const cleanKinds = v => { const k = (Array.isArray(v) ? v : []).filter(x => M().KINDS.includes(x)); return k.length ? [...new Set(k)] : ['first', 'last', 'places']; };
    const kindsHtml = (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les mots'))}</span><div class="jf-checks jmo-kinds">${KIND_OPTS.map(([k, l]) => h.toggle(`data-jmo-kind="${k}"`, c.kinds.includes(k), i18n(l))).join('')}</div></div>`;
    const levelHtml = (c, h, title = 'Le niveau') => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n(title))}</span>${h.seg('level', LEVELS.map(([k, l]) => [k, h.esc(i18n(l))]), c.level)}</div>`;
    const hintsHtml = (c, h, list = [0, 3, 5, 10]) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', list.map(n => [n, n ? String(n) : h.esc(i18n('Aucun'))]), c.hints)}</div>`;
    /** les cases « Prénoms, Noms, Lieux, Métiers » : au moins une reste cochée */
    function kindChange(t, c, form) {
        if (!t.matches('[data-jmo-kind]')) return false;
        const k = t.dataset.jmoKind, on = t.checked;
        if (on && !c.kinds.includes(k)) c.kinds.push(k);
        if (!on) { if (c.kinds.length <= 1) { t.checked = true; return true; } c.kinds = c.kinds.filter(x => x !== k); }
        return true;
    }
    const pAi = (c, i) => c.players[i]?.ai || '';
    const humansOf = c => c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
    const noHuman = c => (c.players.every(p => p.ai) ? {error: i18n('Il faut au moins une personne pour jouer.')} : null);
    /** un mot gardé dans la partie (sans les personnes : leur nom seulement, pour « Porté par… ») */
    const keepWord = o => ({w: o.w, up: o.up, l: o.l, kind: o.kind, who: (o.who || []).slice(0, 3)});
    const whoLine = o => (o?.who?.length ? i18n('Porté par {list}', {list: o.who.join(', ')}) : '');
    /** les nombres affichés dans les menus de joueurs : les noms d'ancêtres des ordinateurs (comme le Yams) */
    async function aiNames(c) { const out = {}; const list = await P().ancestors(c.seed, 4); c.players.forEach((p, i) => { if (p.ai && list[i]) out[i] = list[i].name; }); return out; }
    const nameOf = (g, i) => (g.cfg.players[i]?.ai && g.aiNames?.[i]) || g.cfg.players[i]?.name || i18n('Joueur {n}', {n: i + 1});
    /** 🖨 des pages A4 (SVG) : les aides d'impression des trésors (ext.L21), sinon un message */
    function printPages(title, pages) {
        const H = window.LCNDA_EXT?.L21;
        if (!H?.print) { window.LCNDA_APP?.toast?.(i18n('L’impression n’est pas disponible ici.'), 'error'); return false; }
        H.print(title, pages); return true;
    }
    const svgX = v => String(v ?? '').replace(/[&<>"]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch]));
    const a4 = inner => (window.LCNDA_EXT?.L21?.a4 ? window.LCNDA_EXT.L21.a4(inner) : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm"><rect width="100%" height="100%" fill="#fff"/>${inner}</svg>`);
    /** un clavier de lettres A-Z (boutons) */
    const keyboard = (attr, state = () => '', disabled = false) => `<div class="jmo-keys" role="group" aria-label="${svgX(i18n('Les lettres'))}">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(ch => { const s = state(ch); return `<button type="button" ${attr}="${ch}" class="${s === 'ok' ? 'is-ok' : s === 'ko' ? 'is-ko' : ''}" ${disabled || s ? 'disabled' : ''}>${ch}</button>`; }).join('')}</div>`;
    const lettersHtml = (up, show) => `<div class="jmo-word" aria-live="polite">${[...up].map((ch, i) => (/[A-Z]/.test(ch) ? `<span class="${show(ch, i) ? 'is-on' : ''}">${show(ch, i) ? ch : '&nbsp;'}</span>` : `<span class="is-sp">${ch === ' ' ? '&nbsp;' : svgX(ch)}</span>`)).join('')}</div>`;
    window.LCNDA_JEUX_MOTS_UI = {KIND_LAB, KIND_OPTS, LEVELS, cleanLevel, cleanKinds, kindsHtml, levelHtml, hintsHtml, kindChange, pAi, humansOf, noHuman, keepWord, whoLine, aiNames, nameOf, printPages, svgX, a4, keyboard, lettersHtml};
    const LEVEL_SEG = (k, v, c) => { if (k === 'level') c.level = cleanLevel(v); if (k === 'hints') c.hints = Number(v) || 0; };

    /* ═════════════════ 🔎 MOT MYSTÈRE ═════════════════ */
    // (groupe « mots 2 ») les mots de la famille, des mots de tous les jours (listes de app-jeu-mots3-moteur.js, LCNDA_MOTS3), ou les deux
    const WS_THEMES = {tous: 'Tous les thèmes', animal: 'Les animaux de la ferme', metier: 'Les métiers d’autrefois', objet: 'Les objets d’autrefois', plat: 'Les plats et les gâteaux', fruit: 'Les fruits et les légumes', nature: 'La campagne'};
    const WS_SRC = {
        clean: c => ({src: ['famille', 'theme', 'mix'].includes(c.src) ? c.src : 'famille', theme: WS_THEMES[c.theme] ? c.theme : 'tous'}),
        html: (c, h) => (window.LCNDA_MOTS3 ? `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('D’où viennent les mots'))}</span>${h.seg('src', [['famille', h.esc(i18n('👪 La famille'))], ['theme', h.esc(i18n('🏡 Mots de tous les jours'))], ['mix', h.esc(i18n('Les deux'))]], c.src)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Le thème'))}</span>${h.seg('theme', Object.entries(WS_THEMES).map(([k, l]) => [k, h.esc(i18n(l))]), c.theme)}</div>` : ''),
        seg: (k, v, c) => { if (k === 'src' || k === 'theme') Object.assign(c, WS_SRC.clean({...c, [k]: v})); },
        pool(people, c, o, kinds = c.kinds) {
            const fam = c.src === 'theme' && window.LCNDA_MOTS3 ? [] : M().words(people, kinds, o);
            const gen = c.src !== 'famille' && window.LCNDA_MOTS3 ? window.LCNDA_MOTS3.themeWords(c.theme, o) : [];
            const seen = new Set(fam.map(x => x.l)); return [...fam, ...gen.filter(x => !seen.has(x.l))];
        },
    };
    const WS_RULES = () => `<p>${i18n('Les mots de la liste sont cachés dans la grille, en ligne droite : de gauche à droite, de haut en bas, et selon le niveau en diagonale ou à l’envers.')}</p>
        <p>${i18n('<b>Trouver un mot</b> : glisse le doigt (ou la souris) de sa première à sa dernière lettre, ou touche la première lettre puis la dernière. Au clavier : flèches, puis Entrée sur la première et sur la dernière lettre.')}</p>
        <p>${i18n('<b>Le mot mystère</b> : quand tous les mots sont trouvés, les lettres qui restent, lues de gauche à droite et de haut en bas, donnent un dernier mot de la famille. Écris-le pour finir (10 points de plus).')}</p>
        <p>${i18n('<b>À plusieurs</b> : chacun son tour ; on rejoue tant qu’on trouve, une erreur passe la main. Chaque lettre d’un mot trouvé rapporte un point. L’ordinateur cherche lui aussi, plus ou moins vite selon son niveau.')}</p>
        <p>${i18n('💡 montre la première lettre d’un mot ; ↶ défait le dernier mot trouvé ; 🖨 imprime la grille et sa solution.')}</p>`;
    J().register({
        key: 'motmystere', short: 'Mot mystère', icon: '🔎', label: '🔎 Mot mystère de la famille', title: 'Mot mystère de la famille', eyebrow: 'MOT MYSTÈRE',
        desc: 'Les prénoms, les noms, les lieux et les métiers de l’arbre cachés dans une grille de lettres ; les lettres qui restent donnent le mot mystère. À l’écran ou imprimé.',
        rulesHint: 'Glisse d’une lettre à l’autre pour entourer un mot. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le mot mystère du goûter', unit: 'mot possible', unitP: 'mots possibles', minPeople: 4,
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: () => ({ai: ''}),
        defaults: () => ({size: 10, level: 'moyen', kinds: ['first', 'last', 'places'], hints: 3, src: 'famille', theme: 'tous', scope: {kind: 'all', gen: 3}}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, size: Math.max(8, Math.min(16, Number(c.size) || 10)), level: cleanLevel(c.level), kinds: cleanKinds(c.kinds), hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, ...WS_SRC.clean(c)}; },
        ready: [{k: 'petit', name: 'Petite grille', hint: '8 × 8, de gauche à droite et de haut en bas', cfg: {size: 8, level: 'facile'}}, {k: 'grand', name: 'Grande grille', hint: '14 × 14, dans tous les sens', cfg: {size: 14, level: 'difficile', kinds: ['first', 'last', 'places', 'jobs']}}],
        fieldsHtml: (c, h) => `${WS_SRC.html(c, h)}<div data-jmo-size></div>${levelHtml(c, h, 'Les sens des mots')}<p class="muted jf-small" data-jmo-dirs>${h.esc(i18n({facile: '→ et ↓ seulement', moyen: '→ ↓ et en diagonale', difficile: 'dans les 8 sens, à l’envers aussi'}[c.level]))}</p>${kindsHtml(c, h)}${hintsHtml(c, h)}`,
        bindFields: (form, c, save, {range, countView}) => range(form.querySelector('[data-jmo-size]'), {label: i18n('Taille de la grille'), min: 8, max: 16, value: c.size, unit: 'cases', def: 10}, v => { c.size = v; save(); countView(); }),
        onSeg: (k, v, c, form) => { LEVEL_SEG(k, v, c); WS_SRC.seg(k, v, c); const el = form.querySelector('[data-jmo-dirs]'); if (el) el.textContent = i18n({facile: '→ et ↓ seulement', moyen: '→ ↓ et en diagonale', difficile: 'dans les 8 sens, à l’envers aussi'}[c.level]); },
        onChange(t, c) { kindChange(t, c); if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: p => P().levelSelect(p),
        usable: (people, c) => WS_SRC.pool(people, c, {min: 3, max: c.size}).length,
        async start(c, {people}, prev) {
            const e = noHuman(c); if (e) return e;
            const pool = WS_SRC.pool(people, c, {min: 3, max: c.size});
            if (pool.length < 4) return {error: i18n('Pas assez de mots dans cet ensemble (il en faut au moins 4). Choisis plus de sortes de mots ou un ensemble plus grand.')};
            const extra = WS_SRC.pool(people, c, {min: 4, max: c.size * c.size}, ['names', ...c.kinds]);
            const b = M().wsBuild(pool, c.size, c.level, c.seed, {extra});
            if (b.placed.length < 3) return {error: i18n('Pas assez de mots dans cet ensemble (il en faut au moins 4). Choisis plus de sortes de mots ou un ensemble plus grand.')};
            return {n: b.n, grid: b.grid, placed: b.placed.map(p => ({...keepWord(p), r: p.r, c: p.c, dr: p.dr, dc: p.dc, f: -1})), mystery: b.mystery ? {...keepWord(b.mystery), cells: b.mystery.cells, f: -1} : null,
                scores: c.players.map(() => 0), wins: prev?.wins?.length === c.players.length ? prev.wins : c.players.map(() => 0), turn: 0, hist: [], hintsLeft: c.hints, hint: null, aiNames: await aiNames(c), ms: 0, finished: false, round: (prev?.round || 0) + 1, status: i18n('{a} / {b} mots', {a: 0, b: b.placed.length})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), N = c.players.length, n = g.n;
            const human = i => !c.players[i]?.ai;
            let anchor = null, drag = null, token = 0, busy = false, flash = '';
            const allFound = () => g.placed.every(p => p.f >= 0);
            const over = () => !!g.finished;
            const R = () => Lg().rng(`${c.seed}:${g.hist.length}:${g.placed.filter(p => p.f >= 0).length}:${g.turn}`);
            const sh = Pl.shell(host, g, api, {game: 'motmystere', title: 'Mot mystère', rulesHtml: WS_RULES,
                canUndo: () => g.hist.length > 0 && !busy, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); }, menu: () => [{icon: '🖨', label: i18n('Imprimer la grille et la solution'), run: print}]});
            const snap = () => { g.hist = [...g.hist, JSON.stringify({placed: g.placed.map(p => p.f), m: g.mystery?.f ?? -1, scores: g.scores, turn: g.turn, finished: !!g.finished})].slice(-60); };
            function undo() {
                const s = g.hist.pop(); if (!s) return; token++; busy = false; const o = JSON.parse(s);
                g.placed.forEach((p, i) => { p.f = o.placed[i]; }); if (g.mystery) g.mystery.f = o.m; g.scores = o.scores; g.turn = o.turn; g.finished = o.finished; g.hint = null; anchor = null;
                status(); api.save(); api.sidebar(); draw();
            }
            const status = () => { g.status = g.finished ? i18n('Partie terminée') : i18n('{a} / {b} mots', {a: g.placed.filter(p => p.f >= 0).length, b: g.placed.length}); };
            const nextTurn = () => { if (N > 1) g.turn = (g.turn + 1) % N; };
            function found(idx, who) {
                const p = g.placed[idx]; if (!p || p.f >= 0) return;
                if (human(who)) snap();
                p.f = who; g.scores[who] += p.l.length; g.hint = null;
                flash = i18n('{name} trouve « {w} » (+{n})', {name: nameOf(g, who), w: p.w, n: p.l.length});
                if (allFound() && !g.mystery) finish();
                status(); api.save(); api.sidebar(); draw();
            }
            function miss(who) { flash = i18n('Pas de mot ici.'); if (N > 1) { if (human(who)) snap(); nextTurn(); } api.save(); draw(); }
            function tryMystery(txt, who) {
                if (!g.mystery || g.mystery.f >= 0) return false;
                const ok = M().letters(txt) === g.mystery.l;
                if (!ok) { flash = i18n('Ce n’est pas le mot mystère.'); if (N > 1) nextTurn(); api.save(); draw(); return false; }
                if (human(who)) snap();
                g.mystery.f = who; g.scores[who] += 10; flash = i18n('{name} trouve le mot mystère : « {w} » (+10)', {name: nameOf(g, who), w: g.mystery.w});
                finish(); status(); api.save(); api.sidebar(); draw(); return true;
            }
            function finish() {
                sh.settle(); g.finished = true;
                const top = Math.max(...g.scores), w = g.scores.map((s, i) => (s === top ? i : -1)).filter(i => i >= 0); g.winners = w;
                if (w.length === 1 && N > 1) g.wins[w[0]]++;
                humansOf(c).forEach(me => Pl.records.add('motmystere', `${c.size}:${c.level}`, N === 1 ? '' : w.includes(me) ? (w.length > 1 ? 'd' : 'w') : 'l', N === 1 ? {v: Math.round(sh.elapsed() / 1000), low: true, label: i18n('{t} pour une grille de {n} × {n}', {t: Pl.fmt(sh.elapsed()), n: c.size})} : null, {g, id: 'r' + me}));
            }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0) || !human(g.turn)) return;
                const left = g.placed.filter(p => p.f < 0);
                if (left.length) { const p = left[Math.floor(R()() * left.length)]; g.hint = [p.r, p.c]; flash = i18n('Un mot commence par la lettre entourée.'); }
                else if (g.mystery) { g.hint = null; flash = i18n('Le mot mystère commence par « {l} ».', {l: g.mystery.l[0]}); }
                g.hintsLeft--; api.save(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.turn) || busy) return;
                busy = true; const my = ++token, lvl = c.players[g.turn].ai, rnd = R();
                const wait = Pl.calm() ? 150 : Math.round(M().wsAiDelay(lvl, rnd) * 1000 / (allFound() ? 2 : 1));
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return; busy = false; if (sh.paused) { draw(); return; }
                    const who = g.turn;
                    if (allFound()) { if (lvl === 'facile' && rnd() < 0.4) miss(who); else tryMystery(g.mystery.l, who); return; }
                    if (lvl === 'facile' && rnd() < 0.25) { miss(who); return; }
                    const left = g.placed.map((p, i) => (p.f < 0 ? i : -1)).filter(i => i >= 0); found(left[Math.floor(rnd() * left.length)], who);
                }, wait);
            }
            const cellsOf = new Map(); // « r,c » → les mots qui passent par là
            g.placed.forEach((p, i) => M().wsCells(p).forEach(([r, cc]) => { const k = `${r},${cc}`; if (!cellsOf.has(k)) cellsOf.set(k, []); cellsOf.get(k).push(i); }));
            const mys = new Set((g.mystery?.cells || []).map(([r, cc]) => `${r},${cc}`));
            function select(a, b) {
                if (over() || !human(g.turn) || busy || sh.paused) return;
                const line = M().wsLine(a, b); anchor = null;
                if (!line || line.length < 2) { draw(); return; }
                const idx = M().wsMatch(g.placed, a, b);
                if (idx >= 0 && g.placed[idx].f < 0) found(idx, g.turn); else if (idx >= 0) { flash = i18n('Ce mot est déjà trouvé.'); draw(); } else miss(g.turn);
            }
            function gridHtml() {
                const sel = drag ? new Set((M().wsLine(drag.a, drag.b) || [drag.a]).map(([r, cc]) => `${r},${cc}`)) : anchor ? new Set([`${anchor[0]},${anchor[1]}`]) : new Set();
                const showLeft = allFound() && g.mystery;
                return `<div class="jmo-grid" style="--n:${n}" role="grid" aria-label="${esc(i18n('La grille de lettres'))}">${g.grid.map((row, r) => [...row].map((ch, cc) => {
                    const k = `${r},${cc}`, ws = (cellsOf.get(k) || []).filter(i => g.placed[i].f >= 0), f = ws.length ? g.placed[ws[0]].f : -1, mf = mys.has(k) && g.mystery?.f >= 0;
                    const cls = [f >= 0 ? 'is-found' : '', mf ? 'is-found is-mys' : '', sel.has(k) ? 'is-sel' : '', showLeft && mys.has(k) && !mf ? 'is-left' : '', g.hint && g.hint[0] === r && g.hint[1] === cc ? 'is-hint' : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="jmo-cell ${cls}" data-r="${r}" data-c="${cc}" ${f >= 0 ? `style="--pc:${esc(c.players[f]?.color || '#000')}"` : mf ? `style="--pc:${esc(c.players[g.mystery.f]?.color || '#000')}"` : ''} aria-label="${esc(ch)} · ${esc(i18n('ligne {r}, colonne {c}', {r: r + 1, c: cc + 1}))}">${ch}</button>`; }).join('')).join('')}</div>`;
            }
            function listHtml() {
                const groups = {}; g.placed.forEach(p => { (groups[p.kind] = groups[p.kind] || []).push(p); });
                return `<div class="jmo-list">${Object.entries(groups).map(([k, l]) => `<div><b>${esc(i18n({first: 'Prénoms', last: 'Noms', places: 'Lieux', jobs: 'Métiers', theme: 'Mots de tous les jours'}[k] || k))}</b><ul>${l.sort((a, b) => a.l.localeCompare(b.l)).map(p => `<li class="${p.f >= 0 ? 'is-done' : ''}" ${p.f >= 0 ? `style="--pc:${esc(c.players[p.f]?.color || '#000')}" title="${esc(whoLine(p))}"` : ''}>${p.f >= 0 ? '✓ ' : ''}${esc(p.l)}</li>`).join('')}</ul></div>`).join('')}</div>`;
            }
            function mysteryHtml() {
                if (!g.mystery) return `<p class="muted jf-small">${esc(i18n('Pas de mot mystère dans cette grille (pas assez de mots de la bonne longueur) : trouve tous les mots.'))}</p>`;
                const m = g.mystery;
                if (m.f >= 0) return `<div class="jmo-mys is-done"><b>🔎 ${esc(i18n('Le mot mystère'))}</b><p class="jf-big">${esc(m.w)}</p><p class="muted jf-small">${esc(i18n(KIND_LAB[m.kind] || ''))}${whoLine(m) ? ` · ${esc(whoLine(m))}` : ''}</p></div>`;
                const can = allFound() && human(g.turn) && !busy && !sh.paused;
                return `<form class="jmo-mys" data-jmo-mys><b>🔎 ${esc(i18n('Le mot mystère'))}</b> <small class="muted">(${esc(api.plural(m.l.length, 'lettre'))})</small>
                    ${allFound() ? `<p class="jf-small">${esc(i18n('Lis les lettres qui restent, de gauche à droite et de haut en bas.'))}</p>` : `<p class="muted jf-small">${esc(i18n('Trouve d’abord tous les mots : les lettres qui resteront donneront le mot mystère.'))}</p>`}
                    <div class="jmo-mys-row"><input name="mys" autocomplete="off" maxlength="40" aria-label="${esc(i18n('Le mot mystère'))}" ${can ? '' : 'disabled'}><button type="submit" class="button small" ${can ? '' : 'disabled'}>✓ ${esc(i18n('Proposer'))}</button></div></form>`;
            }
            function print() {
                const cell = Math.min(11, 170 / n), ox = (210 - n * cell) / 2, oy = 34;
                const grid = sol => g.grid.map((row, r) => [...row].map((ch, cc) => { const hit = sol && ((cellsOf.get(`${r},${cc}`) || []).length || mys.has(`${r},${cc}`)); return `<rect x="${(ox + cc * cell).toFixed(2)}" y="${(oy + r * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" fill="${hit ? (mys.has(`${r},${cc}`) ? '#c9e6ff' : '#ffe08a') : '#fff'}" stroke="#111" stroke-width="0.3"/><text x="${(ox + cc * cell + cell / 2).toFixed(2)}" y="${(oy + r * cell + cell * 0.7).toFixed(2)}" text-anchor="middle" font-size="${(cell * 0.6).toFixed(2)}" font-family="system-ui,sans-serif">${ch}</text>`; }).join('')).join('');
                const list = g.placed.map(p => p.l).sort(), ly = oy + n * cell + 10;
                const wl = list.map((w, i) => `<text x="${20 + (i % 3) * 60}" y="${ly + Math.floor(i / 3) * 7}" font-size="4.6" font-family="system-ui,sans-serif">☐ ${svgX(w)}</text>`).join('');
                const my = g.mystery ? `<text x="20" y="${ly + Math.ceil(list.length / 3) * 7 + 8}" font-size="5" font-family="system-ui,sans-serif">${svgX(i18n('Le mot mystère ({n} lettres) :', {n: g.mystery.l.length}))} ${'_ '.repeat(g.mystery.l.length)}</text>` : '';
                const title = `<text x="105" y="20" text-anchor="middle" font-size="9" font-weight="700">${svgX(i18n('Le mot mystère de la famille'))}</text>`;
                printPages(i18n('Le mot mystère de la famille'), [a4(`${title}${grid(false)}${wl}${my}`), a4(`<text x="105" y="20" text-anchor="middle" font-size="7">${svgX(i18n('Solution'))}</text>${grid(true)}${g.mystery ? `<text x="105" y="${ly}" text-anchor="middle" font-size="6">${svgX(i18n('Le mot mystère : {w}', {w: g.mystery.w}))}</text>` : ''}`)]);
            }
            function draw() {
                const done = over(), me = !done && human(g.turn) && !busy && !sh.paused;
                api.sub(`${i18n('Grille {n} × {n}', {n})} · ${i18n({facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile'}[c.level])} · ${api.plural(g.placed.length, 'mot')}`);
                const w = g.winners || [];
                const msg = done ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne avec {pts} !', {name: nameOf(g, w[0]), pts: api.plural(g.scores[w[0]], 'point')}) : i18n('Égalité à {pts} !', {pts: api.plural(Math.max(...g.scores), 'point')})) : i18n('Grille finie en {t} !', {t: Pl.fmt(g.ms)})}`
                    : sh.paused ? `⏸ ${i18n('En pause')}` : me ? (allFound() ? i18n('{name} : quel est le mot mystère ?', {name: nameOf(g, g.turn)}) : N > 1 ? i18n('À {name} de trouver un mot.', {name: nameOf(g, g.turn)}) : i18n('Trouve les mots de la liste.')) : i18n('{name} cherche…', {name: nameOf(g, g.turn)});
                host.innerHTML = `${sh.bar(c.players.map((pl, i) => ({name: nameOf(g, i), color: pl.color, ai: pl.ai, on: !done && N > 1 && i === g.turn, score: g.scores[i]})))}
                  <div class="goose-game-layout jmo jmo-ws"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="${sh.paused ? 'jp-hide' : ''}">${gridHtml()}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash ? `<p class="muted jf-small" role="status">${esc(flash)}</p>` : ''}
                      ${mysteryHtml()}${listHtml()}
                      ${done ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une nouvelle grille avec les mêmes réglages.'))}</p>` : ''}
                      ${Pl.records.html('motmystere', `${c.size}:${c.level}`, 'Mot mystère')}
                      <p><button type="button" class="button small secondary" data-jmo-print>🖨 ${esc(i18n('Imprimer la grille'))}</button></p>
                      <p class="muted jf-small">${esc(i18n('Glisse d’une lettre à l’autre, ou touche la première puis la dernière lettre. Flèches + Entrée au clavier.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, grid = host.querySelector('.jmo-grid');
                host.querySelector('[data-jmo-print]')?.addEventListener('click', print, sig);
                host.querySelector('[data-jmo-mys]')?.addEventListener('submit', e => { e.preventDefault(); const v = e.target.elements.mys.value; if (v.trim()) tryMystery(v, g.turn); }, sig);
                Pl.gridNav(grid, api.signal, {onEnter: b => click(b)});
                const at = b => [Number(b.dataset.r), Number(b.dataset.c)];
                const click = b => { if (!me) return; const p = at(b); if (!anchor) { anchor = p; flash = ''; draw(); host.querySelector(`.jmo-cell[data-r="${p[0]}"][data-c="${p[1]}"]`)?.focus(); return; } if (anchor[0] === p[0] && anchor[1] === p[1]) { anchor = null; draw(); return; } select(anchor, p); };
                grid?.addEventListener('pointerdown', e => { const b = e.target.closest('.jmo-cell'); if (!b || !me || e.button) return; drag = {a: at(b), b: at(b), moved: false}; }, sig);
                grid?.addEventListener('pointermove', e => {
                    if (!drag) return; const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.jmo-cell'); if (!el || !grid.contains(el)) return;
                    const p = at(el); if (p[0] === drag.b[0] && p[1] === drag.b[1]) return; drag.b = p; drag.moved = true;
                    const line = new Set((M().wsLine(drag.a, drag.b) || [drag.a]).map(([r, cc]) => `${r},${cc}`));
                    grid.querySelectorAll('.jmo-cell').forEach(x => x.classList.toggle('is-sel', line.has(`${x.dataset.r},${x.dataset.c}`)));
                }, sig);
                grid?.addEventListener('pointerup', e => { if (!drag) return; const d = drag; drag = null; if (d.moved) { e.preventDefault(); grid.dataset.jmoDrag = '1'; select(d.a, d.b); } }, sig);
                grid?.addEventListener('click', e => { if (grid.dataset.jmoDrag) { delete grid.dataset.jmoDrag; return; } const b = e.target.closest('.jmo-cell'); if (b) click(b); }, sig);
                if (!done && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════════════ 🪢 PENDU ═════════════════ */
    const HG_RULES = () => `<p>${i18n('Un mot de l’arbre est caché : un prénom, un nom de famille, un lieu ou un métier. On propose une lettre à la fois (clavier de l’écran ou de l’ordinateur).')}</p>
        <p>${i18n('Une bonne lettre se montre partout où elle est ; une mauvaise ajoute un trait au dessin. Trouver tout le mot avant que le dessin soit fini : c’est gagné.')}</p>
        <p>${i18n('<b>Niveaux</b> : facile = 10 erreurs permises et la première lettre donnée ; moyen = 8 erreurs ; difficile = 6 erreurs.')}</p>
        <p>${i18n('<b>Seul</b> : l’ordinateur choisit les mots dans l’arbre. <b>À deux</b> : chacun son tour, l’un choisit un mot (dans l’arbre, au hasard, ou en l’écrivant sans le montrer) et l’autre le devine. <b>Contre l’ordinateur</b> : il te donne des mots et devine les tiens.')}</p>
        <p>${i18n('💡 dévoile une lettre ; ↶ défait la dernière lettre proposée. À la fin, chaque mot trouvé rapporte un point.')}</p>`;
    J().register({
        key: 'pendu', short: 'Pendu', icon: '🪢', label: '🪢 Pendu des noms de la famille', title: 'Pendu des noms de la famille', eyebrow: 'PENDU',
        desc: 'Le jeu du pendu avec les prénoms, les noms, les lieux et les métiers de l’arbre : seul, à deux chacun son tour, ou contre l’ordinateur.',
        rulesHint: 'Propose une lettre à la fois ; trouve le mot avant que le dessin soit fini.',
        namePh: 'Ex : Le pendu du dimanche', unit: 'mot possible', unitP: 'mots possibles', minPeople: 3,
        scope: true, players: {min: 1, max: 2, def: 1},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({level: 'moyen', kinds: ['first', 'last', 'places', 'jobs'], rounds: 5, hints: 3, scope: {kind: 'all', gen: 3}}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, level: cleanLevel(c.level), kinds: cleanKinds(c.kinds), rounds: [3, 5, 10].includes(Number(c.rounds)) ? Number(c.rounds) : 5, hints: [0, 3, 5].includes(Number(c.hints)) ? Number(c.hints) : 3}; },
        ready: [{k: 'enfants', name: 'Pendu facile', hint: '10 erreurs permises, la première lettre donnée', cfg: {level: 'facile', kinds: ['first', 'places']}}, {k: 'fort', name: 'Pendu difficile', hint: '6 erreurs permises, noms et lieux', cfg: {level: 'difficile', kinds: ['last', 'places']}}],
        fieldsHtml: (c, h) => `${levelHtml(c, h)}<p class="muted jf-small">${h.esc(i18n('Facile : 10 erreurs et la première lettre · moyen : 8 · difficile : 6.'))}</p>${kindsHtml(c, h)}
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Mots par joueur'))}</span>${h.seg('rounds', [[3, '3'], [5, '5'], [10, '10']], c.rounds)}</div>${hintsHtml(c, h, [0, 3, 5])}`,
        onSeg: (k, v, c) => { LEVEL_SEG(k, v, c); if (k === 'rounds') c.rounds = Number(v) || 5; },
        onChange(t, c) { kindChange(t, c); if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => (i ? P().levelSelect(p) : ''),
        usable: (people, c) => M().words(people, c.kinds, {min: 4}).length,
        async start(c, {people}, prev) {
            if (c.players[0].ai) c.players[0].ai = '';
            const e = noHuman(c); if (e) return e;
            const pool = M().words(people, c.kinds, {min: 4});
            if (pool.length < 3) return {error: i18n('Pas assez de mots dans cet ensemble (il en faut au moins 3). Choisis plus de sortes de mots ou un ensemble plus grand.')};
            const R = Lg().rng(c.seed + ':pool');
            return {pool: Lg().shuffle(pool, R).slice(0, 400).map(keepWord), k: 0, total: c.rounds * c.players.length, word: null, st: null, phase: 'set', used: [],
                scores: c.players.map(() => 0), played: c.players.map(() => 0), wins: prev?.wins?.length === c.players.length ? prev.wins : c.players.map(() => 0),
                hist: [], hintsLeft: c.hints, aiNames: await aiNames(c), ms: 0, finished: false, round: (prev?.round || 0) + 1, status: i18n('Mot {a} sur {b}', {a: 1, b: c.rounds * c.players.length})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), N = c.players.length, MAX = M().HANG_MAX[c.level] || 8;
            const human = i => !c.players[i]?.ai;
            let token = 0, busy = false, flash = '', secretOpen = false;
            const guesser = () => (N === 1 ? 0 : g.k % 2);
            const setter = () => (N === 1 ? -1 : 1 - guesser());
            const over = () => !!g.finished;
            const R = () => Lg().rng(`${c.seed}:${g.k}:${g.st ? g.st.found.length + g.st.miss.length : 0}`);
            const sh = Pl.shell(host, g, api, {game: 'pendu', title: 'Pendu', rulesHtml: HG_RULES,
                canUndo: () => g.hist.length > 0 && g.phase === 'play' && !busy, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || g.phase !== 'play' || !human(guesser()) || e.ctrlKey || e.metaKey || e.altKey) { if (e.key === 'Enter' && g.phase === 'end') { next(); return true; } return false; } const ch = M().caps(e.key); if (/^[A-Z]$/.test(ch)) { guess(ch); return true; } return false; }});
            const won = () => g.st && M().hangWon(g.st), lost = () => g.st && M().hangLost(g.st, MAX);
            /** un mot de l'arbre pas encore joué dans cette partie */
            const pickWord = () => { const l = g.pool.filter(o => !g.used.includes(o.l)); const L = l.length ? l : g.pool; return L[Math.floor(R()() * L.length)]; };
            function setWord(o) {
                g.word = {...o}; g.used.push(o.l); g.st = M().hangNew(o.up); g.hist = [];
                if (c.level === 'facile') { const f = g.st.up.replace(/[^A-Z]/g, '')[0]; if (f) M().hangGuess(g.st, f); }
                g.phase = 'play'; secretOpen = false; flash = ''; api.save(); draw();
            }
            function guess(ch) {
                if (g.phase !== 'play' || over() || sh.paused) return;
                if (human(guesser())) g.hist = [...g.hist, JSON.stringify(g.st)].slice(-40);
                const r = M().hangGuess(g.st, ch); if (r === 'deja') { g.hist.pop(); return; }
                flash = r === 'ok' ? i18n('« {l} » est dans le mot.', {l: ch}) : i18n('Pas de « {l} ».', {l: ch});
                if (won() || lost()) endWord(); else { api.save(); draw(); }
            }
            function endWord() {
                const who = guesser(), ok = won(); g.phase = 'end'; g.hist = [];
                g.played[who]++; if (ok) g.scores[who]++;
                g.last = {ok, who};
                if (g.k + 1 >= g.total) finish();
                g.status = over() ? i18n('Partie terminée') : i18n('Mot {a} sur {b}', {a: g.k + 2, b: g.total});
                api.save(); api.sidebar(); draw();
            }
            function next() { if (g.phase !== 'end' || over()) return; g.k++; g.word = null; g.st = null; g.phase = 'set'; flash = ''; api.save(); draw(); }
            function finish() {
                sh.settle(); g.finished = true;
                const top = Math.max(...g.scores), w = g.scores.map((s, i) => (s === top ? i : -1)).filter(i => i >= 0); g.winners = w;
                if (w.length === 1 && N > 1) g.wins[w[0]]++;
                humansOf(c).forEach(me => Pl.records.add('pendu', c.level, N === 1 ? '' : w.includes(me) ? (w.length > 1 ? 'd' : 'w') : 'l', N === 1 ? {v: g.scores[me], label: i18n('{n} mots trouvés sur {m}', {n: g.scores[me], m: g.played[me]})} : null, {g, id: 'r' + me}));
            }
            function undo() { const s = g.hist.pop(); if (!s) return; g.st = JSON.parse(s); flash = ''; api.save(); draw(); }
            function giveHint() {
                if (g.phase !== 'play' || !(g.hintsLeft > 0) || !human(guesser())) return;
                const left = M().hangLetters(g.st).filter(ch => !g.st.found.includes(ch)); if (!left.length) return;
                g.hist = [...g.hist, JSON.stringify(g.st)].slice(-40);
                const ch = left[Math.floor(R()() * left.length)]; M().hangGuess(g.st, ch); g.hintsLeft--; flash = i18n('💡 La lettre « {l} ».', {l: ch});
                if (won()) endWord(); else { api.save(); draw(); }
            }
            function maybeAI() {
                if (over() || sh.paused || busy) return;
                if (g.phase === 'set' && (setter() < 0 || !human(setter()))) { setWord(pickWord()); return; }
                if (g.phase === 'play' && !human(guesser())) {
                    busy = true; const my = ++token;
                    setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused) { draw(); return; } guess(M().hangAi(g.st, g.pool, c.players[guesser()].ai, R())); }, Pl.calm() ? 120 : 850);
                }
            }
            const keyState = ch => (!g.st ? '' : g.st.found.includes(ch) ? 'ok' : g.st.miss.includes(ch) ? 'ko' : '');
            function setHtml() {
                const s = setter(), who = guesser();
                const opts = Object.entries(g.pool.reduce((a, o) => { (a[o.kind] = a[o.kind] || []).push(o); return a; }, {})).map(([k, l]) => `<optgroup label="${esc(i18n({first: 'Prénoms', last: 'Noms', places: 'Lieux', jobs: 'Métiers'}[k] || k))}">${l.slice().sort((a, b) => a.l.localeCompare(b.l)).map(o => `<option value="${esc(o.l)}">${esc(o.w)}</option>`).join('')}</optgroup>`).join('');
                return `<div class="jmo-pass"><p class="jf-big">🤫 ${esc(i18n('{name} choisit un mot pour {other}', {name: nameOf(g, s), other: nameOf(g, who)}))}</p>
                    <p class="muted">${esc(i18n('{other} ne regarde pas l’écran.', {other: nameOf(g, who)}))}</p>
                    ${secretOpen ? `<form class="jmo-set" data-jhg-set>
                        <button type="button" class="button" data-jhg-rand>🎲 ${esc(i18n('Un mot de l’arbre au hasard'))}</button>
                        <label>${esc(i18n('ou un mot de l’arbre'))}<select name="pick"><option value="">—</option>${opts}</select></label>
                        <label>${esc(i18n('ou écris ton mot (il reste caché)'))}<input type="password" name="free" maxlength="24" autocomplete="off"></label>
                        <button type="submit" class="button secondary">✓ ${esc(i18n('Valider ce mot'))}</button></form>`
                    : `<button type="button" class="button" data-jhg-open>👀 ${esc(i18n('Je suis {name} : choisir le mot', {name: nameOf(g, s)}))}</button>`}</div>`;
            }
            function playHtml() {
                const end = g.phase === 'end', w = g.word, me = !end && human(guesser()) && !busy && !sh.paused;
                const show = ch => end || g.st.found.includes(ch);
                return `<div class="jmo-hang"><div class="jmo-gallows">${M().gallows(g.st.miss.length, MAX)}<p class="jf-small">${esc(i18n('Erreurs : {n} sur {m}', {n: String(g.st.miss.length), m: String(MAX)}))}</p></div>
                    <div class="jmo-hang-main"><p><b>${esc(i18n(KIND_LAB[w.kind] || 'Un mot'))}</b> · ${esc(api.plural(w.l.length, 'lettre'))}</p>
                    ${lettersHtml(w.up, show)}
                    ${end ? `<p class="jmo-res ${g.last?.ok ? 'is-ok' : 'is-ko'}">${g.last?.ok ? `🎉 <b>${esc(i18n('{name} a trouvé !', {name: nameOf(g, guesser())}))}</b>` : `<b>${esc(i18n('Perdu ! C’était « {w} ».', {w: w.w}))}</b>`} ${esc(whoLine(w))}</p>
                        ${over() ? '' : `<button type="button" class="button" data-jhg-next>➜ ${esc(i18n('Mot suivant'))}</button>`}` : ''}
                    ${end ? '' : keyboard('data-jhg-k', keyState, !me)}</div></div>`;
            }
            function draw() {
                const done = over(), gs = guesser();
                api.sub(`${i18n({facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile'}[c.level])} · ${i18n('Mot {a} sur {b}', {a: Math.min(g.k + 1, g.total), b: g.total})}`);
                const w = g.winners || [];
                const msg = done ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne : {n} !', {name: nameOf(g, w[0]), n: api.plural(g.scores[w[0]], 'mot trouvé', 'mots trouvés')}) : i18n('Égalité : {n} chacun !', {n: api.plural(g.scores[0], 'mot trouvé', 'mots trouvés')})) : i18n('{n} sur {m} !', {n: api.plural(g.scores[0], 'mot trouvé', 'mots trouvés'), m: g.played[0]})}`
                    : sh.paused ? `⏸ ${i18n('En pause')}` : g.phase === 'set' ? i18n('Un nouveau mot…') : g.phase === 'end' ? i18n('Mot fini.') : human(gs) ? i18n('À {name} : propose une lettre.', {name: nameOf(g, gs)}) : i18n('{name} réfléchit…', {name: nameOf(g, gs)});
                host.innerHTML = `${sh.bar(c.players.map((pl, i) => ({name: nameOf(g, i), color: pl.color, ai: pl.ai, on: !done && i === gs, score: g.scores[i], extra: g.round > 1 && N > 1 ? `<small>${esc(api.plural(g.wins[i], 'partie gagnée', 'parties gagnées'))}</small>` : ''})))}
                  <div class="goose-game-layout jmo"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="${sh.paused ? 'jp-hide' : ''}">
                    ${g.phase === 'set' && !done ? (setter() >= 0 && human(setter()) ? setHtml() : `<p class="muted">${esc(i18n('Un nouveau mot…'))}</p>`) : g.st ? playHtml() : ''}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash && !done ? `<p class="muted jf-small" role="status">${esc(flash)}</p>` : ''}
                      ${Pl.records.html('pendu', c.level, 'Pendu')}
                      <p class="muted jf-small">${esc(i18n('Tape les lettres au clavier ou touche-les. ⌘Z défait la dernière lettre, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('.jmo-keys')?.addEventListener('click', e => { const b = e.target.closest('[data-jhg-k]'); if (b) guess(b.dataset.jhgK); }, sig);
                host.querySelector('[data-jhg-next]')?.addEventListener('click', next, sig);
                host.querySelector('[data-jhg-open]')?.addEventListener('click', () => { secretOpen = true; draw(); }, sig);
                host.querySelector('[data-jhg-rand]')?.addEventListener('click', () => setWord(pickWord()), sig);
                host.querySelector('[data-jhg-set]')?.addEventListener('submit', e => {
                    e.preventDefault(); const f = e.target.elements, free = M().caps(f.free.value), pick = g.pool.find(o => o.l === f.pick.value);
                    if (free.replace(/[^A-Z]/g, '').length >= 2) { setWord({w: free, up: free, l: free.replace(/[^A-Z]/g, ''), kind: 'free', who: []}); return; }
                    if (pick) { setWord(pick); return; }
                    window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(f.free, i18n('Choisis un mot de la liste ou écris-en un (2 lettres au moins).')) : api.toast(i18n('Choisis un mot de la liste ou écris-en un (2 lettres au moins).'), 'error');
                }, sig);
                if (!done && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
    KIND_LAB.free = 'Un mot choisi par un joueur';

    /* ═════════════════ 🔀 ANAGRAMMES ═════════════════ */
    const AN_RULES = () => `<p>${i18n('Les lettres d’un prénom, d’un nom, d’un lieu ou d’un métier de l’arbre sont mélangées : remets-les dans l’ordre en les touchant (ou en les tapant au clavier).')}</p>
        <p>${i18n('<b>Points</b> : 10 par mot trouvé, jusqu’à 10 de plus si on va vite, 3 de moins par indice. ⌫ (ou ↶) enlève la dernière lettre ; « Passer » donne la réponse.')}</p>
        <p>${i18n('<b>Chronomètre</b> : avec une limite, le mot est perdu quand le temps est écoulé. <b>À plusieurs</b> : chacun son mot, à tour de rôle. <b>Contre l’ordinateur</b> : il cherche en même temps que toi ; s’il trouve avant, c’est lui qui marque.')}</p>`;
    J().register({
        key: 'anagrammes', short: 'Anagrammes', icon: '🔀', label: '🔀 Anagrammes des prénoms', title: 'Anagrammes des prénoms', eyebrow: 'ANAGRAMMES',
        desc: 'Les lettres des prénoms (et des noms, lieux, métiers) de l’arbre sont mélangées : remets-les dans l’ordre, contre la montre, seul, à plusieurs ou contre l’ordinateur.',
        rulesHint: 'Touche les lettres dans le bon ordre. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les anagrammes de la veillée', unit: 'mot possible', unitP: 'mots possibles', minPeople: 3,
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: () => ({ai: ''}),
        defaults: () => ({kinds: ['first'], count: 10, limit: 60, hints: 3, scope: {kind: 'all', gen: 3}}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, kinds: cleanKinds(c.kinds.length ? c.kinds : ['first']), count: [5, 10, 15].includes(Number(c.count)) ? Number(c.count) : 10, limit: [0, 90, 60, 30].includes(Number(c.limit)) ? Number(c.limit) : 60, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3}; },
        ready: [{k: 'prenoms', name: 'Les prénoms', hint: '10 prénoms, une minute chacun', cfg: {kinds: ['first'], count: 10, limit: 60}}, {k: 'tout', name: 'Tout l’arbre', hint: 'Prénoms, noms, lieux et métiers, sans limite', cfg: {kinds: ['first', 'last', 'places', 'jobs'], count: 15, limit: 0}}],
        fieldsHtml: (c, h) => `${kindsHtml(c, h)}<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Nombre de mots'))}</span>${h.seg('count', [[5, '5'], [10, '10'], [15, '15']], c.count)}</div>
            <div class="jf-row"><span class="jf-lab">⏱ ${h.esc(i18n('Temps par mot'))}</span>${h.seg('limit', [[0, h.esc(i18n('Sans limite'))], [90, '1 min 30'], [60, '1 min'], [30, '30 s']], c.limit)}</div>${hintsHtml(c, h)}`,
        onSeg: (k, v, c) => { LEVEL_SEG(k, v, c); if (k === 'count') c.count = Number(v) || 10; if (k === 'limit') c.limit = Number(v) || 0; },
        onChange(t, c) { kindChange(t, c); if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: p => P().levelSelect(p),
        usable: (people, c) => M().words(people, c.kinds, {min: 3, max: 12}).length,
        async start(c, {people}, prev) {
            const e = noHuman(c); if (e) return e;
            const pool = M().words(people, c.kinds, {min: 3, max: 12});
            if (pool.length < 3) return {error: i18n('Pas assez de mots dans cet ensemble (il en faut au moins 3). Choisis plus de sortes de mots ou un ensemble plus grand.')};
            const R = Lg().rng(c.seed + ':ana'), list = Lg().shuffle(pool, R).slice(0, c.count).map(keepWord);
            const mixes = list.map(o => M().anaMix(o, R));
            return {list, mixes, i: 0, used: [], hintsUsed: 0, wordMs: 0, phase: 'play', results: [], turn: humansOf(c)[0], scores: c.players.map(() => 0),
                wins: prev?.wins?.length === c.players.length ? prev.wins : c.players.map(() => 0), aiAt: null, hintsLeft: c.hints, aiNames: await aiNames(c), ms: 0, finished: false, round: (prev?.round || 0) + 1, status: i18n('Mot {a} sur {b}', {a: 1, b: list.length})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), N = c.players.length, H = humansOf(c), AIs = c.players.map((p, i) => (p.ai ? i : -1)).filter(i => i >= 0);
            let wStart = Date.now(), flash = '';
            const over = () => !!g.finished;
            const cur = () => g.list[g.i], mix = () => g.mixes[g.i] || '';
            const secs = () => (g.wordMs + (g.phase === 'play' && !sh?.paused && !over() ? Date.now() - wStart : 0)) / 1000;
            const sh = Pl.shell(host, g, api, {game: 'anagrammes', title: 'Anagrammes', rulesHtml: AN_RULES,
                canUndo: () => g.phase === 'play' && g.used.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: back, onHint: giveHint,
                onPause: on => { if (on) { g.wordMs += Date.now() - wStart; } else wStart = Date.now(); api.save(); draw(); },
                onTick: tick,
                keys: e => {
                    if (sh.paused || e.ctrlKey || e.metaKey || e.altKey) return false;
                    if (g.phase === 'shown') { if (e.key === 'Enter') { next(); return true; } return false; }
                    if (g.phase !== 'play') return false;
                    if (e.key === 'Backspace') { e.preventDefault(); back(); return true; }
                    const ch = M().caps(e.key); if (!/^[A-Z]$/.test(ch)) return false;
                    const i = [...mix()].findIndex((m, j) => m === ch && !g.used.includes(j)); if (i >= 0) tap(i); return true;
                }});
            const target = () => cur().l;
            /** l'ordinateur le plus rapide pour ce mot : {who, at (secondes)} */
            const aiRace = () => { if (!AIs.length) return null; if (g.aiAt?.i === g.i) return g.aiAt; const R = Lg().rng(`${c.seed}:ai:${g.i}`); const best = AIs.map(i => ({who: i, at: M().anaAiTime(target().length, c.players[i].ai, R)})).sort((a, b) => a.at - b.at)[0]; g.aiAt = {...best, i: g.i}; return g.aiAt; };
            function tap(i) { if (g.phase !== 'play' || sh.paused || g.used.includes(i)) return; g.used.push(i); if (g.used.length === target().length) check(); else draw(); }
            function back() { if (g.phase !== 'play' || !g.used.length) return; g.used.pop(); draw(); }
            function check() {
                const ans = g.used.map(i => mix()[i]).join('');
                if (ans === target()) return endWord(g.turn, true);
                flash = i18n('Pas encore : essaie un autre ordre.'); g.used = []; draw();
            }
            function endWord(who, ok) {
                g.wordMs += Date.now() - wStart; wStart = Date.now();
                const t = secs(), pts = ok ? M().anaPoints(true, t, c.limit, who === g.turn ? g.hintsUsed : 0) : 0;
                if (ok && who >= 0) g.scores[who] += pts;
                g.results.push({i: g.i, who: ok ? who : -1, pts, s: Math.round(t)});
                g.phase = 'shown'; g.used = [];
                flash = ok ? (who === g.turn ? i18n('Bravo ! +{n}', {n: pts}) : i18n('{name} a trouvé avant toi (+{n}).', {name: nameOf(g, who), n: pts})) : i18n('Le temps est écoulé.');
                if (g.i + 1 >= g.list.length) finish();
                g.status = over() ? i18n('Partie terminée') : i18n('Mot {a} sur {b}', {a: g.i + 2, b: g.list.length});
                api.save(); api.sidebar(); draw();
            }
            function giveUp() { if (g.phase !== 'play') return; endWord(-1, false); flash = i18n('Passé.'); draw(); }
            function next() {
                if (g.phase !== 'shown' || over()) return;
                g.i++; g.used = []; g.hintsUsed = 0; g.wordMs = 0; wStart = Date.now(); g.phase = 'play'; flash = '';
                if (H.length > 1) g.turn = H[(H.indexOf(g.turn) + 1) % H.length];
                api.save(); draw();
            }
            function finish() {
                sh.settle(); g.finished = true;
                const top = Math.max(...g.scores), w = g.scores.map((s, i) => (s === top ? i : -1)).filter(i => i >= 0); g.winners = w;
                if (w.length === 1 && N > 1) g.wins[w[0]]++;
                H.forEach(me => Pl.records.add('anagrammes', `${c.count}:${c.limit}`, N === 1 ? '' : w.includes(me) ? (w.length > 1 ? 'd' : 'w') : 'l', {v: g.scores[me], label: i18n('{n} points ({name})', {n: g.scores[me], name: nameOf(g, me)})}, {g, id: 'r' + me}));
            }
            function giveHint() {
                if (g.phase !== 'play' || !(g.hintsLeft > 0)) return;
                g.used = M().anaHint(mix(), g.used, target()); g.hintsLeft--; g.hintsUsed++;
                if (g.used.length === target().length) check(); else { api.save(); draw(); }
            }
            function tick() {
                if (g.phase !== 'play' || sh.paused || over()) return;
                const t = secs(), el = host.querySelector('[data-jan-clock]');
                const race = aiRace();
                if (race && t >= race.at) { endWord(race.who, true); return; }
                if (c.limit && t >= c.limit) { endWord(-1, false); return; }
                if (el) el.textContent = c.limit ? `⏳ ${Pl.fmt(Math.max(0, c.limit - t) * 1000)}` : `⏱ ${Pl.fmt(t * 1000)}`;
                const bar = host.querySelector('[data-jan-ai]'); if (bar && race) bar.style.setProperty('--p', String(Math.min(1, t / race.at)));
            }
            function draw() {
                const done = over(), o = cur(), end = g.phase === 'shown', ans = g.used.map(i => mix()[i]);
                api.sub(`${i18n('Mot {a} sur {b}', {a: Math.min(g.i + 1, g.list.length), b: g.list.length})}${c.limit ? ` · ${i18n('{n} s par mot', {n: c.limit})}` : ''}`);
                const w = g.winners || [];
                const msg = done ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne avec {pts} !', {name: nameOf(g, w[0]), pts: api.plural(g.scores[w[0]], 'point')}) : i18n('Égalité à {pts} !', {pts: api.plural(Math.max(...g.scores), 'point')})) : i18n('{pts} en {t} !', {pts: api.plural(g.scores[0], 'point'), t: Pl.fmt(g.ms)})}`
                    : sh.paused ? `⏸ ${i18n('En pause')}` : end ? i18n('C’était « {w} ».', {w: o.w}) : i18n('À {name} : remets les lettres dans l’ordre.', {name: nameOf(g, g.turn)});
                const race = !done && g.phase === 'play' ? aiRace() : null;
                host.innerHTML = `${sh.bar(c.players.map((pl, i) => ({name: nameOf(g, i), color: pl.color, ai: pl.ai, on: !done && i === g.turn, score: g.scores[i]})))}
                  <div class="goose-game-layout jmo"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="jmo-ana ${sh.paused ? 'jp-hide' : ''}">
                    ${o ? `<p><b>${esc(i18n(KIND_LAB[o.kind] || ''))}</b> · ${esc(api.plural(o.l.length, 'lettre'))}</p>
                    <div class="jmo-tiles" role="group" aria-label="${esc(i18n('Les lettres mélangées'))}">${[...mix()].map((ch, i) => `<button type="button" class="jmo-tile" data-jan-i="${i}" ${g.used.includes(i) || end || done ? 'disabled' : ''}>${ch}</button>`).join('')}</div>
                    ${end ? lettersHtml(o.up, () => true) : `<div class="jmo-word" aria-live="polite">${[...o.l].map((_, i) => `<span class="${ans[i] ? 'is-on' : ''}">${ans[i] || '&nbsp;'}</span>`).join('')}</div>`}
                    ${end ? '' : `<div class="jmo-acts"><button type="button" class="button small secondary" data-jan-back ${g.used.length ? '' : 'disabled'}>⌫ ${esc(i18n('Effacer'))}</button><button type="button" class="button small secondary" data-jan-skip>⏭ ${esc(i18n('Passer'))}</button></div>`}
                    ${end ? `<p class="jmo-res">${esc(whoLine(o))}</p>${done ? '' : `<button type="button" class="button" data-jan-next>➜ ${esc(i18n('Mot suivant'))}</button>`}` : ''}
                    <p class="jmo-clock" data-jan-clock>${c.limit ? `⏳ ${Pl.fmt(Math.max(0, c.limit - secs()) * 1000)}` : `⏱ ${Pl.fmt(secs() * 1000)}`}</p>
                    ${race ? `<div class="jmo-race" title="${esc(i18n('{name} cherche aussi', {name: nameOf(g, race.who)}))}"><small>🤖 ${esc(nameOf(g, race.who))}</small><span data-jan-ai style="--p:${Math.min(1, secs() / race.at)}"></span></div>` : ''}` : ''}
                  </div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash ? `<p class="muted jf-small" role="status">${esc(flash)}</p>` : ''}
                      <ol class="jmo-results">${g.results.map(r => `<li>${esc(g.list[r.i].w)} · ${r.who >= 0 ? `${esc(nameOf(g, r.who))} +${r.pts}` : '—'}</li>`).join('')}</ol>
                      ${Pl.records.html('anagrammes', `${c.count}:${c.limit}`, 'Anagrammes')}
                      <p class="muted jf-small">${esc(i18n('Tape les lettres au clavier ou touche-les ; Retour arrière efface. H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('.jmo-tiles')?.addEventListener('click', e => { const b = e.target.closest('[data-jan-i]'); if (b) tap(Number(b.dataset.janI)); }, sig);
                host.querySelector('[data-jan-back]')?.addEventListener('click', back, sig);
                host.querySelector('[data-jan-skip]')?.addEventListener('click', giveUp, sig);
                host.querySelector('[data-jan-next]')?.addEventListener('click', next, sig);
            }
            api.onCleanup(() => { if (g.phase === 'play' && !sh.paused) { g.wordMs += Date.now() - wStart; wStart = Date.now(); } sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
