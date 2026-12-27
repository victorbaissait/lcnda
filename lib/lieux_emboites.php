<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/*
 * 🪆 Lieux emboîtés, avec des dates (maquette docs/design/ce-qui-manque.html, « Lieux » ; comme Gramps, webtrees, GenoPro).
 * Un lieu peut être « dans » un autre pendant une période : lieu-dit ⊂ paroisse ⊂ commune ⊂ canton ⊂ département ⊂ pays ;
 * une commune déléguée dans sa commune nouvelle depuis 2019 ; Chambéry dans le duché de Savoie jusqu'en 1860.
 *
 * La table places reste plate et rien de ce qui la lit ne change : les liens sont à part, dans place_hierarchy
 * (place_id ⊂ parent_id, kind = la sorte du lieu qui contient, date_from / date_to = « AAAA » ou « AAAA-MM-JJ », vides = toujours),
 * créée à la première écriture (POST) ; un GET ne l'écrit jamais et la lit seulement si elle existe.
 *
 *  GET  lemb_place&place_id=N[&year=AAAA]  → {place, parents, children, chain}   (chain : du lieu jusqu'en haut, à l'année)
 *  GET  lemb_suggest&place_id=N             → {rows}   « 🪄 Proposer » : d'après ce que l'app sait déjà, rien n'est enregistré :
 *        - le département (et le pays) écrits dans le lieu (places.county / country) ;
 *        - l'historique officiel des communes de l'INSEE (lib/commune_histoire.php) : commune fusionnée → sa commune nouvelle,
 *          depuis la date de la fusion ; et, pour une commune nouvelle, les communes qu'elle a reçues ;
 *        - GOV (lib/gov.php), seulement si le paquet est installé et le lieu déjà relié : ses « partOf » avec leurs années.
 *  POST lemb_add {place_id, parent_id | parent:{name, county, country}, kind, from, to, note} ; lemb_add_many {rows} (✓ par ligne) ;
 *       lemb_delete {id} → {row} ; lemb_restore {row} ; lemb_undo_many {ids, places} : tout revient avec « ↶ Annuler ».
 *  Un lieu ne peut pas être dans lui-même ni dans un lieu qu'il contient (boucle refusée).
 *  Export GEDCOM : aucune balise standard pour un rattachement daté. Seul cas simple traité : un lieu-dit écrit sans département,
 *  région ni pays, rattaché à une commune (ou paroisse) à la date de l'événement → PLAC de la commune, le lieu-dit en
 *  « Subdivision » (le FORM de l'en-tête) : « Naves, , Corrèze, Nouvelle-Aquitaine, France, La Borie ». Le reste ne change pas.
 * Écran : assets/js/heritage-lieux-emboites.js (partie de la fiche d'un lieu). Textes : assets/i18n/src/manques-lieux.tsv.
 * Essai : tests/test-manques-lieux.js.
 */

const LEMB_KINDS = ['lieu_dit', 'paroisse', 'commune', 'canton', 'arrondissement', 'departement', 'province', 'region', 'pays', 'autre'];

function lemb_table(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS place_hierarchy (id INTEGER PRIMARY KEY AUTOINCREMENT,
        place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE, parent_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
        kind TEXT NOT NULL DEFAULT \'\', date_from TEXT NOT NULL DEFAULT \'\', date_to TEXT NOT NULL DEFAULT \'\', origin TEXT NOT NULL DEFAULT \'\',
        note TEXT NOT NULL DEFAULT \'\', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_place_hierarchy_place ON place_hierarchy(place_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_place_hierarchy_parent ON place_hierarchy(parent_id)');
}

function lemb_has(PDO $pdo): bool { return db_table_exists($pdo, 'place_hierarchy'); }

/** « 1860 », « 14/06/1860 », « 1860-06-14 » → « 1860 » ou « 1860-06-14 » ; '' si vide ; erreur si illisible */
function lemb_date(mixed $v): string
{
    $s = trim((string) $v);
    if ($s === '') { return ''; }
    if (preg_match('/^(\d{3,4})$/', $s, $m)) { return str_pad($m[1], 4, '0', STR_PAD_LEFT); }
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $s)) { return $s; }
    if (preg_match('/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/', $s, $m)) { return sprintf('%04d-%02d-%02d', (int) $m[3], (int) $m[2], (int) $m[1]); }
    throw new LcndaBadInput('Date à écrire comme « 1860 » ou « 14/06/1860 ».');
}

