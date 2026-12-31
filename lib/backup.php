<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * Sauvegarde complète (base + médias) et ouverture d'une base existante.
 *
 * - export_full_backup() : un .zip avec la base (instantané VACUUM INTO), tous les fichiers de MEDIA_DIR et un
 *   petit fichier de description. Les photos sont stockées sans recompression (rapide, aucune perte).
 * - restore_package_upload() : depuis l'écran d'installation, ouvre un fichier .db/.sqlite exporté par l'application,
 *   ou une sauvegarde complète .zip (base + médias). Appelé AVANT db() : aucune connexion n'est ouverte sur la base
 *   remplacée. Refusé si une généalogie (au moins une personne) est déjà ouverte : on ne remplace jamais des données.
 */

const BACKUP_MARKER = 'lcnda-sauvegarde.json';
const BACKUP_MEDIA_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'heic', 'heif', 'tif', 'tiff', 'bmp',
    'pdf', 'mp3', 'm4a', 'aac', 'wav', 'aif', 'aiff', 'aifc', 'ogg', 'flac', 'mov', 'mp4', 'm4v', 'webm', 'avi', 'mkv'];
/** Ce que l'app range aussi elle-même dans les médias : documents et tableurs (« Lots », traitement de texte), livres EPUB, sons de « Ma musique »,
 *  courriels d'une enquête, archives faites par « Compresser ». Une sorte ajoutée à un de ces outils s'ajoute ici : sinon une sauvegarde ne la rend pas. */
const BACKUP_MEDIA_DOCUMENTS = ['docx', 'odt', 'rtf', 'md', 'txt', 'html', 'xlsx', 'ods', 'csv', 'eml', 'epub', 'opus', 'oga', 'ogv',
    'zip', '7z', 'tar', 'gz', 'bz2', 'xz', 'zst', 'lz4', 'lz', 'lzma', 'z', 'iso', 'cpio', 'warc'];

/**
 * 🔒 Un nom de fichier venu d'un fichier reçu (paquet MacFamilyTree, archive d'un dossier de succession, dossier partagé à deux
 * ordinateurs) avant de l'écrire dans les médias : seulement une photo, un son, une vidéo, un PDF ou un document (comme « Lots » et
 * le traitement de texte en rangent). Jamais « .php », « .phtml », « .svg », « .js »… : sous Apache (MAMP, XAMPP), le dossier media/
 * est servi par Apache, un script ou un dessin piégé déposé là s'exécuterait ou s'ouvrirait avec les droits de l'app.
 */
function media_import_name_ok(string $name): bool
{
    $ext = strtolower(pathinfo(str_replace('\\', '/', $name), PATHINFO_EXTENSION));
    // les documents rangés par « Lots » (lib/lots.php) et le traitement de texte ; un .html n'y est jamais servi comme une page (router.php, .htaccess)
    if (in_array($ext, BACKUP_MEDIA_EXTENSIONS, true)) { return true; }
    return in_array($ext, BACKUP_MEDIA_DOCUMENTS, true) && !preg_match('/\.(php\d?|phtml|pht|phar|phps|svgz?|m?js)\./i', basename(str_replace('\\', '/', $name)));
}

/** Fichiers de médias à sauvegarder (chemin relatif à MEDIA_DIR ⇒ chemin absolu), sans fichiers cachés. */
function backup_media_files(): array
{
    $files = [];
    if (!is_dir(MEDIA_DIR)) { return $files; }
    $base = rtrim(str_replace('\\', '/', MEDIA_DIR), '/') . '/';
    $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(MEDIA_DIR, FilesystemIterator::SKIP_DOTS));
    foreach ($iterator as $info) {
        if (!$info->isFile()) { continue; }
        $path = str_replace('\\', '/', $info->getPathname());
        $relative = substr($path, strlen($base));
        if ($relative === '' || preg_match('#(^|/)\.#', $relative)) { continue; }
        $files[$relative] = $info->getPathname();
    }
    ksort($files, SORT_STRING);
    return $files;
}

/**
 * 📦 Ce que la base désigne sans que ce soit rangé avec les médias : photos du téléphone en attente (« À trier »), photos jointes aux propositions de la
 * famille, objets 3D des maisons. Dans une sauvegarde : « annexes/<dossier>/<nom> ». Nom du dossier ⇒ [où il est ici, la règle de nom de l'app].
 */
function backup_side_dirs(?string $data = null): array
{
    $data ??= DATA_DIR; $photo = '/^[a-f0-9]{32}(-v)?\.(jpg|png|webp|avif)$/';
    return ['a-trier' => [$data . '/a-trier', $photo], 'famille-propositions' => [$data . '/famille-propositions', $photo],
        'house-models' => [SHARED_DATA_DIR . '/house-models', '/^[a-f0-9]{32}\.(obj|stl|glb|gltf|mtl)$/'],
        'originaux-photos' => [$data . '/originaux-photos', '/^[a-f0-9]{32}\.(jpg|png|webp|gif|avif|heic)$/']]; // 📷 photos avant rotation, HEIC d'origine
}

/** Ces fichiers, pour une base (« dossier/nom » ⇒ chemin). Les objets 3D sont communs à toutes les généalogies : seulement ceux de cette base. */
function backup_side_files(PDO $pdo, ?string $data = null): array
{
    $out = [];
    foreach (backup_side_dirs($data) as $dir => [$path, $rule]) {
        $names = is_dir($path) ? (@scandir($path) ?: []) : [];
        if ($dir === 'house-models' && $names) {
            try { $names = array_intersect($names, $pdo->query('SELECT filename FROM house_models')->fetchAll(PDO::FETCH_COLUMN)); } catch (Throwable) { $names = []; }
        }
        foreach ($names as $n) { if (preg_match($rule, $n) && is_file($path . '/' . $n)) { $out[$dir . '/' . $n] = $path . '/' . $n; } }
    }
    return $out;
}

