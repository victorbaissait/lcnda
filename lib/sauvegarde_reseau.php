<?php
declare(strict_types=1);

/**
 * 🖥️ Sauvegarde vers un autre ordinateur de la maison : la copie COMPLÈTE (généalogie + photos + documents, et les « annexes » de
 * lib/backup.php : photos à trier, photos des propositions de la famille, objets 3D des maisons) ou la généalogie seule,
 * chiffrée ICI avant de partir, envoyée par morceaux, et le retour à une copie dans une NOUVELLE généalogie.
 * Appelé par lib/inattendues3.php (lan_push, lan_restore_*, lan_rx_export) et sauvegarde-recue.php (l'ordinateur qui reçoit).
 *
 * 🔐 Le chiffrement (seulement sur l'ordinateur qui envoie, et sur celui qui revient à une copie avec la clé) :
 *  - deux clés tirées de la clé de secours (PBKDF2-SHA256, 150 000 tours) : une pour chiffrer (AES-256-GCM), une pour nommer ;
 *  - chaque fichier devient un « bloc » au nom opaque : HMAC-SHA256(clé de nom, contenu). Le même contenu n'est envoyé qu'une fois
 *    (doublons, copies suivantes : seulement les fichiers nouveaux ou modifiés) ;
 *  - un bloc = « LCB1 » + 8 octets tirés au hasard + des tranches de 1 Mio chiffrées chacune (nonce = ces 8 octets + le numéro
 *    de tranche ; données associées = nom du bloc + numéro + « dernière tranche » : ni échange, ni coupure, ni bloc substitué) ;
 *  - la liste de la copie (chemins, tailles, empreintes SHA-256, noms des blocs) est elle-même un bloc chiffré : le « manifeste ».
 *  L'ordinateur qui reçoit ne voit que des blocs opaques et, pour chaque copie, la liste des noms de blocs (pour ne jamais effacer
 *  un bloc encore utilisé par une copie gardée). Il ne connaît ni les noms des fichiers, ni leur contenu, ni la clé.
 *
 * Rangement chez celui qui reçoit : SHARED_DATA_DIR/sauvegardes-recues/<appareil>/ blobs/xx/<nom> · parts/<nom>.part ·
 * copies/<copie>.ids (noms bruts, le manifeste d'abord) + .json · usage.json · device.json. Une copie sur clé USB a la même forme
 * (+ lcnda-sauvegarde-reseau.json) : l'écran « Revenir à une copie » l'accepte.
 */

const SR_SEG = 1048576;                       // une tranche chiffrée (avant chiffrement)
const SR_BODY = 4194304;                      // un envoi au plus (la porte du wifi, electron/lan-gate.js, borne aussi)
const SR_HAVE_BODY = 262144;                  // la question « lesquels as-tu déjà ? »
const SR_HAVE_N = 3000;
const SR_GET = 3145728;                       // une tranche lue lors d'un retour à une copie de l'autre ordinateur
const SR_MAX_BLOB = 68719476736;              // 64 Gio par fichier au plus
const SR_MAX_FILES = 120000;                  // fichiers dans une copie au plus (la liste des blocs tient en un envoi)
const SR_MAGIC = 'LCB1';
const SR_MIN_FREE = 536870912;                // jamais jusqu'à remplir le disque de celui qui reçoit
const SR_NAME_RE = '/^lcnda-\d{8}-\d{6}-[a-f0-9]{4}$/';
const SR_STEP = 12.0;                         // secondes par pas (la page rappelle jusqu'à la fin)
const SR_MARKER = 'lcnda-sauvegarde-reseau.json';

/* ═════════ 🔐 le chiffrement ═════════ */
function sr_norm_key(string $k): string { return (string) preg_replace('/[^A-Z0-9]/', '', strtoupper($k)); }
function sr_keys(string $key): array
{
    static $memo = [];
    $n = sr_norm_key($key);
    if (strlen($n) < 16) { throw new LcndaBadInput(i18n_t('Clé de secours incomplète : 6 groupes de 4 signes.')); }
    if (!isset($memo[$n])) {
        $raw = hash_pbkdf2('sha256', $n, 'lcnda-sauvegarde-reseau-v1', 150000, 64, true);
        $memo[$n] = ['enc' => substr($raw, 0, 32), 'mac' => substr($raw, 32, 32), 'kf' => substr(hash_hmac('sha256', 'empreinte', substr($raw, 32, 32)), 0, 16)];
    }
    return $memo[$n];
}
function sr_nsegs(int $n): int { return max(1, intdiv($n + SR_SEG - 1, SR_SEG)); }
function sr_enc_size(int $n): int { return 12 + $n + 16 * sr_nsegs($n); }
function sr_aad(string $idRaw, int $k, bool $last): string { return SR_MAGIC . $idRaw . pack('N', $k) . ($last ? "\1" : "\0"); }
function sr_seg_enc(array $K, string $idRaw, string $nonce8, int $k, bool $last, string $plain): string
{
    $tag = '';
    $ct = openssl_encrypt($plain, 'aes-256-gcm', $K['enc'], OPENSSL_RAW_DATA, $nonce8 . pack('N', $k), $tag, sr_aad($idRaw, $k, $last), 16);
    if ($ct === false) { throw new RuntimeException('Chiffrement impossible.'); }
    return $ct . $tag;
}
function sr_seg_dec(array $K, string $idRaw, string $nonce8, int $k, bool $last, string $data): ?string
{
    if (strlen($data) < 16) { return null; }
    $p = openssl_decrypt(substr($data, 0, -16), 'aes-256-gcm', $K['enc'], OPENSSL_RAW_DATA, $nonce8 . pack('N', $k), substr($data, -16), sr_aad($idRaw, $k, $last));
    return $p === false ? null : $p;
}
/** les octets [off, off+len) du bloc chiffré ; $seg(k) rend la tranche k en clair (et lève une erreur si le fichier a changé) */
function sr_enc_range(array $K, string $idRaw, string $nonce8, callable $seg, int $size, int $off, int $len): string
{
    $total = sr_enc_size($size); $end = min($total, $off + $len); $out = '';
    if ($off < 12) { $out .= substr(SR_MAGIC . $nonce8, $off, min(12, $end) - $off); }
    $n = sr_nsegs($size); $S = SR_SEG + 16;
    for ($k = intdiv(max(0, $off - 12), $S); $k < $n; $k++) {
        $a = 12 + $k * $S; if ($a >= $end) { break; }
        $c = sr_seg_enc($K, $idRaw, $nonce8, $k, $k === $n - 1, $seg($k));
        $s = max($off, $a); $e = min($end, $a + strlen($c));
        if ($e > $s) { $out .= substr($c, $s - $a, $e - $s); }
    }
    return $out;
}
/** la lecture des tranches d'un fichier, qui refuse un fichier changé depuis son empreinte (taille) */
function sr_file_seg(string $path, int $size): callable
{
    return static function (int $k) use ($path, $size): string {
        clearstatcache(true, $path);
        if (!is_file($path) || (int) filesize($path) !== $size) { throw new SrChanged(); }
        $fh = fopen($path, 'rb'); if (!$fh) { throw new SrChanged(); }
        fseek($fh, $k * SR_SEG); $want = min(SR_SEG, $size - $k * SR_SEG); $p = $want > 0 ? (string) fread($fh, $want) : ''; fclose($fh);
        if (strlen($p) !== max(0, $want)) { throw new SrChanged(); }
        return $p;
    };
}
final class SrChanged extends RuntimeException {}
/** nom opaque (HMAC du contenu) et empreinte SHA-256 d'un fichier, en une lecture */
function sr_hash_file(array $K, string $path): array
{
    $hm = hash_init('sha256', HASH_HMAC, $K['mac']); $hs = hash_init('sha256'); $n = 0;
    $fh = @fopen($path, 'rb'); if (!$fh) { throw new SrChanged(); }
    while (!feof($fh)) { $c = (string) fread($fh, SR_SEG); if ($c === '') { break; } $n += strlen($c); hash_update($hm, $c); hash_update($hs, $c); }
    fclose($fh);
    return [hash_final($hm), hash_final($hs), $n];
}
function sr_hash_string(array $K, string $s): array { return [hash_hmac('sha256', $s, $K['mac']), hash('sha256', $s), strlen($s)]; }
/**
 * Ouvre un bloc chiffré ($blob = ['size' => …, 'read' => fn(off, len)]) : chaque tranche vérifiée (clé, ordre, fin), puis le nom
 * (HMAC du contenu) ; écrit en clair dans $out (ou rend une chaîne si $out est null). null si la clé est fausse ou le bloc abîmé.
 */
