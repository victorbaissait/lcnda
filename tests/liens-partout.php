<?php
/**
 * 🛟 Aide des essais (tests/test-audit-5.js) : tout ce qui, dans la base, peut désigner une personne, une photo, un lieu, une source…
 * Elle crée TOUTES les tables (celles du schéma et celles créées à la demande, lues dans le code), y met une ligne par lien possible, puis dit
 * ce qui désigne encore un élément et ce qui a changé entre deux moments. Une table ajoutée demain est donc essayée d'elle-même.
 *   php tests/liens-partout.php remplir <base> <sorte> <n°> [table] : des lignes partout qui désignent (sorte, n°) ; avec une table : et sous sa ligne n°, sur trois niveaux
 *   php tests/liens-partout.php refs <base> <sorte> <n°>            : « table.colonne nombre » de ce qui le désigne encore
 *   php tests/liens-partout.php photo <base> <fichier.json>         : toutes les lignes, table par table
 *   php tests/liens-partout.php diff <a.json> <b.json>              : lignes perdues et en plus (l'ordre et les dates de modification ne comptent pas)
 */
if (PHP_SAPI !== 'cli') { exit; }
ini_set('memory_limit', '2G');
const DATES = 'created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP';
/** journaux, ↶, calculs refaits seuls, index de recherche, téléchargements : ils ne suivent pas une fiche */
const PAS = '/^(sqlite_|person_search|data_gen$|app_migrations$|meta$|change_log$|cache$|ro_undo$|tresor_trash$|undo_keep$|app_lock$|access_log$|sync_|lcnda_bg_jobs$|insee_|tc_fts|atelier_fts|sens_index|media_links_new$|ban_addresses|addr_|commune_contours|calc_cache|media_transcription_search|event_types$)/';
const DE_PERSONNE = ['ancestor_id', 'ancestor2_id', 'deceased_id', 'child_id', 'carer_id', 'ringer_id', 'observer_id', 'root_person_id', 'partner1_id', 'partner2_id'];
const SORTES = ['persons' => 'person', 'events' => 'event', 'families' => 'family', 'places' => 'place', 'sources' => 'source', 'media' => 'media', 'notes' => 'note', 'archive_services' => 'archive_service'];
const COUPLES = [['entity_type', 'entity_id'], ['a_type', 'a_id'], ['b_type', 'b_id'], ['target_type', 'target_id'], ['item_type', 'item_id'], ['dst_kind', 'dst_id'], ['to_type', 'to_id'], ['link_kind', 'link_id'], ['for_kind', 'for_id'], ['target_kind', 'target_id'], ['ref_kind', 'ref_id'], ['owner_type', 'owner_id']];
/** les autres fiches, celles que les lignes d'à côté désignent */
const AUTRES = ['person' => 3, 'event' => 1, 'family' => 1, 'place' => 1, 'source' => 1, 'media' => 1, 'note' => 1, 'archive_service' => null];

