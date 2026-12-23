<?php
declare(strict_types=1);
/**
 * ✍️ Ma musique : écrire les étiquettes corrigées DANS les fichiers (sur demande, propriétaire seulement, fichiers d'un dossier
 * de musique suivi ; les copies rangées dans l'app et les sons des Médias ne sont jamais modifiés).
 *
 *  MP3  : étiquette ID3v2 en tête, dans la version du fichier (2.3 s'il n'en a pas) ; les autres cadres sont recopiés tels quels, avec
 *         leurs drapeaux ; ID3v1 de fin tenue à jour ; le remplissage de l'ancienne étiquette est réutilisé quand la nouvelle y tient.
 *  FLAC : bloc VORBIS_COMMENT + bloc PICTURE ; le PADDING existant est réutilisé quand c'est possible (les trames ne bougent pas).
 *  Ogg  : Vorbis et Opus : nouveau paquet de commentaires (pochette METADATA_BLOCK_PICTURE), pages d'en-tête refaites, pages de son
 *         recopiées telles quelles (granules intactes) avec un numéro de page décalé et un CRC recalculé.
 *  M4A  : moov/udta/meta/ilst ; si moov est avant mdat, les décalages stco/co64 sont corrigés (ou un « free » qui suit moov absorbe
 *         la différence) ; si moov est après mdat, rien d'autre ne bouge.
 *  WAV  : LIST/INFO + morceau « id3 » (les autres morceaux sont gardés, dans leur ordre).
 *
 *  🔒 Sûreté : la structure est lue en entier d'abord (un fichier tronqué, un CRC faux, une taille qui dépasse : refusé) ; tout ce
 *  qui sort de l'ordinaire est refusé avec un message clair au lieu de deviner (DRM, MP4 fragmenté, Ogg chaîné ou à plusieurs flux,
 *  FLAC précédé d'ID3, étiquette APE ou Lyrics3, ID3v2.2…). On écrit un fichier temporaire à côté, on RELIT ses étiquettes et on
 *  compare l'empreinte du son (octets du son ; pour Ogg les paquets et granules ; pour M4A le contenu de mdat et chaque morceau
 *  pointé par stco/co64), puis on remplace d'un coup (rename). L'original exact est gardé (DATA_DIR/musique-originaux, 7 jours) pour ↶ :
 *  ↶ remet le fichier d'avant la dernière écriture, octet pour octet, seulement s'il n'a pas changé depuis.
 *  Un champ vide dans l'app ne touche pas le champ du fichier ; une pochette vide non plus ; un champ que le fichier dit déjà non plus
 *  (l'app n'en montre que la première valeur : le deuxième artiste, le deuxième genre restent dans le fichier).
 *  Essais : tests/test-musique-ecrire.js (aller-retour par format, accents, sans étiquette, grande pochette, fichier tronqué).
 */

final class MmwRefuse extends LcndaBadInput {}

const MMW_FORMATS = ['mp3', 'flac', 'ogg', 'm4a', 'wav'];
const MMW_MAX_MOOV = 64 * 1048576;
const MMW_FIELDS = ['title', 'artist', 'album', 'albumArtist', 'genre', 'lyrics'];

function mmw_no(string $m, array $v = []): never { throw new MmwRefuse(function_exists('i18n_t') ? i18n_t($m, $v) : strtr($m, array_combine(array_map(static fn($k) => '{' . $k . '}', array_keys($v)), array_values($v)) ?: [])); }
function mmw_trunc(): never { mmw_no('Ce fichier semble incomplet (tronqué ?) : il n’est pas touché.'); }
function mmw_fail(): never { throw new RuntimeException(function_exists('i18n_t') ? i18n_t('Enregistrement impossible (disque plein ?).') : 'Enregistrement impossible.'); }

/* ═════════ lire et recopier ═════════ */
/** @param resource $fh */
function mmw_rd($fh, int $off, int $len): string
{
    if ($len <= 0) { return ''; }
    if (fseek($fh, $off) !== 0) { return ''; }
    $s = '';
    while (strlen($s) < $len) { $c = fread($fh, min(8388608, $len - strlen($s))); if ($c === false || $c === '') { break; } $s .= $c; }
    return $s;
}
/** @param resource $fh */
function mmw_rdx($fh, int $off, int $len): string { $s = mmw_rd($fh, $off, $len); if (strlen($s) !== $len) { mmw_trunc(); } return $s; }
/** @param resource $in @param resource $out */
function mmw_copy($in, $out, int $from, int $len, ?HashContext $h = null): void
{
    if (fseek($in, $from) !== 0) { mmw_trunc(); }
    $left = $len;
    while ($left > 0) {
        $c = fread($in, min(1048576, $left)); if ($c === false || $c === '') { mmw_trunc(); }
        if (fwrite($out, $c) !== strlen($c)) { mmw_fail(); }
        if ($h) { hash_update($h, $c); }
        $left -= strlen($c);
    }
}
function mmw_put($out, string $s): void { if ($s !== '' && fwrite($out, $s) !== strlen($s)) { mmw_fail(); } }
/** @param resource $fh */
function mmw_hash_range($fh, int $from, int $len, ?HashContext $h = null): HashContext
{
    $h ??= hash_init('sha1');
    if (fseek($fh, $from) !== 0) { mmw_trunc(); }
    $left = $len;
    while ($left > 0) { $c = fread($fh, min(1048576, $left)); if ($c === false || $c === '') { mmw_trunc(); } hash_update($h, $c); $left -= strlen($c); }
    return $h;
}
function mmw_open(string $f, string $mode = 'rb')
{
    $fh = @fopen($f, $mode); if (!$fh) { if ($mode === 'rb') { mmw_no('Ce fichier ne peut pas être lu.'); } mmw_fail(); }
    return $fh;
}

/* ═════════ ce qu'on veut écrire ═════════ */
function mmw_img_mime(string $b): string
{
    if (str_starts_with($b, "\xFF\xD8\xFF")) { return 'image/jpeg'; }
    if (str_starts_with($b, "\x89PNG")) { return 'image/png'; }
    if (str_starts_with($b, 'GIF8')) { return 'image/gif'; }
    if (str_starts_with($b, 'RIFF') && substr($b, 8, 4) === 'WEBP') { return 'image/webp'; }
    return '';
}
/** les valeurs de l'app (vide = on ne touche pas ce champ dans le fichier) */
function mmw_wanted(array $r): array
{
    $w = ['title' => trim((string) ($r['title'] ?? '')), 'artist' => trim((string) ($r['artist'] ?? '')), 'album' => trim((string) ($r['album'] ?? '')),
        'albumArtist' => trim((string) ($r['album_artist'] ?? '')), 'genre' => trim((string) ($r['genre'] ?? '')), 'year' => max(0, (int) ($r['year'] ?? 0)),
        'track' => max(0, (int) ($r['track_no'] ?? 0)), 'disc' => max(0, (int) ($r['disc_no'] ?? 0)), 'lyrics' => trim((string) ($r['lyrics'] ?? '')), 'cover' => '', 'mime' => ''];
    $c = (string) ($r['cover'] ?? '');
    if ($c !== '' && preg_match('#^musique/pochettes/[a-f0-9]{20}\.(jpg|png|webp|gif)$#', $c) && defined('MEDIA_DIR') && is_file(MEDIA_DIR . '/' . $c) && filesize(MEDIA_DIR . '/' . $c) <= 8 * 1048576) {
        $raw = (string) file_get_contents(MEDIA_DIR . '/' . $c); $m = mmw_img_mime($raw);
        if ($m !== '') { $w['cover'] = $raw; $w['mime'] = $m; }
    }
    return $w;
}
function mmw_has(array $w): bool
{
    foreach (MMW_FIELDS as $k) { if ($w[$k] !== '') { return true; } }
    return $w['year'] > 0 || $w['track'] > 0 || $w['disc'] > 0 || $w['cover'] !== '';
}
/** « 1925-05-01 » vaut 1925, « 3/12 » vaut 3 : on garde alors la forme d'origine */
function mmw_same_int(string $old, int $n): bool { return $n > 0 && preg_match('/^\s*0*(\d+)/', $old, $m) === 1 && (int) $m[1] === $n; }
function mmw_int(string $s): int { return preg_match('/^\s*0*(\d+)/', $s, $m) === 1 ? (int) $m[1] : 0; }
/** relire et comparer (champ par champ) */
function mmw_verify(array $w, array $got): void
{
    $names = ['title' => 'titre', 'artist' => 'artiste', 'album' => 'album', 'albumArtist' => 'artiste de l’album', 'genre' => 'genre', 'lyrics' => 'paroles', 'year' => 'année', 'track' => 'piste', 'disc' => 'disque', 'cover' => 'pochette'];
    foreach (MMW_FIELDS as $k) { if ($w[$k] !== '' && trim((string) ($got[$k] ?? '')) !== $w[$k]) { mmw_no('Relecture : le champ « {k} » ne correspond pas. Le fichier n’est pas touché.', ['k' => $names[$k]]); } }
    foreach (['year', 'track', 'disc'] as $k) { if ($w[$k] > 0 && (int) ($got[$k] ?? 0) !== $w[$k]) { mmw_no('Relecture : le champ « {k} » ne correspond pas. Le fichier n’est pas touché.', ['k' => $names[$k]]); } }
    if ($w['cover'] !== '' && ($got['cover'] ?? '') !== sha1($w['cover'])) { mmw_no('Relecture : le champ « {k} » ne correspond pas. Le fichier n’est pas touché.', ['k' => $names['cover']]); }
}
function mmw_utf8(string $s): string { return mb_check_encoding($s, 'UTF-8') ? $s : mb_convert_encoding($s, 'UTF-8', 'Windows-1252'); }

