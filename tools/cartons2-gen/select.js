#!/usr/bin/env node
/* Choisit les niveaux de la partie 2 parmi ce que gen.js et climb.js ont trouvé (out/*.jsonl), vérifie tout, et écrit
 * assets/js/app-jeu-cartons2-niveaux.js (compact).
 * Les 1 820 niveaux déjà publiés (base1820.json : la version à 1 820 niveaux, dont les 400 premiers de base400.json) ne changent
 * pas : identifiant, contenu, limites, numéro (560 à 2379). Chaque chapitre est agrandi à 300 niveaux (WANT) :
 *  - chapitres 1 à 20 : les 3 d'apprentissage en tête, puis tout le reste (anciens et neufs) rangé par difficulté ; les neufs sont
 *    pris sur toute l'échelle des candidats (les plus durs compris) ; identifiants p2-cNN-81 … p2-cNN-300 ;
 *  - grands mélanges (out/ch21-*) : un seul tas de neufs ; les plus durs → 23 « Extrême », les suivants → 22, puis 21 ;
 *    identifiants p2-c21-101…, p2-c22-101…, p2-c23-021… ; tant qu'il n'y a pas assez de candidats, c'est 23 qui attend ;
 *  - numéros : ceux des 1 820 ne bougent pas ; les neufs prennent 2380, 2381… dans l'ordre des chapitres et des identifiants
 *    (la partie 3 commence après).
 * Pas de doublon (rotations et miroirs compris) : ni entre eux, ni avec les 1 820, ni avec les 560 niveaux de la partie 1.
 * usage : node tools/cartons2-gen/select.js [--dry] [fichier de sortie]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '../..');
const E = require(`${REPO}/assets/js/app-jeu-cartons2-moteur.js`);
const D = require(`${REPO}/assets/js/app-jeu-defis-moteur.js`); require(`${REPO}/assets/js/app-jeu-defis-niveaux.js`);

const BASE = JSON.parse(fs.readFileSync(path.join(__dirname, 'base400.json'), 'utf8'));
const OLDCH = BASE.chapters;
const PUB = JSON.parse(fs.readFileSync(path.join(__dirname, 'base1820.json'), 'utf8')).levels; // les 1 820 publiés : intouchables
const OLD = PUB.map(l => ({...l, old: true}));
const WANT = 300;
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

const levels = [], report = [], chapters = OLDCH.map(c => ({...c, old: 80}));
const marginAt = rank => (rank <= 3 ? 3 : rank <= 12 ? 2 : rank <= 24 ? 1 : 0);
const idOf = (n, k) => `p2-c${String(n).padStart(2, '0')}-${String(k).padStart(n > 20 ? 3 : 2, '0')}`;
/** n candidats pris sur toute l'échelle (le plus facile et le plus dur compris) */
const spread = (list, n) => { if (list.length <= n) return list.slice(); const pick = new Set(); for (let k = 0; k < n; k++) pick.add(Math.round(k * (list.length - 1) / (n - 1))); for (let i = 0; pick.size < n; i++) pick.add(i); return [...pick].sort((a, b) => a - b).map(i => list[i]); };
for (const c of OLDCH) {
    const old = OLD.filter(l => l.ch === c.n).sort((a, b) => a.rank - b.rank);
    const learn = old.slice(0, 3), maxLearn = Math.max(...learn.map(l => l.d)), need = WANT - old.length;
    // 18 à 20 (trois mécanismes ou plus) : pas de nouveau sous 25, pour qu'ils restent en moyenne plus durs que les chapitres à un mécanisme
    const floor = c.n >= 18 ? 25 : -Infinity;
    const pool = uniq(cand.filter(x => x.ch === c.n && x.diff > maxLearn && x.diff >= floor).sort((a, b) => a.diff - b.diff || (a.t + a.o < b.t + b.o ? -1 : 1)));
    if (pool.length < need) console.log(`… chapitre ${c.n} : ${pool.length} nouveaux candidats (${need} voulus)`);
    const pick = spread(pool, need).sort((a, b) => a.diff - b.diff);
    const fresh = pick.map((x, k) => ({x, id: idOf(c.n, old.length + 1 + k), d: x.diff}));
    // la place à l'écran : apprentissage, puis tout par difficulté (à égalité, l'ancien d'abord ; les anciens gardent leurs limites)
    const order = [...learn.map(l => ({old: l, d: l.d})), ...[...old.slice(3).map(l => ({old: l, d: l.d})), ...fresh].sort((a, b) => a.d - b.d || (a.old ? 0 : 1) - (b.old ? 0 : 1))];
    order.forEach((o, k) => {
        const rank = k + 1;
        if (o.old) { const l = {...o.old, rank}; levels.push(l); return; }
        const lv = make(o.x, o.id, c.n, c.mech, marginAt(rank)); lv.rank = rank; levels.push(lv);
    });
    const ds = order.map(o => o.d);
    report.push({n: c.n, name: c.name, count: order.length, fresh: fresh.length, cand: cand.filter(x => x.ch === c.n).length, d: [ds[0], ds[ds.length - 1]], oldMax: Math.max(...old.map(l => l.d)), avg: Math.round(ds.reduce((a, b) => a + b, 0) / ds.length * 10) / 10});
}
// les grands mélanges : un niveau repris par climb.js (from = sa forme d'avant) remplace celui d'où il vient
const climbedFrom = new Set(cand.filter(x => x.from).map(x => x.from));
const mixPool = uniq(cand.filter(x => x.ch >= 21 && x.mech.length >= 3 && !climbedFrom.has(E.canon(x))).sort((a, b) => b.diff - a.diff));
{
    const oldOf = n => OLD.filter(l => l.ch === n);
    const need = {21: WANT - oldOf(21).length, 22: WANT - oldOf(22).length, 23: WANT - oldOf(23).length};
    // les bandes de difficulté (comme le veut tests/test-jeux-cartons2.js) : 21 reste sous le plus dur de 21 d'avant (max21) ;
    // 22 commence à 0,9 × max21 ; 23 : à partir du plus facile du 23 d'avant, autant que possible.
    // Variété : un niveau qui ferait passer un mécanisme au-delà de 55 % des neufs du chapitre passe son tour (repris s'il manque des niveaux).
    const max21 = Math.max(...oldOf(21).map(l => l.d)), groups = {};
    const takeFrom = (list, size, n) => {
        // le plafond compte aussi les niveaux d'avant du chapitre : jamais plus de 55 % du chapitre avec un même mécanisme
        // (s'il manque des candidats, on en prend moins plutôt que de dépasser 60 %)
        const old = oldOf(n), cnt = {};
        old.forEach(l => l.mech.forEach(m => { cnt[m] = (cnt[m] || 0) + 1; }));
        const G = [], fits = (x, r) => x.mech.every(m => (cnt[m] || 0) + 1 <= r * (old.length + G.length + 1));
        for (const x of list) { if (G.length >= size) break; if (!fits(x, 0.55)) continue; x.mech.forEach(m => { cnt[m] = (cnt[m] || 0) + 1; }); G.push(x); }
        for (const x of list) { if (G.length >= size) break; if (G.includes(x) || !fits(x, 0.6)) continue; x.mech.forEach(m => { cnt[m] = (cnt[m] || 0) + 1; }); G.push(x); }
        if (G.length < size) console.log(`… chapitre ${n} : ${G.length} neufs (${size} voulus)`);
        return G;
    };
    const asc = mixPool.slice().sort((a, b) => a.diff - b.diff);
    // 23 : au moins aussi dur que le plus facile du 23 d'avant (min23) ; 22 : entre 0,9 × max21 et min23
    const min23 = Math.min(...oldOf(23).map(l => l.d));
    groups[23] = takeFrom(asc.filter(x => x.diff >= min23).reverse(), need[23], 23);
    groups[22] = takeFrom(asc.filter(x => x.diff >= 0.9 * max21 && x.diff < min23), need[22], 22);
    groups[21] = takeFrom(asc.filter(x => x.diff <= max21 && !groups[22].includes(x) && !groups[23].includes(x)).reverse(), need[21], 21);
    for (const n of [21, 22, 23]) {
        const old = oldOf(n), G = groups[n].sort((a, b) => a.diff - b.diff);
        const fresh = G.map((x, k) => ({x, id: idOf(n, old.length + 1 + k), d: x.diff}));
        const order = [...old.map(l => ({old: l, d: l.d})), ...fresh].sort((a, b) => a.d - b.d || (a.old ? 0 : 1) - (b.old ? 0 : 1));
        order.forEach((o, k) => {
            if (o.old) { levels.push({...o.old, rank: k + 1}); return; }
            const lv = make(o.x, o.id, n, o.x.mech.slice().sort((a, b) => ALL13.indexOf(a) - ALL13.indexOf(b)), 0); lv.rank = k + 1; lv.mix = true; levels.push(lv);
        });
        const ds = order.map(o => o.d), all = [...old, ...G], cover = new Set(all.flatMap(x => x.mech));
        if (cover.size < 13) bad(`chapitre ${n} : ${cover.size} mécanismes sur 13`);
        chapters.push({n, icon: MIXNAMES.find(m => m[0] === n)[1], name: MIXNAMES.find(m => m[0] === n)[2], mech: ALL13.slice(), old: old.length});
        report.push({n, name: MIXNAMES.find(m => m[0] === n)[2], count: order.length, fresh: fresh.length, cand: mixPool.length, d: [ds[0], ds[ds.length - 1]], oldMax: Math.max(...old.map(l => l.d)), avg: Math.round(ds.reduce((a, b) => a + b, 0) / ds.length * 10) / 10, cover: cover.size});
    }
}
// les 1 820 publiés : rien de perdu ni de changé
for (const b of PUB) { const l = levels.find(x => x.id === b.id); if (!l || l.t !== b.t || l.o !== b.o || l.sol !== b.sol || l.ch !== b.ch || l.pushes !== b.pushes || l.pulls !== b.pulls || l.dark !== b.dark) bad(`${b.id} (déjà publié) : perdu ou changé`); }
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
 * Chapitres 1 à 13 : un mécanisme, 14 à 17 : deux, 18 à 20 : trois ou plus (3 d'apprentissage, puis de plus en plus durs) ;
 * 21 « Grand mélange · difficile », 22 « … très difficile », 23 « Extrême » : chaque niveau y mélange 3 mécanismes ou plus (les
 * siens), et chaque chapitre les couvre tous. ${chapters.map(c => `${c.n} : ${levels.filter(l => l.ch === c.n).length}`).join(' · ')} niveaux.
 * Les identifiants ne changent jamais (records « p2:<id> ») : p2-cNN-01 … 20 sont les 400 premiers niveaux (numéros 560 à 959),
 * puis p2-cNN-21 … 80 et p2-c21-001 … 100, p2-c22-001 … 100, p2-c23-001 … 020 (numéros 960 à 2379) ; les niveaux ajoutés ensuite
 * (p2-cNN-81…, p2-c21-101…, p2-c22-101…, p2-c23-021…) prennent les numéros 2380 et plus. Seule la place à l'écran (« Niveau 3-17 »)
 * suit la difficulté.
 * Par chapitre : ['ordre à l'écran (numéros des identifiants)', 'niveau 1', 'niveau 2', …] ; un niveau :
 *   'décor;objets;solution;difficulté;extras' — décor et objets en lignes séparées par « | », « !c<n> » = n fois c (n en base 36) ;
 *   solution abrégée (« 3r » = « rrr ») ; extras : q<limite de poussées>, p<tirages>, n<rayon de vue>, m<mécanismes, une lettre chacun>.
 */
(function (root) {
    'use strict';
    const C = root.LCNDA_CARTONS2 || (typeof require === 'function' ? require('./app-jeu-cartons2-moteur.js') : null);
    if (!C || C.LEVELS) { if (typeof module !== 'undefined' && module.exports) module.exports = C; return; }
    /* les chapitres : {n, icon, name, mech, old (combien de niveaux avant l'agrandissement à 300 : leurs numéros ne bougent pas)} */
    const CHAPTERS = [
${chapters.map(c => `        {n: ${c.n}, icon: ${q(c.icon)}, name: ${q(c.name)}, mech: [${c.mech.map(q).join(', ')}], old: ${c.old}},`).join('\n')}
    ];
    const RAW = [
${chapLines.join('\n')}
    ];
    const MECH = {${Object.entries(CODE).map(([k, v]) => `${v}: '${k}'`).join(', ')}};
    const unrle = s => s.replace(/!(.)([0-9a-z])/g, (_, c, n) => c.repeat(parseInt(n, 36)));
    C.CHAPTERS = CHAPTERS;
    C.LEVELS = []; C.byCh = new Map();
    /* les numéros : 560 + (chapitre − 1) × 20 + (rang − 1) pour les 400 premiers ; 960… pour les autres niveaux d'avant l'agrandissement
     * (dans l'ordre des chapitres et des identifiants) ; puis les niveaux ajoutés (identifiants après « old »), à la suite */
    C.NUM_BASE = 560;
    const NUMS = CHAPTERS.map((c, k) => new Array(RAW[k].length - 1));
    let num = 960;
    CHAPTERS.forEach((c, k) => { for (let i = 0; i < NUMS[k].length && i < c.old; i++) NUMS[k][i] = c.n <= 20 && i < 20 ? C.NUM_BASE + (c.n - 1) * 20 + i : num++; });
    CHAPTERS.forEach((c, k) => { for (let i = c.old; i < NUMS[k].length; i++) NUMS[k][i] = num++; });
    CHAPTERS.forEach((c, k) => {
        const [order, ...list] = RAW[k], ids = list.map((_, i) => \`p2-c\${String(c.n).padStart(2, '0')}-\${String(i + 1).padStart(c.n > 20 ? 3 : 2, '0')}\`);
        const nums = NUMS[k];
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
const args = process.argv.slice(2), dry = args.includes('--dry'), dest = args.find(a => !a.startsWith('--')) || `${REPO}/assets/js/app-jeu-cartons2-niveaux.js`;
if (!dry) { fs.writeFileSync(dest, js); fs.writeFileSync(path.join(__dirname, 'report.json'), JSON.stringify(report, null, 1) + '\n'); }
console.log(`${total} niveaux ${dry ? '(à blanc)' : 'écrits'} (${Math.round(Buffer.byteLength(js) / 1024)} Ko) · ${problems} problème(s) · ${cand.length} candidats`);
for (const r of report) console.log(`${String(r.n).padStart(2)} ${r.name.slice(0, 40).padEnd(40)} ${String(r.count).padStart(3)} (+${r.fresh}, candidats ${r.cand}) diff ${r.d.join('–')} (avant ≤ ${r.oldMax}) moy ${r.avg}${r.cover ? ` · mécanismes ${r.cover}` : ''}`);
process.exitCode = problems ? 1 : 0;
