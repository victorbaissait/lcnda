<?php
declare(strict_types=1);

/**
 * 💬 La bulle des diagrammes (assets/js/heritage-diagram-bulle.js) : les personnes derrière une case, une barre, une part, un point…
 *   api.php?action=diagram_bulle&ids=1,2,3 → {people: [{ask (le numéro demandé), id (0 si masquée), name, gender, birth: {date, year, place}, death: {…}, photo, hidden}]}
 * Confidentialité, comme les cartes et les autres diagrammes : une fiche confidentielle n'est jamais nommée (« Fiche confidentielle »),
 * une personne vivante non plus (« Personne vivante ») ; ni dates, ni lieux, ni photo, ni numéro de fiche pour elles.
 * Seule exception : le propriétaire qui a coché « Montrer aussi les vivants (seulement chez toi) » (?vivants=1, voir dbl_show_living) ;
 * jamais en consultation ni pour un invité du réseau.
 * Lecture seule ; au plus 500 personnes par appel, dans l'ordre demandé.
 */

require_once __DIR__ . '/dates_feter.php'; // df_hidden_people : vivants et fiches confidentielles

function dbl_ids(string $raw, int $max = 500): array
{
    $out = [];
    foreach (explode(',', $raw) as $x) {
        $x = trim($x);
        if ($x === '' || !preg_match('/^\d{1,9}$/', $x)) { continue; }
        $out[(int) $x] = true;
        if (count($out) >= $max) { break; }
    }
    unset($out[0]);
    return array_keys($out);
}

/**
 * 👁 « Montrer aussi les vivants (seulement chez toi) » (⚙️ Réglages avancés des 🖱 Chiffres au survol, réglage
 * « genealogie-diagrammes-affichage ».vivants, envoyé par l'écran en ?vivants=1) : écouté SEULEMENT pour le propriétaire.
 * En consultation (kiosque), pour un appareil invité du réseau (lib/reseau_local.php), ou si l'on ne sait pas dire qui regarde :
 * jamais — les vivants restent masqués quoi que dise le réglage. Les fiches confidentielles, elles, restent toujours masquées.
 */
function dbl_viewer_is_owner(): bool
{
    if (!function_exists('kiosk_state')) { return false; } // on ne sait pas : on masque
    if (!empty(kiosk_state()['on'])) { return false; }
    if (function_exists('lan_device') && lan_device() !== null) { return false; }
    return true;
}

function dbl_show_living(array $q): bool
{
    return is_scalar($q['vivants'] ?? null) && (string) $q['vivants'] === '1' && dbl_viewer_is_owner();
}

/** id => 'living' | 'private' : ce qu'il faut masquer pour ce lecteur (les vivants ôtés si le propriétaire a choisi de les voir) */
function dbl_hidden_for(PDO $pdo, array $q): array
{
    $hidden = df_hidden_people($pdo);
    if (dbl_show_living($q)) { $hidden = array_filter($hidden, static fn($h) => $h !== 'living'); }
    return $hidden;
}

function diagram_bulle(PDO $pdo, array $q): array
{
    $ids = dbl_ids(is_scalar($q['ids'] ?? '') ? (string) ($q['ids'] ?? '') : '');
    if (!$ids) { return ['people' => []]; }
    $hidden = dbl_hidden_for($pdo, $q);
    $in = implode(',', $ids);
    $people = [];
    foreach ($pdo->query("SELECT p.id, p.first_name, p.last_name, p.gender, p.portrait_media_id, m.filename AS photo FROM persons p LEFT JOIN media m ON m.id = p.portrait_media_id WHERE p.id IN ($in)") as $r) {
        $people[(int) $r['id']] = $r;
    }
    // naissance (ou baptême) et décès (ou inhumation) : la date et le lieu du premier événement
    $ev = [];
    $sql = "SELECT e.person_id, t.gedcom_tag AS tag, e.date_text, e.year, COALESCE(NULLIF(e.sort_date,''), '') AS sd, COALESCE(pl.name, '') AS place
        FROM events e JOIN event_types t ON t.id = e.event_type_id LEFT JOIN places pl ON pl.id = e.place_id
        WHERE e.person_id IN ($in) AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI','CREM') ORDER BY e.person_id, COALESCE(e.year, 99999)";
    foreach ($pdo->query($sql) as $e) {
        $k = in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true) ? 'birth' : 'death';
        $pid = (int) $e['person_id'];
        $prio = in_array($e['tag'], ['BIRT', 'DEAT'], true) ? 0 : 1;
        if (isset($ev[$pid][$k]) && $ev[$pid][$k]['prio'] <= $prio) { continue; }
        $ev[$pid][$k] = ['prio' => $prio, 'date' => trim((string) ($e['date_text'] ?? '')) ?: (string) ($e['sd'] ?: ($e['year'] ?? '')), 'year' => $e['year'] !== null ? (int) $e['year'] : null, 'place' => (string) $e['place']];
    }
    $out = [];
    foreach ($ids as $id) {
        if (!isset($people[$id])) { continue; }
        $r = $people[$id]; $h = $hidden[$id] ?? '';
        if ($h === 'private' || $h === 'living') {
            $out[] = ['ask' => $id, 'id' => 0, 'name' => $h === 'private' ? 'Fiche confidentielle' : 'Personne vivante', 'gender' => '', 'birth' => null, 'death' => null, 'photo' => '', 'hidden' => $h];
            continue;
        }
        $pack = static fn($x) => $x ? ['date' => $x['date'], 'year' => $x['year'], 'place' => $x['place']] : null;
        $photo = (string) ($r['photo'] ?? '');
        $out[] = ['ask' => $id, 'id' => $id, 'name' => trim($r['first_name'] . ' ' . $r['last_name']) ?: 'Sans nom', 'gender' => (string) $r['gender'],
            'birth' => $pack($ev[$id]['birth'] ?? null), 'death' => $pack($ev[$id]['death'] ?? null),
            'photo' => $photo !== '' && !preg_match('#(^/|\.\.|^[a-z]+:)#i', $photo) ? 'media/' . rawurlencode($photo) : '', 'hidden' => ''];
    }
    return ['people' => $out];
}
