<?php
declare(strict_types=1);

/**
 * ✨ Trésors — lot 27, 2e moitié (écran : assets/js/heritage-tresors-lot27c.js et -lot27d.js) : ce que ces trésors lisent en plus
 * dans la base, et ce qu'ils gardent ; rien ne part sur Internet.
 *
 *   GET api.php?action=tresor27b&what=facts&person_id=N → {events: [{tag, label, year, date, place, what, sources: [{title, url}]}]}
 *       (📄 le CV de l'ancêtre, 🎙 l'interview imaginaire : les faits de la fiche, avec leurs sources ; jamais une fiche vivante ou
 *       confidentielle, jamais un événement confidentiel)
 *   GET what=graves → {rows: [{id, cemetery, city, country, plan, state, exists, notes, photo, persons: [numéros]}]} (🪦 le carnet de
 *       visite au cimetière : les sépultures déjà notées dans le module Cimetière)
 *   GET what=skills → {rows: [{id, skill, from_id, from_text, to_id, to_text, year, note}]} (🧶 la chaîne des savoir-faire)
 *   GET what=visits → {rows: [{id, grave_key, flowered, photo, note}]} (🪦 « fleuri le… », la photo prise : écrit par la famille
 *       d'aujourd'hui, donc jamais en consultation)
 *   GET what=mystery → {rows: [{object_id, title, kind, src, owners: [numéros], holder_text}]} (🔍 les objets mystère : les photos
 *       des objets de famille ; jamais un média d'une lettre encore scellée)
 *   POST action=tresor27b_write op=skill_save | visit_save | delete (kind=skill|visit, ↶ : undo) | restore
 *
 * Une seule table (tresor_carnets, sans chiffre dans le nom pour que ↶ tresor_trash_restore la reprenne ; créée à la demande : t27b_ensure) ; en consultation (et pour un invité) : les mêmes règles
 * (tresor_hidden_people), aucune écriture (kiosk_guard).
 */

require_once __DIR__ . '/tresors.php';

function t27b_has(PDO $pdo, string $table, string $col = ''): bool
{
    static $memo = [];
    $k = $table . '.' . $col;
    if (!isset($memo[$k])) {
        $memo[$k] = $col === '' ? (bool) $pdo->query('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=' . $pdo->quote($table))->fetchColumn()
            : (bool) $pdo->query('SELECT 1 FROM pragma_table_info(' . $pdo->quote($table) . ') WHERE name=' . $pdo->quote($col))->fetchColumn();
    }
    return $memo[$k];
}

function t27b_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    if (tresor_kiosk()) { $done = true; return; } // aucune écriture en consultation
    $pdo->exec("CREATE TABLE IF NOT EXISTS tresor_carnets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL,
        skill TEXT NOT NULL DEFAULT '',
        from_id INTEGER,
        from_text TEXT NOT NULL DEFAULT '',
        to_id INTEGER,
        to_text TEXT NOT NULL DEFAULT '',
        year INTEGER,
        grave_key TEXT NOT NULL DEFAULT '',
        flowered TEXT NOT NULL DEFAULT '',
        photo INTEGER NOT NULL DEFAULT 0,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_tresor27b_kind ON tresor_carnets(kind)');
    $done = true;
}

/** une fiche qu'on ne montre jamais ici : vivante, confidentielle, ou cachée en consultation */
function t27b_hidden_person(PDO $pdo, int $pid): bool
{
    if ($pid <= 0 || isset(tresor_hidden_people($pdo)[$pid])) { return true; }
    $priv = t27b_has($pdo, 'persons', 'is_private') ? ', COALESCE(is_private,0) AS priv' : ', 0 AS priv';
    $s = $pdo->prepare('SELECT living_status' . $priv . ' FROM persons WHERE id=?'); $s->execute([$pid]); $r = $s->fetch(PDO::FETCH_ASSOC);
    return !$r || $r['living_status'] === 'living' || (int) $r['priv'] === 1;
}

