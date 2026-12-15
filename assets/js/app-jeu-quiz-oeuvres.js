/* LCNDA — 🎲 Jeux de la famille : 🎨 Quiz des œuvres (catalogue raisonné, outil 21 de docs/design/catalogue-raisonne-plus.html).
 * Une œuvre en photo : son année, sa technique, son titre ou le lieu où elle a été faite ? Quatre réponses, les mauvaises viennent du même catalogue.
 * Même cadre que « 🛠 Le bon métier » (quizMount de app-jeu-famille3.js : joueurs, ordinateurs, 💡, ↶, record).
 * Les œuvres sont seulement LUES (GET catplus op quiz) ; en consultation, jamais les œuvres d'un artiste vivant ou confidentiel.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, F3 = () => window.LCNDA_FAMILLE3_UI, U = () => window.LCNDA_FAMILLE2_UI, L = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !F3()?.quizMount || !U()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    let cache = null;
    const load = async () => { if (cache) return cache; const r = await window.LCNDA_APP.api('catplus', {op: 'quiz'}); cache = Array.isArray(r.works) ? r.works : []; setTimeout(() => { cache = null; }, 60000); return cache; };
    const ASK = {year: 'En quelle année ?', technique: 'Quelle technique ?', title: 'Quel est son titre ?', place: 'Où a-t-elle été faite ?'};
    const valOf = (w, k) => (k === 'year' ? (w.year ? String(w.year) : '') : String(w[k] || '').trim());
    /** les questions : pour chaque œuvre, une sorte de question qui a au moins 3 autres réponses dans le même catalogue */
    const questions = (list, n, seed) => {
        const R = L().rng(seed), shuffle = a => L().shuffle(a, R), out = [];
        for (const w of shuffle([...list])) {
            if (out.length >= n) break;
            const same = list.filter(x => x.artist_id === w.artist_id && x.id !== w.id);
            for (const k of shuffle(Object.keys(ASK))) {
                const good = valOf(w, k); if (!good) continue;
                const wrong = [...new Set(same.map(x => valOf(x, k)).filter(v => v && v !== good))]; if (wrong.length < 3) continue;
                out.push({id: w.id, k, img: w.img, artist: w.artist, title: w.title, good, choices: shuffle([good, ...shuffle(wrong).slice(0, 3)])}); break;
            }
        }
        return out;
    };
    const RULES = `<p>${esc(i18n('Une œuvre du catalogue s’affiche. Trouve son année, sa technique, son titre ou le lieu où elle a été faite, parmi quatre réponses.'))}</p><p>${esc(i18n('Les mauvaises réponses viennent du même catalogue : c’est là que c’est difficile !'))}</p>`;
    J().register({
        key: 'quiz_oeuvres', short: 'Quiz des œuvres', icon: '🎨', label: '🎨 Quiz des œuvres', title: 'Quiz des œuvres', eyebrow: 'QUIZ DES ŒUVRES',
        desc: 'Une œuvre en photo : son année, sa technique, son titre ou son lieu ? Les réponses viennent du même catalogue raisonné.',
        rulesHint: 'Choisis la bonne réponse parmi 4. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les tableaux de la famille', fieldsTitle: 'Les questions',
        scope: false, players: {min: 1, max: 4, def: 1}, playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}), onChange: (t, c) => U().onLevel(t, c), playerFields: U().levelField,
        defaults: () => ({n: 10, hints: 3, artists: []}),
        clean: c => ({...U().cleanPlayers(c), n: F3().cleanN(c.n), hints: U().cleanHints(c.hints), artists: (Array.isArray(c.artists) ? c.artists : []).map(Number).filter(n => n > 0).slice(0, 50)}),
        onSeg: (k, v, c) => { if (k === 'n') c.n = Number(v); if (k === 'hints') c.hints = Number(v); },
        fieldsHtml: (c, h) => `${F3().nHtml(c, h)}${U().hintsHtml(c, h)}<div class="jf-row"><span class="jf-lab">🎨 ${h.esc(i18n('Les artistes'))}</span><div class="jf-checks" data-jqo-artists>${h.esc(i18n('Chargement…'))}</div></div>`,
        bindFields(form, c, save) {
            const box = form.querySelector('[data-jqo-artists]'); if (!box) return;
            load().then(ws => { const by = new Map(); ws.forEach(w => { const a = by.get(w.artist_id) || {id: w.artist_id, name: w.artist, n: 0}; a.n++; by.set(w.artist_id, a); });
                const list = [...by.values()].filter(a => a.n >= 4).sort((a, b) => b.n - a.n);
                box.innerHTML = list.length ? list.map(a => `<label class="checkbox-line"><input type="checkbox" data-jqo-a="${a.id}" ${!c.artists.length || c.artists.includes(a.id) ? 'checked' : ''}> ${esc(a.name)} <small class="muted">(${a.n})</small></label>`).join('') : `<span class="muted">${esc(i18n('Il faut au moins 4 œuvres avec une photo dans un catalogue raisonné.'))}</span>`;
                box.addEventListener('change', () => { const on = [...box.querySelectorAll('[data-jqo-a]:checked')].map(x => Number(x.dataset.jqoA)); c.artists = on.length === list.length ? [] : on; save(); });
            }).catch(e => { box.textContent = e.message; });
        },
        async start(c) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            let ws = []; try { ws = await load(); } catch (e) { return {error: e.message}; }
            if (c.artists.length) ws = ws.filter(w => c.artists.includes(w.artist_id));
            const qs = questions(ws, c.n * c.players.length, c.seed);
            if (qs.length < Math.min(c.n * c.players.length, 5)) return {error: i18n('Pas assez d’œuvres avec photo, date, technique ou titre dans ces catalogues (il faut au moins 5 questions).')};
            return {qs, i: 0, pick: null, removed: [], hist: [], hintsLeft: c.hints, scores: c.players.map(() => 0), ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount: F3().quizMount({
            key: 'quiz_oeuvres', title: 'Quiz des œuvres', rulesHtml: RULES, recKey: c => `n${c.n}`,
            question: (q, g, api) => `<div class="jf3-one"><img src="${api.esc(q.img)}" alt="" style="display:block;max-width:min(100%,360px);max-height:280px;object-fit:contain;border:2px solid var(--ink,#111);margin:0 auto"><small>${api.esc(q.artist)}${q.k !== 'title' ? ` · « ${api.esc(q.title)} »` : ''}</small></div><p class="jf-big jf3-ask">${api.esc(i18n(ASK[q.k]))}</p>`,
            choices: q => q.choices, good: q => q.good, label: v => v,
            aiPick: (q, level, R) => { const p = level === 'facile' ? 0.45 : level === 'difficile' ? 0.88 : 0.68; const bad = q.choices.filter(x => x !== q.good); return R() < p ? q.good : bad[Math.floor(R() * bad.length)]; },
            half: (q, R) => q.choices.filter(x => x !== q.good).sort(() => R() - 0.5).slice(0, 2),
            explain: (q, g, api, k) => (k.ok ? '' : `<p><b>${api.esc(i18n('C’était : {v}', {v: q.good}))}</b></p>`),
        }),
    });
})();
