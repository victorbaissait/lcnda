'use strict';
/* 🧭 Les liens de parenté dans les autres langues : « arrière-arrière-arrière-arrière-grand-père », « demi-oncle », « cousin issu de germains avec 2 générations d’écart »…
 *     node tests/test-i18n-parente.js        (LANGUES=en,ru : quelques langues seulement)
 * Le serveur compose ces mots en français (lib/question_more.php) ; à l'écran, le filet les traduit morceau par morceau (`parente`, assets/js/app-i18n.js).
 * 1. les 372 liens possibles jusqu'à 9 générations ont une traduction, dans chaque langue ; 2. le sens est le bon (exemples lus un par un) ; 3. une phrase ordinaire n'est pas un lien.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
let failed = 0, count = 0;
const t = (name, fn) => { try { fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const I = require('../assets/js/app-i18n.js');
const use = code => { I.provide(code, JSON.parse(fs.readFileSync(path.join(root, 'assets/i18n', code + '.json'), 'utf8'))); I.setLang(code); };
const PHP = `foreach (['text', 'i18n', 'question_more', 'people_audit'] as $x) { require_once '${root}/lib/' . $x . '.php'; } $o = [];
    for ($a = 0; $a <= 9; $a++) for ($b = 0; $b <= 9; $b++) if ($a || $b) foreach (['male', 'female', 'other'] as $g) foreach ([false, true] as $h) $o[pa_no_article(pa_kin_word($a, $b, $g, $h))] = 1;
    echo json_encode(array_keys($o), JSON_UNESCAPED_UNICODE);`;
const mots = JSON.parse(execFileSync('php', ['-r', PHP], {encoding: 'utf8'}));
const codes = (process.env.LANGUES || I.CODES.filter(c => c !== 'fr').join(',')).split(',');

t('le serveur sait dire plus de 300 liens', () => assert.ok(mots.length > 300, String(mots.length)));
for (const code of codes) {
    use(code);
    t(`${code} : aucun lien ne reste en français`, () => {
        const reste = mots.filter(m => I.parente(m) == null); assert.deepEqual(reste, []);
        const fr = mots.filter(m => /arrière|petite?-(fils|fille|neveu|nièce)|germain|génération|mode de Bretagne/.test(I.parente(m))); assert.deepEqual(fr.slice(0, 5), []);
        for (const m of [`conjoint(e) de : ${mots[0]}`, 'cousin germain (belle-famille)']) assert.ok(I.parente(m), m);
    });
}
use('en');
t('anglais : le bon mot, aussi loin que l’on remonte', () => {
    for (const [fr, en] of [
        ['arrière-arrière-arrière-arrière-grand-père', 'great-great-great-great-grandfather'], ['arrière-arrière-arrière-petit-neveu', 'great-great-great-grandnephew'],
        ['oncle ou la tante', 'uncle / aunt'], ['cousin ou la cousine germaine', null], ['cousine germaine', 'first cousin'], ['cousin issu d’issus de germains', 'third cousin'],
        ['cousin issu de germains avec 1 génération d’écart', 'second cousin, 1 generation apart'], ['cousin germain avec 3 générations d’écart', 'first cousin, 3 generations apart'],
        ['cousin au 5e degré', 'distant cousin (5 generations)'], ['neveu à la mode de Bretagne (fils d’un cousin germain)', 'son of a first cousin'],
        ['conjoint(e) de : cousine germaine', 'spouse of: first cousin'], ['demi-grand-oncle', 'great-uncle (half: one shared ancestor)'],
    ]) if (en) { assert.equal(I.parente(fr), en, fr); assert.equal(I.translateText(`🧭 ${fr}`), `🧭 ${en}`, fr); }
});
t('allemand et espagnol : la marche régulière continue, sinon on compte les générations', () => {
    use('de'); assert.equal(I.parente('arrière-arrière-arrière-arrière-grand-mère'), 'Ururururgroßmutter');
    use('es'); assert.equal(I.parente('arrière-arrière-arrière-arrière-grand-mère'), 'antepasado (6 generaciones)');
});
t('une phrase n’est pas un lien ; en français rien ne change', () => {
    use('en'); for (const x of ['cousin éloigné de la ferme', 'père de famille nombreuse', 'grand-père est venu', 'oncle Paul', 'demi-heure']) assert.equal(I.parente(x), null, x);
    I.setLang('fr'); assert.equal(I.parente('oncle ou la tante'), null); assert.equal(I.translateText('🧭 arrière-grand-père'), null);
});

/* 📅 les petits mots d'une date écrite en français (« avant 1900 ») se lisent dans la langue de l'app ; rien d'autre ne change */
for (const code of codes) {
    use(code);
    t(`${code} : « avant », « après », « vers », « entre » d’une date`, () => {
        for (const d of ['1900', '12.03.1850']) for (const m of [`avant ${d}`, `après ${d}`, `vers ${d}`, `entre ${d} et 1955`]) {
            const x = I.translateText(m); assert.ok(x && x.includes(d), `${m} → ${x}`);
            const deux = I.translateText(`22.10.1825 — ${m}`); assert.equal(deux, `22.10.1825 — ${x}`, m);
        }
    });
}
use('en');
t('anglais : naissance — décès, avec ou sans l’âge ; un nom ou une phrase n’est pas une date', () => {
    for (const [fr, en] of [['22.10.1825 — avant 1900', '22.10.1825 — before 1900'], ['vers 1850 — après 1901', 'about 1850 — after 1901'], ['(vers 1850 — 1900)', '(about 1850 — 1900)'], ['? — avant 1900', '? — before 1900'],
        ['entre 1850 et 1855 — 12.03.1900', 'between 1850 and 1855 — 12.03.1900'], ['22.10.1825 — avant 1900 (at 74)', '22.10.1825 — before 1900 (at 74)'], ['avant 12 March 1890', 'before 12 March 1890']]) assert.equal(I.translateText(fr), en, fr);
    for (const x of ['1825 — 1900', '1850 — Antoine MAZAUD', 'Antoine MAZAUD — 1850', 'avant 3 enfants nés ici', '22.10.1825']) assert.equal(I.translateText(x), null, x);
    I.setLang('fr'); assert.equal(I.translateText('22.10.1825 — avant 1900'), null);
});

t('une année seule et une date entière ne se disent pas toujours pareil', () => {
    for (const [code, an, jour] of [['cs', 'před rokem 1900', 'před 12.03.1850'], ['hr', 'prije 1900.', 'prije 12.03.1850'], ['fi', 'ennen vuotta 1900', 'ennen 12.03.1850'], ['ru', 'до 1900 г.', 'до 12.03.1850'], ['de', 'vor 1900', 'vor 12.03.1850']]) {
        use(code); assert.equal(I.translateText('avant 1900'), an); assert.equal(I.translateText('avant 1901'), an.replace('1900', '1901')); assert.equal(I.translateText('avant 12.03.1850'), jour);
    }
});

console.log(`\n${count} vérification(s), ${failed} échec(s)`);
process.exit(failed ? 1 : 0);