/** 📄 🎙 les faits de la fiche, dans l'ordre, chacun avec ses sources (le titre, et le lien ↗ quand la source en a un) */
function t27b_facts(PDO $pdo, int $pid): array
{
    if (t27b_hidden_person($pdo, $pid)) { return ['events' => []]; }
    $priv = t27b_has($pdo, 'events', 'is_private') ? ' AND COALESCE(e.is_private,0)=0' : '';
    $s = $pdo->prepare("SELECT e.id, e.source_id, e.year, e.date_text, e.sort_date, e.title, e.description, t.gedcom_tag, t.label, COALESCE(pl.name,'') AS place FROM events e JOIN event_types t ON t.id=e.event_type_id
        LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id=?" . $priv . " ORDER BY COALESCE(e.sort_date,''), e.year, e.id LIMIT 300");
    $s->execute([$pid]); $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    // les couples de la personne : mariages (le conjoint est lu dans l'arbre, côté écran)
    if (t27b_has($pdo, 'families')) {
        $f = $pdo->prepare("SELECT e.id, e.source_id, e.year, e.date_text, e.sort_date, e.title, e.description, t.gedcom_tag, t.label, COALESCE(pl.name,'') AS place FROM events e JOIN event_types t ON t.id=e.event_type_id
            JOIN families fa ON fa.id=e.family_id LEFT JOIN places pl ON pl.id=e.place_id WHERE (fa.partner1_id=? OR fa.partner2_id=?)" . $priv . " ORDER BY COALESCE(e.sort_date,''), e.year, e.id LIMIT 100");
        $f->execute([$pid, $pid]); $rows = array_merge($rows, $f->fetchAll(PDO::FETCH_ASSOC));
    }
    $src = $pdo->prepare('SELECT title, url FROM sources WHERE id=?');
    $links = t27b_has($pdo, 'source_links') ? $pdo->prepare("SELECT s.title, s.url FROM source_links l JOIN sources s ON s.id=l.source_id WHERE l.entity_type='event' AND l.entity_id=? LIMIT 6") : null;
    $out = [];
    foreach ($rows as $r) {
        $ss = [];
        if ($r['source_id']) { $src->execute([(int) $r['source_id']]); if ($x = $src->fetch(PDO::FETCH_ASSOC)) { $ss[] = $x; } }
        if ($links) { $links->execute([(int) $r['id']]); foreach ($links->fetchAll(PDO::FETCH_ASSOC) as $x) { $ss[] = $x; } }
        $seen = []; $clean = [];
        foreach ($ss as $x) { $t = mb_substr(trim((string) $x['title']), 0, 160); if ($t === '' || isset($seen[$t])) { continue; } $seen[$t] = true;
            $u = trim((string) ($x['url'] ?? '')); $clean[] = ['title' => $t, 'url' => preg_match('~^https?://~i', $u) ? mb_substr($u, 0, 400) : '']; }
        $d = preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $r['sort_date'], $m) && (int) $m[2] > 0 && (int) $m[3] > 0 ? "$m[1]-$m[2]-$m[3]" : null;
        $out[] = ['tag' => (string) $r['gedcom_tag'], 'label' => (string) $r['label'], 'year' => $r['year'] !== null ? (int) $r['year'] : ($d ? (int) substr($d, 0, 4) : null), 'date' => $d,
            'place' => mb_substr((string) $r['place'], 0, 120), 'what' => mb_substr(trim((string) ($r['title'] ?: $r['description'])), 0, 160), 'sources' => $clean];
    }
    usort($out, static fn($a, $b) => ($a['year'] ?? 9999) <=> ($b['year'] ?? 9999));
    return ['events' => $out];
}

/** 🪦 les sépultures notées dans le module Cimetière (une sépulture où ne repose aucune fiche montrable est laissée de côté) */
function t27b_graves(PDO $pdo): array
{
    if (!t27b_has($pdo, 'graves') || !t27b_has($pdo, 'grave_persons')) { return ['rows' => []]; }
    $hid = tresor_hidden_people($pdo); $who = [];
    foreach ($pdo->query('SELECT grave_id, person_id FROM grave_persons ORDER BY position, id') as $r) { if (!isset($hid[(int) $r['person_id']])) { $who[(int) $r['grave_id']][] = (int) $r['person_id']; } }
    $photo = t27b_has($pdo, 'media_links') ? $pdo->prepare("SELECT m.filename, m.thumbnail FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type='grave' AND ml.entity_id=? AND m.media_type='image'" . (function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '') . ' ORDER BY ml.position, m.id LIMIT 1') : null;
    $rows = [];
    foreach ($pdo->query('SELECT * FROM graves ORDER BY city COLLATE NOCASE, cemetery_name COLLATE NOCASE, id LIMIT 3000') as $g) {
        $ps = $who[(int) $g['id']] ?? []; if (!$ps) { continue; }
        $ph = ''; if ($photo) { $photo->execute([(int) $g['id']]); if ($m = $photo->fetch(PDO::FETCH_ASSOC)) { $ph = 'media/' . rawurlencode((string) ($m['thumbnail'] ?: $m['filename'])); } }
        $rows[] = ['id' => (int) $g['id'], 'cemetery' => mb_substr((string) $g['cemetery_name'], 0, 120), 'city' => mb_substr((string) $g['city'], 0, 120), 'country' => mb_substr((string) $g['country'], 0, 60),
            'plan' => mb_substr((string) $g['plan_ref'], 0, 80), 'state' => (string) $g['condition_state'], 'exists' => (int) $g['grave_exists'] === 1, 'notes' => mb_substr((string) $g['notes'], 0, 300), 'photo' => $ph, 'persons' => $ps];
    }
    return ['rows' => $rows];
}

function t27b_rows(PDO $pdo, string $kind): array
{
    if (tresor_kiosk() && $kind === 'visit') { return ['rows' => []]; } // écrit par la famille d'aujourd'hui : pas en consultation
    if (!tresor_kiosk()) { t27b_ensure($pdo); } elseif (!t27b_has($pdo, 'tresor_carnets')) { return ['rows' => []]; }
    $hid = tresor_hidden_people($pdo); $out = [];
    $st = $pdo->prepare('SELECT id, skill, from_id, from_text, to_id, to_text, year, grave_key, flowered, photo, note FROM tresor_carnets WHERE kind=? ORDER BY id LIMIT 5000'); $st->execute([$kind]);
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        foreach (['id', 'from_id', 'to_id', 'year'] as $k) { $r[$k] = $r[$k] !== null ? (int) $r[$k] : null; }
        $r['photo'] = (int) $r['photo'] === 1;
        if ($kind === 'skill' && tresor_kiosk()) { // consultation : seulement les liens entre deux fiches montrables (un nom tapé peut être celui d'un vivant)
            if (!$r['from_id'] || !$r['to_id'] || isset($hid[$r['from_id']]) || isset($hid[$r['to_id']])) { continue; }
            $r['note'] = '';
        }
        $out[] = $r;
    }
    return ['rows' => $out];
}

