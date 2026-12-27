<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * LCNDA — 📊 Diagrammes du lot 17 ter (assets/js/heritage-diagram-lot17c.js, heritage-diagram-lot17d.js) : ce qui se lit dans la base
 * et que anim_people ne donne pas. Même route que le lot 17 : GET api.php?action=diagram_lot17&what=… (lib/diagram_lot17.php appelle
 * diagram_lot17ter_data). Lecture seule, tout est borné ; les textes sont échappés dans le navigateur.
 *  - dates      : 🗓 jour de la semaine × mois — les dates (texte) des mariages, des baptêmes ou des naissances (which=marr|bapt|birt) ;
 *  - households : 🏠 la maisonnée au recensement — chaque recensement de la base et qui vivait sous le même toit ;
 *  - deeds      : 🌾 terres de la famille — les textes des actes (achats, ventes, partages, testaments…) où une surface peut être écrite,
 *                 et les parcelles du cadastre reliées à une personne (surface en m²) ;
 *  - dowries    : 💍 dots comparées — les textes des contrats de mariage (et des événements qui parlent d'une dot) ;
 *  - careers    : 🪜 carrière d'une vie — les métiers successifs (événements « profession ») de la personne de départ et de ses ancêtres ;
 *  - blended    : 👪 famille recomposée — tous les couples des parents de la personne de départ (et les siens), avec leurs enfants ;
 *  - weather    : 🌡 la météo de chaque naissance — le temps du jour de naissance des ancêtres (packs 🌦 installés ; sinon installed=false) ;
 *  - tourvisit  : 🚗 « ▶ Rejouer la tournée » (heritage-tournee-animee.js) — les lieux de trois tournées toutes prêtes : mairies et archives
 *                 notées « à visiter » (étapes pas encore faites des 🚗 Sorties sur le terrain), cimetières de la famille (🪦 Tombes avec leur
 *                 position, étapes « tombe »), monuments aux morts où figure quelqu'un de la base (« mort pour la France », étapes « monument ») ;
 *                 seulement des lieux et des nombres, jamais un nom de personne ; une tombe liée à une fiche confidentielle ou à un vivant est laissée.
 * Confidentialité (comme le lot 17) : une fiche confidentielle n'est jamais prise ; avec share=1 ou en mode consultation 🔒, un vivant
 * devient « Personne vivante » ; ses dates (jour de naissance, météo de sa naissance, âge au recensement) ne sont jamais données.
 */

const DL17T_WHAT = ['dates', 'households', 'deeds', 'dowries', 'careers', 'blended', 'weather', 'tourvisit'];

/** les ancêtres de root sur gens générations (root compris) : [id => génération (1 = root)] */
function dl17t_ancestors(PDO $pdo, int $root, int $gens): array
{
    $par = dl17_parents($pdo); $out = []; $todo = [[$root, 1]];
    while ($todo) {
        [$id, $g] = array_shift($todo);
        if (!$id || isset($out[$id]) || $g > $gens) { continue; }
        $out[$id] = $g;
        foreach ($par[$id] ?? [] as $p) { if ($p) { $todo[] = [$p, $g + 1]; } }
    }
    return $out;
}

function dl17t_root(PDO $pdo, int $root): int
{
    if ($root > 0) { return $root; }
    try { return (int) ($pdo->query('SELECT id FROM persons WHERE is_start=1 ORDER BY id LIMIT 1')->fetchColumn() ?: 0); } catch (Throwable) { return 0; }
}

/** les partenaires de chaque couple : [famille => [id, id]] */
function dl17t_partners(PDO $pdo): array
{
    $out = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $out[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    return $out;
}

/** 🗓 les dates des mariages, des baptêmes ou des naissances (sans vivant ni fiche confidentielle : seulement le texte de la date) */
function dl17t_dates(PDO $pdo, string $which): array
{
    $TAGS = ['marr' => ['MARR', 'MRCI', 'MRRE'], 'bapt' => ['BAPM', 'CHR'], 'birt' => ['BIRT']];
    $tags = $TAGS[$which] ?? $TAGS['marr'];
    $h = dl17_hidden($pdo); $fam = dl17t_partners($pdo);
    $cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(), 'name');
    $conv = in_array('date_converted', $cols, true) && in_array('date_calendar', $cols, true) ? "CASE WHEN COALESCE(e.date_calendar,'gregorian')<>'gregorian' AND TRIM(COALESCE(e.date_converted,''))<>'' THEN e.date_converted ELSE e.date_text END" : 'e.date_text';
    $marks = implode(',', array_fill(0, count($tags), '?'));
    $s = $pdo->prepare("SELECT e.person_id, e.family_id, $conv AS d, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ($marks) AND TRIM(COALESCE(e.date_text,''))<>'' LIMIT 20000");
    $s->execute($tags); $rows = []; $skipped = 0;
    foreach ($s as $e) {
        $who = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []);
        if (!$who) { continue; }
        $hid = false; foreach ($who as $id) { if (isset($h[$id])) { $hid = true; } }
        if ($hid) { $skipped++; continue; }
        $rows[] = ['date' => mb_substr(trim((string) $e['d']), 0, 40), 'year' => $e['year'] !== null ? (int) $e['year'] : null];
    }
    return ['rows' => $rows, 'skipped' => $skipped];
}

