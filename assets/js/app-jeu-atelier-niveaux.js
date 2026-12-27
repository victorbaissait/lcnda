/* LCNDA — 🛠 Atelier de niveaux du 📦 Pousse-cartons des archives (maquette docs/design/atelier-niveaux-cartons.html).
 *
 * Entrées : les boutons « 🛠 Atelier de niveaux » et « 📂 Mes niveaux » des réglages du jeu (app-jeu-defis.js) →
 *   window.LCNDA_ATELIER_NIVEAUX.open(ws, ctx, 'atelier' | 'mes') ; « ← Pousse-cartons » rend l'écran des réglages (renderSetup).
 * 1 · Dessiner : règles Partie 1 / 2 / 3 (la palette n'a que les éléments de la partie), ✏️ crayon, 🧽 gomme, ▭ rectangle de murs,
 *   🪣 remplir, ✋ faire défiler (au doigt), ↶ ↷, ⟳ tourner, ⇋ miroir, ⤡ taille de 5 × 5 à 25 × 25, 🎲 salle au hasard, − + zoom.
 *   Souris (glisser), doigt, clavier (flèches, Entrée ou Espace pose, Suppr gomme, ⌘Z / ⌘⇧Z). La grille défile dans son cadre.
 *   ✅ Vérifications en direct (le moteur app-jeu-atelier-niveaux-moteur.js : pas d'IA, des règles simples) ; une ligne ✗ empêche de jouer.
 * 2 · Prouver : ▶ Le jouer moi-même avec l'écran de la partie (opts.custom de app-jeu-defis.js, app-jeu-cartons2.js, app-jeu-cartons3.js) ;
 *   gagné → « ✓ Vérifié par toi, en N poussées » (la solution jouée est gardée et rejouée) ; toute modification l'efface.
 *   🔍 Chercher une solution : le résolveur du 💡, dans un Worker (app-jeu-atelier-niveaux-calcul.js), ⏹ Arrêter ; « impossible » seulement
 *   si tout a été exploré. ⭐ difficulté estimée (poussées + changements de carton, comme les paliers du jeu).
 * 3 · Mes niveaux : « genealogie-cartons-mes-niveaux » ({v: 1, me, list}) : le contenu de l'utilisateur suit la base comme ses réglages
 *   (donc ses sauvegardes) mais n'est pas un « défaut du site ». Records : ceux du jeu (Pl.records, clé « u:{uid} ») + les records de la
 *   famille par personne dans le niveau (recs, voyagent avec le fichier). Partage (niveaux vérifiés seulement) : 🔤 code, ▦ QR,
 *   ⤓ fichier « niveaux », 🖨 imprimer / 📐 mise en page ; 👪 le partage famille ne sait porter que des fiches (dit à l'écran).
 *   ⤒ Ajouter des niveaux reçus : coller un code, 📷 lire un QR (app-outils-b-qr.js, onText), déposer un fichier. Tout est vérifié
 *   strictement (decode) ; la vérification d'un niveau reçu devient « vérifiée par son auteur ».
 * 4 · 📅 Cartons aux années des ancêtres (partie 3) : années de naissance d'ancêtres décédés seulement (jamais de vivants ni de fiches
 *   confidentielles) ; 🎲 point de départ au hasard. Mode lecture (kiosque, invité) : on joue, rien ne s'écrit.
 */
