<?php
declare(strict_types=1);

/*
 * 🧩 Sortes de champs « 🖼️ Médias » (34 à 38) : valeurs nettoyées côté serveur (le pendant de assets/js/heritage-champs-medias.js ;
 * registre : lib/champs_plus.php). Les fichiers arrivent tous par upload.php (jeton, consultation et invités refusés, formats et
 * tailles contrôlés) ; le champ ne garde que le numéro du média, relu ici dans la table media (nom de fichier, titre, sorte).
 *   34 mediapick (un média déjà dans l'app) · 35 annoimg (une image + des zones nommées) · 36 voice (un son enregistré au micro)
 *   37 drawing (un dessin / une signature, image PNG) · 38 file (un fichier : PDF, image, son, vidéo, tableur .xlsx/.ods/.csv — ce qu'accepte upload.php)
 */

/** un média de l'app, relu dans la base : ['id', 'f' (fichier), 't' (titre), 'mt' (sorte)] ; null s'il n'existe pas ou n'est pas d'une sorte permise */
function champs_plus_media_ref(PDO $pdo, mixed $v, array $types = []): ?array
{
    $id = is_array($v) ? (int) ($v['id'] ?? 0) : (is_scalar($v) ? (int) $v : 0);
    if ($id <= 0) { return null; }
    $s = $pdo->prepare('SELECT id, title, media_type, filename FROM media WHERE id=?'); $s->execute([$id]);
    $m = $s->fetch(PDO::FETCH_ASSOC);
    if (!$m || (string) $m['filename'] === '') { return null; }
    $mt = (string) $m['media_type'];
    if ($types && !in_array($mt, $types, true)) { return null; }
    return ['id' => (int) $m['id'], 'f' => (string) $m['filename'], 't' => mb_substr(trim((string) $m['title']), 0, 200), 'mt' => $mt];
}

// 📊 'table' : tableurs .xlsx, .ods, .csv (lib/tableurs.php : contrôlés par upload.php, servis en téléchargement seulement) ; réglage rangé sous « only »
const CHAMPS_PLUS_ACCEPT = ['' => [], 'image' => ['image'], 'audio' => ['audio'], 'video' => ['video'], 'pdf' => ['pdf', 'document'], 'table' => ['table']];
$cp_accept = static fn(array $f): string => is_string($f['only'] ?? null) && array_key_exists($f['only'], CHAMPS_PLUS_ACCEPT) ? $f['only'] : '';
$cp_ref = static fn(array $f, mixed $v, PDO $pdo, array $types): array => champs_plus_media_ref($pdo, $v, $types) ?? [];
$cp_pct = static fn(mixed $v): float => round(max(0.0, min(100.0, champs_plus_num($v) ?? 0.0)), 3);
$cp_title = static fn(array $f, mixed $v): string => is_array($v) && !empty($v['id']) ? (string) (($v['t'] ?? '') !== '' ? $v['t'] : ($v['f'] ?? '')) : '';

champs_plus_register('mediapick', [
    'field' => static fn(array $f): array => ['only' => $cp_accept($f)],
    'value' => static fn(array $f, mixed $v, PDO $pdo): array => $cp_ref($f, $v, $pdo, CHAMPS_PLUS_ACCEPT[$cp_accept($f)]),
    'text' => $cp_title,
]);
champs_plus_register('annoimg', [
    'value' => static function (array $f, mixed $v, PDO $pdo) use ($cp_ref, $cp_pct): array {
        $m = $cp_ref($f, $v, $pdo, ['image']); if (!$m) { return []; }
        $zones = [];
        foreach (is_array($v) && is_array($v['zones'] ?? null) ? array_slice($v['zones'], 0, 60) : [] as $z) {
            if (!is_array($z)) { continue; }
            $one = ['x' => $cp_pct($z['x'] ?? 0), 'y' => $cp_pct($z['y'] ?? 0), 'w' => $cp_pct($z['w'] ?? 0), 'h' => $cp_pct($z['h'] ?? 0), 'n' => champs_plus_txt($z['n'] ?? '', 80)];
            $one['w'] = min($one['w'], 100 - $one['x']); $one['h'] = min($one['h'], 100 - $one['y']);
            if ($one['w'] < 0.5 || $one['h'] < 0.5) { continue; }
            $zones[] = $one; if (count($zones) >= 50) { break; }
        }
        return $m + ['zones' => $zones];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) && !empty($v['id']) ? trim(($v['t'] ?? '') . ' : ' . implode(', ', array_map(static fn($z, $i) => ($i + 1) . '. ' . ($z['n'] ?? ''), $v['zones'] ?? [], array_keys($v['zones'] ?? []))), ' :') : '',
]);
champs_plus_register('voice', [
    'value' => static function (array $f, mixed $v, PDO $pdo) use ($cp_ref): array { $m = $cp_ref($f, $v, $pdo, ['audio', 'video']); return $m ? $m + ['dur' => max(0, min(36000, (int) (champs_plus_num(is_array($v) ? ($v['dur'] ?? 0) : 0) ?? 0)))] : []; },
    'text' => $cp_title,
]);
champs_plus_register('drawing', [
    'field' => static fn(array $f): array => ['mode' => ($f['mode'] ?? '') === 'sign' ? 'sign' : 'draw'],
    'value' => static fn(array $f, mixed $v, PDO $pdo): array => $cp_ref($f, $v, $pdo, ['image']),
    'text' => $cp_title,
]);
champs_plus_register('file', [
    'field' => static fn(array $f): array => ['only' => $cp_accept($f)],
    'value' => static fn(array $f, mixed $v, PDO $pdo): array => $cp_ref($f, $v, $pdo, CHAMPS_PLUS_ACCEPT[$cp_accept($f)]),
    'text' => $cp_title,
    // 🔒 consultation / invités : un fichier relié à une personne vivante ou à une fiche confidentielle n'est pas montré (comme les autres médias)
    'load' => static function (array $f, mixed $v, PDO $pdo): mixed {
        $id = is_array($v) ? (int) ($v['id'] ?? 0) : 0;
        if ($id <= 0 || !(function_exists('kiosk_state') && !empty(kiosk_state()['on']))) { return $v; }
        if (!function_exists('ep_media_private')) { require_once __DIR__ . '/enquete_photo.php'; }
        return empty(ep_media_private($pdo, [$id])[$id]) ? $v : [];
    },
]);
unset($cp_accept, $cp_ref, $cp_pct, $cp_title);
if (function_exists('cpc_extend_media')) { cpc_extend_media(); } // 🧩 réglages en plus : voix + transcription minutée, PDF à une page, diaporama (lib/champs_plus_c.php)
