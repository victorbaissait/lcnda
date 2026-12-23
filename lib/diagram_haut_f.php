<?php
declare(strict_types=1);

/**
 * LCNDA — 🛰 Diagrammes vus d'en haut, lot f (assets/js/heritage-diagram-haut-f.js) : ce qui se lit dans la base et que anim_people ne donne pas.
 * Même route que le lot 17 : GET api.php?action=diagram_lot17&what=vhffouilles&share=1[&root=ID] (lib/diagram_lot17.php appelle
 * diagram_haut_f_data). Lecture seule, borné, rien en ligne.
 *  - vhffouilles : ⛏ les fouilles — ce qu'on a trouvé, par personne (ou par couple), par quart de siècle et par lieu :
 *                  [personne, conjoint ou 0, année où commence le quart de siècle ou null, lieu ou 0, actes, preuves, photos, lettres, minutes]
 *                  un acte = un événement noté, un recensement relevé, une succession, une ligne de dossier militaire ;
 *                  une preuve = une source ou l'image d'un acte, reliée ; les minutes = le chronomètre des enquêtes ouvertes sur la personne.
 *                  root=ID : seulement cette personne et ses ancêtres (12 générations).
 * Confidentialité : ni fiche confidentielle, ni vivant (ni nommé, ni daté, ni compté) ; l'acte d'un couple dont l'un est caché non plus ;
 * les événements, les images et les lieux confidentiels ou masqués sont retirés d'abord (les vues temporaires des exports).
 */

const DLHF_ROWS = 40000;
const DLHF_GENS = 12;

/** le quart de siècle d'une année (1862 → 1850) ; null : sans date */
function dlhf_slot(?int $y): ?int { return $y !== null && $y > 0 && $y < 2200 ? intdiv($y, 25) * 25 : null; }

