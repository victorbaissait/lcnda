<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * « Probablement vivante ? » — une seule règle pour tout ce qui sort (GEDCOM « Pour partager », site, 📤 partage, colis, livre…) et
 * pour les invités : gedcom_share_hidden() (lib/gedcom.php) et vis_guests_shadow() (lib/visibilite.php) passent par ici.
 *
 * Une fiche sans décès connu est cachée si elle est née il y a moins de 100 ans. Sans date de naissance, l'année est ESTIMÉE :
 *  1. d'après ses propres actes : baptême (la même année), actes de l'enfance (10 ans plus tôt), mariage et tout autre acte
 *     (25 ans plus tôt), âge ou année lus dans un recensement ;
 *  2. sinon d'après sa famille, de proche en proche : ses enfants (− 25 ans), ses parents (+ 25), son conjoint (la même année), ses
 *     frères et sœurs. L'enfant et le petit-enfant sans date d'une personne vivante sont donc cachés, pas l'ancêtre sans date.
 * Rien ne permet d'estimer (aucune date dans toute sa famille) : la fiche n'est pas dite vivante ici ; le site la cache quand même
 * (cl_hidden_people, lib/carte_libre.php).
 * Lu dans main.* : un acte confidentiel, caché par une vue temporaire, compte toujours pour savoir si la personne est vivante.
 */

const VIVANTS_AGE = 100;
const VIVANTS_GENERATION = 25;

/**
 * Les fiches à masquer parmi $persons : id => 'living' | 'private'.
 * Lit de chaque ligne : id, living_status, is_private, et si elles sont là birth_year, bapt_year, marr_year, death_year (les années
 * données passent avant celles de la base). $cutoff : année limite des décès du mode confidentialité.
 */
function vivants_hidden(PDO $pdo, array $persons, ?int $cutoff = null): array
{
    $limit = (int) date_ici('Y') - VIVANTS_AGE;
    $year = static fn($v): ?int => $v !== null && $v !== '' && (int) $v > 0 ? (int) $v : null;
    $dead = array_fill_keys(array_map('intval', $pdo->query("SELECT DISTINCT e.person_id FROM main.events e JOIN main.event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.person_id IS NOT NULL")->fetchAll(PDO::FETCH_COLUMN)), true);
    $known = []; $hidden = []; $ask = [];
    foreach ($persons as $p) {
        $id = (int) $p['id'];
        $born = $year($p['birth_year'] ?? null) ?? $year($p['bapt_year'] ?? null);
        if ($born === null && ($m = $year($p['marr_year'] ?? null)) !== null) { $born = $m - VIVANTS_GENERATION; }
        if ($born !== null) { $known[$id] = $born; }
        if ((int) ($p['is_private'] ?? 0) === 1) { $hidden[$id] = 'private'; continue; }
        if (($p['living_status'] ?? '') === 'living') { $hidden[$id] = 'living'; continue; }
        $died = $year($p['death_year'] ?? null);
        if ($cutoff && $died && $died >= $cutoff) { $hidden[$id] = 'living'; continue; }
        if (($p['living_status'] ?? '') === 'deceased' || $died || isset($dead[$id])) { continue; }
        if ($born === null) { $ask[$id] = true; } elseif ($born >= $limit) { $hidden[$id] = 'living'; }
    }
    if ($ask) {
        $born = vivants_birth_years($pdo, $known);
        foreach ($ask as $id => $_) { if (isset($born[$id]) && $born[$id] >= $limit) { $hidden[$id] = 'living'; } }
    }
    return $hidden;
}

