<?php
/* LCNDA — 🕰 Les carrés de la barre du haut (assets/js/app-carres*.js) : la petite partie serveur, en lecture seule.
 *  carres_jour($pdo) : le travail du jour, lu dans le journal des modifications (change_log) — pour 📈 Ma journée, 🎯 Objectif du jour
 *  et 📚 Dernière source utilisée. Rien n'est écrit, rien n'est envoyé ailleurs.
 *  GET api.php?action=carres_jour → {day, created, modified, sources, media, deleted, total, last_sources: [{id, title}]} */
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

function carres_jour(PDO $pdo): array
{
    $day = date_ici('Y-m-d');
    $rows = $pdo->prepare("SELECT entity_type, action, count(*) AS n FROM change_log WHERE date(created_at,'localtime')=? GROUP BY entity_type, action");
    $rows->execute([$day]);
    $out = ['day' => $day, 'created' => 0, 'modified' => 0, 'sources' => 0, 'media' => 0, 'deleted' => 0, 'total' => 0, 'last_sources' => []];
    foreach ($rows->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $n = (int) $r['n'];
        $type = (string) $r['entity_type'];
        $act = (string) $r['action'];
        $out['total'] += $n;
        if ($act === 'delete') { $out['deleted'] += $n; continue; }
        if ($type === 'person') { if ($act === 'create') $out['created'] += $n; else $out['modified'] += $n; }
        elseif (in_array($type, ['source', 'citation', 'source_link'], true)) $out['sources'] += $n;
        elseif ($type === 'media') $out['media'] += $n;
        else $out['modified'] += $n;
    }
    // 📚 les 5 dernières sources touchées (titre seulement : jamais de nom de personne)
    try {
        $q = $pdo->query("SELECT DISTINCT s.id, s.title FROM change_log c JOIN sources s ON s.id=c.entity_id WHERE c.entity_type='source' AND c.action<>'delete' ORDER BY c.id DESC LIMIT 5");
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $s) $out['last_sources'][] = ['id' => (int) $s['id'], 'title' => (string) $s['title']];
    } catch (Throwable $_) {}
    return $out;
}
