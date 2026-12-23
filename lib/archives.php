<?php
declare(strict_types=1);
/**
 * 🗜 Compresser en archive (maquette docs/design/compresser-archives.html ; écran assets/js/app-archives.js, moteur
 * assets/js/app-archives-engine.js). Le serveur ne fabrique rien : il dit seulement QUOI mettre dans l'archive, et ce qui doit
 * rester de côté pour « 📤 Partager ». L'archive est faite dans le navigateur.
 *
 * GET api.php?action=arch_items&scope=person|basket|album|investigation|board|source|media&id=…[&ids=1,2,3]
 *   → {title, scope, id, items: [{id, title, filename, kind (image|video|audio|document), size, date, year, persons: [noms],
 *      blocked (0|1), why, masked}], texts: [{kind: source|note, id, title, text, blocked, why}]}
 *   « blocked » = ce qui ne part pas quand on partage : élément 🔒 confidentiel (fiche, événement, et la table element_visibility
 *   de lib/visibilite.php par vis_item_blocked), personne vivante ou peut-être vivante, image masquée — les mêmes règles que le
 *   partage d'un panier (pn_item_blocked, lib/paniers.php), réutilisées telles quelles. « 👤 Moi » garde tout, sauf une image
 *   masquée (son fichier n'est jamais envoyé à la page : lib/visibilite.php).
 * Mode consultation et appareils invités (kiosk_state) : refusé, il n'y a pas de « Compresser ». Lecture seule : rien n'est écrit.
 * « 📂 Garder dans mes documents » passe par les Traitements par lot (lot_begin / lot_item, lib/lots.php : extensions d'archives
 * ajoutées à la liste blanche, avec leurs premiers octets).
 */

require_once __DIR__ . '/paniers.php';

const ARCH_SCOPES = ['person', 'basket', 'album', 'investigation', 'board', 'source', 'media'];
const ARCH_MAX_ITEMS = 5000;

function arch_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): void
{
    if ($action !== 'arch_items') { return; }
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { json_response(['error' => 'Pas de « Compresser » en mode consultation.'], 403); }
    if ($isWrite) { json_response(['error' => 'Cette action se lit en GET.'], 405); }
    try { json_response(arch_items($pdo, (string) ($_GET['scope'] ?? ''), safe_int($_GET['id'] ?? 0), (string) ($_GET['ids'] ?? ''))); }
    catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
}

function arch_has_table(PDO $pdo, string $t): bool
{
    static $m = [];
    if (!isset($m[$t])) { $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]); $m[$t] = (bool) $s->fetchColumn(); }
    return $m[$t];
}

/** pourquoi une fiche ne part pas : confidentielle, ou (peut-être) vivante ; '' si elle part */
function arch_person_why(PDO $pdo, int $pid): string
{
    if (!$pid || !pn_person_blocked($pdo, $pid)) { return ''; }
    $s = $pdo->prepare('SELECT COALESCE(is_private,0) FROM persons WHERE id=?'); $s->execute([$pid]);
    return (int) $s->fetchColumn() === 1 ? 'fiche confidentielle' : 'personne vivante';
}

/** pourquoi un média ne part pas (confidentiel, masqué, une personne vivante ou confidentielle dessus, un événement confidentiel) */
function arch_media_why(PDO $pdo, int $mid, array $masked): string
{
    if (isset($masked[$mid])) { return 'image masquée'; }
    if (function_exists('vis_item_blocked') && vis_item_blocked($pdo, 'media', $mid)) { return 'confidentiel'; }
    if (!pn_item_blocked($pdo, ['kind' => 'media', 'ref_id' => $mid, 'origin' => []])) { return ''; }
    $s = $pdo->prepare("SELECT entity_type, entity_id FROM media_links WHERE media_id=? AND entity_type IN ('person','event') LIMIT 200"); $s->execute([$mid]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $l) {
        if ($l['entity_type'] === 'person' && ($w = arch_person_why($pdo, (int) $l['entity_id'])) !== '') { return $w; }
        if ($l['entity_type'] === 'event' && pn_event_blocked($pdo, (int) $l['entity_id'])) { return 'événement confidentiel ou personne vivante'; }
    }
    return 'confidentiel';
}