/** L'année de naissance de chacun, $known d'abord, puis estimée (voir en tête) : id => année. Sans aucun indice : absente. */
function vivants_birth_years(PDO $pdo, array $known): array
{
    // 1. ses propres actes, son couple, les recensements
    $g = VIVANTS_GENERATION;
    foreach ($pdo->query("SELECT e.person_id AS id, COALESCE(MIN(CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') THEN e.year END),
            MIN(e.year - CASE WHEN t.gedcom_tag IN ('ADOP','FCOM','CONF','BARM','BASM','GRAD','EDUC') THEN 10 WHEN t.gedcom_tag IN ('DEAT','BURI','CREM') THEN 70 ELSE $g END)) AS y
        FROM main.events e LEFT JOIN main.event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.year>0 GROUP BY e.person_id") as $r) { $known[(int) $r['id']] ??= (int) $r['y']; }
    foreach ($pdo->query("SELECT f.partner1_id AS a, f.partner2_id AS b, MIN(e.year) - $g AS y FROM main.events e JOIN main.families f ON f.id=e.family_id WHERE e.year>0 GROUP BY f.id") as $r) {
        foreach ([(int) $r['a'], (int) $r['b']] as $id) { if ($id) { $known[$id] ??= (int) $r['y']; } }
    }
    try {
        // l'âge lu (« 4 ans ») ou l'année de naissance (« 1942 », écrite à la place de l'âge dans beaucoup de recensements)
        foreach ($pdo->query("SELECT m.person_id AS id, MIN(CASE WHEN CAST(m.age_text AS INTEGER) BETWEEN 1500 AND 2200 THEN CAST(m.age_text AS INTEGER)
                WHEN CAST(m.age_text AS INTEGER) BETWEEN 1 AND 110 THEN r.year - CAST(m.age_text AS INTEGER) ELSE r.year - $g END) AS y
            FROM main.census_members m JOIN main.census_records r ON r.id=m.census_id WHERE m.person_id IS NOT NULL AND r.year>0 GROUP BY m.person_id") as $r) { $known[(int) $r['id']] ??= (int) $r['y']; }
    } catch (Throwable $_) {} // une base sans recensements

    // 2. de proche en proche : seulement les familles où quelqu'un reste à dater
    $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM main.families') as $f) { $fam[(int) $f['id']] = [array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])), []]; }
    foreach ($pdo->query('SELECT family_id, child_id FROM main.family_children') as $c) { if (isset($fam[(int) $c['family_id']])) { $fam[(int) $c['family_id']][1][] = (int) $c['child_id']; } }
    $spread = static function () use (&$fam, &$known, $g): void {
        do {
            $next = []; // id => [rang de l'indice, année] : ses enfants d'abord, puis ses parents, son conjoint, ses frères et sœurs
            foreach ($fam as $fid => [$parents, $kids]) {
                $py = []; $ky = []; $ask = false;
                foreach ($parents as $id) { if (isset($known[$id])) { $py[] = $known[$id]; } else { $ask = true; } }
                foreach ($kids as $id) { if (isset($known[$id])) { $ky[] = $known[$id]; } else { $ask = true; } }
                if (!$ask) { unset($fam[$fid]); continue; }
                if (!$py && !$ky) { continue; }
                $p = $ky ? [0, min($ky) - $g] : [2, max($py)];
                $k = $py ? [1, max($py) + $g] : [3, max($ky)];
                foreach ($parents as $id) { if (!isset($known[$id]) && (!isset($next[$id]) || $p < $next[$id])) { $next[$id] = $p; } }
                foreach ($kids as $id) { if (!isset($known[$id]) && (!isset($next[$id]) || $k < $next[$id])) { $next[$id] = $k; } }
            }
            foreach ($next as $id => [, $y]) { $known[$id] = $y; }
        } while ($next);
    };
    $spread();
    // une vivante déclarée sans aucune date dans sa famille : comptée comme ayant 40 ans, pour ses enfants, son conjoint, ses parents
    $more = false;
    foreach ($pdo->query("SELECT id FROM main.persons WHERE living_status='living'")->fetchAll(PDO::FETCH_COLUMN) as $id) { if (!isset($known[(int) $id])) { $known[(int) $id] = (int) date_ici('Y') - 40; $more = true; } }
    if ($more) { $spread(); }
    return $known;
}

/**
 * Les fiches qu'un export laisse de côté d'après sa demande : id => 'living' | 'private'. ?privacy=1 (« Mode confidentialité ») : les
 * vivants, même probables, les fiches confidentielles et les décès après ?death_cutoff_year= ; ?include_living=0 seul : les vivants.
 */
function vivants_export_hidden(PDO $pdo): array
{
    $privacy = ($_GET['privacy'] ?? '') === '1';
    $living = isset($_GET['include_living']) && in_array(strtolower((string) (is_scalar($_GET['include_living']) ? $_GET['include_living'] : '')), ['0', 'false', 'off', 'no'], true);
    if (!$privacy && !$living) { return []; }
    static $memo = [];
    $cutoff = (int) (is_scalar($_GET['death_cutoff_year'] ?? 0) ? $_GET['death_cutoff_year'] ?? 0 : 0);
    $k = spl_object_id($pdo) . '|' . (int) $privacy . '|' . $cutoff;
    return $memo[$k] ??= vivants_hidden($pdo, $pdo->query('SELECT id, living_status, ' . ($privacy ? 'is_private' : '0 AS is_private') . ' FROM main.persons')->fetchAll(PDO::FETCH_ASSOC), $privacy && $cutoff > 0 ? $cutoff : null);
}

/**
 * Cette fiche est-elle laissée de côté à la demande ? &sauf=12,15 : l'export sans ces fiches (celle qui le bloque, lib/export_diag.php) ;
 * &seul=1-400 : seulement les fiches de ces numéros (les essais qui cherchent laquelle bloque). null : rien de demandé.
 */
function export_sauf(?int $id = null): ?bool
{
    static $memo = null, $of = null;
    $ask = [$_GET['sauf'] ?? '', $_GET['seul'] ?? ''];
    if ($of !== $ask) {
        $of = $ask; $memo = null;
        $ids = is_string($ask[0]) && preg_match('/^\d{1,12}(,\d{1,12}){0,199}$/', $ask[0]) ? array_fill_keys(array_map('intval', explode(',', $ask[0])), true) : [];
        $only = is_string($ask[1]) && preg_match('/^(\d{1,12})-(\d{1,12})$/', $ask[1], $m) ? [(int) $m[1], (int) $m[2]] : null;
        if ($ids || $only) { $memo = [$ids, $only]; }
    }
    if ($memo === null) { return null; }
    if ($id === null) { return true; }
    return isset($memo[0][$id]) || ($memo[1] !== null && ($id < $memo[1][0] || $id > $memo[1][1]));
}

/**
 * Les personnes vivantes ou confidentielles nommées dans ces textes (titre, sous-titre, texte tapé d'une carte ou d'un diagramme) :
 * prénom et nom, dans les deux sens, sans les accents ni les majuscules (lib/noms_caches.php) ; un nom de famille seul ne compte pas.
 * Rend les noms tels qu'ils sont écrits dans le texte.
 */
function noms_dans_textes(PDO $pdo, string $text): array
{
    require_once __DIR__ . '/visibilite.php'; require_once __DIR__ . '/noms_caches.php';
    $text = mb_substr(trim($text), 0, 20000);
    if ($text === '') { return []; }
    $found = [];
    foreach (noms_presents($text, noms_caches($pdo, vis_guest_hidden_ids($pdo))) as $name) {
        if (preg_match(noms_re((string) $name, true), $text, $m)) { $found[noms_plier($m[0])] = trim($m[0]); }
    }
    return array_values($found);
}
