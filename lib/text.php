<?php
declare(strict_types=1);

if (!class_exists('Normalizer')) { require_once __DIR__ . '/normalizer.php'; } // le PHP livré n'a pas partout l'extension intl

/**
 * Retire les accents d'un texte (« Évelyne Çelik » → « Evelyne Celik »).
 *
 * Remplace les appels à iconv('ASCII//TRANSLIT'), dont le résultat dépend du système :
 * macOS produit « 'e » pour « é », Linux/Windows selon la bibliothèque embarquée.
 * Ici la table est fixe : le résultat est identique partout.
 */
function ascii_fold(string $value): string
{
    static $map = null;
    if ($map === null) {
        $map = [
            'À'=>'A', 'Á'=>'A', 'Â'=>'A', 'Ã'=>'A', 'Ä'=>'A', 'Å'=>'A',
            'Æ'=>'AE', 'Ç'=>'C', 'È'=>'E', 'É'=>'E', 'Ê'=>'E', 'Ë'=>'E',
            'Ì'=>'I', 'Í'=>'I', 'Î'=>'I', 'Ï'=>'I', 'Ð'=>'D', 'Ñ'=>'N',
            'Ò'=>'O', 'Ó'=>'O', 'Ô'=>'O', 'Õ'=>'O', 'Ö'=>'O', 'Ø'=>'O',
            'Ù'=>'U', 'Ú'=>'U', 'Û'=>'U', 'Ü'=>'U', 'Ý'=>'Y', 'Þ'=>'Th',
            'ß'=>'ss', 'à'=>'a', 'á'=>'a', 'â'=>'a', 'ã'=>'a', 'ä'=>'a',
            'å'=>'a', 'æ'=>'ae', 'ç'=>'c', 'è'=>'e', 'é'=>'e', 'ê'=>'e',
            'ë'=>'e', 'ì'=>'i', 'í'=>'i', 'î'=>'i', 'ï'=>'i', 'ð'=>'d',
            'ñ'=>'n', 'ò'=>'o', 'ó'=>'o', 'ô'=>'o', 'õ'=>'o', 'ö'=>'o',
            'ø'=>'o', 'ù'=>'u', 'ú'=>'u', 'û'=>'u', 'ü'=>'u', 'ý'=>'y',
            'þ'=>'th', 'ÿ'=>'y', 'Ā'=>'A', 'ā'=>'a', 'Ă'=>'A', 'ă'=>'a',
            'Ą'=>'A', 'ą'=>'a', 'Ć'=>'C', 'ć'=>'c', 'Ĉ'=>'C', 'ĉ'=>'c',
            'Ċ'=>'C', 'ċ'=>'c', 'Č'=>'C', 'č'=>'c', 'Ď'=>'D', 'ď'=>'d',
            'Đ'=>'D', 'đ'=>'d', 'Ē'=>'E', 'ē'=>'e', 'Ĕ'=>'E', 'ĕ'=>'e',
            'Ė'=>'E', 'ė'=>'e', 'Ę'=>'E', 'ę'=>'e', 'Ě'=>'E', 'ě'=>'e',
            'Ĝ'=>'G', 'ĝ'=>'g', 'Ğ'=>'G', 'ğ'=>'g', 'Ġ'=>'G', 'ġ'=>'g',
            'Ģ'=>'G', 'ģ'=>'g', 'Ĥ'=>'H', 'ĥ'=>'h', 'Ħ'=>'H', 'ħ'=>'h',
            'Ĩ'=>'I', 'ĩ'=>'i', 'Ī'=>'I', 'ī'=>'i', 'Ĭ'=>'I', 'ĭ'=>'i',
            'Į'=>'I', 'į'=>'i', 'İ'=>'I', 'ı'=>'i', 'Ĵ'=>'J', 'ĵ'=>'j',
            'Ķ'=>'K', 'ķ'=>'k', 'ĸ'=>'k', 'Ĺ'=>'L', 'ĺ'=>'l', 'Ļ'=>'L',
            'ļ'=>'l', 'Ľ'=>'L', 'ľ'=>'l', 'Ł'=>'L', 'ł'=>'l', 'Ń'=>'N',
            'ń'=>'n', 'Ņ'=>'N', 'ņ'=>'n', 'Ň'=>'N', 'ň'=>'n', 'ŉ'=>'n',
            'Ŋ'=>'N', 'ŋ'=>'n', 'Ō'=>'O', 'ō'=>'o', 'Ŏ'=>'O', 'ŏ'=>'o',
            'Ő'=>'O', 'ő'=>'o', 'Œ'=>'OE', 'œ'=>'oe', 'Ŕ'=>'R', 'ŕ'=>'r',
            'Ŗ'=>'R', 'ŗ'=>'r', 'Ř'=>'R', 'ř'=>'r', 'Ś'=>'S', 'ś'=>'s',
            'Ŝ'=>'S', 'ŝ'=>'s', 'Ş'=>'S', 'ş'=>'s', 'Š'=>'S', 'š'=>'s',
            'Ţ'=>'T', 'ţ'=>'t', 'Ť'=>'T', 'ť'=>'t', 'Ŧ'=>'T', 'ŧ'=>'t',
            'Ũ'=>'U', 'ũ'=>'u', 'Ū'=>'U', 'ū'=>'u', 'Ŭ'=>'U', 'ŭ'=>'u',
            'Ů'=>'U', 'ů'=>'u', 'Ű'=>'U', 'ű'=>'u', 'Ų'=>'U', 'ų'=>'u',
            'Ŵ'=>'W', 'ŵ'=>'w', 'Ŷ'=>'Y', 'ŷ'=>'y', 'Ÿ'=>'Y', 'Ź'=>'Z',
            'ź'=>'z', 'Ż'=>'Z', 'ż'=>'z', 'Ž'=>'Z', 'ž'=>'z', 'Ơ'=>'O',
            'ơ'=>'o', 'Ư'=>'U', 'ư'=>'u', 'Ǎ'=>'A', 'ǎ'=>'a', 'Ǐ'=>'I',
            'ǐ'=>'i', 'Ǒ'=>'O', 'ǒ'=>'o', 'Ǔ'=>'U', 'ǔ'=>'u', 'Ǖ'=>'U',
            'ǖ'=>'u', 'Ǘ'=>'U', 'ǘ'=>'u', 'Ǚ'=>'U', 'ǚ'=>'u', 'Ǜ'=>'U',
            'ǜ'=>'u', 'Ǟ'=>'A', 'ǟ'=>'a', 'Ǡ'=>'A', 'ǡ'=>'a', 'Ǧ'=>'G',
            'ǧ'=>'g', 'Ǩ'=>'K', 'ǩ'=>'k', 'Ǫ'=>'O', 'ǫ'=>'o', 'Ǭ'=>'O',
            'ǭ'=>'o', 'ǰ'=>'j', 'Ǵ'=>'G', 'ǵ'=>'g', 'Ǹ'=>'N', 'ǹ'=>'n',
            'Ǻ'=>'A', 'ǻ'=>'a', 'Ȁ'=>'A', 'ȁ'=>'a', 'Ȃ'=>'A', 'ȃ'=>'a',
            'Ȅ'=>'E', 'ȅ'=>'e', 'Ȇ'=>'E', 'ȇ'=>'e', 'Ȉ'=>'I', 'ȉ'=>'i',
            'Ȋ'=>'I', 'ȋ'=>'i', 'Ȍ'=>'O', 'ȍ'=>'o', 'Ȏ'=>'O', 'ȏ'=>'o',
            'Ȑ'=>'R', 'ȑ'=>'r', 'Ȓ'=>'R', 'ȓ'=>'r', 'Ȕ'=>'U', 'ȕ'=>'u',
            'Ȗ'=>'U', 'ȗ'=>'u', 'Ș'=>'S', 'ș'=>'s', 'Ț'=>'T', 'ț'=>'t',
            'Ȟ'=>'H', 'ȟ'=>'h', 'Ȧ'=>'A', 'ȧ'=>'a', 'Ȩ'=>'E', 'ȩ'=>'e',
            'Ȫ'=>'O', 'ȫ'=>'o', 'Ȭ'=>'O', 'ȭ'=>'o', 'Ȯ'=>'O', 'ȯ'=>'o',
            'Ȱ'=>'O', 'ȱ'=>'o', 'Ȳ'=>'Y', 'ȳ'=>'y', 'Ḁ'=>'A', 'ḁ'=>'a',
            'Ḃ'=>'B', 'ḃ'=>'b', 'Ḅ'=>'B', 'ḅ'=>'b', 'Ḇ'=>'B', 'ḇ'=>'b',
            'Ḉ'=>'C', 'ḉ'=>'c', 'Ḋ'=>'D', 'ḋ'=>'d', 'Ḍ'=>'D', 'ḍ'=>'d',
            'Ḏ'=>'D', 'ḏ'=>'d', 'Ḑ'=>'D', 'ḑ'=>'d', 'Ḓ'=>'D', 'ḓ'=>'d',
            'Ḕ'=>'E', 'ḕ'=>'e', 'Ḗ'=>'E', 'ḗ'=>'e', 'Ḙ'=>'E', 'ḙ'=>'e',
            'Ḛ'=>'E', 'ḛ'=>'e', 'Ḝ'=>'E', 'ḝ'=>'e', 'Ḟ'=>'F', 'ḟ'=>'f',
            'Ḡ'=>'G', 'ḡ'=>'g', 'Ḣ'=>'H', 'ḣ'=>'h', 'Ḥ'=>'H', 'ḥ'=>'h',
            'Ḧ'=>'H', 'ḧ'=>'h', 'Ḩ'=>'H', 'ḩ'=>'h', 'Ḫ'=>'H', 'ḫ'=>'h',
            'Ḭ'=>'I', 'ḭ'=>'i', 'Ḯ'=>'I', 'ḯ'=>'i', 'Ḱ'=>'K', 'ḱ'=>'k',
            'Ḳ'=>'K', 'ḳ'=>'k', 'Ḵ'=>'K', 'ḵ'=>'k', 'Ḷ'=>'L', 'ḷ'=>'l',
            'Ḹ'=>'L', 'ḹ'=>'l', 'Ḻ'=>'L', 'ḻ'=>'l', 'Ḽ'=>'L', 'ḽ'=>'l',
            'Ḿ'=>'M', 'ḿ'=>'m', 'Ṁ'=>'M', 'ṁ'=>'m', 'Ṃ'=>'M', 'ṃ'=>'m',
            'Ṅ'=>'N', 'ṅ'=>'n', 'Ṇ'=>'N', 'ṇ'=>'n', 'Ṉ'=>'N', 'ṉ'=>'n',
            'Ṋ'=>'N', 'ṋ'=>'n', 'Ṍ'=>'O', 'ṍ'=>'o', 'Ṏ'=>'O', 'ṏ'=>'o',
            'Ṑ'=>'O', 'ṑ'=>'o', 'Ṓ'=>'O', 'ṓ'=>'o', 'Ṕ'=>'P', 'ṕ'=>'p',
            'Ṗ'=>'P', 'ṗ'=>'p', 'Ṙ'=>'R', 'ṙ'=>'r', 'Ṛ'=>'R', 'ṛ'=>'r',
            'Ṝ'=>'R', 'ṝ'=>'r', 'Ṟ'=>'R', 'ṟ'=>'r', 'Ṡ'=>'S', 'ṡ'=>'s',
            'Ṣ'=>'S', 'ṣ'=>'s', 'Ṥ'=>'S', 'ṥ'=>'s', 'Ṧ'=>'S', 'ṧ'=>'s',
            'Ṩ'=>'S', 'ṩ'=>'s', 'Ṫ'=>'T', 'ṫ'=>'t', 'Ṭ'=>'T', 'ṭ'=>'t',
            'Ṯ'=>'T', 'ṯ'=>'t', 'Ṱ'=>'T', 'ṱ'=>'t', 'Ṳ'=>'U', 'ṳ'=>'u',
            'Ṵ'=>'U', 'ṵ'=>'u', 'Ṷ'=>'U', 'ṷ'=>'u', 'Ṹ'=>'U', 'ṹ'=>'u',
            'Ṻ'=>'U', 'ṻ'=>'u', 'Ṽ'=>'V', 'ṽ'=>'v', 'Ṿ'=>'V', 'ṿ'=>'v',
            'Ẁ'=>'W', 'ẁ'=>'w', 'Ẃ'=>'W', 'ẃ'=>'w', 'Ẅ'=>'W', 'ẅ'=>'w',
            'Ẇ'=>'W', 'ẇ'=>'w', 'Ẉ'=>'W', 'ẉ'=>'w', 'Ẋ'=>'X', 'ẋ'=>'x',
            'Ẍ'=>'X', 'ẍ'=>'x', 'Ẏ'=>'Y', 'ẏ'=>'y', 'Ẑ'=>'Z', 'ẑ'=>'z',
            'Ẓ'=>'Z', 'ẓ'=>'z', 'Ẕ'=>'Z', 'ẕ'=>'z', 'ẖ'=>'h', 'ẗ'=>'t',
            'ẘ'=>'w', 'ẙ'=>'y', 'Ạ'=>'A', 'ạ'=>'a', 'Ả'=>'A', 'ả'=>'a',
            'Ấ'=>'A', 'ấ'=>'a', 'Ầ'=>'A', 'ầ'=>'a', 'Ẩ'=>'A', 'ẩ'=>'a',
            'Ẫ'=>'A', 'ẫ'=>'a', 'Ậ'=>'A', 'ậ'=>'a', 'Ắ'=>'A', 'ắ'=>'a',
            'Ằ'=>'A', 'ằ'=>'a', 'Ẳ'=>'A', 'ẳ'=>'a', 'Ẵ'=>'A', 'ẵ'=>'a',
            'Ặ'=>'A', 'ặ'=>'a', 'Ẹ'=>'E', 'ẹ'=>'e', 'Ẻ'=>'E', 'ẻ'=>'e',
            'Ẽ'=>'E', 'ẽ'=>'e', 'Ế'=>'E', 'ế'=>'e', 'Ề'=>'E', 'ề'=>'e',
            'Ể'=>'E', 'ể'=>'e', 'Ễ'=>'E', 'ễ'=>'e', 'Ệ'=>'E', 'ệ'=>'e',
            'Ỉ'=>'I', 'ỉ'=>'i', 'Ị'=>'I', 'ị'=>'i', 'Ọ'=>'O', 'ọ'=>'o',
            'Ỏ'=>'O', 'ỏ'=>'o', 'Ố'=>'O', 'ố'=>'o', 'Ồ'=>'O', 'ồ'=>'o',
            'Ổ'=>'O', 'ổ'=>'o', 'Ỗ'=>'O', 'ỗ'=>'o', 'Ộ'=>'O', 'ộ'=>'o',
            'Ớ'=>'O', 'ớ'=>'o', 'Ờ'=>'O', 'ờ'=>'o', 'Ở'=>'O', 'ở'=>'o',
            'Ỡ'=>'O', 'ỡ'=>'o', 'Ợ'=>'O', 'ợ'=>'o', 'Ụ'=>'U', 'ụ'=>'u',
            'Ủ'=>'U', 'ủ'=>'u', 'Ứ'=>'U', 'ứ'=>'u', 'Ừ'=>'U', 'ừ'=>'u',
            'Ử'=>'U', 'ử'=>'u', 'Ữ'=>'U', 'ữ'=>'u', 'Ự'=>'U', 'ự'=>'u',
            'Ỳ'=>'Y', 'ỳ'=>'y', 'Ỵ'=>'Y', 'ỵ'=>'y', 'Ỷ'=>'Y', 'ỷ'=>'y',
            'Ỹ'=>'Y', 'ỹ'=>'y',
        ];
    }
    $folded = strtr($value, $map);
    // Accents « décomposés » (lettre + signe combinant), fréquents sur macOS.
    $stripped = preg_replace('/\p{Mn}+/u', '', $folded);
    return $stripped ?? $folded;
}

