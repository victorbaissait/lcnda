<?php
declare(strict_types=1);

/**
 * 🗓 Sauvegarde automatique (Réglages → 🗓 Sauvegarde automatique ; mode d'emploi : docs/UI.md).
 *
 *  - Quand : toutes les N heures, chaque jour, chaque semaine, et/ou à la fermeture de l'app ; la page ouverte demande chaque
 *    minute « c'est l'heure ? » (autobackup_tick, GET sans effet si rien n'est dû) ; l'app de bureau appelle autobackup_close
 *    en quittant (secret du processus principal), le navigateur en fermant l'onglet (POST avec le jeton).
 *  - Où : un dossier choisi (clé USB, iCloud Drive, Dropbox, OneDrive… : un simple dossier), sinon les sauvegardes de la
 *    généalogie (DATA_DIR/backups). Dossier absent (clé débranchée) : un message, jamais un blocage ; on réessaie plus tard.
 *  - Quoi : une copie cohérente de SQLite (VACUUM INTO, jamais le fichier ouvert recopié), vérifiée (PRAGMA integrity_check)
 *    avant d'avoir son vrai nom ; les N dernières gardées (10 par défaut) ; médias en plus si demandé (recopiés une fois,
 *    seulement les nouveaux) ; toutes les généalogies si demandé (chacune dans son sous-dossier, comme la copie hors de l'ordinateur).
 *  - Revenir à une copie : la base actuelle est d'abord gardée (« -avant-restauration »), puis remplacée — avant db().
 *
 * Réglages : SHARED_DATA_DIR/sauvegarde-auto.json (cet ordinateur) ; état : sauvegarde-auto-etat.json.
 */

const SA_KINDS = ['auto', 'fermeture', 'manual'];
const SA_DEFAULTS = ['freq' => 'off', 'every_hours' => 6, 'on_close' => false, 'dir' => '', 'keep' => 10, 'media' => false, 'all' => false];
const SA_INDEX = 'lcnda-sauvegardes.json';

function sa_settings_path(): string { return SHARED_DATA_DIR . '/sauvegarde-auto.json'; }
function sa_state_path(): string { return SHARED_DATA_DIR . '/sauvegarde-auto-etat.json'; }

function sa_read_json(string $f): ?array
{
    if (!is_file($f)) { return null; }
    $j = json_decode((string) @file_get_contents($f), true);
    return is_array($j) ? $j : null;
}

function sa_write_json(string $f, array $data): void
{
    $dir = dirname($f);
    if (!is_dir($dir)) { @mkdir($dir, 0775, true); }
    $tmp = $f . '.' . bin2hex(random_bytes(3)) . '.part';
    if (@file_put_contents($tmp, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) === false || !@rename($tmp, $f)) {
        @unlink($tmp);
        throw new RuntimeException('Impossible d’enregistrer les réglages de la sauvegarde.');
    }
}

/** Réglages lus et remis d'aplomb (valeurs forgées ramenées dans leurs bornes). */
function sa_clean(array $in): array
{
    $s = SA_DEFAULTS;
    $s['freq'] = in_array($in['freq'] ?? '', ['off', 'hours', 'day', 'week'], true) ? $in['freq'] : 'off';
    $s['every_hours'] = max(1, min(168, (int) ($in['every_hours'] ?? 6)));
    $s['on_close'] = !empty($in['on_close']);
    $dir = trim(str_replace('\\', '/', (string) ($in['dir'] ?? '')));
    $s['dir'] = mb_substr(preg_match('/[\x00-\x1f]/', $dir) ? '' : $dir, 0, 500);
    $s['keep'] = max(2, min(100, (int) ($in['keep'] ?? 10)));
    $s['media'] = !empty($in['media']);
    $s['all'] = !empty($in['all']);
    return $s;
}

function sa_settings(): array { return sa_clean(sa_read_json(sa_settings_path()) ?? []); }

function sa_state(): array { return (sa_read_json(sa_state_path()) ?? []) + ['last' => null, 'last_try' => 0, 'sig' => []]; }

function sa_expand(string $dir): string
{
    $dir = trim(str_replace('\\', '/', $dir));
    $home = (string) (getenv('HOME') ?: (getenv('USERPROFILE') ?: ''));
    if ($home !== '' && ($dir === '~' || str_starts_with($dir, '~/'))) { $dir = str_replace('\\', '/', $home) . substr($dir, 1); }
    return rtrim($dir, '/') ?: $dir;
}

function sa_dir_ok(string $dir): bool
{
    return $dir !== '' && !str_contains('/' . $dir . '/', '/../') && (str_starts_with($dir, '/') || (bool) preg_match('#^[A-Za-z]:/#', $dir));
}

/** Généalogies à sauvegarder : celle qui est ouverte, ou toutes (sauf la base d'exemple). */
function sa_targets(bool $all): array
{
    $reg = genealogies_registry();
    $make = static function (string $id, string $name, bool $first = false): ?array {
        $data = $id === '' ? SHARED_DATA_DIR : genealogy_dir($id);
        $key = is_file($data . '/active_database.txt') ? trim((string) @file_get_contents($data . '/active_database.txt')) : '';
        $rel = preg_match('#^data/(bases/)?[A-Za-z0-9._ -]+\.(sqlite|db)$#i', $key) ? substr($key, 5) : 'genealogy.sqlite';
        $db = $id === GENEALOGY_ID ? DB_PATH : $data . '/' . $rel;
        if ($first) { // une base de test est ouverte (« Base active ») : la première base de cette généalogie est copiée aussi
            if (basename($db) === 'genealogy.sqlite' && dirname($db) === $data) { return null; }
            $rel = 'genealogy.sqlite'; $db = $data . '/' . $rel;
        }
        if (!is_file($db) || !filesize($db)) { return null; }
        return ['id' => $id, 'name' => $name, 'base' => $id === GENEALOGY_ID && !$first ? substr(active_database_key(), 5) : $rel, 'other' => $first, 'db' => $db, 'data' => $data, 'media' => $id === '' ? SHARED_MEDIA_DIR : genealogy_dir($id) . '/media'];
    };
    $names = ['' => $reg['main_name']];
    foreach ($reg['list'] as $g) { if (empty($g['example'])) { $names[$g['id']] = $g['name']; } }
    $out = [];
    foreach ($names as $id => $name) {
        if (!$all && $id !== GENEALOGY_ID) { continue; }
        foreach ([false, true] as $first) { $t = $make((string) $id, (string) $name, $first); if ($t) { $out[] = $t; } }
    }
    return $out;
}

/** Dossier des copies d'une généalogie ; '' + raison si le dossier choisi n'est pas là. */
function sa_folder(array $s, string $gid, string $dataDir): string
{
    $dir = sa_expand($s['dir']);
    if ($dir === '') { return $dataDir . '/backups'; }
    return $gid === '' ? $dir : $dir . '/genealogie-' . $gid;
}