/** Où va ce fichier d'une sauvegarde (« …annexes/<dossier>/<nom> ») ? Vide si ce n'en est pas un. $data : une autre généalogie que celle qui est ouverte. */
function backup_side_target(string $name, ?string $data = null): string
{
    if (!preg_match('#(?:^|/)annexes/([a-z-]+)/([^/]+)$#D', $name, $m)) { return ''; }
    $d = backup_side_dirs($data)[$m[1]] ?? null;
    return $d && preg_match($d[1] . 'D', $m[2]) ? $d[0] . '/' . $m[2] : '';
}

/**
 * Les fichiers gardés à côté d'une copie automatique (« media » et « annexes ») et absents d'ici : remis à leur place, jamais par-dessus un fichier présent.
 * $only : seulement ces médias (leur nom dans la base) ; null = tous. Rend [combien, ceux que l'app ne range pas, ceux qui n'ont pas pu l'être].
 */
function backup_files_beside(string $folder, array &$written, ?array $only = null): array
{
    $n = 0; $refused = []; $failed = []; $only = $only === null ? null : array_flip($only);
    foreach (['media', 'annexes'] as $sub) {
        $root = str_replace('\\', '/', $folder) . '/' . $sub;
        if (!is_dir($root) || is_link($root)) { continue; }
        foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS)) as $info) {
            if (!$info->isFile() || $info->isLink()) { continue; }
            $rel = substr(str_replace('\\', '/', $info->getPathname()), strlen($root) + 1);
            if (preg_match('#(^|/)\.#', $rel) || str_ends_with($rel, '.part')) { continue; }
            if ($sub === 'annexes') { $to = $only === null ? backup_side_target('annexes/' . $rel) : ''; if ($to === '') { continue; } }
            elseif ($only !== null && !isset($only[$rel])) { continue; }
            elseif (media_import_name_ok($rel)) { $to = MEDIA_DIR . '/' . $rel; }
            else { $refused[] = basename($rel); continue; }
            if (is_file($to)) { continue; }
            if ((is_dir(dirname($to)) || @mkdir(dirname($to), 0775, true)) && @copy($info->getPathname(), $to . '.part') && @filesize($to . '.part') === $info->getSize() && @rename($to . '.part', $to)) {
                @touch($to, $info->getMTime()); $written[] = $to; $n++;
            } else { @unlink($to . '.part'); $failed[] = $rel; }
        }
    }
    return [$n, $refused, $failed];
}

/**
 * Sauvegarde complète (.zip). Avec un mot de passe ($password, 8 caractères au moins), chaque fichier est chiffré en
 * AES-256 (zip standard) : sans le mot de passe, la base et les photos sont illisibles. Seul le LISEZ-MOI reste en clair.
 * Le mot de passe n'est jamais enregistré : s'il est perdu, la sauvegarde ne peut plus être ouverte.
 */
