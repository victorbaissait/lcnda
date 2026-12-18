<?php
declare(strict_types=1);

/**
 * LCNDA — 📊 Diagrammes du lot 18 c (assets/js/heritage-diagram-lot18c.js) : ce qui se lit dans la base et que anim_people ne donne pas.
 * Même route que le lot 17 : GET api.php?action=diagram_lot17&what=l18c… (lib/diagram_lot17.php appelle diagram_lot18c_data).
 * Lecture seule (aucune table n'est créée ici : une table absente donne une liste vide), tout est borné ; les textes sont échappés
 * dans le navigateur. Rien ne part sur Internet.
 *  - l18csrc     : 📚 la bibliothèque des sources — chaque source : son titre, sa sorte (état civil, paroisses, notaires, recensements,
 *                  militaire, autres), son année (le plus ancien acte qu'elle appuie, sinon une année de son titre) et le nombre de faits cités ;
 *  - l18cweb     : 🧠 la toile de tout — les fiches (personnes, lieux, sources, médias, enquêtes, objets) et leurs liens ;
 *  - l18cpsrc    : 🏙 la rue des ancêtres — le nombre de sources de chaque personne ;
 *  - l18cphoto   : 🎨 palette des photos — les couleurs dominantes de chaque photo datée (calculées ici, en mémoire ; aucun visage
 *                  n'est cherché, aucun nom n'est donné : seulement l'année et des couleurs) ;
 *  - l18cquest   : 📋 échelle d'accord — les réponses courtes des questionnaires aux proches (« plutôt », « pas du tout »…), comptées par
 *                  question (rien en mode consultation 🔒 : les réponses viennent de personnes vivantes) ;
 *  - l18cquality : 📋 la qualité des sources citées (0 à 3), par sorte de source ;
 *  - l18cplaces  : 🌐 les lieux de naissance en arbre : pays › région › département › commune, avec le nombre de personnes.
 * Confidentialité : une fiche confidentielle n'est jamais prise ; un vivant n'est jamais pris non plus (ni nommé, ni compté), dans
 * l'app comme en consultation 🔒 ou sur un appareil invité : ces diagrammes s'exportent et se partagent.
 */

require_once __DIR__ . '/diagram_nouveaux2.php'; // dn2_src_type, dn2_person_sources, dn2_fold, df_hidden_people

const DL18C_WHAT = ['l18csrc', 'l18cweb', 'l18cpsrc', 'l18cphoto', 'l18cquest', 'l18cquality', 'l18cplaces'];

function dl18c_cols(PDO $pdo, string $t): array
{
    static $cache = [];
    if (!isset($cache[$t])) { $cache[$t] = []; try { foreach ($pdo->query("PRAGMA table_info($t)") as $r) { $cache[$t][] = (string) $r['name']; } } catch (Throwable) {} }
    return $cache[$t];
}

/** les fiches cachées (vivants et confidentielles) */
function dl18c_hidden(PDO $pdo): array
{
    static $h = null;
    return $h ??= df_hidden_people($pdo);
}

/** les personnes montrables : [id => nom] */
function dl18c_people(PDO $pdo): array
{
    static $out = null;
    if ($out !== null) { return $out; }
    $h = dl18c_hidden($pdo); $out = [];
    $kind = in_array('kind', dl18c_cols($pdo, 'persons'), true) ? " WHERE COALESCE(kind,'person')<>'animal'" : '';
    foreach ($pdo->query("SELECT id, first_name, last_name FROM persons$kind") as $r) {
        $id = (int) $r['id']; if (isset($h[$id])) { continue; }
        $n = trim(trim((string) $r['first_name']) . ' ' . mb_strtoupper(trim((string) $r['last_name'])));
        $out[$id] = mb_substr($n !== '' ? $n : 'Sans nom', 0, 120);
    }
    return $out;
}

/** les couples : [famille => [p1, p2]] */
function dl18c_fams(PDO $pdo): array
{
    static $f = null;
    if ($f !== null) { return $f; }
    $f = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $r) { $f[(int) $r['id']] = array_values(array_filter([(int) $r['partner1_id'], (int) $r['partner2_id']])); }
    return $f;
}

