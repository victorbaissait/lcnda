<?php
declare(strict_types=1);

/**
 * LCNDA — 🔎 Tout chercher : les critères du lot « c2 » (critères 33 à 64 de la liste validée « Tout »).
 * Inclus par lib/tout_chercher.php ; branché par des lignes d'une ligne (tc2_bar_keys, tc2_apply_field, tc2_clean_f, tc2_f_label, tc2_prepare).
 * Chaque critère lit des données qui existent déjà dans l'app (rien d'inventé) ; sans elles, rien n'est trouvé :
 *  · mort-à:hôpital|hospice|mer|étranger|colonies   l'événement « Décès » : son lieu, son adresse, sa description (« à l'Hôtel-Dieu », « en mer ») ;
 *                    étranger : le pays du lieu (comme avec:etranger) ; colonies : les pays de l'état civil des ANOM (lib/archives_dispo.php, AD_COLONIES), avant leur indépendance
 *  · avec:mariage-même-jour-fratrie   deux enfants d'un même couple mariés le même jour (dates complètes)
 *  · écart-fratrie:15..   les années entre la naissance de l'aîné et celle du dernier enfant (les parents)
 *  · avec:enfant-tardif   un enfant à 45 ans ou plus (mère) / 60 ans ou plus (père)
 *  · chemins:3..          un ancêtre présent N fois chez la personne de départ (numéros Sosa : comme Listes → Implexe)
 *  · avec:branche-éteinte  « Branches fermées » : descendance déclarée éteinte
 *  · avec:sosa-pair | avec:sosa-impair   les ancêtres de la personne de départ, par leur numéro Sosa
 *  · avec:portrait | sans:portrait     le portrait de la fiche
 *  · avec:lettre          cité dans une lettre ou une carte postale (fiche liée, visage nommé, expéditeur ou destinataire, nom cité)
 *  · avec:mémoire         un souvenir de la Mémoire familiale rattaché à la personne
 *  · sans:naissance | sans:baptême     un baptême sans naissance notée, ou l'inverse
 *  · avec:âge-différent   l'âge écrit au décès (« âgé de 54 ans ») n'est pas l'âge calculé (à un an près si une date n'est pas complète)
 *  · né-mariage-parents:jour|mois      né le jour même, ou le mois même, du mariage de ses parents
 *  · avec:prénom-autre-sexe  un prénom donné surtout à l'autre sexe (le fichier des prénoms de l'INSEE importé ; sinon les prénoms de la base)
 *  · avec:né-hors-domicile   né ailleurs qu'au domicile de ses parents cette année-là (événements « Lieu de résidence », « Domicile »)
 *  · avec:enfant-trouvé   enfant abandonné, pupille, « parents inconnus » (placements, branches fermées, acte de naissance)
 *  · avec:posthume        né après la mort de son père
 *  · avec:épouse-plus-âgée  · avec:veuf-épouse-veuve  · avec:échange-mariages  · avec:mariage-village-époux  · avec:contrat-mariage  · avec:divorce
 *  · mort-proche:jour|semaine   mort le même jour (ou à 7 jours près) qu'un parent, un enfant, un frère, une sœur, son conjoint
 *  · avec:décès-groupés   au moins 3 décès au même lieu en 30 jours (dates complètes) : une épidémie locale ?
 *  · avec:mort-année-naissance-enfant   mort l'année de la naissance d'un de ses enfants (ou dans l'année qui suit, dates complètes)
 *  · avec:accident        la cause ou la description du décès dit un accident (noyé, chute, écrasé…)
 *  · avec:sépulture       une tombe notée (Cimetière), ou une inhumation / crémation avec son lieu
 * Déjà là sous un autre nom (pas de doublon) : délai-baptême:0..1 (baptisé le jour même ou le lendemain), durée-mariage:50.. (plus de … ans de mariage),
 *  avec:implexe (chemins:2..), âge-mère:45.. / âge-père:60.. (l'enfant), cause: (le texte de la cause), avec:etranger (n'importe quel événement).
 *  · avec:jamais-ouvert | avec:déjà-ouvert   la fiche jamais (ou déjà) ouverte depuis le début de l'historique des fiches ouvertes (lib/fiches_ouvertes.php)
 *  · ouvert:7j|mois|année|AAAA   ouverte ces 7 derniers jours, ces 30 derniers jours, ces 12 derniers mois, ou au moins une fois cette année-là
 *    (les ouvertures d'avant le début de l'historique ne sont pas connues ; en consultation : ignorés, l'historique est celui du propriétaire)
 * En consultation (kiosque) : branche éteinte (travail de recherche) ignorée ; les successions ne comptent pas pour le contrat de mariage ; les lettres scellées non plus.
 * Les calculs sont gardés tant que la base ne change pas (calc_cached). Essai : tests/test-tout-chercher-c2.js
 */

const TC2_AVEC = ['mariage-meme-jour-fratrie' => 'mariagefratrie', 'mariage-fratrie' => 'mariagefratrie', 'enfant-tardif' => 'enfanttardif', 'branche-eteinte' => 'eteinte', 'eteinte' => 'eteinte',
    'sosa-pair' => 'sosapair', 'sosa-impair' => 'sosaimpair', 'portrait' => 'portrait', 'lettre' => 'lettre', 'carte-postale' => 'lettre', 'memoire' => 'memoire', 'souvenir' => 'memoire',
    'age-different' => 'agediff', 'prenom-autre-sexe' => 'prenomsexe', 'ne-hors-domicile' => 'horsdomicile', 'enfant-trouve' => 'trouve', 'trouve' => 'trouve', 'posthume' => 'posthume',
    'enfant-posthume' => 'posthume', 'epouse-plus-agee' => 'epouseagee', 'veuf-epouse-veuve' => 'veufveuve', 'echange-mariages' => 'echange', 'mariage-village-epoux' => 'villageepoux',
    'contrat-mariage' => 'contrat', 'contrat-de-mariage' => 'contrat', 'divorce' => 'divorce', 'separation' => 'divorce', 'deces-groupes' => 'decesgroupes',
    'mort-annee-naissance-enfant' => 'mortnaissance', 'accident' => 'accident', 'mort-accident' => 'accident', 'sepulture' => 'sepulture', 'tombe' => 'sepulture',
    'jamais-ouvert' => 'jamaisouvert', 'jamais-ouverte' => 'jamaisouvert', 'deja-ouvert' => 'dejaouvert', 'deja-ouverte' => 'dejaouvert'];