/** Sans accents et en minuscules, dans toutes les écritures (« MAZAUD » → mazaud, « МАЗО » → мазо) ; un texte latin : exactement comme avant. */
function fold_lower(string $s): string
{
    $f = ascii_fold(str_replace("\u{02BC}", "'", $s)); // ʼ : l'apostrophe ukrainienne, une « lettre » pour Unicode
    return preg_match('/[\x80-\xFF]/', $f) ? mb_strtolower($f) : strtolower($f);
}

/** Comparer deux noms pour les ranger comme dans un répertoire : « Émile » avec les E (et non après Z), « 9 » avant « 10 ». Une même forme sans accents : l'ordre des textes tels quels. */
function fold_cmp(string $a, string $b): int
{
    static $k = [];
    if (count($k) > 60000) { $k = []; } // un très grand tri : chaque nom n'est replié qu'une fois
    return strnatcasecmp($k[$a] ??= fold_lower($a), $k[$b] ??= fold_lower($b)) ?: strcmp($a, $b);
}

/** Les mots d'un nom ou d'une question (fold_lower), coupés aux espaces, traits d'union et apostrophes (« D'ARTOIS » → d, artois ; « Дем’янюк » → дем, янюк). */
function fold_words(string $s): array
{
    $f = fold_lower($s);
    return preg_split(preg_match('/[\x80-\xFF]/', $f) ? '/[^\p{L}\p{M}\p{Nd}]+/u' : '/[^a-z0-9]+/', $f, -1, PREG_SPLIT_NO_EMPTY) ?: [];
}

