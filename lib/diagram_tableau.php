<?php
declare(strict_types=1);

/**
 * LCNDA — 📊 Diagrammes « tableau » (assets/js/heritage-diagram-tableau.js) et 🌀 spirale au jour / à la semaine / à l'an
 * (assets/js/heritage-diagram-genea.js) : ce que anim_people ne donne pas (les dates au jour près, les portraits, les heures).
 * GET api.php?action=diagram_tableau&what=…  — lecture seule : rien n'est écrit, aucune table n'est créée (une table absente
 * donne une liste vide). Tout est borné.
 *  - spiral  src=births|marriages|events|photos|work : les naissances au jour près (nom, enfants), l'heure des photos (dates EXIF lues par
 *            🗺 Photos sur la carte : photo_media_geo.taken_at — rien n'est inventé), l'heure des séances de recherche
 *            (⏱ chronomètre des enquêtes : investigation_time_log ; sinon l'heure des modifications du journal) ;
 *  - sr      preset=longest|prolific|documented : le classement strié (25 lignes au plus) et le portrait (data:, 160 px) ;
 *  - sf      src=ancestors|marriages|births|noel : la forme et la chute (une unité par ancêtre ou par mariage) ;
 *  - vt      src=names|trades|places|sources : le cercle en alvéoles (groupe → sous-groupe → élément, valeur) ;
 *  - dates   : les naissances, mariages et décès datés au jour près, sans nom (l'affiche de données) ;
 *  - kpis    : quelques nombres de la base (l'affiche de données).
 * Confidentialité : une personne vivante ou une fiche confidentielle n'est jamais prise, ni nommée, ni comptée, dans l'app comme
 * en consultation 🔒 ou pour un invité ; une photo reliée à l'une d'elles n'est jamais donnée ni comptée.
 */

require_once __DIR__ . '/dates_feter.php'; // df_hidden_people

const DTAB_WHAT = ['spiral', 'sr', 'sf', 'vt', 'dates', 'kpis'];
const DTAB_MONTHS = ['janvier' => 1, 'janv' => 1, 'jan' => 1, 'fevrier' => 2, 'fevr' => 2, 'fev' => 2, 'feb' => 2, 'mars' => 3, 'mar' => 3, 'avril' => 4, 'avr' => 4, 'apr' => 4,
    'mai' => 5, 'may' => 5, 'juin' => 6, 'jun' => 6, 'juillet' => 7, 'juil' => 7, 'jul' => 7, 'aout' => 8, 'aug' => 8, 'septembre' => 9, 'sept' => 9, 'sep' => 9,
    'octobre' => 10, 'oct' => 10, 'novembre' => 11, 'nov' => 11, 'decembre' => 12, 'dec' => 12];

function dtab_table(PDO $pdo, string $t): bool
{
    static $c = [];
    if (!isset($c[$t])) { $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]); $c[$t] = (bool) $s->fetchColumn(); }
    return $c[$t];
}

function dtab_col(PDO $pdo, string $t, string $col): bool
{
    static $c = [];
    if (!isset($c[$t])) { $c[$t] = []; try { foreach ($pdo->query("PRAGMA table_info($t)") as $r) { $c[$t][] = (string) $r['name']; } } catch (Throwable) {} }
    return in_array($col, $c[$t], true);
}

function dtab_mdays(int $y, int $m): int
{
    return [31, ($y % 4 === 0 && $y % 100 !== 0) || $y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][$m - 1];
}

/** « 7 mai 1925 », « 1925-05-07 », « 07/05/1925 », « 7 MAY 1925 » → [a, m, j] ; null si la date n'est pas sûre au jour près */
function dtab_ymd(string $s): ?array
{
    $s = trim(mb_strtolower($s));
    if ($s === '' || preg_match('/\b(vers|avant|apr[eè]s|entre|environ|abt|bef|aft|bet|est|cal|from|to|ou)\b|~|\?/u', $s)) { return null; }
    $t = strtr($s, ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'û' => 'u', 'ô' => 'o', 'à' => 'a', '1er' => '1']);
    $ok = static fn(int $y, int $m, int $d): ?array => ($y >= 1000 && $y <= 2100 && $m >= 1 && $m <= 12 && $d >= 1 && $d <= dtab_mdays($y, $m)) ? [$y, $m, $d] : null;
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $t, $m)) { return $ok((int) $m[1], (int) $m[2], (int) $m[3]); }
    if (preg_match('/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/', $t, $m)) { return $ok((int) $m[3], (int) $m[2], (int) $m[1]); }
    if (preg_match('/^(?:le\s+)?(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})$/', $t, $m) && isset(DTAB_MONTHS[$m[2]])) { return $ok((int) $m[3], DTAB_MONTHS[$m[2]], (int) $m[1]); }
    return null;
}

