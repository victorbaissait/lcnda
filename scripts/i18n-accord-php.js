#!/usr/bin/env node
'use strict';
/* L'accord en français quand un nombre vaut 1 : les listes de mots vivent dans assets/js/app-i18n.js (FR). Ce script les recopie
   pour le serveur, dans lib/i18n_accord_mots.php (lu par lib/i18n_accord.php).
   node scripts/i18n-accord-php.js            écrit le fichier
   node scripts/i18n-accord-php.js --verifier dit seulement s'il est à jour (tests/test-accord-un.js) */
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'lib', 'i18n_accord_mots.php');
const q = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
function build() {
    const FR = require('../assets/js/app-i18n.js').frMots;
    const rows = Object.entries(FR).map(([k, v]) => (k === 'fin' ? `    'fin' => [\n${v.map(([a, b]) => `        [${q(a)}, ${q(b)}],`).join('\n')}\n    ],` : `    ${q(k)} => ${q(v)},`));
    return `<?php\n// Écrit par « node scripts/i18n-accord-php.js » : les listes de assets/js/app-i18n.js (FR). Ne pas changer ici.\nreturn [\n${rows.join('\n')}\n];\n`;
}
module.exports = {build, FILE};
if (require.main === module) {
    const out = build(), old = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '';
    if (process.argv.includes('--verifier')) { console.log(out === old ? 'à jour' : 'à refaire : node scripts/i18n-accord-php.js'); process.exit(out === old ? 0 : 1); }
    fs.writeFileSync(FILE, out); console.log(`lib/i18n_accord_mots.php : ${Math.round(out.length / 1024)} Ko`);
}
