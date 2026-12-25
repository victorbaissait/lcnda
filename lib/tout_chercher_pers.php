<?php
declare(strict_types=1);

/*
 * 🔎 Tout chercher : les critères du lot « pers » (inclus par lib/tout_chercher.php), branchés comme les autres
 * (barre « clé:valeur » → tc_apply_fields → $o['f'] → un filtre SQL par sorte ; une sorte sans le filtre est laissée de côté).
 *
 *  Où chercher     dans:cartes (Mes cartes, diagrammes, cartes anciennes) · dans:trésors (trésors de la famille, Mes trésors)
 *                  · dans:corbeille (diagrammes, cartes, couches, éléments de l'Atelier, dossiers et actes de succession jetés)
 *                  · champ:nom|prénom|métier|note|lieu|titre (les mots cherchés seulement dans ce champ)
 *  Lire les mots   lire:fautes (noms à une ou deux lettres près, Levenshtein sur les mots des noms : rfr_names)
 *                  · lire:prénoms (Jean ≈ Jehan, Johannes… : la table des prénoms de lib/recherche_fr.php)
 *                  · lire:anciens-noms (place_former_names, places.alternate_names, events.former_place_name)
 *                  · proche:5 (les mots cherchés à 5 mots au plus l'un de l'autre, dans le même texte)
 *  Parmi           cousins:"…" · lignée-père:"…" · lignée-mère:"…" · contemporains:"…" · même-lieu:"…"
 *  Quand           mois:mai · jour:dimanche · saison:hiver · calendrier:républicain (sur la date des événements, sort_date grégorien ;
 *                  avec événement:… seulement cette sorte d'événement)
 *  Âges            écart-âge:10.. · durée-mariage:40.. · délai-baptême:0..3 (jours) · âge-mère:..18 · âge-père:50..
 *  Consultation (kiosque) : ces trois parties ne sont jamais montrées ; le reste suit les règles de Tout chercher (temp.tc_hide).
 *  Rien de ce qui est tapé n'entre dans le SQL : nombres nettoyés, mots en paramètres liés.
 */

/** les options de lecture : elles élargissent les mots, elles ne filtrent rien (pas des critères « en service ») */
const TCP_PASSIVE = ['lfautes', 'lprenoms', 'lanciens'];
const TCP_WHO = ['cousins', 'ligneepere', 'ligneemere', 'contemporains', 'memelieu'];
const TCP_RANGE = ['ecartage', 'dureemariage', 'delaibapteme', 'agemere', 'agepere'];
const TCP_DATE = ['mois', 'jour', 'saison', 'calendrier'];
const TCP_CHAMPS = ['nom', 'prenom', 'metier', 'note', 'lieu', 'titre'];
const TCP_MONTHS = ['janvier' => 1, 'janv' => 1, 'jan' => 1, 'fevrier' => 2, 'fevr' => 2, 'fev' => 2, 'mars' => 3, 'avril' => 4, 'avr' => 4, 'mai' => 5, 'juin' => 6, 'juillet' => 7, 'juil' => 7,
    'aout' => 8, 'septembre' => 9, 'sept' => 9, 'octobre' => 10, 'oct' => 10, 'novembre' => 11, 'nov' => 11, 'decembre' => 12, 'dec' => 12];
const TCP_DAYS = ['dimanche' => 0, 'dim' => 0, 'lundi' => 1, 'lun' => 1, 'mardi' => 2, 'mar' => 2, 'mercredi' => 3, 'mer' => 3, 'jeudi' => 4, 'jeu' => 4, 'vendredi' => 5, 'ven' => 5, 'samedi' => 6, 'sam' => 6];
const TCP_SEASONS = ['hiver' => [12, 1, 2], 'printemps' => [3, 4, 5], 'ete' => [6, 7, 8], 'automne' => [9, 10, 11]];
const TCP_CALS = ['republicain' => 'republican', 'revolutionnaire' => 'republican', 'julien' => 'julian', 'gregorien' => 'gregorian', 'hebraique' => 'hebrew', 'hebreu' => 'hebrew', 'musulman' => 'islamic', 'hegirien' => 'islamic'];

/** les clés de la barre (écrites sans accents) → la clé */
function tcp_bar_keys(): array
{
    return ['cousins' => 'cousins', 'cousin' => 'cousins', 'lignee-pere' => 'ligneepere', 'ligneepere' => 'ligneepere', 'lignee-mere' => 'ligneemere', 'ligneemere' => 'ligneemere',
        'contemporains' => 'contemporains', 'contemporain' => 'contemporains', 'meme-lieu' => 'memelieu', 'memelieu' => 'memelieu',
        'mois' => 'mois', 'jour' => 'jour', 'saison' => 'saison', 'calendrier' => 'calendrier',
        'ecart-age' => 'ecartage', 'ecartage' => 'ecartage', 'duree-mariage' => 'dureemariage', 'dureemariage' => 'dureemariage', 'delai-bapteme' => 'delaibapteme', 'delaibapteme' => 'delaibapteme',
        'age-mere' => 'agemere', 'agemere' => 'agemere', 'age-pere' => 'agepere', 'agepere' => 'agepere', 'champ' => 'champ', 'proche' => 'proche', 'lire' => 'lire'];
}

/** une liste « mai+juin », « 5..7 », « 12,1 » → des nombres de 1 à $max (noms lus dans $names) */
function tcp_list(string $fv, array $names, int $min, int $max): array
{
    $out = [];
    foreach (preg_split('/[+,;\s]+/u', $fv) ?: [] as $w) {
        $w = trim($w, ". "); if ($w === '') { continue; }
        if (isset($names[$w])) { $out[] = $names[$w]; continue; }
        if (preg_match('/^(\d{1,2})\.\.(\d{1,2})$/', $w, $m)) { for ($i = (int) $m[1]; $i <= (int) $m[2]; $i++) { $out[] = $i; } continue; }
        if (preg_match('/^\d{1,2}$/', $w)) { $out[] = (int) $w; }
    }
    return array_values(array_unique(array_filter($out, static fn($n) => $n >= $min && $n <= $max)));
}

