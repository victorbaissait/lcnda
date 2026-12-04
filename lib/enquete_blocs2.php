<?php
declare(strict_types=1);

/**
 * 🧱 Les 15 blocs de plus de la page d'une enquête (assets/js/heritage-enquete-blocs2.js) : la partie calculée ici, dans le MÊME
 * appel que les autres blocs automatiques (lib/enquete_blocs.php, op blocks). Rien n'est envoyé en ligne : on relit la base
 * (et les packs installés : DicoTopo, lieux-dits de l'IGN, la table des archives en ligne).
 *  - kin            : 👨‍👩‍👧 frères, sœurs (demi aussi), oncles et tantes, avec leurs actes ;
 *  - fan            : 🏘 l'entourage (principe FAN) : témoins de ses actes, actes où il est témoin, parrains et marraines, la maisonnée
 *                     et les voisins des recensements — qui revient le plus souvent d'abord ;
 *  - variants       : 🔤 les variantes du nom : déjà notées, écritures à essayer (même son, lib/recherche_fr.php), noms voisins de la base,
 *                     formes latines et abréviations du prénom (assets/data/recherche-fr.json) ;
 *  - signatures     : ✍️ les zones « signature » (media_tags) de la personne, de ses parents et des personnes liées ;
 *  - places_id      : 📍 les lieux sans coordonnées ou sans département, et ce que DicoTopo et les lieux-dits proposent (si installés) ;
 *  - notaries       : 📜 notaires de la base dans ses départements, études (archive_services « notary »), sources avec une cote
 *                     de minutes notariales, et le site des Archives départementales (config/archives-en-ligne.json) ;
 *  - contradictions : ⚖️ ce que les sources disent de différent (deux naissances, âges des recensements, actes hors de sa vie…) ;
 *  - day            : 🌦 ses actes datés au jour près (pour « La journée de l'acte » ; rien pour un vivant ou une fiche confidentielle) ;
 *  - registers      : 🗃 les registres vus (recherches sans résultat de l'enquête, journal des recherches) et les années de sa vie ;
 *  - summary        : 📝 les faits pour « Où j'en suis » (naissance, mariage, décès connus ; sources ; registres vus).
 * Essai : tests/test-enquete-blocs2.js
 */

const ENQB2_KEYS = ['kin', 'fan', 'variants', 'signatures', 'places_id', 'notaries', 'contradictions', 'day', 'registers', 'summary'];
const ENQB2_MONTHS = ['janvier' => 1, 'fevrier' => 2, 'février' => 2, 'mars' => 3, 'avril' => 4, 'mai' => 5, 'juin' => 6, 'juillet' => 7, 'aout' => 8, 'août' => 8, 'septembre' => 9, 'octobre' => 10, 'novembre' => 11, 'decembre' => 12, 'décembre' => 12];

/** « 12 mars 1848 », « 1er mars 1848 », « 1848-03-12 », « 12/03/1848 » → « 1848-03-12 » (sinon '') */
function enqb2_iso(string $t): string
{
    $t = mb_strtolower(trim($t));
    if (preg_match('/\b(\d{4})-(\d{2})-(\d{2})\b/', $t, $m)) { return checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? "$m[1]-$m[2]-$m[3]" : ''; }
    if (preg_match('/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/', $t, $m)) { return checkdate((int) $m[2], (int) $m[1], (int) $m[3]) ? sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]) : ''; }
    if (preg_match('/\b(\d{1,2})(?:er)?\s+([a-zéû]+)\s+(\d{4})\b/u', $t, $m) && isset(ENQB2_MONTHS[$m[2]])) {
        $mo = ENQB2_MONTHS[$m[2]];
        return checkdate($mo, (int) $m[1], (int) $m[3]) ? sprintf('%04d-%02d-%02d', $m[3], $mo, $m[1]) : '';
    }
    return '';
}

/** une personne masquée en consultation (vivante ou confidentielle) : ni ses actes ni sa signature */
function enqb2_hidden(?array $mini): bool
{
    return !$mini || (int) ($mini['id'] ?? 0) === 0;
}

/** ses actes en bref (au plus $n) */
function enqb2_acts(PDO $pdo, int $pid, int $n = 6): array
{
    return array_slice(array_map(static fn($e) => ['label' => $e['label'], 'date' => $e['date'], 'year' => $e['year'], 'place' => $e['place']],
        array_values(array_filter(enqb_events($pdo, $pid), static fn($e) => $e['date'] !== '' || $e['place'] !== ''))), 0, $n);
}