/** les événements : [id => [personnes], année, tag, lieu] */
function dl18c_events(PDO $pdo): array
{
    static $e = null;
    if ($e !== null) { return $e; }
    $e = []; $fam = dl18c_fams($pdo);
    foreach ($pdo->query('SELECT e.id, e.person_id, e.family_id, e.year, e.place_id, COALESCE(t.gedcom_tag,\'\') AS tag FROM events e LEFT JOIN event_types t ON t.id=e.event_type_id') as $r) {
        $who = $r['person_id'] !== null ? [(int) $r['person_id']] : ($fam[(int) $r['family_id']] ?? []);
        $e[(int) $r['id']] = [$who, $r['year'] !== null ? (int) $r['year'] : null, (string) $r['tag'], $r['place_id'] !== null ? (int) $r['place_id'] : 0];
    }
    return $e;
}

/** les personnes concernées par un lien (personne, famille, événement) */
function dl18c_who(PDO $pdo, string $type, int $id): array
{
    if ($type === 'person') { return [$id]; }
    if ($type === 'family') { return dl18c_fams($pdo)[$id] ?? []; }
    if ($type === 'event') { return dl18c_events($pdo)[$id][0] ?? []; }
    return [];
}

function dl18c_any_hidden(array $who, array $h): bool
{
    foreach ($who as $id) { if ($id && isset($h[$id])) { return true; } }
    return false;
}

/** 📚 les sources */
function dl18c_sources(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'sources') || !db_table_exists($pdo, 'source_links')) { return ['rows' => []]; }
    $h = dl18c_hidden($pdo); $ev = dl18c_events($pdo);
    $ser = in_array('archive_series', dl18c_cols($pdo, 'sources'), true) ? "COALESCE(archive_series,'')" : "''";
    $src = [];
    foreach ($pdo->query("SELECT id, COALESCE(title,'') AS title, COALESCE(publication,'') AS pub, $ser AS ser FROM sources ORDER BY id LIMIT 5000")->fetchAll() as $r) {
        $src[(int) $r['id']] = ['title' => (string) $r['title'], 'pub' => (string) $r['pub'], 'ser' => (string) $r['ser'], 'n' => 0, 'hid' => 0, 'y' => null, 'tag' => ''];
    }
    foreach ($pdo->query('SELECT source_record_id AS s, entity_type AS t, entity_id AS e FROM source_links LIMIT 200000')->fetchAll() as $l) {
        $s = (int) $l['s']; if (!isset($src[$s])) { continue; }
        $who = dl18c_who($pdo, (string) $l['t'], (int) $l['e']);
        if (dl18c_any_hidden($who, $h)) { $src[$s]['hid']++; continue; }
        $src[$s]['n']++;
        if ($l['t'] === 'event' && isset($ev[(int) $l['e']])) { [, $y, $tag] = $ev[(int) $l['e']]; if ($y !== null && ($src[$s]['y'] === null || $y < $src[$s]['y'])) { $src[$s]['y'] = $y; $src[$s]['tag'] = $tag; } }
    }
    $rows = [];
    foreach ($src as $s) {
        if ($s['hid'] > 0 && $s['n'] === 0) { continue; } // une source qui ne parle que d'un vivant ou d'une fiche confidentielle
        $y = $s['y']; $guess = false;
        if ($y === null && preg_match('/\b(1[0-9]\d\d|20[0-4]\d)\b/', $s['title'] . ' ' . $s['pub'] . ' ' . $s['ser'], $m)) { $y = (int) $m[1]; $guess = true; }
        $title = trim($s['title']) !== '' ? trim($s['title']) : 'Source sans titre';
        $rows[] = ['title' => mb_substr($title, 0, 120), 'kind' => dn2_src_type($s['title'] . ' ' . $s['ser'], $s['tag'], $y), 'year' => $y, 'guess' => $guess, 'facts' => $s['n']];
    }
    return ['rows' => array_slice($rows, 0, 3000)];
}

