/* LCNDA — 🎯 Jeux d'adresse et de réflexes : 📦 Les cartons qui tombent, ✉️ Le serpent du facteur, 🧱 Le mur de briques.
 * Cadre app-jeu-famille.js (préparation, parties gardées dans ce navigateur, « ＋ Nouvelle partie ») ; barre commune app-jeu-plateau.js
 * (chrono, ⏸ et Échap, « ? », records) ; moteur app-jeu-reflexes-moteur.js (LCNDA_REFLEXES, testé dans Node).
 * Temps réel : requestAnimationFrame, arrêté dès que la partie est en pause ou que l'onglet est caché (la barre commune met en pause).
 * Clavier, souris, doigt (gros boutons sur téléphone), cinq vitesses ; « Réduire les animations » (ou prefers-reduced-motion) propose
 * le mode lent par défaut. Les noms et les photos : jamais d'une personne vivante, d'une fiche confidentielle ou « respect ».
 * Invités et mode consultation : on joue, mais aucun record n'est gardé. Rien ne part sur Internet.
 * Les petites aides de la préparation (radios empilées, réglages avancés, son, records) sont reprises par app-jeu-des3.js : LCNDA_JRX_UI.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, E = () => window.LCNDA_REFLEXES, P = () => window.LCNDA_JEUX_PLATEAU, L = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P() || !E() || !L()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const ro = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const recAdd = (...a) => (ro() ? {rec: null, newBest: false} : P().records.add(...a));
    /** des choix en radios empilées : [valeur, titre, « ✓ avantage · ✗ inconvénient »] */
    const radios = (name, label, list, cur, esc) => `<div class="jrx-radios" role="radiogroup" aria-label="${esc(i18n(label))}"><span class="jrx-rlab">${esc(i18n(label))}</span>${list.map(([v, t, pc]) => `<label><input type="radio" name="jrx-${esc(name)}" value="${esc(v)}" ${String(v) === String(cur) ? 'checked' : ''}><span><b>${esc(i18n(t))}</b>${pc ? `<small class="jrx-pc">${esc(i18n(pc))}</small>` : ''}</span></label>`).join('')}</div>`;
    const tog = (k, on, t, h) => h.toggle(`data-jrx-t="${k}"`, !!on, i18n(t));
    const adv = (html, h) => `<details class="jrx-adv"><summary>⚙️ ${h.esc(i18n('Réglages avancés ▸'))}</summary><div class="jrx-adv-in">${html}</div></details>`;
    const onPick = (t, c) => { if (t.name?.startsWith('jrx-')) { const k = t.name.slice(4), v = t.value; c[k] = /^-?\d+$/.test(v) ? Number(v) : v; return true; } if (t.dataset?.jrxT) { c[t.dataset.jrxT] = t.checked; return true; } return false; };
    let AC = null;
    /** un son doux (Web Audio), seulement si le joueur l'a demandé */
    function tone(freq, ms = 120, vol = 0.07) {
        try { const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; AC = AC && AC.state !== 'closed' ? AC : new Ctx(); if (AC.state === 'suspended') AC.resume();
            const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = freq;
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
            o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + ms / 1000 + 0.05); } catch (_) {}
    }
    const SPEEDS = [[1, 'Très lent', '✓ pour les petits · ✗ vite ennuyeux'], [2, 'Tranquille', '✓ pour commencer · ✗ peu de défi'], [3, 'Normal', '✓ le bon rythme · ✗ demande de l’attention'], [4, 'Rapide', '✓ du défi · ✗ peu de temps pour réfléchir'], [5, 'Très rapide', '✓ pour les champions · ✗ sans pitié']];
    const speedOk = v => ([1, 2, 3, 4, 5].includes(Number(v)) ? Number(v) : 2);
    const SLOW = (c, h) => tog('slow', c.slow, '🐢 Mode lent (tout va moins vite ; proposé quand les animations sont réduites)', h);
    const SOUND = (c, h) => tog('sound', c.sound, '🔈 Petits sons', h);
    const say = (host, t) => { const el = host.querySelector('[data-jrx-live]'); if (el && el.textContent !== t) el.textContent = t; };
    /** des noms d'ancêtres décédés (jamais un vivant ni une fiche confidentielle : déjà retirés par la liste du jeu) */
    const DEMO = ['Jeanne MAZAUD', 'Pierre LACOMBE', 'Marie DURAND', 'Louis VALOMBRE', 'Rose MAZAUD', 'Jean DURAND'];
    const namesOf = (people, seed, n = 30) => {
        const dead = people.filter(p => p.dy || p.ddate), list = (dead.length >= 3 ? dead : people).filter(p => p.first || p.last);
        const out = L().shuffle(list.map(p => `${p.first || ''} ${String(p.last || '').toLocaleUpperCase('fr-FR')}`.trim()), L().rng(String(seed) + ':noms')).slice(0, n);
        return out.length ? out : DEMO.slice();
    };
    /** le canevas net sur un écran haute densité */
    function canvasFit(cv, w, h) { const d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px'; const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return x; }
    /** un bouton tactile qui se répète tant qu'on appuie (pointer events) */
    function holdButton(b, fn, signal, repeat = true) {
        let t1 = 0, t2 = 0;
        const stop = () => { clearTimeout(t1); clearInterval(t2); b.classList.remove('is-down'); };
        b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('is-down'); fn(); if (repeat) t1 = setTimeout(() => { t2 = setInterval(fn, 65); }, 190); }, {signal});
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, stop, {signal}));
        b.addEventListener('click', e => { if (e.detail === 0) fn(); }, {signal}); // Entrée / Espace au clavier
        signal.addEventListener('abort', stop);
    }
    /** la boucle de jeu : step(dtMs) tant que la partie tourne ; rend stop() */
    function loop(host, running, step, paint) {
        let raf = 0, last = 0, live = true;
        const frame = t => {
            if (!live || !host.isConnected) return;
            const dt = last ? Math.min(60, t - last) : 0; last = t;
            if (running()) step(dt); else last = 0;
            paint();
            if (running()) raf = requestAnimationFrame(frame); else { raf = 0; }
        };
        const kick = () => { if (!raf && live) { last = 0; raf = requestAnimationFrame(frame); } };
        kick();
        return {kick, stop: () => { live = false; cancelAnimationFrame(raf); }};
    }
    const UIX = {radios, tog, adv, onPick, ro, recAdd, tone, SPEEDS, speedOk, say, namesOf, canvasFit, holdButton, loop};
    window.LCNDA_JRX_UI = UIX;
    const calmDefault = () => P().calm();

    /** le cadre commun d'une partie en temps réel : la barre, la pause, l'aire de jeu, la zone annoncée au lecteur d'écran */
    function frame(host, g, api, o) {
        const sh = P().shell(host, g, api, {game: o.key, title: o.title, rulesHtml: o.rules, canUndo: () => false, hints: () => null,
            onPause: on => { if (!on) o.resume?.(); api.save(); o.redraw(); }, keys: o.keys});
        return sh;
    }

    /* ═════════════════ 📦 LES CARTONS QUI TOMBENT ═════════════════ */
    const C_RULES = c => `<p>${i18n('Des cartons d’archives de sept formes tombent dans la réserve. Range-les pour faire des <b>lignes complètes</b> : elles disparaissent et te rapportent des points. La partie s’arrête quand les cartons montent jusqu’en haut.')}</p>
        <ul><li>${i18n('1, 2, 3 ou 4 lignes d’un coup : 100, 300, 500 ou 800 points, fois le niveau. Le niveau monte toutes les 10 lignes, et les cartons tombent plus vite.')}</li>
        <li>${i18n('Le carton suivant est montré à côté.')}${c.hold ? ' ' + i18n('La réserve garde un carton de côté pour plus tard (une fois par carton).') : ''}</li></ul>
        <p>${i18n('<b>Clavier</b> : ← → déplacer, ↑ ou X tourner, Z tourner dans l’autre sens, ↓ descendre, Espace tout en bas, C mettre en réserve, Échap pause. <b>Au doigt</b> : les gros boutons sous la réserve.')}</p>`;
    // à plat, dans l’allure de l’app : une couleur par forme, cernée de noir (fond : --plat, le même que les autres plateaux)
    const TINTS = [null, '#1d4ed8', '#f2c230', '#198754', '#d93636', '#8fb4ff', '#d6d6d6', '#e87818'].map(c => c && [c, '#080808']);
    const plat = () => getComputedStyle(document.documentElement).getPropertyValue('--plat').trim() || '#fff';
    J().register({
        key: 'tombent', short: 'Les cartons qui tombent', icon: '📦', label: '📦 Les cartons qui tombent', title: 'Les cartons qui tombent', eyebrow: 'LES CARTONS QUI TOMBENT',
        desc: 'Des cartons d’archives de sept formes tombent : tourne-les et range-les en lignes complètes, qui disparaissent. Les étiquettes portent les noms de tes ancêtres.',
        rulesHint: 'Clavier ou gros boutons au doigt. Le niveau monte toutes les 10 lignes.', namePh: 'Ex : Le rangement du grenier', fieldsTitle: 'La partie',
        scope: true, players: {min: 1, max: 1, def: 1}, minPeople: 0, unit: 'nom',
        defaults: () => ({speed: 2, labels: true, hold: true, slow: calmDefault(), sound: false, size: 'normal'}),
        clean: c => ({...c, speed: speedOk(c.speed), labels: c.labels !== false, hold: c.hold !== false, slow: !!c.slow, sound: !!c.sound, size: ['petit', 'normal', 'large'].includes(c.size) ? c.size : 'normal'}),
        fieldsHtml: (c, h) => `${radios('speed', 'La vitesse au départ', SPEEDS, c.speed, h.esc)}
            <div class="jf-checks">${tog('labels', c.labels, '🏷 Les noms des ancêtres sur les étiquettes des cartons', h)}${SLOW(c, h)}</div>
            ${adv(`${radios('size', 'La réserve', [['petit', 'Petite (8 × 16)', '✓ parties courtes · ✗ se remplit vite'], ['normal', 'Normale (10 × 20)', '✓ la taille habituelle · ✗ —'], ['large', 'Large (12 × 22)', '✓ plus de place · ✗ lignes plus longues à finir']], c.size, h.esc)}
              <div class="jf-checks">${tog('hold', c.hold, '📥 La réserve d’un carton (le mettre de côté pour plus tard)', h)}${SOUND(c, h)}</div>`, h)}`,
        onChange: (t, c) => { onPick(t, c); },
        start(c, src) {
            const names = c.labels ? namesOf(src.people || [], c.seed) : [];
            const [w, hh] = c.size === 'petit' ? [8, 16] : c.size === 'large' ? [12, 22] : [10, 20];
            const s = E().cartons.start({w, h: hh, level: [1, 3, 5, 8, 11][c.speed - 1], hold: c.hold, labels: Math.max(1, names.length)}, L().rng(c.seed + ':c0'));
            return {s, rc: 1, names, ms: 0, finished: false, status: i18n('Niveau {n}', {n: s.level})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, C = E().cartons, Pl = P();
            const rnd = () => L().rng(`${c.seed}:c${g.rc++}`)();
            let acc = 0, msg = '', flash = 0, run = null;
            const over = () => !!g.s.over;
            const running = () => !sh.paused && !over() && host.isConnected;
            const act = fn => { if (!running()) return; fn(); paint(); };
            const keys = e => {
                if (over()) return false;
                const k = e.key, s = g.s;
                if (k === 'ArrowLeft') { e.preventDefault(); act(() => C.move(s, -1)); return true; }
                if (k === 'ArrowRight') { e.preventDefault(); act(() => C.move(s, 1)); return true; }
                if (k === 'ArrowUp' || k === 'x' || k === 'X') { e.preventDefault(); act(() => C.rotate(s, 1)); return true; }
                if (k === 'z' || k === 'Z' || k === 'w' || k === 'W') { e.preventDefault(); act(() => C.rotate(s, -1)); return true; }
                if (k === 'ArrowDown') { e.preventDefault(); act(() => { C.down(s, rnd, true); acc = 0; after(); }); return true; }
                if (k === ' ') { e.preventDefault(); act(() => { C.drop(s, rnd); acc = 0; after(); }); return true; }
                if (k === 'c' || k === 'C' || k === 'Shift') { e.preventDefault(); act(() => C.hold(s, rnd)); return true; }
                return false;
            };
            const sh = frame(host, g, api, {key: 'tombent', title: 'Les cartons qui tombent', rules: () => C_RULES(c), keys, redraw: draw, resume: () => run?.kick()});
            function after() {
                const s = g.s, l = s.last; s.last = null;
                if (l && l.lines) { flash = 1; msg = [i18n('Une ligne !'), i18n('Deux lignes !'), i18n('Trois lignes !'), i18n('Quatre lignes d’un coup !')][l.lines - 1]; if (c.sound) tone(440 + l.lines * 110, 160); say(host, `${msg} ${i18n('{n} points, {l}, niveau {v}.', {n: s.score, l: api.plural(s.lines, 'ligne'), v: s.level})}`); api.save(); }
                if (over()) end();
            }
            function end() {
                sh.settle(); g.finished = true; const s = g.s;
                g.status = i18n('{n} points', {n: s.score});
                const r = recAdd('tombent', `${c.size}-${c.speed}`, null, {v: s.score, label: api.plural(s.score, 'point')}, {g});
                msg = r.newBest ? i18n('🏆 Nouveau record : {n} points !', {n: s.score}) : i18n('La réserve est pleine : {n} points, {l}.', {n: s.score, l: api.plural(s.lines, 'ligne')});
                if (c.sound) tone(220, 400);
                api.save(); api.sidebar(); draw();
            }
            function step(dt) {
                const s = g.s; acc += dt;
                const gms = C.gravityMs(s.level, c.slow);
                while (acc >= gms && !s.over) { acc -= gms; C.down(s, rnd); after(); }
                if (flash) flash = Math.max(0, flash - dt / 400);
            }
            let cv = null, cx = null, cell = 24, nx = null, hx = null;
            function piece(x, X, Y, t, size, lab) {
                const [base, edge] = TINTS[t] || TINTS[1];
                x.fillStyle = base; x.fillRect(X, Y, size, size);
                x.strokeStyle = edge; x.lineWidth = Math.max(1, size / 14); x.strokeRect(X + 0.5, Y + 0.5, size - 1, size - 1);
                // la poignée du carton d'archives
                x.fillStyle = edge; x.fillRect(X + size * 0.3, Y + size * 0.14, size * 0.4, Math.max(1.5, size * 0.08));
                if (lab != null && size >= 16) {
                    x.fillStyle = '#fff'; x.fillRect(X + size * 0.14, Y + size * 0.38, size * 0.72, size * 0.4);
                    const nm = g.names[lab % g.names.length] || '';
                    const ini = nm.split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2);
                    x.fillStyle = '#080808'; x.font = `700 ${Math.round(size * 0.3)}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
                    x.fillText(ini, X + size / 2, Y + size * 0.59);
                }
            }
            function mini(cvs, t) {
                if (!cvs) return; const x = canvasFit(cvs, 72, 56); x.clearRect(0, 0, 72, 56); if (!t) return;
                const cs = C.cells(t, 0), sz = 15, minX = Math.min(...cs.map(a => a[1])), maxX = Math.max(...cs.map(a => a[1])), minY = Math.min(...cs.map(a => a[0])), maxY = Math.max(...cs.map(a => a[0]));
                const ox = (72 - (maxX - minX + 1) * sz) / 2 - minX * sz, oy = (56 - (maxY - minY + 1) * sz) / 2 - minY * sz;
                cs.forEach(([dy, dx]) => piece(x, ox + dx * sz, oy + dy * sz, t, sz, null));
            }
            function paint() {
                if (!cx || !cv?.isConnected) return;
                const s = g.s, W = s.w * cell, H = s.h * cell, x = cx;
                x.fillStyle = plat(); x.fillRect(0, 0, W, H);
                x.strokeStyle = 'rgba(0,0,0,.1)'; x.lineWidth = 1;
                for (let i = 1; i < s.w; i++) { x.beginPath(); x.moveTo(i * cell + 0.5, 0); x.lineTo(i * cell + 0.5, H); x.stroke(); }
                for (let i = 0; i < s.g.length; i++) if (s.g[i]) piece(x, (i % s.w) * cell, Math.floor(i / s.w) * cell, s.g[i], cell, c.labels && g.names.length ? s.lab[i] : null);
                const cu = s.cur;
                if (cu && !s.over) {
                    const gy = C.ghostY(s);
                    x.strokeStyle = 'rgba(8,8,8,.6)'; x.setLineDash([4, 3]); x.lineWidth = 1.5;
                    C.cells(cu.t, cu.r).forEach(([dy, dx]) => { if (gy + dy >= 0) x.strokeRect((cu.x + dx) * cell + 2, (gy + dy) * cell + 2, cell - 4, cell - 4); });
                    x.setLineDash([]);
                    C.cells(cu.t, cu.r).forEach(([dy, dx]) => { if (cu.y + dy >= 0) piece(x, (cu.x + dx) * cell, (cu.y + dy) * cell, cu.t, cell, c.labels && g.names.length ? cu.lab : null); });
                }
                if (flash > 0) { x.fillStyle = `rgba(29,78,216,${(flash * 0.35).toFixed(3)})`; x.fillRect(0, 0, W, H); }
                const st = host.querySelector('[data-jrx-score]'); if (st) st.textContent = String(s.score);
                const ln = host.querySelector('[data-jrx-lines]'); if (ln) ln.textContent = String(s.lines);
                const lv = host.querySelector('[data-jrx-level]'); if (lv) lv.textContent = String(s.level);
                const m = host.querySelector('[data-jrx-msg]'); if (m && m.textContent !== msg) m.textContent = msg;
                if (nx && nx.dataset.t !== String(s.bag[0] || 0)) { nx.dataset.t = String(s.bag[0] || 0); mini(nx, s.bag[0]); }
                if (hx && hx.dataset.t !== String(s.hold || 0)) { hx.dataset.t = String(s.hold || 0); mini(hx, s.hold); }
            }
            function draw() {
                const s = g.s, avW = Math.min(host.clientWidth || 360, window.innerWidth - 24) - (window.innerWidth < 700 ? 0 : 140);
                const avH = Math.max(320, (window.innerHeight || 700) - (window.innerWidth < 700 ? 330 : 230));
                cell = Math.max(13, Math.min(32, Math.floor(Math.min(avW / s.w, avH / s.h))));
                api.sub([i18n('Niveau {n}', {n: s.level}), `${s.w} × ${s.h}`, c.slow ? i18n('mode lent') : ''].filter(Boolean).join(' · '));
                const pad = over() ? '' : `<div class="jrx-pad jrx-pad-c" role="group" aria-label="${esc(i18n('Les commandes'))}">
                    <button type="button" class="jrx-b" data-k="left" aria-label="${esc(i18n('À gauche'))}">◀</button>
                    <button type="button" class="jrx-b" data-k="rot" aria-label="${esc(i18n('Tourner'))}">⟳</button>
                    <button type="button" class="jrx-b" data-k="right" aria-label="${esc(i18n('À droite'))}">▶</button>
                    <button type="button" class="jrx-b" data-k="down" aria-label="${esc(i18n('Descendre'))}">▼</button>
                    <button type="button" class="jrx-b" data-k="drop" aria-label="${esc(i18n('Tout en bas'))}">⤓</button>
                    ${c.hold ? `<button type="button" class="jrx-b" data-k="hold" aria-label="${esc(i18n('Mettre en réserve'))}">⇵</button>` : ''}</div>`;
                host.innerHTML = `${sh.bar([{name: i18n('Score'), score: s.score, color: '#8a6233', on: !over()}])}
                  <div class="goose-game-layout jrx jrx-tombent"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jrx-stage ${sh.paused ? 'jp-hide' : ''}">
                      <canvas class="jrx-cv" data-jrx-cv role="img" aria-label="${esc(i18n('La réserve où tombent les cartons'))}"></canvas>
                      <div class="jrx-side">
                        <div class="jrx-box"><small>${esc(i18n('Suivant'))}</small><canvas data-jrx-next aria-hidden="true"></canvas></div>
                        ${c.hold ? `<div class="jrx-box"><small>${esc(i18n('Réserve', {ctx: 'hold'}))}</small><canvas data-jrx-hold aria-hidden="true"></canvas></div>` : ''}
                        <dl class="jrx-stats"><dt>${esc(i18n('Points marqués'))}</dt><dd data-jrx-score>${s.score}</dd><dt>${esc(i18n('Lignes faites'))}</dt><dd data-jrx-lines>${s.lines}</dd><dt>${esc(i18n('Niveau'))}</dt><dd data-jrx-level>${s.level}</dd></dl>
                      </div></div>${pad}</div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status" data-jrx-msg>${esc(msg)}</p>
                      <p class="jrx-live" aria-live="polite" data-jrx-live></p>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une nouvelle partie.'))}</p>` : ''}
                      ${Pl.records.html('tombent', `${c.size}-${c.speed}`)}
                      ${c.labels && g.names.length ? `<p class="muted jf-small">🏷 ${esc(i18n('Sur les étiquettes : {list}…', {list: g.names.slice(0, 4).join(', ')}))}</p>` : ''}
                      <p class="muted jf-small">${esc(i18n('Clavier : ← → déplacer, ↑ tourner, ↓ descendre, Espace tout en bas, C réserve, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                cv = host.querySelector('[data-jrx-cv]'); cx = canvasFit(cv, s.w * cell, s.h * cell); nx = host.querySelector('[data-jrx-next]'); hx = host.querySelector('[data-jrx-hold]');
                const sig = api.signal, act2 = {left: () => C.move(g.s, -1), right: () => C.move(g.s, 1), rot: () => C.rotate(g.s, 1), down: () => { C.down(g.s, rnd, true); acc = 0; after(); }, drop: () => { C.drop(g.s, rnd); acc = 0; after(); }, hold: () => C.hold(g.s, rnd)};
                host.querySelectorAll('.jrx-pad [data-k]').forEach(b => holdButton(b, () => act(act2[b.dataset.k]), sig, ['left', 'right', 'down'].includes(b.dataset.k)));
                // balayer sur la réserve : gauche, droite, bas ; toucher : tourner
                let sw = null;
                cv.addEventListener('pointerdown', e => { sw = {x: e.clientX, y: e.clientY, t: Date.now(), moved: 0}; }, {signal: sig});
                cv.addEventListener('pointermove', e => { if (!sw) return; const dx = e.clientX - sw.x; if (Math.abs(dx) > cell) { act(() => C.move(g.s, dx > 0 ? 1 : -1)); sw.x = e.clientX; sw.moved = 1; } if (e.clientY - sw.y > cell * 1.5) { act(act2.down); sw.y = e.clientY; sw.moved = 1; } }, {signal: sig});
                cv.addEventListener('pointerup', () => { if (sw && !sw.moved && Date.now() - sw.t < 300) act(act2.rot); sw = null; }, {signal: sig});
                paint(); mini(nx, s.bag[0]); mini(hx, s.hold);
                say(host, over() ? msg : sh.paused ? i18n('En pause') : i18n('{n} points, {l}, niveau {v}.', {n: s.score, l: api.plural(s.lines, 'ligne'), v: s.level}));
                if (!over() && !sh.paused) { run?.stop(); run = loop(host, running, step, paint); }
            }
            let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (host.isConnected) draw(); }, 200); }, {signal: api.signal});
            const saver = setInterval(() => { if (running()) api.save(); }, 4000);
            api.onCleanup(() => { run?.stop(); clearInterval(saver); sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════════════ ✉️ LE SERPENT DU FACTEUR ═════════════════ */
    const F_RULES = c => `<p>${i18n('Le facteur avance tout seul. Change sa direction pour ramasser les <b>lettres du nom d’un ancêtre, dans l’ordre</b> : seule la bonne lettre l’attend sur la grille. À chaque lettre, sa sacoche s’allonge derrière lui.')}</p>
        <ul><li>${i18n('Il ne doit pas se mordre la queue')}${c.walls ? ` ${i18n('ni toucher les murs')}` : ` ${i18n('(il passe d’un bord à l’autre)')}`}.</li>
        ${c.decoys ? `<li>${i18n('Des lettres pièges traînent aussi : en prendre une raccourcit le facteur.')}</li>` : ''}
        <li>${i18n('Un nom fini, un autre commence. Les noms viennent des fiches des ancêtres décédés (jamais une personne vivante ni une fiche confidentielle).')}</li>
        ${c.players.length > 1 ? `<li>${i18n('À deux : la même lettre pour les deux facteurs, le premier qui la prend la gagne. Celui qui se cogne a perdu.')}</li>` : ''}</ul>
        <p>${i18n('<b>Clavier</b> : flèches pour le premier facteur, Z Q S D (ou W A S D) pour le second, Échap pause. <b>Au doigt</b> : les gros boutons, ou glisse le doigt sur la grille.')}</p>`;
    J().register({
        key: 'facteur', short: 'Le serpent du facteur', icon: '✉️', label: '✉️ Le serpent du facteur', title: 'Le serpent du facteur', eyebrow: 'LE SERPENT DU FACTEUR',
        desc: 'Le facteur ramasse les lettres du nom d’un ancêtre, dans l’ordre, et s’allonge à chaque lettre sans se mordre la queue. Seul ou à deux sur le même clavier.',
        rulesHint: 'Flèches (et Z Q S D pour le second joueur), ou gros boutons au doigt.', namePh: 'Ex : La tournée du facteur', fieldsTitle: 'La partie',
        scope: true, players: {min: 1, max: 2, def: 1}, minPeople: 1, unit: 'nom',
        defaults: () => ({speed: 2, walls: true, decoys: 0, slow: calmDefault(), sound: false, grid: 16}),
        clean: c => ({...c, speed: speedOk(c.speed), walls: c.walls !== false, decoys: [0, 2, 4].includes(Number(c.decoys)) ? Number(c.decoys) : 0, slow: !!c.slow, sound: !!c.sound, grid: [12, 16, 22].includes(Number(c.grid)) ? Number(c.grid) : 16}),
        fieldsHtml: (c, h) => `${radios('speed', 'La vitesse', SPEEDS, c.speed, h.esc)}
            ${radios('walls', 'Les bords', [[1, 'Des murs tout autour', '✓ le jeu habituel · ✗ attention aux coins'], [0, 'On passe d’un bord à l’autre', '✓ plus facile pour les petits · ✗ moins de défi']], c.walls ? 1 : 0, h.esc)}
            <div class="jf-checks">${SLOW(c, h)}</div>
            ${adv(`${radios('decoys', 'Les lettres pièges', [[0, 'Aucune', '✓ simple · ✗ —'], [2, 'Deux lettres pièges', '✓ il faut lire · ✗ plus dur pour les petits'], [4, 'Quatre lettres pièges', '✓ vrai défi de lecture · ✗ la grille se remplit']], c.decoys, h.esc)}
              ${radios('grid', 'La grille', [[12, 'Petite (12 × 12)', '✓ tout près · ✗ on se cogne vite'], [16, 'Moyenne (16 × 16)', '✓ équilibrée · ✗ —'], [22, 'Grande (22 × 22)', '✓ de la place · ✗ petites cases sur téléphone']], c.grid, h.esc)}
              <div class="jf-checks">${SOUND(c, h)}</div>`, h)}`,
        onChange: (t, c) => { if (onPick(t, c)) { if (t.name === 'jrx-walls') c.walls = t.value === '1'; } },
        start(c, src) {
            const words = namesOf(src.people || [], c.seed, 40);
            const s = E().facteur.create({w: c.grid, h: c.grid, players: c.players.length, walls: c.walls, decoys: c.decoys, words}, L().rng(c.seed + ':f0'));
            return {s, rc: 1, names: words, ms: 0, finished: false, status: i18n('Tournée en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, F = E().facteur, Pl = P(), n = c.players.length;
            const rnd = () => L().rng(`${c.seed}:f${g.rc++}`)();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            let acc = 0, msg = '', run = null;
            const over = () => !!g.s.over;
            const running = () => !sh.paused && !over() && host.isConnected;
            const turn = (p, d) => { if (running() && F.turn(g.s, p, d)) paint(); };
            const K1 = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right'}, K2 = {z: 'up', w: 'up', s: 'down', q: 'left', a: 'left', d: 'right'};
            const keys = e => {
                if (over()) return false;
                if (K1[e.key]) { e.preventDefault(); turn(0, K1[e.key]); return true; }
                const k = e.key.toLowerCase();
                if (K2[k]) { e.preventDefault(); turn(n > 1 ? 1 : 0, K2[k]); return true; }
                return false;
            };
            const sh = frame(host, g, api, {key: 'facteur', title: 'Le serpent du facteur', rules: () => F_RULES(c), keys, redraw: draw, resume: () => run?.kick()});
            function end() {
                sh.settle(); g.finished = true; const s = g.s;
                if (n === 1) {
                    const sc = s.snakes[0].got; g.status = api.plural(sc, 'lettre');
                    const r = recAdd('facteur', `${c.grid}-${c.speed}-${c.walls ? 'm' : 'l'}`, null, {v: sc, label: api.plural(sc, 'lettre')}, {g});
                    msg = r.newBest ? i18n('🏆 Nouveau record : {n} lettres !', {n: sc}) : i18n('Le facteur s’est cogné : {what}, {n} nom(s) complet(s).', {what: api.plural(sc, 'lettre'), n: s.done});
                } else {
                    msg = s.winner >= 0 ? i18n('🏆 {name} gagne la tournée !', {name: nameOf(s.winner)}) : i18n('🤝 Égalité : les deux facteurs se sont cognés.');
                    g.status = s.winner >= 0 ? i18n('{name} gagne', {name: nameOf(s.winner)}) : i18n('Égalité');
                }
                if (c.sound) tone(200, 400);
                api.save(); api.sidebar(); draw();
            }
            function step(dt) {
                const s = g.s; acc += dt; const ms = F.ms(c.speed, c.slow);
                while (acc >= ms && !s.over) {
                    acc -= ms; const r = F.step(s, rnd);
                    if (r.ate?.length) { if (c.sound) tone(660, 90); if (r.finished) { msg = i18n('✉️ Nom complet : {name} !', {name: g.names[(s.wi - 1) % g.names.length]}); if (c.sound) tone(880, 220); } progress(); api.save(); }
                    if (r.wrong?.length) { msg = i18n('Lettre piège !'); if (c.sound) tone(180, 120); }
                    if (s.over) { end(); return; }
                }
            }
            let cv = null, cx = null, cell = 20;
            const COLS = ['#1d4ed8', '#c2410c'];
            function progress() {
                const el = host.querySelector('[data-jrx-word]'); if (!el) return;
                const s = g.s, w = F.word(s);
                el.innerHTML = [...w].map((ch, i) => `<span class="${i < s.li ? 'is-got' : i === s.li ? 'is-next' : ''}">${esc(ch)}</span>`).join('');
                el.setAttribute('aria-label', i18n('Le nom à ramasser : {name}, prochaine lettre {l}', {name: g.names[s.wi % g.names.length] || w, l: w[s.li] || ''}));
                say(host, i18n('Prochaine lettre : {l}', {l: w[s.li] || ''}));
            }
            function paint() {
                if (!cx || !cv?.isConnected) return;
                const s = g.s, W = s.w * cell, H = s.h * cell, x = cx;
                x.fillStyle = plat(); x.fillRect(0, 0, W, H);
                x.fillStyle = 'rgba(0,0,0,.05)'; for (let yy = 0; yy < s.h; yy++) for (let xx = (yy % 2); xx < s.w; xx += 2) x.fillRect(xx * cell, yy * cell, cell, cell);
                if (s.walls) { x.strokeStyle = '#111'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, W - 3, H - 3); }
                for (const it of s.items) {
                    const X = it.x * cell, Y = it.y * cell;
                    x.fillStyle = it.ok ? '#fff' : '#ececec'; x.fillRect(X + 1, Y + 3, cell - 2, cell - 6);
                    x.strokeStyle = it.ok ? '#b42318' : '#555'; x.lineWidth = it.ok ? 2 : 1; x.strokeRect(X + 1.5, Y + 3.5, cell - 3, cell - 7);
                    x.fillStyle = '#111'; x.font = `800 ${Math.round(cell * 0.55)}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(it.l, X + cell / 2, Y + cell / 2 + 1);
                }
                s.snakes.forEach((sn, p) => {
                    const col = c.players[p]?.color || COLS[p];
                    sn.body.forEach(([bx, by], i) => {
                        const X = bx * cell, Y = by * cell;
                        x.globalAlpha = sn.alive ? 1 : 0.4;
                        x.fillStyle = i === 0 ? col : (i % 2 ? '#8fb4ff' : '#1d4ed8'); x.fillRect(X + 2, Y + 2, cell - 4, cell - 4); x.strokeStyle = '#080808'; x.lineWidth = 1.5; x.strokeRect(X + 2, Y + 2, cell - 4, cell - 4);
                        if (i === 0) { x.fillStyle = '#fff'; x.beginPath(); x.arc(X + cell * 0.35, Y + cell * 0.4, cell * 0.11, 0, 7); x.arc(X + cell * 0.65, Y + cell * 0.4, cell * 0.11, 0, 7); x.fill(); x.fillStyle = '#111'; x.fillRect(X + cell * 0.2, Y + cell * 0.12, cell * 0.6, cell * 0.12); }
                        x.globalAlpha = 1;
                    });
                });
                const sc = host.querySelectorAll('[data-jrx-got]'); sc.forEach((el, p) => { el.textContent = String(s.snakes[p]?.got || 0); });
                const m = host.querySelector('[data-jrx-msg]'); if (m && m.textContent !== msg) m.textContent = msg;
            }
            function dpad(p) {
                return `<div class="jrx-pad jrx-dpad" role="group" aria-label="${esc(n > 1 ? i18n('Les commandes de {name}', {name: nameOf(p)}) : i18n('Les commandes'))}" data-p="${p}" style="--pc:${esc(c.players[p]?.color || COLS[p])}">
                    <button type="button" class="jrx-b is-up" data-d="up" aria-label="${esc(i18n('En haut'))}">▲</button>
                    <button type="button" class="jrx-b is-left" data-d="left" aria-label="${esc(i18n('À gauche'))}">◀</button>
                    <button type="button" class="jrx-b is-right" data-d="right" aria-label="${esc(i18n('À droite'))}">▶</button>
                    <button type="button" class="jrx-b is-down" data-d="down" aria-label="${esc(i18n('En bas'))}">▼</button></div>`;
            }
            function draw() {
                const s = g.s, avW = Math.min(host.clientWidth || 360, window.innerWidth - 24);
                const avH = Math.max(280, (window.innerHeight || 700) - (window.innerWidth < 700 ? 360 : 250));
                cell = Math.max(12, Math.min(34, Math.floor(Math.min(avW / s.w, avH / s.h))));
                api.sub([`${s.w} × ${s.h}`, c.walls ? i18n('avec des murs') : i18n('sans murs'), c.slow ? i18n('mode lent') : ''].filter(Boolean).join(' · '));
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, on: !over() && s.snakes[i]?.alive, out: !s.snakes[i]?.alive, score: s.snakes[i]?.got || 0})))}
                  <div class="goose-game-layout jrx jrx-facteur"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jrx-stage is-col ${sh.paused ? 'jp-hide' : ''}">
                      <p class="jrx-word" data-jrx-word role="img"></p>
                      <canvas class="jrx-cv" data-jrx-cv role="img" aria-label="${esc(i18n('La grille du facteur'))}"></canvas></div>
                    ${over() ? '' : `<div class="jrx-pads">${dpad(0)}${n > 1 ? dpad(1) : ''}</div>`}</div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status" data-jrx-msg>${esc(msg)}</p>
                      <p class="jrx-live" aria-live="polite" data-jrx-live></p>
                      <ul class="jrx-who">${c.players.map((p, i) => `<li><i style="--pc:${esc(p.color)}"></i>${esc(nameOf(i))} : <b data-jrx-got>${s.snakes[i]?.got || 0}</b> ${esc(i18n('lettre(s)'))}</li>`).join('')}</ul>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une nouvelle tournée.'))}</p>` : ''}
                      ${n === 1 ? Pl.records.html('facteur', `${c.grid}-${c.speed}-${c.walls ? 'm' : 'l'}`) : ''}
                      <p class="muted jf-small">${esc(n > 1 ? i18n('Clavier : flèches pour {a}, Z Q S D (ou W A S D) pour {b}. Échap pause.', {a: nameOf(0), b: nameOf(1)}) : i18n('Clavier : les flèches (ou Z Q S D). Échap pause.'))}</p></aside></div>`;
                sh.bind();
                cv = host.querySelector('[data-jrx-cv]'); cx = canvasFit(cv, s.w * cell, s.h * cell);
                const sig = api.signal;
                host.querySelectorAll('.jrx-dpad').forEach(pad => pad.querySelectorAll('[data-d]').forEach(b => holdButton(b, () => turn(Number(pad.dataset.p), b.dataset.d), sig, false)));
                let sw = null; // glisser le doigt sur la grille (premier joueur)
                cv.addEventListener('pointerdown', e => { sw = {x: e.clientX, y: e.clientY}; }, {signal: sig});
                cv.addEventListener('pointermove', e => { if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; turn(0, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); sw = {x: e.clientX, y: e.clientY}; }, {signal: sig});
                cv.addEventListener('pointerup', () => { sw = null; }, {signal: sig});
                progress(); paint();
                if (over() || sh.paused) say(host, over() ? msg : i18n('En pause'));
                if (!over() && !sh.paused) { run?.stop(); run = loop(host, running, step, paint); }
            }
            let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (host.isConnected) draw(); }, 200); }, {signal: api.signal});
            api.onCleanup(() => { run?.stop(); sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════════════ 🧱 LE MUR DE BRIQUES ═════════════════ */
    const B_RULES = () => `<p>${i18n('Renvoie la balle avec la raquette pour casser toutes les briques : derrière elles, une <b>photo de famille</b> se dévoile peu à peu. La balle part plus de côté si elle touche le bord de la raquette.')}</p>
        <ul><li>${i18n('Si la balle tombe sous la raquette, tu perds une vie. Plus de vie : la partie est finie.')}</li>
        <li>${i18n('La photo vient de tes médias, jamais d’une personne vivante ni d’une fiche confidentielle.')}</li></ul>
        <p>${i18n('<b>Clavier</b> : ← → la raquette, Espace lance la balle, Échap pause. <b>Souris ou doigt</b> : glisse sur le terrain, touche pour lancer ; ou les gros boutons.')}</p>`;
    const mediaSrcOk = v => typeof v === 'string' && /^media\/[^"'()\\\s]+$/.test(v);
    /** les photos qu'on peut montrer : liées à des personnes, toutes décédées et non confidentielles (la règle du Memory des portraits) */
    function photosOk(d) {
        const byId = new Map((d?.persons || []).map(p => [Number(p.id), p]));
        const okP = id => { const p = byId.get(Number(id)); return !!p && !p.living && !p.priv && !p.mem; };
        const media = (d?.media || []).filter(m => mediaSrcOk(m.src || m.thumb) && Array.isArray(m.people) && m.people.length && m.people.every(okP)).map(m => ({id: Number(m.id), src: m.src || m.thumb, title: String(m.title || '').slice(0, 120)}));
        if (media.length) return media;
        return (d?.persons || []).filter(p => p && p.photo && !p.living && !p.priv && !p.mem && mediaSrcOk(p.photo)).map(p => ({id: 0, src: p.photo, title: `${p.first || ''} ${String(p.last || '').toLocaleUpperCase('fr-FR')}`.trim()}));
    }
    /** une photo à refuser : un média qui montre une personne vivante, confidentielle ou « respect », ou le portrait d'une telle fiche */
    function photoBad(d, src) {
        const byId = new Map((d?.persons || []).map(p => [Number(p.id), p])), bad = id => { const p = byId.get(Number(id)); return !p || p.living || p.priv || p.mem; };
        return (d?.media || []).some(m => (m.src === src || m.thumb === src) && (m.people || []).some(bad)) || (d?.persons || []).some(p => p.photo === src && (p.living || p.priv || p.mem));
    }
    UIX.photosOk = photosOk; UIX.photoBad = photoBad;
    J().register({
        key: 'briques', short: 'Le mur de briques', icon: '🧱', label: '🧱 Le mur de briques', title: 'Le mur de briques', eyebrow: 'LE MUR DE BRIQUES',
        desc: 'Casse les briques avec la balle et la raquette : une photo de famille, prise dans tes médias, se dévoile derrière le mur.',
        rulesHint: 'Souris, doigt ou flèches. Les photos d’une personne vivante ou d’une fiche confidentielle ne sont jamais prises.', namePh: 'Ex : La photo du mariage', fieldsTitle: 'La partie',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({speed: 2, slow: calmDefault(), sound: false, rows: 6, tough: false, lives: 3, photo: null}),
        clean: c => { const ph = c.photo && mediaSrcOk(c.photo.src) ? {id: Number(c.photo.id) || 0, src: c.photo.src, title: String(c.photo.title || '').slice(0, 120)} : null; return {...c, speed: speedOk(c.speed), slow: !!c.slow, sound: !!c.sound, rows: [4, 6, 8].includes(Number(c.rows)) ? Number(c.rows) : 6, tough: !!c.tough, lives: [3, 5].includes(Number(c.lives)) ? Number(c.lives) : 3, photo: ph}; },
        fieldsHtml: (c, h) => `${radios('speed', 'La vitesse de la balle', SPEEDS, c.speed, h.esc)}
            <div class="jrx-photo"><span>🖼 ${h.esc(c.photo ? i18n('La photo : « {name} »', {name: c.photo.title || i18n('sans titre')}) : i18n('La photo : une photo de famille tirée au hasard'))}</span>
              <button type="button" class="button small secondary" data-jrx-photo>${h.esc(i18n('Choisir la photo…'))}</button>${c.photo ? `<button type="button" class="button small secondary" data-jrx-nophoto>${h.esc(i18n('Au hasard'))}</button>` : ''}</div>
            <div class="jf-checks">${SLOW(c, h)}</div>
            ${adv(`${radios('rows', 'Le mur', [[4, 'Petit (4 rangées)', '✓ vite fini · ✗ photo vite dévoilée'], [6, 'Moyen (6 rangées)', '✓ équilibré · ✗ —'], [8, 'Grand (8 rangées)', '✓ long à casser · ✗ partie plus longue']], c.rows, h.esc)}
              ${radios('lives', 'Les vies', [[3, '3 vies', '✓ le défi habituel · ✗ —'], [5, '5 vies', '✓ pour les petits · ✗ moins de suspense']], c.lives, h.esc)}
              <div class="jf-checks">${tog('tough', c.tough, '🧱 Les deux rangées du haut en briques solides (deux coups)', h)}${SOUND(c, h)}</div>`, h)}`,
        onChange: (t, c) => { onPick(t, c); },
        bindFields(form, c, save, {ws, ctx}) {
            form.querySelector('[data-jrx-nophoto]')?.addEventListener('click', e => { e.preventDefault(); c.photo = null; save(); J().renderSetup(ws, ctx); });
            form.querySelector('[data-jrx-photo]')?.addEventListener('click', async e => {
                e.preventDefault();
                const PK = window.LCNDA_PICKER || window.LCNDA_APP, open = PK?.openMediaPicker || window.LCNDA_MEDIA_PICKER?.openMediaPicker;
                if (!open) return window.LCNDA_APP?.toast?.(i18n('Le choix des médias n’est pas disponible.'), 'error');
                const it = await open({types: ['image'], title: i18n('🖼 La photo derrière le mur'), intro: i18n('Les photos d’une personne vivante ou d’une fiche confidentielle ne peuvent pas servir.'), value: c.photo?.id ? [c.photo.id] : []});
                const one = Array.isArray(it) ? it[0] : it; if (!one) return;
                try { c.photo = await J().cardBack.fromMedia(one); save(); J().renderSetup(ws, ctx); }
                catch (_) { window.LCNDA_APP?.toast?.(i18n('Cette photo montre une personne vivante ou une fiche confidentielle : elle ne peut pas servir.'), 'error'); }
            });
        },
        async start(c) {
            // la photo choisie est revérifiée à chaque partie (une fiche a pu devenir vivante ou confidentielle depuis)
            let photo = c.photo, d = null;
            try { d = await J().loadData(); } catch (_) {}
            if (photo && (!d || photoBad(d, photo.src))) photo = null;
            if (!photo && d) { const list = photosOk(d); if (list.length) photo = list[Math.floor(L().rng(c.seed + ':photo')() * list.length)]; }
            const s = E().briques.create({rows: c.rows, cols: 8, speed: c.speed, tough: c.tough, lives: c.lives, slow: c.slow});
            return {s, rc: 1, photo: photo || null, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, B = E().briques, Pl = P();
            const rnd = () => L().rng(`${c.seed}:b${g.rc++}`)();
            let msg = '', run = null, held = {l: false, r: false}, img = null;
            const over = () => !!g.s.over;
            const running = () => !sh.paused && !over() && host.isConnected;
            if (g.photo && mediaSrcOk(g.photo.src)) { img = new Image(); img.onload = () => paint(); img.onerror = () => { img = null; }; img.src = g.photo.src; }
            const launch = () => { if (running() && B.launch(g.s, rnd)) { msg = ''; run?.kick(); } };
            const keys = e => {
                if (over()) return false;
                if (e.key === 'ArrowLeft') { e.preventDefault(); held.l = true; return true; }
                if (e.key === 'ArrowRight') { e.preventDefault(); held.r = true; return true; }
                if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); launch(); return true; }
                return false;
            };
            window.addEventListener('keyup', e => { if (e.key === 'ArrowLeft') held.l = false; if (e.key === 'ArrowRight') held.r = false; }, {signal: api.signal});
            const sh = frame(host, g, api, {key: 'briques', title: 'Le mur de briques', rules: B_RULES, keys, redraw: draw, resume: () => run?.kick()});
            function end() {
                sh.settle(); g.finished = true; const s = g.s;
                if (s.won) {
                    g.status = i18n('Mur cassé, {n} points', {n: s.score});
                    const r = recAdd('briques', `${c.rows}-${c.speed}`, 'w', {v: Math.round(g.ms / 1000), low: true, label: i18n('mur cassé en {t}', {t: Pl.fmt(g.ms)})}, {g});
                    msg = r.newBest ? i18n('🏆 Nouveau record : le mur cassé en {t} !', {t: Pl.fmt(g.ms)}) : i18n('🎉 Le mur est cassé : la photo est dévoilée !');
                    if (c.sound) tone(880, 300);
                } else { g.status = i18n('{n} points', {n: s.score}); recAdd('briques', `${c.rows}-${c.speed}`, 'l', null, {g}); msg = i18n('Plus de balle : {n} points, {p} % de la photo dévoilée.', {n: s.score, p: Math.round(B.revealed(s) * 100)}); if (c.sound) tone(180, 400); }
                api.save(); api.sidebar(); draw();
            }
            function step(dt) {
                const s = g.s, sp = 520 * (c.slow ? 0.65 : 1);
                if (held.l) B.paddle(s, s.paddle.x - sp * dt / 1000); if (held.r) B.paddle(s, s.paddle.x + sp * dt / 1000);
                const r = B.step(s, dt / 1000);
                if (r.broke && c.sound) tone(520 + Math.random() * 200, 60);
                if (r.lost && !s.over) { msg = i18n('Balle perdue ! Encore {n} vie(s).', {n: s.lives}); say(host, msg); if (c.sound) tone(240, 200); api.save(); }
                if (r.broke) { const lv = host.querySelector('[data-jrx-left]'); if (lv) lv.textContent = String(s.left); }
                if (s.over) end();
            }
            let cv = null, cx = null, k = 1;
            function paint() {
                if (!cx || !cv?.isConnected) return;
                const s = g.s, x = cx;
                x.save(); x.scale(k, k);
                x.fillStyle = plat(); x.fillRect(0, 0, s.W, s.H);
                // la photo, derrière le mur
                const top = s.bricks[0]?.y || 70, bot = Math.max(...s.bricks.map(b => b.y + b.h)), zone = {x: 10, y: top, w: s.W - 20, h: bot - top};
                if (img && img.complete && img.naturalWidth) {
                    const sc = Math.max(zone.w / img.naturalWidth, zone.h / img.naturalHeight), w = img.naturalWidth * sc, h = img.naturalHeight * sc;
                    x.save(); x.beginPath(); x.rect(zone.x, zone.y, zone.w, zone.h); x.clip(); x.drawImage(img, zone.x + (zone.w - w) / 2, zone.y + (zone.h - h) / 2, w, h); x.restore();
                } else {
                    // pas de photo : un arbre dessiné
                    x.fillStyle = '#eaf2ff'; x.fillRect(zone.x, zone.y, zone.w, zone.h);
                    x.fillStyle = '#080808'; x.fillRect(s.W / 2 - 8, zone.y + zone.h * 0.55, 16, zone.h * 0.45);
                    x.fillStyle = '#198754'; x.beginPath(); x.arc(s.W / 2, zone.y + zone.h * 0.4, zone.h * 0.35, 0, 7); x.fill(); x.strokeStyle = '#080808'; x.lineWidth = 3; x.stroke();
                }
                for (const b of s.bricks) {
                    if (b.hp <= 0) continue;
                    x.fillStyle = b.hp > 1 ? '#080808' : ['#1d4ed8', '#8fb4ff', '#bcd3ff'][(b.r + b.c) % 3]; x.fillRect(b.x, b.y, b.w, b.h);
                    x.strokeStyle = b.hp > 1 ? '#fff' : '#080808'; x.lineWidth = 2; x.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
                }
                const p = s.paddle; x.fillStyle = '#080808'; x.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h); x.strokeStyle = '#000'; x.lineWidth = 2; x.strokeRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
                const b = s.ball; x.fillStyle = '#f2c230'; x.beginPath(); x.arc(b.x, b.y, b.r, 0, 7); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 1.5; x.stroke();
                x.fillStyle = '#080808'; x.font = '700 18px system-ui, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'top';
                x.fillText(`${'●'.repeat(Math.max(0, s.lives))}`, 10, 16); x.textAlign = 'right'; x.fillText(String(s.score), s.W - 10, 16);
                if (b.stuck && !s.over) { x.textAlign = 'center'; x.font = '600 16px system-ui, sans-serif'; x.fillText(i18n('Espace ou toucher : lancer la balle'), s.W / 2, s.H - 90); }
                x.restore();
                const m = host.querySelector('[data-jrx-msg]'); if (m && m.textContent !== msg) m.textContent = msg;
            }
            function draw() {
                const s = g.s, avW = Math.min(host.clientWidth || 360, window.innerWidth - 24, 520);
                const avH = Math.max(320, (window.innerHeight || 700) - (window.innerWidth < 700 ? 300 : 220));
                k = Math.min(avW / s.W, avH / s.H, 1.1);
                api.sub([i18n('{n} rangées', {n: c.rows}), g.photo?.title ? `🖼 ${g.photo.title}` : '', c.slow ? i18n('mode lent') : ''].filter(Boolean).join(' · '));
                host.innerHTML = `${sh.bar([{name: i18n('Score'), score: s.score, color: '#b5523a', on: !over(), extra: `<small>${esc(i18n('{n} vie(s)', {n: s.lives}))}</small>`}])}
                  <div class="goose-game-layout jrx jrx-briques"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jrx-stage is-col ${sh.paused ? 'jp-hide' : ''}"><canvas class="jrx-cv" data-jrx-cv role="img" aria-label="${esc(i18n('Le terrain : la balle, la raquette et le mur de briques'))}"></canvas></div>
                    ${over() ? '' : `<div class="jrx-pad jrx-pad-b" role="group" aria-label="${esc(i18n('Les commandes'))}"><button type="button" class="jrx-b" data-k="l" aria-label="${esc(i18n('À gauche'))}">◀</button><button type="button" class="jrx-b is-wide" data-k="go">🚀 ${esc(i18n('Lancer', {ctx: 'start'}))}</button><button type="button" class="jrx-b" data-k="r" aria-label="${esc(i18n('À droite'))}">▶</button></div>`}</div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status" data-jrx-msg>${esc(msg)}</p>
                      <p class="jrx-live" aria-live="polite" data-jrx-live></p>
                      <p class="jf-small">${esc(i18n('Briques restantes :'))} <b data-jrx-left>${s.left}</b> / ${s.total}</p>
                      ${g.photo?.title ? `<p class="jf-small">🖼 ${esc(g.photo.title)}</p>` : !g.photo ? `<p class="muted jf-small">${esc(i18n('Aucune photo de famille utilisable dans tes médias : un arbre dessiné la remplace.'))}</p>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une nouvelle partie.'))}</p>` : ''}
                      ${Pl.records.html('briques', `${c.rows}-${c.speed}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : ← → la raquette, Espace lance la balle, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                cv = host.querySelector('[data-jrx-cv]'); cx = canvasFit(cv, Math.round(s.W * k), Math.round(s.H * k)); cx.save();
                const sig = api.signal;
                const toX = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / k; };
                cv.addEventListener('pointermove', e => { if (!running()) return; B.paddle(g.s, toX(e)); if (g.s.ball.stuck) paint(); }, {signal: sig});
                cv.addEventListener('pointerdown', e => { if (!running()) return; B.paddle(g.s, toX(e)); if (g.s.ball.stuck) launch(); }, {signal: sig});
                host.querySelectorAll('.jrx-pad-b [data-k]').forEach(b => {
                    if (b.dataset.k === 'go') { b.addEventListener('click', launch, {signal: sig}); return; }
                    const key = b.dataset.k, on = v => { held[key] = v; };
                    b.addEventListener('pointerdown', e => { e.preventDefault(); on(true); run?.kick(); }, {signal: sig});
                    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, () => on(false), {signal: sig}));
                    b.addEventListener('click', e => { if (e.detail === 0 && running()) { B.paddle(g.s, g.s.paddle.x + (key === 'l' ? -40 : 40)); paint(); } }, {signal: sig});
                });
                paint();
                say(host, over() ? msg : sh.paused ? i18n('En pause') : i18n('{n} briques à casser, {v} vie(s).', {n: s.left, v: s.lives}));
                if (!over() && !sh.paused) { run?.stop(); run = loop(host, running, step, paint); }
            }
            let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (host.isConnected) draw(); }, 200); }, {signal: api.signal});
            const saver = setInterval(() => { if (running()) api.save(); }, 4000);
            api.onCleanup(() => { run?.stop(); clearInterval(saver); sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
