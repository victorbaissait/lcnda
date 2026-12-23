<?php
declare(strict_types=1);

/**
 * 🧩 Nouveaux widgets du tableau de bord, 2ᵉ moitié de « Encore 24 idées » (maquette docs/design/widgets-partout.html, section 8 ;
 * écran : assets/js/heritage-widgets-nouveaux3.js). Ici, seulement ce qui doit se calculer sur le serveur, en LECTURE SEULE
 * (aucune table créée, aucune écriture : db_table_exists avant chaque table facultative). Chaque calcul reprend un outil qui existe :
 *
 * GET api.php?action=widgets_nouveaux3&w=…
 *   enquetes    🕵️ les enquêtes ouvertes (investigations, comme investigations_data) et leur prochaine étape : « 🎯 Ma prochaine action »
 *               du bloc « Prochaine étape conseillée » (investigation_extras.perso, bloc 'next'), sinon la première piste à explorer
 *   courriers   📬 le Registre de courriers : envoyés, ni « Réponse reçue » ni « fait » (comme semaine_courriers), avec le nombre de jours
 *   visite      🏛 le Planificateur de visite d'archives : la prochaine visite datée pas encore faite, et ses cotes (archive_visit_items)
 *   portraits   🖼 les ancêtres directs (sosa_positions, depuis &root= ou la personne de départ) sans portrait (persons.portrait_media_id)
 *   lieux       📷 les lieux des ancêtres directs sans aucune image (media.place_id) ; &place_id= ou &city= : du plus proche au plus loin
 *   question    🎙 une question pas encore répondue des Questions aux proches (family_questionnaires préparés ou envoyés) : &day= &skip=
 *   actes       📂 les actes de naissance et de mariage qui deviennent communicables à tous en &year= (recent_acts de lib/heritage_more.php :
 *               75 ans, code du patrimoine L213-2)
 *   montrables  🔓 les fiches cachées aux invités par la règle des vivants probables (gedcom_share_hidden, la même que df_hidden_people
 *               et le mode consultation) qui en sortiront d'ici &years= ans, avec l'année
 *
 * Confidentialité : une fiche (ou un événement) confidentielle n'apparaît jamais ; en mode consultation et pour un appareil invité
 * (kiosk_state), ni les vivants ni les vivants probables (df_hidden_people), et les widgets d'organisation personnelle (enquêtes,
 * courriers, visite, question, fiches bientôt montrables) ne répondent pas du tout (['locked' => true]).
 */

require_once __DIR__ . '/dates_feter.php';

function w3_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

function w3_has_col(PDO $pdo, string $t, string $c): bool
{
    $s = $pdo->prepare('SELECT 1 FROM pragma_table_info(?) WHERE name=?'); $s->execute([$t, $c]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    return $ok;
}

/** les fiches à ne pas montrer : confidentielles toujours ; en consultation aussi les vivants (et vivants probables) */
function w3_hidden(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) { return $cache; }
    if (w3_kiosk()) {
        try { return $cache = array_fill_keys(array_map('intval', array_keys(df_hidden_people($pdo))), true); }
        catch (Throwable $_) { return $cache = array_fill_keys(array_map('intval', $pdo->query('SELECT id FROM persons')->fetchAll(PDO::FETCH_COLUMN)), true); } // dans le doute, personne
    }
    return $cache = w3_has_col($pdo, 'persons', 'is_private')
        ? array_fill_keys(array_map('intval', $pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1')->fetchAll(PDO::FETCH_COLUMN)), true) : [];
}

function w3_fold(string $s): string
{
    $s = mb_strtolower(trim($s));
    $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', $t !== false && $t !== '' ? $t : $s));
}

/** « AAAA-MM-JJ » et une vraie date (une date tapée de travers, « 2026-13-40 », ferait planter DateTimeImmutable) */
function w3_date_ok(string $d): bool { return (bool) preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $d, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]); }

function w3_str(array $q, string $k, int $max = 120): string { return trim(mb_substr(is_scalar($q[$k] ?? null) ? (string) $q[$k] : '', 0, $max)); }