/** un « clé:valeur » de la barre → $o ; false : la clé n'est pas d'ici */
function tcp_apply_field(array &$o, string $k, string $v, string $fv): bool
{
    switch ($k) {
        case 'cousins': case 'ligneepere': case 'ligneemere': case 'contemporains': case 'memelieu':
            if ($v !== '') { $o['f'][$k] = mb_substr($v, 0, 120); }
            return true;
        case 'mois': if ($l = tcp_list($fv, TCP_MONTHS, 1, 12)) { $o['f']['mois'] = $l; } return true;
        case 'jour': $l = tcp_list($fv, TCP_DAYS, 0, 6); if ($fv === '7') { $l = [0]; } if ($l) { $o['f']['jour'] = $l; } return true;
        case 'saison': $l = []; foreach (preg_split('/[+,]/', $fv) ?: [] as $w) { if (isset(TCP_SEASONS[trim($w)])) { $l[] = trim($w); } } if ($l) { $o['f']['saison'] = array_values(array_unique($l)); } return true;
        case 'calendrier': if (isset(TCP_CALS[$fv])) { $o['f']['calendrier'] = TCP_CALS[$fv]; } return true;
        case 'ecartage': case 'dureemariage': case 'delaibapteme': case 'agemere': case 'agepere':
            if (($r = tc_range((string) preg_replace('/\s*(ans?|jours?|j)$/u', '', $fv))) !== null) { $o['f'][$k] = $r; }
            return true;
        case 'champ': $m = ['nom' => 'nom', 'noms' => 'nom', 'prenom' => 'prenom', 'prenoms' => 'prenom', 'metier' => 'metier', 'metiers' => 'metier', 'note' => 'note', 'notes' => 'note',
                'lieu' => 'lieu', 'lieux' => 'lieu', 'titre' => 'titre', 'titres' => 'titre'];
            if (isset($m[$fv])) { $o['f']['champ'] = $m[$fv]; } return true;
        case 'proche': if (preg_match('/^\d{1,2}$/', $fv)) { $o['f']['proche'] = max(1, min(50, (int) $fv)); } return true;
        case 'lire': $m = ['fautes' => 'lfautes', 'faute' => 'lfautes', 'orthographe' => 'lfautes', 'prenoms' => 'lprenoms', 'prenom' => 'lprenoms', 'variantes-prenoms' => 'lprenoms',
                'anciens-noms' => 'lanciens', 'anciens-lieux' => 'lanciens', 'anciens' => 'lanciens'];
            if (isset($m[$fv])) { $o['f'][$m[$fv]] = 1; } return true;
    }
    return false;
}

/** les critères « pers » envoyés ou lus, nettoyés (jamais repris tels quels dans le SQL) */
function tcp_clean_f(array $f): array
{
    $out = [];
    foreach (TCP_WHO as $k) { $v = mb_substr(trim((string) (is_scalar($f[$k] ?? null) ? $f[$k] : '')), 0, 120); if ($v !== '') { $out[$k] = $v; } }
    $ints = static fn($v, int $a, int $b) => is_array($v) ? array_values(array_unique(array_filter(array_map('intval', array_filter($v, 'is_numeric')), static fn($n) => $n >= $a && $n <= $b))) : [];
    if ($l = $ints($f['mois'] ?? null, 1, 12)) { $out['mois'] = $l; }
    if ($l = $ints($f['jour'] ?? null, 0, 6)) { $out['jour'] = $l; }
    if (is_array($f['saison'] ?? null) && ($l = array_values(array_intersect(array_keys(TCP_SEASONS), $f['saison'])))) { $out['saison'] = $l; }
    if (in_array($f['calendrier'] ?? '', TCP_CALS, true)) { $out['calendrier'] = $f['calendrier']; }
    foreach (TCP_RANGE as $k) {
        $r = is_array($f[$k] ?? null) ? $f[$k] : null; if (!$r) { continue; }
        $a = is_numeric($r[0] ?? null) ? max(-99999, min(99999, (int) $r[0])) : null; $b = is_numeric($r[1] ?? null) ? max(-99999, min(99999, (int) $r[1])) : null;
        if ($a !== null && $b !== null && $a > $b) { [$a, $b] = [$b, $a]; }
        if ($a !== null || $b !== null) { $out[$k] = [$a, $b]; }
    }
    if (in_array($f['champ'] ?? '', TCP_CHAMPS, true)) { $out['champ'] = $f['champ']; }
    if (is_numeric($f['proche'] ?? null)) { $out['proche'] = max(1, min(50, (int) $f['proche'])); }
    foreach (TCP_PASSIVE as $k) { if (!empty($f[$k])) { $out[$k] = 1; } }
    return $out;
}

