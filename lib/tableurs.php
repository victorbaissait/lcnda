<?php
declare(strict_types=1);

/*
 * 📊 Tableurs joints aux médias (.xlsx, .ods, .csv) : contrôlés à l'entrée (upload.php), servis seulement en téléchargement
 * (router.php), aperçu des premières lignes d'un CSV en lecture seule (api.php?action=table_preview).
 * L'app ne les ouvre jamais avec un moteur de tableur : elle les garde, les télécharge, et montre au plus un aperçu en texte.
 *
 * Contrôles à l'entrée (tableur_check) — le vrai contenu, jamais seulement l'extension ou le type annoncé par le navigateur :
 *  - seulement .xlsx, .ods, .csv ; .xls, .xlsm, .xlsb, .xltm et autres classeurs à macros ou binaires anciens : refusés ;
 *  - .xlsx / .ods : une vraie archive ZIP (PK…), avec ses marques ([Content_Types].xml du type « spreadsheetml » principal ;
 *    entrée « mimetype » = application/vnd.oasis.opendocument.spreadsheet) ; refusée si elle contient des macros
 *    (vbaProject.bin, macros, Basic/, Scripts/), des liens externes (externalLinks, connexions, TargetMode="External" du classeur,
 *    sources DDE / tables liées d'un .ods) ou des objets OLE (embeddings, oleObject, activeX ; draw:object-ole et « Object N » d'un .ods —
 *    les graphiques d'un .ods, rangés dans « Object N/ », restent permis) ;
 *  - bombe ZIP : nombre d'entrées, taille totale décompressée et taux de compression bornés ; les entrées lues le sont par petits
 *    morceaux, jamais plus que la borne (même si l'archive ment sur ses tailles) ;
 *  - .csv : du texte UTF-8 ou Latin-1 (Windows-1252), sans octet nul ni caractère de contrôle, taille et nombre de lignes raisonnables,
 *    qui n'est pas un autre fichier renommé (PDF, ZIP, EXE, page web…).
 *  - taille : au plus 20 Mo (ou moins si Réglages → Fichiers des médias est plus bas).
 *
 * 🛡 Injection de formules (CSV) : une cellule qui commence par = + - @ (ou une tabulation, un retour chariot) peut être calculée
 * par un tableur qui ouvre le fichier. Choix : le fichier gardé n'est JAMAIS modifié (c'est le document de la famille, intact dans
 * les sauvegardes) ; c'est la copie servie par l'app (router.php) qui reçoit une apostrophe devant ces cellules (la règle OWASP :
 * la cellule est lue comme du texte, jamais calculée), et l'aperçu les montre comme du texte (échappé, jamais interprété).
 * Un simple nombre négatif ou signé (-12, +3,5) reste un nombre.
 */

const TABLEUR_EXTS = ['xlsx', 'ods', 'csv'];
const TABLEUR_MIME = [
    'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'ods' => 'application/vnd.oasis.opendocument.spreadsheet',
    'csv' => 'text/csv',
];
/** classeurs qui peuvent porter des macros, des liens actifs ou un ancien format binaire : refusés avec une explication */
const TABLEUR_REFUSED_EXTS = ['xls', 'xlsm', 'xlsb', 'xltm', 'xlt', 'xltx', 'xla', 'xlam', 'xll', 'xlw', 'ots', 'fods', 'sxc', 'slk', 'dif', 'iqy', 'numbers', 'wk1', 'wks', 'et'];
const TABLEUR_MAX_MB = 20;
const TABLEUR_ZIP_MAX_ENTRIES = 2000;
const TABLEUR_ZIP_MAX_TOTAL = 200 * 1048576;  // 200 Mo une fois décompressé, au plus
const TABLEUR_ZIP_MAX_RATIO = 100;            // une entrée de plus d'1 Mo compressée plus de 100 fois : bombe
const TABLEUR_CSV_MAX_LINES = 200000;

/** la taille la plus grande d'un tableur, en Mo (20, ou moins si le réglage des médias est plus bas) */
function tableur_limit_mb(?PDO $pdo = null): int
{
    $img = TABLEUR_MAX_MB;
    if (function_exists('media_limits')) { try { $img = (int) (media_limits($pdo)['image_mb'] ?? TABLEUR_MAX_MB); } catch (Throwable) {} }
    return max(1, min(TABLEUR_MAX_MB, $img));
}