/* ═════════ ID3v2 (MP3, et le morceau « id3 » des WAV) ═════════ */
function mmw_syncsafe(int $n): string { return chr(($n >> 21) & 0x7f) . chr(($n >> 14) & 0x7f) . chr(($n >> 7) & 0x7f) . chr($n & 0x7f); }
function mmw_unsyncsafe(string $b): int { return ((ord($b[0]) & 0x7f) << 21) | ((ord($b[1]) & 0x7f) << 14) | ((ord($b[2]) & 0x7f) << 7) | (ord($b[3]) & 0x7f); }
function mmw_id3_dec(int $enc, string $b): string
{
    $s = match ($enc) {
        0 => mb_convert_encoding($b, 'UTF-8', 'ISO-8859-1'),
        1 => str_starts_with($b, "\xFE\xFF") ? mb_convert_encoding(substr($b, 2), 'UTF-8', 'UTF-16BE') : (str_starts_with($b, "\xFF\xFE") ? mb_convert_encoding(substr($b, 2), 'UTF-8', 'UTF-16LE') : mb_convert_encoding($b, 'UTF-8', 'UTF-16LE')),
        2 => mb_convert_encoding($b, 'UTF-8', 'UTF-16BE'),
        default => mmw_utf8($b),
    };
    return rtrim($s, "\0");
}
/** coupe une chaîne terminée selon l'encodage : [texte, reste] */
function mmw_id3_cut(int $enc, string $b): array
{
    if ($enc === 1 || $enc === 2) {
        for ($i = 0; $i + 1 < strlen($b); $i += 2) { if ($b[$i] === "\0" && $b[$i + 1] === "\0") { return [substr($b, 0, $i), substr($b, $i + 2)]; } }
        return [$b, ''];
    }
    $p = strpos($b, "\0"); return $p === false ? [$b, ''] : [substr($b, 0, $p), substr($b, $p + 1)];
}
function mmw_u16(string $s): string { return "\xFF\xFE" . mb_convert_encoding($s, 'UTF-16LE', 'UTF-8'); }
/** la taille d'un cadre v2.4 : sur 7 bits par octet selon la norme, mais iTunes et d'autres y ont écrit un nombre simple ; on le reconnaît parce que lui seul mène au cadre suivant (ou à la fin) */
function mmw_id3_v4size(string $body, int $p): int
{
    $a = mmw_unsyncsafe(substr($body, $p + 4, 4)); $b = unpack('N', substr($body, $p + 4, 4))[1]; $end = strlen($body);
    if ($a === $b) { return $a; }
    $ok = static fn(int $q): bool => $q === $end || ($q < $end && (preg_match('/^[A-Z][A-Z0-9]{3}/', substr($body, $q, 4)) === 1 || trim(substr($body, $q), "\0") === ''));
    return !$ok($p + 10 + $a) && $ok($p + 10 + $b) ? $b : $a;
}
/** les cadres d'une étiquette ID3v2 (v2.3 ou v2.4), tels quels : [[id, corps, drapeaux, ce qu'on sait en lire ou null]] ; v2.2, ou une fin qu'on ne comprend pas : refusé */
function mmw_id3_frames(string $tag): array
{
    if (strlen($tag) < 10 || !str_starts_with($tag, 'ID3')) { return []; }
    $ver = ord($tag[3]); $flags = ord($tag[5]);
    if ($ver === 2) { mmw_no('Ancienne étiquette ID3v2.2 : cas inhabituel, le fichier n’est pas touché.'); }
    if ($ver !== 3 && $ver !== 4) { mmw_no('Étiquette ID3 inconnue : le fichier n’est pas touché.'); }
    $body = substr($tag, 10, mmw_unsyncsafe(substr($tag, 6, 4)));
    if ($ver === 3 && ($flags & 0x80)) { $body = str_replace("\xFF\x00", "\xFF", $body); }
    $p = 0;
    if ($flags & 0x40) { $p = $ver === 3 ? 4 + (unpack('N', substr($body, 0, 4))[1] ?? 0) : mmw_unsyncsafe(substr($body, 0, 4)); }
    $out = [];
    while ($p + 10 <= strlen($body)) {
        $id = substr($body, $p, 4);
        if (!preg_match('/^[A-Z0-9]{4}$/', $id)) { break; }
        $sz = $ver === 4 ? mmw_id3_v4size($body, $p) : unpack('N', substr($body, $p + 4, 4))[1];
        $ff = ord($body[$p + 9]); $fb = substr($body, $p + 10, $sz);
        if (strlen($fb) !== $sz) { break; }
        if ($ver === 4 && (($ff & 0x02) || ($flags & 0x80))) { $fb = str_replace("\xFF\x00", "\xFF", $fb); $ff &= ~0x02; }
        // compressé, chiffré ou groupé : recopié sans être lu ; v2.4 : la « longueur des données » est devant
        $read = $ff & ($ver === 3 ? 0xE0 : 0x4C) ? null : ($ver === 4 && ($ff & 0x01) ? substr($fb, 4) : $fb);
        $out[] = [$id, $fb, $body[$p + 8] . chr($ff), $read];
        $p += 10 + $sz;
    }
    if (trim(substr($body, $p), "\0") !== '') { mmw_no('Étiquette ID3 inconnue : le fichier n’est pas touché.'); } // il reste des cadres qu'on perdrait
    return $out;
}
/** un texte d'un cadre ; plusieurs valeurs (v2.4) : « A ; B », comme l'écran */
function mmw_id3_text(string $b): string { return implode(' ; ', array_filter(explode("\0", mmw_id3_dec(ord($b[0] ?? "\0"), substr($b, 1))), static fn($x) => $x !== '')); }
function mmw_apic_type(string $b): int { $q = strpos($b, "\0", 1); return $q === false ? -1 : ord($b[$q + 1] ?? "\xFF"); }
/** une étiquette ID3v2.3 ou 2.4 : les cadres gardés + nos champs ; $room : taille à atteindre si on y tient (remplissage) */
function mmw_id3_build(array $w, array $old, int $room = 0, int $ver = 3): string
{
    $managed = [];
    $text = ['title' => 'TIT2', 'artist' => 'TPE1', 'album' => 'TALB', 'albumArtist' => 'TPE2', 'genre' => 'TCON'];
    $oldv = []; foreach ($old as [$id, , , $t]) { if ($t !== null && $id[0] === 'T' && $id !== 'TXXX' && !isset($oldv[$id])) { $oldv[$id] = mmw_id3_text($t); } }
    $add = [];
    foreach ($text as $k => $id) { if ($w[$k] !== '') { $managed[$id] = true; $add[] = [$id, "\x01" . mmw_u16($w[$k])]; } }
    if ($w['year'] > 0 && !mmw_same_int($oldv['TYER'] ?? ($oldv['TDRC'] ?? ''), $w['year'])) { $managed['TYER'] = $managed['TDRC'] = true; $add[] = [$ver === 4 ? 'TDRC' : 'TYER', "\0" . sprintf('%04d', $w['year'])]; }
    if ($w['track'] > 0 && !mmw_same_int($oldv['TRCK'] ?? '', $w['track'])) { $managed['TRCK'] = true; $add[] = ['TRCK', "\0" . $w['track']]; }
    if ($w['disc'] > 0 && !mmw_same_int($oldv['TPOS'] ?? '', $w['disc'])) { $managed['TPOS'] = true; $add[] = ['TPOS', "\0" . $w['disc']]; }
    if ($w['lyrics'] !== '') { $managed['USLT'] = true; $add[] = ['USLT', "\x01" . 'und' . mmw_u16('') . "\0\0" . mmw_u16($w['lyrics'])]; }
    $frames = [];
    foreach ($old as [$id, $b, $fl, $t]) {
        if (isset($managed[$id])) { continue; }
        if ($id === 'APIC' && $w['cover'] !== '' && $t !== null && in_array(mmw_apic_type($t), [0, 3], true)) { continue; }
        $frames[] = [$id, $b, $fl];
    }
    $frames = array_merge($frames, $add);
    if ($w['cover'] !== '') { $frames[] = ['APIC', "\0" . $w['mime'] . "\0" . "\x03" . "\0" . $w['cover']]; }
    $body = '';
    foreach ($frames as $fr) { [$id, $b] = $fr; $body .= $id . ($ver === 4 ? mmw_syncsafe(strlen($b)) : pack('N', strlen($b))) . ($fr[2] ?? "\0\0") . $b; }
    $pad = ($room > 0 && strlen($body) + 10 <= $room) ? $room - 10 - strlen($body) : 1024;
    $size = strlen($body) + $pad;
    if ($size > 0x0FFFFFFF) { mmw_no('Étiquette trop grande pour ce format.'); }
    return 'ID3' . chr($ver) . "\x00\x00" . mmw_syncsafe($size) . $body . str_repeat("\0", $pad);
}
/** relire une étiquette ID3v2 */
function mmw_id3_read(string $tag): array
{
    $g = [];
    foreach (mmw_id3_frames($tag) as [$id, , , $b]) {
        if ($b === null) { continue; }
        $enc = ord($b[0] ?? "\0");
        $map = ['TIT2' => 'title', 'TPE1' => 'artist', 'TALB' => 'album', 'TPE2' => 'albumArtist', 'TCON' => 'genre'];
        if (isset($map[$id]) && !isset($g[$map[$id]])) { $g[$map[$id]] = mmw_id3_text($b); }
        if (($id === 'TYER' || $id === 'TDRC') && !isset($g['year'])) { $g['year'] = mmw_int(mmw_id3_dec($enc, substr($b, 1))); }
        if ($id === 'TRCK' && !isset($g['track'])) { $g['track'] = mmw_int(mmw_id3_dec($enc, substr($b, 1))); }
        if ($id === 'TPOS' && !isset($g['disc'])) { $g['disc'] = mmw_int(mmw_id3_dec($enc, substr($b, 1))); }
        if ($id === 'USLT' && !isset($g['lyrics'])) { [, $rest] = mmw_id3_cut($enc, substr($b, 4)); $g['lyrics'] = mmw_id3_dec($enc, $rest); }
        if ($id === 'APIC' && mmw_apic_type($b) === 3 && !isset($g['cover'])) { $q = strpos($b, "\0", 1); [, $data] = mmw_id3_cut($enc, substr($b, $q + 2)); $g['cover'] = sha1($data); }
    }
    return $g;
}

