/**
 * Du code avalé par un commentaire : « foo(); // une explication bar(); » — bar() ne s'exécute plus jamais, sans la moindre erreur.
 * C'est arrivé plusieurs fois (une phrase d'explication ajoutée au milieu d'une ligne) : cinq réglages de l'app et vingt vérifications des tests ne tournaient plus.
 * Ce test relit tous les commentaires de fin de ligne (« // … » en JavaScript ; « // … » et « # … » en PHP) : si la fin du commentaire se lit comme du vrai code, il échoue.
 * Pour réparer : le code repasse à la ligne suivante. (Du code désactivé exprès s'écrit seul sur sa ligne, au début du commentaire.)
 *
 *   node tests/test-code-avale.js
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = (name, fn) => { try { fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.message || e); } };

/** les commentaires « // » d'un fichier JavaScript : [texte, ligne, ce qui est avant sur la ligne] (chaînes, gabarits, expressions régulières et commentaires longs sautés) */
function lineComments(src) {
    const out = [], stack = []; let i = 0, line = 1, last = '', word = '';
    const nl = (a, b) => { for (let k = a; k < b; k++) if (src[k] === '\n') line++; };
    const template = from => { let k = from; while (k < src.length) { if (src[k] === '\\') { k += 2; continue; } if (src[k] === '`') return [k + 1, false]; if (src[k] === '$' && src[k + 1] === '{') return [k + 2, true]; k++; } return [k, false]; };
    while (i < src.length) {
        const c = src[i], d = src[i + 1];
        if (c === '\n') { line++; i++; continue; }
        if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
        if (c === '/' && d === '/') { let e = src.indexOf('\n', i); if (e < 0) e = src.length; const s = src.lastIndexOf('\n', i - 1) + 1; out.push([src.slice(i + 2, e), line, src.slice(s, i).trim()]); i = e; continue; }
        if (c === '/' && d === '*') { let e = src.indexOf('*/', i + 2); e = e < 0 ? src.length : e + 2; nl(i, e); i = e; continue; }
        if (c === '\'' || c === '"') { let k = i + 1; while (k < src.length && src[k] !== c) { if (src[k] === '\\') k++; k++; } nl(i, k); i = k + 1; last = 'x'; word = ''; continue; }
        if (c === '`') { const [k, open] = template(i + 1); nl(i, k); i = k; if (open) { stack.push('`'); last = '{'; } else last = 'x'; word = ''; continue; }
        if (c === '{') { stack.push('{'); i++; last = '{'; word = ''; continue; }
        if (c === '}') { if (stack.pop() === '`') { const [k, open] = template(i + 1); nl(i, k); i = k; if (open) { stack.push('`'); last = '{'; } else last = 'x'; } else { i++; last = '}'; } word = ''; continue; }
        if (c === '/') {
            const regex = !last || '(,=:[!&|?{};+-*%<>~^'.includes(last) || last === '}' || /^(return|typeof|case|in|of|do|else|void|delete|throw|new|await|yield)$/.test(word);
            if (regex) { let k = i + 1, cls = false; while (k < src.length && src[k] !== '\n') { if (src[k] === '\\') { k += 2; continue; } if (src[k] === '[') cls = true; else if (src[k] === ']') cls = false; else if (src[k] === '/' && !cls) break; k++; } i = k + 1; while (/[a-z]/.test(src[i] || '')) i++; last = 'x'; word = ''; continue; }
            i++; last = '/'; word = ''; continue;
        }
        if (/[\p{L}\p{N}_$]/u.test(c)) { let k = i; while (k < src.length && /[\p{L}\p{N}_$]/u.test(src[k])) k++; word = src.slice(i, k); last = 'x'; i = k; continue; }
        i++; last = c; word = '';
    }
    return out;
}
const reads = code => { try { new vm.Script(code); return true; } catch (_) { return false; } };
// un appel, une affectation, une déclaration, un « return », un « if »… : pas une phrase ni une description (« forme : {clé, texte} »)
const CALL = /[\p{L}\p{N}_$\])]\(/u, STMT = /^(?:(?:const|let|var)\s+[\w$[{]|return\b|if ?\(|for ?\(|while ?\(|throw\b|await\s|try ?\{|\{\s*(?:const|let|return|if)\b|[\p{L}_$][\p{L}\p{N}_$]*(?:\??\.[\p{L}_$][\p{L}\p{N}_$]*|\[[^\]]*\])*\s*(?:\(|\?\.\(|[+\-*/|&?]*=(?!=|>)|\+\+|--))/u;
const DESC = /^[\p{L}_$][\p{L}\p{N}_$.]*\s*=(?!=|>)/u; // « kind.app = {sources, fill} » sans point-virgule : une description
const PROP = /^(?:async )?[\p{L}_$][\p{L}\p{N}_$]*(?:: (?:async )?(?:\([^)]*\)|[\p{L}_$][\p{L}\p{N}_$]*) =>|: (?:async )?function\b|\([^)]*\) \{)/u;
/** la fin de ce commentaire qui se lit comme du code, ou '' */
function swallowed(text, alone) {
    const s = text.replace(/\s+$/, '').replace(/\/\/[^'"`]*$/, '').trimEnd(); // « // phrase code(); // autre phrase » : la dernière phrase ne compte pas
    if (!/[;,}]$/.test(s)) return '';
    for (let i = 0; i < s.length - 5; i++) {
        if (/\s/.test(s[i]) || (i && !/[\s;)».]/.test(s[i - 1]))) continue;
        if (alone && i < 12) continue; // du code désactivé, seul sur sa ligne
        const tail = s.slice(i);
        if (/[;}]$/.test(tail) && STMT.test(tail) && !(/\}$/.test(tail) && DESC.test(tail)) && (CALL.test(tail) || /[^=!<>]=[^=>]/.test(tail) || /^return\b/.test(tail)) && !/\s;$/.test(tail) && reads(`async function _(){${tail}\n}`)) return tail;
        if (PROP.test(tail) && reads(`({${tail}\n})`)) return tail;
    }
    return '';
}
const list = (dir, re, skip) => { const out = []; const walk = d => { for (const f of fs.readdirSync(path.join(root, d), {withFileTypes: true})) { const p = d ? `${d}/${f.name}` : f.name; if (f.isDirectory()) { if (!skip.test(f.name)) walk(p); } else if (re.test(f.name)) out.push(p); } }; if (fs.existsSync(path.join(root, dir))) walk(dir); return out; };
const SKIP = /^(vendor|node_modules|build|dist|out|dictionaries|data|media)$/;

t('le détecteur : du code derrière une phrase est vu, une description ne l’est pas', () => {
    const hit = s => swallowed(lineComments(s)[0][0], !lineComments(s)[0][2]);
    for (const [s, code] of [
        ['foo(); // une explication bar(1);', 'bar(1);'], ['a = 1; // (la clé) if (!(W >= 50)) return toast(\'Trop petit\');', 'if (!(W >= 50)) return toast(\'Trop petit\');'],
        ['x: 1, // une erreur remonte install: () => { go(); },', 'install: () => { go(); },'], ['r(); // la réglette p.b = /^#[0-9a-f]{6}$/i.test(p.b) ? p.b : D.b;', 'p.b = /^#[0-9a-f]{6}$/i.test(p.b) ? p.b : D.b;'],
        ['d(); // le résumé await sleep(200);', 'await sleep(200);'], ['d(); // vu à 390 px { const o = await f(); if (o) bad.push(o); }', '{ const o = await f(); if (o) bad.push(o); }']]) assert.equal(hit(s), code, s);
    for (const s of ['let cur = null; // l’assistant en cours : {step, got, view (understand), meta}', 'x(); // les graphiques (heritage-diagrams.js) ;', 'y(); // voir open(\'dpla\') ou open({focus: \'dpla\'})', '// return foo();', 'const u = \'https://exemple.org/a;\'; // l’adresse', 'const re = /[/]\\/\\//; // deux barres', 'z(); // 1/2 ; 3/4 ; puis 5/6', 'k(); // ses données : kind.app = {sources: [[clé, nom]], fill: async (spec, clé) => spec}', 'w(); // clé → {t, p (promesse), r (résultat)}'])
        assert.equal(hit(s), '', s);
});
const scan = files => { const bad = []; let c = 0; for (const f of files) for (const [text, line, before] of lineComments(fs.readFileSync(path.join(root, f), 'utf8'))) { c++; const code = swallowed(text, !before); if (code) bad.push(`${f}:${line} — ${code.slice(0, 160)}`); } return {bad, c}; };
t('JavaScript de l’app, d’Electron et des scripts : aucun code avalé par un commentaire', () => {
    const files = [...list('assets/js', /\.js$/, SKIP), ...list('electron', /\.(js|cjs|mjs)$/, SKIP), ...list('scripts', /\.(js|cjs|mjs)$/, SKIP), ...list('tools', /\.(js|cjs|mjs)$/, SKIP)].filter(f => !/\.min\.js$/.test(f));
    const {bad, c} = scan(files); assert.ok(files.length > 500 && c > 5000, `${files.length} fichiers, ${c} commentaires`);
    assert.deepEqual(bad, [], `du code ne s'exécute plus :\n    ${bad.join('\n    ')}`);
});
t('les tests : aucune vérification avalée par un commentaire', () => {
    const {bad, c} = scan(list('tests', /\.js$/, SKIP).filter(f => f !== 'tests/test-code-avale.js')); assert.ok(c > 2000, String(c));
    assert.deepEqual(bad, [], `des vérifications ne tournent plus :\n    ${bad.join('\n    ')}`);
});
t('PHP : aucun code avalé par un commentaire', () => {
    const {findPhp, devBundledPhp} = require('../electron/php-server'), php = findPhp([devBundledPhp()]);
    if (!php) return console.log('  (PHP absent : partie sautée)');
    const r = spawnSync(php, ['-d', 'memory_limit=512M', '-r', String.raw`
$root = getcwd(); $bad = []; $n = 0;
$files = array_merge(glob("$root/*.php"), glob("$root/lib/*.php"), glob("$root/lib/*/*.php"), glob("$root/scripts/*.php"), glob("$root/tests/*.php"));
$files['essai'] = "<?php\n\$a = 1; // la clé \$b = lire(\$a);\n\$c = 2; // le total (en euros) ;\n";
foreach ($files as $key => $f) { $src = $key === 'essai' ? $f : file_get_contents($f); if ($key === 'essai') { $f = 'essai'; } $lines = explode("\n", $src);
  foreach (token_get_all($src) as $k) { if (!is_array($k) || $k[0] !== T_COMMENT || str_starts_with($k[1], '/*')) { continue; } $n++;
    $c = rtrim(preg_replace('~^(//|#)~', '', $k[1])); $c = rtrim(preg_replace('~//[^\'"]*$~', '', $c));
    if (!preg_match('~[;}]$~', $c) || preg_match('~\s;$~', $c)) { continue; }
    $alone = preg_match('~^\s*(//|#)~', $lines[$k[2] - 1]) === 1; $len = strlen($c);
    for ($i = 0; $i < $len - 8; $i++) { if (ctype_space($c[$i]) || ($i && !preg_match('~[\s;).]~', $c[$i - 1])) || ($alone && $i < 12)) { continue; }
      $s = substr($c, $i); if (!preg_match('~^(\$\w+(\[[^\]]*\]|->\w+)*\s*(=(?!=)|[+.\-*?]+=|\(|->)|(return|if|foreach|for|while|throw|echo|try|unset)\b|\w+\()~', $s)) { continue; }
      try { token_get_all("<?php function _x(){ $s }", TOKEN_PARSE); } catch (Throwable $e) { continue; }
      $bad[] = str_replace("$root/", '', $f) . ':' . $k[2] . ' — ' . substr($s, 0, 160); break; } } }
echo json_encode(['n' => $n, 'files' => count($files), 'bad' => $bad], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);`], {cwd: root, encoding: 'utf8', maxBuffer: 1 << 26});
    assert.equal(r.status, 0, r.stderr); const j = JSON.parse(r.stdout); assert.ok(j.files > 100 && j.n > 1000, `${j.files} fichiers, ${j.n} commentaires`);
    assert.deepEqual(j.bad.splice(j.bad.findIndex(x => /^essai/.test(x)), 1), ['essai:2 — $b = lire($a);'], 'le détecteur voit son propre essai');
    assert.deepEqual(j.bad, [], `du code ne s'exécute plus :\n    ${j.bad.join('\n    ')}`);
});
console.log(`${failed ? '✗' : '✓'} code avalé par un commentaire : ${n} vérifications`);
process.exit(failed ? 1 : 0);
