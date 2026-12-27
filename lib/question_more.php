<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🔎 « Poser une question en français » — les questions qui demandent un calcul, et pas seulement une liste
 * (le reste : lib/heritage_links.php, question_to_criteria). Appelé en premier par ask_question() ; rend null si la
 * question n'est pas de ce genre. Réponses :
 *  - lien de parenté entre deux personnes (« cousins issus de germains », « oncle à la mode de Bretagne », degré civil) ;
 *  - records : qui a vécu le plus longtemps, mort le plus jeune, la plus grande famille, marié le plus jeune / le plus
 *    tard, le plus grand écart d'âge entre époux, l'ancêtre le plus ancien, le plus récent ;
 *  - moyennes : âge au mariage, au décès (espérance de vie), au premier enfant, enfants par couple ;
 *  - les plus fréquents : prénoms, noms, métiers, communes, mois de naissance / mariage / décès ;
 *  - faits d'une personne : quand / où est-il né, mort, marié ; quel âge avait-il à son mariage, à sa mort ;
 *    quel âge aurait-il aujourd'hui ;
 *  - époques : vivants en 1900, qui avait 20 ans en 1914, qui a connu la Grande Guerre, la Révolution… ;
 *  - comptes : combien d'ancêtres trouvés (par génération), combien de générations.
 * Les filtres simples de la question (hommes / femmes, ancêtres, siècle, entre … et …) s'appliquent aux calculs.
 */

