<?php
declare(strict_types=1);

/**
 * 🖧 Plusieurs ordinateurs (maquette docs/design/plusieurs-ordinateurs.html) : ce que PHP sait d'un appareil invité.
 * La porte du wifi (electron/lan-gate.js) a déjà vérifié le jeton de l'appareil, son adresse (privée, même réseau), le nom
 * d'hôte et l'origine ; elle présente à PHP le nom 127.0.0.1, ajoute le secret de l'app et signe l'appareil avec un second
 * secret (GENEALOGY_GATE_SECRET, en-tête x-carnet-gate). Sans ce second secret, l'en-tête x-carnet-device est ignoré : une
 * demande sans lui est celle de la fenêtre de l'ordinateur principal.
 *
 * Ici, pour un appareil invité (router.php, avant tout le reste) :
 *  - 👁 lecture seule : toute écriture est refusée, sauf ouvrir / verrouiller sa propre séance (mot de passe de la
 *    généalogie, lib/verrou.php) et les réglages d'affichage, gardés pour la séance seulement (comme le mode consultation :
 *    kiosk_state() est « allumé » pour lui, donc kiosk_blocks() s'applique aussi aux lectures : exports, base) ;
 *  - réservé à l'ordinateur principal : changer de généalogie, le mot de passe, les sauvegardes et restaurations, les
 *    réglages globaux, l'archive d'installation (telecharger.php), les envois (upload.php), le registre ;
 *  - 🔐 réglage conseillé « mot de passe obligatoire » (en-tête x-carnet-device-pw) : une généalogie sans mot de passe ne
 *    s'ouvre pas sur un autre appareil ;
 *  - 📜 access_log_add() note le nom de l'appareil dans la colonne « device » (migration 99).
 */

/** L'appareil invité de cette demande, ou null (la fenêtre de l'ordinateur principal, un essai en ligne de commande). */
function lan_device(): ?array
{
    static $memo = false;
    if ($memo !== false) { return $memo; }
    $memo = null;
    if (PHP_SAPI === 'cli') { return null; }
    $gate = (string) getenv('GENEALOGY_GATE_SECRET');
    $given = (string) ($_SERVER['HTTP_X_CARNET_GATE'] ?? '');
    $id = (string) ($_SERVER['HTTP_X_CARNET_DEVICE'] ?? '');
    if ($gate === '' || $given === '' || !hash_equals($gate, $given) || !preg_match('/^[a-f0-9]{16}$/', $id)) {
        // un en-tête d'appareil sans la bonne signature : jamais pris pour la fenêtre principale non plus (refusé)
        if ($id !== '' || $given !== '') { $memo = ['id' => 'refuse', 'name' => '?', 'ip' => '', 'pw' => true, 'forged' => true]; }
        return $memo;
    }
    $name = trim((string) preg_replace('/[\x00-\x1f\x7f]+/u', ' ', rawurldecode((string) ($_SERVER['HTTP_X_CARNET_DEVICE_NAME'] ?? ''))));
    $memo = ['id' => $id, 'name' => mb_substr($name !== '' ? $name : 'Appareil', 0, 40), 'ip' => substr((string) ($_SERVER['HTTP_X_CARNET_DEVICE_IP'] ?? ''), 0, 45),
        'pw' => (string) ($_SERVER['HTTP_X_CARNET_DEVICE_PW'] ?? '') === '1', 'forged' => false,
        // 📱 la sorte, signée par la porte comme le reste : « terrain » (téléphone de terrain, déposer seulement) ou « lecture » (👁)
        'kind' => match ((string) ($_SERVER['HTTP_X_CARNET_DEVICE_KIND'] ?? '')) { 'terrain' => 'terrain', 'sauvegarde' => 'sauvegarde', default => 'lecture' }]; // 🖥️ « sauvegarde » : un autre ordinateur LCNDA qui dépose sa copie chiffrée (sauvegarde-recue.php)
    return $memo;
}