/** les noms des personnes reliées à des médias (directement ou par un de leurs événements) : [media_id => [noms]] */
function arch_media_people(PDO $pdo, array $ids): array
{
    if (!$ids) { return []; }
    $in = implode(',', array_map('intval', $ids));
    $rows = $pdo->query("SELECT l.media_id, p.id, TRIM(COALESCE(p.first_name,'') || ' ' || UPPER(COALESCE(p.last_name,''))) AS name
        FROM media_links l JOIN persons p ON p.id = CASE WHEN l.entity_type='person' THEN l.entity_id ELSE (SELECT e.person_id FROM events e WHERE e.id=l.entity_id) END
        WHERE l.media_id IN ($in) AND l.entity_type IN ('person','event')")->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $r) { $n = trim((string) $r['name']); if ($n !== '' && !in_array($n, $out[(int) $r['media_id']] ?? [], true)) { $out[(int) $r['media_id']][] = $n; } }
    return $out;
}

/** des n° de médias → les éléments de l'archive (dans l'ordre donné, sans doublon) */
function arch_media_items(PDO $pdo, array $ids, string $forcedWhy = ''): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids), static fn($x) => $x > 0)));
    $ids = array_slice($ids, 0, ARCH_MAX_ITEMS);
    if (!$ids) { return []; }
    $in = implode(',', $ids);
    $rows = [];
    foreach ($pdo->query("SELECT id, title, document_title, filename, media_type, COALESCE(date_text,'') AS date_text FROM media WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $r) { $rows[(int) $r['id']] = $r; }
    $people = arch_media_people($pdo, $ids);
    $masked = function_exists('vis_masked') ? vis_masked($pdo) : [];
    $out = [];
    foreach ($ids as $id) {
        $r = $rows[$id] ?? null;
        if (!$r) { continue; }
        $file = basename((string) $r['filename']);
        $path = $file !== '' && preg_match('/^[A-Za-z0-9._-]{1,200}$/', $file) ? MEDIA_DIR . '/' . $file : '';
        $size = $path !== '' && is_file($path) ? (int) filesize($path) : 0;
        $type = (string) $r['media_type'];
        $kind = in_array($type, ['image', 'video', 'audio'], true) ? $type : 'document';
        $why = $forcedWhy !== '' ? $forcedWhy : arch_media_why($pdo, $id, $masked);
        preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', (string) $r['date_text'], $y);
        $title = trim((string) ($r['title'] ?: $r['document_title'])) ?: ($file !== '' ? $file : 'Document');
        $out[] = ['id' => $id, 'title' => mb_substr($title, 0, 200), 'filename' => $file, 'kind' => $kind, 'size' => $size, 'missing' => $size === 0 ? 1 : 0,
            'date' => mb_substr((string) $r['date_text'], 0, 60), 'year' => isset($y[1]) ? (int) $y[1] : null, 'persons' => array_slice($people[$id] ?? [], 0, 8),
            'blocked' => $why !== '' ? 1 : 0, 'why' => $why, 'masked' => isset($masked[$id]) ? 1 : 0];
    }
    return $out;
}

/** une source en texte (titre, auteur, publication, adresse, texte) */
function arch_source_text(PDO $pdo, int $sid, string $forcedWhy = ''): ?array
{
    $s = $pdo->prepare('SELECT id, title, author, agency, publication, url, text FROM sources WHERE id=?'); $s->execute([$sid]);
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return null; }
    $lines = array_filter([(string) $r['title'], $r['author'] ? 'Auteur : ' . $r['author'] : '', $r['agency'] ? 'Dépôt : ' . $r['agency'] : '', $r['publication'] ? 'Publication : ' . $r['publication'] : '', $r['url'] ? 'Adresse : ' . $r['url'] : '', $r['text'] ? "\n" . $r['text'] : '']);
    $why = $forcedWhy !== '' ? $forcedWhy : (function_exists('vis_item_blocked') && vis_item_blocked($pdo, 'source', $sid) ? 'confidentiel' : '');
    return ['kind' => 'source', 'id' => (int) $r['id'], 'title' => mb_substr((string) ($r['title'] ?: 'Source'), 0, 200), 'text' => mb_substr(implode("\n", $lines), 0, 200000), 'blocked' => $why !== '' ? 1 : 0, 'why' => $why];
}

function arch_col(PDO $pdo, string $sql, array $args): array
{
    $s = $pdo->prepare($sql); $s->execute($args);
    return array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
}