function tableur_t(string $text, array $vars = []): string
{
    return function_exists('i18n_t') ? i18n_t($text, $vars) : strtr($text, array_combine(array_map(static fn($k) => '{' . $k . '}', array_keys($vars)), array_map('strval', $vars)) ?: []);
}

/** l'extension d'un nom envoyé, en minuscules */
function tableur_ext(string $name): string
{
    return strtolower(pathinfo($name, PATHINFO_EXTENSION));
}

/** une extension de classeur refusée (macros, ancien format) : le message à montrer ; '' sinon */
function tableur_refused_message(string $name): string
{
    $ext = tableur_ext($name);
    if (!in_array($ext, TABLEUR_REFUSED_EXTS, true)) { return ''; }
    return tableur_t('Format refusé : {name}. Les classeurs .{ext} peuvent contenir des macros ou sont d’un ancien format : enregistre-le en .xlsx, .ods ou .csv, puis envoie-le à nouveau.', ['name' => $name, 'ext' => $ext]);
}

/**
 * Contrôle un tableur envoyé ; renvoie son extension gardée (xlsx, ods, csv), ou null si le nom n'est pas celui d'un tableur
 * (upload.php fait alors ses contrôles habituels). Lève RuntimeException (message en français) s'il est refusé.
 */
function tableur_check(string $tmp, string $name, ?int $size = null, ?PDO $pdo = null): ?string
{
    if (($msg = tableur_refused_message($name)) !== '') { throw new RuntimeException($msg); }
    $ext = tableur_ext($name);
    if (!in_array($ext, TABLEUR_EXTS, true)) { return null; }
    clearstatcache(true, $tmp);
    $bytes = is_file($tmp) ? (int) filesize($tmp) : 0;
    if ($bytes <= 0) { throw new RuntimeException(tableur_t('Ce fichier est vide (0 octet) : {name}.', ['name' => $name])); }
    $limit = tableur_limit_mb($pdo);
    if (max($bytes, (int) $size) > $limit * 1048576) { throw new RuntimeException(tableur_t('{name} dépasse {n} Mo, la taille la plus grande pour un tableur.', ['name' => $name, 'n' => $limit])); }
    $head = (string) file_get_contents($tmp, false, null, 0, 8);
    if ($ext === 'csv') { tableur_check_csv($tmp, $name, $head); return 'csv'; }
    if (str_starts_with($head, "\xD0\xCF\x11\xE0")) { throw new RuntimeException(tableur_t('{name} n’est pas un vrai classeur .{ext} : c’est un ancien classeur Excel, ou un classeur protégé par un mot de passe. Enregistre-le en .xlsx, .ods ou .csv, sans mot de passe.', ['name' => $name, 'ext' => $ext])); }
    if (!str_starts_with($head, "PK\x03\x04")) { throw new RuntimeException(tableur_t('{name} n’est pas un vrai classeur .{ext} (son contenu est celui d’un autre fichier, renommé) : il est refusé.', ['name' => $name, 'ext' => $ext])); }
    tableur_check_zip($tmp, $name, $ext, $bytes);
    return $ext;
}

/** lit au plus $max octets d'une entrée de l'archive, par petits morceaux (une archive qui ment sur ses tailles ne déborde pas) */
function tableur_zip_read(ZipArchive $za, string $entry, int $max): ?string
{
    $fp = $za->getStream($entry);
    if ($fp === false) { return null; }
    $out = '';
    while (!feof($fp) && strlen($out) <= $max) { $c = fread($fp, 65536); if ($c === false || $c === '') { break; } $out .= $c; }
    fclose($fp);
    return strlen($out) > $max ? substr($out, 0, $max) : $out;
}

/** cherche des motifs dans une entrée lue par morceaux (au plus $max octets) ; renvoie le motif trouvé ou '' */
function tableur_zip_scan(ZipArchive $za, string $entry, array $patterns, int $max): string
{
    $fp = $za->getStream($entry);
    if ($fp === false) { return ''; }
    $read = 0; $tail = '';
    try {
        while (!feof($fp) && $read < $max) {
            $c = fread($fp, 262144); if ($c === false || $c === '') { break; }
            $read += strlen($c); $buf = $tail . $c;
            foreach ($patterns as $p) { if (preg_match($p, $buf)) { return $p; } }
            $tail = substr($buf, -400);
        }
    } finally { fclose($fp); }
    return '';
}

