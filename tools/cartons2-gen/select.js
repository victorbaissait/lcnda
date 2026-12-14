#!/usr/bin/env node
/* Choisit les niveaux de la partie 2 parmi ce que gen.js et climb.js ont trouvé (out/*.jsonl), vérifie tout, et écrit
 * assets/js/app-jeu-cartons2-niveaux.js (compact). Les 400 niveaux d'avant (base400.json) ne changent pas : identifiant,
 * contenu, limites, numéro (560 à 959).
 *  - chapitres 1 à 20 : 80 niveaux ; les 3 d'apprentissage d'avant en tête, puis tout le reste rangé par difficulté ;
 *    nouveaux identifiants p2-cNN-21 … p2-cNN-80 (un chapitre qui n'a pas encore 60 nouveaux candidats reste à 20) ;
 *  - grands mélanges (out/ch21-*) : un seul tas ; les 20 plus durs → 23 « Extrême », les 100 suivants → 22, les 100 suivants → 21 ;
 *    chaque chapitre couvre les 13 mécanismes ; identifiants p2-c21-001 … (tant qu'il n'y a pas 220 candidats : pas de 21 à 23) ;
 *  - numéros : 560 + rang d'avant pour les 400, puis 960, 961… pour les nouveaux, dans l'ordre des chapitres et des identifiants.
 * Pas de doublon (rotations et miroirs compris) : ni entre eux, ni avec les 400, ni avec les 560 niveaux de la partie 1.
 * usage : node tools/cartons2-gen/select.js [fichier de sortie]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '../..');
const E = require(`${REPO}/assets/js/app-jeu-cartons2-moteur.js`);
const D = require(`${REPO}/assets/js/app-jeu-defis-moteur.js`); require(`${REPO}/assets/js/app-jeu-defis-niveaux.js`);

const BASE = JSON.parse(fs.readFileSync(path.join(__dirname, 'base400.json'), 'utf8'));
const OLDCH = BASE.chapters, OLD = BASE.levels.map(l => ({...l, ch: Number(l.id.slice(4, 6)), mech: OLDCH.find(c => c.n === Number(l.id.slice(4, 6))).mech}));
const MIXNAMES = [[21, '🧩', 'Grand mélange · difficile'], [22, '⚡', 'Grand mélange · très difficile'], [23, '🔥', 'Extrême']];
const ALL13 = ['trappe', 'cire', 'sens', 'cotes', 'grand', 'lourd', 'chariot', 'cle', 'dalle', 'monte', 'noir', 'compte', 'deux'];
const CODE = {trappe: 't', cire: 'c', sens: 's', cotes: 'k', grand: 'g', lourd: 'h', chariot: 'p', cle: 'o', dalle: 'b', monte: 'm', noir: 'n', compte: 'q', deux: 'x'};

const OUT = path.join(__dirname, 'out');
const cand = [];
for (const f of fs.readdirSync(OUT).filter(x => x.endsWith('.jsonl')).sort()) for (const l of fs.readFileSync(path.join(OUT, f), 'utf8').split('\n')) if (l.trim()) { try { cand.push(JSON.parse(l)); } catch (_) { /* ligne coupée */ } }

const seen = new Map();
for (const rows of D.soko.LEVELS) {
    const t = rows.map(r => r.replace(/[$*@+]/g, ch => (ch === '*' || ch === '+' ? '.' : ' '))).join('|');
    const o = rows.map(r => [...r].map(ch => (ch === '$' || ch === '*' ? '$' : ch === '@' || ch === '+' ? '@' : ' ')).join('')).join('|');
    seen.set(E.canon({t, o}), 'partie 1');
}
for (const l of OLD) { const k = E.canon(l); if (seen.has(k)) throw new Error(`${l.id} doublon`); seen.set(k, l.id); }

let problems = 0;
const bad = m => { console.error('⛔ ' + m); problems++; };
const uniq = list => { const out = [], local = new Set(); for (const x of list) { const k = E.canon(x); if (seen.has(k) || local.has(k)) continue; local.add(k); out.push(x); } return out; };