/** ce qu'il y a à mettre dans l'archive pour un panier, une fiche, un album, une enquête, un tableau, une source, des documents */
function arch_items(PDO $pdo, string $scope, int $id, string $idsCsv): array
{
    if (!in_array($scope, ARCH_SCOPES, true)) { throw new LcndaBadInput('Quoi compresser ?'); }
    if ($scope !== 'media' && $id <= 0) { throw new LcndaBadInput('Élément manquant.'); }
    $title = ''; $mediaIds = []; $texts = []; $forced = ''; $personId = 0;
    if ($scope === 'person') {
        $s = $pdo->prepare("SELECT id, TRIM(COALESCE(first_name,'') || ' ' || UPPER(COALESCE(last_name,''))) AS name, portrait_media_id FROM persons WHERE id=?"); $s->execute([$id]);
        $p = $s->fetch(PDO::FETCH_ASSOC);
        if (!$p) { throw new LcndaBadInput('Fiche introuvable.'); }
        $personId = $id; $title = trim((string) $p['name']) ?: 'Fiche';
        $forced = arch_person_why($pdo, $id); // une fiche vivante ou confidentielle : rien ne part en partage
        $ev = arch_col($pdo, 'SELECT id FROM events WHERE person_id=?', [$id]);
        $fam = arch_col($pdo, 'SELECT id FROM families WHERE partner1_id=? OR partner2_id=?', [$id, $id]);
        if ($fam) { $ev = array_merge($ev, arch_col($pdo, 'SELECT id FROM events WHERE family_id IN (' . implode(',', $fam) . ')', [])); }
        $srcIds = arch_col($pdo, "SELECT DISTINCT source_record_id FROM source_links WHERE (entity_type='person' AND entity_id=?)" . ($ev ? " OR (entity_type='event' AND entity_id IN (" . implode(',', $ev) . '))' : ''), [$id]);
        if ((int) $p['portrait_media_id']) { $mediaIds[] = (int) $p['portrait_media_id']; }
        $mediaIds = array_merge($mediaIds, arch_col($pdo, "SELECT media_id FROM media_links WHERE entity_type='person' AND entity_id=? ORDER BY position", [$id]));
        if ($ev) { $mediaIds = array_merge($mediaIds, arch_col($pdo, "SELECT media_id FROM media_links WHERE entity_type='event' AND entity_id IN (" . implode(',', $ev) . ') ORDER BY position', [])); }
        if ($srcIds) { $mediaIds = array_merge($mediaIds, arch_col($pdo, "SELECT media_id FROM media_links WHERE entity_type='source' AND entity_id IN (" . implode(',', $srcIds) . ') ORDER BY position', [])); }
        foreach ($srcIds as $sid) { if ($t = arch_source_text($pdo, $sid, $forced)) { $texts[] = $t; } }
    } elseif ($scope === 'source') {
        $t = arch_source_text($pdo, $id);
        if (!$t) { throw new LcndaBadInput('Source introuvable.'); }
        $title = $t['title']; $texts[] = $t; $forced = $t['why'];
        $mediaIds = arch_col($pdo, "SELECT media_id FROM media_links WHERE entity_type='source' AND entity_id=? ORDER BY position", [$id]);
    } elseif ($scope === 'album') {
        if (!arch_has_table($pdo, 'photo_albums')) { throw new LcndaBadInput('Album introuvable.'); }
        $s = $pdo->prepare('SELECT title, COALESCE(is_private,0) AS p FROM photo_albums WHERE id=?'); $s->execute([$id]); $a = $s->fetch(PDO::FETCH_ASSOC);
        if (!$a) { throw new LcndaBadInput('Album introuvable.'); }
        $title = (string) $a['title'] ?: 'Album'; $forced = (int) $a['p'] === 1 ? 'album confidentiel' : '';
        $mediaIds = arch_col($pdo, 'SELECT media_id FROM photo_album_items WHERE album_id=? ORDER BY position, id', [$id]);
    } elseif ($scope === 'investigation') {
        $s = $pdo->prepare('SELECT title FROM investigations WHERE id=?'); $s->execute([$id]); $t = $s->fetchColumn();
        if ($t === false) { throw new LcndaBadInput('Enquête introuvable.'); }
        $title = (string) $t ?: 'Enquête';
        $forced = function_exists('vis_item_blocked') && vis_item_blocked($pdo, 'investigation', $id) ? 'enquête confidentielle' : '';
        $mediaIds = arch_has_table($pdo, 'investigation_media') ? arch_col($pdo, 'SELECT media_id FROM investigation_media WHERE investigation_id=? ORDER BY id', [$id]) : [];
    } elseif ($scope === 'board') {
        $s = $pdo->prepare('SELECT title, data_json FROM boards WHERE id=?'); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC);
        if (!$b) { throw new LcndaBadInput('Tableau introuvable.'); }
        $title = (string) $b['title'] ?: 'Tableau';
        $forced = function_exists('vis_item_blocked') && vis_item_blocked($pdo, 'board', $id) ? 'tableau confidentiel' : '';
        $data = json_decode((string) $b['data_json'], true);
        foreach (is_array($data['items'] ?? null) ? $data['items'] : [] as $it) { foreach (['media_id', 'media_id2'] as $k) { if (!empty($it[$k])) { $mediaIds[] = (int) $it[$k]; } } }
    } elseif ($scope === 'basket') {
        $b = pn_basket($pdo, $id);
        $title = (string) ($b['name'] ?? '') ?: 'Panier';
        $s = $pdo->prepare('SELECT kind, ref_id, title, value, data_json, origin_json FROM cx_basket_items WHERE basket_id=? ORDER BY position, id'); $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $r['ref_id'] = (int) $r['ref_id']; $r['origin'] = json_decode((string) $r['origin_json'], true) ?: [];
            if ($r['kind'] === 'media' && $r['ref_id']) { $mediaIds[] = $r['ref_id']; continue; }
            if ($r['kind'] === 'source' && $r['ref_id']) {
                if ($t = arch_source_text($pdo, $r['ref_id'])) { $texts[] = $t; }
                $mediaIds = array_merge($mediaIds, arch_col($pdo, "SELECT media_id FROM media_links WHERE entity_type='source' AND entity_id=?", [$r['ref_id']]));
                continue;
            }
            if ($r['kind'] === 'person' && $r['ref_id']) { $mediaIds = array_merge($mediaIds, arch_col($pdo, "SELECT media_id FROM media_links WHERE entity_type='person' AND entity_id=? ORDER BY position", [$r['ref_id']])); }
            if ($r['kind'] === 'event' && $r['ref_id']) { $mediaIds = array_merge($mediaIds, arch_col($pdo, "SELECT media_id FROM media_links WHERE entity_type='event' AND entity_id=? ORDER BY position", [$r['ref_id']])); }
            $blocked = pn_item_blocked($pdo, $r);
            $texts[] = ['kind' => 'note', 'id' => $r['ref_id'], 'title' => mb_substr((string) $r['title'], 0, 200), 'text' => mb_substr(trim((string) $r['title'] . "\n" . (string) $r['value']), 0, 20000), 'blocked' => $blocked ? 1 : 0, 'why' => $blocked ? 'confidentiel ou personne vivante' : ''];
        }
    } else { // des documents cochés, ou ce que montre un filtre
        $mediaIds = array_slice(array_map('intval', explode(',', $idsCsv)), 0, ARCH_MAX_ITEMS);
        $title = 'Documents';
    }
    $out = ['title' => mb_substr($title, 0, 120), 'scope' => $scope, 'id' => $id, 'person_id' => $personId, 'person_why' => $scope === 'person' ? $forced : '', 'items' => arch_media_items($pdo, $mediaIds, $forced), 'texts' => $texts];
    // 🔒 « Partager » : le nom d'une personne (peut-être) vivante ou confidentielle écrit dans un titre ou un texte → « [nom retiré] » (share_title, share_text)
    require_once __DIR__ . '/noms_caches.php';
    $noms = noms_caches($pdo, vis_guest_hidden_ids($pdo));
    $say = static function (array &$x, string $k) use ($noms): void { $t = noms_retirer((string) $x[$k], $noms, '[nom retiré]'); if ($t !== $x[$k]) { $x['share_' . $k] = $t; } };
    if ($noms) {
        $say($out, 'title');
        foreach (['items', 'texts'] as $l) { foreach ($out[$l] as &$x) { if ($x['blocked']) { continue; } $say($x, 'title'); if (isset($x['text'])) { $say($x, 'text'); } } unset($x); }
    }
    return $out;
}
