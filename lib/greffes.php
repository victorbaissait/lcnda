<?php
declare(strict_types=1);

/**
 * Les greffes des archives (routes grf_…) : ce que les idées posées sur l'app existante demandent au serveur.
 *  - GET grf_indices {pid, annee, ans} : « néant » ne veut pas dire pauvre ; les indices déjà dans la base (lecture seule) ;
 *  - GET grf_village {bureau, annee} : les autres lignes du fisc du même bureau, la même année ;
 *  - GET grf_faute {pid, ev} · POST grf_faute_save {pid, ev, data} : « D'où vient la faute ? » d'un acte ;
 *  - POST grf_do {items} → {rid} · POST grf_undo {rid} : ranger par lib/ranger_dest.php (la seule façon), et reprendre.
 * En consultation (ou appareil invité) : rien ne s'écrit ; rien d'une personne vivante ou confidentielle.
 */

function grf_guest(): bool { return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null); }
function grf_hidden(PDO $pdo, int $pid): bool
{
    if (!grf_guest()) { return false; }
    require_once __DIR__ . '/diagram_genea.php'; if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
    return isset(dgn_hidden($pdo)[$pid]);
}
function grf_str(mixed $v, int $max = 200): string { return is_scalar($v) ? mb_substr(trim((string) $v), 0, $max) : ''; }

/** les indices contre « il n'avait rien », pris dans la base : [{k, quoi, an}] */
function grf_indices(PDO $pdo, array $q): array
{
    $pid = safe_int($q['pid'] ?? 0); $death = safe_int($q['annee'] ?? 0); $span = max(1, min(60, safe_int($q['ans'] ?? 10) ?: 10));
    if (!$pid || grf_hidden($pdo, $pid)) { return ['found' => []]; }
    $out = []; $seen = [];
    $add = static function (string $k, string $what, int $y) use (&$out, &$seen, $death, $span): void {
        if ($k === 'vend' && ($death && (!$y || $y > $death || $y < $death - $span))) { return; }
        if ($k === 'don' && $death && $y > $death) { return; }
        if (isset($seen["$k|$y|$what"]) || count($out) >= 30) { return; } $seen["$k|$y|$what"] = true; $out[] = ['k' => $k, 'quoi' => mb_substr($what, 0, 160), 'an' => $y];
    };
    $kind = static function (string $t): string { $t = mb_strtolower($t); return preg_match('~donation~u', $t) ? 'don' : (preg_match('~testament~u', $t) ? 'test' : (preg_match('~\bvente|\bvend~u', $t) ? 'vend' : '')); };
    // ses événements : testament, donation, vente
    $s = $pdo->prepare('SELECT t.gedcom_tag AS tag, t.label, e.title, e.date_text, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? LIMIT 500'); $s->execute([$pid]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $k = $r['tag'] === 'WILL' ? 'test' : $kind($r['label'] . ' ' . $r['title']); if ($k !== '') { $add($k, trim($r['label'] . ((string) $r['title'] !== '' ? ' : ' . $r['title'] : '')), (int) $r['year']); } }
    // ses dépouillements
    if (db_table_exists($pdo, 'archive_digest_entries') && db_table_exists($pdo, 'archive_digest_people')) {
        $s = $pdo->prepare('SELECT a.record_type, a.template_key, a.found, a.year_text FROM archive_digest_entries a JOIN archive_digest_people p ON p.archive_digest_id=a.id WHERE p.person_id=? ORDER BY a.id LIMIT 300'); $s->execute([$pid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $k = $kind($r['record_type'] . ' ' . $r['template_key'] . ' ' . $r['found']); if ($k !== '') { preg_match('~\b1[5-9]\d\d\b|\b20\d\d\b~', (string) $r['year_text'], $m); $add($k, (string) $r['found'] !== '' ? (string) $r['found'] : i18n_t('Un dépouillement'), (int) ($m[0] ?? 0)); } }
    }
    // une autre ligne du fisc à son nom, dans un autre bureau, avec une déclaration ; la ligne de son conjoint
    require_once __DIR__ . '/fisc_deces.php'; fd_need();
    foreach (fd_all($pdo, $pid)[$pid] ?? [] as $x) { $c = $x['c']; if (($c['st'] ?? '') === 'decl' && (string) ($c['bureau'] ?? '') !== '') { preg_match('~\d{4}~', (string) ($c['ddecl'] ?? ''), $m); $add('autre', i18n_t('Déclaration au bureau de {b}', ['b' => (string) $c['bureau']]), (int) ($m[0] ?? 0)); } }
    $s = $pdo->prepare('SELECT CASE WHEN partner1_id=? THEN partner2_id ELSE partner1_id END FROM families WHERE partner1_id=? OR partner2_id=?'); $s->execute([$pid, $pid, $pid]);
    foreach (array_filter(array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN))) as $o) {
        if (grf_hidden($pdo, $o)) { continue; }
        foreach (fd_all($pdo, $o)[$o] ?? [] as $x) { $c = $x['c']; if (($c['st'] ?? '') === 'decl') { preg_match('~\d{4}~', (string) ($c['ddecl'] ?? ''), $m); $add('fem', i18n_t('Une déclaration de succession au nom de l’autre époux'), (int) ($m[0] ?? 0)); } }
    }
    return ['found' => $out];
}