/** nom affiché et années (naissance – décès) de quelques fiches */
function w3_people(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    $out = [];
    foreach (array_chunk($ids, 400) as $chunk) {
        $s = $pdo->prepare("SELECT p.id, trim(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) AS name,
                (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year IS NOT NULL) AS by,
                (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.year IS NOT NULL) AS dy
            FROM persons p WHERE p.id IN (" . implode(',', array_fill(0, count($chunk), '?')) . ')');
        $s->execute($chunk);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'by' => $r['by'] !== null ? (int) $r['by'] : null, 'dy' => $r['dy'] !== null ? (int) $r['dy'] : null]; }
        $s->closeCursor();
    }
    return $out;
}

function w3_get(PDO $pdo, array $q): array
{
    $w = is_scalar($q['w'] ?? null) ? (string) $q['w'] : '';
    $personal = ['enquetes', 'courriers', 'visite', 'question', 'montrables'];
    if (in_array($w, $personal, true) && w3_kiosk()) { return ['locked' => true]; } // 🔒 organisation personnelle : jamais pour un invité ni en consultation
    return match ($w) {
        'enquetes' => w3_enquetes($pdo, $q),
        'courriers' => w3_courriers($pdo, $q),
        'visite' => w3_visite($pdo),
        'portraits' => w3_portraits($pdo, $q),
        'lieux' => w3_lieux($pdo, $q),
        'question' => w3_question($pdo, $q),
        'actes' => w3_actes($pdo, $q),
        'montrables' => w3_montrables($pdo, $q),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}

/* ═════════════ 🕵️ mes enquêtes en cours ═════════════ */
function w3_enquetes(PDO $pdo, array $q): array
{
    $limit = max(1, min(30, safe_int($q['limit'] ?? 6) ?: 6));
    if (!db_table_exists($pdo, 'investigations')) { return ['items' => [], 'total' => 0]; }
    $rows = $pdo->query("SELECT i.id, i.title, i.person_id, i.updated_at, trim(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) AS person_name
        FROM investigations i JOIN persons p ON p.id=i.person_id WHERE i.status='open' ORDER BY i.updated_at DESC, i.id DESC")->fetchAll(PDO::FETCH_ASSOC);
    if (function_exists('enqm_filter_rows')) { $rows = enqm_filter_rows($pdo, $rows); } // 🔐 lib/enquete_modeles.php
    $hidden = w3_hidden($pdo);
    $rows = array_values(array_filter($rows, static fn($r) => empty($r['enq_conf']) && !isset($hidden[(int) $r['person_id']]))); // 🔐 ni enquête ni fiche confidentielle
    $total = count($rows);
    $rows = array_slice($rows, 0, $limit);
    $hasEx = db_table_exists($pdo, 'investigation_extras') && w3_has_col($pdo, 'investigation_extras', 'perso');
    $ex = $hasEx ? $pdo->prepare('SELECT perso FROM investigation_extras WHERE investigation_id=?') : null;
    $lead = $pdo->prepare("SELECT title FROM investigation_items WHERE investigation_id=? AND status IN ('to_explore_priority','to_explore','promising')
        ORDER BY CASE status WHEN 'to_explore_priority' THEN 0 WHEN 'promising' THEN 1 ELSE 2 END, id LIMIT 1");
    $cnt = $pdo->prepare("SELECT count(*) FROM investigation_items WHERE investigation_id=? AND status IN ('to_explore_priority','to_explore','promising')");
    $out = [];
    foreach ($rows as $r) {
        $id = (int) $r['id']; $next = null;
        if ($ex) {
            $ex->execute([$id]); $perso = json_decode((string) ($ex->fetchColumn() ?: ''), true); $ex->closeCursor();
            foreach (is_array($perso['custom'] ?? null) ? $perso['custom'] : [] as $c) {
                if (!is_array($c) || ($c['kind'] ?? '') !== 'next') { continue; }
                $t = is_array($c['tasks'] ?? null) ? ($c['tasks'][0] ?? null) : null;
                if (is_array($t) && trim((string) ($t['t'] ?? '')) !== '' && empty($t['done'])) { $next = ['kind' => 'mine', 'text' => mb_substr(trim((string) $t['t']), 0, 200), 'date' => (string) ($t['d'] ?? '')]; break; }
            }
        }
        $lead->execute([$id]); $l = $lead->fetchColumn(); $lead->closeCursor();
        $cnt->execute([$id]); $open = (int) $cnt->fetchColumn(); $cnt->closeCursor();
        if (!$next && $l !== false && trim((string) $l) !== '') { $next = ['kind' => 'lead', 'text' => mb_substr(trim((string) $l), 0, 200), 'date' => '']; }
        $out[] = ['id' => $id, 'title' => (string) $r['title'], 'person_id' => (int) $r['person_id'], 'person' => (string) $r['person_name'], 'updated_at' => (string) $r['updated_at'], 'next' => $next, 'open_leads' => $open];
    }
    return ['items' => $out, 'total' => $total];
}

/* ═════════════ 📬 réponses attendues ═════════════ */
function w3_courriers(PDO $pdo, array $q): array
{
    $limit = max(1, min(30, safe_int($q['limit'] ?? 6) ?: 6));
    if (!db_table_exists($pdo, 'courriers')) { return ['items' => [], 'total' => 0]; }
    $orgs = function_exists('courrier_organismes') ? courrier_organismes() : [];
    $where = "COALESCE(fait,0)=0 AND statut<>'reponse_recue' AND trim(COALESCE(date_envoi,''))<>''";
    $total = (int) $pdo->query("SELECT count(*) FROM courriers WHERE $where")->fetchColumn();
    $s = $pdo->prepare("SELECT id, organisme, destinataire, objet, date_envoi, relance_date FROM courriers WHERE $where ORDER BY substr(date_envoi,1,10) ASC, id ASC LIMIT ?");
    $s->bindValue(1, $limit, PDO::PARAM_INT); $s->execute();
    $today = new DateTimeImmutable('today'); $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $c) {
        $d = substr((string) $c['date_envoi'], 0, 10);
        $days = w3_date_ok($d) ? (int) (new DateTimeImmutable($d))->diff($today)->format('%r%a') : null;
        $rel = substr((string) $c['relance_date'], 0, 10);
        $out[] = ['id' => (int) $c['id'], 'to' => trim((string) $c['destinataire']), 'subject' => trim((string) $c['objet']), 'org' => (string) ($orgs[$c['organisme']] ?? ''), 'sent' => $d, 'days' => $days,
            'relance' => $rel, 'late' => $rel !== '' && $rel <= $today->format('Y-m-d')];
    }
    return ['items' => $out, 'total' => $total];
}

/* ═════════════ 🏛 ma prochaine visite aux archives ═════════════ */
function w3_visite(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'archive_visit_plans')) { return ['visit' => null, 'undated' => 0]; }
    $done = w3_has_col($pdo, 'archive_visit_plans', 'done_at') ? "COALESCE(v.done_at,'')='' AND " : '';
    $today = date('Y-m-d');
    // seulement une vraie date AAAA-MM-JJ (une date tapée de travers ne fait pas planter le widget : elle est sautée)
    $dated = "substr(v.visit_date,1,10) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'";
    $s = $pdo->prepare("SELECT v.* FROM archive_visit_plans v WHERE {$done}$dated AND substr(v.visit_date,1,10)>=? ORDER BY substr(v.visit_date,1,10), v.id LIMIT 50");
    $s->execute([$today]); $v = null;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $row) { if (w3_date_ok(substr((string) $row['visit_date'], 0, 10))) { $v = $row; break; } }
    $undated = (int) $pdo->query("SELECT count(*) FROM archive_visit_plans v WHERE {$done}v.visit_date=''")->fetchColumn();
    $later = 0;
    if ($v) { $c = $pdo->prepare("SELECT count(*) FROM archive_visit_plans v WHERE {$done}$dated AND substr(v.visit_date,1,10)>=? AND v.id<>?"); $c->execute([$today, (int) $v['id']]); $later = (int) $c->fetchColumn(); }
    if (!$v) { return ['visit' => null, 'undated' => $undated, 'later' => 0]; }
    $it = $pdo->prepare("SELECT archive_reference, title, place_label, checked FROM archive_visit_items WHERE visit_id=? ORDER BY checked, archive_reference COLLATE NOCASE, id");
    $it->execute([(int) $v['id']]); $items = $it->fetchAll(PDO::FETCH_ASSOC);
    $d = substr((string) $v['visit_date'], 0, 10);
    return ['visit' => ['id' => (int) $v['id'], 'title' => trim((string) $v['title']), 'center' => trim((string) $v['archive_center']), 'date' => $d,
        'days' => (int) (new DateTimeImmutable('today'))->diff(new DateTimeImmutable($d))->format('%r%a'), 'hours' => trim((string) $v['opening_hours']), 'closure' => trim((string) $v['closure_notice']),
        'count' => count($items), 'checked' => count(array_filter($items, static fn($i) => (int) $i['checked'] === 1)),
        'cotes' => array_map(static fn($i) => ['ref' => trim((string) $i['archive_reference']), 'title' => trim((string) $i['title']), 'place' => trim((string) $i['place_label']), 'checked' => (int) $i['checked'] === 1], array_slice($items, 0, 8))],
        'undated' => $undated, 'later' => $later];
}

