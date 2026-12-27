<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/*
 * 🔗 Liens entre outils, troisième lot — ce qui se lit déjà dans la base, montré là où on en a besoin (rien n'est recopié).
 * Inclus par lib/liens_outils2.php ; les chips passent par le même panneau (assets/js/app-liens-outils2.js, data-lio2-host).
 *
 *  22 ❓ fiche : bandeau « n doutes ouverts ↗ » (lu dans « Tous les doutes », compl op=doutes — côté page)
 *  25 ❓ doute → « 🏛 Demander l'acte qui trancherait » : une demande d'archives (tool_links « lio2:doubt ») ; la demande dit pour quel doute
 *  27 🗓 journal des recherches → « ⏰ Refaire dans 6 mois » : un rappel (tool_links « lio2:journal ») ; le rappel dit d'où il vient
 *  29 ⏰ rappel ↔ 👤 fiche (cx_links, LIO2_PAIRS)
 *  30 📍 lieu ↔ 🏛 services d'archives : ceux de la commune (même ville), et ceux reliés à la main (cx_links)
 *  42 📇 contact du répertoire → 🎉 les cousinades où il est invité (même fiche, ou même nom)
 *  43 📇 contact → 📦 les colis qu'on lui a envoyés (colis_log, même destinataire)
 *  45 ✨ fiche → « dans n trésors » (tresor_items.person_id)
 *  51 🏘 fiche → voisins de recensement : même commune, même année, même rue
 *  52 🔨 fiche → même métier, même village, même époque
 *  53 🧬 correspondance ADN ↔ 👤 ancêtre commun supposé (cx_links)
 * Lecture (GET) : rien n'est créé ; une table absente = rien à montrer. Mode consultation : ni vivant ni confidentiel, ni trésor caché.
 */

/** ce qu'on ajoute au panneau d'un élément (lio2_info) */
function lio3_extra(PDO $pdo, string $kind, int $id): array
{
    try {
        return match ($kind) {
            'person' => ['tresors' => lio3_tresors($pdo, $id), 'same_job' => lio3_same_job($pdo, $id), 'neighbours' => lio3_neighbours($pdo, $id)],
            'place' => ['services' => lio3_place_services($pdo, $id)],
            'contact' => lio2_kiosk() ? [] : ['cousinades' => lio3_contact_cousinades($pdo, $id), 'colis' => lio3_contact_colis($pdo, $id)],
            'request' => ['doubt' => lio3_made_from($pdo, 'lio2:doubt', 'request', $id)],
            'reminder' => ['journal' => lio3_made_from($pdo, 'lio2:journal', 'reminder', $id)],
            default => [],
        };
    } catch (Throwable $_) { return []; }
}

/** le nom lisible d'une fiche (null : on ne la nomme pas ici) */
function lio3_person(PDO $pdo, int $pid, array $more = []): ?array
{
    $t = lio2_title($pdo, 'person', $pid);
    return $t === null ? null : ['kind' => 'person', 'id' => $pid, 'title' => $t, 'icon' => '👤', 'label' => 'Fiche'] + $more;
}

