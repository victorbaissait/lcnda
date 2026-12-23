<?php
declare(strict_types=1);

/**
 * 🛠️ Écran « Outils de modification » (maquette validée : maquette-outils-ecran.html, points 1 à 6) — côté serveur.
 *
 *  - ⭐ favoris et 🏷 étiquettes colorées des projets de tous les outils, 🕘 dernière ouverture (pour l'onglet « Récents ») :
 *    tables edit_project_meta et edit_project_tags, créées par oe_ensure() (pas de migration numérotée) ;
 *  - ⧉ Dupliquer un projet (une copie à modifier sans toucher l'original) ;
 *  - ⤓ Exporter un projet dans un fichier « .lcnda-projet » (JSON, jamais du code) et ⤒ le réimporter.
 *    À l'import tout est vérifié : l'outil doit être connu, la table vient de l'outil (jamais du fichier), seules les colonnes
 *    qui existent sont gardées, textes bornés, vignettes « data:image » seulement, fichier son par extension autorisée.
 *
 * Routes « oe_* » (api.php appelle oe_dispatch()). Le mode consultation (kiosque, invités) est déjà arrêté par kiosk_guard
 * pour tout ce qui écrit ; l'export y est refusé aussi. Essai : tests/test-outils-ecran.js
 */

const OE_FILE_TYPE = 'lcnda-projet';
const OE_MAX_FILE = 40_000_000;
const OE_MAX_AUDIO = 25_000_000;
const OE_AUDIO_EXT = ['flac', 'wav', 'webm', 'ogg', 'mp3', 'm4a', 'opus'];
/** chaque outil qui a des projets dans la base : [table, colonne du nom, colonne de sorte, valeur de la sorte] */
const OE_TOOLS = [
    'montage' => ['montage_projects', 'name', '', ''],
    'audio' => ['audio_projects', 'name', '', ''],
    'retouch' => ['retouch_projects', 'name', '', ''],
    'vector' => ['vector_docs', 'name', '', ''],
    'maps' => ['vector_docs', 'name', '', ''],
    'decortree' => ['vector_docs', 'name', '', ''],
    'cards' => ['vector_docs', 'name', '', ''],
    'seals' => ['vector_docs', 'name', '', ''],
    'layout' => ['layout_documents', 'name', '', ''],
    'house' => ['houses', 'name', '', ''],
    'slideshow' => ['slideshows', 'name', '', ''],
    'sheet' => ['workbooks', 'name', 'kind', 'book'],
    'photocmp' => ['photo_comparisons', 'title', '', ''],
    'collage' => ['tool_docs', 'name', 'kind', 'collage'],
    'ecriture' => ['tool_docs', 'name', 'kind', 'ecriture'],
    'scanner' => ['scan_tool_projects', 'name', 'kind', 'scan'],
    'revealer' => ['scan_tool_projects', 'name', 'kind', 'reveal'],
    'measure' => ['scan_tool_projects', 'name', 'kind', 'measure'],
    'pdf' => ['pdf_projects', 'name', '', ''],
    'textdoc' => ['text_documents', 'name', 'kind', 'doc'],
    'website' => ['websites', 'name', '', ''],
    'anim' => ['anim_projects', 'title', '', ''],
    'acts' => ['act_transcriptions', 'title', '', ''],
    'cartelibre' => ['diagrams', 'name', '', ''],
    'boards' => ['boards', 'title', '', ''],
    'cousinade' => ['cousinades', 'title', '', ''],
    'rapports' => ['rt_saved', 'name', 'kind', 'report'],
    'traitements' => ['rt_saved', 'name', 'kind', 'recipe'],
];

