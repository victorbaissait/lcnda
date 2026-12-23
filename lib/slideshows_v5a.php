<?php
declare(strict_types=1);

/**
 * 🎤 Présentation (façon Keynote) — ajouts v5a, côté serveur : ce que chaque diapositive garde en plus (slide.v5a), nettoyé
 * ici comme le reste (lib/slideshows.php → keynote_clean_slide). Interface : assets/js/heritage-keynote-v5a.js.
 *  links    : 112 liens d'un objet vers une autre diapositive (ou suivante, précédente, retour, première, dernière) ;
 *  rt       : 113 le temps passé sur la diapositive à la dernière répétition (secondes) ;
 *  comments : 115 les commentaires (texte, auteur, date, fait / pas fait) ;
 *  voice    : 117 la voix off (un son des médias, enregistré au micro dans l'app) ;
 *  sub      : 118 le sous-titre affiché pendant la lecture (et exporté en .vtt) ;
 *  quiz     : 121 une question à choix, la bonne réponse révélée au clic.
 */

const KN_V5A_TARGETS = ['#next', '#prev', '#back', '#first', '#last'];

function keynote_v5a_clean_slide(mixed $v): ?array
{
    if (!is_array($v)) { return null; }
    $r = [];
    $links = [];
    foreach (array_slice(is_array($v['links'] ?? null) ? array_values($v['links']) : [], 0, 60) as $l) {
        if (!is_array($l)) { continue; }
        $obj = kn_id($l['obj'] ?? null); $to = is_string($l['to'] ?? null) ? $l['to'] : '';
        if (!$obj || !(in_array($to, KN_V5A_TARGETS, true) || kn_id($to))) { continue; }
        $links[$obj] = ['obj' => $obj, 'to' => $to]; // un lien par objet
    }
    if ($links) { $r['links'] = array_values($links); }
    if (isset($v['rt']) && is_numeric($v['rt'])) { $r['rt'] = round(kn_num($v['rt'], 0, 86400, 0), 1); }
    $comments = [];
    foreach (array_slice(is_array($v['comments'] ?? null) ? array_values($v['comments']) : [], 0, 200) as $c) {
        if (!is_array($c)) { continue; }
        $text = trim(kn_text($c['text'] ?? '', 2000)); if ($text === '') { continue; }
        $at = is_string($c['at'] ?? null) && preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?(\.\d+)?Z?$/', $c['at']) ? $c['at'] : '';
        $comments[] = ['id' => kn_id($c['id'] ?? null) ?? ('c' . count($comments)), 'text' => $text, 'by' => trim(kn_text($c['by'] ?? '', 80)), 'at' => $at, 'done' => !empty($c['done'])]
            + (($o = kn_id($c['obj'] ?? null)) ? ['obj' => $o] : []);
    }
    if ($comments) { $r['comments'] = $comments; }
    if (is_array($v['voice'] ?? null) && kn_file_ok($v['voice']['filename'] ?? null)) {
        $r['voice'] = ['filename' => (string) $v['voice']['filename'], 'media_id' => (int) kn_num($v['voice']['media_id'] ?? 0, 0, 1e12, 0), 'dur' => round(kn_num($v['voice']['dur'] ?? 0, 0, 7200, 0), 1)];
    }
    $sub = trim(kn_text($v['sub'] ?? '', 2000)); if ($sub !== '') { $r['sub'] = $sub; }
    if (is_array($v['quiz'] ?? null)) {
        $q = trim(kn_text($v['quiz']['q'] ?? '', 300));
        $ch = array_values(array_filter(array_map(static fn($x) => trim(kn_text($x, 200)), array_slice(is_array($v['quiz']['choices'] ?? null) ? array_values($v['quiz']['choices']) : [], 0, 6)), static fn($x) => $x !== ''));
        if ($q !== '' && count($ch) >= 2) { $r['quiz'] = ['q' => $q, 'choices' => $ch, 'ans' => (int) kn_num($v['quiz']['ans'] ?? 0, 0, count($ch) - 1, 0), 'why' => trim(kn_text($v['quiz']['why'] ?? '', 400))]; }
    }
    return $r ?: null;
}

/**
 * 🌐 120 la page HTML autonome : avant de la fabriquer, l'app demande ici ce qui peut y paraître (fail-closed).
 * POST keynote_v5a_privacy {ids: [personnes des fiches posées], files: [images, vidéos des diapositives]} →
 *  people  : [id => fiche refaite ici, seulement avec ce qui paraît : parents, conjoints, enfants qui paraissent, sans
 *            événement confidentiel, sans événement de couple avec une personne cachée, portrait seulement sans personne cachée] ;
 *  hidden  : les personnes qui ne paraissent pas (vivantes, peut-être vivantes, confidentielles : website_v5a_people) ;
 *  refused : les fichiers où une personne cachée est reliée ou repérée (ou inconnus de la base) ;
 *  forbidden : les noms complets des personnes cachées, à retirer des textes écrits à la main (« [nom retiré] »).
 * {diagram: spec} → {diagram} : 📊 un diagramme qui sort, sans les personnes cachées (diagram_sans_vivants, lib/diagrams.php ; heritage-diagrams.js).
 */
