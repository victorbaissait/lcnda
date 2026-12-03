<?php
declare(strict_types=1);

/**
 * LCNDA — 🗺️ Cartes en plus, vague 5 : les données des onze cartes de assets/js/heritage-diagram-cartes-plus5.js
 * (Graphiques → Diagrammes → Nouveau diagramme → Cartes).
 *
 *   GET cartes_plus5&what=names     👶 les prénoms : un par personne, au lieu de sa naissance (ou de son baptême)
 *   GET cartes_plus5&what=ages      ⏳ longévité : naissance ET décès datés, l'âge, le lieu du décès et celui de la naissance
 *   GET cartes_plus5&what=burials   🪦 mort et sépulture : le lieu du décès et celui de l'inhumation (BURI)
 *   GET cartes_plus5&what=soldiers  🎖 les soldats : événements militaires, métiers « soldat », bloc Poilu 14-18, « Mort pour la France »
 *   GET cartes_plus5&what=lives     🧵 toutes les vies d'une famille : frères et sœurs, descendants sur N générations, une liste
 *   GET cartes_plus5&what=quarters  🧩 les quartiers d'ascendance : 4, 8 ou 16 ancêtres, et les lieux de leurs propres ascendants
 *   GET cartes_plus5&what=signers   ✍️ savait signer : époux, épouses, témoins (events.signed1/2, event_witnesses.signed)
 *   GET cartes_plus5&what=events    🔤 🌸 〰️ les événements situés (année, mois) : carte typographique, saisons, lignes de crête
 *   GET cartes_plus5&what=gone      🏚 les communes disparues ou renommées parmi les lieux de la famille (INSEE, livré avec l'app)
 *
 * Lecture seule. Tout passe par cp_hidden() (lib/cartes_plus.php) : jamais un vivant ni une fiche confidentielle, filtrés ici,
 * côté serveur. Rien de nouveau en base. Aucun appel en ligne. Essais : tests/test-diagramme-cartes-plus5.js.
 */

require_once __DIR__ . '/cartes_plus2.php';
require_once __DIR__ . '/diagram_chiffres.php';

/** la date d'un événement pour le dessin : « 1850-03-12 » (mois ou jour à 00 s'ils sont inconnus), sinon l'année, sinon '' */
function cp5_date(?string $sort, $year): string
{
    $d = dchf_date($sort, $year);
    if (!$d) { return ''; }
    return $d[1] > 0 ? sprintf('%04d-%02d-%02d', $d[0], $d[1], max(0, $d[2])) : (string) $d[0];
}

/** le groupe de personnes demandé (toute la base, mes ancêtres, côté père, côté mère) : id → vrai, ou null pour toute la base */
function cp5_only(PDO $pdo, array $q): ?array
{
    return cp2_pop($pdo, cp2_pick($q, 'pop', ['all', 'anc', 'pat', 'mat'], 'all'), cp2_int($q, 'root', 0, 0, PHP_INT_MAX), 0);
}

/** les fiches d'animaux (persons.kind) : jamais comptées comme des personnes */
function cp5_animals(PDO $pdo): array
{
    $out = [];
    $cols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(), 'name');
    if (in_array('kind', $cols, true)) { foreach ($pdo->query("SELECT id FROM persons WHERE kind='animal'") as $r) { $out[(int) $r['id']] = true; } }
    return $out;
}