function oe_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    if (db_read_request_shadow($pdo, ['edit_project_meta', 'edit_project_tags'], __FUNCTION__)) { return; } // 🔒 une lecture (GET) ne crée rien : tables temporaires vides
    $pdo->exec("CREATE TABLE IF NOT EXISTS edit_project_meta (tool TEXT NOT NULL, pid INTEGER NOT NULL, fav INTEGER NOT NULL DEFAULT 0,
        tags_json TEXT NOT NULL DEFAULT '[]', opened_at TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (tool, pid))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS edit_project_tags (name TEXT PRIMARY KEY, color TEXT NOT NULL DEFAULT '#0066cc', position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $done = true;
}

function oe_dispatch(PDO $pdo, string $action, bool $isWrite, array $data): never
{
    try {
        oe_ensure($pdo);
        if (!$isWrite) {
            json_response(match ($action) {
                'oe_meta' => oe_meta($pdo),
                'oe_export' => oe_export($pdo, (string) ($_GET['tool'] ?? ''), safe_int($_GET['id'] ?? 0)),
                default => throw new LcndaBadInput('Action inconnue'),
            });
        }
        $pdo->beginTransaction();
        try {
            $result = match ($action) {
                'oe_write' => oe_write($pdo, $data),
                'oe_dup' => oe_duplicate($pdo, (string) ($data['tool'] ?? ''), safe_int($data['id'] ?? 0)),
                'oe_import' => oe_import($pdo, $data),
                default => throw new LcndaBadInput('Action d’écriture inconnue'),
            };
            $pdo->commit();
        } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
        json_response(['ok' => true, 'result' => $result]);
    } catch (Throwable $e) {
        json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : $e->getMessage()], 422);
    }
}

/* ═════════════ ⭐ 🏷 🕘 ═════════════ */

function oe_tool(mixed $t): string
{
    $t = is_string($t) ? $t : '';
    if (!preg_match('/^[a-z_][a-z0-9_]{0,30}$/', $t)) { throw new LcndaBadInput('Outil inconnu.'); }
    return $t;
}

function oe_tag_name(mixed $n): string
{
    $n = trim(preg_replace('/[\x00-\x1f\x7f<>]+/u', ' ', is_scalar($n) ? (string) $n : '') ?? '');
    $n = mb_substr(preg_replace('/\s+/u', ' ', $n) ?? '', 0, 40);
    if ($n === '') { throw new LcndaBadInput('Donne un nom à l’étiquette.'); }
    return $n;
}

/** pas plus de OE_MAX_TAGS étiquettes en tout (une étiquette qui existe déjà passe toujours) */
const OE_MAX_TAGS = 200;
function oe_tag_room(PDO $pdo, string $name): int
{
    $s = $pdo->prepare('SELECT 1 FROM edit_project_tags WHERE name=?'); $s->execute([$name]);
    $n = (int) $pdo->query('SELECT count(*) FROM edit_project_tags')->fetchColumn();
    if (!$s->fetchColumn() && $n >= OE_MAX_TAGS) { throw new LcndaBadInput('Trop d’étiquettes : retires-en quelques-unes d’abord.'); }
    return $n;
}

function oe_color(mixed $c): string
{
    $c = is_string($c) ? strtolower(trim($c)) : '';
    return preg_match('/^#[0-9a-f]{6}$/', $c) ? $c : '#0066cc';
}

function oe_meta(PDO $pdo): array
{
    $items = [];
    foreach ($pdo->query('SELECT tool, pid, fav, tags_json, opened_at FROM edit_project_meta') as $r) {
        $tags = json_decode((string) $r['tags_json'], true);
        $items[] = ['tool' => (string) $r['tool'], 'pid' => (int) $r['pid'], 'fav' => (bool) $r['fav'], 'tags' => is_array($tags) ? array_values(array_filter($tags, 'is_string')) : [], 'opened_at' => (string) ($r['opened_at'] ?? '')];
    }
    $tags = [];
    foreach ($pdo->query('SELECT name, color FROM edit_project_tags ORDER BY position, name COLLATE NOCASE') as $r) { $tags[] = ['name' => (string) $r['name'], 'color' => (string) $r['color']]; }
    return ['items' => $items, 'tags' => $tags];
}