/* ═════════════ 🖼 portraits manquants ═════════════ */
function w3_root(PDO $pdo, array $q): int
{
    $root = function_exists('dashboard_sosa_root') ? dashboard_sosa_root($pdo, max(0, safe_int($q['root'] ?? 0))) : false;
    return $root ? (int) $root['id'] : 0;
}

function w3_ancestors(PDO $pdo, int $root, int $maxGen = 12): array
{
    if (!$root || !function_exists('sosa_positions')) { return []; }
    $pos = sosa_positions($pdo, $root, 20000)['positions'] ?? [];
    ksort($pos, SORT_NUMERIC);
    $out = []; // person_id => plus petit numéro sosa
    foreach ($pos as $n => $pid) { if ($n >= 2 && $n < (1 << $maxGen) && !isset($out[(int) $pid])) { $out[(int) $pid] = (int) $n; } }
    return $out;
}

function w3_portraits(PDO $pdo, array $q): array
{
    $limit = max(1, min(30, safe_int($q['limit'] ?? 6) ?: 6));
    $root = w3_root($pdo, $q);
    if (!$root) { return ['items' => [], 'total' => 0, 'ancestors' => 0]; }
    $anc = w3_ancestors($pdo, $root);
    $hidden = w3_hidden($pdo);
    $anc = array_filter($anc, static fn($n, $pid) => !isset($hidden[$pid]), ARRAY_FILTER_USE_BOTH);
    if (!$anc) { return ['items' => [], 'total' => 0, 'ancestors' => 0]; }
    $with = [];
    foreach (array_chunk(array_keys($anc), 400) as $chunk) {
        $s = $pdo->query('SELECT p.id FROM persons p WHERE p.id IN (' . implode(',', $chunk) . ') AND p.portrait_media_id IS NOT NULL AND p.portrait_media_id IN (SELECT id FROM media)');
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $id) { $with[(int) $id] = true; }
    }
    $miss = array_filter($anc, static fn($n, $pid) => !isset($with[$pid]), ARRAY_FILTER_USE_BOTH);
    asort($miss, SORT_NUMERIC);
    $total = count($miss);
    $pick = array_slice($miss, 0, $limit, true);
    $people = w3_people($pdo, array_keys($pick));
    $out = [];
    foreach ($pick as $pid => $n) {
        $p = $people[$pid] ?? null; if (!$p) { continue; }
        $out[] = $p + ['sosa' => $n, 'generation' => (int) floor(log($n, 2)) + 1];
    }
    return ['items' => $out, 'total' => $total, 'ancestors' => count($anc), 'with' => count($with)];
}