function export_full_backup(PDO $pdo, string $password = ''): never
{
    @set_time_limit(0);
    require_once __DIR__ . '/export_diag.php'; // 🔎 si elle rate : pourquoi ; &prepare=1 : préparée d'abord, envoyée ensuite
    if ($password !== '' && mb_strlen($password) < 8) { json_response(['error' => 'Le mot de passe doit faire au moins 8 caractères.'], 422); }
    if ($password !== '' && !defined('ZipArchive::EM_AES_256')) { json_response(['error' => 'Le chiffrement des sauvegardes n’est pas disponible sur cet ordinateur.'], 500); }
    $tmpDir = sys_get_temp_dir() . '/lcnda-sauvegarde-' . bin2hex(random_bytes(6));
    if (!mkdir($tmpDir, 0700, true) && !is_dir($tmpDir)) {
        json_response(['error' => 'Impossible de créer le dossier temporaire de la sauvegarde.', 'why' => 'disk', 'free' => export_free()], 507);
    }
    $dbCopy = $tmpDir . '/genealogie.db';
    $zipPath = $tmpDir . '/sauvegarde.zip';
    register_shutdown_function(static fn() => export_dir_drop($tmpDir));
    $media = backup_media_files();
    $side = backup_side_files($pdo);
    // 📦 polices importées, réglages proposés, registre des factures (lib/sauvegarde_communs.php) : le registre nomme des clients de toutes
    // les généalogies, jamais en clair quand l'une d'elles est protégée
    require_once __DIR__ . '/sauvegarde_communs.php';
    $commDir = comm_tmp();
    register_shutdown_function(static fn() => comm_tmp_drop($commDir));
    $register = $password !== '' || !function_exists('sa_any_locked') || !sa_any_locked();
    try { comm_write($commDir, $register); }
    catch (PDOException $e) { throw $e; } // la base ou le disque : dit simplement, avec la raison (fin d'api.php)
    catch (Throwable $e) { json_response(['error' => 'Sauvegarde complète impossible : ' . $e->getMessage(), 'why' => export_why($e)], 500); }
    $comm = comm_list($commDir);
    $mediaBytes = 0;
    foreach (array_merge(array_values($media), array_values($side), array_values($comm)) as $absolute) { $mediaBytes += (int) @filesize($absolute); }
    $dbBytes = (int) @filesize(DB_PATH);
    $free = @disk_free_space($tmpDir);
    if ($free !== false && $free < ($mediaBytes + 2 * $dbBytes) * 1.1) {
        export_no_room(i18n_t('Pas assez d’espace disque pour préparer la sauvegarde complète (il faut environ {n} Mo libres).', ['n' => round(($mediaBytes + 2 * $dbBytes) / 1048576)]), (int) (($mediaBytes + 2 * $dbBytes) * 1.1));
    }
    try {
        $pdo->exec('VACUUM main INTO ' . $pdo->quote($dbCopy));
        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('Impossible de créer l’archive.');
        }
        $counts = [];
        foreach (['persons', 'families', 'events', 'media', 'notes', 'sources'] as $table) {
            $counts[$table] = (int) $pdo->query("SELECT count(*) FROM {$table}")->fetchColumn();
        }
        $zip->addFromString(BACKUP_MARKER, json_encode([
            'application' => 'LCNDA — Carnet numérique des ancêtres',
            'created_at' => date(DATE_ATOM),
            'schema_version' => (int) $pdo->query('PRAGMA user_version')->fetchColumn(),
            'counts' => $counts,
            'media_files' => count($media),
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $zip->addFromString('LISEZ-MOI.txt', "Sauvegarde complète du Carnet numérique des ancêtres (LCNDA).\n\n"
            . "genealogie.db : la base (personnes, événements, notes, sources…).\nmedia/ : les photos, documents, sons et vidéos.\n"
            . ($comm ? "communs/ : les polices importées, les réglages proposés aux autres appareils, le registre des devis et factures.\n" : '')
            . ($side ? "annexes/ : les photos du téléphone et de la famille encore à trier, les objets 3D des maisons.\n\n" : "\n")
            . "Pour la rouvrir : sur l'écran de démarrage de LCNDA, « Importer un fichier » et choisir ce .zip.\n"
            . ($password !== '' ? "\nCette sauvegarde est PROTÉGÉE PAR UN MOT DE PASSE (chiffrement AES-256) : LCNDA le demandera à l'ouverture.\n"
                . "Hors de LCNDA, l'utilitaire d'archives de macOS ne sait pas l'ouvrir : utiliser Keka (Mac) ou 7-Zip (Windows, Linux).\n"
                . "Sans le mot de passe, personne ne peut lire son contenu, pas même toi : garde-le en lieu sûr.\n" : ''));
        $zip->addFile($dbCopy, 'genealogie.db'); $zip->setCompressionName('genealogie.db', ZipArchive::CM_DEFLATE, 6); // (sans réglage : quatre fois plus long, pour la même taille)
        foreach ($media as $relative => $absolute) {
            $zip->addFile($absolute, 'media/' . $relative);
            // Les photos et vidéos sont déjà compressées : les stocker telles quelles est bien plus rapide.
            $zip->setCompressionName('media/' . $relative, ZipArchive::CM_STORE);
        }
        foreach ($side as $relative => $absolute) {
            $zip->addFile($absolute, 'annexes/' . $relative);
            if (preg_match('/\.(jpe?g|png|gif|webp|heic|mp3|m4a|mp4|mov|webm|ogg)$/i', $relative)) { $zip->setCompressionName('annexes/' . $relative, ZipArchive::CM_STORE); }
        }
        foreach ($comm as $relative => $absolute) { $zip->addFile($absolute, 'communs/' . $relative); }
        if ($password !== '') {
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $entry = (string) $zip->getNameIndex($i);
                if ($entry === 'LISEZ-MOI.txt') { continue; }
                if (!$zip->setEncryptionIndex($i, ZipArchive::EM_AES_256, $password)) { throw new RuntimeException('Chiffrement impossible : ' . $entry); }
            }
        }
        if (!$zip->close()) { throw new RuntimeException('Écriture de l’archive impossible.'); }
    } catch (PDOException $e) {
        throw $e;
    } catch (Throwable $e) {
        $why = export_why($e);
        json_response(['error' => 'Sauvegarde complète impossible : ' . $e->getMessage(), 'why' => $why !== 'refused' ? $why : (export_free() < 50 * 1048576 ? 'disk' : 'unknown')], 500);
    }
    clearstatcache(true, $zipPath);
    $zipName = 'LCNDA-sauvegarde-complete-' . ($password !== '' ? 'protegee-' : '') . date_ici('Ymd-His') . '.zip';
    if (export_prepare()) { // relue avant d'être donnée : la copie de la base s'ouvre, les photos y sont
        [$found, $missing] = export_photos($pdo, 0);
        $z = new ZipArchive(); $in = 0; $whole = $z->open($zipPath, ZipArchive::RDONLY) === true && (int) ($z->statName('genealogie.db')['size'] ?? -1) === (int) filesize($dbCopy);
        if ($whole) { for ($i = 0; $i < $z->numFiles; $i++) { if (str_starts_with((string) $z->getNameIndex($i), 'media/')) { $in++; } } $z->close(); }
        if (!$whole || $in !== count($media)) { json_response(['error' => 'Sauvegarde complète impossible : ' . 'Écriture de l’archive impossible.', 'why' => 'unknown'], 500); }
        export_pret($zipPath, $zipName, 'application/zip', ['compte' => ['persons' => $counts['persons'], 'events' => $counts['events'], 'media' => $found + $missing],
            'lu' => export_base_lue($dbCopy) + ['media' => $found], 'missing' => $missing]);
    }
    $size = (int) filesize($zipPath);
    ignore_user_abort(true);
    while (ob_get_level() > 0) { ob_end_clean(); }
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="' . $zipName . '"');
    header('Content-Length: ' . $size);
    header('Cache-Control: no-store');
    readfile($zipPath);
    exit;
}

/**
 * 🔐 Copie protégée d'une base (sans les médias) : un .zip au même format que la sauvegarde complète protégée (AES-256,
 * seul le LISEZ-MOI en clair), qui se rouvre par « Importer un fichier » avec le mot de passe. Pour une généalogie verrouillée,
 * c'est la seule copie qui quitte son dossier (lib/sauvegarde_auto.php : sa_protected_copy).
 */
function backup_protected_db_zip(string $dbPath, string $dest, string $password): void
{
    if ($password === '' || !defined('ZipArchive::EM_AES_256')) { throw new RuntimeException('Le chiffrement des sauvegardes n’est pas disponible sur cet ordinateur.'); }
    $tmpDir = sys_get_temp_dir() . '/lcnda-protegee-' . bin2hex(random_bytes(6));
    if (!@mkdir($tmpDir, 0700, true) && !is_dir($tmpDir)) { throw new RuntimeException('Impossible de créer le dossier temporaire de la sauvegarde.'); }
    $copy = $tmpDir . '/genealogie.db';
    $part = $dest . '.part';
    try {
        $src = new PDO('sqlite:' . $dbPath, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $src->exec('PRAGMA busy_timeout = 30000');
        $src->exec('VACUUM main INTO ' . $src->quote($copy));
        $version = (int) $src->query('PRAGMA user_version')->fetchColumn();
        $src = null;
        $zip = new ZipArchive();
        if ($zip->open($part, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) { throw new RuntimeException('Impossible de créer l’archive.'); }
        $zip->addFromString(BACKUP_MARKER, json_encode(['application' => 'LCNDA — Carnet numérique des ancêtres', 'created_at' => date(DATE_ATOM), 'schema_version' => $version, 'protected' => true, 'media_files' => 0], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $zip->addFromString('LISEZ-MOI.txt', "Copie protégée d'une généalogie du Carnet numérique des ancêtres (LCNDA), sans les photos.\n\n"
            . "Elle est chiffrée (AES-256) avec le mot de passe de cette généalogie. Pour la rouvrir : écran de démarrage de LCNDA, « Importer un fichier ».\n");
        $zip->addFile($copy, 'genealogie.db'); $zip->setCompressionName('genealogie.db', ZipArchive::CM_DEFLATE, 6);
        for ($i = 0; $i < $zip->numFiles; $i++) {
            if ((string) $zip->getNameIndex($i) === 'LISEZ-MOI.txt') { continue; }
            if (!$zip->setEncryptionIndex($i, ZipArchive::EM_AES_256, $password)) { throw new RuntimeException('Chiffrement impossible.'); }
        }
        if (!$zip->close()) { throw new RuntimeException('Écriture de l’archive impossible.'); }
        if (!@rename($part, $dest)) { throw new RuntimeException('Impossible de nommer la copie.'); }
    } finally {
        if (is_file($copy)) { @unlink($copy); }
        if (is_file($part)) { @unlink($part); }
        @rmdir($tmpDir);
    }
}

/** Vrai si le fichier envoyé doit être ouvert comme base (et non importé dans la base actuelle). */
function is_restore_upload(array $file): bool
{
    $ext = strtolower(pathinfo((string) ($file['name'] ?? ''), PATHINFO_EXTENSION));
    if (in_array($ext, ['db', 'sqlite'], true)) { return true; }
    if ($ext !== 'zip') { return false; }
    $zip = new ZipArchive();
    if ($zip->open((string) $file['tmp_name']) !== true) { return false; }
    $hasDb = false; $other = false;
    for ($i = 0; $i < $zip->numFiles; $i++) {
        $base = basename((string) $zip->getNameIndex($i));
        if ($base === BACKUP_MARKER) { $zip->close(); return true; }
        if (preg_match('/\.(db|sqlite)$/i', $base)) { $hasDb = true; }
        if (preg_match('/\.(ged|gedcom)$/i', $base) || $base === 'database') { $other = true; }
    }
    $zip->close();
    return $hasDb && !$other;
}

/** Contrôle qu'un fichier est bien une base de l'application, lisible et intacte. Renvoie le nombre de personnes. */
/**
 * Une base reçue d'ailleurs ne garde ni déclencheur (TRIGGER) ni vue : l'app n'en crée aucun, et un déclencheur
 * caché pourrait modifier la base à chaque enregistrement (réécrire un réglage, renommer une fiche…).
 */
function backup_strip_triggers(string $path): int
{
    $db = new PDO('sqlite:' . $path, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $removed = 0;
    foreach ($db->query("SELECT type, name FROM sqlite_master WHERE type IN ('trigger','view')")->fetchAll(PDO::FETCH_ASSOC) as $o) {
        $db->exec('DROP ' . ($o['type'] === 'view' ? 'VIEW' : 'TRIGGER') . ' IF EXISTS "' . str_replace('"', '""', (string) $o['name']) . '"');
        $removed++;
    }
    $db = null;
    return $removed;
}

function validate_restore_database(string $path): array
{
    try {
        $check = new PDO('sqlite:' . $path, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $tables = $check->query("SELECT name FROM sqlite_master WHERE type='table'")->fetchAll(PDO::FETCH_COLUMN);
    } catch (Throwable) {
        throw new RuntimeException('Ce fichier n’est pas une base SQLite lisible.');
    }
    $missing = array_diff(['persons', 'families', 'events', 'event_types', 'places', 'media', 'notes'], $tables);
    if ($missing) {
        throw new RuntimeException('Ce fichier n’est pas une base du Carnet numérique des ancêtres (tables absentes : ' . implode(', ', $missing) . ').');
    }
    $check = null;
    try { return validate_restore_content($path); }
    catch (PDOException $e) { // lisible au début, abîmée plus loin : la phrase parle de cette sauvegarde, pas de la généalogie ouverte
        if (!in_array((int) ($e->errorInfo[1] ?? 0), [11, 26], true)) { throw $e; }
        throw new RuntimeException(i18n_t('Cette sauvegarde est abîmée (clé USB ou disque qui s’use ?) : sa base ne peut pas être ouverte. Essaie une autre sauvegarde.'), 0, $e);
    }
}

function validate_restore_content(string $path): array
{
    backup_strip_triggers($path);
    $check = new PDO('sqlite:' . $path, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $version = (int) $check->query('PRAGMA user_version')->fetchColumn();
    if ($version > SCHEMA_VERSION) {
        throw new RuntimeException('Cette base vient d’une version plus récente de l’application : mets LCNDA à jour pour l’ouvrir.');
    }
    $quick = (string) $check->query('PRAGMA quick_check')->fetchColumn();
    if ($quick !== 'ok') {
        throw new RuntimeException('La base est abîmée (contrôle d’intégrité : ' . mb_substr($quick, 0, 120) . ').');
    }
    $persons = (int) $check->query('SELECT count(*) FROM persons')->fetchColumn();
    if ($persons === 0 && !database_has_other_content($check)) { throw new RuntimeException('Cette base ne contient aucune personne.'); } // (une maison, des archives, des souvenirs… : une base sans personne se rouvre aussi)
    $files = [];
    foreach ($check->query("SELECT filename FROM media WHERE trim(COALESCE(filename,''))<>''") as $row) {
        $name = trim((string) $row['filename']);
        if (!preg_match('#^https?://#i', $name)) { $files[] = $name; }
    }
    $check = null;
    return ['persons' => $persons, 'media_files' => $files];
}

/**
 * Copie un fichier de l'archive en s'arrêtant s'il dépasse la taille annoncée (+1 Mo) : une archive dont l'en-tête
 * ment ne peut pas écrire plus que prévu. Renvoie le nombre d'octets copiés, ou false. $crc : l'empreinte de ce qui a été
 * copié, à comparer à celle de l'archive (zip_entry_damaged) : PHP ne le fait pas en lisant.
 */
function backup_bounded_copy($in, $out, int $declared, ?string &$crc = null)
{
    $limit = max(0, $declared) + 1048576;
    $copied = 0; $h = hash_init('crc32b');
    while (!feof($in)) {
        $chunk = fread($in, 1048576);
        if ($chunk === false) { return false; }
        $copied += strlen($chunk);
        if ($copied > $limit) { return false; }
        if (fwrite($out, $chunk) !== strlen($chunk)) { return false; } // disque plein : la fin n'est pas écrite
        hash_update($h, $chunk);
        if ($chunk === '') { break; }
    }
    $crc = hash_final($h);
    return $copied;
}

/** Vrai si le contenu lu n'est plus celui rangé dans l'archive (clé USB ou disque qui s'use). Un zip chiffré ne garde pas toujours son empreinte (0). */
function zip_entry_damaged(ZipArchive $zip, int $index, ?string $crc): bool
{
    $st = $zip->statIndex($index); $want = (int) ($st['crc'] ?? 0);
    return $st && $crc !== null && $crc !== sprintf('%08x', $want & 0xFFFFFFFF) && ($want !== 0 || (int) ($st['encryption_method'] ?? 0) === 0);
}

/** @param list<string> $names */
function zip_damaged_message(array $names): string
{
    return i18n_t('Fichiers abîmés dans cette archive (clé USB ou disque qui s’use ?) : {names}. Ce qui pouvait être repris l’a été ; regarde si une autre copie les a en bon état.',
        ['names' => implode(', ', array_slice(array_map('basename', $names), 0, 10)) . (count($names) > 10 ? '… (' . count($names) . ')' : '')]);
}

/**
 * Copie un fichier d'une archive reçue (.zip) vers $dest, borné : refusé s'il est démesuré une fois ouvert (plus de $max
 * octets) ou anormalement compressé (bombe zip : plus de 50 Mo et 100 fois sa taille dans l'archive), et arrêté s'il
 * dépasse la taille annoncée. Renvoie '' si tout va bien, sinon la phrase à montrer.
 */
function zip_entry_copy_bounded(ZipArchive $zip, string $entry, string $dest, int $max): string
{
    $st = $zip->statName($entry);
    if (!$st) { return 'Lecture impossible dans l’archive.'; }
    $size = (int) ($st['size'] ?? 0); $packed = max(1, (int) ($st['comp_size'] ?? 0));
    if ($size > $max) { return 'Le fichier « ' . basename($entry) . ' » est trop gros une fois ouvert (plus de ' . intdiv($max, 1048576) . ' Mo) : il n’est pas ouvert.'; }
    if ($size > 50 * 1048576 && $size / $packed > 100) { return 'Cette archive contient un fichier anormal (« ' . basename($entry) . ' ») : elle n’est pas ouverte.'; }
    $in = $zip->getStream($entry); $out = @fopen($dest, 'wb');
    $copied = ($in && $out) ? backup_bounded_copy($in, $out, $size) : false;
    if ($in) { fclose($in); } if ($out) { fclose($out); }
    return $copied === false ? 'Lecture impossible dans l’archive (fichier abîmé ou plus gros qu’annoncé).' : '';
}

/** Une base sans personne garde peut-être autre chose (carnets, photos, lieux, documents…) : vrai si une table que l'app ne remplit pas toute seule a une ligne */
function database_has_other_content(PDO $pdo): bool
{
    foreach ($pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")->fetchAll(PDO::FETCH_COLUMN) as $t) {
        if (str_starts_with($t, 'person_search') || in_array($t, ['meta', 'event_types', 'app_migrations', 'app_settings', 'item_types', 'profiles', 'data_gen', 'access_log'], true)) { continue; }
        if ((int) $pdo->query('SELECT count(*) FROM (SELECT 1 FROM "' . str_replace('"', '""', $t) . '" LIMIT 2)')->fetchColumn() > ($t === 'change_log' ? 1 : 0)) { return true; } // le journal a une ligne : « Premier lancement »
    }
    return false;
}

/** Une base remise sans aucune personne est déjà commencée : sinon l'écran d'installation cacherait ce qu'elle contient (premier_db_ready) */
function mark_restored_base_started(PDO $pdo): void
{
    if ($pdo->query('SELECT 1 FROM persons LIMIT 1')->fetchColumn()) { return; }
    $pdo->prepare("INSERT OR IGNORE INTO app_settings(key,value,updated_at) VALUES('genealogie-premier',?,CURRENT_TIMESTAMP)")->execute([json_encode(['v' => 1, 'usages' => ['genealogie'], 'at' => date('c')])]);
}

function restore_package_upload(array $file): never
{
    @set_time_limit(0);
    $hasOther = false;
    if (is_file(DB_PATH) && filesize(DB_PATH) > 0) {
        try {
            $current = new PDO('sqlite:' . DB_PATH, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
            $hasPeople = (int) $current->query('SELECT count(*) FROM persons')->fetchColumn() > 0;
            $hasOther = !$hasPeople && database_has_other_content($current);
        } catch (Throwable) {
            $hasPeople = true; // illisible : on ne prend pas le risque de l'écraser
        }
        $current = null;
        if ($hasPeople) {
            json_response(['error' => 'Une généalogie est déjà ouverte : elle ne sera pas remplacée. Ouvre ce fichier sur l’écran de démarrage d’une installation vide.'], 409);
        }
    }
    $dir = dirname(DB_PATH);
    if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
        json_response(['error' => 'Impossible de créer le dossier de la base.'], 500);
    }
    $incoming = $dir . '/.ouverture-' . bin2hex(random_bytes(6)) . '.sqlite';
    $stats = ['format' => 'sqlite', 'media_copied' => 0, 'media_already_present' => 0];
    $zip = null; $damagedDb = false; $damaged = [];
    $written = []; // médias copiés depuis l'archive (retirés si l'ouverture échoue)
    try {
        $ext = strtolower(pathinfo((string) $file['name'], PATHINFO_EXTENSION));
        $mediaEntries = []; $sideEntries = []; $commEntries = [];
        $refused = []; // fichiers de media/ qui ne sont pas repris (une sorte que l'app ne range pas) : dits à la fin, jamais oubliés en silence
        if ($ext === 'zip') {
            $stats['format'] = 'sauvegarde complète';
            $zip = new ZipArchive();
            if ($zip->open((string) $file['tmp_name']) !== true) { throw new RuntimeException('Impossible d’ouvrir l’archive.'); }
            // Sauvegarde protégée : il faut le mot de passe (demandé par l'interface, jamais enregistré)
            $encrypted = false;
            for ($i = 0; $i < $zip->numFiles; $i++) { if ((int) ($zip->statIndex($i)['encryption_method'] ?? 0) !== 0) { $encrypted = true; break; } }
            if ($encrypted) {
                $password = (string) ($file['password'] ?? ($_POST['password'] ?? ''));
                if ($password === '') { $zip->close(); $zip = null; json_response(['error' => 'Cette sauvegarde est protégée par un mot de passe.', 'password_required' => true], 401); }
                $zip->setPassword($password);
                $stats['protected'] = true;
            }
            $dbEntry = null;
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $name = (string) $zip->getNameIndex($i);
                if (str_ends_with($name, '/') || str_contains($name, '..') || str_contains($name, '\\') || preg_match('#^(/|[A-Za-z]:)#', $name) || preg_match('#(^|/)(__MACOSX|\.)#', $name)) { continue; } // chemins absolus (Mac, Windows) refusés
                if (preg_match('#(?:^|/)communs/(.+)$#D', $name, $m)) { require_once __DIR__ . '/sauvegarde_communs.php'; if (comm_name_ok($m[1])) { $commEntries[$i] = $m[1]; } continue; }
                if ($dbEntry === null && preg_match('/\.(db|sqlite)$/i', $name)) { $dbEntry = $i; continue; }
                if (($to = backup_side_target($name)) !== '') { $sideEntries[$i] = $to; continue; }
                // une photo, un son, un PDF : où qu'il soit dans l'archive ; un document (tableur, livre, courriel…) : seulement celui du dossier media/ (jamais le LISEZ-MOI)
                $inMedia = (bool) preg_match('#(^|/)media/#', $name);
                if (in_array(strtolower(pathinfo($name, PATHINFO_EXTENSION)), BACKUP_MEDIA_EXTENSIONS, true) || ($inMedia && media_import_name_ok($name))) { $mediaEntries[$i] = $name; }
                elseif ($inMedia) { $refused[] = basename($name); }
            }
            if ($dbEntry === null) { throw new RuntimeException('Aucune base (.db) dans cette archive.'); }
            // Taille une fois décompressée : jamais plus que la place libre (un petit .zip piégé peut gonfler à des Go)
            $declared = (int) ($zip->statIndex($dbEntry)['size'] ?? 0);
            foreach (array_keys($mediaEntries + $sideEntries + $commEntries) as $i) {
                $st = $zip->statIndex($i); $size = (int) ($st['size'] ?? 0); $packed = max(1, (int) ($st['comp_size'] ?? 0));
                // une photo, un son ou une vidéo se compressent peu : 100 fois plus gros une fois ouvert = archive piégée
                if ($size > 50 * 1048576 && $size / $packed > 100) { throw new RuntimeException('Cette archive contient un fichier anormal (« ' . basename((string) $st['name']) . ' ») : elle n’est pas ouverte.'); }
                $declared += $size;
            }
            $free = @disk_free_space(is_dir(MEDIA_DIR) ? MEDIA_DIR : dirname($incoming));
            if ($free !== false && $declared > $free - 1073741824) { // garder au moins 1 Go libre
                throw new RuntimeException(i18n_t('Pas assez de place sur le disque pour ouvrir cette sauvegarde (il faut environ {n} Mo libres).', ['n' => max(1, (int) round($declared / 1048576))]));
            }
            $in = $zip->getStream((string) $zip->getNameIndex($dbEntry));
            $out = fopen($incoming, 'wb');
            $copied = ($in && $out) ? backup_bounded_copy($in, $out, (int) ($zip->statIndex($dbEntry)['size'] ?? 0), $crc) : false;
            if ($in) { fclose($in); } if ($out) { fclose($out); }
            if ($copied === false || ($encrypted && !@filesize($incoming))) {
                if ($encrypted) { @unlink($incoming); $zip->close(); $zip = null; json_response(['error' => 'Mot de passe incorrect.', 'password_required' => true, 'wrong_password' => true], 401); }
                throw new RuntimeException('Lecture de la base impossible dans l’archive.');
            }
            $damagedDb = zip_entry_damaged($zip, $dbEntry, $crc);
        } elseif (!(empty($file['local']) && move_uploaded_file((string) $file['tmp_name'], $incoming)) && !copy((string) $file['tmp_name'], $incoming)) {
            throw new RuntimeException('Impossible d’enregistrer le fichier reçu.');
        }
        try { $valid = validate_restore_database($incoming); }
        catch (RuntimeException $e) { throw $damagedDb ? new RuntimeException(i18n_t('Cette sauvegarde est abîmée (clé USB ou disque qui s’use ?) : sa base ne peut pas être ouverte. Essaie une autre sauvegarde.')) : $e; }
        if ($damagedDb) { $stats['warnings'][] = i18n_t('La base de cette sauvegarde a été abîmée depuis sa création (clé USB ou disque qui s’use ?) : elle s’ouvre, mais un texte ou une date a pu changer. Si tu as une autre sauvegarde, préfère-la.'); }
        // 🔐 une base protégée par un mot de passe (ligne app_lock) d'une AUTRE protection que celle d'ici : ouverte seulement si
        // la personne connaît ce mot de passe (celui d'une sauvegarde protégée l'est d'office). lib/verrou.php
        if (function_exists('glock_db_row') && ($lockRow = glock_db_row($incoming))) {
            $here = glock_info();
            if (empty($here['locked']) || !hash_equals((string) $here['lock_id'], $lockRow['lock_id'])) {
                $given = (string) ($file['password'] ?? ($_POST['password'] ?? ''));
                if ($given === '' || !glock_verify($given, $lockRow['hash'])) {
                    @unlink($incoming);
                    json_response(['error' => 'Cette base est protégée par un mot de passe : donne-le pour l’ouvrir.', 'password_required' => true, 'wrong_password' => $given !== '', 'glock_base' => true], 401);
                }
            }
        }
        $stats['persons'] = $valid['persons'];

        // Médias de la sauvegarde → MEDIA_DIR (jamais d'écrasement d'un fichier déjà présent)
        if ($mediaEntries) {
            if (!is_dir(MEDIA_DIR) && !mkdir(MEDIA_DIR, 0775, true) && !is_dir(MEDIA_DIR)) { throw new RuntimeException('Impossible de créer le dossier des médias.'); }
            foreach ($mediaEntries as $name) {
                $relative = preg_replace('#^(.*/)?media/#', '', $name) ?: basename($name);
                $target = MEDIA_DIR . '/' . $relative;
                if (is_file($target)) { $stats['media_already_present']++; continue; }
                if (!is_dir(dirname($target))) { mkdir(dirname($target), 0775, true); }
                $in = $zip->getStream($name);
                $out = fopen($target . '.part', 'wb');
                $written[] = $target . '.part';
                $index = array_search($name, $mediaEntries, true);
                $copied = $in && $out ? backup_bounded_copy($in, $out, (int) ($zip->statIndex((int) $index)['size'] ?? 0), $crc) : false;
                if ($in) { fclose($in); } if ($out) { fclose($out); }
                if ($copied === false) {
                    $free = @disk_free_space(dirname($target));
                    if (!$out || ($free !== false && $free < 64 * 1048576)) { throw new RuntimeException('Copie impossible : ' . $relative); }
                    @unlink($target . '.part'); $damaged[] = $relative; continue; // une photo illisible n'empêche pas de retrouver tout le reste
                }
                if (zip_entry_damaged($zip, (int) $index, $crc)) { $damaged[] = $relative; }
                rename($target . '.part', $target);
                $written[] = $target;
                $stats['media_copied']++;
            }
        }
        // photos à trier, propositions de la famille, objets 3D : chacun à sa place
        foreach ($sideEntries as $i => $target) {
            if (is_file($target)) { continue; }
            if (!is_dir(dirname($target))) { @mkdir(dirname($target), 0775, true); }
            $in = $zip->getStream((string) $zip->getNameIndex($i)); $out = @fopen($target . '.part', 'wb'); $written[] = $target . '.part';
            $copied = $in && $out ? backup_bounded_copy($in, $out, (int) ($zip->statIndex($i)['size'] ?? 0), $crc) : false;
            if ($in) { fclose($in); } if ($out) { fclose($out); }
            if ($copied === false) {
                $free = @disk_free_space(dirname($target));
                if (!$out || ($free !== false && $free < 64 * 1048576)) { throw new RuntimeException('Copie impossible : ' . basename($target)); }
                @unlink($target . '.part'); $damaged[] = basename($target); continue;
            }
            if (zip_entry_damaged($zip, $i, $crc)) { $damaged[] = basename($target); }
            rename($target . '.part', $target); $written[] = $target;
        }
        // polices, réglages proposés, registre : sortis à part, remis après la base (un fichier abîmé est dit, jamais repris)
        $commDir = '';
        if ($commEntries) {
            $commDir = comm_tmp();
            register_shutdown_function(static fn() => comm_tmp_drop($commDir));
            foreach ($commEntries as $i => $rel) {
                if (!is_dir(dirname($commDir . '/' . $rel))) { @mkdir(dirname($commDir . '/' . $rel), 0700, true); }
                if (zip_entry_copy_bounded($zip, (string) $zip->getNameIndex($i), $commDir . '/' . $rel, 104857600) !== '') { @unlink($commDir . '/' . $rel); $damaged[] = $rel; }
            }
        }
        // une copie automatique ouverte là où elle est rangée (clé USB, disque) : ses photos sont juste à côté, dans « media »
        if (!empty($file['local']) && $ext !== 'zip' && preg_match('/^genealogie-backup-[A-Za-z0-9._-]+\.db$/', (string) $file['name'])) {
            [$stats['media_copied'], $refused, $lost] = backup_files_beside(dirname((string) $file['tmp_name']), $written);
            if ($lost) {
                $free = @disk_free_space(is_dir(MEDIA_DIR) ? MEDIA_DIR : dirname($incoming));
                if ($free !== false && $free < 64 * 1048576) { throw new RuntimeException('Copie impossible : ' . $lost[0]); }
                $damaged = array_merge($damaged, $lost);
            }
        }
        $missing = 0;
        foreach ($valid['media_files'] as $name) { if (!is_file(MEDIA_DIR . '/' . $name)) { $missing++; } }
        $stats['media'] = count($valid['media_files']);
        $stats['media_missing'] = $missing;
        if ($damaged) { $stats['warnings'][] = zip_damaged_message($damaged); }
        if ($refused) {
            $stats['warnings'][] = i18n_t('Fichiers de la sauvegarde qui n’ont pas été repris (l’app ne range pas cette sorte de fichier) : {names}. Ils restent dans la sauvegarde.',
                ['names' => implode(', ', array_slice($refused, 0, 10)) . (count($refused) > 10 ? '… (' . count($refused) . ')' : '')]);
        }

        // Aucune personne, mais des carnets, des photos, des documents… : d'abord en lieu sûr (« Revenir à cette copie » les retrouve)
        if ($hasOther) {
            $safeDir = DATA_DIR . '/backups';
            if (!is_dir($safeDir) && !@mkdir($safeDir, 0775, true) && !is_dir($safeDir)) { throw new RuntimeException('Impossible de créer le dossier des sauvegardes.'); }
            $safety = 'genealogie-backup-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '-avant-restauration.db';
            $current = new PDO('sqlite:' . DB_PATH, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]); $current->exec('PRAGMA busy_timeout = 30000');
            db_copy_to($current, $safeDir . '/' . $safety); $current = null;
            $stats['warnings'][] = i18n_t('Il n’y avait encore aucune personne ici, mais d’autres choses (carnets, photos, documents, lieux…) : elles sont gardées dans la copie « {file} ». Pour les retrouver : Réglages → Sauvegarde automatique → « ↺ Revenir à cette copie ».', ['file' => $safety]);
        }

        // Remplace la base vide de l'installation par la base reçue
        foreach ([DB_PATH, DB_PATH . '-wal', DB_PATH . '-shm', DB_PATH . '-journal'] as $old) {
            if (is_file($old) && !unlink($old)) { throw new RuntimeException('Impossible de remplacer la base vide.'); }
        }
        $glockBefore = function_exists('glock_info') ? glock_info() : ['locked' => false]; // 🔐 la généalogie d'ici est protégée : elle le reste
        if (!rename($incoming, DB_PATH)) { throw new RuntimeException('Impossible de mettre la base en place.'); }
        if (!empty($glockBefore['locked']) && function_exists('glock_keep_after_restore')) {
            $kp = new PDO('sqlite:' . DB_PATH, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]); glock_keep_after_restore($kp, $glockBefore); $kp = null;
        }
    } catch (Throwable $e) {
        if (is_file($incoming)) { @unlink($incoming); }
        foreach ($written as $path) { if (is_file($path)) { @unlink($path); } } // pas de médias orphelins si l'ouverture échoue
        json_response(['error' => $e->getMessage()], 422);
    } finally {
        if ($zip instanceof ZipArchive) { @$zip->close(); }
    }
    // Ouvre la base : mode WAL remis et structure mise à jour (avec copie de sécurité) si elle est ancienne.
    $pdo = db();
    mark_restored_base_started($pdo);
    if (!empty($file['local']) && $ext !== 'zip' && preg_match('/^genealogie-backup-[A-Za-z0-9._-]+\.db$/', (string) $file['name']) && function_exists('sa_common_back')) {
        // 📦 ce qui est commun, copié à côté (le registre d'une autre généalogie : un dossier plus haut)
        foreach (sa_common_back(dirname((string) $file['tmp_name'])) as $w) { $stats['warnings'][] = $w; }
    }
    if ($commDir !== '') { try { foreach (comm_restore($commDir) as $w) { $stats['warnings'][] = $w; } } catch (Throwable $e) { $stats['warnings'][] = $e->getMessage(); } }
    $stats['schema_version'] = (int) $pdo->query('PRAGMA user_version')->fetchColumn();
    // 🔒 carnets confidentiels, coins secrets… chiffrés ailleurs : gardés, mais illisibles ici ; dit tout de suite, pas découvert plus tard
    require_once __DIR__ . '/carnets_secours.php';
    if ($f = csec_apres_copie($pdo)) { $stats['sealed_unreadable'] = $f['n']; $stats['carnets_fermes'] = $f['fermes']; $stats['warnings'][] = $f['phrase']; }
    json_response(['ok' => true, 'stats' => $stats, 'existing_persons_before' => 0, 'fusion_needed' => false]);
}

/**
 * Application de bureau : fichier choisi dans la fenêtre système, lu sur place (jamais modifié). Seul le processus
 * principal connaît GENEALOGY_LOCAL_SECRET ; la page web ne peut donc pas désigner elle-même un chemin.
 * Renvoie un tableau au format de $_FILES, marqué « local ».
 */
function local_import_file(array $payload): array
{
    $secret = (string) getenv('GENEALOGY_LOCAL_SECRET');
    $given = (string) ($_SERVER['HTTP_X_CARNET_LOCAL'] ?? '');
    if ($secret === '' || !hash_equals($secret, $given)) {
        json_response(['error' => 'Import par chemin réservé à l’application de bureau.'], 403);
    }
    $path = (string) ($payload['path'] ?? '');
    $real = $path !== '' ? realpath($path) : false;
    if ($real === false || !is_readable($real)) {
        json_response(['error' => 'Fichier introuvable ou illisible.'], 422);
    }
    // 🔐 jamais une base, un média ou une copie rangés dans les dossiers de l'app (une autre généalogie, peut-être protégée)
    if (function_exists('glock_forbidden_dir') && glock_forbidden_dir($real)) { json_response(['error' => 'Ce fichier est rangé dans les dossiers de l’app : choisis un fichier ailleurs.'], 422); }
    $name = basename($real);
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if (is_dir($real)) {
        if (is_heredis_path($real)) {
            $name = pathinfo($name, PATHINFO_FILENAME) . '.hmw'; // dossier Hérédis, même sans l'extension
        } elseif ($ext !== 'mftpkg' || !is_file($real . '/database')) {
            json_response(['error' => 'Ce dossier n’est ni un paquet MacFamilyTree (.mftpkg), ni un fichier Hérédis (.hmw).'], 422);
        }
    } elseif (!in_array($ext, ['ged', 'gedcom', 'mftpkg', 'zip', 'gdz', 'db', 'sqlite', 'heredis', 'gramps', 'gpkg'], true)) {
        json_response(['error' => "Format non pris en charge : .{$ext}"], 422);
    }
    return ['name' => $name, 'tmp_name' => $real, 'error' => UPLOAD_ERR_OK, 'size' => is_file($real) ? (int) filesize($real) : 0, 'local' => true,
        'password' => (string) ($payload['password'] ?? '')];
}
