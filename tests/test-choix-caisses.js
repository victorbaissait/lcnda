'use strict';
/**
 * 📦 Pousse-cartons : 300 niveaux dans chaque chapitre des parties 2 et 3.
 *     node tests/test-choix-caisses.js
 * Les niveaux d’avant n’ont pas changé ; les niveaux ajoutés se résolvent avec le moteur du jeu, utilisent les mécanismes annoncés,
 * et ne sont ni des copies, ni des miroirs ou rotations, ni des salles « à deux ou trois cases près » d’un autre niveau.
 */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const C2 = require('../assets/js/app-jeu-cartons2-moteur.js'); require('../assets/js/app-jeu-cartons2-niveaux.js');
const C3 = require('../assets/js/app-jeu-cartons3-moteur.js'); require('../assets/js/app-jeu-cartons3-niveaux.js');
const D = require('../assets/js/app-jeu-defis-moteur.js'); require('../assets/js/app-jeu-defis-niveaux.js');

let failures = 0;
function t(name, fn) { try { fn(); console.log('  ✓ ' + name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + String(e && e.message || e).split('\n')[0]); } }
const hash = a => crypto.createHash('sha256').update(a.join('\n')).digest('hex').slice(0, 16);
/* les niveaux d’avant : combien il y en avait dans les chapitres complétés (identifiants 1 à ce nombre) */
const BEFORE2 = {18: 273, 20: 173, 22: 180, 23: 22}, BEFORE3 = {17: 92};
const added2 = C2.LEVELS.filter(l => Number(l.id.slice(7)) > (BEFORE2[l.ch] ?? Infinity));
const added3 = C3.LEVELS.filter(l => Number(l.id.slice(7)) > (BEFORE3[l.ch] ?? Infinity));