function tableur_check_zip(string $tmp, string $name, string $ext, int $bytes): void
{
    $bad = static fn(string $why) => new RuntimeException(tableur_t('{name} est refusé : {why}', ['name' => $name, 'why' => $why]));
    $za = new ZipArchive();
    if ($za->open($tmp, ZipArchive::RDONLY) !== true) { throw new RuntimeException(tableur_t('{name} n’est pas un vrai classeur .{ext} : l’archive est abîmée ou n’en est pas une.', ['name' => $name, 'ext' => $ext])); }
    try {
        $n = $za->numFiles;
        if ($n < 1 || $n > TABLEUR_ZIP_MAX_ENTRIES) { throw $bad(tableur_t('il contient {n} fichiers, bien plus qu’un classeur ordinaire (bombe ZIP ?).', ['n' => $n])); }
        $total = 0; $names = [];
        for ($i = 0; $i < $n; $i++) {
            $st = $za->statIndex($i); if (!$st) { throw $bad(tableur_t('l’archive est abîmée.')); }
            $nm = str_replace('\\', '/', (string) $st['name']); $names[] = $nm;
            if ($nm === '' || str_starts_with($nm, '/') || preg_match('#(^|/)\.\.(/|$)#', $nm) || preg_match('#^[A-Za-z]:#', $nm) || str_contains($nm, "\0")) { throw $bad(tableur_t('l’archive contient un chemin interdit.')); }
            if (((int) ($st['encryption_method'] ?? 0)) !== 0) { throw $bad(tableur_t('il est protégé par un mot de passe.')); }
            $size = max(0, (int) ($st['size'] ?? 0)); $packed = max(1, (int) ($st['comp_size'] ?? 0));
            if ($size > 1048576 && $size / $packed > TABLEUR_ZIP_MAX_RATIO) { throw $bad(tableur_t('une de ses parties est anormalement compressée (bombe ZIP).')); }
            $total += $size;
            if ($total > TABLEUR_ZIP_MAX_TOTAL) { throw $bad(tableur_t('une fois ouvert, il ferait plus de {n} Mo (bombe ZIP ?).', ['n' => intdiv(TABLEUR_ZIP_MAX_TOTAL, 1048576)])); }
        }
        if ($total > 10 * 1048576 && $total / max(1, $bytes) > TABLEUR_ZIP_MAX_RATIO) { throw $bad(tableur_t('il est anormalement compressé (bombe ZIP).')); }
        // macros, objets OLE, liens externes : d'après les noms des parties
        foreach ($names as $nm) {
            $low = strtolower($nm);
            if (basename($low) === 'vbaproject.bin' || str_contains($low, 'vbaproject') || str_contains($low, 'macros') || preg_match('#(^|/)(basic|scripts)/#', $low) || str_ends_with($low, '.bin') && str_contains($low, 'vba')) { throw $bad(tableur_t('il contient des macros.')); }
            if (preg_match('#(^|/)(embeddings|activex)/#', $low) || str_contains($low, 'oleobject') || preg_match('#^object ?\d+$#', $low)) { throw $bad(tableur_t('il contient des objets OLE (des fichiers ou programmes glissés dedans).')); }
            if (preg_match('#(^|/)externallinks/#', $low) || basename($low) === 'connections.xml') { throw $bad(tableur_t('il contient des liens vers d’autres fichiers ou des connexions à des données externes.')); }
        }
        if ($ext === 'xlsx') {
            if (!in_array('[Content_Types].xml', $names, true)) { throw new RuntimeException(tableur_t('{name} n’est pas un vrai classeur .xlsx : il lui manque sa description ([Content_Types].xml).', ['name' => $name])); }
            $ct = (string) tableur_zip_read($za, '[Content_Types].xml', 1048576);
            if (preg_match('/macroEnabled|vbaProject|vbaData|application\/vnd\.ms-excel\.(sheet\.binary|template\.macro|addin)/i', $ct)) { throw $bad(tableur_t('il contient des macros.')); }
            if (preg_match('/oleObject|activeX/i', $ct)) { throw $bad(tableur_t('il contient des objets OLE (des fichiers ou programmes glissés dedans).')); }
            if (preg_match('/externalLink|connections\+xml/i', $ct)) { throw $bad(tableur_t('il contient des liens vers d’autres fichiers ou des connexions à des données externes.')); }
            if (!preg_match('#ContentType="application/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet\.main\+xml"#', $ct)) { throw new RuntimeException(tableur_t('{name} n’est pas un vrai classeur .xlsx : ce n’est pas un classeur Excel ordinaire (modèle, document Word ou autre fichier renommé ?).', ['name' => $name])); }
            // le classeur ne va rien chercher ailleurs (données externes, autre classeur) ; les liens hypertextes des feuilles restent permis
            foreach ($names as $nm) {
                if (!preg_match('#^xl/_rels/workbook\.xml\.rels$#i', $nm)) { continue; }
                if (preg_match('/TargetMode\s*=\s*"External"/i', (string) tableur_zip_read($za, $nm, 1048576))) { throw $bad(tableur_t('il contient des liens vers d’autres fichiers ou des connexions à des données externes.')); }
            }
        } else { // ods
            $mt = $za->locateName('mimetype') !== false ? trim((string) tableur_zip_read($za, 'mimetype', 200)) : '';
            if ($mt !== 'application/vnd.oasis.opendocument.spreadsheet') { throw new RuntimeException(tableur_t('{name} n’est pas un vrai classeur .ods : son entrée « mimetype » n’est pas celle d’un classeur OpenDocument.', ['name' => $name])); }
            foreach (['content.xml', 'settings.xml', 'styles.xml'] as $part) {
                if ($za->locateName($part) === false) { if ($part === 'content.xml') { throw new RuntimeException(tableur_t('{name} n’est pas un vrai classeur .ods : il lui manque son contenu (content.xml).', ['name' => $name])); } continue; }
                $hit = tableur_zip_scan($za, $part, ['/<office:scripts?\b[^>]*>\s*<office:(script|event-listeners)/i', '/<script:/i', '/<office:event-listeners\b/i', '/<draw:object-ole\b/i', '/<(table|office):dde-source\b|<table:table-source\b|<office:dde-connection/i'], TABLEUR_ZIP_MAX_TOTAL);
                if ($hit === '') { continue; }
                if (str_contains($hit, 'draw:object')) { throw $bad(tableur_t('il contient des objets OLE (des fichiers ou programmes glissés dedans).')); }
                if (str_contains($hit, 'dde') || str_contains($hit, 'table-source')) { throw $bad(tableur_t('il contient des liens vers d’autres fichiers ou des connexions à des données externes.')); }
                throw $bad(tableur_t('il contient des macros.'));
            }
        }
    } finally { $za->close(); }
}

