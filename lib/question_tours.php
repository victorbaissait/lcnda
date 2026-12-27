<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 💬 Poser une question : les tournures courantes que les règles ne lisaient pas, ou lisaient de travers.
 *
 *  Récrites (qt_prepare, appelée par qs_prepare, lib/question_more.php) :
 *  - « Avec qui était marié X ? », « X est marié avec qui ? » → « Qui a épousé X ? » ;
 *  - « De qui X est-il le fils ? » → « Les parents de X ? » (ses parents, pas ses fils) ;
 *  - « X est-il mort ? », « X est-il vivant ? » (X mort) → « Quand est mort X ? » ;
 *  - « les vivants de plus de 80 ans », « qui a plus de 80 ans ? » → « vivants nés avant … » (l'année est dite) ;
 *  - « nés hors de France », « nés à l'étranger » → « pas nés en France ».
 *
 *  Répondues ici (qt_direct, appelée par qs_compound) :
 *  - « Quel était le métier de X ? », « métier de mon père » ;
 *  - « X est-il vivant ? » (X vivant) ;
 *  - « sans lieu de décès », « qui n'a pas de lieu de naissance ? » ;
 *  - « le mariage le plus long », « le couple marié le plus longtemps ».
 *
 *  Les questions écrites dans une autre langue arrivent ici en français (lib/question_i18n.php) : elles en profitent aussi.
 */

const QT_BE = '(?:est|était|etait|fut|a\s+été|a\s+ete|s\'est|s\'était|s\'etait)';
const QT_JOB = '(?:m[ée]tiers?|professions?|emplois?|travail|occupations?|gagne-pain)';
const QT_ALIVE = '/^\W*(?:est-ce\s+que\s+|est-ce\s+qu\')?(.+?)\s+(?:est|était|etait|serait)(?:\s*-\s*(?:il|elle))?\s+(?:d[ée]j[àa]\s+|encore\s+|toujours\s+)?(?:morte?|d[ée]c[ée]d[ée]e?|vivante?|en\s+vie)';

/** ces mots désignent-ils une personne : un nom de la base (« Petrus Mazaud »), ou une parenté (« mon père », « le frère de Louis ») ? */
function qt_who(PDO $pdo, string $x): bool
{
    $x = trim($x); if ($x === '' || mb_strlen($x) > 120) { return false; }
    if (preg_match('/^(?:mon|ma|mes|le|la|les)\s+\p{L}|^l\'\s*\p{L}/iu', $x)) { return function_exists('qs_kin_parse') && qs_kin_parse($pdo, $x) !== null; }
    $w = qs_name_at($pdo, $x);
    return $w !== null && (int) $w['len'] >= strlen(rtrim($x, " \t\n?!.")); // tout le texte est son nom
}

/** les personnes que désigne ce texte ; $chosen : celle choisie parmi des homonymes */
function qt_ids(PDO $pdo, string $x, int $chosen = 0): array
{
    $x = trim($x);
    if (preg_match('/^(?:mon|ma|mes|le|la|les)\s+|^l\'/iu', $x)) { $k = qs_kin_parse($pdo, $x, $chosen); if (!$k || isset($k['ask'])) { return []; } $r = qs_kin_resolve($pdo, $k); return $r['broken'] ? [] : array_values(array_map('intval', $r['ids'])); }
    $w = qs_name_at($pdo, $x); $l = $w ? array_values(array_map('intval', $w['ids'])) : [];
    return $chosen && in_array($chosen, $l, true) ? [$chosen] : $l;
}

/** quelqu'un de ce nom est-il noté vivant, sans aucun décès ? */
function qt_living(PDO $pdo, string $x): bool
{
    $all = qm_people($pdo);
    foreach (qt_ids($pdo, $x) as $id) { $p = $all[$id] ?? null; if ($p && $p['living'] === 'living' && $p['dy'] === null && !$p['dd'] && $p['dtext'] === '') { return true; } }
    return false;
}

/** une tournure → celle que les règles lisent ; la question telle quelle si rien ne correspond */
function qt_prepare(PDO $pdo, string $q): string
{
    $s = trim($q); $end = '\s*[?!.]*\s*$/iu';
    $first = static function (array $res) use ($pdo, $s): string { foreach ($res as $re) { if (preg_match($re, $s, $m) && qt_who($pdo, $m[1])) { return trim($m[1]); } } return ''; };
    // le conjoint
    $x = $first([
        '/^\W*(?:avec|à|a)\s+qui\s+' . QT_BE . '\s+(?:(?:il|elle)\s+)?mari[ée]e?\s+(.+?)' . $end,
        '/^\W*(?:avec|à|a)\s+qui\s+(.+?)\s+(?:est|était|etait|fut|s\'est|s\'était|a)(?:\s*-\s*t)?(?:\s*-\s*(?:il|elle))?\s+(?:été\s+)?mari[ée]e?' . $end,
        '/^\W*(.+?)\s+' . QT_BE . '\s+mari[ée]e?\s+(?:avec|à|a)\s+qui' . $end,
    ]);
    if ($x !== '') { return 'Qui a épousé ' . $x . ' ?'; }
    // son métier : une seule tournure, que qt_direct lit
    if (preg_match('/^\W*que\s+(?:faisait|fait|a\s+fait)\s+(.+?)\s+(?:dans\s+la\s+vie|comme\s+' . QT_JOB . ')' . $end, $s, $m) && qt_who($pdo, $m[1])) { return 'métier de ' . trim($m[1]); }
    // ses parents
    $x = $first([
        '/^\W*de\s+(?:qui|quels\s+parents)\s+(.+?)\s+(?:est|était|etait)(?:\s*-\s*(?:il|elle))?\s+(?:le\s+|la\s+|l\'\s*)?(?:fils|fille|enfant|n[ée]e?)' . $end,
        '/^\W*de\s+(?:qui|quels\s+parents)\s+(?:est|était|etait)\s+(?:le\s+fils|la\s+fille|l\'\s*enfant|n[ée]e?)\s+(.+?)' . $end,
        '/^\W*(.+?)\s+(?:est|était|etait)\s+(?:le\s+fils|la\s+fille|l\'\s*enfant)\s+de\s+qui' . $end,
    ]);
    if ($x !== '') { return 'Les parents de ' . $x . ' ?'; }
    // « est-il mort ? », « est-il vivant ? » : la date de son décès, sauf s'il est noté vivant (qt_direct le dit)
    if (preg_match(QT_ALIVE . $end, $s, $m) && qt_who($pdo, $m[1]) && !qt_living($pdo, $m[1])) { return 'Quand est mort ' . trim($m[1]) . ' ?'; }
    // « Qui est encore vivant ? », « Combien de personnes sont en vie ? »
    if (preg_match('/^\W*(?:qui\s+(?:est|sont)|qui\s+est-ce\s+qui\s+est|quelles?\s+personnes?\s+(?:est|sont)|(combien)(?:\s+de\s+personnes)?\s+sont)\s+(?:encore\s+|toujours\s+)?(?:vivante?s?|en\s+vie)' . $end, $s, $m)) { return ($m[1] ?? '') !== '' ? 'combien de vivants' : 'les vivants'; }
    // l'âge des vivants : leur année de naissance
    $f = strtolower(ascii_fold($s));
    if (preg_match('/\b(vivante?s?|en vie)\b|^\W*(?:qui|combien(?: de personnes)?|quelles personnes|ceux qui|les personnes qui)\s+(?:a|ont)\s+(?:plus|moins|entre|au moins|au plus)\b/', $f) && !preg_match('/\b(morte?s?|deced\w+|deces|mariee?s?|mariages?|nee?s?|naiss\w+|enfants?|etaient|etait|vivaient|vivait|avaient|avait|ans apres|ans avant)\b/', $f)) {
        $Y = (int) date_ici('Y'); $n = '(\d{1,3})';
        $q2 = preg_replace_callback('/\s*(?:[âa]g[ée]e?s?\s+)?(?:qui\s+(?:a|ont)\s+|(?<=\bqui)\s+(?:a|ont)\s+|(?<=\bpersonnes)\s+(?:a|ont)\s+)?(?:(?:de\s+)?(plus|moins)\s+de\s+' . $n . '|(?:d\')?(au\s+moins|au\s+plus)\s+' . $n . '|(?:de\s+|entre\s+)' . $n . '\s+(?:à|a|et)\s+' . $n . ')\s+ans(?![\p{L}])/iu', static function (array $m) use ($Y): string {
            if (($m[5] ?? '') !== '') { [$a, $b] = [min((int) $m[5], (int) $m[6]), max((int) $m[5], (int) $m[6])]; return ' nés entre ' . ($Y - $b) . ' et ' . ($Y - $a); }
            if (($m[3] ?? '') !== '') { $v = (int) $m[4]; return preg_match('/moins/iu', $m[3]) ? ' nés avant ' . ($Y - $v + 1) : ' nés après ' . ($Y - $v - 1); }
            return strtolower($m[1]) === 'plus' ? ' nés avant ' . ($Y - (int) $m[2]) : ' nés après ' . ($Y - (int) $m[2]);
        }, $s, 1, $k);
        if ($k && $q2 !== null) { return trim(preg_match('/\b(vivante?s?|en vie)\b/', $f) ? $q2 : (preg_match('/^\W*combien/', $f) ? 'combien de vivants' : 'les vivants') . preg_replace('/^.*?(?= nés )/u', '', $q2)); }
    }
    // nés ailleurs que dans un pays, un département, une ville
    $q = (string) preg_replace_callback('/(?<![\p{L}])(n[ée]e?s?)\s+(?:à\s+l\'\s*[ée]tranger|hors\s+(?:de\s+la\s+|de\s+|d\'\s*)france|en\s+dehors\s+(?:de\s+la\s+|de\s+|d\'\s*)france)(?![\p{L}])/iu', static fn($m) => 'pas ' . mb_strtolower($m[1]) . ' en France', $q);
    return (string) preg_replace_callback('/(?<![\p{L}])(n[ée]e?s?)\s+hors\s+(?:de\s+la\s+|du\s+|de\s+l\'\s*|de\s+|d\'\s*)(?=\p{Lu})/iu', static fn($m) => 'pas ' . mb_strtolower($m[1]) . ' à ', $q);
}

/** une réponse directe : la forme de qm_answer, ou null */
function qt_direct(PDO $pdo, string $q, int $personId = 0): ?array
{
    $s = trim($q); $end = '\s*[?!.]*\s*$/iu'; $f = ' ' . implode(' ', fold_words($s)) . ' ';
    $all = null; $name = static function (int $id) use ($pdo, &$all): string { $all ??= qm_people($pdo); return isset($all[$id]) ? qm_name($all[$id]) : ''; };
    // ── le métier
    foreach ([
        '/^\W*quel(?:le)?s?\s+(?:est|était|etait|fut|sont|étaient|etaient)\s+(?:le|la|les|l\')\s*' . QT_JOB . '\s+(?:de\s+|d\'\s*)(.+?)' . $end,
        '/^\W*quel(?:le)?s?\s+' . QT_JOB . '\s+(?:faisait|exerçait|exercait|avait|pratiquait|a\s+(?:fait|exerc[ée]|eus?))\s+(.+?)' . $end,
        '/^\W*(?:le\s+|la\s+|l\'\s*)?' . QT_JOB . '\s+(?:de\s+|d\'\s*)(.+?)' . $end,
        '/^\W*(.+?)\s+(?:faisait|exerçait|exercait|avait)\s+quel(?:le)?\s+' . QT_JOB . $end,
    ] as $re) {
        if (!preg_match($re, $s, $m) || !qt_who($pdo, $m[1])) { continue; }
        $l = array_values(array_unique(qt_ids($pdo, $m[1], $personId))); if (!$l) { break; }
        $all ??= qm_people($pdo); $say = []; $rows = [];
        foreach (array_slice($l, 0, 60) as $id) { $o = trim((string) ($all[$id]['occupation'] ?? '')); $rows[] = [$id, $name($id), $o !== '' ? $o : i18n_t('métier inconnu')]; if (count($say) < 4) { $say[] = i18n_t('{name} : {what}.', ['name' => $name($id), 'what' => $o !== '' ? $o : i18n_t('métier inconnu')]); } }
        return qm_answer([i18n_t('Métier'), qs_show($m[1])], implode(' ', $say), ['ids' => $l, '_via' => 'suite'] + (count($l) > 1 ? ['rows' => qm_rows($rows, 60)] : []));
    }
    // ── « X est-il vivant ? », « X est-il mort ? » : quelqu'un de noté vivant (un mort : « Quand est mort X ? », qt_prepare)
    if (preg_match(QT_ALIVE . $end, $s, $m) && qt_who($pdo, $m[1]) && ($l = qt_ids($pdo, $m[1], $personId))) {
        $all ??= qm_people($pdo); $say = [];
        foreach (array_slice($l, 0, 4) as $id) {
            $p = $all[$id] ?? null; if (!$p) { continue; } $fem = $p['gender'] === 'female';
            $dead = $p['dy'] !== null || $p['dd'] || $p['dtext'] !== '' || $p['living'] === 'deceased';
            $say[] = $dead ? i18n_t('{name} : {what}.', ['name' => $name($id), 'what' => i18n_t($fem ? 'décédée' : 'décédé') . ($p['dy'] ? ' (' . $p['dy'] . ')' : '')])
                : ($p['living'] === 'living' ? i18n_t('{name} : {what}.', ['name' => $name($id), 'what' => i18n_t($fem ? 'vivante' : 'vivant')]) : i18n_t('La date n’est pas connue pour {name}.', ['name' => $name($id)]));
        }
        if ($say) { return qm_answer([i18n_t('vivants ou probablement vivants'), qs_show($m[1])], implode(' ', $say), ['ids' => $l, '_via' => 'suite']); }
    }
    // ── « Quel âge a X ? » : son âge aujourd'hui, seulement s'il est noté vivant (sinon ses dates répondent)
    if (preg_match('/^\W*(?:quel\s+[âa]ge\s+(?:a|a-t-il|a-t-elle)\s+(.+?)|(.+?)\s+a\s+quel\s+[âa]ge)(?:\s+aujourd\'hui|\s+maintenant)?' . $end, $s, $m) && qt_who($pdo, $x = trim(($m[1] ?? '') !== '' ? $m[1] : $m[2]))) {
        $all ??= qm_people($pdo); $say = []; $l = [];
        foreach (qt_ids($pdo, $x, $personId) as $id) {
            $p = $all[$id] ?? null; if (!$p || !$p['by'] || $p['living'] !== 'living' || $p['dy'] !== null || $p['dd'] || $p['dtext'] !== '') { continue; }
            $age = qm_age($p['bd'], $p['by'], date_ici('Y-m-d'), (int) date_ici('Y')); if ($age === null || $age < 0 || $age > 120) { continue; }
            $l[] = $id; if (count($say) < 4) { $say[] = i18n_t('{name} : {what}.', ['name' => $name($id), 'what' => ($p['bd'] ? '' : '≈ ') . qm_years($age)]); }
        }
        if ($say) { return qm_answer([qs_show($x)], implode(' ', $say), ['ids' => $l, '_via' => 'suite']); }
    }
    // ── une naissance, un décès sans lieu
    if (preg_match('/ (?:sans (?:aucun )?lieu|(?:n a|n ont|a|ont) pas (?:de|le|son|leur) lieu|lieu) (?:de |du |d )?(?:leur |son |sa )?(naissance|deces|mort)(?: (?:est |sont |reste |restent )?(?:inconnue?s?|manquante?s?|vides?|absente?s?|pas (?:connue?s?|note\w*|renseigne\w*)|manque|manquent))? /', $f, $m) && preg_match('/ (?:sans|pas|inconnue?s?|manquante?s?|vides?|absente?s?|manque|manquent) /', $f) && !preg_match('/ (?:quel|quelle|ou) (?:est|etait) /', $f)) {
        $k = $m[1] === 'naissance' ? 'b' : 'd'; $l = []; $fil = qm_filters($pdo, trim($f));
        foreach (qm_humans($pdo) as $id => $p) {
            if ($p[$k . 'place_id'] || trim($p[$k . 'place']) !== '') { continue; }
            if ($k === 'd' && !($p['dy'] !== null || $p['dd'] || $p['dtext'] !== '' || $p['living'] === 'deceased')) { continue; } // un vivant n'a pas de lieu de décès : rien ne manque
            if (!qm_keep($fil, $p)) { continue; }
            $l[] = $id;
        }
        return qm_answer(array_merge([i18n_t($k === 'b' ? 'Naissance sans lieu' : 'Décès sans lieu')], $fil['label']), qs_count_answer('combien', count($l)), ['ids' => $l, '_via' => 'suite']);
    }
    // ── le mariage le plus long, le plus court
    if (preg_match('/ (?:mariages?|unions?|couples?|maries|mariees) /', $f) && preg_match('/ (?:plus (longtemps|longs?|longues?|longue duree|courts?|courtes?|brefs?|breves?)) /', $f, $m) && !preg_match('/ (?:enfants?|distance|loin|km|kilometres?) /', $f)) {
        $short = (bool) preg_match('/^(court|bref|breve)/', $m[1]); $all ??= qm_people($pdo); $l = [];
        foreach (qm_couples($pdo) as $c) {
            $a = $all[$c['a']] ?? null; $b = $all[$c['b']] ?? null; if (!$c['my'] || !$a || !$b) { continue; }
            // la fin : le premier des deux décès (il faut une année) ; les deux vivants : aujourd'hui
            $ends = []; foreach ([$a, $b] as $p) { if ($p['dy']) { $ends[] = [$p['dd'], $p['dy']]; } elseif ($p['living'] !== 'living') { continue 2; } }
            usort($ends, static fn($x, $y) => $x[1] <=> $y[1] ?: strcmp((string) $x[0], (string) $y[0]));
            $e = $ends[0] ?? [date_ici('Y-m-d'), (int) date_ici('Y')]; $age = qm_age($c['md'], $c['my'], $e[0], $e[1]);
            if ($age !== null && $age >= 0 && $age < 100) { $l[] = [[$c['a'], $c['b']], i18n_t('{a} et {b} (mariés en {y})', ['a' => qm_name($a), 'b' => qm_name($b), 'y' => $c['my']]), $age]; }
        }
        usort($l, static fn($x, $y) => $short ? $x[2] <=> $y[2] : $y[2] <=> $x[2]);
        return qm_answer([i18n_t('Durée du mariage')], $l ? i18n_t('{name} : {what}.', ['name' => $l[0][1], 'what' => qm_years($l[0][2])]) : i18n_t('Pas assez de dates (naissance et mariage).', [], 'question'), ['ids' => $l ? $l[0][0] : [], 'rows' => qm_rows(array_map(static fn($r) => [$r[0], $r[1], qm_years($r[2])], $l)), '_via' => 'suite']);
    }
    return null;
}