function lemb_year(string $d): ?int { return preg_match('/^(\d{4})/', $d, $m) ? (int) $m[1] : null; }

/** le lien vaut-il à l'année ? (année null = aujourd'hui) */
function lemb_valid(array $l, ?int $y): bool
{
    $y ??= (int) date_ici('Y');
    $a = lemb_year((string) $l['date_from']); $b = lemb_year((string) $l['date_to']);
    return ($a === null || $a <= $y) && ($b === null || $y < $b || ($b === $y && strlen((string) $l['date_to']) === 4));
}

function lemb_place_row(PDO $pdo, int $id): ?array
{
    $s = $pdo->prepare('SELECT id, name, county, state, country FROM places WHERE id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ? ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'county' => (string) $r['county'], 'state' => (string) $r['state'], 'country' => (string) $r['country']] : null;
}

function lemb_links(PDO $pdo, string $col, int $id): array
{
    if (!lemb_has($pdo)) { return []; }
    $s = $pdo->prepare("SELECT * FROM place_hierarchy WHERE $col=? ORDER BY COALESCE(NULLIF(date_from,''),'0000'), id"); $s->execute([$id]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return $rows;
}

function lemb_out(array $l, ?array $other): array
{
    return ['id' => (int) $l['id'], 'kind' => (string) $l['kind'], 'from' => (string) $l['date_from'], 'to' => (string) $l['date_to'], 'origin' => (string) $l['origin'],
        'note' => (string) $l['note'], 'place' => $other];
}

/** du lieu jusqu'en haut, à l'année : à chaque pas, le lien qui vaut (le plus petit niveau d'abord) */
function lemb_chain(PDO $pdo, int $id, ?int $y): array
{
    $chain = []; $seen = [$id => true]; $cur = $id;
    for ($i = 0; $i < 10; $i++) {
        $ok = array_values(array_filter(lemb_links($pdo, 'place_id', $cur), static fn($l) => lemb_valid($l, $y)));
        if (!$ok) { break; }
        usort($ok, static fn($a, $b) => array_search($a['kind'], LEMB_KINDS, true) <=> array_search($b['kind'], LEMB_KINDS, true));
        $l = $ok[0]; $p = (int) $l['parent_id'];
        if (isset($seen[$p])) { break; }
        $seen[$p] = true; $row = lemb_place_row($pdo, $p); if (!$row) { break; }
        $chain[] = ['id' => $p, 'name' => $row['name'], 'kind' => (string) $l['kind'], 'from' => (string) $l['date_from'], 'to' => (string) $l['date_to']];
        $cur = $p;
    }
    return $chain;
}

function lemb_place(PDO $pdo, int $id, ?int $year): array
{
    $p = lemb_place_row($pdo, $id);
    if (!$p) { throw new LcndaBadInput('Lieu introuvable.'); }
    $parents = array_map(static fn($l) => lemb_out($l, lemb_place_row($pdo, (int) $l['parent_id'])) + ['now' => lemb_valid($l, $year)], lemb_links($pdo, 'place_id', $id));
    $children = array_map(static fn($l) => lemb_out($l, lemb_place_row($pdo, (int) $l['place_id'])) + ['now' => lemb_valid($l, $year)], array_slice(lemb_links($pdo, 'parent_id', $id), 0, 500));
    return ['place' => $p, 'year' => $year, 'parents' => $parents, 'children' => $children, 'chain' => lemb_chain($pdo, $id, $year), 'kinds' => LEMB_KINDS];
}

/** ce lieu est-il déjà (directement ou plus bas) DANS $id ? (pour refuser une boucle) */
function lemb_is_below(PDO $pdo, int $candidate, int $id): bool
{
    if (!lemb_has($pdo)) { return false; }
    $todo = [$id]; $seen = [];
    while ($todo && count($seen) < 5000) {
        $x = array_pop($todo); if (isset($seen[$x])) { continue; } $seen[$x] = true;
        if ($x === $candidate) { return true; }
        $s = $pdo->prepare('SELECT place_id FROM place_hierarchy WHERE parent_id=?'); $s->execute([$x]);
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $c) { $todo[] = (int) $c; }
        $s->closeCursor();
    }
    return false;
}

/** un lieu par son nom (et son département) ; null si aucun ou plusieurs sans moyen de choisir */
function lemb_find(PDO $pdo, string $name, string $county = '', string $country = ''): ?int
{
    if (trim($name) === '') { return null; }
    $s = $pdo->prepare("SELECT id, county, country FROM places WHERE name=? COLLATE NOCASE ORDER BY id LIMIT 20"); $s->execute([trim($name)]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$rows) { return null; }
    foreach ($rows as $r) { if ($county !== '' && strcasecmp(trim((string) $r['county']), trim($county)) === 0) { return (int) $r['id']; } }
    if ($county === '') { foreach ($rows as $r) { if (trim((string) $r['county']) === '') { return (int) $r['id']; } } }
    return count($rows) === 1 ? (int) $rows[0]['id'] : null;
}

function lemb_suggest(PDO $pdo, int $id): array
{
    $p = lemb_place_row($pdo, $id);
    if (!$p) { throw new LcndaBadInput('Lieu introuvable.'); }
    $have = [];
    foreach (lemb_links($pdo, 'place_id', $id) as $l) { $have['up:' . (int) $l['parent_id'] . '|' . $l['date_from']] = true; }
    foreach (lemb_links($pdo, 'parent_id', $id) as $l) { $have['down:' . (int) $l['place_id'] . '|' . $l['date_from']] = true; }
    $rows = [];
    $add = static function (array $r) use (&$rows, &$have, $id): void {
        $other = $r['other_id'] ?? null;
        if ($other === $id) { return; }
        $k = ($r['dir'] === 'up' ? 'up:' : 'down:') . ($other ?: 'new:' . mb_strtolower($r['name'])) . '|' . $r['from'];
        if (isset($have[$k])) { return; }
        $have[$k] = true; $r['key'] = 's' . count($rows); $rows[] = $r;
    };
    // 1. le département et le pays écrits dans le lieu
    if (trim($p['county']) !== '') {
        $did = lemb_find($pdo, $p['county'], '', $p['country']);
        $add(['dir' => 'up', 'other_id' => $did, 'name' => $p['county'], 'county' => '', 'country' => $p['country'], 'kind' => 'departement', 'from' => '', 'to' => '', 'origin' => 'dept',
            'why' => 'Le département écrit dans ce lieu']);
    } elseif (trim($p['country']) !== '' && strcasecmp($p['name'], $p['country']) !== 0) {
        $cid = lemb_find($pdo, $p['country']);
        $add(['dir' => 'up', 'other_id' => $cid, 'name' => $p['country'], 'county' => '', 'country' => '', 'kind' => 'pays', 'from' => '', 'to' => '', 'origin' => 'pays', 'why' => 'Le pays écrit dans ce lieu']);
    }
    // 2. l'historique des communes (INSEE) : fusions et communes nouvelles
    if (!function_exists('ch_index') && is_file(__DIR__ . '/commune_histoire.php')) { require_once __DIR__ . '/commune_histoire.php'; }
    $idx = function_exists('ch_index') ? ch_index() : null;
    if ($idx) {
        $full = $pdo->prepare('SELECT * FROM places WHERE id=?'); $full->execute([$id]); $row = $full->fetch(PDO::FETCH_ASSOC) ?: []; $full->closeCursor();
        $code = ch_place_code($idx, $row);
        if ($code) {
            $mine = $idx['rows'][$code] ?? [];
            $end = $mine ? (string) $mine[count($mine) - 1][1] : '';
            foreach ($idx['out'][$code] ?? [] as $date => $list) {
                if ($date !== $end) { continue; } // seulement la fin de la commune : elle est entrée dans une autre
                foreach ($list as [$mod, $ap, $apName, $apType]) {
                    if ($apType !== 'COM' || $ap === $code) { continue; }
                    $name = ch_name_at($idx, $ap, $date, $apName);
                    $add(['dir' => 'up', 'other_id' => lemb_find($pdo, $name, $p['county']), 'name' => $name, 'county' => $p['county'], 'country' => $p['country'] ?: 'France', 'kind' => 'commune',
                        'from' => $date, 'to' => '', 'origin' => 'insee', 'why' => ['Historique des communes (INSEE) : fusion du {d}', ['d' => ch_date_fr($date)]]]);
                }
            }
            foreach ($idx['in'][$code] ?? [] as $date => $list) {
                foreach ($list as [$mod, $av, $avName, $avType]) {
                    if ($av === $code || !in_array($avType, ['COM', 'COMD', 'COMA'], true)) { continue; }
                    $avRows = $idx['rows'][$av] ?? []; $avEnd = $avRows ? (string) $avRows[count($avRows) - 1][1] : '';
                    if ($avType === 'COM' && $avEnd !== $date) { continue; } // une commune qui a continué n'est pas « dedans »
                    $add(['dir' => 'down', 'other_id' => lemb_find($pdo, $avName, $p['county']), 'name' => $avName, 'county' => $p['county'], 'country' => $p['country'] ?: 'France', 'kind' => 'commune',
                        'from' => $date, 'to' => '', 'origin' => 'insee', 'why' => ['Historique des communes (INSEE) : fusion du {d}', ['d' => ch_date_fr($date)]]]);
                    if (count($rows) > 40) { break 2; }
                }
            }
        }
    }
    // 3. GOV : seulement s'il est installé et que ce lieu y est déjà relié (rien n'est téléchargé ici)
    if (is_file(__DIR__ . '/gov.php')) { require_once __DIR__ . '/gov.php'; }
    $gid = function_exists('gov_link_of') && db_table_exists($pdo, 'gov_place_links') ? gov_link_of($pdo, $id) : '';
    $g = $gid !== '' && function_exists('gov_pdo') ? gov_pdo() : null;
    if ($g && ($o = gov_obj($g, $gid))) {
        $s = $g->prepare('SELECT parent, y1, y2, yr FROM rel WHERE child=? LIMIT 12'); $s->execute([(int) $o['id']]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $y = $r['y1'] !== null ? (int) $r['y1'] : ($r['yr'] !== null ? (int) $r['yr'] : null);
            $l = gov_label($g, (int) $r['parent'], $y); [$k, $lvl] = gov_kind($l['groups']);
            $kind = $k === 'church' ? 'paroisse' : ($k === 'admin' ? (['pays', 'province', 'departement', 'arrondissement', 'canton', 'commune', 'commune'][$lvl] ?? 'autre') : 'autre');
            $po = gov_obj_by_id($g, (int) $r['parent']);
            $known = null;
            if ($po) { $ss = $pdo->prepare('SELECT place_id FROM gov_place_links WHERE gov_id=? LIMIT 1'); $ss->execute([(string) $po['gov']]); $known = (int) $ss->fetchColumn() ?: null; $ss->closeCursor(); }
            $add(['dir' => 'up', 'other_id' => $known ?? lemb_find($pdo, $l['name']), 'name' => $l['name'], 'county' => '', 'country' => $p['country'], 'kind' => $kind,
                'from' => $r['y1'] !== null ? (string) (int) $r['y1'] : '', 'to' => $r['y2'] !== null ? (string) (int) $r['y2'] : '', 'origin' => 'gov', 'why' => ['GOV : {t}', ['t' => $l['text']]]]);
        }
    }
    foreach ($rows as &$r) { $r['other'] = $r['other_id'] ? lemb_place_row($pdo, (int) $r['other_id']) : null; $r['why'] = is_array($r['why']) ? i18n_t($r['why'][0], $r['why'][1]) : i18n_t($r['why']); }
    unset($r);
    return ['place' => $p, 'rows' => $rows];
}

/** un lien ; le lieu manquant est créé (rendu dans $created pour ↶ Annuler) */
function lemb_insert(PDO $pdo, array $d, array &$created): int
{
    lemb_table($pdo);
    $placeId = safe_int($d['place_id'] ?? 0);
    $other = safe_int($d['parent_id'] ?? 0);
    $mk = static function (array $n) use ($pdo, &$created): int {
        $name = trim(mb_substr((string) ($n['name'] ?? ''), 0, 200));
        if ($name === '') { throw new LcndaBadInput('Le nom du lieu manque.'); }
        if ($id = lemb_find($pdo, $name, (string) ($n['county'] ?? ''), (string) ($n['country'] ?? ''))) { return $id; }
        $pdo->prepare('INSERT INTO places(name, county, country) VALUES(?,?,?)')->execute([$name, trim((string) ($n['county'] ?? '')), trim((string) ($n['country'] ?? ''))]);
        $id = (int) $pdo->lastInsertId(); $created[] = $id;
        return $id;
    };
    if (($d['dir'] ?? 'up') === 'down') { // « contient » : l'autre lieu est DANS celui-ci
        $child = $other ?: $mk($d['parent'] ?? []);
        [$placeId, $other] = [$child, $placeId];
    } elseif (!$other) { $other = $mk($d['parent'] ?? []); }
    if (!lemb_place_row($pdo, $placeId) || !lemb_place_row($pdo, $other)) { throw new LcndaBadInput('Lieu introuvable.'); }
    if ($placeId === $other) { throw new LcndaBadInput('Un lieu ne peut pas être dans lui-même.'); }
    if (lemb_is_below($pdo, $other, $placeId)) { throw new LcndaBadInput('Impossible : ce lieu est déjà dedans (cela ferait une boucle).'); }
    $kind = in_array($d['kind'] ?? '', LEMB_KINDS, true) ? (string) $d['kind'] : '';
    $from = lemb_date($d['from'] ?? ''); $to = lemb_date($d['to'] ?? '');
    if ($from !== '' && $to !== '' && strcmp($from, $to) > 0) { throw new LcndaBadInput('La fin de la période est avant son début.'); }
    $origin = in_array($d['origin'] ?? '', ['dept', 'pays', 'insee', 'gov', 'import'], true) ? (string) $d['origin'] : '';
    $dup = $pdo->prepare('SELECT id FROM place_hierarchy WHERE place_id=? AND parent_id=? AND date_from=? AND date_to=?'); $dup->execute([$placeId, $other, $from, $to]);
    if ($x = (int) $dup->fetchColumn()) { $dup->closeCursor(); return -$x; }
    $dup->closeCursor();
    $pdo->prepare('INSERT INTO place_hierarchy(place_id, parent_id, kind, date_from, date_to, origin, note) VALUES(?,?,?,?,?,?,?)')
        ->execute([$placeId, $other, $kind, $from, $to, $origin, trim(mb_substr((string) ($d['note'] ?? ''), 0, 1000))]);
    return (int) $pdo->lastInsertId();
}

function lemb_add_many(PDO $pdo, array $d): array
{
    $place = safe_int($d['place_id'] ?? 0);
    $rows = is_array($d['rows'] ?? null) ? array_slice($d['rows'], 0, 60) : [];
    if (!$rows) { throw new LcndaBadInput('Rien de coché.'); }
    $ids = []; $created = [];
    foreach ($rows as $r) { if (is_array($r)) { $x = lemb_insert($pdo, ['place_id' => $place] + $r, $created); if ($x > 0) { $ids[] = $x; } } }
    if (function_exists('log_change')) { log_change($pdo, 'place', $place, 'update', 'Lieux emboîtés : ' . count($ids) . ' rattachement(s)'); }
    return ['ids' => $ids, 'places' => $created];
}

function lemb_delete(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    if (!lemb_has($pdo)) { throw new LcndaBadInput('Rattachement introuvable.'); }
    $s = $pdo->prepare('SELECT * FROM place_hierarchy WHERE id=?'); $s->execute([$id]); $row = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$row) { throw new LcndaBadInput('Rattachement introuvable.'); }
    $pdo->prepare('DELETE FROM place_hierarchy WHERE id=?')->execute([$id]);
    return ['row' => $row];
}

