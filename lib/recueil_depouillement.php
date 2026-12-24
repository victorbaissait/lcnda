<?php
declare(strict_types=1);

/*
 * 📚 Recueil ↔ 📑 Dépouillements (maquette docs/design/recueil-depouillement.html ; écran : assets/js/heritage-recueil-depouillement.js).
 * Un recueil peut être dépouillé en entier, en partie ou en plusieurs morceaux ; un dépouillement peut couvrir plusieurs recueils.
 * Certains recueils sont des feuilles SANS numérotation : on ne se fie jamais à un numéro imprimé. Le lien se fait page par page :
 *   recueil_digest_pages (recueil_id, page_id = recueil_pages.id, archive_digest_id, digest_page = le numéro de page du dépouillement)
 * Une « plage » = les pages reliées qui se suivent dans l'ordre du recueil (position) ; elle se montre « vues 12–40 »
 * (ou le nom des pages quand elles en ont un : « f° 3 r° »). Les photos ne sont jamais recopiées : archive_digest_media pointe vers
 * les mêmes médias que recueil_images.
 * La table se crée seulement à la première écriture (POST) ; en lecture, sans elle, tout est vide. Mode consultation / invité :
 * lecture seule (kiosk_guard bloque les écritures) et jamais le nom d'une fiche confidentielle.
 * La transcription d'une page reliée : la référence est celle de la page du recueil (recueil_pages.transcription) ; le dépouillement
 * la montre tant qu'il n'a pas de lignes. Rien ne se recopie tout seul : si les deux côtés ont un texte différent, on montre les deux
 * et l'on choisit (rcdp_tx), avec ↶ Annuler (rcdp_tx_undo) ; jamais un texte écrasé en silence.
 * API : rcdp_recueil, rcdp_digests, rcdp_dpages, rcdp_rpage, rcdp_digest, rcdp_cards, rcdp_rcards, rcdp_search (GET) ; rcdp_create,
 *       rcdp_link, rcdp_undo, rcdp_unlink, rcdp_restore, rcdp_tx, rcdp_tx_undo (POST). Essai : tests/test-recueil-depouillement.js.
 */

function rcdp_dispatch(PDO $pdo, string $action, bool $isWrite, array $data): never
{
    if (in_array($action, ['rcdp_suggest', 'rcdp_checks', 'rcdp_streets', 'rcdp_csv', 'rcdp_colis_people', 'rcdp_colis_export', 'rcdp_cite_preview', 'rcdp_meta', 'rcdp_meta_undo', 'rcdp_hh_fiches', 'rcdp_hh_undo', 'rcdp_cite', 'rcdp_cite_undo', 'rcdp_colis_import', 'rcdp_colis_undo'], true)) {
        require_once __DIR__ . '/recueil_depouillement2.php'; // 22–34 : colis, saisie, vérifications, fiches d'un foyer, citations, rues, CSV
        rcdp2_dispatch($pdo, $action, $isWrite, $data);
    }
    try {
        if (!$isWrite) {
            json_response(match ($action) {
                'rcdp_recueil' => rcdp_recueil($pdo, safe_int($_GET['id'] ?? 0)),
                'rcdp_digests' => rcdp_digests($pdo),
                'rcdp_dpages' => ['pages' => db_table_exists($pdo, 'archive_digest_entries') ? rcdp_digest_pages($pdo, safe_int($_GET['id'] ?? 0)) : []],
                'rcdp_rpage' => rcdp_rpage($pdo, safe_int($_GET['page_id'] ?? 0)),
                'rcdp_digest' => rcdp_digest($pdo, safe_int($_GET['id'] ?? 0)),
                'rcdp_cards' => rcdp_cards($pdo),
                'rcdp_rcards' => rcdp_rcards($pdo),
                'rcdp_sbs' => rcdp_sbs($pdo, safe_int($_GET['id'] ?? 0), (string) ($_GET['page'] ?? '')),
                'rcdp_refdiff' => rcdp_refdiff($pdo, safe_int($_GET['recueil_id'] ?? 0)),
                'rcdp_village' => rcdp_village($pdo, (string) ($_GET['key'] ?? ''), safe_int($_GET['place_id'] ?? 0), (string) ($_GET['name'] ?? '')),
                'rcdp_insights' => rcdp_insights($pdo, safe_int($_GET['recueil_id'] ?? 0)),
                'rcdp_review' => rcdp_review($pdo, safe_int($_GET['recueil_id'] ?? 0), safe_int($_GET['archive_digest_id'] ?? 0)),
                'rcdp_compare' => rcdp_compare($pdo, safe_int($_GET['a'] ?? 0), safe_int($_GET['b'] ?? 0)),
                'rcdp_sheet' => rcdp_sheet($pdo, safe_int($_GET['id'] ?? 0)),
                'rcdp_search' => rcdp_search($pdo, safe_int($_GET['recueil_id'] ?? 0), (string) ($_GET['q'] ?? '')),
                default => throw new LcndaBadInput('Action inconnue.'),
            });
        }
        $run = static function (callable $fn) use ($pdo) {
            $own = !$pdo->inTransaction();
            if ($own) { $pdo->beginTransaction(); }
            try { $out = $fn(); if ($own) { $pdo->commit(); } return $out; }
            catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
        };
        json_response(['result' => $run(static fn() => match ($action) {
            'rcdp_create' => rcdp_create($pdo, $data),
            'rcdp_link' => rcdp_link_action($pdo, $data),
            'rcdp_undo' => rcdp_undo($pdo, $data),
            'rcdp_unlink' => rcdp_unlink($pdo, $data),
            'rcdp_restore' => rcdp_restore($pdo, $data),
            'rcdp_tx' => rcdp_tx($pdo, $data),
            'rcdp_tx_undo' => rcdp_tx_undo($pdo, $data),
            'rcdp_person_link' => rcdp_person_link($pdo, $data),
            'rcdp_refsync' => rcdp_refsync($pdo, $data),
            'rcdp_refsync_undo' => rcdp_refsync_undo($pdo, $data),
            default => throw new LcndaBadInput('Action inconnue.'),
        })]);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (Throwable $e) { json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : $e->getMessage()], 422); }
}

/** Création paresseuse : seulement depuis une écriture. */
function rcdp_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS recueil_digest_pages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recueil_id INTEGER NOT NULL,
        page_id INTEGER NOT NULL,
        archive_digest_id INTEGER NOT NULL,
        digest_page TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(page_id, archive_digest_id),
        FOREIGN KEY (recueil_id) REFERENCES recueils(id) ON DELETE CASCADE,
        FOREIGN KEY (page_id) REFERENCES recueil_pages(id) ON DELETE CASCADE,
        FOREIGN KEY (archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_recueil_digest_pages_digest ON recueil_digest_pages(archive_digest_id, digest_page)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_recueil_digest_pages_recueil ON recueil_digest_pages(recueil_id)');
}

function rcdp_has(PDO $pdo): bool { return db_table_exists($pdo, 'recueil_digest_pages'); }
function rcdp_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** Les pages d'un recueil dans l'ordre : [{id, num (vue), label}] */
function rcdp_recueil_pages(PDO $pdo, int $rid): array
{
    $s = $pdo->prepare('SELECT id, label FROM recueil_pages WHERE recueil_id=? ORDER BY position, id'); $s->execute([$rid]);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $n => $p) { $out[] = ['id' => (int) $p['id'], 'num' => $n + 1, 'label' => trim((string) $p['label'])]; }
    return $out;
}

function rcdp_recueil_row(PDO $pdo, int $rid): ?array
{
    if ($rid <= 0 || !db_table_exists($pdo, 'recueils')) { return null; }
    $s = $pdo->prepare('SELECT * FROM recueils WHERE id=?'); $s->execute([$rid]);
    $r = $s->fetch(PDO::FETCH_ASSOC) ?: null;
    if ($r && rcdp_kiosk() && function_exists('recueil_hidden_in_kiosk') && recueil_hidden_in_kiosk($pdo, $r)) { return null; } // 🔐 non communicable
    return $r;
}

function rcdp_digest_row(PDO $pdo, int $id): ?array
{
    if ($id <= 0) { return null; }
    $s = $pdo->prepare('SELECT * FROM archive_digest_entries WHERE id=?'); $s->execute([$id]);
    return $s->fetch(PDO::FETCH_ASSOC) ?: null;
}

/** « Recensement · 1921 » (le nom que montre Listes › Dépouillements) */
function rcdp_digest_title(array $d): string
{
    $types = function_exists('archive_digest_record_types') ? archive_digest_record_types() : [];
    $t = $types[(string) ($d['record_type'] ?? '')] ?? (string) ($d['record_type'] ?? '');
    return trim($t . (trim((string) ($d['year_text'] ?? '')) !== '' ? ' · ' . trim((string) $d['year_text']) : '')) ?: 'Dépouillement';
}

/** Les numéros de page d'un dépouillement, dans l'ordre (pages décrites + numéros des photos, des personnes, des lignes) */
function rcdp_digest_pages(PDO $pdo, int $id): array
{
    $d = rcdp_digest_row($pdo, $id);
    if (!$d) { return []; }
    $set = [];
    foreach ((json_decode((string) ($d['pages_json'] ?? '[]'), true) ?: []) as $p) { if (is_array($p) && ($n = trim((string) ($p['number'] ?? ''))) !== '') { $set[$n] = true; } }
    foreach (['archive_digest_media', 'archive_digest_people', 'archive_digest_transcription_lines'] as $t) {
        if (!db_table_exists($pdo, $t)) { continue; }
        $s = $pdo->prepare("SELECT DISTINCT trim(COALESCE(page_number,'')) FROM $t WHERE archive_digest_id=?"); $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $n) { if ((string) $n !== '') { $set[(string) $n] = true; } }
    }
    $out = array_map('strval', array_keys($set));
    usort($out, 'strnatcasecmp');
    return $out;
}

/** Les plages : les pages reliées qui se suivent dans le recueil. $maps : [page_id => digest_page] ; $pages : rcdp_recueil_pages */
function rcdp_parts(array $maps, array $pages): array
{
    $parts = []; $cur = null;
    foreach ($pages as $p) {
        if (!array_key_exists($p['id'], $maps)) { if ($cur) { $parts[] = $cur; $cur = null; } continue; }
        $dp = (string) $maps[$p['id']];
        if (!$cur) { $cur = ['from_page_id' => $p['id'], 'from_num' => $p['num'], 'from_label' => $p['label'], 'digest_from' => $dp, 'count' => 0]; }
        $cur['to_page_id'] = $p['id']; $cur['to_num'] = $p['num']; $cur['to_label'] = $p['label']; $cur['digest_to'] = $dp; $cur['count']++;
    }
    if ($cur) { $parts[] = $cur; }
    return $parts;
}

