<?php
declare(strict_types=1);

/**
 * 📊 🧠 « Une personne et ses branches » (carte mentale, assets/js/heritage-diagram-nouveaux.js) : ce que l'arbre léger
 * (tresor_tree) ne donne pas — les sources et les documents d'une personne, rangés par sorte.
 *   GET api.php?action=diagram_branches&what=docs&person=N
 *     → {rows: [{t: 'source' | 'media', k: sorte de source (internet, book, archive, testimony, other) ou de média, leaf: titre}]}
 * Lecture seule, bornée (400 lignes), requêtes préparées. Même règle que l'arbre léger : en mode consultation, rien
 * sur un vivant ni sur une fiche confidentielle (tresor_hidden_people), ni les lettres scellées (sealed_media_sql).
 */
function diagram_branches_data(PDO $pdo, array $q): array
{
    $what = (string) ($q['what'] ?? '');
    if ($what !== 'docs') { throw new LcndaBadInput('Choix inconnu.'); }
    $raw = (string) ($q['person'] ?? '');
    if (!preg_match('/^\d{1,10}$/', $raw) || (int) $raw <= 0 || (int) $raw > 2_000_000_000) { throw new LcndaBadInput('Choisis une personne.'); }
    $id = (int) $raw;
    $st = $pdo->prepare('SELECT id FROM persons WHERE id=?'); $st->execute([$id]);
    if (!$st->fetchColumn()) { return ['rows' => []]; }
    require_once __DIR__ . '/tresors.php';
    if (isset(tresor_hidden_people($pdo)[$id])) { return ['rows' => []]; }
    $rows = [];
    // les événements de la personne et de ses couples (les sources y sont souvent rattachées)
    $evSql = 'SELECT e.id FROM events e WHERE e.person_id=:p OR e.family_id IN (SELECT f.id FROM families f WHERE f.partner1_id=:p OR f.partner2_id=:p)';
    $famSql = 'SELECT f.id FROM families f WHERE f.partner1_id=:p OR f.partner2_id=:p';
    $hasType = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('sources') WHERE name='source_type'")->fetchColumn();
    $st = $pdo->prepare('SELECT s.title, s.agency, s.publication, sl.page, ' . ($hasType ? 's.source_type' : "'' AS source_type") . " FROM source_links sl JOIN sources s ON s.id=sl.source_record_id
        WHERE (sl.entity_type='person' AND sl.entity_id=:p) OR (sl.entity_type='event' AND sl.entity_id IN ($evSql)) OR (sl.entity_type='family' AND sl.entity_id IN ($famSql))
        ORDER BY s.title, sl.id LIMIT 400");
    $st->execute([':p' => $id]);
    $seen = [];
    foreach ($st as $r) {
        $title = mb_substr(trim((string) ($r['title'] ?: $r['publication'])), 0, 90); if ($title === '') { $title = '—'; }
        $page = mb_substr(trim((string) $r['page']), 0, 40);
        $leaf = $page !== '' ? "$title ($page)" : $title;
        $k = preg_replace('/[^a-z_]/', '', strtolower((string) $r['source_type'])) ?: 'other';
        $ag = mb_substr(trim((string) $r['agency']), 0, 40); if ($ag !== '') { $leaf .= " — $ag"; }
        if (isset($seen["s|$k|$leaf"])) { continue; } $seen["s|$k|$leaf"] = true;
        $rows[] = ['t' => 'source', 'k' => $k, 'leaf' => $leaf];
    }
    $sealed = function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '';
    $st = $pdo->prepare("SELECT m.title, m.document_title, m.media_type, m.filename FROM media_links ml JOIN media m ON m.id=ml.media_id
        WHERE ((ml.entity_type='person' AND ml.entity_id=:p) OR (ml.entity_type='event' AND ml.entity_id IN ($evSql)) OR (ml.entity_type='family' AND ml.entity_id IN ($famSql)))$sealed
        ORDER BY m.media_type, m.title, ml.id LIMIT 400");
    $st->execute([':p' => $id]);
    foreach ($st as $r) {
        $leaf = mb_substr(trim((string) ($r['title'] ?: $r['document_title'] ?: basename((string) $r['filename']))), 0, 90); if ($leaf === '') { $leaf = '—'; }
        $k = preg_replace('/[^a-z_]/', '', strtolower((string) $r['media_type'])) ?: 'other';
        if (isset($seen["m|$k|$leaf"])) { continue; } $seen["m|$k|$leaf"] = true;
        $rows[] = ['t' => 'media', 'k' => $k, 'leaf' => $leaf];
    }
    return ['rows' => array_slice($rows, 0, 400)];
}