/** les événements situés des fiches montrables : [[personne, lieu, date, balise]] (les événements de couple comptent pour les deux) */
function cp5_events(PDO $pdo, array $tags, ?array $only = null, int $max = 60000): array
{
    $hidden = cp_hidden($pdo); $animals = cp5_animals($pdo); $out = [];
    $in = implode(',', array_map(static fn($t) => $pdo->quote($t), $tags));
    $sql = "SELECT e.person_id AS pid, e.place_id, e.year, e.sort_date, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ($in) AND e.place_id IS NOT NULL
        UNION ALL SELECT f.partner1_id, e.place_id, e.year, e.sort_date, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id WHERE t.gedcom_tag IN ($in) AND e.place_id IS NOT NULL AND f.partner1_id IS NOT NULL
        UNION ALL SELECT f.partner2_id, e.place_id, e.year, e.sort_date, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id WHERE t.gedcom_tag IN ($in) AND e.place_id IS NOT NULL AND f.partner2_id IS NOT NULL";
    foreach ($pdo->query($sql) as $r) {
        $pid = (int) $r['pid'];
        if ($pid <= 0 || isset($hidden[$pid]) || isset($animals[$pid]) || ($only !== null && !isset($only[$pid]))) { continue; }
        $out[] = [$pid, (int) $r['place_id'], cp5_date($r['sort_date'], $r['year']), (string) $r['tag']];
        if (count($out) >= $max) { break; }
    }
    return $out;
}

/** un événement par personne (le premier de la liste de balises qui existe : BIRT avant CHR) : pid → [lieu|null, date, [année, mois, jour, précis]|null] */
function cp5_first(PDO $pdo, array $tags): array
{
    $in = implode(',', array_map(static fn($t) => $pdo->quote($t), $tags)); $rank = array_flip($tags); $out = [];
    foreach ($pdo->query("SELECT e.person_id AS pid, e.place_id, e.year, e.sort_date, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ($in) ORDER BY e.id") as $r) {
        $pid = (int) $r['pid']; $k = $rank[$r['tag']] ?? 99;
        if (isset($out[$pid]) && $out[$pid][3] <= $k) { continue; }
        $out[$pid] = [$r['place_id'] !== null ? (int) $r['place_id'] : null, cp5_date($r['sort_date'], $r['year']), dchf_date($r['sort_date'], $r['year']), $k];
    }
    return $out;
}

/** de quoi répondre : les lieux, les noms des personnes, les lieux sans position */
function cp5_pack(PDO $pdo, array $rows, array $placeCols, array $pidCols = [0], array $extra = []): array
{
    $ids = [];
    foreach ($placeCols as $c) { foreach ($rows as $r) { if (!empty($r[$c])) { $ids[] = (int) $r[$c]; } } }
    $places = cp_places($pdo, $ids);
    $pids = [];
    foreach ($pidCols as $c) { foreach ($rows as $r) { if (!empty($r[$c])) { $pids[] = (int) $r[$c]; } } }
    return ['rows' => $rows, 'places' => $places, 'people' => cp_people($pdo, $pids), 'unplaced' => cp2_unplaced($pdo, $ids, $places)] + $extra;
}

/** 👶 les prénoms : [personne, lieu de naissance, date, prénoms, sexe] */
function cp5_names(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo); $animals = cp5_animals($pdo); $only = cp5_only($pdo, $q);
    $birth = cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']); $rows = [];
    foreach ($pdo->query("SELECT id, first_name, gender FROM persons WHERE TRIM(COALESCE(first_name,''))<>''") as $p) {
        $pid = (int) $p['id'];
        if (isset($hidden[$pid]) || isset($animals[$pid]) || ($only !== null && !isset($only[$pid])) || empty($birth[$pid][0])) { continue; }
        $rows[] = [$pid, $birth[$pid][0], $birth[$pid][1], mb_substr(trim((string) $p['first_name']), 0, 80), $p['gender'] === 'female' ? 'f' : ($p['gender'] === 'male' ? 'm' : '')];
        if (count($rows) >= 60000) { break; }
    }
    return cp5_pack($pdo, $rows, [1]);
}