/** les enfants des couples de ces parents (sauf $except), avec « demi » quand ils ne partagent qu'un parent */
function enqb2_children(PDO $pdo, int $f, int $m, int $except): array
{
    $ids = array_values(array_filter([$f, $m]));
    if (!$ids) { return []; }
    $in = implode(',', array_fill(0, count($ids), '?'));
    $s = $pdo->prepare("SELECT DISTINCT fc.child_id AS id, f.partner1_id AS a, f.partner2_id AS b FROM families f JOIN family_children fc ON fc.family_id=f.id WHERE (f.partner1_id IN ($in) OR f.partner2_id IN ($in)) AND fc.child_id<>?");
    $s->execute([...$ids, ...$ids, $except]);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $pair = array_values(array_filter([(int) $r['a'], (int) $r['b']]));
        $full = count($ids) === 2 ? (in_array($f, $pair, true) && in_array($m, $pair, true)) : true;
        $id = (int) $r['id'];
        if (!isset($out[$id]) || $full) { $out[$id] = $full; }
    }
    return $out;
}

function enqb2_kin(PDO $pdo, int $pid): array
{
    $one = static function (int $id, array $extra = []) use ($pdo): ?array {
        $m = enqb_mini($pdo, $id); if (!$m) { return null; }
        $p = enqb_person($pdo, $id);
        return $m + ['birth' => $p['birth'] ?? null, 'acts' => enqb2_hidden($m) ? [] : enqb2_acts($pdo, $id)] + $extra;
    };
    [$f, $m] = enqb_parents($pdo, $pid);
    $sibs = [];
    foreach (enqb2_children($pdo, $f, $m, $pid) as $id => $full) { if ($x = $one($id, ['half' => !$full])) { $sibs[] = $x; } }
    $uncles = [];
    foreach (['father' => $f, 'mother' => $m] as $side => $par) {
        if (!$par) { continue; }
        [$gf, $gm] = enqb_parents($pdo, $par);
        foreach (enqb2_children($pdo, $gf, $gm, $par) as $id => $full) { if ($x = $one($id, ['half' => !$full, 'side' => $side])) { $uncles[] = $x; } }
    }
    $by = static fn($a, $b) => ($a['birth'] ?: 9999) <=> ($b['birth'] ?: 9999);
    usort($sibs, $by); usort($uncles, $by);
    return ['parents' => ['father' => $f > 0, 'mother' => $m > 0], 'siblings' => $sibs, 'uncles' => $uncles];
}