/** [id => 'living'|'private'] */
function dtab_hidden(PDO $pdo): array
{
    static $h = null;
    return $h ??= df_hidden_people($pdo);
}

/**
 * La base, sans vivant ni fiche confidentielle (ni animal) :
 *  people [id => [name, l, g, by, dy, b ([a, m, j] ou null), d, fa, mo]], kids [parent => [enfant…]], fams [id => [p1, p2, [a, m, j]|null, année]]
 */
function dtab_base(PDO $pdo): array
{
    static $B = null;
    if ($B !== null) { return $B; }
    $h = dtab_hidden($pdo); $P = [];
    $kind = dtab_col($pdo, 'persons', 'kind') ? " WHERE COALESCE(kind,'human')<>'animal'" : '';
    foreach ($pdo->query("SELECT id, first_name, last_name, gender FROM persons$kind") as $r) {
        $id = (int) $r['id']; if (isset($h[$id])) { continue; }
        $name = trim(trim((string) $r['first_name']) . ' ' . mb_strtoupper(trim((string) $r['last_name'])));
        $P[$id] = ['name' => $name !== '' ? mb_substr($name, 0, 90) : 'Sans nom', 'l' => mb_strtoupper(trim((string) $r['last_name'])), 'g' => (string) $r['gender'], 'by' => null, 'dy' => null, 'b' => null, 'd' => null, 'fa' => 0, 'mo' => 0];
    }
    $q = $pdo->query("SELECT e.person_id, e.year, e.date_text, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI','CREM') ORDER BY (t.gedcom_tag IN ('BIRT','DEAT')) DESC, e.id");
    foreach ($q as $e) {
        $id = (int) $e['person_id']; if (!isset($P[$id])) { continue; }
        $k = in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true) ? 'b' : 'd'; $y = $e['year'] !== null ? (int) $e['year'] : null;
        if ($P[$id][$k . 'y'] === null && $y) { $P[$id][$k . 'y'] = $y; }
        if ($P[$id][$k] === null && ($ymd = dtab_ymd((string) $e['date_text']))) { $P[$id][$k] = $ymd; if ($P[$id][$k . 'y'] === null) { $P[$id][$k . 'y'] = $ymd[0]; } }
    }
    $fams = []; $kids = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) {
        $a = (int) $f['partner1_id']; $b = (int) $f['partner2_id'];
        if (($a && isset($h[$a])) || ($b && isset($h[$b]))) { continue; } // un couple avec un vivant ou une fiche confidentielle : jamais pris
        $fams[(int) $f['id']] = [$a, $b, null, null];
    }
    foreach ($pdo->query("SELECT e.family_id, e.year, e.date_text FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id IS NOT NULL AND t.gedcom_tag IN ('MARR','MRCI','MRRE') ORDER BY e.id") as $e) {
        $fid = (int) $e['family_id']; if (!isset($fams[$fid])) { continue; }
        if ($fams[$fid][3] === null && $e['year'] !== null) { $fams[$fid][3] = (int) $e['year']; }
        if ($fams[$fid][2] === null && ($ymd = dtab_ymd((string) $e['date_text']))) { $fams[$fid][2] = $ymd; $fams[$fid][3] ??= $ymd[0]; }
    }
    foreach ($pdo->query("SELECT fc.family_id, fc.child_id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id ORDER BY (fc.relation_to_partner1='biological') DESC, fc.id") as $r) {
        $c = (int) $r['child_id']; if (!isset($P[$c])) { continue; }
        foreach ([(int) $r['partner1_id'], (int) $r['partner2_id']] as $par) {
            if ($par && isset($P[$par]) && !in_array($c, $kids[$par] ?? [], true)) { $kids[$par][] = $c; }
        }
    }
    require_once __DIR__ . '/filiation.php'; // le même père et la même mère que partout
    foreach (filiation_parents($pdo) as $c => [$fa, $mo]) { if (isset($P[$c])) { $P[$c]['fa'] = isset($P[$fa]) ? $fa : 0; $P[$c]['mo'] = isset($P[$mo]) ? $mo : 0; } }
    return $B = ['people' => $P, 'kids' => $kids, 'fams' => $fams];
}