/** ⏳ longévité : [personne, lieu du décès, lieu de naissance, année de naissance, année du décès, âge, sexe] — seulement les deux dates connues */
function cp5_ages(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo); $animals = cp5_animals($pdo); $only = cp5_only($pdo, $q);
    $birth = cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']); $death = cp5_first($pdo, ['DEAT', 'BURI']);
    $gender = []; foreach ($pdo->query('SELECT id, gender FROM persons') as $p) { $gender[(int) $p['id']] = $p['gender'] === 'female' ? 'f' : ($p['gender'] === 'male' ? 'm' : ''); }
    $rows = []; $noDates = 0;
    foreach ($death as $pid => $d) {
        if (isset($hidden[$pid]) || isset($animals[$pid]) || ($only !== null && !isset($only[$pid]))) { continue; }
        $b = $birth[$pid] ?? null;
        if (!$b || !$b[2] || !$d[2]) { $noDates++; continue; }
        $age = dchf_age($b[2], $d[2]);
        if ($age === null || $age < 0 || $age > 120) { $noDates++; continue; }
        if (!$d[0] && !$b[0]) { continue; }
        $rows[] = [$pid, $d[0], $b[0], $b[2][0], $d[2][0], $age, $gender[$pid] ?? ''];
    }
    return cp5_pack($pdo, $rows, [1, 2], [0], ['no_dates' => $noDates]);
}

/** 🪦 mort et sépulture : [personne, lieu du décès, lieu de l'inhumation, date] — les deux lieux connus */
function cp5_burials(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo); $animals = cp5_animals($pdo); $only = cp5_only($pdo, $q);
    $death = cp5_first($pdo, ['DEAT']); $buri = cp5_first($pdo, ['BURI', 'CREM']); $rows = []; $onlyOne = 0;
    foreach ($death as $pid => $d) {
        if (isset($hidden[$pid]) || isset($animals[$pid]) || ($only !== null && !isset($only[$pid]))) { continue; }
        $b = $buri[$pid] ?? null;
        if (!$d[0] || !$b || !$b[0]) { if ($d[0] || ($b[0] ?? null)) { $onlyOne++; } continue; }
        $rows[] = [$pid, $d[0], $b[0], $d[1] ?: $b[1]];
    }
    return cp5_pack($pdo, $rows, [1, 2], [0], ['only_one' => $onlyOne]);
}

/** les mots d'un soldat (métier noté) */
const CP5_SOLDIER = '/\b(soldat|militaire|caporal|sergent|adjudant|officier|capitaine|lieutenant|colonel|g[ée]n[ée]ral|zouave|chasseur à pied|cuirassier|dragon|hussard|artilleur|fantassin|grenadier|poilu|conscrit|fusilier|mousquetaire|gendarme à cheval|tirailleur|marsouin|légionnaire|volontaire)\b/iu';