/** 🔍 les photos des objets de famille (jamais un média d'une lettre encore scellée, même hors consultation) */
function t27b_mystery(PDO $pdo): array
{
    if (!t27b_has($pdo, 'family_objects') || !t27b_has($pdo, 'family_collection_media')) { return ['rows' => []]; }
    $hid = tresor_hidden_people($pdo);
    $ids = function_exists('sealed_letter_media_ids') ? array_keys(sealed_letter_media_ids($pdo)) : [];
    $sealed = $ids ? ' AND m.id NOT IN (' . implode(',', array_map('intval', $ids)) . ')' : '';
    $owners = [];
    if (t27b_has($pdo, 'family_object_transfers')) { foreach ($pdo->query('SELECT object_id, from_person_id, to_person_id FROM family_object_transfers ORDER BY COALESCE(year, 99999), position, id') as $t) {
        foreach ([(int) $t['from_person_id'], (int) $t['to_person_id']] as $pid) { if ($pid > 0 && !isset($hid[$pid])) { $owners[(int) $t['object_id']][$pid] = true; } } } }
    $rows = [];
    foreach ($pdo->query("SELECT o.id, o.title, o.kind, o.holder_person_id, m.filename, m.thumbnail FROM family_objects o JOIN family_collection_media cm ON cm.collection_type='family_object' AND cm.collection_id=o.id
            JOIN media m ON m.id=cm.media_id WHERE m.media_type='image' AND COALESCE(m.filename,'')<>''" . $sealed . ' ORDER BY o.id, cm.position, cm.id LIMIT 3000') as $r) {
        $oid = (int) $r['id']; if (isset($rows[$oid])) { continue; }
        if (!preg_match('/\.(jpe?g|png|webp|gif)$/i', (string) $r['filename'])) { continue; }
        $own = $owners[$oid] ?? []; $h = (int) $r['holder_person_id']; if ($h > 0 && !isset($hid[$h])) { $own[$h] = true; }
        $rows[$oid] = ['object_id' => $oid, 'title' => mb_substr(trim((string) $r['title']), 0, 120), 'kind' => mb_substr(trim((string) $r['kind']), 0, 60), 'src' => 'media/' . rawurlencode((string) $r['filename']), 'owners' => array_keys($own)];
    }
    return ['rows' => array_values($rows)];
}

function t27b_clean(array $p, string $kind): array
{
    $s = static fn($k, $n) => mb_substr(trim(str_replace("\0", '', (string) (is_scalar($p[$k] ?? null) ? $p[$k] : ''))), 0, $n);
    $out = ['skill' => $s('skill', 80), 'from_id' => (int) ($p['from_id'] ?? 0) ?: null, 'from_text' => $s('from_text', 80), 'to_id' => (int) ($p['to_id'] ?? 0) ?: null, 'to_text' => $s('to_text', 80),
        'year' => preg_match('/^\d{3,4}$/', (string) ($p['year'] ?? '')) ? (int) $p['year'] : null, 'grave_key' => preg_match('/^[a-z]\d{1,9}$/', (string) ($p['grave_key'] ?? '')) ? (string) $p['grave_key'] : '',
        'flowered' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($p['flowered'] ?? '')) ? (string) $p['flowered'] : '', 'photo' => !empty($p['photo']) ? 1 : 0, 'note' => $s('note', 400)];
    if ($kind === 'skill' && ($out['skill'] === '' || (!$out['from_id'] && $out['from_text'] === '') || (!$out['to_id'] && $out['to_text'] === ''))) { throw new LcndaBadInput('Écris le savoir-faire, qui l’a appris et à qui.'); }
    if ($kind === 'visit' && $out['grave_key'] === '') { throw new LcndaBadInput('Sépulture introuvable.'); }
    return $out;
}