/** l'étiquette d'un critère « pers » ; null : pas d'ici */
function tcp_f_label(string $k, $v): ?string
{
    $rng = static function ($r, string $unit) { [$a, $b] = $r; $u = ' ' . $unit;
        if ($a !== null && $b !== null) { return $a === $b ? $a . $u : tc_t('de {a} à {b}', ['a' => $a, 'b' => $b]) . $u; }
        return $a !== null ? tc_t('au moins {n}', ['n' => $a]) . $u : tc_t('au plus {n}', ['n' => $b]) . $u; };
    $months = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    $days = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    $seasons = ['hiver' => 'hiver', 'printemps' => 'printemps', 'ete' => 'été', 'automne' => 'automne'];
    $champs = ['nom' => 'le nom', 'prenom' => 'le prénom', 'metier' => 'le métier', 'note' => 'les notes', 'lieu' => 'le lieu', 'titre' => 'le titre'];
    $cals = ['republican' => 'républicain', 'julian' => 'julien', 'gregorian' => 'grégorien', 'hebrew' => 'hébraïque', 'islamic' => 'musulman'];
    $list = static fn(array $ids, array $names) => implode(', ', array_map(static fn($i) => tc_t($names[$i] ?? (string) $i), $ids));
    return match ($k) {
        'cousins' => tc_t('cousins de {x}', ['x' => $v]), 'ligneepere' => tc_t('lignée de père en fils de {x}', ['x' => $v]),
        'ligneemere' => tc_t('lignée de mère en fille de {x}', ['x' => $v]), 'contemporains' => tc_t('contemporains de {x}', ['x' => $v]),
        'memelieu' => tc_t('même lieu que {x}', ['x' => $v]),
        'mois' => tc_t('mois : {x}', ['x' => $list($v, array_combine(range(1, 12), $months))]), 'jour' => tc_t('jour : {x}', ['x' => $list($v, $days)]),
        'saison' => tc_t('saison : {x}', ['x' => $list($v, $seasons)]), 'calendrier' => tc_t('calendrier {x}', ['x' => tc_t($cals[$v] ?? $v)]),
        'ecartage' => tc_t('écart d’âge des époux : {x}', ['x' => $rng($v, tc_t('ans'))]), 'dureemariage' => tc_t('durée du mariage : {x}', ['x' => $rng($v, tc_t('ans'))]),
        'delaibapteme' => tc_t('baptême après la naissance : {x}', ['x' => $rng($v, tc_t('jours'))]),
        'agemere' => tc_t('âge de la mère à la naissance : {x}', ['x' => $rng($v, tc_t('ans'))]), 'agepere' => tc_t('âge du père à la naissance : {x}', ['x' => $rng($v, tc_t('ans'))]),
        'champ' => tc_t('mots cherchés dans {x}', ['x' => tc_t($champs[$v] ?? $v)]), 'proche' => tc_t('mots à {n} mots au plus l’un de l’autre', ['n' => $v]),
        'lfautes' => tc_t('fautes tolérées dans les noms'), 'lprenoms' => tc_t('variantes de prénoms'), 'lanciens' => tc_t('anciens noms de lieux'),
        default => null,
    };
}

/* ═════════════════════════════ Les sortes et les filtres ═════════════════════════════ */

function tcp_birth_sql(): string
{
    return "SELECT e.person_id AS pid, min(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year>0 AND e.person_id IS NOT NULL GROUP BY e.person_id";
}

function tcp_death_sql(): string
{
    return "SELECT e.person_id AS pid, max(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.year>0 AND e.person_id IS NOT NULL GROUP BY e.person_id";
}

/** [a, b] → « expr BETWEEN a AND b » (nombres déjà nettoyés) */
function tcp_between(string $expr, array $r): string
{
    return "($expr) BETWEEN " . (int) ($r[0] ?? -999999) . ' AND ' . (int) ($r[1] ?? 999999);
}

/** la condition sur un événement (alias e) des critères Mois, Jour, Saison, Calendrier ; '' : aucun */
function tcp_event_cond(PDO $pdo, array $o): string
{
    $f = $o['f']; $c = [];
    $months = $f['mois'] ?? null;
    if (isset($f['saison'])) { $s = []; foreach ($f['saison'] as $x) { array_push($s, ...TCP_SEASONS[$x]); } $months = $months ? array_values(array_intersect($months, $s)) : $s; if (!$months) { $months = [0]; } }
    if ($months) { $c[] = "length(COALESCE(e.sort_date,''))>=7 AND CAST(substr(e.sort_date,6,2) AS INTEGER) IN (" . implode(',', array_map('intval', $months)) . ')'; }
    if (isset($f['jour'])) { $c[] = "length(COALESCE(e.sort_date,''))=10 AND CAST(strftime('%w', e.sort_date) AS INTEGER) IN (" . implode(',', array_map('intval', $f['jour'])) . ')'; }
    if (isset($f['calendrier'])) {
        $col = tc_has_col($pdo, 'events', 'date_calendar') ? "COALESCE(e.date_calendar,'gregorian')" : "'gregorian'";
        $c[] = "tcp_cal(e.date_text, $col) = " . $pdo->quote((string) $f['calendrier']);
    }
    if (!$c) { return ''; }
    if ($o['when']['type'] && $o['when']['on'] === 'event') { $c[] = 'e.event_type_id=' . (int) $o['when']['type']; }
    return implode(' AND ', $c);
}

/** le calendrier d'une date : celui choisi pour l'événement, sinon celui que son texte montre (« an III », @#DJULIAN@…) */
function tcp_cal_of(?string $text, ?string $cal): string
{
    $cal = strtolower((string) $cal);
    if ($cal !== '' && $cal !== 'gregorian') { return $cal === 'french_republican' || $cal === 'french' ? 'republican' : $cal; }
    $s = strtolower(function_exists('ascii_fold') ? ascii_fold((string) $text) : (string) $text);
    if ($s === '') { return 'gregorian'; }
    if (str_contains($s, '@#dfrench') || preg_match('/\bfrench_r\b/', $s) || preg_match('/\ban\s+([ivx]+|\d{1,2})\b/', $s)
        || preg_match('/\b(vendemiaire|brumaire|frimaire|nivose|pluviose|ventose|germinal|floreal|prairial|messidor|thermidor|fructidor)\b/', $s)) { return 'republican'; }
    if (str_contains($s, '@#djulian') || preg_match('/\bjulian\b|\bjulien\b|\bv\.\s?st\.?/', $s)) { return 'julian'; }
    if (str_contains($s, '@#dhebrew')) { return 'hebrew'; }
    return 'gregorian';
}

