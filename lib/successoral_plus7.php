<?php
declare(strict_types=1);

/**
 * ⚖️ Dossiers de succession, vingt ajouts de plus (plus7) : l'onglet « 🧷 Compléments » d'un dossier et quatre outils de la page.
 * Écrans : assets/js/heritage-successoral-plus7.js ; calculs sans écran : heritage-successoral-plus7-core.js ;
 * essai : tests/test-successoral-plus7.js.
 *
 * Ici, seulement ce qui se garde :
 *  🪪 la date d'expiration des pièces d'identité des héritiers (et l'échéance « à renouveler » qui va avec, dans succ_deadlines)
 *  🔒 les cases cochées à la main de « Avant de fermer » · 🥨 Alsace-Moselle coché ou décoché à la main · 💱 les valeurs en anciens francs
 *  🤝 les notes partagées et la fusion du fichier d'un collègue (« apporté par … », doublons écartés, ↶)
 *  📇 le carnet d'adresses des notaires, mairies et organismes, commun à tous les dossiers (table succ_p7_book)
 *  🛡 le registre RGPD des traitements (table succ_p7_store, clé « rgpd ») · 💸 coût moyen par organisme · 🤝 qui m'envoie des dossiers
 * Statistiques : jamais le dossier d'exemple (succ_p6_real). Rangement : la clé « p7 » de succ_cases.options_json et deux
 * tables créées par succ_p7_ensure (sans migration numérotée). Mode consultation : rien (successoral_api_get / _post refusent tout).
 * Rien n'est envoyé en ligne. Données d'exemple : fictives.
 */

const SUCC_P7_ID_KINDS = ['cni', 'passeport', 'titre', 'autre'];
const SUCC_P7_ID_WARN = 60;
const SUCC_P7_CLOSE = ['originaux', 'honoraires', 'heritiers', 'notes'];
const SUCC_P7_BOOK_KINDS = ['notaire', 'mairie', 'organisme', 'archives', 'autre'];
const SUCC_P7_RGPD_FIELDS = ['name', 'purpose', 'basis', 'people', 'data', 'recipients', 'transfer', 'keep', 'security'];

function succ_p7_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (!empty($done[$k])) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS succ_p7_book (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL DEFAULT 'autre', name TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', deleted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS succ_p7_store (k TEXT PRIMARY KEY, json TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $done[$k] = true;
}
function succ_p7_real(PDO $pdo, string $col = ''): string { return function_exists('succ_p6_real') ? succ_p6_real($pdo, $col) : ''; }
function succ_p7_fold(string $s): string
{
    $s = mb_strtolower(trim($s));
    $t = function_exists('iconv') ? @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) : false;
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', $t !== false ? strtolower($t) : $s));
}

/* ═════════ Ce que le dossier garde (clé « p7 ») ═════════ */
function succ_p7_meta(PDO $pdo, int $cid): array { $o = succ_p2_options($pdo, $cid); return is_array($o['p7'] ?? null) ? $o['p7'] : []; }
function succ_p7_meta_put(PDO $pdo, int $cid, array $m): void { $o = succ_p2_options($pdo, $cid); $o['p7'] = $m; succ_p2_options_save($pdo, $cid, $o); }
function succ_p7_case_extra(PDO $pdo, int $id, array $r): array
{
    $o = json_decode((string) $r['options_json'], true);
    $m = is_array($o) && is_array($o['p7'] ?? null) ? $o['p7'] : [];
    return ['ids' => (object) (is_array($m['ids'] ?? null) ? $m['ids'] : []), 'close' => (object) (is_array($m['close'] ?? null) ? $m['close'] : []),
        'alsace' => array_key_exists('alsace', $m) && is_bool($m['alsace']) ? $m['alsace'] : null,
        'francs' => array_values(is_array($m['francs'] ?? null) ? $m['francs'] : []), 'notes' => array_values(is_array($m['notes'] ?? null) ? $m['notes'] : [])];
}

