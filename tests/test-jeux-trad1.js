/* 🎲 Jeux traditionnels, 1er lot (assets/js/app-jeu-trad1.js, app-jeu-trad1-moteur.js), sans navigateur : tests/lib/jeux-trad.js. */
'use strict';
const assert = require('assert'), J = require('./lib/jeux-trad.js'), Z = J.lot(1);
let ok = 0; const t = (n, f) => { const t0 = Date.now(); const r = f(); ok++; console.log(`✓ ${n} (${Date.now() - t0} ms)${r ? ' — ' + r : ''}`); };
t('🐚 Surakarta : parties entières, ordinateur, dessin', () => { const b = J.eprouver(Z, 'surakarta', {parties: 3, reglages: [{}, {grid: '7', must: true, loop: 40}, {piece: 'portrait'}]}); return `${b.coups.join(', ')} coups ; ${b.ia.join(' ; ')}`; });
t('🐚 Surakarta : on ne prend qu’en passant par une boucle', () => {
    const E = Z.engines.surakarta, c = J.config(Z, Z.defs.get('surakarta').d), s = E.create(c); s.b.fill(-1); const at = (x, y) => (6 - y) * 6 + (x.charCodeAt(0) - 65);
    s.b[at('B', 1)] = 0; s.b[at('B', 6)] = 1; s.b[at('E', 4)] = 1; const L = E.legal(s, c).filter(m => m.c); // B1 et B6 sont sur la même colonne, sans boucle entre eux en ligne droite
    assert.ok(L.every(m => m.k >= 1), 'au moins une boucle'); const path = E.path(L[0], c); assert.ok(path.length > 19, 'le chemin passe par le coin');
    const d = E.legal(s, c).filter(m => !m.c); assert.equal(d.length, 5, 'un pion au bord a cinq voisins');
});
console.log(`${ok} vérifications ✓`);