/** une ligne de edit_project_meta, créée au besoin */
function oe_row(PDO $pdo, string $tool, int $pid): array
{
    $pdo->prepare('INSERT OR IGNORE INTO edit_project_meta(tool, pid) VALUES(?, ?)')->execute([$tool, $pid]);
    $s = $pdo->prepare('SELECT fav, tags_json FROM edit_project_meta WHERE tool=? AND pid=?'); $s->execute([$tool, $pid]);
    $r = $s->fetch(PDO::FETCH_ASSOC) ?: ['fav' => 0, 'tags_json' => '[]'];
    $tags = json_decode((string) $r['tags_json'], true);
    return ['fav' => (int) $r['fav'], 'tags' => is_array($tags) ? array_values(array_filter($tags, 'is_string')) : []];
}

/** les projets visés : [{tool, pid}] (ou tool + pid seuls) */
function oe_targets(array $d): array
{
    $list = is_array($d['items'] ?? null) ? $d['items'] : [['tool' => $d['tool'] ?? '', 'pid' => $d['pid'] ?? 0]];
    $out = [];
    foreach (array_slice($list, 0, 500) as $it) {
        if (!is_array($it)) { continue; }
        $pid = safe_int($it['pid'] ?? 0);
        if ($pid > 0) { $out[] = [oe_tool($it['tool'] ?? ''), $pid]; }
    }
    if (!$out) { throw new LcndaBadInput('Aucun projet choisi.'); }
    return $out;
}

function oe_write(PDO $pdo, array $d): array
{
    $op = (string) ($d['op'] ?? '');
    if ($op === 'fav') {
        foreach (oe_targets($d) as [$tool, $pid]) {
            oe_row($pdo, $tool, $pid);
            $pdo->prepare("UPDATE edit_project_meta SET fav=?, updated_at=datetime('now') WHERE tool=? AND pid=?")->execute([empty($d['fav']) ? 0 : 1, $tool, $pid]);
        }
        return ['ok' => true];
    }
    if ($op === 'opened') {
        foreach (oe_targets($d) as [$tool, $pid]) {
            oe_row($pdo, $tool, $pid);
            $pdo->prepare("UPDATE edit_project_meta SET opened_at=datetime('now') WHERE tool=? AND pid=?")->execute([$tool, $pid]);
        }
        return ['ok' => true];
    }
    if ($op === 'tag') { // ajouter et/ou retirer une étiquette sur plusieurs projets ; l'étiquette est créée au besoin
        $add = isset($d['add']) && $d['add'] !== '' ? oe_tag_name($d['add']) : '';
        $rem = isset($d['remove']) && $d['remove'] !== '' ? oe_tag_name($d['remove']) : '';
        if ($add !== '') {
            $n = oe_tag_room($pdo, $add);
            $pdo->prepare('INSERT OR IGNORE INTO edit_project_tags(name, color, position) VALUES(?, ?, ?)')->execute([$add, oe_color($d['color'] ?? ''), $n]);
        }
        $changed = [];
        foreach (oe_targets($d) as [$tool, $pid]) {
            $r = oe_row($pdo, $tool, $pid); $tags = $r['tags'];
            if ($rem !== '') { $tags = array_values(array_filter($tags, static fn($t) => $t !== $rem)); }
            if ($add !== '' && !in_array($add, $tags, true)) { $tags[] = $add; }
            if ($tags !== $r['tags']) { $changed[] = ['tool' => $tool, 'pid' => $pid]; }
            $pdo->prepare("UPDATE edit_project_meta SET tags_json=?, updated_at=datetime('now') WHERE tool=? AND pid=?")->execute([json_encode(array_slice($tags, 0, 20), JSON_UNESCAPED_UNICODE), $tool, $pid]);
        }
        return ['ok' => true, 'changed' => $changed];
    }
    if ($op === 'tagdef') { // créer une étiquette, ou changer sa couleur
        $name = oe_tag_name($d['name'] ?? '');
        $n = oe_tag_room($pdo, $name);
        $pdo->prepare('INSERT INTO edit_project_tags(name, color, position) VALUES(?, ?, ?) ON CONFLICT(name) DO UPDATE SET color=excluded.color')->execute([$name, oe_color($d['color'] ?? ''), $n]);
        return ['ok' => true, 'name' => $name];
    }
    if ($op === 'tagdel') { // retirer une étiquette partout (« ↶ Annuler » : op tagback avec ce qui est rendu)
        $name = oe_tag_name($d['name'] ?? '');
        $s = $pdo->prepare('SELECT color FROM edit_project_tags WHERE name=?'); $s->execute([$name]); $color = (string) ($s->fetchColumn() ?: '#0066cc');
        $had = [];
        foreach ($pdo->query('SELECT tool, pid, tags_json FROM edit_project_meta')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $tags = json_decode((string) $r['tags_json'], true); if (!is_array($tags) || !in_array($name, $tags, true)) { continue; }
            $had[] = ['tool' => (string) $r['tool'], 'pid' => (int) $r['pid']];
            $pdo->prepare('UPDATE edit_project_meta SET tags_json=? WHERE tool=? AND pid=?')->execute([json_encode(array_values(array_filter($tags, static fn($t) => $t !== $name)), JSON_UNESCAPED_UNICODE), $r['tool'], $r['pid']]);
        }
        $pdo->prepare('DELETE FROM edit_project_tags WHERE name=?')->execute([$name]);
        return ['ok' => true, 'name' => $name, 'color' => $color, 'items' => $had];
    }
    if ($op === 'tagback') {
        $name = oe_tag_name($d['name'] ?? '');
        $pdo->prepare('INSERT OR IGNORE INTO edit_project_tags(name, color, position) VALUES(?, ?, ?)')->execute([$name, oe_color($d['color'] ?? ''), oe_tag_room($pdo, $name)]);
        if (!empty($d['items'])) { oe_write($pdo, ['op' => 'tag', 'items' => $d['items'], 'add' => $name, 'color' => $d['color'] ?? '']); }
        return ['ok' => true];
    }
    throw new LcndaBadInput('Geste inconnu.');
}

