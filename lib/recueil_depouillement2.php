<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/*
 * 📚 Recueil ↔ 📑 Dépouillements, la suite (22–34) : écran assets/js/heritage-recueil-depouillement2.js ; appelé par rcdp_dispatch
 * (lib/recueil_depouillement.php) pour les actions de RCDP2_ACTIONS.
 *  - recueil_digest_page_meta (archive_digest_id, page_number) : lignes sur la photo (29), « rien de relevé, c'est normal » (27),
 *    qui a relevé la page et quand (33 : le nom du profil de l'appareil, aucun compte). Créée à la première écriture (POST) seulement ;
 *    en lecture, sans elle, tout est vide.
 *  - 📦 colis (22) : un dépouillement et les photos de ses pages de recueil reliées ; une fiche confidentielle ne part jamais,
 *    une personne vivante (ou peut-être vivante : relevée il y a moins de 100 ans, sans fiche) seulement avec son accord coché.
 *  - ✍ saisie : valeurs déjà relevées (24), vérifications avant « fini » (28), vues sautées (27).
 *  - 👪 fiches d'un foyer (30) par les fonctions existantes (pa_quick_family, save_person, add_relation), ❝ citation (31) par
 *    sources + source_links + store_citation ; tout revient avec ↶ Annuler.
 *  - 🗺 rues (32) : seulement des points déjà dans l'app (addr_points, ban_addresses, addr_streets), aucun appel extérieur.
 *  - ⤓ CSV (34) : jamais une personne vivante ni une fiche confidentielle ; rien n'est envoyé.
 * Mode consultation / invité : lecture seule (kiosk_guard), pas d'export ni de colis, jamais le nom d'une fiche cachée.
 */

const RCDP2_ACTIONS = ['rcdp_suggest', 'rcdp_checks', 'rcdp_streets', 'rcdp_csv', 'rcdp_colis_people', 'rcdp_colis_export', 'rcdp_cite_preview',
    'rcdp_meta', 'rcdp_meta_undo', 'rcdp_hh_fiches', 'rcdp_hh_undo', 'rcdp_cite', 'rcdp_cite_undo', 'rcdp_colis_import', 'rcdp_colis_undo'];

function rcdp2_dispatch(PDO $pdo, string $action, bool $isWrite, array $data): never
{
    try {
        if (!$isWrite) {
            json_response(match ($action) {
                'rcdp_suggest' => rcdp2_suggest($pdo, safe_int($_GET['id'] ?? 0)),
                'rcdp_checks' => rcdp2_checks($pdo, safe_int($_GET['id'] ?? 0)),
                'rcdp_streets' => rcdp2_streets($pdo, safe_int($_GET['id'] ?? 0), (string) ($_GET['key'] ?? ''), safe_int($_GET['place_id'] ?? 0), (string) ($_GET['name'] ?? '')),
                'rcdp_csv' => rcdp2_csv($pdo, safe_int($_GET['id'] ?? 0)),
                'rcdp_colis_people' => rcdp2_colis_people($pdo, safe_int($_GET['id'] ?? 0)),
                'rcdp_colis_export' => rcdp2_colis_export($pdo, safe_int($_GET['id'] ?? 0), (string) ($_GET['consent'] ?? '')),
                'rcdp_cite_preview' => rcdp2_cite_preview($pdo, safe_int($_GET['id'] ?? 0)),
                default => throw new LcndaBadInput('Action inconnue.'),
            });
        }
        $own = !$pdo->inTransaction();
        if ($own) { $pdo->beginTransaction(); }
        try {
            $out = match ($action) {
                'rcdp_meta' => rcdp2_meta($pdo, $data),
                'rcdp_meta_undo' => rcdp2_meta_undo($pdo, $data),
                'rcdp_hh_fiches' => rcdp2_hh_fiches($pdo, $data),
                'rcdp_hh_undo' => rcdp2_hh_undo($pdo, $data),
                'rcdp_cite' => rcdp2_cite($pdo, $data),
                'rcdp_cite_undo' => rcdp2_cite_undo($pdo, $data),
                'rcdp_colis_import' => rcdp2_colis_import($pdo, $data),
                'rcdp_colis_undo' => rcdp2_colis_undo($pdo, $data),
                default => throw new LcndaBadInput('Action inconnue.'),
            };
            if ($own) { $pdo->commit(); }
        } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
        json_response(['result' => $out]);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (Throwable $e) { json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : $e->getMessage()], 422); }
}

/* ─────────── petits outils ─────────── */

function rcdp2_meta_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS recueil_digest_page_meta (
        archive_digest_id INTEGER NOT NULL,
        page_number TEXT NOT NULL DEFAULT '',
        line_count INTEGER,
        skip_ok INTEGER NOT NULL DEFAULT 0,
        done_by TEXT NOT NULL DEFAULT '',
        done_at TEXT NOT NULL DEFAULT '',
        PRIMARY KEY(archive_digest_id, page_number),
        FOREIGN KEY (archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE
    )");
}
function rcdp2_meta_has(PDO $pdo): bool { return db_table_exists($pdo, 'recueil_digest_page_meta'); }

function rcdp2_digest(PDO $pdo, int $id): array
{
    $d = $id > 0 && db_table_exists($pdo, 'archive_digest_entries') ? rcdp_digest_row($pdo, $id) : null;
    if (!$d) { throw new LcndaBadInput('Dépouillement introuvable.'); }
    return $d;
}

function rcdp2_year(array $d): int { return preg_match('/\b(1[5-9]\d\d|20\d\d)\b/', (string) ($d['year_text'] ?? ''), $m) ? (int) $m[1] : 0; }
function rcdp2_age(string $a): ?int { return preg_match('/^\s*(\d{1,3})/', $a, $m) ? (int) $m[1] : null; }

/** une personne relevée vivante, ou peut-être vivante : fiche vivante ; sans fiche (ou fiche « on ne sait pas »), née il y a moins de 100 ans */
function rcdp2_living(array $x, int $year): bool
{
    $ls = (string) ($x['p_living'] ?? '');
    if (!empty($x['person_id']) && $ls === 'living') { return true; }
    if (!empty($x['person_id']) && $ls === 'deceased') { return false; }
    if ($year <= 0) { return false; }
    $age = rcdp2_age((string) ($x['age_text'] ?? ''));
    return ($year - ($age ?? 0)) > (int) date_ici('Y') - 100;
}
function rcdp2_private(array $x): bool { return (int) ($x['p_private'] ?? 0) === 1; }