/* ═════════ MP3 ═════════ */
/** @param resource $fh : [taille de l'étiquette de tête, l'étiquette, taille de l'ID3v1 de fin] */
function mmw_mp3_layout($fh, int $size): array
{
    $head = mmw_rd($fh, 0, 10); $tagLen = 0; $tag = '';
    if (str_starts_with($head, 'ID3')) {
        if (strlen($head) < 10) { mmw_trunc(); }
        $tagLen = 10 + mmw_unsyncsafe(substr($head, 6, 4)) + ((ord($head[5]) & 0x10) ? 10 : 0);
        if ($tagLen >= $size) { mmw_trunc(); }
        $tag = mmw_rdx($fh, 0, $tagLen);
        mmw_id3_frames($tag); // refuse v2.2 et inconnues
    }
    $tail = ($size - $tagLen >= 128 && mmw_rd($fh, $size - 128, 3) === 'TAG') ? 128 : 0;
    if (mmw_rd($fh, $size - $tail - 32, 8) === 'APETAGEX' || mmw_rd($fh, $size - $tail - 9, 9) === 'LYRICS200' || mmw_rd($fh, $size - 10, 3) === '3DI') {
        mmw_no('Ce MP3 a une autre étiquette à la fin (APE, Lyrics3 ou ID3 de fin) : cas inhabituel, le fichier n’est pas touché.');
    }
    // le son commence par une trame (quelques zéros tolérés)
    $probe = mmw_rd($fh, $tagLen, 65536); $i = 0; $n = strlen($probe);
    while ($i < $n && $probe[$i] === "\0") { $i++; }
    if ($i + 1 >= $n || ord($probe[$i]) !== 0xFF || (ord($probe[$i + 1]) & 0xE0) !== 0xE0) { mmw_no('Le début du son est introuvable : cas inhabituel, le fichier n’est pas touché.'); }
    if ($size - $tail - $tagLen < 256) { mmw_trunc(); }
    return [$tagLen, $tag, $tail];
}
function mmw_v1_field(string $s, int $n): string { $l = mb_convert_encoding(mb_substr($s, 0, $n), 'ISO-8859-1', 'UTF-8'); return str_pad(substr($l, 0, $n), $n, "\0"); }
function mmw_mp3(string $src, string $dst, array $w): void
{
    $in = mmw_open($src); $size = (int) filesize($src);
    [$tagLen, $tag, $tail] = mmw_mp3_layout($in, $size);
    $new = mmw_id3_build($w, $tag !== '' ? mmw_id3_frames($tag) : [], $tagLen, $tag !== '' ? ord($tag[3]) : 3);
    $out = mmw_open($dst, 'wb');
    try {
        mmw_put($out, $new);
        mmw_copy($in, $out, $tagLen, $size - $tail - $tagLen);
        if ($tail) {
            $v1 = mmw_rdx($in, $size - 128, 128);
            $f = static fn(string $k, int $at, int $n) => $w[$k] !== '' ? mmw_v1_field($w[$k], $n) : substr($v1, $at, $n);
            $v1 = 'TAG' . $f('title', 3, 30) . $f('artist', 33, 30) . $f('album', 63, 30) . ($w['year'] > 0 ? sprintf('%04d', $w['year'] % 10000) : substr($v1, 93, 4))
                . ($w['track'] > 0 && $w['track'] < 256 && $v1[125] === "\0" ? substr($v1, 97, 28) . "\0" . chr($w['track']) : substr($v1, 97, 30)) . $v1[127];
            mmw_put($out, $v1);
        }
        if (!fflush($out)) { mmw_fail(); }
    } finally { fclose($out); fclose($in); }
}
/** @param resource $fh : suit les trames MPEG de bout en bout ; la dernière doit tenir dans le fichier (sinon : tronqué) */
function mmw_mp3_walk($fh, int $from, int $end): void
{
    static $BR = [3 => [3 => [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448], 2 => [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384], 1 => [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]],
        2 => [3 => [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256], 2 => [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160], 1 => [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]]];
    static $SR = [3 => [44100, 48000, 32000], 2 => [22050, 24000, 16000], 0 => [11025, 12000, 8000]];
    $p = $from; $buf = ''; $bo = 0; $frames = 0;
    while ($p < $end) { // quelques zéros avant la première trame
        if ($p - $bo + 4 > strlen($buf)) { $bo = $p; $buf = mmw_rd($fh, $p, min(1048576, $end - $p)); if ($buf === '') { mmw_trunc(); } }
        if ($frames === 0 && $buf[$p - $bo] === "\0") { $p++; continue; }
        if ($end - $p < 4) { break; }
        $h = substr($buf, $p - $bo, 4); $b1 = ord($h[1]); $b2 = ord($h[2]);
        $ver = ($b1 >> 3) & 3; $lay = ($b1 >> 1) & 3; $bi = $b2 >> 4; $si = ($b2 >> 2) & 3;
        if (ord($h[0]) !== 0xFF || ($b1 & 0xE0) !== 0xE0 || $ver === 1 || $lay === 0 || $bi === 0 || $bi === 15 || $si === 3) {
            if ($frames > 0 && $end - $p <= 2048) { return; } // un peu de bourre à la fin : toléré
            mmw_no('Le son de ce MP3 n’est pas lisible d’un bout à l’autre (abîmé ?) : le fichier n’est pas touché.');
        }
        $br = $BR[$ver === 3 ? 3 : 2][$lay][$bi] * 1000; $sr = $SR[$ver][$si]; $pad = ($b2 >> 1) & 1;
        $len = $lay === 3 ? (intdiv(12 * $br, $sr) + $pad) * 4 : ($lay === 1 && $ver !== 3 ? intdiv(72 * $br, $sr) + $pad : intdiv(144 * $br, $sr) + $pad);
        if ($len < 4) { mmw_no('Le son de ce MP3 n’est pas lisible d’un bout à l’autre (abîmé ?) : le fichier n’est pas touché.'); }
        if ($p + $len > $end) { mmw_trunc(); }
        $p += $len; $frames++;
    }
    if ($frames === 0) { mmw_trunc(); }
}
function mmw_mp3_sig(string $f): string
{
    $fh = mmw_open($f); $size = (int) filesize($f);
    try { [$tagLen, , $tail] = mmw_mp3_layout($fh, $size); mmw_mp3_walk($fh, $tagLen, $size - $tail); return hash_final(mmw_hash_range($fh, $tagLen, $size - $tail - $tagLen)); } finally { fclose($fh); }
}
function mmw_mp3_read(string $f): array
{
    $fh = mmw_open($f); $size = (int) filesize($f);
    try { [, $tag] = mmw_mp3_layout($fh, $size); return $tag !== '' ? mmw_id3_read($tag) : []; } finally { fclose($fh); }
}

/* ═════════ commentaires Vorbis (FLAC, Ogg) ═════════ */
function mmw_vc_parse(string $d, int $p): array
{
    $need = static function (int $n) use ($d, &$p) { if (strlen($d) < $p + $n) { mmw_trunc(); } };
    $need(4); $vl = unpack('V', substr($d, $p, 4))[1]; $p += 4; $need($vl); $vendor = substr($d, $p, $vl); $p += $vl;
    $need(4); $n = unpack('V', substr($d, $p, 4))[1]; $p += 4;
    if ($n > 100000) { mmw_trunc(); }
    $c = [];
    for ($i = 0; $i < $n; $i++) { $need(4); $l = unpack('V', substr($d, $p, 4))[1]; $p += 4; $need($l); $c[] = substr($d, $p, $l); $p += $l; }
    return [$vendor, $c, $p];
}
function mmw_vc_build(string $vendor, array $c): string
{
    $s = pack('V', strlen($vendor)) . $vendor . pack('V', count($c));
    foreach ($c as $x) { $s .= pack('V', strlen($x)) . $x; }
    return $s;
}
function mmw_vc_key(string $c): string { $p = strpos($c, '='); return $p === false ? '' : strtoupper(substr($c, 0, $p)); }
function mmw_vc_val(string $c): string { $p = strpos($c, '='); return $p === false ? '' : mmw_utf8(substr($c, $p + 1)); }
function mmw_picture(string $data, string $mime): string
{
    $i = @getimagesizefromstring($data);
    return pack('N', 3) . pack('N', strlen($mime)) . $mime . pack('N', 0) . pack('N', $i ? (int) $i[0] : 0) . pack('N', $i ? (int) $i[1] : 0) . pack('N', $i ? 24 : 0) . pack('N', 0) . pack('N', strlen($data)) . $data;
}
/** [type, données] d'un bloc PICTURE (ou null) */
function mmw_picture_parse(string $b): ?array
{
    if (strlen($b) < 32) { return null; }
    $type = unpack('N', substr($b, 0, 4))[1]; $p = 4;
    $ml = unpack('N', substr($b, $p, 4))[1]; $p += 4 + $ml; if ($p + 4 > strlen($b)) { return null; }
    $dl = unpack('N', substr($b, $p, 4))[1]; $p += 4 + $dl + 16; if ($p + 4 > strlen($b)) { return null; }
    $len = unpack('N', substr($b, $p, 4))[1]; $p += 4;
    return $p + $len <= strlen($b) ? [$type, substr($b, $p, $len)] : null;
}
/** les commentaires gardés + les nôtres ; $pic : la pochette va dans METADATA_BLOCK_PICTURE (Ogg) */
function mmw_vc_merge(array $old, array $w, bool $pic): array
{
    $keys = ['title' => ['TITLE'], 'artist' => ['ARTIST'], 'album' => ['ALBUM'], 'albumArtist' => ['ALBUMARTIST', 'ALBUM ARTIST'], 'genre' => ['GENRE'], 'lyrics' => ['LYRICS', 'UNSYNCEDLYRICS']];
    $first = []; foreach ($old as $c) { $k = mmw_vc_key($c); if ($k !== '' && !isset($first[$k])) { $first[$k] = mmw_vc_val($c); } }
    $drop = []; $add = [];
    foreach ($keys as $f => $ks) { if ($w[$f] !== '') { foreach ($ks as $k) { $drop[$k] = true; } $add[] = $ks[0] . '=' . $w[$f]; } }
    if ($w['year'] > 0 && !mmw_same_int($first['DATE'] ?? ($first['YEAR'] ?? ''), $w['year'])) { $drop['DATE'] = $drop['YEAR'] = true; $add[] = 'DATE=' . sprintf('%04d', $w['year']); }
    if ($w['track'] > 0 && !mmw_same_int($first['TRACKNUMBER'] ?? '', $w['track'])) { $drop['TRACKNUMBER'] = true; $add[] = 'TRACKNUMBER=' . $w['track']; }
    if ($w['disc'] > 0 && !mmw_same_int($first['DISCNUMBER'] ?? '', $w['disc'])) { $drop['DISCNUMBER'] = true; $add[] = 'DISCNUMBER=' . $w['disc']; }
    $out = [];
    foreach ($old as $c) {
        $k = mmw_vc_key($c);
        if (isset($drop[$k])) { continue; }
        if ($pic && $w['cover'] !== '' && $k === 'METADATA_BLOCK_PICTURE') { $pp = mmw_picture_parse((string) base64_decode(substr($c, strpos($c, '=') + 1))); if (!$pp || in_array($pp[0], [0, 3], true)) { continue; } }
        $out[] = $c;
    }
    $out = array_merge($out, $add);
    if ($pic && $w['cover'] !== '') { $out[] = 'METADATA_BLOCK_PICTURE=' . base64_encode(mmw_picture($w['cover'], $w['mime'])); }
    return $out;
}
function mmw_vc_read(array $c): array
{
    $g = []; $map = ['TITLE' => 'title', 'ARTIST' => 'artist', 'ALBUM' => 'album', 'ALBUMARTIST' => 'albumArtist', 'ALBUM ARTIST' => 'albumArtist', 'GENRE' => 'genre', 'LYRICS' => 'lyrics', 'UNSYNCEDLYRICS' => 'lyrics'];
    foreach ($c as $x) {
        $k = mmw_vc_key($x); $v = mmw_vc_val($x);
        if (isset($map[$k]) && !isset($g[$map[$k]])) { $g[$map[$k]] = $v; }
        if (($k === 'DATE' || $k === 'YEAR') && !isset($g['year'])) { $g['year'] = mmw_int($v); }
        if ($k === 'TRACKNUMBER' && !isset($g['track'])) { $g['track'] = mmw_int($v); }
        if ($k === 'DISCNUMBER' && !isset($g['disc'])) { $g['disc'] = mmw_int($v); }
        if ($k === 'METADATA_BLOCK_PICTURE' && !isset($g['cover'])) { $pp = mmw_picture_parse((string) base64_decode(substr($x, strpos($x, '=') + 1))); if ($pp && $pp[0] === 3) { $g['cover'] = sha1($pp[1]); } }
    }
    return $g;
}

