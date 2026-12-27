<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✨ Trésors — lot 26 (écran : assets/js/heritage-tresors-lot26.js, -lot26b.js, -lot26c.js) : ce que les trésors lisent en plus
 * dans la base, et le carnet qui voyage entre cousins ; rien ne part sur Internet.
 *
 *   GET api.php?action=tresor26&what=godparents → {rows: [{gp, gc, role (parrain|marraine)}]} (🤝 l'arbre des parrains et marraines :
 *       les témoins notés « parrain » ou « marraine » d'une naissance ou d'un baptême, comme les prénoms transmis)
 *   GET what=pets      → {rows: [{id, name, species, sex, birth, death, sire, dam, owners: [numéro de fiche]}]} (🐾 l'arbre de nos animaux)
 *   GET what=languages → {rows: [{person_id, language, certainty}]} (🗣 les langues de la famille, notées sur les fiches)
 *   GET what=museum    → {rows: [{id, title, date_text, year, src, type, persons: [numéros]}]} (🏛 le musée de la famille : les plus
 *       vieux documents et photos datés ; jamais un document encore scellé)
 *   GET what=carnet    → {pages: [{id, uid, author, title, body, color, written_at}]} (📓 le carnet qui voyage entre cousins)
 *   POST action=tresor26_write op=save|delete|restore|import|unimport (le carnet : ajouter ou modifier sa page ; supprimer avec
 *       ↶ Annuler ; fusionner les pages d'un fichier reçu d'un cousin, sans doublon, avec ↶ Annuler)
 *
 * En consultation (et pour un invité du réseau local) : les mêmes règles (tresor_hidden_people) ; le carnet est écrit par les
 * vivants d'aujourd'hui : il ne se montre pas ; aucune écriture (kiosk_guard).
 */

require_once __DIR__ . '/tresors.php';

function t26_has(PDO $pdo, string $table, string $col = ''): bool
{
    static $memo = [];
    $k = $table . '.' . $col;
    if (!isset($memo[$k])) {
        $memo[$k] = $col === '' ? (bool) $pdo->query('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=' . $pdo->quote($table))->fetchColumn()
            : (bool) $pdo->query('SELECT 1 FROM pragma_table_info(' . $pdo->quote($table) . ') WHERE name=' . $pdo->quote($col))->fetchColumn();
    }
    return $memo[$k];
}

/** 🤝 parrains et marraines : les témoins d'une naissance ou d'un baptême notés comme tels */
function t26_godparents(PDO $pdo): array
{
    if (!t26_has($pdo, 'event_witnesses')) { return ['rows' => []]; }
    $hid = tresor_hidden_people($pdo); $rows = []; $seen = [];
    $sql = "SELECT ew.person_id AS gp, e.person_id AS gc, LOWER(TRIM(COALESCE(ew.note,''))) AS note FROM event_witnesses ew JOIN events e ON e.id=ew.event_id JOIN event_types t ON t.id=e.event_type_id
            WHERE e.scope='person' AND e.person_id IS NOT NULL AND ew.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND (ew.note LIKE '%parrain%' OR ew.note LIKE '%marraine%') ORDER BY ew.id LIMIT 20000";
    foreach ($pdo->query($sql) as $r) {
        $gp = (int) $r['gp']; $gc = (int) $r['gc'];
        if ($gp === $gc || isset($hid[$gp]) || isset($hid[$gc]) || isset($seen["$gp-$gc"])) { continue; }
        $seen["$gp-$gc"] = true;
        $rows[] = ['gp' => $gp, 'gc' => $gc, 'role' => str_contains((string) $r['note'], 'marraine') ? 'marraine' : 'parrain'];
    }
    return ['rows' => $rows];
}

/** 🐾 les animaux de la famille : nom, espèce, dates, parents, et les fiches de leurs maîtres */
function t26_pets(PDO $pdo): array
{
    if (!t26_has($pdo, 'pets')) { return ['rows' => []]; }
    $hid = tresor_hidden_people($pdo); $owners = [];
    if (t26_has($pdo, 'pet_people')) { foreach ($pdo->query('SELECT pet_id, person_id FROM pet_people') as $r) { if (!isset($hid[(int) $r['person_id']])) { $owners[(int) $r['pet_id']][] = (int) $r['person_id']; } } }
    $rows = []; $y = static fn($s) => preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', (string) $s, $m) ? (int) $m[1] : null;
    foreach ($pdo->query('SELECT id, data_json, sire_id, dam_id FROM pets ORDER BY id LIMIT 3000') as $r) {
        $d = json_decode((string) $r['data_json'], true) ?: [];
        $name = mb_substr(trim((string) ($d['call_name'] ?? '') ?: (string) ($d['name'] ?? '')), 0, 80); if ($name === '') { continue; }
        foreach ($d['owners'] ?? [] as $o) { $pid = (int) ($o['person_id'] ?? 0); if ($pid > 0 && !isset($hid[$pid])) { $owners[(int) $r['id']][] = $pid; } }
        $rows[] = ['id' => (int) $r['id'], 'name' => $name, 'species' => mb_substr((string) ($d['species'] ?? ''), 0, 30), 'breed' => mb_substr((string) ($d['breed'] ?? ''), 0, 80), 'sex' => (string) ($d['sex'] ?? ''),
            'birth' => $y($d['birth_date'] ?? ''), 'death' => $y($d['death_date'] ?? ''), 'sire' => $r['sire_id'] !== null ? (int) $r['sire_id'] : null, 'dam' => $r['dam_id'] !== null ? (int) $r['dam_id'] : null,
            'owners' => array_values(array_unique($owners[(int) $r['id']] ?? []))];
    }
    return ['rows' => $rows];
}

/** 🗣 les langues parlées notées sur les fiches */
function t26_languages(PDO $pdo): array
{
    if (!t26_has($pdo, 'person_languages')) { return ['rows' => []]; }
    $hid = tresor_hidden_people($pdo); $rows = [];
    foreach ($pdo->query('SELECT person_id, language, certainty FROM person_languages ORDER BY id LIMIT 20000') as $r) {
        if (isset($hid[(int) $r['person_id']]) || trim((string) $r['language']) === '') { continue; }
        $rows[] = ['person_id' => (int) $r['person_id'], 'language' => mb_substr(trim((string) $r['language']), 0, 60), 'certainty' => (string) $r['certainty']];
    }
    return ['rows' => $rows];
}

/** 🏛 les plus vieux documents et photos datés (le client retire encore tout ce qui touche une fiche qu'on ne montre pas) */
function t26_museum(PDO $pdo): array
{
    $hid = tresor_hidden_people($pdo); $links = []; $rows = [];
    if (t26_has($pdo, 'media_links')) { foreach ($pdo->query("SELECT media_id, entity_id FROM media_links WHERE entity_type='person'") as $l) { $links[(int) $l['media_id']][] = (int) $l['entity_id']; } }
    $ids = function_exists('sealed_letter_media_ids') ? array_keys(sealed_letter_media_ids($pdo)) : []; // une lettre encore scellée : jamais, même hors consultation
    $sealed = $ids ? ' AND m.id NOT IN (' . implode(',', array_map('intval', $ids)) . ')' : '';
    $all = [];
    foreach ($pdo->query("SELECT m.id, m.title, m.description, m.date_text, m.media_type, m.filename, m.thumbnail FROM media m WHERE COALESCE(m.filename,'')<>'' AND COALESCE(m.date_text,'')<>''" . $sealed . ' LIMIT 20000') as $m) {
        if (!preg_match('/\b(1[0-9]{3})\b/', (string) $m['date_text'], $y)) { continue; }
        $ps = $links[(int) $m['id']] ?? []; foreach ($ps as $pid) { if (isset($hid[$pid])) { continue 2; } }
        $img = preg_match('/\.(jpe?g|png|webp|gif)$/i', (string) ($m['thumbnail'] ?: $m['filename']));
        $all[] = ['id' => (int) $m['id'], 'title' => mb_substr(trim((string) $m['title']) ?: 'Document', 0, 120), 'about' => mb_substr(trim((string) $m['description']), 0, 300), 'date_text' => mb_substr((string) $m['date_text'], 0, 60),
            'year' => (int) $y[1], 'type' => (string) $m['media_type'], 'src' => $img ? 'media/' . rawurlencode((string) ($m['thumbnail'] ?: $m['filename'])) : '', 'persons' => $ps];
    }
    usort($all, static fn($a, $b) => $a['year'] <=> $b['year'] ?: $a['id'] <=> $b['id']);
    return ['rows' => array_slice($all, 0, 60)];
}

/* ═════════ 📓 Le carnet qui voyage entre cousins ═════════ */
function t26_carnet_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    if (tresor_kiosk()) { $done = true; return; } // aucune écriture en consultation
    $pdo->exec("CREATE TABLE IF NOT EXISTS tresor_carnet_cousins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL UNIQUE,
        author TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '',
        written_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $done = true;
}

function t26_carnet(PDO $pdo): array
{
    if (tresor_kiosk()) { return ['pages' => []]; } // écrit par les vivants d'aujourd'hui : pas en consultation
    t26_carnet_ensure($pdo);
    $out = [];
    foreach ($pdo->query('SELECT id, uid, author, title, body, color, written_at FROM tresor_carnet_cousins ORDER BY written_at, id') as $r) { $r['id'] = (int) $r['id']; $out[] = $r; }
    return ['pages' => $out];
}

/** une page propre (ce qui vient d'un fichier reçu est vérifié comme ce qui est tapé) */
function t26_page_clean(array $p): array
{
    $uid = (string) ($p['uid'] ?? ''); if (!preg_match('/^[a-z0-9-]{8,64}$/', $uid)) { $uid = bin2hex(random_bytes(10)); }
    $color = (string) ($p['color'] ?? ''); if (!preg_match('/^#[0-9a-fA-F]{6}$/', $color)) { $color = '#2a7de1'; }
    $at = (string) ($p['written_at'] ?? ''); if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $at)) { $at = date_ici('Y-m-d'); }
    $s = static fn($k, $n) => mb_substr(trim(str_replace("\0", '', (string) (is_scalar($p[$k] ?? null) ? $p[$k] : ''))), 0, $n);
    return ['uid' => $uid, 'author' => $s('author', 80), 'title' => $s('title', 120), 'body' => $s('body', 6000), 'color' => $color, 'written_at' => $at];
}