function enqb2_fan(PDO $pdo, int $pid, array $events): array
{
    $who = [];
    $add = static function (string $key, ?array $mini, string $name, string $role) use (&$who) {
        if (!isset($who[$key])) { $who[$key] = ['id' => $mini['id'] ?? 0, 'name' => $mini['name'] ?? $name, 'years' => $mini['years'] ?? '', 'roles' => [], 'n' => 0]; }
        $who[$key]['n']++;
        if (!in_array($role, $who[$key]['roles'], true) && count($who[$key]['roles']) < 6) { $who[$key]['roles'][] = $role; }
    };
    $person = static fn(int $id) => enqb_mini($pdo, $id);
    if (enqb_has_table($pdo, 'event_witnesses')) {
        $ids = array_column($events, 'id');
        if ($ids) {
            $in = implode(',', array_map('intval', $ids));
            foreach ($pdo->query("SELECT w.person_id, w.note, t.label, e.date_text FROM event_witnesses w JOIN events e ON e.id=w.event_id JOIN event_types t ON t.id=e.event_type_id WHERE w.event_id IN ($in) AND w.person_id<>$pid")->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $m = $person((int) $r['person_id']); if (!$m) { continue; }
                $add('p' . $r['person_id'], $m, '', 'witness|' . $r['label'] . '|' . $r['date_text']);
            }
        }
        $s = $pdo->prepare('SELECT e.person_id, f.partner1_id AS a, f.partner2_id AS b, t.label, e.date_text FROM event_witnesses w JOIN events e ON e.id=w.event_id JOIN event_types t ON t.id=e.event_type_id LEFT JOIN families f ON f.id=e.family_id WHERE w.person_id=?');
        $s->execute([$pid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            foreach (array_filter([(int) $r['person_id'], (int) $r['a'], (int) $r['b']]) as $x) {
                if ($x === $pid) { continue; }
                $m = $person($x); if ($m) { $add('p' . $x, $m, '', 'witnessed|' . $r['label'] . '|' . $r['date_text']); }
            }
        }
    }
    if (enqb_has_table($pdo, 'person_relations')) {
        $s = $pdo->prepare("SELECT person_id, other_id, other_name, rel_type, year_from FROM person_relations WHERE (person_id=? OR other_id=?) AND rel_type IN ('parrain','filleul','voisin','ami','temoin','témoin','associe','associé','employeur','tuteur')");
        $s->execute([$pid, $pid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $mine = (int) $r['person_id'] === $pid; $other = $mine ? (int) $r['other_id'] : (int) $r['person_id'];
            $type = (string) $r['rel_type'];
            if (!$mine) { $type = ['parrain' => 'filleul', 'filleul' => 'parrain'][$type] ?? $type; }
            $role = 'rel|' . $type . '|' . ($r['year_from'] ?? '');
            if ($other > 0) { $m = $person($other); if ($m) { $add('p' . $other, $m, '', $role); } }
            elseif ($mine && trim((string) $r['other_name']) !== '' && !enqb_kiosk()) { $add('n' . mb_strtolower(trim((string) $r['other_name'])), null, trim((string) $r['other_name']), $role); }
        }
    }
    if (enqb_has_table($pdo, 'census_members') && enqb_has_table($pdo, 'census_records')) {
        $s = $pdo->prepare('SELECT DISTINCT r.id, r.year, r.place_id, r.address FROM census_members m JOIN census_records r ON r.id=m.census_id WHERE m.person_id=?');
        $s->execute([$pid]);
        $mem = $pdo->prepare('SELECT person_id, display_name FROM census_members WHERE census_id=? AND COALESCE(person_id,0)<>CAST(? AS INTEGER)');
        $near = $pdo->prepare('SELECT r.id, r.address FROM census_records r WHERE r.year=? AND r.place_id=? AND r.id<>? LIMIT 12');
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $c) {
            $lists = [['house', (int) $c['id']]];
            if ((int) $c['place_id'] > 0) { $near->execute([(int) $c['year'], (int) $c['place_id'], (int) $c['id']]); foreach ($near->fetchAll(PDO::FETCH_ASSOC) as $nr) { $lists[] = ['neighbour', (int) $nr['id']]; } }
            foreach ($lists as [$kind, $cid]) {
                $mem->execute([$cid, $pid]);
                foreach ($mem->fetchAll(PDO::FETCH_ASSOC) as $r) {
                    $x = (int) $r['person_id'];
                    if ($x > 0) { $m = $person($x); if ($m) { $add('p' . $x, $m, '', $kind . '|' . $c['year']); } }
                    elseif (trim((string) $r['display_name']) !== '' && !enqb_kiosk()) { $add('n' . mb_strtolower(trim((string) $r['display_name'])), null, trim((string) $r['display_name']), $kind . '|' . $c['year']); }
                }
            }
        }
    }
    $list = array_values($who);
    usort($list, static fn($a, $b) => $b['n'] <=> $a['n'] ?: strcmp($a['name'], $b['name']));
    return ['list' => array_slice($list, 0, 40), 'more' => max(0, count($list) - 40)];
}

/** écritures du nom au même son : on change une lettre ou une fin, on garde celles dont la clé phonétique ne bouge pas */
function enqb2_spellings(string $last): array
{
    $base = mb_strtolower(trim($last));
    if ($base === '' || !preg_match('/^[\p{L}\-\' ]{2,40}$/u', $base) || !function_exists('rfr_phon')) { return []; }
    $key = rfr_phon($base);
    if ($key === '') { return []; }
    $cand = [];
    $swap = [['y', 'i'], ['i', 'y'], ['ault', 'aud'], ['aud', 'ault'], ['aud', 'aut'], ['aut', 'aud'], ['ault', 'eau'], ['eau', 'aud'], ['ph', 'f'], ['f', 'ph'], ['qu', 'c'], ['c', 'qu'], ['k', 'c'], ['c', 'k'],
        ['th', 't'], ['t', 'th'], ['z', 's'], ['s', 'z'], ['ez', 'et'], ['et', 'ez'], ['er', 'ez'], ['ay', 'ai'], ['ai', 'ay'], ['ei', 'ai'], ['ou', 'oo'], ['an', 'en'], ['en', 'an'], ['ain', 'in'], ['in', 'ain'], ['ot', 'aud'], ['o', 'au']];
    foreach ($swap as [$a, $b]) {
        $pos = 0;
        while (($i = mb_strpos($base, $a, $pos)) !== false) { $cand[] = mb_substr($base, 0, $i) . $b . mb_substr($base, $i + mb_strlen($a)); $pos = $i + 1; }
    }
    $len = mb_strlen($base);
    for ($i = 1; $i < $len; $i++) {
        $c = mb_substr($base, $i, 1);
        if (!preg_match('/[bcdfglmnprst]/u', $c)) { continue; }
        if (mb_substr($base, $i + 1, 1) === $c) { $cand[] = mb_substr($base, 0, $i) . mb_substr($base, $i + 1); } // une lettre doublée en moins
        elseif ($i < $len - 1 && mb_substr($base, $i - 1, 1) !== $c) { $cand[] = mb_substr($base, 0, $i + 1) . $c . mb_substr($base, $i + 1); } // doublée
    }
    foreach (['t', 'd', 's', 'x', 'z', 'e'] as $end) { $cand[] = $base . $end; if (str_ends_with($base, $end)) { $cand[] = mb_substr($base, 0, -1); } }
    if (!str_starts_with($base, 'h')) { $cand[] = 'h' . $base; } else { $cand[] = mb_substr($base, 1); }
    $upper = $last === mb_strtoupper($last);
    $out = [];
    foreach (array_unique($cand) as $c) {
        if ($c === $base || mb_strlen($c) < 2 || rfr_phon($c) !== $key) { continue; }
        $out[] = $upper ? mb_strtoupper($c) : mb_convert_case($c, MB_CASE_TITLE);
        if (count($out) >= 14) { break; }
    }
    return $out;
}

function enqb2_variants(PDO $pdo, array $p): array
{
    if (!function_exists('rfr_phon')) { require_once __DIR__ . '/recherche_fr.php'; }
    $last = (string) $p['last']; $first = (string) $p['first'];
    $db = [];
    if (enqb_has_table($pdo, 'name_variants')) {
        $s = $pdo->prepare("SELECT DISTINCT TRIM(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')) AS n, type FROM name_variants WHERE person_id=?");
        $s->execute([(int) $p['id']]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if (trim((string) $r['n']) !== '') { $db[] = trim((string) $r['n']); } }
    }
    $forms = [];
    if ($last !== '') {
        if (!function_exists('adnl_name_variants')) { require_once __DIR__ . '/adn_livres.php'; }
        $forms = array_values(array_filter(adnl_name_variants($last), static fn($v) => $v !== $last));
    }
    $key = $last !== '' ? rfr_phon($last) : '';
    $near = [];
    if ($key !== '') {
        foreach ($pdo->query("SELECT last_name, COUNT(*) AS n FROM persons WHERE TRIM(COALESCE(last_name,''))<>'' GROUP BY last_name")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $n = trim((string) $r['last_name']);
            if (mb_strtolower($n) === mb_strtolower($last)) { continue; }
            if (rfr_phon_near($key, rfr_phon($n))) { $near[] = ['name' => $n, 'n' => (int) $r['n'], 'same' => rfr_phon($n) === $key]; }
        }
        usort($near, static fn($a, $b) => (int) $b['same'] <=> (int) $a['same'] ?: $b['n'] <=> $a['n']);
    }
    $given = ['fr' => '', 'latin' => [], 'abr' => [], 'dim' => []];
    $f1 = trim((string) preg_split('/\s+/u', $first)[0]);
    if ($f1 !== '') {
        $fk = rfr_fold($f1); $full = rfr_fold($first);
        foreach ((array) (rfr_data()['prenoms'] ?? []) as $g) {
            $fr = rfr_fold((string) ($g['fr'] ?? ''));
            if ($fr === $full || ($fr === $fk && $given['fr'] === '')) { $given = ['fr' => (string) $g['fr'], 'latin' => array_values((array) ($g['latin'] ?? [])), 'abr' => array_values((array) ($g['abr'] ?? [])), 'dim' => array_values((array) ($g['dim'] ?? []))]; if ($fr === $full) { break; } }
        }
    }
    return ['last' => $last, 'first' => $first, 'phon' => $key, 'db' => array_values(array_unique($db)), 'forms' => $forms, 'spell' => enqb2_spellings($last), 'near' => array_slice($near, 0, 15), 'given' => $given];
}

function enqb2_signatures(PDO $pdo, int $pid, array $linked): array
{
    if (!enqb_has_table($pdo, 'media_tags') || !enqb_has_col($pdo, 'media_tags', 'tag_type')) { return ['list' => []]; }
    [$f, $m] = enqb_parents($pdo, $pid);
    $ids = array_values(array_unique(array_filter([$pid, $f, $m, ...$linked])));
    $ok = [];
    foreach ($ids as $id) { $mini = enqb_mini($pdo, $id); if (!enqb2_hidden($mini)) { $ok[$id] = $mini; } }
    if (!$ok) { return ['list' => []]; }
    $in = implode(',', array_map('intval', array_keys($ok)));
    $sealed = function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '';
    $out = [];
    foreach ($pdo->query("SELECT t.id, t.media_id, t.person_id, t.x, t.y, t.w, t.h, m.filename, m.title, m.date_text FROM media_tags t JOIN media m ON m.id=t.media_id WHERE t.tag_type='signature' AND m.media_type='image' AND t.w>0 AND t.h>0 AND t.person_id IN ($in)$sealed ORDER BY t.person_id, t.id LIMIT 60")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $who = $ok[(int) $r['person_id']];
        $out[] = ['id' => (int) $r['id'], 'media_id' => (int) $r['media_id'], 'filename' => (string) $r['filename'], 'title' => (string) $r['title'], 'date' => (string) $r['date_text'], 'year' => enqb_year($r['date_text'], 0) ?: null,
            'x' => (float) $r['x'], 'y' => (float) $r['y'], 'w' => (float) $r['w'], 'h' => (float) $r['h'], 'person_id' => (int) $r['person_id'], 'name' => $who['name'], 'self' => (int) $r['person_id'] === $pid];
    }
    return ['list' => $out];
}

function enqb2_places(PDO $pdo, int $pid, array $linked): array
{
    $ids = array_values(array_unique(array_filter([$pid, ...$linked])));
    if (!$ids) { return ['list' => [], 'installed' => false]; }
    $in = implode(',', array_map('intval', $ids));
    $rows = $pdo->query("SELECT DISTINCT pl.* FROM places pl JOIN events e ON e.place_id=pl.id LEFT JOIN families f ON f.id=e.family_id
        WHERE e.person_id IN ($in) OR f.partner1_id IN ($in) OR f.partner2_id IN ($in)")->fetchAll(PDO::FETCH_ASSOC);
    if (!function_exists('world_place_dept')) { require_once __DIR__ . '/monde_autour.php'; }
    $lp = is_file(__DIR__ . '/lieux_patrimoine.php');
    if ($lp && !function_exists('lp_suggest_data')) { require_once __DIR__ . '/lieux_patrimoine.php'; }
    $installed = false; $out = []; $ok = 0;
    foreach ($rows as $pl) {
        $dep = world_place_dept($pl);
        $noCoord = $pl['latitude'] === null || $pl['latitude'] === '' || $pl['longitude'] === null || $pl['longitude'] === '';
        if (!$noCoord && $dep !== '') { $ok++; continue; }
        $guesses = [];
        if ($lp && function_exists('lp_suggest_data')) {
            $word = trim(explode(',', (string) $pl['name'])[0]);
            try { $g = lp_suggest_data($pdo, ['q' => $word, 'limit' => 4]); $guesses = $g['guesses'] ?? []; if ($guesses) { $installed = true; } } catch (Throwable $_) { $guesses = []; }
        }
        $out[] = ['id' => (int) $pl['id'], 'name' => (string) $pl['name'], 'no_coord' => $noCoord, 'no_dep' => $dep === '',
            'guesses' => array_map(static fn($g) => ['source' => (string) $g['source'], 'name' => (string) $g['name'], 'old' => (string) ($g['old'] ?? ''), 'date' => (string) ($g['date'] ?? ''), 'commune' => (string) ($g['commune'] ?? ''), 'dep' => (string) ($g['dep_name'] ?? $g['dep'] ?? ''), 'url' => (string) ($g['url'] ?? ''), 'desc' => (string) ($g['desc'] ?? '')], $guesses)];
    }
    if (!$installed && $lp && function_exists('lp_dico_dir')) { $installed = is_dir(lp_dico_dir()) && (bool) glob(lp_dico_dir() . '/DT*.json.gz'); }
    return ['list' => $out, 'ok' => $ok, 'installed' => $installed];
}

function enqb2_notaries(PDO $pdo, int $pid, array $events): array
{
    if (!function_exists('world_place_dept')) { require_once __DIR__ . '/monde_autour.php'; }
    $deps = []; $placeIds = [];
    foreach ($events as $e) {
        if (!$e['place_id']) { continue; }
        $placeIds[$e['place_id']] = true;
        $s = $pdo->prepare('SELECT * FROM places WHERE id=?'); $s->execute([$e['place_id']]); $pl = $s->fetch(PDO::FETCH_ASSOC);
        if ($pl && ($d = world_place_dept($pl)) !== '') { $deps[$d] = ($deps[$d] ?? 0) + 1; }
    }
    arsort($deps);
    $codes = array_slice(array_map('strval', array_keys($deps)), 0, 4);
    if (!function_exists('lp_dep_names') && is_file(__DIR__ . '/lieux_patrimoine.php')) { require_once __DIR__ . '/lieux_patrimoine.php'; }
    $names = function_exists('lp_dep_names') ? lp_dep_names() : [];
    $depOut = [];
    foreach ($codes as $c) {
        $site = '';
        if (function_exists('ouc_dept_acts')) { try { $site = (string) (ouc_dept_acts($c)['site'] ?? ''); } catch (Throwable $_) { $site = ''; } }
        $depOut[] = ['code' => $c, 'name' => (string) ($names[$c] ?? ''), 'site' => preg_match('#^https?://#', $site) ? $site : ''];
    }
    // les notaires de la base (métier ou événement « notaire »), dans les mêmes lieux ou départements
    $people = [];
    $s = $pdo->query("SELECT DISTINCT p.id FROM persons p LEFT JOIN events e ON e.person_id=p.id WHERE p.occupation LIKE '%notaire%' OR (e.description LIKE '%notaire%' AND e.event_type_id IN (SELECT id FROM event_types WHERE gedcom_tag='OCCU')) LIMIT 200");
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $nid) {
        $nid = (int) $nid; if ($nid === $pid) { continue; }
        $ev = enqb_events($pdo, $nid); $hit = false; $where = '';
        foreach ($ev as $x) {
            if (!$x['place_id']) { continue; }
            if (isset($placeIds[$x['place_id']])) { $hit = true; $where = $x['place']; break; }
            $q = $pdo->prepare('SELECT * FROM places WHERE id=?'); $q->execute([$x['place_id']]); $pl = $q->fetch(PDO::FETCH_ASSOC);
            if ($pl && in_array(world_place_dept($pl), $codes, true)) { $hit = true; $where = $where ?: $x['place']; }
        }
        if (!$hit && $codes) { continue; }
        $m = enqb_mini($pdo, $nid); if (!$m || enqb2_hidden($m)) { continue; }
        $people[] = $m + ['place' => $where];
        if (count($people) >= 12) { break; }
    }
    $studies = [];
    if (enqb_has_table($pdo, 'archive_services')) {
        $sql = "SELECT id, name, city, dept_code, website_url FROM archive_services WHERE kind='notary'" . (enqb_has_col($pdo, 'archive_services', 'deleted_at') ? ' AND deleted_at IS NULL' : '');
        foreach ($pdo->query($sql . ' ORDER BY name LIMIT 200')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if ($codes && $r['dept_code'] !== '' && !in_array(strtoupper((string) $r['dept_code']), $codes, true)) { continue; }
            $studies[] = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'city' => (string) $r['city'], 'dep' => (string) $r['dept_code'], 'url' => preg_match('#^https?://#', (string) $r['website_url']) ? (string) $r['website_url'] : ''];
            if (count($studies) >= 12) { break; }
        }
    }
    $sources = [];
    if (enqb_has_col($pdo, 'sources', 'archive_cote')) {
        $series = enqb_has_col($pdo, 'sources', 'archive_series') ? 'archive_series' : "''";
        foreach ($pdo->query("SELECT id, title, archive_cote, $series AS series FROM sources WHERE archive_cote<>'' AND (title LIKE '%notai%' OR title LIKE '%minute%' OR archive_cote LIKE '3 E%' OR archive_cote LIKE '3E%' OR archive_cote LIKE '%E %' OR $series LIKE '%notai%') ORDER BY id DESC LIMIT 12")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $sources[] = ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'cote' => (string) $r['archive_cote'], 'series' => (string) $r['series']];
        }
    }
    return ['deps' => $depOut, 'people' => $people, 'studies' => $studies, 'sources' => $sources];
}

