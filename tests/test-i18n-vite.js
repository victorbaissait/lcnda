#!/usr/bin/env node
/* ⏱ Les langues restent rapides avec 150 000 textes chacune (assets/js/app-i18n.js, lib/i18n.php) — sans navigateur.
 *  - serveur : i18n_find trouve un texte sans lire tout le dictionnaire, et rend exactement ce que le dictionnaire entier donnerait (textes
 *    simples, avec contexte, formes comptées, guillemets, retours à la ligne, pictogrammes ; un texte absent : rien) ;
 *  - dans chaque langue, les clés sont dans l'ordre de leurs octets (sans lui, le serveur ne trouverait plus rien) ;
 *  - page : chaque phrase à trous est rangée sous un mot ; quel que soit ce qu'on met dans les trous, ce mot est dans la phrase (sinon la
 *    phrase ne serait jamais reconnue) ; quelques phrases traduites pour de vrai.
 *   node tests/test-i18n-vite.js */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const root = path.resolve(__dirname, '..'), I = require('../assets/js/app-i18n.js');
let count = 0, failed = 0;
const t = (name, fn) => { count++; try { fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + String(e && e.message || e).split('\n').slice(0, 8).join('\n  ')); } };
const codes = fs.readdirSync(path.join(root, 'assets/i18n')).filter(f => /^[a-z]{2}\.json$/.test(f)).map(f => f.slice(0, 2));

const php = findPhp([devBundledPhp()]);
if (!php) console.log('— PHP absent : la partie serveur est sautée');
else for (const code of ['en', 'pl', 'ru', 'el', 'vi']) t(`serveur, ${code} : un texte trouvé seul = le même que dans le dictionnaire entier`, () => {
    const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`
        require 'lib/i18n.php'; $l = $argv[1]; $d = json_decode(file_get_contents("assets/i18n/$l.json"), true); $keys = array_values(array_filter(array_keys($d), fn($k) => !is_int($k) && $k !== '_meta')); $n = count($keys);
        $pick = [$keys[0], $keys[1], $keys[$n - 1], $keys[$n - 2]]; for ($i = 0; $i < 240; $i++) { $pick[] = $keys[intdiv($i * $n, 240)]; }
        foreach (['/"/', '/\n/', '/^\p{So}/u', '/^[a-z]+\|/', '/\\\\/'] as $re) { $k = 0; foreach ($keys as $x) { if (preg_match($re, $x) && $k++ % 97 === 0 && $k < 2400) { $pick[] = $x; } } }
        $k = 0; foreach ($d as $x => $v) { if (is_array($v) && $x !== '_meta' && $k++ % 60 === 0 && $k < 1500) { $pick[] = (string) $x; } }
        $pick = array_slice(array_unique($pick), 0, 390); $bad = []; $t = hrtime(true); foreach ($pick as $x) { if (i18n_find($x, $l) !== $d[$x]) { $bad[] = $x; } } $t = (hrtime(true) - $t) / 1e6 / count($pick);
        echo json_encode(['n' => count($pick), 'bad' => array_slice($bad, 0, 5), 'absent' => i18n_find('Ce texte n’existe pas du tout', $l), 'fr' => i18n_find($pick[5], 'fr'), 'ms' => $t], JSON_UNESCAPED_UNICODE);`, code], {cwd: root, encoding: 'utf8'});
    const o = JSON.parse(r.stdout || `{"bad":${JSON.stringify([r.stderr.slice(0, 300)])}}`);
    assert.deepEqual(o.bad, []); assert.ok(o.n > 250, `${o.n} textes`); assert.equal(o.absent, null); assert.equal(o.fr, null); assert.ok(o.ms < 20, `${o.ms} ms par texte`);
});

