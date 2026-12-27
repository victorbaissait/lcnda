<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 💡 36 idées nouvelles, onglet par onglet (maquette docs/design/idees-par-onglet.html) — lot « a » (assets/js/heritage-idees36-a.js,
 * heritage-idees36-a2.js) :
 *   📆 Ce jour dans ta recherche (le Journal des modifications à la même date, les années d'avant) ;
 *   🧊 Les fiches oubliées (pas touchées depuis 2 ans, il leur manque des actes ; ancêtres directs d'abord) ;
 *   🚪 Archives fermées bientôt (dates de fermeture d'un centre d'archives, 3 semaines avant ; une visite qui tombe dedans) ;
 *   📚 Les chapitres d'une vie (périodes nommées : Chronologie, biographie, livres) ; 🧒 la biographie « pour un enfant » ;
 *   🔤 Phonétique d'Europe de l'Est (Daitch-Mokotoff, dans 🔎 Tout chercher) ; 👪 Retrouver une famille par ses prénoms ;
 *   🎲 Le contrôle au hasard ; 🌳 Deux branches côte à côte ; 🏘 Deux villages d'origine côte à côte.
 * GET api.php?action=i36a_…, POST action=i36a_… (api.php). Les tables sont créées à la première écriture (jamais par une lecture).
 * Consultation (kiosque, invités du réseau) : lecture seule ; jamais un vivant ni une fiche confidentielle ; le carnet de travail
 * (journal, fiches oubliées, fermetures, contrôle au hasard) n'y est pas montré.
 * Essai : tests/test-idees36-a.js
 */

const I36A_FORGOT_YEARS = 2;     // 🧊 conseillé : 2 ans sans modification
const I36A_CLOSE_DAYS = 21;      // 🚪 3 semaines avant
const I36A_SAMPLE = 5;           // 🎲 conseillé : 5 éléments
const I36A_SAMPLE_THEMES = ['births' => 'Naissances', 'marriages' => 'Mariages', 'deaths' => 'Décès', 'parents' => 'Filiations'];

function i36a_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function i36a_has(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    $r = (bool) $s->fetchColumn(); $s->closeCursor();
    return $r;
}
function i36a_col(PDO $pdo, string $t, string $c): bool
{
    static $memo = [];
    $k = "$t.$c";
    if (!isset($memo[$k])) { $memo[$k] = in_array($c, array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name'), true); }
    return $memo[$k];
}
/** les tables (seulement dans une écriture) */
function i36a_schema(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_closures (id INTEGER PRIMARY KEY AUTOINCREMENT, center TEXT NOT NULL DEFAULT '', from_text TEXT NOT NULL DEFAULT '',
        to_text TEXT NOT NULL DEFAULT '', date_from TEXT NOT NULL DEFAULT '', date_to TEXT NOT NULL DEFAULT '', reason TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS person_chapters (id INTEGER PRIMARY KEY AUTOINCREMENT, person_id INTEGER NOT NULL, title TEXT NOT NULL DEFAULT '', from_text TEXT NOT NULL DEFAULT '',
        to_text TEXT NOT NULL DEFAULT '', from_year INTEGER, to_year INTEGER, color TEXT NOT NULL DEFAULT '#4a7dff', note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_person_chapters_person ON person_chapters(person_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS random_checks (id INTEGER PRIMARY KEY AUTOINCREMENT, draw TEXT NOT NULL DEFAULT '', theme TEXT NOT NULL DEFAULT '', item_key TEXT NOT NULL DEFAULT '',
        label TEXT NOT NULL DEFAULT '', verdict TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(draw, item_key))");
    $done = true;
}

/* ═════════ personnes : nom, vivant, confidentiel ═════════ */
function i36a_name(array $p): string
{
    $n = trim(preg_replace('/\s+/u', ' ', trim((string) ($p['first_name'] ?? '')) . ' ' . trim((string) ($p['last_name'] ?? ''))));
    return $n !== '' ? $n : 'Personne sans nom';
}
/** vivante (ou peut-être : statut inconnu et née il y a moins de 100 ans) */
function i36a_living(array $p, ?int $birthYear = null): bool
{
    $st = (string) ($p['living_status'] ?? 'unknown');
    if ($st === 'living') { return true; }
    if ($st === 'deceased') { return false; }
    return $birthYear !== null && $birthYear > (int) date_ici('Y') - 100;
}
/** fiches lues : [id => {id, name, first, last, gender, living, private, by, dy, occupation}] */
function i36a_people(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids), static fn($i) => $i > 0)));
    $out = [];
    foreach (array_chunk($ids, 800) as $chunk) {
        $in = implode(',', $chunk);
        $occ = i36a_col($pdo, 'persons', 'occupation') ? "COALESCE(occupation,'')" : "''";
        foreach ($pdo->query("SELECT id, first_name, last_name, gender, living_status, COALESCE(is_private,0) AS is_private, $occ AS occupation FROM persons WHERE id IN ($in)") as $r) {
            $out[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => i36a_name($r), 'first' => trim((string) $r['first_name']), 'last' => trim((string) $r['last_name']), 'gender' => (string) $r['gender'],
                'status' => (string) $r['living_status'], 'private' => !empty($r['is_private']), 'occupation' => trim((string) $r['occupation']), 'by' => null, 'dy' => null];
        }
        foreach ($pdo->query("SELECT e.person_id, e.year, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ($in) AND e.year IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI') ORDER BY e.year") as $e) {
            if (!isset($out[(int) $e['person_id']])) { continue; }
            $p = &$out[(int) $e['person_id']];
            if (in_array($e['gedcom_tag'], ['BIRT', 'CHR', 'BAPM'], true) && $p['by'] === null) { $p['by'] = (int) $e['year']; }
            if (in_array($e['gedcom_tag'], ['DEAT', 'BURI'], true) && $p['dy'] === null) { $p['dy'] = (int) $e['year']; }
            unset($p);
        }
    }
    foreach ($out as &$p) { $p['living'] = i36a_living(['living_status' => $p['status']], $p['by']) && $p['dy'] === null; }
    unset($p);
    return $out;
}
/** ouverte (ni vivante, ni confidentielle) — ce qu'on peut montrer en consultation */
function i36a_open(array $p): bool { return empty($p['living']) && empty($p['private']); }
/** les ancêtres directs de la personne de départ : [person_id => plus petit Sosa] */
function i36a_sosas(PDO $pdo, int $root = 0): array
{
    if (!function_exists('sosa_positions') || !function_exists('dashboard_sosa_root')) { return []; }
    $r = dashboard_sosa_root($pdo, $root);
    if (!$r) { return []; }
    $out = [];
    foreach (sosa_positions($pdo, (int) $r['id'], 60000)['personSosas'] ?? [] as $pid => $list) { $out[(int) $pid] = (int) min($list); }
    return $out;
}
function i36a_parse_day(string $t): ?string
{
    if (!function_exists('cal_parse_date')) { require_once __DIR__ . '/calendars.php'; }
    $t = trim($t);
    if ($t === '') { return null; }
    $d = cal_parse_date($t);
    if (!$d && preg_match('/^\s*(\d{1,2})(?:er)?\s+([a-zéûè]+)\.?\s*$/iu', $t)) { $d = cal_parse_date($t . ' ' . date_ici('Y')); } // « 4 août » : cette année
    if (!$d || !$d[1] || !$d[2]) { return null; }
    return sprintf('%04d-%02d-%02d', $d[0], $d[1], $d[2]);
}
function i36a_year(string $t): ?int
{
    if (!function_exists('cal_parse_date')) { require_once __DIR__ . '/calendars.php'; }
    $d = trim($t) === '' ? null : cal_parse_date($t);
    return $d ? (int) $d[0] : null;
}

/* ═════════ 📆 Ce jour dans ta recherche ═════════ */
function i36a_this_day(PDO $pdo, array $q): array
{
    if (i36a_kiosk()) { return ['kiosk' => true, 'years' => []]; } // ton carnet de travail : jamais en consultation
    $today = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($q['today'] ?? '')) ? (string) $q['today'] : date_ici('Y-m-d');
    $md = substr($today, 5, 5); $y = (int) substr($today, 0, 4);
    $s = $pdo->prepare("SELECT id, entity_type, entity_id, action, summary, before_json, after_json, created_at FROM change_log
        WHERE strftime('%m-%d',created_at,'localtime')=? AND CAST(strftime('%Y',created_at,'localtime') AS INTEGER) < ? ORDER BY created_at DESC, id DESC LIMIT 400");
    $s->execute([$md, $y]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    if (function_exists('change_log_hide_private')) { $rows = change_log_hide_private($pdo, $rows); }
    $by = [];
    foreach ($rows as $r) {
        $yr = (int) substr((string) $r['created_at'], 0, 4);
        $sum = trim((string) $r['summary']); if ($sum === '') { continue; }
        $by[$yr] ??= ['year' => $yr, 'ago' => $y - $yr, 'items' => [], 'n' => 0, 'seen' => []];
        $by[$yr]['n']++;
        if (isset($by[$yr]['seen'][$sum]) || count($by[$yr]['items']) >= 3) { continue; }
        $by[$yr]['seen'][$sum] = true;
        $by[$yr]['items'][] = ['summary' => mb_substr($sum, 0, 160), 'action' => (string) $r['action'], 'type' => (string) $r['entity_type'],
            'person_id' => $r['entity_type'] === 'person' && $r['action'] !== 'delete' ? (int) $r['entity_id'] : 0];
    }
    krsort($by);
    $years = array_map(static function ($v) { unset($v['seen']); return $v; }, array_values(array_slice($by, 0, 6, true)));
    return ['kiosk' => false, 'today' => $today, 'years' => $years];
}

/* ═════════ 🧊 Les fiches oubliées ═════════ */
function i36a_forgotten(PDO $pdo, array $q): array
{
    if (i36a_kiosk()) { return ['kiosk' => true, 'items' => [], 'total' => 0]; }
    $years = max(1, min(10, (int) ($q['years'] ?? I36A_FORGOT_YEARS)));
    $limit = max(1, min(60, (int) ($q['limit'] ?? 30)));
    $all = !empty($q['all']);
    $cut = date('Y-m-d H:i:s', strtotime("-$years years"));
    $snooze = function_exists('ht_setting') ? ht_setting($pdo, 'i36a_forgotten_snooze', []) : [];
    $now = date_ici('Y-m-d');
    // la dernière fois qu'on a touché la fiche : sa date de modification, ou une ligne du Journal des modifications
    $last = [];
    foreach ($pdo->query("SELECT id, updated_at FROM persons") as $r) { $last[(int) $r['id']] = (string) $r['updated_at']; }
    foreach ($pdo->query("SELECT entity_id, MAX(created_at) AS m FROM change_log WHERE entity_type='person' GROUP BY entity_id") as $r) {
        $id = (int) $r['entity_id']; if (isset($last[$id]) && (string) $r['m'] > $last[$id]) { $last[$id] = (string) $r['m']; }
    }
    $old = array_keys(array_filter($last, static fn($d) => $d !== '' && $d < $cut));
    if (!$old) { return ['kiosk' => false, 'items' => [], 'total' => 0, 'years' => $years]; }
    $sosa = i36a_sosas($pdo);
    $cand = $all ? $old : array_values(array_filter($old, static fn($id) => isset($sosa[$id])));
    if (!$cand) { $cand = $old; } // pas d'ancêtre direct oublié : toutes les fiches
    usort($cand, static fn($a, $b) => [$sosa[$a] ?? PHP_INT_MAX, $last[$a]] <=> [$sosa[$b] ?? PHP_INT_MAX, $last[$b]]);
    $cand = array_slice(array_values(array_filter($cand, static fn($id) => !(isset($snooze[$id]) && (string) $snooze[$id] > $now))), 0, 3000);
    $people = i36a_people($pdo, $cand);
    $kind = i36a_col($pdo, 'persons', 'kind');
    $animals = $kind ? array_flip(array_map('intval', $pdo->query("SELECT id FROM persons WHERE kind='animal'")->fetchAll(PDO::FETCH_COLUMN))) : [];
    // ce qui manque : naissance, décès (s'il est mort), mariage (avec un conjoint), parents
    $items = []; $total = 0;
    foreach (array_chunk($cand, 500) as $chunk) {
        $in = implode(',', array_map('intval', $chunk)); $tags = [];
        foreach ($pdo->query("SELECT e.person_id, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ($in)") as $e) { $tags[(int) $e['person_id']][$e['gedcom_tag']] = true; }
        $parents = array_flip(array_map('intval', $pdo->query("SELECT DISTINCT child_id FROM family_children WHERE child_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN)));
        $spouse = []; $marr = [];
        foreach ($pdo->query("SELECT f.id, f.partner1_id, f.partner2_id, (SELECT COUNT(*) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id=f.id AND t.gedcom_tag IN ('MARR','MARC','MARB','MARL','MARS')) AS m
            FROM families f WHERE f.partner1_id IN ($in) OR f.partner2_id IN ($in)") as $f) {
            foreach ([(int) $f['partner1_id'], (int) $f['partner2_id']] as $pid) { if ($pid) { $spouse[$pid] = true; if ((int) $f['m'] > 0) { $marr[$pid] = true; } } }
        }
        foreach ($chunk as $id) {
            $p = $people[$id] ?? null; if (!$p || isset($animals[$id]) || $p['living']) { continue; }
            $t = $tags[$id] ?? []; $miss = [];
            if (!isset($t['BIRT']) && !isset($t['CHR']) && !isset($t['BAPM'])) { $miss[] = 'naissance'; }
            if (!isset($parents[$id])) { $miss[] = 'parents'; }
            if (isset($spouse[$id]) && !isset($marr[$id])) { $miss[] = 'mariage'; }
            if ($p['status'] !== 'living' && !isset($t['DEAT']) && !isset($t['BURI'])) { $miss[] = 'décès'; }
            if (!$miss) { continue; }
            $total++;
            if (count($items) < $limit) {
                $items[] = ['id' => $id, 'name' => $p['name'], 'by' => $p['by'], 'dy' => $p['dy'], 'gender' => $p['gender'], 'sosa' => $sosa[$id] ?? null,
                    'last' => substr($last[$id], 0, 10), 'years' => max($years, (int) floor((time() - strtotime($last[$id])) / 31557600)), 'missing' => $miss];
            }
        }
    }
    return ['kiosk' => false, 'items' => $items, 'total' => $total, 'years' => $years];
}
function i36a_forgotten_snooze(PDO $pdo, array $d): array
{
    $id = safe_int($d['person_id'] ?? 0);
    $map = ht_setting($pdo, 'i36a_forgotten_snooze', []);
    $before = $map[$id] ?? null;
    if (!empty($d['undo'])) { if (!empty($d['until'])) { $map[$id] = (string) $d['until']; } else { unset($map[$id]); } }
    else { $map[$id] = date_ici('Y-m-d', strtotime('+6 months')); }
    $today = date_ici('Y-m-d');
    $map = array_filter($map, static fn($v) => (string) $v > $today);
    ht_save_setting($pdo, 'i36a_forgotten_snooze', $map);
    return ['ok' => true, 'until' => $map[$id] ?? '', 'before' => $before ?? ''];
}

/* ═════════ 🚪 Archives fermées bientôt ═════════ */
function i36a_center_key(string $c): string
{
    $c = mb_strtolower(trim(preg_replace('/\s+/u', ' ', $c)));
    return function_exists('iconv') ? (string) (iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $c) ?: $c) : $c;
}
function i36a_closures(PDO $pdo, array $q): array
{
    if (i36a_kiosk() || !i36a_has($pdo, 'archive_closures')) { return ['items' => [], 'soon' => [], 'kiosk' => i36a_kiosk()]; }
    $today = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($q['today'] ?? '')) ? (string) $q['today'] : date_ici('Y-m-d');
    $center = trim((string) ($q['center'] ?? ''));
    $rows = $pdo->query('SELECT * FROM archive_closures ORDER BY date_from, id')->fetchAll(PDO::FETCH_ASSOC);
    $items = $center !== '' ? array_values(array_filter($rows, static fn($r) => i36a_center_key((string) $r['center']) === i36a_center_key($center))) : $rows;
    // bientôt : commence dans les 3 semaines, ou en cours ; et les visites prévues qui tombent dedans
    $limit = date('Y-m-d', strtotime($today . ' +' . I36A_CLOSE_DAYS . ' days'));
    $visits = [];
    if (i36a_has($pdo, 'archive_visit_plans')) {
        $done = i36a_col($pdo, 'archive_visit_plans', 'done_at') ? "COALESCE(done_at,'')" : "''";
        foreach ($pdo->query("SELECT id, title, archive_center, visit_date, $done AS done_at FROM archive_visit_plans WHERE visit_date<>''") as $v) {
            if ((string) $v['done_at'] !== '') { continue; }
            $d = preg_match('/^\d{4}-\d{2}-\d{2}/', (string) $v['visit_date']) ? substr((string) $v['visit_date'], 0, 10) : i36a_parse_day((string) $v['visit_date']);
            if ($d && $d >= $today) { $visits[] = ['id' => (int) $v['id'], 'title' => trim((string) $v['title']), 'center' => (string) $v['archive_center'], 'date' => $d]; }
        }
    }
    $soon = [];
    foreach ($rows as $r) {
        if ((string) $r['date_to'] < $today) { continue; }
        $hit = array_values(array_filter($visits, static fn($v) => i36a_center_key($v['center']) === i36a_center_key((string) $r['center']) && $v['date'] >= $r['date_from'] && $v['date'] <= $r['date_to']));
        if ((string) $r['date_from'] > $limit && !$hit) { continue; }
        $soon[] = $r + ['visits' => $hit, 'ongoing' => (string) $r['date_from'] <= $today, 'days' => (int) round((strtotime((string) $r['date_from']) - strtotime($today)) / 86400)];
    }
    return ['items' => $items, 'soon' => $soon, 'kiosk' => false, 'today' => $today];
}
function i36a_closure_save(PDO $pdo, array $d): array
{
    i36a_schema($pdo);
    $center = mb_substr(trim((string) ($d['center'] ?? '')), 0, 200);
    if ($center === '') { throw new RuntimeException('Indique d’abord le centre d’archives.'); }
    $ft = mb_substr(trim((string) ($d['from_text'] ?? '')), 0, 60); $tt = mb_substr(trim((string) ($d['to_text'] ?? '')), 0, 60) ?: $ft;
    $from = i36a_parse_day($ft); $to = i36a_parse_day($tt);
    if (!$from || !$to) { throw new RuntimeException('Écris les jours de fermeture, par exemple « 4 août 2027 » et « 22 août 2027 ».'); }
    if ($to < $from) { [$from, $to, $ft, $tt] = [$to, $from, $tt, $ft]; }
    $reason = mb_substr(trim((string) ($d['reason'] ?? '')), 0, 200);
    $id = safe_int($d['id'] ?? 0);
    if ($id) {
        $pdo->prepare('UPDATE archive_closures SET center=?, from_text=?, to_text=?, date_from=?, date_to=?, reason=? WHERE id=?')->execute([$center, $ft, $tt, $from, $to, $reason, $id]);
    } else {
        $pdo->prepare('INSERT INTO archive_closures(center, from_text, to_text, date_from, date_to, reason) VALUES(?,?,?,?,?,?)')->execute([$center, $ft, $tt, $from, $to, $reason]);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'archive_closure', $id, 'update', 'Fermeture notée : ' . $center . ' (' . $ft . ' – ' . $tt . ')');
    return ['ok' => true, 'id' => $id, 'date_from' => $from, 'date_to' => $to];
}
function i36a_closure_delete(PDO $pdo, array $d): array
{
    i36a_schema($pdo);
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM archive_closures WHERE id=?'); $s->execute([$id]); $row = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$row) { return ['ok' => true, 'row' => null]; }
    $pdo->prepare('DELETE FROM archive_closures WHERE id=?')->execute([$id]);
    log_change($pdo, 'archive_closure', $id, 'delete', 'Fermeture retirée : ' . $row['center'], $row);
    return ['ok' => true, 'row' => $row];
}

/* ═════════ 📚 Les chapitres d'une vie ═════════ */
function i36a_chapters_of(PDO $pdo, int $pid): array
{
    if (!$pid || !i36a_has($pdo, 'person_chapters')) { return []; }
    $s = $pdo->prepare('SELECT id, person_id, title, from_text, to_text, from_year, to_year, color, note FROM person_chapters WHERE person_id=? ORDER BY COALESCE(from_year,9999), id');
    $s->execute([$pid]); $r = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return array_map(static fn($c) => ['id' => (int) $c['id'], 'person_id' => (int) $c['person_id'], 'title' => (string) $c['title'], 'from_text' => (string) $c['from_text'], 'to_text' => (string) $c['to_text'],
        'from_year' => $c['from_year'] === null ? null : (int) $c['from_year'], 'to_year' => $c['to_year'] === null ? null : (int) $c['to_year'], 'color' => (string) $c['color'], 'note' => (string) $c['note']], $r);
}
function i36a_chapters(PDO $pdo, array $q): array
{
    $pid = safe_int($q['person_id'] ?? 0);
    if (i36a_kiosk()) { $p = i36a_people($pdo, [$pid])[$pid] ?? null; if (!$p || !i36a_open($p)) { return ['items' => [], 'kiosk' => true]; } }
    return ['items' => i36a_chapters_of($pdo, $pid), 'kiosk' => i36a_kiosk()];
}
function i36a_chapter_save(PDO $pdo, array $d): array
{
    i36a_schema($pdo);
    $pid = safe_int($d['person_id'] ?? 0);
    $s = $pdo->prepare('SELECT id FROM persons WHERE id=?'); $s->execute([$pid]); $ok = $s->fetchColumn(); $s->closeCursor();
    if (!$ok) { throw new RuntimeException('Fiche introuvable.'); }
    $title = mb_substr(trim((string) ($d['title'] ?? '')), 0, 120);
    if ($title === '') { throw new RuntimeException('Donne un nom au chapitre (« Les années à Lyon »).'); }
    $ft = mb_substr(trim((string) ($d['from_text'] ?? '')), 0, 60); $tt = mb_substr(trim((string) ($d['to_text'] ?? '')), 0, 60);
    $fy = i36a_year($ft); $ty = $tt === '' ? $fy : i36a_year($tt);
    if ($fy === null) { throw new RuntimeException('Écris quand le chapitre commence (« 1858 », « vers 1860 »).'); }
    if ($ty !== null && $ty < $fy) { [$fy, $ty, $ft, $tt] = [$ty, $fy, $tt, $ft]; }
    $color = preg_match('/^#[0-9a-f]{6}$/i', (string) ($d['color'] ?? '')) ? strtolower((string) $d['color']) : '#4a7dff';
    $note = mb_substr(trim((string) ($d['note'] ?? '')), 0, 1000);
    $id = safe_int($d['id'] ?? 0);
    if ($id) {
        $pdo->prepare('UPDATE person_chapters SET title=?, from_text=?, to_text=?, from_year=?, to_year=?, color=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND person_id=?')->execute([$title, $ft, $tt, $fy, $ty, $color, $note, $id, $pid]);
    } else {
        $pdo->prepare('INSERT INTO person_chapters(person_id, title, from_text, to_text, from_year, to_year, color, note) VALUES(?,?,?,?,?,?,?,?)')->execute([$pid, $title, $ft, $tt, $fy, $ty, $color, $note]);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'person', $pid, 'update', 'Chapitre de vie : « ' . $title . ' »');
    return ['ok' => true, 'id' => $id, 'items' => i36a_chapters_of($pdo, $pid)];
}
function i36a_chapter_delete(PDO $pdo, array $d): array
{
    i36a_schema($pdo);
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM person_chapters WHERE id=?'); $s->execute([$id]); $row = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$row) { return ['ok' => true, 'row' => null, 'items' => []]; }
    $pdo->prepare('DELETE FROM person_chapters WHERE id=?')->execute([$id]);
    log_change($pdo, 'person', (int) $row['person_id'], 'update', 'Chapitre de vie retiré : « ' . $row['title'] . ' »', $row);
    return ['ok' => true, 'row' => $row, 'items' => i36a_chapters_of($pdo, (int) $row['person_id'])];
}

/* ═════════ 📖 biographie : 🧒 pour un enfant, 📚 ses chapitres (lib/biographie.php → bio_generate) ═════════ */
function i36a_bio_generate(PDO $pdo, int $id, array $F, array $options): array
{
    $o = bio_options($options);
    $out = $o['tone'] === 'child' ? i36a_bio_child($F, $o) : bio_write($F, $o);
    $ch = array_values(array_filter(i36a_chapters_of($pdo, $id), static fn($c) => $c['from_year'] !== null));
    if ($ch) {
        $first = trim((string) ($F['person']['first_name'] ?? '')) ?: bio_name($F['person']);
        $span = static fn($c) => $c['to_year'] && $c['to_year'] !== $c['from_year'] ? "de {$c['from_year']} à {$c['to_year']}" : "en {$c['from_year']}";
        $list = array_map(static fn($c) => '« ' . $c['title'] . ' » (' . $span($c) . ')', $ch);
        $para = $o['tone'] === 'child'
            ? 'La vie ' . i18n_fr_de($first) . ' a eu ' . (count($ch) > 1 ? count($ch) . ' grands moments' : 'un grand moment') . ' : ' . bio_join($list) . '.'
            : (count($ch) > 1 ? "La vie " . i18n_fr_de($first) . " se lit en " . count($ch) . ' chapitres : ' : "Un chapitre de la vie " . i18n_fr_de($first) . " : ") . bio_join($list) . '.';
        $out['paragraphs'][] = $para;
        $parts = explode("\n\nNotes :\n", $out['text'], 2);
        $out['text'] = trim($parts[0] . "\n\n" . $para) . (isset($parts[1]) ? "\n\nNotes :\n" . $parts[1] : '');
        $out['chapters'] = $ch;
    }
    return $out;
}
/** 🧒 phrases courtes, mots simples : pour lire l'histoire d'un ancêtre à un petit-enfant (n'invente rien) */
function i36a_bio_child(array $F, array $o): array
{
    $p = $F['person']; $f = ($p['gender'] ?? '') === 'female'; $e = $f ? 'e' : '';
    $il = $f ? 'elle' : 'il'; $Il = $f ? 'Elle' : 'Il';
    $first = trim((string) ($p['first_name'] ?? '')) ?: bio_name($p);
    $now = (int) date_ici('Y');
    $find = static function (array $tags) use ($F): ?array { foreach ($F['events'] as $ev) { if (in_array(strtoupper((string) $ev['tag']), $tags, true) && empty($ev['is_private'])) { return $ev; } } return null; };
    $place = static fn(?array $ev) => $ev && trim((string) ($ev['place_name'] ?? '')) !== '' ? 'à ' . trim((string) $ev['place_name']) : '';
    $P = [];
    $birth = $find(['BIRT']) ?? $find(['CHR', 'BAPM']);
    $by = $birth && $birth['year'] ? (int) $birth['year'] : null;
    if ($by) {
        $P[] = trim("$first est né$e " . ($by < $now - 80 ? "il y a très longtemps, en $by" : "en $by") . ($place($birth) ? ', ' . $place($birth) : '')) . '.';
    } elseif ($birth && $place($birth)) {
        $P[] = "$first est né$e " . $place($birth) . '.';
    } else {
        $P[] = "Voici l’histoire " . i18n_fr_de($first) . ".";
    }
    $father = null; $mother = null;
    foreach ($F['parents'] as $q) { if (($q['gender'] ?? '') === 'female') { $mother = $q; } else { $father ??= $q; } }
    $fn = static fn($q) => trim((string) ($q['first_name'] ?? ''));
    if ($father && $fn($father) !== '' && $mother && $fn($mother) !== '') { $P[] = 'Son papa s’appelait ' . $fn($father) . ' et sa maman ' . $fn($mother) . '.'; }
    elseif ($father && $fn($father) !== '') { $P[] = 'Son papa s’appelait ' . $fn($father) . '.'; }
    elseif ($mother && $fn($mother) !== '') { $P[] = 'Sa maman s’appelait ' . $fn($mother) . '.'; }
    $fJob = $father && trim((string) ($father['occupation'] ?? '')) !== '' && $o['jobs'] ? bio_job((string) $father['occupation']) : '';
    if ($fJob !== '') { $P[] = "Son papa était $fJob."; }
    $job = '';
    if ($o['jobs']) {
        $job = trim((string) ($p['occupation'] ?? ''));
        if ($job === '') { foreach ($F['events'] as $ev) { if (strtoupper((string) $ev['tag']) === 'OCCU' && empty($ev['is_private'])) { $job = trim((string) ($ev['description'] ?: $ev['title'])); if ($job !== '') { break; } } } }
        $job = $job !== '' ? bio_job($job) : '';
    }
    if ($job !== '') { $P[] = "Quand $first a grandi, $il est devenu$e $job" . ($fJob !== '' && $fJob === $job ? ($f ? ', comme son papa !' : ', lui aussi !') : '.'); }
    foreach ($F['unions'] as $i => $u) {
        $sp = $u['spouse']; $spFirst = $sp ? trim((string) ($sp['first_name'] ?? '')) : '';
        if ($spFirst !== '') { $P[] = ($i === 0 ? 'Un jour, ' : 'Plus tard, ') . "$first s’est marié$e avec $spFirst."; }
        $kids = array_values(array_filter(array_map(static fn($k) => trim((string) ($k['first_name'] ?? '')), $u['children']), static fn($x) => $x !== ''));
        $n = count($u['children']);
        if ($n === 1) { $P[] = ($spFirst !== '' ? 'Ils ont eu' : "$Il a eu") . ' un bébé' . ($kids ? ' : ' . $kids[0] : '') . '.'; }
        elseif ($n > 1) { $P[] = ($spFirst !== '' ? 'Ils ont eu' : "$Il a eu") . " $n enfants" . ($kids ? ' : ' . bio_join(array_slice($kids, 0, 8)) . ($n > 8 ? ' et d’autres encore' : '') : '') . '.'; }
    }
    $death = $find(['DEAT']);
    $dy = $death && $death['year'] ? (int) $death['year'] : null;
    if ($dy) {
        $age = $by ? $dy - $by : null;
        $P[] = "$first est mort$e en $dy" . ($age !== null && $age >= 0 && $age < 120 ? ", quand $il avait $age ans" : '') . '.';
    } elseif (($p['living_status'] ?? '') === 'living' && $by) {
        $P[] = 'Aujourd’hui, ' . $il . ' a ' . ($now - $by) . ' ans.';
    }
    $text = implode(' ', $P);
    return ['paragraphs' => [$text], 'notes' => [], 'text' => $text, 'options' => $o];
}

/* ═════════ 🔤 Phonétique d'Europe de l'Est (Daitch-Mokotoff) ═════════ */
/** les règles : motif => [au début, devant une voyelle, ailleurs] ; « | » = deux codes possibles ; '' = rien */
function i36a_dm_rules(): array
{
    static $R = null;
    if ($R !== null) { return $R; }
    $raw = [
        ['SCHTSCH,SCHTSH,SCHTCH,SHTCH,SHCH,SHTSH,STCH,STSCH,STRZ,STRS,STSH,SZCZ,SZCS,ZDZH,ZHDZH,ZDZ', '2', '4', '4'],
        ['SHT,SCHT,SCHD,ST,SZT,SHD,SZD,SD,ZD,ZHD', '2', '43', '43'],
        ['SC', '2', '4', '4'], ['SCH,SH,SZ,S,ZH,ZS,ZSCH,ZSH,Z', '4', '4', '4'],
        ['CSZ,CZS,CZ,CS,DRZ,DRS,DS,DSH,DSZ,DZ,DZH,DZS,TCH,TTCH,TTSCH,TRZ,TRS,TSCH,TSH,TS,TTS,TTSZ,TC,TZ,TTZ,TZS,TSZ', '4', '4', '4'],
        ['CHS,KS,X', '5', '54', '54'], ['CH', '5|4', '5|4', '5|4'], ['CK', '5|45', '5|45', '5|45'], ['C', '5|4', '5|4', '5|4'],
        ['RZ,RS', '94|4', '94|4', '94|4'], ['D,DT,TH,T', '3', '3', '3'],
        ['AI,AJ,AY,EI,EJ,EY,OI,OJ,OY,UI,UJ,UY', '0', '1', ''], ['AU', '0', '7', ''], ['EU', '1', '1', ''], ['IA,IE,IO,IU', '1', '', ''],
        ['A,E,I,O,U,UE', '0', '', ''], ['Y', '1', '', ''], ['J', '1|4', '|4', '|4'],
        ['FB,F,B,P,PF,PH,V,W', '7', '7', '7'], ['G,KH,K,Q', '5', '5', '5'], ['H', '5', '5', ''], ['L', '8', '8', '8'],
        ['MN,NM', '66', '66', '66'], ['M,N', '6', '6', '6'], ['R', '9', '9', '9'],
    ];
    $R = [];
    foreach ($raw as [$pats, $a, $b, $c]) { foreach (explode(',', $pats) as $pt) { $R[$pt] = [$a, $b, $c]; } }
    uksort($R, static fn($x, $y) => strlen($y) <=> strlen($x) ?: strcmp($x, $y));
    return $R;
}
/** les codes à 6 chiffres d'un nom (« Schmidt », « Szmit », « Smit » → 463000) */
function i36a_dm(string $name): array
{
    $s = mb_strtoupper(trim($name));
    $s = strtr($s, ['Ą' => 'A', 'Ę' => 'E', 'Ł' => 'L', 'Ś' => 'S', 'Ź' => 'Z', 'Ż' => 'Z', 'Ć' => 'C', 'Ń' => 'N', 'Ó' => 'O', 'ß' => 'SS', 'Ä' => 'A', 'Ö' => 'O', 'Ü' => 'U', 'Ř' => 'RZ', 'Š' => 'S', 'Č' => 'C', 'Ž' => 'Z']);
    if (function_exists('iconv')) { $s = (string) (iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) ?: $s); }
    $s = preg_replace('/[^A-Z]/', '', strtoupper($s));
    if ($s === '') { return []; }
    $R = i36a_dm_rules(); $vow = 'AEIOUY';
    $branches = [['code' => '', 'last' => null]];
    $i = 0; $n = strlen($s);
    while ($i < $n) {
        $pat = null;
        foreach ($R as $k => $v) { if (strncmp(substr($s, $i, strlen($k)), $k, strlen($k)) === 0) { $pat = $k; break; } }
        if ($pat === null) { $i++; continue; }
        $next = $i + strlen($pat) < $n ? $s[$i + strlen($pat)] : '';
        $col = $i === 0 ? 0 : ($next !== '' && str_contains($vow, $next) ? 1 : 2);
        $alts = explode('|', $R[$pat][$col]);
        $nb = [];
        foreach ($branches as $br) {
            foreach ($alts as $rep) {
                $b2 = $br;
                if ($rep !== '' && ($b2['last'] === null || !str_ends_with((string) $b2['last'], $rep))) { $b2['code'] .= $rep; }
                $b2['last'] = $rep;
                $nb[$b2['code'] . '|' . $b2['last']] = $b2;
            }
        }
        $branches = array_slice(array_values($nb), 0, 16);
        $i += strlen($pat);
    }
    $out = [];
    foreach ($branches as $b) { $out[substr(str_pad($b['code'], 6, '0'), 0, 6)] = true; }
    return array_map(static fn($k) => str_pad((string) $k, 6, "0", STR_PAD_LEFT), array_keys($out)); // des chaînes : une clé « 463000 » devient un entier en PHP
}
/** 🔎 Tout chercher : « + Europe de l'Est » — les fiches dont le nom de famille a un code Daitch-Mokotoff en commun avec chaque mot */
function i36a_tc_dm(PDO $pdo, array $terms, array &$params, array &$phon): void
{
    static $built = false;
    if (!$built) {
        $pdo->exec('CREATE TEMP TABLE IF NOT EXISTS i36a_dm (name TEXT NOT NULL, code TEXT NOT NULL)');
        $pdo->exec('DELETE FROM temp.i36a_dm');
        $ins = $pdo->prepare('INSERT INTO temp.i36a_dm(name, code) VALUES(?,?)');
        $names = $pdo->query("SELECT DISTINCT upper(trim(last_name)) FROM persons WHERE trim(COALESCE(last_name,''))<>''")->fetchAll(PDO::FETCH_COLUMN);
        foreach ($names as $nm) { foreach (i36a_dm((string) $nm) as $c) { $ins->execute([(string) $nm, $c]); } }
        $pdo->exec('CREATE INDEX IF NOT EXISTS temp.i36a_dm_code ON i36a_dm(code)');
        $built = true;
    }
    foreach ($terms as $k => $t) {
        if (!empty($t['phrase']) || !empty($t['prefix'])) { continue; }
        $codes = i36a_dm((string) ($t['v'] ?? ''));
        if (!$codes || strlen(preg_replace('/[^a-z]/i', '', (string) $t['v'])) < 3) { continue; }
        $marks = [];
        foreach ($codes as $j => $c) { $params[":dm{$k}_{$j}"] = $c; $marks[] = ":dm{$k}_{$j}"; }
        $sql = 'SELECT dp.id FROM persons dp WHERE upper(trim(dp.last_name)) IN (SELECT dm.name FROM temp.i36a_dm dm WHERE dm.code IN (' . implode(',', $marks) . '))';
        $phon[$k] = isset($phon[$k]) ? $phon[$k] . ' UNION ' . $sql : $sql;
    }
}

/* ═════════ 👪 Retrouver une famille par ses prénoms ═════════ */
function i36a_fold(string $s): string
{
    $s = ascii_fold(mb_strtolower(trim($s)));
    return preg_replace('/[^a-z]+/', ' ', $s);
}
function i36a_first_match(string $want, string $first): bool
{
    $w = trim(i36a_fold($want)); $f = trim(i36a_fold($first));
    if ($w === '' || $f === '') { return false; }
    if ($f === $w) { return true; }
    $parts = preg_split('/\s+/', $f);
    $wp = preg_split('/\s+/', $w);
    if (count($wp) === 1) { return $parts[0] === $w || in_array($w, $parts, true); }
    return str_starts_with($f, $w);
}
function i36a_family_names(PDO $pdo, array $q): array
{
    $want = array_values(array_filter(array_map('trim', preg_split('/[,;\n]+/u', (string) ($q['names'] ?? ''))), static fn($x) => $x !== ''));
    $want = array_slice($want, 0, 12);
    if (count($want) < 2) { return ['items' => [], 'want' => $want, 'hint' => 'Tape au moins deux prénoms, séparés par des virgules.']; }
    $ordered = !isset($q['order']) || (string) $q['order'] !== '0';
    $gaps = !isset($q['gaps']) || (string) $q['gaps'] !== '0';
    $kiosk = i36a_kiosk();
    $min = max(2, (int) ceil(count($want) / 2));
    $fams = [];
    $s = $pdo->query("SELECT fc.family_id, p.id, p.first_name, p.gender, p.living_status, COALESCE(p.is_private,0) AS is_private,
            (SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM')) AS byear
        FROM family_children fc JOIN persons p ON p.id=fc.child_id ORDER BY fc.family_id, byear IS NULL, byear, fc.position, fc.id");
    foreach ($s as $r) { $fams[(int) $r['family_id']][] = $r; }
    $s->closeCursor();
    $hits = [];
    foreach ($fams as $fid => $kids) {
        if (count($kids) < $min) { continue; }
        if ($ordered) {
            // la plus longue suite de prénoms retrouvée dans l'ordre (d'autres enfants entre deux : permis ou non)
            $best = []; $nW = count($want); $nK = count($kids);
            if ($gaps) {
                $L = array_fill(0, $nW + 1, array_fill(0, $nK + 1, 0));
                for ($a = $nW - 1; $a >= 0; $a--) { for ($b = $nK - 1; $b >= 0; $b--) { $L[$a][$b] = i36a_first_match($want[$a], (string) $kids[$b]['first_name']) ? 1 + $L[$a + 1][$b + 1] : max($L[$a + 1][$b], $L[$a][$b + 1]); } }
                for ($a = 0, $b = 0; $a < $nW && $b < $nK;) {
                    if (i36a_first_match($want[$a], (string) $kids[$b]['first_name']) && $L[$a][$b] === 1 + $L[$a + 1][$b + 1]) { $best[] = $b; $a++; $b++; }
                    elseif ($L[$a + 1][$b] >= $L[$a][$b + 1]) { $a++; } else { $b++; }
                }
            } else {
                for ($b0 = 0; $b0 < $nK; $b0++) { $run = []; for ($a = 0, $b = $b0; $a < $nW && $b < $nK; $a++, $b++) { if (!i36a_first_match($want[$a], (string) $kids[$b]['first_name'])) { break; } $run[] = $b; } if (count($run) > count($best)) { $best = $run; } }
            }
        } else {
            $best = []; $used = [];
            foreach ($want as $w) { foreach ($kids as $b => $k) { if (!isset($used[$b]) && i36a_first_match($w, (string) $k['first_name'])) { $used[$b] = true; $best[] = $b; break; } } }
        }
        if (count($best) < $min) { continue; }
        $hits[] = ['family_id' => $fid, 'score' => count($best), 'idx' => $best, 'kids' => $kids];
    }
    usort($hits, static fn($a, $b) => $b['score'] <=> $a['score'] ?: count($a['kids']) <=> count($b['kids']));
    $hits = array_slice($hits, 0, 120);
    $famRows = [];
    if ($hits) {
        $in = implode(',', array_map(static fn($h) => (int) $h['family_id'], $hits));
        foreach ($pdo->query("SELECT f.id, f.partner1_id, f.partner2_id, (SELECT MIN(e.year) FROM events e WHERE e.family_id=f.id) AS my, (SELECT pl.name FROM events e JOIN places pl ON pl.id=e.place_id WHERE e.family_id=f.id LIMIT 1) AS place FROM families f WHERE f.id IN ($in)") as $f) { $famRows[(int) $f['id']] = $f; }
    }
    $ppl = i36a_people($pdo, array_merge(...array_map(static fn($f) => [(int) $f['partner1_id'], (int) $f['partner2_id']], array_values($famRows) ?: [['partner1_id' => 0, 'partner2_id' => 0]])));
    $items = [];
    foreach ($hits as $h) {
        $f = $famRows[$h['family_id']] ?? null; if (!$f) { continue; }
        $parents = array_values(array_filter([$ppl[(int) $f['partner1_id']] ?? null, $ppl[(int) $f['partner2_id']] ?? null]));
        $kidsOpen = static fn($k) => !(i36a_living(['living_status' => $k['living_status']], $k['byear'] === null ? null : (int) $k['byear']) || !empty($k['is_private']));
        if ($kiosk && (array_filter($parents, static fn($p) => !i36a_open($p)) || array_filter($h['kids'], static fn($k) => !$kidsOpen($k)))) { continue; } // 🔒 consultation : une famille avec un vivant n'apparaît pas
        $hit = array_flip($h['idx']);
        $items[] = ['family_id' => $h['family_id'], 'score' => $h['score'], 'of' => count($want),
            'parents' => array_map(static fn($p) => ['id' => $p['id'], 'name' => $p['name'], 'by' => $p['by'], 'dy' => $p['dy'], 'gender' => $p['gender']], $parents),
            'children' => array_map(static fn($k, $i) => ['id' => (int) $k['id'], 'first' => trim((string) $k['first_name']) ?: '?', 'by' => $k['byear'] === null ? null : (int) $k['byear'], 'hit' => isset($hit[$i])], $h['kids'], array_keys($h['kids'])),
            'year' => $f['my'] === null ? null : (int) $f['my'], 'place' => (string) ($f['place'] ?? '')];
        if (count($items) >= 40) { break; }
    }
    return ['items' => $items, 'want' => $want, 'ordered' => $ordered, 'gaps' => $gaps, 'kiosk' => $kiosk];
}

/* ═════════ 🎲 Le contrôle au hasard ═════════ */
function i36a_sample(PDO $pdo, array $q): array
{
    if (i36a_kiosk()) { return ['kiosk' => true, 'items' => []]; }
    $theme = array_key_exists((string) ($q['theme'] ?? ''), I36A_SAMPLE_THEMES) ? (string) $q['theme'] : 'marriages';
    $n = max(1, min(20, (int) ($q['n'] ?? I36A_SAMPLE)));
    $tags = ['births' => "'BIRT','CHR','BAPM'", 'deaths' => "'DEAT','BURI'", 'marriages' => "'MARR'"][$theme] ?? '';
    $items = []; $pool = 0;
    if ($theme === 'parents') {
        $pool = (int) $pdo->query('SELECT COUNT(*) FROM family_children')->fetchColumn();
        $rows = $pdo->query("SELECT fc.child_id, fc.family_id FROM family_children fc ORDER BY random() LIMIT $n")->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $r) {
            $s = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $s->execute([(int) $r['family_id']]); $f = $s->fetch(PDO::FETCH_ASSOC) ?: []; $s->closeCursor();
            $pp = i36a_people($pdo, [(int) $r['child_id'], (int) ($f['partner1_id'] ?? 0), (int) ($f['partner2_id'] ?? 0)]);
            $c = $pp[(int) $r['child_id']] ?? null; if (!$c) { continue; }
            $par = array_values(array_filter([$pp[(int) ($f['partner1_id'] ?? 0)] ?? null, $pp[(int) ($f['partner2_id'] ?? 0)] ?? null]));
            $src = $pdo->prepare("SELECT s.title, sl.page FROM source_links sl JOIN sources s ON s.id=sl.source_record_id WHERE (sl.entity_type='person' AND sl.entity_id=?) OR (sl.entity_type='family' AND sl.entity_id=?) LIMIT 4");
            $src->execute([(int) $r['child_id'], (int) $r['family_id']]); $srcs = $src->fetchAll(PDO::FETCH_ASSOC); $src->closeCursor();
            $items[] = ['key' => 'fc:' . (int) $r['child_id'] . ':' . (int) $r['family_id'], 'label' => $c['name'] . ($c['by'] ? ' (' . $c['by'] . ')' : '') . ', enfant de ' . (implode(' et ', array_map(static fn($p) => $p['name'], $par)) ?: '?'),
                'person_id' => $c['id'], 'date' => '', 'place' => '', 'sources' => array_map(static fn($x) => trim($x['title'] . ($x['page'] ? ', ' . $x['page'] : '')), $srcs)];
        }
    } else {
        $pool = (int) $pdo->query("SELECT COUNT(*) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ($tags)")->fetchColumn();
        $rows = $pdo->query("SELECT e.id, e.person_id, e.family_id, e.date_text, e.year, pl.name AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
            WHERE t.gedcom_tag IN ($tags) ORDER BY random() LIMIT $n")->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $r) {
            $ids = [(int) $r['person_id']]; $fam = null;
            if ($r['family_id']) { $s = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $s->execute([(int) $r['family_id']]); $fam = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor(); if ($fam) { $ids = [(int) $fam['partner1_id'], (int) $fam['partner2_id']]; } }
            $pp = i36a_people($pdo, $ids);
            $names = array_values(array_filter(array_map(static fn($i) => $pp[$i]['name'] ?? null, $ids)));
            $src = $pdo->prepare("SELECT s.title, sl.page FROM source_links sl JOIN sources s ON s.id=sl.source_record_id WHERE sl.entity_type='event' AND sl.entity_id=? LIMIT 4");
            $src->execute([(int) $r['id']]); $srcs = $src->fetchAll(PDO::FETCH_ASSOC); $src->closeCursor();
            $items[] = ['key' => 'ev:' . (int) $r['id'], 'label' => implode(' × ', $names) ?: 'Personne sans nom', 'person_id' => (int) ($ids[0] ?? 0) ?: (int) ($ids[1] ?? 0),
                'event_id' => (int) $r['id'], 'date' => trim((string) $r['date_text']) ?: ($r['year'] ? (string) $r['year'] : ''), 'place' => (string) ($r['place'] ?? ''),
                'sources' => array_map(static fn($x) => trim($x['title'] . ($x['page'] ? ', ' . $x['page'] : '')), $srcs)];
        }
    }
    return ['kiosk' => false, 'theme' => $theme, 'n' => $n, 'pool' => $pool, 'items' => $items, 'history' => i36a_sample_history($pdo)];
}
function i36a_sample_history(PDO $pdo): array
{
    if (!i36a_has($pdo, 'random_checks')) { return []; }
    $out = [];
    foreach ($pdo->query("SELECT draw, theme, MIN(checked_at) AS at, COUNT(*) AS n, SUM(verdict='ok') AS ok, SUM(verdict='wrong') AS wrong, SUM(verdict='nosource') AS nosource
        FROM random_checks GROUP BY draw ORDER BY at DESC LIMIT 12") as $r) {
        $out[] = ['draw' => (string) $r['draw'], 'theme' => (string) $r['theme'], 'at' => jour_note((string) $r['at']), 'n' => (int) $r['n'], 'ok' => (int) $r['ok'], 'wrong' => (int) $r['wrong'], 'nosource' => (int) $r['nosource']];
    }
    return $out;
}
function i36a_sample_mark(PDO $pdo, array $d): array
{
    i36a_schema($pdo);
    $draw = preg_replace('/[^a-z0-9]/', '', (string) ($d['draw'] ?? '')); if ($draw === '') { throw new RuntimeException('Tirage inconnu.'); }
    $theme = array_key_exists((string) ($d['theme'] ?? ''), I36A_SAMPLE_THEMES) ? (string) $d['theme'] : 'marriages';
    $key = mb_substr((string) ($d['key'] ?? ''), 0, 60); $verdict = in_array($d['verdict'] ?? '', ['ok', 'wrong', 'nosource'], true) ? (string) $d['verdict'] : '';
    $s = $pdo->prepare('SELECT verdict, note FROM random_checks WHERE draw=? AND item_key=?'); $s->execute([$draw, $key]); $before = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor();
    if ($verdict === '') { $pdo->prepare('DELETE FROM random_checks WHERE draw=? AND item_key=?')->execute([$draw, $key]); }
    else {
        $pdo->prepare('INSERT INTO random_checks(draw, theme, item_key, label, verdict, note) VALUES(?,?,?,?,?,?) ON CONFLICT(draw, item_key) DO UPDATE SET verdict=excluded.verdict, note=excluded.note, checked_at=CURRENT_TIMESTAMP')
            ->execute([$draw, $theme, $key, mb_substr((string) ($d['label'] ?? ''), 0, 200), $verdict, mb_substr((string) ($d['note'] ?? ''), 0, 500)]);
    }
    return ['ok' => true, 'before' => $before, 'history' => i36a_sample_history($pdo)];
}

/* ═════════ 🌳 Deux branches côte à côte ═════════ */
function i36a_branch(PDO $pdo, array $q): array
{
    $root = safe_int($q['id'] ?? 0);
    if (!$root && in_array($q['side'] ?? '', ['2', '3'], true)) { // par défaut : le père (2) et la mère (3) de la personne de départ
        $root = (int) (array_search((int) $q['side'], i36a_sosas($pdo), true) ?: 0);
    }
    if (!$root || !function_exists('sosa_positions')) { return ['id' => 0]; }
    $kiosk = i36a_kiosk();
    $pos = sosa_positions($pdo, $root, 40000);
    $ids = array_keys($pos['personSosas'] ?? []);
    $pp = i36a_people($pdo, $ids);
    $rootP = $pp[$root] ?? (i36a_people($pdo, [$root])[$root] ?? null);
    if ($kiosk && $rootP && !i36a_open($rootP)) { return ['id' => $root, 'hidden' => true]; }
    $shown = array_values(array_filter($pp, static fn($p) => !$kiosk || i36a_open($p)));
    $sid = array_map(static fn($p) => $p['id'], $shown);
    $n = count($sid); $sourced = 0; $jobs = []; $places = []; $ages = []; $surnames = []; $gens = 0; $missingParents = 0;
    foreach ($pos['personSosas'] as $pid => $list) { $gens = max($gens, (int) floor(log((int) min($list), 2)) + 1); }
    foreach (array_chunk($sid, 700) as $chunk) {
        $in = implode(',', $chunk);
        $src = array_flip(array_map('intval', $pdo->query("SELECT DISTINCT sl.entity_id FROM source_links sl WHERE sl.entity_type='person' AND sl.entity_id IN ($in)
            UNION SELECT DISTINCT e.person_id FROM events e JOIN source_links sl ON sl.entity_type='event' AND sl.entity_id=e.id WHERE e.person_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN)));
        $sourced += count(array_intersect_key(array_flip($chunk), $src));
        foreach ($pdo->query("SELECT e.person_id, t.gedcom_tag, COALESCE(e.description,'') AS d, COALESCE(e.title,'') AS ti, COALESCE(pl.name,'') AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id IN ($in)") as $e) {
            if ($e['place'] !== '') { $places[trim(explode(',', (string) $e['place'])[0])] = true; }
            if ($e['gedcom_tag'] === 'OCCU') { $j = mb_strtolower(trim((string) ($e['d'] ?: $e['ti']))); if ($j !== '') { $jobs[$j] = ($jobs[$j] ?? 0) + 1; } }
        }
        $has = array_flip(array_map('intval', $pdo->query("SELECT DISTINCT child_id FROM family_children WHERE child_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN)));
        $missingParents += count(array_diff_key(array_flip($chunk), $has));
    }
    foreach ($shown as $p) {
        if ($p['occupation'] !== '') { $j = mb_strtolower($p['occupation']); $jobs[$j] = ($jobs[$j] ?? 0) + 1; }
        if ($p['by'] && $p['dy'] && $p['dy'] >= $p['by'] && $p['dy'] - $p['by'] < 115) { $ages[] = $p['dy'] - $p['by']; }
        if ($p['last'] !== '') { $k = mb_strtoupper($p['last']); $surnames[$k] = ($surnames[$k] ?? 0) + 1; }
    }
    arsort($jobs); arsort($surnames);
    return ['id' => $root, 'name' => $rootP['name'] ?? '', 'last' => $rootP['last'] ?? '', 'ancestors' => $n, 'generations' => $gens,
        'sourced' => $sourced, 'sourced_pct' => $n ? (int) round($sourced * 100 / $n) : 0, 'no_parents' => $missingParents,
        'jobs' => array_slice(array_keys($jobs), 0, 4), 'places' => count($places), 'surnames' => array_slice(array_keys($surnames), 0, 4),
        'age' => $ages ? (int) round(array_sum($ages) / count($ages)) : null, 'ages_n' => count($ages), 'kiosk' => $kiosk];
}

/* ═════════ 🏘 Deux villages d'origine côte à côte ═════════ */
function i36a_village(PDO $pdo, array $q): array
{
    $pid = safe_int($q['place_id'] ?? 0);
    $s = $pdo->prepare('SELECT id, name, county, country FROM places WHERE id=?'); $s->execute([$pid]); $pl = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$pl) { return ['id' => 0]; }
    $kiosk = i36a_kiosk();
    // le lieu et ses lieux précis (même nom avant la virgule) : « Valombre » et « Valombre, Corrèze »
    $base = trim(explode(',', (string) $pl['name'])[0]);
    $s = $pdo->prepare("SELECT id FROM places WHERE id=? OR lower(trim(name))=lower(?) OR lower(name) LIKE lower(?)"); $s->execute([$pid, $base, $base . ',%']);
    $pids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
    $in = implode(',', $pids ?: [0]);
    $rows = $pdo->query("SELECT e.id, e.person_id, e.family_id, e.year, t.gedcom_tag, COALESCE(e.description,'') AS d, COALESCE(e.title,'') AS ti,
            (SELECT COUNT(*) FROM source_links sl WHERE sl.entity_type='event' AND sl.entity_id=e.id) AS nsrc
        FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.place_id IN ($in)")->fetchAll(PDO::FETCH_ASSOC);
    $persons = []; $famIds = []; $years = []; $srcYears = []; $jobs = [];
    foreach ($rows as $r) {
        if ($r['person_id']) { $persons[(int) $r['person_id']] = true; }
        if ($r['family_id']) { $famIds[(int) $r['family_id']] = true; }
        if ($r['year']) { $years[] = (int) $r['year']; if ((int) $r['nsrc'] > 0) { $srcYears[] = (int) $r['year']; } }
        if ($r['gedcom_tag'] === 'OCCU') { $j = mb_strtolower(trim((string) ($r['d'] ?: $r['ti']))); if ($j !== '') { $jobs[$j] = ($jobs[$j] ?? 0) + 1; } }
    }
    if ($famIds) { foreach ($pdo->query('SELECT partner1_id, partner2_id FROM families WHERE id IN (' . implode(',', array_keys($famIds)) . ')') as $f) { foreach ([(int) $f['partner1_id'], (int) $f['partner2_id']] as $x) { if ($x) { $persons[$x] = true; } } } }
    $pp = i36a_people($pdo, array_keys($persons));
    $shown = array_filter($pp, static fn($p) => !$kiosk || i36a_open($p));
    $surn = [];
    foreach ($shown as $p) {
        if ($p['last'] !== '') { $k = mb_strtoupper($p['last']); $surn[$k] = ($surn[$k] ?? 0) + 1; }
        if ($p['occupation'] !== '') { $j = mb_strtolower($p['occupation']); $jobs[$j] = ($jobs[$j] ?? 0) + 1; }
    }
    arsort($surn); arsort($jobs);
    sort($years); sort($srcYears);
    $sosa = i36a_sosas($pdo);
    $anc = count(array_intersect_key($shown, $sosa));
    return ['id' => (int) $pl['id'], 'name' => (string) $pl['name'], 'county' => (string) $pl['county'], 'country' => (string) $pl['country'],
        'persons' => count($shown), 'ancestors' => $anc, 'events' => count($rows), 'families' => array_slice(array_keys($surn), 0, 5), 'jobs' => array_slice(array_keys($jobs), 0, 4),
        'first' => $years[0] ?? null, 'last' => $years ? end($years) : null, 'src_first' => $srcYears[0] ?? null, 'src_last' => $srcYears ? end($srcYears) : null,
        'sourced' => count($srcYears), 'kiosk' => $kiosk];
}

/* ═════════ l'aiguillage (api.php) ═════════ */
function i36a_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    if (!$isWrite) {
        $r = match ($action) {
            'i36a_this_day' => i36a_this_day($pdo, $_GET),
            'i36a_forgotten' => i36a_forgotten($pdo, $_GET),
            'i36a_closures' => i36a_closures($pdo, $_GET),
            'i36a_chapters' => i36a_chapters($pdo, $_GET),
            'i36a_family_names' => i36a_family_names($pdo, $_GET),
            'i36a_sample' => i36a_sample($pdo, $_GET),
            'i36a_branch' => i36a_branch($pdo, $_GET),
            'i36a_village' => i36a_village($pdo, $_GET),
            'i36a_dm' => ['codes' => i36a_dm((string) ($_GET['name'] ?? ''))],
            default => null,
        };
        if ($r === null) { json_response(['error' => 'Action inconnue.'], 404); }
        json_response($r);
    }
    $r = match ($action) {
        'i36a_forgotten_snooze' => i36a_forgotten_snooze($pdo, $payload),
        'i36a_closure_save' => i36a_closure_save($pdo, $payload),
        'i36a_closure_delete' => i36a_closure_delete($pdo, $payload),
        'i36a_chapter_save' => i36a_chapter_save($pdo, $payload),
        'i36a_chapter_delete' => i36a_chapter_delete($pdo, $payload),
        'i36a_sample_mark' => i36a_sample_mark($pdo, $payload),
        default => null,
    };
    if ($r === null) { json_response(['error' => 'Action inconnue.'], 404); }
    json_response($r);
}
