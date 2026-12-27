<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📍 Carte de terrain (fonction 35 de docs/design/cartes-separees-qgis.html) : la partie serveur, appelée par lib/telephone_wifi.php.
 * Aucune adresse ni action nouvelle : le téléphone passe par les mêmes portes (terrain.php, electron/lan-gate.js), donc avec la même liste
 * blanche, le même jeton CSRF, le même mot de passe et la même photo réenregistrée sans EXIF.
 *  - Le téléphone ne voit QUE les cartes que le propriétaire a choisi d'envoyer : une image JPEG déjà nettoyée des personnes vivantes et
 *    confidentielles (elle est fabriquée ainsi par l'ordinateur), un nom, un cadre. Jamais les données de la carte.
 *      list?q=carte:      → {maps: [{id, name}]}            list?q=carte:12 → {map: {id, name, w, h, bbox, img}}
 *  - Un relevé = une photo déposée comme d'habitude, avec for = carte:<carte>:<lat>:<lon>:<précision m>:<façon>:<sorte>:<heure>.
 *    La photo va dans « 📥 À trier » ; sa place, dans phone_inbox_points. Rien n'entre dans la carte sans un clic sur l'ordinateur.
 * Tables créées seulement en écriture (POST). Façon : gps | photo | doigt | ecrit. Sorte : TERRAIN_KINDS.
 */
const CT_KINDS = ['tombe', 'croix', 'maison', 'plaque', 'autre'];
const CT_HOWS = ['gps', 'photo', 'doigt', 'ecrit'];
const CT_MAPS_MAX = 12;
const CT_IMG_MAX = 6 * 1024 * 1024;

function ct_schema(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS phone_maps (diagram_id INTEGER PRIMARY KEY, name TEXT NOT NULL DEFAULT '', w INTEGER NOT NULL DEFAULT 0, h INTEGER NOT NULL DEFAULT 0, bbox TEXT NOT NULL DEFAULT '', jpg BLOB, at_ts INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS phone_inbox_points (inbox_id INTEGER PRIMARY KEY, diagram_id INTEGER NOT NULL DEFAULT 0, lat REAL NOT NULL, lon REAL NOT NULL, acc REAL, how TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT '', at_ts INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', device_name TEXT NOT NULL DEFAULT '', done_ts INTEGER NOT NULL DEFAULT 0)");
}

/** list?q=carte:… → la réponse, ou null si ce n'est pas une question de carte */
function ct_phone_list(PDO $pdo, string $q): ?array
{
    if (!preg_match('/^carte:(\d{0,10})$/', $q, $m)) { return null; }
    if (!tw_has_table($pdo, 'phone_maps')) { return ['maps' => []]; }
    if ($m[1] === '') {
        $out = [];
        foreach ($pdo->query('SELECT diagram_id, name FROM phone_maps ORDER BY at_ts DESC, diagram_id LIMIT ' . CT_MAPS_MAX) as $r) { $out[] = ['id' => (int) $r['diagram_id'], 'name' => (string) $r['name']]; }
        return ['maps' => $out];
    }
    $s = $pdo->prepare('SELECT * FROM phone_maps WHERE diagram_id=?'); $s->execute([(int) $m[1]]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return ['map' => null]; }
    return ['map' => ['id' => (int) $r['diagram_id'], 'name' => (string) $r['name'], 'w' => (int) $r['w'], 'h' => (int) $r['h'], 'bbox' => json_decode((string) $r['bbox'], true), 'img' => 'data:image/jpeg;base64,' . base64_encode((string) $r['jpg'])]];
}

/** for = carte:… → la place vérifiée, null si ce n'est pas une carte ; faux ou carte non proposée : refus (sans dire laquelle existe) */
function ct_phone_point(PDO $pdo, string $for): ?array
{
    if (!str_starts_with($for, 'carte:')) { return null; }
    if (!preg_match('/^carte:([1-9]\d{0,9}):(-?\d{1,2}(?:\.\d{1,7})?):(-?\d{1,3}(?:\.\d{1,7})?):(\d{0,6}):([a-z]{3,6}):([a-z]{4,8}):(\d{0,11})$/D', $for, $m)
        || abs((float) $m[2]) > 85 || abs((float) $m[3]) > 180 || !in_array($m[5], CT_HOWS, true) || !in_array($m[6], CT_KINDS, true) || !tw_has_table($pdo, 'phone_maps')) { throw new TwRefuse('carte', 'Carte inconnue sur l’ordinateur.'); }
    $s = $pdo->prepare('SELECT 1 FROM phone_maps WHERE diagram_id=?'); $s->execute([(int) $m[1]]);
    if (!$s->fetchColumn()) { throw new TwRefuse('carte', 'Carte inconnue sur l’ordinateur.'); }
    $s->closeCursor();
    $at = (int) $m[7]; $now = tw_now();
    return ['diagram_id' => (int) $m[1], 'lat' => (float) $m[2], 'lon' => (float) $m[3], 'acc' => $m[4] === '' ? null : (float) $m[4], 'how' => $m[5], 'kind' => $m[6], 'at' => $at > $now - 366 * 86400 && $at <= $now + 86400 ? $at : $now];
}
function ct_phone_keep(PDO $pdo, int $inboxId, array $p, string $note, string $device): void
{
    ct_schema($pdo);
    $pdo->prepare('INSERT OR REPLACE INTO phone_inbox_points(inbox_id, diagram_id, lat, lon, acc, how, kind, at_ts, note, device_name) VALUES(?,?,?,?,?,?,?,?,?,?)')
        ->execute([$inboxId, $p['diagram_id'], $p['lat'], $p['lon'], $p['acc'], $p['how'], $p['kind'], $p['at'], $note, $device]);
}
/** l'envoi est retiré depuis le téléphone, ou la photo effacée pour de bon : sa place aussi (sauf déjà posée sur la carte) */
function ct_forget(PDO $pdo, int $inboxId): void
{
    if (tw_has_table($pdo, 'phone_inbox_points')) { $pdo->prepare('DELETE FROM phone_inbox_points WHERE inbox_id=? AND done_ts=0')->execute([$inboxId]); }
}

/* ═════════ l'ordinateur ═════════ */

/** ce qui attend, et les cartes proposées au téléphone (lecture seule) */
function ct_overview(PDO $pdo): array
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { return ['maps' => [], 'points' => [], 'more' => 0]; }
    $maps = []; $points = [];
    if (tw_has_table($pdo, 'phone_maps')) { foreach ($pdo->query('SELECT diagram_id, name, length(jpg) AS n, at_ts FROM phone_maps ORDER BY at_ts DESC') as $r) { $maps[] = ['id' => (int) $r['diagram_id'], 'name' => (string) $r['name'], 'bytes' => (int) $r['n'], 'at' => date('c', (int) $r['at_ts'])]; } }
    if (tw_has_table($pdo, 'phone_inbox_points')) {
        foreach ($pdo->query("SELECT p.*, i.status, m.name AS map_name FROM phone_inbox_points p LEFT JOIN phone_inbox i ON i.id=p.inbox_id LEFT JOIN phone_maps m ON m.diagram_id=p.diagram_id WHERE p.done_ts=0 AND coalesce(i.status,'')<>'deleted' ORDER BY p.at_ts, p.inbox_id LIMIT 2000") as $r) {
            $points[] = ['id' => (int) $r['inbox_id'], 'map' => (int) $r['diagram_id'], 'map_name' => (string) ($r['map_name'] ?? ''), 'lat' => (float) $r['lat'], 'lon' => (float) $r['lon'], 'acc' => $r['acc'] === null ? null : (float) $r['acc'], 'how' => (string) $r['how'], 'kind' => (string) $r['kind'],
                'at' => date_ici('Y-m-d H:i', (int) $r['at_ts']), 'note' => (string) $r['note'], 'device' => (string) $r['device_name'], 'photo' => $r['status'] === 'box'];
        }
    }
    // au-delà de 2 000 points d'un coup, le reste est compté et annoncé (jamais tu)
    $more = 0;
    if (count($points) >= 2000) { $st = $pdo->query("SELECT count(*) FROM phone_inbox_points p LEFT JOIN phone_inbox i ON i.id=p.inbox_id WHERE p.done_ts=0 AND coalesce(i.status,'')<>'deleted'"); $more = max(0, (int) $st->fetchColumn() - count($points)); $st->closeCursor(); }
    return ['maps' => $maps, 'points' => $points, 'more' => $more];
}
/** op = carte_offre {id, name, bbox, img} | carte_retire {id} | carte_points {ids, done} */
function ct_write(PDO $pdo, string $op, array $d): array
{
    ct_schema($pdo);
    if ($op === 'carte_retire') { $pdo->prepare('DELETE FROM phone_maps WHERE diagram_id=?')->execute([safe_int($d['id'] ?? 0)]); return ['ok' => true]; }
    if ($op === 'carte_points') {
        $s = $pdo->prepare('UPDATE phone_inbox_points SET done_ts=? WHERE inbox_id=?'); $n = 0;
        foreach (tw_ids($d['ids'] ?? []) as $id) { $s->execute([!empty($d['done']) ? tw_now() : 0, $id]); $n += $s->rowCount(); }
        return ['changed' => $n];
    }
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT 1 FROM diagrams WHERE id=?'); $s->execute([$id]); $have = (bool) $s->fetchColumn(); $s->closeCursor();
    if ($id <= 0 || !$have) { throw new LcndaBadInput('Enregistre d’abord la carte.'); }
    $b = array_map(static fn($v) => is_numeric($v) ? (float) $v : NAN, array_values(is_array($d['bbox'] ?? null) ? $d['bbox'] : []));
    if (count($b) !== 4 || array_filter($b, 'is_nan') || !($b[2] > $b[0]) || !($b[3] > $b[1]) || $b[0] < -180 || $b[2] > 180 || $b[1] < -85.06 || $b[3] > 85.06) { throw new LcndaBadInput('Cadre de carte faux.'); }
    $raw = is_string($d['img'] ?? null) && str_starts_with($d['img'], 'data:image/jpeg;base64,') ? base64_decode(substr($d['img'], 23), true) : false;
    if (!is_string($raw) || strlen($raw) > CT_IMG_MAX || !str_starts_with($raw, "\xFF\xD8\xFF")) { throw new LcndaBadInput('Image de la carte illisible.'); }
    $info = @getimagesizefromstring($raw);
    if (!$info || $info[2] !== IMAGETYPE_JPEG || $info[0] < 50 || $info[1] < 50 || $info[0] > 3000 || $info[1] > 3000) { throw new LcndaBadInput('Image de la carte illisible.'); }
    $img = function_exists('imagecreatefromstring') ? @imagecreatefromstring($raw) : false;
    if (!$img instanceof GdImage) { throw new LcndaBadInput('Image de la carte illisible.'); }
    $jpg = ''; foreach ([82, 68, 52] as $q) { $jpg = tw_encode($img, 'jpg', $q); if ($jpg !== '' && strlen($jpg) <= 900000) { break; } }
    if ($jpg === '') { throw new LcndaBadInput('Image de la carte illisible.'); }
    $s = $pdo->prepare('SELECT count(*) FROM phone_maps WHERE diagram_id<>?'); $s->execute([$id]); $n = (int) $s->fetchColumn(); $s->closeCursor();
    if ($n >= CT_MAPS_MAX) { throw new LcndaBadInput(i18n_t('{n} cartes au plus sur le téléphone : retires-en une.', ['n' => CT_MAPS_MAX])); }
    $s = $pdo->prepare('INSERT OR REPLACE INTO phone_maps(diagram_id, name, w, h, bbox, jpg, at_ts) VALUES(?,?,?,?,?,?,?)');
    foreach ([$id, tw_line($d['name'] ?? '', 120) ?: 'Carte', imagesx($img), imagesy($img), json_encode($b)] as $i => $v) { $s->bindValue($i + 1, $v); }
    $s->bindValue(6, $jpg, PDO::PARAM_LOB); $s->bindValue(7, tw_now(), PDO::PARAM_INT); $s->execute();
    return ['ok' => true, 'bytes' => strlen($jpg)];
}
