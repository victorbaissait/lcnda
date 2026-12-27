<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * LCNDA — 🔎 Tout chercher : les critères du lot « c1 » (critères-plus 1 à 32). Inclus par lib/tout_chercher.php,
 * branché par des lignes d'une ligne (tc1_bar_keys, tc1_apply_field, tc1_clean_f, tc1_f_label, tc1_prepare).
 * Chaque critère lit ce qui existe déjà dans l'app (rien d'inventé) ; chacun remplit un ensemble (temp.tc1_<clé>) et ne
 * s'applique qu'aux sortes où il a un sens (les autres sont « laissées de côté », et c'est dit) :
 *  👤 surnom:… / avec:surnom   name_variants (surnom, dit, alias), « X dit Y » dans le nom, souvenirs « Surnom », événements NICK
 *     prénom-reçu:frère|parrain|grand-parent|parent|oncle|saint   le calcul de 👶 Transmission des prénoms (lib/prenoms_france.php)
 *     prénom-époque:rare|courant   dans TA base, parmi les naissances du même demi-siècle et du même sexe
 *     sans:sexe · sans:nom
 *  👥 parrain-de:"…" (témoins « parrain, marraine » de sa naissance ou de son baptême, relations « parrain ») · même-anniversaire:"…"
 *  👪 enfants-morts: (morts avant 5 ans) · avec:morte-en-couches · avec:survécu-à-ses-enfants · avec:remarié-dans-l-année ·
 *     petits-enfants: · avec:demi-frère · avec:doubles-noces · mois-après-mariage: · avec:né-avant-le-mariage ·
 *     avec:mort-dans-l-année-du-mariage · âge-en:1789:20..30 · avec:centenaire (= âge-décès:100.., qui existait déjà)
 *  📍 sans:migration (né et mort au même endroit : le contraire de avec:migration) · lieux-de-vie: · conjoint-km: ·
 *     avec:conjoint-même-village · avec:changé-de-pays (frontières historiques CShapes, assets/data/monde-frontieres.json.gz) · mort-loin:
 *  📜 sans:cote · citations: · actes-témoin:   🖼 sans:personne · teinte:couleur|noir-et-blanc (empreintes des 🔍 Images semblables)
 *  🧩 avec:panier (pas en consultation) · avec:étiquette
 * En consultation (kiosque) : les paniers ne servent pas ; une personne nommée (parrain-de, même-anniversaire) n'est jamais un vivant
 * ni une fiche confidentielle (tcp_person_id) ; le reste suit les règles de Tout chercher (temp.tc_hide).
 * Rien de ce qui est tapé n'entre dans le SQL : nombres nettoyés, ensembles calculés en PHP.
 */

const TC1_FLAGS = ['sanssexe', 'sansnom', 'mortecouches', 'survecuenfants', 'remarieannee', 'demifrere', 'doublesnoces', 'neavantmariage', 'mortanneemariage',
    'sansmigration', 'conjointvillage', 'changepays', 'sanscote', 'sanspersonne', 'danspanier', 'avecetiquette'];
const TC1_RANGE = ['enfantsmorts', 'petitsenfants', 'moismariage', 'lieuxvie', 'conjointkm', 'citations', 'actestemoin', 'mortloin'];
const TC1_TEXT = ['surnom', 'parraindu', 'memeanniv'];
const TC1_ENUM = ['prenomrecu' => ['sibling', 'godparent', 'grandparent', 'parent', 'uncle', 'saint'], 'prenomepoque' => ['rare', 'courant'], 'teinte' => ['couleur', 'nb']];
const TC1_AVEC = ['surnom' => 'surnom', 'surnoms' => 'surnom', 'dit' => 'surnom', 'morte-en-couches' => 'mortecouches', 'mort-en-couches' => 'mortecouches', 'morte-en-couche' => 'mortecouches',
    'survecu-a-ses-enfants' => 'survecuenfants', 'survecu-a-tous-ses-enfants' => 'survecuenfants', 'survecu-enfants' => 'survecuenfants',
    'remarie-dans-l-annee' => 'remarieannee', 'remariee-dans-l-annee' => 'remarieannee', 'remariage-rapide' => 'remarieannee',
    'demi-frere' => 'demifrere', 'demi-freres' => 'demifrere', 'demi-soeur' => 'demifrere', 'demi-soeurs' => 'demifrere', 'demi-fratrie' => 'demifrere',
    'doubles-noces' => 'doublesnoces', 'double-noce' => 'doublesnoces', 'double-mariage' => 'doublesnoces',
    'ne-avant-le-mariage' => 'neavantmariage', 'nee-avant-le-mariage' => 'neavantmariage', 'legitime' => 'neavantmariage', 'legitimation' => 'neavantmariage',
    'mort-dans-l-annee-du-mariage' => 'mortanneemariage', 'morte-dans-l-annee-du-mariage' => 'mortanneemariage',
    'conjoint-meme-village' => 'conjointvillage', 'meme-village' => 'conjointvillage', 'change-de-pays' => 'changepays', 'lieu-a-change-de-pays' => 'changepays',
    'panier' => 'danspanier', 'paniers' => 'danspanier', 'etiquette' => 'avecetiquette', 'etiquettes' => 'avecetiquette'];
const TC1_SANS = ['sexe' => 'sanssexe', 'nom' => 'sansnom', 'nom-de-famille' => 'sansnom', 'migration' => 'sansmigration', 'cote' => 'sanscote', 'personne' => 'sanspersonne'];
const TC1_KIOSK_OFF = ['danspanier'];
const TC1_YOUNG = 5;      // « mort en bas âge » : avant 5 ans
const TC1_COUCHES = 42;   // « morte en couches » : au plus 42 jours après la naissance d'un enfant
const TC1_BORDER_KM = 3;  // « changé de pays » : un pays compte s'il est sûr à 3 km près des frontières (tracés simplifiés)

/** les clés écrites dans la barre (repliées : sans accents, en minuscules) → la clé */
function tc1_bar_keys(): array
{
    return ['surnom' => 'surnom', 'prenom-recu' => 'prenomrecu', 'prenomrecu' => 'prenomrecu', 'prenom-epoque' => 'prenomepoque', 'prenomepoque' => 'prenomepoque',
        'parrain-de' => 'parraindu', 'marraine-de' => 'parraindu', 'parraindu' => 'parraindu', 'meme-anniversaire' => 'memeanniv', 'memeanniv' => 'memeanniv',
        'enfants-morts' => 'enfantsmorts', 'enfantsmorts' => 'enfantsmorts', 'petits-enfants' => 'petitsenfants', 'petitsenfants' => 'petitsenfants',
        'mois-apres-mariage' => 'moismariage', 'moismariage' => 'moismariage', 'age-en' => 'ageen', 'ageen' => 'ageen', 'lieux-de-vie' => 'lieuxvie', 'lieuxvie' => 'lieuxvie',
        'conjoint-km' => 'conjointkm', 'conjointkm' => 'conjointkm', 'citations' => 'citations', 'actes-temoin' => 'actestemoin', 'actestemoin' => 'actestemoin',
        'mort-loin' => 'mortloin', 'mortloin' => 'mortloin', 'teinte' => 'teinte'];
}

/** un « clé:valeur » de la barre → $o['f'] ; true : c'était l'un des miens */
function tc1_apply_field(array &$o, string $k, string $v, string $fv): bool
{
    if ($k === 'avec') {
        if ($fv === 'centenaire') { $o['f']['agedeces'] = [100, null]; return true; } // existait déjà : âge-décès:100..
        if (!isset(TC1_AVEC[$fv])) { return false; }
        if (TC1_AVEC[$fv] === 'surnom') { $o['f']['surnom'] = '*'; } else { $o['f'][TC1_AVEC[$fv]] = 1; }
        return true;
    }
    if ($k === 'sans') { if (!isset(TC1_SANS[$fv])) { return false; } $o['f'][TC1_SANS[$fv]] = 1; return true; }
    if (in_array($k, TC1_TEXT, true)) { if ($v !== '') { $o['f'][$k] = in_array($fv, ['oui', '*', 'tout'], true) && $k === 'surnom' ? '*' : mb_substr($v, 0, 120); } return true; }
    if (in_array($k, TC1_RANGE, true)) {
        $vv = (string) preg_replace('/\s*(km|mois|ans?|fois|actes?|lieux?|enfants?)$/u', '', $fv);
        if (($r = tc_range($vv)) !== null) { $o['f'][$k] = $r; }
        return true;
    }
    if ($k === 'ageen') {
        $y = 1789; $rv = $fv;
        if (preg_match('/^(\d{3,4})\s*[:=@]\s*(.+)$/', $fv, $m)) { $y = (int) $m[1]; $rv = $m[2]; }
        $rv = (string) preg_replace('/\s*ans?$/u', '', $rv);
        if (($r = tc_range($rv)) !== null) { $o['f']['ageen'] = [$y, $r[0], $r[1]]; }
        return true;
    }
    $maps = ['prenomrecu' => ['frere' => 'sibling', 'soeur' => 'sibling', 'frere-soeur' => 'sibling', 'frere-ou-soeur' => 'sibling', 'frere-mort' => 'sibling', 'releve' => 'sibling',
            'parrain' => 'godparent', 'marraine' => 'godparent', 'parrain-marraine' => 'godparent', 'grand-parent' => 'grandparent', 'grands-parents' => 'grandparent', 'grand-pere' => 'grandparent', 'grand-mere' => 'grandparent',
            'parent' => 'parent', 'pere' => 'parent', 'mere' => 'parent', 'oncle' => 'uncle', 'tante' => 'uncle', 'oncle-tante' => 'uncle', 'saint' => 'saint', 'saint-du-jour' => 'saint'],
        'prenomepoque' => ['rare' => 'rare', 'rares' => 'rare', 'courant' => 'courant', 'courants' => 'courant', 'frequent' => 'courant', 'commun' => 'courant'],
        'teinte' => ['couleur' => 'couleur', 'couleurs' => 'couleur', 'noir-et-blanc' => 'nb', 'nb' => 'nb', 'n-b' => 'nb', 'gris' => 'nb', 'sepia' => 'nb', 'monochrome' => 'nb']];
    if (isset($maps[$k])) { if (isset($maps[$k][$fv])) { $o['f'][$k] = $maps[$k][$fv]; } return true; }
    return false;
}

/** les miens, nettoyés (ajoutés à tc_clean_f) */
function tc1_clean_f(array $f): array
{
    $out = [];
    foreach (TC1_FLAGS as $k) { if (!empty($f[$k])) { $out[$k] = 1; } }
    foreach (TC1_TEXT as $k) { if (isset($f[$k]) && is_string($f[$k]) && trim($f[$k]) !== '') { $out[$k] = mb_substr(trim($f[$k]), 0, 120); } }
    foreach (TC1_RANGE as $k) {
        if (!is_array($f[$k] ?? null)) { continue; }
        $a = is_numeric($f[$k][0] ?? null) ? max(-99999, min(99999, (int) $f[$k][0])) : null; $b = is_numeric($f[$k][1] ?? null) ? max(-99999, min(99999, (int) $f[$k][1])) : null;
        if ($a !== null && $b !== null && $a > $b) { [$a, $b] = [$b, $a]; }
        if ($a !== null || $b !== null) { $out[$k] = [$a, $b]; }
    }
    if (is_array($f['ageen'] ?? null) && is_numeric($f['ageen'][0] ?? null)) {
        $y = max(1000, min(2100, (int) $f['ageen'][0]));
        $a = is_numeric($f['ageen'][1] ?? null) ? max(0, min(150, (int) $f['ageen'][1])) : null; $b = is_numeric($f['ageen'][2] ?? null) ? max(0, min(150, (int) $f['ageen'][2])) : null;
        if ($a !== null && $b !== null && $a > $b) { [$a, $b] = [$b, $a]; }
        if ($a !== null || $b !== null) { $out['ageen'] = [$y, $a, $b]; }
    }
    foreach (TC1_ENUM as $k => $ok) { if (in_array($f[$k] ?? null, $ok, true)) { $out[$k] = $f[$k]; } }
    if (tc_kiosk()) { $out = array_diff_key($out, array_flip(TC1_KIOSK_OFF)); }
    return $out;
}

/** les mots de l'étiquette ; null : pas l'un des miens */
function tc1_f_label(string $k, $v): ?string
{
    $rng = static function ($r, string $unit = '') { [$a, $b] = $r; $u = $unit !== '' ? ' ' . $unit : '';
        if ($a !== null && $b !== null) { return $a === $b ? $a . $u : tc_t('de {a} à {b}', ['a' => $a, 'b' => $b]) . $u; }
        return $a !== null ? tc_t('au moins {n}', ['n' => $a]) . $u : tc_t('au plus {n}', ['n' => $b]) . $u; };
    return match ($k) {
        'surnom' => $v === '*' ? tc_t('avec un surnom') : tc_t('surnom : {x}', ['x' => $v]),
        'parraindu' => tc_t('parrain ou marraine de {x}', ['x' => $v]), 'memeanniv' => tc_t('né le même jour de l’année que {x}', ['x' => $v]),
        'prenomrecu' => ['sibling' => tc_t('prénom d’un frère ou d’une sœur mort avant'), 'godparent' => tc_t('prénom de son parrain ou de sa marraine'), 'grandparent' => tc_t('prénom d’un grand-parent'),
            'parent' => tc_t('prénom de son père ou de sa mère'), 'uncle' => tc_t('prénom d’un oncle ou d’une tante'), 'saint' => tc_t('prénom du saint du jour')][$v] ?? '',
        'prenomepoque' => $v === 'rare' ? tc_t('prénom rare pour l’époque') : tc_t('prénom courant pour l’époque'),
        'teinte' => $v === 'nb' ? tc_t('noir et blanc') : tc_t('en couleur'),
        'sanssexe' => tc_t('sans sexe'), 'sansnom' => tc_t('sans nom de famille'), 'mortecouches' => tc_t('morte en couches'), 'survecuenfants' => tc_t('a survécu à tous ses enfants'),
        'remarieannee' => tc_t('remarié dans l’année du veuvage'), 'demifrere' => tc_t('demi-frères ou demi-sœurs'), 'doublesnoces' => tc_t('doubles noces (même jour, même lieu)'),
        'neavantmariage' => tc_t('né avant le mariage de ses parents'), 'mortanneemariage' => tc_t('mort dans l’année de son mariage'),
        'sansmigration' => tc_t('né et mort au même endroit'), 'conjointvillage' => tc_t('conjoint né au même endroit'), 'changepays' => tc_t('lieu qui a changé de pays'),
        'sanscote' => tc_t('source sans cote'), 'sanspersonne' => tc_t('photo où personne n’est nommé'), 'danspanier' => tc_t('dans un panier'), 'avecetiquette' => tc_t('avec une étiquette'),
        'enfantsmorts' => tc_t('enfants morts avant 5 ans : {x}', ['x' => $rng($v)]), 'petitsenfants' => tc_t('petits-enfants : {x}', ['x' => $rng($v)]),
        'moismariage' => tc_t('né {x} après le mariage des parents', ['x' => $rng($v, tc_t('mois'))]), 'lieuxvie' => tc_t('lieux de vie : {x}', ['x' => $rng($v)]),
        'conjointkm' => tc_t('conjoint né à {x}', ['x' => $rng($v, 'km')]), 'citations' => tc_t('source citée : {x}', ['x' => $rng($v, tc_t('fois'))]),
        'actestemoin' => tc_t('témoin ou parrain : {x}', ['x' => $rng($v, tc_t('actes'))]), 'mortloin' => tc_t('mort à {x} du dernier lieu de vie', ['x' => $rng($v, 'km')]),
        'ageen' => tc_t('âge en {y} : {x}', ['y' => $v[0], 'x' => $rng([$v[1], $v[2]], tc_t('ans'))]),
        default => null,
    };
}

/* ═════════════════════════════ Les calculs (gardés tant que la base ne change pas) ═════════════════════════════ */

function tc1_cached(PDO $pdo, string $name, array $tables, array $extra, callable $fn): array
{
    try { if (function_exists('calc_cached')) { $v = calc_cached($pdo, 'tc-c1-' . $name, $tables, $extra, $fn); return is_array($v) ? $v : []; } } catch (Throwable $_) {}
    return $fn();
}

/** le numéro du jour d'une date AAAA-MM-JJ (grégorien) */
function tc1_jd(string $d): int
{
    $y = (int) substr($d, 0, 4); $m = (int) substr($d, 5, 2); $dd = (int) substr($d, 8, 2);
    $a = intdiv(14 - $m, 12); $yy = $y + 4800 - $a; $mm = $m + 12 * $a - 3;
    return $dd + intdiv(153 * $mm + 2, 5) + 365 * $yy + intdiv($yy, 4) - intdiv($yy, 100) + intdiv($yy, 400) - 32045;
}

/** une date [année, jour exact ou ''] du tableau des événements */
function tc1_ev(array $r): array { $d = (string) ($r['d'] ?? ''); return [(int) $r['y'], strlen($d) === 10 && (int) substr($d, 5, 2) > 0 && (int) substr($d, 8, 2) > 0 ? $d : '']; }

/** naissance (la naissance d'abord, sinon le baptême) : id → [année, jour] */
function tc1_births(PDO $pdo): array
{
    if (function_exists('tc_fam_births')) { return array_map(static fn($b) => [$b[0], $b[1]], tc_fam_births($pdo)); }
    return [];
}

/** décès (le décès d'abord, sinon la sépulture) : id → [année, jour] */
function tc1_deaths(PDO $pdo): array
{
    $out = []; $rank = [];
    foreach ($pdo->query("SELECT e.person_id AS p, t.gedcom_tag AS tag, e.year AS y, COALESCE(e.sort_date,'') AS d FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.person_id IS NOT NULL AND e.year>0") as $r) {
        $p = (int) $r['p']; $k = $r['tag'] === 'DEAT' ? 0 : 1; $x = tc1_ev($r);
        if (!isset($out[$p]) || $k < $rank[$p] || ($k === $rank[$p] && $x[1] !== '' && $out[$p][1] === '')) { $out[$p] = $x; $rank[$p] = $k; }
    }
    return $out;
}

/** le (premier) mariage de chaque famille : famille → [année, jour] */
function tc1_marriages(PDO $pdo): array
{
    $out = [];
    foreach ($pdo->query("SELECT e.family_id AS f, e.year AS y, COALESCE(e.sort_date,'') AS d FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE t.gedcom_tag IN ('MARR','MRCI','MRRE') AND e.family_id IS NOT NULL AND e.year>0 ORDER BY e.year, e.sort_date") as $r) {
        $f = (int) $r['f']; $x = tc1_ev($r);
        if (!isset($out[$f]) || ($out[$f][0] === $x[0] && $out[$f][1] === '' && $x[1] !== '')) { $out[$f] = $x; }
    }
    return $out;
}

/** a avant b ? true / false ; null si on ne peut pas dire (même année sans jour exact) */
function tc1_before(array $a, array $b): ?bool
{
    if ($a[0] !== $b[0]) { return $a[0] < $b[0]; }
    if ($a[1] === '' || $b[1] === '') { return null; }
    return $a[1] < $b[1];
}

/** les familles : id → [p1, p2, [enfants]] */
function tc1_families(PDO $pdo): array
{
    if (function_exists('tc_fam_families')) { return tc_fam_families($pdo); }
    $f = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $r) { $f[(int) $r['id']] = [(int) $r['partner1_id'], (int) $r['partner2_id'], []]; }
    foreach ($pdo->query('SELECT family_id, child_id FROM family_children ORDER BY id') as $r) { if (isset($f[(int) $r['family_id']])) { $f[(int) $r['family_id']][2][] = (int) $r['child_id']; } }
    return $f;
}