/* ═════════════ 45 ✨ les trésors qui parlent de la fiche ═════════════ */
function lio3_tresors(PDO $pdo, int $pid): array
{
    if (!lio2_tbl($pdo, 'tresor_items')) { return []; }
    // 64 ✉️ une lettre aux descendants compte aussi pour celle qui l'écrit (data.from) et pour celle à qui elle est destinée (data.for_person)
    $s = $pdo->prepare("SELECT id, kind, title, open_at FROM tresor_items WHERE person_id=? OR (kind='letter' AND json_valid(data_json) AND (CAST(json_extract(data_json,'$.for_person') AS INTEGER)=? OR CAST(json_extract(data_json,'$.from') AS TEXT)=?)) ORDER BY updated_at DESC, id DESC LIMIT 40");
    $s->execute([$pid, $pid, (string) $pid]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $hide = lio2_kiosk() && defined('TRESOR_KIOSK_HIDDEN') ? TRESOR_KIOSK_HIDDEN : [];
    $out = [];
    foreach ($rows as $r) {
        if (in_array($r['kind'], $hide, true) || in_array($r['kind'], ['secret', 'object_to'], true) && lio2_kiosk()) { continue; }
        // une lettre scellée : en consultation, seulement qu'elle existe (pas son titre)
        $sealed = $r['kind'] === 'letter' && (string) $r['open_at'] !== '' && (string) $r['open_at'] > date_ici('Y-m-d');
        $out[] = ['kind' => 'tresor', 'id' => (int) $r['id'], 'tkind' => (string) $r['kind'], 'title' => $sealed && lio2_kiosk() ? i18n_t('Lettre scellée') : (trim((string) $r['title']) ?: i18n_t('Trésor')), 'icon' => '✨', 'label' => 'Trésor'];
    }
    return $out;
}

/* ═════════════ 52 🔨 même métier, même village, même époque ═════════════ */
function lio3_fold(string $s): string { return function_exists('lio_fold') ? lio_fold($s) : mb_strtolower(trim($s)); }

/** [places, ymin, ymax] des événements d'une fiche (les siens et ceux de ses couples) */
function lio3_frame(PDO $pdo, int $pid): array
{
    $s = $pdo->prepare('SELECT place_id, year FROM events WHERE person_id=? OR family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?)');
    $s->execute([$pid, $pid, $pid]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $places = []; $ys = [];
    foreach ($rows as $r) { if ((int) $r['place_id']) { $places[(int) $r['place_id']] = true; } if ((int) $r['year']) { $ys[] = (int) $r['year']; } }
    return [array_keys($places), $ys ? min($ys) : 0, $ys ? max($ys) : 0];
}

function lio3_same_job(PDO $pdo, int $pid): array
{
    $s = $pdo->prepare('SELECT occupation FROM persons WHERE id=?'); $s->execute([$pid]); $occ = trim((string) $s->fetchColumn()); $s->closeCursor();
    if ($occ === '' || mb_strlen($occ) < 3) { return []; }
    [$places, $y0, $y1] = lio3_frame($pdo, $pid);
    if (!$places || !$y0) { return []; }
    $ph = implode(',', array_fill(0, count($places), '?'));
    $s = $pdo->prepare("SELECT DISTINCT p.id, p.occupation FROM persons p JOIN events e ON (e.person_id=p.id OR e.family_id IN (SELECT id FROM families WHERE partner1_id=p.id OR partner2_id=p.id))
        WHERE p.id<>? AND trim(COALESCE(p.occupation,''))<>'' AND e.place_id IN ($ph) AND e.year BETWEEN ? AND ? LIMIT 400");
    $s->execute([$pid, ...$places, $y0 - 25, $y1 + 25]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $want = lio3_fold($occ); $out = [];
    foreach ($rows as $r) {
        if (lio3_fold((string) $r['occupation']) !== $want) { continue; }
        if ($it = lio3_person($pdo, (int) $r['id'], ['sub' => (string) $r['occupation']])) { $out[] = $it; }
        if (count($out) >= 12) { break; }
    }
    return $out;
}

/* ═════════════ 51 🏘 voisins de recensement : même commune, même année, même rue ═════════════ */
function lio3_street(string $a): string
{
    $a = lio3_fold($a);
    $a = (string) preg_replace('/^\s*\d+\s*(bis|ter)?\s*/', '', $a); // le numéro de la maison ne compte pas
    return trim($a);
}

function lio3_neighbours(PDO $pdo, int $pid): array
{
    if (!lio2_tbl($pdo, 'census_members') || !lio2_tbl($pdo, 'census_records')) { return []; }
    $s = $pdo->prepare("SELECT DISTINCT r.id, r.year, r.address, r.place_id FROM census_members m JOIN census_records r ON r.id=m.census_id WHERE m.person_id=? AND r.place_id IS NOT NULL AND trim(COALESCE(r.address,''))<>''");
    $s->execute([$pid]); $mine = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = []; $seen = [$pid => true];
    $q = $pdo->prepare("SELECT r.id, r.address, m.person_id FROM census_records r JOIN census_members m ON m.census_id=r.id WHERE r.place_id=? AND r.year=? AND r.id<>? AND m.person_id IS NOT NULL");
    foreach ($mine as $c) {
        $street = lio3_street((string) $c['address']);
        if ($street === '') { continue; }
        $q->execute([(int) $c['place_id'], (int) $c['year'], (int) $c['id']]); $rows = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
        foreach ($rows as $r) {
            $o = (int) $r['person_id'];
            if (isset($seen[$o]) || lio3_street((string) $r['address']) !== $street) { continue; }
            $seen[$o] = true;
            if ($it = lio3_person($pdo, $o, ['sub' => (int) $c['year'] . ' · ' . trim((string) $r['address'])])) { $out[] = $it; }
            if (count($out) >= 15) { return $out; }
        }
    }
    return $out;
}

/* ═════════════ 30 📍 lieu → 🏛 services d'archives de la commune ═════════════ */
function lio3_place_services(PDO $pdo, int $placeId): array
{
    if (!lio2_tbl($pdo, 'archive_services')) { return []; }
    $s = $pdo->prepare('SELECT name FROM places WHERE id=?'); $s->execute([$placeId]); $name = trim((string) $s->fetchColumn()); $s->closeCursor();
    if ($name === '') { return []; }
    $linked = lio2_linked_ids($pdo, 'place', $placeId, 'service');
    $city = preg_replace('/\s*[,(].*$/u', '', $name);
    $s = $pdo->prepare("SELECT id FROM archive_services WHERE lower(trim(COALESCE(city,'')))=lower(?) ORDER BY name COLLATE NOCASE LIMIT 8"); $s->execute([$city]);
    $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
    $out = [];
    foreach ($ids as $sid) { if (!in_array($sid, $linked, true) && ($it = lio2_item($pdo, 'service', $sid, ['sub' => i18n_t('dans la commune')]))) { $out[] = $it; } }
    return $out;
}

/* ═════════════ 42 📇 contact → 🎉 cousinades ; 43 → 📦 colis envoyés ═════════════ */
function lio3_contact(PDO $pdo, int $cid): ?array { return lio2_row($pdo, 'living_contacts', $cid); }

function lio3_contact_cousinades(PDO $pdo, int $cid): array
{
    if (!lio2_tbl($pdo, 'cousinade_guests') || !lio2_tbl($pdo, 'cousinades') || !($c = lio3_contact($pdo, $cid))) { return []; }
    $pid = (int) ($c['person_id'] ?? 0); $first = lio3_fold((string) $c['first_name']); $last = lio3_fold((string) $c['last_name']);
    $s = $pdo->prepare("SELECT g.cousinade_id, g.person_id, g.first_name, g.last_name, g.answer, k.title, k.date_text FROM cousinade_guests g JOIN cousinades k ON k.id=g.cousinade_id
        WHERE g.deleted_at IS NULL AND k.deleted_at IS NULL AND (g.person_id=? OR (lower(g.last_name)=lower(?) AND g.last_name<>'')) ORDER BY k.id DESC LIMIT 200");
    $s->execute([$pid ?: -1, (string) $c['last_name']]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = []; $seen = [];
    foreach ($rows as $r) {
        $same = ($pid && (int) $r['person_id'] === $pid) || ($first !== '' && lio3_fold((string) $r['first_name']) === $first && lio3_fold((string) $r['last_name']) === $last);
        if (!$same || isset($seen[(int) $r['cousinade_id']])) { continue; }
        $seen[(int) $r['cousinade_id']] = true;
        $out[] = ['kind' => 'cousinade', 'id' => (int) $r['cousinade_id'], 'title' => trim((string) $r['title']) ?: i18n_t('Cousinade'), 'icon' => '🎉', 'label' => 'Cousinade',
            'sub' => trim(implode(' · ', array_filter([(string) $r['date_text'], i18n_t(['yes' => 'vient', 'no' => 'ne vient pas', 'maybe' => 'peut-être'][(string) $r['answer']] ?? '')])))];
    }
    return $out;
}

function lio3_contact_colis(PDO $pdo, int $cid): array
{
    if (!lio2_tbl($pdo, 'colis_log') || !($c = lio3_contact($pdo, $cid))) { return []; }
    $name = trim((string) $c['first_name'] . ' ' . (string) $c['last_name']);
    if ($name === '') { return []; }
    $keys = array_values(array_unique(array_filter(array_map(static fn($n) => function_exists('colis_peer_key') ? colis_peer_key($n) : (function_exists('search_fold') ? search_fold($n) : mb_strtolower(trim($n))),
        [$name, trim((string) $c['last_name'] . ' ' . (string) $c['first_name']), (string) $c['email']]))));
    if (!$keys) { return []; }
    $s = $pdo->prepare("SELECT id, at, summary FROM colis_log WHERE dir='sent' AND state<>'undone' AND peer_key IN (" . implode(',', array_fill(0, count($keys), '?')) . ') ORDER BY at DESC, id DESC LIMIT 12');
    $s->execute($keys); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return array_map(static fn($r) => ['kind' => 'colis', 'id' => (int) $r['id'], 'title' => i18n_t('Colis du {d}', ['d' => jour_note((string) $r['at'])]), 'icon' => '📦', 'label' => 'Colis', 'sub' => mb_substr((string) $r['summary'], 0, 120)], $rows);
}

/* ═════════════ 25 ❓ doute → demande ; 27 🗓 journal → rappel ═════════════ */

/** d'où vient une chose créée d'un clic (tool_links) : {key, title, person_id} */
function lio3_made_from(PDO $pdo, string $src, string $dstKind, int $id): ?array
{
    if (!lio_has($pdo)) { return null; }
    $s = $pdo->prepare('SELECT id, src_key, extra FROM tool_links WHERE src_kind=? AND dst_kind=? AND dst_id=? ORDER BY id DESC LIMIT 1'); $s->execute([$src, $dstKind, $id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { return null; }
    $x = json_decode((string) $r['extra'], true) ?: [];
    $p = (int) ($x['person_id'] ?? 0);
    if ($p && isset(lio2_hidden_people($pdo)[$p])) { return ['key' => (string) $r['src_key'], 'title' => i18n_t('Personne vivante'), 'person_id' => 0]; }
    return ['key' => (string) $r['src_key'], 'title' => (string) ($x['title'] ?? ''), 'person_id' => $p];
}

/** les choses créées depuis une sorte de lignes (doutes, journal) : clé de la ligne → élément (seulement si elle existe encore) */
function lio3_made_map(PDO $pdo, string $src, string $dstKind): array
{
    if (!lio_has($pdo)) { return []; }
    $s = $pdo->prepare('SELECT id, src_key, dst_id FROM tool_links WHERE src_kind=? AND dst_kind=? ORDER BY id'); $s->execute([$src, $dstKind]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = [];
    foreach ($rows as $r) { if ($it = lio2_item($pdo, $dstKind, (int) $r['dst_id'], ['undo_id' => (int) $r['id']])) { $out[(string) $r['src_key']] = $it; } }
    return $out;
}

/** POST lio2_doubt_request {key, title, person_id} : la demande d'archives qui trancherait ce doute (↶ Annuler : lio2_undo) */
function lio3_doubt_request(PDO $pdo, array $d): array
{
    $key = lio2_str($d['key'] ?? '', 160); $title = lio2_str($d['title'] ?? '', 240); $pid = safe_int($d['person_id'] ?? 0);
    if ($key === '' || !preg_match('/^[a-z_]+:[\w:.\-]+$/', $key) || $title === '') { throw new LcndaBadInput('Doute introuvable.'); }
    if ($pid && lio2_title($pdo, 'person', $pid) === null) { $pid = 0; }
    if (lio3_made_map($pdo, 'lio2:doubt', 'request')[$key] ?? null) { throw new LcndaBadInput('Ce doute a déjà sa demande d’archives.'); }
    $pdo->beginTransaction();
    try {
        $rid = (int) save_archive_digest_request($pdo, ['title' => mb_substr('Acte qui trancherait : ' . $title, 0, 300), 'request_type' => 'other', 'status' => 'todo',
            'notes' => 'Pour trancher le doute « ' . $title . ' » (❓ Tous les doutes).'])['id'];
        lio_ensure($pdo);
        $tl = lio_put($pdo, 'lio2:doubt', $key, 'request', $rid, ['made' => 1, 'title' => $title, 'person_id' => $pid]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['undo_id' => $tl, 'made' => lio2_item($pdo, 'request', $rid)];
}

/** POST lio2_redo {key, title, months} : « ⏰ Refaire dans 6 mois » depuis une ligne du journal des recherches */
function lio3_redo(PDO $pdo, array $d): array
{
    $key = lio2_str($d['key'] ?? '', 80); $title = lio2_str($d['title'] ?? '', 240);
    $months = max(1, min(36, safe_int($d['months'] ?? 6, 6)));
    if (!preg_match('/^(digest|visit|lead|battue|request|note):\d{1,10}$/', $key) || $title === '') { throw new LcndaBadInput('Ligne du journal introuvable.'); }
    if (lio3_made_map($pdo, 'lio2:journal', 'reminder')[$key] ?? null) { throw new LcndaBadInput('Un rappel existe déjà pour cette recherche.'); }
    $due = date_ici('Y-m-d', strtotime('+' . $months . ' months'));
    $pdo->beginTransaction();
    try {
        $pdo->prepare("INSERT INTO standalone_reminders(title, notes, reminder_mode, reminder_due_at) VALUES(?,?,'on',?)")
            ->execute([mb_substr('Refaire : ' . $title, 0, 300), 'Vient du journal des recherches.', $due]);
        $rid = (int) $pdo->lastInsertId();
        lio_ensure($pdo);
        $tl = lio_put($pdo, 'lio2:journal', $key, 'reminder', $rid, ['made' => 1, 'title' => $title]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['undo_id' => $tl, 'due' => $due, 'made' => lio2_item($pdo, 'reminder', $rid, ['due' => $due])];
}