/** 🏠 les recensements et leurs membres (le chef de ménage d'abord) */
function dl17t_households(PDO $pdo, bool $mask): array
{
    if (!dl17_has_table($pdo, 'census_records') || !dl17_has_table($pdo, 'census_members')) { return ['rows' => []]; }
    $names = dl17_names($pdo, $mask); $h = dl17_hidden($pdo); $lim = (int) date_ici('Y') - 100;
    $places = []; foreach ($pdo->query('SELECT id, name FROM places') as $p) { $places[(int) $p['id']] = (string) $p['name']; }
    $rec = [];
    foreach ($pdo->query('SELECT id, year, address, place_id FROM census_records ORDER BY year, id LIMIT 400') as $r) { $rec[(int) $r['id']] = $r; }
    $rows = []; $shown = []; // les foyers où au moins une personne est nommée
    foreach ($pdo->query('SELECT census_id, person_id, display_name, age_text, occupation, household_position FROM census_members ORDER BY census_id, is_primary DESC, id') as $m) {
        $cid = (int) $m['census_id']; if (!isset($rec[$cid])) { continue; }
        $y = (int) $rec[$cid]['year']; $pid = $m['person_id'] !== null ? (int) $m['person_id'] : 0;
        $age = preg_match('/^\s*(\d{1,3})/', (string) $m['age_text'], $mm) ? (int) $mm[1] : null;
        $living = false;
        if ($pid) {
            if (($h[$pid] ?? '') === 'private') { continue; }
            $living = ($h[$pid] ?? '') === 'living';
            $name = $names[$pid]['name'] ?? trim((string) $m['display_name']);
        } else {
            $name = mb_substr(trim((string) $m['display_name']), 0, 80) ?: 'Sans nom';
            // une personne non reliée d'un recensement récent : peut-être vivante, on ne la nomme pas
            if ($y >= $lim && ($age === null || $y - $age > $lim)) { $living = true; }
        }
        if ($living && $mask) { $name = 'Personne vivante'; } else { $shown[$cid] = true; }
        $where = trim(implode(', ', array_filter([trim((string) $rec[$cid]['address']), $places[(int) $rec[$cid]['place_id']] ?? ''])));
        $rows[] = ['house' => (string) $cid, 'year' => $y, 'place' => mb_substr($where, 0, 100), 'name' => $name, 'role' => mb_substr(trim((string) $m['household_position']), 0, 40),
            'age' => $living ? null : $age, 'occ' => $living ? '' : mb_substr(trim((string) $m['occupation']), 0, 60), 'pid' => $living ? 0 : $pid];
        if (count($rows) >= 3000) { break; }
    }
    foreach ($rows as &$r) { if (!isset($shown[(int) $r['house']])) { $r['place'] = ''; } } unset($r); // 🔒 un foyer où personne n'est nommé : pas son adresse
    return ['rows' => $rows];
}

const DL17T_LAND_RX = '/arpent|perche|toise|journa|hectare|\bha\b|\bares?\b|centiare|s[eé]t[eé]r|setier|boissel|quarton|carton|verge|acre|m2|m²|ouvr[eé]e|bonnier|fauch[eé]e|homm[eé]e|mesur|surface|contenance|terre|vigne|\bpr[eé]s?\b|champ|bois/iu';