function enqb2_age(string $t): ?int
{
    return preg_match('/(\d{1,3})/', $t, $m) ? (int) $m[1] : null;
}

/** ce que les sources disent de différent : des codes, mis en phrases (traduites) dans le navigateur */
function enqb2_contradictions(PDO $pdo, array $p, array $events): array
{
    $pid = (int) $p['id']; $out = [];
    $by = static fn(array $tags) => array_values(array_filter($events, static fn($e) => in_array($e['tag'], $tags, true) && $e['year'] > 0));
    foreach ([['BIRT'], ['DEAT'], ['CHR', 'BAPM'], ['BURI']] as $tags) {
        $l = $by($tags); $years = array_values(array_unique(array_column($l, 'year')));
        if (count($years) > 1) { $out[] = ['code' => 'two', 'what' => $l[0]['label'], 'a' => (string) min($years), 'b' => (string) max($years), 'n' => count($l)]; }
    }
    $birth = $p['birth']; $death = $p['death'];
    $bap = $by(['CHR', 'BAPM']);
    if ($birth && $bap && $bap[0]['year'] < $birth) { $out[] = ['code' => 'bapt_before', 'a' => (string) $birth, 'b' => (string) $bap[0]['year']]; }
    foreach ($events as $e) {
        if (!$e['year']) { continue; }
        if ($birth && $e['year'] < $birth && !in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true)) { $out[] = ['code' => 'before_birth', 'what' => $e['label'], 'a' => (string) $e['year'], 'b' => (string) $birth]; }
        if ($death && $e['year'] > $death + 1 && !in_array($e['tag'], ['DEAT', 'BURI', 'CREM', 'PROB', 'WILL'], true)) { $out[] = ['code' => 'after_death', 'what' => $e['label'], 'a' => (string) $e['year'], 'b' => (string) $death]; }
        if ($birth && $e['tag'] === 'MARR' && $e['year'] - $birth < 13) { $out[] = ['code' => 'young_marr', 'a' => (string) ($e['year'] - $birth)]; }
        if ($e['tag'] === 'DEAT' && $birth && preg_match('/(?:âgé|agé|âge|age)e?\s+de\s+(\d{1,3})\s+ans/iu', $e['description'] . ' ' . $e['title'], $m) && abs(($e['year'] - (int) $m[1]) - $birth) > 2) {
            $out[] = ['code' => 'death_age', 'a' => (string) $m[1], 'b' => (string) ($e['year'] - (int) $m[1]), 'c' => (string) $birth];
        }
    }
    if ($birth && enqb_has_table($pdo, 'census_members')) {
        $s = $pdo->prepare('SELECT r.year, m.age_text FROM census_members m JOIN census_records r ON r.id=m.census_id WHERE m.person_id=? AND m.age_text<>\'\'');
        $s->execute([$pid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $age = enqb2_age((string) $r['age_text']); if ($age === null || !(int) $r['year']) { continue; }
            $guess = (int) $r['year'] - $age;
            if (abs($guess - $birth) > 2) { $out[] = ['code' => 'census_age', 'a' => (string) $r['year'], 'b' => (string) $age, 'c' => (string) $guess, 'd' => (string) $birth]; }
        }
    }
    [$f, $m] = enqb_parents($pdo, $pid);
    foreach (['father' => $f, 'mother' => $m] as $side => $par) {
        if (!$par || !$birth) { continue; }
        $pp = enqb_person($pdo, $par); if (!$pp || !$pp['birth'] || enqb2_hidden(enqb_mini($pdo, $par))) { continue; }
        $age = $birth - $pp['birth'];
        if ($age < ($side === 'mother' ? 13 : 14) || ($side === 'mother' && $age > 52)) { $out[] = ['code' => $side === 'mother' ? 'mother_age' : 'father_age', 'a' => (string) $age]; }
        if ($pp['death'] && $pp['death'] < $birth - ($side === 'father' ? 1 : 0)) { $out[] = ['code' => 'parent_dead', 'what' => $side, 'a' => (string) $pp['death'], 'b' => (string) $birth]; }
    }
    return ['list' => array_slice($out, 0, 30)];
}