/* ═════════ FLAC ═════════ */
/** @param resource $fh : [[type, début des données, longueur]…], début des trames */
function mmw_flac_blocks($fh, int $size): array
{
    $m = mmw_rd($fh, 0, 4);
    if (str_starts_with($m, 'ID3')) { mmw_no('Ce FLAC commence par une étiquette ID3 : cas inhabituel, le fichier n’est pas touché.'); }
    if ($m !== 'fLaC') { mmw_no('Ce n’est pas un FLAC lisible : le fichier n’est pas touché.'); }
    $p = 4; $blocks = [];
    do {
        $h = mmw_rdx($fh, $p, 4); $last = (ord($h[0]) & 0x80) !== 0; $type = ord($h[0]) & 0x7f; $len = unpack('N', "\0" . substr($h, 1, 3))[1];
        if ($type === 127) { mmw_no('Ce n’est pas un FLAC lisible : le fichier n’est pas touché.'); }
        if ($p + 4 + $len > $size) { mmw_trunc(); }
        $blocks[] = [$type, $p + 4, $len]; $p += 4 + $len;
        if (count($blocks) > 4096) { mmw_no('Ce n’est pas un FLAC lisible : le fichier n’est pas touché.'); }
    } while (!$last);
    if ($blocks[0][0] !== 0 || $blocks[0][2] !== 34) { mmw_no('Ce n’est pas un FLAC lisible : le fichier n’est pas touché.'); }
    $s = mmw_rd($fh, $p, 2);
    if (strlen($s) < 2 || ord($s[0]) !== 0xFF || (ord($s[1]) & 0xFE) !== 0xF8) { mmw_trunc(); }
    return [$blocks, $p];
}
function mmw_flac(string $src, string $dst, array $w): void
{
    $in = mmw_open($src); $size = (int) filesize($src);
    try {
        [$blocks, $audio] = mmw_flac_blocks($in, $size);
        $vendor = 'LCNDA'; $old = [];
        foreach ($blocks as [$t, $o, $l]) { if ($t === 4) { [$vendor, $old] = mmw_vc_parse(mmw_rdx($in, $o, $l), 0); break; } }
        $core = [];
        foreach ($blocks as [$t, $o, $l]) {
            if ($t === 1 || $t === 4) { continue; }
            if ($t === 6 && $w['cover'] !== '') { $pp = mmw_picture_parse(mmw_rdx($in, $o, $l)); if (!$pp || in_array($pp[0], [0, 3], true)) { continue; } }
            $core[] = [$t, mmw_rdx($in, $o, $l)];
        }
        $core[] = [4, mmw_vc_build($vendor, mmw_vc_merge($old, $w, false))];
        if ($w['cover'] !== '') { $core[] = [6, mmw_picture($w['cover'], $w['mime'])]; }
        foreach ($core as [, $b]) { if (strlen($b) > 0xFFFFFF) { mmw_no('Étiquette trop grande pour ce format.'); } }
        $len = 0; foreach ($core as [, $b]) { $len += 4 + strlen($b); }
        $oldMeta = $audio - 4;
        if ($len !== $oldMeta) { $core[] = [1, str_repeat("\0", ($len + 4 <= $oldMeta) ? $oldMeta - $len - 4 : 8192)]; } // le remplissage d'avant : les trames ne bougent pas
        $out = mmw_open($dst, 'wb');
        try {
            mmw_put($out, 'fLaC');
            foreach ($core as $i => [$t, $b]) { mmw_put($out, chr($t | ($i === count($core) - 1 ? 0x80 : 0)) . substr(pack('N', strlen($b)), 1) . $b); }
            mmw_copy($in, $out, $audio, $size - $audio);
            if (!fflush($out)) { mmw_fail(); }
        } finally { fclose($out); }
    } finally { fclose($in); }
}
function mmw_crc16(string $d): int
{
    static $t = null;
    if ($t === null) { $t = []; for ($i = 0; $i < 256; $i++) { $r = $i << 8; for ($j = 0; $j < 8; $j++) { $r = ($r & 0x8000) ? (($r << 1) ^ 0x8005) & 0xFFFF : ($r << 1) & 0xFFFF; } $t[$i] = $r; } }
    $c = 0; $n = strlen($d);
    for ($i = 0; $i < $n; $i++) { $c = (($c << 8) & 0xFFFF) ^ $t[(($c >> 8) ^ ord($d[$i])) & 0xFF]; }
    return $c;
}
/** @param resource $fh : le fichier finit-il sur la fin d'une trame (CRC-16 de la dernière trame juste) ? sinon : tronqué.
 *  Une ID3v1 (« TAG », 128 octets) collée à la fin par certains logiciels est tolérée : elle est recopiée telle quelle. */
function mmw_flac_end($fh, array $blocks, int $audio, int $size): void
{
    $max = unpack('N', "\0" . mmw_rdx($fh, $blocks[0][1] + 7, 3))[1];
    $ends = [$size]; if ($size - $audio > 128 + 16 && mmw_rd($fh, $size - 128, 3) === 'TAG') { $ends[] = $size - 128; }
    foreach ($ends as $end) {
        $win = min($end - $audio, $max > 0 ? $max + 64 : 262144);
        $tail = mmw_rdx($fh, $end - $win, $win); $want = unpack('n', substr($tail, -2))[1];
        for ($i = strlen($tail) - 6; $i >= 0; $i--) {
            if ($tail[$i] !== "\xFF" || (ord($tail[$i + 1]) & 0xFE) !== 0xF8) { continue; }
            if (mmw_crc16(substr($tail, $i, strlen($tail) - 2 - $i)) === $want) { return; }
        }
    }
    mmw_trunc();
}
function mmw_flac_sig(string $f): string
{
    $fh = mmw_open($f); $size = (int) filesize($f);
    try { [$blocks, $audio] = mmw_flac_blocks($fh, $size); mmw_flac_end($fh, $blocks, $audio, $size); return hash_final(mmw_hash_range($fh, $audio, $size - $audio, hash_init('sha1'))) . ':' . sha1(mmw_rdx($fh, $blocks[0][1], 34)); } finally { fclose($fh); }
}
function mmw_flac_read(string $f): array
{
    $fh = mmw_open($f); $size = (int) filesize($f); $g = [];
    try {
        [$blocks] = mmw_flac_blocks($fh, $size);
        foreach ($blocks as [$t, $o, $l]) {
            if ($t === 4 && !isset($g['_vc'])) { [, $c] = mmw_vc_parse(mmw_rdx($fh, $o, $l), 0); $g = mmw_vc_read($c) + $g; $g['_vc'] = 1; }
            if ($t === 6 && !isset($g['cover'])) { $pp = mmw_picture_parse(mmw_rdx($fh, $o, $l)); if ($pp && $pp[0] === 3) { $g['cover'] = sha1($pp[1]); } }
        }
    } finally { fclose($fh); }
    return $g;
}

