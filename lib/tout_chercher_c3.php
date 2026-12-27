<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/*
 * 🔎 Tout chercher — les critères du lot « c3 » (validés : critères 65 à 95 de la liste « Tout chercher, encore plus »).
 * Inclus par lib/tout_chercher.php ; branché par des lignes d'une ligne (tc3_bar_keys, tc3_apply, tc3_clean_f, tc3_label, tc3_prepare).
 * Chaque critère lit une donnée déjà rangée dans l'app (rien d'inventé ; sans elle, rien n'est trouvé) :
 *  📍 Lieux    avec:exode-rural (né dans une commune de moins de 2 000 habitants, un événement plus tard dans une ville de 10 000 et plus :
 *              la population du répertoire des lieux, celle d'aujourd'hui), avec:retour-village (mort ou inhumé là où il est né, après un
 *              événement ailleurs), avec:enfants-lieux-differents (2 enfants et plus, nés chacun dans un lieu différent),
 *              département:"Seine-et-Oise" (le département du lieu — nom d'aujourd'hui ou ancien nom ; un ancien nom ne vaut que pour
 *              les années où il a existé), même-adresse:"…" (la même adresse, dans le même lieu, qu'une personne : événements, recensements),
 *              sans:coordonnees (existait : étendu à la partie Lieux).
 *  ⚒ Métiers  métier-comme:père|mère|grand-père, domaine-métier:eau|forêt|mine|route… (les 18 domaines du dictionnaire des métiers anciens),
 *              avec:metier-different-fratrie, métiers:3.. (le nombre de métiers différents notés, 6 au plus comptés), avec:femme-metier,
 *              service:garde-national|pompier|carriere (le métier écrit, la fiche matricule).
 *  📜 Sources  avec:une-seule-source, avec:lien-image (la citation donne le lien de la vue en ligne), avec:releve (preuves « source indirecte »,
 *              « dérivée », tables et relevés, sans acte original noté), avec:date-recensement (la naissance n'est datée que par un
 *              recensement), avec:autre-arbre (témoignage, arbre en ligne, compte de la famille, arbre FamilySearch), transcrit-par:main|ia|ocr.
 *  🖼 Documents datée-par:mode|photographe (+ « -sur » : indices prouvés ou probables ; 🕵️ Enquête photo), ocr:"mot" (les lectures OCR
 *              gardées), avec:voix (un son ou une vidéo de la personne), avec:trop-petit (image trop petite pour imprimer en A6 à 300 ppp).
 *  👥 Parmi    génération:5 (Sosa 16 à 31 : la génération depuis la personne de départ), avec:isole (ni parents, ni conjoint, ni enfants).
 *  📅 Quand    ajouté:semaine|mois|année (comme ajouté:7j ; existait).
 *  👁 Travail  avec:jamais-regardé : jamais ouverte (l'historique des fiches ouvertes, lib/fiches_ouvertes.php) ET dans aucune recherche enregistrée :
 *              la page envoie les personnes de ses recherches enregistrées (rsids : les 12 premières recherches, 500 personnes chacune, 3 000 en tout au plus) ;
 *              en consultation : ignoré.
 * En consultation (kiosque) : les preuves, les enquêtes photo et les comptes de la famille ne servent pas (critères ignorés, lignes cachées).
 * Les calculs lourds sont gardés tant que la base ne change pas (calc_cached). Essai : tests/test-tout-chercher-c3.js
 */

/** avec:… → le critère */
const TC3_AVEC = ['exode-rural' => 'exode', 'exode' => 'exode', 'retour-village' => 'retour', 'retour-au-village' => 'retour', 'enfants-lieux-differents' => 'enflieux',
    'metier-different-fratrie' => 'metierfratrie', 'metier-different-freres' => 'metierfratrie', 'femme-metier' => 'femmemetier', 'une-seule-source' => 'unesource',
    'lien-image' => 'lienimage', 'releve' => 'releve', 'releves' => 'releve', 'date-recensement' => 'daterecens', 'autre-arbre' => 'autrearbre', 'voix' => 'voix', 'video' => 'voix',
    'trop-petit' => 'troppetit', 'trop-petite' => 'troppetit', 'isole' => 'isole', 'isolee' => 'isole', 'jamais-regarde' => 'jamaisregarde', 'jamais-regardee' => 'jamaisregarde'];
const TC3_FLAGS = ['exode', 'retour', 'enflieux', 'metierfratrie', 'femmemetier', 'unesource', 'lienimage', 'releve', 'daterecens', 'autrearbre', 'voix', 'troppetit', 'isole', 'jamaisregarde'];
const TC3_ENUM = ['metiercomme' => ['pere', 'mere', 'grandpere'], 'domainemetier' => ['T', 'F', 'M', 'X', 'C', 'B', 'A', 'V', 'R', 'E', 'S', 'J', 'G', 'H', 'Q', 'P', 'L', 'N'],
    'service' => ['gardenational', 'pompier', 'carriere'], 'transcritpar' => ['main', 'ia', 'ocr'], 'dateepar' => ['mode', 'modesur', 'photographe', 'photographesur']];
const TC3_TEXT = ['departement', 'memeadresse', 'ocr'];
const TC3_RANGE = ['nbmetiers'];
/** ignorés en consultation : les preuves, les enquêtes photo, les comptes de la famille */
const TC3_KIOSK_OFF = ['releve', 'autrearbre', 'dateepar', 'jamaisregarde'];
/** les mots de la barre → la valeur rangée */
const TC3_VALUES = [
    'metiercomme' => ['pere' => 'pere', 'le-pere' => 'pere', 'mere' => 'mere', 'la-mere' => 'mere', 'grand-pere' => 'grandpere', 'grandpere' => 'grandpere', 'grand-peres' => 'grandpere'],
    'domainemetier' => ['terre' => 'T', 'betes' => 'T', 'foret' => 'F', 'bois' => 'F', 'fer' => 'M', 'metaux' => 'M', 'fil' => 'X', 'tissu' => 'X', 'habit' => 'X', 'cuir' => 'C', 'peaux' => 'C',
        'batiment' => 'B', 'pierre' => 'B', 'table' => 'A', 'pain' => 'A', 'commerce' => 'V', 'marches' => 'V', 'route' => 'R', 'transport' => 'R', 'eau' => 'E', 'riviere' => 'E', 'mer' => 'E',
        'service' => 'S', 'maison' => 'S', 'justice' => 'J', 'administration' => 'J', 'ecole' => 'J', 'eglise' => 'G', 'soins' => 'H', 'armee' => 'Q', 'police' => 'Q', 'mine' => 'P', 'carriere' => 'P',
        'verre' => 'P', 'papier' => 'L', 'livre' => 'L', 'art' => 'L', 'musique' => 'L', 'rangs' => 'N', 'statuts' => 'N'],
    'service' => ['garde-national' => 'gardenational', 'garde-nationale' => 'gardenational', 'gardenational' => 'gardenational', 'pompier' => 'pompier', 'pompiers' => 'pompier', 'sapeur-pompier' => 'pompier',
        'carriere' => 'carriere', 'soldat-de-carriere' => 'carriere', 'militaire-de-carriere' => 'carriere'],
    'transcritpar' => ['main' => 'main', 'a-la-main' => 'main', 'moi' => 'main', 'ia' => 'ia', 'htr' => 'ia', 'ocr' => 'ocr'],
    'dateepar' => ['mode' => 'mode', 'mode-sur' => 'modesur', 'modesur' => 'modesur', 'photographe' => 'photographe', 'photographe-sur' => 'photographesur', 'photographesur' => 'photographesur'],
];
/** les 18 domaines du dictionnaire des métiers anciens (assets/data/metiers-anciens.json : domains) */
const TC3_DOMAINS = ['T' => 'la terre et les bêtes', 'F' => 'la forêt et le bois', 'M' => 'le fer et les métaux', 'X' => 'le fil, le tissu et l’habit', 'C' => 'le cuir et les peaux',
    'B' => 'le bâtiment et la pierre', 'A' => 'le pain, la viande et la table', 'V' => 'le commerce et les marchés', 'R' => 'la route et le transport', 'E' => 'la rivière et la mer',
    'S' => 'le service et la maison', 'J' => 'la justice, l’administration et l’école', 'G' => 'l’Église', 'H' => 'les soins', 'Q' => 'l’armée et la police',
    'P' => 'la mine, la carrière, le verre et la terre cuite', 'L' => 'le papier, le livre, l’art et la musique', 'N' => 'les rangs et les statuts'];