/** Ce qu'un dépouillement a de fait : pages dépouillées / pages (comme la carte de Listes › Dépouillements) */
function rcdp_pct(PDO $pdo, array $d): int
{
    $pages = rcdp_digest_pages($pdo, (int) $d['id']);
    $st = [];
    foreach ((json_decode((string) ($d['pages_json'] ?? '[]'), true) ?: []) as $p) { if (is_array($p)) { $st[(string) ($p['number'] ?? '')] = (string) ($p['status'] ?? ''); } }
    $done = count(array_filter($pages, static fn($n) => in_array($st[$n] ?? '', ['checked', 'empty'], true)));
    $total = (int) ($d['page_total'] ?? 0) ?: count($pages);
    return $total ? min(100, (int) round($done / $total * 100)) : 0;
}

/* ─────────── Lecture ─────────── */

/** Les dépouillements reliés à un recueil, avec leurs pages et leurs plages */
function rcdp_recueil(PDO $pdo, int $rid): array
{
    $r = rcdp_recueil_row($pdo, $rid);
    if (!$r) { return ['digests' => []]; }
    if (!rcdp_has($pdo)) { return ['digests' => []]; }
    $pages = rcdp_recueil_pages($pdo, $rid);
    $s = $pdo->prepare('SELECT m.archive_digest_id, m.page_id, m.digest_page FROM recueil_digest_pages m JOIN recueil_pages p ON p.id=m.page_id JOIN archive_digest_entries d ON d.id=m.archive_digest_id WHERE m.recueil_id=? AND p.recueil_id=? ORDER BY m.archive_digest_id, p.position, p.id');
    $s->execute([$rid, $rid]);
    $by = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) { $by[(int) $m['archive_digest_id']][(int) $m['page_id']] = (string) $m['digest_page']; }
    $statuses = function_exists('archive_digest_statuses') ? archive_digest_statuses() : [];
    $types = function_exists('archive_digest_record_types') ? archive_digest_record_types() : [];
    $out = [];
    foreach ($by as $did => $maps) {
        $d = rcdp_digest_row($pdo, $did); if (!$d) { continue; }
        $out[] = ['id' => $did, 'title' => rcdp_digest_title($d), 'record_type' => (string) $d['record_type'], 'record_label' => $types[$d['record_type']] ?? (string) $d['record_type'],
            'year_text' => (string) ($d['year_text'] ?? ''), 'status' => (string) $d['status'], 'status_label' => $statuses[$d['status']] ?? (string) $d['status'], 'pct' => rcdp_pct($pdo, $d),
            'pages' => array_map(static fn($k, $v) => [$k, $v], array_keys($maps), array_values($maps)), 'parts' => rcdp_parts($maps, $pages)];
    }
    // dans l'ordre du recueil : le dépouillement qui commence le plus tôt d'abord
    $first = static fn($x) => $x['parts'][0]['from_num'] ?? PHP_INT_MAX;
    usort($out, static fn($a, $b) => $first($a) <=> $first($b) ?: $a['id'] <=> $b['id']);
    return ['digests' => $out];
}

