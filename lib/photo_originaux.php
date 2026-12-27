<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📷 Les originaux des photos : la photo telle qu’elle était avant d’être tournée, ou le fichier HEIC d’un iPhone avant sa conversion en JPEG.
 *  - rangés à part (DATA_DIR/originaux-photos, jamais servis comme des médias), un seul par photo et par sorte, jamais remplacé ;
 *  - ils entrent dans les sauvegardes (lib/backup.php, backup_side_dirs « originaux-photos ») ;
 *  - tourner repart toujours de l’original : quatre quarts de tour redonnent le fichier de départ, octet pour octet ;
 *  - la date, le lieu, le profil de couleur et le XMP de l’original sont recopiés dans la photo tournée (orientation remise à 1).
 * La ligne est retrouvée par le NOM du fichier de la photo (unique, tiré au hasard) : la corbeille, la fusion et les versions ne la perdent pas.
 */

require_once __DIR__ . '/fichier_recu.php';

const PO_TABLE = 'media_photo_originals';

function po_dir(): string { return DATA_DIR . '/originaux-photos'; }

function po_ensure(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS media_photo_originals (filename TEXT NOT NULL, kind TEXT NOT NULL, file TEXT NOT NULL, orig_name TEXT NOT NULL DEFAULT \'\',
        turns INTEGER NOT NULL DEFAULT 0, last_md5 TEXT NOT NULL DEFAULT \'\', src_sha256 TEXT NOT NULL DEFAULT \'\', bytes INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT \'\',
        PRIMARY KEY(filename, kind))');
}