/** les départements : nom (sans accents) → [codes d'aujourd'hui, de l'année, à l'année] ; un nom d'aujourd'hui sans date vaut toujours */
const TC3_DEPTS_OLD = ['seine-et-oise' => [['78', '91', '95'], 1790, 1968], 'seine' => [['75', '92', '93', '94'], 1795, 1968], 'seine-inferieure' => [['76'], 1790, 1955],
    'loire-inferieure' => [['44'], 1790, 1957], 'charente-inferieure' => [['17'], 1790, 1941], 'basses-pyrenees' => [['64'], 1790, 1969], 'basses-alpes' => [['04'], 1790, 1970],
    'cotes-du-nord' => [['22'], 1790, 1990], 'mayenne-et-loire' => [['49'], 1790, 1791], 'rhone-et-loire' => [['69', '42'], 1790, 1793], 'meurthe' => [['54', '57'], 1790, 1871],
    'mont-blanc' => [['73', '74'], 1792, 1815], 'leman' => [['74'], 1798, 1815], 'golo' => [['2B'], 1793, 1811], 'liamone' => [['2A'], 1793, 1811],
    'yvelines' => [['78'], 1968, 9999], 'essonne' => [['91'], 1968, 9999], 'val-d-oise' => [['95'], 1968, 9999], 'hauts-de-seine' => [['92'], 1968, 9999], 'seine-saint-denis' => [['93'], 1968, 9999],
    'val-de-marne' => [['94'], 1968, 9999], 'alpes-de-haute-provence' => [['04'], 1970, 9999], 'pyrenees-atlantiques' => [['64'], 1969, 9999], 'cotes-d-armor' => [['22'], 1990, 9999],
    'charente-maritime' => [['17'], 1941, 9999], 'loire-atlantique' => [['44'], 1957, 9999], 'seine-maritime' => [['76'], 1955, 9999], 'meurthe-et-moselle' => [['54'], 1871, 9999],
    'territoire-de-belfort' => [['90'], 1871, 9999], 'tarn-et-garonne' => [['82'], 1808, 9999], 'corse' => [['2A', '2B', '20'], 0, 9999], 'paris' => [['75'], 0, 9999]];
const TC3_DEPTS_NOW = 'ain=01;aisne=02;allier=03;hautes-alpes=05;alpes-maritimes=06;ardeche=07;ardennes=08;ariege=09;aube=10;aude=11;aveyron=12;bouches-du-rhone=13;calvados=14;cantal=15;'
    . 'charente=16;cher=18;correze=19;corse-du-sud=2A;haute-corse=2B;cote-d-or=21;creuse=23;dordogne=24;doubs=25;drome=26;eure=27;eure-et-loir=28;finistere=29;gard=30;haute-garonne=31;'
    . 'gers=32;gironde=33;herault=34;ille-et-vilaine=35;indre=36;indre-et-loire=37;isere=38;jura=39;landes=40;loir-et-cher=41;loire=42;haute-loire=43;loiret=45;lot=46;lot-et-garonne=47;'
    . 'lozere=48;maine-et-loire=49;manche=50;marne=51;haute-marne=52;mayenne=53;meuse=55;morbihan=56;moselle=57;nievre=58;nord=59;oise=60;orne=61;pas-de-calais=62;puy-de-dome=63;'
    . 'hautes-pyrenees=65;pyrenees-orientales=66;bas-rhin=67;haut-rhin=68;rhone=69;haute-saone=70;saone-et-loire=71;sarthe=72;savoie=73;haute-savoie=74;seine-et-marne=77;deux-sevres=79;'
    . 'somme=80;tarn=81;var=83;vaucluse=84;vendee=85;vienne=86;haute-vienne=87;vosges=88;yonne=89;guadeloupe=971;martinique=972;guyane=973;la-reunion=974;reunion=974;mayotte=976';
const TC3_PRINT = [1748, 1240]; // A6 à 300 ppp (le même seuil que le choix d'une image : app-media-picker.js, printFit)
const TC3_VILLAGE = 2000;       // « village » : moins de 2 000 habitants (la commune rurale de l'INSEE)
const TC3_CITY = 10000;         // « ville » : 10 000 habitants et plus

/** les clés de la barre en plus (sans accents) → la clé */
function tc3_bar_keys(): array
{
    return ['departement' => 'departement', 'dept' => 'departement', 'meme-adresse' => 'memeadresse', 'memeadresse' => 'memeadresse', 'metier-comme' => 'metiercomme', 'metiercomme' => 'metiercomme',
        'domaine-metier' => 'domainemetier', 'domainemetier' => 'domainemetier', 'metiers' => 'nbmetiers', 'nb-metiers' => 'nbmetiers', 'nbmetiers' => 'nbmetiers', 'service' => 'service',
        'transcrit-par' => 'transcritpar', 'transcritpar' => 'transcritpar', 'datee-par' => 'dateepar', 'dateepar' => 'dateepar', 'ocr' => 'ocr', 'generation' => 'generation'];
}

/** un « clé:valeur » de la barre → $o ; true : c'était l'un des miens */
function tc3_apply(array &$o, string $k, string $v, string $fv): bool
{
    if ($k === 'avec') { if (!isset(TC3_AVEC[$fv])) { return false; } $o['f'][TC3_AVEC[$fv]] = 1; return true; }
    if (isset(TC3_VALUES[$k])) { if (isset(TC3_VALUES[$k][$fv])) { $o['f'][$k] = TC3_VALUES[$k][$fv]; } return true; }
    if (in_array($k, TC3_TEXT, true)) { if ($v !== '') { $o['f'][$k] = mb_substr($v, 0, 80); } return true; }
    if ($k === 'nbmetiers') { if (($r = tc_range((string) preg_replace('/\s*metiers?$/u', '', $fv))) !== null) { $o['f'][$k] = $r; } return true; }
    // 👥 génération:5 → Sosa 16 à 31 (la génération 1 : la personne de départ) ; génération:3..5 → Sosa 4 à 31
    if ($k === 'generation') {
        $r = tc_range((string) preg_replace('/^(n°|no)\s*/u', '', $fv));
        if ($r === null) { return true; }
        $a = max(1, min(20, (int) ($r[0] ?? 1))); $b = max($a, min(20, (int) ($r[1] ?? 20)));
        $o['who'] = ['mode' => 'sosa', 'from' => 1 << ($a - 1), 'to' => (1 << $b) - 1] + $o['who'];
        return true;
    }
    // 📅 ajouté:semaine|mois|année (comme ajouté:7j, ajouté:2026) ; modifié: de même
    if (($k === 'ajoute' || $k === 'modifie') && in_array($fv, ['semaine', 'cette-semaine', 'mois', 'ce-mois', 'annee', 'cette-annee'], true)) {
        $on = $k === 'ajoute' ? 'added' : 'modified';
        if (str_contains($fv, 'annee')) { $y = (int) date_ici('Y'); $o['when']['from'] = $y; $o['when']['to'] = $y; $o['when']['on'] = $on; return true; }
        $o['when']['from'] = null; $o['when']['to'] = null; $o['when']['on'] = $on; $o['when']['days'] = str_contains($fv, 'semaine') ? 7 : 31;
        return true;
    }
    return false;
}