/** les critères d'âge (personnes) */
function tcp_age_filters(array $f): array
{
    $birth = tcp_birth_sql(); $death = tcp_death_sql(); $x = [];
    if (isset($f['ecartage'])) {
        $c = tcp_between('abs(b1.y-b2.y)', $f['ecartage']);
        $x['x_ecartage'] = "p.id IN (SELECT f.partner1_id FROM families f JOIN ($birth) b1 ON b1.pid=f.partner1_id JOIN ($birth) b2 ON b2.pid=f.partner2_id WHERE $c
            UNION SELECT f.partner2_id FROM families f JOIN ($birth) b1 ON b1.pid=f.partner1_id JOIN ($birth) b2 ON b2.pid=f.partner2_id WHERE $c)";
    }
    if (isset($f['dureemariage'])) {
        // le mariage dure jusqu'à la première mort des deux époux (les deux morts connues : sinon, on ne sait pas)
        $m = "SELECT e.family_id AS fid, min(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='MARR' AND e.year>0 AND e.family_id IS NOT NULL GROUP BY e.family_id";
        $c = tcp_between('min(d1.y, d2.y) - m.y', $f['dureemariage']) . ' AND min(d1.y, d2.y) >= m.y';
        $j = "FROM families f JOIN ($m) m ON m.fid=f.id JOIN ($death) d1 ON d1.pid=f.partner1_id JOIN ($death) d2 ON d2.pid=f.partner2_id WHERE $c";
        $x['x_dureemariage'] = "p.id IN (SELECT f.partner1_id $j UNION SELECT f.partner2_id $j)";
    }
    if (isset($f['delaibapteme'])) {
        $d = static fn(string $tags) => "SELECT e.person_id AS pid, min(e.sort_date) AS d FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ($tags) AND length(COALESCE(e.sort_date,''))=10 AND e.person_id IS NOT NULL GROUP BY e.person_id";
        $x['x_delaibapteme'] = "p.id IN (SELECT n.pid FROM (" . $d("'BIRT'") . ") n JOIN (" . $d("'CHR','BAPM'") . ") b ON b.pid=n.pid WHERE " . tcp_between('julianday(b.d)-julianday(n.d)', $f['delaibapteme']) . ')';
    }
    foreach (['agemere' => "='female'", 'agepere' => "<>'female'"] as $k => $g) {
        if (!isset($f[$k])) { continue; }
        $x['x_' . $k] = "p.id IN (SELECT c.pid FROM ($birth) c JOIN family_children fc ON fc.child_id=c.pid JOIN families f ON f.id=fc.family_id JOIN persons pa ON pa.id IN (f.partner1_id, f.partner2_id) AND COALESCE(pa.gender,'')$g
            JOIN ($birth) b ON b.pid=pa.id WHERE " . tcp_between('c.y-b.y', $f[$k]) . ')';
    }
    return $x;
}

