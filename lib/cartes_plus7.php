<?php
declare(strict_types=1);

/**
 * LCNDA — 🗺️ Cartes en plus, vague 7 : les données des sept cartes de assets/js/heritage-diagram-cartes-plus7.js
 * (Graphiques → Diagrammes → Nouveau diagramme → Cartes).
 *
 *   GET cartes_plus7&what=events   ⁘ ◎ ▦ △ ⬡ ⚑ les événements situés : [personne, lieu, date, balise, nom de famille, côté]
 *                                  côté : « p » côté père, « m » côté mère, « b » les deux (implexe), « » ni l'un ni l'autre
 *                                  (d'après la personne de départ, numéros Sosa)
 *   GET cartes_plus7&what=attr&attr=marriage   🌡 l'âge au mariage : [personne, lieu du mariage, année, âge]
 *   GET cartes_plus7&what=attr&attr=children   🌡 les enfants par couple : [couple, lieu (mariage, sinon 1re naissance), année, nombre]
 *   (l'âge au décès et « savait signer » : cartes_plus5&what=ages et &what=signers, déjà là)
 *
 * Lecture seule. Tout passe par cp_hidden() (lib/cartes_plus.php) : jamais un vivant ni une fiche confidentielle, filtrés ici,
 * côté serveur ; un enfant vivant ou confidentiel n'est pas compté dans « enfants par couple ». Rien de nouveau en base.
 * Aucun appel en ligne. Essais : tests/test-diagramme-cartes-plus7.js.
 */

require_once __DIR__ . '/cartes_plus5.php';

/** les personnes du côté père et du côté mère de la personne de départ : id → 'p' | 'm' | 'b' */
function cp7_sides(PDO $pdo, int $root): array
{
    $root = dgn_root($pdo, $root); if (!$root) { return []; }
    $out = [];
    foreach (dgo_branch($pdo, $root, 0, true) as $id => $_) { $out[(int) $id] = 'p'; }
    foreach (dgo_branch($pdo, $root, 0, false) as $id => $_) { $id = (int) $id; $out[$id] = isset($out[$id]) ? 'b' : 'm'; }
    return $out;
}

/** ⁘ ◎ ▦ △ ⬡ ⚑ les événements situés, avec le nom de famille et le côté */
function cp7_events(PDO $pdo, array $q): array
{
    $tags = cp2_tags((string) ($q['ev'] ?? 'births,marriages,deaths,residences'));
    $ev = cp5_events($pdo, $tags, cp5_only($pdo, $q));
    $sides = cp7_sides($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX));
    $last = [];
    $ids = array_values(array_unique(array_map(static fn($e) => (int) $e[0], $ev)));
    foreach (array_chunk($ids, 500) as $chunk) {
        foreach ($pdo->query('SELECT id, last_name FROM persons WHERE id IN (' . implode(',', array_map('intval', $chunk)) . ')') as $p) { $last[(int) $p['id']] = mb_strtoupper(mb_substr(trim((string) $p['last_name']), 0, 60)); }
    }
    $rows = array_map(static fn($e) => [$e[0], $e[1], $e[2], $e[3], $last[$e[0]] ?? '', $sides[$e[0]] ?? ''], $ev);
    return cp5_pack($pdo, $rows, [1], []);
}

/** 🌡 l'âge au mariage (chaque époux dont la naissance est datée) ou le nombre d'enfants par couple */
function cp7_attr(PDO $pdo, array $q): array
{
    $attr = cp2_pick($q, 'attr', ['marriage', 'children'], 'marriage');
    $hidden = cp_hidden($pdo); $animals = cp5_animals($pdo); $only = cp5_only($pdo, $q);
    $ok = static fn(int $pid) => $pid > 0 && !isset($hidden[$pid]) && !isset($animals[$pid]) && ($only === null || isset($only[$pid]));
    $marr = [];
    foreach ($pdo->query("SELECT e.family_id AS fid, e.place_id, e.year, e.sort_date FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id IS NOT NULL AND t.gedcom_tag='MARR' ORDER BY e.id") as $r) {
        $fid = (int) $r['fid']; if (isset($marr[$fid])) { continue; }
        $marr[$fid] = [$r['place_id'] !== null ? (int) $r['place_id'] : null, dchf_date($r['sort_date'], $r['year'])];
    }
    $rows = []; $skipped = 0;
    if ($attr === 'marriage') {
        $birth = cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']);
        foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) {
            $m = $marr[(int) $f['id']] ?? null; if (!$m || !$m[0] || !$m[1]) { continue; }
            foreach ([(int) $f['partner1_id'], (int) $f['partner2_id']] as $pid) {
                if (!$ok($pid)) { continue; }
                $b = $birth[$pid][2] ?? null; if (!$b) { $skipped++; continue; }
                $age = dchf_age($b, $m[1]);
                if ($age === null || $age < 12 || $age > 100) { $skipped++; continue; }
                $rows[] = [$pid, $m[0], $m[1][0], $age];
            }
        }
    } else {
        $kids = [];
        foreach ($pdo->query('SELECT family_id, child_id FROM family_children') as $c) { $cid = (int) $c['child_id']; if (!isset($hidden[$cid]) && !isset($animals[$cid])) { $kids[(int) $c['family_id']][] = $cid; } }
        $birth = cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']);
        foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) {
            $fid = (int) $f['id']; $p1 = (int) $f['partner1_id']; $p2 = (int) $f['partner2_id'];
            if (($p1 && isset($hidden[$p1])) || ($p2 && isset($hidden[$p2])) || (!$ok($p1) && !$ok($p2))) { continue; }
            $list = $kids[$fid] ?? [];
            $pl = $marr[$fid][0] ?? null; $year = $marr[$fid][1][0] ?? null;
            if (!$pl || !$year) { // sans mariage situé : la naissance du premier enfant
                $first = null; foreach ($list as $c) { $b = $birth[$c] ?? null; if ($b && $b[0] && $b[2] && (!$first || $b[2][0] < $first[2][0])) { $first = $b; } }
                if ($first) { $pl = $pl ?: $first[0]; $year = $year ?: $first[2][0]; }
            }
            if (!$pl) { $skipped++; continue; }
            $rows[] = [$p1 && $ok($p1) ? $p1 : $p2, $pl, $year, count($list)];
        }
    }
    return cp5_pack($pdo, $rows, [1], [0], ['attr' => $attr, 'skipped' => $skipped]);
}

/** le point d'entrée : api.php?action=cartes_plus7 */
function cp7_data(PDO $pdo, array $q): array
{
    if (function_exists('cp_crit_request')) { cp_crit_request($q); } // « ＋ Ajouter un critère » (dg_rules) : les autres personnes écartées comme des fiches cachées
    return match ((string) ($q['what'] ?? '')) {
        'events' => cp7_events($pdo, $q),
        'attr' => cp7_attr($pdo, $q),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}