/** Le dossier choisi est-il là ? (une seule marche créée : jamais un dossier « clé » fantôme sur le disque interne) */
function sa_check_dir(array $s, bool $create): array
{
    $dir = sa_expand($s['dir']);
    if ($dir === '') { return ['ok' => true, 'custom' => false, 'dir' => DATA_DIR . '/backups']; }
    if (!sa_dir_ok($dir)) { return ['ok' => false, 'custom' => true, 'dir' => $dir, 'error' => 'Écris le chemin complet du dossier (par exemple /Volumes/MaCle/LCNDA ou ~/Dropbox/LCNDA).']; }
    // 🔐 jamais un dossier interne de l'app (données, médias, sauvegardes d'une généalogie : lib/verrou.php)
    if (function_exists('glock_forbidden_dir') && glock_forbidden_dir($dir)) { return ['ok' => false, 'custom' => true, 'dir' => $dir, 'forbidden' => true, 'error' => 'Ce dossier appartient à l’app (données, médias ou sauvegardes d’une généalogie) : choisis un autre dossier.']; }
    if (!is_dir($dir)) {
        if ($create && is_dir(dirname($dir)) && is_writable(dirname($dir)) && @mkdir($dir, 0775)) { return ['ok' => true, 'custom' => true, 'dir' => $dir]; }
        return ['ok' => false, 'custom' => true, 'missing' => true, 'dir' => $dir, 'error' => i18n_t('Dossier introuvable : {dir} (clé ou disque débranché ?). La sauvegarde se fera dès qu’il sera de retour.', ['dir' => $dir])];
    }
    if (!is_writable($dir)) { return ['ok' => false, 'custom' => true, 'dir' => $dir, 'error' => 'Ce dossier ne peut pas être modifié : ' . $dir]; }
    return ['ok' => true, 'custom' => true, 'dir' => $dir];
}

/** Signature de la base (taille et date du fichier et du journal) : rien n'a changé = pas de nouvelle copie automatique.
 *  La date d'un fichier est à la seconde : une modification qui ne change pas la taille, dans la même seconde que la copie d'avant,
 *  passerait inaperçue. On y ajoute donc le compteur de modifications de SQLite (en-tête, octets 24-27, monté à chaque écriture validée)
 *  et l'en-tête du journal WAL (ses « sels » changent quand il repart du début). */
function sa_sig(string $db): string
{
    clearstatcache();
    $head = static function (string $f, int $off, int $len): string { $h = @fopen($f, 'rb'); if (!$h) { return ''; } fseek($h, $off); $b = (string) fread($h, $len); fclose($h); return bin2hex($b); };
    $p = [];
    foreach (['' => [24, 4], '-wal' => [0, 32]] as $x => [$off, $len]) { $p[] = is_file($db . $x) ? ((int) @filesize($db . $x) . ':' . (int) @filemtime($db . $x) . ':' . $head($db . $x, $off, $len)) : '-'; }
    return implode('|', $p);
}

function sa_index_read(string $folder): array { return sa_read_json($folder . '/' . SA_INDEX) ?? []; }

/** Copies d'un dossier (les plus récentes d'abord), avec le résultat du contrôle d'intégrité. */
function sa_copies(string $folder): array
{
    if (!is_dir($folder)) { return []; }
    $idx = sa_index_read($folder);
    $out = [];
    foreach (glob($folder . '/genealogie-backup-*.db') ?: [] as $f) {
        $n = basename($f);
        $kind = preg_match('/-(auto|fermeture|manual)\.db$/', $n, $m) ? $m[1] : (str_contains($n, '-migration-') ? 'migration' : (str_contains($n, '-avant-') ? 'avant' : 'autre'));
        $out[] = ['name' => $n, 'size' => (int) @filesize($f), 'time' => date('c', (int) @filemtime($f)), 'mtime' => (int) @filemtime($f), 'kind' => $kind,
            'integrity' => (string) ($idx[$n]['integrity'] ?? ''), 'persons' => isset($idx[$n]['persons']) ? (int) $idx[$n]['persons'] : null, 'base' => (string) ($idx[$n]['base'] ?? '')];
    }
    usort($out, static fn($a, $b) => $b['mtime'] <=> $a['mtime'] ?: strcmp($b['name'], $a['name']));
    return $out;
}

