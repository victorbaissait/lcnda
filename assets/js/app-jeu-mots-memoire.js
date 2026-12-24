/* LCNDA — 🔤 Jeux de mots (lot « mots-memoire », 1/2) : 🟩 Le mot en six essais, 🔠 Les lettres voisines, ✍️ Lis le vrai mot de l'acte,
 * 📰 Mots fléchés à l'écran. Cadre app-jeu-famille.js (préparation, parties gardées dans ce navigateur, « ＋ Nouvelle partie ») ; barre commune
 * app-jeu-plateau.js (qui joue, chrono, ⏸, ?, records) ; moteur app-jeu-mots-memoire-moteur.js (LCNDA_MOTS_MEMOIRE, testé dans Node).
 * Le dictionnaire est celui des 🔠 Mots sur la grille (LCNDA_MOTS_GRILLE.loadDict, chargé à la demande, rien ne part sur Internet).
 * Les mots tirés de l'arbre : jamais d'une personne vivante, d'une fiche confidentielle ou « respect » ; les prénoms et les villages du mot du jour,
 * seulement ceux des personnes décédées. Invités et mode consultation : on joue, mais aucun record n'est gardé.
 * Les aides de ce fichier, reprises par app-jeu-mots-memoire2.js : window.LCNDA_MOTS_MEMOIRE_UI.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, E = () => window.LCNDA_MOTS_MEMOIRE, L = () => window.LCNDA_JEUX_LOGIQUE;
    const G = () => window.LCNDA_MOTS_GRILLE, U = () => window.LCNDA_FAMILLE2_UI;
    if (!J() || !P() || !E() || !L() || !G()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const ro = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    /** un record, sauf pour un invité ou en consultation (on joue, rien n'est gardé) */
    const recAdd = (...a) => (ro() ? {rec: null, newBest: false} : P().records.add(...a));
    /** des choix en radios empilées : [valeur, titre, « ✓ avantage · ✗ inconvénient »] */
    const radios = (name, list, cur, esc) => `<div class="jmm-radios" role="radiogroup" aria-label="${esc(i18n(name.split('|')[1] || ''))}">${list.map(([v, t, pc]) => `<label><input type="radio" name="jmm-${esc(name.split('|')[0])}" value="${esc(v)}" ${String(v) === String(cur) ? 'checked' : ''}><span><b>${esc(i18n(t))}</b>${pc ? `<small class="jmm-pc">${esc(i18n(pc))}</small>` : ''}</span></label>`).join('')}</div>`;
    const tog = (k, on, t, pc, h) => (window.LCNDA_UI?.toggleHtml ? window.LCNDA_UI.toggleHtml(i18n(t), {checked: !!on, attrs: `data-jmm-t="${k}"`, sub: i18n(pc)}) : h.toggle(`data-jmm-t="${k}"`, !!on, i18n(t)));
    const adv = (html, h) => `<details class="jmm-adv"><summary>⚙️ ${h.esc(i18n('Réglages avancés ▸'))}</summary><div class="jmm-adv-in">${html}</div></details>`;
    /** les radios et interrupteurs de la préparation → la config */
    const onPick = (t, c) => { if (t.name?.startsWith('jmm-')) { const k = t.name.slice(4), v = t.value; c[k] = /^\d+$/.test(v) ? Number(v) : v; return true; } if (t.dataset?.jmmT) { c[t.dataset.jmmT] = t.checked; return true; } return false; };
    const dict = () => G().loadDict('').catch(() => null);
    async function people() { try { const d = await J().loadData(); return {data: d, list: L().pool(d, {scope: 'all'})}; } catch (_) { return {data: null, list: []}; } }
    const say = (host, t) => { const el = host.querySelector('[data-jmm-live]'); if (el) el.textContent = t; };
    async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch (_) { const a = document.createElement('textarea'); a.value = text; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} a.remove(); return ok; } }
    /** un son doux (Web Audio), un seul contexte pour tous les jeux du lot */
    let AC = null;
    function tone(freq, ms = 260, vol = 0.12) {
        try { const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; AC = AC && AC.state !== 'closed' ? AC : new Ctx(); if (AC.state === 'suspended') AC.resume();
            const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = freq;
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
            o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + ms / 1000 + 0.05); } catch (_) {}
    }
    const AZERTY = ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'];
    window.LCNDA_MOTS_MEMOIRE_UI = {radios, tog, adv, onPick, ro, recAdd, tone, copy, people, say};

    /* ═════════ 🟩 Le mot en six essais ═════════ */
    const SIX_RULES = () => `<p>${i18n('Trouve le mot caché en <b>six essais</b> au plus. Chaque essai doit être un mot de la bonne longueur.')}</p>
        <ul><li>${i18n('Une case <b>verte</b> : la lettre est bien placée. <b>Jaune</b> : elle est dans le mot, mais ailleurs. <b>Grise</b> : elle n’y est pas.')}</li>
        <li>${i18n('En mode daltonien : orange avec un rond ● pour bien placée, bleu avec un losange ◆ pour mal placée, une barre — pour absente.')}</li>
        <li>${i18n('Le mot du jour est le même pour toute la famille ce jour-là (avec la même base). Le partage donne seulement les petits carrés, jamais le mot.')}</li></ul>
        <p>${i18n('Tape au clavier ou touche les lettres à l’écran ; Entrée valide, ⌫ efface. Échap pause.')}</p>`;
    const SIX_SRC = [['vieux', '📜 Les vieux mots des actes', '✓ on apprend des mots d’autrefois · ✗ certains sont rares'],
        ['prenoms', '👶 Les prénoms de l’arbre', '✓ les prénoms de la famille · ✗ seulement ceux des personnes décédées'],
        ['villages', '🏘 Les villages de l’arbre', '✓ les lieux de la famille · ✗ des noms propres parfois durs'],
        ['tout', '🔀 Un peu de tout', '✓ varié · ✗ on ne sait pas à quoi s’attendre']];
    const SIX_KIND = [['jour', '📅 Le mot du jour', '✓ le même pour toute la famille aujourd’hui · ✗ un seul par jour'], ['libre', '🎲 Partie libre', '✓ autant de parties qu’on veut · ✗ chacun a son mot']];
    J().register({
        key: 'motsix', short: 'Mot en six essais', icon: '🟩', label: '🟩 Le mot en six essais', title: 'Le mot en six essais', eyebrow: 'LE MOT EN SIX ESSAIS',
        desc: 'Devine le mot caché en six essais : les lettres bien placées et mal placées s’allument. Un mot par jour, le même pour toute la famille, ou des parties libres.',
        rulesHint: 'Vert : bien placée ; jaune : ailleurs dans le mot. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le mot du matin', fieldsTitle: 'Le mot',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({kind: 'jour', src: 'vieux', len: 0, cb: false, free: false}),
        clean: c => ({...c, kind: c.kind === 'libre' ? 'libre' : 'jour', src: E().six.SOURCES.includes(c.src) ? c.src : 'vieux', len: [0, 5, 6, 7, 8].includes(Number(c.len)) ? Number(c.len) : 0, cb: !!c.cb, free: !!c.free}),
        ready: [{k: 'jour', name: 'Le mot du jour', hint: 'Un vieux mot des actes', cfg: {kind: 'jour', src: 'vieux'}}, {k: 'prenom', name: 'Un prénom de la famille', hint: 'Partie libre', cfg: {kind: 'libre', src: 'prenoms'}}],
        fieldsHtml: (c, h) => `${radios('kind|La partie', SIX_KIND, c.kind, h.esc)}<h4 class="jmm-h">${h.esc(i18n('Les mots'))}</h4>${radios('src|Les mots', SIX_SRC, c.src, h.esc)}
            ${adv(`<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Longueur (partie libre)'))}</span>${h.seg('len', [[0, h.esc(i18n('5 à 8 lettres'))], [5, '5'], [6, '6'], [7, '7'], [8, '8']], c.len)}</div>
              <div class="jf-checks">${tog('cb', c.cb, '🎨 Mode daltonien', '✓ des formes en plus des couleurs · ✗ un peu plus chargé', h)}${tog('free', c.free, '🔓 Accepter tous les essais', '✓ pour les noms rares · ✗ on peut tester des lettres au hasard', h)}</div>`, h)}`,
        onSeg: (k, v, c) => { if (k === 'len') c.len = Number(v); },
        onChange: (t, c) => { onPick(t, c); },
        async start(c) {
            const {list: pp} = c.src === 'vieux' ? {list: []} : await people(), day = E().dayKey();
            const {list, fallback} = E().six.pool(c.src, pp, c.kind === 'jour' ? 0 : c.len);
            const ans = E().six.pick(list, c.kind === 'jour' ? `${day}:${c.src}` : c.seed);
            if (!ans) return {error: i18n('Pas de mot de cette longueur : choisis une autre longueur.')};
            const AL = window.LCNDA_AIDE_LECTURE, def = ((d => AL?.sens?.(d) ?? d)((AL?.tresorWords?.() || []).find(x => E().key(x[0]) === ans.l)?.[1])) || '';
            return {ans: {w: ans.w, l: ans.l, def}, day: c.kind === 'jour' ? day : '', fallback, rows: [], typed: '', won: false, ms: 0, finished: false, status: i18n('{a} / {b} essais', {a: 0, b: 6})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), M = E().six, len = g.ans.l.length;
            let isWord = null, msg = '', shake = false;
            dict().then(T => { if (T) isWord = w => G().hasWord(T, w); });
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {game: 'motsix', title: 'Le mot en six essais', rulesHtml: SIX_RULES, canUndo: () => false, hints: () => null, onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey) return false; if (e.target.closest?.('button:not([data-jms-k]), a, summary') && (e.key === 'Enter' || e.key === ' ')) return false;
                    if (/^[a-zà-ÿœæ]$/i.test(e.key)) { e.preventDefault(); type(E().key(e.key)); return true; }
                    if (e.key === 'Backspace') { e.preventDefault(); erase(); return true; }
                    if (e.key === 'Enter') { e.preventDefault(); submit(); return true; } return false; }});
            const LBL = {ok: 'bien placée', mal: 'mal placée', non: 'absente'};
            function type(ch) { if (over() || sh.paused || !ch) return; if (g.typed.length < len) { g.typed += ch.slice(0, len - g.typed.length); msg = ''; api.save(); draw(); } }
            function erase() { if (over() || sh.paused) return; g.typed = g.typed.slice(0, -1); msg = ''; api.save(); draw(); }
            function submit() {
                if (over() || sh.paused) return;
                const v = M.valid(g.typed, len, {isWord, list: [{l: g.ans.l}], free: c.free});
                if (!v.ok) { msg = v.why === 'long' ? i18n('Il faut {n} lettres.', {n: len}) : i18n('« {w} » n’est pas dans le dictionnaire.', {w: v.l}); shake = true; draw(); shake = false; return; }
                const s = M.score(v.l, g.ans.l); g.rows.push({l: v.l, s}); g.typed = '';
                say(host, s.map((x, i) => `${v.l[i]} ${i18n(LBL[x])}`).join(', '));
                const won = v.l === g.ans.l;
                if (won || g.rows.length >= M.MAX) {
                    sh.settle(); g.finished = true; g.won = won;
                    g.status = won ? i18n('Trouvé en {n} essais', {n: g.rows.length}) : i18n('Le mot était {w}', {w: g.ans.l});
                    const r = recAdd('motsix', `${c.kind}-${c.src}`, won ? 'w' : 'l', won ? {v: g.rows.length, low: true, label: i18n('{n} essais', {n: g.rows.length})} : null, {g});
                    msg = r.newBest && r.rec?.w > 1 ? i18n('🏆 Nouveau record !') : '';
                    api.sidebar();
                } else g.status = i18n('{a} / {b} essais', {a: g.rows.length, b: M.MAX});
                api.save(); draw();
            }
            async function share() {
                const t = M.share(g.rows, {title: i18n('Le mot en six essais'), day: g.day ? new Date(g.day + 'T12:00').toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR') : '', won: g.won, cb: c.cb});
                api.toast((await copy(t)) ? i18n('Résultat copié (sans le mot) : colle-le où tu veux.') : t);
            }
            function draw() {
                api.sub([g.day ? i18n('📅 Le mot du jour') : i18n('🎲 Partie libre'), i18n((SIX_SRC.find(x => x[0] === c.src) || SIX_SRC[0])[1]), i18n('{n} lettres', {n: len})].join(' · '));
                const keys = M.keys(g.rows), shp = {ok: '●', mal: '◆', non: '—'};
                const cell = (ch, st, cur) => `<span class="jms-c ${st ? `is-${st}` : ''} ${cur ? 'is-cur' : ''}" role="gridcell" aria-label="${esc(ch ? `${ch}${st ? `, ${i18n(LBL[st])}` : ''}` : i18n('vide'))}"><b>${esc(ch || '')}</b>${c.cb && st ? `<i aria-hidden="true">${shp[st]}</i>` : ''}</span>`;
                const rows = Array.from({length: M.MAX}, (_, r) => { const done = g.rows[r], cur = !done && r === g.rows.length && !over();
                    return `<div class="jms-row ${cur && shake ? 'is-shake' : ''}" role="row">${Array.from({length: len}, (_, i) => cell(done ? done.l[i] : cur ? g.typed[i] : '', done ? done.s[i] : '', cur && i === g.typed.length)).join('')}</div>`; }).join('');
                const kb = over() ? '' : `<div class="jms-kb" role="group" aria-label="${esc(i18n('Le clavier'))}">${AZERTY.map((row, k) => `<div>${k === 2 ? `<button type="button" class="jms-wide" data-jms-k="ENTER">↵ ${esc(i18n('Entrée'))}</button>` : ''}${[...row].map(l => `<button type="button" data-jms-k="${l}" class="${keys[l] ? `is-${keys[l]}` : ''}" aria-label="${esc(keys[l] ? `${l}, ${i18n(LBL[keys[l]])}` : l)}">${l}${c.cb && keys[l] ? `<i aria-hidden="true">${shp[keys[l]]}</i>` : ''}</button>`).join('')}${k === 2 ? `<button type="button" class="jms-wide" data-jms-k="BACK" aria-label="${esc(i18n('Effacer'))}">⌫</button>` : ''}</div>`).join('')}</div>`;
                const status = over() ? `${g.won ? '🎉' : '🙁'} ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Essai {a} sur {b}', {a: g.rows.length + 1, b: M.MAX}));
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: `${g.rows.length}/${M.MAX}`}])}
                  <div class="goose-game-layout jmm jms ${c.cb ? 'is-cb' : ''}"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}">${g.fallback ? `<p class="muted jf-small">${esc(i18n('L’arbre ne donne pas assez de mots pour ce choix (seulement des personnes décédées) : le mot vient des vieux mots des actes.'))}</p>` : ''}
                      <div class="jms-grid" role="grid" aria-label="${esc(i18n('Les essais'))}" style="--n:${len}">${rows}</div>
                      ${msg && !over() ? `<p class="jms-msg" role="alert">${esc(msg)}</p>` : ''}${kb}
                      <p class="jmm-sr" aria-live="polite" data-jmm-live></p></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${over() ? `<div class="jms-ans"><b>${esc(g.ans.w)}</b>${g.ans.def ? `<p class="jf-small">${esc(g.ans.def)}</p>` : ''}</div>
                        <div class="jdf-acts"><button type="button" class="button small" data-jms-share>📋 ${esc(i18n('Copier le résultat (sans le mot)'))}</button></div>` : ''}
                      ${msg && over() ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${ro() ? `<p class="muted jf-small">${esc(i18n('Mode consultation : on joue, mais rien n’est gardé.'))}</p>` : Pl.records.html('motsix', `${c.kind}-${c.src}`, i18n('Le mot en six essais'))}
                      <p class="muted jf-small">${esc(i18n('Tape au clavier ; Entrée valide, ⌫ efface. Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-jms-k]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.jmsK; if (k === 'ENTER') submit(); else if (k === 'BACK') erase(); else type(k); }, sig));
                host.querySelector('[data-jms-share]')?.addEventListener('click', share, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ 🔠 Les lettres voisines ═════════ */
    const VOI_RULES = () => `<p>${i18n('Trouve le plus de mots possible en reliant des <b>lettres voisines</b> (aussi en diagonale), sans repasser deux fois par la même case, avant la fin du temps.')}</p>
        <ul><li>${i18n('Touche les lettres une à une (ou glisse le doigt), puis ✓ Valider ; ou tape le mot au clavier et Entrée.')}</li>
        <li>${i18n('Points : 3 ou 4 lettres = 1, 5 = 2, 6 = 3, 7 = 5, 8 et plus = 11. Les mots doivent être dans le dictionnaire (les noms de l’arbre comptent si l’option est choisie).')}</li>
        <li>${i18n('À plusieurs : chacun joue à son tour sur la même grille, les autres ne regardent pas ; puis on compare. Un mot trouvé par plusieurs ne rapporte rien (sauf si l’option est coupée).')}</li></ul>
        <p>${i18n('Échap pause (le temps s’arrête).')}</p>`;
    const VOI_N = [[4, '4 × 4 (16 lettres)', '✓ rapide, pour commencer · ✗ moins de grands mots'], [5, '5 × 5 (25 lettres)', '✓ beaucoup de mots, des longs · ✗ plus long à parcourir des yeux']];
    const VOI_SECS = [[60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']];
    J().register({
        key: 'voisines', short: 'Lettres voisines', icon: '🔠', label: '🔠 Les lettres voisines', title: 'Les lettres voisines', eyebrow: 'LES LETTRES VOISINES',
        desc: 'Une grille de lettres et trois minutes : trouve un maximum de mots en reliant des lettres qui se touchent. Seul ou à plusieurs, chacun note ses mots puis on compare.',
        rulesHint: 'Relie des lettres voisines pour faire des mots. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le défi des cousins', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 6, def: 1},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({n: 4, secs: 180, min: 3, fam: false, uniques: true}),
        clean: c => ({...(U()?.cleanPlayers ? U().cleanPlayers(c) : c), n: Number(c.n) === 5 ? 5 : 4, secs: VOI_SECS.some(x => x[0] === Number(c.secs)) ? Number(c.secs) : 180, min: Number(c.min) === 4 ? 4 : 3, fam: !!c.fam, uniques: c.uniques !== false}),
        ready: [{k: 'court', name: 'Partie rapide', hint: '4 × 4, 3 minutes', cfg: {n: 4, secs: 180}}, {k: 'grand', name: 'La grande grille', hint: '5 × 5, mots de 4 lettres et plus', cfg: {n: 5, secs: 180, min: 4}}],
        fieldsHtml: (c, h) => `${radios('n|La grille', VOI_N, c.n, h.esc)}
            ${adv(`<div class="jf-row"><span class="jf-lab">⏱ ${h.esc(i18n('Le temps'))}</span>${h.seg('secs', VOI_SECS.map(([v, t]) => [v, h.esc(i18n(t))]), c.secs)}</div>
              <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Mots de'))}</span>${h.seg('min', [[3, h.esc(i18n('3 lettres et plus'))], [4, h.esc(i18n('4 lettres et plus'))]], c.min)}</div>
              <div class="jf-checks">${tog('fam', c.fam, '👪 Les noms de l’arbre comptent', '✓ prénoms, noms et villages de la famille · ✗ jamais ceux d’une personne vivante ou confidentielle', h)}${tog('uniques', c.uniques, '🚫 Un mot trouvé par plusieurs ne compte pas', '✓ récompense les mots rares · ✗ plus dur pour les petits', h)}</div>`, h)}`,
        onSeg: (k, v, c) => { if (k === 'secs') c.secs = Number(v); if (k === 'min') c.min = Number(v); },
        onChange: (t, c) => { if (onPick(t, c)) return; U()?.onLevel?.(t, c); }, playerFields: p => P().levelSelect(p),
        async start(c) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const T = await dict();
            let extra = [];
            if (c.fam) { const {list} = await people(); const set = new Set(); list.forEach(p => { [String(p.first || '').split(/[\s-]/)[0], p.last, p.btown, p.dtown].forEach(w => { const l = E().key(w || ''); if (l.length >= c.min && l.length <= 16) set.add(l); }); }); extra = [...set]; }
            const m = E().voisines.make(c.n, c.seed, T, c.min), all = E().voisines.solve(m.grid, c.n, T, c.min, extra);
            const lists = c.players.map((p, i) => (p.ai ? E().voisines.ai(all, p.ai, L().rng(`${c.seed}:ia:${i}`)) : []));
            const first = c.players.findIndex(p => !p.ai);
            return {grid: m.grid, n: c.n, all, extra, lists, turn: first, phase: 'pass', left: c.secs * 1000, nodict: !T, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), V = E().voisines, n = g.n, extra = new Set(g.extra || []);
            let isWord = null, path = [], msg = '', timer = 0, last = 0, dragging = false;
            dict().then(T => { if (T) isWord = w => G().hasWord(T, w); });
            const over = () => !!g.finished, humans = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0), name = i => U()?.nameOf ? U().nameOf(c, i) : c.players[i].name;
            const sh = Pl.shell(host, g, api, {game: 'voisines', title: 'Les lettres voisines', rulesHtml: VOI_RULES, canUndo: () => false, hints: () => null,
                onPause: on => { if (on) stopTimer(); else if (g.phase === 'play') run(); api.save(); draw(); },
                keys: e => { if (sh.paused || over() || g.phase !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return false;
                    if (e.target.matches?.('[data-jvo-in]')) return false;
                    if (/^[a-z]$/i.test(e.key)) { const inp = host.querySelector('[data-jvo-in]'); if (inp) { inp.focus(); } return false; }
                    return false; }});
            const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
            function stopTimer() { clearInterval(timer); timer = 0; }
            function run() {
                stopTimer(); last = Date.now();
                timer = setInterval(() => {
                    if (!host.isConnected) return stopTimer();
                    if (sh.paused || g.phase !== 'play') return stopTimer();
                    const now = Date.now(); g.left -= now - last; last = now;
                    const el = host.querySelector('[data-jvo-left]'); if (el) { el.textContent = fmt(g.left); el.closest('.jvo-left')?.classList.toggle('is-low', g.left <= 15000); }
                    if (g.left <= 0) { stopTimer(); tone(660, 400); endTurn(); }
                }, 250);
            }
            function begin() { g.phase = 'play'; g.left = c.secs * 1000; path = []; msg = ''; api.save(); draw(); run(); host.querySelector('[data-jvo-in]')?.focus(); }
            function endTurn() {
                stopTimer(); path = [];
                const k = humans.indexOf(g.turn), nx = humans[k + 1];
                if (nx != null) { g.turn = nx; g.phase = 'pass'; g.left = c.secs * 1000; api.save(); draw(); return; }
                finish();
            }
            function finish() {
                sh.settle(); g.phase = 'done'; g.finished = true;
                const res = V.compare(g.lists, {uniques: c.uniques}), best = Math.max(...res.map(r => r.total)), w = res.map((r, i) => (r.total === best ? i : -1)).filter(i => i >= 0);
                g.res = res; g.status = c.players.length === 1 ? i18n('{n} points', {n: res[0].total}) : w.length > 1 ? i18n('Égalité') : i18n('{name} a gagné', {name: name(w[0])});
                const me = humans[0];
                if (c.players.length === 1) { const r = recAdd('voisines', `${n}-${c.secs}-${c.min}`, null, {v: res[0].total, label: i18n('{n} points', {n: res[0].total})}, {g}); msg = r.newBest && r.rec?.best ? i18n('🏆 Nouveau record !') : ''; }
                else if (me != null) recAdd('voisines', `${n}-${c.secs}-${c.min}-vs`, w.includes(me) ? (w.length > 1 ? 'd' : 'w') : 'l', null, {g});
                api.save(); api.sidebar(); draw();
            }
            function propose(word) {
                if (g.phase !== 'play' || sh.paused) return;
                const list = g.lists[g.turn], r = V.judge(word, g.grid, n, {min: c.min, isWord, extra, have: list});
                if (r.ok) { list.push(r.w); msg = i18n('✓ {w} : {n} point(s)', {w: r.w, n: r.pts}); tone(523, 140, 0.06); }
                else msg = {court: i18n('Trop court : {n} lettres au moins.', {n: c.min}), deja: i18n('« {w} » est déjà dans ta liste.', {w: r.w}), grille: i18n('« {w} » ne se fait pas avec des lettres voisines.', {w: r.w}), mot: i18n('« {w} » n’est pas dans le dictionnaire.', {w: r.w})}[r.why] || '';
                path = []; say(host, msg); api.save(); draw();
            }
            function touch(i) {
                if (g.phase !== 'play' || sh.paused) return;
                const at = path.indexOf(i);
                if (at >= 0) { path = path.slice(0, at + (at === path.length - 1 ? 0 : 1)); draw(); return; }
                if (path.length && !V.neigh(n, path[path.length - 1]).includes(i)) { path = [i]; draw(); return; }
                path.push(i); draw();
            }
            function draw() {
                const refocus = document.activeElement?.matches?.('[data-jvo-in]');
                api.sub([`${n} × ${n}`, fmt(c.secs * 1000), api.plural(c.players.length, 'joueur')].join(' · '));
                const pl = c.players.map((p, i) => ({name: name(i), color: p.color, ai: p.ai, on: !over() && g.turn === i, score: over() ? g.res?.[i]?.total : g.lists[i].length}));
                let body = '';
                if (g.phase === 'pass') body = `<div class="jmm-pass"><p class="jf-big">${esc(i18n('À {name} de jouer', {name: name(g.turn)}))}</p>${humans.length > 1 ? `<p class="muted">${esc(i18n('Les autres ne regardent pas l’écran.'))}</p>` : ''}<button type="button" class="button" data-jvo-go>▶ ${esc(i18n('Lancer le chrono ({t})', {t: fmt(c.secs * 1000)}))}</button></div>`;
                else if (g.phase === 'play') {
                    const word = V.wordOf(g.grid, path);
                    body = `<div class="jvo-top"><span class="jvo-left ${g.left <= 15000 ? 'is-low' : ''}" role="timer">⏳ <b data-jvo-left>${fmt(g.left)}</b></span><span class="jvo-word" aria-live="polite">${esc(word || '…')}</span></div>
                      <div class="jvo-grid" style="--n:${n}" role="grid" aria-label="${esc(i18n('La grille de lettres'))}">${g.grid.map((t, i) => `<button type="button" class="jvo-c ${path.includes(i) ? 'is-on' : ''} ${path[path.length - 1] === i ? 'is-last' : ''}" data-jvo="${i}" data-r="${Math.floor(i / n)}" data-c="${i % n}" tabindex="${i ? -1 : 0}" aria-pressed="${path.includes(i)}" aria-label="${esc(t)}">${esc(t === 'QU' ? 'Qu' : t)}</button>`).join('')}</div>
                      <div class="jdf-acts"><button type="button" class="button small" data-jvo-ok ${path.length ? '' : 'disabled'}>✓ ${esc(i18n('Valider'))}</button><button type="button" class="button small secondary" data-jvo-clear ${path.length ? '' : 'disabled'}>✗ ${esc(i18n('Effacer'))}</button></div>
                      <form class="jvo-type" data-jvo-form><label>${esc(i18n('Ou tape le mot'))} <input data-jvo-in autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20"></label><button type="submit" class="button small secondary">↵</button></form>
                      ${msg ? `<p class="jms-msg">${esc(msg)}</p>` : ''}
                      <ul class="jvo-list" aria-label="${esc(i18n('Mes mots'))}">${g.lists[g.turn].slice().reverse().map(w => `<li>${esc(w)} <small>${V.points(w)}</small></li>`).join('')}</ul>
                      <button type="button" class="button small secondary" data-jvo-end>⏹ ${esc(i18n('J’ai fini'))}</button>`;
                } else {
                    const res = g.res || V.compare(g.lists, {uniques: c.uniques}), found = new Set(g.lists.flat());
                    body = `<div class="jvo-res">${res.map((r, i) => `<section class="jvo-pl" style="--pc:${esc(c.players[i].color)}"><h4>${esc(name(i))} <b>${r.total}</b></h4><ul>${r.words.sort((a, b) => b.pts - a.pts || a.w.localeCompare(b.w)).map(x => `<li class="${x.pts ? '' : 'is-shared'}" ${x.pts ? '' : `title="${esc(i18n('Trouvé par plusieurs : 0 point'))}"`}>${esc(x.w)} <small>${x.pts}</small></li>`).join('') || `<li>${window.LCNDA_APP.empty(i18n('Aucun mot'))}</li>`}</ul></section>`).join('')}</div>
                      <details class="jvo-more"><summary>${esc(i18n('Les mots qu’on aurait pu trouver ({n})', {n: g.all.length}))}</summary><p>${g.all.slice(0, 120).map(w => `<span class="${found.has(w) ? 'is-found' : ''}">${esc(w)}</span>`).join(' ')}</p></details>
                      <div class="jvo-grid is-small" style="--n:${n}" aria-hidden="true">${g.grid.map(t => `<span class="jvo-c">${esc(t === 'QU' ? 'Qu' : t)}</span>`).join('')}</div>`;
                }
                const status = over() ? `🏆 ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(g.phase === 'play' ? i18n('{n} mots trouvés', {n: g.lists[g.turn].length}) : i18n('À {name} de jouer', {name: name(g.turn)}));
                host.innerHTML = `${sh.bar(pl)}<div class="goose-game-layout jmm jvo"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}">${g.nodict ? `<p class="muted jf-small">${esc(i18n('Le dictionnaire n’a pas pu être lu : tous les mots faits de lettres voisines sont acceptés.'))}</p>` : ''}${body}<p class="jmm-sr" aria-live="polite" data-jmm-live></p></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>${msg && over() ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${ro() ? `<p class="muted jf-small">${esc(i18n('Mode consultation : on joue, mais rien n’est gardé.'))}</p>` : Pl.records.html('voisines', c.players.length === 1 ? `${n}-${c.secs}-${c.min}` : `${n}-${c.secs}-${c.min}-vs`, i18n('Les lettres voisines'))}
                      <p class="muted jf-small">${esc(i18n('Touche des lettres voisines puis ✓, ou tape le mot. Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, grid = host.querySelector('.jvo-grid:not(.is-small)');
                host.querySelector('[data-jvo-go]')?.addEventListener('click', begin, sig);
                host.querySelector('[data-jvo-ok]')?.addEventListener('click', () => propose(V.wordOf(g.grid, path)), sig);
                host.querySelector('[data-jvo-clear]')?.addEventListener('click', () => { path = []; draw(); }, sig);
                host.querySelector('[data-jvo-end]')?.addEventListener('click', endTurn, sig);
                host.querySelector('[data-jvo-form]')?.addEventListener('submit', e => { e.preventDefault(); const v = e.target.querySelector('input').value; if (v.trim()) propose(v); host.querySelector('[data-jvo-in]')?.focus(); }, sig);
                if (grid) {
                    Pl.gridNav(grid, api.signal);
                    grid.addEventListener('click', e => { if (dragMoved) { dragMoved = false; return; } const b = e.target.closest('[data-jvo]'); if (b) touch(Number(b.dataset.jvo)); }, sig);
                    // glisser le doigt d'une lettre à l'autre
                    grid.addEventListener('pointerdown', e => { const b = e.target.closest('[data-jvo]'); if (!b || e.button) return; dragging = true; dragMoved = false; dragStart = Number(b.dataset.jvo); }, sig);
                    grid.addEventListener('pointermove', e => { if (!dragging) return; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-jvo]'); if (!b || !grid.contains(b)) return; const i = Number(b.dataset.jvo);
                        if (!dragMoved && i !== dragStart) { dragMoved = true; path = [dragStart]; }
                        if (dragMoved && !path.includes(i) && V.neigh(n, path[path.length - 1]).includes(i)) { path.push(i); grid.querySelectorAll('[data-jvo]').forEach(x => x.classList.toggle('is-on', path.includes(Number(x.dataset.jvo)))); const wd = host.querySelector('.jvo-word'); if (wd) wd.textContent = V.wordOf(g.grid, path); } }, sig);
                }
                if (refocus) host.querySelector('[data-jvo-in]')?.focus();
            }
            let dragMoved = false, dragStart = -1;
            window.addEventListener('pointerup', () => { if (dragging && dragMoved && path.length >= 2) { dragging = false; propose(V.wordOf(g.grid, path)); return; } dragging = false; }, {signal: api.signal});
            api.onCleanup(() => { stopTimer(); sh.settle(); sh.stop(); api.save(); });
            draw(); if (g.phase === 'play' && !sh.paused) run();
        },
    });

    /* ═════════ ✍️ Lis le vrai mot de l'acte ═════════ */
    const ACT_RULES = () => `<p>${i18n('Un mot découpé dans la vraie image d’un acte que tu as transcrit : <b>lis-le</b>. La transcription donne la réponse.')}</p>
        <ul><li>${i18n('« 4 réponses » : touche le bon mot. « Je tape le mot » : écris ce que tu lis (les accents et les majuscules ne comptent pas ; à une lettre près, 1 point au lieu de 2).')}</li>
        <li>${i18n('La place des mots vient de l’Atelier de transcription : les boîtes de mots données par la lecture, sinon la ligne de l’image découpée au mieux.')}</li>
        <li>${i18n('Jamais un acte récent, ni un acte qui touche une personne vivante ou une fiche confidentielle.')}</li></ul>
        <p>${i18n('À plusieurs : chacun son tour. Échap pause.')}</p>`;
    const ACT_MODE = [['choix', '🔘 4 réponses', '✓ facile pour commencer · ✗ on peut deviner au hasard'], ['tape', '⌨️ Je tape le mot', '✓ on apprend vraiment à lire · ✗ plus dur']];
    const IMGS = new Map();
    const loadImg = src => { if (!IMGS.has(src)) IMGS.set(src, new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; })); return IMGS.get(src); };
    async function paintCrop(cv, w, wide) {
        const img = await loadImg(`media/${encodeURIComponent(w.filename)}`); if (!img || !cv.isConnected) return false;
        const box = wide ? {x: w.line.x, y: w.line.y, w: w.line.w, h: w.line.h} : w, r = E().actes.crop(box, img.naturalWidth, img.naturalHeight, wide ? 0.1 : 0.3);
        if (!(r.w > 0 && r.h > 0)) return false;
        const H = wide ? 70 : 110, Wd = Math.round(Math.min(wide ? 900 : 520, Math.max(60, r.w / r.h * H)));
        cv.width = Wd; cv.height = Math.round(Wd / (r.w / r.h)); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, cv.width, cv.height);
        if (wide) { const s = cv.width / r.w; x.strokeStyle = '#2a7de1'; x.lineWidth = 2; x.strokeRect((w.x - r.x) * s, (w.y - r.y) * s, w.w * s, w.h * s); }
        return true;
    }
    J().register({
        key: 'vraimot', short: 'Vrai mot de l’acte', icon: '✍️', label: '✍️ Lis le vrai mot de l’acte', title: 'Lis le vrai mot de l’acte', eyebrow: 'LIS LE VRAI MOT DE L’ACTE',
        desc: 'Des mots découpés dans les vraies images des actes que tu as transcrits : devine ce qui est écrit, la transcription donne la réponse. Pour apprendre à lire les vieilles écritures.',
        rulesHint: 'Lis le mot de l’image. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les plumes du curé', fieldsTitle: 'La partie',
        scope: false, players: {min: 1, max: 4, def: 1},
        defaults: () => ({mode: 'choix', rounds: 10, line: true}),
        clean: c => ({...c, mode: c.mode === 'tape' ? 'tape' : 'choix', rounds: [5, 10, 20].includes(Number(c.rounds)) ? Number(c.rounds) : 10, line: c.line !== false}),
        fieldsHtml: (c, h) => `${radios('mode|La réponse', ACT_MODE, c.mode, h.esc)}<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Nombre de mots'))}</span>${h.seg('rounds', [[5, '5'], [10, '10'], [20, '20']], c.rounds)}</div>
            ${adv(`<div class="jf-checks">${tog('line', c.line, '🖼 Montrer toute la ligne après la réponse', '✓ on voit le mot dans sa phrase · ✗ un peu plus long', h)}</div>`, h)}
            <p class="muted jf-small">${h.esc(i18n('Les mots viennent des actes transcrits dans l’Atelier de transcription dont le texte est relié aux lignes de l’image.'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'rounds') c.rounds = Number(v); },
        onChange: (t, c) => { onPick(t, c); },
        async start(c) {
            let r = null; try { r = await window.LCNDA_APP.api('jeu_mots_actes'); } catch (_) {}
            const st = r?.stats || {acts: 0, with_text: 0, with_zones: 0, with_words: 0, hidden: 0};
            // en plus du serveur : les fiches que le jeu ne montre jamais (vivants, confidentielles, « respect »)
            const {data} = await people(), bad = new Set((data?.persons || []).filter(p => p.living || p.priv || p.mem).map(p => p.id));
            const acts = (r?.acts || []).filter(a => !(a.people || []).some(id => bad.has(id)));
            const boxes = window.LCNDA_EXT?.txCtx?.wordBoxes, words = E().actes.words(acts, boxes);
            if (words.length < 4) return {error: i18n('Pas encore assez de mots à lire ({n}). Pour en avoir : dans l’Atelier de transcription, transcris un acte, puis relie le texte aux lignes de l’image (« ✨ Lire l’acte », la lecture approfondie, ou un fichier ALTO ou PAGE XML) ; les boîtes de mots donnent la place exacte de chaque mot. Actes trouvés : {a} ; avec un texte : {b} ; reliés à l’image : {z} ; mis de côté (récents, ou qui touchent une personne vivante ou confidentielle) : {h}.', {n: words.length, a: st.acts, b: st.with_text, z: st.with_zones, h: st.hidden})};
            const R = L().rng(`${c.seed}:actes`), pick = E().actes.pick(words, c.rounds, R);
            const items = pick.map(w => ({t: w.t, filename: w.filename, x: w.x, y: w.y, w: w.w, h: w.h, exact: w.exact, line: w.line, ctx: w.ctx, title: w.title, choices: c.mode === 'choix' ? E().actes.choices(w, words, R) : null}));
            return {items, k: 0, turn: 0, scores: c.players.map(() => 0), ans: null, ms: 0, finished: false, status: i18n('Mot {a} sur {b}', {a: 1, b: items.length})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), A = E().actes, solo = c.players.length === 1;
            const over = () => !!g.finished, name = i => (U()?.nameOf ? U().nameOf(c, i) : c.players[i].name);
            let msg = '';
            const sh = Pl.shell(host, g, api, {game: 'vraimot', title: 'Lis le vrai mot de l’acte', rulesHtml: ACT_RULES, canUndo: () => false, hints: () => null, onPause: () => { api.save(); draw(); }});
            function answer(v) {
                if (over() || sh.paused || g.ans) return; const it = g.items[g.k];
                const r = c.mode === 'choix' ? {ok: A.fold(v) === A.fold(it.t), pts: A.fold(v) === A.fold(it.t) ? 1 : 0} : A.check(v, it.t);
                g.scores[g.turn] += r.pts; g.ans = {v, ok: r.ok, pts: r.pts, near: !!r.near};
                say(host, r.ok ? i18n('Bravo : c’était « {w} ».', {w: it.t}) : i18n('Non : c’était « {w} ».', {w: it.t})); api.save(); api.sidebar(); draw();
            }
            function next() {
                if (over()) return; g.ans = null; g.k++;
                if (g.k >= g.items.length) {
                    sh.settle(); g.finished = true; const best = Math.max(...g.scores), w = g.scores.map((s, i) => (s === best ? i : -1)).filter(i => i >= 0);
                    g.status = solo ? i18n('{n} points', {n: g.scores[0]}) : w.length > 1 ? i18n('Égalité') : i18n('{name} a gagné', {name: name(w[0])});
                    if (solo) { const r = recAdd('vraimot', `${c.mode}-${g.items.length}`, null, {v: g.scores[0], label: i18n('{n} points', {n: g.scores[0]})}, {g}); msg = r.newBest && r.rec?.best ? i18n('🏆 Nouveau record !') : ''; }
                    api.sidebar();
                } else { if (!solo) g.turn = (g.turn + 1) % c.players.length; g.status = i18n('Mot {a} sur {b}', {a: g.k + 1, b: g.items.length}); }
                api.save(); draw(); host.querySelector('[data-jva-in], [data-jva-c]')?.focus();
            }
            function draw() {
                api.sub([i18n((ACT_MODE.find(x => x[0] === c.mode) || ACT_MODE[0])[1]), api.plural(g.items.length, 'mot')].join(' · '));
                const pl = c.players.map((p, i) => ({name: name(i), color: p.color, on: !over() && g.turn === i, score: g.scores[i]}));
                const it = g.items[Math.min(g.k, g.items.length - 1)];
                let body;
                if (over()) body = `<ol class="jva-done">${g.items.map(x => `<li><b>${esc(x.t)}</b> <small>${esc(x.title || '')}</small></li>`).join('')}</ol>`;
                else {
                    const a = g.ans, ctxHtml = a ? (() => { const i = it.ctx.indexOf(it.t); return i < 0 ? esc(it.ctx) : `${esc(it.ctx.slice(0, i))}<mark>${esc(it.t)}</mark>${esc(it.ctx.slice(i + it.t.length))}`; })() : '';
                    body = `<div class="jva-q"><p class="jva-ask">${esc(solo ? i18n('Que lis-tu ?') : i18n('{name}, que lis-tu ?', {name: name(g.turn)}))}</p>
                      <div class="jva-img"><canvas data-jva-cv role="img" aria-label="${esc(i18n('Un mot écrit à la main, découpé dans l’image de l’acte'))}"></canvas></div>
                      ${!it.exact ? `<p class="muted jf-small">${esc(i18n('Place estimée dans la ligne : le mot peut être un peu décalé.'))}</p>` : ''}
                      ${a ? `<div class="jva-ans ${a.ok ? 'is-ok' : 'is-ko'}" role="status"><p><b>${a.ok ? (a.near ? '≈' : '✓') : '✗'} ${esc(it.t)}</b>${a.ok ? '' : ` <small>${esc(i18n('(tu as dit : {v})', {v: a.v}))}</small>`} · ${esc(i18n('{n} point(s)', {n: a.pts}))}</p>
                          ${c.line ? `<canvas data-jva-line class="jva-line" role="img" aria-label="${esc(i18n('Toute la ligne de l’acte'))}"></canvas>` : ''}<p class="jva-ctx">${ctxHtml}</p><p class="muted jf-small">${esc(it.title || '')}</p>
                          <button type="button" class="button" data-jva-next>${g.k + 1 >= g.items.length ? `🏁 ${esc(i18n('Voir le résultat'))}` : `▶ ${esc(i18n('Mot suivant'))}`}</button></div>`
                        : c.mode === 'choix' ? `<div class="jf3-opts">${it.choices.map(v => `<button type="button" class="button secondary jf3-opt" data-jva-c="${esc(v)}">${esc(v)}</button>`).join('')}</div>`
                        : `<form class="jvo-type" data-jva-form><label>${esc(i18n('Ce que je lis'))} <input data-jva-in autocomplete="off" spellcheck="false" maxlength="40"></label><button type="submit" class="button small">✓ ${esc(i18n('Valider'))}</button></form>`}</div>`;
                }
                const status = over() ? `🏆 ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(g.status);
                host.innerHTML = `${sh.bar(pl)}<div class="goose-game-layout jmm jva"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="${sh.paused ? 'jp-hide' : ''}">${body}<p class="jmm-sr" aria-live="polite" data-jmm-live></p></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${ro() ? `<p class="muted jf-small">${esc(i18n('Mode consultation : on joue, mais rien n’est gardé.'))}</p>` : solo ? Pl.records.html('vraimot', `${c.mode}-${g.items.length}`, i18n('Lis le vrai mot de l’acte')) : ''}
                      <p class="muted jf-small">${esc(i18n('Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                if (!over()) { const cv = host.querySelector('[data-jva-cv]'); if (cv) paintCrop(cv, it, false); const lc = host.querySelector('[data-jva-line]'); if (lc) paintCrop(lc, it, true); }
                host.querySelectorAll('[data-jva-c]').forEach(b => b.addEventListener('click', () => answer(b.dataset.jvaC), sig));
                host.querySelector('[data-jva-form]')?.addEventListener('submit', e => { e.preventDefault(); const v = e.target.querySelector('input').value.trim(); if (v) answer(v); }, sig);
                host.querySelector('[data-jva-next]')?.addEventListener('click', next, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ 📰 Mots fléchés à l'écran ═════════ */
    const FL_RULES = () => `<p>${i18n('La grille des mots fléchés : chaque définition est dans la case grise qui précède son mot ; la flèche dit le sens (→ ou ↓).')}</p>
        <ul><li>${i18n('Touche une définition ou une case, puis tape les lettres (clavier ou touches à l’écran). Un deuxième toucher sur une case change le sens.')}</li>
        <li>${i18n('Les mots s’écrivent en capitales, sans accents. Les définitions viennent des fiches (jamais d’une personne vivante ni d’une fiche confidentielle), comme la grille à imprimer des Trésors.')}</li>
        <li>${i18n('✓ Vérifier montre les lettres fausses ; 💡 donne une lettre ; ↶ (⌘Z) défait la dernière lettre.')}</li></ul>`;
    const FL_SIZE = [[6, 'Petite grille', '✓ vite faite · ✗ peu de mots'], [9, 'Grille moyenne', '✓ un bon moment · ✗ —'], [14, 'Grande grille', '✓ pour les mordus · ✗ il faut un arbre bien rempli']];
    J().register({
        key: 'fleches', short: 'Mots fléchés', icon: '📰', label: '📰 Mots fléchés de la famille', title: 'Mots fléchés de la famille', eyebrow: 'MOTS FLÉCHÉS',
        desc: 'La grille des mots fléchés des Trésors, à jouer à l’écran : métiers, villages natals, prénoms des parents et noms des époux, tirés des fiches.',
        rulesHint: 'Touche une définition, puis tape les lettres. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La grille du dimanche', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 9, hints: 5}),
        clean: c => ({...c, size: FL_SIZE.some(x => x[0] === Number(c.size)) ? Number(c.size) : 9, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 5}),
        fieldsHtml: (c, h) => `${radios('size|La taille', FL_SIZE, c.size, h.esc)}${adv(U()?.hintsHtml ? U().hintsHtml(c, h) : '', h)}
            <p class="muted jf-small">${h.esc(i18n('La même grille s’imprime dans ✨ Trésors → « ➡️ Les mots fléchés de la famille ».'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'hints') c.hints = Number(v); },
        onChange: (t, c) => { onPick(t, c); },
        async start(c) {
            const {data, list} = await people();
            let entries = E().fleches.clues(list, data?.families), note = '';
            if (entries.length < 6) { note = i18n('L’arbre ne donne pas assez de mots : la grille est complétée avec des mots de tous les jours.'); entries = [...entries, ...window.LCNDA_DEFIS.grille.GENERIC.map(([w, k]) => ({w, k, gen: 1}))]; }
            const m = E().fleches.make(entries, c.size, c.seed);
            if (!m) return {error: i18n('Pas assez de mots pour faire une grille.')};
            const p0 = m.placed[0];
            return {m, typed: {}, bad: [], rev: [], hist: [], sel: p0 ? {r: p0.r, c: p0.c, dir: p0.dir} : null, hintsLeft: c.hints, note, gaveUp: false, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), F = E().fleches, m = g.m;
            let msg = '';
            const over = () => !!g.finished;
            const clueTxt = p => (p.gen ? i18n(p.k) : i18n(p.k, p.v));
            const sh = Pl.shell(host, g, api, {game: 'fleches', title: 'Mots fléchés de la famille', rulesHtml: FL_RULES,
                canUndo: () => (g.hist || []).length > 0 && !over(), onUndo: undo, onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || e.ctrlKey || e.metaKey || e.altKey || over()) return false;
                    if (/^[a-zà-ÿ]$/i.test(e.key)) { e.preventDefault(); type(E().key(e.key)); return true; }
                    if (e.key === 'Backspace') { e.preventDefault(); erase(); return true; }
                    const d = {ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0]}[e.key];
                    if (d && g.sel) { e.preventDefault(); let r = g.sel.r + d[0], cc = g.sel.c + d[1]; while (r >= 0 && cc >= 0 && r < m.rows && cc < m.cols && !m.cells[`${r},${cc}`]) { r += d[0]; cc += d[1]; } if (m.cells[`${r},${cc}`]) { g.sel = {r, c: cc, dir: d[0] ? 'v' : 'h'}; fixDir(); draw(); } return true; }
                    if (e.key === ' ' && g.sel && !e.target.closest?.('button')) { e.preventDefault(); toggleDir(); return true; }
                    return false;
                }});
            const wordsAt = (r, cc) => m.placed.filter(p => F.wordCells(p).includes(`${r},${cc}`));
            const curWord = () => { if (!g.sel) return null; const l = wordsAt(g.sel.r, g.sel.c); return l.find(p => p.dir === g.sel.dir) || l[0] || null; };
            function fixDir() { const w = curWord(); if (w) g.sel.dir = w.dir; }
            function toggleDir() { const l = wordsAt(g.sel.r, g.sel.c); if (l.length > 1) { g.sel.dir = g.sel.dir === 'h' ? 'v' : 'h'; draw(); } }
            function selCell(r, cc) { if (over() || sh.paused) return; if (g.sel && g.sel.r === r && g.sel.c === cc) { toggleDir(); return; } g.sel = {r, c: cc, dir: g.sel?.dir || 'h'}; fixDir(); api.save(); draw(); }
            function selWord(i) { const p = m.placed[i]; if (!p || over()) return; const k = F.wordCells(p).find(x => g.typed[x] !== m.cells[x]) || F.wordCells(p)[0], [r, cc] = k.split(',').map(Number); g.sel = {r, c: cc, dir: p.dir}; api.save(); draw(); }
            function advance(back = false) { const w = curWord(); if (!w) return; const cells = F.wordCells(w), i = cells.indexOf(`${g.sel.r},${g.sel.c}`), j = back ? i - 1 : i + 1; if (j >= 0 && j < cells.length) { const [r, cc] = cells[j].split(',').map(Number); g.sel = {r, c: cc, dir: w.dir}; } }
            function setLetter(k, ch) { const prev = g.typed[k] || ''; if (prev === ch) return; g.hist = [...(g.hist || []), [k, prev]].slice(-300); if (ch) g.typed[k] = ch; else delete g.typed[k]; g.bad = (g.bad || []).filter(x => x !== k); }
            function type(ch) { if (!g.sel || over() || sh.paused || !ch) return; const k = `${g.sel.r},${g.sel.c}`; if (!(g.rev || []).includes(k)) setLetter(k, ch[0]); advance(); check(); api.save(); draw(); }
            function erase() { if (!g.sel || over()) return; const k = `${g.sel.r},${g.sel.c}`; if (!g.typed[k] || (g.rev || []).includes(k)) advance(true); const k2 = `${g.sel.r},${g.sel.c}`; if (!(g.rev || []).includes(k2)) setLetter(k2, ''); api.save(); draw(); }
            function undo() { const last = (g.hist || []).pop(); if (!last) return; const [k, prev] = last; if (prev) g.typed[k] = prev; else delete g.typed[k]; g.rev = (g.rev || []).filter(x => x !== k); msg = ''; api.save(); draw(); }
            function verify() { g.bad = F.wrong(m, g.typed); msg = g.bad.length ? i18n('{n} lettres à revoir (en rouge).', {n: g.bad.length}) : i18n('Pas d’erreur pour l’instant.'); api.save(); draw(); }
            function giveHint() { if (over() || !(g.hintsLeft > 0)) return; let k = g.sel ? `${g.sel.r},${g.sel.c}` : ''; if (!k || g.typed[k] === m.cells[k]) k = Object.keys(m.cells).find(x => g.typed[x] !== m.cells[x]) || ''; if (!k) return; setLetter(k, m.cells[k]); g.rev = [...(g.rev || []), k]; g.hintsLeft--; check(); api.save(); draw(); }
            function check() { if (!F.done(m, g.typed)) return; sh.settle(); g.finished = true; const ms = sh.elapsed(); g.status = i18n('Grille remplie en {time}', {time: sh.fmt(ms)}); const r = recAdd('fleches', String(c.size), 'w', {v: Math.round(ms / 1000), label: sh.fmt(ms), low: true}, {g}); msg = r.newBest && r.rec?.w > 1 ? i18n('🏆 Nouveau record : {time} !', {time: sh.fmt(ms)}) : ''; api.sidebar(); }
            function giveUp() { sh.settle(); Object.entries(m.cells).forEach(([k, ch]) => { g.typed[k] = ch; }); g.gaveUp = true; g.finished = true; g.status = i18n('Solution montrée'); g.bad = []; api.save(); api.sidebar(); draw(); }
            function draw() {
                const refocus = !!document.activeElement?.closest?.('.jfl-grid'), cw = curWord(), on = new Set(cw ? F.wordCells(cw) : []), bad = new Set(g.bad || []), rev = new Set(g.rev || []);
                api.sub(api.plural(m.placed.length, 'mot'));
                const filled = Object.keys(m.cells).filter(k => g.typed[k]).length, total = Object.keys(m.cells).length, cells = [];
                for (let r = 0; r < m.rows; r++) for (let cc = 0; cc < m.cols; cc++) {
                    const k = `${r},${cc}`, cl = m.clues[k];
                    if (cl) { cells.push(`<div class="jfl-clue" role="gridcell">${cl.map(i => { const p = m.placed[i]; return `<button type="button" class="${cw === p ? 'is-on' : ''}" data-jfl-w="${i}" title="${esc(clueTxt(p))}" aria-label="${esc(`${clueTxt(p)} (${p.w.length}) ${p.dir === 'h' ? '→' : '↓'}`)}"><span>${esc(clueTxt(p))}</span><i aria-hidden="true">${p.dir === 'h' ? '▶' : '▼'}</i></button>`; }).join('')}</div>`); continue; }
                    if (!m.cells[k]) { cells.push('<i class="jfl-x" aria-hidden="true"></i>'); continue; }
                    const isSel = g.sel && g.sel.r === r && g.sel.c === cc;
                    cells.push(`<button type="button" class="jfl-c ${on.has(k) ? 'is-word' : ''} ${isSel ? 'is-sel' : ''} ${bad.has(k) ? 'is-bad' : ''} ${rev.has(k) ? 'is-rev' : ''}" data-r="${r}" data-c="${cc}" tabindex="${isSel ? 0 : -1}" aria-label="${esc(i18n('Case {r}, {c}', {r: r + 1, c: cc + 1}))}${g.typed[k] ? ` : ${esc(g.typed[k])}` : ''}"><b>${esc(g.typed[k] || '')}</b></button>`);
                }
                const status = over() ? `${g.gaveUp ? '👁' : '🎉'} ${esc(g.gaveUp ? i18n('Voici la solution.') : i18n('La grille est remplie !'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('{n} cases remplies sur {total}', {n: filled, total}));
                const extra = m.extra.map(i => m.placed[i]);
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: `${filled}/${total}`}])}
                  <div class="goose-game-layout jmm jfl"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}">${g.note ? `<p class="muted jf-small">${esc(g.note)}</p>` : ''}
                      ${cw && !over() ? `<p class="jgr-now"><b>${cw.dir === 'h' ? '→' : '↓'}</b> ${esc(clueTxt(cw))} <small>(${cw.w.length})</small></p>` : ''}
                      <div class="jfl-scroll"><div class="jfl-grid" style="--cols:${m.cols}" role="grid" aria-label="${esc(i18n('La grille'))}">${cells.join('')}</div></div>
                      ${extra.length ? `<div class="jfl-extra"><b>${esc(i18n('Les autres définitions'))}</b><ol>${extra.map(p => `<li><button type="button" class="jgr-clue ${cw === p ? 'is-on' : ''}" data-jfl-w="${m.placed.indexOf(p)}">${esc(clueTxt(p))} <small>(${p.w.length}) ${p.dir === 'h' ? '→' : '↓'}</small></button></li>`).join('')}</ol></div>` : ''}
                      ${over() ? '' : `<div class="jmo-keys jgr-keys" role="group" aria-label="${esc(i18n('Les lettres'))}">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => `<button type="button" data-jfl-k="${l}">${l}</button>`).join('')}<button type="button" data-jfl-k="" aria-label="${esc(i18n('Effacer'))}">⌫</button></div>`}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      <div class="jdf-acts">${over() ? '' : `<button type="button" class="button small secondary" data-jfl-check>✓ ${esc(i18n('Vérifier'))}</button>${c.hints ? `<button type="button" class="button small secondary" data-jfl-hint ${g.hintsLeft > 0 ? '' : 'disabled'}>💡 ${esc(i18n('Une lettre'))} <b>${g.hintsLeft}</b></button>` : ''}<button type="button" class="button small secondary" data-jfl-give>👁 ${esc(i18n('Voir la solution'))}</button>`}</div>
                      ${ro() ? `<p class="muted jf-small">${esc(i18n('Mode consultation : on joue, mais rien n’est gardé.'))}</p>` : Pl.records.html('fleches', String(c.size), i18n((FL_SIZE.find(x => x[0] === c.size) || FL_SIZE[1])[1]))}
                      <p class="muted jf-small">${esc(i18n('Tape les lettres au clavier ; flèches pour bouger, Espace change le sens. ⌘Z défait, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                if (refocus) host.querySelector('.jfl-c.is-sel')?.focus();
                const sig = {signal: api.signal};
                host.querySelector('.jfl-grid').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) selCell(Number(b.dataset.r), Number(b.dataset.c)); }, sig);
                host.querySelectorAll('[data-jfl-w]').forEach(b => b.addEventListener('click', () => selWord(Number(b.dataset.jflW)), sig));
                host.querySelectorAll('[data-jfl-k]').forEach(b => b.addEventListener('click', () => (b.dataset.jflK ? type(b.dataset.jflK) : erase()), sig));
                host.querySelector('[data-jfl-check]')?.addEventListener('click', verify, sig);
                host.querySelector('[data-jfl-hint]')?.addEventListener('click', giveHint, sig);
                host.querySelector('[data-jfl-give]')?.addEventListener('click', giveUp, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