const TC2_SANS = ['portrait' => 'sansportrait', 'naissance' => 'sansnaissance', 'bapteme' => 'sansbapteme'];
const TC2_FLAGS = ['mariagefratrie', 'enfanttardif', 'eteinte', 'sosapair', 'sosaimpair', 'portrait', 'sansportrait', 'lettre', 'memoire', 'sansnaissance', 'sansbapteme', 'agediff',
    'prenomsexe', 'horsdomicile', 'trouve', 'posthume', 'epouseagee', 'veufveuve', 'echange', 'villageepoux', 'contrat', 'divorce', 'decesgroupes', 'mortnaissance', 'accident', 'sepulture', 'jamaisouvert', 'dejaouvert'];
const TC2_ENUM = ['morta' => ['hopital', 'hospice', 'mer', 'etranger', 'colonies'], 'nemariage' => ['jour', 'mois'], 'mortproche' => ['jour', 'semaine']];
const TC2_RANGE = ['ecartfratrie', 'chemins'];
const TC2_VALUES = ['morta' => ['hopital' => 'hopital', 'hotel-dieu' => 'hopital', 'clinique' => 'hopital', 'hospice' => 'hospice', 'asile' => 'hospice', 'mer' => 'mer', 'en-mer' => 'mer',
        'etranger' => 'etranger', 'a-l-etranger' => 'etranger', 'colonies' => 'colonies', 'colonie' => 'colonies', 'aux-colonies' => 'colonies'],
    'nemariage' => ['jour' => 'jour', 'le-jour' => 'jour', 'mois' => 'mois', 'le-mois' => 'mois'],
    'mortproche' => ['jour' => 'jour', 'meme-jour' => 'jour', 'semaine' => 'semaine', 'meme-semaine' => 'semaine']];
const TC2_KIOSK_OFF = ['eteinte', 'jamaisouvert', 'dejaouvert', 'ouvert'];
/** ouvert: → 7j | mois | annee | une année */
const TC2_OUVERT = ['7j' => '7j', '7-jours' => '7j', 'semaine' => '7j', 'mois' => 'mois', '30j' => 'mois', 'annee' => 'annee', '12-mois' => 'annee', 'an' => 'annee'];
const TC2_TABLES = ['persons', 'events', 'families', 'family_children', 'places', 'event_types'];

/** les clés écrites dans la barre (repliées) → la clé */
function tc2_bar_keys(): array
{
    return ['mort-a' => 'morta', 'morta' => 'morta', 'ne-mariage-parents' => 'nemariage', 'nemariage' => 'nemariage', 'mort-proche' => 'mortproche', 'mortproche' => 'mortproche',
        'ecart-fratrie' => 'ecartfratrie', 'ecartfratrie' => 'ecartfratrie', 'chemins' => 'chemins', 'ouvert' => 'ouvert', 'ouverte' => 'ouvert'];
}

/** un « clé:valeur » de la barre → $o['f'] ; true : c'était l'un des miens */
function tc2_apply_field(array &$o, string $k, string $v, string $fv): bool
{
    if ($k === 'avec') { if (!isset(TC2_AVEC[$fv])) { return false; } $o['f'][TC2_AVEC[$fv]] = 1; return true; }
    if ($k === 'sans') { if (!isset(TC2_SANS[$fv])) { return false; } $o['f'][TC2_SANS[$fv]] = 1; return true; }
    if ($k === 'ouvert') { if (isset(TC2_OUVERT[$fv])) { $o['f']['ouvert'] = TC2_OUVERT[$fv]; } elseif (preg_match('/^(1[89]|2\d)\d\d$/', $fv)) { $o['f']['ouvert'] = $fv; } return true; }
    if (isset(TC2_VALUES[$k])) { if (isset(TC2_VALUES[$k][$fv])) { $o['f'][$k] = TC2_VALUES[$k][$fv]; } return true; }
    if (in_array($k, TC2_RANGE, true)) {
        if (($r = tc_range((string) preg_replace('/\s*(ans|fois)$/u', '', $fv))) !== null) { $o['f'][$k] = $r; }
        return true;
    }
    return false;
}

/** les miens, nettoyés (ajoutés à tc_clean_f) */
function tc2_clean_f(array $f): array
{
    $out = [];
    foreach (TC2_FLAGS as $k) { if (!empty($f[$k])) { $out[$k] = 1; } }
    foreach (TC2_ENUM as $k => $ok) { if (in_array($f[$k] ?? null, $ok, true)) { $out[$k] = $f[$k]; } }
    foreach (TC2_RANGE as $k) {
        if (!is_array($f[$k] ?? null)) { continue; }
        $a = is_numeric($f[$k][0] ?? null) ? max(0, min(9999, (int) $f[$k][0])) : null; $b = is_numeric($f[$k][1] ?? null) ? max(0, min(9999, (int) $f[$k][1])) : null;
        if ($a !== null && $b !== null && $a > $b) { [$a, $b] = [$b, $a]; }
        if ($a !== null || $b !== null) { $out[$k] = [$a, $b]; }
    }
    $ov = (string) (is_scalar($f['ouvert'] ?? null) ? $f['ouvert'] : '');
    if (in_array($ov, TC2_OUVERT, true) || preg_match('/^(1[89]|2\d)\d\d$/', $ov)) { $out['ouvert'] = $ov; }
    if (tc_kiosk()) { $out = array_diff_key($out, array_flip(TC2_KIOSK_OFF)); }
    return $out;
}

