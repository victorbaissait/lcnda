<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

require_once __DIR__ . '/gedcom_brut.php'; // 🔁 aller-retour : les structures des autres logiciels gardées entières et rendues à l'export

/**
 * Import et export GEDCOM (5.5.1 et 7).
 *
 * Écrits en miroir : tout ce que l'export écrit, l'import sait le relire (aller-retour sans perte), et l'import
 * comprend aussi les particularités des logiciels courants (Hérédis : notes RTF, lieux en 6 morceaux, _FIL ;
 * Legacy/RootsMagic : _FREL/_MREL ; coordonnées MAP/LATI/LONG…).
 *
 * Les dates de LCNDA sont en français libre (« 28 juin 1814 », « 14/07/1789 », « vers 1750 »…) : elles sont
 * converties au format GEDCOM à l'export (« 28 JUN 1814 », « ABT 1750 ») et en français à l'import. Une date
 * impossible à convertir est gardée telle quelle comme « date en clair » GEDCOM : « (texte) ».
 *
 * Utilise des fonctions d'api.php : person_select(), export_option_enabled(), export_person_allowed(),
 * gedimport_parse(), gedimport_text(), gedimport_child(), gedimport_children(), gedimport_group_id(),
 * gedimport_index_media_dir(), gedimport_store_media(), gedimport_rebuild_search().
 */

/** Ordre des morceaux d'un lieu (identique à Hérédis) : commune, code postal, département, région, pays, lieu-dit. */
const GEDCOM_PLACE_FORM = 'Town, Area code, County, Region, Country, Subdivision';
const GEDCOM_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const GEDCOM_REPUBLICAN_MONTHS = ['VEND', 'BRUM', 'FRIM', 'NIVO', 'PLUV', 'VENT', 'GERM', 'FLOR', 'PRAI', 'MESS', 'THER', 'FRUC', 'COMP'];
const GEDCOM_FR_REPUBLICAN_MONTHS = ['vendémiaire', 'brumaire', 'frimaire', 'nivôse', 'pluviôse', 'ventôse', 'germinal', 'floréal', 'prairial', 'messidor', 'thermidor', 'fructidor', 'jours complémentaires'];
const GEDCOM_FR_MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Événements individuels et attributs standard (GEDCOM 5.5.1) ; tout autre type est écrit en EVEN + TYPE. */
const GEDCOM_PERSON_EVENT_TAGS = ['BIRT', 'CHR', 'DEAT', 'BURI', 'CREM', 'ADOP', 'BAPM', 'BARM', 'BASM', 'BLES', 'CHRA',
    'CONF', 'FCOM', 'ORDN', 'NATU', 'EMIG', 'IMMI', 'CENS', 'PROB', 'WILL', 'GRAD', 'RETI'];
const GEDCOM_PERSON_ATTRIBUTE_TAGS = ['CAST', 'DSCR', 'EDUC', 'IDNO', 'NATI', 'NCHI', 'NMR', 'OCCU', 'PROP', 'RELI',
    'RESI', 'SSN', 'TITL', 'FACT'];
const GEDCOM_FAMILY_EVENT_TAGS = ['ANUL', 'CENS', 'DIV', 'DIVF', 'ENGA', 'MARB', 'MARC', 'MARR', 'MARL', 'MARS', 'RESI'];

/** Balises propres à LCNDA écrites à l'export, déclarées dans HEAD.SCHMA en GEDCOM 7. */
const GEDCOM_LCNDA_TAGS = ['_ROOT', '_TITL', '_CAL', '_COLR', '_DATE', '_FREL', '_MREL', '_KIND', '_PET', '_LABEL', '_MIDN', '_QUAL', '_TYPE', '_WWW',
    '_LCNDA', '_SIGN', '_PRIM', '_ALTN', '_SHARED'];

/**
 * « _LCNDA » : ce qui n'a pas de balise GEDCOM, en JSON sur une ligne (relu à l'import, colonne par colonne, seulement ces
 * colonnes-là) — fiche, événement, source, citation, média, lieu (à sa première apparition), variante de nom.
 */
const GEDCOM_LCNDA_PERSON_FIELDS = ['living_status', 'height_text', 'eye_color', 'skin_color', 'ethnicity', 'verify_status', 'is_bookmarked',
    'spouse_status', 'children_status', 'outside_genealogy', 'mort_pour_la_france', 'military_data', 'is_artist', 'artist_discipline'];
const GEDCOM_LCNDA_EVENT_FIELDS = ['date_alternative', 'date_uncertain', 'fact_confidence', 'former_place_name', 'former_country', 'extra_info',
    'precise_lat', 'precise_lon', 'first_name', 'last_name', 'work_fields', 'signed1', 'signed2', 'event_time', 'research_note'];
const GEDCOM_LCNDA_SOURCE_FIELDS = ['archive_series', 'archive_cote'];
const GEDCOM_LCNDA_MEDIA_FIELDS = ['media_type', 'document_reference', 'document_title', 'document_url', 'document_pages', 'correspondence_type', 'correspondent_name', 'date_calendar'];
const GEDCOM_LCNDA_PLACE_FIELDS = ['geoname_id', 'altitude', 'feature_code', 'population'];
const GEDCOM_LCNDA_VARIANT_FIELDS = ['from_year', 'to_year'];

/** Balises de structure, jamais lues comme des événements. */
const GEDCOM_STRUCTURAL_TAGS = ['NAME', 'SEX', 'FAMC', 'FAMS', 'NOTE', 'SOUR', 'OBJE', 'CHAN', 'CREA', 'RIN', 'REFN',
    'RFN', 'AFN', 'UID', 'ASSO', 'ALIA', 'ANCI', 'DESI', 'SUBM', 'HUSB', 'WIFE', 'CHIL', 'NCHI', 'RESN', 'SLGS', 'SLGC',
    'BAPL', 'CONL', 'ENDL', 'INIL', 'NO', 'SNOTE', 'SDATE', 'CROP', 'MIME', 'LANG', 'TRAN', 'PHRASE', '_ROOT', '_HOME', '_HME', '_SOSA', '_SOSAN', '_SOSADABOVILLE', '_WWW', '_CREA', '_UID', '_GUID', '_FIL', '_UST', '_UPD', '_PRIM', '_FREL', '_MREL',
    '_FSFTID', '_TIME', '_STAT', '_KIND', '_PET', '_LABEL', '_TITL', '_CAL', '_COLR', '_LCNDA', '_SIGN', '_SHARED',
    // Ancestry, MyHeritage, Gramps… : identifiants, photos, étiquettes, liens (lus à part, jamais comme des événements)
    '_APID', '_MTTAG', '_PHOTO', '_MARNM', '_CUTOUT', '_PERSONALPHOTO', '_PARENTPHOTO', '_PHOTO_RIN', '_PARENTRIN', '_FILESIZE',
    '_SDATE', '_PROJECT_GUID', '_EXPORTED_FROM_SITE_ID', '_OID', '_LINK', '_TMPLT', '_META', '_ALTN', '_URL', 'EMAIL', '_EMAIL',
    'PHON', 'FAX', 'WWW', '_RNAME', '_AKA',
    // identifiants externes et marques d'autres logiciels (Wikidata, Family Historian, Legacy, webtrees…) : lus à part
    'EXID', '_WIKIDATA', '_FLGS', '_PRIV', '_PRIVATE', '_TODO', '_TAG', '_TAG2', '_TAG3', '_TAG4', '_TAG5', '_TAG6', '_TAG7', '_TAG8', '_TAG9'];

/** Événements propres à Ancestry, MyHeritage, Family Tree Maker… (balises « _XXX ») : gardés même sans date ni lieu. */
const GEDCOM_VENDOR_EVENT_TAGS = ['_MILT', '_MDCL', '_DCAUSE', '_DEG', '_ELEC', '_EMPLOY', '_HEIG', '_WEIG', '_FUN', '_EXCM',
    '_DNA', '_CIRC', '_MISN', '_ORDI', '_DEST', '_SEPR', '_NAMS', '_INTE', '_MILTID'];

require_once __DIR__ . '/gedcom_notes.php'; // 📝 notes des autres logiciels : HTML, lignes coupées, notes accrochées à rien
require_once __DIR__ . '/gedcom_rapport.php'; // 🔎 rapports : ce qui est perdu, ce qui s'est bien passé (export et import)

/** Un texte sans caractère de contrôle (copié d'un PDF, d'un vieux logiciel…) : la norme GEDCOM les interdit, l'import les retire aussi */
function gedcom_printable(string $value): string
{
    return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/', '', $value) ?? $value;
}

function gedcom_value(mixed $value): string
{
    return trim(preg_replace('/\s+/u', ' ', str_replace(["\r", "\n"], ' ', gedcom_printable((string) $value))) ?? '');
}

function gedcom_fold(string $value): string
{
    return mb_strtolower(trim(ascii_fold($value)));
}

// ─── Dates ──────────────────────────────────────────────────────────────────────────────────

function gedcom_month_number(string $word): ?int
{
    static $map = null;
    if ($map === null) {
        $map = [];
        foreach (GEDCOM_FR_MONTHS as $i => $name) { $map[gedcom_fold($name)] = $i + 1; }
        foreach (GEDCOM_MONTHS as $i => $name) { $map[strtolower($name)] = $i + 1; }
        foreach (['janv' => 1, 'fevr' => 2, 'fev' => 2, 'avr' => 4, 'juil' => 7, 'aou' => 8, 'sept' => 9,
            'january' => 1, 'february' => 2, 'march' => 3, 'april' => 4, 'june' => 6, 'july' => 7, 'august' => 8,
            'september' => 9, 'october' => 10, 'november' => 11, 'december' => 12] as $k => $v) { $map[$k] = $v; }
    }
    return $map[rtrim(gedcom_fold($word), '.')] ?? null;
}

/** Une date simple (sans « vers », « avant »…) en GEDCOM, ou null si elle n'est pas reconnue. */
function gedcom_date_core(string $text): ?string
{
    $t = trim(preg_replace('/\s+/u', ' ', $text) ?? '');
    // double année (calendrier julien, avant le changement de début d'année) : « 11 février 1700/01 » → « 11 FEB 1700/01 »
    if (preg_match('/^(.*\d{3,4})\/(\d{1,2})$/u', $t, $dual)) { $c = gedcom_date_core($dual[1]); return $c !== null ? $c . '/' . str_pad($dual[2], 2, '0', STR_PAD_LEFT) : null; }
    $t = preg_replace('/^(le|du|au)\s+/iu', '', $t) ?? $t;
    $t = preg_replace('/^(\d{1,2})\s*(er|e)\b/iu', '$1', $t) ?? $t;
    if (preg_match('/^(.+?)\s*(?:av\.?\s*J\.?-?C\.?|avant J\.?-?C\.?|B\.?C\.?)$/iu', $t, $bc)) { $c = gedcom_date_core($bc[1]); return $c !== null ? $c . ' B.C.' : null; }
    $fmt = static fn(?int $d, ?int $m, int $y): ?string => ($m !== null && ($m < 1 || $m > 12)) || ($d !== null && ($d < 1 || $d > 31))
        ? null
        : trim(($d ? $d . ' ' : '') . ($m ? GEDCOM_MONTHS[$m - 1] . ' ' : '') . $y);
    if (preg_match('/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{3,4})$/u', $t, $m)) { return $fmt((int) $m[1], (int) $m[2], (int) $m[3]); }
    if (preg_match('/^(\d{3,4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})$/u', $t, $m)) { return $fmt((int) $m[3], (int) $m[2], (int) $m[1]); }
    if (preg_match('/^(\d{1,2})[\/.\-](\d{3,4})$/u', $t, $m)) { return $fmt(null, (int) $m[1], (int) $m[2]); }
    if (preg_match('/^(\d{1,2})\s+([\p{L}.]+)\s*(\d{3,4})$/u', $t, $m) && ($mo = gedcom_month_number($m[2]))) { return $fmt((int) $m[1], $mo, (int) $m[3]); }
    if (preg_match('/^([\p{L}.]+)\s+(\d{3,4})$/u', $t, $m) && ($mo = gedcom_month_number($m[1]))) { return $fmt(null, $mo, (int) $m[2]); }
    if (preg_match('/^(\d{3,4})$/u', $t, $m)) { return (string) (int) $m[1]; }
    return null;
}

/** « 28 juin 1814 » → « 28 JUN 1814 » ; « vers 1750 » → « ABT 1750 » ; non reconnu → « (texte) ». */
function gedcom_date_from_text(string $text): string
{
    $original = trim(preg_replace('/\s+/u', ' ', $text) ?? '');
    if ($original === '') { return ''; }
    $t = rtrim($original, " ,;");
    $uncertain = false;
    if (preg_match('/\(\s*\?\s*\)|\?$/u', $t)) { $uncertain = true; $t = trim(preg_replace('/\(\s*\?\s*\)|\?$/u', '', $t) ?? $t); }
    if (preg_match('/^entre\s+(.+?)\s+et\s+(.+)$/iu', $t, $m) && ($a = gedcom_date_core($m[1])) && ($b = gedcom_date_core($m[2]))) { return "BET $a AND $b"; }
    if (preg_match('/^(?:de|du)\s+(.+?)\s+(?:à|a|au)\s+(.+)$/iu', $t, $m) && ($a = gedcom_date_core($m[1])) && ($b = gedcom_date_core($m[2]))) { return "FROM $a TO $b"; }
    if (preg_match('/^(.+?)\s+(?:à|-)\s+(.+)$/iu', $t, $m) && ($a = gedcom_date_core($m[1])) && ($b = gedcom_date_core($m[2]))) { return "FROM $a TO $b"; }
    // CAL et EST d'abord : « ca » de « vers » ne doit pas avaler « calculé »
    $qualifiers = [
        'CAL' => '/^(?:calculée?|calcul[ée]e?|cal\.)\s*/iu',
        'EST' => '/^(?:estimée?|estime|est\.)\s*/iu',
        'ABT' => '/^(?:vers|environ|env\.?|circa|ca\.?|c\.|~|autour de|about|abt\.?)(?=[\s\d]|$)\s*/iu',
        'BEF' => '/^(?:avant|av\.?|before|bef\.?)\s+/iu',
        'AFT' => '/^(?:après|apres|ap\.?|after|aft\.?)\s+/iu',
        'FROM' => '/^depuis\s+/iu',
        'TO' => '/^jusqu[’\']?\s*(?:à|a|au|en)\s+/iu',
    ];
    foreach ($qualifiers as $gedcom => $pattern) {
        if (preg_match($pattern, $t)) {
            $core = gedcom_date_core(preg_replace($pattern, '', $t) ?? '');
            return $core !== null ? "$gedcom $core" : '(' . $original . ')';
        }
    }
    $core = gedcom_date_core($t);
    if ($core === null) { return '(' . $original . ')'; }
    return $uncertain ? "ABT $core" : $core;
}

function gedcom_date_core_to_text(string $core): string
{
    $calendar = gedcom_date_calendar($core);
    $core = trim(preg_replace('/^(?:@#D[^@]*@|(?:JULIAN|GREGORIAN|FRENCH_R|HEBREW)(?=\s))\s*/', '', $core) ?? $core);
    if ($calendar === 'republican' && preg_match('/^(?:(\d{1,2})\s+)?(?:([A-Z]{4})\s+)?(\d{1,2})$/i', $core, $m)) {
        $month = $m[2] !== '' ? array_search(strtoupper($m[2]), GEDCOM_REPUBLICAN_MONTHS, true) : false;
        if ($m[2] !== '' && $month === false) { return $core; }
        $name = $month === false ? '' : ($month === 12 ? ((int) $m[1] > 1 ? 'jours complémentaires' : 'jour complémentaire') : GEDCOM_FR_REPUBLICAN_MONTHS[$month]);
        return trim(($m[1] !== '' ? (int) $m[1] . ' ' : '') . ($name !== '' ? $name . ' ' : '') . 'an ' . gedcom_roman((int) $m[3]));
    }
    if (preg_match('/^(?:(\d{1,2})\s+)?(?:([A-Z]{3,4})\s+)?(-?\d{1,4})(\/\d{1,2})?(\s+(?:B\.?C\.?E?|BCE))?$/i', $core, $m)) { // « B.C. » (5.5.1), « BCE » (7)
        $month = $m[2] !== '' ? array_search(strtoupper($m[2]), GEDCOM_MONTHS, true) : false;
        if ($m[2] !== '' && $month === false) { return $core; }
        return trim(($m[1] !== '' ? (int) $m[1] . ' ' : '') . ($month !== false ? GEDCOM_FR_MONTHS[$month] . ' ' : '') . $m[3] . ($m[4] ?? '') . (!empty($m[5]) ? ' av. J.-C.' : ''));
    }
    return $core;
}

/** Calendrier indiqué dans une date GEDCOM (« @#DJULIAN@ … », « @#DFRENCH R@ … », GEDCOM 7 « JULIAN … ») : gregorian par défaut. */
function gedcom_date_calendar(string $value): string
{
    if (preg_match('/@#D\s*FRENCH\s*R\s*@|\bFRENCH_R\b/i', $value)) { return 'republican'; }
    if (preg_match('/@#D\s*JULIAN\s*@|\bJULIAN\b/i', $value)) { return 'julian'; }
    if (preg_match('/@#D\s*HEBREW\s*@|\bHEBREW\b/i', $value)) { return 'hebrew'; }
    return 'gregorian';
}

/** 2 → « II » (années du calendrier républicain) */
function gedcom_roman(int $n): string
{
    $o = '';
    foreach (['C' => 100, 'XC' => 90, 'L' => 50, 'XL' => 40, 'X' => 10, 'IX' => 9, 'V' => 5, 'IV' => 4, 'I' => 1] as $r => $v) { while ($n >= $v) { $o .= $r; $n -= $v; } }
    return $o !== '' ? $o : (string) $n;
}

/** « II » → 2, « 12 » → 12 */
function gedcom_roman_value(string $v): int
{
    if (ctype_digit($v)) { return (int) $v; }
    $map = ['I' => 1, 'V' => 5, 'X' => 10, 'L' => 50, 'C' => 100]; $total = 0; $prev = 0;
    foreach (array_reverse(str_split(strtoupper($v))) as $ch) { $n = $map[$ch] ?? 0; $total += $n < $prev ? -$n : $n; $prev = max($prev, $n); }
    return $total;
}

/** « 15 brumaire an II » → « 15 BRUM 2 » (sans l'escape), ou null. */
function gedcom_republican_core(string $text): ?string
{
    $t = mb_strtolower(trim(ascii_fold($text)));
    $t = preg_replace('/^(le|du|au)\s+/u', '', $t) ?? $t;
    if (preg_match('/^(?:(\d{1,2})(?:er|e)?\s+)?(?:(jours?\s+complementaires?|sans-?culottides?|[a-z]+)\s+)?(?:de\s+)?(?:l[\'’]\s*)?an\s+([ivxlc]+|\d{1,2})$/u', $t, $m)) {
        $month = '';
        if (($m[2] ?? '') !== '') {
            $i = preg_match('/compl|culott/', $m[2]) ? 12 : array_search($m[2], array_map(static fn($x) => ascii_fold($x), GEDCOM_FR_REPUBLICAN_MONTHS), true);
            if ($i === false) { return null; }
            $month = GEDCOM_REPUBLICAN_MONTHS[$i];
        }
        $year = gedcom_roman_value($m[3]);
        if ($year < 1) { return null; }
        return trim((($m[1] ?? '') !== '' ? (int) $m[1] . ' ' : '') . ($month !== '' ? $month . ' ' : '') . $year);
    }
    return null;
}

/**
 * Date d'un événement pour l'export, avec l'escape de son calendrier : « @#DJULIAN@ 11 FEB 1700/01 »,
 * « @#DFRENCH R@ 15 BRUM 2 » (GEDCOM 7 : « JULIAN … », « FRENCH_R … »). Autre calendrier : la date en clair.
 */
function gedcom_date_out(string $text, string $calendar, string $version = '5.5.1'): string
{
    $calendar = $calendar !== '' ? $calendar : 'gregorian';
    if ($calendar === 'republican') {
        $t = trim($text); $qual = '';
        foreach (['ABT' => '/^(?:vers|environ|env\.?|circa|ca\.?)\s+/iu', 'BEF' => '/^(?:avant|av\.)\s+/iu', 'AFT' => '/^(?:après|apres|ap\.)\s+/iu'] as $g => $re) {
            if (preg_match($re, $t)) { $qual = $g . ' '; $t = preg_replace($re, '', $t) ?? $t; break; }
        }
        $core = gedcom_republican_core($t);
        if ($core === null) { return '(' . trim($text) . ')'; }
        return $qual . ($version === '7' ? 'FRENCH_R ' : '@#DFRENCH R@ ') . $core;
    }
    $g = gedcom_date_from_text($text);
    if ($calendar === 'julian' && $g !== '' && $g[0] !== '(') {
        $esc = $version === '7' ? 'JULIAN ' : '@#DJULIAN@ ';
        return preg_replace('/(^|\b(?:BET|AND|FROM|TO|ABT|EST|CAL|BEF|AFT)\s+)(?=\d|[A-Z]{3}\s+\d)/', '$1' . $esc, $g) ?? $g;
    }
    if ($calendar !== 'gregorian' && $calendar !== 'julian' && $g !== '' && $g[0] !== '(') { return '(' . trim($text) . ')'; }
    return $g;
}

/** « 28 JUN 1814 » → « 28 juin 1814 » ; « ABT 1750 » → « vers 1750 » ; « (texte) » → « texte ». */
function gedcom_date_to_text(string $value): string
{
    $v = trim(preg_replace('/\s+/u', ' ', $value) ?? '');
    if ($v === '') { return ''; }
    if (preg_match('/^\((.*)\)$/u', $v, $m)) { return trim($m[1]); }
    $v = gedcom_vendor_date($v);
    if (preg_match('/^INT\s+(.+?)\s*\((.*)\)$/iu', $v, $m)) { return gedcom_date_core_to_text($m[1]) . ' (' . trim($m[2]) . ')'; }
    if (preg_match('/^BET\s+(.+)\s+AND\s+(.+)$/iu', $v, $m)) { return 'entre ' . gedcom_date_core_to_text($m[1]) . ' et ' . gedcom_date_core_to_text($m[2]); }
    if (preg_match('/^FROM\s+(.+)\s+TO\s+(.+)$/iu', $v, $m)) { return 'de ' . gedcom_date_core_to_text($m[1]) . ' à ' . gedcom_date_core_to_text($m[2]); }
    if (preg_match('/^FROM\s+(.+)$/iu', $v, $m)) { return 'depuis ' . gedcom_date_core_to_text($m[1]); }
    if (preg_match('/^TO\s+(.+)$/iu', $v, $m)) { return 'jusqu’à ' . gedcom_date_core_to_text($m[1]); }
    foreach (['ABT' => 'vers', 'EST' => 'estimé', 'CAL' => 'calculé', 'BEF' => 'avant', 'AFT' => 'après'] as $gedcom => $fr) {
        if (preg_match('/^' . $gedcom . '\.?\s+(.+)$/iu', $v, $m)) { return $fr . ' ' . gedcom_date_core_to_text($m[1]); }
    }
    return gedcom_date_core_to_text($v);
}

/**
 * Dates écrites à la façon d'Ancestry, de MyHeritage ou de FamilySearch → forme GEDCOM : « Abt. 1850 », « About 1850 »,
 * « Bef. 1900 », « Bet. 1850 and 1855 », « 1850-1855 », « 1850-03-12 », « Mar. 12, 1850 »…
 */
function gedcom_vendor_date(string $v): string
{
    $v = preg_replace('/^(?:abt|about|circa|ca|c|approx(?:imately)?|vers|env)\.?\s+/iu', 'ABT ', $v) ?? $v;
    $v = preg_replace('/^(?:bef|before|avant|av)\.?\s+/iu', 'BEF ', $v) ?? $v;
    $v = preg_replace('/^(?:aft|after|après|ap)\.?\s+/iu', 'AFT ', $v) ?? $v;
    $v = preg_replace('/^(?:est|estimated)\.?\s+/iu', 'EST ', $v) ?? $v;
    $v = preg_replace('/^(?:cal|calc|calculated)\.?\s+/iu', 'CAL ', $v) ?? $v;
    if (preg_match('/^(?:bet|btw|between|entre)\.?\s+(.+?)\s+(?:and|&|-|et)\s+(.+)$/iu', $v, $m)) { $v = 'BET ' . $m[1] . ' AND ' . $m[2]; }
    if (preg_match('/^(\d{3,4})\s*[-–]\s*(\d{3,4})$/u', $v, $m)) { $v = 'BET ' . $m[1] . ' AND ' . $m[2]; }
    // ISO « 1850-03-12 » / « 1850-03 », « Mar 12, 1850 » (forme américaine) → « 12 MAR 1850 »
    // (mois 13, jour 45, jour sans mois : la date est laissée telle qu'elle est écrite)
    $v = preg_replace_callback('/(?<![\d\/])(\d{4})-(\d{2})(?:-(\d{2}))?(?![\d\/])/', static fn($m) => (int) $m[2] > 12 || (int) ($m[3] ?? 0) > 31 || ((int) $m[2] === 0 && (int) ($m[3] ?? 0) > 0) ? $m[0]
        : ((isset($m[3]) && (int) $m[3] > 0) ? (int) $m[3] . ' ' : '') . ((int) $m[2] >= 1 ? GEDCOM_MONTHS[(int) $m[2] - 1] . ' ' : '') . $m[1], $v) ?? $v;
    $v = preg_replace_callback('/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),\s*(\d{3,4})\b/', static fn($m) => ($mo = gedcom_month_number($m[1])) ? $m[2] . ' ' . GEDCOM_MONTHS[$mo - 1] . ' ' . $m[3] : $m[0], $v) ?? $v;
    // mois écrits en entier ou avec un point (« 12 March 1850 », « 12 Mar. 1850 ») → « 12 MAR 1850 »
    $v = preg_replace_callback('/\b(\p{L}{3,9})\.?(?=\s+\d)/u', static fn($m) => ($mo = gedcom_month_number($m[1])) ? GEDCOM_MONTHS[$mo - 1] : $m[0], $v) ?? $v;
    // « 12 Mar. 1850 » : point après le mois
    $v = preg_replace_callback('/\b(\d{1,2})\s+([A-Za-z]{3,9})\.\s+(\d{3,4})\b/', static fn($m) => ($mo = gedcom_month_number($m[2])) ? $m[1] . ' ' . GEDCOM_MONTHS[$mo - 1] . ' ' . $m[3] : $m[0], $v) ?? $v;
    return $v;
}