function sr_decrypt(array $K, string $idHex, array $blob, $out = null): ?array
{
    $idRaw = (string) hex2bin($idHex); $total = (int) $blob['size']; $S = SR_SEG + 16;
    if ($total < 28) { return null; }
    $hdr = ($blob['read'])(0, 12); if (strlen($hdr) !== 12 || substr($hdr, 0, 4) !== SR_MAGIC) { return null; }
    $nonce = substr($hdr, 4, 8);
    $n = intdiv($total - 12 + $S - 1, $S); $plain = $total - 12 - 16 * $n;
    if ($plain < 0 || sr_enc_size($plain) !== $total) { return null; }
    $hm = hash_init('sha256', HASH_HMAC, $K['mac']); $hs = hash_init('sha256'); $str = '';
    for ($k = 0; $k < $n; $k++) {
        $a = 12 + $k * $S; $len = min($S, $total - $a);
        $data = ($blob['read'])($a, $len); if (strlen($data) !== $len) { return null; }
        $p = sr_seg_dec($K, $idRaw, $nonce, $k, $k === $n - 1, $data); if ($p === null) { return null; }
        hash_update($hm, $p); hash_update($hs, $p);
        if ($out === null) { $str .= $p; } elseif (@fwrite($out, $p) !== strlen($p)) { throw new LcndaBadInput(i18n_t('Le disque de cet ordinateur est plein : libère de la place, puis continue.')); } // écrit en partie : ce n'est pas un fichier revenu
    }
    if (!hash_equals($idHex, hash_final($hm))) { return null; }
    return ['size' => $plain, 'sha' => hash_final($hs), 'data' => $out === null ? $str : null];
}