/** 🎖 les soldats : [personne, lieu, date, sorte, note] + ce qui a servi (sources) */
function cp5_soldiers(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo); $only = cp5_only($pdo, $q);
    $ok = static fn(int $pid) => $pid > 0 && !isset($hidden[$pid]) && ($only === null || isset($only[$pid]));
    $rows = []; $src = ['events' => 0, 'occupations' => 0, 'poilu' => 0, 'mpf' => 0]; $seen = [];
    $kindOf = static function (string $txt): string {
        $t = mb_strtolower($txt);
        if (preg_match('/bless/u', $t)) { return 'blessure'; }
        if (preg_match('/bataille|combat|campagne|front|siège|siege/u', $t)) { return 'bataille'; }
        if (preg_match('/garnison|caserne|cantonn/u', $t)) { return 'garnison'; }
        if (preg_match('/matricul|conscri|recrut|incorpor|révision|revision|engag/u', $t)) { return 'recrutement'; }
        if (preg_match('/prisonn|captiv/u', $t)) { return 'prisonnier'; }
        return 'service';
    };
    $add = static function (int $pid, ?int $pl, string $date, string $kind, string $note) use (&$rows, &$seen): bool {
        if (!$pl) { return false; }
        $k = "$pid|$pl|$date|$kind"; if (isset($seen[$k])) { return false; } $seen[$k] = true;
        $rows[] = [$pid, $pl, $date, $kind, mb_substr(trim($note), 0, 100)]; return true;
    };
    // 1. les événements militaires des fiches (balises GEDCOM ou nom de la sorte d'événement)
    $sql = "SELECT e.person_id AS pid, e.place_id, e.year, e.sort_date, t.gedcom_tag AS tag, COALESCE(t.label,'') AS label, COALESCE(e.title,'') AS title, COALESCE(e.description,'') AS descr, COALESCE(e.cause,'') AS cause
        FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.place_id IS NOT NULL AND (t.gedcom_tag IN ('_MILT','_MILI','MILI','MISE','MIIN','MIDE','MIAW')
        OR LOWER(t.label) LIKE '%milit%' OR LOWER(t.label) LIKE '%giment%' OR LOWER(t.label) LIKE '%garnison%' OR LOWER(t.label) LIKE '%bataille%' OR LOWER(t.label) LIKE '%matricul%' OR LOWER(t.label) LIKE '%conscri%')";
    foreach ($pdo->query($sql) as $r) {
        $pid = (int) $r['pid']; if (!$ok($pid)) { continue; }
        $txt = $r['label'] . ' ' . $r['title'] . ' ' . $r['descr'];
        $kind = $r['tag'] === 'MIDE' ? 'liberation' : ($r['tag'] === 'MIAW' ? 'décoration' : ($r['tag'] === 'MIIN' ? 'recrutement' : $kindOf($txt)));
        if ($add($pid, (int) $r['place_id'], cp5_date($r['sort_date'], $r['year']), $kind, trim($r['title'] . ' ' . $r['descr']))) { $src['events']++; }
    }
    // 2. un métier de soldat noté par un acte situé
    foreach ($pdo->query("SELECT e.person_id AS pid, e.place_id, e.year, e.sort_date, COALESCE(NULLIF(TRIM(e.title),''), e.description) AS val FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.place_id IS NOT NULL AND t.gedcom_tag='OCCU'") as $r) {
        $pid = (int) $r['pid']; if (!$ok($pid) || !preg_match(CP5_SOLDIER, (string) $r['val'])) { continue; }
        if ($add($pid, (int) $r['place_id'], cp5_date($r['sort_date'], $r['year']), 'métier', (string) $r['val'])) { $src['occupations']++; }
    }
    // 3. le bloc « Poilu 14-18 » : le lieu écrit, retrouvé parmi les lieux de la base (sinon : pas sur la carte)
    $units = [];
    if ($pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='poilu_events'")->fetchColumn()) {
        $byName = [];
        foreach ($pdo->query("SELECT id, name, latitude FROM places WHERE TRIM(COALESCE(name,''))<>''") as $p) { $k = cp_fold((string) $p['name']); if (!isset($byName[$k]) || ($p['latitude'] !== null && $byName[$k][1] === null)) { $byName[$k] = [(int) $p['id'], $p['latitude']]; } }
        foreach ($pdo->query('SELECT person_id AS pid, event_date, kind, place_text, note FROM poilu_events ORDER BY event_date, id') as $r) {
            $pid = (int) $r['pid']; if (!$ok($pid)) { continue; }
            $name = trim((string) preg_replace('/\s*\(.*$/', '', (string) $r['place_text']));
            $pl = $byName[cp_fold($name)][0] ?? null;
            $d = preg_match('/^(\d{4})(?:-(\d\d))?(?:-(\d\d))?/', (string) $r['event_date'], $m) ? sprintf('%04d-%02d-%02d', (int) $m[1], (int) ($m[2] ?? 0), (int) ($m[3] ?? 0)) : '';
            if ($d !== '' && str_ends_with($d, '-00-00')) { $d = substr($d, 0, 4); }
            if ($add($pid, $pl, $d, $kindOf((string) $r['kind'] . ' ' . $r['note']), trim((string) $r['kind'] . ' ' . $r['note']))) { $src['poilu']++; }
        }
        foreach ($pdo->query("SELECT person_id AS pid, unit_name FROM poilu_units WHERE TRIM(COALESCE(unit_name,''))<>'' ORDER BY position, id") as $u) { $pid = (int) $u['pid']; if ($ok($pid) && count($units[$pid] ?? []) < 4) { $units[$pid][] = mb_substr(trim((string) $u['unit_name']), 0, 60); } }
    }
    // 4. « Mort pour la France », ou un décès dont la cause dit la guerre : le lieu du décès
    $cols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(), 'name');
    $mpf = [];
    if (in_array('mort_pour_la_france', $cols, true)) { foreach ($pdo->query("SELECT id FROM persons WHERE mort_pour_la_france IN ('yes','1','oui')") as $p) { $mpf[(int) $p['id']] = true; } }
    foreach ($pdo->query("SELECT e.person_id AS pid, e.place_id, e.year, e.sort_date, COALESCE(e.cause,'') AS cause FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.place_id IS NOT NULL AND t.gedcom_tag='DEAT'") as $r) {
        $pid = (int) $r['pid']; if (!$ok($pid)) { continue; }
        if (!isset($mpf[$pid]) && !preg_match('/mort pour la france|tu[ée] à l.ennemi|au combat|blessures de guerre|disparu au front/iu', (string) $r['cause'])) { continue; }
        if ($add($pid, (int) $r['place_id'], cp5_date($r['sort_date'], $r['year']), 'mort', isset($mpf[$pid]) ? 'Mort pour la France' : (string) $r['cause'])) { $src['mpf']++; }
    }
    $pack = cp5_pack($pdo, $rows, [1], [0], ['sources' => $src]);
    $pack['units'] = array_filter($units, static fn($k) => isset($pack['people'][$k]), ARRAY_FILTER_USE_KEY);
    return $pack;
}