/** les personnes relevées d'un dépouillement, avec leur fiche (vivante ? confidentielle ?) */
function rcdp2_people(PDO $pdo, int $did): array
{
    if (!db_table_exists($pdo, 'archive_digest_people')) { return []; }
    $hasUid = in_array('household_uid', array_column($pdo->query('PRAGMA table_info(archive_digest_people)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $s = $pdo->prepare("SELECT a.*, " . ($hasUid ? '' : "'' AS household_uid, ") . "p.first_name AS p_first, p.last_name AS p_last, p.is_private AS p_private, p.living_status AS p_living, p.gender AS p_gender
        FROM archive_digest_people a LEFT JOIN persons p ON p.id=a.person_id WHERE a.archive_digest_id=? ORDER BY a.id LIMIT 50000");
    $s->execute([$did]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return $rows;
}

/** chaque page du dépouillement → sa vue du recueil (le premier recueil relié) : {num, label, title} */
function rcdp2_vues(PDO $pdo, int $did): array
{
    if (!rcdp_has($pdo)) { return []; }
    $s = $pdo->prepare('SELECT m.recueil_id, m.page_id, m.digest_page FROM recueil_digest_pages m WHERE m.archive_digest_id=? ORDER BY m.id'); $s->execute([$did]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = []; $pages = [];
    foreach ($rows as $m) {
        $rid = (int) $m['recueil_id'];
        if (!array_key_exists($rid, $pages)) { $r = rcdp_recueil_row($pdo, $rid); $pages[$rid] = $r ? ['title' => (string) $r['title'], 'p' => array_column(rcdp_recueil_pages($pdo, $rid), null, 'id')] : null; }
        $p = $pages[$rid]['p'][(int) $m['page_id']] ?? null;
        if (!$p || isset($out[(string) $m['digest_page']])) { continue; }
        $out[(string) $m['digest_page']] = ['num' => $p['num'], 'label' => $p['label'], 'title' => $pages[$rid]['title'], 'recueil_id' => $rid, 'page_id' => $p['id']];
    }
    return $out;
}
function rcdp2_vue_text(?array $v, string $dp): string { return $v ? ($v['label'] !== '' ? $v['label'] : 'vue ' . $v['num']) : 'page ' . $dp; }

/* ─────────── 24 · valeurs déjà relevées ─────────── */

/** prénoms, noms, métiers, rues, lieux de naissance déjà relevés dans ce dépouillement et ceux des mêmes recueils (les plus fréquents d'abord) */
function rcdp2_suggest(PDO $pdo, int $did): array
{
    $empty = ['first_name' => [], 'last_name' => [], 'occupation' => [], 'street' => [], 'birth_place' => []];
    if ($did <= 0 || rcdp_kiosk() || !db_table_exists($pdo, 'archive_digest_people')) { return $empty; }
    $ids = [$did];
    if (rcdp_has($pdo)) {
        $s = $pdo->prepare('SELECT DISTINCT m2.archive_digest_id FROM recueil_digest_pages m JOIN recueil_digest_pages m2 ON m2.recueil_id=m.recueil_id WHERE m.archive_digest_id=? LIMIT 50');
        $s->execute([$did]); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $x) { $ids[] = (int) $x; }
    }
    $ids = array_values(array_unique($ids));
    $in = implode(',', array_fill(0, count($ids), '?'));
    $out = $empty;
    foreach (['first_name', 'last_name', 'occupation', 'birth_place'] as $col) {
        $s = $pdo->prepare("SELECT trim($col) AS v, COUNT(*) AS n FROM archive_digest_people WHERE archive_digest_id IN ($in) AND trim(COALESCE($col,''))<>'' GROUP BY lower(trim($col)) ORDER BY n DESC, v LIMIT 300");
        $s->execute($ids); $out[$col] = array_map('strval', $s->fetchAll(PDO::FETCH_COLUMN));
    }
    $s = $pdo->prepare("SELECT address FROM archive_digest_people WHERE archive_digest_id IN ($in) AND trim(COALESCE(address,''))<>'' LIMIT 20000"); $s->execute($ids);
    $streets = [];
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $a) { [, $st] = addr_split((string) $a); if ($st !== '') { $k = mb_strtolower($st); $streets[$k] ??= [$st, 0]; $streets[$k][1]++; } }
    usort($streets, static fn($a, $b) => $b[1] <=> $a[1]);
    $out['street'] = array_slice(array_map(static fn($x) => $x[0], $streets), 0, 300);
    return $out;
}

/* ─────────── 27 · 28 · 29 · 33 · vues sautées, vérifications, lignes, qui a relevé ─────────── */

function rcdp2_meta_rows(PDO $pdo, int $did): array
{
    if (!rcdp2_meta_has($pdo)) { return []; }
    $s = $pdo->prepare('SELECT * FROM recueil_digest_page_meta WHERE archive_digest_id=?'); $s->execute([$did]);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(string) $r['page_number']] = ['line_count' => $r['line_count'] === null ? null : (int) $r['line_count'], 'skip_ok' => (int) $r['skip_ok'], 'done_by' => rcdp_kiosk() ? '' : (string) $r['done_by'], 'done_at' => (string) $r['done_at']]; }
    return $out;
}

/** une personne relevée sans nom, un âge impossible, un foyer sans chef ; les vues sans rien entre deux vues relevées ; les compteurs de chaque page */
function rcdp2_checks(PDO $pdo, int $did): array
{
    $d = rcdp2_digest($pdo, $did);
    $meta = rcdp2_meta_rows($pdo, $did);
    $vues = rcdp2_vues($pdo, $did);
    $people = rcdp2_people($pdo, $did);
    $byPage = []; $problems = []; $hh = [];
    foreach ($people as $x) {
        $pg = trim((string) $x['page_number']); $byPage[$pg] = ($byPage[$pg] ?? 0) + 1;
        $hidden = rcdp_person_hidden($x);
        $name = $hidden ? '' : trim((string) $x['first_name'] . ' ' . (string) $x['last_name']);
        $at = ['page' => $pg, 'vue' => $vues[$pg] ?? null, 'id' => (int) $x['id'], 'name' => $name, 'hidden' => $hidden];
        if (trim((string) $x['first_name']) === '' || trim((string) $x['last_name']) === '') { $problems[] = $at + ['kind' => 'name', 'detail' => trim((string) $x['first_name']) === '' ? 'first' : 'last']; }
        $age = trim((string) $x['age_text']);
        if ($age !== '') {
            $n = rcdp2_age($age);
            if (($n === null && !preg_match('/\b(mois|jours?|semaines?|an|ans|month|months|days?)\b/iu', $age)) || ($n !== null && $n > 115)) { $problems[] = $at + ['kind' => 'age', 'detail' => $hidden ? '' : $age]; }
        }
        $uid = trim((string) ($x['household_uid'] ?? '')) ?: (trim((string) $x['household_key']) !== '' ? 'k:' . trim((string) $x['household_key']) : '');
        if ($uid !== '' && $uid !== 'a:') { $k = $pg . '|' . $uid; $hh[$k] ??= ['page' => $pg, 'key' => trim((string) $x['household_key']), 'positions' => [], 'n' => 0, 'uid' => $uid]; $hh[$k]['positions'][] = mb_strtolower(trim((string) $x['household_position'])); $hh[$k]['n']++; }
    }
    // un foyer sans chef : des places sont écrites, aucune ne dit « chef » (un foyer qui continue sur une autre page compte sur toutes ses pages)
    $headUids = [];
    foreach ($hh as $h) { foreach ($h['positions'] as $p) { if (preg_match('/chef|head|maître|maitre|patron/u', $p)) { $headUids[$h['uid']] = true; } } }
    foreach ($hh as $h) {
        if ($d['record_type'] !== 'recensement' || isset($headUids[$h['uid']]) || !array_filter($h['positions'])) { continue; }
        $problems[] = ['page' => $h['page'], 'vue' => $vues[$h['page']] ?? null, 'id' => 0, 'name' => '', 'hidden' => false, 'kind' => 'head', 'detail' => $h['key']];
    }
    // les vues sautées : dans l'ordre du dépouillement (ou du recueil), une page sans personne ni ligne entre deux pages relevées
    $lines = [];
    if (db_table_exists($pdo, 'archive_digest_transcription_lines')) { $s = $pdo->prepare("SELECT trim(COALESCE(page_number,'')), COUNT(*) FROM archive_digest_transcription_lines WHERE archive_digest_id=? GROUP BY 1"); $s->execute([$did]); foreach ($s->fetchAll(PDO::FETCH_NUM) as [$p, $n]) { $lines[(string) $p] = (int) $n; } }
    $status = [];
    foreach ((json_decode((string) ($d['pages_json'] ?? '[]'), true) ?: []) as $p) { if (is_array($p)) { $status[(string) ($p['number'] ?? '')] = [(string) ($p['status'] ?? ''), (string) ($p['content_type'] ?? '')]; } }
    $seq = rcdp_digest_pages($pdo, $did);
    if ($vues) { usort($seq, static fn($a, $b) => [$vues[$a]['recueil_id'] ?? PHP_INT_MAX, $vues[$a]['num'] ?? PHP_INT_MAX, 0] <=> [$vues[$b]['recueil_id'] ?? PHP_INT_MAX, $vues[$b]['num'] ?? PHP_INT_MAX, strnatcasecmp($a, $b)]); }
    $done = static fn($p) => ($byPage[$p] ?? 0) > 0 || ($lines[$p] ?? 0) > 0;
    $skipped = [];
    foreach ($seq as $i => $p) {
        if ($done($p) || !empty($meta[$p]['skip_ok']) || ($status[$p][0] ?? '') === 'empty' || in_array($status[$p][1] ?? '', ['empty', 'cover'], true)) { continue; }
        $before = false; $after = false;
        for ($j = $i - 1; $j >= 0; $j--) { if ($done($seq[$j])) { $before = true; break; } }
        for ($j = $i + 1; $j < count($seq); $j++) { if ($done($seq[$j])) { $after = true; break; } }
        if ($before && $after) { $skipped[] = ['page' => $p, 'vue' => $vues[$p] ?? null]; }
        if (count($skipped) >= 100) { break; }
    }
    return ['record_type' => (string) $d['record_type'], 'problems' => array_slice($problems, 0, 300), 'skipped' => $skipped, 'meta' => $meta ?: (object) [], 'counts' => $byPage ?: (object) [], 'vues' => $vues ?: (object) []];
}

/** 📏 lignes sur la photo · ✓ rien de relevé, c'est normal · ✍ qui a relevé (le nom du profil de cet appareil) ; renvoie l'avant pour ↶ Annuler */
function rcdp2_meta(PDO $pdo, array $data): array
{
    $did = safe_int($data['archive_digest_id'] ?? 0);
    rcdp2_digest($pdo, $did);
    $page = mb_substr(trim(safe_text($data['page_number'] ?? '')), 0, 40);
    if ($page === '') { throw new LcndaBadInput('Page manquante.'); }
    rcdp2_meta_ensure($pdo);
    $s = $pdo->prepare('SELECT * FROM recueil_digest_page_meta WHERE archive_digest_id=? AND page_number=?'); $s->execute([$did, $page]);
    $old = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor();
    $row = $old ?: ['line_count' => null, 'skip_ok' => 0, 'done_by' => '', 'done_at' => ''];
    if (array_key_exists('line_count', $data)) { $n = trim((string) $data['line_count']); $row['line_count'] = $n === '' ? null : max(0, min(500, safe_int($n))); }
    if (array_key_exists('skip_ok', $data)) { $row['skip_ok'] = !empty($data['skip_ok']) ? 1 : 0; }
    if (array_key_exists('who', $data)) { $row['done_by'] = mb_substr(trim(safe_text($data['who'])), 0, 80); $row['done_at'] = gmdate('Y-m-d H:i:s'); }
    $pdo->prepare('INSERT INTO recueil_digest_page_meta(archive_digest_id, page_number, line_count, skip_ok, done_by, done_at) VALUES(?,?,?,?,?,?)
        ON CONFLICT(archive_digest_id, page_number) DO UPDATE SET line_count=excluded.line_count, skip_ok=excluded.skip_ok, done_by=excluded.done_by, done_at=excluded.done_at')
        ->execute([$did, $page, $row['line_count'], (int) $row['skip_ok'], (string) $row['done_by'], (string) $row['done_at']]);
    return ['archive_digest_id' => $did, 'page_number' => $page, 'line_count' => $row['line_count'], 'skip_ok' => (int) $row['skip_ok'], 'done_by' => (string) $row['done_by'], 'done_at' => (string) $row['done_at'],
        'undo' => ['archive_digest_id' => $did, 'page_number' => $page, 'old' => $old ? ['line_count' => $old['line_count'] === null ? null : (int) $old['line_count'], 'skip_ok' => (int) $old['skip_ok'], 'done_by' => (string) $old['done_by'], 'done_at' => (string) $old['done_at']] : null]];
}
function rcdp2_meta_undo(PDO $pdo, array $data): array
{
    $u = is_array($data['undo'] ?? null) ? $data['undo'] : [];
    $did = safe_int($u['archive_digest_id'] ?? 0); $page = mb_substr(trim(safe_text($u['page_number'] ?? '')), 0, 40);
    if (!$did || $page === '' || !rcdp2_meta_has($pdo)) { throw new LcndaBadInput('Rien à annuler.'); }
    $o = is_array($u['old'] ?? null) ? $u['old'] : null;
    if (!$o) { $pdo->prepare('DELETE FROM recueil_digest_page_meta WHERE archive_digest_id=? AND page_number=?')->execute([$did, $page]); return ['undone' => true]; }
    $pdo->prepare('UPDATE recueil_digest_page_meta SET line_count=?, skip_ok=?, done_by=?, done_at=? WHERE archive_digest_id=? AND page_number=?')
        ->execute([isset($o['line_count']) && $o['line_count'] !== null ? safe_int($o['line_count']) : null, !empty($o['skip_ok']) ? 1 : 0, mb_substr(safe_text($o['done_by'] ?? ''), 0, 80), mb_substr(safe_text($o['done_at'] ?? ''), 0, 40), $did, $page]);
    return ['undone' => true];
}

/* ─────────── 31 · ❝ citation sur chaque fiche reliée ─────────── */

/** ce que dira la citation : « Recensement 1921, Vulaines, cote 6 M 412, vue 12 » */
function rcdp2_cite_fields(PDO $pdo, array $d, string $dp, ?array $vue): array
{
    $types = function_exists('archive_digest_record_types') ? archive_digest_record_types() : [];
    $type = $types[(string) $d['record_type']] ?? (string) $d['record_type'];
    $city = trim((string) ($d['city_name'] ?? '')) ?: trim((string) ($d['city_alias'] ?? ''));
    if ($city === '' && !empty($d['place_id'])) { $s = $pdo->prepare('SELECT name FROM places WHERE id=?'); $s->execute([(int) $d['place_id']]); $city = (string) $s->fetchColumn(); $s->closeCursor(); }
    $year = trim((string) ($d['year_text'] ?? ''));
    $title = trim($type . ($year !== '' ? ' ' . $year : '') . ($city !== '' ? ', ' . $city : ''));
    $view = $vue ? ($vue['label'] !== '' ? $vue['label'] : (string) $vue['num']) : '';
    $c = ['citation_archive' => trim((string) ($d['archive_service'] ?? '')), 'citation_commune' => $city, 'citation_register' => $type, 'citation_years' => $year,
        'citation_cote' => trim((string) ($d['archive_reference'] ?? '')), 'citation_view' => $view, 'citation_act' => ''];
    $text = implode(', ', array_filter([$type . ($year !== '' ? ' ' . $year : ''), $city, $c['citation_cote'] !== '' ? 'cote ' . $c['citation_cote'] : '', $vue ? ($vue['label'] !== '' ? $vue['label'] : 'vue ' . $vue['num']) : ($dp !== '' ? 'page ' . $dp : '')]));
    return ['title' => $title ?: 'Dépouillement', 'text' => $text, 'citation' => $c, 'page' => $text];
}

function rcdp2_cite_preview(PDO $pdo, int $did): array
{
    $d = rcdp2_digest($pdo, $did);
    $vues = rcdp2_vues($pdo, $did);
    $first = array_key_first($vues);
    $n = 0;
    foreach (rcdp2_people($pdo, $did) as $x) { if (!empty($x['person_id']) && !rcdp_person_hidden($x)) { $n++; } }
    return ['text' => rcdp2_cite_fields($pdo, $d, (string) ($first ?? ''), $first !== null ? $vues[$first] : null)['text'], 'linked' => $n];
}

/** une citation pour la fiche d'une personne relevée (pas deux fois la même) : renvoie [link_id, source_id créé ou 0] ou null */
function rcdp2_cite_one(PDO $pdo, array $d, array $x, array $vues): ?array
{
    $pid = (int) ($x['person_id'] ?? 0);
    if ($pid <= 0 || !person_exists($pdo, $pid)) { return null; }
    $dp = trim((string) $x['page_number']);
    $f = rcdp2_cite_fields($pdo, $d, $dp, $vues[$dp] ?? null);
    $note = 'rcdp:' . (int) $d['id'] . ':' . $dp;
    $s = $pdo->prepare("SELECT l.id FROM source_links l WHERE l.entity_type='person' AND l.entity_id=? AND l.note=? LIMIT 1"); $s->execute([$pid, $note]);
    $have = $s->fetchColumn(); $s->closeCursor();
    if ($have) { return null; }
    if (function_exists('person_is_locked') && person_is_locked($pdo, $pid)) { return null; }
    $s = $pdo->prepare("SELECT id FROM sources WHERE title=? AND COALESCE(source_type,'')='archive' ORDER BY id LIMIT 1"); $s->execute([$f['title']]);
    $sid = (int) $s->fetchColumn(); $s->closeCursor(); $created = 0;
    if (!$sid) {
        $pdo->prepare("INSERT INTO sources(source_type,title,author,agency,publication,url,text) VALUES('archive',?,?,?,?,?,?)")->execute([$f['title'], '', mb_substr(trim((string) ($d['archive_service'] ?? '')), 0, 300), '', '', '']);
        $sid = $created = (int) $pdo->lastInsertId();
    }
    $pdo->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id,page,quality,note) VALUES('person',?,?,?,?,?)")->execute([$pid, $sid, $f['page'], '', $note]);
    $lid = (int) $pdo->lastInsertId();
    if (function_exists('store_citation')) { store_citation($pdo, $lid, $f['citation'] + ['page' => $f['page']]); }
    log_change($pdo, 'source', $sid, 'create', 'Citation « ' . $f['text'] . ' » ajoutée depuis le dépouillement', null, ['person_id' => $pid]);
    return [$lid, $created];
}

/** ❝ citer le dépouillement sur les fiches reliées (toutes, ou quelques personnes relevées) */
function rcdp2_cite(PDO $pdo, array $data): array
{
    $did = safe_int($data['archive_digest_id'] ?? 0);
    $d = rcdp2_digest($pdo, $did);
    $only = array_values(array_filter(array_map('intval', is_array($data['ids'] ?? null) ? $data['ids'] : []), static fn($x) => $x > 0));
    $vues = rcdp2_vues($pdo, $did);
    $links = []; $sources = [];
    foreach (rcdp2_people($pdo, $did) as $x) {
        if ($only && !in_array((int) $x['id'], $only, true)) { continue; }
        $r = rcdp2_cite_one($pdo, $d, $x, $vues);
        if ($r) { $links[] = $r[0]; if ($r[1]) { $sources[] = $r[1]; } }
    }
    return ['added' => count($links), 'undo' => ['links' => $links, 'sources' => $sources]];
}
function rcdp2_cite_undo(PDO $pdo, array $data): array
{
    $u = is_array($data['undo'] ?? null) ? $data['undo'] : [];
    $del = $pdo->prepare("DELETE FROM source_links WHERE id=? AND note LIKE 'rcdp:%'");
    foreach (array_slice(array_map('intval', is_array($u['links'] ?? null) ? $u['links'] : []), 0, 20000) as $id) { if ($id > 0) { $del->execute([$id]); } }
    $ds = $pdo->prepare('DELETE FROM sources WHERE id=? AND NOT EXISTS(SELECT 1 FROM source_links WHERE source_record_id=sources.id)');
    foreach (array_slice(array_map('intval', is_array($u['sources'] ?? null) ? $u['sources'] : []), 0, 5000) as $id) { if ($id > 0) { $ds->execute([$id]); } }
    return ['undone' => true];
}

/* ─────────── 30 · 👪 les fiches d'un foyer relevé ─────────── */

/** {archive_digest_id, people: [{id, role: father|mother|child|alone, gender}], cite} : seulement les personnes cochées ; rien n'est créé sans elles */
function rcdp2_hh_fiches(PDO $pdo, array $data): array
{
    require_once __DIR__ . '/people_audit.php';
    $did = safe_int($data['archive_digest_id'] ?? 0);
    $d = rcdp2_digest($pdo, $did);
    $want = [];
    foreach (array_slice(is_array($data['people'] ?? null) ? $data['people'] : [], 0, 40) as $p) {
        if (!is_array($p) || !($id = safe_int($p['id'] ?? 0))) { continue; }
        $role = in_array($p['role'] ?? '', ['father', 'mother', 'child', 'alone'], true) ? (string) $p['role'] : 'alone';
        $want[$id] = ['role' => $role, 'gender' => in_array($p['gender'] ?? '', ['male', 'female', 'unknown'], true) ? (string) $p['gender'] : ''];
    }
    if (!$want) { throw new LcndaBadInput('Coche au moins une personne.'); }
    $rows = [];
    $s = $pdo->prepare('SELECT * FROM archive_digest_people WHERE id=? AND archive_digest_id=?');
    foreach ($want as $id => $w) { $s->execute([$id, $did]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); if ($r) { $rows[$id] = $r + $w; } }
    if (!$rows) { throw new LcndaBadInput('Personnes relevées introuvables.'); }
    if (count(array_filter($rows, static fn($r) => $r['role'] === 'father')) > 1 || count(array_filter($rows, static fn($r) => $r['role'] === 'mother')) > 1) { throw new LcndaBadInput('Un seul père et une seule mère par foyer.'); }
    $year = rcdp2_year($d);
    $spec = static function (array $r, string $g) use ($year): array {
        if (!empty($r['person_id'])) { return ['id' => (int) $r['person_id']]; }
        $age = rcdp2_age((string) $r['age_text']);
        $living = $year > 0 && $age !== null && $year - $age < (int) date_ici('Y') - 110 ? 'deceased' : 'unknown';
        return ['first_name' => (string) $r['first_name'], 'last_name' => (string) $r['last_name'], 'gender' => $r['gender'] ?: $g, 'living_status' => $living];
    };
    $created = []; $events = []; $links = [];
    $father = null; $mother = null; $kids = [];
    foreach ($rows as $id => $r) { if ($r['role'] === 'father') { $father = $id; } elseif ($r['role'] === 'mother') { $mother = $id; } elseif ($r['role'] === 'child') { $kids[] = $id; } }
    $map = []; // personne relevée → fiche
    if ($father || $mother) {
        $res = pa_quick_family($pdo, ['father' => $father ? $spec($rows[$father], 'male') : null, 'mother' => $mother ? $spec($rows[$mother], 'female') : null,
            'children' => array_map(static fn($k) => $spec($rows[$k], 'unknown'), $kids)]);
        $created = array_map('intval', $res['created']); $events = $res['events']; $links = $res['links'];
        if ($father) { $map[$father] = (int) $res['father']; }
        if ($mother) { $map[$mother] = (int) $res['mother']; }
        foreach ($kids as $i => $k) { if (isset($res['children'][$i])) { $map[$k] = (int) $res['children'][$i]; } }
    } else {
        foreach ($kids as $k) { $rows[$k]['role'] = 'alone'; }
    }
    foreach ($rows as $id => $r) {
        if ($r['role'] !== 'alone' || isset($map[$id])) { continue; }
        if (!empty($r['person_id'])) { $map[$id] = (int) $r['person_id']; continue; }
        $sp = $spec($r, 'unknown');
        $row = save_person($pdo, $sp + ['verify_status' => 'verify']);
        $created[] = (int) $row['id']; $map[$id] = (int) $row['id'];
    }
    // la personne relevée devient reliée à sa fiche (seulement celles qui n'en avaient pas)
    $relinked = [];
    $u = $pdo->prepare('UPDATE archive_digest_people SET person_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND person_id IS NULL');
    foreach ($map as $adp => $pid) { if (empty($rows[$adp]['person_id'])) { $u->execute([$pid, $adp]); if ($u->rowCount()) { $relinked[] = $adp; } } }
    // ❝ la source sur chaque fiche
    $cite = ['links' => [], 'sources' => []];
    if (!isset($data['cite']) || !empty($data['cite'])) {
        $vues = rcdp2_vues($pdo, $did);
        foreach ($map as $adp => $pid) { $x = $rows[$adp]; $x['person_id'] = $pid; $r = rcdp2_cite_one($pdo, $d, $x, $vues); if ($r) { $cite['links'][] = $r[0]; if ($r[1]) { $cite['sources'][] = $r[1]; } } }
    }
    log_change($pdo, 'archive_digest', $did, 'update', 'Fiches créées depuis un foyer relevé (' . count($created) . ')', null, ['created' => $created]);
    return ['created' => count($created), 'linked' => count($map), 'persons' => array_values(array_unique(array_values($map))),
        'undo' => ['archive_digest_id' => $did, 'created' => $created, 'events' => $events, 'links' => $links, 'relinked' => $relinked, 'cite' => $cite]];
}
function rcdp2_hh_undo(PDO $pdo, array $data): array
{
    require_once __DIR__ . '/people_audit.php';
    $u = is_array($data['undo'] ?? null) ? $data['undo'] : [];
    $did = safe_int($u['archive_digest_id'] ?? 0);
    rcdp2_cite_undo($pdo, ['undo' => is_array($u['cite'] ?? null) ? $u['cite'] : []]);
    $un = $pdo->prepare('UPDATE archive_digest_people SET person_id=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=? AND archive_digest_id=?');
    foreach (array_map('intval', is_array($u['relinked'] ?? null) ? $u['relinked'] : []) as $id) { if ($id > 0) { $un->execute([$id, $did]); } }
    pa_quick_family_undo($pdo, ['created' => is_array($u['created'] ?? null) ? $u['created'] : [], 'events' => is_array($u['events'] ?? null) ? $u['events'] : [], 'links' => is_array($u['links'] ?? null) ? $u['links'] : []]);
    return ['undone' => true];
}

/* ─────────── 32 · 🗺 les rues du recensement (points déjà dans l'app seulement) ─────────── */

function rcdp2_streets(PDO $pdo, int $did, string $key, int $placeId, string $name): array
{
    $empty = ['streets' => [], 'placed' => 0, 'insee' => ''];
    if (!db_table_exists($pdo, 'archive_digest_entries') || !db_table_exists($pdo, 'archive_digest_people')) { return $empty; }
    $ids = [];
    if ($did > 0) { if (rcdp_digest_row($pdo, $did)) { $ids[] = $did; } }
    else {
        $name = trim(mb_substr($name, 0, 200)); $w = []; $args = [];
        if ($placeId > 0) { $w[] = 'place_id=?'; $args[] = $placeId; }
        if ($name !== '') { $w[] = 'city_name=? COLLATE NOCASE'; $args[] = $name; }
        if (!$w) { return $empty; }
        $s = $pdo->prepare("SELECT id FROM archive_digest_entries WHERE record_type='recensement' AND (" . implode(' OR ', $w) . ') LIMIT 200'); $s->execute($args);
        $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    }
    if (!$ids) { return $empty; }
    $insee = '';
    try { $insee = addr_digest_insee($pdo, $ids[0]); } catch (Throwable $_) {}
    $in = implode(',', array_fill(0, count($ids), '?'));
    $s = $pdo->prepare("SELECT archive_digest_id, page_number, household_uid, household_key, address FROM archive_digest_people WHERE archive_digest_id IN ($in) AND trim(COALESCE(address,''))<>'' LIMIT 50000");
    try { $s->execute($ids); } catch (Throwable $_) { $s = $pdo->prepare("SELECT archive_digest_id, page_number, '' AS household_uid, household_key, address FROM archive_digest_people WHERE archive_digest_id IN ($in) AND trim(COALESCE(address,''))<>'' LIMIT 50000"); $s->execute($ids); }
    $streets = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        [, $st] = addr_split((string) $r['address']);
        $sk = addr_street_key($st); if ($sk === '') { continue; }
        $streets[$sk] ??= ['name' => $st, 'key' => $sk, 'households' => [], 'digests' => []];
        $hk = $r['archive_digest_id'] . '|' . (trim((string) $r['household_uid']) ?: ($r['page_number'] . '|' . trim((string) $r['household_key']) . '|' . mb_strtolower(trim((string) $r['address']))));
        $streets[$sk]['households'][$hk] = true; $streets[$sk]['digests'][(int) $r['archive_digest_id']] = (string) $r['page_number'];
    }
    // les points déjà connus : posés à la main ou placés (addr_points), la BAN lue en local, le tracé d'une ancienne rue
    $pts = [];
    if ($insee !== '') {
        if (db_table_exists($pdo, 'addr_points')) { $q = $pdo->prepare('SELECT street_key, AVG(lat), AVG(lon) FROM addr_points WHERE insee=? GROUP BY street_key'); $q->execute([$insee]); foreach ($q->fetchAll(PDO::FETCH_NUM) as [$k, $a, $b]) { $pts[(string) $k] = [(float) $a, (float) $b, 'points']; } }
        $alias = db_table_exists($pdo, 'addr_streets') ? addr_aliases($pdo, $insee) : [];
        foreach ($alias as $k => $al) { if (!isset($pts[$k]) && count($al['path']) > 0) { $p = $al['path'][intdiv(count($al['path']), 2)]; if (is_array($p) && count($p) >= 2) { $pts[$k] = [(float) $p[0], (float) $p[1], 'trace']; } } }
        if (db_table_exists($pdo, 'ban_addresses')) {
            $q = $pdo->prepare('SELECT AVG(lat), AVG(lon) FROM ban_addresses WHERE insee=? AND street_key=?');
            foreach (array_keys($streets) as $k) {
                if (isset($pts[$k])) { continue; }
                $k2 = isset($alias[$k]) && $alias[$k]['current_name'] !== '' ? addr_street_key($alias[$k]['current_name']) : $k;
                $q->execute([$insee, $k2]); [$a, $b] = $q->fetch(PDO::FETCH_NUM) ?: [null, null]; $q->closeCursor();
                if ($a !== null) { $pts[$k] = [(float) $a, (float) $b, 'ban']; }
            }
        }
    }
    $out = [];
    foreach ($streets as $k => $st) {
        $p = $pts[$k] ?? null;
        $out[] = ['name' => $st['name'], 'households' => count($st['households']), 'lat' => $p ? $p[0] : null, 'lon' => $p ? $p[1] : null, 'from' => $p ? $p[2] : '',
            'digest_id' => (int) array_key_first($st['digests']), 'page' => (string) reset($st['digests'])];
    }
    usort($out, static fn($a, $b) => $b['households'] <=> $a['households'] ?: fold_cmp((string) $a['name'], (string) $b['name']));
    return ['streets' => array_slice($out, 0, 400), 'placed' => count(array_filter($out, static fn($x) => $x['lat'] !== null)), 'insee' => $insee];
}