/* ═════════ 🪪 Pièces d'identité : la date d'expiration, et l'échéance « à renouveler » ═════════ */
function succ_p7_fr_date(string $iso): string { return succ_date_ok($iso) ? substr($iso, 8, 2) . '/' . substr($iso, 5, 2) . '/' . substr($iso, 0, 4) : $iso; }
function succ_p7_id_clean(mixed $e): ?array
{
    if (!is_array($e)) { return null; }
    $exp = succ_txt($e['expire'] ?? '', 10);
    if ($exp === '') { return null; }
    if (!succ_date_ok($exp)) { throw new LcndaBadInput('Date d’expiration incorrecte.'); }
    $kind = in_array($e['kind'] ?? '', SUCC_P7_ID_KINDS, true) ? (string) $e['kind'] : 'cni';
    $warn = isset($e['warn']) && is_numeric($e['warn']) ? max(0, min(365, (int) $e['warn'])) : SUCC_P7_ID_WARN;
    $name = succ_txt($e['name'] ?? '', 200); if ($name === '') { throw new LcndaBadInput('Le nom de l’héritier manque.'); }
    return ['kind' => $kind, 'expire' => $exp, 'warn' => $warn, 'name' => $name];
}
/** pose (ou retire) la pièce d'une personne ; l'échéance d'avant est retirée, une nouvelle est posée ; renvoie l'état d'avant (pour ↶) */
function succ_p7_id_set(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $pid = safe_int($d['person_id'] ?? 0); if ($pid <= 0) { throw new LcndaBadInput('Choisis l’héritier.'); }
    $entry = succ_p7_id_clean($d['entry'] ?? null);
    $m = succ_p7_meta($pdo, $cid); $ids = is_array($m['ids'] ?? null) ? $m['ids'] : [];
    $prev = $ids[(string) $pid] ?? null;
    if (is_array($prev) && !empty($prev['dl'])) { $pdo->prepare('UPDATE succ_deadlines SET deleted_at=CURRENT_TIMESTAMP WHERE id=? AND case_id=?')->execute([(int) $prev['dl'], $cid]); }
    if ($entry === null) { unset($ids[(string) $pid]); }
    else {
        $due = date('Y-m-d', strtotime($entry['expire'] . ' -' . $entry['warn'] . ' days'));
        $label = mb_substr('🪪 Pièce d’identité de ' . $entry['name'] . ' : expire le ' . succ_p7_fr_date($entry['expire']) . ' — à faire renouveler', 0, 300);
        $pdo->prepare("INSERT INTO succ_deadlines(case_id, due, label, kind) VALUES(?,?,?,'autre')")->execute([$cid, $due, $label]);
        $entry['dl'] = (int) $pdo->lastInsertId();
        $ids[(string) $pid] = $entry;
        if (empty($d['undo'])) { succ_journal($pdo, $cid, 'deadline', '🪪 Pièce d’identité notée : ' . $entry['name'] . ', expire le ' . succ_p7_fr_date($entry['expire'])); }
    }
    if (count($ids) > 300) { throw new LcndaBadInput('Trop de pièces notées.'); }
    $m['ids'] = $ids; succ_p7_meta_put($pdo, $cid, $m);
    if (function_exists('succ_touch')) { succ_touch($pdo, $cid); }
    return ['prev' => $prev, 'entry' => $ids[(string) $pid] ?? null];
}

