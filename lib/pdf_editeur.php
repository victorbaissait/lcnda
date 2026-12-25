<?php
declare(strict_types=1);

/**
 * 📄 Éditeur de PDF (assets/js/heritage-pdf-editor.js) et 🏷 Écrire les informations dans le fichier photo
 * (assets/js/heritage-meta-ecrire.js). Tout le travail sur les fichiers se fait dans le navigateur (pdf.js, pdf-lib,
 * écriture EXIF maison) ; le fichier produit est rangé par les Traitements par lot (lib/lots.php : nouvelle version,
 * l'original reste dans les versions, ↶ Annuler). Ici :
 *  - les projets de l'éditeur de PDF (table pdf_projects, créée à la demande : pdf_projects_ensure) :
 *      GET  api.php?action=pdf_projects | pdf_project&id=
 *      POST api.php?action=pdf_project_write {op: save | rename | delete}   (delete → {undo} : restore_project, lib/projets_annuler.php)
 *    Un projet ne contient que des numéros de médias (les PDF et images de départ restent dans les Médias), l'ordre des pages,
 *    les rotations, les annotations, les zones caviardées et les valeurs du formulaire.
 *  - GET api.php?action=media_meta_info&id= : ce qu'il faut pour écrire dans une photo (has_living : une personne vivante ou confidentielle y est reliée ; titre, légende, date, lieu et ses
 *    coordonnées, personnes reliées — un vivant ou une fiche confidentielle est marqué « caché » ; en consultation, jamais nommé).
 */

const PDF_PROJECT_MAX = 25 * 1024 * 1024;
const PDF_PROJECT_MAX_PAGES = 3000;
const PDF_PROJECT_MAX_SOURCES = 200;

function pdf_projects_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS pdf_projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        media_id INTEGER NOT NULL DEFAULT 0,
        thumb TEXT NOT NULL DEFAULT '',
        pages INTEGER NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

function pdf_project_name(mixed $v): string
{
    return mb_substr(trim(str_replace(["\r", "\n", "\0"], ' ', is_scalar($v) ? (string) $v : '')), 0, 160);
}

function pdf_projects_list(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'pdf_projects')) { return ['projects' => []]; } // 🔒 une lecture ne crée rien : sans la table, rien à montrer
    $out = [];
    foreach ($pdo->query('SELECT p.id, p.name, p.media_id, p.thumb, p.pages, p.data_json, p.updated_at, m.title AS media_title FROM pdf_projects p LEFT JOIN media m ON m.id = p.media_id ORDER BY p.updated_at DESC, p.id DESC') as $r) {
        $d = json_decode((string) $r['data_json'], true);
        $src = is_array($d['sources'] ?? null) ? count($d['sources']) : 0;
        $out[] = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'media_id' => (int) $r['media_id'], 'media_title' => (string) ($r['media_title'] ?? ''),
            'thumb' => (string) $r['thumb'], 'pages' => (int) $r['pages'], 'sources' => $src, 'updated_at' => (string) $r['updated_at']];
    }
    return ['projects' => $out];
}

function pdf_project_get(PDO $pdo, int $id): array
{
    if (!db_table_exists($pdo, 'pdf_projects')) { throw new RuntimeException('Projet introuvable.'); } // 🔒 une lecture ne crée rien : sans la table, rien à montrer
    $s = $pdo->prepare('SELECT * FROM pdf_projects WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new RuntimeException('Projet introuvable.'); }
    $d = json_decode((string) $r['data_json'], true);
    $d = is_array($d) ? $d : [];
    // les médias de départ, avec leur fichier d'aujourd'hui (une nouvelle version a pu être enregistrée depuis)
    $media = [];
    $ids = array_values(array_unique(array_filter(array_map(static fn($x) => safe_int(is_array($x) ? ($x['media_id'] ?? 0) : 0), (array) ($d['sources'] ?? [])))));
    if ($ids) {
        $in = implode(',', array_fill(0, count($ids), '?'));
        $q = $pdo->prepare("SELECT id, title, filename, media_type FROM media WHERE id IN ($in)"); $q->execute($ids);
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $m) { $media[(string) $m['id']] = ['id' => (int) $m['id'], 'title' => (string) $m['title'], 'filename' => (string) $m['filename'], 'media_type' => (string) $m['media_type'], 'exists' => $m['filename'] !== '' && is_file(MEDIA_DIR . '/' . basename((string) $m['filename']))]; }
    }
    return ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'updated_at' => (string) $r['updated_at'], 'rev' => vl_rev($pdo, 'pdf_projects', $id), 'project' => $d, 'media' => (object) $media];
}

