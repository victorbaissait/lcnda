/* Jeux traditionnels (assets/js/app-jeu-trad*.js) : charger le cadre, une fiche et son moteur dans Node, sans navigateur, et les éprouver.
 *   const J = require('./lib/jeux-trad.js'); const Z = J.lot(1); J.eprouver(Z, 'surakarta', {parties: 4, reglages: [{}, {grid: '7'}]})
 * JT_VITE=1 : une seule partie par réglage et pas d'ordinateur (pendant qu'on dessine). Un dessin est toujours à plat : ni dégradé, ni ombre floue.
 * lot(n) : {defs (Map clé → fiche), engines, D (dessins), L (logique)}. eprouver : règle, réglages, parties jouées au hasard jusqu'au bout,
 * ordinateur aux trois niveaux, points à toucher ↔ coups permis, coups écrits en mots, dessin sans erreur, partie rejouée à l'identique. */
'use strict';
const path = require('path'), vm = require('vm'), fs = require('fs'), assert = require('assert');
const JS = path.join(__dirname, '..', '..', 'assets', 'js'), read = f => fs.readFileSync(path.join(JS, f), 'utf8');
function monde() {
    const w = {}; const box = {window: w, console, setTimeout, clearTimeout, setInterval, clearInterval, performance: {now: () => Number(process.hrtime.bigint()) / 1e6}, Math, Date, JSON, Map, Set, Promise, requestAnimationFrame: f => setTimeout(() => f(0), 0), cancelAnimationFrame: clearTimeout, URL, TextEncoder, Uint8Array, Uint32Array, Int32Array, Int16Array, Int8Array, Float64Array, Float32Array, structuredClone};
    w.document = undefined; w.addEventListener = () => {}; box.globalThis = box; box.document = {body: {classList: {contains: () => false}}, addEventListener: () => {}, querySelector: () => null, createElement: () => ({style: {}})}; box.localStorage = {getItem: () => null, setItem: () => {}}; box.navigator = {}; vm.createContext(box);
    w.LCNDA_I18N = require('../../assets/js/app-i18n.js'); w.LCNDA_APP = {esc: v => String(v ?? ''), plural: w.LCNDA_I18N.plural}; w.LCNDA_EXT = {}; w.matchMedia = () => ({matches: false, addEventListener: () => {}});
    return {w, box, run: f => vm.runInContext(read(f), box, {filename: f})};
}
/** charge le cadre et le lot n (app-jeu-trad<n>.js et son moteur) ; les fiches passent par le vrai register */
function lot(n, avant = []) {
    const {w, run} = monde(), defs = new Map(), extra = [...avant];
    run('app-jeu-famille-logique.js'); run('app-jeu-trad-dessin.js'); run('app-jeu-plateau5-recherche.js'); extra.forEach(run);
    w.LCNDA_JEUX_FAMILLE = {register: d => defs.set(d.key, {...(defs.get(d.key) || {}), carte: d})};
    w.LCNDA_JEUX_PLATEAU = {cleanAi: v => (['facile', 'moyen', 'difficile'].includes(v) ? v : ''), calm: () => true, levelSelect: () => '', records: {add: () => {}}};
    run('app-jeu-trad.js'); if (fs.existsSync(path.join(JS, `app-jeu-trad${n}-moteur.js`))) run(`app-jeu-trad${n}-moteur.js`); run(`app-jeu-trad${n}.js`);
    for (const [k, d] of w.LCNDA_JEUX_TRAD.DEFS) defs.set(k, {...(defs.get(k) || {}), d});
    return {w, defs, D: w.LCNDA_JEUX_DESSIN, L: w.LCNDA_JEUX_LOGIQUE, Z: w.LCNDA_JEUX_TRAD, engines: w[`LCNDA_JEUX_TRAD${n}`]};
}
/** des ancêtres inventés, comme ceux que le cadre donne aux moteurs */
const gens = n => Array.from({length: n}, (_, i) => ({id: 100 + i, first: ['Jean', 'Marie', 'Pierre', 'Anne', 'Louis', 'Jeanne'][i % 6], last: ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'][i % 4], name: `${['Jean', 'Marie', 'Pierre', 'Anne', 'Louis', 'Jeanne'][i % 6]} ${['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'][i % 4]}`, g: i % 2 ? 'f' : 'm', by: 1720 + (i * 13) % 180, dy: 1780 + (i * 17) % 160, job: ['laboureur', 'fileuse', 'maçon', ''][i % 4], btown: ['Eymoutiers', 'Limoges', 'Bugeat'][i % 3], gen: 2 + i % 6, side: i % 2 ? 'pere' : 'mere', photo: ''}));
function config(Z, d, r = {}, seed = 'essai') {
    const min = d.players?.min || 2, nb = r.joueurs || min, c = {...(d.defaults?.() || {}), ...r, seed, players: Array.from({length: nb}, (_, i) => ({name: ['Anne', 'Jean', 'Lou', 'Marc', 'Rose', 'Paul'][i % 6] + (i > 5 ? i : ''), color: d.colors?.[i] || Z.D.PLAYERS[i % 10], ai: ''}))}; delete c.joueurs;
    Z.Z.cleanFields(d, c); return d.clean ? d.clean(c) || c : c;
}
const phrase = (x, ou) => { assert.ok(Array.isArray(x) ? typeof x[0] === 'string' && x[0] : typeof x === 'string', `${ou} : une phrase est attendue, reçu ${JSON.stringify(x)}`); for (const m of (Array.isArray(x) ? x[0] : x).match(/\{(\w+)\}/g) || []) assert.ok(Array.isArray(x) && x[1] && x[1][m.slice(1, -1)] != null, `${ou} : il manque ${m} dans « ${Array.isArray(x) ? x[0] : x} »`); };
/** une partie complète, menée par choisir(s, legal, X) */
function partie(Z, key, r, seed, choisir, max = 1200) {
    const d = Z.defs.get(key).d, E = d.engine(), c = config(Z, d, r, seed); let people = gens(Math.max(0, d.people ? d.people(c) : 0)); if (d.pick && people.length) people = d.pick(people, c, Z.L.rng(seed)) || people;
    if (d.prepare) { const p = d.prepare(c, people, {people}); if (p && typeof p.then !== 'function' && !p.error) Object.assign(c, p); }
    const s = E.create(c, Z.Z.makeX(c, people, 0)), moves = []; assert.ok(s && !s.error, `${key} : la partie commence`);
    while (!s.over && moves.length < max) {
        const L = E.legal(s, c); assert.ok(Array.isArray(L), `${key} : legal rend une liste`); if (!L.length) assert.fail(`${key} : plus de coup permis alors que la partie n'est pas finie (${moves.length} coups)`);
        const m = choisir({s, L, E, c, d, X: Z.Z.makeX(c, people, `t${moves.length}`), moves, people}); assert.ok(m != null, `${key} : un coup est choisi`);
        phrase(E.tell(s, m, c), `${key} tell`); const info = E.play(s, JSON.parse(JSON.stringify(m)), c, Z.Z.makeX(c, people, moves.length + 1)); if (info?.say) phrase(info.say, `${key} say`); moves.push(JSON.parse(JSON.stringify(m)));
    }
    return {d, E, c, s, moves, people};
}
function dessin(Z, key, p, o = {}) {
    Z.D.theme(p.c.fond === 'sombre' ? 'sombre' : 'clair', {print: !!o.print, contrast: !!p.c.contrast});
    const {E, c, s, people} = p, [W, H] = E.size(c), f = Z.D.fake(W, H), g = f.getContext('2d'), v = {D: Z.D, W, H, sel: null, pts: [], t: 1, m: null, info: null, prev: null, hint: null, last: p.moves[p.moves.length - 1] || null, people, names: c.players.map(x => x.name), colors: c.players.map(x => x.color), me: null, aim: null, now: 0, print: false, big: !!c.big, contrast: !!c.contrast, sign: !!c.sign, line: c.line || '', bg: c.bg || '', T: x => x, say: x => (Array.isArray(x) ? x[0] : x), size: n => n, cache: (n, fn) => { const x = Z.D.off(W, H, fn, 1); g.drawImage(x, 0, 0, W, H); f._log.bad += x._log?.bad || 0; f._log.n += x._log?.n || 0; f._log.soft += x._log?.soft || 0; return x; }, ...o};
    E.draw(g, o.s || s, c, v); assert.equal(f._log.bad, 0, `${key} : aucun nombre faux dans le dessin`); assert.ok(f._log.n > 20, `${key} : quelque chose est dessiné`); assert.equal(f._log.soft, 0, `${key} : tout est à plat (aucun dégradé, aucune ombre floue)`); return f._log;
}
/** toutes les vérifications d'un jeu ; rend un petit bilan */
function eprouver(Z, key, {parties = 3, reglages = [{}], max = 1200, ia = ['facile', 'moyen', 'difficile'], iaMs = 2500, seul = false, avantageux = null} = {}) {
    if (process.env.JT_VITE) { parties = 1; ia = []; }
    const f = Z.defs.get(key); assert.ok(f?.d && f.carte, `${key} est inscrit`); const {d} = f, E = d.engine(), bilan = {coups: [], ia: []}; assert.ok(E, `${key} : le moteur est là`);
    for (const k of ['size', 'create', 'legal', 'play', 'tell', 'points', 'tap', 'draw', 'result']) assert.equal(typeof E[k], 'function', `${key} : ${k}()`);
    for (const t of [d.label, d.short, d.title, d.desc]) assert.ok(t && !/["']/.test(t), `${key} : textes de la fiche (« ’ » et non « ' »)`);
    assert.ok(d.hist && d.hist[0], `${key} : d'où il vient`);
    for (const x of Z.Z.fieldsOf(d)) { assert.ok(x.k && x.label, `${key} : champ ${x.k}`); if (x.choices) { assert.equal(new Set(x.choices.map(y => String(y[0]))).size, x.choices.length, `${key} : choix de ${x.k} en double`); assert.ok(x.choices.some(y => String(y[0]) === String(x.def ?? x.choices[0][0])), `${key} : départ de ${x.k}`); } }
    for (const r of [...reglages, ...(d.ready || []).map(x => x.cfg)]) {
        const c = config(Z, d, r); const regle = Z.Z.rulesHtml(d, c); assert.ok(regle.length > 120 && !/undefined|\[object|NaN/.test(regle), `${key} : la règle est écrite`);
        for (let n = 0; n < parties; n++) {
            const seed = `${key}-${JSON.stringify(r)}-${n}`, R = Z.L.rng(`${seed}:hasard`); let vus = 0;
            const p = partie(Z, key, r, seed, ({s, L, E: e, c: cc}) => {
                // ce qu'on peut toucher mène à un coup permis (en 1 ou plusieurs touchers) — essayé de temps en temps
                if (vus++ % 9 === 0 && !e.aim) { const P = e.points(s, cc, null, {me: s.turn}); assert.ok(Array.isArray(P), `${key} : points()`); const [W, H] = e.size(cc); for (const x of P) { phrase(x.label, `${key} point`); if (x.k !== 'btn') assert.ok(x.x >= -2 && x.y >= -2 && x.x <= W + 2 && x.y <= H + 2 && (x.r > 0 || (x.w > 0 && x.h > 0)), `${key} : un point sort du plateau ${JSON.stringify(x)}`); } assert.ok(P.length, `${key} : rien à toucher`); assert.equal(new Set(P.map(x => String(x.id))).size, P.length, `${key} : deux points ont le même nom`);
                    let sel = null, move = null; for (let k = 0; k < 40 && !move; k++) { const Q = e.points(s, cc, sel, {me: s.turn}), x = Q[Math.floor(R() * Q.length)]; if (!x) break; const t = e.tap(s, cc, String(x.id), sel) || {}; if (t.move) move = t.move; else if ('sel' in t) sel = t.sel; } if (move) return move; }
                return L[Math.floor(R() * L.length)];
            }, max);
            if (p.s.over) { const g = p.E.result(p.s, p.c); assert.ok(g && (g.draw || Array.isArray(g.win)), `${key} : un résultat`); if (g.text) phrase(g.text, `${key} résultat`); } else assert.ok(p.moves.length >= max, `${key} : fin`);
            bilan.coups.push(p.moves.length);
            // la même graine et les mêmes coups redonnent la même partie (↶, revoir, reprendre)
            const s2 = p.E.create(p.c, Z.Z.makeX(p.c, p.people, 0)); p.moves.forEach((m, i) => p.E.play(s2, JSON.parse(JSON.stringify(m)), p.c, Z.Z.makeX(p.c, p.people, i + 1))); assert.equal(JSON.stringify(s2), JSON.stringify(p.s), `${key} : la partie rejouée est la même`);
            assert.equal(JSON.stringify(JSON.parse(JSON.stringify(p.s))), JSON.stringify(p.s), `${key} : l'état se garde (JSON)`);
            dessin(Z, key, p); const s0 = p.E.create(p.c, Z.Z.makeX(p.c, p.people, 0)); dessin(Z, key, {...p, s: s0, moves: []}); dessin(Z, key, {...p, s: s0, moves: []}, {print: true});
            if (p.moves.length) { const prev = p.E.create(p.c, Z.Z.makeX(p.c, p.people, 0)), k = Math.floor(p.moves.length / 2); for (let i = 0; i < k; i++) p.E.play(prev, JSON.parse(JSON.stringify(p.moves[i])), p.c, Z.Z.makeX(p.c, p.people, i + 1)); const s1 = JSON.parse(JSON.stringify(prev)), info = p.E.play(s1, JSON.parse(JSON.stringify(p.moves[k])), p.c, Z.Z.makeX(p.c, p.people, k + 1)); for (const t of [0, .4, 1]) dessin(Z, key, {...p, s: s1, moves: p.moves.slice(0, k + 1)}, {prev, m: p.moves[k], info, t}); }
        }
    }
    if (d.ai) for (const niveau of ia) {
        const t = []; const p = partie(Z, key, {...reglages[0]}, `${key}-ia-${niveau}`, ({s, L, E: e, c, X, moves}) => { if (s.turn !== 0 || seul) { const t0 = Date.now(), m = e.ai(JSON.parse(JSON.stringify(s)), c, niveau, X); t.push(Date.now() - t0); if (m != null) return m; } return L[Math.floor(X.rand() * L.length)]; }, 160);
        const mx = Math.max(...t, 0); assert.ok(mx < iaMs, `${key} : l'ordinateur ${niveau} répond en ${mx} ms (au plus ${iaMs})`); bilan.ia.push(`${niveau} ${p.moves.length} coups, ${mx} ms${p.s.over ? `, gagne ${JSON.stringify(p.E.result(p.s, p.c).win)}` : ''}`);
        if (p.E.hint) p.E.hint(p.E.create(p.c, Z.Z.makeX(p.c, p.people, 0)), p.c, Z.Z.makeX(p.c, p.people, 'aide'));
    }
    if (avantageux) avantageux(Z, bilan); return bilan;
}
module.exports = {lot, monde, gens, config, partie, dessin, eprouver, phrase};