/**
 * Clé de recherche : minuscules, sans accents, tirets et ponctuation remplacés par des espaces.
 * « Jean-Baptiste » → « jean baptiste », « KÉVIN » → « kevin », « Œuvray » → « oeuvray ».
 */
function search_fold(?string $value): string
{
    static $cache = [];
    $value = (string) $value;
    if ($value === '') { return ''; }
    if (isset($cache[$value])) { return $cache[$value]; }
    if (count($cache) > 50000) { $cache = []; }
    return $cache[$value] = trim((string) preg_replace('/[^a-z0-9]+/', ' ', strtolower(ascii_fold($value))));
}

/** Fonction SQL lc_fold(x) = search_fold(x), branchée sur chaque connexion (db()). « @ » : PHP 8.5 noterait au journal, à chaque demande, que ces noms sont anciens. */
function register_search_fold(PDO $pdo): void
{
    @$pdo->sqliteCreateFunction('lc_fold', static fn($v): string => search_fold($v === null ? '' : (string) $v), 1, defined('PDO::SQLITE_DETERMINISTIC') ? PDO::SQLITE_DETERMINISTIC : 0);
}

/**
 * Condition SQL « $expr contient le mot cherché », sans tenir compte des accents, de la casse ni des tirets.
 * $raw : paramètre lié à « %mot tapé% » ; $fold : « %search_fold(mot)% » ; $loose : search_loose_like(search_fold(mot)).
 * Rapide sur une grande base : les comparaisons simples (LIKE, en C) passent d'abord ; la fonction PHP lc_fold()
 * ne sert que pour les noms qui ont un accent, un tiret ou une apostrophe ET qui ressemblent déjà au mot cherché.
 */
