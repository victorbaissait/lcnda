/* LCNDA — 💧 Le démineur des archives humides (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ;
 * moteur app-jeu-demineur-moteur.js). Les cases sont des boîtes d'archives, les mines des taches d'humidité.
 * 3 tailles (9 × 9, 16 × 16, 16 × 30) et une salle sur mesure ; le premier clic est toujours sûr ; étiquette (drapeau) au clic
 * droit, à l'appui long ou avec le mode « 🏷 Étiqueter » ; ↶ annule (même une tache ouverte), mais la partie ne compte plus
 * pour le record (meilleur temps par taille).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, D = () => window.LCNDA_DEMINEUR, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const LV = [['facile', 'Petite salle'], ['moyen', 'Salle moyenne'], ['difficile', 'Grande réserve'], ['perso', 'Sur mesure']];
    const RULES = () => `<p>${i18n('La salle d’archives est pleine de boîtes. Certaines cachent une <b>tache d’humidité</b> : il ne faut pas les ouvrir.')}</p>
        <ul><li>${i18n('<b>Ouvrir une boîte</b> : clic (ou toucher). Elle montre combien de ses 8 voisines sont humides. Une boîte à 0 ouvre toutes ses voisines.')}</li>
        <li>${i18n('<b>Étiqueter</b> une boîte qu’on croit humide : clic droit, appui long, la touche F, ou le mode « 🏷 Étiqueter ».')}</li>
        <li>${i18n('<b>Toucher un chiffre</b> dont toutes les taches voisines sont étiquetées ouvre ses autres voisines d’un coup.')}</li>
        <li>${i18n('Le <b>premier clic</b> n’est jamais humide. On gagne quand toutes les boîtes sèches sont ouvertes.')}</li></ul>
        <p>${i18n('↶ (⌘Z) défait le dernier geste, même une tache ouverte, mais la partie ne compte plus pour le record. Clavier : flèches, Entrée pour ouvrir, F pour étiqueter.')}</p>`;
    const levelOf = c => (c.level === 'perso' ? D().clean(c.r, c.c, c.m) : D().LEVELS[c.level] || D().LEVELS.facile);
    J().register({
        key: 'demineur', short: 'Démineur', icon: '💧', label: '💧 Le démineur des archives humides', title: 'Le démineur des archives humides', eyebrow: 'DÉMINEUR',
        desc: 'Ouvre les boîtes d’archives sans toucher aux taches d’humidité : chaque boîte ouverte dit combien de ses voisines sont humides.',
        rulesHint: 'Le premier clic est toujours sûr ; clic droit ou appui long pour étiqueter. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les archives de la cave', fieldsTitle: 'La salle d’archives',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({level: 'facile', r: 12, c: 12, m: 20, marks: false, hints: 3}),
        clean: c => { const k = D().clean(c.r, c.c, c.m); return {...c, level: LV.some(x => x[0] === c.level) ? c.level : 'facile', ...k, marks: !!c.marks, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3}; },
        ready: [{k: 'petit', name: 'Petite salle', hint: '9 × 9, 10 taches', cfg: {level: 'facile'}}, {k: 'moyen', name: 'Salle moyenne', hint: '16 × 16, 40 taches', cfg: {level: 'moyen'}}, {k: 'grand', name: 'Grande réserve', hint: '16 × 30, 99 taches', cfg: {level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la salle'))}</span>${h.seg('level', LV.map(([v, t]) => [v, h.esc(i18n(t))]), c.level)}</div>
            <div class="jdm-perso" data-jdm-perso ${c.level === 'perso' ? '' : 'hidden'}><div class="jf-grid2"><div data-jdm-r></div><div data-jdm-c></div></div><div data-jdm-m></div></div>
            <p class="muted jf-small" data-jdm-sum></p>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            <div class="jf-checks">${h.toggle('data-jdm-marks', c.marks, i18n('❔ Marque « ? » en plus de l’étiquette (au 2e clic droit)'))}</div>`,
        bindFields(form, c, save, {range}) {
            const sum = () => { const k = levelOf(c), el = form.querySelector('[data-jdm-sum]'); if (el) el.textContent = i18n('{r} × {c} boîtes, {m} taches d’humidité', {r: k.r, c: k.c, m: k.m}); };
            const drawM = () => range(form.querySelector('[data-jdm-m]'), {label: i18n('Taches d’humidité'), min: 1, max: c.r * c.c - 9, value: Math.min(c.m, c.r * c.c - 9), def: 20}, v => { c.m = v; save(); sum(); });
            range(form.querySelector('[data-jdm-r]'), {label: i18n('Rangées'), min: D().LIM.rMin, max: D().LIM.rMax, value: c.r, def: 12}, v => { c.r = v; Object.assign(c, D().clean(c.r, c.c, c.m)); save(); drawM(); sum(); });
            range(form.querySelector('[data-jdm-c]'), {label: i18n('Colonnes'), min: D().LIM.cMin, max: D().LIM.cMax, value: c.c, def: 12}, v => { c.c = v; Object.assign(c, D().clean(c.r, c.c, c.m)); save(); drawM(); sum(); });
            drawM(); sum();
            form.addEventListener('click', e => { if (e.target.closest('[data-jf-seg="level"]')) setTimeout(() => { const p = form.querySelector('[data-jdm-perso]'); if (p) p.hidden = c.level !== 'perso'; sum(); }); });
        },
        onSeg: (k, v, c) => { if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.matches('[data-jdm-marks]')) c.marks = t.checked; },
        start(c) {
            const k = levelOf(c);
            return {s: D().create(k.r, k.c, k.m), hist: [], undos: 0, hintsLeft: c.hints, flagMode: false, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Lg = window.LCNDA_JEUX_LOGIQUE, s = () => g.s;
            const recKey = c.level === 'perso' ? `perso-${s().r}x${s().c}-${s().m}` : c.level;
            let hint = -1, msg = '', focus = -1, suppress = 0;
            const over = () => s().state === 'won' || s().state === 'lost';
            const sh = Pl.shell(host, g, api, {
                game: 'demineur', title: 'Le démineur des archives humides', rulesHtml: RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'f') return false; const b = document.activeElement?.closest?.('.jdm-board [data-i]'); if (!b) return false; e.preventDefault(); act(Number(b.dataset.i), true); return true; },
            });
            const snap = () => { g.hist = [...(g.hist || []), JSON.stringify(s())].slice(-40); };
            function act(i, asFlag) {
                if (over() || sh.paused) return;
                const st = s(); focus = i; hint = -1;
                if (asFlag) { if (st.open[i]) return; snap(); D().flag(st, i, c.marks); }
                else if (st.open[i]) { const t = D().clone(st); if (!D().chord(t, i).ok) return; snap(); g.s = t; }
                else { if (st.flag[i] === 1) return; snap(); D().reveal(st, i, Lg.rng(`${c.seed}:mines`)); }
                after(); api.save(); draw();
            }
            function after() {
                const st = s();
                if (st.state === 'won') {
                    sh.settle(); g.finished = true; const sec = Math.max(1, Math.round(sh.elapsed() / 1000));
                    g.status = i18n('Gagné en {t}', {t: Pl.fmt(sh.elapsed())});
                    if (!g.undos) { const r = Pl.records.add('demineur', recKey, 'w', {v: sec, label: i18n('{t} ({size})', {t: Pl.fmt(sec * 1000), size: `${st.r} × ${st.c}`}), low: true}, {g}); msg = r.newBest ? i18n('🏆 Nouveau record : {t} !', {t: Pl.fmt(sec * 1000)}) : ''; }
                    api.sidebar();
                } else if (st.state === 'lost') {
                    sh.settle(); g.finished = true; g.status = i18n('Une tache d’humidité…');
                    if (!g.undos) Pl.records.add('demineur', recKey, 'l', null, {g, id: `l${g.hist.length}`});
                    api.sidebar();
                } else { g.finished = false; g.status = i18n('{n} étiquettes à poser', {n: D().flagsLeft(st)}); }
            }
            function undo() {
                const prev = (g.hist || []).pop(); if (!prev) return;
                g.s = JSON.parse(prev); g.undos = (g.undos || 0) + 1; hint = -1; msg = ''; after(); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const i = D().safeHint(s()); if (i < 0) return;
                hint = i; focus = i; g.hintsLeft--; api.save(); draw();
            }
            function cellHtml(i, st) {
                const r = Math.floor(i / st.c), cc = i % st.c, open = st.open[i], f = st.flag[i], mine = st.mines && st.mines[i], lost = st.state === 'lost';
                let cls = 'jdm-c', txt = '', lab;
                if (open && mine) { cls += ' is-boom'; txt = '💧'; lab = i18n('Tache d’humidité'); }
                else if (open) { const n = D().count(st, i); cls += ` is-open n${n}`; txt = n || ''; lab = n ? i18n('{n} voisines humides', {n}) : i18n('Boîte sèche'); }
                else if (lost && mine && f !== 1) { cls += ' is-wet'; txt = '💧'; lab = i18n('Tache d’humidité'); }
                else if (lost && f === 1 && !mine) { cls += ' is-wrong'; txt = '✕'; lab = i18n('Étiquette à tort'); }
                else if (f === 1) { cls += ' is-flag'; txt = '🏷'; lab = i18n('Boîte étiquetée'); }
                else if (f === 2) { cls += ' is-q'; txt = '?'; lab = i18n('Boîte marquée « ? »'); }
                else lab = i18n('Boîte fermée');
                if (hint === i) cls += ' is-hint';
                return `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${cc}" tabindex="${(focus < 0 ? i === 0 : i === focus) ? 0 : -1}" aria-label="${esc(`${lab} (${r + 1}, ${cc + 1})`)}">${txt}</button>`;
            }
            function draw() {
                const st = s(), avail = Math.max(240, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360)), cell = Math.max(24, Math.min(36, Math.floor((avail - 5 - st.c) / st.c))); // 6 px de cadre et 1 px entre les boîtes
                api.sub([i18n('{r} × {c} boîtes, {m} taches d’humidité', {r: st.r, c: st.c, m: st.m}), i18n((LV.find(x => x[0] === c.level) || LV[0])[1])].join(' · '));
                const status = st.state === 'won' ? `🏆 ${esc(i18n('Toutes les boîtes sèches sont ouvertes, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : st.state === 'lost' ? `💧 ${esc(i18n('Une tache d’humidité ! Les archives sont mouillées.'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : st.state === 'ready' ? esc(i18n('Ouvre une boîte pour commencer : la première est toujours sèche.')) : esc(i18n('{n} étiquettes à poser', {n: D().flagsLeft(st)}));
                let cells = ''; for (let i = 0; i < st.r * st.c; i++) cells += cellHtml(i, st);
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: `🏷 ${D().flagsLeft(st)}`}])}
                  <div class="goose-game-layout jdm"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jdm-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small ${g.flagMode ? '' : 'secondary'}" data-jdm-mode aria-pressed="${!!g.flagMode}" ${over() ? 'disabled' : ''}>🏷 ${esc(i18n('Étiqueter'))}</button><small class="muted">${esc(g.flagMode ? i18n('Toucher une boîte pose ou retire une étiquette.') : i18n('Clic droit ou appui long : étiquette.'))}</small></div>
                    <div class="jdm-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jdm-board ${st.state === 'lost' ? 'is-lost' : ''} ${st.state === 'won' ? 'is-won' : ''}" style="--cols:${st.c};--cell:${cell}px" role="grid" aria-label="${esc(i18n('La salle d’archives'))}">${cells}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${st.state === 'lost' ? `<p class="jf-small">${esc(i18n('« ↶ » remet la boîte fermée (la partie ne compte plus pour le record), ou « ↻ Rejouer » en haut.'))}</p>` : ''}
                      ${hint >= 0 && !over() ? `<p class="jpy-hint">💡 ${esc(i18n('La boîte entourée de vert est sèche.'))}</p>` : ''}
                      ${g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : ''}
                      ${Pl.records.html('demineur', recKey, `${st.r} × ${st.c}`)}
                      <p class="muted jf-small">${esc(i18n('Clic : ouvrir · clic droit ou appui long : étiqueter · clavier : flèches, Entrée, F. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jdm-board');
                host.querySelector('[data-jdm-mode]')?.addEventListener('click', () => { g.flagMode = !g.flagMode; api.save(); draw(); }, sig);
                Pl.gridNav(board, api.signal);
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; if (Date.now() < suppress) return; act(Number(b.dataset.i), !!g.flagMode); }, sig);
                board.addEventListener('contextmenu', e => { const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault(); if (Date.now() < suppress) return; act(Number(b.dataset.i), true); }, sig);
                // appui long (doigt) : une étiquette
                let timer = 0, at = null;
                board.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; const b = e.target.closest('[data-i]'); if (!b) return; at = {x: e.clientX, y: e.clientY}; clearTimeout(timer); timer = setTimeout(() => { suppress = Date.now() + 600; act(Number(b.dataset.i), !g.flagMode); }, 450); }, sig);
                const cancel = () => { clearTimeout(timer); at = null; };
                board.addEventListener('pointermove', e => { if (at && Math.hypot(e.clientX - at.x, e.clientY - at.y) > 10) cancel(); }, sig);
                board.addEventListener('pointerup', cancel, sig); board.addEventListener('pointercancel', cancel, sig);
                if (focus >= 0) board.querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (over()) g.finished = true;
            draw();
        },
    });
})();