/** les lignes du fisc des autres morts du même bureau, la même année : [{n, st, val}] */
function grf_village(PDO $pdo, array $q): array
{
    $year = safe_int($q['annee'] ?? 0); $bur = mb_strtolower(grf_str($q['bureau'] ?? '', 120)); $skip = safe_int($q['pid'] ?? 0);
    if (!$year || $bur === '') { return ['rows' => []]; }
    require_once __DIR__ . '/fisc_deces.php'; fd_need(); $rows = [];
    foreach (fd_all($pdo) as $pid => $list) {
        if ($pid === $skip || !$pid || grf_hidden($pdo, $pid) || count($rows) >= 200) { continue; }
        foreach ($list as $x) {
            $c = $x['c']; if (mb_strtolower(trim((string) ($c['bureau'] ?? ''))) !== $bur || !in_array($c['st'] ?? '', ['neant', 'decl'], true)) { continue; }
            preg_match('~\d{4}~', (string) ($c['st'] === 'decl' ? $c['ddecl'] : $c['cert']), $m); $y = (int) ($m[0] ?? 0); $p = enqb_person($pdo, $pid); if (!$p) { continue; }
            if (($y ?: (int) $p['death']) !== $year || $p['living']) { continue; }
            $rows[] = ['id' => $pid, 'n' => (string) $p['name'], 'st' => (string) $c['st'], 'val' => (string) ($c['val'] ?? '')]; break;
        }
    }
    return ['rows' => $rows];
}