/** Le nom de l'appareil pour le registre (vide : l'ordinateur principal). */
function lan_device_name(): string
{
    if (isset($GLOBALS['LCNDA_LOG_DEVICE']) && is_string($GLOBALS['LCNDA_LOG_DEVICE'])) { return $GLOBALS['LCNDA_LOG_DEVICE']; }
    $d = lan_device();
    return $d ? (string) $d['name'] : '';
}

/** Écritures permises à un invité : seulement sa propre séance (mot de passe), et les réglages d'affichage (rien n'est écrit). */
const LAN_GUEST_WRITES = ['glock_unlock', 'glock_lock_now', 'glock_touch', 'save_settings', 'website_present_remote']; // 🖥️ télécommande de la présentation du site : un code à 6 chiffres, rien dans la base (lib/website_avance_b.php)
/** Lectures réservées à l'ordinateur principal, en plus de celles du mode consultation (kiosk_blocks) */
const LAN_GUEST_BLOCKED_READS = ['access_log', 'access_log_csv', 'autobackup_close', 'autobackup_tick', 'autobackup_check', 'lan_note', 'database_profiles',
    'export_sqlite', 'export_full_backup', 'website_live', 'website_live_rev', 'desk_widget_page', 'desk_widget_file',
    'autobackup_status', 'backup_sqlite_status', 'offsite_status', 'scan_inbox_status', 'sd_status', 'sync_status', 'website_publish_state', // 💾 ses copies, ses dossiers, ses comptes de publication
    'aia_convs', 'aia_conv', 'aia_log', // 🤖 ses conversations avec l'assistant (lib/assistant_ia.php)
    'carnets_secours', // 🔒 le mot de passe de secours des carnets (lib/carnets_secours.php)
    'noms_dans_titre', // 🔒 la fenêtre qui prévient le propriétaire avant de partager (lib/vivants.php)
    'inbox_list', 'inbox_count', 'inbox_file', 'inbox_settings', // 📥 À trier : seulement sur l'ordinateur principal (lib/telephone_wifi.php)
    'fc_comments', 'fc_news_sheet', // 💬 🗞️ les commentaires des proches et la feuille « Quoi de neuf » (lib/famille_commente.php)
    'fc_state', 'fc_props', 'fc_journal', 'fc_count', 'fc_prop_file', 'fc_publish_preview', 'fc_publish_export']; // 👪 site familial : comptes, file, journal (lib/comptes_famille.php)

/** Les dossiers de l'ordinateur principal (souvent un nom : /Users/prenom.nom/…) ne partent pas vers un appareil : « … » à la place, dans toute réponse JSON. */
function lan_hide_paths(string $json): string
{
    if (!lan_device()) { return $json; }
    static $re = null;
    if ($re === null) {
        $alt = [];
        $dirs = [defined('DATA_DIR') ? DATA_DIR : '', defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR : '', defined('MEDIA_DIR') ? MEDIA_DIR : '', defined('APP_ROOT') ? APP_ROOT : '', (string) getenv('HOME'), (string) getenv('USERPROFILE')];
        foreach (array_filter($dirs) as $d) {
            foreach ([$d, (string) @realpath($d), str_replace('\\', '/', $d), str_replace('/', '\\', $d)] as $x) {
                $x = rtrim($x, '/\\');
                if (strlen($x) < 4) { continue; }
                foreach ([JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE, JSON_UNESCAPED_UNICODE] as $f) { $alt[preg_quote(substr((string) json_encode($x, $f), 1, -1), '~')] = strlen($x); }
            }
        }
        arsort($alt); // le plus long d'abord
        $re = $alt ? '~(?:(?<![\p{L}\p{N}_./\\\\-])|(?<=\\\\[nrt])|(?<=file://)|(?<=file:\\\\/\\\\/))(?:' . implode('|', array_keys($alt)) . ')(?=[/\\\\"\s»),;:]|$)~iu' : ''; // « file:// » : un fichier livré avec l'app ; « \n », « \r », « \t » : un chemin juste après un retour à la ligne ou une tabulation
    }
    return $re === '' ? $json : (preg_replace($re, '…', $json) ?? $json);
}

