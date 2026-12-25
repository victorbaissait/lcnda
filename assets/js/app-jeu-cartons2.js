/* LCNDA — 📦 Pousse-cartons des archives, partie 2 « Salles spéciales » : l'écran (dessin des cases, contrôles, règles).
 * Moteur : app-jeu-cartons2-moteur.js (window.LCNDA_CARTONS2) ; niveaux : app-jeu-cartons2-niveaux.js, chargé à la demande
 * (groupe « cartons2 » de app-a-la-demande.js : ensure() → Promise<bool>, au premier passage en partie 2 ; loaded() → bool).
 * Ce fichier ne touche pas à l'écran de la partie 1 (app-jeu-defis.js) : il expose window.LCNDA_CARTONS2_UI, à brancher là-bas :
 *   - chapters() / levelsOfChapter(n) / level(id) / first() : les 23 chapitres et leurs niveaux (dans l'ordre de difficulté ;
 *     l'identifiant ne change jamais, la place à l'écran peut changer) ; pages de 20 dans les chapitres de 80 ou 100 ;
 *   - start(id) : un état de partie {lv: id, s, seen, hist, pull, finished, over} ;
 *   - boardHtml(p, opts) / renderBoard(host, p, opts) : la grille (nouvelles cases en emoji et CSS, brouillard de la salle sans lumière) ;
 *   - hudHtml(p) : 👥 Changer d'archiviste, 🛒 tirages restants (et le mode « tirer »), ⏱️ « Poussées : x / N » ;
 *   - keyToAction(e, p) : flèches → 'u'…, Maj + flèche (ou mode tirer) → 'U'… (tirer), Tab ou X → 'x' (bascule) ;
 *   - act(p, a) : jouer un pas (avec l'annulation, le brouillard, la limite de poussées) → le résultat du moteur ;
 *   - hint(p) : le conseil (solution gardée, sinon résolveur borné ≈ 150 000 états / 700 ms) → {a, text} ou {text} ;
 *   - rulesHtml(mech) / chapterRulesHtml(n) / tipHtml(p) : les règles pour le « ? » et la bulle du premier niveau d'un chapitre ;
 *   - recordKey(id) → `p2:${id}` (records Pl.records 'cartons', comme la partie 1 garde `n${id}`) ;
 *   - mount(host, g, api) : une partie complète prête à l'emploi (barre Pl.shell, ↶, ↺, 💡, records, chapitres et niveaux) ;
 *     🛠 Atelier de niveaux (app-jeu-atelier-niveaux.js) : mount(host, g, api, {custom: {lv, key, name, sub, backLabel, onBack, onWin}})
 *     joue un niveau fait par l'utilisateur (lv au format ci-dessus, id « u-… » gardé à part dans CUSTOM, jamais dans les chapitres) :
 *     sans chapitres ni « Niveau suivant », record « key », et onWin({moves, pushes, path}) à la victoire (path : les pas joués).
 * Rien n'est écrit dans la base : la partie se garde dans ce navigateur, comme les autres jeux.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const E = () => window.LCNDA_CARTONS2, P = () => window.LCNDA_JEUX_PLATEAU;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ARROW = {u: '↑', d: '↓', l: '←', r: '→'};
    const DIR_TXT = {u: 'vers le haut', d: 'vers le bas', l: 'vers la gauche', r: 'vers la droite'};
    const KEYS = {ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd'};

    /* ═════════ les mécanismes : icône, nom, règle (pour le « ? ») et bulle du premier niveau ═════════ */
    const MECH = {
        trappe: {icon: '🕳️', name: 'Trappe du plancher',
            rule: 'Un carton poussé dans une <b>trappe</b> y tombe et la bouche : elle devient du sol. L’archiviste ne peut pas marcher dans une trappe ouverte. Le carton lourd et le grand carton n’y vont pas.',
            tip: 'Pousse un carton dans la trappe pour la boucher, puis passe dessus.'},
        cire: {icon: '🧴', name: 'Parquet ciré',
            rule: 'Un carton poussé sur le <b>parquet ciré</b> glisse tout seul, dans le même sens, jusqu’à la première case non cirée ou jusqu’à un obstacle (mur, carton, archiviste, porte fermée). L’archiviste, lui, ne glisse pas.',
            tip: 'Sur le parquet ciré, le carton glisse jusqu’à ce qu’il soit arrêté.'},
        sens: {icon: '➡️', name: 'Sens unique',
            rule: 'Une case fléchée ne se traverse que dans le <b>sens de la flèche</b> : on y entre et on en sort dans ce sens, archiviste comme carton.',
            tip: 'Les flèches ne se passent que dans leur sens.'},
        cotes: {icon: '🏷️', name: 'Cartons cotés',
            rule: 'Chaque carton coté (A, B, C…) va sur l’emplacement de la <b>même lettre</b>. Un carton neutre va sur un emplacement neutre.',
            tip: 'Le carton A va sur l’emplacement A, le B sur le B.'},
        grand: {icon: '🗄️', name: 'Grand carton',
            rule: 'Le <b>grand carton</b> prend deux cases. On le pousse en entier : les cases où il arrive doivent être libres. Il va sur deux emplacements côte à côte, et ne tourne pas.',
            tip: 'Le grand carton avance en entier : il lui faut deux cases libres.'},
        lourd: {icon: '🪨', name: 'Carton lourd',
            rule: 'Le <b>carton lourd</b> n’avance d’une case que si les <b>deux</b> cases devant lui, dans le sens de la poussée, sont libres (sol ou emplacement). Il ne glisse pas.',
            tip: 'Le carton lourd ne bouge que s’il a deux cases libres devant lui.'},
        chariot: {icon: '🛒', name: 'Chariot',
            rule: 'Le <b>chariot</b> permet de tirer un carton un nombre limité de fois (affiché). L’archiviste recule d’un pas et tire le carton qui était devant lui. Maj + flèche, ou le bouton 🛒 puis une flèche.',
            tip: 'Tu peux tirer un carton : Maj + flèche, ou 🛒 puis une flèche.'},
        cle: {icon: '🔑', name: 'Clé et porte',
            rule: 'L’archiviste <b>ramasse une clé</b> en marchant dessus : la porte du même numéro s’ouvre pour toujours. Une porte fermée est un mur. Les cartons ne ramassent pas les clés et ne vont pas dessus.',
            tip: 'Marche sur la clé : la porte du même numéro s’ouvre.'},
        dalle: {icon: '⚖️', name: 'Dalle à bascule',
            rule: 'La <b>' + SENS('grille', 'gate') + '</b> est ouverte tant qu’un carton ou un archiviste est sur une <b>dalle</b>. On n’entre dans la grille que si elle est ouverte à ce moment : l’archiviste qui quitte la dalle la referme derrière lui. Elle ne se referme jamais sur ce qui est dedans.',
            tip: 'Pose un carton sur la dalle : la grille reste ouverte.'},
        monte: {icon: '🛗', name: 'Monte-charge',
            rule: 'Les deux <b>monte-charge</b> sont reliés. Un carton poussé dans l’un ressort tout de suite par l’autre, dans le même sens, si la case de sortie est libre. L’archiviste peut aussi le prendre. Le carton lourd et le grand carton ne le prennent pas.',
            tip: 'Ce qui entre dans un monte-charge ressort par l’autre, dans le même sens.'},
        noir: {icon: '🔦', name: 'Salle sans lumière',
            rule: 'La salle est <b>sans lumière</b> : on ne voit que les cases autour de l’archiviste. Ce qu’on a déjà vu reste dessiné en gris. Les règles, elles, ne changent pas.',
            tip: 'Avance pour éclairer la salle : ce que tu as vu reste en gris.'},
        compte: {icon: '⏱️', name: 'Poussées comptées',
            rule: 'Il faut ranger les cartons en un <b>nombre maximum de poussées</b> (affiché « Poussées : x / N »). Les pas sans pousser sont libres.',
            tip: 'Attention au compteur : pas une poussée de trop.'},
        deux: {icon: '👥', name: 'Deux archivistes',
            rule: 'Deux <b>archivistes</b> travaillent ensemble : on passe de l’un à l’autre avec Tab, X ou le bouton 👥. Chacun est un obstacle pour l’autre et pour les cartons.',
            tip: 'Tab ou 👥 pour passer d’un archiviste à l’autre.'},
    };
    const MECH_ORDER = ['trappe', 'cire', 'sens', 'cotes', 'grand', 'lourd', 'chariot', 'cle', 'dalle', 'monte', 'noir', 'compte', 'deux'];

    /* ═════════ les chapitres et les niveaux ═════════ */
    const chapters = () => (E()?.CHAPTERS || []).map(c => ({...c, title: i18n(c.name, {ctx: 'cartons2'})}));
    const loaded = () => !!(E() && E().LEVELS);
    const levelsOfChapter = n => (E()?.byCh?.get(Number(n)) || (E()?.LEVELS || []).filter(l => l.ch === Number(n)));
    const CUSTOM = new Map(); // 🛠 les niveaux de l'atelier en cours de jeu (id « u-… ») : lus avant ceux du jeu
    const level = id => CUSTOM.get(id) || (E()?.byId ? E().byId.get(id) || null : (E()?.LEVELS || []).find(l => l.id === id) || null);
    const FIRST = 'p2-c01-01', ID_RE = /^p2-c\d\d-\d{2,3}$/;
    const first = () => (E()?.LEVELS || [])[0]?.id || FIRST;
    /** un identifiant valable ; avant le chargement des niveaux, on garde un identifiant bien formé (il sera vérifié au départ) */
    const cleanId = id => (CUSTOM.has(id) ? id : loaded() ? (level(id) ? id : first()) : ID_RE.test(String(id || '')) ? String(id) : FIRST);
    /** les niveaux (≈ 6 000) se chargent à la demande, une seule fois : → Promise<bool> */
    let loading = null;
    function ensure() {
        if (loaded()) return Promise.resolve(true);
        const LZ = window.LCNDA_LAZY;
        if (!LZ || !(LZ.files?.('cartons2') || []).length) return Promise.resolve(false);
        if (!loading) loading = LZ.load('cartons2').then(ok => { loading = null; return !!ok && loaded(); }, () => { loading = null; return false; });
        return loading;
    }
    const PAGE = 20;
    /** les pages d'un chapitre : [[a, b], …] (places, de 0) ; une seule page pour 20 niveaux */
    const pagesOf = n => { const N = levelsOfChapter(n).length, out = []; for (let a = 0; a < N; a += PAGE) out.push([a, Math.min(N, a + PAGE) - 1]); return out; };
    const recordKey = id => `p2:${id}`;
    /** le rang d'un niveau dans son chapitre (1 à 20) */
    const rankOf = id => { const lv = level(id); return lv ? lv.rank || levelsOfChapter(lv.ch).indexOf(lv) + 1 : 0; };
    const nextId = id => { const L = E()?.LEVELS || [], k = L.findIndex(l => l.id === id); return k >= 0 && k < L.length - 1 ? L[k + 1].id : ''; };
    const mechsOf = lv => (lv?.mech || []).filter(m => MECH[m]);

    /* ═════════ une partie ═════════ */
    /** l'état d'une partie de la partie 2 (il se garde en JSON) */
    function start(id) {
        if (!loaded() && !CUSTOM.has(id)) return null;
        const lv = level(cleanId(id)); if (!lv) return null;
        const p = {lv: lv.id, s: E().parse(lv), seen: [], hist: [], pull: false, finished: false, over: false};
        look(p); return p;
    }
    /** le brouillard : ajouter ce que l'archiviste voit maintenant */
    function look(p) {
        const r = p.s.dark; if (!r) return;
        const seen = new Set(p.seen || []); E().visible(p.s, r).forEach(i => seen.add(i)); p.seen = [...seen];
    }
    /** jouer un pas → le résultat du moteur ({moved, pushed, pulled, swapped, won, ch}) ; p.over = trop de poussées */
    function act(p, a) {
        if (!p || p.finished || !a) return {moved: false};
        const before = JSON.stringify({s: p.s, seen: p.seen});
        const r = E().move(p.s, a);
        if (!r.moved) return r;
        p.hist = [...(p.hist || []), before].slice(-400);
        look(p);
        p.over = !!(p.s.maxPushes && p.s.pushes > p.s.maxPushes);
        if (r.won && !p.over) p.finished = true;
        return r;
    }
    function undo(p) { const prev = (p.hist || []).pop(); if (!prev) return false; const o = JSON.parse(prev); p.s = o.s; p.seen = o.seen || []; p.finished = false; p.over = !!(p.s.maxPushes && p.s.pushes > p.s.maxPushes); return true; }
    function restart(p) { if (!p.s.moves && !p.s.pulls) return false; const before = JSON.stringify({s: p.s, seen: p.seen}); const q = start(p.lv); p.s = q.s; p.seen = q.seen; p.hist = [...(p.hist || []), before].slice(-400); p.finished = false; p.over = false; return true; }
    /** le texte d'un pas (pour le conseil) */
    function stepText(a) {
        if (a === 'x') return `👥 ${i18n('Change d’archiviste.')}`;
        if ('UDLR'.includes(a)) { const d = a.toLowerCase(); return `🛒 ${i18n('Tire {dir}.', {dir: `${ARROW[d]} ${i18n(DIR_TXT[d])}`})}`; }
        return i18n('Essaie {dir}.', {dir: `${ARROW[a]} ${i18n(DIR_TXT[a])}`});
    }
    /** le conseil → {a, text} (le prochain pas) ou {text} (gagné, plus de solution, pas trouvé à temps, trop de poussées) */
    function hint(p, opts) {
        const r = E().hint(p.s, level(p.lv), opts || {max: 150000, ms: 700});
        if (r.a) return {a: r.a, text: stepText(r.a)};
        if (r.a === '') return {text: i18n('Tous les cartons sont rangés !')};
        if (r.over) return {text: i18n('Trop de poussées : ↶ annule un pas, ↺ recommence le niveau.')};
        if (r.none) return {text: i18n('Plus de solution d’ici : ↶ annule un pas, ↺ recommence le niveau.')};
        return {text: i18n('Je ne trouve pas de suite depuis ici : ↶ annule ou ↺ recommence.')};
    }
    /** une touche → un pas ('u'…, 'U'… pour tirer, 'x' pour basculer) ou '' */
    function keyToAction(e, p) {
        if (!e || e.ctrlKey || e.metaKey || e.altKey) return '';
        const s = p?.s;
        if ((e.key === 'Tab' || e.key === 'x' || e.key === 'X') && s && s.ps.length > 1) return 'x';
        const d = KEYS[e.key]; if (!d) return '';
        if (s && s.pullsMax && (e.shiftKey || p.pull)) return d.toUpperCase();
        return d;
    }

    /* ═════════ le dessin ═════════ */
    const DOOR_COLORS = {1: 'c2-k1', 2: 'c2-k2', 3: 'c2-k3'};
    /** la description d'une case pour un lecteur d'écran */
    function labelOf(s, i, o) {
        if (o?.k === 'p') return o.n === s.a ? i18n('L’archiviste') : i18n('L’autre archiviste');
        if (o?.k === 'g') return i18n('Le grand carton');
        if (o?.k === 'b') { const k = E().KINDS[s.boxes[o.n] & 7]; return k === 'H' ? i18n('Le carton lourd') : k === '$' ? i18n('Un carton') : i18n('Le carton {x}', {x: k}); }
        const ch = s.map[i];
        if (E().keyHere(s, i)) return i18n('La clé n° {n}', {n: s.keyAt[i]});
        if (ch === '.') return i18n('Un emplacement');
        if (ch >= 'a' && ch <= 'e') return i18n('L’emplacement {x}', {x: ch.toUpperCase()});
        if (ch === 'O') return E().holeOpen(s, i) ? i18n('Une trappe ouverte') : i18n('Une trappe bouchée');
        if (ch === '~') return i18n('Du parquet ciré');
        if ('<>^v'.includes(ch)) return i18n('Un sens unique {dir}', {dir: i18n(DIR_TXT[{'^': 'u', v: 'd', '<': 'l', '>': 'r'}[ch]])});
        if ('123'.includes(ch)) return E().doorShut(s, i) ? i18n('La porte n° {n}, fermée', {n: ch}) : i18n('La porte n° {n}, ouverte', {n: ch});
        if (ch === '_') return i18n('Une dalle à bascule');
        if (ch === '=') return E().plateHeld(s) ? i18n('Une grille ouverte') : i18n('Une grille fermée');
        if (ch === 'T') return i18n('Un monte-charge');
        return i18n('Case libre');
    }
    /** une case : le décor (classes), puis ce qui est dessus */
    function cellHtml(s, i, view) {
        const ch = s.map[i], r = Math.floor(i / s.w), c = i % s.w;
        if (ch === '#') return '<i class="c2-c is-wall" aria-hidden="true"></i>';
        if (ch === '-') return '<i class="c2-c is-out" aria-hidden="true"></i>';
        const fog = view.dark && !view.vis.has(i);
        if (fog && !view.seen.has(i)) return '<i class="c2-c is-dark" aria-hidden="true"></i>';
        const cls = ['c2-c']; let deco = '';
        if (ch === '.') cls.push('is-goal');
        else if (ch >= 'a' && ch <= 'e') { cls.push('is-goal', 'is-coded'); deco = `<span class="c2-gtag" aria-hidden="true">${ch.toUpperCase()}</span>`; }
        else if (ch === 'O') { if (E().holeOpen(s, i)) { cls.push('is-hole'); deco = '<span class="c2-e" aria-hidden="true">🕳️</span>'; } else cls.push('is-filled'); }
        else if (ch === '~') cls.push('is-ice');
        else if ('<>^v'.includes(ch)) { cls.push('is-arrow'); deco = `<span class="c2-arr" aria-hidden="true">${ARROW[{'^': 'u', v: 'd', '<': 'l', '>': 'r'}[ch]]}</span>`; }
        else if ('123'.includes(ch)) { const shut = E().doorShut(s, i); cls.push(shut ? 'is-door' : 'is-door-open', DOOR_COLORS[ch]); deco = shut ? `<span class="c2-e" aria-hidden="true">🚪</span><span class="c2-num" aria-hidden="true">${ch}</span>` : `<span class="c2-num" aria-hidden="true">${ch}</span>`; }
        else if (ch === '_') { cls.push('is-plate'); deco = '<span class="c2-e c2-small" aria-hidden="true">⚖️</span>'; }
        else if (ch === '=') cls.push(view.gateOpen ? 'is-gate-open' : 'is-gate');
        else if (ch === 'T') { cls.push('is-lift'); deco = '<span class="c2-e" aria-hidden="true">🛗</span>'; }
        if (fog) { cls.push('is-fog'); return `<i class="${cls.join(' ')}" aria-hidden="true">${deco}</i>`; }
        const o = E().who(s, i); let top = '';
        if (o?.k === 'p') {
            const me = o.n === s.a; cls.push(me ? 'is-me' : 'is-me2');
            top = `<span class="c2-o" aria-hidden="true">🧑‍💼</span>${s.ps.length > 1 ? `<span class="c2-pnum" aria-hidden="true">${o.n + 1}</span>` : ''}`;
        } else if (o?.k === 'b') {
            const k = E().KINDS[s.boxes[o.n] & 7], need = ch === '.' ? '$' : ch >= 'a' && ch <= 'e' ? ch.toUpperCase() : '';
            const ok = need && (need === '$' ? k === '$' || k === 'H' : k === need);
            cls.push('is-box'); if (ok) cls.push('is-on'); if (k === 'H') cls.push('is-heavy');
            top = k === 'H' ? '<span class="c2-o" aria-hidden="true">🪨</span>' : `<span class="c2-o" aria-hidden="true">📦</span>${k !== '$' ? `<span class="c2-tag" aria-hidden="true">${k}</span>` : ''}`;
        } else if (o?.k === 'g') {
            const x = E().bigPair(s, s.bigs[o.n])[0], v = s.bigs[o.n] & 1;
            cls.push('is-big', v ? (i === x ? 'is-big-t' : 'is-big-b') : (i === x ? 'is-big-l' : 'is-big-r'));
            if (s.map[i] === '.') cls.push('is-on');
            top = i === x ? '<span class="c2-o" aria-hidden="true">🗄️</span>' : '';
        } else if (E().keyHere(s, i)) { cls.push('is-key', DOOR_COLORS[s.keyAt[i]]); top = `<span class="c2-o" aria-hidden="true">🔑</span><span class="c2-num" aria-hidden="true">${s.keyAt[i]}</span>`; }
        if (view.hintCell === i) cls.push('is-hint');
        return `<button type="button" class="${cls.join(' ')}" data-r="${r}" data-c="${c}" data-i="${i}" aria-label="${esc(labelOf(s, i, o))}" tabindex="-1">${deco}${top}</button>`;
    }
    /**
     * la grille → HTML. p : une partie (start) ou {s, seen} ; opts : {cell (px), bump, label}
     * La salle sans lumière : les cases hors de vue sont noires, celles déjà vues grises (sans les objets).
     */
    function boardHtml(p, opts = {}) {
        const s = p.s, dark = s.dark || 0;
        const view = {dark, vis: dark ? E().visible(s, dark) : new Set(), seen: new Set(p.seen || []), gateOpen: E().plateHeld(s), hintCell: opts.hintCell};
        const cell = opts.cell || 40;
        return `<div class="c2-board ${opts.bump ? 'is-bump' : ''} ${dark ? 'is-night' : ''}" style="--w:${s.w};--cell:${cell}px" role="grid" aria-label="${esc(opts.label || i18n('Les archives'))}" tabindex="0">${Array.from({length: s.w * s.h}, (_, i) => cellHtml(s, i, view)).join('')}</div>`;
    }
    /** la taille d'une case selon la place (comme la partie 1) */
    const cellFor = (host, s) => { const wrapW = Math.min(560, ((host && host.clientWidth) || 600) - (typeof window !== 'undefined' && window.innerWidth < 900 ? 40 : 360)); return Math.max(22, Math.min(52, Math.floor(Math.max(220, wrapW) / s.w))); };
    function renderBoard(host, p, opts = {}) {
        if (!host) return null;
        host.innerHTML = `<div class="c2-scroll">${boardHtml(p, {cell: cellFor(host, p.s), ...opts})}</div>`;
        return host.querySelector('.c2-board');
    }
    /** les compteurs et boutons propres à la partie 2 : 👥, 🛒, ⏱️ */
    function hudHtml(p) {
        const s = p.s, out = [];
        if (s.ps.length > 1) out.push(`<button type="button" class="button small secondary c2-swap" data-c2-swap title="${esc(i18n('Tab ou X'))}">👥 ${esc(i18n('Changer d’archiviste'))} <small>(${s.a + 1})</small></button>`);
        if (s.pullsMax) out.push(`<button type="button" class="button small ${p.pull ? '' : 'secondary'} c2-pull" data-c2-pull aria-pressed="${!!p.pull}" ${s.pl > 0 ? '' : 'disabled'} title="${esc(i18n('Maj + flèche tire aussi'))}">🛒 ${esc(i18n('Tirer'))} <b>${s.pl}</b> <small>/ ${s.pullsMax}</small></button>`);
        if (s.maxPushes) out.push(`<span class="c2-count ${s.pushes > s.maxPushes ? 'is-over' : s.pushes === s.maxPushes ? 'is-full' : ''}" role="status">⏱️ ${esc(i18n('Poussées : {n} / {max}', {n: s.pushes, max: s.maxPushes}))}</span>`);
        if (s.keys) out.push(`<span class="c2-keys">🔑 ${[1, 2, 3].filter(n => s.keys & (1 << n)).map(n => `<b class="${DOOR_COLORS[n]}">${n}</b>`).join(' ')}</span>`);
        return out.length ? `<div class="c2-hud">${out.join('')}</div>` : '';
    }
    /** la règle d'un mécanisme (pour le « ? ») */
    function rulesHtml(mech) {
        const m = MECH[mech]; if (!m) return '';
        return `<div class="c2-rule"><p class="c2-rule-t">${m.icon} <b>${esc(i18n(m.name, {ctx: 'cartons2'}))}</b></p><p>${i18n(m.rule)}</p></div>`;
    }
    /** les règles d'un chapitre, ou de toute la partie 2 (n absent) */
    function chapterRulesHtml(n) {
        const ch = chapters().find(c => c.n === Number(n));
        const list = ch ? ch.mech : MECH_ORDER;
        return `<p>${i18n('Les règles de la partie 1 restent : on pousse les cartons, un seul à la fois, et on gagne quand <b>chaque emplacement</b> porte un carton qui lui va (s’il reste des cartons en trop, ce n’est pas grave).')}</p>${list.map(rulesHtml).join('')}
            <p>${i18n('💡 donne le prochain pas d’une solution. ↶ (⌘Z) annule un pas, ↺ recommence le niveau.')}</p>`;
    }
    /** les règles d'un niveau : celles de ses mécanismes (dans les grands mélanges, chaque niveau a les siens) */
    function levelRulesHtml(id) {
        const lv = level(id); if (!lv) return chapterRulesHtml();
        return `<p>${i18n('Les règles de la partie 1 restent : on pousse les cartons, un seul à la fois, et on gagne quand <b>chaque emplacement</b> porte un carton qui lui va (s’il reste des cartons en trop, ce n’est pas grave).')}</p>${mechsOf(lv).map(rulesHtml).join('')}
            <p>${i18n('💡 donne le prochain pas d’une solution. ↶ (⌘Z) annule un pas, ↺ recommence le niveau.')}</p>`;
    }
    /** la petite bulle du premier niveau d'un chapitre (rien pour les autres niveaux) ; dans les grands mélanges (21 à 23),
     *  une ligne à chaque niveau : les mécanismes de cette salle */
    function tipHtml(p) {
        const lv = level(p.lv); if (!lv) return '';
        if (lv.mix) return `<div class="c2-tip c2-tip-mix" role="note"><p><b>${esc(i18n('Dans cette salle :'))}</b> ${mechsOf(lv).map(m => `<span class="c2-mech">${MECH[m].icon} ${esc(i18n(MECH[m].name, {ctx: 'cartons2'}))}</span>`).join(' ')}</p></div>`;
        if (rankOf(lv.id) !== 1) return '';
        return `<div class="c2-tip" role="note">${mechsOf(lv).map(m => `<p>${MECH[m].icon} <b>${esc(i18n(MECH[m].name, {ctx: 'cartons2'}))}</b> · ${esc(i18n(MECH[m].tip))}</p>`).join('')}</div>`;
    }
    const chapterName = c => `${c.icon} ${i18n(c.name, {ctx: 'cartons2'})}`;

    /* ═════════ une partie complète (à appeler depuis l'écran du Pousse-cartons) ═════════ */
    /**
     * g : la partie gardée par les Jeux de la famille ; g.p2 : la partie 2 en cours (créée si besoin, niveau g.cfg.level2 ou le premier) ;
     * api : celle des Jeux de la famille (esc, save, sub, sidebar, plural, signal, onCleanup). opts : {onPart1: () => …} pour revenir à la partie 1,
     * {onPart3: () => …} pour passer à la partie 3 (le bouton « Partie 3 · 5 492 »).
     */
    function mount(host, g, api, opts = {}) {
        const Pl = P(); if (!Pl || !E()) return;
        const cu = opts.custom || null; // 🛠 un niveau de l'atelier : pas besoin des 6 348 salles
        if (cu) CUSTOM.set(cu.lv.id, cu.lv);
        if (!cu && !loaded()) { // le premier passage : on charge les niveaux, puis on remonte
            host.innerHTML = `<p class="goose-status jf-big c2-loading" role="status">⏳ ${esc(i18n('On prépare les salles spéciales…'))}</p>`;
            ensure().then(ok => {
                if (api.signal?.aborted) return;
                if (ok) { mount(host, g, api, opts); return; }
                host.innerHTML = `<p class="goose-status jf-big" role="alert">${esc(i18n('Les salles spéciales n’ont pas pu se charger : recharge la page.'))}</p>${opts.onPart1 ? `<p><button type="button" class="button small secondary" data-c2-part1>📦 ${esc(i18n('Partie 1 · Classique'))}</button></p>` : ''}`;
                host.querySelector('[data-c2-part1]')?.addEventListener('click', () => opts.onPart1(), {signal: api.signal});
            });
            return;
        }
        const c = g.cfg || {};
        if (cu ? !g.p2 || g.p2.lv !== cu.lv.id : !g.p2 || !level(g.p2.lv)) g.p2 = start(cu ? cu.lv.id : cleanId(c.level2));
        const rk = id => (cu ? cu.key : recordKey(id));
        // 🛠 les pas joués (pour l'atelier : la preuve du niveau), suivis comme l'historique ↶
        const track = a => { if (!cu) return; g.pst = [...(g.pst || []), g.path || ''].slice(-400); g.path = a === null ? '' : (g.path || '') + a; };
        const untrack = () => { if (cu) g.path = (g.pst || []).pop() || ''; };
        g.finished = !!g.p2.finished; // la barre (chrono, « PARTIE TERMINÉE ») suit le niveau de la partie 2
        if (g.hintsLeft == null) g.hintsLeft = c.hints ?? 3;
        let hintA = null, msg = '', bump = false, view = level(g.p2.lv).ch, page = Math.floor((rankOf(g.p2.lv) - 1) / PAGE);
        /** la page qui montre le niveau en cours (si on regarde son chapitre), sinon la première */
        const pageFor = n => (n === level(p().lv).ch ? Math.floor((rankOf(p().lv) - 1) / PAGE) : 0);
        const p = () => g.p2, S = () => p().s;
        const sh = Pl.shell(host, g, api, {
            game: 'cartons', title: 'Pousse-cartons des archives', rulesHtml: () => levelRulesHtml(p().lv),
            canUndo: () => (p().hist || []).length > 0, hints: () => (c.hints < 0 ? Infinity : c.hints ? g.hintsLeft : null), onUndo: doUndo, onHint: giveHint,
            onPause: () => { api.save(); draw(); },
            keys: e => { if (sh.paused) return false; const a = keyToAction(e, p()); if (!a) return false; e.preventDefault(); go(a); return true; },
        });
        const solved = id => (Pl.records.get('cartons', recordKey(id))?.w || 0) > 0;
        function go(a, quiet) {
            if (p().finished || sh.paused) return false;
            const r = act(p(), a);
            if (!r.moved) { if (!quiet) { bump = true; draw(); } return false; }
            track(a); hintA = null; msg = '';
            if (a === a.toUpperCase() && a !== 'x' && p().pull && !(S().pl > 0)) p().pull = false;
            if (p().over) msg = i18n('Trop de poussées : ↶ annule un pas, ↺ recommence le niveau.');
            if (p().finished) win();
            if (!quiet) { api.save(); draw(); }
            return true;
        }
        function walkTo(i) {
            if (p().finished || sh.paused) return;
            const s = S(), me = s.ps[s.a], pr = Math.floor(me / s.w), pc = me % s.w, r = Math.floor(i / s.w), cc = i % s.w;
            const o = E().who(s, i);
            if (o && o.k === 'p' && o.n !== s.a) { go('x'); return; } // un clic sur l'autre archiviste : on le prend
            if (Math.abs(pr - r) + Math.abs(pc - cc) === 1) { go(r < pr ? 'u' : r > pr ? 'd' : cc < pc ? 'l' : 'r'); return; }
            const path = E().walk(s, i); if (!path) { bump = true; draw(); return; }
            for (const d of path) if (!go(d, true)) break;
            api.save(); draw();
        }
        function win() {
            sh.settle(); g.finished = true; const n = S().moves, lv = level(p().lv);
            g.status = cu ? i18n('« {name} » réussi en {moves}', {name: cu.name, moves: api.plural(n, 'coup')}) : i18n('Niveau {n} réussi en {moves}', {n: `${lv.ch}-${rankOf(lv.id)}`, moves: api.plural(n, 'coup')});
            const rec = Pl.records.add('cartons', rk(lv.id), 'w', {v: n, label: api.plural(n, 'coup'), low: true}, {g, id: rk(lv.id)});
            msg = rec.newBest && rec.rec.w > 1 ? i18n('🏆 Nouveau record pour ce niveau : {n} pas !', {n}) : '';
            cu?.onWin?.({moves: n, pushes: S().pushes + S().pulls, path: g.path || ''});
            api.sidebar?.();
        }
        function doUndo() { if (!undo(p())) return; untrack(); g.finished = !!p().finished; g.undos = (g.undos || 0) + 1; hintA = null; msg = ''; g.status = i18n('Partie en cours'); api.save(); api.sidebar?.(); draw(); }
        function setLevel(id) { sh.settle(); g.p2 = start(id); g.finished = false; view = level(g.p2.lv).ch; page = pageFor(view); hintA = null; msg = ''; g.ms = 0; g._rec = {}; g.status = i18n('Partie en cours'); api.save(); api.sidebar?.(); draw(); }
        function doRestart() { if (!restart(p())) return; track(null); g.finished = !!p().finished; hintA = null; msg = ''; api.save(); draw(); }
        function giveHint() {
            if (p().finished || !(c.hints < 0 || g.hintsLeft > 0)) return;
            const h = hint(p());
            if (!h.a) { msg = h.text; draw(); return; }
            hintA = h.a; msg = ''; if (!(c.hints < 0)) g.hintsLeft--; api.save(); draw();
        }
        function draw() {
            const s = S(), lv = level(p().lv), gl = E().goals(s);
            const done = gl.filter(({i, need}) => { const o = E().who(s, i); if (!o || o.k === 'p') return false; if (o.k === 'g') return need === '$'; const k = E().KINDS[s.boxes[o.n] & 7]; return need === '$' ? k === '$' || k === 'H' : k === need; }).length;
            const total = gl.length, ch = chapters().find(x => x.n === lv.ch), rank = rankOf(lv.id);
            api.sub?.(cu ? cu.sub : [i18n('Partie 2 · Salles spéciales'), `${ch ? chapterName(ch) : ''}`, i18n('Niveau {n} sur {total}', {n: rank, total: levelsOfChapter(lv.ch).length})].join(' · '));
            const best = Pl.records.get('cartons', rk(lv.id))?.best?.v || 0;
            const status = p().finished ? `🎉 ${esc(i18n('Tous les cartons sont rangés !'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('{done} sur {total} emplacements remplis', {done, total}));
            host.innerHTML = `${sh.bar([{name: c.players?.[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players?.[0]?.color, on: !p().finished, score: s.moves, extra: best ? `<small>${esc(i18n('record {n}', {n: best}))}</small>` : ''}])}
              <div class="goose-game-layout jdf c2"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                ${tipHtml(p())}
                ${hudHtml(p())}
                <div class="c2-scroll ${sh.paused ? 'jp-hide' : ''}">${boardHtml(p(), {cell: cellFor(host, s), bump})}</div>
                <div class="jdf-pad c2-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Marcher'))}">${['u', 'l', 'd', 'r'].map(d => `<button type="button" class="button small secondary ${hintA && hintA.toLowerCase() === d ? 'is-hint' : ''}" data-c2-dir="${d}" aria-label="${esc(i18n({u: 'Vers le haut', d: 'Vers le bas', l: 'Vers la gauche', r: 'Vers la droite'}[d]))}" ${p().finished ? 'disabled' : ''}>${ARROW[d]}</button>`).join('')}</div></div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                  ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                  ${hintA && !p().finished ? `<p class="jpy-hint">💡 ${esc(stepText(hintA))}</p>` : ''}
                  <p class="jf-small">${esc(i18n('{n} pas · {p} poussées', {n: s.moves, p: s.pushes}))}${s.pulls ? ` · ${esc(i18n('{n} tirages', {n: s.pulls}))}` : ''}</p>
                  <div class="jdf-acts">${!cu && p().finished && nextId(lv.id) ? `<button type="button" class="button small" data-c2-next>${esc(i18n('Niveau suivant'))} ▶</button>` : ''}<button type="button" class="button small secondary" data-c2-restart ${s.moves || s.pulls ? '' : 'disabled'}>↺ ${esc(i18n('Recommencer le niveau'))}</button>${cu ? `<button type="button" class="button small secondary" data-c2-back>${esc(cu.backLabel)}</button>` : ''}${!cu && opts.onPart1 ? `<button type="button" class="button small secondary" data-c2-part1>📦 ${esc(i18n('Partie 1 · Classique'))}</button>` : ''}${!cu && opts.onPart3 ? `<button type="button" class="button small secondary" data-c2-part3>📦 ${esc(i18n('Partie 3 · {n}', {n: '2 450'}))}</button>` : ''}</div>
                  ${cu ? '' : chaptersHtml(view, solved)}
                  ${cu ? '' : levelsHtml(view, lv.id, solved, page)}
                  ${Pl.records.html('cartons', rk(lv.id), cu ? cu.name : i18n('Niveau {n}', {n: `${lv.ch}-${rank}`}))}
                  <p class="muted jf-small">${esc(i18n('Flèches, glisser du doigt ou clic sur une case. Maj + flèche tire (🛒), Tab change d’archiviste (👥). ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
            sh.bind(); bump = false;
            const sig = {signal: api.signal}, board = host.querySelector('.c2-board');
            host.querySelectorAll('[data-c2-dir]').forEach(b => b.addEventListener('click', () => go(p().pull && S().pl > 0 ? b.dataset.c2Dir.toUpperCase() : b.dataset.c2Dir), sig));
            host.querySelectorAll('[data-c2-lv]').forEach(b => b.addEventListener('click', () => setLevel(b.dataset.c2Lv), sig));
            host.querySelectorAll('[data-c2-page]').forEach(b => b.addEventListener('click', () => { page = Number(b.dataset.c2Page); draw(); host.querySelector(`[data-c2-page="${page}"]`)?.focus(); }, sig));
            host.querySelectorAll('[data-c2-ch]').forEach(b => b.addEventListener('click', () => { view = Number(b.dataset.c2Ch); page = pageFor(view); draw(); host.querySelector(`[data-c2-ch="${view}"]`)?.focus(); }, sig));
            host.querySelector('[data-c2-next]')?.addEventListener('click', () => setLevel(nextId(lv.id)), sig);
            host.querySelector('[data-c2-restart]')?.addEventListener('click', doRestart, sig);
            host.querySelector('[data-c2-back]')?.addEventListener('click', () => cu.onBack?.(), sig);
            host.querySelector('[data-c2-swap]')?.addEventListener('click', () => go('x'), sig);
            host.querySelector('[data-c2-pull]')?.addEventListener('click', () => { p().pull = !p().pull; draw(); }, sig);
            host.querySelector('[data-c2-part1]')?.addEventListener('click', () => opts.onPart1(), sig);
            host.querySelector('[data-c2-part3]')?.addEventListener('click', () => opts.onPart3(), sig);
            let st = null, moved = false;
            board?.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b && !moved) walkTo(Number(b.dataset.i)); }, sig);
            board?.addEventListener('pointerdown', e => { st = {x: e.clientX, y: e.clientY}; moved = false; }, sig);
            board?.addEventListener('pointerup', e => { if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; st = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; moved = true; setTimeout(() => { moved = false; }, 0); const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'); go(p().pull && S().pl > 0 ? d.toUpperCase() : d); }, sig);
        }
        api.onCleanup?.(() => { sh.settle(); sh.stop(); api.save(); });
        draw();
    }
    /** les onglets des chapitres (avec le nombre de niveaux réussis) */
    function chaptersHtml(view, solved = () => false) {
        return `<p class="jf-lab jf-small">${esc(i18n('Les chapitres'))}</p><div class="jdf-lvls c2-chs" role="group" aria-label="${esc(i18n('Les chapitres'))}">${chapters().map(c => {
            const L = levelsOfChapter(c.n), n = L.filter(l => solved(l.id)).length, on = c.n === view;
            return `<button type="button" class="${on ? 'is-active' : ''} ${n === L.length && n ? 'is-done' : ''}" data-c2-ch="${c.n}" aria-pressed="${on}" title="${esc(`${chapterName(c)} : ${i18n('{n} réussis sur {total}', {n, total: L.length})}`)}"><span aria-hidden="true">${c.icon}</span> ${c.n}</button>`;
        }).join('')}</div><p class="jf-small c2-chname">${esc((() => { const c = chapters().find(x => x.n === view); return c ? chapterName(c) : ''; })())}</p>`;
    }
    /** les niveaux d'un chapitre : par pages de 20 (« 1–20 · 21–40… », ✓ quand toute la page est réussie) */
    function levelsHtml(view, cur, solved = () => false, page = 0) {
        const L = levelsOfChapter(view), pg = pagesOf(view), [a, b] = pg[Math.max(0, Math.min(pg.length - 1, page))] || [0, L.length - 1];
        const span = (x, y) => `${x + 1}–${y + 1}`;
        const tabs = pg.length > 1 ? `<div class="jdf-lvls jso-tabs jso-pages c2-pages" role="group" aria-label="${esc(i18n('Les pages du chapitre'))}">${pg.map(([x, y], k) => {
            let n = 0; for (let i = x; i <= y; i++) if (solved(L[i].id)) n++;
            const on = x === a;
            return `<button type="button" class="${on ? 'is-active' : ''} ${n === y - x + 1 ? 'is-done' : ''}" data-c2-page="${k}" aria-pressed="${on}" title="${esc(i18n('Niveaux {range} : {n} réussis sur {total}', {range: span(x, y), n, total: y - x + 1}))}">${span(x, y)}${n === y - x + 1 ? ' ✓' : ''}</button>`;
        }).join('')}</div>` : '';
        return `${tabs}<div class="jdf-lvls" role="group" aria-label="${esc(i18n('Les niveaux'))}">${L.slice(a, b + 1).map((l, j) => [l, a + j]).map(([l, k]) => `<button type="button" class="${l.id === cur ? 'is-active' : ''} ${solved(l.id) ? 'is-done' : ''}" data-c2-lv="${esc(l.id)}" aria-pressed="${l.id === cur}" title="${esc(solved(l.id) ? i18n('Niveau {n} : réussi', {n: k + 1}) : i18n('Niveau {n}', {n: k + 1}))}">${k + 1}${solved(l.id) ? '✓' : ''}</button>`).join('')}</div>`;
    }

    window.LCNDA_CARTONS2_UI = {
        MECH, MECH_ORDER, PAGE, chapters, levelsOfChapter, pagesOf, level, first, cleanId, recordKey, rankOf, nextId, loaded, ensure,
        start, act, undo, restart, look, hint, stepText, keyToAction,
        cellHtml, boardHtml, renderBoard, hudHtml, rulesHtml, chapterRulesHtml, levelRulesHtml, tipHtml, chaptersHtml, levelsHtml, mount,
    };
})();