/** Contrôle d'une copie : PRAGMA integrity_check et nombre de personnes. */
function sa_verify(string $file): array
{
    try {
        $c = new PDO('sqlite:' . $file, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $c->exec('PRAGMA busy_timeout = 5000');
        $rows = $c->query('PRAGMA integrity_check')->fetchAll(PDO::FETCH_COLUMN);
        $ok = count($rows) === 1 && $rows[0] === 'ok';
        $persons = $ok ? (int) $c->query('SELECT count(*) FROM persons')->fetchColumn() : null;
        $c = null;
        return ['ok' => $ok, 'integrity' => $ok ? 'ok' : mb_substr(implode(' ; ', $rows), 0, 200), 'persons' => $persons];
    } catch (Throwable $e) {
        // « detail » : le message de la base, pour l'app (sa_damaged) ; à l'écran il ferait dire que ta généalogie est abîmée, alors que c'est ce fichier-là
        return ['ok' => false, 'integrity' => 'illisible', 'detail' => mb_substr($e->getMessage(), 0, 150), 'persons' => null];
    }
}

/** Un fichier écrit pour de vrai sur le disque (ou la clé), pas seulement gardé en mémoire par l'ordinateur ; faux si ce disque ne sait pas le dire (réseau). */
function sa_sync(string $file): bool { $h = @fopen($file, 'r+b'); if (!$h) { return false; } $ok = @fsync($h); fclose($h); return $ok; }

/** Médias recopiés à côté des copies (une fois : seulement les nouveaux ou les changés). Rend [combien, ceux qui n'ont pas pu l'être (disque plein, nom refusé par la clé…)]. */
function sa_mirror_media(string $from, string $to): array
{
    if (!is_dir($from)) { return [0, []]; }
    $base = rtrim(str_replace('\\', '/', $from), '/') . '/'; $files = [];
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($from, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $info) {
        if (!$info->isFile()) { continue; }
        $rel = substr(str_replace('\\', '/', $info->getPathname()), strlen($base));
        if ($rel === '' || preg_match('#(^|/)\.#', $rel) || str_ends_with($rel, '.part')) { continue; }
        $files[$rel] = $info->getPathname();
    }
    return sa_mirror_files($files, $to);
}

/** Des fichiers (nom ⇒ chemin) recopiés dans un dossier : seulement les nouveaux ou les changés, d'abord sous un nom provisoire. */
function sa_mirror_files(array $files, string $to): array
{
    $n = 0; $failed = [];
    foreach ($files as $rel => $path) {
        $rel = (string) $rel; $dest = $to . '/' . $rel; $time = (int) @filemtime($path);
        if (is_file($dest) && (int) filesize($dest) === (int) @filesize($path) && (int) filemtime($dest) >= $time) { continue; }
        if (!is_dir(dirname($dest)) && !@mkdir(dirname($dest), 0775, true)) { $failed[] = $rel; continue; }
        $part = $dest . '.' . bin2hex(random_bytes(3)) . '.part';
        if (@copy($path, $part) && @rename($part, $dest)) { @touch($dest, $time); $n++; } else { @unlink($part); $failed[] = $rel; }
    }
    return [$n, $failed];
}

/**
 * 🧾 Le registre des devis et factures du cabinet est commun à toutes les généalogies, dans son propre fichier (lib/successoral_factures.php) : copié à côté
 * de leurs copies quand il a changé ; les N dernières de cet ordinateur gardées. Vrai si une copie a été faite.
 */
function sa_register_copy(string $folder, int $keep): bool
{
    $db = SHARED_DATA_DIR . '/factures-cabinet.sqlite';
    if (!is_file($db) || !filesize($db)) { return false; }
    if (!is_dir($folder) && !@mkdir($folder, 0775, true) && !is_dir($folder)) { throw new RuntimeException('impossible de créer ' . $folder); }
    $src = new PDO('sqlite:' . $db, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $src->exec('PRAGMA busy_timeout = 30000');
    if (!(int) $src->query("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='succ_invoices'")->fetchColumn() || !(int) $src->query('SELECT count(*) FROM succ_invoices')->fetchColumn()) { return false; }
    $me = function_exists('sd_machine') ? sd_machine()['key'] : 'ici';
    $mine = array_values(array_filter(@scandir($folder, SCANDIR_SORT_DESCENDING) ?: [], static fn($n) => (bool) preg_match('/^factures-cabinet-' . preg_quote($me, '/') . '-\d{8}-\d{6}\.db$/', $n)));
    $part = $folder . '/.factures-cabinet-' . bin2hex(random_bytes(4)) . '.part';
    sa_vacuum_into($src, $part); $src = null;
    if ($mine && @hash_file('sha256', $folder . '/' . $mine[0]) === hash_file('sha256', $part)) { @unlink($part); return false; } // rien n'a changé
    sa_sync($part); $name = 'factures-cabinet-' . $me . '-' . date('Ymd-His') . '.db';
    if (!@rename($part, $folder . '/' . $name)) { @unlink($part); throw new RuntimeException('impossible de nommer la copie'); }
    foreach (array_slice($mine, max(1, $keep - 1)) as $old) { if ($old !== $name) { @unlink($folder . '/' . $old); } }
    return true;
}

/** 🔐 Une de mes généalogies est-elle protégée par un mot de passe ? (rien de commun à toutes ne sort alors en clair) */
function sa_any_locked(): bool
{
    if (!function_exists('glock_locked_at')) { return false; }
    foreach (sa_targets(true) as $t) { if (glock_locked_at($t['data'], $t['db'])) { return true; } }
    return false;
}

/** 🧾 Le registre rangé à côté d'une copie (le plus récent de chaque ordinateur) : fusionné avec celui d'ici. Rend les phrases à dire. */
function sa_register_back(string $folder): array
{
    $all = array_values(array_filter(@scandir($folder) ?: [], static fn($n) => (bool) preg_match('/^factures-cabinet-[A-Za-z0-9]+-\d{8}-\d{6}\.db$/', $n)));
    if (!$all) { return []; }
    usort($all, static fn($a, $b) => strcmp(substr($b, -18), substr($a, -18)));
    $latest = [];
    foreach ($all as $n) { $latest[substr($n, 0, -19)] ??= $n; } // la plus récente de chaque ordinateur
    require_once __DIR__ . '/sauvegarde_communs.php';
    $messages = [];
    foreach ($latest as $n) {
        $tmp = tempnam(sys_get_temp_dir(), 'lcnda-reg'); // la copie elle-même n'est jamais modifiée
        if (!$tmp || !@copy($folder . '/' . $n, $tmp)) { if ($tmp) { @unlink($tmp); } continue; }
        $messages = array_merge($messages, comm_register_messages(comm_register_merge($tmp)));
        foreach (['', '-wal', '-shm'] as $x) { @unlink($tmp . $x); }
    }
    return $messages;
}

/** 📦 Une copie rouverte : ce qui est commun et rangé à côté d'elle (« communs », registre) est repris. $folder : le dossier de la copie. */
function sa_common_back(string $folder): array
{
    require_once __DIR__ . '/sauvegarde_communs.php';
    $up = str_starts_with(basename($folder), 'genealogie-') ? dirname($folder) : $folder; // le registre : un seul pour le cabinet
    $messages = sa_register_back($up);
    if ($up !== $folder) { $messages = array_merge($messages, comm_restore($up . '/communs')); }
    return array_merge($messages, comm_restore($folder . '/communs'));
}

/** Restes d'une copie ou d'une restauration coupée net (ordinateur éteint, clé retirée) : fichiers cachés à moitié écrits, retirés au bout d'un jour. */
function sa_clean_parts(string $folder): void
{
    $data = dirname(DB_PATH);
    foreach (array_merge(glob($folder . '/.genealogie-backup-*.part*') ?: [], glob($data . '/.restauration-*.sqlite*') ?: [], glob($data . '/.ouverture-*.sqlite*') ?: []) as $f) {
        if ((int) @filemtime($f) < time() - 86400) { @unlink($f); }
    }
}

/** VACUUM INTO : une photo cohérente de la base (même pendant une écriture), jamais le fichier ouvert recopié tel quel. Ratée : rien ne reste. */
function sa_vacuum_into(PDO $src, string $to): void
{
    try { $src->exec('VACUUM main INTO ' . $src->quote($to)); }
    catch (Throwable $e) {
        @unlink($to); @unlink($to . '-journal');
        if (str_contains($e->getMessage(), 'full')) { throw new RuntimeException(i18n_t('plus assez de place dans le dossier des copies')); }
        if (preg_match('#disk I/O error|unable to open#i', $e->getMessage())) { throw new RuntimeException(i18n_t('le dossier des copies ne répond plus (clé ou disque débranché ?)')); }
        throw $e;
    }
}

/** Une copie d'une généalogie dans son dossier ; rotation à N. */
function sa_copy_one(array $t, string $folder, string $kind, int $keep, bool $media, string $sig = ''): array
{
    if (!is_dir($folder) && !@mkdir($folder, 0775, true) && !is_dir($folder)) { throw new RuntimeException('impossible de créer ' . $folder); }
    sa_clean_parts($folder);
    $name = 'genealogie-backup-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '-' . $kind . '.db';
    $part = $folder . '/.' . $name . '.part';
    $src = new PDO('sqlite:' . $t['db'], null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $src->exec('PRAGMA busy_timeout = 30000');
    try { $src->exec('PRAGMA wal_checkpoint(PASSIVE)'); } catch (Throwable $_) {}
    sa_vacuum_into($src, $part);
    $src = null;
    $check = sa_verify($part);
    if (!$check['ok']) { @unlink($part); throw new RuntimeException('la copie n’a pas passé le contrôle d’intégrité (' . $check['integrity'] . ')'); }
    sa_sync($part); // sur le disque avant de retirer les plus vieilles : une coupure de courant ne laisse jamais « ni l'ancienne ni la nouvelle »
    if (!@rename($part, $folder . '/' . $name)) { @unlink($part); throw new RuntimeException('impossible de nommer la copie'); }
    $idx = sa_index_read($folder);
    $me = function_exists('sd_machine') ? sd_machine()['key'] : '';
    $idx[$name] = ['integrity' => 'ok', 'checked_at' => date('c'), 'persons' => $check['persons'], 'genealogy' => $t['name'], 'base' => $t['base'], 'kind' => $kind, 'machine' => $me];
    $deleted = [];
    // les N dernières : les copies faites à la main d'un côté, les automatiques (et à la fermeture) de l'autre, pour qu'une copie faite exprès ne soit
    // pas poussée dehors par les automatiques ; jamais celles d'un autre ordinateur qui range les siennes dans le même dossier (Dropbox, NAS…),
    // ni celles d'une autre base (une base de test ne chasse pas les copies de la vraie)
    $ours = array_values(array_filter(sa_copies($folder), static fn($c) => in_array($c['kind'], SA_KINDS, true) && ($c['kind'] === 'manual') === ($kind === 'manual')
        && in_array((string) ($idx[$c['name']]['machine'] ?? $me), ['', $me], true) && (string) ($idx[$c['name']]['base'] ?? 'genealogy.sqlite') === $t['base']));
    foreach (array_slice($ours, $keep) as $old) {
        if (@unlink($folder . '/' . $old['name'])) { $deleted[] = $old['name']; unset($idx[$old['name']]); }
    }
    foreach (array_keys($idx) as $n) { if (!is_file($folder . '/' . $n)) { unset($idx[$n]); } }
    [$copied, $failed] = $media ? sa_mirror_media($t['media'], $folder . '/media') : [0, []];
    if ($media && function_exists('backup_side_files')) { // photos encore à trier, objets 3D des maisons (lib/backup.php)
        $src = new PDO('sqlite:' . $folder . '/' . $name, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        [$n2, $f2] = sa_mirror_files(backup_side_files($src, $t['data']), $folder . '/annexes'); $src = null;
        $copied += $n2; $failed = array_merge($failed, $f2);
    }
    if (!$failed && $sig !== '') { $idx[$name]['sig'] = $sig; } // l'état de la base que ce dossier possède (rien n'a changé = pas de nouvelle copie) ; pas s'il manque des médias
    try { sa_write_json($folder . '/' . SA_INDEX, $idx); } catch (Throwable $_) {}
    return ['genealogy' => $t['name'], 'id' => $t['id'], 'file' => $name, 'size' => (int) @filesize($folder . '/' . $name), 'persons' => $check['persons'], 'integrity' => 'ok', 'deleted' => $deleted, 'media_copied' => $copied] + ($failed ? ['media_failed' => count($failed), 'media_failed_names' => array_slice($failed, 0, 5)] : []);
}

/** Ce dossier a-t-il déjà une copie de cet état de la base ? (demandé au dossier lui-même : une autre clé, un dossier changé ou vidé n'en ont pas) */
function sa_folder_has(string $folder, string $sig): bool
{
    foreach (sa_index_read($folder) as $n => $x) { if (is_array($x) && ($x['sig'] ?? '') === $sig && is_file($folder . '/' . $n)) { return true; } }
    return false;
}

/** 🔑 Services avec ma clé (lib/services_cle_b.php) : 📱 un message si la sauvegarde rate, ☁️ la copie chiffrée en ligne si c'est l'heure */
function sa_services_cle(array $res, string $kind): void
{
    try {
        if (!function_exists('svk_after_local_backup') && is_file(__DIR__ . '/services_cle.php')) { require_once __DIR__ . '/services_cle.php'; }
        if (function_exists('svk_after_local_backup')) { svk_after_local_backup($res, $kind); }
    } catch (Throwable $_) {}
}

/**
 * Lance une sauvegarde (kind : auto, fermeture, manual). Une seule à la fois (verrou de fichier).
 * $force : même si la base n'a pas changé depuis la dernière copie.
 */
function sa_run(string $kind, bool $force = false): array
{
    @set_time_limit(0);
    $kind = in_array($kind, SA_KINDS, true) ? $kind : 'manual';
    $s = sa_settings();
    $lockFile = SHARED_DATA_DIR . '/sauvegarde-auto.lock';
    $lock = @fopen($lockFile, 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) { return ['ok' => false, 'busy' => true, 'error' => 'Une sauvegarde est déjà en cours.']; }
    try {
        $state = sa_state();
        $state['last_try'] = time();
        $dir = sa_check_dir($s, true);
        if (!$dir['ok']) {
            $state['missing'] = !empty($dir['missing']) ? ['dir' => $dir['dir'], 'since' => (int) ($state['missing']['since'] ?? time())] : null;
            $state['last_error'] = ['time' => time(), 'error' => $dir['error'], 'kind' => $kind];
            sa_write_json(sa_state_path(), $state);
            sa_services_cle(['ok' => false, 'missing' => !empty($dir['missing'])], $kind);
            return ['ok' => false, 'missing' => !empty($dir['missing']), 'error' => $dir['error'], 'dir' => $dir['dir']];
        }
        $state['missing'] = null;
        $done = []; $errors = []; $skipped = [];
        $locked = [];
        foreach (sa_targets($s['all']) as $t) {
            // 🔐 généalogie protégée par un mot de passe (lib/verrou.php) : jamais copiée en clair hors de son dossier ; la copie
            // protégée (chiffrée) est faite à son ouverture avec le mot de passe (sa_protected_copy)
            if ($dir['custom'] && function_exists('glock_locked_at') && glock_locked_at($t['data'], $t['db'])) { $locked[] = $t['name']; continue; }
            $sig = sa_sig($t['db']);
            $key = ($t['id'] === '' ? 'main' : $t['id']) . ($t['base'] === 'genealogy.sqlite' ? '' : '|' . $t['base']);
            $folder = sa_folder($s, $t['id'], $t['data']);
            if (((!$force && $kind !== 'manual') || $t['other']) && ($state['sig'][$key] ?? '') === $sig && sa_folder_has($folder, $sig)) { $skipped[] = $t['name']; continue; }
            try {
                $done[] = $one = sa_copy_one($t, $folder, $kind, $s['keep'], $s['media'], $sig);
                $state['sig'][$key] = $sig;
                if (!empty($one['media_failed'])) {
                    $errors[] = $t['name'] . ' : ' . i18n_t('la base est copiée, mais pas tous les médias (place insuffisante ou nom refusé dans ce dossier) : {n} — {names}', ['n' => $one['media_failed'], 'names' => implode(', ', $one['media_failed_names'])]);
                }
            } catch (Throwable $e) {
                $errors[] = $t['name'] . ' : ' . $e->getMessage();
            }
        }
        // 🧾 le registre des factures nomme des clients de toutes les généalogies : pas de copie en clair dehors si l'une d'elles est protégée
        if (!$dir['custom'] || !sa_any_locked()) {
            try { sa_register_copy(sa_folder($s, '', SHARED_DATA_DIR), $s['keep']); }
            catch (Throwable $e) { $errors[] = i18n_t('🧾 Registre des factures') . ' : ' . $e->getMessage(); }
        }
        // 📦 polices importées, réglages proposés, « Mon cabinet » : dans « communs » à côté des copies (lib/sauvegarde_communs.php)
        try {
            require_once __DIR__ . '/sauvegarde_communs.php';
            $clear = !$dir['custom'] || !sa_any_locked();
            $seenFolders = [];
            foreach (sa_targets($s['all']) as $t) {
                if (isset($seenFolders[$t['id']]) || ($dir['custom'] && function_exists('glock_locked_at') && glock_locked_at($t['data'], $t['db']))) { continue; }
                $seenFolders[$t['id']] = true;
                $to = sa_folder($s, $t['id'], $t['data']) . '/communs';
                // les polices sont communes à toutes les généalogies ; « Mon cabinet » suit la règle du registre
                comm_write($to, false, $t['data']);
                if ($clear && is_file($cab = SHARED_DATA_DIR . '/successoral.json')) { comm_put($to . '/' . COMM_CABINET, (string) file_get_contents($cab)); }
            }
        } catch (Throwable $e) { $errors[] = $e->getMessage(); }
        if ($done || $skipped) {
            $state['last'] = ['time' => time(), 'kind' => $kind, 'ok' => !$errors, 'files' => $done, 'skipped' => $skipped, 'dir' => $dir['dir'], 'errors' => $errors];
            $state['last_ok_time'] = time();
        }
        $state['last_error'] = $errors ? ['time' => time(), 'error' => implode(' ; ', $errors), 'kind' => $kind] : null;
        sa_write_json(sa_state_path(), $state);
        $res = ['ok' => !$errors, 'files' => $done, 'skipped' => $skipped, 'locked' => $locked, 'errors' => $errors, 'error' => $errors ? implode(' ; ', $errors) : null, 'dir' => $dir['dir']];
        sa_services_cle($res, $kind);
        return $res;
    } finally {
        flock($lock, LOCK_UN); fclose($lock);
    }
}

/**
 * 🔐 À l'ouverture d'une généalogie verrouillée (le mot de passe est là, le temps de cette requête) : si la sauvegarde
 * automatique va dans un dossier choisi (clé, nuage…), une copie protégée AES-256 y est faite (au plus une par heure ;
 * les N dernières gardées). Le mot de passe n'est gardé nulle part. Jamais d'erreur visible : l'ouverture passe avant.
 */
function sa_protected_copy(string $password): ?array
{
    try {
        $s = sa_settings();
        if ($s['dir'] === '' || ($s['freq'] === 'off' && !$s['on_close']) || $password === '' || !function_exists('backup_protected_db_zip') || !is_file(DB_PATH)) { return null; }
        $dir = sa_check_dir($s, true);
        if (!$dir['ok']) { return ['ok' => false, 'error' => (string) ($dir['error'] ?? '')]; }
        $folder = sa_folder($s, GENEALOGY_ID, DATA_DIR);
        if (!is_dir($folder) && !@mkdir($folder, 0775, true) && !is_dir($folder)) { return ['ok' => false]; }
        $mine = glob($folder . '/genealogie-protegee-*.zip') ?: [];
        usort($mine, static fn($a, $b) => filemtime($b) <=> filemtime($a));
        if ($mine && time() - (int) filemtime($mine[0]) < 3600) { return ['ok' => true, 'recent' => true]; }
        $name = 'genealogie-protegee-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '.zip';
        backup_protected_db_zip(DB_PATH, $folder . '/' . $name, $password);
        array_unshift($mine, $folder . '/' . $name);
        foreach (array_slice($mine, $s['keep']) as $old) { @unlink($old); }
        return ['ok' => true, 'file' => $name];
    } catch (Throwable $e) {
        error_log('LCNDA : copie protégée à l’ouverture impossible : ' . get_class($e));
        return ['ok' => false];
    }
}

/** C'est l'heure ? (toutes les N heures, une fois par jour, une fois par semaine) */
function sa_due(array $s, array $state, int $now): bool
{
    $last = (int) ($state['last_ok_time'] ?? 0);
    return match ($s['freq']) {
        'hours' => $now - $last >= $s['every_hours'] * 3600,
        'day' => date('Y-m-d', $last) !== date('Y-m-d', $now),
        'week' => $now - $last >= 7 * 86400,
        default => false,
    };
}

function sa_tick(): array
{
    $s = sa_settings();
    $state = sa_state();
    $now = time();
    if (!sa_due($s, $state, $now)) { return ['ran' => false, 'due' => false]; }
    // dossier absent : on réessaie au plus toutes les 10 minutes (pas de travail inutile chaque minute)
    if (!empty($state['missing']) && $now - (int) ($state['last_try'] ?? 0) < 600) { return ['ran' => false, 'due' => true, 'missing' => true, 'error' => (string) ($state['last_error']['error'] ?? '')]; }
    return ['ran' => true] + sa_run('auto');
}

/** À la fermeture de l'app : une copie si la base a changé depuis la dernière (et pas plus d'une toutes les 2 minutes). */
function sa_close(): array
{
    $s = sa_settings();
    if (!$s['on_close']) { return ['ran' => false]; }
    $state = sa_state();
    if (time() - (int) ($state['last_ok_time'] ?? 0) < 120) { return ['ran' => false, 'recent' => true]; }
    return ['ran' => true] + sa_run('fermeture');
}

/** 🔒 combien d'éléments chiffrés avec la clé de cet ordinateur : lu à part, en lecture seule (la page des sauvegardes s'ouvre sans db()) */
function sa_sealed(): int
{
    if (!is_file(DB_PATH)) { return 0; }
    try {
        $c = new PDO('sqlite:' . DB_PATH, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $c->exec('PRAGMA busy_timeout = 1000'); $c->exec('PRAGMA query_only = 1');
        require_once __DIR__ . '/mes_cles.php';
        $n = mes_cles_sealed_counts($c); return $n['sealed'] - $n['unreadable'] - $n['ailleurs']; // ceux qui ne s'ouvriraient pas ailleurs (sans mot de passe de secours : lib/carnets_secours.php) ; ceux d'un autre ordinateur ne se relisent pas ici
    } catch (Throwable) { return 0; }
}

function sa_status(): array
{
    $s = sa_settings();
    $state = sa_state();
    $dir = sa_check_dir($s, false);
    $folder = $dir['ok'] ? sa_folder($s, GENEALOGY_ID, DATA_DIR) : '';
    $exp = sa_expand($s['dir']);
    $last = $state['last'] ?? null;
    return ['settings' => $s, 'fresh' => !is_file(sa_settings_path()), 'last' => $last, 'last_ok_time' => isset($state['last_ok_time']) ? date('c', (int) $state['last_ok_time']) : null,
        'last_error' => $state['last_error'] ?? null, 'missing' => !$dir['ok'] && !empty($dir['missing']), 'dir_error' => $dir['ok'] ? null : $dir['error'],
        'folder' => $folder ?: $dir['dir'], 'custom' => $dir['custom'], 'cloud' => $exp !== '' && function_exists('offsite_is_cloud') && offsite_is_cloud($exp),
        'same_disk' => $dir['ok'] && $dir['custom'] && function_exists('offsite_same_disk') && offsite_same_disk($dir['dir']) && !(function_exists('offsite_is_cloud') && offsite_is_cloud($exp)),
        'copies' => $folder !== '' ? array_slice(sa_copies($folder), 0, 60) : [], 'genealogies' => count(array_unique(array_column(sa_targets(true), 'id'))),
        'next' => sa_next($s, $state), 'suggestions' => function_exists('offsite_suggestions') ? offsite_suggestions() : [],
        'sealed' => sa_sealed(), // 🔒 combien d'éléments chiffrés avec la clé de cet ordinateur (ils ne se relisent qu'ici)
        // 🔐 protégée par un mot de passe : dans un dossier choisi, seulement la copie chiffrée faite à l'ouverture
        'glock' => function_exists('glock_info') && glock_info()['locked'], 'protected_copies' => $folder !== '' && $dir['custom'] ? count(glob($folder . '/genealogie-protegee-*.zip') ?: []) : 0];
}

/** Prochaine sauvegarde prévue (pour la phrase « Prochaine : … »). */
function sa_next(array $s, array $state): ?string
{
    $last = (int) ($state['last_ok_time'] ?? 0);
    if ($s['freq'] === 'off') { return null; }
    if (!$last) { return date('c'); }
    $t = match ($s['freq']) { 'hours' => $last + $s['every_hours'] * 3600, 'day' => strtotime('tomorrow', $last), 'week' => $last + 7 * 86400, default => 0 };
    return date('c', max(time(), (int) $t));
}

/**
 * Revenir à une copie (avant db() : aucune connexion n'est ouverte sur la base remplacée). La base actuelle est d'abord
 * gardée dans les sauvegardes (« -avant-restauration », jamais effacée par la rotation).
 */
function sa_restore(array $data): never
{
    @set_time_limit(0);
    $name = basename(trim((string) ($data['name'] ?? '')));
    if (!preg_match('/^genealogie-backup-[A-Za-z0-9._-]+\.db$/', $name)) { json_response(['error' => 'Copie introuvable.'], 422); }
    $s = sa_settings();
    $dir = sa_check_dir($s, false);
    $folders = sa_rescue_folders();
    $file = '';
    foreach ($folders as $f) { if (is_file($f . '/' . $name)) { $file = $f . '/' . $name; break; } }
    if ($file === '') { json_response(['error' => $dir['ok'] ? 'Copie introuvable.' : $dir['error']], 422); }
    // 🔐 une copie qui vient d'une autre généalogie protégée (son sous-dossier « genealogie-<id> », ou son verrou dans la copie) : refusée
    $before = function_exists('glock_info') ? glock_info() : ['locked' => false];
    if (function_exists('glock_copy_refused') && ($why = glock_copy_refused($file, $before)) !== '') { json_response(['error' => $why], 423); }
    $incoming = dirname(DB_PATH) . '/.restauration-' . bin2hex(random_bytes(6)) . '.sqlite';
    try {
        if (!@copy($file, $incoming)) { throw new RuntimeException('Impossible de lire la copie.'); }
        $check = sa_verify($incoming);
        if (!$check['ok']) { throw new RuntimeException('Cette copie est abîmée (contrôle d’intégrité : ' . $check['integrity'] . ') : choisis-en une autre.'); }
        $valid = validate_restore_database($incoming); // tables de l'app, version, déclencheurs retirés
        // ⛔ base abîmée : mise de côté telle quelle d'abord (jamais effacée, jamais écrasée sans cette copie)
        $aside = sa_damaged() ? sa_set_aside_damaged() : '';
        // la base actuelle d'abord, en lieu sûr
        $safeDir = DATA_DIR . '/backups';
        if (!is_dir($safeDir) && !@mkdir($safeDir, 0775, true)) { throw new RuntimeException('Impossible de créer le dossier des sauvegardes.'); }
        $safety = 'genealogie-backup-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '-avant-restauration.db';
        if ($aside !== '') { $safety = $aside; }
        elseif (is_file(DB_PATH)) {
            $busy = 0;
            try {
                $cur = new PDO('sqlite:' . DB_PATH, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
                $cur->exec('PRAGMA busy_timeout = 30000');
                sa_vacuum_into($cur, $safeDir . '/' . $safety);
                $busy = (int) $cur->query('PRAGMA wal_checkpoint(TRUNCATE)')->fetchColumn(); // tout est dans le fichier lui-même : il reste entier si la suite échoue
            } catch (PDOException $e) {
                // base actuelle abîmée (la raison même de revenir à une copie) : gardée telle quelle, et on continue
                if (!preg_match('/malformed|not a database/i', $e->getMessage())) { throw $e; }
                $cur = null;
                foreach (['', '-wal'] as $x) {
                    if (is_file(DB_PATH . $x) && !@copy(DB_PATH . $x, $safeDir . '/' . $safety . $x)) { @unlink($safeDir . '/' . $safety); throw new RuntimeException(i18n_t('plus assez de place dans le dossier des copies')); }
                }
                $idx = sa_index_read($safeDir);
                $idx[$safety] = ['integrity' => 'abîmée', 'checked_at' => date('c'), 'kind' => 'avant'];
                sa_write_json($safeDir . '/' . SA_INDEX, $idx);
            }
            $cur = null;
            if ($busy) { throw new RuntimeException('Impossible de remplacer la base (est-elle ouverte ailleurs ?).'); }
        }
        foreach ([DB_PATH . '-wal', DB_PATH . '-shm', DB_PATH . '-journal'] as $old) {
            if (is_file($old) && !@unlink($old)) { throw new RuntimeException('Impossible de remplacer la base (est-elle ouverte ailleurs ?).'); }
        }
        // d'un seul geste, par-dessus l'ancienne : à aucun moment il n'y a « plus de base » (coupure, antivirus qui tient le fichier)
        if (!@rename($incoming, DB_PATH)) { throw new RuntimeException('Impossible de mettre la copie en place.'); }
    } catch (Throwable $e) {
        if (is_file($incoming)) { @unlink($incoming); }
        json_response(['error' => $e->getMessage()], 422);
    }
    // des photos de cette copie effacées depuis, mais gardées à côté d'elle : remises (jamais par-dessus un fichier présent)
    $written = []; [$back] = backup_files_beside(dirname($file), $written, $valid['media_files']);
    $notes = sa_common_back(dirname($file)); // 📦 polices, réglages proposés, registre des factures : ajoutés, jamais remplacés par plus vieux
    $pdo = db(); // mode WAL remis, structure mise à jour si la copie est plus ancienne
    mark_restored_base_started($pdo);
    if (!empty($before['locked']) && function_exists('glock_keep_after_restore')) { glock_keep_after_restore($pdo, $before); } // 🔐 jamais « ouverte » par une restauration
    log_change($pdo, 'meta', 0, 'update', '🗓 Base remise comme dans la copie « ' . $name . ' » (la base d’avant est gardée : ' . $safety . ')');
    require_once __DIR__ . '/carnets_secours.php'; // 🔒 une copie venue d'un autre ordinateur : ses carnets confidentiels sont fermés ici
    $fermes = csec_apres_copie($pdo); if ($fermes) { $notes[] = $fermes['phrase']; }
    json_response(['ok' => true, 'restored' => $name, 'safety' => $safety, 'persons' => $check['persons'], 'media_back' => $back, 'notes' => $notes, 'aside' => $aside, 'carnets_fermes' => !empty($fermes['fermes'])]);
}

/** La base de travail est-elle abîmée ? (demandé par la page seulement quand elle n'a pas pu lire la généalogie : le contrôle lit tout le fichier) */
function sa_damaged(): bool
{
    if (!is_file(DB_PATH)) { return false; }
    $v = sa_verify(DB_PATH);
    return !$v['ok'] && (!isset($v['detail']) || (bool) preg_match('/malformed|not a database|no such table/i', $v['detail']));
}

/** Taille d'un dossier (ou d'un fichier), sans suivre les liens. */
function sa_du(string $path): int
{
    if (is_link($path)) { return 0; }
    if (is_file($path)) { return (int) @filesize($path); }
    if (!is_dir($path)) { return 0; }
    $n = 0;
    try {
        foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($path, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::LEAVES_ONLY, RecursiveIteratorIterator::CATCH_GET_CHILD) as $i) {
            if ($i->isFile() && !$i->isLink()) { $n += $i->getSize(); }
        }
    } catch (Throwable) {}
    return $n;
}

/** 📦 Pour l'écran : ce qui suit les copies, ce qui n'est dans AUCUNE (avec sa taille), et les registres à vérifier. */
function sa_content(): array
{
    require_once __DIR__ . '/sauvegarde_communs.php';
    $datas = array_merge([SHARED_DATA_DIR], glob(SHARED_DATA_DIR . '/genealogies/*', GLOB_ONLYDIR) ?: []);
    $each = static function (array $rels) use ($datas): int { $n = 0; foreach ($datas as $d) { foreach ($rels as $r) { $n += sa_du($d . '/' . $r); } } return $n; };
    $shared = static function (array $rels): int { $n = 0; foreach ($rels as $r) { $n += sa_du(SHARED_DATA_DIR . '/' . $r); } return $n; };
    // les autres bases rangées à côté de la base ouverte : seules la base ouverte et la première de chaque généalogie sont copiées
    $kept = array_column(sa_targets(true), 'db');
    $others = 0;
    foreach ($datas as $d) {
        foreach (array_merge(glob($d . '/*.sqlite') ?: [], glob($d . '/*.db') ?: [], glob($d . '/bases/*.sqlite') ?: [], glob($d . '/bases/*.db') ?: []) as $f) {
            if (basename($f) !== 'factures-cabinet.sqlite' && !in_array($f, $kept, true) && $f !== DB_PATH) { $others += sa_du($f); }
        }
    }
    $list = array_filter([
        'downloads' => $shared(['htr/venv', 'ban', 'gov', 'meteo', 'histoire', 'prenoms', 'elections', 'bases-officielles', 'brevets-annuaires', 'lieux-patrimoine', 'donnees-maj', 'insee-maj', 'frontieres', 'grands-packs', 'telech-n', 'reference', 'traduction']),
        'assistant' => $each(['assistant-ia']), 'cousins' => $each(['coffre-cousins']), 'archives' => $each(['backups/succ-archives']),
        'bases' => $others, 'aside' => $each(['bases-de-cote', 'bases-abimees']), 'publish' => $each(['site-publish.json', 'site-publish-journal']),
        'received' => $each(['sync-inbox', 'sauvegardes-recues', 'trouvailles-lien', 'musique-originaux']),
    ]);
    $register = -1;
    try { $register = comm_register_count(comm_register_db()); } catch (Throwable) {}
    return ['fonts' => count(array_filter(comm_fonts(pf_dir() . '/index.json'), static fn($f) => !$f['deleted'])), 'proposed' => is_file(SITE_DEFAULTS_PATH), 'register' => max(0, $register),
        'models' => $shared(['htr/models']) + $each(['atelier-train']), 'models_dir' => SHARED_DATA_DIR . '/htr/models', 'left' => $list, 'to_check' => comm_to_check()];
}

/* ═════════ ⛔ La base ne s'ouvre plus : la dernière bonne copie, et la base abîmée mise de côté ═════════ */

/** Les dossiers où chercher des copies : le dossier choisi, les sauvegardes de la généalogie, les dossiers « hors de l'ordinateur ». */
function sa_rescue_folders(): array
{
    $s = sa_settings();
    $dir = sa_check_dir($s, false);
    $folders = [DATA_DIR . '/backups'];
    if ($dir['ok']) { array_unshift($folders, sa_folder($s, GENEALOGY_ID, DATA_DIR)); }
    // les dossiers « hors de cet ordinateur » sont notés dans la base : lus dans la base abîmée si elle répond encore, sinon dans la copie la plus récente
    $sources = [DB_PATH];
    $copies = [];
    foreach ($folders as $f) { foreach (glob($f . '/genealogie-backup-*.db') ?: [] as $c) { $copies[$c] = (int) @filemtime($c); } }
    arsort($copies);
    foreach (array_merge($sources, array_slice(array_keys($copies), 0, 3)) as $source) {
        if (!is_file($source) || !filesize($source)) { continue; }
        try {
            $p = new PDO('sqlite:' . $source, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
            $p->exec('PRAGMA busy_timeout = 1000'); $p->exec('PRAGMA query_only = 1');
            $raw = $p->query("SELECT value FROM app_settings WHERE key='lcnda-offsite-backup'")->fetchColumn(); $p = null;
        } catch (Throwable) { continue; }
        foreach ((array) (json_decode((string) ($raw ?: ''), true)['dirs'] ?? []) as $d) {
            $path = sa_expand((string) ($d['path'] ?? ''));
            if (!sa_dir_ok($path) || (function_exists('glock_forbidden_dir') && glock_forbidden_dir($path))) { continue; }
            $folders[] = GENEALOGY_ID === '' ? $path : $path . '/genealogie-' . GENEALOGY_ID;
        }
        break;
    }
    return array_values(array_unique(array_filter($folders, 'is_dir')));
}

/** Vraiment bonne : contrôle d'intégrité complet, tables de l'app, version lisible ici, et quelque chose dedans. */
function sa_copy_good(string $file): ?array
{
    $check = sa_verify($file);
    if (!$check['ok']) { return null; }
    try {
        $c = new PDO('sqlite:' . $file, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $tables = $c->query("SELECT name FROM sqlite_master WHERE type='table'")->fetchAll(PDO::FETCH_COLUMN);
        if (array_diff(['persons', 'families', 'events', 'event_types', 'places', 'media', 'notes'], $tables)) { return null; }
        if ((int) $c->query('PRAGMA user_version')->fetchColumn() > SCHEMA_VERSION) { return null; }
        if (!$check['persons'] && !(function_exists('database_has_other_content') && database_has_other_content($c))) { return null; }
        $n = [];
        foreach (['persons', 'events', 'media', 'notes'] as $t) { $n[$t] = (int) $c->query("SELECT count(*) FROM {$t}")->fetchColumn(); }
        return $n;
    } catch (Throwable) { return null; }
}

/** La dernière bonne copie de la base ouverte (de la plus récente à la plus ancienne) ; null s'il n'y en a aucune. */
function sa_best_copy(): ?array
{
    $base = substr(active_database_key(), 5);
    $found = [];
    foreach (sa_rescue_folders() as $folder) {
        $idx = sa_index_read($folder);
        foreach (glob($folder . '/genealogie-backup-*.db') ?: [] as $f) {
            $of = (string) ($idx[basename($f)]['base'] ?? '');
            if ($of === '' ? $base !== 'genealogy.sqlite' : $of !== $base) { continue; } // jamais la copie d'une autre base
            $found[] = [(int) @filemtime($f), basename($f), $f];
        }
    }
    usort($found, static fn($a, $b) => $b[0] <=> $a[0] ?: strcmp($b[1], $a[1]));
    $before = function_exists('glock_info') ? glock_info() : ['locked' => false];
    $bad = 0;
    foreach ($found as [$time, $name, $file]) {
        if (function_exists('glock_copy_refused') && glock_copy_refused($file, $before) !== '') { continue; }
        if (!($n = sa_copy_good($file))) { $bad++; continue; }
        return ['name' => $name, 'folder' => dirname($file), 'time' => date('c', $time), 'skipped_bad' => $bad] + $n;
    }
    return null;
}

/** Ce que la base abîmée laisse encore lire (sur une copie d'elle : l'originale n'est pas touchée). */
function sa_damaged_info(): array
{
    $time = 0;
    foreach (['', '-wal'] as $x) { if (is_file(DB_PATH . $x)) { $time = max($time, (int) filemtime(DB_PATH . $x)); } }
    $persons = null;
    $tmp = tempnam(sys_get_temp_dir(), 'lcnda-abimee');
    if ($tmp && @copy(DB_PATH, $tmp)) {
        if (is_file(DB_PATH . '-wal')) { @copy(DB_PATH . '-wal', $tmp . '-wal'); }
        try { $persons = (int) (new PDO('sqlite:' . $tmp, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]))->query('SELECT count(*) FROM persons')->fetchColumn(); } catch (Throwable) {}
    }
    foreach (['', '-wal', '-shm', '-journal'] as $x) { if ($tmp) { @unlink($tmp . $x); } }
    return ['path' => DB_PATH, 'aside' => DATA_DIR . '/bases-abimees', 'time' => $time ? date('c', $time) : null, 'persons' => $persons];
}

/** La base abîmée, recopiée telle quelle (et son journal) dans un dossier à elle, vérifiée octet pour octet. Jamais effacée par l'app. */
function sa_set_aside_damaged(): string
{
    $dir = DATA_DIR . '/bases-abimees/' . date('Ymd-His') . '-' . bin2hex(random_bytes(2));
    if (!@mkdir($dir, 0775, true) && !is_dir($dir)) { throw new RuntimeException(i18n_t('plus assez de place dans le dossier des copies')); }
    $done = [];
    foreach (['', '-wal', '-journal'] as $x) {
        if (!is_file(DB_PATH . $x)) { continue; }
        $to = $dir . '/' . basename(DB_PATH) . $x;
        if (!@copy(DB_PATH . $x, $to) || @sha1_file($to) !== @sha1_file(DB_PATH . $x)) {
            foreach (array_merge($done, [$to]) as $f) { @unlink($f); }
            @rmdir($dir);
            throw new RuntimeException(i18n_t('Pas assez de place pour mettre la base abîmée de côté : rien n’a été changé. Libère de la place, puis recommence.'));
        }
        sa_sync($to); $done[] = $to;
    }
    return $dir . '/' . basename(DB_PATH);
}

/** Actions de la sauvegarde automatique, avant db() (la base peut être remplacée, ou fermée). */
function sa_early(string $action, bool $isWrite, array $payload): void
{
    if (!in_array($action, ['autobackup_status', 'autobackup_tick', 'autobackup_now', 'autobackup_settings', 'autobackup_close', 'autobackup_restore', 'autobackup_check'], true)) { return; }
    // l'app de bureau en quittant : seul le processus principal connaît ce secret (pas de jeton de session)
    if ($action === 'autobackup_close') {
        $secret = (string) getenv('GENEALOGY_LOCAL_SECRET');
        $given = (string) ($_SERVER['HTTP_X_CARNET_LOCAL'] ?? '');
        $local = $secret !== '' && hash_equals($secret, $given);
        if (!$local && !$isWrite) { json_response(['error' => 'Refusé.'], 403); } // POST : jeton déjà vérifié par api.php
        ignore_user_abort(true);
        $r = sa_close();
        // l'app de bureau se ferme : le verrou d'ouverture de la base est rendu (🔄 deux ordinateurs, lib/sync_dossier.php)
        if ($local && function_exists('sd_lock_read') && is_file(DB_PATH)) { $l = sd_lock_read(); if ($l && $l['key'] === sd_machine()['key']) { @unlink(sd_lock_path()); } }
        json_response($r);
    }
    if (!$isWrite) {
        if ($action === 'autobackup_status') {
            $more = !empty($_GET['detail']) ? ['content' => sa_content()] : [];
            if (!empty($_GET['check'])) {
                $more['damaged'] = sa_damaged();
                if ($more['damaged']) { $more += ['broken' => sa_damaged_info(), 'best' => sa_best_copy()]; }
            }
            json_response(sa_status() + $more);
        }
        if ($action === 'autobackup_tick') { json_response(sa_tick() + ['to_erase' => function_exists('bdc_expired') ? count(bdc_expired()) + count(bdc_restes_meteo()) : 0]); }
        if ($action === 'autobackup_check') {
            $s = sa_clean(['dir' => (string) ($_GET['dir'] ?? '')] + sa_settings());
            $d = sa_check_dir($s, false);
            $exp = sa_expand($s['dir']);
            json_response($d + ['cloud' => $exp !== '' && function_exists('offsite_is_cloud') && offsite_is_cloud($exp)]);
        }
        json_response(['error' => 'Action inconnue.'], 400);
    }
    if ($action === 'autobackup_settings') {
        $s = sa_clean(array_merge(sa_settings(), array_intersect_key($payload, SA_DEFAULTS)));
        if ($s['dir'] !== '' && function_exists('glock_forbidden_dir') && glock_forbidden_dir(sa_expand($s['dir']))) { json_response(['error' => 'Ce dossier appartient à l’app (données, médias ou sauvegardes d’une généalogie) : choisis un autre dossier.'], 422); }
        sa_write_json(sa_settings_path(), $s);
        json_response(['ok' => true] + sa_status());
    }
    if ($action === 'autobackup_now') {
        json_response(sa_run('manual', true) + ['status' => sa_status()]);
    }
    if ($action === 'autobackup_restore') { sa_restore($payload); }
}
