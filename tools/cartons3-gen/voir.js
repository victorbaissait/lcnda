#!/usr/bin/env node
/* Afficher des niveaux trouvés (décor + objets superposés) et rejouer leur solution. usage : node voir.js out/<fichier>.jsonl [n] */
'use strict';
const fs = require('fs');
const E = require('./moteur3.js');
const [file, N] = process.argv.slice(2);
const L = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(JSON.parse).slice(0, Number(N || 3));
for (const lv of L) {
    const T = lv.t.split('|'), O = lv.o.split('|');
    console.log(`— ${lv.mech.join('+')} x ${lv.x} diff ${lv.diff} poussées ${lv.push} pas ${lv.moves} ${lv.ans ? 'ans ' + lv.ans.join(',') : ''}${lv.eau ? ' eau ' + lv.eau : ''}${lv.ronde ? ' ronde ' + lv.ronde : ''}`);
    T.forEach((r, y) => console.log('  ' + [...r].map((ch, x) => { const o = (O[y] || '')[x]; return o && o !== ' ' ? o : ch; }).join('')));
    const r = E.replay(E.parse(lv), lv.sol);
    console.log(`  solution ${lv.sol} → ${r.won ? 'gagné' : 'NON'} ${JSON.stringify(lv.st)}`);
}