/** 🧠 la toile de tout : nœuds et liens */
function dl18c_web(PDO $pdo): array
{
    $P = dl18c_people($pdo); $h = dl18c_hidden($pdo); $ev = dl18c_events($pdo);
    $nodes = []; $edges = [];
    $node = static function (string $id, string $label, string $kind) use (&$nodes): void { $nodes[$id] ??= ['id' => $id, 'label' => mb_substr(trim($label) !== '' ? trim($label) : '—', 0, 80), 'kind' => $kind]; };
    $edge = static function (string $a, string $b) use (&$edges): void { if ($a !== $b && count($edges) < 8000) { $edges[$a < $b ? "$a|$b" : "$b|$a"] = true; } };
    foreach ($P as $id => $n) { $node("p$id", $n, 'person'); }
    // personnes et lieux (les lieux de leurs événements)
    $places = [];
    foreach ($pdo->query("SELECT id, COALESCE(name,'') AS name FROM places") as $r) { $places[(int) $r['id']] = (string) $r['name']; }
    foreach ($ev as [$who, , , $pl]) {
        if (!$pl || !isset($places[$pl]) || dl18c_any_hidden($who, $h)) { continue; }
        foreach ($who as $id) { if (isset($P[$id])) { $node("l$pl", $places[$pl], 'place'); $edge("p$id", "l$pl"); } }
    }
    // personnes et sources
    if (db_table_exists($pdo, 'sources') && db_table_exists($pdo, 'source_links')) {
        $st = [];
        foreach ($pdo->query("SELECT id, COALESCE(title,'') AS t FROM sources") as $r) { $st[(int) $r['id']] = (string) $r['t']; }
        foreach ($pdo->query('SELECT source_record_id AS s, entity_type AS t, entity_id AS e FROM source_links LIMIT 60000')->fetchAll() as $l) {
            $s = (int) $l['s']; if (!isset($st[$s])) { continue; }
            $who = dl18c_who($pdo, (string) $l['t'], (int) $l['e']); if (!$who || dl18c_any_hidden($who, $h)) { continue; }
            foreach ($who as $id) { if (isset($P[$id])) { $node("s$s", $st[$s] ?: 'Source', 'source'); $edge("p$id", "s$s"); } }
        }
    }
    // médias (une photo d'un vivant ou d'une fiche confidentielle n'est jamais prise)
    if (db_table_exists($pdo, 'media') && db_table_exists($pdo, 'media_links')) {
        $links = [];
        foreach ($pdo->query('SELECT media_id, entity_type, entity_id FROM media_links LIMIT 60000')->fetchAll() as $l) { $links[(int) $l['media_id']][] = [(string) $l['entity_type'], (int) $l['entity_id']]; }
        $mt = []; foreach ($pdo->query("SELECT id, COALESCE(title,'') AS t FROM media") as $r) { $mt[(int) $r['id']] = (string) $r['t']; }
        foreach ($links as $mid => $ls) {
            if (!isset($mt[$mid])) { continue; }
            $bad = false; $ends = [];
            foreach ($ls as [$t, $e]) {
                if ($t === 'source') { $ends[] = "s$e"; continue; }
                $who = dl18c_who($pdo, $t, $e); if (dl18c_any_hidden($who, $h)) { $bad = true; break; }
                foreach ($who as $id) { if (isset($P[$id])) { $ends[] = "p$id"; } }
            }
            if ($bad || !$ends) { continue; }
            $node("m$mid", $mt[$mid] ?: 'Document', 'media');
            foreach (array_unique($ends) as $x) { if ($x[0] === 's' && !isset($nodes[$x])) { continue; } $edge("m$mid", $x); }
        }
    }
    // enquêtes
    if (db_table_exists($pdo, 'investigations')) {
        foreach ($pdo->query("SELECT id, person_id, COALESCE(title,'') AS t FROM investigations LIMIT 2000")->fetchAll() as $r) {
            $id = (int) $r['person_id']; if (!isset($P[$id])) { continue; }
            $node('i' . $r['id'], (string) $r['t'] ?: 'Enquête', 'inquiry'); $edge("p$id", 'i' . $r['id']);
        }
    }
    // objets de famille (le détenteur et ceux qui l'ont transmis ou reçu)
    if (db_table_exists($pdo, 'family_objects')) {
        $ow = [];
        foreach ($pdo->query("SELECT id, COALESCE(title,'') AS t, holder_person_id AS hp FROM family_objects LIMIT 2000")->fetchAll() as $r) { $ow[(int) $r['id']] = ['t' => (string) $r['t'], 'who' => $r['hp'] !== null ? [(int) $r['hp']] : []]; }
        if (db_table_exists($pdo, 'family_object_transfers')) {
            foreach ($pdo->query('SELECT object_id, from_person_id, to_person_id FROM family_object_transfers LIMIT 10000')->fetchAll() as $r) {
                if (!isset($ow[(int) $r['object_id']])) { continue; }
                foreach ([$r['from_person_id'], $r['to_person_id']] as $x) { if ($x !== null) { $ow[(int) $r['object_id']]['who'][] = (int) $x; } }
            }
        }
        foreach ($ow as $oid => $o) {
            $ends = array_values(array_filter(array_unique($o['who']), static fn($id) => isset($P[$id])));
            if (!$ends) { continue; }
            $node("o$oid", $o['t'] ?: 'Objet', 'object');
            foreach ($ends as $id) { $edge("o$oid", "p$id"); }
        }
    }
    $deg = [];
    foreach (array_keys($edges) as $k) { [$a, $b] = explode('|', $k); $deg[$a] = ($deg[$a] ?? 0) + 1; $deg[$b] = ($deg[$b] ?? 0) + 1; }
    $outN = [];
    foreach ($nodes as $id => $n) { if (!empty($deg[$id])) { $outN[] = $n + ['deg' => $deg[$id]]; } }
    usort($outN, static fn($a, $b) => $b['deg'] <=> $a['deg']);
    $outN = array_slice($outN, 0, 1500); $keep = array_flip(array_column($outN, 'id'));
    $outE = [];
    foreach (array_keys($edges) as $k) { [$a, $b] = explode('|', $k); if (isset($keep[$a], $keep[$b])) { $outE[] = [$a, $b]; } }
    return ['nodes' => $outN, 'edges' => $outE];
}