/** les miens, nettoyés (ajoutés à tc_clean_f) */
function tc3_clean_f(array $f): array
{
    $out = [];
    foreach (TC3_FLAGS as $k) { if (!empty($f[$k])) { $out[$k] = 1; } }
    foreach (TC3_ENUM as $k => $ok) { if (in_array($f[$k] ?? null, $ok, true)) { $out[$k] = $f[$k]; } }
    foreach (TC3_TEXT as $k) { $v = mb_substr(trim((string) (is_scalar($f[$k] ?? null) ? $f[$k] : '')), 0, 80); if ($v !== '') { $out[$k] = $v; } }
    foreach (TC3_RANGE as $k) {
        if (!is_array($f[$k] ?? null)) { continue; }
        $a = is_numeric($f[$k][0] ?? null) ? max(0, min(99, (int) $f[$k][0])) : null; $b = is_numeric($f[$k][1] ?? null) ? max(0, min(99, (int) $f[$k][1])) : null;
        if ($a !== null && $b !== null && $a > $b) { [$a, $b] = [$b, $a]; }
        if ($a !== null || $b !== null) { $out[$k] = [$a, $b]; }
    }
    // 👁 avec:jamais-regardé : les personnes des recherches enregistrées, envoyées par la page (jamais un critère à elles seules)
    if (isset($f['rsids']) && is_array($f['rsids'])) { tc3_saved_ids(array_slice(array_values(array_filter(array_map('intval', $f['rsids']), static fn($x) => $x > 0)), 0, 3000)); }
    if (tc_kiosk()) { $out = array_diff_key($out, array_flip(TC3_KIOSK_OFF)); }
    return $out;
}

/** les personnes des recherches enregistrées (envoyées avec la recherche) */
function tc3_saved_ids(?array $set = null): array { static $ids = []; if ($set !== null) { $ids = $set; } return $ids; }

/** les mots de l'étiquette ; null : pas l'un des miens */
function tc3_label(string $k, $v): ?string
{
    $rng = static function ($r) { [$a, $b] = $r;
        if ($a !== null && $b !== null) { return $a === $b ? (string) $a : tc_t('de {a} à {b}', ['a' => $a, 'b' => $b]); }
        return $a !== null ? tc_t('au moins {n}', ['n' => $a]) : tc_t('au plus {n}', ['n' => $b]); };
    return match ($k) {
        'exode' => tc_t('exode rural (né au village, vécu en ville)'), 'retour' => tc_t('revenu mourir au village natal'), 'enflieux' => tc_t('enfants nés chacun dans un lieu différent'),
        'departement' => tc_t('département : {x}', ['x' => $v]), 'memeadresse' => tc_t('même adresse que {x}', ['x' => $v]),
        'metiercomme' => ['pere' => tc_t('même métier que le père'), 'mere' => tc_t('même métier que la mère'), 'grandpere' => tc_t('même métier qu’un grand-père')][$v] ?? '',
        'domainemetier' => tc_t('domaine du métier : {x}', ['x' => tc_t(TC3_DOMAINS[$v] ?? (string) $v)]),
        'metierfratrie' => tc_t('métier différent de ses frères et sœurs'), 'nbmetiers' => tc_t('métiers différents : {x}', ['x' => $rng($v)]),
        'femmemetier' => tc_t('femme avec un métier noté'),
        'service' => ['gardenational' => tc_t('garde national'), 'pompier' => tc_t('pompier'), 'carriere' => tc_t('soldat de carrière')][$v] ?? '',
        'unesource' => tc_t('une seule source pour tout'), 'lienimage' => tc_t('source en ligne avec le lien de l’image'), 'releve' => tc_t('trouvé par un relevé, pas l’original'),
        'daterecens' => tc_t('naissance datée par un recensement seulement'), 'autrearbre' => tc_t('venu d’un cousin ou d’un autre arbre'),
        'transcritpar' => ['main' => tc_t('transcrit à la main'), 'ia' => tc_t('lu par l’IA (écriture à la main)'), 'ocr' => tc_t('lu par l’OCR')][$v] ?? '',
        'dateepar' => ['mode' => tc_t('photo datée par la mode'), 'modesur' => tc_t('photo datée par la mode (indice sûr)'), 'photographe' => tc_t('photo datée par le photographe'),
            'photographesur' => tc_t('photo datée par le photographe (indice sûr)')][$v] ?? '',
        'ocr' => tc_t('texte reconnu (OCR) : {x}', ['x' => $v]), 'voix' => tc_t('sa voix ou une vidéo'), 'troppetit' => tc_t('image trop petite pour imprimer'),
        'isole' => tc_t('personne isolée (aucun lien de famille)'), 'jamaisregarde' => tc_t('jamais regardée (ni ouverte, ni dans une recherche enregistrée)'),
        default => null,
    };
}

/* ═════════════════════════════ Les calculs ═════════════════════════════ */

/** un calcul gardé tant que ces tables ne changent pas */
function tc3_cached(PDO $pdo, string $name, array $tables, callable $fn): array
{
    try { if (function_exists('calc_cached')) { $v = calc_cached($pdo, 'tc-c3-' . $name, $tables, [], $fn); return is_array($v) ? $v : []; } } catch (Throwable $_) {}
    return $fn();
}