function fold_like_sql(string $expr, string $raw, string $fold, string $loose): string
{
    return "({$expr} LIKE {$raw} COLLATE NOCASE OR {$expr} LIKE {$fold} COLLATE NOCASE OR ({$expr} GLOB '*[^ -&(-,.-~]*' AND {$expr} LIKE {$loose} AND lc_fold({$expr}) LIKE {$fold}))";
}

/**
 * Motif LIKE large pour un mot replié : les lettres qui peuvent porter un accent deviennent « _ » (une lettre,
 * accentuée ou non), les espaces et « oe »/« ae » (œ, æ) « % ». « helene » → « %h_l_n_% » trouve « Hélène ».
 */
function search_loose_like(string $folded): string
{
    $p = str_replace(['oe', 'ae', 'ss'], ' ', $folded);
    $p = (string) preg_replace('/[aeiouycn]/', '_', $p);
    $p = (string) preg_replace('/\s+/', '%', trim($p));
    return '%' . $p . '%';
}

/** Les trois valeurs à lier pour fold_like_sql() : [brut, replié, large]. */
function fold_like_params(string $word): array
{
    $word = trim($word, '%');
    $fold = search_fold($word);
    if ($fold === '') { $fold = mb_strtolower($word); }
    return ['%' . $word . '%', '%' . $fold . '%', search_loose_like($fold)];
}

