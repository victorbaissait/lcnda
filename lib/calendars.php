<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/*
 * 📅 Calendriers (onglet Listes ; écran : assets/js/heritage-calendars.js)
 *  - « Calendrier de la famille » : les événements des fiches (naissances, mariages, décès…), placés au jour, au mois ou à
 *    l'année selon ce que dit la date ; le grégorien sert de repère, les autres calendriers sont calculés par l'écran.
 *  - « Mon agenda » : ce que j'ai prévu (salons, visites d'archives, rappels, courriers, circuits, tâches de l'Atelier…),
 *    rassemblé depuis les listes ; une création est rangée dans la bonne liste.
 */

const CAL_MONTHS = ['janvier' => 1, 'janv' => 1, 'fevrier' => 2, 'février' => 2, 'fevr' => 2, 'févr' => 2, 'mars' => 3, 'avril' => 4, 'avr' => 4, 'mai' => 5, 'juin' => 6,
    'juillet' => 7, 'juil' => 7, 'juill' => 7, 'aout' => 8, 'août' => 8, 'septembre' => 9, 'sept' => 9, 'octobre' => 10, 'oct' => 10, 'novembre' => 11, 'nov' => 11, 'decembre' => 12, 'décembre' => 12, 'dec' => 12, 'déc' => 12,
    'jan' => 1, 'feb' => 2, 'mar' => 3, 'apr' => 4, 'may' => 5, 'jun' => 6, 'jul' => 7, 'aug' => 8, 'sep' => 9];

/**
 * Lit une date de fiche : [année, mois|null, jour|null, approximative]. Comprend « 3 juillet 1832 », « 1er mars 1790 », « 03/07/1832 »,
 * « 1832-07-03 », « juillet 1832 », « 07/1832 », « 1832 », « vers 1850 », « ABT 1850 », « 3 JUL 1832 » (GEDCOM).
 */
