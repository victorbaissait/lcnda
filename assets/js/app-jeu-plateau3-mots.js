/* LCNDA — 🔠 Mots sur la grille (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-plateau3-mots-moteur.js).
 * Un jeu de lettres à placer sur une grille avec des cases bonus, de 2 à 4 joueurs (chaque place : une personne ou l'ordinateur).
 * Dictionnaire français libre déjà présent dans l'appli (assets/dico/fr-mots.txt.gz) ; en option, les prénoms et les noms de famille
 * de l'arbre sont acceptés (jamais ceux des vivants ni des fiches confidentielles). À plusieurs sur le même écran, les lettres de
 * chacun restent cachées jusqu'à ce qu'il les montre.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, M = () => window.LCNDA_MOTS_GRILLE, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = () => `<p>${i18n('Chacun a <b>7 lettres</b>. À son tour, on pose une ou plusieurs lettres sur <b>une seule ligne ou une seule colonne</b>, sans trou, pour former un mot qui touche les lettres déjà posées. Le premier mot passe par l’étoile du centre.')}</p>
        <ul><li>${i18n('Tous les mots formés (le mot posé et ceux qu’il croise) doivent exister. Les accents ne comptent pas (É = E).')}</li>
        <li>${i18n('<b>Points</b> : la valeur des lettres (en petit sur chaque jeton). Les cases claires doublent ou triplent <b>la lettre</b> posée dessus, les cases foncées doublent ou triplent <b>tout le mot</b> ; l’étoile double le mot. Un bonus ne compte que le tour où on le couvre.')}</li>
        <li>${i18n('Poser ses <b>7 lettres</b> d’un coup : 50 points de plus. Le <b>joker</b> (jeton blanc) remplace n’importe quelle lettre mais vaut 0.')}</li>
        <li>${i18n('On peut aussi <b>échanger</b> des lettres (s’il en reste au moins 7 dans le sac) ou <b>passer</b>.')}</li>
        <li>${i18n('<b>Fin</b> : quand un joueur a posé toutes ses lettres et que le sac est vide (il gagne les points des lettres des autres), ou quand tout le monde a passé deux fois de suite. Le plus de points gagne.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une lettre puis une case (ou une case puis tape les lettres au clavier : la flèche avance ; retoucher la case change de sens). Touche une lettre posée pour la reprendre. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    const ERR = {vide: 'Pose au moins une lettre.', ligne: 'Les lettres doivent être sur une seule ligne ou une seule colonne.', pris: 'Cette case est déjà prise.', trou: 'Il ne doit pas y avoir de trou entre les lettres.', centre: 'Le premier mot doit passer par l’étoile du centre.', court: 'Le premier mot doit avoir au moins deux lettres.', toucher: 'Le mot doit toucher une lettre déjà posée.', lettres: 'Ces lettres ne sont pas sur ton chevalet.'};
    const BONUS_TXT = {d: 'lettre compte double', t: 'lettre compte triple', D: 'mot compte double', T: 'mot compte triple', '*': 'l’étoile : mot compte double'};
    const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let famWords = null;
    /** les prénoms et noms de famille de l'arbre (sans les vivants ni les fiches confidentielles), en capitales sans accents */
    async function familyWords() {
        if (famWords) return famWords;
        const set = new Set();
        try {
            const d = await J().loadData();
            for (const x of d.persons || []) {
                if (!x || x.living || x.priv || x.mem) continue;
                for (const part of `${x.first || ''} ${x.last || ''}`.split(/[\s\-'’]+/)) { const w = M().norm(part); if (w.length >= 2 && w.length <= 15 && /^[A-Z]+$/.test(w)) set.add(w); }
            }
        } catch (_) {}
        return (famWords = set);
    }
    J().register({
        key: 'motsgrille', short: 'Mots sur la grille', icon: '🔠', label: '🔠 Mots sur la grille', title: 'Mots sur la grille', eyebrow: 'MOTS SUR LA GRILLE',
        desc: 'Pose tes lettres sur la grille pour former des mots croisés et vise les cases bonus. De 2 à 4 joueurs, avec ou contre l’ordinateur ; les prénoms et noms de la famille peuvent compter.',
        rulesHint: 'Des mots qui se croisent, des cases bonus, 50 points pour 7 lettres d’un coup. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La partie de lettres du dimanche', fieldsTitle: 'Les mots',
        scope: false, players: {min: 2, max: 4, def: 2},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({check: 'dico', famNames: true, hints: 3}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, check: c.check === 'libre' ? 'libre' : 'dico', famNames: c.famNames !== false, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">📖 ${h.esc(i18n('Les mots'))}</span>${h.seg('check', [['dico', h.esc(i18n('Vérifiés dans le dictionnaire'))], ['libre', h.esc(i18n('Sans vérification (on se fait confiance)'))]], c.check)}</div>
            <div class="jf-checks">${h.toggle('data-jmg-fam', c.famNames, i18n('👪 Les prénoms et noms de famille de l’arbre comptent aussi (sans les vivants ni les fiches confidentielles)'))}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>`,
        onSeg: (k, v, c) => { if (k === 'check') c.check = v === 'libre' ? 'libre' : 'dico'; if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.matches('[data-jmg-fam]')) c.famNames = t.checked; if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: p => P().levelSelect(p),
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const L = window.LCNDA_JEUX_LOGIQUE, round = (prev?.round || 0) + 1;
            const s = M().create(c.players.length, L.rng(c.seed + ':mots'));
            s.turn = (round - 1) % s.n;
            return {s, hist: [], hintsLeft: c.hints, round, ms: 0, finished: false, log: [], status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = M();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            const humans = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
            let dict = null, dictState = 'load', fam = new Set(), busy = false, token = 0, lastMsg = '';
            let tray = [], selR = -1, cursor = -1, dir = 1, blankAt = -1, swapMode = false, swapSel = new Set(), hintTiles = null, shownPly = humans.length > 1 ? -1 : Infinity, focusAfter = -1;
            const over = () => !!g.s.over;
            const isWord = w => c.check === 'libre' || dictState === 'none' || (dict && E.hasWord(dict, w)) || (c.famNames && fam.has(w));
            const sh = Pl.shell(host, g, api, {
                game: 'motsgrille', title: 'Mots sur la grille', rulesHtml: RULES,
                canUndo: () => g.hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                menu: () => (over() ? [] : [{icon: '🏁', label: i18n('Arrêter la partie et compter les points'), run: stopGame}]),
            });
            (async () => {
                if (c.famNames) fam = await familyWords();
                dict = await E.loadDict();
                dictState = dict ? 'ok' : 'none';
                if (!dict && c.check === 'dico') api.toast?.(i18n('Le dictionnaire n’a pas pu être chargé : les mots ne sont pas vérifiés.'), 'error');
                if (host.isConnected) draw();
            })();
            const rackOf = p => g.s.racks[p] || '';
            const viewer = () => (human(g.s.turn) ? g.s.turn : humans.length === 1 ? humans[0] : -1);
            const hidden = () => humans.length > 1 && human(g.s.turn) && shownPly !== g.s.ply && !over();
            function end() {
                sh.settle(); g.finished = true;
                const w = g.s.winner;
                g.status = w >= 0 ? i18n('{name} a gagné', {name: nameOf(w)}) : i18n('Partie nulle');
                const ai = c.players.find(p => p.ai);
                if (humans.length === 1 && ai) { const me = humans[0], res = w < 0 ? 'd' : w === me ? 'w' : 'l'; if (Pl.records.add('motsgrille', `ia-${ai.ai}-${g.s.n}`, res, {v: g.s.scores[me], label: i18n('{n} points', {n: g.s.scores[me]})}, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            const logIt = () => { const l = g.s.last; if (!l) return; g.log.unshift({...l, name: nameOf(l.p)}); g.log = g.log.slice(0, 8); };
            function after() {
                tray = []; selR = -1; blankAt = -1; swapMode = false; swapSel.clear(); hintTiles = null; logIt();
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                draw();
            }
            const snap = () => { g.hist.push(JSON.stringify({s: g.s, log: g.log})); if (g.hist.length > 60) g.hist.shift(); };
            function submit() {
                if (over() || !human(g.s.turn)) return;
                const r = E.check(g.s, tray, isWord);
                if (!r.ok) { api.toast?.(r.err === 'mot' ? i18n('Mot inconnu : {words}', {words: r.bad.join(', ')}) : i18n(ERR[r.err] || ERR.vide), 'error'); return; }
                sh.settle(); snap(); E.play(g.s, tray.map(t => ({i: t.i, l: t.l, blank: t.blank})), isWord); after();
            }
            function doSwap() {
                if (!swapSel.size) return;
                sh.settle(); snap(); const rack = rackOf(g.s.turn), letters = [...swapSel].map(k => rack[k]).join('');
                if (!E.exchange(g.s, letters)) { g.hist.pop(); return; } after();
            }
            function doPass() { sh.settle(); snap(); E.pass(g.s); after(); }
            async function stopGame() {
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('Chacun perd la valeur des lettres qui lui restent ; le plus de points gagne.'), {title: i18n('Arrêter la partie et compter les points'), okLabel: i18n('Arrêter')});
                if (!ok) return; token++; busy = false; tray = []; E.finish(g.s, 'stop'); logIt(); end(); draw();
            }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                let x; do { x = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(x.s.turn));
                g.s = x.s; g.log = x.log || []; g.finished = false; tray = []; selR = -1; blankAt = -1; hintTiles = null; shownPly = humans.length > 1 ? g.s.ply : Infinity;
                g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn) || !dict || hidden()) return;
                const m = E.bestMove(g.s, dict, {level: 'difficile'});
                g.hintsLeft--; api.save();
                if (m.kind !== 'mot') { api.toast?.(i18n('Aucun mot possible avec ces lettres : échange-les ou passe.')); draw(); return; }
                // poser le conseil (on peut le reprendre)
                tray = []; const used = new Set();
                for (const t of m.tiles) { const rack = rackOf(g.s.turn); let k = -1; for (let q = 0; q < rack.length; q++) if (!used.has(q) && rack[q] === (t.blank ? '?' : t.l)) { k = q; break; } used.add(k); tray.push({i: t.i, l: t.l, blank: t.blank, r: k}); }
                draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.s.turn) || busy || dictState === 'load') return;
                busy = true; const my = ++token, level = c.players[g.s.turn].ai;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    if (sh.paused) { busy = false; draw(); return; }
                    const m = dict ? E.bestMove(g.s, dict, {level}) : {kind: 'passe'};
                    busy = false; sh.settle();
                    if (m.kind === 'mot') E.play(g.s, m.tiles, w => dict ? E.hasWord(dict, w) : true);
                    else if (m.kind === 'echange') { if (!E.exchange(g.s, m.letters)) E.pass(g.s); }
                    else E.pass(g.s);
                    after();
                }, Pl.calm() ? 30 : 600);
            }
            /* ── poser / reprendre ── */
            const usedR = () => new Set(tray.map(t => t.r));
            function putAt(i, k, letter) {
                if (g.s.board[i] !== '.' || tray.some(t => t.i === i)) return false;
                const ch = rackOf(g.s.turn)[k]; if (ch == null || usedR().has(k)) return false;
                if (ch === '?' && !letter) { blankAt = i; selR = k; draw(); return true; }
                tray.push({i, l: ch === '?' ? letter : ch, blank: ch === '?', r: k}); selR = -1; blankAt = -1; hintTiles = null;
                return true;
            }
            const advance = i => { let j = i; for (;;) { const r = Math.floor(j / E.S), cc = j % E.S; if (dir === 1 ? cc === E.S - 1 : r === E.S - 1) return i; j += dir === 1 ? 1 : E.S; if (g.s.board[j] === '.' && !tray.some(t => t.i === j)) return j; } };
            function typeLetter(L) {
                if (cursor < 0) return;
                const rack = rackOf(g.s.turn), used = usedR();
                let k = [...rack].findIndex((ch, q) => ch === L && !used.has(q));
                let blank = false; if (k < 0) { k = [...rack].findIndex((ch, q) => ch === '?' && !used.has(q)); blank = true; }
                if (k < 0) { api.toast?.(i18n('Tu n’as pas la lettre {l}.', {l: L})); return; }
                if (putAt(cursor, k, blank ? L : '')) { cursor = advance(cursor); focusAfter = cursor; draw(); }
            }
            function draw() {
                const s = g.s, me = viewer(), playable = !over() && !busy && !sh.paused && human(s.turn) && !hidden();
                const trayAt = new Map(tray.map(t => [t.i, t]));
                const lastSet = new Set(s.last?.kind === 'mot' ? s.last.tiles : []);
                const preview = playable && tray.length ? E.check(s, tray, isWord) : null;
                api.sub([i18n('Partie {n}', {n: g.round}), i18n('{n} joueurs', {n: s.n}), c.check === 'libre' ? i18n('mots non vérifiés') : ''].filter(Boolean).join(' · '));
                const cells = [...s.board].map((ch, i) => {
                    const r = Math.floor(i / E.S), cc = i % E.S, t = trayAt.get(i), bon = E.BONUS[i];
                    const letter = t ? t.l : ch !== '.' ? ch.toUpperCase() : '', blank = t ? t.blank : ch >= 'a' && ch <= 'z';
                    const cls = ['jmg-c', bon !== '.' ? `b-${bon === '*' ? 's' : bon === bon.toUpperCase() ? 'w' + bon.toLowerCase() : 'l' + bon}` : '', letter ? 'has-l' : '', t ? 'is-new' : '', lastSet.has(i) ? 'is-last' : '', cursor === i && playable ? `is-cur dir-${dir}` : '', blankAt === i ? 'is-cur' : ''].filter(Boolean).join(' ');
                    const lab = letter ? i18n('Ligne {r}, colonne {c} : {what}', {r: r + 1, c: cc + 1, what: letter + (blank ? ` (${i18n('joker')})` : '')}) : i18n('Ligne {r}, colonne {c} : {what}', {r: r + 1, c: cc + 1, what: bon !== '.' ? i18n(BONUS_TXT[bon]) : i18n('case libre')});
                    const inner = letter ? `<span class="jmg-t ${blank ? 'is-blank' : ''}">${esc(letter)}<sub>${blank ? '' : E.VALUES[letter]}</sub></span>` : bon === '*' ? '★' : bon !== '.' ? `<small>×${bon.toLowerCase() === 't' ? 3 : 2}</small>` : '';
                    return `<button type="button" class="${cls}" data-r="${r}" data-c="${cc}" data-i="${i}" aria-label="${esc(lab)}">${inner}</button>`;
                }).join('');
                const rack = me >= 0 && !hidden() ? rackOf(me) : '', used = usedR();
                const rackHtml = rack ? [...rack].map((ch, k) => `<button type="button" class="jmg-rt ${used.has(k) && me === s.turn ? 'is-used' : ''} ${selR === k ? 'is-sel' : ''} ${swapSel.has(k) ? 'is-swap' : ''} ${ch === '?' ? 'is-blank' : ''}" data-k="${k}" aria-label="${esc(ch === '?' ? i18n('joker') : i18n('la lettre {l}', {l: ch}))}" ${me === s.turn && playable && !(used.has(k)) ? '' : 'aria-disabled="true"'}>${ch === '?' ? '' : esc(ch)}<sub>${ch === '?' ? '' : E.VALUES[ch]}</sub></button>`).join('') : '';
                let msg;
                if (over()) msg = s.winner >= 0 ? `🏆 ${esc(i18n('{name} a gagné', {name: nameOf(s.winner)}))}` : `🤝 ${esc(i18n('Partie nulle'))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(s.turn) ? i18n('À {name} de jouer', {name: nameOf(s.turn)}) : dictState === 'load' ? i18n('📖 Chargement du dictionnaire…') : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                const errTxt = preview && !preview.ok ? (preview.err === 'mot' ? i18n('Mot inconnu : {words}', {words: preview.bad.join(', ')}) : i18n(ERR[preview.err] || ERR.vide)) : '';
                const lastTxt = l => (l.kind === 'mot' ? i18n('{name} : {words} ({n} points)', {name: l.name, words: l.words.join(', '), n: l.score}) + (l.bingo ? ' ✨' : '') : l.kind === 'echange' ? i18n('{name} échange {n} lettres.', {name: l.name, n: l.n}) : i18n('{name} passe.', {name: l.name}));
                const hiddenBox = hidden() ? `<div class="jmg-cover"><p class="jf-big">🙈 ${esc(i18n('Au tour de {name}', {name: nameOf(s.turn)}))}</p><p class="muted jf-small">${esc(i18n('Les autres ne regardent pas : les lettres de chacun sont secrètes.'))}</p><button type="button" class="button" data-jmg-show>👀 ${esc(i18n('Voir mes lettres'))}</button></div>` : '';
                const ended = over() && s.end ? `<p class="jf-small">${esc(s.end === 'vide' ? i18n('Le sac est vide et un joueur a posé toutes ses lettres.') : s.end === 'passes' ? i18n('Tout le monde a passé deux fois de suite.') : i18n('Partie arrêtée : les points sont comptés.'))}</p>` : '';
                const aiP = c.players.find(p => p.ai);
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, on: !over() && s.turn === i, score: s.scores[i]})))}
                  <div class="goose-game-layout jmg"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jmg-wrap ${sh.paused ? 'jp-hide' : ''}">
                      <div class="jmg-board" role="grid" aria-label="${esc(i18n('La grille'))}">${cells}</div>
                      ${hiddenBox || (rack ? `<div class="jmg-rack" role="group" aria-label="${esc(i18n('Les lettres de {name}', {name: nameOf(me)}))}">${rackHtml}</div>` : '')}
                      ${blankAt >= 0 && playable ? `<div class="jmg-abc" role="group" aria-label="${esc(i18n('Le joker vaut quelle lettre ?'))}"><p class="jf-small">${esc(i18n('Le joker vaut quelle lettre ?'))}</p>${[...ABC].map(l => `<button type="button" class="jmg-rt" data-jmg-l="${l}">${l}</button>`).join('')}</div>` : ''}
                      ${playable ? `<div class="jmg-acts">
                        ${swapMode ? `<button type="button" class="button small" data-jmg-doswap ${swapSel.size ? '' : 'disabled'}>⇄ ${esc(i18n('Échanger {n} lettres', {n: swapSel.size}))}</button><button type="button" class="button small secondary" data-jmg-swap>${esc(i18n('Annuler'))}</button>`
                        : `<button type="button" class="button small" data-jmg-play ${preview?.ok ? '' : 'disabled'}>✓ ${esc(preview?.ok ? i18n('Jouer ({n} points)', {n: preview.score}) : i18n('Jouer'))}</button>
                        <button type="button" class="button small secondary" data-jmg-back ${tray.length ? '' : 'disabled'}>↩ ${esc(i18n('Reprendre'))}</button>
                        <button type="button" class="button small secondary" data-jmg-mix>🔀 ${esc(i18n('Mélanger'))}</button>
                        <button type="button" class="button small secondary" data-jmg-swap ${s.bag.length >= E.RACK ? '' : 'disabled'} title="${esc(i18n('Il faut au moins 7 lettres dans le sac'))}">⇄ ${esc(i18n('Échanger'))}</button>
                        <button type="button" class="button small secondary" data-jmg-pass>${esc(i18n('Passer', {ctx: 'pass'}))}</button>`}</div>` : ''}
                      ${errTxt && playable ? `<p class="jf-small jmg-err">${esc(errTxt)}</p>` : ''}
                      ${swapMode && playable ? `<p class="jf-small muted">${esc(i18n('Touche les lettres à remettre dans le sac.'))}</p>` : ''}
                    </div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}${ended}
                      <p class="jf-small">👜 ${esc(i18n('Lettres dans le sac : {n}', {n: s.bag.length}))}</p>
                      ${g.log.length ? `<ul class="jmg-log">${g.log.map(l => `<li>${esc(lastTxt(l))}</li>`).join('')}</ul>` : ''}
                      <p class="jmg-legend jf-small"><span class="jmg-key b-ld">×2</span> ${esc(i18n('lettre'))} <span class="jmg-key b-lt">×3</span> ${esc(i18n('lettre'))} <span class="jmg-key b-wd">×2</span> ${esc(i18n('mot'))} <span class="jmg-key b-wt">×3</span> ${esc(i18n('mot'))}</p>
                      ${dictState === 'none' && c.check === 'dico' ? `<p class="jf-small jpe-news">⚠️ ${esc(i18n('Le dictionnaire n’a pas pu être chargé : les mots ne sont pas vérifiés.'))}</p>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, le joueur suivant commence.'))}</p>` : ''}
                      ${humans.length === 1 && aiP ? Pl.records.html('motsgrille', `ia-${aiP.ai}-${s.n}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiP.ai], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Dictionnaire : an-array-of-french-words (licence MIT).'))} <a href="https://github.com/words/an-array-of-french-words" target="_blank" rel="noopener">↗</a></p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jmg-board');
                Pl.gridNav(board, api.signal);
                const sig = {signal: api.signal};
                board.addEventListener('click', e => {
                    const b = e.target.closest('[data-i]'); if (!b || !playable || swapMode) return;
                    const i = Number(b.dataset.i);
                    const t = tray.find(x => x.i === i);
                    if (t) { tray = tray.filter(x => x !== t); cursor = i; draw(); return; }
                    if (s.board[i] !== '.') return;
                    if (selR >= 0) { if (putAt(i, selR)) { cursor = advance(i); draw(); } return; }
                    if (cursor === i) dir = dir === 1 ? E.S : 1; else cursor = i;
                    blankAt = -1; focusAfter = i; draw();
                }, sig);
                board.addEventListener('keydown', e => {
                    if (!playable || e.ctrlKey || e.metaKey || e.altKey) return;
                    const b = e.target.closest('[data-i]'); if (!b) return;
                    const k = e.key.length === 1 ? E.norm(e.key) : '';
                    if (/^[A-Z]$/.test(k)) { // sur la grille, toutes les lettres s'écrivent (même H)
                        e.preventDefault(); e.stopPropagation(); cursor = Number(b.dataset.i); typeLetter(k); return; }
                    if (e.key === 'Backspace' && tray.length) { e.preventDefault(); const t = tray.pop(); cursor = t.i; focusAfter = t.i; draw(); }
                }, {signal: api.signal, capture: true});
                host.querySelectorAll('.jmg-rack [data-k]').forEach(b => b.addEventListener('click', () => {
                    if (!playable || me !== s.turn) return;
                    const k = Number(b.dataset.k);
                    if (swapMode) { if (swapSel.has(k)) swapSel.delete(k); else swapSel.add(k); draw(); return; }
                    if (usedR().has(k)) return;
                    if (cursor >= 0 && s.board[cursor] === '.' && !tray.some(t => t.i === cursor)) { if (putAt(cursor, k)) { if (blankAt < 0) { cursor = advance(cursor); draw(); } } return; }
                    selR = selR === k ? -1 : k; draw();
                }, sig));
                host.querySelectorAll('[data-jmg-l]').forEach(b => b.addEventListener('click', () => { const i = blankAt; if (i >= 0 && putAt(i, selR, b.dataset.jmgL)) { cursor = advance(i); draw(); } }, sig));
                host.querySelector('[data-jmg-play]')?.addEventListener('click', submit, sig);
                host.querySelector('[data-jmg-back]')?.addEventListener('click', () => { tray = []; blankAt = -1; selR = -1; draw(); }, sig);
                host.querySelector('[data-jmg-mix]')?.addEventListener('click', () => { const L = window.LCNDA_JEUX_LOGIQUE; tray = []; g.s.racks[s.turn] = L.shuffle([...rackOf(s.turn)], Math.random).join(''); api.save(); draw(); }, sig);
                host.querySelectorAll('[data-jmg-swap]').forEach(b => b.addEventListener('click', () => { swapMode = !swapMode; swapSel.clear(); tray = []; draw(); }, sig));
                host.querySelector('[data-jmg-doswap]')?.addEventListener('click', doSwap, sig);
                host.querySelector('[data-jmg-pass]')?.addEventListener('click', doPass, sig);
                host.querySelector('[data-jmg-show]')?.addEventListener('click', () => { shownPly = g.s.ply; draw(); }, sig);
                if (focusAfter >= 0) { const el = board.querySelector(`[data-i="${focusAfter}"]`); if (el) { board.querySelectorAll('[data-i]').forEach(x => { x.tabIndex = -1; }); el.tabIndex = 0; el.focus(); } focusAfter = -1; }
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
