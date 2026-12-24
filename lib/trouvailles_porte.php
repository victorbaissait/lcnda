<?php
declare(strict_types=1);

/**
 * 🔗 Le lien avec une app d’IA de cet ordinateur (Claude Desktop… ; Listes › Ranger ce qu’on a trouvé › Des trouvailles › Sans rien
 * copier) : la porte. Lu par router.php AVANT le secret de l’app, et par lien-ia.php : pas de base, pas de séance, rien d’autre que
 * vérifier une signature.
 *  - Éteint au départ : sans SHARED_DATA_DIR/trouvailles-lien/reglage.json allumé, la porte n’existe pas (même « Refusé » qu’avant).
 *  - UNE seule adresse, /lien-ia.php, en POST. Le jeton (256 bits, montré une seule fois) ne voyage jamais : chaque demande est signée
 *    avec lui (HMAC-SHA256 de l’heure, d’un nombre tiré au sort et du contenu), valable deux minutes, et une seule fois.
 *  - Une page web ne peut pas entrer : un navigateur ajoute toujours « Origin », refusé ici. Un appareil du wifi non plus.
 * Le reste (quoi lire, quoi déposer) : lib/trouvailles_lien.php. Le programme que l’app d’IA lance : electron/lien-ia.js.
 */

const TRVL_SKEW = 120;      // secondes
const TRVL_MAX = 1500000;   // octets, une demande

function trvl_dir(): string { return SHARED_DATA_DIR . '/trouvailles-lien'; }

function trvl_read(): array
{
    $f = trvl_dir() . '/reglage.json'; $j = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    return is_array($j) ? $j : [];
}

/** la demande est-elle signée ? En-tête X-LCNDA-Lien : 1.<heure>.<nombre tiré au sort>.<signature>. Rend le nombre tiré au sort, ou ''. */
function trvl_signed(): string
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    $memo = ''; $len = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || isset($_SERVER['HTTP_ORIGIN']) || isset($_SERVER['HTTP_X_CARNET_GATE']) || isset($_SERVER['HTTP_X_CARNET_DEVICE']) || $len < 2 || $len > TRVL_MAX) { return ''; }
    if (!in_array((string) ($_SERVER['REMOTE_ADDR'] ?? ''), ['127.0.0.1', '::1', '::ffff:127.0.0.1'], true)) { return ''; }
    if (!preg_match('/^1\.(\d{10})\.([a-f0-9]{32})\.([a-f0-9]{64})$/', (string) ($_SERVER['HTTP_X_LCNDA_LIEN'] ?? ''), $m) || abs(time() - (int) $m[1]) > TRVL_SKEW) { return ''; }
    $c = trvl_read(); $key = is_string($c['cle'] ?? null) ? $c['cle'] : '';
    if (empty($c['on']) || !preg_match('/^[a-f0-9]{64}$/', $key)) { return ''; }
    $body = (string) file_get_contents('php://input', false, null, 0, TRVL_MAX + 1);
    if (hash_equals(hash_hmac('sha256', $m[1] . '.' . $m[2] . '.' . hash('sha256', $body), $key), $m[3])) { $memo = $m[2]; }
    return $memo;
}