/** Expression SQL pour trier sans tenir compte des accents (« Élise » avec les E, « Œuvray » avec les O). */
function fold_sort_sql(string $expr): string
{
    return "(CASE WHEN {$expr} GLOB '*[^ -&(-,.-~]*' THEN lc_fold({$expr}) ELSE lower(trim({$expr})) END)";
}

/** Paramètres « ? » de fold_like_sql($expr, '?', '?', '?'), dans l'ordre où ils apparaissent. */
function fold_like_args(string $word): array
{
    [$raw, $fold, $loose] = fold_like_params($word);
    return [$raw, $fold, $loose, $fold];
}

/**
 * Un fichier texte reçu en UTF-16 (marque FF FE ou FE FF au début : « Texte Unicode » d'Excel, Bloc-notes de Windows) :
 * copié en UTF-8 dans un fichier temporaire, dont le chemin est renvoyé (à effacer ensuite). Sinon '' (fichier lu tel quel).
 */
function text_file_utf16_to_utf8(string $path): string
{
    $h = @fopen($path, 'rb'); $bom = $h ? (string) fread($h, 2) : ''; if ($h) { fclose($h); }
    if ($bom !== "\xFF\xFE" && $bom !== "\xFE\xFF") { return ''; }
    $raw = (string) @file_get_contents($path);
    $utf8 = (string) @mb_convert_encoding(substr($raw, 2), 'UTF-8', $bom === "\xFF\xFE" ? 'UTF-16LE' : 'UTF-16BE');
    $out = tempnam(sys_get_temp_dir(), 'utf8-');
    if ($out === false || file_put_contents($out, $utf8) === false) { return ''; }
    return $out;
}