/** les lieux de vie de chacun : [id => ['b' => [lieu, année], 'd' => [lieu, année], 'o' => [[lieu, année], …]]] (naissance ou baptême ; décès ou inhumation ; le reste) */
function tc3_life_places(PDO $pdo): array
{
    return tc3_cached($pdo, 'lieux-de-vie', ['events', 'families'], static function () use ($pdo) {
        $out = [];
        $rows = $pdo->query("SELECT e.person_id AS p, t.gedcom_tag AS tag, e.place_id AS pl, COALESCE(e.year,0) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.place_id IS NOT NULL
            UNION ALL SELECT f.partner1_id, t.gedcom_tag, e.place_id, COALESCE(e.year,0) FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id WHERE e.place_id IS NOT NULL AND f.partner1_id IS NOT NULL
            UNION ALL SELECT f.partner2_id, t.gedcom_tag, e.place_id, COALESCE(e.year,0) FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id WHERE e.place_id IS NOT NULL AND f.partner2_id IS NOT NULL");
        foreach ($rows as $r) {
            $p = (int) $r['p']; $x = [(int) $r['pl'], (int) $r['y']]; $tag = (string) $r['tag'];
            if (in_array($tag, ['BIRT', 'CHR', 'BAPM'], true)) { $cur = $out[$p]['b'] ?? null; if (!$cur || $tag === 'BIRT') { $out[$p]['b'] = $x; } continue; }
            if (in_array($tag, ['DEAT', 'BURI', 'CREM'], true)) { $cur = $out[$p]['d'] ?? null; if (!$cur || $tag === 'DEAT') { $out[$p]['d'] = $x; } continue; }
            $out[$p]['o'][] = $x;
        }
        return $out;
    });
}

/** 🏙 exode rural : né dans un village (moins de 2 000 habitants), un événement plus tard dans une ville (10 000 et plus) */
function tc3_exode(PDO $pdo): array
{
    if (!tc_has_col($pdo, 'places', 'population')) { return []; }
    return tc3_cached($pdo, 'exode', ['events', 'families', 'places'], static function () use ($pdo) {
        $pop = [];
        foreach ($pdo->query('SELECT id, COALESCE(population,0) FROM places WHERE COALESCE(population,0)>0')->fetchAll(PDO::FETCH_NUM) as [$id, $n]) { $pop[(int) $id] = (int) $n; }
        $out = [];
        foreach (tc3_life_places($pdo) as $pid => $L) {
            $b = $L['b'] ?? null; if (!$b || ($pop[$b[0]] ?? 0) <= 0 || $pop[$b[0]] >= TC3_VILLAGE) { continue; }
            foreach (array_merge($L['o'] ?? [], isset($L['d']) ? [$L['d']] : []) as [$pl, $y]) {
                if (($pop[$pl] ?? 0) >= TC3_CITY && (!$b[1] || !$y || $y >= $b[1])) { $out[] = (int) $pid; break; }
            }
        }
        return $out;
    });
}

/** 🏡 revenu mourir au village natal : mort ou inhumé là où il est né, avec un événement ailleurs entre les deux */
function tc3_back_home(PDO $pdo): array
{
    return tc3_cached($pdo, 'retour', ['events', 'families'], static function () use ($pdo) {
        $out = [];
        foreach (tc3_life_places($pdo) as $pid => $L) {
            $b = $L['b'] ?? null; $d = $L['d'] ?? null;
            if (!$b || !$d || $b[0] !== $d[0]) { continue; }
            foreach ($L['o'] ?? [] as [$pl, $y]) {
                if ($pl !== $b[0] && (!$y || ((!$b[1] || $y >= $b[1]) && (!$d[1] || $y <= $d[1])))) { $out[] = (int) $pid; break; }
            }
        }
        return $out;
    });
}

/** 👶 les parents dont les enfants (2 et plus, tous avec un lieu de naissance) sont nés chacun dans un lieu différent */
function tc3_kids_places(PDO $pdo): array
{
    return tc3_cached($pdo, 'enfants-lieux', ['events', 'families', 'family_children'], static function () use ($pdo) {
        $life = tc3_life_places($pdo); $kids = [];
        foreach ($pdo->query('SELECT f.partner1_id AS a, f.partner2_id AS b, fc.child_id AS c FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) {
            foreach ([(int) $r['a'], (int) $r['b']] as $par) { if ($par) { $kids[$par][(int) $r['c']] = true; } }
        }
        $out = [];
        foreach ($kids as $par => $set) {
            if (count($set) < 2) { continue; }
            $pl = [];
            foreach (array_keys($set) as $c) { $b = $life[$c]['b'] ?? null; if (!$b) { continue 2; } $pl[] = $b[0]; }
            if (count(array_unique($pl)) === count($pl)) { $out[] = (int) $par; }
        }
        return $out;
    });
}

/** le numéro du département d'un lieu (admin2_code du répertoire, sinon le nom du département écrit) ; '' si on ne sait pas */
function tc3_place_dept(array $p, array $now): string
{
    $c = strtoupper(trim((string) ($p['admin2_code'] ?? '')));
    $fr = in_array(tc_fold_key((string) ($p['country'] ?? '')), ['', 'france', 'fr'], true);
    if ($fr && preg_match('/^(\d{2}|2A|2B|97\d)$/', $c)) { return $c; }
    $n = tc3_dept_key((string) ($p['county'] ?? ''));
    return $fr && isset($now[$n]) ? $now[$n] : '';
}

/** « Côtes-d’Armor » → « cotes-d-armor » */
function tc3_dept_key(string $s): string { return trim((string) preg_replace('/[^a-z0-9]+/', '-', tc_fold_key($s)), '-'); }

/** les noms d'aujourd'hui → le numéro (un seul numéro) */
function tc3_dept_now(): array
{
    static $m = null;
    if ($m !== null) { return $m; }
    $m = [];
    foreach (explode(';', TC3_DEPTS_NOW) as $pair) { [$n, $c] = explode('=', $pair); $m[$n] = $c; }
    foreach (TC3_DEPTS_OLD as $n => [$codes, $a]) { if (count($codes) === 1 && $a >= 1800) { $m[$n] = $codes[0]; } } // les noms d'aujourd'hui qui ont remplacé un ancien
    $m['paris'] = '75';
    return $m;
}

/** 🗺 département:… → [les lieux (pour la partie Lieux), les personnes (un événement dans ce département, aux années où il portait ce nom)] */
function tc3_dept_sets(PDO $pdo, string $name): array
{
    $key = tc3_dept_key($name); $now = tc3_dept_now();
    if ($key === '') { return [[], []]; }
    [$codes, $from, $to] = TC3_DEPTS_OLD[$key] ?? (isset($now[$key]) ? [[$now[$key]], 0, 9999] : [[], 0, 9999]);
    $cols = implode(',', array_filter(['id', 'county', 'country', tc_has_col($pdo, 'places', 'admin2_code') ? 'admin2_code' : '']));
    $named = []; $coded = [];
    foreach ($pdo->query("SELECT $cols FROM places WHERE id IN (SELECT place_id FROM events WHERE place_id IS NOT NULL)")->fetchAll(PDO::FETCH_ASSOC) as $p) {
        if (tc3_dept_key((string) $p['county']) === $key) { $named[(int) $p['id']] = true; continue; } // écrit tel quel sur le lieu : vaut toujours
        if ($codes && in_array(tc3_place_dept($p, $now), $codes, true)) { $coded[(int) $p['id']] = true; }
    }
    $places = array_keys($named + $coded); $people = [];
    if ($places) {
        foreach (array_chunk($places, 400) as $ch) {
            $in = implode(',', $ch);
            $rows = $pdo->query("SELECT e.person_id AS p, e.place_id AS pl, COALESCE(e.year,0) AS y FROM events e WHERE e.person_id IS NOT NULL AND e.place_id IN ($in)
                UNION ALL SELECT f.partner1_id, e.place_id, COALESCE(e.year,0) FROM events e JOIN families f ON f.id=e.family_id WHERE e.place_id IN ($in) AND f.partner1_id IS NOT NULL
                UNION ALL SELECT f.partner2_id, e.place_id, COALESCE(e.year,0) FROM events e JOIN families f ON f.id=e.family_id WHERE e.place_id IN ($in) AND f.partner2_id IS NOT NULL")->fetchAll(PDO::FETCH_ASSOC);
            foreach ($rows as $r) {
                $y = (int) $r['y'];
                if (isset($named[(int) $r['pl']]) || ($from === 0 && $to === 9999) || ($y > 0 && $y >= $from && $y <= $to)) { $people[(int) $r['p']] = true; }
            }
        }
    }
    return [$places, array_keys($people)];
}

/** une adresse rangée pour comparer : « 12, rue Haute » → « 12 rue haute » */
function tc3_addr_key(string $s): string { return trim((string) preg_replace('/[^a-z0-9]+/', ' ', tc_fold_key($s))); }

/** 🏠 les adresses de chacun (événements, recensements) : [« adresse|lieu » => [personnes]] */
function tc3_addresses(PDO $pdo): array
{
    return tc3_cached($pdo, 'adresses', ['events', 'families', 'census_records', 'census_members'], static function () use ($pdo) {
        $by = [];
        $rows = $pdo->query("SELECT e.person_id AS p, e.address AS a, COALESCE(e.place_id,0) AS pl FROM events e WHERE e.person_id IS NOT NULL AND trim(COALESCE(e.address,''))<>''
            UNION ALL SELECT f.partner1_id, e.address, COALESCE(e.place_id,0) FROM events e JOIN families f ON f.id=e.family_id WHERE trim(COALESCE(e.address,''))<>'' AND f.partner1_id IS NOT NULL
            UNION ALL SELECT f.partner2_id, e.address, COALESCE(e.place_id,0) FROM events e JOIN families f ON f.id=e.family_id WHERE trim(COALESCE(e.address,''))<>'' AND f.partner2_id IS NOT NULL"
            . (tc_has_table($pdo, 'census_members') ? " UNION ALL SELECT cm.person_id, cr.address, COALESCE(cr.place_id,0) FROM census_members cm JOIN census_records cr ON cr.id=cm.census_id WHERE cm.person_id IS NOT NULL AND trim(COALESCE(cr.address,''))<>''" : ''));
        foreach ($rows as $r) { $k = tc3_addr_key((string) $r['a']); if ($k !== '') { $by[$k . '|' . (int) $r['pl']][(int) $r['p']] = true; } }
        return array_map('array_keys', array_filter($by, static fn($s) => count($s) > 1));
    });
}

/** une fiche nommée (comme les autres critères qui prennent une personne) ; en consultation, jamais un vivant ni une fiche confidentielle */
function tc3_person_id(PDO $pdo, string $name, bool $kiosk): int
{
    if (function_exists('tcp_person_id')) { return tcp_person_id($pdo, $name, $kiosk); }
    return 0;
}

/** ⚒ les métiers de chacun (sans « sans profession », « ménagère »…) : [id => [clés]] (lib/tout_chercher_fam.php : tc_fam_jobs, gardé) */
function tc3_jobs(PDO $pdo): array
{
    if (!function_exists('tc_fam_jobs')) { return []; }
    $out = [];
    $foyer = defined('METIERS_WORDS') ? METIERS_WORDS[0][1] : '/\b(menagere|sans profession|sans etat|retraite)\b/';
    foreach (tc_fam_jobs($pdo) as $pid => [$keys]) {
        $k = array_values(array_filter($keys, static fn($x) => $x !== '' && !preg_match($foyer, str_replace('-', ' ', preg_replace('/^perso-/', '', (string) $x)))));
        if ($k) { $out[(int) $pid] = $k; }
    }
    return $out;
}

/** ⚒ métier-comme:père|mère|grand-père */
function tc3_job_like(PDO $pdo, string $who): array
{
    if (!function_exists('tc_fam_parents')) { return []; }
    $jobs = tc3_jobs($pdo); $par = tc_fam_parents($pdo); $out = [];
    foreach ($jobs as $pid => $keys) {
        $refs = match ($who) { 'pere' => [$par[$pid][0] ?? 0], 'mere' => [$par[$pid][1] ?? 0],
            default => [$par[$par[$pid][0] ?? 0][0] ?? 0, $par[$par[$pid][1] ?? 0][0] ?? 0] };
        foreach ($refs as $r) { if ($r && array_intersect($keys, $jobs[$r] ?? [])) { $out[] = $pid; break; } }
    }
    return $out;
}

/** ⚒ domaine-métier:… (le domaine du métier dans le dictionnaire des métiers anciens) */
function tc3_job_domain(PDO $pdo, string $dom): array
{
    if (!function_exists('trades_dict')) { return []; }
    $D = trades_dict(); $out = [];
    foreach (tc3_jobs($pdo) as $pid => $keys) { foreach ($keys as $k) { if ((string) ($D['by'][$k]['domain'] ?? '') === $dom) { $out[] = $pid; break; } } }
    return $out;
}

/** ⚒ un métier qu'aucun de ses frères et sœurs (qui ont un métier noté) n'a */
function tc3_job_siblings(PDO $pdo): array
{
    $jobs = tc3_jobs($pdo); $fam = [];
    foreach ($pdo->query('SELECT family_id, child_id FROM family_children') as $r) { $fam[(int) $r['family_id']][] = (int) $r['child_id']; }
    $out = [];
    foreach ($fam as $kids) {
        $kids = array_values(array_unique($kids));
        foreach ($kids as $c) {
            if (!isset($jobs[$c])) { continue; }
            $others = array_filter($kids, static fn($s) => $s !== $c && isset($jobs[$s]));
            if (!$others) { continue; }
            $ok = true; foreach ($others as $s) { if (array_intersect($jobs[$c], $jobs[$s])) { $ok = false; break; } }
            if ($ok) { $out[$c] = true; }
        }
    }
    return array_keys($out);
}

/** 🎖 service:garde-national|pompier|carriere : le métier écrit (fiche, « Profession », recensements) et la fiche matricule */
function tc3_service(PDO $pdo, string $what): array
{
    $rx = ['gardenational' => '/\bgardes? nationa(l|le|ux)\b/', 'pompier' => '/\bpompiers?\b/',
        'carriere' => '/\b(de carriere|engage volontaire|engagee volontaire|rengage|militaire de profession|sous officier|officier)\b/'][$what] ?? '';
    if ($rx === '') { return []; }
    $sql = "SELECT id, occupation FROM persons WHERE trim(COALESCE(occupation,''))<>''
        UNION ALL SELECT e.person_id, COALESCE(e.title,'')||' '||COALESCE(e.description,'') FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND (t.gedcom_tag IN ('OCCU','_MILT','MILI','_MIL') OR LOWER(t.label) LIKE '%profes%' OR LOWER(t.label) LIKE '%m%tier%' OR LOWER(t.label) LIKE '%milit%')"
        . (tc_has_table($pdo, 'census_members') ? " UNION ALL SELECT person_id, occupation FROM census_members WHERE person_id IS NOT NULL AND trim(COALESCE(occupation,''))<>''" : '')
        . (tc_has_col($pdo, 'persons', 'military_data') ? " UNION ALL SELECT id, military_data FROM persons WHERE trim(COALESCE(military_data,''))<>''" : '');
    $out = [];
    foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_NUM) as [$id, $txt]) {
        $j = str_starts_with(ltrim((string) $txt), '{') ? json_decode((string) $txt, true) : null; // la fiche matricule (JSON : « é ») → ses textes
        if (is_array($j)) { $flat = []; array_walk_recursive($j, static function ($x) use (&$flat) { if (is_scalar($x)) { $flat[] = (string) $x; } }); $txt = implode(' ', $flat); }
        if ($id && preg_match($rx, tc3_addr_key((string) $txt))) { $out[(int) $id] = true; }
    }
    return array_keys($out);
}

/** 📜 les sources citées pour chacun (fiche, ses événements, ceux de ses mariages) : SQL de [pid, source] */
function tc3_cites_sql(): string
{
    return "SELECT sl.entity_id AS pid, sl.source_record_id AS sid, sl.id AS lid FROM source_links sl WHERE sl.entity_type='person'
        UNION ALL SELECT e.person_id, sl.source_record_id, sl.id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE e.person_id IS NOT NULL
        UNION ALL SELECT f.partner1_id, sl.source_record_id, sl.id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id JOIN families f ON f.id=e.family_id WHERE f.partner1_id IS NOT NULL
        UNION ALL SELECT f.partner2_id, sl.source_record_id, sl.id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id JOIN families f ON f.id=e.family_id WHERE f.partner2_id IS NOT NULL
        UNION ALL SELECT f.partner1_id, sl.source_record_id, sl.id FROM source_links sl JOIN families f ON sl.entity_type='family' AND f.id=sl.entity_id WHERE f.partner1_id IS NOT NULL
        UNION ALL SELECT f.partner2_id, sl.source_record_id, sl.id FROM source_links sl JOIN families f ON sl.entity_type='family' AND f.id=sl.entity_id WHERE f.partner2_id IS NOT NULL";
}

/** 📜 relevé, table, dépouillement (mots de la citation ou du titre de la source) */
const TC3_RELEVE_RX = '/\b(releves?|tables? decennales?|tables? alphabetiques?|tables? des (naissances|mariages|deces)|depouillements?|index des (actes|naissances|mariages|deces))\b/';

/** 📜 trouvé par un relevé, une table, une source indirecte ou dérivée — et pas d'acte original noté : [personnes, sources] */
function tc3_releve(PDO $pdo): array
{
    $hasCj = tc_has_col($pdo, 'source_links', 'citation_json');
    $srcRel = [];
    foreach ($pdo->query('SELECT id, COALESCE(title,\'\') AS t FROM sources')->fetchAll(PDO::FETCH_NUM) as [$id, $t]) { if (preg_match(TC3_RELEVE_RX, tc3_addr_key((string) $t))) { $srcRel[(int) $id] = true; } }
    $people = []; $orig = []; $srcOut = $srcRel; // une citation « Tables décennales » ne vaut que pour qui la cite (la source, elle, est montrée)
    foreach ($pdo->query('SELECT c.pid, c.sid' . ($hasCj ? ', sl.citation_json AS cj' : ", '' AS cj") . ' FROM (' . tc3_cites_sql() . ') c JOIN source_links sl ON sl.id=c.lid')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $cj = json_decode((string) $r['cj'], true);
        $reg = is_array($cj) ? (string) ($cj['register'] ?? '') : '';
        $byReg = $reg !== '' && preg_match(TC3_RELEVE_RX, tc3_addr_key($reg));
        if (isset($srcRel[(int) $r['sid']]) || $byReg) { $people[(int) $r['pid']] = true; if ($byReg) { $srcOut[(int) $r['sid']] = true; } }
    }
    if (tc_has_table($pdo, 'evidence_records')) {
        foreach ($pdo->query("SELECT person_id, quality FROM evidence_records WHERE quality IN ('indirect','original')")->fetchAll(PDO::FETCH_NUM) as [$p, $q]) { if ($q === 'original') { $orig[(int) $p] = true; } else { $people[(int) $p] = true; } }
    }
    if (tc_has_table($pdo, 'proof_items') && tc_has_table($pdo, 'proof_cases')) {
        foreach ($pdo->query("SELECT c.person_id, i.quality FROM proof_items i JOIN proof_cases c ON c.id=i.case_id WHERE i.deleted_at='' AND c.deleted_at='' AND i.quality IN ('derived','original')")->fetchAll(PDO::FETCH_NUM) as [$p, $q]) {
            if ($q === 'original') { $orig[(int) $p] = true; } else { $people[(int) $p] = true; }
        }
    }
    return [array_keys(array_diff_key($people, $orig)), array_keys($srcOut)];
}

/** 📅 la naissance n'est datée que par un recensement : une naissance (ou un baptême) avec une année, sans acte cité ; présent dans un recensement */
function tc3_census_birth(PDO $pdo): array
{
    $hasCm = tc_has_table($pdo, 'census_members');
    $sql = "SELECT DISTINCT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.person_id IS NOT NULL AND e.year>0
        AND e.person_id NOT IN (SELECT e2.person_id FROM events e2 JOIN event_types t2 ON t2.id=e2.event_type_id JOIN source_links sl ON sl.entity_type='event' AND sl.entity_id=e2.id
            WHERE t2.gedcom_tag IN ('BIRT','CHR','BAPM') AND e2.person_id IS NOT NULL
            AND sl.source_record_id NOT IN (SELECT sl3.source_record_id FROM source_links sl3 JOIN events e3 ON sl3.entity_type='event' AND e3.id=sl3.entity_id JOIN event_types t3 ON t3.id=e3.event_type_id WHERE t3.gedcom_tag='CENS'))
        AND (e.person_id IN (SELECT e4.person_id FROM events e4 JOIN event_types t4 ON t4.id=e4.event_type_id WHERE t4.gedcom_tag='CENS' AND e4.person_id IS NOT NULL)"
        . ($hasCm ? " OR e.person_id IN (SELECT person_id FROM census_members WHERE person_id IS NOT NULL AND trim(COALESCE(age_text,''))<>'')" : '') . ')';
    return array_map('intval', $pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN));
}

/** 🌳 les arbres en ligne (adresses des sites) */
const TC3_TREE_RX = '#(gw\.geneanet\.org|geneanet\.org/.*(arbre|tree)|ancestry\.[a-z.]+/(family-tree|genealogy/records)|myheritage\.[a-z.]+/(names|site-|research/collection-1)|familysearch\.org/(tree|ark:/61903/4:)|wikitree\.com|geni\.com/people)#i';

/** 🌳 venu d'un cousin ou d'un autre arbre : [personnes, sources] */
function tc3_other_tree(PDO $pdo): array
{
    $hasT = tc_has_col($pdo, 'sources', 'source_type'); $hasCj = tc_has_col($pdo, 'source_links', 'citation_json');
    $src = [];
    foreach ($pdo->query('SELECT id, COALESCE(url,\'\') AS u' . ($hasT ? ', source_type' : ", '' AS source_type") . ' FROM sources')->fetchAll(PDO::FETCH_ASSOC) as $s) {
        if ($s['source_type'] === 'testimony' || preg_match(TC3_TREE_RX, (string) $s['u'])) { $src[(int) $s['id']] = true; }
    }
    $people = [];
    foreach ($pdo->query('SELECT c.pid, c.sid' . ($hasCj ? ', sl.citation_json AS cj' : ", '' AS cj") . ' FROM (' . tc3_cites_sql() . ') c JOIN source_links sl ON sl.id=c.lid')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $u = (string) (json_decode((string) $r['cj'], true)['view_url'] ?? '');
        if (isset($src[(int) $r['sid']]) || ($u !== '' && preg_match(TC3_TREE_RX, $u))) { $people[(int) $r['pid']] = true; }
    }
    if (tc_has_col($pdo, 'persons', 'familysearch_id')) { foreach ($pdo->query("SELECT id FROM persons WHERE trim(COALESCE(familysearch_id,''))<>''")->fetchAll(PDO::FETCH_COLUMN) as $id) { $people[(int) $id] = true; } }
    if (tc_has_table($pdo, 'fc_proposals')) { foreach ($pdo->query("SELECT person_id FROM fc_proposals WHERE person_id>0 AND (status='acceptee' OR direct=1)")->fetchAll(PDO::FETCH_COLUMN) as $id) { $people[(int) $id] = true; } }
    return [array_keys($people), array_keys($src)];
}

/** ✍ transcrit-par:main|ia|ocr : les actes de l'Atelier selon les lectures gardées (htr:/deep: : l'IA ; ocr : l'OCR ; aucune : à la main) */
function tc3_transcribed_by(PDO $pdo, string $by): array
{
    if (!tc_has_table($pdo, 'act_transcriptions')) { return []; }
    $hasV = tc_has_table($pdo, 'act_transcription_versions') && tc_has_col($pdo, 'act_transcription_versions', 'source');
    $ia = $hasV ? "SELECT act_id FROM act_transcription_versions WHERE source LIKE 'htr:%' OR source LIKE 'deep:%' OR source='htr' OR source='deep'" : 'SELECT 0 WHERE 0';
    $ocr = $hasV ? "SELECT act_id FROM act_transcription_versions WHERE source LIKE 'ocr%'" : 'SELECT 0 WHERE 0';
    $sql = match ($by) { 'ia' => "SELECT id FROM act_transcriptions WHERE id IN ($ia)", 'ocr' => "SELECT id FROM act_transcriptions WHERE id IN ($ocr)",
        default => "SELECT id FROM act_transcriptions WHERE trim(body)<>'' AND id NOT IN ($ia) AND id NOT IN ($ocr)" };
    return array_map('intval', $pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN));
}