/** une annotation : sorte connue, nombres bornés, couleur #rrggbb, texte borné, image (signature) en PNG intégré */
function pdf_mark_clean(mixed $m): ?array
{
    if (!is_array($m) || !in_array($m['t'] ?? '', ['hl', 'rect', 'ellipse', 'line', 'arrow', 'text', 'ink', 'img'], true)) { return null; }
    $n = static fn($v, float $a = -1, float $b = 2) => is_numeric($v) ? max($a, min($b, round((float) $v, 5))) : 0.0;
    $out = ['t' => $m['t'], 'x' => $n($m['x'] ?? 0), 'y' => $n($m['y'] ?? 0), 'w' => $n($m['w'] ?? 0), 'h' => $n($m['h'] ?? 0),
        'color' => preg_match('/^#[0-9a-f]{6}$/i', (string) ($m['color'] ?? '')) ? strtolower((string) $m['color']) : '#d0021b', 'size' => $n($m['size'] ?? 2, 0.5, 60)];
    if ($m['t'] === 'text') { $out['text'] = mb_substr(is_scalar($m['text'] ?? '') ? (string) $m['text'] : '', 0, 4000); }
    if ($m['t'] === 'ink') { $out['pts'] = array_values(array_slice(array_map(static fn($p) => is_array($p) ? [$n($p[0] ?? 0), $n($p[1] ?? 0)] : [0.0, 0.0], is_array($m['pts'] ?? null) ? $m['pts'] : []), 0, 5000)); }
    if ($m['t'] === 'img') {
        $src = (string) ($m['src'] ?? '');
        if (strlen($src) > 2500000 || !preg_match('#^data:image/png;base64,[A-Za-z0-9+/=]+$#', $src)) { return null; }
        $out['src'] = $src; $out['name'] = mb_substr(is_scalar($m['name'] ?? '') ? (string) $m['name'] : '', 0, 120);
    }
    return $out;
}

/** la forme d'un projet : bornée, sources = médias existants */
function pdf_project_clean(PDO $pdo, mixed $p): array
{
    if (!is_array($p)) { throw new LcndaBadInput('Projet illisible.'); }
    $sources = [];
    foreach (array_slice(is_array($p['sources'] ?? null) ? $p['sources'] : [], 0, PDF_PROJECT_MAX_SOURCES) as $s) {
        $mid = safe_int(is_array($s) ? ($s['media_id'] ?? 0) : 0);
        $kind = is_array($s) && ($s['kind'] ?? '') === 'image' ? 'image' : 'pdf';
        if ($mid <= 0) { throw new LcndaBadInput('Un fichier du projet n’est pas dans les médias.'); }
        $sources[] = ['media_id' => $mid, 'kind' => $kind];
    }
    if ($sources) {
        $ids = array_values(array_unique(array_column($sources, 'media_id')));
        $in = implode(',', array_fill(0, count($ids), '?'));
        $q = $pdo->prepare("SELECT count(*) FROM media WHERE id IN ($in)"); $q->execute($ids);
        if ((int) $q->fetchColumn() !== count($ids)) { throw new LcndaBadInput('Un fichier du projet n’est plus dans les médias.'); }
    }
    $pages = [];
    foreach (array_slice(is_array($p['pages'] ?? null) ? $p['pages'] : [], 0, PDF_PROJECT_MAX_PAGES) as $pg) {
        if (!is_array($pg)) { continue; }
        $s = safe_int($pg['s'] ?? -1, -1);
        if ($s < 0 || $s >= count($sources)) { continue; }
        $rot = safe_int($pg['rot'] ?? 0);
        $pages[] = ['s' => $s, 'p' => max(0, min(100000, safe_int($pg['p'] ?? 0))), 'rot' => in_array($rot, [0, 90, 180, 270], true) ? $rot : 0, 'split' => !empty($pg['split']),
            'marks' => is_array($pg['marks'] ?? null) ? array_values(array_filter(array_map('pdf_mark_clean', array_slice($pg['marks'], 0, 2000)))) : [],
            'redact' => is_array($pg['redact'] ?? null) ? array_values(array_slice(array_map(static fn($z) => is_array($z) ? ['x' => (float) ($z['x'] ?? 0), 'y' => (float) ($z['y'] ?? 0), 'w' => (float) ($z['w'] ?? 0), 'h' => (float) ($z['h'] ?? 0)] : null, $pg['redact']), 0, 500)) : []];
    }
    $form = [];
    foreach (is_array($p['form'] ?? null) ? $p['form'] : [] as $k => $vals) {
        if (!is_array($vals) || !preg_match('/^\d{1,3}$/', (string) $k)) { continue; }
        foreach (array_slice($vals, 0, 2000, true) as $name => $v) { $form[(string) $k][mb_substr((string) $name, 0, 300)] = is_bool($v) ? $v : mb_substr(is_scalar($v) ? (string) $v : '', 0, 5000); }
    }
    return ['v' => 1, 'sources' => $sources, 'pages' => $pages, 'form' => (object) $form, 'opts' => ['strip' => !empty($p['opts']['strip'] ?? true)]];
}

