'use strict';
/* 🔤 Les mots à plusieurs sens : « Taille » d’une personne = Height, « Taille » d’une image = Size.
 *     node tests/test-i18n-sens.js            (LANGUES=en,ru : ces langues seulement)
 * Le même mot français, écrit à deux endroits, peut avoir deux traductions : SENS('Taille', 'height') (assets/js/app-i18n.js, `sens`), T('Taille', {ctx: 'height'}),
 * i18n_t('Taille', [], 'height') et i18n_sens() côté serveur ; les lignes « height|Taille » sont dans assets/i18n/src (docs/I18N.md).
 * 1. en français rien ne change ; 2. le mot rendu n’est jamais retraduit, et suit un changement de langue ; 3. chaque contexte écrit dans le code a sa ligne dans les 31 langues ; 4. serveur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const TOUTES = fs.readdirSync(path.join(root, 'assets/i18n')).filter(f => /^[a-z]{2}\.json$/.test(f)).map(f => f.slice(0, 2));
const LANGUES = process.env.LANGUES ? process.env.LANGUES.split(',') : TOUTES;
const dict = code => JSON.parse(fs.readFileSync(path.join(root, 'assets/i18n', code + '.json'), 'utf8'));
const mot = v => (typeof v === 'string' ? v : v ? v.word || v.one || v.other : '');

(async () => {
    const I = require('../assets/js/app-i18n.js');
    await t('en français, le mot reste tel qu’il est écrit', () => { I.setLang('fr'); assert.equal(I.sens('Taille', 'height'), 'Taille'); assert.equal(I.translateText('Taille'), null); });
    await t('deux endroits, deux traductions ; le mot rendu n’est plus retraduit, ni par T() ni par le filet', () => {
        I.provide('en', {'Taille': 'Size', 'height|Taille': 'Height', 'Nom': 'Name', 'surname|Nom': 'Nombre', 'Nombre': 'Number'}); I.setLang('en');
        const h = I.sens('Taille', 'height'), n = I.sens('Nom', 'surname');
        assert.equal(h, 'Height'); assert.equal(I.t('Taille'), 'Size'); assert.equal(I.t(h), 'Height'); assert.equal(I.translateText(h), null); assert.equal(I.translateText('Taille'), 'Size');
        assert.equal(n.replace('\u2060', ''), 'Nombre'); assert.equal(I.t(n), n); assert.equal(I.translateText(n), null); assert.equal(I.translateText('Nombre'), 'Number'); // le mot traduit s’écrit comme un autre mot français
        assert.equal(I.sens('Mot sans ligne', 'height'), 'Mot sans ligne');
    });
    await t('la langue change sans fermer l’app : le mot suit, jusqu’au retour en français', () => {
        const h = I.sens('Taille', 'height');
        I.provide('de', {'Taille': 'Größe', 'height|Taille': 'Körpergröße'}); I.setLang('de');
        assert.equal(I.t(h), 'Körpergröße'); assert.equal(I.translateText('📏 ' + h), '📏 Körpergröße');
        I.setLang('fr'); assert.equal(I.t(h), 'Taille'); assert.equal(I.translateText(h), 'Taille'); assert.equal(I.translateText('Taille'), null);
    });

    const vus = new Map(), note = (k, f) => { if (!vus.has(k)) vus.set(k, f); };
    for (const f of fs.readdirSync(path.join(root, 'assets/js')).filter(x => x.endsWith('.js'))) {
        const s = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
        for (const m of s.matchAll(/(?:SENS|sens\?\.)\('((?:[^'\\]|\\.)+)', '([a-z0-9-]+)'\)/g)) note(m[2] + '|' + m[1].replace(/\\'/g, "'"), f);
    }
    for (const f of [...fs.readdirSync(path.join(root, 'lib')).filter(x => x.endsWith('.php')).map(x => 'lib/' + x), 'api.php', 'index.php']) {
        const s = fs.readFileSync(path.join(root, f), 'utf8');
        for (const m of s.matchAll(/i18n_t\('((?:[^'\\]|\\.)+)', \[\], '([a-z0-9-]+)'\)/g)) note(m[2] + '|' + m[1].replace(/\\'/g, "'"), f);
    }
    await t(`chaque sens écrit dans le code a sa ligne dans ${LANGUES.length} langue(s)`, () => {
        assert.ok(vus.size > 250, `${vus.size} sens trouvés`);
        for (const c of LANGUES) { const d = dict(c); assert.deepEqual([...vus].filter(([k]) => !mot(d[k])).map(([k, f]) => `${k} (${f})`), [], c); }
        console.log(`  ${vus.size} mots à contexte`);
    });
    await t('des sens vraiment séparés : la taille d’une personne, un nom de famille, un tableau peint, la personne qui s’appelle Pierre', () => {
        for (const c of LANGUES) {
            const d = dict(c); assert.notEqual(mot(d['height|Taille']) + mot(d['painting|Tableau']) + mot(d['surname|Nom']), mot(d.Taille) + mot(d.Tableau) + mot(d.Nom), c);
            assert.notEqual(mot(d['stone|Pierre']), mot(d.Pierre), c + ' : Pierre (prénom) et pierre (matière)');
        }
    });
    await t('côté serveur : i18n_t(mot, [], contexte) et i18n_sens() ; en français rien ne change', () => {
        const php = c => JSON.parse(spawnSync('php', ['-r', `$_COOKIE['lcnda_lang'] = '${c}'; require 'lib/i18n.php'; echo json_encode([i18n_t('Taille', [], 'height'), i18n_sens(['a' => 'Tableau', 'b' => 'Tableau'], ['b' => 'painting', 'z' => 'painting'])]);`], {cwd: root, encoding: 'utf8'}).stdout);
        assert.deepEqual(php('fr'), ['Taille', {a: 'Tableau', b: 'Tableau'}]);
        for (const c of LANGUES.slice(0, 6)) { const d = dict(c); assert.deepEqual(php(c), [mot(d['height|Taille']), {a: 'Tableau', b: mot(d['painting|Tableau'])}], c); }
    });
    console.log(`\n${count} réussi(s), ${failed} échec(s)`); process.exit(failed ? 1 : 0);
})();
