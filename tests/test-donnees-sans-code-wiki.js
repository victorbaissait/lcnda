/* 🧹 Aucune donnée livrée ne montre du code de page Wikipédia ([[lien|texte]], {{modèle}}, <ref>, légende d'image « vignette| »).
 * node tests/test-donnees-sans-code-wiki.js        Nettoyage : scripts/nettoie-wiki.py et scripts/lot10-regles-actes/build_jours.py --propre */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), assert = require('assert');
const DATA = path.join(__dirname, '../assets/data');
const RESTE = /\[\[(?:https?:|\p{L})[^\]"]{0,80}\]\]|\{\{(?:lien|ouvrage|corr|noble|souverain|référence|date)[^}"]{0,80}|\bvignette\||<\/?ref[ >]|\|date=[^"]{0,40}\}\}|Erreur de référence/iu;
// les crochets doubles des inscriptions latines sont une notation des historiens : « [[…]] » = un nom effacé dans la pierre
const PERMIS = /^te-inscriptions/;
let vus = 0; const mauvais = [];
for (const f of fs.readdirSync(DATA)) {
    if (!/\.json(\.gz)?$/.test(f) || PERMIS.test(f)) continue;
    const b = fs.readFileSync(path.join(DATA, f)), s = (f.endsWith('.gz') ? zlib.gunzipSync(b) : b).toString('utf8'); vus++;
    const m = s.match(RESTE); if (m) mauvais.push(`${f} : ${s.slice(Math.max(0, m.index - 40), m.index + 80)}`);
}
assert.ok(vus > 200, `${vus} fichiers lus`);
assert.deepStrictEqual(mauvais, [], 'du code de page web est resté dans les données');
console.log(`✓ ${vus} fichiers de données lus, aucun reste de code de page web`);