/** Les dépouillements (pour « Ajouter à… » et « Relier un dépouillement existant… ») et les types */
function rcdp_digests(PDO $pdo): array
{
    $types = function_exists('archive_digest_record_types') ? archive_digest_record_types() : [];
    if (!db_table_exists($pdo, 'archive_digest_entries')) { return ['digests' => [], 'types' => $types]; }
    $rows = $pdo->query("SELECT d.id, d.record_type, d.year_text, d.city_name, d.city_alias, d.archive_service, d.archive_reference, COALESCE(p.name,'') AS place_name
        FROM archive_digest_entries d LEFT JOIN places p ON p.id=d.place_id ORDER BY d.updated_at DESC, d.id DESC LIMIT 500")->fetchAll(PDO::FETCH_ASSOC);
    $out = array_map(static fn($d) => ['id' => (int) $d['id'], 'title' => rcdp_digest_title($d), 'record_type' => (string) $d['record_type'], 'year_text' => (string) $d['year_text'],
        'place' => (string) ($d['place_name'] ?: ($d['city_name'] ?: $d['city_alias'])), 'reference' => trim((string) $d['archive_service'] . ' · ' . (string) $d['archive_reference'], ' ·')], $rows);
    return ['digests' => $out, 'types' => $types];
}

/** Une fiche cachée en consultation : confidentielle, ou vivante */
function rcdp_person_hidden(array $row): bool
{
    if (!rcdp_kiosk()) { return false; }
    return (int) ($row['p_private'] ?? 0) === 1 || (string) ($row['p_living'] ?? '') === 'living';
}

/** Une personne relevée, prête à montrer (le nom d'une fiche cachée ne sort pas en consultation) */
function rcdp_person_out(array $x): array
{
    $hidden = rcdp_person_hidden($x);
    $name = trim((string) ($x['p_first'] ?? '') . ' ' . (string) ($x['p_last'] ?? '')) ?: trim((string) $x['first_name'] . ' ' . (string) $x['last_name']);
    return ['id' => (int) $x['id'], 'hidden' => $hidden, 'name' => $hidden ? '' : $name, 'person_id' => $hidden || !$x['person_id'] ? 0 : (int) $x['person_id'],
        'age' => $hidden ? '' : (string) ($x['age_text'] ?? ''), 'occupation' => $hidden ? '' : (string) ($x['occupation'] ?? ''),
        'household_key' => trim((string) ($x['household_key'] ?? '')), 'household_uid' => (string) ($x['household_uid'] ?? ''), 'address' => $hidden ? '' : trim((string) ($x['address'] ?? ''))];
}

/** Une page du recueil : dans quels dépouillements, qui y est relevé, ses foyers, sa transcription */
function rcdp_rpage(PDO $pdo, int $pageId): array
{
    if ($pageId <= 0 || !rcdp_has($pdo)) { return ['entries' => []]; }
    $s = $pdo->prepare('SELECT recueil_id FROM recueil_pages WHERE id=?'); $s->execute([$pageId]);
    $rid = (int) $s->fetchColumn();
    if (!$rid || !rcdp_recueil_row($pdo, $rid)) { return ['entries' => []]; }
    $s = $pdo->prepare('SELECT m.archive_digest_id, m.digest_page FROM recueil_digest_pages m JOIN archive_digest_entries d ON d.id=m.archive_digest_id WHERE m.page_id=? ORDER BY m.archive_digest_id');
    $s->execute([$pageId]);
    $maps = $s->fetchAll(PDO::FETCH_ASSOC);
    $hasUid = in_array('household_uid', array_column($pdo->query('PRAGMA table_info(archive_digest_people)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $ppl = $pdo->prepare("SELECT a.*, " . ($hasUid ? '' : "'' AS household_uid, ") . "p.first_name AS p_first, p.last_name AS p_last, p.is_private AS p_private, p.living_status AS p_living
        FROM archive_digest_people a LEFT JOIN persons p ON p.id=a.person_id WHERE a.archive_digest_id=? AND trim(COALESCE(a.page_number,''))=? ORDER BY a.id");
    $lines = $pdo->prepare("SELECT content FROM archive_digest_transcription_lines WHERE archive_digest_id=? AND trim(COALESCE(page_number,''))=? ORDER BY line_number, id");
    $photos = $pdo->prepare("SELECT COUNT(*) FROM archive_digest_media WHERE archive_digest_id=? AND trim(COALESCE(page_number,''))=?");
    $out = [];
    foreach ($maps as $m) {
        $did = (int) $m['archive_digest_id']; $dp = (string) $m['digest_page'];
        $d = rcdp_digest_row($pdo, $did); if (!$d) { continue; }
        $ppl->execute([$did, $dp]); $raw = $ppl->fetchAll(PDO::FETCH_ASSOC);
        $people = array_map(static fn($x) => rcdp_person_out($x) + ['maybe' => rcdp_maybe($pdo, $x)], $raw);
        $lines->execute([$did, $dp]); $ls = $lines->fetchAll(PDO::FETCH_COLUMN);
        $photos->execute([$did, $dp]);
        $hh = [];
        foreach ($people as $x) {
            $k = $x['household_uid'] !== '' ? $x['household_uid'] : ($x['household_key'] !== '' ? 'k:' . $x['household_key'] : 'a:' . mb_strtolower($x['address']));
            if ($x['household_key'] === '' && $x['address'] === '') { continue; }
            $hh[$k] ??= ['key' => $x['household_key'], 'address' => $x['address'], 'count' => 0, 'pages' => rcdp_household_pages($pdo, $did, $x['household_uid'], $dp)];
            $hh[$k]['count']++;
        }
        $out[] = ['digest_id' => $did, 'title' => rcdp_digest_title($d), 'record_type' => (string) $d['record_type'], 'digest_page' => $dp,
            'people' => $people, 'households' => array_values($hh), 'lines' => count($ls), 'lines_text' => implode("\n", array_map('strval', $ls)), 'excerpt' => mb_substr(implode(' / ', array_slice(array_map('strval', $ls), 0, 2)), 0, 140),
            'photos' => (int) $photos->fetchColumn(), 'prev_household' => rcdp_prev_household($pdo, $did, $dp)];
    }
    return ['entries' => $out];
}

/** Un dépouillement : ses recueils (plages), et pour chaque page et chaque photo, la page du recueil */
function rcdp_digest(PDO $pdo, int $id): array
{
    $empty = ['recueils' => [], 'pages' => (object) [], 'media' => (object) [], 'hidden_people' => []];
    $d = $id > 0 && db_table_exists($pdo, 'archive_digest_entries') ? rcdp_digest_row($pdo, $id) : null;
    if (!$d) { return $empty; }
    $hidden = [];
    if (rcdp_kiosk()) { // 🔒 en consultation : les personnes relevées qui sont des fiches cachées
        $s = $pdo->prepare("SELECT a.id FROM archive_digest_people a JOIN persons p ON p.id=a.person_id WHERE a.archive_digest_id=? AND (COALESCE(p.is_private,0)=1 OR p.living_status='living')");
        $s->execute([$id]); $hidden = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    }
    $empty['hidden_people'] = $hidden;
    // photos → page du recueil (même média), même sans lien de page
    $mediaOut = [];
    if (db_table_exists($pdo, 'recueil_images')) {
        $s = $pdo->prepare('SELECT i.media_id, i.recueil_id, i.page_id, r.title FROM archive_digest_media a JOIN recueil_images i ON i.media_id=a.media_id JOIN recueils r ON r.id=i.recueil_id WHERE a.archive_digest_id=? AND i.page_id IS NOT NULL ORDER BY i.id');
        $s->execute([$id]); $rows = $s->fetchAll(PDO::FETCH_ASSOC);
        $pagesOf = [];
        foreach ($rows as $x) {
            $rid = (int) $x['recueil_id'];
            if (!array_key_exists($rid, $pagesOf)) { $pagesOf[$rid] = rcdp_recueil_row($pdo, $rid) ? array_column(rcdp_recueil_pages($pdo, $rid), null, 'id') : null; }
            $p = $pagesOf[$rid][(int) $x['page_id']] ?? null; if (!$p) { continue; }
            $mediaOut[(string) $x['media_id']][] = ['recueil_id' => $rid, 'title' => (string) $x['title'], 'page_id' => $p['id'], 'num' => $p['num'], 'label' => $p['label']];
        }
    }
    if (!rcdp_has($pdo)) { return ['recueils' => [], 'pages' => (object) [], 'media' => $mediaOut ?: (object) [], 'hidden_people' => $hidden]; }
    $s = $pdo->prepare('SELECT m.recueil_id, m.page_id, m.digest_page, r.title, r.icon FROM recueil_digest_pages m JOIN recueils r ON r.id=m.recueil_id JOIN recueil_pages p ON p.id=m.page_id WHERE m.archive_digest_id=? ORDER BY r.title COLLATE NOCASE, m.recueil_id, p.position, p.id');
    $s->execute([$id]);
    $by = []; $meta = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) { $by[(int) $m['recueil_id']][(int) $m['page_id']] = (string) $m['digest_page']; $meta[(int) $m['recueil_id']] = $m; }
    $recs = []; $pages = [];
    $lines = $pdo->prepare("SELECT content FROM archive_digest_transcription_lines WHERE archive_digest_id=? AND trim(COALESCE(page_number,''))=? ORDER BY line_number, id");
    foreach ($by as $rid => $maps) {
        if (!rcdp_recueil_row($pdo, $rid)) { continue; }
        $list = rcdp_recueil_pages($pdo, $rid); $idx = array_column($list, null, 'id');
        $recs[] = ['recueil_id' => $rid, 'title' => (string) $meta[$rid]['title'], 'icon' => (string) ($meta[$rid]['icon'] ?: '📚'), 'pages_total' => count($list), 'parts' => rcdp_parts($maps, $list)];
        foreach ($maps as $pid => $dp) {
            if (!isset($idx[$pid])) { continue; }
            $info = rcdp_page_info($pdo, $pid);
            $lines->execute([$id, $dp]); $lt = implode("\n", array_map('strval', $lines->fetchAll(PDO::FETCH_COLUMN)));
            $pages[$dp][] = ['recueil_id' => $rid, 'title' => (string) $meta[$rid]['title'], 'page_id' => $pid, 'num' => $idx[$pid]['num'], 'label' => $idx[$pid]['label'],
                'text' => $info['transcription'], 'lines_text' => $lt, 'best_media_id' => $info['best_media_id']];
        }
    }
    // 👤 peut-être une fiche : les personnes relevées sans fiche sur les pages reliées (jamais en consultation)
    $maybe = [];
    if ($pages && !rcdp_kiosk()) {
        // une seule lecture, et seulement les noms de famille de l'arbre : un registre entier (500 pages, 17 000 noms) répond tout de suite
        $q = $pdo->prepare("SELECT id, first_name, last_name, person_id, trim(COALESCE(page_number,'')) AS dp FROM archive_digest_people WHERE archive_digest_id=? AND person_id IS NULL ORDER BY id"); $q->execute([$id]);
        $byPage = []; foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $x) { if (count($byPage[$x['dp']] ?? []) < 200) { $byPage[$x['dp']][] = $x; } }
        $known = []; if ($byPage) { foreach ($pdo->query('SELECT DISTINCT last_name FROM persons')->fetchAll(PDO::FETCH_COLUMN) as $n) { $known[strtolower((string) $n)] = true; } }
        foreach (array_keys($pages) as $dp) {
            foreach ($byPage[$dp] ?? [] as $x) { if (count($maybe) >= 300) { break 2; } if (isset($known[strtolower(trim((string) $x['last_name']))]) && ($m = rcdp_maybe($pdo, $x))) { $maybe[(string) $x['id']] = $m; } }
        }
    }
    return ['recueils' => $recs, 'pages' => $pages ?: (object) [], 'media' => $mediaOut ?: (object) [], 'hidden_people' => $hidden, 'maybe' => $maybe ?: (object) []];
}

/** Pour les cartes de Listes › Dépouillements : chaque dépouillement → ses recueils et leurs plages */
function rcdp_cards(PDO $pdo): array
{
    if (!rcdp_has($pdo)) { return ['digests' => (object) []]; }
    $rows = $pdo->query('SELECT m.archive_digest_id, m.recueil_id, m.page_id, m.digest_page, r.title FROM recueil_digest_pages m JOIN recueils r ON r.id=m.recueil_id JOIN recueil_pages p ON p.id=m.page_id JOIN archive_digest_entries d ON d.id=m.archive_digest_id ORDER BY m.archive_digest_id, r.title COLLATE NOCASE, m.recueil_id')->fetchAll(PDO::FETCH_ASSOC);
    $by = []; $titles = [];
    foreach ($rows as $m) { $by[(int) $m['archive_digest_id']][(int) $m['recueil_id']][(int) $m['page_id']] = (string) $m['digest_page']; $titles[(int) $m['recueil_id']] = (string) $m['title']; }
    $out = []; $pagesCache = [];
    foreach ($by as $did => $recs) {
        foreach ($recs as $rid => $maps) {
            if (!array_key_exists($rid, $pagesCache)) { $pagesCache[$rid] = rcdp_recueil_row($pdo, $rid) ? rcdp_recueil_pages($pdo, $rid) : null; }
            if ($pagesCache[$rid] === null) { continue; }
            $out[(string) $did][] = ['recueil_id' => $rid, 'title' => $titles[$rid], 'parts' => rcdp_parts($maps, $pagesCache[$rid])];
        }
    }
    return ['digests' => $out ?: (object) []];
}

/* ─────────── Écriture ─────────── */

/** Les pages du recueil de « de » à « à » (dans l'ordre du recueil, quel que soit le sens choisi) */
function rcdp_range(PDO $pdo, int $rid, int $from, int $to): array
{
    $pages = rcdp_recueil_pages($pdo, $rid);
    $pos = array_flip(array_column($pages, 'id'));
    if (!isset($pos[$from]) || !isset($pos[$to])) { throw new LcndaBadInput('Choisis la première et la dernière page dans ce recueil.'); }
    [$a, $b] = $pos[$from] <= $pos[$to] ? [$pos[$from], $pos[$to]] : [$pos[$to], $pos[$from]];
    return array_slice($pages, $a, $b - $a + 1);
}

/** Les numéros de page du dépouillement pour $n pages, à partir de $start (une page qui existe : on suit l'ordre des pages ; sinon un nombre) */
function rcdp_sequence(array $existing, string $start, int $n): array
{
    $start = trim($start);
    $maxNum = static function (array $list): int { $m = 0; foreach ($list as $x) { if (preg_match('/^\d+$/', (string) $x)) { $m = max($m, (int) $x); } } return $m; };
    $out = [];
    $i = array_search($start, $existing, true);
    if ($start !== '' && $i !== false) {
        $out = array_slice($existing, (int) $i, $n);
        $next = max($maxNum($existing), $maxNum($out)) + 1;
        while (count($out) < $n) { $out[] = (string) $next++; }
        return array_map('strval', $out);
    }
    if (!preg_match('/^\d{1,6}$/', $start)) { throw new LcndaBadInput('La première page dans le dépouillement : un nombre, ou une page qui existe déjà dans ce dépouillement.'); }
    for ($k = 0; $k < $n; $k++) { $out[] = (string) ((int) $start + $k); }
    return $out;
}

/** Relie des pages du recueil à un dépouillement ; renvoie de quoi tout défaire (↶ Annuler) */
function rcdp_do_link(PDO $pdo, int $rid, array $range, int $did, string $start, bool $photos): array
{
    rcdp_ensure($pdo);
    $d = rcdp_digest_row($pdo, $did);
    if (!$d) { throw new LcndaBadInput('Dépouillement introuvable.'); }
    if (count($range) > 5000) { throw new LcndaBadInput('Trop de pages d’un coup.'); }
    $seq = rcdp_sequence(rcdp_digest_pages($pdo, $did), $start, count($range));
    $undo = ['archive_digest_id' => $did, 'maps_added' => [], 'maps_replaced' => [], 'media_added' => [], 'media_updated' => [], 'pages_added' => [], 'digest_created' => 0];
    $sel = $pdo->prepare('SELECT id, digest_page FROM recueil_digest_pages WHERE page_id=? AND archive_digest_id=?');
    $ins = $pdo->prepare('INSERT INTO recueil_digest_pages(recueil_id, page_id, archive_digest_id, digest_page) VALUES(?,?,?,?)');
    $upd = $pdo->prepare('UPDATE recueil_digest_pages SET digest_page=? WHERE id=?');
    $imgs = $pdo->prepare("SELECT DISTINCT media_id FROM recueil_images WHERE page_id=? ORDER BY role='page' DESC, id");
    $mSel = $pdo->prepare('SELECT id, page_number FROM archive_digest_media WHERE archive_digest_id=? AND media_id=?');
    $mIns = $pdo->prepare('INSERT INTO archive_digest_media(archive_digest_id, media_id, page_number) VALUES(?,?,?)');
    $mUpd = $pdo->prepare('UPDATE archive_digest_media SET page_number=? WHERE id=?');
    $pageNums = [];
    foreach ($range as $k => $p) {
        $dp = $seq[$k]; $pageNums[] = $dp;
        $sel->execute([$p['id'], $did]); $old = $sel->fetch(PDO::FETCH_ASSOC); $sel->closeCursor();
        if ($old) { if ((string) $old['digest_page'] !== $dp) { $upd->execute([$dp, $old['id']]); $undo['maps_replaced'][] = ['id' => (int) $old['id'], 'old' => (string) $old['digest_page']]; } }
        else { $ins->execute([$rid, $p['id'], $did, $dp]); $undo['maps_added'][] = (int) $pdo->lastInsertId(); }
        if (!$photos) { continue; }
        $imgs->execute([$p['id']]); $mids = array_map('intval', $imgs->fetchAll(PDO::FETCH_COLUMN));
        foreach ($mids as $mid) { // 🖼 relier, jamais recopier : la même photo (media_id)
            $mSel->execute([$did, $mid]); $m = $mSel->fetch(PDO::FETCH_ASSOC); $mSel->closeCursor();
            if (!$m) { $mIns->execute([$did, $mid, $dp]); $undo['media_added'][] = (int) $pdo->lastInsertId(); }
            elseif (trim((string) $m['page_number']) === '') { $mUpd->execute([$dp, $m['id']]); $undo['media_updated'][] = (int) $m['id']; }
        }
    }
    // les pages du dépouillement qui n'existaient pas encore (« à faire »), rangées comme Listes › Dépouillements les range
    $pages = json_decode((string) ($d['pages_json'] ?? '[]'), true); if (!is_array($pages)) { $pages = []; }
    $have = []; foreach ($pages as $p) { if (is_array($p)) { $have[(string) ($p['number'] ?? '')] = true; } }
    foreach (array_unique($pageNums) as $n) {
        if (isset($have[$n])) { continue; }
        $pages[] = ['number' => $n, 'status' => 'todo', 'content_type' => 'acts', 'act_from' => '', 'act_to' => '', 'note' => ''];
        $undo['pages_added'][] = $n;
    }
    if ($undo['pages_added']) {
        usort($pages, static fn($a, $b) => strnatcasecmp((string) ($a['number'] ?? ''), (string) ($b['number'] ?? '')));
        $pdo->prepare('UPDATE archive_digest_entries SET pages_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode(array_values($pages), JSON_UNESCAPED_UNICODE), $did]);
    } else {
        $pdo->prepare('UPDATE archive_digest_entries SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$did]);
    }
    $first = $range[0]; $last = $range[count($range) - 1];
    log_change($pdo, 'archive_digest', $did, 'update', 'Relié au recueil n° ' . $rid . ' : vues ' . $first['num'] . '–' . $last['num'] . ' → pages ' . $seq[0] . '–' . $seq[count($seq) - 1], null, ['recueil_id' => $rid, 'pages' => count($range)]);
    return ['archive_digest_id' => $did, 'digest_from' => $seq[0], 'digest_to' => $seq[count($seq) - 1], 'from_num' => $first['num'], 'to_num' => $last['num'],
        'pages' => count($range), 'photos' => count($undo['media_added']) + count($undo['media_updated']), 'undo' => $undo];
}

function rcdp_check_recueil(PDO $pdo, array $data): int
{
    $rid = safe_int($data['recueil_id'] ?? 0);
    $s = $pdo->prepare('SELECT 1 FROM recueils WHERE id=?'); $s->execute([$rid]);
    if ($rid <= 0 || !$s->fetchColumn()) { throw new LcndaBadInput('Recueil introuvable.'); }
    return $rid;
}

/** « 📑 Dépouiller ces pages… » : un nouveau dépouillement (commune, service, cote venant du recueil), ou ajouter à un dépouillement */
function rcdp_create(PDO $pdo, array $data): array
{
    $rid = rcdp_check_recueil($pdo, $data);
    $range = rcdp_range($pdo, $rid, safe_int($data['from_page_id'] ?? 0), safe_int($data['to_page_id'] ?? 0));
    $start = mb_substr(safe_text($data['start_page'] ?? ''), 0, 40);
    if (($data['mode'] ?? 'new') === 'add') {
        $did = safe_int($data['archive_digest_id'] ?? 0);
        if (!rcdp_digest_row($pdo, $did)) { throw new LcndaBadInput('Choisis le dépouillement auquel ajouter ces pages.'); }
        return rcdp_do_link($pdo, $rid, $range, $did, $start !== '' ? $start : (string) $range[0]['num'], true) + ['created' => false];
    }
    $s = $pdo->prepare('SELECT * FROM recueils WHERE id=?'); $s->execute([$rid]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: [];
    $types = archive_digest_record_types();
    $type = safe_text($data['record_type'] ?? 'autre'); if (!isset($types[$type])) { $type = 'autre'; }
    $service = '';
    if (!empty($r['archive_service_id']) && function_exists('archive_service_row') && ($svc = archive_service_row($pdo, (int) $r['archive_service_id']))) { $service = (string) ($svc['name'] ?: $svc['short_name']); }
    $city = trim((string) ($r['place_text'] ?? ''));
    $placeId = 0;
    if ($city !== '') { $q = $pdo->prepare('SELECT id FROM places WHERE name=? COLLATE NOCASE ORDER BY id LIMIT 1'); $q->execute([$city]); $placeId = (int) $q->fetchColumn(); }
    $ref = trim((string) ($r['reference'] ?? '')) ?: trim((string) ($r['fonds'] ?? ''));
    $res = save_archive_digest($pdo, ['place_id' => $placeId ?: '', 'city_name' => $city, 'archive_service' => $service, 'archive_reference' => $ref,
        'year_text' => mb_substr(safe_text($data['year_text'] ?? ($r['date_text'] ?? '')), 0, 80), 'record_type' => $type, 'status' => 'todo',
        'notes' => 'Depuis le recueil « ' . (string) ($r['title'] ?? '') . ' »', 'pages_json' => '[]']);
    $did = (int) $res['id'];
    $out = rcdp_do_link($pdo, $rid, $range, $did, $start !== '' ? $start : (string) $range[0]['num'], true);
    $out['undo']['digest_created'] = $did;
    return $out + ['created' => true];
}

/** « 🔗 Relier un dépouillement existant… » */
function rcdp_link_action(PDO $pdo, array $data): array
{
    $rid = rcdp_check_recueil($pdo, $data);
    $range = rcdp_range($pdo, $rid, safe_int($data['from_page_id'] ?? 0), safe_int($data['to_page_id'] ?? 0));
    $did = safe_int($data['archive_digest_id'] ?? 0);
    if (!rcdp_digest_row($pdo, $did)) { throw new LcndaBadInput('Choisis le dépouillement à relier.'); }
    $start = mb_substr(safe_text($data['start_page'] ?? ''), 0, 40);
    if ($start === '') { $ex = rcdp_digest_pages($pdo, $did); $start = $ex[0] ?? (string) $range[0]['num']; }
    return rcdp_do_link($pdo, $rid, $range, $did, $start, !isset($data['photos']) || !empty($data['photos'])) + ['created' => false];
}

/** ↶ Annuler une création ou un lien : seulement ce qui a été ajouté (ce qu'on a saisi depuis reste) */
function rcdp_undo(PDO $pdo, array $data): array
{
    $u = is_array($data['undo'] ?? null) ? $data['undo'] : [];
    $did = safe_int($u['archive_digest_id'] ?? 0);
    if (!$did || !rcdp_has($pdo)) { throw new LcndaBadInput('Rien à annuler.'); }
    $ints = static fn($k) => array_values(array_filter(array_map('intval', is_array($u[$k] ?? null) ? $u[$k] : []), static fn($x) => $x > 0));
    $del = $pdo->prepare('DELETE FROM recueil_digest_pages WHERE id=? AND archive_digest_id=?');
    foreach ($ints('maps_added') as $id) { $del->execute([$id, $did]); }
    $put = $pdo->prepare('UPDATE recueil_digest_pages SET digest_page=? WHERE id=? AND archive_digest_id=?');
    foreach ((is_array($u['maps_replaced'] ?? null) ? $u['maps_replaced'] : []) as $x) { if (is_array($x)) { $put->execute([mb_substr(safe_text($x['old'] ?? ''), 0, 40), safe_int($x['id'] ?? 0), $did]); } }
    $mDel = $pdo->prepare('DELETE FROM archive_digest_media WHERE id=? AND archive_digest_id=?');
    foreach ($ints('media_added') as $id) { $mDel->execute([$id, $did]); }
    $mUpd = $pdo->prepare("UPDATE archive_digest_media SET page_number='' WHERE id=? AND archive_digest_id=?");
    foreach ($ints('media_updated') as $id) { $mUpd->execute([$id, $did]); }
    $d = rcdp_digest_row($pdo, $did);
    if (!$d) { return ['undone' => true]; }
    $count = static function (string $t) use ($pdo, $did): int { $s = $pdo->prepare("SELECT COUNT(*) FROM $t WHERE archive_digest_id=?"); $s->execute([$did]); return (int) $s->fetchColumn(); };
    // un dépouillement créé ici, où rien n'a encore été saisi : il repart
    if (safe_int($u['digest_created'] ?? 0) === $did && !$count('archive_digest_people') && !$count('archive_digest_transcription_lines') && !$count('archive_digest_media')) {
        delete_archive_digest($pdo, ['id' => $did]);
        return ['undone' => true, 'deleted' => $did];
    }
    $added = array_map('strval', is_array($u['pages_added'] ?? null) ? $u['pages_added'] : []);
    if ($added) { // les pages ajoutées vides repartent (une page où l'on a déjà saisi reste)
        $used = [];
        foreach (['archive_digest_media', 'archive_digest_people', 'archive_digest_transcription_lines'] as $t) { $s = $pdo->prepare("SELECT DISTINCT trim(COALESCE(page_number,'')) FROM $t WHERE archive_digest_id=?"); $s->execute([$did]); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $n) { $used[(string) $n] = true; } }
        $s = $pdo->prepare('SELECT DISTINCT digest_page FROM recueil_digest_pages WHERE archive_digest_id=?'); $s->execute([$did]); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $n) { $used[(string) $n] = true; }
        $pages = json_decode((string) $d['pages_json'], true) ?: [];
        $pages = array_values(array_filter($pages, static fn($p) => !(is_array($p) && in_array((string) ($p['number'] ?? ''), $added, true) && !isset($used[(string) $p['number']]) && ($p['status'] ?? 'todo') === 'todo' && trim((string) ($p['note'] ?? '')) === '')));
        $pdo->prepare('UPDATE archive_digest_entries SET pages_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode($pages, JSON_UNESCAPED_UNICODE), $did]);
    }
    log_change($pdo, 'archive_digest', $did, 'update', 'Lien avec un recueil annulé', null, null);
    return ['undone' => true];
}

/** Délier (tout le lien entre ce recueil et ce dépouillement, ou certaines pages) ; les photos restent dans le dépouillement */
function rcdp_unlink(PDO $pdo, array $data): array
{
    $rid = rcdp_check_recueil($pdo, $data);
    $did = safe_int($data['archive_digest_id'] ?? 0);
    if (!$did || !rcdp_has($pdo)) { return ['rows' => []]; }
    $ids = array_values(array_filter(array_map('intval', is_array($data['page_ids'] ?? null) ? $data['page_ids'] : []), static fn($x) => $x > 0));
    $where = 'recueil_id=? AND archive_digest_id=?' . ($ids ? ' AND page_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')' : '');
    $s = $pdo->prepare("SELECT recueil_id, page_id, archive_digest_id, digest_page FROM recueil_digest_pages WHERE $where"); $s->execute([$rid, $did, ...$ids]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $pdo->prepare("DELETE FROM recueil_digest_pages WHERE $where")->execute([$rid, $did, ...$ids]);
    if ($rows) { log_change($pdo, 'archive_digest', $did, 'update', 'Délié du recueil n° ' . $rid . ' (' . count($rows) . ' pages)', ['rows' => $rows], null); }
    return ['rows' => array_map(static fn($r) => ['recueil_id' => (int) $r['recueil_id'], 'page_id' => (int) $r['page_id'], 'archive_digest_id' => (int) $r['archive_digest_id'], 'digest_page' => (string) $r['digest_page']], $rows)];
}

/** ↶ Annuler « Délier » : les mêmes lignes */
function rcdp_restore(PDO $pdo, array $data): array
{
    rcdp_ensure($pdo);
    $n = 0;
    $chk = $pdo->prepare('SELECT 1 FROM recueil_pages p JOIN archive_digest_entries d ON d.id=? WHERE p.id=? AND p.recueil_id=?');
    $ins = $pdo->prepare('INSERT OR IGNORE INTO recueil_digest_pages(recueil_id, page_id, archive_digest_id, digest_page) VALUES(?,?,?,?)');
    foreach (array_slice(is_array($data['rows'] ?? null) ? $data['rows'] : [], 0, 5000) as $r) {
        if (!is_array($r)) { continue; }
        $rid = safe_int($r['recueil_id'] ?? 0); $pid = safe_int($r['page_id'] ?? 0); $did = safe_int($r['archive_digest_id'] ?? 0);
        $chk->execute([$did, $pid, $rid]); $ok = $chk->fetchColumn(); $chk->closeCursor();
        if (!$ok) { continue; }
        $ins->execute([$rid, $pid, $did, mb_substr(safe_text($r['digest_page'] ?? ''), 0, 40)]); $n += $ins->rowCount();
    }
    return ['restored' => $n];
}

/* ─────────── Les à-côtés : la transcription partagée, les cartes des recueils, la recherche ─────────── */

/** Une page du recueil : sa transcription et le média de sa meilleure photo (montrée la première dans le dépouillement) */
function rcdp_page_info(PDO $pdo, int $pid): array
{
    $s = $pdo->prepare('SELECT p.transcription, i.media_id FROM recueil_pages p LEFT JOIN recueil_images i ON i.id=p.best_image_id WHERE p.id=?');
    $s->execute([$pid]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: [];
    $s->closeCursor();
    return ['transcription' => (string) ($r['transcription'] ?? ''), 'best_media_id' => isset($r['media_id']) ? (int) $r['media_id'] : 0];
}

/** Le lien d'une page du recueil avec un dépouillement (il doit exister) */
function rcdp_map_row(PDO $pdo, int $pid, int $did): array
{
    if ($pid <= 0 || $did <= 0 || !rcdp_has($pdo)) { throw new LcndaBadInput('Cette page n’est pas reliée à ce dépouillement.'); }
    $s = $pdo->prepare('SELECT * FROM recueil_digest_pages WHERE page_id=? AND archive_digest_id=?'); $s->execute([$pid, $did]);
    $m = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$m) { throw new LcndaBadInput('Cette page n’est pas reliée à ce dépouillement.'); }
    return $m;
}

/** les lignes du dépouillement sur une page (tout, pour pouvoir les remettre) */
function rcdp_tx_lines(PDO $pdo, int $did, string $dp): array
{
    $s = $pdo->prepare("SELECT media_id, line_number, content, zone_json FROM archive_digest_transcription_lines WHERE archive_digest_id=? AND trim(COALESCE(page_number,''))=? ORDER BY line_number, id");
    $s->execute([$did, $dp]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return $rows;
}

function rcdp_tx_put_lines(PDO $pdo, int $did, string $dp, array $rows): void
{
    $pdo->prepare("DELETE FROM archive_digest_transcription_lines WHERE archive_digest_id=? AND trim(COALESCE(page_number,''))=?")->execute([$did, $dp]);
    $ins = $pdo->prepare('INSERT INTO archive_digest_transcription_lines(archive_digest_id, media_id, page_number, line_number, content, zone_json) VALUES(?,?,?,?,?,?)');
    $okMedia = $pdo->prepare('SELECT 1 FROM archive_digest_media WHERE archive_digest_id=? AND media_id=?');
    foreach (array_slice($rows, 0, 5000) as $i => $r) {
        if (!is_array($r)) { continue; }
        $content = mb_substr((string) ($r['content'] ?? ''), 0, 20000); if (trim($content) === '') { continue; }
        $mid = safe_int($r['media_id'] ?? 0) ?: null;
        if ($mid) { $okMedia->execute([$did, $mid]); if (!$okMedia->fetchColumn()) { $mid = null; } $okMedia->closeCursor(); }
        $ins->execute([$did, $mid, $dp, max(0, safe_int($r['line_number'] ?? ($i + 1))), $content, (string) ($r['zone_json'] ?? '')]);
    }
}

/** ✍️ Une seule transcription : garder celle du recueil (elle devient les lignes du dépouillement) ou celle du dépouillement
 *  (elle devient le texte de la page du recueil). Ce qui est remplacé revient avec ↶ Annuler. */
function rcdp_tx(PDO $pdo, array $data): array
{
    $pid = safe_int($data['page_id'] ?? 0); $did = safe_int($data['archive_digest_id'] ?? 0);
    $m = rcdp_map_row($pdo, $pid, $did); $dp = (string) $m['digest_page'];
    $keep = (string) ($data['keep'] ?? '');
    if (!in_array($keep, ['recueil', 'digest'], true)) { throw new LcndaBadInput('Choisis la transcription à garder.'); }
    $info = rcdp_page_info($pdo, $pid); $old = rcdp_tx_lines($pdo, $did, $dp);
    if ($keep === 'recueil' ? trim($info['transcription']) === '' : !$old) { throw new LcndaBadInput('Cette transcription est vide : rien à garder.'); }
    $undo = ['page_id' => $pid, 'archive_digest_id' => $did, 'keep' => $keep, 'transcription' => $info['transcription'], 'lines' => $old];
    if ($keep === 'recueil') {
        $rows = []; $n = 0;
        foreach (preg_split('/\R/u', $info['transcription']) ?: [] as $l) { if (trim($l) !== '') { $rows[] = ['line_number' => ++$n, 'content' => rtrim($l)]; } }
        rcdp_tx_put_lines($pdo, $did, $dp, $rows);
        log_change($pdo, 'archive_digest', $did, 'update', 'Transcription de la page ' . $dp . ' reprise du recueil', ['lines' => count($old)], ['lines' => count($rows)]);
    } else {
        $text = implode("\n", array_map(static fn($r) => (string) $r['content'], $old));
        $pdo->prepare('UPDATE recueil_pages SET transcription=? WHERE id=?')->execute([mb_substr($text, 0, 200000), $pid]);
        if (function_exists('recueil_touch')) { recueil_touch($pdo, (int) $m['recueil_id']); }
    }
    return ['undo' => $undo, 'digest_page' => $dp];
}

/** ↶ Annuler rcdp_tx : le texte et les lignes d'avant */
function rcdp_tx_undo(PDO $pdo, array $data): array
{
    $u = is_array($data['undo'] ?? null) ? $data['undo'] : [];
    $pid = safe_int($u['page_id'] ?? 0); $did = safe_int($u['archive_digest_id'] ?? 0);
    $m = rcdp_map_row($pdo, $pid, $did);
    if (($u['keep'] ?? '') === 'recueil') { rcdp_tx_put_lines($pdo, $did, (string) $m['digest_page'], is_array($u['lines'] ?? null) ? $u['lines'] : []); }
    else { $pdo->prepare('UPDATE recueil_pages SET transcription=? WHERE id=?')->execute([mb_substr((string) ($u['transcription'] ?? ''), 0, 200000), $pid]); }
    return ['undone' => true];
}

/** Listes › Recueils : pour chaque recueil relié, la part dépouillée et la mini-bande [[sorte, nombre de pages]]
 *  (sorte : 0…n = le n-ième dépouillement, -1 = pas encore, -2 = page absente) */
function rcdp_rcards(PDO $pdo): array
{
    if (!rcdp_has($pdo)) { return ['recueils' => (object) []]; }
    $rids = array_map('intval', $pdo->query('SELECT DISTINCT m.recueil_id FROM recueil_digest_pages m JOIN archive_digest_entries d ON d.id=m.archive_digest_id')->fetchAll(PDO::FETCH_COLUMN));
    $hasAbsent = in_array('absent', array_column($pdo->query('PRAGMA table_info(recueil_pages)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $pg = $pdo->prepare('SELECT id, ' . ($hasAbsent ? "absent" : "'' AS absent") . ' FROM recueil_pages WHERE recueil_id=? ORDER BY position, id');
    $mp = $pdo->prepare('SELECT m.page_id, m.archive_digest_id FROM recueil_digest_pages m JOIN archive_digest_entries d ON d.id=m.archive_digest_id WHERE m.recueil_id=? ORDER BY m.archive_digest_id');
    $out = [];
    foreach ($rids as $rid) {
        if (!rcdp_recueil_row($pdo, $rid)) { continue; }
        $pg->execute([$rid]); $pages = $pg->fetchAll(PDO::FETCH_ASSOC);
        $mp->execute([$rid]); $cov = []; $order = [];
        foreach ($mp->fetchAll(PDO::FETCH_ASSOC) as $m) { $d = (int) $m['archive_digest_id']; $order[$d] ??= count($order); $cov[(int) $m['page_id']] ??= $order[$d]; }
        $segs = []; $done = 0; $live = 0;
        foreach ($pages as $p) {
            $absent = (string) $p['absent'] !== '' && (string) $p['absent'] !== 'blanche';
            $k = $cov[(int) $p['id']] ?? ($absent ? -2 : -1);
            if ($k >= 0) { $done++; }
            if (!$absent || $k >= 0) { $live++; }
            if ($segs && $segs[count($segs) - 1][0] === $k) { $segs[count($segs) - 1][1]++; } else { $segs[] = [$k, 1]; }
        }
        $out[(string) $rid] = ['pct' => $live ? min(100, (int) round($done / $live * 100)) : 0, 'segs' => $segs, 'digests' => count($order)];
    }
    return ['recueils' => $out ?: (object) []];
}

function rcdp_fold(string $s): string
{
    $s = function_exists('ascii_fold') ? ascii_fold($s) : (string) (iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) ?: $s);
    return trim((string) preg_replace('/\s+/', ' ', strtolower($s)));
}

/** 🔎 Chercher un nom dans un recueil trouve aussi les personnes relevées dans ses dépouillements (avec la page du recueil).
 *  En consultation, une fiche cachée (confidentielle ou vivante) n'est ni montrée ni trouvée. */
function rcdp_search(PDO $pdo, int $rid, string $q): array
{
    $q = rcdp_fold(mb_substr($q, 0, 80));
    if ($rid <= 0 || mb_strlen($q) < 2 || !rcdp_has($pdo) || !rcdp_recueil_row($pdo, $rid)) { return ['hits' => []]; }
    $pages = array_column(rcdp_recueil_pages($pdo, $rid), null, 'id');
    $s = $pdo->prepare("SELECT a.id, a.first_name, a.last_name, a.age_text, a.occupation, a.person_id, a.archive_digest_id, m.page_id, m.digest_page,
            p.first_name AS p_first, p.last_name AS p_last, p.is_private AS p_private, p.living_status AS p_living, d.record_type, d.year_text
        FROM recueil_digest_pages m JOIN archive_digest_entries d ON d.id=m.archive_digest_id
        JOIN archive_digest_people a ON a.archive_digest_id=m.archive_digest_id AND trim(COALESCE(a.page_number,''))=m.digest_page
        LEFT JOIN persons p ON p.id=a.person_id WHERE m.recueil_id=? ORDER BY a.last_name COLLATE NOCASE, a.first_name COLLATE NOCASE, a.id");
    $s->execute([$rid]);
    $hits = []; $words = array_filter(explode(' ', $q));
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $x) {
        if (rcdp_person_hidden($x) || !isset($pages[(int) $x['page_id']])) { continue; }
        $hay = rcdp_fold($x['first_name'] . ' ' . $x['last_name'] . ' ' . ($x['p_first'] ?? '') . ' ' . ($x['p_last'] ?? '') . ' ' . $x['occupation']);
        foreach ($words as $w) { if (!str_contains($hay, $w)) { continue 2; } }
        $o = rcdp_person_out($x); $p = $pages[(int) $x['page_id']];
        $hits[] = ['name' => $o['name'], 'age' => $o['age'], 'person_id' => $o['person_id'], 'digest_id' => (int) $x['archive_digest_id'], 'title' => rcdp_digest_title($x),
            'digest_page' => (string) $x['digest_page'], 'page_id' => $p['id'], 'num' => $p['num'], 'label' => $p['label']];
        if (count($hits) >= 40) { break; }
    }
    return ['hits' => $hits];
}

/* ─────────── Côte à côte, fiches peut-être connues, foyers sur deux pages, cote partagée, fiche du village ─────────── */

/** 👤 « Jean MAZAUD ? peut-être ta fiche » : une personne relevée sans fiche, dont le nom ressemble à une fiche. Rien ne se relie tout seul.
 *  En consultation (ou invité) : aucune suggestion (on n'y relie rien, et une fiche cachée ne doit pas se deviner). */
function rcdp_maybe(PDO $pdo, array $x): array
{
    if (rcdp_kiosk() || !empty($x['person_id'])) { return []; }
    $last = trim((string) ($x['last_name'] ?? '')); $first = rcdp_fold((string) ($x['first_name'] ?? ''));
    if ($last === '' || $first === '') { return []; }
    $s = $pdo->prepare('SELECT id, first_name, last_name FROM persons WHERE last_name=? COLLATE NOCASE ORDER BY id LIMIT 60'); $s->execute([$last]);
    $out = [];
    $f1 = explode(' ', $first)[0];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) {
        $pf = rcdp_fold((string) $p['first_name']); if ($pf === '') { continue; }
        if ($pf === $first || explode(' ', $pf)[0] === $f1) { $out[] = ['person_id' => (int) $p['id'], 'name' => trim($p['first_name'] . ' ' . $p['last_name'])]; }
        if (count($out) >= 2) { break; }
    }
    return $out;
}

/** ✓ « C'est sa fiche » : relier une personne relevée à une fiche (choisi par l'utilisateur) ; person_id 0 = délier (↶ Annuler) */
function rcdp_person_link(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0); $pid = safe_int($data['person_id'] ?? 0);
    $s = $pdo->prepare('SELECT id, archive_digest_id, person_id FROM archive_digest_people WHERE id=?'); $s->execute([$id]);
    $row = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$row) { throw new LcndaBadInput('Personne relevée introuvable.'); }
    if ($pid) { $c = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $c->execute([$pid]); $ok = $c->fetchColumn(); $c->closeCursor(); if (!$ok) { throw new LcndaBadInput('Fiche introuvable.'); } }
    $pdo->prepare('UPDATE archive_digest_people SET person_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$pid ?: null, $id]);
    log_change($pdo, 'archive_digest', (int) $row['archive_digest_id'], 'update-member', $pid ? 'Personne relevée reliée à une fiche' : 'Personne relevée déliée de sa fiche', ['person_id' => $row['person_id']], ['person_id' => $pid ?: null]);
    // ❝ la citation du dépouillement sur la fiche (« Recensement 1921, Vulaines, cote…, vue 12 ») : ↶ Annuler la retire (rcdp_cite_undo)
    $cite = ['links' => [], 'sources' => []];
    if ($pid && empty($data['no_cite'])) {
        require_once __DIR__ . '/recueil_depouillement2.php';
        $s = $pdo->prepare('SELECT * FROM archive_digest_people WHERE id=?'); $s->execute([$id]); $x = $s->fetch(PDO::FETCH_ASSOC) ?: []; $s->closeCursor();
        $d = rcdp_digest_row($pdo, (int) $row['archive_digest_id']);
        if ($d && $x && ($r = rcdp2_cite_one($pdo, $d, $x, rcdp2_vues($pdo, (int) $d['id'])))) { $cite['links'][] = $r[0]; if ($r[1]) { $cite['sources'][] = $r[1]; } }
    }
    return ['id' => $id, 'old_person_id' => (int) ($row['person_id'] ?? 0), 'cite' => $cite];
}

/** 🏠 les pages d'un dépouillement où le même foyer (household_uid) a des personnes : un foyer qui continue sur la page suivante reste un foyer */
function rcdp_household_pages(PDO $pdo, int $did, string $uid, string $here): array
{
    if ($uid === '') { return []; }
    $s = $pdo->prepare("SELECT DISTINCT trim(COALESCE(page_number,'')) FROM archive_digest_people WHERE archive_digest_id=? AND household_uid=?"); $s->execute([$did, $uid]);
    $pages = array_values(array_filter(array_map('strval', $s->fetchAll(PDO::FETCH_COLUMN)), static fn($n) => $n !== '' && $n !== $here));
    usort($pages, 'strnatcasecmp');
    return $pages;
}

/** 🏠 le dernier foyer de la page d'avant (pour « suite du foyer n° 12 ») */
function rcdp_prev_household(PDO $pdo, int $did, string $dp): ?array
{
    $seq = rcdp_digest_pages($pdo, $did); $i = array_search($dp, $seq, true);
    if ($i === false || $i === 0) { return null; }
    $prev = $seq[$i - 1];
    $s = $pdo->prepare("SELECT household_key, household_uid, address FROM archive_digest_people WHERE archive_digest_id=? AND trim(COALESCE(page_number,''))=? AND (trim(COALESCE(household_key,''))<>'' OR trim(COALESCE(household_uid,''))<>'') ORDER BY id DESC LIMIT 1");
    try { $s->execute([$did, $prev]); } catch (Throwable $_) { return null; }
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { return null; }
    return ['page' => $prev, 'key' => trim((string) $r['household_key']), 'uid' => (string) ($r['household_uid'] ?? ''), 'address' => rcdp_kiosk() ? '' : trim((string) ($r['address'] ?? ''))];
}

/** ⇆ Côte à côte : une page du dépouillement, la page du recueil reliée (sa meilleure photo), les personnes relevées, les pages voisines des deux côtés */
function rcdp_sbs(PDO $pdo, int $did, string $page): array
{
    $d = db_table_exists($pdo, 'archive_digest_entries') ? rcdp_digest_row($pdo, $did) : null;
    if (!$d) { throw new LcndaBadInput('Dépouillement introuvable.'); }
    $seq = rcdp_digest_pages($pdo, $did); $page = trim($page);
    if ($page === '' || !in_array($page, $seq, true)) { $page = $seq[0] ?? '1'; }
    $i = array_search($page, $seq, true);
    $out = ['digest' => ['id' => $did, 'title' => rcdp_digest_title($d)], 'page' => $page, 'prev' => $i !== false && $i > 0 ? $seq[$i - 1] : '', 'next' => $i !== false && $i < count($seq) - 1 ? $seq[$i + 1] : '',
        'recueil' => null, 'people' => [], 'prev_household' => rcdp_prev_household($pdo, $did, $page)];
    if (rcdp_has($pdo)) {
        $s = $pdo->prepare('SELECT recueil_id, page_id FROM recueil_digest_pages WHERE archive_digest_id=? AND digest_page=? ORDER BY id'); $s->execute([$did, $page]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) {
            $rid = (int) $m['recueil_id']; $r = rcdp_recueil_row($pdo, $rid); if (!$r) { continue; }
            $pages = rcdp_recueil_pages($pdo, $rid); $k = array_search((int) $m['page_id'], array_column($pages, 'id'), true); if ($k === false) { continue; }
            $info = rcdp_page_info($pdo, (int) $m['page_id']);
            $img = $pdo->prepare('SELECT m.id, m.filename, m.thumbnail, m.title FROM recueil_images i JOIN media m ON m.id=i.media_id WHERE i.page_id=? ORDER BY (m.id=?) DESC, i.position, i.id LIMIT 1');
            $img->execute([(int) $m['page_id'], $info['best_media_id']]); $im = $img->fetch(PDO::FETCH_ASSOC) ?: null; $img->closeCursor();
            $near = static function (int $j) use ($pdo, $pages, $did): ?array {
                if (!isset($pages[$j])) { return null; }
                $q = $pdo->prepare('SELECT digest_page FROM recueil_digest_pages WHERE page_id=? AND archive_digest_id=?'); $q->execute([$pages[$j]['id'], $did]); $dp = $q->fetchColumn(); $q->closeCursor();
                return ['page_id' => $pages[$j]['id'], 'num' => $pages[$j]['num'], 'label' => $pages[$j]['label'], 'digest_page' => $dp === false ? '' : (string) $dp];
            };
            $out['recueil'] = ['id' => $rid, 'title' => (string) $r['title'], 'page_id' => (int) $m['page_id'], 'num' => $pages[$k]['num'], 'label' => $pages[$k]['label'],
                'image' => $im ? ['id' => (int) $im['id'], 'filename' => (string) $im['filename'], 'thumbnail' => (string) ($im['thumbnail'] ?? ''), 'title' => (string) ($im['title'] ?? '')] : null,
                'before' => $near($k - 1), 'after' => $near($k + 1)];
            break;
        }
    }
    $hasUid = in_array('household_uid', array_column($pdo->query('PRAGMA table_info(archive_digest_people)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $ppl = $pdo->prepare("SELECT a.*, " . ($hasUid ? '' : "'' AS household_uid, ") . "p.first_name AS p_first, p.last_name AS p_last, p.is_private AS p_private, p.living_status AS p_living
        FROM archive_digest_people a LEFT JOIN persons p ON p.id=a.person_id WHERE a.archive_digest_id=? AND trim(COALESCE(a.page_number,''))=? ORDER BY a.id");
    $ppl->execute([$did, $page]);
    $out['people'] = array_map(static fn($x) => rcdp_person_out($x) + ['maybe' => rcdp_maybe($pdo, $x), 'household_pages' => rcdp_household_pages($pdo, $did, (string) $x['household_uid'], $page)], $ppl->fetchAll(PDO::FETCH_ASSOC));
    return $out;
}

/** 🏛 la cote et le service d'archives du recueil, et les dépouillements reliés qui en ont d'autres */
function rcdp_ref_of(PDO $pdo, array $r): array
{
    $service = '';
    if (!empty($r['archive_service_id']) && function_exists('archive_service_row')) { try { $svc = archive_service_row($pdo, (int) $r['archive_service_id']); $service = $svc ? (string) ($svc['name'] ?: $svc['short_name']) : ''; } catch (Throwable $_) {} }
    return ['reference' => trim((string) ($r['reference'] ?? '')) ?: trim((string) ($r['fonds'] ?? '')), 'service' => $service];
}
function rcdp_refdiff(PDO $pdo, int $rid): array
{
    $r = rcdp_has($pdo) ? rcdp_recueil_row($pdo, $rid) : null;
    if (!$r) { return ['reference' => '', 'service' => '', 'digests' => []]; }
    $ref = rcdp_ref_of($pdo, $r);
    $s = $pdo->prepare('SELECT d.* FROM archive_digest_entries d WHERE d.id IN (SELECT DISTINCT archive_digest_id FROM recueil_digest_pages WHERE recueil_id=?) ORDER BY d.id'); $s->execute([$rid]);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $d) {
        $dr = trim((string) ($d['archive_reference'] ?? '')); $ds = trim((string) ($d['archive_service'] ?? ''));
        if (($ref['reference'] !== '' && $dr !== $ref['reference']) || ($ref['service'] !== '' && $ds !== $ref['service'])) {
            $out[] = ['id' => (int) $d['id'], 'title' => rcdp_digest_title($d), 'archive_reference' => $dr, 'archive_service' => $ds];
        }
    }
    return $ref + ['digests' => $out];
}

/** 🏛 mettre la cote (et/ou le service) du recueil dans ses dépouillements reliés ; renvoie l'avant, pour ↶ Annuler */
function rcdp_refsync(PDO $pdo, array $data): array
{
    $rid = rcdp_check_recueil($pdo, $data);
    $fields = array_values(array_intersect(is_array($data['fields'] ?? null) ? $data['fields'] : ['reference', 'service'], ['reference', 'service']));
    if (!$fields) { throw new LcndaBadInput('Rien à mettre à jour.'); }
    $diff = rcdp_refdiff($pdo, $rid); $rows = [];
    $u = $pdo->prepare('UPDATE archive_digest_entries SET archive_reference=?, archive_service=?, updated_at=CURRENT_TIMESTAMP WHERE id=?');
    foreach ($diff['digests'] as $d) {
        $nr = in_array('reference', $fields, true) && $diff['reference'] !== '' ? $diff['reference'] : $d['archive_reference'];
        $ns = in_array('service', $fields, true) && $diff['service'] !== '' ? $diff['service'] : $d['archive_service'];
        if ($nr === $d['archive_reference'] && $ns === $d['archive_service']) { continue; }
        $u->execute([$nr, $ns, $d['id']]);
        $rows[] = ['id' => $d['id'], 'archive_reference' => $d['archive_reference'], 'archive_service' => $d['archive_service']];
        log_change($pdo, 'archive_digest', $d['id'], 'update', 'Cote reprise du recueil', ['archive_reference' => $d['archive_reference'], 'archive_service' => $d['archive_service']], ['archive_reference' => $nr, 'archive_service' => $ns]);
    }
    return ['rows' => $rows];
}
function rcdp_refsync_undo(PDO $pdo, array $data): array
{
    $u = $pdo->prepare('UPDATE archive_digest_entries SET archive_reference=?, archive_service=?, updated_at=CURRENT_TIMESTAMP WHERE id=?');
    $n = 0;
    foreach (array_slice(is_array($data['rows'] ?? null) ? $data['rows'] : [], 0, 1000) as $r) {
        if (!is_array($r) || !($id = safe_int($r['id'] ?? 0))) { continue; }
        $u->execute([mb_substr(safe_text($r['archive_reference'] ?? ''), 0, 300), mb_substr(safe_text($r['archive_service'] ?? ''), 0, 300), $id]); $n += $u->rowCount();
    }
    return ['restored' => $n];
}

/** 🏘️ la fiche d'un village : ses recueils (reliés au village, ou conservés sous ce nom, ou reliés à ses dépouillements), ses dépouillements, la part dépouillée */
function rcdp_village(PDO $pdo, string $key, int $placeId, string $name): array
{
    $empty = ['recueils' => [], 'digests' => [], 'pct' => 0, 'pages' => 0];
    if (!db_table_exists($pdo, 'archive_digest_entries')) { return $empty; }
    $name = trim(mb_substr($name, 0, 200));
    $w = []; $args = [];
    if ($placeId > 0) { $w[] = 'place_id=?'; $args[] = $placeId; }
    if ($name !== '') { $w[] = 'city_name=? COLLATE NOCASE'; $args[] = $name; }
    if (!$w) { return $empty; }
    $s = $pdo->prepare('SELECT * FROM archive_digest_entries WHERE ' . implode(' OR ', $w) . ' ORDER BY year_text, id'); $s->execute($args);
    $digests = $s->fetchAll(PDO::FETCH_ASSOC);
    $rids = [];
    if ($key !== '' && db_table_exists($pdo, 'recueil_links')) { $q = $pdo->prepare("SELECT DISTINCT recueil_id FROM recueil_links WHERE entity_type='village' AND entity_key=?"); $q->execute([$key]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $x) { $rids[(int) $x] = true; } }
    if ($name !== '' && db_table_exists($pdo, 'recueils')) { $q = $pdo->prepare('SELECT id FROM recueils WHERE place_text=? COLLATE NOCASE'); $q->execute([$name]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $x) { $rids[(int) $x] = true; } }
    if ($digests && rcdp_has($pdo)) {
        $ids = array_map(static fn($d) => (int) $d['id'], $digests);
        $q = $pdo->prepare('SELECT DISTINCT recueil_id FROM recueil_digest_pages WHERE archive_digest_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')'); $q->execute($ids);
        foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $x) { $rids[(int) $x] = true; }
    }
    $hasAbsent = db_table_exists($pdo, 'recueil_pages') && in_array('absent', array_column($pdo->query('PRAGMA table_info(recueil_pages)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $recs = []; $total = 0; $done = 0;
    foreach (array_keys($rids) as $rid) {
        $r = rcdp_recueil_row($pdo, $rid); if (!$r) { continue; }
        $p = $pdo->prepare('SELECT COUNT(*) FROM recueil_pages WHERE recueil_id=?' . ($hasAbsent ? " AND (absent='' OR absent='blanche')" : '')); $p->execute([$rid]); $n = (int) $p->fetchColumn();
        $c = 0;
        if (rcdp_has($pdo)) { $p = $pdo->prepare('SELECT COUNT(DISTINCT page_id) FROM recueil_digest_pages WHERE recueil_id=?'); $p->execute([$rid]); $c = min($n, (int) $p->fetchColumn()); }
        $total += $n; $done += $c;
        $recs[] = ['id' => $rid, 'title' => (string) $r['title'], 'icon' => (string) ($r['icon'] ?: '📚'), 'pct' => $n ? (int) round($c / $n * 100) : 0];
    }
    usort($recs, static fn($a, $b) => fold_cmp((string) $a['title'], (string) $b['title']));
    return ['recueils' => $recs, 'digests' => array_map(static fn($d) => ['id' => (int) $d['id'], 'title' => rcdp_digest_title($d)], $digests),
        'pct' => $total ? (int) round($done / $total * 100) : 0, 'pages' => $total];
}

/* ─────────── À revoir, années, doublons, chiffres, comparer deux recensements, le relevé à imprimer ─────────── */

/** les personnes relevées sur les pages reliées d'un recueil (une fiche cachée est retirée en consultation) */
function rcdp_recueil_people(PDO $pdo, int $rid): array
{
    if (!rcdp_has($pdo)) { return []; }
    $hasUid = in_array('household_uid', array_column($pdo->query('PRAGMA table_info(archive_digest_people)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $s = $pdo->prepare("SELECT a.*, " . ($hasUid ? '' : "'' AS household_uid, ") . "m.page_id, m.digest_page, d.record_type, d.year_text, p.first_name AS p_first, p.last_name AS p_last, p.is_private AS p_private, p.living_status AS p_living
        FROM recueil_digest_pages m JOIN archive_digest_entries d ON d.id=m.archive_digest_id
        JOIN archive_digest_people a ON a.archive_digest_id=m.archive_digest_id AND trim(COALESCE(a.page_number,''))=m.digest_page
        LEFT JOIN persons p ON p.id=a.person_id WHERE m.recueil_id=? ORDER BY a.archive_digest_id, a.id LIMIT 20000");
    $s->execute([$rid]);
    return array_values(array_filter($s->fetchAll(PDO::FETCH_ASSOC), static fn($x) => !rcdp_person_hidden($x)));
}

/** 🔁 les pages à revoir, des deux côtés : la page du dépouillement « À revoir » ou « Incomplète », la page du recueil « photo à refaire » */
function rcdp_review(PDO $pdo, int $rid, int $did): array
{
    if (!rcdp_has($pdo) || (!$rid && !$did)) { return ['items' => []]; }
    $hasRedo = in_array('redo', array_column($pdo->query('PRAGMA table_info(recueil_pages)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $s = $pdo->prepare('SELECT m.recueil_id, m.page_id, m.archive_digest_id, m.digest_page, ' . ($hasRedo ? 'p.redo' : '0 AS redo') . ' FROM recueil_digest_pages m JOIN recueil_pages p ON p.id=m.page_id WHERE ' . ($rid ? 'm.recueil_id=?' : 'm.archive_digest_id=?'));
    $s->execute([$rid ?: $did]);
    $st = []; $pagesOf = []; $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) {
        $d = (int) $m['archive_digest_id'];
        if (!isset($st[$d])) { $row = rcdp_digest_row($pdo, $d); $st[$d] = ['title' => $row ? rcdp_digest_title($row) : '', 'pages' => []]; foreach ((json_decode((string) ($row['pages_json'] ?? '[]'), true) ?: []) as $pg) { if (is_array($pg)) { $st[$d]['pages'][(string) ($pg['number'] ?? '')] = (string) ($pg['status'] ?? ''); } } }
        $why = [];
        $ps = $st[$d]['pages'][(string) $m['digest_page']] ?? '';
        if ($ps === 'review') { $why[] = 'review'; } elseif ($ps === 'incomplete') { $why[] = 'incomplete'; }
        if ((int) $m['redo']) { $why[] = 'redo'; }
        if (!$why) { continue; }
        $r = (int) $m['recueil_id'];
        if (!array_key_exists($r, $pagesOf)) { $rr = rcdp_recueil_row($pdo, $r); $pagesOf[$r] = $rr ? ['title' => (string) $rr['title'], 'pages' => array_column(rcdp_recueil_pages($pdo, $r), null, 'id')] : null; }
        if (!$pagesOf[$r] || !isset($pagesOf[$r]['pages'][(int) $m['page_id']])) { continue; }
        $pg = $pagesOf[$r]['pages'][(int) $m['page_id']];
        $out[] = ['recueil_id' => $r, 'recueil' => $pagesOf[$r]['title'], 'page_id' => $pg['id'], 'num' => $pg['num'], 'label' => $pg['label'], 'digest_id' => $d, 'title' => $st[$d]['title'], 'digest_page' => (string) $m['digest_page'], 'why' => $why];
    }
    usort($out, static fn($a, $b) => [$a['recueil_id'], $a['num']] <=> [$b['recueil_id'], $b['num']]);
    return ['items' => $out];
}

/** les années d'un texte (« 1906-1926 », « 1921 ; 1926 ») */
function rcdp_years_of(string $t): array
{
    preg_match_all('/\b(1[0-9]{3}|20[0-9]{2})\b/', $t, $m); $ys = array_map('intval', $m[1]);
    if (count($ys) === 2 && preg_match('/\d{4}\s*[-–à]\s*\d{4}/u', $t) && $ys[1] > $ys[0] && $ys[1] - $ys[0] <= 200) { return range($ys[0], $ys[1]); }
    return $ys;
}

/** 🗓 années couvertes, ⚠ doublons, 📊 chiffres, ⚖ recensements à comparer, 🔁 à revoir : ce que la bande du recueil montre en plus */
function rcdp_insights(PDO $pdo, int $rid): array
{
    $r = rcdp_recueil_row($pdo, $rid);
    if (!$r) { return ['years' => ['all' => [], 'done' => []], 'dups' => [], 'stats' => null, 'censuses' => [], 'review' => []]; }
    // 🗓 les années : la date du recueil, son sommaire, ses dépouillements ; « dépouillées » = celles des dépouillements reliés
    $all = rcdp_years_of((string) ($r['date_text'] ?? '')); $done = [];
    if (db_table_exists($pdo, 'recueil_toc')) { $q = $pdo->prepare('SELECT year_from, year_to FROM recueil_toc WHERE recueil_id=? AND year_from IS NOT NULL'); $q->execute([$rid]); foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $y) { $a = (int) $y['year_from']; $b = (int) ($y['year_to'] ?: $a); if ($b >= $a && $b - $a <= 200) { $all = array_merge($all, range($a, $b)); } } }
    $digests = rcdp_has($pdo) ? rcdp_recueil($pdo, $rid)['digests'] : [];
    foreach ($digests as $d) { $ys = rcdp_years_of((string) $d['year_text']); $all = array_merge($all, $ys); $done = array_merge($done, $ys); }
    $all = array_values(array_unique($all)); sort($all); $done = array_values(array_unique($done)); sort($done);
    if (count($all) > 1) { $all = range($all[0], min($all[count($all) - 1], $all[0] + 200)); }
    $ppl = rcdp_recueil_people($pdo, $rid);
    $pages = array_column(rcdp_recueil_pages($pdo, $rid), null, 'id');
    // ⚠ la même personne relevée deux fois : même nom (et même âge à un an près), dans le même dépouillement sur deux pages, ou dans deux dépouillements du même type et de la même année
    $groups = [];
    foreach ($ppl as $x) {
        $k = rcdp_fold($x['first_name'] . ' ' . $x['last_name']); if (trim((string) $x['first_name']) === '' || trim((string) $x['last_name']) === '') { continue; }
        $groups[$k . '|' . $x['record_type'] . '|' . trim((string) $x['year_text'])][] = $x;
    }
    $dups = [];
    foreach ($groups as $g) {
        if (count($g) < 2) { continue; }
        $where = []; $ages = [];
        foreach ($g as $x) { $where[$x['archive_digest_id'] . '|' . $x['digest_page']] = $x; if (preg_match('/\d+/', (string) $x['age_text'], $am)) { $ages[] = (int) $am[0]; } }
        if (count($where) < 2 || ($ages && max($ages) - min($ages) > 1)) { continue; }
        $o = rcdp_person_out($g[0]);
        $dups[] = ['name' => $o['name'], 'at' => array_values(array_map(static fn($x) => ['digest_id' => (int) $x['archive_digest_id'], 'title' => rcdp_digest_title($x), 'digest_page' => (string) $x['digest_page'],
            'page_id' => (int) $x['page_id'], 'num' => $pages[(int) $x['page_id']]['num'] ?? 0, 'label' => $pages[(int) $x['page_id']]['label'] ?? ''], $where))];
        if (count($dups) >= 30) { break; }
    }
    // 📊 les chiffres : personnes, âges, métiers, plus grands foyers
    $stats = null;
    if ($ppl) {
        $ages = []; $jobs = []; $hh = [];
        foreach ($ppl as $x) {
            if (preg_match('/^\s*(\d{1,3})/', (string) $x['age_text'], $am) && (int) $am[1] <= 120) { $ages[] = (int) $am[1]; }
            $j = trim((string) $x['occupation']); if ($j !== '') { $jk = mb_strtolower($j); $jobs[$jk] ??= ['name' => $j, 'n' => 0]; $jobs[$jk]['n']++; }
            $uid = trim((string) ($x['household_uid'] ?: ($x['household_key'] !== '' ? 'k:' . $x['household_key'] : ''))); if ($uid !== '') { $hk = $x['archive_digest_id'] . '|' . $uid; $hh[$hk] ??= ['key' => trim((string) $x['household_key']), 'digest_id' => (int) $x['archive_digest_id'], 'title' => rcdp_digest_title($x), 'digest_page' => (string) $x['digest_page'], 'n' => 0]; $hh[$hk]['n']++; }
        }
        usort($jobs, static fn($a, $b) => $b['n'] <=> $a['n']); usort($hh, static fn($a, $b) => $b['n'] <=> $a['n']);
        $bands = []; foreach ($ages as $a) { $b = min(9, intdiv($a, 10)); $bands[$b] = ($bands[$b] ?? 0) + 1; } ksort($bands);
        $stats = ['people' => count($ppl), 'ages' => $ages ? ['min' => min($ages), 'max' => max($ages), 'avg' => (int) round(array_sum($ages) / count($ages)), 'bands' => $bands] : null,
            'jobs' => array_slice(array_values($jobs), 0, 6), 'households' => array_slice(array_values(array_filter($hh, static fn($h) => $h['n'] > 1)), 0, 5)];
    }
    $cens = array_values(array_map(static fn($d) => ['id' => $d['id'], 'title' => $d['title']], array_filter($digests, static fn($d) => $d['record_type'] === 'recensement')));
    return ['years' => ['all' => $all, 'done' => $done], 'dups' => $dups, 'stats' => $stats, 'censuses' => $cens, 'review' => rcdp_review($pdo, $rid, 0)['items']];
}

/** ⚖ comparer deux recensements : qui est parti, arrivé, a changé de métier (par le nom ; une fiche cachée n'entre pas en consultation) */
function rcdp_compare(PDO $pdo, int $a, int $b): array
{
    $da = rcdp_digest_row($pdo, $a); $db = rcdp_digest_row($pdo, $b);
    if (!$da || !$db || $a === $b) { throw new LcndaBadInput('Choisis deux recensements différents.'); }
    $load = static function (int $id) use ($pdo): array {
        $s = $pdo->prepare('SELECT a.*, p.first_name AS p_first, p.last_name AS p_last, p.is_private AS p_private, p.living_status AS p_living FROM archive_digest_people a LEFT JOIN persons p ON p.id=a.person_id WHERE a.archive_digest_id=? ORDER BY a.last_name COLLATE NOCASE, a.first_name COLLATE NOCASE, a.id');
        $s->execute([$id]); $out = [];
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $x) { if (rcdp_person_hidden($x)) { continue; } $k = $x['person_id'] ? 'p' . $x['person_id'] : 'n' . rcdp_fold($x['first_name'] . ' ' . $x['last_name']); if (trim($k) === 'n') { continue; } $out[$k] ??= $x; }
        return $out;
    };
    $A = $load($a); $B = $load($b);
    // une même fiche, ou le même nom : rapprochés aussi par le nom quand l'un est relié et l'autre non
    $byName = static function (array $L): array { $o = []; foreach ($L as $k => $x) { $o[rcdp_fold($x['first_name'] . ' ' . $x['last_name'])] = $k; } return $o; };
    $nb = $byName($B);
    $one = static fn($x) => ['name' => rcdp_person_out($x)['name'], 'person_id' => (int) ($x['person_id'] ?? 0), 'age' => (string) $x['age_text'], 'occupation' => trim((string) $x['occupation']), 'page' => trim((string) $x['page_number'])];
    $left = []; $stay = []; $changed = []; $seen = [];
    foreach ($A as $k => $x) {
        $kb = isset($B[$k]) ? $k : ($nb[rcdp_fold($x['first_name'] . ' ' . $x['last_name'])] ?? null);
        if ($kb === null) { $left[] = $one($x); continue; }
        $seen[$kb] = true; $y = $B[$kb]; $stay[] = $one($x);
        if (mb_strtolower(trim((string) $x['occupation'])) !== mb_strtolower(trim((string) $y['occupation'])) && (trim((string) $x['occupation']) !== '' || trim((string) $y['occupation']) !== '')) { $changed[] = $one($x) + ['occupation_b' => trim((string) $y['occupation']), 'page_b' => trim((string) $y['page_number'])]; }
    }
    $arrived = []; foreach ($B as $k => $y) { if (!isset($seen[$k])) { $arrived[] = $one($y); } }
    return ['a' => ['id' => $a, 'title' => rcdp_digest_title($da)], 'b' => ['id' => $b, 'title' => rcdp_digest_title($db)], 'left' => $left, 'arrived' => $arrived, 'changed' => $changed, 'stayed' => count($stay)];
}

/** ⤓ le relevé d'un dépouillement, page par page, avec la photo de la page du recueil (pour l'imprimer en PDF) */
function rcdp_sheet(PDO $pdo, int $id): array
{
    $d = db_table_exists($pdo, 'archive_digest_entries') ? rcdp_digest_row($pdo, $id) : null;
    if (!$d) { throw new LcndaBadInput('Dépouillement introuvable.'); }
    $out = [];
    foreach (rcdp_digest_pages($pdo, $id) as $n) {
        $sb = rcdp_sbs($pdo, $id, $n);
        $out[] = ['page' => $n, 'recueil' => $sb['recueil'] ? ['title' => $sb['recueil']['title'], 'num' => $sb['recueil']['num'], 'label' => $sb['recueil']['label'], 'image' => $sb['recueil']['image']] : null,
            'people' => array_map(static fn($x) => ['hidden' => $x['hidden'], 'name' => $x['name'], 'age' => $x['age'], 'occupation' => $x['occupation'], 'household_key' => $x['household_key'], 'address' => $x['address']], $sb['people'])];
        if (count($out) >= 400) { break; }
    }
    return ['title' => rcdp_digest_title($d), 'place' => (string) ($d['city_name'] ?? ''), 'reference' => trim((string) ($d['archive_service'] ?? '') . ' ' . (string) ($d['archive_reference'] ?? '')), 'pages' => $out];
}

