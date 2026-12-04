<?php
declare(strict_types=1);

/**
 * 🧩 Les blocs « automatiques » de la page d'une enquête (assets/js/heritage-enquete-perso.js) : calculés ici, d'un seul appel,
 * seulement pour les blocs montrés (pas cachés, pas pliés). Rien n'est envoyé en ligne : on relit la base.
 *  GET api.php?action=enquetes_plus&op=blocks&id=<enquête>&keys=tree,lifeline,…
 *  - person      : la personne de l'enquête (nom, années, vivante / confidentielle → online_ok = des liens de recherche permis ?) ;
 *  - tree        : parents et grands-parents (3 générations) ;
 *  - lifeline    : ses événements datés et les trous (plus de ENQB_GAP ans sans aucun acte) ;
 *  - known_db    : naissance, mariage, décès, lieux, métiers, sources déjà rangées ;
 *  - homonyms    : même nom (sans accents), prénom proche, naissance à ±10 ans, lieu proche (comme les doublons du tableau de bord) ;
 *  - dna         : correspondances ADN de la personne et de sa branche (lib/dna.php) ;
 *  - context     : le monde autour (lib/monde_autour.php, world_around) et les communes qui ont changé (lib/commune_histoire.php) ;
 *  - map         : les lieux de la personne, des personnes liées et des pistes ;
 *  - needs       : les besoins des pistes (lib/connexions_besoins.php, cxn_investigation) ;
 *  - time        : le temps passé par semaine (table investigation_time_log, remplie par le chronomètre) ;
 *  - transcripts : actes de l'Atelier reliés aux pistes et ceux où la personne est relevée (lib/transcriptions.php) ;
 *  - sources     : sources de la personne et de ses événements, avec leur qualité ;
 *  - letters     : le Registre de courriers pour ces personnes (table courriers, colonne person_id) ;
 *  - fiches      : pour les blocs « comme dans les fiches » (perso.fb) « Personnes » et « Les personnes de la base qui… » : les personnes
 *                  (lib/topic_sheets.php, topic_auto_people : la même règle que les Fiches) ;
 *  - photos      : les enquêtes photo reliées à cette enquête (lib/enquete_photo.php, table photo_inquiry_links, sorte « investigation ») ;
 *  - kin, fan, variants, signatures, places_id, notaries, contradictions, day, registers, summary : lib/enquete_blocs2.php.
 * Essai : tests/test-enquete-blocs.js
 */

require_once __DIR__ . '/enquete_blocs2.php'; // 🧱 les 15 blocs de plus (frères et oncles, entourage, variantes du nom, signatures, lieux, notaires…)
const ENQB_KEYS = ['tree', 'lifeline', 'known_db', 'homonyms', 'dna', 'context', 'map', 'needs', 'time', 'transcripts', 'sources', 'letters', 'fiches', 'photos', ...ENQB2_KEYS];
const ENQB_GAP = 15; // un trou dans la frise : plus de 15 ans sans aucun acte connu

function enqb_has_table(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]); return (bool) $s->fetchColumn();
}