/* ═════════ ⤵ l'ordinateur qui reçoit (sauvegarde-recue.php) ═════════ */
function sr_blob_path(string $root, string $id): string { return $root . '/blobs/' . substr($id, 0, 2) . '/' . $id; }
function sr_quota_bytes(): int { return (int) i3_rx_state()['quota_gb'] * 1073741824; }
function sr_rx_used(): int
{
    $t = 0; foreach (glob(i3_rx_dir() . '/*/usage.json') ?: [] as $f) { $t += max(0, (int) (i3_json_read($f)['bytes'] ?? 0)); }
    return $t;
}
function sr_usage_add(string $root, int $delta): void
{
    $f = $root . '/usage.json'; $fh = @fopen($f, 'c+'); if (!$fh) { return; }
    flock($fh, LOCK_EX); $j = json_decode((string) stream_get_contents($fh), true); $b = max(0, (int) ($j['bytes'] ?? 0) + $delta);
    ftruncate($fh, 0); rewind($fh); fwrite($fh, json_encode(['bytes' => $b])); fflush($fh); flock($fh, LOCK_UN); fclose($fh);
}
/** la place : le quota choisi ici (toutes les copies reçues) et le disque (jamais en dessous de 512 Mo libres) */
function sr_rx_room(string $root, int $more): void
{
    $q = sr_quota_bytes(); $used = sr_rx_used();
    if ($used + $more > $q) { json_response(['error' => 'quota', 'quota_gb' => intdiv($q, 1073741824), 'used' => $used], 507); }
    $free = @disk_free_space(is_dir($root) ? $root : i3_rx_dir());
    if ($free !== false && $free - $more < SR_MIN_FREE) { json_response(['error' => 'disque', 'free' => (int) $free], 507); }
}
function sr_copies(string $root): array
{
    $out = [];
    foreach (glob($root . '/copies/lcnda-*.json') ?: [] as $f) {
        $j = i3_json_read($f); $name = basename($f, '.json');
        if (!preg_match(SR_NAME_RE, $name) || !is_file($root . '/copies/' . $name . '.ids')) { continue; }
        $out[] = ['name' => $name, 'at' => (string) ($j['at'] ?? ''), 'n' => (int) ($j['n'] ?? 0), 'bytes' => (int) ($j['bytes'] ?? 0), 'manifest' => (string) ($j['manifest'] ?? '')];
    }
    usort($out, static fn($a, $b) => strcmp($b['name'], $a['name']));
    return $out;
}
function sr_ids_read(string $file): array
{
    $raw = (string) @file_get_contents($file); $out = [];
    for ($o = 0, $n = strlen($raw); $o + 32 <= $n; $o += 32) { $out[] = bin2hex(substr($raw, $o, 32)); }
    return $out;
}
/** garde les N dernières copies, puis efface les blocs qu'aucune copie gardée n'utilise plus (jamais un bloc encore utilisé) */
function sr_rx_prune(string $root, int $keep): int
{
    $all = sr_copies($root); $kept = array_slice($all, 0, $keep);
    foreach (array_slice($all, $keep) as $c) { @unlink($root . '/copies/' . $c['name'] . '.ids'); @unlink($root . '/copies/' . $c['name'] . '.json'); }
    $ref = []; foreach ($kept as $c) { foreach (sr_ids_read($root . '/copies/' . $c['name'] . '.ids') as $id) { $ref[$id] = true; } }
    $bytes = 0;
    foreach (glob($root . '/blobs/*/*') ?: [] as $f) { if (!isset($ref[basename($f)])) { @unlink($f); } else { $bytes += (int) filesize($f); } }
    foreach (glob($root . '/parts/*.part') ?: [] as $f) { if (time() - (int) filemtime($f) > 2 * 86400) { @unlink($f); } else { $bytes += (int) filesize($f); } }
    @file_put_contents($root . '/usage.json', json_encode(['bytes' => $bytes]));
    return count($kept);
}
function sr_body(int $max): string
{
    $raw = (string) file_get_contents('php://input', false, null, 0, $max + 1);
    if (strlen($raw) > $max) { json_response(['error' => 'Trop gros.'], 413); }
    return $raw;
}
function sr_rx_main(): never
{
    $d = function_exists('lan_device') ? lan_device() : null;
    $rx = i3_rx_state();
    if (!$d || !empty($d['forged']) || ($d['kind'] ?? '') !== 'sauvegarde') { json_response(['error' => 'Refusé.'], 403); }
    if (!$rx['on']) { json_response(['error' => 'Réception des sauvegardes coupée sur cet ordinateur.', 'off' => true], 403); }
    $dev = (string) preg_replace('/[^a-f0-9]/', '', (string) $d['id']); $root = i3_rx_dir() . '/' . $dev;
    $action = (string) ($_GET['action'] ?? ''); $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    $id = strtolower((string) ($_GET['id'] ?? '')); $idOk = (bool) preg_match('/^[a-f0-9]{64}$/', $id);
    if ($action === 'info' && $method === 'GET') {
        $free = @disk_free_space(is_dir($root) ? $root : SHARED_DATA_DIR);
        json_response(['copies' => is_dir($root) ? sr_copies($root) : [], 'quota_gb' => $rx['quota_gb'], 'used' => sr_rx_used(), 'free' => $free === false ? null : (int) $free]);
    }
    if ($action === 'get' && $method === 'GET') { // ↩ revenir à une copie depuis l'ordinateur qui l'a envoyée : une tranche d'un bloc (toujours chiffré)
        $f = $idOk ? sr_blob_path($root, $id) : '';
        if (!$idOk || !is_file($f)) { json_response(['error' => 'absent'], 404); }
        $size = (int) filesize($f); $off = max(0, (int) ($_GET['offset'] ?? 0)); $len = max(0, min(SR_GET, $size - $off));
        $fh = fopen($f, 'rb'); fseek($fh, $off); $data = $len > 0 ? (string) fread($fh, $len) : ''; fclose($fh);
        header('Content-Type: application/octet-stream'); header('X-Lcnda-Blob-Size: ' . $size); header('Content-Length: ' . strlen($data)); header('Cache-Control: no-store');
        echo $data; exit;
    }
    if ($method !== 'POST') { json_response(['error' => 'Demande inconnue.'], 400); }
    foreach (['', '/blobs', '/parts', '/copies'] as $sub) { if (!is_dir($root . $sub) && !@mkdir($root . $sub, 0700, true) && !is_dir($root . $sub)) { json_response(['error' => 'Dossier impossible à créer.'], 500); } }
    $nm = (string) ($d['name'] ?? ''); $dj = i3_json_read($root . '/device.json'); if (($dj['name'] ?? null) !== $nm) { @file_put_contents($root . '/device.json', json_encode(['name' => $nm], JSON_UNESCAPED_UNICODE)); }
    if ($action === 'have') {
        $j = json_decode(sr_body(SR_HAVE_BODY), true); $ids = array_slice(array_values(array_filter((array) ($j['ids'] ?? []), static fn($x) => is_string($x) && preg_match('/^[a-f0-9]{64}$/', $x))), 0, SR_HAVE_N);
        $have = []; $parts = [];
        foreach ($ids as $x) { if (is_file(sr_blob_path($root, $x))) { $have[] = $x; } elseif (is_file($root . '/parts/' . $x . '.part')) { $parts[$x] = (int) filesize($root . '/parts/' . $x . '.part'); } }
        json_response(['have' => $have, 'parts' => (object) $parts]);
    }
    if ($action === 'bundle') { // des petits fichiers d'un coup : [nom 32][sha-256 du bloc 32][longueur 4][bloc]…
        $raw = sr_body(SR_BODY + 1024); sr_rx_room($root, strlen($raw));
        $items = []; $o = 0; $n = strlen($raw);
        while ($o < $n) {
            if ($o + 68 > $n) { json_response(['error' => 'Envoi coupé.'], 422); }
            $bid = bin2hex(substr($raw, $o, 32)); $sha = bin2hex(substr($raw, $o + 32, 32)); $len = unpack('N', substr($raw, $o + 64, 4))[1]; $o += 68;
            if ($len < 28 || $o + $len > $n) { json_response(['error' => 'Envoi coupé.'], 422); }
            $blob = substr($raw, $o, $len); $o += $len;
            if (substr($blob, 0, 4) !== SR_MAGIC || !hash_equals($sha, hash('sha256', $blob))) { json_response(['error' => 'Bloc abîmé : il sera renvoyé.'], 422); }
            $items[$bid] = $blob;
        }
        $added = 0;
        foreach ($items as $bid => $blob) {
            $f = sr_blob_path($root, $bid); if (is_file($f)) { continue; }
            if (!is_dir(dirname($f))) { @mkdir(dirname($f), 0700, true); }
            $tmp = $f . '.' . bin2hex(random_bytes(3)) . '.tmp';
            if (@file_put_contents($tmp, $blob) !== strlen($blob) || !@rename($tmp, $f)) { @unlink($tmp); json_response(['error' => 'Écriture impossible.'], 500); }
            $added += strlen($blob);
        }
        if ($added) { sr_usage_add($root, $added); }
        json_response(['stored' => count($items)]);
    }
    if ($action === 'part') { // un gros fichier, par morceaux (chacun avec son empreinte SHA-256), repris au bon endroit
        $off = (int) ($_GET['offset'] ?? -1); $total = (int) ($_GET['total'] ?? 0); $sha = strtolower((string) ($_GET['sha'] ?? ''));
        if (!$idOk || $total < 28 || $total > SR_MAX_BLOB || !preg_match('/^[a-f0-9]{64}$/', $sha)) { json_response(['error' => 'Demande refusée.'], 422); }
        if (is_file(sr_blob_path($root, $id))) { json_response(['size' => $total, 'sealed' => true]); }
        $part = $root . '/parts/' . $id . '.part';
        if (!empty($_GET['reset']) && $off === 0) { if (is_file($part)) { sr_usage_add($root, -(int) filesize($part)); } @unlink($part); }
        clearstatcache(true, $part); $have = is_file($part) ? (int) filesize($part) : 0;
        if ($off !== $have) { json_response(['size' => $have], 409); }
        if ($have === 0) { // un seul gros fichier en cours par ordinateur : les morceaux abandonnés sont effacés
            foreach (glob($root . '/parts/*.part') ?: [] as $o2) { if ($o2 !== $part) { sr_usage_add($root, -(int) filesize($o2)); @unlink($o2); } }
            sr_rx_room($root, $total);
        }
        $raw = sr_body(SR_BODY + 1024);
        if (!hash_equals($sha, hash('sha256', $raw))) { json_response(['error' => 'Morceau abîmé : il sera renvoyé.', 'size' => $have], 422); } // chaque morceau vérifié avant d'être gardé
        if ($have + strlen($raw) > $total || ($have === 0 && substr($raw, 0, 4) !== SR_MAGIC)) { @unlink($part); json_response(['error' => 'Demande refusée.'], 422); }
        if (@file_put_contents($part, $raw, FILE_APPEND) !== strlen($raw)) { json_response(['error' => 'Écriture impossible.'], 500); }
        sr_usage_add($root, strlen($raw)); $have += strlen($raw);
        if ($have < $total) { json_response(['size' => $have]); }
        $f = sr_blob_path($root, $id); if (!is_dir(dirname($f))) { @mkdir(dirname($f), 0700, true); }
        rename($part, $f);
        json_response(['size' => $have, 'sealed' => true]);
    }
    if ($action === 'copy') { // la copie : le manifeste chiffré d'abord, puis les blocs qu'elle utilise ; tous doivent être là
        $name = (string) ($_GET['name'] ?? '');
        if (!preg_match(SR_NAME_RE, $name)) { json_response(['error' => 'Nom refusé.'], 422); }
        $raw = sr_body(SR_BODY);
        if ($raw === '' || strlen($raw) % 32 !== 0) { json_response(['error' => 'Demande refusée.'], 422); }
        $missing = []; $bytes = 0; $seen = [];
        for ($o = 0, $n = strlen($raw); $o < $n; $o += 32) {
            $bid = bin2hex(substr($raw, $o, 32)); if (isset($seen[$bid])) { continue; } $seen[$bid] = true;
            $f = sr_blob_path($root, $bid); if (!is_file($f)) { $missing[] = $bid; } else { $bytes += (int) filesize($f); }
        }
        if ($missing) { json_response(['missing' => array_slice($missing, 0, SR_HAVE_N), 'n' => count($missing)], 409); }
        $first = bin2hex(substr($raw, 0, 32));
        if (@file_put_contents($root . '/copies/' . $name . '.ids.tmp', $raw) !== strlen($raw) || !@rename($root . '/copies/' . $name . '.ids.tmp', $root . '/copies/' . $name . '.ids')) { json_response(['error' => 'Écriture impossible.'], 500); }
        i3_json_write($root . '/copies/' . $name . '.json', ['name' => $name, 'at' => date('c'), 'n' => count($seen) - 1, 'bytes' => $bytes, 'manifest' => $first]);
        $kept = sr_rx_prune($root, max(1, min($rx['keep'], (int) ($_GET['keep'] ?? $rx['keep']))));
        if (function_exists('access_log_add')) { try { access_log_add(null, 'backup', '', null, $name, i18n_t('Sauvegarde reçue de {name}', ['name' => $nm ?: '?'])); } catch (Throwable $_) {} }
        json_response(['ok' => true, 'kept' => $kept]);
    }
    json_response(['error' => 'Demande inconnue.'], 400);
}
/** les copies reçues sur cet ordinateur, par appareil (pour « Revenir à une copie » et « Copier sur une clé USB ») */
function sr_rx_list(): array
{
    $out = [];
    foreach (glob(i3_rx_dir() . '/*', GLOB_ONLYDIR) ?: [] as $root) {
        $dev = basename($root); if (!preg_match('/^[a-f0-9]{16}$/', $dev)) { continue; }
        $nm = (string) (i3_json_read($root . '/device.json')['name'] ?? '');
        foreach (sr_copies($root) as $c) { $out[] = ['device' => $dev, 'device_name' => $nm, 'name' => $c['name'], 'at' => $c['at'], 'files' => max(0, $c['n'] - 1), 'size' => $c['bytes']]; }
    }
    usort($out, static fn($a, $b) => strcmp($b['name'], $a['name']));
    return $out;
}