/* ═════════════ 📷 lieux à photographier ═════════════ */
function w3_km(float $a1, float $o1, float $a2, float $o2): float
{
    $r = 6371.0; $dl = deg2rad($a2 - $a1); $do = deg2rad($o2 - $o1);
    $h = sin($dl / 2) ** 2 + cos(deg2rad($a1)) * cos(deg2rad($a2)) * sin($do / 2) ** 2;
    return 2 * $r * asin(min(1.0, sqrt($h)));
}

function w3_lieux(PDO $pdo, array $q): array
{
    $limit = max(1, min(30, safe_int($q['limit'] ?? 6) ?: 6));
    $root = w3_root($pdo, $q);
    $anc = $root ? w3_ancestors($pdo, $root) : [];
    $hidden = w3_hidden($pdo);
    $anc = array_filter($anc, static fn($n, $pid) => !isset($hidden[$pid]), ARRAY_FILTER_USE_BOTH);
    // le centre : un lieu choisi, ou « ma commune » (sa ville de 📮 Mes courriers) retrouvée par son nom parmi les lieux placés
    $center = null; $placeId = max(0, safe_int($q['place_id'] ?? 0)); $city = w3_str($q, 'city');
    if ($placeId) { $s = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE id=? AND latitude IS NOT NULL AND longitude IS NOT NULL'); $s->execute([$placeId]); $center = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor(); }
    elseif ($city !== '') {
        $want = w3_fold($city);
        foreach ($pdo->query('SELECT id, name, latitude, longitude FROM places WHERE latitude IS NOT NULL AND longitude IS NOT NULL ORDER BY id') as $p) { if (w3_fold((string) $p['name']) === $want) { $center = $p; break; } }
    }
    if (!$anc) { return ['items' => [], 'total' => 0, 'center' => $center ? ['id' => (int) $center['id'], 'name' => (string) $center['name']] : null, 'city_unknown' => $city !== '' && !$center, 'unplaced' => 0]; }
    $priv = w3_has_col($pdo, 'events', 'is_private') ? ' AND COALESCE(e.is_private,0)=0' : '';
    $by = []; // place_id => [sosa min, personnes]
    foreach (array_chunk(array_keys($anc), 400) as $chunk) {
        $in = implode(',', $chunk);
        $s = $pdo->query("SELECT e.place_id, e.person_id AS pid FROM events e WHERE e.place_id IS NOT NULL AND e.person_id IN ($in)$priv
            UNION ALL SELECT e.place_id, f.partner1_id FROM events e JOIN families f ON f.id=e.family_id WHERE e.place_id IS NOT NULL AND f.partner1_id IN ($in)$priv
            UNION ALL SELECT e.place_id, f.partner2_id FROM events e JOIN families f ON f.id=e.family_id WHERE e.place_id IS NOT NULL AND f.partner2_id IN ($in)$priv");
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $pl = (int) $r['place_id']; $pid = (int) $r['pid']; if (!isset($anc[$pid])) { continue; }
            $g = &$by[$pl]; if (!$g) { $g = ['sosa' => $anc[$pid], 'people' => []]; }
            $g['sosa'] = min($g['sosa'], $anc[$pid]); $g['people'][$pid] = $anc[$pid]; unset($g);
        }
    }
    if (!$by) { return ['items' => [], 'total' => 0, 'center' => $center ? ['id' => (int) $center['id'], 'name' => (string) $center['name']] : null, 'city_unknown' => $city !== '' && !$center, 'unplaced' => 0]; }
    $hasPlace = w3_has_col($pdo, 'media', 'place_id');
    $withImg = [];
    if ($hasPlace) { foreach ($pdo->query("SELECT DISTINCT place_id FROM media WHERE place_id IS NOT NULL AND COALESCE(media_type,'image') IN ('image','photo','postcard')") as $r) { $withImg[(int) $r['place_id']] = true; } }
    $ids = array_values(array_filter(array_keys($by), static fn($id) => !isset($withImg[$id])));
    $places = [];
    foreach (array_chunk($ids, 400) as $chunk) {
        foreach ($pdo->query('SELECT id, name, county, country, latitude, longitude FROM places WHERE id IN (' . implode(',', $chunk) . ')') as $p) { $places[(int) $p['id']] = $p; }
    }
    $rows = []; $unplaced = 0;
    foreach ($places as $id => $p) {
        $placed = $p['latitude'] !== null && $p['longitude'] !== null && is_numeric($p['latitude']) && is_numeric($p['longitude']);
        $km = $center && $placed ? w3_km((float) $center['latitude'], (float) $center['longitude'], (float) $p['latitude'], (float) $p['longitude']) : null;
        if ($center && !$placed) { $unplaced++; }
        asort($by[$id]['people'], SORT_NUMERIC);
        $rows[] = ['id' => $id, 'name' => trim((string) $p['name']), 'county' => trim((string) $p['county']), 'km' => $km !== null ? round($km, 1) : null, 'sosa' => $by[$id]['sosa'], 'count' => count($by[$id]['people']), 'who' => array_slice(array_keys($by[$id]['people']), 0, 2)];
    }
    $rows = array_values(array_filter($rows, static fn($r) => $r['name'] !== ''));
    usort($rows, $center
        ? static fn($a, $b) => [$a['km'] === null ? 1 : 0, $a['km'] ?? 0, $a['sosa']] <=> [$b['km'] === null ? 1 : 0, $b['km'] ?? 0, $b['sosa']]
        : static fn($a, $b) => [$a['sosa'], $a['name']] <=> [$b['sosa'], $b['name']]);
    $total = count($rows);
    $rows = array_slice($rows, 0, $limit);
    $people = w3_people($pdo, array_merge(...array_map(static fn($r) => $r['who'], $rows ?: [['who' => []]])));
    foreach ($rows as &$r) { $r['who'] = array_values(array_map(static fn($pid) => ['id' => $pid, 'name' => $people[$pid]['name'] ?? ''], $r['who'])); }
    unset($r);
    $near20 = $center ? count(array_filter($rows, static fn($r) => $r['km'] !== null && $r['km'] <= 20)) : 0;
    return ['items' => $rows, 'total' => $total, 'center' => $center ? ['id' => (int) $center['id'], 'name' => (string) $center['name']] : null, 'city_unknown' => $city !== '' && !$center, 'unplaced' => $unplaced, 'near20' => $near20];
}

/* ═════════════ 🎙 la question à poser aux proches ═════════════ */
function w3_question(PDO $pdo, array $q): array
{
    if (!db_table_exists($pdo, 'family_questionnaires')) { return ['question' => null, 'total' => 0]; }
    require_once __DIR__ . '/questions_proches.php';
    $day = preg_match('/^\d{4}-\d\d-\d\d$/', (string) ($q['day'] ?? '')) ? (string) $q['day'] : date('Y-m-d');
    $skip = max(0, min(100000, safe_int($q['skip'] ?? 0)));
    $priv = w3_hidden($pdo);
    $cands = [];
    $rows = $pdo->query("SELECT * FROM family_questionnaires WHERE status IN ('prepared','sent') ORDER BY id")->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as $row) {
        if (isset($priv[(int) $row['person_id']])) { continue; } // 🔐 un questionnaire sur une fiche confidentielle
        $o = qp_out($pdo, $row, true);
        $answers = is_array($o['answers'] ?? null) ? $o['answers'] : [];
        foreach ($o['questions'] ?? [] as $qq) {
            $qid = (string) ($qq['id'] ?? '');
            if ($qid === '' || trim((string) ($answers[$qid]['answer'] ?? '')) !== '') { continue; }
            if ((int) ($qq['person_id'] ?? 0) && isset($priv[(int) $qq['person_id']])) { continue; }
            $text = trim((string) ($qq['shown'] ?? $qq['text'] ?? '')); if ($text === '') { continue; }
            $cands[] = ['qid' => $qid, 'text' => mb_substr($text, 0, 400), 'questionnaire' => (int) $o['id'], 'title' => (string) $o['title'], 'to' => (string) $o['recipient_name'], 'status' => (string) $o['status'],
                'media' => !empty($qq['media']) ? ['id' => (int) $qq['media']['id'], 'thumb' => (string) ($qq['media']['thumbnail'] ?: $qq['media']['filename'])] : null];
        }
    }
    if (!$cands) { return ['question' => null, 'total' => 0, 'questionnaires' => count($rows)]; }
    $i = (int) ((crc32('lcnda-question-du-jour|' . $day) + $skip) % count($cands));
    return ['question' => $cands[$i], 'total' => count($cands), 'questionnaires' => count($rows)];
}