/** vérifier un niveau et en faire l'objet du fichier */
function make(x, id, ch, mech, margin) {
    const lv = {id, ch, mech, t: x.t, o: x.o, sol: x.sol, d: x.diff, pushes: 0, pulls: 0, dark: 0};
    if (mech.includes('chariot')) lv.pulls = x.pulls;
    if (mech.includes('noir')) lv.dark = x.dark;
    if (mech.includes('compte')) {
        const best = E.search(E.parse({...lv, pushes: 0}), {max: 300000});
        if (!best.path) bad(`${id} : pas de solution trouvée pour la limite`);
        lv.pushes = (best.path ? best.cost : x.push) + margin;
        if (best.path && best.cost < x.push) lv.sol = E.pack(best.path);
    }
    const s = E.parse(lv), r = E.replay(s, lv.sol);
    if (!r.won) bad(`${id} : la solution ne gagne pas`);
    if (lv.pushes && r.pushes > lv.pushes) bad(`${id} : trop de poussées ${r.pushes} > ${lv.pushes}`);
    if (lv.pulls && r.pulls > lv.pulls) bad(`${id} : trop de tirages`);
    if (!lv.pulls && r.pulls) bad(`${id} : tirages sans chariot`);
    const rows = lv.t.split('|'); if (rows.length > 12 || Math.max(...rows.map(q => q.length)) > 13) bad(`${id} : trop grand`);
    if (mech.includes('noir') && !(lv.dark >= 1 && lv.dark <= 2)) bad(`${id} : rayon de vue`);
    seen.set(E.canon(lv), id);
    return lv;
}

const levels = [], report = [], chapters = OLDCH.map(c => ({...c}));
let nextNum = 960;
const marginAt = rank => (rank <= 3 ? 3 : rank <= 12 ? 2 : rank <= 24 ? 1 : 0);
for (const c of OLDCH) {
    const old = OLD.filter(l => l.ch === c.n).map(l => ({...l}));
    const learn = old.slice(0, 3), maxLearn = Math.max(...learn.map(l => l.d));
    const pool = uniq(cand.filter(x => x.ch === c.n && x.diff > maxLearn).sort((a, b) => a.diff - b.diff || (a.t + a.o < b.t + b.o ? -1 : 1)));
    let pick = [];
    if (pool.length >= 60) { for (let k = 0; k < 60; k++) pick.push(pool[Math.round(k * (pool.length - 1) / 59)]); pick = [...new Set(pick)]; for (const x of pool) { if (pick.length >= 60) break; if (!pick.includes(x)) pick.push(x); } }
    else console.log(`… chapitre ${c.n} : ${pool.length} nouveaux candidats (60 voulus) : il reste à 20 pour l'instant`);
    pick.sort((a, b) => a.diff - b.diff);
    // la place à l'écran : apprentissage, puis tout par difficulté (les anciens gardent leurs limites)
    const fresh = pick.map((x, k) => ({x, id: `p2-c${String(c.n).padStart(2, '0')}-${String(21 + k).padStart(2, '0')}`, d: x.diff}));
    const order = [...learn.map(l => ({old: l, d: l.d})), ...[...old.slice(3).map(l => ({old: l, d: l.d})), ...fresh].sort((a, b) => a.d - b.d)];
    order.forEach((o, k) => {
        const rank = k + 1;
        if (o.old) { const l = o.old; l.rank = rank; l.num = 560 + (c.n - 1) * 20 + (Number(l.id.slice(7, 9)) - 1); levels.push(l); return; }
        const lv = make(o.x, o.id, c.n, c.mech, marginAt(rank)); lv.rank = rank; o.lv = lv; levels.push(lv);
    });
    fresh.forEach(f => { levels.find(y => y.id === f.id).num = nextNum++; });
    const ds = order.map(o => o.d);
    report.push({n: c.n, name: c.name, count: order.length, cand: cand.filter(x => x.ch === c.n).length, d: [ds[0], ds[ds.length - 1]], avg: Math.round(ds.reduce((a, b) => a + b, 0) / ds.length * 10) / 10});
}
// les grands mélanges : un niveau repris par climb.js (from = sa forme d'avant) remplace celui d'où il vient
const climbedFrom = new Set(cand.filter(x => x.from).map(x => x.from));
const mixPool = uniq(cand.filter(x => x.ch >= 21 && x.mech.length >= 3 && !climbedFrom.has(E.canon(x))).sort((a, b) => b.diff - a.diff));
if (mixPool.length >= 220) {
    // du plus dur au plus facile : 20 pour le 23, 100 pour le 22, 100 pour le 21 ; variété : un niveau qui ferait passer un mécanisme
    // au-delà de 55 % du chapitre attend le chapitre suivant
    const groups = {}, left = mixPool.slice();
    for (const [n, size] of [[23, 20], [22, 100], [21, 100]]) {
        const G = groups[n] = [], cnt = {}, cap = Math.floor(size * 0.55);
        for (let i = 0; i < left.length && G.length < size;) {
            const x = left[i]; if (x.mech.some(m => (cnt[m] || 0) >= cap)) { i++; continue; }
            x.mech.forEach(m => { cnt[m] = (cnt[m] || 0) + 1; }); G.push(x); left.splice(i, 1);
        }
    }
    const rest = left;
    // chaque chapitre couvre les 13 mécanismes : sinon on prend le plus dur qui l'a dans les chapitres plus faciles (ou le reste),
    // en échange du plus facile dont le chapitre peut se passer
    for (const [hi, lows] of [[23, [22, 21]], [22, [21]], [21, []]]) {
        for (const m of ALL13) {
            const G = groups[hi]; if (G.some(x => x.mech.includes(m))) continue;
            const srcs = [...lows.map(n => groups[n]), rest], cands = srcs.flatMap(a => a.filter(x => x.mech.includes(m)));
            const need = n => n !== hi && groups[n] && groups[n].filter(x => x.mech.includes(m)).length <= 1; // ne pas en priver un chapitre qui n'en a qu'un
            const inn = cands.filter(x => !lows.some(n => need(n) && groups[n].includes(x))).sort((a, b) => b.diff - a.diff)[0];
            if (!inn) { bad(`chapitre ${hi} : aucun niveau avec ${m}`); continue; }
            const src = srcs.find(a => a.includes(inn));
            G.sort((a, b) => b.diff - a.diff);
            const outIdx = [...G.keys()].reverse().find(i => G[i].mech.every(q => q === m || G.some((y, j) => j !== i && y.mech.includes(q))));
            const out = G[outIdx]; G[outIdx] = inn; src.splice(src.indexOf(inn), 1, out);
        }
    }
    for (const n of [21, 22, 23]) {
        const G = groups[n].sort((a, b) => a.diff - b.diff);
        G.forEach((x, k) => {
            const id = `p2-c${n}-${String(k + 1).padStart(3, '0')}`;
            const lv = make(x, id, n, x.mech.slice().sort((a, b) => ALL13.indexOf(a) - ALL13.indexOf(b)), 0); lv.rank = k + 1; lv.mix = true; lv.num = nextNum++; levels.push(lv);
        });
        const ds = G.map(x => x.diff), cover = new Set(G.flatMap(x => x.mech));
        chapters.push({n, icon: MIXNAMES.find(m => m[0] === n)[1], name: MIXNAMES.find(m => m[0] === n)[2], mech: ALL13.slice()});
        report.push({n, name: MIXNAMES.find(m => m[0] === n)[2], count: G.length, cand: mixPool.length, d: [ds[0], ds[ds.length - 1]], avg: Math.round(ds.reduce((a, b) => a + b, 0) / ds.length * 10) / 10, cover: cover.size});
    }
} else console.log(`… grands mélanges : ${mixPool.length} candidats (220 voulus) : pas encore de chapitres 21 à 23`);