/** un CSV : du texte (UTF-8 ou Latin-1), sans octet nul ni contrôle, de taille et de lignes raisonnables, pas un autre fichier renommé */
function tableur_check_csv(string $tmp, string $name, string $head): void
{
    $raw = (string) file_get_contents($tmp);
    $start = ltrim(substr($raw, 0, 512), "\xEF\xBB\xBF \t\r\n");
    $magic = ['%PDF' => 'PDF', "PK\x03\x04" => 'ZIP', 'MZ' => 'EXE', "\x7FELF" => 'EXE', "\xD0\xCF\x11\xE0" => 'Excel', "\x89PNG" => 'PNG', "\xFF\xD8\xFF" => 'JPEG', 'GIF8' => 'GIF'];
    foreach ($magic as $sig => $what) { if (str_starts_with($raw, $sig)) { throw new RuntimeException(tableur_t('{name} n’est pas un vrai fichier .csv : c’est un fichier {what} renommé. Il est refusé.', ['name' => $name, 'what' => $what])); } }
    if (preg_match('/^(<\?php|<\?xml|<!doctype|<html|<script|<svg|#!)/i', $start)) { throw new RuntimeException(tableur_t('{name} n’est pas un vrai fichier .csv : c’est une page, un script ou un autre fichier renommé. Il est refusé.', ['name' => $name])); }
    if (str_contains($raw, "\0")) { throw new RuntimeException(tableur_t('{name} n’est pas un fichier .csv lisible : il contient des octets nuls (un fichier binaire, ou un texte en UTF-16). Enregistre-le en CSV UTF-8.', ['name' => $name])); }
    if (preg_match('/[\x01-\x08\x0B\x0E-\x1F\x7F]/', $raw)) { throw new RuntimeException(tableur_t('{name} n’est pas un fichier .csv lisible : il contient des caractères de contrôle (un fichier binaire renommé ?).', ['name' => $name])); }
    $lines = substr_count($raw, "\n") + 1;
    if ($lines > TABLEUR_CSV_MAX_LINES) { throw new RuntimeException(tableur_t('{name} a trop de lignes ({n}) : au plus {max}.', ['name' => $name, 'n' => $lines, 'max' => TABLEUR_CSV_MAX_LINES])); }
    // UTF-8 valide, sinon Latin-1 / Windows-1252 (tout octet y est une lettre ; les contrôles sont déjà refusés)
}

