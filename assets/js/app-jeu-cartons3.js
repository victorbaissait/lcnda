/* LCNDA — 📦 Pousse-cartons des archives, partie 3 « Les réserves en mouvement » : l'écran (dessin des cases, compteurs, règles).
 * Moteur : app-jeu-cartons3-moteur.js (window.LCNDA_CARTONS3) ; niveaux : app-jeu-cartons3-niveaux.js, chargé à la demande
 * (groupe « cartons3 » de app-a-la-demande.js : ensure() → Promise<bool>, au premier passage en partie 3 ; loaded() → bool).
 * Comme la partie 2, ce fichier expose window.LCNDA_CARTONS3_UI, branché dans app-jeu-defis.js :
 *   - chapters() / levelsOfChapter(n) / level(id) / first() : les 19 chapitres, dans l'ordre de l'écran (… 16, 18, 19, puis 17 « Le dernier
 *     inventaire ») et leurs niveaux (du plus facile au plus dur) ; chNum(n) : le numéro affiché (la place dans la liste) ;
 *   - start(id) : une partie {lv, d (l'état sans le décor, en JSON), hist, finished, lost, at, last} ; act / undo / restart ;
 *   - boardHtml / hudHtml / legendHtml / tipHtml / lostHtml / homeHtml : le dessin ; rulesHtml / levelRulesHtml : le « ? » ;
 *   - hint(p) : le conseil (la solution enregistrée, sinon un résolveur borné) ; keyToAction(e) : les flèches ;
 *   - recordKey(id) → `p3:${id}` ; numéros d'affichage après les parties 1 et 2 (NUM_BASE = 560 + le nombre de niveaux de la partie 2) ;
 *   - mount(host, g, api, {onPart1, onPart2}) : une partie complète (barre Pl.shell : ↶ et ⌘Z, 💡, ?, pause) ;
 *     🛠 Atelier de niveaux (app-jeu-atelier-niveaux.js) : mount(host, g, api, {custom: {lv, key, name, sub, backLabel, onBack, onWin}})
 *     joue un niveau fait par l'utilisateur (id « u-… », gardé à part dans CUSTOM) : sans accueil, chapitres ni « Niveau suivant »,
 *     record « key », onWin({moves, pushes, path}) à la victoire.
 * Une défaite (carton cassé, carton noyé, vu par le gardien) s'affiche dans la page, avec ↶ Annuler : jamais de confirm() ni de prompt().
 * Rien n'est écrit dans la base : la partie se garde dans ce navigateur, comme les autres jeux.
 */
