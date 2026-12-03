<?php
declare(strict_types=1);

/**
 * LCNDA — 📊 Diagrammes « nouveaux 3 » : les données de « Partir des données » (assets/js/heritage-diagram-nouveaux3.js).
 *  GET api.php?action=diagram_nouveaux3&what=…
 *  - info      : 🗺 plan avec données — pour les repères liés : le nom (masqué pour un vivant ou une fiche confidentielle),
 *                les années, la génération et le côté (père / mère) depuis la personne de départ, le siècle du décès, le
 *                statut de recherche ; le nom des lieux et des médias liés.   pids=1,2 places=3 media=4 root=5
 *  - ancestors : les ancêtres d'une personne (numéros de fiche, dans l'ordre Sosa) pour poser leurs repères d'un coup.
 *  - branches  : 🎯 barres radiales superposées — par côté (père, mère, tous) : % d'ancêtres trouvés, sourcés, avec photo, datés.
 *  - tree      : 🌞 soleil hiérarchique — une hiérarchie de la base, en lignes « niveau 1 › niveau 2 › … › combien » :
 *                lieux (pays › région › département › commune), métiers (secteur › métier), sources (type › dépôt › cote),
 *                patronymes (initiale › nom › variante).
 * Les vivants et les fiches confidentielles (même règle que l'export pour partager, lib/dates_feter.php) ne sont jamais
 * nommés, et ne sont pas comptés dans les soleils. Tout est en lecture seule et borné.
 */

require_once __DIR__ . '/diagram_genea.php'; // dgn_sosa, dgn_root, dgn_people_info

function dn3_data(PDO $pdo, array $q): array
{
    $q = array_map(static fn($v) => is_scalar($v) ? (string) $v : '', $q);
    // « ＋ Ajouter un critère » (dg_rules) : pour les branches et les hiérarchies, les autres personnes écartées (lib/cartes_plus.php : cp_crit_out)
    if (in_array($q['what'] ?? '', ['branches', 'tree'], true) && trim($q['dg_rules'] ?? '') !== '') { require_once __DIR__ . '/cartes_plus.php'; cp_crit_request($q); }
    return match ($q['what'] ?? '') {
        'info' => dn3_info($pdo, $q),
        'ancestors' => dn3_ancestors($pdo, $q),
        'branches' => dn3_branches($pdo, $q),
        'tree' => dn3_tree($pdo, $q),
        default => throw new LcndaBadInput('Données inconnues.'),
    };
}

/** « 1,2,3 » → [1, 2, 3] (au plus $max) ; autre chose qu'une liste de nombres : refusé */
function dn3_ids(string $s, int $max): array
{
    $s = trim($s);
    if ($s === '') { return []; }
    if (!preg_match('/^\d{1,9}(,\d{1,9})*$/', $s)) { throw new LcndaBadInput('Liste de numéros de mauvaise forme.'); }
    return array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', $s))))), 0, $max);
}

function dn3_int(array $q, string $k, int $def, int $lo, int $hi): int
{
    $v = trim((string) ($q[$k] ?? ''));
    if ($v === '') { return $def; }
    if (!preg_match('/^\d{1,9}$/', $v)) { throw new LcndaBadInput('Nombre de mauvaise forme.'); }
    return max($lo, min($hi, (int) $v));
}

/** vivants et fiches confidentielles : id => 'living' | 'private' */
function dn3_hidden(PDO $pdo): array
{
    static $memo = null;
    if ($memo === null) { require_once __DIR__ . '/cartes_outils.php'; try { $memo = cartes_outils_hidden($pdo); } catch (Throwable) { $memo = []; } }
    $crit = function_exists('cp_crit_out') ? cp_crit_out($pdo) : [];
    return $crit ? $memo + $crit : $memo;
}

/** personne → [génération (1 = la personne de départ), côté 'pat' | 'mat' | 'root'] d'après le plus petit numéro Sosa */
function dn3_gens(PDO $pdo, int $root, int $gens = 14): array
{
    $out = [];
    if ($root <= 0) { return $out; }
    foreach (dgn_sosa($pdo, $root, $gens, 40000) as $s => $pid) {
        $s = (int) $s; if (isset($out[$pid]) && $out[$pid][2] <= $s) { continue; }
        $g = (int) floor(log($s, 2) + 1e-9) + 1;
        $side = $s === 1 ? 'root' : (($s >> max(0, $g - 2)) === 2 ? 'pat' : 'mat');
        $out[$pid] = [$g, $side, $s];
    }
    return $out;
}

/** le statut de recherche d'une fiche : à vérifier, bien renseignée, à compléter, presque vide */
function dn3_status(int $score, string $verify): string
{
    if ($verify === 'verify') { return 'verify'; }
    return $score >= 83 ? 'done' : ($score >= 50 ? 'half' : 'todo');
}