function enqb_has_col(PDO $pdo, string $t, string $c): bool
{
    try { return in_array($c, array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name'), true); } catch (Throwable $_) { return false; }
}

/** mode consultation ou appareil invité du réseau local (kiosk_state les réunit) */
function enqb_kiosk(): bool
{
    return function_exists('kiosk_state') && !empty(kiosk_state()['on']);
}

function enqb_year($text, $year): int
{
    if ((int) $year > 0) { return (int) $year; }
    return preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', (string) $text, $m) ? (int) $m[1] : 0;
}

/** ses événements (et ceux de ses couples), avec le lieu */
function enqb_events(PDO $pdo, int $pid): array
{
    $s = $pdo->prepare("SELECT e.id, e.scope, t.gedcom_tag AS tag, t.label, e.date_text, e.year, e.place_id, pl.name AS place, pl.latitude AS lat, pl.longitude AS lon, e.title, e.description
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE e.person_id=? OR e.family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?) ORDER BY e.year, e.id");
    $s->execute([$pid, $pid, $pid]);
    return array_map(static function ($r) {
        return ['id' => (int) $r['id'], 'tag' => (string) $r['tag'], 'label' => (string) $r['label'], 'date' => (string) $r['date_text'], 'year' => enqb_year($r['date_text'], $r['year']),
            'place_id' => (int) $r['place_id'], 'place' => (string) ($r['place'] ?? ''), 'lat' => $r['lat'] !== null && $r['lat'] !== '' ? (float) $r['lat'] : null, 'lon' => $r['lon'] !== null && $r['lon'] !== '' ? (float) $r['lon'] : null,
            'title' => (string) ($r['title'] ?? ''), 'description' => (string) ($r['description'] ?? '')];
    }, $s->fetchAll(PDO::FETCH_ASSOC));
}

/** une personne en bref : nom, années, vivante ou confidentielle ; online_ok : des liens de recherche en ligne sont permis */
function enqb_person(PDO $pdo, int $pid): ?array
{
    if ($pid <= 0) { return null; }
    $s = $pdo->prepare('SELECT id, first_name, last_name, gender, living_status, is_private FROM persons WHERE id=?'); $s->execute([$pid]);
    $p = $s->fetch(PDO::FETCH_ASSOC); if (!$p) { return null; }
    $y = $pdo->prepare("SELECT t.gedcom_tag, e.date_text, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI','CREM') ORDER BY e.id");
    $y->execute([$pid]); $b = 0; $bx = 0; $d = 0;
    foreach ($y->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $yy = enqb_year($r['date_text'], $r['year']); if (!$yy) { continue; }
        if ($r['gedcom_tag'] === 'BIRT' && !$b) { $b = $yy; } elseif (in_array($r['gedcom_tag'], ['CHR', 'BAPM'], true) && !$bx) { $bx = $yy; } elseif (in_array($r['gedcom_tag'], ['DEAT', 'BURI', 'CREM'], true) && !$d) { $d = $yy; }
    }
    $b = $b ?: $bx;
    $status = (string) $p['living_status']; $private = (int) $p['is_private'] === 1;
    // comme l'export (export_person_allowed) : vivant, ou statut inconnu, né il y a moins de 100 ans, sans décès connu
    $living = $status === 'living' || ($status !== 'deceased' && $b && $b > (int) date('Y') - 100 && !$d);
    return ['id' => (int) $p['id'], 'first' => trim((string) $p['first_name']), 'last' => trim((string) $p['last_name']), 'name' => trim($p['first_name'] . ' ' . $p['last_name']),
        'gender' => (string) $p['gender'], 'birth' => $b ?: null, 'death' => $d ?: null, 'living' => $living, 'private' => $private, 'online_ok' => !$living && !$private,
        'years' => $b || $d ? ($b ?: '?') . '–' . ($d ?: ($status === 'living' ? '' : '?')) : ''];
}

/** [père, mère] (identifiants, 0 si inconnu) */
function enqb_parents(PDO $pdo, int $pid): array
{
    if ($pid <= 0) { return [0, 0]; }
    $s = $pdo->prepare("SELECT f.partner1_id AS a, f.partner2_id AS b FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=?
        ORDER BY CASE WHEN fc.relation_to_partner1='biological' THEN 0 ELSE 1 END, fc.id LIMIT 1");
    $s->execute([$pid]); $r = $s->fetch(PDO::FETCH_ASSOC); if (!$r) { return [0, 0]; }
    $g = $pdo->prepare('SELECT gender FROM persons WHERE id=?');
    $father = 0; $mother = 0;
    foreach ([(int) $r['a'], (int) $r['b']] as $i => $x) {
        if (!$x) { continue; }
        $g->execute([$x]); $gen = (string) $g->fetchColumn();
        if ($gen === 'female' && !$mother) { $mother = $x; } elseif ($gen === 'male' && !$father) { $father = $x; } elseif ($i === 0 && !$father) { $father = $x; } elseif (!$mother) { $mother = $x; } else { $father = $father ?: $x; }
    }
    return [$father, $mother];
}

function enqb_mini(PDO $pdo, int $pid): ?array
{
    $p = enqb_person($pdo, $pid); if (!$p) { return null; }
    if (enqb_kiosk() && ($p['private'] || $p['living'])) { // 🔒 en consultation (ou appareil invité) : ni le nom ni les dates d'une fiche confidentielle ou d'un vivant
        return ['id' => 0, 'name' => $p['private'] ? 'Fiche confidentielle' : 'Personne vivante', 'years' => '', 'gender' => '', 'living' => $p['living'], 'private' => $p['private']];
    }
    return ['id' => $p['id'], 'name' => $p['name'] !== '' ? $p['name'] : '?', 'years' => $p['years'], 'gender' => $p['gender'], 'living' => $p['living'], 'private' => $p['private']];
}

function enqb_tree(PDO $pdo, int $pid): array
{
    [$f, $m] = enqb_parents($pdo, $pid);
    [$ff, $fm] = enqb_parents($pdo, $f); [$mf, $mm] = enqb_parents($pdo, $m);
    $mini = static fn($x) => $x ? enqb_mini($pdo, $x) : null;
    return ['gens' => [[$mini($pid)], [$mini($f), $mini($m)], [$mini($ff), $mini($fm), $mini($mf), $mini($mm)]]];
}

function enqb_lifeline(PDO $pdo, array $p, array $events): array
{
    $dated = array_values(array_filter($events, static fn($e) => $e['year'] > 0));
    usort($dated, static fn($a, $b) => $a['year'] <=> $b['year'] ?: $a['id'] <=> $b['id']);
    $gaps = [];
    for ($i = 1; $i < count($dated); $i++) {
        $a = $dated[$i - 1]['year']; $b = $dated[$i]['year'];
        if ($b - $a > ENQB_GAP) { $gaps[] = ['from' => $a, 'to' => $b]; }
    }
    // après le dernier acte : jusqu'au décès inconnu (s'il est mort, et que la vie a pu durer)
    if ($dated && !$p['death'] && !$p['living']) {
        $last = end($dated)['year']; $end = min((int) date('Y'), ($p['birth'] ?: $last) + 90);
        if ($end - $last > ENQB_GAP) { $gaps[] = ['from' => $last, 'to' => null, 'end' => $end]; }
    }
    return ['events' => array_map(static fn($e) => ['year' => $e['year'], 'date' => $e['date'], 'label' => $e['label'], 'tag' => $e['tag'], 'place' => $e['place']], $dated),
        'undated' => count($events) - count($dated), 'gaps' => $gaps, 'gap' => ENQB_GAP];
}

function enqb_known(PDO $pdo, array $p, array $events, array $sources): array
{
    $pick = static function (array $tags) use ($events) { foreach ($events as $e) { if (in_array($e['tag'], $tags, true)) { return ['label' => $e['label'], 'date' => $e['date'] ?: ($e['year'] ?: ''), 'place' => $e['place']]; } } return null; };
    $jobs = [];
    foreach ($events as $e) { if (in_array($e['tag'], ['OCCU', 'PROF'], true)) { $t = trim($e['description'] ?: $e['title']); if ($t !== '') { $jobs[] = $t . ($e['year'] ? " ({$e['year']})" : ''); } } }
    if (enqb_has_col($pdo, 'persons', 'occupation')) { $s = $pdo->prepare('SELECT occupation FROM persons WHERE id=?'); $s->execute([$p['id']]); $o = trim((string) $s->fetchColumn()); if ($o !== '') { array_unshift($jobs, $o); } }
    $places = [];
    foreach ($events as $e) { if ($e['place'] !== '') { $places[$e['place']] = ($places[$e['place']] ?? 0) + 1; } }
    arsort($places);
    return ['birth' => $pick(['BIRT', 'CHR', 'BAPM']), 'marriage' => $pick(['MARR']), 'death' => $pick(['DEAT', 'BURI', 'CREM']),
        'jobs' => array_values(array_unique($jobs)), 'places' => array_slice(array_keys($places), 0, 8), 'events' => count($events),
        'sources' => array_slice(array_map(static fn($s) => ['id' => $s['id'], 'title' => $s['title']], $sources), 0, 6), 'source_count' => count($sources)];
}

function enqb_km(?float $a1, ?float $o1, ?float $a2, ?float $o2): ?float
{
    if ($a1 === null || $o1 === null || $a2 === null || $o2 === null) { return null; }
    $r = M_PI / 180; $d = sin(($a2 - $a1) * $r / 2) ** 2 + cos($a1 * $r) * cos($a2 * $r) * sin(($o2 - $o1) * $r / 2) ** 2;
    return 6371 * 2 * asin(min(1, sqrt($d)));
}

/** 👥 homonymes : même nom, prénom proche, né à ±10 ans (si connu), lieu de naissance proche (si connu) */
function enqb_homonyms(PDO $pdo, array $p, array $events): array
{
    if ($p['last'] === '') { return ['list' => [], 'reason' => 'no_name']; }
    $fold = static fn($s) => function_exists('search_fold') ? search_fold((string) $s) : mb_strtolower((string) $s);
    $first = preg_split('/[\s-]+/u', $fold($p['first']))[0] ?? '';
    $me = null; foreach ($events as $e) { if (in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true)) { $me = $e; break; } }
    $s = $pdo->prepare("SELECT id, first_name, last_name, living_status, is_private FROM persons WHERE id<>? AND lc_fold(last_name)=? LIMIT 500");
    $s->execute([$p['id'], $fold($p['last'])]);
    $bq = $pdo->prepare("SELECT e.date_text, e.year, pl.name, pl.latitude, pl.longitude FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE e.person_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM') ORDER BY CASE t.gedcom_tag WHEN 'BIRT' THEN 0 ELSE 1 END, e.id LIMIT 1");
    $out = []; $kiosk = enqb_kiosk();
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if ((int) $r['is_private'] === 1 || ($kiosk && (string) $r['living_status'] === 'living')) { continue; }
        $f2 = preg_split('/[\s-]+/u', $fold($r['first_name']))[0] ?? '';
        $close = $first === '' || $f2 === '' || $first === $f2 || (mb_strlen($first) >= 3 && mb_strlen($f2) >= 3 && (str_starts_with($first, $f2) || str_starts_with($f2, $first))) || levenshtein($first, $f2) <= 2;
        if (!$close) { continue; }
        $bq->execute([(int) $r['id']]); $b = $bq->fetch(PDO::FETCH_ASSOC) ?: null;
        $by = $b ? enqb_year($b['date_text'], $b['year']) : 0;
        if ($by && $p['birth'] && abs($by - $p['birth']) > 10) { continue; }
        $km = $b && $me ? enqb_km($me['lat'], $me['lon'], $b['latitude'] !== null ? (float) $b['latitude'] : null, $b['longitude'] !== null ? (float) $b['longitude'] : null) : null;
        $score = ($first === $f2 ? 3 : 1) + ($by && $p['birth'] ? 3 - min(3, abs($by - $p['birth']) / 4) : 0) + ($km !== null ? ($km < 30 ? 3 : ($km < 100 ? 1 : -1)) : 0);
        $out[] = ['id' => (int) $r['id'], 'name' => trim($r['first_name'] . ' ' . $r['last_name']), 'birth' => $by ?: null, 'place' => (string) ($b['name'] ?? ''),
            'km' => $km !== null ? (int) round($km) : null, 'living' => (string) $r['living_status'] === 'living', 'score' => round($score, 2)];
    }
    usort($out, static fn($a, $b) => $b['score'] <=> $a['score'] ?: $a['id'] <=> $b['id']);
    return ['list' => array_slice($out, 0, 12), 'total' => count($out)];
}

/** 🧬 les correspondances ADN de la personne et de sa branche (parents, grands-parents, personnes liées) */
function enqb_dna(PDO $pdo, array $pids): array
{
    if (!function_exists('dna_ensure')) { return ['list' => [], 'kits' => 0]; }
    dna_ensure($pdo);
    $pids = array_values(array_unique(array_filter(array_map('intval', $pids)))); if (!$pids) { return ['list' => [], 'kits' => 0]; }
    $in = implode(',', array_fill(0, count($pids), '?'));
    $s = $pdo->prepare("SELECT m.id, m.name, m.person_id, m.shared_cm, m.relationship, m.side, m.status, k.person_id AS kit_person, k.label AS kit, k.company
        FROM dna_matches m JOIN dna_kits k ON k.id=m.kit_id WHERE m.person_id IN ($in) OR k.person_id IN ($in) ORDER BY m.shared_cm DESC LIMIT 30");
    $s->execute([...$pids, ...$pids]);
    $kits = $pdo->prepare("SELECT count(*) FROM dna_kits WHERE person_id IN ($in)"); $kits->execute($pids);
    return ['list' => array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'person_id' => (int) $r['person_id'], 'cm' => round((float) $r['shared_cm'], 1),
        'relationship' => (string) $r['relationship'], 'side' => (string) $r['side'], 'status' => (string) $r['status'], 'kit' => trim($r['kit'] . ' ' . $r['company'])], $s->fetchAll(PDO::FETCH_ASSOC)),
        'kits' => (int) $kits->fetchColumn()];
}