/* ═════════════ 📂 actes qui s'ouvrent cette année ═════════════ */
function w3_actes(PDO $pdo, array $q): array
{
    $now = (int) date('Y');
    $year = max($now - 1, min($now + 5, safe_int($q['year'] ?? $now) ?: $now));
    $limit = max(1, min(40, safe_int($q['limit'] ?? 8) ?: 8));
    if (!function_exists('recent_acts')) { return ['items' => [], 'total' => 0, 'year' => $year]; }
    // 🐘 gardé tant que fiches, événements et lieux ne changent pas (comme la route recent_acts d'api.php)
    $acts = function_exists('calc_cached') ? calc_cached($pdo, 'w3_actes_' . date('Y-m-d'), ['events', 'event_types', 'places', 'families', 'persons', 'media_links', 'source_links', 'courriers'], [date('Y-m-d')], static fn() => recent_acts($pdo)) : recent_acts($pdo);
    $hidden = w3_hidden($pdo);
    $privEv = [];
    if (w3_has_col($pdo, 'events', 'is_private')) { foreach ($pdo->query('SELECT id FROM events WHERE COALESCE(is_private,0)=1') as $r) { $privEv[(int) $r['id']] = true; } }
    $out = [];
    foreach (is_array($acts) ? $acts : [] as $a) {
        if (!in_array($a['tag'] ?? '', ['BIRT', 'MARR'], true) || empty($a['open_at']) || (int) substr((string) $a['open_at'], 0, 4) !== $year) { continue; }
        if (isset($privEv[(int) $a['event_id']])) { continue; }
        $who = array_values(array_filter($a['people'] ?? [], static fn($p) => is_array($p) && !isset($hidden[(int) ($p['id'] ?? 0)]) && (int) ($p['is_private'] ?? 0) !== 1));
        if (count($who) < count($a['people'] ?? [])) { continue; } // une personne cachée dans l'acte : l'acte n'est pas montré
        $out[] = ['event_id' => (int) $a['event_id'], 'tag' => (string) $a['tag'], 'date' => (string) $a['date_text'], 'year' => (int) $a['year'], 'place' => (string) ($a['place'] ?? ''), 'open_at' => (string) $a['open_at'],
            'open' => (string) $a['open_at'] <= date('Y-m-d'), 'has_copy' => !empty($a['has_copy']), 'courrier' => !empty($a['courrier_id']),
            'people' => array_map(static fn($p) => ['id' => (int) $p['id'], 'name' => trim((string) ($p['first_name'] ?? '') . ' ' . (string) ($p['last_name'] ?? ''))], $who)];
    }
    usort($out, static fn($a, $b) => [$a['open_at'], $a['event_id']] <=> [$b['open_at'], $b['event_id']]);
    return ['items' => array_slice($out, 0, $limit), 'total' => count($out), 'year' => $year];
}