/** 🏙 le nombre de sources de chaque personne : [[id, n]] */
function dl18c_psrc(PDO $pdo): array
{
    $P = dl18c_people($pdo); $out = [];
    foreach (dn2_person_sources($pdo) as $id => $k) { if (isset($P[$id])) { $out[] = [(int) $id, (int) array_sum($k)]; } }
    return ['rows' => $out];
}

/** 🎨 les couleurs dominantes d'une image (GD, en mémoire) : [[#rrggbb, part]] */
function dl18c_colors(string $path, int $top = 5): array
{
    $info = @getimagesize($path); if (!is_array($info) || (int) $info[0] * (int) $info[1] > 40000000) { return []; }
    $im = @imagecreatefromstring((string) file_get_contents($path)); if (!$im) { return []; }
    $S = 32; $t = imagecreatetruecolor($S, $S);
    imagecopyresampled($t, $im, 0, 0, 0, 0, $S, $S, imagesx($im), imagesy($im)); imagedestroy($im);
    $b = [];
    for ($y = 0; $y < $S; $y++) { for ($x = 0; $x < $S; $x++) {
        $c = imagecolorat($t, $x, $y); $r = ($c >> 16) & 255; $g = ($c >> 8) & 255; $bl = $c & 255;
        $k = (($r >> 5) << 6) | (($g >> 5) << 3) | ($bl >> 5);
        $b[$k] ??= [0, 0, 0, 0]; $b[$k][0] += $r; $b[$k][1] += $g; $b[$k][2] += $bl; $b[$k][3]++;
    } }
    imagedestroy($t);
    uasort($b, static fn($p, $q) => $q[3] <=> $p[3]);
    $out = []; $tot = $S * $S;
    foreach (array_slice($b, 0, $top, true) as $v) { $out[] = [sprintf('#%02x%02x%02x', (int) round($v[0] / $v[3]), (int) round($v[1] / $v[3]), (int) round($v[2] / $v[3])), round($v[3] / $tot, 3)]; }
    return $out;
}