function pdf_project_save(PDO $pdo, array $d): array
{
    pdf_projects_ensure($pdo);
    $id = safe_int($d['id'] ?? 0);
    $name = pdf_project_name($d['name'] ?? '');
    if ($name === '') { throw new LcndaBadInput('Donne un nom au projet.'); }
    $p = pdf_project_clean($pdo, $d['project'] ?? null);
    $json = json_encode($p, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) { throw new LcndaBadInput('Projet illisible.'); }
    if (strlen($json) > PDF_PROJECT_MAX) { throw new LcndaBadInput('Projet trop lourd (25 Mo au plus) : retire des signatures ou des dessins.'); }
    $thumb = (string) ($d['thumb'] ?? '');
    if ($thumb !== '' && (strlen($thumb) > 300000 || !preg_match('#^data:image/(jpeg|png);base64,[A-Za-z0-9+/=]+$#', $thumb))) { $thumb = ''; }
    $media = (int) ($p['sources'][0]['media_id'] ?? 0);
    $kept = vl_check($pdo, 'pdf_projects', $id, $d);
    if ($id) {
        $s = $pdo->prepare('UPDATE pdf_projects SET name=?, media_id=?, thumb=?, pages=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?');
        $s->execute([$name, $media, $thumb, count($p['pages']), $json, $id]);
        if (!$s->rowCount()) { throw new RuntimeException('Projet introuvable.'); }
    } else {
        $pdo->prepare('INSERT INTO pdf_projects(name, media_id, thumb, pages, data_json) VALUES(?,?,?,?,?)')->execute([$name, $media, $thumb, count($p['pages']), $json]);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'pdf_project', $id, 'update', 'Éditeur de PDF : projet « ' . $name . ' » enregistré');
    return ['id' => $id, 'name' => $name, 'rev' => vl_rev($pdo, 'pdf_projects', $id), 'kept' => $kept, 'rev_avant' => $GLOBALS['vl_avant'] ?? ''];
}