const TC1_FAM_TABLES = ['persons', 'events', 'event_types', 'families', 'family_children'];

/** 👪 les ensembles de famille : un seul passage pour tous (gardé) */
function tc1_family_sets(PDO $pdo): array
{
    return tc1_cached($pdo, 'famille', TC1_FAM_TABLES, [], static function () use ($pdo) {
        $B = tc1_births($pdo); $D = tc1_deaths($pdo); $M = tc1_marriages($pdo); $F = tc1_families($pdo);
        $gender = [];
        foreach ($pdo->query('SELECT id, gender FROM persons') as $r) { $gender[(int) $r['id']] = (string) $r['gender']; }
        $par = function_exists('tc_fam_parents') ? tc_fam_parents($pdo) : [];
        $kids = []; $byP = [];
        foreach ($F as $fid => [$a, $b, $ks]) { foreach ([$a, $b] as $p) { if ($p) { $byP[$p][] = $fid; foreach ($ks as $c) { if ($c !== $p) { $kids[$p][$c] = true; } } } } }
        $out = ['enfantsmorts' => [], 'petitsenfants' => [], 'mortecouches' => [], 'survecuenfants' => [], 'remarieannee' => [], 'demifrere' => [], 'neavantmariage' => [], 'moismariage' => [], 'mortanneemariage' => []];
        // ⚰ enfants morts avant 5 ans ; a survécu à tous ses enfants ; morte en couches
        $young = static function (int $c) use ($B, $D): bool {
            if (!isset($B[$c], $D[$c])) { return false; }
            [$by, $bd] = $B[$c]; [$dy, $dd] = $D[$c];
            if ($bd !== '' && $dd !== '') { $n = tc1_jd($dd) - tc1_jd($bd); return $n >= 0 && $n < TC1_YOUNG * 365.25; }
            return $dy >= $by && $dy - $by <= TC1_YOUNG - 1;
        };
        foreach ($kids as $p => $set) {
            $n = 0; $all = true;
            foreach (array_keys($set) as $c) {
                if ($young($c)) { $n++; }
                if (!isset($D[$p], $D[$c]) || tc1_before($D[$c], $D[$p]) !== true) { $all = false; }
            }
            $out['enfantsmorts'][$p] = $n;
            if ($all && isset($D[$p])) { $out['survecuenfants'][] = $p; }
        }
        foreach ($par as $c => $pp) {
            $m = (int) ($pp[1] ?? 0);
            if (!$m || ($gender[$m] ?? '') === 'male' || !isset($B[$c], $D[$m]) || $B[$c][1] === '' || $D[$m][1] === '') { continue; }
            $n = tc1_jd($D[$m][1]) - tc1_jd($B[$c][1]);
            if ($n >= 0 && $n <= TC1_COUCHES) { $out['mortecouches'][] = $m; }
        }
        // ou la cause notée : « en couches », « suites de couches », « accouchement », « fièvre puerpérale »
        $why = "lower(COALESCE(e.cause,'')||' '||COALESCE(e.description,''))";
        foreach ($pdo->query("SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN persons p ON p.id=e.person_id WHERE t.gedcom_tag IN ('DEAT','BURI')
            AND COALESCE(p.gender,'')<>'male' AND ($why LIKE '%en couche%' OR $why LIKE '%de couche%' OR $why LIKE '%accouch%' OR $why LIKE '%puerp%')")->fetchAll(PDO::FETCH_COLUMN) as $p) { if ($p) { $out['mortecouches'][] = (int) $p; } }
        // 👶 petits-enfants
        foreach ($kids as $p => $set) {
            $g = [];
            foreach (array_keys($set) as $c) { foreach (array_keys($kids[$c] ?? []) as $gc) { if ($gc !== $p) { $g[$gc] = true; } } }
            if ($g) { $out['petitsenfants'][$p] = count($g); }
        }
        // 💍 remarié dans l'année du veuvage ; mort dans l'année du mariage
        foreach ($F as $fid => [$a, $b]) {
            if (!$a || !$b) { continue; }
            foreach ([[$a, $b], [$b, $a]] as [$me, $sp]) {
                if (isset($M[$fid], $D[$me])) {
                    $d = $D[$me]; $m = $M[$fid];
                    $ok = $d[1] !== '' && $m[1] !== '' ? (($n = tc1_jd($d[1]) - tc1_jd($m[1])) >= 0 && $n <= 366) : $d[0] === $m[0];
                    if ($ok) { $out['mortanneemariage'][] = $me; }
                }
                if (!isset($D[$sp])) { continue; }
                foreach ($byP[$me] ?? [] as $f2) {
                    if ($f2 === $fid || !isset($M[$f2])) { continue; }
                    [$o1, $o2] = $F[$f2]; if (($o1 === $me ? $o2 : $o1) === $sp) { continue; }
                    $d = $D[$sp]; $m = $M[$f2];
                    $ok = $d[1] !== '' && $m[1] !== '' ? (($n = tc1_jd($m[1]) - tc1_jd($d[1])) >= 0 && $n <= 366) : ($d[0] === $m[0] && (!isset($M[$fid]) || $M[$fid][0] <= $m[0]));
                    if ($ok) { $out['remarieannee'][] = $me; break; }
                }
            }
        }
        // 👫 demi-frères et demi-sœurs (un seul parent en commun, les deux parents connus de chaque côté)
        $byFather = []; $byMother = [];
        foreach ($par as $c => $pp) { if (!empty($pp[0])) { $byFather[$pp[0]][] = $c; } if (!empty($pp[1])) { $byMother[$pp[1]][] = $c; } }
        foreach ([[$byFather, 0, 1], [$byMother, 1, 0]] as [$idx, $same, $other]) {
            foreach ($idx as $list) {
                $o = []; foreach ($list as $c) { if (!empty($par[$c][$other])) { $o[$par[$c][$other]][] = $c; } }
                if (count($o) < 2) { continue; }
                foreach ($o as $cs) { array_push($out['demifrere'], ...$cs); }
            }
        }
        // 🍼 né avant le mariage de ses parents ; né … mois après
        foreach ($F as $fid => [, , $ks]) {
            if (!isset($M[$fid])) { continue; }
            foreach ($ks as $c) {
                if (!isset($B[$c])) { continue; }
                if (tc1_before($B[$c], $M[$fid]) === true) { $out['neavantmariage'][] = $c; }
                if ($B[$c][1] !== '' && $M[$fid][1] !== '' && ($n = tc1_jd($B[$c][1]) - tc1_jd($M[$fid][1])) >= 0) { $out['moismariage'][$c] = (int) floor($n / 30.4375); } // né avant : avec:né-avant-le-mariage
            }
        }
        foreach ($pdo->query("SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND (t.gedcom_tag='LEGI' OR t.slug='legitimation'
            OR (t.gedcom_tag IN ('BIRT','CHR','BAPM') AND lower(COALESCE(e.title,'')||' '||COALESCE(e.description,'')) LIKE '%gitim%'))")->fetchAll(PDO::FETCH_COLUMN) as $p) { $out['neavantmariage'][] = (int) $p; }
        foreach (['mortecouches', 'survecuenfants', 'remarieannee', 'demifrere', 'neavantmariage', 'mortanneemariage'] as $k) { $out[$k] = array_values(array_unique($out[$k])); }
        return $out;
    });
}

/** 🏷 surnoms : id → [surnoms repliés] (les mêmes sources que le trésor « Les surnoms » : lib/tresors_lot22.php) */
function tc1_nicknames(PDO $pdo): array
{
    return tc1_cached($pdo, 'surnoms', ['persons', 'name_variants', 'events', 'event_types'], [tc_has_table($pdo, 'family_memories') ? (int) $pdo->query('SELECT count(*) || max(id) FROM family_memories')->fetchColumn() : 0], static function () use ($pdo) {
        $out = [];
        $add = static function (int $p, string $n) use (&$out): void { $n = trim(preg_replace('/\s+/u', ' ', $n) ?? ''); if ($p > 0 && $n !== '') { $out[$p][] = tc_fold_key($n); } };
        $cut = static fn(string $s): string => preg_match('/^(.*?)\s+(?:dit|dite|dits|dites|alias|surnommée?)\s+(.+)$/iu', trim($s), $m) ? trim($m[2]) : '';
        if (tc_has_table($pdo, 'name_variants')) {
            foreach ($pdo->query("SELECT person_id, type, first_name, last_name FROM name_variants WHERE COALESCE(type,'')<>'misread'") as $v) {
                $t = mb_strtolower((string) $v['type']);
                if (preg_match('/nick|surnom|^dit|alias|aka/u', $t)) { $add((int) $v['person_id'], trim((string) $v['first_name']) ?: trim((string) $v['last_name'])); }
                elseif (($d = $cut((string) $v['last_name'])) !== '') { $add((int) $v['person_id'], $d); }
            }
        }
        foreach ($pdo->query('SELECT id, first_name, last_name FROM persons') as $p) { $d = $cut((string) $p['last_name']) ?: $cut((string) $p['first_name']); if ($d !== '') { $add((int) $p['id'], $d); } }
        if (tc_has_table($pdo, 'family_memories') && tc_has_table($pdo, 'family_memory_people')) {
            foreach ($pdo->query("SELECT m.title, mp.person_id FROM family_memories m JOIN family_memory_people mp ON mp.memory_id=m.id WHERE m.kind='nickname'") as $m) { $add((int) $m['person_id'], (string) $m['title']); }
        }
        foreach ($pdo->query("SELECT e.person_id, e.title, e.description FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='NICK' AND e.person_id IS NOT NULL") as $e) {
            $add((int) $e['person_id'], trim((string) $e['title']) !== '' ? (string) $e['title'] : (string) $e['description']);
        }
        return $out;
    });
}

/** 👶 d'où vient le prénom : sorte → [enfants] (pistes de 👶 Transmission des prénoms, sans celles écartées à la main) */
function tc1_name_origins(PDO $pdo): array
{
    if (!function_exists('prenoms_transmis')) { if (!is_file(__DIR__ . '/prenoms_france.php')) { return []; } require_once __DIR__ . '/prenoms_france.php'; }
    if (!function_exists('saint_matching') && is_file(__DIR__ . '/saints.php')) { require_once __DIR__ . '/saints.php'; }
    pf_schema($pdo);
    $n = (string) $pdo->query("SELECT count(*) || '-' || COALESCE(max(id),0) FROM name_origin_choices")->fetchColumn();
    return tc1_cached($pdo, 'prenoms', ['persons', 'events', 'event_types', 'families', 'family_children'], [$n, date_ici('Y'), tc_has_table($pdo, 'event_witnesses') ? (string) $pdo->query("SELECT count(*) || '-' || COALESCE(max(id),0) FROM event_witnesses")->fetchColumn() : ''], static function () use ($pdo) {
        $P = pf_people($pdo); $L = dgn_links($pdo); $G = tc_has_table($pdo, 'event_witnesses') ? pf_godparents($pdo) : []; $CH = pf_choices($pdo);
        $out = [];
        foreach ($P as $c => $me) {
            if (!$me['names'] || (!($L['parents'][$c] ?? null) && !isset($G[$c]) && !isset($CH[$c]))) { continue; }
            [$o, $keep] = pf_resolve($pdo, $c, $P, $L, $G, $CH);
            foreach (array_merge($o ? [$o] : [], $keep) as $x) {
                foreach (array_merge([$x['kind']], $x['also'] ?? []) as $k) { $out[$k][$c] = true; }
            }
        }
        return array_map('array_keys', $out);
    });
}

/** 📊 prénom rare ou courant POUR L'ÉPOQUE, dans cette base : par demi-siècle de naissance et par sexe */
function tc1_name_epoch(PDO $pdo): array
{
    return tc1_cached($pdo, 'prenom-epoque', ['persons', 'events', 'event_types'], [], static function () use ($pdo) {
        $B = tc1_births($pdo); $by = []; $who = [];
        $first = static function (string $s): string { $t = trim(preg_split('/[\s,]+/u', trim($s))[0] ?? '', " \t\"'()[]-"); return mb_strlen($t) >= 2 ? tc_fold_key($t) : ''; };
        foreach ($pdo->query("SELECT id, first_name, gender FROM persons WHERE trim(COALESCE(first_name,''))<>''") as $r) {
            $id = (int) $r['id']; if (!isset($B[$id])) { continue; }
            $n = $first((string) $r['first_name']); if ($n === '') { continue; }
            $k = intdiv($B[$id][0], 50) . '|' . ($r['gender'] === 'female' ? 'f' : ($r['gender'] === 'male' ? 'm' : '?'));
            $by[$k][$n] = ($by[$k][$n] ?? 0) + 1; $who[$id] = [$k, $n];
        }
        $out = ['rare' => [], 'courant' => []];
        foreach ($who as $id => [$k, $n]) {
            $tot = array_sum($by[$k]); if ($tot < 20) { continue; } // trop peu de naissances à cette époque : on ne peut rien dire
            $c = $by[$k][$n];
            if ($c === 1) { $out['rare'][] = $id; continue; }
            $top = $by[$k]; arsort($top); $rank = array_search($n, array_keys($top), true);
            if ($c >= 3 && $rank !== false && $rank < 10) { $out['courant'][] = $id; }
        }
        return $out;
    });
}

/** 🕊 nombre d'actes où chacun est témoin, parrain ou marraine (témoins des événements, transcriptions de l'Atelier) */
function tc1_witness_counts(PDO $pdo): array
{
    $n = [];
    if (tc_has_table($pdo, 'event_witnesses')) { foreach ($pdo->query('SELECT person_id, count(DISTINCT event_id) AS n FROM event_witnesses WHERE person_id IS NOT NULL GROUP BY person_id') as $r) { $n[(int) $r['person_id']] = (int) $r['n']; } }
    if (tc_has_table($pdo, 'act_transcriptions')) {
        foreach ($pdo->query("SELECT CAST(json_extract(j.value, '$.person_id') AS INTEGER) AS p, lower(COALESCE(json_extract(j.value, '$.role'),'')) AS r FROM act_transcriptions a,
            json_each(CASE WHEN json_valid(a.data_json) THEN a.data_json ELSE '{}' END, '$.people') j") as $r) {
            $role = tc_fold_key((string) $r['r']);
            if ((int) $r['p'] > 0 && preg_match('/temoin|parrain|marraine/', $role)) { $n[(int) $r['p']] = ($n[(int) $r['p']] ?? 0) + 1; }
        }
    }
    return $n;
}

/** la distance en km entre deux points */
function tc1_km(float $la1, float $lo1, float $la2, float $lo2): float
{
    $a = sin(deg2rad($la2 - $la1) / 2) ** 2 + cos(deg2rad($la1)) * cos(deg2rad($la2)) * sin(deg2rad($lo2 - $lo1) / 2) ** 2;
    return 6371 * 2 * asin(min(1, sqrt($a)));
}

/** 📍 lieux de vie, conjoint du même endroit ou de loin, mort loin du dernier lieu de vie (gardé) */
function tc1_place_sets(PDO $pdo): array
{
    return tc1_cached($pdo, 'lieux', array_merge(TC1_FAM_TABLES, ['places']), [], static function () use ($pdo) {
        $pl = [];
        foreach ($pdo->query('SELECT id, name, county, latitude AS la, longitude AS lo FROM places') as $r) {
            $pl[(int) $r['id']] = [$r['la'] !== null && $r['lo'] !== null && is_numeric($r['la']) && is_numeric($r['lo']) ? [(float) $r['la'], (float) $r['lo']] : null, tc_fold_key((string) $r['name']) . '|' . tc_fold_key((string) $r['county'])];
        }
        $out = ['lieuxvie' => [], 'conjointkm' => [], 'conjointvillage' => [], 'mortloin' => []];
        // les lieux de chaque personne (ses événements et ceux de ses mariages)
        $life = []; $last = []; $bp = []; $dp = [];
        $rows = $pdo->query("SELECT e.person_id AS p, t.gedcom_tag AS tag, e.place_id AS pl, e.year AS y, COALESCE(e.sort_date,'') AS d FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.place_id IS NOT NULL
            UNION ALL SELECT f.partner1_id, t.gedcom_tag, e.place_id, e.year, COALESCE(e.sort_date,'') FROM events e JOIN families f ON f.id=e.family_id JOIN event_types t ON t.id=e.event_type_id WHERE f.partner1_id IS NOT NULL AND e.place_id IS NOT NULL
            UNION ALL SELECT f.partner2_id, t.gedcom_tag, e.place_id, e.year, COALESCE(e.sort_date,'') FROM events e JOIN families f ON f.id=e.family_id JOIN event_types t ON t.id=e.event_type_id WHERE f.partner2_id IS NOT NULL AND e.place_id IS NOT NULL");
        $ev = [];
        foreach ($rows as $r) {
            $p = (int) $r['p']; $place = (int) $r['pl']; $life[$p][$place] = true;
            $tag = (string) $r['tag'];
            if (in_array($tag, ['BIRT', 'CHR', 'BAPM'], true) && (!isset($bp[$p]) || ($tag === 'BIRT' && $bp[$p][1] !== 'BIRT'))) { $bp[$p] = [$place, $tag]; }
            if (in_array($tag, ['DEAT', 'BURI', 'CREM'], true)) { if (!isset($dp[$p]) || ($tag === 'DEAT' && $dp[$p][1] !== 'DEAT')) { $dp[$p] = [$place, $tag, (int) $r['y']]; } continue; }
            if ((int) $r['y'] > 0) { $ev[$p][] = [(int) $r['y'], (string) $r['d'], $place]; }
        }
        foreach ($life as $p => $s) { $out['lieuxvie'][$p] = count($s); }
        // ⚰ mort loin : du lieu du dernier événement daté (avant la mort) au lieu de la mort
        foreach ($dp as $p => [$d, , $dy]) {
            if (!($pl[$d][0] ?? null) || !isset($ev[$p])) { continue; }
            $best = null;
            foreach ($ev[$p] as $e) { if (($dy <= 0 || $e[0] <= $dy) && ($pl[$e[2]][0] ?? null) && ($best === null || [$e[0], $e[1]] > [$best[0], $best[1]])) { $best = $e; } }
            if ($best) { $out['mortloin'][$p] = (int) round(tc1_km($pl[$best[2]][0][0], $pl[$best[2]][0][1], $pl[$d][0][0], $pl[$d][0][1])); }
        }
        // 💑 le conjoint : né au même endroit, ou à N km
        foreach (tc1_families($pdo) as [$a, $b]) {
            if (!$a || !$b || !isset($bp[$a], $bp[$b])) { continue; }
            $x = $bp[$a][0]; $y = $bp[$b][0];
            if ($x === $y || ($pl[$x][1] ?? 'a') === ($pl[$y][1] ?? 'b')) { $out['conjointvillage'][] = $a; $out['conjointvillage'][] = $b; }
            $km = $x === $y ? 0 : (($pl[$x][0] ?? null) && ($pl[$y][0] ?? null) ? (int) round(tc1_km($pl[$x][0][0], $pl[$x][0][1], $pl[$y][0][0], $pl[$y][0][1])) : null);
            if ($km !== null) { foreach ([$a, $b] as $p) { $out['conjointkm'][$p][] = $km; } }
        }
        $out['conjointvillage'] = array_values(array_unique($out['conjointvillage']));
        return $out;
    });
}

/* ───── 🌍 lieu qui a changé de pays : les frontières historiques (CShapes 2.0 et CShapes-Europe, comme 🌍 Le monde autour) ───── */

/** les lieux (avec coordonnées, utilisés par un événement ou un document) qui ont été dans deux pays différents depuis 1816 */
function tc1_country_changed(PDO $pdo): array
{
    $file = dirname(__DIR__) . '/assets/data/monde-frontieres.json.gz';
    if (!is_file($file)) { return []; }
    $hasMP = tc_has_col($pdo, 'media', 'place_id');
    return tc1_cached($pdo, 'pays', ['places', 'events', 'media'], [filemtime($file)], static function () use ($pdo, $file, $hasMP) {
        $raw = json_decode((string) @gzdecode((string) @file_get_contents($file)), true);
        if (!is_array($raw) || !isset($raw['arcs'], $raw['geoms'], $raw['e'], $raw['box'])) { return []; }
        $q = (float) $raw['q']; $A = [];
        $arc = static function (int $i) use (&$A, $raw, $q): array {
            $k = $i < 0 ? ~$i : $i;
            if (!isset($A[$k])) { $x = 0; $y = 0; $o = []; $d = $raw['arcs'][$k]; for ($j = 0, $n = count($d); $j + 1 < $n; $j += 2) { $x += $d[$j]; $y += $d[$j + 1]; $o[] = [$x * $q, $y * $q]; } $A[$k] = $o; }
            return $A[$k];
        };
        $R = [];
        $rings = static function (int $g) use (&$R, $raw, $arc): array {
            if (isset($R[$g])) { return $R[$g]; }
            $out = [];
            foreach ($raw['geoms'][$g] as $poly) {
                $rs = [];
                foreach ($poly as $ring) {
                    $pts = [];
                    foreach ($ring as $n => $i) { $a = $arc((int) $i); $L = count($a); for ($j = 0; $j < $L; $j++) { if ($n && $j === 0) { continue; } $pts[] = $a[$i < 0 ? $L - 1 - $j : $j]; } }
                    $rs[] = $pts;
                }
                $out[] = $rs;
            }
            return $R[$g] = $out;
        };
        $inRing = static function (float $x, float $y, array $p): bool {
            $c = false; $n = count($p);
            for ($i = 0, $j = $n - 1; $i < $n; $j = $i++) { [$xi, $yi] = $p[$i]; [$xj, $yj] = $p[$j]; if (($yi > $y) !== ($yj > $y) && $x < ($xj - $xi) * ($y - $yi) / (($yj - $yi) ?: 1e-12) + $xi) { $c = !$c; } }
            return $c;
        };
        $E = $raw['e']; // [gw, de, à, statut, maître, forme]
        // les arcs qui sont une frontière terrestre : partagés, à la même époque, par deux pays différents (les côtes ne le sont jamais)
        $uses = [];
        foreach ($E as $ei => $e) { foreach ($raw['geoms'][(int) $e[5]] as $poly) { foreach ($poly as $ring) { foreach ($ring as $i) { $uses[$i < 0 ? ~$i : $i][] = $ei; } } } }
        $land = [];
        foreach ($uses as $k => $list) {
            $list = array_values(array_unique($list)); $n = count($list);
            for ($a = 0; $a < $n && !isset($land[$k]); $a++) { for ($b = $a + 1; $b < $n; $b++) { $x = $E[$list[$a]]; $y = $E[$list[$b]]; if ($x[0] !== $y[0] && $x[1] <= $y[2] && $y[1] <= $x[2]) { $land[$k] = true; break; } } }
        }
        $edgeKm = static function (int $g, float $lon, float $lat) use ($raw, $arc, $land): float {
            $best = INF; $kx = cos(deg2rad($lat));
            foreach ($raw['geoms'][$g] as $poly) { foreach ($poly as $ring) { foreach ($ring as $i) {
                $k = $i < 0 ? ~$i : $i; if (!isset($land[$k])) { continue; }
                $p = $arc((int) $i);
                for ($j = 0, $n = count($p); $j + 1 < $n; $j++) {
                    $ax = ($p[$j][0] - $lon) * $kx; $ay = $p[$j][1] - $lat; $bx = ($p[$j + 1][0] - $lon) * $kx; $by = $p[$j + 1][1] - $lat;
                    $dx = $bx - $ax; $dy = $by - $ay; $L = $dx * $dx + $dy * $dy; $t = $L ? max(0, min(1, -($ax * $dx + $ay * $dy) / $L)) : 0;
                    $ex = $ax + $t * $dx; $ey = $ay + $t * $dy; $best = min($best, $ex * $ex + $ey * $ey);
                }
            } } }
            return sqrt($best) * 111.2;
        };
        $sql = 'SELECT id, latitude AS la, longitude AS lo FROM places WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND (id IN (SELECT place_id FROM events WHERE place_id IS NOT NULL)'
            . ($hasMP ? ' OR id IN (SELECT place_id FROM media WHERE place_id IS NOT NULL)' : '') . ')';
        $out = [];
        foreach ($pdo->query($sql) as $r) {
            if (!is_numeric($r['la']) || !is_numeric($r['lo'])) { continue; }
            $lat = (float) $r['la']; $lon = (float) $r['lo']; $X = $lon / $q; $Y = $lat / $q;
            $hits = []; $near = [];
            foreach ($E as $e) {
                $g = (int) $e[5]; $b = $raw['box'][$g];
                if ($X < $b[0] - 30 || $X > $b[2] + 30 || $Y < $b[1] - 30 || $Y > $b[3] + 30) { continue; }
                $in = $X >= $b[0] && $X <= $b[2] && $Y >= $b[1] && $Y <= $b[3];
                $inside = false;
                if ($in) { foreach ($rings($g) as $poly) { if ($inRing($lon, $lat, $poly[0])) { $hole = false; foreach (array_slice($poly, 1) as $h) { if ($inRing($lon, $lat, $h)) { $hole = true; break; } } if (!$hole) { $inside = true; break; } } } }
                if ($inside) { $hits[] = $e; } else { $near[] = $e; }
            }
            if (!$hits) { // au bord de la mer : le tracé simplifié peut laisser le lieu dans l'eau ; les pays à moins de 3 km
                foreach ($near as $e) {
                    $best = INF; $kx = cos(deg2rad($lat));
                    foreach ($rings((int) $e[5]) as $poly) { foreach ($poly as $p) { for ($j = 0, $n = count($p); $j + 1 < $n; $j++) {
                        $ax = ($p[$j][0] - $lon) * $kx; $ay = $p[$j][1] - $lat; $bx = ($p[$j + 1][0] - $lon) * $kx; $by = $p[$j + 1][1] - $lat;
                        $dx = $bx - $ax; $dy = $by - $ay; $L = $dx * $dx + $dy * $dy; $t = $L ? max(0, min(1, -($ax * $dx + $ay * $dy) / $L)) : 0;
                        $best = min($best, ($ax + $t * $dx) ** 2 + ($ay + $t * $dy) ** 2);
                    } } }
                    if (sqrt($best) * 111.2 <= TC1_BORDER_KM) { $hits[] = $e; }
                }
            }
            $gws = array_values(array_unique(array_map(static fn($e) => (int) $e[0], $hits)));
            if (count($gws) < 2) { continue; }
            // au moins un des pays est sûr (à plus de 3 km de ses frontières terrestres) : sinon c'est peut-être le tracé simplifié
            foreach ($hits as $e) { if ($edgeKm((int) $e[5], $lon, $lat) >= TC1_BORDER_KM) { $out[] = (int) $r['id']; break; } }
        }
        return $out;
    });
}

/** 🎨 couleur ou noir et blanc : d'après la petite vignette en couleurs des empreintes (🔍 Images semblables) → ['couleur' => [ids], 'nb' => [ids]] */
function tc1_tints(PDO $pdo): array
{
    if (!tc_has_table($pdo, 'image_prints')) { return ['couleur' => [], 'nb' => []]; }
    $sig = (string) $pdo->query("SELECT count(*) || '-' || COALESCE(max(updated_at),'') || '-' || COALESCE(sum(media_id),0) FROM image_prints")->fetchColumn();
    return tc1_cached($pdo, 'teintes', ['media'], [$sig], static function () use ($pdo) {
        $out = ['couleur' => [], 'nb' => []];
        foreach ($pdo->query("SELECT media_id, json_extract(data, '$.c') AS c FROM image_prints WHERE error='' AND data<>'' AND json_valid(data)") as $r) {
            $raw = base64_decode((string) $r['c'], true);
            if ($raw === false || strlen($raw) !== 768) { continue; }
            $hues = []; $n = 0;
            for ($i = 0; $i < 768; $i += 3) {
                $R = ord($raw[$i]); $G = ord($raw[$i + 1]); $B = ord($raw[$i + 2]); $mx = max($R, $G, $B); $mn = min($R, $G, $B); $n++;
                if ($mx - $mn < 28 || $mx < 30) { continue; } // gris (ou presque noir)
                $c = $mx - $mn; $h = $mx === $R ? fmod(($G - $B) / $c + 6, 6) : ($mx === $G ? ($B - $R) / $c + 2 : ($R - $G) / $c + 4);
                $hues[] = $h * 60;
            }
            $colored = count($hues) / max(1, $n);
            $mono = $colored < 0.05;
            if (!$mono) { // une seule teinte (sépia, virage) : 90 % des points colorés dans 40°
                sort($hues); $best = 0; $m = count($hues);
                for ($a = 0, $b = 0; $a < $m; $a++) { while ($b < $a + $m && (($hues[$b % $m] + ($b >= $m ? 360 : 0)) - $hues[$a]) <= 40) { $b++; } $best = max($best, $b - $a); }
                $mono = $best >= 0.9 * $m;
            }
            $out[$mono ? 'nb' : 'couleur'][] = (int) $r['media_id'];
        }
        return $out;
    });
}

/* ═════════════════════════════ Les filtres ═════════════════════════════ */

/**
 * Appelé par tc_search_data quand les sortes sont prêtes : remplit les ensembles (temp.tc1_<clé>) des critères en service et ajoute
 * à chaque sorte le filtre des critères qui la concernent (une sorte sans le filtre est « laissée de côté »).
 */
function tc1_prepare(PDO $pdo, array $o, array &$params, array &$kinds, bool $kiosk): void
{
    $f = $o['f'] ?? [];
    $on = array_values(array_intersect(array_keys($f), array_merge(TC1_FLAGS, TC1_RANGE, TC1_TEXT, array_keys(TC1_ENUM), ['ageen'])));
    if (!$on) { return; }
    $T = static fn(string $t) => tc_has_table($pdo, $t);
    $set = static function (string $k, array $ids) use ($pdo): string { tc_temp_fill($pdo, 'tc1_' . $k, array_values(array_unique(array_map('intval', $ids)))); return "(SELECT id FROM temp.tc1_$k)"; };
    $col = static fn(string $sql) => array_map('intval', $pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN));
    $inRange = static function (array $map, array $r, bool $zero = false, array $all = []): array {
        [$a, $b] = $r; $ok = static fn($n) => ($a === null || $n >= $a) && ($b === null || $n <= $b); $ids = [];
        foreach ($map as $id => $n) { foreach ((array) $n as $x) { if ($ok($x)) { $ids[] = (int) $id; break; } } }
        if ($zero && $ok(0)) { foreach ($all as $id) { if (!isset($map[$id])) { $ids[] = (int) $id; } } }
        return $ids;
    };
    $Fam = null; $fam = static function () use (&$Fam, $pdo) { return $Fam ??= tc1_family_sets($pdo); };
    $Pl = null; $places = static function () use (&$Pl, $pdo) { return $Pl ??= tc1_place_sets($pdo); };
    $P = []; $M = []; $S = []; $L = []; $A = []; $I = [];
    foreach ($on as $k) {
        $v = $f[$k];
        switch ($k) {
            /* 👤 Identité */
            case 'surnom':
                $want = $v === '*' ? '' : tc_fold_key((string) $v); $ids = [];
                foreach (tc1_nicknames($pdo) as $id => $ns) { foreach ($ns as $n) { if ($want === '' || str_contains($n, $want)) { $ids[] = $id; break; } } }
                $P[$k] = 'p.id IN ' . $set($k, $ids);
                break;
            case 'prenomrecu': $P[$k] = 'p.id IN ' . $set($k, tc1_name_origins($pdo)[$v] ?? []); break;
            case 'prenomepoque': $P[$k] = 'p.id IN ' . $set($k, tc1_name_epoch($pdo)[$v] ?? []); break;
            case 'sanssexe': $P[$k] = "COALESCE(p.gender,'') NOT IN ('male','female','nonbinary')"; break;
            case 'sansnom': $P[$k] = "trim(COALESCE(p.last_name,''))=''"; break;
            /* 👥 Parmi */
            case 'parraindu':
                $id = function_exists('tcp_person_id') ? tcp_person_id($pdo, (string) $v, $kiosk) : 0; $ids = [];
                if ($id) {
                    if ($T('event_witnesses')) { $ids = $col("SELECT w.person_id FROM event_witnesses w JOIN events e ON e.id=w.event_id JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=$id
                        AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND w.person_id IS NOT NULL AND (lower(w.note) LIKE '%parrain%' OR lower(w.note) LIKE '%marraine%')"); }
                    if ($T('person_relations')) { $ids = array_merge($ids, $col("SELECT other_id FROM person_relations WHERE rel_type='parrain' AND person_id=$id AND other_id IS NOT NULL UNION SELECT person_id FROM person_relations WHERE rel_type='filleul' AND other_id=$id")); }
                }
                $P[$k] = 'p.id IN ' . $set($k, array_diff($ids, [$id]));
                break;
            case 'memeanniv':
                $id = function_exists('tcp_person_id') ? tcp_person_id($pdo, (string) $v, $kiosk) : 0; $B = $id ? tc1_births($pdo) : []; $ids = [];
                if ($id && ($B[$id][1] ?? '') !== '') { $md = substr($B[$id][1], 5); foreach ($B as $p => $b) { if ($p !== $id && $b[1] !== '' && substr($b[1], 5) === $md) { $ids[] = $p; } } }
                $P[$k] = 'p.id IN ' . $set($k, $ids);
                break;
            /* 👪 Famille */
            case 'enfantsmorts': case 'petitsenfants':
                $all = $k === 'petitsenfants' ? $col('SELECT id FROM persons') : [];
                $P[$k] = 'p.id IN ' . $set($k, $inRange($fam()[$k], $v, $k === 'petitsenfants', $all));
                break;
            case 'moismariage': $P[$k] = 'p.id IN ' . $set($k, $inRange($fam()[$k], $v)); break;
            case 'mortecouches': case 'survecuenfants': case 'remarieannee': case 'demifrere': case 'neavantmariage': case 'mortanneemariage':
                $P[$k] = 'p.id IN ' . $set($k, $fam()[$k]);
                break;
            case 'doublesnoces':
                $ids = $col("SELECT f.partner1_id FROM families f JOIN events e ON e.family_id=f.id JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='MARR' AND length(COALESCE(e.sort_date,''))=10 AND e.place_id IS NOT NULL
                    AND EXISTS (SELECT 1 FROM events e2 JOIN event_types t2 ON t2.id=e2.event_type_id WHERE t2.gedcom_tag='MARR' AND e2.family_id IS NOT NULL AND e2.family_id<>e.family_id AND e2.sort_date=e.sort_date AND e2.place_id=e.place_id)
                    UNION SELECT f.partner2_id FROM families f JOIN events e ON e.family_id=f.id JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='MARR' AND length(COALESCE(e.sort_date,''))=10 AND e.place_id IS NOT NULL
                    AND EXISTS (SELECT 1 FROM events e2 JOIN event_types t2 ON t2.id=e2.event_type_id WHERE t2.gedcom_tag='MARR' AND e2.family_id IS NOT NULL AND e2.family_id<>e.family_id AND e2.sort_date=e.sort_date AND e2.place_id=e.place_id)");
                $P[$k] = 'p.id IN ' . $set($k, array_filter($ids));
                break;
            case 'ageen':
                [$y, $a, $b] = $v; $B = tc1_births($pdo); $D = tc1_deaths($pdo); $ids = [];
                $living = array_flip($col("SELECT id FROM persons WHERE living_status='living'"));
                foreach ($B as $p => $bb) {
                    $age = $y - $bb[0]; if ($age < 0 || ($a !== null && $age < $a) || ($b !== null && $age > $b)) { continue; }
                    if ((isset($D[$p]) && $D[$p][0] >= $y) || (!isset($D[$p]) && isset($living[$p]))) { $ids[] = $p; } // vivant cette année-là : sa mort est connue et vient après
                }
                $P[$k] = 'p.id IN ' . $set($k, $ids);
                break;
            /* 📍 Lieux */
            case 'sansmigration':
                if (function_exists('tc_fill_dist')) { tc_fill_dist($pdo); $P[$k] = 'p.id IN (SELECT id FROM temp.tc_x_dist WHERE moved=0)'; } else { $P[$k] = '0'; }
                break;
            case 'lieuxvie': case 'conjointkm': case 'mortloin': $P[$k] = 'p.id IN ' . $set($k, $inRange($places()[$k], $v)); break;
            case 'conjointvillage': $P[$k] = 'p.id IN ' . $set($k, $places()['conjointvillage']); break;
            case 'changepays':
                $s = $set($k, tc1_country_changed($pdo)); $lieude = function_exists('tc_lieude_sql') ? tc_lieude_sql($o) : '';
                $P[$k] = 'p.id IN (' . tc_people_with_event_sql("e.place_id IN $s" . $lieude) . ')';
                $L[$k] = "pl.id IN $s";
                $M[$k] = '(' . (tc_has_col($pdo, 'media', 'place_id') ? "m.place_id IN $s OR " : '') . "m.id IN (SELECT ml.media_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE e.place_id IN $s))";
                break;
            /* 📜 Sources */
            case 'sanscote': if (tc_has_col($pdo, 'sources', 'archive_cote')) { $S[$k] = "trim(COALESCE(s.archive_cote,''))=''"; } break;
            case 'citations':
                [$a, $b] = $v; $c = '(SELECT count(*) FROM source_links sl WHERE sl.source_record_id=s.id)';
                $S[$k] = "$c BETWEEN " . (int) ($a ?? 0) . ' AND ' . (int) ($b ?? 999999999);
                break;
            case 'actestemoin': $P[$k] = 'p.id IN ' . $set($k, $inRange(tc1_witness_counts($pdo), $v, true, $col('SELECT id FROM persons'))); break;
            /* 🖼 Documents */
            case 'sanspersonne':
                $M[$k] = "m.media_type='image' AND m.id NOT IN (SELECT media_id FROM media_links WHERE entity_type='person') AND m.id NOT IN (SELECT portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL)
                    AND m.id NOT IN (SELECT ml.media_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE e.person_id IS NOT NULL OR e.family_id IS NOT NULL)
                    AND m.id NOT IN (SELECT media_id FROM media_links WHERE entity_type='family')" . ($T('media_tags') ? ' AND m.id NOT IN (SELECT media_id FROM media_tags WHERE person_id IS NOT NULL)' : '');
                break;
            case 'teinte': $M[$k] = 'm.id IN ' . $set($k, tc1_tints($pdo)[$v] ?? []); break;
            /* 🧩 Mon travail */
            case 'danspanier':
                if ($kiosk || !$T('cx_basket_items')) { break; }
                $bk = static fn(string $kind) => "(SELECT ref_id FROM cx_basket_items WHERE kind='$kind')";
                $P[$k] = 'p.id IN ' . $bk('person'); $M[$k] = 'm.id IN ' . $bk('media'); $S[$k] = 's.id IN ' . $bk('source'); $L[$k] = 'pl.id IN ' . $bk('place');
                $A[$k] = 'a.id IN ' . $bk('act'); $I[$k] = 'i.id IN ' . $bk('investigation');
                break;
            case 'avecetiquette':
                if (!$T('label_links')) { break; }
                $lb = static fn(string $t) => "(SELECT entity_id FROM label_links WHERE entity_type='$t')";
                $P[$k] = 'p.id IN ' . $lb('person'); $M[$k] = 'm.id IN ' . $lb('media'); $S[$k] = 's.id IN ' . $lb('source');
                break;
        }
    }
    foreach (['person' => $P, 'media' => $M, 'source' => $S, 'place' => $L, 'act' => $A, 'investigation' => $I] as $kk => $list) {
        if (!isset($kinds[$kk])) { continue; }
        foreach ($list as $k => $sql) { $kinds[$kk]['f']['x_' . $k] = $sql; }
    }
}
