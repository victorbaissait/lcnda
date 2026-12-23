/* LCNDA — 🎲 Jeux de la cousinade (Jeux de la famille, app-jeu-famille.js) : l'écran de la salle.
 *  - 📱 Le quiz de la cousinade sur les téléphones : l'écran montre la question, le compte à rebours et le classement ; chacun
 *    répond sur son téléphone (QR code, adresse et code de partie à 4 chiffres). Questions tirées de l'arbre (jamais un vivant ni une
 *    fiche confidentielle : LCNDA_JEUX_LOGIQUE.pool) et « 📝 Mes questions ».
 *  - 📖 Le dictionnaire des vieux mots : un vieux mot des actes, chacun invente une fausse définition, on vote pour la vraie.
 *    Sur cet écran (on se le passe, avec un écran de passage) ou sur les téléphones (la même salle que le quiz).
 * La logique est dans app-jeu-cousinade-moteur.js (LCNDA_COUSINADE, testée dans Node) ; la salle des téléphones est un petit serveur
 * de l'app de bureau (electron/jeu-cousinade-salle.js, pont window.lcnda.jeuSalle) : sans lui (navigateur, invité du réseau), le quiz
 * explique comment faire et le dictionnaire se joue sur cet écran. Rien n'est écrit dans la généalogie ; la partie se garde dans ce
 * navigateur, comme les autres jeux de la famille.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, M = () => window.LCNDA_COUSINADE, Pl = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !M()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const B = () => window.lcnda?.jeuSalle || null;
    const LET = 'ABCDEFGHIJKL';
    const escH = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const cleanAi = v => (Pl()?.cleanAi ? Pl().cleanAi(v) : (['facile', 'moyen', 'difficile'].includes(v) ? v : ''));
    /** une option : radio empilée, « ✓ avantage · ✗ inconvénient » dessous */
    const radio = (name, v, cur, title, pc) => `<label><input type="radio" name="jcz-${name}" value="${escH(v)}" ${String(v) === String(cur) ? 'checked' : ''}><span><b>${escH(i18n(title))}</b><small class="jcz-pc">${escH(i18n(pc))}</small></span></label>`;
    const radios = (name, label, list, cur) => `<h4 class="jcz-h">${escH(i18n(label))}</h4><div class="jcz-radios" role="radiogroup" aria-label="${escH(i18n(label))}">${list.map(([v, t, pc]) => radio(name, v, cur, t, pc)).join('')}</div>`;
    const qrSvg = url => { try { const ext = window.LCNDA_EXT; return ext?.qr?.svg ? ext.qr.svg(url, {quiet: 2}).svg.replace(/width="\d+" height="\d+"/, 'width="180" height="180"') : ''; } catch (_) { return ''; } };
    const fullscreen = el => { try { if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); } catch (_) { /* ignore */ } };

    /* ═════ La salle des téléphones (le pont de l'app de bureau) ═════
     * Une salle sert une seule partie ; si l'écran est redessiné (même partie), elle est reprise telle quelle (mêmes joueurs, même code) ;
     * l'écran quitté, elle se ferme 4 s plus tard (et de toute façon toute seule côté ordinateur). */
    const live = {gid: '', closeT: 0};
    function salle(g, kind, onState) {
        const b = B(); if (!b) return null;
        clearTimeout(live.closeT);
        let t = 0, stopped = false, st = null;
        const tick = async () => { if (stopped) return; try { st = await b.state(); } catch (_) { st = null; } if (stopped) return; onState(st); t = setTimeout(tick, 700); };
        return {
            /** ouvrir (ou reprendre) la salle → {ok, fresh} */
            async ensure(force = false) {
                stopped = false; clearTimeout(t);
                const s = await b.state().catch(() => null);
                if (!force && s?.on && live.gid === g.id && s.kind === kind) { st = s; tick(); return {ok: true, fresh: false}; }
                const r = await b.open({kind, title: g.name}).catch(e => ({ok: false, error: e?.message || 'open'}));
                if (!r?.ok) return r || {ok: false};
                live.gid = g.id; st = await b.state().catch(() => null); tick();
                return {ok: true, fresh: true};
            },
            fresh: () => b.state().catch(() => null).then(s => { st = s; return s; }),
            step: s => b.step(s).catch(() => ({ok: false})),
            kick: id => b.kick(id).catch(() => ({ok: false})),
            async close() { stopped = true; clearTimeout(t); live.gid = ''; await b.close().catch(() => {}); },
            get st() { return st; },
            detach() { stopped = true; clearTimeout(t); live.closeT = setTimeout(() => { if (live.gid === g.id) { live.gid = ''; b.close().catch(() => {}); } }, 4000); },
        };
    }
    const noBridge = api => `<div class="jcz-nobridge">${api.notice('info', i18n('Les téléphones ne peuvent rejoindre la partie que depuis l’app installée sur l’ordinateur (pas depuis un navigateur ni depuis un appareil invité) : ouvre ce jeu dans l’app de l’ordinateur qui est branché sur la télé.'))}
        <p class="muted jf-small">${escH(i18n('Sans téléphones, « 📺 Le quiz du repas » (✨ Trésors) se joue en équipes devant un seul écran.'))}</p></div>`;
    const salleErr = r => (r?.error === 'noprivate' ? i18n('Cet ordinateur n’est branché sur aucun réseau de la maison (wifi ou câble) : les téléphones ne peuvent pas le joindre.') : i18n('La salle n’a pas pu s’ouvrir : {err}', {err: r?.detail || r?.error || '?'}));
    /** le bandeau « pour entrer » (QR code, adresse, code) ; big : la grande version de l'accueil */
    function joinHtml(st, big) {
        const url = st?.url || '', code = st?.code || '';
        if (!big) return `<p class="jcz-strip">📱 ${escH(i18n('Pour entrer :'))} <code data-i18n-off>${escH(url)}</code> · ${escH(i18n('code'))} <b class="jcz-code-s" data-i18n-off>${escH(code)}</b></p>`;
        return `<div class="jcz-join"><div class="jcz-qr" aria-hidden="true">${qrSvg(`${url}/#${code}`)}</div>
            <ol class="jcz-steps"><li>${escH(i18n('Branche les téléphones sur le wifi de la maison.'))}</li>
              <li>${escH(i18n('Scanne le QR code avec l’appareil photo, ou ouvre cette adresse :'))} <code class="jcz-url" data-i18n-off>${escH(url)}</code></li>
              <li>${escH(i18n('Le code de la partie :'))} <b class="jcz-code" data-i18n-off aria-label="${escH(i18n('Le code de la partie : {code}', {code: code.split('').join(' ')}))}">${escH(code)}</b></li>
              <li>${escH(i18n('Chacun choisit un pseudo.'))}</li></ol></div>`;
    }
    const playersHtml = (st, kick = true) => {
        const ps = st?.players || [];
        if (!ps.length) return `<p class="muted jf-small">${escH(i18n('Personne pour l’instant. Les pseudos s’affichent ici dès qu’un téléphone entre.'))}</p>`;
        return `<ul class="jcz-plist">${ps.map(p => `<li class="${p.connected ? '' : 'is-away'}"><span>${p.answered ? '✓ ' : ''}${escH(p.pseudo)}</span>${kick ? `<button type="button" class="icon-button small" data-jcz-kick="${escH(p.id)}" aria-label="${escH(i18n('Retirer {name} de la partie', {name: p.pseudo}))}" title="${escH(i18n('Retirer de la partie'))}">✕</button>` : ''}</li>`).join('')}</ul>`;
    };
    const boardHtml = (list, n = 10) => (list.length ? `<ol class="jcz-board">${list.slice(0, n).map(x => `<li class="jcz-r${Math.min(x.rank, 4)}"><span class="jcz-rk">${x.rank}</span><span class="jcz-nm">${escH(x.name)}</span><b>${x.score}</b></li>`).join('')}</ol>` : '');
    const rules = (title, html) => Pl()?.rules?.(title, html);

    /* ═════ 📱 Le quiz de la cousinade sur les téléphones ═════ */
    const TIMES = [[20, '20 secondes', '✓ conseillé : le temps de lire et de choisir · ✗ —'], [10, '10 secondes', '✓ rapide et vivant · ✗ les plus lents n’ont pas le temps'],
        [30, '30 secondes', '✓ pour les grands-parents et les petits · ✗ plus lent'], [0, 'Sans limite', '✓ on passe à la suite quand tout le monde a répondu · ✗ il faut attendre le dernier']];
    const QRULES = () => `<ol class="cx-rules-list"><li>${escH(i18n('Branche l’ordinateur sur la télé et ouvre la salle : un QR code, une adresse et un code à 4 chiffres s’affichent.'))}</li>
        <li>${escH(i18n('Chacun ouvre la page sur son téléphone (wifi de la maison), tape le code et choisit un pseudo.'))}</li>
        <li>${escH(i18n('La question s’affiche sur la télé et les réponses sur les téléphones : on répond avant la fin du compte à rebours.'))}</li>
        <li>${escH(i18n('Une bonne réponse : 100 points, et jusqu’à 100 de plus pour la rapidité.'))}</li>
        <li>${escH(i18n('Les téléphones ne voient que le jeu, jamais la généalogie ; leurs réponses restent dans la mémoire de l’ordinateur le temps de la partie. La salle se ferme toute seule.'))}</li></ol>`;
    J().register({
        key: 'cousquiz', short: 'Quiz de la cousinade', icon: '📱', label: '📱 Le quiz de la cousinade sur les téléphones', title: 'Le quiz de la cousinade sur les téléphones', eyebrow: 'COUSINADE',
        desc: 'Chacun répond sur son téléphone, l’écran de la salle montre les questions, le compte à rebours et le classement. Les questions sont tirées de l’arbre (jamais un vivant ni une fiche confidentielle) ; tu peux aussi écrire les tiennes.',
        rulesHint: 'De 2 à 30 joueurs, chacun avec son téléphone sur le wifi de la maison. Dans l’app installée sur l’ordinateur seulement.',
        namePh: 'Ex : La cousinade 2026', fieldsTitle: 'Les questions', unit: 'personne', unitP: 'personnes',
        scope: true, players: {min: 1, max: 1, def: 1},
        defaults: () => ({scope: {kind: 'all', gen: 3}, n: 12, sec: 20, kinds: M().quiz.KINDS.map(k => k[0]), mine: '', onlyMine: false}),
        clean: c => ({...c, n: Math.max(3, Math.min(50, Math.round(Number(c.n)) || 12)), sec: TIMES.some(x => x[0] === Number(c.sec)) ? Number(c.sec) : 20,
            kinds: (Array.isArray(c.kinds) ? c.kinds : []).filter(k => M().quiz.KINDS.some(x => x[0] === k)), mine: String(c.mine || '').slice(0, 20000), onlyMine: !!c.onlyMine}),
        ready: [{k: 'repas', name: 'Le quiz du repas', hint: '12 questions, 20 secondes', cfg: {n: 12, sec: 20, onlyMine: false}},
            {k: 'court', name: 'Partie courte', hint: '6 questions, 10 secondes', cfg: {n: 6, sec: 10, onlyMine: false}},
            {k: 'calme', name: 'Avec les grands-parents', hint: '10 questions, 30 secondes', cfg: {n: 10, sec: 30, onlyMine: false}}],
        fieldsHtml: (c, h) => `<div class="jcz-setup">
            ${B() ? '' : `<div class="jcz-msg">${noBridge({notice: (k, t) => (window.LCNDA_UI?.notice ? window.LCNDA_UI.notice(k, t) : `<p>${escH(t)}</p>`)})}</div>`}
            <div data-jcz-n></div>
            <h4 class="jcz-h">${escH(i18n('Les sortes de questions'))}</h4>
            <div class="jf-checks jcz-kinds">${M().quiz.KINDS.map(([k, t]) => h.toggle(`data-jcz-kind="${k}"`, c.kinds.includes(k), i18n(t))).join('')}</div>
            ${radios('sec', 'Le temps pour répondre', TIMES, c.sec)}
            <details class="jcz-adv"${c.mine ? ' open' : ''}><summary>⚙️ ${escH(i18n('Réglages avancés ▸'))}</summary>
              <label class="jcz-mine">${escH(i18n('📝 Mes questions'))}<textarea data-jcz-mine rows="5" maxlength="20000" placeholder="${escH(i18n('Qui a fait le gâteau de la cousinade 2019 ? | Tante Rose | Oncle Paul | Mamie'))}">${escH(c.mine)}</textarea></label>
              <p class="muted jf-small">${escH(i18n('Une question par ligne : la question, puis « | » et la bonne réponse, puis « | » et 1 à 5 autres réponses. Elles sont mélangées avec celles de l’arbre.'))}</p>
              ${h.toggle('data-jcz-only', c.onlyMine, i18n('Seulement mes questions'))}
              <p class="muted jf-small jcz-pc">${escH(i18n('✓ un quiz sur la famille d’aujourd’hui, les souvenirs, les blagues de famille · ✗ il faut les écrire avant'))}</p>
            </details></div>`,
        bindFields(form, c, save, k) {
            k.range(form.querySelector('[data-jcz-n]'), {label: i18n('Nombre de questions'), min: 3, max: 50, value: c.n, def: 12}, v => { c.n = v; save(); });
        },
        onInput(t, c) { if (t.matches('[data-jcz-mine]')) c.mine = t.value.slice(0, 20000); },
        onChange(t, c) {
            if (t.dataset.jczKind) { const set = new Set(c.kinds); if (t.checked) set.add(t.dataset.jczKind); else set.delete(t.dataset.jczKind); c.kinds = M().quiz.KINDS.map(x => x[0]).filter(x => set.has(x)); }
            if (t.matches('[data-jcz-only]')) c.onlyMine = t.checked;
            if (t.name === 'jcz-sec') c.sec = Number(t.value);
        },
        async start(c, src) {
            const mine = M().quiz.parseCustom(c.mine, c.seed);
            if (mine.errors.length) return {error: i18n('📝 Mes questions, ligne {n} : {why}', {n: String(mine.errors[0].line), why: mine.errors[0].why})};
            if (c.onlyMine && mine.list.length < 1) return {error: i18n('Écris au moins une question dans « 📝 Mes questions », ou décoche « Seulement mes questions ».')};
            if (!c.onlyMine && !c.kinds.length && !mine.list.length) return {error: i18n('Coche au moins une sorte de questions.')};
            let tree = [], demo = false;
            if (!c.onlyMine && c.kinds.length) {
                const want = Math.max(0, c.n - mine.list.length);
                tree = M().quiz.questions(src.people, src.data?.families || [], {n: want, seed: c.seed, kinds: c.kinds});
                if (tree.length < Math.min(want, 5) && window.LCNDA_FAMILLE2?.demo) { const D = window.LCNDA_FAMILLE2.demo(); tree = M().quiz.questions(D.persons, D.families, {n: want, seed: c.seed, kinds: c.kinds}); demo = true; }
            }
            const qs = M().quiz.mix(tree, mine.list, c.onlyMine, c.seed);
            if (!qs.length) return {error: i18n('Pas assez de renseignements dans l’arbre pour faire des questions : ajoute « 📝 Mes questions ».')};
            return {qs, demo, i: -1, phase: 'lobby', scores: {}, sid: 1, finished: false, status: i18n('{n} questions', {n: String(qs.length)})};
        },
        mount(host, g, api) {
            const c = g.cfg, esc = api.esc;
            api.sub(`📱 ${i18n('{n} questions', {n: String(g.qs.length)})} · ${c.sec ? i18n('{n} secondes pour répondre', {n: String(c.sec)}) : i18n('sans limite de temps')}${g.demo ? ` · ${i18n('famille de démonstration')}` : ''}`);
            if (!B()) { host.innerHTML = noBridge(api); return; }
            let S = null, err = '', drawnKey = '', revealing = false;
            const ctl = salle(g, 'quiz', s => onState(s));
            api.onCleanup(() => ctl.detach());
            const q = () => g.qs[g.i];
            const ranking = () => M().rank(Object.entries(g.scores).map(([id, x]) => ({id, name: x.pseudo, score: x.score})));
            const send = s => ctl.step(s);
            const toLobby = () => send({id: ++g.sid, kind: 'attente', prompt: i18n('La partie va commencer : regarde l’écran de la salle.'), sub: g.name});
            function ask(i) {
                g.i = i; g.phase = 'question'; g.qid = ++g.sid; g.counts = null; revealing = false;
                send({id: g.qid, kind: 'choix', prompt: q().q, choices: q().options, ends: c.sec});
                api.save(); draw(true);
            }
            async function reveal() {
                if (revealing || g.phase !== 'question') return; revealing = true;
                const s = await ctl.fresh(); const ans = s?.step?.id === g.qid ? s.answers || {} : {}, Q = q();
                const counts = Q.options.map(() => 0), feedback = {};
                (s?.players || []).forEach(p => {
                    const a = ans[p.id], ok = !!a && a.v === Q.answer, pts = M().quiz.points(ok, a?.ms ?? 0, c.sec * 1000);
                    if (a && counts[a.v] != null) counts[a.v]++;
                    const prev = g.scores[p.id]?.score || 0; g.scores[p.id] = {pseudo: p.pseudo, score: prev + pts};
                    feedback[p.id] = {ok: a ? ok : false, pts, text: a ? '' : i18n('⏱ Pas de réponse')};
                });
                const rk = ranking(); rk.forEach(x => { if (feedback[x.id]) Object.assign(feedback[x.id], {score: x.score, rank: x.rank}); });
                g.counts = counts; g.phase = 'reveal';
                send({id: ++g.sid, kind: 'resultat', prompt: Q.q, choices: Q.options, answer: Q.answer, sub: Q.why || '', feedback, board: rk.slice(0, 5).map(x => ({pseudo: x.name, score: x.score}))});
                api.save(); draw(true);
            }
            function finish() {
                const rk = ranking(), feedback = {};
                rk.forEach(x => { feedback[x.id] = {ok: null, pts: 0, score: x.score, rank: x.rank, text: x.rank === 1 ? i18n('🏆 Tu gagnes !') : i18n('{r}ᵉ place', {r: String(x.rank)})}; });
                g.phase = 'end'; g.finished = true; g.status = rk[0] ? i18n('{name} gagne', {name: rk[0].name}) : i18n('Terminée');
                send({id: ++g.sid, kind: 'fin', prompt: i18n('Le classement final'), feedback, board: rk.slice(0, 10).map(x => ({pseudo: x.name, score: x.score}))});
                api.save(); api.sidebar(); draw(true);
            }
            const next = () => (g.i + 1 < g.qs.length ? ask(g.i + 1) : finish());
            async function open(force = false) {
                err = '';
                const r = await ctl.ensure(force);
                if (!r?.ok) { err = salleErr(r); S = null; draw(true); return; }
                if (r.fresh) { Object.assign(g, {i: -1, phase: 'lobby', scores: {}, counts: null, finished: false}); api.save(); }
                if (g.phase === 'lobby') toLobby();
                S = ctl.st; draw(true);
            }
            function onState(s) {
                const was = S; S = s;
                if (!s?.on) { if (was?.on) draw(true); return; }
                if (g.phase === 'question' && s.step?.id === g.qid) {
                    const conn = s.players.filter(p => p.connected), done = s.players.filter(p => p.answered).length;
                    if ((c.sec && s.step.left === 0) || (conn.length && conn.every(p => p.answered))) { reveal(); return; }
                    const tl = host.querySelector('[data-jcz-left]'); if (tl) { tl.textContent = c.sec ? String(s.step.left) : '∞'; tl.classList.toggle('is-low', !!c.sec && s.step.left <= 5); }
                    const ct = host.querySelector('[data-jcz-count]'); if (ct) ct.textContent = i18n('{a} / {b} ont répondu', {a: String(done), b: String(s.players.length)});
                }
                const pl = host.querySelector('[data-jcz-pl]'), key = JSON.stringify(s.players.map(p => [p.id, p.pseudo, p.connected, p.answered]));
                if (pl && pl.dataset.k !== key) { pl.dataset.k = key; pl.innerHTML = playersHtml(s, g.phase === 'lobby'); const n = host.querySelector('[data-jcz-np]'); if (n) n.textContent = String(s.players.length); const st = host.querySelector('[data-jcz="start"]'); if (st) st.disabled = !s.players.length; }
            }
            function body() {
                if (err) return `<div class="jcz-msg">${api.notice('warn', err)}</div><div class="jcz-acts"><button type="button" class="button" data-jcz="open">▶ ${esc(i18n('Ouvrir la salle'))}</button></div>`;
                if (!S?.on) return `<div class="jcz-msg">${api.notice('info', S && S.closedReason ? i18n('La salle est fermée (elle se ferme toute seule quand l’écran n’est plus là, après 30 min sans question ou 4 h).') : i18n('La salle des téléphones n’est pas ouverte.'))}</div>
                    <div class="jcz-acts"><button type="button" class="button" data-jcz="open">▶ ${esc(i18n('Ouvrir la salle'))}</button></div><p class="muted jf-small">${esc(i18n('Un nouveau code est donné ; les joueurs entrent de nouveau et la partie reprend au début.'))}</p>`;
                const top = `<div class="jcz-top">${joinHtml(S, false)}<span class="jcz-tools"><button type="button" class="icon-button small" data-jcz="full" title="${esc(i18n('Plein écran (pour la télé)'))}" aria-label="${esc(i18n('Plein écran'))}">⛶</button><button type="button" class="ui-help" data-jcz="rules" aria-label="${esc(i18n('Les règles de ce jeu'))}">?</button></span></div>`;
                if (g.phase === 'lobby') return `<div class="jcz-lobby">${joinHtml(S, true)}
                    <section class="jcz-box"><h3>${esc(i18n('Les joueurs'))} (<span data-jcz-np>${S.players.length}</span>)</h3><div data-jcz-pl>${playersHtml(S)}</div></section>
                    <div class="jcz-acts"><button type="button" class="button" data-jcz="start" ${S.players.length ? '' : 'disabled'}>▶ ${esc(i18n('Commencer le quiz'))}</button><button type="button" class="button secondary" data-jcz="full">⛶ ${esc(i18n('Plein écran'))}</button><button type="button" class="button secondary" data-jcz="close">🔒 ${esc(i18n('Fermer la salle'))}</button></div>
                    <p class="muted jf-small">${esc(i18n('Les téléphones ne voient que le jeu, jamais la généalogie. La salle se ferme toute seule quand on quitte cet écran.'))}</p></div>`;
                const Q = q(), n = `<span class="jcz-num">${esc(i18n('Question {n} / {total}', {n: String(g.i + 1), total: String(g.qs.length)}))}</span>`;
                if (g.phase === 'question') {
                    const done = S.players.filter(p => p.answered).length;
                    return `${top}<div class="jcz-stage"><div class="jcz-head">${n}<b class="jcz-left" data-jcz-left aria-hidden="true">${c.sec ? S.step?.left ?? c.sec : '∞'}</b></div>
                        <h3 class="jcz-q">${esc(Q.q)}</h3><div class="jcz-opts">${Q.options.map((o, k) => `<div class="jcz-opt jcz-l${k % 4}"><b>${LET[k]}</b><span>${esc(o)}</span></div>`).join('')}</div>
                        <p class="jcz-count" data-jcz-count role="status">${esc(i18n('{a} / {b} ont répondu', {a: String(done), b: String(S.players.length)}))}</p>
                        <div class="jcz-acts"><button type="button" class="button" data-jcz="reveal" data-shortcut="Entrée">${esc(i18n('Voir la réponse'))}</button></div></div>
                        <section class="jcz-box"><h3>${esc(i18n('Les joueurs'))}</h3><div data-jcz-pl>${playersHtml(S, false)}</div></section>`;
                }
                if (g.phase === 'reveal') {
                    const tot = Math.max(1, (g.counts || []).reduce((a, b) => a + b, 0));
                    return `${top}<div class="jcz-stage"><div class="jcz-head">${n}</div><h3 class="jcz-q">${esc(Q.q)}</h3>
                        <div class="jcz-opts">${Q.options.map((o, k) => `<div class="jcz-opt jcz-l${k % 4} ${k === Q.answer ? 'is-good' : 'is-bad'}"><b>${k === Q.answer ? '✓' : LET[k]}</b><span>${esc(o)}</span><i class="jcz-bar" style="--w:${Math.round(100 * (g.counts?.[k] || 0) / tot)}%"></i><small>${g.counts?.[k] || 0}</small></div>`).join('')}</div>
                        ${Q.why ? `<p class="jcz-why">${esc(Q.why)}</p>` : ''}</div>
                        <section class="jcz-box"><h3>${esc(i18n('Le classement'))}</h3>${boardHtml(ranking())}</section>
                        <div class="jcz-acts"><button type="button" class="button" data-jcz="next" data-shortcut="Entrée">${esc(g.i + 1 < g.qs.length ? i18n('Question suivante ▶') : i18n('🏁 Le classement final'))}</button></div>`;
                }
                const rk = ranking();
                return `${top}<div class="jcz-stage jcz-end"><h3 class="jcz-q">🏆 ${esc(rk[0] ? i18n('{name} gagne !', {name: rk[0].name}) : i18n('La partie est finie'))}</h3>
                    <div class="jcz-podium">${rk.slice(0, 3).map(x => `<div class="jcz-pod jcz-p${x.rank}"><span>${x.rank}</span><b>${esc(x.name)}</b><small>${esc(i18n('{n} points', {n: String(x.score)}))}</small></div>`).join('')}</div></div>
                    <section class="jcz-box"><h3>${esc(i18n('Le classement'))}</h3>${boardHtml(rk, 30)}</section>
                    <div class="jcz-acts"><button type="button" class="button secondary" data-jcz="close">🔒 ${esc(i18n('Fermer la salle'))}</button></div>
                    <p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : d’autres questions, dans la même salle.'))}</p>`;
            }
            function draw(force = false) {
                const key = `${g.phase}:${g.i}:${!!S?.on}:${err}`;
                if (!force && key === drawnKey) return; drawnKey = key;
                host.innerHTML = `<div class="jcz jcz-quiz" data-phase="${esc(g.phase)}">${body()}</div>`;
                (host.querySelector('[data-jcz="start"]:not([disabled]), [data-jcz="reveal"], [data-jcz="next"], [data-jcz="open"]'))?.focus({preventScroll: true});
            }
            host.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b || !host.contains(b) || b.disabled) return;
                if (b.dataset.jczKick) { ctl.kick(b.dataset.jczKick); return; }
                const a = b.dataset.jcz;
                if (a === 'open') open(true);
                if (a === 'start' && S?.players?.length) ask(0);
                if (a === 'reveal') reveal();
                if (a === 'next') next();
                if (a === 'full') fullscreen(host.closest('.jf-page') || host);
                if (a === 'rules') rules(i18n('Les règles : {name}', {name: i18n('Le quiz de la cousinade sur les téléphones')}), QRULES());
                if (a === 'close') { ctl.close().then(() => { S = {on: false, closedReason: 'main'}; draw(true); }); }
            }, {signal: api.signal});
            document.addEventListener('keydown', e => {
                if (!host.isConnected || e.defaultPrevented || e.key !== 'Enter' || e.target.closest?.('input, textarea, select, button, a, dialog')) return;
                if (g.phase === 'question') { e.preventDefault(); reveal(); } else if (g.phase === 'reveal') { e.preventDefault(); next(); }
            }, {signal: api.signal});
            draw(true); open(false);
        },
    });

    /* ═════ 📖 Le dictionnaire des vieux mots ═════ */
    const SOURCES = [['vieux', '📜 Les vieux mots des actes', '✓ les mots qu’on lit dans les registres · ✗ une centaine de mots'], ['metiers', '🛠 Les métiers anciens', '✓ 500 métiers d’autrefois · ✗ certains se devinent'],
        ['tous', '📚 Les deux', '✓ le plus de mots · ✗ —']];
    const MODES = [['ecran', '🖥 Sur cet écran, en se le passant', '✓ rien à installer, de 3 à 8 · ✗ chacun écrit en cachette, à son tour'], ['telephones', '📱 Sur les téléphones', '✓ chacun écrit en même temps sur son téléphone · ✗ dans l’app installée sur l’ordinateur seulement']];
    const WTIMES = [[90, '1 min 30 pour écrire', '✓ conseillé · ✗ —'], [60, '1 minute', '✓ rapide · ✗ pas le temps de bien tourner sa phrase'], [180, '3 minutes', '✓ pour les fins stylistes · ✗ plus lent'], [0, 'Sans limite', '✓ on attend le dernier · ✗ il faut attendre le dernier']];
    let METIERS = null;
    const metiers = async () => { if (METIERS) return METIERS; const r = await fetch('assets/data/metiers-anciens.json', {cache: 'force-cache'}); const j = await r.json(); METIERS = Array.isArray(j?.trades) ? j.trades : []; return METIERS; };
    const DRULES = () => `<ol class="cx-rules-list"><li>${escH(i18n('Un vieux mot des actes s’affiche (« brassier », « douaire »…). Personne ne connaît le sens ? Tant mieux !'))}</li>
        <li>${escH(i18n('Chacun invente en cachette une fausse définition qui a l’air vraie. L’ordinateur, lui, prend le sens d’un autre mot.'))}</li>
        <li>${escH(i18n('Toutes les définitions sont mélangées avec la vraie ; chacun vote pour celle qu’il croit vraie (pas la sienne).'))}</li>
        <li>${escH(i18n('2 points si tu trouves la vraie ; 1 point chaque fois qu’un autre vote pour ta définition.'))}</li></ol>`;
    J().register({
        key: 'cousdico', short: 'Dictionnaire des vieux mots', icon: '📖', label: '📖 Le dictionnaire des vieux mots', title: 'Le dictionnaire des vieux mots', eyebrow: 'COUSINADE',
        desc: 'Un vieux mot des actes : chacun invente une fausse définition, puis on vote pour la vraie. Sur cet écran en se le passant, ou sur les téléphones.',
        rulesHint: 'De 3 à 8 joueurs sur cet écran (des personnes ou l’ordinateur) ; jusqu’à 30 sur les téléphones.',
        namePh: 'Ex : Les vieux mots du dimanche', fieldsTitle: 'Le jeu',
        scope: false, players: {min: 3, max: 8, def: 4},
        playerExtra: i => ({ai: i >= 2 ? 'moyen' : ''}),
        playerFields: p => (Pl()?.levelSelect ? Pl().levelSelect(p) : ''),
        defaults: () => ({mode: 'ecran', source: 'vieux', rounds: 5, wsec: 90}),
        clean: c => { c.players.forEach(p => { p.ai = cleanAi(p.ai); }); return {...c, mode: B() && c.mode === 'telephones' ? 'telephones' : 'ecran', source: SOURCES.some(x => x[0] === c.source) ? c.source : 'vieux', rounds: Math.max(1, Math.min(15, Math.round(Number(c.rounds)) || 5)), wsec: WTIMES.some(x => x[0] === Number(c.wsec)) ? Number(c.wsec) : 90}; },
        ready: [{k: 'court', name: 'Partie courte', hint: '3 mots', cfg: {rounds: 3}}, {k: 'soiree', name: 'La soirée', hint: '8 mots, vieux mots et métiers', cfg: {rounds: 8, source: 'tous'}}],
        fieldsHtml: c => `<div class="jcz-setup">
            ${radios('mode', 'Où joue-t-on ?', B() ? MODES : MODES.slice(0, 1), c.mode)}
            ${B() ? '' : `<p class="muted jf-small">${escH(i18n('📱 Sur les téléphones : seulement dans l’app installée sur l’ordinateur.'))}</p>`}
            ${radios('source', 'Les mots', SOURCES, c.source)}
            <div data-jcz-rounds></div>
            <details class="jcz-adv"><summary>⚙️ ${escH(i18n('Réglages avancés ▸'))}</summary>${radios('wsec', 'Le temps pour écrire (téléphones)', WTIMES, c.wsec)}</details>
            <p class="muted jf-small" data-jcz-pnote>${escH(i18n(c.mode === 'telephones' ? 'Sur les téléphones, les personnes entrent avec leur téléphone ; les joueurs « Ordinateur » de la liste jouent aussi.' : 'Sur cet écran : chacun écrit et vote à son tour, les autres détournent les yeux.'))}</p></div>`,
        bindFields(form, c, save, k) { k.range(form.querySelector('[data-jcz-rounds]'), {label: i18n('Nombre de mots'), min: 1, max: 15, value: c.rounds, def: 5}, v => { c.rounds = v; save(); }); },
        onChange(t, c, form) {
            if (t.name === 'pai') { c.players[Number(t.closest('[data-i]').dataset.i)].ai = cleanAi(t.value); return; }
            if (t.name === 'jcz-mode') { c.mode = t.value; const n = form.querySelector('[data-jcz-pnote]'); if (n) n.textContent = i18n(c.mode === 'telephones' ? 'Sur les téléphones, les personnes entrent avec leur téléphone ; les joueurs « Ordinateur » de la liste jouent aussi.' : 'Sur cet écran : chacun écrit et vote à son tour, les autres détournent les yeux.'); }
            if (t.name === 'jcz-source') c.source = t.value;
            if (t.name === 'jcz-wsec') c.wsec = Number(t.value);
        },
        async start(c) {
            const aide = window.LCNDA_AIDE_LECTURE;
            let list = [];
            try { list = M().dico.words(aide, c.source === 'vieux' ? [] : await metiers(), c.source); } catch (_) { list = M().dico.words(aide, [], 'vieux'); }
            if (list.length < 4) return {error: i18n('Le dictionnaire des vieux mots n’est pas chargé : rouvre le Jeu dans un instant.')};
            const humans = c.players.filter(p => !p.ai).length;
            if (c.mode === 'ecran' && !humans) return {error: i18n('Il faut au moins une personne (sinon l’ordinateur joue tout seul).')};
            const words = M().dico.pickWords(list, c.rounds, c.seed);
            const bots = c.players.map((p, i) => ({id: `p${i}`, name: p.name, ai: p.ai, color: p.color})).filter(p => c.mode === 'ecran' || p.ai);
            return {words, pool: list.map(x => [x.w, x.d, x.k]), people: bots, round: 0, phase: c.mode === 'telephones' ? 'lobby' : 'write', fakes: {}, votes: {}, tab: null, scores: {}, turn: 0, seen: -1, sid: 1, finished: false,
                status: i18n('{n} mots', {n: String(words.length)})};
        },
        mount(host, g, api) {
            const c = g.cfg, esc = api.esc, D = M().dico, phones = c.mode === 'telephones';
            const pool = (g.pool || []).map(([w, d, k]) => ({w, d, k}));
            api.sub(`📖 ${i18n('{n} mots', {n: String(g.words.length)})} · ${phones ? i18n('sur les téléphones') : i18n('sur cet écran')}`);
            if (phones && !B()) { host.innerHTML = noBridge(api); return; }
            let S = null, err = '', drawnKey = '', busy = false;
            const ctl = phones ? salle(g, 'dico', s => onState(s)) : null;
            if (ctl) api.onCleanup(() => ctl.detach());
            const word = () => g.words[g.round];
            const R = () => window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:${g.round}:${g.phase}:${Object.keys(g.fakes).length}:${Object.keys(g.votes).length}`);
            /** les joueurs de la partie : sur l'écran, ceux de la préparation ; sur les téléphones, les téléphones et les ordinateurs */
            const everyone = () => (phones ? [...(S?.players || []).map(p => ({id: p.id, name: p.pseudo, ai: '', phone: true, connected: p.connected})), ...g.people] : g.people);
            const nameOf = id => everyone().find(p => p.id === id)?.name || g.scores[id]?.name || '?';
            const humansTodo = list => everyone().filter(p => !p.ai && !(p.id in list));
            const ranking = () => M().rank(Object.entries(g.scores).map(([id, x]) => ({id, name: x.name, score: x.score})));
            const addScore = (id, n) => { const p = g.scores[id] || {name: nameOf(id), score: 0}; p.name = nameOf(id) || p.name; p.score += n; g.scores[id] = p; };
            const send = s => (ctl ? ctl.step(s) : null);
            /* ── les étapes ── */
            function botsWrite() { const taken = Object.values(g.fakes); g.people.filter(p => p.ai && !(p.id in g.fakes)).forEach(p => { const f = D.aiFake(word(), pool, p.ai, R(), taken); g.fakes[p.id] = f; taken.push(f); }); }
            function beginWrite() {
                g.phase = 'write'; g.fakes = {}; g.votes = {}; g.tab = null; g.turn = 0; g.seen = -1; botsWrite();
                if (phones) { g.wid = ++g.sid; send({id: g.wid, kind: 'texte', prompt: word().w, sub: i18n('Invente une fausse définition qui a l’air vraie. Mot {n} / {total}.', {n: String(g.round + 1), total: String(g.words.length)}), ends: c.wsec}); }
                api.save(); draw(true);
            }
            async function endWrite() {
                if (busy) return; busy = true;
                if (phones) { const s = await ctl.fresh(); if (s?.step?.id === g.wid) Object.entries(s.answers || {}).forEach(([id, a]) => { if (typeof a.v === 'string') g.fakes[id] = a.v; }); }
                g.tab = D.table(word(), Object.entries(g.fakes).map(([by, text]) => ({by, text})), `${c.seed}:${g.round}`);
                g.phase = 'vote'; g.votes = {}; g.turn = 0; g.seen = -1;
                const n = g.tab.defs.length; g.people.filter(p => p.ai).forEach(p => { g.votes[p.id] = D.aiVote(n, g.tab.truth, g.tab.own[p.id] ?? -1, p.ai, R()); });
                if (phones) { g.vid = ++g.sid; const own = {}; Object.entries(g.tab.own).forEach(([id, i]) => { if (/^[a-f0-9]{16}$/.test(id)) own[id] = i; }); send({id: g.vid, kind: 'vote', prompt: word().w, sub: i18n('Laquelle est la vraie définition ?'), choices: g.tab.defs.map(d => d.text), own, ends: c.wsec ? Math.max(30, Math.round(c.wsec * 0.7)) : 0}); }
                busy = false; api.save(); draw(true);
            }
            async function endVote() {
                if (busy) return; busy = true;
                if (phones) { const s = await ctl.fresh(); if (s?.step?.id === g.vid) Object.entries(s.answers || {}).forEach(([id, a]) => { if (Number.isInteger(a.v)) g.votes[id] = a.v; }); }
                const r = D.score(g.tab, g.votes); g.last = r;
                everyone().forEach(p => addScore(p.id, 0)); Object.entries(r.pts).forEach(([id, n]) => addScore(id, n));
                g.phase = 'reveal';
                if (phones) {
                    const rk = ranking(), feedback = {};
                    rk.forEach(x => { if (!/^[a-f0-9]{16}$/.test(x.id)) return; const v = g.votes[x.id], fooled = g.tab.own[x.id] != null ? r.counts[g.tab.own[x.id]] : 0, pts = r.pts[x.id] || 0;
                        feedback[x.id] = {ok: v === g.tab.truth || g.tab.found.includes(x.id), pts, score: x.score, rank: x.rank, text: `${v === g.tab.truth ? i18n('✓ Trouvé !') : i18n('✗ Raté.')} ${fooled ? i18n('{n} joueur(s) ont cru ta définition.', {n: String(fooled)}) : ''} +${pts}`}; });
                    send({id: ++g.sid, kind: 'resultat', prompt: word().w, choices: g.tab.defs.map(d => d.text), answer: g.tab.truth, feedback, board: rk.slice(0, 5).map(x => ({pseudo: x.name, score: x.score}))});
                }
                busy = false; api.save(); draw(true);
            }
            function nextRound() {
                if (g.round + 1 < g.words.length) { g.round++; beginWrite(); return; }
                const rk = ranking(); g.phase = 'end'; g.finished = true; g.status = rk[0] ? i18n('{name} gagne', {name: rk[0].name}) : i18n('Terminée');
                if (phones) { const feedback = {}; rk.forEach(x => { if (/^[a-f0-9]{16}$/.test(x.id)) feedback[x.id] = {ok: null, pts: 0, score: x.score, rank: x.rank, text: x.rank === 1 ? i18n('🏆 Tu gagnes !') : i18n('{r}ᵉ place', {r: String(x.rank)})}; }); send({id: ++g.sid, kind: 'fin', prompt: i18n('Le classement final'), feedback, board: rk.slice(0, 10).map(x => ({pseudo: x.name, score: x.score}))}); }
                api.save(); api.sidebar(); draw(true);
            }
            /* ── sur cet écran : écrire et voter à son tour ── */
            const todo = () => (g.phase === 'write' ? humansTodo(g.fakes) : humansTodo(g.votes));
            const many = () => g.people.filter(p => !p.ai).length > 1;
            function screenBody() {
                const W = word(), list = todo(), who = list[0], n = `<span class="jcz-num">${esc(i18n('Mot {n} / {total}', {n: String(g.round + 1), total: String(g.words.length)}))}</span>`;
                if ((g.phase === 'write' || g.phase === 'vote') && who && many() && g.seen !== who.id)
                    return `<div class="jcz-veil jp-veil"><p class="jf-big">🙈 ${esc(g.phase === 'write' ? i18n('{name}, à toi d’écrire : que les autres détournent les yeux.', {name: who.name}) : i18n('{name}, à toi de voter : que les autres détournent les yeux.', {name: who.name}))}</p><button type="button" class="button" data-jcz="lift">${esc(i18n('Je suis {name} : c’est à moi', {name: who.name}))}</button></div>`;
                if (g.phase === 'write' && who) return `<div class="jcz-stage"><div class="jcz-head">${n}<span class="muted">${esc(who.name)}</span></div><h3 class="jcz-q jcz-word">${esc(W.w)}</h3>
                    <form class="jcz-write" data-jcz-write><label>${esc(i18n('Ta fausse définition'))}<textarea name="def" rows="3" maxlength="150" required placeholder="${esc(i18n('Ex : petit pain rond qu’on mangeait le jour des noces'))}"></textarea></label>
                    <div class="jcz-acts"><button type="submit" class="button">${esc(i18n('Valider ma définition'))}</button></div></form>
                    <p class="muted jf-small">${esc(i18n('Encore à écrire : {names}', {names: list.map(p => p.name).join(', ')}))}</p></div>`;
                if (g.phase === 'vote' && who) { const own = g.tab.own[who.id];
                    return `<div class="jcz-stage"><div class="jcz-head">${n}<span class="muted">${esc(who.name)}</span></div><h3 class="jcz-q jcz-word">${esc(W.w)}</h3><p>${esc(i18n('{name}, laquelle est la vraie définition ?', {name: who.name}))}</p>
                    <div class="jcz-defs" role="group" aria-label="${esc(i18n('Les définitions'))}">${g.tab.defs.map((d, i) => `<button type="button" class="jcz-def jcz-l${i % 4}" data-jcz-vote="${i}" ${own === i ? 'disabled' : ''}><b>${LET[i]}</b><span>${esc(d.text)}</span>${own === i ? `<small>${esc(i18n('(ta définition)'))}</small>` : ''}</button>`).join('')}</div></div>`; }
                return '';
            }
            function revealBody() {
                const W = word(), r = g.last || {counts: []};
                return `<div class="jcz-stage"><div class="jcz-head"><span class="jcz-num">${esc(i18n('Mot {n} / {total}', {n: String(g.round + 1), total: String(g.words.length)}))}</span></div><h3 class="jcz-q jcz-word">${esc(W.w)}</h3>
                    <ol class="jcz-defs jcz-res">${g.tab.defs.map((d, i) => `<li class="jcz-def jcz-l${i % 4} ${d.truth ? 'is-good' : 'is-bad'}"><b>${d.truth ? '✓' : LET[i]}</b><span>${esc(d.text)}<small>${d.truth ? esc(i18n('la vraie définition')) : esc(i18n('inventée par {names}', {names: d.by.map(nameOf).join(', ')}))} · ${esc(i18n('{n} voix', {n: String(r.counts[i] || 0)}))}${Object.entries(g.votes).filter(([, v]) => v === i).length ? ` : ${esc(Object.entries(g.votes).filter(([, v]) => v === i).map(([id]) => nameOf(id)).join(', '))}` : ''}</small></span></li>`).join('')}</ol>
                    ${g.tab.found.length ? `<p class="jcz-why">${esc(i18n('Le vrai sens était connu de : {names} (+2).', {names: g.tab.found.map(nameOf).join(', ')}))}</p>` : ''}</div>
                    <section class="jcz-box"><h3>${esc(i18n('Le classement'))}</h3>${boardHtml(ranking(), 30)}</section>
                    <div class="jcz-acts"><button type="button" class="button" data-jcz="next">${esc(g.round + 1 < g.words.length ? i18n('Mot suivant ▶') : i18n('🏁 Le classement final'))}</button></div>`;
            }
            function phoneBody() {
                if (err) return `<div class="jcz-msg">${api.notice('warn', err)}</div><div class="jcz-acts"><button type="button" class="button" data-jcz="open">▶ ${esc(i18n('Ouvrir la salle'))}</button></div>`;
                if (!S?.on) return `<div class="jcz-msg">${api.notice('info', i18n('La salle des téléphones n’est pas ouverte.'))}</div><div class="jcz-acts"><button type="button" class="button" data-jcz="open">▶ ${esc(i18n('Ouvrir la salle'))}</button></div>`;
                const top = `<div class="jcz-top">${joinHtml(S, false)}<span class="jcz-tools"><button type="button" class="icon-button small" data-jcz="full" aria-label="${esc(i18n('Plein écran'))}">⛶</button><button type="button" class="ui-help" data-jcz="rules" aria-label="${esc(i18n('Les règles de ce jeu'))}">?</button></span></div>`;
                const total = everyone().length;
                if (g.phase === 'lobby') return `<div class="jcz-lobby">${joinHtml(S, true)}<section class="jcz-box"><h3>${esc(i18n('Les joueurs'))} (<span data-jcz-np>${S.players.length}</span>)</h3><div data-jcz-pl>${playersHtml(S)}</div>
                    ${g.people.length ? `<p class="muted jf-small">🤖 ${esc(g.people.map(p => p.name).join(', '))}</p>` : ''}</section>
                    <div class="jcz-acts"><button type="button" class="button" data-jcz="go" ${total >= 2 ? '' : 'disabled'}>▶ ${esc(i18n('Commencer'))}</button><button type="button" class="button secondary" data-jcz="full">⛶ ${esc(i18n('Plein écran'))}</button><button type="button" class="button secondary" data-jcz="close">🔒 ${esc(i18n('Fermer la salle'))}</button></div></div>`;
                const W = word(), n = `<span class="jcz-num">${esc(i18n('Mot {n} / {total}', {n: String(g.round + 1), total: String(g.words.length)}))}</span>`;
                if (g.phase === 'write' || g.phase === 'vote') {
                    const done = S.players.filter(p => p.answered).length;
                    return `${top}<div class="jcz-stage"><div class="jcz-head">${n}<b class="jcz-left" data-jcz-left aria-hidden="true">${S.step?.left || '∞'}</b></div><h3 class="jcz-q jcz-word">${esc(W.w)}</h3>
                        ${g.phase === 'vote' ? `<div class="jcz-defs">${g.tab.defs.map((d, i) => `<div class="jcz-def jcz-l${i % 4}"><b>${LET[i]}</b><span>${esc(d.text)}</span></div>`).join('')}</div>` : `<p class="jcz-lead">${esc(i18n('✍️ Sur vos téléphones : inventez une fausse définition qui a l’air vraie !'))}</p>`}
                        <p class="jcz-count" data-jcz-count role="status">${esc(g.phase === 'write' ? i18n('{a} / {b} ont écrit', {a: String(done), b: String(S.players.length)}) : i18n('{a} / {b} ont voté', {a: String(done), b: String(S.players.length)}))}</p>
                        <div class="jcz-acts"><button type="button" class="button" data-jcz="${g.phase === 'write' ? 'endwrite' : 'endvote'}">${esc(g.phase === 'write' ? i18n('Passer au vote ▶') : i18n('Voir le résultat ▶'))}</button></div></div>
                        <section class="jcz-box"><h3>${esc(i18n('Les joueurs'))}</h3><div data-jcz-pl>${playersHtml(S, false)}</div></section>`;
                }
                if (g.phase === 'reveal') return top + revealBody();
                return top + endBody();
            }
            function endBody() {
                const rk = ranking();
                return `<div class="jcz-stage jcz-end"><h3 class="jcz-q">🏆 ${esc(rk[0] ? i18n('{name} gagne !', {name: rk[0].name}) : i18n('La partie est finie'))}</h3>
                    <div class="jcz-podium">${rk.slice(0, 3).map(x => `<div class="jcz-pod jcz-p${x.rank}"><span>${x.rank}</span><b>${esc(x.name)}</b><small>${esc(i18n('{n} points', {n: String(x.score)}))}</small></div>`).join('')}</div></div>
                    <section class="jcz-box"><h3>${esc(i18n('Le classement'))}</h3>${boardHtml(rk, 30)}</section>
                    <section class="jcz-box"><h3>${esc(i18n('Les mots de la partie'))}</h3><dl class="jcz-words">${g.words.map(w => `<dt>${esc(w.w)}</dt><dd>${esc(w.d)}</dd>`).join('')}</dl></section>
                    ${phones ? `<div class="jcz-acts"><button type="button" class="button secondary" data-jcz="close">🔒 ${esc(i18n('Fermer la salle'))}</button></div>` : ''}`;
            }
            function body() {
                if (phones) return phoneBody();
                if (g.phase === 'reveal') return revealBody();
                if (g.phase === 'end') return endBody();
                return screenBody();
            }
            function draw(force = false) {
                const key = `${g.phase}:${g.round}:${g.seen}:${Object.keys(g.fakes).length}:${Object.keys(g.votes).length}:${!!S?.on}:${err}`;
                if (!force && key === drawnKey) return; drawnKey = key;
                host.innerHTML = `<div class="jcz jcz-dico" data-phase="${esc(g.phase)}">${phones ? '' : `<div class="jcz-top"><span class="jcz-tools"><button type="button" class="ui-help" data-jcz="rules" aria-label="${esc(i18n('Les règles de ce jeu'))}">?</button></span></div>`}${body()}</div>`;
                (host.querySelector('textarea[name=def]') || host.querySelector('[data-jcz="lift"], [data-jcz-vote]:not([disabled]), [data-jcz="next"], [data-jcz="go"]:not([disabled]), [data-jcz="open"]'))?.focus({preventScroll: true});
            }
            /** après un geste sur cet écran : la suite (le prochain, ou l'étape suivante) */
            function afterScreen() {
                g.seen = -1;
                if (!todo().length) { if (g.phase === 'write') endWrite(); else if (g.phase === 'vote') endVote(); return; }
                api.save(); draw(true);
            }
            function onState(s) {
                const was = S; S = s;
                if (!s?.on) { if (was?.on) draw(true); return; }
                const cur = g.phase === 'write' ? g.wid : g.phase === 'vote' ? g.vid : -1;
                if (cur > 0 && s.step?.id === cur) {
                    const conn = s.players.filter(p => p.connected);
                    if ((s.step.left === 0 && c.wsec) || (conn.length && conn.every(p => p.answered))) { if (g.phase === 'write') endWrite(); else endVote(); return; }
                    const tl = host.querySelector('[data-jcz-left]'); if (tl) tl.textContent = s.step.left ? String(s.step.left) : '∞';
                    const ct = host.querySelector('[data-jcz-count]'), done = s.players.filter(p => p.answered).length;
                    if (ct) ct.textContent = g.phase === 'write' ? i18n('{a} / {b} ont écrit', {a: String(done), b: String(s.players.length)}) : i18n('{a} / {b} ont voté', {a: String(done), b: String(s.players.length)});
                }
                const pl = host.querySelector('[data-jcz-pl]'), key = JSON.stringify(s.players.map(p => [p.id, p.pseudo, p.connected, p.answered]));
                if (pl && pl.dataset.k !== key) { pl.dataset.k = key; pl.innerHTML = playersHtml(s, g.phase === 'lobby'); const np = host.querySelector('[data-jcz-np]'); if (np) np.textContent = String(s.players.length); const go = host.querySelector('[data-jcz="go"]'); if (go) go.disabled = everyone().length < 2; }
            }
            async function open(force = false) {
                err = '';
                const r = await ctl.ensure(force);
                if (!r?.ok) { err = salleErr(r); S = null; draw(true); return; }
                if (r.fresh) { Object.assign(g, {round: 0, phase: 'lobby', fakes: {}, votes: {}, tab: null, scores: {}, finished: false}); api.save(); }
                if (g.phase === 'lobby') send({id: ++g.sid, kind: 'attente', prompt: i18n('La partie va commencer : regarde l’écran de la salle.'), sub: g.name});
                S = ctl.st; draw(true);
            }
            host.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b || !host.contains(b) || b.disabled) return;
                if (b.dataset.jczKick) { ctl?.kick(b.dataset.jczKick); return; }
                if (b.dataset.jczVote != null) { const who = todo()[0]; if (!who || g.phase !== 'vote') return; g.votes[who.id] = Number(b.dataset.jczVote); afterScreen(); return; }
                const a = b.dataset.jcz;
                if (a === 'lift') { const who = todo()[0]; if (who) { g.seen = who.id; draw(true); } }
                if (a === 'next') nextRound();
                if (a === 'go') beginWrite();
                if (a === 'endwrite') endWrite();
                if (a === 'endvote') endVote();
                if (a === 'open') open(true);
                if (a === 'full') fullscreen(host.closest('.jf-page') || host);
                if (a === 'rules') rules(i18n('Les règles : {name}', {name: i18n('Le dictionnaire des vieux mots')}), DRULES());
                if (a === 'close' && ctl) ctl.close().then(() => { S = {on: false}; draw(true); });
            }, {signal: api.signal});
            host.addEventListener('submit', e => {
                const f = e.target.closest('[data-jcz-write]'); if (!f) return; e.preventDefault();
                const who = todo()[0], v = f.elements.def.value.replace(/\s+/g, ' ').trim().slice(0, 150);
                if (!who || g.phase !== 'write') return;
                if (!v) { window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(f.elements.def, i18n('Écris une définition.')) : api.toast(i18n('Écris une définition.'), 'error'); return; }
                g.fakes[who.id] = v; afterScreen();
            }, {signal: api.signal});
            if (!phones && g.phase === 'write') botsWrite();
            draw(true);
            if (phones) open(false);
        },
    });
    // 📱 la même salle pour les jeux traditionnels (app-jeu-trad-telephones.js)
    window.LCNDA_JEUX_SALLE = {salle, noBridge, salleErr, joinHtml, playersHtml, B};
})();
