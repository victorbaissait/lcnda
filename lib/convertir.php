<?php
declare(strict_types=1);
/**
 * 🔄 Convertisseur (assets/js/app-convertir.js) : un fichier GEDCOM converti SANS TOUCHER À LA BASE.
 *  - 7 ⇄ 5.5.1 : le vrai import (import_gedcom_into_db) dans une base vide en mémoire (gedcom_clone_empty_db, comme l'essai
 *    d'import du rapport), puis le vrai export (export_gedcom) dans la version voulue ;
 *  - « en UTF-8 » : seulement les accents (ANSEL, Windows, Mac, DOS → UTF-8 : gedcom_text_to_utf8) et la ligne « 1 CHAR » ;
 *  - CSV ou tableur : une ligne par personne (noms, sexe, naissance, décès, parents), lue dans la base en mémoire.
 * Rien n'est écrit dans la base ni dans les médias ; le fichier reçu est lu puis effacé. POST seulement (CSRF ; refusé en mode
 * consultation par kiosk_guard, comme toute écriture). Essai : tests/test-convertir.js
 */

const CONV_ACTIONS = ['conv_gedcom'];
const CONV_GED_MAX = 200 * 1024 * 1024;

function conv_dispatch(PDO $pdo, string $action, bool $isWrite): never
{
    if (!$isWrite) { json_response(['error' => 'Cette action s’envoie en POST.'], 405); }
    try {
        if ($action === 'conv_gedcom') { conv_gedcom($pdo, $_FILES['file'] ?? null, (string) ($_POST['target'] ?? '')); }
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    }
    json_response(['error' => 'Action inconnue'], 404);
}

/** le fichier reçu : un vrai GEDCOM (« 0 HEAD » au début, quel que soit l'encodage) */
function conv_gedcom_text(?array $file): string
{
    if (!$file || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) { throw new LcndaBadInput('Fichier non reçu.'); }
    $size = (int) ($file['size'] ?? 0);
    if ($size <= 0) { throw new LcndaBadInput('Fichier vide.'); }
    if ($size > CONV_GED_MAX) { throw new LcndaBadInput('Fichier trop gros (plus de 200 Mo).'); }
    $raw = (string) @file_get_contents((string) $file['tmp_name']);
    $utf8 = gedcom_text_to_utf8($raw);
    if (!preg_match('/^\s*0\s+HEAD\b/u', $utf8)) { throw new LcndaBadInput('Ce n’est pas un fichier GEDCOM (il ne commence pas par « 0 HEAD »).'); }
    return $utf8;
}

/** la version annoncée par le fichier (« 2 VERS 7.0 » sous « 1 GEDC ») */
function conv_gedcom_version(string $text): string
{
    return preg_match('/(*ANYCRLF)^[ \t]*1[ \t]+GEDC[ \t]*$(?:\R[ \t]*[2-9][^\r\n]*)*?\R[ \t]*2[ \t]+VERS[ \t]+([0-9.]+)/mu', $text, $m) ? $m[1] : '';
}

function conv_gedcom(PDO $pdo, ?array $file, string $target): never
{
    if (!in_array($target, ['ged7', 'ged551', 'utf8', 'csv', 'json'], true)) { throw new LcndaBadInput('Format demandé inconnu.'); }
    $raw = (string) @file_get_contents((string) ($file['tmp_name'] ?? ''));
    $text = conv_gedcom_text($file);
    $name = preg_replace('/\.[a-z0-9]{1,8}$/i', '', basename(str_replace('\\', '/', (string) ($file['name'] ?? 'genealogie.ged')))) ?: 'genealogie';
    $name = mb_substr(preg_replace('/[\x00-\x1f\x7f<>:"\/\\\\|?*]+/u', '', $name) ?? 'genealogie', 0, 80);
    if ($target === 'utf8') {
        $from = gedcom_detect_encoding($raw);
        $out = preg_replace('/(*ANYCRLF)^([ \t]*1[ \t]+CHAR[ \t]+)[^\r\n]*/m', '${1}UTF-8', $text, 1) ?? $text; // aussi en retrait, ou aux lignes finies par « \r »
        if (!preg_match('/(*ANYCRLF)^[ \t]*1[ \t]+CHAR[ \t]/m', $out) && conv_gedcom_version($out) !== '7' && !str_starts_with(conv_gedcom_version($out), '7')) { $out = preg_replace('/^(0 HEAD[^\r\n]*\R)/', '${1}' . "1 CHAR UTF-8\n", $out, 1) ?? $out; }
        conv_send($out, $name . '-utf8.ged', 'text/plain; charset=utf-8', ['X-Conv-From' => rawurlencode($from)]);
    }
    // le vrai import, dans une base vide en mémoire
    require_once __DIR__ . '/gedcom_rapport.php';
    $tmp = (string) tempnam(sys_get_temp_dir(), 'lcconv');
    file_put_contents($tmp, $text);
    try {
        $mem = gedcom_clone_empty_db($pdo);
        $stats = import_gedcom_into_db($mem, $tmp, null, false);
    } finally { @unlink($tmp); }
    $persons = (int) $mem->query('SELECT count(*) FROM persons')->fetchColumn();
    $head = ['X-Conv-Persons' => (string) $persons, 'X-Conv-From' => rawurlencode(conv_gedcom_version($text) ?: '?')];
    if ($target === 'ged7' || $target === 'ged551') {
        $fh = fopen('php://temp', 'w+b');
        $sink = ['stream' => $fh, 'version' => $target === 'ged7' ? '7' : '5.5.1', 'media_prefix' => '', 'transcriptions' => true];
        export_gedcom($mem, $sink);
        rewind($fh); $out = (string) stream_get_contents($fh); fclose($fh);
        conv_send($out, $name . ($target === 'ged7' ? '-gedcom7' : '-gedcom551') . '.ged', 'text/plain; charset=utf-8', $head);
    }
    $rows = conv_gedcom_rows($mem);
    if ($target === 'json') { conv_send((string) json_encode(['rows' => $rows, 'stats' => $stats], JSON_UNESCAPED_UNICODE), $name . '.json', 'application/json; charset=utf-8', $head); }
    $csv = fopen('php://temp', 'w+b');
    fwrite($csv, "\xEF\xBB\xBF");
    foreach ($rows as $r) { fputcsv($csv, array_map('conv_csv_cell', $r), ';', '"', ''); } // une cellule « =… » n'est jamais calculée par le tableur
    rewind($csv); $out = (string) stream_get_contents($csv); fclose($csv);
    conv_send($out, $name . '.csv', 'text/csv; charset=utf-8', $head);
}