function cal_parse_date(string $text): ?array
{
    $t = mb_strtolower(trim($text));
    if ($t === '') { return null; }
    // le cas courant (« 3 juillet 1832 », « 1er mars 1790 ») lu d'un coup : même résultat que plus bas, sans les autres essais
    if (preg_match('/^(\d{1,2})(?:er)? ([a-zéûè]+) (\d{3,4})$/u', $t, $m) && ($mo = CAL_MONTHS[$m[2]] ?? null) && checkdate($mo, (int) $m[1], (int) $m[3])) { return [(int) $m[3], $mo, (int) $m[1], false]; }
    $approx = (bool) preg_match('/\b(vers|env\.?|environ|abt|about|est|cal|circa|ca\.?|avant|apr[eè]s|bef|aft|entre|bet|probablement|\?)\b|~|\?/u', $t);
    $t = trim(preg_replace('/^(le|vers|env\.?|environ|abt|about|est|cal|circa|ca\.?|avant|après|apres|bef|aft|entre|bet|probablement|from|de|du)\s+/u', '', $t));
    if (preg_match('/(\d{4})-(\d{2})-(\d{2})/', $t, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { return [(int) $m[1], (int) $m[2], (int) $m[3], $approx]; }
    if (preg_match('#(\d{1,2})[/.](\d{1,2})[/.](\d{4})#', $t, $m) && checkdate((int) $m[2], (int) $m[1], (int) $m[3])) { return [(int) $m[3], (int) $m[2], (int) $m[1], $approx]; }
    if (preg_match('/(\d{1,2})(?:er|e|ème)?\s+([a-zéûè]+)\.?\s+(\d{3,4})/u', $t, $m)) {
        $mo = CAL_MONTHS[$m[2]] ?? null;
        if ($mo && checkdate($mo, (int) $m[1], (int) $m[3])) { return [(int) $m[3], $mo, (int) $m[1], $approx]; }
    }
    if (preg_match('/\b([a-zéûè]+)\.?\s+(\d{3,4})\b/u', $t, $m) && isset(CAL_MONTHS[$m[1]])) { return [(int) $m[2], CAL_MONTHS[$m[1]], null, $approx]; }
    if (preg_match('#\b(\d{1,2})/(\d{4})\b#', $t, $m) && (int) $m[1] >= 1 && (int) $m[1] <= 12) { return [(int) $m[2], (int) $m[1], null, $approx]; }
    if (preg_match('/\b(\d{3,4})\b/', $t, $m)) { return [(int) $m[1], null, null, $approx]; }
    return null;
}

/** Les événements des fiches, avec leur date lue (au jour, au mois ou à l'année). */
function genea_calendar_events(PDO $pdo, array $q = [], ?array $onlyDays = null, array $onlyTags = [], ?callable $emit = null): array
{
    // $onlyDays : seulement les dates exactes qui tombent ces jours-là (clés mois×100+jour) — « Dates à fêter », « Mon agenda » ;
    // ?anniv_days=N fait de même pour les N prochains jours. $onlyTags : seulement ces sortes (BIRT, MARR…).
    // Une très grosse base a 300 000 événements : on ne garde que ce qui sert (avant : tout, plus d'1 Go de mémoire).
    $annivDays = max(0, min(400, safe_int($q['anniv_days'] ?? 0)));
    if ($onlyDays === null && $annivDays > 0) {
        $onlyDays = [];
        $day = jour_ici()->modify('-1 day'); // un jour de marge de chaque côté (le fuseau du navigateur peut différer)
        for ($k = 0; $k <= $annivDays + 1; $k++) { $onlyDays[(int) $day->format('n') * 100 + (int) $day->format('j')] = true; $day = $day->modify('+1 day'); }
    }
    $person = safe_int($q['person_id'] ?? 0);
    $where = 'WHERE 1=1'; // les événements sans date sont comptés à part
    $args = [];
    if ($person) {
        $where .= ' AND (e.person_id=? OR e.family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?))';
        array_push($args, $person, $person, $person);
    }
    // Sortes, lieux et couples lus à part, une fois (quelques milliers de lignes) : la grande requête ne fait plus de jointure (grosse base)
    $types = [];
    foreach ($pdo->query('SELECT id, label, gedcom_tag, color FROM event_types') as $t) {
        $tag = strtoupper((string) $t['gedcom_tag']);
        $types[(int) $t['id']] = ['type' => (string) $t['label'], 'tag' => $tag, 'color' => (string) $t['color'], 'group' => cal_event_group($tag, (string) $t['label'])];
    }
    if ($onlyTags) {
        $want = array_flip(array_map('strtoupper', $onlyTags));
        $typeIds = array_keys(array_filter($types, static fn(array $t): bool => isset($want[$t['tag']])));
        if (!$typeIds) { return ['events' => [], 'undated' => 0]; }
        $where .= ' AND e.event_type_id IN (' . implode(",", $typeIds) . ')';
    }
    $places = [];
    foreach ($pdo->query('SELECT id, name, county, state, country FROM places') as $pl) {
        $places[(int) $pl['id']] = ['place' => (string) ($pl['name'] ?? ''), 'county' => (string) ($pl['county'] ?? ''), 'region' => (string) ($pl['state'] ?? ''), 'country' => (string) ($pl['country'] ?? '')];
    }
    $noPlace = ['place' => '', 'county' => '', 'region' => '', 'country' => ''];
    $couples = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $couples[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    $s = $pdo->prepare("SELECT e.id, e.person_id, e.family_id, e.place_id, e.event_type_id, e.date_text, e.date_calendar, e.date_converted, e.year, e.title
        FROM events e $where ORDER BY COALESCE(e.year, 9999), e.sort_date, e.id"); // l'ordre de l'index idx_events_list_order : pas de tri à part
    $s->execute($args);
    $event = static function (array $r, array $d, array $names) use ($types, $places, $noPlace, $couples): array {
        $who = [];
        $fam = $couples[(int) $r['family_id']] ?? [0, 0];
        foreach ([(int) $r['person_id'], $fam[0], $fam[1]] as $pid) { if ($pid && isset($names[$pid])) { $who[] = ['id' => $pid, 'name' => $names[$pid]['name'], 'gender' => $names[$pid]['gender']]; } }
        $t = $types[(int) $r['event_type_id']];
        $pid = (int) $r['place_id'];
        return ['id' => (int) $r['id'], 'y' => $d[0], 'm' => $d[1], 'd' => $d[2], 'approx' => $d[3], 'text' => (string) $r['date_text'], 'calendar' => (string) $r['date_calendar'],
            'type' => $t['type'], 'tag' => $t['tag'], 'color' => $t['color'], 'group' => $t['group'],
            'title' => (string) $r['title'], 'place_id' => $pid] + ($places[$pid] ?? $noPlace) + ['who' => $who];
    };
    $nameRow = static fn(array $p): array => ['name' => trim($p['first_name'] . ' ' . $p['last_name']) ?: 'Sans nom', 'gender' => $p['gender']];
    if ($emit !== null) { // tout le calendrier, envoyé au fur et à mesure (genea_calendar_stream) : rien n'est gardé en mémoire
        $names = [];
        foreach ($pdo->query('SELECT id, first_name, last_name, gender FROM persons') as $p) { $names[(int) $p['id']] = $nameRow($p); }
        $undated = 0;
        foreach ($s as $r) {
            if (!isset($types[(int) $r['event_type_id']])) { continue; }
            $d = ($r['date_calendar'] ?? 'gregorian') !== 'gregorian' && trim((string) $r['date_converted']) !== '' ? cal_parse_date((string) $r['date_converted']) : null;
            $d ??= cal_parse_date((string) $r['date_text']);
            if (!$d && $r['year']) { $d = [(int) $r['year'], null, null, true]; }
            if (!$d || $d[0] < 1 || $d[0] > 9999) { $undated++; continue; }
            if ($onlyDays !== null && ($d[3] || !$d[1] || !$d[2] || !isset($onlyDays[$d[1] * 100 + $d[2]]))) { continue; }
            $emit($event($r, $d, $names));
        }
        return ['events' => [], 'undated' => $undated];
    }
    // lu ligne à ligne : la date est lue tout de suite, et une ligne écartée n'est pas gardée
    $rows = []; $ids = []; $undated = 0;
    foreach ($s as $r) {
        if (!isset($types[(int) $r['event_type_id']])) { continue; }
        // Une date d'un autre calendrier (julien, républicain…) a souvent sa conversion grégorienne : c'est elle qui place l'événement
        $d = ($r['date_calendar'] ?? 'gregorian') !== 'gregorian' && trim((string) $r['date_converted']) !== '' ? cal_parse_date((string) $r['date_converted']) : null;
        $d ??= cal_parse_date((string) $r['date_text']);
        if (!$d && $r['year']) { $d = [(int) $r['year'], null, null, true]; }
        if (!$d || $d[0] < 1 || $d[0] > 9999) { $undated++; continue; }
        if ($onlyDays !== null && ($d[3] || !$d[1] || !$d[2] || !isset($onlyDays[$d[1] * 100 + $d[2]]))) { continue; }
        unset($r['date_converted']);
        $r['_d'] = $d;
        $rows[] = $r;
        foreach ([(int) $r['person_id'], ...($couples[(int) $r['family_id']] ?? [])] as $pid) { if ($pid) { $ids[$pid] = true; } }
    }
    $names = [];
    if ($ids) {
        foreach (array_chunk(array_keys($ids), 20000) as $chunk) {
            foreach ($pdo->query('SELECT id, first_name, last_name, gender FROM persons WHERE id IN (' . implode(',', $chunk) . ')') as $p) {
                $names[(int) $p['id']] = $nameRow($p);
            }
        }
    }
    $out = [];
    foreach ($rows as $i => $r) { $out[] = $event($r, $r['_d'], $names); unset($rows[$i]); }
    return ['events' => $out, 'undated' => $undated];
}

/**
 * GET genea_calendar : la réponse écrite au fur et à mesure (300 000 événements : jamais tout en mémoire).
 * 🐘 Format serré ("compact": 1) : les sortes, les lieux et les personnes une seule fois ; chaque événement en tableau
 * [id, année, mois, jour, approximatif, texte, calendrier, n° de sorte, titre, lieu, [personnes]]. L'écran
 * (assets/js/heritage-calendars.js, geneaExpand) refait exactement les mêmes objets qu'avant (200 000 fiches : 205 Mo → 42 Mo).
 */
function genea_calendar_stream(PDO $pdo, array $q): never
{
    if (safe_int($q['anniv_days'] ?? 0) > 0) { json_response(genea_calendar_events($pdo, $q)); }
    @set_time_limit(300);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    $J = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE;
    $types = []; $places = []; $people = [];
    $first = true; $buf = '{"compact":1,"events":[';
    $res = genea_calendar_events($pdo, $q, null, [], static function (array $e) use (&$first, &$buf, &$types, &$places, &$people, $J): void {
        $tk = json_encode([$e['type'], $e['tag'], $e['color'], $e['group']], $J);
        $ti = $types[$tk] ??= count($types);
        $pid = (int) $e['place_id'];
        if ($pid && !isset($places[$pid])) { $places[$pid] = [$e['place'], $e['county'], $e['region'], $e['country']]; }
        $who = [];
        foreach ($e['who'] as $w) { $who[] = (int) $w['id']; $people[(int) $w['id']] ??= [$w['name'], $w['gender']]; }
        $buf .= ($first ? '' : ',') . json_encode([$e['id'], $e['y'], $e['m'], $e['d'], $e['approx'] ? 1 : 0, $e['text'], $e['calendar'], $ti, $e['title'], $pid, $who], $J);
        $first = false;
        if (strlen($buf) > 262144) { echo $buf; $buf = ''; }
    });
    echo $buf, '],"types":[', implode(',', array_keys($types)), '],"places":', json_encode($places ?: new stdClass(), $J), ',"people":', json_encode($people ?: new stdClass(), $J), ',"undated":', (int) $res['undated'], '}';
    exit;
}

/** Grandes familles d'événements, pour filtrer et colorer. */
function cal_event_group(string $tag, string $label): string
{
    $l = mb_strtolower($label);
    return match (true) {
        in_array($tag, ['BIRT', 'BAPM', 'CHR'], true) || str_contains($l, 'naiss') || str_contains($l, 'bapt') => 'birth',
        in_array($tag, ['MARR', 'MARB', 'MARC', 'ENGA', 'DIV'], true) || str_contains($l, 'mari') || str_contains($l, 'fianç') || str_contains($l, 'divorc') => 'union',
        in_array($tag, ['DEAT', 'BURI', 'CREM'], true) || str_contains($l, 'décès') || str_contains($l, 'deces') || str_contains($l, 'inhum') || str_contains($l, 'sépult') => 'death',
        default => 'other',
    };
}

/** Date AAAA-MM-JJ valable, sinon ''. */
function cal_iso(?string $v): string
{
    $v = substr(trim((string) $v), 0, 10);
    return preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? $v : '';
}

/**
 * 🗓️ Mon agenda : tout ce que j'ai prévu, rassemblé depuis les listes. Chaque entrée : {src, id, title, start, end, sub, done, ref}.
 * Une table absente (vieille base) est simplement passée.
 */
function my_agenda(PDO $pdo): array
{
    $out = [];
    $add = static function (array $e) use (&$out): void { if ($e['start'] !== '') { $e['end'] = $e['end'] !== '' && $e['end'] > $e['start'] ? $e['end'] : ''; $out[] = $e; } };
    $safe = static function (callable $fn): void { try { $fn(); } catch (Throwable $_) {} };
    $safe(function () use ($pdo, $add) { foreach ($pdo->query('SELECT id, title, date_start, date_end, place_text, hours_text, attended FROM genealogy_fairs') as $r) {
        $add(['src' => 'fair', 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'start' => cal_iso($r['date_start']), 'end' => cal_iso($r['date_end']), 'sub' => trim($r['place_text'] . ($r['hours_text'] ? ' · ' . $r['hours_text'] : '')), 'done' => (bool) $r['attended']]); } });
    $safe(function () use ($pdo, $add) { foreach ($pdo->query('SELECT id, title, archive_center, visit_date, address FROM archive_visit_plans') as $r) {
        $add(['src' => 'archive_visit', 'id' => (int) $r['id'], 'title' => (string) ($r['title'] ?: 'Visite — ' . $r['archive_center']), 'start' => cal_iso($r['visit_date']), 'end' => '', 'sub' => (string) $r['archive_center'], 'done' => cal_iso($r['visit_date']) !== '' && cal_iso($r['visit_date']) < date_ici('Y-m-d')]); } });
    $safe(function () use ($pdo, $add) { foreach ($pdo->query('SELECT id, title, reminder_due_at, reminder_category, reminder_done FROM standalone_reminders') as $r) {
        $add(['src' => 'reminder', 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'start' => cal_iso($r['reminder_due_at']), 'end' => '', 'sub' => $r['reminder_category'] === 'a_faire' ? 'À faire' : (string) $r['reminder_category'], 'done' => (bool) $r['reminder_done']]); } }); // ✅ « À faire » : les tâches du carré (lib/taches_carre.php), ici dès qu'elles ont une date
    $safe(function () use ($pdo, $add) { foreach ($pdo->query('SELECT id, objet, destinataire, organisme, date_envoi, relance_date, statut FROM courriers') as $r) {
        $who = trim($r['destinataire'] . ($r['organisme'] ? ' (' . $r['organisme'] . ')' : ''));
        $add(['src' => 'courrier', 'id' => (int) $r['id'], 'title' => '✉️ ' . $r['objet'], 'start' => cal_iso($r['date_envoi']), 'end' => '', 'sub' => 'envoyé à ' . $who, 'done' => true]);
        if ($r['statut'] !== 'reponse_recue') { $add(['src' => 'courrier_relance', 'id' => (int) $r['id'], 'title' => 'Relancer : ' . $r['objet'], 'start' => cal_iso($r['relance_date']), 'end' => '', 'sub' => $who, 'done' => false]); } } });
    $safe(function () use ($pdo, $add) { foreach ($pdo->query('SELECT id, title, date_start, date_end, start_place, status FROM field_trips') as $r) {
        $add(['src' => 'field_trip', 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'start' => cal_iso($r['date_start']), 'end' => cal_iso($r['date_end']), 'sub' => (string) $r['start_place'], 'done' => $r['status'] === 'done']); } });
    $safe(function () use ($pdo, $add) { foreach ($pdo->query('SELECT id, title, renewal_date, vendor FROM research_budget') as $r) {
        $add(['src' => 'budget', 'id' => (int) $r['id'], 'title' => 'Renouveler : ' . $r['title'], 'start' => cal_iso($r['renewal_date']), 'end' => '', 'sub' => (string) $r['vendor'], 'done' => false]); } });
    $safe(function () use ($pdo, $add) { foreach ($pdo->query("SELECT i.id, i.title, i.data_json, i.project_id, p.title AS project FROM atelier_items i JOIN atelier_projects p ON p.id=i.project_id WHERE i.type='task' AND i.trashed=0") as $r) {
        $d = json_decode((string) $r['data_json'], true) ?: [];
        $add(['src' => 'atelier_task', 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'start' => cal_iso($d['due'] ?? ''), 'end' => '', 'sub' => (string) $r['project'], 'done' => !empty($d['done']), 'ref' => (int) $r['project_id']]); } });
    $safe(function () use ($pdo, $add) { foreach ($pdo->query("SELECT i.id, i.title, i.reminder_due_at, i.reminder_done, i.investigation_id, v.title AS inv FROM investigation_items i JOIN investigations v ON v.id=i.investigation_id WHERE i.reminder_mode<>'none'") as $r) {
        $add(['src' => 'investigation', 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'start' => cal_iso($r['reminder_due_at']), 'end' => '', 'sub' => (string) $r['inv'], 'done' => (bool) $r['reminder_done'], 'ref' => (int) $r['investigation_id']]); } });
    $safe(function () use ($pdo, $add) { require_once __DIR__ . '/liens_outils2.php'; foreach (lio2_agenda_items($pdo) as $e) { $e['start'] = cal_iso($e['start']); $add($e); } }); // 🏛 les demandes d'archives avec une date « pour le » (lib/liens_outils2.php)
    $safe(function () use ($pdo, $add) { require_once __DIR__ . '/suivi_soins.php'; foreach (ss_agenda_items($pdo) as $e) { $add($e); } }); // 🎂 les anniversaires des animaux en vie (lib/suivi_soins.php)
    $safe(function () use ($pdo, $add) { require_once __DIR__ . '/carnets_vie.php'; foreach (cv_agenda_items($pdo) as $e) { $add($e); } }); // 📒 les rappels des Carnets de la vie (confidentiels : titre neutre, rien en consultation ; lib/carnets_vie.php)
    usort($out, static fn($a, $b) => [$a['start'], $a['title']] <=> [$b['start'], $b['title']]);
    $projects = [];
    $safe(function () use ($pdo, &$projects) { $projects = $pdo->query('SELECT id, title FROM atelier_projects ORDER BY title COLLATE NOCASE')->fetchAll(); });
    return ['items' => $out, 'today' => date_ici('Y-m-d'), 'atelier_projects' => array_map(static fn($p) => ['id' => (int) $p['id'], 'title' => (string) $p['title']], $projects)];
}

/*
 * 📅 Clé de tri d'une date de fiche, telle qu'elle est tapée : même lecture que parsedGenealogyDate (assets/js/app.js), pour que
 * les listes, diagrammes et recherches du serveur rangent comme la fenêtre Événements. Le texte saisi n'est jamais modifié.
 * event_date_point('entre 1778 et 1780') → [1779, '1779', false] ; ('12 brumaire an III') → [1794, '1794-11-02', true] ;
 * ('mai 1780') → [1780, '1780-05', false] ; ('vers 3 mai 1780') → [1780, '1780-05', false] ; ('illisible') → null.
 * Rend [année grégorienne, clé « AAAA », « AAAA-MM » ou « AAAA-MM-JJ » (jour seulement pour une date sûre), exacte, année à ranger dans
 * events.year] : pour « entre … et … », la clé est le milieu mais l'année reste la première borne (comme avant : « BET 1850 AND 1860 » → 1850).
 * Calendriers : grégorien, julien, républicain (« an III », abréviations), musulman (arithmétique), hébreu (à l'année près) ;
 * escapes GEDCOM (@#DJULIAN@, @#DFRENCH R@, @#DHEBREW@) ; ABT, EST, CAL, BEF, AFT, BET … AND …, FROM … TO … ; vers, env., ca, ~, ?.
 */
const EDP_MONTHS = ['janvier' => 1, 'janv' => 1, 'jan' => 1, 'fevrier' => 2, 'fevr' => 2, 'fev' => 2, 'feb' => 2, 'mars' => 3, 'mar' => 3, 'avril' => 4, 'avr' => 4, 'apr' => 4,
    'mai' => 5, 'may' => 5, 'juin' => 6, 'jun' => 6, 'juillet' => 7, 'juil' => 7, 'juill' => 7, 'jul' => 7, 'aout' => 8, 'aou' => 8, 'aug' => 8, 'septembre' => 9, 'sept' => 9, 'sep' => 9,
    'octobre' => 10, 'oct' => 10, 'novembre' => 11, 'nov' => 11, 'decembre' => 12, 'dec' => 12,
    'january' => 1, 'february' => 2, 'march' => 3, 'april' => 4, 'june' => 6, 'july' => 7, 'august' => 8, 'september' => 9, 'october' => 10, 'november' => 11, 'december' => 12];
const EDP_REP_MONTHS = ['vendemiaire' => 1, 'brumaire' => 2, 'frimaire' => 3, 'nivose' => 4, 'pluviose' => 5, 'ventose' => 6, 'germinal' => 7, 'floreal' => 8, 'prairial' => 9, 'messidor' => 10, 'thermidor' => 11, 'fructidor' => 12];

function edp_g2j(int $y, int $m, int $d): int { $a = intdiv(14 - $m, 12); $yy = $y + 4800 - $a; $mm = $m + 12 * $a - 3; return $d + intdiv(153 * $mm + 2, 5) + 365 * $yy + intdiv($yy, 4) - intdiv($yy, 100) + intdiv($yy, 400) - 32045; }
function edp_julian2j(int $y, int $m, int $d): int { $a = intdiv(14 - $m, 12); $yy = $y + 4800 - $a; $mm = $m + 12 * $a - 3; return $d + intdiv(153 * $mm + 2, 5) + 365 * $yy + intdiv($yy, 4) - 32083; }
function edp_islamic2j(int $y, int $m, int $d): int { return $d + (int) ceil(29.5 * ($m - 1)) + ($y - 1) * 354 + intdiv(3 + 11 * $y, 30) + 1948439; }
function edp_j2g(int $jdn): array { $a = $jdn + 32044; $b = intdiv(4 * $a + 3, 146097); $c = $a - intdiv(146097 * $b, 4); $d = intdiv(4 * $c + 3, 1461); $e = $c - intdiv(1461 * $d, 4); $m = intdiv(5 * $e + 2, 153);
    return [100 * $b + $d - 4800 + intdiv($m, 10), $m + 3 - 12 * intdiv($m, 10), $e - intdiv(153 * $m + 2, 5) + 1]; }
function edp_rep2j(int $y, int $m, int $d): ?int
{
    if (!function_exists('qm_rep_to_iso') || !($iso = qm_rep_to_iso($y, $m, $d))) { return null; }
    [$gy, $gm, $gd] = array_map('intval', explode('-', $iso)); return edp_g2j($gy, $gm, $gd);
}

function event_date_point(string $text, string $calendar = 'gregorian'): ?array
{
    $s = strtolower(str_replace(['’', '‘'], "'", function_exists('ascii_fold') ? ascii_fold($text) : $text));
    $s = trim(preg_replace('/\s+/', ' ', $s) ?? $s);
    if ($s === '') { return null; }
    $cal = strtolower($calendar ?: 'gregorian');
    if (preg_match('/@#d\s*([a-z ]+?)\s*@/', $s, $m)) {
        $cal = str_contains($m[1], 'french') ? 'republican' : (str_contains($m[1], 'julian') ? 'julian' : (str_contains($m[1], 'hebrew') ? 'hebrew' : (preg_match('/islamic|hijri/', $m[1]) ? 'islamic' : 'gregorian')));
    }
    $s = preg_replace('/@#d[^@]*@/', ' ', $s) ?? $s;
    if (preg_match('/\b(julian|french_r|hebrew)\b(?=\s+\S)/', $s, $m)) { $cal = ['julian' => 'julian', 'french_r' => 'republican', 'hebrew' => 'hebrew'][$m[1]]; $s = str_replace($m[0], ' ', $s); }
    $s = trim(preg_replace('/\s+/', ' ', $s) ?? $s);
    if (preg_match("/^(?:entre|bet\.?|between|de|du|depuis|from)\s+(.+?)\s+(?:et|and|a|au|to|jusqu'(?:a|au|en))\s+(.+)$/", $s, $m)) {
        $a = edp_single($m[1], $cal); $b = edp_single($m[2], $cal);
        if ($a && $b) { [$y] = edp_j2g(intdiv($a[0] + $b[0], 2)); [$lo] = edp_j2g(min($a[0], $b[0])); return [$y, sprintf('%04d', $y), false, $lo]; }
        if ($a || $b) { [$y] = edp_j2g(($a ?: $b)[0]); return [$y, sprintf('%04d', $y), false, $y]; }
        return null;
    }
    $p = edp_single($s, $cal);
    if (!$p) { return null; }
    [$jdn, $prec, $approx] = $p; [$y, $mo, $d] = edp_j2g($jdn);
    if ($y < 1 || $y > 9999) { return null; }
    $exact = $prec === 'd' && !$approx;
    $key = $exact ? sprintf('%04d-%02d-%02d', $y, $mo, $d) : ($prec !== 'y' && !in_array($cal, ['hebrew'], true) ? sprintf('%04d-%02d', $y, $mo) : sprintf('%04d', $y));
    return [$y, $key, $exact, $y];
}

/** un seul point (sans « entre ») : [jour julien, précision d|m|y, approchée] ou null */
function edp_single(string $s, string $cal): ?array
{
    $approx = (bool) preg_match('/[?~]/', $s);
    if (preg_match('/\bav(?:ant|\.)? ?j[. -]*c|\d *(?:b\.? ?c\.?(?: ?e\.?)?|a\. ?c\.?|v\.? ?chr\.?|p\. ?n\. ?e\.?)(?![a-z])/', $s)) { return null; } // avant J.-C. (B.C., a. C., v. Chr., p.n.e.) : jamais l'an 52 après
    // il manque un chiffre : « 187? », « 186x », « mai 186. » → les années 1870, 1860 (comme « années 1860 »), jamais l'an 187
    $dec = preg_replace('/(?<!\d)(1\d\d|20\d) ?(?:[x?_*]|\.(?!\d)|-(?! ?\d))(?!\d)/', '${1}0', $s); if ($dec !== null && $dec !== $s) { $s = $dec; $approx = true; }
    $s = trim(preg_replace('/\s+/', ' ', preg_replace('/[?~]/', ' ', $s) ?? $s) ?? $s);
    $qual = "/^(?:le|vers|env\.?|environ|abt\.?|about|est\.?|estimee?|cal\.?|calc\.?|calculee?|circa|ca\.?|c\.|autour de|probablement|avant|av\.|bef\.?|before|apres|ap\.|aft\.?|after|depuis|from|to|jusqu'\s*(?:a|au|en)|int\.?)(?=[\s\d]|$)\s*/";
    for ($i = 0; $i < 3 && preg_match($qual, $s, $m); $i++) { if (trim($m[0]) !== 'le') { $approx = true; } $s = trim(substr($s, strlen($m[0]))); }
    $s = trim($s, '() ');
    $make = static function (int $y, int $mo, int $d, string $c) use (&$approx): ?array {
        if ($y < 1) { return null; }
        $full = $mo >= 1 && $mo <= 13 && $d >= 1 && $d <= 31;
        $prec = $full ? 'd' : ($mo >= 1 ? 'm' : 'y');
        if ($c === 'republican') {
            $j = edp_rep2j($y, $mo ?: 1, $full ? $d : 1); return $j ? [$j, $prec, $approx] : null;
        }
        if ($mo > 12) { return null; }
        if ($c === 'julian') { return [edp_julian2j($y, $mo ?: 1, $full ? $d : 1), $prec, $approx]; }
        if ($c === 'islamic') { return [edp_islamic2j($y, $mo ?: 1, $full ? $d : 1), $prec, $approx]; }
        if ($c === 'hebrew') { return [edp_g2j($y - (in_array($mo, [7, 8, 9], true) ? 3761 : 3760), 1, 1), 'y', true]; } // à l'année près
        if ($full && !checkdate($mo, $d, $y) && !($mo === 2 && $d === 29)) { return null; }
        return [edp_g2j($y, $mo ?: 1, $full ? $d : 1), $prec, $approx];
    };
    // 🇫🇷 républicain : « an … » (ou le calendrier choisi), abréviations développées
    $an = preg_match('/\ban\s+([ivx]+|\d{1,2})\b/', $s, $am);
    if ($an || $cal === 'republican') {
        $abbr = ['vend' => 'vendemiaire', 'brum' => 'brumaire', 'frim' => 'frimaire', 'niv' => 'nivose', 'nivo' => 'nivose', 'pluv' => 'pluviose', 'vent' => 'ventose', 'germ' => 'germinal', 'flor' => 'floreal',
            'prai' => 'prairial', 'prair' => 'prairial', 'mess' => 'messidor', 'ther' => 'thermidor', 'therm' => 'thermidor', 'fruc' => 'fructidor', 'fruct' => 'fructidor'];
        $r = preg_replace_callback('/\b(vend|brum|frim|nivo?|pluv|vent|germ|flor|prair?|mess|therm?|fruct?)\.?(?=\s)/', static fn($x) => $abbr[$x[1]], $s) ?? $s;
        $r = preg_replace(["/\s+de\s+l'?\s*an\s+/", '/\bjours?\s+complementaires?\b|\bsans-?culottides?\b/'], [' an ', 'complementaire'], $r) ?? $r;
        $num = static fn(string $v): ?int => preg_match('/^\d+$/', $v) ? (int) $v : (function_exists('qm_roman') ? qm_roman($v) : null);
        if (preg_match('/^(\d{1,2})(?:er|e|eme)?\s+([a-z]+)\s+(?:an\s+)?([ivx]+|\d{1,2})$/', $r, $m)) {
            $mo = $m[2] === 'complementaire' ? 13 : (EDP_REP_MONTHS[$m[2]] ?? 0);
            if ($mo && ($y = $num($m[3])) && ($p = $make($y, $mo, (int) $m[1], 'republican'))) { return $p; }
        }
        if ($an && ($y = $num($am[1]))) {
            $mo = 0; foreach (EDP_REP_MONTHS as $name => $i) { if (preg_match('/\b' . $name . '\b/', $r)) { $mo = $i; break; } }
            if (!$mo && str_contains($r, 'complementaire')) { $mo = 13; }
            $approx = true; if ($p = $make($y, $mo ?: 5, $mo ? 1 : 15, 'republican')) { return [$p[0], $mo ? 'm' : 'y', true]; } // « an II » : le milieu de l'année
        }
        if ($cal === 'republican' && preg_match('#^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{1,2})$#', $s, $m)) { return $make((int) $m[3], (int) $m[2], (int) $m[1], 'republican'); }
    }
    if ($cal === 'hebrew' && preg_match('/\b(\d{4})\b/', $s, $m)) { return $make((int) $m[1], preg_match('/\b(tichri|tishri|tisri|heshvan|hechvan|cheshvan|marheshvan|kislev)\b/', $s) ? 7 : 1, 0, 'hebrew'); }
    $c = in_array($cal, ['julian', 'islamic'], true) ? $cal : 'gregorian';
    if (preg_match('/(?<!\d)(\d{3,4})-(\d{1,2})-(\d{1,2})(?!\d)/', $s, $m) && (int) $m[2] >= 1 && (int) $m[2] <= 12 && (int) $m[3] >= 1 && (int) $m[3] <= 31) { return $make((int) $m[1], (int) $m[2], (int) $m[3], $c); }
    if (preg_match('#(?<!\d)(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{3,4})(?!\d)#', $s, $m) && (int) $m[2] >= 1 && (int) $m[2] <= 12 && (int) $m[1] >= 1 && (int) $m[1] <= 31) { return $make((int) $m[3], (int) $m[2], (int) $m[1], $c); }
    if (preg_match('/(?<!\d)(\d{1,2})(?:er|e|eme)?\s+([a-z]+)\.?,?\s+(\d{3,4})(?!\d)/', $s, $m) && isset(EDP_MONTHS[$m[2]]) && (int) $m[1] >= 1 && (int) $m[1] <= 31) { return $make((int) $m[3], EDP_MONTHS[$m[2]], (int) $m[1], $c); }
    if (preg_match('/\b([a-z]+)\.?\s+(\d{3,4})(?!\d)/', $s, $m) && isset(EDP_MONTHS[$m[1]])) { return $make((int) $m[2], EDP_MONTHS[$m[1]], 0, $c); }
    if (preg_match('#(?<![\d/.\-])(\d{1,2})[/.\-](\d{3,4})(?!\d)#', $s, $m) && (int) $m[1] >= 1 && (int) $m[1] <= 12) { return $make((int) $m[2], (int) $m[1], 0, $c); }
    if (preg_match('#(?<![\d/])(\d{3,4})(?![\d°])#', $s, $m)) { return $make((int) $m[1], 0, 0, $c); }
    return null;
}