function po_row(PDO $pdo, string $filename, string $kind): ?array
{
    if (!db_table_exists($pdo, PO_TABLE)) { return null; }
    $s = $pdo->prepare('SELECT * FROM media_photo_originals WHERE filename=? AND kind=?'); $s->execute([$filename, $kind]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r && is_file(po_dir() . '/' . basename((string) $r['file'])) ? $r : null;
}

/** Garde une copie de $path (vérifiée). Déjà là : rien n’est remplacé. */
function po_keep(PDO $pdo, string $path, string $filename, string $kind, string $origName = '', string $ext = ''): array
{
    po_ensure($pdo);
    if ($r = po_row($pdo, $filename, $kind)) { return $r; }
    if (!is_dir(po_dir()) && !@mkdir(po_dir(), 0775, true) && !is_dir(po_dir())) { throw new LcndaBadInput('Impossible de garder l’original (disque plein ?) : rien n’a été changé.'); }
    $ext = $ext !== '' ? $ext : strtolower(pathinfo($filename, PATHINFO_EXTENSION));
    if ($ext === 'jpeg') { $ext = 'jpg'; }
    $file = bin2hex(random_bytes(16)) . '.' . $ext;
    $to = po_dir() . '/' . $file;
    if (!@copy($path, $to . '.part') || md5_file($to . '.part') !== md5_file($path) || !@rename($to . '.part', $to)) {
        @unlink($to . '.part');
        throw new LcndaBadInput('Impossible de garder l’original (disque plein ?) : rien n’a été changé.');
    }
    $pdo->prepare('INSERT OR REPLACE INTO media_photo_originals(filename, kind, file, orig_name, turns, last_md5, src_sha256, bytes, created_at) VALUES(?,?,?,?,0,?,?,CAST(? AS INTEGER),?)')
        ->execute([$filename, $kind, $file, mb_substr($origName, 0, 200), md5_file($to), hash_file('sha256', $to), (int) filesize($to), date('c')]);
    return po_row($pdo, $filename, $kind);
}

/* ═════════ EXIF : le bloc TIFF, changé seulement là où l’image change ═════════ */

/** Orientation remise à 1, petite vignette (non tournée) détachée, dimensions mises à jour. La date et le lieu ne bougent pas d’un octet. */
function po_tiff_fix(string $t, int $w = 0, int $h = 0, bool $dropThumb = true): string
{
    $le = str_starts_with($t, 'II');
    if (strlen($t) < 14 || (!$le && !str_starts_with($t, 'MM'))) { return $t; }
    $u16 = static fn(int $o): int => $o >= 0 && $o + 2 <= strlen($t) ? (int) unpack($le ? 'v' : 'n', $t, $o)[1] : 0;
    $u32 = static fn(int $o): int => $o >= 0 && $o + 4 <= strlen($t) ? (int) unpack($le ? 'V' : 'N', $t, $o)[1] : 0;
    $put = static function (int $o, string $b) use (&$t): void { if ($o >= 0 && $o + strlen($b) <= strlen($t)) { $t = substr_replace($t, $b, $o, strlen($b)); } };
    $ifd0 = $u32(4); $n = $u16($ifd0); $sub = 0;
    if ($n > 1000) { return $t; }
    for ($i = 0; $i < $n; $i++) {
        $e = $ifd0 + 2 + $i * 12; $tag = $u16($e);
        if ($tag === 0x0112) { $put($e + 8, pack($le ? 'v' : 'n', 1)); }
        if ($tag === 0x8769) { $sub = $u32($e + 8); }
    }
    if ($dropThumb && $n > 0) { $put($ifd0 + 2 + $n * 12, "\0\0\0\0"); }
    if ($sub && $w && $h && ($m = $u16($sub)) <= 1000) {
        for ($i = 0; $i < $m; $i++) {
            $e = $sub + 2 + $i * 12; $tag = $u16($e); $type = $u16($e + 2);
            if (($tag === 0xA002 || $tag === 0xA003) && ($type === 3 || $type === 4)) { $v = $tag === 0xA002 ? $w : $h; $put($e + 8, $type === 3 ? pack($le ? 'v' : 'n', min($v, 65535)) : pack($le ? 'V' : 'N', $v)); }
        }
    }
    return $t;
}

function po_tiff_orientation(string $t): int
{
    $le = str_starts_with($t, 'II');
    if (strlen($t) < 14 || (!$le && !str_starts_with($t, 'MM'))) { return 1; }
    $u16 = static fn(int $o): int => $o >= 0 && $o + 2 <= strlen($t) ? (int) unpack($le ? 'v' : 'n', $t, $o)[1] : 0;
    $ifd0 = (int) unpack($le ? 'V' : 'N', $t, 4)[1];
    for ($i = 0, $n = min(1000, $u16($ifd0)); $i < $n; $i++) {
        if ($u16($ifd0 + 2 + $i * 12) === 0x0112) { $o = $u16($ifd0 + 2 + $i * 12 + 8); return $o >= 1 && $o <= 8 ? $o : 1; }
    }
    return 1;
}

function po_xmp_fix(string $x): string
{
    return (string) preg_replace(['/(tiff:Orientation=")[2-8](")/', '/(<tiff:Orientation>)[2-8](<\/tiff:Orientation>)/'], ['${1}1${2}', '${1}1${2}'], $x);
}

/** Les segments d’un JPEG avant l’image : [[marqueur, segment entier]] */
function po_jpeg_segments(string $b): array
{
    $out = []; $n = strlen($b);
    if (!str_starts_with($b, "\xFF\xD8")) { return $out; }
    for ($i = 2; $i + 4 <= $n && $b[$i] === "\xFF";) {
        $m = ord($b[$i + 1]);
        if ($m === 0xFF) { $i++; continue; }
        if ($m === 0xDA || $m === 0xD9) { break; }
        if ($m === 0x01 || ($m >= 0xD0 && $m <= 0xD8)) { $i += 2; continue; }
        $len = (int) unpack('n', $b, $i + 2)[1];
        if ($len < 2 || $i + 2 + $len > $n) { break; }
        $out[] = [$m, substr($b, $i, 2 + $len)];
        $i += 2 + $len;
    }
    return $out;
}

/** L’Orientation EXIF d’un fichier image (1 = droite) */
function po_orientation(string $b): int
{
    if (str_starts_with($b, "\xFF\xD8")) {
        foreach (po_jpeg_segments($b) as [$m, $s]) { if ($m === 0xE1 && substr($s, 4, 6) === "Exif\0\0") { return po_tiff_orientation(substr($s, 10)); } }
        return 1;
    }
    if (str_starts_with($b, "\x89PNG")) { foreach (po_png_chunks($b) as [$type, $d]) { if ($type === 'eXIf') { return po_tiff_orientation($d); } } return 1; }
    if (substr($b, 8, 4) === 'WEBP') { foreach (po_webp_chunks($b) as [$type, $d]) { if ($type === 'EXIF') { return po_tiff_orientation(str_starts_with($d, "Exif\0\0") ? substr($d, 6) : $d); } } }
    return 1;
}

/** Les informations du JPEG d’origine (Exif, XMP, profil ICC, IPTC, commentaire) recopiées dans le JPEG neuf. */
function po_jpeg_meta(string $src, string $new, int $w, int $h): string
{
    $keep = []; $rgb = true;
    foreach (po_jpeg_segments($src) as [$m, $s]) { if ($m === 0xE2 && substr($s, 4, 12) === "ICC_PROFILE\0" && ord($s[16]) === 1) { $rgb = substr($s, 18 + 16, 4) === 'RGB '; } }
    foreach (po_jpeg_segments($src) as [$m, $s]) {
        if ($m === 0xE1 && substr($s, 4, 6) === "Exif\0\0") { $s = substr($s, 0, 10) . po_tiff_fix(substr($s, 10), $w, $h); }
        elseif ($m === 0xE1) { $x = po_xmp_fix(substr($s, 4)); if (strlen($x) === strlen($s) - 4) { $s = substr($s, 0, 4) . $x; } }
        elseif ($m === 0xE2) { if (substr($s, 4, 12) !== "ICC_PROFILE\0" || !$rgb) { continue; } }
        elseif ($m !== 0xED && $m !== 0xFE) { continue; }
        $keep[] = $s;
    }
    if (!$keep) { return $new; }
    $at = 2; $tail = '';
    foreach (po_jpeg_segments($new) as [$m, $s]) { if ($m !== 0xE0) { break; } $at += strlen($s); }
    return substr($new, 0, $at) . implode('', $keep) . substr($new, $at);
}

function po_png_chunks(string $b): array
{
    $out = []; $n = strlen($b);
    for ($p = 8; $p + 12 <= $n;) {
        $len = (int) unpack('N', $b, $p)[1];
        if ($p + 12 + $len > $n) { break; }
        $out[] = [substr($b, $p + 4, 4), substr($b, $p + 8, $len)];
        $p += 12 + $len;
    }
    return $out;
}
function po_png_chunk(string $type, string $data): string { return pack('N', strlen($data)) . $type . $data . pack('N', crc32($type . $data)); }

function po_png_meta(string $src, string $new): string
{
    $from = po_png_chunks($src); $color = isset($from[0]) ? ord($from[0][1][9] ?? "\2") : 2;
    $keep = []; $types = [];
    foreach ($from as [$type, $d]) {
        if (!in_array($type, ['eXIf', 'iCCP', 'sRGB', 'gAMA', 'cHRM', 'pHYs', 'tEXt', 'zTXt', 'iTXt', 'tIME'], true)) { continue; }
        if (($type === 'iCCP' || $type === 'gAMA') && ($color === 0 || $color === 4)) { continue; }
        if ($type === 'eXIf') { $d = po_tiff_fix($d); }
        if ($type === 'iTXt') { $d = po_xmp_fix($d); }
        $keep[] = po_png_chunk($type, $d); $types[$type] = true;
    }
    if (!$keep) { return $new; }
    $out = substr($new, 0, 8); $first = true;
    foreach (po_png_chunks($new) as [$type, $d]) {
        if (isset($types[$type])) { continue; }
        $out .= po_png_chunk($type, $d);
        if ($first) { $out .= implode('', $keep); $first = false; }
    }
    return $out;
}

function po_webp_chunks(string $b): array
{
    $out = []; $n = strlen($b);
    for ($p = 12; $p + 8 <= $n;) {
        $len = (int) unpack('V', $b, $p + 4)[1];
        if ($p + 8 + $len > $n) { break; }
        $out[] = [substr($b, $p, 4), substr($b, $p + 8, $len)];
        $p += 8 + $len + ($len & 1);
    }
    return $out;
}

function po_webp_meta(string $src, string $new, int $w, int $h): string
{
    if (substr($src, 8, 4) !== 'WEBP') { return $new; }
    $meta = [];
    foreach (po_webp_chunks($src) as [$type, $d]) {
        if ($type === 'ICCP') { $meta['ICCP'] = $d; }
        if ($type === 'EXIF') { $meta['EXIF'] = str_starts_with($d, "Exif\0\0") ? "Exif\0\0" . po_tiff_fix(substr($d, 6), $w, $h) : po_tiff_fix($d, $w, $h); }
        if ($type === 'XMP ') { $meta['XMP '] = po_xmp_fix($d); }
    }
    if (!$meta) { return $new; }
    $img = []; $alpha = false;
    foreach (po_webp_chunks($new) as [$type, $d]) {
        if (!in_array($type, ['ALPH', 'VP8 ', 'VP8L'], true)) { continue; }
        $alpha = $alpha || $type === 'ALPH' || ($type === 'VP8L' && strlen($d) > 4 && (ord($d[4]) & 0x10));
        $img[] = [$type, $d];
    }
    $flags = (isset($meta['ICCP']) ? 0x20 : 0) | ($alpha ? 0x10 : 0) | (isset($meta['EXIF']) ? 0x08 : 0) | (isset($meta['XMP ']) ? 0x04 : 0);
    $chunk = static fn(string $t, string $d): string => $t . pack('V', strlen($d)) . $d . (strlen($d) & 1 ? "\0" : '');
    $body = 'WEBP' . $chunk('VP8X', chr($flags) . "\0\0\0" . substr(pack('V', $w - 1), 0, 3) . substr(pack('V', $h - 1), 0, 3));
    if (isset($meta['ICCP'])) { $body .= $chunk('ICCP', $meta['ICCP']); }
    foreach ($img as [$t, $d]) { $body .= $chunk($t, $d); }
    foreach (['EXIF', 'XMP '] as $t) { if (isset($meta[$t])) { $body .= $chunk($t, $meta[$t]); } }
    return 'RIFF' . pack('V', strlen($body)) . $body;
}

/* ═════════ tourner ═════════ */

/** $source tournée de $turns quarts de tour vers la droite, comme on la voit à l’écran (son orientation EXIF comprise), informations recopiées. */
function po_render(string $source, int $turns, string $ext): string
{
    $src = (string) @file_get_contents($source);
    $loader = ['jpg' => 'imagecreatefromjpeg', 'png' => 'imagecreatefrompng', 'webp' => 'imagecreatefromwebp', 'gif' => 'imagecreatefromgif', 'avif' => 'imagecreatefromavif'][$ext] ?? '';
    if ($loader === '' || !function_exists($loader)) { throw new LcndaBadInput('Format image non pris en charge pour la rotation.'); }
    $img = @$loader($source);
    if (!$img) { throw new LcndaBadInput('Impossible de lire l’image.'); }
    imagealphablending($img, false); imagesavealpha($img, true);
    $o = po_orientation($src);
    if (in_array($o, [2, 7], true)) { imageflip($img, IMG_FLIP_HORIZONTAL); }
    if (in_array($o, [4, 5], true)) { imageflip($img, IMG_FLIP_VERTICAL); }
    $deg = ([3 => 180, 5 => 90, 6 => 90, 7 => 270, 8 => 270][$o] ?? 0) + 90 * (($turns % 4 + 4) % 4); // vers la droite
    if ($deg % 360) {
        $r = imagerotate($img, 360 - $deg % 360, 0); // imagerotate tourne vers la gauche
        if (!$r) { throw new LcndaBadInput('Rotation impossible.'); }
        $img = $r;
    }
    imagealphablending($img, false); imagesavealpha($img, true);
    $w = imagesx($img); $h = imagesy($img);
    ob_start(); // jamais écrite par-dessus la photo : GD dit « vrai » même quand le disque est plein
    $ok = match ($ext) { 'jpg' => imagejpeg($img, null, 95), 'png' => imagepng($img, null, 6), 'webp' => imagewebp($img, null, 92), 'gif' => imagegif($img), 'avif' => function_exists('imageavif') && imageavif($img, null, 80) };
    $bytes = (string) ob_get_clean();
    if (!$ok || $bytes === '') { throw new LcndaBadInput('Impossible d’enregistrer l’image tournée.'); }
    return match ($ext) { 'jpg' => po_jpeg_meta($src, $bytes, $w, $h), 'png' => po_png_meta($src, $bytes), 'webp' => po_webp_meta($src, $bytes, $w, $h), default => $bytes };
}

/**
 * Tourne la photo $path d’un quart de tour ($delta : 1 à droite, -1 à gauche). Repart de l’original gardé ; si la photo a été changée autrement
 * depuis (retouche…), tourne la photo actuelle, et l’original reste tel quel.
 */
function po_turn(PDO $pdo, string $path, string $filename, int $delta): void
{
    $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
    if ($ext === 'jpeg') { $ext = 'jpg'; }
    $had = po_row($pdo, $filename, 'rotate');
    $row = $had ?? po_keep($pdo, $path, $filename, 'rotate');
    $orig = po_dir() . '/' . basename((string) $row['file']);
    $same = md5_file($path) === $row['last_md5'];
    $turns = $same && (int) $row['turns'] >= 0 ? (((int) $row['turns'] + $delta) % 4 + 4) % 4 : -1;
    $bytes = $turns === 0 ? (string) file_get_contents($orig) : ($turns > 0 ? po_render($orig, $turns, $ext) : po_render($path, $delta, $ext));
    if (!file_replace_bytes($path, $bytes)) { throw new LcndaBadInput('Impossible d’enregistrer l’image tournée.'); }
    $pdo->prepare('UPDATE media_photo_originals SET turns=CAST(? AS INTEGER), last_md5=? WHERE filename=? AND kind=?')->execute([$turns, md5($bytes), $filename, 'rotate']);
    @touch($path);
}

/* ═════════ l’écran ═════════ */

function po_media(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM media WHERE id=?'); $s->execute([$id]); $m = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$m) { throw new LcndaBadInput('Média introuvable'); }
    return $m;
}

function po_info(PDO $pdo, int $id): array
{
    $m = po_media($pdo, $id); $fn = (string) $m['filename'];
    $rot = po_row($pdo, $fn, 'rotate'); $heic = po_row($pdo, $fn, 'heic');
    $changed = false;
    if ($rot) { $p = MEDIA_DIR . '/' . $fn; $changed = is_file($p) && md5_file($p) !== md5_file(po_dir() . '/' . basename((string) $rot['file'])); }
    $old = '';
    if (db_table_exists($pdo, 'media_renames')) {
        $s = $pdo->prepare("SELECT old FROM media_renames WHERE new=? AND state='done' ORDER BY id DESC LIMIT 1"); $s->execute([$fn]); $old = (string) ($s->fetchColumn() ?: ''); $s->closeCursor();
    }
    return ['revert' => $changed, 'heic' => $heic ? (string) $heic['orig_name'] : '', 'old_name' => $old];
}

/** ↺ Revenir à l’original. La photo d’avant ce retour est gardée de côté (une seule) pour « ↶ Annuler ». */
function po_restore(PDO $pdo, int $id, bool $undo = false): array
{
    $fn = (string) po_media($pdo, $id)['filename'];
    $rot = po_row($pdo, $fn, 'rotate');
    if (!$rot) { throw new LcndaBadInput('Aucun original gardé pour cette photo.'); }
    $path = MEDIA_DIR . '/' . $fn;
    if (!is_file($path)) { throw new LcndaBadInput('Fichier média introuvable.'); }
    if ($undo) {
        $back = po_row($pdo, $fn, 'before');
        if (!$back) { throw new LcndaBadInput('Trop tard : ce retour ne s’annule plus.'); }
        $bytes = (string) file_get_contents(po_dir() . '/' . basename((string) $back['file']));
        $turns = (int) $back['turns'];
    } else {
        po_drop($pdo, $fn, 'before');
        po_keep($pdo, $path, $fn, 'before');
        $pdo->prepare('UPDATE media_photo_originals SET turns=CAST(? AS INTEGER) WHERE filename=? AND kind=?')->execute([md5_file($path) === $rot['last_md5'] ? (int) $rot['turns'] : -1, $fn, 'before']);
        $bytes = (string) file_get_contents(po_dir() . '/' . basename((string) $rot['file']));
        $turns = 0;
    }
    if ($bytes === '' || !file_replace_bytes($path, $bytes)) { throw new LcndaBadInput('Impossible d’enregistrer l’image (disque plein ?).'); }
    $pdo->prepare('UPDATE media_photo_originals SET turns=CAST(? AS INTEGER), last_md5=? WHERE filename=? AND kind=?')->execute([$turns, md5($bytes), $fn, 'rotate']);
    @touch($path);
    log_change($pdo, 'media', $id, 'rotate', $undo ? 'Retour à l’original annulé' : 'Photo revenue à l’original');
    return po_info($pdo, $id);
}

function po_drop(PDO $pdo, string $filename, ?string $kind = null): void
{
    if (!db_table_exists($pdo, PO_TABLE)) { return; }
    $s = $pdo->prepare('SELECT file FROM media_photo_originals WHERE filename=?' . ($kind ? ' AND kind=?' : '')); $s->execute($kind ? [$filename, $kind] : [$filename]);
    $files = $s->fetchAll(PDO::FETCH_COLUMN);
    $pdo->prepare('DELETE FROM media_photo_originals WHERE filename=?' . ($kind ? ' AND kind=?' : ''))->execute($kind ? [$filename, $kind] : [$filename]);
    foreach ($files as $f) { @unlink(po_dir() . '/' . basename((string) $f)); }
}

/** Une photo change de nom (rangée depuis « À trier », nom simple) : ses originaux la suivent. */
function po_rename(PDO $pdo, string $from, string $to): void
{
    if (db_table_exists($pdo, PO_TABLE)) { $pdo->prepare('UPDATE media_photo_originals SET filename=? WHERE filename=?')->execute([$to, $from]); }
}

/** La place prise : {rotate: {n, bytes}, heic: {n, bytes}} */
function po_stats(PDO $pdo): array
{
    $out = ['rotate' => ['n' => 0, 'bytes' => 0], 'heic' => ['n' => 0, 'bytes' => 0]];
    if (!db_table_exists($pdo, PO_TABLE)) { return $out; }
    foreach ($pdo->query('SELECT kind, file FROM media_photo_originals')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $p = po_dir() . '/' . basename((string) $r['file']);
        if (!is_file($p)) { continue; }
        $k = $r['kind'] === 'heic' ? 'heic' : 'rotate';
        if ($r['kind'] !== 'before') { $out[$k]['n']++; }
        $out[$k]['bytes'] += (int) filesize($p);
    }
    return $out;
}

function po_delete_all(PDO $pdo, string $kind): array
{
    if (!in_array($kind, ['rotate', 'heic'], true)) { throw new LcndaBadInput('Choix inconnu.'); }
    if (db_table_exists($pdo, PO_TABLE)) {
        foreach ($pdo->query('SELECT filename, kind FROM media_photo_originals')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if (($r['kind'] === 'heic') === ($kind === 'heic')) { po_drop($pdo, (string) $r['filename'], (string) $r['kind']); }
        }
        log_change($pdo, 'media', null, 'delete', $kind === 'heic' ? 'Fichiers HEIC d’origine effacés' : 'Originaux des photos tournées effacés');
    }
    return po_stats($pdo);
}

/** Le HEIC d’origine d’une photo qu’on vient d’importer en JPEG : retrouvée par son contenu (taille et empreinte). */
function po_heic_keep(PDO $pdo, ?array $file, string $jpegSha, int $jpegSize): array
{
    if (!$file || (int) ($file['error'] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file((string) $file['tmp_name'])) { throw new LcndaBadInput('Aucun fichier reçu'); }
    $head = (string) file_get_contents((string) $file['tmp_name'], false, null, 0, 16);
    if (substr($head, 4, 4) !== 'ftyp' || !in_array(substr($head, 8, 4), ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'], true)) { throw new LcndaBadInput('Ce fichier n’est pas une photo HEIC.'); }
    if (!preg_match('/^[a-f0-9]{64}$/', $jpegSha) || $jpegSize < 1) { throw new LcndaBadInput('Média introuvable'); }
    $src = (string) $file['tmp_name'];
    $name = basename(str_replace('\\', '/', (string) $file['name']));
    po_ensure($pdo);
    $known = $pdo->prepare("SELECT COUNT(*) FROM media_photo_originals WHERE kind='heic' AND src_sha256=?");
    $known->execute([hash_file('sha256', $src)]);
    $already = (int) $known->fetchColumn() > 0;
    $known->closeCursor();
    if ($already) { return ['kept' => 1]; }
    // un HEIC pour UNE photo : deux HEIC peuvent donner deux JPEG identiques, chacun garde pourtant son fichier
    foreach ($pdo->query("SELECT filename FROM (SELECT filename, id FROM media WHERE filename<>'' ORDER BY id DESC LIMIT 600) ORDER BY id")->fetchAll(PDO::FETCH_COLUMN) as $fn) {
        $p = MEDIA_DIR . '/' . basename((string) $fn);
        if (!is_file($p) || filesize($p) !== $jpegSize || hash_file('sha256', $p) !== $jpegSha || po_row($pdo, (string) $fn, 'heic')) { continue; }
        po_keep($pdo, $src, (string) $fn, 'heic', $name, 'heic');
        return ['kept' => 1];
    }
    // photo rangée ailleurs que dans les médias (ou réencodée) : le HEIC est gardé quand même
    po_keep($pdo, $src, 'heic:' . hash_file('sha256', $src), 'heic', $name, 'heic');
    return ['kept' => 1];
}

/** 📥 Dossier « Scans » : les HEIC que cet ordinateur ne sait pas convertir lui-même. La page les convertit et les renvoie ici. */
function po_scan_file(PDO $pdo, string $name): array
{
    $dir = offsite_expand((string) scan_inbox_settings($pdo)['dir']);
    if ($dir !== '' && function_exists('glock_forbidden_dir') && glock_forbidden_dir($dir)) { $dir = ''; }
    foreach ($dir === '' ? [] : scan_inbox_pending($pdo, $dir) as $f) {
        if ($f['name'] === $name && in_array($f['ext'], ['heic', 'heif'], true)) { return $f + ['dir' => $dir]; }
    }
    throw new LcndaBadInput('Ce fichier n’est plus dans le dossier.');
}

function po_scan_import(PDO $pdo, string $name, ?array $file): array
{
    $f = po_scan_file($pdo, $name);
    if (!$file || (int) ($file['error'] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file((string) $file['tmp_name']) || (@getimagesize((string) $file['tmp_name'])[2] ?? 0) !== IMAGETYPE_JPEG) { throw new LcndaBadInput('Image abîmée ou illisible.'); }
    $stored = bin2hex(random_bytes(16)) . '.jpg';
    if (!received_file_keep((string) $file['tmp_name'], MEDIA_DIR . '/' . $stored)) { throw new LcndaBadInput('Enregistrement impossible (disque plein ?).'); }
    po_keep($pdo, $f['path'], $stored, 'heic', $f['name'], 'heic');
    $pdo->prepare('INSERT INTO media(title, media_type, filename, thumbnail, description) VALUES(?,?,?,?,?)')
        ->execute([pathinfo($f['name'], PATHINFO_FILENAME), 'image', $stored, $stored, 'Arrivé par le dossier Scans le ' . date_ici('d/m/Y à H:i') . ' (' . $f['name'] . ')']);
    $id = (int) $pdo->lastInsertId();
    $pdo->prepare('INSERT OR REPLACE INTO scan_inbox_files(hash, filename, media_id) VALUES(?,?,?)')->execute([$f['hash'], $f['name'], $id]);
    if (!empty(scan_inbox_settings($pdo)['move_imported'])) {
        $done = $f['dir'] . '/' . SCAN_INBOX_DONE;
        if (!is_dir($done)) { @mkdir($done, 0775, true); }
        $dest = $done . '/' . $f['name'];
        if (is_file($dest)) { $dest = $done . '/' . pathinfo($f['name'], PATHINFO_FILENAME) . '-' . date('His') . '.' . $f['ext']; }
        @rename($f['path'], $dest);
    }
    log_change($pdo, 'media', $id, 'upload', 'Photo HEIC du dossier Scans convertie en JPEG');
    return ['media_id' => $id];
}

/**
 * « Page web (.html) » : parmi les images citées, celles qui ne partent jamais avec un fichier à envoyer (confidentielles, masquées : la même
 * liste que pour un invité, lib/visibilite.php). ?names=["a.jpg",…]&ids=1,2. La réponse « null » veut dire : on ne sait pas, rien ne part.
 */
function po_share_check(PDO $pdo): array
{
    require_once __DIR__ . '/visibilite.php';
    $hide = vis_guest_files();
    if ($hide === null) { return ['hidden' => null, 'ids' => []]; }
    $names = json_decode((string) ($_GET['names'] ?? '[]'), true);
    $hidden = array_values(array_filter(is_array($names) ? array_slice($names, 0, 400) : [], static fn($n) => is_string($n) && isset($hide[vis_file_key($n)])));
    $ids = [];
    $s = $pdo->prepare('SELECT filename, thumbnail FROM media WHERE id=?');
    foreach (array_slice(array_filter(array_map('intval', explode(',', (string) ($_GET['ids'] ?? '')))), 0, 400) as $id) {
        $s->execute([$id]); $m = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if (!$m || isset($hide[vis_file_key((string) $m['filename'])])) { $ids[] = $id; }
    }
    return ['hidden' => $hidden, 'ids' => $ids];
}

/** api.php : les actions « photo_orig_… » et « media_names_… » */
function po_dispatch(PDO $pdo, string $action, bool $isWrite, array $data): never
{
    // en consultation et pour un invité : la fiche de la photo dit seulement qu’il n’y a rien à proposer, aucun fichier n’est donné
    $owner = !function_exists('kiosk_state') || empty(kiosk_state()['on']);
    try {
        $id = safe_int($data['media_id'] ?? $_GET['media_id'] ?? 0);
        if (!$isWrite) {
            if ($action === 'photo_orig_share_check') { json_response(po_share_check($pdo)); }
            if (!$owner) { json_response(['revert' => false, 'heic' => '', 'old_name' => '', 'rotate' => ['n' => 0, 'bytes' => 0], 'names' => 0]); }
            if ($action === 'photo_orig_info') { json_response(po_info($pdo, $id)); }
            if ($action === 'photo_orig_stats') { require_once __DIR__ . '/noms_simples.php'; json_response(po_stats($pdo) + ['names' => ns_done_count($pdo)]); }
            if ($action === 'media_names_todo') { require_once __DIR__ . '/noms_simples.php'; json_response(['n' => ns_todo($pdo)]); }
            if ($action === 'photo_orig_file') {
                $r = po_row($pdo, (string) po_media($pdo, $id)['filename'], 'heic');
                if (!$r) { json_response(['error' => 'Aucun original gardé pour cette photo.'], 404); }
                $p = po_dir() . '/' . basename((string) $r['file']);
                header('Content-Type: image/heic'); header('X-Content-Type-Options: nosniff'); header('Cache-Control: no-store, private'); header('Content-Length: ' . filesize($p));
                header('Content-Disposition: attachment; filename="' . (preg_replace('/[^A-Za-z0-9._ -]+/', '-', (string) $r['orig_name']) ?: 'original.heic') . '"');
                while (ob_get_level() > 0) { ob_end_clean(); }
                readfile($p); exit;
            }
            if ($action === 'photo_orig_scan') {
                $f = po_scan_file($pdo, safe_text($_GET['name'] ?? ''));
                header('Content-Type: image/heic'); header('X-Content-Type-Options: nosniff'); header('Cache-Control: no-store, private'); header('Content-Length: ' . filesize($f['path']));
                while (ob_get_level() > 0) { ob_end_clean(); }
                readfile($f['path']); exit;
            }
        } elseif ($owner) {
            if ($action === 'photo_orig_restore') { json_response(['ok' => true, 'result' => po_restore($pdo, $id, !empty($data['undo']))]); }
            if ($action === 'photo_orig_delete') { json_response(['ok' => true, 'result' => po_delete_all($pdo, safe_text($data['kind'] ?? ''))]); }
            if ($action === 'photo_orig_heic') { json_response(['ok' => true, 'result' => po_heic_keep($pdo, $_FILES['heic'] ?? null, safe_text($_POST['sha256'] ?? ''), safe_int($_POST['size'] ?? 0))]); }
            if ($action === 'photo_orig_scan_done') { json_response(['ok' => true, 'result' => po_scan_import($pdo, (string) ($_POST['name'] ?? ''), $_FILES['file'] ?? null)]); }
            require_once __DIR__ . '/noms_simples.php';
            if ($action === 'media_names_run') { json_response(['ok' => true, 'result' => ns_run($pdo, !empty($data['again']))]); }
            if ($action === 'media_names_undo') { json_response(['ok' => true, 'result' => ns_undo($pdo)]); }
        }
        json_response(['error' => 'Action inconnue.'], 404);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    }
}