/** 🧵 toutes les vies d'une famille : frères et sœurs de X, descendants de X, une liste — [personne, lieu, date, balise] */
function cp5_lives(PDO $pdo, array $q): array
{
    $set = cp2_pick($q, 'set', ['siblings', 'desc', 'list', 'couple'], 'siblings');
    $root = dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX));
    $gens = cp2_int($q, 'gens', 2, 1, 50);
    $L = dgn_links($pdo); $ids = [];
    if ($set === 'list') {
        $l = cp2_int($q, 'list', 0, 0, PHP_INT_MAX); if (!$l) { throw new RuntimeException('Choisis une liste.'); }
        $ids = array_keys(dgo_list_people($pdo, $l));
    } else {
        if (!$root) { throw new RuntimeException('Choisis d’abord une personne de départ.'); }
        if ($set === 'siblings') {
            $par = array_values($L['parents'][$root] ?? []);
            foreach ($par as $p) { foreach ($L['children'][$p] ?? [] as $c) { $ids[(int) $c] = true; } }
            $ids[$root] = true; $ids = array_keys($ids);
        } elseif ($set === 'couple') { // la personne, ses conjoints et leurs enfants
            $ids = [$root => true];
            foreach ($pdo->query('SELECT partner1_id, partner2_id, id FROM families WHERE partner1_id=' . $root . ' OR partner2_id=' . $root) as $f) {
                foreach ([(int) $f['partner1_id'], (int) $f['partner2_id']] as $x) { if ($x) { $ids[$x] = true; } }
                foreach ($pdo->query('SELECT child_id FROM family_children WHERE family_id=' . (int) $f['id']) as $c) { $ids[(int) $c['child_id']] = true; }
            }
            $ids = array_keys($ids);
        } else { $ids = array_keys(dgo_walk($pdo, $root, $gens + 1, false)); }
    }
    $hidden = cp_hidden($pdo);
    $ids = array_slice(array_values(array_filter(array_map('intval', $ids), static fn($x) => $x > 0 && !isset($hidden[$x]))), 0, 60);
    $tags = ['BIRT', 'CHR', 'BAPM', 'RESI', 'CENS', 'OCCU', 'MARR', 'EMIG', 'IMMI', 'NATU', 'EDUC', 'GRAD', 'RETI', '_MILT', 'DEAT', 'BURI'];
    $rows = cp5_events($pdo, $tags, array_fill_keys($ids, true));
    $birth = cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']); $death = cp5_first($pdo, ['DEAT', 'BURI']);
    $years = []; foreach ($ids as $id) { $years[$id] = [$birth[$id][2][0] ?? null, $death[$id][2][0] ?? null]; }
    $rootShown = $root && !isset($hidden[$root]);
    return cp5_pack($pdo, $rows, [1], [0], ['set' => $set, 'years' => $years, 'root' => ['id' => $rootShown ? $root : 0, 'name' => $rootShown ? (cp_people($pdo, [$root])[$root] ?? '') : '']]);
}

