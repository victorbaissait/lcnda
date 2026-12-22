/* LCNDA — 🂡 Jeux de cartes à plusieurs, sixième série : la table de ♣ la Belote coinchée, ♠ du Tarot à 3 et à 5, ♦ de la Canasta
 * et des 🗺 jeux des régions (🟡 Aluette, 🃏 Truc, 💰 Bourre, 🇨🇭 Jass, 🇮🇹 Scopa).
 * Les règles sont dans app-jeu-cartes-regles6.js, 6b.js et 6c.js (sans écran, testées dans Node) ; ces jeux sont dans la même liste que
 * les autres (app-jeu-cartes.js : même préparation, mêmes dos de cartes, mêmes joueurs ordinateur, portraits des figures, parties gardées) :
 * app-jeu-cartes.js leur passe la main (def.ui.table). Une seule table pour les neuf : chaque moteur dit ce qu'il y a au milieu (E.view),
 * le nom de ses coups (E.label), les cartes à choisir (E.sel), les scores (E.scoreRows) — la table ne fait que dessiner et jouer.
 * Les cartes espagnoles (Aluette) et italiennes (Scopa) sont dessinées ici (deniers, coupes, épées, bâtons : des formes simples, à nous) ;
 * Rois, Cavaliers et Valets peuvent porter les portraits des ancêtres (jamais un vivant ni une fiche confidentielle).
 * 🗺 Dans « Nouvelle partie » : les jeux de la région des ancêtres sont proposés en premier (LCNDA_CARTES.regionsFor, d'après les lieux).
 */
