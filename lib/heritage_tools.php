<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * Outils de recherche et de partage (structure n°10, lib/migrations.php) :
 *  - 📥 dossier « Scans » surveillé : chaque fichier qui y arrive entre dans les médias (à identifier) ;
 *  - ⛪ paroisses d'Ancien Régime : « avant 1790, chercher dans les registres de la paroisse de X » ;
 *  - 🔎 index des noms cités dans les transcriptions (témoins, voisins, curés, parrains) ;
 *  - 🔎 voyages impossibles : une même fiche à deux endroits trop éloignés en trop peu de temps ;
 *  - 🤝 travail à deux : paquets de modifications échangés entre deux copies de la même base ;
 *  - 🔒 mode consultation : l'application ne peut plus rien modifier tant qu'on ne donne pas le mot de passe.
 */

/* ─── 🔒 Mode consultation ───────────────────────────────────────────── */

/**
 * ✨ Les médias joints à une lettre aux descendants encore scellée (Trésors) : ils ne se montrent ni en mode consultation, ni en
 * mode simple, avant le jour d'ouverture. [id => true]
 */
function sealed_letter_media_ids(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    $memo = [];
    if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='tresor_items'")->fetchColumn()) { return $memo; }
    $st = $pdo->prepare("SELECT data_json FROM main.tresor_items WHERE kind='letter' AND open_at<>'' AND open_at>?"); // main : une vue qui cache la lettre (écrite à une personne vivante, à un lieu confidentiel) ferait réapparaître ses photos
    $st->execute([date_ici('Y-m-d')]);
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $j) {
        $d = json_decode((string) $j, true);
        foreach ((array) ($d['media'] ?? []) as $m) { $id = (int) (is_array($m) ? ($m['id'] ?? 0) : $m); if ($id > 0) { $memo[$id] = true; } }
    }
    return $memo;
}

/** « AND m.id NOT IN (…) » quand ces médias doivent rester cachés (consultation), sinon '' */
function sealed_media_sql(PDO $pdo, string $col = 'm.id'): string
{
    if (!function_exists('kiosk_state') || empty(kiosk_state()['on'])) { return ''; }
    $ids = array_keys(sealed_letter_media_ids($pdo));
    return $ids ? " AND {$col} NOT IN (" . implode(',', array_map('intval', $ids)) . ')' : '';
}

function kiosk_path(): string { return DATA_DIR . '/consultation.json'; }

/* ─── 🔒 Événements confidentiels (events.is_private, migration 111) ─── */

/** Ce qui sort de l'app pour d'autres (exports, partage, site, livre, rapport, musée, synchronisation) : sans les événements confidentiels. */
// (sync_export s'en charge lui-même : il pose d'abord les uid, lib/heritage_tools.php sync_export)
const PRIVATE_EVENT_EXPORT_ACTIONS = ['export_gedcom', 'gedcom_rapport_export', 'export_json', 'export_plus', 'export_csv', 'export_csv_global', 'export_family_book', 'sources_export', // ⤓ RIS / BibTeX : pas une source jointe seulement à un événement confidentiel
    'export_research_report', 'museum_export', 'export_my_list', 'compl_export', 'family_share_preview', 'family_share_export',
    'website_preview', 'website_export', 'website_export_check', 'website_render', 'website_map_points', 'website_publish',
    'website_live', 'website_php_run', 'layout_family_data', 'layout_tree_data', // 📐 la mise en page : un livre qui s'imprime et s'exporte
    'layout_index_terms', 'layout_captions']; // 📐 ses index (lieux, métiers : jamais le titre ou le lieu d'un événement confidentiel) et les légendes des photos

/** La requête doit-elle se faire sans les événements confidentiels ? Les exports pour d'autres toujours ; ce qui est demandé « pour partager » (share=1 : diagrammes, cartes, vidéos, listes de la famille) ; tout ce qui se lit en consultation. */
function private_events_hidden_for(string $action, bool $isWrite): bool
{
    if (in_array($action, PRIVATE_EVENT_EXPORT_ACTIONS, true)) { return true; }
    if (!$isWrite && !empty($_GET['share'])) { return true; }
    return !$isWrite && function_exists('kiosk_state') && !empty(kiosk_state()['on']);
}

/** Les événements confidentiels sont-ils cachés pour cette requête (private_events_shadow) ? */
function private_events_masked(?bool $set = null): bool
{
    static $on = false;
    if ($set !== null) { $on = $set; }
    return $on;
}

/**
 * Le temps d'une requête : des vues temporaires du même nom (events, event_witnesses, notes, media_links, source_links, media,
 * sources, evidence_records, hypotheses, investigation_items) cachent les événements confidentiels et ce qui leur est joint
 * (sources, notes, médias, témoins, preuves, hypothèses, pistes d'enquête). SQLite lit l'objet
 * temporaire avant la vraie table (comme le filtre ⚖️ succ_shadow_filter) : chaque export, le site, le partage et les écrans
 * de consultation passent par là sans rien changer à leurs requêtes. Un média ou une source qui n'est joint qu'à un événement
 * confidentiel disparaît aussi ; joint aussi ailleurs, il reste. Rien n'est écrit dans la base. false : le masquage a échoué.
 */