function dlhf_year(string $s): ?int { return preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', $s, $m) ? (int) $m[1] : null; }

function dlhf_col(PDO $pdo, string $t, string $c): bool
{
    static $cols = [];
    if (!isset($cols[$t])) { $cols[$t] = array_column($pdo->query("PRAGMA main.table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name'); }
    return in_array($c, $cols[$t], true);
}

/** retire ce qui est confidentiel, puis rend les fiches à ne jamais prendre : [id => 'living'|'private'] */
function dlhf_hidden(PDO $pdo): array
{
    if (!function_exists('private_events_shadow')) { require_once __DIR__ . '/heritage_tools.php'; }
    require_once __DIR__ . '/visibilite.php';
    if (!private_events_shadow($pdo) || !vis_shadow($pdo, true, true)) { throw new RuntimeException('Les éléments confidentiels n’ont pas pu être retirés : rien n’a été compté.'); }
    return dl17_hidden($pdo);
}

/** @return array{rows: list<array{0:int,1:int,2:?int,3:int,4:int,5:int,6:int,7:int,8:int}>} */
function dlhf_fouilles(PDO $pdo, int $root): array
{
    $hid = dlhf_hidden($pdo); $who = [];
    $kind = dlhf_col($pdo, 'persons', 'kind') ? " WHERE COALESCE(kind,'person')<>'animal'" : '';
    foreach ($pdo->query("SELECT id FROM persons$kind") as $r) { if (!isset($hid[(int) $r['id']])) { $who[(int) $r['id']] = true; } }
    $keep = $who;
    if ($root > 0) {
        $par = dl17_parents($pdo); $keep = []; $level = [$root];
        for ($g = 0; $g < DLHF_GENS && $level; $g++) {
            $next = [];
            foreach ($level as $id) { if (isset($keep[$id])) { continue; } $keep[$id] = true; foreach ($par[$id] ?? [] as $p) { if ((int) $p > 0) { $next[] = (int) $p; } } }
            $level = $next;
        }
        $keep = array_intersect_key($keep, $who);
    }
    $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    // à qui est une pièce : une personne ou un couple ; [] : l'un d'eux est caché, ou personne n'est demandé
    $owner = static function (int $pid, int $fid) use ($fam, $who, $keep): array {
        $l = $pid > 0 ? [$pid] : ($fam[$fid] ?? []);
        foreach ($l as $x) { if (!isset($who[$x])) { return []; } }
        return array_values(array_filter($l, static fn($x) => isset($keep[$x])));
    };
    $birth = [];
    foreach ($pdo->query("SELECT e.person_id AS p, MIN(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.year>0 AND t.gedcom_tag IN ('BIRT','CHR','BAPM') GROUP BY e.person_id") as $r) { $birth[(int) $r['p']] = (int) $r['y']; }
    $out = [];
    $add = static function (array $w, ?int $y, int $place, int $col, int $n = 1) use (&$out): void {
        if (!$w || $n <= 0) { return; }
        $k = $w[0] . '|' . ($w[1] ?? 0) . '|' . ($y ?? '') . '|' . $place;
        $out[$k] ??= [$w[0], $w[1] ?? 0, $y, $place, 0, 0, 0, 0, 0]; $out[$k][$col] += $n;
    };
    $life = static fn(array $w): ?int => $w ? dlhf_slot($birth[$w[0]] ?? null) : null;

    // les actes : les événements notés
    $ev = []; $cens = [];
    foreach ($pdo->query("SELECT e.id, e.person_id, e.family_id, e.year, e.place_id, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id ORDER BY e.id") as $e) {
        $w = $owner((int) $e['person_id'], (int) $e['family_id']); if (!$w) { continue; }
        $y = dlhf_slot($e['year'] !== null ? (int) $e['year'] : null); $ev[(int) $e['id']] = [$w, $y, (int) $e['place_id']];
        if ($e['tag'] === 'CENS') { $cens[$w[0] . '|' . (int) $e['year']] = true; }
        $add($w, $y, (int) $e['place_id'], 4);
    }
    if (dl17_has_table($pdo, 'census_members') && dl17_has_table($pdo, 'census_records')) {
        foreach ($pdo->query('SELECT DISTINCT m.person_id, r.id, r.year, r.place_id FROM census_members m JOIN census_records r ON r.id=m.census_id WHERE m.person_id IS NOT NULL') as $c) {
            if (isset($cens[(int) $c['person_id'] . '|' . (int) $c['year']])) { continue; } // déjà noté dans la fiche
            $add($owner((int) $c['person_id'], 0), dlhf_slot((int) $c['year']), (int) $c['place_id'], 4);
        }
    }
    if (dl17_has_table($pdo, 'succession_people') && dl17_has_table($pdo, 'succession_acts')) {
        foreach ($pdo->query('SELECT DISTINCT p.person_id, a.id, a.year FROM succession_people p JOIN succession_acts a ON a.id=p.act_id WHERE p.person_id IS NOT NULL AND a.deleted_at IS NULL') as $s) { $add($owner((int) $s['person_id'], 0), dlhf_slot($s['year'] !== null ? (int) $s['year'] : null), 0, 4); }
    }
    if (dl17_has_table($pdo, 'poilu_events')) {
        foreach ($pdo->query('SELECT person_id, event_date FROM poilu_events') as $p) { $add($owner((int) $p['person_id'], 0), dlhf_slot(dlhf_year((string) $p['event_date'])), 0, 4); }
    }

    // les preuves : les sources et les images reliées ; les photos et les lettres
    if (dl17_has_table($pdo, 'source_links')) {
        foreach ($pdo->query("SELECT entity_type AS t, entity_id AS id, COUNT(*) AS n FROM source_links WHERE entity_type IN ('person','family','event') GROUP BY entity_type, entity_id") as $s) {
            $id = (int) $s['id'];
            if ($s['t'] === 'event') { if (isset($ev[$id])) { $add($ev[$id][0], $ev[$id][1], $ev[$id][2], 5, (int) $s['n']); } continue; }
            $w = $s['t'] === 'person' ? $owner($id, 0) : $owner(0, $id); $add($w, $life($w), 0, 5, (int) $s['n']);
        }
    }
    $corr = dlhf_col($pdo, 'media', 'correspondence_type') ? "TRIM(COALESCE(m.correspondence_type,''))" : "''"; $seen = [];
    $media = static function (array $w, array $m, ?int $y, int $place) use ($add, $life, &$seen): void {
        if (!$w || isset($seen[$m['id'] . '|' . $w[0]])) { return; } $seen[$m['id'] . '|' . $w[0]] = true;
        $col = $m['co'] !== '' ? 7 : ((int) $m['ph'] === 1 ? 6 : 5); $own = dlhf_slot(dlhf_year((string) $m['d']));
        $add($w, $col === 5 ? ($y ?? $own ?? $life($w)) : ($own ?? $y ?? $life($w)), $place, $col);
    };
    foreach ($pdo->query("SELECT l.entity_type AS t, l.entity_id AS e, m.id, COALESCE(m.is_person_photo,0) AS ph, $corr AS co, COALESCE(m.date_text,'') AS d FROM media_links l JOIN media m ON m.id=l.media_id WHERE l.entity_type IN ('event','person','family') ORDER BY l.entity_type, l.id") as $m) {
        $id = (int) $m['e'];
        if ($m['t'] === 'event') { if (isset($ev[$id])) { $media($ev[$id][0], $m, $ev[$id][1], $ev[$id][2]); } }
        else { $media($m['t'] === 'person' ? $owner($id, 0) : $owner(0, $id), $m, null, 0); }
    }
    if (dl17_has_table($pdo, 'media_tags')) { // les personnes reconnues sur une photo
        $sig = dlhf_col($pdo, 'media_tags', 'tag_type') ? " WHERE COALESCE(t.tag_type,'person')<>'signature'" : '';
        foreach ($pdo->query("SELECT DISTINCT t.person_id AS e, m.id, 1 AS ph, '' AS co, COALESCE(m.date_text,'') AS d FROM media_tags t JOIN media m ON m.id=t.media_id$sig") as $m) { $media($owner((int) $m['e'], 0), $m, null, 0); }
    }

    // le temps de recherche
    if (dl17_has_table($pdo, 'investigation_time_log') && dl17_has_table($pdo, 'investigations')) {
        foreach ($pdo->query('SELECT i.person_id AS p, SUM(l.seconds) AS s FROM investigation_time_log l JOIN investigations i ON i.id=l.investigation_id GROUP BY i.person_id') as $r) { $w = $owner((int) $r['p'], 0); $add($w, $life($w), 0, 8, (int) round((int) $r['s'] / 60)); }
    }
    $rows = array_values($out);
    if (count($rows) > DLHF_ROWS) { usort($rows, static fn($a, $b) => $b[4] + $b[5] <=> $a[4] + $a[5] ?: $a[0] <=> $b[0]); $rows = array_slice($rows, 0, DLHF_ROWS); }
    return ['rows' => $rows];
}

function diagram_haut_f_data(PDO $pdo, string $what, array $q): array
{
    if ($what !== 'vhffouilles') { throw new LcndaBadInput('Donnée inconnue.'); }
    $root = (string) ($q['root'] ?? ''); if ($root !== '' && !preg_match('/^\d{1,9}$/', $root)) { throw new LcndaBadInput('Valeur incorrecte : root.'); }
    return dlhf_fouilles($pdo, (int) $root);
}