(() => {
    'use strict';
    const C = () => window.LCNDA_CARTES, J = () => window.LCNDA_JEUX_FAMILLE, Pl = () => window.LCNDA_JEUX_PLATEAU;
    if (!C() || !J() || !C().get('coinche')) return;
    const KEYS = ['coinche', 'tarot35', 'canasta', 'aluette', 'truc', 'bourre', 'jass', 'scopa'].filter(k => C().get(k));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const escH = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const SUIT = ['♥', '♦', '♠', '♣'], RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'], TRANK = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'C', 'D', 'R'];
    const DELAY = {lent: 1000, normal: 560, rapide: 180};
    const sn = s => i18n(C().SUIT_NAME[s], {ctx: 'carte'});
    // les noms, présentations et règles traduits une fois (le moteur reste en français dans Node)
    (() => { const I = window.LCNDA_I18N; if (!I || !I.lang || I.lang === 'fr') return;
        KEYS.forEach(k => { const g = C().get(k); if (g.t6) return; g.t6 = true; g.name = i18n(g.name); g.desc = i18n(g.desc); g.rules = g.rules.map(x => i18n(x)); }); })();

    /* ═════ Les dessins des couleurs espagnoles et italiennes (deniers, coupes, épées, bâtons) : des formes simples, faites ici ═════ */
    const LATIN = [
        '<circle cx="8" cy="8" r="6.6" fill="currentColor"/><circle cx="8" cy="8" r="3.2" fill="none" stroke="#fff" stroke-width="1.4"/>',
        '<path d="M3 1.8h10c0 4.2-2.1 6.6-4 7.1v3h3v2.3H4v-2.3h3v-3C5.1 8.4 3 6 3 1.8z" fill="currentColor"/>',
        '<path d="M8 .8l1.6 2.2v7.6h2.2v1.6H9.3V15H6.7v-2.8H4.2v-1.6h2.2V3z" fill="currentColor"/>',
        '<path d="M5.6 1.4c1.6-.9 3.4-.2 3.9 1.3l2.3 10.9c.2.9-.6 1.5-1.5 1.1L8.5 14 4.9 3.6c-.3-.9 0-1.7.7-2.2z" fill="currentColor"/><circle cx="7.6" cy="6" r=".9" fill="#fff"/><circle cx="8.8" cy="9.8" r=".9" fill="#fff"/>'];
    const latinSvg = (s, size) => `<svg class="cx6-ls" viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true" focusable="false">${LATIN[s]}</svg>`;

    /* ═════ Les réglages propres à chaque jeu (les simples d'abord, puis « ⚙️ Réglages avancés ▸ ») ═════ */
    const pick = (v, list, d) => (list.includes(Number(v)) ? Number(v) : d);
    /** des boutons radio empilés, chacun avec « ✓ avantage · ✗ inconvénient » */
    const radios = (h, name, legend, list, val) => `<fieldset class="cx6-radios"><legend>${h.esc(i18n(legend))}</legend>${list.map(([v, label, pro, con]) => `<label class="cx6-radio"><input type="radio" name="${name}" value="${v}" data-cx6-opt="${name}" ${Number(v) === Number(val) ? 'checked' : ''}><span><b>${h.esc(i18n(label))}</b><small><span class="cx6-pro">✓ ${h.esc(i18n(pro))}</span> · <span class="cx6-con">✗ ${h.esc(i18n(con))}</span></small></span></label>`).join('')}</fieldset>`;
    const adv = (h, inner) => `<details class="cx6-adv"><summary>${h.esc(i18n('⚙️ Réglages avancés'))} ▸</summary>${inner}</details>`;
    const teamNote = k => () => i18n('{game} : 4 joueurs, toi et Nord contre Ouest et Est. Une seule personne à la table : les autres sont l’ordinateur.', {game: C().get(k).name});
    const OPTS = {
        coinche: {f: 'coTarget', list: [[1000, '1000 points', 'une partie d’environ une heure', 'moins de retournements'], [2000, '2000 points', 'comme en tournoi', 'deux fois plus longue']], d: 1000, opts: v => ({target: v}), note: teamNote('coinche')},
        canasta: {f: 'caTarget', list: [[5000, '5000 points', 'la vraie partie', 'longue (plusieurs donnes)'], [2500, '2500 points', 'pour découvrir', 'la première pose reste à 50']], d: 5000, opts: v => ({target: v})},
        aluette: {f: 'alTarget', list: [[5, '5 manches gagnées', 'la partie habituelle', 'plus longue'], [3, '3 manches gagnées', 'courte', 'plus de hasard']], d: 5, opts: v => ({target: v}), note: teamNote('aluette')},
        truc: {f: 'trTarget', list: [[12, '12 points', 'la partie habituelle', 'plus longue'], [6, '6 points', 'courte', 'un gros truc peut tout décider']], d: 12, opts: v => ({target: v})},
        bourre: {f: 'boDon', list: [[10, '10 donnes', 'la partie habituelle', 'plus longue'], [5, '5 donnes', 'courte', 'plus de hasard']], d: 10, opts: v => ({donnes: v})},
        jass: {f: 'jaTarget', list: [[1000, '1000 points', 'la partie habituelle', 'environ dix donnes'], [500, '500 points', 'courte', 'plus de hasard']], d: 1000, opts: v => ({target: v}), note: teamNote('jass')},
        scopa: {f: 'scTarget', list: [[11, '11 points', 'la partie habituelle', 'plus de hasard'], [21, '21 points', 'plus de donnes, moins de hasard', 'plus longue']], d: 11, opts: v => ({target: v})},
    };
    KEYS.forEach(k => {
        const o = OPTS[k], ui = {table};
        if (o) Object.assign(ui, {
            clean: c => ({[o.f]: pick(c[o.f], o.list.map(x => x[0]), o.d)}),
            optsHtml: (c, h) => adv(h, radios(h, o.f, 'Partie en', o.list, c[o.f] ?? o.d)),
            onOpt(t, c) { if (t.dataset?.cx6Opt === o.f) { c[o.f] = Number(t.value); return true; } return false; },
            opts: c => o.opts(c[o.f] ?? o.d),
        });
        if (o?.note) ui.note = o.note;
        C().get(k).ui = ui;
    });

    /* ═════ 🗺 Les jeux de la région des ancêtres, proposés en premier dans « Nouvelle partie » ═════ */
    async function regionBox(form, c) {
        const slot = form.querySelector('[data-cx-regions]'); if (!slot || !C().regionsFor) return;
        let list = [];
        try {
            const {people, data} = await J().peopleFor(c), ids = new Set(people.map(p => p.id));
            const persons = (data?.persons || []).filter(p => ids.has(p.id) && !p.living && !p.priv && !p.mem).map(p => ({places: [p.birth?.place, p.bapt?.place, p.death?.place, ...(Array.isArray(p.homes) ? p.homes : [])].filter(Boolean)}));
            list = C().regionsFor(persons);
        } catch (_) { list = []; }
        if (!slot.isConnected) return;
        const regional = KEYS.filter(k => C().get(k).region);
        if (!list.length) { slot.innerHTML = `<p class="muted jf-small cx6-regnone">${escH(i18n('🗺 Jeux des régions : {list}. Ils passent en premier quand tes ancêtres viennent de leur région (aucune trouvée pour ces personnes).', {list: regional.map(k => C().get(k).name).join(', ')}))}</p>`; return; }
        slot.innerHTML = `<div class="cx6-regions"><strong>${escH(i18n('🗺 Les jeux de chez tes ancêtres'))}</strong>${list.map(r => { const g = C().get(r.k); return `<button type="button" class="cx6-reg${c.game === r.k ? ' is-on' : ''}" data-cx6-region="${escH(r.k)}"><b>${g.icon} ${escH(g.name)}</b><small>${escH(i18n('parce que tes ancêtres viennent de {place} ({who})', {place: i18n(r.label), who: window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(r.n, 'personne', 'personnes') : `${r.n}`}))}</small></button>`; }).join('')}</div>`;
        // la liste des jeux : ceux de la région d'abord
        const sel = form.querySelector('[data-cx-game]');
        if (sel && !sel.querySelector('optgroup[data-cx6]')) {
            const grp = document.createElement('optgroup'); grp.dataset.cx6 = ''; grp.label = i18n('🗺 De chez tes ancêtres');
            list.forEach(r => { const o = sel.querySelector(`option[value="${r.k}"]`); if (o) grp.appendChild(o); });
            const rest = document.createElement('optgroup'); rest.label = i18n('Tous les jeux'); [...sel.querySelectorAll(':scope > option')].forEach(o => rest.appendChild(o));
            sel.append(grp, rest); sel.value = c.game;
        }
        slot.querySelectorAll('[data-cx6-region]').forEach(b => b.addEventListener('click', () => {
            const s = form.querySelector('[data-cx-game]'); if (!s) return; s.value = b.dataset.cx6Region; s.dispatchEvent(new Event('change', {bubbles: true}));
            slot.querySelectorAll('[data-cx6-region]').forEach(x => x.classList.toggle('is-on', x === b));
        }));
    }
    (window.LCNDA_CARTES_SETUP = window.LCNDA_CARTES_SETUP || []).push((form, c) => { regionBox(form, c); });

    /* ═════ La table ═════ */
    function table(host, g, api, kit) {
        const {esc} = api, c = g.cfg, CC = C(), K = g.st.k, def = CC.get(K), E = def.E, PL = Pl(), me = 0;
        const st = () => g.st, hist = [], kind = E.deckKind || (K === 'tarot35' ? 'tarot' : 'fr');
        let botT = 0, msg = '', lastMsg = '', hintA = null, cw = 64, pause = null, sel = [], choice = null, coachOpen = true;
        const delay = () => (PL?.calm?.() ? 120 : DELAY[c.speed] || 560);
        const name = p => st().names[p] || i18n('Joueur {n}', {n: String(p + 1)});
        const label = p => (p === me ? esc(name(p)) : `🤖 ${esc(name(p))}`);
        const over = () => !!st().over;
        const badge = (t, k) => (api.UI?.badge ? api.UI.badge(t, k) : `<b>${esc(t)}</b>`);
        const fmt = ms => (PL?.fmt ? PL.fmt(ms) : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
        if (g.hintsLeft == null) g.hintsLeft = c.hints ?? 5;

        const sh = PL?.shell ? PL.shell(host, g, api, {
            game: 'cartes', title: def.name, rulesHtml: kit.rulesHtml,
            canUndo: () => hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null),
            onUndo: undo, onHint: giveHint,
            onPause: on => { clearTimeout(botT); api.save(); on ? draw() : pump(); },
            keys: onKey,
            menu: () => [st().lastTrick ? {icon: '👁', label: i18n('Revoir le dernier pli'), run: () => { pause = {trick: st().lastTrick, look: true}; draw(); clearTimeout(botT); botT = setTimeout(() => { pause = null; pump(); }, 2600); }} : null,
                over() ? null : {icon: '🏳', label: i18n('Abandonner la partie'), danger: true, run: resign}].filter(Boolean),
        }) : null;
        const paused = () => !!sh?.paused;

        /* ── une carte ── */
        const por = p => `<span class="cx-por">${api.avatar ? api.avatar(p, 48) : ''}<small>${esc(p.first || p.name || '')}</small></span>`;
        const face = card => {
            if (kind === 'tarot') {
                if (card.s === 5) return `<span class="pc-mid cx-excuse"><b>★</b><small>${esc(i18n('Excuse', {ctx: 'carte'}))}</small></span>`;
                if (card.s === 4) return `<span class="pc-c">${card.r}<i>✦</i></span><span class="pc-mid cx-atout"><b>${card.r}</b></span><span class="pc-c pc-c2">${card.r}<i>✦</i></span>`;
                const rk = TRANK[card.r], p = card.r >= 11 && g.faces ? g.faces[`${card.r}-${card.s}`] : null;
                return `<span class="pc-c">${rk}<i>${SUIT[card.s]}</i></span><span class="pc-mid">${p ? por(p) : card.r >= 11 ? `<b>${rk}</b>` : SUIT[card.s]}</span><span class="pc-c pc-c2">${rk}<i>${SUIT[card.s]}</i></span>`;
            }
            if (kind === 'es' || kind === 'it') {
                const mk = E.mark(card), fig = E.fig(card), p = fig && g.faces ? g.faces[`${fig}-${card.s}`] : null;
                return `<span class="pc-c">${mk}<i>${latinSvg(card.s, 9)}</i></span><span class="pc-mid">${p ? por(p) : fig ? `<b>${mk}</b>` : latinSvg(card.s, Math.round(cw * 0.36))}</span><span class="pc-c pc-c2">${mk}<i>${latinSvg(card.s, 9)}</i></span>`;
            }
            if (card.r === 0) return `<span class="pc-mid cx6-joker"><b>🃏</b><small>${esc(i18n('Joker', {ctx: 'carte'}))}</small></span>`;
            const rk = RANK[card.r], p = card.r >= 11 && g.faces ? g.faces[`${card.r}-${card.s}`] : null;
            return `<span class="pc-c">${rk}<i>${SUIT[card.s]}</i></span><span class="pc-mid">${p ? por(p) : card.r >= 11 ? `<b>${rk}</b>` : SUIT[card.s]}</span><span class="pc-c pc-c2">${rk}<i>${SUIT[card.s]}</i></span>`;
        };
        const figKey = card => (kind === 'es' || kind === 'it' ? (E.fig(card) ? `${E.fig(card)}-${card.s}` : '') : card.s < 4 && card.r >= 11 ? `${card.r}-${card.s}` : '');
        const cname = card => { const k = figKey(card), p = k && g.faces ? g.faces[k] : null; return (E.cardName ? E.cardName(card) : CC.cardName(card, kind === 'tarot' ? 'tarot' : undefined)) + (p ? ` (${p.name})` : ''); };
        const colorCls = card => (kind === 'es' || kind === 'it' ? ` cx6-l cx6-s${card.s}` : card.s < 2 ? ' is-red' : '');
        const cardBtn = (card, extra = '') => `<button type="button" class="pc-card cx-card${colorCls(card)}${extra}" data-c="${card.i}" aria-label="${esc(cname(card))}">${face(card)}</button>`;
        const cardView = (card, extra = '') => `<span class="pc-card cx-card${colorCls(card)}${extra}" role="img" aria-label="${esc(cname(card))}">${face(card)}</span>`;
        const back = (extra = '', lbl = i18n('Carte retournée')) => `<span class="pc-card cx-card is-back${extra}" role="img" aria-label="${esc(lbl)}"></span>`;
        const findCard = i => st().hands[me].find(x => x.i === i) || null;

        /* ── ce que la personne peut faire ── */
        const myTurn = () => !over() && st().phase !== 'end' && st().turn === me && !pause && !paused();
        const legal = () => (myTurn() ? CC.legal(st()) : []);
        const selMode = () => (myTurn() && E.sel ? E.sel(st(), me) : null);

        /* ── les places ── */
        function seatHtml(p) {
            const S = st(), n = S.hands[p]?.length ?? 0, on = !S.over && S.phase !== 'end' && S.turn === p, out = E.out?.(S, p);
            const tags = (E.badges ? E.badges(S, p) : []).map(b => badge(b.text, b.kind)).join('');
            const fan = p === me ? '' : `<span class="cx-mini" aria-hidden="true">${Array.from({length: Math.min(4, n)}, () => '<i></i>').join('')}</span>`;
            return `<div class="cx2-seat${on ? ' is-turn' : ''}${out ? ' is-out' : ''}" data-seat="${p}"><span class="cx-name"><i class="cx-dot" style="--pc:${esc(g.colors?.[p] || '#000')}" aria-hidden="true"></i>${label(p)}</span><small>${esc(api.plural(n, 'carte'))}</small>${fan}<span class="cx-tags">${tags}</span></div>`;
        }

        /* ── le milieu de la table ── */
        const trickHtml = (cards, winner) => `<div class="cx6-trick">${cards.map(x => `<figure class="cx6-tp${winner === x.p ? ' is-win' : ''}">${cardView(x.c)}<figcaption>${esc(name(x.p))}</figcaption></figure>`).join('')}</div>`;
        function trickBlock() {
            const S = st();
            if (pause?.trick) return trickHtml(pause.trick.cards, pause.trick.winner) + `<p class="cx-say">${esc(pause.trick.winner >= 0 ? i18n('{name} ramasse', {name: name(pause.trick.winner)}) : i18n('Le pli n’est à personne.'))}${pause.look ? ` — ${esc(i18n('le dernier pli'))}` : ''}</p>`;
            if ((S.phase === 'end' || S.over) && S.lastTrick) return trickHtml(S.lastTrick.cards, S.lastTrick.winner) + `<p class="cx-say">${esc(S.lastTrick.winner >= 0 ? i18n('Le dernier pli, pour {name}.', {name: name(S.lastTrick.winner)}) : i18n('Le pli n’est à personne.'))}</p>`;
            if (S.phase !== 'play') return '';
            return (S.trick?.length ? trickHtml(S.trick, -1) : '') + (S.trick?.length ? '' : `<p class="cx-say">${esc(S.turn === me ? i18n('À toi d’entamer.') : i18n('{name} entame.', {name: name(S.turn)}))}</p>`);
        }
        function blockHtml(b) {
            const S = st(), sm = selMode();
            if (b.k === 'trick') return trickBlock();
            if (b.k === 'badge') return `<p class="cx3-trump cx6-badge${b.red ? ' is-red' : ''}"><b>${esc(b.text)}</b></p>`;
            if (b.k === 'note') return `<p class="cx6-note">${esc(b.text)}</p>`;
            if (b.k === 'bids') return b.list.length ? `<ol class="cx6-bids">${b.list.map(x => `<li><span>${label(x.p)}</span> <b>${esc(x.text)}</b></li>`).join('')}</ol>` : '';
            if (b.k === 'backs') return `<div class="cx-piles cx6-backs" aria-label="${esc(b.label)}">${Array.from({length: b.n}, () => back('', b.label)).join('')}</div>`;
            if (b.k === 'piles') return `<div class="cx-piles cx6-piles">${b.list.map(x => `<span class="cx6-pile"><small>${esc(x.label)}</small>${x.cards ? (x.cards.length ? cardView(x.cards[x.cards.length - 1]) : '<span class="pc-slot cx-slot"></span>') : x.back ? (x.n ? back('', x.label) : '<span class="pc-slot cx-slot"></span>') : ''}${x.text ? `<b class="cx6-ptext">${esc(x.text)}</b>` : ''}${x.n != null && (x.back || x.cards) ? `<em class="pc-count">${x.n}</em>` : ''}</span>`).join('')}</div>`;
            if (b.k === 'table') {
                const mark = new Set([...(choice?.hl || []), ...(hintA?.take || [])]);
                return `<div class="cx6-table" role="group" aria-label="${esc(b.label)}"><small>${esc(b.label)}</small><div class="cx6-tcards">${b.cards.length ? b.cards.map(x => cardView(x, mark.has(x.i) ? ' is-hint' : '')).join('') : `<span class="muted jf-small">${esc(i18n('La table est vide.'))}</span>`}</div></div>`;
            }
            if (b.k === 'melds') {
                const tg = sm?.targets && b.mine ? new Set(sm.targets) : null;
                const hm = hintA?.r != null ? String(hintA.r) : null;
                return `<div class="cx6-melds${b.mine ? ' is-mine' : ''}"><small>${esc(b.label)}</small><div class="cx6-mlist">${b.list.length ? b.list.map(m => {
                    const can = tg?.has(m.id) && sel.length;
                    return `<button type="button" class="cx3-meld${m.done ? ' cx6-done' : ''}${can ? ' is-target' : ''}${b.mine && hm === m.id ? ' is-hint' : ''}" data-cx6-meld="${esc(m.id)}" ${b.mine && tg ? '' : 'disabled'} aria-label="${esc(m.label)}"><small aria-hidden="true">${esc(m.label)}</small><span class="cx-meld">${m.cards.slice(0, 8).map(x => cardView(x)).join('')}</span></button>`; }).join('') : `<span class="muted jf-small">${esc(i18n('Rien de posé.'))}</span>`}</div></div>`;
            }
            return '';
        }
        function centerHtml() {
            const S = st(), V = E.view ? E.view(S, me) : {blocks: [{k: 'trick'}]};
            return (V.blocks || []).map(blockHtml).join('') + (V.say ? `<p class="cx-say">${esc(V.say)}</p>` : '');
        }
        function coachHtml() {
            if (!E.coach) return '';
            const steps = E.coach(st(), me); if (!steps.length) return '';
            return `<details class="cx6-coach" ${coachOpen ? 'open' : ''} data-cx6-coach><summary>${esc(i18n('📘 Aide pas à pas'))}</summary><ol>${steps.map(s => `<li class="${s.now ? 'is-now' : ''}${s.tip ? ' is-tip' : ''}">${esc(s.text)}</li>`).join('')}</ol></details>`;
        }

        function handHtml() {
            const S = st(), h = S.hands[me] || [], mine = myTurn(), sm = selMode();
            const ok = new Set(legal().filter(a => a.c != null).map(a => a.c)), lock = sm?.lock || new Set(), mark = sm?.mark || new Set();
            const hs = hintA ? new Set(hintA.cards || (hintA.c != null ? [hintA.c] : [])) : null;
            return h.map(x => {
                let cls = '';
                if (sel.includes(x.i) || choice?.c === x.i) cls += ' is-sel';
                if (hs?.has(x.i)) cls += ' is-hint';
                if (mine && !sm && ok.size && !ok.has(x.i)) cls += ' is-off';
                if (sm && lock.has(x.i)) cls += ' is-off';
                if (mark.has(x.i)) cls += K === 'tarot35' ? ' is-chien' : ' is-new';
                return cardBtn(x, cls);
            }).join('');
        }
        function actionsHtml() {
            const S = st(), b = (a, text, extra = '', cls = 'secondary') => `<button type="button" class="button small ${cls}" data-cx-act="${esc(a)}" ${extra}>${text}</button>`;
            if (S.over) return '';
            if (S.phase === 'end') return b('next', esc(i18n('▶ Donne suivante')), 'data-shortcut="Entrée"', '');
            if (!myTurn()) return '';
            if (choice) return `<p class="jf-small"><b>${esc(i18n('Que fais-tu avec cette carte ?'))}</b></p><div class="cx6-choice">${choice.list.map((a, k) => b('ch-' + k, esc(E.label(S, a)), '', k ? 'secondary' : '')).join('')}</div>${b('cancel', esc(i18n('Annuler')))}`;
            const sm = selMode();
            if (sm) {
                const say = sm.say ? `<p class="jf-small">${esc(sm.say.replace('{k}', String(sel.length)))}</p>` : '';
                return say + sm.buttons.map((x, k) => { const a = x.make(sel); return b('sel-' + k, esc(x.label), a || x.always ? '' : 'disabled', k ? 'secondary' : ''); }).join('') + (sel.length ? b('clear', esc(i18n('Tout désélectionner'))) : '');
            }
            const L = legal(), other = L.filter(a => a.c == null), bids = other.filter(a => a.t === 'bid' && a.s != null);
            let html = '';
            if (bids.length) {
                const vals = [...new Set(bids.map(a => a.v))];
                html += `<div class="cx6-bid"><label>${esc(i18n('Contrat'))} <select data-cx6-bidv>${vals.map(v => `<option value="${v}">${esc(E.bidName ? E.bidName(v) : String(v))}</option>`).join('')}</select></label><span class="cx6-suits">${[0, 1, 2, 3].map(s => `<button type="button" class="button small secondary cx-suitb${s < 2 ? ' is-red' : ''}" data-cx6-bids="${s}" aria-label="${esc(i18n('Annoncer à {suit}', {suit: sn(s)}))}">${SUIT[s]}</button>`).join('')}</span></div>`;
            }
            html += other.filter(a => !(a.t === 'bid' && a.s != null)).map((a, k) => b('o-' + L.indexOf(a), esc(E.label(S, a)), '', a.t === 'pass' || a.t === 'fold' || a.t === 'out' ? 'secondary' : k ? 'secondary' : '')).join('');
            return html;
        }
        function scoreHtml() {
            const S = st(), rows = E.scoreRows(S);
            return `<table class="cx-score">${rows.map(r => `<tr><th>${r.name.map(label).join(' + ')}</th><td>${r.v}</td>${r.d != null ? `<td class="muted">${r.d > 0 ? '+' : ''}${r.d}</td>` : ''}</tr>`).join('')}</table><p class="muted jf-small">${esc(E.goal(S))}</p>`;
        }
        const myRow = () => E.scoreRows(st()).findIndex(r => r.name.includes(me));
        const iWon = () => { const S = st(); return S.winTeam != null ? S.winTeam === myRow() : S.winner === me; };
        function winnerText() { const S = st(), rows = E.scoreRows(S), w = S.winTeam != null ? S.winTeam : rows.findIndex(r => r.name.includes(S.winner)); const r = rows[w]; return r ? r.name.map(p => name(p)).join(' + ') : ''; }
        function statusText() {
            const S = st();
            if (paused()) return esc(i18n('⏸ En pause'));
            if (S.over) return esc(iWon() ? i18n('🏆 Tu gagnes la partie !') : i18n('{name} gagne la partie.', {name: winnerText()}));
            if (S.phase === 'end') return esc(i18n('Fin de la donne'));
            if (msg) return esc(msg);
            return esc(myTurn() ? i18n('À toi de jouer') : pause?.trick ? (pause.trick.winner >= 0 ? i18n('{name} ramasse le pli', {name: name(pause.trick.winner)}) : i18n('Le pli n’est à personne.')) : i18n('🤖 {name} réfléchit…', {name: name(S.turn)}));
        }
        function endHtml() {
            const lines = (E.endLines ? E.endLines(st()) : []).filter(Boolean);
            return lines.length ? `<div class="cx-end">${lines.map(l => (l[0] === '§' ? `<p class="jf-small"><b>${esc(l.slice(1))}</b></p>` : `<p class="jf-small">${esc(l)}</p>`)).join('')}</div>` : '';
        }
        function barPlayers() {
            const S = st(), rows = E.scoreRows(S), score = p => rows.find(r => r.name.includes(p))?.v ?? 0;
            return Array.from({length: S.n}, (_, p) => ({name: name(p), color: g.colors?.[p] || '#000', ai: p === me ? '' : S.levels?.[p] || S.level, score: score(p), on: !S.over && S.phase !== 'end' && S.turn === p, out: !!E.out?.(S, p)}));
        }
        function render() {
            const S = st(), W = host.clientWidth || 900, wide = W >= 900, tableW = wide ? W - 340 : W - 16;
            const handN = Math.max(1, (S.hands[me] || []).length);
            cw = Math.max(34, Math.min(78, Math.floor(Math.min(tableW / 7.5, 80))));
            const ov = Math.min(6, Math.floor((tableW - 20 - handN * cw) / Math.max(1, handN - 1)));
            const hide = paused() ? ' jp-hide' : '';
            const opps = Array.from({length: S.n}, (_, p) => p).filter(p => p !== me);
            host.innerHTML = `${sh ? sh.bar(barPlayers()) : ''}<div class="goose-game-layout jfp cx cx2 cx3 cx6 cx6-${esc(K)}${wide ? '' : ' is-stacked'}" data-back="${esc(J().cardBack.key(c))}" style="--cw:${cw}px;--ch:${Math.round(cw * 1.4)}px;--ov:${ov}px">
                <div class="goose-board-wrap jp-wrap">${sh ? sh.pauseHtml() : ''}<div class="cx-board cx2-board${hide}" role="application" aria-label="${esc(i18n('La table : {name}', {name: def.name}))}">
                  <div class="cx2-opps">${opps.map(seatHtml).join('')}</div>
                  <div class="cx2-center cx6-center" aria-live="polite">${centerHtml()}</div>
                  <div class="cx-me">${seatHtml(me)}<div class="cx-hand cx6-hand" role="group" aria-label="${esc(i18n('Ta main'))}">${handHtml()}</div>${wide ? '' : `<div class="jfp-tools cx-acts">${actionsHtml()}</div>`}</div>
                </div></div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${statusText()}</p>
                  ${lastMsg && S.over ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                  ${wide ? `<div class="jfp-tools cx-acts">${actionsHtml()}</div>` : ''}
                  ${coachHtml()}
                  ${S.phase === 'end' || S.over ? endHtml() : ''}
                  <div class="cx-scorebox">${scoreHtml()}</div>
                  ${S.over ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche avec les mêmes réglages.'))}</p>` : ''}
                  ${PL?.records ? PL.records.html('cartes', K, def.name) : ''}
                  <details class="cx-log"><summary>${esc(i18n('📜 Ce qui s’est passé'))}</summary><ol>${S.log.slice(-8).map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>
                  <p class="muted jf-small">${esc(E.sel ? i18n('Clic ou toucher : une carte de ta main (plusieurs quand il faut en choisir), puis le bouton. Clavier : ← → puis Entrée. ⌘Z annule, H un conseil, Échap pause.') : i18n('Clic ou toucher : une carte de ta main. Clavier : ← → puis Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p>
                </aside></div>`;
            sh?.bind(); bind();
        }

        /* ── jouer ── */
        const fail = m => { msg = '⛔ ' + (m || i18n('Ce coup n’est pas permis.')); draw(); };
        function human(a) {
            if (!myTurn() || !a) return;
            const before = JSON.stringify(g.st), tricks = st().tricks;
            const r = CC.play(st(), a);
            if (!r.ok) return fail(r.msg);
            hist.push(before); if (hist.length > 300) hist.shift();
            sel = []; hintA = null; choice = null; msg = '';
            afterMove(tricks);
        }
        /** un pli vient d'être ramassé : on le laisse un moment sur la table */
        function afterMove(prevTricks) {
            const S = st();
            if (S.lastTrick && S.tricks !== prevTricks && S.phase === 'play') { pause = {trick: S.lastTrick}; clearTimeout(botT); botT = setTimeout(() => { pause = null; pump(); }, delay() * 1.8 + 300); }
            save(); if (!pause) pump(); else draw();
        }
        function save() {
            const S = st();
            if (S.over && !g.recorded) {
                g.recorded = true; g.finished = true; sh?.settle();
                const won = iWon(), r = PL?.records?.add('cartes', K, won ? 'w' : 'l', won ? {v: Math.round(g.ms / 1000), label: i18n('gagné en {time}', {time: fmt(g.ms)}), low: true} : null);
                if (r?.newBest) lastMsg = i18n('🏆 Nouveau record !');
                api.toast?.(won ? i18n('🏆 {name} : tu gagnes !', {name: def.name}) : i18n('{name} : partie finie.', {name: def.name})); api.sidebar();
            }
            g.status = S.over ? (iWon() ? '🏆 Gagné' : 'Perdu') : i18n('Donne {n}', {n: String(S.manche)});
            api.save();
        }
        /** l'ordinateur joue, un coup à la fois, jusqu'au tour de la personne */
        function pump() {
            clearTimeout(botT); draw();
            const S = st(); if (S.over || S.phase === 'end' || pause || paused()) return;
            if (S.turn === me) return focusHand();
            botT = setTimeout(() => {
                if (!host.isConnected || paused()) return;
                const before = st().tricks, a = CC.ai(st()); if (!a) return;
                const r = CC.play(st(), a); if (!r.ok) { console.warn('Coup de l’ordinateur refusé', a, r); return; }
                afterMove(before);
            }, delay());
        }
        function undo() {
            const s = hist.pop(); if (!s) return;
            clearTimeout(botT); g.st = JSON.parse(s); pause = null; sel = []; hintA = null; choice = null; msg = '';
            g.recorded = false; g.finished = false; api.save(); pump();
        }
        function resign() {
            const S = st(); if (S.over) return;
            S.over = true; S.phase = 'over';
            const rows = E.scoreRows(S), mine = myRow();
            if (def.teams && rows.length === 2) { S.winTeam = 1 - mine; S.winner = rows[1 - mine].name[0]; }
            else { const best = rows.map((r, k) => [r.v, k]).filter(x => x[1] !== mine).sort((a, b) => b[0] - a[0])[0]; S.winner = rows[best?.[1] ?? 1].name[0]; S.winTeam = null; }
            S.log.push(i18n('{name} abandonne la partie.', {name: name(me)})); clearTimeout(botT); save(); draw();
        }
        function giveHint() {
            if (!myTurn() || (c.hints && g.hintsLeft <= 0)) return;
            const a = CC.hint(st()); hintA = a; if (!a) { msg = i18n('Aucun conseil pour l’instant.'); return draw(); }
            if (c.hints) g.hintsLeft--;
            if (a.cards && selMode()) sel = a.cards.slice();
            msg = i18n('💡 Conseil : {what}.', {what: E.label(st(), a)});
            api.save(); draw();
        }
        function clickCard(i) {
            if (!myTurn()) return;
            const S = st(), sm = selMode();
            if (sm) {
                if (sm.lock?.has(i)) return fail(i18n('Cette carte se garde.'));
                if (sel.includes(i)) sel = sel.filter(x => x !== i);
                else if (sm.n && sel.length >= sm.n) return fail(i18n('Tu en as déjà choisi {n}.', {n: String(sm.n)}));
                else if (sm.max != null && sel.length >= sm.max) return fail(i18n('Tu en as déjà choisi {n}.', {n: String(sm.max)}));
                else sel = [...sel, i];
                msg = ''; hintA = null; return draw();
            }
            const L = CC.legal(S).filter(a => a.c === i);
            if (!L.length) return fail(CC.play(JSON.parse(JSON.stringify(S)), {t: 'play', c: i}).msg);
            if (L.length === 1) return human(L[0]);
            choice = {c: i, list: L, hl: []}; msg = ''; draw();
        }
        function act(x, el) {
            const S = st();
            if (x === 'next') { if (CC.next(S)) { hist.length = 0; msg = ''; sel = []; choice = null; g.hintsLeft = c.hints ?? 5; save(); pump(); } return; }
            if (x === 'cancel') { choice = null; return draw(); }
            if (x === 'clear') { sel = []; hintA = null; return draw(); }
            if (x.startsWith('ch-') && choice) return human(choice.list[Number(x.slice(3))]);
            if (x.startsWith('sel-')) { const sm = selMode(); const btn = sm?.buttons[Number(x.slice(4))]; const a = btn?.make(sel); return a ? human(a) : fail(i18n('Choisis d’abord des cartes de ta main.')); }
            if (x.startsWith('o-')) return human(CC.legal(S)[Number(x.slice(2))]);
        }
        function onKey(e) {
            if (e.key === 'Escape' && (msg || hintA || sel.length || choice)) { msg = ''; hintA = null; sel = []; choice = null; draw(); return true; }
            if (e.key === 'Enter' && st().phase === 'end' && !e.target.closest?.('button, a, select')) { e.preventDefault(); act('next'); return true; }
            return false;
        }
        const focusHand = () => { const f = document.activeElement; if (f && f !== document.body && !host.contains(f)) return; if (f && host.contains(f) && f.matches('[data-c], [data-cx6-meld], [data-cx-act], [data-cx6-bids], select, [data-jp-undo], [data-jp-hint], [data-jp-pause], [data-jp-rules], [data-jp-more]')) return; (host.querySelector('.cx-hand button[data-c]:not(.is-off)') || host.querySelector('.cx-acts button:not([disabled])'))?.focus({preventScroll: true}); };

        let ctl = null;
        function bind() {
            ctl?.abort(); ctl = new AbortController();
            const sig = {signal: api.signal && AbortSignal.any ? AbortSignal.any([api.signal, ctl.signal]) : (api.signal || ctl.signal)};
            const board = host.querySelector('.cx6'); if (!board) return;
            board.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b || !board.contains(b) || b.disabled) return;
                if (b.dataset.c != null && b.closest('.cx-hand')) return clickCard(Number(b.dataset.c));
                if (b.dataset.cx6Meld != null) { const sm = selMode(); const a = sm?.target?.(sel, b.dataset.cx6Meld); return a ? human(a) : fail(i18n('Choisis d’abord une carte de ta main, puis la combinaison où l’ajouter.')); }
                if (b.dataset.cx6Bids != null) { const v = Number(host.querySelector('[data-cx6-bidv]')?.value); return human({t: 'bid', v, s: Number(b.dataset.cx6Bids)}); }
                if (b.dataset.cxAct) return act(b.dataset.cxAct, b);
            }, sig);
            board.addEventListener('toggle', e => { if (e.target.matches?.('[data-cx6-coach]')) coachOpen = e.target.open; }, {...sig, capture: true});
            const z = host.querySelector('.cx-hand');
            if (z) z.addEventListener('keydown', e => {
                const list = [...z.querySelectorAll('button[data-c]')], i = list.indexOf(document.activeElement); if (i < 0) return;
                const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
                if (d) { e.preventDefault(); list[(i + d + list.length) % list.length].focus(); }
                if (e.key === 'Home') { e.preventDefault(); list[0].focus(); } if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
            }, sig);
        }
        const draw = () => {
            const f = document.activeElement, key = f && host.contains(f) ? (f.dataset.c != null ? `[data-c="${f.dataset.c}"]` : f.dataset.cx6Meld != null ? `[data-cx6-meld="${f.dataset.cx6Meld}"]` : f.dataset.cxAct ? `[data-cx-act="${f.dataset.cxAct}"]` : f.dataset.cx6Bids != null ? `[data-cx6-bids="${f.dataset.cx6Bids}"]` : f.matches('[data-cx6-bidv]') ? '[data-cx6-bidv]' : null) : null;
            const bv = host.querySelector('[data-cx6-bidv]')?.value;
            render(); if (bv) { const s = host.querySelector('[data-cx6-bidv]'); if (s && [...s.options].some(o => o.value === bv)) s.value = bv; }
            if (key) (host.querySelector(key) || host.querySelector('.cx-hand button[data-c]'))?.focus({preventScroll: true});
        };
        let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (host.isConnected) draw(); }, 150); }, {signal: api.signal});
        api.sub(`${def.icon} ${def.name} · ${api.plural(st().n, 'joueur')}${g.faces ? ` · ${i18n('figures aux portraits des ancêtres')}` : ''}`);
        api.onCleanup(() => { clearTimeout(botT); sh?.settle(); sh?.stop(); api.save(); });
        pump();
    }
})();