/** 🎨 les photos datées et leurs couleurs : [{year, colors}] (ni titre, ni nom, ni numéro) */
function dl18c_photos(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'media') || !function_exists('imagecreatefromstring') || !defined('MEDIA_DIR')) { return ['rows' => [], 'skipped' => 0]; }
    $h = dl18c_hidden($pdo); $ev = dl18c_events($pdo); $links = [];
    if (db_table_exists($pdo, 'media_links')) { foreach ($pdo->query('SELECT media_id, entity_type, entity_id FROM media_links')->fetchAll() as $l) { $links[(int) $l['media_id']][] = [(string) $l['entity_type'], (int) $l['entity_id']]; } }
    $rows = []; $skipped = 0; $t0 = microtime(true);
    $list = $pdo->query("SELECT id, COALESCE(filename,'') AS f, COALESCE(thumbnail,'') AS th, COALESCE(date_text,'') AS d FROM media WHERE media_type IN ('image','photo','portrait','postcard') ORDER BY id LIMIT 3000")->fetchAll();
    foreach ($list as $m) {
        $mid = (int) $m['id']; $bad = false; $y = null;
        foreach ($links[$mid] ?? [] as [$t, $e]) {
            if (dl18c_any_hidden(dl18c_who($pdo, $t, $e), $h)) { $bad = true; break; }
            if ($t === 'event' && isset($ev[$e]) && $ev[$e][1] !== null) { $y ??= $ev[$e][1]; }
        }
        if ($bad) { $skipped++; continue; }
        if (preg_match('/\b(1[89]\d\d|20[0-4]\d)\b/', (string) $m['d'], $mm)) { $y = (int) $mm[1]; }
        if ($y === null || $y < 1820) { continue; }
        $cols = [];
        foreach ([(string) $m['th'], (string) $m['f']] as $f) {
            $name = basename($f); if ($name === '' || !preg_match('/\.(jpe?g|png|gif|webp)$/i', $name)) { continue; }
            $path = MEDIA_DIR . '/' . $name; if (!is_file($path) || filesize($path) > 25 * 1024 * 1024) { continue; }
            $cols = dl18c_colors($path); if ($cols) { break; }
        }
        if ($cols) { $rows[] = ['year' => $y, 'colors' => $cols]; }
        if (count($rows) >= 400 || microtime(true) - $t0 > 12) { break; }
    }
    usort($rows, static fn($a, $b) => $a['year'] <=> $b['year']);
    return ['rows' => $rows, 'skipped' => $skipped];
}

/** 📋 une réponse courte → 1 (pas du tout) … 5 (tout à fait) ; 0 = pas une réponse d'accord */
function dl18c_level(string $a): int
{
    $s = trim(dn2_fold($a));
    if ($s === '' || mb_strlen($s) > 40) { return 0; }
    if (preg_match('/^([1-5])(\s*(sur|\/)\s*5)?$/', $s, $m)) { return (int) $m[1]; }
    $rules = [[1, '/\b(pas du tout|absolument pas|jamais|non pas du tout)\b/'], [2, '/\b(plutot pas|pas vraiment|plutot non|peu|rarement)\b/'],
        [3, '/\b(ni l un ni l autre|sans avis|neutre|ne sais pas|je ne sais pas|bof|moyen|moyennement|parfois)\b/'],
        [5, '/\b(tout a fait|absolument|totalement|enormement|beaucoup|toujours|oui tout a fait|tres)\b/'], [4, '/\b(plutot|plutot oui|un peu|assez|souvent|oui)\b/'], [1, '/^non\b/']];
    foreach ($rules as [$lv, $rx]) { if (preg_match($rx, $s)) { return $lv; } }
    return 0;
}

/** 📋 les questionnaires : [{question, l1…l5}] */
function dl18c_quest(PDO $pdo, bool $kiosk): array
{
    if ($kiosk || !db_table_exists($pdo, 'family_questionnaires')) { return ['rows' => [], 'kiosk' => $kiosk]; }
    $by = [];
    foreach ($pdo->query("SELECT questions_json, answers_json FROM family_questionnaires WHERE answers_json<>'{}' LIMIT 2000")->fetchAll() as $r) {
        $qs = json_decode((string) $r['questions_json'], true); $as = json_decode((string) $r['answers_json'], true);
        if (!is_array($qs) || !is_array($as)) { continue; }
        foreach ($qs as $q) {
            if (!is_array($q)) { continue; }
            $k = (string) ($q['k'] ?? ''); $a = $as[$k] ?? null; $text = trim((string) ($q['text'] ?? ''));
            $ans = is_array($a) ? (string) ($a['answer'] ?? '') : (is_string($a) ? $a : '');
            if ($k === '' || $text === '' || ($lv = dl18c_level($ans)) === 0) { continue; }
            $t = mb_substr($text, 0, 140); $by[$t] ??= [0, 0, 0, 0, 0]; $by[$t][$lv - 1]++;
        }
    }
    $rows = [];
    foreach ($by as $q => $c) { $rows[] = ['question' => $q, 'l1' => $c[0], 'l2' => $c[1], 'l3' => $c[2], 'l4' => $c[3], 'l5' => $c[4]]; }
    return ['rows' => array_slice($rows, 0, 60), 'kiosk' => false];
}