/** 🔤 ocr:"mot" : [actes, médias] dont une lecture OCR gardée contient ce mot (sans accents ni majuscules) */
function tc3_ocr(PDO $pdo, string $word, bool $kiosk): array
{
    $w = function_exists('search_fold') ? search_fold($word) : tc_fold_key($word);
    if ($w === '') { return [[], []]; }
    $has = static fn(string $t) => str_contains(function_exists('search_fold') ? search_fold($t) : tc_fold_key($t), $w);
    $acts = []; $media = [];
    if (tc_has_table($pdo, 'act_transcription_versions') && tc_has_col($pdo, 'act_transcription_versions', 'source')) {
        foreach ($pdo->query("SELECT v.act_id, v.body, a.media_id FROM act_transcription_versions v JOIN act_transcriptions a ON a.id=v.act_id WHERE v.source LIKE 'ocr%'")->fetchAll(PDO::FETCH_NUM) as [$a, $b, $m]) {
            if ($has((string) $b)) { $acts[(int) $a] = true; if ($m) { $media[(int) $m] = true; } }
        }
    }
    if (!$kiosk && tc_has_table($pdo, 'photo_inquiry_fragments')) { // 🕵️ les morceaux d'image lus par l'OCR (Enquête photo)
        foreach ($pdo->query("SELECT base_media_id, text FROM photo_inquiry_fragments WHERE text_source='ocr' AND base_media_id>0")->fetchAll(PDO::FETCH_NUM) as [$m, $t]) { if ($has((string) $t)) { $media[(int) $m] = true; } }
    }
    return [array_keys($acts), array_keys($media)];
}

