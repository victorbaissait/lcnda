<?php
declare(strict_types=1);

/**
 * 🗑 « Supprimer la base (gardée 30 jours) » : la base (et son journal) est rangée dans DATA_DIR/bases-de-cote/<id>/, d'où elle ne peut
 * pas être ouverte comme base active. Elle se remet (« ↶ La remettre ») ou s'efface (« 🗑 Effacer maintenant »). Au bout de 30 jours, elle
 * est effacée par un POST fait au démarrage suivant de l'app (jamais par une lecture). Les médias ne sont pas touchés.
 */

const BDC_DAYS = 30;
const BDC_SIDECARS = ['', '-wal', '-shm', '-journal'];

function bdc_dir(string $data = DATA_DIR): string { return $data . '/bases-de-cote'; }

/** Une base mise de côté : sa fiche et son dossier, ou null (identifiant forgé, fiche illisible). */
function bdc_read(string $id, string $data = DATA_DIR): ?array
{
    if (!preg_match('/^\d{8}-\d{6}-[a-f0-9]{4}$/', $id)) { return null; }
    $dir = bdc_dir($data) . '/' . $id;
    $j = is_file($dir . '/info.json') ? json_decode((string) @file_get_contents($dir . '/info.json'), true) : null;
    if (!is_array($j) || !preg_match('#^data/(bases/)?[A-Za-z0-9._ -]+\.(sqlite|db)$#iD', (string) ($j['key'] ?? ''))) { return null; }
    return ['id' => $id, 'dir' => $dir, 'key' => (string) $j['key'], 'moved_at' => (int) ($j['moved_at'] ?? 0), 'file' => $dir . '/' . basename((string) $j['key'])];
}

/** La liste, la plus récente d'abord. */
function bdc_list(): array
{
    $out = [];
    foreach (is_dir(bdc_dir()) ? scandir(bdc_dir()) : [] as $id) {
        $b = bdc_read($id);
        if (!$b || !is_file($b['file'])) { continue; }
        $size = 0;
        foreach (BDC_SIDECARS as $x) { $size += is_file($b['file'] . $x) ? (int) filesize($b['file'] . $x) : 0; }
        $out[] = ['id' => $id, 'key' => $b['key'], 'name' => basename($b['key']), 'size' => $size, 'moved_at' => date('c', $b['moved_at']),
            'days_left' => max(0, (int) ceil(($b['moved_at'] + BDC_DAYS * 86400 - time()) / 86400))];
    }
    usort($out, static fn($a, $b) => strcmp($b['id'], $a['id']));
    return $out;
}

/** Ce que le dossier contient, puis le dossier (seulement un dossier de « bases-de-cote » reconnu). */
function bdc_drop(array $b): void
{
    foreach (scandir($b['dir']) ?: [] as $n) {
        if (is_file($b['dir'] . '/' . $n) && !@unlink($b['dir'] . '/' . $n)) { throw new RuntimeException('Impossible de supprimer ' . $b['dir'] . '/' . $n); }
    }
    @rmdir($b['dir']);
}

/** Met la base de côté : tout ou rien (un fichier qui ne bouge pas : les autres reviennent à leur place). */
function bdc_move_aside(string $key, string $path): array
{
    $id = date('Ymd-His') . '-' . bin2hex(random_bytes(2));
    $dir = bdc_dir() . '/' . $id;
    $full = 'La base n’a pas pu être mise de côté (place manquante sur le disque, ou fichier tenu par un autre programme). Elle n’a pas bougé.';
    $noRoom = ['ok' => false, 'no_room' => true, 'error' => 'La base ne peut pas être mise de côté : il n’y a plus de place sur le disque. Elle n’a pas bougé.'];
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) { return $noRoom; }
    $info = json_encode(['key' => $key, 'moved_at' => time()], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (@file_put_contents($dir . '/info.json', $info) !== strlen((string) $info)) { @unlink($dir . '/info.json'); @rmdir($dir); return $noRoom; }
    $moved = [];
    foreach (BDC_SIDECARS as $x) {
        if (!is_file($path . $x)) { continue; }
        $to = $dir . '/' . basename($key) . $x;
        if (!@rename($path . $x, $to)) {
            foreach ($moved as $from => $there) { @rename($there, $from); }
            @unlink($dir . '/info.json'); @rmdir($dir);
            throw new LcndaBadInput($full);
        }
        $moved[$path . $x] = $to;
    }
    return ['ok' => true, 'id' => $id, 'deleted' => $key, 'days' => BDC_DAYS];
}

