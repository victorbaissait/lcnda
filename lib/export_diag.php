<?php
declare(strict_types=1);

/**
 * 🔎 Quand un export se passe mal (docs/UI.md, « Le diagnostic d'un export » ; page : assets/js/app-export-diagnostic.js).
 *
 *  1. export_garde() : les exports qui écrivent au fur et à mesure (CSV, JSON, GEDCOM, rapport, livre…) passent par un fichier à
 *     part, envoyé seulement s'il est entier. Avant, une erreur au milieu donnait un faux fichier (le message d'erreur collé à la
 *     fin) ou remplaçait l'application par une page blanche.
 *       &essai=1  : tout est fait, mais seule la taille est rendue (pour chercher la fiche qui bloque) ;
 *       &compte=1 : seulement les nombres que le fichier doit contenir (« Dans LCNDA » de la fenêtre « Le fichier est bon »).
 *  2. &sauf=12,15 (sans ces fiches) et &seul=1-400 (seulement ces numéros, pour l'essai) : export_sauf(), lib/vivants.php.
 *  3. Les gros fichiers (sauvegarde complète, .db, arbre avec les photos) : &prepare=1 les prépare d'abord et rend un ticket
 *     (une erreur se voit donc avant), puis GET export_ticket&t=… envoie le fichier et le retire.
 *  4. GET export_diag : ce que l'app a vérifié (la base, la place, les photos, les fiches). Une lecture : rien n'est écrit dans la base.
 *
 * Le ménage (export_pret_purge, à l'ouverture de la page) : un fichier préparé et jamais repris est retiré au bout d'une demi-heure ;
 * ce qu'une application quittée en pleine sauvegarde a laissé dans le dossier temporaire (une copie entière de la généalogie), au bout
 * d'un jour : une grosse sauvegarde encore en cours n'est donc jamais touchée.
 */

require_once __DIR__ . '/imports.php'; // ImportSourceStatement

/** Les exports écrits au fur et à mesure : un fichier n'en sort que s'il est entier */
const EXPORTS_GARDES = ['export_csv', 'export_csv_global', 'export_json', 'export_gedcom', 'export_research_report', 'export_family_book', 'export_plus', 'sources_export'];

const EXPORT_PRET = 'lcnda-export-pret-';
const EXPORT_PRET_AGE = 1800; // secondes
const EXPORT_RESTES_AGE = 86400;

/**
 * Pendant un export, la base est lue sans faire confiance à ses textes, comme celle d'un autre logiciel (lib/imports.php) : une lettre mal
 * codée ou un caractère de contrôle, venus d'un vieux fichier importé, feraient refuser tout le fichier ailleurs, ou perdre le texte où ils sont.
 */
final class ExportStatement extends ImportSourceStatement
{
    protected static function text(string $v): string { return text_lisible($v); }
}
function export_lecture(PDO $pdo): void { $pdo->setAttribute(PDO::ATTR_STATEMENT_CLASS, [ExportStatement::class, []]); }

/* ═════════ Pourquoi ═════════ */

/**
 * La sorte d'empêchement, pour la page : busy (base tenue par un autre programme), disk (plus de place), corrupt (base abîmée),
 * cut (disque débranché), refused (refus voulu : la phrase dit pourquoi), unknown (le reste : souvent une donnée inattendue).
 */
function export_why(Throwable $e): string
{
    if ($e instanceof LcndaDbBusy) { return 'busy'; }
    $m = $e->getMessage();
    if ($e instanceof PDOException) {
        $code = (int) ($e->errorInfo[1] ?? 0) & 255;
        if ($code === 5 || $code === 6 || preg_match('/database (?:table )?is locked/i', $m)) { return 'busy'; }
        if ($code === 13 || stripos($m, 'disk is full') !== false) { return 'disk'; }
        if ($code === 11 || $code === 26 || preg_match('/malformed|not a database/i', $m)) { return 'corrupt'; }
        if ($code === 10 || $code === 14) { return export_free() < 20 * 1048576 ? 'disk' : 'cut'; }
        return 'unknown';
    }
    if ($e instanceof LcndaExportPlace) { return 'disk'; }
    return $e instanceof RuntimeException ? 'refused' : 'unknown'; // RuntimeException : une phrase écrite pour la personne
}

