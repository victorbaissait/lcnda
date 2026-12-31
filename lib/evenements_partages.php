<?php
declare(strict_types=1);
/**
 * 👥 Événements partagés : un seul événement (un domicile, un départ, une adresse commune…), plusieurs participants avec
 * leur rôle. Il appartient toujours à sa personne principale (events.person_id) ; event_participants liste les autres.
 * On le modifie une fois, il est sur la fiche et la frise de chacun, sa source est citée une fois.
 *
 *  - evp_ensure()               : la table event_participants (jamais de migration numérotée)
 *  - evp_person_events_sql()    : « les événements d'une personne » (les siens, ceux de ses couples, ceux où elle participe),
 *                                 la même requête pour la fiche, les « sans source », les tableaux de bord…
 *  - evp_get() / evp_post()     : api.php?action=evp_get&op=… / action=evp_post {op:…} (lecture seule refusée par api.php)
 *  - evp_undo_keep() / evp_undo : « ↶ Annuler » de chaque écriture d'ici et de lib/recensements_foyer.php
 *  - GEDCOM : evp_gedcom_export_data() (un fait par participant, même SOUR) et evp_gedcom_import_regroup() (le retour)
 * Le recensement (🏠 un foyer) est dans lib/recensements_foyer.php.
 */

/** Naissance, baptême, décès, sépulture : propres à une personne (les autres y sont témoins, parrain, marraine). */
const EVP_PERSONAL_TAGS = ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM'];

function evp_ensure(PDO $pdo): void
{
    if (evp_ready($pdo)) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS event_participants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        role TEXT NOT NULL DEFAULT 'other',
        role_label TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(event_id, person_id))");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_event_participants_person ON event_participants(person_id, event_id)');
    evp_ready($pdo, true);
}

/** La table existe-t-elle ? (les lectures ne la créent jamais : sans elle, personne ne participe à rien) */
function evp_ready(PDO $pdo, ?bool $set = null): bool
{
    static $ready = [];
    $k = spl_object_id($pdo);
    if ($set !== null) { $ready[$k] = $set; return $set; }
    if (!isset($ready[$k])) {
        $s = $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='event_participants'");
        $ready[$k] = (bool) $s->fetchColumn();
        $s->closeCursor();
    }
    return $ready[$k];
}

/**
 * Les numéros des événements d'une personne, en SQL : les siens, ceux de ses couples (mariage…) et ceux où elle participe.
 * $pid : une colonne (« p.id ») ou un nombre. Pour toutes les requêtes « a-t-elle une source / un média ? ».
 */
function evp_person_events_sql(PDO $pdo, string $pid): string
{
    if (!preg_match('/^(\d+|[a-z_][a-z0-9_]*\.[a-z_]+|\?)$/i', $pid)) { throw new InvalidArgumentException('evp_person_events_sql'); }
    return "SELECT id FROM events WHERE person_id={$pid} UNION ALL SELECT fe.id FROM families ff JOIN events fe ON fe.family_id=ff.id WHERE ff.partner1_id={$pid} OR ff.partner2_id={$pid}"
        . (evp_ready($pdo) ? " UNION ALL SELECT event_id FROM event_participants WHERE person_id={$pid}" : '');
}

/** « OR e.id IN (…participe…) » à ajouter au WHERE d'une requête sur events e (vide tant que personne ne participe à rien). */
function evp_or_participant(PDO $pdo, int $personId, string $alias = 'e'): string
{
    return evp_ready($pdo) ? " OR {$alias}.id IN (SELECT event_id FROM event_participants WHERE person_id=" . $personId . ')' : '';
}

/** Rôles dans un foyer ou un événement partagé (clé → libellé ; « spouse » se dit Époux / Épouse selon la fiche). */
function evp_roles(): array
{
    return ['head' => 'Chef de ménage', 'spouse' => 'Épouse/Époux', 'son' => 'Fils', 'daughter' => 'Fille', 'father' => 'Père', 'mother' => 'Mère',
        'son_in_law' => 'Gendre', 'daughter_in_law' => 'Belle-fille', 'grandson' => 'Petit-fils', 'granddaughter' => 'Petite-fille',
        'nephew' => 'Neveu', 'niece' => 'Nièce', 'brother' => 'Frère', 'sister' => 'Sœur', 'servant' => 'Domestique', 'lodger' => 'Pensionnaire', 'other' => 'Autre…'];
}

function evp_role_label(string $role, string $gender = ''): string
{
    if ($role === 'principal') { return 'Principal'; }
    if ($role === 'spouse') { return $gender === 'male' ? 'Époux' : ($gender === 'female' ? 'Épouse' : 'Épouse/Époux'); }
    if ($role === 'other') { return 'Autre'; }
    return evp_roles()[$role] ?? '';
}