/** les sortes des parties Cartes, Trésors, Corbeille et les critères « pers » des autres sortes */
function tcp_kinds(PDO $pdo, array $o, array &$K): void
{
    $co = static fn(string $c) => "COALESCE($c,'')";
    /* 🗺 Cartes et diagrammes */
    if (tc_has_col($pdo, 'diagrams', 'deleted_at')) {
        $K['diagram'] = ['part' => 'maps', 'label' => 'Diagrammes', 'from' => 'diagrams dg', 'id' => 'dg.id', 'self' => [$co('dg.name'), $co('dg.kind')], 'via' => [], 'base' => 'dg.deleted_at IS NULL',
            'select' => 'dg.id, dg.name AS title, dg.kind AS sub, dg.created_at, dg.updated_at', 'order' => 'dg.updated_at DESC, dg.id DESC',
            'f' => ['when_added' => 'dg.created_at', 'when_modified' => 'dg.updated_at']];
        $K['tr_diagram'] = ['part' => 'trash', 'label' => 'Corbeille', 'base' => 'dg.deleted_at IS NOT NULL'] + $K['diagram'];
    }
    if (tc_has_col($pdo, 'custom_maps', 'deleted_at')) {
        $K['cmap'] = ['part' => 'maps', 'label' => 'Mes cartes', 'from' => 'custom_maps cm', 'id' => 'cm.id', 'self' => [$co('cm.name'), $co('cm.description')], 'via' => [], 'base' => 'cm.deleted_at IS NULL',
            'select' => 'cm.id, cm.name AS title, cm.description AS sub, cm.created_at, cm.updated_at', 'order' => 'cm.updated_at DESC, cm.id DESC',
            'f' => ['when_added' => 'cm.created_at', 'when_modified' => 'cm.updated_at']];
        $K['tr_cmap'] = ['part' => 'trash', 'label' => 'Corbeille', 'base' => 'cm.deleted_at IS NOT NULL'] + $K['cmap'];
    }
    if (tc_has_table($pdo, 'old_maps')) {
        $K['oldmap'] = ['part' => 'maps', 'label' => 'Cartes anciennes', 'from' => 'old_maps om', 'id' => 'om.id', 'self' => [$co('om.title'), $co('om.year_text'), $co('om.notes')], 'via' => [],
            'select' => 'om.id, om.title, om.year_text AS sub, om.notes, om.created_at, om.updated_at', 'order' => 'om.updated_at DESC, om.id DESC',
            'f' => ['when_added' => 'om.created_at', 'when_modified' => 'om.updated_at', 'when_event' => 'tc_year(om.year_text) BETWEEN :y1 AND :y2']];
    }
    if (tc_has_col($pdo, 'map_layers', 'deleted_at')) {
        $K['tr_layer'] = ['part' => 'trash', 'label' => 'Corbeille', 'from' => 'map_layers ly', 'id' => 'ly.id', 'self' => [$co('ly.name')], 'via' => [], 'base' => 'ly.deleted_at IS NOT NULL',
            'select' => 'ly.id, ly.name AS title, ly.created_at, ly.updated_at', 'order' => 'ly.deleted_at DESC', 'f' => ['when_added' => 'ly.created_at', 'when_modified' => 'ly.updated_at']];
    }
    /* ✨ Trésors (une lettre scellée ne se lit pas avant sa date : son texte ne fait rien trouver) */
    if (tc_has_table($pdo, 'tresor_items')) {
        $body = "CASE WHEN ti.kind='letter' AND COALESCE(ti.open_at,'')>date('now') THEN '' ELSE COALESCE(ti.body,'') END";
        $K['tresor'] = ['part' => 'games', 'label' => 'Trésors', 'from' => 'tresor_items ti', 'id' => 'ti.id', 'self' => [$co('ti.title'), $body], 'via' => [],
            'select' => "ti.id, ti.title, ti.kind, ti.person_id, $body AS body, ti.created_at, ti.updated_at", 'order' => 'ti.updated_at DESC, ti.id DESC',
            'f' => ['who' => 'ti.person_id IN (SELECT id FROM temp.tc_who)', 'when_added' => 'ti.created_at', 'when_modified' => 'ti.updated_at']];
    }
    if (tc_has_table($pdo, 'tresor_mes')) {
        $K['tresormes'] = ['part' => 'games', 'label' => 'Mes trésors', 'from' => 'tresor_mes tm', 'id' => 'tm.id', 'self' => [$co('tm.name')], 'via' => [],
            'select' => 'tm.id, tm.name AS title, tm.icon, tm.created_at, tm.updated_at', 'order' => 'tm.updated_at DESC, tm.id DESC',
            'f' => ['when_added' => 'tm.created_at', 'when_modified' => 'tm.updated_at']];
    }
    /* 🗑 Corbeille : ce qui a été jeté et peut encore être remis */
    if (tc_has_table($pdo, 'atelier_items') && tc_has_table($pdo, 'atelier_projects')) {
        $K['tr_atelier'] = ['part' => 'trash', 'label' => 'Corbeille', 'from' => 'atelier_items ai JOIN atelier_projects ap ON ap.id=ai.project_id', 'id' => 'ai.id',
            'self' => [$co('ai.title'), $co('ai.data_json'), $co('ap.title')], 'via' => [], 'base' => 'ai.trashed=1',
            'select' => 'ai.id, ai.title, ap.title AS sub, ai.project_id, ai.created_at, ai.updated_at', 'order' => 'ai.updated_at DESC', 'f' => ['when_added' => 'ai.created_at', 'when_modified' => 'ai.updated_at']];
    }
    if (tc_has_table($pdo, 'succ_cases')) {
        $K['tr_succ'] = ['part' => 'trash', 'label' => 'Corbeille', 'from' => 'succ_cases sc', 'id' => 'sc.id', 'self' => [$co('sc.title'), $co('sc.number'), $co('sc.situation')], 'via' => [],
            'base' => 'sc.deleted_at IS NOT NULL', 'select' => 'sc.id, sc.title, sc.number AS sub, sc.created_at, sc.updated_at', 'order' => 'sc.deleted_at DESC',
            'f' => ['who' => 'sc.deceased_id IN (SELECT id FROM temp.tc_who)', 'when_added' => 'sc.created_at', 'when_modified' => 'sc.updated_at']];
    }
    if (tc_has_table($pdo, 'succession_acts')) {
        $K['tr_sacte'] = ['part' => 'trash', 'label' => 'Corbeille', 'from' => 'succession_acts sa', 'id' => 'sa.id', 'self' => [$co('sa.title'), $co('sa.notes'), $co('sa.place_text')], 'via' => [],
            'base' => 'sa.deleted_at IS NOT NULL', 'select' => 'sa.id, sa.title, sa.date_text AS sub, sa.created_at, sa.updated_at', 'order' => 'sa.deleted_at DESC',
            'f' => ['when_added' => 'sa.created_at', 'when_modified' => 'sa.updated_at']];
    }

    $f = $o['f'];
    /* 👥 Parmi : les ensembles (temp.tcp_w_*, remplis par tcp_prepare), appliqués comme « Parmi » partout où il a un sens */
    foreach (TCP_WHO as $key) {
        if (!isset($f[$key])) { continue; }
        foreach ($K as &$kind) { if (isset($kind['f']['who'])) { $kind['f']['x_' . $key] = str_replace('temp.tc_who', "temp.tcp_w_{$key}", $kind['f']['who']); } }
        unset($kind);
    }
    /* 📅 Mois, Jour, Saison, Calendrier : UN même événement répond à tous */
    $date = array_values(array_intersect(TCP_DATE, array_keys($f)));
    if ($date && ($ec = tcp_event_cond($pdo, $o)) !== '') {
        $set = [
            'person' => 'p.id IN (' . tc_people_with_event_sql($ec) . ')',
            'source' => "s.id IN (SELECT sl.source_record_id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE $ec)",
            'media' => "m.id IN (SELECT ml.media_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE $ec)",
            'place' => "pl.id IN (SELECT e.place_id FROM events e WHERE $ec)",
        ];
        foreach ($set as $kk => $sql) {
            if (!isset($K[$kk])) { continue; }
            foreach ($date as $i => $key) { $K[$kk]['f']['x_' . $key] = $i === 0 ? $sql : '1'; }
        }
    }
    /* ⏳ Âges et durées (personnes) */
    if (isset($K['person'])) { $K['person']['f'] += tcp_age_filters($f); }
}

/* ═════════════════════════════ Avant de chercher : ensembles, champ, mots proches, lectures ═════════════════════════════ */

/** une fiche nommée « Prénom NOM » (ou « NOM Prénom ») ; en consultation, jamais un vivant ni une fiche confidentielle */
function tcp_person_id(PDO $pdo, string $name, bool $kiosk): int
{
    if (!function_exists('search_fold')) { return 0; }
    $f = search_fold(preg_replace('/\s*\(.*$/u', '', $name) ?? $name);
    if ($f === '') { return 0; }
    try {
        $s = $pdo->prepare("SELECT id FROM persons WHERE (lc_fold(trim(COALESCE(first_name,'')||' '||COALESCE(last_name,'')))=? OR lc_fold(trim(COALESCE(last_name,'')||' '||COALESCE(first_name,'')))=?)"
            . ($kiosk ? " AND COALESCE(living_status,'')<>'living' AND COALESCE(is_private,0)=0" : '') . ' ORDER BY id LIMIT 1');
        $s->execute([$f, $f]);
        return (int) $s->fetchColumn();
    } catch (Throwable $_) { return 0; }
}