/* ═════════════ ⧉ Dupliquer, ⤓ Exporter, ⤒ Importer ═════════════ */

function oe_table_exists(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    return (bool) $s->fetchColumn();
}

/** les colonnes d'une table connue (jamais une table venue d'un fichier) */
function oe_columns(PDO $pdo, string $table): array
{
    if (!preg_match('/^[a-z_]+$/', $table)) { return []; }
    $cols = [];
    foreach ($pdo->query("PRAGMA table_info({$table})")->fetchAll(PDO::FETCH_ASSOC) as $c) { $cols[] = (string) $c['name']; }
    return $cols;
}

function oe_conf(string $tool): array
{
    $c = OE_TOOLS[$tool] ?? null;
    if (!$c) { throw new LcndaBadInput('Cet outil ne sait pas encore copier ses projets.'); }
    return $c;
}

function oe_get_row(PDO $pdo, string $tool, int $id): array
{
    [$table, , $kc, $kv] = oe_conf($tool);
    if (!oe_table_exists($pdo, $table)) { throw new RuntimeException('Projet introuvable.'); }
    $s = $pdo->prepare("SELECT * FROM {$table} WHERE id=?" . ($kc !== '' ? " AND {$kc}=?" : '')); $s->execute($kc !== '' ? [$id, $kv] : [$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new RuntimeException('Projet introuvable.'); }
    return $r;
}

/** insère une ligne (colonnes déjà vérifiées) → id */
function oe_insert(PDO $pdo, string $table, array $row): int
{
    $cols = oe_columns($pdo, $table);
    $row = array_intersect_key($row, array_flip(array_diff($cols, ['id'])));
    if (!$row) { throw new RuntimeException('Projet vide.'); }
    $now = date('Y-m-d H:i:s');
    foreach (['created_at', 'updated_at'] as $k) { if (in_array($k, $cols, true)) { $row[$k] = $now; } }
    if (in_array('deleted_at', $cols, true)) { $row['deleted_at'] = null; }
    $keys = array_keys($row);
    $pdo->prepare("INSERT INTO {$table}(" . implode(',', $keys) . ') VALUES(' . implode(',', array_fill(0, count($keys), '?')) . ')')->execute(array_values($row));
    return (int) $pdo->lastInsertId();
}

/** un nouveau projet ne reprend pas l'étoile ni les étiquettes d'un projet effacé qui avait le même numéro (SQLite réutilise les numéros) */
function oe_forget_meta(PDO $pdo, string $table, int $id): void
{
    $tools = array_keys(array_filter(OE_TOOLS, static fn($c) => $c[0] === $table));
    if ($tools) { $pdo->prepare('DELETE FROM edit_project_meta WHERE pid=? AND tool IN (' . implode(',', array_fill(0, count($tools), '?')) . ')')->execute([$id, ...$tools]); }
}

/** les invités d'une cousinade qui comptent (pas ceux mis à la corbeille) */
function oe_guests(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM cousinade_guests WHERE cousinade_id=?'); $s->execute([$id]);
    return array_values(array_filter($s->fetchAll(PDO::FETCH_ASSOC), static fn($g) => empty($g['deleted_at'])));
}

/** un nom de fichier rangé dans les médias (jamais un chemin, jamais un fichier caché) */
function oe_safe_file(mixed $v): string
{
    return is_string($v) && preg_match('/^[A-Za-z0-9_-][A-Za-z0-9._-]{0,199}$/', $v) ? $v : '';
}

/** un nouveau fichier de travail pour un projet son (jamais le même fichier pour deux projets : l'un l'effacerait) */
function oe_audio_copy(string $file): string
{
    $f = basename($file);
    if ($f === '' || !is_file(MEDIA_DIR . '/' . $f)) { return ''; }
    $ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
    if (!in_array($ext, OE_AUDIO_EXT, true)) { $ext = 'flac'; }
    $new = 'son-projet-' . bin2hex(random_bytes(6)) . '.' . $ext;
    if (!@copy(MEDIA_DIR . '/' . $f, MEDIA_DIR . '/' . $new)) { throw new RuntimeException('Le son de travail n’a pas pu être copié.'); }
    return $new;
}

function oe_copy_name(string $name): string
{
    return mb_substr(trim($name) !== '' ? trim($name) . ' (copie)' : 'Copie', 0, 160);
}

function oe_duplicate(PDO $pdo, string $tool, int $id): array
{
    $tool = oe_tool($tool);
    [$table, $nc] = oe_conf($tool);
    if ($tool === 'boards' && function_exists('copy_board')) { $r = copy_board($pdo, ['id' => $id]); return ['id' => (int) $r['id'], 'name' => (string) $r['title']]; } // 🧩 existait déjà (lib/boards.php)
    $row = oe_get_row($pdo, $tool, $id);
    $row[$nc] = oe_copy_name((string) ($row[$nc] ?? ''));
    if ($tool === 'audio') { $row['work_file'] = oe_audio_copy((string) ($row['work_file'] ?? '')); if ($row['work_file'] === '') { throw new RuntimeException('Le son de travail de ce projet est introuvable : rien à copier.'); } }
    if ($table === 'boards') { $row['parent_id'] = null; }
    $new = oe_insert($pdo, $table, $row);
    oe_forget_meta($pdo, $table, $new);
    if ($tool === 'cousinade' && oe_table_exists($pdo, 'cousinade_guests')) { // les invités viennent avec (pas ceux de la corbeille : oe_insert remet deleted_at à vide)
        foreach (oe_guests($pdo, $id) as $g) { $g['cousinade_id'] = $new; oe_insert($pdo, 'cousinade_guests', $g); }
    }
    if ($tool === 'cartelibre' && oe_table_exists($pdo, 'diagram_links')) {
        $pdo->prepare('INSERT OR IGNORE INTO diagram_links(diagram_id, entity_type, entity_id) SELECT ?, entity_type, entity_id FROM diagram_links WHERE diagram_id=?')->execute([$new, $id]);
    }
    if ($tool === 'cartelibre' && function_exists('csep_after_copy')) { csep_after_copy($pdo, $new); } // 🗂 ses lignes aussi, à part (lib/cartes_separees.php)
    log_change($pdo, 'meta', 0, 'create', 'Projet copié : ' . $row[$nc]);
    return ['id' => $new, 'name' => $row[$nc]];
}

function oe_export(PDO $pdo, string $tool, int $id): array
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { throw new RuntimeException('Mode consultation : les projets ne sortent pas de l’app.'); }
    $tool = oe_tool($tool);
    [$table, $nc] = oe_conf($tool);
    $row = oe_get_row($pdo, $tool, $id);
    unset($row['id']);
    $out = ['format' => OE_FILE_TYPE, 'version' => 1, 'app' => 'LCNDA', 'tool' => $tool, 'name' => (string) ($row[$nc] ?? ''), 'exported_at' => date('c'), 'row' => $row];
    if ($tool === 'cartelibre' && ($row['kind'] ?? '') === 'cartelibre') { // 🗂 les lignes rangées à part ; 🔒 vivants et fiches confidentielles ôtés du fichier, et comptés
        $x = csep_export_map($pdo, $id, (string) $row['spec_json']); $out['row']['spec_json'] = $x['spec_json']; $out['carte'] = ['sets' => $x['sets']]; if ($x['masked']) { $out['masked'] = $x['masked']; }
    }
    if ($tool === 'audio') {
        $f = basename((string) ($row['work_file'] ?? ''));
        $path = MEDIA_DIR . '/' . $f;
        if ($f === '' || !is_file($path)) { throw new RuntimeException('Le son de travail de ce projet est introuvable.'); }
        if (filesize($path) > OE_MAX_AUDIO) { throw new RuntimeException('Ce son est trop long pour un fichier de projet : exporte-le depuis l’éditeur (⤓ Exporter).'); }
        $out['file'] = ['name' => $f, 'b64' => base64_encode((string) file_get_contents($path))];
    }
    if ($tool === 'cousinade' && oe_table_exists($pdo, 'cousinade_guests')) {
        $out['guests'] = array_map(static function ($g) { unset($g['id'], $g['cousinade_id']); return $g; }, oe_guests($pdo, $id));
        // 🔒 des personnes vivantes avec leurs coordonnées : l'app prévient avant que le fichier ne parte (heritage-outils-ecran.js)
        foreach ($out['guests'] as $g) { foreach (['address', 'email', 'phone', 'postal_code', 'city'] as $k) { if (trim((string) ($g[$k] ?? '')) !== '') { $out['private_note'] = 'contacts'; break 2; } } }
    }
    return $out;
}