function t26_carnet_save(PDO $pdo, array $payload): array
{
    t26_carnet_ensure($pdo);
    $p = t26_page_clean(is_array($payload['page'] ?? null) ? $payload['page'] : []);
    if ($p['author'] === '' || $p['body'] === '') { throw new LcndaBadInput('Écris ton nom et ta page.'); }
    $id = (int) ($payload['page']['id'] ?? 0);
    if ($id > 0) {
        $pdo->prepare('UPDATE tresor_carnet_cousins SET author=?, title=?, body=?, color=? WHERE id=?')->execute([$p['author'], $p['title'], $p['body'], $p['color'], $id]);
        return ['ok' => true, 'id' => $id];
    }
    $pdo->prepare('INSERT INTO tresor_carnet_cousins(uid, author, title, body, color, written_at) VALUES(?,?,?,?,?,?)')->execute(array_values($p));
    return ['ok' => true, 'id' => (int) $pdo->lastInsertId()];
}

/** fusionner les pages d'un carnet reçu : les pages déjà là (même uid) ne sont pas doublées ; rend les nouvelles (pour ↶ Annuler) */
function t26_carnet_import(PDO $pdo, array $payload): array
{
    t26_carnet_ensure($pdo);
    $pages = is_array($payload['pages'] ?? null) ? array_slice($payload['pages'], 0, 500) : [];
    $ins = $pdo->prepare('INSERT OR IGNORE INTO tresor_carnet_cousins(uid, author, title, body, color, written_at) VALUES(?,?,?,?,?,?)'); $ids = []; $same = 0;
    $pdo->beginTransaction();
    try {
        foreach ($pages as $raw) {
            if (!is_array($raw)) { continue; }
            $p = t26_page_clean($raw); if ($p['author'] === '' || $p['body'] === '') { continue; }
            $ins->execute(array_values($p));
            if ($ins->rowCount()) { $ids[] = (int) $pdo->lastInsertId(); } else { $same++; }
        }
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }
    return ['ok' => true, 'added' => count($ids), 'same' => $same, 'ids' => $ids];
}