/** 📋 la qualité des citations (0 à 3), par sorte de source */
function dl18c_quality(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'source_links') || !db_table_exists($pdo, 'sources')) { return ['rows' => []]; }
    $h = dl18c_hidden($pdo); $ev = dl18c_events($pdo);
    $ser = in_array('archive_series', dl18c_cols($pdo, 'sources'), true) ? "COALESCE(s.archive_series,'')" : "''";
    $by = [];
    foreach ($pdo->query("SELECT sl.entity_type AS t, sl.entity_id AS e, TRIM(COALESCE(sl.quality,'')) AS q, COALESCE(s.title,'') || ' ' || $ser AS title FROM source_links sl JOIN sources s ON s.id=sl.source_record_id LIMIT 100000")->fetchAll() as $r) {
        if (!in_array($r['q'], ['0', '1', '2', '3'], true)) { continue; }
        $who = dl18c_who($pdo, (string) $r['t'], (int) $r['e']); if (dl18c_any_hidden($who, $h)) { continue; }
        $e = $r['t'] === 'event' ? ($ev[(int) $r['e']] ?? null) : null;
        $k = dn2_src_type((string) $r['title'], $e ? $e[2] : '', $e ? $e[1] : null);
        $by[$k] ??= [0, 0, 0, 0]; $by[$k][(int) $r['q']]++;
    }
    $rows = [];
    foreach ($by as $k => $c) { $rows[] = ['kind' => $k, 'q0' => $c[0], 'q1' => $c[1], 'q2' => $c[2], 'q3' => $c[3]]; }
    return ['rows' => $rows];
}

/** 🌐 les lieux de naissance en arbre */
function dl18c_places(PDO $pdo): array
{
    $P = dl18c_people($pdo); $by = [];
    $q = $pdo->query("SELECT e.person_id AS pid, COALESCE(p.name,'') AS n, COALESCE(p.county,'') AS c, COALESCE(p.state,'') AS s, COALESCE(p.country,'') AS k
        FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places p ON p.id=e.place_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM')");
    $seen = [];
    foreach ($q->fetchAll() as $r) {
        $pid = (int) $r['pid']; if (!isset($P[$pid]) || isset($seen[$pid])) { continue; } $seen[$pid] = true;
        $key = implode("\u{1}", [trim((string) $r['k']), trim((string) $r['s']), trim((string) $r['c']), trim((string) $r['n'])]);
        $by[$key] = ($by[$key] ?? 0) + 1;
    }
    $rows = [];
    foreach ($by as $k => $n) { [$country, $state, $county, $name] = explode("\u{1}", $k); $rows[] = ['country' => mb_substr($country, 0, 60), 'state' => mb_substr($state, 0, 60), 'county' => mb_substr($county, 0, 60), 'name' => mb_substr($name, 0, 80), 'n' => $n]; }
    usort($rows, static fn($a, $b) => $b['n'] <=> $a['n']);
    return ['rows' => array_slice($rows, 0, 400)];
}

function diagram_lot18c_data(PDO $pdo, string $what, array $q): array
{
    if (!in_array($what, DL18C_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    // 🔒 mode consultation, ou appareil invité du réseau local : les réponses des proches (des vivants) ne sortent pas
    $kiosk = (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device());
    return match ($what) {
        'l18csrc' => dl18c_sources($pdo),
        'l18cweb' => dl18c_web($pdo),
        'l18cpsrc' => dl18c_psrc($pdo),
        'l18cphoto' => dl18c_photos($pdo),
        'l18cquest' => dl18c_quest($pdo, $kiosk),
        'l18cquality' => dl18c_quality($pdo),
        'l18cplaces' => dl18c_places($pdo),
    };
}
