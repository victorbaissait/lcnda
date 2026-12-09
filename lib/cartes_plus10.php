<?php
declare(strict_types=1);

/**
 * LCNDA — 🗺️ Cartes complexes (vague 10) : les données serveur de assets/js/heritage-diagram-cartes-plus10.js
 * (Graphiques → Diagrammes → Nouveau diagramme → Cartes).
 *
 *   GET cartes_plus10&what=seek&root=N     🔎 « Où chercher cet ancêtre ? » : les lieux connus de la vie de la personne (mariage,
 *                                          naissances des enfants, résidences, décès, naissance du conjoint), et les distances
 *                                          observées dans la base (conjoint ↔ conjoint : lieux de naissance ; naissance → mariage),
 *                                          en km seulement (aucun nom, aucun numéro) ;
 *   GET cartes_plus10&what=lineage&pop=anc  🧬 les événements situés d'une lignée, avec la génération (1 = la personne de départ).
 *
 * Lecture seule. Tout passe par cp_hidden() (lib/cartes_plus.php) : jamais un vivant ni une fiche confidentielle (ni compté dans
 * les distances, ni montré). Rien de nouveau en base. Aucun appel en ligne. Essais : tests/test-cartes-complexes.js.
 */

require_once __DIR__ . '/cartes_plus5.php';

const CP10_LIFE = ['MARR', 'RESI', 'CENS', 'OCCU', 'DEAT', 'BURI', 'PROP', 'NATU'];

/** la distance à vol d'oiseau (km) entre deux lieux [.., .., lat, lon] */
function cp10_km(array $a, array $b): float
{
    $r = M_PI / 180; $dl = ($b[2] - $a[2]) * $r; $dg = ($b[3] - $a[3]) * $r;
    $x = sin($dl / 2) ** 2 + cos($a[2] * $r) * cos($b[2] * $r) * sin($dg / 2) ** 2;
    return 2 * 6371.0088 * asin(min(1.0, sqrt($x)));
}