/** Effacée tout de suite, sans passer de côté : seulement proposé quand la mise de côté est impossible (disque plein). */
function bdc_delete_now(string $key, string $path): array
{
    foreach (BDC_SIDECARS as $x) {
        if (is_file($path . $x) && !@unlink($path . $x)) { throw new LcndaBadInput('Impossible de supprimer ce fichier.'); }
    }
    return ['ok' => true, 'deleted' => $key, 'forever' => true];
}

/** ↶ La remettre : à sa place, ou sous un autre nom si une base porte le sien (jamais par-dessus). */
function bdc_put_back(string $id): array
{
    $b = bdc_read($id);
    if (!$b || !is_file($b['file'])) { throw new LcndaBadInput('Cette base n’est plus là.'); }
    $key = $b['key'];
    $ext = pathinfo($key, PATHINFO_EXTENSION);
    $stem = substr($key, 0, -strlen($ext) - 1);
    $taken = static fn(string $k): bool => (bool) array_filter(BDC_SIDECARS, static fn($x) => file_exists(DATA_DIR . '/' . substr($k, 5) . $x));
    for ($i = 2; $taken($key); $i++) { $key = $stem . '-' . $i . '.' . $ext; }
    $path = DATA_DIR . '/' . substr($key, 5);
    if (!is_dir(dirname($path))) { @mkdir(dirname($path), 0775, true); }
    $moved = [];
    foreach (BDC_SIDECARS as $x) {
        if (!is_file($b['file'] . $x)) { continue; }
        if (!@rename($b['file'] . $x, $path . $x)) {
            foreach ($moved as $from => $there) { @rename($there, $from); }
            throw new LcndaBadInput('La base n’a pas pu être remise : elle reste de côté.');
        }
        $moved[$b['file'] . $x] = $path . $x;
    }
    bdc_drop($b);
    return ['ok' => true, 'key' => $key, 'name' => basename($key)];
}

function bdc_erase(string $id): array
{
    $b = bdc_read($id);
    if (!$b) { throw new LcndaBadInput('Cette base n’est plus là.'); }
    bdc_drop($b);
    return ['ok' => true, 'id' => $id];
}

/** Au démarrage : efface les bases mises de côté depuis plus de 30 jours (toutes les généalogies). */
function bdc_purge(): array
{
    $n = 0;
    foreach (bdc_expired() as $b) {
        try { bdc_drop($b); $n++; } catch (Throwable) {}
    }
    foreach (bdc_restes_meteo() as $f) { if (@unlink($f)) { $n++; } }
    return ['ok' => true, 'erased' => $n];
}

/** Les paquets météo supprimés ou remplacés (jusqu'à 2,3 Go chacun), gardés un jour pour « ↶ Annuler », et les restes d'une installation coupée. */
function bdc_restes_meteo(): array
{
    $l = [];
    foreach (['prev', 'removed', '*.tmp'] as $x) { $l = array_merge($l, glob(SHARED_DATA_DIR . "/meteo/meteo-*.sqlite.$x") ?: []); }
    return array_values(array_filter($l, fn(string $f): bool => (int) @filemtime($f) < time() - 86400));
}

/** Les bases mises de côté qui ont dépassé leurs 30 jours : une lecture, pour n’envoyer « databases_purge » que s’il y a à effacer. */
function bdc_expired(): array
{
    $out = [];
    $datas = array_merge([SHARED_DATA_DIR], glob(SHARED_DATA_DIR . '/genealogies/*', GLOB_ONLYDIR) ?: []);
    foreach ($datas as $data) {
        foreach (is_dir(bdc_dir($data)) ? scandir(bdc_dir($data)) : [] as $id) {
            $b = bdc_read($id, $data);
            if ($b && $b['moved_at'] > 0 && time() - $b['moved_at'] >= BDC_DAYS * 86400) { $out[] = $b; }
        }
    }
    return $out;
}
