<?php
declare(strict_types=1);
/* LCNDA — 🗺 Carte → colonne « Options » : les 20 options de plus et « ＋ Créer une option » (écran : assets/js/heritage-carte-options-plus.js).
 * Petites demandes EN LECTURE SEULE, appelées par cartes_perso&op=map_… (lib/carte_plus.php → carte_options_plus_op) :
 *  map_close  : 👪 une personne et sa famille proche — elle, ses parents, ses frères et sœurs (demi compris), ses enfants, ses conjoints ;
 *  map_links  : 👶 traits parent → enfant et 💍 traits de mariage — les liens, en listes à plat [parent, enfant, parent, enfant…] ;
 *  map_traits : « ＋ Créer une option » — par fiche : le métier, vivant ou non, les étiquettes (en consultation : rien des fiches
 *               vivantes ou confidentielles).
 * Rien n'est écrit dans la base ; rien n'est demandé à Internet. Essai : tests/test-carte-options-plus.js */

function carte_options_plus_op(PDO $pdo, string $op): array
{
    if (!function_exists('mcp_has_table')) { require_once __DIR__ . '/cartes_perso.php'; }
    return match ($op) {
        'map_close' => carte_options_plus_close($pdo, safe_int($_GET['id'] ?? 0)),
        'map_links' => carte_options_plus_links($pdo),
        'map_traits' => carte_options_plus_traits($pdo),
        default => throw new RuntimeException('Demande de carte inconnue.'),
    };
}

/** 👪 {ids: [la personne, ses parents, frères et sœurs, enfants, conjoints], n} */
function carte_options_plus_close(PDO $pdo, int $id): array
{
    if ($id <= 0) { return ['ids' => [], 'n' => 0]; }
    $ids = [$id => true];
    $q = static function (string $sql, array $args) use ($pdo): array { $s = $pdo->prepare($sql); $s->execute($args); return array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); };
    // ses parents (les familles où elle est enfant), puis les autres enfants de ces familles et de ces parents (demi-frères et sœurs)
    $parents = $q('SELECT p FROM (SELECT f.partner1_id AS p FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=? UNION SELECT f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=?) WHERE p IS NOT NULL', [$id, $id]);
    foreach ($parents as $p) { $ids[$p] = true; }
    if ($parents) {
        $in = implode(',', array_map('intval', $parents));
        foreach ($pdo->query("SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id IN ($in) OR f.partner2_id IN ($in)") as $r) { $ids[(int) $r['child_id']] = true; }
    }
    // ses enfants et ses conjoints
    foreach ($q('SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id=? OR f.partner2_id=?', [$id, $id]) as $c) { $ids[$c] = true; }
    foreach ($q('SELECT CASE WHEN partner1_id=? THEN partner2_id ELSE partner1_id END FROM families WHERE (partner1_id=? OR partner2_id=?)', [$id, $id, $id]) as $s) { if ($s) { $ids[$s] = true; } }
    unset($ids[0]);
    $out = array_map('intval', array_keys($ids));
    sort($out);
    return ['ids' => $out, 'n' => count($out)];
}

/** 👶 💍 {pc: [parent, enfant, …], mm: [conjoint, conjoint, …]} (des nombres à plat : 100 000 fiches restent légères) */
function carte_options_plus_links(PDO $pdo): array
{
    $pc = [];
    foreach ($pdo->query('SELECT fc.child_id AS c, f.partner1_id AS a, f.partner2_id AS b FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) {
        $c = (int) $r['c'];
        if (!$c) { continue; }
        foreach ([(int) $r['a'], (int) $r['b']] as $p) { if ($p) { $pc[] = $p; $pc[] = $c; } }
    }
    $mm = [];
    foreach ($pdo->query('SELECT partner1_id AS a, partner2_id AS b FROM families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL') as $r) {
        if ((int) $r['a'] && (int) $r['b']) { $mm[] = (int) $r['a']; $mm[] = (int) $r['b']; }
    }
    return ['pc' => $pc, 'mm' => $mm];
}

/** « ＋ Créer une option » : {occ: {id: métier}, living: [id], labels: {nom en minuscules: [id]}} */
function carte_options_plus_traits(PDO $pdo): array
{
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $hidden = [];
    if ($kiosk) {
        // en consultation : rien des personnes vivantes ni des fiches confidentielles
        $priv = mcp_has_col($pdo, 'persons', 'is_private') ? 'COALESCE(is_private,0)=1 OR ' : '';
        $live = mcp_has_col($pdo, 'persons', 'living_status') ? "COALESCE(living_status,'')<>'deceased'" : '0';
        foreach ($pdo->query("SELECT id FROM persons WHERE $priv$live") as $r) { $hidden[(int) $r['id']] = true; }
    }
    $occ = [];
    if (mcp_has_col($pdo, 'persons', 'occupation')) {
        foreach ($pdo->query("SELECT id, trim(occupation) AS o FROM persons WHERE trim(COALESCE(occupation,''))<>''") as $r) {
            $id = (int) $r['id'];
            if (!isset($hidden[$id])) { $occ[$id] = mb_substr((string) $r['o'], 0, 80); }
        }
    }
    $living = [];
    if (!$kiosk && mcp_has_col($pdo, 'persons', 'living_status')) {
        $living = array_map('intval', $pdo->query("SELECT id FROM persons WHERE living_status='living'")->fetchAll(PDO::FETCH_COLUMN));
    }
    $labels = [];
    if (mcp_has_table($pdo, 'labels') && mcp_has_table($pdo, 'label_links')) {
        foreach ($pdo->query("SELECT lower(trim(l.name)) AS n, ll.entity_id AS id FROM label_links ll JOIN labels l ON l.id=ll.label_id WHERE ll.entity_type='person'") as $r) {
            $id = (int) $r['id'];
            if ($id && !isset($hidden[$id]) && (string) $r['n'] !== '') { $labels[(string) $r['n']][] = $id; }
        }
    }
    return ['occ' => (object) $occ, 'living' => $living, 'labels' => (object) $labels];
}