function ouvrir(string $f): PDO { $d = new PDO('sqlite:' . $f, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]); $d->exec('PRAGMA busy_timeout=20000'); return $d; }
function tables(PDO $d): array { $o = []; foreach ($d->query("SELECT name, sql FROM sqlite_master WHERE type='table'") as $r) { if (!preg_match(PAS, $r['name']) && stripos((string) $r['sql'], 'VIRTUAL TABLE') === false) { $o[$r['name']] = (string) $r['sql']; } } ksort($o); return $o; }
function colonnes(PDO $d, string $t): array { static $c = []; return $c[$t] ??= $d->query("PRAGMA table_info(\"$t\")")->fetchAll(); }
/** [colonne => [table visée, colonne visée]] */
function cles(PDO $d, string $t): array { static $c = []; if (!isset($c[$t])) { $c[$t] = []; foreach ($d->query("PRAGMA foreign_key_list(\"$t\")") as $f) { $c[$t][$f['from']] = [$f['table'], $f['to'] ?: 'id']; } } return $c[$t]; }
/** la sorte de fiche que désigne une colonne sans clé étrangère */
function sorte(string $c): ?string
{
    if ($c === 'person_id' || str_ends_with($c, '_person_id') || in_array($c, DE_PERSONNE, true)) { return 'person'; }
    if ($c === 'media_id' || str_ends_with($c, '_media_id') || $c === 'correspondence_reply_to_media_id') { return 'media'; }
    foreach (['place', 'event'] as $k) { if ($c === $k . '_id' || str_ends_with($c, '_' . $k . '_id')) { return $k; } }
    if ($c === 'family_id') { return 'family'; }
    return $c === 'service_id' || str_ends_with($c, '_service_id') ? 'archive_service' : null;
}
/** toutes les tables créées à la demande par le code, lues dans lib/ et api.php */
function creer_tout(PDO $d): void
{
    foreach ([...glob(dirname(__DIR__) . '/lib/*.php'), dirname(__DIR__) . '/api.php'] as $f) {
        $s = (string) file_get_contents($f);
        preg_match_all('/CREATE TABLE IF NOT EXISTS\s+[A-Za-z_]\w*\s*\(/', $s, $m, PREG_OFFSET_CAPTURE);
        foreach ($m[0] as [$head, $at]) {
            for ($i = $at + strlen($head) - 1, $n = 0, $end = min(strlen($s), $i + 20000); $i < $end; $i++) { if ($s[$i] === '(') { $n++; } elseif ($s[$i] === ')' && --$n === 0) { break; } }
            $sql = (string) preg_replace(["/'\s*\.\s*'/", '/"\s*\.\s*"/'], '', strtr(substr($s, $at, $i - $at + 1), ["\\'" => "'", '\\"' => '"']));
            try { $d->exec(str_replace(['{$ts}', '$ts'], (str_contains($f, 'suivi_plus') ? 'deleted INTEGER NOT NULL DEFAULT 0, ' : '') . DATES, $sql)); } catch (Throwable) {}
        }
    }
}
function valeur(array $c, string $sql): mixed
{
    static $n = 0; $n++; $name = $c['name']; $type = strtoupper((string) $c['type']);
    if (preg_match('/\b' . preg_quote($name, '/') . '\b["`]?[^,]*?CHECK\s*\(\s*["`]?' . preg_quote($name, '/') . '["`]?\s+IN\s*\(([^)]*)\)/i', $sql, $m) && preg_match("/'([^']+)'/", $m[1], $q)) { return $q[1]; }
    if (preg_match('/^(lat|latitude)$|_lat$/', $name)) { return 47.1; }
    if (preg_match('/^(lon|longitude)$|_lon$/', $name)) { return 2.5; }
    if (str_contains($name, 'year')) { return 1850; }
    if (preg_match('/_json$|^data$|config|options|settings/', $name)) { return '{}'; }
    if (preg_match('/date|_at$|^day$/', $name)) { return '1850-01-02'; }
    if (str_contains($type, 'INT')) { return preg_match('/^(deleted|undone|hidden|archived|is_|show_)/', $name) ? 0 : 1; }
    if (preg_match('/REAL|NUM|FLOA/', $type)) { return 1.5; }
    return str_contains($type, 'BLOB') ? "\x89PNG\xFF\x00" . $n : 'v' . $n;
}
/** une ligne dans $t : la colonne $col reçoit $id (ou le couple [colonne de la sorte, colonne du n°, sorte, n°]) ; les autres désignent d'autres fiches */
function ligne(PDO $d, string $t, ?string $col, int $id, ?array $couple = null, int $fond = 0): ?string
{
    static $u = 0; $sql = tables_sql($d)[$t] ?? ''; $cles = cles($d, $t); $row = [];
    $pk = array_filter(colonnes($d, $t), static fn($c) => (int) $c['pk'] > 0);
    foreach (colonnes($d, $t) as $c) {
        $name = $c['name'];
        if ($name === $col) { $row[$name] = $id; continue; }
        if (count($pk) === 1 && $c['pk'] && $name === 'id' && str_contains(strtoupper((string) $c['type']), 'INT')) { continue; }
        if (isset($cles[$name])) {
            [$p, $to] = $cles[$name]; $k = SORTES[$p] ?? null;
            if ($p === $t) { $row[$name] = null; }
            elseif ($k !== null) { $row[$name] = AUTRES[$k]; }
            else {
                $q = "SELECT max(\"$to\") FROM \"$p\" HAVING count(*) > 0"; $v = $d->query($q)->fetchColumn();
                if ($v === false && $fond < 6) { ligne($d, $p, null, 0, null, $fond + 1); $v = $d->query($q)->fetchColumn(); }
                $row[$name] = $v === false ? null : $v;
            }
        } elseif ($k = sorte($name)) { $row[$name] = AUTRES[$k] ?? ($c['notnull'] ? 1 : null); }
        elseif (in_array($name, ['sire_id', 'dam_id'], true)) { $row[$name] = null; } // les parents d'un animal : la même table, sans clé
        else { $row[$name] = valeur($c, $sql); }
    }
    if ($couple) { $row[$couple[0]] = $couple[2]; $row[$couple[1]] = $couple[3]; }
    for ($essai = 0, $err = ''; $essai < 16; $essai++) {
        try { $d->prepare("INSERT INTO \"$t\"(" . implode(',', array_map(static fn($c) => "\"$c\"", array_keys($row))) . ') VALUES(' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row)); return null; }
        catch (Throwable $e) {
            $err = $e->getMessage(); $bad = null;
            foreach (array_keys($row) as $c) { if ($c !== $col && !($couple && in_array($c, [$couple[0], $couple[1]], true)) && preg_match('/\b' . preg_quote($c, '/') . '\b/', $err)) { $bad = $c; break; } }
            if ($bad === null) { return $err; }
            if (!str_contains($err, 'UNIQUE')) { unset($row[$bad]); }
            elseif (is_string($row[$bad])) { $row[$bad] = 'u' . ++$u; }
            elseif (is_int($row[$bad]) && !isset($cles[$bad]) && !sorte($bad)) { $row[$bad] = 1000 + ++$u; }
            else { return $err; }
        }
    }
    return $err;
}
function tables_sql(PDO $d): array { static $o = null; return $o ??= tables($d); }
/** les colonnes de $t qui désignent la table $mere (clé étrangère, ou nom de colonne) */
function vers(PDO $d, string $t, string $mere, ?string $sorte): array
{
    $o = []; $cles = cles($d, $t);
    foreach (colonnes($d, $t) as $c) { $n = $c['name']; if (($cles[$n][0] ?? null) === $mere || (!isset($cles[$n]) && $sorte !== null && $sorte !== 'source' && sorte($n) === $sorte) || ($mere === 'sources' && $n === 'source_record_id')) { $o[] = $n; } }
    return $o;
}
function couples(PDO $d, string $t): array { $cols = array_column(colonnes($d, $t), 'name'); return array_filter(COUPLES, static fn($x) => in_array($x[0], $cols, true) && in_array($x[1], $cols, true)); }