/** 🧩 les quartiers d'ascendance : [personne, lieu, date, balise, quartier] et les 4, 8 ou 16 ancêtres */
function cp5_quarters(PDO $pdo, array $q): array
{
    $n = (int) cp2_pick($q, 'n', ['4', '8', '16'], '4'); $k = (int) log($n, 2);
    $root = dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX));
    if (!$root) { throw new RuntimeException('Choisis d’abord une personne de départ.'); }
    $gens = cp2_int($q, 'gens', 10, $k + 1, 50);
    $hidden = cp_hidden($pdo); $S = dgn_sosa($pdo, $root, $gens + 1, 120000); $member = [];
    foreach ($S as $s => $id) {
        $s = (int) $s; if ($s < $n) { continue; }
        $g = strlen(decbin($s)) - 1; $quarter = ($s >> ($g - $k)) - $n;
        if (!isset($hidden[(int) $id])) { $member[(int) $id][$quarter] = true; }
    }
    $rows = [];
    foreach (cp5_events($pdo, array_merge(CP_EV_GROUPS['births'], CP_EV_GROUPS['marriages'], CP_EV_GROUPS['deaths'], CP_EV_GROUPS['residences']), $member) as [$pid, $pl, $d, $tag]) {
        foreach (array_keys($member[$pid] ?? []) as $quarter) { $rows[] = [$pid, $pl, $d, $tag, $quarter]; } // implexe : dans chacun de ses quartiers
    }
    $people = cp_people($pdo, array_values(array_filter(array_map(static fn($i) => (int) ($S[$n + $i] ?? 0), range(0, $n - 1)), static fn($x) => $x && !isset($hidden[$x]))));
    $groups = [];
    for ($i = 0; $i < $n; $i++) { $id = (int) ($S[$n + $i] ?? 0); $groups[] = ['sosa' => $n + $i, 'who' => $id && !isset($hidden[$id]) ? ($people[$id] ?? '') : '']; }
    $rs = !isset($hidden[$root]);
    return cp5_pack($pdo, $rows, [1], [0], ['n' => $n, 'groups' => $groups, 'root' => ['shown' => $rs, 'name' => $rs ? (cp_people($pdo, [$root])[$root] ?? '') : '']]);
}