/* ═════════ 🔒 Avant de fermer · 🥨 Alsace-Moselle · 💱 anciens francs · 🤝 notes partagées ═════════ */
function succ_p7_close_tick(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_row($pdo, $cid);
    $key = (string) ($d['key'] ?? ''); if (!in_array($key, SUCC_P7_CLOSE, true)) { throw new LcndaBadInput('Case inconnue.'); }
    $v = is_scalar($d['value'] ?? null) ? trim((string) $d['value']) : '';
    if ($v !== '' && !succ_date_ok($v)) { throw new LcndaBadInput('Date incorrecte.'); }
    $m = succ_p7_meta($pdo, $cid); $c = is_array($m['close'] ?? null) ? $m['close'] : [];
    $prev = (string) ($c[$key] ?? '');
    if ($v === '') { unset($c[$key]); } else { $c[$key] = $v; }
    $m['close'] = $c; succ_p7_meta_put($pdo, $cid, $m);
    return ['key' => $key, 'prev' => $prev];
}
function succ_p7_alsace(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $raw = $d['value'] ?? null;
    $v = $raw === true || $raw === 1 || $raw === '1' ? true : ($raw === false || $raw === 0 || $raw === '0' ? false : null);
    $m = succ_p7_meta($pdo, $cid);
    $prev = array_key_exists('alsace', $m) && is_bool($m['alsace']) ? $m['alsace'] : null;
    if ($v === null) { unset($m['alsace']); } else { $m['alsace'] = $v; }
    succ_p7_meta_put($pdo, $cid, $m);
    return ['prev' => $prev];
}
function succ_p7_francs_set(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $in = is_array($d['items'] ?? null) ? $d['items'] : [];
    if (count($in) > 50) { throw new LcndaBadInput('Cinquante valeurs au plus.'); }
    $out = [];
    foreach ($in as $x) {
        if (!is_array($x)) { continue; }
        $raw = str_replace([' ', "\u{a0}", "\u{202f}", ','], ['', '', '', '.'], (string) ($x['value'] ?? ''));
        if (!is_numeric($raw) || (float) $raw < 0 || (float) $raw > 1e15) { throw new LcndaBadInput('Montant incorrect.'); }
        $y = safe_int($x['year'] ?? 0); if ($y < 1795 || $y > 2001) { throw new LcndaBadInput('Année incorrecte : de 1795 à 2001 (le franc).'); }
        $out[] = ['label' => succ_txt($x['label'] ?? '', 200), 'value' => (float) $raw, 'year' => $y];
    }
    $m = succ_p7_meta($pdo, $cid); $prev = array_values(is_array($m['francs'] ?? null) ? $m['francs'] : []);
    $m['francs'] = $out; succ_p7_meta_put($pdo, $cid, $m);
    return ['prev' => $prev];
}
function succ_p7_notes_clean(mixed $list): array
{
    $out = [];
    foreach (is_array($list) ? $list : [] as $n) {
        if (!is_array($n)) { continue; }
        $text = succ_txt($n['text'] ?? '', 4000, true); if ($text === '') { continue; }
        $at = succ_txt($n['at'] ?? '', 19); if (!preg_match('/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$/', $at)) { $at = date('Y-m-d H:i:s'); }
        $id = preg_match('/^[a-z0-9]{6,24}$/', (string) ($n['id'] ?? '')) ? (string) $n['id'] : bin2hex(random_bytes(6));
        $out[] = ['id' => $id, 'at' => $at, 'text' => $text, 'by' => succ_txt($n['by'] ?? '', 120)];
    }
    if (count($out) > 500) { throw new LcndaBadInput('Trop de notes.'); }
    return $out;
}
function succ_p7_notes_set(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $m = succ_p7_meta($pdo, $cid); $prev = array_values(is_array($m['notes'] ?? null) ? $m['notes'] : []);
    $m['notes'] = succ_p7_notes_clean($d['notes'] ?? []); succ_p7_meta_put($pdo, $cid, $m);
    return ['prev' => $prev];
}