function dtab_season(int $m): int { return $m === 12 || $m <= 2 ? 0 : ($m <= 5 ? 1 : ($m <= 8 ? 2 : 3)); }

/** les médias reliés à une personne cachée (vivante ou confidentielle), directement ou par un événement, une famille, un portrait */
function dtab_hidden_media(PDO $pdo): array
{
    static $out = null;
    if ($out !== null) { return $out; }
    $h = dtab_hidden($pdo); $out = [];
    if (!$h || !dtab_table($pdo, 'media_links')) { return $out; }
    $fam = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    $ev = []; foreach ($pdo->query('SELECT id, person_id, family_id FROM events') as $e) { $ev[(int) $e['id']] = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []); }
    foreach ($pdo->query('SELECT media_id, entity_type, entity_id FROM media_links') as $l) {
        $id = (int) $l['entity_id'];
        $who = match ((string) $l['entity_type']) { 'person' => [$id], 'family' => $fam[$id] ?? [], 'event' => $ev[$id] ?? [], default => [] };
        foreach ($who as $p) { if ($p && isset($h[$p])) { $out[(int) $l['media_id']] = true; break; } }
    }
    foreach ($pdo->query('SELECT id, portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL') as $p) { if (isset($h[(int) $p['id']])) { $out[(int) $p['portrait_media_id']] = true; } }
    return $out;
}

