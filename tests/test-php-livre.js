'use strict';
/**
 * Le PHP connaît-il toutes les fonctions que l'app appelle ? Quelques secondes, sans navigateur :
 *   node tests/test-php-livre.js
 * Le contrôle est scripts/php-embarque/verifier.php. Avec le PHP embarqué (vendor/php, posé par electron/fetch-php.js), rien ne doit
 * manquer : c'est ainsi qu'il est lancé avant chaque fabrication, sur chaque système. Avec le PHP de l'ordinateur, ce que l'app sait
 * remplacer peut manquer. Né d'un défaut trouvé dans un brouillon : le PHP livré pour macOS et Linux n'avait pas le chiffrement.
 */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { devBundledPhp, phpRuntimeArgs, findPhp } = require('../electron/php-server');
const ROOT = path.join(__dirname, '..');
let faux = 0;
const dit = (quoi, bon) => { console.log((bon ? '  ✓ ' : '  ✗ ') + quoi); if (!bon) faux++; };

const embarque = fs.existsSync(devBundledPhp()) ? devBundledPhp() : '';
const php = embarque || findPhp();
console.log(embarque ? 'PHP embarqué' : 'PHP de cet ordinateur');
const r = spawnSync(php, [...phpRuntimeArgs(php), path.join(ROOT, 'scripts/php-embarque/verifier.php'), ...(embarque ? [] : ['--tolerant'])], { encoding: 'utf8', timeout: 120000, windowsHide: true });
process.stdout.write(r.stdout || ''); process.stderr.write((r.stderr || '').slice(0, 2000));
if (r.status !== 0) faux++;

// la recette du PHP de macOS et de Linux, et la liste de Windows
const recette = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/php-embarque/recette.json'), 'utf8'));
const windows = JSON.parse(fs.readFileSync(path.join(ROOT, 'electron/php-runtimes.json'), 'utf8'))['win32-x64'];
dit('le chiffrement et les langues sont dans la recette (macOS, Linux) et chargés sous Windows', ['sodium', 'intl'].every((e) => recette.extensions.includes(e) && windows.extensions.includes(e)));
dit('la même version de PHP partout', recette.php === windows.version);
const fabrique = fs.readFileSync(path.join(ROOT, '.github/workflows/build.yml'), 'utf8');
dit('une version ne se fabrique pas avec les archives toutes prêtes, sans chiffrement', /uses: \.\/\.github\/workflows\/php-embarque\.yml/.test(fabrique) && /LCNDA_PHP_PRET: \$\{\{ runner\.os != 'Windows' && 'vendor\/php-pret'/.test(fabrique) && /node tests\/test-php-livre\.js/.test(fabrique));

console.log(faux ? faux + ' défaut(s)' : 'Tout est bon.');
process.exit(faux ? 1 : 0);
