<?php
declare(strict_types=1);

/**
 * 🏛 « Quel bureau pour quelle commune ? » (routes bur_…). Écran : assets/js/heritage-bureaux.js ; calculs : assets/js/app-bureaux-core.js ;
 * essai : tests/test-bureaux.js.
 *  - GET bur_list {root} : les bureaux, les communes, les lieux de l'arbre et ses ancêtres décédés (lecture : ne crée rien) ;
 *  - POST bur_write {op: save|delete|link|unlink|import|revert} : rend {before, made} ; op revert les remet (↶ Annuler).
 * Deux tables, créées au premier enregistrement. En consultation : lecture seule ; rien d'une personne vivante ou confidentielle.
 */

const BUR_KINDS = ['enr', 'jp', 'hyp', 'rec'];
const BUR_OFFICE = ['kind' => 8, 'name' => 120, 'alias' => 120, 'dep' => 4, 'ins' => 5, 'cote' => 120, 'service' => 160, 'address' => 240, 'url' => 500, 'note' => 1000, 'color' => 7];
const BUR_TOWN = ['kind' => 8, 'commune' => 120, 'ins' => 5, 'dep' => 4, 'source' => 12];

function bur_guest(): bool { return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null); }
function bur_table(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS bureau_offices (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, name TEXT NOT NULL, alias TEXT DEFAULT '', dep TEXT DEFAULT '', ins TEXT DEFAULT '', lat REAL, lon REAL, y1 INTEGER DEFAULT 0, y2 INTEGER DEFAULT 0, cote TEXT DEFAULT '', service TEXT DEFAULT '', address TEXT DEFAULT '', url TEXT DEFAULT '', note TEXT DEFAULT '', color TEXT DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS bureau_communes (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, bureau_id INTEGER NOT NULL REFERENCES bureau_offices(id) ON DELETE CASCADE, commune TEXT NOT NULL, ins TEXT DEFAULT '', dep TEXT DEFAULT '', lat REAL, lon REAL, y1 INTEGER DEFAULT 0, y2 INTEGER DEFAULT 0, source TEXT DEFAULT 'moi')");
}
/** une ligne remise au propre : textes bornés, années 1500-2100, position */
function bur_clean(array $in, array $texts): array
{
    $o = [];
    foreach ($texts as $k => $max) { $o[$k] = mb_substr(trim(is_scalar($in[$k] ?? '') ? (string) ($in[$k] ?? '') : ''), 0, $max); }
    foreach (['y1', 'y2'] as $k) { $v = safe_int($in[$k] ?? 0); $o[$k] = $v >= 1500 && $v <= 2100 ? $v : 0; }
    foreach (['lat' => 90, 'lon' => 180] as $k => $m) { $v = $in[$k] ?? null; $o[$k] = is_numeric($v) && abs((float) $v) <= $m ? (float) $v : null; }
    if (!in_array($o['kind'], BUR_KINDS, true)) { throw new LcndaBadInput('Choisis la sorte de bureau.'); }
    if (isset($o['url']) && !preg_match('~^https?://~i', $o['url'])) { $o['url'] = ''; }
    if (isset($o['color']) && !preg_match('~^#[0-9a-fA-F]{6}$~', $o['color'])) { $o['color'] = ''; }
    return $o;
}
function bur_insert(PDO $pdo, string $table, array $row): int
{
    $cols = array_keys($row);
    $pdo->prepare("INSERT OR REPLACE INTO $table(" . implode(',', $cols) . ') VALUES(' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($row));
    return (int) $pdo->lastInsertId();
}
function bur_row(PDO $pdo, string $table, int $id): ?array
{
    $s = $pdo->prepare("SELECT * FROM $table WHERE id=?"); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); return $r ?: null;
}