/** ✍️ savait signer : [personne, lieu de l'acte, date, 1 a signé | 0 n'a pas signé | null on ne sait pas, rôle h|f|w] */
function cp5_signers(PDO $pdo, array $q): array
{
    $cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(), 'name');
    if (!in_array('signed1', $cols, true)) { return ['rows' => [], 'places' => [], 'people' => [], 'none' => true, 'unplaced' => ['count' => 0, 'list' => []]]; }
    $hidden = cp_hidden($pdo); $only = cp5_only($pdo, $q); $rows = [];
    $gender = []; foreach ($pdo->query('SELECT id, gender FROM persons') as $p) { $gender[(int) $p['id']] = (string) $p['gender']; }
    $ok = static fn(int $pid) => $pid > 0 && !isset($hidden[$pid]) && ($only === null || isset($only[$pid]));
    $role = static fn(int $pid, string $def) => ($gender[$pid] ?? '') === 'female' ? 'f' : (($gender[$pid] ?? '') === 'male' ? 'h' : $def);
    $sig = static fn($v) => $v === null || $v === '' ? null : ((int) $v ? 1 : 0);
    // les actes de mariage (signé, pas signé, ou on ne sait pas) et les autres actes dont la signature est notée
    foreach ($pdo->query("SELECT e.scope, e.person_id, e.place_id, e.year, e.sort_date, e.signed1, e.signed2, f.partner1_id, f.partner2_id, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN families f ON f.id=e.family_id
        WHERE e.place_id IS NOT NULL AND (t.gedcom_tag IN ('MARR','MRCI','MRRE') OR e.signed1 IS NOT NULL OR e.signed2 IS NOT NULL)") as $e) {
        $d = cp5_date($e['sort_date'], $e['year']); $pl = (int) $e['place_id'];
        if ($e['scope'] === 'family') {
            $p1 = (int) $e['partner1_id']; $p2 = (int) $e['partner2_id'];
            if ($ok($p1)) { $rows[] = [$p1, $pl, $d, $sig($e['signed1']), $role($p1, 'h')]; }
            if ($ok($p2)) { $rows[] = [$p2, $pl, $d, $sig($e['signed2']), $role($p2, 'f')]; }
        } elseif ($e['signed1'] !== null && $ok((int) $e['person_id'])) { $rows[] = [(int) $e['person_id'], $pl, $d, $sig($e['signed1']), $role((int) $e['person_id'], 'h')]; }
    }
    $hasW = in_array('signed', array_column($pdo->query('PRAGMA table_info(event_witnesses)')->fetchAll(), 'name'), true);
    if ($hasW) {
        foreach ($pdo->query('SELECT ew.person_id AS pid, ew.signed, e.place_id, e.year, e.sort_date FROM event_witnesses ew JOIN events e ON e.id=ew.event_id WHERE ew.signed IS NOT NULL AND e.place_id IS NOT NULL') as $w) {
            $pid = (int) $w['pid']; if (!$ok($pid)) { continue; }
            $rows[] = [$pid, (int) $w['place_id'], cp5_date($w['sort_date'], $w['year']), $sig($w['signed']), 'w'];
        }
    }
    return cp5_pack($pdo, $rows, [1]);
}

/** 🔤 🌸 〰️ les événements situés : [personne, lieu, date, balise] (naissances, mariages, décès, résidences) */
function cp5_all_events(PDO $pdo, array $q): array
{
    $tags = cp2_tags((string) ($q['ev'] ?? 'births,marriages,deaths,residences'));
    return cp5_pack($pdo, cp5_events($pdo, $tags, cp5_only($pdo, $q)), [1], []);
}

