<?php
declare(strict_types=1);

/**
 * 🧰 Outils v2a : les données des ajouts aux faire-part, aux signatures et sceaux, et à « Comparer deux photos ».
 * Lecture seule ; les fiches cachées (vivants, confidentiels : cl_hidden_people) gardent leur nom masqué, ou sont écartées des chiffres.
 *
 * GET api.php?action=outils_v2a&what=tree&id=          🌳 80 petit arbre du faire-part : la personne, ses parents, ses grands-parents
 *                                                       → {people: [{sosa, id, name, years, gender, hidden}]}
 * GET api.php?action=outils_v2a&what=people&ids=1,2    📅 90 années de naissance et de décès (âge sur une photo) → {people: [...]}
 * GET api.php?action=outils_v2a&what=media&ids=1,2     📅 90 la date d'une photo (date_text et année lue dedans) → {media: [{id, date_text, year}]}
 * GET api.php?action=outils_v2a&what=signstats[&root=] ✍️ 84 savait signer : une ligne par personne et par acte
 *                                                       → {rows: [{pid, signed, year, place, gender, gen, from}], root} (sans noms)
 */

require_once __DIR__ . '/outils_docs.php';

function ov2a_ids(mixed $raw, int $max = 60): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', explode(',', (string) $raw)))));
    return array_slice($ids, 0, $max);
}

function ov2a_year(?string $t): ?int
{
    return preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', (string) $t, $m) ? (int) $m[1] : null;
}

/** 🌳 trois générations : 1 la personne, 2 et 3 ses parents, 4 à 7 ses grands-parents (numéros de Sosa) */
function ov2a_tree(PDO $pdo, int $id): array
{
    if ($id <= 0) { throw new LcndaBadInput('Choisis une personne.'); }
    $sosa = [1 => $id];
    foreach ([1, 2, 3] as $s) {
        if (empty($sosa[$s])) { continue; }
        [$f, $m] = collage_parents($pdo, (int) $sosa[$s]);
        if ($f) { $sosa[$s * 2] = $f; }
        if ($m) { $sosa[$s * 2 + 1] = $m; }
    }
    $rows = []; foreach (collage_people_rows($pdo, array_values($sosa)) as $r) { $rows[(int) $r['id']] = $r; }
    $out = [];
    foreach ($sosa as $n => $pid) { if (isset($rows[$pid])) { $out[] = ['sosa' => $n] + $rows[$pid]; } }
    return ['people' => $out];
}

function ov2a_media(PDO $pdo, array $ids): array
{
    if (!$ids) { return ['media' => []]; }
    $mk = implode(',', array_fill(0, count($ids), '?'));
    $q = $pdo->prepare("SELECT id, COALESCE(date_text,'') AS date_text FROM media WHERE id IN ($mk)");
    $q->execute($ids);
    $rows = $q->fetchAll(PDO::FETCH_ASSOC);
    // 🔒 consultation / invité du réseau : la date d'une photo d'un vivant, d'un confidentiel ou d'un événement confidentiel ne sort pas
    // (comme layout_captions_data) ; si la liste des cachés ne peut pas être faite, aucune date ne sort
    $quiet = [];
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) {
        try {
            $people = [];
            $t = $pdo->prepare("SELECT media_id, person_id AS pid FROM media_tags WHERE media_id IN ($mk) UNION ALL SELECT media_id, entity_id AS pid FROM media_links WHERE media_id IN ($mk) AND entity_type='person'");
            $t->execute(array_merge($ids, $ids));
            foreach ($t->fetchAll(PDO::FETCH_ASSOC) as $r) { $people[(int) $r['media_id']][] = (int) $r['pid']; }
            if (!function_exists('cl_hidden_people')) { require_once __DIR__ . '/carte_libre.php'; }
            $hidden = cl_hidden_people($pdo, $people ? array_merge(...array_values($people)) : []);
            foreach ($people as $mid => $pids) { foreach ($pids as $pid) { if (isset($hidden[$pid])) { $quiet[$mid] = true; break; } } }
            $e = $pdo->prepare("SELECT ml.media_id FROM media_links ml JOIN events e ON e.id=ml.entity_id WHERE ml.media_id IN ($mk) AND ml.entity_type='event' AND COALESCE(e.is_private,0)=1");
            $e->execute($ids);
            foreach ($e->fetchAll(PDO::FETCH_COLUMN) as $mid) { $quiet[(int) $mid] = true; }
        } catch (Throwable $_) { foreach ($ids as $mid) { $quiet[$mid] = true; } }
    }
    return ['media' => array_map(static fn($r) => isset($quiet[(int) $r['id']]) ? ['id' => (int) $r['id'], 'date_text' => '', 'year' => null]
        : ['id' => (int) $r['id'], 'date_text' => (string) $r['date_text'], 'year' => ov2a_year((string) $r['date_text'])], $rows)];
}