function bur_list(PDO $pdo, array $q): array
{
    $has = db_table_exists($pdo, 'bureau_offices') && db_table_exists($pdo, 'bureau_communes');
    $offices = $has ? $pdo->query('SELECT * FROM bureau_offices ORDER BY name LIMIT 5000')->fetchAll(PDO::FETCH_ASSOC) : [];
    $communes = $has ? $pdo->query('SELECT * FROM bureau_communes ORDER BY commune, y1 LIMIT 50000')->fetchAll(PDO::FETCH_ASSOC) : [];
    // les morts de l'arbre, avec leur commune de décès (sinon de naissance) ; les ancêtres de la personne de départ d'abord
    require_once __DIR__ . '/diagram_genea.php'; if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
    $hid = bur_guest() ? dgn_hidden($pdo) : [];
    $root = safe_int($q['root'] ?? 0); $anc = [];
    if ($root) { $L = dgn_links($pdo); $todo = [$root]; while ($todo && count($anc) < 5000) { $x = array_pop($todo); foreach ($L['parents'][$x] ?? [] as $p) { if (!isset($anc[$p])) { $anc[$p] = true; $todo[] = $p; } } } }
    $sql = "SELECT e.person_id AS id, t.gedcom_tag AS tag, e.year, e.place_id, p.first_name, p.last_name FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN persons p ON p.id=e.person_id
        WHERE t.gedcom_tag IN ('DEAT','BURI') ORDER BY CASE t.gedcom_tag WHEN 'DEAT' THEN 0 ELSE 1 END, e.id LIMIT 60000";
    $people = []; $want = [];
    foreach ($pdo->query($sql) as $r) {
        $id = (int) $r['id']; if (isset($people[$id]) || isset($hid[$id]) || ($anc && !isset($anc[$id])) || !$r['place_id']) { continue; }
        $people[$id] = ['id' => $id, 'name' => trim($r['first_name'] . ' ' . $r['last_name']), 'y' => (int) $r['year'], 'place' => (int) $r['place_id']]; $want[(int) $r['place_id']] = true;
        if (count($people) >= 3000) { break; }
    }
    $places = [];
    foreach ($pdo->query('SELECT * FROM places ORDER BY name LIMIT 20000') as $r) {
        $id = (int) $r['id'];
        $places[$id] = ['id' => $id, 'name' => trim(explode(',', (string) $r['name'])[0]), 'ins' => (string) ($r['admin4_code'] ?? ''), 'dep' => (string) ($r['admin2_code'] ?? ''), 'county' => (string) ($r['county'] ?? ''), 'lat' => $r['latitude'], 'lon' => $r['longitude']];
    }
    return ['offices' => $offices, 'communes' => $communes, 'places' => (object) $places, 'people' => array_values($people), 'ancestors' => $anc ? 1 : 0];
}