/** une ligne par personne : n°, nom, prénoms, sexe, naissance (date, lieu), décès (date, lieu), père, mère */
function conv_gedcom_rows(PDO $mem): array
{
    $rows = [['N°', 'Nom', 'Prénoms', 'Sexe', 'Naissance', 'Lieu de naissance', 'Décès', 'Lieu de décès', 'Père', 'Mère', 'Identifiant GEDCOM']];
    $ev = static function (string $tags) use ($mem): array {
        $out = [];
        $sql = "SELECT e.person_id, e.date_text, COALESCE(p.name,'') AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ($tags) ORDER BY e.id";
        foreach ($mem->query($sql)->fetchAll(PDO::FETCH_ASSOC) as $e) { $out[(int) $e['person_id']] ??= [(string) $e['date_text'], (string) $e['place']]; }
        return $out;
    };
    $birth = $ev("'BIRT','CHR','BAPM'");
    $death = $ev("'DEAT','BURI'");
    $names = [];
    $people = $mem->query('SELECT id, first_name, last_name, gender, gedcom_id FROM persons ORDER BY last_name, first_name, id')->fetchAll(PDO::FETCH_ASSOC);
    $sex = [];
    foreach ($people as $p) { $names[(int) $p['id']] = trim($p['first_name'] . ' ' . $p['last_name']); $sex[(int) $p['id']] = strtoupper((string) $p['gender']); }
    $parents = [];
    foreach ($mem->query('SELECT fc.child_id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id')->fetchAll(PDO::FETCH_ASSOC) as $f) {
        $parents[(int) $f['child_id']] ??= [(int) $f['partner1_id'], (int) $f['partner2_id']];
    }
    $sexOf = static fn(int $id): string => $sex[$id] ?? '';
    foreach ($people as $i => $p) {
        $id = (int) $p['id'];
        [$a, $b] = $parents[$id] ?? [0, 0];
        $father = $a && in_array($sexOf($a), ['M', 'MALE'], true) ? $a : ($b && in_array($sexOf($b), ['M', 'MALE'], true) ? $b : $a);
        $mother = $father === $a ? $b : $a;
        $g = strtoupper((string) $p['gender']);
        $rows[] = [(string) ($i + 1), (string) $p['last_name'], (string) $p['first_name'], in_array($g, ['M', 'MALE'], true) ? 'H' : (in_array($g, ['F', 'FEMALE'], true) ? 'F' : ''),
            $birth[$id][0] ?? '', $birth[$id][1] ?? '', $death[$id][0] ?? '', $death[$id][1] ?? '', $names[$father] ?? '', $names[$mother] ?? '', (string) $p['gedcom_id']];
    }
    return $rows;
}

/** une cellule CSV sans danger : « = + - @ » (ou tabulation) au début → une apostrophe devant, sauf un vrai nombre (même règle que
 *  tableur_csv_risky, lib/tableurs.php) ; un nom « =HYPERLINK(…) » venu d'un GEDCOM reçu reste du texte dans le tableur */
function conv_csv_cell(mixed $v): string
{
    $s = (string) $v;
    if ($s === '' || !in_array($s[0], ['=', '+', '-', '@', "\t", "\r"], true)) { return $s; }
    return preg_match('/^[-+]?\d+(?:[.,\s\x{00A0}\x{202F}]\d+)*(?:[eE][-+]?\d+)?$/u', $s) ? $s : "'" . $s;
}

function conv_send(string $body, string $filename, string $type, array $headers = []): never
{
    if (ob_get_level()) { @ob_end_clean(); }
    header('Content-Type: ' . $type);
    header('Content-Disposition: attachment; filename="' . str_replace('"', '', $filename) . '"; filename*=UTF-8\'\'' . rawurlencode($filename));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    foreach ($headers as $k => $v) { header($k . ': ' . $v); }
    header('Access-Control-Expose-Headers: Content-Disposition, ' . implode(', ', array_keys($headers)));
    echo $body;
    exit;
}
