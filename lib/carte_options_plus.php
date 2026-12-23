<?php
declare(strict_types=1);
/* LCNDA — 🗺 Carte → colonne « Options » : les 20 options de plus et « ＋ Créer une option » (écran : assets/js/heritage-carte-options-plus.js).
 * Petites demandes EN LECTURE SEULE, appelées par cartes_perso&op=map_… (lib/carte_plus.php → carte_options_plus_op) :
 *  map_close  : 👪 une personne et sa famille proche — elle, ses parents, ses frères et sœurs (demi compris), ses enfants, ses conjoints ;
 *  map_links  : 👶 traits parent → enfant et 💍 traits de mariage — les liens, en listes à plat [parent, enfant, parent, enfant…] ;
 *  map_traits : « ＋ Créer une option » — par fiche : le métier, vivant ou non, les étiquettes (en consultation : rien des fiches
 *               vivantes ou confidentielles). Avec &part=… les données des autres critères, demandées seulement quand une option
 *               en a besoin (une requête par partie, jamais une par fiche) : names (prénoms, nationalité) · life (naissance, décès,
 *               âges, enfants, unions, jumeaux, signatures, distance naissance → décès) · kin (ancêtre, descendant, collatéral, allié ;
 *               degré de parenté) · docs (Mort pour la France, militaire, confidentielle, photo, média, sources, rôles, paniers,
 *               enquêtes, ADN) · place (altitude, habitants, anciens noms) · ctx (guerres, épidémies, crises et grands événements de
 *               « Le monde autour », départements des lieux) · events (jour et mois, position exacte, ancien nom) · stamps (ajout et
 *               modification des fiches) · words&q=… (les fiches dont une note contient le mot).
 * Rien n'est écrit dans la base ; rien n'est demandé à Internet. Essai : tests/test-carte-options-plus.js */

function carte_options_plus_op(PDO $pdo, string $op): array
{
    if (!function_exists('mcp_has_table')) { require_once __DIR__ . '/cartes_perso.php'; }
    return match ($op) {
        'map_close' => carte_options_plus_close($pdo, safe_int($_GET['id'] ?? 0)),
        'map_links' => carte_options_plus_links($pdo),
        'map_traits' => carte_options_plus_part($pdo, (string) ($_GET['part'] ?? 'base')),
        default => throw new RuntimeException('Demande de carte inconnue.'),
    };
}

/** 👪 {ids: [la personne, ses parents, frères et sœurs, enfants, conjoints], n} */
function carte_options_plus_close(PDO $pdo, int $id): array
{
    if ($id <= 0) { return ['ids' => [], 'n' => 0]; }
    $ids = [$id => true];
    $q = static function (string $sql, array $args) use ($pdo): array { $s = $pdo->prepare($sql); $s->execute($args); return array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); };
    // ses parents (les familles où elle est enfant), puis les autres enfants de ces familles et de ces parents (demi-frères et sœurs)
    $parents = $q('SELECT p FROM (SELECT f.partner1_id AS p FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=? UNION SELECT f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=?) WHERE p IS NOT NULL', [$id, $id]);
    foreach ($parents as $p) { $ids[$p] = true; }
    if ($parents) {
        $in = implode(',', array_map('intval', $parents));
        foreach ($pdo->query("SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id IN ($in) OR f.partner2_id IN ($in)") as $r) { $ids[(int) $r['child_id']] = true; }
    }
    // ses enfants et ses conjoints
    foreach ($q('SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id=? OR f.partner2_id=?', [$id, $id]) as $c) { $ids[$c] = true; }
    foreach ($q('SELECT CASE WHEN partner1_id=? THEN partner2_id ELSE partner1_id END FROM families WHERE (partner1_id=? OR partner2_id=?)', [$id, $id, $id]) as $s) { if ($s) { $ids[$s] = true; } }
    unset($ids[0]);
    $out = array_map('intval', array_keys($ids));
    sort($out);
    return ['ids' => $out, 'n' => count($out)];
}