/* ═════════ 🌀 la spirale ═════════ */
function dtab_spiral(PDO $pdo, string $src): array
{
    if ($src === 'births') {
        $B = dtab_base($pdo); $rows = [];
        foreach ($B['people'] as $id => $p) {
            if (!$p['b']) { continue; }
            [$y, $m, $d] = $p['b'];
            $rows[] = ['start' => sprintf('%04d-%02d-%02d', $y, $m, $d), 'label' => $p['name'], 'value' => (string) count($B['kids'][$id] ?? []), 'season' => (string) dtab_season($m), 'ref' => 'person:' . $id];
            if (count($rows) >= 3000) { break; }
        }
        usort($rows, static fn($a, $b) => strcmp($a['start'], $b['start']));
        return ['rows' => $rows];
    }
    if ($src === 'marriages' || $src === 'events') {
        $B = dtab_base($pdo); $P = $B['people']; $rows = [];
        $add = static function (array $ymd, string $label, string $kind, string $ref) use (&$rows): void {
            [$y, $m, $d] = $ymd; $rows[] = ['start' => sprintf('%04d-%02d-%02d', $y, $m, $d), 'label' => $label, 'kind' => $kind, 'value' => ($m === 12 && $d >= 24 && $d <= 26) ? '1' : '0', 'ref' => $ref];
        };
        foreach ($B['fams'] as [$a, $b, $ymd]) { if ($ymd && isset($P[$a], $P[$b])) { $add($ymd, $P[$a]['name'] . ' × ' . $P[$b]['name'], 'Mariage', ''); } }
        if ($src === 'events') { foreach ($P as $id => $p) { if ($p['b']) { $add($p['b'], $p['name'], 'Naissance', 'person:' . $id); } if ($p['d']) { $add($p['d'], $p['name'], 'Décès', 'person:' . $id); } } }
        usort($rows, static fn($x, $y) => strcmp($x['start'], $y['start']));
        if ($src === 'marriages') { foreach ($rows as &$r) { $r['value'] = ''; } unset($r); }
        return ['rows' => array_slice($rows, 0, 3000)];
    }
    if ($src === 'photos') {
        if (!dtab_table($pdo, 'photo_media_geo')) { return ['rows' => [], 'none' => 'exif']; }
        $bad = dtab_hidden_media($pdo); $rows = [];
        foreach ($pdo->query("SELECT g.media_id, g.taken_at FROM photo_media_geo g JOIN media m ON m.id=g.media_id WHERE TRIM(COALESCE(g.taken_at,''))<>'' ORDER BY g.taken_at LIMIT 20000") as $r) {
            if (isset($bad[(int) $r['media_id']]) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/', (string) $r['taken_at'], $m)) { continue; }
            $rows[] = ['start' => "$m[1]-$m[2]-$m[3] $m[4]:$m[5]", 'label' => '', 'value' => ''];
            if (count($rows) >= 3000) { break; }
        }
        return ['rows' => $rows];
    }
    // ⏱ les séances chronométrées des enquêtes ; sinon, les heures où des fiches ont été modifiées (journal)
    $rows = []; $from = 'clock';
    if (dtab_table($pdo, 'investigation_time_log')) {
        $h = dtab_hidden($pdo); $inv = [];
        foreach ($pdo->query('SELECT id, person_id FROM investigations') as $r) { $inv[(int) $r['id']] = (int) $r['person_id']; }
        foreach ($pdo->query("SELECT investigation_id, started, seconds FROM investigation_time_log WHERE TRIM(COALESCE(started,''))<>'' ORDER BY started LIMIT 20000") as $r) {
            $pid = $inv[(int) $r['investigation_id']] ?? 0; if ($pid && isset($h[$pid])) { continue; }
            if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/', (string) $r['started'], $m)) { continue; }
            $rows[] = ['start' => "$m[1]-$m[2]-$m[3] $m[4]:$m[5]", 'label' => '', 'value' => (string) max(1, (int) round((int) $r['seconds'] / 60))];
            if (count($rows) >= 3000) { break; }
        }
    }
    if (!$rows && dtab_table($pdo, 'change_log')) {
        $from = 'log'; $h = dtab_hidden($pdo); $seen = [];
        foreach ($pdo->query("SELECT entity_type, entity_id, created_at FROM change_log WHERE TRIM(COALESCE(created_at,''))<>'' ORDER BY id DESC LIMIT 60000") as $r) {
            if ($r['entity_type'] === 'person' && isset($h[(int) $r['entity_id']])) { continue; }
            if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/', (string) $r['created_at'], $m)) { continue; }
            $k = "$m[1]-$m[2]-$m[3] $m[4]"; $seen[$k] = ($seen[$k] ?? 0) + 1; // une heure où l'on a travaillé = une séance
        }
        ksort($seen);
        foreach (array_slice($seen, -3000, null, true) as $k => $n) { $rows[] = ['start' => $k . ':00', 'label' => '', 'value' => (string) $n]; }
    }
    return ['rows' => $rows, 'from' => $from];
}

/* ═════════ 🏁 le classement strié ═════════ */
function dtab_photo(PDO $pdo, int $pid): string
{
    static $portrait = null, $first = null, $st = null;
    if ($portrait === null) {
        $portrait = []; $first = [];
        foreach ($pdo->query('SELECT id, portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL') as $r) { $portrait[(int) $r['id']] = (int) $r['portrait_media_id']; }
        if (dtab_table($pdo, 'media_links')) {
            foreach ($pdo->query("SELECT ml.entity_id, ml.media_id FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type='person' AND m.media_type IN ('image','photo','portrait') ORDER BY ml.position, ml.id") as $r) { $first[(int) $r['entity_id']] ??= (int) $r['media_id']; }
        }
        $st = $pdo->prepare('SELECT filename, thumbnail FROM media WHERE id=?');
    }
    $mid = $portrait[$pid] ?? $first[$pid] ?? 0; if (!$mid || isset(dtab_hidden_media($pdo)[$mid])) { return ''; }
    if (!function_exists('dl17_thumb')) { require_once __DIR__ . '/diagram_lot17.php'; }
    $st->execute([$mid]); $m = $st->fetch(PDO::FETCH_ASSOC);
    return $m ? dl17_thumb($m) : '';
}

function dtab_life(?int $by, ?int $dy): string { return trim(($by ?? '?') . '–' . ($dy ?? ''), '–'); }

/** les sources de chaque personne montrable (fiche, ses événements, ses couples) : [id => [[qualité 0-3 ou '', année]]] */
function dtab_links(PDO $pdo): array
{
    static $out = null;
    if ($out !== null) { return $out; }
    $out = []; if (!dtab_table($pdo, 'source_links')) { return $out; }
    $B = dtab_base($pdo); $P = $B['people'];
    $famWho = static fn(int $f) => array_values(array_filter(array_slice($B['fams'][$f] ?? [0, 0], 0, 2)));
    $ev = []; foreach ($pdo->query('SELECT id, person_id, family_id, year FROM events') as $e) { $ev[(int) $e['id']] = [$e['person_id'] !== null ? [(int) $e['person_id']] : $famWho((int) $e['family_id']), $e['year'] !== null ? (int) $e['year'] : null]; }
    foreach ($pdo->query("SELECT entity_type, entity_id, quality FROM source_links WHERE entity_type IN ('person','event','family') ORDER BY id LIMIT 200000") as $r) {
        $id = (int) $r['entity_id']; $q = trim((string) $r['quality']); $q = preg_match('/^[0-3]$/', $q) ? (int) $q : '';
        [$who, $y] = match ((string) $r['entity_type']) { 'person' => [[$id], null], 'event' => $ev[$id] ?? [[], null], default => [$famWho($id), null] };
        foreach ($who as $p) { if (isset($P[$p]) && count($out[$p] ?? []) < 400) { $out[$p][] = [$q, $y]; } }
    }
    return $out;
}

function dtab_sr(PDO $pdo, string $preset, bool $photos): array
{
    $B = dtab_base($pdo); $P = $B['people']; $cand = [];
    if ($preset === 'longest') {
        foreach ($P as $id => $p) { if ($p['by'] && $p['dy'] && $p['dy'] >= $p['by'] && $p['dy'] - $p['by'] <= 120) { $cand[$id] = $p['dy'] - $p['by']; } }
    } elseif ($preset === 'prolific') {
        foreach ($B['kids'] as $id => $k) { if (isset($P[$id]) && count($k) >= 1) { $cand[$id] = count($k); } }
    } else {
        foreach (dtab_links($pdo) as $id => $L) { if (isset($P[$id])) { $cand[$id] = count($L); } }
    }
    arsort($cand); $total = count($cand); $rows = [];
    foreach (array_slice($cand, 0, 25, true) as $id => $v) {
        $p = $P[$id]; $units = []; $right = [];
        $kids = array_values(array_filter($B['kids'][$id] ?? [], static fn($c) => isset($P[$c])));
        usort($kids, static fn($a, $b) => ($P[$a]['by'] ?? 9999) <=> ($P[$b]['by'] ?? 9999));
        if ($preset === 'longest') {
            for ($k = 0; $k < $v; $k++) { $yr = $p['by'] + $k; $n = 0; foreach ($kids as $c) { $cb = $P[$c]['by']; if ($cb && $cb <= $yr && $yr < $cb + 20 && (!$P[$c]['dy'] || $P[$c]['dy'] > $yr)) { $n++; } } $units[] = $n; }
            foreach ($kids as $c) { if ($P[$c]['by']) { $right[] = $P[$c]['by'] - $p['by']; } }
        } elseif ($preset === 'prolific') {
            foreach ($kids as $c) { $mo = $P[$c]['mo'] ?: ($p['g'] === 'female' ? $id : 0); $mb = $mo && isset($P[$mo]) ? $P[$mo]['by'] : null; $cb = $P[$c]['by']; $age = $mb && $cb ? $cb - $mb : null; $good = $age !== null && $age >= 10 && $age <= 60; $units[] = $good ? $age : ''; if ($good) { $right[] = $age; } }
        } else {
            foreach (dtab_links($pdo)[$id] ?? [] as [$q, $y]) { $units[] = $q; if ($y) { $right[] = $y; } }
        }
        $rows[] = ['name' => $p['name'], 'dates' => dtab_life($p['by'], $p['dy']), 'value' => (string) $v, 'units' => implode(' ', array_map('strval', $units)), 'right' => implode(' ', array_slice($right, 0, 400)), 'photo' => $photos ? dtab_photo($pdo, $id) : '', 'ref' => 'person:' . $id];
    }
    return ['rows' => $rows, 'total' => $total];
}

/* ═════════ 🎄 la forme et la chute ═════════ */
function dtab_sf(PDO $pdo, string $src): array
{
    $B = dtab_base($pdo); $P = $B['people']; $rows = [];
    if ($src === 'births') {
        foreach ($P as $id => $p) { if ($p['b']) { $rows[] = ['label' => $p['name'], 'year' => (string) $p['b'][0], 'cat' => (string) dtab_season($p['b'][1]), 'hit' => '', 'ref' => 'person:' . $id]; } }
        usort($rows, static fn($x, $y) => (int) $x['year'] <=> (int) $y['year']);
        return ['rows' => array_slice($rows, 0, 3000), 'total' => count($rows)];
    }
    if ($src === 'noel') { // chaque naissance, mariage, décès daté au jour près ; allumé : du 24 au 26 décembre
        $x = static fn(array $ymd) => $ymd[1] === 12 && $ymd[2] >= 24 && $ymd[2] <= 26 ? '1' : '';
        foreach ($P as $id => $p) { foreach (['b' => 0, 'd' => 2] as $k => $c) { if ($p[$k]) { $rows[] = ['label' => $p['name'], 'year' => (string) $p[$k][0], 'cat' => (string) $c, 'hit' => $x($p[$k]), 'ref' => 'person:' . $id]; } } }
        foreach ($B['fams'] as [$a, $b, $ymd]) { if ($ymd && isset($P[$a], $P[$b])) { $rows[] = ['label' => $P[$a]['name'] . ' × ' . $P[$b]['name'], 'year' => (string) $ymd[0], 'cat' => '1', 'hit' => $x($ymd)]; } }
        usort($rows, static fn($u, $v) => ((int) $v['hit'] <=> (int) $u['hit']) ?: ((int) $u['year'] <=> (int) $v['year'])); // les Noëls d'abord : jamais coupés par la limite
        return ['rows' => array_slice($rows, 0, 3000), 'total' => count($rows)];
    }
    if ($src === 'marriages') {
        foreach ($B['fams'] as [$a, $b, $ymd]) {
            if (!$ymd || !isset($P[$a], $P[$b])) { continue; }
            $rows[] = ['label' => $P[$a]['name'] . ' × ' . $P[$b]['name'], 'year' => (string) $ymd[0], 'cat' => (string) dtab_season($ymd[1]), 'hit' => ''];
            if (count($rows) >= 3000) { break; }
        }
        usort($rows, static fn($x, $y) => (int) $x['year'] <=> (int) $y['year']);
        return ['rows' => $rows, 'total' => count($rows)];
    }
    // les ancêtres de la personne de départ ; s'ils sont trop peu : toutes les personnes de la base
    $root = 0; try { $root = (int) ($pdo->query('SELECT id FROM persons WHERE is_start=1 ORDER BY id LIMIT 1')->fetchColumn() ?: 0); } catch (Throwable) {}
    $ids = []; $todo = $root && isset($P[$root]) ? [[$root, 0]] : [];
    while ($todo && count($ids) < 20000) { [$id, $g] = array_shift($todo); if (isset($ids[$id])) { continue; } $ids[$id] = true; if ($g < 30) { foreach (['fa', 'mo'] as $k) { if ($P[$id][$k] && isset($P[$P[$id][$k]])) { $todo[] = [$P[$id][$k], $g + 1]; } } } }
    $scope = 'ancestors';
    $pick = static fn(array $L) => array_values(array_filter($L, static fn($id) => $P[$id]['by'] && $P[$id]['dy'] && $P[$id]['dy'] >= $P[$id]['by']));
    $L = $pick(array_keys($ids));
    if (count($L) < 5) { $L = $pick(array_keys($P)); $scope = 'all'; }
    foreach ($L as $id) {
        $age = $P[$id]['dy'] - $P[$id]['by'];
        $rows[] = ['label' => $P[$id]['name'], 'year' => (string) $P[$id]['by'], 'cat' => (string) ($age < 5 ? 0 : ($age < 40 ? 1 : ($age < 70 ? 2 : 3))), 'hit' => '', 'ref' => 'person:' . $id];
    }
    usort($rows, static fn($x, $y) => (int) $x['year'] <=> (int) $y['year']);
    return ['rows' => array_slice($rows, 0, 3000), 'total' => count($rows), 'scope' => $scope];
}

/* ═════════ ⬡ le cercle en alvéoles ═════════ */
function dtab_vt(PDO $pdo, string $src): array
{
    $B = dtab_base($pdo); $P = $B['people']; $rows = [];
    if ($src === 'names') {
        $cnt = []; foreach ($P as $p) { if ($p['l'] !== '') { $cnt[$p['l']] = ($cnt[$p['l']] ?? 0) + 1; } }
        arsort($cnt); $top = array_slice(array_keys($cnt), 0, 8);
        $founder = static function (int $id) use ($P): int { $seen = []; while (($fa = $P[$id]['fa']) && isset($P[$fa]) && $P[$fa]['l'] === $P[$id]['l'] && !isset($seen[$fa])) { $seen[$fa] = 1; $id = $fa; } return $id; };
        $list = []; $others = [];
        foreach ($P as $id => $p) {
            if ($p['l'] === '') { continue; }
            if (!in_array($p['l'], $top, true)) { $others[$p['l']] = ($others[$p['l']] ?? 0) + 1; continue; }
            $f = $founder($id);
            $list[] = ['group' => $p['l'], 'sub' => '◇ ' . $P[$f]['name'] . ($P[$f]['by'] ? ' (' . $P[$f]['by'] . ')' : ''), 'name' => $p['name'], 'value' => '1', 'ref' => 'person:' . $id];
        }
        $agg = 0;
        if (count($list) > 500) { // trop de personnes : une alvéole par branche (son nombre de personnes), dit dans le diagramme
            $by = []; foreach ($list as $r) { $k = $r['group'] . "\x01" . $r['sub']; $by[$k] = ($by[$k] ?? 0) + 1; }
            $agg = count($list); $list = [];
            foreach ($by as $k => $n) { [$g, $s] = explode("\x01", $k, 2); $list[] = ['group' => $g, 'sub' => '', 'name' => $s, 'value' => (string) $n, 'ref' => '']; }
        }
        arsort($others); foreach (array_slice($others, 0, 30, true) as $n => $v) { $list[] = ['group' => 'Autres noms', 'sub' => '', 'name' => (string) $n, 'value' => (string) $v, 'ref' => '']; }
        return ['rows' => array_slice($list, 0, 600), 'aggregated' => $agg];
    }
    if ($src === 'trades') {
        $file = __DIR__ . '/metiers_carte.php'; $classify = null; $sectors = [];
        if (is_file($file)) { try { require_once $file; if (function_exists('metiers_classify')) { $classify = 'metiers_classify'; $sectors = metiers_sector_info(); } } catch (Throwable) {} }
        $by = []; $seen = [];
        $q = $pdo->query("SELECT e.person_id, COALESCE(NULLIF(TRIM(e.title),''), NULLIF(TRIM(e.description),''), '') AS o FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND (t.gedcom_tag='OCCU' OR t.slug IN ('occupation','profession','metier','métier'))");
        foreach ($q as $r) {
            $pid = (int) $r['person_id']; $txt = trim((string) $r['o']); if (!isset($P[$pid]) || $txt === '') { continue; }
            [, $name, , $sec] = $classify ? $classify($txt) : ['', mb_substr($txt, 0, 60), '', 'autre'];
            $name = $name !== '' ? (string) $name : mb_substr($txt, 0, 60); $k = $pid . "\x01" . $name; if (isset($seen[$k])) { continue; } $seen[$k] = 1;
            $g = (string) ($sectors[$sec][2] ?? 'Autres métiers'); $by[$g][$name] = ($by[$g][$name] ?? 0) + 1;
        }
        foreach ($by as $g => $L) { arsort($L); foreach (array_slice($L, 0, 40, true) as $n => $v) { $rows[] = ['group' => $g, 'sub' => '', 'name' => (string) $n, 'value' => (string) $v, 'ref' => '']; } }
        return ['rows' => array_slice($rows, 0, 600)];
    }
    if ($src === 'places') {
        $pl = []; foreach ($pdo->query('SELECT id, name, county, state, country FROM places') as $r) { $pl[(int) $r['id']] = $r; }
        $cnt = [];
        foreach ($pdo->query('SELECT person_id, family_id, place_id FROM events WHERE place_id IS NOT NULL') as $e) {
            $ok = $e['person_id'] !== null ? isset($P[(int) $e['person_id']]) : isset($B['fams'][(int) $e['family_id']]);
            $p = $pl[(int) $e['place_id']] ?? null; if (!$ok || !$p) { continue; }
            $parts = array_values(array_filter(array_map('trim', explode(',', (string) $p['name'])), 'strlen')); if (!$parts) { continue; }
            $country = trim((string) $p['country']) ?: (count($parts) > 2 ? end($parts) : 'Pays non noté');
            $dep = trim((string) $p['county']) ?: (count($parts) > 1 ? $parts[1] : 'Département non noté');
            $k = mb_substr($country, 0, 60) . "\x01" . mb_substr($dep, 0, 60) . "\x01" . mb_substr($parts[0], 0, 60);
            $cnt[$k] = ($cnt[$k] ?? 0) + 1;
        }
        arsort($cnt);
        foreach (array_slice($cnt, 0, 400, true) as $k => $v) { [$c, $d, $n] = explode("\x01", $k); $rows[] = ['group' => $c, 'sub' => $d, 'name' => $n, 'value' => (string) $v, 'ref' => '']; }
        return ['rows' => $rows];
    }
    // sources : sorte → source (le nombre de liens vers des personnes ou des couples montrables)
    if (!dtab_table($pdo, 'source_links')) { return ['rows' => []]; }
    if (!function_exists('dn2_src_type')) { require_once __DIR__ . '/diagram_nouveaux2.php'; }
    $TYPES = ['ec' => 'État civil', 'par' => 'Registres paroissiaux', 'not' => 'Notaires', 'cens' => 'Recensements', 'mil' => 'Militaire', 'aut' => 'Autres sources'];
    $ev = []; foreach ($pdo->query('SELECT id, person_id, family_id FROM events') as $e) { $ev[(int) $e['id']] = $e['person_id'] !== null ? isset($P[(int) $e['person_id']]) : isset($B['fams'][(int) $e['family_id']]); }
    $n = []; $title = [];
    $series = dtab_col($pdo, 'sources', 'archive_series') ? "COALESCE(s.archive_series,'')" : "''";
    foreach ($pdo->query("SELECT sl.source_record_id AS sid, sl.entity_type, sl.entity_id, COALESCE(s.title,'') AS title, $series AS ser FROM source_links sl JOIN sources s ON s.id=sl.source_record_id LIMIT 200000") as $r) {
        $id = (int) $r['entity_id'];
        $ok = match ((string) $r['entity_type']) { 'person' => isset($P[$id]), 'event' => $ev[$id] ?? false, 'family' => isset($B['fams'][$id]), default => false };
        if (!$ok) { continue; }
        $sid = (int) $r['sid']; $n[$sid] = ($n[$sid] ?? 0) + 1; $title[$sid] ??= [trim((string) $r['title']) ?: 'Source sans titre', (string) $r['ser']];
    }
    arsort($n);
    foreach (array_slice($n, 0, 300, true) as $sid => $v) { $t = dn2_src_type($title[$sid][0] . ' ' . $title[$sid][1], '', null); $rows[] = ['group' => $TYPES[$t] ?? 'Autres sources', 'sub' => '', 'name' => mb_substr($title[$sid][0], 0, 80), 'value' => (string) $v, 'ref' => '']; }
    return ['rows' => $rows];
}

/* ═════════ 🧩 l'affiche de données ═════════ */
function dtab_all_dates(PDO $pdo): array
{
    $B = dtab_base($pdo); $out = [];
    foreach ($B['people'] as $p) { foreach (['b', 'd'] as $k) { if ($p[$k]) { $out[] = [$k, ...$p[$k]]; } } }
    foreach ($B['fams'] as [$a, $b, $ymd]) { if ($ymd && isset($B['people'][$a], $B['people'][$b])) { $out[] = ['m', ...$ymd]; } }
    $life = [];
    foreach ($B['people'] as $p) { if ($p['by'] && $p['dy'] && $p['dy'] >= $p['by'] && $p['dy'] - $p['by'] <= 120) { $life[] = [$p['by'], $p['dy'] - $p['by']]; } }
    return ['rows' => array_slice($out, 0, 30000), 'lives' => array_slice($life, 0, 30000)];
}

function dtab_kpis(PDO $pdo): array
{
    $B = dtab_base($pdo); $P = $B['people'];
    $cnt = static fn(string $t) => dtab_table($pdo, $t) ? (int) $pdo->query("SELECT COUNT(*) FROM $t")->fetchColumn() : 0;
    $years = array_values(array_filter(array_merge(array_column($P, 'by'), array_column($P, 'dy'))));
    return ['persons' => count($P), 'families' => count($B['fams']), 'dated' => count(array_filter($P, static fn($p) => $p['by'])), 'places' => $cnt('places'), 'sources' => $cnt('sources'),
        'first' => $years ? min($years) : null, 'last' => $years ? max($years) : null, 'surnames' => count(array_unique(array_filter(array_column($P, 'l'))))];
}

function diagram_tableau_data(PDO $pdo, array $q): array
{
    $q = array_map(static fn($v) => is_scalar($v) ? (string) $v : '', $q);
    $what = (string) ($q['what'] ?? '');
    if (!in_array($what, DTAB_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    $pick = static function (string $k, array $ok) use ($q): string { $v = (string) ($q[$k] ?? $ok[0]); if ($v === '') { $v = $ok[0]; } if (!in_array($v, $ok, true)) { throw new LcndaBadInput('Valeur incorrecte : ' . $k . '.'); } return $v; };
    return match ($what) {
        'spiral' => dtab_spiral($pdo, $pick('src', ['births', 'marriages', 'events', 'photos', 'work'])),
        'sr' => dtab_sr($pdo, $pick('preset', ['longest', 'prolific', 'documented']), ($q['photos'] ?? '1') !== '0'),
        'sf' => dtab_sf($pdo, $pick('src', ['ancestors', 'marriages', 'births', 'noel'])),
        'vt' => dtab_vt($pdo, $pick('src', ['names', 'trades', 'places', 'sources'])),
        'dates' => dtab_all_dates($pdo),
        'kpis' => dtab_kpis($pdo),
    };
}