if (php) t('serveur : un dictionnaire passé par Windows (fins de ligne converties) répond la même chose', () => {
    const d = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'lcnda-i18n-crlf-'));
    try {
        for (const x of ['lib', 'assets/i18n']) fs.mkdirSync(path.join(d, x), {recursive: true});
        fs.copyFileSync(path.join(root, 'lib/i18n.php'), path.join(d, 'lib/i18n.php'));
        fs.writeFileSync(path.join(d, 'assets/i18n/en.json'), fs.readFileSync(path.join(root, 'assets/i18n/en.json'), 'utf8').replace(/\r?\n/g, '\r\n'));
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`
            require 'lib/i18n.php'; $d = json_decode(file_get_contents('assets/i18n/en.json'), true); $keys = array_values(array_filter(array_keys($d), fn($k) => !is_int($k) && $k !== '_meta')); $n = count($keys); $bad = [];
            for ($i = 0; $i < 300; $i++) { $x = $keys[intdiv($i * ($n - 1), 299)]; if (i18n_find($x, 'en') !== $d[$x]) { $bad[] = $x; } } echo json_encode([$n, count($bad), array_slice($bad, 0, 3)], JSON_UNESCAPED_UNICODE);`], {cwd: d, encoding: 'utf8', maxBuffer: 1 << 24});
        const [n, bad, qui] = JSON.parse(r.stdout || `[0, 1, ${JSON.stringify([r.stderr.slice(0, 300)])}]`); assert.ok(n > 100000, `${n} textes`); assert.equal(bad, 0, `${bad} textes perdus sur 300, dont ${JSON.stringify(qui)}`);
    } finally { fs.rmSync(d, {recursive: true, force: true}); }
});

t('fabrication : les mêmes octets sur les trois systèmes, et un essai rouge arrête tout, sous Windows aussi', () => {
    assert.match(fs.readFileSync(path.join(root, '.gitattributes'), 'utf8'), /^\* -text$/m, 'Git ne doit pas convertir les fins de ligne');
    const y = fs.readFileSync(path.join(root, '.github/workflows/build.yml'), 'utf8').split(/\n(?= {6}- name: )/), e = y.filter(x => /npm run test:|node tests\//.test(x));
    assert.ok(e.length >= 1); for (const x of e) assert.match(x, /\n {8}shell: bash\b/, x.split('\n')[0]);
});

t(`les ${codes.length} langues : les clés dans l’ordre de leurs octets`, () => {
    assert.ok(codes.length >= 31, `${codes.length} langues`);
    for (const code of codes) {
        const keys = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'assets/i18n', `${code}.json`), 'utf8'))).filter(k => k !== '_meta' && !/^\d+$/.test(k));
        for (let i = 1; i < keys.length; i++) if (Buffer.compare(Buffer.from(keys[i - 1]), Buffer.from(keys[i])) >= 0) assert.fail(`${code} : « ${keys[i].slice(0, 60)} » n’est pas à sa place (node scripts/i18n-build.js)`);
    }
});

t('page : le mot sous lequel une phrase à trous est rangée est toujours dans la phrase', () => {
    const {keyWord, eachWord, HOLE} = I._mots, all = Object.keys(require('../assets/i18n/en.json')).filter(k => HOLE.test(k)), bad = []; let sans = 0;
    const words = s => { const w = new Set(); eachWord(s, (a, b) => w.add(s.slice(a, b))); return w; };
    for (const k of all) {
        const raw = k.replace(/^[a-z0-9-]+\|/, ''), w = keyWord(raw); if (!w) { sans++; continue; }
        for (const [v, s, el] of [['Anne', 's', true], ['maison', '', false], ['3', '', false], ['élu', 's', true]]) {
            const x = raw.replace(/\((s|x|es|aux)\)/g, s ? '$1' : '').replace(/(^|[^\p{L}\d’'-])(d|qu|lorsqu|puisqu)e (?=\{)/giu, el ? '$1$2’' : '$&').replace(/\{[a-z_][a-z0-9_]*\}/gi, v);
            if (!words(x).has(w)) { bad.push(`${k} → ${w}`); break; }
        }
    }
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} phrases perdues`); assert.ok(all.length > 20000, `${all.length} phrases`); assert.ok(sans < all.length / 20, `${sans} phrases sans mot`);
});

t('page : des phrases à trous reconnues et traduites', () => {
    I.setLang('en');
    const d = require('../assets/i18n/en.json');
    for (const [k, v] of [['{n} personnes', '12'], ['La fiche de {name}', 'Jean MAZAUD']]) if (typeof d[k] === 'string') assert.equal(I.translateText(k.replace(/\{\w+\}/, v)), d[k].replace(/\{\w+\}/, v), k);
    assert.equal(I.translateText('Un texte que l’app ne connaît pas'), null);
    I.setLang('fr');
});

console.log(`\n${count} vérification(s), ${failed} échec(s)`);
process.exit(failed ? 1 : 0);