/* ═════════ Ogg (Vorbis, Opus) ═════════ */
function mmw_ogg_crc(string $d): int
{
    static $t = null;
    if ($t === null) { $t = []; for ($i = 0; $i < 256; $i++) { $r = $i << 24; for ($j = 0; $j < 8; $j++) { $r = ($r & 0x80000000) ? ((($r << 1) ^ 0x04C11DB7) & 0xFFFFFFFF) : (($r << 1) & 0xFFFFFFFF); } $t[$i] = $r; } }
    $c = 0; $n = strlen($d);
    for ($i = 0; $i < $n; $i++) { $c = (($c << 8) & 0xFFFFFFFF) ^ $t[(($c >> 24) ^ ord($d[$i])) & 0xFF]; }
    return $c;
}
/** @param resource $fh : une page vérifiée (CRC), ou null à la fin */
function mmw_ogg_page($fh, int $off, int $size): ?array
{
    if ($off >= $size) { return null; }
    $h = mmw_rd($fh, $off, 27);
    if (strlen($h) < 27) { mmw_trunc(); }
    if (!str_starts_with($h, 'OggS') || $h[4] !== "\0") { mmw_no('Fichier Ogg abîmé (page illisible) : il n’est pas touché.'); }
    $n = ord($h[26]); $seg = $n ? mmw_rdx($fh, $off + 27, $n) : '';
    $bl = 0; for ($i = 0; $i < $n; $i++) { $bl += ord($seg[$i]); }
    $body = mmw_rdx($fh, $off + 27 + $n, $bl);
    if (mmw_ogg_crc(substr($h, 0, 22) . "\0\0\0\0" . substr($h, 26) . $seg . $body) !== unpack('V', substr($h, 22, 4))[1]) { mmw_no('Fichier Ogg abîmé (somme de contrôle fausse) : il n’est pas touché.'); }
    return ['flags' => ord($h[5]), 'gran' => substr($h, 6, 8), 'serial' => unpack('V', substr($h, 14, 4))[1], 'seq' => unpack('V', substr($h, 18, 4))[1], 'seg' => $seg, 'body' => $body, 'len' => 27 + $n + $bl, 'raw0' => $h];
}
/** @param resource $fh : les en-têtes (Vorbis : 3 paquets ; Opus : 2), qui doivent finir avec une page */
function mmw_ogg_headers($fh, int $size): array
{
    $off = 0; $packets = []; $cur = ''; $need = 0; $serial = null; $pages = 0; $first = '';
    while (true) {
        $p = mmw_ogg_page($fh, $off, $size); if (!$p) { mmw_trunc(); }
        if ($serial === null) { if (!($p['flags'] & 2)) { mmw_no('Fichier Ogg inhabituel : il n’est pas touché.'); } $serial = $p['serial']; }
        elseif ($p['serial'] !== $serial || ($p['flags'] & 2)) { mmw_no('Ogg à plusieurs flux ou enchaîné : cas inhabituel, le fichier n’est pas touché.'); }
        $q = 0;
        for ($i = 0; $i < strlen($p['seg']); $i++) { $lv = ord($p['seg'][$i]); $cur .= substr($p['body'], $q, $lv); $q += $lv; if ($lv < 255) { $packets[] = $cur; $cur = ''; } }
        if ($pages === 0) {
            $first = $p['raw0'] . $p['seg'] . $p['body'];
            if (count($packets) !== 1 || $cur !== '') { mmw_no('Fichier Ogg inhabituel : il n’est pas touché.'); }
            if (str_starts_with($packets[0], "\x01vorbis")) { $need = 3; }
            elseif (str_starts_with($packets[0], 'OpusHead')) { $need = 2; }
            else { mmw_no('Ce flux Ogg n’est ni Vorbis ni Opus : le fichier n’est pas touché.'); }
        }
        $pages++; $off += $p['len'];
        if (count($packets) >= $need) { if (count($packets) > $need || $cur !== '') { mmw_no('Fichier Ogg inhabituel : il n’est pas touché.'); } break; }
        if ($pages > 2000) { mmw_no('Fichier Ogg inhabituel : il n’est pas touché.'); }
    }
    $codec = $need === 3 ? 'vorbis' : 'opus';
    $pre = $codec === 'vorbis' ? "\x03vorbis" : 'OpusTags';
    if (!str_starts_with($packets[1], $pre)) { mmw_no('Fichier Ogg inhabituel : il n’est pas touché.'); }
    return ['codec' => $codec, 'packets' => $packets, 'pages' => $pages, 'end' => $off, 'serial' => $serial, 'first' => $first];
}
/** des paquets en pages (granule 0 si un paquet y finit, -1 sinon) */
function mmw_ogg_pack(array $packets, int $serial, int $seq): array
{
    $segs = [];
    foreach ($packets as $i => $pk) { $l = strlen($pk); $o = 0; while ($l >= 255) { $segs[] = [$i, $o, 255]; $o += 255; $l -= 255; } $segs[] = [$i, $o, $l]; }
    $pages = [];
    foreach (array_chunk($segs, 255) as $grp) {
        $lac = ''; $body = ''; $ends = false;
        foreach ($grp as [$i, $o, $l]) { $lac .= chr($l); $body .= substr($packets[$i], $o, $l); if ($l < 255) { $ends = true; } }
        $cont = $grp[0][1] > 0 ? 1 : 0;
        $page = 'OggS' . "\0" . chr($cont) . ($ends ? str_repeat("\0", 8) : str_repeat("\xFF", 8)) . pack('V', $serial) . pack('V', $seq++) . "\0\0\0\0" . chr(count($grp)) . $lac . $body;
        $pages[] = substr($page, 0, 22) . pack('V', mmw_ogg_crc($page)) . substr($page, 26);
    }
    return $pages;
}
function mmw_ogg(string $src, string $dst, array $w): void
{
    $in = mmw_open($src); $size = (int) filesize($src);
    try {
        $H = mmw_ogg_headers($in, $size);
        $pre = $H['codec'] === 'vorbis' ? "\x03vorbis" : 'OpusTags';
        [$vendor, $old, $end] = mmw_vc_parse($H['packets'][1], strlen($pre));
        $rest = substr($H['packets'][1], $end); // Vorbis : le bit de fin ; Opus : des données gardées telles quelles
        if ($H['codec'] === 'vorbis' && $rest === '') { $rest = "\x01"; }
        $comment = $pre . mmw_vc_build($vendor, mmw_vc_merge($old, $w, true)) . $rest;
        $hp = mmw_ogg_pack($H['codec'] === 'vorbis' ? [$comment, $H['packets'][2]] : [$comment], $H['serial'], 1);
        $delta = 1 + count($hp) - $H['pages'];
        $out = mmw_open($dst, 'wb');
        try {
            mmw_put($out, $H['first']);
            foreach ($hp as $pg) { mmw_put($out, $pg); }
            $off = $H['end'];
            while ($p = mmw_ogg_page($in, $off, $size)) {
                if ($p['serial'] !== $H['serial'] || ($p['flags'] & 2)) { mmw_no('Ogg à plusieurs flux ou enchaîné : cas inhabituel, le fichier n’est pas touché.'); }
                $seq = $p['seq'] + $delta; if ($seq < 0 || $seq > 0xFFFFFFFF) { mmw_no('Fichier Ogg inhabituel : il n’est pas touché.'); }
                $page = substr($p['raw0'], 0, 18) . pack('V', $seq) . "\0\0\0\0" . chr(strlen($p['seg'])) . $p['seg'] . $p['body'];
                mmw_put($out, substr($page, 0, 22) . pack('V', mmw_ogg_crc($page)) . substr($page, 26));
                $off += $p['len'];
            }
            if (!fflush($out)) { mmw_fail(); }
        } finally { fclose($out); }
    } finally { fclose($in); }
}
/** l'empreinte du son : chaque page de son (granule, drapeaux, découpage, contenu), sans son numéro ni son CRC */
function mmw_ogg_sig(string $f): string
{
    $fh = mmw_open($f); $size = (int) filesize($f);
    try {
        $H = mmw_ogg_headers($fh, $size); $h = hash_init('sha1');
        hash_update($h, $H['packets'][0] . ($H['codec'] === 'vorbis' ? $H['packets'][2] : ''));
        $off = $H['end']; $n = 0; $last = 0;
        while ($p = mmw_ogg_page($fh, $off, $size)) {
            if ($p['serial'] !== $H['serial'] || ($p['flags'] & 2)) { mmw_no('Ogg à plusieurs flux ou enchaîné : cas inhabituel, le fichier n’est pas touché.'); }
            hash_update($h, $p['gran'] . chr($p['flags']) . chr(strlen($p['seg'])) . $p['seg'] . $p['body']); $off += $p['len']; $n++; $last = $p['flags'];
        }
        if ($n === 0 || !($last & 4)) { mmw_trunc(); } // la dernière page porte « fin du flux »
        return hash_final($h);
    } finally { fclose($fh); }
}
function mmw_ogg_read(string $f): array
{
    $fh = mmw_open($f); $size = (int) filesize($f);
    try { $H = mmw_ogg_headers($fh, $size); [, $c] = mmw_vc_parse($H['packets'][1], $H['codec'] === 'vorbis' ? 7 : 8); return mmw_vc_read($c); } finally { fclose($fh); }
}

