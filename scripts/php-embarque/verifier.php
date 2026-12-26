<?php
declare(strict_types=1);
/**
 * Ce PHP a-t-il tout ce dont l'app se sert ? À lancer avec le PHP à contrôler :
 *   <php> -n scripts/php-embarque/verifier.php            ce que l'app appelle (fonctions, classes) et ce qui doit marcher
 *   <php> -n scripts/php-embarque/verifier.php --recette  + toutes les extensions de recette.json (macOS, Linux)
 *   <php> scripts/php-embarque/verifier.php --tolerant    le PHP d'un ordinateur : ce que l'app sait remplacer peut manquer
 * Né d'un défaut trouvé dans un brouillon : le PHP de macOS et de Linux n'avait pas le chiffrement, et rien ne le disait.
 * Lancé par la fabrication (.github/workflows/php-embarque.yml et build.yml) et par tests/test-php-livre.js.
 */
if (PHP_SAPI !== 'cli') { exit; }
error_reporting(E_ALL & ~E_DEPRECATED);
$racine = dirname(__DIR__, 2);
$tolerant = in_array('--tolerant', $argv, true);
$faux = 0;
$dire = static function (string $quoi, bool $bon, string $plus = '') use (&$faux): void {
    echo $bon ? '  ✓ ' : '  ✗ ', $quoi, $plus !== '' ? ' — ' . $plus : '', "\n";
    if (!$bon) { $faux++; }
};
$essai = static function (callable $f): mixed { try { return $f(); } catch (Throwable $e) { return get_class($e) . ' : ' . $e->getMessage(); } };

echo 'PHP ', PHP_VERSION, ' · ', PHP_OS_FAMILY, ' ', php_uname('m'), "\n";