/** parents [enfant => [parents]] ou enfants d'un ensemble ; $gender : seulement les hommes ('male') ou les femmes ('female') */
function tcp_step(PDO $pdo, array $ids, string $dir, string $gender = ''): array
{
    $out = [];
    foreach (array_chunk(array_values(array_unique(array_map('intval', $ids))), 500) as $ch) {
        $in = implode(',', $ch ?: [0]);
        $g = $gender === '' ? '' : ($gender === 'female' ? " AND COALESCE(x.gender,'')='female'" : " AND COALESCE(x.gender,'')<>'female'");
        $sql = $dir === 'up'
            ? "SELECT x.id FROM family_children fc JOIN families f ON f.id=fc.family_id JOIN persons x ON x.id=f.partner1_id WHERE fc.child_id IN ($in) AND COALESCE(fc.relation_to_partner1,'') NOT IN ('step','foster')$g
               UNION ALL SELECT x.id FROM family_children fc JOIN families f ON f.id=fc.family_id JOIN persons x ON x.id=f.partner2_id WHERE fc.child_id IN ($in) AND COALESCE(fc.relation_to_partner2,'') NOT IN ('step','foster')$g"
            : "SELECT x.id FROM families f JOIN family_children fc ON fc.family_id=f.id JOIN persons x ON x.id=fc.child_id WHERE (f.partner1_id IN ($in) OR f.partner2_id IN ($in))$g";
        foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN) as $id) { $out[(int) $id] = true; }
    }
    return array_keys($out);
}

/** 👥 un ensemble « pers » → les numéros des personnes */
function tcp_who_ids(PDO $pdo, array $o, string $key, string $name, bool $kiosk): array
{
    $id = tcp_person_id($pdo, $name, $kiosk);
    if (!$id) { return []; }
    $gens = max(2, min(12, (int) ($o['who']['gens'] ?? 30)));
    switch ($key) {
        case 'cousins':
            // les ancêtres de X par génération ; les cousins de degré g-1 : les descendants, à g générations, des ancêtres de rang g, par un autre enfant que la lignée de X
            $anc = [$id => 0]; $byGen = []; $front = [$id];
            for ($g = 1; $g <= $gens && $front; $g++) {
                $next = [];
                foreach (tcp_step($pdo, $front, 'up') as $p) { if (!isset($anc[$p])) { $anc[$p] = $g; $next[] = $p; } }
                $byGen[$g] = $next; $front = $next;
            }
            $out = [];
            foreach ($byGen as $g => $ancs) {
                if ($g < 2 || !$ancs) { continue; }
                $level = array_values(array_filter(tcp_step($pdo, $ancs, 'down'), static fn($c) => !isset($anc[$c])));
                for ($d = 1; $d < $g && $level; $d++) { $level = tcp_step($pdo, $level, 'down'); }
                foreach ($level as $c) { if (!isset($anc[$c])) { $out[$c] = true; } }
            }
            unset($out[$id]);
            return array_keys($out);
        case 'ligneepere': case 'ligneemere':
            $gender = $key === 'ligneepere' ? 'male' : 'female';
            $out = [$id => true];
            $front = [$id];
            for ($g = 0; $g < $gens && $front; $g++) { $front = array_values(array_filter(tcp_step($pdo, $front, 'up', $gender), static fn($p) => !isset($out[$p]))); foreach ($front as $p) { $out[$p] = true; } }
            $s = $pdo->prepare('SELECT gender FROM persons WHERE id=?'); $s->execute([$id]); $mine = (string) $s->fetchColumn();
            if (($gender === 'female') === ($mine === 'female')) {
                $front = [$id];
                for ($g = 0; $g < $gens && $front; $g++) { $front = array_values(array_filter(tcp_step($pdo, $front, 'down', $gender), static fn($p) => !isset($out[$p]))); foreach ($front as $p) { $out[$p] = true; } }
            }
            return array_keys($out);
        case 'contemporains':
            // sa vie : de sa naissance à sa mort (sinon de son premier à son dernier événement) ; ceux qui ont un événement dans ces années
            $yr = static function (string $sql) use ($pdo, $id) { $s = $pdo->prepare($sql); $s->execute([$id]); $v = $s->fetchColumn(); return $v !== false && $v !== null ? (int) $v : null; };
            $b = $yr("SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year>0");
            $d = $yr("SELECT max(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.year>0");
            $b ??= $yr('SELECT min(year) FROM events WHERE person_id=? AND year>0');
            $d ??= $yr('SELECT max(year) FROM events WHERE person_id=? AND year>0');
            if ($b === null || $d === null || $d < $b) { return []; }
            $ids = $pdo->query(tc_people_with_event_sql('e.year BETWEEN ' . $b . ' AND ' . $d))->fetchAll(PDO::FETCH_COLUMN);
            return array_values(array_filter(array_map('intval', $ids), static fn($x) => $x && $x !== $id));
        case 'memelieu':
            $pl = 'SELECT e.place_id FROM events e WHERE e.place_id IS NOT NULL AND (e.person_id=' . $id . ' OR e.family_id IN (SELECT id FROM families WHERE partner1_id=' . $id . ' OR partner2_id=' . $id . '))';
            $ids = $pdo->query(tc_people_with_event_sql("e.place_id IN ($pl)"))->fetchAll(PDO::FETCH_COLUMN);
            return array_values(array_filter(array_map('intval', $ids), static fn($x) => $x && $x !== $id));
    }
    return [];
}

/** les colonnes de « Dans le champ » pour chaque sorte : [self (colonnes), via ([gabarit d'un ensemble de numéros, colonnes])] */
function tcp_champ_cols(PDO $pdo, string $champ, bool $kiosk): array
{
    $co = static fn(string $c) => "COALESCE($c,'')";
    $m = [];
    switch ($champ) {
        case 'nom':
            $m['person'] = [[$co('p.last_name')], [["SELECT v.person_id FROM name_variants v WHERE {c}", [$co('v.last_name')]]]];
            break;
        case 'prenom':
            $m['person'] = [[$co('p.first_name'), $co('p.middle_name')], [["SELECT v.person_id FROM name_variants v WHERE {c}", [$co('v.first_name')]]]];
            break;
        case 'metier':
            $m['person'] = [[$co('p.occupation')], [["SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='OCCU' AND e.person_id IS NOT NULL AND ({c})", [$co('e.title'), $co('e.description')]]]];
            break;
        case 'note':
            if ($kiosk) { break; } // en consultation, les notes ne font rien trouver (elles peuvent être confidentielles)
            $m['person'] = [[], [["SELECT n.entity_id FROM notes n WHERE n.entity_type='person' AND ({c})", [$co('n.title'), $co('n.body')]]]];
            $m['media'] = [[$co('m.description')], []];
            $m['source'] = [[], [["SELECT sl.source_record_id FROM source_links sl WHERE {c}", [$co('sl.note')]]]];
            break;
        case 'lieu':
            $m['person'] = [[], [["SELECT e.person_id FROM events e WHERE e.person_id IS NOT NULL AND e.place_id IN (SELECT pl.id FROM places pl WHERE {c})", [$co('pl.name')]]]];
            $m['place'] = [[$co('pl.name'), $co('pl.alternate_names')], []];
            if (tc_has_table($pdo, 'act_transcriptions')) { $m['act'] = [[$co('a.place')], []]; }
            break;
        case 'titre':
            $m['source'] = [[$co('s.title')], []];
            $m['media'] = [array_values(array_filter([$co('m.title'), tc_has_col($pdo, 'media', 'document_title') ? $co('m.document_title') : null])), []];
            if (tc_has_table($pdo, 'act_transcriptions')) { $m['act'] = [[$co('a.title')], []]; }
            if (tc_has_table($pdo, 'investigations')) { $m['investigation'] = [[$co('i.title')], []]; }
            foreach (['diagram' => 'dg.name', 'cmap' => 'cm.name', 'oldmap' => 'om.title', 'tresor' => 'ti.title', 'tresormes' => 'tm.name'] as $kk => $c) { $m[$kk] = [[$co($c)], []]; }
            break;
    }
    return $m;
}