/** 🗓 le contexte de l'époque : le monde autour (sourcé) et les communes qui n'existaient pas (encore ou plus) */
function enqb_context(PDO $pdo, array $p, array $events): array
{
    $out = []; $reason = '';
    if (function_exists('world_around')) {
        try {
            $w = world_around($pdo, $p['id'], ['level' => 1]);
            $reason = (string) ($w['reason'] ?? '');
            $list = $w['events'] ?? [];
            usort($list, static fn($a, $b) => ($a['hit'] === 'local' ? 0 : 1) <=> ($b['hit'] === 'local' ? 0 : 1) ?: $a['from'] <=> $b['from']);
            foreach (array_slice($list, 0, 14) as $e) {
                $out[] = ['from' => (int) $e['from'], 'to' => (int) $e['to'], 'title' => (string) $e['title'], 'cat' => (string) ($e['cat'] ?? ''), 'local' => ($e['hit'] ?? '') === 'local',
                    'phrase' => (string) ($e['phrase'] ?? ''), 'hint' => (string) ($e['hint'] ?? ''), 'src' => (string) ($e['src'] ?? ''), 'url' => (string) ($e['url'] ?? '')];
            }
            usort($out, static fn($a, $b) => $a['from'] <=> $b['from']);
        } catch (Throwable $_) { $out = []; }
    }
    $communes = [];
    try {
        require_once __DIR__ . '/commune_histoire.php';
        if (function_exists('ch_check')) {
            foreach (array_slice(array_filter($events, static fn($e) => $e['place_id'] > 0), 0, 20) as $e) {
                $a = ch_check($pdo, $e['place_id'], $e['date'], $e['year'] ?: null, $e['label'])['alert'] ?? null;
                if ($a) { $communes[] = ['title' => (string) $a['title'], 'detail' => (string) $a['detail'], 'src' => 'INSEE', 'url' => defined('CH_SEARCH_URL') ? CH_SEARCH_URL : '']; }
            }
        }
    } catch (Throwable $_) { $communes = []; }
    return ['list' => $out, 'communes' => $communes, 'reason' => $reason];
}