/* ═════════════ 🔓 fiches bientôt montrables ═════════════ */
/** les lignes que lit gedcom_share_hidden (comme df_hidden_people de lib/dates_feter.php : même règle que le mode consultation) */
function w3_share_rows(PDO $pdo): array
{
    $rows = $pdo->query("SELECT p.id, p.living_status, p.is_private, trim(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) AS name,
            MIN(CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') THEN e.year END) AS birth_year,
            MIN(CASE WHEN t.gedcom_tag IN ('DEAT','BURI','CREM') THEN e.year END) AS death_year
        FROM persons p LEFT JOIN events e ON e.person_id=p.id LEFT JOIN event_types t ON t.id=e.event_type_id GROUP BY p.id")->fetchAll(PDO::FETCH_ASSOC);
    $marr = [];
    foreach ($pdo->query("SELECT f.partner1_id, f.partner2_id, MIN(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id WHERE t.gedcom_tag IN ('MARR','MRCI','MRRE') AND e.year IS NOT NULL GROUP BY f.id") as $f) {
        foreach (['partner1_id', 'partner2_id'] as $k) { $id = (int) ($f[$k] ?? 0); if ($id && (!isset($marr[$id]) || (int) $f['y'] < $marr[$id])) { $marr[$id] = (int) $f['y']; } }
    }
    foreach ($rows as &$r) { $r['marr_year'] = $marr[(int) $r['id']] ?? null; }
    unset($r);
    return $rows;
}

function w3_montrables(PDO $pdo, array $q): array
{
    $years = max(1, min(20, safe_int($q['years'] ?? 5) ?: 5));
    $limit = max(1, min(40, safe_int($q['limit'] ?? 6) ?: 6));
    if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
    $calc = static function () use ($pdo, $years): array {
        $rows = w3_share_rows($pdo);
        $families = $pdo->query('SELECT id, partner1_id, partner2_id FROM families')->fetchAll();
        $saved = $_GET['death_cutoff_year'] ?? null; unset($_GET['death_cutoff_year']); // pas de délai après décès : seulement les vivants (comme df_hidden_people)
        try {
            $now = gedcom_share_hidden($pdo, $rows, $families);
            $wait = [];
            foreach ($now as $id => $why) { if ($why === 'living') { $wait[(int) $id] = true; } }
            $out = [];
            // la MÊME règle, jouée « dans k ans » : toutes les années des fiches reculent de k (l'âge de chacun avance de k)
            for ($k = 1; $k <= $years && $wait; $k++) {
                $shift = array_map(static function ($r) use ($k) { foreach (['birth_year', 'death_year', 'marr_year'] as $c) { if ($r[$c] !== null && $r[$c] !== '' && (int) $r[$c] > 0) { $r[$c] = (int) $r[$c] - $k; } } return $r; }, $rows);
                $h = gedcom_share_hidden($pdo, $shift, $families);
                foreach (array_keys($wait) as $id) { if (!isset($h[$id])) { $out[$id] = (int) date('Y') + $k; unset($wait[$id]); } }
            }
            return $out;
        } finally { if ($saved !== null) { $_GET['death_cutoff_year'] = $saved; } }
    };
    $soon = function_exists('calc_cached') ? calc_cached($pdo, 'w3_montrables_' . $years, ['persons', 'events', 'event_types', 'families', 'family_children', 'census_members', 'census_records'], [date('Y'), $years], $calc) : $calc();
    $priv = w3_hidden($pdo);
    $soon = array_filter(is_array($soon) ? $soon : [], static fn($y, $id) => !isset($priv[(int) $id]), ARRAY_FILTER_USE_BOTH);
    asort($soon, SORT_NUMERIC);
    $byYear = [];
    foreach ($soon as $y) { $byYear[(string) $y] = ($byYear[(string) $y] ?? 0) + 1; }
    $pick = array_slice($soon, 0, $limit, true);
    $people = w3_people($pdo, array_keys($pick));
    $items = [];
    foreach ($pick as $id => $y) { $p = $people[(int) $id] ?? null; if ($p) { $items[] = $p + ['year' => (int) $y]; } }
    return ['items' => $items, 'total' => count($soon), 'by_year' => $byYear, 'years' => $years];
}