/** Un texte relevé (« fils », « épouse du chef », « domestique ») → la clé du rôle ; '' si on ne sait pas. */
function evp_role_from_text(string $text): string
{
    $t = mb_strtolower(trim($text));
    $t = strtr($t, ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'ï' => 'i', 'î' => 'i', 'œ' => 'oe', 'ç' => 'c']);
    if ($t === '') { return ''; }
    $map = [
        '/^(chef|cm\b|c\.?\s*m\.?$|chef de (menage|famille))/' => 'head',
        '/^(epouse|epoux|femme|mari|conjoint)/' => 'spouse',
        '/^(petit[- ]fils)/' => 'grandson', '/^(petite[- ]fille)/' => 'granddaughter',
        '/^(belle[- ]fille|bru)/' => 'daughter_in_law', '/^(gendre|beau[- ]fils)/' => 'son_in_law',
        '/^fils/' => 'son', '/^fille/' => 'daughter', '/^(pere)/' => 'father', '/^(mere)/' => 'mother',
        '/^neveu/' => 'nephew', '/^niece/' => 'niece', '/^frere/' => 'brother', '/^soeur/' => 'sister',
        '/^(domestique|servante|serviteur|valet|bonne|cuisiniere|journalier)/' => 'servant',
        '/^(pensionnaire|locataire|hote|en pension|nourrisson|pupille)/' => 'lodger',
    ];
    foreach ($map as $re => $role) { if (preg_match($re, $t)) { return $role; } }
    return 'other';
}

function evp_clean_role(mixed $role): string
{
    $r = is_string($role) ? trim($role) : '';
    return isset(evp_roles()[$r]) ? $r : 'other';
}

/** Nom affiché d'une fiche (jamais « Personne #id ») */
function evp_name(array $p): string
{
    $n = trim(preg_replace('/\s+/u', ' ', trim((string) ($p['first_name'] ?? '') . ' ' . (string) ($p['last_name'] ?? ''))) ?? '');
    return $n !== '' ? $n : 'Sans nom';
}

/** Les participants de ces événements : event_id → [{person_id, name, role, role_label, note, gender, …}] */
function evp_participants_of(PDO $pdo, array $eventIds): array
{
    $eventIds = array_values(array_unique(array_filter(array_map('intval', $eventIds))));
    if (!$eventIds || !evp_ready($pdo)) { return []; }
    $by = [];
    foreach (array_chunk($eventIds, 500) as $chunk) {
        $s = $pdo->query('SELECT ep.id,ep.event_id,ep.person_id,ep.role,ep.role_label,ep.note,ep.position,p.first_name,p.last_name,p.gender,COALESCE(p.is_private,0) AS is_private,p.living_status
            FROM event_participants ep JOIN persons p ON p.id=ep.person_id
            WHERE ep.event_id IN (' . implode(',', $chunk) . ') ORDER BY ep.event_id,ep.position,ep.id');
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $r['name'] = evp_name($r);
            $r['role_label'] = trim((string) $r['role_label']) !== '' ? (string) $r['role_label'] : evp_role_label((string) $r['role'], (string) $r['gender']);
            $by[(int) $r['event_id']][] = $r;
        }
    }
    return $by;
}

/**
 * Fiche d'une personne : ses événements reçoivent « participants » (les autres personnes de l'événement), et pour un
 * événement où elle n'est que participante : evp_role / evp_role_label / evp_owner_id / evp_owner_name.
 * En mode consultation, une fiche confidentielle n'apparaît pas dans la liste.
 */
function evp_decorate_events(PDO $pdo, int $personId, array $events): array
{
    if (!$events || !evp_ready($pdo)) { return $events; }
    $by = evp_participants_of($pdo, array_column($events, 'id'));
    if (!$by) { return $events; }
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $owners = [];
    foreach ($events as $e) { if (isset($by[(int) $e['id']]) && (int) ($e['person_id'] ?? 0)) { $owners[(int) $e['person_id']] = true; } }
    $ownerRows = [];
    if ($owners) { foreach ($pdo->query('SELECT id,first_name,last_name,gender FROM persons WHERE id IN (' . implode(',', array_keys($owners)) . ')')->fetchAll(PDO::FETCH_ASSOC) as $o) { $ownerRows[(int) $o['id']] = $o; } }
    foreach ($events as &$e) {
        $list = $by[(int) $e['id']] ?? [];
        if (!$list) { continue; }
        $mine = null;
        foreach ($list as $p) { if ((int) $p['person_id'] === $personId) { $mine = $p; } }
        $visible = array_values(array_filter($list, static fn($p) => !$kiosk || (int) $p['is_private'] === 0));
        $e['participants'] = array_map(static fn($p) => ['person_id' => (int) $p['person_id'], 'name' => $p['name'], 'role' => $p['role'], 'role_label' => $p['role_label']], $visible);
        $e['evp_count'] = count($visible) + 1;
        $owner = $ownerRows[(int) ($e['person_id'] ?? 0)] ?? null;
        $e['evp_owner_id'] = $owner ? (int) $owner['id'] : null;
        $e['evp_owner_name'] = $owner ? evp_name($owner) : '';
        if ($mine) { $e['evp_role'] = $mine['role']; $e['evp_role_label'] = $mine['role_label']; }
        elseif ((int) ($e['person_id'] ?? 0) === $personId) { $e['evp_role'] = 'principal'; $e['evp_role_label'] = evp_role_label('principal'); }
    }
    unset($e);
    return $events;
}