function t27b_save(PDO $pdo, string $kind, array $payload): array
{
    t27b_ensure($pdo);
    $d = t27b_clean(is_array($payload['row'] ?? null) ? $payload['row'] : [], $kind);
    foreach (['from_id', 'to_id'] as $k) { if ($d[$k]) { $c = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $c->execute([$d[$k]]); if (!$c->fetchColumn()) { $d[$k] = null; } } }
    $id = (int) ($payload['row']['id'] ?? 0);
    if ($kind === 'visit' && !$id) { $f = $pdo->prepare("SELECT id FROM tresor_carnets WHERE kind='visit' AND grave_key=?"); $f->execute([$d['grave_key']]); $id = (int) $f->fetchColumn(); } // une ligne par sépulture
    $cols = array_keys($d);
    if ($id > 0) {
        $pdo->prepare('UPDATE tresor_carnets SET ' . implode(', ', array_map(static fn($c) => "$c=?", $cols)) . ' WHERE id=? AND kind=?')->execute([...array_values($d), $id, $kind]);
        return ['ok' => true, 'id' => $id];
    }
    $pdo->prepare('INSERT INTO tresor_carnets(kind, ' . implode(', ', $cols) . ') VALUES(?' . str_repeat(',?', count($cols)) . ')')->execute([$kind, ...array_values($d)]);
    return ['ok' => true, 'id' => (int) $pdo->lastInsertId()];
}

function tresor27b_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor27b') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'facts' => t27b_facts($pdo, (int) ($_GET['person_id'] ?? 0)), 'graves' => t27b_graves($pdo), 'skills' => t27b_rows($pdo, 'skill'), 'visits' => t27b_rows($pdo, 'visit'), 'mystery' => t27b_mystery($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        if ($isWrite && $action === 'tresor27b_write') {
            if (tresor_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
            $op = (string) ($payload['op'] ?? '');
            if ($op === 'skill_save') { json_response(t27b_save($pdo, 'skill', $payload)); }
            if ($op === 'visit_save') { json_response(t27b_save($pdo, 'visit', $payload)); }
            if ($op === 'delete') {
                t27b_ensure($pdo); $id = (int) ($payload['id'] ?? 0); if ($id <= 0) { throw new LcndaBadInput('Élément introuvable.'); }
                $undo = tresor_trash_keep($pdo, 'tresor27b', [['tresor_carnets', 'id', $id]]);
                $pdo->prepare('DELETE FROM tresor_carnets WHERE id=?')->execute([$id]);
                json_response(['ok' => true, 'undo' => $undo]);
            }
            if ($op === 'restore') { t27b_ensure($pdo); json_response(tresor_trash_restore($pdo, (string) ($payload['undo'] ?? ''))); }
            throw new LcndaBadInput('Opération inconnue.');
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
