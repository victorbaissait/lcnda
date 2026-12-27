<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/*
 * 🔗 Liens entre outils, quatrième lot — encore ce qui se lit déjà dans la base, montré là où on en a besoin (rien n'est recopié,
 * rien n'est fusionné). Inclus par lib/liens_outils2.php ; les chips passent par le même panneau (app-liens-outils2.js, data-lio2-host).
 *
 *  34 📍 lieu → 🦠 les crises locales (épidémies, guerres, grands hivers) de son département, d'après les données livrées et les miennes
 *  35 🏺 objet de famille / 📜 souvenir → 🏠 la maison où il est posé (house data_json : souvenirs des pièces et des meubles)
 *  41 📜 souvenir → 💬 le questionnaire d'où vient la réponse (family_questionnaires.imports_json)
 *  44 👤 fiche arrivée par un colis → « Peut-être la même personne que… ↗ » (fc_similar : même nom, même prénom, années proches)
 *  57 🔎 enquête → les fiches changées pendant ses séances de chronomètre (change_log)
 *  58 📚 source → 🕘 ses lignes du journal des modifications ; la ligne du journal → la source (côté page)
 *  61 📍 lieu → 🌍 les grands mouvements qui partent de là ou y arrivent (assets/data/grands-mouvements.json + les miens)
 *  62 👤 fiche ↔ 📐 livre de famille (mise en page : textes liés à une fiche)
 *  65 👤 fiche → « Au musée : n objets ↗ » (museum_items.person_id)
 * Lecture (GET) seulement : une table absente = rien à montrer, rien n'est créé. Mode consultation : ni vivant ni confidentiel,
 * pas de colis, de questionnaire, de journal, ni de livre en cours.
 */

function lio4_extra(PDO $pdo, string $kind, int $id): array
{
    try {
        return match ($kind) {
            'person' => ['museum' => lio4_museum($pdo, $id), 'maybe_same' => lio4_colis_same($pdo, $id), 'books' => lio4_layout_books($pdo, $id)],
            'place' => ['crises' => lio4_place_crises($pdo, $id), 'movements' => lio4_place_movements($pdo, $id)],
            'investigation' => ['changed' => lio4_inv_changed($pdo, $id)],
            'family_object' => ['houses' => lio4_houses_of($pdo, 'object', $id)],
            'family_memory' => ['houses' => lio4_houses_of($pdo, 'memory', $id), 'questionnaires' => lio4_mem_questionnaires($pdo, $id)],
            'source' => ['history' => lio4_source_history($pdo, $id)],
            'layout_doc' => ['people' => lio4_layout_people($pdo, $id)],
            default => [],
        };
    } catch (Throwable $_) { return []; }
}