function lan_refuse(int $status, string $error, array $extra = []): bool
{
    require_once __DIR__ . '/i18n.php';
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['error' => i18n_t($error)] + $extra + ['lan_guest' => true, 'kiosk' => true], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    return true;
}

/**
 * Appelé par router.php pour chaque demande, avant le reste. true = la demande a reçu sa réponse (refus) ; false = elle continue.
 * $path : le chemin demandé (déjà vérifié par router.php).
 */
function lan_guest_route(string $path): bool
{
    $d = lan_device();
    if (!$d) { return false; }
    if (!empty($d['forged'])) { return lan_refuse(403, 'Refusé.'); }
    // 🖥️ un autre ordinateur qui dépose sa sauvegarde chiffrée : UNE seule adresse, /sauvegarde-recue.php (lib/inattendues3.php, i3_rx_main) ;
    // il ne lit rien de la généalogie (ni l'arbre, ni les médias, ni l'app) et n'a pas besoin du mot de passe de la généalogie
    if (($d['kind'] ?? '') === 'sauvegarde') { return $path === '/sauvegarde-recue.php' ? false : lan_refuse(403, 'Cet appareil peut seulement déposer une sauvegarde.', ['lan_sauvegarde' => true]); }
    if ($path === '/sauvegarde-recue.php') { return lan_refuse(403, 'Refusé.'); }
    $terrain = ($d['kind'] ?? '') === 'terrain';
    // 📱 un téléphone de terrain : UNE seule adresse, /terrain.php (liste blanche de ses actions : lib/telephone_wifi.php). Tout le
    // reste lui est refusé, lectures comprises : il ne voit ni l'arbre, ni les médias, ni l'app.
    if ($terrain && $path !== '/terrain.php') {
        return lan_refuse(403, 'Téléphone de terrain : il peut seulement déposer des photos dans 📥 À trier.', ['lan_terrain' => true]);
    }
    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    $action = is_string($_GET['action'] ?? null) ? (string) $_GET['action'] : '';
    $lower = strtolower($path);
    $read = $method === 'GET' || ($method === 'HEAD' && !str_ends_with($lower, '.php')); // pour api.php, tout ce qui n'est pas GET est une écriture ; HEAD ne sert qu'aux fichiers
    // 🔐 réglage conseillé : pas de mot de passe sur cette généalogie = elle ne s'ouvre pas sur un autre appareil
    if ($d['pw'] && ($lower === '/' || str_ends_with($lower, '.php') || str_starts_with($lower, '/media/'))) {
        require_once __DIR__ . '/verrou.php';
        if (!glock_info()['locked']) {
            if ($lower === '/' || $lower === '/index.php') { lan_nopw_page(); return true; }
            return lan_refuse(423, 'Cette généalogie n’a pas de mot de passe : elle ne s’ouvre pas sur un autre appareil. Sur l’ordinateur principal : Réglages → 🔐 Mot de passe de cette généalogie.', ['lan_nopw' => true]);
        }
    }
    if ($terrain) { return false; } // /terrain.php : ses six actions, chacune vérifiée là (méthode, CSRF, mot de passe, fichier)
    // 👪 Le site familial (lib/comptes_famille.php) : /famille.php fait ses propres vérifications (liste blanche, CSRF, compte, droits).
    // Un appareil relié à un compte (ou tout appareil sans compte, réglage) ne joint QUE cette page et les fichiers de l'app.
    if ($lower === '/famille.php') { return false; }
    require_once __DIR__ . '/comptes_famille.php';
    if (fc_device_famille_only((string) $d['id'])) {
        if ($read && ($lower === '/' || $lower === '/index.php')) { header('Location: /famille.php', true, 302); header('Cache-Control: no-store'); return true; }
        if ($read && str_starts_with($lower, '/assets/')) { return false; } // le code de l'app (aucune donnée de la généalogie)
        return lan_refuse(403, 'Cet appareil passe par la page de la famille : 👪 /famille.php.', ['lan_famille' => true]);
    }
    if (in_array($lower, ['/telecharger.php', '/upload.php'], true)) {
        return lan_refuse(423, 'Appareil invité : lecture seule. Cela ne se fait que sur l’ordinateur principal.');
    }
    if ($lower === '/api.php') {
        if (!$read && !in_array($action, LAN_GUEST_WRITES, true)) {
            return lan_refuse(423, 'Appareil invité : lecture seule. Cela ne se fait que sur l’ordinateur principal.');
        }
        if ($read && in_array($action, LAN_GUEST_BLOCKED_READS, true)) {
            return lan_refuse(423, 'Appareil invité : lecture seule. Cela ne se fait que sur l’ordinateur principal.');
        }
        return false;
    }
    if (!$read) { return lan_refuse(423, 'Appareil invité : lecture seule. Cela ne se fait que sur l’ordinateur principal.'); }
    return false;
}