function bur_write(PDO $pdo, array $d): array
{
    bur_table($pdo); $op = (string) ($d['op'] ?? '');
    $before = ['offices' => [], 'communes' => []]; $made = ['offices' => [], 'communes' => []];
    $own = !$pdo->inTransaction(); if ($own) { $pdo->beginTransaction(); }
    try {
        if ($op === 'save') {
            $o = bur_clean((array) ($d['office'] ?? []), BUR_OFFICE); if ($o['name'] === '') { throw new LcndaBadInput('Écris le nom du bureau.'); }
            $id = safe_int($d['office']['id'] ?? 0); $was = $id ? bur_row($pdo, 'bureau_offices', $id) : null;
            if ($was) { $before['offices'][] = $was; $o = ['id' => $id] + $o; $cols = array_keys($o); $pdo->prepare('UPDATE bureau_offices SET ' . implode(',', array_map(static fn($c) => "$c=?", array_slice($cols, 1))) . ' WHERE id=?')->execute([...array_slice(array_values($o), 1), $id]); }
            else { $id = bur_insert($pdo, 'bureau_offices', $o); $made['offices'][] = $id; }
        } elseif ($op === 'delete') {
            $id = safe_int($d['id'] ?? 0); $was = bur_row($pdo, 'bureau_offices', $id); if (!$was) { throw new LcndaBadInput('Ce bureau n’existe plus.'); }
            $before['offices'][] = $was; $s = $pdo->prepare('SELECT * FROM bureau_communes WHERE bureau_id=?'); $s->execute([$id]); $before['communes'] = $s->fetchAll(PDO::FETCH_ASSOC);
            $pdo->prepare('DELETE FROM bureau_communes WHERE bureau_id=?')->execute([$id]); $pdo->prepare('DELETE FROM bureau_offices WHERE id=?')->execute([$id]);
        } elseif ($op === 'link') {
            foreach (array_slice((array) ($d['links'] ?? []), 0, 500) as $x) {
                $bid = safe_int($x['bureau_id'] ?? 0); $of = bur_row($pdo, 'bureau_offices', $bid);
                if (!$of) { throw new LcndaBadInput('Il faut la commune et le bureau.'); }
                $l = bur_clean(['kind' => $of['kind']] + (array) $x, BUR_TOWN); if ($l['commune'] === '') { throw new LcndaBadInput('Il faut la commune et le bureau.'); }
                $l['bureau_id'] = $bid; $id = safe_int($x['id'] ?? 0); $was = $id ? bur_row($pdo, 'bureau_communes', $id) : null;
                if ($was) { $before['communes'][] = $was; bur_insert($pdo, 'bureau_communes', ['id' => $id] + $l); }
                else {
                    $s = $pdo->prepare('SELECT id FROM bureau_communes WHERE bureau_id=? AND commune=? AND ins=? AND y1=CAST(? AS INTEGER) AND y2=CAST(? AS INTEGER)'); $s->execute([$bid, $l['commune'], $l['ins'], $l['y1'], $l['y2']]);
                    if (!$s->fetchColumn()) { $made['communes'][] = bur_insert($pdo, 'bureau_communes', $l); } $s->closeCursor();
                }
            }
        } elseif ($op === 'unlink') {
            $id = safe_int($d['id'] ?? 0); $was = bur_row($pdo, 'bureau_communes', $id); if ($was) { $before['communes'][] = $was; $pdo->prepare('DELETE FROM bureau_communes WHERE id=?')->execute([$id]); }
        } elseif ($op === 'import') {
            $known = [];
            foreach ($pdo->query('SELECT id, kind, name, dep FROM bureau_offices') as $r) { $known[$r['kind'] . '|' . mb_strtolower((string) $r['name']) . '|' . $r['dep']] = (int) $r['id']; }
            foreach (array_slice((array) ($d['items'] ?? []), 0, 3000) as $x) {
                if (!is_array($x)) { continue; }
                $o = bur_clean(['kind' => $x['kind'] ?? ''] + (array) ($x['office'] ?? []), BUR_OFFICE); if ($o['name'] === '') { continue; }
                $key = $o['kind'] . '|' . mb_strtolower($o['name']) . '|' . $o['dep'];
                if (!isset($known[$key])) { $known[$key] = bur_insert($pdo, 'bureau_offices', $o); $made['offices'][] = $known[$key]; }
                if (!is_array($x['commune'] ?? null)) { continue; }
                $l = bur_clean(['kind' => $o['kind'], 'commune' => $x['commune']['name'] ?? '', 'ins' => $x['commune']['ins'] ?? '', 'dep' => $x['commune']['dep'] ?? '', 'source' => 'fichier', 'y1' => $x['y1'] ?? 0, 'y2' => $x['y2'] ?? 0], BUR_TOWN); if ($l['commune'] === '') { continue; }
                $l['bureau_id'] = $known[$key];
                $s = $pdo->prepare('SELECT id FROM bureau_communes WHERE bureau_id=? AND commune=? AND y1=CAST(? AS INTEGER) AND y2=CAST(? AS INTEGER)'); $s->execute([$l['bureau_id'], $l['commune'], $l['y1'], $l['y2']]);
                if (!$s->fetchColumn()) { $made['communes'][] = bur_insert($pdo, 'bureau_communes', $l); } $s->closeCursor();
            }
        } elseif ($op === 'revert') {
            foreach (['communes' => 'bureau_communes', 'offices' => 'bureau_offices'] as $k => $t) {
                foreach (array_slice((array) ($d['made'][$k] ?? []), 0, 5000) as $id) { $pdo->prepare("DELETE FROM $t WHERE id=?")->execute([safe_int($id)]); }
            }
            foreach (array_slice((array) ($d['before']['offices'] ?? []), 0, 100) as $r) { $o = bur_clean((array) $r, BUR_OFFICE); $id = safe_int($r['id'] ?? 0); if (!$id) { continue; }
                if (bur_row($pdo, 'bureau_offices', $id)) { $pdo->prepare('UPDATE bureau_offices SET ' . implode(',', array_map(static fn($c) => "$c=?", array_keys($o))) . ' WHERE id=?')->execute([...array_values($o), $id]); } else { bur_insert($pdo, 'bureau_offices', ['id' => $id] + $o); } }
            foreach (array_slice((array) ($d['before']['communes'] ?? []), 0, 5000) as $r) { $l = bur_clean((array) $r, BUR_TOWN); $id = safe_int($r['id'] ?? 0); $bid = safe_int($r['bureau_id'] ?? 0); if ($id && bur_row($pdo, 'bureau_offices', $bid)) { bur_insert($pdo, 'bureau_communes', ['id' => $id, 'bureau_id' => $bid] + $l); } }
        } else { throw new LcndaBadInput('Demande inconnue.'); }
        if ($own) { $pdo->commit(); }
    } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['before' => $before, 'made' => $made];
}

function bur_dispatch(PDO $pdo, string $action, bool $isWrite, array $d): never
{
    try {
        if ($isWrite && bur_guest()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
        json_response(match (true) {
            !$isWrite && $action === 'bur_list' => bur_list($pdo, $_GET),
            $isWrite && $action === 'bur_write' => bur_write($pdo, $d),
            default => throw new LcndaBadInput('Demande inconnue.'),
        });
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 400); }
}