/** 🌾 les textes des actes qui peuvent dire une surface, et les parcelles du cadastre reliées à une personne */
function dl17t_deeds(PDO $pdo, bool $mask): array
{
    $names = dl17_names($pdo, $mask); $h = dl17_hidden($pdo); $fam = dl17t_partners($pdo); $rows = [];
    $q = $pdo->query("SELECT e.person_id, e.family_id, e.year, COALESCE(e.title,'') AS ti, COALESCE(e.description,'') AS de, COALESCE(t.label,'') AS lab, COALESCE(p.name,'') AS place
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id
        WHERE t.gedcom_tag NOT IN ('BIRT','DEAT','BURI','CHR','BAPM','CREM') ORDER BY e.year, e.id LIMIT 20000");
    foreach ($q as $e) {
        $txt = trim($e['ti'] . ' ' . $e['de']); if ($txt === '' || !preg_match('/\d|\b(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|demi)\b/iu', $txt) || !preg_match(DL17T_LAND_RX, $txt)) { continue; }
        $who = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []);
        $skip = false; $n = [];
        foreach ($who as $id) { if (isset($h[$id]) || !isset($names[$id])) { $skip = true; } else { $n[] = $names[$id]['name']; } } // texte libre : ni fiche confidentielle, ni vivant
        if ($skip || !$n) { continue; }
        $rows[] = ['who' => implode(' et ', $n), 'year' => $e['year'] !== null ? (int) $e['year'] : null, 'what' => mb_substr(trim((string) $e['lab']), 0, 60), 'text' => mb_substr($txt, 0, 400), 'place' => mb_substr((string) $e['place'], 0, 80)];
        if (count($rows) >= 600) { break; }
    }
    $parcels = [];
    if (dl17_has_table($pdo, 'cadastre_parcels') && dl17_has_table($pdo, 'cadastre_parcel_links')) {
        foreach ($pdo->query("SELECT p.surface_m2, p.commune_name, p.section, p.numero, p.lieu_dit, l.target_id, l.date_from FROM cadastre_parcels p JOIN cadastre_parcel_links l ON l.parcel_id=p.id WHERE l.kind='person' AND p.surface_m2 > 0 LIMIT 600") as $c) {
            $id = (int) $c['target_id']; if (isset($h[$id]) || !isset($names[$id])) { continue; }
            $parcels[] = ['who' => $names[$id]['name'], 'year' => preg_match('/(\d{4})/', (string) $c['date_from'], $m) ? (int) $m[1] : null, 'm2' => (int) $c['surface_m2'],
                'what' => mb_substr(trim(implode(' ', array_filter([(string) $c['section'], (string) $c['numero'], (string) $c['lieu_dit']]))), 0, 60), 'place' => mb_substr((string) $c['commune_name'], 0, 80)];
        }
    }
    return ['rows' => $rows, 'parcels' => $parcels];
}

/** 💍 les textes des contrats de mariage (et des événements qui parlent d'une dot) */
function dl17t_dowries(PDO $pdo, bool $mask): array
{
    $names = dl17_names($pdo, $mask); $h = dl17_hidden($pdo); $fam = dl17t_partners($pdo); $rows = [];
    $q = $pdo->query("SELECT e.person_id, e.family_id, e.year, COALESCE(e.title,'') AS ti, COALESCE(e.description,'') AS de, t.gedcom_tag AS tag
        FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE t.gedcom_tag IN ('MARC','MARS') OR LOWER(COALESCE(e.title,'') || ' ' || COALESCE(e.description,'')) LIKE '%dot%' ORDER BY e.year, e.id LIMIT 20000");
    foreach ($q as $e) {
        $txt = trim($e['ti'] . ' ' . $e['de']); if ($txt === '' || ($e['tag'] !== 'MARC' && $e['tag'] !== 'MARS' && !preg_match('/\bdots?\b|\bdotale|apport/iu', $txt))) { continue; }
        $who = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []);
        $skip = false; $n = [];
        foreach ($who as $id) { if (isset($h[$id]) || !isset($names[$id])) { $skip = true; } else { $n[] = $names[$id]['name']; } } // texte libre : ni fiche confidentielle, ni vivant
        if ($skip || !$n) { continue; }
        $rows[] = ['who' => implode(' et ', $n), 'year' => $e['year'] !== null ? (int) $e['year'] : null, 'text' => mb_substr($txt, 0, 400)];
        if (count($rows) >= 400) { break; }
    }
    return ['rows' => $rows];
}