/* ═════════ ⤴ l'ordinateur qui envoie ═════════ */
function sr_remote(array $t, string $method, array $q, string $body = '', int $timeout = 60): array
{
    [$st, $hd, $b] = i3_http($t['host'], (int) $t['port'], $method, '/sauvegarde-recue.php?' . http_build_query($q), i3_lan_auth($t) + ($method === 'POST' ? ['Content-Type' => 'application/octet-stream'] : []), $body, $timeout);
    $j = json_decode($b, true); $j = is_array($j) ? $j : [];
    if ($st === 403 && !empty($j['off'])) { throw new LcndaBadInput(i18n_t('L’autre ordinateur ne reçoit pas les sauvegardes : coche « Recevoir les sauvegardes » sur lui.')); }
    if ($st === 401 || $st === 403) { throw new LcndaBadInput(i18n_t('L’autre ordinateur ne reconnaît plus celui-ci : relie-les de nouveau.')); }
    if ($st === 507 && ($j['error'] ?? '') === 'quota') { throw new LcndaBadInput(i18n_t('L’autre ordinateur est plein : sa place pour les sauvegardes ({n} Go) est prise. Sur lui, choisis plus de place ou garde moins de copies.', ['n' => (string) (int) ($j['quota_gb'] ?? 0)])); }
    if ($st === 507) { throw new LcndaBadInput(i18n_t('Le disque de l’autre ordinateur est presque plein : la copie ne peut pas y aller.')); }
    if ($st === 429) { throw new LcndaBadInput(i18n_t('L’autre ordinateur demande une pause : l’envoi reprendra dans une minute.')); }
    return [$st, $j, $b, $hd];
}
function sr_plan_path(string $name): string { return i3_lan_dir() . '/' . $name . '.plan.json'; }
function sr_index_path(): string { return i3_lan_dir() . '/empreintes.json'; }
/** l'estimation montrée près des deux choix (sans rien lire des fichiers : leur taille seulement) */
function sr_estimate(PDO $pdo): array
{
    if (!function_exists('backup_media_files')) { require_once __DIR__ . '/backup.php'; }
    $m = 0; $n = 0; foreach ([...array_values(backup_media_files()), ...array_values(backup_side_files($pdo))] as $abs) { $m += (int) @filesize($abs); $n++; }
    return ['db' => is_file(DB_PATH) ? (int) filesize(DB_PATH) : 0, 'media' => $m, 'files' => $n];
}
/** le nom d'un fichier dans les empreintes gardées (« // » : une annexe, jamais confondue avec un dossier « annexes » des médias) */
function sr_index_key(array $e): string { return ($e['k'] === 'side' ? '//' : '') . $e['p']; }
function sr_is_file(array $e): bool { return $e['k'] === 'media' || $e['k'] === 'side'; }
function sr_job_cleanup(?array $u): void
{
    if (!$u || !preg_match(SR_NAME_RE, (string) ($u['name'] ?? ''))) { return; }
    foreach (['.plan.json', '.db', '.manifest'] as $x) { @unlink(i3_lan_dir() . '/' . $u['name'] . $x); }
    if (is_dir($c = i3_lan_dir() . '/' . $u['name'] . '.communs')) { require_once __DIR__ . '/sauvegarde_communs.php'; comm_tmp_drop($c); }
}
/** ③ un pas d'envoi (≈ 12 s) : instantané de la base, empreintes, « lesquels as-tu ? », envoi des nouveaux, manifeste, copie */
function sr_push(bool $fresh): array
{
    @set_time_limit(600);
    $s = i3_lan_state(); $t = $s['target'];
    if (!$t) { throw new LcndaBadInput(i18n_t('Aucun ordinateur apparié : commence par « Relier un ordinateur ».')); }
    if (!function_exists('backup_media_files')) { require_once __DIR__ . '/backup.php'; }
    if ($s['key'] === '') { $s['key'] = i3_lan_newkey(); i3_json_write(i3_lan_path(), $s); }
    $K = sr_keys($s['key']); $dir = i3_lan_dir(); if (!is_dir($dir)) { @mkdir($dir, 0700, true); }
    foreach (glob($dir . '/*.zip') ?: [] as $old) { @unlink($old); } // anciennes copies d'avant (base seule, en .zip)
    $u = $s['upload']; $planF = $u ? sr_plan_path((string) $u['name']) : '';
    if ($fresh || !$u || !is_file($planF) || ($u['kf'] ?? '') !== $K['kf'] || ($u['g'] ?? null) !== GENEALOGY_ID) { sr_job_cleanup($u); $u = null; } // commencé dans une autre généalogie : ses photos ne sont pas ici, une copie de celle-ci repart du début
    if (!$u) {
        foreach (['db', 'db-journal', 'manifest', 'plan.json'] as $x) { foreach (glob($dir . '/lcnda-*.' . $x) ?: [] as $old) { @unlink($old); } } // restes d'un envoi coupé (un seul à la fois)
        $name = 'lcnda-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)); $snap = $dir . '/' . $name . '.db';
        $src = new PDO('sqlite:' . DB_PATH, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]); $src->exec('PRAGMA busy_timeout = 30000');
        try { $src->exec('VACUUM main INTO ' . $src->quote($snap)); }
        catch (PDOException) { $src = null; @unlink($snap); @unlink($snap . '-journal'); $s['last_error'] = i18n_t('La copie de la base n’a pas pu être préparée (disque plein ?) : libère de la place, puis recommence.'); i3_json_write(i3_lan_path(), $s); throw new LcndaBadInput($s['last_error']); }
        $schema = (int) $src->query('PRAGMA user_version')->fetchColumn();
        $side = $s['scope'] === 'all' ? backup_side_files($src) : []; $src = null; // 📦 photos à trier, propositions de la famille, objets 3D
        $entries = [['p' => 'genealogy.sqlite', 'k' => 'db', 's' => (int) filesize($snap), 'm' => 0]];
        if ($s['scope'] === 'all') {
            $files = backup_media_files();
            if (count($files) + count($side) > SR_MAX_FILES) { @unlink($snap); throw new LcndaBadInput(i18n_t('Trop de fichiers pour une seule copie ({n} au plus).', ['n' => (string) SR_MAX_FILES])); }
            foreach ($files as $rel => $abs) { $entries[] = ['p' => (string) $rel, 'k' => 'media', 's' => (int) @filesize($abs), 'm' => (int) @filemtime($abs)]; }
            foreach ($side as $rel => $abs) { $entries[] = ['p' => 'annexes/' . $rel, 'k' => 'side', 's' => (int) @filesize($abs), 'm' => (int) @filemtime($abs)]; }
        }
        // 📦 polices importées, réglages proposés, registre des factures : toujours joints (petits, et chiffrés comme le reste)
        require_once __DIR__ . '/sauvegarde_communs.php';
        comm_write($dir . '/' . $name . '.communs', true);
        foreach (comm_list($dir . '/' . $name . '.communs') as $rel => $abs) { $entries[] = ['p' => 'communs/' . $rel, 'k' => 'common', 's' => (int) filesize($abs), 'm' => 0]; }
        $plan = ['name' => $name, 'scope' => $s['scope'], 'schema' => $schema, 'created' => date('c'), 'entries' => $entries, 'phase' => 'scan', 'ci' => 0, 'ai' => 0, 'si' => 0, 'retry' => 0, 'changed' => []];
        i3_json_write(sr_plan_path($name), $plan);
        $u = ['name' => $name, 'kf' => $K['kf'], 'g' => GENEALOGY_ID, 'size' => 0, 'sent' => 0, 'at' => date('c')]; $s['upload'] = $u; i3_json_write(i3_lan_path(), $s);
    }
    $plan = i3_json_read(sr_plan_path($u['name'])); $E = &$plan['entries'];
    $abs = static fn(array $e): string => $e['k'] === 'db' ? $dir . '/' . $u['name'] . '.db' : ($e['k'] === 'manifest' ? $dir . '/' . $u['name'] . '.manifest' : ($e['k'] === 'common' ? $dir . '/' . $u['name'] . '.communs/' . substr($e['p'], 8) : ($e['k'] === 'side' ? backup_side_target($e['p']) : rtrim(MEDIA_DIR, '/') . '/' . $e['p'])));
    // un pas dure ≈ 12 s ; il fait toujours au moins une chose (une lecture, un envoi). Essais seulement : un pas = une chose (reprise après coupure)
    $budget = getenv('GENEALOGY_TEST') === '1' && isset($s['test_step']) ? (float) $s['test_step'] : SR_STEP;
    $t0 = microtime(true); $worked = false; $left = static function () use ($t0, $budget, &$worked): bool { return !$worked || microtime(true) - $t0 < $budget; };
    $save = static function () use (&$plan, &$s, &$u): void { i3_json_write(sr_plan_path($u['name']), $plan); $s['upload'] = $u; i3_json_write(i3_lan_path(), $s); };
    $fail = static function (string $msg) use (&$s): never { $s['last_error'] = $msg; i3_json_write(i3_lan_path(), $s); throw new LcndaBadInput($msg); }; // le pas est refait (rien de perdu là-bas : « lesquels as-tu ? », reprise des morceaux)
    $gone = static function (int $i) use (&$E, &$plan): void { $E[$i]['st'] = 'gone'; if (sr_is_file($E[$i]) && count($plan['changed']) < 200) { $plan['changed'][] = $E[$i]['p']; } };
    try {
        // ① les empreintes (gardées d'une copie à l'autre : un fichier qui n'a pas bougé n'est pas relu)
        if ($plan['phase'] === 'scan') {
            $idx = i3_json_read(sr_index_path()); if (($idx['kf'] ?? '') !== $K['kf']) { $idx = ['kf' => $K['kf'], 'files' => []]; }
            for (; $plan['ci'] < count($E) && $left(); $plan['ci']++) {
                $e = &$E[$plan['ci']]; $c = $idx['files'][sr_index_key($e)] ?? null;
                if (sr_is_file($e) && is_array($c) && (int) $c[0] === $e['s'] && (int) $c[1] === $e['m']) { $e['i'] = (string) $c[2]; $e['h'] = (string) $c[3]; unset($e); continue; }
                try { [$e['i'], $e['h'], $n] = sr_hash_file($K, $abs($e)); if ($n !== $e['s']) { $e['s'] = $n; } } catch (SrChanged) { $gone($plan['ci']); }
                $worked = true;
                unset($e);
            }
            if ($plan['ci'] >= count($E)) { $plan['phase'] = 'ask'; $plan['ai'] = 0; }
        }
        // ② « lesquels as-tu déjà ? » (par paquets de 2 000)
        while ($plan['phase'] === 'ask' && $left()) {
            $batch = []; $j0 = $plan['ai'];
            for ($j = $j0; $j < count($E) && count($batch) < 2000; $j++) { if (($E[$j]['st'] ?? '') !== 'gone') { $batch[$E[$j]['i']] = true; } }
            if ($batch) {
                [$st, $r] = sr_remote($t, 'POST', ['action' => 'have'], (string) json_encode(['ids' => array_keys($batch)])); $worked = true;
                if ($st !== 200) { $fail(i18n_t('L’autre ordinateur refuse ({code}).', ['code' => (string) $st])); }
                $have = array_flip((array) ($r['have'] ?? []));
                for ($k = $j0; $k < $j; $k++) { if (($E[$k]['st'] ?? '') !== 'gone') { $E[$k]['st'] = isset($have[$E[$k]['i']]) ? 'have' : 'need'; } }
            }
            $plan['ai'] = $j;
            if ($j >= count($E)) { $plan['phase'] = 'send'; $plan['si'] = 0; }
        }
        // ③ l'envoi : les petits fichiers par paquets, les gros par morceaux (repris au bon endroit)
        $sentIds = [];
        if ($plan['phase'] === 'send') {
            foreach ($E as $x) { if (($x['st'] ?? '') === 'sent' || ($x['st'] ?? '') === 'have') { $sentIds[$x['i']] = true; } }
            $bundle = ''; $bundled = [];
            $flush = static function () use (&$bundle, &$bundled, &$E, &$u, &$worked, $t, $fail): void {
                if ($bundle === '') { return; }
                [$st] = sr_remote($t, 'POST', ['action' => 'bundle'], $bundle, 120); $worked = true;
                if ($st !== 200) { $fail(i18n_t('Envoi interrompu ({code}) : il reprendra là où il s’est arrêté.', ['code' => (string) $st])); }
                foreach ($bundled as $k) { $E[$k]['st'] = 'sent'; $u['sent'] += sr_enc_size($E[$k]['s']); }
                $bundle = ''; $bundled = [];
            };
            for (; $plan['si'] < count($E); $plan['si']++) {
                $i = $plan['si']; $e = $E[$i];
                if (($e['st'] ?? '') !== 'need') { continue; }
                if (isset($sentIds[$e['i']])) { $E[$i]['st'] = 'have'; continue; } // même contenu déjà parti (doublon)
                if (!$left()) { break; }
                $es = sr_enc_size($e['s']); $idRaw = (string) hex2bin($e['i']);
                if ($es + 68 <= SR_BODY) {
                    $p = (string) @file_get_contents($abs($e));
                    if (strlen($p) !== $e['s'] || !hash_equals($e['i'], hash_hmac('sha256', $p, $K['mac']))) { $gone($i); continue; }
                    $blob = sr_enc_range($K, $idRaw, random_bytes(8), static fn(int $k) => (string) substr($p, $k * SR_SEG, SR_SEG), $e['s'], 0, $es);
                    if (strlen($bundle) + 68 + $es > SR_BODY) { $flush(); }
                    $bundle .= $idRaw . hash('sha256', $blob, true) . pack('N', $es) . $blob; $bundled[] = $i; $sentIds[$e['i']] = true;
                    continue;
                }
                $flush();
                // un gros fichier : un nonce tiré au hasard, gardé pour reprendre ; relu en entier avant de commencer
                if (empty($e['n'])) {
                    try { [$hid] = sr_hash_file($K, $abs($e)); } catch (SrChanged) { $hid = ''; }
                    if ($hid !== $e['i']) { $gone($i); continue; }
                    $E[$i]['n'] = bin2hex(random_bytes(8)); $E[$i]['o'] = 0; $E[$i]['reset'] = 1;
                }
                $e = $E[$i]; $nonce = (string) hex2bin($e['n']); $seg = sr_file_seg($abs($e), $e['s']);
                try {
                    while ($left()) {
                        $o = (int) $E[$i]['o']; $chunk = sr_enc_range($K, $idRaw, $nonce, $seg, $e['s'], $o, SR_BODY);
                        $q = ['action' => 'part', 'id' => $e['i'], 'offset' => $o, 'total' => $es, 'sha' => hash('sha256', $chunk)] + (!empty($E[$i]['reset']) ? ['reset' => 1] : []);
                        [$st, $r] = sr_remote($t, 'POST', $q, $chunk, 120); $worked = true;
                        if ($st === 409 && isset($r['size'])) { $E[$i]['o'] = (int) $r['size']; unset($E[$i]['reset']); continue; }
                        if ($st === 422) { $fail(i18n_t('L’autre ordinateur a refusé un morceau (vérification) : il sera renvoyé.')); }
                        if ($st !== 200) { $fail(i18n_t('Envoi interrompu ({code}) : il reprendra là où il s’est arrêté.', ['code' => (string) $st])); }
                        unset($E[$i]['reset']); $E[$i]['o'] = (int) ($r['size'] ?? $o + strlen($chunk)); $u['sent'] += strlen($chunk);
                        if (!empty($r['sealed'])) { $E[$i]['st'] = 'sent'; $sentIds[$e['i']] = true; break; }
                    }
                } catch (SrChanged) { $gone($i); unset($E[$i]['n']); continue; }
                if (($E[$i]['st'] ?? '') !== 'sent') { break; }
            }
            if ($plan['si'] >= count($E)) { $flush(); $plan['phase'] = isset($plan['manifest']) ? 'copy' : 'manifest'; }
            elseif ($bundle !== '') { $flush(); }
        }
        // ④ le manifeste (chiffré comme le reste), puis ⑤ la copie
        if ($plan['phase'] === 'manifest' && $left()) {
            $files = []; $db = null;
            foreach ($E as $e) { if (($e['st'] ?? '') === 'gone' || $e['k'] === 'manifest') { continue; } $row = ['p' => $e['p'], 's' => $e['s'], 'h' => $e['h'], 'i' => $e['i']] + ($e['k'] === 'side' || $e['k'] === 'common' ? ['k' => $e['k']] : []); if ($e['k'] === 'db') { $db = $row; } else { $files[] = $row; } }
            if (!$db) { $fail(i18n_t('La copie de la base a changé pendant l’envoi : recommence.')); }
            $man = (string) json_encode(['format' => 'lcnda-sauvegarde-reseau', 'v' => 1, 'name' => $u['name'], 'created' => $plan['created'], 'scope' => $plan['scope'], 'schema' => $plan['schema'],
                'genealogy' => function_exists('glock_genealogy_name') ? (string) glock_genealogy_name() : '', 'db' => $db, 'files' => $files], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            [$mid, $mh, $ms] = sr_hash_string($K, $man); $es = sr_enc_size($ms);
            if ($es + 68 > SR_BODY) { // un très long manifeste : envoyé comme un gros fichier
                file_put_contents($dir . '/' . $u['name'] . '.manifest', $man);
                $E[] = ['p' => '', 'k' => 'manifest', 's' => $ms, 'm' => 0, 'i' => $mid, 'h' => $mh, 'st' => 'need']; $plan['manifest'] = $mid; $plan['phase'] = 'send'; $plan['si'] = count($E) - 1;
            } else {
                $blob = sr_enc_range($K, (string) hex2bin($mid), random_bytes(8), static fn(int $k) => (string) substr($man, $k * SR_SEG, SR_SEG), $ms, 0, $es);
                [$st] = sr_remote($t, 'POST', ['action' => 'bundle'], hex2bin($mid) . hash('sha256', $blob, true) . pack('N', $es) . $blob, 120);
                if ($st !== 200) { $fail(i18n_t('Envoi interrompu ({code}) : il reprendra là où il s’est arrêté.', ['code' => (string) $st])); }
                $plan['manifest'] = $mid; $plan['phase'] = 'copy';
            }
        }
        if ($plan['phase'] === 'send' && $plan['si'] >= count($E)) { $plan['phase'] = isset($plan['manifest']) ? 'copy' : 'manifest'; }
        $done = false;
        if ($plan['phase'] === 'copy' && $left()) {
            $ids = [(string) hex2bin($plan['manifest'])]; $seen = [];
            foreach ($E as $e) { if (($e['st'] ?? '') === 'gone' || $e['k'] === 'manifest' || isset($seen[$e['i']])) { continue; } $seen[$e['i']] = true; $ids[] = (string) hex2bin($e['i']); }
            [$st, $r] = sr_remote($t, 'POST', ['action' => 'copy', 'name' => $u['name'], 'keep' => $s['keep']], implode('', $ids), 180);
            if ($st === 409 && isset($r['missing'])) { // un bloc a disparu là-bas entre-temps : renvoyé
                if (++$plan['retry'] > 3) { $fail(i18n_t('L’autre ordinateur a refusé la copie (vérification) : elle sera refaite.')); }
                $miss = array_flip((array) $r['missing']); if (isset($miss[$plan['manifest']])) { unset($plan['manifest']); $E = array_values(array_filter($E, static fn($e) => $e['k'] !== 'manifest')); }
                foreach ($E as $k => $e) { if (isset($miss[$e['i']])) { $E[$k]['st'] = 'need'; unset($E[$k]['n']); } }
                $plan['phase'] = 'send'; $plan['si'] = 0;
            } elseif ($st !== 200) { $fail(i18n_t('L’autre ordinateur a refusé la copie (vérification) : elle sera refaite.')); }
            else {
                $idx = i3_json_read(sr_index_path()); if (($idx['kf'] ?? '') !== $K['kf']) { $idx = ['kf' => $K['kf'], 'files' => []]; }
                foreach ($E as $e) { if (sr_is_file($e) && ($e['st'] ?? '') !== 'gone') { $idx['files'][sr_index_key($e)] = [$e['s'], $e['m'], $e['i'], $e['h']]; } }
                $live = array_flip(array_map('sr_index_key', array_values(array_filter($E, 'sr_is_file')))); if ($plan['scope'] === 'all') { $idx['files'] = array_intersect_key($idx['files'], $live); }
                i3_json_write(sr_index_path(), $idx);
                $done = true; $s['last_ok'] = date('c'); $s['last_error'] = '';
                $nf = count(array_filter($E, static fn($e) => sr_is_file($e) && ($e['st'] ?? '') !== 'gone'));
                array_unshift($s['history'], ['name' => $u['name'], 'size' => $u['sent'], 'files' => $nf, 'scope' => $plan['scope'], 'at' => date('c'), 'kept' => (int) ($r['kept'] ?? 0), 'changed' => count($plan['changed'])]);
                $s['history'] = array_slice($s['history'], 0, 20);
                sr_job_cleanup($u); $s['upload'] = null; i3_json_write(i3_lan_path(), $s);
                return ['done' => true, 'phase' => 'done', 'sent' => $u['sent'], 'size' => $u['sent'], 'files' => $nf, 'changed' => $plan['changed']] + i3_lan_public($s);
            }
        }
        // la part qui reste à envoyer (après « lesquels as-tu ? ») : pour la barre de progression
        $need = 0; $seenN = [];
        foreach ($E as $e) { if (in_array($e['st'] ?? '', ['need', 'sent'], true) && !isset($seenN[$e['i']])) { $seenN[$e['i']] = true; $need += sr_enc_size($e['s']); } }
        $u['size'] = max($need, $u['sent']); $save();
        $scan = $plan['phase'] === 'scan' ? [$plan['ci'], count($E)] : null;
        return ['done' => $done, 'phase' => $plan['phase'], 'sent' => $u['sent'], 'size' => $u['size'], 'scan' => $scan] + i3_lan_public($s);
    } catch (LcndaBadInput $e) { $s['last_error'] = $e->getMessage(); i3_json_write(i3_lan_path(), $s); throw $e; }
    catch (Throwable $e) { $s['last_error'] = $e->getMessage(); i3_json_write(i3_lan_path(), $s); throw new LcndaBadInput(i18n_t($e->getMessage()) . ' ' . i18n_t('L’envoi reprendra là où il s’est arrêté.')); }
}