(() => {
    'use strict';
    const E = () => window.LCNDA_CARTONS3, P = () => window.LCNDA_JEUX_PLATEAU;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ARROW = {u: '↑', d: '↓', l: '←', r: '→'};
    const MIRROR = {u: 'u', d: 'd', l: 'r', r: 'l'};
    const DIR_TXT = {u: 'vers le haut', d: 'vers le bas', l: 'vers la gauche', r: 'vers la droite'};
    const KEYS = {ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd'};
    const CTX = {ctx: 'cartons3'};

    /* ═════════ les huit mécanismes ═════════ */
    const MECH = {
        chrono: {icon: '📅', name: 'Le classement chronologique', short: 'Classement chronologique',
            rule: 'Chaque carton daté porte une année. Une <b>étagère</b> refuse un carton tant qu’un carton <b>plus ancien</b> n’est pas rangé (sur n’importe quelle étagère) : le carton refusé s’arrête devant, comme devant un mur. On ne peut pas non plus retirer un carton rangé si un carton plus récent est déjà rangé.',
            tip: 'On range du plus ancien au plus récent : une étagère refuse un carton tant qu’un carton plus ancien n’est pas rangé.'},
        fusion: {icon: '🗂️', name: 'La fusion des dossiers', short: 'Fusion de dossiers',
            rule: 'Pousse un <b>petit dossier</b> contre un autre : les deux fusionnent en un seul carton, sur la case de celui qui ne bougeait pas. Un petit dossier seul ne compte pas sur une étagère. Il y a parfois un dossier de trop : choisis bien lesquels réunir.',
            tip: 'Pousse un petit dossier contre un autre : ils deviennent un seul carton, là où était celui qui ne bougeait pas.'},
        tapis: {icon: '🛤️', name: 'Les tapis roulants', short: 'Tapis roulant',
            rule: 'Après chaque pas, ce qui est posé sur un <b>tapis roulant</b> avance d’une case dans le sens de la flèche, si la case est libre : les cartons d’abord, puis toi, puis ton reflet. Tu peux marcher sur un tapis dans tous les sens ; il t’emporte ensuite d’une case.',
            tip: 'À chaque pas, le tapis avance d’une case et emporte ce qui est posé dessus, toi compris.'},
        tourniquet: {icon: '🔄', name: 'Les tourniquets', short: 'Tourniquet',
            rule: 'Marche contre un <b>bras</b> de côté : tout le tourniquet fait un quart de tour autour de son pivot, et tu prends la place du bras. Chaque bras doit avoir la place de passer : la case du coin et la case d’arrivée doivent être libres. Un carton ne pousse pas un bras.',
            tip: 'Pousse un bras de côté : le tourniquet fait un quart de tour, s’il a la place de tourner.'},
        fragile: {icon: '🥚', name: 'Les cartons fragiles', short: 'Carton fragile',
            rule: 'Le <b>carton fragile</b> se pousse et glisse sur le parquet ciré comme un carton. Il casse s’il s’arrête sur le ciré contre un mur (ou un pilier, ou l’eau), ou s’il avance de plus de 3 cases d’une seule poussée. Un autre carton, toi ou ton reflet l’arrêtent en douceur.',
            tip: 'Le carton fragile casse s’il cogne un mur sur le ciré ou s’il glisse plus de 3 cases : arrête-le contre un carton.'},
        fuite: {icon: '💧', name: 'La fuite d’eau', short: 'Fuite d’eau',
            rule: 'Le compteur dit dans combien de pas la <b>zone inondable</b> sera sous l’eau. À ce moment, un carton encore dans la zone est noyé : c’est perdu. Ensuite, aucun carton n’y entre plus, mais toi, tu peux y marcher.',
            tip: 'La zone bleue sera inondée au bout du nombre de pas affiché : sors-en les cartons avant.'},
        gardien: {icon: '🔦', name: 'Le gardien de nuit', short: 'Gardien de nuit',
            rule: 'Le <b>gardien de nuit</b> fait toujours la même ronde (en pointillés), d’une case à chaque pas que tu fais ; sa prochaine case est encadrée de rouge. Ne sois jamais sur sa case, ni toi ni ton reflet. Si un carton ou un bras lui barre la route, il attend.',
            tip: 'Le gardien fait toujours la même ronde, un pas quand tu en fais un : ne te trouve jamais sur son chemin.'},
        reflet: {icon: '🪞', name: 'Le reflet', short: 'Reflet',
            rule: 'Ton <b>reflet</b> fait le même pas que toi, en miroir : quand tu vas à gauche, il va à droite ; en haut et en bas, il te suit. Il pousse les cartons et fait tourner les tourniquets comme toi. S’il est bloqué, il reste sur place.',
            tip: 'Ton reflet fait les mêmes pas que toi, en miroir : quand tu vas à gauche, il va à droite.'},
    };
    const MECH_ORDER = ['chrono', 'fusion', 'tapis', 'tourniquet', 'fragile', 'fuite', 'gardien', 'reflet'];
    const TOTAL_TXT = '5 492'; // le nombre de niveaux de la partie 3 (le fichier des niveaux est chargé à la demande)

    /* ═════════ les chapitres et les niveaux ═════════ */
    const chapters = () => (E()?.CHAPTERS || []).map(c => ({...c, title: i18n(c.name, CTX)}));
    const loaded = () => !!(E() && E().LEVELS);
    const levelsOfChapter = n => (E()?.byCh?.get(Number(n)) || []);
    const CUSTOM = new Map(); // 🛠 les niveaux de l'atelier en cours de jeu (id « u-… ») : lus avant ceux du jeu
    const level = id => CUSTOM.get(id) || (E()?.byId ? E().byId.get(id) || null : null);
    const FIRST = 'p3-c01-001', ID_RE = /^p3-c\d\d-\d{3}$/;
    const first = () => (E()?.LEVELS || [])[0]?.id || FIRST;
    /** un identifiant valable ; avant le chargement des niveaux, on garde un identifiant bien formé (il sera vérifié au départ) */
    const cleanId = id => (CUSTOM.has(id) ? id : loaded() ? (level(id) ? id : first()) : ID_RE.test(String(id || '')) ? String(id) : FIRST);
    let loading = null;
    /** les niveaux (≈ 5 200) se chargent à la demande, une seule fois : → Promise<bool> */
    function ensure() {
        if (loaded()) return Promise.resolve(true);
        const LZ = window.LCNDA_LAZY;
        if (!LZ || !(LZ.files?.('cartons3') || []).length) return Promise.resolve(false);
        if (!loading) loading = LZ.load('cartons3').then(ok => { loading = null; return !!ok && loaded(); }, () => { loading = null; return false; });
        return loading;
    }
    const PAGE = 20;
    const pagesOf = n => { const N = levelsOfChapter(n).length, out = []; for (let a = 0; a < N; a += PAGE) out.push([a, Math.min(N, a + PAGE) - 1]); return out; };
    const recordKey = id => `p3:${id}`;
    const rankOf = id => { const lv = level(id); return lv ? lv.rank : 0; };
    const nextId = id => { const L = E()?.LEVELS || [], k = L.findIndex(l => l.id === id); return k >= 0 && k < L.length - 1 ? L[k + 1].id : ''; };
    const mechsOf = lv => (lv?.mech || []).filter(m => MECH[m]);
    const chapterName = c => `${c.icon} ${i18n(c.name, CTX)}`;
    /** le numéro du chapitre à l'écran : sa place dans la liste (les chapitres 18 et 19, ajoutés plus tard, passent avant 17 « Le
     *  dernier inventaire », qui reste le dernier) ; c.n reste dans les identifiants (« p3-c18-… ») et les attributs data-… */
    const chNum = n => { const k = (E()?.CHAPTERS || []).findIndex(c => c.n === Number(n)); return k >= 0 ? k + 1 : Number(n); };

    /* ═════════ une partie ═════════ */
    const statics = new Map();
    /** le décor d'un niveau (calculé une fois) */
    const staticOf = lv => { if (!statics.has(lv.id)) statics.set(lv.id, E().parse(lv).S); return statics.get(lv.id); };
    const stOf = p => E().withS(p.d, staticOf(level(p.lv)));
    function start(id) {
        if (!loaded() && !CUSTOM.has(id)) return null;
        const lv = level(cleanId(id)); if (!lv) return null;
        return {lv: lv.id, d: E().dyn(E().parse(lv)), hist: [], finished: false, lost: '', at: -1, last: ''};
    }
    const snap = p => JSON.stringify({d: p.d, lost: p.lost, at: p.at, last: p.last, finished: p.finished});
    /** jouer un pas → le résultat du moteur ({moved, won, lost…}) ; rien après une défaite ou une victoire */
    function act(p, a) {
        if (!p || p.finished || p.lost || !KEYS_OK.has(a)) return {moved: false};
        const r = E().move(stOf(p), a);
        if (!r.moved) return r;
        p.hist = [...(p.hist || []), snap(p)].slice(-500);
        p.d = E().dyn(r.s); p.last = a;
        if (r.lost) { p.lost = r.lost; p.at = r.lost === 'casse' ? r.info.broke ?? -1 : r.lost === 'gardien' ? (r.info.caught ?? E().guardAt(r.s)) : -1; }
        else if (r.won) p.finished = true;
        return r;
    }
    const KEYS_OK = new Set(['u', 'd', 'l', 'r']);
    function undo(p) { const prev = (p.hist || []).pop(); if (!prev) return false; const o = JSON.parse(prev); Object.assign(p, o); return true; }
    function restart(p) { if (!p.d.moves && !p.lost) return false; const before = snap(p), q = start(p.lv); Object.assign(p, {d: q.d, finished: false, lost: '', at: -1, last: ''}); p.hist = [...(p.hist || []), before].slice(-500); return true; }
    const stepText = a => i18n('Essaie {dir}.', {dir: `${ARROW[a]} ${i18n(DIR_TXT[a])}`});
    /** le conseil → {a, text} ou {text} */
    function hint(p, opts) {
        if (p.lost) return {text: i18n('Annule le dernier pas (↶) ou recommence le niveau.')};
        const r = E().hint(stOf(p), level(p.lv), opts || {max: 150000, ms: 700});
        if (r.a) return {a: r.a, text: stepText(r.a)};
        if (r.a === '') return {text: i18n('Tous les cartons sont rangés !')};
        if (r.none) return {text: i18n('Plus de solution d’ici : ↶ annule un pas, ↺ recommence le niveau.')};
        return {text: i18n('Je ne trouve pas de suite depuis ici : ↶ annule ou ↺ recommence.')};
    }
    function keyToAction(e) { if (!e || e.ctrlKey || e.metaKey || e.altKey) return ''; return KEYS[e.key] || ''; }

    /* ═════════ le dessin ═════════ */
    const BELT_ARR = {0: '⇡', 1: '⇣', 2: '⇠', 3: '⇢'}, BELT_CH = {0: 'H', 1: 'B', 2: 'G', 3: 'D'};
    function labelOf(s, i, o, lv) {
        const S = s.S;
        if (o === 1000) return i18n('L’archiviste');
        if (o === 1001) return i18n('Ton reflet');
        if (o === 1002) return i18n('Le gardien de nuit');
        if (o === 1003) return i18n('Un bras de tourniquet');
        if (o >= 0) {
            const k = s.boxes[o] & 7;
            if (k === 2) return i18n('Un petit dossier');
            if (k === 1) return i18n('Un carton fragile');
            if (k >= 3) return i18n('Un carton daté de {y}', {y: (lv.ans || [])[k - 3] || '?'});
            return S.goal[i] ? i18n('Un carton rangé') : i18n('Un carton');
        }
        if (S.goal[i]) return i18n('Une étagère');
        if (S.belt[i] >= 0) return i18n('Un tapis roulant {dir}', {dir: i18n(DIR_TXT['udlr'[S.belt[i]]])});
        if (S.water[i]) return E().flooded(s) ? i18n('De l’eau') : i18n('La zone inondable');
        if (S.ice[i]) return i18n('Du parquet ciré');
        return i18n('Case libre');
    }
    /** la grille → HTML. p : une partie ; opts : {cell (px), bump, hintCell} */
    function boardHtml(p, opts = {}) {
        const lv = level(p.lv), s = stOf(p), S = s.S, w = S.w, h = S.h, occ = E().occOf(s), cell = opts.cell || 40;
        const route = S.route, link = new Map();
        const side = (a, b) => (b === a - w ? 'u' : b === a + w ? 'd' : b === a - 1 ? 'l' : 'r');
        route.forEach((c, k) => { const n = route[(k + 1) % route.length]; for (const [x, y] of [[c, n], [n, c]]) { if (!link.has(x)) link.set(x, new Set()); link.get(x).add(side(x, y)); } });
        const gNext = route.length ? route[(s.g + 1) % route.length] : -1;
        const pivotOf = new Map(); S.pivots.forEach(c => { for (const [d, j] of [['u', c - w], ['d', c + w], ['l', c - 1], ['r', c + 1]]) pivotOf.set(j, d); });
        const wet = E().flooded(s), drowned = p.lost === 'eau';
        let html = '';
        for (let i = 0; i < w * h; i++) {
            const ch = S.map[i];
            if (ch === '#') { html += '<i class="c2-c is-wall" aria-hidden="true"></i>'; continue; }
            if (ch === '-' || S.wall[i]) { html += '<i class="c2-c is-out" aria-hidden="true"></i>'; continue; }
            const cls = ['c2-c']; let deco = '', top = '';
            if (S.goal[i]) cls.push('is-goal', 'c3-shelf');
            if (S.ice[i]) cls.push('is-ice');
            if (S.belt[i] >= 0) { cls.push('c3-belt', `c3-belt-${BELT_CH[S.belt[i]]}`); deco += `<span class="c3-barr" aria-hidden="true">${BELT_ARR[S.belt[i]]}</span>`; }
            if (S.water[i]) cls.push('c3-water', ...(wet ? ['is-flooded'] : []));
            if (S.pivot[i] >= 0) { html += `<i class="c2-c c3-pivot" aria-hidden="true"><span class="c3-pin">⟳</span></i>`; continue; }
            if (link.has(i)) { cls.push('c3-route'); for (const d of link.get(i)) deco += `<span class="c3-dot c3-dot-${d}" aria-hidden="true"></span>`; }
            if (i === gNext && !p.lost) cls.push('c3-gnext');
            const o = occ[i];
            if (o === 1000) { cls.push('is-me'); top = '<span class="c2-o" aria-hidden="true">🧑‍💼</span>'; }
            else if (o === 1001) { cls.push('c3-mirror'); top = '<span class="c2-o c3-flip" aria-hidden="true">🧑‍💼</span><span class="c3-rtag" aria-hidden="true">🪞</span>'; }
            else if (o === 1002) { cls.push('c3-guard'); top = '<span class="c2-o" aria-hidden="true">🔦</span>'; }
            else if (o === 1003) cls.push('c3-arm', `c3-arm-${pivotOf.get(i)}`);
            else if (o >= 0) {
                const k = s.boxes[o] & 7;
                cls.push('is-box'); if (S.goal[i] && k !== 2) cls.push('is-on');
                if (k === 2) { cls.push('c3-small'); top = '<span class="c2-o c3-folder" aria-hidden="true">📁</span>'; }
                else if (k === 1) { cls.push('c3-fragile'); top = '<span class="c2-o" aria-hidden="true">📦</span><span class="c3-ftag" aria-hidden="true">🍷</span>'; }
                else if (k >= 3) top = `<span class="c2-o" aria-hidden="true">📦</span><span class="c3-year" aria-hidden="true">${esc((lv.ans || [])[k - 3] || '?')}</span>`;
                else top = '<span class="c2-o" aria-hidden="true">📦</span>';
                if (drowned && S.water[i]) { cls.push('c3-lost'); top += '<span class="c3-boom" aria-hidden="true">🌊</span>'; }
            }
            if (p.lost && i === p.at) { cls.push('c3-lost'); top += `<span class="c3-boom" aria-hidden="true">${p.lost === 'casse' ? '💥' : '❗'}</span>`; }
            if (opts.hintCell === i) cls.push('is-hint');
            html += `<button type="button" class="${cls.join(' ')}" data-r="${Math.floor(i / w)}" data-c="${i % w}" data-i="${i}" aria-label="${esc(labelOf(s, i, o, lv))}" tabindex="-1">${deco}${top}</button>`;
        }
        return `<div class="c2-board c3-board ${opts.bump ? 'is-bump' : ''}" style="--w:${w};--cell:${cell}px" role="grid" aria-label="${esc(opts.label || i18n('Les réserves'))}" tabindex="0">${html}</div>`;
    }
    const cellFor = (host, S) => { const wrapW = Math.min(560, ((host && host.clientWidth) || 600) - (typeof window !== 'undefined' && window.innerWidth < 900 ? 24 : 360)); return Math.max(22, Math.min(52, Math.floor(Math.max(220, wrapW) / S.w))); };
    const pill = (txt, cls = '') => `<span class="c2-count ${cls}">${txt}</span>`;
    /** les compteurs propres à chaque mécanisme, puis les pas et les poussées */
    function hudHtml(p) {
        const lv = level(p.lv), s = stOf(p), S = s.S, ms = mechsOf(lv), out = [];
        if (ms.includes('chrono')) { const y = E().oldestLeft(s); out.push(pill(y ? `📅 ${esc(i18n('À ranger d’abord :'))} <b>${esc(y)}</b>` : `📅 ${esc(i18n('Tout est classé'))}`)); }
        if (ms.includes('fusion')) {
            const n0 = (lv.o.match(/p/g) || []).length, n = E().countKind(s, 2);
            out.push(pill(`📁 ${esc(i18n('Petits dossiers :'))} <b>${n}</b>`), pill(`🗂️ ${esc(i18n('Fusions :'))} <b>${(n0 - n) >> 1}</b>`));
        }
        if (ms.includes('tapis')) out.push(pill(`🛤️ ${esc(i18n('Les tapis avancent à chaque pas'))}`));
        if (ms.includes('tourniquet')) out.push(pill(`🔄 ${esc(i18n('Quarts de tour :'))} <b>${s.rots || 0}</b>`));
        if (ms.includes('fragile')) out.push(pill(`🍷 ${esc(i18n('Fragiles intacts :'))} <b>${E().countKind(s, 1) - (p.lost === 'casse' ? 1 : 0)}</b>`, p.lost === 'casse' ? 'is-over' : ''));
        if (ms.includes('fuite')) { const left = S.eau - s.t; out.push(pill(left > 0 ? `💧 ${esc(i18n('Inondation dans {n} pas', {n: left}))}` : `💧 ${esc(i18n('La zone est inondée'))}`, `c3-eau ${left <= 0 ? 'is-over' : left <= 3 ? 'is-full' : ''}`)); }
        if (ms.includes('gardien')) out.push(pill(`🔦 ${esc(i18n('Ronde de {n} cases', {n: S.route.length}))}`));
        if (ms.includes('reflet')) { const a = p.last || 'r'; out.push(pill(`🪞 ${esc(i18n('Toi {a}, ton reflet {b}', {a: ARROW[a], b: ARROW[MIRROR[a]]}))}`)); }
        out.push(pill(esc(i18n('Pas : {n}', {n: s.moves || 0}))), pill(esc(i18n('Poussées : {n}', {n: s.pushes || 0}))));
        return `<div class="c2-hud c3-hud" role="status">${out.join('')}</div>`;
    }
    const LEGEND = {
        chrono: [['📦<sup>1765</sup>', 'carton daté'], ['<span class="c3-lg c3-lg-goal"></span>', 'étagère']],
        fusion: [['📁', 'petit dossier'], ['📁+📁 → 📦', 'fusion']],
        tapis: [['<span class="c3-lg c3-belt">⇢</span>', 'tapis (sens de la flèche)']],
        tourniquet: [['<span class="c3-lg c3-pivot">⟳</span>', 'pivot'], ['<span class="c3-lg c3-lg-arm"></span>', 'bras']],
        fragile: [['📦<sup>🍷</sup>', 'carton fragile'], ['<span class="c3-lg is-ice"></span>', 'parquet ciré']],
        fuite: [['<span class="c3-lg c3-water"></span>', 'zone inondable']],
        gardien: [['🔦', 'gardien'], ['<span class="c3-lg c3-lg-route"></span>', 'sa ronde'], ['<span class="c3-lg c3-gnext"></span>', 'sa prochaine case']],
        reflet: [['<span class="c3-flip">🧑‍💼</span>', 'ton reflet']],
    };
    /** la légende sous la salle (les mécanismes de ce niveau) */
    function legendHtml(p) {
        const items = mechsOf(level(p.lv)).flatMap(m => LEGEND[m]);
        return `<div class="c3-legend" aria-hidden="true">${items.map(([a, b]) => `<span class="c3-leg-i"><span class="c3-leg-s">${a}</span> ${esc(i18n(b))}</span>`).join('')}</div>`;
    }
    /** la bulle « Dans cette salle », à chaque niveau : le mécanisme (ou ceux du mélange) en une phrase */
    function tipHtml(p) {
        const ms = mechsOf(level(p.lv)); if (!ms.length) return '';
        const head = `<b>${esc(i18n('Dans cette salle'))}</b>`;
        if (ms.length === 1) return `<div class="c2-tip c3-tip" role="note"><p>${head} — ${esc(i18n(MECH[ms[0]].tip))}</p></div>`;
        return `<div class="c2-tip c3-tip c3-tip-mix" role="note"><p>${head} :</p>${ms.map(m => `<p>${MECH[m].icon} <b>${esc(i18n(MECH[m].short, CTX))}</b> · ${esc(i18n(MECH[m].tip))}</p>`).join('')}</div>`;
    }
    /** la défaite, dans la page (jamais de confirm ni de prompt) */
    function lostHtml(p) {
        if (!p.lost) return '';
        const reflet = p.lost === 'gardien' && p.at >= 0 && stOf(p).r === p.at;
        const t = p.lost === 'casse' ? `💥 ${i18n('Le carton fragile est cassé !')}` : p.lost === 'eau' ? `🌊 ${i18n('Un carton est noyé !')}` : reflet ? `🔦 ${i18n('Le gardien a vu ton reflet !')}` : `🔦 ${i18n('Le gardien t’a vu !')}`;
        return `<div class="c3-lostbox" role="alert"><p class="c3-lost-t">${esc(t)}</p><p>${esc(i18n('Annule le dernier pas (↶) ou recommence le niveau.'))}</p>
            <div class="jdf-acts"><button type="button" class="button small" data-c3-undo>↶ ${esc(i18n('Annuler', CTX))}</button><button type="button" class="button small secondary" data-c3-restart>↺ ${esc(i18n('Recommencer', CTX))}</button></div></div>`;
    }
    function rulesHtml(mech) {
        const m = MECH[mech]; if (!m) return '';
        return `<div class="c2-rule"><p class="c2-rule-t">${m.icon} <b>${esc(i18n(m.name, CTX))}</b></p><p>${i18n(m.rule)}</p></div>`;
    }
    const RULES_HEAD = () => `<p>${i18n('Les règles des parties 1 et 2 restent : on pousse les cartons, un seul à la fois, et on gagne quand <b>chaque étagère</b> porte un carton. Chaque pas se joue dans cet ordre : toi, ton reflet, les tapis, le gardien, puis la fuite.')}</p>`;
    const RULES_FOOT = () => `<p>${i18n('Un carton cassé, un carton noyé ou le gardien qui te voit : c’est perdu, mais ↶ (⌘Z) annule le dernier pas. 💡 donne le prochain pas de la solution enregistrée. ↺ recommence le niveau.')}</p>`;
    /** les chapitres de mélanges : ce qu'ils mélangent (en tête du « ? ») */
    const MIX_INTRO = {
        15: 'Grands mélanges I : chaque salle mélange deux mécanismes, autres que les paires des chapitres 9 à 14.',
        16: 'Grands mélanges II : chaque salle mélange trois mécanismes.',
        18: 'Grands mélanges III : chaque salle mélange trois ou quatre mécanismes à la fois, et chacun sert vraiment (sans lui, la salle serait impossible ou se résoudrait autrement). Du plus facile au plus dur.',
        19: 'Grands mélanges IV : toujours quatre mécanismes à la fois, tous utiles, dans des salles plus dures et plus longues : la suite des Grands mélanges III.',
        17: 'Le dernier inventaire : les salles les plus dures des mélanges de deux ou trois mécanismes.',
    };
    function chapterRulesHtml(n) {
        const ch = chapters().find(c => c.n === Number(n)), mix = ch && MIX_INTRO[ch.n];
        const intro = mix ? `<p class="c3-mixintro">${esc(i18n(mix))} ${esc(i18n('La bulle « Dans cette salle » dit, à chaque niveau, quels mécanismes sont là.'))}</p>` : '';
        return `${RULES_HEAD()}${intro}${(ch && ch.mech.length <= 2 ? ch.mech : MECH_ORDER).map(rulesHtml).join('')}${RULES_FOOT()}`;
    }
    function levelRulesHtml(id) { const lv = level(id); if (!lv) return chapterRulesHtml(); return `${RULES_HEAD()}${mechsOf(lv).map(rulesHtml).join('')}${RULES_FOOT()}`; }

    /* ═════════ les listes : parties, chapitres, pages, niveaux, accueil ═════════ */
    function partsHtml(opts) {
        const b = (k, txt, on, attr) => `<button type="button" class="${on ? 'is-active' : ''}" ${attr} aria-pressed="${on}">${esc(txt)}</button>`;
        return `<div class="jdf-lvls c3-parts" role="group" aria-label="${esc(i18n('Les parties'))}">${b(1, i18n('Partie 1 · {n}', {n: '560'}), false, opts.onPart1 ? 'data-c3-part1' : 'disabled')}${b(2, i18n('Partie 2 · {n}', {n: '6 348'}), false, opts.onPart2 ? 'data-c3-part2' : 'disabled')}${b(3, i18n('Partie 3 · {n}', {n: TOTAL_TXT}), true, 'data-c3-part3')}</div>`;
    }
    function chaptersHtml(view, solved = () => false) {
        return `<p class="jf-lab jf-small">${esc(i18n('Les chapitres'))}</p><div class="jdf-lvls c2-chs c3-chs" role="group" aria-label="${esc(i18n('Les chapitres'))}">${chapters().map(c => {
            const L = levelsOfChapter(c.n), n = L.filter(l => solved(l.id)).length, on = c.n === view;
            return `<button type="button" class="${on ? 'is-active' : ''} ${n === L.length && n ? 'is-done' : ''}" data-c3-ch="${c.n}" aria-pressed="${on}" title="${esc(`${chapterName(c)} : ${i18n('{n} réussis sur {total}', {n, total: L.length})}`)}"><span aria-hidden="true">${c.icon}</span> ${chNum(c.n)}</button>`;
        }).join('')}</div><p class="jf-small c2-chname">${esc((() => { const c = chapters().find(x => x.n === view); return c ? chapterName(c) : ''; })())}</p>`;
    }
    function levelsHtml(view, cur, solved = () => false, page = 0) {
        const L = levelsOfChapter(view), pg = pagesOf(view), [a, b] = pg[Math.max(0, Math.min(pg.length - 1, page))] || [0, L.length - 1];
        const span = (x, y) => `${x + 1}–${y + 1}`;
        const tabs = pg.length > 1 ? `<div class="jdf-lvls jso-tabs jso-pages c2-pages" role="group" aria-label="${esc(i18n('Les pages du chapitre'))}">${pg.map(([x, y], k) => {
            let n = 0; for (let i = x; i <= y; i++) if (solved(L[i].id)) n++;
            const on = x === a, all = n === y - x + 1;
            return `<button type="button" class="${on ? 'is-active' : ''} ${all ? 'is-done' : ''}" data-c3-page="${k}" aria-pressed="${on}" title="${esc(i18n('Niveaux {range} : {n} réussis sur {total}', {range: span(x, y), n, total: y - x + 1}))}">${span(x, y)}${all ? ' ✓' : ''}</button>`;
        }).join('')}</div>` : '';
        return `${tabs}<div class="jdf-lvls" role="group" aria-label="${esc(i18n('Les niveaux'))}">${L.slice(a, b + 1).map((l, j) => [l, a + j]).map(([l, k]) => `<button type="button" class="${l.id === cur ? 'is-active' : ''} ${solved(l.id) ? 'is-done' : ''}" data-c3-lv="${esc(l.id)}" aria-pressed="${l.id === cur}" title="${esc(solved(l.id) ? i18n('Niveau {n} : réussi', {n: k + 1}) : i18n('Niveau {n}', {n: k + 1}))}">${k + 1}${solved(l.id) ? '✓' : ''}</button>`).join('')}</div>`;
    }
    /** le premier niveau pas encore réussi d'un chapitre (sinon le premier) */
    const firstOpen = (n, solved) => { const L = levelsOfChapter(n); return (L.find(l => !solved(l.id)) || L[0])?.id || ''; };
    /** l'accueil de la partie 3 : les parties, les huit salles, les chapitres, « Commencer » */
    function homeHtml(view, solved = () => false, opts = {}) {
        const cards = MECH_ORDER.map(m => {
            const c = chapters().find(x => x.mech.length === 1 && x.mech[0] === m); if (!c) return '';
            const L = levelsOfChapter(c.n), n = L.filter(l => solved(l.id)).length;
            return `<button type="button" class="c3-card" data-c3-card="${c.n}"><span class="c3-card-i" aria-hidden="true">${MECH[m].icon}</span><span class="c3-card-t"><b>${c.n}. ${esc(i18n(MECH[m].short, CTX))}</b><small>${esc(i18n(MECH[m].tip))}</small></span><span class="c3-card-n">${n} / ${L.length}</span></button>`;
        }).join('');
        const c = chapters().find(x => x.n === view) || chapters()[0], L = c ? levelsOfChapter(c.n) : [], done = L.filter(l => solved(l.id)).length;
        const go = c ? firstOpen(c.n, solved) : '', rank = go ? rankOf(go) : 1;
        return `<section class="c3-home" aria-labelledby="c3-home-t">${partsHtml(opts)}
            <h2 id="c3-home-t">📦 ${esc(i18n('Partie 3 : Les réserves en mouvement'))}</h2>
            <p class="c3-lead">${esc(i18n('Huit nouvelles salles : des cartons datés, des dossiers à réunir, des tapis, des tourniquets, des cartons fragiles, une fuite d’eau, un gardien de nuit et ton reflet. Chaque salle a son chapitre, puis viennent les mélanges.'))}</p>
            <div class="c3-cards">${cards}</div>
            <h3 class="c3-h">${esc(i18n('Les {n} chapitres', {n: chapters().length}))}</h3>
            <div class="jdf-lvls c2-chs c3-chs" role="group" aria-label="${esc(i18n('Les chapitres'))}">${chapters().map(x => `<button type="button" class="${x.n === c?.n ? 'is-active' : ''}" data-c3-hch="${x.n}" aria-pressed="${x.n === c?.n}" title="${esc(chapterName(x))}"><span aria-hidden="true">${x.icon}</span> ${chNum(x.n)}</button>`).join('')}</div>
            ${c ? `<p class="c2-chname">${esc(i18n('Chapitre {n} · {name} — {done} / {total} niveaux', {n: chNum(c.n), name: i18n(c.name, CTX), done, total: L.length}))}</p>` : ''}
            <div class="jdf-acts"><button type="button" class="button" data-c3-go="${esc(go)}">▶ ${esc(i18n('Commencer : chapitre {c}, niveau {n}', {c: c ? chNum(c.n) : 1, n: rank}))}</button><button type="button" class="button secondary" data-c3-allrules>? ${esc(i18n('Les règles de la partie 3'))}</button></div></section>`;
    }

    /* ═════════ une partie complète (appelée depuis l'écran du Pousse-cartons) ═════════ */
    /**
     * g : la partie gardée par les Jeux de la famille ; g.p3 : la partie 3 en cours (créée si besoin, niveau g.cfg.level3 ou le premier) ;
     * g.p3home : l'accueil de la partie 3 est affiché. opts : {onPart1, onPart2} pour changer de partie.
     */
    function mount(host, g, api, opts = {}) {
        const Pl = P(); if (!Pl || !E()) return;
        const cu = opts.custom || null; // 🛠 un niveau de l'atelier : pas besoin des 5 492 salles
        if (cu) { CUSTOM.set(cu.lv.id, cu.lv); statics.delete(cu.lv.id); g.p3home = false; }
        if (!cu && !loaded()) {
            host.innerHTML = `<p class="goose-status jf-big c2-loading" role="status">⏳ ${esc(i18n('On prépare les réserves en mouvement…'))}</p>`;
            ensure().then(ok => {
                if (api.signal?.aborted) return;
                if (ok) { mount(host, g, api, opts); return; }
                host.innerHTML = `<p class="goose-status jf-big" role="alert">${esc(i18n('Les réserves en mouvement n’ont pas pu se charger : recharge la page.'))}</p>${opts.onPart1 ? `<p><button type="button" class="button small secondary" data-c3-part1>📦 ${esc(i18n('Partie 1 · Classique'))}</button></p>` : ''}`;
                host.querySelector('[data-c3-part1]')?.addEventListener('click', () => opts.onPart1(), {signal: api.signal});
            });
            return;
        }
        const c = g.cfg || {};
        if (cu ? !g.p3 || g.p3.lv !== cu.lv.id : !g.p3 || !level(g.p3.lv)) g.p3 = start(cu ? cu.lv.id : cleanId(c.level3));
        const rk = id => (cu ? cu.key : recordKey(id));
        // 🛠 les pas joués (pour l'atelier : la preuve du niveau), suivis comme l'historique ↶
        const track = a => { if (!cu) return; g.pst = [...(g.pst || []), g.path || ''].slice(-500); g.path = a === null ? '' : (g.path || '') + a; };
        const untrack = () => { if (cu) g.path = (g.pst || []).pop() || ''; };
        g.finished = !!g.p3.finished;
        if (g.hintsLeft == null) g.hintsLeft = c.hints ?? 3;
        const p = () => g.p3, lvl = () => level(p().lv);
        let hintA = null, msg = '', bump = false, view = lvl().ch, page = Math.floor((rankOf(p().lv) - 1) / PAGE), homeView = view;
        const pageFor = n => (n === lvl().ch ? Math.floor((rankOf(p().lv) - 1) / PAGE) : 0);
        const sh = Pl.shell(host, g, api, {
            game: 'cartons', title: 'Pousse-cartons des archives', rulesHtml: () => (g.p3home ? chapterRulesHtml() : levelRulesHtml(p().lv)),
            canUndo: () => !g.p3home && (p().hist || []).length > 0, hints: () => (c.hints < 0 ? Infinity : c.hints ? g.hintsLeft : null), onUndo: doUndo, onHint: giveHint,
            onPause: () => { api.save(); draw(); },
            keys: e => { if (sh.paused || g.p3home) return false; const a = keyToAction(e); if (!a) return false; e.preventDefault(); go(a); return true; },
        });
        const solved = id => (Pl.records.get('cartons', recordKey(id))?.w || 0) > 0;
        function go(a, quiet) {
            if (p().finished || p().lost || sh.paused) { if (p().lost && !quiet) { bump = true; draw(); } return false; }
            const r = act(p(), a);
            if (!r.moved) { if (!quiet) { bump = true; draw(); } return false; }
            track(a); hintA = null; msg = '';
            if (p().finished) win();
            if (!quiet) { api.save(); draw(); }
            return true;
        }
        function walkTo(i) {
            if (p().finished || p().lost || sh.paused) return;
            const s = stOf(p()), w = s.S.w, pr = Math.floor(s.p / w), pc = s.p % w, r = Math.floor(i / w), cc = i % w;
            if (Math.abs(pr - r) + Math.abs(pc - cc) === 1) { go(r < pr ? 'u' : r > pr ? 'd' : cc < pc ? 'l' : 'r'); return; }
            const path = E().walk(s, i); if (!path) { bump = true; draw(); return; }
            for (const d of path) if (!go(d, true)) break;
            api.save(); draw();
        }
        function win() {
            sh.settle(); g.finished = true; const n = p().d.moves, lv = lvl();
            g.status = cu ? i18n('« {name} » réussi en {moves}', {name: cu.name, moves: api.plural(n, 'coup')}) : i18n('Niveau {n} réussi en {moves}', {n: `${chNum(lv.ch)}-${rankOf(lv.id)}`, moves: api.plural(n, 'coup')});
            const rec = Pl.records.add('cartons', rk(lv.id), 'w', {v: n, label: api.plural(n, 'coup'), low: true}, {g, id: rk(lv.id)});
            msg = rec.newBest && rec.rec.w > 1 ? i18n('🏆 Nouveau record pour ce niveau : {n} pas !', {n}) : '';
            cu?.onWin?.({moves: n, pushes: p().d.pushes || 0, path: g.path || ''});
            api.sidebar?.();
        }
        function doUndo() { if (g.p3home || !undo(p())) return; untrack(); g.finished = !!p().finished; g.undos = (g.undos || 0) + 1; hintA = null; msg = ''; g.status = i18n('Partie en cours'); api.save(); api.sidebar?.(); draw(); }
        function setLevel(id) { sh.settle(); g.p3 = start(id); g.p3home = false; g.finished = false; view = lvl().ch; page = pageFor(view); hintA = null; msg = ''; g.ms = 0; g._rec = {}; g.status = i18n('Partie en cours'); if (g.cfg) g.cfg.level3 = g.p3.lv; api.save(); api.sidebar?.(); draw(); }
        function doRestart() { if (!restart(p())) return; track(null); g.finished = false; hintA = null; msg = ''; api.save(); draw(); }
        function giveHint() {
            if (g.p3home || p().finished || !(c.hints < 0 || g.hintsLeft > 0)) return;
            const h = hint(p());
            if (!h.a) { msg = h.text; draw(); return; }
            hintA = h.a; msg = ''; if (!(c.hints < 0)) g.hintsLeft--; api.save(); draw();
        }
        const openRules = () => host.querySelector('[data-jp-rules]')?.click();
        function draw() {
            const lv = lvl(), s = stOf(p()), ch = chapters().find(x => x.n === lv.ch), rank = rankOf(lv.id), total = s.S.goals.length, done = E().filled(s);
            api.sub?.(cu ? cu.sub : [i18n('Partie 3 · Les réserves en mouvement'), g.p3home ? '' : `${ch ? chapterName(ch) : ''}`, g.p3home ? '' : i18n('Niveau {n} sur {total}', {n: rank, total: levelsOfChapter(lv.ch).length})].filter(Boolean).join(' · '));
            const best = Pl.records.get('cartons', rk(lv.id))?.best?.v || 0;
            const bar = sh.bar([{name: c.players?.[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players?.[0]?.color, on: !p().finished, score: s.moves, extra: best ? `<small>${esc(i18n('record {n}', {n: best}))}</small>` : ''}]);
            if (g.p3home) {
                host.innerHTML = `${bar}<div class="c3 c3-homewrap">${sh.pauseHtml()}${homeHtml(homeView, solved, opts)}</div>`;
                sh.bind(); bindCommon();
                return;
            }
            const status = p().finished ? `🎉 ${esc(i18n('Tous les cartons sont rangés !'))}` : p().lost ? `⛔ ${esc(i18n('Perdu : ↶ annule le dernier pas'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('{done} sur {total} étagères remplies', {done, total}));
            const hintsN = c.hints < 0 ? Infinity : c.hints ? g.hintsLeft : 0;
            host.innerHTML = `${bar}
              <div class="goose-game-layout jdf c2 c3"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                ${tipHtml(p())}
                ${hudHtml(p())}
                ${lostHtml(p())}
                <div class="c2-scroll ${sh.paused ? 'jp-hide' : ''}">${boardHtml(p(), {cell: cellFor(host, s.S), bump})}</div>
                ${legendHtml(p())}
                <div class="jdf-acts c3-acts ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button secondary small" data-c3-undo ${(p().hist || []).length ? '' : 'disabled'}>↶ ${esc(i18n('Annuler', CTX))}</button><button type="button" class="button secondary small" data-c3-restart ${s.moves || p().lost ? '' : 'disabled'}>↺ ${esc(i18n('Recommencer', CTX))}</button><button type="button" class="button secondary small" data-c3-hint ${hintsN > 0 && !p().finished ? '' : 'disabled'}>💡 ${esc(i18n('Conseil'))}${c.hints ? ` <small>(${hintsN === Infinity ? esc(i18n('illimités')) : hintsN})</small>` : ''}</button><button type="button" class="button secondary small" data-c3-rules>? ${esc(i18n('Règles', CTX))}</button></div>
                <div class="jdf-pad c2-pad c3-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Marcher'))}">${['u', 'l', 'd', 'r'].map(d => `<button type="button" class="button small secondary ${hintA === d ? 'is-hint' : ''}" data-c3-dir="${d}" aria-label="${esc(i18n({u: 'Vers le haut', d: 'Vers le bas', l: 'Vers la gauche', r: 'Vers la droite'}[d]))}" ${p().finished || p().lost ? 'disabled' : ''}>${ARROW[d]}</button>`).join('')}</div></div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                  ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                  ${hintA && !p().finished ? `<p class="jpy-hint">💡 ${esc(stepText(hintA))}</p>` : ''}
                  <p class="jf-small">${cu ? '' : `${esc(i18n('Niveau n° {num}', {num: String(lv.num)}))} · `}${esc(i18n('{n} pas · {p} poussées', {n: s.moves, p: s.pushes}))}</p>
                  ${cu ? `<div class="jdf-acts"><button type="button" class="button small secondary" data-c3-back>${esc(cu.backLabel)}</button></div>` : `<div class="jdf-acts">${p().finished && nextId(lv.id) ? `<button type="button" class="button small" data-c3-next>${esc(i18n('Niveau suivant'))} ▶</button>` : ''}<button type="button" class="button small secondary" data-c3-home>🏠 ${esc(i18n('Accueil de la partie 3'))}</button></div>
                  ${partsHtml(opts)}
                  ${chaptersHtml(view, solved)}
                  ${levelsHtml(view, lv.id, solved, page)}`}
                  ${Pl.records.html('cartons', rk(lv.id), cu ? cu.name : i18n('Niveau {n}', {n: `${chNum(lv.ch)}-${rank}`}))}
                  <p class="muted jf-small">${esc(i18n('Flèches, glisser du doigt ou clic sur une case voisine. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
            sh.bind(); bump = false; bindCommon();
            const sig = {signal: api.signal}, board = host.querySelector('.c3-board');
            host.querySelectorAll('[data-c3-dir]').forEach(b => b.addEventListener('click', () => go(b.dataset.c3Dir), sig));
            host.querySelectorAll('[data-c3-lv]').forEach(b => b.addEventListener('click', () => setLevel(b.dataset.c3Lv), sig));
            host.querySelectorAll('[data-c3-page]').forEach(b => b.addEventListener('click', () => { page = Number(b.dataset.c3Page); draw(); host.querySelector(`[data-c3-page="${page}"]`)?.focus(); }, sig));
            host.querySelectorAll('[data-c3-ch]').forEach(b => b.addEventListener('click', () => { view = Number(b.dataset.c3Ch); page = pageFor(view); draw(); host.querySelector(`[data-c3-ch="${view}"]`)?.focus(); }, sig));
            host.querySelectorAll('[data-c3-undo]').forEach(b => b.addEventListener('click', doUndo, sig));
            host.querySelectorAll('[data-c3-restart]').forEach(b => b.addEventListener('click', doRestart, sig));
            host.querySelector('[data-c3-hint]')?.addEventListener('click', giveHint, sig);
            host.querySelector('[data-c3-rules]')?.addEventListener('click', openRules, sig);
            host.querySelector('[data-c3-next]')?.addEventListener('click', () => setLevel(nextId(lv.id)), sig);
            host.querySelector('[data-c3-back]')?.addEventListener('click', () => cu.onBack?.(), sig);
            host.querySelector('[data-c3-home]')?.addEventListener('click', () => { g.p3home = true; homeView = lvl().ch; api.save(); draw(); }, sig);
            let st = null, moved = false;
            board?.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b && !moved) walkTo(Number(b.dataset.i)); }, sig);
            board?.addEventListener('pointerdown', e => { st = {x: e.clientX, y: e.clientY}; moved = false; }, sig);
            board?.addEventListener('pointerup', e => { if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; st = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; moved = true; setTimeout(() => { moved = false; }, 0); go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')); }, sig);
        }
        function bindCommon() {
            const sig = {signal: api.signal};
            host.querySelector('[data-c3-part1]')?.addEventListener('click', () => opts.onPart1?.(), sig);
            host.querySelector('[data-c3-part2]')?.addEventListener('click', () => opts.onPart2?.(), sig);
            host.querySelectorAll('[data-c3-card]').forEach(b => b.addEventListener('click', () => setLevel(firstOpen(Number(b.dataset.c3Card), solved)), sig));
            host.querySelectorAll('[data-c3-hch]').forEach(b => b.addEventListener('click', () => { homeView = Number(b.dataset.c3Hch); draw(); host.querySelector(`[data-c3-hch="${homeView}"]`)?.focus(); }, sig));
            host.querySelector('[data-c3-go]')?.addEventListener('click', e => setLevel(e.currentTarget.dataset.c3Go || first()), sig);
            host.querySelector('[data-c3-allrules]')?.addEventListener('click', openRules, sig);
        }
        api.onCleanup?.(() => { sh.settle(); sh.stop(); api.save(); });
        draw();
    }

    window.LCNDA_CARTONS3_UI = {
        MECH, MECH_ORDER, PAGE, chapters, chNum, levelsOfChapter, pagesOf, level, first, firstOpen, cleanId, recordKey, rankOf, nextId, loaded, ensure,
        start, act, undo, restart, hint, stepText, keyToAction, stOf,
        boardHtml, hudHtml, legendHtml, tipHtml, lostHtml, rulesHtml, chapterRulesHtml, levelRulesHtml, partsHtml, chaptersHtml, levelsHtml, homeHtml, mount,
    };
})();