function lemb_restore(PDO $pdo, array $d): array
{
    $r = is_array($d['row'] ?? null) ? $d['row'] : [];
    lemb_table($pdo);
    $created = [];
    $id = lemb_insert($pdo, ['place_id' => $r['place_id'] ?? 0, 'parent_id' => $r['parent_id'] ?? 0, 'kind' => $r['kind'] ?? '', 'from' => $r['date_from'] ?? '', 'to' => $r['date_to'] ?? '', 'origin' => $r['origin'] ?? '', 'note' => $r['note'] ?? ''], $created);
    return ['id' => abs($id)];
}

function lemb_undo_many(PDO $pdo, array $d): array
{
    $n = 0;
    if (lemb_has($pdo)) { foreach (array_map('intval', is_array($d['ids'] ?? null) ? $d['ids'] : []) as $id) { $n += $pdo->prepare('DELETE FROM place_hierarchy WHERE id=?')->execute([$id]) ? 1 : 0; } }
    // les lieux créés pour l'occasion, s'ils ne servent à rien d'autre
    foreach (array_map('intval', is_array($d['places'] ?? null) ? $d['places'] : []) as $pid) {
        $used = (int) $pdo->query("SELECT (SELECT count(*) FROM events WHERE place_id=$pid) + (SELECT count(*) FROM place_hierarchy WHERE place_id=$pid OR parent_id=$pid)")->fetchColumn();
        if (!$used) { $pdo->prepare('DELETE FROM places WHERE id=?')->execute([$pid]); }
    }
    return ['removed' => $n];
}