/** 🗺 les lieux : la personne, les personnes liées, les pistes */
function enqb_map(PDO $pdo, int $invId, array $p, array $linked): array
{
    $pts = [];
    $add = static function ($name, $lat, $lon, $label, $kind) use (&$pts) {
        if ($lat === null || $lon === null || ($lat == 0 && $lon == 0)) { return; }
        $k = round((float) $lat, 4) . ',' . round((float) $lon, 4);
        if (!isset($pts[$k])) { $pts[$k] = ['name' => (string) $name, 'lat' => (float) $lat, 'lon' => (float) $lon, 'labels' => [], 'kinds' => []]; }
        if (count($pts[$k]['labels']) < 6) { $pts[$k]['labels'][] = $label; }
        $pts[$k]['kinds'][$kind] = true;
    };
    foreach (enqb_events($pdo, $p['id']) as $e) { $add($e['place'], $e['lat'], $e['lon'], $e['label'] . ($e['year'] ? " {$e['year']}" : ''), 'person'); }
    foreach ($linked as $lp) { $q = enqb_person($pdo, (int) $lp); if (!$q) { continue; } foreach (enqb_events($pdo, $q['id']) as $e) { $add($e['place'], $e['lat'], $e['lon'], $q['name'] . ' · ' . $e['label'] . ($e['year'] ? " {$e['year']}" : ''), 'linked'); } }
    $titles = $pdo->prepare('SELECT title FROM investigation_items WHERE id=?');
    foreach (enqp_item_places($pdo, $invId) as $iid => $pl) { $titles->execute([(int) $iid]); $add($pl['name'], $pl['lat'], $pl['lon'], '🧭 ' . (string) $titles->fetchColumn(), 'piste'); }
    return ['points' => array_values(array_map(static fn($x) => $x + ['kind' => isset($x['kinds']['piste']) ? 'piste' : (isset($x['kinds']['person']) ? 'person' : 'linked')], $pts))];
}

