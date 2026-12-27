<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🧩 Dix nouveaux widgets du tableau de bord (maquette docs/design/widgets-partout.html, section 7 ; écran :
 * assets/js/heritage-widgets-nouveaux.js). Ici, seulement ce qui doit se calculer sur le serveur, en LECTURE SEULE
 * (aucune table créée, aucune écriture : db_table_exists avant chaque table facultative).
 *
 * GET api.php?action=widgets_nouveaux&w=…
 *   nom       🔤 le nom de famille du jour : &day=AAAA-MM-JJ &skip=N (↻) &min=N (porteurs au moins) &ex=NOM,NOM (exclus)
 *             (mêmes regroupements que Listes → 🔤 Noms de famille, lp_fold_name de lib/listes_plus.php)
 *   pres      📍 ancêtres près d'ici : &place_id=N ou &city=texte (« ma commune »), &km=5…100
 *             (les événements du rayon viennent de « Tout autour d'un lieu », al_data de lib/autour_lieu.php)
 *   souvenir  🎞 un son, une vidéo ou un document au hasard : &kinds=audio,video,document &seed=N
 *   budget    💶 le Budget de recherche d'un mois (table research_budget, catégories research_budget_categories) : &month=AAAA-MM
 *   cousinade 🎉 les cousinades (cousinade_list de lib/cousinade.php) et leurs tâches restantes (cousinade_plan, kind « task »)
 *   livre     📖 les livres de la mise en page (layout_documents) et, pour l'un (&id=N), pages faites, chapitres vides, cadres sans photo
 *
 * Confidentialité : une fiche confidentielle (et un événement confidentiel) n'apparaît jamais ; en mode consultation et pour un
 * appareil invité (kiosk_state), aussi les vivants et les vivants probables (même règle que l'export « Pour partager » :
 * df_hidden_people de lib/dates_feter.php) ; les cousinades (adresses de vivants) ne se montrent pas du tout.
 */

require_once __DIR__ . '/dates_feter.php';

function wn_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** les fiches à ne pas montrer : confidentielles toujours ; en consultation aussi les vivants (et vivants probables) */
function wn_hidden(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) { return $cache; }
    $kiosk = wn_kiosk();
    if ($kiosk) {
        try { return $cache = array_fill_keys(array_keys(df_hidden_people($pdo)), true); }
        catch (Throwable $_) { return $cache = array_fill_keys(array_map('intval', $pdo->query('SELECT id FROM persons')->fetchAll(PDO::FETCH_COLUMN)), true); } // dans le doute, personne
    }
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    return $cache = $hasPriv ? array_fill_keys(array_map('intval', $pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1')->fetchAll(PDO::FETCH_COLUMN)), true) : [];
}

function wn_has_col(PDO $pdo, string $t, string $c): bool
{
    $s = $pdo->prepare('SELECT 1 FROM pragma_table_info(?) WHERE name=?'); $s->execute([$t, $c]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    return $ok;
}

function wn_fold(string $s): string
{
    if (function_exists('lp_fold_name')) { return lp_fold_name($s); }
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', ascii_fold(mb_strtolower(trim($s)))));
}

function wn_get(PDO $pdo, array $q): array
{
    $w = is_scalar($q['w'] ?? null) ? (string) $q['w'] : '';
    $kiosk = wn_kiosk();
    return match ($w) {
        'nom' => calc_cached($pdo, 'wn_nom_' . substr(md5(json_encode([$q['day'] ?? '', $q['skip'] ?? '', $q['min'] ?? '', $q['ex'] ?? ''])), 0, 12),
            ['persons', 'events', 'event_types', 'families', 'family_children', 'places', 'name_variants'], [$q['day'] ?? '', $q['skip'] ?? '', $q['min'] ?? '', $q['ex'] ?? '', $kiosk], static fn() => wn_surname_day($pdo, $q)),
        'pres' => wn_near($pdo, $q),
        'souvenir' => wn_souvenir($pdo, $q),
        'budget' => wn_budget($pdo, $q),
        'cousinade' => wn_cousinade($pdo),
        'livre' => wn_book($pdo, $q),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}

/* ═════════════ 🔤 le nom de famille du jour ═════════════ */
function wn_surname_day(PDO $pdo, array $q): array
{
    if (is_file(__DIR__ . '/listes_plus.php')) { require_once __DIR__ . '/listes_plus.php'; }
    $day = preg_match('/^\d{4}-\d\d-\d\d$/', (string) ($q['day'] ?? '')) ? (string) $q['day'] : date_ici('Y-m-d');
    $skip = max(0, min(100000, safe_int($q['skip'] ?? 0)));
    $min = max(1, min(500, safe_int($q['min'] ?? 1) ?: 1));
    $ex = [];
    foreach (explode(',', mb_substr(is_scalar($q['ex'] ?? null) ? (string) $q['ex'] : '', 0, 2000)) as $x) { $k = wn_fold($x); if ($k !== '') { $ex[$k] = true; } }
    $hidden = wn_hidden($pdo);
    $animal = wn_has_col($pdo, 'persons', 'kind') ? " AND COALESCE(p.kind,'human')<>'animal'" : '';
    $sql = "SELECT p.id, trim(p.last_name) AS last_name,
        (SELECT min(e.year) FROM events e WHERE e.person_id=p.id AND e.year IS NOT NULL) AS y1,
        (SELECT max(e.year) FROM events e WHERE e.person_id=p.id AND e.year IS NOT NULL) AS y2,
        (SELECT trim(pl.name || CASE WHEN COALESCE(pl.county,'')<>'' THEN ' (' || pl.county || ')' ELSE '' END) FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','BAPM','CHR') ORDER BY e.year LIMIT 1) AS place
        FROM persons p WHERE trim(COALESCE(p.last_name,''))<>''" . $animal;
    $by = [];
    foreach ($pdo->query($sql) as $r) {
        if (isset($hidden[(int) $r['id']])) { continue; }
        $k = wn_fold((string) $r['last_name']); if ($k === '') { continue; }
        $g = &$by[$k];
        if (!$g) { $g = ['key' => $k, 'names' => [], 'count' => 0, 'from' => null, 'to' => null, 'places' => [], 'ids' => []]; }
        $g['count']++; $g['names'][$r['last_name']] = ($g['names'][$r['last_name']] ?? 0) + 1; $g['ids'][] = (int) $r['id'];
        if ($r['y1'] !== null) { $g['from'] = $g['from'] === null ? (int) $r['y1'] : min($g['from'], (int) $r['y1']); }
        if ($r['y2'] !== null) { $g['to'] = $g['to'] === null ? (int) $r['y2'] : max($g['to'], (int) $r['y2']); }
        if ($r['place']) { $g['places'][$r['place']] = ($g['places'][$r['place']] ?? 0) + 1; }
        unset($g);
    }
    $all = count($by);
    $cands = array_values(array_filter($by, static fn($g) => $g['count'] >= $min && !isset($ex[$g['key']])));
    usort($cands, static fn($a, $b) => strcmp($a['key'], $b['key']));
    if (!$cands) { return ['name' => null, 'total' => 0, 'all' => $all, 'kiosk' => wn_kiosk()]; }
    $i = (int) ((crc32('lcnda-nom-du-jour|' . $day) + $skip) % count($cands));
    $g = $cands[$i];
    $variants = [];
    if (db_table_exists($pdo, 'name_variants') && $g['ids']) {
        $s = $pdo->query('SELECT DISTINCT trim(last_name) AS v FROM name_variants WHERE person_id IN (' . implode(',', array_slice($g['ids'], 0, 5000)) . ") AND COALESCE(type,'')<>'misread' AND trim(COALESCE(last_name,''))<>''");
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $v) { if (wn_fold((string) $v) !== $g['key']) { $variants[(string) $v] = true; } }
    }
    arsort($g['names']); arsort($g['places']);
    $names = array_keys($g['names']);
    return ['name' => ['key' => $g['key'], 'name' => (string) $names[0], 'spellings' => array_slice(array_map('strval', $names), 1, 6), 'variants' => array_slice(array_keys($variants), 0, 8),
        'count' => $g['count'], 'from' => $g['from'], 'to' => $g['to'], 'places' => array_slice(array_keys($g['places']), 0, 3)], 'total' => count($cands), 'all' => $all, 'kiosk' => wn_kiosk()];
}

/* ═════════════ 📍 ancêtres près d'ici ═════════════ */
function wn_near(PDO $pdo, array $q): array
{
    require_once __DIR__ . '/autour_lieu.php';
    $km = max(5, min(100, safe_int($q['km'] ?? 20) ?: 20));
    $placeId = max(0, safe_int($q['place_id'] ?? 0));
    $city = trim(mb_substr(is_scalar($q['city'] ?? null) ? (string) $q['city'] : '', 0, 120));
    $unplaced = (int) $pdo->query('SELECT count(DISTINCT e.place_id) FROM events e JOIN places pl ON pl.id=e.place_id WHERE pl.latitude IS NULL OR pl.longitude IS NULL')->fetchColumn();
    $placed = (int) $pdo->query('SELECT count(*) FROM places WHERE latitude IS NOT NULL AND longitude IS NOT NULL')->fetchColumn();
    $center = null;
    if ($placeId) {
        $s = $pdo->prepare('SELECT id, name, county, latitude, longitude FROM places WHERE id=?'); $s->execute([$placeId]); $center = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor();
    } elseif ($city !== '') {
        $want = wn_fold($city);
        foreach ($pdo->query('SELECT id, name, county, latitude, longitude FROM places WHERE latitude IS NOT NULL AND longitude IS NOT NULL ORDER BY id') as $p) {
            if (wn_fold((string) $p['name']) === $want) { $center = $p; break; }
        }
        if (!$center) { return ['center' => null, 'city' => $city, 'reason' => 'city_unknown', 'items' => [], 'unplaced' => $unplaced, 'placed' => $placed, 'km' => $km]; }
    }
    if (!$center) { return ['center' => null, 'reason' => 'none', 'items' => [], 'unplaced' => $unplaced, 'placed' => $placed, 'km' => $km]; }
    $c = ['id' => (int) $center['id'], 'name' => trim((string) $center['name'] . ($center['county'] ? ', ' . $center['county'] : ''))];
    if ($center['latitude'] === null || $center['longitude'] === null || $center['latitude'] === '' || $center['longitude'] === '') {
        return ['center' => $c, 'reason' => 'no_coords', 'items' => [], 'unplaced' => $unplaced, 'placed' => $placed, 'km' => $km];
    }
    $r = al_data($pdo, ['lat' => (string) $center['latitude'], 'lon' => (string) $center['longitude'], 'km' => (string) $km, 'place_id' => (string) $c['id']]);
    $rows = array_values(array_filter($r['items'] ?? [], static fn($it) => in_array($it['k'] ?? '', ['births', 'marriages', 'deaths'], true) && !empty($it['e'])));
    // les personnes de chaque événement (la fiche, ou les deux du couple), pour écarter ce qui ne se montre pas
    $hidden = wn_hidden($pdo);
    $evIds = array_map(static fn($it) => (int) $it['e'], $rows);
    $ev = [];
    $priv = wn_has_col($pdo, 'events', 'is_private');
    foreach (array_chunk($evIds, 500) as $ch) {
        foreach ($pdo->query('SELECT e.id, e.person_id, f.partner1_id, f.partner2_id' . ($priv ? ', COALESCE(e.is_private,0) AS ep' : ', 0 AS ep') . ' FROM events e LEFT JOIN families f ON f.id=e.family_id WHERE e.id IN (' . implode(',', array_map('intval', $ch)) . ')') as $e) {
            $ev[(int) $e['id']] = $e;
        }
    }
    $out = [];
    foreach ($rows as $it) {
        $e = $ev[(int) $it['e']] ?? null; if (!$e || (int) $e['ep'] === 1) { continue; }
        $people = array_values(array_filter([(int) $e['person_id'], (int) $e['partner1_id'], (int) $e['partner2_id']]));
        if (!$people || array_filter($people, static fn($p) => isset($hidden[$p]))) { continue; }
        $out[] = ['k' => $it['k'], 't' => (string) $it['t'], 'y' => $it['y'] ?? null, 'km' => (float) $it['km'], 'pl' => (string) ($it['pl'] ?? ''), 'p' => $people[0], 'e' => (int) $it['e']];
    }
    usort($out, static fn($a, $b) => [$a['km'], $a['y'] ?? 9999, $a['e']] <=> [$b['km'], $b['y'] ?? 9999, $b['e']]);
    return ['center' => $c, 'reason' => '', 'items' => array_slice($out, 0, 500), 'total' => count($out), 'people' => count(array_unique(array_column($out, 'p'))), 'unplaced' => $unplaced, 'placed' => $placed, 'km' => $km, 'kiosk' => wn_kiosk()];
}

/* ═════════════ 🎞 un souvenir au hasard : son, vidéo, document ═════════════ */
const WN_KINDS = ['audio' => ['audio'], 'video' => ['video'], 'document' => ['document', 'pdf']];

function wn_souvenir(PDO $pdo, array $q): array
{
    $want = array_values(array_intersect(explode(',', is_scalar($q['kinds'] ?? null) ? (string) $q['kinds'] : ''), array_keys(WN_KINDS))) ?: array_keys(WN_KINDS);
    $types = [];
    foreach ($want as $k) { array_push($types, ...WN_KINDS[$k]); }
    $in = implode(',', array_map(static fn($t) => $pdo->quote($t), $types));
    $mask = function_exists('vis_masked_sql') ? vis_masked_sql('m.id') : '';
    $ids = array_map('intval', $pdo->query("SELECT m.id FROM media m WHERE m.filename<>'' AND m.media_type IN ($in)" . $mask . ' ORDER BY m.id')->fetchAll(PDO::FETCH_COLUMN));
    if (!$ids) { return ['media' => null, 'total' => 0, 'kinds' => $want]; }
    // ce qui montre une fiche cachée (confidentielle ; en consultation aussi un vivant) ou un événement confidentiel ne sort pas
    $hidden = wn_hidden($pdo);
    $blocked = [];
    $inIds = static fn(array $l) => implode(',', $l);
    foreach (array_chunk($ids, 900) as $ch) {
        $list = $inIds($ch);
        foreach ($pdo->query("SELECT media_id, entity_id FROM media_links WHERE entity_type='person' AND media_id IN ($list)") as $l) { if (isset($hidden[(int) $l['entity_id']])) { $blocked[(int) $l['media_id']] = true; } }
        $priv = wn_has_col($pdo, 'events', 'is_private');
        foreach ($pdo->query('SELECT ml.media_id, e.person_id, f.partner1_id, f.partner2_id' . ($priv ? ', COALESCE(e.is_private,0) AS ep' : ', 0 AS ep') . " FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id LEFT JOIN families f ON f.id=e.family_id WHERE ml.media_id IN ($list)") as $l) {
            if ((int) $l['ep'] === 1 || isset($hidden[(int) $l['person_id']]) || isset($hidden[(int) $l['partner1_id']]) || isset($hidden[(int) $l['partner2_id']])) { $blocked[(int) $l['media_id']] = true; }
        }
        foreach ($pdo->query("SELECT ml.media_id, f.partner1_id, f.partner2_id FROM media_links ml JOIN families f ON ml.entity_type='family' AND f.id=ml.entity_id WHERE ml.media_id IN ($list)") as $l) {
            if (isset($hidden[(int) $l['partner1_id']]) || isset($hidden[(int) $l['partner2_id']])) { $blocked[(int) $l['media_id']] = true; }
        }
        if (db_table_exists($pdo, 'media_tags')) {
            foreach ($pdo->query("SELECT media_id, person_id FROM media_tags WHERE media_id IN ($list)") as $l) { if (isset($hidden[(int) $l['person_id']])) { $blocked[(int) $l['media_id']] = true; } }
        }
    }
    $ok = array_values(array_filter($ids, static fn($id) => !isset($blocked[$id])));
    if (!$ok) { return ['media' => null, 'total' => 0, 'kinds' => $want]; }
    $seed = safe_int($q['seed'] ?? 0) ?: random_int(1, PHP_INT_MAX >> 1);
    $id = $ok[abs($seed % count($ok))]; // le reste d'abord : abs(PHP_INT_MIN) n'est plus un entier
    $dur = wn_has_col($pdo, 'media', 'duration_seconds') ? ', duration_seconds' : ', NULL AS duration_seconds';
    $s = $pdo->prepare("SELECT id, title, document_title, description, media_type, filename, thumbnail, date_text$dur FROM media WHERE id=?"); $s->execute([$id]); $m = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    $who = '';
    $p = $pdo->prepare("SELECT p.id, p.first_name, p.last_name FROM media_links ml JOIN persons p ON p.id=ml.entity_id WHERE ml.entity_type='person' AND ml.media_id=? ORDER BY ml.rowid LIMIT 1");
    $p->execute([$id]); $pr = $p->fetch(PDO::FETCH_ASSOC); $p->closeCursor();
    if ($pr && !isset($hidden[(int) $pr['id']])) { $who = trim($pr['first_name'] . ' ' . $pr['last_name']); }
    $kind = in_array($m['media_type'], ['audio', 'video'], true) ? $m['media_type'] : 'document';
    return ['media' => ['id' => (int) $m['id'], 'title' => (string) ($m['title'] ?: $m['document_title'] ?: $m['filename']), 'description' => mb_substr((string) $m['description'], 0, 300), 'media_type' => (string) $m['media_type'],
        'kind' => $kind, 'filename' => (string) $m['filename'], 'thumbnail' => (string) $m['thumbnail'], 'date_text' => (string) $m['date_text'], 'duration' => $m['duration_seconds'] !== null ? (int) $m['duration_seconds'] : null,
        'person_id' => $who !== '' ? (int) $pr['id'] : null, 'person' => $who], 'total' => count($ok), 'kinds' => $want];
}

/* ═════════════ 💶 le Budget de recherche du mois ═════════════ */
function wn_budget(PDO $pdo, array $q): array
{
    $month = preg_match('/^\d{4}-\d\d$/', (string) ($q['month'] ?? '')) ? (string) $q['month'] : date_ici('Y-m');
    $cats = function_exists('research_budget_categories') ? research_budget_categories() : [];
    if (!db_table_exists($pdo, 'research_budget')) { return ['month' => $month, 'total' => 0.0, 'lines' => 0, 'by' => [], 'all_lines' => 0, 'categories' => $cats]; }
    $s = $pdo->prepare("SELECT category, COALESCE(SUM(amount),0) AS s, count(*) AS n FROM research_budget WHERE expense_date LIKE ? GROUP BY category ORDER BY s DESC");
    $s->execute([$month . '%']);
    $by = []; $total = 0.0; $lines = 0;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $c = (string) $r['category']; $c = isset($cats[$c]) ? $c : 'autre'; $by[$c] = ['key' => $c, 'label' => $cats[$c] ?? 'Autre', 'sum' => ($by[$c]['sum'] ?? 0) + (float) $r['s'], 'n' => ($by[$c]['n'] ?? 0) + (int) $r['n']]; $total += (float) $r['s']; $lines += (int) $r['n']; }
    $all = (int) $pdo->query('SELECT count(*) FROM research_budget')->fetchColumn();
    $cur = (string) ($pdo->query("SELECT currency FROM research_budget WHERE COALESCE(currency,'')<>'' GROUP BY currency ORDER BY count(*) DESC LIMIT 1")->fetchColumn() ?: 'EUR');
    return ['month' => $month, 'total' => round($total, 2), 'lines' => $lines, 'by' => array_values($by), 'all_lines' => $all, 'currency' => $cur, 'categories' => $cats];
}

/* ═════════════ 🎉 la prochaine cousinade ═════════════ */
function wn_cousinade(PDO $pdo): array
{
    if (wn_kiosk()) { return ['kiosk' => true, 'items' => []]; }
    if (!db_table_exists($pdo, 'cousinades') || !db_table_exists($pdo, 'cousinade_guests') || !function_exists('cousinade_list')) { return ['items' => []]; }
    $list = cousinade_list($pdo);
    $tasks = [];
    if (db_table_exists($pdo, 'cousinade_plan')) {
        foreach ($pdo->query("SELECT cousinade_id, data_json FROM cousinade_plan WHERE kind='task'") as $r) {
            $d = json_decode((string) $r['data_json'], true) ?: [];
            $k = (int) $r['cousinade_id'];
            $tasks[$k] ??= ['all' => 0, 'left' => 0, 'next' => []];
            $tasks[$k]['all']++;
            if (empty($d['done'])) { $tasks[$k]['left']++; if (count($tasks[$k]['next']) < 3) { $tasks[$k]['next'][] = mb_substr((string) ($d['title'] ?? ''), 0, 120); } }
        }
    }
    return ['items' => array_map(static fn($c) => ['id' => $c['id'], 'title' => $c['title'], 'date_text' => $c['date_text'], 'place_text' => $c['place_text'], 'ancestor' => $c['ancestor'],
        'invited' => $c['invited'], 'yes' => $c['yes'], 'waiting' => $c['waiting'], 'tasks' => $tasks[$c['id']] ?? ['all' => 0, 'left' => 0, 'next' => []], 'updated_at' => $c['updated_at']], $list)];
}

/* ═════════════ 📖 mon livre de famille : où j'en suis ═════════════ */
function wn_text(string $html): string
{
    return trim((string) preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags((string) preg_replace('/<(br|\/p|\/h\d|\/li|\/div)[^>]*>/i', ' ', $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8')));
}

function wn_book(PDO $pdo, array $q): array
{
    if (!db_table_exists($pdo, 'layout_documents')) { return ['books' => [], 'book' => null]; }
    $books = array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'updated_at' => (string) $r['updated_at']],
        $pdo->query('SELECT id, name, updated_at FROM layout_documents WHERE COALESCE(is_design,0)=0 ORDER BY updated_at DESC, id DESC LIMIT 200')->fetchAll(PDO::FETCH_ASSOC));
    if (!$books) { return ['books' => [], 'book' => null]; }
    $id = safe_int($q['id'] ?? 0);
    if (!$id || !in_array($id, array_column($books, 'id'), true)) { $id = $books[0]['id']; }
    $s = $pdo->prepare('SELECT id, name, data_json, updated_at FROM layout_documents WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    $d = json_decode((string) ($r['data_json'] ?? ''), true);
    if (!is_array($d)) { $d = []; }
    $pages = is_array($d['pages'] ?? null) ? $d['pages'] : [];
    $done = 0; $frames = 0; $emptyFrames = 0; $missing = [];
    $chapters = []; $cur = null;
    foreach ($pages as $i => $pg) {
        $items = is_array($pg['items'] ?? null) ? $pg['items'] : [];
        usort($items, static fn($a, $b) => [(float) ($a['y'] ?? 0), (float) ($a['x'] ?? 0)] <=> [(float) ($b['y'] ?? 0), (float) ($b['x'] ?? 0)]);
        $filled = false;
        foreach ($items as $it) {
            if (!is_array($it)) { continue; }
            $type = (string) ($it['type'] ?? '');
            if ($type === 'frame') {
                $frames++;
                $hasImg = !empty($it['src']) || !empty($it['tree']) || !empty($it['qr']) || !empty($it['diagramId']);
                if ($hasImg) { $filled = true; if ($cur !== null) { $chapters[$cur]['content'] = true; } }
                else { $emptyFrames++; if (count($missing) < 8) { $missing[] = ['page' => $i + 1, 'name' => mb_substr((string) ($it['name'] ?? ''), 0, 60)]; } }
                continue;
            }
            if ($type !== 'text' || !empty($it['auto'])) { continue; }
            $html = (string) ($it['html'] ?? '');
            // un bloc peut commencer par un titre de chapitre (ps-chapter) suivi de texte
            $parts = preg_split('/(<p[^>]*data-ps="ps-chapter"[^>]*>[\s\S]*?<\/p>)/i', $html, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY) ?: [];
            foreach ($parts as $part) {
                if (preg_match('/^<p[^>]*data-ps="ps-chapter"/i', $part)) {
                    $title = mb_substr(wn_text($part), 0, 100);
                    if ($title === '' || str_contains($title, '{chapitre}')) { continue; }
                    $chapters[] = ['title' => $title, 'page' => $i + 1, 'content' => false]; $cur = count($chapters) - 1;
                    continue;
                }
                $txt = wn_text($part);
                if ($txt === '' || preg_match('/^\{(page|pages|titre|chapitre|date)\}$/', $txt)) { continue; }
                $filled = true;
                if ($cur !== null) { $chapters[$cur]['content'] = true; }
            }
        }
        if ($filled) { $done++; }
    }
    $empty = array_values(array_filter($chapters, static fn($c) => !$c['content']));
    return ['books' => $books, 'book' => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'updated_at' => (string) $r['updated_at'], 'pages' => count($pages), 'pages_done' => $done,
        'chapters' => count($chapters), 'empty_chapters' => array_map(static fn($c) => ['title' => $c['title'], 'page' => $c['page']], array_slice($empty, 0, 12)), 'empty_count' => count($empty),
        'frames' => $frames, 'empty_frames' => $emptyFrames, 'missing' => $missing]];
}
