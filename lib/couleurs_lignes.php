<?php
declare(strict_types=1);

/**
 * 🎨 Couleurs des lignes de la liste Personnes (et de la colonne de gauche) — assets/js/app-couleurs-lignes.js,
 * maquette validée docs/design/couleurs-lignes-distances.html.
 *
 * GET row_colors?ids=1,2,3&root=N (lecture seule : rien n'est écrit) → pour chaque fiche demandée (500 au plus), ce qui sert
 * aux règles de couleur : {rows: {id: {f: côté du père, m: côté de la mère, s: ancêtre (Sosa), v: vivante, l: [étiquettes]}}}.
 * Les branches sont celles du filtre « Branche » de la colonne (pa_root_sides, lib/people_audit.php) : les ancêtres du père et
 * de la mère de la personne de départ ; une fiche hors de ses ancêtres n'a aucune branche.
 *
 * Invités (consultation, appareil invité du réseau) : une fiche confidentielle ne reçoit jamais rien (aucune couleur ne dit
 * « vivante », « ancêtre » ou une étiquette) ; avec le réglage du propriétaire « Masquer les personnes vivantes et
 * confidentielles » (vis_guests_hide, lib/visibilite.php), une personne vivante non plus.
 */

function cl_is_guest(): bool
{
    return (function_exists('vis_kiosk') && vis_kiosk()) || (function_exists('lan_device') && lan_device());
}

function cl_row_flags(PDO $pdo, array $q): array
{
    require_once __DIR__ . '/people_audit.php';
    $ids = array_values(array_unique(array_filter(array_map('intval', explode(',', (string) ($q['ids'] ?? ''))), static fn(int $i): bool => $i > 0)));
    $ids = array_slice($ids, 0, 500);
    if (!$ids) { return ['rows' => (object) []]; }
    $in = implode(',', $ids);
    $guest = cl_is_guest();
    $hideLiving = $guest && function_exists('vis_guests_hide') && vis_guests_hide($pdo);
    $kind = pa_has_column($pdo, 'persons', 'kind');
    $priv = pa_has_column($pdo, 'persons', 'is_private') ? 'COALESCE(is_private,0)' : '0';
    $rows = [];
    $st = $pdo->query("SELECT id, living_status, $priv AS priv" . ($kind ? ", COALESCE(kind,'') AS kind" : ", '' AS kind") . " FROM persons WHERE id IN ($in)");
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $id = (int) $r['id'];
        $living = ($r['living_status'] ?? '') === 'living';
        if ($guest && ((int) $r['priv'] === 1 || ($hideLiving && $living && $r['kind'] !== 'animal'))) { continue; } // rien : la ligne reste sans couleur
        $rows[$id] = ['f' => 0, 'm' => 0, 's' => 0, 'v' => $living ? 1 : 0, 'l' => []];
    }
    if (!$rows) { return ['rows' => (object) []]; }
    $root = pa_root($pdo, (int) ($q['root'] ?? 0));
    if ($root) {
        $sides = pa_root_sides($pdo, $root);
        $all = array_flip($sides['all']); $fa = array_flip($sides['father']); $mo = array_flip($sides['mother']);
        foreach ($rows as $id => &$r) { $r['s'] = isset($all[$id]) ? 1 : 0; $r['f'] = isset($fa[$id]) ? 1 : 0; $r['m'] = isset($mo[$id]) ? 1 : 0; }
        unset($r);
    }
    try {
        $keep = implode(',', array_keys($rows));
        foreach ($pdo->query("SELECT entity_id, label_id FROM label_links WHERE entity_type='person' AND entity_id IN ($keep)")->fetchAll(PDO::FETCH_ASSOC) as $l) {
            $rows[(int) $l['entity_id']]['l'][] = (int) $l['label_id'];
        }
    } catch (Throwable $_) { /* pas de table des étiquettes : rien */ }
    return ['root' => $root, 'rows' => (object) $rows];
}