function enqb_needs(PDO $pdo, int $invId): array
{
    try {
        require_once __DIR__ . '/connexions.php';
        if (!function_exists('cxn_investigation')) { return ['list' => []]; }
        // la première fois, cxn_investigation crée ses tables : une base occupée un instant (une autre demande écrit) → on réessaie
        for ($try = 0; ; $try++) { try { $r = cxn_investigation($pdo, ['investigation_id' => $invId]); break; } catch (PDOException $e) { if ($try >= 12 || !str_contains($e->getMessage(), 'locked')) { throw $e; } usleep(250000); } }
        return ['list' => array_map(static fn($n) => ['item_id' => $n['item_id'], 'item' => (string) ($n['item_title'] ?? ''), 'what' => $n['what'], 'person' => $n['person'], 'place' => $n['place'],
            'from' => $n['year_from'], 'to' => $n['year_to'], 'state' => $n['state'], 'guessed' => $n['guessed'], 'have' => count(array_filter($n['answers'] ?? [], static fn($a) => ($a['have'] ?? '') === 'yes')),
            'answers' => array_slice(array_map(static fn($a) => ['title' => (string) ($a['title'] ?? ''), 'have' => (string) ($a['have'] ?? '')], $n['answers'] ?? []), 0, 3)], $r['needs'] ?? [])];
    } catch (Throwable $e) { return ['list' => [], 'error' => $e->getMessage()]; }
}