/** l'encodage d'un CSV : 'UTF-8' ou 'Windows-1252' */
function tableur_csv_encoding(string $raw): string
{
    return mb_check_encoding($raw, 'UTF-8') ? 'UTF-8' : 'Windows-1252';
}

/** le séparateur le plus probable (; , tabulation |) d'après les premières lignes */
function tableur_csv_delimiter(string $raw): string
{
    $sample = substr($raw, 0, 20000); $best = ','; $score = -1;
    foreach ([';', ',', "\t", '|'] as $d) {
        $counts = []; $inQ = false; $c = 0;
        for ($i = 0, $n = strlen($sample); $i < $n && count($counts) < 20; $i++) {
            $ch = $sample[$i];
            if ($ch === '"') { $inQ = !$inQ; }
            elseif (!$inQ && $ch === $d) { $c++; }
            elseif (!$inQ && $ch === "\n") { $counts[] = $c; $c = 0; }
        }
        if ($c) { $counts[] = $c; }
        $counts = array_filter($counts); if (!$counts) { continue; }
        $s = count($counts) * 10 + min($counts);
        if ($s > $score) { $score = $s; $best = $d; }
    }
    return $best;
}

/** une cellule qui serait calculée par un tableur (= + - @, tabulation, retour chariot) ; un simple nombre signé n'en est pas une */
function tableur_csv_risky(string $cell): bool
{
    if ($cell === '' || !in_array($cell[0], ['=', '+', '-', '@', "\t", "\r"], true)) { return false; }
    // même règle que csvSafe() des exports CSV de l'app (assets/js/app.js) : un nombre (-12, +3,5, -1 200,50, 1e-3) reste un nombre
    return !preg_match('/^[-+]?\d+(?:[.,\s\x{00A0}\x{202F}]\d+)*(?:[eE][-+]?\d+)?$/u', $cell);
}

/**
 * Découpe un CSV en lignes de cellules (guillemets « "" » respectés). $max : nombre de lignes au plus (0 : toutes).
 * Chaque ligne : liste de cellules ['v' => texte, 'q' => entre guillemets, 'o' => position du premier caractère].
 */
function tableur_csv_parse(string $raw, string $delim, int $max = 0): array
{
    $rows = []; $row = []; $cell = ''; $inQ = false; $quoted = false; $o = 0; $n = strlen($raw); $i = 0;
    if (str_starts_with($raw, "\xEF\xBB\xBF")) { $i = 3; $o = 3; }
    $push = static function () use (&$row, &$cell, &$quoted, &$o) { $row[] = ['v' => $cell, 'q' => $quoted, 'o' => $o]; $cell = ''; $quoted = false; };
    for (; $i < $n; $i++) {
        $ch = $raw[$i];
        if ($inQ) {
            if ($ch === '"') { if ($i + 1 < $n && $raw[$i + 1] === '"') { $cell .= '"'; $i++; } else { $inQ = false; } }
            else { $cell .= $ch; }
            continue;
        }
        if ($ch === '"' && $cell === '' && !$quoted) { $inQ = true; $quoted = true; $o = $i + 1; continue; }
        if ($ch === $delim) { $push(); $o = $i + 1; continue; }
        if ($ch === "\n" || $ch === "\r") {
            if ($ch === "\r" && $i + 1 < $n && $raw[$i + 1] === "\n") { $i++; }
            $push(); $rows[] = $row; $row = []; $o = $i + 1;
            if ($max && count($rows) >= $max) { return $rows; }
            continue;
        }
        $cell .= $ch;
    }
    if ($cell !== '' || $quoted || $row) { $push(); $rows[] = $row; }
    return $rows;
}