function dn3_info(PDO $pdo, array $q): array
{
    $pids = dn3_ids($q['pids'] ?? '', 500);
    $placeIds = dn3_ids($q['places'] ?? '', 200);
    $mediaIds = dn3_ids($q['media'] ?? '', 200);
    $root = dn3_int($q, 'root', 0, 0, PHP_INT_MAX);
    $root = $pids || $root ? dgn_root($pdo, $root) : 0;
    $hidden = dn3_hidden($pdo);
    $private = [];
    if ($pids) { foreach ($pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1 AND id IN (' . implode(',', $pids) . ')') as $r) { $private[(int) $r['id']] = true; } }
    $gens = $pids ? dn3_gens($pdo, $root) : [];
    $info = $pids ? dgn_people_info($pdo, $pids) : [];
    $verify = [];
    if ($pids) {
        foreach ($pdo->query('SELECT id, COALESCE(verify_status, \'normal\') AS v FROM persons WHERE id IN (' . implode(',', $pids) . ')') as $r) { $verify[(int) $r['id']] = (string) $r['v']; }
    }
    $people = [];
    foreach ($pids as $id) {
        $p = $info[$id] ?? null;
        if (!$p) { continue; }
        $h = isset($private[$id]) ? 'private' : (!empty($hidden[$id]) ? ($hidden[$id] === 'private' ? 'private' : 'living') : '');
        $g = $gens[$id] ?? null;
        $row = ['gen' => $g ? $g[0] : null, 'branch' => $g ? $g[1] : '', 'hidden' => $h];
        if ($h !== '') {
            // jamais le nom, ni les dates d'une personne vivante ou d'une fiche confidentielle
            $row += ['name' => $h === 'private' ? 'Fiche confidentielle' : 'Personne vivante', 'life' => '', 'dy' => null, 'status' => ''];
        } else {
            $s = $pdo->prepare('SELECT first_name, last_name FROM persons WHERE id=?'); $s->execute([$id]); $n = $s->fetch() ?: [];
            $name = trim(trim((string) ($n['first_name'] ?? '')) . ' ' . mb_strtoupper(trim((string) ($n['last_name'] ?? ''))));
            $by = $p['birth_year']; $dy = $p['death_year'];
            $row += ['name' => $name !== '' ? mb_substr($name, 0, 120) : 'Sans nom', 'life' => $by || $dy ? ($by ? (string) $by : '?') . '–' . ($dy ? (string) $dy : '') : '',
                'dy' => $dy, 'status' => dn3_status((int) $p['score'], $verify[$id] ?? 'normal')];
        }
        $people[(string) $id] = $row;
    }
    $places = [];
    if ($placeIds) {
        foreach ($pdo->query('SELECT id, name, county FROM places WHERE id IN (' . implode(',', $placeIds) . ')') as $r) {
            $places[(string) (int) $r['id']] = mb_substr(trim((string) $r['name']) . (trim((string) $r['county']) !== '' ? ' (' . trim((string) $r['county']) . ')' : ''), 0, 120);
        }
    }
    $media = [];
    if ($mediaIds) {
        foreach ($pdo->query('SELECT id, COALESCE(NULLIF(TRIM(title),\'\'), filename, \'\') AS t FROM media WHERE id IN (' . implode(',', $mediaIds) . ')') as $r) { $media[(string) (int) $r['id']] = mb_substr((string) $r['t'], 0, 120); }
    }
    return ['root' => $root, 'people' => (object) $people, 'places' => (object) $places, 'media' => (object) $media];
}

function dn3_ancestors(PDO $pdo, array $q): array
{
    $root = dgn_root($pdo, dn3_int($q, 'root', 0, 0, PHP_INT_MAX));
    $gens = dn3_int($q, 'gens', 4, 1, 50);
    if (!$root) { return ['root' => 0, 'ids' => []]; }
    $map = dgn_sosa($pdo, $root, $gens, 300);
    ksort($map);
    return ['root' => $root, 'ids' => array_slice(array_values(array_unique(array_map('intval', $map))), 0, 120)];
}

/** par côté : la part des ancêtres trouvés (places Sosa remplies), sourcés, avec photo, avec une date de naissance */
function dn3_branches(PDO $pdo, array $q): array
{
    $root = dgn_root($pdo, dn3_int($q, 'root', 0, 0, PHP_INT_MAX));
    $gens = dn3_int($q, 'gens', 6, 2, 50);
    if (!$root) { return ['root' => 0, 'rows' => []]; }
    $map = dgn_sosa($pdo, $root, $gens, 5000);
    $info = dgn_people_info($pdo, array_values($map));
    $photo = [];
    $ids = array_values(array_unique(array_map('intval', $map)));
    foreach (array_chunk($ids, 400) as $chunk) {
        $in = implode(',', $chunk);
        foreach ($pdo->query("SELECT id AS pid FROM persons WHERE id IN ($in) AND portrait_media_id IS NOT NULL AND portrait_media_id > 0
            UNION SELECT ml.entity_id AS pid FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type='person' AND ml.entity_id IN ($in) AND (m.media_type LIKE 'image%' OR m.media_type='photo')") as $r) { $photo[(int) $r['pid']] = true; }
    }
    $sides = ['pat' => [0, 0, 0, 0, 0], 'mat' => [0, 0, 0, 0, 0]]; // places possibles, trouvés, sourcés, photo, datés
    for ($g = 2; $g <= $gens; $g++) { $half = 2 ** ($g - 2); $sides['pat'][0] += $half; $sides['mat'][0] += $half; }
    foreach ($map as $s => $pid) {
        $s = (int) $s; if ($s < 2) { continue; }
        $g = (int) floor(log($s, 2) + 1e-9) + 1; $side = ($s >> max(0, $g - 2)) === 2 ? 'pat' : 'mat';
        $p = $info[$pid] ?? null; if (!$p) { continue; }
        if (function_exists('cp_crit_out') && isset(cp_crit_out($pdo)[(int) $pid])) { continue; } // ne répond pas aux critères
        $sides[$side][1]++; if ($p['sourced']) { $sides[$side][2]++; } if (isset($photo[$pid])) { $sides[$side][3]++; } if ($p['birth'] !== '') { $sides[$side][4]++; }
    }
    $sides['all'] = array_map(static fn($i) => $sides['pat'][$i] + $sides['mat'][$i], [0, 1, 2, 3, 4]);
    $rows = [];
    foreach (['pat' => 'Côté père', 'mat' => 'Côté mère', 'all' => 'Tous les ancêtres'] as $k => $label) {
        [$slots, $found, $src, $ph, $dated] = $sides[$k];
        $rows[] = ['group' => $label, 'label' => 'Ancêtres trouvés', 'value' => $found, 'max' => $slots];
        $rows[] = ['group' => $label, 'label' => 'Avec une source', 'value' => $src, 'max' => max(1, $found)];
        $rows[] = ['group' => $label, 'label' => 'Avec une photo', 'value' => $ph, 'max' => max(1, $found)];
        $rows[] = ['group' => $label, 'label' => 'Naissance datée', 'value' => $dated, 'max' => max(1, $found)];
    }
    return ['root' => $root, 'gens' => $gens, 'rows' => $rows];
}

const DN3_SOURCE_TYPES = ['internet' => 'Source Internet', 'book' => 'Livre / registre papier', 'archive' => 'Archive sans média', 'testimony' => 'Témoignage', 'other' => 'Autre source'];

/** une hiérarchie de la base → lignes {l1, l2, l3, l4, value} (au plus 3 000) */
function dn3_tree(PDO $pdo, array $q): array
{
    $h = (string) ($q['h'] ?? '');
    if (!in_array($h, ['places', 'trades', 'sources', 'names'], true)) { throw new LcndaBadInput('Hiérarchie inconnue.'); }
    $hidden = dn3_hidden($pdo);
    $none = '(non précisé)';
    $cnt = [];
    $add = static function (array $path, int $n = 1) use (&$cnt, $none): void {
        $path = array_map(static fn($s) => ($t = mb_substr(trim(preg_replace('/\s+/u', ' ', (string) $s) ?? ''), 0, 80)) !== '' ? $t : $none, $path);
        while (count($path) > 1 && end($path) === $none) { array_pop($path); } // le dernier niveau inconnu : la part s'arrête au-dessus
        $k = implode("\x01", $path);
        $cnt[$k] = ($cnt[$k] ?? 0) + $n;
    };
    $levels = [];
    if ($h === 'places') {
        $levels = ['Pays', 'Région', 'Département', 'Commune'];
        $byEvents = ($q['count'] ?? '') === 'events';
        $seen = [];
        foreach ($pdo->query("SELECT e.person_id AS pid, e.family_id AS fid, pl.id AS plid, pl.name, COALESCE(pl.county,'') AS county, COALESCE(pl.state,'') AS state, COALESCE(pl.country,'') AS country
            FROM events e JOIN places pl ON pl.id=e.place_id WHERE COALESCE(e.is_private,0)=0 LIMIT 200000") as $r) {
            $pid = (int) $r['pid'];
            if ($pid && isset($hidden[$pid])) { continue; }
            if (!$pid && !$r['fid']) { continue; }
            if (!$byEvents) { $k = ($pid ?: 'f' . (int) $r['fid']) . '|' . (int) $r['plid']; if (isset($seen[$k])) { continue; } $seen[$k] = true; }
            $add([$r['country'], $r['state'], $r['county'], $r['name']]);
        }
    } elseif ($h === 'trades') {
        require_once __DIR__ . '/metiers_carte.php';
        $levels = ['Secteur', 'Métier'];
        $sec = metiers_sector_info();
        $seen = [];
        $sql = "SELECT e.person_id AS pid, COALESCE(NULLIF(TRIM(e.title),''), NULLIF(TRIM(e.description),'')) AS val FROM events e JOIN event_types t ON t.id=e.event_type_id
                WHERE e.person_id IS NOT NULL AND t.gedcom_tag='OCCU' AND COALESCE(NULLIF(TRIM(e.title),''), NULLIF(TRIM(e.description),'')) IS NOT NULL
            UNION ALL SELECT p.id, p.occupation FROM persons p WHERE TRIM(COALESCE(p.occupation,''))<>''";
        foreach ($pdo->query($sql) as $r) {
            $pid = (int) $r['pid']; if (!$pid || isset($hidden[$pid])) { continue; }
            foreach (preg_split('/\s*(?:,|;|\/|\bet\b|\bpuis\b)\s*/u', trim((string) $r['val'])) ?: [] as $part) {
                $part = trim($part, " \t.-"); if (mb_strlen($part) < 3) { continue; }
                [$key, $name, , $sector] = metiers_classify($part);
                if ($key === '' || isset($seen[$pid . '|' . $key])) { continue; }
                $seen[$pid . '|' . $key] = true;
                $add([$sec[$sector][2] ?? 'Autre métier', $name]);
            }
            if (count($seen) > 60000) { break; }
        }
    } elseif ($h === 'sources') {
        $levels = ['Sorte', 'Dépôt', 'Cote'];
        $svc = [];
        try { foreach ($pdo->query('SELECT id, name FROM archive_services') as $r) { $svc[(int) $r['id']] = (string) $r['name']; } } catch (Throwable) {}
        $links = [];
        foreach ($pdo->query('SELECT source_record_id AS s, COUNT(*) AS n FROM source_links WHERE source_record_id IS NOT NULL GROUP BY source_record_id') as $r) { $links[(int) $r['s']] = (int) $r['n']; }
        $cols = array_column($pdo->query("SELECT name FROM pragma_table_info('sources')")->fetchAll(), 'name');
        $col = static fn(string $c, string $def) => in_array($c, $cols, true) ? $c : "$def AS $c";
        foreach ($pdo->query('SELECT id, title, agency, ' . $col('source_type', "'other'") . ', ' . $col('archive_service_id', 'NULL') . ', ' . $col('archive_series', "''") . ', ' . $col('archive_cote', "''") . ' FROM sources LIMIT 20000') as $r) {
            $dep = $svc[(int) $r['archive_service_id']] ?? trim((string) $r['agency']);
            $cote = trim((string) $r['archive_cote']) !== '' ? (string) $r['archive_cote'] : (trim((string) $r['archive_series']) !== '' ? (string) $r['archive_series'] : (string) $r['title']);
            $add([DN3_SOURCE_TYPES[(string) $r['source_type']] ?? 'Autre source', $dep, $cote], ($q['count'] ?? '') === 'links' ? max(1, $links[(int) $r['id']] ?? 0) : 1);
        }
    } else {
        $levels = ['Initiale', 'Nom', 'Variante'];
        $groups = [];
        foreach ($pdo->query('SELECT id, name FROM surname_groups') as $r) { $groups[(int) $r['id']] = (string) $r['name']; }
        foreach ($pdo->query("SELECT id, last_name, surname_group_id FROM persons WHERE kind<>'animal' AND TRIM(COALESCE(last_name,''))<>''") as $r) {
            $pid = (int) $r['id']; if (isset($hidden[$pid])) { continue; }
            $written = trim((string) $r['last_name']);
            $main = mb_strtoupper($groups[(int) $r['surname_group_id']] ?? $written);
            $fold = static fn($s) => strtoupper((string) (iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) ?: $s));
            $ini = mb_substr($fold($main), 0, 1);
            $add([preg_match('/^[A-Z]$/', $ini) ? $ini : '#', $main, mb_strtoupper($written)]);
        }
    }
    arsort($cnt);
    $rows = [];
    foreach (array_slice($cnt, 0, 3000, true) as $k => $n) {
        $p = explode("\x01", (string) $k); $row = ['value' => $n];
        foreach ($p as $i => $v) { $row['l' . ($i + 1)] = $v; }
        $rows[] = $row;
    }
    return ['h' => $h, 'levels' => $levels, 'rows' => $rows, 'more' => max(0, count($cnt) - 3000)];
}