/* ⏱ le temps passé par semaine : une ligne à chaque arrêt du chronomètre */
function enqb_time_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_time_log (id INTEGER PRIMARY KEY AUTOINCREMENT, investigation_id INTEGER NOT NULL, started TEXT NOT NULL DEFAULT '', seconds INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_inv_time_log ON investigation_time_log(investigation_id)');
}

function enqb_time_log(PDO $pdo, int $invId, string $started, int $seconds): void
{
    if ($seconds <= 0 || $started === '') { return; }
    enqb_time_ensure($pdo);
    $pdo->prepare('INSERT INTO investigation_time_log(investigation_id, started, seconds) VALUES(?,?,?)')->execute([$invId, $started, $seconds]);
}

function enqb_time(PDO $pdo, int $invId): array
{
    $e = enqp_extras($pdo, $invId);
    $weeks = []; $logged = 0;
    $monday = static fn(string $d) => date('Y-m-d', strtotime('monday this week', (int) strtotime(substr($d, 0, 10))));
    if (enqb_has_table($pdo, 'investigation_time_log')) { // la table naît au premier arrêt du chronomètre (une demande qui écrit)
        $s = $pdo->prepare('SELECT started, seconds FROM investigation_time_log WHERE investigation_id=? ORDER BY started'); $s->execute([$invId]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $w = $monday((string) $r['started']); $weeks[$w] = ($weeks[$w] ?? 0) + (int) $r['seconds']; $logged += (int) $r['seconds']; }
    }
    if ($e['running']) { $run = max(0, time() - (int) strtotime((string) $e['chrono_started'])); $w = $monday((string) $e['chrono_started']); $weeks[$w] = ($weeks[$w] ?? 0) + $run; $logged += $run; }
    krsort($weeks);
    return ['weeks' => array_map(static fn($w, $sec) => ['week' => $w, 'seconds' => $sec], array_keys($weeks), array_values($weeks)), 'total' => $e['elapsed'], 'before' => max(0, $e['elapsed'] - $logged), 'running' => $e['running']];
}

/** 📝 les actes de l'Atelier : reliés aux pistes (pièces « act »), et ceux où la personne est relevée */
function enqb_transcripts(PDO $pdo, int $invId, int $pid): array
{
    if (!function_exists('act_transcriptions_ensure')) { return ['list' => []]; }
    act_transcriptions_ensure($pdo);
    $out = [];
    if (enqb_has_table($pdo, 'investigation_item_links')) {
        $s = $pdo->prepare("SELECT l.entity_id AS act_id, ii.title AS item, t.title, t.kind, t.date_text, t.place FROM investigation_item_links l JOIN investigation_items ii ON ii.id=l.investigation_item_id
            JOIN act_transcriptions t ON t.id=l.entity_id WHERE ii.investigation_id=? AND l.entity_type='act' ORDER BY t.date_text, t.id");
        $s->execute([$invId]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(int) $r['act_id']] = ['act_id' => (int) $r['act_id'], 'title' => (string) $r['title'], 'kind' => (string) $r['kind'], 'date' => (string) $r['date_text'], 'place' => (string) $r['place'], 'via' => 'piste', 'item' => (string) $r['item'], 'role' => '']; }
    }
    if ($pid > 0 && function_exists('act_transcriptions_for_person')) {
        try {
            foreach (act_transcriptions_for_person($pdo, $pid, false) as $r) {
                $aid = (int) ($r['act_id'] ?? 0); if (!$aid || isset($out[$aid])) { continue; }
                $out[$aid] = ['act_id' => $aid, 'title' => (string) $r['title'], 'kind' => (string) $r['kind'], 'date' => (string) $r['date_text'], 'place' => (string) $r['place'], 'via' => 'personne', 'item' => '', 'role' => (string) ($r['role'] ?? '')];
            }
        } catch (Throwable $_) {}
    }
    return ['list' => array_values($out)];
}

