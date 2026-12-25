<?php
declare(strict_types=1);

/**
 * 📅 Une année à deux chiffres (« 12/05/87 », « 12 mai 87 ») : lue « an 87 » par les tris. La date n'est jamais changée toute seule :
 * la fenêtre pose la question (assets/js/app-ui.js, UI.twoDigitYear, même lecture), un import le dit à la fin, « ✅ Contrôle de la base »
 * le signale. Essai : tests/test-choix-dates.js
 */

const DD2_MONTHS = '(?:janv(?:ier)?|fevr?(?:ier)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|aout|sept?(?:embre)?|oct(?:obre)?|nov(?:embre)?|dec(?:embre)?|january|february|march|april|june|july|august|september|october|november|december)';

/** les deux chiffres de l'année (« 87 »), ou '' */
function dd2_year(string $text, string $calendar = 'gregorian'): string
{
    if (!in_array($calendar, ['', 'gregorian', 'julian'], true) || !preg_match('/\d\d/', $text)) { return ''; }
    $s = strtolower(str_replace(['’', '‘'], "'", function_exists('ascii_fold') ? ascii_fold($text) : $text));
    if (preg_match('/\ban\s+[ivx\d]/', $s)) { return ''; } // calendrier républicain
    if (preg_match('#(?<![\d/.\-])(\d{1,2})[/.\-](\d{1,2})[/.\-] ?\'?(\d{2})(?!\d|[/.\-]\d|[:h]\d)#', $s, $m) && $m[1] >= 1 && $m[1] <= 31 && $m[2] <= 12) { return $m[3]; }
    if (preg_match('/(?<!\d)(?:1er|(\d{1,2})) +' . DD2_MONTHS . '\.? +\'?(\d{2})(?![\d:h°])/', $s, $m) && (int) $m[1] <= 31) { return $m[2]; }
    return '';
}

/**
 * Les événements concernés (après le n° $after : ceux d'un import). ['count' => n, 'list' => [{event_id, person_id, name, label, date}]]
 */
function dd2_list(PDO $pdo, int $after = 0, int $limit = 200): array
{
    $count = 0; $list = [];
    $q = $pdo->prepare("SELECT id, person_id, family_id, event_type_id, date_text, date_calendar FROM events WHERE id > CAST(? AS INTEGER) AND date_text GLOB '*[0-9][0-9]*' ORDER BY id");
    $q->execute([$after]);
    $name = $pdo->prepare('SELECT first_name, last_name FROM persons WHERE id=?');
    $type = $pdo->prepare('SELECT label FROM event_types WHERE id=?');
    $couple = $pdo->prepare('SELECT COALESCE(partner1_id, partner2_id) FROM families WHERE id=?');
    while ($r = $q->fetch(PDO::FETCH_ASSOC)) {
        if (dd2_year((string) $r['date_text'], (string) $r['date_calendar']) === '') { continue; }
        if (++$count > $limit) { continue; }
        $pid = (int) $r['person_id'];
        if (!$pid && $r['family_id']) { $couple->execute([(int) $r['family_id']]); $pid = (int) $couple->fetchColumn(); }
        $name->execute([$pid]); $p = $name->fetch(PDO::FETCH_ASSOC) ?: [];
        $type->execute([(int) $r['event_type_id']]);
        $list[] = ['event_id' => (int) $r['id'], 'person_id' => $pid, 'name' => trim(($p['first_name'] ?? '') . ' ' . ($p['last_name'] ?? '')), 'label' => (string) $type->fetchColumn(), 'date' => (string) $r['date_text']];
    }
    return ['count' => $count, 'list' => $list];
}