function grf_table(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS greffe_receipts (id INTEGER PRIMARY KEY AUTOINCREMENT, data_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS greffe_fautes (person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE, event_id INTEGER NOT NULL DEFAULT 0, data_json TEXT NOT NULL DEFAULT '{}', PRIMARY KEY(person_id, event_id))");
}
/** ce que l'écran demande, remis au propre pour rgd_apply */
function grf_item(array $it): array
{
    $dest = (string) ($it['dest'] ?? ''); if (!in_array($dest, ['evt', 'nom', 'piste', 'courrier'], true)) { throw new LcndaBadInput('Dis où ranger cette info.'); }
    $o = ['dest' => $dest, 'seen' => 1, 'person_id' => safe_int($it['person_id'] ?? 0), 'investigation_id' => safe_int($it['investigation_id'] ?? 0),
        'title' => grf_str($it['title'] ?? '', 300), 'text' => grf_str($it['text'] ?? '', 4000), 'to' => grf_str($it['to'] ?? '', 200)];
    if ($dest === 'evt') { $e = is_array($it['event'] ?? null) ? $it['event'] : []; $o['event'] = ['tag' => ($e['tag'] ?? '') === 'BIRT' ? 'BIRT' : 'DEAT', 'date' => grf_str($e['date'] ?? '', 120)]; }
    if ($dest === 'nom') { $v = is_array($it['variant'] ?? null) ? $it['variant'] : []; $o['variant'] = ['first' => grf_str($v['first'] ?? '', 120), 'last' => grf_str($v['last'] ?? '', 120)]; }
    return $o;
}
function grf_do(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/ranger_dest.php'; grf_table($pdo);
    $src = ['title' => grf_str($d['source'] ?? '', 300), 'kind' => 'moi']; $got = []; $labels = []; $already = true;
    foreach (array_slice(is_array($d['items'] ?? null) ? $d['items'] : [], 0, 10) as $it) {
        if (!is_array($it)) { continue; } $x = grf_item($it);
        if ($x['person_id'] && function_exists('assert_person_unlocked')) { assert_person_unlocked($pdo, $x['person_id']); }
        $r = rgd_apply($pdo, $x, $src); $got[] = $r; $labels[] = (string) ($r['label'] ?? ''); $already = $already && !empty($r['already']);
    }
    if (!$got) { throw new LcndaBadInput('Demande inconnue.'); }
    $pdo->prepare('INSERT INTO greffe_receipts(data_json) VALUES(?)')->execute([json_encode($got, JSON_UNESCAPED_UNICODE)]);
    return ['rid' => (int) $pdo->lastInsertId(), 'labels' => $labels, 'already' => $already];
}
function grf_undo(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/ranger_dest.php'; grf_table($pdo); $id = safe_int($d['rid'] ?? 0);
    $s = $pdo->prepare('SELECT data_json FROM greffe_receipts WHERE id=?'); $s->execute([$id]); $got = json_decode((string) $s->fetchColumn(), true); $s->closeCursor();
    $kept = [];
    foreach (array_reverse(is_array($got) ? $got : []) as $r) { $k = rgd_undo($pdo, $r); if ($k) { array_push($kept, ...$k); } }
    $pdo->prepare('DELETE FROM greffe_receipts WHERE id=?')->execute([$id]);
    return ['kept' => count($kept)];
}
/** « D'où vient la faute ? » d'un acte : ce qui a été lu à chaque étape */
function grf_faute(PDO $pdo, array $q): array
{
    $pid = safe_int($q['pid'] ?? 0); $ev = safe_int($q['ev'] ?? 0);
    require_once __DIR__ . '/fisc_deces.php'; $who = $pid && !grf_hidden($pdo, $pid) ? fd_who($pdo, $pid) : null; $data = null; $event = null;
    if ($who && !empty($who['id'])) {
        if (db_table_exists($pdo, 'greffe_fautes')) { $s = $pdo->prepare('SELECT data_json FROM greffe_fautes WHERE person_id=? AND event_id=?'); $s->execute([$pid, $ev]); $data = json_decode((string) $s->fetchColumn(), true); $s->closeCursor(); }
        // ses naissance, baptême et mariages
        $s = $pdo->prepare("SELECT e.id, t.gedcom_tag AS tag, e.date_text, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id
            WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM','MARR') AND (e.person_id=? OR e.family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?)) ORDER BY e.year, e.id LIMIT 30");
        $s->execute([$pid, $pid, $pid]); $event = $s->fetchAll(PDO::FETCH_ASSOC);
    }
    return ['who' => $who, 'data' => $data ?: null, 'events' => $event ?: []];
}
function grf_faute_save(PDO $pdo, array $d): array
{
    $pid = safe_int($d['pid'] ?? 0); $ev = safe_int($d['ev'] ?? 0); if (!$pid || !record_exists($pdo, 'persons', $pid)) { throw new LcndaBadInput('Choisis d’abord la personne.'); }
    grf_table($pdo); $in = is_array($d['data'] ?? null) ? $d['data'] : []; $o = [];
    foreach (['acte', 'greffe', 'table', 'index'] as $k) { $o[$k] = grf_str($in[$k] ?? '', 120); }
    $o['typ'] = ($in['typ'] ?? '') === 'autre' ? 'autre' : 'lecture';
    $s = $pdo->prepare('SELECT data_json FROM greffe_fautes WHERE person_id=? AND event_id=?'); $s->execute([$pid, $ev]); $was = json_decode((string) $s->fetchColumn(), true); $s->closeCursor();
    if (!array_filter([$o['acte'], $o['greffe'], $o['table'], $o['index']])) { $pdo->prepare('DELETE FROM greffe_fautes WHERE person_id=? AND event_id=?')->execute([$pid, $ev]); }
    else { $pdo->prepare('INSERT OR REPLACE INTO greffe_fautes(person_id, event_id, data_json) VALUES(?,?,?)')->execute([$pid, $ev, json_encode($o, JSON_UNESCAPED_UNICODE)]); }
    return ['before' => $was ?: (object) []];
}

function grf_dispatch(PDO $pdo, string $action, bool $isWrite, array $d): never
{
    try {
        if ($isWrite && grf_guest()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
        json_response(match (true) {
            !$isWrite && $action === 'grf_indices' => grf_indices($pdo, $_GET),
            !$isWrite && $action === 'grf_village' => grf_village($pdo, $_GET),
            !$isWrite && $action === 'grf_faute' => grf_faute($pdo, $_GET),
            $isWrite && $action === 'grf_do' => grf_do($pdo, $d),
            $isWrite && $action === 'grf_undo' => grf_undo($pdo, $d),
            $isWrite && $action === 'grf_faute_save' => grf_faute_save($pdo, $d),
            default => throw new LcndaBadInput('Demande inconnue.'),
        });
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 400); }
}