/** 📷 datée-par:mode|photographe (+sur) : [médias des enquêtes photo, personnes reliées] — un indice daté (pas avant / pas après), pas réfuté */
function tc3_dated_by(PDO $pdo, string $how): array
{
    if (!tc_has_table($pdo, 'photo_inquiry_clues') || !tc_has_table($pdo, 'photo_inquiry_images')) { return [[], []]; }
    $sure = str_ends_with($how, 'sur'); $mode = str_starts_with($how, 'mode');
    $what = $mode
        ? "(c.kind='gens' OR " . implode(' OR ', array_map(static fn($x) => "lower(c.text) LIKE '%$x%'", ['mode', 'robe', 'coiffe', 'coiffure', 'chapeau', 'costume', 'habit', 'vetement', 'vêtement', 'manches'])) . ')'
        : "(c.data_json LIKE '%\"photographer\"%' OR c.data_json LIKE '%\"studio\"%' OR c.data_json LIKE '%\"publisher\"%' OR lower(c.text) LIKE '%photograph%')";
    $inq = "SELECT c.inquiry_id FROM photo_inquiry_clues c WHERE (c.date_from IS NOT NULL OR c.date_to IS NOT NULL) AND " . ($sure ? "c.certainty IN ('proven','probable')" : "c.certainty<>'refuted'") . " AND $what";
    $media = array_map('intval', $pdo->query("SELECT DISTINCT media_id FROM photo_inquiry_images WHERE inquiry_id IN ($inq)")->fetchAll(PDO::FETCH_COLUMN));
    $people = tc_has_table($pdo, 'photo_inquiry_links') ? array_map('intval', $pdo->query("SELECT DISTINCT ref_id FROM photo_inquiry_links WHERE kind='person' AND inquiry_id IN ($inq)")->fetchAll(PDO::FETCH_COLUMN)) : [];
    return [$media, $people];
}

