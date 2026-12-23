<?php
declare(strict_types=1);
/**
 * ✂️ Le nom d'une personne cachée (vivante, confidentielle), écrit à la main dans un texte — biographie, légende, note, page du site,
 * actualité — : le trouver, le retirer. Une seule façon de faire pour le 🌐 site, 📤 le partage, 👪 le site familial, les
 * présentations, le journal d'une période, les colis et les annonces.
 *  - Les écritures d'un nom (noms_caches) : prénoms et nom dans les deux sens, avec ou sans l'autre prénom et la particule, un seul des
 *    prénoms, chaque « variante de nom » de la fiche, et pour une femme le nom de famille de son conjoint. Jamais le nom que porte aussi
 *    une personne montrée (un ancêtre homonyme) ; et le nom d'une personne montrée qui en contient un reste entier (« Jean Martin
 *    DURAND », ancêtre, quand « Jean MARTIN » est vivant).
 *  - La comparaison (noms_re) ignore les capitales, les accents (« HELENE » = « Hélène »), le trait d'union, l'apostrophe, la virgule de
 *    « DURAND, Zoé », et ce qu'une page met entre deux mots : espace insécable, entité (« D&apos;ARC »), balise
 *    (« Zoé <b>DURAND</b> »), qui reste à sa place.
 * Un prénom seul (« Zoé est née ») ne se reconnaît pas : c'est à celui qui écrit de le retirer.
 */