/** ↔ « proche:N » : les mots cherchés ($ks) sont-ils tous dans une fenêtre de N mots ? (fonction SQL tcp_near) */
function tcp_near_ok(string $text, int $n, array $ks): bool
{
    $rx = $GLOBALS['TC_RX'] ?? [];
    if (count($ks) < 2) { return true; }
    if ($text === '') { return false; }
    preg_match_all('/[\p{L}\p{N}]+/u', $text, $w, PREG_OFFSET_CAPTURE);
    $starts = array_map(static fn($x) => $x[1], $w[0]);
    $ev = [];
    foreach (array_values($ks) as $i => $k) {
        if (!isset($rx[$k]) || !@preg_match_all($rx[$k], $text, $m, PREG_OFFSET_CAPTURE)) { return false; }
        foreach ($m[0] as [, $off]) {
            $lo = 0; $hi = count($starts) - 1; $pos = 0;
            while ($lo <= $hi) { $mid = intdiv($lo + $hi, 2); if ($starts[$mid] <= $off) { $pos = $mid; $lo = $mid + 1; } else { $hi = $mid - 1; } }
            $ev[] = [$pos, $i];
        }
    }
    usort($ev, static fn($a, $b) => $a[0] <=> $b[0]);
    $need = count($ks); $cnt = []; $have = 0; $l = 0;
    foreach ($ev as $r => [$pos, $i]) {
        $cnt[$i] = ($cnt[$i] ?? 0) + 1; if ($cnt[$i] === 1) { $have++; }
        while ($have === $need) {
            if ($pos - $ev[$l][0] <= $n) { return true; }
            $j = $ev[$l][1]; $cnt[$j]--; if ($cnt[$j] === 0) { $have--; } $l++;
        }
    }
    return false;
}

/** les mots des noms de la base (repliés), pour « fautes tolérées » */
function tcp_name_words(PDO $pdo): array
{
    static $memo = [];
    $id = spl_object_id($pdo);
    if (isset($memo[$id])) { return $memo[$id]; }
    $w = [];
    try { foreach ($pdo->query('SELECT DISTINCT words FROM rfr_names')->fetchAll(PDO::FETCH_COLUMN) as $s) { foreach (explode(' ', (string) $s) as $x) { if (strlen($x) >= 3) { $w[$x] = true; } } } } catch (Throwable $_) {}
    return $memo[$id] = array_keys($w);
}

