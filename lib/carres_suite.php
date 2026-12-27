<?php
/* LCNDA — ▦ Carrés du haut : la suite (maquette approuvée : docs/design/carres-plus.html ; page : assets/js/app-carres-suite*.js).
 *  La petite partie serveur, en LECTURE SEULE (aucune table créée, rien d'écrit, rien envoyé ailleurs) :
 *  GET api.php?action=carres_suite&w=…
 *   - sauve&since=<unix>          💾 depuis la dernière copie : fiches changées, photos ajoutées (journal des modifications)
 *   - vivants                     🙈 les numéros des personnes vivantes (la règle de l'export pour partager : df_hidden_people) ;
 *                                    vide en consultation / pour un invité (là, les vivants sont déjà cachés partout)
 *   - prenom&name=                👶 un prénom : ses jours de fête (lib/saints.php) et combien le portent dans la famille
 *   - prenom_jour&m=&d=&living=   📛 le prénom fêté ce jour-là et qui le porte (1er ou 2e prénom) ; décédés seulement au départ ;
 *                                    living=1 ajoute les vivants (jamais en consultation) ; jamais une fiche confidentielle
 *   - citations&src=recits,lettres,notes   💬 des phrases tirées des récits et souvenirs, des lettres transcrites (et des notes si
 *                                    choisi) de personnes décédées et non confidentielles
 *                                    (diagrammes, Atelier, doublons d'images fusionnés, notes rapides, dossiers de preuve,
 *                                    blocs à soi, héritages) ; vide en consultation / pour un invité
 *   - sosa&n=&root=               № le numéro Sosa → la personne et le chemin (sosa_positions, api.php)
 *   - sans_source&root=           📎 personnes et événements sans aucune source, les premiers (Sosa d'abord)
 *   - pistes_tableaux             📌 les ❓ « à vérifier » des tableaux (pas en consultation : du texte libre)
 *   - lune                        🌙 les grands jours datés au jour près de la famille (naissances, mariages), pour la lune
 *  Noms d'essai : MAZAUD, LACOMBE, DURAND, VALOMBRE. Essai : tests/test-carres-plus.js */
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

