<?php
declare(strict_types=1);

/**
 * LCNDA — 📊 Huit diagrammes de plus (assets/js/heritage-diagram-nouveaux1.js) : les données prises dans l'arbre.
 * GET api.php?action=diagram_nouveaux1&what=base[&share=1]  (lecture seule, borné ; les textes sont échappés dans le navigateur)
 *  - base : toute la base en abrégé, une seule lecture pour les huit sortes (éventail de descendance, génogramme,
 *    consanguinité couple par couple, taille des familles, tresse des lignées, notre famille et l'Histoire, courbes compactes,
 *    comparer deux familles) ; les calculs se font dans le navigateur (testés dans Node).
 *    people   : [{id, n, s, l, by, bd, dy, dd, liv, occ, bp, dp, sg, pid, hl?}] — s : h | f | '' ; bd / dd : « 1890-05-07 »
 *               (jour près, pour les jumeaux) ; sg : a signé un acte (1), n'a pas signé (0), on ne sait pas (null) ;
 *    families : [{id, a, b, my, st, kids: [[id, adopté 0|1], …]}] — st : m (mariés), u (union sans mariage noté),
 *               s (séparés), d (divorcés) ;
 *    places   : {id: [nom, lat, lon]} ; root : la personne de départ ; health : true si la santé est montrée.
 * Confidentialité (comme lib/diagram_plus.php) : une fiche confidentielle n'est jamais nommée (« Fiche confidentielle »,
 * sans lien, sans dates ni lieux) ; avec share=1 (« pour partager ») ou en mode consultation 🔒, un vivant devient
 * « Personne vivante » (sans dates ni lieux). 🩺 La santé (lib/sante.php) n'est lue que si Réglages → Données → « Santé de la
 * famille » est montré (jamais en mode consultation), et seulement pour des personnes décédées, jamais pour une fiche
 * confidentielle ni pour un vivant.
 */

require_once __DIR__ . '/diagram_chiffres.php'; // dchf_date
require_once __DIR__ . '/diagram_genea.php';    // dgn_root, dgn_name
require_once __DIR__ . '/diagram_more.php';     // dmo_lives, dmo_iso
require_once __DIR__ . '/dates_feter.php';      // df_hidden_people
require_once __DIR__ . '/sante.php';            // sante_visible, sante_records, sante_death_causes

const DN1_MAX_PEOPLE = 60000;

function dn1_cols(PDO $pdo, string $table): array
{
    try { return array_column($pdo->query("PRAGMA table_info($table)")->fetchAll(), 'name'); } catch (Throwable) { return []; }
}