/** 📚 les sources de la personne (et de ses événements), avec la qualité de la citation */
function enqb_sources(PDO $pdo, array $pids, array $eventIds): array
{
    $pids = array_values(array_filter(array_map('intval', $pids))); if (!$pids) { return []; }
    $in = implode(',', array_fill(0, count($pids), '?'));
    $ev = $eventIds ? ' OR (sl.entity_type=\'event\' AND sl.entity_id IN (' . implode(',', array_map('intval', $eventIds)) . '))' : '';
    $s = $pdo->prepare("SELECT s.id, s.title, s.url, s.author, sl.quality, sl.page, sl.entity_type FROM source_links sl JOIN sources s ON s.id=sl.source_record_id
        WHERE (sl.entity_type='person' AND sl.entity_id IN ($in))$ev ORDER BY s.title COLLATE NOCASE, sl.id");
    $s->execute($pids);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $id = (int) $r['id']; $q = trim((string) $r['quality']);
        if (!isset($out[$id])) { $out[$id] = ['id' => $id, 'title' => (string) $r['title'] ?: '—', 'url' => (string) $r['url'], 'author' => (string) $r['author'], 'quality' => $q, 'page' => (string) $r['page'], 'uses' => 0]; }
        $out[$id]['uses']++;
        if ($q !== '' && (is_numeric($q) && is_numeric($out[$id]['quality']) ? (int) $q > (int) $out[$id]['quality'] : $out[$id]['quality'] === '')) { $out[$id]['quality'] = $q; }
    }
    return array_values($out);
}

/** 📬 le Registre de courriers de ces personnes */
function enqb_letters(PDO $pdo, array $pids): array
{
    if (!enqb_has_table($pdo, 'courriers') || !enqb_has_col($pdo, 'courriers', 'person_id')) { return ['list' => []]; }
    $pids = array_values(array_filter(array_map('intval', $pids))); if (!$pids) { return ['list' => []]; }
    $in = implode(',', array_fill(0, count($pids), '?'));
    $s = $pdo->prepare("SELECT id, organisme, destinataire, objet, date_envoi, statut, relance_date, fait FROM courriers WHERE person_id IN ($in) ORDER BY date_envoi DESC, id DESC LIMIT 30");
    $s->execute($pids);
    return ['list' => array_map(static fn($r) => ['id' => (int) $r['id'], 'who' => trim((string) $r['destinataire']) ?: (string) $r['organisme'], 'subject' => (string) $r['objet'], 'date' => (string) $r['date_envoi'],
        'state' => (string) $r['statut'], 'due' => (string) $r['relance_date'], 'done' => (int) $r['fait'] === 1], $s->fetchAll(PDO::FETCH_ASSOC))];
}