/** les mots de l'étiquette ; null : pas l'un des miens */
function tc2_f_label(string $k, $v): ?string
{
    $rng = static function ($r, string $u) { [$a, $b] = $r;
        if ($a !== null && $b !== null) { return ($a === $b ? (string) $a : tc_t('de {a} à {b}', ['a' => $a, 'b' => $b])) . ' ' . $u; }
        return ($a !== null ? tc_t('au moins {n}', ['n' => $a]) : tc_t('au plus {n}', ['n' => $b])) . ' ' . $u; };
    return match ($k) {
        'morta' => ['hopital' => tc_t('mort à l’hôpital'), 'hospice' => tc_t('mort à l’hospice'), 'mer' => tc_t('mort en mer'), 'etranger' => tc_t('mort à l’étranger'), 'colonies' => tc_t('mort aux colonies')][$v] ?? '',
        'nemariage' => $v === 'jour' ? tc_t('né le jour du mariage de ses parents') : tc_t('né le mois du mariage de ses parents'),
        'mortproche' => $v === 'jour' ? tc_t('mort le même jour qu’un proche') : tc_t('mort la même semaine qu’un proche'),
        'ecartfratrie' => tc_t('écart entre l’aîné et le dernier enfant : {x}', ['x' => $rng($v, tc_t('ans'))]),
        'chemins' => tc_t('ancêtre présent {x} chez la personne de départ', ['x' => $rng($v, tc_t('fois'))]),
        'mariagefratrie' => tc_t('marié le même jour qu’un frère ou une sœur'), 'enfanttardif' => tc_t('enfant après 45 ans (mère) ou 60 ans (père)'),
        'eteinte' => tc_t('branche éteinte'), 'sosapair' => tc_t('Sosa pair (côté père)'), 'sosaimpair' => tc_t('Sosa impair (côté mère)'),
        'portrait' => tc_t('avec un portrait'), 'sansportrait' => tc_t('sans portrait'), 'lettre' => tc_t('cité dans une lettre ou une carte postale'),
        'memoire' => tc_t('un souvenir dans la Mémoire familiale'), 'sansnaissance' => tc_t('baptême sans naissance'), 'sansbapteme' => tc_t('naissance sans baptême'),
        'agediff' => tc_t('âge écrit au décès différent de l’âge calculé'), 'prenomsexe' => tc_t('prénom surtout donné à l’autre sexe'), 'horsdomicile' => tc_t('né hors du domicile de ses parents'),
        'trouve' => tc_t('enfant trouvé, parents inconnus'), 'posthume' => tc_t('enfant posthume'), 'epouseagee' => tc_t('épouse plus âgée que son mari'),
        'veufveuve' => tc_t('un veuf épouse une veuve'), 'echange' => tc_t('échange de mariages entre deux fratries'), 'villageepoux' => tc_t('mariage dans le village de l’époux'),
        'contrat' => tc_t('contrat de mariage'), 'divorce' => tc_t('divorce ou séparation'), 'decesgroupes' => tc_t('décès groupés au même lieu (épidémie locale ?)'),
        'mortnaissance' => tc_t('mort l’année de la naissance d’un enfant'), 'accident' => tc_t('mort par accident'), 'sepulture' => tc_t('sépulture connue'),
        'jamaisouvert' => tc_t('fiche jamais ouverte'), 'dejaouvert' => tc_t('fiche déjà ouverte'),
        'ouvert' => ['7j' => tc_t('fiche ouverte ces 7 derniers jours'), 'mois' => tc_t('fiche ouverte ces 30 derniers jours'), 'annee' => tc_t('fiche ouverte ces 12 derniers mois')][$v] ?? tc_t('fiche ouverte en {y}', ['y' => $v]),
        default => null,
    };
}

/* ═════════════════════════════ Les données ═════════════════════════════ */

/** un calcul gardé tant que ces tables ne changent pas */
function tc2_cached(PDO $pdo, string $name, array $tables, array $extra, callable $fn): array
{
    $tables = array_values(array_filter($tables, static fn($t) => tc_has_table($pdo, $t)));
    try { if (function_exists('calc_cached')) { $v = calc_cached($pdo, 'tc-c2-' . $name, $tables, $extra, $fn); return is_array($v) ? $v : []; } } catch (Throwable $_) {}
    return $fn();
}

/** une date AAAA-MM-JJ → un numéro de jour (pour compter les jours entre deux dates) */
function tc2_day(string $d): ?int
{
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $d, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { return null; }
    $y = (int) $m[1]; $mo = (int) $m[2]; $a = intdiv(14 - $mo, 12); $yy = $y + 4800 - $a; $mm = $mo + 12 * $a - 3;
    return (int) $m[3] + intdiv(153 * $mm + 2, 5) + 365 * $yy + intdiv($yy, 4) - intdiv($yy, 100) + intdiv($yy, 400) - 32045;
}

/** a avant b ? (deux points [année, clé AAAA, AAAA-MM ou AAAA-MM-JJ]) : par la clé si les deux sont complètes, sinon par l'année (strictement) */
function tc2_before(array $a, array $b): bool
{
    if (strlen($a[1]) === 10 && strlen($b[1]) === 10) { return $a[1] < $b[1]; }
    return $a[0] > 0 && $b[0] > 0 && $a[0] < $b[0];
}

/**
 * Les dates et les lieux de vie de chacun : [id => ['g' => sexe, 'b' => [année, clé, lieu], 'd' => [année, clé, lieu], 'B' => naissance notée, 'C' => baptême noté]]
 * (la naissance d'abord, sinon le baptême ; le décès d'abord, sinon l'inhumation)
 */