/** 🖨 les images trop petites pour imprimer (pas même un A6 à 300 ppp ; la taille lue du fichier, gardée : tc_media_meta) */
function tc3_too_small(PDO $pdo): array
{
    if (!function_exists('tc_media_meta')) { return []; }
    $rows = $pdo->query("SELECT id, filename FROM media WHERE media_type='image' AND trim(COALESCE(filename,''))<>''")->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach (array_chunk($rows, 500) as $ch) {
        foreach (tc_media_meta($pdo, $ch) as $id => $m) {
            $w = (int) $m['w']; $h = (int) $m['h'];
            if ($w > 0 && $h > 0 && (max($w, $h) < TC3_PRINT[0] || min($w, $h) < TC3_PRINT[1])) { $out[] = (int) $id; }
        }
    }
    return $out;
}

/* ═════════════════════════════ Les filtres ═════════════════════════════ */

/**
 * Appelé par tc_search_data quand les sortes sont prêtes : remplit les ensembles (tables temporaires) des critères en service et ajoute à chaque
 * sorte le SQL des critères qui la concernent (une sorte sans le critère est « laissée de côté », et c'est dit).
 */
function tc3_prepare(PDO $pdo, array $o, array &$params, array &$kinds, bool $kiosk): void
{
    $f = $o['f'] ?? [];
    // 📍 sans:coordonnees existait pour les personnes : la partie Lieux le sait aussi
    if (isset($kinds['place']) && !isset($kinds['place']['f']['x_sanscoord'])) { $kinds['place']['f']['x_sanscoord'] = '(pl.latitude IS NULL OR pl.longitude IS NULL)'; }
    $on = array_values(array_intersect(array_keys($f), array_merge(TC3_FLAGS, array_keys(TC3_ENUM), TC3_TEXT, TC3_RANGE)));
    if (!$on) { return; }
    $T = static fn(string $t) => tc_has_table($pdo, $t);
    $fill = static function (string $name, array $ids) use ($pdo): string { tc_temp_fill($pdo, 'tc3_' . $name, array_values(array_unique(array_map('intval', $ids)))); return "SELECT id FROM temp.tc3_$name"; };
    $col = static fn(string $sql) => array_map('intval', $pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN));
    $P = []; $PL = []; $M = []; $A = []; $S = [];
    foreach ($on as $k) {
        $v = $f[$k];
        switch ($k) {
            /* 📍 Lieux */
            case 'exode': $P[$k] = 'p.id IN (' . $fill($k, tc3_exode($pdo)) . ')'; break;
            case 'retour': $P[$k] = 'p.id IN (' . $fill($k, tc3_back_home($pdo)) . ')'; break;
            case 'enflieux': $P[$k] = 'p.id IN (' . $fill($k, tc3_kids_places($pdo)) . ')'; break;
            case 'departement':
                [$pls, $ppl] = tc3_dept_sets($pdo, (string) $v);
                $P[$k] = 'p.id IN (' . $fill('dep_p', $ppl) . ')'; $PL[$k] = 'pl.id IN (' . $fill('dep_l', $pls) . ')';
                break;
            case 'memeadresse':
                $id = tc3_person_id($pdo, (string) $v, $kiosk); $ids = [];
                if ($id) { foreach (tc3_addresses($pdo) as $who) { if (in_array($id, $who, true)) { $ids = array_merge($ids, $who); } } }
                $P[$k] = 'p.id IN (' . $fill($k, array_diff($ids, [$id])) . ')';
                break;
            /* ⚒ Métiers */
            case 'metiercomme': $P[$k] = 'p.id IN (' . $fill($k, tc3_job_like($pdo, (string) $v)) . ')'; break;
            case 'domainemetier': $P[$k] = 'p.id IN (' . $fill($k, tc3_job_domain($pdo, (string) $v)) . ')'; break;
            case 'metierfratrie': $P[$k] = 'p.id IN (' . $fill($k, tc3_job_siblings($pdo)) . ')'; break;
            case 'nbmetiers':
                [$a, $b] = $v;
                $P[$k] = 'p.id IN (' . $fill($k, array_keys(array_filter(tc3_jobs($pdo), static fn($j) => ($a === null || count($j) >= $a) && ($b === null || count($j) <= $b)))) . ')';
                if (($a === null || $a <= 0)) { $P[$k] = '(' . $P[$k] . ' OR p.id NOT IN (' . $fill('nbm0', array_keys(tc3_jobs($pdo))) . '))'; } // « 0 métier » : aucun noté
                break;
            case 'femmemetier': $P[$k] = "COALESCE(p.gender,'')='female' AND p.id IN (" . $fill($k, array_keys(tc3_jobs($pdo))) . ')'; break;
            case 'service': $P[$k] = 'p.id IN (' . $fill($k, tc3_service($pdo, (string) $v)) . ')'; break;
            /* 📜 Sources */
            case 'unesource':
                $P[$k] = 'p.id IN (' . $fill($k, $col('SELECT pid FROM (' . tc3_cites_sql() . ') GROUP BY pid HAVING count(DISTINCT sid)=1')) . ')';
                break;
            case 'lienimage':
                if (tc_has_col($pdo, 'source_links', 'citation_json')) {
                    $lk = "SELECT id FROM source_links WHERE trim(COALESCE(citation_json,''))<>'' AND trim(COALESCE(CASE WHEN json_valid(citation_json) THEN json_extract(citation_json,'$.view_url') END,''))<>''";
                    $P[$k] = 'p.id IN (' . $fill($k, $col('SELECT pid FROM (' . tc3_cites_sql() . ") WHERE lid IN ($lk)")) . ')';
                    $S[$k] = "s.id IN (SELECT source_record_id FROM source_links WHERE id IN ($lk))";
                } else { $P[$k] = '0'; $S[$k] = '0'; }
                break;
            case 'releve': [$pp, $ss] = tc3_releve($pdo); $P[$k] = 'p.id IN (' . $fill($k, $pp) . ')'; $S[$k] = 's.id IN (' . $fill('rel_s', $ss) . ')'; break;
            case 'daterecens': $P[$k] = 'p.id IN (' . $fill($k, tc3_census_birth($pdo)) . ')'; break;
            case 'autrearbre': [$pp, $ss] = tc3_other_tree($pdo); $P[$k] = 'p.id IN (' . $fill($k, $pp) . ')'; $S[$k] = 's.id IN (' . $fill('tree_s', $ss) . ')'; break;
            case 'transcritpar':
                $acts = $fill($k, tc3_transcribed_by($pdo, (string) $v));
                $A[$k] = "a.id IN ($acts)"; $M[$k] = "m.id IN (SELECT media_id FROM act_transcriptions WHERE media_id IS NOT NULL AND id IN ($acts))";
                $P[$k] = "p.id IN (SELECT CAST(json_extract(j.value, '$.person_id') AS INTEGER) FROM act_transcriptions a2, json_each(CASE WHEN json_valid(a2.data_json) THEN a2.data_json ELSE '{}' END, '$.people') j WHERE a2.id IN ($acts))";
                break;
            /* 🖼 Documents */
            case 'ocr': [$aa, $mm] = tc3_ocr($pdo, (string) $v, $kiosk); $A[$k] = 'a.id IN (' . $fill('ocr_a', $aa) . ')'; $M[$k] = 'm.id IN (' . $fill('ocr_m', $mm) . ')'; break;
            case 'dateepar': [$mm, $pp] = tc3_dated_by($pdo, (string) $v); $M[$k] = 'm.id IN (' . $fill('dat_m', $mm) . ')'; $P[$k] = 'p.id IN (' . $fill('dat_p', $pp) . ')'; break;
            case 'voix':
                $av = "SELECT id FROM media WHERE media_type IN ('audio','video')";
                $M[$k] = "m.media_type IN ('audio','video') AND (m.id IN (SELECT media_id FROM media_links WHERE entity_type='person') OR m.id IN (SELECT ml.media_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE e.person_id IS NOT NULL))";
                $P[$k] = "p.id IN (SELECT entity_id FROM media_links WHERE entity_type='person' AND media_id IN ($av) UNION SELECT e.person_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE e.person_id IS NOT NULL AND ml.media_id IN ($av))";
                break;
            case 'troppetit': $M[$k] = 'm.id IN (' . $fill($k, tc3_too_small($pdo)) . ')'; break;
            /* 👁 Mon travail */
            case 'jamaisregarde':
                if (!function_exists('fo_sql')) { require_once __DIR__ . '/fiches_ouvertes.php'; }
                $P[$k] = fo_sql($pdo, 'never') . (tc3_saved_ids() ? ' AND p.id NOT IN (' . $fill('rs', tc3_saved_ids()) . ')' : '');
                break;
            /* 👥 Parmi */
            case 'isole':
                $P[$k] = 'NOT EXISTS (SELECT 1 FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=p.id AND (f.partner1_id IS NOT NULL OR f.partner2_id IS NOT NULL))
                    AND NOT EXISTS (SELECT 1 FROM families f WHERE (f.partner1_id=p.id AND f.partner2_id IS NOT NULL) OR (f.partner2_id=p.id AND f.partner1_id IS NOT NULL))
                    AND NOT EXISTS (SELECT 1 FROM families f JOIN family_children fc ON fc.family_id=f.id WHERE f.partner1_id=p.id OR f.partner2_id=p.id)';
                break;
        }
    }
    foreach (['person' => $P, 'place' => $PL, 'media' => $M, 'act' => $A, 'source' => $S] as $kk => $list) {
        if (!isset($kinds[$kk])) { continue; }
        foreach ($list as $k => $sql) { $kinds[$kk]['f']['x_' . $k] = $sql; }
    }
}
