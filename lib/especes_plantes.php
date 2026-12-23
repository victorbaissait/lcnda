<?php
declare(strict_types=1);

/**
 * 🌱 Plantes de la famille : une plante (une espèce ou une variété : son numéro Wikidata, son nom) reliée à une personne, à un lieu,
 * à une maison de famille (🏠 Maisons) et/ou à un jardin (texte libre : « le potager de la Borie »), avec depuis quand et une note.
 * Ex. le tilleul planté à la naissance d'un enfant, le rosier de la grand-mère, la vigne du grand-père, les pommiers du verger.
 * Écran : assets/js/heritage-especes-animales.js (fenêtre « 🌱 Plantes » → « Relier », onglet « Plantes de la famille »,
 * bloc « 🌱 Plantes » de la fiche d'une personne). Rien ne part sur Internet : c'est la base de la famille.
 *
 * Table plant_links (créée à la demande par esp_plants_ensure, pas de migration numérotée).
 *  - GET  esp_plants[&person_id=|&place_id=|&house_id=] → {rows:[{id, qid, label, la, person_id, person_name, place_id, place_name, house_id, house_name, garden, since, note}]}
 *  - POST esp_plant_save {id?, qid, label, la, person_id, place_id, house_id, garden, since, note} → {ok, row, before} (↶ : esp_plant_delete, ou le même appel avec « before »)
 *  - POST esp_plant_delete {id} → {ok, row} (↶ : esp_plant_restore {row})
 *  - POST esp_plant_restore {row} → {ok, row}
 */

