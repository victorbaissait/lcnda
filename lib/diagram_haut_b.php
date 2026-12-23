<?php
declare(strict_types=1);

/**
 * LCNDA — 🛰 Diagrammes « vus d'en haut », lot B (assets/js/heritage-diagram-haut-b.js) : ce qui se lit dans la base et que anim_people ne donne pas.
 * Même route que le lot 17 : GET api.php?action=diagram_lot17&what=hb… (lib/diagram_lot17.php appelle diagram_haut_b_data).
 *  - hbglobe  : 🌍 la Terre à l'heure de sa naissance — les naissances (ou baptêmes), mariages et décès avec la date écrite, l'heure de l'acte et le lieu :
 *                 &ids=12,34     ceux de ces personnes (300 au plus) ;
 *                 &jour=07-14    les naissances de ce jour-là, quelle que soit l'année (60 au plus) ;
 *                 &heures=1      les naissances dont l'heure est écrite (400 au plus).
 *               rows : [[personne, n|b|m|d, date écrite, AAAA-MM-JJ ou '', année ou 0, heure ou '', lieu, latitude, longitude, lieu (id), conjoint ou 0]…]
 *  - hbphotos : 💡 la famille s'allume — les photos qui ont un lieu et une année : [[photo, personne ou 0, année, lieu, latitude, longitude]…]
 *               (le lieu de la photo, sinon celui de l'événement où elle est rangée ; l'image d'un acte n'est pas une photo).
 * Lecture seule, borné, rien en ligne ; les textes sont échappés dans le navigateur.
 * Confidentialité : un vivant ou une fiche confidentielle n'est jamais pris (ni compté, ni daté), dans l'app comme en consultation 🔒 ou sur un appareil
 * invité ; les événements, lieux et images confidentiels ou masqués sont retirés d'abord (les vues temporaires des exports). Ces dessins se partagent.
 */

const DHB_MAX = 20000; // lignes lues au plus

/** retire ce qui est confidentiel, puis rend les fiches à ne jamais prendre : [id => 'living'|'private'] */
function dhb_hidden(PDO $pdo): array
{
    if (!function_exists('private_events_shadow')) { require_once __DIR__ . '/heritage_tools.php'; }
    require_once __DIR__ . '/visibilite.php';
    if (!private_events_shadow($pdo) || !vis_shadow($pdo, true, true)) { throw new RuntimeException('Les éléments confidentiels n’ont pas pu être retirés : rien n’a été compté.'); }
    $h = df_hidden_people($pdo);
    if (dhb_has_col($pdo, 'persons', 'kind')) { foreach ($pdo->query("SELECT id FROM persons WHERE kind='animal'") as $r) { $h[(int) $r['id']] = 'private'; } }
    return $h;
}

function dhb_has_col(PDO $pdo, string $t, string $c): bool
{
    foreach ($pdo->query("PRAGMA main.table_info($t)") as $r) { if ((string) $r['name'] === $c) { return true; } }
    return false;
}

/** la date au jour près, en grégorien : « 14 juillet 1802 » → 1802-07-14 ; « 25 messidor an X » : la clé de tri de l'événement ; '' si le jour n'est pas sûr */
function dhb_iso(string $text, string $sort): string
{
    $p = cal_parse_date($text);
    if ($p && $p[1] !== null && $p[2] !== null) { return $p[3] ? '' : sprintf('%04d-%02d-%02d', $p[0], $p[1], $p[2]); }
    return preg_match('/^\s*(le\s+)?\d{1,2}\s*(er)?\s+(\p{L}+\.?\s+){1,2}(de\s+l.)?an\s+[ivx\d]/iu', $text) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $sort) ? $sort : '';
}

