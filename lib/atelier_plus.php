<?php
declare(strict_types=1);

/*
 * 📚 Atelier de recherche, la suite (maquette VALIDÉE : docs/design/atelier-recherche-suite.html, les 20 idées).
 * Le serveur des idées qui ont besoin de la base ; l'écran : assets/js/heritage-research-plus.js (+ -pdf.js, app-research-plus-core.js).
 *
 *   GET  api.php?action=atelier_suite&op=…        pdf_search · pdf_status · source_links · reviews · zotero_status      (n'écrit jamais rien)
 *   POST api.php?action=atelier_suite_write {op}   pdf_text_save · lookup · add_items · remove_items · merge · merge_undo ·
 *                                                  to_source · source_sync · source_restore · unlink_source · review_import · review_delete ·
 *                                                  review_restore · zotero_push
 *
 * Les règles :
 *  - une lecture (GET) n'écrit rien : les tables à part (atelier_pdf_text, atelier_source_links, atelier_reviews) ne sont créées
 *    que par une écriture ; tant qu'elles n'existent pas, une lecture rend une liste vide ;
 *  - 🔍 le texte des PDF est lu dans le navigateur (pdf.js, livré avec l'app) et gardé ici, sur l'ordinateur ; un PDF qui n'est
 *    qu'une image (scan sans texte) n'a pas de texte : il n'est pas indexé ;
 *  - 🔎 DOI ou ISBN : seulement sur un clic, par les services officiels déjà utilisés ailleurs (Crossref : lib/sciences.php,
 *    Open Library : lib/artist_catalog.php, avec leur User-Agent descriptif) ; la source ↗ revient avec la réponse ;
 *  - 📤 Zotero : désactivé au départ ; la clé qui permet d'écrire est une clé à part (« zotero_write ») rangée par « 🔑 Mes clés »,
 *    jamais renvoyée à la page, jamais dans un journal ni un export ; rien n'est fusionné si les deux côtés ont changé ;
 *  - invités du réseau, mode consultation : aucune écriture, aucun appel à internet.
 */

function atp_guest(): bool
{
    return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null);
}