/** Plus assez de place pour fabriquer le fichier : combien il en faut, combien il en reste (octets) */
if (!class_exists('LcndaExportPlace')) { class LcndaExportPlace extends RuntimeException {} }

/** La réponse « plus de place » (507), avec les deux nombres */
function export_no_room(string $say, int $need): never
{
    json_response(['error' => $say, 'why' => 'disk', 'need' => $need, 'free' => export_free()], 507);
}

/** La place libre là où les fichiers se préparent */
function export_free(): int
{
    $f = @disk_free_space(sys_get_temp_dir());
    return $f === false ? PHP_INT_MAX : (int) $f;
}

/* ═════════ 1. Un fichier n'est donné que s'il est entier ═════════ */

/** À appeler juste avant l'export : tout ce qu'il écrit va dans un fichier à part ; export_garde_rend() le donne à la fin. */
function export_garde(PDO $pdo, string $action): void
{
    if (($_GET['compte'] ?? '') === '1') { json_response(['ok' => true, 'compte' => export_compte($pdo, $action)]); }
    if (function_exists('memory_at_least')) { memory_at_least(1024); }
    @set_time_limit(0);
    export_lecture($pdo);
    try { $path = export_tmp('fichier'); $h = @fopen($path, 'w+b'); } catch (Throwable) { $h = false; }
    if (!$h) { json_response(['error' => 'Impossible de créer le fichier temporaire d’export.', 'why' => 'disk', 'free' => export_free()], 507); }
    $g = new stdClass;
    $g->h = $h; $g->path = $path; $g->short = false;
    ob_start(static function (string $part, int $phase) use ($g): string {
        if (($phase & PHP_OUTPUT_HANDLER_CLEAN) === 0 && $part !== '' && !$g->short && @fwrite($g->h, $part) !== strlen($part)) { $g->short = true; } // disque plein
        return '';
    }, 1048576);
    $g->level = ob_get_level();
    $GLOBALS['LCNDA_GARDE'] = $g;
    register_shutdown_function('export_garde_rend');
}

/** Une erreur (json_response) pendant l'export : ce qui était déjà écrit n'est pas donné. */
function export_garde_lache(): void
{
    $g = $GLOBALS['LCNDA_GARDE'] ?? null;
    if (!$g) { return; }
    $GLOBALS['LCNDA_GARDE'] = null;
    while (ob_get_level() >= $g->level) { ob_end_clean(); }
    fclose($g->h); @unlink($g->path);
}