/* ═════════ ↩ revenir à une copie (sur l'un ou l'autre ordinateur, ou depuis une clé USB) ═════════ */
function sr_restore_path(): string { return SHARED_DATA_DIR . '/sauvegarde-reseau-retour.json'; }
function sr_export_path(): string { return SHARED_DATA_DIR . '/sauvegarde-reseau-export.json'; }
/** d'où vient la copie : « remote » (l'autre ordinateur, depuis celui qui a envoyé), « local » (reçue ici), « folder » (clé USB) */
function sr_src(array $d): array
{
    $k = (string) ($d['source'] ?? '');
    if ($k === 'remote') { $t = i3_lan_state()['target']; if (!$t) { throw new LcndaBadInput(i18n_t('Aucun ordinateur apparié : commence par « Relier un ordinateur ».')); } return ['kind' => 'remote', 't' => $t]; }
    if ($k === 'local') {
        $dev = (string) ($d['device'] ?? ''); $root = i3_rx_dir() . '/' . $dev;
        if (!preg_match('/^[a-f0-9]{16}$/', $dev) || !is_dir($root)) { throw new LcndaBadInput(i18n_t('Copie introuvable.')); }
        return ['kind' => 'local', 'device' => $dev, 'root' => $root];
    }
    if ($k === 'folder') {
        $p = trim((string) ($d['dir'] ?? '')); $root = $p !== '' ? realpath($p) : false;
        if ($root && !is_file($root . '/' . SR_MARKER)) { foreach (glob($root . '/LCNDA-sauvegarde-*', GLOB_ONLYDIR) ?: [] as $sub) { if (is_file($sub . '/' . SR_MARKER)) { $root = $sub; break; } } }
        if (!$root || !is_dir($root) || !is_file($root . '/' . SR_MARKER)) { throw new LcndaBadInput(i18n_t('Ce dossier ne contient pas de copie (cherche le dossier « LCNDA-sauvegarde-… » sur la clé USB).')); }
        return ['kind' => 'folder', 'dir' => $root, 'root' => $root];
    }
    throw new LcndaBadInput(i18n_t('Demande inconnue.'));
}
function sr_src_public(array $src): array { return ['source' => $src['kind']] + ($src['kind'] === 'local' ? ['device' => $src['device']] : []) + ($src['kind'] === 'folder' ? ['dir' => $src['dir']] : []); }
function sr_src_copies(array $src): array
{
    if ($src['kind'] !== 'remote') { return sr_copies($src['root']); }
    [$st, $j] = sr_remote($src['t'], 'GET', ['action' => 'info']);
    if ($st !== 200) { throw new LcndaBadInput(i18n_t('L’autre ordinateur refuse ({code}).', ['code' => (string) $st])); }
    return (array) ($j['copies'] ?? []);
}
/** un bloc à lire : ['size', 'read' => fn(off, len)], ou null s'il manque */
function sr_src_blob(array $src, string $id): ?array
{
    if (!preg_match('/^[a-f0-9]{64}$/', $id)) { return null; }
    if ($src['kind'] !== 'remote') {
        $f = sr_blob_path($src['root'], $id); if (!is_file($f)) { return null; }
        return ['size' => (int) filesize($f), 'read' => static function (int $o, int $l) use ($f): string { $fh = fopen($f, 'rb'); fseek($fh, $o); $r = $l > 0 ? (string) fread($fh, $l) : ''; fclose($fh); return $r; }];
    }
    $buf = ['o' => -1, 'd' => ''];
    $fetch = static function (int $o) use ($src, $id, &$buf): ?int {
        [$st, , $b, $hd] = sr_remote($src['t'], 'GET', ['action' => 'get', 'id' => $id, 'offset' => $o], '', 120);
        if ($st === 404) { return null; }
        if ($st !== 200) { throw new LcndaBadInput(i18n_t('L’autre ordinateur refuse ({code}).', ['code' => (string) $st])); }
        $buf = ['o' => $o, 'd' => $b]; return (int) ($hd['x-lcnda-blob-size'][0] ?? 0);
    };
    $size = $fetch(0); if ($size === null) { return null; }
    return ['size' => $size, 'read' => static function (int $o, int $l) use (&$buf, $fetch): string {
        $out = '';
        while ($l > 0) {
            if ($o < $buf['o'] || $o >= $buf['o'] + strlen($buf['d'])) { $fetch($o); if ($buf['d'] === '') { break; } }
            $piece = substr($buf['d'], $o - $buf['o'], $l); if ($piece === '') { break; }
            $out .= $piece; $o += strlen($piece); $l -= strlen($piece);
        }
        return $out;
    }];
}
function sr_manifest(array $src, array $K, string $name): array
{
    $c = null; foreach (sr_src_copies($src) as $x) { if (($x['name'] ?? '') === $name) { $c = $x; } }
    if (!$c) { throw new LcndaBadInput(i18n_t('Copie introuvable.')); }
    $b = sr_src_blob($src, (string) $c['manifest']); if (!$b) { throw new LcndaBadInput(i18n_t('La liste de cette copie manque : elle ne peut pas être ouverte.')); }
    $r = sr_decrypt($K, (string) $c['manifest'], $b);
    $m = $r ? json_decode((string) $r['data'], true) : null;
    if (!is_array($m) || ($m['format'] ?? '') !== 'lcnda-sauvegarde-reseau' || !is_array($m['db'] ?? null)) { throw new LcndaBadInput(i18n_t('Clé de secours incorrecte, ou copie abîmée : rien n’a été fait.')); }
    return $m;
}
/** un chemin de la copie, avant de l'écrire dans les médias de la nouvelle généalogie */
function sr_rel_ok(string $p): bool
{
    if ($p === '' || strlen($p) > 400 || str_contains($p, '\\') || str_contains($p, "\0") || $p[0] === '/' || preg_match('#(^|/)(\.\.?|\.[^/]*)(/|$)#', $p)) { return false; }
    return !preg_match('/\.(php\d?|phtml|phar|phps|cgi|htaccess|htpasswd|shtml)$/i', $p);
}
function sr_restore_list(array $d): array
{
    $src = sr_src($d);
    return sr_src_public($src) + ['copies' => array_map(static fn($c) => ['name' => $c['name'], 'at' => $c['at'], 'files' => max(0, (int) $c['n'] - 1), 'size' => (int) $c['bytes']], sr_src_copies($src))];
}
/** ① la clé est essayée sur le manifeste, la base est ouverte et vérifiée, PUIS une NOUVELLE généalogie est créée (rien n'est remplacé) */
function sr_restore_start(array $d): array
{
    @set_time_limit(0);
    $src = sr_src($d); $key = (string) ($d['key'] ?? '');
    if (trim($key) === '' && $src['kind'] === 'remote') { $key = i3_lan_state()['key']; }
    $K = sr_keys($key); $name = (string) ($d['name'] ?? '');
    if (!preg_match(SR_NAME_RE, $name)) { throw new LcndaBadInput(i18n_t('Copie introuvable.')); }
    $m = sr_manifest($src, $K, $name);
    if (!function_exists('validate_restore_database')) { require_once __DIR__ . '/backup.php'; }
    if (!function_exists('genealogy_action')) { throw new RuntimeException('Création d’une généalogie impossible ici.'); }
    $tmp = SHARED_DATA_DIR . '/.retour-' . bin2hex(random_bytes(4)) . '.sqlite';
    try {
        $b = sr_src_blob($src, (string) $m['db']['i']); if (!$b) { throw new LcndaBadInput(i18n_t('La base de cette copie manque : elle ne peut pas être ouverte.')); }
        $fh = fopen($tmp, 'wb'); $r = sr_decrypt($K, (string) $m['db']['i'], $b, $fh); fclose($fh);
        if (!$r || $r['sha'] !== (string) $m['db']['h'] || $r['size'] !== (int) $m['db']['s']) { throw new LcndaBadInput(i18n_t('La base de cette copie est abîmée : elle ne peut pas être ouverte.')); }
        try { $v = validate_restore_database($tmp); } catch (RuntimeException $e) { throw new LcndaBadInput(i18n_t($e->getMessage())); }
        require_once __DIR__ . '/mes_cles.php'; // 🔒 carnets confidentiels, coins secrets… : gardés, mais leur clé reste sur l'ordinateur qui les a écrits (dit à la fin, comme lib/backup.php)
        try { $pc = new PDO('sqlite:' . $tmp, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]); $sealed = mes_cles_sealed_counts($pc)['unreadable']; $f = csec_etat($pc)['fermes']; $fermes = $f['mot'] || $f['feuille']; $pc = null; } catch (Throwable) { $sealed = 0; $fermes = false; }
        $date = substr((string) ($m['created'] ?? ''), 0, 10);
        $gname = mb_substr(trim((string) ($m['genealogy'] ?? '')) ?: i18n_t('Ma généalogie'), 0, 50) . ' — ' . i18n_t('copie du {d}', ['d' => $date]);
        $g = genealogy_action('genealogy_create', ['name' => $gname]); $gid = (string) $g['id']; $gdir = genealogy_dir($gid);
        if (is_file($gdir . '/genealogy.sqlite') || !@rename($tmp, $gdir . '/genealogy.sqlite')) { throw new RuntimeException('Impossible de ranger la base de la nouvelle généalogie.'); }
    } finally { if (is_file($tmp)) { @unlink($tmp); } }
    i3_json_write($gdir . '/.retour-liste.json', ['files' => array_values((array) ($m['files'] ?? []))]);
    $job = ['src' => sr_src_public($src), 'name' => $name, 'gid' => $gid, 'gname' => $gname, 'i' => 0, 'n' => count((array) ($m['files'] ?? [])), 'ok' => 0, 'missing' => [], 'damaged' => [], 'skipped' => [], 'nm' => 0, 'nd' => 0, 'ns' => 0, 'persons' => (int) $v['persons'], 'sealed' => $sealed, 'fermes' => $fermes];
    i3_json_write(sr_restore_path(), $job);
    return sr_restore_public($job, false);
}
function sr_restore_public(array $j, bool $done): array
{
    return ['done' => $done, 'gid' => $j['gid'], 'gname' => $j['gname'], 'i' => $j['i'], 'n' => $j['n'], 'restored' => $j['ok'], 'persons' => $j['persons'],
        'missing' => $j['missing'], 'damaged' => $j['damaged'], 'skipped' => $j['skipped'], 'n_missing' => $j['nm'], 'n_damaged' => $j['nd'], 'n_skipped' => $j['ns'], 'notes' => (array) ($j['notes'] ?? []), 'sealed_unreadable' => (int) ($j['sealed'] ?? 0), 'carnets_fermes' => !empty($j['fermes'])];
}
/** ② les photos et documents, un par un (chaque empreinte vérifiée) ; ce qui manque ou est abîmé est listé, jamais inventé */
function sr_restore_step(array $d): array
{
    @set_time_limit(180);
    if (!function_exists('backup_side_target')) { require_once __DIR__ . '/backup.php'; }
    $job = i3_json_read(sr_restore_path()); if (!$job) { throw new LcndaBadInput(i18n_t('Aucun retour à une copie en cours.')); }
    $src = sr_src($job['src']); $key = (string) ($d['key'] ?? ''); if (trim($key) === '' && $src['kind'] === 'remote') { $key = i3_lan_state()['key']; }
    $K = sr_keys($key); $gdir = genealogy_dir((string) $job['gid']); $files = (array) (i3_json_read($gdir . '/.retour-liste.json')['files'] ?? []);
    $media = $gdir . '/media'; $t0 = microtime(true);
    $note = static function (string $k, string $p) use (&$job): void { $c = ['missing' => 'nm', 'damaged' => 'nd', 'skipped' => 'ns'][$k]; $job[$c]++; if (count($job[$k]) < 300) { $job[$k][] = $p; } };
    for (; $job['i'] < count($files) && microtime(true) - $t0 < SR_STEP; $job['i']++) {
        $f = $files[$job['i']]; $p = (string) ($f['p'] ?? '');
        if (($f['k'] ?? '') === 'common') { // 📦 mis de côté, repris à la fin (lib/sauvegarde_communs.php)
            require_once __DIR__ . '/sauvegarde_communs.php';
            $rel = str_starts_with($p, 'communs/') ? substr($p, 8) : '';
            $b = comm_name_ok($rel) ? sr_src_blob($src, (string) ($f['i'] ?? '')) : null;
            if (!$b) { $note('missing', $p); continue; }
            $dest = $gdir . '/.communs-retour/' . $rel; if (!is_dir(dirname($dest))) { @mkdir(dirname($dest), 0700, true); }
            $fh = @fopen($dest, 'wb'); if (!$fh) { $note('damaged', $p); continue; }
            try { $r = sr_decrypt($K, (string) $f['i'], $b, $fh); } catch (LcndaBadInput $e) { fclose($fh); @unlink($dest); i3_json_write(sr_restore_path(), $job); throw $e; }
            fclose($fh);
            if (!$r || $r['sha'] !== (string) ($f['h'] ?? '') || $r['size'] !== (int) ($f['s'] ?? -1)) { @unlink($dest); $note('damaged', $p); }
            continue;
        }
        $side = ($f['k'] ?? '') === 'side'; $dest = $side ? backup_side_target($p, $gdir) : $media . '/' . $p; // 📦 les annexes vont dans la nouvelle généalogie, jamais dans celle qui est ouverte
        if (!sr_rel_ok($p) || $dest === '') { $note('skipped', $p); continue; }
        if ($side && is_file($dest) && hash_file('sha256', $dest) === (string) ($f['h'] ?? '')) { $job['ok']++; continue; } // un objet 3D (commun à toutes les généalogies) déjà là
        $b = sr_src_blob($src, (string) ($f['i'] ?? '')); if (!$b) { $note('missing', $p); continue; }
        if (!is_dir(dirname($dest))) { @mkdir(dirname($dest), 0775, true); }
        if (is_file($dest)) { if ((int) filesize($dest) === (int) ($f['s'] ?? -1) && hash_file('sha256', $dest) === (string) ($f['h'] ?? '')) { $job['ok']++; } else { $note('skipped', $p); } continue; } // déjà revenu avant une coupure ; sinon jamais écrasé
        $part = $dest . '.retour-part'; $fh = @fopen($part, 'wb'); if (!$fh) { $note('damaged', $p); continue; }
        try { $r = sr_decrypt($K, (string) $f['i'], $b, $fh); } catch (LcndaBadInput $e) { fclose($fh); @unlink($part); i3_json_write(sr_restore_path(), $job); throw $e; } // disque plein, autre ordinateur parti : on reprendra à ce fichier
        fclose($fh);
        if (!$r || $r['sha'] !== (string) ($f['h'] ?? '') || $r['size'] !== (int) ($f['s'] ?? -1)) { @unlink($part); $note('damaged', $p); continue; }
        rename($part, $dest); $job['ok']++;
    }
    $done = $job['i'] >= count($files);
    if ($done && is_dir($gdir . '/.communs-retour')) {
        require_once __DIR__ . '/sauvegarde_communs.php';
        try { $job['notes'] = comm_restore($gdir . '/.communs-retour', $gdir); } catch (Throwable $e) { $job['notes'] = [$e->getMessage()]; }
        comm_tmp_drop($gdir . '/.communs-retour');
    }
    if ($done) { @unlink($gdir . '/.retour-liste.json'); @unlink(sr_restore_path()); } else { i3_json_write(sr_restore_path(), $job); }
    return sr_restore_public($job, $done);
}
/** 💾 l'ordinateur qui a reçu : une copie (ses blocs, toujours chiffrés) vers un dossier, par exemple une clé USB */
function sr_export_step(array $d): array
{
    @set_time_limit(180); require_once __DIR__ . '/sauvegarde_auto.php';
    $job = i3_json_read(sr_export_path());
    if (!empty($d['start'])) {
        $src = sr_src(['source' => 'local', 'device' => (string) ($d['device'] ?? '')]); $name = (string) ($d['name'] ?? '');
        if (!preg_match(SR_NAME_RE, $name) || !is_file($src['root'] . '/copies/' . $name . '.ids')) { throw new LcndaBadInput(i18n_t('Copie introuvable.')); }
        $to = realpath(trim((string) ($d['dir'] ?? '')));
        if (!$to || !is_dir($to) || !is_writable($to)) { throw new LcndaBadInput(i18n_t('Ce dossier n’existe pas ou ne peut pas être écrit.')); }
        $rx = realpath(i3_rx_dir()); if ($rx && str_starts_with($to . '/', $rx . '/')) { throw new LcndaBadInput(i18n_t('Choisis un autre dossier (une clé USB, par exemple).')); }
        $dest = $to . '/LCNDA-sauvegarde-' . $name;
        foreach (['', '/copies', '/blobs'] as $sub) { if (!is_dir($dest . $sub) && !@mkdir($dest . $sub, 0775, true) && !is_dir($dest . $sub)) { throw new LcndaBadInput(i18n_t('Ce dossier n’existe pas ou ne peut pas être écrit.')); } }
        file_put_contents($dest . '/' . SR_MARKER, json_encode(['format' => 'lcnda-sauvegarde-reseau', 'v' => 1, 'copie' => $name, 'lisez-moi' => 'Copie chiffrée du Carnet numérique des ancêtres (LCNDA). Pour revenir à cette copie : Réglages → Sauvegarde vers un autre ordinateur → Revenir à une copie → Depuis un dossier, puis la clé de secours.'], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        foreach (['.ids', '.json'] as $x) { if (!@copy($src['root'] . '/copies/' . $name . $x, $dest . '/copies/' . $name . $x)) { throw new LcndaBadInput(i18n_t('Ce dossier n’existe pas ou ne peut pas être écrit.')); } }
        $job = ['root' => $src['root'], 'dest' => $dest, 'name' => $name, 'i' => 0, 'n' => count(array_unique(sr_ids_read($src['root'] . '/copies/' . $name . '.ids')))];
    }
    if (!$job) { throw new LcndaBadInput(i18n_t('Aucune copie en cours vers un dossier.')); }
    $ids = array_values(array_unique(sr_ids_read($job['root'] . '/copies/' . $job['name'] . '.ids'))); $t0 = microtime(true);
    for (; $job['i'] < count($ids) && microtime(true) - $t0 < SR_STEP; $job['i']++) {
        $a = sr_blob_path($job['root'], $ids[$job['i']]); $b = sr_blob_path($job['dest'], $ids[$job['i']]);
        if (!is_file($a)) { $job['missing'] = (int) ($job['missing'] ?? 0) + 1; continue; } // la copie reçue n'est pas entière : dit à la fin, jamais en silence
        if (is_file($b) && filesize($b) === filesize($a)) { continue; }
        if (!is_dir(dirname($b))) { @mkdir(dirname($b), 0775, true); }
        $wrote = @copy($a, $b . '.tmp'); if ($wrote) { sa_sync($b . '.tmp'); } // vraiment sur la clé avant d'avancer
        if (!$wrote || !@rename($b . '.tmp', $b)) { @unlink($b . '.tmp'); throw new LcndaBadInput(i18n_t('Plus de place dans ce dossier, ou il a été retiré.')); }
    }
    $done = $job['i'] >= count($ids);
    if ($done) { @unlink(sr_export_path()); } else { i3_json_write(sr_export_path(), $job); }
    return ['done' => $done, 'i' => $job['i'], 'n' => count($ids), 'dest' => $job['dest'], 'missing' => (int) ($job['missing'] ?? 0)];
}