/* ─────────── 34 · ⤓ CSV pour les cercles généalogiques ─────────── */

function rcdp2_csv(PDO $pdo, int $did): array
{
    if (rcdp_kiosk()) { throw new LcndaBadInput('Mode consultation : pas d’export.'); }
    $d = rcdp2_digest($pdo, $did);
    $types = function_exists('archive_digest_record_types') ? archive_digest_record_types() : [];
    $year = rcdp2_year($d); $vues = rcdp2_vues($pdo, $did);
    $rows = []; $skipped = ['living' => 0, 'private' => 0];
    $city = trim((string) ($d['city_name'] ?? '')) ?: trim((string) ($d['city_alias'] ?? ''));
    foreach (rcdp2_people($pdo, $did) as $x) {
        if (rcdp2_private($x)) { $skipped['private']++; continue; }
        if (rcdp2_living($x, $year)) { $skipped['living']++; continue; }
        $dp = trim((string) $x['page_number']); [$house, $street] = addr_split((string) $x['address']);
        $rows[] = [$city, (string) $d['year_text'], $types[$d['record_type']] ?? (string) $d['record_type'], trim((string) $d['archive_service'] . ' ' . (string) $d['archive_reference']), $dp,
            isset($vues[$dp]) ? rcdp2_vue_text($vues[$dp], $dp) : '', trim((string) $x['household_key']), $house, $street, (string) $x['last_name'], (string) $x['first_name'], (string) $x['age_text'],
            (string) $x['household_position'], (string) $x['occupation'], (string) $x['birth_place'], (string) $x['nationality']];
    }
    $head = ['Commune', 'Année', 'Type', 'Cote', 'Page', 'Vue', 'Foyer', 'N°', 'Rue', 'Nom', 'Prénom', 'Âge', 'Place dans le foyer', 'Métier', 'Lieu de naissance', 'Nationalité'];
    $name = trim(($types[$d['record_type']] ?? 'releve') . ' ' . $city . ' ' . $d['year_text']);
    return ['head' => $head, 'rows' => $rows, 'skipped' => $skipped, 'name' => $name];
}