/* ═════════ 🤝 Travailler à deux : la fusion d'un fichier (« apporté par … », doublons écartés, ↶) ═════════ */
function succ_p7_sig_dl(string $due, string $label): string { return $due . '|' . mb_strtolower(trim((string) preg_replace('/\s*\(apporté par [^)]*\)$/u', '', $label))); }
function succ_p7_sig_p4(string $tool, array $x): string
{
    $lab = (string) ($x['label'] ?? $x['assureur'] ?? $x['name'] ?? $x['donee'] ?? '');
    $amt = $x['amount_cents'] ?? $x['value_cents'] ?? $x['capital'] ?? $x['value_now'] ?? '';
    return $tool . '|' . mb_strtolower(trim($lab)) . '|' . (is_scalar($amt) ? (string) $amt : '');
}
function succ_p7_merge(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $by = succ_txt($d['by'] ?? '', 120); if ($by === '') { throw new LcndaBadInput('Écris qui a apporté ce fichier.'); }
    $tag = ' (apporté par ' . $by . ')';
    $ids = ['deadlines' => [], 'p4' => [], 'notes' => []]; $dup = 0;
    // les échéances
    $have = [];
    $s = $pdo->prepare('SELECT due, label FROM succ_deadlines WHERE case_id=? AND deleted_at IS NULL'); $s->execute([$cid]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $have[succ_p7_sig_dl((string) $r['due'], (string) $r['label'])] = true; }
    $ins = $pdo->prepare('INSERT INTO succ_deadlines(case_id, due, label, kind, done) VALUES(?,?,?,?,?)');
    foreach (array_slice(is_array($d['deadlines'] ?? null) ? $d['deadlines'] : [], 0, 300) as $x) {
        if (!is_array($x)) { continue; }
        $due = succ_txt($x['due'] ?? '', 10); $label = succ_txt($x['label'] ?? '', 300);
        if (!succ_date_ok($due) || $label === '') { continue; }
        $sig = succ_p7_sig_dl($due, $label); if (isset($have[$sig])) { $dup++; continue; } $have[$sig] = true;
        $kind = in_array($x['kind'] ?? '', SUCC_DEADLINE_KINDS, true) ? (string) $x['kind'] : 'autre';
        $ins->execute([$cid, $due, mb_substr($label . $tag, 0, 300), $kind, !empty($x['done']) ? 1 : 0]); $ids['deadlines'][] = (int) $pdo->lastInsertId();
    }
    // l'inventaire et les outils 🧮 (succ_p4_items)
    if (function_exists('succ_p4_ensure') && defined('SUCC_P4_TOOLS')) {
        succ_p4_ensure($pdo);
        $haveP = [];
        $s = $pdo->prepare('SELECT tool, data_json FROM succ_p4_items WHERE case_id=? AND deleted_at IS NULL'); $s->execute([$cid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $x = json_decode((string) $r['data_json'], true); if (is_array($x)) { $haveP[succ_p7_sig_p4((string) $r['tool'], $x)] = true; } }
        $pos = (int) $pdo->query('SELECT COALESCE(MAX(pos),0) FROM succ_p4_items WHERE case_id=' . $cid)->fetchColumn();
        $insP = $pdo->prepare('INSERT INTO succ_p4_items(case_id, tool, pos, data_json) VALUES(?,?,?,?)');
        foreach (array_slice(is_array($d['p4'] ?? null) ? $d['p4'] : [], 0, 500) as $x) {
            if (!is_array($x) || !is_string($x['tool'] ?? null) || !isset(SUCC_P4_TOOLS[$x['tool']]) || !is_array($x['data'] ?? null)) { continue; }
            $tool = $x['tool']; $data = $x['data']; unset($data['person_id']);
            try { $clean = succ_p3_clean_rules(SUCC_P4_TOOLS[$tool], SUCC_P4_NEED[$tool], $data); } catch (Throwable $_) { continue; }
            $sig = succ_p7_sig_p4($tool, $clean); if (isset($haveP[$sig])) { $dup++; continue; } $haveP[$sig] = true;
            $clean['note'] = mb_substr(trim(((string) ($clean['note'] ?? '')) . "\nApporté par " . $by), 0, 1000);
            $insP->execute([$cid, $tool, ++$pos, json_encode($clean, JSON_UNESCAPED_UNICODE)]); $ids['p4'][] = (int) $pdo->lastInsertId();
        }
    }
    // les notes partagées
    $m = succ_p7_meta($pdo, $cid); $notes = array_values(is_array($m['notes'] ?? null) ? $m['notes'] : []);
    $haveN = array_flip(array_map(static fn($n) => mb_strtolower(trim((string) ($n['text'] ?? ''))), $notes));
    foreach (succ_p7_notes_clean(array_slice(is_array($d['notes'] ?? null) ? $d['notes'] : [], 0, 300)) as $n) {
        $k = mb_strtolower($n['text']); if (isset($haveN[$k])) { $dup++; continue; } $haveN[$k] = true;
        $n['id'] = bin2hex(random_bytes(6)); $n['by'] = $n['by'] !== '' ? $n['by'] : $by; $notes[] = $n; $ids['notes'][] = $n['id'];
    }
    $m['notes'] = succ_p7_notes_clean($notes); succ_p7_meta_put($pdo, $cid, $m);
    $added = count($ids['deadlines']) + count($ids['p4']) + count($ids['notes']);
    succ_journal($pdo, $cid, 'other', '🤝 Fichier de ' . $by . ' fusionné : ' . $added . ' ajout(s), ' . $dup . ' doublon(s) écarté(s)');
    return ['ids' => $ids, 'added' => $added, 'dup' => $dup];
}
function succ_p7_merge_undo(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_row($pdo, $cid);
    $ids = is_array($d['ids'] ?? null) ? $d['ids'] : [];
    $dl = array_map('intval', array_filter(is_array($ids['deadlines'] ?? null) ? $ids['deadlines'] : [], 'is_numeric'));
    $p4 = array_map('intval', array_filter(is_array($ids['p4'] ?? null) ? $ids['p4'] : [], 'is_numeric'));
    $nt = array_filter(is_array($ids['notes'] ?? null) ? $ids['notes'] : [], 'is_string');
    if ($dl) { $pdo->prepare('UPDATE succ_deadlines SET deleted_at=CURRENT_TIMESTAMP WHERE case_id=? AND id IN (' . implode(',', $dl) . ')')->execute([$cid]); }
    if ($p4 && succ_p2_has($pdo, 'succ_p4_items')) { $pdo->prepare('UPDATE succ_p4_items SET deleted_at=CURRENT_TIMESTAMP WHERE case_id=? AND id IN (' . implode(',', $p4) . ')')->execute([$cid]); }
    if ($nt) { $m = succ_p7_meta($pdo, $cid); $m['notes'] = array_values(array_filter(is_array($m['notes'] ?? null) ? $m['notes'] : [], static fn($n) => !in_array($n['id'] ?? '', $nt, true))); succ_p7_meta_put($pdo, $cid, $m); }
    succ_journal($pdo, $cid, 'other', '↶ Fusion annulée : ' . (count($dl) + count($p4) + count($nt)) . ' ajout(s) retiré(s)');
    return ['ok' => true];
}

/* ═════════ 📇 Le carnet d'adresses : notaires, mairies, organismes (commun à tous les dossiers) ═════════ */
function succ_p7_book_row(array $r): array { return ['id' => (int) $r['id'], 'kind' => (string) $r['kind'], 'name' => (string) $r['name'], 'address' => (string) $r['address'], 'email' => (string) $r['email'], 'phone' => (string) $r['phone'], 'note' => (string) $r['note']]; }
function succ_p7_book(PDO $pdo, array $g): array
{
    $q = succ_p7_fold(succ_txt($g['q'] ?? '', 120));
    $rows = $pdo->query('SELECT * FROM succ_p7_book WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE, id')->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $r) {
        if ($q !== '' && !str_contains(succ_p7_fold($r['name'] . ' ' . $r['address'] . ' ' . $r['kind']), $q)) { continue; }
        $out[] = succ_p7_book_row($r);
    }
    return ['items' => array_slice($out, 0, 500), 'total' => count($rows)];
}
function succ_p7_book_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $kind = in_array($d['kind'] ?? '', SUCC_P7_BOOK_KINDS, true) ? (string) $d['kind'] : 'autre';
    $name = succ_txt($d['name'] ?? '', 200); if ($name === '') { throw new LcndaBadInput('Écris le nom (ex. : Mairie de Tulle, Étude LACOMBE).'); }
    $email = succ_txt($d['email'] ?? '', 200); if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) { throw new LcndaBadInput('Courriel incorrect.'); }
    $vals = [$kind, $name, succ_txt($d['address'] ?? '', 600, true), $email, succ_txt($d['phone'] ?? '', 40), succ_txt($d['note'] ?? '', 1000, true)];
    $prev = null;
    if ($id) {
        $s = $pdo->prepare('SELECT * FROM succ_p7_book WHERE id=? AND deleted_at IS NULL'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
        if (!$r) { throw new LcndaBadInput('Adresse introuvable.'); }
        $prev = succ_p7_book_row($r);
        $pdo->prepare('UPDATE succ_p7_book SET kind=?, name=?, address=?, email=?, phone=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$vals, $id]);
    } else {
        if ((int) $pdo->query('SELECT COUNT(*) FROM succ_p7_book WHERE deleted_at IS NULL')->fetchColumn() >= 5000) { throw new LcndaBadInput('Carnet plein (5 000 adresses).'); }
        $pdo->prepare('INSERT INTO succ_p7_book(kind, name, address, email, phone, note) VALUES(?,?,?,?,?,?)')->execute($vals); $id = (int) $pdo->lastInsertId();
    }
    return ['id' => $id, 'prev' => $prev];
}
function succ_p7_book_delete(PDO $pdo, array $d, bool $restore): array
{
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT id FROM succ_p7_book WHERE id=?'); $s->execute([$id]); if (!$s->fetchColumn()) { throw new LcndaBadInput('Adresse introuvable.'); }
    $pdo->prepare('UPDATE succ_p7_book SET deleted_at=' . ($restore ? 'NULL' : 'CURRENT_TIMESTAMP') . ' WHERE id=?')->execute([$id]);
    return ['id' => $id];
}

/* ═════════ 💸 Coût moyen des demandes par organisme (les frais saisis ; jamais l'exemple) ═════════ */
function succ_p7_costs(PDO $pdo): array
{
    $real = succ_p7_real($pdo, 'case_id');
    $fees = $pdo->query("SELECT case_id, label, amount_cents FROM succ_fees WHERE deleted_at IS NULL AND kind='cost' AND amount_cents>0$real")->fetchAll(PDO::FETCH_ASSOC);
    // les organismes connus : le carnet d'adresses et les destinataires des demandes d'actes
    $known = [];
    foreach ($pdo->query('SELECT name FROM succ_p7_book WHERE deleted_at IS NULL')->fetchAll(PDO::FETCH_COLUMN) as $n) { if (trim((string) $n) !== '') { $known[succ_p7_fold((string) $n)] = trim((string) $n); } }
    $asks = [];
    if (succ_p2_has($pdo, 'courriers', 'succ_case_id')) {
        $rc = succ_p7_real($pdo, 'succ_case_id');
        foreach ($pdo->query("SELECT destinataire, organisme FROM courriers WHERE succ_case_id IS NOT NULL AND succ_kind='acte'$rc")->fetchAll(PDO::FETCH_ASSOC) as $k) {
            $who = trim((string) $k['destinataire']) ?: trim((string) $k['organisme']); if ($who === '') { continue; }
            $f = succ_p7_fold($who); $known[$f] ??= $who; $asks[$known[$f]] = ($asks[$known[$f]] ?? 0) + 1;
        }
    }
    uksort($known, static fn($a, $b) => strlen($b) <=> strlen($a)); // le nom le plus long d'abord (« mairie de tulle » avant « tulle »)
    $orgs = [];
    foreach ($fees as $f) {
        $lab = (string) $f['label']; $fl = ' ' . succ_p7_fold($lab) . ' '; $who = '';
        foreach ($known as $k => $name) { if ($k !== '' && str_contains($fl, ' ' . $k . ' ')) { $who = $name; break; } }
        if ($who === '') { $parts = preg_split('/\s+[—–-]\s+|\s*:\s*/u', $lab); $who = trim((string) ($parts[0] ?? '')) ?: 'Autre'; if (count($parts) < 2) { $who = 'Autre'; } }
        $orgs[$who] ??= ['who' => $who, 'total' => 0, 'fees' => 0];
        $orgs[$who]['total'] += (int) $f['amount_cents']; $orgs[$who]['fees']++;
    }
    $out = [];
    foreach ($orgs as $o) { $n = (int) ($asks[$o['who']] ?? 0); $out[] = $o + ['asks' => $n, 'avg' => (int) round($o['total'] / max(1, $n ?: $o['fees']))]; }
    usort($out, static fn($a, $b) => [$b['total'], $a['who']] <=> [$a['total'], $b['who']]);
    return ['items' => array_slice($out, 0, 100), 'total' => array_sum(array_column($out, 'total'))];
}

/* ═════════ 🤝 Qui m'envoie des dossiers : les notaires, le nombre de dossiers, le chiffre (jamais l'exemple) ═════════ */
function succ_p7_partners(PDO $pdo): array
{
    $real = succ_p7_real($pdo);
    $cases = $pdo->query("SELECT id, number, state, notary_person_id, notary_text, opened_at, created_at FROM succ_cases WHERE deleted_at IS NULL$real")->fetchAll(PDO::FETCH_ASSOC);
    $ht = [];
    if (function_exists('succ_p4_invoices')) { foreach (succ_p4_invoices($pdo) as $v) { $ht[$v['case']] = ($ht[$v['case']] ?? 0) + (int) $v['ht']; } }
    $min = [];
    foreach ($pdo->query("SELECT case_id, SUM(minutes) AS m FROM succ_fees WHERE deleted_at IS NULL AND kind='time' GROUP BY case_id")->fetchAll(PDO::FETCH_ASSOC) as $r) { $min[(int) $r['case_id']] = (int) $r['m']; }
    $by = [];
    foreach ($cases as $c) {
        $who = (int) $c['notary_person_id'] ? succ_person_name($pdo, (int) $c['notary_person_id']) : trim((string) $c['notary_text']);
        $key = $who === '' ? '' : succ_p7_fold($who);
        $by[$key] ??= ['who' => $who, 'cases' => 0, 'open' => 0, 'ht' => 0, 'minutes' => 0, 'first' => '', 'last' => ''];
        $o = (string) ($c['opened_at'] ?: substr((string) $c['created_at'], 0, 10));
        $b = &$by[$key];
        $b['cases']++; if (!in_array($c['state'], ['clos', 'archive'], true)) { $b['open']++; }
        $b['ht'] += $ht[(string) $c['number']] ?? 0; $b['minutes'] += $min[(int) $c['id']] ?? 0;
        if ($o !== '' && ($b['first'] === '' || $o < $b['first'])) { $b['first'] = $o; }
        if ($o > $b['last']) { $b['last'] = $o; }
        unset($b);
    }
    $out = array_values($by);
    usort($out, static fn($a, $b) => [$b['cases'], $b['ht'], $a['who']] <=> [$a['cases'], $a['ht'], $b['who']]);
    return ['items' => $out, 'cases' => count($cases), 'ht' => array_sum(array_column($out, 'ht'))];
}

/* ═════════ 🛡 Registre RGPD des traitements (un modèle à remplir, gardé ici) ═════════ */
function succ_p7_store_get(PDO $pdo, string $k): mixed { $s = $pdo->prepare('SELECT json FROM succ_p7_store WHERE k=?'); $s->execute([$k]); $v = $s->fetchColumn(); return $v === false ? null : json_decode((string) $v, true); }
function succ_p7_rgpd_save(PDO $pdo, array $d): array
{
    $rows = [];
    foreach (array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, 60) as $r) {
        if (!is_array($r)) { continue; }
        $x = []; foreach (SUCC_P7_RGPD_FIELDS as $f) { $x[$f] = succ_txt($r[$f] ?? '', $f === 'name' ? 200 : 1000, $f !== 'name'); }
        if ($x['name'] === '') { continue; }
        $rows[] = $x;
    }
    $prev = succ_p7_store_get($pdo, 'rgpd');
    if (!empty($d['undo']) && ($d['rows'] ?? null) === null) { $pdo->prepare('DELETE FROM succ_p7_store WHERE k=?')->execute(['rgpd']); return ['prev' => $prev]; }
    $pdo->prepare("INSERT INTO succ_p7_store(k, json, updated_at) VALUES('rgpd', ?, CURRENT_TIMESTAMP) ON CONFLICT(k) DO UPDATE SET json=excluded.json, updated_at=CURRENT_TIMESTAMP")->execute([json_encode($rows, JSON_UNESCAPED_UNICODE)]);
    return ['prev' => $prev, 'rows' => $rows];
}

