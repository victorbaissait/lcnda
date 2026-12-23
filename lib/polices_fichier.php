<?php
declare(strict_types=1);

/**
 * 📥 Polices importées depuis un FICHIER (.ttf, .otf, .woff, .woff2) : le magasin du sélecteur de police commun
 * (assets/js/app-fonts.js, « Mes polices importées », clés « file:<id> »).
 *
 *  - Rangées sur le disque, communes à toutes les généalogies (comme les réglages de police de l'app) :
 *    SHARED_DATA_DIR/polices/<id>.<ext>, et la liste dans SHARED_DATA_DIR/polices/index.json.
 *    <id> : 24 chiffres hexadécimaux tirés au hasard (jamais le nom du fichier envoyé : aucun chemin ne vient de dehors).
 *  - Vérifiées ici aussi (la page vérifie déjà) : extension, taille (≤ 10 Mo chacune, ≤ 100 Mo et 60 polices en tout),
 *    premiers octets (00010000, OTTO, true, wOFF, wOF2) et extension qui va avec. Rien n'est jamais exécuté : le fichier est
 *    gardé tel quel et rendu comme une police (Content-Type font/…, X-Content-Type-Options: nosniff).
 *  - 🗑 Supprimer : la police est mise de côté (deleted) un jour, pour « ↶ Annuler » (polices_fichier_restore).
 *  - ✎ Renommer : l'ancien nom reste un « alias » (les outils qui ont gardé le NOM de la police l'affichent toujours).
 *  - Mode consultation, appareil invité (lecture seule) : rien ne s'importe, ne se renomme ni ne se supprime (kiosk_guard et
 *    lan_guest_route refusent déjà toute écriture ; la liste dit « readonly » pour que la page désactive le bouton).
 *
 * Actions (api.php) : GET polices_fichier_list, GET polices_fichier_file&id=…, POST polices_fichier_add (multipart : file, name),
 *   POST polices_fichier_rename {id, name}, POST polices_fichier_delete {id}, POST polices_fichier_restore {id}.
 */

const PF_MAX_BYTES = 10 * 1024 * 1024;
const PF_MAX_TOTAL = 100 * 1024 * 1024;
const PF_MAX_COUNT = 60;
const PF_TYPES = ['ttf' => 'font/ttf', 'otf' => 'font/otf', 'woff' => 'font/woff', 'woff2' => 'font/woff2'];
const PF_TRASH_SECONDS = 86400;

function pf_dir(): string
{
    return SHARED_DATA_DIR . '/polices';
}

function pf_id_ok(string $id): bool
{
    return (bool) preg_match('/^[a-f0-9]{24}$/', $id);
}

/** Le nom d'une police, nettoyé comme LCNDA_FONTS.clean (ni guillemets, ni < > \ ; { }, ni caractères de contrôle ; 80 au plus). */
function pf_clean_name(mixed $name): string
{
    $n = is_string($name) ? $name : '';
    if (!mb_check_encoding($n, 'UTF-8')) { $n = mb_convert_encoding($n, 'UTF-8', 'UTF-8'); }
    $n = (string) preg_replace('/["\'<>\\\\;{}\p{Cc}\p{Cf}]/u', '', $n);
    $n = trim((string) preg_replace('/\s+/u', ' ', $n));
    return mb_substr($n, 0, 80);
}

/** Les premiers octets d'une police → son format ('ttf' pour 00010000 et « true », 'otf', 'woff', 'woff2'), ou '' */
function pf_sniff(string $head): string
{
    $m = substr($head, 0, 4);
    return match ($m) {
        "\x00\x01\x00\x00", 'true' => 'ttf',
        'OTTO' => 'otf',
        'wOFF' => 'woff',
        'wOF2' => 'woff2',
        default => '',
    };
}

function pf_read_index(): array
{
    $f = pf_dir() . '/index.json';
    $raw = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    $out = [];
    foreach ((is_array($raw) ? (array) ($raw['fonts'] ?? []) : []) as $x) {
        if (!is_array($x) || !pf_id_ok((string) ($x['id'] ?? '')) || !isset(PF_TYPES[(string) ($x['ext'] ?? '')])) { continue; }
        $name = pf_clean_name($x['name'] ?? '');
        if ($name === '') { continue; }
        $aliases = array_values(array_filter(array_map('pf_clean_name', (array) ($x['aliases'] ?? [])), static fn($a) => $a !== '' && $a !== $name));
        $out[] = ['id' => (string) $x['id'], 'name' => $name, 'ext' => (string) $x['ext'], 'size' => (int) ($x['size'] ?? 0),
            'added' => (string) ($x['added'] ?? ''), 'aliases' => array_slice($aliases, 0, 10), 'deleted' => (int) ($x['deleted'] ?? 0)];
    }
    return $out;
}

