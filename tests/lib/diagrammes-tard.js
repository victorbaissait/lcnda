/* Les diagrammes dont le dessin arrive à la demande (assets/js/app-a-la-demande.js, GROUPS) : la liste de leurs gros fichiers.
 * Un essai sans navigateur les charge tout de suite, après ceux d'index.php ; sinon ces diagrammes ne montreraient que « Chargement du dessin… »,
 * et l'essai ne vérifierait rien d'eux.
 *   const {tardFiles} = require('./lib/diagrammes-tard'); files.push(...tardFiles(appRoot)); */
const fs = require('fs'), path = require('path');
const GROUPE = /^\s*'((?:etonnants|cartes-mots|haut)-[a-z]|pastilles)': \[([^\]]*)\]/gm;
function tardFiles(appRoot) {
    const src = fs.readFileSync(path.join(appRoot, 'assets/js/app-a-la-demande.js'), 'utf8'), out = [];
    for (const [, , list] of src.matchAll(GROUPE)) for (const [, f] of list.matchAll(/'([^'?]+\.js)(?:\?v=\d+)?'/g)) if (!out.includes(f)) out.push(f);
    if (out.length < 8) throw new Error('les groupes de diagrammes de app-a-la-demande.js sont introuvables : ' + out.join(', '));
    return out;
}
module.exports = {tardFiles};