/**
 * 🔒 Une image qui sort de l'app telle quelle (livre de famille en ePub, musée) : sans ses métadonnées (EXIF avec la position GPS,
 * l'appareil, la date ; XMP ; IPTC ; commentaires), sans la réencoder (aucune perte de qualité). JPEG : seule l'orientation
 * de l'EXIF est gardée (la photo reste dans le bon sens), et rien après la fin de l'image (la vidéo d'une « photo animée » de
 * téléphone, une deuxième image, avec leur position) ; PNG : sans les blocs de texte ni eXIf ; WebP : sans EXIF ni XMP.
 * Un fichier coupé garde ce qui reste de son image ; autre chose (ou un fichier coupé avant l'image) : rendu tel quel.
 */
function image_strip_metadata(string $bytes): string
{
    $len = strlen($bytes);
    if ($len > 4 && str_starts_with($bytes, "\xFF\xD8")) { // JPEG
        $head = ''; $out = ''; $i = 2; $orientation = 0; $image = '';
        while ($i + 4 <= $len) {
            if ($bytes[$i] !== "\xFF") { $i = strpos($bytes, "\xFF", $i); if ($i === false) { break; } continue; } // des octets perdus entre deux blocs : sautés, comme dans les lecteurs d'images
            $marker = ord($bytes[$i + 1]);
            if ($marker === 0xFF) { $i++; continue; } // remplissage
            if ($marker === 0xDA || $marker === 0xD9) { $image = substr($bytes, $i, image_jpeg_end($bytes, $i) - $i); break; } // l'image elle-même : copiée telle quelle
            if (($marker >= 0xD0 && $marker <= 0xD7) || $marker === 0x01) { $out .= substr($bytes, $i, 2); $i += 2; continue; }
            $size = (ord($bytes[$i + 2]) << 8) | ord($bytes[$i + 3]);
            if ($size < 2 || $i + 2 + $size > $len) { break; } // coupé avant l'image
            $seg = substr($bytes, $i, 2 + $size);
            if ($marker === 0xE1 && substr($seg, 4, 6) === "Exif\0\0") { $orientation = image_exif_orientation(substr($seg, 10)); }
            // gardés : APP0 (JFIF), le profil de couleurs ICC (APP2), APP14 (Adobe : sens des couleurs) et tout ce qui n'est pas une métadonnée
            $drop = $marker === 0xFE || ($marker >= 0xE1 && $marker <= 0xEF && $marker !== 0xEE && substr($seg, 4, 11) !== 'ICC_PROFILE');
            if ($marker === 0xE0 && $out === '' && $head === '') { $head = $seg; } elseif (!$drop) { $out .= $seg; }
            $i += 2 + $size;
        }
        if ($image === '') { return $bytes; } // coupé avant l'image : il n'y a rien à montrer
        // l'orientation gardée juste après le JFIF (APP0), là où les lecteurs la cherchent
        return "\xFF\xD8" . $head . ($orientation > 1 ? image_exif_orientation_segment($orientation) : '') . $out . $image;
    }
    if ($len > 8 && str_starts_with($bytes, "\x89PNG\r\n\x1a\n")) { // PNG : des blocs [taille][type][données][CRC]
        $out = substr($bytes, 0, 8); $i = 8;
        while ($i + 12 <= $len) {
            $size = unpack('N', substr($bytes, $i, 4))[1]; $type = substr($bytes, $i + 4, 4);
            if (!in_array($type, ['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'], true)) { $out .= substr($bytes, $i, 12 + $size); }
            $i += 12 + $size;
            if ($type === 'IEND') { break; }
        }
        return $out;
    }
    if ($len > 12 && str_starts_with($bytes, 'RIFF') && substr($bytes, 8, 4) === 'WEBP') { // WebP : blocs RIFF, drapeaux dans VP8X
        $body = ''; $i = 12;
        while ($i + 8 <= $len) {
            $type = substr($bytes, $i, 4); $size = unpack('V', substr($bytes, $i + 4, 4))[1]; $full = 8 + $size + ($size & 1);
            $chunk = substr($bytes, $i, $full);
            if ($type === 'VP8X' && $size >= 1) { $chunk[8] = chr(ord($chunk[8]) & ~0x0C); } // plus d'EXIF (0x08) ni de XMP (0x04)
            if ($type !== 'EXIF' && $type !== 'XMP ') { $body .= $chunk; }
            $i += $full;
        }
        return 'RIFF' . pack('V', 4 + strlen($body)) . 'WEBP' . $body;
    }
    return $bytes;
}