function enqb2_day(PDO $pdo, array $p, array $events): array
{
    if ($p['living'] || $p['private']) { return ['blocked' => true, 'list' => []]; }
    $out = [];
    foreach ($events as $e) {
        $iso = enqb2_iso($e['date']); if ($iso === '') { continue; }
        $country = '';
        if ($e['place_id']) { $s = $pdo->prepare('SELECT country FROM places WHERE id=?'); $s->execute([$e['place_id']]); $country = (string) ($s->fetchColumn() ?: ''); }
        $out[] = ['id' => $e['id'], 'label' => $e['label'], 'tag' => $e['tag'], 'date' => $e['date'], 'iso' => $iso, 'place' => $e['place'], 'lat' => $e['lat'], 'lon' => $e['lon'], 'country' => $country];
    }
    return ['blocked' => false, 'list' => $out];
}

/** « 1850-1860 », « 1850 à 1860 », « 1850 » → [1850, 1860] */
function enqb2_span(string $t): ?array
{
    if (!preg_match_all('/\b(1[0-9]{3}|20[0-9]{2})\b/', $t, $m)) { return null; }
    $y = array_map('intval', $m[1]);
    return [min($y), max($y)];
}

function enqb2_registers(PDO $pdo, int $invId, array $p): array
{
    $regs = [];
    $put = static function (string $name, string $cote, string $where, int $from, int $to, string $kind) use (&$regs) {
        $k = mb_strtolower(trim($name . '|' . $cote . '|' . $where));
        if (!isset($regs[$k])) { $regs[$k] = ['name' => $name, 'cote' => $cote, 'where' => $where, 'spans' => []]; }
        if (count($regs[$k]['spans']) < 20) { $regs[$k]['spans'][] = ['from' => min($from, $to), 'to' => max($from, $to), 'kind' => $kind]; }
    };
    if (enqb_has_table($pdo, 'investigation_negatives')) {
        $s = $pdo->prepare('SELECT repository, cote, year_from, year_to FROM investigation_negatives WHERE investigation_id=?'); $s->execute([$invId]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $a = (int) $r['year_from']; $b = (int) $r['year_to'] ?: $a; if (!$a) { continue; }
            $put((string) $r['repository'], (string) $r['cote'], '', $a, $b, 'none');
        }
    }
    if (function_exists('research_journal_data') && (int) $p['id'] > 0) {
        try { $j = research_journal_data($pdo, ['person_id' => (int) $p['id'], 'limit' => 300]); } catch (Throwable $_) { $j = []; }
        foreach ((array) ($j['rows'] ?? $j['list'] ?? []) as $r) {
            $sp = enqb2_span((string) ($r['years'] ?? '')); if (!$sp) { continue; }
            $res = (string) ($r['result'] ?? '');
            if ($res === 'not_consulted') { continue; }
            $put((string) (($r['record_label'] ?? '') ?: ($r['title'] ?? '')), (string) ($r['cote'] ?? ''), trim((string) ($r['service'] ?? '') . ' ' . (string) ($r['commune'] ?? '')), $sp[0], $sp[1], $res === 'none' ? 'none' : ($res === 'found' || $res === 'partial' ? 'found' : 'seen'));
        }
    }
    return ['life' => ['from' => $p['birth'], 'to' => $p['death']], 'list' => array_values($regs)];
}