/** 👶 💍 {pc: [parent, enfant, …], mm: [conjoint, conjoint, …]} (des nombres à plat : 100 000 fiches restent légères) */
function carte_options_plus_links(PDO $pdo): array
{
    $pc = [];
    foreach ($pdo->query('SELECT fc.child_id AS c, f.partner1_id AS a, f.partner2_id AS b FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) {
        $c = (int) $r['c'];
        if (!$c) { continue; }
        foreach ([(int) $r['a'], (int) $r['b']] as $p) { if ($p) { $pc[] = $p; $pc[] = $c; } }
    }
    $mm = [];
    foreach ($pdo->query('SELECT partner1_id AS a, partner2_id AS b FROM families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL') as $r) {
        if ((int) $r['a'] && (int) $r['b']) { $mm[] = (int) $r['a']; $mm[] = (int) $r['b']; }
    }
    return ['pc' => $pc, 'mm' => $mm];
}

/** « ＋ Créer une option » : {occ: {id: métier}, living: [id], labels: {nom en minuscules: [id]}} */
function carte_options_plus_traits(PDO $pdo): array
{
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $hidden = [];
    if ($kiosk) {
        // en consultation : rien des personnes vivantes ni des fiches confidentielles
        $priv = mcp_has_col($pdo, 'persons', 'is_private') ? 'COALESCE(is_private,0)=1 OR ' : '';
        $live = mcp_has_col($pdo, 'persons', 'living_status') ? "COALESCE(living_status,'')<>'deceased'" : '0';
        foreach ($pdo->query("SELECT id FROM persons WHERE $priv$live") as $r) { $hidden[(int) $r['id']] = true; }
    }
    $occ = [];
    if (mcp_has_col($pdo, 'persons', 'occupation')) {
        foreach ($pdo->query("SELECT id, trim(occupation) AS o FROM persons WHERE trim(COALESCE(occupation,''))<>''") as $r) {
            $id = (int) $r['id'];
            if (!isset($hidden[$id])) { $occ[$id] = mb_substr((string) $r['o'], 0, 80); }
        }
    }
    $living = [];
    if (!$kiosk && mcp_has_col($pdo, 'persons', 'living_status')) {
        $living = array_map('intval', $pdo->query("SELECT id FROM persons WHERE living_status='living'")->fetchAll(PDO::FETCH_COLUMN));
    }
    $labels = [];
    if (mcp_has_table($pdo, 'labels') && mcp_has_table($pdo, 'label_links')) {
        foreach ($pdo->query("SELECT lower(trim(l.name)) AS n, ll.entity_id AS id FROM label_links ll JOIN labels l ON l.id=ll.label_id WHERE ll.entity_type='person'") as $r) {
            $id = (int) $r['id'];
            if ($id && !isset($hidden[$id]) && (string) $r['n'] !== '') { $labels[(string) $r['n']][] = $id; }
        }
    }
    return ['occ' => (object) $occ, 'living' => $living, 'labels' => (object) $labels];
}


/* ═════ « ＋ Créer une option » : les autres critères, par partie ═════ */

function carte_options_plus_part(PDO $pdo, string $part): array
{
    if ($part === 'base' || $part === '') { return carte_options_plus_traits($pdo); }
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $hidden = $kiosk ? cop_hidden($pdo) : [];
    $ok = static fn(int $id): bool => $id > 0 && !isset($hidden[$id]);
    $epriv = $kiosk && mcp_has_col($pdo, 'events', 'is_private') ? ' AND COALESCE(e.is_private,0)=0' : '';
    return match ($part) {
        'names' => cop_part_names($pdo, $ok),
        'life' => cop_part_life($pdo, $ok, $epriv),
        'kin' => cop_part_kin($pdo, $ok),
        'docs' => cop_part_docs($pdo, $ok, $kiosk),
        'place' => cop_part_place($pdo),
        'ctx' => cop_part_ctx($pdo),
        'events' => cop_part_events($pdo, $epriv),
        'stamps' => cop_part_stamps($pdo, $ok),
        'words' => cop_part_words($pdo, $ok, (string) ($_GET['q'] ?? ''), $epriv),
        default => throw new RuntimeException('Partie inconnue.'),
    };
}

/** en consultation : les fiches vivantes ou confidentielles (rien d'elles ne sort) */
function cop_hidden(PDO $pdo): array
{
    $hidden = [];
    $priv = mcp_has_col($pdo, 'persons', 'is_private') ? 'COALESCE(is_private,0)=1 OR ' : '';
    $live = mcp_has_col($pdo, 'persons', 'living_status') ? "COALESCE(living_status,'')<>'deceased'" : '0';
    foreach ($pdo->query("SELECT id FROM persons WHERE $priv$live") as $r) { $hidden[(int) $r['id']] = true; }
    return $hidden;
}

function cop_fold(string $s): string
{
    $s = mb_strtolower(trim($s));
    if (class_exists('Normalizer')) { $s = (string) Normalizer::normalize($s, Normalizer::FORM_D); $s = (string) preg_replace('/\p{Mn}+/u', '', $s); }
    return strtr($s, ['œ' => 'oe', 'æ' => 'ae', '’' => "'"]);
}

/** la précision d'une date écrite : 2 = le jour, 1 = le mois, 0 = l'année seulement (ou « vers », « avant »…) */
function cop_date_prec(string $text): int
{
    $t = cop_fold($text);
    if ($t === '' || preg_match('/\b(vers|avant|apres|entre|environ|env|abt|bef|aft|bet|est|cal|from|before|after|about|circa|ca)\b/u', $t)) { return 0; }
    if (preg_match('/\b\d{4}-\d{2}-\d{2}\b/', $t) || preg_match('/\b\d{1,2}[\/.]\d{1,2}[\/.]\d{3,4}\b/', $t)) { return 2; }
    if (preg_match('/\b\d{1,2}[\/.]\d{3,4}\b/', $t)) { return 1; }
    if (!preg_match('/\b(jan|janv|janvier|january|fev|fevr|fevrier|feb|february|mars|mar|march|avr|avril|apr|april|mai|may|juin|jun|june|juil|juillet|jul|july|aou|aout|aug|august|sep|sept|septembre|september|oct|octobre|october|nov|novembre|november|dec|decembre|december)\b/u', $t)) { return 0; }
    $noYear = (string) preg_replace('/\b\d{3,4}\b/', ' ', $t);
    return preg_match('/\b([0-3]?\d|1er)\b/u', $noYear) ? 2 : 1;
}

/** [année, mois, jour] d'un sort_date ; le mois et le jour à 0 s'ils ne sont pas sûrs */
function cop_ymd(?string $sort, string $text, $year): array
{
    $y = $year !== null && $year !== '' ? (int) $year : 0;
    $p = cop_date_prec($text);
    if (!$p || !preg_match('/^(-?\d{1,4})-(\d{2})-(\d{2})/', (string) $sort, $m)) { return [$y, 0, 0]; }
    $mo = (int) $m[2]; $d = (int) $m[3];
    if ($mo < 1 || $mo > 12) { return [$y ?: (int) $m[1], 0, 0]; }
    return [(int) $m[1], $mo, $p === 2 && $d >= 1 && $d <= 31 ? $d : 0];
}

/** l'âge (en années, au dixième) entre deux dates [a, m, j] ; null si ça n'a pas de sens */
function cop_age(?array $a, ?array $b): ?float
{
    if (!$a || !$b || !$a[0] || !$b[0]) { return null; }
    $v = $a[2] && $b[2] ? ($b[0] - $a[0]) + ($b[1] - $a[1]) / 12 + ($b[2] - $a[2]) / 365.25 : (float) ($b[0] - $a[0]);
    return $v < 0 || $v > 125 ? null : round($v, 1);
}

function cop_km(float $a, float $b, float $c, float $d): float
{
    $r = M_PI / 180; $x = sin(($c - $a) * $r / 2) ** 2 + cos($a * $r) * cos($c * $r) * sin(($d - $b) * $r / 2) ** 2;
    return 12742 * asin(min(1, sqrt($x)));
}

/** 👤 prénoms (avec le 2e prénom) et nationalité */
function cop_part_names(PDO $pdo, callable $ok): array
{
    $fn = []; $nat = [];
    $mid = mcp_has_col($pdo, 'persons', 'middle_name') ? "trim(COALESCE(first_name,'')||' '||COALESCE(middle_name,''))" : "trim(COALESCE(first_name,''))";
    $nc = mcp_has_col($pdo, 'persons', 'nationality') ? "trim(COALESCE(nationality,''))" : "''";
    foreach ($pdo->query("SELECT id, $mid AS f, $nc AS n FROM persons") as $r) {
        $id = (int) $r['id']; if (!$ok($id)) { continue; }
        if ((string) $r['f'] !== '') { $fn[$id] = mb_substr((string) $r['f'], 0, 80); }
        if ((string) $r['n'] !== '') { $nat[$id] = mb_substr((string) $r['n'], 0, 60); }
    }
    // une nationalité écrite dans un événement « Nationalité » / « Naturalisation »
    foreach ($pdo->query("SELECT e.person_id AS p, trim(COALESCE(NULLIF(trim(e.description),''), e.title, '')) AS v FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('NATI','NATU') AND e.person_id IS NOT NULL") as $r) {
        $id = (int) $r['p']; if ($ok($id) && (string) $r['v'] !== '' && !isset($nat[$id])) { $nat[$id] = mb_substr((string) $r['v'], 0, 60); }
    }
    return ['fn' => (object) $fn, 'nat' => (object) $nat];
}

/** 🕯 naissance, décès, âges, enfants, unions, jumeaux, même prénom qu'un parent, signatures, cause du décès, distance naissance → décès */
function cop_part_life(PDO $pdo, callable $ok, string $epriv): array
{
    $birth = []; $death = []; $bpl = []; $dpl = []; $cause = [];
    $order = "CASE t.gedcom_tag WHEN 'BIRT' THEN 0 WHEN 'CHR' THEN 1 WHEN 'BAPM' THEN 2 WHEN 'DEAT' THEN 0 WHEN 'BURI' THEN 1 ELSE 2 END";
    $cc = mcp_has_col($pdo, 'events', 'cause') ? "COALESCE(e.cause,'')" : "''";
    foreach ($pdo->query("SELECT e.person_id AS p, t.gedcom_tag AS tag, e.year, e.sort_date, e.date_text, e.place_id, pl.latitude AS lat, pl.longitude AS lon, $cc AS cause
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI','CREM')$epriv ORDER BY e.person_id, $order, e.id") as $r) {
        $id = (int) $r['p']; if (!$ok($id)) { continue; }
        $isB = in_array($r['tag'], ['BIRT', 'CHR', 'BAPM'], true);
        if ($r['tag'] === 'DEAT' && trim((string) $r['cause']) !== '' && !isset($cause[$id])) { $cause[$id] = mb_substr(trim((string) $r['cause']), 0, 120); }
        $pl = mcp_ok_coord($r['lat'], $r['lon']) ? [(int) $r['place_id'], (float) $r['lat'], (float) $r['lon']] : ((int) $r['place_id'] ? [(int) $r['place_id'], null, null] : null);
        if ($isB) {
            if (!isset($birth[$id]) && $r['year'] !== null) { $birth[$id] = cop_ymd($r['sort_date'], (string) $r['date_text'], $r['year']); }
            if (!isset($bpl[$id]) && $pl) { $bpl[$id] = $pl; }
        } else {
            if (!isset($death[$id]) && $r['year'] !== null) { $death[$id] = cop_ymd($r['sort_date'], (string) $r['date_text'], $r['year']); }
            if (!isset($dpl[$id]) && $pl) { $dpl[$id] = $pl; }
        }
    }
    // ⚭ le premier mariage (d'un couple ou écrit sur la fiche)
    $mar = []; $nmar = [];
    $marTags = "'MARR','MRCI','MRRE'";
    foreach ($pdo->query("SELECT e.person_id AS p, f.partner1_id AS a, f.partner2_id AS b, e.family_id AS fam, e.year, e.sort_date, e.date_text FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN families f ON f.id=e.family_id
        WHERE t.gedcom_tag IN ($marTags)$epriv ORDER BY COALESCE(e.sort_date, CAST(e.year AS TEXT), '9999'), e.id") as $r) {
        $key = (int) $r['fam'] ? 'f' . (int) $r['fam'] : 'e' . (int) $r['p'] . '-' . (string) $r['year'];
        foreach (array_unique([(int) $r['p'], (int) $r['a'], (int) $r['b']]) as $id) {
            if (!$id || !$ok($id)) { continue; }
            $nmar[$id][$key] = true;
            if (!isset($mar[$id]) && $r['year'] !== null) { $mar[$id] = cop_ymd($r['sort_date'], (string) $r['date_text'], $r['year']); }
        }
    }
    // 👪 les enfants, les unions, les parents
    $kids = []; $fams = []; $par = []; $sibs = [];
    foreach ($pdo->query('SELECT id, partner1_id AS a, partner2_id AS b FROM families') as $r) {
        foreach ([(int) $r['a'], (int) $r['b']] as $id) { if ($id) { $fams[$id][(int) $r['id']] = true; } }
    }
    foreach ($pdo->query('SELECT fc.family_id AS f, fc.child_id AS c, fam.partner1_id AS a, fam.partner2_id AS b FROM family_children fc JOIN families fam ON fam.id=fc.family_id') as $r) {
        $c = (int) $r['c']; if (!$c) { continue; }
        $sibs[(int) $r['f']][$c] = true;
        foreach ([(int) $r['a'], (int) $r['b']] as $p) { if ($p) { $kids[$p][$c] = true; $par[$c][$p] = true; } }
    }
    $first = [];
    foreach ($pdo->query("SELECT id, first_name FROM persons WHERE trim(COALESCE(first_name,''))<>''") as $r) { $first[(int) $r['id']] = preg_split('/[\s,-]+/u', cop_fold((string) $r['first_name']))[0] ?? ''; }
    $out = ['by' => [], 'dy' => [], 'ad' => [], 'am' => [], 'ak' => [], 'nk' => [], 'nu' => [], 'tw' => [], 'sf' => [], 'mg' => [], 'km' => [], 'cause' => $cause, 'sg' => []];
    $ids = array_unique(array_merge(array_keys($birth), array_keys($death), array_keys($kids), array_keys($fams), array_keys($nmar), array_keys($par)));
    foreach ($ids as $id) {
        if (!$ok($id)) { continue; }
        if (isset($birth[$id]) && $birth[$id][0]) { $out['by'][$id] = $birth[$id][0]; }
        if (isset($death[$id]) && $death[$id][0]) { $out['dy'][$id] = $death[$id][0]; }
        if (($a = cop_age($birth[$id] ?? null, $death[$id] ?? null)) !== null) { $out['ad'][$id] = $a; }
        if (($a = cop_age($birth[$id] ?? null, $mar[$id] ?? null)) !== null) { $out['am'][$id] = $a; }
        $n = count($kids[$id] ?? []);
        if ($n) {
            $out['nk'][$id] = $n;
            $fk = null; foreach (array_keys($kids[$id]) as $c) { if (isset($birth[$c]) && $birth[$c][0] && (!$fk || $birth[$c] < $fk)) { $fk = $birth[$c]; } }
            if (($a = cop_age($birth[$id] ?? null, $fk)) !== null) { $out['ak'][$id] = $a; }
        }
        $u = max(count($fams[$id] ?? []), count($nmar[$id] ?? []));
        if ($u) { $out['nu'][$id] = $u; }
        if (($f = $first[$id] ?? '') !== '') { foreach (array_keys($par[$id] ?? []) as $p) { if (($first[$p] ?? '') === $f) { $out['sf'][] = $id; break; } } }
        $b = $bpl[$id] ?? null; $d = $dpl[$id] ?? null;
        if ($b && $d) {
            $km = $b[1] !== null && $d[1] !== null ? cop_km($b[1], $b[2], $d[1], $d[2]) : null;
            $out['mg'][$id] = $b[0] === $d[0] || ($km !== null && $km < 0.5) ? 0 : 1;
            if ($km !== null) { $out['km'][$id] = (int) round($km); }
        }
    }
    // 👯 jumeaux : deux enfants d'un même couple nés le même jour (date au jour près)
    foreach ($sibs as $kidsOf) {
        $seen = [];
        foreach (array_keys($kidsOf) as $c) { $b = $birth[$c] ?? null; if ($b && $b[2]) { $seen[sprintf('%d-%02d-%02d', ...$b)][] = $c; } }
        foreach ($seen as $list) { if (count($list) > 1) { foreach ($list as $c) { if ($ok($c)) { $out['tw'][] = $c; } } } }
    }
    $out['tw'] = array_values(array_unique($out['tw']));
    // ✍ sait signer : 1 s'il a signé au moins une fois, 0 s'il est noté « n'a pas signé »
    if (mcp_has_col($pdo, 'events', 'signed1') && mcp_has_col($pdo, 'events', 'signed2')) {
        foreach ($pdo->query('SELECT f.partner1_id AS a, f.partner2_id AS b, e.signed1 AS s1, e.signed2 AS s2 FROM events e JOIN families f ON f.id=e.family_id WHERE (e.signed1 IS NOT NULL AND e.signed1<>\'\') OR (e.signed2 IS NOT NULL AND e.signed2<>\'\')') as $r) {
            foreach ([['a', 's1'], ['b', 's2']] as [$p, $s]) { $id = (int) $r[$p]; if ($id && $ok($id) && $r[$s] !== null && $r[$s] !== '') { $out['sg'][$id] = max($out['sg'][$id] ?? 0, (int) $r[$s] === 1 ? 1 : 0); } }
        }
    }
    if (mcp_has_col($pdo, 'event_witnesses', 'signed')) {
        foreach ($pdo->query("SELECT person_id AS p, signed AS s FROM event_witnesses WHERE signed IS NOT NULL AND signed<>''") as $r) { $id = (int) $r['p']; if ($ok($id)) { $out['sg'][$id] = max($out['sg'][$id] ?? 0, (int) $r['s'] === 1 ? 1 : 0); } }
    }
    foreach (['by', 'dy', 'ad', 'am', 'ak', 'nk', 'nu', 'mg', 'km', 'cause', 'sg'] as $k) { $out[$k] = (object) $out[$k]; }
    return $out;
}

/** 🧬 parenté avec la personne de départ : 1 elle-même, 2 ancêtre, 3 descendant, 4 collatéral (même sang), 5 allié (conjoint d'un parent) ;
 *  le degré (civil) : le nombre de générations qui montent jusqu'à l'ancêtre commun, plus celles qui en descendent */
function cop_part_kin(PDO $pdo, callable $ok): array
{
    $root = (int) $pdo->query('SELECT id FROM persons WHERE is_start=1 LIMIT 1')->fetchColumn();
    if (!$root) { return ['rel' => (object) [], 'deg' => (object) [], 'root' => 0]; }
    $parents = []; $children = []; $spouses = [];
    foreach ($pdo->query('SELECT fc.child_id AS c, f.partner1_id AS a, f.partner2_id AS b, fc.relation_to_partner1 AS ra, fc.relation_to_partner2 AS rb FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) {
        $c = (int) $r['c']; foreach ([[(int) $r['a'], $r['ra']], [(int) $r['b'], $r['rb']]] as [$p, $how]) { if ($p && $c && !h_not_blood($how)) { $parents[$c][] = $p; $children[$p][] = $c; } } // un beau-parent est un allié, pas un ancêtre
    }
    foreach ($pdo->query('SELECT partner1_id AS a, partner2_id AS b FROM families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL') as $r) { $spouses[(int) $r['a']][] = (int) $r['b']; $spouses[(int) $r['b']][] = (int) $r['a']; }
    // ⬆ les ancêtres et leur distance
    $up = [$root => 0]; $q = [$root];
    for ($i = 0; $i < count($q); $i++) { foreach ($parents[$q[$i]] ?? [] as $p) { if (!isset($up[$p])) { $up[$p] = $up[$q[$i]] + 1; $q[] = $p; } } }
    // ⬇ les descendants
    $down = [$root => true]; $q = [$root];
    for ($i = 0; $i < count($q); $i++) { foreach ($children[$q[$i]] ?? [] as $c) { if (!isset($down[$c])) { $down[$c] = true; $q[] = $c; } } }
    // le degré : en descendant depuis chaque ancêtre (file par degré)
    $deg = []; $bucket = []; $max = 0;
    foreach ($up as $a => $u) { $bucket[$u][] = $a; $max = max($max, $u); }
    for ($d = 0; $d <= $max; $d++) {
        foreach ($bucket[$d] ?? [] as $x) {
            if (isset($deg[$x])) { continue; }
            $deg[$x] = $d;
            foreach ($children[$x] ?? [] as $c) { if (!isset($deg[$c])) { $bucket[$d + 1][] = $c; $max = max($max, $d + 1); } }
        }
    }
    $rel = [];
    foreach ($deg as $id => $d) { $rel[$id] = $id === $root ? 1 : (isset($up[$id]) ? 2 : (isset($down[$id]) ? 3 : 4)); }
    foreach (array_keys($deg) as $id) { foreach ($spouses[$id] ?? [] as $s) { if (!isset($rel[$s])) { $rel[$s] = 5; } } }
    $outRel = []; $outDeg = [];
    foreach ($rel as $id => $v) { if ($ok($id)) { $outRel[$id] = $v; if (isset($deg[$id])) { $outDeg[$id] = $deg[$id]; } } }
    return ['rel' => (object) $outRel, 'deg' => (object) $outDeg, 'root' => $ok($root) ? $root : 0];
}

/** 📎 Mort pour la France, militaire, confidentielle, photo, média, nombre de sources, rôles, paniers, enquêtes, ADN */
function cop_part_docs(PDO $pdo, callable $ok, bool $kiosk): array
{
    $ids = static function (string $sql) use ($pdo, $ok): array { $o = []; try { foreach ($pdo->query($sql, PDO::FETCH_NUM) as $r) { $id = (int) $r[0]; if ($ok($id)) { $o[$id] = true; } } } catch (Throwable $_) {} return array_keys($o); };
    $out = ['mpf' => [], 'mil' => [], 'priv' => [], 'photo' => [], 'media' => [], 'ns' => [], 'roles' => [], 'baskets' => [], 'invs' => [], 'dna' => ['kit' => [], 'match' => []], 'has' => []];
    if (mcp_has_col($pdo, 'persons', 'mort_pour_la_france')) { $out['mpf'] = $ids("SELECT id FROM persons WHERE lower(CAST(COALESCE(mort_pour_la_france,'') AS TEXT)) IN ('1','yes','oui','true')"); }
    $mil = [];
    if (mcp_has_col($pdo, 'persons', 'military_data')) { $mil[] = "SELECT id FROM persons WHERE trim(COALESCE(military_data,'')) NOT IN ('','{}','[]','null')"; }
    if (mcp_has_table($pdo, 'poilu_events')) { $mil[] = 'SELECT person_id FROM poilu_events'; }
    if (mcp_has_table($pdo, 'resistance_profiles')) { $mil[] = 'SELECT person_id FROM resistance_profiles'; }
    $mil[] = "SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND (t.gedcom_tag IN ('MISE','MIIN','MIDE','MIAW') OR t.label LIKE '%militaire%' OR t.label LIKE '%guerre%')";
    $out['mil'] = $ids(implode(' UNION ', $mil));
    if (!$kiosk && mcp_has_col($pdo, 'persons', 'is_private')) { $out['priv'] = $ids('SELECT id FROM persons WHERE COALESCE(is_private,0)=1'); }
    $ph = [];
    if (mcp_has_col($pdo, 'persons', 'portrait_media_id')) { $ph[] = 'SELECT id FROM persons WHERE COALESCE(portrait_media_id,0)>0'; }
    if (mcp_has_table($pdo, 'media_links') && mcp_has_table($pdo, 'media')) {
        $ph[] = "SELECT ml.entity_id FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type='person' AND (lower(COALESCE(m.media_type,'')) IN ('image','photo','portrait') OR lower(COALESCE(m.filename,'')) GLOB '*.[jpgwh][pinea][gfbi]*')";
        $out['media'] = $ids("SELECT entity_id FROM media_links WHERE entity_type='person' UNION SELECT e.person_id FROM media_links ml JOIN events e ON e.id=ml.entity_id WHERE ml.entity_type='event' AND e.person_id IS NOT NULL");
    }
    $out['photo'] = $ph ? $ids(implode(' UNION ', $ph)) : [];
    if (mcp_has_table($pdo, 'source_links')) {
        foreach ($pdo->query("SELECT pid, count(DISTINCT sid) AS n FROM (SELECT entity_id AS pid, source_record_id AS sid FROM source_links WHERE entity_type='person'
            UNION ALL SELECT e.person_id, sl.source_record_id FROM source_links sl JOIN events e ON e.id=sl.entity_id WHERE sl.entity_type='event' AND e.person_id IS NOT NULL) GROUP BY pid") as $r) {
            $id = (int) $r['pid']; if ($ok($id)) { $out['ns'][$id] = (int) $r['n']; }
        }
    }
    // 👥 les rôles : témoin, et ceux des événements partagés (parrain, marraine…)
    $roles = [];
    if (mcp_has_table($pdo, 'event_witnesses')) { foreach ($pdo->query('SELECT DISTINCT person_id FROM event_witnesses', PDO::FETCH_NUM) as $r) { $id = (int) $r[0]; if ($ok($id)) { $roles['Témoin'][$id] = true; } } }
    if (mcp_has_table($pdo, 'event_participants')) {
        if (!function_exists('evp_role_label')) { require_once __DIR__ . '/evenements_partages.php'; }
        foreach ($pdo->query("SELECT ep.person_id AS p, ep.role, ep.role_label, COALESCE(pe.gender,'') AS g FROM event_participants ep LEFT JOIN persons pe ON pe.id=ep.person_id") as $r) {
            $id = (int) $r['p']; if (!$ok($id)) { continue; }
            $l = trim((string) $r['role_label']) !== '' ? trim((string) $r['role_label']) : evp_role_label((string) $r['role'], (string) $r['g']);
            if ($l !== '') { $roles[mb_strtoupper(mb_substr($l, 0, 1)) . mb_substr($l, 1, 59)][$id] = true; }
        }
    }
    foreach ($roles as $l => $set) { $out['roles'][] = [$l, array_keys($set)]; }
    if (!$kiosk && mcp_has_table($pdo, 'cx_baskets') && mcp_has_table($pdo, 'cx_basket_items')) {
        $by = [];
        foreach ($pdo->query("SELECT basket_id AS b, ref_id AS p FROM cx_basket_items WHERE kind='person' AND ref_id>0") as $r) { $by[(int) $r['b']][(int) $r['p']] = true; }
        foreach ($pdo->query("SELECT id, name FROM cx_baskets ORDER BY name COLLATE NOCASE") as $r) { $out['baskets'][] = [(int) $r['id'], (string) $r['name'], array_map('intval', array_keys($by[(int) $r['id']] ?? []))]; }
    }
    if (!$kiosk && mcp_has_table($pdo, 'investigations')) {
        $by = [];
        foreach ($pdo->query('SELECT id, person_id FROM investigations WHERE person_id IS NOT NULL') as $r) { $by[(int) $r['id']][(int) $r['person_id']] = true; }
        if (mcp_has_table($pdo, 'investigation_persons')) { foreach ($pdo->query('SELECT investigation_id AS i, person_id AS p FROM investigation_persons') as $r) { $by[(int) $r['i']][(int) $r['p']] = true; } }
        foreach ($pdo->query("SELECT id, title FROM investigations ORDER BY updated_at DESC, id DESC") as $r) { $out['invs'][] = [(int) $r['id'], (string) $r['title'], array_map('intval', array_keys($by[(int) $r['id']] ?? []))]; }
    }
    if (mcp_has_table($pdo, 'dna_kits')) { $out['dna']['kit'] = $ids('SELECT person_id FROM dna_kits WHERE person_id IS NOT NULL'); }
    if (mcp_has_table($pdo, 'dna_matches')) { $out['dna']['match'] = $ids('SELECT person_id FROM dna_matches WHERE person_id IS NOT NULL UNION SELECT k.person_id FROM dna_matches m JOIN dna_kits k ON k.id=m.kit_id WHERE k.person_id IS NOT NULL'); }
    $out['ns'] = (object) $out['ns'];
    return $out;
}

/** ⛰ par lieu : altitude, habitants (aujourd'hui), anciens noms (commune disparue, fusionnée ou renommée) */
function cop_part_place(PDO $pdo): array
{
    $alt = []; $pop = []; $gone = [];
    $ca = mcp_has_col($pdo, 'places', 'altitude') ? 'altitude' : 'NULL'; $cp = mcp_has_col($pdo, 'places', 'population') ? 'population' : 'NULL';
    foreach ($pdo->query("SELECT id, $ca AS a, $cp AS p FROM places WHERE id IN (SELECT DISTINCT place_id FROM events WHERE place_id IS NOT NULL)") as $r) {
        if ($r['a'] !== null && $r['a'] !== '' && is_numeric($r['a']) && (float) $r['a'] > -500 && (float) $r['a'] < 9000) { $alt[(int) $r['id']] = (int) round((float) $r['a']); }
        if ($r['p'] !== null && (int) $r['p'] > 0) { $pop[(int) $r['id']] = (int) $r['p']; }
    }
    if (mcp_has_table($pdo, 'place_former_names')) { $gone = array_map('intval', $pdo->query('SELECT DISTINCT place_id FROM place_former_names')->fetchAll(PDO::FETCH_COLUMN)); }
    return ['alt' => (object) $alt, 'pop' => (object) $pop, 'gone' => $gone];
}

/** ⚔ guerres, épidémies, famines, hivers, crises (la liste unique de « Le monde autour ») et les grands événements ;
 *  le département de chaque lieu (une crise touche la France entière ou quelques départements) */
function cop_part_ctx(PDO $pdo): array
{
    if (!function_exists('historical_crises')) { require_once __DIR__ . '/monde_autour.php'; }
    $crises = array_map(static fn($c) => [(int) $c[0], max((int) $c[0], (int) $c[1]), (string) $c[2], (string) $c[3], (string) $c[4]], historical_crises($pdo));
    $world = [];
    foreach (world_events_bundled()['events'] as $e) {
        if (empty($e['crisis']) && (int) ($e['level'] ?? 2) !== 1) { continue; }
        $world[] = [(string) ($e['id'] ?? ''), (int) $e['from'], max((int) $e['from'], (int) $e['to']), (string) $e['title'], (string) $e['cat']];
    }
    usort($world, static fn($a, $b) => $a[1] <=> $b[1] ?: strcmp($a[3], $b[3]));
    $dept = [];
    $cols = implode(',', array_filter(['id', 'name', 'county', 'state', 'country', mcp_has_col($pdo, 'places', 'subdivision') ? 'subdivision' : '', mcp_has_col($pdo, 'places', 'admin2_code') ? 'admin2_code' : '', mcp_has_col($pdo, 'places', 'admin4_code') ? 'admin4_code' : '']));
    foreach ($pdo->query("SELECT $cols FROM places WHERE id IN (SELECT DISTINCT place_id FROM events WHERE place_id IS NOT NULL)") as $r) {
        $c = world_place_dept($r); if ($c !== '') { $dept[(int) $r['id']] = $c; }
    }
    return ['crises' => $crises, 'world' => $world, 'dept' => (object) $dept];
}

/** 📅 par événement : [id, aaaammjj (jour ou mois à 0 s'ils ne sont pas sûrs), …], la position exacte, l'ancien nom du lieu */
function cop_part_events(PDO $pdo, string $epriv): array
{
    $d = []; $ex = []; $fp = [];
    $pc = mcp_has_col($pdo, 'events', 'precise_lat') ? 'e.precise_lat' : 'NULL';
    $fc = mcp_has_col($pdo, 'events', 'former_place_name') ? "trim(COALESCE(e.former_place_name,''))" : "''";
    foreach ($pdo->query("SELECT e.id, e.year, e.sort_date, e.date_text, $pc AS plat, $fc AS fp FROM events e WHERE 1=1$epriv") as $r) {
        $id = (int) $r['id'];
        [$y, $m, $j] = cop_ymd($r['sort_date'], (string) $r['date_text'], $r['year']);
        if ($m) { $d[] = $id; $d[] = $y * 10000 + $m * 100 + $j; }
        if ($r['plat'] !== null && $r['plat'] !== '') { $ex[] = $id; }
        if ((string) $r['fp'] !== '') { $fp[] = $id; }
    }
    return ['d' => $d, 'ex' => $ex, 'fp' => $fp];
}

/** 🗓 l'ajout et la dernière modification des fiches : [id, aaaammjj, aaaammjj, …] */
function cop_part_stamps(PDO $pdo, callable $ok): array
{
    $out = [];
    $n = static fn($v) => preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $v, $m) ? (int) ($m[1] . $m[2] . $m[3]) : 0;
    foreach ($pdo->query('SELECT id, created_at, updated_at FROM persons') as $r) { $id = (int) $r['id']; if ($ok($id)) { $out[] = $id; $out[] = $n($r['created_at']); $out[] = $n($r['updated_at']); } }
    return ['s' => $out];
}

/** 📝 les fiches dont une note (de la fiche ou d'un de ses événements) contient le mot (sans accents ni majuscules) */
function cop_part_words(PDO $pdo, callable $ok, string $q, string $epriv): array
{
    $w = cop_fold(mb_substr($q, 0, 80));
    if (mb_strlen($w) < 2 || !mcp_has_table($pdo, 'notes')) { return ['q' => $w, 'ids' => []]; }
    $hit = [];
    $sql = "SELECT n.entity_id AS p, COALESCE(n.title,'')||' '||COALESCE(n.body,'') AS t FROM notes n WHERE n.entity_type='person'
        UNION ALL SELECT e.person_id, COALESCE(n.title,'')||' '||COALESCE(n.body,'') FROM notes n JOIN events e ON e.id=n.entity_id WHERE n.entity_type='event' AND e.person_id IS NOT NULL$epriv";
    foreach ($pdo->query($sql) as $r) { $id = (int) $r['p']; if (!isset($hit[$id]) && $ok($id) && str_contains(cop_fold((string) $r['t']), $w)) { $hit[$id] = true; } }
    return ['q' => $w, 'ids' => array_keys($hit)];
}