/** la copie servie d'un CSV : une apostrophe devant chaque cellule qui serait calculée (le fichier gardé n'est pas touché) */
function tableur_csv_neutralize(string $raw): string
{
    $delim = tableur_csv_delimiter($raw);
    $inserts = [];
    foreach (tableur_csv_parse($raw, $delim) as $row) { foreach ($row as $c) { if (tableur_csv_risky($c['v'])) { $inserts[] = $c['o']; } } }
    if (!$inserts) { return $raw; }
    $out = ''; $prev = 0;
    foreach ($inserts as $pos) { $out .= substr($raw, $prev, $pos - $prev) . "'"; $prev = $pos; }
    return $out . substr($raw, $prev);
}

/** l'aperçu en lecture seule des premières lignes d'un CSV : texte seulement (la page l'échappe), cellules « formule » marquées */
function tableur_csv_preview(string $path, int $maxRows = 20, int $maxCols = 20): array
{
    $raw = (string) file_get_contents($path, false, null, 0, 2 * 1048576);
    $enc = tableur_csv_encoding($raw);
    if ($enc !== 'UTF-8') { $raw = mb_convert_encoding($raw, 'UTF-8', 'Windows-1252'); }
    $delim = tableur_csv_delimiter($raw);
    $parsed = tableur_csv_parse($raw, $delim, $maxRows + 1);
    $rows = []; $cols = 0;
    foreach (array_slice($parsed, 0, $maxRows) as $r) {
        $cells = [];
        foreach (array_slice($r, 0, $maxCols) as $c) { $v = (string) $c['v']; $cells[] = ['v' => mb_substr(str_replace("\r", ' ', $v), 0, 200), 'f' => tableur_csv_risky($v)]; }
        $cols = max($cols, count($r)); $rows[] = $cells;
    }
    return ['rows' => $rows, 'more' => count($parsed) > $maxRows, 'cols' => $cols, 'more_cols' => $cols > $maxCols, 'encoding' => $enc, 'delimiter' => $delim === "\t" ? 'tab' : $delim];
}

/** les en-têtes d'un tableur servi : toujours en téléchargement, jamais deviné ni affiché dans la page */
function tableur_serve_headers(string $ext, string $filename, ?string $charset = null): void
{
    $type = TABLEUR_MIME[$ext] ?? 'application/octet-stream';
    header('Content-Type: ' . $type . ($ext === 'csv' ? '; charset=' . ($charset === 'Windows-1252' ? 'windows-1252' : 'utf-8') : ''));
    header('Content-Disposition: attachment; filename="' . preg_replace('/[^A-Za-z0-9._-]/', '_', basename($filename)) . '"');
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'none'; sandbox");
}

/** api.php?action=table_preview&id=… : l'aperçu d'un CSV de l'app (consultation : rien pour une personne vivante ou confidentielle) */
function tableur_preview_api(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT id, filename, media_type, title FROM media WHERE id=?'); $s->execute([$id]);
    $m = $s->fetch(PDO::FETCH_ASSOC);
    if (!$m || (string) $m['media_type'] !== 'table') { throw new RuntimeException(tableur_t('Tableur introuvable.')); }
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) {
        if (!function_exists('ep_media_private')) { require_once __DIR__ . '/enquete_photo.php'; }
        if (!empty(ep_media_private($pdo, [$id])[$id])) { throw new RuntimeException(tableur_t('Tableur introuvable.')); }
    }
    $fn = basename((string) $m['filename']);
    $ext = tableur_ext($fn);
    $root = realpath(MEDIA_DIR); $path = $root ? realpath($root . '/' . $fn) : false;
    if (!$path || !is_file($path) || !str_starts_with($path, $root . DIRECTORY_SEPARATOR)) { throw new RuntimeException(tableur_t('Le fichier de ce tableur est introuvable.')); }
    if ($ext !== 'csv') { return ['id' => (int) $m['id'], 'ext' => $ext, 'rows' => [], 'preview' => false]; }
    return ['id' => (int) $m['id'], 'ext' => 'csv', 'preview' => true] + tableur_csv_preview($path);
}