function tc2_vital(PDO $pdo): array
{
    return tc2_cached($pdo, 'vital', TC2_TABLES, [], static function () use ($pdo) {
        $v = [];
        foreach ($pdo->query('SELECT id, gender FROM persons') as $r) { $v[(int) $r['id']] = ['g' => (string) $r['gender'], 'b' => null, 'd' => null, 'B' => false, 'C' => false, 'rb' => 9, 'rd' => 9]; }
        $rows = $pdo->query("SELECT e.person_id AS p, t.gedcom_tag AS tag, COALESCE(e.year,0) AS y, COALESCE(e.sort_date,'') AS k, e.place_id AS pl FROM events e JOIN event_types t ON t.id=e.event_type_id
            WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI','CREM') ORDER BY e.id");
        foreach ($rows as $r) {
            $p = (int) $r['p']; if (!isset($v[$p])) { continue; }
            $tag = (string) $r['tag']; $pt = [(int) $r['y'], (string) $r['k'], (int) ($r['pl'] ?? 0)];
            if ($tag === 'BIRT') { $v[$p]['B'] = true; }
            if ($tag === 'CHR' || $tag === 'BAPM') { $v[$p]['C'] = true; }
            $birth = in_array($tag, ['BIRT', 'CHR', 'BAPM'], true); $rank = in_array($tag, ['BIRT', 'DEAT'], true) ? 0 : 1; $slot = $birth ? 'b' : 'd'; $rk = $birth ? 'rb' : 'rd';
            if ($pt[0] <= 0 && !$pt[2]) { continue; }
            $cur = $v[$p][$slot];
            if ($cur === null || $rank < $v[$p][$rk] || ($rank === $v[$p][$rk] && (($cur[0] <= 0 && $pt[0] > 0) || (strlen($pt[1]) > strlen($cur[1]) && $pt[0] === $cur[0]) || (!$cur[2] && $pt[2])))) {
                $v[$p][$slot] = $pt; $v[$p][$rk] = $rank;
            }
        }
        foreach ($v as &$x) { unset($x['rb'], $x['rd']); }
        unset($x);
        return $v;
    });
}

/** les familles : id → [partenaire 1, partenaire 2, [enfants biologiques], mariage [année, clé, lieu] ou null] */
function tc2_families(PDO $pdo): array
{
    return tc2_cached($pdo, 'families', TC2_TABLES, [], static function () use ($pdo) {
        $f = [];
        foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $r) { $f[(int) $r['id']] = [(int) $r['partner1_id'], (int) $r['partner2_id'], [], null]; }
        foreach ($pdo->query("SELECT family_id, child_id, COALESCE(relation_to_partner1,'') AS r1, COALESCE(relation_to_partner2,'') AS r2 FROM family_children ORDER BY family_id, position, id") as $r) {
            $id = (int) $r['family_id'];
            if (isset($f[$id]) && in_array($r['r1'], ['', 'biological', 'birth'], true) && in_array($r['r2'], ['', 'biological', 'birth'], true)) { $f[$id][2][] = (int) $r['child_id']; }
        }
        foreach ($pdo->query("SELECT e.family_id AS f, COALESCE(e.year,0) AS y, COALESCE(e.sort_date,'') AS k, e.place_id AS pl FROM events e JOIN event_types t ON t.id=e.event_type_id
            WHERE e.family_id IS NOT NULL AND t.gedcom_tag IN ('MARR','MRCI','MRRE') ORDER BY CASE t.gedcom_tag WHEN 'MARR' THEN 0 ELSE 1 END, e.id") as $r) {
            $id = (int) $r['f'];
            if (isset($f[$id]) && $f[$id][3] === null && ((int) $r['y'] > 0 || $r['pl'])) { $f[$id][3] = [(int) $r['y'], (string) $r['k'], (int) ($r['pl'] ?? 0)]; }
        }
        return $f;
    });
}

/** les parents biologiques de chacun (enfant → [ids]) et les familles d'où il vient (enfant → [familles]) */
function tc2_parents(array $fams): array
{
    $par = []; $of = [];
    foreach ($fams as $fid => [$a, $b, $kids]) { foreach ($kids as $c) { foreach ([$a, $b] as $p) { if ($p) { $par[$c][$p] = $p; } } $of[$c][] = $fid; } }
    return [$par, $of];
}

/** les numéros Sosa de la personne de départ : [id => [numéros]] (comme Listes → SOSA, 20 générations) */
function tc2_sosas(PDO $pdo): array
{
    $root = function_exists('tc_sosa_root') ? tc_sosa_root($pdo) : 0;
    if (!$root || !function_exists('sosa_positions')) { return []; }
    return tc2_cached($pdo, 'sosa', ['persons', 'families', 'family_children', 'app_settings'], [$root], static function () use ($pdo, $root) {
        try { $s = sosa_positions($pdo, $root, 60000)['personSosas'] ?? []; } catch (Throwable $_) { return []; }
        return array_map(static fn($l) => array_map('strval', $l), $s);
    });
}

/** un texte replié : sans accents, en minuscules, les apostrophes droites */
function tc2_fold(string $s): string { return mb_strtolower(str_replace(['’', '‘', 'œ', 'Œ'], ["'", "'", 'oe', 'oe'], function_exists('ascii_fold') ? ascii_fold($s) : $s)); }

/** ⚰ mort à l'hôpital, à l'hospice, en mer, à l'étranger, aux colonies */
function tc2_death_where(PDO $pdo, string $what): array
{
    return tc2_cached($pdo, 'morta-' . $what, TC2_TABLES, [], static function () use ($pdo, $what) {
        if (in_array($what, ['colonies', 'etranger'], true) && !defined('AD_COLONIES') && is_file(__DIR__ . '/archives_dispo.php')) { require_once __DIR__ . '/archives_dispo.php'; }
        $rx = ['hopital' => '/\b(hopital|hopitaux|hotel[- ]dieu|clinique|infirmerie|ambulance|maison de sante|sanatorium)\b/u',
            'hospice' => '/\b(hospice|asile|maison de retraite|ehpad|maison de vieillards|hospice des vieillards)\b/u',
            'mer' => '/\b(en mer|a bord|naufrage|perdu en mer|disparu en mer|au large|en haute mer)\b/u'][$what] ?? '';
        $cols = tc_has_col($pdo, 'events', 'former_country') ? "COALESCE(e.former_place_name,'') AS fp, COALESCE(e.former_country,'') AS fc" : "'' AS fp, '' AS fc";
        $out = [];
        foreach ($pdo->query("SELECT e.person_id AS p, COALESCE(e.year,0) AS y, COALESCE(e.description,'')||' '||COALESCE(e.title,'')||' '||COALESCE(e.address,'') AS t, $cols,
            COALESCE(pl.name,'') AS pn, COALESCE(pl.county,'') AS pc, COALESCE(pl.country,'') AS co FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
            WHERE e.person_id IS NOT NULL AND t.gedcom_tag='DEAT'") as $r) {
            $hit = false;
            if ($rx !== '') { $hit = (bool) preg_match($rx, tc2_fold($r['t'] . ' ' . $r['pn'] . ' ' . $r['fp'])); }
            elseif ($what === 'etranger') {
                foreach ([$r['co'], $r['fc']] as $c) { $c = trim(tc2_fold($c)); if ($c !== '' && !in_array($c, ['france', 'fr', 'royaume de france', 'republique francaise'], true)) { $hit = true; } }
                if (!$hit && trim($r['co']) === '' && defined('AD_FOREIGN')) { $hit = (bool) preg_match(AD_FOREIGN, trim((string) $r['pn'])); }
            } elseif ($what === 'colonies' && defined('AD_COLONIES')) {
                $y = (int) $r['y'];
                foreach ([$r['co'], $r['fc'], $r['pn'], $r['pc']] as $c) {
                    $c = trim((string) $c);
                    if ($c === '' || !preg_match(AD_COLONIES, $c)) { continue; }
                    $late = (bool) preg_match('/^(comores|djibouti)$/iu', $c); // indépendantes en 1975 et 1977 ; les autres au plus tard en 1962
                    if ($y > 0 && $y <= ($late ? 1977 : 1962)) { $hit = true; }
                }
            }
            if ($hit) { $out[] = (int) $r['p']; }
        }
        return array_values(array_unique($out));
    });
}

/** 👪 les ensembles calculés sur les familles (un seul passage par critère, gardé) */
function tc2_family_set(PDO $pdo, string $k, array $f): array
{
    $extra = [$k, $f[$k] ?? null];
    return tc2_cached($pdo, 'fam-' . $k, array_merge(TC2_TABLES, ['app_settings']), $extra, static function () use ($pdo, $k, $f) {
        $V = tc2_vital($pdo); $F = tc2_families($pdo); [$par, $of] = tc2_parents($F);
        $out = [];
        $bp = static fn(int $p) => $V[$p]['b'] ?? null; $dp = static fn(int $p) => $V[$p]['d'] ?? null;
        switch ($k) {
            case 'mariagefratrie': // deux enfants d'un même couple mariés le même jour
                $wed = []; // personne → [dates complètes de ses mariages]
                foreach ($F as [$a, $b, , $m]) { if ($m && strlen($m[1]) === 10) { foreach ([$a, $b] as $p) { if ($p) { $wed[$p][] = $m[1]; } } } }
                foreach ($F as [, , $kids]) {
                    $by = [];
                    foreach (array_unique($kids) as $c) { foreach (array_unique($wed[$c] ?? []) as $d) { $by[$d][] = $c; } }
                    foreach ($by as $l) { if (count(array_unique($l)) >= 2) { array_push($out, ...$l); } }
                }
                break;
            case 'ecartfratrie': // les parents : entre la naissance de l'aîné et celle du dernier
                [$lo, $hi] = $f['ecartfratrie']; $ys = [];
                foreach ($F as [$a, $b, $kids]) { foreach ($kids as $c) { $y = $bp($c)[0] ?? 0; if ($y > 0) { foreach ([$a, $b] as $p) { if ($p) { $ys[$p][$c] = $y; } } } } }
                foreach ($ys as $p => $l) { if (count($l) < 2) { continue; } $s = max($l) - min($l); if (($lo === null || $s >= $lo) && ($hi === null || $s <= $hi)) { $out[] = $p; } }
                break;
            case 'enfanttardif': // un enfant à 45 ans ou plus (mère), 60 ou plus (père)
                foreach ($par as $c => $ps) {
                    $cy = $bp($c)[0] ?? 0; if ($cy <= 0) { continue; }
                    foreach ($ps as $p) { $py = $bp($p)[0] ?? 0; $g = $V[$p]['g'] ?? ''; if ($py > 0 && ($g === 'female' || $g === 'male') && $cy - $py >= ($g === 'female' ? 45 : 60)) { $out[] = $p; } }
                }
                break;
            case 'nemariage': // né le jour (ou le mois) du mariage de ses parents
                foreach ($F as [, , $kids, $m]) {
                    if (!$m) { continue; }
                    foreach ($kids as $c) {
                        $b = $bp($c); if (!$b) { continue; }
                        if ($f['nemariage'] === 'jour' ? (strlen($m[1]) === 10 && $b[1] === $m[1]) : (strlen($m[1]) >= 7 && strlen($b[1]) >= 7 && substr($b[1], 0, 7) === substr($m[1], 0, 7))) { $out[] = $c; }
                    }
                }
                break;
            case 'posthume': // né après la mort de son père
                foreach ($par as $c => $ps) {
                    $b = $bp($c); if (!$b) { continue; }
                    foreach ($ps as $p) { $d = $dp($p); if ($d && ($V[$p]['g'] ?? '') === 'male' && tc2_before($d, $b)) { $out[] = $c; } }
                }
                break;
            case 'mortnaissance': // mort l'année de la naissance d'un de ses enfants (ou moins d'un an après, dates complètes)
                foreach ($par as $c => $ps) {
                    $b = $bp($c); if (!$b || $b[0] <= 0) { continue; }
                    foreach ($ps as $p) {
                        $d = $dp($p); if (!$d || $d[0] <= 0) { continue; }
                        $j1 = strlen($b[1]) === 10 ? tc2_day($b[1]) : null; $j2 = strlen($d[1]) === 10 ? tc2_day($d[1]) : null;
                        if ($d[0] === $b[0] || ($j1 !== null && $j2 !== null && $j2 >= $j1 && $j2 - $j1 <= 365)) { $out[] = $p; }
                    }
                }
                break;
            case 'epouseagee': // l'épouse est née avant son mari
                foreach ($F as [$a, $b]) {
                    if (!$a || !$b) { continue; }
                    $w = ($V[$a]['g'] ?? '') === 'female' ? $a : (($V[$b]['g'] ?? '') === 'female' ? $b : 0); $h = $w === $a ? $b : $a;
                    if (!$w || ($V[$h]['g'] ?? '') !== 'male') { continue; }
                    $bw = $bp($w); $bh = $bp($h);
                    if ($bw && $bh && tc2_before($bw, $bh)) { $out[] = $w; $out[] = $h; }
                }
                break;
            case 'veufveuve': // les deux époux ont perdu un conjoint avant ce mariage
                $spouses = [];
                foreach ($F as $fid => [$a, $b]) { if ($a && $b) { $spouses[$a][$fid] = $b; $spouses[$b][$fid] = $a; } }
                $widowed = static function (int $p, int $fid, array $m) use ($spouses, $dp): bool {
                    foreach ($spouses[$p] ?? [] as $of => $s) { if ($of === $fid) { continue; } $d = $dp($s); if ($d && tc2_before($d, $m)) { return true; } }
                    return false;
                };
                foreach ($F as $fid => [$a, $b, , $m]) { if ($a && $b && $m && $m[0] > 0 && $widowed($a, $fid, $m) && $widowed($b, $fid, $m)) { $out[] = $a; $out[] = $b; } }
                break;
            case 'echange': // deux frères et sœurs d'une famille mariés à deux frères et sœurs d'une autre
                $pairs = [];
                foreach ($F as [$a, $b]) {
                    if (!$a || !$b) { continue; }
                    foreach ($of[$a] ?? [] as $fa) { foreach ($of[$b] ?? [] as $fb) { if ($fa === $fb) { continue; } $key = min($fa, $fb) . ':' . max($fa, $fb); $pairs[$key][] = [$a, $b]; } }
                }
                foreach ($pairs as $l) {
                    if (count($l) < 2) { continue; }
                    $people = array_unique(array_merge(...$l));
                    if (count($people) >= 4) { array_push($out, ...$people); }
                }
                break;
            case 'villageepoux': // le mariage au village (de naissance) de l'époux, pas à celui de l'épouse
                foreach ($F as [$a, $b, , $m]) {
                    if (!$a || !$b || !$m || !$m[2]) { continue; }
                    $h = ($V[$a]['g'] ?? '') === 'male' ? $a : (($V[$b]['g'] ?? '') === 'male' ? $b : 0); $w = $h === $a ? $b : $a;
                    if (!$h || ($V[$w]['g'] ?? '') !== 'female') { continue; }
                    $ph = $bp($h)[2] ?? 0; $pw = $bp($w)[2] ?? 0;
                    if ($ph && $pw && $ph === $m[2] && $pw !== $m[2]) { $out[] = $h; $out[] = $w; }
                }
                break;
            case 'mortproche': // mort le même jour (ou à 7 jours près) qu'un parent, un enfant, un frère, une sœur, son conjoint
                $near = $f['mortproche'] === 'jour' ? 0 : 7; $day = [];
                foreach ($V as $p => $x) { if (($x['d'][1] ?? '') !== '' && strlen($x['d'][1]) === 10) { $j = tc2_day($x['d'][1]); if ($j !== null) { $day[$p] = $j; } } }
                $rel = [];
                foreach ($F as [$a, $b, $kids]) {
                    $all = array_values(array_unique(array_filter([$a, $b, ...$kids])));
                    foreach ($all as $x) { foreach ($all as $y) { if ($x !== $y) { $rel[$x][$y] = true; } } } // conjoints, parents et enfants, frères et sœurs
                }
                foreach ($day as $p => $j) { foreach (array_keys($rel[$p] ?? []) as $q) { if (isset($day[$q]) && abs($day[$q] - $j) <= $near) { $out[] = $p; break; } } }
                break;
            case 'decesgroupes': // au moins 3 décès au même lieu en 30 jours
                $by = [];
                foreach ($V as $p => $x) { $d = $x['d'] ?? null; if ($d && $d[2] && strlen($d[1]) === 10 && ($j = tc2_day($d[1])) !== null) { $by[$d[2]][] = [$j, $p]; } }
                foreach ($by as $l) {
                    if (count($l) < 3) { continue; }
                    usort($l, static fn($x, $y) => $x[0] <=> $y[0]);
                    $n = count($l);
                    for ($i = 0, $s = 0; $i < $n; $i++) {
                        while ($l[$i][0] - $l[$s][0] > 30) { $s++; }
                        if ($i - $s + 1 >= 3) { for ($k2 = $s; $k2 <= $i; $k2++) { $out[] = $l[$k2][1]; } }
                    }
                }
                break;
            case 'horsdomicile': // né ailleurs qu'au domicile de ses parents cette année-là
                $home = []; // personne → [[année, lieu]]
                foreach ($pdo->query("SELECT e.person_id AS p, e.family_id AS f, COALESCE(e.year,0) AS y, e.place_id AS pl FROM events e JOIN event_types t ON t.id=e.event_type_id
                    WHERE e.place_id IS NOT NULL AND e.year>0 AND (t.gedcom_tag='RESI' OR t.slug='domicile' OR t.gedcom_tag='CENS')") as $r) {
                    $who = $r['p'] ? [(int) $r['p']] : (isset($F[(int) $r['f']]) ? array_filter([$F[(int) $r['f']][0], $F[(int) $r['f']][1]]) : []);
                    foreach ($who as $p) { $home[$p][] = [(int) $r['y'], (int) $r['pl']]; }
                }
                foreach ($par as $c => $ps) {
                    $b = $bp($c); if (!$b || !$b[2] || $b[0] <= 0) { continue; }
                    $known = []; foreach ($ps as $p) { foreach ($home[$p] ?? [] as [$y, $pl]) { if (abs($y - $b[0]) <= 1) { $known[$pl] = true; } } }
                    if ($known && !isset($known[$b[2]])) { $out[] = $c; }
                }
                break;
            case 'chemins': // un ancêtre présent N fois chez la personne de départ
                [$lo, $hi] = $f['chemins'];
                foreach (tc2_sosas($pdo) as $p => $l) { $n = count($l); if (($lo === null || $n >= $lo) && ($hi === null || $n <= $hi)) { $out[] = (int) $p; } }
                break;
            case 'sosapair': case 'sosaimpair':
                foreach (tc2_sosas($pdo) as $p => $l) { foreach ($l as $s) { if (((int) substr($s, -1) % 2 === 0) === ($k === 'sosapair')) { $out[] = (int) $p; break; } } }
                break;
            case 'agediff': // l'âge écrit au décès n'est pas l'âge calculé
                foreach ($pdo->query("SELECT e.person_id AS p, COALESCE(e.year,0) AS y, COALESCE(e.sort_date,'') AS k, COALESCE(e.description,'')||' '||COALESCE(e.title,'') AS t FROM events e
                    JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('DEAT','BURI') AND (e.description LIKE '%ans%' OR e.title LIKE '%ans%')") as $r) {
                    if (!preg_match('/\b(?:agee?|age)\s*(?:de|:)?\s*(\d{1,3})\s*ans\b/u', tc2_fold((string) $r['t']), $m)) { continue; }
                    $b = $bp((int) $r['p']); if (!$b || $b[0] <= 0 || (int) $r['y'] <= 0) { continue; }
                    $said = (int) $m[1]; $k2 = (string) $r['k'];
                    if (strlen($k2) === 10 && strlen($b[1]) === 10) {
                        $calc = (int) substr($k2, 0, 4) - (int) substr($b[1], 0, 4) - (substr($k2, 5) < substr($b[1], 5) ? 1 : 0);
                        if ($said !== $calc) { $out[] = (int) $r['p']; }
                    } elseif (abs($said - ((int) $r['y'] - $b[0])) >= 2) { $out[] = (int) $r['p']; }
                }
                break;
            case 'sansnaissance': case 'sansbapteme':
                foreach ($V as $p => $x) { if ($k === 'sansnaissance' ? ($x['C'] && !$x['B']) : ($x['B'] && !$x['C'])) { $out[] = $p; } }
                break;
        }
        return array_values(array_unique(array_map('intval', $out)));
    });
}

/** 👶 les prénoms donnés surtout à l'autre sexe : le fichier des prénoms de l'INSEE (importé), sinon les prénoms de la base (le premier prénom de chacun) */
function tc2_other_sex_names(PDO $pdo): array
{
    return tc2_cached($pdo, 'prenomsexe', ['persons', 'insee_prenoms'], [], static function () use ($pdo) {
        $key = static fn(string $s) => strtoupper(function_exists('ascii_fold') ? ascii_fold(trim($s)) : trim($s));
        $ref = []; $min = 5;
        if (tc_has_table($pdo, 'insee_prenoms') && $pdo->query('SELECT 1 FROM insee_prenoms LIMIT 1')->fetchColumn()) {
            foreach ($pdo->query('SELECT prenom, sexe, sum(nombre) AS n FROM insee_prenoms WHERE sexe IN (1,2) GROUP BY prenom, sexe') as $r) { $ref[$key((string) $r['prenom'])][(int) $r['sexe']] = (int) $r['n']; }
            $min = 100;
        } else {
            foreach ($pdo->query("SELECT first_name, gender FROM persons WHERE gender IN ('male','female') AND trim(COALESCE(first_name,''))<>''") as $r) {
                $k = $key(preg_split('/[\s,\-]+/u', trim((string) $r['first_name']))[0] ?? ''); if (strlen($k) < 2) { continue; }
                $s = $r['gender'] === 'male' ? 1 : 2; $ref[$k][$s] = ($ref[$k][$s] ?? 0) + 1;
            }
        }
        $out = [];
        foreach ($pdo->query("SELECT id, gender, COALESCE(first_name,'')||' '||COALESCE(middle_name,'') AS n FROM persons WHERE gender IN ('male','female')") as $p) {
            $other = $p['gender'] === 'male' ? 2 : 1; $mine = 3 - $other;
            foreach (preg_split('/[\s,\-]+/u', trim((string) $p['n'])) ?: [] as $w) {
                $k = $key($w); $c = $ref[$k] ?? null; if (strlen($k) < 2 || !$c) { continue; }
                $t = ($c[1] ?? 0) + ($c[2] ?? 0);
                if ($t >= $min && ($c[$other] ?? 0) >= 0.9 * $t && ($c[$mine] ?? 0) < 0.1 * $t) { $out[] = (int) $p['id']; break; }
            }
        }
        return $out;
    });
}

/* ═════════════════════════════ Les filtres ═════════════════════════════ */

/**
 * Appelé par tc_search_data quand les sortes sont prêtes : remplit les ensembles des critères en service et ajoute à chaque sorte
 * le SQL des critères qui la concernent (une sorte sans le critère est « laissée de côté », et c'est dit).
 */
function tc2_prepare(PDO $pdo, array $o, array &$params, array &$kinds, bool $kiosk): void
{
    $f = $o['f'] ?? [];
    $on = array_values(array_intersect(array_keys($f), array_merge(TC2_FLAGS, TC2_RANGE, array_keys(TC2_ENUM), ['ouvert'])));
    if (!$on) { return; }
    $T = static fn(string $t) => tc_has_table($pdo, $t);
    $set = static function (string $name, array $ids) use ($pdo): string { tc_temp_fill($pdo, 'tc2_' . $name, array_values(array_unique($ids))); return "SELECT id FROM temp.tc2_$name"; };
    $tags = static fn(string $tags) => "e.event_type_id IN (SELECT id FROM event_types WHERE gedcom_tag IN ($tags))";
    $sealed = $kiosk && function_exists('sealed_media_sql') ? static fn(string $col) => sealed_media_sql($pdo, $col) : static fn(string $col) => '';
    $P = []; $M = [];
    foreach ($on as $k) {
        switch ($k) {
            case 'morta': $P[$k] = 'p.id IN (' . $set('morta', tc2_death_where($pdo, (string) $f[$k])) . ')'; break;
            case 'eteinte':
                $P[$k] = $T('closed_branches') ? "(p.id IN (SELECT person_id FROM closed_branches WHERE direction='descendance') OR p.id IN (SELECT partner_id FROM closed_branches WHERE direction='descendance' AND partner_id IS NOT NULL))" : '0';
                break;
            case 'portrait':
                $P[$k] = 'p.portrait_media_id IS NOT NULL AND p.portrait_media_id IN (SELECT id FROM media)';
                $M[$k] = 'm.id IN (SELECT portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL)';
                break;
            case 'sansportrait': $P[$k] = '(p.portrait_media_id IS NULL OR p.portrait_media_id NOT IN (SELECT id FROM media))'; break;
            case 'lettre':
                $letter = "SELECT id FROM media WHERE (trim(COALESCE(correspondence_type,''))<>'' OR trim(COALESCE(postcard_group,''))<>'')" . ($T('postcards') ? ' OR id IN (SELECT media_id FROM postcards)' : '');
                $u = ["SELECT entity_id FROM media_links WHERE entity_type='person' AND media_id IN ($letter)" . $sealed('media_id')];
                if ($T('media_tags')) { $u[] = "SELECT person_id FROM media_tags WHERE media_id IN ($letter)" . $sealed('media_id'); }
                if ($T('postcards')) { $u[] = 'SELECT writer_person_id FROM postcards WHERE writer_person_id IS NOT NULL' . $sealed('media_id') . ' UNION SELECT recipient_person_id FROM postcards WHERE recipient_person_id IS NOT NULL' . $sealed('media_id'); }
                if ($T('cited_names')) { $u[] = "SELECT person_id FROM cited_names WHERE person_id IS NOT NULL AND media_id IN ($letter)" . $sealed('media_id'); }
                if (tc_has_col($pdo, 'media', 'correspondent_json')) {
                    $u[] = "SELECT CAST(json_extract(j.value,'$.id') AS INTEGER) FROM media mm, json_each(CASE WHEN json_valid(mm.correspondent_json) AND json_type(mm.correspondent_json)='array' THEN mm.correspondent_json ELSE '[]' END) j
                        WHERE trim(COALESCE(mm.correspondence_type,''))<>'' AND json_type(j.value)='object'" . $sealed('mm.id');
                }
                $P[$k] = 'p.id IN (' . implode(' UNION ', $u) . ')';
                $M[$k] = "m.id IN ($letter) AND (m.id IN (SELECT media_id FROM media_links WHERE entity_type='person')" . ($T('media_tags') ? ' OR m.id IN (SELECT media_id FROM media_tags)' : '')
                    . ($T('postcards') ? ' OR m.id IN (SELECT media_id FROM postcards WHERE writer_person_id IS NOT NULL OR recipient_person_id IS NOT NULL)' : '') . ')';
                break;
            case 'memoire': $P[$k] = $T('family_memory_people') ? 'p.id IN (SELECT person_id FROM family_memory_people)' : '0'; break;
            case 'prenomsexe': $P[$k] = 'p.id IN (' . $set('prenomsexe', tc2_other_sex_names($pdo)) . ')'; break;
            case 'trouve':
                $u = ['SELECT e.person_id FROM events e WHERE e.person_id IS NOT NULL AND ' . $tags("'BIRT','CHR','BAPM'") . " AND (" . implode(' OR ', array_map(static fn($w) => "lower(COALESCE(e.description,'')||' '||COALESCE(e.title,'')) LIKE '%$w%'",
                    ['enfant trouv', 'trouvé', 'trouvée', 'exposé', 'exposée', 'abandonné', 'abandonnée', 'parents inconnus', 'père et mère inconnus', 'pere et mere inconnus', 'enfant trouve'])) . ')'];
                if ($T('child_placements')) { $u[] = "SELECT person_id FROM child_placements WHERE kind IN ('abandon','assistance')"; }
                if ($T('closed_branches')) { $u[] = "SELECT person_id FROM closed_branches WHERE reason='foundling'"; }
                $P[$k] = 'p.id IN (' . implode(' UNION ', $u) . ')';
                break;
            case 'contrat':
                $u = [tc_people_with_event_sql($tags("'MARC','MARS'") . " OR e.event_type_id IN (SELECT id FROM event_types WHERE lower(label) LIKE '%contrat de mariage%')")];
                if (!$kiosk && $T('succession_acts') && $T('succession_people')) { $u[] = "SELECT sp.person_id FROM succession_people sp JOIN succession_acts sa ON sa.id=sp.act_id WHERE sa.kind='contrat' AND sa.deleted_at IS NULL AND sp.person_id IS NOT NULL"; }
                $P[$k] = 'p.id IN (' . implode(' UNION ', $u) . ')';
                break;
            case 'divorce': $P[$k] = 'p.id IN (' . tc_people_with_event_sql($tags("'DIV','DIVF','ANUL','_SEP'") . " OR e.event_type_id IN (SELECT id FROM event_types WHERE slug IN ('divorce','separation'))") . ')'; break;
            case 'accident':
                $w = ['accident', 'noyé', 'noyée', 'noyade', 'chute', 'tombé', 'tombée', 'écrasé', 'écrasée', 'brûlé', 'brûlée', 'foudroyé', 'foudroyée', 'électrocuté', 'asphyxié', 'explosion', 'éboulement', 'grisou', 'renversé', 'renversée', 'naufrage', 'enseveli'];
                $txt = "lower(COALESCE(e.cause,'')||' '||COALESCE(e.description,'')||' '||COALESCE(e.title,''))";
                $P[$k] = 'p.id IN (SELECT e.person_id FROM events e WHERE e.person_id IS NOT NULL AND ' . $tags("'DEAT','BURI'") . ' AND (' . implode(' OR ', array_map(static fn($x) => "$txt LIKE '%$x%'", array_merge($w, array_map(static fn($x) => function_exists('ascii_fold') ? ascii_fold($x) : $x, $w)))) . '))';
                break;
            case 'jamaisouvert': case 'dejaouvert': case 'ouvert': // 👁 l'historique des fiches ouvertes
                if (!function_exists('fo_sql')) { require_once __DIR__ . '/fiches_ouvertes.php'; }
                $P[$k] = fo_sql($pdo, $k === 'jamaisouvert' ? 'never' : ($k === 'dejaouvert' ? 'ever' : 'when'), (string) $f[$k]);
                break;
            case 'sepulture':
                $u = [tc_people_with_event_sql($tags("'BURI','CREM'") . " AND (e.place_id IS NOT NULL OR trim(COALESCE(e.address,''))<>'')")];
                if ($T('grave_persons')) { $u[] = 'SELECT person_id FROM grave_persons'; }
                $P[$k] = 'p.id IN (' . implode(' UNION ', $u) . ')';
                break;
            default: // les calculs sur les familles, les dates, les numéros Sosa
                $P[$k] = 'p.id IN (' . $set($k, tc2_family_set($pdo, $k, $f)) . ')';
        }
    }
    foreach (['person' => $P, 'media' => $M] as $kk => $list) {
        if (!isset($kinds[$kk])) { continue; }
        foreach ($list as $k => $sql) { $kinds[$kk]['f']['x_' . $k] = $sql; }
    }
}