/** À la fin : le fichier entier part ; sinon une erreur claire, jamais un morceau. */
function export_garde_rend(): void
{
    $g = $GLOBALS['LCNDA_GARDE'] ?? null;
    if (!$g) { return; }
    $GLOBALS['LCNDA_GARDE'] = null;
    if (ob_get_level() < $g->level || headers_sent()) { fclose($g->h); @unlink($g->path); return; } // l'export a envoyé lui-même son fichier, ou l'arrêt est déjà dit
    while (ob_get_level() >= $g->level) { ob_end_flush(); }
    $last = error_get_last();
    $fatal = $last && in_array($last['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true);
    if (!@fflush($g->h)) { $g->short = true; }
    if ($g->short || $fatal) {
        fclose($g->h); @unlink($g->path);
        foreach (['Content-Length', 'Content-Disposition', 'Content-Encoding'] as $k) { header_remove($k); }
        http_response_code($g->short ? 507 : 500);
        header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store, private');
        $say = $g->short ? 'Plus assez de place sur le disque : le fichier n’a pas pu être écrit en entier.' : 'Export impossible.';
        echo json_encode(['error' => function_exists('i18n_t') ? i18n_t($say) : $say, 'why' => $g->short ? 'disk' : 'unknown', 'free' => export_free()], JSON_UNESCAPED_UNICODE);
        return;
    }
    $size = (int) (fstat($g->h)['size'] ?? 0);
    if (($_GET['essai'] ?? '') === '1') { // pour de faux : la taille seulement
        fclose($g->h); @unlink($g->path);
        foreach (['Content-Length', 'Content-Disposition', 'Content-Encoding'] as $k) { header_remove($k); }
        header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store, private');
        echo json_encode(['ok' => true, 'bytes' => $size]);
        return;
    }
    ignore_user_abort(true); // la page s'en va : le fichier de travail est retiré quand même
    header('Content-Length: ' . $size);
    header('Cache-Control: no-store, private');
    rewind($g->h);
    while (!feof($g->h) && !connection_aborted()) { echo (string) fread($g->h, 1048576); flush(); }
    fclose($g->h); @unlink($g->path);
}

/* ═════════ Les nombres que le fichier doit contenir ═════════ */

/** « Dans LCNDA » : combien d'éléments de chaque sorte cet export prend dans la base (mêmes règles que lui : vivants, confidentiels). */
function export_compte(PDO $pdo, string $action): array
{
    $people = static function () use ($pdo): int {
        $n = 0;
        foreach ($pdo->query('SELECT id FROM persons') as $r) { if (export_person_allowed($r)) { $n++; } }
        return $n;
    };
    $type = safe_text($_GET['type'] ?? 'persons');
    $log = static fn(bool $hide): int => $hide ? count(change_log_hide_private($pdo, $pdo->query('SELECT * FROM change_log')->fetchAll())) : (int) $pdo->query('SELECT count(*) FROM change_log')->fetchColumn();
    return match (true) {
        $action === 'export_csv' && $type === 'events' => ['events' => count(export_event_rows($pdo))],
        $action === 'export_csv' && $type === 'media' => ['media' => count(media_list_rows($pdo, '%%', 100000, 0))],
        $action === 'export_csv' && $type === 'changes' => ['changes' => $log(false)],
        $action === 'export_csv' => ['persons' => $people()],
        $action === 'export_csv_global' => ['persons' => $people(), 'events' => count(export_event_rows($pdo)), 'media' => count(media_list_rows($pdo, '%%', 100000, 0)), 'changes' => $log(true)],
        $action === 'export_json' => array_map('count', export_json_parts($pdo)),
        default => [],
    };
}

/* ═════════ 3. Gros fichiers : préparés d'abord, envoyés ensuite ═════════ */

/** Pour de faux (&essai=1, &compte=1) : rien ne sort, donc rien n'est noté. Seuls ces exports le savent : tous les autres donnent leur fichier, et c'est noté. */
function export_pour_de_faux(string $action): bool
{
    $garde = in_array($action, EXPORTS_GARDES, true);
    return ($garde && ($_GET['compte'] ?? '') === '1') || (($garde || $action === 'export_full_backup' || $action === 'export_sqlite') && ($_GET['essai'] ?? '') === '1');
}

/** Préparer sans envoyer ? (&prepare=1 ; &essai=1 : pour de faux, seule la taille est rendue) */
function export_prepare(): bool { return ($_GET['prepare'] ?? '') === '1' || ($_GET['essai'] ?? '') === '1' || !empty($GLOBALS['LCNDA_EXPORT_PREPARE']); }

/** Les fichiers préparés et jamais repris (page fermée, enregistrement annulé), et ce qu'une application quittée en route a laissé, sont retirés. */
function export_pret_purge(int $age = EXPORT_PRET_AGE, int $left = EXPORT_RESTES_AGE): void
{
    $t = sys_get_temp_dir();
    foreach (@scandir($t, SCANDIR_SORT_NONE) ?: [] as $n) {
        if (!preg_match('/^lcnda-(export-pret-[0-9a-f]{32}|(?:paquet|sauvegarde|protegee|communs)-[0-9a-f]{12})$/', $n, $m)) { continue; }
        $d = $t . '/' . $n;
        if (is_link($d) || !is_dir($d) || time() - (int) @filemtime($d) < (str_starts_with($m[1], 'export') ? $age : $left)) { continue; }
        export_dir_drop($d);
    }
}

/** Retire un de ces dossiers et les fichiers qu'il contient (jamais ce vers quoi mène un lien). */
function export_dir_drop(string $dir): void
{
    foreach ([$dir . '/polices', $dir] as $d) {
        if (is_link($d) || !is_dir($d)) { continue; }
        foreach (@scandir($d) ?: [] as $f) { if (is_link($d . '/' . $f) || is_file($d . '/' . $f)) { @unlink($d . '/' . $f); } }
        @rmdir($d);
    }
}

/** Un fichier de travail, dans un dossier à soi : retiré à la fin de la demande, ou par export_pret_purge si l'application a été quittée en route. */
function export_tmp(string $name): string
{
    static $dir = null, $n = 0;
    if ($dir === null) {
        $made = sys_get_temp_dir() . '/lcnda-paquet-' . bin2hex(random_bytes(6));
        if (!@mkdir($made, 0700)) { throw new LcndaExportPlace('Impossible de créer le fichier temporaire d’export.'); }
        $dir = $made;
        register_shutdown_function(static function () use ($made): void { register_shutdown_function(static fn() => export_dir_drop($made)); }); // en tout dernier : le fichier est parti
    }
    return $dir . '/' . (++$n) . '-' . $name;
}

/** Un .zip qu'on vient de remplir : écrit en entier, ou la raison est dite (disque plein) ; jamais un fichier vide ou coupé */
function export_zip_fini(ZipArchive $zip, string $path): void
{
    $ok = @$zip->close(); $said = (string) (error_get_last()['message'] ?? '');
    clearstatcache(true, $path);
    if ($ok && (int) @filesize($path) > 0) { return; }
    @unlink($path);
    $full = export_free() < 20 * 1048576 || stripos($said, 'space') !== false;
    json_response(['error' => $full ? 'Plus assez de place sur le disque : le fichier n’a pas pu être écrit en entier.' : 'Impossible de préparer le fichier.', 'why' => $full ? 'disk' : 'unknown', 'free' => export_free()], $full ? 507 : 500);
}

/** L'export n'a pas pu se faire : une phrase écrite pour la personne (422) ; une panne de la base (occupée, abîmée, disque plein) est dite par api.php */
function export_refuse(RuntimeException $e): never
{
    if ($e instanceof PDOException || $e instanceof LcndaDbBusy) { throw $e; }
    $why = export_why($e);
    json_response(['error' => $e->getMessage(), 'why' => $why] + ($why === 'disk' ? ['free' => export_free()] : []), $why === 'disk' ? 507 : 422);
}

/** Met de côté le fichier fabriqué et répond avec son ticket : {ticket, name, bytes, …$plus} */
function export_pret(string $path, string $name, string $mime, array $plus = []): never
{
    export_pret_purge();
    if (($_GET['essai'] ?? '') === '1') { $n = (int) @filesize($path); @unlink($path); json_response(['ok' => true, 'bytes' => $n]); }
    $t = bin2hex(random_bytes(16)); $dir = sys_get_temp_dir() . '/' . EXPORT_PRET . $t;
    if (!@mkdir($dir, 0700) || !@rename($path, $dir . '/f')) { export_dir_drop($dir); json_response(['error' => 'Impossible de créer le fichier temporaire d’export.', 'why' => 'disk', 'free' => export_free()], 507); }
    clearstatcache();
    $size = (int) filesize($dir . '/f');
    if (@file_put_contents($dir . '/i.json', json_encode(['name' => $name, 'mime' => $mime, 'g' => sha1(DB_PATH)])) === false) { export_dir_drop($dir); json_response(['error' => 'Impossible de créer le fichier temporaire d’export.', 'why' => 'disk', 'free' => export_free()], 507); }
    json_response(['ok' => true, 'ticket' => $t, 'name' => $name, 'bytes' => $size] + $plus);
}

/** GET export_ticket&t=… : envoie le fichier préparé, puis le retire ; &fini=1 : le retire sans l'envoyer (enregistrement annulé). */
function export_ticket(): never
{
    $t = is_string($_GET['t'] ?? null) ? $_GET['t'] : '';
    $dir = sys_get_temp_dir() . '/' . EXPORT_PRET . $t;
    $i = preg_match('/^[0-9a-f]{32}$/', $t) ? json_decode((string) @file_get_contents($dir . '/i.json'), true) : null;
    if (!is_array($i) || ($i['g'] ?? '') !== sha1(DB_PATH) || !is_file($dir . '/f')) { json_response(['error' => 'Ce fichier n’est plus là : relance l’export.', 'why' => 'gone'], 410); }
    if (($_GET['fini'] ?? '') === '1') { export_dir_drop($dir); json_response(['ok' => true]); }
    @set_time_limit(0); ignore_user_abort(true);
    $size = (int) filesize($dir . '/f'); $h = @fopen($dir . '/f', 'rb');
    if (!$h) { json_response(['error' => 'Ce fichier n’est plus là : relance l’export.', 'why' => 'gone'], 410); }
    while (ob_get_level() > 0) { ob_end_clean(); }
    header('Content-Type: ' . $i['mime']);
    header('Content-Disposition: attachment; filename="' . $i['name'] . '"');
    header('Content-Length: ' . $size);
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    $sent = 0;
    while (!feof($h) && !connection_aborted()) { $part = (string) fread($h, 1048576); echo $part; flush(); $sent += strlen($part); }
    fclose($h);
    if ($sent >= $size && !connection_aborted()) { export_dir_drop($dir); }
    exit;
}

/** Une copie de la base, rouverte : combien de personnes et d'événements s'y lisent (vide : elle ne s'ouvre pas) */
function export_base_lue(string $path): array
{
    try {
        $c = new PDO('sqlite:' . $path, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        if (filesize($path) <= 600 * 1048576 && (string) $c->query('PRAGMA quick_check(1)')->fetchColumn() !== 'ok') { return []; }
        return ['persons' => (int) $c->query('SELECT count(*) FROM persons')->fetchColumn(), 'events' => (int) $c->query('SELECT count(*) FROM events')->fetchColumn()];
    } catch (Throwable) { return []; }
}

/* ═════════ 4. Ce que l'app a vérifié ═════════ */

/** Les photos et documents dont le fichier manque ou est vide : [trouvés, liste (id, titre, pourquoi, fiche)] */
function export_photos(PDO $pdo, int $max = 200, ?array $ids = null): array
{
    $ok = 0; $bad = [];
    foreach ($pdo->query("SELECT id, title, filename FROM media WHERE trim(COALESCE(filename,''))<>'' ORDER BY id") as $m) {
        $f = trim((string) $m['filename']);
        if (preg_match('#^https?://#i', $f) || ($ids !== null && !in_array((int) $m['id'], $ids, true))) { continue; } // un lien : rien à mettre dans le fichier
        $p = MEDIA_DIR . '/' . basename(str_replace('\\', '/', $f));
        $why = !is_file($p) ? 'absent' : (@filesize($p) === 0 ? 'vide' : '');
        if ($why === '') { $ok++; } else { $bad[(int) $m['id']] = ['id' => (int) $m['id'], 'title' => trim((string) $m['title']), 'why' => $why, 'person' => null]; }
    }
    $list = array_slice($bad, 0, $max, true);
    if ($list) {
        $q = $pdo->prepare("SELECT p.id, trim(COALESCE(p.first_name,'')||' '||COALESCE(p.last_name,'')) AS name FROM persons p WHERE p.id=(
            SELECT COALESCE(CASE l.entity_type WHEN 'person' THEN l.entity_id WHEN 'event' THEN (SELECT COALESCE(e.person_id, f.partner1_id, f.partner2_id) FROM events e LEFT JOIN families f ON f.id=e.family_id WHERE e.id=l.entity_id)
                WHEN 'family' THEN (SELECT COALESCE(f.partner1_id, f.partner2_id) FROM families f WHERE f.id=l.entity_id) END, 0)
            FROM media_links l WHERE l.media_id=? AND l.entity_type IN ('person','event','family') ORDER BY l.entity_type='person' DESC, l.id LIMIT 1)");
        foreach ($list as $id => $x) { $q->execute([$id]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); if ($r) { $list[$id]['person'] = ['id' => (int) $r['id'], 'name' => (string) $r['name']]; } }
    }
    return [$ok, count($bad), array_values($list)];
}

/** Les fichiers des photos : combien, et leur poids */
function export_media_bytes(): int
{
    require_once __DIR__ . '/backup.php';
    $n = 0; foreach (backup_media_files() as $f) { $n += (int) @filesize($f); }
    return $n;
}

/**
 * GET export_diag&quoi=<l'export raté> : {base: {ok, detail?}, place: {ok, free, need}, photos: {ok, found, missing, list}, fiches: {n, max}, copie}
 * &photos=1 : seulement la liste des photos qui manquent.
 */
function export_diag(PDO $pdo): never
{
    @set_time_limit(120);
    if (($_GET['photos'] ?? '') === '1') { $ids = array_values(array_filter(array_map('intval', explode(',', (string) ($_GET['ids'] ?? ''))))); [$ok, $bad, $list] = export_photos($pdo, 200, $ids ?: null); json_response(['ok' => true, 'photos' => ['found' => $ok, 'missing' => $bad, 'list' => $list]]); }
    $quoi = safe_text($_GET['quoi'] ?? ''); $format = safe_text($_GET['format'] ?? '');
    $out = ['ok' => true];
    // la base : lisible du début à la fin ? (au-delà de 600 Mo, seulement son début : le contrôle entier durerait plusieurs minutes)
    $bytes = (int) @filesize(DB_PATH);
    $out['base'] = ['ok' => true, 'bytes' => $bytes, 'checked' => $bytes <= 600 * 1048576];
    try {
        $say = $out['base']['checked'] ? (string) $pdo->query('PRAGMA quick_check(1)')->fetchColumn() : 'ok';
        $pdo->query('SELECT count(*) FROM persons')->fetchColumn();
        if ($say !== 'ok') { $out['base']['ok'] = false; }
    } catch (Throwable $e) { $out['base']['ok'] = false; $out['base']['why'] = export_why($e) === 'busy' ? 'busy' : 'corrupt'; }
    if (!$out['base']['ok'] && ($out['base']['why'] ?? '') !== 'busy') {
        require_once __DIR__ . '/sauvegarde_auto.php';
        try { $c = sa_best_copy(); $out['copie'] = $c ? ['time' => $c['time'], 'persons' => $c['persons'] ?? null] : null; } catch (Throwable) { $out['copie'] = null; }
    }
    // la place : ce que cet export demande le temps de se préparer
    $full = $quoi === 'export_full_backup'; $pack = in_array($format, ['gedzip', 'gpkg'], true);
    $need = 50 * 1048576;
    try { if ($full || $pack) { $need = (int) ((export_media_bytes() + 2 * $bytes) * 1.1); } elseif ($quoi === 'export_sqlite') { $need = (int) ($bytes * 1.1); } } catch (Throwable) {}
    $free = export_free();
    $out['place'] = ['ok' => $free >= $need, 'free' => $free === PHP_INT_MAX ? null : $free, 'need' => $need];
    try { [$ok, $bad, $list] = export_photos($pdo, 50); $out['photos'] = ['ok' => $bad === 0, 'found' => $ok, 'missing' => $bad, 'list' => $list, 'inside' => $full || $pack]; } catch (Throwable) {}
    try { $r = $pdo->query('SELECT count(*) AS n, COALESCE(max(id),0) AS m FROM persons')->fetch(PDO::FETCH_ASSOC); $out['fiches'] = ['n' => (int) $r['n'], 'max' => (int) $r['m']]; } catch (Throwable) {}
    json_response($out);
}

/** GET export_diag&fiche=12 : le nom d'une fiche (celle qui bloque), pour l'écran seulement */
function export_diag_fiche(PDO $pdo, int $id): never
{
    $q = $pdo->prepare("SELECT id, trim(COALESCE(first_name,'')||' '||COALESCE(last_name,'')) AS name FROM persons WHERE id=?"); $q->execute([$id]);
    $r = $q->fetch(PDO::FETCH_ASSOC);
    json_response(['ok' => (bool) $r, 'id' => $id, 'name' => $r ? (string) $r['name'] : '']);
}
