<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📖 Biographie écrite par l'app (bloc « 📖 Biographie » de la fiche, assets/js/heritage-biographie.js).
 *
 * Un seul générateur de phrases pour toute l'app : la fiche, le livre de famille (Exporter (GEDCOM, PDF…)), la mise en page
 * (champ {biographie}, gabarit « Biographie d'un ancêtre »), une Fiche (📒) ou une présentation (✨ Récit d'une vie)
 * passent tous par bio_generate() (automatic_biography() dans api.php l'appelle). Il reprend les règles du mode simple
 * (lib/mode_simple.php, app-mode-simple.js) : accords au féminin et au masculin, dates « le 3 mai 1832 », « en mai 1925 »,
 * « vers 1784 », âge seulement quand les deux dates sont sûres. Il n'invente rien : une information absente ne donne
 * pas de phrase.
 *
 * Options : length (short, normal, long), tone (neutral, warm), jobs, witnesses, census (0/1), sources (none, inline, notes).
 * Ta version (le texte modifié et gardé) est dans person_biographies (structure n°50) avec le texte de l'app du moment :
 * « ↻ Regénérer » montre ce qui a changé depuis.
 */

const BIO_LENGTHS = ['short', 'normal', 'long'];
const BIO_PRIVATE_MARK = '🔒 '; // une phrase tirée d'un événement confidentiel
const BIO_TONES = ['neutral', 'warm', 'child']; // 🧒 « pour un enfant » : phrases courtes, mots simples (lib/idees36_a.php, i36a_bio_child)
const BIO_SOURCES = ['none', 'inline', 'notes'];
const BIO_MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

function bio_options(array $o): array
{
    $pick = static fn($v, array $list, string $def) => in_array((string) $v, $list, true) ? (string) $v : $def;
    $flag = static fn($v, bool $def) => $v === null || $v === '' ? $def : in_array((string) $v, ['1', 'true', 'on', 'yes'], true) || $v === true;
    return [
        'length' => $pick($o['length'] ?? '', BIO_LENGTHS, 'normal'),
        'tone' => $pick($o['tone'] ?? '', BIO_TONES, 'neutral'),
        'jobs' => $flag($o['jobs'] ?? null, true),
        'witnesses' => $flag($o['witnesses'] ?? null, false),
        'census' => $flag($o['census'] ?? null, true),
        'sources' => $pick($o['sources'] ?? '', BIO_SOURCES, 'none'),
        'lang' => function_exists('biol_lang') ? biol_lang($o['lang'] ?? 'fr') : 'fr', // 🌐 la langue du récit (lib/biographie_langues.php)
    ];
}

/** La date écrite pour une phrase : « le 3 mai 1832 », « en mai 1925 », « en 1832 », « vers 1784 », « avant 1800 », « entre 1880 et 1885 » */
function bio_when(?string $text, $year = null): string
{
    $t = trim(preg_replace('/\s+/u', ' ', (string) $text));
    if ($t === '') { return $year ? 'en ' . (int) $year : ''; }
    $low = mb_strtolower($t);
    $low = preg_replace(['/^(abt|about|env\.?|environ|circa|ca\.?|cal|est)\s+/u', '/^(bef|avt)\.?\s+/u', '/^(aft|apr\.?)\s+/u', '/^(bet|btw)\s+(.+?)\s+and\s+/u', '/^le\s+/u'],
        ['vers ', 'avant ', 'après ', 'entre $2 et ', ''], $low);
    if (preg_match('/^(vers|avant|après|apres|entre|autour de)\b/u', $low)) { return str_replace('apres ', 'après ', $low); }
    if (preg_match('/\ban\s+[ivxlc0-9]+\b/u', $low)) { return (preg_match('/^\d/', $low) ? 'le ' : '') . $low; } // calendrier républicain : tel quel
    $d = function_exists('cal_parse_date') ? cal_parse_date($t) : null;
    if (!$d) { return $year ? 'en ' . (int) $year : $low; }
    [$y, $m, $day, $approx] = $d;
    if ($approx) { return 'vers ' . $y; }
    if ($m && $day) { return 'le ' . ($day === 1 ? '1er' : $day) . ' ' . BIO_MONTHS[$m - 1] . ' ' . $y; }
    if ($m) { return 'en ' . BIO_MONTHS[$m - 1] . ' ' . $y; }
    return 'en ' . $y;
}

/** [année, mois, jour, environ] ou null */
function bio_date(?string $text, $year = null): ?array
{
    $t = trim((string) $text);
    $d = $t !== '' && function_exists('cal_parse_date') ? cal_parse_date($t) : null;
    if ($d) { return [(int) $d[0], (int) ($d[1] ?? 0), (int) ($d[2] ?? 0), (bool) $d[3] || (bool) preg_match('/^(avant|apr|entre|bef|aft|bet)/iu', $t)]; }
    return $year ? [(int) $year, 0, 0, $t !== '' && !preg_match('/\b\d{4}\b/', $t)] : null;
}

/** L'âge entre deux dates : [ans, sûr ?] — sûr quand les deux dates sont au jour et sans « vers » */
function bio_age(?array $from, ?array $to): ?array
{
    if (!$from || !$to || $to[0] < $from[0]) { return null; }
    $a = $to[0] - $from[0];
    $sure = $from[1] && $from[2] && $to[1] && $to[2] && !$from[3] && !$to[3];
    if ($sure && ($to[1] < $from[1] || ($to[1] === $from[1] && $to[2] < $from[2]))) { $a--; }
    return $a >= 0 && $a < 125 ? [$a, $sure] : null;
}

function bio_place(array $e): string
{
    $n = trim((string) ($e['place_name'] ?? ''));
    $c = trim((string) ($e['country'] ?? ''));
    if ($n === '') { return $c !== '' ? 'en ' . $c : ''; }
    $co = trim((string) ($e['county'] ?? ''));
    $extra = $c !== '' && !preg_match('/^(france|fr)$/iu', $c) && mb_strtolower($c) !== mb_strtolower($n) ? $c : '';
    return 'à ' . $n . ($extra ? ' (' . $extra . ')' : ($co !== '' && mb_strtolower($co) !== mb_strtolower($n) ? ' (' . $co . ')' : ''));
}

function bio_name(array $p): string
{
    return trim(implode(' ', array_filter([trim((string) ($p['first_name'] ?? '')), trim((string) ($p['last_name'] ?? ''))]))) ?: 'une personne sans nom';
}

/** « cultivateur » → « cultivateur » (minuscule au début, sauf un nom propre tout en capitales) */
function bio_job(string $j): string
{
    $j = trim(preg_replace('/\s+/u', ' ', $j));
    if ($j === '' || mb_strtoupper($j) === $j) { return mb_strtolower($j); }
    return mb_strtolower(mb_substr($j, 0, 1)) . mb_substr($j, 1);
}

function bio_join(array $items): string
{
    $items = array_values(array_filter(array_map('trim', $items), static fn($x) => $x !== ''));
    $n = count($items);
    if ($n < 2) { return $items[0] ?? ''; }
    return implode(', ', array_slice($items, 0, -1)) . ' et ' . $items[$n - 1];
}

function bio_cap(string $s): string
{
    return $s === '' ? '' : mb_strtoupper(mb_substr($s, 0, 1)) . mb_substr($s, 1);
}

/**
 * 🔒 Les fiches qu'un export ne montre pas (vivants, fiches confidentielles, mode confidentialité) : le temps d'une requête, la
 * biographie écrite pour un autre fiche ne les nomme pas (parents, conjoints, enfants, témoins). null = ne rien changer.
 */
function bio_hidden_persons(?array $set = null): array
{
    static $hidden = [];
    if ($set !== null) { $hidden = $set; }
    return $hidden;
}

/** La même demande à la base, préparée une seule fois : une biographie en pose une dizaine, un livre de famille en écrit des milliers. Toujours lue jusqu'au bout (fetchAll, ou closeCursor).
 *  Seulement une demande au texte fixe : un texte qui change à chaque fiche resterait en mémoire jusqu'à la fin (11 Mo pour mille fiches). */
function bio_stmt(PDO $pdo, string $sql): PDOStatement
{
    static $memo = [];
    return $memo[spl_object_id($pdo)][$sql] ??= $pdo->prepare($sql);
}

/** Tout ce que la fiche sait, rangé pour écrire */
function bio_facts(PDO $pdo, int $id): array
{
    $hiddenIds = bio_hidden_persons();
    $s = bio_stmt($pdo, 'SELECT * FROM persons WHERE id=?'); $s->execute([$id]);
    $p = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$p) { throw new RuntimeException('Fiche introuvable.'); }
    $evq = "SELECT e.id, e.event_type_id, e.scope, e.person_id, e.family_id, e.date_text, e.year, COALESCE(e.is_private,0) AS is_private, e.title, e.description, e.cause, e.address, t.gedcom_tag AS tag, t.label AS type_label,
            pl.name AS place_name, pl.county, pl.country
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id";
    $s = bio_stmt($pdo, "$evq WHERE e.person_id=? ORDER BY COALESCE(e.year,9999), e.sort_date, e.id"); $s->execute([$id]);
    $events = $s->fetchAll(PDO::FETCH_ASSOC);
    // parents (première famille où la personne est enfant)
    $s = bio_stmt($pdo, 'SELECT f.id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=? ORDER BY fc.id'); $s->execute([$id]);
    $parentFams = $s->fetchAll(PDO::FETCH_ASSOC);
    $pp = bio_stmt($pdo, 'SELECT id, first_name, last_name, gender, occupation FROM persons WHERE id=?');
    $person = static function (?int $pid) use ($pp, $hiddenIds): ?array { if (!$pid || isset($hiddenIds[$pid])) { return null; } $pp->execute([$pid]); $r = $pp->fetch(PDO::FETCH_ASSOC) ?: null; $pp->closeCursor(); return $r; };
    $parents = [];
    if ($parentFams) { foreach ([(int) $parentFams[0]['partner1_id'], (int) $parentFams[0]['partner2_id']] as $x) { if ($q = $person($x)) { $parents[] = $q; } } }
    $siblings = 0;
    if ($parentFams) { $s = bio_stmt($pdo, 'SELECT COUNT(*) FROM family_children WHERE family_id=? AND child_id<>?'); $s->execute([(int) $parentFams[0]['id'], $id]); $siblings = (int) $s->fetchColumn(); $s->closeCursor(); }
    // unions
    $s = bio_stmt($pdo, 'SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=? ORDER BY id'); $s->execute([$id, $id]);
    $unions = [];
    $fe = bio_stmt($pdo, "$evq WHERE e.family_id=? ORDER BY COALESCE(e.year,9999), e.sort_date, e.id");
    $kids = bio_stmt($pdo, 'SELECT p.id, p.first_name, p.last_name, p.gender, (SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN (\'BIRT\',\'CHR\',\'BAPM\')) AS birth_year
        FROM family_children fc JOIN persons p ON p.id=fc.child_id WHERE fc.family_id=? ORDER BY birth_year IS NULL, birth_year, fc.position, fc.id');
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $f) {
        $other = (int) $f['partner1_id'] === $id ? (int) $f['partner2_id'] : (int) $f['partner1_id'];
        $fe->execute([(int) $f['id']]); $kids->execute([(int) $f['id']]);
        $unions[] = ['id' => (int) $f['id'], 'spouse' => $person($other), 'events' => $fe->fetchAll(PDO::FETCH_ASSOC), 'children' => array_values(array_filter($kids->fetchAll(PDO::FETCH_ASSOC), static fn($k) => !isset($hiddenIds[(int) $k['id']])))];
    }
    // témoins, parrains, marraines
    $allIds = array_merge(array_column($events, 'id'), ...array_map(static fn($u) => array_column($u['events'], 'id'), $unions ?: [['events' => []]]));
    $witnesses = [];
    if ($allIds) {
        $marks = implode(',', array_fill(0, count($allIds), '?'));
        try {
            $w = bio_stmt($pdo, "SELECT w.event_id, w.note, p.id, p.first_name, p.last_name, p.gender FROM event_witnesses w JOIN persons p ON p.id=w.person_id WHERE w.event_id IN ($marks) ORDER BY w.position, w.id");
            $w->execute($allIds);
            foreach ($w->fetchAll(PDO::FETCH_ASSOC) as $r) { if (!isset($hiddenIds[(int) $r['id']])) { $witnesses[(int) $r['event_id']][] = $r; } }
        } catch (Throwable $_) {}
    }
    // recensements
    $census = [];
    try {
        $c = bio_stmt($pdo, 'SELECT cr.id, cr.year, cr.address, cm.occupation, cm.household_position, cm.age_text, pl.name AS place_name, pl.county, pl.country,
                (SELECT COUNT(*) FROM census_members m2 WHERE m2.census_id=cr.id) AS members
            FROM census_members cm JOIN census_records cr ON cr.id=cm.census_id LEFT JOIN places pl ON pl.id=cr.place_id
            WHERE cm.person_id=? ORDER BY cr.year, cr.id');
        $c->execute([$id]); $census = $c->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $_) {}
    // sources : par événement et pour la personne
    $sources = ['person' => [], 'event' => []];
    $sq = $pdo->prepare("SELECT sl.entity_type, sl.entity_id, sl.page, s.title, s.author FROM source_links sl JOIN sources s ON s.id=sl.source_record_id WHERE (sl.entity_type='person' AND sl.entity_id=?)" . ($allIds ? ' OR (sl.entity_type=\'event\' AND sl.entity_id IN (' . implode(',', array_map('intval', $allIds)) . '))' : '') . ' ORDER BY sl.id');
    $sq->execute([$id]);
    foreach ($sq->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $label = trim(implode(', ', array_filter([trim((string) $r['title']), trim((string) $r['page'])]))) ?: 'source sans titre';
        if ($r['entity_type'] === 'person') { $sources['person'][] = $label; } else { $sources['event'][(int) $r['entity_id']][] = $label; }
    }
    return ['person' => $p, 'events' => $events, 'parents' => $parents, 'siblings' => $siblings, 'unions' => $unions, 'witnesses' => $witnesses, 'census' => $census, 'sources' => $sources];
}

/** Écrit la biographie : ['paragraphs' => [...], 'notes' => [...], 'text' => '…'] */
function bio_write(array $F, array $o): array
{
    $o = bio_options($o);
    $p = $F['person']; $g = (string) ($p['gender'] ?? 'unknown');
    $f = $g === 'female'; $m = $g === 'male';
    $e = $f ? 'e' : '';
    $il = $f ? 'Elle' : 'Il';
    $first = trim((string) ($p['first_name'] ?? '')) ?: bio_name($p);
    $full = bio_name($p);
    $warm = $o['tone'] === 'warm';
    $short = $o['length'] === 'short'; $long = $o['length'] === 'long';
    $notes = []; $noteIx = [];
    $cite = static function (array $labels) use (&$notes, &$noteIx, $o): string {
        $labels = array_values(array_unique(array_filter($labels)));
        if (!$labels || $o['sources'] === 'none') { return ''; }
        if ($o['sources'] === 'inline') { return ' (' . implode(' ; ', $labels) . ')'; }
        $marks = [];
        foreach ($labels as $l) { if (!isset($noteIx[$l])) { $notes[] = $l; $noteIx[$l] = count($notes); } $marks[] = $noteIx[$l]; }
        return '[' . implode(',', $marks) . ']';
    };
    $srcOf = static fn(array $ev) => $F['sources']['event'][(int) ($ev['id'] ?? 0)] ?? [];
    $find = static function (array $tags) use ($F): ?array { foreach ($F['events'] as $ev) { if (in_array(strtoupper((string) $ev['tag']), $tags, true)) { return $ev; } } return null; };
    $byWord = static function (array $words) use ($F): array { return array_values(array_filter($F['events'], static function ($ev) use ($words) { $l = mb_strtolower((string) $ev['type_label']); foreach ($words as $w) { if (str_starts_with($l, $w)) { return true; } } return false; })); };
    $witnessText = static function (array $ev) use ($F): string {
        $ws = $F['witnesses'][(int) ($ev['id'] ?? 0)] ?? [];
        return bio_join(array_map(static fn($w) => bio_name($w) . (trim((string) $w['note']) !== '' ? ' (' . mb_strtolower(trim((string) $w['note'])) . ')' : ''), $ws));
    };
    $jobOf = static fn(?array $q) => $q && $o['jobs'] && trim((string) ($q['occupation'] ?? '')) !== '' ? ', ' . bio_job((string) $q['occupation']) : '';
    $P1 = []; $P2 = []; $P3 = []; $P4 = [];
    // 🔒 événement confidentiel : sa phrase commence par 🔒 pour le propriétaire (en consultation et dans les exports, l'événement n'est
    // même pas lu : private_events_shadow) ; bio_strip_private() retire ces phrases d'un texte gardé qui sortirait de l'app
    $lk = static fn(?array $ev): string => $ev && !empty($ev['is_private']) ? BIO_PRIVATE_MARK : '';
    // ✍️ les phrases à toi (lib/biographie_langues.php) : seulement là où tu en as écrit une ; sinon le texte de toujours
    $own = (array) ($F['own'] ?? []);
    $mine = static function (string $key, ?array $ev, array $more = []) use ($own, $first, $full, $f, $m): ?string {
        if (!isset($own[$key]) || !function_exists('biol_fill')) { return null; }
        $v = $more + ['first' => $first, 'name' => $full, 'he' => $f ? 'elle' : 'il', 'e' => $f ? 'e' : '', 'date' => $ev ? bio_when($ev['date_text'] ?? '', $ev['year'] ?? null) : '', 'place' => $ev ? bio_place($ev) : '',
            'description' => $ev ? trim((string) (($ev['description'] ?? '') ?: ($ev['title'] ?? ''))) : '', 'type' => $ev ? trim((string) ($ev['type_label'] ?? '')) : ''];
        return biol_fill($own[$key], $v, $m ? 0 : ($f ? 1 : 2));
    };
    $citeIn = static fn(string $s, string $c) => $c === '' ? $s : (preg_match('/[.!?]$/u', $s) ? mb_substr($s, 0, -1) . $c . mb_substr($s, -1) : $s . $c);

    // ── 1. naissance et parents ──
    $birth = $find(['BIRT']); $bapt = $find(['CHR', 'BAPM']);
    $bD = bio_date($birth['date_text'] ?? '', $birth['year'] ?? null) ?? bio_date($bapt['date_text'] ?? '', $bapt['year'] ?? null);
    $parentTxt = '';
    if ($F['parents']) {
        $ps = array_map(static fn($q) => bio_name($q) . $jobOf($q), $F['parents']);
        $parentTxt = ($f ? 'fille' : ($m ? 'fils' : 'enfant')) . ' ' . i18n_fr_de($ps[0]) . (count($ps) > 1 ? ($jobOf($F['parents'][0]) !== '' ? ',' : '') . ' et ' . i18n_fr_de($ps[1]) : '');
    }
    if ($birth && (trim((string) $birth['date_text']) !== '' || $birth['year'] || $birth['place_name'])) {
        $when = bio_when($birth['date_text'], $birth['year']); $where = bio_place($birth);
        $verb = $warm ? 'voit le jour' : 'naît';
        $P1[] = ($x = $mine('birth', $birth, ['parents' => $parentTxt])) !== null ? $lk($birth) . $citeIn($x, $cite($srcOf($birth)))
            : $lk($birth) . trim("$full $verb " . trim("$when $where")) . ($parentTxt ? ", $parentTxt" : '') . $cite($srcOf($birth)) . '.';
    } elseif ($parentTxt) {
        $P1[] = "$full est " . ($f ? 'la ' : ($m ? 'le ' : 'l’')) . $parentTxt . '.';
    }
    if ($bapt && !$short && (trim((string) $bapt['date_text']) !== '' || $bapt['place_name'])) {
        $who = $P1 ? $il : $full;
        $s = trim("$who est baptisé$e " . trim(bio_when($bapt['date_text'], $bapt['year']) . ' ' . bio_place($bapt)));
        $wt = $o['witnesses'] ? $witnessText($bapt) : '';
        $P1[] = ($x = $mine('bapt', $bapt, ['witnesses' => $wt, 'he' => $P1 ? ($f ? 'elle' : 'il') : $full])) !== null ? $lk($bapt) . $citeIn($x, $cite($srcOf($bapt)))
            : $lk($bapt) . $s . ($wt ? " ; sont présents $wt" : '') . $cite($srcOf($bapt)) . '.';
    } elseif ($bapt && !$P1) {
        $P1[] = $lk($bapt) . "$full est baptisé$e " . trim(bio_when($bapt['date_text'], $bapt['year']) . ' ' . bio_place($bapt)) . '.';
    }
    if (!$P1) { $P1[] = $warm ? "Voici ce que l’on sait " . i18n_fr_de($full) . "." : "La naissance " . i18n_fr_de($full) . " n’est pas encore notée dans la fiche."; }
    if ($long && $F['siblings'] > 0) { $P1[] = ($F['siblings'] === 1 ? "$il a un frère ou une sœur dans la base." : "$il a {$F['siblings']} frères et sœurs dans la base."); }

    // ── 2. métiers ──
    if ($o['jobs']) {
        $jobs = [];
        $mainJob = trim((string) ($p['occupation'] ?? ''));
        $occ = array_merge(array_values(array_filter($F['events'], static fn($ev) => strtoupper((string) $ev['tag']) === 'OCCU')), $byWord(['profession', 'métier', 'metier']));
        $seen = [];
        foreach ($occ as $ev) {
            $j = trim((string) ($ev['description'] ?: $ev['title'])); if ($j === '' || isset($seen[(int) $ev['id']])) { continue; }
            $seen[(int) $ev['id']] = true;
            $jobs[] = ['lock' => !empty($ev['is_private']), 'job' => bio_job($j), 'when' => bio_when($ev['date_text'], $ev['year']), 'where' => bio_place($ev), 'src' => $srcOf($ev)];
        }
        $living = ($p['living_status'] ?? '') === 'living';
        if ($jobs && !$short) {
            $parts = array_map(static fn($j) => trim($j['job'] . ' ' . trim($j['when'] . ' ' . $j['where'])), $jobs);
            $srcs = array_merge(...array_map(static fn($j) => $j['src'], $jobs));
            $P2[] = (in_array(true, array_column($jobs, 'lock'), true) ? BIO_PRIVATE_MARK : '') . ($warm ? "Au fil de sa vie, $first est " : "$il est ") . bio_join(array_values(array_unique($parts))) . $cite($srcs) . '.';
        } elseif ($mainJob !== '' || $jobs) {
            $j = $mainJob !== '' ? bio_job($mainJob) : $jobs[0]['job'];
            $P2[] = $warm ? ($living ? "$first exerce le métier de $j." : "$first a exercé le métier de $j.") : ($living ? "$il est $j." : "$il était $j.");
        }
    }

    // ── 3. unions et enfants ──
    $kidsAll = 0;
    foreach ($F['unions'] as $i => $u) {
        $sp = $u['spouse'];
        $marr = null; foreach ($u['events'] as $ev) { if (in_array(strtoupper((string) $ev['tag']), ['MARR', 'MRCI', 'MRRE'], true) || str_starts_with(mb_strtolower((string) $ev['type_label']), 'mariage')) { $marr = $ev; break; } }
        $spName = $sp ? bio_name($sp) . ($long ? $jobOf($sp) : '') : '';
        $again = $i > 0 ? ($warm ? 'Plus tard, ' : 'Ensuite, ') : '';
        if ($marr && (trim((string) $marr['date_text']) !== '' || $marr['year'] || $marr['place_name'])) {
            $when = bio_when($marr['date_text'], $marr['year']); $where = bio_place($marr);
            $age = $long ? bio_age($bD, bio_date($marr['date_text'], $marr['year'])) : null;
            $verb = $warm ? ($spName ? 'unit sa vie à ' : 'se marie') : ($spName ? 'épouse ' : 'se marie');
            $s = $again . $first . " $verb" . ($spName ?: '') . ' ' . trim("$when $where");
            if ($age && $age[1]) { $s .= ", à {$age[0]} ans"; }
            $wt = $o['witnesses'] && !$short ? $witnessText($marr) : '';
            $x = $spName !== '' ? $mine('marr', $marr, ['spouse' => $spName, 'age' => $age && $age[1] ? (string) $age[0] : '', 'witnesses' => $wt]) : null;
            $P3[] = $x !== null ? $lk($marr) . $citeIn($again . $x, $cite($srcOf($marr))) : $lk($marr) . trim($s) . ($wt ? " ; les témoins sont $wt" : '') . $cite($srcOf($marr)) . '.';
        } elseif ($spName) {
            $P3[] = $again . "$first " . ($marr ? "épouse $spName" : "a pour conjoint" . ($sp && ($sp['gender'] ?? '') === 'female' ? 'e' : '') . " $spName") . '.';
        }
        $kids = $u['children']; $n = count($kids); $kidsAll += $n;
        if ($n && !$short) {
            $names = array_map(static fn($k) => trim((string) $k['first_name']) . ($k['birth_year'] ? ' (' . (int) $k['birth_year'] . ')' : ''), $kids);
            if ($n === 1) {
                $k = $kids[0]; $kind = ($k['gender'] ?? '') === 'female' ? 'une fille' : (($k['gender'] ?? '') === 'male' ? 'un fils' : 'un enfant');
                $P3[] = ($warm ? 'De cette union naît ' : ($spName ? 'Ils ont ' : "$il a ")) . "$kind, " . $names[0] . '.';
            } else {
                $P3[] = ($warm ? "De cette union naissent $n enfants : " : ($spName ? "Ils ont $n enfants : " : "$il a $n enfants : ")) . bio_join($names) . '.';
            }
        }
    }
    if ($short && $kidsAll) { $P3[] = $kidsAll === 1 ? "$il a un enfant connu." : "$il a $kidsAll enfants connus."; }

    // ── 4. domiciles, recensements, autres événements (normale et détaillée) ──
    if (!$short) {
        $homes = array_merge(array_values(array_filter($F['events'], static fn($ev) => strtoupper((string) $ev['tag']) === 'RESI')), $byWord(['domicile', 'résidence', 'residence']));
        $last = '';
        foreach (array_slice($homes, 0, $long ? 12 : 4) as $ev) {
            $where = bio_place($ev); if ($where === '' || $where === $last) { continue; }
            $when = bio_when($ev['date_text'], $ev['year']);
            if (($x = $mine('resi', $ev)) !== null) { $P4[] = $lk($ev) . $citeIn($x, $cite($srcOf($ev))); $last = $where; continue; }
            $P4[] = $lk($ev) . ($when ? bio_cap($when) . ', ' : '') . "$first " . ($last ? 's’installe' : 'habite') . " $where" . (trim((string) $ev['address']) !== '' && $long ? ', ' . trim((string) $ev['address']) : '') . $cite($srcOf($ev)) . '.';
            $last = $where;
        }
        if ($o['census'] && $F['census']) {
            $rows = $long ? $F['census'] : array_slice($F['census'], 0, 3);
            if ($long) {
                foreach ($rows as $c) {
                    $where = bio_place($c);
                    $s = "Au recensement de {$c['year']}, $first vit " . ($where ?: 'dans la commune') . (trim((string) $c['address']) !== '' ? ' (' . trim((string) $c['address']) . ')' : '');
                    if ($o['jobs'] && trim((string) $c['occupation']) !== '') { $s .= ', noté' . $e . ' « ' . bio_job((string) $c['occupation']) . ' »'; }
                    if ((int) $c['members'] > 1) { $s .= ', dans un foyer de ' . (int) $c['members'] . ' personnes'; }
                    $P4[] = $s . '.';
                }
            } else {
                $years = array_map(static fn($c) => (string) $c['year'] . (bio_place($c) ? ' ' . bio_place($c) : ''), $rows);
                $P4[] = 'On ' . ($f ? 'la' : 'le') . ' retrouve ' . (count($years) > 1 ? 'aux recensements de ' : 'au recensement de ') . bio_join($years) . '.';
            }
        }
        if ($long || $own) {
            $skip = ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM', 'OCCU', 'RESI', 'CENS'];
            foreach ($F['events'] as $ev) {
                $tag = strtoupper((string) $ev['tag']); $lab = mb_strtolower(trim((string) $ev['type_label']));
                if (in_array($tag, $skip, true) || preg_match('/^(profession|métier|metier|domicile|résidence|residence|recensement)/u', $lab)) { continue; }
                // ✍️ une phrase à toi pour ce type d'événement : il entre aussi dans le récit normal
                if (($x = $mine('type:' . (int) ($ev['event_type_id'] ?? 0), $ev)) !== null) { $P4[] = $lk($ev) . $citeIn($x, $cite($srcOf($ev))); continue; }
                if (!$long) { continue; }
                $when = bio_when($ev['date_text'], $ev['year']); $where = bio_place($ev); $desc = trim((string) ($ev['description'] ?: $ev['title']));
                if ($when === '' && $where === '' && $desc === '') { continue; }
                $P4[] = $lk($ev) . bio_cap(trim(($lab !== '' ? $lab : 'événement') . ' ' . trim("$when $where"))) . ($desc !== '' && mb_strtolower($desc) !== $lab ? ' : ' . rtrim($desc, '.') : '') . $cite($srcOf($ev)) . '.';
            }
        }
    }

    // ── 5. décès et sépulture ──
    $death = $find(['DEAT']); $buri = $find(['BURI', 'CREM']);
    $P5 = [];
    if ($death && (trim((string) $death['date_text']) !== '' || $death['year'] || $death['place_name'])) {
        $dD = bio_date($death['date_text'], $death['year']);
        $age = bio_age($bD, $dD);
        $verb = $warm ? 's’éteint' : 'meurt';
        $s = "$first $verb " . trim(bio_when($death['date_text'], $death['year']) . ' ' . bio_place($death));
        if ($age) { $s .= $age[1] ? ", à {$age[0]} ans" : ($long || $o['length'] === 'normal' ? ", vers {$age[0]} ans" : ''); }
        if ($long && trim((string) $death['cause']) !== '') { $s .= ' (cause notée : ' . mb_strtolower(trim((string) $death['cause'])) . ')'; }
        $P5[] = ($x = $mine('death', $death, ['age' => $age && $age[1] ? (string) $age[0] : ''])) !== null ? $lk($death) . $citeIn($x, $cite($srcOf($death))) : $lk($death) . trim($s) . $cite($srcOf($death)) . '.';
    } elseif (($p['living_status'] ?? '') === 'living' && $bD && !$short) {
        $now = [(int) date_ici('Y'), (int) date_ici('n'), (int) date_ici('j'), false];
        $age = bio_age($bD, $now);
        if ($age) { $P5[] = $age[1] ? "Aujourd’hui, " . mb_strtolower($il) . " a {$age[0]} ans." : "Aujourd’hui, " . mb_strtolower($il) . " a environ {$age[0]} ans."; }
    }
    if ($buri && !$short && ($buri['place_name'] || trim((string) $buri['date_text']) !== '')) {
        $kind = strtoupper((string) $buri['tag']) === 'CREM' ? 'incinéré' : 'inhumé';
        $P5[] = ($x = $mine('buri', $buri, ['he' => $P5 ? mb_strtolower($il) : $first])) !== null ? $lk($buri) . $citeIn($x, $cite($srcOf($buri))) : $lk($buri) . ($P5 ? $il : $first) . " est $kind$e " . trim(bio_when($buri['date_text'], $buri['year']) . ' ' . bio_place($buri)) . $cite($srcOf($buri)) . '.';
    }
    if ($o['sources'] !== 'none' && $F['sources']['person'] && !$short) {
        $c = $cite($F['sources']['person']);
        if ($c !== '') { $P5[] = ($o['sources'] === 'inline' ? 'Sources de la fiche' . $c : 'Sources de la fiche' . $c) . '.'; }
    }

    $paras = [];
    foreach ($short ? [array_merge($P1, $P2, $P3, $P5)] : [$P1, array_merge($P2, $P3), $P4, $P5] as $block) {
        $txt = trim(implode(' ', $block));
        if ($txt !== '') { $paras[] = preg_replace('/\s+([.,;])/u', '$1', preg_replace('/\s{2,}/u', ' ', $txt)); }
    }
    $text = implode("\n\n", $paras);
    if ($notes) { $text .= "\n\nNotes :\n" . implode("\n", array_map(static fn($n, $i) => '[' . ($i + 1) . '] ' . $n, $notes, array_keys($notes))); }
    return ['paragraphs' => $paras, 'notes' => $notes, 'text' => $text, 'options' => $o];
}

function bio_generate(PDO $pdo, int $id, array $options = []): array
{
    // 🌐 une autre langue que le français : le générateur de lib/biographie_langues.php (le ton « pour un enfant » et les chapitres restent en français)
    $lang = function_exists('biol_lang') ? biol_lang($options['lang'] ?? 'fr') : 'fr';
    if ($lang !== 'fr') { return biol_write(bio_facts($pdo, $id), $options, $lang, biol_own($pdo, $lang)); }
    if (function_exists('biol_own')) { $F = bio_facts($pdo, $id); $F['own'] = biol_own($pdo, 'fr'); }
    if (isset($F)) {
        if (is_file(__DIR__ . '/idees36_a.php')) { require_once __DIR__ . '/idees36_a.php'; return i36a_bio_generate($pdo, $id, $F, $options); }
        return bio_write($F, $options);
    }
    // 🧒 le ton « pour un enfant » et 📚 les chapitres d'une vie (lib/idees36_a.php) : la fiche, le livre de famille, la mise en page en profitent
    if (is_file(__DIR__ . '/idees36_a.php')) { require_once __DIR__ . '/idees36_a.php'; return i36a_bio_generate($pdo, $id, bio_facts($pdo, $id), $options); }
    return bio_write(bio_facts($pdo, $id), $options);
}

function bio_row(PDO $pdo, int $id): ?array
{
    try { $s = bio_stmt($pdo, 'SELECT * FROM person_biographies WHERE person_id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor(); return $r; }
    catch (Throwable $_) { return null; }
}

/** GET biography : le texte de l'app, ta version s'il y en a une, et si la fiche a changé depuis */
function bio_get(PDO $pdo, int $id, array $q = []): array
{
    if ($id <= 0) { throw new RuntimeException('Fiche introuvable.'); }
    $row = bio_row($pdo, $id);
    $saved = $row ? (json_decode((string) $row['options_json'], true) ?: []) : [];
    $o = bio_options(array_intersect_key($q, array_flip(['length', 'tone', 'jobs', 'witnesses', 'census', 'sources', 'lang'])) + $saved);
    $gen = bio_generate($pdo, $id, $o);
    $own = $row && trim((string) $row['text']) !== '' ? (string) $row['text'] : '';
    if ($own !== '' && function_exists('private_events_masked') && private_events_masked()) { $own = bio_strip_private($own); } // 🔒 en consultation
    return [
        'person_id' => $id, 'options' => $o, 'generated' => $gen['text'], 'paragraphs' => $gen['paragraphs'], 'notes' => $gen['notes'],
        'own' => $own, 'own_base' => $own !== '' ? (string) $row['generated_text'] : '',
        'changed' => $own !== '' && trim((string) $row['generated_text']) !== trim($gen['text']),
        'updated_at' => $row['updated_at'] ?? '', 'text' => $own !== '' ? $own : $gen['text'],
    ];
}

/** POST save_biography : {person_id, text ('' = revenir au texte de l'app), options, generated_text} ; options seules : {person_id, options} */
function bio_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['person_id'] ?? 0);
    $s = $pdo->prepare('SELECT id FROM persons WHERE id=?'); $s->execute([$id]);
    if (!$s->fetchColumn()) { throw new RuntimeException('Fiche introuvable.'); }
    $row = bio_row($pdo, $id);
    $o = bio_options(is_array($d['options'] ?? null) ? $d['options'] : (json_decode((string) ($row['options_json'] ?? '{}'), true) ?: []));
    $text = array_key_exists('text', $d) ? mb_substr(str_replace("\r", '', trim((string) $d['text'])), 0, 60000) : (string) ($row['text'] ?? '');
    $gen = array_key_exists('text', $d) ? ($text === '' ? '' : bio_generate($pdo, $id, $o)['text']) : (string) ($row['generated_text'] ?? '');
    $pdo->prepare('INSERT INTO person_biographies(person_id, text, generated_text, options_json) VALUES(?,?,?,?)
        ON CONFLICT(person_id) DO UPDATE SET text=excluded.text, generated_text=excluded.generated_text, options_json=excluded.options_json, updated_at=CURRENT_TIMESTAMP')
        ->execute([$id, $text, $gen, json_encode($o, JSON_UNESCAPED_UNICODE)]);
    if (array_key_exists('text', $d)) { log_change($pdo, 'person', $id, 'update', $text === '' ? 'Biographie : retour au texte de l’app' : 'Biographie : ta version gardée'); }
    return ['ok' => true] + bio_get($pdo, $id);
}

/**
 * 🔒 Sans les phrases d'événements confidentiels (celles qui commencent par 🔒, jusqu'au point) : pour ta version gardée quand
 * elle sort de l'app (exports, livre, site) ou se lit en consultation.
 */
function bio_strip_private(string $text): string
{
    if (!str_contains($text, trim(BIO_PRIVATE_MARK))) { return $text; }
    $out = preg_replace('/' . preg_quote(trim(BIO_PRIVATE_MARK), '/') . '[^\n]*?(?:\.(?=\s|$)|(?=\n)|$)[ \t]*/u', '', $text);
    return trim((string) preg_replace("/\n{3,}/", "\n\n", (string) $out));
}

/** Le texte à utiliser ailleurs (livre de famille, mise en page) : ta version, sinon celui de l'app avec tes réglages */
function bio_text_for(PDO $pdo, int $id): string
{
    $row = bio_row($pdo, $id);
    if ($row && trim((string) $row['text']) !== '') { return function_exists('private_events_masked') && private_events_masked() ? bio_strip_private((string) $row['text']) : (string) $row['text']; }
    $o = $row ? (json_decode((string) $row['options_json'], true) ?: []) : [];
    return bio_generate($pdo, $id, $o)['text'];
}

/**
 * 🔒 GET bio_living_mentions : les récits écrits à la main (« ta version ») qui nomment une personne vivante, probablement
 * vivante (statut inconnu, née il y a moins de 100 ans, sans décès) ou confidentielle. Le livre de famille prévient avant
 * l'export : le texte écrit à la main sort tel quel. Rien n'est modifié.
 */
function bio_living_mentions(PDO $pdo): array
{
    $norm = static function (string $t): string {
        $t = mb_strtolower($t);
        if (class_exists('Normalizer')) { $t = (string) preg_replace('/\p{Mn}+/u', '', (string) Normalizer::normalize($t, Normalizer::FORM_D)); }
        return ' ' . trim((string) preg_replace('/[^\p{L}\p{N}]+/u', ' ', $t)) . ' ';
    };
    $rows = $pdo->query("SELECT b.person_id, b.text FROM person_biographies b WHERE TRIM(b.text) <> ''")->fetchAll(PDO::FETCH_ASSOC);
    if (!$rows) { return ['items' => []]; }
    $people = [];
    foreach ($pdo->query(person_select())->fetchAll(PDO::FETCH_ASSOC) as $p) { $people[(int) $p['id']] = $p; }
    $now = (int) date_ici('Y');
    $hidden = [];
    foreach ($people as $id => $p) {
        $birth = isset($p['birth_year']) && $p['birth_year'] !== null && $p['birth_year'] !== '' ? (int) $p['birth_year'] : null;
        $status = (string) ($p['living_status'] ?? '');
        $living = $status === 'living' || (in_array($status, ['', 'unknown'], true) && $birth && $birth > $now - 100 && empty($p['death_year']));
        if (!$living && (int) ($p['is_private'] ?? 0) !== 1) { continue; }
        $first = trim((string) ($p['first_name'] ?? '')); $last = trim((string) ($p['last_name'] ?? ''));
        if ($first === '' || $last === '') { continue; }
        $first1 = preg_split('/\s+/u', $first)[0];
        $hidden[$id] = ['name' => trim($first . ' ' . $last), 'why' => $living ? 'vivante' : 'confidentielle',
            'keys' => array_unique([$norm($first1 . ' ' . $last), $norm($last . ' ' . $first1), $norm($first . ' ' . $last)])];
    }
    $items = [];
    foreach ($rows as $r) {
        $pid = (int) $r['person_id'];
        if (isset($hidden[$pid])) { continue; } // la fiche elle-même n'est pas dans le livre
        $txt = $norm((string) $r['text']);
        $found = [];
        foreach ($hidden as $hid => $h) {
            if ($hid === $pid) { continue; }
            foreach ($h['keys'] as $k) { if (trim($k) !== '' && str_contains($txt, $k)) { $found[] = ['id' => $hid, 'name' => $h['name'], 'why' => $h['why']]; break; } }
        }
        if ($found) {
            $p = $people[$pid] ?? [];
            $items[] = ['person_id' => $pid, 'person' => trim(($p['first_name'] ?? '') . ' ' . ($p['last_name'] ?? '')), 'mentions' => $found];
        }
    }
    return ['items' => $items];
}

/** Les tables de 📖 la biographie, 🌍 du monde autour et 🛠️ des métiers anciens (migration de lib/migrations.php) */
function recits_schema(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS person_biographies (
        person_id INTEGER PRIMARY KEY REFERENCES persons(id) ON DELETE CASCADE,
        text TEXT NOT NULL DEFAULT '',
        generated_text TEXT NOT NULL DEFAULT '',
        options_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS history_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        from_year INTEGER NOT NULL,
        to_year INTEGER NOT NULL,
        date_text TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'société',
        quand TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL DEFAULT '',
        place_id INTEGER REFERENCES places(id) ON DELETE SET NULL,
        reach TEXT NOT NULL DEFAULT 'commune' CHECK(reach IN ('commune','departement','france','monde')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_history_events_years ON history_events(from_year, to_year)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS old_trade_notes (
        trade_key TEXT PRIMARY KEY,
        notes TEXT NOT NULL DEFAULT '',
        sheet_id INTEGER REFERENCES topic_sheets(id) ON DELETE SET NULL,
        media_ids TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

require_once __DIR__ . '/biographie_journee.php';
require_once __DIR__ . '/biographie_langues.php'; // ✍️ phrases du récit à choisir, 🌐 récit dans d'autres langues // ⏳ « Une journée dans la vie de… » : un mode de ce générateur
