/* LCNDA — 🀄 Le jeu des trois tuiles (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-trois-tuiles-moteur.js).
 * Un tas de tuiles sur plusieurs étages : on prend une tuile libre (rien d’un étage plus haut ne la recouvre), elle va dans la barre,
 * rangée à côté de ses pareilles ; trois pareilles s’effacent. Barre pleine = perdu ; tas vidé = gagné. La partie est toujours faisable.
 * Réglages : cases de la barre, étages, sortes de tuiles (glissières, « Autre… » pour aller plus loin), taille de la grille, forme du tas,
 * tuiles (objets d’autrefois, portraits des ancêtres — jamais un vivant ni une fiche confidentielle —, initiales, métiers et lieux),
 * difficulté ou 60 niveaux avec étoiles, partie du jour, ↶ / 🔀 / 💡 limités ou non, chrono, sons doux, gros caractères, couleurs pour daltoniens.
 * Clavier : flèches de tuile libre en tuile libre, Entrée pour prendre ; M mélange, H indice, ⌘Z annule, Échap pause.
 * Invités et consultation : on joue, rien n’est enregistré (ni la partie, ni les records, ni les niveaux).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, E = () => window.LCNDA_TROIS_TUILES, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P() || !E()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const LV_KEY = 'lcnda-jeu-trois-tuiles-niveaux'; // les étoiles des niveaux : dans ce navigateur, comme les parties
    const lvAll = () => { try { const v = JSON.parse(localStorage.getItem(LV_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const lvSet = (n, st) => { if (ro()) return; const v = lvAll(); if ((Number(v[n]) || 0) < st) v[n] = st; try { localStorage.setItem(LV_KEY, JSON.stringify(v)); } catch (_) {} };
    const lvOpen = () => (ro() ? E().LEVELS : Math.min(E().LEVELS, 1 + Math.max(0, ...Object.keys(lvAll()).map(Number).filter(Boolean))));
    const starTxt = n => '★'.repeat(n) + '☆'.repeat(3 - n);
    const TILES = [['objets', 'Objets d’autrefois', '(horloge, clé, lettre, violon, bougie…)', '✓ joli, et marche sans base · ✗ —'],
        ['portraits', 'Portraits de mes ancêtres', '', '✓ on apprend leurs visages · ✗ il faut assez de photos (jamais un vivant ni une fiche confidentielle)'],
        ['initiales', 'Initiales et blasons de la famille', '', '✓ joue avec les noms · ✗ moins varié'],
        ['metiers', 'Métiers ou lieux de la famille', '', '✓ on découvre la famille en jouant · ✗ seulement si la base en a assez']];
    const DIFFS = [['facile', 'Facile', ': 2 étages, peu de sortes', '✓ pour les petits · ✗ vite fini', {Z: 2, K: 6, N: 7}],
        ['moyen', 'Moyen', ': 4 étages, barre de 7 cases', '✓ un bon défi · ✗ —', {Z: 4, K: 10, N: 7}],
        ['difficile', 'Difficile', ': 6 étages, beaucoup de sortes', '✓ pour les mordus · ✗ on perd souvent', {Z: 6, K: 12, N: 7}],
        ['niveaux', 'Les niveaux', ': 60 niveaux de plus en plus durs, avec des étoiles', '✓ on progresse · ✗ —', null]];
    const SHAPES = [['tas', '▦ Un tas carré', '✓ simple · ✗ —'], ['pyramide', '🔺 Pyramide', '✓ le sommet se voit bien · ✗ —'], ['arbre', '🌳 Arbre', '✓ joli · ✗ moins de tuiles'],
        ['maison', '🏠 Maison', '✓ joli · ✗ —'], ['coeur', '❤️ Cœur', '✓ pour offrir · ✗ moins de tuiles'], ['famille', '👪 La forme de l’arbre de la famille', '✓ une rangée par génération · ✗ il faut des ancêtres Sosa']];
    const SL = [['N', 'Cases de la barre', 3, 12, 20], ['Z', 'Étages du tas', 1, 6, 10], ['K', 'Sortes de tuiles', 3, 12, 32]];
    const SL2 = [['W', 'Largeur de la grille', 3, 12, 12], ['H', 'Hauteur de la grille', 2, 10, 10]];
    const LIM = {undos: [0, 1, 3, 'inf'], shuffles: [0, 1, 2, 5, 'inf'], hints: [0, 3, 5, 'inf']};
    const limClean = (k, v, d) => { const ok = LIM[k].map(String); return ok.includes(String(v)) ? (v === 'inf' ? 'inf' : Number(v)) : d; };
    const lab = v => (v === 'inf' ? i18n('Sans limite') : String(v));
    const RULES = () => `<p>${i18n('Prends une tuile <b>libre</b> : aucune tuile d’un étage plus haut ne la recouvre (les tuiles cachées sont plus sombres). Elle va dans la barre, rangée à côté de ses pareilles.')}</p>
        <ul><li>${i18n('<b>Trois tuiles pareilles</b> dans la barre s’effacent.')}</li>
        <li>${i18n('Si la barre est pleine, c’est perdu. Vide tout le tas pour gagner.')}</li>
        <li>${i18n('La partie est toujours faisable : il existe toujours une suite de prises gagnante au départ.')}</li></ul>
        <p>${i18n('↶ (⌘Z) défait la dernière prise ; 🔀 (M) mélange les tuiles du tas (en gardant la partie faisable quand c’est possible) ; 💡 (H) montre un coup sûr.')}</p>
        <p>${i18n('Au clavier : les flèches vont de tuile libre en tuile libre, Entrée prend la tuile.')}</p>`;
    const opts = c => (c.daily ? E().dailyOpts() : c.diff === 'niveaux' ? E().level(c.level) : {N: c.N, Z: c.Z, K: c.K, W: c.W, H: c.H, shape: c.shape, diff: c.diff, seed: c.seed});
    const sum = c => { const o = opts(c), n = E().positions({...o, shape: o.shape === 'famille' ? 'arbre' : o.shape}).length; return i18n('Environ {n} tuiles, {g} groupes de trois.', {n, g: n / 3}); };

    function sliderHtml([k, t, min, max, top], c, esc) {
        const v = Number(c[k]);
        return `<div class="ttu-sl"><label for="ttu-r-${k}"><b>${esc(i18n(t))}</b> : <output data-ttu-out="${k}">${v}</output></label>
            <input type="range" id="ttu-r-${k}" min="${min}" max="${max}" value="${Math.min(max, v)}" data-ttu="${k}" data-ui-done="has-number">
            ${top > max ? `<span class="ttu-other"><button type="button" class="button small secondary" data-ttu-other="${k}" aria-expanded="${v > max}">${esc(i18n('Autre…'))}</button>
            <input type="number" min="${min}" max="${top}" value="${v}" data-ttu-num="${k}" aria-label="${esc(i18n('{what} (jusqu’à {n})', {what: i18n(t), n: top}))}" ${v > max ? '' : 'hidden'}></span>` : ''}</div>`;
    }
    const radio = (name, v, cur, title, extra, pc, esc) => `<label><input type="radio" name="ttu-${name}" value="${esc(v)}" ${String(v) === String(cur) ? 'checked' : ''}><span><b>${esc(i18n(title))}</b>${extra ? ` ${esc(i18n(extra))}` : ''}<small class="ttu-pc">${esc(i18n(pc))}</small></span></label>`;
    function levelsHtml(c, esc) {
        const st = lvAll(), open = lvOpen();
        return Array.from({length: E().LEVELS}, (_, k) => k + 1).map(n => `<button type="button" class="ttu-lv ${Number(c.level) === n ? 'is-on' : ''}" data-ttu-lv="${n}" aria-pressed="${Number(c.level) === n}" ${n > open ? 'disabled' : ''} aria-label="${esc(i18n('Niveau {n}', {n}))}${st[n] ? ` · ${esc(starTxt(Number(st[n])))}` : ''}"><b>${n}</b><small>${st[n] ? starTxt(Number(st[n])) : n > open ? '🔒' : '·'}</small></button>`).join('');
    }

    J().register({
        key: 'troistuiles', short: 'Trois tuiles', icon: '🀄', label: '🀄 Jeu des trois tuiles', title: 'Jeu des trois tuiles', eyebrow: 'TROIS TUILES',
        desc: 'Prends une tuile libre : elle va dans la barre. Trois pareilles dans la barre s’effacent. Si la barre est pleine, c’est perdu ; vide tout le tas pour gagner.',
        rulesHint: 'La partie est toujours faisable. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les tuiles du dimanche', fieldsTitle: 'Le tas et les tuiles',
        scope: true, players: {min: 1, max: 1, def: 1}, unit: 'personne',
        defaults: () => ({scope: {kind: 'all', gen: 3}, tiles: 'objets', diff: 'moyen', N: 7, Z: 4, K: 10, W: 6, H: 5, shape: 'tas', level: 1,
            undos: 'inf', shuffles: 2, hints: 3, chrono: true, daily: false, sound: false, big: false, cb: false}),
        clean: c => ({...c, tiles: TILES.some(x => x[0] === c.tiles) ? c.tiles : 'objets', diff: DIFFS.some(x => x[0] === c.diff) ? c.diff : 'moyen',
            N: Math.max(3, Math.min(20, Math.round(Number(c.N)) || 7)), Z: Math.max(1, Math.min(10, Math.round(Number(c.Z)) || 4)), K: Math.max(3, Math.min(E().MAX_KINDS, Math.round(Number(c.K)) || 10)),
            W: Math.max(3, Math.min(12, Math.round(Number(c.W)) || 6)), H: Math.max(2, Math.min(10, Math.round(Number(c.H)) || 5)), shape: SHAPES.some(x => x[0] === c.shape) ? c.shape : 'tas',
            level: Math.max(1, Math.min(E().LEVELS, Math.round(Number(c.level)) || 1)), undos: limClean('undos', c.undos, 'inf'), shuffles: limClean('shuffles', c.shuffles, 2), hints: limClean('hints', c.hints, 3),
            chrono: c.chrono !== false, daily: !!c.daily, sound: !!c.sound, big: !!c.big, cb: !!c.cb}),
        ready: [{k: 'court', name: 'Partie courte', hint: 'Barre de 7 cases, 2 étages', cfg: {diff: 'facile', Z: 2, K: 6, N: 7, daily: false}},
            {k: 'jour', name: 'La partie du jour', hint: 'La même pour toute la famille ce jour-là', cfg: {daily: true}},
            {k: 'niveaux', name: 'Les 60 niveaux', hint: 'De plus en plus durs, avec des étoiles', cfg: {diff: 'niveaux', daily: false}}],
        fieldsHtml: (c, h) => `<div class="ttu-setup">
            <div class="ttu-sls" data-ttu-sls ${c.diff === 'niveaux' || c.daily ? 'hidden' : ''}>${SL.map(s => sliderHtml(s, c, h.esc)).join('')}</div>
            <p class="muted jf-small" data-ttu-sum>${h.esc(sum(c))}</p>
            ${c.daily ? `<p class="jf-small ttu-note">📅 ${h.esc(i18n('Partie du jour : les mêmes réglages et les mêmes tuiles pour toute la famille aujourd’hui.'))}</p>` : ''}
            <h4 class="ttu-h">${h.esc(i18n('Les tuiles'))}</h4><div class="ttu-radios" role="radiogroup" aria-label="${h.esc(i18n('Les tuiles'))}">${TILES.map(([v, t, x, pc]) => radio('tiles', v, c.tiles, t, x, pc, h.esc)).join('')}</div>
            <h4 class="ttu-h">${h.esc(i18n('La difficulté'))}</h4><div class="ttu-radios" role="radiogroup" aria-label="${h.esc(i18n('La difficulté'))}">${DIFFS.map(([v, t, x, pc]) => radio('diff', v, c.diff, t, x, pc, h.esc)).join('')}</div>
            <div class="ttu-lvs" data-ttu-lvs ${c.diff === 'niveaux' ? '' : 'hidden'} role="group" aria-label="${h.esc(i18n('Choisir le niveau'))}">${levelsHtml(c, h.esc)}</div>
            <details class="ttu-adv"><summary>⚙️ ${h.esc(i18n('Réglages avancés ▸'))}</summary>
              <div class="ttu-sls">${SL2.map(s => sliderHtml(s, c, h.esc)).join('')}</div>
              <h4 class="ttu-h">${h.esc(i18n('La forme du tas'))}</h4><div class="ttu-radios" role="radiogroup" aria-label="${h.esc(i18n('La forme du tas'))}">${SHAPES.map(([v, t, pc]) => radio('shape', v, c.shape, t, '', pc, h.esc)).join('')}</div>
              <div class="jf-row"><span class="jf-lab">↶ ${h.esc(i18n('Annulations'))}</span>${h.seg('undos', LIM.undos.map(v => [v, h.esc(lab(v))]), c.undos)}</div>
              <div class="jf-row"><span class="jf-lab">🔀 ${h.esc(i18n('Mélanges'))}</span>${h.seg('shuffles', LIM.shuffles.map(v => [v, h.esc(lab(v))]), c.shuffles)}</div>
              <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Indices'))}</span>${h.seg('hints', LIM.hints.map(v => [v, h.esc(lab(v))]), c.hints)}</div>
              <div class="jf-checks ttu-checks">${[['chrono', '⏱ Chrono', '✓ on se mesure · ✗ certains n’aiment pas être pressés'], ['daily', '📅 Partie du jour', '✓ la même pour toute la famille ce jour-là · ✗ les réglages sont fixés'],
                ['sound', '🔔 Sons doux', '✓ on entend les triplets s’effacer · ✗ du bruit (silence au départ)'], ['big', '🔠 Gros caractères', '✓ plus lisible · ✗ le tas prend plus de place'],
                ['cb', '🎨 Couleurs pour daltoniens', '✓ couleurs bien distinctes et une lettre sur chaque sorte · ✗ moins doux']].map(([k, t, pc]) => (window.LCNDA_UI?.toggleHtml ? window.LCNDA_UI.toggleHtml(i18n(t), {checked: !!c[k], attrs: `data-ttu-t="${k}"`, sub: i18n(pc)}) : h.toggle(`data-ttu-t="${k}"`, !!c[k], i18n(t)))).join('')}</div>
            </details></div>`,
        onSeg: (k, v, c) => { if (LIM[k]) c[k] = v === 'inf' ? 'inf' : Number(v); },
        onInput(t, c, form) {
            const q = s => form.querySelector(s);
            const upd = k => { const o = q(`[data-ttu-out="${k}"]`); if (o) o.value = o.textContent = String(c[k]); const n = q(`[data-ttu-num="${k}"]`); if (n && document.activeElement !== n) n.value = c[k]; const s = q(`[data-ttu-sum]`); if (s) s.textContent = sum(c); };
            if (t.dataset.ttu) { c[t.dataset.ttu] = Number(t.value); upd(t.dataset.ttu); return; }
            if (t.dataset.ttuNum) { const k = t.dataset.ttuNum, r = q(`[data-ttu="${k}"]`), v = Math.max(Number(t.min), Math.min(Number(t.max), Math.round(Number(t.value)) || Number(t.min))); c[k] = v; if (r) r.value = Math.min(Number(r.max), v); upd(k); return; }
            if (t.name === 'ttu-tiles') c.tiles = t.value;
            if (t.name === 'ttu-shape') { c.shape = t.value; upd('N'); }
            if (t.name === 'ttu-diff') {
                c.diff = t.value; const d = DIFFS.find(x => x[0] === c.diff);
                if (d?.[4]) { Object.assign(c, d[4]); ['N', 'Z', 'K'].forEach(k => { const r = q(`[data-ttu="${k}"]`); if (r) r.value = Math.min(Number(r.max), c[k]); const n = q(`[data-ttu-num="${k}"]`); if (n) n.hidden = c[k] <= Number(r?.max || 99); upd(k); }); }
                const lv = q('[data-ttu-lvs]'), sl = q('[data-ttu-sls]'); if (lv) lv.hidden = c.diff !== 'niveaux'; if (sl) sl.hidden = c.diff === 'niveaux' || c.daily; upd('N');
            }
        },
        onChange(t, c, form) {
            if (t.dataset.ttuT) { c[t.dataset.ttuT] = t.checked; if (t.dataset.ttuT === 'daily') { const sl = form.querySelector('[data-ttu-sls]'); if (sl) sl.hidden = c.diff === 'niveaux' || c.daily; const s = form.querySelector('[data-ttu-sum]'); if (s) s.textContent = sum(c); } return; }
            if (t.name?.startsWith('ttu-') || t.dataset.ttu || t.dataset.ttuNum) this.onInput(t, c, form);
        },
        bindFields(form, c, save) {
            form.addEventListener('click', e => {
                const o = e.target.closest('[data-ttu-other]');
                if (o) { e.preventDefault(); const n = form.querySelector(`[data-ttu-num="${o.dataset.ttuOther}"]`); if (!n) return; n.hidden = !n.hidden; o.setAttribute('aria-expanded', String(!n.hidden)); if (!n.hidden) n.focus(); return; }
                const b = e.target.closest('[data-ttu-lv]');
                if (b && !b.disabled) { e.preventDefault(); c.level = Number(b.dataset.ttuLv); form.querySelectorAll('[data-ttu-lv]').forEach(x => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); }); const s = form.querySelector('[data-ttu-sum]'); if (s) s.textContent = sum(c); save(); }
            });
        },
        start(c, {people}) {
            const o = opts(c), Lg = window.LCNDA_JEUX_LOGIQUE, rand = Lg.rng(`${o.seed}:tuiles`);
            let note = '';
            if (o.shape === 'famille') {
                const by = new Map(); (people || []).forEach(p => { if (p.gen >= 1) by.set(p.gen, (by.get(p.gen) || 0) + 1); });
                const gens = [...by.keys()].sort((a, b) => b - a);
                if (gens.length >= 2) o.rows = gens.map(g => by.get(g)); else { o.shape = 'arbre'; note = i18n('Pas assez d’ancêtres Sosa pour la forme de la famille : le tas prend la forme d’un arbre.'); }
            }
            const s = E().create(o), pool = E().faces(c.tiles, c.tiles === 'objets' ? [] : people || [], E().MAX_KINDS, rand);
            if (c.tiles !== 'objets' && pool.family < s.K) note = (note ? note + ' ' : '') + i18n('La généalogie choisie n’a pas assez de tuiles de la famille : des objets d’autrefois complètent le jeu.');
            return {s, faces: pool.faces, family: pool.family, opts: {...o, rows: o.rows || null}, hist: [], undos: 0, shufflesUsed: 0, hintsUsed: 0, undosUsed: 0, ms: 0, finished: false, note,
                status: i18n('{n} tuiles dans le tas', {n: s.tiles.length})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Lg = window.LCNDA_JEUX_LOGIQUE, M = E(), s = () => g.s;
            const save = () => (ro() ? true : api.save());
            const recKeyOf = () => (g.opts?.level ? `niveau-${g.opts.level}` : c.daily ? 'jour' : `${c.diff}-${c.N}`);
            let cur = -1, hint = null, msg = g.note || '', shake = -1, kb = false, actx = null;
            const left = (k, used) => (c[k] === 'inf' ? Infinity : Math.max(0, Number(c[k]) - (Number(g[used]) || 0)));
            const leftTxt = (k, used) => (c[k] === 'inf' ? '∞' : String(left(k, used)));
            const over = () => !!s().over;
            const live = (() => { let el = host.parentElement.querySelector('[data-ttu-live]'); if (!el) { el = document.createElement('p'); el.className = 'sr-only ttu-live'; el.setAttribute('aria-live', 'polite'); el.dataset.ttuLive = '1'; host.after(el); } return el; })();
            const say = t => { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); };
            const sh = Pl.shell(host, g, api, {
                game: 'troistuiles', title: 'Jeu des trois tuiles', rulesHtml: RULES,
                canUndo: () => (g.hist || []).length > 0 && left('undos', 'undosUsed') > 0, hints: () => (c.hints === 'inf' ? '∞' : c.hints ? left('hints', 'hintsUsed') : null), onUndo: undo, onHint: giveHint,
                onPause: () => { save(); draw(); },
                keys: e => {
                    if (sh.paused || e.ctrlKey || e.metaKey || e.altKey) return false;
                    const k = e.key.toLowerCase();
                    if (k === 'm') { e.preventDefault(); shuffle(); return true; }
                    if (k === 'h' && c.hints === 'inf') { e.preventDefault(); giveHint(); return true; }
                    return false;
                },
                menu: () => [{icon: '🔀', label: i18n('Mélanger les tuiles du tas'), run: shuffle}],
            });
            host.classList.toggle('ttu-nochrono', !c.chrono);
            const F = i => g.faces[s().tiles[i].f] || {k: 'o', e: '?', t: '?'};
            const faceName = f => (f.k === 'p' ? f.name : f.k === 'o' ? i18n(f.t, {ctx: 'troistuiles'}) : f.k === 'i' ? i18n('Initiales {t}', {t: f.t}) : f.t);
            function faceHtml(f, W, fi) {
                const mark = c.cb ? `<i class="ttu-mk" aria-hidden="true">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[fi % 36]}</i>` : '';
                if (f.k === 'p') return `${mark}<span class="ttu-pt">${api.avatar(f, Math.max(18, Math.round(W * 0.6)))}</span>${W >= 44 ? `<small>${esc(f.first || f.name)}</small>` : ''}`;
                if (f.k === 'i') return `${mark}<span class="ttu-shield">${esc(f.t)}</span>`;
                if (f.k === 'j' || f.k === 'l') return `${mark}<span class="ttu-e ttu-e-s" aria-hidden="true">${f.k === 'j' ? '🛠' : '📍'}</span><small class="ttu-txt">${esc(W >= 44 ? f.t : f.t.slice(0, 5))}</small>`;
                return `${mark}<span class="ttu-e" aria-hidden="true">${esc(f.e)}</span>${W >= 54 ? `<small>${esc(i18n(f.t, {ctx: 'troistuiles'}))}</small>` : ''}`;
            }
            const beep = (f = 660) => {
                if (!c.sound) return;
                try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), gn = actx.createGain(), t = actx.currentTime; o.type = 'sine'; o.frequency.value = f; gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.07, t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); o.connect(gn).connect(actx.destination); o.start(t); o.stop(t + 0.3); } catch (_) {}
            };
            function click(i) {
                if (over() || sh.paused) return;
                const st = s(); if (!st.alive[i]) return;
                if (!M.isFree(st, i)) { shake = i; msg = i18n('Cette tuile est cachée : prends d’abord celles qui sont posées dessus.'); draw(); return; }
                const name = faceName(F(i)), r = M.take(st, i); if (!r.ok) return;
                g.hist = [...(g.hist || []), {t: 'p', i: r.h.i, bar: r.h.bar}].slice(-400); hint = null; msg = '';
                cur = nearest(i);
                if (r.cleared != null) { beep(784); say(i18n('Trois « {name} » effacées.', {name})); } else { beep(523); say(i18n('{name} dans la barre : {n} cases prises sur {N}.', {name, n: st.bar.length, N: st.N})); }
                if (st.over === 'win') win(); else if (st.over === 'lose') lose(); else g.status = i18n('{n} tuiles dans le tas', {n: M.left(st)});
                save(); draw();
            }
            function win() {
                sh.settle(); g.finished = true; const t = Pl.fmt(sh.elapsed()), used = (g.undosUsed || 0) + (g.shufflesUsed || 0) + (g.hintsUsed || 0);
                g.status = i18n('Gagné en {t}', {t});
                if (g.opts?.level) { g.stars = M.stars(used); lvSet(g.opts.level, g.stars); msg = i18n('{stars} Niveau {n} réussi !', {stars: starTxt(g.stars), n: g.opts.level}); }
                if (!ro()) { const sec = Math.max(1, Math.round(sh.elapsed() / 1000)), rec = Pl.records.add('troistuiles', recKeyOf(), 'w', g.undosUsed ? null : {v: sec, label: Pl.fmt(sec * 1000), low: true}, {g, id: `w${(g.hist || []).length}`}); if (rec.newBest) msg = (msg ? msg + ' ' : '') + i18n('🏆 Nouveau record : {t} !', {t}); }
                beep(988); say(i18n('Le tas est vide : gagné en {t} !', {t})); api.sidebar();
            }
            function lose() {
                sh.settle(); g.finished = true; g.status = i18n('Perdu : la barre est pleine');
                if (!ro()) Pl.records.add('troistuiles', recKeyOf(), 'l', null, {g, id: `l${(g.hist || []).length}`});
                beep(220); say(i18n('La barre est pleine : c’est perdu.')); api.sidebar();
            }
            function undo() {
                if (!(left('undos', 'undosUsed') > 0)) return;
                const h = (g.hist || []).pop(); if (!h) return; const st = s();
                if (h.t === 'p') { M.undo(st, h); cur = h.i; } else { h.faces.forEach((f, i) => { st.tiles[i].f = f; }); st.plan = h.plan; }
                g.undosUsed = (g.undosUsed || 0) + 1; g.undos = g.undosUsed; g.finished = false; hint = null; msg = ''; g.status = i18n('{n} tuiles dans le tas', {n: M.left(st)});
                save(); api.sidebar(); draw();
            }
            function shuffle() {
                if (over() || sh.paused) return;
                if (!(left('shuffles', 'shufflesUsed') > 0)) { msg = i18n('Plus de mélange pour cette partie.'); draw(); return; }
                const r = M.reshuffle(s(), Lg.rng(`${c.seed}:m${g.shufflesUsed || 0}:${(g.hist || []).length}`)); if (!r) return;
                g.shufflesUsed = (g.shufflesUsed || 0) + 1; g.hist = [...(g.hist || []), {t: 'm', faces: r.before.faces, plan: r.before.plan}].slice(-400); hint = null;
                msg = r.sure ? i18n('🔀 Les tuiles du tas sont mélangées : la partie reste faisable.') : i18n('🔀 Mélangé, mais depuis cette barre aucune suite gagnante n’a pu être garantie.');
                say(msg); save(); draw();
            }
            function giveHint() {
                if (over() || sh.paused || !(left('hints', 'hintsUsed') > 0)) return;
                const h = M.hint(s());
                if (h.i == null) { msg = h.lost ? i18n('Plus aucune suite gagnante depuis ici : ↶ Annuler ou 🔀 Mélanger.') : ''; draw(); return; }
                hint = h.i; cur = h.i; kb = true; g.hintsUsed = (g.hintsUsed || 0) + 1;
                msg = h.sure ? i18n('💡 Ce coup est sûr : la partie reste gagnable.') : i18n('💡 Une bonne idée, sans garantie (le tas est trop grand pour tout vérifier).');
                say(`${msg} ${faceName(F(h.i))}`); save(); draw();
            }
            /** la tuile libre la plus proche (au clavier, après une prise) ; dir : [dx, dy] pour les flèches */
            function nearest(from, dir = null) {
                const st = s(), free = M.freeList(st), t0 = st.tiles[from] || {x: 0, y: 0};
                let best = -1, bd = Infinity;
                free.forEach(i => {
                    if (i === from) return; const t = st.tiles[i], dx = t.x - t0.x, dy = t.y - t0.y;
                    let d;
                    if (dir) { const a = dx * dir[0] + dy * dir[1], p = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]); if (a <= 0) return; d = a + p * 2; } else d = Math.abs(dx) + Math.abs(dy);
                    if (d < bd) { bd = d; best = i; }
                });
                return best >= 0 ? best : (free[0] ?? -1);
            }
            function draw() {
                const st = s(), tiles = st.tiles, focusIn = host.contains(document.activeElement) && document.activeElement?.matches('.ttu-t');
                const maxX = Math.max(...tiles.map(t => t.x)) + 2, maxY = Math.max(...tiles.map(t => t.y)) + 2, zMax = Math.max(...tiles.map(t => t.z));
                const avail = Math.max(250, Math.min(900, (host.clientWidth || 800) - (window.innerWidth < 900 ? 54 : 374))); // le cadre, puis la table et son bord
                const minW = c.big ? 34 : window.innerWidth < 900 ? 20 : 24, W = Math.max(minW, Math.min(c.big ? 80 : 64, Math.floor((avail - 8 - zMax * 3) / (maxX / 2)))), H = Math.round(W * 1.15), dz = Math.max(2, Math.round(W / 12));
                const free = new Set(M.freeList(st));
                if (!free.has(cur)) cur = free.size ? [...free][0] : -1;
                const o = g.opts || {}, place = o.level ? i18n('Niveau {n}', {n: o.level}) : c.daily ? i18n('Partie du jour') : i18n((DIFFS.find(x => x[0] === c.diff) || DIFFS[1])[1]);
                api.sub([place, i18n('{n} cases', {n: st.N}), i18n('{n} étages', {n: zMax + 1}), i18n('{n} sortes', {n: st.K || ''}), i18n((TILES.find(x => x[0] === c.tiles) || TILES[0])[1])].join(' · '));
                const order = tiles.map((t, i) => i).filter(i => st.alive[i]).sort((a, b) => tiles[a].z - tiles[b].z || tiles[a].y - tiles[b].y || tiles[a].x - tiles[b].x);
                const body = order.map(i => {
                    const t = tiles[i], f = F(i), fr = free.has(i);
                    const cls = ['ttu-t', `is-${f.k}`, fr ? 'is-free' : 'is-blocked', hint === i ? 'is-hint' : '', shake === i ? 'is-shake' : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="${cls}" data-i="${i}" data-c="${t.f % 12}" style="left:${t.x * W / 2 + (zMax - t.z) * dz}px;top:${t.y * H / 2 + (zMax - t.z) * dz}px;z-index:${t.z * 1000 + t.y * 30 + t.x}" tabindex="${fr && i === cur ? 0 : -1}" ${fr ? '' : 'aria-disabled="true"'} aria-label="${esc(faceName(f))}, ${esc(fr ? i18n('libre') : i18n('cachée'))}">${faceHtml(f, W, t.f)}</button>`;
                }).join('');
                const slots = Array.from({length: st.N}, (_, k) => { const i = st.bar[k]; if (i == null) return `<span class="ttu-slot" role="listitem" aria-label="${esc(i18n('case vide'))}"></span>`; const f = F(i); return `<span class="ttu-slot is-f is-${f.k}" role="listitem" data-c="${tiles[i].f % 12}" aria-label="${esc(faceName(f))}">${faceHtml(f, 40, tiles[i].f)}</span>`; }).join('');
                const won = st.over === 'win', lost = st.over === 'lose';
                const status = won ? `🏆 ${esc(i18n('Le tas est vide : gagné en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : lost ? `🧱 ${esc(i18n('La barre est pleine : c’est perdu.'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('{n} tuiles dans le tas', {n: M.left(st)}));
                const nextLv = won && o.level && o.level < M.LEVELS;
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: M.left(st)}])}
                  <div class="goose-game-layout ttu ${c.big ? 'is-big' : ''} ${c.cb ? 'is-cb' : ''}"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="ttu-game ${sh.paused ? 'jp-hide' : ''}">
                      <div class="ttu-scroll"><div class="ttu-pile" style="width:${maxX * W / 2 + zMax * dz + 6}px;height:${maxY * H / 2 + zMax * dz + 6}px;--w:${W}px;--h:${H}px" role="group" aria-label="${esc(i18n('Le tas de tuiles'))}" data-ttu-pile>${body}</div></div>
                      <div class="ttu-bar ${st.N > 10 ? 'is-long' : ''} ${st.bar.length >= st.N - 1 && !won ? 'is-full' : ''}" style="--n:${st.N};--half:${Math.ceil(st.N / 2)}" role="list" aria-label="${esc(i18n('La barre : {n} cases prises sur {N}', {n: st.bar.length, N: st.N}))}">${slots}</div>
                      <div class="ttu-act">
                        <button type="button" class="button small secondary" data-ttu-undo ${(g.hist || []).length && left('undos', 'undosUsed') > 0 ? '' : 'disabled'}>↶ ${esc(i18n('Annuler'))} <small>(${esc(leftTxt('undos', 'undosUsed'))})</small></button>
                        <button type="button" class="button small secondary" data-ttu-mix ${over() || !(left('shuffles', 'shufflesUsed') > 0) ? 'disabled' : ''}>🔀 ${esc(i18n('Mélanger', {ctx: 'mahjong'}))} <small>(${esc(leftTxt('shuffles', 'shufflesUsed'))})</small></button>
                        <button type="button" class="button small secondary" data-ttu-hint ${over() || !(left('hints', 'hintsUsed') > 0) ? 'disabled' : ''}>💡 ${esc(i18n('Indice', {ctx: 'jeu'}))} <small>(${esc(leftTxt('hints', 'hintsUsed'))})</small></button>
                        ${nextLv ? `<button type="button" class="button small" data-ttu-next>▶ ${esc(i18n('Niveau {n}', {n: o.level + 1}))}</button>` : ''}
                      </div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${/^(🏆|★)/.test(msg) ? 'jp-newrec' : 'jf-small jpe-news'}">${esc(msg)}</p>` : ''}
                      ${lost ? `<p class="jf-small">${esc(left('undos', 'undosUsed') > 0 ? i18n('↶ Annuler pour reprendre, ou ↻ Rejouer.') : i18n('↻ Rejouer pour une nouvelle donne.'))}</p>` : ''}
                      ${g.undosUsed && !won ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : ''}
                      ${ro() ? `<p class="muted jf-small">${esc(i18n('Mode consultation : on joue, rien n’est enregistré.'))}</p>` : Pl.records.html('troistuiles', recKeyOf(), place)}
                      <p class="muted jf-small">${esc(i18n('Touche une tuile libre. Flèches et Entrée au clavier. ⌘Z annule, H un indice, M mélange, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, pile = host.querySelector('[data-ttu-pile]');
                pile?.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { kb = e.detail === 0; click(Number(b.dataset.i)); } }, sig);
                pile?.addEventListener('keydown', e => {
                    const d = {ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1]}[e.key]; if (!d) return;
                    e.preventDefault(); const b = e.target.closest('[data-i]'); const n = nearest(b ? Number(b.dataset.i) : cur, d); if (n < 0) return;
                    pile.querySelectorAll('[data-i]').forEach(x => { x.tabIndex = -1; }); const nb = pile.querySelector(`[data-i="${n}"]`); cur = n; if (nb) { nb.tabIndex = 0; nb.focus(); }
                }, sig);
                host.querySelector('[data-ttu-undo]')?.addEventListener('click', undo, sig);
                host.querySelector('[data-ttu-mix]')?.addEventListener('click', shuffle, sig);
                host.querySelector('[data-ttu-hint]')?.addEventListener('click', giveHint, sig);
                host.querySelector('[data-ttu-next]')?.addEventListener('click', nextLevel, sig);
                if ((focusIn || kb) && cur >= 0) pile?.querySelector(`[data-i="${cur}"]`)?.focus({preventScroll: true});
                shake = -1; kb = false;
            }
            function nextLevel() {
                const n = (g.opts?.level || 0) + 1; if (n > M.LEVELS) return;
                const o = M.level(n), st = M.create(o);
                sh.settle();
                Object.assign(g, {s: st, opts: o, hist: [], undos: 0, undosUsed: 0, shufflesUsed: 0, hintsUsed: 0, ms: 0, finished: false, stars: 0, note: '', status: i18n('{n} tuiles dans le tas', {n: st.tiles.length})});
                g.cfg.level = n; delete g._rec; msg = ''; hint = null; cur = -1; kb = true;
                save(); api.sidebar(); draw();
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); save(); try { actx?.close(); } catch (_) {} live.remove(); });
            draw();
        },
    });
})();