/** 📒 les blocs « comme dans les fiches » : les personnes des blocs Personnes et « Les personnes de la base qui… » (même calcul que les Fiches) */
function enqb_fiches(PDO $pdo, int $invId): array
{
    $perso = enqp_perso($pdo, $invId); $ids = []; $all = [];
    foreach ((array) ($perso['fb'] ?? []) as $b) {
        if (!is_array($b) || !in_array($b['type'] ?? '', ['people', 'auto'], true)) { continue; }
        $bid = (string) ($b['id'] ?? '');
        if ($b['type'] === 'auto') {
            $c = function_exists('topic_clean_block') ? topic_clean_block($b) : $b;
            $list = is_array($c) && function_exists('topic_auto_people') ? topic_auto_people($pdo, $c) : [];
        } else { $list = array_values(array_filter(array_map('intval', (array) ($b['ids'] ?? [])))); }
        $ids[$bid] = $list; $all = array_merge($all, $list);
    }
    $people = [];
    if ($all) {
        $in = implode(',', array_map('intval', array_unique($all)));
        $occ = enqb_has_col($pdo, 'persons', 'occupation') ? 'p.occupation' : "'' AS occupation";
        foreach ($pdo->query("SELECT p.id, p.first_name, p.last_name, p.gender, p.living_status, p.is_private, $occ,
                (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM')) AS birth_year,
                (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI')) AS death_year
            FROM persons p WHERE p.id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $p) {
            if (enqb_kiosk() && ((int) $p['is_private'] === 1 || (string) $p['living_status'] === 'living')) { // 🔒 en consultation : ni nom, ni dates, ni métier
                $p = ['id' => $p['id'], 'first_name' => '', 'last_name' => (int) $p['is_private'] === 1 ? 'Fiche confidentielle' : 'Personne vivante', 'gender' => '', 'living_status' => $p['living_status'], 'is_private' => $p['is_private'], 'occupation' => '', 'birth_year' => null, 'death_year' => null];
            }
            $people[(int) $p['id']] = $p;
        }
    }
    return ['ids' => (object) $ids, 'people' => (object) $people];
}

/** 📷 les enquêtes photo reliées à cette enquête (le lien est rangé du côté des enquêtes photo : on le voit des deux côtés) */
function enqb_photos(PDO $pdo, int $invId): array
{
    if (!enqb_has_table($pdo, 'photo_inquiry_links') || !enqb_has_table($pdo, 'photo_inquiries')) { return ['list' => []]; }
    $s = $pdo->prepare("SELECT l.id AS link_id, q.id, q.title, q.status FROM photo_inquiry_links l JOIN photo_inquiries q ON q.id=l.inquiry_id WHERE l.kind='investigation' AND l.ref_id=? ORDER BY l.id");
    $s->execute([$invId]);
    return ['list' => array_map(static fn($r) => ['link_id' => (int) $r['link_id'], 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'status' => (string) $r['status']], $s->fetchAll(PDO::FETCH_ASSOC))];
}

/** GET op=blocks : les données des blocs demandés (keys), d'un seul appel */
function enqb_blocks(PDO $pdo, array $q): array
{
    $id = safe_int($q['id'] ?? 0);
    $s = $pdo->prepare('SELECT id, person_id FROM investigations WHERE id=?'); $s->execute([$id]); $inv = $s->fetch(PDO::FETCH_ASSOC);
    $s->closeCursor(); $s = null; // pas de lecture laissée ouverte : une table créée plus loin (besoins) n'attendrait pas (WAL)
    if (!$inv) { throw new RuntimeException('Enquête introuvable.'); }
    $keys = array_values(array_intersect(ENQB_KEYS, array_map('trim', explode(',', (string) ($q['keys'] ?? '')))));
    $pid = (int) $inv['person_id'];
    $p = enqb_person($pdo, $pid);
    $out = ['person' => $p];
    if (!$p) { foreach ($keys as $k) { $out[$k] = null; } return $out; }
    $lp = $pdo->prepare('SELECT person_id FROM investigation_persons WHERE investigation_id=?');
    try { $lp->execute([$id]); $linked = array_values(array_diff(array_map('intval', $lp->fetchAll(PDO::FETCH_COLUMN)), [$pid])); } catch (Throwable $_) { $linked = []; }
    $events = enqb_events($pdo, $pid);
    $sources = null;
    $src = static function () use (&$sources, $pdo, $pid, $events) { if ($sources === null) { $sources = enqb_sources($pdo, [$pid], array_column($events, 'id')); } return $sources; };
    foreach ($keys as $k) {
        try {
            $out[$k] = match ($k) {
                'tree' => enqb_tree($pdo, $pid),
                'lifeline' => enqb_lifeline($pdo, $p, $events),
                'known_db' => enqb_known($pdo, $p, $events, $src()),
                'homonyms' => enqb_homonyms($pdo, $p, $events),
                'dna' => (static function () use ($pdo, $pid, $linked) { [$f, $m] = enqb_parents($pdo, $pid); $br = [$pid, $f, $m, ...enqb_parents($pdo, $f), ...enqb_parents($pdo, $m), ...$linked]; return enqb_dna($pdo, $br) + ['branch' => count(array_filter($br))]; })(),
                'context' => enqb_context($pdo, $p, $events),
                'map' => enqb_map($pdo, $id, $p, $linked),
                'needs' => enqb_needs($pdo, $id),
                'time' => enqb_time($pdo, $id),
                'transcripts' => enqb_transcripts($pdo, $id, $pid),
                'sources' => ['list' => $src()],
                'letters' => enqb_letters($pdo, [$pid, ...$linked]),
                'fiches' => enqb_fiches($pdo, $id),
                'photos' => enqb_photos($pdo, $id),
                default => enqb2_block($pdo, $k, $id, $p, $events, $linked, $src),
            };
        } catch (Throwable $e) { $out[$k] = ['error' => $e->getMessage()]; }
    }
    return $out;
}
