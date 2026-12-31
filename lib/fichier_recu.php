<?php
declare(strict_types=1);

/**
 * Range un fichier reçu à sa place, d'un seul coup : écrit à côté (« .part ») puis renommé. S'il n'y a plus de place sur le
 * disque, la partie déjà écrite est retirée (elle prendrait les derniers octets libres : plus aucune fiche ne s'enregistrerait)
 * et le message le dit. Renvoie faux si le fichier n'a pas pu être rangé pour une autre raison.
 */
function received_file_keep(string $tmp, string $dest): bool
{
    $part = $dest . '.part';
    if ((is_uploaded_file($tmp) ? @move_uploaded_file($tmp, $part) : @copy($tmp, $part)) && @rename($part, $dest)) { return true; }
    @unlink($part);
    $need = (float) @filesize($tmp); $free = @disk_free_space(dirname($dest));
    if ($free !== false && $free < $need) { throw new LcndaBadInput(i18n_t('Pas assez de place sur le disque (il faut environ {n} Mo de libres).', ['n' => (string) max(1, (int) ceil($need / 1048576))])); }
    return false;
}

/** Remplace un fichier d'un seul coup : le nouveau contenu est écrit à côté, en entier, puis renommé. Faux : l'ancien fichier est resté tel quel (plus de place…). */
function file_replace_bytes(string $path, string $bytes): bool
{
    $part = $path . '.part';
    if ($bytes !== '' && @file_put_contents($part, $bytes) === strlen($bytes)) {
        for ($i = 0; $i < 10; $i++) { if (@rename($part, $path)) { return true; } usleep(50000); } // Windows : pas pendant que le fichier est lu
    }
    @unlink($part);
    return false;
}

/**
 * Ajoute un morceau téléchargé au bout de son fichier. Plus de place : une erreur qui le dit (sinon le fichier n'avance plus et la page
 * redemande sans fin le même morceau) ; ce qui est déjà écrit reste, la reprise repart de là.
 */
function received_file_append(string $path, string $bytes): void
{
    $out = @fopen($path, 'ab'); $n = $out ? (int) @fwrite($out, $bytes) : 0;
    if ($out) { fclose($out); }
    clearstatcache(true, $path);
    if ($n !== strlen($bytes)) { throw new RuntimeException(i18n_t('Pas assez de place sur le disque.')); }
}

/**
 * PHP garde au plus « max_file_uploads » fichiers par envoi (20 par défaut) et laisse les suivants de côté sans un mot : 34 photos
 * choisies, 20 rangées. Tout est refusé avec des mots. Dans l'app installée, la limite est bien plus haute (electron/php-server.js).
 */
function received_files_left_out(): never
{
    json_response(['error' => i18n_t('Trop de fichiers d’un coup : {n} au plus à la fois. Rien n’a été ajouté : recommence en plusieurs fois.', ['n' => (string) ini_get('max_file_uploads')])], 422);
}

/** Un PDF précédé d'autre chose (l'en-tête d'un mail, des lignes vides) : tous les lecteurs l'ouvrent, alors que PHP le prend pour du texte. */
function received_file_pdf(string $path): bool
{
    $debut = (string) @file_get_contents($path, false, null, 0, 1029);
    return str_contains($debut, '%PDF-') && !preg_match('~<\s*(?:!doctype|html|head|script|svg|\?)~i', $debut);
}

/**
 * Un fichier qui s'arrête avant sa fin (copie d'une clé USB ou téléchargement coupé en route) ? Seulement les formats qui disent
 * où ils finissent, et seulement ses en-têtes : rien n'est décodé. Dans le doute, la réponse est non.
 */
function received_file_cut(string $path, string $mime): bool
{
    $fh = @fopen($path, 'rb'); if (!$fh) { return false; }
    $size = (int) filesize($path);
    $at = static function (int $o, int $n) use ($fh): string { return fseek($fh, $o) === 0 ? (string) fread($fh, $n) : ''; };
    try {
        if ($mime === 'image/jpeg') { // les blocs d'avant l'image (la petite vignette de l'appareil a sa propre fin), puis la marque de fin
            for ($p = 2, $m = ''; $m !== "\xDA";) {
                $h = $at($p, 4); if (strlen($h) < 4) { return true; }
                $m = $h[1]; if ($h[0] !== "\xFF" || $m === "\xD9") { return false; }
                $p += $m === "\xFF" ? 1 : ($m === "\x01" || ($m >= "\xD0" && $m <= "\xD7") ? 2 : 2 + unpack('n', $h, 2)[1]);
            }
            fseek($fh, $p); $last = '';
            while (($c = (string) fread($fh, 1048576)) !== '') { if (str_contains($last . $c, "\xFF\xD9")) { return false; } $last = $c[-1]; }
            return true;
        }
        if ($mime === 'image/png') {
            for ($p = 8, $i = 0; $i < 100000; $i++) {
                $h = $at($p, 8); if (strlen($h) < 8) { return true; }
                if (!ctype_alpha(substr($h, 4))) { return false; }
                $p += 12 + unpack('N', $h)[1]; if ($p > $size) { return true; }
                if (substr($h, 4) === 'IEND') { return false; }
            }
            return false;
        }
        if ($mime === 'image/webp') { $h = $at(4, 4); return strlen($h) < 4 || $size + 1 < 8 + unpack('V', $h)[1]; }
        if ($mime === 'application/pdf') { return !str_contains($at(max(0, $size - 65536), 65536), '%%EOF'); }
        if (in_array($mime, ['video/mp4', 'video/quicktime', 'audio/mp4', 'audio/x-m4a'], true)) { // sans sa table (« moov »), un film ne se lit pas
            for ($p = 0, $i = 0, $moov = false; $p + 8 <= $size && $i < 100000; $i++) {
                $h = $at($p, 16); $type = substr($h, 4, 4); $n = unpack('N', $h)[1];
                if ($n === 1 && strlen($h) === 16) { $n = unpack('J', $h, 8)[1]; } elseif ($n === 0) { $n = $size - $p; }
                if ($n < 8) { break; }
                $moov = $moov || $type === 'moov'; $p += $n;
                if ($p > $size) { return in_array($type, ['ftyp', 'moov', 'moof', 'mdat', 'free', 'wide'], true); }
            }
            return !$moov;
        }
        return false;
    } finally { fclose($fh); }
}
