<?php
declare(strict_types=1);

/**
 * ✨ Trésors — lot 29 (groupe G, « noms et lignées » ; écran : assets/js/heritage-tresors-lot29g.js) : ce que ces trésors lisent
 * en plus dans la base. Lecture seule, rien ne part sur Internet (le sens d'un nom n'est lu que s'il est déjà gardé sur
 * l'ordinateur par 🌾 Son terroir ; le chercher en ligne passe par tr_nom, comme avant).
 *
 *   GET api.php?action=tresor29g&what=names → {
 *       variants: [{p, type, first, last, from, to, date}]   (les autres noms notés sur les fiches : name_variants)
 *       phon: {nom → clé phonétique}                          (les noms de la base qui se prononcent pareil : rfr_phon)
 *       spell: {nom → [graphies à essayer]}                    (enqb2_spellings, comme le bloc « Variantes du nom »)
 *       meaning: {nom → {text, url}}                           (le sens du nom de famille déjà gardé : Wiktionnaire, CC BY-SA)
 *       places: {id → {state, country}}                        (la région et le pays des lieux, pour « Mes origines en parts »)
 *       signatures: [{p, filename, x, y, w, h, year, title}]   (les zones « signature » repérées dans les actes : media_tags)
 *   }
 * Jamais une fiche vivante, confidentielle ou cachée au partage (ni, en consultation, ce qui y est caché).
 */

require_once __DIR__ . '/tresors.php';

/** les fiches qu'on ne montre jamais ici [id => true] */
function t29g_hidden(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    $memo = tresor_hidden_people($pdo);
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    foreach ($pdo->query("SELECT id FROM persons WHERE COALESCE(living_status,'')='living'" . ($hasPriv ? ' OR COALESCE(is_private,0)=1' : '')) as $r) { $memo[(int) $r['id']] = true; }
    try { foreach (tresor_share_hidden_all($pdo) as $h => $_) { $memo[(int) $h] = true; } }
    catch (Throwable $e) { foreach ($pdo->query('SELECT id FROM persons') as $r) { $memo[(int) $r['id']] = true; } } // dans le doute, personne
    return $memo;
}

function t29g_table(PDO $pdo, string $t): bool
{
    return (bool) $pdo->query('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=' . $pdo->quote($t))->fetchColumn();
}

function t29g_col(PDO $pdo, string $t, string $c): bool
{
    return (bool) $pdo->query('SELECT 1 FROM pragma_table_info(' . $pdo->quote($t) . ') WHERE name=' . $pdo->quote($c))->fetchColumn();
}

function t29g_names(PDO $pdo): array
{
    $hid = t29g_hidden($pdo);
    $variants = [];
    if (t29g_table($pdo, 'name_variants')) {
        foreach ($pdo->query("SELECT person_id, type, first_name, last_name, from_year, to_year, date_text FROM name_variants WHERE COALESCE(type,'')<>'misread' ORDER BY person_id, position, id") as $r) {
            $p = (int) $r['person_id']; if (isset($hid[$p])) { continue; }
            $f = trim((string) $r['first_name']); $l = trim((string) $r['last_name']); if ($f === '' && $l === '') { continue; }
            $variants[] = ['p' => $p, 'type' => mb_substr((string) $r['type'], 0, 30), 'first' => mb_substr($f, 0, 80), 'last' => mb_substr($l, 0, 80),
                'from' => $r['from_year'] !== null ? (int) $r['from_year'] : null, 'to' => $r['to_year'] !== null ? (int) $r['to_year'] : null, 'date' => mb_substr((string) $r['date_text'], 0, 40)];
            if (count($variants) >= 4000) { break; }
        }
    }
    // les noms de famille des fiches qu'on peut montrer, et ceux des autres noms notés
    $names = [];
    foreach ($pdo->query("SELECT id, last_name FROM persons WHERE TRIM(COALESCE(last_name,''))<>''") as $r) { if (!isset($hid[(int) $r['id']])) { $names[trim((string) $r['last_name'])] = true; } }
    foreach ($variants as $v) { if ($v['last'] !== '') { $names[$v['last']] = true; } }
    $names = array_slice(array_keys($names), 0, 1500);
    if (!function_exists('rfr_phon')) { require_once __DIR__ . '/recherche_fr.php'; }
    if (!function_exists('enqb2_spellings')) { require_once __DIR__ . '/enquete_blocs2.php'; }
    $phon = []; $spell = [];
    foreach ($names as $n) {
        $phon[$n] = function_exists('rfr_phon') ? rfr_phon($n) : '';
        if (count($spell) < 300) { $s = enqb2_spellings($n); if ($s) { $spell[$n] = array_slice($s, 0, 8); } }
    }
    // le sens déjà gardé sur l'ordinateur (🌾 Son terroir), sans aller en ligne
    $meaning = [];
    try {
        if (!function_exists('tr_meaning')) { require_once __DIR__ . '/terroir.php'; }
        foreach (array_slice($names, 0, 300) as $n) {
            $m = tr_meaning($n, 'nom', false);
            if ($m && !empty($m['text'])) { $meaning[$n] = ['text' => mb_substr((string) $m['text'], 0, 600), 'url' => (string) ($m['url'] ?? '')]; }
        }
    } catch (Throwable $e) { $meaning = []; }
    // la région et le pays des lieux
    $places = [];
    $hasState = t29g_col($pdo, 'places', 'state'); $hasCountry = t29g_col($pdo, 'places', 'country');
    if ($hasState || $hasCountry) {
        foreach ($pdo->query('SELECT id, ' . ($hasState ? "COALESCE(state,'')" : "''") . ' AS st, ' . ($hasCountry ? "COALESCE(country,'')" : "''") . ' AS co FROM places') as $r) {
            $st = trim((string) $r['st']); $co = trim((string) $r['co']);
            if ($st !== '' || $co !== '') { $places[(int) $r['id']] = ['state' => mb_substr($st, 0, 80), 'country' => mb_substr($co, 0, 80)]; }
        }
    }
    // les signatures repérées dans les actes
    $sigs = [];
    if (t29g_table($pdo, 'media_tags') && t29g_col($pdo, 'media_tags', 'tag_type')) {
        $sealed = function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '';
        foreach ($pdo->query("SELECT t.person_id, t.x, t.y, t.w, t.h, m.filename, COALESCE(m.title,'') AS title, COALESCE(m.date_text,'') AS date_text FROM media_tags t JOIN media m ON m.id=t.media_id
            WHERE t.tag_type='signature' AND m.media_type='image' AND t.w>0 AND t.h>0$sealed ORDER BY t.person_id, t.id LIMIT 2000") as $r) {
            $p = (int) $r['person_id']; if (isset($hid[$p])) { continue; }
            $y = preg_match('/\b(1[5-9]\d\d|20\d\d)\b/', (string) $r['date_text'], $mm) ? (int) $mm[1] : null;
            $sigs[] = ['p' => $p, 'filename' => (string) $r['filename'], 'x' => (float) $r['x'], 'y' => (float) $r['y'], 'w' => (float) $r['w'], 'h' => (float) $r['h'], 'year' => $y, 'title' => mb_substr((string) $r['title'], 0, 120)];
        }
    }
    return ['variants' => $variants, 'phon' => (object) $phon, 'spell' => (object) $spell, 'meaning' => (object) $meaning, 'places' => (object) $places, 'signatures' => $sigs];
}

function tresor29g_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor29g') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'names' => t29g_names($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