/** une valeur de cellule venue d'un fichier : texte borné, nombre, ou rien */
function oe_cell(mixed $v): mixed
{
    if ($v === null || is_int($v) || is_float($v)) { return $v; }
    if (is_bool($v)) { return $v ? 1 : 0; }
    if (is_string($v)) { return mb_substr($v, 0, 20_000_000); }
    return json_encode($v, JSON_UNESCAPED_UNICODE);
}

function oe_import(PDO $pdo, array $d): array
{
    $json = (string) ($d['json'] ?? '');
    if ($json === '' || strlen($json) > OE_MAX_FILE) { throw new LcndaBadInput('Fichier vide ou trop gros.'); }
    $f = json_decode($json, true);
    if (!is_array($f) || ($f['format'] ?? '') !== OE_FILE_TYPE || !is_array($f['row'] ?? null)) { throw new LcndaBadInput('Ce n’est pas un fichier de projet de l’app (.lcnda-projet).'); }
    $tool = oe_tool($f['tool'] ?? '');
    if (in_array($tool, ['rapports', 'traitements'], true)) { throw new LcndaBadInput('Un rapport ou une recette s’importe avec « ⤒ Importer un rapport… » (fichier .lcnda-rapport, vérifié).'); }
    [$table, $nc, $kc, $kv] = oe_conf($tool);
    if (!oe_table_exists($pdo, $table)) { throw new RuntimeException('Ouvre une fois cet outil, puis réessaie.'); }
    $cols = array_diff(oe_columns($pdo, $table), ['id']);
    $row = [];
    foreach ($f['row'] as $k => $v) { if (is_string($k) && in_array($k, $cols, true)) { $row[$k] = oe_cell($v); } }
    $name = trim(preg_replace('/[\x00-\x1f\x7f]+/u', ' ', (string) ($row[$nc] ?? '')) ?? '');
    $row[$nc] = mb_substr($name !== '' ? $name : 'Projet importé', 0, 160);
    if ($kc !== '') { $row[$kc] = $kv; }
    foreach (['thumb', 'cover'] as $t) { if (isset($row[$t]) && $row[$t] !== '' && !(is_string($row[$t]) && preg_match('#^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$#', $row[$t])) && oe_safe_file($row[$t]) === '') { $row[$t] = ''; } }
    if (array_key_exists('source', $row)) { $row['source'] = oe_safe_file($row['source']); } // la photo ou le son de départ : un nom dans les médias, comme à l'enregistrement
    if ($table === 'boards') { $row['parent_id'] = null; }
    if ($tool === 'audio') { // le son de travail, rangé sous un nouveau nom
        $file = is_array($f['file'] ?? null) ? $f['file'] : [];
        $ext = strtolower(pathinfo(basename((string) ($file['name'] ?? '')), PATHINFO_EXTENSION));
        $bin = base64_decode((string) ($file['b64'] ?? ''), true);
        if (!in_array($ext, OE_AUDIO_EXT, true) || $bin === false || $bin === '' || strlen($bin) > OE_MAX_AUDIO) { throw new LcndaBadInput('Le son de ce projet manque ou n’est pas un son.'); }
        $new = 'son-projet-' . bin2hex(random_bytes(6)) . '.' . $ext;
        if (@file_put_contents(MEDIA_DIR . '/' . $new, $bin) === false) { throw new RuntimeException('Le son n’a pas pu être rangé.'); }
        $row['work_file'] = $new;
    }
    $id = oe_insert($pdo, $table, $row);
    oe_forget_meta($pdo, $table, $id);
    if ($tool === 'cartelibre' && ($row['kind'] ?? '') === 'cartelibre') { csep_import_map($pdo, $id, is_array($f['carte'] ?? null) ? $f['carte'] : []); } // 🗂 lignes vérifiées une par une
    if ($tool === 'cousinade' && is_array($f['guests'] ?? null) && oe_table_exists($pdo, 'cousinade_guests')) {
        $gc = array_diff(oe_columns($pdo, 'cousinade_guests'), ['id']);
        foreach (array_slice($f['guests'], 0, 5000) as $g) {
            if (!is_array($g)) { continue; }
            if (!empty($g['deleted_at'])) { continue; }
            $gr = []; foreach ($g as $k => $v) { if (is_string($k) && in_array($k, $gc, true)) { $gr[$k] = oe_cell($v); } }
            $gr['cousinade_id'] = $id; oe_insert($pdo, 'cousinade_guests', $gr);
        }
    }
    log_change($pdo, 'meta', 0, 'create', 'Projet importé : ' . $row[$nc]);
    return ['tool' => $tool, 'id' => $id, 'name' => $row[$nc]];
}