[, $quoi, $f] = $argv + [null, '', ''];
if ($quoi === 'remplir') {
    [$d, $sorte, $id, $mere] = [ouvrir($f), $argv[3], (int) $argv[4], $argv[5] ?? '']; $d->exec('PRAGMA foreign_keys=ON'); creer_tout($d); $n = 0; $non = [];
    $noter = static function (?string $e, string $ou) use (&$n, &$non): bool { if ($e === null) { $n++; return true; } $non[] = "$ou : $e"; return false; };
    if ($mere === '') { $mere = (string) array_search($sorte, SORTES, true); $niveaux = 0; } else { $niveaux = 2; while ((int) $d->query("SELECT COALESCE(max(id),0) FROM \"$mere\"")->fetchColumn() < $id) { if ($e = ligne($d, $mere, null, 0)) { fwrite(STDERR, "$mere : $e\n"); exit(1); } } }
    for ($q = [[$mere, $id, 0]]; $q;) {
        [$m, $mid, $niv] = array_shift($q); $un = preg_replace(['/ies$/', '/s$/'], ['y', ''], $m, 1);
        foreach (tables_sql($d) as $t => $_) {
            if ($t === $m) { continue; }
            $cols = vers($d, $t, $m, $niveaux || $niv ? null : $sorte);
            if ($niveaux && !$niv) { foreach (array_column(colonnes($d, $t), 'name') as $c) { if (!isset(cles($d, $t)[$c]) && ($c === $un . '_id' || in_array(substr($c, 0, -3), explode(',', $sorte), true) && str_ends_with($c, '_id'))) { $cols[] = $c; } } }
            foreach (array_unique($cols) as $c) {
                $max = static function () use ($d, $t): int { try { return (int) $d->query("SELECT COALESCE(max(rowid),0) FROM \"$t\"")->fetchColumn(); } catch (Throwable) { return 0; } }; $avant = $max(); // (table WITHOUT ROWID : 0)
                if ($noter(ligne($d, $t, $c, $mid), "$t.$c") && $niv < $niveaux && $max() > $avant && in_array('id', array_column(colonnes($d, $t), 'name'), true)) { $q[] = [$t, $max(), $niv + 1]; }
            }
            if (!$niv) { foreach (couples($d, $t) as [$a, $b]) { foreach (explode(',', $sorte) as $s) { $noter(ligne($d, $t, null, 0, [$a, $b, $s, $mid]), "$t($a=$s)"); } } }
        }
    }
    echo json_encode(['lignes' => $n, 'refus' => $non], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
}
if ($quoi === 'refs') {
    [$d, $sorte, $id] = [ouvrir($f), $argv[3], (int) $argv[4]]; $mere = (string) array_search($sorte, SORTES, true); $o = [];
    foreach (tables_sql($d) as $t => $_) {
        foreach (vers($d, $t, $mere, $sorte) as $c) { if ($t !== $mere && ($n = (int) $d->query("SELECT count(*) FROM \"$t\" WHERE \"$c\"=$id")->fetchColumn())) { $o[] = "$t.$c $n"; } }
        foreach (couples($d, $t) as [$a, $b]) { if ($n = (int) $d->query("SELECT count(*) FROM \"$t\" WHERE \"$a\"=" . $d->quote($sorte) . " AND \"$b\"=$id")->fetchColumn()) { $o[] = "$t($a=$sorte) $n"; } }
    }
    echo json_encode($o);
}
if ($quoi === 'photo') {
    $d = ouvrir($f); $o = [];
    foreach (tables_sql($d) as $t => $_) { foreach ($d->query("SELECT * FROM \"$t\"") as $r) { unset($r['updated_at'], $r['modified_at']); $o[$t][] = json_encode(array_map(static fn($v) => is_string($v) && !mb_check_encoding($v, 'UTF-8') ? 'bin:' . bin2hex($v) : $v, $r), JSON_UNESCAPED_UNICODE); } }
    file_put_contents($argv[3], json_encode($o, JSON_UNESCAPED_UNICODE)); echo '[]';
}
if ($quoi === 'diff') {
    [$a, $b, $o] = [json_decode((string) file_get_contents($f), true), json_decode((string) file_get_contents($argv[3]), true), []];
    $moins = static function (array $x, array $y): array { $n = array_count_values($y); return array_values(array_filter($x, static function ($r) use (&$n) { if (($n[$r] ?? 0) > 0) { $n[$r]--; return false; } return true; })); };
    foreach ($a as $t => $rows) { // une colonne ajoutée entre les deux photos (table complétée à la demande) n'est pas une différence
        $cols = array_flip(array_keys(json_decode($rows[0], true))); if (!isset($b[$t][0]) || !array_diff_key(json_decode($b[$t][0], true), $cols)) { continue; }
        $b[$t] = array_map(static fn($r) => json_encode(array_intersect_key(json_decode($r, true), $cols), JSON_UNESCAPED_UNICODE), $b[$t]); $a[$t] = array_map(static fn($r) => json_encode(json_decode($r, true), JSON_UNESCAPED_UNICODE), $rows);
    }
    foreach (array_unique([...array_keys($a), ...array_keys($b)]) as $t) { foreach ($moins($a[$t] ?? [], $b[$t] ?? []) as $r) { $o[] = "PERDUE $t " . mb_substr($r, 0, 240); } foreach ($moins($b[$t] ?? [], $a[$t] ?? []) as $r) { $o[] = "EN PLUS $t " . mb_substr($r, 0, 240); } }
    echo json_encode($o, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
}