function pf_write_index(array $fonts): void
{
    $dir = pf_dir();
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
        throw new RuntimeException('Impossible de créer le dossier des polices (dossier des données en lecture seule ?).');
    }
    $tmp = $dir . '/index.json.' . bin2hex(random_bytes(4)) . '.tmp';
    $json = json_encode(['version' => 1, 'fonts' => array_values($fonts)], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if ($json === false || file_put_contents($tmp, $json, LOCK_EX) === false || !@rename($tmp, $dir . '/index.json')) {
        @unlink($tmp);
        throw new RuntimeException('Impossible d’enregistrer la liste des polices (dossier des données en lecture seule ?).');
    }
}

/** Les polices mises de côté depuis plus d'un jour : effacées pour de bon. */
function pf_purge(array $fonts): array
{
    $now = time();
    return array_values(array_filter($fonts, static function (array $f) use ($now): bool {
        if ($f['deleted'] && $now - $f['deleted'] > PF_TRASH_SECONDS) { @unlink(pf_dir() . '/' . $f['id'] . '.' . $f['ext']); return false; }
        return true;
    }));
}

function pf_public(array $f): array
{
    return ['id' => $f['id'], 'name' => $f['name'], 'ext' => $f['ext'], 'size' => $f['size'], 'aliases' => $f['aliases']];
}

/** Un nom pas encore pris par une autre police importée (« Nom (2) » sinon). */
function pf_unique_name(array $fonts, string $name, string $exceptId = ''): string
{
    $taken = [];
    foreach ($fonts as $f) { if (!$f['deleted'] && $f['id'] !== $exceptId) { $taken[mb_strtolower($f['name'])] = true; } }
    $n = $name; $i = 2;
    while (isset($taken[mb_strtolower($n)])) { $n = mb_substr($name, 0, 74) . ' (' . $i++ . ')'; }
    return $n;
}

function pf_find(array $fonts, string $id): int
{
    foreach ($fonts as $i => $f) { if ($f['id'] === $id) { return $i; } }
    return -1;
}

/** Vérifie un fichier envoyé ; rend [ext, taille]. Les messages disent quoi faire. */
function pf_check_upload(?array $file): array
{
    if (!$file || !isset($file['error'])) { throw new RuntimeException('Aucun fichier de police reçu : choisis-le à nouveau.'); }
    $name = (string) ($file['name'] ?? '');
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if (!isset(PF_TYPES[$ext])) { throw new RuntimeException('Ce fichier n’est pas une police : choisis un fichier .ttf, .otf, .woff ou .woff2.'); }
    if ((int) $file['error'] === UPLOAD_ERR_INI_SIZE || (int) $file['error'] === UPLOAD_ERR_FORM_SIZE) {
        throw new RuntimeException('Ce fichier de police est trop gros (10 Mo au plus).');
    }
    if ((int) $file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file((string) ($file['tmp_name'] ?? ''))) {
        throw new RuntimeException('Le fichier de police n’a pas pu être reçu : réessaie.');
    }
    $size = (int) filesize((string) $file['tmp_name']);
    if ($size > PF_MAX_BYTES) { throw new RuntimeException('Ce fichier de police est trop gros (10 Mo au plus).'); }
    if ($size < 12) { throw new RuntimeException('Ce fichier n’est pas une police valable (il est vide ou abîmé).'); }
    $h = fopen((string) $file['tmp_name'], 'rb');
    $head = $h ? (string) fread($h, 12) : '';
    if ($h) { fclose($h); }
    $kind = pf_sniff($head);
    if ($kind === '') { throw new RuntimeException('Ce fichier n’est pas une police valable : son contenu ne correspond pas à un fichier .ttf, .otf, .woff ou .woff2.'); }
    $okExt = match ($kind) { 'ttf', 'otf' => ['ttf', 'otf'], default => [$kind] };
    if (!in_array($ext, $okExt, true)) { throw new RuntimeException('Le contenu de ce fichier ne correspond pas à son extension : renomme-le avec la bonne extension (.ttf, .otf, .woff ou .woff2).'); }
    if ($kind === 'ttf' || $kind === 'otf') {
        $tables = unpack('n', substr($head, 4, 2))[1] ?? 0;
        if ($tables < 1 || $tables > 512 || $size < 12 + 16 * $tables) { throw new RuntimeException('Ce fichier n’est pas une police valable (il est vide ou abîmé).'); }
    }
    return [$ext, $size];
}

function polices_fichier_api(string $action, bool $isWrite, array $payload): never
{
    try {
        pf_dispatch($action, $isWrite, $payload);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 422); // un fichier refusé : le message dit pourquoi
    }
}