/** Export GEDCOM : l'index (null sans table ni lien) */
function lemb_export_index(PDO $pdo): ?array
{
    if (!lemb_has($pdo)) { return null; }
    $links = [];
    foreach ($pdo->query("SELECT place_id, parent_id, kind, date_from, date_to FROM place_hierarchy WHERE kind IN ('commune','paroisse')") as $l) { $links[(int) $l['place_id']][] = $l; }
    return $links ? ['links' => $links, 'rows' => []] : null;
}

/** Export GEDCOM : un lieu-dit sans département ni pays, dans une commune à la date de l'événement → les morceaux du PLAC */
function lemb_gedcom_parts(PDO $pdo, array &$ix, array $e): ?array
{
    $pid = (int) ($e['place_id'] ?? 0);
    if (!$pid || !isset($ix['links'][$pid]) || trim((string) ($e['county'] ?? '')) !== '' || trim((string) ($e['state'] ?? '')) !== '' || trim((string) ($e['country'] ?? '')) !== '') { return null; }
    $y = isset($e['year']) && (int) $e['year'] > 0 ? (int) $e['year'] : null;
    if ($y === null) { return null; }
    $ok = array_values(array_filter($ix['links'][$pid], static fn($l) => lemb_valid($l, $y)));
    if (count($ok) !== 1) { return null; } // pas simple : on ne devine pas
    $par = (int) $ok[0]['parent_id'];
    if (!array_key_exists($par, $ix['rows'])) { $s = $pdo->prepare('SELECT name AS place_name, county, state, country, subdivision FROM places WHERE id=?'); $s->execute([$par]); $ix['rows'][$par] = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor(); }
    $prow = $ix['rows'][$par];
    if (!$prow || trim((string) $prow['place_name']) === '') { return null; }
    $parts = gedcom_place_parts($prow);
    $name = trim((string) ($e['place_name'] ?? ''));
    $parts['subdivision'] = trim($name . ($parts['subdivision'] !== '' ? ', ' . $parts['subdivision'] : ''), ', ');
    return $parts;
}

function lemb_api_get(PDO $pdo, string $action, array $q): array
{
    return match ($action) {
        'lemb_place' => lemb_place($pdo, safe_int($q['place_id'] ?? 0), isset($q['year']) && preg_match('/^\d{3,4}$/', (string) $q['year']) ? (int) $q['year'] : null),
        'lemb_suggest' => lemb_suggest($pdo, safe_int($q['place_id'] ?? 0)),
        default => throw new LcndaBadInput('Action inconnue.'),
    };
}

function lemb_api_post(PDO $pdo, string $action, array $d): array
{
    return match ($action) {
        'lemb_add' => (static function () use ($pdo, $d) { $created = []; $id = lemb_insert($pdo, $d, $created); if ($id < 0) { throw new LcndaBadInput('Ce rattachement existe déjà.'); } return ['id' => $id, 'places' => $created]; })(),
        'lemb_add_many' => lemb_add_many($pdo, $d),
        'lemb_delete' => lemb_delete($pdo, $d),
        'lemb_restore' => lemb_restore($pdo, $d),
        'lemb_undo_many' => lemb_undo_many($pdo, $d),
        default => throw new LcndaBadInput('Action inconnue.'),
    };
}