/* ─────────── 22 · 📦 un dépouillement dans un colis ─────────── */

/** les personnes vivantes (ou peut-être) : il faut leur accord, coché une par une ; les fiches confidentielles : jamais */
function rcdp2_colis_people(PDO $pdo, int $did): array
{
    if (rcdp_kiosk()) { throw new LcndaBadInput('Mode consultation : on peut regarder un colis, pas en fabriquer.'); }
    $d = rcdp2_digest($pdo, $did); $year = rcdp2_year($d);
    $living = []; $private = 0; $n = 0;
    foreach (rcdp2_people($pdo, $did) as $x) {
        if (rcdp2_private($x)) { $private++; continue; }
        if (rcdp2_living($x, $year)) { $living[] = ['id' => (int) $x['id'], 'name' => trim((string) $x['first_name'] . ' ' . (string) $x['last_name']), 'age' => (string) $x['age_text'], 'sure' => (string) ($x['p_living'] ?? '') === 'living']; continue; }
        $n++;
    }
    return ['title' => rcdp_digest_title($d), 'people' => $n, 'living' => array_slice($living, 0, 500), 'private' => $private];
}

function rcdp2_colis_export(PDO $pdo, int $did, string $consent): array
{
    if (rcdp_kiosk()) { throw new LcndaBadInput('Mode consultation : on peut regarder un colis, pas en fabriquer.'); }
    $d = rcdp2_digest($pdo, $did); $year = rcdp2_year($d);
    $ok = array_flip(array_filter(array_map('intval', explode(',', $consent)), static fn($x) => $x > 0));
    $people = []; $living = 0;
    $keep = ['first_name', 'last_name', 'age_text', 'birth_place', 'occupation', 'employer', 'nationality', 'household_position', 'personal_status', 'extra_info', 'page_number', 'household_key', 'household_uid', 'address'];
    foreach (rcdp2_people($pdo, $did) as $x) {
        if (rcdp2_private($x)) { continue; } // 🔒 jamais
        if (rcdp2_living($x, $year)) { if (!isset($ok[(int) $x['id']])) { continue; } $living++; }
        $people[] = array_intersect_key(array_map(static fn($v) => (string) ($v ?? ''), $x), array_flip($keep)); // ni notes, ni fiche, ni identifiant de la base
    }
    $lines = [];
    if (db_table_exists($pdo, 'archive_digest_transcription_lines')) { $s = $pdo->prepare('SELECT page_number, line_number, content FROM archive_digest_transcription_lines WHERE archive_digest_id=? ORDER BY page_number, line_number, id LIMIT 20000'); $s->execute([$did]); $lines = $s->fetchAll(PDO::FETCH_ASSOC); }
    // les photos : celles du dépouillement et celles des pages de recueil reliées (le serveur du colis applique encore ses règles)
    $media = []; $mpage = [];
    $s = $pdo->prepare("SELECT media_id, trim(COALESCE(page_number,'')) AS p FROM archive_digest_media WHERE archive_digest_id=?"); $s->execute([$did]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) { $media[(int) $m['media_id']] = true; $mpage[(string) (int) $m['media_id']] = (string) $m['p']; }
    $vues = rcdp2_vues($pdo, $did); $recueils = [];
    if (rcdp_has($pdo) && db_table_exists($pdo, 'recueil_images')) {
        $s = $pdo->prepare('SELECT m.page_id, m.digest_page, i.media_id FROM recueil_digest_pages m JOIN recueil_images i ON i.page_id=m.page_id WHERE m.archive_digest_id=? ORDER BY m.id, i.id'); $s->execute([$did]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) { $mid = (int) $m['media_id']; if (!$mid) { continue; } $media[$mid] = true; $mpage[(string) $mid] ??= (string) $m['digest_page']; }
        foreach ($vues as $dp => $v) { $recueils[] = ['digest_page' => (string) $dp, 'recueil' => $v['title'], 'vue' => rcdp2_vue_text($v, (string) $dp)]; }
    }
    $pages = json_decode((string) ($d['pages_json'] ?? '[]'), true) ?: [];
    return ['title' => rcdp_digest_title($d), 'living' => $living, 'media' => array_slice(array_keys($media), 0, 3000),
        'data' => ['format' => 'lcnda-depouillement', 'version' => 1, 'digest' => ['city_name' => (string) $d['city_name'], 'city_alias' => (string) $d['city_alias'], 'department' => (string) $d['department'], 'region' => (string) $d['region'],
            'archive_service' => (string) $d['archive_service'], 'archive_reference' => (string) $d['archive_reference'], 'archive_url' => (string) $d['archive_url'], 'year_text' => (string) $d['year_text'], 'record_type' => (string) $d['record_type'], 'pages_json' => json_encode($pages, JSON_UNESCAPED_UNICODE)],
            'people' => $people, 'lines' => $lines, 'media_pages' => $mpage, 'vues' => $recueils]];
}