/** ✍️ savait signer : les actes où la signature est notée (époux, épouses, personnes, témoins) et les signatures repérées sur les images */
function ov2a_signstats(PDO $pdo, array $q): array
{
    $cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(), 'name');
    $raw = [];
    $sig = static fn($v) => $v === null || $v === '' ? null : ((int) $v ? 1 : 0);
    // 🔒 un événement confidentiel ne compte pas (ni son année ni son lieu ne sortent)
    $pub = in_array('is_private', $cols, true) ? ' AND COALESCE(e.is_private,0)=0' : '';
    if (in_array('signed1', $cols, true)) {
        foreach ($pdo->query("SELECT e.scope, e.person_id, e.year, e.signed1, e.signed2, f.partner1_id, f.partner2_id, pl.name AS place FROM events e LEFT JOIN families f ON f.id=e.family_id LEFT JOIN places pl ON pl.id=e.place_id
            WHERE (e.signed1 IS NOT NULL OR e.signed2 IS NOT NULL)$pub") as $e) {
            $y = $e['year'] !== null ? (int) $e['year'] : null;
            if ($e['scope'] === 'family') {
                $raw[] = [(int) $e['partner1_id'], $sig($e['signed1']), $y, (string) $e['place'], 'acte'];
                $raw[] = [(int) $e['partner2_id'], $sig($e['signed2']), $y, (string) $e['place'], 'acte'];
            } else { $raw[] = [(int) $e['person_id'], $sig($e['signed1']), $y, (string) $e['place'], 'acte']; }
        }
        $wc = array_column($pdo->query('PRAGMA table_info(event_witnesses)')->fetchAll(), 'name');
        if (in_array('signed', $wc, true)) {
            foreach ($pdo->query('SELECT ew.person_id, ew.signed, e.year, pl.name AS place FROM event_witnesses ew JOIN events e ON e.id=ew.event_id LEFT JOIN places pl ON pl.id=e.place_id WHERE ew.signed IS NOT NULL' . $pub) as $w) {
                $raw[] = [(int) $w['person_id'], $sig($w['signed']), $w['year'] !== null ? (int) $w['year'] : null, (string) $w['place'], 'témoin'];
            }
        }
    }
    try { // une signature repérée sur une image : la personne savait signer
        foreach ($pdo->query("SELECT mt.person_id, m.date_text FROM media_tags mt JOIN media m ON m.id=mt.media_id WHERE COALESCE(mt.tag_type,'person')='signature'") as $s) {
            $raw[] = [(int) $s['person_id'], 1, ov2a_year((string) $s['date_text']), '', 'image'];
        }
    } catch (Throwable $_) {}
    $raw = array_values(array_filter($raw, static fn($r) => $r[0] > 0 && $r[1] !== null));
    $pids = array_values(array_unique(array_column($raw, 0)));
    if (!function_exists('cl_hidden_people')) { require_once __DIR__ . '/carte_libre.php'; }
    $hidden = cl_hidden_people($pdo, $pids);
    $info = [];
    foreach (array_chunk($pids, 400) as $chunk) {
        if (!$chunk) { continue; }
        foreach ($pdo->query('SELECT id, gender FROM persons WHERE id IN (' . implode(',', array_map('intval', $chunk)) . ')') as $p) {
            $info[(int) $p['id']] = (string) $p['gender']; // seulement le sexe : les statistiques ne nomment personne
        }
    }
    // la génération : comptée depuis la personne de départ (1), en remontant aux ancêtres
    $gen = []; $root = 0;
    try {
        require_once __DIR__ . '/diagram_genea.php'; require_once __DIR__ . '/diagram_options.php';
        $root = dgn_root($pdo, safe_int($q['root'] ?? 0));
        if ($root) { $gen = dgo_walk($pdo, $root, 0, true); }
    } catch (Throwable $_) { $gen = []; }
    $rows = [];
    foreach ($raw as [$pid, $s, $y, $pl, $from]) {
        if (isset($hidden[$pid]) || !isset($info[$pid])) { continue; }
        $rows[] = ['pid' => $pid, 'signed' => $s, 'year' => $y, 'place' => $pl, 'gender' => $info[$pid], 'gen' => isset($gen[$pid]) ? (int) $gen[$pid] : null, 'from' => $from];
    }
    return ['rows' => $rows, 'root' => $root, 'hidden' => count(array_filter($pids, static fn($p) => isset($hidden[$p])))];
}

function outils_v2a_dispatch(PDO $pdo, array $q): never
{
    try {
        $what = (string) ($q['what'] ?? '');
        if ($what === 'tree') { json_response(ov2a_tree($pdo, safe_int($q['id'] ?? 0))); }
        if ($what === 'people') { json_response(['people' => collage_people_rows($pdo, ov2a_ids($q['ids'] ?? ''))]); }
        if ($what === 'media') { json_response(ov2a_media($pdo, ov2a_ids($q['ids'] ?? ''))); }
        if ($what === 'signstats') { json_response(ov2a_signstats($pdo, $q)); }
        json_response(['error' => 'Demande inconnue.'], 422);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
}