t('300 niveaux dans chacun des 23 chapitres de la partie 2 et des 19 de la partie 3', () => {
    assert.equal(C2.CHAPTERS.length, 23); assert.equal(C3.CHAPTERS.length, 19);
    for (const [E, part] of [[C2, 2], [C3, 3]]) for (const c of E.CHAPTERS) {
        const L = E.byCh.get(c.n); assert.equal(L.length, 300, `partie ${part}, chapitre ${c.n} : ${L.length}`);
        const ids = L.map(l => Number(l.id.slice(7))).sort((a, b) => a - b); ids.forEach((x, k) => assert.equal(x, k + 1, `chapitre ${c.n} : identifiants`));
        L.forEach((l, k) => { assert.equal(l.rank, k + 1, l.id); if (k) assert.ok(l.d >= L[k - 1].d || (part === 2 && k < 3), `${l.id} : difficulté`); });
    }
    assert.equal(added2.length, 27 + 127 + 120 + 278); assert.equal(added3.length, 208);
});
t('les niveaux d’avant sont intacts (identifiant, salle, solution, limites ; et le numéro en partie 2)', () => {
    const new2 = new Set(added2.map(l => l.id)), new3 = new Set(added3.map(l => l.id));
    assert.equal(hash(C2.LEVELS.filter(l => !new2.has(l.id)).map(l => [l.id, l.num, l.t, l.o, l.sol, l.d, l.pushes, l.pulls, l.dark, l.mech].join(';')).sort()), 'd51a5ae690b0310a');
    assert.equal(hash(C3.LEVELS.filter(l => !new3.has(l.id)).map(l => [l.id, l.t, l.o, l.sol, l.d, l.mech, l.ans, l.eau, l.ronde].join(';')).sort()), 'e67ee02eacc1a0d6');
    for (const E of [C2, C3]) { assert.equal(new Set(E.LEVELS.map(l => l.num)).size, E.LEVELS.length); E.LEVELS.forEach(l => assert.equal(E.idOfNum(l.num), l.id)); }
    assert.ok(Math.min(...C3.LEVELS.map(l => l.num)) > Math.max(...C2.LEVELS.map(l => l.num)), 'les numéros de la partie 3 après ceux de la partie 2');
});
/** la solution rejouée case par case : gagne, sans dépasser les limites ; au moins 4 poussées et 3 changements de direction */
function turns(E, sol) { let n = 0, last = ''; for (const a of E.unpack(sol)) { const d = a.toLowerCase(); if (d === 'x') continue; if (last && d !== last) n++; last = d; } return n; }
t('partie 2 : chaque niveau ajouté est résolu par le moteur du jeu et se sert de ses mécanismes', () => {
    for (const lv of added2) {
        const s = C2.parse(lv), used = new Set(); assert.equal(C2.won(s), false, lv.id);
        for (const a of C2.unpack(lv.sol)) {
            const r = C2.move(s, a); assert.ok(r.moved, `${lv.id} : un pas refusé`); if (r.swapped) { used.add('deux'); continue; }
            const ch = r.ch || {}, b = ch.box, at = i => s.map[i];
            if ('<>^v'.includes(at(ch.to))) used.add('sens'); if ('123'.includes(at(ch.to))) used.add('cle'); if (at(ch.to) === '=') used.add('dalle'); if (ch.lift) used.add('monte'); if (r.pulled) used.add('chariot');
            if (!b) continue;
            if (b.fell !== undefined) used.add('trappe'); if (b.slid >= 2) used.add('cire'); if (b.lift) used.add('monte'); if (b.heavy) used.add('lourd'); if (b.big) used.add('grand');
            if (b.to >= 0 && '<>^v'.includes(at(b.to))) used.add('sens'); if (b.to >= 0 && at(b.to) === '=') used.add('dalle');
        }
        assert.ok(C2.won(s), `${lv.id} : pas gagné`);
        if (/[a-e]/.test(lv.t)) used.add('cotes'); if (lv.dark) used.add('noir'); if (lv.pushes) { used.add('compte'); assert.ok(s.pushes <= lv.pushes, `${lv.id} : trop de poussées`); }
        if (lv.pulls) assert.ok(s.pulls <= lv.pulls, lv.id); else assert.equal(s.pulls, 0, lv.id);
        lv.mech.forEach(m => assert.ok(used.has(m), `${lv.id} : ${m} ne sert pas`));
        assert.ok(turns(C2, lv.sol) >= 3, `${lv.id} : trop simple`);
    }
});
t('partie 2, chapitres 18 et 20 : sans le mécanisme (chariot, dalle, trappe, second archiviste) c’est impossible (un niveau sur 10)', () => {
    const variant = (lv, f) => { const T = lv.t.split('|').map(r => [...r]), O = lv.o.split('|').map(r => [...r]), x = {...lv}; f(T, O); return {...x, t: T.map(r => r.join('')).join('|'), o: O.map(r => r.join('')).join('|')}; };
    const impossible = lv => { const r = C2.search(C2.parse(lv), {max: 400000, ms: 120000}); return !r.path && r.full; };
    const wall = chs => T => T.forEach(r => r.forEach((ch, c) => { if (chs.includes(ch)) r[c] = '#'; }));
    for (const lv of added2.filter((l, k) => (l.ch === 18 || l.ch === 20) && k % 10 === 0)) {
        if (lv.mech.includes('chariot')) assert.ok(impossible({...lv, pulls: 0}), `${lv.id} : sans chariot`);
        if (lv.mech.includes('trappe')) assert.ok(impossible(variant(lv, wall('O'))), `${lv.id} : sans trappe`);
        if (lv.mech.includes('dalle')) assert.ok(impossible(variant(lv, wall('='))), `${lv.id} : sans dalle`);
        if (lv.mech.includes('deux')) assert.ok(impossible(variant(lv, (T, O) => O.forEach((r, y) => r.forEach((ch, c) => { if (ch === '&') { r[c] = ' '; T[y][c] = '#'; } })))), `${lv.id} : sans le second`);
    }
});
t('partie 3 : chaque niveau ajouté est résolu par le moteur du jeu et se sert de ses mécanismes', () => {
    for (const lv of added3) {
        let s = C3.parse(lv); const used = new Set(), S = s.S;
        if (lv.ans && s.boxes.some(v => (v & 7) >= 3)) used.add('chrono'); if (S.eau && s.boxes.some(v => S.water[v >> 3])) used.add('fuite'); if (S.route.length) used.add('gardien');
        for (const a of C3.unpack(lv.sol)) {
            const r = C3.move(s, a); assert.ok(r.moved, `${lv.id} : un pas refusé`);
            if (r.s.boxes.length < s.boxes.length) used.add('fusion'); if (r.info.carried) used.add('tapis'); if (r.rot) used.add('tourniquet'); if (s.r >= 0 && r.s.r !== s.r) used.add('reflet');
            if (r.pushed && r.info.slid >= 2) { const v = s.boxes.find(x => (x >> 3) === r.s.p); if (v !== undefined && (v & 7) === 1) used.add('fragile'); }
            if (r.info.wait) used.add('gardien'); s = r.s;
        }
        const end = C3.replay(C3.parse(lv), lv.sol); assert.ok(end.won && !end.lost, `${lv.id} : pas gagné`);
        assert.ok(lv.mech.length >= 2); lv.mech.forEach(m => assert.ok(used.has(m), `${lv.id} : ${m} ne sert pas`));
        assert.ok(turns(C3, lv.sol) >= 3, `${lv.id} : trop simple`);
    }
});
t('aucun doublon : ni copie, ni miroir, ni rotation, ni salle presque pareille (3 cases d’écart ou moins)', () => {
    const norm = lv => { const T = lv.t.split('|'), O = lv.o.split('|'), w = Math.max(...T.map(r => r.length));
        return T.map((r, y) => Array.from({length: w}, (_, x) => { const a = (r[x] || ' ').replace(/[<>^v]/, 'a').replace(/[HBGD]/, 'h'), b = ((O[y] || '')[x] || ' ').replace(/[[\]{}]/, 'G'); return (a === ' ' ? '_' : a) + b; })); };
    const sym = g => { const out = []; let a = g; for (let k = 0; k < 4; k++) { out.push(a, a.map(r => r.slice().reverse())); a = a[0].map((_, c) => a.map(r => r[c]).reverse()); } return out; };
    const canon = new Set(), bySize = new Map(), all = [];
    for (const rows of D.soko.LEVELS) all.push({t: rows.map(r => r.replace(/[$*@+]/g, ch => (ch === '*' || ch === '+' ? '.' : ' '))).join('|'), o: rows.map(r => [...r].map(ch => (ch === '$' || ch === '*' ? '$' : ch === '@' || ch === '+' ? '@' : ' ')).join('')).join('|')});
    const isNew = new Set([...added2, ...added3]);
    for (const lv of [...all, ...C2.LEVELS, ...C3.LEVELS].filter(l => !isNew.has(l))) { canon.add(C2.canon(lv)); const g = norm(lv), k = `${g.length}x${g[0].length}`; (bySize.get(k) || bySize.set(k, []).get(k)).push(g); }
    for (const lv of isNew) {
        const c = C2.canon(lv); assert.ok(!canon.has(c), `${lv.id} : copie`); canon.add(c);
        for (const a of sym(norm(lv))) for (const b of bySize.get(`${a.length}x${a[0].length}`) || []) {
            let d = 0; for (let y = 0; y < a.length && d < 4; y++) for (let x = 0; x < a[0].length; x++) if (a[y][x] !== b[y][x]) d++;
            assert.ok(d > 3, `${lv.id} : presque pareil qu’un autre`);
        }
        const g = norm(lv), k = `${g.length}x${g[0].length}`; (bySize.get(k) || bySize.set(k, []).get(k)).push(g);
    }
});
console.log(failures ? `✗ ${failures} échec(s)` : '✓ tout passe');
process.exitCode = failures ? 1 : 0;