/** à l'arrivée : un nouveau dépouillement (rien n'est relié à une fiche), ses personnes, ses lignes, ses photos (déjà rangées par le colis) */
function rcdp2_colis_import(PDO $pdo, array $data): array
{
    $x = is_array($data['data'] ?? null) ? $data['data'] : [];
    if (($x['format'] ?? '') !== 'lcnda-depouillement' || !is_array($x['digest'] ?? null)) { throw new LcndaBadInput('Ce n’est pas un dépouillement.'); }
    $g = $x['digest'];
    $from = mb_substr(safe_text($data['from'] ?? ''), 0, 120);
    $res = save_archive_digest($pdo, ['city_name' => mb_substr(safe_text($g['city_name'] ?? ''), 0, 200), 'city_alias' => mb_substr(safe_text($g['city_alias'] ?? ''), 0, 200), 'department' => mb_substr(safe_text($g['department'] ?? ''), 0, 120),
        'region' => mb_substr(safe_text($g['region'] ?? ''), 0, 120), 'archive_service' => mb_substr(safe_text($g['archive_service'] ?? ''), 0, 300), 'archive_reference' => mb_substr(safe_text($g['archive_reference'] ?? ''), 0, 300),
        'archive_url' => preg_match('#^https?://#i', (string) ($g['archive_url'] ?? '')) ? mb_substr((string) $g['archive_url'], 0, 2000) : '', 'year_text' => mb_substr(safe_text($g['year_text'] ?? ''), 0, 80),
        'record_type' => (string) ($g['record_type'] ?? 'autre'), 'status' => 'todo', 'notes' => '📦 ' . ($from !== '' ? 'Reçu ' . i18n_fr_de($from) : 'Reçu dans un colis'), 'pages_json' => is_string($g['pages_json'] ?? null) ? mb_substr($g['pages_json'], 0, 500000) : '[]']);
    $did = (int) $res['id'];
    $cols = ['first_name', 'last_name', 'age_text', 'birth_place', 'occupation', 'employer', 'nationality', 'household_position', 'personal_status', 'extra_info', 'page_number', 'household_key', 'address'];
    $ins = $pdo->prepare('INSERT INTO archive_digest_people(archive_digest_id,' . implode(',', $cols) . ') VALUES(?' . str_repeat(',?', count($cols)) . ')');
    $hasUid = in_array('household_uid', array_column($pdo->query('PRAGMA table_info(archive_digest_people)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $uid = $hasUid ? $pdo->prepare('UPDATE archive_digest_people SET household_uid=? WHERE id=?') : null;
    $n = 0;
    foreach (array_slice(is_array($x['people'] ?? null) ? $x['people'] : [], 0, 50000) as $p) {
        if (!is_array($p)) { continue; }
        $v = array_map(static fn($c) => mb_substr(safe_text($p[$c] ?? ''), 0, $c === 'extra_info' ? 2000 : 300), $cols);
        if (trim($v[0]) === '' && trim($v[1]) === '') { continue; }
        $ins->execute([$did, ...$v]); $n++;
        if ($uid) { $u = mb_substr(safe_text($p['household_uid'] ?? ''), 0, 80); if ($u !== '') { $uid->execute([$u, (int) $pdo->lastInsertId()]); } }
    }
    $li = $pdo->prepare('INSERT INTO archive_digest_transcription_lines(archive_digest_id, page_number, line_number, content) VALUES(?,?,?,?)');
    foreach (array_slice(is_array($x['lines'] ?? null) ? $x['lines'] : [], 0, 20000) as $l) { if (is_array($l) && trim((string) ($l['content'] ?? '')) !== '') { $li->execute([$did, mb_substr(safe_text($l['page_number'] ?? ''), 0, 40), safe_int($l['line_number'] ?? 0), mb_substr((string) $l['content'], 0, 20000)]); } }
    $map = is_array($data['map'] ?? null) ? $data['map'] : []; $pagesOf = is_array($x['media_pages'] ?? null) ? $x['media_pages'] : [];
    $mi = $pdo->prepare('INSERT OR IGNORE INTO archive_digest_media(archive_digest_id, media_id, page_number) VALUES(?,?,?)');
    $mc = $pdo->prepare('SELECT 1 FROM media WHERE id=?');
    $nm = 0;
    foreach ($pagesOf as $old => $pg) {
        $new = safe_int($map['m' . (int) $old] ?? 0); if (!$new) { continue; }
        $mc->execute([$new]); $okm = $mc->fetchColumn(); $mc->closeCursor(); if (!$okm) { continue; }
        $mi->execute([$did, $new, mb_substr(safe_text((string) $pg), 0, 40)]); $nm++;
    }
    log_change($pdo, 'archive_digest', $did, 'create', 'Dépouillement reçu dans un colis (' . $n . ($n > 1 ? ' personnes relevées)' : ' personne relevée)'), null, null);
    return ['id' => $did, 'people' => $n, 'photos' => $nm];
}
function rcdp2_colis_undo(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $d = $id ? rcdp_digest_row($pdo, $id) : null;
    if (!$d || !str_starts_with((string) $d['notes'], '📦')) { throw new LcndaBadInput('Rien à annuler.'); }
    delete_archive_digest($pdo, ['id' => $id]);
    return ['undone' => true];
}