function gedcom_year(string $text): ?int
{
    return preg_match('/(?<!\d)(\d{3,4})(?!\d)/', $text, $m) ? (int) $m[1] : null;
}

// ─── Textes (notes RTF d'Hérédis, lignes longues) ──────────────────────────────────────────

/** Convertit une note RTF (Hérédis pour Mac exporte ses notes ainsi) en texte simple. Laisse un texte normal intact. */
function gedcom_rtf_to_text(string $text): string
{
    if (!preg_match('/^\s*\{\\\\rtf/', $text)) { return $text; }
    $s = str_replace(["\r\n", "\r"], "\n", $text);
    // Tables de polices, couleurs, styles… : blocs à ignorer entièrement.
    $s = preg_replace('/\{\\\\(?:fonttbl|colortbl|stylesheet|info|\*)(?:[^{}]|\{[^{}]*\})*\}/', '', $s) ?? $s;
    $s = preg_replace('/\\\\(?:par|line)\b ?/', "\n", $s) ?? $s;
    $s = preg_replace_callback("/\\\\'([0-9a-fA-F]{2})/", static fn($m) => mb_convert_encoding(chr(hexdec($m[1])), 'UTF-8', 'Windows-1252'), $s) ?? $s;
    $s = preg_replace_callback('/\\\\u(-?\d+) ?\??/', static fn($m) => mb_chr(((int) $m[1] + 65536) % 65536, 'UTF-8') ?: '', $s) ?? $s;
    $s = preg_replace('/\\\\([{}\\\\])/', "\x01$1", $s) ?? $s;          // accolades et barres échappées : à garder
    $s = preg_replace('/\\\\[a-zA-Z]+-?\d* ?/', '', $s) ?? $s;          // mots de contrôle
    $s = preg_replace('/\\\\[^a-zA-Z]/', '', $s) ?? $s;
    $s = str_replace(['{', '}'], '', $s);
    $s = str_replace("\x01", '', $s);
    $lines = array_map('trim', explode("\n", $s));
    return trim(preg_replace("/\n{3,}/", "\n\n", implode("\n", $lines)) ?? '');
}

// ─── Lieux ──────────────────────────────────────────────────────────────────────────────────

/** Morceaux d'un lieu de LCNDA, sans répéter ce que le nom contient déjà (bug « …, France, Département…, France »). */
function gedcom_place_parts(array $row): array
{
    $county = trim((string) ($row['county'] ?? ''));
    $state = trim((string) ($row['state'] ?? ''));
    $country = trim((string) ($row['country'] ?? ''));
    $subdivision = trim((string) ($row['subdivision'] ?? ''));
    $nameParts = array_values(array_filter(array_map('trim', explode(',', (string) ($row['place_name'] ?? ''))), static fn($p) => $p !== ''));
    $town = (string) array_shift($nameParts);
    if ($nameParts && $county === '' && $state === '' && $country === '') {
        // Nom complet sans morceaux séparés (« Commune, Département, Région, Pays ») : on le répartit comme à l'import.
        $split = gedcom_split_place($town . ', ' . implode(', ', $nameParts), []);
        return ['town' => $split['name'], 'postal' => '', 'county' => $split['county'], 'state' => $split['state'], 'country' => $split['country'], 'subdivision' => trim($split['subdivision'] . ($subdivision !== '' ? ', ' . $subdivision : ''), ', ')];
    }
    // Nom qui répète déjà département / région / pays (lieux venus de MacFamilyTree) : on enlève les répétitions et on
    // range chaque morceau restant à sa place (avant le département : lieu-dit ; après : région).
    $known = array_filter(['county' => gedcom_fold($county), 'state' => gedcom_fold($state), 'country' => gedcom_fold($country), 'subdivision' => gedcom_fold($subdivision)]);
    $afterCounty = false;
    $extraSubdivisions = [];
    foreach ($nameParts as $part) {
        $match = array_search(gedcom_fold($part), $known, true);
        if ($match !== false) { if ($match === 'county' || $match === 'state' || $match === 'country') { $afterCounty = true; } continue; }
        if ($afterCounty && $state === '') { $state = $part; continue; }
        if ($afterCounty && $country === '') { $country = $part; continue; }
        if (!$afterCounty && $county === '') { $county = $part; $afterCounty = true; continue; }
        $extraSubdivisions[] = $part;
    }
    $subdivision = implode(', ', array_filter([...$extraSubdivisions, $subdivision]));
    return ['town' => $town, 'postal' => '', 'county' => $county, 'state' => $state, 'country' => $country, 'subdivision' => $subdivision];
}

function gedcom_place_value(array $parts): string
{
    if (implode('', $parts) === '') { return ''; }
    return implode(', ', array_map(static fn($p) => str_replace(',', ' ', gedcom_value($p)), [$parts['town'], $parts['postal'], $parts['county'], $parts['state'], $parts['country'], $parts['subdivision']]));
}

/** Découpe un PLAC selon le FORM de l'en-tête (ou, sans FORM, selon la position des morceaux). */
function gedcom_split_place(string $value, array $form): array
{
    $parts = array_map('trim', explode(',', $value));
    $out = ['name' => '', 'postal' => '', 'county' => '', 'state' => '', 'country' => '', 'subdivision' => ''];
    // Gramps, Ancestry, MyHeritage, FamilySearch sans FORM : du plus petit au plus grand, rangé depuis la fin
    // (« Kerguélen, Plouvien, Finistère, Bretagne, France » : lieu-dit, commune, département, région, pays)
    if ($form === ['__right__']) {
        $parts = array_values(array_filter($parts, static fn($p) => $p !== ''));
        $n = count($parts);
        if ($n >= 5) {
            return ['name' => $parts[$n - 4], 'postal' => '', 'county' => $parts[$n - 3], 'state' => $parts[$n - 2], 'country' => $parts[$n - 1], 'subdivision' => implode(', ', array_slice($parts, 0, $n - 4))];
        }
        $form = [];
    }
    if ($form && count($form) >= count(array_filter($parts, static fn($p) => $p !== ''))) {
        foreach ($form as $i => $label) {
            $p = $parts[$i] ?? '';
            if ($p === '') { continue; }
            $l = gedcom_fold($label);
            $key = match (true) {
                (bool) preg_match('/town|city|ville|commune|paroisse|parish|lieu$/', $l) => 'name',
                (bool) preg_match('/area|postal|zip|code|insee/', $l) => 'postal',
                (bool) preg_match('/county|departement|dept|district/', $l) => 'county',
                (bool) preg_match('/region|state|province/', $l) => 'state',
                (bool) preg_match('/country|pays|nation/', $l) => 'country',
                default => 'subdivision',
            };
            $out[$key] = $out[$key] === '' ? $p : $out[$key] . ', ' . $p;
        }
        return $out;
    }
    $parts = array_values(array_filter($parts, static fn($p) => $p !== ''));
    $n = count($parts);
    if ($n === 0) { return $out; }
    $out['name'] = $parts[0];
    if ($n >= 2) { $out['country'] = $parts[$n - 1]; }
    if ($n >= 3) { $out['county'] = $parts[1]; }
    if ($n >= 4) { $out['state'] = $parts[$n - 2]; }
    if ($n >= 5) { $out['subdivision'] = implode(', ', array_slice($parts, 2, $n - 4)); }
    return $out;
}

function gedcom_coordinate(?string $value): ?float
{
    $v = strtoupper(trim((string) $value));
    if ($v === '' || !preg_match('/^([NSEW])?\s*(-?\d+(?:[.,]\d+)?)$/', $v, $m)) { return null; }
    $n = (float) str_replace(',', '.', $m[2]);
    return in_array($m[1], ['S', 'W'], true) ? -abs($n) : $n;
}

function gedcom_import_place_id(PDO $pdo, array &$cache, stdClass $placNode, array $form): ?int
{
    $raw = trim(gedimport_text($placNode));
    if ($raw === '') { return null; }
    $p = gedcom_split_place($raw, $form);
    if ($p['name'] === '') { $p['name'] = $raw; }
    $lat = $lon = null;
    if ($map = gedimport_child($placNode, 'MAP')) {
        $lat = gedcom_coordinate(($n = gedimport_child($map, 'LATI')) ? $n->value : null);
        $lon = gedcom_coordinate(($n = gedimport_child($map, 'LONG')) ? $n->value : null);
        if (abs($lat ?? 0) > 90 || abs($lon ?? 0) > 180) { $lat = $lon = null; } // hors du globe : le lieu est gardé, sans ces coordonnées
    }
    $key = gedcom_fold(implode('|', [$p['name'], $p['county'], $p['state'], $p['country'], $p['subdivision']]));
    if (!isset($cache[$key])) {
        $stmt = $pdo->prepare("SELECT id FROM places WHERE name=? COLLATE NOCASE AND coalesce(county,'')=? AND coalesce(state,'')=? AND coalesce(country,'')=? AND coalesce(subdivision,'')=? LIMIT 1");
        $stmt->execute([$p['name'], $p['county'], $p['state'], $p['country'], $p['subdivision']]);
        $id = $stmt->fetchColumn();
        if (!$id) {
            $pdo->prepare('INSERT INTO places(name,county,state,country,subdivision,latitude,longitude) VALUES(?,?,?,?,?,?,?)')
                ->execute([$p['name'], $p['county'], $p['state'], $p['country'], $p['subdivision'], $lat, $lon]);
            $id = (int) $pdo->lastInsertId();
            // autres noms du lieu (_ALTN, écrit pour Gramps) et sa note (PLAC.NOTE) : gardés sur la fiche du lieu
            $alt = implode(', ', array_filter(array_map(static fn($n) => trim($n->value), gedimport_children($placNode, '_ALTN'))));
            $desc = implode("\n\n", array_filter(array_map(static fn($n) => trim(gedimport_text($n)), array_filter(gedimport_children($placNode, 'NOTE'), static fn($n) => !preg_match('/^@[^@]+@$/', trim($n->value))))));
            if ($alt !== '' || $desc !== '') { $pdo->prepare("UPDATE places SET alternate_names=CASE WHEN coalesce(alternate_names,'')='' THEN ? ELSE alternate_names END, description=CASE WHEN coalesce(description,'')='' THEN ? ELSE description END WHERE id=?")->execute([$alt, $desc, $id]); }
            if ($px = gedcom_lcnda_fields(gedimport_child($placNode, '_LCNDA'), GEDCOM_LCNDA_PLACE_FIELDS)) { gedcom_lcnda_apply($pdo, 'places', (int) $id, $px); } // code GeoNames, altitude… (écrits par LCNDA)
        }
        $cache[$key] = (int) $id;
    }
    if ($lat !== null && $lon !== null) {
        $pdo->prepare('UPDATE places SET latitude=?,longitude=? WHERE id=? AND (latitude IS NULL OR longitude IS NULL)')->execute([$lat, $lon, $cache[$key]]);
    }
    return $cache[$key];
}

/**
 * Coupe une ligne trop longue en morceaux (CONC) sans jamais couper juste avant ou après un espace : les lecteurs
 * GEDCOM, dont le nôtre, suppriment les espaces en bout de ligne, ce qui collerait deux mots.
 */
function gedcom_conc_chunks(string $row, int $size): array
{
    $chars = mb_str_split($row);
    $chunks = [];
    $start = 0;
    $n = count($chars);
    while ($n - $start > $size) {
        $cut = $start + $size;
        while ($cut < $n && $cut > $start + 1 && (ctype_space($chars[$cut - 1]) || ctype_space($chars[$cut]))) { $cut--; }
        if ($cut <= $start + 1) { $cut = $start + $size; }
        $chunks[] = implode('', array_slice($chars, $start, $cut - $start));
        $start = $cut;
    }
    $chunks[] = implode('', array_slice($chars, $start));
    return $chunks;
}

/** les lignes qui ne portent jamais une phrase : noms d'une fiche montrée, dates, coordonnées, liens, codes */
const GEDCOM_NO_TEXT = ['NAME', 'GIVN', 'SURN', 'SPFX', 'NPFX', 'NSFX', '_MIDN', 'SEX', 'DATE', '_DATE', 'TIME', 'LATI', 'LONG', 'MAP', 'FORM', 'MEDI', 'UID', '_UID', 'EXID', 'CHAN', 'CHIL', 'HUSB', 'WIFE', 'FAMC', 'FAMS',
    'SOUR', 'OBJE', 'REPO', 'RESN', 'QUAY', 'LANG', 'CHAR', 'GEDC', 'VERS', '_COLR', '_FREL', '_MREL', '_PRIM', 'PEDI'];

// ─── Export ─────────────────────────────────────────────────────────────────────────────────

/**
 * $sink (paquets avec les médias, lib/export_paquets.php) : ['stream' => ressource, 'version' => '7', 'media_prefix' => 'media/'] —
 * le GEDCOM est écrit dans le flux au lieu d'être envoyé ; au retour, $sink['media'] = les médias écrits (id => ligne),
 * $sink['media_private'] = combien de médias ont été laissés de côté parce qu'une personne cachée y figure.
 */