(() => {
    'use strict';
    const M = () => window.LCNDA_ATELIER_NIV, J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, EXT = () => window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] !== undefined ? v[k] : m)));
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
    const toast = (m, k = '') => (A().toast ? A().toast(m, k) : null);
    const plural = (n, w, p) => (A().plural ? A().plural(n, w, p) : `${n} ${n > 1 ? (p || w + 's') : w}`);
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const pc = (yes, no) => `<p class="atn-pc">✓ ${esc(T(yes))} · ✗ ${esc(T(no))}</p>`;
    const PART_NAME = {1: 'Partie 1 · classique', 2: 'Partie 2 · salles spéciales', 3: 'Partie 3 · réserves en mouvement'};
    const STARS = n => '⭐'.repeat(Math.max(1, Math.min(5, n || 1)));

    /* ═════ 📂 Mes niveaux (le stockage) ═════ */
    const KEY = 'genealogie-cartons-mes-niveaux', MAX_LEVELS = 200;
    const okStored = x => x && typeof x === 'object' && typeof x.uid === 'string' && /^[a-z0-9]{6,16}$/.test(x.uid) && [1, 2, 3].includes(x.part)
        && Number.isInteger(x.w) && Number.isInteger(x.h) && x.w >= 5 && x.h >= 5 && x.w <= 25 && x.h <= 25 && typeof x.d === 'string' && typeof x.o === 'string' && x.d.length === x.w * x.h && x.o.length === x.w * x.h;
    // une entrée gardée, remise en ordre (mémoire abîmée ou trafiquée : un nom qui n'est pas du texte faisait planter « Mes niveaux »)
    const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>\u202A-\u202E\u2066-\u2069]/g, '').slice(0, n) : '');
    const fixStored = x => ({...x, name: str(x.name, 60) || T('Sans nom'),
        recs: (Array.isArray(x.recs) ? x.recs : []).filter(r => r && typeof r.who === 'string' && Number.isInteger(r.v) && r.v > 0 && r.v < 1e6).slice(0, 20).map(r => ({who: str(r.who, 30) || '?', v: r.v})),
        ver: x.ver && typeof x.ver === 'object' && Number.isInteger(x.ver.n) && x.ver.n > 0 && typeof x.ver.sig === 'string' && typeof x.ver.sol === 'string' && x.ver.sol.length <= 200000 && /^[0-9udlrUDLRx]*$/.test(x.ver.sol)
            ? {by: x.ver.by === 'moi' ? 'moi' : 'auteur', n: x.ver.n, sol: x.ver.sol, sig: x.ver.sig, ...(Number.isInteger(x.ver.moves) ? {moves: x.ver.moves} : {})} : null,
        dif: x.dif && typeof x.dif === 'object' && Number.isFinite(x.dif.stars) ? x.dif : null,
        anc: Array.isArray(x.anc) ? x.anc.filter(a => a && typeof a.L === 'string' && typeof a.name === 'string' && Number.isInteger(a.y)).slice(0, 5).map(a => ({L: str(a.L, 2), y: a.y, name: str(a.name, 80)})) : undefined});
    function load() {
        try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && v.v === 1 && Array.isArray(v.list)) return {v: 1, me: str(v.me, 30), list: v.list.filter(okStored).slice(0, MAX_LEVELS).map(fixStored)}; } catch (_) {}
        return {v: 1, me: '', list: []};
    }
    let st = load();
    function persist() {
        if (ro()) return false;
        try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (_) { toast(T('Mes niveaux n’ont pas pu être enregistrés : la mémoire du navigateur est pleine.'), 'error'); return false; }
    }
    const newUid = () => { let u = ''; do { u = Math.random().toString(36).slice(2, 10).padEnd(8, '0'); } while (st.list.some(l => l.uid === u)); return u; };
    const byUid = uid => st.list.find(l => l.uid === uid) || null;
    const toG = lv => ({part: lv.part, w: lv.w, h: lv.h, d: [...lv.d], o: [...lv.o], x: M().cleanX(lv.part, lv.x)});
    const me = () => st.me || T('Moi');
    const verified = lv => !!(lv && lv.ver && lv.ver.n > 0 && lv.ver.sig === M().sig(toG(lv)));
    const famBest = lv => (Array.isArray(lv.recs) && lv.recs.length ? lv.recs.reduce((b, r) => (!b || r.v < b.v ? r : b), null) : null);
    function addRec(lv, who, v) {
        lv.recs = Array.isArray(lv.recs) ? lv.recs : [];
        const r = lv.recs.find(x => x.who === who);
        if (r) { if (v < r.v) r.v = v; } else lv.recs.push({who, v});
        lv.recs = lv.recs.sort((a, b) => a.v - b.v).slice(0, 20);
    }

    /* ═════ l'écran ═════ */
    let ws = null, ctx = null, ac = null, view = 'atelier', ed = null, playStop = null, solver = null, solveSeq = 0, share = '', importOpen = false, checksT = 0;
    function open(ws_, ctx_, what = 'atelier') {
        if (!M()) return false;
        try { J()?.stop?.(); } catch (_) {}
        ws = ws_; ctx = ctx_ || {}; st = load(); share = ''; importOpen = false;
        view = what === 'mes' || ro() ? 'mes' : 'atelier';
        if (view === 'atelier' && !ed) newEd(1);
        render();
        return true;
    }
    const here = () => !!ws?.querySelector?.('.atn'); // l'atelier est encore à l'écran : un « ↶ Annuler » cliqué plus tard ne se dessine pas sur la page qu'on lit
    function leave() { stopPlay(); solver?.stop?.(true); ac?.abort(); ac = null; }
    function backToGame() { leave(); ed = null; J()?.renderSetup?.(ws, ctx, 'cartons'); }
    function stopPlay() { if (playStop) { const f = playStop; playStop = null; f(); } }

    function newEd(part = 1, lv = null) {
        const g = lv ? toG(lv) : M().blank(part, 9, 7);
        ed = {g, uid: lv ? lv.uid : '', name: lv ? lv.name : T('Mon niveau {n}', {n: st.list.length + 1}), tool: 'pen', el: 'mur', v: {}, undo: [], redo: [], cur: Math.floor(g.h / 2) * g.w + Math.floor(g.w / 2), rectA: -1, zoom: 0, sol: null, steps: null, anc: lv?.anc || null};
    }
    const snap = g => JSON.stringify({part: g.part, w: g.w, h: g.h, d: g.d.join(''), o: g.o.join(''), x: g.x});
    const unsnap = s => { const j = JSON.parse(s); return {part: j.part, w: j.w, h: j.h, d: [...j.d], o: [...j.o], x: j.x}; };
    /** garder le niveau de l'atelier dans « Mes niveaux » (dès la première modification) ; une modification efface la vérification */
    function saveEd() {
        if (ro() || !ed) return;
        let lv = ed.uid ? byUid(ed.uid) : null;
        if (!lv) {
            if (st.list.length >= MAX_LEVELS) { toast(T('{n} niveaux au plus : supprimes-en un pour en garder un autre.', {n: MAX_LEVELS}), 'error'); return; }
            lv = {uid: newUid(), made: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), recs: [], ver: null}; ed.uid = lv.uid; st.list.unshift(lv);
        }
        const g = ed.g;
        Object.assign(lv, {name: M().cleanName(ed.name) || T('Sans nom'), part: g.part, w: g.w, h: g.h, d: g.d.join(''), o: g.o.join(''), x: M().cleanX(g.part, g.x), upd: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)});
        if (ed.anc) lv.anc = ed.anc; else delete lv.anc;
        if (lv.ver && lv.ver.sig !== M().sig(g)) { lv.ver = null; lv.dif = null; }
        persist();
    }
    function change(fn) {
        if (ro() || !ed || ed.steps) return;
        const before = snap(ed.g), r = fn(ed.g);
        if (r && r.d && r !== ed.g) ed.g = r;
        if (snap(ed.g) === before) return;
        ed.undo = [...ed.undo, before].slice(-200); ed.redo = [];
        after();
    }
    function after() { ed.sol = null; solver?.stop?.(true); ed.cur = Math.min(ed.cur, ed.g.w * ed.g.h - 1); saveEd(); drawBoard(); drawChecks(); drawProof(); drawSettings(); }
    function undo() { if (!ed?.undo.length || ed.steps) return; ed.redo.push(snap(ed.g)); ed.g = unsnap(ed.undo.pop()); after(); }
    function redo() { if (!ed?.redo.length || ed.steps) return; ed.undo.push(snap(ed.g)); ed.g = unsnap(ed.redo.pop()); after(); }

    /* ── la palette ── */
    const TOOLS = [['pen', '✏️', 'Crayon'], ['erase', '🧽', 'Gomme'], ['rect', '▭', 'Rectangle de murs'], ['fill', '🪣', 'Remplir'], ['pan', '✋', 'Faire défiler']];
    const pal = () => M().PALETTE[ed.g.part];
    const elOf = k => pal().find(e => e.k === k) || pal()[0];
    const valOf = el => (el.vars && ed.v[el.k] ? ed.v[el.k] : el.ch);
    /** une case : le décor puis l'objet (emoji + motifs CSS, comme les écrans du jeu) */
    function cellParts(g, i) {
        const d = g.d[i], o = g.o[i], p = g.part, cls = [], out = []; let tag = '';
        if (d === '#') cls.push('is-wall');
        else if (d === '.') cls.push('is-goal');
        else if (p === 2 && 'abcde'.includes(d)) { cls.push('is-goal'); tag = d.toUpperCase(); }
        else if (d === 'O') { cls.push('is-hole'); out.push('🕳'); }
        else if (d === '~') cls.push('is-ice');
        else if (p === 2 && '<>^v'.includes(d)) { cls.push('is-arrow'); out.push(`<b class="atn-arr">${{'<': '←', '>': '→', '^': '↑', v: '↓'}[d]}</b>`); }
        else if (p === 2 && '123'.includes(d)) { cls.push('is-door', `atn-k${d}`); out.push('🚪'); tag = d; }
        else if (d === '_') { cls.push('is-plate'); out.push('⚖️'); }
        else if (d === '=') { cls.push('is-grate'); out.push('▦'); }
        else if (d === 'T') { cls.push('is-lift'); out.push('🛗'); }
        else if (p === 3 && 'HBGD'.includes(d)) { cls.push('is-belt'); out.push(`<b class="atn-arr">${{H: '↑', B: '↓', G: '←', D: '→'}[d]}</b>`); }
        else if (p === 3 && d === '+') { cls.push('is-pivot'); out.push('🌀'); }
        else if (p === 3 && d === 'W') { cls.push('is-water'); out.push('💧'); }
        const E = {'@': '🧑', '&': '🧑', $: '📦', R: '🪞', F: '🥚', p: '📁', V: '🔦', '%': '➖', '[': '🗄', ']': '🗄', '{': '🗄', '}': '🗄'};
        let oh = '';
        if (o !== ' ') {
            if (p === 2 && 'ABCDE'.includes(o)) { oh = '📦'; tag = o; }
            else if (p === 2 && o === 'H') oh = '🪨';
            else if (p === 2 && '123'.includes(o)) { oh = '🔑'; tag = o; cls.push(`atn-k${o}`); }
            else if (p === 3 && 'JKLMN'.includes(o)) { oh = '📅'; tag = o; }
            else oh = E[o] || '';
            if (o === '&') tag = '2';
            if (o !== ' ') cls.push('has-o');
        }
        if (oh) out.push(`<span class="atn-o">${oh}</span>`);
        if (tag) out.push(`<i class="atn-tag">${esc(tag)}</i>`);
        return {cls, html: out.join('')};
    }
    function nameAt(g, i) {
        const P2 = M().PALETTE[g.part], d = g.d[i], o = g.o[i];
        const dn = d === ' ' ? 'Sol' : (P2.find(e => e.layer === 'd' && (e.ch === d || (e.vars || []).some(v => v[0] === d)))?.name || 'Sol');
        const on = o === ' ' ? '' : (P2.find(e => e.layer === 'o' && (e.ch === o || (e.vars || []).some(v => v[0] === o) || (e.k === 'grand' && ']}'.includes(o))))?.name || '');
        return [T(dn), on ? T(on) : ''].filter(Boolean).join(' · ');
    }

    /* ── le rendu ── */
    function shellHtml(body) {
        const nav = `<div class="atn-nav" role="group" aria-label="${esc(T('Atelier de niveaux'))}"><button type="button" class="button small secondary" data-atn-go="back">← ${esc(T('Pousse-cartons'))}</button>${ro() ? '' : `<button type="button" class="button small ${view === 'atelier' ? '' : 'secondary'}" data-atn-go="atelier" aria-pressed="${view === 'atelier'}">🛠 ${esc(T('Atelier de niveaux'))}</button>`}<button type="button" class="button small ${view === 'mes' ? '' : 'secondary'}" data-atn-go="mes" aria-pressed="${view === 'mes'}">📂 ${esc(T('Mes niveaux'))}</button></div>`;
        return `<section class="goose-page jf-page atn"><header class="goose-head"><span class="eyebrow">${esc(T('TABLE DE JEU · ATELIER DE NIVEAUX'))}</span><h2>🛠 ${esc(T('Atelier de niveaux'))}</h2><p data-atn-sub>${esc(T('Dessine tes propres salles de 📦 Pousse-cartons des archives, prouve qu’elles se finissent, garde-les et partage-les. Rien ne passe par Internet.'))}</p>${nav}</header>
            ${ro() ? `<p class="atn-ro" role="status">🔒 ${esc(T('Mode lecture : on peut jouer les niveaux, rien ne s’enregistre ici.'))}</p>` : ''}${body}</section>`;
    }
    function render() {
        if (!ws) return;
        ac?.abort(); ac = new AbortController(); stopPlay();
        if (view === 'atelier' && !ro()) { if (!ed) newEd(1); ws.innerHTML = shellHtml(editorHtml()); bindEditor(); }
        else if (view === 'play') return;
        else { view = 'mes'; ws.innerHTML = shellHtml(mesHtml()); bindMes(); }
        ws.querySelectorAll('[data-atn-go]').forEach(b => b.addEventListener('click', () => {
            const go = b.dataset.atnGo;
            if (go === 'back') return backToGame();
            if (go === 'atelier' && !ed) newEd(1);
            view = go; share = ''; render();
        }, {signal: ac.signal}));
    }

    /* ═════ 1 · Dessiner ═════ */
    function editorHtml() {
        const g = ed.g;
        return `<div class="atn-ed">
            <div class="atn-top"><label class="atn-name"><span>${esc(T('Nom du niveau'))}</span><input type="text" maxlength="60" value="${esc(ed.name)}" data-atn-name></label>
              <div class="jf-row"><span class="jf-lab">${esc(T('Règles du niveau :'))}</span><div class="segmented jf-seg" role="radiogroup" aria-label="${esc(T('Règles du niveau :'))}">${[1, 2, 3].map(p => `<button type="button" class="${p === g.part ? 'is-active' : ''}" aria-pressed="${p === g.part}" data-atn-part="${p}">${esc(T(PART_NAME[p]))}</button>`).join('')}</div></div></div>
            <div class="atn-cols"><div class="atn-main">
              <h3 class="atn-h">1 · ${esc(T('Dessiner son niveau'))}</h3>
              <div class="atn-pal" data-atn-pal></div>
              <div class="atn-bar" role="toolbar" aria-label="${esc(T('Outils de la grille'))}">
                <button type="button" class="button small secondary" data-atn-do="undo" title="${esc(T('Annuler (⌘Z)'))}" aria-label="${esc(T('Annuler (⌘Z)'))}">↶</button><button type="button" class="button small secondary" data-atn-do="redo" title="${esc(T('Rétablir (⌘⇧Z)'))}" aria-label="${esc(T('Rétablir (⌘⇧Z)'))}">↷</button>
                <button type="button" class="button small secondary" data-atn-do="rot">⟳ ${esc(T('Tourner'))}</button><button type="button" class="button small secondary" data-atn-do="mir">⇋ ${esc(T('Miroir'))}</button>
                <span class="atn-size"><span>⤡ ${esc(T('Taille'))}</span><input type="number" min="${M().MIN}" max="${M().MAX}" value="${g.w}" data-atn-w aria-label="${esc(T('Largeur'))}"> × <input type="number" min="${M().MIN}" max="${M().MAX}" value="${g.h}" data-atn-h aria-label="${esc(T('Hauteur'))}"><button type="button" class="button small secondary" data-atn-do="size">${esc(T('Appliquer'))}</button></span>
                <button type="button" class="button small secondary" data-atn-do="zout" aria-label="${esc(T('Plus petit'))}" title="${esc(T('Plus petit'))}">−</button><button type="button" class="button small secondary" data-atn-do="zin" aria-label="${esc(T('Plus grand'))}" title="${esc(T('Plus grand'))}">＋</button>
                <button type="button" class="button small secondary" data-atn-do="rand" title="${esc(T('Une salle vide pour commencer : murs tirés au hasard, on ajoute ses cartons'))}">🎲 ${esc(T('Point de départ au hasard'))}</button>
              </div>
              <p class="atn-hint muted jf-small">${esc(T('De {a} × {a} à {b} × {b} cases. Souris ou doigt : glisse pour dessiner (✋ pour faire défiler). Clavier : flèches, Entrée pose, Suppr efface, ⌘Z annule.', {a: M().MIN, b: M().MAX}))}</p>
              <div class="atn-steps" data-atn-steps hidden></div>
              <div class="atn-scroll" data-atn-scroll><div class="atn-board" data-atn-board role="grid" tabindex="0" aria-label="${esc(T('La grille du niveau'))}"></div></div>
              <div data-atn-settings></div>
            </div><aside class="atn-side">
              <div class="atn-card"><h3 class="atn-h">✅ ${esc(T('Vérifications (en direct)'))}</h3><ul class="atn-checks" data-atn-checks aria-live="polite"></ul></div>
              <div class="atn-card"><h3 class="atn-h">2 · ${esc(T('Prouver qu’il marche'))}</h3><div data-atn-proof></div></div>
              <div class="atn-card"><p class="jf-small muted">${esc(T('Le niveau se garde tout seul dans « 📂 Mes niveaux » dès que tu le modifies.'))}</p><div class="jdf-acts"><button type="button" class="button small secondary" data-atn-do="new">＋ ${esc(T('Nouveau niveau'))}</button><button type="button" class="button small secondary" data-atn-go2="mes">📂 ${esc(T('Mes niveaux'))}</button></div></div>
            </aside></div></div>`;
    }
    function drawPalette() {
        const box = ws?.querySelector('[data-atn-pal]'); if (!box) return;
        const groups = [];
        pal().forEach(e => { let g = groups.find(x => x.name === e.group); if (!g) groups.push(g = {name: e.group, list: []}); g.list.push(e); });
        const cur = elOf(ed.el);
        box.innerHTML = `<div class="atn-grp"><span class="atn-gl">${esc(T('Outils'))}</span>${TOOLS.map(([k, ic, n]) => `<button type="button" class="atn-tool ${ed.tool === k ? 'is-on' : ''}" aria-pressed="${ed.tool === k}" data-atn-tool="${k}">${ic} ${esc(T(n))}</button>`).join('')}</div>
            ${groups.map(gr => `<div class="atn-grp"><span class="atn-gl">${esc(T(gr.name))}</span>${gr.list.map(e => `<button type="button" class="atn-tool ${ed.el === e.k && ed.tool !== 'erase' && ed.tool !== 'pan' ? 'is-on' : ''}" aria-pressed="${ed.el === e.k}" data-atn-el="${e.k}">${e.icon} ${esc(T(e.name))}</button>`).join('')}</div>`).join('')}
            ${cur.vars ? `<div class="atn-grp atn-vars"><span class="atn-gl">${esc(T(cur.name))}</span>${cur.vars.map(([v, l]) => `<button type="button" class="atn-tool ${valOf(cur) === v ? 'is-on' : ''}" aria-pressed="${valOf(cur) === v}" data-atn-var="${esc(v)}">${esc(T(l))}</button>`).join('')}</div>` : ''}`;
    }
    const fitCell = g => { const w = Math.min(560, (ws?.querySelector('[data-atn-scroll]')?.clientWidth || 360) - 8); return Math.max(22, Math.min(44, Math.floor(w / g.w))); };
    function drawBoard() {
        const board = ws?.querySelector('[data-atn-board]'); if (!board) return;
        const g = ed.steps ? ed.steps.frames[ed.steps.k] : ed.g, cell = ed.zoom || fitCell(g);
        const bad = new Set(), route = new Set();
        if (!ed.steps) (ed.checks || []).forEach(c => { if (c.ok !== true) (c.cells || []).forEach(i => bad.add(i)); });
        if (g.part === 3 && g.o.includes('V') && !ed.steps) { const r = M().routeOf(g, g.o.indexOf('V')); (r.cells || []).forEach(i => route.add(i)); }
        board.style.setProperty('--w', g.w); board.style.setProperty('--cell', `${cell}px`);
        board.classList.toggle('is-pan', ed.tool === 'pan'); board.classList.toggle('is-steps', !!ed.steps);
        const rectSet = new Set();
        if (ed.rectA >= 0 && ed.rectB >= 0) { const a = ed.rectA, b = ed.rectB, r0 = Math.min(Math.floor(a / g.w), Math.floor(b / g.w)), r1 = Math.max(Math.floor(a / g.w), Math.floor(b / g.w)), c0 = Math.min(a % g.w, b % g.w), c1 = Math.max(a % g.w, b % g.w); for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (r === r0 || r === r1 || c === c0 || c === c1) rectSet.add(r * g.w + c); }
        let h = '';
        for (let i = 0; i < g.w * g.h; i++) {
            const {cls, html} = cellParts(g, i);
            if (bad.has(i)) cls.push('is-bad'); if (route.has(i)) cls.push('is-route'); if (rectSet.has(i)) cls.push('is-rect'); if (i === ed.cur && !ed.steps) cls.push('is-cur');
            h += `<div class="atn-c ${cls.join(' ')}" role="gridcell" data-i="${i}" aria-label="${esc(`${Math.floor(i / g.w) + 1}-${i % g.w + 1} : ${nameAt(g, i)}`)}">${html}</div>`;
        }
        board.innerHTML = h;
        board.setAttribute('aria-activedescendant', '');
        const sz = ws.querySelector('[data-atn-w]'), sh = ws.querySelector('[data-atn-h]');
        if (sz && document.activeElement !== sz) sz.value = ed.g.w; if (sh && document.activeElement !== sh) sh.value = ed.g.h;
        ws.querySelector('[data-atn-do="undo"]')?.toggleAttribute('disabled', !ed.undo.length || !!ed.steps);
        ws.querySelector('[data-atn-do="redo"]')?.toggleAttribute('disabled', !ed.redo.length || !!ed.steps);
        drawSteps();
    }
    function drawChecks(now = false) {
        clearTimeout(checksT);
        const run = () => {
            if (!ed || !ws) return;
            try { ed.checks = M().checks(ed.g); } catch (e) { ed.checks = [{k: 'moteur', ok: false, t: 'Le jeu ne peut pas lire ce niveau : {err}', v: {err: String(e.message || e)}, cells: []}]; }
            const box = ws.querySelector('[data-atn-checks]'); if (!box) return;
            const lv = ed.uid ? byUid(ed.uid) : null, ver = lv && verified(lv) ? lv.ver : null;
            box.innerHTML = ed.checks.map(c => `<li class="${c.ok === true ? 'is-ok' : c.ok === 'warn' ? 'is-warn' : 'is-bad'}"><span aria-hidden="true">${c.ok === true ? '✓' : c.ok === 'warn' ? '⚠' : '✗'}</span> ${esc(T(c.t, c.v))}</li>`).join('')
                + `<li class="${ver ? 'is-ok' : 'is-wait'}"><span aria-hidden="true">${ver ? '✓' : '…'}</span> ${esc(ver ? (ver.by === 'moi' ? T('Vérifié par toi, en {n} poussées', {n: ver.n}) : T('Vérifié par son auteur, en {n} poussées', {n: ver.n})) : T('Pas encore fini par toi'))}</li>`;
            drawBoardMarks(); drawProof();
        };
        if (now) run(); else checksT = setTimeout(run, 60);
    }
    function drawBoardMarks() { // les cases entourées, sans redessiner toute la grille
        const board = ws?.querySelector('[data-atn-board]'); if (!board || ed.steps) return;
        const bad = new Set(); (ed.checks || []).forEach(c => { if (c.ok !== true) (c.cells || []).forEach(i => bad.add(i)); });
        board.querySelectorAll('.atn-c').forEach(el => el.classList.toggle('is-bad', bad.has(Number(el.dataset.i))));
    }
    function drawSettings() {
        const box = ws?.querySelector('[data-atn-settings]'); if (!box) return;
        const g = ed.g, x = g.x;
        if (g.part === 1) { box.innerHTML = ''; return; }
        const num = (k, label, min, max, v) => `<label class="atn-num"><span>${esc(T(label))}</span><input type="number" min="${min}" max="${max}" value="${Number(v) || 0}" data-atn-x="${k}"></label>`;
        if (g.part === 2) {
            box.innerHTML = `<fieldset class="jf-fs atn-fs"><legend>${esc(T('Réglages de la salle'))}</legend>
                ${num('pushes', 'Poussées comptées (0 = sans limite)', 0, 999, x.pushes)}${num('pulls', 'Tirages du chariot (0 = sans chariot)', 0, 50, x.pulls)}${num('dark', 'Dans le noir : rayon de lumière (0 = salle éclairée)', 0, 9, x.dark)}</fieldset>`;
            return;
        }
        const used = M().DATED.split('').filter(L => g.o.includes(L));
        box.innerHTML = `<fieldset class="jf-fs atn-fs"><legend>${esc(T('Réglages de la salle'))}</legend>
            ${used.length ? `<div class="atn-years"><span class="jf-lab">📅 ${esc(T('Les années des cartons datés (du plus ancien au plus récent)'))}</span>${used.map(L => `<label class="atn-num"><span>${L}</span><input type="number" min="1000" max="2100" value="${x.ans[M().DATED.indexOf(L)] || ''}" data-atn-year="${L}"></label>`).join('')}
              <div class="jdf-acts"><button type="button" class="button small secondary" data-atn-do="anc">📅 ${esc(T('Cartons aux années des ancêtres'))}</button></div>
              ${pc('les cartons datés prennent les années de naissance d’ancêtres décédés', 'jamais de vivants ni de fiches confidentielles : il faut assez d’ancêtres avec une année de naissance')}
              ${ed.anc?.length ? `<ul class="atn-anc">${ed.anc.map(a => `<li><b>${esc(a.L)}</b> ${esc(a.y)} · ${esc(a.name)}</li>`).join('')}</ul>` : ''}</div>` : `<p class="muted jf-small">📅 ${esc(T('Pose des cartons datés (📅) pour leur donner des années, ou celles de tes ancêtres.'))}</p>`}
            ${num('eau', 'Fuite d’eau : la zone 💧 s’inonde au bout de combien de pas (0 = jamais)', 0, 999, x.eau)}
            ${g.o.includes('V') ? `<div class="atn-ronde"><span class="jf-lab">🔦 ${esc(T('La ronde du gardien (elle revient à son départ)'))}</span><code data-atn-ronde>${esc([...(x.ronde || '')].map(c => ({u: '↑', d: '↓', l: '←', r: '→'})[c]).join('') || '—')}</code>
              <div class="jdf-acts">${[['u', '↑'], ['l', '←'], ['d', '↓'], ['r', '→']].map(([d, a]) => `<button type="button" class="button small secondary" data-atn-rd="${d}" aria-label="${esc(T({u: 'Vers le haut', d: 'Vers le bas', l: 'Vers la gauche', r: 'Vers la droite'}[d]))}">${a}</button>`).join('')}<button type="button" class="button small secondary" data-atn-rd="back" aria-label="${esc(T('Retirer le dernier pas'))}">⌫</button><button type="button" class="button small secondary" data-atn-rd="clear">${esc(T('Effacer la ronde'))}</button></div></div>` : ''}
            </fieldset>`;
    }
    function drawProof() {
        const box = ws?.querySelector('[data-atn-proof]'); if (!box || !ed) return;
        const bad = M().blocking(ed.checks || []), lv = ed.uid ? byUid(ed.uid) : null, ver = lv && verified(lv) ? lv.ver : null, s = ed.sol;
        const solLine = !s ? '' : s.state === 'run' ? `<p class="atn-sol" role="status">⏳ ${esc(T('Le résolveur cherche…'))}</p>`
            : s.state === 'ok' ? `<p class="atn-sol is-ok" role="status">✓ ${esc(T('Solution trouvée en {n} poussées', {n: s.pushes}))} <button type="button" class="button small secondary" data-atn-do="steps">▶ ${esc(T('Voir pas à pas'))}</button></p>${ver && s.pushes < ver.n ? `<p class="atn-sol is-warn">⚠ ${esc(T('Il existe une solution plus courte que la tienne ({a} poussées au lieu de {b}).', {a: s.pushes, b: ver.n}))}</p>` : ''}`
            : s.state === 'none' ? `<p class="atn-sol is-bad" role="status">✗ ${esc(T('Impossible (prouvé) : le résolveur a essayé toutes les positions'))}</p>`
            : s.state === 'unknown' ? `<p class="atn-sol is-warn" role="status">? ${esc(T('Pas trouvé à temps : ça ne veut pas dire impossible'))}</p>`
            : s.state === 'stopped' ? `<p class="atn-sol" role="status">⏹ ${esc(T('Recherche arrêtée.'))}</p>`
            : `<p class="atn-sol is-bad" role="status">✗ ${esc(T('Le résolveur n’a pas pu tourner : {err}', {err: s.err || ''}))}</p>`;
        const dif = ver ? lv.dif : s?.state === 'ok' ? M().stars(ed.g.part, s.d, s.n) : null;
        box.innerHTML = `<div class="atn-opt"><button type="button" class="button small" data-atn-do="play" ${bad.length ? 'disabled' : ''}>▶ ${esc(T('Le jouer moi-même'))}</button> <small class="atn-must">${esc(T('obligatoire pour partager'))}</small>
                ${bad.length ? `<p class="jf-small atn-why">${esc(T('Corrige d’abord les lignes ✗.'))}</p>` : ''}
                ${ver ? `<p class="atn-ver" role="status">✓ ${esc(ver.by === 'moi' ? T('Vérifié par toi, en {n} poussées', {n: ver.n}) : T('Vérifié par son auteur, en {n} poussées', {n: ver.n}))}</p>` : `<p class="jf-small muted">${esc(T('On joue son niveau comme un vrai. Si on le modifie ensuite, il faut le refaire.'))}</p>`}
                ${pc('preuve sûre, et c’est le plaisir du créateur', 'il faut savoir le résoudre soi-même')}</div>
            <div class="atn-opt">${solver ? `<button type="button" class="button small secondary" data-atn-do="stop">⏹ ${esc(T('Arrêter'))}</button>` : `<button type="button" class="button small secondary" data-atn-do="solve" ${bad.length ? 'disabled' : ''}>🔍 ${esc(T('Chercher une solution'))}</button>`} <small class="muted">${esc(T('(le résolveur du jeu)'))}</small>${solLine}
                ${pc('dit si on a laissé une solution plus courte que prévu', 'sur les grands niveaux il peut abandonner')}</div>
            <div class="atn-opt"><p><b>⭐ ${esc(T('Difficulté estimée'))}</b> ${dif ? `<span class="atn-stars" aria-label="${esc(T('{n} étoiles sur 5', {n: dif.stars}))}">${STARS(dif.stars)}</span>${dif.tier ? ` <small>(${esc(T(dif.tier, {ctx: 'palier'}))})</small>` : ''}` : `<small class="muted">${esc(T('après la preuve ou la recherche'))}</small>`}</p>
                ${pc('aide à ranger et à défier', 'une estimation, pas une vérité')}</div>`;
    }
    function drawSteps() {
        const box = ws?.querySelector('[data-atn-steps]'); if (!box) return;
        if (!ed.steps) { box.hidden = true; box.innerHTML = ''; return; }
        const {frames, k} = ed.steps, n = frames.length - 1;
        box.hidden = false;
        box.innerHTML = `<span>▶ ${esc(T('La solution pas à pas : {k} sur {n}', {k, n}))}</span><button type="button" class="button small secondary" data-atn-st="0" aria-label="${esc(T('Au début'))}">⏮</button><button type="button" class="button small secondary" data-atn-st="-1" aria-label="${esc(T('Pas précédent'))}">◀</button><button type="button" class="button small secondary" data-atn-st="1" aria-label="${esc(T('Pas suivant'))}">▶</button><button type="button" class="button small secondary" data-atn-st="end" aria-label="${esc(T('À la fin'))}">⏭</button><button type="button" class="button small" data-atn-st="close">✕ ${esc(T('Revenir au dessin'))}</button>`;
    }

    /* ── poser avec la souris, le doigt ou le clavier ── */
    function apply(i, first) {
        const g = ed.g; if (i < 0 || i >= g.w * g.h) return false;
        const el = elOf(ed.el), v = valOf(el);
        if (ed.tool === 'erase') return M().erase(g, i);
        if (ed.tool === 'fill') { if (!first) return false; return el.layer === 'd' ? M().fill(g, i, v) > 0 : M().paint(g, i, el, v); }
        if (ed.tool === 'pen') { if (g.d[i] === v && el.layer === 'd') return false; if (el.layer === 'o' && g.o[i] === v) return false; return M().paint(g, i, el, v); }
        return false;
    }
    function bindEditor() {
        const sig = {signal: ac.signal}, board = ws.querySelector('[data-atn-board]');
        drawPalette(); drawBoard(); drawSettings(); drawChecks(true);
        requestAnimationFrame(() => { if (ed && !ed.zoom) drawBoard(); });
        ws.querySelector('[data-atn-name]').addEventListener('input', e => { ed.name = e.target.value; clearTimeout(ed.nameT); ed.nameT = setTimeout(saveEd, 300); }, sig);
        ws.querySelector('[data-atn-go2]')?.addEventListener('click', () => { view = 'mes'; render(); }, sig);
        ws.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !ws.contains(b)) return;
            if (b.dataset.atnPart) { const p = Number(b.dataset.atnPart); if (p === ed.g.part) return; change(g => { const n = M().copy(g); n.part = p; n.x = M().cleanX(p, {}); n.d = n.d.map(c => (M().DECOR[p].includes(c) ? c : ' ')); n.o = n.o.map(c => (M().OBJ[p].includes(c) ? c : ' ')); return n; }); if (!pal().some(x => x.k === ed.el)) ed.el = 'mur'; ws.querySelectorAll('[data-atn-part]').forEach(x => { const on = Number(x.dataset.atnPart) === ed.g.part; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', on); }); drawPalette(); return; }
            if (b.dataset.atnTool) { ed.tool = b.dataset.atnTool; ed.rectA = -1; ed.rectB = -1; drawPalette(); drawBoard(); return; }
            if (b.dataset.atnEl) { ed.el = b.dataset.atnEl; if (ed.tool === 'erase' || ed.tool === 'pan' || ed.tool === 'rect' || (ed.tool === 'fill' && elOf(ed.el).layer === 'o')) ed.tool = 'pen'; drawPalette(); drawBoard(); return; }
            if (b.dataset.atnVar) { ed.v[ed.el] = b.dataset.atnVar; drawPalette(); return; }
            if (b.dataset.atnRd) { const d = b.dataset.atnRd; change(g => { const r = String(g.x.ronde || ''); g.x = {...g.x, ronde: d === 'clear' ? '' : d === 'back' ? r.slice(0, -1) : (r + d).slice(0, 400)}; }); return; }
            if (b.dataset.atnSt) { const s = ed.steps; if (!s) return; const v = b.dataset.atnSt; if (v === 'close') ed.steps = null; else s.k = v === '0' ? 0 : v === 'end' ? s.frames.length - 1 : Math.max(0, Math.min(s.frames.length - 1, s.k + Number(v))); drawBoard(); if (v !== 'close') ws.querySelector(`[data-atn-st="${v}"]`)?.focus(); return; }
            const a = b.dataset.atnDo; if (!a) return;
            if (a === 'undo') undo(); else if (a === 'redo') redo();
            else if (a === 'rot') change(g => M().rotate(g)); else if (a === 'mir') change(g => M().mirror(g));
            else if (a === 'size') { const w = Number(ws.querySelector('[data-atn-w]').value), h = Number(ws.querySelector('[data-atn-h]').value); change(g => M().resize(g, w, h)); }
            else if (a === 'zin' || a === 'zout') { const c = ed.zoom || fitCell(ed.g); ed.zoom = Math.max(12, Math.min(60, c + (a === 'zin' ? 6 : -6))); drawBoard(); }
            else if (a === 'rand') change(g => M().randomRoom(g.part, g.w, g.h, (Date.now() ^ (Math.random() * 1e9)) >>> 0));
            else if (a === 'new') { solver?.stop?.(true); newEd(ed.g.part); render(); }
            else if (a === 'play') { const lv = ed.uid ? byUid(ed.uid) : null; if (!lv) { saveEd(); } const l2 = ed.uid ? byUid(ed.uid) : null; if (l2) play(l2, 'atelier'); }
            else if (a === 'solve') solve(); else if (a === 'stop') solver?.stop?.();
            else if (a === 'steps' && ed.sol?.path != null) { ed.steps = {frames: M().frames(ed.g, ed.sol.path), k: 0}; drawBoard(); ws.querySelector('[data-atn-steps]')?.scrollIntoView?.({block: 'nearest'}); }
            else if (a === 'anc') ancestorsYears();
        }, sig);
        ws.addEventListener('change', e => {
            const t = e.target;
            if (t.dataset.atnX) { const k = t.dataset.atnX, v = Number(t.value); change(g => { g.x = M().cleanX(g.part, {...g.x, [k]: v}); }); }
            if (t.dataset.atnYear) { const L = t.dataset.atnYear, v = Number(t.value); change(g => { const ans = [...g.x.ans]; ans[M().DATED.indexOf(L)] = v; g.x = M().cleanX(3, {...g.x, ans}); }); ed.anc = null; }
        }, sig);
        // le dessin : un trait = un seul ↶
        let stroke = null;
        const cellAt = e => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-i]'); return el && board.contains(el) ? Number(el.dataset.i) : -1; };
        board.addEventListener('pointerdown', e => {
            if (ed.tool === 'pan' || ed.steps || e.button > 0) return;
            const i = cellAt(e); if (i < 0) return;
            e.preventDefault(); board.focus({preventScroll: true}); try { board.setPointerCapture(e.pointerId); } catch (_) {}
            ed.cur = i;
            if (ed.tool === 'rect') { ed.rectA = i; ed.rectB = i; stroke = {rect: true}; drawBoard(); return; }
            stroke = {before: snap(ed.g), last: i}; apply(i, true); drawBoard();
        }, sig);
        board.addEventListener('pointermove', e => {
            if (!stroke) return; const i = cellAt(e); if (i < 0) return;
            if (stroke.rect) { if (i !== ed.rectB) { ed.rectB = i; drawBoard(); } return; }
            if (i === stroke.last || ed.tool === 'fill') return; stroke.last = i; if (apply(i, false)) drawBoard();
        }, sig);
        const end = () => {
            if (!stroke) return; const s = stroke; stroke = null;
            if (s.rect) { const a = ed.rectA, b = ed.rectB; ed.rectA = -1; ed.rectB = -1; if (a >= 0 && b >= 0) change(g => { M().rect(g, a, b); }); else drawBoard(); return; }
            if (snap(ed.g) !== s.before) { ed.undo = [...ed.undo, s.before].slice(-200); ed.redo = []; after(); }
        };
        board.addEventListener('pointerup', end, sig); board.addEventListener('pointercancel', end, sig); board.addEventListener('lostpointercapture', end, sig);
        board.addEventListener('keydown', e => {
            if (ed.steps) return;
            const g = ed.g, r = Math.floor(ed.cur / g.w), c = ed.cur % g.w;
            const mv = {ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]}[e.key];
            if (mv) { e.preventDefault(); const nr = Math.max(0, Math.min(g.h - 1, r + mv[0])), nc = Math.max(0, Math.min(g.w - 1, c + mv[1])); ed.cur = nr * g.w + nc; if (ed.rectA >= 0) ed.rectB = ed.cur; drawBoard(); board.querySelector('.is-cur')?.scrollIntoView?.({block: 'nearest', inline: 'nearest'}); return; }
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (ed.tool === 'rect') { if (ed.rectA < 0) { ed.rectA = ed.cur; ed.rectB = ed.cur; drawBoard(); } else { const a = ed.rectA, b = ed.cur; ed.rectA = -1; ed.rectB = -1; change(g2 => { M().rect(g2, a, b); }); } return; }
                const i = ed.cur; change(() => { apply(i, true); }); return;
            }
            if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); const i = ed.cur; change(g2 => { M().erase(g2, i); }); return; }
            if (e.key === 'Escape' && ed.rectA >= 0) { ed.rectA = -1; ed.rectB = -1; drawBoard(); }
        }, sig);
        // ⌘Z : l'atelier, avant le raccourci de l'app (« Annuler la dernière modification d'une fiche », app.js, écouté en capture sur document) ; data-own-undo : le ⌘Z du menu aussi
        ws.querySelector('.atn').dataset.ownUndo = 'screen'; // sur l'atelier, pas sur la page : la marque part avec lui
        window.addEventListener('keydown', e => {
            if (!here() || !ws.offsetParent || view !== 'atelier' || !(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector('dialog[open]')) return;
            if (!(ws.contains(e.target) || e.target === document.body) || e.target.closest('input, textarea, select, [contenteditable]')) return;
            const k = String(e.key).toLowerCase(); if (k !== 'z' && k !== 'y') return;
            e.preventDefault(); e.stopPropagation(); if (k === 'z' && !e.shiftKey) undo(); else redo();
        }, {...sig, capture: true});
    }

    /* ── 📅 les années des ancêtres (décédés seulement) ── */
    async function ancestorsYears() {
        const g = ed.g, used = M().DATED.split('').filter(L => g.o.includes(L)); if (!used.length) return;
        let d = null; try { d = await J().loadData(); } catch (_) { d = null; }
        if (!d || !Array.isArray(d.persons)) { toast(T('La généalogie n’a pas pu être lue.'), 'error'); return; }
        const sosa = (() => { try { return A().sosaMap?.() || {}; } catch (_) { return {}; } })(), inSosa = Object.keys(sosa).length ? new Set(Object.keys(sosa).map(Number)) : null;
        const now = new Date().getFullYear();
        // les ancêtres Sosa d'abord ; s'ils sont trop peu, toutes les personnes décédées de la généalogie (comme les autres jeux)
        const poolOf = only => d.persons.filter(p => p && !p.living && !p.priv && !p.mem && p.first && (!only || only.has(Number(p.id))))
            .map(p => ({name: `${p.first} ${String(p.last || '').toLocaleUpperCase('fr-FR')}`.trim(), y: Number(p.birth?.date?.y || 0)}))
            .filter(p => p.y >= 1000 && p.y <= now - 100);
        const yearsOf = list => { const m = new Map(); list.forEach(p => { if (!m.has(p.y)) m.set(p.y, p); }); return m; };
        let byYear = yearsOf(inSosa ? poolOf(inSosa) : []); if (byYear.size < used.length) byYear = yearsOf(poolOf(null));
        const years = [...byYear.keys()];
        if (years.length < used.length) { toast(T('Pas assez d’ancêtres décédés avec une année de naissance (il en faut {n}, d’années différentes).', {n: used.length}), 'error'); return; }
        const R = M().rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
        for (let i = years.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [years[i], years[j]] = [years[j], years[i]]; }
        const pick = years.slice(0, used.length).sort((a, b) => a - b);
        change(g2 => { const ans = [...g2.x.ans]; used.forEach((L, k) => { ans[M().DATED.indexOf(L)] = pick[k]; }); g2.x = M().cleanX(3, {...g2.x, ans}); });
        ed.anc = used.map((L, k) => ({L, y: pick[k], name: byYear.get(pick[k]).name}));
        saveEd(); drawSettings();
    }

    /* ── 🔍 le résolveur (Worker) ── */
    const engineUrls = () => ['app-jeu-defis-moteur.js', 'app-jeu-cartons2-moteur.js', 'app-jeu-cartons3-moteur.js'].map(n => [...document.scripts].find(s => s.src && s.src.includes(`/assets/js/${n}`))?.src).filter(Boolean);
    const calcUrl = () => { const s = [...document.scripts].find(x => x.src && x.src.includes('/assets/js/app-jeu-atelier-niveaux-calcul.js')); return s ? s.src : 'assets/js/app-jeu-atelier-niveaux-calcul.js?v=1'; };
    function solve() {
        if (solver || !ed) return;
        const g = M().copy(ed.g), part = g.part, lv = M().toLevel(g, 'u-solve'), id = ++solveSeq, mine = ed;
        mine.sol = {state: 'run'};
        const finish = r => {
            solver = null; if (ed !== mine || id !== solveSeq) return;
            if (r.error) mine.sol = {state: 'err', err: r.error};
            else if (typeof r.path === 'string') { const rp = M().replay(g, r.path); mine.sol = rp.won ? {state: 'ok', path: r.path, pushes: rp.pushes, n: r.n || 0, d: rp.d} : {state: 'err', err: '?'}; }
            else mine.sol = r.full ? {state: 'none'} : {state: 'unknown'};
            drawProof();
        };
        const fallback = () => { solver = {stop: () => {}}; drawProof(); setTimeout(() => { try { finish(window.LCNDA_ATELIER_CALC.run(part, lv, {max: 300000, ms: 1500}, M().engines())); } catch (e) { finish({error: String(e.message || e)}); } }, 30); };
        let w = null; try { w = new Worker(calcUrl()); } catch (_) { w = null; }
        if (!w || !engineUrls().length) { w?.terminate(); fallback(); return; }
        solver = {stop: quiet => { w.terminate(); solver = null; solveSeq++; if (ed === mine && !quiet) { mine.sol = {state: 'stopped'}; drawProof(); } }};
        w.onmessage = e => { w.terminate(); if ((e.data || {}).id === id) finish(e.data || {}); };
        w.onerror = ev => { ev.preventDefault?.(); w.terminate(); solver = null; if (id === solveSeq) fallback(); };
        w.postMessage({id, part, lv, max: 3000000, ms: 60000, urls: engineUrls()});
        drawProof();
    }

    /* ═════ ▶ jouer un niveau avec l'écran de sa partie ═════ */
    function play(lv, from) {
        const g0 = toG(lv), part = g0.part;
        if (M().blocking(M().checks(g0)).length) { toast(T('Ce niveau a encore une erreur : corrige-la dans l’atelier.'), 'error'); return; }
        const U = part === 1 ? window.LCNDA_CARTONS1_UI : part === 2 ? window.LCNDA_CARTONS2_UI : window.LCNDA_CARTONS3_UI;
        if (!U?.mount) { toast(T('L’écran de cette partie n’est pas chargé : recharge la page.'), 'error'); return; }
        solver?.stop?.(true); ac?.abort(); ac = new AbortController(); stopPlay();
        view = 'play';
        ws.innerHTML = shellHtml(`<div class="jf-play atn-play" data-atn-play></div>`);
        const sub = new AbortController(); let fin = null;
        const host = ws.querySelector('[data-atn-play]');
        const g = {cfg: {players: [{name: me(), color: '#1d4ed8'}], hints: 3, part}, hintsLeft: 3, hist: [], undos: 0, ms: 0, finished: false, status: T('Partie en cours'), path: '', pst: []};
        const api = {signal: sub.signal, esc, plural, toast, A: A(), UI: UI(), L: window.LCNDA_JEUX_LOGIQUE, data: () => J().loadData(),
            save: () => {}, sidebar: () => {}, onCleanup: fn => { fin = fn; }, sub: t => { const el = ws.querySelector('[data-atn-sub]'); if (el) el.textContent = t; }};
        playStop = () => { sub.abort(); try { fin?.(); } catch (_) {} };
        const back = () => { stopPlay(); view = from === 'mes' ? 'mes' : 'atelier'; if (view === 'atelier' && (!ed || ed.uid !== lv.uid)) newEd(lv.part, byUid(lv.uid) || lv); render(); };
        const custom = {lv: part === 1 ? null : M().toLevel(g0, `u-${lv.uid}-${M().sig(g0)}`), lines: part === 1 ? M().toLines(g0) : null, key: `u:${lv.uid}`, name: lv.name,
            sub: `${T(PART_NAME[part])} · ${T('« {name} »', {name: lv.name})}`, backLabel: from === 'mes' ? `← ${T('Mes niveaux')}` : `← ${T('Retour à l’atelier')}`, onBack: back, onWin: r => won(lv.uid, g0, r)};
        ws.querySelectorAll('[data-atn-go]').forEach(b => b.addEventListener('click', () => { const go = b.dataset.atnGo; stopPlay(); if (go === 'back') return backToGame(); if (go === 'atelier' && !ed) newEd(1); view = go; render(); }, {signal: ac.signal}));
        try { U.mount(host, g, api, {custom}); } catch (e) { toast(T('Le niveau ne se lance pas : {err}', {err: e.message || e}), 'error'); back(); }
    }
    function won(uid, g0, r) {
        const lv = byUid(uid); if (!lv || M().sig(toG(lv)) !== M().sig(g0)) return;
        const rp = M().replay(g0, r.path || ''); if (!rp.won) return;
        const sg = M().sig(g0);
        if (!lv.ver || lv.ver.sig !== sg || lv.ver.by !== 'moi' || rp.pushes < lv.ver.n) {
            lv.ver = {by: 'moi', n: rp.pushes, moves: rp.moves, sol: r.path, sig: sg};
            lv.dif = M().stars(lv.part, rp.d, 0);
        }
        addRec(lv, me(), rp.pushes);
        if (persist()) toast(`✓ ${T('Vérifié par toi, en {n} poussées', {n: rp.pushes})}`);
    }

    /* ═════ 3 · Mes niveaux et le partage ═════ */
    function rowHtml(lv) {
        const g = toG(lv), ok = verified(lv), bad = M().blocking(M().checks(g)).length > 0, best = famBest(lv), dif = ok ? lv.dif : null;
        const state = ok ? (lv.ver.by === 'moi' ? `✓ ${T('vérifié')}` : `✓ ${T('vérifié par son auteur')}`) : T('brouillon (pas encore fini)');
        return `<li class="atn-row ${share === lv.uid ? 'is-open' : ''}" data-uid="${esc(lv.uid)}"><div class="atn-rowt"><b>« ${esc(lv.name)} »</b> <span>· ${esc(T('Partie {n}', {n: lv.part}))} · ${lv.w} × ${lv.h}${dif ? ` · <span aria-label="${esc(T('{n} étoiles sur 5', {n: dif.stars}))}">${STARS(dif.stars)}</span>` : ''} · <span class="${ok ? 'atn-okt' : 'muted'}">${esc(state)}</span>${best ? ` · 🏆 ${esc(T('record famille : {who}, {n} poussées', {who: best.who, n: best.v}))}` : ''}</span></div>
            <div class="atn-rowb">${bad ? '' : `<button type="button" class="button small" data-atn-r="play" title="${esc(T('Jouer'))}">▶ ${esc(T('Jouer'))}</button>`}${ro() ? '' : `<button type="button" class="button small secondary" data-atn-r="edit">✏️ ${esc(T('Modifier'))}</button><button type="button" class="button small secondary" data-atn-r="dup">⧉ ${esc(T('Dupliquer'))}</button>`}${ok ? `<button type="button" class="button small secondary" data-atn-r="share" aria-expanded="${share === lv.uid}">📤 ${esc(T('Partager'))}</button>` : ''}${ro() ? '' : `<button type="button" class="button small secondary" data-atn-r="del" aria-label="${esc(T('Supprimer « {name} »', {name: lv.name}))}">🗑</button>`}</div>
            ${share === lv.uid ? shareHtml(lv) : ''}</li>`;
    }
    function mesHtml() {
        const list = st.list;
        return `<div class="atn-mes"><h3 class="atn-h">3 · ${esc(T('Mes niveaux et le partage'))}</h3>
            ${ro() ? '' : `<div class="atn-meline"><label class="atn-name"><span>🏆 ${esc(T('Ton nom dans les records de la famille'))}</span><input type="text" maxlength="30" value="${esc(st.me)}" placeholder="${esc(T('Moi'))}" data-atn-me></label>
              <div class="jdf-acts"><button type="button" class="button small" data-atn-m="new">🛠 ${esc(T('Nouveau niveau'))}</button><button type="button" class="button small secondary" data-atn-m="import" aria-expanded="${importOpen}">⤒ ${esc(T('Ajouter un niveau reçu'))}</button>${list.some(verified) ? `<button type="button" class="button small secondary" data-atn-m="all">⤓ ${esc(T('Tous mes niveaux vérifiés'))}</button>` : ''}</div></div>`}
            ${importOpen && !ro() ? importHtml() : ''}
            ${list.length ? `<ul class="atn-list">${list.map(rowHtml).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Pas encore de niveau. Ouvre l’🛠 Atelier de niveaux pour dessiner le premier, ou ajoute un niveau reçu.'))}`}
            <div class="atn-card atn-more"><h3 class="atn-h">4 · ${esc(T('Pour aller plus loin'))}</h3>
              <p>🏆 <b>${esc(T('Défi de la famille'))}</b> : ${esc(T('chaque niveau garde le record de chacun, et le fichier « niveaux » les emporte avec lui.'))}</p>
              <p>📅 <b>${esc(T('Cartons aux années des ancêtres'))}</b> : ${esc(T('en partie 3, les cartons datés prennent les années de naissance d’ancêtres décédés. Jamais de vivants.'))}</p>
              <p>🎲 <b>${esc(T('Point de départ au hasard'))}</b> : ${esc(T('une salle vide pour commencer, murs tirés au hasard ; on ajoute ses cartons.'))}</p></div></div>`;
    }
    function importHtml() {
        return `<div class="atn-card atn-import"><h3 class="atn-h">⤒ ${esc(T('Ajouter un niveau reçu'))}</h3>
            <p class="jf-small">${esc(T('Coller un code, lire un QR code ou déposer un fichier « niveaux ». D’une app à l’autre, rien ne passe par Internet.'))}</p>
            <label class="atn-name"><span>🔤 ${esc(T('Un ou plusieurs codes (PC1-…, PC2-…, PC3-…)'))}</span><textarea rows="3" maxlength="60000" data-atn-code spellcheck="false" autocomplete="off"></textarea></label>
            <div class="jdf-acts"><button type="button" class="button small" data-atn-m="addcode">⤒ ${esc(T('Ajouter'))}</button>${EXT().outilsB?.openLireQr ? `<button type="button" class="button small secondary" data-atn-m="scan">📷 ${esc(T('Lire un QR code'))}</button>` : ''}</div>
            <div data-atn-drop></div><ul class="atn-imp-res" data-atn-impres aria-live="polite"></ul></div>`;
    }
    function shareHtml(lv) {
        const code = M().encode({...toG(lv), name: lv.name, ver: lv.ver});
        let qr = '';
        try { if (EXT().qr?.svg) qr = EXT().qr.svg(code, {ecc: 'L', maxVersion: 40}).svg; } catch (_) { qr = ''; }
        return `<div class="atn-share" data-atn-share><h4>📤 ${esc(T('Partager un niveau'))} <small class="muted">${esc(T('(seulement s’il est vérifié)'))}</small></h4>
            <div class="atn-opt"><p><b>🔤 ${esc(T('Un code à copier'))}</b></p><textarea readonly rows="2" class="atn-code" data-atn-codeout spellcheck="false">${esc(code)}</textarea><div class="jdf-acts"><button type="button" class="button small secondary" data-atn-s="copy">⧉ ${esc(T('Copier'))}</button></div>${pc('tient dans un SMS ou un mail', 'peu lisible pour un humain')}</div>
            <div class="atn-opt"><p><b>▦ ${esc(T('Un QR code'))}</b></p>${qr ? `<div class="atn-qr" role="img" aria-label="${esc(T('QR code du niveau'))}">${qr}</div>` : `<p class="jf-small muted">${esc(T('Trop long pour un QR code : prends le code ou le fichier.'))}</p>`}${pc('on le scanne sur l’écran d’un autre', 'il faut une caméra')}</div>
            <div class="atn-opt"><p><b>👪 ${esc(T('Partage famille'))}</b></p><p class="jf-small">${esc(T('Pas pour les niveaux : le partage famille n’envoie que des fiches de la généalogie (le panier 🧺). Envoie plutôt le code ou le fichier.'))}</p>${pc('arrive directement chez les autres', 'seulement avec les comptes famille, et il ne porte pas encore les niveaux')}</div>
            <div class="atn-opt"><p><b>⤓ ${esc(T('Un fichier « niveaux »'))}</b> <small>${esc(T('(un ou tous mes niveaux)'))}</small></p><p class="jf-small">${esc(T('On l’envoie par mail, clé USB… et on l’ouvre dans l’app de l’autre (⤒ Ajouter un niveau reçu), ou sur son autre ordinateur.'))}</p><div class="jdf-acts"><button type="button" class="button small secondary" data-atn-s="file">⤓ ${esc(T('Ce niveau'))}</button><button type="button" class="button small secondary" data-atn-s="fileall">⤓ ${esc(T('Tous mes niveaux vérifiés'))}</button></div>${pc('tous ses niveaux d’un coup, avec les records de la famille', 'un fichier à envoyer soi-même')}</div>
            <div class="atn-opt"><p><b>🖨 ${esc(T('Imprimer'))}</b> <small>${esc(T('la grille, pour jouer sur papier'))}</small></p><div class="jdf-acts"><button type="button" class="button small secondary" data-atn-s="print">🖨 ${esc(T('Imprimer'))}</button><button type="button" class="button small secondary" data-atn-s="layout">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></div>${pc('pour les enfants, un cadeau', 'pas d’annulation sur papier')}</div></div>`;
    }
    function bindMes() {
        const sig = {signal: ac.signal};
        ws.querySelector('[data-atn-me]')?.addEventListener('change', e => { st.me = M().cleanName(e.target.value).slice(0, 30); persist(); }, sig);
        ws.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !ws.contains(b)) return;
            const m = b.dataset.atnM;
            if (m === 'new') { newEd(1); view = 'atelier'; render(); return; }
            if (m === 'import') { importOpen = !importOpen; render(); if (importOpen) ws.querySelector('[data-atn-code]')?.focus(); return; }
            if (m === 'all') { exportFile(st.list.filter(verified)); return; }
            if (m === 'addcode') { const t = ws.querySelector('[data-atn-code]'); importText(t.value); return; }
            if (m === 'scan') { EXT().outilsB.openLireQr({onText: txt => { importText(txt); }, useLabel: T('Ajouter ce niveau')}); return; }
            const row = b.closest('[data-uid]'), lv = row && byUid(row.dataset.uid); if (!lv) return;
            const r = b.dataset.atnR, s = b.dataset.atnS;
            if (r === 'play') play(lv, 'mes');
            else if (r === 'edit') { solver?.stop?.(true); newEd(lv.part, lv); view = 'atelier'; render(); }
            else if (r === 'dup') dup(lv);
            else if (r === 'share') { share = share === lv.uid ? '' : lv.uid; render(); ws.querySelector(`[data-uid="${lv.uid}"] [data-atn-r="share"]`)?.focus(); }
            else if (r === 'del') del(lv);
            else if (s === 'copy') copyText(ws.querySelector('[data-atn-codeout]').value);
            else if (s === 'file') exportFile([lv]); else if (s === 'fileall') exportFile(st.list.filter(verified));
            else if (s === 'print') printLevel(lv); else if (s === 'layout') layoutLevel(lv);
        }, sig);
        const slot = ws.querySelector('[data-atn-drop]');
        if (slot) {
            const onFiles = async ([f]) => {
                if (!f) return; if (f.size > 4 * 1024 * 1024) { importReport([], [{err: 'Ce fichier est trop gros pour un fichier « niveaux »'}]); return; }
                let txt = ''; try { txt = await f.text(); } catch (_) { importReport([], [{err: 'Ce n’est pas un fichier « niveaux » de l’app'}]); return; }
                if (/^\s*PC[123]-/.test(txt)) { importText(txt); return; }
                const r = M().readFile(txt); if (!r.ok) { importReport([], [r]); return; }
                importReport(addLevels(r.levels), r.refused);
            };
            const z = EXT().outilsB?.dropZone ? EXT().outilsB.dropZone({accept: '.json,.txt,application/json,text/plain', text: T('⤒ Ou glisse ici un fichier « niveaux », ou choisis-le'), onFiles}) : null;
            if (z) slot.appendChild(z);
            else { const l = document.createElement('label'); l.className = 'atn-file'; l.innerHTML = `<span>⤒ ${esc(T('Ou glisse ici un fichier « niveaux », ou choisis-le'))}</span><input type="file" accept=".json,.txt,application/json,text/plain" data-atn-file>`; l.querySelector('input').addEventListener('change', e => onFiles([...e.target.files]), sig); slot.appendChild(l); }
        }
    }
    function dup(lv) {
        if (st.list.length >= MAX_LEVELS) { toast(T('{n} niveaux au plus : supprimes-en un pour en garder un autre.', {n: MAX_LEVELS}), 'error'); return; }
        const n = {...JSON.parse(JSON.stringify(lv)), uid: newUid(), name: M().cleanName(T('{name} (copie)', {name: lv.name})), recs: [], made: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)};
        const at = st.list.indexOf(lv); st.list.splice(at + 1, 0, n);
        if (persist()) { render(); A().undoToast ? A().undoToast(T('« {name} » est dupliqué.', {name: lv.name}), {undo: () => { st.list = st.list.filter(x => x.uid !== n.uid); persist(); if (view === 'mes' && here()) render(); }}) : toast(T('« {name} » est dupliqué.', {name: lv.name})); }
    }
    function del(lv) {
        const at = st.list.indexOf(lv); if (at < 0) return;
        st.list.splice(at, 1); if (share === lv.uid) share = ''; if (ed?.uid === lv.uid) ed = null;
        if (!persist()) return;
        render();
        const msg = T('« {name} » est supprimé.', {name: lv.name});
        const back = () => { if (byUid(lv.uid)) return {already: true}; st.list.splice(Math.min(at, st.list.length), 0, lv); persist(); if (view === 'mes' && here()) render(); return null; };
        A().undoToast ? A().undoToast(msg, {undo: back, redo: () => { st.list = st.list.filter(x => x.uid !== lv.uid); persist(); if (view === 'mes' && here()) render(); }}) : toast(msg);
    }
    async function copyText(t) {
        if (EXT().outilsB?.copy) return EXT().outilsB.copy(t);
        try { await navigator.clipboard.writeText(t); toast(T('Copié.')); } catch (_) { toast(T('La copie n’a pas marché : sélectionne le code et copie-le à la main.'), 'error'); }
    }

    /* ── ⤒ ajouter des niveaux reçus (codes, QR, fichier) : tout passe par decode (strict) ── */
    function importText(text) {
        const raw = String(text || '');
        if (raw.length > 60000) { importReport([], [{err: 'Ce code est trop long'}]); return; }
        const parts = raw.replace(/\s+/g, '').split(/(?=PC[123]-\d{1,2}x\d{1,2}-)/).filter(Boolean);
        if (!parts.length) { importReport([], [{err: 'Ce n’est pas un code de niveau (il commence par « PC1- », « PC2- » ou « PC3- »)'}]); return; }
        const ok = [], refused = [];
        parts.slice(0, 500).forEach(p => { const r = M().decode(p); if (r.ok) ok.push({level: r.level, recs: []}); else refused.push(r); });
        importReport(addLevels(ok), refused);
        if (ok.length) { const t = ws?.querySelector('[data-atn-code]'); if (t) t.value = ''; }
    }
    /** → {added: [lv], same: n} ; un niveau déjà là (même grille) garde le meilleur record de chacun */
    function addLevels(items) {
        const added = []; let same = 0, full = 0;
        for (const {level, recs} of items) {
            const sg = M().sig(level), there = st.list.find(l => M().sig(toG(l)) === sg);
            if (there) { same++; (recs || []).forEach(r => addRec(there, r.who, r.v)); if (!verified(there)) { there.ver = level.ver; there.dif = M().stars(level.part, M().replay(level, level.ver.sol).d, 0); } continue; }
            if (st.list.length >= MAX_LEVELS) { full++; continue; }
            const rp = M().replay(level, level.ver.sol);
            const lv = {uid: newUid(), name: level.name || T('Niveau reçu'), part: level.part, w: level.w, h: level.h, d: level.d.join(''), o: level.o.join(''), x: level.x, ver: level.ver, dif: M().stars(level.part, rp.d, 0), recs: [], made: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), recv: 1};
            (recs || []).forEach(r => addRec(lv, r.who, r.v));
            st.list.unshift(lv); added.push(lv);
        }
        if (added.length || same) persist();
        return {added, same, full};
    }
    function importReport(res, refused) {
        const {added = [], same = 0, full = 0} = Array.isArray(res) ? {} : res;
        if (view === 'mes') { importOpen = true; render(); }
        const ul = ws?.querySelector('[data-atn-impres]');
        const lines = [...added.map(l => `<li class="is-ok">✓ ${esc(T('Ajouté : « {name} » (partie {n}), vérifié par son auteur', {name: l.name, n: l.part}))}</li>`),
            ...(same ? [`<li class="is-ok">✓ ${esc(T('Déjà dans Mes niveaux : {n}', {n: same}))}</li>`] : []),
            ...(full ? [`<li class="is-bad">✗ ${esc(T('{n} niveaux au plus : supprimes-en un pour en garder un autre.', {n: MAX_LEVELS}))}</li>`] : []),
            ...(refused || []).map(r => `<li class="is-bad">✗ ${esc(T('Refusé : {err}', {err: T(r.err, r.v ? {err: T(r.v.err, r.vv)} : undefined)}))}</li>`)];
        if (ul) ul.innerHTML = lines.join('');
        if (added.length && A().undoToast) A().undoToast(T('Niveaux ajoutés : {n}', {n: added.length}), {undo: () => { const ids = new Set(added.map(l => l.uid)); st.list = st.list.filter(l => !ids.has(l.uid)); persist(); if (view === 'mes' && here()) render(); }});
    }
    /* ── ⤓ le fichier, 🖨 l'impression ── */
    function exportFile(list) {
        if (!list.length) { toast(T('Aucun niveau vérifié à partager.'), 'error'); return; }
        const data = M().fileOf(list.map(lv => ({...toG(lv), name: lv.name, ver: lv.ver, recs: lv.recs}))), blob = new Blob([JSON.stringify(data, null, 1)], {type: 'application/json'});
        const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40) || 'niveau';
        const name = `${list.length === 1 ? slug(list[0].name) : 'mes-niveaux'}.niveaux.json`;
        if (EXT().outilsB?.download) EXT().outilsB.download(blob, name);
        else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
        toast(T('Fichier « niveaux » prêt : {n} niveaux.', {n: list.length}));
    }
    const PRINT_CH = (g, i) => { const d = g.d[i], o = g.o[i]; if (d === '#') return '■'; const {html} = cellParts(g, i); return html.replace(/<[^>]+>/g, '') || (d === '.' ? '○' : ''); };
    function printLevel(lv) {
        const g = toG(lv), code = M().encode({...g, name: lv.name, ver: lv.ver});
        const rows = Array.from({length: g.h}, (_, r) => `<tr>${Array.from({length: g.w}, (_, c) => { const i = r * g.w + c; return `<td class="${g.d[i] === '#' ? 'w' : g.d[i] === '.' || /[a-e]/.test(g.d[i]) && g.part === 2 ? 'g' : ''}">${esc(PRINT_CH(g, i))}</td>`; }).join('')}</tr>`).join('');
        const doc = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>${esc(lv.name)}</title><style>body{font:12pt Georgia,serif;margin:15mm;color:#000}h1{font-size:18pt}table{border-collapse:collapse;margin:8mm 0}td{width:9mm;height:9mm;border:1px solid #999;text-align:center;font-size:13pt;padding:0}td.w{background:#333;color:#333}td.g{outline:2px dashed #1d4ed8;outline-offset:-4px}.c{font:9pt monospace;word-break:break-all}</style>
            <h1>📦 ${esc(lv.name)}</h1><p>${esc(T(PART_NAME[lv.part]))} · ${lv.w} × ${lv.h}${lv.ver ? ` · ${esc(T('Vérifié, en {n} poussées', {n: lv.ver.n}))}` : ''}</p><table>${rows}</table>
            <p>${esc(T('Pousse chaque carton sur un emplacement (○), sans le coincer. On pousse, on ne tire jamais.'))}</p><p class="c">${esc(code)}</p></html>`;
        if (UI().printDocument) UI().printDocument(doc, {title: lv.name}); else toast(T('L’impression n’est pas disponible ici.'), 'error');
    }
    function layoutLevel(lv) {
        const g = toG(lv), s = 40, cv = document.createElement('canvas'); cv.width = g.w * s + 20; cv.height = g.h * s + 20;
        const cx = cv.getContext('2d'); cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cv.width, cv.height); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = `${Math.round(s * .6)}px sans-serif`;
        for (let i = 0; i < g.w * g.h; i++) {
            const x = 10 + (i % g.w) * s, y = 10 + Math.floor(i / g.w) * s;
            cx.fillStyle = g.d[i] === '#' ? '#2b2b2b' : '#f4f1ea'; cx.fillRect(x, y, s, s); cx.strokeStyle = '#000'; cx.strokeRect(x, y, s, s);
            if (g.d[i] === '.' || (g.part === 2 && /[a-e]/.test(g.d[i]))) { cx.strokeStyle = '#1d4ed8'; cx.setLineDash([4, 3]); cx.beginPath(); cx.arc(x + s / 2, y + s / 2, s * .3, 0, Math.PI * 2); cx.stroke(); cx.setLineDash([]); }
            const t = g.d[i] === '#' ? '' : PRINT_CH(g, i).replace('○', ''); if (t) { cx.fillStyle = '#111'; cx.fillText(t, x + s / 2, y + s / 2 + 1); }
        }
        if (EXT().outilsB?.toLayout) EXT().outilsB.toLayout({canvas: cv, title: lv.name}); else toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
    }

    window.LCNDA_ATELIER_NIVEAUX = {open, _state: () => ({view, ed, st}), _load: () => { st = load(); return st; }};
})();