function pdf_project_rename(PDO $pdo, array $d): array
{
    pdf_projects_ensure($pdo);
    $id = safe_int($d['id'] ?? 0); $name = pdf_project_name($d['name'] ?? '');
    if ($name === '') { throw new LcndaBadInput('Donne un nom au projet.'); }
    $avant = vl_rev($pdo, 'pdf_projects', $id);
    $s = $pdo->prepare('UPDATE pdf_projects SET name=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$name, $id]);
    if (!$s->rowCount()) { throw new RuntimeException('Projet introuvable.'); }
    return ['id' => $id, 'name' => $name, 'rev_avant' => $avant, 'rev' => vl_rev($pdo, 'pdf_projects', $id)];
}

function pdf_project_delete(PDO $pdo, array $d): array
{
    pdf_projects_ensure($pdo);
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT name FROM pdf_projects WHERE id=?'); $s->execute([$id]); $name = $s->fetchColumn();
    if ($name === false) { throw new RuntimeException('Projet introuvable.'); }
    if (!function_exists('project_undo_keep')) { require_once __DIR__ . '/projets_annuler.php'; }
    $undo = project_undo_keep($pdo, 'pdf_projects', $id); // ↶ Annuler (restore_project)
    $pdo->prepare('DELETE FROM pdf_projects WHERE id=?')->execute([$id]);
    log_change($pdo, 'pdf_project', $id, 'delete', 'Éditeur de PDF : projet « ' . $name . ' » supprimé');
    return ['id' => $id, 'undo' => $undo];
}

/** 🏷 ce qu'il faut pour écrire dans une photo, depuis la fiche du média */
function media_meta_info(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM media WHERE id=?'); $s->execute([$id]); $m = $s->fetch(PDO::FETCH_ASSOC);
    if (!$m) { throw new RuntimeException('Média introuvable.'); }
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $people = [];
    $hasLiving = false; // ℹ️ Infos du fichier : en consultation, la position GPS d'une photo de vivants n'est pas montrée (assets/js/app-infos-fichier.js)
    $q = $pdo->prepare("SELECT p.id, p.first_name, p.last_name, p.living_status, p.is_private FROM media_links l JOIN persons p ON p.id = l.entity_id WHERE l.media_id=? AND l.entity_type='person' ORDER BY l.position, l.id");
    $q->execute([$id]);
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $p) {
        $hidden = ($p['living_status'] ?? '') === 'living' || !empty($p['is_private']);
        if ($hidden) { $hasLiving = true; }
        if ($hidden && $kiosk) { continue; } // 🔒 mode consultation : jamais un vivant
        $people[] = ['id' => (int) $p['id'], 'name' => trim(($p['first_name'] ?? '') . ' ' . ($p['last_name'] ?? '')), 'hidden' => $hidden];
    }
    // le lieu : celui de la photo, sinon celui d'un événement relié
    $place = null;
    $placeId = isset($m['place_id']) ? safe_int($m['place_id']) : 0;
    $date = (string) ($m['date_text'] ?? '');
    if (!$placeId || $date === '') {
        $e = $pdo->prepare("SELECT e.place_id, e.date_text FROM media_links l JOIN events e ON e.id = l.entity_id WHERE l.media_id=? AND l.entity_type='event' ORDER BY l.position, l.id LIMIT 1");
        $e->execute([$id]); $ev = $e->fetch(PDO::FETCH_ASSOC);
        if ($ev) { if (!$placeId) { $placeId = safe_int($ev['place_id'] ?? 0); } if ($date === '') { $date = (string) ($ev['date_text'] ?? ''); } }
    }
    if ($placeId) {
        $pl = $pdo->prepare('SELECT id, name, county, state, country, latitude, longitude FROM places WHERE id=?'); $pl->execute([$placeId]); $r = $pl->fetch(PDO::FETCH_ASSOC);
        if ($r) { $place = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'state' => (string) $r['state'], 'country' => (string) $r['country'], 'lat' => $r['latitude'] !== null ? (float) $r['latitude'] : null, 'lon' => $r['longitude'] !== null ? (float) $r['longitude'] : null]; }
    }
    $fn = basename((string) $m['filename']);
    return ['id' => (int) $m['id'], 'title' => (string) $m['title'], 'description' => (string) $m['description'], 'date_text' => $date, 'filename' => $fn,
        'media_type' => (string) $m['media_type'], 'exists' => $fn !== '' && is_file(MEDIA_DIR . '/' . $fn), 'place' => $place, 'people' => $people, 'kiosk' => $kiosk, 'has_living' => $hasLiving];
}

function pdf_editeur_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite) {
            if ($action === 'pdf_projects') { json_response(pdf_projects_list($pdo)); }
            if ($action === 'pdf_project') { json_response(pdf_project_get($pdo, safe_int($_GET['id'] ?? 0))); }
            if ($action === 'media_meta_info') { json_response(media_meta_info($pdo, safe_int($_GET['id'] ?? 0))); }
        }
        if ($isWrite && $action === 'pdf_project_write') {
            $op = scalar_text($payload['op'] ?? '', 'op');
            $pdo->beginTransaction();
            try {
                $out = match ($op) {
                    'save' => pdf_project_save($pdo, $payload),
                    'rename' => pdf_project_rename($pdo, $payload),
                    'delete' => pdf_project_delete($pdo, $payload),
                    default => throw new LcndaBadInput('Opération inconnue sur les projets PDF.'),
                };
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) { $pdo->rollBack(); }
                throw $e;
            }
            json_response(['ok' => true] + $out);
        }
        json_response(['error' => 'Action inconnue de l’éditeur de PDF.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], str_contains($e->getMessage(), 'introuvable') ? 404 : 422);
    }
}