/* ═════════ API ═════════ */
function succ_p7_get(PDO $pdo, string $op, array $g): ?array
{
    if (!str_starts_with($op, 'p7_')) { return null; }
    succ_p2_ensure($pdo); succ_p7_ensure($pdo);
    return match ($op) {
        'p7_book' => succ_p7_book($pdo, $g),
        'p7_costs' => succ_p7_costs($pdo),
        'p7_partners' => succ_p7_partners($pdo),
        'p7_rgpd' => ['rows' => succ_p7_store_get($pdo, 'rgpd')],
        'p7_case' => (static function () use ($pdo, $g) { $c = succ_row($pdo, safe_int($g['case_id'] ?? 0)); return succ_p7_case_extra($pdo, (int) $c['id'], $c); })(),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
function succ_p7_post(PDO $pdo, string $op, array $d): ?array
{
    if (!str_starts_with($op, 'p7_')) { return null; }
    succ_p2_ensure($pdo); succ_p7_ensure($pdo);
    return match ($op) {
        'p7_id_set' => succ_p7_id_set($pdo, $d),
        'p7_close_tick' => succ_p7_close_tick($pdo, $d),
        'p7_alsace' => succ_p7_alsace($pdo, $d),
        'p7_francs_set' => succ_p7_francs_set($pdo, $d),
        'p7_notes_set' => succ_p7_notes_set($pdo, $d),
        'p7_merge' => succ_p7_merge($pdo, $d),
        'p7_merge_undo' => succ_p7_merge_undo($pdo, $d),
        'p7_book_save' => succ_p7_book_save($pdo, $d),
        'p7_book_delete' => succ_p7_book_delete($pdo, $d, false),
        'p7_book_restore' => succ_p7_book_delete($pdo, $d, true),
        'p7_rgpd_save' => succ_p7_rgpd_save($pdo, $d),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
