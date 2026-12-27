<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ⚖️ Successoral, la suite (plus9) — maquette docs/design/succession-suite.html (22 idées).
 * Écrans : assets/js/heritage-successoral-plus9.js ; calculs sans écran : heritage-successoral-plus9-core.js ;
 * essai : tests/test-succ-suite.js.
 *
 * Ici, seulement ce qui se garde (clé « p9 » de succ_cases.options_json, sans migration numérotée ni table neuve) :
 *  🗂 le bordereau remis (date, clés des pièces) · 📥 les lignes validées de l'acte de notoriété · ⏳ où le contrat a été signé
 *  (cabinet, hors du cabinet, à distance) · 🧪 les alertes de dates levées à la main · 🔔 la version remise au notaire, figée et
 *  datée · 🕵️ l'enquête reliée à un héritier introuvable · 🕯 les démarches cochées.
 * Et deux lectures, deux écritures sur les dossiers :
 *  🔁 « déjà rencontré » : la même personne dans un dossier clos ou archivé (GET p9_seen, rien n'est écrit) ;
 *  🧩 « reprendre une branche » : les pièces en main d'un autre dossier recopiées ici avec leur date de délivrance (POST p9_branch_copy, ↶ p9_branch_undo).
 * Un GET n'écrit jamais. Mode consultation : rien (successoral_api_get / _post refusent tout). Rien n'est envoyé en ligne.
 */

const SUCC_P9_PARTS = ['bord', 'noto', 'retract', 'dates_ok', 'remise', 'enq', 'steps'];
const SUCC_P9_RETRACT = ['hors', 'distance', 'cabinet'];
const SUCC_P9_STEPS = ['constat', 'declare', 'obseques', 'employeur', 'banque', 'sante', 'retraite', 'caf', 'assur', 'logement', 'impots', 'notaire', 'option', 'declsucc', 'vehicule'];

function succ_p9_meta(PDO $pdo, int $cid): array { $o = succ_p2_options($pdo, $cid); return is_array($o['p9'] ?? null) ? $o['p9'] : []; }
function succ_p9_meta_put(PDO $pdo, int $cid, array $m): void { $o = succ_p2_options($pdo, $cid); $o['p9'] = $m; succ_p2_options_save($pdo, $cid, $o); }
/** ce que le dossier ouvert reçoit (lu dans la ligne déjà chargée : rien n'est écrit) */
function succ_p9_case_extra(PDO $pdo, int $id, array $r): array
{
    $o = json_decode((string) $r['options_json'], true);
    $m = is_array($o) && is_array($o['p9'] ?? null) ? $o['p9'] : [];
    $obj = static fn($k) => (object) (is_array($m[$k] ?? null) ? $m[$k] : []);
    return ['bord' => is_array($m['bord'] ?? null) ? $m['bord'] : null, 'noto' => is_array($m['noto'] ?? null) ? $m['noto'] : null, 'retract' => $obj('retract'), 'dates_ok' => $obj('dates_ok'),
        'remise' => is_array($m['remise'] ?? null) ? $m['remise'] : null, 'enq' => $obj('enq'), 'steps' => $obj('steps')];
}

/* ═════════ Ce qui se garde : une partie à la fois, la valeur d'avant rendue pour ↶ ═════════ */
function succ_p9_clean(PDO $pdo, string $part, mixed $v): mixed
{
    if ($v === null) { return null; }
    if (!is_array($v)) { throw new LcndaBadInput('Valeur incorrecte.'); }
    $keyOk = static fn($k) => (bool) preg_match('/^[NDMVR]:\d{1,10}$/', (string) $k);
    switch ($part) {
        case 'bord':
            $at = succ_txt($v['at'] ?? date_ici('Y-m-d'), 10); if (!succ_date_ok($at)) { throw new LcndaBadInput('Date incorrecte.'); }
            return ['at' => $at, 'keys' => array_slice(array_values(array_filter(array_map('strval', (array) ($v['keys'] ?? [])), $keyOk)), 0, 500)];
        case 'noto':
            $lines = [];
            foreach (array_slice((array) ($v['lines'] ?? []), 0, 80) as $l) {
                if (!is_array($l)) { continue; }
                $n = succ_txt($l['name'] ?? '', 160); $s = succ_txt($l['share'] ?? '', 20);
                if ($n === '' || !preg_match('#^(\d{1,4}/\d{1,4}|1|\d{1,3}(\.\d{1,4})? %)$#', $s)) { continue; }
                $lines[] = ['name' => $n, 'share' => $s];
            }
            if (!$lines) { throw new LcndaBadInput('Aucune ligne validée.'); }
            return ['at' => date_ici('Y-m-d'), 'lines' => $lines];
        case 'retract':
            $out = [];
            foreach ($v as $k => $x) { if (preg_match('/^\d{1,10}$/', (string) $k) && in_array($x, SUCC_P9_RETRACT, true)) { $out[(string) $k] = $x; } }
            return $out;
        case 'dates_ok':
            $out = [];
            foreach (array_slice($v, 0, 200, true) as $k => $x) { if (preg_match('/^[a-z0-9]{2,8}(:\d{1,10}){1,2}$/', (string) $k) && $x) { $out[(string) $k] = succ_date_ok((string) $x) ? (string) $x : date_ici('Y-m-d'); } }
            return $out;
        case 'remise':
            $at = succ_txt($v['at'] ?? date_ici('Y-m-d'), 10); if (!succ_date_ok($at)) { throw new LcndaBadInput('Date incorrecte.'); }
            $shares = []; $names = [];
            foreach (array_slice((array) ($v['shares'] ?? []), 0, 500, true) as $k => $s) { if (preg_match('/^\d{1,10}$/', (string) $k) && preg_match('#^(\d{1,12}/\d{1,12}|1|0)$#', (string) $s)) { $shares[(string) $k] = (string) $s; $names[(string) $k] = succ_txt(($v['names'][$k] ?? ''), 160); } }
            if (!$shares) { throw new LcndaBadInput('Calcule d’abord la dévolution.'); }
            return ['at' => $at, 'shares' => $shares, 'names' => $names];
        case 'enq':
            $out = [];
            foreach ($v as $k => $x) { if (preg_match('/^\d{1,10}$/', (string) $k) && safe_int($x) > 0) { $out[(string) $k] = safe_int($x); } }
            return $out;
        case 'steps':
            $out = [];
            foreach ($v as $k => $x) { if (in_array((string) $k, SUCC_P9_STEPS, true) && succ_date_ok((string) $x)) { $out[(string) $k] = (string) $x; } }
            return $out;
    }
    throw new LcndaBadInput('Demande inconnue.');
}
function succ_p9_set(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $part = (string) ($d['part'] ?? ''); if (!in_array($part, SUCC_P9_PARTS, true)) { throw new LcndaBadInput('Demande inconnue.'); }
    $v = succ_p9_clean($pdo, $part, $d['value'] ?? null);
    $m = succ_p9_meta($pdo, $cid); $prev = $m[$part] ?? null;
    if ($v === null || $v === []) { unset($m[$part]); } else { $m[$part] = $v; }
    succ_p9_meta_put($pdo, $cid, $m);
    if (empty($d['undo'])) {
        $line = match ($part) {
            'bord' => $v ? i18n_fr_s('🗂 Bordereau de pièces remis : ' . count($v['keys']) . ' pièce(s)') : '',
            'noto' => $v ? i18n_fr_s('📥 Acte de notoriété : ' . count($v['lines']) . ' ligne(s) validée(s)') : '',
            'remise' => $v ? '🔔 Version remise au notaire figée le ' . $v['at'] . ' (' . i18n_fr_s(count($v['shares']) . ' part(s)') . ')' : '🔔 Version remise au notaire oubliée',
            'enq' => '🕵️ Enquête reliée à un héritier introuvable',
            default => '',
        };
        if ($line !== '') { succ_journal($pdo, $cid, 'note', $line); }
    }
    return ['prev' => $prev, 'value' => $v];
}

/* ═════════ 🔁 Déjà rencontré dans un ancien dossier (clos ou archivé) ═════════ */
function succ_p9_people(PDO $pdo, array $row): array
{
    $ids = [];
    if (db_table_exists($pdo, 'succ_case_persons')) { $s = $pdo->prepare('SELECT person_id FROM succ_case_persons WHERE case_id=? AND deleted_at IS NULL'); $s->execute([(int) $row['id']]); $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor(); }
    $snap = json_decode((string) ($row['snapshot_json'] ?? ''), true);
    foreach (is_array($snap['shares'] ?? null) ? array_keys($snap['shares']) : [] as $k) { if (preg_match('/^\d{1,10}$/', (string) $k)) { $ids[] = (int) $k; } }
    return array_values(array_diff(array_unique($ids), [(int) $row['deceased_id']]));
}
function succ_p9_seen(PDO $pdo, array $g): array
{
    $c = succ_row($pdo, safe_int($g['case_id'] ?? 0)); $mine = succ_p9_people($pdo, $c);
    if (!$mine) { return ['items' => []]; }
    $s = $pdo->prepare("SELECT * FROM succ_cases WHERE id<>? AND deleted_at IS NULL AND state IN ('clos','archive') ORDER BY opened_at DESC, id DESC"); $s->execute([(int) $c['id']]);
    $others = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = [];
    $pc = $pdo->prepare("SELECT COUNT(*) FROM succ_pieces WHERE case_id=? AND state='have' AND piece_key IN (?, ?)");
    foreach ($others as $o) {
        foreach (array_intersect($mine, succ_p9_people($pdo, $o)) as $pid) {
            $pc->execute([(int) $o['id'], 'N:' . $pid, 'D:' . $pid]); $n = (int) $pc->fetchColumn(); $pc->closeCursor();
            $out[] = ['person_id' => (int) $pid, 'name' => succ_person_name($pdo, (int) $pid), 'case_id' => (int) $o['id'], 'number' => (string) $o['number'], 'title' => (string) $o['title'], 'state' => (string) $o['state'],
                'year' => substr((string) (($o['opened_at'] ?? '') ?: ($o['created_at'] ?? '')), 0, 4), 'proved' => $n > 0, 'pieces' => $n];
            if (count($out) >= 100) { break 2; }
        }
    }
    return ['items' => $out];
}

/* ═════════ 🧩 Reprendre une branche déjà prouvée (les pièces en main d'un autre dossier, avec leur date de délivrance) ═════════ */
function succ_p9_keys(mixed $v): array
{
    $l = is_array($v) ? $v : explode('|', (string) $v);
    return array_slice(array_values(array_unique(array_filter(array_map('strval', $l), static fn($k) => (bool) preg_match('/^[NDMVR]:\d{1,10}$/', $k)))), 0, 300);
}
function succ_p9_branch_src(PDO $pdo, array $g): array
{
    $c = succ_row($pdo, safe_int($g['case_id'] ?? 0)); $keys = succ_p9_keys($g['keys'] ?? '');
    if (!$keys) { return ['items' => []]; }
    $hasIss = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('succ_pieces') WHERE name='issued_on'")->fetchColumn();
    $in = implode(',', array_fill(0, count($keys), '?'));
    $s = $pdo->prepare("SELECT p.case_id, p.piece_key" . ($hasIss ? ', p.issued_on' : ", '' AS issued_on") . ", c.number, c.title, c.state, c.opened_at FROM succ_pieces p JOIN succ_cases c ON c.id=p.case_id
        WHERE p.case_id<>? AND c.deleted_at IS NULL AND p.state='have' AND p.piece_key IN ($in) ORDER BY c.opened_at DESC, p.case_id DESC");
    $s->execute([(int) $c['id'], ...$keys]);
    $by = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $k = (int) $r['case_id'];
        $by[$k] ??= ['case_id' => $k, 'number' => (string) $r['number'], 'title' => (string) $r['title'], 'state' => (string) $r['state'], 'year' => substr((string) $r['opened_at'], 0, 4), 'keys' => []];
        $by[$k]['keys'][] = ['key' => (string) $r['piece_key'], 'issued_on' => (string) ($r['issued_on'] ?? '')];
    }
    $s->closeCursor();
    return ['items' => array_values($by)];
}
function succ_p9_branch_copy(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $from = succ_row($pdo, safe_int($d['from'] ?? 0)); if ((int) $from['id'] === $cid) { throw new LcndaBadInput('Choisis un autre dossier.'); }
    $keys = succ_p9_keys($d['keys'] ?? []); if (!$keys) { throw new LcndaBadInput('Aucune pièce à reprendre.'); }
    $hasIss = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('succ_pieces') WHERE name='issued_on'")->fetchColumn();
    $cols = 'piece_key, state, courrier_id, media_id, note' . ($hasIss ? ', issued_on, valid_months' : '');
    $src = $pdo->prepare("SELECT $cols FROM succ_pieces WHERE case_id=? AND piece_key=? AND state='have'");
    $cur = $pdo->prepare("SELECT $cols FROM succ_pieces WHERE case_id=? AND piece_key=?");
    $prev = []; $done = 0; $old = 0;
    foreach ($keys as $k) {
        $src->execute([(int) $from['id'], $k]); $s = $src->fetch(PDO::FETCH_ASSOC); $src->closeCursor(); if (!$s) { continue; }
        $cur->execute([$cid, $k]); $x = $cur->fetch(PDO::FETCH_ASSOC) ?: null; $cur->closeCursor();
        if ($x && $x['state'] === 'have') { continue; }
        $prev[] = ['key' => $k, 'row' => $x];
        if (!$x) { $pdo->prepare("INSERT INTO succ_pieces(case_id, piece_key, state) VALUES(?,?,'')")->execute([$cid, $k]); }
        $note = trim(((string) ($x['note'] ?? '')) . ' Reprise du dossier ' . $from['number']);
        $pdo->prepare('UPDATE succ_pieces SET state=?, media_id=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE case_id=? AND piece_key=?')->execute(['have', $s['media_id'], mb_substr($note, 0, 1000), $cid, $k]);
        if ($hasIss) { $pdo->prepare('UPDATE succ_pieces SET issued_on=?, valid_months=? WHERE case_id=? AND piece_key=?')->execute([(string) $s['issued_on'], $s['valid_months'], $cid, $k]); if ((string) $s['issued_on'] === '') { $old++; } }
        $done++;
    }
    if (!$done) { throw new LcndaBadInput('Rien à reprendre : ces pièces sont déjà en main ici.'); }
    succ_journal($pdo, $cid, 'piece', '🧩 Branche reprise du dossier ' . $from['number'] . ' : ' . $done . ' pièce(s), avec leur date de délivrance');
    succ_touch($pdo, $cid);
    return ['prev' => $prev, 'copied' => $done, 'nodate' => $old];
}
function succ_p9_branch_undo(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $hasIss = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('succ_pieces') WHERE name='issued_on'")->fetchColumn();
    foreach (array_slice((array) ($d['prev'] ?? []), 0, 300) as $p) {
        if (!is_array($p) || !preg_match('/^[NDMVR]:\d{1,10}$/', (string) ($p['key'] ?? ''))) { continue; }
        $k = (string) $p['key']; $x = is_array($p['row'] ?? null) ? $p['row'] : null;
        if (!$x) { $pdo->prepare('DELETE FROM succ_pieces WHERE case_id=? AND piece_key=?')->execute([$cid, $k]); continue; }
        $st = in_array($x['state'] ?? '', SUCC_PIECE_STATES, true) ? (string) $x['state'] : '';
        $pdo->prepare('UPDATE succ_pieces SET state=?, media_id=?, note=? WHERE case_id=? AND piece_key=?')->execute([$st, safe_int($x['media_id'] ?? 0) ?: null, succ_txt($x['note'] ?? '', 1000, true), $cid, $k]);
        if ($hasIss) { $iss = (string) ($x['issued_on'] ?? ''); $pdo->prepare('UPDATE succ_pieces SET issued_on=?, valid_months=? WHERE case_id=? AND piece_key=?')->execute([succ_date_ok($iss) ? $iss : '', ($x['valid_months'] ?? null) === null ? null : max(1, min(120, safe_int($x['valid_months']))), $cid, $k]); }
    }
    succ_journal($pdo, $cid, 'piece', '🧩 Reprise de branche annulée');
    return ['ok' => true];
}

/* ═════════ API ═════════ */
function succ_p9_get(PDO $pdo, string $op, array $g): ?array
{
    if (!str_starts_with($op, 'p9_')) { return null; }
    return match ($op) {
        'p9_case' => (static function () use ($pdo, $g) { $c = succ_row($pdo, safe_int($g['case_id'] ?? 0)); return succ_p9_case_extra($pdo, (int) $c['id'], $c); })(),
        'p9_seen' => succ_p9_seen($pdo, $g),
        'p9_branch_src' => succ_p9_branch_src($pdo, $g),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
function succ_p9_post(PDO $pdo, string $op, array $d): ?array
{
    if (!str_starts_with($op, 'p9_')) { return null; }
    succ_p2_ensure($pdo);
    return match ($op) {
        'p9_set' => succ_p9_set($pdo, $d),
        'p9_branch_copy' => succ_p9_branch_copy($pdo, $d),
        'p9_branch_undo' => succ_p9_branch_undo($pdo, $d),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