function pf_dispatch(string $action, bool $isWrite, array $payload): never
{
    $fonts = pf_read_index();
    $id = (string) ($isWrite ? ($payload['id'] ?? '') : ($_GET['id'] ?? ''));

    if (!$isWrite && $action === 'polices_fichier_list') {
        $ro = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
        json_response(['fonts' => array_map('pf_public', array_values(array_filter($fonts, static fn($f) => !$f['deleted']))), 'readonly' => $ro,
            'max_bytes' => PF_MAX_BYTES, 'max_total' => PF_MAX_TOTAL, 'max_count' => PF_MAX_COUNT]);
    }
    if (!$isWrite && $action === 'polices_fichier_file') {
        $i = pf_id_ok($id) ? pf_find($fonts, $id) : -1;
        $path = $i >= 0 ? pf_dir() . '/' . $fonts[$i]['id'] . '.' . $fonts[$i]['ext'] : '';
        if ($i < 0 || !is_file($path)) { json_response(['error' => 'Police introuvable.'], 404); }
        $f = $fonts[$i];
        while (ob_get_level() > 0) { ob_end_clean(); }
        header_remove('Pragma'); header_remove('Expires');
        header('Content-Type: ' . PF_TYPES[$f['ext']]);
        header('X-Content-Type-Options: nosniff');
        header('Content-Security-Policy: default-src \'none\'; sandbox');
        header('Cross-Origin-Resource-Policy: same-origin');
        header('Content-Disposition: inline; filename="police.' . $f['ext'] . '"');
        header('Cache-Control: private, max-age=31536000, immutable'); // le contenu d'un <id> ne change jamais (renommer ne touche pas au fichier)
        header('Content-Length: ' . (string) filesize($path));
        readfile($path);
        exit;
    }
    if (!$isWrite) { json_response(['error' => 'Action inconnue.'], 400); }

    if ($action === 'polices_fichier_add') {
        [$ext, $size] = pf_check_upload($_FILES['file'] ?? null);
        $fonts = pf_purge($fonts);
        $live = array_values(array_filter($fonts, static fn($f) => !$f['deleted']));
        if (count($live) >= PF_MAX_COUNT) { throw new RuntimeException('Trop de polices importées (60 au plus) : supprime celles qui ne servent plus.'); }
        if (array_sum(array_column($fonts, 'size')) + $size > PF_MAX_TOTAL) { throw new RuntimeException('Les polices importées prennent déjà trop de place (100 Mo au plus) : supprime celles qui ne servent plus.'); }
        $name = pf_clean_name($payload['name'] ?? '');
        if ($name === '') { $name = pf_clean_name(pathinfo((string) ($_FILES['file']['name'] ?? ''), PATHINFO_FILENAME)); }
        if ($name === '') { $name = 'Police importée'; }
        $name = pf_unique_name($fonts, $name);
        $dir = pf_dir();
        if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) { throw new RuntimeException('Impossible de créer le dossier des polices (dossier des données en lecture seule ?).'); }
        $newId = bin2hex(random_bytes(12));
        $dest = $dir . '/' . $newId . '.' . $ext;
        require_once __DIR__ . '/fichier_recu.php';
        if (!received_file_keep((string) $_FILES['file']['tmp_name'], $dest)) { throw new RuntimeException('Impossible d’enregistrer la police (dossier des données en lecture seule ?).'); }
        @chmod($dest, 0644);
        $f = ['id' => $newId, 'name' => $name, 'ext' => $ext, 'size' => $size, 'added' => date('c'), 'aliases' => [], 'deleted' => 0];
        $fonts[] = $f;
        try { pf_write_index($fonts); } catch (Throwable $e) { @unlink($dest); throw $e; }
        json_response(['ok' => true, 'font' => pf_public($f)]);
    }

    $i = pf_id_ok($id) ? pf_find($fonts, $id) : -1;
    if ($i < 0) { throw new RuntimeException('Police introuvable.'); }
    if ($action === 'polices_fichier_rename') {
        if ($fonts[$i]['deleted']) { throw new RuntimeException('Police introuvable.'); }
        $name = pf_clean_name($payload['name'] ?? '');
        if ($name === '') { throw new RuntimeException('Donne un nom à la police.'); }
        $name = pf_unique_name($fonts, $name, $id);
        $old = $fonts[$i]['name'];
        if ($old !== $name) { $fonts[$i]['aliases'] = array_slice(array_values(array_unique(array_filter([$old, ...$fonts[$i]['aliases']], static fn($a) => $a !== $name))), 0, 10); }
        $fonts[$i]['name'] = $name;
        pf_write_index($fonts);
        json_response(['ok' => true, 'font' => pf_public($fonts[$i]), 'old' => $old]);
    }
    if ($action === 'polices_fichier_delete') {
        if (!$fonts[$i]['deleted']) { $fonts[$i]['deleted'] = time(); }
        pf_write_index(pf_purge($fonts));
        json_response(['ok' => true, 'id' => $id]);
    }
    if ($action === 'polices_fichier_restore') {
        if (!is_file(pf_dir() . '/' . $fonts[$i]['id'] . '.' . $fonts[$i]['ext'])) { throw new RuntimeException('Police introuvable.'); }
        $already = !$fonts[$i]['deleted'];
        $fonts[$i]['deleted'] = 0;
        $fonts[$i]['name'] = pf_unique_name($fonts, $fonts[$i]['name'], $id);
        pf_write_index($fonts);
        json_response(['ok' => true, 'font' => pf_public($fonts[$i]), 'already' => $already]);
    }
    json_response(['error' => 'Action inconnue.'], 400);
}