function cs_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function cs_has_table(PDO $pdo, string $t): bool { $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND name=?"); $s->execute([$t]); $ok = (bool) $s->fetchColumn(); $s->closeCursor(); return $ok; }
function cs_has_col(PDO $pdo, string $t, string $c): bool { if (!cs_has_table($pdo, $t)) { return false; } return in_array($c, array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name'), true); }

/** id => 'living' | 'private' : la règle de l'export pour partager (lib/dates_feter.php → gedcom_share_hidden) */
function cs_hidden(PDO $pdo): array
{
    static $h = null;
    if ($h !== null) { return $h; }
    if (!function_exists('df_hidden_people')) { require_once __DIR__ . '/dates_feter.php'; }
    try { $h = df_hidden_people($pdo); } catch (Throwable $_) { $h = []; }
    return $h;
}

/** les noms et années de quelques personnes : id => [name, first, middle, years, by, dy] */
function cs_people(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) { return []; }
    $out = [];
    foreach (array_chunk($ids, 400) as $chunk) {
        $m = implode(',', array_fill(0, count($chunk), '?'));
        $s = $pdo->prepare("SELECT p.id, COALESCE(p.first_name,'') AS first_name, COALESCE(p.middle_name,'') AS middle_name, COALESCE(p.last_name,'') AS last_name, COALESCE(p.gender,'') AS gender,
                MIN(CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') THEN e.year END) AS by, MIN(CASE WHEN t.gedcom_tag IN ('DEAT','BURI','CREM') THEN e.year END) AS dy
            FROM persons p LEFT JOIN events e ON e.person_id=p.id LEFT JOIN event_types t ON t.id=e.event_type_id WHERE p.id IN ($m) GROUP BY p.id");
        $s->execute($chunk);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $by = $r['by'] !== null ? (int) $r['by'] : null; $dy = $r['dy'] !== null ? (int) $r['dy'] : null;
            $out[(int) $r['id']] = ['name' => trim(preg_replace('/\s+/u', ' ', $r['first_name'] . ' ' . $r['last_name']) ?? '') ?: 'Personne sans nom', 'first' => (string) $r['first_name'], 'middle' => (string) $r['middle_name'],
                'gender' => (string) $r['gender'], 'by' => $by, 'dy' => $dy, 'years' => $by || $dy ? ($by ?: '?') . ' – ' . ($dy ?: '') : ''];
        }
        $s->closeCursor();
    }
    return $out;
}

function carres_suite_get(PDO $pdo, array $q): array
{
    $w = (string) ($q['w'] ?? '');
    return match ($w) {
        'sauve' => cs_sauve($pdo, (int) ($q['since'] ?? 0)),
        'vivants' => ['ids' => cs_kiosk() ? [] : array_keys(array_filter(cs_hidden($pdo), static fn($v) => $v === 'living')), 'kiosk' => cs_kiosk()],
        'prenom' => cs_prenom($pdo, (string) ($q['name'] ?? '')),
        'prenom_jour' => cs_prenom_jour($pdo, (int) ($q['m'] ?? 0), (int) ($q['d'] ?? 0), !empty($q['living'])),
        'citations' => cs_citations($pdo, (string) ($q['src'] ?? 'recits,lettres')),
        'sosa' => cs_sosa($pdo, (int) ($q['n'] ?? 0), (int) ($q['root'] ?? 0)),
        'sans_source' => cs_sans_source($pdo, (int) ($q['root'] ?? 0)),
        'pistes_tableaux' => cs_pistes_tableaux($pdo),
        'lune' => cs_lune($pdo),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}

/* 💾 depuis la dernière copie */
function cs_sauve(PDO $pdo, int $since): array
{
    if ($since <= 0) { return ['persons' => 0, 'media' => 0]; }
    $t = gmdate('Y-m-d H:i:s', $since);
    $s = $pdo->prepare("SELECT count(DISTINCT entity_id) FROM change_log WHERE entity_type='person' AND created_at>=?"); $s->execute([$t]); $persons = (int) $s->fetchColumn(); $s->closeCursor();
    $s = $pdo->prepare('SELECT count(*) FROM media WHERE created_at>=?'); $s->execute([$t]); $media = (int) $s->fetchColumn(); $s->closeCursor();
    return ['persons' => $persons, 'media' => $media];
}

/* 👶 un prénom : jours de fête, combien le portent (on compte, on ne nomme personne ici) */
function cs_prenom(PDO $pdo, string $name): array
{
    if (!function_exists('saint_days_for_name')) { require_once __DIR__ . '/saints.php'; }
    $name = trim(mb_substr(preg_replace('/\s+/u', ' ', $name) ?? '', 0, 40));
    if ($name === '') { return ['name' => '', 'fetes' => [], 'count' => 0]; }
    $fold = function_exists('saint_fold') ? saint_fold($name) : mb_strtolower($name);
    $fetes = [];
    foreach (function_exists('saint_days_for_name') ? saint_days_for_name($name) : [] as [$md, $saint]) { $fetes[] = ['md' => $md, 'saint' => $saint]; }
    $n = 0;
    $s = $pdo->query("SELECT COALESCE(first_name,'') || ' ' || COALESCE(middle_name,'') AS f FROM persons WHERE trim(COALESCE(first_name,''))<>''");
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $f) {
        $words = preg_split('/[\s-]+/u', function_exists('saint_fold') ? saint_fold((string) $f) : mb_strtolower((string) $f)) ?: [];
        if (in_array($fold, $words, true)) { $n++; }
    }
    return ['name' => $name, 'fetes' => array_slice($fetes, 0, 6), 'count' => $n];
}

/* 📛 le prénom du jour et ceux qui le portent */
function cs_prenom_jour(PDO $pdo, int $m, int $d, bool $living): array
{
    if (!function_exists('saints_calendar')) { require_once __DIR__ . '/saints.php'; }
    $m = $m >= 1 && $m <= 12 ? $m : (int) date_ici('n'); $d = $d >= 1 && $d <= 31 ? $d : (int) date_ici('j');
    $md = sprintf('%02d-%02d', $m, $d);
    $saints = saints_calendar()[$md] ?? [];
    $kiosk = cs_kiosk(); $living = $living && !$kiosk;
    $hidden = cs_hidden($pdo);
    $keys = []; foreach ($saints as $sn) { foreach (saint_name_keys($sn) as $k) { if ($k !== '' && !str_contains($k, ' ')) { $keys[$k] = $sn; } } }
    $rows = []; $livingN = 0;
    if ($keys) {
        $s = $pdo->query("SELECT id, COALESCE(first_name,'') AS f, COALESCE(middle_name,'') AS mi FROM persons WHERE trim(COALESCE(first_name,''))<>''");
        $all = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
        foreach ($all as $r) {
            $words = array_values(array_filter(preg_split('/[\s-]+/u', saint_fold(trim($r['f'] . ' ' . $r['mi']))) ?: []));
            $pos = null; foreach ($words as $i => $wd) { if (isset($keys[$wd])) { $pos = $i; break; } }
            if ($pos === null) { continue; }
            $id = (int) $r['id']; $h = $hidden[$id] ?? '';
            if ($h === 'private') { continue; }
            if ($h === 'living') { $livingN++; if (!$living) { continue; } }
            $rows[$id] = ['second' => $pos > 0, 'living' => $h === 'living'];
        }
    }
    $P = cs_people($pdo, array_keys($rows));
    $people = [];
    foreach ($rows as $id => $x) { if (isset($P[$id])) { $people[] = ['id' => $id, 'name' => $P[$id]['name'], 'years' => $P[$id]['years'], 'second' => $x['second'], 'living' => $x['living'], 'by' => $P[$id]['by']]; } }
    usort($people, static fn($a, $b) => [(int) $a['second'], $a['by'] ?? 9999] <=> [(int) $b['second'], $b['by'] ?? 9999]);
    return ['md' => $md, 'day_label' => function_exists('saint_day_label') ? saint_day_label($md) : $md, 'saints' => $saints, 'people' => array_slice($people, 0, 60), 'total' => count($people),
        'living_count' => $kiosk ? 0 : $livingN, 'kiosk' => $kiosk];
}

/* 💬 les phrases à citer */
function cs_sentences(string $text): array
{
    $text = html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />', '</p>'], "\n", $text)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $text = trim(preg_replace('/[ \t\x{00A0}]+/u', ' ', $text) ?? '');
    if ($text === '') { return []; }
    $out = [];
    // d'abord ce qui est entre guillemets
    if (preg_match_all('/[«“"]\s*([^«»“”"]{30,240}?)\s*[»”"]/u', $text, $mm)) { foreach ($mm[1] as $x) { $out[] = trim($x); } }
    foreach (preg_split('/(?<=[.!?…])\s+|\n+/u', $text) ?: [] as $x) {
        $x = (string) preg_replace('/^[\s«»“”"]+|[\s«»“”"]+$/u', '', $x); // lettre par lettre : trim() coupait « Zoë » ou « dû » en deux
        $len = mb_strlen($x);
        if ($len >= 30 && $len <= 240 && preg_match('/\p{L}{3}/u', $x)) { $out[] = $x; }
    }
    return array_values(array_unique($out));
}
function cs_citations(PDO $pdo, string $src): array
{
    $want = array_flip(array_filter(explode(',', $src), static fn($x) => in_array($x, ['recits', 'lettres', 'notes'], true)));
    if (!$want) { $want = ['recits' => 0, 'lettres' => 0]; }
    $hidden = cs_hidden($pdo);
    $ok = static fn(array $ids) => $ids && !array_filter($ids, static fn($id) => isset($hidden[$id])); // seulement des personnes décédées et non confidentielles
    $items = []; $pids = [];
    $add = static function (string $text, int $pid, string $kind, string $what, ?int $year, array $ref) use (&$items, &$pids) {
        foreach (array_slice(cs_sentences($text), 0, 4) as $t) { $items[] = ['text' => $t, 'pid' => $pid, 'kind' => $kind, 'what' => mb_substr($what, 0, 90), 'year' => $year, 'ref' => $ref]; $pids[$pid] = true; }
    };
    if (isset($want['recits']) && cs_has_table($pdo, 'family_memories') && cs_has_table($pdo, 'family_memory_people')) {
        $s = $pdo->query("SELECT m.id, m.kind, m.title, m.content, (SELECT group_concat(person_id) FROM family_memory_people fp WHERE fp.memory_id=m.id) AS who FROM family_memories m WHERE m.kind IN ('story','testimony','expression','tradition','sense','other') AND trim(m.content)<>'' ORDER BY m.id LIMIT 600");
        $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
        foreach ($rows as $r) { $ids = array_map('intval', array_filter(explode(',', (string) $r['who']))); if (!$ok($ids)) { continue; } $add((string) $r['content'], $ids[0], 'recit', (string) $r['title'], null, ['type' => 'person', 'id' => $ids[0]]); }
    }
    if (isset($want['lettres']) && cs_has_col($pdo, 'media', 'correspondence_type')) {
        $s = $pdo->query("SELECT m.id, m.title, m.transcription, m.date_text, (SELECT group_concat(ml.entity_id) FROM media_links ml WHERE ml.media_id=m.id AND ml.entity_type='person') AS who
            FROM media m WHERE trim(COALESCE(m.transcription,''))<>'' AND (trim(COALESCE(m.correspondence_type,''))<>'' OR m.title LIKE '%lettre%' OR COALESCE(m.document_title,'') LIKE '%lettre%') ORDER BY m.id LIMIT 600");
        $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
        $mask = (function_exists('vis_masked') ? vis_masked($pdo) : []) + (function_exists('vis_conf_ids') ? array_flip(vis_conf_ids($pdo, 'media')) : []); // ni image masquée, ni document confidentiel
        foreach ($rows as $r) {
            $ids = array_map('intval', array_filter(explode(',', (string) $r['who']))); if (!$ok($ids) || isset($mask[(int) $r['id']])) { continue; }
            $y = preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', (string) $r['date_text'], $ym) ? (int) $ym[1] : null;
            $add((string) $r['transcription'], $ids[0], 'lettre', (string) $r['title'], $y, ['type' => 'media', 'id' => (int) $r['id'], 'person' => $ids[0]]);
        }
    }
    if (isset($want['notes']) && cs_has_table($pdo, 'notes')) {
        $s = $pdo->query("SELECT id, entity_id, title, body FROM notes WHERE entity_type='person' AND trim(COALESCE(body,''))<>'' ORDER BY id LIMIT 800");
        $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
        foreach ($rows as $r) { $pid = (int) $r['entity_id']; if (!$ok([$pid])) { continue; } $add((string) $r['body'], $pid, 'note', (string) $r['title'], null, ['type' => 'person', 'id' => $pid]); }
    }
    $P = cs_people($pdo, array_keys($pids));
    foreach ($items as &$it) { $it['who'] = $P[$it['pid']]['name'] ?? ''; } unset($it);
    return ['items' => array_slice(array_values(array_filter($items, static fn($x) => $x['who'] !== '')), 0, 400)];
}

/* № un numéro Sosa → la personne et le chemin */
function cs_root(PDO $pdo, int $root): int
{
    if ($root > 0) { $s = $pdo->prepare('SELECT id FROM persons WHERE id=?'); $s->execute([$root]); $ok = (int) $s->fetchColumn(); $s->closeCursor(); if ($ok) { return $ok; } }
    return (int) $pdo->query('SELECT id FROM persons ORDER BY is_start DESC, id LIMIT 1')->fetchColumn();
}
function cs_sosa(PDO $pdo, int $n, int $root): array
{
    if ($n < 1 || $n > 1048575) { throw new LcndaBadInput('Un numéro Sosa entre 1 et 1 048 575.'); }
    $root = cs_root($pdo, $root);
    if (!$root || !function_exists('sosa_positions')) { return ['n' => $n, 'found' => false, 'path' => []]; }
    $gen = (int) floor(log($n, 2)) + 1;
    $pos = sosa_positions($pdo, $root, 60000)['positions'];
    $hidden = cs_kiosk() ? cs_hidden($pdo) : array_filter(cs_hidden($pdo), static fn($v) => $v === 'private');
    $chain = []; for ($k = $n; $k >= 1; $k = intdiv($k, 2)) { array_unshift($chain, $k); }
    $P = cs_people($pdo, array_values(array_intersect_key($pos, array_flip(array_merge($chain, [$n * 2, $n * 2 + 1])))));
    $cell = static function (int $k) use ($pos, $P, $hidden): array {
        $pid = (int) ($pos[$k] ?? 0);
        if (!$pid || !isset($P[$pid])) { return ['n' => $k, 'id' => 0, 'name' => '', 'years' => '', 'g' => $k % 2 ? 'female' : 'male']; }
        if (isset($hidden[$pid])) { return ['n' => $k, 'id' => 0, 'name' => '', 'years' => '', 'hidden' => true, 'g' => $P[$pid]['gender']]; }
        return ['n' => $k, 'id' => $pid, 'name' => $P[$pid]['name'], 'years' => $P[$pid]['years'], 'g' => $P[$pid]['gender']];
    };
    $path = array_map($cell, $chain);
    $me = end($path);
    $known = null; foreach (array_reverse($path) as $c) { if ($c['id']) { $known = $c; break; } } // l'enfant connu le plus proche
    return ['n' => $n, 'gen' => $gen, 'from' => 1 << ($gen - 1), 'to' => (1 << $gen) - 1, 'found' => (bool) $me['id'], 'person' => $me, 'path' => $path,
        'father' => $cell($n * 2), 'mother' => $cell($n * 2 + 1), 'child' => $n > 1 ? $cell(intdiv($n, 2)) : null, 'known' => $me['id'] ? null : $known];
}

/* 📎 sans source */
function cs_sans_source(PDO $pdo, int $root): array
{
    $evp = function_exists('evp_person_events_sql') ? evp_person_events_sql($pdo, 'p.id') : 'SELECT id FROM events WHERE person_id=p.id';
    $sql = "SELECT p.id FROM persons p WHERE NOT EXISTS(SELECT 1 FROM source_links sl WHERE sl.entity_type='person' AND sl.entity_id=p.id)
        AND NOT EXISTS(SELECT 1 FROM source_links sl WHERE sl.entity_type='event' AND sl.entity_id IN ($evp))"
        . (cs_has_table($pdo, 'census_members') ? " AND NOT EXISTS(SELECT 1 FROM source_links sl WHERE sl.entity_type='census' AND sl.entity_id IN (SELECT census_id FROM census_members WHERE person_id=p.id))" : '');
    $s = $pdo->query($sql); $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
    $s = $pdo->query("SELECT e.id, COALESCE(e.person_id, f.partner1_id, f.partner2_id) AS pid, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN families f ON f.id=e.family_id
        WHERE NOT EXISTS(SELECT 1 FROM source_links sl WHERE sl.entity_type='event' AND sl.entity_id=e.id)");
    $evs = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $hidden = cs_kiosk() ? cs_hidden($pdo) : array_filter(cs_hidden($pdo), static fn($v) => $v === 'private');
    $root = cs_root($pdo, $root);
    $sosaOf = [];
    if ($root && function_exists('sosa_positions')) { foreach (sosa_positions($pdo, $root, 60000)['positions'] as $k => $pid) { $sosaOf[(int) $pid] ??= (int) $k; } }
    $pick = static function (array $pids) use ($sosaOf, $hidden): array { $pids = array_values(array_filter(array_unique($pids), static fn($id) => $id && !isset($hidden[$id]))); usort($pids, static fn($a, $b) => [$sosaOf[$a] ?? PHP_INT_MAX, $a] <=> [$sosaOf[$b] ?? PHP_INT_MAX, $b]); return array_slice($pids, 0, 8); };
    $topP = $pick($ids);
    $evRows = array_values(array_filter($evs, static fn($e) => (int) $e['pid'] && !isset($hidden[(int) $e['pid']])));
    usort($evRows, static fn($a, $b) => [$sosaOf[(int) $a['pid']] ?? PHP_INT_MAX, (int) $a['id']] <=> [$sosaOf[(int) $b['pid']] ?? PHP_INT_MAX, (int) $b['id']]);
    $evRows = array_slice($evRows, 0, 8);
    $P = cs_people($pdo, array_merge($topP, array_map(static fn($e) => (int) $e['pid'], $evRows)));
    $row = static fn(int $id, string $sub = '') => ['id' => $id, 'name' => $P[$id]['name'] ?? '', 'years' => $P[$id]['years'] ?? '', 'sosa' => $sosaOf[$id] ?? null, 'sub' => $sub];
    return ['persons' => count(array_filter($ids, static fn($id) => !isset($hidden[$id]))), 'events' => count($evs), 'top_persons' => array_map(static fn($id) => $row($id), $topP),
        'top_events' => array_map(static fn($e) => $row((int) $e['pid'], (string) $e['label']), $evRows)];
}

/* 📌 les ❓ des tableaux */
function cs_pistes_tableaux(PDO $pdo): array
{
    if (cs_kiosk() || !cs_has_table($pdo, 'boards')) { return ['items' => [], 'kiosk' => cs_kiosk()]; }
    $s = $pdo->query("SELECT id, title, data_json FROM boards WHERE data_json LIKE '%\"hyp\"%' ORDER BY updated_at DESC LIMIT 300");
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = [];
    foreach ($rows as $r) {
        $d = json_decode((string) $r['data_json'], true); if (!is_array($d)) { continue; }
        foreach ((array) ($d['items'] ?? []) as $it) {
            if (!is_array($it) || ($it['hyp'] ?? '') !== 'todo') { continue; }
            $t = trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags((string) ($it['text'] ?? $it['label'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? '');
            $out[] = ['board' => (int) $r['id'], 'board_title' => (string) $r['title'], 'item' => (string) ($it['id'] ?? ''), 'text' => mb_substr($t !== '' ? $t : '❓', 0, 140)];
            if (count($out) >= 300) { break 2; }
        }
    }
    return ['items' => $out, 'kiosk' => false];
}

/* 🌙 les grands jours datés au jour près (jamais un vivant ni une fiche confidentielle) */
function cs_lune(PDO $pdo): array
{
    $hidden = cs_hidden($pdo);
    $s = $pdo->query("SELECT e.id, e.date_text, e.date_calendar, t.gedcom_tag AS tag, e.person_id, f.partner1_id, f.partner2_id, COALESCE(e.is_private,0) AS priv
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN families f ON f.id=e.family_id
        WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM','MARR') AND trim(COALESCE(e.date_text,''))<>'' ORDER BY e.year LIMIT 3000");
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = []; $pids = [];
    foreach ($rows as $r) {
        if ((int) $r['priv'] === 1 || (($r['date_calendar'] ?? '') !== '' && $r['date_calendar'] !== 'gregorian')) { continue; }
        $dt = (string) $r['date_text'];
        if (preg_match('/^\s*(\d{4})-(\d{2})-(\d{2})\s*$/', $dt, $m)) { [$y, $mo, $d] = [(int) $m[1], (int) $m[2], (int) $m[3]]; }
        elseif (preg_match('/^\s*(\d{1,2})(?:er)?[\s\/.-]+([\p{L}.]+|\d{1,2})[\s\/.-]+(\d{3,4})\s*$/u', $dt, $m)) { $mo = ctype_digit($m[2]) ? (int) $m[2] : cs_month(mb_strtolower(trim($m[2], '.'))); [$y, $d] = [(int) $m[3], (int) $m[1]]; }
        else { continue; }
        if (!$mo || $d < 1 || $d > 31 || $y < 1000) { continue; }
        $who = array_values(array_filter([(int) $r['person_id'], (int) $r['partner1_id'], (int) $r['partner2_id']]));
        if (!$who || array_filter($who, static fn($id) => isset($hidden[$id]))) { continue; }
        $out[] = ['kind' => $r['tag'] === 'MARR' ? 'union' : 'birth', 'y' => $y, 'm' => $mo, 'd' => $d, 'who' => $who];
        foreach ($who as $id) { $pids[$id] = true; }
        if (count($out) >= 600) { break; }
    }
    $P = cs_people($pdo, array_keys($pids));
    foreach ($out as &$o) { $o['names'] = array_map(static fn($id) => $P[$id]['name'] ?? '', $o['who']); $o['id'] = $o['who'][0]; unset($o['who']); } unset($o);
    return ['items' => $out];
}
function cs_month(string $s): int
{
    $s = strtr($s, ['é' => 'e', 'è' => 'e', 'û' => 'u', 'ô' => 'o']);
    foreach (['janv' => 1, 'fev' => 2, 'mars' => 3, 'avr' => 4, 'mai' => 5, 'juin' => 6, 'juil' => 7, 'aou' => 8, 'sept' => 9, 'oct' => 10, 'nov' => 11, 'dec' => 12] as $k => $v) { if (str_starts_with($s, $k)) { return $v; } }
    return 0;
}