/* ═════════════ 65 🏛 au musée ═════════════ */
function lio4_museum(PDO $pdo, int $pid): array
{
    if (!lio2_tbl($pdo, 'museum_items') || !lio2_tbl($pdo, 'museum_rooms') || !lio2_tbl($pdo, 'museums')) { return []; }
    if (isset(lio2_hidden_people($pdo)[$pid])) { return []; }
    $s = $pdo->prepare('SELECT r.museum_id, m.title, count(*) AS n, min(r.position * 1000000 + r.id) AS first_room FROM museum_items i JOIN museum_rooms r ON r.id=i.room_id JOIN museums m ON m.id=r.museum_id
        WHERE i.person_id=? GROUP BY r.museum_id ORDER BY n DESC, r.museum_id LIMIT 10');
    $s->execute([$pid]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $idx = $pdo->prepare('SELECT count(*) FROM museum_rooms WHERE museum_id=? AND position * 1000000 + id < CAST(? AS INTEGER)');
    $out = [];
    foreach ($rows as $r) {
        $idx->execute([(int) $r['museum_id'], (int) $r['first_room']]); $room = (int) $idx->fetchColumn(); $idx->closeCursor();
        $n = (int) $r['n'];
        $out[] = ['kind' => 'museum', 'id' => (int) $r['museum_id'], 'title' => trim((string) $r['title']) ?: i18n_t('Musée de famille'), 'icon' => '🏛', 'label' => 'Musée',
            'sub' => $n === 1 ? i18n_t('1 objet') : i18n_t('{n} objets', ['n' => $n]), 'n' => $n, 'room' => $room];
    }
    return $out;
}

/* ═════════════ 44 📦 arrivée par un colis : peut-être la même personne que… ═════════════ */
function lio4_colis_same(PDO $pdo, int $pid): array
{
    if (lio2_kiosk() || !lio2_tbl($pdo, 'colis_imported')) { return []; }
    $s = $pdo->prepare("SELECT colis_id FROM colis_imported WHERE entity_type='person' AND entity_id=? ORDER BY id DESC LIMIT 1"); $s->execute([$pid]);
    $cid = $s->fetchColumn(); $s->closeCursor();
    if ($cid === false) { return []; }
    $p = $pdo->prepare('SELECT first_name, last_name FROM persons WHERE id=?'); $p->execute([$pid]); $me = $p->fetch(PDO::FETCH_ASSOC); $p->closeCursor();
    if (!$me) { return []; }
    if (!function_exists('fc_similar')) { require_once __DIR__ . '/comptes_famille.php'; }
    $years = function_exists('fc_years') ? fc_years($pdo, $pid) : '';
    $y = preg_match('/^(\d{3,4})/', $years, $m) ? (int) $m[1] : null;
    $same = $pdo->prepare("SELECT entity_id FROM colis_imported WHERE colis_id=? AND entity_type='person'"); $same->execute([(string) $cid]);
    $fromSame = array_flip(array_map('intval', $same->fetchAll(PDO::FETCH_COLUMN))); $same->closeCursor();
    $out = [];
    foreach (fc_similar($pdo, (string) $me['first_name'], (string) $me['last_name'], $y) as $c) {
        $oid = (int) $c['id'];
        if ($oid === $pid || isset($fromSame[$oid])) { continue; } // elle-même, ou une autre fiche du même colis
        $it = lio3_person($pdo, $oid, ['sub' => trim(((string) $c['years'] !== '' ? $c['years'] . ' · ' : '') . i18n_t('à comparer'))]);
        if ($it) { $out[] = $it; }
    }
    return $out;
}

/* ═════════════ 62 📐 les livres de famille (mise en page) où paraît la fiche ═════════════ */
function lio4_layout_books(PDO $pdo, int $pid): array
{
    if (lio2_kiosk() || !lio2_tbl($pdo, 'layout_documents')) { return []; }
    $a = '%"dyn":{"type":"person","id":' . $pid . ',%'; $b = '%"dyn":{"type":"person","id":' . $pid . '}%';
    $s = $pdo->prepare('SELECT id, name FROM layout_documents WHERE is_design=0 AND (data_json LIKE ? OR data_json LIKE ?) ORDER BY updated_at DESC, id DESC LIMIT 12');
    $s->execute([$a, $b]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return array_map(static fn($r) => ['kind' => 'layout_doc', 'id' => (int) $r['id'], 'title' => trim((string) $r['name']) ?: i18n_t('Livre de famille'), 'icon' => '📐', 'label' => 'Livre de famille'], $rows);
}
/** les fiches d'un livre (textes liés à une fiche), dans l'ordre des pages */
function lio4_layout_people(PDO $pdo, int $id): array
{
    if (lio2_kiosk() || !lio2_tbl($pdo, 'layout_documents')) { return []; }
    $s = $pdo->prepare('SELECT data_json FROM layout_documents WHERE id=?'); $s->execute([$id]); $j = (string) ($s->fetchColumn() ?: ''); $s->closeCursor();
    if ($j === '' || !preg_match_all('/"dyn":\{"type":"person","id":(\d{1,10})[,}]/', $j, $m)) { return []; }
    $out = [];
    foreach (array_slice(array_values(array_unique(array_map('intval', $m[1]))), 0, 80) as $pid) { if ($it = lio3_person($pdo, $pid)) { $out[] = $it; } }
    return $out;
}

/* ═════════════ 34 🦠 les crises du département du lieu ═════════════ */
function lio4_place_row(PDO $pdo, int $placeId): ?array
{
    $s = $pdo->prepare('SELECT * FROM places WHERE id=?'); $s->execute([$placeId]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ?: null;
}
function lio4_place_crises(PDO $pdo, int $placeId): array
{
    if (!function_exists('historical_crises')) { require_once __DIR__ . '/monde_autour.php'; }
    if (!function_exists('crisis_in_scope') || !function_exists('historical_crises')) { return []; }
    $pl = lio4_place_row($pdo, $placeId); if (!$pl) { return []; }
    // les années où la famille est là (sinon toutes les crises du département se montreraient)
    $y = $pdo->prepare('SELECT min(year), max(year) FROM events WHERE place_id=? AND year IS NOT NULL AND year > 0'); $y->execute([$placeId]); [$y0, $y1] = $y->fetch(PDO::FETCH_NUM) ?: [null, null]; $y->closeCursor();
    if ($y0 === null) { return []; }
    $deaths = $pdo->prepare("SELECT count(*) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.place_id=? AND t.gedcom_tag IN ('DEAT','BURI') AND e.year BETWEEN ? AND ?");
    $out = [];
    foreach (historical_crises($pdo) as $i => $c) {
        [$from, $to, $cat, $title, $scope] = $c;
        if ($scope === 'France' || $to < (int) $y0 - 1 || $from > (int) $y1 + 1) { continue; } // les crises de toute la France sont dans « Épidémies, guerres, hivers »
        try { if (!crisis_in_scope((string) $scope, $pl)) { continue; } } catch (Throwable $_) { continue; }
        $deaths->execute([$placeId, $from, $to]); $n = (int) $deaths->fetchColumn(); $deaths->closeCursor();
        $out[] = ['kind' => 'crisis', 'id' => $i + 1, 'title' => $title . ' (' . ($from === $to ? $from : $from . '–' . $to) . ')', 'icon' => '🦠', 'label' => 'Épidémies, guerres, hivers',
            'sub' => $n ? ($n === 1 ? i18n_t('1 décès de la famille ici') : i18n_t('{n} décès de la famille ici', ['n' => $n])) : i18n_t($cat), 'n' => $n];
    }
    usort($out, static fn($a, $b) => $b['n'] <=> $a['n'] ?: strcmp($a['title'], $b['title']));
    return array_slice($out, 0, 8);
}

/* ═════════════ 61 🌍 les grands mouvements qui partent de ce lieu ou y arrivent ═════════════ */
function lio4_place_movements(PDO $pdo, int $placeId): array
{
    if (!function_exists('mouvements_bundled')) { require_once __DIR__ . '/mouvements.php'; }
    if (!function_exists('mouvements_place_key') || !function_exists('world_place_dept')) { return []; }
    $pl = lio4_place_row($pdo, $placeId); if (!$pl) { return []; }
    $k = mouvements_place_key($pl);
    $all = mouvements_bundled()['mouvements'];
    if (lio2_tbl($pdo, 'own_movements')) { // les miens, lus sans créer la table (mouvements_own la crée)
        foreach ($pdo->query('SELECT * FROM own_movements ORDER BY from_year, id')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $all[] = ['id' => 'o' . (int) $r['id'], 'title' => (string) $r['title'], 'from' => (int) $r['from_year'], 'to' => (int) $r['to_year'], 'de' => mouvements_parse_where((string) $r['de']), 'vers' => mouvements_parse_where((string) $r['vers'])];
        }
    }
    $out = [];
    foreach ($all as $i => $m) {
        $de = mouvements_hit((array) ($m['de'] ?? []), $k); $vers = mouvements_hit((array) ($m['vers'] ?? []), $k);
        if ($de < 2 && $vers < 2) { continue; } // la commune ou son département : pas tout un pays
        $when = (int) ($m['from'] ?? 0) ? ' (' . (int) $m['from'] . '–' . (int) ($m['to'] ?? 0) . ')' : '';
        $out[] = ['kind' => 'movement', 'id' => $i + 1, 'title' => (string) ($m['title'] ?? '') . $when, 'icon' => '🌍', 'label' => 'Grands mouvements',
            'sub' => i18n_t($de >= $vers ? 'on en partait' : 'on y arrivait'), 'hit' => max($de, $vers)];
    }
    usort($out, static fn($a, $b) => $b['hit'] <=> $a['hit'] ?: strcmp($a['title'], $b['title']));
    return array_slice($out, 0, 8);
}

/* ═════════════ 57 🔎 les fiches changées pendant l'enquête (séances du chronomètre) ═════════════ */
function lio4_inv_changed(PDO $pdo, int $inv): array
{
    $sessions = [];
    if (lio2_tbl($pdo, 'investigation_time_log')) {
        $s = $pdo->prepare('SELECT started, seconds FROM investigation_time_log WHERE investigation_id=? ORDER BY id DESC LIMIT 200'); $s->execute([$inv]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $t0 = strtotime((string) $r['started']); if ($t0) { $sessions[] = [$t0, $t0 + max(0, (int) $r['seconds'])]; } }
        $s->closeCursor();
    }
    if (lio2_tbl($pdo, 'investigation_extras') && lio2_col($pdo, 'investigation_extras', 'chrono_started')) { // la séance en cours
        $s = $pdo->prepare('SELECT chrono_started FROM investigation_extras WHERE investigation_id=?'); $s->execute([$inv]); $st = (string) ($s->fetchColumn() ?: ''); $s->closeCursor();
        if ($st !== '' && ($t0 = strtotime($st))) { $sessions[] = [$t0, time() + 60]; }
    }
    if (!$sessions) { return []; }
    // le chronomètre note l'heure de l'ordinateur ; le journal, l'heure UTC (CURRENT_TIMESTAMP)
    $q = $pdo->prepare("SELECT entity_type, entity_id FROM change_log WHERE created_at BETWEEN ? AND ? AND entity_type IN ('person','event','family') AND entity_id IS NOT NULL ORDER BY id LIMIT 500");
    $ev = $pdo->prepare('SELECT e.person_id, f.partner1_id, f.partner2_id FROM events e LEFT JOIN families f ON f.id=e.family_id WHERE e.id=?');
    $fa = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?');
    $count = [];
    foreach ($sessions as [$a, $b]) {
        $q->execute([gmdate('Y-m-d H:i:s', $a), gmdate('Y-m-d H:i:s', $b)]); $rows = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
        foreach ($rows as $r) {
            $ids = [];
            if ($r['entity_type'] === 'person') { $ids = [(int) $r['entity_id']]; }
            elseif ($r['entity_type'] === 'event') { $ev->execute([(int) $r['entity_id']]); $e = $ev->fetch(PDO::FETCH_NUM) ?: []; $ev->closeCursor(); $ids = $e && $e[0] ? [(int) $e[0]] : array_slice($e, 1); }
            else { $fa->execute([(int) $r['entity_id']]); $ids = $fa->fetch(PDO::FETCH_NUM) ?: []; $fa->closeCursor(); }
            foreach ($ids as $pid) { $pid = (int) $pid; if ($pid > 0) { $count[$pid] = ($count[$pid] ?? 0) + 1; } }
        }
    }
    arsort($count);
    $out = [];
    foreach (array_slice($count, 0, 40, true) as $pid => $n) {
        if ($it = lio3_person($pdo, (int) $pid, ['sub' => $n === 1 ? i18n_t('1 modification') : i18n_t('{n} modifications', ['n' => $n])])) { $out[] = $it; }
        if (count($out) >= 30) { break; }
    }
    return $out;
}

/* ═════════════ 35 🏠 la maison où l'objet (ou le souvenir) est posé ═════════════ */
function lio4_houses_of(PDO $pdo, string $type, int $id): array
{
    if (!lio2_tbl($pdo, 'houses')) { return []; }
    $s = $pdo->prepare('SELECT id, name, place_text, data_json FROM houses WHERE data_json LIKE ? ORDER BY updated_at DESC, id DESC LIMIT 200'); $s->execute(['%"mid":' . $id . '%']);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = [];
    foreach ($rows as $h) {
        $where = [];
        $walk = static function ($node, int $depth) use (&$walk, &$where, $type, $id): void {
            if ($depth > 12 || !is_array($node)) { return; }
            if (isset($node['mem']) && is_array($node['mem'])) {
                foreach ($node['mem'] as $m) { if (is_array($m) && ($m['type'] ?? '') === $type && (int) ($m['mid'] ?? 0) === $id) { $where[] = trim((string) ($node['name'] ?? $node['label'] ?? '')); } }
            }
            foreach ($node as $v) { if (is_array($v)) { $walk($v, $depth + 1); } }
        };
        $walk(json_decode((string) $h['data_json'], true), 0);
        if (!$where) { continue; }
        $out[] = ['kind' => 'house', 'id' => (int) $h['id'], 'title' => trim((string) $h['name']) ?: (trim((string) $h['place_text']) ?: i18n_t('Maison')), 'icon' => '🏠', 'label' => 'Maison',
            'sub' => implode(', ', array_slice(array_values(array_unique(array_filter($where))), 0, 3))];
        if (count($out) >= 10) { break; }
    }
    return $out;
}

/* ═════════════ 41 💬 le questionnaire d'où vient ce souvenir ═════════════ */
function lio4_mem_questionnaires(PDO $pdo, int $mid): array
{
    if (lio2_kiosk() || !lio2_tbl($pdo, 'family_questionnaires')) { return []; }
    $s = $pdo->prepare('SELECT id, title, imports_json FROM family_questionnaires WHERE imports_json LIKE ? ORDER BY id DESC LIMIT 100'); $s->execute(['%' . $mid . '%']);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $q) {
        $imp = json_decode((string) $q['imports_json'], true);
        $hit = false;
        foreach (is_array($imp) ? $imp : [] as $i) { if (is_array($i) && in_array($mid, array_map('intval', (array) ($i['memory_ids'] ?? [])), true)) { $hit = true; break; } }
        if ($hit) { $out[] = ['kind' => 'questionnaire', 'id' => (int) $q['id'], 'title' => trim((string) $q['title']) ?: i18n_t('Questionnaire'), 'icon' => '💬', 'label' => 'Questions aux proches']; }
    }
    $s->closeCursor();
    return $out;
}

/* ═════════════ 58 🕘 le journal des modifications d'une source ═════════════ */
function lio4_source_history(PDO $pdo, int $sid): array
{
    if (lio2_kiosk()) { return []; }
    $s = $pdo->prepare("SELECT id, action, summary, created_at FROM change_log WHERE entity_type='source' AND entity_id=? ORDER BY id DESC LIMIT 20"); $s->execute([$sid]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return array_map(static fn($r) => ['kind' => 'change', 'id' => (int) $r['id'], 'title' => mb_substr(trim((string) $r['summary']) ?: (string) $r['action'], 0, 140), 'icon' => '🕘', 'label' => 'Journal des modifications',
        'sub' => jour_note((string) $r['created_at'])], $rows);
}

/* ═════════════ 38 📘 livret de famille : les dates qui ne vont pas ensemble ═════════════ */
/** [{level: red|orange|yellow, text}] — rien n'est changé, c'est à vérifier sur le livret ou sur la fiche */
function lio4_booklet_checks(array $d, array $people = []): array
{
    if (!function_exists('event_date_point')) { require_once __DIR__ . '/calendars.php'; }
    $pt = static function (string $t): ?array { $t = trim($t); if ($t === '') { return null; } $p = event_date_point($t); return $p ? ['y' => (int) $p[0], 'key' => (string) $p[1], 'exact' => (bool) $p[2]] : null; };
    // comparer deux dates : -1, 0, 1, ou null quand on ne peut pas dire (une année seule contre la même année)
    $cmp = static function (?array $a, ?array $b): ?int {
        if (!$a || !$b) { return null; }
        if ($a['y'] !== $b['y']) { return $a['y'] <=> $b['y']; }
        $la = strlen($a['key']); $lb = strlen($b['key']);
        if ($la < 10 || $lb < 10) { $n = min($la, $lb); if ($n <= 4) { return null; } $c = strcmp(substr($a['key'], 0, $n), substr($b['key'], 0, $n)); return $c === 0 ? null : ($c < 0 ? -1 : 1); }
        return strcmp($a['key'], $b['key']) <=> 0;
    };
    $name = static fn(array $s, string $dflt): string => trim((string) ($s['written_name'] ?? '')) ?: $dflt;
    $out = [];
    $add = static function (string $level, string $text, array $v = []) use (&$out): void { $out[] = ['level' => $level, 'text' => i18n_t($text, $v)]; };
    $mar = $pt((string) ($d['marriage_date'] ?? ''));
    $div = $pt((string) ($d['divorce_date'] ?? ''));
    $iss = $pt((string) ($d['issued'] ?? ''));
    $h = (array) ($d['husband'] ?? []); $w = (array) ($d['wife'] ?? []);
    $hb = $pt((string) ($h['birth_date'] ?? '')); $wb = $pt((string) ($w['birth_date'] ?? ''));
    $hd = $pt((string) ($h['death_date'] ?? '')); $wd = $pt((string) ($w['death_date'] ?? ''));
    if ($div && $mar && $cmp($div, $mar) === -1) { $add('red', 'Le divorce ({d}) est écrit avant le mariage ({m}).', ['d' => $d['divorce_date'], 'm' => $d['marriage_date']]); }
    foreach ([[$h, $hd, 'Époux'], [$w, $wd, 'Épouse']] as [$s, $dd, $role]) {
        if ($dd && $mar && $cmp($dd, $mar) === -1) { $add('red', '{who} : décès ({d}) avant le mariage ({m}).', ['who' => $name($s, i18n_t($role)), 'd' => $s['death_date'], 'm' => $d['marriage_date']]); }
    }
    foreach ([[$h, $hb, 'Époux'], [$w, $wb, 'Épouse']] as [$s, $bb, $role]) {
        if ($bb && $mar && $mar['y'] - $bb['y'] < 14 && $cmp($bb, $mar) !== null) { $add($mar['y'] < $bb['y'] ? 'red' : 'orange', '{who} : {n} ans au mariage.', ['who' => $name($s, i18n_t($role)), 'n' => $mar['y'] - $bb['y']]); }
    }
    if ($iss && $mar && $iss['y'] < $mar['y'] - 1) { $add('yellow', 'Le livret est délivré ({i}) bien avant le mariage ({m}).', ['i' => $d['issued'], 'm' => $d['marriage_date']]); }
    $prev = null; $prevName = '';
    foreach (array_values((array) ($d['children'] ?? [])) as $i => $c) {
        $cn = $name($c, i18n_t('Enfant n°{n}', ['n' => $i + 1]));
        $cb = $pt((string) ($c['birth_date'] ?? ''));
        if (!$cb) { continue; }
        if ($mar && $cmp($cb, $mar) === -1) { $add('yellow', '{who} est né(e) ({b}) avant le mariage ({m}) : reconnu(e), légitimé(e) ?', ['who' => $cn, 'b' => $c['birth_date'], 'm' => $d['marriage_date']]); }
        if ($wd && $cmp($cb, $wd) === 1) { $add('red', '{who} est né(e) ({b}) après le décès de sa mère ({d}).', ['who' => $cn, 'b' => $c['birth_date'], 'd' => $w['death_date']]); }
        if ($hd && $cb['y'] > $hd['y'] + 1) { $add('red', '{who} est né(e) ({b}) plus de neuf mois après le décès de son père ({d}).', ['who' => $cn, 'b' => $c['birth_date'], 'd' => $h['death_date']]); }
        if ($wb) { $age = $cb['y'] - $wb['y']; if ($age < 13 || $age > 50) { $add($age < 10 || $age > 55 ? 'red' : 'orange', 'La mère aurait {n} ans à la naissance de {who}.', ['n' => $age, 'who' => $cn]); } }
        if ($prev && $cmp($cb, $prev) === -1) { $add('yellow', '{who} ({b}) est inscrit(e) après {prev}, né(e) plus tard : l’ordre des enfants ?', ['who' => $cn, 'b' => $c['birth_date'], 'prev' => $prevName]); }
        elseif ($prev && $cb['y'] - $prev['y'] >= 8) { $add('yellow', '{n} ans entre {prev} et {who} : un enfant manque ?', ['n' => $cb['y'] - $prev['y'], 'prev' => $prevName, 'who' => $cn]); }
        $prev = $cb; $prevName = $cn;
    }
    // ce que dit le livret, ce que dit la fiche reliée (années différentes)
    $slots = [['husband', $h, 'Époux'], ['wife', $w, 'Épouse']];
    foreach (array_values((array) ($d['children'] ?? [])) as $i => $c) { $slots[] = ['child', $c, i18n_t('Enfant n°{n}', ['n' => $i + 1])]; }
    foreach ($slots as [, $s, $role]) {
        $p = $people[(int) ($s['person_id'] ?? 0)] ?? null; if (!$p) { continue; }
        foreach ([['birth_date', 'birth', 'naissance'], ['death_date', 'death', 'décès']] as [$k, $pk, $what]) {
            $a = $pt((string) ($s[$k] ?? '')); $b = $pt((string) ($p[$pk] ?? ''));
            if ($a && $b && $a['y'] !== $b['y']) { $add('orange', '{who} : le livret dit {a}, la fiche dit {b} ({what}).', ['who' => $name($s, i18n_t($role)), 'a' => $s[$k], 'b' => $p[$pk], 'what' => i18n_t($what)]); }
        }
    }
    return $out;
}
