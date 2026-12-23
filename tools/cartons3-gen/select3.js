#!/usr/bin/env node
/* Choisit les niveaux de la partie 3 parmi ce que gen3.js et graft3.js ont trouvé (out/*.jsonl), vérifie tout, et écrit
 * assets/js/app-jeu-cartons3-niveaux.js (compact), plus report.json (le bilan par chapitre).
 *  - chapitres 1 à 8 : un mécanisme ; 9 à 14 : deux mécanismes ; 15 « Grands mélanges I » : 2 mécanismes (paires hors chapitres
 *    9 à 14) ; 16 « Grands mélanges II » : 3 mécanismes ; 18 « Grands mélanges III » et 19 « Grands mélanges IV » : 4 mécanismes
 *    ou plus (III : les plus faciles, IV : les plus durs et tous ceux de 5 mécanismes) ; 17 « Le dernier inventaire » : les plus durs
 *    des mélanges de 2 ou 3 mécanismes. À l'écran : 1 à 16, puis 18, 19, et 17 en dernier. 300 niveaux par chapitre (WANT) ;
 *  - les 2 450 niveaux déjà publiés (base-p3-2450.json ; les 1 780 de la première version sont dans base-p3.json) sont gardés avec
 *    leur identifiant ; les neufs prennent les suivants (p3-c01-151…, p3-c17-051…, p3-c18-001…) ;
 *  - dans un chapitre, quand il y a plus de candidats que de places, on en prend sur toute l'échelle de difficulté (le plus facile
 *    et le plus dur compris), puis on range du plus facile au plus dur ;
 *  - numéros d'affichage : à la suite des parties 1 et 2 (560 + le nombre de niveaux de la partie 2), dans l'ordre de l'écran.
 * Vérifications : la solution gagne quand on la rejoue avec le moteur de l'app (assets/js/app-jeu-cartons3-moteur.js) et avec celui du
 * générateur ; chaque mécanisme sert dans la solution gardée ; pas de doublon (rotations et miroirs compris), ni entre eux, ni avec
 * les parties 1 et 2 ; 13 × 12 cases au plus. Chaque mécanisme a déjà été prouvé nécessaire par gen3.js / graft3.js (needsMech).
 * usage : node tools/cartons3-gen/select3.js [--dry] [fichier de sortie]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '../..');
const A = require(`${REPO}/assets/js/app-jeu-cartons3-moteur.js`);
const G = require('./moteur3.js');
const D = require(`${REPO}/assets/js/app-jeu-defis-moteur.js`); require(`${REPO}/assets/js/app-jeu-defis-niveaux.js`);
const C2 = require(`${REPO}/assets/js/app-jeu-cartons2-moteur.js`); require(`${REPO}/assets/js/app-jeu-cartons2-niveaux.js`);

const SINGLE = ['chrono', 'fusion', 'tapis', 'tourniquet', 'fragile', 'fuite', 'gardien', 'reflet'];
const CODE = {chrono: 'c', fusion: 'f', tapis: 't', tourniquet: 'q', fragile: 'g', fuite: 'e', gardien: 'v', reflet: 'r'};
const sortM = ms => ms.slice().sort((a, b) => SINGLE.indexOf(a) - SINGLE.indexOf(b));
const keyM = ms => sortM(ms).join('+');
const WANT = 300;
/* dans l'ordre de l'écran : 18 et 19 (ajoutés plus tard) avant 17, qui reste le dernier */
const CHAPTERS = [
    {n: 1, icon: '📅', name: 'Le classement chronologique', mech: ['chrono'], count: WANT},
    {n: 2, icon: '🗂️', name: 'La fusion des dossiers', mech: ['fusion'], count: WANT},
    {n: 3, icon: '🛤️', name: 'Les tapis roulants', mech: ['tapis'], count: WANT},
    {n: 4, icon: '🔄', name: 'Les tourniquets', mech: ['tourniquet'], count: WANT},
    {n: 5, icon: '🥚', name: 'Les cartons fragiles', mech: ['fragile'], count: WANT},
    {n: 6, icon: '💧', name: 'La fuite d’eau', mech: ['fuite'], count: WANT},
    {n: 7, icon: '🔦', name: 'Le gardien de nuit', mech: ['gardien'], count: WANT},
    {n: 8, icon: '🪞', name: 'Le reflet', mech: ['reflet'], count: WANT},
    {n: 9, icon: '🌘', name: 'Le gardien et le reflet', mech: ['gardien', 'reflet'], count: WANT},
    {n: 10, icon: '🎡', name: 'Tourniquets en miroir', mech: ['tourniquet', 'reflet'], count: WANT},
    {n: 11, icon: '🌊', name: 'Dates et fuite', mech: ['chrono', 'fuite'], count: WANT},
    {n: 12, icon: '🏭', name: 'Le classement sur tapis', mech: ['chrono', 'tapis'], count: WANT},
    {n: 13, icon: '🌙', name: 'Les dossiers de nuit', mech: ['fusion', 'gardien'], count: WANT},
    {n: 14, icon: '🧭', name: 'Dossiers et tourniquets', mech: ['fusion', 'tourniquet'], count: WANT},
    {n: 15, icon: '🎲', name: 'Grands mélanges I', mech: SINGLE, count: WANT, mix: 2},
    {n: 16, icon: '🧩', name: 'Grands mélanges II', mech: SINGLE, count: WANT, mix: 3},
    {n: 18, icon: '🌀', name: 'Grands mélanges III', mech: SINGLE, count: WANT, mix: 4},
    {n: 19, icon: '🌪️', name: 'Grands mélanges IV', mech: SINGLE, count: WANT, mix: 5},
    {n: 17, icon: '🏁', name: 'Le dernier inventaire', mech: SINGLE, count: WANT, mix: 9},
];
const PAIR_CH = new Set(CHAPTERS.filter(c => c.n >= 9 && c.n <= 14).map(c => keyM(c.mech)));
const NUM_BASE = D.soko.count + C2.LEVELS.length; // après les parties 1 et 2