/** 🏚 les communes disparues (fusionnées, supprimées) ou renommées parmi les lieux de la famille — historique des communes de l'INSEE */
function cp5_gone(PDO $pdo, array $q): array
{
    require_once __DIR__ . '/commune_histoire.php';
    $idx = ch_index();
    $source = ['label' => 'Historique des communes depuis 1943 (INSEE, Code officiel géographique, Licence Ouverte 2.0)', 'url' => CH_SOURCE_URL];
    if (!$idx) { return ['installed' => false, 'items' => [], 'checked' => 0, 'source' => $source]; }
    $hidden = cp_hidden($pdo); $only = cp5_only($pdo, $q);
    // les lieux de la famille : ceux des événements des fiches montrables, avec le nombre d'événements
    $count = [];
    foreach (cp5_events($pdo, array_merge(...array_values(CP_EV_GROUPS)), $only, 120000) as $e) { $count[$e[1]] = ($count[$e[1]] ?? 0) + 1; }
    unset($hidden);
    $items = []; $checked = 0;
    $pos = $pdo->prepare("SELECT latitude, longitude FROM places WHERE admin4_code=? AND latitude IS NOT NULL AND longitude IS NOT NULL ORDER BY COALESCE(population,0) DESC LIMIT 1");
    $cc = null;
    foreach (array_chunk(array_keys($count), 500) as $chunk) {
        foreach ($pdo->query('SELECT id, name, country, admin2_code, admin4_code, latitude, longitude FROM places WHERE id IN (' . implode(',', array_map('intval', $chunk)) . ')') as $p) {
            $code = ch_place_code($idx, $p); if ($code === null) { continue; }
            $checked++;
            $rowsC = $idx['rows'][$code] ?? []; if (!$rowsC) { continue; }
            [$nowCode, $nowName] = ch_now($idx, $code);
            $name = trim((string) $p['name']); $kind = ''; $date = ''; $mod = 0; $as = '';
            if ($nowCode !== $code) {
                $last = $rowsC[count($rowsC) - 1]; $kind = 'gone'; $date = $last[1];
                foreach ($idx['out'][$code][$date] ?? [] as $o) { if ($o[3] === 'COM' && $o[1] !== $code) { $mod = $mod ?: (int) $o[0]; } if (in_array($o[3], ['COMD', 'COMA'], true) && $o[1] === $code) { $as = $o[3] === 'COMD' ? 'déléguée' : 'associée'; } }
            } elseif (ch_fold($nowName) !== ch_fold($name)) {
                foreach ($rowsC as $r) { if (ch_fold($r[2]) === ch_fold($name) && $r[1] !== '') { $date = $r[1]; } }
                if ($date === '') { continue; }
                $kind = 'rename'; $mod = 10;
                foreach ($idx['out'][$code][$date] ?? [] as $o) { if ((int) $o[0] !== 10) { $mod = (int) $o[0]; } }
            } else { continue; }
            $lat = is_numeric($p['latitude']) ? (float) $p['latitude'] : null; $lon = is_numeric($p['longitude']) ? (float) $p['longitude'] : null;
            if ($lat === null || $lon === null || ($lat == 0.0 && $lon == 0.0)) {
                $cc ??= $pdo->prepare('SELECT centroid_lat, centroid_lon FROM commune_contours WHERE insee_code=?');
                try { $cc->execute([$code]); $c = $cc->fetch(); if ($c) { $lat = (float) $c['centroid_lat']; $lon = (float) $c['centroid_lon']; } } catch (Throwable $_) {}
            }
            $nl = null; $nlo = null;
            $pos->execute([$nowCode]); $np = $pos->fetch(); $pos->closeCursor();
            if ($np) { $nl = (float) $np['latitude']; $nlo = (float) $np['longitude']; }
            else { $cc ??= $pdo->prepare('SELECT centroid_lat, centroid_lon FROM commune_contours WHERE insee_code=?'); try { $cc->execute([$nowCode]); $c = $cc->fetch(); if ($c) { $nl = (float) $c['centroid_lat']; $nlo = (float) $c['centroid_lon']; } } catch (Throwable $_) {} }
            $items[] = ['place' => (int) $p['id'], 'name' => mb_substr($name, 0, 100), 'code' => $code, 'kind' => $kind, 'date' => $date, 'mod' => cp_mod_label($mod ?: 30), 'as' => $as,
                'now_code' => $nowCode, 'now_name' => mb_substr((string) $nowName, 0, 100), 'lat' => $lat !== null ? round($lat, 5) : null, 'lon' => $lon !== null ? round($lon, 5) : null,
                'now_lat' => $nl !== null ? round($nl, 5) : null, 'now_lon' => $nlo !== null ? round($nlo, 5) : null, 'n' => $count[(int) $p['id']] ?? 0];
        }
    }
    usort($items, static fn($a, $b) => $b['n'] <=> $a['n'] ?: strcmp($a['name'], $b['name']));
    return ['installed' => true, 'items' => array_slice($items, 0, 400), 'checked' => $checked, 'places' => count($count), 'source' => $source];
}

/** le point d'entrée : api.php?action=cartes_plus5 */
function cp5_data(PDO $pdo, array $q): array
{
    if (function_exists('cp_crit_request')) { cp_crit_request($q); } // « ＋ Ajouter un critère » (dg_rules) : les autres personnes écartées comme des fiches cachées
    return match ((string) ($q['what'] ?? '')) {
        'names' => cp5_names($pdo, $q),
        'ages' => cp5_ages($pdo, $q),
        'burials' => cp5_burials($pdo, $q),
        'soldiers' => cp5_soldiers($pdo, $q),
        'lives' => cp5_lives($pdo, $q),
        'quarters' => cp5_quarters($pdo, $q),
        'signers' => cp5_signers($pdo, $q),
        'events' => cp5_all_events($pdo, $q),
        'gone' => cp5_gone($pdo, $q),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}