/** 🪜 les métiers successifs de la personne de départ et de ses ancêtres (gens générations) */
function dl17t_careers(PDO $pdo, int $root, int $gens, bool $mask): array
{
    $root = dl17t_root($pdo, $root); if (!$root) { return ['rows' => []]; }
    $names = dl17_names($pdo, $mask); $h = dl17_hidden($pdo); $anc = dl17t_ancestors($pdo, $root, $gens); $rows = [];
    $q = $pdo->query("SELECT e.person_id, e.year, e.date_text, COALESCE(NULLIF(TRIM(e.title),''), NULLIF(TRIM(e.description),''), '') AS o FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.person_id IS NOT NULL AND (t.gedcom_tag IN ('OCCU','PROF') OR t.slug IN ('occupation','profession','metier','métier')) ORDER BY e.year, e.id");
    foreach ($q as $e) {
        $id = (int) $e['person_id']; if (!isset($anc[$id]) || isset($h[$id]) || !isset($names[$id]) || trim((string) $e['o']) === '') { continue; } // (un vivant : ni nommé ni ses métiers)
        $rows[] = ['who' => $names[$id]['name'], 'gen' => $anc[$id], 'year' => $e['year'] !== null ? (int) $e['year'] : null, 'job' => mb_substr(trim((string) $e['o']), 0, 60)];
        if (count($rows) >= 800) { break; }
    }
    return ['rows' => $rows];
}

/** 👪 les couples de la personne de départ et de ses parents, avec leurs enfants */
function dl17t_blended(PDO $pdo, int $root, bool $mask): array
{
    $root = dl17t_root($pdo, $root); if (!$root) { return ['unions' => [], 'kids' => []]; }
    $names = dl17_names($pdo, $mask); $h = dl17_hidden($pdo); $par = dl17_parents($pdo);
    $years = []; foreach ($pdo->query("SELECT e.person_id, MIN(e.year) y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.year IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') GROUP BY e.person_id") as $r) { $years[(int) $r['person_id']] = (int) $r['y']; }
    $myears = []; foreach ($pdo->query("SELECT e.family_id, MIN(e.year) y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id IS NOT NULL AND e.year IS NOT NULL AND t.gedcom_tag IN ('MARR','MRCI','MRRE','_PRS') GROUP BY e.family_id") as $r) { $myears[(int) $r['family_id']] = (int) $r['y']; }
    $centre = array_values(array_filter(array_merge([$root], $par[$root] ?? [])));
    $liv = []; // les vivants : « Personne vivante », « Personne vivante 2 »… (pour ne pas confondre deux vivants dans le dessin)
    $nameOf = static function (int $id) use ($h, $names, &$liv, $mask) {
        if (($h[$id] ?? '') === 'private' || !isset($names[$id])) { return null; }
        if (($h[$id] ?? '') !== 'living' || !$mask) { return $names[$id]['name']; }
        $liv[$id] ??= count($liv) + 1; return 'Personne vivante' . ($liv[$id] > 1 ? ' ' . $liv[$id] : '');
    };
    $unions = []; $kids = []; $seenF = [];
    $fq = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=? ORDER BY id');
    $cq = $pdo->prepare('SELECT child_id FROM family_children WHERE family_id=? ORDER BY id');
    foreach ($centre as $c) {
        $fq->execute([$c, $c]);
        foreach ($fq->fetchAll() as $f) {
            $fid = (int) $f['id']; if (isset($seenF[$fid])) { continue; } $seenF[$fid] = true;
            $a = (int) $f['partner1_id']; $b = (int) $f['partner2_id'];
            if (($a && ($h[$a] ?? '') === 'private') || ($b && ($h[$b] ?? '') === 'private')) { continue; }
            $na = $a ? $nameOf($a) : ''; $nb = $b ? $nameOf($b) : '';
            $unions[] = ['a' => $na ?? '', 'b' => $nb ?? '', 'year' => isset($myears[$fid]) && !isset($h[$a]) && !isset($h[$b]) ? $myears[$fid] : null, 'id' => (string) $fid];
            $cq->execute([$fid]);
            foreach ($cq->fetchAll() as $k) {
                $kid = (int) $k['child_id']; $nk = $nameOf($kid); if ($nk === null) { continue; }
                $kids[] = ['name' => $nk, 'a' => $na ?? '', 'b' => $nb ?? '', 'born' => isset($h[$kid]) ? null : ($years[$kid] ?? null), 'me' => $kid === $root];
            }
            if (count($unions) >= 24) { break 2; }
        }
    }
    return ['unions' => $unions, 'kids' => $kids];
}