function keynote_v5a_privacy(PDO $pdo, array $q): array
{
    if (function_exists('private_events_shadow') && !private_events_shadow($pdo)) { throw new RuntimeException('Les événements confidentiels n’ont pas pu être retirés : rien n’a été fabriqué.'); }
    if (!function_exists('vis_shadow')) { require_once __DIR__ . '/visibilite.php'; }
    if (!vis_shadow($pdo, true, true)) { throw new RuntimeException('Les éléments confidentiels n’ont pas pu être retirés : rien n’a été fabriqué.'); }
    $pp = website_v5a_people($pdo);
    if (!empty($pp['failed'])) { throw new RuntimeException('La vérification des personnes vivantes ou confidentielles n’a pas répondu : rien n’a été fabriqué.'); }
    $open = $pp['open'];
    if (is_array($q['diagram'] ?? null)) { require_once __DIR__ . '/diagrams.php'; return ['ok' => true, 'diagram' => (object) diagram_sans_vivants($pdo, $q['diagram'])]; }
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', is_array($q['ids'] ?? null) ? array_slice($q['ids'], 0, 2000) : [])))), 0, 500);
    $people = []; $hidden = [];
    foreach ($ids as $id) {
        if (!isset($open[$id])) { $hidden[] = $id; continue; }
        $p = $open[$id]; $ev = website_v5a_events($pdo, $id, $open); $fam = website_v5a_family($pdo, $id, $open);
        $fE = static function (array $tags) use ($ev): string { foreach ($ev as $e) { if (in_array($e['tag'], $tags, true)) { return implode(' · ', array_filter([$e['d'], $e['p']])); } } return ''; };
        $rel = static fn(array $list, int $n) => array_map(static fn($o) => ['name' => website_name($open[$o]), 'years' => website_years($open[$o])], array_slice($list, 0, $n));
        $portrait = '';
        $mid = (int) ($p['portrait_media_id'] ?? 0);
        if ($mid && website_v5a_media_ok($pdo, $mid, $open)) { $s = $pdo->prepare('SELECT filename FROM media WHERE id=?'); $s->execute([$mid]); $portrait = (string) $s->fetchColumn(); }
        $events = [];
        foreach ($ev as $e) { if ($e['y'] !== null) { $events[] = ['year' => $e['y'], 'label' => implode(' · ', array_filter([website_v5a_ev('fr', $e['tag'], $e['label']), $e['p']]))]; } }
        usort($events, static fn($a, $b) => $a['year'] <=> $b['year']);
        $people[$id] = ['name' => website_name($p), 'years' => website_years($p), 'occ' => trim((string) ($p['occupation'] ?? '')), 'portrait' => $portrait, 'sex' => (string) ($p['gender'] ?? ''),
            'birth' => $fE(['BIRT', 'BAPM', 'CHR']), 'marriage' => $fE(['MARR']), 'death' => $fE(['DEAT', 'BURI']),
            'parents' => $rel($fam['parents'], 2), 'partners' => $rel($fam['spouses'], 3), 'children' => $rel($fam['children'], 12), 'events' => array_slice($events, 0, 14)];
    }
    $forbid = website_v5a_forbidden($pdo, $open);
    foreach ($people as &$x) { $x['occ'] = website_v5a_redact_names($forbid, $x['occ']); } unset($x);
    $refused = [];
    foreach (array_slice(is_array($q['files'] ?? null) ? array_values($q['files']) : [], 0, 600) as $f) {
        if (!is_string($f) || $f === '') { continue; }
        $m = kn_file_ok($f) ? website_media_by_file($pdo, $f) : null;
        if (!$m || !website_v5a_media_ok($pdo, (int) $m['id'], $open)) { $refused[$f] = true; }
    }
    return ['ok' => true, 'people' => (object) $people, 'hidden' => $hidden, 'refused' => array_keys($refused), 'forbidden' => $forbid];
}
function keynote_v5a_privacy_dispatch(PDO $pdo, array $q): never
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { json_response(['error' => 'Mode consultation : pas d’export.', 'kiosk' => true], 423); }
    if (function_exists('lan_device') && lan_device()) { json_response(['error' => 'Invité du réseau : lecture seulement.'], 403); }
    try { json_response(keynote_v5a_privacy($pdo, $q)); }
    catch (Throwable $e) { error_log('LCNDA keynote_v5a_privacy : ' . $e->getMessage()); json_response(['error' => $e instanceof RuntimeException ? $e->getMessage() : 'La vérification n’a pas pu se faire : rien n’a été fabriqué.'], 503); }
}
