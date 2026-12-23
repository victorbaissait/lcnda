<?php
declare(strict_types=1);
/**
 * 🏠 Le recensement comme foyer partagé : un recensement, ses membres et leur rôle (liste), la source citée une seule
 * fois pour tout le foyer (source_links.entity_type='census'), « 👪 Ajouter tout le foyer » d'après l'arbre.
 * Les écritures gardent l'état d'avant pour « ↶ Annuler » (evp_undo_keep, lib/evenements_partages.php).
 * Appelé par api.php?action=evp_get&op=census_… et action=evp_post {op:'census_…'}.
 */

require_once __DIR__ . '/evenements_partages.php';

/** La colonne « rôle » des membres (clé de evp_roles() ; la position relevée, en clair, reste household_position). */
function census_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (isset($done[$k])) { return; }
    if (!rcf_has_role($pdo)) { $pdo->exec("ALTER TABLE census_members ADD COLUMN role TEXT NOT NULL DEFAULT ''"); rcf_has_role($pdo, true); }
    $done[$k] = true;
}

function rcf_has_role(PDO $pdo, ?bool $set = null): bool
{
    static $has = [];
    $k = spl_object_id($pdo);
    if ($set !== null) { return $has[$k] = $set; }
    if (!isset($has[$k])) { $has[$k] = in_array('role', array_column($pdo->query('PRAGMA table_info(census_members)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true); }
    return $has[$k];
}

/**
 * Après save_census_record / add_census_member / update_census_member (api.php handle_write) : le rôle choisi dans la
 * liste, sinon déduit de la position écrite (« fils », « épouse »…). Une ancienne saisie libre reste telle quelle.
 */
function rcf_after_write(PDO $pdo, string $action, array $data, mixed $result): void
{
    if (!in_array($action, ['save_census_record', 'add_census_member', 'update_census_member'], true) || !is_array($result)) { return; }
    if (!array_key_exists('role', $data) && trim((string) ($data['household_position'] ?? '')) === '') { return; }
    census_ensure($pdo);
    if ($action === 'save_census_record') {
        $s = $pdo->prepare('SELECT id FROM census_members WHERE census_id=? AND person_id=? LIMIT 1');
        $s->execute([(int) ($result['id'] ?? 0), (int) ($result['person_id'] ?? 0)]);
        $memberId = (int) $s->fetchColumn();
    } else { $memberId = (int) ($result['id'] ?? 0); }
    if (!$memberId) { return; }
    $role = is_string($data['role'] ?? null) && isset(evp_roles()[$data['role']]) ? $data['role'] : evp_role_from_text((string) ($data['household_position'] ?? ''));
    $pdo->prepare('UPDATE census_members SET role=? WHERE id=?')->execute([$role, $memberId]);
}

/** Les citations de ces recensements : census_id → [{link_id, source_id, title, page, note, quality, citation_json, agency, …}] */
function rcf_sources_for(PDO $pdo, array $censusIds): array
{
    $censusIds = array_values(array_unique(array_filter(array_map('intval', $censusIds))));
    if (!$censusIds) { return []; }
    $by = [];
    $s = $pdo->query("SELECT sl.id AS link_id,sl.entity_id AS census_id,sl.page,sl.note,sl.quality,sl.citation_json,s.id,s.title,s.agency,s.author,s.url,s.source_type,
            (SELECT count(*) FROM source_links x WHERE x.source_record_id=s.id) AS cited
        FROM source_links sl JOIN sources s ON s.id=sl.source_record_id
        WHERE sl.entity_type='census' AND sl.entity_id IN (" . implode(',', $censusIds) . ') ORDER BY sl.id');
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $by[(int) $r['census_id']][] = $r; }
    return $by;
}

function rcf_record(PDO $pdo, int $censusId): array
{
    $s = $pdo->prepare('SELECT cr.*,pl.name AS place_name FROM census_records cr LEFT JOIN places pl ON pl.id=cr.place_id WHERE cr.id=?');
    $s->execute([$censusId]);
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new RuntimeException('Recensement introuvable'); }
    return $r;
}

function rcf_members(PDO $pdo, int $censusId): array
{
    $s = $pdo->prepare("SELECT cm.*,p.first_name AS p_first,p.last_name AS p_last,p.gender FROM census_members cm LEFT JOIN persons p ON p.id=cm.person_id WHERE cm.census_id=? ORDER BY cm.is_primary DESC,cm.id");
    $s->execute([$censusId]);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) {
        $role = (string) ($m['role'] ?? '');
        if ($role === '' && trim((string) $m['household_position']) !== '') { $role = evp_role_from_text((string) $m['household_position']); }
        $name = $m['person_id'] ? evp_name(['first_name' => $m['p_first'], 'last_name' => $m['p_last']]) : trim(($m['first_name'] ?? '') . ' ' . ($m['display_name'] ?? ''));
        $out[] = ['id' => (int) $m['id'], 'person_id' => $m['person_id'] ? (int) $m['person_id'] : null, 'name' => $name !== '' ? $name : 'Sans nom', 'role' => $role,
            'role_label' => $role !== '' ? evp_role_label($role, (string) ($m['gender'] ?? '')) : '', 'role_saved' => (string) ($m['role'] ?? ''), 'household_position' => (string) $m['household_position'],
            'age_text' => (string) $m['age_text'], 'occupation' => (string) $m['occupation'], 'is_primary' => (int) $m['is_primary']];
    }
    return $out;
}

function rcf_get(PDO $pdo, string $op, array $q): array
{
    $censusId = safe_int($q['census_id'] ?? 0);
    $rec = rcf_record($pdo, $censusId);
    $members = rcf_members($pdo, $censusId);
    if ($op === 'census_suggest') {
        // le foyer d'après l'arbre, autour du chef de ménage (sinon du membre principal)
        $head = null;
        foreach ($members as $m) { if ($m['person_id'] && $m['role'] === 'head') { $head = $m; break; } }
        if (!$head) { foreach ($members as $m) { if ($m['person_id'] && $m['is_primary']) { $head = $m; break; } } }
        if (!$head) { foreach ($members as $m) { if ($m['person_id']) { $head = $m; break; } } }
        $pid = safe_int($q['person_id'] ?? 0) ?: (int) ($head['person_id'] ?? 0);
        $sugg = $pid ? evp_household_of($pdo, $pid, (int) $rec['year'], array_filter(array_column($members, 'person_id'))) : [];
        // rôle par rapport au chef de ménage : celui qui sert de repère est-il lui-même le chef ?
        if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { $sugg = array_values(array_filter($sugg, static fn($x) => !(int) $x['is_private'])); }
        return ['census' => ['id' => $censusId, 'year' => (int) $rec['year'], 'place_name' => $rec['place_name'], 'address' => $rec['address']], 'around' => $pid ? evp_name(summary_person($pdo, $pid) ?? []) : '', 'suggestions' => $sugg];
    }
    return ['census' => ['id' => $censusId, 'year' => (int) $rec['year'], 'place_name' => $rec['place_name'], 'address' => $rec['address']], 'members' => $members,
        'sources' => rcf_sources_for($pdo, [$censusId])[$censusId] ?? [], 'roles' => evp_roles()];
}

function rcf_post(PDO $pdo, string $op, array $d): array
{
    $censusId = safe_int($d['census_id'] ?? 0);
    return match ($op) {
        'census_household_add' => rcf_household_add($pdo, $censusId, is_array($d['members'] ?? null) ? $d['members'] : []),
        'census_member_role' => rcf_member_role($pdo, safe_int($d['member_id'] ?? 0), (string) ($d['role'] ?? '')),
        'census_member_remove' => rcf_member_remove($pdo, safe_int($d['member_id'] ?? 0)),
        'census_source_add' => rcf_source_add($pdo, $censusId, $d),
        'census_source_delete' => rcf_source_delete($pdo, safe_int($d['link_id'] ?? 0)),
        default => throw new LcndaBadInput('Action inconnue'),
    };
}

/** 👪 Ajouter tout le foyer : les fiches cochées deviennent des membres (avec rôle et âge) ; une seule « ↶ Annuler ». */
function rcf_household_add(PDO $pdo, int $censusId, array $rows): array
{
    $rec = rcf_record($pdo, $censusId);
    census_ensure($pdo);
    if (!$rows) { throw new LcndaBadInput('Coche au moins une personne.'); }
    if (count($rows) > 100) { throw new LcndaBadInput('Trop de personnes à la fois.'); }
    census_assert_unlocked($pdo, $censusId);
    $have = $pdo->prepare('SELECT 1 FROM census_members WHERE census_id=? AND person_id=?');
    $todo = [];
    foreach ($rows as $r) {
        $pid = is_array($r) ? safe_int($r['person_id'] ?? 0) : 0;
        if (!$pid || isset($todo[$pid])) { continue; }
        $p = summary_person($pdo, $pid);
        if (!$p) { throw new RuntimeException('Personne introuvable : la fiche a peut-être été supprimée.'); }
        assert_person_unlocked($pdo, $pid);
        $have->execute([$censusId, $pid]);
        if ($have->fetchColumn()) { continue; }
        $todo[$pid] = [$p, evp_clean_role($r['role'] ?? 'other')];
    }
    if (!$todo) { return ['census_id' => $censusId, 'added' => 0]; }
    $undo = evp_undo_keep($pdo, 'Foyer du recensement ' . $rec['year'], [['census_members', $censusId]], $censusId);
    $ins = $pdo->prepare('INSERT INTO census_members(census_id,person_id,first_name,display_name,age_text,occupation,household_position,role,is_primary) VALUES(?,?,?,?,?,?,?,?,0)');
    $names = [];
    foreach ($todo as $pid => [$p, $role]) {
        $by = (int) ($p['birth_year'] ?? 0);
        $age = $by && $by <= (int) $rec['year'] ? (int) $rec['year'] - $by : null;
        $ageText = $age === null ? '' : ($age < 2 ? $age . ' an' : $age . ' ans');
        $ins->execute([$censusId, $pid, (string) ($p['first_name'] ?? ''), (string) ($p['last_name'] ?? ''), $age === null || $age === 0 ? '' : $ageText, '', evp_role_label($role, (string) ($p['gender'] ?? '')), $role]);
        $names[] = evp_name($p);
    }
    log_change($pdo, 'census', $censusId, 'add-member', 'Foyer du recensement ' . $rec['year'] . ' : ' . implode(', ', $names));
    return ['census_id' => $censusId, 'added' => count($todo), 'undo_id' => $undo];
}

function rcf_member_row(PDO $pdo, int $memberId): array
{
    $s = $pdo->prepare('SELECT * FROM census_members WHERE id=?'); $s->execute([$memberId]);
    $m = $s->fetch(PDO::FETCH_ASSOC);
    if (!$m) { throw new RuntimeException('Membre introuvable'); }
    return $m;
}

function rcf_member_role(PDO $pdo, int $memberId, string $role): array
{
    census_ensure($pdo);
    $m = rcf_member_row($pdo, $memberId);
    census_assert_unlocked($pdo, (int) $m['census_id'], (int) $m['person_id']);
    $role = evp_clean_role($role);
    $undo = evp_undo_keep($pdo, 'Rôle dans le foyer', [['census_member', $memberId]], (int) $m['census_id']);
    $g = '';
    if ($m['person_id']) { $gs = $pdo->prepare('SELECT gender FROM persons WHERE id=?'); $gs->execute([(int) $m['person_id']]); $g = (string) $gs->fetchColumn(); }
    // la position écrite suit le rôle tant qu'elle était vide ou celle d'un autre rôle de la liste (une saisie libre reste)
    $pos = trim((string) $m['household_position']);
    $labels = array_merge(array_values(evp_roles()), ['Époux', 'Épouse', 'Autre']);
    $newPos = $pos === '' || in_array($pos, $labels, true) ? evp_role_label($role, $g) : $pos;
    $pdo->prepare('UPDATE census_members SET role=?,household_position=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$role, $newPos, $memberId]);
    log_change($pdo, 'census', (int) $m['census_id'], 'update-member', 'Rôle dans le foyer : ' . evp_role_label($role, $g));
    return ['member_id' => $memberId, 'role' => $role, 'household_position' => $newPos, 'undo_id' => $undo];
}

function rcf_member_remove(PDO $pdo, int $memberId): array
{
    $m = rcf_member_row($pdo, $memberId);
    if ((int) $m['is_primary'] === 1) { throw new RuntimeException('Le membre principal se modifie depuis le recensement, il ne se retire pas ici.'); }
    census_assert_unlocked($pdo, (int) $m['census_id'], (int) $m['person_id']);
    $undo = evp_undo_keep($pdo, 'Retrait d’un membre du foyer', [['census_member', $memberId]], (int) $m['census_id']);
    $pdo->prepare('DELETE FROM census_members WHERE id=?')->execute([$memberId]);
    log_change($pdo, 'census', (int) $m['census_id'], 'delete-member', 'Retrait ' . i18n_fr_de($m['display_name']) . ' du foyer recensé');
    return ['member_id' => $memberId, 'undo_id' => $undo];
}

/**
 * 📚 Citer une source pour tout le foyer : une source déjà dans l'arbre (source_id, « 📎 Réutiliser une source existante »)
 * ou une nouvelle ; la citation (page, vue, acte, cote…) est la même pour chaque membre.
 */
function rcf_source_add(PDO $pdo, int $censusId, array $d): array
{
    $rec = rcf_record($pdo, $censusId);
    census_assert_unlocked($pdo, $censusId);
    $sourceId = safe_int($d['source_id'] ?? 0);
    $scopes = [['census_sources', $censusId]];
    if ($sourceId) {
        if (!record_exists($pdo, 'sources', $sourceId)) { throw new RuntimeException('Source introuvable'); }
    } else {
        $title = mb_substr(safe_text($d['title'] ?? ''), 0, 500);
        if ($title === '') { throw new LcndaBadInput('Choisis une source existante ou donne un titre.'); }
        $url = safe_text($d['url'] ?? '');
        if ($url !== '' && (!filter_var($url, FILTER_VALIDATE_URL) || !in_array(parse_url($url, PHP_URL_SCHEME), ['http', 'https'], true))) { throw new LcndaBadInput('Adresse Internet invalide'); }
        $type = in_array($d['source_type'] ?? '', ['internet', 'book', 'archive', 'testimony', 'other'], true) ? $d['source_type'] : 'archive';
        $pdo->prepare('INSERT INTO sources(source_type,title,author,agency,publication,url,text) VALUES(?,?,?,?,?,?,?)')->execute([$type, $title, '', mb_substr(safe_text($d['agency'] ?? ''), 0, 300), '', $url, '']);
        $sourceId = (int) $pdo->lastInsertId();
        $scopes[] = ['source', $sourceId];
    }
    $undo = evp_undo_keep($pdo, 'Source du recensement ' . $rec['year'], $scopes, $censusId);
    $quality = in_array((string) ($d['quality'] ?? ''), ['', '0', '1', '2', '3'], true) ? (string) ($d['quality'] ?? '') : '';
    $pdo->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id,page,quality,note) VALUES('census',?,?,?,?,?)")
        ->execute([$censusId, $sourceId, mb_substr(safe_text($d['page'] ?? ''), 0, 500), $quality, mb_substr(safe_text($d['note'] ?? ''), 0, 5000)]);
    $linkId = (int) $pdo->lastInsertId();
    if (function_exists('store_citation')) { store_citation($pdo, $linkId, $d); }
    log_change($pdo, 'source', $sourceId, 'create', 'Source citée pour le foyer du recensement ' . $rec['year']);
    return ['census_id' => $censusId, 'link_id' => $linkId, 'source_id' => $sourceId, 'undo_id' => $undo];
}

function rcf_source_delete(PDO $pdo, int $linkId): array
{
    $s = $pdo->prepare("SELECT * FROM source_links WHERE id=? AND entity_type='census'"); $s->execute([$linkId]);
    $l = $s->fetch(PDO::FETCH_ASSOC);
    if (!$l) { throw new RuntimeException('Citation introuvable'); }
    $censusId = (int) $l['entity_id']; $sourceId = (int) $l['source_record_id'];
    census_assert_unlocked($pdo, $censusId);
    $n = $pdo->prepare('SELECT count(*) FROM source_links WHERE source_record_id=?'); $n->execute([$sourceId]);
    $last = (int) $n->fetchColumn() <= 1;
    $undo = evp_undo_keep($pdo, 'Source retirée du foyer recensé', array_merge([['census_sources', $censusId]], $last ? [['source', $sourceId]] : []), $censusId);
    $pdo->prepare('DELETE FROM source_links WHERE id=?')->execute([$linkId]);
    if ($last) { $pdo->prepare('DELETE FROM sources WHERE id=? AND NOT EXISTS(SELECT 1 FROM source_links WHERE source_record_id=sources.id)')->execute([$sourceId]); } // plus citée nulle part : comme delete_source
    log_change($pdo, 'source', $sourceId, 'delete-link', 'Source retirée du foyer recensé');
    return ['link_id' => $linkId, 'undo_id' => $undo];
}