/** 🌡 le temps du jour de naissance des ancêtres (packs 🌦 Météo d'autrefois) */
function dl17t_weather(PDO $pdo, int $root, int $gens, bool $mask): array
{
    require_once __DIR__ . '/meteo.php';
    if (!meteo_files()) { return ['installed' => false, 'rows' => []]; }
    $root = dl17t_root($pdo, $root); if (!$root) { return ['installed' => true, 'rows' => []]; }
    $names = dl17_names($pdo, $mask); $h = dl17_hidden($pdo); $anc = dl17t_ancestors($pdo, $root, $gens);
    $ids = []; $evOf = [];
    $q = $pdo->query("SELECT e.id, e.person_id, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') ORDER BY (t.gedcom_tag='BIRT') DESC, e.id");
    foreach ($q as $e) { $pid = (int) $e['person_id']; if (!isset($anc[$pid]) || isset($h[$pid]) || isset($evOf[$pid])) { continue; } $evOf[$pid] = (int) $e['id']; $ids[] = (int) $e['id']; } // (un vivant : jamais sa naissance)
    $rows = []; $missing = 0;
    foreach (meteo_event_rows($pdo, $ids) as $e) {
        $pid = (int) $e['person_id']; $r = meteo_for_event($e);
        if (empty($r['ok']) || !isset($r['day'])) { $missing++; continue; }
        $d = $r['day'];
        $rows[] = ['name' => $names[$pid]['name'] ?? '', 'gen' => $anc[$pid], 'date' => (string) ($r['date'] ?? ''), 'place' => mb_substr((string) ($e['place_name'] ?? ''), 0, 80),
            'tmin' => isset($d['tn']) ? round((float) $d['tn'], 1) : null, 'tmax' => isset($d['tx']) ? round((float) $d['tx'], 1) : null, 'rain' => isset($d['rr']) ? round((float) $d['rr'], 1) : null,
            'anomaly' => $r['normal']['anomaly'] ?? null];
    }
    usort($rows, static fn($x, $y) => [$x['gen'], $x['date']] <=> [$y['gen'], $y['date']]);
    return ['installed' => true, 'rows' => $rows, 'missing' => $missing];
}