/* ─── le fichier, compact ─── */
// une ligne de décor ou d'objets : les suites de 4 caractères pareils ou plus → « !c<nombre en base 36> »
const rle = s => s.replace(/(.)\1{3,}/g, (m, c) => `!${c}${m.length.toString(36)}`);
const enc = l => {
    const x = []; if (l.pushes) x.push(`q${l.pushes}`); if (l.pulls) x.push(`p${l.pulls}`); if (l.dark) x.push(`n${l.dark}`); if (l.mix) x.push(`m${l.mech.map(m => CODE[m]).join('')}`);
    return [rle(l.t), rle(l.o), l.sol, l.d, x.join(',')].join(';');
};
const q = v => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const idNum = l => Number(l.id.slice(7));
const chapLines = chapters.map(c => {
    const L = levels.filter(l => l.ch === c.n), byId = L.slice().sort((a, b) => idNum(a) - idNum(b));
    byId.forEach((l, k) => { if (idNum(l) !== k + 1) bad(`${l.id} : trou dans les identifiants`); });
    const order = L.slice().sort((a, b) => a.rank - b.rank).map(idNum);
    return `        // ── ${c.n} · ${c.name} : ${L.length} niveaux\n        [${q(order.join(','))},\n${byId.map(l => `         ${q(enc(l))},`).join('\n')}\n        ],`;
});
const total = levels.length;
const js = `/* LCNDA — 📦 Pousse-cartons des archives, partie 2 « Salles spéciales » : les ${total} niveaux (le moteur : app-jeu-cartons2-moteur.js).
 * Chargé à la demande (groupe « cartons2 » de app-a-la-demande.js), au premier passage en partie 2 ; marche aussi dans Node.
 * Fichier ÉCRIT PAR tools/cartons2-gen/select.js (ne pas modifier à la main) : des niveaux ORIGINAUX, faits par un générateur
 * (tools/cartons2-gen/gen.js) et non recopiés d'une collection : une salle tirée au hasard, les cases spéciales, les cartons et
 * les emplacements ; le résolveur les vérifie, de petites mutations montent la difficulté, et l'on garde un niveau seulement si
 * ses mécanismes servent vraiment. Doublons écartés (rotations et miroirs compris, partie 1 comprise).
 * Chapitres 1 à 13 : un mécanisme, 14 à 17 : deux, 18 à 20 : trois ou plus (80 niveaux : 3 d'apprentissage, puis de plus en plus
 * durs) ; 21 « Grand mélange · difficile » et 22 « … très difficile » (100), 23 « Extrême » (20) : chaque niveau y mélange
 * 3 mécanismes ou plus (les siens), et chaque chapitre les couvre tous.
 * Les identifiants ne changent jamais (records « p2:<id> ») : p2-cNN-01 … 20 sont les 400 premiers niveaux (numéros 560 à 959),
 * p2-cNN-21 … 80 et p2-c21-001 … les suivants (numéros 960 et plus). Seule la place à l'écran (« Niveau 3-17 ») suit la difficulté.
 * Par chapitre : ['ordre à l'écran (numéros des identifiants)', 'niveau 1', 'niveau 2', …] ; un niveau :
 *   'décor;objets;solution;difficulté;extras' — décor et objets en lignes séparées par « | », « !c<n> » = n fois c (n en base 36) ;
 *   solution abrégée (« 3r » = « rrr ») ; extras : q<limite de poussées>, p<tirages>, n<rayon de vue>, m<mécanismes, une lettre chacun>.
 */
(function (root) {
    'use strict';
    const C = root.LCNDA_CARTONS2 || (typeof require === 'function' ? require('./app-jeu-cartons2-moteur.js') : null);
    if (!C || C.LEVELS) { if (typeof module !== 'undefined' && module.exports) module.exports = C; return; }
    /* les chapitres : {n, icon, name, mech} */
    const CHAPTERS = [
${chapters.map(c => `        {n: ${c.n}, icon: ${q(c.icon)}, name: ${q(c.name)}, mech: [${c.mech.map(q).join(', ')}]},`).join('\n')}
    ];
    const RAW = [
${chapLines.join('\n')}
    ];
    const MECH = {${Object.entries(CODE).map(([k, v]) => `${v}: '${k}'`).join(', ')}};
    const unrle = s => s.replace(/!(.)([0-9a-z])/g, (_, c, n) => c.repeat(parseInt(n, 36)));
    C.CHAPTERS = CHAPTERS;
    C.LEVELS = []; C.byCh = new Map();
    /* les numéros : 560 + (chapitre − 1) × 20 + (rang − 1) pour les 400 premiers ; 960, 961… pour les suivants, dans l'ordre des identifiants */
    C.NUM_BASE = 560;
    let num = 960;
    CHAPTERS.forEach((c, k) => {
        const [order, ...list] = RAW[k], ids = list.map((_, i) => \`p2-c\${String(c.n).padStart(2, '0')}-\${String(i + 1).padStart(c.n > 20 ? 3 : 2, '0')}\`);
        const nums = ids.map((_, i) => (c.n <= 20 && i < 20 ? C.NUM_BASE + (c.n - 1) * 20 + i : num++));
        const L = (order ? order.split(',') : []).map((x, r) => {
            const i = Number(x) - 1, [t, o, sol, d, ex = ''] = list[i].split(';');
            const lv = {id: ids[i], ch: c.n, rank: r + 1, mech: c.mech, mix: false, t: unrle(t), o: unrle(o), sol, d: Number(d), pushes: 0, pulls: 0, dark: 0, num: nums[i]};
            for (const e of ex ? ex.split(',') : []) { const v = e.slice(1); if (e[0] === 'q') lv.pushes = Number(v); else if (e[0] === 'p') lv.pulls = Number(v); else if (e[0] === 'n') lv.dark = Number(v); else if (e[0] === 'm') { lv.mech = [...v].map(ch => MECH[ch]); lv.mix = true; } }
            return lv;
        });
        C.byCh.set(c.n, L); C.LEVELS.push(...L);
    });
    C.byId = new Map(C.LEVELS.map(l => [l.id, l]));
    C.byNum = new Map(C.LEVELS.map(l => [l.num, l]));
    C.numOf = id => C.byId.get(id)?.num ?? -1;
    C.idOfNum = n => C.byNum.get(Number(n))?.id || '';
    C.recordKey = id => \`p2:\${id}\`;
    if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
`;
const dest = process.argv[2] || `${REPO}/assets/js/app-jeu-cartons2-niveaux.js`;
fs.writeFileSync(dest, js);
fs.writeFileSync(path.join(__dirname, 'report.json'), JSON.stringify(report, null, 1) + '\n');
console.log(`${total} niveaux écrits (${Math.round(Buffer.byteLength(js) / 1024)} Ko) · ${problems} problème(s) · ${cand.length} candidats`);
for (const r of report) console.log(`${String(r.n).padStart(2)} ${r.name.slice(0, 60).padEnd(60)} ${String(r.count).padStart(3)} (candidats ${r.cand}) diff ${r.d.join('–')} moy ${r.avg}${r.cover ? ` · mécanismes ${r.cover}` : ''}`);
process.exitCode = problems ? 1 : 0;