/** minuscules, sans accents ni ponctuation, un espace entre les mots et aux deux bouts (les entités HTML sont lues) */
function noms_plier(string $s): string
{
    if (!function_exists('ascii_fold')) { require_once __DIR__ . '/text.php'; }
    if (str_contains($s, '&')) { $s = html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8'); }
    if (!mb_check_encoding($s, 'UTF-8')) { $s = mb_convert_encoding($s, 'UTF-8', 'UTF-8'); }
    return ' ' . trim((string) preg_replace('/[^\p{L}]+/u', ' ', mb_strtolower((string) preg_replace('/\p{Mn}+/u', '', ascii_fold($s)), 'UTF-8'))) . ' ';
}

/** Toutes les écritures du nom d'une fiche ($p : first_name, middle_name, last_name, prefix, gender ; $lasts : ses autres noms de famille). $each : aussi avec un seul de ses prénoms, n'importe lequel. */
function noms_ecritures(array $p, array $firsts = [], array $lasts = [], bool $each = true): array
{
    $t = static fn($v): string => trim((string) preg_replace('/\s+/u', ' ', (string) $v));
    $first = $t($p['first_name'] ?? ''); $middle = $t($p['middle_name'] ?? '');
    $f = array_merge([trim($first . ' ' . $middle), $first], $firsts);
    foreach ($each ? (preg_split('/\s+/u', trim($first . ' ' . $middle), -1, PREG_SPLIT_NO_EMPTY) ?: []) : [] as $one) { if (mb_strlen($one) >= 3) { $f[] = $one; } }
    if (function_exists('usual_first_name')) { $f[] = $t(usual_first_name($first, $middle)); }
    $l = array_merge([$t($p['last_name'] ?? '')], array_map($t, $lasts));
    $pre = $t($p['prefix'] ?? '');
    $out = [];
    foreach (array_unique($l) as $last) {
        if ($last === '') { continue; }
        foreach (array_unique(array_map($t, $f)) as $given) {
            if ($given === '') { continue; }
            foreach ($pre !== '' ? [$last, "$pre $last"] : [$last] as $ln) { $out["$given $ln"] = true; $out["$ln $given"] = true; }
        }
    }
    return array_map('strval', array_keys($out));
}

/**
 * Les noms à retirer des textes : toutes les écritures du nom des fiches $hidden (id => peu importe quoi), sauf celles d'une fiche
 * montrée ($shown : id => …, ou null : toutes les autres). Les plus longs d'abord. Lu dans main.* : les vues qui cachent ces fiches
 * (lib/visibilite.php) leur ôtent justement leur nom. Un animal vivant garde le sien.
 */
function noms_caches(PDO $pdo, array $hidden, ?array $shown = null): array
{
    if (!$hidden) { return []; }
    $rows = []; $first = []; $last = [];
    $cols = array_column($pdo->query('PRAGMA main.table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $pet = in_array('kind', $cols, true) && in_array('is_private', $cols, true) ? "(COALESCE(kind,'')='animal' AND COALESCE(is_private,0)=0)" : '0';
    foreach ($pdo->query("SELECT id, first_name, middle_name, last_name, prefix, gender, $pet AS pet FROM main.persons") as $p) {
        $rows[(int) $p['id']] = $p;
        if ($p['pet']) { unset($hidden[(int) $p['id']]); }
    }
    if (!$hidden) { return []; }
    foreach (['SELECT person_id, first_name, middle_name, last_name, prefix FROM main.name_variants', // ses « Variantes de nom » : aussi celles relevées dans un acte ou un recensement
        "SELECT person_id, first_name, '' AS middle_name, last_name, '' AS prefix FROM main.events WHERE person_id IS NOT NULL AND (first_name<>'' OR last_name<>'')",
        "SELECT person_id, first_name, '' AS middle_name, display_name AS last_name, '' AS prefix FROM main.census_members WHERE person_id IS NOT NULL AND first_name<>''"] as $sql) {
        try {
            foreach ($pdo->query($sql) as $v) {
                $id = (int) $v['person_id'];
                if (trim((string) $v['first_name']) !== '') { $first[$id][] = trim($v['first_name'] . ' ' . $v['middle_name']); $first[$id][] = (string) $v['first_name']; }
                if (trim((string) $v['last_name']) !== '') { $last[$id][] = (string) $v['last_name']; if (trim((string) $v['prefix']) !== '') { $last[$id][] = $v['prefix'] . ' ' . $v['last_name']; } }
            }
        } catch (Throwable $_) {} // une base sans cette table
    }
    foreach ($pdo->query('SELECT partner1_id, partner2_id FROM main.families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL') as $f) {
        foreach ([[(int) $f['partner1_id'], (int) $f['partner2_id']], [(int) $f['partner2_id'], (int) $f['partner1_id']]] as [$a, $b]) {
            if (isset($rows[$a], $rows[$b]) && ($rows[$a]['gender'] ?? '') !== 'male') { $last[$a][] = (string) $rows[$b]['last_name']; } // le nom de femme mariée
        }
    }
    $out = [];
    foreach ($hidden as $id => $_) {
        if (!isset($rows[$id])) { continue; }
        foreach (noms_ecritures($rows[$id], $first[$id] ?? [], $last[$id] ?? []) as $n) { if (mb_strlen($n) >= 5) { $out[$n] = noms_plier($n); } }
    }
    $wanted = array_fill_keys($out, true);
    $words = []; foreach ($out as $key) { foreach (explode(' ', $key) as $w) { $words[$w] = true; } }
    foreach ($rows as $id => $p) { // une personne montrée porte ce nom : il reste (« Jean MAZAUD », pas parce qu'un ancêtre s'appelle Pierre Jean MAZAUD)
        if (isset($hidden[$id]) || ($shown !== null && !isset($shown[$id]))) { continue; }
        $common = false; // (aucun mot de ses noms de famille dans ceux à retirer : rien à comparer)
        foreach ([(string) $p['last_name'], ...($last[$id] ?? [])] as $l) { foreach (explode(' ', noms_plier($l)) as $w) { if ($w !== '' && isset($words[$w])) { $common = true; break 2; } } }
        if (!$common) { continue; }
        foreach (noms_ecritures($p, $first[$id] ?? [], $last[$id] ?? [], false) as $n) { unset($wanted[noms_plier($n)]); }
    }
    // le nom d'une personne montrée qui contient un nom à retirer : noms_re() le laisse entier
    $starts = []; foreach ($wanted as $key => $_) { $starts[strstr(ltrim($key), ' ', true)] = true; }
    foreach ($rows as $id => $p) {
        if (isset($hidden[$id]) || ($shown !== null && !isset($shown[$id]))) { continue; }
        $given = trim($p['first_name'] . ' ' . $p['middle_name']); $l = trim($p['prefix'] . ' ' . $p['last_name']);
        if ($given === '' || $l === '' || (!strpbrk($given, " -'") && !strpbrk($l, " -'"))) { continue; } // un prénom, un nom : rien à l'intérieur
        foreach (["$given $l", "$l $given"] as $full) {
            $w = explode(' ', trim(noms_plier($full))); $n = count($w);
            for ($i = 0; $i < $n - 1; $i++) {
                if (!isset($starts[$w[$i]])) { continue; }
                for ($len = 2; $len < $n && $i + $len <= $n; $len++) { $key = ' ' . implode(' ', array_slice($w, $i, $len)) . ' '; if (isset($wanted[$key])) { noms_entiers($key, implode(' ', $w)); } }
            }
        }
    }
    $names = [];
    foreach ($out as $n => $key) { if (isset($wanted[$key])) { $names[$key] ??= (string) $n; } } // « Hélène DURAND » et « Helene Durand » : une fois
    $names = array_values($names);
    usort($names, static fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));
    return $names;
}

/** Les noms montrés à laisser entiers, par nom à retirer (plié) qu'ils contiennent. $add : en ajoute un. */
function noms_entiers(string $key, ?string $add = null): array
{
    static $map = [];
    if ($add !== null && count($map[$key] ?? []) < 200) { $map[$key][$add] = true; }
    return array_map('strval', array_keys($map[$key] ?? []));
}

/** lettre sans accent => ses formes accentuées (« e » => « éèêë… ») ; « oe » => « œ », « ss » => « ß »… */
function noms_lettres(): array
{
    static $map = null;
    if ($map !== null) { return $map; }
    $map = [];
    foreach ([[0xC0, 0x24F], [0x1E00, 0x1EFF]] as [$a, $b]) {
        for ($c = $a; $c <= $b; $c++) {
            $ch = mb_chr($c, 'UTF-8'); if ($ch === false || !preg_match('/^\p{L}$/u', $ch)) { continue; }
            $k = strtolower(ascii_fold($ch));
            if ($k !== '' && preg_match('/^[a-z]{1,2}$/', $k)) { $map[$k] = ($map[$k] ?? '') . $ch; }
        }
    }
    return $map;
}

/** L'expression qui trouve ce nom dans un texte ou une page (voir en tête). $short : un texte court (l'expression n'est pas compilée : c'est plus long que de la suivre). */
function noms_re(string $name, bool $short = false): string
{
    static $memo = [];
    $keep = noms_entiers(noms_plier($name)); $k = $name . '|' . count($keep);
    if (!isset($memo[$k])) {
        $sp = '\s_\x{A0}\x{AD}\x{2000}-\x{2015}\x{2018}\x{2019}\x{202F}\x{2060}\'`´ʼ\-'; $ent = '&(?:nbsp|shy|apos|[lr]squo|n?dash|\#0*(?:39|45|160|173|8209|8217)|\#x0*(?:27|2d|a0|ad|2011|2019));|<[^<>]{0,300}>';
        $re = implode("(?:[$sp,(\/]|\\.(?=\\p{L})|$ent){1,12}", noms_mots_re($name));
        if ($keep) { // le nom entier d'une personne montrée (jamais par-dessus une virgule : « Jean MARTIN, DURAND Paul » en nomme deux)
            $re = '(?:(?:' . implode('|', array_map(static fn($s) => implode("(?:[$sp]|$ent){1,12}", noms_mots_re($s)), $keep)) . ')(?![\p{L}\p{Mn}])(*SKIP)(*F)|' . $re . ')';
        }
        $memo[$k] = '/(?<![\p{L}\p{Mn}])' . $re . '(?![\p{L}\p{Mn}])/iu';
    }
    return $short ? '/(*NO_JIT)' . substr($memo[$k], 1) : $memo[$k];
}
/** chaque mot d'un nom → son expression, sans accents ni capitales */
function noms_mots_re(string $name): array
{
    $map = noms_lettres();
    $words = [];
    foreach (explode(' ', trim(noms_plier($name))) as $w) {
        $re = ''; $chars = mb_str_split($w); $n = count($chars);
        for ($i = 0; $i < $n; $i++) {
            $c = $chars[$i]; $two = $c . ($chars[$i + 1] ?? '');
            if ($i + 1 < $n && isset($map[$two])) { $re .= '(?:' . noms_lettre_re($c, $map) . noms_lettre_re($chars[$i + 1], $map) . '|[' . $map[$two] . ']|&(?:' . $two . 'lig|szlig);)'; $i++; continue; }
            $re .= noms_lettre_re($c, $map);
        }
        $words[] = $re;
    }
    return $words;
}
function noms_lettre_re(string $c, array $map): string
{
    if (!preg_match('/^[a-z]$/', $c)) { return preg_quote($c, '/') . '\p{Mn}*'; }
    $acc = $map[$c] ?? '';
    return '(?:[' . $c . $acc . ']\p{Mn}*' . ($acc !== '' ? '|&' . $c . '(?:acute|grave|circ|uml|cedil|tilde|ring|caron|macr|slash);' : '') . ')';
}

/** Ceux de $names qui ont tous leurs mots dans ce texte (un tri rapide : la plupart des textes n'en ont aucun) */
function noms_presents(string $text, array $names): array
{
    if (!$names || strcspn($text, " ,.-'`<&_/(\t\n\r\xC2\xCA\xE2") === strlen($text)) { return []; } // un seul mot : aucun nom entier
    static $memo = []; // [[la liste, le mot le plus rare de chaque nom => [[n° du nom, ses mots]…]]…] : un export pose la même question des milliers de fois
    $index = null;
    foreach ($memo as [$l, $ix]) { if ($l === $names) { $index = $ix; break; } }
    if ($index === null) {
        $index = []; $split = []; $freq = [];
        foreach ($names as $i => $n) {
            $split[$i] = array_values(array_filter(explode(' ', trim(noms_plier((string) $n))), static fn($x) => $x !== ''));
            foreach ($split[$i] as $w) { $freq[$w] = ($freq[$w] ?? 0) + 1; }
        }
        foreach ($split as $i => $words) {
            if (!$words) { continue; }
            $rare = $words[0]; foreach ($words as $w) { if ($freq[$w] < $freq[$rare]) { $rare = $w; } }
            $index[$rare][] = [$i, $words];
        }
        if (count($memo) > 3) { array_shift($memo); }
        $memo[] = [$names, $index];
    }
    $words = array_fill_keys(explode(' ', noms_plier($text)), true);
    $hit = [];
    foreach ($words as $word => $_) {
        foreach ($index[$word] ?? [] as [$i, $w]) { foreach ($w as $x) { if (!isset($words[$x])) { continue 2; } } $hit[$i] = $names[$i]; }
    }
    ksort($hit); // l'ordre de la liste : les plus longs d'abord
    return array_values($hit);
}

/** Le texte sans ces noms : chacun devient $mark ; une balise qui coupait le nom reste. $n : combien de fois. */
function noms_retirer(string $text, array $names, string $mark, ?int &$n = null): string
{
    $n = (int) $n;
    $found = noms_presents($text, $names);
    if ($found && !mb_check_encoding($text, 'UTF-8')) { $text = mb_scrub($text, 'UTF-8'); } // un octet abîmé (vieil import) : l'expression ne lirait plus rien
    foreach ($found as $name) {
        $out = preg_replace_callback(noms_re($name, strlen($text) < 20000), static function ($m) use ($mark, &$n) {
            $n++;
            return $mark . (preg_match_all('/<[^<>]*>/', $m[0], $tags) ? implode('', $tags[0]) : '');
        }, $text);
        if (is_string($out)) { $text = $out; }
    }
    return $text;
}

/** Le premier de ces noms trouvé dans le texte, ou null */
function noms_trouver(string $text, array $names): ?string
{
    $found = noms_presents($text, $names);
    if ($found && !mb_check_encoding($text, 'UTF-8')) { $text = mb_scrub($text, 'UTF-8'); }
    foreach ($found as $name) { if (preg_match(noms_re($name, strlen($text) < 20000), $text)) { return $name; } }
    return null;
}

/** Le nom neutre sous lequel part un fichier qui porte celui d'une personne cachée (« zoe-durand-1999.jpg ») ; null : il garde le sien */
function noms_fichier(string $file, array $noms): ?string
{
    if (!$noms || trim($file) === '' || preg_match('#^https?://#i', $file)) { return null; }
    $base = basename(str_replace('\\', '/', $file));
    if (noms_trouver($base, $noms) === null) { return null; }
    $ext = strtolower(pathinfo($base, PATHINFO_EXTENSION)); $path = MEDIA_DIR . '/' . $base;
    return 'photo-' . substr(sha1($path . '|' . (int) @filemtime($path)), 0, 12) . ($ext !== '' ? '.' . $ext : '');
}

/** … dans tout un tableau (jamais dans un nom de fichier) */
function noms_retirer_partout(array &$v, array $noms, string $mark = '[nom retiré]'): void
{
    array_walk_recursive($v, static function (&$x, $k) use ($noms, $mark): void { if (is_string($x) && !in_array($k, ['filename', 'thumbnail', 'img'], true)) { $x = noms_retirer($x, $noms, $mark); } });
}

/** Un export en « Mode confidentialité » (ou sans les vivants) : une valeur, ou tout un tableau, sans le nom des personnes laissées de côté, écrit à la main dans un texte. */
function export_sans_noms(PDO $pdo, mixed $v): mixed
{
    static $noms = null;
    if ($noms === null) { require_once __DIR__ . '/vivants.php'; $noms = noms_caches($pdo, vivants_export_hidden($pdo)); }
    if (!$noms) { return $v; }
    if (is_string($v)) { return noms_retirer($v, $noms, '[nom retiré]'); }
    if (is_array($v)) { noms_retirer_partout($v, $noms); }
    return $v;
}
