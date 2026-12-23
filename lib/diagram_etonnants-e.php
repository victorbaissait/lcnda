<?php
declare(strict_types=1);

/**
 * LCNDA — 📊 Diagrammes étonnants, lot e (assets/js/heritage-diagram-etonnants-e.js) : ce qui se lit dans la base et que anim_people ne donne pas.
 * Même route que le lot 17 : GET api.php?action=diagram_lot17&what=etefaits (lib/diagram_lot17.php appelle diagram_etonnants_e_data).
 * Lecture seule, borné, rien en ligne ; les textes sont échappés dans le navigateur.
 *  - etefaits : 🪐 le système solaire et 🩻 la radiographie de l'arbre — pour chaque personne montrable : son nombre d'événements, son nombre de
 *               sources, s'il reste une photo ; et les faits où deux sources ne disent pas la même chose (la personne, le fait, les deux versions).
 * Confidentialité : une fiche confidentielle n'est jamais prise ; un vivant non plus (ni nommé, ni compté, ni daté), dans l'app comme en
 * consultation 🔒 ou sur un appareil invité : ces dessins s'exportent et se partagent.
 */

const DLEE_MAX = 60000;

/** @return array{facts: array<int, array{0:int,1:int,2:int,3:int}>, breaks: array<int, array{0:int,1:string,2:string,3:string}>} */
function dlee_facts(PDO $pdo): array
{
    require_once __DIR__ . '/diagram_nouveaux2.php'; // dn2_person_sources
    $hid = dl17_hidden($pdo); $show = [];
    foreach ($pdo->query("SELECT id FROM persons WHERE COALESCE(kind,'person')<>'animal' ORDER BY id") as $r) { $id = (int) $r['id']; if (!isset($hid[$id])) { $show[$id] = [0, 0, 0]; } if (count($show) >= DLEE_MAX) { break; } }
    $fam = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    foreach ($pdo->query('SELECT person_id, family_id, COUNT(*) AS n FROM events GROUP BY person_id, family_id') as $e) {
        foreach ($e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []) as $p) { if (isset($show[$p])) { $show[$p][0] += (int) $e['n']; } }
    }
    foreach (dn2_person_sources($pdo) as $id => $k) { if (isset($show[$id])) { $show[$id][1] = (int) array_sum($k); } }
    $cols = array_flip(array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), 'name'));
    if (isset($cols['portrait_media_id'])) { foreach ($pdo->query('SELECT id FROM persons WHERE portrait_media_id IS NOT NULL') as $r) { if (isset($show[(int) $r['id']])) { $show[(int) $r['id']][2] = 1; } } }
    // une photo de la personne, pas l'image d'un acte (la même règle que lib/picker.php)
    if (dl17_has_table($pdo, 'media_links')) { foreach ($pdo->query("SELECT DISTINCT ml.entity_id AS id FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type='person' AND m.media_type='image' AND COALESCE(m.is_person_photo,0)=1") as $r) { if (isset($show[(int) $r['id']])) { $show[(int) $r['id']][2] = 1; } } }
    // les faits notés deux fois autrement : la même règle que « Contradictions entre sources » (une année ou un lieu qui diffère)
    $WHAT = ['BIRT' => 'Naissance', 'CHR' => 'Baptême', 'BAPM' => 'Baptême', 'MARR' => 'Mariage', 'DEAT' => 'Décès', 'BURI' => 'Sépulture']; $g = [];
    foreach ($pdo->query("SELECT e.person_id, e.family_id, e.date_text, e.year, COALESCE(p.name,'') AS place, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM','MARR','DEAT','BURI') ORDER BY e.id") as $e) {
        $year = $e['year'] !== null ? (string) (int) $e['year'] : (preg_match('/(\d{3,4})/', (string) $e['date_text'], $m) ? $m[1] : '');
        // un mariage suit le couple : deux mariages avec deux conjoints ne se contredisent pas
        $who = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []); $k2 = $e['person_id'] !== null ? '' : 'f' . (int) $e['family_id'];
        foreach ($who as $p) { if (isset($show[$p])) { $g[$p . '|' . $WHAT[(string) $e['tag']] . '|' . $k2][] = [$year, mb_substr(trim((string) $e['place']), 0, 80)]; } }
    }
    $breaks = [];
    foreach ($g as $k => $lines) {
        if (count($lines) < 2) { continue; }
        [$id, $what] = explode('|', $k); $a = null;
        foreach ([0, 1] as $c) { $v = array_values(array_unique(array_filter(array_column($lines, $c), static fn($x) => $x !== ''))); if ($c === 1) { $u = []; foreach ($v as $x) { $u[mb_strtolower($x)] ??= $x; } $v = array_values($u); } if (count($v) > 1) { $a = [$v[0], $v[1]]; break; } }
        if ($a) { $breaks[] = [(int) $id, $what, $a[0], $a[1]]; if (count($breaks) >= 2000) { break; } }
    }
    $facts = []; foreach ($show as $id => $x) { $facts[] = [$id, $x[0], $x[1], $x[2]]; }
    return ['facts' => $facts, 'breaks' => $breaks];
}

function diagram_etonnants_e_data(PDO $pdo, string $what, array $q): array
{
    if ($what !== 'etefaits') { throw new LcndaBadInput('Donnée inconnue.'); }
    return dlee_facts($pdo);
}