/** 🚗 les lieux des tournées toutes prêtes (lecture seule ; les tables absentes ne sont pas créées) : [{set, kind, name, place, lat, lon, n}] */
function dl17t_tourvisit(PDO $pdo): array
{
    $h = dl17_hidden($pdo); $rows = [];
    $ok = static fn($la, $lo): bool => is_numeric($la) && is_numeric($lo) && abs((float) $la) <= 90 && abs((float) $lo) <= 180 && !(abs((float) $la) < 1e-9 && abs((float) $lo) < 1e-9);
    $txt = static fn($v, int $n = 80): string => mb_substr(trim(preg_replace('/\s+/u', ' ', (string) $v) ?? ''), 0, $n);
    $add = static function (string $set, string $kind, string $name, string $place, $la, $lo, int $n) use (&$rows, $ok, $txt): void {
        if (!$ok($la, $lo) || count($rows) >= 6000) { return; }
        $rows[] = ['set' => $set, 'kind' => $kind, 'name' => $txt($name), 'place' => $txt($place), 'lat' => round((float) $la, 6), 'lon' => round((float) $lo, 6), 'n' => $n];
    };
    // 🏛 mairies et archives notées « à visiter » : les étapes pas encore faites des sorties sur le terrain
    if (dl17_has_table($pdo, 'field_trip_stops')) {
        foreach ($pdo->query("SELECT kind, title, place_text, lat, lon, done FROM field_trip_stops WHERE kind IN ('mairie','archives','tombe','monument') AND lat IS NOT NULL AND lon IS NOT NULL ORDER BY id LIMIT 3000") as $r) {
            $k = (string) $r['kind'];
            if ($k === 'mairie' || $k === 'archives') { if ((int) $r['done'] === 1) { continue; } $add('todo', $k, $k === 'archives' ? (string) ($r['title'] ?: 'Archives') : '', (string) $r['place_text'], $r['lat'], $r['lon'], 0); }
            elseif ($k === 'tombe') { $add('graves', 'cimetiere', '', (string) $r['place_text'], $r['lat'], $r['lon'], 0); }
            else { $add('monuments', 'monument', '', (string) $r['place_text'], $r['lat'], $r['lon'], 0); }
        }
    }
    // 🪦 les tombes de la famille avec leur position (une tombe liée à une fiche confidentielle ou à un vivant : laissée)
    if (dl17_has_table($pdo, 'graves')) {
        $who = [];
        if (dl17_has_table($pdo, 'grave_persons')) { foreach ($pdo->query('SELECT grave_id, person_id FROM grave_persons') as $g) { $who[(int) $g['grave_id']][] = (int) $g['person_id']; } }
        foreach ($pdo->query('SELECT id, cemetery_name, city, gps_lat, gps_lon FROM graves WHERE gps_lat IS NOT NULL AND gps_lon IS NOT NULL ORDER BY id LIMIT 3000') as $g) {
            $ids = $who[(int) $g['id']] ?? []; $hid = false; foreach ($ids as $id) { if (isset($h[$id])) { $hid = true; } }
            if ($hid) { continue; }
            $add('graves', 'cimetiere', (string) $g['cemetery_name'], (string) $g['city'], $g['gps_lat'], $g['gps_lon'], count($ids));
        }
    }
    // 🎖 les monuments aux morts : le lieu de naissance de chaque « mort pour la France » de la base (le nombre de noms, jamais les noms)
    $cols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(), 'name');
    if (in_array('mort_pour_la_france', $cols, true)) {
        $by = [];
        $q = $pdo->query("SELECT e.person_id AS pid, pl.name, COALESCE(e.precise_lat, pl.latitude) AS lat, COALESCE(e.precise_lon, pl.longitude) AS lon FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id
            JOIN persons p ON p.id=e.person_id WHERE p.mort_pour_la_france IN ('yes','1','oui') AND t.gedcom_tag IN ('BIRT','CHR','BAPM') ORDER BY (t.gedcom_tag='BIRT') DESC, e.id");
        $seen = [];
        foreach ($q as $r) {
            $pid = (int) $r['pid']; if (isset($seen[$pid]) || isset($h[$pid])) { continue; } $seen[$pid] = true;
            if (!$ok($r['lat'], $r['lon'])) { continue; }
            $k = round((float) $r['lat'], 4) . ',' . round((float) $r['lon'], 4);
            $by[$k] ??= ['place' => (string) $r['name'], 'lat' => $r['lat'], 'lon' => $r['lon'], 'n' => 0];
            $by[$k]['n']++;
        }
        foreach ($by as $m) { $add('monuments', 'monument', '', $m['place'], $m['lat'], $m['lon'], $m['n']); }
    }
    return ['rows' => $rows];
}

function diagram_lot17ter_data(PDO $pdo, string $what, array $q, bool $mask): array
{
    $root = (int) ($q['root'] ?? 0); $gens = max(1, min(6, (int) ($q['gens'] ?? 4) ?: 4));
    return match ($what) {
        'dates' => dl17t_dates($pdo, (string) ($q['which'] ?? 'marr')),
        'households' => dl17t_households($pdo, $mask),
        'deeds' => dl17t_deeds($pdo, $mask),
        'dowries' => dl17t_dowries($pdo, $mask),
        'careers' => dl17t_careers($pdo, $root, $gens, $mask),
        'blended' => dl17t_blended($pdo, $root, $mask),
        'weather' => dl17t_weather($pdo, $root, $gens, $mask),
        'tourvisit' => dl17t_tourvisit($pdo),
    };
}