function tresor26_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor26') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'godparents' => t26_godparents($pdo), 'pets' => t26_pets($pdo), 'languages' => t26_languages($pdo), 'museum' => t26_museum($pdo), 'carnet' => t26_carnet($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        if ($isWrite && $action === 'tresor26_write') {
            $op = (string) ($payload['op'] ?? '');
            if ($op === 'save') { json_response(t26_carnet_save($pdo, $payload)); }
            if ($op === 'import') { json_response(t26_carnet_import($pdo, $payload)); }
            if ($op === 'delete' || $op === 'unimport') {
                t26_carnet_ensure($pdo);
                $ids = $op === 'delete' ? [(int) ($payload['id'] ?? 0)] : array_slice(array_map('intval', is_array($payload['ids'] ?? null) ? $payload['ids'] : []), 0, 500);
                $ids = array_values(array_filter($ids, static fn($i) => $i > 0)); if (!$ids) { throw new LcndaBadInput('Page introuvable.'); }
                $undo = $op === 'delete' ? tresor_trash_keep($pdo, 'carnet', [['tresor_carnet_cousins', 'id', $ids[0]]]) : ''; // ↶ d'une fusion : ces pages repartent, simplement
                $pdo->prepare('DELETE FROM tresor_carnet_cousins WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')')->execute($ids);
                json_response(['ok' => true] + ($undo !== '' ? ['undo' => $undo] : []));
            }
            if ($op === 'restore') { t26_carnet_ensure($pdo); json_response(tresor_trash_restore($pdo, (string) ($payload['undo'] ?? ''))); }
            throw new LcndaBadInput('Opération inconnue.');
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