function private_events_shadow(PDO $pdo): bool
{
    private_events_masked(true);
    try {
        $cols = array_column($pdo->query('PRAGMA main.table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name');
        if (!in_array('is_private', $cols, true)) { return true; } // base d'avant la structure 111 : aucun événement confidentiel
        if (!$pdo->query('SELECT 1 FROM main.events WHERE is_private=1 LIMIT 1')->fetchColumn()) { return true; } // aucun : rien à cacher
        $temp = $pdo->query("SELECT name, type, sql FROM temp.sqlite_master WHERE type IN ('table','view')")->fetchAll(PDO::FETCH_ASSOC | PDO::FETCH_UNIQUE);
        $has = static function (string $t) use ($pdo): bool { return (bool) $pdo->query("SELECT 1 FROM main.sqlite_master WHERE type='table' AND name=" . $pdo->quote($t))->fetchColumn(); };
        $priv = '(SELECT id FROM main.events WHERE is_private=1)';
        $notPriv = "NOT (entity_type='event' AND entity_id IN $priv)";
        $views = [
            'events' => 'SELECT * FROM main.events WHERE COALESCE(is_private,0)=0',
            'event_witnesses' => "SELECT * FROM main.event_witnesses WHERE event_id NOT IN $priv",
            'notes' => "SELECT * FROM main.notes WHERE $notPriv",
            'media_links' => "SELECT * FROM main.media_links WHERE $notPriv",
            'source_links' => "SELECT * FROM main.source_links WHERE $notPriv",
            'media' => "SELECT * FROM main.media WHERE id NOT IN (SELECT media_id FROM main.media_links WHERE entity_type='event' AND entity_id IN $priv)"
                . " OR id IN (SELECT media_id FROM main.media_links WHERE $notPriv) OR id IN (SELECT portrait_media_id FROM main.persons WHERE portrait_media_id IS NOT NULL)",
            'sources' => "SELECT * FROM main.sources WHERE id NOT IN (SELECT source_record_id FROM main.source_links WHERE entity_type='event' AND entity_id IN $priv)"
                . " OR id IN (SELECT source_record_id FROM main.source_links WHERE $notPriv)",
            // 🔎 les preuves, hypothèses et pistes d'enquête rattachées à l'événement
            'evidence_records' => "SELECT * FROM main.evidence_records WHERE event_id IS NULL OR event_id NOT IN $priv",
            'hypotheses' => "SELECT * FROM main.hypotheses WHERE event_id IS NULL OR event_id NOT IN $priv",
            'investigation_items' => "SELECT * FROM main.investigation_items WHERE COALESCE(linked_event_id,0) NOT IN $priv",
            'investigation_item_links' => "SELECT * FROM main.investigation_item_links WHERE $notPriv", // 🧺 les pièces d'une piste (lib/connexions.php)
        ];
        foreach ($views as $t => $sql) {
            if (!$has($t)) { continue; }
            if (in_array($t, ['evidence_records', 'hypotheses', 'investigation_items'], true)
                && !in_array($t === 'investigation_items' ? 'linked_event_id' : 'event_id', array_column($pdo->query("PRAGMA main.table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name'), true)) { continue; }
            if (($temp[$t]['type'] ?? '') === 'view') { // déjà une vue (deuxième appel dans la même demande, ou lib/visibilite.php) : on l'enveloppe
                $old = preg_replace('/^\s*CREATE\s+(TEMP\s+|TEMPORARY\s+)?VIEW\s+("?[\w]+"?\s+)AS\s+/is', '', (string) $temp[$t]['sql']);
                if ($old === null || $old === (string) $temp[$t]['sql']) { throw new RuntimeException("vue $t illisible"); }
                if (str_contains($old, $sql)) { continue; } // elle les retire déjà
                $pdo->exec("DROP VIEW temp.$t");
                $pdo->exec("CREATE TEMP VIEW $t AS SELECT * FROM ($old) WHERE " . substr($sql, strpos($sql, ' WHERE ') + 7));
                continue;
            }
            if (isset($temp[$t])) {
                // ⚖️ déjà une copie filtrée (succ_shadow_filter) : on en retire ce qui est confidentiel
                $where = match ($t) {
                    'events' => "COALESCE(is_private,0)=1",
                    'event_witnesses', 'evidence_records', 'hypotheses' => "event_id IN $priv",
                    'investigation_items' => "linked_event_id IN $priv",
                    'media', 'sources' => '0',
                    default => "entity_type='event' AND entity_id IN $priv",
                };
                $pdo->exec("DELETE FROM temp.$t WHERE $where");
                continue;
            }
            $pdo->exec("CREATE TEMP VIEW $t AS $sql");
        }
        return true;
    } catch (Throwable $e) {
        error_log('LCNDA : événements confidentiels non masqués : ' . $e->getMessage());
        return false;
    }
}

function kiosk_state(): array
{
    // 🖧 un appareil invité (lib/reseau_local.php) : lecture seule, avec les mêmes règles que le mode consultation (kiosk_blocks)
    if (function_exists('lan_device') && ($dev = lan_device())) { return ['on' => true, 'since' => '', 'guest' => (string) $dev['name']]; }
    $raw = is_file(kiosk_path()) ? json_decode((string) file_get_contents(kiosk_path()), true) : null;
    return is_array($raw) && !empty($raw['hash']) ? ['on' => true, 'since' => (string) ($raw['since'] ?? '')] : ['on' => false, 'since' => ''];
}

/**
 * Appelé au tout début d'api.php et d'upload.php : en mode consultation, aucune écriture (sauf sortir du mode, les
 * réglages d'affichage et la sauvegarde automatique) et aucun export.
 */
function kiosk_guard(string $action, bool $isWrite): void
{
    // Réglages d'affichage en consultation : l'écran les garde pour la séance, mais rien n'est écrit dans la base
    // (un visiteur ne peut pas y glisser un réglage piégé pour le propriétaire).
    if ($action === 'save_settings' && kiosk_state()['on']) {
        json_response(['ok' => true, 'saved' => 0, 'kiosk' => true]);
    }
    if (kiosk_state()['on'] && kiosk_blocks($action, $isWrite)) {
        json_response(['error' => 'Mode consultation : rien ne peut être modifié. Pour en sortir, clique sur « Quitter la consultation » et donne le mot de passe.', 'kiosk' => true], 423);
    }
}

/** Ce que le mode consultation refuse : toute écriture (sauf exceptions), les exports et le changement de base. */
function kiosk_blocks(string $action, bool $isWrite): bool
{
    // backup_sqlite : seulement la sauvegarde automatique dans le dossier de l'app (vérifié dans api.php)
    $allowedWrites = ['kiosk_exit', 'save_settings', 'backup_sqlite', 'offsite_copy_now', 'museum_sign']; // le livre d'or du musée se signe aussi en consultation
    $blockedReads = ['export_csv', 'export_csv_global', 'export_gedcom', 'export_plus', 'export_json', 'export_sqlite', 'export_full_backup', 'export_research_report', 'export_family_book', 'sync_export', 'vault_download', 'museum_export', 'export_my_list', 'export_custom_block_def', 'family_share_preview', 'family_share_export', 'website_export', 'desk_widget_file', 'compl_export',
        'sources_export', // ⤓ toutes les sources en RIS / BibTeX (lib/imports_plus.php) : un export comme les autres
        'export_diag', 'export_ticket']; // 🔎 le diagnostic d'un export, et le fichier préparé (lib/export_diag.php)
    return ($isWrite && !in_array($action, $allowedWrites, true)) || (!$isWrite && in_array($action, $blockedReads, true)) || in_array($action, ['switch_database', 'delete_database', 'clone_database'], true);
}

function kiosk_enter(array $data): array
{
    $password = (string) ($data['password'] ?? '');
    if (mb_strlen($password) < 4) { throw new RuntimeException('Choisis un mot de passe d’au moins 4 caractères.'); }
    if (file_put_contents(kiosk_path(), json_encode(['hash' => password_hash($password, PASSWORD_DEFAULT), 'since' => date('c')])) === false) {
        throw new RuntimeException('Impossible d’activer le mode consultation (dossier des données en lecture seule ?).');
    }
    @unlink(DATA_DIR . '/consultation-essais.json'); // un nouveau mot de passe : le compteur d'essais repart de zéro
    return kiosk_state();
}

function kiosk_exit(array $data): never
{
    $raw = is_file(kiosk_path()) ? json_decode((string) file_get_contents(kiosk_path()), true) : null;
    if (!is_array($raw) || empty($raw['hash'])) { json_response(['ok' => true, 'on' => false]); }
    // 🛡 essais freinés comme le mot de passe de la généalogie (glock_try, lib/verrou.php) : un seul à la fois, puis 1, 2, 4… 60 s
    // d'attente après chaque échec, compteur gardé sur le disque (avant : 400 ms seulement, ≈ 6 essais / s en parallèle)
    $f = DATA_DIR . '/consultation-essais.json';
    $fh = @fopen($f, 'c+');
    if ($fh === false) { json_response(['error' => 'Impossible de vérifier le mot de passe (dossier des données en lecture seule ?).'], 500); }
    $wait = static function (int $s): never { header('Retry-After: ' . $s); json_response(['error' => i18n_t('Patiente {n} s avant de réessayer.', ['n' => $s]), 'wait' => $s, 'kiosk' => true], 429); };
    if (!flock($fh, LOCK_EX | LOCK_NB)) { fclose($fh); $wait(1); }
    $t = json_decode((string) stream_get_contents($fh), true);
    $fails = max(0, (int) ($t['fails'] ?? 0)); $next = (float) ($t['next'] ?? 0);
    if (microtime(true) < $next) { flock($fh, LOCK_UN); fclose($fh); $wait(max(1, (int) ceil($next - microtime(true)))); }
    usleep(400000);
    $ok = password_verify((string) ($data['password'] ?? ''), (string) $raw['hash']);
    $fails = $ok ? 0 : $fails + 1;
    ftruncate($fh, 0); rewind($fh);
    fwrite($fh, json_encode(['fails' => $fails, 'next' => $ok ? 0 : microtime(true) + min(60, 2 ** min(10, $fails - 1))]));
    fflush($fh); flock($fh, LOCK_UN); fclose($fh);
    if (!$ok) { json_response(['error' => 'Mot de passe incorrect.'], 403); }
    @unlink(kiosk_path());
    @unlink($f);
    json_response(['ok' => true, 'on' => false]);
}

/* ─── Réglages rangés dans la base ───────────────────────────────────── */

function ht_setting(PDO $pdo, string $key, array $default = []): array
{
    $stmt = $pdo->prepare('SELECT value FROM app_settings WHERE key=?'); $stmt->execute([$key]);
    $v = json_decode((string) ($stmt->fetchColumn() ?: ''), true);
    return is_array($v) ? $v + $default : $default;
}

function ht_save_setting(PDO $pdo, string $key, array $value): void
{
    $pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP)')->execute([$key, json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
}

/* ─── 📥 Dossier « Scans » surveillé ─────────────────────────────────── */

const SCAN_INBOX_DONE = 'Importés dans LCNDA';
const SCAN_INBOX_TYPES = ['jpg' => 'image', 'jpeg' => 'image', 'png' => 'image', 'webp' => 'image', 'gif' => 'image', 'pdf' => 'pdf', 'heic' => 'convert', 'heif' => 'convert', 'tif' => 'convert', 'tiff' => 'convert'];

function scan_inbox_settings(PDO $pdo): array
{
    return ht_setting($pdo, 'lcnda-scan-inbox', ['dir' => '', 'enabled' => false, 'move_imported' => true]);
}

/** Fichiers du dossier qui n'ont pas encore été importés (les fichiers en cours d'écriture attendent le passage suivant). */
function scan_inbox_pending(PDO $pdo, string $dir): array
{
    $out = [];
    if ($dir === '' || !is_dir($dir)) { return $out; }
    $known = $pdo->prepare('SELECT 1 FROM scan_inbox_files WHERE hash=?');
    foreach (scandir($dir) ?: [] as $name) {
        $path = $dir . '/' . $name;
        if ($name[0] === '.' || !is_file($path)) { continue; }
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        if (!isset(SCAN_INBOX_TYPES[$ext])) { continue; }
        clearstatcache(true, $path);
        if (time() - (int) @filemtime($path) < 3) { continue; }
        $hash = @sha1_file($path);
        if (!$hash) { continue; }
        $known->execute([$hash]);
        if ($known->fetchColumn()) { continue; }
        $out[] = ['name' => $name, 'path' => $path, 'ext' => $ext, 'hash' => $hash, 'size' => (int) filesize($path)];
    }
    return $out;
}

function scan_inbox_status(PDO $pdo): array
{
    $s = scan_inbox_settings($pdo);
    $dir = offsite_expand((string) $s['dir']);
    if ($dir !== '' && function_exists('glock_forbidden_dir') && glock_forbidden_dir($dir)) { $dir = ''; } // 🔐 réglage d'avant : ignoré
    $recent = $pdo->query('SELECT s.filename, s.imported_at, m.id AS media_id, m.title, m.filename AS media_file, m.media_type FROM scan_inbox_files s LEFT JOIN media m ON m.id=s.media_id ORDER BY s.imported_at DESC LIMIT 12')->fetchAll();
    return $s + ['dir' => $dir, 'reachable' => $dir !== '' && is_dir($dir), 'pending' => count(scan_inbox_pending($pdo, $dir)), 'recent' => $recent,
        'can_convert' => scan_inbox_converter() !== null, 'total' => (int) $pdo->query('SELECT count(*) FROM scan_inbox_files')->fetchColumn()];
}

function save_scan_inbox_settings(PDO $pdo, array $data): array
{
    $dir = offsite_expand(safe_text($data['dir'] ?? ''));
    if ($dir !== '' && !is_dir($dir)) { throw new RuntimeException("Dossier introuvable : {$dir}"); }
    if ($dir !== '' && function_exists('glock_refuse_dir')) { glock_refuse_dir($dir); } // 🔐 jamais les médias ou données d'une généalogie
    ht_save_setting($pdo, 'lcnda-scan-inbox', ['dir' => $dir, 'enabled' => !empty($data['enabled']) && $dir !== '', 'move_imported' => !empty($data['move_imported'])]);
    return scan_inbox_status($pdo);
}

/** Outil de conversion des photos HEIC (iPhone) et TIFF en JPEG : « sips » sur Mac, sinon ImageMagick s'il est là. */
function scan_inbox_converter(): ?string
{
    if (!function_exists('exec')) { return null; }
    foreach (['/usr/bin/sips', '/opt/homebrew/bin/magick', '/usr/local/bin/magick', '/usr/bin/convert'] as $bin) { if (is_executable($bin)) { return $bin; } }
    return null;
}

/** Importe les nouveaux fichiers du dossier (50 au plus par passage). */
function scan_inbox_run(PDO $pdo): never
{
    @set_time_limit(300);
    $s = scan_inbox_settings($pdo);
    $dir = offsite_expand((string) $s['dir']);
    if ($dir === '' || !is_dir($dir)) { json_response(['ok' => false, 'imported' => [], 'error' => $dir === '' ? 'Aucun dossier choisi.' : "Dossier introuvable : {$dir}"]); }
    if (function_exists('glock_forbidden_dir') && glock_forbidden_dir($dir)) { json_response(['ok' => false, 'imported' => [], 'error' => 'Ce dossier appartient à l’app (données, médias ou sauvegardes d’une généalogie) : choisis un autre dossier.'], 422); }
    if (!is_dir(MEDIA_DIR)) { @mkdir(MEDIA_DIR, 0775, true); }
    $imported = []; $skipped = [];
    foreach (array_slice(scan_inbox_pending($pdo, $dir), 0, 50) as $f) {
        try {
            $kind = SCAN_INBOX_TYPES[$f['ext']];
            $ext = $f['ext'] === 'jpeg' ? 'jpg' : $f['ext'];
            $stored = bin2hex(random_bytes(16));
            if ($kind === 'convert') {
                $bin = scan_inbox_converter();
                if (!$bin) { $skipped[] = ['name' => $f['name'], 'reason' => 'format HEIC/TIFF : à convertir en JPEG (aucun outil de conversion trouvé)', 'heic' => in_array($f['ext'], ['heic', 'heif'], true)]; continue; }
                $target = MEDIA_DIR . '/' . $stored . '.jpg';
                $cmd = str_ends_with($bin, 'sips') ? escapeshellarg($bin) . ' -s format jpeg ' . escapeshellarg($f['path']) . ' --out ' . escapeshellarg($target)
                    : escapeshellarg($bin) . ' ' . escapeshellarg($f['path'] . '[0]') . ' ' . escapeshellarg($target);
                exec($cmd . ' 2>&1', $output, $code);
                if ($code !== 0 || !is_file($target)) { $skipped[] = ['name' => $f['name'], 'reason' => 'conversion impossible', 'heic' => in_array($f['ext'], ['heic', 'heif'], true)]; @unlink($target); continue; }
                $file = $stored . '.jpg'; $type = 'image';
            } else {
                $file = $stored . '.' . $ext; $type = $kind;
                if (!@copy($f['path'], MEDIA_DIR . '/' . $file)) { $skipped[] = ['name' => $f['name'], 'reason' => 'copie impossible']; continue; }
            }
            if (in_array($f['ext'], ['heic', 'heif'], true)) { require_once __DIR__ . '/photo_originaux.php'; po_keep($pdo, $f['path'], $file, 'heic', $f['name'], 'heic'); }
            $title = pathinfo($f['name'], PATHINFO_FILENAME);
            $pdo->prepare('INSERT INTO media(title, media_type, filename, thumbnail, description) VALUES(?,?,?,?,?)')
                ->execute([$title, $type, $file, $type === 'image' ? $file : '', 'Arrivé par le dossier Scans le ' . date_ici('d/m/Y à H:i') . ' (' . $f['name'] . ')']);
            $mediaId = (int) $pdo->lastInsertId();
            $pdo->prepare('INSERT OR REPLACE INTO scan_inbox_files(hash, filename, media_id) VALUES(?,?,?)')->execute([$f['hash'], $f['name'], $mediaId]);
            if (!empty($s['move_imported'])) {
                $done = $dir . '/' . SCAN_INBOX_DONE;
                if (!is_dir($done)) { @mkdir($done, 0775, true); }
                $dest = $done . '/' . $f['name'];
                if (is_file($dest)) { $dest = $done . '/' . pathinfo($f['name'], PATHINFO_FILENAME) . '-' . date('His') . '.' . $f['ext']; }
                @rename($f['path'], $dest);
            }
            $imported[] = ['name' => $f['name'], 'media_id' => $mediaId];
        } catch (Throwable $e) {
            $skipped[] = ['name' => $f['name'], 'reason' => $e->getMessage()];
        }
    }
    if ($imported) { log_change($pdo, 'media', null, 'upload', count($imported) . ' fichier(s) arrivé(s) par le dossier Scans'); }
    json_response(['ok' => true, 'imported' => $imported, 'skipped' => $skipped, 'pending' => count(scan_inbox_pending($pdo, $dir))]);
}

/* ─── ⛪ Paroisses d'Ancien Régime ───────────────────────────────────── */

function parish_place_search(PDO $pdo, string $q): array
{
    if (mb_strlen($q) < 2) { return []; }
    $stmt = $pdo->prepare("SELECT id, name, county, state, country, admin4_code FROM places WHERE name LIKE ? COLLATE NOCASE
        ORDER BY CASE WHEN name LIKE ? COLLATE NOCASE THEN 0 ELSE 1 END, (SELECT count(*) FROM events e WHERE e.place_id=places.id) DESC, name COLLATE NOCASE LIMIT 15");
    $stmt->execute(["%{$q}%", "{$q}%"]);
    return array_map(static fn($r) => $r + ['label' => implode(', ', array_filter([$r['name'], $r['county'] ?: $r['state'], $r['country']]))], $stmt->fetchAll());
}

function parishes_data(PDO $pdo, string $q = ''): array
{
    $sql = "SELECT pp.*, p.name AS place_name, p.county AS place_county, p.admin4_code AS place_insee, pr.name AS parish_place_name, pr.county AS parish_county,
            (SELECT count(*) FROM events e WHERE e.place_id=pp.place_id AND COALESCE(e.year,0) < pp.until_year) AS old_event_count
        FROM place_parishes pp LEFT JOIN places p ON p.id=pp.place_id LEFT JOIN places pr ON pr.id=pp.parish_place_id";
    $params = [];
    if ($q !== '') { $sql .= ' WHERE p.name LIKE ? OR pp.place_text LIKE ? OR pp.parish_name LIKE ? OR pr.name LIKE ?'; $params = array_fill(0, 4, "%{$q}%"); }
    $stmt = $pdo->prepare($sql . ' ORDER BY COALESCE(p.name, pp.place_text) COLLATE NOCASE');
    $stmt->execute($params);
    $rows = $stmt->fetchAll();
    // 31 ⛪ les années couvertes : celles des événements d'avant le rattachement (au lieu ou à la paroisse), et les dépouillements de ces registres ↗
    $ev = $pdo->prepare('SELECT min(year), max(year) FROM events WHERE place_id IN (?,?) AND year IS NOT NULL AND year > 0 AND year < ?');
    $hasDg = (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='archive_digest_entries'")->fetchColumn();
    $dg = $hasDg ? $pdo->prepare("SELECT id, record_type, year_text FROM archive_digest_entries WHERE place_id IN (?,?) ORDER BY year_text, id LIMIT 12") : null;
    foreach ($rows as &$r) {
        $a = (int) ($r['place_id'] ?? 0); $b = (int) ($r['parish_place_id'] ?? 0) ?: $a;
        $r['years_from'] = null; $r['years_to'] = null; $r['digests'] = [];
        if (!$a && !$b) { continue; }
        $ev->execute([$a ?: $b, $b, (int) $r['until_year']]); [$y0, $y1] = $ev->fetch(PDO::FETCH_NUM) ?: [null, null]; $ev->closeCursor();
        $r['years_from'] = $y0 !== null ? (int) $y0 : null; $r['years_to'] = $y1 !== null ? (int) $y1 : null;
        if ($dg) {
            $dg->execute([$a ?: $b, $b]);
            foreach ($dg->fetchAll(PDO::FETCH_ASSOC) as $d) {
                $ys = preg_match_all('/\b(1[0-9]{3})\b/', (string) $d['year_text'], $m) ? array_map('intval', $m[1]) : [];
                $r['digests'][] = ['id' => (int) $d['id'], 'title' => trim((string) $d['record_type'] . ' ' . (string) $d['year_text']), 'y0' => $ys ? min($ys) : null, 'y1' => $ys ? max($ys) : null];
            }
        }
    }
    unset($r);
    return with_labels($pdo, 'parish', $rows);
}

function save_parish(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $placeId = safe_int($data['place_id'] ?? 0) ?: null;
    $placeText = safe_text($data['place_text'] ?? '');
    $parishPlaceId = safe_int($data['parish_place_id'] ?? 0) ?: null;
    $parishName = safe_text($data['parish_name'] ?? '');
    if (!$placeId && $placeText === '') { throw new RuntimeException('Choisis le lieu (hameau, village) dans les suggestions.'); }
    if ($parishName === '' && $parishPlaceId) { $n = $pdo->prepare('SELECT name FROM places WHERE id=?'); $n->execute([$parishPlaceId]); $parishName = (string) $n->fetchColumn(); }
    if ($parishName === '') { throw new RuntimeException('Indique la paroisse (ex. « Saint-Martin de Brive »).'); }
    $until = max(1000, min(1900, safe_int($data['until_year'] ?? 1790, 1790)));
    $from = safe_int($data['from_year'] ?? 0) ?: null;
    $fields = [$placeId, $placeText, $parishName, $parishPlaceId, $until, $from, h_long($data, 'note', 4000)];
    if ($id) {
        $pdo->prepare('UPDATE place_parishes SET place_id=?, place_text=?, parish_name=?, parish_place_id=?, until_year=?, from_year=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$fields, $id]);
    } else {
        $pdo->prepare('INSERT INTO place_parishes(place_id, place_text, parish_name, parish_place_id, until_year, from_year, note) VALUES(?,?,?,?,?,?,?)')->execute($fields);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'place', $placeId, 'update', 'Paroisse d’Ancien Régime : ' . ($placeText ?: 'lieu sans nom') . ' → ' . $parishName);
    return ['id' => $id];
}

function delete_parish(PDO $pdo, array $data): array
{
    $pdo->prepare('DELETE FROM place_parishes WHERE id=?')->execute([safe_int($data['id'] ?? 0)]);
    return ['ok' => true];
}

/** Rattachements par lieu (place_id) et par commune (code INSEE), pour les fiches, les battues et les registres en ligne. */
function parish_map(PDO $pdo): array
{
    $byPlace = []; $byInsee = [];
    foreach (parishes_data($pdo) as $r) {
        $item = ['parish' => $r['parish_name'], 'parish_place_id' => $r['parish_place_id'] ? (int) $r['parish_place_id'] : null, 'until' => (int) $r['until_year'], 'from' => $r['from_year'] ? (int) $r['from_year'] : null, 'note' => $r['note'], 'place' => $r['place_name'] ?: $r['place_text']];
        if ($r['place_id']) { $byPlace[(int) $r['place_id']][] = $item; }
        if ($r['place_insee']) { $byInsee[(string) $r['place_insee']][] = $item; }
    }
    return ['by_place' => $byPlace, 'by_insee' => $byInsee];
}

/** Phrase « Avant 1790, chercher dans les registres de la paroisse de X » pour une commune (code INSEE). */
function parish_register_links(PDO $pdo, string $code): array
{
    $links = [];
    $map = parish_map($pdo)['by_insee'][$code] ?? [];
    foreach ($map as $p) {
        $url = '';
        if ($p['parish_place_id']) {
            $s = $pdo->prepare('SELECT admin4_code, name FROM places WHERE id=?'); $s->execute([$p['parish_place_id']]); $pp = $s->fetch();
            if ($pp && $pp['admin4_code'] && $pp['admin4_code'] !== $code) {
                try { $url = (string) (online_registers($pdo, (string) $pp['admin4_code'], (string) $pp['name'], false)['links'][0]['url'] ?? ''); } catch (Throwable $_) {}
            }
        }
        $links[] = ['label' => '⛪ Avant ' . $p['until'] . ', chercher dans les registres de la paroisse ' . i18n_fr_de($p['parish']), 'url' => $url ?: 'https://www.google.com/search?q=' . rawurlencode('registres paroissiaux ' . $p['parish']), 'kind' => 'link',
            'note' => trim(($p['from'] ? 'Depuis ' . $p['from'] . '. ' : '') . $p['note']) ?: 'Rattachement noté dans Listes → Paroisses d’Ancien Régime.'];
    }
    return $links;
}

/* ─── 🔎 Index des noms cités ─────────────────────────────────────────── */

function name_key(string $name): string
{
    return trim((string) preg_replace('/\s+/', ' ', preg_replace('/[^a-z ]/', ' ', strtolower(ascii_fold($name)))));
}

function cited_names_data(PDO $pdo, string $q = ''): array
{
    $where = ''; $params = [];
    if ($q !== '') { $where = ' WHERE c.name LIKE ? COLLATE NOCASE OR c.occupation LIKE ? COLLATE NOCASE OR c.place_text LIKE ? COLLATE NOCASE'; $params = ["%{$q}%", "%{$q}%", "%{$q}%"]; }
    $stmt = $pdo->prepare("SELECT c.*, m.title AS media_title, m.filename AS media_file, m.media_type, trim(p.first_name||' '||p.last_name) AS person_name
        FROM cited_names c LEFT JOIN media m ON m.id=c.media_id LEFT JOIN persons p ON p.id=c.person_id{$where} ORDER BY c.name_key, COALESCE(c.year, 9999)");
    $stmt->execute($params);
    $groups = [];
    foreach (with_labels($pdo, 'cited_name', nd_names_rows($pdo, $stmt->fetchAll(), ['person_name' => 'person_id'])) as $r) { // ✍️ Noms et dates
        $g = &$groups[$r['name_key']];
        $g ??= ['key' => $r['name_key'], 'name' => $r['name'], 'items' => [], 'roles' => [], 'occupations' => [], 'places' => [], 'from' => null, 'to' => null, 'person_id' => null, 'person_name' => ''];
        $g['items'][] = $r;
        foreach (['roles' => 'role', 'occupations' => 'occupation', 'places' => 'place_text'] as $k => $col) { if ($r[$col] !== '' && !in_array($r[$col], $g[$k], true)) { $g[$k][] = $r[$col]; } }
        if ($r['year']) { $g['from'] = $g['from'] === null ? (int) $r['year'] : min($g['from'], (int) $r['year']); $g['to'] = max((int) $g['to'], (int) $r['year']); }
        if ($r['person_id'] && !$g['person_id']) { $g['person_id'] = (int) $r['person_id']; $g['person_name'] = $r['person_name']; }
        unset($g);
    }
    $out = array_values($groups);
    foreach ($out as &$g) { $g['acts'] = count(array_unique(array_map(static fn($i) => $i['media_id'] ?: ($i['event_id'] ? 'e' . $i['event_id'] : 'n' . $i['id']), $g['items']))); }
    unset($g);
    usort($out, static fn($a, $b) => $b['acts'] <=> $a['acts'] ?: strcmp($a['key'], $b['key']));
    return $out;
}

function save_cited_name(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $name = trim(preg_replace('/\s+/u', ' ', safe_text($data['name'] ?? '')));
    if ($name === '') { throw new RuntimeException('Indique le nom.'); }
    $date = safe_text($data['date_text'] ?? '');
    $year = safe_int($data['year'] ?? 0) ?: h_year($date);
    $fields = [$name, name_key($name), safe_text($data['role'] ?? ''), safe_text($data['occupation'] ?? ''), safe_text($data['place_text'] ?? ''), $year ?: null, $date,
        safe_int($data['media_id'] ?? 0) ?: null, safe_int($data['event_id'] ?? 0) ?: null, safe_int($data['person_id'] ?? 0) ?: null, mb_substr(safe_text($data['snippet'] ?? ''), 0, 500), h_long($data, 'note', 4000)];
    if ($id) {
        $pdo->prepare('UPDATE cited_names SET name=?, name_key=?, role=?, occupation=?, place_text=?, year=?, date_text=?, media_id=?, event_id=?, person_id=?, snippet=?, note=? WHERE id=?')->execute([...$fields, $id]);
    } else {
        $pdo->prepare('INSERT INTO cited_names(name, name_key, role, occupation, place_text, year, date_text, media_id, event_id, person_id, snippet, note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')->execute($fields);
        $id = (int) $pdo->lastInsertId();
    }
    // Même nom ailleurs déjà relié à une fiche : on garde le lien, et inversement
    if ($fields[9]) { $pdo->prepare('UPDATE cited_names SET person_id=? WHERE name_key=? AND person_id IS NULL')->execute([$fields[9], $fields[1]]); }
    return ['id' => $id];
}

function delete_cited_name(PDO $pdo, array $data): array
{
    $pdo->prepare('DELETE FROM cited_names WHERE id=?')->execute([safe_int($data['id'] ?? 0)]);
    return ['ok' => true];
}

function transcriptions_list(PDO $pdo, string $q = ''): array
{
    $where = "TRIM(COALESCE(m.transcription,''))<>''";
    $params = [];
    if ($q !== '') { $where .= ' AND (m.title LIKE ? OR m.transcription LIKE ? OR m.document_reference LIKE ?)'; $params = ["%{$q}%", "%{$q}%", "%{$q}%"]; }
    $stmt = $pdo->prepare("SELECT m.id, m.title, m.filename, m.media_type, m.date_text, m.document_reference, substr(m.transcription,1,180) AS excerpt, length(m.transcription) AS length,
        (SELECT count(*) FROM cited_names c WHERE c.media_id=m.id) AS marked FROM media m WHERE {$where} ORDER BY marked, m.id DESC LIMIT 300");
    $stmt->execute($params);
    return $stmt->fetchAll();
}

function media_transcription_detail(PDO $pdo, int $id): array
{
    $stmt = $pdo->prepare('SELECT id, title, filename, media_type, date_text, document_reference, transcription FROM media WHERE id=?'); $stmt->execute([$id]);
    $m = $stmt->fetch();
    if (!$m) { throw new RuntimeException('Média introuvable'); }
    $c = $pdo->prepare("SELECT c.*, trim(p.first_name||' '||p.last_name) AS person_name FROM cited_names c LEFT JOIN persons p ON p.id=c.person_id WHERE c.media_id=? ORDER BY c.id");
    $c->execute([$id]);
    $m['marks'] = nd_names_rows($pdo, $c->fetchAll(), ['person_name' => 'person_id']); // ✍️ Noms et dates
    $m['suggestions'] = cited_name_suggestions($pdo, (string) $m['transcription'], array_column($m['marks'], 'name_key'));
    $l = $pdo->prepare("SELECT e.id, e.date_text, e.year, t.label AS type_label, trim(p.first_name||' '||p.last_name) AS person_name FROM media_links ml JOIN events e ON e.id=ml.entity_id JOIN event_types t ON t.id=e.event_type_id LEFT JOIN persons p ON p.id=e.person_id WHERE ml.media_id=? AND ml.entity_type='event'");
    $l->execute([$id]);
    $m['events'] = $l->fetchAll();
    return $m;
}

const CITED_ROLES = ['parrain', 'marraine', 'témoin', 'curé', 'vicaire', 'prêtre', 'notaire', 'voisin', 'voisine', 'sage-femme', 'officier', 'maire', 'tuteur', 'curateur', 'oncle', 'tante', 'cousin', 'cousine', 'frère', 'sœur', 'beau-frère', 'déclarant'];

/**
 * Noms repérés dans une transcription : un prénom connu (prénoms de la base ou prénoms anciens courants) suivi d'un ou
 * deux mots à majuscule. Le rôle et le métier sont devinés d'après les mots autour. À vérifier à la main.
 */
function cited_name_suggestions(PDO $pdo, string $text, array $already = []): array
{
    if (trim($text) === '') { return []; }
    static $firsts = null;
    if ($firsts === null) {
        $firsts = array_fill_keys(['jean', 'pierre', 'jacques', 'francois', 'louis', 'joseph', 'antoine', 'nicolas', 'michel', 'etienne', 'guillaume', 'charles', 'claude', 'jean-baptiste', 'andre', 'martin', 'mathieu', 'simon', 'philippe', 'paul', 'leonard', 'gabriel', 'denis', 'laurent', 'thomas', 'noel', 'blaise', 'gilles', 'hugues', 'bernard', 'leger', 'marie', 'anne', 'jeanne', 'marguerite', 'catherine', 'francoise', 'louise', 'elisabeth', 'madeleine', 'magdeleine', 'antoinette', 'marthe', 'claudine', 'genevieve', 'toinette', 'perrine', 'suzanne', 'barbe', 'agathe', 'gabrielle', 'jeanne-marie', 'marie-anne', 'rose', 'victoire', 'julie', 'sebastien', 'germain', 'julien', 'yves', 'vincent', 'augustin', 'henri', 'georges', 'auguste', 'victor', 'alexandre', 'benoit'], true);
        foreach ($pdo->query("SELECT DISTINCT lower(first_name) FROM persons WHERE TRIM(COALESCE(first_name,''))<>''")->fetchAll(PDO::FETCH_COLUMN) as $f) {
            foreach (preg_split('/[\s,]+/u', (string) $f) as $part) { $k = strtolower(ascii_fold($part)); if (strlen($k) >= 3) { $firsts[$k] = true; } }
        }
    }
    $already = array_fill_keys($already, true);
    $out = [];
    $word = "[A-ZÀ-ÖØ-Þ][\\p{L}'’-]+";
    // Regard en avant : chaque mot à majuscule est essayé comme début de nom (« Parrain Jacques Martin » donne « Jacques Martin »)
    if (!preg_match_all("/(?<![\\p{L}'’-])(?=({$word}(?:-{$word})?)\\s+((?:(?:de|du|des|le|la|d’|d')\\s*)?{$word}(?:\\s+{$word})?))/u", $text, $m, PREG_OFFSET_CAPTURE | PREG_SET_ORDER)) { return []; }
    foreach ($m as $match) {
        $first = $match[1][0]; $rest = $match[2][0];
        $firstKey = strtolower(ascii_fold(preg_split('/[- ]/', $first)[0]));
        if (!isset($firsts[$firstKey])) { continue; }
        $name = trim($first . ' ' . $rest);
        $key = name_key($name);
        if (isset($already[$key]) || isset($out[$key])) { continue; }
        $pos = (int) $match[0][1];
        $before = mb_strtolower(mb_strcut($text, max(0, $pos - 70), min(70, $pos))); // (mb_strcut : jamais au milieu d'une lettre accentuée)
        $len = (int) $match[2][1] + strlen($match[2][0]) - $pos;
        $after = mb_strcut($text, $pos + $len, 80);
        $role = '';
        foreach (CITED_ROLES as $r) { if (str_contains($before, $r) || str_contains(mb_strtolower(mb_substr($after, 0, 30)), $r)) { $role = $r; } }
        $occupation = preg_match('/^\s*,\s*([\p{Ll}][\p{L}’\' -]{2,30}?)(?:[,.;]|\s+(?:de|demeurant|habitant|âgé|agé))/u', $after, $o) ? trim($o[1]) : '';
        $snippet = trim(mb_strcut($text, max(0, $pos - 50), $len + 100));
        $out[$key] = ['name' => $name, 'role' => $role, 'occupation' => $occupation, 'snippet' => mb_convert_encoding($snippet, 'UTF-8', 'UTF-8')];
    }
    return array_values(array_slice($out, 0, 60));
}

/* ─── 🔎 Voyages impossibles ─────────────────────────────────────────── */

/** Date exacte d'un acte (« 3 mars 1790 », « 1er mars 1790 », « 1790-03-03 », « 03/03/1790 »), sinon null. */
function exact_date(string $text): ?string
{
    $t = mb_strtolower(trim($text));
    if (preg_match('/^(?:le\s+)?(\d{4})-(\d{2})-(\d{2})/', $t, $m)) { return checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? "{$m[1]}-{$m[2]}-{$m[3]}" : null; }
    if (preg_match('#^(?:le\s+)?(\d{1,2})[/.](\d{1,2})[/.](\d{4})$#', $t, $m)) { return checkdate((int) $m[2], (int) $m[1], (int) $m[3]) ? sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]) : null; }
    $months = ['janvier' => 1, 'janv' => 1, 'fevrier' => 2, 'février' => 2, 'fevr' => 2, 'févr' => 2, 'mars' => 3, 'avril' => 4, 'avr' => 4, 'mai' => 5, 'juin' => 6, 'juillet' => 7, 'juil' => 7, 'aout' => 8, 'août' => 8, 'septembre' => 9, 'sept' => 9, 'octobre' => 10, 'oct' => 10, 'novembre' => 11, 'nov' => 11, 'decembre' => 12, 'décembre' => 12, 'dec' => 12, 'déc' => 12,
        'jan' => 1, 'feb' => 2, 'mar' => 3, 'apr' => 4, 'may' => 5, 'jun' => 6, 'jul' => 7, 'aug' => 8, 'sep' => 9, 'oct.' => 10, 'dec.' => 12];
    if (preg_match('/^(?:le\s+)?(\d{1,2})(?:er|e)?\s+([a-zéûè.]+)\s+(\d{4})$/u', $t, $m)) {
        $mo = $months[rtrim($m[2], '.')] ?? $months[$m[2]] ?? null;
        return $mo && checkdate($mo, (int) $m[1], (int) $m[3]) ? sprintf('%04d-%02d-%02d', $m[3], $mo, $m[1]) : null;
    }
    return null;
}

/** Vitesse de déplacement plausible au plus (km par jour) selon l'époque. */
function journey_speed(int $year): ?float
{
    return match (true) { $year < 1830 => 70.0, $year < 1860 => 150.0, $year < 1900 => 400.0, $year < 1930 => 700.0, default => null };
}

function impossible_journeys(PDO $pdo, int $personId = 0): array
{
    // Lu dans l'ordre des personnes, une personne à la fois (une très grosse base ne tient plus en mémoire d'un bloc) ;
    // pour une seule fiche, chaque branche ne lit que ses événements (index).
    $pf = $personId ? ' AND %s=' . $personId : '';
    $stmt = $pdo->query("SELECT who.pid, who.role, e.id AS event_id, e.date_text, e.year, e.date_calendar, t.label AS type_label,
            COALESCE(e.precise_lat, pl.latitude) AS lat, COALESCE(e.precise_lon, pl.longitude) AS lon, pl.name AS place_name,
            e.person_id AS owner_id
        FROM (
            SELECT id AS eid, person_id AS pid, '' AS role FROM events WHERE person_id IS NOT NULL" . sprintf($pf, 'person_id') . "
            UNION ALL SELECT e.id, f.partner1_id, '' FROM events e JOIN families f ON f.id=e.family_id WHERE f.partner1_id IS NOT NULL" . sprintf($pf, 'f.partner1_id') . "
            UNION ALL SELECT e.id, f.partner2_id, '' FROM events e JOIN families f ON f.id=e.family_id WHERE f.partner2_id IS NOT NULL" . sprintf($pf, 'f.partner2_id') . "
            UNION ALL SELECT w.event_id, w.person_id, COALESCE(NULLIF(w.note,''),'témoin') FROM event_witnesses w WHERE 1" . sprintf($pf, 'w.person_id') . "
        ) who JOIN events e ON e.id=who.eid JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id
        WHERE COALESCE(e.precise_lat, pl.latitude) IS NOT NULL AND e.year IS NOT NULL AND e.year < 1930
        ORDER BY who.pid");
    $alerts = [];
    $check = static function (int $pid, array $events) use (&$alerts): void {
        $events = array_values($events);
        usort($events, static fn($a, $b) => strcmp($a['date'], $b['date']));
        $n = count($events);
        for ($i = 0; $i < $n; $i++) {
            for ($j = $i + 1; $j < $n; $j++) {
                $days = (strtotime($events[$j]['date']) - strtotime($events[$i]['date'])) / 86400;
                if ($days > 20) { break; }
                if ((int) $events[$i]['event_id'] === (int) $events[$j]['event_id']) { continue; }
                $speed = journey_speed((int) substr($events[$i]['date'], 0, 4));
                if ($speed === null) { continue; }
                $km = h_distance_km((float) $events[$i]['lat'], (float) $events[$i]['lon'], (float) $events[$j]['lat'], (float) $events[$j]['lon']);
                $allowed = $speed * max($days, 0.5);
                if ($km < 30 || $km <= $allowed) { continue; }
                $alerts[] = ['person_id' => $pid, 'km' => round($km), 'days' => (int) $days, 'speed_limit' => $speed, 'a' => $events[$i], 'b' => $events[$j], 'ratio' => round($km / $allowed, 1)];
            }
        }
    };
    $cur = null; $events = [];
    foreach ($stmt as $r) {
        $pid = (int) $r['pid'];
        if ($pid !== $cur) { if ($cur !== null && count($events) > 1) { $check($cur, $events); } $cur = $pid; $events = []; }
        if (($r['date_calendar'] ?? 'gregorian') !== 'gregorian' && $r['date_calendar'] !== '') { continue; }
        $d = exact_date((string) $r['date_text']);
        if (!$d || ((float) $r['lat'] == 0.0 && (float) $r['lon'] == 0.0)) { continue; }
        $r['date'] = $d;
        $events[$r['event_id'] . '|' . $r['role']] = $r;
    }
    if ($cur !== null && count($events) > 1) { $check($cur, $events); }
    usort($alerts, static fn($x, $y) => $y['ratio'] <=> $x['ratio']);
    $alerts = array_slice($alerts, 0, 300);
    // le nom de la personne à qui appartient chaque événement (seulement pour les alertes gardées)
    $owners = [];
    foreach ($alerts as $a) { foreach (['a', 'b'] as $k) { if ($a[$k]['owner_id']) { $owners[(int) $a[$k]['owner_id']] = ''; } } }
    if ($owners) {
        foreach ($pdo->query('SELECT id, trim(first_name||\' \'||last_name) AS n FROM persons WHERE id IN (' . implode(',', array_keys($owners)) . ')') as $o) { $owners[(int) $o['id']] = nd_name_of($pdo, (int) $o['id'], (string) $o['n']); }
    }
    $people = collection_people($pdo, array_column($alerts, 'person_id'));
    foreach ($alerts as &$a) {
        foreach (['a', 'b'] as $k) { $a[$k]['owner_name'] = $owners[(int) $a[$k]['owner_id']] ?? ''; unset($a[$k]['owner_id']); }
        $a['person'] = $people[$a['person_id']] ?? null;
    }
    unset($a);
    return $alerts;
}

/* ─── 🤝 Travail à deux : paquets de modifications ───────────────────── */
/* 🔄 « Deux ordinateurs » (lib/sync_dossier.php) se sert des mêmes paquets, du même calcul des conflits (sync_items) et de la
 * même application (sync_apply_core) : seul le transport change (un dossier partagé au lieu d'un fichier envoyé à la main). */

const SYNC_TABLES = ['places', 'persons', 'families', 'family_children', 'events', 'sources', 'media', 'notes', 'media_links', 'source_links'];
const SYNC_REFS = [
    'families' => ['partner1_id' => 'persons', 'partner2_id' => 'persons'],
    'family_children' => ['family_id' => 'families', 'child_id' => 'persons'],
    'events' => ['person_id' => 'persons', 'family_id' => 'families', 'place_id' => 'places'],
    'media_links' => ['media_id' => 'media'],
    'source_links' => ['source_record_id' => 'sources'],
];
/** Sans ces liens la ligne ne veut rien dire : elle est mise de côté, sans bloquer le reste du paquet. */
const SYNC_NEEDED = ['family_children' => ['family_id', 'child_id'], 'media_links' => ['media_id'], 'source_links' => ['source_record_id']];
/** Lignes posées « sur n'importe quelle fiche » (entity_type + entity_id) : seulement sur ce qui est échangé. */
const SYNC_ENTITY = [
    'notes' => ['person' => 'persons', 'event' => 'events', 'family' => 'families', 'source' => 'sources', 'media' => 'media'],
    'media_links' => ['person' => 'persons', 'event' => 'events', 'family' => 'families', 'source' => 'sources'],
    'source_links' => ['person' => 'persons', 'event' => 'events', 'family' => 'families', 'media' => 'media'],
];
const SYNC_SKIP = ['id', 'uid', 'source_id', 'created_at', 'updated_at', 'is_bookmarked', 'is_start', 'portrait_media_id', 'surname_group_id', 'is_locked', 'confidence_media_id'];
/** Colonnes propres à une table : liens vers des tables non échangées (laissés vides chez l'autre), ou au contraire gardées. */
const SYNC_SKIP_TABLE = ['media' => ['place_id', 'correspondence_reply_to_media_id', 'archive_service_id'], 'sources' => ['archive_service_id'],
    'media_links' => ['media_tag_id']];

function sync_settings(PDO $pdo): array
{
    return ht_setting($pdo, 'lcnda-sync', ['base_uid' => '', 'author' => '', 'started_at' => '', 'last_export_at' => '', 'last_import_at' => '']);
}

function sync_table_ok(PDO $pdo, string $table): bool
{
    static $cache = [];
    return $cache[$table] ??= (bool) $pdo->query("SELECT 1 FROM pragma_table_info('{$table}') WHERE name='uid'")->fetchColumn();
}

function sync_columns(PDO $pdo, string $table): array
{
    static $cache = [];
    $skip = array_merge(SYNC_SKIP, SYNC_SKIP_TABLE[$table] ?? []); // (source_id : l'origine d'un import)
    return $cache[$table] ??= array_values(array_filter(array_column($pdo->query("PRAGMA table_info({$table})")->fetchAll(), 'name'), static fn($c) => !in_array($c, $skip, true)));
}

function sync_assign_uids(PDO $pdo): int
{
    // Une seule requête par table (une écriture par ligne bloquait la base plusieurs minutes sur une grande généalogie)
    $n = 0;
    foreach (SYNC_TABLES as $t) {
        if (!sync_table_ok($pdo, $t)) { continue; }
        if (!(int) $pdo->query("SELECT EXISTS(SELECT 1 FROM {$t} WHERE uid IS NULL OR uid='')")->fetchColumn()) { continue; }
        $n += (int) $pdo->exec("UPDATE {$t} SET uid=lower(hex(randomblob(10))) WHERE uid IS NULL OR uid=''");
    }
    return $n;
}

/** Lieux partagés : seulement ceux que la famille utilise (pas les dizaines de milliers de communes de référence). */
function sync_where(string $t): string
{
    return $t === 'places' ? ' WHERE id IN (SELECT place_id FROM events WHERE place_id IS NOT NULL)' : '';
}

/** 🔒 Un lien vers une ligne cachée ici (un lieu confidentiel) : l'autre garde celui qu'il a déjà, ni donné ni vidé ; rien s'il ne l'a jamais reçu */
function sync_hidden_ref(PDO $pdo, string $t, string $uid, string $col, string $ref, int $id): ?string
{
    $s = $pdo->prepare("SELECT 1 FROM main.{$ref} WHERE id=?"); $s->execute([$id]); $there = $s->fetchColumn(); $s->closeCursor();
    if (!$there) { return null; } // effacée pour de bon
    $s = $pdo->prepare('SELECT row_json FROM sync_snapshot WHERE tbl=? AND uid=?'); $s->execute([$t, $uid]); $old = json_decode((string) $s->fetchColumn(), true); $s->closeCursor();
    return is_array($old) && is_string($old[$col] ?? null) && $old[$col] !== '' ? $old[$col] : null;
}

/** Toutes les lignes partagées, sous une forme « portable » (liens par uid, type d'événement par son code). */
function sync_portable_rows(PDO $pdo): array
{
    $uidOf = [];
    $tables = array_values(array_filter(SYNC_TABLES, static fn($t) => sync_table_ok($pdo, $t)));
    foreach ($tables as $t) { foreach ($pdo->query("SELECT id, uid FROM {$t}" . sync_where($t)) as $r) { $uidOf[$t][(int) $r['id']] = (string) $r['uid']; } }
    $types = [];
    foreach ($pdo->query('SELECT id, slug, label, scope, gedcom_tag FROM event_types') as $r) { $types[(int) $r['id']] = $r; }
    $out = [];
    foreach ($tables as $t) {
        $cols = sync_columns($pdo, $t);
        foreach ($pdo->query('SELECT uid, ' . implode(',', array_map(static fn($c) => '"' . $c . '"', $cols)) . " FROM {$t}" . sync_where($t)) as $r) {
            $uid = (string) $r['uid']; unset($r['uid']);
            if ($uid === '') { continue; }
            foreach (SYNC_REFS[$t] ?? [] as $col => $ref) { $r[$col] = $r[$col] ? ($uidOf[$ref][(int) $r[$col]] ?? sync_hidden_ref($pdo, $t, $uid, $col, $ref, (int) $r[$col])) : null; }
            if ($t === 'events') { $et = $types[(int) $r['event_type_id']] ?? null; $r['event_type_id'] = $et ? ['slug' => $et['slug'], 'label' => $et['label'], 'scope' => $et['scope'], 'tag' => $et['gedcom_tag']] : null; }
            if (isset(SYNC_ENTITY[$t])) {
                $map = SYNC_ENTITY[$t];
                if (!isset($map[$r['entity_type']])) { continue; }
                $r['entity_id'] = $uidOf[$map[$r['entity_type']]][(int) $r['entity_id']] ?? null;
                if (!$r['entity_id']) { continue; }
            }
            ksort($r);
            $out[$t][$uid] = $r;
        }
    }
    return $out;
}

function sync_hash(array $row): string { return md5(json_encode($row, JSON_UNESCAPED_UNICODE)); }

/** Une citation notée par une ancienne version, qui n'envoyait pas la source citée : l'autre ordinateur ne l'a jamais reçue. */
function sync_old_citation(string $t, ?array $before): bool { return $t === 'source_links' && $before !== null && !array_key_exists('source_record_id', $before); }
function sync_old_same(array $a, array $b): bool { unset($a['source_id'], $a['source_record_id'], $b['source_id'], $b['source_record_id']); ksort($a); ksort($b); return sync_hash($a) === sync_hash($b); }

function sync_status(PDO $pdo): array
{
    $s = sync_settings($pdo);
    $pending = null;
    if ($s['base_uid'] !== '') { $pending = count(sync_diff($pdo)); }
    $log = $pdo->query('SELECT * FROM sync_packages ORDER BY id DESC LIMIT 20')->fetchAll();
    return $s + ['active' => $s['base_uid'] !== '', 'pending' => $pending, 'log' => $log];
}

/** Démarrer : identifiants communs sur toutes les fiches, et « photo » de l'état actuel (point de départ commun). */
function sync_start(PDO $pdo, array $data): array
{
    $s = sync_settings($pdo);
    $author = safe_text($data['author'] ?? '');
    if ($author === '') { throw new RuntimeException('Indique ton prénom (il apparaît dans les paquets que tu envoies).'); }
    if ($s['base_uid'] === '') {
        sync_assign_uids($pdo);
        sync_take_snapshot($pdo);
        $s['base_uid'] = bin2hex(random_bytes(8));
        $s['started_at'] = date('c');
    }
    $s['author'] = $author;
    ht_save_setting($pdo, 'lcnda-sync', $s);
    return sync_status($pdo);
}

/** Après avoir reçu la copie de la base du cousin : seulement changer le prénom de l'auteur. */
function sync_set_author(PDO $pdo, array $data): array
{
    $s = sync_settings($pdo);
    $s['author'] = safe_text($data['author'] ?? '') ?: $s['author'];
    ht_save_setting($pdo, 'lcnda-sync', $s);
    return sync_status($pdo);
}

function sync_take_snapshot(PDO $pdo, ?array $only = null): void
{
    // Toujours dans une transaction : des milliers d'écritures séparées tenaient la base verrouillée
    if (!$pdo->inTransaction()) { $pdo->beginTransaction(); try { sync_take_snapshot($pdo, $only); $pdo->commit(); } catch (Throwable $e) { $pdo->rollBack(); throw $e; } return; }
    $rows = sync_portable_rows($pdo);
    $ins = $pdo->prepare('INSERT OR REPLACE INTO sync_snapshot(tbl, uid, hash, row_json) VALUES(?,?,?,?)');
    if ($only === null) {
        $pdo->exec('DELETE FROM sync_snapshot');
        foreach ($rows as $t => $list) { foreach ($list as $uid => $r) { $ins->execute([$t, $uid, sync_hash($r), json_encode($r, JSON_UNESCAPED_UNICODE)]); } }
        return;
    }
    $del = $pdo->prepare('DELETE FROM sync_snapshot WHERE tbl=? AND uid=?');
    foreach ($only as [$t, $uid]) {
        if (isset($rows[$t][$uid])) { $ins->execute([$t, $uid, sync_hash($rows[$t][$uid]), json_encode($rows[$t][$uid], JSON_UNESCAPED_UNICODE)]); }
        else { $del->execute([$t, $uid]); }
    }
}

/** Ce qui a changé ici depuis le dernier envoi (ou le départ commun). */
function sync_diff(PDO $pdo): array
{
    sync_assign_uids($pdo);
    $rows = sync_portable_rows($pdo);
    $snap = [];
    foreach ($pdo->query('SELECT tbl, uid, hash, row_json FROM sync_snapshot') as $r) { $snap[$r['tbl']][$r['uid']] = $r; }
    $changes = [];
    foreach (SYNC_TABLES as $t) {
        foreach ($rows[$t] ?? [] as $uid => $r) {
            $old = $snap[$t][$uid] ?? null;
            if (!$old) { $changes[] = ['tbl' => $t, 'uid' => $uid, 'op' => 'create', 'before' => null, 'after' => $r]; }
            elseif ($old['hash'] !== sync_hash($r)) { $changes[] = ['tbl' => $t, 'uid' => $uid, 'op' => 'update', 'before' => json_decode($old['row_json'], true), 'after' => $r]; }
        }
    }
    foreach (array_reverse(SYNC_TABLES) as $t) {
        if ($t === 'places') { continue; } // un lieu qui n'est plus utilisé ici reste chez le cousin (données de référence)
        foreach ($snap[$t] ?? [] as $uid => $old) {
            if (!isset($rows[$t][$uid])) { $changes[] = ['tbl' => $t, 'uid' => $uid, 'op' => 'delete', 'before' => json_decode($old['row_json'], true), 'after' => null]; }
        }
    }
    return $changes;
}

/** Paquet de ce qui a changé ici ; la « photo » est mise à jour (ces changements ne repartiront plus). $extra : machine, etc. */
function sync_build_package(PDO $pdo, array $changes, array $extra = []): array
{
    $s = sync_settings($pdo);
    $package = ['format' => 'lcnda-changes', 'version' => 1, 'base_uid' => $s['base_uid'], 'package_uid' => bin2hex(random_bytes(8)), 'author' => $s['author'], 'created_at' => date('c')] + $extra + ['changes' => $changes];
    $own = !$pdo->inTransaction();
    if ($own) { $pdo->beginTransaction(); }
    try {
        sync_take_snapshot($pdo);
        $s['last_export_at'] = date('c');
        ht_save_setting($pdo, 'lcnda-sync', $s);
        $pdo->prepare("INSERT INTO sync_packages(direction, package_uid, author, change_count, summary) VALUES('sent', ?, ?, ?, ?)")->execute([$package['package_uid'], $s['author'], count($changes), sync_summary($changes)]);
        if ($own) { $pdo->commit(); }
    } catch (Throwable $e) { if ($own) { $pdo->rollBack(); } throw $e; }
    return $package;
}

function sync_export(PDO $pdo): never
{
    $s = sync_settings($pdo);
    if ($s['base_uid'] === '') { json_response(['error' => 'Le travail à deux n’est pas commencé sur cette base.'], 422); }
    // 🔒 le paquet part chez quelqu'un d'autre : sans les événements confidentiels ni ce qui leur est joint. Les uid sont posés
    // avant (les vues temporaires ne s'écrivent pas) ; une ligne cachée mais toujours là n'est pas envoyée comme « supprimée »,
    // et elle reste hors de la photo : rendue publique, elle partira comme un ajout.
    sync_assign_uids($pdo);
    if (!private_events_shadow($pdo)) { json_response(['error' => 'Export impossible : les événements confidentiels n’ont pas pu être retirés. Réessaie dans un instant.'], 503); }
    // 🔒 de même : les sources, notes, lieux, images confidentiels et les images 🙈 masquées ne partent pas (lib/visibilite.php)
    if (function_exists('vis_shadow') && !vis_shadow($pdo, true, true)) { json_response(['error' => 'Export impossible : les éléments confidentiels n’ont pas pu être retirés. Réessaie dans un instant.'], 503); }
    $changes = array_values(array_filter(sync_diff($pdo), static function (array $c) use ($pdo): bool {
        if (($c['op'] ?? '') !== 'delete' || !in_array($c['tbl'] ?? '', SYNC_TABLES, true)) { return true; }
        $q = $pdo->prepare('SELECT 1 FROM main.' . $c['tbl'] . ' WHERE uid=?'); $q->execute([(string) $c['uid']]);
        $gone = !$q->fetchColumn(); $q->closeCursor();
        return $gone;
    }));
    if (!$changes) { json_response(['error' => 'Aucune modification depuis le dernier paquet.'], 422); }
    $package = sync_build_package($pdo, $changes);
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="lcnda-modifications-' . preg_replace('/[^a-z0-9]+/i', '-', ascii_fold($s['author'] ?: 'paquet')) . '-' . date_ici('Ymd-His') . '.lcnda-changes.json"');
    echo json_encode($package, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function sync_summary(array $changes): string
{
    $count = [];
    $labels = ['persons' => 'fiche', 'events' => 'événement', 'families' => 'union', 'family_children' => 'lien enfant', 'places' => 'lieu', 'notes' => 'note',
        'sources' => 'source', 'media' => 'média', 'media_links' => 'lien de média', 'source_links' => 'citation de source'];
    $ops = ['create' => 'ajout', 'update' => 'modification', 'delete' => 'suppression'];
    foreach ($changes as $c) { if (!isset($ops[$c['op'] ?? ''], $labels[$c['tbl'] ?? ''])) { continue; } $k = $ops[$c['op']] . ' ' . $labels[$c['tbl']]; $count[$k] = ($count[$k] ?? 0) + 1; }
    return implode(', ', array_map(static fn($k, $n) => "{$n} {$k}" . ($n > 1 ? 's' : ''), array_keys($count), $count));
}

/** Titre lisible d'une ligne portable (pour la revue). */
function sync_label(array $byUid, string $t, ?array $r): string
{
    if (!$r) { return ''; }
    $person = static fn($uid) => $uid && isset($byUid['persons'][$uid]) ? trim(($byUid['persons'][$uid]['first_name'] ?? '') . ' ' . ($byUid['persons'][$uid]['last_name'] ?? '')) : '?';
    $media = static fn($uid) => $uid && isset($byUid['media'][$uid]) ? (string) ($byUid['media'][$uid]['title'] ?? '') : '';
    $source = static fn($uid) => $uid && isset($byUid['sources'][$uid]) ? (string) ($byUid['sources'][$uid]['title'] ?? '') : '';
    $on = static fn($r) => ($r['entity_type'] ?? '') === 'person' ? ' ' . i18n_fr_de($person($r['entity_id'] ?? null)) : '';
    return match ($t) {
        'persons' => trim(($r['first_name'] ?? '') . ' ' . ($r['last_name'] ?? '')) ?: 'Fiche sans nom',
        'places' => trim(($r['name'] ?? '') . (($r['county'] ?? '') ? ', ' . $r['county'] : '')),
        'families' => 'Union ' . i18n_fr_de($person($r['partner1_id'] ?? null)) . ' et ' . $person($r['partner2_id'] ?? null),
        'family_children' => 'Enfant ' . $person($r['child_id'] ?? null),
        'events' => ($r['event_type_id']['label'] ?? 'Événement') . (($r['person_id'] ?? null) ? ' ' . i18n_fr_de($person($r['person_id'])) : '') . (($r['date_text'] ?? '') ? ' (' . $r['date_text'] . ')' : ''),
        'notes' => 'Note' . (($r['title'] ?? '') ? ' « ' . $r['title'] . ' »' : '') . $on($r),
        'sources' => 'Source « ' . ((string) ($r['title'] ?? '') ?: 'sans titre') . ' »',
        'media' => 'Média « ' . ((string) ($r['title'] ?? '') ?: (string) ($r['filename'] ?? '') ?: 'sans titre') . ' »',
        'media_links' => 'Média ' . (($m = $media($r['media_id'] ?? null)) !== '' ? '« ' . $m . ' » ' : '') . 'relié' . $on($r),
        'source_links' => 'Source ' . (($m = $source($r['source_record_id'] ?? null)) !== '' ? '« ' . $m . ' » ' : '') . 'citée' . $on($r),
        default => $t,
    };
}

/**
 * Pour chaque changement d'un paquet : ce qui change et s'il y a conflit (« tu as aussi modifié la même chose »).
 * $local : sync_portable_rows() déjà lu (sinon relu). Chaque élément garde aussi mine / theirs / before (lignes entières).
 */
function sync_items(PDO $pdo, array $package, ?array $local = null): array
{
    $local ??= sync_portable_rows($pdo);
    $byUid = $local;
    foreach ($package['changes'] as $c) { if (is_array($c) && !empty($c['after']) && isset($c['tbl'], $c['uid'])) { $byUid[$c['tbl']][$c['uid']] ??= $c['after']; } }
    $items = [];
    foreach ($package['changes'] as $i => $c) {
        if (!is_array($c) || !in_array($c['tbl'] ?? '', SYNC_TABLES, true) || !in_array($c['op'] ?? '', ['create', 'update', 'delete'], true) || !is_string($c['uid'] ?? null)) { continue; }
        $c['after'] = is_array($c['after'] ?? null) ? $c['after'] : null; $c['before'] = is_array($c['before'] ?? null) ? $c['before'] : null;
        $mine = $local[$c['tbl']][$c['uid']] ?? null;
        $target = $c['after'];
        if ($mine !== null && $target !== null && (sync_hash($mine) === sync_hash($target) || (sync_old_citation($c['tbl'], $c['before']) && sync_old_same($target, $c['before'])))) { $state = 'same'; } // (renvoyée telle quelle après une mise à jour de l'app : rien n'a changé)
        elseif ($c['op'] === 'delete' && $mine === null) { $state = 'same'; }
        elseif ($c['op'] === 'create' && $mine === null) { $state = 'new'; }
        elseif ($c['op'] === 'update' && $mine === null) { $state = sync_old_citation($c['tbl'], $c['before']) ? 'new' : 'missing'; }
        elseif ($mine !== null && $c['before'] !== null && sync_hash($mine) !== sync_hash($c['before']) && !(sync_old_citation($c['tbl'], $c['before']) && sync_old_same($mine, $c['before']))) { $state = 'conflict'; }
        else { $state = 'ok'; }
        $fields = [];
        $from = $mine ?? $c['before'] ?? []; $to = $target ?? [];
        if ($c['op'] === 'update' || ($c['op'] === 'create' && $mine !== null)) {
            foreach ($to as $k => $v) {
                $a = $from[$k] ?? null;
                if (json_encode($a) !== json_encode($v)) { $fields[] = ['field' => $k, 'mine' => is_array($a) ? ($a['label'] ?? '') : $a, 'theirs' => is_array($v) ? ($v['label'] ?? '') : $v]; }
            }
        }
        $items[] = ['index' => (int) $i, 'tbl' => $c['tbl'], 'uid' => $c['uid'], 'op' => $c['op'], 'state' => $state, 'label' => sync_label($byUid, $c['tbl'], $target ?? $c['before'] ?? $mine), 'fields' => array_slice($fields, 0, 30),
            'mine' => $mine, 'theirs' => $target, 'before' => $c['before']];
    }
    return $items;
}

/** Contrôle la forme d'un paquet reçu ; renvoie un message d'erreur ou ''. */
function sync_package_problem(PDO $pdo, $package): string
{
    if (!is_array($package) || ($package['format'] ?? '') !== 'lcnda-changes' || !is_array($package['changes'] ?? null) || !array_is_list($package['changes'])) { return 'Ce fichier n’est pas un paquet de modifications LCNDA.'; }
    $s = sync_settings($pdo);
    if ($s['base_uid'] === '') { return 'Le travail à deux n’est pas commencé sur cette base : ouvre la copie reçue de ton cousin, ou commence le partage.'; }
    if (($package['base_uid'] ?? '') !== $s['base_uid']) { return 'Ce paquet vient d’une autre généalogie (pas de la même base de départ).'; }
    if (!is_string($package['package_uid'] ?? null) || !preg_match('/^[a-z0-9]{1,40}$/i', $package['package_uid'])) { return 'Ce paquet n’a pas d’identifiant lisible.'; }
    return '';
}

/** Lit un paquet reçu et prépare la revue : pour chaque changement, ce qui change et s'il y a conflit. */
function sync_preview(PDO $pdo, ?array $file): never
{
    if (!$file || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) { json_response(['error' => 'Fichier non reçu.'], 422); }
    sync_preview_package($pdo, json_decode((string) file_get_contents($file['tmp_name']), true));
}

function sync_preview_package(PDO $pdo, $package, array $extra = []): never
{
    $problem = sync_package_problem($pdo, $package);
    if ($problem !== '') { json_response(['error' => $problem], 422); }
    $already = $pdo->prepare("SELECT 1 FROM sync_packages WHERE package_uid=? AND direction='received'"); $already->execute([$package['package_uid']]);
    $items = array_map(static function ($it) { unset($it['mine'], $it['theirs'], $it['before']); return $it; }, sync_items($pdo, $package));
    $token = bin2hex(random_bytes(8));
    $dir = DATA_DIR . '/sync-inbox';
    if (!is_dir($dir)) { @mkdir($dir, 0775, true); }
    file_put_contents($dir . '/' . $token . '.json', json_encode($package, JSON_UNESCAPED_UNICODE));
    json_response(['token' => $token, 'author' => $package['author'] ?? '', 'created_at' => $package['created_at'] ?? '', 'already_received' => (bool) $already->fetchColumn(), 'items' => $items] + $extra);
}

/** Fiche verrouillée : le paquet ne la modifie pas, ni ses événements, ni ses notes (ceux du couple si l'un des deux est verrouillé). */
function sync_is_locked(PDO $pdo, string $t, ?int $localId): bool
{
    if (!$localId) { return false; }
    if ($t === 'persons') { return (bool) (int) $pdo->query('SELECT COALESCE(is_locked,0) FROM persons WHERE id=' . (int) $localId)->fetchColumn(); }
    if (!in_array($t, ['events', 'notes'], true)) { return false; }
    $lockSql = $t === 'events'
        ? 'SELECT 1 FROM events e LEFT JOIN families f ON f.id=e.family_id JOIN persons p ON p.id IN (e.person_id, f.partner1_id, f.partner2_id) WHERE e.id=? AND COALESCE(p.is_locked,0)=1 LIMIT 1'
        : "SELECT 1 FROM notes n JOIN persons p ON n.entity_type='person' AND p.id=n.entity_id WHERE n.id=? AND COALESCE(p.is_locked,0)=1 LIMIT 1";
    $lk = $pdo->prepare($lockSql); $lk->execute([(int) $localId]);
    return (bool) $lk->fetchColumn();
}

function sync_local_id(PDO $pdo, string $t, ?string $uid): ?int
{
    if (!$uid || !in_array($t, SYNC_TABLES, true)) { return null; }
    $s = $pdo->prepare("SELECT id FROM {$t} WHERE uid=?"); $s->execute([$uid]);
    $id = $s->fetchColumn();
    $s->closeCursor();
    return $id === false ? null : (int) $id;
}

function sync_event_type_id(PDO $pdo, ?array $et): ?int
{
    if (!$et || !isset($et['slug'], $et['label'], $et['scope'])) { return null; }
    $s = $pdo->prepare('SELECT id FROM event_types WHERE slug=?'); $s->execute([(string) $et['slug']]); $id = $s->fetchColumn();
    if ($id === false) { $s = $pdo->prepare('SELECT id FROM event_types WHERE label=? COLLATE NOCASE AND scope=?'); $s->execute([(string) $et['label'], (string) $et['scope']]); $id = $s->fetchColumn(); }
    if ($id === false) {
        $pdo->prepare("INSERT INTO event_types(scope, slug, label, gedcom_tag, icon, color, is_custom) VALUES(?,?,?,?, 'diamond', '#0066cc', 1)")->execute([(string) $et['scope'], (string) $et['slug'] . '-' . bin2hex(random_bytes(2)), (string) $et['label'], (string) ($et['tag'] ?? '')]);
        $id = $pdo->lastInsertId();
    }
    return (int) $id;
}

/**
 * Met une ligne portable en place (création, modification ou suppression), liens retrouvés par uid.
 * Renvoie 'applied', 'locked' (fiche verrouillée), 'missing' (une fiche liée manque) ou 'none' (rien à supprimer).
 */
function sync_apply_row(PDO $pdo, string $t, string $uid, string $op, ?array $r, array &$errors, bool $checkLinks = false, ?int &$change = null): string
{
    if (!in_array($t, SYNC_TABLES, true) || !sync_table_ok($pdo, $t)) { return 'none'; }
    $localId = sync_local_id($pdo, $t, $uid);
    if (sync_is_locked($pdo, $t, $localId)) { return 'locked'; }
    if ($op === 'delete' || $r === null) {
        if (!$localId) { return 'none'; }
        $change = sync_delete_row($pdo, $t, $localId);
        return 'applied';
    }
    $cols = sync_columns($pdo, $t);
    $row = [];
    foreach ($cols as $col) { if (array_key_exists($col, $r)) { $v = $r[$col]; $row[$col] = is_array($v) ? json_encode($v, JSON_UNESCAPED_UNICODE) : $v; } }
    $missing = false;
    foreach (SYNC_REFS[$t] ?? [] as $col => $ref) {
        if (!empty($r[$col])) { $id = sync_local_id($pdo, $ref, (string) $r[$col]); if ($id === null) { $missing = true; } $row[$col] = $id; }
        elseif (in_array($col, SYNC_NEEDED[$t] ?? [], true)) { $missing = true; }
    }
    if ($t === 'events') { $row['event_type_id'] = sync_event_type_id($pdo, is_array($r['event_type_id'] ?? null) ? $r['event_type_id'] : null); if (!$row['event_type_id']) { $missing = true; } }
    if (isset(SYNC_ENTITY[$t])) {
        $map = SYNC_ENTITY[$t];
        $row['entity_id'] = isset($map[$r['entity_type'] ?? '']) ? sync_local_id($pdo, $map[$r['entity_type']], (string) ($r['entity_id'] ?? '')) : null;
        if (!$row['entity_id']) { $missing = true; }
    }
    if ($missing) { $errors[] = sync_label([], $t, $r) . ' : une fiche liée manque (refusée ou pas encore reçue)'; return 'missing'; }
    if (!$row) { return 'none'; }
    if ($checkLinks && ($why = sync_link_problem($pdo, $t, $localId, $row)) !== '') { $errors[] = $why; return 'missing'; }
    if ($localId) {
        $pdo->prepare("UPDATE {$t} SET " . implode(',', array_map(static fn($k) => '"' . $k . '"=?', array_keys($row))) . ' WHERE id=?')->execute([...array_values($row), $localId]);
    } else {
        $pdo->prepare("INSERT INTO {$t}(" . implode(',', array_map(static fn($k) => '"' . $k . '"', array_keys($row))) . ',uid) VALUES(' . implode(',', array_fill(0, count($row) + 1, '?')) . ')')->execute([...array_values($row), $uid]);
        $localId = (int) $pdo->lastInsertId();
    }
    if ($t === 'persons' && function_exists('rebuild_search')) { try { rebuild_search($pdo, $localId); } catch (Throwable $_) {} }
    return 'applied';
}

/** Une suppression reçue se fait comme à la main : mêmes nettoyages, et le journal garde de quoi tout remettre. Renvoie son n° dans le journal (0 : une simple ligne). */
const SYNC_DELETE = ['persons' => ['delete_person', 'id', 'person'], 'events' => ['delete_event', 'id', 'event'], 'media' => ['delete_media', 'media_id', 'media'], 'sources' => ['delete_source', 'id', 'source'], 'notes' => ['delete_note', 'id', 'note']];
function sync_delete_row(PDO $pdo, string $t, int $id): int
{
    [$fn, $key, $kind] = SYNC_DELETE[$t] ?? ['', '', ''];
    if ($fn === '' || !function_exists($fn)) { $pdo->prepare("DELETE FROM {$t} WHERE id=?")->execute([$id]); return 0; }
    $fn($pdo, [$key => $id]);
    $s = $pdo->prepare("SELECT max(id) FROM change_log WHERE action='delete' AND entity_type=? AND entity_id=?"); $s->execute([$kind, $id]);
    return (int) $s->fetchColumn();
}

/** ↶ d'une suppression reçue : l'élément revient avec son numéro et tout ce qui y était relié ici. Impossible (un lien n'existe plus) : la ligne seule sera remise. */
function sync_undelete(PDO $pdo, int $change): void
{
    $s = $pdo->prepare("SELECT * FROM change_log WHERE id=? AND action='delete'"); $s->execute([$change]); $c = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    $fn = 'restore_deleted_' . (string) ($c['entity_type'] ?? '');
    if (!$c || !in_array($c['entity_type'], array_column(SYNC_DELETE, 2), true) || !function_exists($fn)) { return; }
    $pdo->exec('SAVEPOINT sync_remet');
    try { $fn($pdo, $c, json_decode((string) $c['before_json'], true) ?: []); }
    catch (Throwable) { $pdo->exec('ROLLBACK TO sync_remet'); }
    $pdo->exec('RELEASE sync_remet');
}

/** Un lien reçu qui ferait de quelqu'un son propre ancêtre ou son propre conjoint : la phrase à montrer (sinon ''). */
function sync_link_problem(PDO $pdo, string $t, ?int $localId, array $row): string
{
    if (($t !== 'families' && $t !== 'family_children') || !function_exists('person_is_ancestor_of')) { return ''; }
    require_once __DIR__ . '/imports.php';
    if ($t === 'families') {
        $parents = array_map('intval', [$row['partner1_id'] ?? 0, $row['partner2_id'] ?? 0]);
        if ($parents[0] && $parents[0] === $parents[1]) { return import_self_couple_message($pdo, $parents[0]); }
        $s = $pdo->prepare('SELECT child_id FROM family_children WHERE family_id=?'); $s->execute([(int) $localId]); $children = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    } else {
        $s = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $s->execute([(int) ($row['family_id'] ?? 0)]);
        $parents = array_map('intval', array_values($s->fetch() ?: [])); $s->closeCursor(); $children = [(int) ($row['child_id'] ?? 0)];
    }
    foreach ($children as $c) { foreach (array_filter($parents) as $p) { if (import_link_loops($pdo, $c, $p)) { return import_loop_message($pdo, $c, $p); } } }
    return '';
}

/**
 * Applique les changements choisis d'un paquet (sans transaction ni copie de sécurité : c'est à l'appelant).
 * $local (lignes portables d'avant) permet de garder de quoi tout remettre (« ↶ Annuler » des deux ordinateurs).
 */
function sync_apply_core(PDO $pdo, array $changes, array $acceptedIdx, ?array $local = null): array
{
    $accepted = array_fill_keys(array_map('intval', $acceptedIdx), true);
    $applied = 0; $errors = []; $touched = []; $undo = []; $locked = 0;
    $order = array_flip(SYNC_TABLES);
    $indexed = [];
    foreach ($changes as $i => $c) { if (isset($accepted[$i]) && is_array($c) && isset($order[$c['tbl'] ?? '']) && is_string($c['uid'] ?? null) && in_array($c['op'] ?? '', ['create', 'update', 'delete'], true)) { $indexed[] = [$i, $c]; } }
    usort($indexed, static function ($a, $b) use ($order) {
        $da = $a[1]['op'] === 'delete' ? 1 : 0; $db = $b[1]['op'] === 'delete' ? 1 : 0;
        if ($da !== $db) { return $da <=> $db; }
        return $da ? $order[$b[1]['tbl']] <=> $order[$a[1]['tbl']] : $order[$a[1]['tbl']] <=> $order[$b[1]['tbl']];
    });
    // un lien refusé est essayé une seconde fois à la fin : le cousin a pu retourner un lien père–fils (l'ancien lien n'est retiré qu'après)
    $later = []; $last = count($indexed);
    for ($n = 0; $n < count($indexed) + count($later); $n++) {
        [$i, $c] = $indexed[$n] ?? $later[$n - $last];
        $t = $c['tbl']; $why = []; $change = 0;
        $res = sync_apply_row($pdo, $t, $c['uid'], $c['op'], $c['op'] === 'delete' ? null : (is_array($c['after'] ?? null) ? $c['after'] : null), $why, true, $change);
        if ($res === 'locked') { $locked++; continue; }
        if ($res === 'missing') { if ($n < $last) { $later[] = [$i, $c]; } else { $errors = array_merge($errors, $why); } continue; }
        if ($res === 'applied') {
            $applied++;
            if ($local !== null) { $undo[] = ['tbl' => $t, 'uid' => $c['uid'], 'row' => $local[$t][$c['uid']] ?? null] + ($change ? ['change' => $change] : []); }
        }
        $touched[] = [$t, $c['uid']];
    }
    return ['applied' => $applied, 'errors' => $errors, 'locked_skipped' => $locked, 'touched' => $touched, 'undo' => $undo, 'indexed' => $indexed];
}

/** Applique les changements acceptés (copie de sécurité complète avant). */
function sync_apply(PDO $pdo, array $data): never
{
    $token = preg_replace('/[^a-f0-9]/', '', (string) ($data['token'] ?? ''));
    $path = DATA_DIR . '/sync-inbox/' . $token . '.json';
    if ($token === '' || !is_file($path)) { json_response(['error' => 'Paquet introuvable : recharge-le.'], 422); }
    $package = json_decode((string) file_get_contents($path), true);
    if (!is_array($package) || !is_array($package['changes'] ?? null)) { json_response(['error' => 'Paquet illisible : recharge-le.'], 422); }
    $backupDir = DATA_DIR . '/backups';
    if (!is_dir($backupDir)) { @mkdir($backupDir, 0775, true); }
    db_copy_to($pdo, $backupDir . '/genealogie-backup-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '-avant-fusion-paquet.db');
    $pdo->beginTransaction();
    try {
        $res = sync_apply_core($pdo, $package['changes'], is_array($data['accepted'] ?? null) ? $data['accepted'] : []);
        sync_take_snapshot($pdo, $res['touched']);
        $s = sync_settings($pdo); $s['last_import_at'] = date('c'); ht_save_setting($pdo, 'lcnda-sync', $s);
        $pdo->prepare("INSERT INTO sync_packages(direction, package_uid, author, change_count, accepted_count, summary) VALUES('received', ?, ?, ?, ?, ?)")
            ->execute([(string) ($package['package_uid'] ?? ''), (string) ($package['author'] ?? ''), count($package['changes']), $res['applied'], sync_summary(array_map(static fn($x) => $x[1], $res['indexed']))]);
        log_change($pdo, 'meta', 0, 'update', 'Paquet de modifications de ' . ($package['author'] ?? '?') . ' : ' . $res['applied'] . ' changement(s) accepté(s) sur ' . count($package['changes']));
        if (function_exists('sd_after_manual_apply')) { sd_after_manual_apply($pdo, $package, $res['touched']); } // 🔄 deux ordinateurs : paquet mis de côté puis revu
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        json_response(['error' => 'Rien n’a été appliqué : ' . (function_exists('readable_error_message') ? readable_error_message($e) : $e->getMessage())], 500);
    }
    @unlink($path);
    json_response(['ok' => true, 'applied' => $res['applied'], 'errors' => $res['errors'], 'locked_skipped' => $res['locked_skipped']]);
}