function atp_has(PDO $pdo, string $table): bool
{
    return function_exists('db_table_exists') ? db_table_exists($pdo, $table) : (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name=" . $pdo->quote($table))->fetchColumn();
}

/** les tables à part : créées seulement par une écriture */
function atp_ensure(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS atelier_pdf_text (media_id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL, project_id INTEGER NOT NULL, pages_json TEXT NOT NULL DEFAULT \'[]\', chars INTEGER NOT NULL DEFAULT 0, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS atelier_pdf_text_project ON atelier_pdf_text(project_id)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS atelier_source_links (item_id INTEGER PRIMARY KEY, source_id INTEGER NOT NULL, created_source INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS atelier_reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL, item_id INTEGER NOT NULL, para INTEGER NOT NULL DEFAULT 0, excerpt TEXT NOT NULL DEFAULT \'\', comment TEXT NOT NULL DEFAULT \'\', reviewer TEXT NOT NULL DEFAULT \'\', created_at TEXT DEFAULT CURRENT_TIMESTAMP)');
}

/** le texte sans accents ni majuscules (recherche) */
function atp_fold(string $s): string
{
    $s = mb_strtolower($s);
    $t = class_exists('Normalizer') ? Normalizer::normalize($s, Normalizer::FORM_D) : $s;
    return preg_replace('/\p{Mn}+/u', '', (string) $t) ?? $s;
}

function atp_project(PDO $pdo, mixed $id): array
{
    require_once __DIR__ . '/atelier.php';
    return atelier_project_row($pdo, safe_int($id));
}

function atp_item(PDO $pdo, int $projectId, mixed $id, ?string $type = null): array
{
    $s = $pdo->prepare('SELECT * FROM atelier_items WHERE id=? AND project_id=?'); $s->execute([safe_int($id), $projectId]);
    $r = $s->fetch(); $s->closeCursor();
    if (!$r || ($type !== null && $r['type'] !== $type)) { throw new RuntimeException('Élément introuvable.'); }
    return $r;
}

/* ═════════ 🔍 le texte des PDF joints ═════════ */

function atp_pdf_search(PDO $pdo, array $q): array
{
    $pid = (int) atp_project($pdo, $q['project_id'] ?? 0)['id'];
    $needle = atp_fold(trim(mb_substr((string) ($q['q'] ?? ''), 0, 200)));
    if (mb_strlen($needle) < 2 || !atp_has($pdo, 'atelier_pdf_text')) { return ['hits' => []]; }
    $s = $pdo->prepare('SELECT media_id, item_id, pages_json FROM atelier_pdf_text WHERE project_id=?'); $s->execute([$pid]);
    $rows = $s->fetchAll(); $s->closeCursor();
    $hits = [];
    foreach ($rows as $r) {
        foreach ((array) json_decode((string) $r['pages_json'], true) as $n => $text) {
            $f = atp_fold((string) $text); $at = mb_strpos($f, $needle);
            if ($at === false) { continue; }
            $from = max(0, $at - 60);
            $hits[] = ['item_id' => (int) $r['item_id'], 'media_id' => (int) $r['media_id'], 'page' => $n + 1, 'snippet' => trim(preg_replace('/\s+/u', ' ', mb_substr((string) $text, $from, 160)) ?? '')];
            break; // la première page suffit pour la liste
        }
        if (count($hits) >= 500) { break; }
    }
    return ['hits' => $hits];
}

function atp_pdf_status(PDO $pdo, array $q): array
{
    $pid = (int) atp_project($pdo, $q['project_id'] ?? 0)['id'];
    if (!atp_has($pdo, 'atelier_pdf_text')) { return ['indexed' => [], 'chars' => 0]; }
    $s = $pdo->prepare('SELECT media_id, chars FROM atelier_pdf_text WHERE project_id=?'); $s->execute([$pid]);
    $rows = $s->fetchAll(); $s->closeCursor();
    return ['indexed' => array_map(static fn($r) => (int) $r['media_id'], $rows), 'chars' => array_sum(array_map(static fn($r) => (int) $r['chars'], $rows))];
}

function atp_pdf_text_save(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $item = atp_item($pdo, $pid, $d['item_id'] ?? 0);
    $mid = safe_int($d['media_id'] ?? 0);
    $chk = $pdo->prepare("SELECT 1 FROM family_collection_media WHERE collection_type='atelier_item' AND collection_id=? AND media_id=?"); $chk->execute([(int) $item['id'], $mid]);
    $ok = $chk->fetchColumn(); $chk->closeCursor();
    if (!$ok) { throw new RuntimeException('Ce fichier n’est pas joint à cet élément.'); }
    $pages = []; $chars = 0;
    foreach (array_slice(is_array($d['pages'] ?? null) ? $d['pages'] : [], 0, 3000) as $p) {
        $t = mb_substr(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', ' ', is_scalar($p) ? (string) $p : '') ?? '', 0, 60000);
        if ($chars + mb_strlen($t) > 4000000) { break; }
        $pages[] = $t; $chars += mb_strlen($t);
    }
    atp_ensure($pdo);
    $pdo->prepare('INSERT INTO atelier_pdf_text(media_id, item_id, project_id, pages_json, chars, updated_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(media_id) DO UPDATE SET item_id=excluded.item_id, project_id=excluded.project_id, pages_json=excluded.pages_json, chars=excluded.chars, updated_at=CURRENT_TIMESTAMP')
        ->execute([$mid, (int) $item['id'], $pid, json_encode($pages, JSON_UNESCAPED_UNICODE), $chars]);
    return ['media_id' => $mid, 'pages' => count($pages), 'chars' => $chars];
}

/* ═════════ 🔎 DOI ou ISBN (Crossref, Open Library) ═════════ */

function atp_lookup(array $d): array
{
    $kind = (string) ($d['kind'] ?? ''); $id = trim(mb_substr((string) ($d['id'] ?? ''), 0, 300));
    if ($kind === 'auto') { $kind = preg_match('~(^|doi\.org/|doi:\s*)10\.\d{4,9}/~i', $id) ? 'doi' : 'isbn'; }
    $split = static function (string $name): array {
        $name = trim($name); if ($name === '') { return ['last' => '', 'first' => '']; }
        if (str_contains($name, ',')) { [$l, $f] = array_map('trim', explode(',', $name, 2)); return ['last' => $l, 'first' => $f]; }
        $p = preg_split('/\s+/u', $name) ?: [$name]; $last = array_pop($p);
        return ['last' => $last, 'first' => implode(' ', $p)];
    };
    if ($kind === 'doi') {
        require_once __DIR__ . '/artist_catalog.php'; require_once __DIR__ . '/sciences.php';
        $doi = sciences_doi($id); if ($doi === '') { throw new LcndaBadInput('DOI incorrect : il commence par « 10. » (ex. 10.3406/rhmc.1998.1916), ou colle l’adresse https://doi.org/…'); }
        $r = sciences_remote(['source' => 'crossref', 'dois' => $doi]);
        $p = $r['items'][0] ?? null;
        if (!$p) { throw new RuntimeException($r['errors'][0] ?? 'Rien trouvé pour ce DOI.'); }
        $kindMap = ['article' => 'article', 'livre' => 'livre', 'chapitre' => 'chapitre', 'these' => 'these'];
        return ['ref' => ['title' => $p['title'], 'kind' => $kindMap[$p['ptype']] ?? 'article', 'creators' => array_map(static fn($a) => $split($a) + ['role' => 'auteur'], $p['authors']),
            'year' => $p['year'], 'date' => $p['date'], 'container' => $p['journal'], 'volume' => $p['volume'], 'issue' => $p['issue'], 'pages' => $p['pages'], 'doi' => $p['doi'], 'url' => $p['url'], 'abstract' => mb_substr(strip_tags((string) $p['abstract']), 0, 6000)],
            'source' => ['name' => 'Crossref', 'url' => 'https://api.crossref.org/works/' . rawurlencode($doi), 'licence' => 'métadonnées ouvertes (CC0)']];
    }
    if ($kind === 'isbn') {
        require_once __DIR__ . '/artist_catalog.php';
        $isbn = strtoupper(preg_replace('/[^0-9Xx]/', '', $id) ?? '');
        $j = artist_remote(['source' => 'openlibrary', 'what' => 'isbn', 'id' => $isbn]);
        $b = $j['docs'][0] ?? null;
        if (!is_array($b)) { throw new RuntimeException('Open Library ne connaît pas cet ISBN (certains livres anciens n’y sont pas).'); }
        $t = static fn($v) => mb_substr(trim((string) (is_array($v) ? ($v[0] ?? '') : ($v ?? ''))), 0, 500);
        $title = $t($b['title'] ?? '') . (($b['subtitle'] ?? '') !== '' ? ' : ' . $t($b['subtitle']) : '');
        return ['ref' => ['title' => $title, 'kind' => 'livre', 'creators' => array_map(static fn($a) => $split((string) $a) + ['role' => 'auteur'], array_slice((array) ($b['author_name'] ?? []), 0, 20)),
            'year' => (string) ($b['first_publish_year'] ?? ''), 'publisher' => $t($b['publisher'] ?? ''), 'place' => $t($b['publish_place'] ?? ''), 'isbn' => $isbn,
            'pages' => !empty($b['number_of_pages_median']) ? (string) (int) $b['number_of_pages_median'] : '', 'url' => !empty($b['key']) ? 'https://openlibrary.org' . $t($b['key']) : '', 'language' => $t($b['language'] ?? '')],
            'source' => ['name' => 'Open Library', 'url' => 'https://openlibrary.org/search?isbn=' . rawurlencode($isbn), 'licence' => 'données ouvertes (CC0)']];
    }
    throw new LcndaBadInput('Colle un DOI (10.…) ou un ISBN (10 ou 13 chiffres).');
}

/* ═════════ ＋ plusieurs éléments d'un coup (bibliographie collée, rétroplanning), et leur ↶ Annuler ═════════ */

function atp_add_items(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/atelier.php';
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $folder = safe_int($d['folder_id'] ?? 0);
    $list = array_slice(is_array($d['items'] ?? null) ? $d['items'] : [], 0, 500);
    if (!$list) { throw new LcndaBadInput('Rien à ajouter.'); }
    $ids = [];
    $pdo->beginTransaction();
    try {
        foreach ($list as $it) {
            if (!is_array($it)) { continue; }
            $type = in_array($it['type'] ?? '', ['reference', 'task', 'note'], true) ? (string) $it['type'] : 'reference';
            $ids[] = (int) save_atelier_item($pdo, ['project_id' => $pid, 'type' => $type, 'title' => $it['title'] ?? '', 'data' => is_array($it['data'] ?? null) ? $it['data'] : [], 'tags' => is_array($it['tags'] ?? null) ? $it['tags'] : [], 'folder_ids' => $folder ? [$folder] : []])['id'];
        }
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }
    return ['ids' => $ids, 'count' => count($ids)];
}

function atp_remove_items(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/atelier.php';
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $ids = array_values(array_filter(array_map('intval', array_slice(is_array($d['ids'] ?? null) ? $d['ids'] : [], 0, 5000))));
    if (!$ids) { return ['count' => 0]; }
    atelier_items_action($pdo, ['project_id' => $pid, 'ids' => $ids, 'action' => 'trash']);
    return atelier_items_action($pdo, ['project_id' => $pid, 'ids' => $ids, 'action' => 'delete']);
}

/* ═════════ 👯 fusionner deux références en double ═════════ */

function atp_merge(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $keep = atp_item($pdo, $pid, $d['keep'] ?? 0, 'reference'); $drop = atp_item($pdo, $pid, $d['drop'] ?? 0, 'reference');
    if ((int) $keep['id'] === (int) $drop['id']) { throw new LcndaBadInput('Choisis deux références différentes.'); }
    $kid = (int) $keep['id']; $did = (int) $drop['id'];
    $kd = json_decode((string) $keep['data_json'], true) ?: []; $dd = json_decode((string) $drop['data_json'], true) ?: [];
    $kt = json_decode((string) $keep['tags_json'], true) ?: []; $dt = json_decode((string) $drop['tags_json'], true) ?: [];
    $undo = ['keep' => ['id' => $kid, 'title' => $keep['title'], 'data_json' => $keep['data_json'], 'tags_json' => $keep['tags_json'], 'starred' => (int) $keep['starred']], 'drop' => $did, 'folders' => [], 'media' => [], 'quotes' => [], 'related' => []];
    // les champs vides de celle qu'on garde prennent ceux de l'autre ; les notes et les auteurs s'ajoutent
    foreach ($dd as $k => $v) {
        if (in_array($k, ['notes', 'related', 'creators'], true)) { continue; }
        if ((!isset($kd[$k]) || $kd[$k] === '' || $kd[$k] === null || $kd[$k] === []) && $v !== '' && $v !== null && $v !== []) { $kd[$k] = $v; }
    }
    $kn = trim((string) ($kd['notes'] ?? '')); $dn = trim((string) ($dd['notes'] ?? ''));
    if ($dn !== '' && !str_contains($kn, $dn)) { $kd['notes'] = trim($kn . ($kn !== '' ? "\n\n" : '') . $dn); }
    if (empty($kd['creators']) && !empty($dd['creators'])) { $kd['creators'] = $dd['creators']; }
    $rel = array_values(array_unique(array_map('intval', array_merge((array) ($kd['related'] ?? []), (array) ($dd['related'] ?? [])))));
    $kd['related'] = array_values(array_filter($rel, static fn($x) => $x !== $kid && $x !== $did));
    $tags = array_values(array_unique(array_merge($kt, $dt)));
    $pdo->beginTransaction();
    try {
        $pdo->prepare('UPDATE atelier_items SET data_json=?, tags_json=?, starred=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode($kd, JSON_UNESCAPED_UNICODE), json_encode($tags, JSON_UNESCAPED_UNICODE), ((int) $keep['starred'] || (int) $drop['starred']) ? 1 : 0, $kid]);
        // dossiers
        $s = $pdo->prepare('SELECT folder_id FROM atelier_item_folders WHERE item_id=?'); $s->execute([$did]); $df = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
        $s->execute([$kid]); $kf = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
        $ins = $pdo->prepare('INSERT OR IGNORE INTO atelier_item_folders(item_id, folder_id, position) VALUES(?,?,(SELECT COALESCE(max(position),0)+1 FROM atelier_item_folders WHERE folder_id=?))');
        foreach (array_diff($df, $kf) as $f) { $ins->execute([$kid, $f, $f]); $undo['folders'][] = $f; }
        // fichiers joints
        $m = $pdo->prepare("SELECT media_id FROM family_collection_media WHERE collection_type='atelier_item' AND collection_id=?"); $m->execute([$did]); $dm = array_map('intval', $m->fetchAll(PDO::FETCH_COLUMN)); $m->closeCursor();
        $m->execute([$kid]); $km = array_map('intval', $m->fetchAll(PDO::FETCH_COLUMN)); $m->closeCursor();
        $mi = $pdo->prepare("INSERT INTO family_collection_media(collection_type, collection_id, media_id, role, position) VALUES('atelier_item',?,?,'',(SELECT COALESCE(max(position),0)+1 FROM family_collection_media WHERE collection_type='atelier_item' AND collection_id=?))");
        foreach (array_diff($dm, $km) as $mid) { $mi->execute([$kid, $mid, $kid]); $undo['media'][] = $mid; }
        // citations tirées de l'autre, et liens « voir aussi » des autres éléments
        $q = $pdo->prepare("SELECT id, data_json FROM atelier_items WHERE project_id=? AND id NOT IN (?,?)"); $q->execute([$pid, $kid, $did]);
        $rows = $q->fetchAll(); $q->closeCursor();
        $up = $pdo->prepare('UPDATE atelier_items SET data_json=? WHERE id=?');
        foreach ($rows as $r) {
            $x = json_decode((string) $r['data_json'], true) ?: []; $changed = false;
            if ((int) ($x['source_id'] ?? 0) === $did) { $x['source_id'] = $kid; $changed = true; }
            if (in_array($did, array_map('intval', (array) ($x['related'] ?? [])), true)) { $x['related'] = array_values(array_unique(array_map(static fn($v) => (int) $v === $did ? $kid : (int) $v, (array) $x['related']))); $changed = true; }
            if ($changed) { $undo['related'][] = ['id' => (int) $r['id'], 'data_json' => $r['data_json']]; $up->execute([json_encode($x, JSON_UNESCAPED_UNICODE), (int) $r['id']]); }
        }
        // l'autre va à la corbeille (rien n'est perdu)
        $pdo->prepare('UPDATE atelier_items SET trashed=1, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$did]);
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }
    return ['keep' => $kid, 'drop' => $did, 'undo' => $undo];
}

function atp_merge_undo(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $u = is_array($d['undo'] ?? null) ? $d['undo'] : [];
    $keep = atp_item($pdo, $pid, $u['keep']['id'] ?? 0, 'reference'); $drop = atp_item($pdo, $pid, $u['drop'] ?? 0, 'reference');
    $kid = (int) $keep['id']; $did = (int) $drop['id'];
    $json = static fn($v) => is_string($v) && is_array(json_decode($v, true)) ? $v : '{}';
    $pdo->beginTransaction();
    try {
        $pdo->prepare('UPDATE atelier_items SET title=?, data_json=?, tags_json=?, starred=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([mb_substr(safe_text($u['keep']['title'] ?? $keep['title']), 0, 500), $json($u['keep']['data_json'] ?? ''), $json($u['keep']['tags_json'] ?? '') === '{}' ? '[]' : $u['keep']['tags_json'], !empty($u['keep']['starred']) ? 1 : 0, $kid]);
        foreach (array_map('intval', (array) ($u['folders'] ?? [])) as $f) { $pdo->prepare('DELETE FROM atelier_item_folders WHERE item_id=? AND folder_id=?')->execute([$kid, $f]); }
        foreach (array_map('intval', (array) ($u['media'] ?? [])) as $m) { $pdo->prepare("DELETE FROM family_collection_media WHERE collection_type='atelier_item' AND collection_id=? AND media_id=?")->execute([$kid, $m]); }
        $up = $pdo->prepare('UPDATE atelier_items SET data_json=? WHERE id=? AND project_id=?');
        foreach ((array) ($u['related'] ?? []) as $r) { if (is_array($r)) { $up->execute([$json($r['data_json'] ?? ''), safe_int($r['id'] ?? 0), $pid]); } }
        $pdo->prepare('UPDATE atelier_items SET trashed=0, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$did]);
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }
    return ['ok' => true];
}

/* ═════════ 🔗 référence ↔ source de la généalogie ═════════ */

function atp_cols(PDO $pdo, string $table): array
{
    $s = $pdo->query("SELECT name FROM pragma_table_info(" . $pdo->quote($table) . ")"); $c = $s->fetchAll(PDO::FETCH_COLUMN); $s->closeCursor();
    return array_flip($c);
}

/** la référence écrite comme une source de la base (les mêmes règles que l'import RIS / BibTeX, lib/imports_plus.php) */
function atp_ref_as_source(array $item): array
{
    $r = json_decode((string) $item['data_json'], true) ?: [];
    $type = match ($r['kind'] ?? 'autre') { 'livre', 'chapitre', 'these', 'article', 'presse' => 'book', 'archive' => 'archive', 'web' => 'internet', default => 'other' };
    $authors = [];
    foreach ((array) ($r['creators'] ?? []) as $c) { if (is_array($c) && in_array($c['role'] ?? 'auteur', ['auteur', 'dir'], true)) { $authors[] = trim(($c['first'] ?? '') . ' ' . ($c['last'] ?? '')); } }
    $t = static fn($v, $n = 500) => mb_substr(trim((string) (is_scalar($v) ? $v : '')), 0, $n);
    return ['source_type' => $type, 'title' => $t($item['title']) ?: 'Sans titre', 'author' => $t(implode(' ; ', array_filter($authors))), 'agency' => $t(($r['publisher'] ?? '') ?: ($r['archive'] ?? '') ?: ($r['container'] ?? '')),
        'publication' => $t(($r['date'] ?? '') ?: ($r['year'] ?? ''), 200), 'url' => preg_match('#^https?://#i', (string) ($r['url'] ?? '')) ? $t($r['url'], 2000) : '', 'archive_cote' => $t($r['call_number'] ?? '', 200)];
}

function atp_source_row(PDO $pdo, int $sid): ?array
{
    $s = $pdo->prepare('SELECT * FROM sources WHERE id=?'); $s->execute([$sid]); $r = $s->fetch(); $s->closeCursor();
    return $r ?: null;
}

function atp_source_links(PDO $pdo, array $q): array
{
    $pid = (int) atp_project($pdo, $q['project_id'] ?? 0)['id'];
    if (!atp_has($pdo, 'atelier_source_links')) { return ['links' => (object) []]; }
    $s = $pdo->prepare('SELECT l.item_id, l.source_id, i.title, i.data_json FROM atelier_source_links l JOIN atelier_items i ON i.id=l.item_id WHERE i.project_id=?'); $s->execute([$pid]);
    $rows = $s->fetchAll(); $s->closeCursor();
    $cnt = $pdo->prepare("SELECT COUNT(DISTINCT CASE WHEN sl.entity_type='person' THEN 'p'||sl.entity_id WHEN sl.entity_type='event' THEN 'p'||COALESCE(e.person_id, -sl.entity_id) ELSE sl.entity_type||sl.entity_id END) FROM source_links sl LEFT JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE sl.source_record_id=?");
    $out = [];
    foreach ($rows as $r) {
        $src = atp_source_row($pdo, (int) $r['source_id']);
        if (!$src) { $out[(int) $r['item_id']] = ['source_id' => (int) $r['source_id'], 'missing' => true, 'count' => 0, 'differs' => false]; continue; }
        $cnt->execute([(int) $r['source_id']]); $n = (int) $cnt->fetchColumn(); $cnt->closeCursor();
        $want = atp_ref_as_source(['title' => $r['title'], 'data_json' => $r['data_json']]);
        $differs = false;
        foreach (['title', 'author', 'agency', 'publication', 'url'] as $k) { if (trim((string) ($src[$k] ?? '')) !== $want[$k]) { $differs = true; break; } }
        $out[(int) $r['item_id']] = ['source_id' => (int) $r['source_id'], 'count' => $n, 'differs' => $differs, 'title' => (string) $src['title'], 'author' => (string) $src['author']];
    }
    return ['links' => (object) $out];
}

function atp_to_source(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $item = atp_item($pdo, $pid, $d['item_id'] ?? 0, 'reference');
    atp_ensure($pdo);
    $s = $pdo->prepare('SELECT source_id FROM atelier_source_links WHERE item_id=?'); $s->execute([(int) $item['id']]); $have = (int) $s->fetchColumn(); $s->closeCursor();
    if ($have && atp_source_row($pdo, $have)) { return ['source_id' => $have, 'created' => false]; }
    $row = atp_ref_as_source($item); $cols = atp_cols($pdo, 'sources');
    // une source déjà là (même titre, même auteur) : on la relie au lieu d'en faire une deuxième
    $f = $pdo->prepare('SELECT id FROM sources WHERE lower(trim(title))=lower(?) AND lower(trim(COALESCE(author,\'\')))=lower(?) LIMIT 1'); $f->execute([$row['title'], $row['author']]);
    $sid = (int) $f->fetchColumn(); $f->closeCursor(); $created = 0;
    if (!$sid) {
        $keys = array_values(array_filter(array_keys($row), static fn($k) => isset($cols[$k])));
        $pdo->prepare('INSERT INTO sources(' . implode(',', $keys) . ') VALUES(' . implode(',', array_fill(0, count($keys), '?')) . ')')->execute(array_map(static fn($k) => $row[$k], $keys));
        $sid = (int) $pdo->lastInsertId(); $created = 1;
        if (function_exists('log_change')) { log_change($pdo, 'source', $sid, 'create', 'Source créée depuis l’Atelier de recherche : « ' . $row['title'] . ' »'); }
    }
    $pdo->prepare('INSERT OR REPLACE INTO atelier_source_links(item_id, source_id, created_source) VALUES(?,?,?)')->execute([(int) $item['id'], $sid, $created]);
    return ['source_id' => $sid, 'created' => (bool) $created];
}

/** ↶ Annuler « Utiliser comme source » : le lien part ; la source aussi si l'Atelier l'avait créée et qu'aucune fiche ne la cite */
function atp_unlink_source(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $item = atp_item($pdo, $pid, $d['item_id'] ?? 0, 'reference');
    if (!atp_has($pdo, 'atelier_source_links')) { return ['ok' => true]; }
    $s = $pdo->prepare('SELECT source_id, created_source FROM atelier_source_links WHERE item_id=?'); $s->execute([(int) $item['id']]); $l = $s->fetch(); $s->closeCursor();
    if (!$l) { return ['ok' => true, 'already' => true]; }
    $pdo->prepare('DELETE FROM atelier_source_links WHERE item_id=?')->execute([(int) $item['id']]);
    $c = $pdo->prepare('SELECT COUNT(*) FROM source_links WHERE source_record_id=?'); $c->execute([(int) $l['source_id']]); $n = (int) $c->fetchColumn(); $c->closeCursor();
    $o = $pdo->prepare('SELECT COUNT(*) FROM atelier_source_links WHERE source_id=?'); $o->execute([(int) $l['source_id']]); $others = (int) $o->fetchColumn(); $o->closeCursor();
    if ((int) $l['created_source'] && !$n && !$others) { $pdo->prepare('DELETE FROM sources WHERE id=?')->execute([(int) $l['source_id']]); }
    return ['ok' => true];
}

/** les deux ont été modifiées : on choisit laquelle garder (la référence écrase la source, ou l'inverse) */
function atp_source_sync(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $item = atp_item($pdo, $pid, $d['item_id'] ?? 0, 'reference');
    if (!atp_has($pdo, 'atelier_source_links')) { throw new RuntimeException('Cette référence n’est pas reliée à une source.'); }
    $s = $pdo->prepare('SELECT source_id FROM atelier_source_links WHERE item_id=?'); $s->execute([(int) $item['id']]); $sid = (int) $s->fetchColumn(); $s->closeCursor();
    $src = $sid ? atp_source_row($pdo, $sid) : null;
    if (!$src) { throw new RuntimeException('Source introuvable.'); }
    $before = ['source' => array_intersect_key($src, array_flip(['title', 'author', 'agency', 'publication', 'url'])), 'item' => ['title' => $item['title'], 'data_json' => $item['data_json']]];
    if (($d['keep'] ?? '') === 'source') {
        $x = json_decode((string) $item['data_json'], true) ?: [];
        if (trim((string) $src['url']) !== '') { $x['url'] = (string) $src['url']; }
        if (!empty($src['archive_cote'])) { $x['call_number'] = (string) $src['archive_cote']; }
        if (preg_match('/\b(\d{3,4})\b/', (string) $src['publication'], $m)) { $x['year'] = $m[1]; }
        $pdo->prepare('UPDATE atelier_items SET title=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([mb_substr((string) $src['title'], 0, 500) ?: $item['title'], json_encode($x, JSON_UNESCAPED_UNICODE), (int) $item['id']]);
    } else {
        $row = atp_ref_as_source($item);
        $pdo->prepare('UPDATE sources SET title=?, author=?, agency=?, publication=?, url=? WHERE id=?')->execute([$row['title'], $row['author'], $row['agency'], $row['publication'], $row['url'], $sid]);
    }
    return ['ok' => true, 'before' => $before];
}

/** ↶ Annuler « garder celle-ci » : la source et la référence reprennent ce qu'elles avaient */
function atp_source_restore(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $item = atp_item($pdo, $pid, $d['item_id'] ?? 0, 'reference');
    $b = is_array($d['before'] ?? null) ? $d['before'] : [];
    if (!atp_has($pdo, 'atelier_source_links')) { return ['ok' => true]; }
    $s = $pdo->prepare('SELECT source_id FROM atelier_source_links WHERE item_id=?'); $s->execute([(int) $item['id']]); $sid = (int) $s->fetchColumn(); $s->closeCursor();
    $t = static fn($v, $n = 500) => mb_substr(safe_text(is_scalar($v) ? (string) $v : ''), 0, $n);
    if ($sid && is_array($b['source'] ?? null)) {
        $x = $b['source'];
        $pdo->prepare('UPDATE sources SET title=?, author=?, agency=?, publication=?, url=? WHERE id=?')->execute([$t($x['title'] ?? ''), $t($x['author'] ?? ''), $t($x['agency'] ?? ''), $t($x['publication'] ?? '', 200), $t($x['url'] ?? '', 2000), $sid]);
    }
    if (is_array($b['item'] ?? null) && is_string($b['item']['data_json'] ?? null) && is_array(json_decode($b['item']['data_json'], true))) {
        $pdo->prepare('UPDATE atelier_items SET title=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$t($b['item']['title'] ?? $item['title']) ?: $item['title'], $b['item']['data_json'], (int) $item['id']]);
    }
    return ['ok' => true];
}

/* ═════════ 🧑‍🏫 les remarques d'un relecteur ═════════ */

function atp_reviews(PDO $pdo, array $q): array
{
    $pid = (int) atp_project($pdo, $q['project_id'] ?? 0)['id'];
    if (!atp_has($pdo, 'atelier_reviews')) { return ['reviews' => []]; }
    $s = $pdo->prepare('SELECT * FROM atelier_reviews WHERE project_id=? ORDER BY item_id, para, id'); $s->execute([$pid]);
    $rows = $s->fetchAll(); $s->closeCursor();
    return ['reviews' => array_map(static fn($r) => ['id' => (int) $r['id'], 'item_id' => (int) $r['item_id'], 'para' => (int) $r['para'], 'excerpt' => (string) $r['excerpt'], 'comment' => (string) $r['comment'], 'reviewer' => (string) $r['reviewer'], 'created_at' => (string) $r['created_at']], $rows)];
}

function atp_review_import(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $doc = is_array($d['doc'] ?? null) ? $d['doc'] : [];
    if (($doc['format'] ?? '') !== 'lcnda-atelier-relecture') { throw new LcndaBadInput('Ce fichier n’est pas une copie de relecture de l’Atelier.'); }
    if (safe_int($doc['project'] ?? 0) !== $pid) { throw new LcndaBadInput('Ce fichier vient d’un autre projet.'); }
    $who = mb_substr(safe_text($doc['reviewer'] ?? ''), 0, 120);
    $ok = []; $s = $pdo->prepare("SELECT id FROM atelier_items WHERE project_id=? AND type='draft'"); $s->execute([$pid]);
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $id) { $ok[(int) $id] = true; } $s->closeCursor();
    atp_ensure($pdo);
    $ins = $pdo->prepare('INSERT INTO atelier_reviews(project_id, item_id, para, excerpt, comment, reviewer) VALUES(?,?,?,?,?,?)');
    $ids = []; $skipped = 0;
    foreach (array_slice(is_array($doc['comments'] ?? null) ? $doc['comments'] : [], 0, 5000) as $c) {
        if (!is_array($c)) { continue; }
        $item = safe_int($c['item'] ?? 0); $text = trim(mb_substr((string) (is_scalar($c['text'] ?? null) ? $c['text'] : ''), 0, 8000));
        if ($text === '') { continue; }
        if (!isset($ok[$item])) { $skipped++; continue; }
        $ins->execute([$pid, $item, max(0, safe_int($c['para'] ?? 0)), mb_substr(safe_text($c['excerpt'] ?? ''), 0, 300), $text, $who]);
        $ids[] = (int) $pdo->lastInsertId();
    }
    return ['count' => count($ids), 'ids' => $ids, 'skipped' => $skipped, 'reviewer' => $who];
}

function atp_review_delete(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    $ids = array_values(array_filter(array_map('intval', array_slice(is_array($d['ids'] ?? null) ? $d['ids'] : [], 0, 5000))));
    if (!$ids || !atp_has($pdo, 'atelier_reviews')) { return ['count' => 0, 'rows' => []]; }
    $in = implode(',', $ids);
    $s = $pdo->prepare("SELECT * FROM atelier_reviews WHERE project_id=? AND id IN ($in)"); $s->execute([$pid]); $rows = $s->fetchAll(); $s->closeCursor();
    $pdo->prepare("DELETE FROM atelier_reviews WHERE project_id=? AND id IN ($in)")->execute([$pid]);
    return ['count' => count($rows), 'rows' => $rows];
}

function atp_review_restore(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    atp_ensure($pdo);
    $ins = $pdo->prepare('INSERT OR IGNORE INTO atelier_reviews(id, project_id, item_id, para, excerpt, comment, reviewer, created_at) VALUES(?,?,?,?,?,?,?,?)'); $n = 0;
    foreach (array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, 5000) as $r) {
        if (!is_array($r)) { continue; }
        $ins->execute([safe_int($r['id'] ?? 0) ?: null, $pid, safe_int($r['item_id'] ?? 0), safe_int($r['para'] ?? 0), mb_substr(safe_text($r['excerpt'] ?? ''), 0, 300), mb_substr((string) ($r['comment'] ?? ''), 0, 8000), mb_substr(safe_text($r['reviewer'] ?? ''), 0, 120), mb_substr(safe_text($r['created_at'] ?? ''), 0, 30) ?: date('Y-m-d H:i:s')]);
        $n++;
    }
    return ['count' => $n];
}

/* ═════════ 📤 Renvoyer vers Zotero (clé en écriture, à part) ═════════ */

const ATP_ZOTERO_PUSHED = 'lcnda-atelier-zotero-push';

function atp_zotero_key(PDO $pdo): ?string
{
    if (!function_exists('mes_cles_get') && is_file(__DIR__ . '/mes_cles.php')) { require_once __DIR__ . '/mes_cles.php'; }
    if (!function_exists('mes_cles_get') || !defined('MESCLES_SERVICES') || !isset(MESCLES_SERVICES['zotero_write'])) { return null; }
    try { $v = mes_cles_get('zotero_write', $pdo); } catch (Throwable $_) { return null; }
    return is_string($v) && $v !== '' ? $v : null;
}

function atp_zotero_pushed(PDO $pdo): array
{
    try { $s = $pdo->query("SELECT value FROM app_settings WHERE key='" . ATP_ZOTERO_PUSHED . "'"); $v = $s->fetchColumn(); $s->closeCursor(); } catch (Throwable $_) { $v = ''; }
    $j = json_decode((string) ($v ?: ''), true);
    return is_array($j) ? $j : [];
}

function atp_zotero_status(PDO $pdo, array $q): array
{
    $pid = (int) atp_project($pdo, $q['project_id'] ?? 0)['id'];
    if (atp_guest()) { return ['write_key' => false, 'lib_id' => false, 'pushed' => [], 'guest' => true]; }
    require_once __DIR__ . '/services_cle.php';
    $o = svk_options($pdo)['zotero'];
    return ['write_key' => atp_zotero_key($pdo) !== null, 'lib_id' => $o['lib_id'] !== '', 'pushed' => array_keys((array) (atp_zotero_pushed($pdo)[(string) $pid] ?? []))];
}

/** une référence de l'Atelier → un élément Zotero (Web API v3) */
function atp_zotero_item(array $item): array
{
    $d = json_decode((string) $item['data_json'], true) ?: [];
    $type = ['livre' => 'book', 'article' => 'journalArticle', 'chapitre' => 'bookSection', 'these' => 'thesis', 'archive' => 'manuscript', 'image' => 'artwork', 'presse' => 'newspaperArticle', 'web' => 'webpage', 'objet' => 'document', 'autre' => 'document'][$d['kind'] ?? 'autre'] ?? 'document';
    $role = ['auteur' => 'author', 'dir' => 'editor', 'trad' => 'translator', 'editeur' => 'editor', 'graveur' => 'artist', 'illustrateur' => 'contributor', 'photographe' => 'artist', 'autre' => 'contributor'];
    if ($type === 'webpage' || $type === 'manuscript' || $type === 'thesis') { $role['editeur'] = 'contributor'; $role['dir'] = 'contributor'; }
    $creators = [];
    foreach ((array) ($d['creators'] ?? []) as $c) { if (is_array($c)) { $creators[] = ['creatorType' => $role[$c['role'] ?? 'auteur'] ?? 'contributor', 'firstName' => (string) ($c['first'] ?? ''), 'lastName' => (string) ($c['last'] ?? '')]; } }
    $container = ['journalArticle' => 'publicationTitle', 'newspaperArticle' => 'publicationTitle', 'bookSection' => 'bookTitle', 'webpage' => 'websiteTitle'][$type] ?? null;
    $out = ['itemType' => $type, 'title' => (string) $item['title'], 'creators' => $creators, 'date' => (string) (($d['date'] ?? '') ?: ($d['year'] ?? '')), 'url' => (string) ($d['url'] ?? ''), 'abstractNote' => (string) ($d['abstract'] ?? ''),
        'language' => (string) ($d['language'] ?? ''), 'tags' => array_map(static fn($t) => ['tag' => (string) $t], json_decode((string) $item['tags_json'], true) ?: [])];
    if ($container && ($d['container'] ?? '') !== '') { $out[$container] = (string) $d['container']; }
    foreach (['volume' => 'volume', 'issue' => 'issue', 'pages' => 'pages', 'publisher' => 'publisher', 'place' => 'place', 'edition' => 'edition', 'isbn' => 'ISBN', 'doi' => 'DOI', 'archive' => 'archive', 'call_number' => 'archiveLocation'] as $k => $z) {
        if (($d[$k] ?? '') !== '') { $out[$z] = (string) $d[$k]; }
    }
    // seulement les champs que Zotero accepte pour ce type (les autres le feraient refuser)
    $allowed = ['book' => ['publisher', 'place', 'edition', 'ISBN', 'volume', 'archive', 'archiveLocation'], 'journalArticle' => ['publicationTitle', 'volume', 'issue', 'pages', 'DOI', 'archive', 'archiveLocation'], 'bookSection' => ['bookTitle', 'publisher', 'place', 'edition', 'ISBN', 'volume', 'pages', 'archive', 'archiveLocation'],
        'thesis' => ['publisher', 'place', 'archive', 'archiveLocation'], 'manuscript' => ['place', 'archive', 'archiveLocation'], 'artwork' => ['archive', 'archiveLocation'], 'newspaperArticle' => ['publicationTitle', 'place', 'edition', 'pages', 'archive', 'archiveLocation'], 'webpage' => ['websiteTitle'], 'document' => ['publisher', 'archive', 'archiveLocation']][$type];
    foreach (['publisher', 'place', 'edition', 'ISBN', 'volume', 'issue', 'pages', 'DOI', 'archive', 'archiveLocation', 'publicationTitle', 'bookTitle', 'websiteTitle'] as $k) { if (isset($out[$k]) && !in_array($k, $allowed, true)) { unset($out[$k]); } }
    return $out;
}

function atp_zotero_push(PDO $pdo, array $d): array
{
    $pid = (int) atp_project($pdo, $d['project_id'] ?? 0)['id'];
    require_once __DIR__ . '/services_cle.php';
    $key = atp_zotero_key($pdo); $o = svk_options($pdo)['zotero'];
    if ($key === null) { throw new LcndaBadInput('Il faut une clé Zotero qui permet d’écrire : ajoute-la dans « 🔑 Mes clés » (Zotero, écriture).'); }
    if ($o['lib_id'] === '') { throw new LcndaBadInput('Écris ton numéro d’utilisateur Zotero dans Réglages → 🔌 Services avec ma clé → 📚 Zotero.'); }
    $ids = array_values(array_unique(array_filter(array_map('intval', array_slice(is_array($d['ids'] ?? null) ? $d['ids'] : [], 0, 500)))));
    $pushedAll = atp_zotero_pushed($pdo); $pushed = (array) ($pushedAll[(string) $pid] ?? []);
    $todo = [];
    foreach ($ids as $id) { if (isset($pushed[(string) $id])) { continue; } $todo[] = atp_item($pdo, $pid, $id, 'reference'); }
    if (!$todo) { return ['sent' => 0, 'already' => count($ids), 'failed' => []]; }
    $url = svk_base('https://api.zotero.org/' . ($o['library'] === 'group' ? 'groups' : 'users') . '/' . preg_replace('/\D/', '', (string) $o['lib_id']) . '/items');
    $sent = 0; $failed = [];
    $pause = '';
    foreach (array_chunk($todo, 50) as $chunk) {
        if (($s = svk_zotero_wait()) > 0) { // jamais de longue attente ici : ce qui est parti est noté, on dit quand relancer
            if ($s > 5) { $pause = i18n_t('Zotero demande de faire une pause : relance l’envoi dans {s} secondes.', ['s' => (string) $s]); break; }
            sleep($s);
        }
        try { $r = svk_zotero_http(['method' => 'POST', 'url' => $url, 'hosts' => ['api.zotero.org'], 'max' => 2 * 1024 * 1024, 'timeout' => 30,
            'headers' => ['Zotero-API-Version: 3', 'Zotero-API-Key: ' . $key, 'Content-Type: application/json', 'Zotero-Write-Token: ' . bin2hex(random_bytes(16))],
            'body' => json_encode(array_map('atp_zotero_item', $chunk), JSON_UNESCAPED_UNICODE)], true); }
        catch (RuntimeException $e) { if (!$sent && !$failed) { throw $e; } $pause = $e->getMessage(); break; } // ce qui est déjà parti reste noté
        $j = svk_json($r);
        foreach ((array) ($j['success'] ?? []) as $i => $zkey) { $it = $chunk[(int) $i] ?? null; if ($it) { $pushed[(string) $it['id']] = mb_substr((string) $zkey, 0, 20); $sent++; } }
        foreach ((array) ($j['failed'] ?? []) as $i => $f) { $it = $chunk[(int) $i] ?? null; if ($it) { $failed[] = ['id' => (int) $it['id'], 'title' => (string) $it['title'], 'why' => mb_substr((string) (is_array($f) ? ($f['message'] ?? '') : ''), 0, 200)]; } }
    }
    $pushedAll[(string) $pid] = $pushed;
    $pdo->prepare('INSERT INTO app_settings(key, value, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP')->execute([ATP_ZOTERO_PUSHED, json_encode($pushedAll)]);
    return ['sent' => $sent, 'already' => count($ids) - count($todo), 'failed' => $failed, 'pause_text' => $pause,
        'source' => ['name' => 'Zotero', 'url' => 'https://www.zotero.org/', 'licence' => 'conditions du service', 'licence_url' => 'https://www.zotero.org/support/terms/terms_of_service']];
}

/* ═════════ la porte ═════════ */

function atelier_suite_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'atelier_suite') {
            $q = $_GET;
            json_response(match ((string) ($q['op'] ?? '')) {
                'pdf_search' => atp_pdf_search($pdo, $q),
                'pdf_status' => atp_pdf_status($pdo, $q),
                'source_links' => atp_source_links($pdo, $q),
                'reviews' => atp_reviews($pdo, $q),
                'zotero_status' => atp_zotero_status($pdo, $q),
                default => throw new LcndaBadInput('Opération inconnue.'),
            });
        }
        if ($isWrite && $action === 'atelier_suite_write') {
            if (atp_guest()) { json_response(['error' => 'Invités et mode consultation : rien ne peut être modifié ici.'], 423); }
            json_response(match ((string) ($payload['op'] ?? '')) {
                'pdf_text_save' => atp_pdf_text_save($pdo, $payload),
                'lookup' => atp_lookup($payload),
                'add_items' => atp_add_items($pdo, $payload),
                'remove_items' => atp_remove_items($pdo, $payload),
                'merge' => atp_merge($pdo, $payload),
                'merge_undo' => atp_merge_undo($pdo, $payload),
                'to_source' => atp_to_source($pdo, $payload),
                'unlink_source' => atp_unlink_source($pdo, $payload),
                'source_sync' => atp_source_sync($pdo, $payload),
                'source_restore' => atp_source_restore($pdo, $payload),
                'review_import' => atp_review_import($pdo, $payload),
                'review_delete' => atp_review_delete($pdo, $payload),
                'review_restore' => atp_review_restore($pdo, $payload),
                'zotero_push' => atp_zotero_push($pdo, $payload),
                default => throw new LcndaBadInput('Opération inconnue.'),
            });
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], str_contains($e->getMessage(), 'introuvable') ? 404 : 422);
    } catch (Throwable $e) {
        error_log('LCNDA atelier_suite : ' . preg_replace('/Zotero-API-Key:\s*\S+/i', 'Zotero-API-Key: ***', $e->getMessage()));
        json_response(['error' => 'Cette fonction de l’Atelier n’est pas disponible ici.'], 422);
    }
}