function export_gedcom(PDO $pdo, ?array &$sink = null): void
{
    $version = $sink !== null ? (($sink['version'] ?? '7') === '7' ? '7' : '5.5.1') : (($_GET['gedcom_version'] ?? '5.5.1') === '7' ? '7' : '5.5.1');
    // « Pour Geneanet » (lib/echanges.php) : GEDCOM 5.5.1 en UTF-8, vivants cachés, lieux au format de Geneanet, médias en liens, sans balises propres à LCNDA
    $geneanet = function_exists('echanges_geneanet') && echanges_geneanet();
    // « Pour Ancestry » (lib/echanges.php) : mêmes règles que pour Geneanet, sauf les lieux (format habituel « Commune, Département,
    // Région, Pays ») et les médias (Ancestry ne reprend pas les médias d'un GEDCOM : aucun n'est écrit)
    $ancestry = function_exists('echanges_ancestry') && echanges_ancestry();
    if ($ancestry) { $geneanet = true; }
    if ($geneanet) { $version = '5.5.1'; }
    $nu = $geneanet || !export_option_enabled('ext_tags', true); // aucune balise « _XXX » : Geneanet, Ancestry, ou &ext_tags=0 (un logiciel qui s'arrête dessus)
    $filename = 'genealogie-' . ($ancestry ? 'ancestry-' : ($geneanet ? 'geneanet-' : '')) . (($_GET['branch_mode'] ?? '') !== '' ? 'branche-' : '') . date_ici('Ymd-His') . '.ged';
    if ($sink === null) {
        header('Content-Type: text/plain; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        ob_start(null, 262144); // les lignes partent par paquets de 256 Ko (une écriture par ligne : 4 fois plus lent sur une très grosse base)
    }
    $out = $sink['stream'] ?? fopen('php://output', 'w');
    $mediaPrefix = (string) ($sink['media_prefix'] ?? '');
    $escape = static fn(string $v): string => str_starts_with($v, '@') && !preg_match('/^@[^@]+@$/', $v) && !str_starts_with($v, '@#D') ? '@' . $v : $v; // « @#DJULIAN@ » : escape de calendrier, gardé tel quel
    // 🔎 Rapport (lib/gedcom_rapport.php) : ce qui part dans le fichier (« tally », par sorte) et ce qui n'y va pas (« lost », par code,
    // avec quelques exemples) ; rendus dans $sink quand il est donné
    $tally = ['persons' => 0, 'persons_masked' => 0, 'families' => 0, 'children' => 0, 'events' => 0, 'notes' => 0, 'citations' => 0,
        'sources' => 0, 'repositories' => 0, 'media' => 0, 'name_variants' => 0, 'associations' => 0, 'places' => 0, 'lcnda_ext' => 0];
    // « ailleurs » : ce qui part comme événement, note… sans être rangé là dans LCNDA (événement partagé, foyer d'un recensement, santé, relation)
    $ailleurs = []; $censVu = [];
    $lost = [];
    $lose = static function (string $code, int $n = 1, string $example = '') use (&$lost): void {
        if ($n <= 0) { return; }
        $lost[$code] ??= ['n' => 0, 'examples' => []];
        $lost[$code]['n'] += $n;
        $example = trim($example);
        if ($example !== '' && count($lost[$code]['examples']) < 5 && !in_array($example, $lost[$code]['examples'], true)) { $lost[$code]['examples'][] = mb_substr($example, 0, 120); }
    };
    // « Pour partager » : le nom d'une personne masquée, écrit à la main dans un texte (note, titre d'une photo, description), n'y reste pas
    $noms = []; $named = 0;
    $sansNoms = static function (string $v) use (&$noms, &$named): string { return $noms && strlen($v) > 4 ? noms_retirer($v, $noms, '[nom retiré]', $named) : $v; };
    // une ligne ; en 5.5.1, une valeur de plus de 200 caractères est coupée en CONC (lignes de 255 caractères au plus)
    $line = static function (int $level, string $tag, string $value = '', bool $raw = false) use ($out, $escape, $geneanet, $nu, $version, $lose, $sansNoms): void {
        if ($nu && $tag[0] === '_') { $lose($geneanet ? 'ext_dropped' : 'ext_off', 1, $tag); return; } // pas de balise « _XXX » propre à LCNDA
        if (!in_array($tag, GEDCOM_NO_TEXT, true)) { $value = $sansNoms($value); }
        $value = $raw ? str_replace(["\r", "\n"], ' ', $value) : gedcom_value($value);
        if ($version !== '7' && mb_strlen($value) > 200 && !preg_match('/^@[^@]+@$/', $value)) {
            foreach (gedcom_conc_chunks($value, 200) as $j => $chunk) {
                $chunk = $j === 0 ? $escape($chunk) : (str_starts_with($chunk, '@') ? '@' . $chunk : $chunk);
                fwrite($out, ($j === 0 ? $level . ' ' . $tag : ($level + 1) . ' CONC') . ($chunk !== '' ? ' ' . $chunk : '') . "\n");
            }
            return;
        }
        fwrite($out, $level . ' ' . $tag . ($value !== '' ? ' ' . $escape($value) : '') . "\n");
    };
    // données sans balise GEDCOM : « n _LCNDA {json} » (seulement les champs remplis, autrement que par défaut ; relues à l'import)
    $colDefault = [];
    foreach (['persons', 'events', 'sources', 'media', 'places', 'name_variants', 'source_links'] as $tbl) {
        try { foreach ($pdo->query("PRAGMA main.table_info($tbl)")->fetchAll(PDO::FETCH_ASSOC) as $col) { if ($col['dflt_value'] !== null) { $colDefault[$col['name']][] = trim((string) $col['dflt_value'], "'\""); } } } catch (Throwable) {}
    }
    $lcnda = static function (int $level, array $row, array $fields) use ($line, &$tally, $colDefault, $nu): void {
        $keep = [];
        foreach ($fields as $f) {
            $v = $row[$f] ?? null;
            if ($v === null || $v === '' || $v === 0 || $v === '0' || in_array((string) $v, $colDefault[$f] ?? [], true)) { continue; }
            $keep[$f] = is_string($v) ? $v : (is_float($v) ? $v : (int) $v);
        }
        if (!$keep) { return; }
        $line($level, '_LCNDA', (string) json_encode($keep, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), true);
        if (!$nu) { $tally['lcnda_ext']++; } // Geneanet, Ancestry, ext_tags=0 : la ligne n'est pas écrite (comptée dans « ext_dropped », « ext_off »)
    };
    // Texte sur plusieurs lignes (CONT) ; en 5.5.1, lignes coupées à 200 caractères (CONC), sans perdre d'espace.
    $text = static function (int $level, string $tag, string $value) use ($out, $version, $nu, $sansNoms): void {
        if ($nu && $tag[0] === '_') { return; }
        $value = $sansNoms($value);
        $rows = explode("\n", str_replace(["\r\n", "\r"], "\n", trim(gedcom_printable($value))));
        foreach ($rows as $i => $row) {
            $chunks = $version === '7' || $row === '' ? [$row] : gedcom_conc_chunks($row, 200);
            foreach ($chunks as $j => $chunk) {
                $chunk = str_starts_with($chunk, '@') ? '@' . $chunk : $chunk;
                [$lvl, $t] = $i === 0 && $j === 0 ? [$level, $tag] : ($j === 0 ? [$level + 1, 'CONT'] : [$level + 1, 'CONC']);
                fwrite($out, $lvl . ' ' . $t . ($chunk !== '' ? ' ' . $chunk : '') . "\n");
            }
        }
    };

    // Date d'un événement, d'un média… : en GEDCOM 7, ce que sa grammaire n'a plus (texte libre « (…) », INT, double année
    // « 1700/01 », « B.C. ») passe dans PHRASE, sous une date vide ou simplifiée
    $writeDate = static function (int $level, string $tag, string $date, string $time = '') use ($line, $version, $lose): void {
        // une date que la norme ne sait pas lire (« pendant la guerre ») : gardée en clair, comprise par LCNDA seulement
        if (preg_match('/^\((.*)\)$/s', $date, $m)) { $lose('date_text', 1, trim($m[1])); }
        if ($version !== '7') { $line($level, $tag, $date); return; }
        $phrase = '';
        if (preg_match('/^\((.*)\)$/s', $date, $m)) { [$date, $phrase] = ['', trim($m[1])]; }
        elseif (preg_match('/^INT\s+(.+?)\s*\((.*)\)$/s', $date, $m)) { [$date, $phrase] = [trim($m[1]), trim($m[2])]; }
        if (preg_match('/\d\/\d{1,2}\b/', $date)) { $phrase = $phrase !== '' ? $phrase : gedcom_date_to_text($date); $date = preg_replace('/(\d)\/\d{1,2}\b/', '$1', $date) ?? $date; }
        $date = preg_replace('/\s*B\.?C\.?$/', ' BCE', $date) ?? $date;
        $date = preg_replace('/\b(BEF|AFT|ABT|CAL|EST|BET|AND|FROM|TO)\.?\s+/', '$1 ', $date) ?? $date;
        $line($level, $tag, $date);
        // GEDCOM 7 : l'heure (« 14:30 », « 14:30:05 ») sous une date exacte
        if ($time !== '' && preg_match('/^(?:[A-Z_]+ )?\d+ [A-Z]{3,4} \d+$/', $date) && preg_match('/^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/', trim($time), $tm)) {
            $line($level + 1, 'TIME', sprintf('%02d:%02d', (int) $tm[1], (int) $tm[2]) . (isset($tm[3]) && $tm[3] !== '' ? ':' . $tm[3] : ''));
        }
        if ($phrase !== '') { $line($level + 1, 'PHRASE', $phrase); if (!str_starts_with(trim($date), '(') && $date !== '') { $lose('date_phrase7', 1, $phrase); } }
    };

    $includeNotes = export_option_enabled('include_notes', true);
    $includeTr = $sink !== null ? !empty($sink['transcriptions'] ?? true) : export_option_enabled('include_transcriptions', true); // 📄 « Transcriptions des documents » (cochée)
    $includeSources = export_option_enabled('include_sources', true);
    $includeMedia = export_option_enabled('include_media', true);
    // 🔁 « Rendre les données propres aux autres logiciels » (cochée) : les structures gardées à l'import (lib/gedcom_brut.php)
    $rawAll = function_exists('gedraw_load') ? gedraw_load($pdo) : null;
    $raw = $rawAll && !$nu && export_option_enabled('vendor_raw', true) ? $rawAll : null;
    if ($rawAll && !$raw) { $lose($geneanet ? 'vendor_raw_geneanet' : 'vendor_raw_off', count($rawAll['record']) + array_sum(array_map(static fn($k) => array_sum(array_map('count', $rawAll[$k])), ['person', 'family', 'source']))); }

    // une très grosse base (100 000 fiches, 300 000 événements) dépasse le réglage habituel de 1 Go : un peu de marge pour l'export
    if (function_exists('memory_for_persons')) { memory_for_persons($pdo, 3); } elseif (function_exists('memory_at_least')) { memory_at_least(2048); }
    // 🐘 seulement ce que les règles de partage et de tri lisent, pour toutes les fiches ; les fiches entières sont lues par
    // paquets de 2 000 au moment de les écrire (500 000 fiches entières : plus de 2 Go de mémoire, export en erreur)
    $chunked = function_exists('person_select_rows');
    $allPersons = $chunked ? person_select_rows($pdo, null, true) : $pdo->query(person_select() . ' ORDER BY p.id')->fetchAll();
    $families = $pdo->query('SELECT * FROM families ORDER BY id')->fetchAll();
    @set_time_limit(600);
    // Une seule branche (ascendants d'une personne, ou descendants d'un couple) au lieu de toute la base
    $branch = gedcom_branch_ids($pdo);
    $keptFamilies = null;
    if ($branch !== null) {
        $lose('outside_branch', count($allPersons) - count(array_filter($allPersons, static fn($p) => isset($branch[(int) $p['id']]))));
        $kids = [];
        foreach ($pdo->query('SELECT family_id, child_id FROM family_children') as $c) { $kids[(int) $c['family_id']][] = (int) $c['child_id']; }
        $allPersons = array_values(array_filter($allPersons, static fn($p) => isset($branch[(int) $p['id']])));
        $families = array_values(array_filter($families, static function ($f) use ($branch, $kids) {
            $members = array_filter([(int) ($f['partner1_id'] ?? 0), (int) ($f['partner2_id'] ?? 0), ...($kids[(int) $f['id']] ?? [])], static fn($id) => isset($branch[$id]));
            return count($members) >= 2;
        }));
        $keptFamilies = array_fill_keys(array_map(static fn($f) => (int) $f['id'], $families), true);
    }
    // « Pour partager » (ou mode confidentialité) : les vivants, même probables, et les fiches confidentielles restent dans
    // l'arbre mais anonymes (« Personne vivante », sexe et liens familiaux seulement), pour que les branches se rejoignent.
    $share = export_option_enabled('share', false) || export_privacy_enabled() || $geneanet;
    $hidden = $share ? gedcom_share_hidden($pdo, $allPersons, $families) : [];
    require_once __DIR__ . '/vivants.php'; $left = $share ? [] : vivants_export_hidden($pdo); // « Inclure les personnes vivantes » décochée : leur nom ne reste pas non plus dans un texte
    if ($share || $left) {
        require_once __DIR__ . '/noms_caches.php';
        $noms = noms_caches($pdo, $left ?: ($branch === null ? $hidden : gedcom_share_hidden($pdo, $chunked ? person_select_rows($pdo, null, true) : $pdo->query(person_select())->fetchAll(), []))); // (une branche : aussi ceux des autres)
        if ($noms && $raw) { array_walk_recursive($raw, static function (&$v) use ($sansNoms): void { if (is_string($v)) { $v = $sansNoms($v); } }); }
    }
    $persons = $share ? $allPersons : array_values(array_filter($allPersons, 'export_person_allowed'));
    $lose('excluded_living', count($allPersons) - count($persons));
    // living=drop : les vivants et les fiches confidentielles sont retirés du fichier (au lieu d'y rester anonymes)
    if ($share && $hidden && ($_GET['living'] ?? '') === 'drop') { $n0 = count($persons); $persons = array_values(array_filter($persons, static fn($p) => !isset($hidden[(int) $p['id']]))); $lose('dropped_hidden', $n0 - count($persons)); }
    // 🛡 « Les laisser de côté » : les fiches à revoir avant publication (note de fiabilité sous le seuil) ne partent pas (lib/plus_famille.php)
    if ($share && ($_GET['rel_skip'] ?? '') === '1') {
        if (!function_exists('pfam_rel_review_ids')) { require_once __DIR__ . '/plus_famille.php'; }
        $relSkip = pfam_rel_review_ids($pdo);
        if ($relSkip) { $n0 = count($persons); $persons = array_values(array_filter($persons, static fn($p) => !isset($relSkip[(int) $p['id']]))); $lose('rel_skip', $n0 - count($persons)); }
    }
    $visible = array_fill_keys(array_map(static fn($p) => (int) $p['id'], $persons), true);
    $genderById = [];
    foreach ($allPersons as $gp) { $genderById[(int) $gp['id']] = (string) ($gp['gender'] ?? 'unknown'); }
    $childrenByFamily = []; $famcByChild = []; $famsBySpouse = [];
    foreach ($families as $f) {
        foreach (['partner1_id', 'partner2_id'] as $k) { if ((int) ($f[$k] ?? 0) > 0) { $famsBySpouse[(int) $f[$k]][(int) $f['id']] = true; } }
    }
    foreach ($pdo->query('SELECT * FROM family_children ORDER BY family_id,position,id') as $c) {
        if ($keptFamilies !== null && !isset($keptFamilies[(int) $c['family_id']])) { continue; }
        $childrenByFamily[(int) $c['family_id']][(int) $c['child_id']] = $c;
        $famcByChild[(int) $c['child_id']][(int) $c['family_id']] = $c;
    }
    $hiddenFamily = [];
    foreach ($families as $f) { if (isset($hidden[(int) ($f['partner1_id'] ?? 0)]) || isset($hidden[(int) ($f['partner2_id'] ?? 0)])) { $hiddenFamily[(int) $f['id']] = true; } }
    // 🔁 rien d'une fiche masquée ou retirée (même pas le nom de ses balises dans l'en-tête GEDCOM 7)
    if ($raw) {
        $raw['person'] = array_filter($raw['person'], static fn($k) => isset($visible[$k]) && !isset($hidden[$k]), ARRAY_FILTER_USE_KEY);
        $raw['family'] = array_diff_key($raw['family'], $hiddenFamily);
    }
    // 🐘 Les événements ne sont plus tous gardés en mémoire (200 000 fiches = 700 000 événements : plus de 2 Go, export en
    // erreur) : seulement à qui appartient chaque événement (deux nombres), puis leurs colonnes lues par paquets de fiches /
    // de familles au moment de les écrire (même ordre qu'avant pour chaque fiche : date, année, numéro).
    $hiddenEvent = []; $eventPerson = []; $eventFamily = [];
    // (🔒 un événement confidentiel n'arrive jamais ici : private_events_shadow(), lib/heritage_tools.php, le cache pour tout export)
    foreach ($pdo->query('SELECT id, person_id, family_id FROM events', PDO::FETCH_NUM) as [$eidE, $pidE, $fidE]) {
        $eidE = (int) $eidE; $pidE = (int) $pidE; $fidE = (int) $fidE;
        if ($pidE) { $eventPerson[$eidE] = $pidE; }
        if ($fidE) { $eventFamily[$eidE] = $fidE; }
        if (($pidE && isset($hidden[$pidE])) || ($fidE && isset($hiddenFamily[$fidE]))) { $hiddenEvent[$eidE] = true; }
    }
    // seulement les colonnes que le fichier écrit (avant : e.* — une quarantaine de colonnes × 300 000 événements en mémoire)
    $eventSql = "SELECT e.id,e.scope,e.person_id,e.family_id,e.title,e.date_text,e.date_calendar,e.year,e.address,e.agency,e.cause,e.description,COALESCE(e.is_private,0) AS is_private,e.uid,e.updated_at,
        e.date_alternative,e.date_uncertain,e.fact_confidence,e.former_place_name,e.former_country,e.extra_info,e.precise_lat,e.precise_lon,e.first_name,e.last_name,e.work_fields,e.signed1,e.signed2,e.event_time,e.research_note,
        t.gedcom_tag,t.label AS type_label,e.place_id,pl.name AS place_name,pl.subdivision,pl.county,pl.state,pl.country,pl.latitude,pl.longitude,pl.admin4_code,
        pl.alternate_names AS place_alternate_names,pl.description AS place_description,pl.geoname_id,pl.altitude,pl.feature_code,pl.population
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id";
    /** les événements « person » (ou « family ») des fiches $ids, groupés, comme l'ancienne lecture de toute la table */
    $eventsOf = static function (string $scope, array $ids) use ($pdo, $eventSql, $hidden, $hiddenFamily, $visible): array {
        $by = [];
        if (!$ids) { return $by; }
        $col = $scope === 'person' ? 'e.person_id' : 'e.family_id';
        foreach ($pdo->query($eventSql . " WHERE {$col} IN (" . implode(',', array_map('intval', $ids)) . ") ORDER BY COALESCE(e.sort_date,''),COALESCE(e.year,9999),e.id") as $e) {
            $pidE = (int) ($e['person_id'] ?? 0); $fidE = (int) ($e['family_id'] ?? 0);
            if (($pidE && isset($hidden[$pidE])) || ($fidE && isset($hiddenFamily[$fidE])) ) { continue; }
            if ($scope === 'person' && ($e['scope'] ?? '') === 'person' && $pidE > 0 && isset($visible[$pidE])) { $by[$pidE][] = $e; }
            if ($scope === 'family' && ($e['scope'] ?? '') === 'family' && $fidE > 0) { $by[$fidE][] = $e; }
        }
        return $by;
    };
    // Cible d'une note, d'une citation ou d'un média appartenant à une personne masquée : jamais exportée
    // 🤝 Son réseau (lib/relations_reseau.php) : les relations entre deux fiches écrites (jamais une fiche cachée ni absente du fichier)
    if (!function_exists('rs_export_rows')) { require_once __DIR__ . '/relations_reseau.php'; }
    [$relationsByPerson, $hiddenRelation] = function_exists('rs_export_rows') ? rs_export_rows($pdo, $visible, $hidden, $share) : [[], []];
    $secret = static fn(string $type, int $id): bool => ($type === 'person' && isset($hidden[$id])) || ($type === 'event' && isset($hiddenEvent[$id])) || ($type === 'family' && isset($hiddenFamily[$id])) || ($type === 'relation' && isset($hiddenRelation[$id]));
    $notesByTarget = []; $fileNotes = [];
    if ($includeNotes) {
        foreach ($pdo->query('SELECT entity_type,entity_id,title,body FROM notes ORDER BY id') as $n) {
            $body = trim((string) $n['body']); $title = trim((string) $n['title']);
            if (($body === '' && $title === '') || $secret((string) $n['entity_type'], (int) $n['entity_id'])) { continue; }
            if ($raw && str_starts_with($title, 'Données propres à ') && isset($raw[(string) $n['entity_type']][(int) $n['entity_id']])) { continue; } // 🔁 rendues telles quelles plus bas
            // 📄 une note du fichier entier (dépôt d'archives, note reliée à personne : lib/gedcom_notes.php) : un enregistrement à part, à la fin ; jamais dans un fichier à partager
            if ((string) $n['entity_type'] === 'gedcom' && !$share && !$geneanet) { $fileNotes[] = ['title' => $title, 'body' => $title !== '' ? ($body !== '' ? $title . "\n" . $body : $title) : $body]; continue; }
            // une note posée ailleurs que sur une fiche, une famille, un événement, une source ou un média : pas de place dans un GEDCOM
            if (!in_array((string) $n['entity_type'], ['person', 'family', 'event', 'source', 'media'], true)) { $lose('notes_other', 1, (string) $n['entity_type'] . ($title !== '' ? ' — ' . $title : '')); continue; }
            // le titre reste lisible par les autres logiciels (1re ligne) et LCNDA le relit à part (_TITL)
            $notesByTarget[$n['entity_type'] . ':' . (int) $n['entity_id']][] = ['title' => $title, 'body' => $title !== '' ? ($body !== '' ? $title . "\n" . $body : $title) : $body];
        }
    }
    $citations = []; $sources = []; $repos = [];
    if ($includeSources) {
        foreach ($pdo->query('SELECT * FROM sources ORDER BY id') as $s) {
            $sources[(int) $s['id']] = $s;
        }
        foreach ($pdo->query('SELECT * FROM source_links WHERE source_record_id IS NOT NULL ORDER BY id') as $l) {
            if (!isset($sources[(int) $l['source_record_id']]) || $secret((string) $l['entity_type'], (int) $l['entity_id'])) { continue; }
            if (!in_array((string) $l['entity_type'], ['person', 'family', 'event', 'relation', 'census'], true)) { $lose('citations_other', 1, (string) $l['entity_type']); continue; } // 🏠 census : sous chaque CENS du foyer
            $citations[$l['entity_type'] . ':' . (int) $l['entity_id']][] = $l;
        }
        if ($hidden) { // une source citée SEULEMENT par des personnes masquées n'est pas exportée
            $cited = [];
            foreach ($citations as $list) { foreach ($list as $l) { $cited[(int) $l['source_record_id']] = true; } }
            $linkedElsewhere = $pdo->query("SELECT DISTINCT source_record_id FROM source_links WHERE source_record_id IS NOT NULL")->fetchAll(PDO::FETCH_COLUMN);
            $allCited = array_fill_keys(array_map('intval', $linkedElsewhere), true);
            foreach (array_keys($sources) as $sid) { if (isset($allCited[$sid]) && !isset($cited[$sid])) { unset($sources[$sid]); } }
        }
        foreach ($sources as $s) { // les dépôts des sources gardées
            $agency = trim((string) ($s['agency'] ?? ''));
            if ($agency !== '' && !isset($repos[gedcom_fold($agency)])) { $repos[gedcom_fold($agency)] = ['id' => count($repos) + 1, 'name' => $agency]; }
        }
    }
    $mediaByTarget = []; $media = [];
    if ($includeMedia) {
        // Seulement les médias d'une fiche, d'une famille, d'un événement ou d'une source qui part dans le fichier
        // (pas ceux des vivants exclus, ni ceux d'une autre branche)
        $keptFam = []; foreach ($families as $f) { if (!isset($hiddenFamily[(int) $f['id']])) { $keptFam[(int) $f['id']] = true; } }
        $exported = static function (string $type, int $id) use ($visible, $keptFam, $eventPerson, $eventFamily, $sources, $hidden): bool {
            if ($type === 'person') { return isset($visible[$id]) && !isset($hidden[$id]); }
            if ($type === 'family') { return isset($keptFam[$id]); }
            if ($type === 'event') { $p = $eventPerson[$id] ?? 0; $f = $eventFamily[$id] ?? 0; return ($p && isset($visible[$p]) && !isset($hidden[$p])) || ($f && isset($keptFam[$f])); }
            if ($type === 'source') { return isset($sources[$id]); }
            return false;
        };
        // une photo où figure aussi une personne cachée (vivante ou confidentielle : reliée, repérée, portrait) ne part pas
        $privateMedia = $hidden && function_exists('echanges_media_touching') ? echanges_media_touching($pdo, $hidden) : [];
        $skippedPrivate = [];
        foreach ($pdo->query('SELECT ml.entity_type,ml.entity_id,ml.media_id,m.* FROM media_links ml JOIN media m ON m.id=ml.media_id ORDER BY ml.position,ml.id') as $m) {
            if ($secret((string) $m['entity_type'], (int) $m['entity_id']) || !$exported((string) $m['entity_type'], (int) $m['entity_id'])) { continue; }
            if (isset($privateMedia[(int) $m['media_id']])) { $skippedPrivate[(int) $m['media_id']] = true; continue; }
            $mediaByTarget[$m['entity_type'] . ':' . (int) $m['entity_id']][] = (int) $m['media_id'];
            $media[(int) $m['media_id']] = $m;
        }
        $lose('media_private', count($skippedPrivate));
        // médias rattachés à rien qu'un GEDCOM connaisse (un lieu, une enquête…) ou à rien du tout
        foreach ($pdo->query("SELECT m.id, COALESCE(NULLIF(m.title,''), m.document_title, m.filename) AS t FROM media m WHERE NOT EXISTS(SELECT 1 FROM media_links ml WHERE ml.media_id=m.id AND ml.entity_type IN ('person','family','event','source')) ORDER BY m.id") as $mu) { $lose('media_unlinked', 1, (string) $mu['t']); }
    }
    $variants = [];
    foreach ($pdo->query("SELECT * FROM name_variants WHERE COALESCE(type,'')<>'misread' ORDER BY person_id,position,id") as $v) { $variants[(int) $v['person_id']][] = $v; }
    $lose('misread', (int) $pdo->query("SELECT count(*) FROM name_variants WHERE type='misread'")->fetchColumn()); // 🧾 une mauvaise lecture n'est pas un nom : elle sert à chercher dans LCNDA
    // 👥 témoins, parrains, marraines d'un événement (event_witnesses) : ASSO sous l'événement, seulement vers une fiche écrite
    $witnesses = [];
    try {
        foreach ($pdo->query('SELECT event_id,person_id,note,signed FROM event_witnesses ORDER BY event_id,position,id') as $w) {
            $eid = (int) $w['event_id']; $wpid = (int) $w['person_id'];
            if (isset($hiddenEvent[$eid])) { continue; }
            if (!isset($visible[$wpid]) || isset($hidden[$wpid])) { $lose('witness_hidden', 1, (string) $w['note']); continue; }
            $witnesses[$eid][] = $w;
        }
    } catch (Throwable) {}
    // 👥 événements partagés (lib/evenements_partages.php) et 🏠 recensements du foyer : une copie par participant visible,
    // marquée « _SHARED E<n> » / « _SHARED C<n> » pour être regroupée au retour dans LCNDA
    if (!function_exists('evp_gedcom_export_data')) { require_once __DIR__ . '/evenements_partages.php'; }
    [$sharedOf, $sharedMark, $censusOf] = evp_gedcom_export_data($pdo, $visible, $hidden, $hiddenEvent);

    $writeNotes = static function (int $level, string $target) use ($notesByTarget, $text, $line, &$tally): void {
        foreach ($notesByTarget[$target] ?? [] as $n) {
            $text($level, 'NOTE', $n['body']);
            if ($n['title'] !== '') { $line($level + 1, '_TITL', $n['title']); }
            if (preg_match('/^(person|family|event):/', $target)) { $tally['notes']++; }
        }
    };
    // Étiquettes (balise propre à LCNDA, relue à l'import) : « 1 _LABEL Poilu » + « 2 _COLR #cc0000 »
    $labelsByTarget = [];
    $lose('labels_other', (int) $pdo->query("SELECT count(*) FROM label_links WHERE entity_type NOT IN ('person','family','event')")->fetchColumn());
    foreach ($pdo->query("SELECT ll.entity_type,ll.entity_id,l.name,l.color FROM label_links ll JOIN labels l ON l.id=ll.label_id WHERE ll.entity_type IN ('person','family','event') ORDER BY l.name,l.id") as $l) {
        if (!$secret((string) $l['entity_type'], (int) $l['entity_id'])) { $labelsByTarget[$l['entity_type'] . ':' . (int) $l['entity_id']][] = $l; }
    }
    $writeLabels = static function (int $level, string $target) use ($labelsByTarget, $line): void {
        foreach ($labelsByTarget[$target] ?? [] as $l) {
            $line($level, '_LABEL', (string) $l['name']);
            if (trim((string) ($l['color'] ?? '')) !== '') { $line($level + 1, '_COLR', (string) $l['color']); }
        }
    };
    $writeCitations = static function (int $level, string $target) use ($citations, $line, $text, $lcnda, &$tally): void {
        foreach ($citations[$target] ?? [] as $c) {
            $line($level, 'SOUR', '@S' . (int) $c['source_record_id'] . '@');
            $tally['citations']++;
            if (trim((string) ($c['page'] ?? '')) !== '') { $line($level + 1, 'PAGE', (string) $c['page']); }
            if (trim((string) ($c['quality'] ?? '')) !== '') {
                $q = (string) $c['quality'];
                if (preg_match('/^[0-3]$/', $q)) { $line($level + 1, 'QUAY', $q); } else { $line($level + 1, '_QUAL', $q); }
            }
            if (trim((string) ($c['note'] ?? '')) !== '') { $text($level + 1, 'NOTE', (string) $c['note']); }
            // la citation détaillée (acte, cote, folio… : citation_json) : pour le retour dans LCNDA
            $cj = trim((string) ($c['citation_json'] ?? ''));
            if ((str_contains($cj, '"media_id"') || str_contains($cj, '"doc_page"')) && is_array($cjd = json_decode($cj, true))) { // 🖼 l'image de l'acte, 📄 la page du document lu : des numéros de cette base seulement, ils ne partent pas
                unset($cjd['media_id'], $cjd['doc_page']); $cj = $cjd ? (string) json_encode($cjd, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : ''; $c['citation_json'] = $cj;
            }
            if ($cj !== '' && $cj !== '{}' && $cj !== '[]') { $lcnda($level + 1, $c, ['citation_json']); }
        }
    };
    $writeMedia = static function (int $level, string $target, int $portrait = 0) use ($mediaByTarget, $line, $geneanet, $ancestry, $media, &$tally): void {
        if ($ancestry) { return; }
        foreach (array_unique($mediaByTarget[$target] ?? []) as $id) {
            if (!$geneanet) {
                $line($level, 'OBJE', '@M' . $id . '@');
                if ($portrait === $id) { $line($level + 1, '_PRIM', 'Y'); } // photo principale de la fiche (comme Family Tree Maker, MyHeritage)
                continue;
            }
            // Geneanet ne reçoit pas les fichiers : seulement les médias qui ont une adresse en ligne, en lien
            $m = $media[$id] ?? []; $url = trim((string) ($m['document_url'] ?? ''));
            if (!preg_match('#^https?://\S+$#i', $url)) { $url = trim((string) ($m['filename'] ?? '')); }
            if (!preg_match('#^https?://\S+$#i', $url)) { continue; }
            $line($level, 'OBJE');
            $line($level + 1, 'FILE', $url);
            if (!isset($tally['urls'][$url])) { $tally['urls'][$url] = true; $tally['media']++; } // un lien en ligne : un seul média, même cité deux fois
            $ext = strtolower(pathinfo((string) parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION));
            $line($level + 2, 'FORM', preg_match('/^(jpe?g|png|gif|pdf|tiff?|bmp)$/', $ext) ? $ext : 'url');
            $line($level + 2, 'TITL', (string) ($m['title'] ?: ($m['document_title'] ?: 'Document')));
        }
    };
    // 👥 rôle d'un témoin (texte libre de LCNDA) → énumération ROLE de GEDCOM 7 ; le texte lui-même suit dans PHRASE
    $role7 = static function (string $role): string {
        $r = gedcom_fold($role);
        return match (true) {
            $r === '' || (bool) preg_match('/^(temoin|witness)/', $r) => 'WITN',
            (bool) preg_match('/parrain|marraine|godp|godfather|godmother/', $r) => 'GODP',
            (bool) preg_match('/officiant|cure|pretre|pasteur|rabbin|celebrant|clerg|vicaire|abbe/', $r) => 'OFFICIATOR',
            (bool) preg_match('/^ami/', $r) => 'FRIEND',
            (bool) preg_match('/^voisin/', $r) => 'NGHBR',
            default => 'OTHER',
        };
    };
    $placeSeen = []; $placeCens = []; // $placeCens : un lieu écrit seulement par un recensement (compté une fois, sans sa fiche)
    // 🪆 lieux emboîtés (lib/lieux_emboites.php) : un lieu-dit écrit seul, dans une commune à la date de l'événement → PLAC complet
    if (!function_exists('lemb_export_index') && is_file(__DIR__ . '/lieux_emboites.php')) { require_once __DIR__ . '/lieux_emboites.php'; }
    $embIx = function_exists('lemb_export_index') ? lemb_export_index($pdo) : null;
    $writeEvent = static function (array $e, string $scope) use ($line, $text, $writeDate, $writeNotes, $writeCitations, $writeMedia, $writeLabels, $includeNotes, $version, $geneanet, $ancestry, $share, $witnesses, $role7, $lcnda, $lose, &$tally, &$placeSeen, &$placeCens, $pdo, &$embIx): void {
        $tag = strtoupper(trim((string) ($e['gedcom_tag'] ?? '')));
        $standard = $scope === 'person' ? array_merge(GEDCOM_PERSON_EVENT_TAGS, GEDCOM_PERSON_ATTRIBUTE_TAGS) : GEDCOM_FAMILY_EVENT_TAGS;
        $isAttribute = in_array($tag, GEDCOM_PERSON_ATTRIBUTE_TAGS, true);
        $title = trim((string) ($e['title'] ?? ''));
        $tally['events']++;
        if (!in_array($tag, $standard, true)) {
            // Type sans balise standard (Reconnaissance, Mariage religieux, DEED…) : EVEN + TYPE, relu tel quel à l'import.
            $line(1, 'EVEN', $title);
            $line(2, 'TYPE', (string) ($e['type_label'] ?: 'Événement'));
        } else {
            $line(1, $tag, $isAttribute ? $title : '');
            if (!$isAttribute && $title !== '') { $line(2, '_TITL', $title); }
            if (in_array($tag, ['FACT', 'IDNO'], true)) { $line(2, 'TYPE', (string) ($e['type_label'] ?: 'Fait')); } // TYPE obligatoire
            // 👶 enfant sans vie (DEAT) et 💧 ondoiement (CHR) : la balise standard, que tous les logiciels lisent, et le TYPE qui précise (lib/saisie_manques.php)
            elseif (in_array($tag, ['DEAT', 'CHR', 'BAPM', 'BIRT'], true) && function_exists('manq_kind_of') && manq_kind_of((string) ($e['type_label'] ?? '')) !== '') { $line(2, 'TYPE', (string) $e['type_label']); }
        }
        $calendar = (string) ($e['date_calendar'] ?? 'gregorian');
        $date = trim((string) ($e['date_text'] ?? '')) !== '' ? gedcom_date_out((string) $e['date_text'], $calendar, $version) : (string) ($e['year'] ?? '');
        if ($date !== '') {
            $writeDate(2, 'DATE', $date, (string) ($e['event_time'] ?? ''));
            // calendrier sans escape GEDCOM (musulman, juif…) : gardé pour le retour dans LCNDA
            if (!in_array($calendar, ['', 'gregorian', 'julian', 'republican'], true)) { $line(3, '_CAL', $calendar); $lose('calendar_ext', 1, (string) $e['date_text']); }
        }
        $parts = gedcom_place_parts($e);
        if ($embIx && ($embParts = lemb_gedcom_parts($pdo, $embIx, $e))) { $parts = $embParts; }
        $plac = $ancestry ? echanges_ancestry_place($parts) : ($geneanet ? echanges_geneanet_place($parts, $e) : gedcom_place_value($parts));
        if ($plac !== '') {
            $line(2, 'PLAC', $plac);
            if (($e['latitude'] ?? null) !== null && ($e['longitude'] ?? null) !== null && $e['latitude'] !== '' && $e['longitude'] !== '') {
                $lat = (float) $e['latitude']; $lon = (float) $e['longitude'];
                $line(3, 'MAP');
                $line(4, 'LATI', ($lat < 0 ? 'S' : 'N') . rtrim(rtrim(number_format(abs($lat), 6, '.', ''), '0'), '.'));
                $line(4, 'LONG', ($lon < 0 ? 'W' : 'E') . rtrim(rtrim(number_format(abs($lon), 6, '.', ''), '0'), '.'));
            }
            // la fiche du lieu (autres noms, description, code GeoNames…) : une seule fois, à sa première apparition
            $pkey = gedcom_fold($plac);
            if (!isset($placeSeen[$pkey])) {
                $placeSeen[$pkey] = true;
                if (!isset($placeCens[$pkey])) { $tally['places']++; }
                if (trim((string) ($e['place_alternate_names'] ?? '')) !== '') { $line(3, '_ALTN', (string) $e['place_alternate_names']); }
                if ($includeNotes && trim((string) ($e['place_description'] ?? '')) !== '') { $text(3, 'NOTE', (string) $e['place_description']); }
                $lcnda(3, $e, GEDCOM_LCNDA_PLACE_FIELDS);
            }
        }
        if (trim((string) ($e['address'] ?? '')) !== '') { $line(2, 'ADDR', (string) $e['address']); }
        if (trim((string) ($e['agency'] ?? '')) !== '') { $line(2, 'AGNC', (string) $e['agency']); }
        if (trim((string) ($e['cause'] ?? '')) !== '') { $line(2, 'CAUS', (string) $e['cause']); }
        // 🔒 événement confidentiel : RESN (seulement hors partage ; « pour partager », il n'est pas écrit du tout)
        if (!$share && (int) ($e['is_private'] ?? 0) === 1) { $line(2, 'RESN', $version === '7' ? 'CONFIDENTIAL' : 'confidential'); }
        if ($includeNotes && trim((string) ($e['description'] ?? '')) !== '') { $text(2, 'NOTE', (string) $e['description']); $tally['notes']++; }
        $writeNotes(2, 'event:' . (int) $e['id']);
        $writeCitations(2, 'event:' . (int) $e['id']);
        $writeMedia(2, 'event:' . (int) $e['id']);
        // 👥 témoins, parrain, marraine… : « 2 ASSO @I…@ » + RELA (5.5.1) ou ROLE + PHRASE (7) ; signature : « _SIGN Y »
        foreach ($witnesses[(int) $e['id']] ?? [] as $w) {
            $role = trim((string) ($w['note'] ?? ''));
            $line(2, 'ASSO', '@I' . (int) $w['person_id'] . '@');
            if ($version === '7') { $line(3, 'ROLE', $role7($role)); if ($role !== '') { $line(4, 'PHRASE', $role); } }
            else { $line(3, 'RELA', $role !== '' ? $role : 'Témoin'); }
            if ((int) ($w['signed'] ?? 0) === 1) { $line(3, '_SIGN', 'Y'); }
            $tally['associations']++;
        }
        $writeLabels(2, 'event:' . (int) $e['id']);
        if (!$includeNotes) { $e['research_note'] = ''; }
        $lcnda(2, $e, GEDCOM_LCNDA_EVENT_FIELDS);
    };

    $line(0, 'HEAD');
    $line(1, 'SOUR', 'LCNDA');
    $line(2, 'NAME', 'Le Carnet numérique des ancêtres');
    $line(1, 'GEDC');
    $line(2, 'VERS', $version === '7' ? '7.0' : '5.5.1');
    if ($version !== '7') { $line(2, 'FORM', 'LINEAGE-LINKED'); $line(1, 'CHAR', 'UTF-8'); }
    $line(1, 'LANG', $version === '7' ? 'fr' : 'French');
    $line(1, 'DATE', strtoupper(date_ici('j M Y')));
    $line(1, 'PLAC');
    $line(2, 'FORM', $ancestry ? 'City, County, State, Country' : ($geneanet ? 'Town, Area code, County, Region, Country' : GEDCOM_PLACE_FORM));
    if ($version !== '7') { $line(1, 'SUBM', '@U1@'); } // obligatoire en 5.5.1 (l'enregistrement est écrit à la fin)
    // balises propres à LCNDA, déclarées en GEDCOM 7 (HEAD.SCHMA), comme la norme le demande
    if ($version === '7') {
        $line(1, 'SCHMA');
        foreach (GEDCOM_LCNDA_TAGS as $t) { $line(2, 'TAG', $t . ' https://github.com/victorbaissait/lcnda#gedcom-' . strtolower(substr($t, 1))); }
        // 🔁 les balises « _XXX » d'un autre logiciel rendues telles quelles : déclarées aussi (leur sens reste celui de ce logiciel)
        if ($raw) {
            $rawTags = [];
            foreach (['person', 'family', 'source'] as $k) { foreach ($raw[$k] as $ls) { foreach ($ls as $l) { preg_match_all('/^\d+ (?:@[^@]+@ )?(_[A-Za-z0-9_]+)/m', $l, $mm); foreach ($mm[1] as $t) { $rawTags[strtoupper($t)] = true; } } } }
            foreach ($raw['record'] as $l) { preg_match_all('/^\d+ (?:@[^@]+@ )?(_[A-Za-z0-9_]+)/m', $l, $mm); foreach ($mm[1] as $t) { $rawTags[strtoupper($t)] = true; } }
            foreach (array_keys($rawTags) as $t) { if (!in_array($t, GEDCOM_LCNDA_TAGS, true)) { $line(2, 'TAG', $t . ' https://github.com/victorbaissait/lcnda#gedcom-autre-logiciel-' . strtolower(substr($t, 1))); } }
        }
    }
    // la personne de départ (Sosa 1) : « 1 _ROOT @I…@ », comme Family Historian ; relue à l'import (aller-retour)
    $rootId = (int) $pdo->query('SELECT id FROM persons ORDER BY is_start DESC, id LIMIT 1')->fetchColumn();
    if ($rootId && isset($visible[$rootId])) { $line(1, '_ROOT', '@I' . $rootId . '@'); }
    $healthRows = ($sink === null || !empty($sink['report'])) && !$geneanet && export_option_enabled('health', false) && function_exists('sante_gedcom_rows') ? sante_gedcom_rows($pdo) : []; // 🩺 jamais sans la case
    // identifiant stable (UID en GEDCOM 7, _UID en 5.5.1) et date de dernière modification (CHAN)
    $writeUid = static function (int $level, $uid) use ($line, $version): void {
        $uid = trim((string) $uid);
        if ($uid !== '' && preg_match('/^[\w{}\-.:]{4,80}$/', $uid)) { $line($level, $version === '7' ? 'UID' : '_UID', $uid); }
    };
    $writeChan = static function (int $level, $stamp) use ($line): void {
        if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/', trim((string) $stamp), $m) || (int) $m[2] < 1 || (int) $m[2] > 12) { return; }
        $line($level, 'CHAN');
        $line($level + 1, 'DATE', (int) $m[3] . ' ' . GEDCOM_MONTHS[(int) $m[2] - 1] . ' ' . $m[1]);
        $line($level + 2, 'TIME', $m[4] . ':' . $m[5] . ':' . $m[6]);
    };
    unset($eventPerson, $eventFamily, $exported);
    // 🔁 un renvoi d'une structure gardée : vers ce qui est dans le fichier, sinon null (la ligne est retirée)
    $rawFam = null;
    $rawOk = static function (string $k, int $id) use (&$rawFam, $visible, $hidden, $hiddenFamily, $families, $childrenByFamily, $sources, $media, $raw, $geneanet): ?string {
        if ($k === 'I') { return isset($visible[$id]) && !isset($hidden[$id]) ? '@I' . $id . '@' : null; }
        if ($k === 'F') {
            if ($rawFam === null) { $rawFam = []; foreach ($families as $f) { $fi = (int) $f['id']; foreach ([(int) ($f['partner1_id'] ?? 0), (int) ($f['partner2_id'] ?? 0), ...array_keys($childrenByFamily[$fi] ?? [])] as $x) { if (isset($visible[$x])) { $rawFam[$fi] = true; break; } } } }
            return isset($rawFam[$id]) && !isset($hiddenFamily[$id]) ? '@F' . $id . '@' : null;
        }
        if ($k === 'S') { return isset($sources[$id]) ? '@S' . $id . '@' : null; }
        if ($k === 'M') { return !$geneanet && isset($media[$id]) ? '@M' . $id . '@' : null; }
        if ($k === 'R') { return isset($raw['record'][$id]) ? '@X' . $id . '@' : null; }
        return null;
    };
    $eventsByPerson = []; $chunkEnd = -1;
    foreach ($persons as $pi => $p) {
        $pid = (int) $p['id'];
        if ($pi > $chunkEnd) { // les événements (et les fiches entières) des 2 000 fiches suivantes
            $chunkIds = array_map(static fn($x) => (int) $x['id'], array_slice($persons, $pi, 2000));
            $chunkEnd = $pi + count($chunkIds) - 1;
            $eventsByPerson = $eventsOf('person', array_values(array_filter($chunkIds, static fn($x) => !isset($hidden[$x]))));
            $fullRows = [];
            if ($chunked) { foreach (person_select_rows($pdo, $chunkIds) as $fr) { $fullRows[(int) $fr['id']] = $fr; } }
        }
        if ($chunked) { $p = $fullRows[$pid] ?? $p; }
        $line(0, '@I' . $pid . '@', 'INDI');
        $tally['persons']++;
        if (isset($hidden[$pid])) {
            $tally['persons_masked']++;
            $lose($hidden[$pid] === 'private' ? 'masked_private' : 'masked_living');
            $line(1, 'NAME', $hidden[$pid] === 'private' ? 'Fiche /confidentielle/' : 'Personne /vivante/');
            $line(1, 'SEX', match ($p['gender'] ?? 'unknown') { 'male' => 'M', 'female' => 'F', default => 'U' });
            foreach (array_keys($famcByChild[$pid] ?? []) as $famId) { $line(1, 'FAMC', '@F' . $famId . '@'); }
            foreach (array_keys($famsBySpouse[$pid] ?? []) as $famId) { $line(1, 'FAMS', '@F' . $famId . '@'); }
            continue;
        }
        $writeName = static function (array $n, ?string $type, ?string $lcndaType) use ($line, $version): void {
            $given = trim(implode(' ', array_filter([trim((string) ($n['first_name'] ?? '')), trim((string) ($n['middle_name'] ?? ''))])));
            $surname = trim((string) ($n['last_name'] ?? ''));
            // une particule (« de », « d’ », « van der »…) va avec le nom (SPFX), un titre (« Dr ») devant le prénom (NPFX)
            $pre = trim((string) ($n['prefix'] ?? ''));
            $spfx = $pre !== '' && $surname !== '' && name_prefix_is_particle($pre) ? $pre : '';
            $fullSurname = $spfx !== '' ? (preg_match("/['’]$/u", $spfx) ? $spfx . $surname : $spfx . ' ' . $surname) : $surname;
            $line(1, 'NAME', trim($given . ' /' . $fullSurname . '/ ' . trim((string) ($n['suffix'] ?? ''))));
            if ($type !== null) { $line(2, 'TYPE', $version === '7' ? strtoupper($type) : $type); } // GEDCOM 7 : AKA, MARRIED
            if ($lcndaType !== null) { $line(2, '_TYPE', $lcndaType); }
            if ($pre !== '' && $spfx === '') { $line(2, 'NPFX', $pre); }
            if ($given !== '') { $line(2, 'GIVN', $given); }
            if (trim((string) ($n['middle_name'] ?? '')) !== '') { $line(2, '_MIDN', trim((string) $n['middle_name'])); }
            if ($spfx !== '') { $line(2, 'SPFX', $spfx); }
            if ($surname !== '') { $line(2, 'SURN', $surname); }
            if (trim((string) ($n['suffix'] ?? '')) !== '') { $line(2, 'NSFX', (string) $n['suffix']); }
        };
        $writeName($p, null, null);
        foreach ($variants[$pid] ?? [] as $v) {
            if (($v['type'] ?? '') === 'nickname' && trim((string) $v['first_name']) !== '') { $line(2, 'NICK', trim((string) $v['first_name'])); $tally['name_variants']++; }
        }
        foreach ($variants[$pid] ?? [] as $v) {
            if (($v['type'] ?? '') === 'nickname') { continue; }
            $writeName($v, ($v['type'] ?? '') === 'historical' ? 'married' : 'aka', (string) ($v['type'] ?? 'variant'));
            $tally['name_variants']++;
            if (trim((string) ($v['date_text'] ?? '')) !== '') { $line(2, '_DATE', gedcom_date_from_text((string) $v['date_text'])); }
            if (trim((string) ($v['source_note'] ?? '')) !== '') { $line(2, 'NOTE', (string) $v['source_note']); }
            $lcnda(2, $v, GEDCOM_LCNDA_VARIANT_FIELDS);
        }
        $line(1, 'SEX', match ($p['gender'] ?? 'unknown') { 'male' => 'M', 'female' => 'F', default => 'U' });
        // 🔒 fiche confidentielle (hors partage : « pour partager », elle est déjà anonyme) : RESN, relu à l'import
        if ((int) ($p['is_private'] ?? 0) === 1) { $line(1, 'RESN', $version === '7' ? 'CONFIDENTIAL' : 'confidential'); }
        if (trim((string) ($p['reference_number'] ?? '')) !== '') { $line(1, 'REFN', (string) $p['reference_number']); }
        $writeUid(1, $p['uid'] ?? '');
        // identifiant FamilySearch : EXID en GEDCOM 7, _FSFTID (balise de FamilySearch) en 5.5.1
        if (preg_match('/^[A-Z0-9]{4}-[A-Z0-9]{3,4}$/', trim((string) ($p['familysearch_id'] ?? '')))) {
            if ($version === '7') { $line(1, 'EXID', trim((string) $p['familysearch_id'])); $line(2, 'TYPE', 'https://www.familysearch.org/tree/person/'); }
            else { $line(1, '_FSFTID', trim((string) $p['familysearch_id'])); }
        }
        if (preg_match('/^Q\d{1,12}$/', trim((string) ($p['wikidata_id'] ?? '')))) { // identifiant Wikidata : EXID en GEDCOM 7, _WIKIDATA en 5.5.1
            if ($version === '7') { $line(1, 'EXID', trim((string) $p['wikidata_id'])); $line(2, 'TYPE', 'http://www.wikidata.org/entity/'); }
            else { $line(1, '_WIKIDATA', trim((string) $p['wikidata_id'])); }
        }
        if (($p['kind'] ?? 'human') === 'animal') { // fiche d'animal (balises LCNDA, relues à l'import) : l'espèce, la race, la puce… dans _PET
            $line(1, '_KIND', 'animal');
            try { $petStmt ??= $pdo->prepare('SELECT data_json FROM pets WHERE person_id=? ORDER BY id LIMIT 1'); $petStmt->execute([$pid]); $pj = (string) $petStmt->fetchColumn(); $petStmt->closeCursor(); }
            catch (Throwable) { $pj = ''; }
            if ($pj !== '' && $pj !== '{}' && is_array(json_decode($pj, true))) { $text(2, '_PET', $pj); }
        }
        $hasOccu = false;
        foreach ($eventsByPerson[$pid] ?? [] as $e) { if (($e['gedcom_tag'] ?? '') === 'OCCU') { $hasOccu = true; } }
        if (!$hasOccu && trim((string) ($p['occupation'] ?? '')) !== '') { $line(1, 'OCCU', (string) $p['occupation']); $tally['events']++; }
        if (trim((string) ($p['nationality'] ?? '')) !== '') { $line(1, 'NATI', (string) $p['nationality']); }
        if (trim((string) ($p['physical_description'] ?? '')) !== '') { $line(1, 'DSCR', (string) $p['physical_description']); }
        foreach ($eventsByPerson[$pid] ?? [] as $e) {
            $writeEvent($e, 'person');
            if (isset($sharedMark[(int) $e['id']])) { $line(2, '_SHARED', 'E' . (int) $e['id']); $line(3, '_LCNDA', '{"role":"principal"}', true); }
        }
        $avant = $tally;
        // 👥 les événements partagés où cette fiche est participante : la même description, les mêmes sources (même SOUR)
        if (!empty($sharedOf[$pid])) {
            $roleOf = []; foreach ($sharedOf[$pid] as [$seid, $srole, $slabel]) { $roleOf[$seid] = [$srole, $slabel]; }
            foreach ($pdo->query($eventSql . ' WHERE e.id IN (' . implode(',', array_keys($roleOf)) . ") ORDER BY COALESCE(e.sort_date,''),COALESCE(e.year,9999),e.id") as $se) {
                [$srole, $slabel] = $roleOf[(int) $se['id']];
                $label = $slabel !== '' ? $slabel : evp_role_label($srole, (string) ($p['gender'] ?? ''));
                $writeEvent($se, 'person');
                if ($label !== '') { $text(2, 'NOTE', 'Rôle : ' . $label); $tally['notes']++; }
                $line(2, '_SHARED', 'E' . (int) $se['id']);
                $line(3, '_LCNDA', (string) json_encode(['role' => $srole, 'role_label' => $slabel], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), true);
            }
        }
        // 🏠 recensements : un CENS par membre du foyer, tous cités par la même source (SOUR)
        foreach ($censusOf[$pid] ?? [] as $cm) {
            $line(1, 'CENS');
            $tally['events']++;
            $cdate = trim((string) ($cm['date_text'] ?? '')) !== '' ? gedcom_date_out((string) $cm['date_text'], 'gregorian', $version) : (string) $cm['year'];
            if ($cdate !== '') { $writeDate(2, 'DATE', $cdate); }
            $cparts = gedcom_place_parts($cm);
            $cplac = $ancestry ? echanges_ancestry_place($cparts) : ($geneanet ? echanges_geneanet_place($cparts, $cm) : gedcom_place_value($cparts));
            if ($cplac !== '') {
                $line(2, 'PLAC', $cplac); $ckey = gedcom_fold($cplac);
                if (!isset($placeSeen[$ckey]) && !isset($placeCens[$ckey])) { $placeCens[$ckey] = true; $tally['places']++; }
            }
            if (trim((string) ($cm['address'] ?? '')) !== '') { $line(2, 'ADDR', (string) $cm['address']); }
            if (preg_match('/^\s*(\d{1,3})\s*(ans?|years?|y)?\s*$/iu', (string) ($cm['age_text'] ?? ''), $am)) { $line(2, 'AGE', (int) $am[1] . 'y'); }
            $cnote = [];
            $crole = (string) ($cm['role'] ?? '');
            $crl = $crole !== '' && $crole !== 'other' ? evp_role_label($crole, (string) ($p['gender'] ?? '')) : trim((string) ($cm['household_position'] ?? ''));
            if ($crl !== '') { $cnote[] = 'Rôle : ' . $crl; }
            if (($cm['head_name'] ?? '') !== '') { $cnote[] = 'Chef de ménage : ' . $cm['head_name']; }
            if (trim((string) ($cm['occupation'] ?? '')) !== '') { $cnote[] = 'Profession : ' . trim((string) $cm['occupation']); }
            if ($cnote) { $text(2, 'NOTE', implode("\n", $cnote)); $tally['notes']++; }
            $c0 = $tally['citations'];
            $writeCitations(2, 'census:' . (int) $cm['census_id']);
            if (!isset($censVu[(int) $cm['census_id']])) { $censVu[(int) $cm['census_id']] = true; $avant['citations'] += $tally['citations'] - $c0; } // (la citation du foyer est déjà comptée une fois)
            $line(2, '_SHARED', 'C' . (int) $cm['census_id']);
            $cj = array_filter(array_intersect_key($cm, array_flip(['year', 'date_text', 'status', 'is_special', 'age_text', 'birth_place', 'occupation', 'employer', 'nationality', 'household_position', 'personal_status', 'role', 'is_primary'])), static fn($v) => $v !== null && $v !== '' && $v !== 0 && $v !== '0');
            if ($includeNotes && trim((string) ($cm['notes'] ?? '')) !== '') { $cj['notes'] = (string) $cm['notes']; }
            if (!empty($cm['others'])) { $cj['others'] = $cm['others']; }
            $line(3, '_LCNDA', (string) json_encode($cj, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), true);
        }
        // 🩺 santé de la famille (lib/sante.php) : privée, seulement avec la case « Inclure la santé de la famille » cochée au moment de l'export
        foreach ($healthRows[$pid] ?? [] as $h) {
            $line(1, 'EVEN', (string) $h['label']);
            $tally['events']++;
            $line(2, 'TYPE', match ($h['kind']) { 'handicap' => 'Handicap', 'deces' => 'Cause de décès', 'epidemie' => 'Épidémie traversée', 'autre' => 'Santé', default => 'Maladie' });
            if (trim((string) $h['date_text']) !== '') { $writeDate(2, 'DATE', gedcom_date_out((string) $h['date_text'], 'gregorian', $version)); }
            if (trim((string) $h['note']) !== '' || $h['to_check']) { $text(2, 'NOTE', trim(($h['to_check'] ? '(à vérifier) ' : '') . (string) $h['note'])); $tally['notes']++; }
        }
        if ($tally !== $avant) { foreach ($tally as $k => $n) { $ailleurs[$k] = ($ailleurs[$k] ?? 0) + $n - ($avant[$k] ?? 0); } }
        foreach ($famcByChild[$pid] ?? [] as $famId => $c) {
            $line(1, 'FAMC', '@F' . $famId . '@');
            $r1 = (string) ($c['relation_to_partner1'] ?? 'biological'); $r2 = (string) ($c['relation_to_partner2'] ?? 'biological');
            if ($r1 === $r2 && in_array($r1, ['adopted', 'foster'], true)) { $line(2, 'PEDI', $version === '7' ? strtoupper($r1) : $r1); } // GEDCOM 7 : ADOPTED, FOSTER
        }
        foreach (array_keys($famsBySpouse[$pid] ?? []) as $famId) { $line(1, 'FAMS', '@F' . $famId . '@'); }
        // 🤝 relations hors famille : 5.5.1 ASSO + RELA ; 7 ASSO + ROLE (+ PHRASE), un nom sans fiche = ASSO @VOID@ + PHRASE (5.5.1 : une note)
        foreach ($relationsByPerson[$pid] ?? [] as $rl) {
            $relLabel = rs_label((string) $rl['rel_type'], $rl['other_id'] !== null ? (string) ($genderById[(int) $rl['other_id']] ?? '') : '', (string) $rl['rel_label']) . ((string) $rl['rel_type'] === 'parrain' ? ' (hors acte)' : ''); // « hors acte » : relu comme relation, pas comme témoin du baptême
            $relNote = rs_gedcom_note($rl, trim((string) ($rl['place_name'] ?? '')));
            if ($rl['other_id'] === null) {
                // GEDCOM 5.5.1 n'a pas d'ASSO vers « personne » (@VOID@) : la relation devient une note de la fiche
                if ($version !== '7') { $lose('relation_note551', 1, trim((string) $rl['other_name'])); if ($includeNotes) { $text(1, 'NOTE', 'Réseau — ' . $relLabel . ' : ' . trim((string) $rl['other_name']) . ($relNote !== '' ? "\n" . $relNote : '')); $tally['notes']++; $ailleurs['notes'] = ($ailleurs['notes'] ?? 0) + 1; } continue; }
                $line(1, 'ASSO', '@VOID@'); $line(2, 'PHRASE', trim((string) $rl['other_name']));
            } else { $line(1, 'ASSO', '@I' . (int) $rl['other_id'] . '@'); }
            $tally['associations']++;
            if ($version === '7') {
                $role7 = rs_types()[(string) $rl['rel_type']][4] ?? 'OTHER';
                $line(2, 'ROLE', $role7);
                if ($role7 === 'OTHER') { $line(3, 'PHRASE', $relLabel); }
            } else { $line(2, 'RELA', $relLabel); }
            if ($relNote !== '') { $text(2, 'NOTE', $relNote); }
            $writeCitations(2, 'relation:' . (int) $rl['id']);
        }
        $writeNotes(1, 'person:' . $pid);
        $writeCitations(1, 'person:' . $pid);
        $writeMedia(1, 'person:' . $pid, (int) ($p['portrait_media_id'] ?? 0));
        $writeLabels(1, 'person:' . $pid);
        // ce que la norme n'a pas (statut vivant/décédé, taille, yeux, « Mort pour la France »…) : _LCNDA, relu par LCNDA
        $lcnda(1, $p, GEDCOM_LCNDA_PERSON_FIELDS);
        foreach ($raw['person'][$pid] ?? [] as $rl) { gedraw_write($out, 1, $rl, $rawOk, $version); $tally['vendor_raw'] = ($tally['vendor_raw'] ?? 0) + 1; } // 🔁
        $writeChan(1, $p['updated_at'] ?? '');
    }

    $eventsByPerson = []; $eventsByFamily = []; $chunkEnd = -1;
    foreach ($families as $fi => $f) {
        $fid = (int) $f['id'];
        if ($fi > $chunkEnd) { // les événements des 2 000 familles suivantes
            $chunkIds = array_map(static fn($x) => (int) $x['id'], array_slice($families, $fi, 2000));
            $chunkEnd = $fi + count($chunkIds) - 1;
            $eventsByFamily = $eventsOf('family', $chunkIds);
        }
        $people = array_filter([(int) ($f['partner1_id'] ?? 0), (int) ($f['partner2_id'] ?? 0), ...array_keys($childrenByFamily[$fid] ?? [])], static fn($id) => isset($visible[$id]));
        if (!$people) { continue; }
        $line(0, '@F' . $fid . '@', 'FAM');
        $tally['families']++;
        // HUSB = l'homme, WIFE = la femme, quel que soit l'ordre dans la base ; sinon (même sexe, inconnu) l'ordre de la base
        [$husb, $wife] = [(int) ($f['partner1_id'] ?? 0), (int) ($f['partner2_id'] ?? 0)];
        $g1 = $genderById[$husb] ?? 'unknown'; $g2 = $genderById[$wife] ?? 'unknown';
        if (($g1 === 'female' && $g2 !== 'female') || ($g2 === 'male' && $g1 !== 'male')) { [$husb, $wife] = [$wife, $husb]; }
        if ($husb && isset($visible[$husb])) { $line(1, 'HUSB', '@I' . $husb . '@'); }
        if ($wife && isset($visible[$wife])) { $line(1, 'WIFE', '@I' . $wife . '@'); }
        foreach ($childrenByFamily[$fid] ?? [] as $childId => $c) {
            if (!isset($visible[$childId])) { continue; }
            $line(1, 'CHIL', '@I' . $childId . '@');
            $tally['children']++;
            $rel = static fn(string $r): string => match ($r) { 'adopted' => 'Adopted', 'foster' => 'Foster', 'step' => 'Step', default => 'Natural' };
            $r1 = (string) ($c['relation_to_partner1'] ?? 'biological'); $r2 = (string) ($c['relation_to_partner2'] ?? 'biological');
            if ($r1 !== 'biological' || $r2 !== 'biological') { $line(2, '_FREL', $rel($r1)); $line(2, '_MREL', $rel($r2)); }
        }
        foreach ($eventsByFamily[$fid] ?? [] as $e) { $writeEvent($e, 'family'); }
        $writeNotes(1, 'family:' . $fid);
        $writeCitations(1, 'family:' . $fid);
        $writeMedia(1, 'family:' . $fid);
        $writeLabels(1, 'family:' . $fid);
        if (!isset($hiddenFamily[$fid])) { foreach ($raw['family'][$fid] ?? [] as $rl) { gedraw_write($out, 1, $rl, $rawOk, $version); $tally['vendor_raw'] = ($tally['vendor_raw'] ?? 0) + 1; } } // 🔁
        $writeUid(1, $f['uid'] ?? '');
    }

    foreach ($sources as $sid => $s) {
        $line(0, '@S' . $sid . '@', 'SOUR');
        $tally['sources']++;
        $line(1, 'TITL', (string) ($s['title'] ?: 'Source sans titre'));
        if (trim((string) ($s['author'] ?? '')) !== '') { $line(1, 'AUTH', (string) $s['author']); }
        if (trim((string) ($s['publication'] ?? '')) !== '') { $line(1, 'PUBL', (string) $s['publication']); }
        if (trim((string) ($s['text'] ?? '')) !== '') { $text(1, 'TEXT', (string) $s['text']); }
        if (trim((string) ($s['url'] ?? '')) !== '') { $line(1, $version === '7' ? '_WWW' : 'WWW', (string) $s['url']); } // GEDCOM 7 : pas de WWW dans une source
        if (trim((string) ($s['source_type'] ?? '')) !== '') { $line(1, '_TYPE', (string) $s['source_type']); }
        $agency = trim((string) ($s['agency'] ?? ''));
        // dépôt d'archives (REPO) et cote du document (CALN, la norme) ; sans dépôt, la cote reste dans _LCNDA
        if ($agency !== '') {
            $line(1, 'REPO', '@R' . $repos[gedcom_fold($agency)]['id'] . '@');
            if (trim((string) ($s['archive_cote'] ?? '')) !== '') { $line(2, 'CALN', (string) $s['archive_cote']); $s['archive_cote'] = ''; }
        }
        $writeNotes(1, 'source:' . $sid);
        $writeMedia(1, 'source:' . $sid);
        $lcnda(1, $s, GEDCOM_LCNDA_SOURCE_FIELDS);
        foreach ($raw['source'][$sid] ?? [] as $rl) { gedraw_write($out, 1, $rl, $rawOk, $version); $tally['vendor_raw'] = ($tally['vendor_raw'] ?? 0) + 1; } // 🔁
        $writeUid(1, $s['uid'] ?? '');
    }
    foreach ($repos as $r) {
        $line(0, '@R' . $r['id'] . '@', 'REPO');
        $line(1, 'NAME', $sansNoms((string) $r['name'])); // « Papiers de famille chez… » : le nom d'une personne masquée n'y reste pas
        $tally['repositories']++;
    }
    foreach ($geneanet ? [] : $media as $id => $m) {
        $line(0, '@M' . $id . '@', 'OBJE');
        $tally['media']++;
        // FILE (avec FORM) est obligatoire ; TITL va sous FILE (5.5.1 et 7) ; la date du média est une balise de LCNDA
        $file = trim((string) ($m['filename'] ?? '')); $url = trim((string) ($m['document_url'] ?? ''));
        $isUrl = $file === '' && preg_match('#^https?://\S+$#i', $url);
        if ($noms && ($neutre = noms_fichier($file, $noms)) !== null) { $file = $media[$id]['nom_parti'] = $neutre; } // le même nom que dans le paquet (paquet_media_files)
        $line(1, 'FILE', $file !== '' ? ($mediaPrefix !== '' ? $mediaPrefix . rawurlencode(basename($file)) : $file) : ($isUrl ? $url : 'media-sans-fichier'));
        $ext = strtolower(pathinfo($file !== '' ? $file : (string) parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION));
        // GEDCOM 7 : FORM est le type du fichier (« image/jpeg ») ; 5.5.1 : l'extension
        if ($version === '7') { $line(2, 'FORM', $ext !== '' && function_exists('echanges_mime') ? echanges_mime($ext) : ($isUrl ? 'text/html' : 'application/octet-stream')); }
        else { $line(2, 'FORM', $ext !== '' ? $ext : ($isUrl ? 'url' : 'unknown')); }
        // sorte de média : MEDI (7) ou TYPE (5.5.1) sous FORM
        $medi = match ((string) ($m['media_type'] ?? '')) { 'image' => 'PHOTO', 'audio' => 'AUDIO', 'video' => 'VIDEO', default => '' };
        if ($medi !== '') { $line(3, $version === '7' ? 'MEDI' : 'TYPE', $version === '7' ? $medi : strtolower($medi)); }
        $line(2, 'TITL', (string) ($m['title'] ?: ($m['document_title'] ?: 'Média')));
        if (trim((string) ($m['date_text'] ?? '')) !== '') { $line(1, '_DATE', gedcom_date_from_text((string) $m['date_text'])); }
        if ($includeNotes && trim((string) ($m['description'] ?? '')) !== '') { $text(1, 'NOTE', (string) $m['description']); }
        // 📄 un seul texte par document (celui de l'Atelier de transcription) : il part dans le média, lu par les autres logiciels ;
        // « _TYPE transcription » : LCNDA le remet à sa place au retour
        if ($includeTr && trim((string) ($m['transcription'] ?? '')) !== '') { $text(1, 'NOTE', (string) $m['transcription']); $line(2, '_TYPE', 'transcription'); }
        $writeNotes(1, 'media:' . $id);
        $lcnda(1, $m, GEDCOM_LCNDA_MEDIA_FIELDS);
        $writeUid(1, $m['uid'] ?? '');
        // le fichier lui-même : dans un .ged, seulement son nom (le GedZip, lui, le contient) ; absent du dossier des médias : perdu
        if ($file !== '' && !preg_match('#^https?://#i', $file)) {
            if (!is_file(MEDIA_DIR . '/' . basename(str_replace('\\', '/', trim((string) $m['filename']))))) { $lose('media_missing_file', 1, (string) ($m['title'] ?: $file)); }
            elseif ($mediaPrefix === '') { $lose('media_files_outside', 1); }
        }
    }
    foreach ($raw['record'] ?? [] as $rid => $rl) { gedraw_write($out, 0, $rl, $rawOk, $version, '@X' . $rid . '@'); $tally['vendor_raw'] = ($tally['vendor_raw'] ?? 0) + 1; } // 🔁 enregistrements inconnus (« 0 @X1@ _PLAC »)
    foreach ($fileNotes as $i => $n) { $text(0, '@N' . ($i + 1) . '@ ' . ($version === '7' ? 'SNOTE' : 'NOTE'), $n['body']); if ($n['title'] !== '') { $line(1, '_TITL', $n['title']); } } // 📄 notes du fichier entier
    if ($version !== '7') { $line(0, '@U1@', 'SUBM'); $line(1, 'NAME', 'LCNDA'); }
    $line(0, 'TRLR');
    if ($sink !== null) {
        $sink['media'] = $geneanet ? [] : $media; $sink['media_private'] = count($skippedPrivate ?? []); $sink['persons'] = count($persons);
        $sink['tally'] = $tally; $sink['ailleurs'] = $ailleurs; $sink['lost'] = $lost; $sink['version'] = $version; $sink['geneanet'] = $geneanet; $sink['ancestry'] = $ancestry; $sink['share'] = $share;
        return;
    }
    fclose($out);
    exit;
}

// ─── Import ─────────────────────────────────────────────────────────────────────────────────

/** Types d'événements GEDCOM connus en français (complète gedimport_event_labels()). */
function gedcom_extra_event_labels(): array
{
    return ['NATI' => 'Nationalité', 'RELI' => 'Religion', 'TITL' => 'Titre', 'DSCR' => 'Description physique',
        'PROP' => 'Propriété', 'CAST' => 'Rang social', 'FACT' => 'Fait', 'BARM' => 'Bar mitzvah', 'BASM' => 'Bat mitzvah',
        'BLES' => 'Bénédiction', 'CHRA' => 'Baptême d’adulte', 'CONF' => 'Confirmation', 'FCOM' => 'Première communion',
        'ORDN' => 'Ordination', 'PROB' => 'Homologation de testament', 'MARC' => 'Contrat de mariage',
        'MARS' => 'Convention de mariage', 'DIVF' => 'Demande de divorce', 'IDNO' => 'Numéro d’identification',
        '_MILT' => 'Service militaire', '_MDCL' => 'Information médicale', '_DCAUSE' => 'Cause du décès', '_DEG' => 'Diplôme',
        '_ELEC' => 'Élection', '_EMPLOY' => 'Emploi', '_HEIG' => 'Taille', '_WEIG' => 'Poids', '_FUN' => 'Funérailles',
        '_EXCM' => 'Excommunication', '_DNA' => 'Test ADN', '_CIRC' => 'Circoncision', '_MISN' => 'Mission', '_ORDI' => 'Ordination',
        '_DEST' => 'Destination', '_SEPR' => 'Séparation', '_NAMS' => 'Nom (étude)', '_INTE' => 'Inhumation provisoire', '_MILTID' => 'Matricule militaire'];
}

function gedcom_event_type_id(PDO $pdo, array &$cache, string $scope, string $tag, string $typeLabel): int
{
    $tag = strtoupper($tag);
    $label = trim($typeLabel);
    if ($tag === 'EVEN' && $label === '') { $label = 'Autre événement'; }
    $key = $scope . ':' . $tag . ':' . gedcom_fold($label);
    if (isset($cache[$key])) { return $cache[$key]; }
    $id = null;
    if ($label !== '') {
        // EVEN + TYPE (ou balise inconnue avec TYPE) : on cherche d'abord le type par son libellé.
        $stmt = $pdo->prepare('SELECT id FROM event_types WHERE scope=? AND label=? COLLATE NOCASE ORDER BY id LIMIT 1');
        $stmt->execute([$scope, $label]);
        $id = $stmt->fetchColumn() ?: null;
    }
    if (!$id && $tag !== 'EVEN' && $label === '') {
        $stmt = $pdo->prepare('SELECT id FROM event_types WHERE scope=? AND gedcom_tag=? ORDER BY id LIMIT 1');
        $stmt->execute([$scope, $tag]);
        $id = $stmt->fetchColumn() ?: null;
    }
    if (!$id && $tag !== 'EVEN' && $label === '') {
        // Balise absente de la base (ex. BAPM) : reprendre le type qui porte déjà son nom français (« Baptême »)
        $frLabel = (gedimport_event_labels() + gedcom_extra_event_labels())[$tag] ?? '';
        if ($frLabel !== '') {
            $stmt = $pdo->prepare('SELECT id FROM event_types WHERE scope=? AND label=? COLLATE NOCASE ORDER BY id LIMIT 1');
            $stmt->execute([$scope, $frLabel]);
            $id = $stmt->fetchColumn() ?: null;
        }
    }
    if (!$id) {
        $labels = gedimport_event_labels() + gedcom_extra_event_labels();
        $name = $label !== '' ? $label : ($labels[$tag] ?? (ucfirst(strtolower(ltrim($tag, '_'))) ?: 'Événement'));
        $slug = trim(preg_replace('/[^a-z0-9]+/', '-', gedcom_fold($name)) ?: 'evenement', '-') . '-' . bin2hex(random_bytes(3));
        $storedTag = ($label === '' && $tag !== 'EVEN') ? $tag : '';
        $pdo->prepare('INSERT INTO event_types(scope,slug,label,gedcom_tag,icon,color,is_custom,is_active) VALUES(?,?,?,?,?,?,1,1)')
            ->execute([$scope, $slug, $name, $storedTag, 'diamond', '#0066cc']);
        $id = (int) $pdo->lastInsertId();
    }
    $cache[$key] = (int) $id;
    return (int) $id;
}

/**
 * Texte d'un fichier GEDCOM → UTF-8, d'après sa ligne « 1 CHAR » : ANSEL (accents écrits avant la lettre),
 * IBMPC / MSDOS (CP850), MACINTOSH (MacRoman), UTF-16 (CHAR UNICODE) ; sinon, si ce n'est pas de l'UTF-8 valide,
 * Windows-1252. La marque BOM est retirée.
 */
/** L'encodage d'origine d'un GEDCOM (affiché dans l'analyse) */
/** Le codage annoncé par la ligne « 1 CHAR », aussi en retrait ou dans un fichier Mac aux lignes finies par « \r » (Reunion) : ANSEL, DOS, MAC, ou '' pour tout le reste */
function gedcom_declared_charset(string $text): string
{
    $c = preg_match('/(*ANYCRLF)^[ \t]*1[ \t]+CHAR[ \t]+([^\r\n]+)/m', $text, $m) ? str_replace([' ', '-', '_'], '', strtoupper(trim($m[1]))) : '';
    return match (true) {
        $c === 'ANSEL' => 'ANSEL', in_array($c, ['IBMPC', 'MSDOS', 'IBMDOS', 'CP850', 'CP437', 'DOS'], true) => 'DOS',
        in_array($c, ['MACINTOSH', 'MAC', 'MACROMAN'], true) => 'MAC', default => '',
    };
}

/** Un GEDCOM à lire ligne par ligne : fins de ligne « \n », sans le retrait ni les espaces doubles de certains logiciels (permis, l'import les accepte aussi) */
function gedcom_plain_lines(string $text): string
{
    $text = preg_replace('/^[ \t]*(\d+)[ \t]+(?=[@A-Za-z_])/m', '$1 ', str_replace(["\r\n", "\r"], "\n", $text)) ?? $text;
    return preg_replace('/^(\d+ @[^@\n]+@)[ \t]+/m', '$1 ', $text) ?? $text;
}

function gedcom_detect_encoding(string $text): string
{
    if (str_starts_with($text, "\xFF\xFE") || str_starts_with($text, "\xFE\xFF") || (strlen($text) > 3 && ($text[0] === "\0" || $text[1] === "\0"))) { return 'UTF-16'; }
    if (mb_check_encoding($text, 'UTF-8')) { return 'UTF-8'; }
    if (gedcom_utf8_repair($text, $broken) !== null) { return $broken ? GEDCOM_UTF8_DAMAGED : 'UTF-8'; }
    $char = gedcom_declared_charset($text);
    if ($char === 'ANSEL') { return gedcom_ansel_mismatch($text) ? GEDCOM_ANSEL_LATIN1 : 'ANSEL'; }
    if ($char === 'DOS') { return 'MS-DOS (CP850)'; }
    if ($char === 'MAC') { return 'Mac Roman'; }
    return 'Windows-1252';
}

function gedcom_text_to_utf8(string $text): string
{
    if (str_starts_with($text, "\xFF\xFE") || str_starts_with($text, "\xFE\xFF") || (strlen($text) > 3 && ($text[0] === "\0" || $text[1] === "\0"))) {
        $enc = str_starts_with($text, "\xFE\xFF") || $text[0] === "\0" ? 'UTF-16BE' : 'UTF-16LE';
        $text = (string) @mb_convert_encoding(preg_replace('/^(\xFF\xFE|\xFE\xFF)/', '', $text), 'UTF-8', $enc);
    }
    $text = preg_replace('/^\xEF\xBB\xBF/', '', $text) ?? $text;
    if (mb_check_encoding($text, 'UTF-8')) { return $text; }
    if (($fixed = gedcom_utf8_repair($text)) !== null) { return $fixed; }
    $char = gedcom_declared_charset($text);
    if ($char === 'ANSEL' && !gedcom_ansel_mismatch($text)) { return gedcom_ansel_to_utf8($text); }
    if ($char === 'DOS') { $out = @mb_convert_encoding($text, 'UTF-8', 'CP850'); if (is_string($out)) { return $out; } }
    if ($char === 'MAC' && function_exists('iconv')) { $out = @iconv('MACINTOSH', 'UTF-8//TRANSLIT', $text); if (is_string($out) && $out !== '') { return $out; } }
    return (string) @mb_convert_encoding($text, 'UTF-8', 'Windows-1252');
}

/** Un fichier en UTF-8 dont quelques caractères sont abîmés (fichier coupé, octet perdu) : l'encodage dit par l'analyse, et l'avertissement */
const GEDCOM_UTF8_DAMAGED = 'UTF-8 (avec des caractères abîmés)';
const GEDCOM_UTF8_DAMAGED_WARNING = 'Quelques caractères du fichier sont abîmés (fichier coupé, ou mal écrit par le logiciel d’origine) : ils ont été relus au mieux, tout le reste du texte est intact.';

/**
 * Un texte en UTF-8 où quelques octets ne vont pas (fichier coupé au milieu d'un « é », lettre coupée en deux par une ligne CONC,
 * mot collé dans un autre encodage) : ces octets-là sont réparés, les autres accents gardés — sinon tout le fichier serait relu en
 * Windows-1252 (« RenÃ© »). Rend null si le texte n'est pas de l'UTF-8 (plus d'octets faux que de lettres accentuées justes).
 * $broken : le nombre d'octets faux qui restaient après les lettres recollées.
 */
function gedcom_utf8_repair(string $text, ?int &$broken = null): ?string
{
    $broken = 0; $good = 0;
    $utf8 = preg_match('/^\xEF\xBB\xBF|(?:^|[\r\n])[ \t]*1[ \t]+CHAR[ \t]+UTF-?8/', substr($text, 0, 20000)) === 1;
    // lettre coupée par une ligne CONC : ses derniers octets, passés à la ligne suivante, sont ramenés
    $text = preg_replace('/([\xC2-\xDF]|[\xE0-\xEF][\x80-\xBF]?|[\xF0-\xF4][\x80-\xBF]{0,2})(\r\n|\r|\n)([ \t]*\d{1,3}[ \t]+CONC )([\x80-\xBF]{1,3})/', '$1$4$2$3', $text) ?? $text;
    // fichier coupé au milieu de sa dernière lettre : ce début de lettre ne veut rien dire, il est retiré
    if (preg_match('/(?:[\xC2-\xDF]|[\xE0-\xEF][\x80-\xBF]?|[\xF0-\xF4][\x80-\xBF]{0,2})\z/', substr($text, -3), $m)) { $text = substr($text, 0, -strlen($m[0])); $broken++; }
    $out = ''; $n = strlen($text);
    for ($p = 0; $p < $n; $p = $e) {
        $e = min($n, $p + strcspn($text, "\r\n", $p) + 1);
        $line = substr($text, $p, $e - $p);
        if (!mb_check_encoding($line, 'UTF-8')) {
            $line = (string) preg_replace_callback('/[\x00-\x7F]++|((?:[\xC2-\xDF][\x80-\xBF]|\xE0[\xA0-\xBF][\x80-\xBF]|\xED[\x80-\x9F][\x80-\xBF]|[\xE1-\xEC\xEE\xEF][\x80-\xBF]{2}|\xF0[\x90-\xBF][\x80-\xBF]{2}|[\xF1-\xF3][\x80-\xBF]{3}|\xF4[\x80-\x8F][\x80-\xBF]{2}))|([\x80-\xFF])/', static function (array $m) use (&$good, &$broken): string {
                if (isset($m[2])) { $broken++; return (string) mb_convert_encoding($m[2], 'UTF-8', 'Windows-1252'); }
                if (isset($m[1])) { $good++; }
                return $m[0];
            }, $line);
            if ($broken > 200 && $broken > $good * 4) { return null; } // un vrai fichier Windows : inutile de tout lire
        } else { $good += (int) preg_match_all('/[\xC2-\xF4]/', $line); }
        $out .= $line;
    }
    if ($broken > $good || ($broken === $good && !$utf8)) { return null; }
    return mb_check_encoding($out, 'UTF-8') ? $out : mb_scrub($out, 'UTF-8');
}

const GEDCOM_ANSEL_LATIN1 = 'Windows-1252 (le fichier annonce ANSEL, mais ses accents sont en Latin-1)';
/** Le message de l'analyse quand « 1 CHAR ANSEL » est faux (fichier en Latin-1 / Windows-1252) */
const GEDCOM_ANSEL_LATIN1_WARNING = 'Le fichier annonce « CHAR ANSEL », mais ses accents sont écrits en Latin-1 (Windows) : il est lu en Windows-1252, pour garder « René », « Léa », « François »… tels quels.';

/**
 * « 1 CHAR ANSEL » mais ce n'est pas de l'ANSEL valable (souvent du Latin-1 ou du Windows-1252) : en ANSEL, un octet
 * 0xE0–0xFE est un accent posé AVANT une lettre ; un accent suivi d'une espace, d'un chiffre, d'une ponctuation ou de
 * la fin de ligne (« René », « née »), ou un octet qui n'existe pas en ANSEL (0x80–0x9F, 0xC9–0xCC, 0xD0–0xDF, 0xFC, 0xFD, 0xFF),
 * montre que le fichier est en Latin-1. Quelques erreurs dans un vrai ANSEL ne le font pas changer.
 */
function gedcom_ansel_mismatch(string $text): bool
{
    $bad = 0; $good = 0; $n = min(strlen($text), 4_000_000);
    for ($i = 0; $i < $n; $i++) {
        $b = ord($text[$i]); if ($b < 0x80) { continue; }
        if (($b >= 0x80 && $b <= 0x9F && !in_array($b, [0x88, 0x89, 0x8D, 0x8E], true)) || ($b >= 0xC9 && $b <= 0xCC) || ($b >= 0xD0 && $b <= 0xDF) || in_array($b, [0xAF, 0xBB, 0xFC, 0xFD, 0xFF], true)) { $bad++; continue; }
        if ($b >= 0xE0) {
            $next = $i + 1 < $n ? ord($text[$i + 1]) : 0x0A;
            if (($next >= 0x41 && $next <= 0x5A) || ($next >= 0x61 && $next <= 0x7A) || $next >= 0xE0) { $good++; } else { $bad++; }
        }
    }
    return $bad > 0 && $bad >= max(1, $good * 0.1);
}

/** ANSEL (Z39.47, avec les ajouts GEDCOM) : les accents sont écrits AVANT la lettre qu'ils portent. */
function gedcom_ansel_to_utf8(string $text): string
{
    static $special = [0xA1 => 'Ł', 0xA2 => 'Ø', 0xA3 => 'Đ', 0xA4 => 'Þ', 0xA5 => 'Æ', 0xA6 => 'Œ', 0xA7 => 'ʹ', 0xA8 => '·', 0xA9 => '♭', 0xAA => '®', 0xAB => '±', 0xAC => 'Ơ', 0xAD => 'Ư', 0xAE => 'ʼ',
        0xB0 => 'ʻ', 0xB1 => 'ł', 0xB2 => 'ø', 0xB3 => 'đ', 0xB4 => 'þ', 0xB5 => 'æ', 0xB6 => 'œ', 0xB7 => 'ʺ', 0xB8 => 'ı', 0xB9 => '£', 0xBA => 'ð', 0xBC => 'ơ', 0xBD => 'ư', 0xBE => '□', 0xBF => '■',
        0xC0 => '°', 0xC1 => 'ℓ', 0xC2 => '℗', 0xC3 => '©', 0xC4 => '♯', 0xC5 => '¿', 0xC6 => '¡', 0xC7 => 'ß', 0xC8 => '€', 0xCD => 'e', 0xCE => 'o', 0xCF => 'ß'];
    static $combining = [0xE0 => 0x0309, 0xE1 => 0x0300, 0xE2 => 0x0301, 0xE3 => 0x0302, 0xE4 => 0x0303, 0xE5 => 0x0304, 0xE6 => 0x0306, 0xE7 => 0x0307, 0xE8 => 0x0308, 0xE9 => 0x030C, 0xEA => 0x030A,
        0xEB => 0xFE20, 0xEC => 0xFE21, 0xED => 0x0315, 0xEE => 0x030B, 0xEF => 0x0310, 0xF0 => 0x0327, 0xF1 => 0x0328, 0xF2 => 0x0323, 0xF3 => 0x0324, 0xF4 => 0x0325, 0xF5 => 0x0333, 0xF6 => 0x0332,
        0xF7 => 0x0326, 0xF8 => 0x031C, 0xF9 => 0x032E, 0xFA => 0xFE22, 0xFB => 0xFE23, 0xFE => 0x0313];
    $out = ''; $pending = '';
    $n = strlen($text);
    for ($i = 0; $i < $n; $i++) {
        $b = ord($text[$i]);
        if (isset($combining[$b])) { $pending .= mb_chr($combining[$b], 'UTF-8'); continue; }
        $ch = $b < 0x80 ? $text[$i] : ($special[$b] ?? '');
        if ($pending !== '' && ($ch === "\n" || $ch === "\r")) { $out .= $pending; $pending = ''; } // accent sans lettre : gardé seul
        $out .= $ch . $pending;
        $pending = '';
    }
    $out .= $pending;
    return class_exists('Normalizer') ? (Normalizer::normalize($out, Normalizer::FORM_C) ?: $out) : $out;
}

/** Importe un fichier GEDCOM (.ged) : voir l'en-tête du fichier. $mediaBaseDir : dossier des médias d'une archive GedZip. */
/**
 * Les champs d'une balise « _LCNDA » (JSON écrit par l'export) : seulement les colonnes permises, en texte ou en nombre.
 * Rend [] si la balise manque ou n'est pas lisible.
 */
function gedcom_lcnda_fields(?stdClass $node, array $allowed): array
{
    if (!$node) { return []; }
    $data = json_decode(trim(gedimport_text($node)), true);
    if (!is_array($data)) { return []; }
    $out = [];
    foreach ($allowed as $f) {
        if (!array_key_exists($f, $data)) { continue; }
        $v = $data[$f];
        if (is_string($v)) { $out[$f] = mb_substr($v, 0, 20000); }
        elseif (is_int($v) || is_float($v)) { $out[$f] = $v; }
        elseif (is_bool($v)) { $out[$f] = $v ? 1 : 0; }
    }
    return $out;
}

/** Écrit les champs _LCNDA lus sur la ligne $id de $table (colonnes absentes de la base : ignorées sans bruit). */
function gedcom_lcnda_apply(PDO $pdo, string $table, int $id, array $fields): void
{
    foreach ($fields as $col => $v) {
        if (!preg_match('/^[a-z_0-9]+$/', $col)) { continue; }
        try { $pdo->prepare("UPDATE {$table} SET {$col}=? WHERE id=?")->execute([$v, $id]); } catch (Throwable) {}
    }
}

/** Vrai type du contenu d'un fichier (pas seulement son extension) : image, son, vidéo ou PDF. */
function gedimport_real_media_type(string $path): bool
{
    if (!function_exists('finfo_open')) return true;
    $mime = (string) (new finfo(FILEINFO_MIME_TYPE))->file($path);
    return (bool) preg_match('#^(image/|audio/|video/|application/pdf$)#', $mime);
}

function import_gedcom_into_db(PDO $pdo, string $path, ?string $mediaBaseDir = null, bool $fromDisk = false): array
{
    require_once __DIR__ . '/dates_deux_chiffres.php';
    $lastEvent = (int) $pdo->query('SELECT COALESCE(max(id),0) FROM events')->fetchColumn(); // 📅 pour dire à la fin les années à deux chiffres reçues
    $personsBefore = (int) $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn(); // pour la personne de départ (Sosa 1), à la fin
    $content = file_get_contents($path);
    if ($content === false) { throw new RuntimeException('Lecture du fichier GEDCOM impossible'); }
    $encoding = mb_check_encoding($content, 'UTF-8') ? 'UTF-8' : gedcom_detect_encoding($content);
    $content = gedcom_text_to_utf8($content);
    // caractères de contrôle (octet nul d'un fichier abîmé, fin de fichier DOS « ^Z »…) : retirés, ils casseraient la recherche
    $content = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/', '', $content) ?? $content;
    if (!preg_match('/^\s*0\s+HEAD\b/m', $content) && !preg_match('/^\s*0\s+@[^@]+@\s+INDI\b/m', $content)) {
        throw new RuntimeException('Ce fichier n’est pas un GEDCOM : aucune personne ni en-tête « HEAD » trouvé.');
    }
    $records = gedimport_parse($content, $parseInfo);
    $made = function_exists('gedcom_producer') ? gedcom_producer($content) : ['producer' => '', 'sour' => ''];
    $mended = gedcom_mend_cut_lines($records, $made['producer'] !== '' ? $made['producer'] : (string) $made['sour']);
    // GEDCOM 7 : une note partagée citée sous une fiche (« 1 SNOTE @N1@ ») se lit comme une note qui renvoie à un enregistrement
    $snote = static function (stdClass $n) use (&$snote): void { foreach ($n->children as $c) { if ($c->tag === 'SNOTE') { $c->tag = 'NOTE'; } if ($c->children) { $snote($c); } } };
    foreach ($records as $rec) { $snote($rec); }
    $byXref = [];
    foreach ($records as $rec) { if ($rec->xref) { $byXref[$rec->xref] = $rec; } }
    $placeForm = [];
    foreach ($records as $rec) {
        if ($rec->tag === 'HEAD' && ($plac = gedimport_child($rec, 'PLAC')) && ($form = gedimport_child($plac, 'FORM'))) {
            $placeForm = array_map('trim', explode(',', $form->value));
        }
    }
    if (!$placeForm && in_array($made['producer'], ['gramps', 'ancestry', 'myheritage', 'familysearch', 'ftm'], true)) { $placeForm = ['__right__']; }
    $unescape = static fn(string $v): string => str_replace('@@', '@', $v);
    // une note en HTML est remise en texte simple : annoncée (GEDCOM 7, « 2 MIME text/html ») ou non (la plupart des logiciels) ;
    // un fichier écrit par LCNDA revient tel quel
    $html = []; $own = $made['producer'] === 'lcnda';
    $textOf = static function (stdClass $n) use ($unescape, $own, &$html, &$textOf): string {
        $t = gedcom_rtf_to_text($unescape(gedimport_text($n)));
        if (($mime = gedimport_child($n, 'MIME')) ? stripos($mime->value, 'html') !== false : !$own && gedcom_has_html($t)) { $t = gedcom_html_to_text($t); $html[spl_object_id($n)] = true; }
        // GEDCOM 7 : la même note dans une autre langue (« 2 TRAN … / 3 LANG en »)
        if ($n->tag === 'NOTE' || $n->tag === 'SNOTE') { foreach (gedimport_children($n, 'TRAN') as $tr) { if (($x = $textOf($tr)) !== '') { $t .= "\n\n" . (($lg = gedimport_child($tr, 'LANG')) && trim($lg->value) !== '' ? '[' . trim($lg->value) . '] ' : '') . $x; } } }
        return trim($t);
    };
    $noteText = static function (stdClass $n) use ($byXref, $textOf): string {
        $v = trim($n->value);
        if (preg_match('/^@([^@]+)@$/', $v, $m)) { return isset($byXref[$m[1]]) ? $textOf($byXref[$m[1]]) : ''; }
        return $textOf($n);
    };

    $typeCache = []; $placeCache = []; $groupCache = []; $repoSeen = []; $remoteSeen = [];
    $personMap = []; $familyMap = []; $sourceMap = []; $mediaMap = []; $dupXref = []; $dupFam = []; $firstName = [];
    $stats = ['persons' => 0, 'families' => 0, 'children_links' => 0, 'events' => 0, 'marriages' => 0, 'notes' => 0,
        'sources' => 0, 'citations' => 0, 'name_variants' => 0, 'media' => 0, 'media_missing' => 0, 'labels' => 0, 'animals' => 0,
        'loops_skipped' => 0, 'witnesses' => 0, 'media_links' => 0, 'portraits' => 0, 'notes_extra' => 0, 'event_descriptions' => 0,
        'warnings' => array_values(array_filter([$encoding === GEDCOM_ANSEL_LATIN1 ? GEDCOM_ANSEL_LATIN1_WARNING : '', $encoding === GEDCOM_UTF8_DAMAGED ? GEDCOM_UTF8_DAMAGED_WARNING : '']))];
    // lignes abîmées : réparées ou laissées de côté, et dit
    if ($parseInfo['joined'] ?? 0) { $stats['warnings'][] = ($parseInfo['joined'] > 1 ? $parseInfo['joined'] . ' lignes sans numéro de niveau (retours à la ligne dans un texte) ont été ajoutées' : '1 ligne sans numéro de niveau (retour à la ligne dans un texte) a été ajoutée') . ' au texte juste au-dessus.'; }
    if ($parseInfo['relevelled'] ?? 0) { $stats['warnings'][] = ($parseInfo['relevelled'] > 1 ? $parseInfo['relevelled'] . ' lignes avaient' : '1 ligne avait') . ' un niveau qui saute (par exemple de 1 à 3) : rattachée' . ($parseInfo['relevelled'] > 1 ? 's' : '') . ' à la ligne du dessus.'; }
    if ($parseInfo['skipped'] ?? 0) { $stats['warnings'][] = ($parseInfo['skipped'] > 1 ? $parseInfo['skipped'] . ' lignes illisibles ont été laissées' : '1 ligne illisible a été laissée') . ' de côté (pas au format GEDCOM « niveau balise valeur »).'; }
    // logiciel d'origine (Ancestry, MyHeritage, Gramps…) : dit dans le résumé ; ses particularités sont lues plus bas
    $stats += $made;
    // Titre d'une note (balise _TITL écrite par LCNDA) et son texte sans ce titre répété en 1re ligne
    $noteParts = static function (stdClass $n) use ($byXref, $noteText, $textOf): array {
        $body = $noteText($n);
        $v = trim($n->value);
        $holder = preg_match('/^@([^@]+)@$/', $v, $m) && isset($byXref[$m[1]]) ? $byXref[$m[1]] : $n;
        $title = ($t = gedimport_child($holder, '_TITL')) ? $textOf($t) : '';
        if ($title !== '') {
            if ($body === $title) { $body = ''; }
            elseif (str_starts_with($body, $title . "\n")) { $body = ltrim(substr($body, strlen($title) + 1), "\n"); }
        }
        return [$title, $body];
    };
    // Étiquettes (_LABEL, couleur _COLR) : retrouvées par leur nom, créées au besoin
    $labelCache = [];
    $applyLabels = static function (stdClass $node, string $entityType, int $entityId) use ($pdo, &$labelCache, &$stats, $textOf, $byXref): void {
        // étiquettes d'Ancestry : « 1 _MTTAG @T1@ » renvoie à « 0 @T1@ _MTTAG / 1 NAME … »
        $tagNodes = gedimport_children($node, '_LABEL');
        foreach (gedimport_children($node, '_MTTAG') as $t) {
            $x = trim($t->value, '@ ');
            $rec = $byXref[$x] ?? null;
            $nm = $rec ? gedimport_child($rec, 'NAME') : null;
            $label = new stdClass(); $label->tag = '_LABEL'; $label->value = $nm ? $nm->value : (preg_match('/^@/', trim($t->value)) ? '' : $t->value); $label->children = []; $label->level = $t->level; $label->xref = null;
            $tagNodes[] = $label;
        }
        foreach ($tagNodes as $l) {
            $name = trim($textOf($l));
            if ($name === '') { continue; }
            $key = mb_strtolower($name);
            if (!isset($labelCache[$key])) {
                $find = $pdo->prepare('SELECT id FROM labels WHERE name=? COLLATE NOCASE LIMIT 1'); $find->execute([$name]);
                $id = (int) $find->fetchColumn();
                if (!$id) {
                    $color = ($c = gedimport_child($l, '_COLR')) && preg_match('/^#[0-9a-f]{6}$/i', trim($c->value)) ? strtolower(trim($c->value)) : '#0066cc';
                    $pdo->prepare('INSERT INTO labels(name,color) VALUES(?,?)')->execute([$name, $color]);
                    $id = (int) $pdo->lastInsertId();
                    $stats['labels']++;
                }
                $labelCache[$key] = $id;
            }
            $pdo->prepare('INSERT OR IGNORE INTO label_links(label_id,entity_type,entity_id) VALUES(?,?,?)')->execute([$labelCache[$key], $entityType, $entityId]);
        }
    };

    // Sources et dépôts d'archives
    $insertSource = $pdo->prepare('INSERT INTO sources(source_id,title,author,agency,publication,url,text,source_type) VALUES(?,?,?,?,?,?,?,?)');
    foreach ($records as $rec) {
        if ($rec->tag !== 'SOUR' || !$rec->xref) { continue; }
        $get = static fn(string $tag): string => ($n = gedimport_child($rec, $tag)) ? $textOf($n) : '';
        $agency = ''; $cote = '';
        if ($repo = gedimport_child($rec, 'REPO')) {
            $rv = trim($repo->value);
            $agency = preg_match('/^@([^@]+)@$/', $rv, $m) && isset($byXref[$m[1]]) ? (($nm = gedimport_child($byXref[$m[1]], 'NAME')) ? trim($nm->value) : '') : $rv;
            if (preg_match('/^@([^@]+)@$/', $rv, $rm) && isset($byXref[$rm[1]])) { $repoSeen[$rm[1]] = true; }
            $cote = ($cn = gedimport_child($repo, 'CALN')) ? trim($unescape($cn->value)) : ''; // cote du document dans ce dépôt
        }
        $text = trim(implode("\n\n", array_filter([$get('TEXT'), ...array_map($noteText, gedimport_children($rec, 'NOTE')), ...($repo ? array_map($noteText, gedimport_children($repo, 'NOTE')) : [])])));
        $url = $get('WWW') ?: ($get('_WWW') ?: ($get('_URL') ?: $get('URL')));
        $insertSource->execute([null, $get('TITL') ?: ($get('ABBR') ?: 'Source sans titre'), $get('AUTH'), $agency, $get('PUBL'), $url, $text, $get('_TYPE')]);
        $sourceMap[$rec->xref] = (int) $pdo->lastInsertId();
        $extra = gedcom_lcnda_fields(gedimport_child($rec, '_LCNDA'), GEDCOM_LCNDA_SOURCE_FIELDS);
        if ($cote !== '') { $extra['archive_cote'] = $cote; }
        if ($extra) { gedcom_lcnda_apply($pdo, 'sources', $sourceMap[$rec->xref], $extra); }
        $stats['sources']++;
    }
    $insertCitation = $pdo->prepare('INSERT INTO source_links(entity_type,entity_id,source_record_id,page,quality,note) VALUES(?,?,?,?,?,?)');
    $cite = static function (stdClass $node, string $entityType, int $entityId) use ($pdo, $insertCitation, $insertSource, &$sourceMap, &$stats, $noteText, $textOf): void {
        foreach (gedimport_children($node, 'SOUR') as $s) {
            $v = trim($s->value);
            if (preg_match('/^@([^@]+)@$/', $v, $m)) {
                $sourceId = $sourceMap[$m[1]] ?? null;
            } else {
                if ($v === '') { continue; }
                $insertSource->execute([null, mb_substr($textOf($s), 0, 250), '', '', '', '', $textOf($s), '']); // citation sans source séparée
                $sourceId = (int) $pdo->lastInsertId();
                $stats['sources']++;
            }
            if (!$sourceId) { continue; }
            $page = ($p = gedimport_child($s, 'PAGE')) ? $textOf($p) : '';
            $quality = ($q = gedimport_child($s, 'QUAY')) ? trim($q->value) : (($q = gedimport_child($s, '_QUAL')) ? trim($q->value) : '');
            $notes = array_map($noteText, gedimport_children($s, 'NOTE'));
            if (($data = gedimport_child($s, 'DATA')) && ($t = gedimport_child($data, 'TEXT'))) { $notes[] = $textOf($t); }
            if ($data && ($t = gedimport_child($data, 'DATE'))) { $notes[] = 'Date de l’acte : ' . gedcom_date_to_text($t->value); }
            // liens vers la fiche du site (Ancestry : _APID « 1,7602::2771226 » ; MyHeritage, FamilySearch : _LINK, WWW, _URL)
            foreach (gedimport_children($s, '_APID') as $ap) {
                if (preg_match('/^\s*\d+,(\d+)::(\d+)\s*$/', $ap->value, $am)) { $notes[] = 'Fiche Ancestry : https://www.ancestry.com/discoveryui-content/view/' . $am[2] . ':' . $am[1]; }
                elseif (trim($ap->value) !== '') { $notes[] = 'Référence Ancestry : ' . trim($ap->value); }
            }
            foreach (['_LINK', 'WWW', '_URL'] as $lt) { foreach (gedimport_children($s, $lt) as $ln) { if (preg_match('#^https?://\S+$#i', trim($ln->value))) { $notes[] = 'Lien : ' . trim($ln->value); } } }
            if ($data) { foreach (['_LINK', 'WWW', '_URL'] as $lt) { foreach (gedimport_children($data, $lt) as $ln) { if (preg_match('#^https?://\S+$#i', trim($ln->value))) { $notes[] = 'Lien : ' . trim($ln->value); } } } }
            $insertCitation->execute([$entityType, $entityId, $sourceId, $page, $quality, trim(implode("\n\n", array_filter($notes)))]);
            $stats['citations']++;
            if ($cj = gedcom_lcnda_fields(gedimport_child($s, '_LCNDA'), ['citation_json'])) { gedcom_lcnda_apply($pdo, 'source_links', (int) $pdo->lastInsertId(), $cj); }
        }
    };

    // Médias : fichier présent sur l'ordinateur (chemin complet), dans l'archive GedZip, ou déjà dans les médias de LCNDA.
    $mediaIndex = $mediaBaseDir !== null ? gedimport_index_media_dir($mediaBaseDir) : [];
    $insertMedia = $pdo->prepare('INSERT INTO media(title,description,media_type,filename,thumbnail,date_text) VALUES(?,?,?,?,?,?)');
    $insertMediaLink = $pdo->prepare('INSERT INTO media_links(media_id,entity_type,entity_id,position) VALUES(?,?,?,?)');
    // $fromDisk : seulement un .ged ouvert depuis l'ordinateur (app de bureau) ; jamais une archive reçue (GedZip…), qui pourrait
    // désigner n'importe quel fichier du disque (« 2 FILE /Users/…/impots.pdf ») et l'aspirer dans les médias
    $remoteOf = static function (stdClass $obje) use ($byXref, $textOf): ?array {
        $v = trim($obje->value);
        if (preg_match('/^@([^@]+)@$/', $v, $m)) { $obje = $byXref[$m[1]] ?? null; if (!$obje) { return null; } }
        $fileNode = gedimport_child($obje, 'FILE'); $raw = $fileNode ? trim($fileNode->value) : '';
        if (!preg_match('#^https?://\S+$#i', $raw)) { return null; }
        $title = ($t = gedimport_child($obje, 'TITL')) ? $textOf($t) : (($fileNode && ($t = gedimport_child($fileNode, 'TITL'))) ? $textOf($t) : '');
        return ['url' => $raw, 'title' => $title];
    };
    $isPortrait = static function (stdClass $obje) use ($byXref): bool {
        $nodes = [$obje];
        if (preg_match('/^@([^@]+)@$/', trim($obje->value), $m) && isset($byXref[$m[1]])) { $nodes[] = $byXref[$m[1]]; }
        foreach ($nodes as $n) { foreach (['_PRIM', '_PERSONALPHOTO', '_PRIMARY'] as $t) { if (($c = gedimport_child($n, $t)) && in_array(strtoupper(trim($c->value)), ['Y', 'YES', 'TRUE', '1'], true)) { return true; } } }
        return false;
    };
    $resolveMedia = static function (stdClass $obje) use ($pdo, $byXref, $mediaIndex, $mediaBaseDir, $insertMedia, &$mediaMap, &$stats, $textOf, $noteText, $fromDisk): ?int {
        $v = trim($obje->value);
        $key = null;
        if (preg_match('/^@([^@]+)@$/', $v, $m)) {
            $key = $m[1];
            if (array_key_exists($key, $mediaMap)) { return $mediaMap[$key]; }
            if (!isset($byXref[$key])) { return null; }
            $obje = $byXref[$key];
        }
        $fileNode = gedimport_child($obje, 'FILE');
        $raw = $fileNode ? trim($fileNode->value) : '';
        $stored = null;
        if ($raw !== '') {
            $path = str_replace('\\', '/', preg_replace('#^file://#', '', rawurldecode($raw)) ?? $raw);
            $path = preg_replace('#^/([A-Za-z]:/)#', '$1', $path) ?? $path; // « file:///C:/… » → « C:/… »
            $name = basename($path);
            $allowed = (bool) preg_match('/\.(jpe?g|png|gif|webp|heic|tiff?|bmp|pdf|mp3|m4a|wav|aiff?|aifc|ogg|mp4|mov|webm)$/i', $name);
            if (preg_match('#^https?://#i', $raw)) { $allowed = false; } // en ligne : gardé comme lien, jamais téléchargé
            if ($allowed && $mediaIndex) { $stored = gedimport_store_media($mediaIndex, $path, $mediaBaseDir) ?? gedimport_store_media($mediaIndex, $raw, $mediaBaseDir); } // chemin décodé (« media/a%20b.jpg » d'un GedZip → « media/a b.jpg »), sinon tel quel (une photo enregistrée du web s'appelle vraiment « a%20b.jpg »)
            if (!$stored && $allowed && is_file(MEDIA_DIR . '/' . $name)) { $stored = $name; }          // déjà dans LCNDA
            // Fichier sur l'ordinateur : chemin complet Mac/Linux (« /Users/… ») ou Windows (« C:\Users\… », écrit par Hérédis PC).
            // Seulement pour un .ged ouvert depuis l'ordinateur (pas un fichier envoyé), et si le contenu est bien une image, un son, une vidéo ou un PDF.
            if (!$stored && $allowed && $fromDisk && preg_match('#^(/|[A-Za-z]:/)#', $path) && is_file($path) && gedimport_real_media_type($path)) {
                if (!is_dir(MEDIA_DIR)) { @mkdir(MEDIA_DIR, 0775, true); }
                $target = bin2hex(random_bytes(16)) . '.' . strtolower(pathinfo($name, PATHINFO_EXTENSION));
                if (ImportMedia::copy($path, $target)) { $stored = $target; }
            }
        }
        if (!$stored) {
            if ($raw !== '' && !preg_match('#^https?://#i', $raw)) { $stats['media_missing']++; }
            if ($key !== null) { $mediaMap[$key] = null; }
            return null;
        }
        $title = ($t = gedimport_child($obje, 'TITL')) ? $textOf($t) : (($fileNode && ($t = gedimport_child($fileNode, 'TITL'))) ? $textOf($t) : '');
        if ($title === '' && preg_match('/^[0-9a-f]{32}\.\w+$/', $stored) && $stored !== $name) { $title = mb_substr(pathinfo($name, PATHINFO_FILENAME), 0, 300); } // la photo a reçu un nom simple : son vrai nom reste lisible
        // la transcription écrite par LCNDA (« NOTE … / _TYPE transcription ») retrouve sa place ; les autres notes font la description
        $descParts = []; $transcription = '';
        foreach (gedimport_children($obje, 'NOTE') as $nn) {
            if (($ty = gedimport_child($nn, '_TYPE')) && strtolower(trim($ty->value)) === 'transcription' && $transcription === '') { $transcription = $noteText($nn); continue; }
            $descParts[] = $noteText($nn);
        }
        $description = trim(implode("\n\n", $descParts));
        $date = ($d = gedimport_child($obje, 'DATE') ?: gedimport_child($obje, '_DATE')) ? gedcom_date_to_text($d->value) : '';
        $ext = strtolower(pathinfo($stored, PATHINFO_EXTENSION));
        $type = match (true) { in_array($ext, ['pdf'], true) => 'pdf', in_array($ext, ['mp3', 'm4a', 'wav', 'aif', 'aiff', 'aifc', 'ogg'], true) => 'audio', in_array($ext, ['mp4', 'mov', 'webm'], true) => 'video', default => 'image' };
        $insertMedia->execute([$title, $description, $type, $stored, '', $date]);
        $id = (int) $pdo->lastInsertId();
        $extra = gedcom_lcnda_fields(gedimport_child($obje, '_LCNDA'), GEDCOM_LCNDA_MEDIA_FIELDS);
        if ($transcription !== '') { $extra['transcription'] = $transcription; }
        if ($extra) { gedcom_lcnda_apply($pdo, 'media', $id, $extra); }
        $stats['media']++;
        if ($key !== null) { $mediaMap[$key] = $id; }
        return $id;
    };
    $remoteLinks = []; // « type:id » → [[titre, adresse]] : médias en ligne gardés comme liens (note de la fiche)
    $mediaNotes = []; // « sorte:id » → ce qui était écrit sur les photos absentes
    $aboutMedia = static function (stdClass $o) use ($byXref, $textOf, $noteText): string {
        if (preg_match('/^\s*@([^@]+)@\s*$/', $o->value, $m)) { $o = $byXref[$m[1]] ?? null; if (!$o) { return ''; } }
        $t = trim(implode("\n\n", array_filter(array_map($noteText, gedimport_children($o, 'NOTE')))));
        if ($t === '') { return ''; }
        $f = gedimport_child($o, 'FILE'); $ti = gedimport_child($o, 'TITL') ?: ($f ? gedimport_child($f, 'TITL') : null);
        $name = $ti ? $textOf($ti) : ($f ? basename(str_replace('\\', '/', trim($f->value))) : '');
        return ($name !== '' ? $name . ' : ' : '') . $t;
    };
    $linkMedia = static function (stdClass $node, string $entityType, int $entityId) use ($aboutMedia, &$mediaNotes, $pdo, $resolveMedia, $insertMediaLink, $remoteOf, $isPortrait, $byXref, &$remoteLinks, &$remoteSeen, &$stats): void {
        $position = 0;
        // photo principale : « 1 _PHOTO @O1@ » (MyHeritage, Ancestry, Gramps via LCNDA) ou « _PRIM Y » sous l'OBJE
        $main = null;
        if ($entityType === 'person' && ($ph = gedimport_child($node, '_PHOTO')) && preg_match('/^@([^@]+)@$/', trim($ph->value), $m)) { $main = $m[1]; }
        $objes = gedimport_children($node, 'OBJE');
        if ($main !== null && !array_filter($objes, static fn($o) => trim($o->value, '@ ') === $main) && isset($byXref[$main])) { $o = new stdClass(); $o->tag = 'OBJE'; $o->value = '@' . $main . '@'; $o->children = []; $o->level = 1; $o->xref = null; $objes[] = $o; }
        foreach ($objes as $o) {
            if (($id = $resolveMedia($o)) !== null) {
                $insertMediaLink->execute([$id, $entityType, $entityId, $position++]);
                if ($entityType === 'person' && ($isPortrait($o) || ($main !== null && trim($o->value, '@ ') === $main))) {
                    $pdo->prepare('UPDATE persons SET portrait_media_id=? WHERE id=? AND portrait_media_id IS NULL')->execute([$id, $entityId]);
                    $pdo->prepare("UPDATE media SET is_person_photo=1 WHERE id=? AND media_type='image'")->execute([$id]);
                    $stats['portraits']++;
                }
            } elseif ($r = $remoteOf($o)) {
                $remoteLinks[$entityType . ':' . $entityId][$r['url']] = $r['title'];
                $remoteSeen[$r['url']] = true;
            }
            // la photo n'est pas dans le fichier reçu : ce qui était écrit dessus reste
            if ($id === null && ($t = $aboutMedia($o)) !== '') { $mediaNotes[$entityType . ':' . $entityId][] = $t; }
        }
    };

    // Personnes
    $insertPerson = $pdo->prepare('INSERT INTO persons(gedcom_id,unique_id,first_name,middle_name,last_name,prefix,suffix,gender,living_status,surname_group_id,nationality,physical_description) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
    $insertVariant = $pdo->prepare('INSERT INTO name_variants(person_id,type,first_name,middle_name,last_name,prefix,suffix,date_text,source_note,position) VALUES(?,?,?,?,?,?,?,?,?,?)');
    $readName = static function (stdClass $n) use ($unescape): array {
        $raw = $unescape(trim(gedimport_text($n)));
        $given = ''; $surname = ''; $suffix = '';
        if (preg_match('/^([^\/]*)\/([^\/]*)\/\s*(.*)$/u', $raw, $m)) { [$given, $surname, $suffix] = [trim($m[1]), trim($m[2]), trim($m[3])]; } else { $given = $raw; }
        $prefix = '';
        // particule (SPFX « de ») : le nom entre barres obliques la contient déjà ; SURN seul la perdrait
        $keepSurname = $surname !== '' && gedimport_child($n, 'SPFX') !== null;
        foreach (['GIVN' => 'given', 'SURN' => 'surname', 'NSFX' => 'suffix', 'NPFX' => 'prefix'] as $tag => $var) {
            if ($var === 'surname' && $keepSurname) { continue; }
            if (($c = gedimport_child($n, $tag)) && trim($c->value) !== '') { $$var = trim($c->value); }
        }
        // retour d'un export LCNDA (ou d'un logiciel qui fait pareil) : « /de Lacombe/ » + SPFX de + SURN Lacombe → particule « de », nom « Lacombe »
        if ($keepSurname && $prefix === '' && ($sp = trim((string) gedimport_child($n, 'SPFX')->value)) !== '' && name_prefix_is_particle($sp)
            && ($sn = gedimport_child($n, 'SURN')) && ($sv = trim($sn->value)) !== ''
            && in_array(mb_strtolower($surname), [mb_strtolower($sp . ' ' . $sv), mb_strtolower($sp . $sv)], true)) { $prefix = $sp; $surname = $sv; }
        $middle = '';
        if (($c = gedimport_child($n, '_MIDN')) && ($m = trim($c->value)) !== '' && str_ends_with($given, ' ' . $m)) {
            $middle = $m;
            $given = trim(mb_substr($given, 0, mb_strlen($given) - mb_strlen($m) - 1));
        }
        return ['first' => $given, 'middle' => $middle, 'last' => $surname, 'prefix' => $prefix, 'suffix' => $suffix];
    };
    foreach ($records as $rec) {
        if ($rec->tag !== 'INDI') { continue; }
        $names = gedimport_children($rec, 'NAME');
        $main = $names ? $readName($names[0]) : ['first' => '', 'middle' => '', 'last' => '', 'prefix' => '', 'suffix' => ''];
        $sex = ($s = gedimport_child($rec, 'SEX')) ? strtoupper(trim($s->value)) : '';
        $gender = match ($sex) { 'M' => 'male', 'F' => 'female', 'X' => 'nonbinary', default => 'unknown' };
        $nati = ''; $dscr = '';
        // identifiant stable du logiciel d'origine (_UID de MyHeritage, Ancestry, RootsMagic…) : gardé pour un prochain import
        $uid = ($u = gedimport_child($rec, '_UID') ?: gedimport_child($rec, 'UID')) && preg_match('/^[\w{}\-]{8,64}$/', trim($u->value)) ? trim($u->value) : $rec->xref;
        $insertPerson->execute([$rec->xref, $uid, $main['first'], $main['middle'], $main['last'], $main['prefix'], $main['suffix'], $gender, 'unknown',
            gedimport_group_id($pdo, $groupCache, $main['last']), $nati, $dscr]);
        $pid = (int) $pdo->lastInsertId();
        if (($rn = gedimport_child($rec, 'RESN')) && preg_match('/privacy|confidential/i', $rn->value)) { $pdo->prepare('UPDATE persons SET is_private=1 WHERE id=?')->execute([$pid]); }
        // numéro de la fiche (REFN), identifiant FamilySearch (EXID de GEDCOM 7), données propres à LCNDA (_LCNDA)
        $pextra = gedcom_lcnda_fields(gedimport_child($rec, '_LCNDA'), GEDCOM_LCNDA_PERSON_FIELDS);
        if (($rf = gedimport_child($rec, 'REFN')) && trim($rf->value) !== '') { $pextra['reference_number'] = mb_substr(trim($unescape($rf->value)), 0, 200); }
        foreach (gedimport_children($rec, 'EXID') as $ex) {
            if (($ty = gedimport_child($ex, 'TYPE')) && str_contains(strtolower($ty->value), 'familysearch') && preg_match('/^[A-Z0-9]{4}-[A-Z0-9]{3,4}$/', trim($ex->value))) { $pextra['familysearch_id'] = trim($ex->value); }
        }
        if (isset($pextra['living_status']) && !in_array($pextra['living_status'], ['living', 'deceased', 'unknown'], true)) { unset($pextra['living_status']); }
        if ($pextra) { gedcom_lcnda_apply($pdo, 'persons', $pid, $pextra); }
        if (($fs = gedimport_child($rec, '_FSFTID')) && preg_match('/^[A-Z0-9]{4}-[A-Z0-9]{3,4}$/', trim($fs->value))) { try { $pdo->prepare('UPDATE persons SET familysearch_id=? WHERE id=?')->execute([trim($fs->value), $pid]); } catch (Throwable) {} }
        // deux fiches avec le même identifiant (@I1@ deux fois) : les deux sont gardées, chacune avec ses événements ;
        // les familles qui citent cet identifiant sont reliées à la première (avertissement à la fin)
        $rec->lcPid = $pid;
        if ($rec->xref && isset($personMap[$rec->xref])) { $dupXref[$rec->xref][] = trim($main['first'] . ' ' . mb_strtoupper($main['last'])) ?: 'sans nom'; }
        elseif ((string) $rec->xref === '') { $personMap["\0" . $pid] = $pid; } // sans identifiant : gardée, mais un « HUSB » vide ne la désigne pas
        else { $personMap[$rec->xref] = $pid; $firstName[$rec->xref] = trim($main['first'] . ' ' . mb_strtoupper($main['last'])) ?: 'sans nom'; }
        $stats['persons']++;
        if (($k = gedimport_child($rec, '_KIND')) && strtolower(trim($k->value)) === 'animal') {
            $pdo->prepare("UPDATE persons SET kind='animal' WHERE id=?")->execute([$pid]);
            if (function_exists('pet_of_person')) {
                $petId = pet_of_person($pdo, $pid, true);
                $pn = gedimport_child($k, '_PET'); $pd = $pn ? json_decode(gedimport_text($pn), true) : null;
                if ($petId && is_array($pd) && function_exists('pet_clean')) { $pdo->prepare('UPDATE pets SET data_json=? WHERE id=?')->execute([json_encode(pet_clean($pd), JSON_UNESCAPED_UNICODE), $petId]); }
            }
            $stats['animals']++;
        }
        $position = 0;
        foreach ($names as $i => $n) {
            // nom d'épouse (MyHeritage, Ancestry : « 2 _MARNM Dupont ») : une variante « nom historique »
            foreach (gedimport_children($n, '_MARNM') as $mn) {
                $ml = trim($unescape($mn->value), " /");
                if ($ml !== '') { $insertVariant->execute([$pid, 'historical', $main['first'], $main['middle'], $ml, '', '', '', 'Nom d’épouse', $position++]); $stats['name_variants']++; }
            }
            if ($i === 0) {
                foreach (gedimport_children($n, 'NICK') as $nick) {
                    if (trim($nick->value) !== '') { $insertVariant->execute([$pid, 'nickname', trim($nick->value), '', '', '', '', '', '', $position++]); $stats['name_variants']++; }
                }
                foreach (gedimport_children($n, '_AKA') as $aka) {
                    if (trim($aka->value) !== '') { $v = $readName($aka); $insertVariant->execute([$pid, 'variant', $v['first'], $v['middle'], $v['last'], '', '', '', '', $position++]); $stats['name_variants']++; }
                }
                continue;
            }
            $v = $readName($n);
            $gedType = ($t = gedimport_child($n, 'TYPE')) ? strtolower(trim($t->value)) : '';
            $lcndaType = ($t = gedimport_child($n, '_TYPE')) ? trim($t->value) : ($gedType === 'married' ? 'historical' : 'variant');
            $date = ($d = gedimport_child($n, '_DATE') ?: gedimport_child($n, 'DATE')) ? gedcom_date_to_text($d->value) : '';
            $note = trim(implode("\n", array_map($noteText, gedimport_children($n, 'NOTE'))));
            $insertVariant->execute([$pid, $lcndaType, $v['first'], $v['middle'], $v['last'], $v['prefix'], $v['suffix'], $date, $note, $position++]);
            $stats['name_variants']++;
            if ($vx = gedcom_lcnda_fields(gedimport_child($n, '_LCNDA'), GEDCOM_LCNDA_VARIANT_FIELDS)) { gedcom_lcnda_apply($pdo, 'name_variants', (int) $pdo->lastInsertId(), $vx); }
        }
    }

    // Événements (personnes et familles) et notes
    $insertEvent = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,place_id,address,title,description,cause,agency,date_calendar,date_converted,sort_date) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    $insertNote = $pdo->prepare('INSERT INTO notes(entity_type,entity_id,title,body) VALUES(?,?,?,?)');
    $personTags = array_merge(GEDCOM_PERSON_EVENT_TAGS, GEDCOM_PERSON_ATTRIBUTE_TAGS, ['EVEN']);
    $familyTags = array_merge(GEDCOM_FAMILY_EVENT_TAGS, ['EVEN']);
    $isEventNode = static fn(stdClass $c, array $known): bool => in_array($c->tag, $known, true) || in_array($c->tag, GEDCOM_VENDOR_EVENT_TAGS, true)
        || (!in_array($c->tag, GEDCOM_STRUCTURAL_TAGS, true) && (gedimport_child($c, 'DATE') || gedimport_child($c, 'PLAC') || gedimport_child($c, 'TYPE')));
    $insertWitness = $pdo->prepare('INSERT INTO event_witnesses(event_id,person_id,note,position) VALUES(?,?,?,?)');
    $roleFr = static function (string $r): string {
        $k = strtolower(trim($r));
        $map = ['witness' => 'Témoin', 'witn' => 'Témoin', 'godfather' => 'Parrain', 'godmother' => 'Marraine', 'godparent' => 'Parrain ou marraine', 'godp' => 'Parrain ou marraine',
            'informant' => 'Déclarant', 'clergy' => 'Officiant', 'clerg' => 'Officiant', 'officiator' => 'Officiant', 'offi' => 'Officiant', 'celebrant' => 'Célébrant', 'friend' => 'Ami', 'frie' => 'Ami',
            'neighbor' => 'Voisin', 'neighbour' => 'Voisin', 'ngbr' => 'Voisin', 'employer' => 'Employeur', 'empl' => 'Employeur', 'nurse' => 'Nourrice', 'mult' => 'Témoin', 'other' => 'Présent', 'unknown' => 'Présent'];
        return $map[$k] ?? (trim($r) !== '' ? trim($r) : 'Témoin');
    };
    $sharedImport = []; // 👥🏠 faits « _SHARED » (export LCNDA) : regroupés après la lecture des fiches
    $importEvent = static function (stdClass $c, string $scope, ?int $personId, ?int $familyId) use (&$sharedImport, $pdo, &$typeCache, &$placeCache, $placeForm, $insertEvent, $insertNote, $insertWitness, $roleFr, &$personMap, $cite, $linkMedia, $noteText, $noteParts, $applyLabels, $textOf, $unescape, &$stats): void {
        $type = ($t = gedimport_child($c, 'TYPE')) ? trim($textOf($t)) : '';
        // types écrits en anglais par Gramps, Ancestry, MyHeritage (« Military Service », « Degree »…) : en français
        if ($type !== '' && function_exists('gramps_event_labels')) { $type = gramps_event_labels()[$type] ?? (gramps_event_labels()[ucwords(strtolower($type))] ?? $type); }
        // 👶 enfant sans vie, 💧 ondoiement : BIRT / DEAT / CHR / BAPM / EVEN avec un TYPE qui le dit (ou _STILLBORN) → le type prêt à l'emploi (lib/saisie_manques.php)
        $manqLabel = $scope === 'person' && function_exists('manq_import_label') ? manq_import_label($c->tag, $type, (bool) gedimport_child($c, '_STILLBORN')) : '';
        $typeId = $manqLabel !== '' ? manq_ensure_type($pdo, $manqLabel === MANQ_TYPES['stillbirth'][1] ? 'stillbirth' : 'ondoiement') : gedcom_event_type_id($pdo, $typeCache, $scope, $c->tag, in_array($c->tag, ['EVEN', 'FACT'], true) || !in_array($c->tag, array_merge(GEDCOM_PERSON_EVENT_TAGS, GEDCOM_PERSON_ATTRIBUTE_TAGS, GEDCOM_FAMILY_EVENT_TAGS), true) ? $type : ''); // FACT : son TYPE est son nom (« Couleur préférée »)
        $dateNode = gedimport_child($c, 'DATE');
        $dateRaw = $dateNode ? trim($dateNode->value) : '';
        $date = gedcom_date_to_text($dateRaw);
        // GEDCOM 7 : date en clair dans PHRASE (« 2 DATE » vide, « 3 PHRASE vers la Noël 1850 »)
        if ($dateNode && ($ph = gedimport_child($dateNode, 'PHRASE')) && trim($ph->value) !== '' && ($dateRaw === '' || preg_match('/\/\d/', gedcom_date_to_text($ph->value)))) { $date = trim($unescape($ph->value)); }
        // calendrier : escape GEDCOM (@#DJULIAN@, @#DFRENCH R@…) ou _CAL écrit par LCNDA
        $calendar = ($cal = $dateNode ? gedimport_child($dateNode, '_CAL') : null) ? strtolower(trim($cal->value)) : gedcom_date_calendar($dateRaw);
        if (!in_array($calendar, ['gregorian', 'julian', 'republican', 'islamic', 'hebrew'], true)) { $calendar = 'gregorian'; }
        [$year, $converted, $sortDate] = function_exists('event_year_and_converted') ? event_year_and_converted($date, '', $calendar) + [2 => null] : [gedcom_year($date), '', null];
        $placeId = ($p = gedimport_child($c, 'PLAC')) ? gedcom_import_place_id($pdo, $placeCache, $p, $placeForm) : null;
        $value = trim($unescape($c->value));
        $title = ($t = gedimport_child($c, '_TITL')) ? $textOf($t) : (in_array(strtoupper($value), ['Y', 'YES'], true) ? '' : $value);
        if ($type !== '' && in_array($c->tag, GEDCOM_PERSON_ATTRIBUTE_TAGS, true) && $title === '') { $title = $type; }
        $address = ($a = gedimport_child($c, 'ADDR')) ? $textOf($a) : '';
        $agency = ($a = gedimport_child($c, 'AGNC')) ? $textOf($a) : '';
        $cause = ($a = gedimport_child($c, 'CAUS')) ? $textOf($a) : '';
        // 1re note sans titre = description de l'événement ; les autres (et celles qui ont un titre) = notes
        $description = null; $notes = [];
        foreach (gedimport_children($c, 'NOTE') as $nn) {
            [$nt, $nb] = $noteParts($nn);
            if ($nt === '' && $nb === '') { continue; }
            if ($nt === '' && $description === null) { $description = $nb; $stats['event_descriptions']++; continue; }
            $notes[] = [$nt, $nb];
        }
        $insertEvent->execute([$scope, $personId, $familyId, $typeId, $date, $year, $placeId, $address, $title, $description ?? '', $cause, $agency, $calendar, $converted, $sortDate]);
        $eventId = (int) $pdo->lastInsertId();
        // ce que LCNDA a écrit en plus (_LCNDA), l'heure (DATE.TIME, GEDCOM 7) et la confidentialité (RESN)
        $ex = gedcom_lcnda_fields(gedimport_child($c, '_LCNDA'), GEDCOM_LCNDA_EVENT_FIELDS);
        if (!isset($ex['event_time']) && $dateNode && ($tm = gedimport_child($dateNode, 'TIME')) && preg_match('/^\d{1,2}:\d{2}(:\d{2})?/', trim($tm->value))) { $ex['event_time'] = trim($tm->value); }
        if (($rs = gedimport_child($c, 'RESN')) && preg_match('/confidential|privacy/i', $rs->value)) { $ex['is_private'] = 1; }
        if ($ex) { gedcom_lcnda_apply($pdo, 'events', $eventId, $ex); }
        foreach ($notes as [$nt, $nb]) { $insertNote->execute(['event', $eventId, $nt, $nb]); $stats['notes']++; }
        $applyLabels($c, 'event', $eventId);
        // témoins, parrain, marraine… (ASSO sous l'événement, GEDCOM 5.5.1 avec RELA ou GEDCOM 7 avec ROLE)
        $wpos = 0;
        foreach (gedimport_children($c, 'ASSO') as $as) {
            $wid = $personMap[trim($as->value, '@ ')] ?? null;
            if (!$wid || $wid === $personId) { continue; }
            // GEDCOM 7 : le rôle exact est dans PHRASE (« ROLE GODP / PHRASE Marraine ») ; sinon l'énumération traduite
            $role = ($r = gedimport_child($as, 'RELA') ?: gedimport_child($as, 'ROLE')) ? $roleFr(($ph = gedimport_child($r, 'PHRASE')) && trim($ph->value) !== '' ? $unescape(trim($ph->value)) : $r->value) : 'Témoin';
            $insertWitness->execute([$eventId, $wid, $role, $wpos++]);
            if (($sg = gedimport_child($as, '_SIGN')) && preg_match('/^(y|yes|1|oui)$/i', trim($sg->value))) { try { $pdo->prepare('UPDATE event_witnesses SET signed=1 WHERE id=?')->execute([(int) $pdo->lastInsertId()]); } catch (Throwable) {} }
            $stats['witnesses']++;
        }
        $cite($c, 'event', $eventId);
        $linkMedia($c, 'event', $eventId);
        if ($scope === 'person' && $personId && ($sh = gedimport_child($c, '_SHARED')) && preg_match('/^[EC]\d{1,12}$/', trim($sh->value))) {
            $sj = ($sx = gedimport_child($sh, '_LCNDA')) ? json_decode(gedimport_text($sx), true) : null;
            $sharedImport[] = ['key' => trim($sh->value), 'event_id' => $eventId, 'person_id' => $personId, 'data' => is_array($sj) ? $sj : []];
        }
        $stats['events']++;
        if ($c->tag === 'MARR') { $stats['marriages']++; }
    };
    foreach ($records as $rec) {
        if ($rec->tag !== 'INDI' || !(isset($rec->lcPid) || isset($personMap[$rec->xref]))) { continue; }
        $pid = $rec->lcPid ?? $personMap[$rec->xref];
        $nati = ''; $dscr = '';
        foreach ($rec->children as $c) {
            if ($c->tag === 'NOTE') {
                [$nt, $body] = $noteParts($c);
                if ($body !== '' || $nt !== '') { $insertNote->execute(['person', $pid, $nt, $body]); $stats['notes']++; }
            } elseif ($c->tag === 'DSCR' && !gedimport_child($c, 'DATE') && !gedimport_child($c, 'PLAC')) {
                $dscr = trim($unescape(gedimport_text($c)));
            } elseif ($c->tag === 'NATI' && !gedimport_child($c, 'DATE') && !gedimport_child($c, 'PLAC')) {
                $nati = trim($unescape($c->value));
            } elseif ($isEventNode($c, $personTags)) {
                $importEvent($c, 'person', $pid, null);
            }
        }
        if ($nati !== '' || $dscr !== '') { $pdo->prepare('UPDATE persons SET nationality=?,physical_description=? WHERE id=?')->execute([$nati, $dscr, $pid]); }
        // liens avec d'autres personnes (ASSO au niveau de la fiche) : parrain / marraine → témoin du baptême s'il existe ; sinon
        // une vraie relation (🤝 Son réseau, lib/relations_reseau.php : sorte, dates et lieu relus dans la note, sources) ;
        // GEDCOM 7 « ASSO @VOID@ + PHRASE » : une relation avec un nom sans fiche
        $assoNote = [];
        if (!function_exists('rs_import_asso')) { require_once __DIR__ . '/relations_reseau.php'; }
        foreach (gedimport_children($rec, 'ASSO') as $as) {
            $ptr = trim($as->value, '@ ');
            $wid = $personMap[$ptr] ?? null;
            $rn = gedimport_child($as, 'RELA') ?: gedimport_child($as, 'ROLE');
            $rawRole = $rn ? trim($unescape($rn->value === 'OTHER' && ($ph = gedimport_child($rn, 'PHRASE')) ? $ph->value : $rn->value)) : '';
            $asNote = implode("\n", array_filter(array_map(static function ($n) use ($noteParts) { [$t, $b] = $noteParts($n); return trim(($t !== '' ? $t . "\n" : '') . $b); }, gedimport_children($as, 'NOTE'))));
            if (!$wid) {
                $free = strtoupper($ptr) === 'VOID' && ($ph = gedimport_child($as, 'PHRASE')) ? trim($unescape($ph->value)) : '';
                if ($free !== '' && function_exists('rs_import_asso') && ($rid = rs_import_asso($pdo, $pid, null, $free, $rawRole, $asNote))) { $cite($as, 'relation', $rid); $stats['relations'] = ($stats['relations'] ?? 0) + 1; }
                continue;
            }
            if ($wid === $pid) { continue; }
            $role = $rawRole !== '' ? $roleFr($rawRole) : 'Relation';
            $bapt = null;
            if (preg_match('/parrain|marraine/i', $role) && !preg_match('/hors acte/i', $role)) {
                $q = $pdo->prepare("SELECT e.id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag IN ('BAPM','CHR') ORDER BY e.id LIMIT 1"); $q->execute([$pid]); $bapt = $q->fetchColumn() ?: null;
            }
            if ($bapt) { $insertWitness->execute([(int) $bapt, $wid, $role, 0]); $stats['witnesses']++; }
            elseif (function_exists('rs_import_asso')) { if ($rid = rs_import_asso($pdo, $pid, (int) $wid, '', $rawRole, $asNote)) { $cite($as, 'relation', $rid); $stats['relations'] = ($stats['relations'] ?? 0) + 1; } }
            else { $nm = $pdo->prepare("SELECT trim(coalesce(first_name,'')||' '||upper(coalesce(last_name,''))) FROM persons WHERE id=?"); $nm->execute([$wid]); $assoNote[] = $role . ' : ' . ($nm->fetchColumn() ?: 'Personne sans nom'); } // (le nom, jamais « fiche n° N »)
        }
        if ($assoNote) { $insertNote->execute(['person', $pid, 'Liens avec d’autres personnes', implode("\n", $assoNote)]); $stats['notes']++; $stats['notes_extra']++; }
        // coordonnées (MyHeritage, Ancestry : EMAIL, PHON, WWW) : gardées dans une note
        $contact = [];
        foreach (['EMAIL' => 'Courriel', '_EMAIL' => 'Courriel', 'PHON' => 'Téléphone', 'WWW' => 'Site', '_URL' => 'Lien'] as $ct => $cl) { foreach (gedimport_children($rec, $ct) as $cn) { if (trim($cn->value) !== '') { $contact[] = $cl . ' : ' . trim($unescape($cn->value)); } } }
        if ($contact) { $insertNote->execute(['person', $pid, 'Coordonnées', implode("\n", $contact)]); $stats['notes']++; $stats['notes_extra']++; }
        gedimport_vendor_extras($pdo, $rec, $pid, $stats, $applyLabels, $insertNote, $unescape, $isEventNode, $personTags);
        $cite($rec, 'person', $pid);
        $linkMedia($rec, 'person', $pid);
        $applyLabels($rec, 'person', $pid);
    }

    if ($sharedImport) {
        if (!function_exists('evp_gedcom_import_regroup')) { require_once __DIR__ . '/evenements_partages.php'; }
        evp_gedcom_import_regroup($pdo, $sharedImport, $stats);
    }

    // Familles, enfants (avec adoptions) et événements familiaux
    $insertFamily = $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)');
    $insertChild = $pdo->prepare('INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2,position) VALUES(?,?,?,?,?)');
    $relation = static fn(string $v): string => match (true) {
        (bool) preg_match('/adopt/i', $v) => 'adopted',
        (bool) preg_match('/foster|nourric|accueil/i', $v) => 'foster',
        (bool) preg_match('/step|beau|belle/i', $v) => 'step',
        default => 'biological',
    };
    $pediByChild = [];
    // enfants cités par la famille (CHIL) ; un enfant relié seulement par son FAMC (sans CHIL dans la famille) est relié quand même
    $chilOf = [];
    foreach ($records as $rec) {
        if ($rec->tag !== 'FAM') { continue; }
        foreach (gedimport_children($rec, 'CHIL') as $chil) { $chilOf[(string) $rec->xref][trim($chil->value, '@ ')] = true; }
    }
    $famcOnly = [];
    foreach ($records as $rec) {
        if ($rec->tag !== 'INDI') { continue; }
        $fil = ($f = gedimport_child($rec, '_FIL')) ? $relation($f->value) : 'biological';
        foreach (gedimport_children($rec, 'FAMC') as $famc) {
            $pedi = ($p = gedimport_child($famc, 'PEDI')) ? $relation($p->value) : $fil;
            $famXref = trim($famc->value, '@ ');
            $pediByChild[$rec->xref][$famXref] = $pedi;
            if ($famXref !== '' && !isset($chilOf[$famXref][(string) $rec->xref])) { $famcOnly[$famXref][(string) $rec->xref] = true; }
        }
    }
    $stats['famc_only_links'] = 0;
    // Liens qui feraient une boucle (quelqu'un parent de lui-même, ou ancêtre de son propre parent) : ignorés et comptés
    $parentsOf = [];
    $isAncestor = static function (int $ancestor, int $person) use (&$parentsOf): bool {
        $seen = []; $stack = [$person];
        while ($stack) {
            $cur = array_pop($stack);
            foreach ($parentsOf[$cur] ?? [] as $p) {
                if ($p === $ancestor) { return true; }
                if (!isset($seen[$p])) { $seen[$p] = true; $stack[] = $p; }
            }
        }
        return false;
    };
    $nameOf = static function (int $id) use ($pdo): string {
        $s = $pdo->prepare("SELECT trim(COALESCE(first_name,'')||' '||COALESCE(last_name,'')) FROM persons WHERE id=?"); $s->execute([$id]);
        return (string) $s->fetchColumn() ?: 'Personne sans nom'; // (jamais « fiche #N »)
    };
    foreach ($records as $rec) {
        if ($rec->tag !== 'FAM') { continue; }
        $husb = ($h = gedimport_child($rec, 'HUSB')) ? ($personMap[trim($h->value, '@ ')] ?? null) : null;
        $wife = ($w = gedimport_child($rec, 'WIFE')) ? ($personMap[trim($w->value, '@ ')] ?? null) : null;
        if ($husb !== null && $husb === $wife) {
            $stats['loops_skipped']++; $stats['warnings'][] = 'Famille ' . $rec->xref . ' : ' . $nameOf($husb) . ' était à la fois mari et femme ; gardé une seule fois.';
            $wife = null;
        }
        $insertFamily->execute([$husb, $wife]);
        $fid = (int) $pdo->lastInsertId();
        $rec->lcFid = $fid;
        if (isset($familyMap[(string) $rec->xref])) { $dupFam[(string) $rec->xref] = ($dupFam[(string) $rec->xref] ?? 1) + 1; } else { $familyMap[(string) $rec->xref] = $fid; }
        $stats['families']++;
        $position = 0;
        $kids = array_map(static fn($c) => [trim($c->value, '@ '), $c], gedimport_children($rec, 'CHIL'));
        foreach (array_keys($famcOnly[(string) $rec->xref] ?? []) as $x) { $kids[] = [(string) $x, null]; }
        unset($famcOnly[(string) $rec->xref]); // deux familles au même identifiant : la première seulement, sinon l'enfant aurait deux couples de parents
        $linked = [];
        foreach ($kids as [$xref, $chil]) {
            if (!isset($personMap[$xref])) { continue; }
            $childId = $personMap[$xref];
            if (isset($linked[$childId])) { continue; } // cité deux fois par la même famille
            $linked[$childId] = true;
            if ($chil === null) { $stats['famc_only_links']++; }
            $loop = false;
            foreach ([$husb, $wife] as $parent) {
                if ($parent !== null && ($parent === $childId || $isAncestor($childId, $parent))) { $loop = true; }
            }
            if ($loop) {
                $stats['loops_skipped']++;
                if (count($stats['warnings']) < 50) { $stats['warnings'][] = 'Famille ' . $rec->xref . ' : lien enfant ignoré pour ' . $nameOf($childId) . ' (il serait son propre ancêtre).'; }
                continue;
            }
            foreach ([$husb, $wife] as $parent) { if ($parent !== null) { $parentsOf[$childId][] = $parent; } }
            $base = $pediByChild[$xref][(string) $rec->xref] ?? 'biological';
            $r1 = ($chil && ($n = gedimport_child($chil, '_FREL'))) ? $relation($n->value) : $base;
            $r2 = ($chil && ($n = gedimport_child($chil, '_MREL'))) ? $relation($n->value) : $base;
            $insertChild->execute([$fid, $personMap[$xref], $r1, $r2, $position++]);
            $stats['children_links']++;
        }
        foreach ($rec->children as $c) {
            if ($c->tag === 'NOTE') {
                [$nt, $body] = $noteParts($c);
                if ($body !== '' || $nt !== '') { $insertNote->execute(['family', $fid, $nt, $body]); $stats['notes']++; }
            } elseif ($isEventNode($c, $familyTags)) {
                $importEvent($c, 'family', null, $fid);
            }
        }
        $cite($rec, 'family', $fid);
        $linkMedia($rec, 'family', $fid);
        $applyLabels($rec, 'family', $fid);
    }

    foreach ($dupXref as $x => $others) {
        if (count($stats['warnings']) >= 60) { break; }
        $n = count($others) + 1;
        $stats['warnings'][] = $n . ' fiches ont le même identifiant @' . $x . '@ (' . $firstName[$x] . ', ' . implode(', ', array_slice($others, 0, 3)) . ') : toutes sont gardées, chacune avec ses événements ; les familles qui citent @' . $x . '@ sont reliées à la première (' . $firstName[$x] . '). Vérifie les autres.';
    }
    if ($dupXref) { $stats['duplicate_xrefs'] = count($dupXref); }
    foreach ($dupFam as $x => $n) {
        if ($x === '' || count($stats['warnings']) >= 60) { continue; }
        $stats['warnings'][] = $n . ' familles ont le même identifiant @' . $x . '@ : toutes sont gardées ; un enfant qui ne cite cet identifiant que depuis sa fiche est relié à la première. Vérifie les autres.';
    }
    if ($stats['famc_only_links'] > 0) {
        $n = $stats['famc_only_links'];
        $stats['warnings'][] = $n < 2
            ? '1 enfant n’était relié à sa famille que depuis sa propre fiche (FAMC, sans CHIL dans la famille) : la filiation a été reprise.'
            : $n . ' enfants n’étaient reliés à leur famille que depuis leur propre fiche (FAMC, sans CHIL dans la famille) : les filiations ont été reprises.';
    }
    // photos et documents en ligne (Ancestry, MyHeritage…) : jamais téléchargés, gardés comme liens dans une note de la fiche
    $site = ($stats['producer_label'] ?? '') !== '' ? ' (' . $stats['producer_label'] . ')' : '';
    foreach ($remoteLinks as $key => $links) {
        [$et, $eid] = explode(':', $key);
        $body = implode("\n", array_map(static fn($u, $t) => ($t !== '' ? $t . ' : ' : '') . $u, array_keys($links), array_values($links)));
        $insertNote->execute([$et, (int) $eid, '🔗 Médias en ligne' . $site . ' — non téléchargés', $body]);
        $stats['media_links'] += count($links); $stats['notes']++; $stats['notes_extra']++;
    }
    // médias des sources (« 0 @S1@ SOUR / 1 OBJE @M1@ ») : reliés à la source
    foreach ($records as $rec) {
        if ($rec->tag === 'SOUR' && $rec->xref && isset($sourceMap[$rec->xref]) && gedimport_child($rec, 'OBJE')) { $linkMedia($rec, 'source', $sourceMap[$rec->xref]); }
    }
    $stats['places'] = count(array_unique($placeCache));
    $stats['repositories'] = count($repoSeen);
    $stats['media_remote'] = count($remoteSeen);
    $pdo->exec("UPDATE persons SET living_status='deceased' WHERE living_status='unknown' AND id IN (SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('DEAT','BURI','CREM'))");
    // personne de départ (Sosa 1) : dans une base vide, celle que le fichier désigne (en-tête, numéro Sosa 1), sinon celle
    // qui a le plus d'ancêtres, sinon la première ; dans une base qui avait déjà des fiches, celle d'avant est gardée (et la
    // personne n°1 du fichier est proposée, si elle est autre)
    if ($personMap) {
        $pick = gedimport_pick_start($records, $byXref, $personMap);
        $label = static function (int $id) use ($pdo): string {
            $s = $pdo->prepare("SELECT trim(COALESCE(first_name,'')||' '||upper(COALESCE(last_name,''))) FROM persons WHERE id=?"); $s->execute([$id]);
            return trim((string) $s->fetchColumn()) ?: 'sans nom';
        };
        if ($personsBefore === 0) {
            $pick ??= ['pid' => (int) reset($personMap), 'why' => 'first'];
            $pdo->prepare('UPDATE persons SET is_start=CASE WHEN id=? THEN 1 ELSE 0 END WHERE is_start=1 OR id=?')->execute([$pick['pid'], $pick['pid']]);
            $stats['start_person'] = ['id' => $pick['pid'], 'name' => $label($pick['pid']), 'why' => $pick['why']];
        } else {
            $kept = (int) $pdo->query('SELECT id FROM persons ORDER BY is_start DESC, id LIMIT 1')->fetchColumn();
            if ($kept) { $stats['start_kept'] = ['id' => $kept, 'name' => $label($kept)]; }
            // le même fichier importé deux fois : sa personne n°1 est le double de celle de la base, rien à proposer
            if ($pick && $pick['why'] !== 'first' && $pick['pid'] !== $kept && $label($pick['pid']) !== ($stats['start_kept']['name'] ?? '')) { $stats['start_suggested'] = ['id' => $pick['pid'], 'name' => $label($pick['pid']), 'why' => $pick['why']]; }
        }
    }
    gedimport_rebuild_search($pdo);
    // 📝 notes accrochées ailleurs que sur une fiche ou un événement, et ce qui a été réparé (lib/gedcom_notes.php)
    $extraNote = static function (string $type, int $id, string $title, string $body) use ($insertNote, &$stats): void { $insertNote->execute([$type, $id, $title, $body]); $stats['notes']++; $stats['notes_extra']++; };
    gedcom_loose_notes($records, $personMap, $noteText, $textOf, $noteParts, $extraNote);
    foreach ($mediaNotes as $at => $list) { [$type, $id] = explode(':', $at); $extraNote($type, (int) $id, i18n_t('Photos et documents à retrouver'), implode("\n", $list)); }
    if ($html) { $stats['warnings'][] = count($html) > 1 ? i18n_t('{n} textes écrits en HTML par l’autre logiciel ont été remis en texte simple.', ['n' => count($html)]) : i18n_t('1 texte écrit en HTML par l’autre logiciel a été remis en texte simple.'); }
    if ($mended) { $stats['warnings'][] = $mended > 1 ? i18n_t('{n} lignes étaient coupées entre deux mots sans leur espace (un défaut de l’autre logiciel) : l’espace a été remise.', ['n' => $mended]) : i18n_t('1 ligne était coupée entre deux mots sans son espace (un défaut de l’autre logiciel) : l’espace a été remise.'); }
    // 🔎 « Ce qui s'est bien passé » / « Ce qui n'a pas été repris » (lib/gedcom_rapport.php)
    // 🔁 ce que l'import ne lit pas, gardé entier pour être rendu à l'export (lib/gedcom_brut.php)
    try { gedraw_collect($pdo, $records, ['I' => $personMap, 'F' => $familyMap, 'S' => $sourceMap, 'M' => $mediaMap], (string) ($stats['producer'] ?? ''), $stats); } catch (Throwable) {}
    try { $stats['report'] = gedcom_import_report($content, $records, $stats); } catch (Throwable) {}
    $stats['two_digit'] = dd2_list($pdo, $lastEvent);
    return ['format' => 'gedcom'] + $stats;
}

/**
 * La personne de départ (Sosa 1) d'un fichier GEDCOM, ou null :
 *  1) désignée dans l'en-tête : « 1 _ROOT @I1@ » (Family Historian, et LCNDA à l'export), « 1 _HOME @I1@ » (Ahnenblatt),
 *     « 1 _HME @I1@ » (GEDitCOM) ;
 *  2) la fiche dont le numéro Sosa vaut 1 : « 1 _SOSA 1 », « 1 _SOSAN 00001+ », « 1 _SOSADABOVILLE 1 G1 » (Ancestris) ;
 *  3) sinon, parmi les fiches sans enfant, celle qui a le plus d'ancêtres dans le fichier ; à égalité, la première du
 *     fichier (sur Geneanet, le propriétaire de l'arbre vient avant ses frères et sœurs, pas forcément le plus jeune).
 * Geneanet (export GeneWeb) n'écrit aucune marque et met souvent le père avant la personne : prendre « la première
 * fiche » faisait du père le Sosa 1 (ticket #7).
 * Une marque qui désigne une famille ou une fiche absente est ignorée.
 */
function gedimport_pick_start(array $records, array $byXref, array $personMap): ?array
{
    $ok = static fn(string $x) => $x !== '' && isset($personMap[$x]);
    $ptr = static fn(stdClass $n): string => preg_match('/^\s*@([^@]+)@\s*$/', (string) $n->value, $m) ? $m[1] : '';
    foreach ($records as $rec) {
        if ($rec->tag !== 'HEAD') { continue; }
        foreach (['_ROOT', '_HOME', '_HME'] as $t) {
            foreach (gedimport_children($rec, $t) as $n) { $x = $ptr($n); if ($ok($x)) { return ['xref' => $x, 'pid' => $personMap[$x], 'why' => 'header']; } }
        }
    }
    foreach ($records as $rec) {
        if ($rec->tag !== 'INDI' || !$ok((string) $rec->xref) || $personMap[$rec->xref] !== ($rec->lcPid ?? $personMap[$rec->xref])) { continue; }
        foreach (['_SOSA', 'SOSA', '_SOSAN', '_SOSADABOVILLE'] as $t) {
            $n = gedimport_child($rec, $t);
            if ($n && preg_match('/^\s*0*1[+\-]?(\s|$)/', (string) $n->value)) { return ['xref' => $rec->xref, 'pid' => $personMap[$rec->xref], 'why' => 'sosa']; }
        }
    }
    // parents de chaque fiche (par les CHIL des familles et par les FAMC des fiches), et fiches qui ont des enfants
    $parents = []; $hasChild = [];
    $add = static function (string $kid, array $hw) use (&$parents, &$hasChild): void {
        foreach ($hw as $x) { if ($x !== $kid && !in_array($x, $parents[$kid] ?? [], true)) { $parents[$kid][] = $x; $hasChild[$x] = true; } }
    };
    $couple = static function (stdClass $fam) use ($ok, $ptr): array {
        $hw = [];
        foreach ($fam->children as $c) { if (($c->tag === 'HUSB' || $c->tag === 'WIFE') && $ok($x = $ptr($c))) { $hw[] = $x; } }
        return $hw;
    };
    foreach ($records as $rec) {
        if ($rec->tag === 'FAM') {
            $hw = $couple($rec);
            foreach ($rec->children as $c) { if ($c->tag === 'CHIL' && $ok($k = $ptr($c))) { $add($k, $hw); } }
        } elseif ($rec->tag === 'INDI' && $ok((string) $rec->xref)) {
            foreach ($rec->children as $c) { if ($c->tag === 'FAMC' && ($fam = $byXref[$ptr($c)] ?? null) && $fam->tag === 'FAM') { $add($rec->xref, $couple($fam)); } }
        }
    }
    if (!$parents) { return null; }
    // 🐘 un budget de pas : sur un très gros fichier (beaucoup de fiches sans enfant, des lignées très longues), la recherche
    // s'arrête avec la meilleure trouvée jusque-là
    $best = null; $budget = 4_000_000;
    foreach ($records as $i => $rec) {
        if ($rec->tag !== 'INDI' || !$ok((string) $rec->xref) || isset($hasChild[$rec->xref]) || !isset($parents[$rec->xref])) { continue; }
        $seen = []; $todo = $parents[$rec->xref];
        while ($todo && $budget-- > 0) { $x = array_pop($todo); if (isset($seen[$x])) { continue; } $seen[$x] = true; foreach ($parents[$x] ?? [] as $y) { if (!isset($seen[$y])) { $todo[] = $y; } } }
        $key = [count($seen), -$i];
        if (!$best || $key > $best['key']) { $best = ['key' => $key, 'xref' => $rec->xref]; }
        if ($budget <= 0) { break; }
    }
    return $best ? ['xref' => $best['xref'], 'pid' => $personMap[$best['xref']], 'why' => 'ancestors'] : null;
}

/**
 * Particularités des autres logiciels sur une fiche (tests/fixtures/autres-logiciels/*.ged) :
 *  - Wikidata : « 1 _WIKIDATA Q42 » ou « 1 EXID Q42 / 2 TYPE http://www.wikidata.org/entity/ » → persons.wikidata_id ;
 *  - fiche privée : « _PRIV Y » / « _PRIVATE » (Legacy, Ancestral Quest, Brother's Keeper, PAF) → confidentielle ;
 *  - Family Historian « _FLGS » (__PRIVATE, __LIVING, autres drapeaux → étiquettes « Family Historian : … ») ;
 *  - Legacy « _TAG » … « _TAG9 » → étiquettes « Legacy : marque n » ; webtrees « _TODO » → note « À faire » ;
 *  - toute autre balise « _XXX » simple d'un de ces logiciels → gardée dans une note « Données propres à … ».
 */
function gedimport_vendor_extras(PDO $pdo, stdClass $rec, int $pid, array &$stats, callable $applyLabels, PDOStatement $insertNote, callable $unescape, callable $isEventNode, array $personTags): void
{
    $vendors = ['family_historian', 'ancestral_quest', 'reunion', 'legacy', 'genopro', 'wikitree', 'geni', 'ancestris', 'webtrees', 'brothers_keeper', 'paf', 'geneweb'];
    $catchAll = in_array($stats['producer'] ?? '', $vendors, true);
    $priv = false; $living = false; $labels = []; $todo = []; $extra = [];
    $mk = static function (string $tag, string $value): stdClass { $n = new stdClass(); $n->tag = $tag; $n->value = $value; $n->children = []; $n->level = 1; $n->xref = null; return $n; };
    foreach ($rec->children as $c) {
        $t = $c->tag; $v = trim($unescape(gedimport_text($c)));
        if ($t === '_WIKIDATA' || ($t === 'EXID' && ($ty = gedimport_child($c, 'TYPE')) && str_contains(strtolower($ty->value), 'wikidata'))) {
            if (preg_match('/^(?:https?:\/\/www\.wikidata\.org\/(?:entity|wiki)\/)?(Q\d{1,12})$/', $v, $m)) { try { $pdo->prepare('UPDATE persons SET wikidata_id=? WHERE id=?')->execute([$m[1], $pid]); $stats['wikidata'] = ($stats['wikidata'] ?? 0) + 1; } catch (Throwable) {} }
            continue;
        }
        if ($t === '_PRIV' || $t === '_PRIVATE') { if ($v === '' || preg_match('/^(y|yes|1|true|oui)$/i', $v)) { $priv = true; } continue; }
        if ($t === '_FLGS') {
            foreach ($c->children as $fl) {
                $name = trim(str_replace('_', ' ', ltrim($fl->tag, '_')));
                if (stripos($fl->tag, 'PRIVATE') !== false) { $priv = true; }
                elseif (stripos($fl->tag, 'LIVING') !== false) { $living = true; }
                elseif ($name !== '') { $labels[] = 'Family Historian : ' . mb_convert_case(mb_strtolower($name), MB_CASE_TITLE); }
            }
            continue;
        }
        if (preg_match('/^_TAG(\d?)$/', $t, $m)) { if ($v === '' || preg_match('/^(y|yes|1|true)$/i', $v)) { $labels[] = 'Legacy : marque ' . ($m[1] !== '' ? $m[1] : '1'); } continue; }
        if ($t === '_TODO') { $todo[] = $v !== '' ? $v : 'À faire'; continue; }
        if ($catchAll && $t !== '' && $t[0] === '_' && $v !== '' && !preg_match('/^_NOTES?$/', $t) && !in_array($t, GEDCOM_STRUCTURAL_TAGS, true) && !in_array($t, GEDCOM_VENDOR_EVENT_TAGS, true) && !$isEventNode($c, $personTags)) {
            $extra[] = $t . ' : ' . mb_substr($v, 0, 500);
        }
    }
    if ($priv) { $pdo->prepare('UPDATE persons SET is_private=1 WHERE id=?')->execute([$pid]); $stats['private_marked'] = ($stats['private_marked'] ?? 0) + 1; }
    if ($living) { $pdo->prepare("UPDATE persons SET living_status='living' WHERE id=?")->execute([$pid]); }
    if ($labels) { $holder = $mk('_X', ''); foreach (array_unique($labels) as $l) { $holder->children[] = $mk('_LABEL', $l); } $applyLabels($holder, 'person', $pid); }
    if ($todo) { $insertNote->execute(['person', $pid, 'À faire', implode("\n", $todo)]); $stats['notes']++; $stats['notes_extra'] = ($stats['notes_extra'] ?? 0) + 1; }
    if ($extra) { $insertNote->execute(['person', $pid, 'Données propres à ' . (($stats['producer_label'] ?? '') ?: 'l’autre logiciel'), implode("\n", array_slice($extra, 0, 60))]); $stats['notes']++; $stats['notes_extra'] = ($stats['notes_extra'] ?? 0) + 1; $stats['vendor_notes'] = ($stats['vendor_notes'] ?? 0) + 1; }
}

/**
 * Personnes à masquer dans un export « pour partager » : id => 'living' | 'private'.
 * Confidentielle (is_private) ; vivante déclarée ; ou probablement vivante : ni décès ni inhumation, et née il y a moins de
 * 100 ans (naissance estimée, si elle manque, d'après ses actes et ses proches) ; ou décédée depuis l'année limite du mode
 * confidentialité. La règle est écrite une seule fois : lib/vivants.php.
 */
function gedcom_share_hidden(PDO $pdo, array $persons, array $families): array
{
    require_once __DIR__ . '/vivants.php';
    return vivants_hidden($pdo, $persons, export_death_cutoff_year());
}

/**
 * Personnes d'une branche à exporter (null = toute la base) :
 *  - branch_mode=ascendants&branch_person=ID[&branch_generations=N] : la personne et ses ascendants ;
 *  - branch_mode=descendants&branch_person=ID[&branch_partner=ID][&branch_spouses=0] : le couple, ses descendants
 *    et (par défaut) les conjoints des descendants.
 */
function gedcom_branch_ids(PDO $pdo): ?array
{
    $base = gedcom_branch_ids_base($pdo);
    $crit = gedcom_criteria_ids($pdo);
    $ids = $crit === null ? $base : ($base === null ? $crit : array_intersect_key($base, $crit));
    require_once __DIR__ . '/vivants.php';
    if (export_sauf() === null) { return $ids; }
    // &sauf= / &seul= : sans la fiche qui bloque l'export (lib/export_diag.php)
    $ids ??= array_fill_keys(array_map('intval', $pdo->query('SELECT id FROM persons')->fetchAll(PDO::FETCH_COLUMN)), true);
    return array_filter($ids, static fn($id) => !export_sauf((int) $id), ARRAY_FILTER_USE_KEY);
}

/**
 * « ＋ Ajouter un critère » dans les exports : crit = {"match":"all|any","rules":[…]} (le format commun, lib/my_lists.php) ;
 * null = pas de critère. Vérifié strictement (422). « Pour partager » s'applique ensuite comme d'habitude (vivants, confidentiels).
 */
function gedcom_criteria_ids(PDO $pdo): ?array
{
    if (!function_exists('criteria_ids_from_param')) { require_once __DIR__ . '/my_lists.php'; }
    return criteria_ids_from_param($pdo, $_GET['crit'] ?? '');
}

/** la branche seule (branch_mode, branch_person…) */
function gedcom_branch_ids_base(PDO $pdo): ?array
{
    $mode = (string) ($_GET['branch_mode'] ?? '');
    $person = (int) ($_GET['branch_person'] ?? 0);
    // ⤓ « Télécharger » commun (assets/js/heritage-tresors-t4-formats.js) : une liste de personnes (branch_ids=1,2,3 ; « pour partager » s'applique ensuite)
    if ($mode === 'ids') { $ids = array_filter(array_map('intval', array_slice(explode(',', (string) ($_GET['branch_ids'] ?? '')), 0, 5000)), static fn($x) => $x > 0); return $ids ? array_fill_keys($ids, true) : [0 => true]; }
    if (!in_array($mode, ['ascendants', 'descendants', 'person', 'famille'], true) || $person <= 0) { return null; }
    // ⤓ la fiche d'une personne (assets/js/app-fiche-exports.js) : elle seule, ou avec ses parents, conjoints et enfants
    if ($mode === 'person') { return [$person => true]; }
    if ($mode === 'famille') {
        $keep = [$person => true];
        $s = $pdo->prepare('SELECT f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=?
            UNION ALL SELECT partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=?');
        $s->execute([$person, $person, $person]);
        foreach ($s->fetchAll(PDO::FETCH_NUM) as [$a, $b]) { foreach ([(int) $a, (int) $b] as $x) { if ($x > 0) { $keep[$x] = true; } } }
        $c = $pdo->prepare('SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id=? OR f.partner2_id=?');
        $c->execute([$person, $person]);
        foreach ($c->fetchAll(PDO::FETCH_COLUMN) as $x) { $keep[(int) $x] = true; }
        return $keep;
    }
    $generations = max(1, min(60, (int) ($_GET['branch_generations'] ?? 60)));
    if ($mode === 'ascendants') { return h_ancestors($pdo, $person, $generations); }
    $partner = (int) ($_GET['branch_partner'] ?? 0);
    $spouses = ($_GET['branch_spouses'] ?? '1') !== '0';
    if (!$partner) { return h_descendants($pdo, [$person], $generations, $spouses); }
    // Descendants de CE couple seulement (pas les enfants d'une autre union de l'un des deux)
    $stmt = $pdo->prepare('SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE (f.partner1_id=? AND f.partner2_id=?) OR (f.partner1_id=? AND f.partner2_id=?)');
    $stmt->execute([$person, $partner, $partner, $person]);
    $children = array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
    $keep = $children ? h_descendants($pdo, $children, $generations - 1, $spouses) : [];
    return $keep + [$person => true, $partner => true];
}