/* ═════════ M4A ═════════ */
function mmw_box(string $t, string $p): string { return pack('N', 8 + strlen($p)) . $t . $p; }
/** les boîtes d'un morceau de mémoire : [[type, début, taille, en-tête]] */
function mmw_mp4_kids(string $b, int $s, int $e): array
{
    $out = [];
    while ($s < $e) {
        if ($e - $s < 8) { mmw_trunc(); }
        $sz = unpack('N', substr($b, $s, 4))[1]; $ty = substr($b, $s + 4, 4); $hd = 8;
        if ($sz === 1) { if ($e - $s < 16) { mmw_trunc(); } $sz = unpack('J', substr($b, $s + 8, 8))[1]; $hd = 16; }
        elseif ($sz === 0) { $sz = $e - $s; }
        if ($sz < $hd || $s + $sz > $e) { mmw_trunc(); }
        $out[] = [$ty, $s, $sz, $hd]; $s += $sz;
    }
    return $out;
}
function mmw_mp4_find(string $b, array $kids, string $t): ?array { foreach ($kids as $k) { if ($k[0] === $t) { return $k; } } return null; }
/** @param resource $fh : les boîtes du fichier (lues par leurs en-têtes) */
function mmw_mp4_top($fh, int $size): array
{
    $out = []; $p = 0;
    while ($p < $size) {
        $h = mmw_rd($fh, $p, 16); if (strlen($h) < 8) { mmw_trunc(); }
        $sz = unpack('N', substr($h, 0, 4))[1]; $ty = substr($h, 4, 4); $hd = 8;
        if ($sz === 1) { if (strlen($h) < 16) { mmw_trunc(); } $sz = unpack('J', substr($h, 8, 8))[1]; $hd = 16; }
        elseif ($sz === 0) { $sz = $size - $p; }
        if ($sz < $hd || $p + $sz > $size) { mmw_trunc(); }
        $out[] = [$ty, $p, $sz, $hd]; $p += $sz;
        if (count($out) > 10000) { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
    }
    return $out;
}
/** les tables stco/co64 de moov : [[type, début de la boîte dans moov, taille]] ; refuse DRM et MP4 fragmenté */
function mmw_mp4_tables(string $moov): array
{
    $kids = mmw_mp4_kids($moov, 8, strlen($moov));
    if (mmw_mp4_find($moov, $kids, 'mvex')) { mmw_no('MP4 fragmenté : cas inhabituel, le fichier n’est pas touché.'); }
    $tabs = []; $tracks = 0;
    foreach ($kids as [$t, $o, $s, $h]) {
        if ($t !== 'trak') { continue; }
        $tracks++;
        $mdia = mmw_mp4_find($moov, mmw_mp4_kids($moov, $o + $h, $o + $s), 'mdia'); if (!$mdia) { continue; }
        $minf = mmw_mp4_find($moov, mmw_mp4_kids($moov, $mdia[1] + $mdia[3], $mdia[1] + $mdia[2]), 'minf'); if (!$minf) { continue; }
        $stbl = mmw_mp4_find($moov, mmw_mp4_kids($moov, $minf[1] + $minf[3], $minf[1] + $minf[2]), 'stbl'); if (!$stbl) { continue; }
        foreach (mmw_mp4_kids($moov, $stbl[1] + $stbl[3], $stbl[1] + $stbl[2]) as [$t2, $o2, $s2, $h2]) {
            if ($t2 === 'stsd') {
                $sd = substr($moov, $o2, $s2);
                foreach (mmw_mp4_kids($sd, 16, strlen($sd)) as [$e]) { if (in_array($e, ['enca', 'encv', 'drms', 'drmi', 'encs', 'enct'], true)) { mmw_no('Fichier protégé (DRM) : il n’est pas touché.'); } }
                if (str_contains($sd, 'sinf') || str_contains($sd, 'schm')) { mmw_no('Fichier protégé (DRM) : il n’est pas touché.'); }
            }
            if ($t2 === 'stco' || $t2 === 'co64') {
                if ($h2 !== 8 || $s2 < 16) { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
                $n = unpack('N', substr($moov, $o2 + 12, 4))[1];
                if (16 + $n * ($t2 === 'stco' ? 4 : 8) > $s2) { mmw_trunc(); }
                $tabs[] = [$t2, $o2, $s2];
            }
        }
    }
    if (!$tracks || !$tabs) { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
    return $tabs;
}
function mmw_mp4_offsets(string $moov, array $tabs): array
{
    $all = [];
    foreach ($tabs as [$t, $o]) {
        $n = unpack('N', substr($moov, $o + 12, 4))[1];
        for ($i = 0; $i < $n; $i++) { $all[] = $t === 'stco' ? unpack('N', substr($moov, $o + 16 + 4 * $i, 4))[1] : unpack('J', substr($moov, $o + 16 + 8 * $i, 8))[1]; }
    }
    return $all;
}
/** un enfant remplacé (ou ajouté) : la boîte refaite, taille comprise */
function mmw_mp4_set(string $box, int $skip, string $type, string $child): string
{
    $hd = 8 + $skip; $kids = mmw_mp4_kids($box, $hd, strlen($box)); $body = ''; $done = false;
    foreach ($kids as [$t, $o, $s]) { if ($t === $type && !$done) { $body .= $child; $done = true; } else { $body .= substr($box, $o, $s); } }
    if (!$done) { $body .= $child; }
    return pack('N', $hd + strlen($body)) . substr($box, 4, 4) . substr($box, 8, $skip) . $body;
}
function mmw_ilst_item(string $t, int $type, string $v): string { return mmw_box($t, mmw_box('data', pack('N', $type) . "\0\0\0\0" . $v)); }
function mmw_ilst_value(string $item): array // [type, valeur] de la 1re « data »
{
    foreach (mmw_mp4_kids($item, 8, strlen($item)) as [$t, $o, $s]) { if ($t === 'data' && $s >= 16) { return [unpack('N', substr($item, $o + 8, 4))[1] & 0xFFFFFF, substr($item, $o + 16, $s - 16)]; } }
    return [-1, ''];
}
function mmw_ilst_build(string $old, array $w): string
{
    $map = ['title' => "\xA9nam", 'artist' => "\xA9ART", 'album' => "\xA9alb", 'albumArtist' => 'aART', 'genre' => "\xA9gen", 'lyrics' => "\xA9lyr"];
    $items = $old !== '' ? mmw_mp4_kids($old, 8, strlen($old)) : [];
    $oldv = []; foreach ($items as [$t, $o, $s]) { if (!isset($oldv[$t])) { $oldv[$t] = substr($old, $o, $s); } }
    $drop = []; $add = '';
    foreach ($map as $k => $t) { if ($w[$k] !== '') { $drop[$t] = true; if ($k === 'genre') { $drop['gnre'] = true; } $add .= mmw_ilst_item($t, 1, $w[$k]); } }
    if ($w['year'] > 0 && !mmw_same_int(isset($oldv["\xA9day"]) ? mmw_ilst_value($oldv["\xA9day"])[1] : '', $w['year'])) { $drop["\xA9day"] = true; $add .= mmw_ilst_item("\xA9day", 1, sprintf('%04d', $w['year'])); }
    foreach (['track' => 'trkn', 'disc' => 'disk'] as $k => $t) {
        if ($w[$k] <= 0) { continue; }
        $ov = isset($oldv[$t]) ? mmw_ilst_value($oldv[$t])[1] : '';
        $cur = strlen($ov) >= 4 ? unpack('n', substr($ov, 2, 2))[1] : 0; $tot = strlen($ov) >= 6 ? unpack('n', substr($ov, 4, 2))[1] : 0;
        if ($cur === $w[$k]) { continue; }
        $drop[$t] = true; $add .= mmw_ilst_item($t, 0, "\0\0" . pack('n', min(65535, $w[$k])) . pack('n', $tot) . ($t === 'trkn' ? "\0\0" : ''));
    }
    if ($w['cover'] !== '' && in_array($w['mime'], ['image/jpeg', 'image/png'], true)) { $drop['covr'] = true; $add .= mmw_ilst_item('covr', $w['mime'] === 'image/png' ? 14 : 13, $w['cover']); }
    $body = '';
    foreach ($items as [$t, $o, $s]) { if (!isset($drop[$t])) { $body .= substr($old, $o, $s); } }
    return mmw_box('ilst', $body . $add);
}
/** le nouveau moov (et sa variation de taille) */
function mmw_mp4_moov(string $moov, array $w): string
{
    $kids = mmw_mp4_kids($moov, 8, strlen($moov));
    $udta = mmw_mp4_find($moov, $kids, 'udta');
    $ud = $udta ? substr($moov, $udta[1], $udta[2]) : mmw_box('udta', '');
    if ($udta && $udta[3] !== 8) { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
    $um = mmw_mp4_find($ud, mmw_mp4_kids($ud, 8, strlen($ud)), 'meta');
    $hdlr = mmw_box('hdlr', "\0\0\0\0" . "\0\0\0\0" . 'mdir' . 'appl' . "\0\0\0\0\0\0\0\0" . "\0");
    if ($um) {
        if ($um[3] !== 8) { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
        $meta = substr($ud, $um[1], $um[2]);
        if (substr($meta, 16, 4) === 'hdlr') { $skip = 4; } elseif (substr($meta, 12, 4) === 'hdlr') { $skip = 0; } else { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
        $mk = mmw_mp4_kids($meta, 8 + $skip, strlen($meta));
        $h = mmw_mp4_find($meta, $mk, 'hdlr');
        if (!$h || substr($meta, $h[1] + 16, 4) !== 'mdir') { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
        $il = mmw_mp4_find($meta, $mk, 'ilst');
        if ($il && $il[3] !== 8) { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
        $meta = mmw_mp4_set($meta, $skip, 'ilst', mmw_ilst_build($il ? substr($meta, $il[1], $il[2]) : '', $w));
    } else {
        $meta = pack('N', 12) . 'meta' . "\0\0\0\0";
        $meta = mmw_mp4_set(mmw_mp4_set($meta, 4, 'hdlr', $hdlr), 4, 'ilst', mmw_ilst_build('', $w));
    }
    $ud = mmw_mp4_set($ud, 0, 'meta', $meta);
    return mmw_mp4_set($moov, 0, 'udta', $ud);
}
/** @param resource $fh : [boîtes, moov, ses tables] */
function mmw_mp4_open($fh, int $size): array
{
    $top = mmw_mp4_top($fh, $size); $moov = null; $mdat = 0;
    foreach ($top as $b) {
        if (in_array($b[0], ['moof', 'mfra', 'sidx', 'styp'], true)) { mmw_no('MP4 fragmenté : cas inhabituel, le fichier n’est pas touché.'); }
        if ($b[0] === 'moov') { if ($moov) { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); } $moov = $b; }
        if ($b[0] === 'mdat') { $mdat++; }
    }
    if (!$moov || !$mdat || ($top[0][0] ?? '') !== 'ftyp') { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
    if ($moov[2] > MMW_MAX_MOOV || $moov[3] !== 8) { mmw_no('Fichier M4A inhabituel : il n’est pas touché.'); }
    $m = mmw_rdx($fh, $moov[1], $moov[2]);
    return [$top, $moov, $m, mmw_mp4_tables($m)];
}
function mmw_m4a(string $src, string $dst, array $w): void
{
    $in = mmw_open($src); $size = (int) filesize($src);
    try {
        [$top, $mv, $moov, $tabs] = mmw_mp4_open($in, $size);
        $mEnd = $mv[1] + $mv[2];
        $after = false; foreach ($top as $b) { if ($b[0] === 'mdat' && $b[1] >= $mEnd) { $after = true; } }
        $newLen = strlen(mmw_mp4_moov($moov, $w)); $delta = $newLen - $mv[2];
        $next = null; foreach ($top as $i => $b) { if ($b[1] === $mEnd) { $next = $b; } }
        $useFree = $after && $delta !== 0 && $next && in_array($next[0], ['free', 'skip'], true) && $next[3] === 8 && $next[2] - $delta >= 8;
        if ($after && $delta !== 0 && !$useFree) {
            foreach ($tabs as [$t, $o]) { // les morceaux de son sont décalés : stco/co64 aussi
                $n = unpack('N', substr($moov, $o + 12, 4))[1]; $wd = $t === 'stco' ? 4 : 8;
                for ($i = 0; $i < $n; $i++) {
                    $at = $o + 16 + $wd * $i;
                    $v = $t === 'stco' ? unpack('N', substr($moov, $at, 4))[1] : unpack('J', substr($moov, $at, 8))[1];
                    if ($v < $mEnd) { continue; }
                    $v += $delta; if ($t === 'stco' && $v > 0xFFFFFFFF) { mmw_no('Fichier M4A trop grand pour être modifié sans risque : il n’est pas touché.'); }
                    $moov = substr_replace($moov, $t === 'stco' ? pack('N', $v) : pack('J', $v), $at, $wd);
                }
            }
        }
        $nm = mmw_mp4_moov($moov, $w);
        $out = mmw_open($dst, 'wb');
        try {
            mmw_copy($in, $out, 0, $mv[1]);
            mmw_put($out, $nm);
            $from = $mEnd;
            if ($useFree) { mmw_put($out, pack('N', $next[2] - $delta) . $next[0] . str_repeat("\0", $next[2] - $delta - 8)); $from = $next[1] + $next[2]; }
            mmw_copy($in, $out, $from, $size - $from);
            if (!fflush($out)) { mmw_fail(); }
        } finally { fclose($out); }
    } finally { fclose($in); }
}
/** l'empreinte : contenu de chaque mdat + 64 octets à chaque morceau pointé par stco/co64 (ils doivent suivre le déplacement) */
function mmw_m4a_sig(string $f): string
{
    $fh = mmw_open($f); $size = (int) filesize($f);
    try {
        [$top, , $moov, $tabs] = mmw_mp4_open($fh, $size);
        $h = hash_init('sha1');
        foreach ($top as [$t, $o, $s, $hd]) { if ($t === 'mdat') { mmw_hash_range($fh, $o + $hd, $s - $hd, $h); } }
        $offs = mmw_mp4_offsets($moov, $tabs); $n = count($offs); $step = max(1, intdiv($n, 4000));
        hash_update($h, (string) $n);
        for ($i = 0; $i < $n; $i += $step) { hash_update($h, mmw_rd($fh, $offs[$i], 64)); }
        if ($n) { hash_update($h, mmw_rd($fh, $offs[$n - 1], 64)); }
        return hash_final($h);
    } finally { fclose($fh); }
}
function mmw_m4a_read(string $f): array
{
    $fh = mmw_open($f); $size = (int) filesize($f); $g = [];
    try {
        [, , $moov] = mmw_mp4_open($fh, $size);
        $u = mmw_mp4_find($moov, mmw_mp4_kids($moov, 8, strlen($moov)), 'udta'); if (!$u) { return []; }
        $ud = substr($moov, $u[1], $u[2]); $m = mmw_mp4_find($ud, mmw_mp4_kids($ud, 8, strlen($ud)), 'meta'); if (!$m) { return []; }
        $meta = substr($ud, $m[1], $m[2]); $skip = substr($meta, 16, 4) === 'hdlr' ? 4 : 0;
        $il = mmw_mp4_find($meta, mmw_mp4_kids($meta, 8 + $skip, strlen($meta)), 'ilst'); if (!$il) { return []; }
        $ilst = substr($meta, $il[1], $il[2]);
        $map = ["\xA9nam" => 'title', "\xA9ART" => 'artist', "\xA9alb" => 'album', 'aART' => 'albumArtist', "\xA9gen" => 'genre', "\xA9lyr" => 'lyrics'];
        foreach (mmw_mp4_kids($ilst, 8, strlen($ilst)) as [$t, $o, $s]) {
            [$ty, $v] = mmw_ilst_value(substr($ilst, $o, $s));
            if (isset($map[$t]) && !isset($g[$map[$t]])) { $g[$map[$t]] = mmw_utf8($v); }
            if ($t === "\xA9day" && !isset($g['year'])) { $g['year'] = mmw_int($v); }
            if (($t === 'trkn' || $t === 'disk') && strlen($v) >= 4) { $g[$t === 'trkn' ? 'track' : 'disc'] ??= unpack('n', substr($v, 2, 2))[1]; }
            if ($t === 'covr' && !isset($g['cover'])) { $g['cover'] = sha1($v); }
        }
    } finally { fclose($fh); }
    return $g;
}

/* ═════════ WAV ═════════ */
/** @param resource $fh : [[id, début des données, taille]] */
function mmw_wav_chunks($fh, int $size): array
{
    $h = mmw_rd($fh, 0, 12);
    if (str_starts_with($h, 'RF64') || str_starts_with($h, 'BW64')) { mmw_no('WAV de plus de 4 Go (RF64) : cas inhabituel, le fichier n’est pas touché.'); }
    if (strlen($h) < 12 || !str_starts_with($h, 'RIFF') || substr($h, 8, 4) !== 'WAVE') { mmw_no('Ce n’est pas un WAV lisible : le fichier n’est pas touché.'); }
    $end = 8 + unpack('V', substr($h, 4, 4))[1];
    if ($end > $size) { mmw_trunc(); }
    if ($size > $end + 1) { mmw_no('Données inattendues après la fin du WAV : cas inhabituel, le fichier n’est pas touché.'); }
    $p = 12; $out = []; $fmt = $data = false;
    while ($p + 8 <= $end) {
        $c = mmw_rdx($fh, $p, 8); $id = substr($c, 0, 4); $len = unpack('V', substr($c, 4, 4))[1];
        if ($p + 8 + $len > $end) { mmw_trunc(); }
        $out[] = [$id, $p + 8, $len]; if ($id === 'fmt ') { $fmt = true; } if ($id === 'data') { $data = true; }
        $p += 8 + $len + ($len & 1);
        if (count($out) > 10000) { mmw_no('Ce n’est pas un WAV lisible : le fichier n’est pas touché.'); }
    }
    if (!$fmt || !$data) { mmw_trunc(); }
    return $out;
}
function mmw_wav_is_info($fh, array $c): bool { return $c[0] === 'LIST' && $c[2] >= 4 && mmw_rd($fh, $c[1], 4) === 'INFO'; }
function mmw_wav(string $src, string $dst, array $w): void
{
    $in = mmw_open($src); $size = (int) filesize($src);
    try {
        $chunks = mmw_wav_chunks($in, $size);
        $info = []; $id3 = '';
        foreach ($chunks as $c) {
            if (mmw_wav_is_info($in, $c)) { $b = mmw_rdx($in, $c[1], $c[2]); $p = 4; while ($p + 8 <= strlen($b)) { $k = substr($b, $p, 4); $l = unpack('V', substr($b, $p + 4, 4))[1]; $info[] = [$k, substr($b, $p + 8, $l)]; $p += 8 + $l + ($l & 1); } }
            if (($c[0] === 'id3 ' || $c[0] === 'ID3 ') && $id3 === '') { $id3 = mmw_rdx($in, $c[1], $c[2]); }
        }
        $managed = ['INAM' => 'title', 'IART' => 'artist', 'IPRD' => 'album', 'IGNR' => 'genre'];
        $ni = [];
        foreach ($info as [$k, $v]) {
            if (isset($managed[$k]) && $w[$managed[$k]] !== '') { continue; }
            if ($k === 'ICRD' && $w['year'] > 0 && !mmw_same_int(rtrim($v, "\0"), $w['year'])) { continue; }
            if (($k === 'ITRK' || $k === 'IPRT') && $w['track'] > 0 && !mmw_same_int(rtrim($v, "\0"), $w['track'])) { continue; }
            $ni[] = [$k, $v];
        }
        $have = array_column($ni, 0);
        foreach ($managed as $k => $f) { if ($w[$f] !== '') { $ni[] = [$k, $w[$f] . "\0"]; } }
        if ($w['year'] > 0 && !in_array('ICRD', $have, true)) { $ni[] = ['ICRD', sprintf('%04d', $w['year']) . "\0"]; }
        if ($w['track'] > 0 && !in_array('ITRK', $have, true)) { $ni[] = ['ITRK', $w['track'] . "\0"]; }
        $lb = 'INFO'; foreach ($ni as [$k, $v]) { $lb .= $k . pack('V', strlen($v)) . $v . (strlen($v) & 1 ? "\0" : ''); }
        $has3 = strlen($id3) >= 10 && str_starts_with($id3, 'ID3');
        $tag = mmw_id3_build($w, $has3 ? mmw_id3_frames($id3) : [], 0, $has3 ? ord($id3[3]) : 3);
        $total = 4; foreach ($chunks as $c) { if (mmw_wav_is_info($in, $c) || $c[0] === 'id3 ' || $c[0] === 'ID3 ') { continue; } $total += 8 + $c[2] + ($c[2] & 1); }
        $total += 8 + strlen($lb) + 8 + strlen($tag) + (strlen($tag) & 1);
        if ($total + 8 > 0xFFFFFFFF) { mmw_no('WAV de plus de 4 Go (RF64) : cas inhabituel, le fichier n’est pas touché.'); }
        $out = mmw_open($dst, 'wb');
        try {
            mmw_put($out, 'RIFF' . pack('V', $total) . 'WAVE');
            foreach ($chunks as $c) {
                if (mmw_wav_is_info($in, $c) || $c[0] === 'id3 ' || $c[0] === 'ID3 ') { continue; }
                mmw_put($out, $c[0] . pack('V', $c[2]));
                mmw_copy($in, $out, $c[1], $c[2]);
                if ($c[2] & 1) { mmw_put($out, "\0"); }
            }
            mmw_put($out, 'LIST' . pack('V', strlen($lb)) . $lb);
            mmw_put($out, 'id3 ' . pack('V', strlen($tag)) . $tag . (strlen($tag) & 1 ? "\0" : ''));
            if (!fflush($out)) { mmw_fail(); }
        } finally { fclose($out); }
    } finally { fclose($in); }
}
function mmw_wav_sig(string $f): string
{
    $fh = mmw_open($f); $size = (int) filesize($f);
    try {
        $h = hash_init('sha1');
        foreach (mmw_wav_chunks($fh, $size) as [$id, $o, $l]) { if ($id === 'fmt ' || $id === 'data') { hash_update($h, $id . $l); mmw_hash_range($fh, $o, $l, $h); } }
        return hash_final($h);
    } finally { fclose($fh); }
}
function mmw_wav_read(string $f): array
{
    $fh = mmw_open($f); $size = (int) filesize($f); $g = []; $info = [];
    try {
        foreach (mmw_wav_chunks($fh, $size) as $c) {
            if (($c[0] === 'id3 ' || $c[0] === 'ID3 ') && !$g) { $t = mmw_rdx($fh, $c[1], $c[2]); if (str_starts_with($t, 'ID3')) { $g = mmw_id3_read($t); } }
            if (mmw_wav_is_info($fh, $c)) { $b = mmw_rdx($fh, $c[1], $c[2]); $p = 4; while ($p + 8 <= strlen($b)) { $k = substr($b, $p, 4); $l = unpack('V', substr($b, $p + 4, 4))[1]; $info[$k] ??= mmw_utf8(rtrim(substr($b, $p + 8, $l), "\0")); $p += 8 + $l + ($l & 1); } }
        }
    } finally { fclose($fh); }
    // le titre de LIST/INFO doit dire la même chose que l'ID3
    if (isset($info['INAM'], $g['title']) && $info['INAM'] !== $g['title']) { $g['title'] = ''; }
    return $g + array_filter(['title' => $info['INAM'] ?? '', 'artist' => $info['IART'] ?? '', 'album' => $info['IPRD'] ?? '', 'genre' => $info['IGNR'] ?? '', 'year' => mmw_int($info['ICRD'] ?? ''), 'track' => mmw_int($info['ITRK'] ?? '')]);
}

/* ═════════ un format, ses trois gestes ═════════ */
function mmw_format(string $file): string
{
    $fh = mmw_open($file); $h = (string) fread($fh, 4096); fclose($fh);
    $f = mmw_sniff($h);
    return $f === 'opus' ? 'ogg' : $f;
}
function mmw_sniff(string $h): string
{
    if (str_starts_with($h, 'ID3')) { $sz = mmw_unsyncsafe(substr($h . "\0\0\0\0\0\0\0\0\0\0", 6, 4)); return substr($h, $sz + 10, 4) === 'fLaC' ? 'flac' : 'mp3'; }
    if (str_starts_with($h, 'fLaC')) { return 'flac'; }
    if (str_starts_with($h, 'OggS')) { return 'ogg'; }
    if (substr($h, 4, 4) === 'ftyp') { return 'm4a'; }
    if ((str_starts_with($h, 'RIFF') && substr($h, 8, 4) === 'WAVE') || str_starts_with($h, 'RF64')) { return 'wav'; }
    if (strlen($h) > 1 && ord($h[0]) === 0xFF && (ord($h[1]) & 0xE0) === 0xE0) { return (ord($h[1]) & 0x06) === 0 ? 'aac' : 'mp3'; }
    return '';
}
function mmw_write_file(string $fmt, string $src, string $dst, array $w): void
{
    match ($fmt) { 'mp3' => mmw_mp3($src, $dst, $w), 'flac' => mmw_flac($src, $dst, $w), 'ogg' => mmw_ogg($src, $dst, $w), 'm4a' => mmw_m4a($src, $dst, $w), 'wav' => mmw_wav($src, $dst, $w), default => mmw_no('Ce format ne peut pas recevoir d’étiquettes : la correction reste dans l’app.') };
}
function mmw_sig(string $fmt, string $f): string
{
    return match ($fmt) { 'mp3' => mmw_mp3_sig($f), 'flac' => mmw_flac_sig($f), 'ogg' => mmw_ogg_sig($f), 'm4a' => mmw_m4a_sig($f), 'wav' => mmw_wav_sig($f), default => '' };
}
function mmw_read_tags(string $fmt, string $f): array
{
    return match ($fmt) { 'mp3' => mmw_mp3_read($f), 'flac' => mmw_flac_read($f), 'ogg' => mmw_ogg_read($f), 'm4a' => mmw_m4a_read($f), 'wav' => mmw_wav_read($f), default => [] };
}
/** ce qui reste à écrire : sans les champs que le fichier dit déjà (l'app n'en lit que la première valeur ; les suivantes seraient perdues) */
function mmw_todo(string $fmt, string $file, array $w): array
{
    $cur = mmw_read_tags($fmt, $file); $flat = static fn(string $s): string => trim((string) preg_replace('/\r\n?/', "\n", $s));
    foreach (MMW_FIELDS as $k) { if ($w[$k] !== '' && $flat((string) ($cur[$k] ?? '')) === $flat($w[$k])) { $w[$k] = ''; } }
    foreach (['year', 'track', 'disc'] as $k) { if ($w[$k] > 0 && (int) ($cur[$k] ?? 0) === $w[$k]) { $w[$k] = 0; } }
    if ($w['cover'] !== '' && ($cur['cover'] ?? '') === sha1($w['cover'])) { $w['cover'] = ''; $w['mime'] = ''; }
    return $w;
}
/** sur le disque pour de bon : une coupure de courant juste après le remplacement ne laisse pas un fichier vide */
function mmw_sync(string $f): void { $fh = @fopen($f, 'r+b'); $ok = $fh && @fsync($fh); if ($fh) { fclose($fh); } if (!$ok) { mmw_fail(); } }
/** le fichier temporaire à côté (nom court : un titre très long ne doit pas dépasser ce que le disque accepte) ; ceux qu'une coupure a laissés sont enlevés après une heure */
function mmw_tmp(string $file): string
{
    $dir = dirname($file);
    foreach (@scandir($dir) ?: [] as $n) { if (preg_match('/^\..*\.lcnda-[0-9a-f]{8}\.tmp$/', $n) && time() - (int) @filemtime($dir . '/' . $n) > 3600) { @unlink($dir . '/' . $n); } }
    return $dir . '/.' . mb_strcut(basename($file), 0, 120) . '.lcnda-' . bin2hex(random_bytes(4)) . '.tmp';
}
/** écrire $w dans $file, sans base : temporaire à côté, relecture, même son, puis remplacement ($beforeSwap(empreinte d'avant, temporaire) juste avant). Rend le format. */
function mmw_apply(string $file, array $w, ?callable $beforeSwap = null): string
{
    $fmt = mmw_format($file);
    if (!in_array($fmt, MMW_FORMATS, true)) { mmw_no('Ce format ne peut pas recevoir d’étiquettes : la correction reste dans l’app.'); }
    if ($fmt === 'm4a' && !in_array($w['mime'], ['image/jpeg', 'image/png'], true)) { $w['cover'] = ''; $w['mime'] = ''; }
    if (!mmw_has($w)) { mmw_no('Rien à écrire : aucune étiquette n’est remplie dans l’app.'); }
    $w = mmw_todo($fmt, $file, $w);
    if (!mmw_has($w)) { mmw_no('Rien à écrire : ce fichier dit déjà la même chose.'); }
    $size = (int) filesize($file); $dir = dirname($file);
    $free = @disk_free_space($dir);
    if ($free !== false && $free < $size + 64 * 1048576) { mmw_no('Pas assez de place sur le disque pour écrire sans risque.'); }
    @set_time_limit(900);
    $before = sha1_file($file);
    $tmp = mmw_tmp($file);
    try {
        $sig = mmw_sig($fmt, $file);
        mmw_write_file($fmt, $file, $tmp, $w);
        clearstatcache(true, $tmp);
        if (!hash_equals($sig, mmw_sig($fmt, $tmp))) { mmw_no('Vérification : le son ne serait plus identique. Le fichier n’est pas touché.'); }
        mmw_verify($w, mmw_read_tags($fmt, $tmp));
        if (sha1_file($file) !== $before) { mmw_no('Le fichier a changé pendant l’écriture : il n’est pas touché.'); }
        $perm = @fileperms($file); if ($perm !== false) { @chmod($tmp, $perm & 0777); }
        mmw_sync($tmp);
        if ($beforeSwap) { $beforeSwap($before, $tmp); }
        if (!@rename($tmp, $file)) { mmw_fail(); }
        clearstatcache(true, $file);
    } finally { if (is_file($tmp)) { @unlink($tmp); } }
    return $fmt;
}

/* ═════════ avec la base : ce morceau, sa copie d'origine, ↶ ═════════ */
function mmw_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS mm_write_backup (track_id INTEGER PRIMARY KEY, file TEXT NOT NULL DEFAULT '', orig TEXT NOT NULL DEFAULT '', orig_sha1 TEXT NOT NULL DEFAULT '', new_sha1 TEXT NOT NULL DEFAULT '', at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
}
function mmw_backup_dir(): string
{
    $d = DATA_DIR . '/musique-originaux';
    if (!is_dir($d)) { @mkdir($d, 0700, true); }
    return $d;
}
/** les originaux gardés plus de 7 jours sont rendus à la place disque (↶ sert juste après l'écriture) */
function mmw_purge(PDO $pdo): void
{
    $bdir = mmw_backup_dir();
    $old = $pdo->query("SELECT track_id, orig FROM mm_write_backup WHERE at < datetime('now', '-7 days')")->fetchAll(PDO::FETCH_ASSOC);
    foreach ($old as $b) { if (str_starts_with((string) $b['orig'], $bdir . '/')) { @unlink((string) $b['orig']); } $pdo->prepare('DELETE FROM mm_write_backup WHERE track_id=?')->execute([(int) $b['track_id']]); }
}
/** le fichier d'un morceau qu'on a le droit de modifier : [chemin, format, ligne] */
function mmw_target(PDO $pdo, int $id): array
{
    if (mm_ro() || mm_guest()) { mmw_no('Seul le propriétaire, sur cet ordinateur, peut écrire dans les fichiers.'); }
    $s = $pdo->prepare("SELECT * FROM mm_tracks WHERE id=? AND removed_at=''"); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { mmw_no('Morceau introuvable.'); }
    if ((int) $r['tags_read'] === 0 && (string) $r['edited'] === '') { mmw_no('Les étiquettes de ce morceau n’ont pas encore été lues : rien n’est écrit pour l’instant.'); }
    if ($r['src'] !== 'folder') { mmw_no('Seulement pour un morceau d’un dossier de musique suivi : les copies rangées dans l’app et les sons des Médias ne sont pas modifiés.'); }
    $file = mm_file_path($pdo, $id);
    if ($file === '') { mmw_no('Fichier introuvable (déplacé ou effacé ?).'); }
    if (!is_writable($file) || !is_writable(dirname($file))) { mmw_no('Ce fichier ne peut pas être modifié (protégé en écriture).'); }
    $fmt = mmw_format($file);
    if (!in_array($fmt, MMW_FORMATS, true)) { mmw_no('Ce format ne peut pas recevoir d’étiquettes : la correction reste dans l’app.'); }
    return [$file, $fmt, $r];
}
/** 🔎 la liste avant d'écrire : pour chacun, oui ou pourquoi non (rien n'est écrit) */
function mmw_check(PDO $pdo, array $d): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? array_slice($d['ids'], 0, 2000) : []), static fn($x) => $x > 0)));
    $out = [];
    foreach ($ids as $id) {
        try { [$file, $fmt, $r] = mmw_target($pdo, $id); $ok = mmw_has(['cover' => (string) $r['cover'] !== '' ? 'x' : ''] + mmw_wanted(['cover' => ''] + $r)); $out[] = ['id' => $id, 'ok' => $ok, 'fmt' => $fmt, 'file' => basename($file), 'reason' => $ok ? '' : i18n_t('Rien à écrire : aucune étiquette n’est remplie dans l’app.')]; }
        catch (MmwRefuse $e) { $out[] = ['id' => $id, 'ok' => false, 'fmt' => '', 'file' => '', 'reason' => $e->getMessage()]; }
    }
    return ['items' => $out];
}
/** ✍️ écrire les étiquettes de l'app dans le fichier de ce morceau */
function mmw_write(PDO $pdo, array $d): array
{
    mmw_ensure($pdo);
    mmw_purge($pdo);
    $id = safe_int($d['id'] ?? 0);
    [$file, , $r] = mmw_target($pdo, $id);
    $w = mmw_wanted($r);
    $bdir = mmw_backup_dir();
    $bk = $bdir . '/' . $id . '-' . bin2hex(random_bytes(6)) . '.orig';
    $old = $pdo->prepare('SELECT file, orig, orig_sha1, new_sha1, at FROM mm_write_backup WHERE track_id=?'); $old->execute([$id]); $prev = $old->fetch(PDO::FETCH_NUM) ?: null; $old->closeCursor();
    $row = $pdo->prepare('INSERT INTO mm_write_backup(track_id, file, orig, orig_sha1, new_sha1, at) VALUES(?,?,?,?,?,?) ON CONFLICT(track_id) DO UPDATE SET file=excluded.file, orig=excluded.orig, orig_sha1=excluded.orig_sha1, new_sha1=excluded.new_sha1, at=excluded.at');
    try {
        $fmt = mmw_apply($file, $w, static function (string $before, string $tmp) use ($file, $bk, $bdir, $id, $row) {
            $free = @disk_free_space($bdir);
            if ($free !== false && $free < filesize($file) + 16 * 1048576) { mmw_no('Pas assez de place sur le disque pour garder l’original (↶).'); }
            if (!@copy($file, $bk) || sha1_file($bk) !== $before) { mmw_fail(); }
            mmw_sync($bk);
            $row->execute([$id, $file, $bk, $before, (string) sha1_file($tmp), gmdate('Y-m-d H:i:s')]); // avant le remplacement : après une coupure, ou si la base refuse, le ↶ existe ou le fichier n'a pas bougé
        });
    } catch (Throwable $e) { // le fichier n'a pas été remplacé : le ↶ d'avant reste
        if (is_file($bk)) { @unlink($bk); if ($prev) { $row->execute([$id, ...$prev]); } else { $pdo->prepare('DELETE FROM mm_write_backup WHERE track_id=?')->execute([$id]); } }
        throw $e;
    }
    if ($prev && $prev[1] !== $bk && str_starts_with((string) $prev[1], $bdir . '/')) { @unlink((string) $prev[1]); }
    clearstatcache(true, $file);
    $pdo->prepare('UPDATE mm_tracks SET size=?, mtime=? WHERE id=?')->execute([(int) filesize($file), (int) filemtime($file), $id]);
    return ['ok' => true, 'id' => $id, 'fmt' => $fmt, 'size' => (int) filesize($file)];
}
/** ↶ remettre le fichier exactement comme avant (s'il n'a pas changé depuis) */
function mmw_undo(PDO $pdo, array $d): array
{
    if (mm_ro() || mm_guest()) { mmw_no('Seul le propriétaire, sur cet ordinateur, peut écrire dans les fichiers.'); }
    if (!db_table_exists($pdo, 'mm_write_backup')) { mmw_no('Rien à annuler.'); }
    $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? array_slice($d['ids'], 0, 2000) : [safe_int($d['id'] ?? 0)]), static fn($x) => $x > 0));
    $done = []; $errors = [];
    foreach ($ids as $id) {
        try {
            $s = $pdo->prepare('SELECT * FROM mm_write_backup WHERE track_id=?'); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
            if (!$b || !str_starts_with((string) $b['orig'], mmw_backup_dir() . '/') || !is_file((string) $b['orig'])) { mmw_no('Rien à annuler.'); }
            $file = mm_file_path($pdo, $id);
            if ($file === '' || $file !== $b['file']) { mmw_no('Fichier introuvable (déplacé ou effacé ?).'); }
            if (sha1_file($file) !== $b['new_sha1']) { mmw_no('Le fichier a changé depuis : il n’est pas remis en arrière.'); }
            $tmp = mmw_tmp($file);
            try {
                if (!@copy((string) $b['orig'], $tmp) || sha1_file($tmp) !== $b['orig_sha1']) { mmw_fail(); }
                mmw_sync($tmp);
                $perm = @fileperms($file); if ($perm !== false) { @chmod($tmp, $perm & 0777); }
                if (!@rename($tmp, $file)) { mmw_fail(); }
            } finally { if (is_file($tmp)) { @unlink($tmp); } }
            @unlink((string) $b['orig']);
            $pdo->prepare('DELETE FROM mm_write_backup WHERE track_id=?')->execute([$id]);
            clearstatcache(true, $file);
            $pdo->prepare('UPDATE mm_tracks SET size=?, mtime=? WHERE id=?')->execute([(int) filesize($file), (int) filemtime($file), $id]);
            $done[] = $id;
        } catch (RuntimeException $e) { $errors[] = ['id' => $id, 'error' => $e->getMessage()]; } // un refus ou un disque plein : on passe au suivant
    }
    if (!$done && $errors) { throw new LcndaBadInput($errors[0]['error']); }
    return ['ok' => true, 'done' => $done, 'errors' => $errors];
}