function dn1_base(PDO $pdo, bool $share): array
{
    $kiosk = (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null); // 🔒 consultation ou invité du réseau
    $maskLiving = $share || $kiosk;
    $hidden = df_hidden_people($pdo);
    $lives = dmo_lives($pdo);
    $occ = [];
    foreach ($pdo->query("SELECT id, COALESCE(occupation,'') AS o FROM persons") as $r) { $o = trim((string) $r['o']); if ($o !== '') { $occ[(int) $r['id']] = mb_substr($o, 0, 60); } }
    foreach ($pdo->query("SELECT e.person_id, COALESCE(NULLIF(TRIM(e.title),''), NULLIF(TRIM(e.description),''), '') AS o FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.person_id IS NOT NULL AND (t.gedcom_tag='OCCU' OR t.slug IN ('occupation','profession','metier','métier')) ORDER BY COALESCE(e.year, 9999), e.id") as $r) {
        $p = (int) $r['person_id']; if (!isset($occ[$p]) && $r['o'] !== '') { $occ[$p] = mb_substr((string) $r['o'], 0, 60); }
    }
    // ✍️ a signé un acte (lib/diagram_vie.php, D35) : la personne de l'acte, ou les deux époux d'un mariage
    $signed = [];
    if (in_array('signed1', dn1_cols($pdo, 'events'), true)) {
        $put = static function (int $p, $v) use (&$signed) { if (!$p || $v === null) { return; } $signed[$p] = max($signed[$p] ?? 0, (int) $v ? 1 : 0); };
        foreach ($pdo->query('SELECT e.scope, e.person_id, e.signed1, e.signed2, f.partner1_id, f.partner2_id FROM events e LEFT JOIN families f ON f.id=e.family_id WHERE e.signed1 IS NOT NULL OR e.signed2 IS NOT NULL') as $e) {
            if ($e['scope'] === 'family') { $put((int) $e['partner1_id'], $e['signed1']); $put((int) $e['partner2_id'], $e['signed2']); }
            else { $put((int) $e['person_id'], $e['signed1']); }
        }
    }
    // 🩺 santé : seulement si elle est montrée (jamais en consultation), seulement pour les personnes décédées
    $healthOn = sante_visible($pdo);
    $health = [];
    if ($healthOn) {
        foreach (array_merge(sante_records($pdo), sante_death_causes($pdo)) as $h) {
            $p = (int) $h['person_id']; $l = trim((string) $h['label']); if (!$p || $l === '') { continue; }
            $health[$p][mb_strtolower($l)] = mb_substr($l, 0, 60);
        }
    }
    // 👶 enfant sans vie (lib/saisie_manques.php) : un symbole plus petit sur le génogramme
    $still = [];
    if (function_exists('manq_type_ids') && ($sbT = manq_type_ids($pdo)['stillbirth'] ?? [])) {
        foreach ($pdo->query('SELECT DISTINCT person_id FROM events WHERE person_id IS NOT NULL AND event_type_id IN (' . implode(',', array_map('intval', $sbT)) . ')') as $r) { $still[(int) $r['person_id']] = true; }
    }
    $people = []; $ids = [];
    foreach ($lives as $id => $p) {
        if (count($people) >= DN1_MAX_PEOPLE) { break; }
        $h = $hidden[$id] ?? '';
        $masked = $h === 'private' || ($h === 'living' && $maskLiving);
        $living = $p['living'] || $h === 'living';
        $row = ['id' => $id, 'n' => $masked ? ($h === 'private' ? 'Fiche confidentielle' : 'Personne vivante') : $p['name'], 's' => $p['g'] === 'male' ? 'h' : ($p['g'] === 'female' ? 'f' : ''),
            'l' => $masked ? '' : mb_substr($p['last'], 0, 80), 'by' => null, 'bd' => '', 'dy' => null, 'dd' => '', 'liv' => $living ? 1 : 0, 'occ' => '', 'bp' => 0, 'dp' => 0, 'sg' => null, 'pid' => $masked ? 0 : $id];
        if (!$masked) {
            $row['by'] = $p['b'][0] ?? null; $row['bd'] = $p['b'] && $p['b'][2] > 0 ? dmo_iso($p['b']) : '';
            $row['dy'] = $p['d'][0] ?? null; $row['dd'] = $p['d'] && $p['d'][2] > 0 ? dmo_iso($p['d']) : '';
            $row['occ'] = $occ[$id] ?? ''; $row['bp'] = (int) $p['bp']; $row['dp'] = (int) $p['dp']; $row['sg'] = $signed[$id] ?? null;
            if (isset($still[$id])) { $row['sb'] = 1; }
            if ($healthOn && !$living && $h === '' && !empty($health[$id])) { $row['hl'] = array_values(array_slice($health[$id], 0, 4)); }
        } elseif ($h === 'private') { $row['s'] = ''; }
        $people[] = $row; $ids[$id] = true;
    }
    // les couples : mariage, séparation, divorce ; les enfants (adoptés ou non)
    $types = [];
    foreach ($pdo->query('SELECT id, UPPER(COALESCE(gedcom_tag,\'\')) AS tag, LOWER(COALESCE(slug,\'\')) AS slug FROM event_types') as $t) {
        $tag = (string) $t['tag']; $slug = (string) $t['slug'];
        $types[(int) $t['id']] = in_array($tag, ['DIV', 'DIVF', 'ANUL'], true) || str_starts_with($slug, 'divorc') ? 'd' : ($tag === '_SEP' || str_starts_with($slug, 'separ') ? 's' : (in_array($tag, ['MARR', 'MARC', 'MARL', 'MARS'], true) || str_starts_with($slug, 'marr') || str_starts_with($slug, 'mari') ? 'm' : ''));
    }
    $fams = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families ORDER BY id') as $f) {
        $a = (int) $f['partner1_id']; $b = (int) $f['partner2_id'];
        $fams[(int) $f['id']] = ['id' => (int) $f['id'], 'a' => isset($ids[$a]) ? $a : 0, 'b' => isset($ids[$b]) ? $b : 0, 'my' => null, 'st' => 'u', 'kids' => []];
    }
    foreach ($pdo->query('SELECT family_id, event_type_id, year, sort_date FROM events WHERE family_id IS NOT NULL ORDER BY COALESCE(year, 9999), id') as $e) {
        $f = (int) $e['family_id']; if (!isset($fams[$f])) { continue; }
        $k = $types[(int) $e['event_type_id']] ?? '';
        if ($k === 'm') { if ($fams[$f]['st'] === 'u') { $fams[$f]['st'] = 'm'; } $d = dchf_date($e['sort_date'], $e['year']); if ($d && $fams[$f]['my'] === null) { $fams[$f]['my'] = $d[0]; } }
        elseif ($k === 'd') { $fams[$f]['st'] = 'd'; }
        elseif ($k === 's' && $fams[$f]['st'] !== 'd') { $fams[$f]['st'] = 's'; }
    }
    $adopt = ['adopted', 'adoptive', 'foster'];
    foreach ($pdo->query('SELECT family_id, child_id, relation_to_partner1 AS r1, relation_to_partner2 AS r2 FROM family_children ORDER BY position, id') as $c) {
        $f = (int) $c['family_id']; $k = (int) $c['child_id']; if (!isset($fams[$f], $ids[$k])) { continue; }
        $fams[$f]['kids'][] = [$k, in_array(strtolower((string) $c['r1']), $adopt, true) || in_array(strtolower((string) $c['r2']), $adopt, true) ? 1 : 0];
    }
    $fams = array_values(array_filter($fams, static fn($f) => $f['a'] || $f['b']));
    // les lieux (nom et coordonnées) des naissances et des décès
    $need = [];
    foreach ($people as $p) { if ($p['bp']) { $need[$p['bp']] = true; } if ($p['dp']) { $need[$p['dp']] = true; } }
    $places = [];
    foreach (array_chunk(array_keys($need), 500) as $chunk) {
        foreach ($pdo->query('SELECT id, name, latitude, longitude FROM places WHERE id IN (' . implode(',', array_map('intval', $chunk)) . ')') as $pl) {
            $lat = $pl['latitude'] !== null ? round((float) $pl['latitude'], 5) : null; $lon = $pl['longitude'] !== null ? round((float) $pl['longitude'], 5) : null;
            if ($lat !== null && $lon !== null && abs($lat) < 1e-9 && abs($lon) < 1e-9) { $lat = $lon = null; }
            $places[(int) $pl['id']] = [mb_substr((string) $pl['name'], 0, 80), $lat, $lon];
        }
    }
    $root = dgn_root($pdo, 0);
    if ($root && (($hidden[$root] ?? '') === 'private')) { $root = 0; }
    return ['people' => $people, 'families' => $fams, 'places' => (object) $places, 'root' => $root, 'health' => $healthOn, 'truncated' => count($lives) > DN1_MAX_PEOPLE];
}

function diagram_nouveaux1_data(PDO $pdo, array $q): array
{
    $what = is_string($q['what'] ?? null) ? (string) $q['what'] : '';
    $share = is_string($q['share'] ?? null) && $q['share'] === '1';
    return match ($what) {
        'base' => dn1_base($pdo, $share),
        default => throw new LcndaBadInput('Données inconnues.'),
    };
}