const QM_MONTHS = [1 => 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const QM_ERAS = [
    'guerre de 14|grande guerre|premiere guerre mondiale|guerre de 1914|14-18|1914-1918' => [1914, 1918, 'la Grande Guerre (1914-1918)', true],
    'seconde guerre mondiale|deuxieme guerre mondiale|guerre de 39|39-45|1939-1945' => [1939, 1945, 'la Seconde Guerre mondiale (1939-1945)', true],
    'guerre de 1870|guerre de 70|guerre franco-prussienne' => [1870, 1871, 'la guerre de 1870-1871', true],
    'guerre d.algerie' => [1954, 1962, 'la guerre d’Algérie (1954-1962)', true],
    'revolution francaise|la revolution' => [1789, 1799, 'la Révolution française (1789-1799)', false],
    'premier empire|napoleon|guerres napoleoniennes' => [1804, 1815, 'le Premier Empire (1804-1815)', true],
    'commune de paris' => [1871, 1871, 'la Commune de Paris (1871)', false],
    'grippe espagnole' => [1918, 1919, 'la grippe espagnole (1918-1919)', false],
    'belle epoque' => [1890, 1914, 'la Belle Époque (1890-1914)', false],
];

/* ─── calendrier républicain (an I à an XIV) ─── */
const QM_REP_MONTHS = [1 => 'vendemiaire', 'brumaire', 'frimaire', 'nivose', 'pluviose', 'ventose', 'germinal', 'floreal', 'prairial', 'messidor', 'thermidor', 'fructidor'];
/** le 1er vendémiaire de chaque année républicaine (années sextiles : III, VII, XI) */
const QM_REP_START = [1 => '1792-09-22', '1793-09-22', '1794-09-22', '1795-09-23', '1796-09-22', '1797-09-22', '1798-09-22', '1799-09-23', '1800-09-23', '1801-09-23', '1802-09-23', '1803-09-24', '1804-09-23', '1805-09-23', '1806-09-23'];
/** « ii », « XIV », « 2 » → 2 (null si ce n'est pas un numéro d'an républicain) */
function qm_roman(string $s): ?int
{
    $s = strtolower(trim($s));
    if (preg_match('/^\d{1,2}$/', $s)) { $n = (int) $s; return $n >= 1 && $n <= 14 ? $n : null; }
    if (!preg_match('/^[ivx]+$/', $s)) { return null; }
    $v = ['i' => 1, 'v' => 5, 'x' => 10]; $n = 0;
    for ($i = 0, $l = strlen($s); $i < $l; $i++) { $c = $v[$s[$i]]; $n += ($i + 1 < $l && $v[$s[$i + 1]] > $c) ? -$c : $c; }
    return $n >= 1 && $n <= 14 ? $n : null;
}
/** date républicaine → date grégorienne (AAAA-MM-JJ) ; mois 13 = jours complémentaires (sans-culottides) ; null si impossible */
function qm_rep_to_iso(int $year, int $month, int $day): ?string
{
    if ($year < 1 || $year > 14 || $month < 1 || $month > 13 || $day < 1) { return null; }
    if ($month <= 12 && $day > 30) { return null; }
    if ($month === 13 && $day > (in_array($year, [3, 7, 11], true) ? 6 : 5)) { return null; }
    return (new DateTime(QM_REP_START[$year]))->modify('+' . (($month - 1) * 30 + $day - 1) . ' days')->format('Y-m-d');
}
/** date grégorienne → [an, mois (13 = sans-culottides), jour] pendant le calendrier républicain (jusqu'au 31 décembre 1805), sinon null */
function qm_iso_to_rep(?string $iso): ?array
{
    if (!$iso || $iso < QM_REP_START[1] || $iso > '1805-12-31') { return null; } // le 1er janvier 1806, le calendrier grégorien revient
    for ($y = 14; $y >= 1; $y--) { if ($iso >= QM_REP_START[$y]) { $off = (int) (new DateTime(QM_REP_START[$y]))->diff(new DateTime($iso))->days; return [$y, intdiv($off, 30) + 1, $off % 30 + 1]; } }
    return null;
}
/** « 15 brumaire an II », « 3e jour complémentaire an VII » (texte d'un acte) → date grégorienne, sinon null */
function qm_rep_text_iso(string $text): ?string
{
    $t = strtolower(ascii_fold($text));
    if (preg_match('/\b(\d{1,2})(?:er|e|eme)?\s+(' . implode('|', QM_REP_MONTHS) . ')\s+(?:de\s+)?(?:l[\'’]\s*)?an\s+([ivx]+|\d{1,2})\b/', $t, $m)) {
        $y = qm_roman($m[3]); return $y ? qm_rep_to_iso($y, (int) array_search($m[2], QM_REP_MONTHS, true), (int) $m[1]) : null;
    }
    if (preg_match('/\b(\d)(?:er|e|eme)?\s+(?:jour\s+complementaire|sans-?culottides?)\s+(?:de\s+)?(?:l[\'’]\s*)?an\s+([ivx]+|\d{1,2})\b/', $t, $m)) {
        $y = qm_roman($m[2]); return $y ? qm_rep_to_iso($y, 13, (int) $m[1]) : null;
    }
    return null;
}
/** 2 → « II » */
function qm_roman_str(int $n): string { $o = ''; foreach (['x' => 10, 'ix' => 9, 'v' => 5, 'iv' => 4, 'i' => 1] as $r => $v) { while ($n >= $v) { $o .= $r; $n -= $v; } } return strtoupper($o); }
/** un jour qui existe (le 29 février d'avant 1583 suit le calendrier julien : une année sur quatre) */
function qm_valid_date(int $d, int $m, int $y): bool
{
    if ($m === 2 && $d === 29 && $y < 1583) { return $y % 4 === 0; }
    return $y > 0 && checkdate($m, $d, $y);
}
/** « d’Antoine », « de Louis » */
function qm_de(string $name): string { return preg_match('/^[aeiouyœæ]/u', mb_strtolower(ascii_fold($name))) ? 'd’' . $name : 'de ' . $name; }
/** l’article devant un mot de parenté : « l’oncle », « l’arrière-grand-père », « le petit-fils », « la tante » */
function qm_art(string $noun, bool $female): string { return preg_match('/^[aeiouy]/', strtolower(ascii_fold($noun))) ? 'l’' . $noun : ($female ? 'la ' : 'le ') . $noun; }
/** « 1 personne », « 3 personnes » (0 et 1 au singulier) */
/** une majuscule au début, même accentuée (« Âge », « Écart ») */
function qm_ucfirst(string $s): string { return mb_strtoupper(mb_substr($s, 0, 1)) . mb_substr($s, 1); }
function qm_n(int $n, string $one, string $many): string { return $n . ' ' . ($n > 1 ? $many : $one); }
/** une question sur les animaux (les fiches « animal » ne comptent pas parmi les personnes sinon) */
function qm_about_animals(string $t): bool { return (bool) preg_match('/\b(animal|animaux|animaux de compagnie|betes?)\b/', $t); }

/** le tour de lecture : ce qui est gardé en mémoire (fiches, couples, noms) est relu si la même connexion a écrit depuis la question d'avant (demandé une fois par question) */
function qm_turn(?PDO $pdo = null): int
{
    static $n = 0, $last = null;
    if ($pdo) { $now = spl_object_id($pdo) . ':' . $pdo->query('SELECT total_changes()')->fetchColumn(); if ($now !== $last) { $last = $now; $n++; } }
    return $n;
}
/** les fiches avec leurs repères (naissance, décès, lieux, dates exactes), une seule lecture par question */
function qm_people(PDO $pdo): array
{
    static $cache = null, $turn = -1;
    if ($cache !== null && $turn === qm_turn()) { return $cache; }
    $cache = null; $turn = qm_turn();
    // 🐘 gardé tant que fiches, événements, sortes d'événements et lieux ne changent pas (lib/calc_cache.php) : 200 000 fiches
    // relues en 0,3 s au lieu de 2 s ; le même tableau, types compris
    return $cache = function_exists('calc_cached') ? calc_cached($pdo, 'qm_people', ['persons', 'events', 'event_types', 'places'], [], static fn() => qm_people_raw($pdo)) : qm_people_raw($pdo);
}
function qm_people_raw(PDO $pdo): array
{
    // 🐘 une très grosse base (200 000 fiches, 470 000 naissances et décès) : les événements lus un à un (plus de fetchAll),
    // et les textes qui reviennent (sexe, statut, métier, lieu, mois…) partagés au lieu d'être recopiés pour chaque fiche ;
    // la date exacte calculée une fois par texte de date. Même résultat qu'avant, deux à trois fois moins de mémoire.
    $str = []; // les textes déjà vus : $str[$v] ??= $v rend le même texte en mémoire
    $p = [];
    $hasKind = false;
    try { $hasKind = (bool) array_filter($pdo->query('PRAGMA table_info(persons)')->fetchAll(), static fn($c) => $c['name'] === 'kind'); } catch (Throwable $_) {}
    foreach ($pdo->query("SELECT id, COALESCE(first_name,'') AS first, COALESCE(last_name,'') AS last, COALESCE(gender,'') AS gender, COALESCE(occupation,'') AS occupation, COALESCE(living_status,'') AS living, " . ($hasKind ? "COALESCE(kind,'human')" : "'human'") . " AS kind FROM persons", PDO::FETCH_ASSOC) as $r) {
        $id = (int) $r['id'];
        [$f, $l, $g, $o, $lv, $kd] = [(string) $r['first'], (string) $r['last'], (string) $r['gender'], (string) $r['occupation'], (string) $r['living'], (string) $r['kind']];
        $p[$id] = ['id' => $id, 'first' => $str[$f] ??= $f, 'last' => $str[$l] ??= $l, 'gender' => $str[$g] ??= $g, 'occupation' => $str[$o] ??= $o, 'living' => $str[$lv] ??= $lv, 'kind' => $str[$kd] ??= $kd,
            'by' => null, 'bd' => null, 'bplace' => '', 'bplace_id' => 0, 'btext' => '', 'dy' => null, 'dd' => null, 'dplace' => '', 'dplace_id' => 0, 'dtext' => ''];
    }
    $iso = []; // texte de date => [date exacte (ou républicaine convertie), année déduite]
    $rows = $pdo->query("SELECT e.person_id, e.year, e.date_text, t.gedcom_tag, COALESCE(pl.name,'') AS place, COALESCE(e.place_id,0) AS place_id FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI') ORDER BY t.gedcom_tag IN ('BIRT','DEAT') DESC", PDO::FETCH_ASSOC);
    $K = ['b' => ['by', 'bd', 'btext', 'bplace', 'bplace_id'], 'd' => ['dy', 'dd', 'dtext', 'dplace', 'dplace_id']];
    $isBirth = ['BIRT' => true, 'CHR' => true, 'BAPM' => true];
    foreach ($rows as $e) {
        $id = (int) $e['person_id']; if (!isset($p[$id])) { continue; }
        [$ky, $kd, $kt, $kp, $kpi] = $K[isset($isBirth[$e['gedcom_tag']]) ? 'b' : 'd'];
        $dt = (string) $e['date_text'];
        $year = $e['year'] !== null ? (int) $e['year'] : null;
        if (!isset($iso[$dt])) {
            if (count($iso) > 200000) { $iso = []; }
            // une date du calendrier républicain (« 15 brumaire an II ») : convertie ici si la base ne l'a pas fait
            $x = exact_date($dt); $iso[$dt] = $x ? [$x, null] : (($rep = qm_rep_text_iso($dt)) ? [$rep, (int) substr($rep, 0, 4)] : [null, null]);
        }
        [$isoD, $repY] = $iso[$dt];
        if ($repY !== null) { $year ??= $repY; }
        if ($p[$id][$ky] === null && $year !== null) { $p[$id][$ky] = $year; $p[$id][$kd] = $isoD; $p[$id][$kt] = $str[$dt] ??= $dt; }
        if ($p[$id][$kt] === '' && trim($dt) !== '') { $p[$id][$kt] = $str[$dt] ??= $dt; }
        if ($p[$id][$kp] === '' && $e['place'] !== '') { $pl = (string) $e['place']; $p[$id][$kp] = $str[$pl] ??= $pl; $p[$id][$kpi] = (int) $e['place_id']; }
    }
    unset($rows, $iso, $str);
    return $p;
}
/** les fiches qui comptent pour une question : les personnes (sans les animaux), ou seulement les animaux si la question parle d'animaux */
function qm_humans(PDO $pdo, bool $animals = false): array
{
    return array_filter(qm_people($pdo), static fn($p) => ($p['kind'] === 'animal') === $animals);
}
function qm_name(array $p): string { return trim($p['first'] . ' ' . $p['last']) ?: 'Sans nom'; }
/** âge en années entre deux repères (dates exactes si possible) */
function qm_age(?string $d1, ?int $y1, ?string $d2, ?int $y2): ?float
{
    if ($d1 && $d2) { $a = new DateTime($d1); $b = new DateTime($d2); $diff = $a->diff($b); return ($diff->invert ? -1 : 1) * ($diff->y + $diff->m / 12 + $diff->d / 365); }
    return $y1 !== null && $y2 !== null ? (float) ($y2 - $y1) : null;
}
function qm_years(float $a): string { $y = (int) floor($a); if (function_exists('qi_fr') && !qi_fr()) { return qi_years($y); } return $y . ' an' . ($y > 1 ? 's' : ''); }
/** les couples mariés : partenaires, année et date du mariage, enfants */
function qm_couples(PDO $pdo): array
{
    static $cache = null, $turn = -1;
    if ($cache !== null && $turn === qm_turn()) { return $cache; }
    $cache = null; $turn = qm_turn();
    return $cache = function_exists('calc_cached') ? calc_cached($pdo, 'qm_couples', ['families', 'events', 'event_types', 'family_children'], [], static fn() => qm_couples_raw($pdo)) : qm_couples_raw($pdo);
}
function qm_couples_raw(PDO $pdo): array
{
    $c = [];
    foreach ($pdo->query("SELECT f.id, f.partner1_id, f.partner2_id, (SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id=f.id AND t.gedcom_tag='MARR' LIMIT 1) AS my,
            (SELECT e.date_text FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id=f.id AND t.gedcom_tag='MARR' LIMIT 1) AS md,
            (SELECT e.place_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id=f.id AND t.gedcom_tag='MARR' LIMIT 1) AS mp,
            (SELECT count(*) FROM family_children fc WHERE fc.family_id=f.id) AS kids FROM families f") as $r) {
        $c[(int) $r['id']] = ['a' => (int) $r['partner1_id'], 'b' => (int) $r['partner2_id'], 'my' => $r['my'] !== null ? (int) $r['my'] : null, 'md' => exact_date((string) ($r['md'] ?? '')) ?: qm_rep_text_iso((string) ($r['md'] ?? '')), 'mp' => (int) ($r['mp'] ?? 0), 'kids' => (int) $r['kids']];
    }
    return $c;
}
/** les filtres simples d'une question : sexe, ancêtres, années */
function qm_filters(PDO $pdo, string $t): array
{
    $f = ['gender' => '', 'from' => null, 'to' => null, 'ancestors' => false, 'label' => []];
    if (preg_match('/\b(femmes|filles|aieules|epouses|meres|feminin)\b/', $t)) { $f['gender'] = 'female'; $f['label'][] = i18n_t('femmes'); }
    elseif (preg_match('/\b(hommes|garcons|peres|masculin)\b/', $t)) { $f['gender'] = 'male'; $f['label'][] = i18n_t('hommes'); }
    if (preg_match('/\b(ancetres|aieux|ascendants|ancetre)\b/', $t)) { $f['ancestors'] = true; $f['label'][] = i18n_t('ancêtres'); }
    $roman = ['xv' => 15, 'xvi' => 16, 'xvii' => 17, 'xviii' => 18, 'xix' => 19, 'xx' => 20, 'xxi' => 21];
    if (preg_match('/\bentre (\d{4}) et (\d{4})\b/', $t, $m)) { $f['from'] = (int) $m[1]; $f['to'] = (int) $m[2]; $f['label'][] = i18n_t('entre {a} et {b}', ['a' => $m[1], 'b' => $m[2]]); }
    elseif (preg_match('/\b(?:au|du) (xv|xvi|xvii|xviii|xix|xx|xxi|\d{2})(?:e|eme|ieme)? siecle\b/', $t, $m)) { $n = $roman[$m[1]] ?? (int) $m[1]; $f['from'] = ($n - 1) * 100 + 1; $f['to'] = $n * 100; $f['label'][] = function_exists('qi_century_label') ? qi_century_label($n) : "au {$n}e siècle"; }
    else { if (preg_match('/\bavant (\d{4})\b/', $t, $m)) { $f['to'] = (int) $m[1] - 1; $f['label'][] = i18n_t('avant {y}', ['y' => $m[1]]); } if (preg_match('/\bapres (\d{4})\b/', $t, $m)) { $f['from'] = (int) $m[1] + 1; $f['label'][] = i18n_t('après {y}', ['y' => $m[1]]); } }
    if ($f['ancestors']) { $root = qm_root($pdo); $f['set'] = $root ? h_ancestors($pdo, $root, 40, true) : []; unset($f['set'][$root]); }
    return $f;
}
/**
 * Un lieu dans la question (« à Pernay », « en Bretagne » n'est pas une commune : seuls les lieux de la base comptent) : précédé de à, en, de, dans, sur, près de.
 * Plusieurs communes du même nom qui ont des actes (Pernay en Indre-et-Loire et ailleurs) → ['ask' => [choix]] ; $key (« 12,15 ») : celle choisie.
 * Rend null, ou ['ids' => [lieux], 'label', 'people' => [personnes qui y ont un acte (elles-mêmes ou leur mariage)]].
 */
function qm_place_filter(PDO $pdo, string $t, string $key = ''): ?array
{
    $groups = [];
    $label = static function (array $r): string { $sub = trim((string) ($r['subdivision'] ?: ($r['county'] ?: $r['state']))); return $r['name'] . ($sub !== '' ? " ({$sub})" : '') . (($r['country'] ?? '') !== '' && !preg_match('/^(france|fr)$/i', (string) $r['country']) ? ', ' . $r['country'] : ''); };
    $rows = $pdo->query("SELECT id, name, COALESCE(subdivision,'') AS subdivision, COALESCE(county,'') AS county, COALESCE(state,'') AS state, COALESCE(country,'') AS country FROM places WHERE COALESCE(name,'') <> ''")->fetchAll();
    if ($key !== '') {
        $want = array_flip(array_filter(array_map('intval', explode(',', $key))));
        foreach ($rows as $r) { if (isset($want[(int) $r['id']])) { $groups[$label($r)][] = (int) $r['id']; } }
        if (!$groups) { return null; }
        $ids = array_merge(...array_values($groups)); $lab = array_key_first($groups);
    } else {
        // le nom le plus long qui suit une préposition (« à Saint-Pierre-des-Corps » plutôt que « à Saint »)
        $best = ''; $byName = []; $t = fold_lower($t); $tw = implode(' ', fold_words($t));
        foreach ($rows as $r) { $n = implode(' ', fold_words((string) $r['name'])); if (strlen($n) < 3) { continue; } $byName[$n][] = $r; }
        foreach (array_keys($byName) as $n) {
            $n = (string) $n; // un lieu écrit en chiffres (« 75012 ») : PHP en fait un nombre
            if (strlen($n) <= strlen($best) || strpos($t, " {$n}") === false) { continue; }
            if (preg_match('/(?<![\p{L}\p{N}])(?:a|en|de|du|des|dans|sur|pres de|vers|au)\s+(?:la |le |les |l )?' . preg_quote($n, '/') . '(?![\p{L}\p{N}])/u', $tw)) { $best = $n; }
        }
        if ($best === '') { return null; }
        foreach ($byName[$best] as $r) { $groups[$label($r)][] = (int) $r['id']; }
        // seulement les communes qui ont des actes (des fiches en double d'un même lieu sont réunies par leur nom et leur département)
        if (count($groups) > 1) {
            $count = static function (array $ids) use ($pdo) { $m = implode(',', array_fill(0, count($ids), '?')); $s = $pdo->prepare("SELECT count(*) FROM events WHERE place_id IN ($m)"); $s->execute($ids); return (int) $s->fetchColumn(); };
            $choices = []; foreach ($groups as $lab => $ids) { $n = $count($ids); if ($n > 0) { $choices[] = ['key' => implode(',', $ids), 'label' => $lab, 'n' => $n]; } }
            if (count($choices) > 1) { usort($choices, static fn($a, $b) => $b['n'] <=> $a['n']); return ['ask' => $choices, 'word' => $byName[$best][0]['name']]; }
            if (count($choices) === 1) { $groups = [$choices[0]['label'] => array_map('intval', explode(',', $choices[0]['key']))]; }
        }
        $ids = array_merge(...array_values($groups)); $lab = count($groups) === 1 ? array_key_first($groups) : $byName[$best][0]['name'];
    }
    $m = implode(',', array_fill(0, count($ids), '?')); $people = [];
    $s = $pdo->prepare("SELECT e.person_id, f.partner1_id, f.partner2_id FROM events e LEFT JOIN families f ON f.id=e.family_id WHERE e.place_id IN ($m)"); $s->execute($ids);
    foreach ($s->fetchAll() as $r) { foreach (['person_id', 'partner1_id', 'partner2_id'] as $k) { if ($r[$k]) { $people[(int) $r[$k]] = true; } } }
    return ['ids' => array_flip($ids), 'label' => $lab, 'people' => $people];
}
/** la personne de départ de l'arbre (cochée, sinon la première fiche) */
function qm_root(PDO $pdo): int { return (int) $pdo->query('SELECT id FROM persons ORDER BY is_start DESC, id LIMIT 1')->fetchColumn(); }
function qm_keep(array $f, array $p, ?int $year = null): bool
{
    if ($f['gender'] && $p['gender'] !== $f['gender']) { return false; }
    if ($f['ancestors'] && !isset($f['set'][(int) $p['id']])) { return false; }
    if (isset($f['fam']) && !isset($f['fam'][(int) $p['id']])) { return false; } // mariage et enfants (qf_ids)
    if (!empty($f['place']) && !isset($f['place']['people'][(int) $p['id']])) { return false; }
    $y = $year ?? $p['by'];
    if (($f['from'] !== null || $f['to'] !== null) && $y === null) { return false; }
    if ($f['from'] !== null && $y < $f['from']) { return false; }
    if ($f['to'] !== null && $y > $f['to']) { return false; }
    return true;
}
/** les mots d'un nom ou d'une question, sans accents ni majuscules, coupés aux espaces, traits d'union et apostrophes */
function qm_words(string $s): array { return fold_words($s); }
/** les mots des noms de chaque fiche (prénoms ; noms sans les particules $part), et pour chaque mot les fiches qui le portent */
function qm_name_words(PDO $pdo, array $part): array
{
    $people = []; $idx = []; $wf = []; $wl = [];
    // les mêmes fiches, dans le même ordre et avec les mêmes textes que qm_people()
    foreach ($pdo->query("SELECT id, COALESCE(first_name,'') AS first, COALESCE(last_name,'') AS last FROM persons", PDO::FETCH_ASSOC) as $r) {
        $id = (int) $r['id']; $f = (string) $r['first']; $l = (string) $r['last'];
        $fi = $wf[$f] ??= qm_words($f); $la = $wl[$l] ??= qm_words($l);
        if ($fi && $la) {
            $k = count($people); $people[] = [$id, $fi, array_values(array_diff($la, $part))];
            foreach (array_unique(array_merge($people[$k][1], $people[$k][2])) as $w) { $idx[$w][] = $k; }
        }
    }
    return [$people, $idx];
}
/** les personnes citées dans la question (suites de mots qui forment un prénom + un nom de la base), de gauche à droite */
function qm_find_people(PDO $pdo, string $q): array
{
    // mêmes coupures des deux côtés : espaces, traits d'union et apostrophes (« Marie-Thérèse », « D'ARTOIS »)
    $tok = qm_words($q);
    $part = ['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'van', 'von', 'der'];
    // 🐘 les mots des noms, et pour chaque mot les fiches qui le portent (une fois par requête) : seules ces fiches sont
    // essayées (une fiche qui répond contient forcément chaque mot), au lieu de toutes les fiches à chaque essai
    static $memo = null;
    $key = spl_object_id($pdo) . ':' . qm_turn();
    if ($memo === null || $memo[0] !== $key) {
        // 🐘 seulement les noms (pas toutes les fiches et leurs repères), gardés tant que les fiches ne changent pas
        $memo = [$key, ...(function_exists('calc_cached') ? calc_cached($pdo, 'qm_name_words', ['persons'], [], static fn() => qm_name_words($pdo, $part)) : qm_name_words($pdo, $part))];
    }
    [, $people, $idx] = $memo;
    $found = []; $n = count($tok); $i = 0;
    while ($i < $n) {
        $best = null;
        for ($j = min($n - 1, $i + 6); $j > $i; $j--) {
            $words = array_values(array_diff(array_slice($tok, $i, $j - $i + 1), $part));
            if (count($words) < 2) { continue; }
            $cand = null;
            foreach (array_unique($words) as $w) { $l = $idx[$w] ?? []; if ($cand === null || count($l) < count($cand)) { $cand = $l; } }
            $hits = [];
            foreach ($cand ?? [] as $k) { $p = $people[$k]; if (!array_diff($words, array_merge($p[1], $p[2])) && array_intersect($words, $p[1]) && array_intersect($words, $p[2])) { $hits[] = $p; } }
            if ($hits) { usort($hits, static fn($a, $b) => count($a[1]) + count($a[2]) <=> count($b[1]) + count($b[2]) ?: $a[0] <=> $b[0]); $best = [$hits[0][0], $j]; break; }
        }
        if ($best) { $found[] = $best[0]; $i = $best[1] + 1; } else { $i++; }
    }
    return array_values(array_unique($found));
}

/* ─── le lien de parenté entre deux personnes ─── */
function qm_parents(PDO $pdo, int $id): array
{
    static $map = null;
    // de sang ou d'adoption seulement (pas le beau-parent « step », ni la famille d'accueil « foster ») : liens de parenté, cousins
    if ($map === null) { $map = []; foreach ($pdo->query('SELECT fc.child_id, f.partner1_id, f.partner2_id, fc.relation_to_partner1 AS r1, fc.relation_to_partner2 AS r2 FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) { foreach ([[$r['partner1_id'], $r['r1']], [$r['partner2_id'], $r['r2']]] as [$x, $rel]) { if ($x && !in_array((string) $rel, ['step', 'foster'], true)) { $map[(int) $r['child_id']][] = (int) $x; } } } }
    return $map[$id] ?? [];
}
function qm_ancestors(PDO $pdo, int $id, int $max = 30): array
{
    $out = [$id => 0]; $queue = [[$id, 0]];
    while ($queue) { [$x, $d] = array_shift($queue); if ($d >= $max) { continue; } foreach (qm_parents($pdo, $x) as $p) { if (!isset($out[$p])) { $out[$p] = $d + 1; $queue[] = [$p, $d + 1]; } } }
    return $out;
}
/** le nom français d'un lien de sang : a = générations de X à l'ancêtre commun, b = de Y à l'ancêtre commun */
function qm_kin_label(int $a, int $b, string $gx, bool $half): string
{
    if ($gx === 'male' || $gx === 'female') { return qm_kin_label_g($a, $b, $gx, $half); }
    // sexe inconnu : les deux mots (« l’oncle ou la tante »)
    $m = qm_kin_label_g($a, $b, 'male', $half); $w = qm_kin_label_g($a, $b, 'female', $half);
    return $m === $w ? $m : "{$m} ou {$w}";
}
function qm_kin_label_g(int $a, int $b, string $gx, bool $half): string
{
    $f = $gx === 'female'; $e = $f ? 'e' : '';
    $great = static fn(int $n, string $base) => str_repeat('arrière-', max(0, $n)) . $base;
    if ($a === 0) { return $b === 1 ? ($f ? 'la mère' : 'le père') : qm_art($great($b - 2, $f ? 'grand-mère' : 'grand-père'), $f); }
    if ($b === 0) { return $a === 1 ? ($f ? 'la fille' : 'le fils') : qm_art($great($a - 2, $f ? 'petite-fille' : 'petit-fils'), $f); }
    $demi = $half ? 'demi-' : '';
    if ($a === 1 && $b === 1) { return $f ? "la {$demi}sœur" : "le {$demi}frère"; }
    if ($a === 1) { return qm_art($demi . ($b === 2 ? ($f ? 'tante' : 'oncle') : $great($b - 3, $f ? 'grand-tante' : 'grand-oncle')), $f); }
    if ($b === 1) { return qm_art($demi . ($a === 2 ? ($f ? 'nièce' : 'neveu') : $great($a - 3, $f ? 'petite-nièce' : 'petit-neveu')), $f); }
    $deg = min($a, $b) - 1; $cous = $f ? 'cousine' : 'cousin';
    $name = match ($deg) { 1 => "{$cous} germain{$e}", 2 => "{$cous} issu{$e} de germains", 3 => "{$cous} issu{$e} d’issus de germains", default => "{$cous} au " . ($deg + 1) . 'e degré' };
    if ($a === $b) { return ($f ? 'la ' : 'le ') . $demi . $name; }
    if ($deg === 1 && abs($a - $b) === 1) { return $a > $b ? ($f ? 'la nièce à la mode de Bretagne (fille d’un cousin germain)' : 'le neveu à la mode de Bretagne (fils d’un cousin germain)') : ($f ? 'la tante à la mode de Bretagne (cousine germaine d’un parent)' : 'l’oncle à la mode de Bretagne (cousin germain d’un parent)'); }
    return ($f ? 'la ' : 'le ') . $demi . $name . ' avec ' . abs($a - $b) . ' génération' . (abs($a - $b) > 1 ? 's' : '') . ' d’écart';
}
function qm_kinship(PDO $pdo, int $x, int $y): ?array
{
    $ax = qm_ancestors($pdo, $x); $ay = qm_ancestors($pdo, $y); $best = null;
    foreach ($ax as $anc => $a) { if (isset($ay[$anc])) { $s = $a + $ay[$anc]; if (!$best || $s < $best['sum']) { $best = ['anc' => $anc, 'a' => $a, 'b' => $ay[$anc], 'sum' => $s]; } } }
    if (!$best) { return null; }
    $commons = array_keys(array_filter($ax, static fn($a, $anc) => isset($ay[$anc]) && $a === $best['a'] && $ay[$anc] === $best['b'], ARRAY_FILTER_USE_BOTH));
    // « demi » seulement si l'ancêtre commun a un conjoint connu qui n'est pas, lui, ancêtre des deux (un conjoint absent de l'arbre ne prouve rien)
    $half = false;
    if (count($commons) === 1 && $best['a'] > 0 && $best['b'] > 0) {
        foreach (qm_couples($pdo) as $c) { if ($c['a'] === $commons[0] || $c['b'] === $commons[0]) { $sp = $c['a'] === $commons[0] ? $c['b'] : $c['a']; if ($sp && !(isset($ax[$sp]) && isset($ay[$sp]))) { $half = true; break; } } }
    }
    return $best + ['commons' => $commons, 'half' => $half];
}

function qm_children_map(PDO $pdo): array
{
    static $map = null;
    if ($map === null) { $map = []; foreach ($pdo->query('SELECT fc.child_id, f.partner1_id, f.partner2_id, fc.relation_to_partner1 AS r1, fc.relation_to_partner2 AS r2 FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) { foreach ([[$r['partner1_id'], $r['r1']], [$r['partner2_id'], $r['r2']]] as [$x, $rel]) { if ($x && !in_array((string) $rel, ['step', 'foster'], true)) { $map[(int) $x][(int) $r['child_id']] = true; } } } }
    return $map;
}
/** les cousins d'une personne : id => degré (1 = germain, 2 = issu de germains…), d'après l'ancêtre commun le plus proche */
function qm_cousins(PDO $pdo, int $x, int $maxDeg = 4): array
{
    $ax = qm_ancestors($pdo, $x, $maxDeg + 1); $kids = qm_children_map($pdo); $out = []; $seen = [];
    foreach ($ax as $anc => $a) {
        if ($a < 2) { continue; }
        $level = [$anc => true];
        for ($g = 0; $g < $a && $level; $g++) { $next = []; foreach ($level as $id => $_) { foreach ($kids[$id] ?? [] as $c => $_2) { $next[$c] = true; } } $level = $next; }
        foreach ($level as $y => $_) {
            if ($y === $x || isset($seen[$y]) || isset($ax[$y])) { continue; }
            $seen[$y] = true;
            $k = qm_kinship($pdo, $x, $y);
            if ($k && $k['a'] === $k['b'] && $k['a'] >= 2) { $out[$y] = $k['a'] - 1; }
        }
    }
    return $out;
}
/**
 * La personne dont parle la question : un prénom + un nom de la base, sinon un prénom seul s'il n'y en a qu'un
 * (« les frères de Louis »). Rend ['id' => …], ou ['ask' => [ids], 'word' => …] s'il faut demander laquelle, ou [].
 */
function qm_pick_person(PDO $pdo, string $q, int $chosen = 0): array
{
    $ids = qm_find_people($pdo, $q);
    if ($ids) { return ['id' => $ids[0]]; }
    $m = function_exists('question_first_name_scan') ? question_first_name_scan($pdo, $q) : null;
    if (!$m) { return []; }
    if (count($m['ids']) === 1) { return ['id' => $m['ids'][0]]; }
    if ($chosen && in_array($chosen, $m['ids'], true)) { return ['id' => $chosen]; }
    return ['ask' => $m['ids'], 'word' => $m['word']];
}
/** plusieurs fiches ont ce prénom : on les montre pour choisir (« Répondre pour celle-ci ») */
function qm_ask_which(PDO $pdo, array $who, string $what): array
{
    $hom = array_map(static fn($id) => ['id' => (int) $id, 'name' => question_person_name($pdo, (int) $id), 'life' => person_life_years($pdo, (int) $id), 'chosen' => false], $who['ask']);
    return qm_answer([i18n_t('{what} de « {name} »', ['what' => i18n_t($what), 'name' => $who['word']]), 'plusieurs fiches'], i18n_t('Plusieurs fiches ont le prénom « {word} » : laquelle ? Choisis-la ci-dessus (« Répondre pour celle-ci »), ou écris aussi le nom de famille.', ['word' => $who['word']]),
        ['homonyms' => $hom, 'facts' => [['Prénom', $who['word']], [i18n_t('Fiches', [], 'records'), (string) count($hom)]]]);
}

function qm_answer(array $understood, string $answer, array $extra = []): array
{
    // 🌐 l'app dans une autre langue : les libellés connus traduits (en français, i18n_t rend le texte tel quel)
    if (function_exists('i18n_t')) {
        $understood = array_map(static fn($x) => is_string($x) ? i18n_t($x, [], 'question') : $x, $understood); $answer = i18n_t($answer, [], 'question');
        if (isset($extra['facts'])) { $extra['facts'] = array_map(static fn($f) => is_array($f) && isset($f[0]) && is_string($f[0]) ? [i18n_t($f[0], [], 'question')] + $f : $f, $extra['facts']); }
    }
    return array_merge(['understood' => $understood, 'answer' => $answer, 'criteria' => null, 'homonyms' => [], 'count' => count($extra['ids'] ?? []), 'people' => [], 'rows' => [], 'facts' => []], $extra);
}
/** une liste classée : [id(s), libellé, valeur] → lignes pour l'affichage */
function qm_rows(array $list, int $limit = 15): array
{
    return array_map(static fn($r) => ['ids' => array_values((array) $r[0]), 'label' => $r[1], 'value' => $r[2]], array_slice($list, 0, $limit));
}

function question_special(PDO $pdo, string $question, int $personId = 0, string $placeKey = ''): ?array
{
    $q = trim(preg_replace('/\s+/u', ' ', $question));
    if (mb_strlen($q) > 300) { $q = mb_substr($q, 0, 300); } // une question, pas un texte : le calcul reste rapide
    $t = ' ' . strtolower(ascii_fold($q)) . ' ';
    // mariage et enfants (« sans enfant », « jamais mariées », « mariées avant 20 ans », « remariées », lib/question_famille.php) :
    // retirés de la question, puis appliqués comme filtre aux calculs (moyennes, records, âges…) ; « mariées » seul reste dans la question
    $famC = [];
    if (function_exists('qf_extract')) { $fx = qf_extract($q, false); if ($fx['crit']) { $famC = $fx['crit']; $q = $fx['q']; $t = ' ' . strtolower(ascii_fold($q)) . ' '; } }
    $animals = qm_about_animals($t);
    // les statistiques portent sur les personnes ; les animaux seulement si la question parle d'animaux
    $people = null; $P = static function () use ($pdo, &$people, $animals) { return $people ??= qm_humans($pdo, $animals); };
    $all = qm_people($pdo);
    $now = (int) date_ici('Y');
    $spouseWord = static fn(array $p) => $p['gender'] === 'female' ? 'l’épouse' : ($p['gender'] === 'male' ? 'l’époux' : 'l’époux ou l’épouse');

    // ── lien de parenté entre deux personnes
    if (preg_match('/\b(lien|parente|apparente|apparentes|relie|relies|cousins?|cousines?|qu.est .* pour|quel rapport)\b/', $t)) {
        $ids = qm_find_people($pdo, $q);
        if (count($ids) >= 2) {
            [$x, $y] = $ids; $pp = $all; $nx = qm_name($pp[$x]); $ny = qm_name($pp[$y]);
            $k = qm_kinship($pdo, $x, $y);
            if (!$k) { // par alliance : X est le conjoint d'un parent de sang de Y, ou Y le conjoint d'un parent de sang de X, ou les deux
                $couples = qm_couples($pdo); $sps = static function (int $id) use ($couples) { $o = []; foreach ($couples as $c) { if ($c['a'] === $id && $c['b']) { $o[] = $c['b']; } elseif ($c['b'] === $id && $c['a']) { $o[] = $c['a']; } } return array_values(array_unique($o)); };
                $u = ['lien de parenté', i18n_t('{a} et {b}', ['a' => $nx, 'b' => $ny])]; $tr = function_exists('qi_fr') && !qi_fr();
                foreach ($sps($x) as $other) { // X est l'époux / l'épouse de quelqu'un de la famille de Y
                    if ($other === $y) { return qm_answer($u, $tr ? i18n_t('{x} est le conjoint de {y}.', ['x' => $nx, 'y' => $ny]) : "{$nx} est " . $spouseWord($pp[$x]) . ' ' . qm_de($ny) . '.', ['ids' => [$x, $y]]); }
                    if ($k2 = qm_kinship($pdo, $other, $y)) { $lab = qm_kin_label($k2['a'], $k2['b'], $pp[$other]['gender'] ?? '', $k2['half']); if ($tr) { return qm_answer($u, i18n_t('Par alliance : {x} est le conjoint de {o}, qui est {kin} de {y}.', ['x' => $nx, 'o' => qm_name($pp[$other]), 'kin' => qi_kin_label($k2['a'], $k2['b'], $pp[$other]['gender'] ?? '', $k2['half']), 'y' => $ny]), ['ids' => [$x, $y, $other]]); } return qm_answer($u, "Par alliance : {$nx} est " . $spouseWord($pp[$x]) . ' ' . qm_de(qm_name($pp[$other])) . ", qui est {$lab} " . qm_de($ny) . '.', ['ids' => [$x, $y, $other]]); }
                }
                foreach ($sps($y) as $other) { // Y est l'époux / l'épouse de quelqu'un de la famille de X
                    if ($k2 = qm_kinship($pdo, $x, $other)) { $lab = qm_kin_label($k2['a'], $k2['b'], $pp[$x]['gender'] ?? '', $k2['half']); if ($tr) { return qm_answer($u, i18n_t('Par alliance : {x} est {kin} de {o}, conjoint de {y}.', ['x' => $nx, 'o' => qm_name($pp[$other]), 'kin' => qi_kin_label($k2['a'], $k2['b'], $pp[$x]['gender'] ?? '', $k2['half']), 'y' => $ny]), ['ids' => [$x, $y, $other]]); } return qm_answer($u, "Par alliance : {$nx} est {$lab} " . qm_de(qm_name($pp[$other])) . ', ' . $spouseWord($pp[$other]) . ' ' . qm_de($ny) . '.', ['ids' => [$x, $y, $other]]); }
                }
                foreach ($sps($x) as $ox) { foreach ($sps($y) as $oy) { // les deux sont entrés dans la famille par mariage
                    if ($ox !== $oy && ($k2 = qm_kinship($pdo, $ox, $oy))) { $lab = qm_kin_label($k2['a'], $k2['b'], $pp[$ox]['gender'] ?? '', $k2['half']); if ($tr) { return qm_answer($u, i18n_t('Par alliance : {x} est le conjoint de {ox}, qui est {kin} de {oy}, conjoint de {y}.', ['x' => $nx, 'ox' => qm_name($pp[$ox]), 'kin' => qi_kin_label($k2['a'], $k2['b'], $pp[$ox]['gender'] ?? '', $k2['half']), 'oy' => qm_name($pp[$oy]), 'y' => $ny]), ['ids' => [$x, $y, $ox, $oy]]); } return qm_answer($u, "Par alliance : {$nx} est " . $spouseWord($pp[$x]) . ' ' . qm_de(qm_name($pp[$ox])) . ", qui est {$lab} " . qm_de(qm_name($pp[$oy])) . ', ' . $spouseWord($pp[$oy]) . ' ' . qm_de($ny) . '.', ['ids' => [$x, $y, $ox, $oy]]); }
                } }
                return qm_answer($u, i18n_t('Aucun ancêtre commun connu dans l’arbre entre {x} et {y}.', ['x' => $nx, 'y' => $ny]));
            }
            $label = qm_kin_label($k['a'], $k['b'], $pp[$x]['gender'] ?? '', $k['half']);
            $anc = array_map(static fn($i) => qm_name($pp[$i]), array_slice($k['commons'], 0, 2));
            $anc = count($anc) === 2 && !qi_fr() ? i18n_t('{a} et {b}', ['a' => $anc[0], 'b' => $anc[1]]) : implode(' et ', $anc); // 🌐
            $civil = $k['a'] + $k['b'];
            if (function_exists('qi_fr') && !qi_fr()) { // 🌐 le lien dans la langue de l'app
                $kin = qi_kin_label($k['a'], $k['b'], $pp[$x]['gender'] ?? '', $k['half']);
                $facts = [['Lien', i18n_t('{kin} de {y}', ['kin' => qm_ucfirst($kin), 'y' => $ny])], ['Ancêtre(s) commun(s)', $anc], ['Générations', "{$nx} : {$k['a']} · {$ny} : {$k['b']}"], ['Degré (droit civil)', i18n_t('{n}e degré', ['n' => $civil])]];
                return qm_answer(['lien de parenté', i18n_t('{a} et {b}', ['a' => $nx, 'b' => $ny])], ($k['a'] === 0 && $k['b'] === 0) ? 'C’est la même personne.' : i18n_t('{x} est {kin} de {y}.', ['x' => $nx, 'kin' => $kin, 'y' => $ny]) . ($anc && $k['a'] && $k['b'] ? ' ' . i18n_t('Ancêtre(s) commun(s) : {anc}.', ['anc' => $anc]) : ''), ['facts' => $facts, 'ids' => [$x, $y]]);
            }
            $facts = [['Lien', qm_ucfirst($label) . ' ' . qm_de($ny)], ['Ancêtre(s) commun(s)', $anc], ['Générations', "{$nx} : {$k['a']} · {$ny} : {$k['b']}"], ['Degré (droit civil)', $civil . 'e degré']];
            return qm_answer(['lien de parenté', "{$nx} et {$ny}"], ($k['a'] === 0 && $k['b'] === 0) ? 'C’est la même personne.' : "{$nx} est {$label} " . qm_de($ny) . '.' . ($anc && $k['a'] && $k['b'] ? " Ancêtre(s) commun(s) : {$anc}." : ''), ['facts' => $facts, 'ids' => [$x, $y]]);
        }
        // ── les cousins d'une personne (« les cousins germains de Louis MARTIN », « combien de cousines a Louise »)
        if (count($ids) <= 1 && preg_match('/\b(cousins?|cousines?)\b/', $t, $cm)) {
            $who = qm_pick_person($pdo, $q, $personId);
            if (!empty($who['ask'])) { return qm_ask_which($pdo, $who, 'cousins'); }
            if (!empty($who['id'])) {
                $id = $who['id']; $n = qm_name($all[$id]);
                $only = preg_match('/\bissue?s? d.issus de germains\b/', $t) ? 3 : (preg_match('/\bissue?s? de germains\b/', $t) ? 2 : (preg_match('/\bgermaine?s?\b/', $t) ? 1 : 0));
                $fem = str_starts_with($cm[1], 'cousine');
                $list = array_filter(qm_cousins($pdo, $id, max(4, $only)), static fn($d, $c) => (!$only || $d === $only) && (!$fem || ($all[$c]['gender'] ?? '') === 'female') && ($all[$c]['kind'] ?? 'human') !== 'animal', ARRAY_FILTER_USE_BOTH);
                asort($list);
                // « germain », « germaines », « issue de germains »… (accord avec le nombre et le sexe)
                $degName = static function (int $d, int $n, bool $f) { $e = $f ? 'e' : ''; $s = $n > 1 ? 's' : ''; return match ($d) { 1 => "germain{$e}{$s}", 2 => "issu{$e}{$s} de germains", 3 => "issu{$e}{$s} d’issus de germains", default => 'au ' . ($d + 1) . 'e degré' }; };
                $byDeg = array_count_values($list); ksort($byDeg);
                $allF = $list && !array_filter(array_keys($list), static fn($c) => ($all[$c]['gender'] ?? '') !== 'female');
                $anyF = (bool) array_filter(array_keys($list), static fn($c) => ($all[$c]['gender'] ?? '') === 'female');
                $word = $allF ? ['cousine', 'cousines'] : ($anyF ? ['cousin', 'cousins et cousines'] : ['cousin', 'cousins']);
                $what = $only ? ($fem ? 'cousines ' : 'cousins ') . $degName($only, 2, $fem) : ($fem ? 'cousines' : 'cousins');
                $rows = []; foreach ($list as $c => $d) { $cf = ($all[$c]['gender'] ?? '') === 'female'; $rows[] = [$c, qm_name($all[$c]), ($cf ? 'cousine ' : 'cousin ') . $degName($d, 1, $cf)]; }
                $ans = $list ? "{$n} : " . qm_n(count($list), $word[0], $word[1]) . (count($byDeg) === 1 ? ' ' . $degName((int) array_key_first($byDeg), count($list), $allF) : ' (' . implode(', ', array_map(static fn($d, $c) => $c . ' ' . $degName($d, $c, $allF), array_keys($byDeg), $byDeg)) . ')') . '.'
                    : ($fem ? 'Aucune cousine' : 'Aucun cousin') . ($only ? ' ' . $degName($only, 1, $fem) : '') . ' connu' . ($fem ? 'e' : '') . ' dans l’arbre pour ' . $n . '.';
                if (function_exists('qi_fr') && !qi_fr()) { // 🌐
                    $rows = []; foreach ($list as $c => $d) { $rows[] = [$c, qm_name($all[$c]), qi_kin_label($d + 1, $d + 1, (string) ($all[$c]['gender'] ?? ''), false)]; }
                    $ans = $list ? i18n_t('{name} : {n} cousin(s).', ['name' => $n, 'n' => count($list)]) : i18n_t('Aucun cousin connu dans l’arbre pour {name}.', ['name' => $n]);
                    return qm_answer([i18n_t('cousins de {name}', ['name' => $n])], $ans, ['ids' => array_keys($list), 'rows' => qm_rows($rows, 50)]);
                }
                return qm_answer([$what . ' ' . qm_de($n)], $ans, ['ids' => array_keys($list), 'rows' => qm_rows($rows, 50)]);
            }
        }
    }

    // ── les faits d'une personne : quand / où est-il né, mort, marié ; quel âge…
    if (preg_match('/\b(quand|en quelle annee|quelle date|quelle est la date|date de (?:naissance|deces|mariage)|ou|quel age|a quel age|combien de temps)\b/', $t) && preg_match('/\b(nee?|naissance|mort|morte|decede|decedee|deces|marie|mariee|mariage|age|aurait|vecu)\b/', $t)) {
        $ids = qm_find_people($pdo, $q);
        if (count($ids) === 1) {
            $id = $ids[0]; $p = $all[$id]; $n = qm_name($p); $facts = [];
            // la question sans le nom de la personne (« Marie-Thérèse » n'est pas « mariée »)
            // le nom est retiré une fois, pas plus : dans « quand s'est marié Marie Le Gall », « marié » (sans accent, « marie ») doit rester
            $left = qm_words($q); foreach (qm_words($p['first'] . ' ' . $p['last']) as $w) { if (($k = array_search($w, $left, true)) !== false) { unset($left[$k]); } }
            $tk = ' ' . implode(' ', $left) . ' ';
            $when = static fn(?string $d, ?int $y) => $d ? (new DateTime($d))->format('j') . ' ' . QM_MONTHS[(int) substr($d, 5, 2)] . ' ' . substr($d, 0, 4) : ($y ? "en {$y}" : '');
            $wd = static fn(?string $d) => $d ? 'le ' : '';
            $marr = array_values(array_filter(qm_couples($pdo), static fn($c) => $c['a'] === $id || $c['b'] === $id));
            if (function_exists('qi_fr') && !qi_fr()) { return qi_person_facts($pdo, $p, $marr, $all, $t, $tk); } // 🌐 la réponse dans la langue de l'app
            if ($p['by']) { $facts[] = ['Naissance', trim($when($p['bd'], $p['by']) . ($p['bplace'] ? ' à ' . $p['bplace'] : ''))]; }
            if ($p['dy']) { $facts[] = ['Décès', trim($when($p['dd'], $p['dy']) . ($p['dplace'] ? ' à ' . $p['dplace'] : ''))]; }
            foreach ($marr as $c) { $sp = $c['a'] === $id ? $c['b'] : $c['a']; if ($c['my']) { $age = qm_age($p['bd'], $p['by'], $c['md'], $c['my']); $facts[] = ['Mariage', trim($when($c['md'], $c['my']) . ($sp && isset($all[$sp]) ? ' avec ' . qm_name($all[$sp]) : '') . ($age !== null ? ' — à ' . qm_years($age) : ''))]; } }
            $deathAge = $p['by'] && $p['dy'] ? (float) qm_age($p['bd'], $p['by'], $p['dd'], $p['dy']) : null;
            $bad = $deathAge !== null && $deathAge < 0 ? "Attention, dates incohérentes : le décès ({$p['dy']}) est daté avant la naissance ({$p['by']}). Vérifie la fiche " . i18n_fr_de($n) . "." : '';
            if ($deathAge !== null) { $facts[] = ['Âge au décès', $bad ? '⚠️ décès avant la naissance' : qm_years($deathAge)]; }
            if (preg_match('/\b(aurait|aujourd.hui)\b/', $t) && $p['by']) { $age = qm_age($p['bd'], $p['by'], date_ici('Y-m-d'), $now); return qm_answer(['âge aujourd’hui', $n], "{$n} aurait " . qm_years((float) $age) . ' aujourd’hui' . ($p['dy'] ? " (décédé" . ($p['gender'] === 'female' ? 'e' : '') . " en {$p['dy']})" : '') . '.', ['facts' => $facts, 'ids' => [$id]]); }
            if (preg_match('/\bage\b/', $t) && preg_match('/\b(mariage|marie|mariee)\b/', $tk) && $marr && $marr[0]['my'] && $p['by']) { $age = qm_age($p['bd'], $p['by'], $marr[0]['md'], $marr[0]['my']); return qm_answer(['âge au mariage', $n], "{$n} avait " . qm_years((float) $age) . " à son mariage ({$marr[0]['my']}).", ['facts' => $facts, 'ids' => [$id]]); }
            // « quel âge avait Louis en 1940 ? » : son âge cette année-là, pas son âge au décès
            if (preg_match('/\bage\b/', $t) && preg_match('/\ben (?:l an )?(1\d{3}|20\d{2})\b/', $tk, $m) && $p['by'] && (int) $m[1] > $p['by'] && (!$p['dy'] || (int) $m[1] < $p['dy'])) { return qm_answer(["âge en {$m[1]}", $n], "{$n} a eu " . qm_years((float) ((int) $m[1] - $p['by'])) . " en {$m[1]}.", ['facts' => $facts, 'ids' => [$id]]); }
            if (preg_match('/\b(age|vecu|combien de temps)\b/', $t) && $bad) { return qm_answer(['âge au décès', $n], $bad, ['facts' => $facts, 'ids' => [$id]]); }
            if (preg_match('/\b(age|vecu|combien de temps)\b/', $t) && $p['by'] && $p['dy']) { return qm_answer(['âge au décès', $n], "{$n} est mort" . ($p['gender'] === 'female' ? 'e' : '') . ' à ' . qm_years((float) qm_age($p['bd'], $p['by'], $p['dd'], $p['dy'])) . '.', ['facts' => $facts, 'ids' => [$id]]); }
            $kind = preg_match('/\b(mort|morte|decede|decedee|deces)\b/', $tk) ? 'd' : (preg_match('/\b(marie|mariee|mariage)\b/', $tk) ? 'm' : 'b');
            $where = preg_match('/\bou\b/', $t);
            if ($kind === 'm') { $c = $marr[0] ?? null; $ans = $c && $c['my'] ? "{$n} s’est marié" . ($p['gender'] === 'female' ? 'e' : '') . ' ' . $wd($c['md']) . $when($c['md'], $c['my']) . '.' : "Pas de mariage daté pour {$n}."; }
            else { $y = $p[$kind . 'y']; $pl = $p[$kind . 'place']; $verb = $kind === 'b' ? 'né' : 'mort'; $e = $p['gender'] === 'female' ? 'e' : '';
                $ans = $where ? ($pl ? "{$n} est {$verb}{$e} à {$pl}" . ($y ? ' (' . $when($p[$kind . 'd'], $y) . ')' : '') . '.' : "Le lieu n’est pas connu pour {$n}.") : ($y ? "{$n} est {$verb}{$e} " . $wd($p[$kind . 'd']) . $when($p[$kind . 'd'], $y) . ($pl ? " à {$pl}" : '') . '.' : "La date n’est pas connue pour {$n}."); }
            return qm_answer([$n], $ans, ['facts' => $facts, 'ids' => [$id]]);
        }
    }

    $f = qm_filters($pdo, $t); $fl = $f['label'];
    if ($famC) { $f['fam'] = qf_ids($pdo, $famC); array_push($fl, ...qf_labels($famC, $f['gender'])); }
    // un lieu (« à Pernay ») : plusieurs communes de ce nom ont des actes → on demande laquelle
    $plf = qm_place_filter($pdo, $t, $placeKey);
    if ($plf && isset($plf['ask']) && preg_match('/\b(moyen|moyenne|en moyenne|esperance de vie|age median|combien|plus (frequent|frequente|courant|courante|repandu|ancien|ancienne|vieux|vieille|jeune|age|agee)|les plus|le plus|la plus|palmares|classement|top|repartition)\b/', $t)) {
        return qm_answer(['lieu', '« ' . $plf['word'] . ' »', 'plusieurs villes'], i18n_t('Plusieurs villes de ta base s’appellent « {w} » : laquelle ? Choisis-la ci-dessous.', ['w' => $plf['word']]), ['place_choices' => $plf['ask']]);
    }
    if ($plf && !isset($plf['ask'])) { $f['place'] = $plf; $fl[] = i18n_t('à {place}', ['place' => $plf['label']]); }
    $kept = static fn() => array_filter($P(), static fn($p) => qm_keep($f, $p));

    // ── époques : vivants en telle année, ceux qui avaient tel âge, ceux qui ont connu un événement
    $era = null;
    foreach (QM_ERAS as $re => $v) { if (preg_match('/\b(' . $re . ')\b/', $t)) { $era = $v; break; } }
    if (preg_match('/\b(?:avai(?:t|ent)|a) (\d{1,3}) ans en (\d{4})\b/', $t, $m)) {
        $y = (int) $m[2] - (int) $m[1]; $ids = array_keys(array_filter($P(), static fn($p) => $p['by'] !== null && abs($p['by'] - $y) <= 1 && ($p['dy'] === null || $p['dy'] >= (int) $m[2]) && qm_keep(['from' => null, 'to' => null] + $f, $p)));
        return qm_answer(array_merge([i18n_t('{a} ans en {y}', ['a' => $m[1], 'y' => $m[2]])], $fl), i18n_t('{n} personne(s) avaient environ {a} ans en {y} (nées vers {b}).', ['n' => count($ids), 'a' => $m[1], 'y' => $m[2], 'b' => $y]), ['ids' => $ids]);
    }
    if ($era || preg_match('/\b(vivants?|vivantes?|en vie|vivait|vivaient|connu|connue|connus|vecu)\b.*\ben (\d{4})\b/', $t, $m2)) {
        [$a, $b, $lab, $war] = $era ?: [(int) $m2[2], (int) $m2[2], 'en ' . $m2[2], false];
        $title = $era ? i18n_t('vivants pendant {x}', ['x' => i18n_t($lab)]) : i18n_t('vivants en {y}', ['y' => $m2[2]]);
        $alive = array_filter($P(), static function ($p) use ($f, $a, $b) {
            if (!qm_keep(['from' => null, 'to' => null] + $f, $p) || $p['by'] === null || $p['by'] > $b) { return false; }
            if ($p['dy'] !== null) { return $p['dy'] >= $a; }
            return $p['living'] === 'living' || $p['by'] > $b - 95; // sans décès connu : vivant si moins de 95 ans
        });
        $ids = array_keys($alive); $extra = '';
        if ($war) { $sold = array_filter($alive, static fn($p) => $p['gender'] === 'male' && $p['by'] !== null && $b - $p['by'] >= 18 && $a - $p['by'] <= 45); $extra = ' ' . i18n_t('Dont {n} homme(s) en âge d’être mobilisés (18 à 45 ans) : à chercher dans les registres matricules et Mémoire des hommes.', ['n' => count($sold)]); $ids = array_merge(array_keys($sold), array_diff($ids, array_keys($sold))); }
        return qm_answer(array_merge([$title], $fl), ($era ? i18n_t('{n} personne(s) ont vécu {x}.', ['n' => count($ids), 'x' => i18n_t($lab)]) : i18n_t('{n} personne(s) ont vécu en {y}.', ['n' => count($ids), 'y' => $m2[2]])) . $extra, ['ids' => $ids]);
    }

    // ── combien de personnes dans la base (les animaux à part)
    if (preg_match('/^ ?combien (?:de |d.)(personnes|fiches|individus|gens|animaux)(?: (?:y a-t-il|y a t il|il y a|en tout|au total|dans (?:l.arbre|la base|ma genealogie|ma base)))* ?\?? ?$/', $t)) {
        $h = count(qm_humans($pdo)); $an = count(qm_humans($pdo, true));
        if (function_exists('qi_fr') && !qi_fr()) { // 🌐
            if ($animals) { return qm_answer(['animaux'], $an ? i18n_t('{n} animal(aux) dans la base.', ['n' => $an]) : 'Aucun animal dans la base.', ['ids' => array_keys(qm_humans($pdo, true))]); }
            return qm_answer(['personnes dans la base'], i18n_t('{n} personne(s) dans la base.', ['n' => $h]) . ($an ? ' ' . i18n_t('(sans compter {n} animal(aux))', ['n' => $an]) : ''));
        }
        if ($animals) { return qm_answer(['animaux'], $an ? qm_n($an, 'animal', 'animaux') . ' dans la base.' : 'Aucun animal dans la base.', ['ids' => array_keys(qm_humans($pdo, true))]); }
        return qm_answer(['personnes dans la base'], qm_n($h, 'personne', 'personnes') . ' dans la base' . ($an ? ' (sans compter ' . qm_n($an, 'animal', 'animaux') . ')' : '') . '.');
    }

    // ── dates précises : « né le 7 mai 1950 », « mort le 08/12/1960 », « né le 15 brumaire an II », « né un 15 brumaire », « né en l'an II »
    $evt = preg_match('/\b(morte?s?|decede(?:e|s|es)?|deces|mourut|moururent)\b/', $t) ? 'd' : (preg_match('/\b(nee?s?|naissances?|naquit|naquirent|baptise(?:e|s|es)?|baptemes?)\b/', $t) ? 'b' : (preg_match('/\b(mariee?s?|mariages?|s.est marie|se sont maries)\b/', $t) ? 'm' : ''));
    if ($evt !== '') {
        $verb = ['b' => ['né', 'née', 'nés', 'nées'], 'd' => ['mort', 'morte', 'morts', 'mortes'], 'm' => ['marié', 'mariée', 'mariés', 'mariées']][$evt];
        $evLab = ['b' => 'naissance', 'd' => 'décès', 'm' => 'mariage'][$evt];
        // les dates de l'événement demandé : [id, date exacte ou null, année ou null]
        $dated = static function () use ($evt, $pdo, $kept, $P) {
            $o = [];
            if ($evt === 'm') { $pp = $P(); foreach (qm_couples($pdo) as $c) { foreach ([$c['a'], $c['b']] as $x) { if ($x && isset($pp[$x])) { $o[] = [$x, $c['md'], $c['my']]; } } } return $o; }
            foreach ($kept() as $id => $p) { $o[] = [$id, $p[$evt . 'd'], $p[$evt . 'y']]; }
            return $o;
        };
        $say = static function (array $ids, string $when) use ($verb, $evLab) { // « personne » est féminin : « 2 personnes sont nées »
            $n = count(array_unique($ids));
            if (function_exists('qi_fr') && !qi_fr()) { return i18n_t('{n} personne(s) — {what} {when}.', ['n' => $n, 'what' => i18n_t($evLab), 'when' => $when]); } // 🌐
            if (!$n) { return "Aucune personne n’est {$verb[1]} {$when} dans l’arbre."; }
            return $n === 1 ? "1 personne est {$verb[1]} {$when}." : "{$n} personnes sont {$verb[3]} {$when}.";
        };
        $monthsRe = 'janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre';
        // « avant le 12 mars 1960 », « après le… », « depuis le… », « entre le… et le… », « du… au… » (un mois seul aussi : « avant mars 1960 »)
        $one = '(?:l[ea] )?(?:(?:(1er|\d{1,2})(?:er)? )?(' . $monthsRe . ') (\d{4})|(\d{1,2})[\/.](\d{1,2})[\/.](\d{4}))';
        $read = static function (array $g) { // [premier jour, dernier jour, « le 12 mars 1960 »] ; null : une date qui n'existe pas
            [$dd, $mn, $yy, $d2, $m2, $y2] = array_pad($g, 6, '');
            $mo = $mn !== '' ? (int) array_search($mn, array_map(static fn($x) => strtolower(ascii_fold($x)), QM_MONTHS), true) : (int) $m2;
            $y = (int) ($mn !== '' ? $yy : $y2); $d = $mn !== '' ? ($dd === '' ? 0 : (int) $dd) : (int) $d2;
            if ($mo < 1 || $mo > 12 || ($d ? !qm_valid_date($d, $mo, $y) : ($mn === '' || $y < 1))) { return null; }
            $a = sprintf('%04d-%02d-%02d', $y, $mo, $d ?: 1); $fr = !function_exists('qi_fr') || qi_fr();
            $lab = $d ? ($fr ? 'le ' . ($d === 1 ? '1er' : $d) . ' ' . QM_MONTHS[$mo] . ' ' . $y : qi_date($a, $y)) : ($fr ? QM_MONTHS[$mo] : qi_month($mo)) . ' ' . $y;
            return [$a, $d ? $a : (new DateTime($a))->format('Y-m-t'), $lab];
        };
        $lim = null; // [du, au (compris), libellé]
        if (preg_match('/\b(?:entre|du|de) ' . $one . ' (?:et|au|a) ' . $one . '\b/', $t, $m)) {
            $a = $read(array_slice($m, 1, 6)); $b = $read(array_pad(array_slice($m, 7, 6), 6, ''));
            if ($a && $b) { if ($a[0] > $b[0]) { [$a, $b] = [$b, $a]; } $lim = [$a[0], $b[1], i18n_t('entre {a} et {b}', ['a' => $a[2], 'b' => $b[2]])]; }
        } elseif (preg_match('/\b(avant|apres|depuis) ' . $one . '\b/', $t, $m) && ($a = $read(array_slice($m, 2)))) {
            $day = static fn(string $iso, string $by): string => (new DateTime($iso))->modify($by)->format('Y-m-d');
            $lim = match ($m[1]) {
                'avant' => ['', $day($a[0], '-1 day'), i18n_t('avant {y}', ['y' => $a[2]])],
                'apres' => [$day($a[1], '+1 day'), '9999-12-31', i18n_t('après {y}', ['y' => $a[2]])],
                default => [$a[0], '9999-12-31', !function_exists('qi_fr') || qi_fr() ? 'depuis ' . $a[2] : i18n_t('après {y}', ['y' => $a[2]])],
            };
        }
        if ($lim) {
            $ids = []; $maybe = [];
            foreach ($dated() as [$id, $iso, $y]) {
                if ($iso ? $iso >= $lim[0] && $iso <= $lim[1] : $y !== null && "{$y}-01-01" >= $lim[0] && "{$y}-12-31" <= $lim[1]) { $ids[] = $id; }
                elseif (!$iso && $y !== null && "{$y}-12-31" >= $lim[0] && "{$y}-01-01" <= $lim[1]) { $maybe[$id] = $y; } // seule l'année est connue, et la limite tombe dedans
            }
            $maybe = array_diff_key($maybe, array_flip($ids)); $yrs = array_values(array_unique($maybe)); sort($yrs); $n = count($maybe);
            $more = $n === 0 ? '' : ' ' . match (true) { // « seule l'année 1960 est connue »
                !function_exists('qi_fr') || qi_fr() => 'Peut-être aussi ' . qm_n($n, 'autre personne', 'autres personnes') . ' (seule l’année ' . implode(' ou ', $yrs) . ' est connue) : à vérifier.',
                count($yrs) > 1 => i18n_t('Peut-être aussi {n} personne(s) : seule l’année {a} ou {b} est connue.', ['n' => $n, 'a' => $yrs[0], 'b' => $yrs[1]]),
                default => i18n_t('Peut-être aussi {n} personne(s) : seule l’année {y} est connue.', ['n' => $n, 'y' => $yrs[0]]),
            };
            return qm_answer(array_merge([i18n_t($evLab) . ' ' . $lim[2]], $fl), $say($ids, $lim[2]) . $more, ['ids' => array_values(array_unique(array_merge($ids, array_keys($maybe))))]);
        }
        $full = null;
        if (preg_match('/\b(1er|\d{1,2})(?:er)? (' . $monthsRe . ') (\d{3,4})\b/', $t, $m)) { $full = [(int) $m[1], (int) array_search($m[2], array_map(static fn($x) => strtolower(ascii_fold($x)), QM_MONTHS), true), (int) $m[3]]; }
        elseif (preg_match('#\b(\d{1,2})[/.](\d{1,2})[/.](\d{3,4})\b#', $t, $m)) { $full = [(int) $m[1], (int) $m[2], (int) $m[3]]; }
        if ($full) {
            [$d, $mo, $y] = $full;
            $lab = 'le ' . ($d === 1 ? '1er' : $d) . ' ' . (QM_MONTHS[$mo] ?? $mo) . ' ' . $y;
            if (!qm_valid_date($d, $mo, $y)) {
                $why = $mo === 2 && $d === 29 ? " : {$y} n’est pas une année bissextile" : '';
                if (function_exists('qi_fr') && !qi_fr()) { $n = $mo >= 1 && $mo <= 12 ? qi_date(sprintf('%04d-%02d-%02d', $y, $mo, $d)) : sprintf('%d/%d/%d', $d, $mo, $y); return qm_answer(['date impossible'], $why ? i18n_t('La date {date} n’existe pas : {y} n’est pas une année bissextile.', ['date' => $n, 'y' => $y]) : i18n_t('La date {date} n’existe pas.', ['date' => $n])); } // 🌐
                return qm_answer(['date impossible'], "Je n’ai pas compris la date : " . ($mo >= 1 && $mo <= 12 ? $lab : "{$d}/{$mo}/{$y}") . " n’existe pas{$why}. Vérifie la date (exemples : « le 7 mai 1950 », « le 08/12/1960 »).");
            }
            $iso = sprintf('%04d-%02d-%02d', $y, $mo, $d);
            $ids = array_column(array_filter($dated(), static fn($r) => $r[1] === $iso), 0);
            if (function_exists('qi_fr') && !qi_fr()) { $lab = qi_on($iso, $y); return qm_answer(array_merge([i18n_t($evLab) . ' ' . $lab], $fl), $say($ids, $lab), ['ids' => array_values(array_unique($ids))]); } // 🌐
            return qm_answer(array_merge(["{$evLab} {$lab}"], $fl), $say($ids, $lab), ['ids' => array_values(array_unique($ids))]);
        }
        if (preg_match('/\b(' . $monthsRe . ') (\d{4})\b/', $t, $m)) { // « nés en mai 1950 »
            $mo = (int) array_search($m[1], array_map(static fn($x) => strtolower(ascii_fold($x)), QM_MONTHS), true); $y = (int) $m[2];
            $ids = array_column(array_filter($dated(), static fn($r) => $r[1] && (int) substr($r[1], 0, 4) === $y && (int) substr($r[1], 5, 2) === $mo), 0);
            $lab = function_exists('qi_fr') && !qi_fr() ? qi_month_in($mo, $y) : 'en ' . QM_MONTHS[$mo] . ' ' . $y;
            return qm_answer(array_merge([i18n_t($evLab) . ' ' . $lab], $fl), $say($ids, $lab), ['ids' => array_values(array_unique($ids))]);
        }
        $repRe = implode('|', QM_REP_MONTHS);
        $an = '(?:\s+(?:de\s+)?(?:l[\'’]\s*)?an\s+([ivx]+|\d{1,2})\b)?';
        $rep = null;
        if (preg_match('/\b(1er|\d{1,2})(?:er|e)? (' . $repRe . ')\b' . $an . '/', $t, $m)) { $rep = [(int) $m[1], (int) array_search($m[2], QM_REP_MONTHS, true), $m[3] ?? '', $m[1] . ' ' . $m[2]]; }
        elseif (preg_match('/\b(\d)(?:er|e|eme)? (?:jour complementaire|jours complementaires|sans-?culottides?)\b' . $an . '/', $t, $m)) { $rep = [(int) $m[1], 13, $m[2] ?? '', $m[1] . 'e jour complémentaire']; }
        if ($rep) {
            [$d, $mo, $yTxt, $txt] = $rep;
            $txt = $mo <= 12 ? ($d === 1 ? '1er' : $d) . ' ' . ['', 'vendémiaire', 'brumaire', 'frimaire', 'nivôse', 'pluviôse', 'ventôse', 'germinal', 'floréal', 'prairial', 'messidor', 'thermidor', 'fructidor'][$mo] : $txt;
            if ($yTxt !== '') {
                $ry = qm_roman($yTxt); $iso = $ry ? qm_rep_to_iso($ry, $mo, $d) : null;
                $lab = "le {$txt} an " . ($ry ? qm_roman_str($ry) : strtoupper($yTxt));
                if (!$iso && function_exists('qi_fr') && !qi_fr()) { return qm_answer(['date impossible'], i18n_t('La date {date} n’existe pas.', ['date' => preg_replace('/^le /u', '', $lab)])); } // 🌐
                if (!$iso) { return qm_answer(['date impossible'], "Je n’ai pas compris la date : {$lab} n’existe pas" . ($mo === 13 && $d === 6 && $ry ? ' (seules les années III, VII et XI ont un 6e jour complémentaire)' : (!$ry ? ' (le calendrier républicain va de l’an I à l’an XIV)' : '')) . '.'); }
                $ids = array_column(array_filter($dated(), static fn($r) => $r[1] === $iso), 0);
                if (function_exists('qi_fr') && !qi_fr()) { $lab = preg_replace('/^le /u', '', $lab); return qm_answer(array_merge([i18n_t($evLab) . ' : ' . $lab, '= ' . qi_date($iso)], $fl), $say($ids, $lab . ' (' . qi_date($iso) . ')'), ['ids' => array_values(array_unique($ids))]); } // 🌐
                return qm_answer(array_merge(["{$evLab} {$lab}", 'soit le ' . (new DateTime($iso))->format('j') . ' ' . QM_MONTHS[(int) substr($iso, 5, 2)] . ' ' . substr($iso, 0, 4)], $fl), $say($ids, $lab), ['ids' => array_values(array_unique($ids))]);
            }
            if ($d < 1 || ($mo <= 12 && $d > 30) || ($mo === 13 && $d > 6)) { return qm_answer(['date impossible'], function_exists('qi_fr') && !qi_fr() ? i18n_t('La date {date} n’existe pas.', ['date' => $txt]) : "Je n’ai pas compris la date : le {$txt} n’existe pas."); }
            $ids = array_column(array_filter($dated(), static function ($r) use ($mo, $d) { $x = qm_iso_to_rep($r[1]); return $x && $x[1] === $mo && $x[2] === $d; }), 0);
            if (function_exists('qi_fr') && !qi_fr()) { return qm_answer(array_merge([i18n_t($evLab) . ' : ' . $txt . ' (' . i18n_t('calendrier républicain') . ')'], $fl), $say($ids, $txt), ['ids' => array_values(array_unique($ids))]); } // 🌐
            return qm_answer(array_merge(["{$evLab} un {$txt} (calendrier républicain)"], $fl), $say($ids, "un {$txt}"), ['ids' => array_values(array_unique($ids))]);
        }
        if (preg_match('/\bl[\'’]\s*an ([ivx]+|\d{1,2})\b/', $t, $m) && ($ry = qm_roman($m[1]))) {
            $from = QM_REP_START[$ry]; $to = (new DateTime(QM_REP_START[$ry + 1]))->modify('-1 day')->format('Y-m-d');
            $lab = 'en l’an ' . qm_roman_str($ry);
            $rows = $dated(); $ids = array_column(array_filter($rows, static fn($r) => $r[1] && $r[1] >= $from && $r[1] <= $to), 0);
            $maybe = array_values(array_unique(array_column(array_filter($rows, static fn($r) => !$r[1] && $r[2] !== null && $r[2] >= (int) substr($from, 0, 4) && $r[2] <= (int) substr($to, 0, 4)), 0)));
            if (function_exists('qi_fr') && !qi_fr()) { // 🌐
                $lab = '« an ' . qm_roman_str($ry) . ' » (' . qi_date($from) . ' – ' . qi_date($to) . ')';
                return qm_answer(array_merge([i18n_t($evLab) . ' : ' . $lab], $fl), $say($ids, $lab) . ($maybe ? ' ' . i18n_t('Peut-être aussi {n} personne(s) : seule l’année {a} ou {b} est connue.', ['n' => count($maybe), 'a' => substr($from, 0, 4), 'b' => substr($to, 0, 4)]) : ''), ['ids' => array_values(array_unique(array_merge($ids, $maybe)))]);
            }
            $range = 'du ' . (new DateTime($from))->format('j') . ' ' . QM_MONTHS[(int) substr($from, 5, 2)] . ' ' . substr($from, 0, 4) . ' au ' . (new DateTime($to))->format('j') . ' ' . QM_MONTHS[(int) substr($to, 5, 2)] . ' ' . substr($to, 0, 4);
            return qm_answer(array_merge(["{$evLab} {$lab}", $range], $fl), $say($ids, $lab) . ($maybe ? ' Peut-être aussi ' . qm_n(count($maybe), 'autre personne', 'autres personnes') . ' (seule l’année ' . substr($from, 0, 4) . ' ou ' . substr($to, 0, 4) . ' est connue) : à vérifier.' : ''), ['ids' => array_values(array_unique(array_merge($ids, $maybe)))]);
        }
    }

    // ── l'âge au décès entre deux âges : « morts entre 60 et 70 ans », « décédés de 20 à 30 ans »
    if ($evt === 'd' && preg_match('/\b(?:entre|de) (\d{1,3}) (?:et|a) (\d{1,3}) ans\b/', $t, $m)) {
        [$lo, $hi] = [min((int) $m[1], (int) $m[2]), max((int) $m[1], (int) $m[2])]; $l = [];
        foreach ($kept() as $id => $p) { if ($p['by'] !== null && $p['dy'] !== null) { $a = qm_age($p['bd'], $p['by'], $p['dd'], $p['dy']); if ($a !== null && $a >= $lo && $a < $hi + 1) { $l[] = [$id, qm_name($p) . " ({$p['by']}-{$p['dy']})", $a]; } } }
        usort($l, static fn($x, $y) => $x[2] <=> $y[2]);
        $lab = i18n_t('{a} à {b} ans', ['a' => $lo, 'b' => $hi]);
        return qm_answer(array_merge([i18n_t('âge au décès : {x}', ['x' => $lab])], $fl), function_exists('qi_fr') && !qi_fr() ? i18n_t('{n} personne(s).', ['n' => count($l)]) : $say(array_column($l, 0), 'entre ' . $lo . ' et ' . $hi . ' ans'), ['ids' => array_column($l, 0), 'rows' => qm_rows(array_map(static fn($r) => [$r[0], $r[1], $r[2] < 1 ? i18n_t('moins d’un an') : qm_years($r[2])], $l), 50)]);
    }

    // ── l'âge au décès : « mort à 70 ans », « morts avant 5 ans », « décédés à plus de 90 ans »
    if ($evt === 'd' && preg_match('/\b(a l.age de|a plus de|a moins de|plus de|moins de|avant|apres|vers|a) (\d{1,3}) ans\b/', $t, $m)) {
        $op = $m[1]; $age = (int) $m[2];
        $test = match (true) { in_array($op, ['avant', 'a moins de', 'moins de'], true) => static fn(float $a) => $a < $age, in_array($op, ['apres', 'a plus de', 'plus de'], true) => static fn(float $a) => $a >= $age, $op === 'vers' => static fn(float $a) => abs($a - $age) <= 2, default => static fn(float $a) => (int) floor($a) === $age };
        $opLab = ['avant' => 'avant', 'a moins de' => 'à moins de', 'moins de' => 'à moins de', 'apres' => 'après', 'a plus de' => 'à plus de', 'plus de' => 'à plus de', 'vers' => 'vers'][$op] ?? 'à';
        $l = []; foreach ($kept() as $id => $p) { if ($p['by'] !== null && $p['dy'] !== null) { $a = qm_age($p['bd'], $p['by'], $p['dd'], $p['dy']); if ($a !== null && $a >= 0 && $a < 125 && $test($a)) { $l[] = [$id, qm_name($p) . " ({$p['by']}-{$p['dy']})", $a]; } } }
        usort($l, static fn($x, $y) => $x[2] <=> $y[2]);
        $lab = function_exists('qi_fr') && !qi_fr() ? i18n_t("{$opLab} {n} ans", ['n' => $age]) : "{$opLab} {$age} ans";
        return qm_answer(array_merge([i18n_t('âge au décès : {x}', ['x' => $lab])], $fl), $say(array_column($l, 0), $lab), ['ids' => array_column($l, 0), 'rows' => qm_rows(array_map(static fn($r) => [$r[0], $r[1], $r[2] < 1 ? i18n_t('moins d’un an') : qm_years($r[2])], $l), 50)]);
    }

    // ── les dates incohérentes : « mort avant sa naissance », « dates impossibles », « incohérences »
    if (preg_match('/\b(avant (?:[a-z]{2,8} )?naissance(?! d)|avant (?:de |d )?(?:naitre|etre nee?s?)|incoheren\w*|dates? impossibles?|erreurs? de dates?|dates? fausses?)\b/', $t)) {
        $onlyBirth = (bool) preg_match('/\bavant (?:(?:[a-z]{2,8} )?naissance(?! d)|(?:de |d )?(?:naitre|etre nee?s?))\b/', $t); if ($onlyBirth && preg_match('/\bmari(?:e|ee|es|ees|age|ages)\b/', $t)) { $evt = 'm'; } // « naissance » n'est pas l'événement cherché
        $tr = function_exists('qi_fr') && !qi_fr(); // 🌐 $tr : l'app n'est pas en français
        $l = [];
        foreach ($P() as $id => $p) {
            if ($p['by'] === null || $p['dy'] === null || ($a = qm_age($p['bd'], $p['by'], $p['dd'], $p['dy'])) === null) { continue; }
            if ($a < 0 && $evt !== 'm') { $l[] = [$id, qm_name($p), $tr ? i18n_t('décès ({d}) avant la naissance ({n})', ['d' => $p['dy'], 'n' => $p['by']]) : "décès ({$p['dy']}) avant la naissance ({$p['by']})"]; }
            elseif (!$onlyBirth && $a >= 125) { $l[] = [$id, qm_name($p), $tr ? i18n_t('âge au décès peu croyable : {age}', ['age' => qm_years($a)]) : 'mort à ' . qm_years($a) . ' : âge peu croyable']; }
        }
        foreach (qm_couples($pdo) as $c) { foreach ([$c['a'], $c['b']] as $x) { $p = $P()[$x] ?? null; if ($p && $c['my'] !== null && $p['by'] !== null && $c['my'] < $p['by'] && ($evt === 'm' || !$onlyBirth)) { $l[] = [$x, qm_name($p), $tr ? i18n_t('mariage ({d}) avant la naissance ({n})', ['d' => $c['my'], 'n' => $p['by']]) : "mariage ({$c['my']}) avant la naissance ({$p['by']})"]; } } }
        if (!$onlyBirth) {
            $pp = $P();
            foreach ($pp as $id => $p) { if ($p['by'] === null) { continue; } foreach (qm_parents($pdo, $id) as $par) { $q2 = $pp[$par] ?? null; if (!$q2) { continue; }
                if ($q2['by'] !== null && $p['by'] - $q2['by'] < 12) { $l[] = [$id, qm_name($p), $tr ? i18n_t('naissance en {a}, et son parent {who} en {b}', ['a' => $p['by'], 'who' => qm_name($q2), 'b' => $q2['by']]) : 'né' . ($p['gender'] === 'female' ? 'e' : '') . " en {$p['by']}, " . ($q2['gender'] === 'female' ? 'sa mère' : ($q2['gender'] === 'male' ? 'son père' : 'son parent')) . ' ' . qm_name($q2) . " est né" . ($q2['gender'] === 'female' ? 'e' : '') . " en {$q2['by']}"]; }
                elseif ($q2['dy'] !== null && $p['by'] > $q2['dy'] + ($q2['gender'] === 'female' ? 0 : 1)) { $l[] = [$id, qm_name($p), $tr ? i18n_t('naissance en {a}, après la mort de son parent {who} ({b})', ['a' => $p['by'], 'who' => qm_name($q2), 'b' => $q2['dy']]) : 'né' . ($p['gender'] === 'female' ? 'e' : '') . " en {$p['by']}, après la mort de " . ($q2['gender'] === 'female' ? 'sa mère' : 'son père') . ' ' . qm_name($q2) . " ({$q2['dy']})"]; } } }
            // les jours qui n'existent pas (« 29 février 1900 », « 31 avril », « 6e jour complémentaire an II »)
            $monthsMap = array_flip(array_map(static fn($x) => strtolower(ascii_fold($x)), QM_MONTHS));
            foreach ($pdo->query("SELECT e.person_id, e.date_text, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND trim(COALESCE(e.date_text,''))<>''") as $e) {
                $id = (int) $e['person_id']; if (!isset($pp[$id])) { continue; } $dt = strtolower(ascii_fold((string) $e['date_text']));
                $bad = false;
                if (preg_match('/\b(1er|\d{1,2})(?:er)? (' . implode('|', array_keys($monthsMap)) . ') (\d{3,4})\b/', $dt, $m)) { $bad = !qm_valid_date((int) $m[1], $monthsMap[$m[2]], (int) $m[3]); }
                elseif (preg_match('/\b(\d{1,2})(?:er|e)? (' . implode('|', QM_REP_MONTHS) . '|jour complementaire|sans-?culottide)s? (?:de )?(?:l[\'’] ?)?an ([ivx]+|\d{1,2})\b/', $dt)) { $bad = qm_rep_text_iso($dt) === null; }
                if ($bad) { $l[] = [$id, qm_name($pp[$id]), $tr ? i18n_t('date impossible', [], 'question') . ' : « ' . $e['date_text'] . ' » (' . i18n_t((string) $e['label']) . ')' : 'date impossible : « ' . $e['date_text'] . ' » (' . mb_strtolower((string) $e['label']) . ')']; }
            }
        }
        $what = $onlyBirth ? ($evt === 'm' ? 'mariage avant la naissance' : 'décès avant la naissance') : 'dates incohérentes';
        $ids = array_values(array_unique(array_column($l, 0)));
        if ($tr && $l) { return qm_answer(array_merge([$what], $fl), i18n_t('{n} fiche(s) à vérifier : {list}', ['n' => count($ids), 'list' => implode(' ; ', array_map(static fn($r) => "{$r[1]} — {$r[2]}", array_slice($l, 0, 5))) . (count($l) > 5 ? '…' : '.')]), ['ids' => $ids, 'rows' => qm_rows($l, 100)]); } // 🌐
        if ($tr && !$l) { return qm_answer(array_merge([$what], $fl), i18n_t($onlyBirth ? 'Aucune personne.' : 'Aucune incohérence de dates détectée.')); } // 🌐 deux phrases déjà traduites
        return qm_answer(array_merge([$what], $fl), $l ? qm_n(count($ids), 'fiche a', 'fiches ont') . ' ' . ($onlyBirth ? 'cette incohérence' : 'des dates à vérifier') . ' : ' . implode(' ; ', array_map(static fn($r) => "{$r[1]} — {$r[2]}", array_slice($l, 0, 5))) . (count($l) > 5 ? '…' : '') . '.' : 'Aucune incohérence trouvée' . ($onlyBirth ? ' : personne n’est ' . ($evt === 'm' ? 'marié' : 'mort') . ' avant sa naissance.' : ' dans les dates.'),
            ['ids' => $ids, 'rows' => qm_rows($l, 100)]);
    }

    // ── records
    if (preg_match('/\b(vecu le plus (longtemps|vieux)|plus (vieux|vieille|age|agee|ages|agees|grand age)|doyen|doyenne|centenaires?|plus longue vie|mort le plus vieux|morte la plus vieille)\b/', $t)) {
        $l = []; foreach ($kept() as $id => $p) { if ($p['by'] && $p['dy']) { $age = qm_age($p['bd'], $p['by'], $p['dd'], $p['dy']); if ($age !== null && $age >= 0 && $age < 125) { $l[] = [$id, qm_name($p) . " ({$p['by']}-{$p['dy']})", $age]; } } }
        usort($l, static fn($a, $b) => $b[2] <=> $a[2]);
        if (preg_match('/\bcentenaires?\b/', $t)) { $l = array_values(array_filter($l, static fn($r) => $r[2] >= 100)); }
        if (!$l) { return qm_answer(array_merge(['plus longue vie'], $fl), 'Aucune fiche avec une naissance et un décès datés.'); }
        $rows = array_map(static fn($r) => [$r[0], $r[1], qm_years($r[2])], $l);
        return qm_answer(array_merge(['plus longue vie'], $fl), i18n_t('{who} a vécu le plus longtemps : {age}.', ['who' => $l[0][1], 'age' => qm_years($l[0][2])]), ['rows' => qm_rows($rows)]);
    }
    if (preg_match('/\b(mort|morte|morts|decede|decedee|disparu)e?s? le plus jeune|plus jeune (a|au) (sa mort|deces)|morte? jeune\b/', $t)) {
        $l = []; foreach ($kept() as $id => $p) { if ($p['by'] && $p['dy']) { $age = qm_age($p['bd'], $p['by'], $p['dd'], $p['dy']); if ($age !== null && $age >= 0) { $l[] = [$id, qm_name($p) . " ({$p['by']}-{$p['dy']})", $age]; } } }
        usort($l, static fn($a, $b) => $a[2] <=> $b[2]);
        $adult = preg_match('/\badulte/', $t); if ($adult) { $l = array_values(array_filter($l, static fn($r) => $r[2] >= 18)); }
        return qm_answer(array_merge(['mort le plus jeune'], $fl), $l ? "{$l[0][1]} : " . ($l[0][2] < 1 ? i18n_t('moins d’un an') : qm_years($l[0][2])) . '.' : 'Aucune fiche avec une naissance et un décès datés.', ['rows' => qm_rows(array_map(static fn($r) => [$r[0], $r[1], $r[2] < 1 ? i18n_t('moins d’un an') : qm_years($r[2])], $l))]);
    }
    if (preg_match('/\b(plus (d|de) enfants|plus d.enfants|plus grande famille|famille la plus nombreuse|familles? nombreuses?|plus nombreuse)\b/', $t)) {
        $pp = $P(); $l = [];
        foreach (qm_couples($pdo) as $c) { if ($c['kids'] < 1) { continue; } $a = $pp[$c['a']] ?? null; $b = $pp[$c['b']] ?? null; $ref = $a ?: $b; if (!$ref || !qm_keep($f + ['gender' => ''], $ref, $c['my'] ?? $ref['by'])) { continue; }
            $l[] = [array_values(array_filter([$c['a'], $c['b']])), implode(' et ', array_filter([$a ? qm_name($a) : '', $b ? qm_name($b) : ''])), $c['kids']]; }
        usort($l, static fn($a, $b) => $b[2] <=> $a[2]);
        $tr = function_exists('qi_fr') && !qi_fr();
        if ($tr) { $l = array_map(static fn($r) => [$r[0], str_replace(' et ', ' ' . i18n_t('et') . ' ', $r[1]), $r[2]], $l); }
        return qm_answer(array_merge(['familles les plus nombreuses'], $fl), $l ? ($tr ? i18n_t('{who} : {n} enfant(s).', ['who' => $l[0][1], 'n' => $l[0][2]]) : "{$l[0][1]} : {$l[0][2]} enfants.") : 'Aucun couple avec des enfants.', ['rows' => qm_rows(array_map(static fn($r) => [$r[0], $r[1], $tr ? i18n_t('{n} enfant(s)', ['n' => $r[2]]) : $r[2] . ' enfant' . ($r[2] > 1 ? 's' : '')], $l))]);
    }
    if (preg_match('/\b(marie|mariee|maries|mariees|mariage|epoux|epouses|couples?|conjoints)\b/', $t) && preg_match('/\b(plus jeune|plus tot|plus jeunes|plus vieux|plus vieille|plus tard|plus age|plus agee|ecart)\b/', $t)) {
        $pp = $P(); $l = []; $gap = preg_match('/\becart\b/', $t); $old = preg_match('/\b(plus vieux|plus vieille|plus tard|plus age|plus agee)\b/', $t);
        foreach (qm_couples($pdo) as $c) {
            if (!$c['my']) { continue; } $a = $pp[$c['a']] ?? null; $b = $pp[$c['b']] ?? null;
            if ($gap) { if ($a && $b && $a['by'] && $b['by'] && qm_keep(['gender' => ''] + $f, $a, $c['my'])) { $l[] = [[$c['a'], $c['b']], i18n_t('{a} et {b} (mariés en {y})', ['a' => qm_name($a), 'b' => qm_name($b), 'y' => $c['my']]), abs((float) qm_age($a['bd'], $a['by'], $b['bd'], $b['by']))]; } continue; }
            foreach ([$a, $b] as $x) { if ($x && $x['by'] && qm_keep(['from' => null, 'to' => null] + $f, $x) && qm_keep(['gender' => ''] + $f, $x, $c['my'])) { $age = qm_age($x['bd'], $x['by'], $c['md'], $c['my']); if ($age !== null && $age >= 10) { $l[] = [$x['id'], qm_name($x) . ' (' . i18n_t('en {y}', ['y' => $c['my']]) . ')', $age]; } } }
        }
        usort($l, static fn($x, $y) => ($gap || $old) ? $y[2] <=> $x[2] : $x[2] <=> $y[2]);
        $lab = $gap ? 'plus grand écart d’âge entre époux' : ($old ? 'mariés les plus âgés' : 'mariés les plus jeunes');
        $gapW = static fn(string $y) => $gap ? i18n_t('{x} d’écart', ['x' => $y]) : $y;
        return qm_answer(array_merge([$lab], $fl), $l ? "{$l[0][1]} : " . $gapW(qm_years($l[0][2])) . '.' : 'Pas assez de dates (naissance et mariage).', ['rows' => qm_rows(array_map(static fn($r) => [$r[0], $r[1], $gapW(qm_years($r[2]))], $l))]);
    }
    if (preg_match('/\b(plus ancien|plus ancienne|plus lointain|plus lointaine|plus vieil ancetre|premier ancetre|plus anciens|plus vieux ancetre|ne le plus tot)\b/', $t)) {
        $l = []; foreach ($kept() as $id => $p) { if ($p['by']) { $l[] = [$id, qm_name($p) . ($p['bplace'] ? ' — ' . $p['bplace'] : ''), $p['by']]; } }
        usort($l, static fn($a, $b) => $a[2] <=> $b[2]);
        $tr = function_exists('qi_fr') && !qi_fr();
        return qm_answer(array_merge(['les plus anciens'], $fl), $l ? ($tr ? i18n_t('{who}, né(e) en {y}.', ['who' => $l[0][1], 'y' => $l[0][2]]) : "{$l[0][1]}, né" . ($P()[$l[0][0]]['gender'] === 'female' ? 'e' : '') . " en {$l[0][2]}.") : 'Aucune naissance datée.', ['rows' => qm_rows(array_map(static fn($r) => [$r[0], $r[1], i18n_t('né(e) en {y}', ['y' => $r[2]])], $l))]);
    }

    // ── moyennes
    if (preg_match('/\b(moyen|moyenne|en moyenne|esperance de vie|age median)\b/', $t)) {
        $stats = static function (array $v) { if (!$v) { return null; } sort($v); $n = count($v); return ['avg' => array_sum($v) / $n, 'med' => $n % 2 ? $v[intdiv($n, 2)] : ($v[$n / 2 - 1] + $v[$n / 2]) / 2, 'n' => $n, 'min' => $v[0], 'max' => $v[$n - 1]]; };
        $byGender = static function (callable $val) use ($kept) { $o = ['male' => [], 'female' => [], 'all' => []]; foreach ($kept() as $p) { $v = $val($p); if ($v === null) { continue; } $o['all'][] = $v; if (isset($o[$p['gender']])) { $o[$p['gender']][] = $v; } } return $o; };
        $facts = []; $what = '';
        $fmtM = static fn(int|float $m): string => number_format((float) $m, fmod((float) $m, 1) ? 1 : 0, ',', ' '); // « 50 », ou « 50,5 » entre deux valeurs
        $fmtS = static fn(?array $s, string $u = 'ans') => $s ? i18n_t('{avg} ans (médiane {med}, sur {n})', ['avg' => number_format($s['avg'], 1, ',', ' '), 'med' => $fmtM($s['med']), 'n' => $s['n']]) : '—';
        if (preg_match('/\b(mariage|marie|mariee|maries|se mari)/', $t)) {
            $first = []; foreach (qm_couples($pdo) as $c) { if (!$c['my'] || (!empty($f['place']) && !isset($f['place']['ids'][$c['mp']]))) { continue; } foreach ([$c['a'], $c['b']] as $x) { if ($x && (!isset($first[$x]) || $c['my'] < $first[$x][1])) { $first[$x] = [$c['md'], $c['my']]; } } }
            $v = $byGender(static fn($p) => isset($first[$p['id']]) && $p['by'] ? (($a = qm_age($p['bd'], $p['by'], $first[$p['id']][0], $first[$p['id']][1])) !== null && $a >= 12 && $a < 90 ? $a : null) : null); $what = 'âge moyen au premier mariage';
        } elseif (preg_match('/\b(premier enfant|premiere naissance|devenir (pere|mere|parent))\b/', $t)) {
            $firstKid = []; $pp = $P(); foreach ($pdo->query('SELECT fc.child_id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) { $k = $pp[(int) $r['child_id']] ?? null; if (!$k || !$k['by'] || (!empty($f['place']) && !isset($f['place']['ids'][$k['bplace_id']]))) { continue; } foreach ([$r['partner1_id'], $r['partner2_id']] as $x) { $x = (int) $x; if ($x && (!isset($firstKid[$x]) || $k['by'] < $firstKid[$x][1])) { $firstKid[$x] = [$k['bd'], $k['by']]; } } }
            $v = $byGender(static fn($p) => isset($firstKid[$p['id']]) && $p['by'] ? (($a = qm_age($p['bd'], $p['by'], $firstKid[$p['id']][0], $firstKid[$p['id']][1])) !== null && $a >= 12 && $a < 70 ? $a : null) : null); $what = 'âge moyen à la naissance du premier enfant';
        } elseif (preg_match('/\b(enfants?)\b/', $t)) {
            $l = array_values(array_map(static fn($c) => $c['kids'], array_filter(qm_couples($pdo), static fn($c) => $c['kids'] > 0 && qm_keep(['gender' => ''] + $f, ($P()[$c['a']] ?? $P()[$c['b']] ?? ['gender' => '', 'id' => 0, 'by' => null]), $c['my']))));
            $s = $stats($l);
            return qm_answer(array_merge(['nombre moyen d’enfants par couple'], $fl), $s ? i18n_t('En moyenne {avg} enfants par couple (sur {n} couples avec enfants ; de {min} à {max}).', ['avg' => number_format($s['avg'], 1, ',', ' '), 'n' => $s['n'], 'min' => $s['min'], 'max' => $s['max']]) : 'Aucun couple avec des enfants.', ['facts' => $s ? [['Moyenne', number_format($s['avg'], 1, ',', ' ')], ['Médiane', $fmtM($s['med'])], ['Couples', (string) $s['n']], ['Le plus', (string) $s['max']]] : []]);
        } else {
            $v = $byGender(static fn($p) => $p['by'] && $p['dy'] && (empty($f['place']) || isset($f['place']['ids'][$p['dplace_id']])) ? (($a = qm_age($p['bd'], $p['by'], $p['dd'], $p['dy'])) !== null && $a >= 0 && $a < 125 ? $a : null) : null); $what = 'âge moyen au décès';
            if (preg_match('/\badulte/', $t)) { $v = array_map(static fn($l) => array_values(array_filter($l, static fn($a) => $a >= 18)), $v); $what .= ' (adultes)'; }
        }
        $sa = $stats($v['all']); $sm = $stats($v['male']); $sf = $stats($v['female']);
        $facts = [['Tous', $fmtS($sa)], ['Hommes', $fmtS($sm)], ['Femmes', $fmtS($sf)]];
        if ($sa) { $facts[] = ['Écart', i18n_t('{a} à {b}', ['a' => qm_years($sa['min']), 'b' => qm_years($sa['max'])])]; }
        if (function_exists('qi_fr') && !qi_fr()) { // 🌐
            $whatT = str_ends_with($what, ' (adultes)') ? i18n_t(substr($what, 0, -10)) . ' ' . i18n_t('(adultes)') : i18n_t($what);
            return qm_answer(array_merge([$whatT], $fl), $sa ? i18n_t('{what} : {avg} ans', ['what' => qm_ucfirst($whatT), 'avg' => number_format($sa['avg'], 1, ',', ' ')]) . ($sm && $sf ? ' ' . i18n_t('(hommes {m}, femmes {f})', ['m' => number_format($sm['avg'], 1, ',', ' '), 'f' => number_format($sf['avg'], 1, ',', ' ')]) : '') . '.' . ($what === 'âge moyen au décès' && !preg_match('/\badulte/', $t) ? ' ' . i18n_t('La mortalité des enfants fait beaucoup baisser cette moyenne : demande « âge moyen au décès des adultes ».') : '') : 'Pas assez de dates pour calculer.', ['facts' => $facts]);
        }
        return qm_answer(array_merge([$what], $fl), $sa ? qm_ucfirst($what) . ' : ' . number_format($sa['avg'], 1, ',', ' ') . ' ans' . ($sm && $sf ? ' (hommes ' . number_format($sm['avg'], 1, ',', ' ') . ', femmes ' . number_format($sf['avg'], 1, ',', ' ') . ')' : '') . '.' . ($what === 'âge moyen au décès' && !preg_match('/\badulte/', $t) ? ' La mortalité des enfants fait beaucoup baisser cette moyenne : demande « âge moyen au décès des adultes ».' : '') : 'Pas assez de dates pour calculer.', ['facts' => $facts]);
    }

    // ── « sans père connu », « sans mère connue » (« sans parents », « sans père ni mère » : question_plus.php)
    if (preg_match('/\b(?:sans|pas de|aucune?) (pere|mere)\b(?! ni )/', $t, $m) && !preg_match('/\bni (?:de )?(?:pere|mere)\b/', $t)) {
        $sex = $m[1] === 'pere' ? 'male' : 'female'; $has = [];
        $s = $pdo->prepare('SELECT DISTINCT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id JOIN persons p ON p.id=f.partner1_id OR p.id=f.partner2_id WHERE p.gender=?'); $s->execute([$sex]);
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $id) { $has[(int) $id] = true; }
        $ids = []; foreach ($kept() as $id => $p) { if (!isset($has[$id])) { $ids[] = $id; } }
        return qm_answer(array_merge([$sex === 'male' ? i18n_t('sans père connu') : i18n_t('sans mère connue')], $fl), '', ['ids' => $ids]);
    }

    // ── les plus fréquents
    if (preg_match('/\b(plus (frequent|frequente|frequents|frequentes|courant|courante|courants|courantes|repandu|repandus|donne|donnes|porte|portes|populaire|populaires)|les plus|le plus|la plus|palmares|classement|top|repartition)\b/', $t)
        && (preg_match('/\b(prenoms?|noms?|patronymes?|metiers?|professions?|villes?|communes?|lieux|villages?|mois|saisons?)\b/', $t, $what) || preg_match('/\bquelles? (annee)s?\b/', $t, $what))) {
        $w = $what[1]; $count = []; $who = [];
        $add = static function (string $k, int $id) use (&$count, &$who) { $k = trim($k); if ($k === '') { return; } $count[$k] = ($count[$k] ?? 0) + 1; if (count($who[$k] ?? []) < 400) { $who[$k][] = $id; } };
        $evt = preg_match('/\b(mari|mariage)/', $t) ? 'm' : (preg_match('/\b(mort|meur|mour|deces|deced)/', $t) ? 'd' : 'b');
        if (str_starts_with($w, 'prenom')) { foreach ($kept() as $id => $p) { $add(preg_split('/[\s-]+/u', trim($p['first']))[0] ?? '', $id); } $lab = 'prénoms les plus fréquents'; }
        elseif (str_starts_with($w, 'nom') || str_starts_with($w, 'patronyme')) { foreach ($kept() as $id => $p) { $add(mb_strtoupper($p['last']), $id); } $lab = 'noms les plus fréquents'; }
        elseif (str_starts_with($w, 'metier') || str_starts_with($w, 'profession')) { foreach ($kept() as $id => $p) { $add(mb_strtolower(preg_split('/[,;\/]/u', $p['occupation'])[0] ?? ''), $id); } $lab = 'métiers les plus fréquents'; }
        elseif (in_array($w, ['mois', 'saison', 'saisons'], true)) {
            $seasons = [12 => 'hiver', 1 => 'hiver', 2 => 'hiver', 3 => 'printemps', 4 => 'printemps', 5 => 'printemps', 6 => 'été', 7 => 'été', 8 => 'été', 9 => 'automne', 10 => 'automne', 11 => 'automne'];
            if ($evt === 'm') { foreach (qm_couples($pdo) as $c) { if ($c['md'] && ($x = $P()[$c['a']] ?? $P()[$c['b']] ?? null) && qm_keep(['gender' => ''] + $f, $x, $c['my'])) { $m = (int) substr($c['md'], 5, 2); $add($w === 'mois' ? (function_exists('qi_month_alone') ? qi_month_alone($m) : QM_MONTHS[$m]) : i18n_t($seasons[$m]), $c['a'] ?: $c['b']); } } }
            else { foreach ($kept() as $id => $p) { $d = $evt === 'd' ? $p['dd'] : $p['bd']; if ($d) { $m = (int) substr($d, 5, 2); $add($w === 'mois' ? (function_exists('qi_month_alone') ? qi_month_alone($m) : QM_MONTHS[$m]) : i18n_t($seasons[$m]), $id); } } }
            $lab = ($w === 'mois' ? 'mois' : 'saisons') . ' des ' . ['b' => 'naissances', 'd' => 'décès', 'm' => 'mariages'][$evt];
        } elseif ($w === 'annee') {
            if ($evt === 'm') { foreach (qm_couples($pdo) as $c) { if ($c['my'] && ($x = $P()[$c['a']] ?? $P()[$c['b']] ?? null) && qm_keep(['gender' => ''] + $f, $x, $c['my'])) { $add((string) $c['my'], $c['a'] ?: $c['b']); } } }
            else { foreach ($kept() as $id => $p) { $add((string) ($p[$evt === 'd' ? 'dy' : 'by'] ?: ''), $id); } }
            $lab = 'années des ' . ['b' => 'naissances', 'd' => 'décès', 'm' => 'mariages'][$evt];
        } elseif ($evt === 'm') { // « lieux de mariage les plus fréquents » : ceux des mariages, pas des naissances
            $pn = $pdo->query('SELECT id, name FROM places')->fetchAll(PDO::FETCH_KEY_PAIR);
            foreach (qm_couples($pdo) as $c) { if ($c['mp'] && ($x = $P()[$c['a']] ?? $P()[$c['b']] ?? null) && qm_keep(['gender' => ''] + $f, $x, $c['my'])) { $add(trim(explode(',', (string) ($pn[$c['mp']] ?? ''))[0]), $c['a'] ?: $c['b']); } }
            $lab = 'lieux de mariage les plus fréquents';
        } else { foreach ($kept() as $id => $p) { $pl = $evt === 'd' ? $p['dplace'] : $p['bplace']; $add(trim(explode(',', $pl)[0]), $id); } $lab = 'lieux de ' . ($evt === 'd' ? 'décès' : 'naissance') . ' les plus fréquents'; }
        arsort($count); $tot = array_sum($count) ?: 1;
        $rows = []; foreach (array_slice($count, 0, 20, true) as $k => $n) { $rows[] = ['ids' => $who[$k] ?? [], 'label' => (string) $k, 'value' => $n . ' (' . round($n / $tot * 100) . ' %)', 'group' => true]; }
        $k0 = array_key_first($count);
        if (function_exists('qi_fr') && !qi_fr()) { $lab = i18n_t($lab); } // 🌐 (les mois et les saisons : traduits plus haut)
        return qm_answer(array_merge([$lab], $fl), $k0 !== null ? i18n_t('{what} : en tête, « {k} » ({n} fois sur {tot}), puis {rest}.', ['what' => qm_ucfirst($lab), 'k' => $k0, 'n' => $count[$k0], 'tot' => $tot, 'rest' => implode(', ', array_slice(array_keys($count), 1, 4))]) : 'Pas de données.', ['rows' => $rows]);
    }

    // ── combien d'ancêtres, de générations
    // (« combien d'ancêtres sont nés à Lille », « … étaient boulangers », « … avant 1800 » : le compte de la liste, plus bas)
    if (preg_match('/\bcombien\b/', $t) && preg_match('/\b(ancetres|generations|aieux|ascendants)\b/', $t) && (preg_match('/\bgenerations?\b/', $t) || !preg_match('/\b(nee?s?|morte?s?|decedee?s?|mariee?s?|baptisee?s?|inhumee?s?|etaient|etait|exercaient|habitaient|vivaient|avant|apres|entre|siecle)\b/', $t))) {
        // la personne citée (« combien d'ancêtres a Jean MARTIN », « … a Louis ») ; sinon la personne de départ, en le disant
        $who = qm_pick_person($pdo, $q, $personId);
        if (!empty($who['ask'])) { return qm_ask_which($pdo, $who, 'ancêtres'); }
        $cited = !empty($who['id']); $root = $cited ? (int) $who['id'] : qm_root($pdo);
        $rootName = $root && isset($all[$root]) ? qm_name($all[$root]) : '';
        $anc = $root ? h_ancestors($pdo, $root, 40, true) : []; unset($anc[$root]); $by = [];
        foreach ($anc as $g) { $by[$g - 1] = ($by[$g - 1] ?? 0) + 1; } // h_ancestors : 2 = parents → génération 1
        ksort($by); $distinct = count($anc);
        $slots = function_exists('sosa_positions') ? count(sosa_positions($pdo, $root, 200000)['positions'] ?? []) - 1 : $distinct; // implexe : un même ancêtre à plusieurs places
        $names = [1 => 'parents', 2 => 'grands-parents', 3 => 'arrière-grands-parents', 4 => 'arrière-arrière-grands-parents'];
        $rows = []; foreach ($by as $g => $n) { $exp = 1 << $g; $rows[] = ['ids' => [], 'label' => 'Génération ' . ($g + 1) . ' — ' . ($names[$g] ?? "{$exp} ancêtres possibles"), 'value' => "{$n} / {$exp} (" . round($n / $exp * 100) . ' %)']; }
        $forWho = $cited ? $rootName : ($rootName !== '' ? "la personne de départ ({$rootName})" : 'la personne de départ');
        $implexe = $slots - $distinct;
        if (function_exists('qi_fr') && !qi_fr()) { // 🌐
            $rows = []; foreach ($by as $g => $n) { $exp = 1 << $g; $rows[] = ['ids' => [], 'label' => i18n_t('Génération {g} — {name}', ['g' => $g + 1, 'name' => isset($names[$g]) ? i18n_t($names[$g]) : i18n_t('{n} ancêtres possibles', ['n' => $exp])]), 'value' => "{$n} / {$exp} (" . round($n / $exp * 100) . ' %)']; }
            $forWhoT = $cited ? $rootName : i18n_t('la personne de départ ({name})', ['name' => $rootName]);
            return qm_answer(['ancêtres trouvés par génération', $cited ? i18n_t('ancêtres de {name}', ['name' => $rootName]) : i18n_t('pour la personne de départ : {name}', ['name' => $rootName])],
                $by ? i18n_t('{who} : {n} ancêtre(s) connu(s) sur {g} génération(s)', ['who' => qm_ucfirst($forWhoT), 'n' => $distinct, 'g' => count($by)]) . ' (' . ($implexe > 0 ? i18n_t('{n} place(s) occupée(s) par un même ancêtre : implexe', ['n' => $implexe]) : i18n_t('sans implexe')) . ').' : i18n_t('Aucun ancêtre connu pour {who}.', ['who' => $forWhoT]),
                ['rows' => $rows]);
        }
        return qm_answer(['ancêtres trouvés par génération', $cited ? 'ancêtres ' . qm_de($rootName) : "pour la personne de départ : {$rootName}"],
            $by ? qm_ucfirst($forWho) . ' : ' . qm_n($distinct, 'ancêtre connu', 'ancêtres connus') . ' sur ' . qm_n(count($by), 'génération', 'générations') . ' (' . ($implexe > 0 ? qm_n($implexe, 'place occupée', 'places occupées') . ' par un même ancêtre : implexe' : 'sans implexe') . ').' : 'Aucun ancêtre connu pour ' . $forWho . '.',
            ['rows' => $rows]);
    }

    // ── nés tel jour / tel mois (« nés un 25 décembre », « nés en mai »)
    $MO = '(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)';
    if (preg_match('/\b(nee?s?|naissances?|marie(?:e|s|es)?|mariages?|morte?s?|deces|decede(?:e|s|es)?)\b.*?\b(?:(entre|de|du mois de|depuis) )?(?:les mois de |le mois de |en )?((?<!\d )' . $MO . '(?:(?: ?,| et| ou| a| au mois de| jusqu en) ?(?:en |d |de )?' . $MO . ')+)\b(?! \d{4})/', $t, $m) && !preg_match('/\d (?:' . $MO . ')\b/', $m[3])) {
        // « nés en janvier, février ou mars », « nés entre janvier et mars » (« entre novembre et février » passe par le Nouvel An)
        $names = array_map(static fn($x) => strtolower(ascii_fold($x)), QM_MONTHS); preg_match_all('/' . $MO . '/', $m[3], $mm);
        $mons = array_values(array_unique(array_map(static fn($x) => (int) array_search($x, $names, true), $mm[0])));
        if (count($mons) === 2 && (in_array($m[2], ['entre', 'depuis'], true) || preg_match('/ (?:a|jusqu en) /', $m[3]))) { [$a, $b] = $mons; for ($mons = [$a]; $a !== $b;) { $a = $a % 12 + 1; $mons[] = $a; } }
        $evt = preg_match('/^(morte?s?|deced|deces)/', $m[1]) ? 'd' : (str_starts_with($m[1], 'mari') ? 'm' : 'b'); $ids = [];
        if ($evt === 'm') { foreach (qm_couples($pdo) as $c) { if ($c['md'] && in_array((int) substr($c['md'], 5, 2), $mons, true)) { array_push($ids, ...array_filter([$c['a'], $c['b']])); } } }
        else { foreach ($kept() as $id => $p) { $d = $p[$evt . 'd']; if ($d && in_array((int) substr($d, 5, 2), $mons, true)) { $ids[] = $id; } } }
        $ids = array_values(array_unique($ids)); $n = count($ids); $fr = !function_exists('qi_fr') || qi_fr();
        $lab = i18n_t(['b' => 'naissance', 'd' => 'décès', 'm' => 'mariage'][$evt]) . ' ' . implode(', ', array_map(static fn($x) => $fr ? 'en ' . QM_MONTHS[$x] : qi_month_in($x), $mons));
        return qm_answer(array_merge([$lab], $fl), $n < 1 ? 'Aucune personne.' : ($fr ? $n . ($n < 2 ? ' personne.' : ' personnes.') : i18n_t('{n} personne(s).', ['n' => $n])), ['ids' => $ids]);
    }
    if (preg_match('/\b(nee?s?|naissances?|marie(?:e|s|es)?|morte?s?|decede(?:e|s|es)?)\b.*?\b(?:un |le |en )?(?:(\d{1,2})(?:er)? )?(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b(?! \d{4})/', $t, $m)) {
        $mon = array_search($m[3], array_map(static fn($x) => strtolower(ascii_fold($x)), QM_MONTHS), true); $day = ($m[2] ?? '') !== '' ? (int) $m[2] : 0;
        $evt = preg_match('/^(morte?s?|decede)/', $m[1]) ? 'd' : (str_starts_with($m[1], 'mari') ? 'm' : 'b'); $ids = [];
        if ($evt === 'm') { foreach (qm_couples($pdo) as $c) { if ($c['md'] && (int) substr($c['md'], 5, 2) === $mon && (!$day || (int) substr($c['md'], 8, 2) === $day)) { array_push($ids, ...array_filter([$c['a'], $c['b']])); } } }
        else { foreach ($kept() as $id => $p) { $d = $p[$evt . 'd']; if ($d && (int) substr($d, 5, 2) === $mon && (!$day || (int) substr($d, 8, 2) === $day)) { $ids[] = $id; } } }
        $lab = ($day ? 'le ' . ($day === 1 ? '1er' : $day) . ' ' : 'en ') . QM_MONTHS[$mon];
        if (function_exists('qi_fr') && !qi_fr()) { // 🌐
            $labT = $day ? i18n_t('le {date}', ['date' => trim((string) preg_replace('/(?:\s+de)?\s*2000\.?(?:\s+(?:року|р\.))?\s*/u', ' ', qi_date(sprintf('2000-%02d-%02d', $mon, $day))))]) : qi_month_in((int) $mon);
            $n = count(array_unique($ids));
            return qm_answer(array_merge([i18n_t(['b' => 'naissance', 'd' => 'décès', 'm' => 'mariage'][$evt]) . ' ' . $labT], $fl), $n < 1 ? 'Aucune personne.' : i18n_t('{n} personne(s).', ['n' => $n]), ['ids' => array_values(array_unique($ids))]);
        }
        return qm_answer(array_merge([['b' => 'naissance', 'd' => 'décès', 'm' => 'mariage'][$evt] . ' ' . $lab], $fl), (($n = count(array_unique($ids))) < 1 ? 'Aucune personne.' : ($n < 2 ? "{$n} personne." : "{$n} personnes.")), ['ids' => array_values(array_unique($ids))]);
    }
    // ── les animaux (« qui sont les animaux », « combien d'animaux ») : fiches « animal », comptées à part des personnes
    if ($animals && preg_match('/\b(qui|quels?|quelles?|combien|liste|montre|donne|sont)\b/', $t)) {
        $ids = array_keys($kept());
        return qm_answer(array_merge(['animaux'], $fl), $ids ? (function_exists('qi_fr') && !qi_fr() ? i18n_t('{n} animal(aux) dans la base.', ['n' => count($ids)]) : qm_n(count($ids), 'animal', 'animaux') . ' dans la base.') : 'Aucun animal dans la base (une fiche devient « animal » depuis l’outil Animaux).', ['ids' => $ids]);
    }
    return null;
}

/* ═════════ Les questions à plusieurs morceaux ═════════
 *  - une parenté à plusieurs maillons, dans l'ordre : « les enfants du frère de ma mère », « la mère du père de la femme de Jean Durand » ;
 *  - une parenté croisée avec un filtre que lisent les calculs : « les enfants de Petrus nés après le 1er janvier 1870 » ;
 *  - deux événements : « né et mort à Lille », « nés à Lille et morts à Verdun », « né ou mort à Lille » ;
 *  - une exclusion : « laboureurs mais pas tisserands », « sauf ceux de Lille », « qui ne sont pas laboureurs », « ni … ni … » ;
 *  - « Je n’ai pas tenu compte de : … » : un mot important qui n'a servi à rien est dit, une seule fois.
 * Chaque morceau est posé au même moteur (qs_sub), puis les listes sont réunies ou croisées. Un morceau qui n'est pas compris est dit :
 * mieux vaut « je n'ai pas compris cette partie » qu'une liste fausse. */

/** la profondeur des sous-questions : 0 = la question posée, 1 et plus = un morceau (seuls les numéros des fiches sont alors lus) */
function qs_depth(?int $set = null): int { static $d = 0; if ($set !== null) { $d = max(0, $set); } return $d; }

/** un morceau de question posé au moteur : ['ids' => toutes les fiches, 'understood', 'ignored', 'via'] ; null s'il n'est pas compris ou ne donne pas une liste */
function qs_sub(PDO $pdo, string $q, int $personId = 0, string $placeKey = ''): ?array
{
    if (qs_depth() >= 5 || trim($q) === '') { return null; }
    qs_depth(qs_depth() + 1);
    try { $r = ask_question_fr($pdo, trim($q), $personId, $placeKey); }
    catch (RuntimeException $_) { return null; }
    finally { qs_depth(qs_depth() - 1); }
    if (!empty($r['place_choices'])) { return ['_place' => $r, 'ids' => [], 'understood' => [], 'ignored' => [], 'via' => '', 'homonyms' => []]; } // « laquelle de ces communes ? » : la question est posée telle quelle
    if (!empty($r['_refused']) || !is_array($r['_ids'] ?? null)) { return null; }
    return ['ids' => array_values(array_unique(array_map('intval', $r['_ids']))), 'understood' => $r['understood'] ?? [], 'ignored' => $r['ignored'] ?? [], 'via' => $r['_via'] ?? '', 'homonyms' => $r['homonyms'] ?? []];
}

/** « je n'ai pas compris cette partie » : aucune liste plutôt qu'une liste fausse */
function qs_refuse(string $part, array $understood = []): array
{
    $part = trim((string) preg_replace('/^[\s,;:]+|[\s,;:?!.]+$/u', '', $part));
    return ['understood' => $understood, 'answer' => i18n_t('Je n’ai pas compris cette partie : « {x} ». Je ne réponds donc pas par une liste qui serait fausse.', ['x' => qs_show($part)]), 'criteria' => null, 'homonyms' => [], 'count' => 0, 'people' => [], 'rows' => [], 'facts' => [], 'ids' => [], '_refused' => true, 'ignored' => [$part]];
}
/** un morceau de la question montré avec les mots de la personne (question traduite) */
function qs_show(string $s): string { return function_exists('qi_back') && ($m = qi_current_map()) ? qi_back($s, $m) : $s; }

/** la réponse d'une liste : « combien » donne le compte */
function qs_count_answer(string $q, int $n): string
{
    return preg_match('/\bcombien\b/', strtolower(ascii_fold($q))) ? ($n === 1 ? i18n_t('1 fiche répond à la question.') : i18n_t('{n} fiches répondent à la question.', ['n' => $n])) : '';
}

/** le texte de la question entre deux places du texte replié (qf_fold_map) */
function qs_cut(string $q, array $map, int $from, ?int $to = null): string
{
    $a = $map[$from][0] ?? strlen($q); $b = $to === null ? strlen($q) : ($map[$to][0] ?? strlen($q));
    return $b > $a ? substr($q, $a, $b - $a) : '';
}

/** les métiers connus (liste de l'app et métiers de la base), au masculin singulier */
function qs_occupations(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null && $memo[0] === spl_object_id($pdo)) { return $memo[1]; }
    $o = []; foreach (QUESTION_OCCUPATIONS as $x) { $o[q_base($x)] = true; }
    try { foreach ($pdo->query("SELECT DISTINCT lower(trim(occupation)) FROM persons WHERE trim(COALESCE(occupation,''))<>'' LIMIT 3000")->fetchAll(PDO::FETCH_COLUMN) as $x) { $f = preg_split('/[\s,;\/]+/u', (string) $x)[0] ?? ''; if (mb_strlen($f) >= 4) { $o[q_base($f)] = true; } } } catch (Throwable $_) {}
    $memo = [spl_object_id($pdo), $o];
    return $o;
}

/* ─── les réécritures simples ─── */

/** « ai-je des cousins », « à quel âge se mariait-on », « né aujourd'hui », « nés 1914-1918 » → les tournures que les règles lisent ; ['q', 'notes'] */
function qs_prepare(PDO $pdo, string $q): array
{
    $notes = [];
    if (function_exists('qt_prepare')) { $q = qt_prepare($pdo, $q); } // « De qui X est-il le fils ? », « X est-il mort ? » (lib/question_tours.php)
    $rep = static function (string $re, string|callable $to) use (&$q): bool { $x = is_callable($to) ? preg_replace_callback($re, $to, $q, 1, $n) : preg_replace($re, $to, $q, 1, $n); if ($n && $x !== null) { $q = trim((string) preg_replace('/\s+/u', ' ', $x)); return true; } return false; };
    $L = '(?<![\p{L}\p{M}])'; $R = '(?![\p{L}\p{M}])';
    $kin = '((?:arri[eè]re|grand|petit|petite|beau|belle|demi|beaux|belles|grands|petits|petites)?s?[- ]?(?:cousin|cousine|oncle|tante|neveu|neveux|ni[eè]ce|fr[eè]re|s[oœ]e?ur|enfant|fils|fille|parent|p[eè]re|m[eè]re|gendre|filleul|filleule|parrain|marraine|descendant|conjoint|mari|femme|[eé]poux|[eé]pouse)s?' . $R . '(?:\s+et\s+(?:de\s+|des\s+)?(?:s[oœ]e?urs|cousines|tantes|ni[eè]ces|filles)' . $R . ')?)';
    // une question traduite sans ses petits mots (« die Brüder meiner Mutter » → « frères mes mères ») : le « de » revient
    $rep('/' . $L . 'mes\s+femmes?' . $R . '/iu', 'ma femme') || $rep('/' . $L . 'mes\s+(?:hommes?|mari|époux)' . $R . '/iu', 'mon mari');
    for ($i = 0; $i < 4 && $rep('/' . $L . $kin . '\s+(mes|ma|mon)\s+(?=' . $kin . ')/iu', '$1 de $2 '); $i++) {}
    if (function_exists('qi_current_map') && qi_current_map()) { // « die Mutter des Vaters der Frau von … », « ojciec Jana … » : le génitif sans « de »
        for ($i = 0; $i < 4 && $rep('/' . $L . $kin . '\s+(?=' . $kin . $R . '(?:\s+(?:de|du|des)' . $R . '|\s+\p{Lu}))/iu', '$1 de '); $i++) {}
        $rep('/^(\W*(?:(?:qui|est|sont|était|étaient|les|la|le|quand|où|né|mort|combien|de)\s+)*)(?i:' . $kin . ')\s+(?=\p{Lu}[\p{L}\'’-]+(?:\s+\p{Lu}|\W*$))/u', '$1$2 de ');
    }
    // « que faisait Petrus Mazaud », « que sait-on de Jean Durand » : sa fiche en quelques mots
    $rep('/^\W*(?:que|qu[\'’]\s*est-ce\s+que|qu[\'’])\s*(?:sait-on|sais-tu|savons-nous|faisait|fait|a\s+fait|faisaient)\s+(?:de\s+|d[\'’]\s*|sur\s+|dans\s+la\s+vie\s+)?(?=\p{Lu})/u', 'qui est ') || $rep('/^\W*[QT]ue\s+(?:sait-on|sais-tu|savons-nous|faisait|fait|a\s+fait|faisaient)\s+(?:de\s+|d[\'’]\s*|sur\s+)?(?=\p{Lu})/u', 'qui est ');
    // « ai-je des cousins ? », « est-ce que j'ai un oncle », « combien de cousins ai-je », « combien j'ai de cousins »
    $have = '(?:ai-je|ai\s+je|est-ce\s+que\s+j[\'’]\s*ai|j[\'’]\s*ai)';
    if (!$rep('/^\W*' . $have . '\s+(?:encore\s+|eu\s+|beaucoup\s+)*(?:des|de|un|une|d[\'’])\s*' . $kin . '/iu', 'mes $1')) {
        $rep('/^\W*combien\s+(?:de\s+|d[\'’]\s*)' . $kin . '((?:\s+[\p{L}\'’-]+){0,3}?)\s+' . $have . $R . '/iu', 'combien mes $1$2') || $rep('/^\W*combien\s+' . $have . '\s+(?:eu\s+)?(?:de\s+|d[\'’]\s*)' . $kin . '/iu', 'combien mes $1');
    }
    // « combien d'enfants avait le frère de ma mère » : les enfants du frère, pas ceux de la mère
    $rep('/' . $L . 'combien\s+(?:de\s+|d[\'’]\s*)' . $kin . '\s+(?:a|ont|avait|avaient|eut|eurent)(?:-t-(?:il|elle)s?|-(?:il|elle)s?)?' . $R . '(?:\s+eus?)?\s+(?=(?:(?:le|la|les|mon|ma|mes)\s+|l[\'’]\s*)' . $kin . ')/iu', 'combien $1 de ');
    // « le frère de ma mère a-t-il des enfants » : ceux du frère
    $rep('/^\W*(?:est-ce\s+que\s+)?((?:(?:mon|ma|mes)\s+' . $kin . '|(?:(?:le|la|les)\s+|l[\'’]\s*)' . $kin . '\s+(?:de|du|des|d[\'’]).{2,80}?))\s+(?:a|ont|avait|avaient)(?:-(?:t-)?(?:ils?|elles?))?\s+(?:eus?\s+)?(?:des|de|d[\'’]|une?)\s*' . $kin . '\W*$/iu', 'les $4 de $1');
    // « à quel âge se mariait-on », « à quel âge mourait-on », « … avait-on son premier enfant » : une moyenne
    $rep('/' . $L . '(?:[àa]\s+)?quel\s+[âa]ge\s+(?:(?:on\s+)?se\s+mari(?:ait|aient|e|ent)' . $R . '|(?:on\s+)?s[\'’]\s*[ée]pous(?:ait|aient)' . $R . ')(?:\s*-\s*(?:on|ils|elles))?/iu', 'âge moyen au mariage')
        || $rep('/' . $L . '(?:[àa]\s+)?quel\s+[âa]ge\s+(?:on\s+)?(?:mour(?:ait|aient)|meur(?:t|ent)|d[ée]c[ée]d(?:ait|aient))' . $R . '(?:\s*-\s*(?:on|ils|elles))?/iu', 'âge moyen au décès')
        || $rep('/' . $L . '(?:[àa]\s+)?quel\s+[âa]ge\s+(?:on\s+)?(?:avait|avaient|a|ont)' . $R . '(?:\s*-\s*(?:on|ils|elles))?\s+(?:(?:eu\s+)?(?:son|leur|un|le)\s+)premier\s+enfant/iu', 'âge moyen au premier enfant');
    // « né aujourd'hui », « mort hier » : ce jour-là, toutes les années ; « cette année », « l'an dernier », « ce mois-ci »
    $f = strtolower(ascii_fold($q));
    if (preg_match('/\b(nee?s?|naissances?|morte?s?|decedee?s?|deces|mariee?s?|mariages?|baptis\w+)\b/', $f) && !preg_match('/\b(ages?|aurait|auraient|vivants?|vivantes?|en vie|encore|jusqu)\b/', $f)) {
        $day = static function (string $by, string $said) use (&$notes): string { $d = new DateTime($by); $n = (int) $d->format('j'); $m = (int) $d->format('n'); $fr = ($n === 1 ? '1er' : $n) . ' ' . QM_MONTHS[$m]; $notes[] = i18n_t('« {a} » : ce jour-là ({b}), toutes les années', ['a' => qs_show($said), 'b' => !function_exists('qi_fr') || qi_fr() ? $fr : sprintf('%02d/%02d', $n, $m)]); return " un {$fr}"; };
        $rep('/\s+(?:un\s+jour\s+comme\s+|le\s+jour\s+d[\'’]\s*|d[\'’]\s*)?(aujourd[\'’ ]?hui)' . $R . '/iu', static fn($m) => $day('today', $m[1]))
            || $rep('/\s+(avant-hier)' . $R . '/iu', static fn($m) => $day('-2 days', $m[1])) || $rep('/\s+(hier)' . $R . '/iu', static fn($m) => $day('yesterday', $m[1])) || $rep('/\s+(demain)' . $R . '/iu', static fn($m) => $day('tomorrow', $m[1]));
        $rep('/' . $L . '(?:en\s+)?cette\s+ann[ée]e' . $R . '/iu', 'en ' . date_ici('Y')) || $rep('/' . $L . '(?:l[\'’]\s*an(?:n[ée]e)?\s+(?:derni[eè]re?|pass[ée]e?))' . $R . '/iu', 'en ' . ((int) date_ici('Y') - 1));
        $rep('/' . $L . '(?:pendant\s+|dans\s+)?ce\s+mois(?:-ci)?' . $R . '/iu', 'en ' . QM_MONTHS[(int) date_ici('n')]);
    }
    // « nés 1914-1918 », « nés en 1850-1860 » : deux années (« la guerre de 1914-1918 » et « morts en 1914-1918 » restent la guerre)
    if (preg_match('/\b(nee?s?|naissances?|baptis\w+|baptemes?|mariee?s?|mariages?|morte?s?|decedee?s?|deces)\b/', $f, $ev)) {
        $q = (string) preg_replace_callback('/(guerre\s+(?:mondiale\s+)?(?:de\s+)?)?(?<![\d\p{L}])(?:en\s+|de\s+|entre\s+|pendant\s+|dans\s+)?(\d{4})\s*[-–—]\s*(\d{4})(?!\d)/iu', static fn($m) => $m[1] !== '' || (int) $m[2] > (int) $m[3] || (preg_match('/^(mort|dece)/', $ev[1]) && in_array($m[2] . $m[3], ['19141918', '19391945'], true)) ? $m[0] : "entre {$m[2]} et {$m[3]}", $q);
    }
    // « morts 1914-1918 », « gestorben 1914-1918 » (« mort la grande guerre ») : les morts de la guerre, pas les vivants pendant la guerre
    $rep('/' . $L . '((?:morte?s?|d[ée]c[ée]d[ée]e?s?|d[ée]c[èe]s))\s+(?:(1914\s*[-–—]\s*1918|1939\s*[-–—]\s*1945)|(?:de\s+|à\s+|dans\s+)?(?=la\s+(?:grande|premi[èe]re|seconde|deuxi[èe]me)\s+guerre))/iu', static fn($m) => $m[1] . (isset($m[2]) && $m[2] !== '' ? ' en ' . $m[2] : ' pendant '));
    return ['q' => $q, 'notes' => $notes];
}

/* ─── la parenté à plusieurs maillons ─── */

/** les personnes dont le nom contient tous ces mots (au moins un prénom et un nom), les plus courts noms d'abord */
function qs_named(PDO $pdo, array $words): array
{
    static $memo = null; $part = ['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'van', 'von', 'der'];
    $key = spl_object_id($pdo) . ':' . qm_turn();
    if ($memo === null || $memo[0] !== $key) { $memo = [$key, ...(function_exists('calc_cached') ? calc_cached($pdo, 'qm_name_words', ['persons'], [], static fn() => qm_name_words($pdo, $part)) : qm_name_words($pdo, $part))]; }
    [, $people, $idx] = $memo;
    $words = array_values(array_diff($words, $part)); if (count($words) < 2) { return []; }
    $cand = null; foreach (array_unique($words) as $w) { $l = $idx[$w] ?? []; if ($cand === null || count($l) < count($cand)) { $cand = $l; } }
    $hits = [];
    foreach ($cand ?? [] as $k) { $p = $people[$k]; if (!array_diff($words, array_merge($p[1], $p[2])) && array_intersect($words, $p[1]) && array_intersect($words, $p[2])) { $hits[] = [$p[0], count($p[1]) + count($p[2])]; } }
    usort($hits, static fn($a, $b) => $a[1] <=> $b[1] ?: $a[0] <=> $b[0]);
    return array_column(array_filter($hits, static fn($h) => $h[1] === $hits[0][1]), 0);
}

/** la personne écrite au début de ce texte : ['ids' (homonymes compris), 'len' => octets lus, 'loose' => nom écrit autrement], ou null */
function qs_name_at(PDO $pdo, string $tail): ?array
{
    if (!preg_match_all('/[\p{L}\p{M}\p{N}]+/u', $tail, $m, PREG_OFFSET_CAPTURE)) { return null; }
    $tok = array_slice($m[0], 0, 8); $lead = strlen($tail) - strlen(ltrim($tail));
    if ($tok[0][1] > $lead) { return null; } // autre chose avant le nom
    $part = ['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'van', 'von', 'der', 'et', 'ou', 'a', 'en'];
    $fold = array_map(static fn($t) => fold_lower($t[0]), $tok);
    for ($j = count($tok) - 1; $j >= 1; $j--) {
        if (in_array($fold[$j], $part, true) || in_array($fold[0], ['et', 'ou', 'a', 'en'], true)) { continue; }
        $ids = qs_named($pdo, array_slice($fold, 0, $j + 1));
        if ($ids) { return ['ids' => $ids, 'len' => $tok[$j][1] + strlen($tok[$j][0]), 'loose' => '']; }
    }
    if (function_exists('qp_loose_person') && ($lp = qp_loose_person($pdo, $tail)) && str_starts_with(ltrim($tail), $lp['text'])) { return ['ids' => $lp['homonyms'] ?: [$lp['id']], 'len' => $lead + strlen($lp['text']), 'loose' => $lp['text']]; }
    // un prénom seul (« la sœur de Louis »)
    if (mb_strlen($tok[0][0]) >= 3 && preg_match('/^\p{Lu}/u', $tok[0][0]) && preg_match('/^\s*([\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*)/u', $tail, $w) && ($ids = question_first_name_ids($pdo, $w[1]))) { return ['ids' => $ids, 'len' => strlen($w[0]), 'loose' => '', 'first' => $w[1]]; }
    return null;
}

/** les mots de parenté, avec les cousins (que question_special lit à part) */
function qs_kin_table(): array
{
    static $t = null;
    return $t ??= ['arriere arriere grands? parents?|trisaieux' => ['gg_grandparents', '', ['arrière-arrière-grand-parent', 'arrière-arrière-grands-parents']], 'arriere arriere grands? peres?|trisaieuls?' => ['gg_grandparents', 'male', ['arrière-arrière-grand-père', 'arrière-arrière-grands-pères']],
        'arriere arriere grands? meres?|trisaieules?' => ['gg_grandparents', 'female', ['arrière-arrière-grand-mère', 'arrière-arrière-grands-mères']], 'arriere arriere petite?s? enfants?' => ['gg_grandchildren', '', ['arrière-arrière-petit-enfant', 'arrière-arrière-petits-enfants']],
        'arriere arriere petits? fils' => ['gg_grandchildren', 'male', ['arrière-arrière-petit-fils', 'arrière-arrière-petits-fils']], 'arriere arriere petites? filles?' => ['gg_grandchildren', 'female', ['arrière-arrière-petite-fille', 'arrière-arrière-petites-filles']],
        'cousine?s? germaine?s?' => ['cousins1', '', ['cousin germain', 'cousins germains']], 'cousines' => ['cousins', 'female', ['cousine', 'cousines']], 'cousine' => ['cousins', 'female', ['cousine', 'cousines']], 'cousins?' => ['cousins', '', ['cousin', 'cousins']]]
        + QUESTION_RELATIONS + ['femmes(?= (?:de|du|des|d) )' => ['spouses', 'female', ['épouse', 'épouses']]];
}
/** le mot de parenté à cette place du texte replié : [définition, longueur], ou null */
function qs_kin_at(string $t, int $p): ?array
{
    static $re = null; if ($re === null) { $re = []; foreach (qs_kin_table() as $k => $def) { $re['/\G(?:' . $k . ')(?![a-z0-9])/'] = $def; } }
    if ($p > 0 && preg_match('/[a-z0-9]/i', $t[$p - 1] ?? '')) { return null; }
    foreach ($re as $k => $def) { if (preg_match($k, $t, $m, 0, $p)) { return [$def, strlen($m[0])]; } }
    return null;
}

/**
 * La parenté de la question : « les enfants du frère de ma mère » → links = [[enfants], [frère], [mère]] (de gauche à droite), base = la personne
 * citée ou la personne de départ (« ma, mon, mes, moi »). start et end : la place du texte lu (articles compris). null si rien ne se lit ainsi.
 */
function qs_kin_parse(PDO $pdo, string $q, int $chosen = 0): ?array
{
    [$t, $map] = qf_fold_map($q); $n = strlen($t);
    for ($s = 0; $s < $n; $s++) {
        if (($s > 0 && $t[$s - 1] !== ' ') || $t[$s] === ' ' || !($k = qs_kin_at($t, $s))) { continue; }
        $adj = '(premiere?s?|secondes?|seconds?|deuxiemes?|troisiemes?|derniers?|dernieres?|aine|ainee|aines|ainees|cadets?|cadettes?|jeunes?|defunte?s?|feue?)'; $skip = []; // « le premier mari », « le frère aîné » : lu sans l'adjectif, et dit
        $p = $s; $links = []; $base = null; $poss = (bool) preg_match('/(?:^| )(?:mon|ma|mes|notre|nos) $/', substr($t, 0, $s));
        while (true) {
            $alts = [$k[0]]; $p += $k[1];
            while (preg_match('/\G (?:et|ou) (?:(?:les|la|le|l|des|de|du|d|mes|mon|ma|ses) ){0,2}/', $t, $m, 0, $p) && ($k2 = qs_kin_at($t, $p + strlen($m[0])))) { $alts[] = $k2[0]; $p += strlen($m[0]) + $k2[1]; } // « les parents et les enfants de … »
            $links[] = $alts;
            if (preg_match('/\G (' . $adj . '|benjamine?s?|jumeaux?|jumelles?|unique)(?= |$)/', $t, $m, 0, $p)) { $skip[] = qs_cut($q, $map, $p + 1, $p + strlen($m[0])); $p += strlen($m[0]); }
            if ($poss) { $base = ['me' => true]; break; }
            if (!preg_match('/\G (?:de|du|des|d)(?= )/', $t, $m, 0, $p)) { break; }
            $p += strlen($m[0]);
            if (preg_match('/\G (?:mon|ma|mes|notre|nos) /', $t, $m, 0, $p)) { $poss = true; $p += strlen($m[0]); if (preg_match('/\G' . $adj . ' /', $t, $m, 0, $p)) { $skip[] = qs_cut($q, $map, $p, $p + strlen($m[1])); $p += strlen($m[0]); } if (!($k = qs_kin_at($t, $p))) { break; } continue; }
            if (preg_match('/\G +moi(?![a-z0-9])/', $t, $m, 0, $p) && !(($who = qs_name_at($pdo, substr($q, $map[$p][0] ?? strlen($q)))) && $who['loose'] === '' && !isset($who['first']))) { $base = ['me' => true]; $p += strlen($m[0]); break; }
            if (preg_match('/\G (?:(?:tous|toutes) )?(?:les|la|le|l) /', $t, $m, 0, $p) && ($k2 = qs_kin_at($t, $p + strlen($m[0])))) { $p += strlen($m[0]); $k = $k2; continue; }
            if (preg_match('/\G (?:(?:les|la|le|l) )?' . $adj . ' /', $t, $m, 0, $p) && ($k2 = qs_kin_at($t, $p + strlen($m[0])))) { $skip[] = trim(qs_cut($q, $map, $p + strpos($m[0], $m[1]), $p + strlen($m[0]))); $p += strlen($m[0]); $k = $k2; continue; }
            if (($t[$p] ?? '') === ' ' && ($k2 = qs_kin_at($t, $p + 1))) { $p++; $k = $k2; continue; } // « enfants de frères de … » (question traduite)
            $from = $map[$p][0] ?? strlen($q); $who = qs_name_at($pdo, substr($q, $from));
            if ($who) {
                $base = $who + ['at' => $from]; $e = $from + $who['len'];
                if (preg_match('/\G\s+et\s+(?:de\s+|d[\'’]\s*)?(?=\p{Lu})/u', $q, $m, 0, $e) && ($w2 = qs_name_at($pdo, substr($q, $e + strlen($m[0])))) && $w2['loose'] === '' && !isset($w2['first'])) { $base['two'] = $w2['ids']; $base['len'] += strlen($m[0]) + $w2['len']; } // « les enfants de Jean Durand et Marie Le Gall »
            }
            break;
        }
        if (!$base) { continue; }
        $start = $s; if (preg_match('/(?:(?:tous|toutes) )?(?:les|la|le|l|un|une|des|de|du|d|mon|ma|mes|notre|nos) $/', substr($t, 0, $s), $m)) { $start = $s - strlen($m[0]); }
        $o = ['links' => $links, 'start' => $map[$start][0], 'end' => isset($base['me']) ? ($map[$p][0] ?? strlen($q)) : $base['at'] + $base['len'], 'me' => isset($base['me']), 'loose' => $base['loose'] ?? '', 'homonyms' => [], 'skip' => array_values(array_unique(array_map('trim', $skip)))];
        if (isset($base['me'])) { [$root, $rootName] = qp_root_name($pdo); if (!$root) { return null; } $o['base'] = $root; $o['name'] = $rootName !== '' ? $rootName : question_person_name($pdo, $root); return $o; }
        $ids = $base['ids'];
        if (count($ids) > 1 && isset($base['first']) && !($chosen && in_array($chosen, $ids, true))) { return $o + ['ask' => $ids, 'word' => $base['first']]; }
        $o['base'] = $chosen && in_array($chosen, $ids, true) ? $chosen : $ids[0]; $o['name'] = question_person_name($pdo, $o['base']); if (count($ids) > 1) { $o['homonyms'] = $ids; }
        if (isset($base['two'])) { $o['two'] = (int) $base['two'][0]; $o['name'] .= ' ' . i18n_t('et') . ' ' . question_person_name($pdo, $o['two']); }
        return $o;
    }
    return null;
}

/** un maillon : les proches de toutes ces personnes */
function qs_kin_step(PDO $pdo, array $ids, array $alts): array
{
    $all = qm_people($pdo); $out = [];
    foreach ($alts as $def) {
        [$rel, $gender] = $def; $half = !empty($def[3]);
        foreach ($ids as $id) {
            $r = match ($rel) { 'cousins' => array_keys(qm_cousins($pdo, $id)), 'cousins1' => array_keys(array_filter(qm_cousins($pdo, $id, 1), static fn($d) => $d === 1)), 
                'gg_grandparents', 'gg_grandchildren' => array_merge([], ...array_map(static fn($x) => search_relatives($pdo, $rel === 'gg_grandparents' ? 'parents' : 'children', (int) $x), search_relatives($pdo, $rel === 'gg_grandparents' ? 'great_grandparents' : 'great_grandchildren', $id))), default => search_relatives($pdo, $rel, $id) };
            if ($half) { $mine = h_parents($pdo, $id, true); $r = array_filter($r, static function ($x) use ($pdo, $mine) { $th = h_parents($pdo, (int) $x, true); return count($mine) >= 2 && count($th) >= 2 && count(array_intersect($mine, $th)) < 2; }); }
            foreach ($r as $x) { $x = (int) $x; if (isset($all[$x]) && $all[$x]['kind'] !== 'animal' && ($gender === '' || $all[$x]['gender'] === $gender)) { $out[$x] = true; } }
        }
    }
    return array_keys($out);
}
/** « frère », « frères » : le mot du maillon ; plusieurs (« parents et enfants ») réunis */
function qs_kin_word(array $alts, int $n): string
{
    $tr = function_exists('qi_fr') && !qi_fr();
    return implode(' ' . i18n_t('et') . ' ', array_map(static fn($d) => $tr ? i18n_t($d[2][1], ['n' => $n], 'parenté') : $d[2][$n > 1 ? 1 : 0], $alts));
}
/** « Yves Le Gall », « Yves Le Gall et Anne Le Gall », « 5 personnes : A, B, C… » */
function qs_names(PDO $pdo, array $ids): string
{
    $nm = array_map(static fn($i) => question_person_name($pdo, (int) $i), array_slice($ids, 0, 3));
    return count($ids) > 3 ? implode(', ', $nm) . '…' : (count($nm) > 1 ? implode(', ', array_slice($nm, 0, -1)) . ' ' . i18n_t('et') . ' ' . end($nm) : ($nm[0] ?? ''));
}
/** « enfants de Yves Le Gall » dans la langue de l'app */
function qs_kin_of(string $word, string $names): string { return function_exists('qi_fr') && !qi_fr() ? i18n_t('{what} de {name}', ['what' => $word, 'name' => $names]) : $word . ' ' . qm_de($names); }

/** les personnes au bout de la chaîne : ['ids', 'chips' (chaque étape), 'answer', 'from' (l'avant-dernière étape), 'broken'] */
function qs_kin_resolve(PDO $pdo, array $k): array
{
    $ids = [(int) $k['base']]; $chips = []; $names = $k['name']; $fr = !function_exists('qi_fr') || qi_fr(); $links = array_reverse($k['links']); $last = count($links) - 1;
    if ($k['me']) { $chips[] = i18n_t('« moi » = la personne de départ : {name}', ['name' => $k['name']]); }
    if ($k['loose'] !== '') { $chips[] = i18n_t('« {a} » compris comme {b}', ['a' => $k['loose'], 'b' => $k['name']]); }
    if (isset($k['two'])) { $ids[] = $k['two']; }
    foreach ($links as $i => $alts) {
        $next = qs_kin_step($pdo, $ids, $alts);
        if ($i === 0 && isset($k['two']) && count($alts) === 1 && $alts[0][0] === 'children' && ($both = array_intersect(qs_kin_step($pdo, [$ids[0]], $alts), qs_kin_step($pdo, [$ids[1]], $alts)))) { $next = array_values($both); } // les enfants du couple
        $c = count($next);
        if (!$c) {
            $w = qs_kin_word($alts, 1); $fem = !array_filter($alts, static fn($d) => $d[1] !== 'female' && $d[0] !== 'godmothers');
            $none = $fr ? ($fem ? 'Aucune ' : 'Aucun ') . str_replace(' et ', ' ni ', $w) . ($fem ? ' n’est connue' : ' n’est connu') . " dans l’arbre pour {$names}." : i18n_t('Aucun {kin} connu dans l’arbre pour {name}.', ['kin' => $w, 'name' => $names]);
            $chips[] = qs_kin_of(qs_kin_word($alts, 2), $names);
            return ['ids' => [], 'chips' => $chips, 'answer' => $none, 'names' => $names, 'broken' => true, 'word' => $w];
        }
        if ($i === $last) {
            $w = $fr ? $c . ' ' . (count($alts) > 1 ? ($c > 1 ? 'personnes (' : 'personne (') . qs_kin_word($alts, 2) . ')' : qs_kin_word($alts, $c)) : $c . ' ' . qs_kin_word($alts, $c);
            $chips[] = qs_kin_of(qs_kin_word($alts, 2), $names);
            return ['ids' => $next, 'chips' => $chips, 'answer' => $fr ? "{$names} : {$w}." : i18n_t('{name} : {what}.', ['name' => $names, 'what' => $w]), 'names' => $names, 'broken' => false, 'word' => $w];
        }
        $said = qs_kin_of(qs_kin_word($alts, $c), $names); $names = qs_names($pdo, $next);
        $chips[] = i18n_t('« {a} » = {name}', ['a' => $said, 'name' => $names]);
        $ids = $next;
    }
    return ['ids' => $ids, 'chips' => $chips, 'answer' => '', 'names' => $names, 'broken' => false, 'word' => ''];
}

/** la question sans ses mots d'introduction (« qui sont », « combien de », « quels sont ») : ce qui reste à lire */
function qs_rest(string $s): string
{
    $s = trim((string) preg_replace('/\s+/u', ' ', $s)); $s = trim((string) preg_replace('/[\s?!.,;:]+$/u', '', $s)); $prev = null;
    while ($prev !== $s) { $prev = $s; $s = trim((string) preg_replace('/^(?:[\s,;:?!.]+|(?:qui|que|quels?|quelles?|lesquels|lesquelles|est|sont|[ée]tait|[ée]taient|c[\'’]\s*(?:est|[ée]tait)|combien|y\s+a[- ]t[- ]il|il\s+y\s+a|est-ce\s+que|est-ce\s+qu[\'’]|liste|liste-moi|donne|donne[- ]moi|montre|montre[- ]moi|cherche|trouve|affiche|dis[- ]moi|je\s+(?:veux|cherche|voudrais)|parmi|les|la|le|l[\'’]|des|de|du|d[\'’]|tous|toutes|et|a|ont|avait|avaient|eu|voir|noms?\s+(?:de|des)|la\s+liste|personnes?|gens)(?![\p{L}]))\s*/iu', '', $s)); }
    // la fin laissée par la coupe (« nés à Lille parmi »)
    return trim((string) preg_replace('/(?:\s+(?:parmi|chez|dans|pour|de|des|du|et|que|qui|sont|est))+$/iu', '', $s));
}

/** une parenté à plusieurs maillons (ou « les parents et les enfants de … »), avec le reste de la question croisé ; null si ce n'est pas le cas */
function qs_chain(PDO $pdo, string $q, int $personId, string $placeKey, bool $single = false): ?array
{
    if (!function_exists('qf_fold_map') || !function_exists('qp_root_name')) { return null; }
    $k = qs_kin_parse($pdo, $q, $personId); if (!$k) { return null; }
    $nl = count($k['links']); $multi = (bool) array_filter($k['links'], static fn($a) => count($a) > 1);
    // un seul maillon, ou « les enfants de ma sœur » : les règles d'avant répondent déjà ; ici, seulement le croisement avec un filtre des calculs
    if (!$single && !$multi && !($k['skip'] && $nl > 1) && !isset($k['two']) && !str_starts_with($k['links'][0][0][0], 'gg_') && $nl < ($k['me'] ? 3 : 2)) { return null; }
    $before = substr($q, 0, $k['start']); $rest = $before . ' ' . substr($q, $k['end']);
    $f = ' ' . strtolower(ascii_fold($q)) . ' ';
    if (preg_match('/\b(lien|parente|apparentee?s?|rapport|heritiers?|manqu\w*|chercher|doublons?|jeune fille|meme jour|meme date)\b/', $f)) { return null; } // d'autres règles
    $fact = (bool) preg_match('/^\W*(?:dis[- ]moi\s+|sais[- ]tu\s+)?(?:quand|o[uù]|en\s+quelle\s+ann[ée]e|(?:[àa]\s+)?quel\s+[âa]ge|combien\s+de\s+temps|(?:quelle\s+est\s+)?la\s+date|date)(?![\p{L}])/iu', $q);
    if ($single && $fact) { return null; }
    if (isset($k['ask'])) { return $single ? null : qm_ask_which($pdo, $k, $k['links'][count($k['links']) - 1][0][2][1]); }
    if ($single) {
        $c = qs_rest($rest); if ($c === '') { return null; }
        if (preg_match('/^(?:(?:n[ée]e?s?|morte?s?|mari[ée]e?s?|d[ée]c[ée]d[ée]e?s?|baptis[ée]e?s?|inhum[ée]e?s?)(?![\p{L}]))?\s*(?:(?:en|avant|après|vers|depuis)\s+\d{4}|(?:à|en)\s+\p{Lu}[\p{L}\'’ -]*)?$/iu', $c)) { return null; } // une année, un lieu : les règles d'avant, sans poser la question deux fois
        $s = qs_sub($pdo, $c, 0, $placeKey); if (!$s || !in_array($s['via'], ['special', 'direct', 'suite'], true)) { return null; } // les critères ordinaires (année, lieu, métier) : les règles d'avant
    }
    $r = qs_kin_resolve($pdo, $k); $hom = [];
    if (count($k['homonyms']) > 1) { foreach ($k['homonyms'] as $h) { $hom[] = ['id' => (int) $h, 'name' => question_person_name($pdo, (int) $h), 'life' => person_life_years($pdo, (int) $h), 'chosen' => (int) $h === (int) $k['base']]; } }
    $base = ['homonyms' => $hom, '_via' => 'suite', 'ignored' => $k['skip']];
    if ($r['broken']) { return qm_answer($r['chips'], $r['answer'], $base + ['ids' => []]); }
    if ($fact) { // « quand est né le père de la mère de Sophie » : la question sur la personne trouvée ; plusieurs : leur liste
        $nm = count($r['ids']) === 1 ? qm_name(qm_people($pdo)[$r['ids'][0]]) : '';
        if ($nm !== '' && qm_find_people($pdo, $nm) === [$r['ids'][0]]) {
            array_pop($r['chips']); $said = qs_kin_of(qs_kin_word($k['links'][0], 1), $r['names']);
            return ['_ask' => rtrim($before) . ' ' . $nm . substr($q, $k['end']), '_person' => $r['ids'][0], '_notes' => array_merge($r['chips'], [i18n_t('« {a} » = {name}', ['a' => $said, 'name' => $nm])])];
        }
        return qm_answer($r['chips'], $r['answer'], $base + ['ids' => $r['ids']]);
    }
    $c = qs_rest($rest);
    if ($c === '') { return qm_answer($r['chips'], $r['answer'], $base + ['ids' => $r['ids']]); }
    $s ??= qs_sub($pdo, $c, 0, $placeKey); if (isset($s['_place'])) { return $s['_place']; }
    if (!$s) { return qs_refuse($c, $r['chips']); }
    $ids = array_values(array_intersect($r['ids'], $s['ids'])); $n = count($ids); $all = count($r['ids']); $chips = array_merge($r['chips'], $s['understood']);
    $fr = !function_exists('qi_fr') || qi_fr(); $w = $k['links'][0]; $kw = $fr ? $n . ' ' . (count($w) > 1 ? 'personnes' : qs_kin_word($w, $n)) : $n . ' ' . qs_kin_word($w, $n);
    $ans = $n ? ($fr ? "{$r['names']} : {$kw}, sur {$all}." : i18n_t('{name} : {what}.', ['name' => $r['names'], 'what' => $kw]))
        : ($fr ? "{$r['names']} : {$r['word']} dans l’arbre, mais personne ne répond aux autres critères de la question." : i18n_t('{name} a {what} dans l’arbre, mais aucun ne répond aux autres critères de la question.', ['name' => $r['names'], 'what' => $r['word']]));
    return qm_answer($chips, $ans, ['ignored' => array_values(array_unique(array_merge($k['skip'], $s['ignored'])))] + $base + ['ids' => $ids]);
}

/** « nom de jeune fille de ma mère » : le nom de naissance (celui de la fiche) */
function qs_maiden(PDO $pdo, string $q, int $personId): ?array
{
    if (!preg_match('/(?<![\p{L}])noms?\s+(?:de\s+(?:jeunes?\s+filles?|naissance|famille(?=\s+d(?:e|u|es)?(?![\p{L}])))|des?\s+jeunes?\s+filles?|avant\s+(?:son|leur|le)\s+mariage)(?![\p{L}])\s*/iu', $q, $m, PREG_OFFSET_CAPTURE)) { return null; }
    $tail = trim((string) preg_replace('/[\s?!.]+$/u', '', substr($q, $m[0][1] + strlen($m[0][0]))));
    $tail = (string) preg_replace('/^(?:de\s+|du\s+|des\s+|d[\'’]\s*)/iu', '', $tail); if ($tail === '') { return null; }
    $chips = []; $ids = [];
    $k = qs_kin_parse($pdo, preg_match('/^(?:les|la|le|l[\'’]|mon|ma|mes)/iu', $tail) ? $tail : 'la ' . $tail, $personId);
    if ($k && isset($k['ask'])) { return qm_ask_which($pdo, $k, 'nom de naissance'); }
    if ($k) { $r = qs_kin_resolve($pdo, $k); if ($r['broken']) { return qm_answer($r['chips'], $r['answer'], ['ids' => []]); } $ids = $r['ids']; $chips = $r['chips']; }
    else { $who = qs_name_at($pdo, $tail); if ($who) { $ids = $personId && in_array($personId, $who['ids'], true) ? [$personId] : $who['ids']; } }
    if (!$ids) { return qs_refuse($tail, [i18n_t('nom de naissance')]); }
    // une fiche est toujours au nom de naissance ; le nom entier (jamais le nom de famille seul) : le masquage des vivants retire un nom entier
    $all = qm_people($pdo); $known = []; $none = [];
    foreach (array_slice($ids, 0, 6) as $id) { if (isset($all[$id])) { if (trim($all[$id]['last']) === '') { $none[] = qm_name($all[$id]); } else { $known[] = question_person_name($pdo, (int) $id); } } }
    $say = array_filter([$known ? i18n_t('Nom de naissance : {x}.', ['x' => implode(', ', $known)]) : '', $none ? i18n_t('Le nom de naissance n’est pas connu pour {name}.', ['name' => implode(', ', $none)]) : '']);
    return qm_answer(array_merge([i18n_t('nom de naissance')], $chips), implode(' ', $say), ['ids' => $ids, '_via' => 'suite']);
}

/* ─── deux événements ─── */

/** « né et mort à Lille », « nés à Lille et morts à Verdun », « né ou mort à Lille » : une question par événement, croisées (et) ou réunies (ou) */
function qs_events(PDO $pdo, string $q, int $personId, string $placeKey): ?array
{
    [$t, $map] = qf_fold_map($q);
    $E1 = '(?:nee?s?|morte?s?|decedee?s?|mariee?s?|baptisee?s?|inhumee?s?|enterree?s?)';
    if (preg_match('/^(.*[a-z]{3,} ' . $E1 . ' (?:a|en|au|aux|dans|avant|apres|le|vers|entre) .*?),? (?:et|ou|puis) ((?:les|des) ([a-z]{4,}) ' . $E1 . '(?: .*)?)$/', $t, $g, PREG_OFFSET_CAPTURE) && !preg_match('/\bcombien\b/', $t) && (preg_match('/^(?:hommes|femmes|garcons|filles)$/', $g[3][0]) || isset(qs_occupations($pdo)[q_base($g[3][0])]))) { // « les hommes nés à Lille et les femmes nées à Quimper »
        $A = qs_sub($pdo, qs_cut($q, $map, 0, strlen($g[1][0])), $personId, $placeKey); $B = $A ? qs_sub($pdo, trim((string) preg_replace('/[\s?!.]+$/u', '', qs_cut($q, $map, $g[2][1]))), $personId, $placeKey) : null;
        foreach ([$A, $B] as $x) { if (isset($x['_place'])) { return $x['_place']; } }
        if ($A && $B) { $txt = static fn(array $c): string => implode(', ', array_filter($c['understood'], 'is_string')); return qm_answer([$txt($A) . ' ' . i18n_t('ou') . ' ' . $txt($B)], '', ['ids' => array_values(array_unique(array_merge($A['ids'], $B['ids']))), 'ignored' => array_values(array_unique(array_merge($A['ignored'], $B['ignored']))), '_via' => 'suite']); }
    }
    if (preg_match('/^\W*(?:dis moi |sais tu )?(?:quand|ou |en quelle annee|(?:a )?quel age|combien de temps|la date|date|quelle)\b/', $t)) { return null; }
    $K = ['b' => 'nee?s?|naquit|naquirent', 'd' => 'morte?s?|decedee?s?|mourut|moururent', 'm' => 'mariee?s?', 'c' => 'baptisee?s?', 'i' => 'inhumee?s?|enterree?s?', 'r' => 'habitaient|habitait|vivaient|vivait|residaient|residait|demeuraient|demeurait|domiciliee?s?'];
    if (!preg_match_all('/(?<![a-z0-9])(?:(' . implode(')|(', $K) . '))(?![a-z0-9])/', $t, $mm, PREG_SET_ORDER | PREG_OFFSET_CAPTURE)) { return null; }
    $ev = [];
    foreach ($mm as $m) {
        $w = $m[0][0]; $at = $m[0][1]; if ($w === 'ne' && !preg_match('/[éÉ\x{301}]/u', qs_cut($q, $map, $at, $at + 2)) && preg_match('/\Gne (?:se |s )?(?:sont|est|etai|fu|soi|viv|habit|sav|port|figur)/', $t, $_, 0, $at)) { continue; } // « ne sont pas »
        $ev[] = [array_keys($K)[count($m) - 2], $at, $at + strlen($w)];
    }
    if (count($ev) < 2 || count($ev) > 4) { return null; }
    $head = qs_cut($q, $map, 0, $ev[0][1]); $parts = []; $conn = null;
    foreach ($ev as $i => [$kind, $a, $b]) {
        $word = qs_cut($q, $map, $a, $b); $next = $ev[$i + 1] ?? null;
        if (!$next) { $parts[] = [$kind, $word, trim((string) preg_replace('/[\s?!.]+$/u', '', qs_cut($q, $map, $b)))]; break; }
        $mid = substr($t, $b, $next[1] - $b);
        if (!preg_match('/^(.*?)(?:(?: *, *| )(et|ou|puis|mais aussi)|( *,)) *(?:(?:qui|aussi|ensuite|apres|est|sont|etait|etaient|ete|ont|a|s|se|furent|fut|ceux|celles|les|y) )*$/', $mid, $g)) { return null; }
        $c = ($g[2] ?? '') !== '' ? ($g[2] === 'ou' ? 'ou' : 'et') : null;
        if ($c !== null) { if ($conn !== null && $conn !== $c) { return null; } $conn = $c; }
        $parts[] = [$kind, $word, trim(qs_cut($q, $map, $b, $b + strlen($g[1])))];
    }
    $conn ??= 'et'; // « né à Lille, mort à Verdun » : la virgule seule
    if (count(array_unique(array_column($parts, 0))) === 1) { foreach (array_slice($parts, 0, -1) as $x) { if ($x[2] === '') { return null; } } } // « marié ou s'est marié le plus jeune » : un seul événement
    $lastC = end($parts)[2]; $onlyLast = (bool) preg_match('/^(?:(?:à|a|avant|après|apres|vers|entre)\s+(?:l[\'’]\s*[âa]ge\s+de\s+)?(?:plus\s+de\s+|moins\s+de\s+)?\d{1,3}\s+(?:et\s+\d{1,3}\s+)?ans|pour\s+la\s+france|(?:à|a)\s+la\s+guerre|au\s+combat|au\s+front|jeunes?)/iu', $lastC);
    foreach ($parts as $i => [$kind, , $c]) {
        if ($kind === 'm' && ($c === '' ? $i === count($parts) - 1 : preg_match('/\d\s+ans(?![\p{L}])/u', $c))) { return null; } // « nées à Lille et mariées », « mariés avant 20 ans » : déjà lus (question_famille.php)
        if (preg_match('/^(?:avant|apr[eè]s|en|vers|depuis|à|a|entre|le)$/iu', $c)) { return null; }
    }
    if (preg_match('/\bcombien\b/', $t)) { $head = (string) preg_replace('/^\W*combien\s+(?:de\s+|d[\'’]\s*)?/iu', 'les ', $head); }
    $out = null; $chips = []; $ign = []; $same = count(array_unique(array_column($parts, 0))) === 1;
    foreach ($parts as $i => [$kind, $word, $c]) {
        if ($c === '' && $i < count($parts) - 1) { if ($onlyLast) { continue; } for ($j = $i + 1; $j < count($parts) && $c === ''; $j++) { $c = $parts[$j][2]; } }
        $s = qs_sub($pdo, trim($head . ' ' . $word . ' ' . $c), $personId, $placeKey); if (isset($s['_place'])) { return $s['_place']; }
        if (!$s) { return qs_refuse(trim($word . ' ' . $c), array_values(array_unique($chips))); }
        $chips[] = $s['understood']; $ign = array_merge($ign, $s['ignored']);
        $out = $out === null ? $s['ids'] : ($conn === 'ou' || $same ? array_values(array_unique(array_merge($out, $s['ids']))) : array_values(array_intersect($out, $s['ids'])));
    }
    if ($out === null || !$chips) { return null; }
    // ce qui est commun d'abord (« hommes »), puis un morceau par événement (« naissance ou baptême, lieu : Lille »)
    $chips = array_map(static fn($c) => array_values(array_filter($c, 'is_string')), $chips); $common = count($chips) > 1 ? array_values(array_intersect(...$chips)) : []; $u = $common; $shared = [];
    foreach ($chips as $c) { $own = array_values(array_diff($c, $common)); if ($own) { $shared[] = $own; } }
    $pieces = []; foreach ($shared as $own) { $pieces[] = implode(', ', $own); }
    if ($pieces) { $u[] = implode($conn === 'ou' || $same ? ' ' . i18n_t('ou') . ' ' : ' ' . i18n_t('et') . ' ', $pieces); }
    return qm_answer($u, qs_count_answer($q, count($out)), ['ids' => $out, 'ignored' => array_values(array_unique($ign)), '_via' => 'suite']);
}

/* ─── les exclusions ─── */

/** les métiers écrits à partir de cette place (« tisserands et meuniers ») : [mots, fin], ou [[], début] */
function qs_occ_list(PDO $pdo, string $t, array $map, string $q, int $p): array
{
    $occ = qs_occupations($pdo); $out = [];
    while (preg_match('/\G *(?:(?:et|ou|ni|,) *)?(?:pas )?(?:(?:les|des|de|du|un|une|d|la|le|l) )?([a-z]{4,})(?![a-z0-9])/', $t, $m, PREG_OFFSET_CAPTURE, $p)) {
        if (!isset($occ[q_base($m[1][0])]) || ($out && !preg_match('/^ *(?:et|ou|ni|,)/', $m[0][0]))) { break; }
        $out[] = qs_cut($q, $map, $m[1][1], $m[1][1] + strlen($m[1][0])); $p = $m[0][1] + strlen($m[0][0]);
    }
    return [$out, $p];
}

/** « laboureurs mais pas tisserands », « les hommes sauf les laboureurs », « sauf ceux de Lille », « qui ne sont pas laboureurs », « ni … ni … » */
function qs_exclusion(PDO $pdo, string $q, int $personId, string $placeKey): ?array
{
    [$t, $map] = qf_fold_map($q); $head = null; $terms = []; $tail = ''; $said = '';
    $evRe = 'nee?s?|morte?s?|decedee?s?|mariee?s?|baptisee?s?|inhumee?s?|enterree?s?';
    if (preg_match('/(?<![a-z0-9])(?:qui )?(?:ne|n) (?:sont|est|etaient|etait|furent|fut) (?:pas|ni)(?= )/', $t, $m, PREG_OFFSET_CAPTURE) || preg_match('/(?<![a-z0-9])ni(?= )/', $t, $m, PREG_OFFSET_CAPTURE)
        || preg_match('/(?:,| )(?:mais|et) (?:(?:qui )?(?:ne |n )(?:sont|est|etaient|etait) pas|pas|non)(?= )(?! (?:' . $evRe . ')(?![a-z0-9]))/', $t, $m, PREG_OFFSET_CAPTURE)) {
        [$list, $end] = qs_occ_list($pdo, $t, $map, $q, $m[0][1] + strlen($m[0][0]));
        if ($list) { $head = trim(qs_cut($q, $map, 0, $m[0][1]) . ' ' . qs_cut($q, $map, $end)); $terms = array_map(static fn($w) => 'les ' . $w, $list); $said = trim(qs_cut($q, $map, $m[0][1], $end)); }
    }
    if ($head === null) {
        if (!preg_match('/(?:,| |^)(?:mais (?:surtout )?pas|sauf|excepte(?:e|s|es)?|hormis|a part|mis a part|a l exception|sans compter|sans(?= (?:les|la|le|l|ceux|celles) (?!enfants?|parents?|dates?|sources?)))(?= )/', $t, $m, PREG_OFFSET_CAPTURE)) {
            if (!preg_match('/ sans(?= )/', $t, $m, PREG_OFFSET_CAPTURE) || !($list = qs_occ_list($pdo, $t, $map, $q, $m[0][1] + strlen($m[0][0])))[0]) { return null; } // « les laboureurs sans les tisserands », « sans tisserands »
        }
        $from = $m[0][1] + strlen($m[0][0]); $tf = substr($t, $from);
        if (preg_match('/^ (?:' . $evRe . ')(?![a-z0-9]).* (?:a|en|au|aux|dans) /', $tf) && str_contains($m[0][0], 'pas')) { return null; } // « mais pas nés à Lille » : déjà lu (qp_negations)
        $head = trim(qs_cut($q, $map, 0, $m[0][1])); $tail = trim((string) preg_replace('/[\s?!.]+$/u', '', qs_cut($q, $map, $from))); $said = trim(qs_cut($q, $map, $m[0][1]));
        $x = trim((string) preg_replace('/^(?:(?:de\s+|des\s+|d[\'’]\s*)?(?:ceux|celles|personnes|gens)(?![\p{L}])\s*(?:qui\s+(?:sont|est|[ée]taient|[ée]tait|ont\s+[ée]t[ée])\s+)?|de(?=\s+(?:les|la|l[\'’]))\s*)/iu', '', $tail));
        // « sauf ceux de Lille », « sauf à Lille », « sauf en 1850 » : le même événement que le début de la question
        $e = preg_match_all('/(?<![a-z0-9])(' . $evRe . ')(?![a-z0-9])/', substr($t, 0, $m[0][1]), $em, PREG_OFFSET_CAPTURE) ? qs_cut($q, $map, end($em[1])[1], end($em[1])[1] + strlen(end($em[1])[0])) : '';
        if (preg_match('/^(?:de|d[\'’])\s*(\p{Lu}.*)$/u', $x, $g) && $tail !== $x) { $x = 'à ' . $g[1]; }
        if (preg_match('/^\d{4}$/', $x)) { $x = 'en ' . $x; }
        if (isset(qp_places($pdo)[qp_key($x)]) && !isset(qp_last_names($pdo)[qp_key($x)])) { $x = 'à ' . $x; }
        if (preg_match('/^(?:à|a|au|aux|en|dans|avant|après|apres|entre|vers)\s/iu', $x)) { $x = ($e !== '' ? $e : 'personnes') . ' ' . $x; }
        $terms = [$x];
    }
    if (preg_match('/(?<![\p{L}])(?:quand|o[uù])(?![\p{L}])/iu', $head)) { return null; }
    $h = qs_rest($head); $chips = [];
    if ($h === '' || preg_match('/^(?:tout\s+le\s+monde|ceux|celles|personnes?|gens)$/iu', $h)) { $A = ['ids' => array_keys(qm_humans($pdo)), 'understood' => [i18n_t('toutes les personnes')], 'ignored' => []]; }
    else { $A = qs_sub($pdo, $head, $personId, $placeKey); if (!$A) { return null; } if (isset($A['_place'])) { return $A['_place']; } }
    $minus = [];
    foreach ($terms as $x) {
        $B = qs_sub($pdo, $x, 0, $placeKey); if (isset($B['_place'])) { return $B['_place']; }
        if ((!$B || $B['ignored']) && count($pc = preg_split('/\s*(?:,|(?<![\p{L}])(?:et|ou|ni)(?![\p{L}]))\s*/iu', $x, -1, PREG_SPLIT_NO_EMPTY)) > 1) { // « sauf Petrus Mazaud et Jean Durand » : chacun
            $B = ['ids' => [], 'understood' => [], 'ignored' => []];
            foreach ($pc as $y) { $b = qs_sub($pdo, $y, 0, $placeKey); if (!$b || $b['ignored'] || isset($b['_place'])) { $B = null; break; } $B['ids'] = array_merge($B['ids'], $b['ids']); $B['understood'] = array_merge($B['understood'], $b['understood']); }
        }
        if (!$B || $B['ignored']) { return qs_refuse($said, $A['understood']); }
        $minus = array_merge($minus, $B['ids']); $chips = array_merge($chips, array_filter($B['understood'], 'is_string'));
    }
    $ids = array_values(array_diff($A['ids'], $minus));
    return qm_answer(array_merge($A['understood'], [i18n_t('sauf : {x}', ['x' => implode(', ', array_unique($chips))])]), qs_count_answer($q, count($ids)), ['ids' => $ids, 'ignored' => $A['ignored'], '_via' => 'suite']);
}

/** « quand se sont mariés Jean Durand et Marie Le Gall » : le mariage de ce couple (pas ceux du premier nommé) */
function qs_wedding(PDO $pdo, string $q): ?array
{
    if (!preg_match('/(?<![\p{L}])(?:mari[ée]e?s?|mariages?|noces|[ée]pous[ée]e?s?)(?![\p{L}])/iu', $q) || !preg_match_all('/(?<![\p{L}\'’-])\p{Lu}[\p{L}\'’-]+/u', $q, $m, PREG_OFFSET_CAPTURE)) { return null; }
    foreach ($m[0] as [$w, $at]) {
        $a = qs_name_at($pdo, substr($q, $at)); if (!$a || isset($a['first']) || $a['loose'] !== '') { continue; }
        $e = $at + $a['len']; if (!preg_match('/\G\s+(?:et|avec|à)\s+(?:de\s+|d[\'’]\s*)?(?=\p{Lu})/u', $q, $g, 0, $e)) { return null; }
        $b = qs_name_at($pdo, substr($q, $e + strlen($g[0]))); if (!$b || isset($b['first']) || $b['loose'] !== '') { return null; }
        if (qs_rest((string) preg_replace('/(?<![\p{L}])(?:quand|o[uù]|date|lieu|en\s+quelle\s+ann[ée]e|se|s[\'’]|mari[ée]e?s?|mariages?|noces|[ée]pous[ée]e?s?|ils|de|du|la|le|les|ont|a|[ée]t[ée]|jour|quel|quelle|ann[ée]e)(?![\p{L}])/iu', ' ', substr($q, 0, $at) . ' ' . substr($q, $e + strlen($g[0]) + $b['len']))) !== '') { return null; } // un autre critère : les règles d'avant
        $s = $pdo->prepare("SELECT f.id, f.partner1_id AS a, f.partner2_id AS b, (SELECT trim(COALESCE(e.date_text,'')||'|'||COALESCE(p.name,'')) FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE e.family_id=f.id AND t.gedcom_tag='MARR' ORDER BY e.id LIMIT 1) AS m FROM families f WHERE (f.partner1_id=? AND f.partner2_id=?) OR (f.partner1_id=? AND f.partner2_id=?)");
        foreach ($a['ids'] as $x) { foreach ($b['ids'] as $y) {
            $s->execute([$x, $y, $y, $x]); $f = $s->fetch(PDO::FETCH_ASSOC); if (!$f) { continue; }
            $v = ['a' => question_person_name($pdo, $x), 'b' => question_person_name($pdo, $y)]; [$d, $pl] = array_map('trim', explode('|', (string) $f['m'] . '|')); if (function_exists('qi_fr') && !qi_fr() && ($iso = exact_date($d))) { $d = qi_date($iso); } $when = implode(', ', array_filter([$d, $pl], 'strlen'));
            return qm_answer([i18n_t('mariage'), $v['a'] . ' ' . i18n_t('et') . ' ' . $v['b']], $when !== '' ? i18n_t('Mariage de {a} et {b} : {x}.', $v + ['x' => $when]) : i18n_t('La date n’est pas connue pour {name}.', ['name' => $v['a'] . ' ' . i18n_t('et') . ' ' . $v['b']]), ['ids' => [$x, $y], '_via' => 'suite']);
        } }
        $v = ['a' => question_person_name($pdo, $a['ids'][0]), 'b' => question_person_name($pdo, $b['ids'][0])];
        return qm_answer([i18n_t('mariage'), $v['a'] . ' ' . i18n_t('et') . ' ' . $v['b']], i18n_t('Aucun mariage de {a} et {b} n’est connu dans l’arbre.', $v), ['ids' => [], '_via' => 'suite']);
    }
    return null;
}

/** la question à plusieurs morceaux, ou null */
function qs_compound(PDO $pdo, string $q, int $personId = 0, string $placeKey = ''): ?array
{
    if (!function_exists('qf_fold_map') || !function_exists('qp_places')) { return null; }
    return (function_exists('qt_direct') ? qt_direct($pdo, $q, $personId) : null) ?? qs_maiden($pdo, $q, $personId) ?? qs_wedding($pdo, $q) ?? qs_exclusion($pdo, $q, $personId, $placeKey) ?? qs_events($pdo, $q, $personId, $placeKey) ?? qs_chain($pdo, $q, $personId, $placeKey);
}

/* ─── « Je n’ai pas tenu compte de : … » ─── */

/** des mots qui ne disent rien de plus, ou que les règles lisent (sans accents) : jamais annoncés comme oubliés */
const QS_SMALL = 'quel quels quelle quelles lesquels lesquelles lequel laquelle dont avec pour dans chez entre avant apres depuis vers pendant durant jusque jusqu parmi leur leurs notre votre nous vous elle elles cette cela ceux celles celui celle comme'
    . ' aussi bien tres tout tous toute toutes autre autres meme memes encore deja donc alors puis ensuite ainsi plus moins environ presque peut etre etes suis sont soient etaient etait etant fut furent sera seront avait avaient ayant avoir aura auront aurait auraient'
    . ' eut eurent fait faire faut veux voudrais voulais aimerais souhaite peux pouvez pourrais pourrait savoir sais connaitre connais trouver trouve trouvent cherche chercher recherche affiche afficher montre montrer montrez donne donner donnez liste lister dire dites parle'
    . ' combien quand comment jour jours mois annee annees siecle siecles date dates debut milieu jamais toujours certains certaines chaque plusieurs quelques nombre total personne personnes gens individus individu fiches fiche arbre base genealogie famille familles'
    . ' membres membre quelqu quelque naissance naissances naquit naquirent mort morte morts mortes deces decede decedee decedes decedees mourut moururent mourir meurent marie mariee maries mariees marier mariage mariages epouse epouses epoux epouser bapteme baptemes baptise'
    . ' baptisee baptises baptisees inhume inhumee inhumes inhumees inhumation inhumations enterre enterree enterres enterrees habite habitait habitaient vivait vivaient vivre vecu vecus vecue vecues vivant vivante vivants vivantes residait residaient residence domicilie'
    . ' domicilies domiciliee domiciliees demeurait demeuraient connu connue connus connues lieu lieux ville villes commune communes village villages homme hommes femme femmes garcon garcons fille filles feminin masculin masculins feminins'
    . ' moyen moyens moyenne moyennes median esperance frequent frequents frequente frequentes courant courants courante courantes repandu repandus repandue portes porte populaire populaires ancien anciens ancienne anciennes vieux vieille vieil jeune jeunes'
    . ' grand grands grande grandes petit petits petite petites long longue longtemps nombreux nombreuse nombreuses premier premiers premiere lointain lointaine lointains tard ecart generation generations implexe palmares classement repartition saison saisons'
    . ' prenom prenoms prenomme prenommes prenommee prenommees nomme nommes nommee nommees appelle appellent appelait appelaient noms patronyme patronymes metier metiers profession professions travail travaille travaillait travaillaient source sources age ages agee agees'
    . ' trois quatre cinq sept huit neuf onze douze treize quatorze quinze seize vingt trente quarante cinquante soixante cent cents centenaire centenaires descendance ascendance cousinage parente ascendants ascendant aieul aieux aieule aieules'
    . ' deux dizaine vingtaine mourait mouraient meurt meurent mariait mariaient epousait epousaient epousee epousees naissait naissaient decedait decedaient'
    . ' incoherent incoherente incoherents incoherentes incoherence incoherences impossible impossibles erreur erreurs fausse fausses'
    . ' lien liens rapport apparente apparentes apparentee cousinage relie reliee parent parents'
    . ' ne nee nes nees venu venue venus venues monde remarie remaries remariee remariees celibataire celibataires fois aujourd resume histoire animal animaux compagnie';

/** les mots importants de la question que la réponse ne cite nulle part et que les règles ne lisent pas */
function qs_unused(PDO $pdo, string $q, array $r): array
{
    static $known = null;
    if ($known === null) {
        $known = array_flip(preg_split('/\s+/', QS_SMALL));
        foreach (qs_kin_table() as $def) { foreach ($def[2] as $w) { foreach (fold_words($w) as $x) { $known[$x] = true; } } }
        foreach (array_merge(QM_MONTHS, QM_REP_MONTHS) as $w) { foreach (fold_words((string) $w) as $x) { $known[$x] = true; } }
        if (function_exists('qi_fr') && !qi_fr()) { // la réponse est traduite : les mots que le moteur connaît ne s'y retrouvent pas écrits en français
            foreach (array_merge(defined('QP_VOCAB_BASE') ? QP_VOCAB_BASE : [], defined('QP_COMMON') ? QP_COMMON : [], array_keys(qs_occupations($pdo))) as $x) { foreach (fold_words((string) $x) as $y) { $known[$y] = $known[q_base($y)] = true; } }
        } else { foreach (['paternel', 'paternels', 'paternelle', 'paternelles', 'maternel', 'maternels', 'maternelle', 'maternelles', 'germain', 'germains', 'germaine', 'germaines'] as $x) { unset($known[$x]); } } // dits par la réponse quand ils ont servi
    }
    $said = []; $texts = [(string) ($r['answer'] ?? '')]; array_walk_recursive($r['understood'], static function ($x) use (&$texts): void { if (is_string($x)) { $texts[] = $x; } });
    foreach ($r['facts'] ?? [] as $x) { $texts[] = implode(' ', array_filter((array) $x, 'is_string')); }
    foreach ($r['homonyms'] ?? [] as $h) { $texts[] = (string) ($h['name'] ?? ''); }
    foreach ($texts as $x) { foreach (fold_words($x) as $w) { $said[$w] = true; $said[q_base($w)] = true; } }
    $out = []; preg_match_all('/[\p{L}\p{M}\p{N}]+/u', $q, $mm);
    foreach ($mm[0] as $i => $w) {
        $f = fold_lower($w); $up = (bool) preg_match('/^\p{Lu}/u', $w);
        if (preg_match('/^\d+$/', $f)) { if (strlen($f) === 4 && !isset($said[$f]) && in_array($r['_via'] ?? '', ['special', 'direct'], true)) { $out[$f] = $w; } continue; }
        if (mb_strlen($f) < ($up && $i > 0 ? 3 : 4) || isset($known[$f]) || (isset($known[q_base($f)]) && function_exists('qi_fr') && !qi_fr()) || isset($said[$f]) || isset($said[q_base($f)])) { continue; }
        if (preg_match('/^[xvi]+e?(?:me)?$/', $f)) { continue; } // un siècle
        $stem = substr($f, 0, max(4, strlen($f) - 3)); foreach ($said as $s => $_) { if (strlen((string) $s) >= 4 && str_starts_with((string) $s, $stem)) { continue 2; } } // « bretonnes », « noyés » : un autre accord du même mot
        $out[$f] = $w;
    }
    // « avant la naissance de son fils », « comme leur père » : une parenté sans personne que la réponse n'a pas lue
    if (($r['_via'] ?? '') === 'criteria' && preg_match('/(?:(?:de|du|des|comme|que|avec|avant|après|chez)\s+)(?:la\s+[\p{L}]+\s+de\s+)?((?:son|sa|ses|leurs?)\s+([\p{L}-]{3,}))(?![\p{L}])/iu', $q, $m) && qs_kin_at(strtolower(ascii_fold($m[2])), 0) && !isset($said[fold_lower($m[2])])) { $out[fold_lower($m[2])] = $m[1]; }
    // la négation qu'une règle de calcul n'a pas lue
    if (in_array($r['_via'] ?? '', ['special', 'direct'], true) && !preg_match('/\b(pas|sans|jamais|sauf|aucune?|celibataires?)\b/', implode(' ', array_keys($said))) && preg_match('/ (pas|sans|sauf|ni|excepte|hormis) /', ' ' . implode(' ', fold_words($q)) . ' ', $m)) { $out[$m[1]] = $m[1]; }
    // une parenté lue nulle part : elle est dite entière (« enfants de Petrus Mazaud »)
    if ($out && ($k = qs_kin_parse($pdo, $q)) && !isset($k['ask'])) {
        $txt = trim(substr($q, $k['start'], $k['end'] - $k['start'])); $in = array_intersect(array_keys($out), fold_words($txt));
        if (array_intersect($in, fold_words((string) ($k['name'] ?? '')))) { // la personne elle-même n'a pas servi (« le fils aîné de … » : « aîné » seul)
            $first = array_key_first(array_intersect_key($out, array_flip($in))); $new = []; foreach ($out as $x => $w) { if ($x === $first) { $new[$x] = preg_replace('/^(?:les|la|le|l[\'’])\s*/iu', '', $txt); } elseif (!in_array($x, $in, true)) { $new[$x] = $w; } } $out = $new; }
    }
    // « épidémie de choléra », « Marie Le Gall » : des mots voisins sont dits d'un seul morceau
    $list = array_values(array_map('strval', $out)); $res = [];
    foreach ($list as $w) {
        $l = $res ? $res[count($res) - 1] : null;
        if ($l !== null && preg_match('/' . preg_quote($l, '/') . '((?:[\s\'’-]+(?:de|du|des|d|la|le|les|l|en|à|au|aux))*[\s\'’-]+)' . preg_quote($w, '/') . '(?![\p{L}])/iu', $q, $m)) { $res[count($res) - 1] = $l . $m[1] . $w; } else { $res[] = $w; }
    }
    foreach ($res as &$w) { if (preg_match('/^\p{Lu}/u', $w) && preg_match('/((?:\p{Lu}[\p{L}\'’-]*\s+)+)' . preg_quote($w, '/') . '(?![\p{L}])/u', $q, $m, PREG_OFFSET_CAPTURE) && $m[0][1] > 0) { $w = $m[1][0] . $w; } } // le nom entier d'une personne
    unset($w);
    return $res;
}

/** « morts du choléra », « morts noyés » : les décès dont la cause ou la note porte ce mot ; null si la question ne parle pas d'une cause */
function qs_cause(PDO $pdo, string $q, array $words, array $r): ?array
{
    $f = ' ' . implode(' ', fold_words($q)) . ' ';
    if (!$words || !preg_match('/ (?:morte?s?|decedee?s?|deces|mourut|moururent) (?:(?:de|du|des|d|par|dans|a cause|suite|en) |' . implode('|', array_map(static fn($w) => preg_quote(implode(' ', fold_words($w)), '/'), $words)) . ')/', $f)) { return null; }
    $stems = array_map(static function ($w) { $x = implode(' ', fold_words($w)); return strlen($x) > 5 ? substr($x, 0, -2) : (strlen($x) > 4 ? substr($x, 0, -1) : $x); }, $words); $ids = [];
    try {
        foreach ($pdo->query("SELECT e.person_id, COALESCE(e.cause,'')||' '||COALESCE(e.description,'')||' '||COALESCE(e.title,'') AS x FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('DEAT','BURI') AND trim(COALESCE(e.cause,'')||COALESCE(e.description,'')||COALESCE(e.title,''))<>''") as $e) {
            $x = ' ' . implode(' ', fold_words((string) $e['x'])); foreach ($stems as $s) { if (!str_contains($x, ' ' . $s)) { continue 2; } } $ids[(int) $e['person_id']] = true;
        }
    } catch (Throwable $_) { return null; }
    $base = array_flip(array_map('intval', $r['_ids'] ?? [])); $ids = array_values(array_filter(array_keys($ids), static fn($i) => isset($base[$i]))); // hommes, femmes… : les autres critères restent
    $x = qs_show(implode(', ', $words));
    return ['understood' => array_merge($r['understood'], [i18n_t('cause ou note du décès : « {x} »', ['x' => $x])]), 'ids' => $ids, 'homonyms' => [], 'criteria' => null, '_via' => 'suite',
        'answer' => $ids ? qs_count_answer($q, count($ids)) : i18n_t('Aucun décès de l’arbre ne parle de « {x} » dans sa cause ou sa note.', ['x' => $x])];
}

/** la dernière étape : les mots importants qui n'ont servi à rien sont dits (une seule fois) ; un événement seul et un mot pas compris : pas de liste de tout le monde */
function qs_finish(PDO $pdo, string $q, array $r): array
{
    $via = (string) ($r['_via'] ?? ''); $ign = array_values(array_unique(array_map('strval', $r['ignored'] ?? []))); $crit = is_array($r['criteria'] ?? null) ? $r['criteria'] : [];
    $say = in_array($via, ['special', 'criteria', 'or'], true) || ($via === 'direct' && preg_match('/\b(guerres?|combat|front)\b/', strtolower(ascii_fold($q)))); // les outils (dossiers, actes manquants…) ont leurs propres mots
    if ($via === 'criteria' && !($r['_ids'] ?? []) && preg_match('/(?<![\p{L}])(?:p[eè]res?|m[eè]res?|parents|enfants|fils|filles?|fr[eè]res?|s[oœ]e?urs?|femmes?|mari|conjoints?|[ée]poux|[ée]pouses?|anc[eê]tres|descendants|oncles?|tantes?|neveux|ni[eè]ces?|cousine?s?)\s+(?:de\s+|d[\'’]\s*)(\p{Lu}[\p{L}\'’-]+(?:\s+\p{Lu}[\p{L}\'’-]+)+)/u', $q, $m) && !isset(qp_places($pdo)[qp_key($m[1])]) && !qs_name_at($pdo, $m[1])) {
        $r = qs_refuse($m[1]); $r['people'] = []; unset($r['ids']); if (!qs_depth()) { unset($r['_refused']); } return $r; // une personne que l'arbre ne connaît pas, pas un lieu
    }
    if ($say && empty($r['_refused']) && empty($r['place_choices'])) {
        $new = qs_unused($pdo, $q, $r);
        $had = fold_words(implode(' ', $ign)); $new = array_values(array_filter($new, static fn($w) => array_diff(fold_words($w), $had)));
        if ($new && $via === 'criteria') {
            // rien d'autre qu'un événement, le sexe ou « ancêtres » : la liste serait celle de tout le monde
            $weak = !array_diff(array_keys(array_filter($crit, static fn($v) => $v !== null && $v !== '' && $v !== 0 && $v !== false && $v !== 'any' && $v !== [])), ['event', 'gender', 'ancestors', 'name_mode', 'match', 'sort', 'limit']);
            if ($weak) {
                if ($c = qs_cause($pdo, $q, $new, $r)) { $c['_ids'] = $c['ids']; $c['count'] = count($c['ids']); if (!qs_depth()) { $pp = collection_people($pdo, array_slice($c['ids'], 0, 1000)); $c['people'] = array_values(array_filter(array_map(static fn($id) => $pp[$id] ?? null, $c['ids']))); unset($c['_ids'], $c['_via']); } unset($c['ids']); return $c; }
                $r = qs_refuse(implode(', ', $new), $r['understood']); $r['people'] = []; unset($r['ids']); if (!qs_depth()) { unset($r['_refused']); } return $r;
            }
        }
        $ign = array_merge($ign, $new);
    }
    // « mais » a servi à couper la phrase ; « où » n'est pas « ou »
    $ign = array_values(array_filter($ign, static fn($w) => fold_lower($w) !== 'mais' && !(fold_lower($w) === 'ou' && !preg_match('/(?<![\p{L}])ou(?![\p{L}\p{M}])/iu', $q)))); if (!$ign) { unset($r['ignored']); }
    if ($ign && empty($r['_refused'])) {
        $r['ignored'] = $ign;
        if (!qs_depth()) { $r['answer'] = trim(($r['answer'] ?? '') . ' ' . i18n_t('Je n’ai pas tenu compte de : « {x} ».', ['x' => implode(', ', $ign)])); }
    }
    if (!qs_depth()) { unset($r['_ids'], $r['_via'], $r['_refused'], $r['_qtc'], $r['ids']); }
    return $r;
}
