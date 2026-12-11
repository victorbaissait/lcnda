<?php
declare(strict_types=1);

/**
 * LCNDA — 🔎 Tout chercher, « 🌳 Voir dans un arbre, un diagramme » : les liens de famille ENTRE les personnes trouvées
 * (parent → enfant, conjoints), pour le diagramme « 🕸 Réseau de relations » (heritage-diagram-genea.js, kind network : il existait déjà).
 * GET tout_chercher_arbre&ids=1,2,3 (500 au plus, comme les groupes de personnes des diagrammes : DGO_MAX_IDS).
 * Seulement les personnes demandées : un conjoint ou un parent qui n'est pas dans les résultats n'apparaît pas.
 * En consultation (kiosque, appareil invité) : ni les vivants, ni les fiches confidentielles.
 * Essai : tests/test-tout-chercher-vues-histoire.js
 */

function tca_data(PDO $pdo, array $g): array
{
    $raw = is_string($g['ids'] ?? null) ? $g['ids'] : '';
    if ($raw !== '' && !preg_match('/^\d{1,10}(,\d{1,10})*$/', $raw)) { return ['error' => 'Liste de personnes de mauvaise forme.']; }
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', $raw))))), 0, 500);
    if (!$ids) { return ['nodes' => [], 'links' => []]; }
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $in = implode(',', $ids);
    $hide = $kiosk ? " AND COALESCE(p.living_status,'')<>'living' AND COALESCE(p.is_private,0)=0" : '';
    $who = [];
    $sql = "SELECT p.id, p.first_name, p.last_name, p.gender,
        (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM')) AS yb,
        (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI')) AS yd
        FROM persons p WHERE p.id IN ($in)$hide";
    foreach ($pdo->query($sql) as $r) {
        $name = trim(trim((string) $r['first_name']) . ' ' . mb_strtoupper(trim((string) $r['last_name'])));
        $who[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => $name !== '' ? mb_substr($name, 0, 120) : (function_exists('tc_t') ? tc_t('Personne sans nom') : 'Personne sans nom'),
            'last' => mb_strtoupper(trim((string) $r['last_name'])), 'years' => ($r['yb'] || $r['yd']) ? ($r['yb'] ?: '?') . '–' . ($r['yd'] ?: '') : ''];
    }
    $links = []; $seen = [];
    $add = static function (int $a, int $b, string $kind) use (&$links, &$seen, $who): void {
        if ($a === $b || !isset($who[$a], $who[$b])) { return; }
        $k = $kind === 'spouse' ? min($a, $b) . '-' . max($a, $b) . $kind : "$a-$b$kind";
        if (isset($seen[$k])) { return; }
        $seen[$k] = true; $links[] = ['a' => $a, 'b' => $b, 'kind' => $kind];
    };
    foreach ($pdo->query("SELECT id, partner1_id AS a, partner2_id AS b FROM families WHERE partner1_id IN ($in) OR partner2_id IN ($in)") as $f) {
        if ($f['a'] && $f['b']) { $add((int) $f['a'], (int) $f['b'], 'spouse'); }
    }
    foreach ($pdo->query("SELECT f.partner1_id AS a, f.partner2_id AS b, fc.child_id AS c FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id IN ($in)") as $r) {
        foreach (['a', 'b'] as $k) { if ($r[$k]) { $add((int) $r[$k], (int) $r['c'], 'child'); } }
        if (count($links) >= 3000) { break; }
    }
    return ['nodes' => array_values($who), 'links' => array_slice($links, 0, 3000), 'kiosk' => $kiosk];
}