function esp_plants_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    if (db_read_request_shadow($pdo, ['plant_links'], __FUNCTION__)) { return; } // 🔒 une lecture (GET) ne crée rien : tables temporaires vides
    // d'abord une simple lecture (écrire pendant la lecture d'une fiche ferait « base verrouillée »)
    if ((int) $pdo->query("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='plant_links'")->fetchColumn() === 1) { $done = true; return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS plant_links (id INTEGER PRIMARY KEY AUTOINCREMENT, qid TEXT NOT NULL DEFAULT '', label TEXT NOT NULL DEFAULT '', la TEXT NOT NULL DEFAULT '',
        person_id INTEGER, place_id INTEGER, house_id INTEGER, garden TEXT NOT NULL DEFAULT '', since TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_plant_links_person ON plant_links(person_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_plant_links_place ON plant_links(place_id)');
    $done = true;
}

function esp_plant_text(mixed $v, int $n): string { return mb_substr(trim((string) (is_scalar($v) ? $v : '')), 0, $n); }
function esp_plant_id(mixed $v): ?int { $n = (int) (is_scalar($v) ? $v : 0); return $n > 0 ? $n : null; }

function esp_plants(PDO $pdo, array $q): array
{
    esp_plants_ensure($pdo);
    $where = []; $args = [];
    foreach (['person_id' => 'l.person_id', 'place_id' => 'l.place_id', 'house_id' => 'l.house_id'] as $k => $col) {
        if (($id = esp_plant_id($q[$k] ?? null)) !== null) { $where[] = "$col = ?"; $args[] = $id; }
    }
    $hasHouses = (int) $pdo->query("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='houses'")->fetchColumn() === 1;
    $sql = "SELECT l.*, TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) AS person_name, pl.name AS place_name"
        . ($hasHouses ? ', h.name AS house_name' : ", '' AS house_name")
        . ' FROM plant_links l LEFT JOIN persons p ON p.id = l.person_id LEFT JOIN places pl ON pl.id = l.place_id'
        . ($hasHouses ? ' LEFT JOIN houses h ON h.id = l.house_id' : '')
        . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . ' ORDER BY l.label COLLATE NOCASE, l.id LIMIT 2000';
    $s = $pdo->prepare($sql); $s->execute($args);
    $rows = array_map('esp_plant_row', $s->fetchAll(PDO::FETCH_ASSOC));
    return ['ok' => true, 'rows' => $rows];
}
function esp_plant_row(array $r): array
{
    return ['id' => (int) $r['id'], 'qid' => (string) $r['qid'], 'label' => (string) $r['label'], 'la' => (string) $r['la'],
        'person_id' => $r['person_id'] !== null ? (int) $r['person_id'] : null, 'person_name' => trim((string) ($r['person_name'] ?? '')),
        'place_id' => $r['place_id'] !== null ? (int) $r['place_id'] : null, 'place_name' => (string) ($r['place_name'] ?? ''),
        'house_id' => $r['house_id'] !== null ? (int) $r['house_id'] : null, 'house_name' => (string) ($r['house_name'] ?? ''),
        'garden' => (string) $r['garden'], 'since' => (string) $r['since'], 'note' => (string) $r['note']];
}
function esp_plant_get(PDO $pdo, int $id): ?array
{
    $r = esp_plants($pdo, []);
    foreach ($r['rows'] as $x) { if ($x['id'] === $id) { return $x; } }
    return null;
}

function esp_plant_save(PDO $pdo, array $d): array
{
    esp_plants_ensure($pdo);
    $qid = esp_qid($d['qid'] ?? '');
    $label = esp_plant_text($d['label'] ?? '', 200);
    if ($qid === '' && $label === '') { throw new LcndaBadInput('Plante inconnue.'); }
    $f = ['qid' => $qid, 'label' => $label, 'la' => esp_plant_text($d['la'] ?? '', 200), 'person_id' => esp_plant_id($d['person_id'] ?? null),
        'place_id' => esp_plant_id($d['place_id'] ?? null), 'house_id' => esp_plant_id($d['house_id'] ?? null), 'garden' => esp_plant_text($d['garden'] ?? '', 300),
        'since' => esp_plant_text($d['since'] ?? '', 60), 'note' => esp_plant_text($d['note'] ?? '', 2000)];
    if ($f['person_id'] === null && $f['place_id'] === null && $f['house_id'] === null && $f['garden'] === '') { throw new LcndaBadInput('Choisis une personne, un lieu, une maison ou un jardin.'); }
    foreach (['person_id' => 'persons', 'place_id' => 'places'] as $k => $t) {
        if ($f[$k] !== null) { $s = $pdo->prepare("SELECT 1 FROM $t WHERE id=?"); $s->execute([$f[$k]]); if (!$s->fetchColumn()) { throw new LcndaBadInput($k === 'person_id' ? 'Personne introuvable.' : 'Lieu introuvable.'); } }
    }
    $id = esp_plant_id($d['id'] ?? null);
    $before = null;
    if ($id !== null) {
        $before = esp_plant_get($pdo, $id);
        if (!$before) { throw new LcndaBadInput('Lien introuvable.'); }
        $pdo->prepare('UPDATE plant_links SET qid=?, label=?, la=?, person_id=?, place_id=?, house_id=?, garden=?, since=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
            ->execute([...array_values($f), $id]);
    } else {
        $pdo->prepare('INSERT INTO plant_links (qid, label, la, person_id, place_id, house_id, garden, since, note) VALUES (?,?,?,?,?,?,?,?,?)')->execute(array_values($f));
        $id = (int) $pdo->lastInsertId();
    }
    if (function_exists('log_change')) { log_change($pdo, 'meta', 0, 'update', 'Plante de la famille : ' . ($label ?: $qid)); }
    return ['ok' => true, 'row' => esp_plant_get($pdo, $id), 'before' => $before];
}

function esp_plant_delete(PDO $pdo, array $d): array
{
    esp_plants_ensure($pdo);
    $id = esp_plant_id($d['id'] ?? null);
    $row = $id !== null ? esp_plant_get($pdo, $id) : null;
    if (!$row) { throw new LcndaBadInput('Lien introuvable.'); }
    $pdo->prepare('DELETE FROM plant_links WHERE id=?')->execute([$id]);
    if (function_exists('log_change')) { log_change($pdo, 'meta', 0, 'delete', 'Plante de la famille retirée : ' . ($row['label'] ?: $row['qid'])); }
    return ['ok' => true, 'row' => $row];
}

/** ↶ Annuler un retrait : la même ligne, avec son numéro */
function esp_plant_restore(PDO $pdo, array $d): array
{
    esp_plants_ensure($pdo);
    $r = is_array($d['row'] ?? null) ? $d['row'] : [];
    $id = esp_plant_id($r['id'] ?? null);
    if ($id === null) { throw new LcndaBadInput('Rien à remettre.'); }
    $s = $pdo->prepare('SELECT 1 FROM plant_links WHERE id=?'); $s->execute([$id]);
    if ($s->fetchColumn()) { throw new LcndaBadInput('Ce lien existe déjà.'); }
    $pdo->prepare('INSERT INTO plant_links (id, qid, label, la, person_id, place_id, house_id, garden, since, note) VALUES (?,?,?,?,?,?,?,?,?,?)')
        ->execute([$id, esp_qid($r['qid'] ?? ''), esp_plant_text($r['label'] ?? '', 200), esp_plant_text($r['la'] ?? '', 200), esp_plant_id($r['person_id'] ?? null),
            esp_plant_id($r['place_id'] ?? null), esp_plant_id($r['house_id'] ?? null), esp_plant_text($r['garden'] ?? '', 300), esp_plant_text($r['since'] ?? '', 60), esp_plant_text($r['note'] ?? '', 2000)]);
    return ['ok' => true, 'row' => esp_plant_get($pdo, $id)];
}