/** La page montrée à l'invité quand la généalogie n'a pas de mot de passe (rien de la base). */
function lan_nopw_page(): void
{
    require_once __DIR__ . '/i18n.php';
    http_response_code(423);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    $t = static fn(string $s): string => htmlspecialchars(i18n_t($s), ENT_QUOTES, 'UTF-8');
    echo '<!doctype html><html lang="' . htmlspecialchars(i18n_lang(), ENT_QUOTES, 'UTF-8') . '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>🖧 LCNDA</title>'
        . '<body style="margin:0;display:grid;place-items:center;min-height:100vh;padding:16px;box-sizing:border-box;font:16px/1.5 system-ui,sans-serif;color:#333;background:#fbfbfb">'
        . '<div style="max-width:460px"><h1 style="font-size:22px">🔐 ' . $t('Il faut un mot de passe') . '</h1><p>'
        . $t('Cette généalogie n’a pas de mot de passe : elle ne s’ouvre pas sur un autre appareil. Sur l’ordinateur principal : Réglages → 🔐 Mot de passe de cette généalogie.')
        . '</p></div></body></html>';
}

/**
 * Note au registre un geste de la porte (ouverte, coupée, appareil autorisé, refusé, retiré, connecté). Seulement le processus
 * principal de l'app (second secret GENEALOGY_LOCAL_SECRET, que ni la page ni un appareil ne connaissent) : router.php.
 */
function lan_note_route(): bool
{
    $secret = (string) getenv('GENEALOGY_LOCAL_SECRET');
    if ($secret === '' || !hash_equals($secret, (string) ($_SERVER['HTTP_X_CARNET_LOCAL'] ?? '')) || lan_device()) {
        http_response_code(403); header('Content-Type: text/plain; charset=utf-8'); echo 'Refusé'; return true;
    }
    require_once __DIR__ . '/verrou.php';
    $kinds = ['lan_open', 'lan_close', 'lan_ok', 'lan_refuse', 'lan_remove', 'lan_connect'];
    $kind = (string) ($_GET['kind'] ?? '');
    if (in_array($kind, $kinds, true)) {
        $device = mb_substr(trim((string) preg_replace('/[\x00-\x1f\x7f]+/u', ' ', (string) ($_GET['device'] ?? ''))), 0, 40);
        $GLOBALS['LCNDA_LOG_DEVICE'] = $device;
        access_log_add(null, $kind, 'device', null, (string) ($_GET['label'] ?? ''), mb_substr((string) ($_GET['what'] ?? ''), 0, 40));
        unset($GLOBALS['LCNDA_LOG_DEVICE']);
        // 📱 un téléphone de terrain retiré : ses photos restent à trier (conseillé) ou vont dans « 🗑 Supprimées » (réglage)
        if ($kind === 'lan_remove' && is_string($_GET['dev'] ?? null) && preg_match('/^[a-f0-9]{16}$/', (string) $_GET['dev'])) {
            try { require_once __DIR__ . '/telephone_wifi.php'; $pdo = glock_raw_pdo(); if ($pdo) { tw_device_removed($pdo, (string) $_GET['dev']); } } catch (Throwable $_) {}
        }
    }
    header('Content-Type: application/json; charset=utf-8');
    echo '{"ok":true}';
    return true;
}
