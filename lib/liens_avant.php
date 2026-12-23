<?php
declare(strict_types=1);
/**
 * ↶ des liens de parenté : l'état exact des familles, gardé avant et après un changement (lien retiré, saisie rapide d'une famille),
 * puis remis tel quel : la même famille, adopté ou naturel, la place de l'enfant. Recréer le lien (add_relation) ne suffit pas :
 * l'app choisit alors elle-même la famille, et « adopté » redevient « naturel ».
 */

/**
 * Les familles où ces personnes sont conjoint, parent ou enfant, avec leurs enfants, et leurs mentions « sans enfant », « sans conjoint ».
 * $familyIds : des familles à regarder aussi (celles d'avant, que la personne vient de quitter).
 */
function la_links(PDO $pdo, array $ids, array $familyIds = []): array
{
    $out = ['families' => [], 'family_children' => [], 'persons' => []];
    foreach (array_chunk(array_map('intval', $familyIds), 300) as $c) { foreach ($pdo->query('SELECT * FROM families WHERE id IN (' . implode(',', $c) . ')')->fetchAll(PDO::FETCH_ASSOC) as $r) { $out['families'][(int) $r['id']] = $r; } }
    foreach (array_chunk(array_values(array_unique(array_filter(array_map('intval', $ids)))), 300) as $c) {
        $in = implode(',', $c);
        foreach ($pdo->query("SELECT * FROM families WHERE partner1_id IN ($in) OR partner2_id IN ($in) OR id IN (SELECT family_id FROM family_children WHERE child_id IN ($in))")->fetchAll(PDO::FETCH_ASSOC) as $r) { $out['families'][(int) $r['id']] = $r; }
        foreach ($pdo->query("SELECT id, children_status, spouse_status FROM persons WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $r) { $out['persons'][(int) $r['id']] = $r; }
    }
    foreach (array_chunk(array_keys($out['families']), 300) as $c) {
        foreach ($pdo->query('SELECT * FROM family_children WHERE family_id IN (' . implode(',', $c) . ')')->fetchAll(PDO::FETCH_ASSOC) as $r) { $out['family_children'][(int) $r['id']] = $r; }
    }
    return $out;
}

/** Remet $before à la place de $after. Un lien retouché depuis : rien n'est changé, et la réponse est false. */
function la_put_back(PDO $pdo, array $before, array $after): bool
{
    $row = static function (string $t, int $id) use ($pdo): ?array { $s = $pdo->prepare("SELECT * FROM {$t} WHERE id=?"); $s->execute([$id]); return $s->fetch(PDO::FETCH_ASSOC) ?: null; };
    $insert = static function (string $t, array $r) use ($pdo): void {
        $pdo->prepare("INSERT INTO {$t}(\"" . implode('","', array_keys($r)) . '") VALUES(' . implode(',', array_fill(0, count($r), '?')) . ')')->execute(array_values($r));
    };
    foreach (['families', 'family_children'] as $t) {
        foreach (($before[$t] ?? []) + ($after[$t] ?? []) as $id => $_) { if ($row($t, (int) $id) != ($after[$t][$id] ?? null)) { return false; } }
    }
    foreach (array_diff_key($after['family_children'] ?? [], $before['family_children'] ?? []) as $id => $_) { $pdo->prepare('DELETE FROM family_children WHERE id=?')->execute([(int) $id]); }
    foreach (['families', 'family_children'] as $t) {
        foreach ($before[$t] ?? [] as $id => $r) {
            if (!isset($after[$t][$id])) { $insert($t, $r); }
            elseif ($after[$t][$id] != $r) { $c = array_keys($r); $pdo->prepare("UPDATE {$t} SET \"" . implode('"=?,"', $c) . '"=? WHERE id=?')->execute([...array_values($r), (int) $id]); }
        }
    }
    foreach (array_diff_key($after['families'] ?? [], $before['families'] ?? []) as $id => $_) { // une famille ajoutée : retirée, sauf si quelque chose y a été rangé depuis
        $n = $pdo->prepare('SELECT count(*) FROM family_children WHERE family_id=?'); $n->execute([(int) $id]);
        if ((int) $n->fetchColumn() === 0 && family_attachment_counts($pdo, (int) $id)['total'] === 0) { $pdo->prepare('DELETE FROM families WHERE id=?')->execute([(int) $id]); }
    }
    foreach ($before['persons'] ?? [] as $id => $r) {
        if (isset($after['persons'][$id]) && $after['persons'][$id] != $r) { $pdo->prepare('UPDATE persons SET children_status=?, spouse_status=? WHERE id=?')->execute([$r['children_status'], $r['spouse_status'], (int) $id]); }
    }
    return true;
}

/** Le dernier changement de liens de cette sorte noté dans le journal (['before' => …, 'after' => …]), ou null ; $personId 0 : n'importe quelle fiche */
function la_last(PDO $pdo, string $action, int $personId, callable $same): ?array
{
    $s = $pdo->prepare("SELECT before_json FROM change_log WHERE action=? AND entity_type='person'" . ($personId ? ' AND entity_id=' . $personId : '') . ' ORDER BY id DESC LIMIT 20'); $s->execute([$action]);
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $j) { $b = json_decode((string) $j, true); if (is_array($b) && isset($b['_links']) && $same($b)) { return $b['_links']; } }
    return null;
}
