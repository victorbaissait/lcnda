#!/usr/bin/env node
/* 🌊 Fleuves et bassins : ajouter les packs tl-fleuves_*.json.gz du dossier au sommaire de la version « telech-l-donnees »
 * (telech-l-manifest.json, téléchargé avant dans le même dossier ; les autres lignes restent telles quelles).
 *   node scripts/fleuves-bassins/manifest.js <dossier>
 * Lancé par .github/workflows/fleuves-bassins.yml ; la ligne d'un pack : scripts/grands-packs.js entryOf (taille, sha256, licence…). */
'use strict';
const fs = require('fs');
const path = require('path');
const {entryOf} = require('../grands-packs.js');

const dir = process.argv[2];
if (!dir) { console.error('usage : node scripts/fleuves-bassins/manifest.js <dossier>'); process.exit(2); }
const mf = path.join(dir, 'telech-l-manifest.json');
let m = {version: '', packs: {}};
try { const old = JSON.parse(fs.readFileSync(mf, 'utf8')); if (old && typeof old.packs === 'object') m = old; } catch (_) {}
let n = 0;
for (const f of fs.readdirSync(dir).sort()) {
    if (!/^tl-fleuves_[a-z]{2,8}\.json\.gz$/.test(f)) continue;
    const id = f.replace(/\.json\.gz$/, '');
    m.packs[id] = entryOf(path.join(dir, f), f);
    n++;
    console.log(`${id} : ${(m.packs[id].size / 1e6).toFixed(1)} Mo, ${m.packs[id].rows} cours d’eau, ${m.packs[id].licence}`);
}
if (!n) { console.error('aucun pack tl-fleuves_* dans ' + dir); process.exit(1); }
m.version = new Date().toISOString().slice(0, 10);
fs.writeFileSync(mf, JSON.stringify(m, null, 1) + '\n');
console.log(`sommaire : ${Object.keys(m.packs).length} pack(s)`);