/* 1. les fonctions et les classes que l'app appelle, dans les fichiers livrés */
$fichiers = array_merge(glob($racine . '/*.php') ?: [], glob($racine . '/config/*.php') ?: [],
    array_filter(array_map(static fn($f) => $racine . '/scripts/' . $f, ['htr_install.php', 'htr_job.php', 'tx_deep_job.php', 'telech-d/argos_install.php', 'atelier_train.php']), 'is_file'));
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($racine . '/lib', FilesystemIterator::SKIP_DOTS)) as $f) { if ($f->getExtension() === 'php') { $fichiers[] = $f->getPathname(); } }
$permises = ['house_lib_http_mock' => 1]; // un essai la définit à la place du réseau ; l'app demande d'abord si elle existe
$sansGravite = ['imageavif' => 1];        // écrire des images AVIF : l'app prend WebP à la place
$definies = []; $appelees = []; $gardees = [];
foreach ($fichiers as $p) {
    $t = array_values(array_filter(token_get_all((string) file_get_contents($p)), static fn($x) => !is_array($x) || !in_array($x[0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true)));
    foreach ($t as $i => $x) {
        if (is_array($x) && $x[0] === T_CONSTANT_ENCAPSED_STRING && is_array($t[$i - 2] ?? null) && in_array(strtolower($t[$i - 2][1]), ['function_exists', 'class_exists'], true)) { $gardees[strtolower(trim($x[1], "'\"\\"))] = 1; }
        if (!is_array($x) || !in_array($x[0], [T_STRING, T_NAME_FULLY_QUALIFIED], true)) { continue; }
        $avant = $t[$i - 1] ?? null; $apres = $t[$i + 1] ?? null; $a = is_array($avant) ? $avant[0] : $avant;
        $n = strtolower(ltrim($x[1], '\\')); $ou = basename($p) . ':' . $x[2];
        $parReference = is_array($avant) ? $avant[1] === '&' : $avant === '&';
        if ($a === T_FUNCTION || ($parReference && is_array($t[$i - 2] ?? null) && $t[$i - 2][0] === T_FUNCTION)) { $definies['f:' . $n] = 1; continue; }
        if (in_array($a, [T_CLASS, T_INTERFACE, T_TRAIT, T_ENUM], true)) { $definies['c:' . $n] = 1; continue; }
        if ($a === T_NEW || (is_array($apres) && $apres[0] === T_DOUBLE_COLON)) { $appelees['c:' . $n][] = $ou; continue; }
        if ($apres === '(' && !in_array($a, [T_OBJECT_OPERATOR, T_NULLSAFE_OBJECT_OPERATOR, T_DOUBLE_COLON], true)) { $appelees['f:' . $n][] = $ou; }
    }
}
$manque = []; $petits = [];
foreach ($appelees as $k => $ou) {
    [$genre, $n] = explode(':', $k, 2);
    if (isset($definies[$k]) || isset($permises[$n]) || in_array($n, ['self', 'static', 'parent'], true)) { continue; }
    if ($tolerant && (isset($gardees[$n]) || str_starts_with($n, 'sodium_') || str_starts_with($n, 'intl') || str_starts_with($n, 'locale_'))) { continue; }
    if ($genre === 'f' ? !function_exists($n) : !(class_exists($n) || interface_exists($n) || enum_exists($n))) { if (isset($sansGravite[$n])) { $petits[] = $n; continue; } $manque[] = ($genre === 'c' ? 'classe ' : '') . $n . ' (' . implode(', ', array_slice(array_unique($ou), 0, 2)) . ')'; }
}
$dire(count($fichiers) . ' fichiers lus, ' . count($appelees) . ' fonctions et classes appelées : toutes connues de ce PHP', !$manque && count($fichiers) > 300 && count($appelees) > 5000, implode(' · ', array_slice($manque, 0, 12)));
if ($petits) { echo '    absent, sans gravité : ', implode(', ', $petits), "\n"; }

/* 2. toutes les extensions de la recette */
if (in_array('--recette', $argv, true)) {
    $ext = json_decode((string) file_get_contents(__DIR__ . '/recette.json'), true)['extensions'];
    $absentes = array_values(array_filter($ext, static fn($e) => $e === 'mbregex' ? !function_exists('mb_ereg') : !extension_loaded($e)));
    $dire(count($ext) . ' extensions de la recette', !$absentes, implode(' ', $absentes));
}

/* 3. le chiffrement donne la même chose sur tous les ordinateurs (vecteur de draft-irtf-cfrg-xchacha, puis deux réponses de libsodium) */
$cle = hex2bin('808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f'); $nonce = hex2bin('404142434445464748494a4b4c4d4e4f5051525354555657'); $ad = hex2bin('50515253c0c1c2c3c4c5c6c7');
$clair = "Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.";
if (!$tolerant || extension_loaded('sodium')) {
$dire('chiffrer et relire (« Mes clés », carnets confidentiels)', $essai(static function () use ($cle, $nonce, $ad, $clair) {
    $c = sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($clair, $ad, $nonce, $cle);
    return bin2hex(substr($c, 0, 8)) === 'bd6d179d3e83d43b' && bin2hex(substr($c, -16)) === 'c0875924c1c7987947deafd8780acf49' && sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($c, $ad, $nonce, $cle) === $clair;
}) === true);
$dire('mot de passe de secours (Argon2id)', $essai(static fn() => bin2hex(sodium_crypto_pwhash(32, 'clef de secours', str_repeat('s', 16), 2, 67108864, SODIUM_CRYPTO_PWHASH_ALG_ARGON2ID13))) === 'd668c55e811c056f53bb1567d39a58eb9a9e1d5024311218f7a6336ef4d424e7');
$dire('feuille de secours (BLAKE2b)', $essai(static fn() => bin2hex(sodium_crypto_generichash('lcnda', $cle, 16))) === '2351ed2ee470536cc4ea48ff05f7a0d6');
}
$dire('copie chiffrée (AES-256-CTR)', $essai(static fn() => openssl_decrypt(openssl_encrypt('LCNDA', 'aes-256-ctr', $cle, OPENSSL_RAW_DATA, str_repeat('i', 16)), 'aes-256-ctr', $cle, OPENSSL_RAW_DATA, str_repeat('i', 16))) === 'LCNDA');

/* 4. la base, les photos, les archives, le réseau, les langues */
$dire('base : recherche plein texte, JSON, calculs', $essai(static function () {
    $p = new PDO('sqlite::memory:'); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $p->exec("CREATE VIRTUAL TABLE t USING fts5(a, tokenize='unicode61 remove_diacritics 2')"); $p->exec("INSERT INTO t VALUES ('né à Montval')");
    return $p->query("SELECT count(*) || '|' || json_extract('{\"a\":5}','$.a') || '|' || CAST(round(8.6) AS INTEGER) FROM t WHERE t MATCH 'ne'")->fetchColumn();
}) === '1|5|9'); // (sans sqrt et compagnie : l'app ne les demande jamais à la base, et le SQLite de Windows ne les a pas)
// SQLite 3.51.0 à 3.53.0 : « y a-t-il une ligne, par l'un OU l'autre index, qui… » s'arrête à la première ligne trouvée, même si elle ne va pas : des fiches manquent
$dire('base : une recherche n’oublie personne', $essai(static function () {
    $p = new PDO('sqlite::memory:'); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $p->exec("CREATE TABLE p(id INTEGER PRIMARY KEY); CREATE TABLE f(id INTEGER PRIMARY KEY, a INT, b INT); CREATE TABLE e(id INTEGER PRIMARY KEY, p INT, f INT, n TEXT); CREATE INDEX ep ON e(p); CREATE INDEX ef ON e(f); CREATE INDEX fa ON f(a); CREATE INDEX fb ON f(b)");
    $p->exec("INSERT INTO p VALUES (1), (2), (3); INSERT INTO f VALUES (1, 1, 2); INSERT INTO e(p, f, n) VALUES (1, NULL, ''), (1, NULL, 'note'), (NULL, 1, '')");
    return $p->query("SELECT group_concat(id) FROM p WHERE EXISTS(SELECT 1 FROM e WHERE (e.p=p.id OR e.f IN (SELECT id FROM f WHERE a=p.id OR b=p.id)) AND trim(COALESCE(e.n, ''))<>'')")->fetchColumn();
}) === '1');
// WAL-reset : un défaut rare de SQLite (deux programmes qui écrivent au même instant), corrigé dans la 3.51.3, la 3.50.7 et la 3.44.6
$sq = class_exists('SQLite3') ? (string) (SQLite3::version()['versionString'] ?? '') : '';
$sain = version_compare($sq, '3.51.3', '>=') || (version_compare($sq, '3.50.7', '>=') && version_compare($sq, '3.51', '<')) || (version_compare($sq, '3.44.6', '>=') && version_compare($sq, '3.45', '<'));
if (in_array('--recette', $argv, true)) { $dire('SQLite de la recette', $sain && $sq === (string) (json_decode((string) file_get_contents(__DIR__ . '/recette.json'), true)['sqlite']['version'] ?? '?'), $sq); }
else { echo '    SQLite ', $sq, $sain ? '' : ' : sans la correction « WAL-reset »', "\n"; }
$dire('photos : JPEG, PNG, WebP, GIF, écriture sur image', $essai(static function () {
    $g = gd_info(); $im = imagecreatetruecolor(20, 10);
    foreach (['imagejpeg', 'imagepng', 'imagewebp', 'imagegif'] as $f) { ob_start(); $f($im); $d = (string) ob_get_clean(); $r = @imagecreatefromstring($d); if (!$r || imagesx($r) !== 20) { return $f; } }
    return !empty($g['FreeType Support']);
}) === true);
$dire('archives .zip', $essai(static function () {
    $f = (string) tempnam(sys_get_temp_dir(), 'lcz'); $z = new ZipArchive(); $z->open($f, ZipArchive::CREATE | ZipArchive::OVERWRITE); $z->addFromString('a.txt', 'été'); $z->close();
    $z = new ZipArchive(); $z->open($f); $r = $z->getFromName('a.txt'); $z->close(); unlink($f); return $r;
}) === 'été');
$v = function_exists('curl_version') ? curl_version() : ['protocols' => [], 'ssl_version' => ''];
$dire('réseau : https', in_array('https', $v['protocols'], true) && $v['ssl_version'] !== '', (string) $v['ssl_version']);
$dire('type d’un fichier', $essai(static fn() => (new finfo(FILEINFO_MIME_TYPE))->buffer("\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\0\1\0\0\0\1\10\6\0\0\0")) === 'image/png');
$dire('calendrier républicain', $essai(static fn() => jdtofrench(gregoriantojd(9, 22, 1792))) === '1/1/1');
if (!$tolerant || extension_loaded('intl')) { $dire('dates et pays dans les autres langues', $essai(static fn() => (new IntlDateFormatter('de_DE', IntlDateFormatter::LONG, IntlDateFormatter::NONE, 'UTC'))->format(gmmktime(0, 0, 0, 6, 12, 1893)) . '|' . locale_get_display_region('-DE', 'fr') . '|' . transliterator_transliterate('Any-Latin; Latin-ASCII', 'Łódź Москва')) === '12. Juni 1893|Allemagne|Lodz Moskva'); }

echo $faux ? "$faux défaut(s)\n" : "Tout est bon.\n";
exit($faux ? 1 : 0);