/** Chronologie (api.php timeline_data) : les événements où ces personnes participent, et leurs recensements trouvés. */
function evp_timeline_rows(PDO $pdo, array $ids, array $already = []): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    $rank = array_flip($ids); // la personne de la frise d'abord : un événement partagé n'y figure qu'une fois
    $seen = array_flip(array_map('strval', $already));
    if (!$ids) { return []; }
    $in = implode(',', $ids);
    $rows = [];
    if (evp_ready($pdo)) {
        $rows = $pdo->query("SELECT e.id,e.date_text,e.year,COALESCE(e.is_private,0) AS is_private,t.label AS type,t.color,ep.person_id,p.first_name,p.last_name,pl.name AS place,ep.role AS shared_role,1 AS shared
            FROM event_participants ep JOIN events e ON e.id=ep.event_id JOIN event_types t ON t.id=e.event_type_id JOIN persons p ON p.id=ep.person_id LEFT JOIN places pl ON pl.id=e.place_id
            WHERE ep.person_id IN ($in) AND e.year IS NOT NULL")->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) { $r['shared_role_label'] = evp_role_label((string) $r['shared_role']); }
        unset($r);
    }
    $census = $pdo->query("SELECT 'c'||cr.id AS id,COALESCE(NULLIF(cr.date_text,''),cr.year) AS date_text,cr.year,0 AS is_private,'Recensement' AS type,'#7c5c2e' AS color,cm.person_id,p.first_name,p.last_name,pl.name AS place,1 AS census
        FROM census_members cm JOIN census_records cr ON cr.id=cm.census_id JOIN persons p ON p.id=cm.person_id LEFT JOIN places pl ON pl.id=cr.place_id
        WHERE cm.person_id IN ($in) AND cr.status='found' AND cr.year IS NOT NULL")->fetchAll(PDO::FETCH_ASSOC);
    $all = array_merge($rows, $census);
    usort($all, static fn($a, $b) => ($rank[(int) $a['person_id']] ?? 0) <=> ($rank[(int) $b['person_id']] ?? 0));
    $out = [];
    foreach ($all as $r) { $k = (string) $r['id']; if (isset($seen[$k])) { continue; } $seen[$k] = true; $out[] = $r; }
    return $out;
}

/**
 * Le foyer probable d'une personne une année donnée (d'après l'arbre) : conjoint(s), enfants nés et encore en vie, parents,
 * frères et sœurs (ces derniers décochés : « peut-être ailleurs »). Rôle proposé par rapport à cette personne.
 */
function evp_household_of(PDO $pdo, int $personId, ?int $year, array $exclude = []): array
{
    $ex = array_flip(array_map('intval', $exclude));
    $ex[$personId] = true;
    $out = [];
    $add = static function (array $rows, callable $role, bool $checked, string $hint = '') use (&$out, &$ex, $year): void {
        foreach ($rows as $p) {
            $id = (int) $p['id'];
            if (isset($ex[$id])) { continue; }
            $by = $p['birth_year'] !== null && $p['birth_year'] !== '' ? (int) $p['birth_year'] : null;
            $dy = $p['death_year'] !== null && $p['death_year'] !== '' ? (int) $p['death_year'] : null;
            if ($year && $by && $by > $year) { continue; }   // pas encore né
            if ($year && $dy && $dy < $year) { continue; }   // déjà mort
            $age = $year && $by ? max(0, $year - $by) : null;
            $ex[$id] = true;
            $r = $role($p);
            $out[] = ['person_id' => $id, 'name' => evp_name($p), 'gender' => (string) ($p['gender'] ?? ''), 'role' => $r, 'role_label' => evp_role_label($r, (string) ($p['gender'] ?? '')),
                'birth_year' => $by, 'age' => $age, 'checked' => $checked && (!in_array($r, ['son', 'daughter'], true) || $age === null || $age < 25),
                'hint' => $hint !== '' ? $hint : (($r === 'son' || $r === 'daughter') && $age !== null && $age >= 25 ? 'peut-être ailleurs' : ''), 'is_private' => (int) ($p['is_private'] ?? 0)];
        }
    };
    $sel = static function (string $where, array $params) use ($pdo): array {
        $s = $pdo->prepare(person_select() . ' WHERE ' . $where . ' ORDER BY COALESCE(birth_year,9999),p.id');
        $s->execute($params);
        return $s->fetchAll(PDO::FETCH_ASSOC);
    };
    $gendered = static fn(string $m, string $f) => static fn($p) => ($p['gender'] ?? '') === 'female' ? $f : $m;
    $add($sel('p.id IN (SELECT CASE WHEN partner1_id=? THEN partner2_id ELSE partner1_id END FROM families WHERE partner1_id=? OR partner2_id=?)', [$personId, $personId, $personId]), static fn() => 'spouse', true);
    $add($sel('p.id IN (SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id=? OR f.partner2_id=?)', [$personId, $personId]), $gendered('son', 'daughter'), true);
    $add($sel('p.id IN (SELECT f.partner1_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=? UNION SELECT f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=?)', [$personId, $personId]), $gendered('father', 'mother'), false, 'peut-être ailleurs');
    $add($sel('p.id IN (SELECT fc2.child_id FROM family_children fc1 JOIN family_children fc2 ON fc2.family_id=fc1.family_id WHERE fc1.child_id=?)', [$personId]), $gendered('brother', 'sister'), false, 'peut-être ailleurs');
    return $out;
}

function evp_event_row(PDO $pdo, int $eventId): ?array
{
    $s = $pdo->prepare("SELECT e.id,e.scope,e.person_id,e.family_id,e.year,e.date_text,e.title,t.label AS type_label,t.gedcom_tag,pl.name AS place_name,p.first_name,p.last_name,p.gender
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id LEFT JOIN persons p ON p.id=e.person_id WHERE e.id=?");
    $s->execute([$eventId]);
    $r = $s->fetch(PDO::FETCH_ASSOC);
    return $r ?: null;
}

/** Peut-on partager cet événement ? '' si oui, sinon la phrase qui dit pourquoi. */
function evp_shareable(array $e): string
{
    if (($e['scope'] ?? '') !== 'person' || !(int) ($e['person_id'] ?? 0)) { return 'Un événement de couple est déjà sur la fiche des deux conjoints : partage plutôt un événement individuel (domicile, recensement…).'; }
    if (in_array(strtoupper((string) ($e['gedcom_tag'] ?? '')), EVP_PERSONAL_TAGS, true)) { return 'Une naissance, un baptême ou un décès est propre à une personne : ajoute plutôt des témoins.'; }
    return '';
}

/** l'événement est « modifié » : les calculs gardés qui lisent les événements (lib/calc_cache.php) sont refaits */
function evp_touch(PDO $pdo, int $eventId): void
{
    $pdo->prepare('UPDATE events SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$eventId]);
}

// ─── ↶ Annuler : l'état d'avant, gardé dans le journal ──────────────────────────────────────

/** Les ensembles qu'une écriture d'ici peut changer (clé → table et condition, jamais du texte reçu). */
function evp_undo_scopes(): array
{
    return [
        'evp_event' => ['event_participants', 'event_id=?'],
        'census_members' => ['census_members', 'census_id=?'],
        'census_member' => ['census_members', 'id=?'],
        'census_sources' => ['source_links', "entity_type='census' AND entity_id=?"],
        'source' => ['sources', 'id=?'],
    ];
}

/**
 * Garde l'état actuel de ces ensembles ([clé, valeur], …) ; renvoie le numéro à passer à evp_undo().
 * $created : des lignes que l'écriture va créer et que « ↶ Annuler » doit retirer ([table, id], tables de evp_undo_scopes()).
 */
function evp_undo_keep(PDO $pdo, string $summary, array $scopes, int $entityId = 0): int
{
    $map = evp_undo_scopes();
    $kept = [];
    foreach ($scopes as [$key, $value]) {
        if (!isset($map[$key])) { continue; }
        [$table, $where] = $map[$key];
        $s = $pdo->prepare("SELECT * FROM {$table} WHERE {$where}");
        $s->execute([$value]);
        $kept[] = [$key, $value, $s->fetchAll(PDO::FETCH_ASSOC)];
    }
    log_change($pdo, 'shared_undo', $entityId, 'snapshot', $summary, ['_scopes' => $kept]);
    return (int) $pdo->lastInsertId();
}

/** ↶ Annuler : chaque ensemble gardé revient tel qu'il était (les lignes ajoutées depuis s'en vont). */
function evp_undo(PDO $pdo, int $undoId): array
{
    $s = $pdo->prepare("SELECT * FROM change_log WHERE id=? AND entity_type='shared_undo' AND action='snapshot'");
    $s->execute([$undoId]);
    $row = $s->fetch(PDO::FETCH_ASSOC);
    if (!$row) { throw new RuntimeException('Rien à annuler.'); }
    $done = $pdo->prepare("SELECT 1 FROM change_log WHERE entity_type='shared_undo' AND action='restore' AND entity_id=? LIMIT 1");
    $done->execute([$undoId]);
    if ($done->fetchColumn()) { return ['already' => true]; }
    $before = json_decode((string) $row['before_json'], true) ?: [];
    $map = evp_undo_scopes();
    // d'abord les liens (citations, participants, membres), ensuite les sources qu'ils citaient
    $scopes = $before['_scopes'] ?? [];
    usort($scopes, static fn($a, $b) => ((string) $a[0] === 'source') <=> ((string) $b[0] === 'source'));
    foreach ($scopes as [$key, $value, $rows]) {
        if (!isset($map[$key])) { continue; }
        [$table, $where] = $map[$key];
        if ($key === 'evp_event') { assert_event_unlocked($pdo, (int) $value); }
        if (($key === 'census_members' || $key === 'census_sources') && function_exists('census_assert_unlocked') && record_exists($pdo, 'census_records', (int) $value)) { census_assert_unlocked($pdo, (int) $value); }
        if ($key !== 'source') { $pdo->prepare("DELETE FROM {$table} WHERE {$where}")->execute([$value]); }
        if ($key === 'evp_event') { evp_touch($pdo, (int) $value); }
    }
    foreach (array_reverse($scopes) as [$key, $value, $rows]) {
        if (!isset($map[$key])) { continue; }
        [$table, $where] = $map[$key];
        if ($key === 'source') {
            if (!$rows) { // créée par l'écriture : retirée si plus rien ne la cite
                $pdo->prepare("DELETE FROM sources WHERE id=? AND NOT EXISTS(SELECT 1 FROM source_links WHERE source_record_id=sources.id)")->execute([$value]);
            }
            foreach ($rows as $r) { insert_snapshot_row($pdo, 'sources', $r, true); }
        }
    }
    foreach ($scopes as [$key, $value, $rows]) {
        if (!isset($map[$key]) || $key === 'source') { continue; }
        foreach ($rows as $r) { insert_snapshot_row($pdo, $map[$key][0], $r, true); }
    }
    log_change($pdo, 'shared_undo', $undoId, 'restore', '↶ Annulé : ' . (string) $row['summary']);
    return ['undone' => true];
}

// ─── API ─────────────────────────────────────────────────────────────────────────────────

function evp_get(PDO $pdo, array $q): never
{
    $op = (string) ($q['op'] ?? '');
    if (str_starts_with($op, 'census_')) {
        require_once __DIR__ . '/recensements_foyer.php';
        json_response(rcf_get($pdo, $op, $q));
    }
    $eventId = safe_int($q['event_id'] ?? 0);
    $e = $eventId ? evp_event_row($pdo, $eventId) : null;
    if (!$e) { throw new LcndaBadInput('Événement introuvable'); }
    $parts = evp_participants_of($pdo, [$eventId])[$eventId] ?? [];
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    if ($kiosk) { $parts = array_values(array_filter($parts, static fn($p) => (int) $p['is_private'] === 0)); }
    $ownerId = (int) ($e['person_id'] ?? 0);
    $event = ['id' => $eventId, 'type_label' => $e['type_label'], 'gedcom_tag' => $e['gedcom_tag'], 'date_text' => $e['date_text'], 'year' => $e['year'], 'place_name' => $e['place_name'], 'title' => $e['title'],
        'owner_id' => $ownerId ?: null, 'owner_name' => $ownerId ? evp_name($e) : '', 'locked' => $ownerId ? person_is_locked($pdo, $ownerId) : false, 'not_shareable' => evp_shareable($e)];
    $list = array_map(static fn($p) => ['person_id' => (int) $p['person_id'], 'name' => $p['name'], 'role' => $p['role'], 'role_label' => $p['role_label'], 'note' => $p['note']], $parts);
    if ($op === 'suggest') {
        $year = $e['year'] !== null && $e['year'] !== '' ? (int) $e['year'] : null;
        json_response(['event' => $event, 'suggestions' => $ownerId ? evp_household_of($pdo, $ownerId, $year, array_column($list, 'person_id')) : []]);
    }
    json_response(['event' => $event, 'participants' => $list, 'roles' => evp_roles()]);
}

function evp_post(PDO $pdo, array $d): array
{
    $op = (string) ($d['op'] ?? '');
    if (str_starts_with($op, 'census_')) {
        require_once __DIR__ . '/recensements_foyer.php';
        return rcf_post($pdo, $op, $d);
    }
    return match ($op) {
        'save' => evp_save($pdo, $d),
        'leave' => evp_leave($pdo, $d),
        'undo' => evp_undo($pdo, safe_int($d['undo_id'] ?? 0)),
        default => throw new LcndaBadInput('Action inconnue'),
    };
}

/** Les participants d'un événement, en une fois (la liste envoyée remplace l'ancienne). */
function evp_save(PDO $pdo, array $d): array
{
    $eventId = safe_int($d['event_id'] ?? 0);
    $e = $eventId ? evp_event_row($pdo, $eventId) : null;
    if (!$e) { throw new RuntimeException('Événement introuvable'); }
    assert_event_unlocked($pdo, $eventId);
    $rows = is_array($d['participants'] ?? null) ? $d['participants'] : [];
    if ($rows && ($why = evp_shareable($e)) !== '') { throw new RuntimeException($why); }
    if (count($rows) > 200) { throw new LcndaBadInput('Trop de participants.'); }
    evp_ensure($pdo);
    $ownerId = (int) $e['person_id'];
    $want = [];
    foreach (array_values($rows) as $i => $r) {
        if (!is_array($r)) { continue; }
        $pid = safe_int($r['person_id'] ?? 0);
        if (!$pid || $pid === $ownerId || isset($want[$pid])) { continue; }
        if (!person_exists($pdo, $pid)) { throw new RuntimeException('Personne introuvable : la fiche a peut-être été supprimée.'); }
        $want[$pid] = ['role' => evp_clean_role($r['role'] ?? 'other'), 'role_label' => mb_substr(safe_text($r['role_label'] ?? ''), 0, 80), 'note' => mb_substr(safe_text($r['note'] ?? ''), 0, 500), 'position' => $i];
    }
    $cur = $pdo->prepare('SELECT person_id,role,role_label,note FROM event_participants WHERE event_id=? ORDER BY position,id');
    $cur->execute([$eventId]);
    $before = [];
    foreach ($cur->fetchAll(PDO::FETCH_ASSOC) as $r) { $before[(int) $r['person_id']] = $r; }
    $added = array_diff_key($want, $before); $removed = array_diff_key($before, $want);
    $changed = $added || $removed;
    foreach ($want as $pid => $w) { if (isset($before[$pid]) && ($before[$pid]['role'] !== $w['role'] || $before[$pid]['note'] !== $w['note'] || $before[$pid]['role_label'] !== $w['role_label'])) { $changed = true; } }
    if (!$changed && array_keys($want) === array_keys($before)) { return ['event_id' => $eventId, 'count' => count($want), 'unchanged' => true]; }
    foreach (array_keys($added + $removed) as $pid) { assert_person_unlocked($pdo, (int) $pid); }
    $undo = evp_undo_keep($pdo, 'Participants de l’événement « ' . $e['type_label'] . ' »', [['evp_event', $eventId]], $eventId);
    $pdo->prepare('DELETE FROM event_participants WHERE event_id=?')->execute([$eventId]);
    $ins = $pdo->prepare('INSERT INTO event_participants(event_id,person_id,role,role_label,note,position) VALUES(?,?,?,?,?,?)');
    foreach ($want as $pid => $w) { $ins->execute([$eventId, $pid, $w['role'], $w['role_label'], $w['note'], $w['position']]); }
    evp_touch($pdo, $eventId);
    log_change($pdo, 'event', $eventId, 'participants', 'Participants de l’événement « ' . $e['type_label'] . ' » : ' . count($want), ['participants' => array_values($before)], ['participants' => array_map(static fn($pid, $w) => ['person_id' => $pid] + $w, array_keys($want), $want)]);
    return ['event_id' => $eventId, 'count' => count($want), 'added' => count($added), 'removed' => count($removed), 'undo_id' => $undo];
}

/** « Retirer de cet événement » depuis la fiche d'un participant (l'événement reste pour les autres). */
function evp_leave(PDO $pdo, array $d): array
{
    $eventId = safe_int($d['event_id'] ?? 0); $pid = safe_int($d['person_id'] ?? 0);
    if (!evp_ready($pdo)) { throw new RuntimeException('Cette personne ne participe pas à cet événement.'); }
    $s = $pdo->prepare('SELECT 1 FROM event_participants WHERE event_id=? AND person_id=?'); $s->execute([$eventId, $pid]);
    if (!$s->fetchColumn()) { throw new RuntimeException('Cette personne ne participe pas à cet événement.'); }
    assert_event_unlocked($pdo, $eventId); assert_person_unlocked($pdo, $pid);
    $e = evp_event_row($pdo, $eventId);
    $undo = evp_undo_keep($pdo, 'Retrait de l’événement « ' . ($e['type_label'] ?? '') . ' »', [['evp_event', $eventId]], $eventId);
    $pdo->prepare('DELETE FROM event_participants WHERE event_id=? AND person_id=?')->execute([$eventId, $pid]);
    evp_touch($pdo, $eventId);
    log_change($pdo, 'event', $eventId, 'participants', 'Retrait d’un participant de l’événement « ' . ($e['type_label'] ?? '') . ' »');
    return ['event_id' => $eventId, 'undo_id' => $undo];
}

// ─── fiche supprimée, fusionnée ; événement supprimé ─────────────────────────────────────────

/**
 * Avant de supprimer une fiche (api.php delete_person) : un événement partagé dont elle est la personne principale passe
 * au premier participant (il reste sur les autres fiches) ; elle y reste participante, pour que « Restaurer » la remette.
 */
function evp_before_person_delete(PDO $pdo, int $personId): void
{
    if (!evp_ready($pdo)) { return; }
    $s = $pdo->prepare('SELECT DISTINCT e.id FROM events e JOIN event_participants ep ON ep.event_id=e.id WHERE e.person_id=?');
    $s->execute([$personId]);
    foreach (array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)) as $eid) {
        $n = $pdo->prepare('SELECT person_id FROM event_participants WHERE event_id=? AND person_id<>? ORDER BY position,id LIMIT 1');
        $n->execute([$eid, $personId]);
        $next = (int) $n->fetchColumn();
        if (!$next) { continue; }
        $pdo->prepare('DELETE FROM event_participants WHERE event_id=? AND person_id=?')->execute([$eid, $next]);
        $pdo->prepare('UPDATE events SET person_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$next, $eid]);
        $pdo->prepare("INSERT OR IGNORE INTO event_participants(event_id,person_id,role,position) VALUES(?,?,'other',0)")->execute([$eid, $personId]);
        log_change($pdo, 'event', $eid, 'participants', 'Événement partagé : passé à un autre participant avant la suppression d’une fiche');
    }
}

/** Après une fusion (api.php merge_people) : la fiche gardée n'est pas participante de ses propres événements. */
function evp_after_merge(PDO $pdo, int $target): void
{
    if (!evp_ready($pdo)) { return; }
    $pdo->prepare('DELETE FROM event_participants WHERE person_id=? AND event_id IN (SELECT id FROM events WHERE person_id=?)')->execute([$target, $target]);
}

/** Les participants d'un événement, pour l'instantané de sa suppression (api.php delete_event) */
function evp_rows_for_event(PDO $pdo, int $eventId): array
{
    if (!evp_ready($pdo)) { return []; }
    $s = $pdo->prepare('SELECT * FROM event_participants WHERE event_id=? ORDER BY position,id');
    $s->execute([$eventId]);
    return $s->fetchAll(PDO::FETCH_ASSOC);
}

function evp_restore_rows(PDO $pdo, array $rows): void
{
    if (!$rows) { return; }
    evp_ensure($pdo);
    foreach ($rows as $r) { if (is_array($r) && record_exists($pdo, 'persons', (int) ($r['person_id'] ?? 0))) { insert_snapshot_row($pdo, 'event_participants', $r, true); } }
}

// ─── GEDCOM ─────────────────────────────────────────────────────────────────────────────

/**
 * Pour export_gedcom (lib/gedcom.php) : [$sharedOf, $sharedMark, $censusOf]
 *  - $sharedOf[pid] : [[event_id, role, role_label]…] les événements où cette fiche participe (un fait de plus sous elle)
 *  - $sharedMark[event_id] : l'événement a des participants (marque « _SHARED » sous celui de la personne principale)
 *  - $censusOf[pid] : ses recensements (une ligne CENS par membre relié, citant la même source)
 * Jamais une fiche cachée (vivante, confidentielle), ni un événement d'une fiche cachée.
 */
function evp_gedcom_export_data(PDO $pdo, array $visible, array $hidden, array $hiddenEvent): array
{
    $sharedOf = []; $sharedMark = []; $censusOf = [];
    if (evp_ready($pdo)) {
        foreach ($pdo->query("SELECT ep.event_id,ep.person_id,ep.role,ep.role_label,e.person_id AS owner FROM event_participants ep JOIN events e ON e.id=ep.event_id WHERE e.scope='person' ORDER BY ep.event_id,ep.position,ep.id") as $r) {
            $eid = (int) $r['event_id']; $pid = (int) $r['person_id']; $owner = (int) $r['owner'];
            if (isset($hiddenEvent[$eid]) || !isset($visible[$owner]) || isset($hidden[$owner])) { continue; }
            if (!isset($visible[$pid]) || isset($hidden[$pid]) || $pid === $owner) { continue; }
            $sharedOf[$pid][] = [$eid, (string) $r['role'], (string) $r['role_label']];
            $sharedMark[$eid] = true;
        }
    }
    $hasRole = in_array('role', array_column($pdo->query('PRAGMA table_info(census_members)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $rows = $pdo->query('SELECT cr.id AS census_id,cr.year,cr.date_text,cr.status,cr.is_special,cr.address,cr.notes,cr.place_id,
            pl.name AS place_name,pl.subdivision,pl.county,pl.state,pl.country,pl.admin4_code,pl.latitude,pl.longitude,
            cm.id AS member_id,cm.person_id,cm.first_name,cm.display_name,cm.age_text,cm.birth_place,cm.occupation,cm.employer,cm.nationality,cm.household_position,cm.personal_status,cm.is_primary' . ($hasRole ? ',cm.role' : ",'' AS role") . '
        FROM census_records cr JOIN census_members cm ON cm.census_id=cr.id LEFT JOIN places pl ON pl.id=cr.place_id
        WHERE cr.status=\'found\' ORDER BY cr.year,cr.id,cm.is_primary DESC,cm.id')->fetchAll(PDO::FETCH_ASSOC);
    $byCensus = [];
    foreach ($rows as $r) { $byCensus[(int) $r['census_id']][] = $r; }
    foreach ($byCensus as $cid => $members) {
        // le chef de ménage (ou le membre principal) : nommé dans la note, seulement s'il part dans le fichier sans être caché
        $head = null;
        foreach ($members as $m) { if (($m['role'] ?? '') === 'head') { $head = $m; break; } }
        $head ??= $members[0];
        $headName = (int) $head['person_id'] && isset($visible[(int) $head['person_id']]) && !isset($hidden[(int) $head['person_id']]) ? trim($head['first_name'] . ' ' . $head['display_name']) : '';
        $others = [];
        foreach ($members as $m) { if (!(int) $m['person_id']) { $others[] = array_intersect_key($m, array_flip(['first_name', 'display_name', 'age_text', 'birth_place', 'occupation', 'employer', 'nationality', 'household_position', 'personal_status', 'role'])); } }
        $first = true;
        foreach ($members as $m) {
            $pid = (int) $m['person_id'];
            if (!$pid || !isset($visible[$pid]) || isset($hidden[$pid])) { continue; }
            $m['head_name'] = $pid === (int) $head['person_id'] ? '' : $headName;
            $m['others'] = $first && !$hidden ? $others : []; // les membres sans fiche : une seule fois (jamais dans un fichier « pour partager »)
            $first = false;
            $censusOf[$pid][] = $m;
        }
    }
    return [$sharedOf, $sharedMark, $censusOf];
}

/**
 * Import GEDCOM (lib/gedcom.php) : les faits marqués « _SHARED » à l'export se retrouvent.
 *  - « E12 » : un seul événement, celui de la personne principale ; les copies des autres deviennent des participants ;
 *  - « C7 »  : un recensement (🏠 foyer) avec un membre par fiche ; la citation de la 1re copie devient celle du foyer.
 * $items : [['key' => …, 'event_id' => …, 'person_id' => …, 'data' => [...]]…]
 */
function evp_gedcom_import_regroup(PDO $pdo, array $items, array &$stats): void
{
    $groups = [];
    foreach ($items as $it) { $k = (string) $it['key']; if (preg_match('/^[EC]\d+$/', $k) && (int) $it['event_id'] && (int) $it['person_id']) { $groups[$k][] = $it; } }
    $dropEvent = static function (int $eid) use ($pdo): void {
        foreach (['source_links', 'media_links', 'notes', 'label_links'] as $t) { $pdo->prepare("DELETE FROM {$t} WHERE entity_type='event' AND entity_id=?")->execute([$eid]); }
        $pdo->prepare('DELETE FROM event_witnesses WHERE event_id=?')->execute([$eid]);
        $pdo->prepare('DELETE FROM events WHERE id=?')->execute([$eid]);
    };
    foreach ($groups as $key => $list) {
        if ($key[0] === 'E') {
            if (count($list) < 2) { continue; }
            evp_ensure($pdo);
            $main = null;
            foreach ($list as $it) { if (($it['data']['role'] ?? '') === 'principal') { $main = $it; break; } }
            $main ??= $list[0];
            $ins = $pdo->prepare('INSERT OR IGNORE INTO event_participants(event_id,person_id,role,role_label,position) VALUES(?,?,?,?,?)');
            $pos = 0;
            foreach ($list as $it) {
                if ($it === $main || (int) $it['person_id'] === (int) $main['person_id']) { continue; }
                $ins->execute([(int) $main['event_id'], (int) $it['person_id'], evp_clean_role($it['data']['role'] ?? 'other'), mb_substr((string) ($it['data']['role_label'] ?? ''), 0, 80), $pos++]);
                $dropEvent((int) $it['event_id']);
            }
            $stats['shared_events'] = ($stats['shared_events'] ?? 0) + 1;
            continue;
        }
        // 🏠 recensement
        require_once __DIR__ . '/recensements_foyer.php';
        census_ensure($pdo);
        $first = $list[0];
        $ev = $pdo->prepare('SELECT year,place_id,address FROM events WHERE id=?'); $ev->execute([(int) $first['event_id']]); $e = $ev->fetch(PDO::FETCH_ASSOC) ?: [];
        $d0 = $first['data'];
        $year = (int) ($d0['year'] ?? 0) ?: (int) ($e['year'] ?? 0);
        if ($year < 1700 || $year > 2100) { continue; }
        $status = in_array($d0['status'] ?? '', ['todo', 'found', 'not_found'], true) ? $d0['status'] : 'found';
        $pdo->prepare('INSERT INTO census_records(year,date_text,is_special,status,address,place_id,notes) VALUES(?,?,?,?,?,?,?)')
            ->execute([$year, mb_substr((string) ($d0['date_text'] ?? ''), 0, 200), (int) ($d0['is_special'] ?? 0) ? 1 : 0, $status, (string) ($e['address'] ?? ''), $e['place_id'] ?? null, mb_substr((string) ($d0['notes'] ?? ''), 0, 5000)]);
        $cid = (int) $pdo->lastInsertId();
        $mem = $pdo->prepare('INSERT INTO census_members(census_id,person_id,first_name,display_name,age_text,birth_place,occupation,employer,nationality,household_position,personal_status,role,is_primary) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)');
        $txt = static fn(array $d, string $k): string => mb_substr(trim((string) ($d[$k] ?? '')), 0, 300);
        $primarySet = false;
        foreach ($list as $it) {
            $d = $it['data'];
            $pn = $pdo->prepare('SELECT first_name,last_name FROM persons WHERE id=?'); $pn->execute([(int) $it['person_id']]); $p = $pn->fetch(PDO::FETCH_ASSOC) ?: [];
            $prim = !$primarySet && (int) ($d['is_primary'] ?? 0) ? 1 : 0;
            $primarySet = $primarySet || $prim === 1;
            $mem->execute([$cid, (int) $it['person_id'], (string) ($p['first_name'] ?? ''), (string) ($p['last_name'] ?? ''), $txt($d, 'age_text'), $txt($d, 'birth_place'), $txt($d, 'occupation'), $txt($d, 'employer'), $txt($d, 'nationality'), $txt($d, 'household_position'), $txt($d, 'personal_status'), isset(evp_roles()[(string) ($d['role'] ?? '')]) ? (string) $d['role'] : '', $prim]);
            foreach (is_array($d['others'] ?? null) ? $d['others'] : [] as $o) {
                if (!is_array($o) || ($txt($o, 'display_name') === '' && $txt($o, 'first_name') === '')) { continue; }
                $mem->execute([$cid, null, $txt($o, 'first_name'), $txt($o, 'display_name'), $txt($o, 'age_text'), $txt($o, 'birth_place'), $txt($o, 'occupation'), $txt($o, 'employer'), $txt($o, 'nationality'), $txt($o, 'household_position'), $txt($o, 'personal_status'), isset(evp_roles()[(string) ($o['role'] ?? '')]) ? (string) $o['role'] : '', 0]);
            }
        }
        if (!$primarySet) { $pdo->prepare('UPDATE census_members SET is_primary=1 WHERE id=(SELECT min(id) FROM census_members WHERE census_id=? AND person_id IS NOT NULL)')->execute([$cid]); }
        // la citation (et les médias) de la 1re copie deviennent ceux du foyer ; les copies s'en vont
        $pdo->prepare("UPDATE source_links SET entity_type='census',entity_id=? WHERE entity_type='event' AND entity_id=?")->execute([$cid, (int) $first['event_id']]);
        $pdo->prepare("UPDATE OR IGNORE media_links SET entity_type='census',entity_id=? WHERE entity_type='event' AND entity_id=?")->execute([$cid, (int) $first['event_id']]);
        foreach ($list as $it) { $dropEvent((int) $it['event_id']); }
        $stats['census_records'] = ($stats['census_records'] ?? 0) + 1;
    }
}
