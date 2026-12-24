/* LCNDA — 🔤 Jeux de mots (groupe « mots 2 ») : 🔤 Le mot le plus long, 🅰️ Petit bac des ancêtres, 🧩 Charades des noms et des villages
 * (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-mots3-moteur.js, testé dans Node).
 * 🔤 Tirer des voyelles et des consonnes, chercher le mot le plus long avant la fin du sablier ; le dictionnaire français libre déjà
 *    dans l'appli (celui des 🔠 Mots sur la grille) vérifie les mots, et l'ordinateur montre les meilleurs. En option, les prénoms et
 *    les noms de l'arbre comptent (jamais ceux des vivants ni des fiches confidentielles). Seul, à plusieurs, contre l'ordinateur.
 * 🅰️ Existait déjà sur papier : le trésor « 🅰️ Le petit bac des ancêtres » (lot 21 quater) ; ses colonnes sont reprises (ext.L21qb.BAC).
 *    Ici à l'écran : chacun écrit à son tour sans que les autres voient, l'ordinateur propose ses réponses et ses idées, les joueurs valident.
 * 🧩 Existait déjà sur papier : le trésor « 🧩 Les charades des noms et des villages » (lot 25) ; sa découpe est reprise (X.charade).
 *    Ici : on tape la réponse, les indices viennent un à un (le nombre de lettres, la première, puis les syllabes).
 * Le 🔎 Mot mystère (app-jeu-mots.js) sert de mots mêlés à l'écran ; il prend en plus des mots de tous les jours (listes du moteur).
 * Rien n'est écrit dans la base : les parties se gardent dans ce navigateur, comme les autres jeux.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, E = () => window.LCNDA_MOTS3, U = () => window.LCNDA_JEUX_MOTS_UI;
    const G = () => window.LCNDA_MOTS_GRILLE, Mo = () => window.LCNDA_MOTS, Lg = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P() || !E() || !U()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = [[0, 'Aucun'], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const hintsHtml = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS.map(([v, t]) => [v, h.esc(i18n(t))]), c.hints)}</div>`;
    const DICO_CREDIT = esc => `<p class="muted jf-small">${esc(i18n('Dictionnaire : an-array-of-french-words (licence MIT).'))} <a href="https://github.com/words/an-array-of-french-words" target="_blank" rel="noopener">↗</a></p>`;
    /** les personnes de la généalogie (le moteur des mots écarte les vivants et les fiches confidentielles) */
    async function persons() { try { return (await J().loadData()).persons || []; } catch (_) { return []; } }
    /** le dictionnaire, chargé une fois (null s'il manque) */
    const dictP = () => (G() ? G().loadDict() : Promise.resolve(null));
    const secsSeg = list => list.map(v => [v, v ? `${v} s` : i18n('Sans sablier')]);
    /** le sablier d'une partie : g.left (ms) diminue tant que running() et pas en pause ; onEnd() à zéro */
    function hourglass(host, g, running, onEnd) {
        let last = Date.now();
        return {
            tick(sh) {
                const now = Date.now(), d = now - last; last = now;
                if (!running() || sh.paused || !(g.left > 0)) return;
                g.left = Math.max(0, g.left - d);
                const el = host.querySelector('[data-j3-left]'); if (el) { el.textContent = P().fmt(g.left + 999); el.closest('.jm3-sand')?.classList.toggle('is-low', g.left < 10000); }
                if (g.left <= 0) onEnd();
            },
            html: (esc) => (g.left > 0 || g.left === 0 ? `<p class="jm3-sand ${g.left < 10000 ? 'is-low' : ''}" role="timer" aria-label="${esc(i18n('Le temps qui reste'))}">⏳ <b data-j3-left>${P().fmt(g.left + 999)}</b></p>` : ''),
        };
    }
    const snapOf = (g, keys) => JSON.stringify(Object.fromEntries(keys.map(k => [k, g[k]])));

    /* ═════════════════ 🔤 LE MOT LE PLUS LONG ═════════════════ */
    const LONG_RULES = () => `<p>${i18n('À chaque manche, on tire des lettres une à une : <b>voyelle</b> ou <b>consonne</b>, au choix de celui qui tire (chacun son tour). Il faut au moins 3 voyelles et 3 consonnes.')}</p>
        <ul><li>${i18n('Quand toutes les lettres sont là, le sablier part : cherche le <b>mot le plus long</b> qui s’écrit avec ces lettres (chaque lettre une seule fois). Les accents ne comptent pas (É = E).')}</li>
        <li>${i18n('<b>Points</b> : un point par lettre du mot ; le double si toutes les lettres sont utilisées. Un mot inconnu du dictionnaire ou avec une lettre en trop ne rapporte rien.')}</li>
        <li>${i18n('<b>À plusieurs sur le même écran</b> : quand le temps est fini, chacun écrit son mot à son tour sans que les autres regardent. L’ordinateur joue aussi, plus ou moins fort selon son niveau.')}</li>
        <li>${i18n('À la fin de chaque manche, l’ordinateur montre les meilleurs mots possibles. Option : les prénoms et les noms de l’arbre comptent (jamais ceux des vivants ni des fiches confidentielles).')}</li></ul>
        <p>${i18n('Touche les lettres pour écrire ton mot, ou tape-le au clavier. 💡 donne la longueur et la première lettre d’un des meilleurs mots ; ↶ annule.')}</p>`;
    const WHY = {vide: 'pas de mot', lettres: 'une lettre qui n’est pas dans le tirage', inconnu: 'pas dans le dictionnaire'};
    J().register({
        key: 'motlong', short: 'Le mot le plus long', icon: '🔤', label: '🔤 Le mot le plus long', title: 'Le mot le plus long', eyebrow: 'LE MOT LE PLUS LONG',
        desc: 'Tire des voyelles et des consonnes, puis trouve le mot le plus long avant la fin du sablier ; l’ordinateur montre ensuite les meilleurs mots. Seul, à plusieurs ou contre l’ordinateur.',
        rulesHint: 'Voyelle ou consonne, puis le sablier : le plus long mot gagne. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les lettres du dimanche', get fieldsTitle() { return i18n('Les lettres', {ctx: 'alphabet'}); },
        scope: false, players: {min: 1, max: 4, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({n: 9, secs: 45, rounds: 5, famNames: true, hints: 3}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, n: [8, 9, 10].includes(Number(c.n)) ? Number(c.n) : 9, secs: [0, 30, 45, 60, 90].includes(Number(c.secs)) ? Number(c.secs) : 45, rounds: [3, 5, 10].includes(Number(c.rounds)) ? Number(c.rounds) : 5, famNames: c.famNames !== false, hints: cleanHints(c.hints)}; },
        ready: [{k: 'court', name: 'Partie courte', hint: '3 manches de 8 lettres, 60 secondes', cfg: {n: 8, secs: 60, rounds: 3}}, {k: 'long', name: 'Grande partie', hint: '10 manches de 10 lettres, 45 secondes', cfg: {n: 10, secs: 45, rounds: 10}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">🔤 ${h.esc(i18n('Lettres tirées'))}</span>${h.seg('n', [[8, '8'], [9, '9'], [10, '10']], c.n)}</div>
            <div class="jf-row"><span class="jf-lab">⏳ ${h.esc(i18n('Le sablier'))}</span>${h.seg('secs', secsSeg([30, 45, 60, 90, 0]).map(([v, t]) => [v, h.esc(t)]), c.secs)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Manches'))}</span>${h.seg('rounds', [[3, '3'], [5, '5'], [10, '10']], c.rounds)}</div>
            <div class="jf-checks">${h.toggle('data-j3-fam', c.famNames, i18n('👪 Les prénoms et noms de famille de l’arbre comptent aussi (sans les vivants ni les fiches confidentielles)'))}</div>${hintsHtml(c, h)}`,
        onSeg: (k, v, c) => { if (['n', 'secs', 'rounds', 'hints'].includes(k)) c[k] = Number(v); },
        onChange(t, c) { if (t.matches('[data-j3-fam]')) c.famNames = t.checked; if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: p => P().levelSelect(p),
        async start(c, src, prev) {
            const e = U().noHuman(c); if (e) return e;
            const N = c.players.length;
            return {m: 0, letters: '', phase: 'draw', answers: Array(N).fill(null), res: null, best: [], hint: '', wTurn: -1, left: -1, scores: Array(N).fill(0),
                wins: prev?.wins?.length === N ? prev.wins : Array(N).fill(0), hist: [], hintsLeft: c.hints, aiNames: await U().aiNames(c), ms: 0, finished: false,
                round: (prev?.round || 0) + 1, status: i18n('Manche {a} sur {b}', {a: 1, b: c.rounds})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), M = E(), N = c.players.length;
            const human = i => !c.players[i]?.ai, humans = U().humansOf(c), nameOf = i => U().nameOf(g, i);
            let dict = null, dictState = 'load', fam = new Set(), token = 0, busy = false, draft = '', open = false, flash = '';
            const over = () => !!g.finished;
            const R = tag => Lg().rng(`${c.seed}:${g.round}:${g.m}:${tag}`);
            const KEYS = ['m', 'letters', 'phase', 'answers', 'res', 'best', 'hint', 'wTurn', 'left', 'scores', 'wins', 'finished', 'status'];
            const snap = () => { g.hist = [...g.hist, snapOf(g, KEYS)].slice(-40); };
            const sand = hourglass(host, g, () => g.phase === 'think', () => timeUp());
            const sh = Pl.shell(host, g, api, {game: 'motlong', title: 'Le mot le plus long', rulesHtml: LONG_RULES,
                canUndo: () => g.hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); }, onTick: () => sand.tick(sh)});
            (async () => {
                if (c.famNames) { const l = Mo() ? Mo().words(await persons(), ['first', 'last'], {min: 2, max: 15}) : []; fam = new Set(l.map(o => o.l)); }
                dict = await dictP(); dictState = dict ? 'ok' : 'none';
                if (!dict) api.toast?.(i18n('Le dictionnaire n’a pas pu être chargé : les mots ne sont pas vérifiés.'), 'error');
                if (host.isConnected) draw();
            })();
            const isWord = w => dictState === 'none' || (dict ? G().hasWord(dict, w) : false);
            const isFam = w => c.famNames && fam.has(w);
            const chooser = () => g.m % N;
            function undo() {
                const s = g.hist.pop(); if (!s) return; token++; busy = false;
                Object.assign(g, JSON.parse(s)); draft = ''; open = false; flash = ''; api.save(); api.sidebar(); draw();
            }
            function pick(kind) {
                if (over() || g.phase !== 'draw' || !human(chooser())) return;
                snap(); g.letters = M.longDraw(g.letters, c.n, kind, R('l' + g.letters.length));
                if (g.letters.length >= c.n) think(); api.save(); draw();
            }
            function auto() { if (g.phase !== 'draw') return; snap(); g.letters = M.longAuto(g.letters, c.n, R('auto')); think(); api.save(); draw(); }
            function think() { g.phase = 'think'; g.left = c.secs ? c.secs * 1000 : -1; g.answers = Array(N).fill(null); g.hint = ''; draft = ''; }
            function timeUp() {
                if (g.phase !== 'think') return; sh.settle();
                if (humans.length === 1) { g.answers[humans[0]] = draft; reveal(); return; }
                g.phase = 'write'; g.wTurn = humans[0]; open = false; api.save(); draw();
            }
            function stopThink() { if (g.phase !== 'think') return; snap(); timeUp(); }
            function submitWord(txt) {
                if (g.phase === 'think' && humans.length === 1) { snap(); g.answers[humans[0]] = txt; reveal(); return; }
                if (g.phase !== 'write') return;
                snap(); g.answers[g.wTurn] = txt; open = false; draft = '';
                const nx = humans.find(i => i > g.wTurn);
                if (nx != null) { g.wTurn = nx; api.save(); draw(); } else reveal();
            }
            function reveal() {
                if (dictState === 'load') { g.phase = 'wait'; api.save(); draw(); return; }
                const list = M.longWords(dict, g.letters, {extra: c.famNames ? [...fam] : []});
                const rr = R('ai');
                g.res = c.players.map((p, i) => {
                    const w = p.ai ? M.longAi(list.filter(x => isWord(x)), p.ai, rr) : g.answers[i] || '';
                    return M.longJudge(w, g.letters, isWord, isFam);
                });
                g.res.forEach((r, i) => { g.scores[i] += r.pts; });
                const top = list.length ? list[0].length : 0;
                g.best = list.filter(w => w.length >= top - 1).slice(0, 10).map(w => ({w, fam: isFam(w) && !isWord(w)}));
                g.phase = 'reveal'; g.wTurn = -1; draft = '';
                if (g.m + 1 >= c.rounds) finish(); else g.status = i18n('Manche {a} sur {b}', {a: g.m + 1, b: c.rounds});
                api.save(); api.sidebar(); draw();
            }
            function next() { if (g.phase !== 'reveal' || over()) return; snap(); g.m++; g.letters = ''; g.phase = 'draw'; g.res = null; g.best = []; g.hint = ''; g.left = -1; g.status = i18n('Manche {a} sur {b}', {a: g.m + 1, b: c.rounds}); api.save(); draw(); }
            function finish() {
                sh.settle(); g.finished = true; g.status = i18n('Partie terminée');
                const top = Math.max(...g.scores), w = g.scores.map((s, i) => (s === top ? i : -1)).filter(i => i >= 0); g.winners = w;
                if (w.length === 1 && N > 1) g.wins[w[0]]++;
                const ai = c.players.find(p => p.ai), me = humans[0];
                if (humans.length === 1) { const r = Pl.records.add('motlong', `${c.n}:${c.rounds}${ai ? ':' + ai.ai : ''}`, N === 1 ? '' : w.includes(me) ? (w.length > 1 ? 'd' : 'w') : 'l', {v: g.scores[me], label: i18n('{n} points', {n: g.scores[me]})}, {g}); if (r.newBest) flash = i18n('🏆 Nouveau record !'); }
            }
            function giveHint() {
                if (over() || g.phase !== 'think' || !(g.hintsLeft > 0) || !dict || humans.length !== 1) return;
                const list = M.longWords(dict, g.letters).filter(x => isWord(x));
                if (!list.length) { g.hint = i18n('Aucun mot possible avec ces lettres.'); } else { const w = list[Math.floor(R('h' + g.hintsLeft)() * Math.min(3, list.length))]; g.hint = i18n('Un mot de {n} lettres commence par « {l} ».', {n: w.length, l: w[0]}); }
                g.hintsLeft--; api.save(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || busy || g.phase !== 'draw' || human(chooser())) return;
                busy = true; const my = ++token;
                setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused) { draw(); return; } g.letters = M.longAuto(g.letters, c.n, R('ia')); think(); api.save(); draw(); }, Pl.calm() ? 60 : 900);
            }
            const tilesHtml = (letters, used = '') => {
                const left = [...used]; const out = [];
                for (let k = 0; k < c.n; k++) {
                    const ch = letters[k];
                    if (!ch) { out.push('<span class="jm3-slot" aria-hidden="true"></span>'); continue; }
                    const u = left.indexOf(ch); if (u >= 0) left.splice(u, 1);
                    out.push(`<button type="button" class="jmo-tile ${u >= 0 ? 'is-used' : ''} ${'AEIOUY'.includes(ch) ? 'is-v' : ''}" data-j3-t="${ch}" ${u >= 0 ? 'aria-pressed="true"' : ''}>${ch}</button>`);
                }
                return `<div class="jm3-tiles" role="group" aria-label="${esc(i18n('Le tirage'))}">${out.join('')}</div>`;
            };
            const wordForm = (lab) => {
                const k = M.key(draft), bad = k && !M.canMake(k, g.letters);
                return `<form class="jm3-form" data-j3-word><label>${esc(lab)}<input name="w" value="${esc(draft)}" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20"></label>
                    <p class="jf-small ${bad ? 'jmo-res is-ko' : 'muted'}" data-j3-check>${esc(bad ? i18n('Une lettre n’est pas dans le tirage (ou sert deux fois).') : k ? i18n('{n} lettres', {n: k.length}) : ' ')}</p>
                    <div class="jmo-acts"><button type="submit" class="button small">✓ ${esc(i18n('Valider mon mot'))}</button><button type="button" class="button small secondary" data-j3-bs>⌫</button><button type="button" class="button small secondary" data-j3-clear>${esc(i18n('Effacer'))}</button></div></form>`;
            };
            function mainHtml() {
                if (g.phase === 'draw') {
                    const can = M.longCan(g.letters, c.n), me = human(chooser()) && !busy;
                    return `${tilesHtml(g.letters)}<p class="jf-big">${esc(me ? i18n('{name} tire les lettres : voyelle ou consonne ?', {name: nameOf(chooser())}) : i18n('{name} tire les lettres…', {name: nameOf(chooser())}))}</p>
                        ${me ? `<div class="jmo-acts"><button type="button" class="button" data-j3-pick="v" ${can.v ? '' : 'disabled'}>${esc(i18n('Voyelle'))}</button><button type="button" class="button" data-j3-pick="c" ${can.c ? '' : 'disabled'}>${esc(i18n('Consonne'))}</button><button type="button" class="button secondary" data-j3-auto>🎲 ${esc(i18n('Compléter au hasard'))}</button></div>` : ''}`;
                }
                if (g.phase === 'think') {
                    const solo = humans.length === 1;
                    return `${sand.html(esc)}${tilesHtml(g.letters, solo ? M.key(draft) : '')}
                        ${g.hint ? `<p class="jf-small">💡 ${esc(g.hint)}</p>` : ''}
                        ${solo ? wordForm(i18n('Ton mot')) : `<p class="jf-big">${esc(i18n('Tout le monde cherche ! Retenez votre mot.'))}</p><div class="jmo-acts"><button type="button" class="button" data-j3-stop>✋ ${esc(i18n('Stop : on écrit les mots'))}</button></div>`}`;
                }
                if (g.phase === 'write') {
                    if (!open) return `${tilesHtml(g.letters)}<div class="jmo-pass"><p class="jf-big">🙈 ${esc(i18n('À {name} d’écrire son mot', {name: nameOf(g.wTurn)}))}</p><p class="muted jf-small">${esc(i18n('Les autres ne regardent pas.'))}</p><button type="button" class="button" data-j3-open>✍️ ${esc(i18n('Écrire mon mot'))}</button></div>`;
                    return `${tilesHtml(g.letters, M.key(draft))}${wordForm(i18n('Le mot de {name}', {name: nameOf(g.wTurn)}))}`;
                }
                if (g.phase === 'wait') return `${tilesHtml(g.letters)}<p class="jf-big">${esc(i18n('📖 Chargement du dictionnaire…'))}</p>`;
                // la manche est finie
                const res = g.res || [];
                return `${tilesHtml(g.letters)}<ul class="jm3-res">${res.map((r, i) => `<li style="--pc:${esc(c.players[i].color)}"><b>${esc(nameOf(i))}</b> <span class="jmo-res ${r.ok ? 'is-ok' : 'is-ko'}">${esc(r.w || '—')}</span> ${r.ok ? `<b>+${r.pts}</b>${r.fam ? ' 👪' : ''}${r.w.length >= c.n ? ' ✨' : ''}` : `<small class="muted">${esc(i18n(WHY[r.why] || ''))}</small>`}</li>`).join('')}</ul>
                    <div class="jm3-best"><b>${esc(i18n('Les meilleurs mots'))}</b> ${g.best.length ? `<p>${g.best.map(x => `<span class="jm3-chip">${esc(x.w)} <small>${x.w.length}</small>${x.fam ? ' 👪' : ''}</span>`).join(' ')}</p>` : `<p class="muted jf-small">${esc(i18n('Aucun mot possible avec ces lettres.'))}</p>`}</div>
                    ${over() ? '' : `<div class="jmo-acts"><button type="button" class="button" data-j3-next>▶ ${esc(i18n('Manche suivante'))}</button></div>`}`;
            }
            function draw() {
                const done = over();
                api.sub(`${i18n('Manche {a} sur {b}', {a: Math.min(g.m + 1, c.rounds), b: c.rounds})} · ${api.plural(c.n, 'lettre')}${c.secs ? ` · ${c.secs} s` : ''}`);
                const w = g.winners || [];
                const msg = done ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne avec {pts} !', {name: nameOf(w[0]), pts: api.plural(g.scores[w[0]], 'point')}) : i18n('Égalité à {pts} !', {pts: api.plural(Math.max(...g.scores), 'point')})) : i18n('{n} points', {n: g.scores[0]})}` : sh.paused ? `⏸ ${i18n('En pause')}` : g.status;
                const ai = c.players.find(p => p.ai);
                host.innerHTML = `${sh.bar(c.players.map((pl, i) => ({name: nameOf(i), color: pl.color, ai: pl.ai, on: !done && (g.phase === 'draw' ? chooser() === i : g.phase === 'write' && g.wTurn === i), score: g.scores[i]})))}
                  <div class="goose-game-layout jmo jm3"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="jm3-main ${sh.paused ? 'jp-hide' : ''}">${mainHtml()}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash ? `<p class="jp-newrec">${esc(flash)}</p>` : ''}
                      ${done ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une nouvelle partie avec les mêmes réglages.'))}</p>` : ''}
                      ${dictState === 'none' ? `<p class="jf-small jpe-news">⚠️ ${esc(i18n('Le dictionnaire n’a pas pu être chargé : les mots ne sont pas vérifiés.'))}</p>` : ''}
                      ${humans.length === 1 ? Pl.records.html('motlong', `${c.n}:${c.rounds}${ai ? ':' + ai.ai : ''}`, 'Le mot le plus long') : ''}
                      ${DICO_CREDIT(esc)}</aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-j3-pick]').forEach(b => b.addEventListener('click', () => pick(b.dataset.j3Pick), sig));
                host.querySelector('[data-j3-auto]')?.addEventListener('click', auto, sig);
                host.querySelector('[data-j3-stop]')?.addEventListener('click', stopThink, sig);
                host.querySelector('[data-j3-next]')?.addEventListener('click', next, sig);
                host.querySelector('[data-j3-open]')?.addEventListener('click', () => { open = true; draft = ''; draw(); host.querySelector('[data-j3-word] input')?.focus(); }, sig);
                const form = host.querySelector('[data-j3-word]');
                if (form) {
                    const inp = form.elements.w;
                    const refresh = () => { const k = M.key(draft), bad = k && !M.canMake(k, g.letters), el = form.querySelector('[data-j3-check]'); el.textContent = bad ? i18n('Une lettre n’est pas dans le tirage (ou sert deux fois).') : k ? i18n('{n} lettres', {n: k.length}) : ' '; el.className = `jf-small ${bad ? 'jmo-res is-ko' : 'muted'}`;
                        const left = [...k]; host.querySelectorAll('.jm3-tiles [data-j3-t]').forEach(b => { const u = left.indexOf(b.dataset.j3T); if (u >= 0) left.splice(u, 1); b.classList.toggle('is-used', u >= 0); }); };
                    inp.addEventListener('input', () => { draft = inp.value; refresh(); }, sig);
                    form.addEventListener('submit', e => { e.preventDefault(); submitWord(inp.value); }, sig);
                    form.querySelector('[data-j3-bs]').addEventListener('click', () => { draft = draft.slice(0, -1); inp.value = draft; refresh(); }, sig);
                    form.querySelector('[data-j3-clear]').addEventListener('click', () => { draft = ''; inp.value = ''; refresh(); }, sig);
                    host.querySelectorAll('.jm3-tiles [data-j3-t]').forEach(b => b.addEventListener('click', () => { if (b.classList.contains('is-used')) return; draft = M.key(draft) + b.dataset.j3T; inp.value = draft; refresh(); }, sig));
                }
                if (!done && !sh.paused && !busy) maybeAI();
                if (g.phase === 'wait' && dictState !== 'load') reveal();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════════════ 🅰️ PETIT BAC ═════════════════ */
    /** les colonnes du trésor (ext.L21qb.BAC : [clé, titre]) */
    const bacCols = () => { const b = window.LCNDA_EXT?.L21qb?.BAC; return Array.isArray(b) && b.length ? b : E().BAC_KEYS.map(k => [k, k]); };
    const bacTitle = k => i18n((bacCols().find(x => x[0] === k) || [k, k])[1]);
    const BAC_RULES = () => `<p>${i18n('Une lettre est tirée. Chacun écrit, pour chaque colonne, un mot qui commence par cette lettre : un prénom, un village, un métier d’autrefois…')}</p>
        <ul><li>${i18n('<b>À plusieurs sur le même écran</b> : chacun écrit à son tour, avec le sablier, sans que les autres regardent. L’ordinateur peut jouer aussi.')}</li>
        <li>${i18n('<b>On vérifie ensemble</b> : l’ordinateur donne son avis (les mots qu’il connaît, ceux à vérifier) et propose ses idées, mais ce sont les joueurs qui valident chaque réponse (✓ ou ✗).')}</li>
        <li>${i18n('<b>Points</b> : une bonne réponse que personne d’autre n’a donnée vaut 2 points ; la même réponse que quelqu’un d’autre vaut 1 point.')}</li>
        <li>${i18n('Les idées viennent aussi de l’arbre : les prénoms, les lieux et les métiers de la famille (jamais ceux des vivants ni des fiches confidentielles).')}</li></ul>
        <p>${i18n('💡 remplit une colonne vide avec une idée de l’ordinateur ; ↶ annule.')}</p>`;
    J().register({
        key: 'petitbac', short: 'Petit bac', icon: '🅰️', label: '🅰️ Petit bac des ancêtres', title: 'Petit bac des ancêtres', eyebrow: 'PETIT BAC',
        desc: 'Une lettre, un sablier, et des colonnes : un prénom, un village, un métier d’autrefois… Chacun écrit à son tour sur le même écran ; l’ordinateur propose ses réponses et les joueurs valident.',
        rulesHint: 'Un mot par colonne, qui commence par la lettre tirée. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le petit bac de la cousinade', fieldsTitle: 'Les colonnes',
        scope: false, players: {min: 1, max: 6, def: 2},
        playerExtra: () => ({ai: ''}),
        defaults: () => ({cats: E().BAC_KEYS.slice(), secs: 90, rounds: 5, hints: 3}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); const cats = (Array.isArray(c.cats) ? c.cats : []).filter(k => E().BAC_KEYS.includes(k)); return {...c, cats: cats.length >= 3 ? [...new Set(cats)] : E().BAC_KEYS.slice(), secs: [0, 60, 90, 120].includes(Number(c.secs)) ? Number(c.secs) : 90, rounds: [3, 5, 10].includes(Number(c.rounds)) ? Number(c.rounds) : 5, hints: cleanHints(c.hints)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les colonnes'))}</span><div class="jf-checks jmo-kinds">${bacCols().map(([k, l]) => h.toggle(`data-j3-cat="${h.esc(k)}"`, c.cats.includes(k), i18n(l))).join('')}</div></div>
            <p class="muted jf-small">${h.esc(i18n('Au moins trois colonnes.'))}</p>
            <div class="jf-row"><span class="jf-lab">⏳ ${h.esc(i18n('Le sablier'))}</span>${h.seg('secs', secsSeg([60, 90, 120, 0]).map(([v, t]) => [v, h.esc(t)]), c.secs)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Manches'))}</span>${h.seg('rounds', [[3, '3'], [5, '5'], [10, '10']], c.rounds)}</div>${hintsHtml(c, h)}`,
        onSeg: (k, v, c) => { if (['secs', 'rounds', 'hints'].includes(k)) c[k] = Number(v); },
        onChange(t, c) {
            if (t.matches('[data-j3-cat]')) { const k = t.dataset.j3Cat; if (t.checked && !c.cats.includes(k)) c.cats.push(k); if (!t.checked) { if (c.cats.length <= 3) t.checked = true; else c.cats = c.cats.filter(x => x !== k); } c.cats = E().BAC_KEYS.filter(x => c.cats.includes(x)); }
            if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value);
        },
        playerFields: p => P().levelSelect(p),
        async start(c, src, prev) {
            const e = U().noHuman(c); if (e) return e;
            const N = c.players.length, R = Lg().rng(c.seed + ':bac');
            return {m: 0, letters: Lg().shuffle([...E().BAC_LETTERS], R).join(''), letter: '', phase: 'letter', wTurn: -1, answers: Array.from({length: N}, () => ({})), valid: null, auto: null, pts: null,
                scores: Array(N).fill(0), wins: prev?.wins?.length === N ? prev.wins : Array(N).fill(0), left: -1, hist: [], hintsLeft: c.hints, aiNames: await U().aiNames(c), ms: 0, finished: false,
                round: (prev?.round || 0) + 1, status: i18n('Manche {a} sur {b}', {a: 1, b: c.rounds})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), M = E(), N = c.players.length, cats = c.cats;
            const human = i => !c.players[i]?.ai, humans = U().humansOf(c), nameOf = i => U().nameOf(g, i);
            let dict = null, famLists = {}, open = humans.length === 1, draft = {}, flash = '';
            const over = () => !!g.finished;
            const KEYS = ['m', 'letter', 'phase', 'wTurn', 'answers', 'valid', 'auto', 'pts', 'scores', 'wins', 'left', 'finished', 'status'];
            const snap = () => { g.hist = [...g.hist, snapOf(g, KEYS)].slice(-40); };
            const sand = hourglass(host, g, () => g.phase === 'write' && open, () => submitAnswers(true));
            const sh = Pl.shell(host, g, api, {game: 'petitbac', title: 'Petit bac des ancêtres', rulesHtml: BAC_RULES,
                canUndo: () => g.hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); }, onTick: () => sand.tick(sh)});
            (async () => {
                // les réponses de la famille, comme le trésor (prénoms, lieux, métiers de l'arbre)
                const words = Mo() ? Mo().words(await persons(), ['first', 'places', 'jobs'], {min: 2, max: 30}) : [];
                famLists = {prenom: words.filter(o => o.kind === 'first').map(o => o.w), lieu: words.filter(o => o.kind === 'places').map(o => o.w), metier: words.filter(o => o.kind === 'jobs').map(o => o.w)};
                dict = await dictP(); if (host.isConnected) draw();
            })();
            const ideas = () => M.bacIdeas(g.letter, famLists, cats);
            const isWord = w => !!dict && G().hasWord(dict, w);
            function undo() { const s = g.hist.pop(); if (!s) return; Object.assign(g, JSON.parse(s)); open = humans.length === 1 && g.phase === 'write'; draft = g.phase === 'write' ? {...(g.answers[g.wTurn] || {})} : {}; flash = ''; api.save(); api.sidebar(); draw(); }
            function drawLetter() {
                if (g.phase !== 'letter' || over()) return;
                snap(); g.letter = g.letters[g.m % g.letters.length]; g.phase = 'write'; g.wTurn = humans[0]; g.answers = Array.from({length: N}, () => ({})); draft = {};
                open = humans.length === 1; g.left = open && c.secs ? c.secs * 1000 : -1; api.save(); draw();
                if (open) host.querySelector('.jm3-bac input')?.focus();
            }
            function startWriting() { open = true; draft = {}; g.left = c.secs ? c.secs * 1000 : -1; api.save(); draw(); host.querySelector('.jm3-bac input')?.focus(); }
            function submitAnswers(timeUp = false) {
                if (g.phase !== 'write') return;
                sh.settle(); if (!timeUp) snap();
                g.answers[g.wTurn] = Object.fromEntries(cats.map(k => [k, String(draft[k] || '').trim().slice(0, 40)]));
                if (timeUp) api.toast?.(i18n('Stop ! Le temps est écoulé.'), 'success');
                const nx = humans.find(i => i > g.wTurn);
                draft = {}; g.left = -1;
                if (nx != null) { g.wTurn = nx; open = false; api.save(); draw(); return; }
                toCheck();
            }
            function toCheck() {
                const id = ideas(), R = Lg().rng(`${c.seed}:${g.round}:${g.m}:ia`);
                c.players.forEach((p, i) => { if (p.ai) g.answers[i] = M.bacAi(id, cats, p.ai, R); });
                g.auto = g.answers.map(a => Object.fromEntries(cats.map(k => [k, M.bacCheck(a[k], g.letter, k, id, isWord)])));
                g.valid = g.auto.map(a => Object.fromEntries(cats.map(k => [k, a[k] === 'connu' || a[k] === 'doute'])));
                g.phase = 'check'; g.wTurn = -1; open = false; api.save(); draw();
            }
            function count() {
                if (g.phase !== 'check') return; snap();
                const r = M.bacScore(g.answers, g.valid, cats); g.pts = r.pts; r.total.forEach((v, i) => { g.scores[i] += v; });
                g.phase = 'score';
                if (g.m + 1 >= c.rounds) finish(); api.save(); api.sidebar(); draw();
            }
            function next() { if (g.phase !== 'score' || over()) return; snap(); g.m++; g.phase = 'letter'; g.letter = ''; g.valid = g.auto = g.pts = null; g.status = i18n('Manche {a} sur {b}', {a: g.m + 1, b: c.rounds}); api.save(); draw(); }
            function finish() {
                sh.settle(); g.finished = true; g.status = i18n('Partie terminée');
                const top = Math.max(...g.scores), w = g.scores.map((s, i) => (s === top ? i : -1)).filter(i => i >= 0); g.winners = w;
                if (w.length === 1 && N > 1) g.wins[w[0]]++;
            }
            function giveHint() {
                if (over() || g.phase !== 'write' || !open || !(g.hintsLeft > 0)) return;
                const id = ideas(), k = cats.find(x => !String(draft[x] || '').trim() && (id[x] || []).length);
                if (!k) { api.toast?.(i18n('Pas d’autre idée pour cette lettre.')); return; }
                const l = id[k]; draft[k] = l[Math.floor(Math.random() * l.length)].w; g.hintsLeft--; api.save(); draw();
            }
            const famTag = (k, w) => (famLists[k] || []).some(x => M.key(x) === M.key(w));
            function mainHtml() {
                if (g.phase === 'letter') return `<div class="jm3-letter" aria-live="polite">?</div><p class="jf-big">${esc(i18n('Manche {a} sur {b}', {a: g.m + 1, b: c.rounds}))}</p><div class="jmo-acts"><button type="button" class="button" data-j3-draw>🎲 ${esc(i18n('Tirer une lettre'))}</button></div>`;
                const big = `<div class="jm3-letter" aria-label="${esc(i18n('La lettre : {l}', {l: g.letter}))}">${esc(g.letter)}</div>`;
                if (g.phase === 'write') {
                    if (!open) return `${big}<div class="jmo-pass"><p class="jf-big">🙈 ${esc(i18n('À {name} d’écrire', {name: nameOf(g.wTurn)}))}</p><p class="muted jf-small">${esc(i18n('Les autres ne regardent pas.'))}</p><button type="button" class="button" data-j3-go>✍️ ${esc(i18n('C’est parti'))}</button></div>`;
                    return `${big}${sand.html(esc)}<form class="jm3-bac jmo-set" data-j3-bac><p class="jf-small muted">${esc(i18n('{name} : un mot par colonne, qui commence par {l}.', {name: nameOf(g.wTurn), l: g.letter}))}</p>
                        ${cats.map(k => `<label>${esc(bacTitle(k))}<input name="${esc(k)}" value="${esc(draft[k] || '')}" autocomplete="off" maxlength="40"></label>`).join('')}
                        <div class="jmo-acts"><button type="submit" class="button">✋ ${esc(i18n('Stop ! J’ai fini'))}</button></div></form>`;
                }
                const id = ideas(), check = g.phase === 'check';
                const AV = {connu: '', doute: i18n('à vérifier'), lettre: i18n('pas la bonne lettre'), vide: ''};
                return `${big}<div class="jm3-check">${cats.map(k => `<section class="jm3-col"><h4>${esc(bacTitle(k))}</h4><ul>${c.players.map((p, i) => { const a = g.answers[i]?.[k] || '', v = g.valid?.[i]?.[k], av = g.auto?.[i]?.[k];
                        return `<li style="--pc:${esc(p.color)}"><span class="jm3-who">${esc(nameOf(i))}</span><span class="jm3-ans ${a ? '' : 'muted'}">${esc(a || '—')}${a && famTag(k, a) ? ' 👪' : ''}${a && AV[av] ? ` <small class="muted">(${esc(AV[av])})</small>` : ''}</span>
                        ${check ? (a ? `<button type="button" class="jm3-v ${v ? 'is-ok' : 'is-ko'}" data-j3-v="${i}" data-k="${esc(k)}" aria-pressed="${!!v}" aria-label="${esc(v ? i18n('Réponse acceptée : toucher pour la refuser') : i18n('Réponse refusée : toucher pour l’accepter'))}">${v ? '✓' : '✗'}</button>` : '') : `<b class="jm3-pts">${g.pts?.[i]?.[k] ? '+' + g.pts[i][k] : '0'}</b>`}</li>`; }).join('')}</ul>
                    ${(id[k] || []).length ? `<p class="jf-small muted">💡 ${esc(i18n('Idées : {list}', {list: id[k].slice(0, 5).map(o => o.w + (o.fam ? ' 👪' : '')).join(', ')}))}</p>` : ''}</section>`).join('')}</div>
                    <div class="jmo-acts">${check ? `<button type="button" class="button" data-j3-count>✓ ${esc(i18n('Compter les points'))}</button>` : over() ? '' : `<button type="button" class="button" data-j3-next>▶ ${esc(i18n('Manche suivante'))}</button>`}</div>`;
            }
            function draw() {
                const done = over(), w = g.winners || [];
                api.sub(`${i18n('Manche {a} sur {b}', {a: Math.min(g.m + 1, c.rounds), b: c.rounds})}${g.letter ? ` · ${i18n('La lettre : {l}', {l: g.letter})}` : ''}`);
                const msg = done ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne avec {pts} !', {name: nameOf(w[0]), pts: api.plural(g.scores[w[0]], 'point')}) : i18n('Égalité à {pts} !', {pts: api.plural(Math.max(...g.scores), 'point')})) : i18n('{n} points', {n: g.scores[0]})}`
                    : sh.paused ? `⏸ ${i18n('En pause')}` : g.phase === 'check' ? i18n('Vérifiez ensemble chaque réponse.') : g.status;
                host.innerHTML = `${sh.bar(c.players.map((pl, i) => ({name: nameOf(i), color: pl.color, ai: pl.ai, on: !done && g.phase === 'write' && g.wTurn === i, score: g.scores[i]})))}
                  <div class="goose-game-layout jmo jm3"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="jm3-main ${sh.paused ? 'jp-hide' : ''}">${mainHtml()}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash ? `<p class="muted jf-small">${esc(flash)}</p>` : ''}
                      ${done ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une nouvelle partie avec les mêmes réglages.'))}</p>` : ''}
                      <p class="muted jf-small">${esc(i18n('Une bonne réponse que personne d’autre n’a donnée : 2 points ; la même qu’un autre joueur : 1 point.'))}</p>
                      ${DICO_CREDIT(esc)}</aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('[data-j3-draw]')?.addEventListener('click', drawLetter, sig);
                host.querySelector('[data-j3-go]')?.addEventListener('click', startWriting, sig);
                host.querySelector('[data-j3-count]')?.addEventListener('click', count, sig);
                host.querySelector('[data-j3-next]')?.addEventListener('click', next, sig);
                host.querySelectorAll('[data-j3-v]').forEach(b => b.addEventListener('click', () => { const i = Number(b.dataset.j3V), k = b.dataset.k; g.valid[i][k] = !g.valid[i][k]; api.save(); draw(); host.querySelector(`[data-j3-v="${i}"][data-k="${k}"]`)?.focus(); }, sig));
                const f = host.querySelector('[data-j3-bac]');
                if (f) { f.addEventListener('input', e => { if (e.target.name) draft[e.target.name] = e.target.value; }, sig); f.addEventListener('submit', e => { e.preventDefault(); submitAnswers(false); }, sig); }
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════════════ 🧩 CHARADES ═════════════════ */
    const CHA_KINDS = [['last', '🏷 Noms'], ['places', '📍 Lieux'], ['first', '👤 Prénoms']];
    const ORD = ['Mon premier', 'Mon deuxième', 'Mon troisième', 'Mon quatrième', 'Mon cinquième'];
    const CHA_RULES = () => `<p>${i18n('« Mon premier… mon deuxième… mon tout » : les noms de famille, les villages et les prénoms de l’arbre découpés en syllabes. Chaque devinette fait deviner le son d’une syllabe.')}</p>
        <ul><li>${i18n('Tape ta réponse (les accents et les majuscules ne comptent pas). Trois essais par charade.')}</li>
        <li>${i18n('<b>Indices</b>, un à un : le nombre de lettres, la première lettre, puis les syllabes écrites. Une charade trouvée sans indice vaut 5 points, un point de moins par indice (au moins 1).')}</li>
        <li>${i18n('<b>À plusieurs</b> : chacun sa charade, à son tour. L’ordinateur joue aussi, plus ou moins fort selon son niveau.')}</li>
        <li>${i18n('Les devinettes sont des jeux de mots en français. Jamais de vivant ni de fiche confidentielle.')}</li></ul>`;
    J().register({
        key: 'charades', short: 'Charades', icon: '🧩', label: '🧩 Charades des noms et des villages', title: 'Charades des noms et des villages', eyebrow: 'CHARADES',
        desc: '« Mon premier est la note après sol… » : devine les noms de famille, les villages et les prénoms de l’arbre, avec des indices un à un. Seul, à plusieurs ou contre l’ordinateur.',
        rulesHint: 'Tape la réponse ; les indices viennent un à un. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les charades de la veillée', fieldsTitle: 'Les charades', unit: 'charade possible', unitP: 'charades possibles', minPeople: 3,
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: () => ({ai: ''}),
        defaults: () => ({kinds: ['last', 'places', 'first'], count: 5, scope: {kind: 'all', gen: 3}}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); const k = (Array.isArray(c.kinds) ? c.kinds : []).filter(x => CHA_KINDS.some(y => y[0] === x)); return {...c, kinds: k.length ? [...new Set(k)] : ['last', 'places', 'first'], count: [3, 5, 10].includes(Number(c.count)) ? Number(c.count) : 5}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les mots'))}</span><div class="jf-checks jmo-kinds">${CHA_KINDS.map(([k, l]) => h.toggle(`data-j3-ck="${k}"`, c.kinds.includes(k), i18n(l))).join('')}</div></div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Charades par joueur'))}</span>${h.seg('count', [[3, '3'], [5, '5'], [10, '10']], c.count)}</div>`,
        onSeg: (k, v, c) => { if (k === 'count') c.count = Number(v); },
        onChange(t, c) {
            if (t.matches('[data-j3-ck]')) { const k = t.dataset.j3Ck; if (t.checked && !c.kinds.includes(k)) c.kinds.push(k); if (!t.checked) { if (c.kinds.length <= 1) t.checked = true; else c.kinds = c.kinds.filter(x => x !== k); } }
            if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value);
        },
        playerFields: p => P().levelSelect(p),
        usable: (people, c) => { try { return E().chaBuild(Mo().words(people, c.kinds, {min: 4, max: 16}), 999, 'n').length; } catch (_) { return 0; } },
        async start(c, {people}, prev) {
            const e = U().noHuman(c); if (e) return e;
            const list = E().chaBuild(Mo().words(people, c.kinds, {min: 4, max: 16}), c.count * c.players.length, c.seed);
            if (!list.length) return {error: i18n('Aucun nom de la famille ne se découpe en charade.')};
            const N = c.players.length;
            return {list, k: 0, hints: 0, tries: 0, phase: 'ask', got: -1, gave: 0, scores: Array(N).fill(0), wins: prev?.wins?.length === N ? prev.wins : Array(N).fill(0),
                hist: [], aiNames: await U().aiNames(c), ms: 0, finished: false, round: (prev?.round || 0) + 1, status: i18n('Charade {a} sur {b}', {a: 1, b: list.length})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), M = E(), N = c.players.length;
            const human = i => !c.players[i]?.ai, nameOf = i => U().nameOf(g, i);
            let token = 0, busy = false, flash = '', draft = '';
            const over = () => !!g.finished, cur = () => g.list[g.k], turn = () => g.k % N;
            const KEYS = ['k', 'hints', 'tries', 'phase', 'got', 'gave', 'scores', 'wins', 'finished', 'status'];
            const snap = () => { g.hist = [...g.hist, snapOf(g, KEYS)].slice(-60); };
            const canAct = () => !over() && g.phase === 'ask' && human(turn()) && !busy && !sh.paused;
            const sh = Pl.shell(host, g, api, {game: 'charades', title: 'Charades des noms et des villages', rulesHtml: CHA_RULES,
                canUndo: () => g.hist.length > 0, hints: () => (!over() && g.phase === 'ask' && human(turn()) ? M.chaMaxHints(cur()) - g.hints : null), onUndo: undo, onHint: hint,
                onPause: () => { api.save(); draw(); }});
            function undo() { const s = g.hist.pop(); if (!s) return; token++; busy = false; Object.assign(g, JSON.parse(s)); flash = ''; draft = ''; api.save(); api.sidebar(); draw(); }
            function hint() { if (!canAct() || g.hints >= M.chaMaxHints(cur())) return; snap(); g.hints++; flash = ''; api.save(); draw(); }
            function done(who, pts) {
                g.phase = 'done'; g.got = who; if (who >= 0) g.scores[who] += pts; g.gave = pts;
                if (g.k + 1 >= g.list.length) finish(); api.save(); api.sidebar(); draw();
            }
            function propose(txt) {
                if (!canAct() || !String(txt).trim()) return; snap();
                if (M.chaOk(cur(), txt)) { draft = ''; flash = ''; done(turn(), M.chaPoints(g.hints)); return; }
                g.tries++; draft = '';
                if (g.tries >= 3) { flash = i18n('Trois essais : voici la réponse.'); done(-1, 0); return; }
                flash = i18n('Ce n’est pas ça. Encore {n} essais.', {n: 3 - g.tries}); api.save(); draw();
            }
            function giveUp() { if (!canAct()) return; snap(); flash = ''; done(-1, 0); }
            function next() { if (g.phase !== 'done' || over()) return; snap(); g.k++; g.hints = 0; g.tries = 0; g.got = -1; g.gave = 0; g.phase = 'ask'; flash = ''; g.status = i18n('Charade {a} sur {b}', {a: g.k + 1, b: g.list.length}); api.save(); draw(); }
            function finish() {
                sh.settle(); g.finished = true; g.status = i18n('Partie terminée');
                const top = Math.max(...g.scores), w = g.scores.map((s, i) => (s === top ? i : -1)).filter(i => i >= 0); g.winners = w;
                if (w.length === 1 && N > 1) g.wins[w[0]]++;
            }
            function maybeAI() {
                if (over() || sh.paused || busy || g.phase !== 'ask' || human(turn())) return;
                busy = true; const my = ++token, lvl = c.players[turn()].ai, R = Lg().rng(`${c.seed}:${g.round}:${g.k}:ia`);
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return; busy = false; if (sh.paused) { draw(); return; }
                    const h = Math.floor(R() * 3); g.hints = h;
                    if (M.chaAi(cur(), lvl, h, R)) done(turn(), M.chaPoints(h)); else { flash = i18n('{name} donne sa langue au chat.', {name: nameOf(turn())}); done(-1, 0); }
                }, Pl.calm() ? 80 : 1600);
            }
            function card() {
                const ch = cur(), shown = new Set(), X = window.LCNDA_EXT?.L25;
                for (let k = 3; k <= g.hints; k++) { const h = M.chaHint(ch, k); if (h?.kind === 'syl') shown.add(h.i); }
                const showAll = g.phase === 'done';
                const lines = ch.lines.map(([i, clue, syl]) => `<li><b>${esc(i18n(ORD[i] || ORD[ORD.length - 1]))}</b> : <span data-i18n-off>${esc(clue || '')}</span>${clue ? '' : `<span class="muted">${esc(i18n('pas de devinette pour ce son'))}</span>`}${shown.has(i) || showAll ? ` <span class="jm3-syl">${esc(syl)}</span>` : ''}</li>`).join('');
                const kind = X?.KIND?.[ch.kind] ? i18n(X.KIND[ch.kind]).toLowerCase() : '';
                const blanks = g.hints >= 1 || showAll ? `<div class="jmo-word" aria-label="${esc(api.plural(ch.l.length, 'lettre'))}">${[...ch.l].map((x, i) => `<span>${showAll || (i === 0 && g.hints >= 2) ? x : '&nbsp;'}</span>`).join('')}</div>` : '';
                return `<div class="jm3-card"><ol class="jm3-lines">${lines}</ol><p><b>${esc(i18n('Mon tout : {what}.', {what: kind}))}</b></p>${blanks}
                    ${g.hints >= 1 && !showAll ? `<p class="muted jf-small">${esc(i18n('Indices : {n}', {n: g.hints}))} · ${esc(api.plural(ch.l.length, 'lettre'))}</p>` : ''}</div>`;
            }
            function mainHtml() {
                if (!cur()) return '';
                const ch = cur(), who = turn();
                if (g.phase === 'done') {
                    const w = U().whoLine(ch);
                    return `${card()}<p class="jf-big">${g.got >= 0 ? `✓ ${esc(i18n('{name} trouve « {w} » (+{n})', {name: nameOf(g.got), w: ch.w, n: g.gave}))}` : `${esc(i18n('La réponse : {w}', {w: ch.w}))}`}</p>${w ? `<p class="muted jf-small">${esc(w)}</p>` : ''}
                        ${over() ? '' : `<div class="jmo-acts"><button type="button" class="button" data-j3-next>▶ ${esc(i18n('Charade suivante'))}</button></div>`}`;
                }
                if (!human(who)) return `${card()}<p class="jf-big">${esc(i18n('{name} réfléchit…', {name: nameOf(who)}))}</p>`;
                const max = M.chaMaxHints(ch) - g.hints;
                return `${card()}<form class="jm3-form" data-j3-cha><label>${esc(i18n('La réponse de {name}', {name: nameOf(who)}))}<input name="a" value="${esc(draft)}" autocomplete="off" spellcheck="false" maxlength="40"></label>
                    <div class="jmo-acts"><button type="submit" class="button small">✓ ${esc(i18n('Proposer'))}</button><button type="button" class="button small secondary" data-j3-hint ${max > 0 ? '' : 'disabled'}>💡 ${esc(i18n('Un indice', {ctx: 'exercice'}))} (${max})</button><button type="button" class="button small secondary" data-j3-give>🙈 ${esc(i18n('Je donne ma langue au chat'))}</button></div></form>`;
            }
            function draw() {
                const done = over(), w = g.winners || [];
                api.sub(i18n('Charade {a} sur {b}', {a: Math.min(g.k + 1, g.list.length), b: g.list.length}));
                const msg = done ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne avec {pts} !', {name: nameOf(w[0]), pts: api.plural(g.scores[w[0]], 'point')}) : i18n('Égalité à {pts} !', {pts: api.plural(Math.max(...g.scores), 'point')})) : i18n('{n} points', {n: g.scores[0]})}`
                    : sh.paused ? `⏸ ${i18n('En pause')}` : N > 1 ? i18n('Au tour de {name}', {name: nameOf(turn())}) : g.status;
                host.innerHTML = `${sh.bar(c.players.map((pl, i) => ({name: nameOf(i), color: pl.color, ai: pl.ai, on: !done && N > 1 && turn() === i, score: g.scores[i]})))}
                  <div class="goose-game-layout jmo jm3"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="jm3-main ${sh.paused ? 'jp-hide' : ''}">${mainHtml()}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash ? `<p class="jf-small" role="status">${esc(flash)}</p>` : ''}
                      ${done ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une nouvelle partie avec les mêmes réglages.'))}</p>` : ''}
                      <p class="muted jf-small">${esc(i18n('Sans indice : 5 points ; un point de moins par indice.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('[data-j3-next]')?.addEventListener('click', next, sig);
                host.querySelector('[data-j3-hint]')?.addEventListener('click', hint, sig);
                host.querySelector('[data-j3-give]')?.addEventListener('click', giveUp, sig);
                const f = host.querySelector('[data-j3-cha]');
                if (f) { f.elements.a.addEventListener('input', e => { draft = e.target.value; }, sig); f.addEventListener('submit', e => { e.preventDefault(); propose(f.elements.a.value); }, sig); }
                if (!done && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