/* ─── les candidats ─── */
const OUT = path.join(__dirname, 'out');
const cand = [];
for (const f of fs.readdirSync(OUT).filter(x => x.endsWith('.jsonl')).sort()) {
    const seed = Number(f.replace('.jsonl', '').split('-').pop());
    for (const l of fs.readFileSync(path.join(OUT, f), 'utf8').split('\n')) {
        if (!l.trim()) continue;
        try { const x = JSON.parse(l); x.file = f; x.seed = seed; x.key = keyM(x.mech); cand.push(x); } catch (_) { /* ligne coupée */ }
    }
}

/* ─── les doublons : les parties 1 et 2 d'abord ─── */
let seen = new Map();
for (const rows of D.soko.LEVELS) {
    const t = rows.map(r => r.replace(/[$*@+]/g, ch => (ch === '*' || ch === '+' ? '.' : ' '))).join('|');
    const o = rows.map(r => [...r].map(ch => (ch === '$' || ch === '*' ? '$' : ch === '@' || ch === '+' ? '@' : ' ')).join('')).join('|');
    seen.set(A.canon({t, o}), 'partie 1');
}
for (const l of C2.LEVELS) seen.set(A.canon(l), l.id);
const before = seen.size, seen0 = new Map(seen);

let problems = 0;
const bad = m => { console.error('⛔ ' + m); problems++; };
/** un candidat valable : rejoué (moteur de l'app et du générateur), pas trop grand, pas un doublon */
const okCache = new Map();
/** les mécanismes dont la solution gardée se sert vraiment (comme le test) : un niveau où l'un d'eux ne sert pas est écarté */
function used(lv) {
    let s = A.parse(lv); const u = new Set(), S = s.S;
    if (lv.ans && s.boxes.some(v => (v & 7) >= 3)) u.add('chrono');
    if (S.eau && s.boxes.some(v => S.water[v >> 3])) u.add('fuite');
    if (S.route.length) u.add('gardien');
    for (const a of A.unpack(lv.sol)) {
        const r = A.move(s, a); if (!r.moved) break;
        if (r.s.boxes.length < s.boxes.length) u.add('fusion'); if (r.info.carried) u.add('tapis'); if (r.rot) u.add('tourniquet');
        if (s.r >= 0 && r.s.r !== s.r) u.add('reflet');
        if (r.pushed && r.info.slid >= 2) { const v = s.boxes.find(x => (x >> 3) === r.s.p); if (v !== undefined && (v & 7) === 1) u.add('fragile'); }
        if (r.info.wait) u.add('gardien');
        s = r.s;
    }
    return u;
}
function valid(x) {
    if (okCache.has(x)) return okCache.get(x);
    let ok = false;
    try {
        const rows = x.t.split('|');
        const a = A.replay(A.parse(x), x.sol), g = G.replay(G.parse(x), x.sol);
        ok = !!(a.won && g.won && !a.lost && rows.length <= 12 && Math.max(...rows.map(r => r.length)) <= 13);
        if (ok) { const u = used(x); ok = (x.mech || []).every(m => u.has(m)); }
    } catch (_) { ok = false; }
    okCache.set(x, ok); return ok;
}
/** le choix de tous les chapitres ; T17 : la difficulté minimum d'un niveau neuf du chapitre 17 */
const BASE = JSON.parse(fs.readFileSync(path.join(__dirname, 'base-p3-2450.json'), 'utf8')); // les 2 450 publiés (version à 2 450)
let taken, baseOf, groups, QUIET = true;
function choose(T17) {
    taken = new Set(); seen = new Map(seen0);
    /** les candidats d'un tas, sans doublon (ni avec ce qui est déjà pris), du plus facile au plus dur */
    function pool(list) {
        const out = [], local = new Set();
        for (const x of list.slice().sort((a, b) => a.diff - b.diff || (a.t + a.o < b.t + b.o ? -1 : 1))) {
            if (taken.has(x)) continue;
            const k = A.canon(x); if (seen.has(k) || local.has(k)) continue;
            if (!valid(x)) continue;
            local.add(k); out.push(x);
        }
        return out;
    }
    /** n niveaux pris sur toute l'échelle de difficulté (les deux bouts compris) */
    function spread(list, n) {
        if (list.length <= n) return list.slice();
        const pick = new Set(); for (let k = 0; k < n; k++) pick.add(Math.round(k * (list.length - 1) / (n - 1)));
        for (let i = 0; pick.size < n; i++) pick.add(i);
        return [...pick].sort((a, b) => a - b).map(i => list[i]);
    }
    const take = (G0, c) => { G0.forEach(x => { taken.add(x); seen.set(A.canon(x), `c${c.n}`); }); return G0.sort((a, b) => a.diff - b.diff); };

    /* ─── les niveaux déjà publiés (base-p3.json : les 1 780 de la première version) : gardés tels quels, avec leur identifiant,
     * pour que les records « p3:<id> » visent toujours le même niveau. Les chapitres 1 à 8 ne changent pas ; les chapitres 9 à 17
     * reçoivent des niveaux de plus, rangés parmi eux par difficulté (identifiants suivants : p3-c09-061…). ─── */
    baseOf = {};
    for (const b of BASE) {
        const x = {...b, diff: b.d, key: keyM(b.mech), base: true}; if (!x.ans) delete x.ans; if (!x.ronde) delete x.ronde; if (!x.eau) delete x.eau;
        if (!valid(x)) bad(`${b.id} (déjà publié) : ne se rejoue plus`);
        const k = A.canon(x); if (seen.has(k)) bad(`${b.id} (déjà publié) : doublon de ${seen.get(k)}`);
        seen.set(k, b.id); taken.add(x); (baseOf[b.ch] = baseOf[b.ch] || []).push(x);
    }
    groups = {};
    /** le chapitre : ses niveaux publiés, plus « extra » nouveaux pris sur toute l'échelle, du plus facile au plus dur */
    const fill = (c, P) => {
        const B = baseOf[c.n] || [], need = c.count - B.length;
        if (P.length < need && !QUIET) console.log(`… chapitre ${c.n} : ${P.length} candidats neufs (${need} voulus)`);
        const add = need > 0 ? P : [];
        add.forEach(x => { taken.add(x); seen.set(A.canon(x), `c${c.n}`); });
        return B.concat(add).sort((a, b) => a.diff - b.diff || (a.base ? 0 : 1) - (b.base ? 0 : 1));
    };
    // chapitres 1 à 14 ; dans 1 à 8 (un mécanisme seul), les 3 premiers publiés, qui le font découvrir, restent en tête :
    // les nouveaux y sont au moins aussi durs que le 3e
    for (const c of CHAPTERS.filter(c => !c.mix)) {
        const B = baseOf[c.n] || [], need = c.count - B.length;
        const minD = c.n <= 8 && B.length >= 3 ? B.slice().sort((a, b) => a.rank - b.rank)[2].diff : -Infinity;
        groups[c.n] = fill(c, need > 0 ? spread(pool(cand.filter(x => x.key === keyM(c.mech) && x.diff >= minD)), need) : []);
    }
    // 17 : les plus durs de tous les mélanges (2 ou 3 mécanismes), seulement au-dessus de T17 (les 10 % les plus durs des autres chapitres)
    {
        const c = CHAPTERS.find(x => x.n === 17), P = pool(cand.filter(x => x.mech.length >= 2 && x.mech.length <= 3 && (!PAIR_CH.has(x.key) || x.seed >= 400) && x.diff >= T17)).sort((a, b) => b.diff - a.diff);
        const need = c.count - (baseOf[17] || []).length, G0 = [], cnt = {};
        (baseOf[17] || []).forEach(x => { cnt[x.key] = (cnt[x.key] || 0) + 1; });
        const cap = Math.ceil(c.count * 0.12); // pas plus de 12 % du chapitre pour une même combinaison
        for (const x of P) { if (G0.length >= need) break; if ((cnt[x.key] || 0) >= cap) continue; cnt[x.key] = (cnt[x.key] || 0) + 1; G0.push(x); }
        groups[17] = fill(c, G0);
    }
    // 15 et 16 : variété (pas plus de 12 % du chapitre pour une même combinaison, tant que c'est possible)
    for (const c of CHAPTERS.filter(x => x.n === 15 || x.n === 16)) {
        const B = baseOf[c.n] || [], need = c.count - B.length;
        const P = pool(cand.filter(x => x.mech.length === c.mix && !PAIR_CH.has(x.key)));
        const have = {}; B.forEach(x => { have[x.key] = (have[x.key] || 0) + 1; });
        const byKey = {}; P.forEach(x => (byKey[x.key] = byKey[x.key] || []).push(x));
        let cap = Math.ceil(c.count * 0.12), G0 = [];
        for (; G0.length < Math.min(need, P.length); cap++) {
            G0 = Object.entries(byKey).flatMap(([k, L]) => spread(L, Math.max(0, Math.min(cap - (have[k] || 0), L.length))));
            if (G0.length >= need) { G0 = spread(G0.sort((a, b) => a.diff - b.diff), need); break; }
            if (cap > c.count) break;
        }
        groups[c.n] = fill(c, G0);
    }

    // 18 et 19 (Grands mélanges III et IV) : IV d'abord, les plus durs des niveaux à 4 mécanismes ou plus (graft3.js) ; III : les autres
    // niveaux à 4 mécanismes, complétés au besoin par des niveaux à 3 mécanismes (ceux que 16 et 17 n'ont pas pris, les plus durs
    // d'abord), sans que ceux-ci dépassent 60 % du chapitre : III mélange 3 ou 4 mécanismes, IV toujours 4 ou plus.
    {
        const c18 = CHAPTERS.find(x => x.n === 18), c19 = CHAPTERS.find(x => x.n === 19);
        const P4 = pool(cand.filter(x => x.mech.length >= 4)).sort((a, b) => b.diff - a.diff);
        const need19 = c19.count - (baseOf[19] || []).length, need18 = c18.count - (baseOf[18] || []).length;
        const max3 = Math.floor(c18.count * 0.6), min4 = need18 - max3;
        // IV prend les plus durs, mais en laisse au moins min4 à III
        const g19 = P4.slice(0, Math.max(0, Math.min(need19, P4.length - min4)));
        const rest4 = P4.slice(g19.length).reverse(); // du plus facile au plus dur
        const P3 = pool(cand.filter(x => x.mech.length === 3)).sort((a, b) => b.diff - a.diff);
        const n3 = Math.max(0, Math.min(max3, need18 - rest4.length, P3.length));
        const g18 = [...rest4.slice(0, need18 - n3), ...P3.slice(0, n3)];
        groups[19] = fill(c19, g19);
        groups[18] = fill(c18, g18);
    }

}
// 17 doit rester le plus dur : ses niveaux neufs au-dessus des 10 % les plus durs des autres chapitres (on recommence tant que ça bouge)
const p90Others = () => { const ds = CHAPTERS.filter(c => c.n !== 17).flatMap(c => (groups[c.n] || []).map(x => x.diff)).sort((a, b) => a - b); return ds[Math.floor(ds.length * 0.9)] || 0; };
let T17 = 0;
for (let it = 0; it < 8; it++) { choose(T17); const p = p90Others(); if (p <= T17) break; T17 = p; }
problems = 0; QUIET = false; choose(T17);
console.log(`chapitre 17 : les niveaux neufs ont une difficulté ≥ ${T17}`);