/** avant de chercher : remplit les ensembles, fabrique « Dans le champ » et « Mots proches », élargit les mots (fautes, prénoms, anciens noms) */
function tcp_prepare(PDO $pdo, array $o, ?array $ast, array $terms, array &$params, array &$kinds, bool $kiosk): void
{
    $f = $o['f'];
    foreach (TCP_WHO as $key) { if (isset($f[$key])) { tc_temp_fill($pdo, "tcp_w_{$key}", tcp_who_ids($pdo, $o, $key, (string) $f[$key], $kiosk)); } }
    if (isset($f['calendrier'])) { $pdo->sqliteCreateFunction('tcp_cal', static fn($t, $c): string => tcp_cal_of($t === null ? '' : (string) $t, $c === null ? '' : (string) $c), 2); }
    $pos = tc_positive_terms($ast);
    /* 🔤 Dans le champ : chaque mot cherché doit être dans ce champ (les sortes sans ce champ sont laissées de côté) */
    if (isset($f['champ'])) {
        $map = tcp_champ_cols($pdo, (string) $f['champ'], $kiosk);
        foreach ($kinds as $kk => &$kind) {
            if (!isset($map[$kk]) || (!$map[$kk][0] && !$map[$kk][1])) { continue; }
            if (!$pos) { $kind['f']['x_champ'] = '0'; continue; } // sans mot cherché, le champ ne trouve rien
            $conds = [];
            foreach ($pos as $k => $t) {
                $alts = array_map(static fn($c) => tc_col_match($c, $k, $t, $o), $map[$kk][0]);
                foreach ($map[$kk][1] as [$tmpl, $cols]) { $alts[] = $kind['id'] . ' IN (' . str_replace('{c}', implode(' OR ', array_map(static fn($c) => tc_col_match($c, $k, $t, $o), $cols)), $tmpl) . ')'; }
                $conds[] = '(' . implode(' OR ', $alts) . ')';
            }
            $kind['f']['x_champ'] = implode(' AND ', $conds);
        }
        unset($kind);
    }
    /* ↔ Mots proches : tous les mots cherchés à N mots au plus l'un de l'autre, dans le même texte */
    if (isset($f['proche'])) {
        $ks = array_keys($pos); $n = (int) $f['proche'];
        $pdo->sqliteCreateFunction('tcp_near', static fn($t, $nn): int => tcp_near_ok($t === null ? '' : (string) $t, (int) $nn, $ks) ? 1 : 0, 2);
        foreach ($kinds as $kk => &$kind) {
            if (count($ks) < 2) { $kind['f']['x_proche'] = '1'; continue; }
            $fts = !$kiosk && in_array($kk, ['person', 'source', 'act', 'media', 'investigation', 'place', 'journal'], true) && tc_has_table($pdo, "tc_fts_{$kk}");
            if ($fts) { $kind['f']['x_proche'] = "tcp_near((SELECT body FROM tc_fts_{$kk} WHERE rowid={$kind['id']}), $n)"; continue; }
            if (!empty($kind['self'])) { $kind['f']['x_proche'] = 'tcp_near(' . implode("||' '||", $kind['self']) . ", $n)"; }
        }
        unset($kind);
    }
    /* 🔤 lectures : des fiches de plus pour chaque mot cherché (comme « Sons proches ») */
    if (!$pos || (empty($f['lfautes']) && empty($f['lprenoms']) && empty($f['lanciens']))) { return; }
    if ((!empty($f['lfautes']) || !empty($f['lprenoms'])) && !function_exists('rfr_refresh') && is_file(__DIR__ . '/recherche_fr.php')) { require_once __DIR__ . '/recherche_fr.php'; }
    if ((!empty($f['lfautes']) || !empty($f['lprenoms'])) && function_exists('rfr_refresh')) { rfr_refresh($pdo); }
    $former = tc_has_table($pdo, 'place_former_names'); $fpn = tc_has_col($pdo, 'events', 'former_place_name');
    foreach ($pos as $k => $t) {
        $sub = []; $v = (string) $t['v'];
        if (!empty($f['lprenoms']) && !$t['phrase'] && function_exists('rfr_first_query')
            && ($e = rfr_first_query($v, ['auto' => true, 'latin' => true, 'abr' => true, 'vers' => 5]))) {
            $params[":tcpg{$k}a"] = '% ' . $e['canon'] . ' %'; $params[":tcpg{$k}b"] = '%:' . $e['canon'] . ' %';
            $sub[] = "SELECT rn.person_id FROM rfr_names rn WHERE rn.first_canons LIKE :tcpg{$k}a OR rn.first_canons LIKE :tcpg{$k}b";
        }
        if (!empty($f['lfautes']) && !$t['phrase'] && !$t['prefix'] && function_exists('rfr_fold')) {
            $q = rfr_fold($v); $len = strlen($q);
            if ($len >= 4 && !str_contains($q, ' ')) {
                $max = $len <= 6 ? 1 : 2; $hits = [];
                foreach (tcp_name_words($pdo) as $w) {
                    if (abs(strlen($w) - $len) > $max || $w === $q) { continue; }
                    if (levenshtein($q, $w) <= $max) { $hits[] = $w; if (count($hits) >= 40) { break; } }
                }
                $or = [];
                foreach ($hits as $j => $w) { $params[":tcpf{$k}_{$j}"] = '% ' . $w . ' %'; $or[] = "' '||rn.words||' ' LIKE :tcpf{$k}_{$j}"; }
                if ($or) { $sub[] = 'SELECT rn.person_id FROM rfr_names rn WHERE ' . implode(' OR ', $or); }
            }
        }
        if (!empty($f['lanciens'])) {
            $mt = static fn(string $c) => fold_like_sql("COALESCE($c,'')", ":r$k", ":f$k", ":l$k");
            $c = ['e.place_id IN (SELECT pl.id FROM places pl WHERE ' . $mt('pl.alternate_names') . ')'];
            if ($former) { $c[] = 'e.place_id IN (SELECT fpn.place_id FROM place_former_names fpn WHERE ' . $mt('fpn.name') . ')'; }
            if ($fpn) { $c[] = $mt('e.former_place_name'); }
            $sub[] = tc_people_with_event_sql(implode(' OR ', $c));
            if ($former && isset($kinds['place'])) { $kinds['place']['xtra'][$k] = 'SELECT fpn.place_id FROM place_former_names fpn WHERE ' . $mt('fpn.name'); }
        }
        if ($sub && isset($kinds['person'])) { $kinds['person']['xtra'][$k] = implode(' UNION ', $sub); }
    }
}

/* ═════════════════════════════ Les résultats ═════════════════════════════ */

/** les lignes des sortes « pers » → les résultats affichés */
function tcp_items(PDO $pdo, string $kk, array $rows, array $rx, bool $kiosk): array
{
    $items = [];
    $lab = ['diagram' => 'diagramme', 'cmap' => 'carte', 'oldmap' => 'carte ancienne', 'tresor' => 'trésor', 'tresormes' => 'mon trésor',
        'tr_diagram' => 'diagramme jeté', 'tr_cmap' => 'carte jetée', 'tr_layer' => 'couche de carte jetée', 'tr_atelier' => 'élément de l’Atelier jeté', 'tr_succ' => 'dossier de succession jeté', 'tr_sacte' => 'acte de succession jeté'];
    if (!isset($lab[$kk])) { return []; }
    $pn = $kk === 'tresor' ? tc_names($pdo, array_column($rows, 'person_id'), $kiosk) : [];
    foreach ($rows as $r) {
        $title = trim((string) ($r['title'] ?? '')) ?: tc_t('Sans titre');
        $text = trim((string) ($r['body'] ?? $r['notes'] ?? ''));
        $sub = $kk === 'tresor' ? ($pn[(int) ($r['person_id'] ?? 0)] ?? '') : trim((string) ($r['sub'] ?? ''));
        $it = ['k' => $kk, 'id' => (int) $r['id'], 't' => $title, 's' => $sub, 'x' => $text !== '' ? tc_excerpt($text, $rx) : '', 'l' => tc_t($lab[$kk]), 'y' => null];
        if ($kk === 'tresor') { $it['o'] = ['kind' => (string) $r['kind']]; }
        if ($kk === 'tr_atelier') { $it['o'] = ['project' => (int) ($r['project_id'] ?? 0)]; }
        $it['r'] = tc_hits($title, $rx) * 3 + tc_hits($text . ' ' . $sub, $rx);
        $items[] = $it;
    }
    return $items;
}