/** @return array<int, array<int, int|float|string|null>> */
function dhb_globe(PDO $pdo, array $q): array
{
    $ids = $q['ids'] ?? ''; $jour = $q['jour'] ?? ''; $heures = ($q['heures'] ?? '') === '1';
    if ($ids !== '' && !preg_match('/^\d{1,9}(,\d{1,9}){0,299}$/', $ids)) { throw new LcndaBadInput('Valeur incorrecte : ids.'); }
    if ($jour !== '' && !preg_match('/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/', $jour)) { throw new LcndaBadInput('Valeur incorrecte : jour.'); }
    $hid = dhb_hidden($pdo); $aHeure = dhb_has_col($pdo, 'events', 'event_time');
    if ($ids === '' && $jour === '' && (!$heures || !$aHeure)) { return []; }
    $birth = "g.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.person_id IS NOT NULL"; $args = [];
    if ($ids !== '') {
        $l = array_values(array_unique(array_map('intval', explode(',', $ids)))); $in = implode(',', array_fill(0, count($l), '?')); $args = [...$l, ...$l, ...$l];
        $where = "(g.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT') AND e.person_id IN ($in)) OR (g.gedcom_tag='MARR' AND (f.partner1_id IN ($in) OR f.partner2_id IN ($in)))"; $max = 1500;
    } elseif ($jour !== '') { $where = "$birth AND (e.sort_date LIKE ? OR e.date_text LIKE ?)"; $args = ['____-' . $jour, '%-' . $jour]; $max = 60; }
    else { $where = "$birth AND TRIM(COALESCE(e.event_time,''))<>''"; $max = 400; }
    $s = $pdo->prepare("SELECT e.person_id, e.family_id, e.date_text, COALESCE(e.sort_date,'') AS sort_date, e.year, " . ($aHeure ? "COALESCE(e.event_time,'')" : "''") . " AS heure, g.gedcom_tag AS tag, e.place_id, COALESCE(p.name,'') AS place, p.latitude, p.longitude, f.partner1_id, f.partner2_id
        FROM events e JOIN event_types g ON g.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id LEFT JOIN families f ON f.id=e.family_id WHERE $where ORDER BY e.id LIMIT " . DHB_MAX);
    $s->execute($args); $rows = []; $ne = []; $want = $ids !== '' ? array_flip(array_map('intval', explode(',', $ids))) : null;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $e) {
        $who = $e['person_id'] !== null ? [(int) $e['person_id']] : array_values(array_filter([(int) $e['partner1_id'], (int) $e['partner2_id']]));
        if (!$who || array_filter($who, static fn($id) => isset($hid[$id]))) { continue; }
        $iso = dhb_iso((string) $e['date_text'], (string) $e['sort_date']); if ($jour !== '' && substr($iso, 5) !== $jour) { continue; }
        $k = ['BIRT' => 'n', 'CHR' => 'b', 'BAPM' => 'b', 'MARR' => 'm', 'DEAT' => 'd'][(string) $e['tag']]; $la = $e['latitude'] !== null ? (float) $e['latitude'] : null; $lo = $e['longitude'] !== null ? (float) $e['longitude'] : null;
        if ($la !== null && $lo !== null && abs($la) < 1e-9 && abs($lo) < 1e-9) { $la = $lo = null; }
        foreach ($who as $i => $id) {
            if ($want !== null && !isset($want[$id])) { continue; }
            $rows[] = [$id, $k, mb_substr(trim((string) $e['date_text']), 0, 60), $iso, (int) $e['year'], mb_substr(trim((string) $e['heure']), 0, 20), mb_substr((string) $e['place'], 0, 90), $la, $lo, (int) $e['place_id'], count($who) === 2 ? $who[1 - $i] : 0];
            if ($k === 'n') { $ne[$id] = true; }
        }
        if (count($rows) >= $max * 2) { break; }
    }
    return array_slice(array_values(array_filter($rows, static fn($r) => $r[1] !== 'b' || !isset($ne[$r[0]]))), 0, $max); // un baptême ne sert que s'il n'y a pas de naissance
}

/** @return array<int, array<int, int|float|string|null>> */
function dhb_photos(PDO $pdo): array
{
    if (!dl17_has_table($pdo, 'media') || !dl17_has_table($pdo, 'media_links')) { return []; }
    $hid = dhb_hidden($pdo); $aLieu = dhb_has_col($pdo, 'media', 'place_id') ? 'm.place_id' : 'NULL';
    $fam = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    $M = [];
    foreach ($pdo->query("SELECT m.id, COALESCE(m.date_text,'') AS date_text, $aLieu AS place_id FROM media m WHERE m.media_type='image' AND (COALESCE(m.is_person_photo,0)=1 OR $aLieu IS NOT NULL) ORDER BY m.id LIMIT " . DHB_MAX) as $m) {
        $M[(int) $m['id']] = ['y' => preg_match('/(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)/', (string) $m['date_text'], $x) ? (int) $x[1] : 0, 'p' => (int) $m['place_id'], 'who' => []];
    }
    if (!$M) { return []; }
    foreach ($pdo->query("SELECT l.media_id, l.entity_type, l.entity_id, e.person_id, e.family_id, e.place_id, e.year FROM media_links l LEFT JOIN events e ON l.entity_type='event' AND e.id=l.entity_id WHERE l.entity_type IN ('person','family','event')") as $l) {
        $id = (int) $l['media_id']; if (!isset($M[$id])) { continue; }
        $who = match ((string) $l['entity_type']) { 'person' => [(int) $l['entity_id']], 'family' => $fam[(int) $l['entity_id']] ?? [], default => $l['person_id'] !== null ? [(int) $l['person_id']] : ($fam[(int) $l['family_id']] ?? []) };
        foreach ($who as $w) { $M[$id]['who'][$w] = true; }
        if ($l['entity_type'] === 'event') { $M[$id]['p'] = $M[$id]['p'] ?: (int) $l['place_id']; $M[$id]['y'] = $M[$id]['y'] ?: (int) $l['year']; }
    }
    $places = []; foreach ($pdo->query('SELECT id, name, latitude, longitude FROM places') as $p) { $la = $p['latitude'] !== null ? (float) $p['latitude'] : null; $lo = $p['longitude'] !== null ? (float) $p['longitude'] : null; $nul = $la === null || $lo === null || (abs($la) < 1e-9 && abs($lo) < 1e-9); $places[(int) $p['id']] = [mb_substr((string) $p['name'], 0, 90), $nul ? null : $la, $nul ? null : $lo]; }
    $rows = [];
    foreach ($M as $id => $m) {
        if (!$m['y'] || !isset($places[$m['p']]) || $places[$m['p']][0] === '' || array_intersect_key($hid, $m['who'])) { continue; } // une seule personne vivante ou confidentielle sur la photo : elle n'est pas prise
        foreach (array_keys($m['who']) ?: [0] as $w) { $rows[] = [$id, $w, $m['y'], ...$places[$m['p']]]; }
        if (count($rows) >= DHB_MAX) { break; }
    }
    return $rows;
}

function diagram_haut_b_data(PDO $pdo, string $what, array $q): array
{
    return match ($what) {
        'hbglobe' => ['rows' => dhb_globe($pdo, $q)],
        'hbphotos' => ['rows' => dhb_photos($pdo)],
        default => throw new LcndaBadInput('Donnée inconnue.'),
    };
}
