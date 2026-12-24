/* LCNDA — 🎲 Jeux de défis (1/2) : 📦 Pousse-cartons des archives et 🟫 Pentominos (Jeux de la famille, app-jeu-famille.js ;
 * barre commune app-jeu-plateau.js ; moteurs app-jeu-defis-moteur.js, testés dans Node).
 * 📦 Pousser les boîtes d'archives sur les emplacements : 560 niveaux (1–20 faits main ; les autres originaux, faits par un générateur et
 *    classés par difficulté : app-jeu-defis-niveaux.js), rangés par paliers (Débutant… Expert, Maître, Grand maître) et pages de 20, avec « Aller au niveau » ;
 *    chaque niveau garde son identifiant (records, partie en cours) même si des niveaux sont insérés avant lui à l'écran ; flèches, doigt,
 *    clic sur une case pour y marcher ; ↶ annuler, ↺ recommencer, 💡 le prochain pas (la solution gardée, sinon le solveur borné) ;
 *    record de coups par niveau.
 * 🟫 Remplir un rectangle (6 × 10, 5 × 12, 4 × 15, 3 × 20) avec les 12 pièces de cinq carrés ; ⟳ tourner, ⇋ retourner ; 💡 une pièce
 *    bien placée (le solveur part des pièces déjà posées).
 * Rien n'est écrit dans la base : la partie se garde dans ce navigateur, comme les autres jeux.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, E = () => window.LCNDA_DEFIS;
    if (!J() || !P() || !E()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = [[0, 'Aucun'], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const hintsHtml = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS.map(([v, t]) => [v, h.esc(i18n(t))]), c.hints)}</div>`;
    /* 📦 Pousse-cartons (parties 1, 2 et 3) : en plus, « Illimités » (valeur −1 : le compteur ne bloque jamais) */
    const SOKO_HINTS = [...HINTS, [-1, 'Illimités']];
    const cleanSokoHints = v => ([-1, 0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const sokoHintsHtml = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', SOKO_HINTS.map(([v, t]) => [v, h.esc(i18n(t))]), c.hints)}</div>`;
    const ARROW = {u: '↑', d: '↓', l: '←', r: '→'};
    const DIR_TXT = {u: 'vers le haut', d: 'vers le bas', l: 'vers la gauche', r: 'vers la droite'};
    const KEYS = {ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd'};

    /* ═════════ 📦 Pousse-cartons des archives ═════════ */
    /* Un niveau a un identifiant (id : records « n{id} », partie « lv », réglage « level » — il ne change jamais) et une place à l'écran
     * (pos : « Niveau {pos + 1} », rangé par palier puis par difficulté) : soko.posOf(id), soko.idAt(pos) (app-jeu-defis-moteur.js).
     * Les paliers (Débutant, Facile…, en places) se découpent en pages de 20 (« 21–40 ») pour rester lisibles à 390 px. */
    const PAGE = 20;
    const numOf = id => E().soko.posOf(id) + 1;
    const tierSpan = k => { const T = E().soko.TIERS, a = T[k]?.from ?? 0, b = (T[k + 1]?.from ?? E().soko.count) - 1; return [a, b]; };
    const span = (a, b) => (a === b ? `${a + 1}` : `${a + 1}–${b + 1}`);
    const tierRange = k => span(...tierSpan(k));
    /** les pages d'un palier : [[a, b], …] (places) ; la dernière, si elle est trop courte (moins de 10), rejoint la précédente */
    const pagesOf = k => { const [a, b] = tierSpan(k), out = []; for (let x = a; x <= b; x += PAGE) out.push([x, Math.min(b, x + PAGE - 1)]); if (out.length > 1 && out[out.length - 1][1] - out[out.length - 1][0] < 9) { const l = out.pop(); out[out.length - 1][1] = l[1]; } return out; };
    const pageOf = pos => { const pg = pagesOf(E().soko.tierOf(pos)); return pg.find(([a, b]) => pos >= a && pos <= b) || pg[0]; };
    let sokoSeg = null;
    /** la préparation : les pages du palier (s'il y en a plusieurs), puis les niveaux de la page */
    const lvSegHtml = id => {
        if (!sokoSeg) return '';
        const pos = E().soko.posOf(id), tk = E().soko.tierOf(pos), pg = pagesOf(tk), [a, b] = pageOf(pos);
        return `${pg.length > 1 ? `<div class="jso-pages">${sokoSeg('lvpage', pg.map(([x, y]) => [x, span(x, y)]), a)}</div>` : ''}${sokoSeg('level', Array.from({length: b - a + 1}, (_, i) => [E().soko.idAt(a + i), String(a + i + 1)]), id)}`;
    };
    function sokoSetupSync(c, form, typing) {
        if (!form) return;
        const tk = E().soko.tierOf(E().soko.posOf(c.level));
        form.querySelectorAll('[data-jf-seg="tier"]').forEach(b => { const on = Number(b.dataset.v) === tk; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
        const box = form.querySelector('[data-jso-lvseg]'); if (box) box.innerHTML = lvSegHtml(c.level);
        const n = form.querySelector('[data-jso-num]'); if (n && !typing) n.value = numOf(c.level);
    }
    /** « Les plus rusés » : le premier niveau du palier Maître s'il existe, sinon d'Expert (« Niveau 501 » : à changer avec le texte si les paliers changent) */
    const rusePos = () => { const T = E().soko.TIERS; return (T.find(t => t.name === 'Maître') || T.find(t => t.name === 'Expert') || T[T.length - 1]).from; };
    const SOKO_RULES = () => `<p>${i18n('Tu es l’archiviste. <b>Pousse chaque carton d’archives sur un emplacement</b> (les cases marquées d’un rond). On pousse, on ne tire jamais, et un seul carton à la fois.')}</p>
        <p>${i18n('Flèches du clavier, glisser du doigt, boutons ← ↑ → ↓, ou un clic sur une case libre pour y marcher. Un carton coincé dans un coin ne ressort plus : ↶ (⌘Z) annule un pas, ↺ recommence le niveau.')}</p>
        <p>${i18n('💡 donne le prochain pas d’une solution. Le record de chaque niveau est le plus petit nombre de pas.')}</p>`;
    /* 📦 Partie 2 · Salles spéciales (app-jeu-cartons2*.js, chargés avant ce fichier) : réglages cfg.part (1 ou 2) et cfg.level2
     * (l'identifiant lisible du niveau, « p2-c03-07 ») ; partie gardée : g.part (absent = 1 : les parties d'avant restent en partie 1)
     * et g.p2 (l'état de la partie 2). Records inchangés : « n{id} » (partie 1), « p2:{id} » (partie 2). Le changement de partie
     * remonte le corps de la partie sans recharger : chaque corps a son propre AbortController, arrêté au changement ou à la sortie. */
    const C2 = () => window.LCNDA_CARTONS2_UI;
    /* 📦 Partie 3 · Les réserves en mouvement (app-jeu-cartons3*.js, chargés avant ce fichier) : réglage cfg.level3 (« p3-c04-017 »),
     * partie gardée g.p3 (et g.p3home : l'accueil de la partie 3) ; records « p3:{id} ». Même changement de partie que la partie 2. */
    const C3 = () => window.LCNDA_CARTONS3_UI;
    const cleanPart = v => (Number(v) === 2 && C2() ? 2 : Number(v) === 3 && C3() ? 3 : 1);
    const cleanLevel2 = v => (C2() ? C2().cleanId(String(v || '')) : String(v || '').slice(0, 40));
    const cleanLevel3 = v => (C3() ? C3().cleanId(String(v || '')) : String(v || '').slice(0, 40));
    /** la partie 1 est-elle gagnée (tous les cartons sur un emplacement) ? */
    const won1 = g => !!g.s && Array.isArray(g.s.boxes) && g.s.boxes.every(b => g.s.map[b] === '.');
    let sokoH = null;
    /** parties 2 et 3 : les pages de 20 du chapitre (300 niveaux et plus), puis les niveaux de la page */
    const pagedSeg = (U, id, pageKey, lvKey) => {
        const lv = U.level(U.cleanId(id)); if (!sokoSeg || !lv) return '';
        const L = U.levelsOfChapter(lv.ch), pg = U.pagesOf(lv.ch), k = L.indexOf(lv), [a, b] = pg.find(([x, y]) => k >= x && k <= y) || pg[0];
        return `${pg.length > 1 ? `<div class="jso-pages">${sokoSeg(pageKey, pg.map(([x, y]) => [L[x].id, `${x + 1}–${y + 1}`]), L[a].id)}</div>` : ''}${sokoSeg(lvKey, L.slice(a, b + 1).map((l, j) => [l.id, String(a + j + 1)]), lv.id)}`;
    };
    const lv2Seg = id => pagedSeg(C2(), id, 'lv2page', 'level2');
    const lv3Seg = id => pagedSeg(C3(), id, 'lv3page', 'level3');
 /** 🛠 l'atelier de niveaux (app-jeu-atelier-niveaux.js) : ses deux entrées, en tête des réglages */
    const AT = () => window.LCNDA_ATELIER_NIVEAUX;
    const atelierRow = h => (AT() ? `<div class="jf-row atn-entry"><button type="button" class="button small secondary" data-atn-open="atelier">🛠 ${h.esc(i18n('Atelier de niveaux'))}</button><button type="button" class="button small secondary" data-atn-open="mes">📂 ${h.esc(i18n('Mes niveaux'))}</button><small class="muted">${h.esc(i18n('Fabrique tes propres niveaux, vérifie-les et partage-les.'))}</small></div>` : '');
    function sokoFields(c, h) {
        sokoH = h; sokoSeg = h.seg;
        const part = cleanPart(c.part), partRow = atelierRow(h) + (C2() ? `<div class="jf-row"><span class="jf-lab">📦 ${h.esc(i18n(C3() ? 'Partie 1, 2 ou 3' : 'Partie 1 ou 2'))}</span>${h.seg('part', [[1, h.esc(i18n('Partie 1 · Classique'))], [2, h.esc(i18n('Partie 2 · Salles spéciales'))], ...(C3() ? [[3, h.esc(i18n('Partie 3 · Les réserves en mouvement'))]] : [])], part)}</div>` : '');
        if (part === 3 && !C3().loaded()) { // les niveaux de la partie 3 se chargent à la demande, comme ceux de la partie 2
            C3().ensure().then(ok => { if (!ok) return; document.querySelectorAll('[data-c3-wait]').forEach(el => { const box = el.closest('[data-jf-fields]'); if (box && cleanPart(c.part) === 3) box.innerHTML = sokoFields(c, h); }); });
            return `${partRow}<p class="muted jf-small" data-c3-wait role="status">⏳ ${h.esc(i18n('On prépare les réserves en mouvement…'))}</p>${sokoHintsHtml(c, h)}`;
        }
        if (part === 3) {
            const U = C3(), lv = U.level(U.cleanId(c.level3));
            return `${partRow}<div class="jf-row"><span class="jf-lab">🏛 ${h.esc(i18n('Commencer à la salle'))}</span>
                <div class="jso-tiers">${h.seg('ch3', U.chapters().map(x => [x.n, `${x.icon} ${h.esc(x.title)}`]), lv.ch)}</div>
                <div class="jdf-lvls" data-c3-lvseg>${lv3Seg(lv.id)}</div></div>${sokoHintsHtml(c, h)}`;
        }
        if (part === 2 && !C2().loaded()) { // les salles se chargent à la demande : on redessine quand elles sont là
            C2().ensure().then(ok => { if (!ok) return; document.querySelectorAll('[data-c2-wait]').forEach(el => { const box = el.closest('[data-jf-fields]'); if (box && cleanPart(c.part) === 2) box.innerHTML = sokoFields(c, h); }); });
            return `${partRow}<p class="muted jf-small" data-c2-wait role="status">⏳ ${h.esc(i18n('On prépare les salles spéciales…'))}</p>${sokoHintsHtml(c, h)}`;
        }
        if (part === 2) {
            const U = C2(), lv = U.level(U.cleanId(c.level2));
            return `${partRow}<div class="jf-row"><span class="jf-lab">🏛 ${h.esc(i18n('Commencer à la salle'))}</span>
                <div class="jso-tiers">${h.seg('ch2', U.chapters().map(x => [x.n, `${x.icon} ${h.esc(x.title)}`]), lv.ch)}</div>
                <div class="jdf-lvls" data-c2-lvseg>${lv2Seg(lv.id)}</div></div>${sokoHintsHtml(c, h)}`;
        }
        const tk = E().soko.tierOf(E().soko.posOf(c.level)), N = E().soko.count;
        return `${partRow}<div class="jf-row"><span class="jf-lab">📦 ${h.esc(i18n('Commencer au niveau'))}</span>
                <div class="jso-tiers">${h.seg('tier', E().soko.TIERS.map((t, k) => [k, `${h.esc(i18n(t.name, {ctx: 'palier'}))} <small>${tierRange(k)}</small>`]), tk)}</div>
                <div class="jdf-lvls" data-jso-lvseg>${lvSegHtml(c.level)}</div>
                <label class="jso-go"><span>${h.esc(i18n('Numéro du niveau (1 à {n})', {n: N}))}</span><input type="number" min="1" max="${N}" step="1" inputmode="numeric" value="${numOf(c.level)}" data-jso-num></label></div>${sokoHintsHtml(c, h)}`;
    }
    J().register({
        key: 'cartons', short: 'Pousse-cartons', icon: '📦', label: '📦 Pousse-cartons des archives', title: 'Pousse-cartons des archives', eyebrow: 'POUSSE-CARTONS',
        desc: C3() ? 'Pousse les cartons d’archives sur leurs emplacements, sans les coincer : 560 niveaux + 6 348 salles spéciales + 5 492 réserves en mouvement, du plus simple au plus rusé.' : C2() ? 'Pousse les cartons d’archives sur leurs emplacements, sans les coincer : 560 niveaux + 6 348 salles spéciales, du plus simple au plus rusé.' : 'Pousse les cartons d’archives sur leurs emplacements, sans les coincer : 560 niveaux, du plus simple au plus rusé.',
        rulesHint: 'Flèches ou glisser du doigt ; on pousse un carton à la fois. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le rangement du grenier', fieldsTitle: 'Les niveaux',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({level: 0, hints: 3, part: 1, level2: '', level3: ''}),
        clean: c => ({...c, level: E().soko.cleanId(c.level), hints: cleanSokoHints(c.hints), part: cleanPart(c.part), level2: cleanLevel2(c.level2), level3: cleanLevel3(c.level3)}), // level : un id (les anciens numéros 0…259 en sont)
        ready: [{k: 'debut', name: 'Pour commencer', hint: 'Niveau 1, avec des conseils', cfg: {level: 0, hints: 10, part: 1}}, {k: 'ruse', name: 'Les plus rusés', hint: 'Niveau 501, sans conseil', cfg: {level: E().soko.idAt(rusePos()), hints: 0, part: 1}},
            ...(C2() ? [{k: 'salles', name: 'Les salles spéciales', hint: 'Partie 2, la première salle, avec des conseils', cfg: {part: 2, level2: C2().first(), hints: 10}}] : []),
            ...(C3() ? [{k: 'reserves', name: 'Les réserves en mouvement', hint: 'Partie 3, la première salle, avec des conseils', cfg: {part: 3, level3: C3().first(), hints: 10}}] : [])],
        fieldsHtml: sokoFields,
        bindFields: (form, c, save, {ws, ctx} = {}) => form.addEventListener('click', e => { const b = e.target.closest('[data-atn-open]'); if (b && AT() && ws) AT().open(ws, ctx, b.dataset.atnOpen); }),
        onSeg: (k, v, c, form) => {
            if (k === 'hints') c.hints = Number(v);
            if (k === 'part') { c.part = cleanPart(v); const box = form?.querySelector('[data-jf-fields]'); if (box && sokoH) box.innerHTML = sokoFields(c, sokoH); }
            if (k === 'ch2' && C2()) { const l = C2().levelsOfChapter(Number(v))[0]; if (l) { c.level2 = l.id; const box = form?.querySelector('[data-c2-lvseg]'); if (box) box.innerHTML = lv2Seg(l.id); } }
            if (k === 'lv2page' && C2()) { c.level2 = cleanLevel2(v); const box = form?.querySelector('[data-c2-lvseg]'); if (box) box.innerHTML = lv2Seg(c.level2); }
            if (k === 'level2') c.level2 = cleanLevel2(v);
            if (k === 'ch3' && C3()) { const l = C3().levelsOfChapter(Number(v))[0]; if (l) { c.level3 = l.id; const box = form?.querySelector('[data-c3-lvseg]'); if (box) box.innerHTML = lv3Seg(l.id); } }
            if (k === 'lv3page' && C3()) { c.level3 = cleanLevel3(v); const box = form?.querySelector('[data-c3-lvseg]'); if (box) box.innerHTML = lv3Seg(c.level3); }
            if (k === 'level3') c.level3 = cleanLevel3(v);
            if (k === 'level') { c.level = E().soko.cleanId(v); const n = form?.querySelector('[data-jso-num]'); if (n) n.value = numOf(c.level); }
            if (k === 'lvpage') { c.level = E().soko.idAt(Number(v)); sokoSetupSync(c, form); }
            if (k === 'tier') { const t = E().soko.TIERS[Number(v)]; if (t) { c.level = E().soko.idAt(t.from); sokoSetupSync(c, form); } }
        },
        onInput: (t, c, form) => {
            if (!t.matches('[data-jso-num]')) return;
            const n = Math.floor(Number(t.value)); if (!(n >= 1 && n <= E().soko.count)) return;
            c.level = E().soko.idAt(n - 1); sokoSetupSync(c, form, true);
        },
        // la partie 1 est toujours prête (lv, s) ; la partie 2 (g.p2) l'est aussi quand on la choisit
        start: async c => {
            const part = cleanPart(c.part), lv = E().soko.cleanId(c.level);
            if (part === 2 && !(await C2().ensure())) return {error: i18n('Les salles spéciales n’ont pas pu se charger : recharge la page.')};
            if (part === 3 && !(await C3().ensure())) return {error: i18n('Les réserves en mouvement n’ont pas pu se charger : recharge la page.')};
            return {lv, s: E().soko.level(lv), hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours'), part, ...(part === 2 ? {p2: C2().start(cleanLevel2(c.level2))} : {}), ...(part === 3 ? {p3: C3().start(cleanLevel3(c.level3))} : {})};
        },
        mount: (host, g, api) => mountCartons(host, g, api),
    });
    /** 🛠 pour l'atelier de niveaux : l'écran de la partie 1 sur un niveau fait par l'utilisateur (opts.custom : voir mountPart1) */
    window.LCNDA_CARTONS1_UI = {mount: (host, g, api, opts = {}) => mountPart1(host, g, api, null, null, opts.custom || null)};
    /** le corps d'une partie : la partie 1 ou la partie 2, chacune sur son sous-AbortController ; le changement remonte l'autre sans recharger */
    function mountCartons(host, g, api) {
        let stopCur = null;
        api.onCleanup(() => stopCur?.());
        const open = part => {
            const sub = new AbortController(); let fin = null, done = false;
            api.signal.addEventListener('abort', () => sub.abort(), {once: true, signal: sub.signal});
            stopCur = () => { if (done) return; done = true; sub.abort(); try { fin?.(); } catch (_) {} };
            const a = {...api, signal: sub.signal, onCleanup: fn => { fin = fn; }};
            g.part = part;
            const to3 = C3() ? () => { g.p3home = !g.p3; switchTo(3); } : null; // la première fois : l'accueil de la partie 3
            if (part === 3) C3().mount(host, g, a, {onPart1: () => switchTo(1), onPart2: C2() ? () => switchTo(2) : null});
            else if (part === 2) C2().mount(host, g, a, {onPart1: () => switchTo(1), onPart3: to3});
            else mountPart1(host, g, a, C2() ? () => switchTo(2) : null, to3);
        };
        function switchTo(part) {
            stopCur?.(); part = cleanPart(part);
            if (g.cfg) g.cfg.part = part; // « Rejouer » reste dans la même partie
            g.finished = part === 3 ? !!g.p3?.finished : part === 2 ? !!g.p2?.finished : won1(g); g.status = g.finished ? g.status : i18n('Partie en cours');
            open(part); api.save(); api.sidebar();
        }
        open(cleanPart(g.part));
    }
    /** la partie 1 (le corps d'avant, inchangé) ; onPart2 : le bouton « Partie 2 · Salles spéciales »
     *  cu (🛠 Atelier de niveaux, app-jeu-atelier-niveaux.js) : {lines, key, name, sub, backLabel, onBack, onWin} : un niveau fait
     *  par l'utilisateur, sans liste de niveaux ni « Niveau suivant » ; record « key », onWin({moves, pushes, path}) à la victoire */
    function mountPart1(host, g, api, onPart2, onPart3, cu = null) {
        {
            const {esc} = api, c = g.cfg, Pl = P(), S = () => E().soko;
            const fresh = () => (cu ? S().parse(cu.lines) : S().level(g.lv)), rk = () => (cu ? cu.key : `n${g.lv}`);
            if (cu && !g.s) g.s = fresh();
            // 🛠 les pas joués (la preuve du niveau pour l'atelier), suivis comme l'historique ↶
            const track = a => { if (!cu) return; g.pst = [...(g.pst || []), g.path || ''].slice(-400); g.path = a === null ? '' : (g.path || '') + a; };
            const untrack = () => { if (cu) g.path = (g.pst || []).pop() || ''; };
            let hint = null, msg = '', bump = false, view = pageOf(S().posOf(g.lv || 0))[0]; // view : la place du début de la page montrée dans « Les niveaux »
            const pos = () => S().posOf(g.lv);
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'cartons', title: 'Pousse-cartons des archives', rulesHtml: SOKO_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints < 0 ? Infinity : c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || e.ctrlKey || e.metaKey || e.altKey) return false; const d = KEYS[e.key]; if (d) { e.preventDefault(); go(d); return true; } return false; },
            });
            const solved = i => (Pl.records.get('cartons', `n${i}`)?.w || 0) > 0;
            function go(d, quiet) {
                if (over() || sh.paused) return false;
                const before = JSON.stringify(g.s), r = S().move(g.s, d);
                if (!r.moved) { if (!quiet) { bump = true; draw(); } return false; }
                g.hist = [...(g.hist || []), before].slice(-400); track(d); hint = null; msg = '';
                if (r.won) win();
                if (!quiet) { api.save(); draw(); }
                return true;
            }
            function walkTo(i) {
                if (over() || sh.paused) return;
                // un carton juste à côté : on le pousse
                const s = g.s, pr = Math.floor(s.p / s.w), pc = s.p % s.w, r = Math.floor(i / s.w), cc = i % s.w;
                if (s.boxes.includes(i) && Math.abs(pr - r) + Math.abs(pc - cc) === 1) { go(r < pr ? 'u' : r > pr ? 'd' : cc < pc ? 'l' : 'r'); return; }
                const path = S().walk(s, i); if (!path) { bump = true; draw(); return; }
                for (const d of path) if (!go(d, true)) break;
                api.save(); draw();
            }
            function win() {
                sh.settle(); g.finished = true; const n = g.s.moves;
                g.status = cu ? i18n('« {name} » réussi en {moves}', {name: cu.name, moves: api.plural(n, 'coup')}) : i18n('Niveau {n} réussi en {moves}', {n: pos() + 1, moves: api.plural(n, 'coup')});
                const best = {v: n, label: api.plural(n, 'coup'), low: true};
                const rec = cu ? Pl.records.add('cartons', rk(), 'w', best, {g, id: rk()}) : Pl.records.add('cartons', `n${g.lv}`, 'w', best, {g, id: `n${g.lv}`});
                msg = rec.newBest && (rec.rec.w > 1) ? i18n('🏆 Nouveau record pour ce niveau : {n} pas !', {n}) : '';
                cu?.onWin?.({moves: n, pushes: g.s.pushes || 0, path: g.path || ''});
                api.sidebar();
            }
            function undo() {
                const prev = (g.hist || []).pop(); if (!prev) return;
                g.s = JSON.parse(prev); untrack(); g.undos = (g.undos || 0) + 1; g.finished = false; hint = null; msg = ''; g.status = i18n('Partie en cours');
                api.save(); api.sidebar(); draw();
            }
            function setLevel(n) {
                sh.settle(); g.lv = S().cleanId(n); g.s = S().level(g.lv); view = pageOf(pos())[0]; g.hist = []; g.finished = false; hint = null; msg = ''; g.ms = 0;
                g._rec = {}; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function restart() { if (!g.s.moves) return; const before = JSON.stringify(g.s); g.s = fresh(); track(null); g.hist = [...(g.hist || []), before].slice(-400); g.finished = false; hint = null; msg = ''; api.save(); draw(); }
            function giveHint() {
                if (over() || !(c.hints < 0 || g.hintsLeft > 0)) return;
                // la solution gardée si on est dessus, sinon le solveur, borné (états et temps) pour ne pas geler l'écran
                const r = S().hintAt(g.s, cu ? null : g.lv, {max: 150000, ms: 700});
                if (r.none) { msg = i18n('Plus de solution d’ici : ↶ annule un pas, ↺ recommence le niveau.'); draw(); return; }
                if (r.unknown) { msg = i18n('Je ne trouve pas de suite depuis ici : ↶ annule ou ↺ recommence.'); draw(); return; }
                hint = r.d || null; if (!(c.hints < 0)) g.hintsLeft--; api.save(); draw();
            }
            function cellHtml(s, i) {
                const ch = s.map[i], box = s.boxes.includes(i), me = s.p === i, goal = ch === '.', r = Math.floor(i / s.w), cc = i % s.w;
                if (ch === '#') return '<i class="jso-c is-wall" aria-hidden="true"></i>';
                if (ch === '~') return '<i class="jso-c is-out" aria-hidden="true"></i>';
                const lab = me ? i18n('L’archiviste') : box ? (goal ? i18n('Un carton rangé') : i18n('Un carton')) : goal ? i18n('Un emplacement') : i18n('Case libre');
                return `<button type="button" class="jso-c ${goal ? 'is-goal' : ''} ${box ? 'is-box' : ''} ${me ? 'is-me' : ''}" data-r="${r}" data-c="${cc}" data-i="${i}" aria-label="${esc(lab)}" tabindex="-1">${box ? '<span class="jso-box" aria-hidden="true">📦</span>' : me ? '<span class="jso-me" aria-hidden="true">🧑‍💼</span>' : ''}</button>`;
            }
            function draw() {
                const s = g.s, done = s.boxes.filter(b => s.map[b] === '.').length, total = s.boxes.length;
                const wrapW = Math.min(560, (host.clientWidth || 600) - (window.innerWidth < 900 ? 40 : 360)), cell = Math.max(22, Math.min(52, Math.floor(Math.max(220, wrapW) / s.w)));
                api.sub(cu ? cu.sub : [i18n('Niveau {n} sur {total}', {n: pos() + 1, total: S().count}), i18n('{n} cartons à ranger', {n: total})].join(' · '));
                const best = Pl.records.get('cartons', rk())?.best?.v || 0;
                const status = over() ? `🎉 ${esc(i18n('Tous les cartons sont rangés !'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('{done} sur {total} cartons rangés', {done, total}));
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: s.moves, extra: best ? `<small>${esc(i18n('record {n}', {n: best}))}</small>` : ''}])}
                  <div class="goose-game-layout jdf"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jso-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jso-board ${bump ? 'is-bump' : ''}" style="--w:${s.w};--cell:${cell}px" role="grid" aria-label="${esc(i18n('Les archives'))}" tabindex="0">${Array.from({length: s.w * s.h}, (_, i) => cellHtml(s, i)).join('')}</div></div>
                    <div class="jdf-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Marcher'))}">${['u', 'l', 'd', 'r'].map(d => `<button type="button" class="button small secondary ${hint === d ? 'is-hint' : ''}" data-jso-dir="${d}" aria-label="${esc(i18n({u: 'Vers le haut', d: 'Vers le bas', l: 'Vers la gauche', r: 'Vers la droite'}[d]))}" ${over() ? 'disabled' : ''}>${ARROW[d]}</button>`).join('')}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${hint && !over() ? `<p class="jpy-hint">💡 ${esc(i18n('Essaie {dir}.', {dir: `${ARROW[hint]} ${i18n(DIR_TXT[hint])}`}))}</p>` : ''}
                      <p class="jf-small">${esc(i18n('{n} pas · {p} poussées', {n: s.moves, p: s.pushes}))}</p>
                      ${cu ? `<div class="jdf-acts"><button type="button" class="button small secondary" data-jso-restart ${s.moves ? '' : 'disabled'}>↺ ${esc(i18n('Recommencer le niveau'))}</button><button type="button" class="button small secondary" data-jso-back>${esc(cu.backLabel)}</button></div>
                      ${Pl.records.html('cartons', rk(), cu.name)}` : `<div class="jdf-acts">${over() && pos() < S().count - 1 ? `<button type="button" class="button small" data-jso-next>${esc(i18n('Niveau suivant'))} ▶</button>` : ''}<button type="button" class="button small secondary" data-jso-restart ${s.moves ? '' : 'disabled'}>↺ ${esc(i18n('Recommencer le niveau'))}</button>${onPart2 ? `<button type="button" class="button small secondary" data-jso-part2>🏛 ${esc(i18n('Partie 2 · Salles spéciales'))}</button>` : ''}${onPart3 ? `<button type="button" class="button small secondary" data-jso-part3>📦 ${esc(i18n('Partie 3 · {n}', {n: '2 450'}))}</button>` : ''}</div>
                      <p class="jf-lab jf-small">${esc(i18n('Les niveaux'))}</p>
                      <div class="jdf-lvls jso-tabs" role="group" aria-label="${esc(i18n('Les paliers'))}">${S().TIERS.map((t, k) => { const [a, b] = tierSpan(k), on = view >= a && view <= b; let n = 0; for (let x = a; x <= b; x++) if (solved(S().idAt(x))) n++; return `<button type="button" class="${on ? 'is-active' : ''}" data-jso-tier="${k}" aria-pressed="${on}" title="${esc(i18n('Niveaux {range} : {n} réussis sur {total}', {range: tierRange(k), n, total: b - a + 1}))}">${esc(i18n(t.name, {ctx: 'palier'}))} <small>${tierRange(k)}</small></button>`; }).join('')}</div>
                      ${(() => { const pg = pagesOf(S().tierOf(view)); return pg.length > 1 ? `<div class="jdf-lvls jso-tabs jso-pages" role="group" aria-label="${esc(i18n('Les pages du palier'))}">${pg.map(([a, b]) => { let n = 0; for (let x = a; x <= b; x++) if (solved(S().idAt(x))) n++; return `<button type="button" class="${a === view ? 'is-active' : ''}" data-jso-page="${a}" aria-pressed="${a === view}" title="${esc(i18n('Niveaux {range} : {n} réussis sur {total}', {range: span(a, b), n, total: b - a + 1}))}">${span(a, b)}${n === b - a + 1 ? ' ✓' : ''}</button>`; }).join('')}</div>` : ''; })()}
                      <div class="jdf-lvls" role="group" aria-label="${esc(i18n('Les niveaux'))}">${(() => { const [a, b] = pageOf(view); return Array.from({length: b - a + 1}, (_, k) => a + k); })().map(x => { const i = S().idAt(x); return `<button type="button" class="${i === g.lv ? 'is-active' : ''} ${solved(i) ? 'is-done' : ''}" data-jso-lv="${i}" aria-pressed="${i === g.lv}" title="${esc(solved(i) ? i18n('Niveau {n} : réussi', {n: x + 1}) : i18n('Niveau {n}', {n: x + 1}))}">${x + 1}${solved(i) ? '✓' : ''}</button>`; }).join('')}</div>
                      <form class="jso-go" data-jso-go novalidate><label><span>${esc(i18n('Aller au niveau'))}</span><input type="number" min="1" max="${S().count}" step="1" inputmode="numeric" name="lv" placeholder="1–${S().count}"></label><button type="submit" class="button small secondary">${esc(i18n('Aller'))}</button></form>
                      ${Pl.records.html('cartons', `n${g.lv}`, i18n('Niveau {n}', {n: pos() + 1}))}`}
                      <p class="muted jf-small">${esc(i18n('Flèches du clavier, glisser du doigt ou clic sur une case. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind(); bump = false;
                const sig = {signal: api.signal}, board = host.querySelector('.jso-board');
                host.querySelectorAll('[data-jso-dir]').forEach(b => b.addEventListener('click', () => go(b.dataset.jsoDir), sig));
                host.querySelectorAll('[data-jso-lv]').forEach(b => b.addEventListener('click', () => setLevel(Number(b.dataset.jsoLv)), sig));
                host.querySelectorAll('[data-jso-tier]').forEach(b => b.addEventListener('click', () => { const k = Number(b.dataset.jsoTier); view = (S().tierOf(pos()) === k ? pageOf(pos()) : pagesOf(k)[0])[0]; draw(); host.querySelector(`[data-jso-tier="${k}"]`)?.focus(); }, sig));
                host.querySelectorAll('[data-jso-page]').forEach(b => b.addEventListener('click', () => { view = Number(b.dataset.jsoPage); draw(); host.querySelector(`[data-jso-page="${view}"]`)?.focus(); }, sig));
                host.querySelector('[data-jso-go]')?.addEventListener('submit', e => {
                    e.preventDefault(); const inp = e.target.querySelector('input'), n = Math.floor(Number(inp.value));
                    if (!(n >= 1 && n <= S().count)) { inp.setCustomValidity?.(i18n('Un numéro de 1 à {n}.', {n: S().count})); inp.reportValidity?.(); inp.setCustomValidity?.(''); return; }
                    setLevel(S().idAt(n - 1));
                }, sig);
                host.querySelector('[data-jso-next]')?.addEventListener('click', () => setLevel(S().idAt(pos() + 1)), sig);
                host.querySelector('[data-jso-restart]')?.addEventListener('click', restart, sig);
                host.querySelector('[data-jso-part2]')?.addEventListener('click', () => onPart2(), sig);
                host.querySelector('[data-jso-part3]')?.addEventListener('click', () => onPart3(), sig);
                host.querySelector('[data-jso-back]')?.addEventListener('click', () => cu.onBack?.(), sig);
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b && !moved) walkTo(Number(b.dataset.i)); }, sig);
                let st = null, moved = false;
                board.addEventListener('pointerdown', e => { st = {x: e.clientX, y: e.clientY}; moved = false; }, sig);
                board.addEventListener('pointerup', e => { if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; st = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; moved = true; setTimeout(() => { moved = false; }, 0); go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')); }, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        }
    }

    /* ═════════ 🟫 Pentominos ═════════ */
    const COLORS = {F: '#f6c1c1', I: '#bfe3f5', L: '#c9e7b9', N: '#f9dca7', P: '#d9c8f0', T: '#f3c9e4', U: '#b9e1d6', V: '#f0e39a', W: '#c5d3f5', X: '#f7b48a', Y: '#d4e8a1', Z: '#e2c7a8'};
    const SIZE_LAB = {'6x10': '6 × 10', '5x12': '5 × 12', '4x15': '4 × 15', '3x20': '3 × 20'};
    const PENTO_RULES = () => `<p>${i18n('<b>Remplis tout le rectangle avec les 12 pièces</b>, chacune faite de cinq carrés et utilisée une seule fois. Il y a beaucoup de façons d’y arriver (sauf en 3 × 20 : deux seulement).')}</p>
        <p>${i18n('Choisis une pièce en bas, ⟳ la tourne (touche R), ⇋ la retourne (touche F), puis clique dans le rectangle pour la poser. Un clic sur une pièce posée la reprend. ↶ (⌘Z) annule.')}</p>
        <p>${i18n('💡 pose une pièce au bon endroit pour que la suite reste possible, ou dit qu’il faut d’abord en enlever une.')}</p>`;
    J().register({
        key: 'pentos', short: 'Pentominos', icon: '🟫', label: '🟫 Pentominos', title: 'Pentominos', eyebrow: 'PENTOMINOS',
        desc: 'Remplis un rectangle avec les 12 pièces de cinq carrés : tourne-les, retourne-les, essaie encore. Un casse-tête qui se joue seul.',
        rulesHint: 'Choisis une pièce, tourne-la ou retourne-la, puis pose-la. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le grand rectangle', fieldsTitle: 'Le rectangle',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: '6x10', hints: 3}),
        clean: c => ({...c, size: SIZE_LAB[c.size] ? c.size : '6x10', hints: cleanHints(c.hints)}),
        ready: [{k: 'classique', name: 'Le classique', hint: '6 × 10', cfg: {size: '6x10'}}, {k: 'long', name: 'Le plus dur', hint: '3 × 20, deux solutions seulement', cfg: {size: '3x20', hints: 5}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('La taille'))}</span>${h.seg('size', Object.entries(SIZE_LAB), c.size)}</div>${hintsHtml(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = v; if (k === 'hints') c.hints = Number(v); },
        start: c => ({b: E().pento.create(c.size), sel: '', o: {}, hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), T = () => E().pento;
            let ghost = null, msg = '', hintP = null;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'pentos', title: 'Pentominos', rulesHtml: PENTO_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || e.ctrlKey || e.metaKey || e.altKey || !g.sel) return false;
                    const k = e.key.toLowerCase(); if (k === 'r') { e.preventDefault(); turn('rot'); return true; } if (k === 'f') { e.preventDefault(); turn('flip'); return true; }
                    return false;
                },
            });
            const oOf = k => Number(g.o?.[k]) || 0;
            const free = () => T().PIECES.filter(k => !g.b.placed.some(p => p.k === k));
            const grid = () => { const m = new Map(); g.b.placed.forEach(p => T().covered(p).forEach(([r, cc]) => m.set(`${r},${cc}`, p.k))); return m; };
            const push = () => { g.hist = [...(g.hist || []), JSON.stringify(g.b.placed)].slice(-200); };
            /** la pièce choisie, posée « autour » de la case (r, c) : le milieu de sa boîte sur la case */
            function at(k, r, cc) { const cells = T().orient(k, oOf(k)), h = Math.max(...cells.map(x => x[0])) + 1, w = Math.max(...cells.map(x => x[1])) + 1; return {k, o: oOf(k), r: r - Math.floor((h - 1) / 2), c: cc - Math.floor((w - 1) / 2)}; }
            function turn(how) { if (!g.sel || over()) return; const k = g.sel; g.o = {...(g.o || {}), [k]: how === 'rot' ? T().rotate(oOf(k)) : T().flip(oOf(k))}; ghost = ghost ? {...ghost} : null; api.save(); draw(); }
            function clickCell(r, cc) {
                if (over() || sh.paused) return;
                const k0 = grid().get(`${r},${cc}`), fitsHere = g.sel && T().fits(g.b, at(g.sel, r, cc));
                if (k0 && !fitsHere) { // reprendre la pièce posée
                    const p = g.b.placed.find(x => x.k === k0); push();
                    g.b.placed = g.b.placed.filter(x => x.k !== k0); g.sel = k0; g.o = {...(g.o || {}), [k0]: p.o}; msg = ''; hintP = null; api.save(); draw(); return;
                }
                if (!g.sel) { msg = i18n('Choisis d’abord une pièce en bas.'); draw(); return; }
                const p = at(g.sel, r, cc);
                if (!T().fits(g.b, p)) { msg = i18n('Elle ne rentre pas ici.'); draw(); return; }
                push(); g.b.placed = [...g.b.placed, p]; msg = ''; hintP = null;
                g.sel = ''; ghost = null;
                if (T().done(g.b)) win();
                api.save(); draw();
            }
            function win() {
                sh.settle(); g.finished = true; const ms = sh.elapsed();
                g.status = i18n('Rectangle rempli en {time}', {time: sh.fmt(ms)});
                { const rec = Pl.records.add('pentos', c.size, 'w', {v: Math.round(ms / 1000), label: sh.fmt(ms), low: true}, {g}); if (rec.newBest && rec.rec.w > 1) msg = i18n('🏆 Nouveau record : {time} !', {time: sh.fmt(ms)}); }
                api.sidebar();
            }
            function undo() {
                const prev = (g.hist || []).pop(); if (prev == null) return;
                g.b.placed = JSON.parse(prev); g.undos = (g.undos || 0) + 1; g.finished = false; msg = ''; hintP = null; g.status = i18n('Partie en cours');
                api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const sol = T().solve(g.b, 2.5e6);
                if (!sol) { msg = i18n('Avec les pièces déjà posées, le rectangle ne peut plus être rempli : enlève-en une (clic dessus) ou ↶.'); hintP = null; draw(); return; }
                const fresh = sol.filter(p => !g.b.placed.some(q => q.k === p.k));
                const p = fresh[0]; if (!p) return;
                push(); g.b.placed = [...g.b.placed, p]; g.o = {...(g.o || {}), [p.k]: p.o}; g.sel = ''; hintP = p.k; g.hintsLeft--; msg = i18n('💡 La pièce {k} est posée à un bon endroit.', {k: p.k});
                if (T().done(g.b)) win();
                api.save(); draw();
            }
            const mini = (k, o) => { const cells = T().orient(k, o), h = Math.max(...cells.map(x => x[0])) + 1, w = Math.max(...cells.map(x => x[1])) + 1, set = new Set(cells.map(([r, cc]) => `${r},${cc}`));
                return `<span class="jpento-mini" style="--h:${h};--w:${w};--pc:${COLORS[k]}">${Array.from({length: h * w}, (_, i) => `<i class="${set.has(`${Math.floor(i / w)},${i % w}`) ? 'is-on' : ''}"></i>`).join('')}</span>`; };
            function draw() {
                const b = g.b, m = grid(), left = free(), gh = ghost && g.sel ? at(g.sel, ghost.r, ghost.c) : null, ghOk = gh && T().fits(b, gh), ghSet = new Set(gh ? T().covered(gh).map(([r, cc]) => `${r},${cc}`) : []);
                api.sub([i18n('Rectangle {size}', {size: SIZE_LAB[c.size]}), i18n('{n} pièces sur 12', {n: b.placed.length})].join(' · '));
                const status = over() ? `🎉 ${esc(i18n('Le rectangle est rempli !'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : g.sel ? esc(i18n('Clique dans le rectangle pour poser la pièce {k}.', {k: g.sel})) : esc(i18n('Choisis une pièce.'));
                const cells = [];
                for (let r = 0; r < b.h; r++) for (let cc = 0; cc < b.w; cc++) {
                    const k = m.get(`${r},${cc}`), key = `${r},${cc}`, isG = ghSet.has(key);
                    cells.push(`<button type="button" class="jpento-c ${k ? 'is-on' : ''} ${k && k === hintP ? 'is-hint' : ''} ${isG ? (ghOk ? 'is-ghost' : 'is-bad') : ''}" data-r="${r}" data-c="${cc}" style="${k ? `--pc:${COLORS[k]}` : ''}" aria-label="${esc(k ? i18n('Pièce {k}', {k}) : i18n('Case libre'))}" tabindex="-1">${k ? `<b>${k}</b>` : ''}</button>`);
                }
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: `${b.placed.length}/12`}])}
                  <div class="goose-game-layout jdf"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpento-board ${sh.paused ? 'jp-hide' : ''}" style="--w:${b.w};--h:${b.h}" role="grid" aria-label="${esc(i18n('Le rectangle'))}">${cells.join('')}</div>
                    <div class="jpento-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jpe-rot ${g.sel && !over() ? '' : 'disabled'} title="${esc(i18n('Tourner (touche R)'))}">⟳ ${esc(i18n('Tourner'))}</button><button type="button" class="button small secondary" data-jpe-flip ${g.sel && !over() ? '' : 'disabled'} title="${esc(i18n('Retourner (touche F)'))}">⇋ ${esc(i18n('Retourner'))}</button></div>
                    <div class="jpento-tray ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Les pièces à poser'))}">${left.map(k => `<button type="button" class="jpento-p ${g.sel === k ? 'is-sel' : ''}" data-jpe-p="${k}" aria-pressed="${g.sel === k}" aria-label="${esc(i18n('Pièce {k}', {k}))}">${mini(k, oOf(k))}<b>${k}</b></button>`).join('') || `<p class="muted jf-small">${esc(i18n('Toutes les pièces sont posées.'))}</p>`}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${Pl.records.html('pentos', c.size, i18n('Rectangle {size}', {size: SIZE_LAB[c.size]}))}
                      <p class="muted jf-small">${esc(i18n('R tourne, F retourne la pièce choisie. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jpento-board');
                host.querySelectorAll('[data-jpe-p]').forEach(x => x.addEventListener('click', () => { g.sel = g.sel === x.dataset.jpeP ? '' : x.dataset.jpeP; msg = ''; api.save(); draw(); }, sig));
                host.querySelector('[data-jpe-rot]')?.addEventListener('click', () => turn('rot'), sig);
                host.querySelector('[data-jpe-flip]')?.addEventListener('click', () => turn('flip'), sig);
                board.addEventListener('click', e => { const x = e.target.closest('[data-r]'); if (x) clickCell(Number(x.dataset.r), Number(x.dataset.c)); }, sig);
                // l'aperçu : la pièce suit la souris (ou le clavier) ; redessiné seulement quand la case change
                const show = x => { if (!g.sel || !x) return; const r = Number(x.dataset.r), cc = Number(x.dataset.c); if (ghost && ghost.r === r && ghost.c === cc) return; ghost = {r, c: cc}; paintGhost(); };
                board.addEventListener('pointerover', e => show(e.target.closest('[data-r]')), sig);
                board.addEventListener('focusin', e => show(e.target.closest('[data-r]')), sig);
                board.addEventListener('pointerleave', () => { ghost = null; paintGhost(); }, sig);
                Pl.gridNav(board, api.signal);
            }
            function paintGhost() {
                const board = host.querySelector('.jpento-board'); if (!board) return;
                const gh = ghost && g.sel ? at(g.sel, ghost.r, ghost.c) : null, ok = gh && T().fits(g.b, gh), set = new Set(gh ? T().covered(gh).map(([r, cc]) => `${r},${cc}`) : []);
                board.querySelectorAll('[data-r]').forEach(x => { const on = set.has(`${x.dataset.r},${x.dataset.c}`); x.classList.toggle('is-ghost', on && !!ok); x.classList.toggle('is-bad', on && !ok); });
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