/** 🔎 la personne choisie : ses lieux connus, et les distances observées dans toute la base */
function cp10_seek(PDO $pdo, array $q): array
{
    $pid = dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX));
    if (!$pid) { throw new RuntimeException('Choisis d’abord une personne.'); }
    $hidden = cp_hidden($pdo); $animals = cp5_animals($pdo);
    if (isset($hidden[$pid])) { throw new RuntimeException('Cette personne est vivante ou confidentielle : elle n’est pas montrée.'); }
    $birth = cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']);
    $ok = static fn(int $id) => $id > 0 && !isset($hidden[$id]) && !isset($animals[$id]);
    $known = []; $ids = [];
    // ses propres événements (et ceux de ses couples : le mariage)
    foreach (cp2_events($pdo, CP10_LIFE, [$pid], 400) as [, $pl, $y, $tag]) { $known[] = [$tag === 'MARR' ? 'marr' : ($tag === 'RESI' || $tag === 'CENS' ? 'resi' : ($tag === 'DEAT' || $tag === 'BURI' ? 'deat' : 'resi')), $y, $pl]; $ids[] = $pl; }
    // les naissances de ses enfants, et le lieu de naissance de ses conjoints (montrables seulement)
    $fam = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=?'); $fam->execute([$pid, $pid]);
    $kids = $pdo->prepare('SELECT child_id FROM family_children WHERE family_id=?');
    foreach ($fam->fetchAll() as $f) {
        $sp = (int) $f['partner1_id'] === $pid ? (int) $f['partner2_id'] : (int) $f['partner1_id'];
        if ($ok($sp) && !empty($birth[$sp][0])) { $known[] = ['spouse', $birth[$sp][2][0] ?? null, (int) $birth[$sp][0]]; $ids[] = (int) $birth[$sp][0]; }
        $kids->execute([(int) $f['id']]);
        foreach ($kids->fetchAll(PDO::FETCH_COLUMN) as $c) { $c = (int) $c; if ($ok($c) && !empty($birth[$c][0])) { $known[] = ['child', $birth[$c][2][0] ?? null, (int) $birth[$c][0]]; $ids[] = (int) $birth[$c][0]; } }
    }
    $places = cp_places($pdo, $ids);
    $known = array_values(array_filter($known, static fn($k) => isset($places[$k[2]])));
    // les distances de la base : époux ↔ épouse (lieux de naissance), naissance → mariage (chacun des deux)
    $marr = [];
    foreach ($pdo->query("SELECT e.family_id AS fid, e.place_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id IS NOT NULL AND e.place_id IS NOT NULL AND t.gedcom_tag='MARR' ORDER BY e.id") as $r) { $marr[(int) $r['fid']] ??= (int) $r['place_id']; }
    $pairs = []; $need = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) {
        $a = (int) $f['partner1_id']; $b = (int) $f['partner2_id'];
        $pa = $ok($a) ? ($birth[$a][0] ?? null) : null; $pb = $ok($b) ? ($birth[$b][0] ?? null) : null; $pm = $marr[(int) $f['id']] ?? null;
        $pairs[] = [$pa, $pb, $pm]; foreach ([$pa, $pb, $pm] as $x) { if ($x) { $need[] = (int) $x; } }
        if (count($pairs) >= 30000) { break; }
    }
    $P = cp_places($pdo, $need); $spouse = []; $b2m = [];
    foreach ($pairs as [$pa, $pb, $pm]) {
        if ($pa && $pb && isset($P[$pa], $P[$pb])) { $spouse[] = round(cp10_km($P[$pa], $P[$pb]), 1); }
        if ($pm && isset($P[$pm])) { foreach ([$pa, $pb] as $x) { if ($x && isset($P[$x])) { $b2m[] = round(cp10_km($P[$x], $P[$pm]), 1); } } }
    }
    $me = cp_people($pdo, [$pid]);
    $b = $birth[$pid] ?? null; $bp = $b && $b[0] ? cp_places($pdo, [(int) $b[0]]) : [];
    return ['id' => $pid, 'name' => $me[$pid] ?? '', 'birth' => $b && $b[0] && isset($bp[(int) $b[0]]) ? ['name' => $bp[(int) $b[0]][0], 'lat' => $bp[(int) $b[0]][2], 'lon' => $bp[(int) $b[0]][3]] : null,
        'birth_year' => $b[2][0] ?? null, 'known' => array_slice($known, 0, 300), 'places' => $places, 'dist' => ['spouse' => array_slice($spouse, 0, 20000), 'b2m' => array_slice($b2m, 0, 20000)]];
}

/** 🧬 une lignée : [personne, lieu, année, balise, génération] (ancêtres, côté père, côté mère) */
function cp10_lineage(PDO $pdo, array $q): array
{
    $pop = cp2_pick($q, 'pop', ['anc', 'pat', 'mat'], 'anc');
    $gens = cp2_pop($pdo, $pop, cp2_int($q, 'root', 0, 0, PHP_INT_MAX), cp2_int($q, 'gens', 0, 0, 40)) ?? [];
    $ev = cp5_events($pdo, array_merge(...array_values(CP_EV_GROUPS)), $gens);
    $rows = [];
    foreach ($ev as [$pid, $pl, $d, $tag]) { $g = $gens[$pid] ?? null; $rows[] = [$pid, $pl, $d, $tag, is_int($g) ? $g : null]; }
    return cp5_pack($pdo, $rows, [1], [0], ['pop' => $pop]);
}

/** le point d'entrée : api.php?action=cartes_plus10 */
function cp10_data(PDO $pdo, array $q): array
{
    return match ((string) ($q['what'] ?? '')) {
        'seek' => cp10_seek($pdo, $q),
        'lineage' => cp10_lineage($pdo, $q),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}