/* ─── les niveaux ─── */
const levels = [], report = [];
let num = NUM_BASE;
for (const c of CHAPTERS) {
    const L = groups[c.n] || [];
    let next = (baseOf[c.n] || []).length;
    L.forEach((x, k) => {
        const id = x.base ? x.id : `p3-c${String(c.n).padStart(2, '0')}-${String(++next).padStart(3, '0')}`;
        const lv = {id, ch: c.n, rank: k + 1, num: num++, mech: sortM(x.mech), mix: !!c.mix, t: x.t, o: x.o, sol: x.sol, d: x.diff, ans: x.ans || null, eau: x.eau || 0, ronde: x.ronde || ''};
        const r = A.replay(A.parse(lv), lv.sol); if (!r.won) bad(`${id} : la solution ne gagne pas`);
        levels.push(lv);
    });
    const ds = L.map(x => x.diff);
    report.push({n: c.n, name: c.name, count: L.length, want: c.count, min: ds.length ? ds[0] : 0, max: ds.length ? ds[ds.length - 1] : 0, avg: ds.length ? Math.round(ds.reduce((a, b) => a + b, 0) / ds.length * 10) / 10 : 0,
        combos: c.mix ? Object.entries(L.reduce((o, x) => { o[x.key] = (o[x.key] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') : undefined});
}
if (seen.size !== before + levels.length) bad(`doublons : ${before + levels.length - seen.size}`);
for (const b of BASE) { const l = levels.find(x => x.id === b.id); if (!l || l.t !== b.t || l.o !== b.o || l.sol !== b.sol || l.ch !== b.ch) bad(`${b.id} (déjà publié) : perdu ou changé`); }

/* ─── le fichier, compact ─── */
const rle = s => s.replace(/(.)\1{3,}/g, (m, ch) => `!${ch}${m.length.toString(36)}`);
const enc = l => {
    const x = []; if (l.ans) x.push(`y${l.ans.join('.')}`); if (l.eau) x.push(`e${l.eau}`); if (l.ronde) x.push(`v${l.ronde}`); if (l.mix) x.push(`m${l.mech.map(m => CODE[m]).join('')}`); const nn = Number(l.id.slice(-3)); if (nn !== l.rank) x.push(`n${nn}`);
    return [rle(l.t), rle(l.o), l.sol, l.d, x.join(',')].join(';');
};
const q = v => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const total = levels.length;
const js = `/* LCNDA — 📦 Pousse-cartons des archives, partie 3 « Les réserves en mouvement » : les ${total} niveaux (le moteur : app-jeu-cartons3-moteur.js).
 * Chargé à la demande (groupe « cartons3 » de app-a-la-demande.js), au premier passage en partie 3 ; marche aussi dans Node.
 * Fichier ÉCRIT PAR tools/cartons3-gen/select3.js (ne pas modifier à la main) : des niveaux ORIGINAUX, faits par notre générateur
 * (tools/cartons3-gen/gen3.js), rien n'est recopié : une salle tirée au hasard, les cases et objets du mécanisme, le résolveur, de petites
 * mutations qui montent la difficulté, et l'on garde un niveau seulement si chacun de ses mécanismes sert vraiment.
 * Doublons écartés (rotations et miroirs compris, parties 1 et 2 comprises).
 * Chapitres 1 à 8 : un mécanisme ; 9 à 14 : deux ; 15 et 16 : grands mélanges de 2 et de 3 mécanismes ; 18 et 19 : grands mélanges
 * III et IV, de 4 mécanismes (III : du facile au moyen, IV : les plus durs) ; 17 « Le dernier inventaire » (le dernier à l'écran) : les plus durs des mélanges de 2 ou 3.
 * ${CHAPTERS.map(c => `${c.n} : ${(groups[c.n] || []).length}`).join(' · ')} niveaux. Dans chaque chapitre, du plus facile au plus dur.
 * Identifiants p3-cNN-001… (records « p3:<id> ») : ceux déjà publiés ne changent jamais, les niveaux ajoutés prennent les suivants
 * (extra n<nombre> quand l'identifiant diffère du rang) ; numéros d'affichage ${NUM_BASE} à ${NUM_BASE + total - 1}, après les parties 1 et 2,
 * dans l'ordre de l'écran.
 * Par chapitre : ['niveau 1', 'niveau 2', …] ; un niveau : 'décor;objets;solution;difficulté;extras' — lignes séparées par « | »,
 * « !c<n> » = n fois c (n en base 36) ; solution abrégée (« 3r » = « rrr ») ; extras : y<années séparées par des points>,
 * e<pas avant l'inondation>, v<ronde du gardien>, m<mécanismes du mélange, une lettre chacun>, n<numéro de l'identifiant>.
 */
(function (root) {
    'use strict';
    const C = root.LCNDA_CARTONS3 || (typeof require === 'function' ? require('./app-jeu-cartons3-moteur.js') : null);
    if (!C || C.LEVELS) { if (typeof module !== 'undefined' && module.exports) module.exports = C; return; }
    /* les chapitres : {n, icon, name, mech} */
    const CHAPTERS = [
${CHAPTERS.map(c => `        {n: ${c.n}, icon: ${q(c.icon)}, name: ${q(c.name)}, mech: [${c.mech.map(q).join(', ')}]},`).join('\n')}
    ];
    const RAW = [
${CHAPTERS.map(c => `        // ── ${c.n} · ${c.name} : ${(groups[c.n] || []).length} niveaux\n        [\n${levels.filter(l => l.ch === c.n).map(l => `         ${q(enc(l))},`).join('\n')}\n        ],`).join('\n')}
    ];
    const MECH = {${Object.entries(CODE).map(([k, v]) => `${v}: '${k}'`).join(', ')}};
    const unrle = s => s.replace(/!(.)([0-9a-z])/g, (_, c, n) => c.repeat(parseInt(n, 36)));
    C.CHAPTERS = CHAPTERS;
    C.NUM_BASE = ${NUM_BASE};
    C.LEVELS = []; C.byCh = new Map();
    let num = C.NUM_BASE;
    CHAPTERS.forEach((c, k) => {
        const L = RAW[k].map((x, i) => {
            const [t, o, sol, d, ex = ''] = x.split(';');
            const lv = {id: '', ch: c.n, rank: i + 1, num: num++, mech: c.mech, mix: false, t: unrle(t), o: unrle(o), sol, d: Number(d), ans: null, eau: 0, ronde: ''};
            for (const e of ex ? ex.split(',') : []) { const v = e.slice(1); if (e[0] === 'y') lv.ans = v.split('.').map(Number); else if (e[0] === 'e') lv.eau = Number(v); else if (e[0] === 'v') lv.ronde = v; else if (e[0] === 'm') { lv.mech = [...v].map(ch => MECH[ch]); lv.mix = true; } else if (e[0] === 'n') lv.idn = Number(v); }
            lv.id = \`p3-c\${String(c.n).padStart(2, '0')}-\${String(lv.idn || i + 1).padStart(3, '0')}\`; delete lv.idn;
            return lv;
        });
        C.byCh.set(c.n, L); C.LEVELS.push(...L);
    });
    C.byId = new Map(C.LEVELS.map(l => [l.id, l]));
    C.byNum = new Map(C.LEVELS.map(l => [l.num, l]));
    C.numOf = id => C.byId.get(id)?.num ?? -1;
    C.idOfNum = n => C.byNum.get(Number(n))?.id || '';
    C.recordKey = id => \`p3:\${id}\`;
    if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
`;
const args = process.argv.slice(2), dry = args.includes('--dry'), dest = args.find(a => !a.startsWith('--')) || `${REPO}/assets/js/app-jeu-cartons3-niveaux.js`;
if (!dry) { fs.writeFileSync(dest, js); fs.writeFileSync(path.join(__dirname, 'report.json'), JSON.stringify(report, null, 1) + '\n'); }
console.log(`${total} niveaux ${dry ? '(à blanc)' : 'écrits'} (${Math.round(Buffer.byteLength(js) / 1024)} Ko) · ${problems} problème(s) · ${cand.length} candidats`);
for (const r of report) console.log(`${String(r.n).padStart(2)} ${r.name.padEnd(30)} ${String(r.count).padStart(3)}/${r.want} diff ${r.min}–${r.max} moy ${r.avg}${r.combos ? ` · ${r.combos}` : ''}`);
process.exitCode = problems ? 1 : 0;