function enqb2_summary(PDO $pdo, int $invId, array $p, array $events, callable $src): array
{
    $has = static fn(array $tags) => (bool) array_filter($events, static fn($e) => in_array($e['tag'], $tags, true) && ($e['year'] > 0 || $e['date'] !== ''));
    $neg = 0;
    if (enqb_has_table($pdo, 'investigation_negatives')) { $s = $pdo->prepare('SELECT COUNT(*) FROM investigation_negatives WHERE investigation_id=?'); $s->execute([$invId]); $neg = (int) $s->fetchColumn(); }
    return ['birth' => $has(['BIRT', 'CHR', 'BAPM']), 'marriage' => $has(['MARR']), 'death' => $has(['DEAT', 'BURI']), 'sources' => count($src()), 'negatives' => $neg, 'events' => count($events)];
}

/** appelé par enqb_blocks pour une clé de ce fichier */
function enqb2_block(PDO $pdo, string $k, int $invId, array $p, array $events, array $linked, callable $src): array
{
    $pid = (int) $p['id'];
    return match ($k) {
        'kin' => enqb2_kin($pdo, $pid),
        'fan' => enqb2_fan($pdo, $pid, $events),
        'variants' => enqb2_variants($pdo, $p),
        'signatures' => enqb2_signatures($pdo, $pid, $linked),
        'places_id' => enqb2_places($pdo, $pid, $linked),
        'notaries' => enqb2_notaries($pdo, $pid, $events),
        'contradictions' => enqb2_contradictions($pdo, $p, $events),
        'day' => enqb2_day($pdo, $p, $events),
        'registers' => enqb2_registers($pdo, $invId, $p),
        'summary' => enqb2_summary($pdo, $invId, $p, $events, $src),
        default => [],
    };
}