/** Où finit l'image d'un JPEG (après sa marque de fin), lue depuis le début $i de ses données ; sans marque de fin (fichier coupé) : tout le reste */
function image_jpeg_end(string $bytes, int $i): int
{
    $len = strlen($bytes);
    while ($i < $len && preg_match('/\xFF[^\x00\xD0-\xD7\xFF]/s', $bytes, $m, PREG_OFFSET_CAPTURE, $i)) {
        $i = (int) $m[0][1];
        if ($bytes[$i + 1] === "\xD9") { return $i + 2; }
        $i += 2 + ($i + 4 <= $len ? (ord($bytes[$i + 2]) << 8) | ord($bytes[$i + 3]) : 2); // une image progressive : ses tables et ses balayages suivants
    }
    return $len;
}

/** L'orientation (1 à 8) lue dans un bloc EXIF (TIFF), 0 si absente */
function image_exif_orientation(string $tiff): int
{
    if (strlen($tiff) < 8) { return 0; }
    $le = substr($tiff, 0, 2) === 'II';
    if (!$le && substr($tiff, 0, 2) !== 'MM') { return 0; }
    $u16 = static fn(int $o) => $o + 2 <= strlen($tiff) ? unpack($le ? 'v' : 'n', substr($tiff, $o, 2))[1] : 0;
    $u32 = static fn(int $o) => $o + 4 <= strlen($tiff) ? unpack($le ? 'V' : 'N', substr($tiff, $o, 4))[1] : 0;
    $ifd = $u32(4); $n = $u16($ifd);
    for ($k = 0; $k < min($n, 200); $k++) {
        $e = $ifd + 2 + 12 * $k;
        if ($u16($e) === 0x0112) { $v = $u16($e + 8); return $v >= 1 && $v <= 8 ? $v : 0; }
    }
    return 0;
}

/** Un bloc APP1 EXIF qui ne contient que l'orientation (rien d'autre : ni GPS, ni appareil, ni date) */
function image_exif_orientation_segment(int $orientation): string
{
    $tiff = "MM\0\x2A" . pack('N', 8) . pack('n', 1) . pack('nnN', 0x0112, 3, 1) . pack('nn', $orientation, 0) . pack('N', 0);
    $data = "Exif\0\0" . $tiff;
    return "\xFF\xE1" . pack('n', strlen($data) + 2) . $data;
}
