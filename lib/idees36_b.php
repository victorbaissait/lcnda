<?php
declare(strict_types=1);

/**
 * 💡 36 idées, lot « b » (maquette docs/design/idees-par-onglet.html) : le serveur des cartes 20, 21, 24, 26 (aide), 13, 14, 15, 16, 34, 36.
 * Actions « i36b_… » (api.php les envoie ici) ; navigateur : assets/js/heritage-idees36-b.js, -b2.js, -b3.js.
 *  🧊 i36b_cold          les enquêtes « En pause » depuis 6 mois et plus (relecture à froid) ; i36b_inv_status : reprendre / classer (↶) ;
 *  💤 i36b_dormant       les pistes non faites que rien n'a touchées depuis 6 mois (créées, modifiées, relancées) ; i36b_piste_touch (↶ i36b_piste_untouch) ;
 *  🖨 i36b_battue_sheet  recopier la feuille de terrain dans la battue (une annotation par ligne remplie ; ↶ i36b_battue_unsheet) ;
 *  🧮 i36b_prices        les dépenses « Acte payant » du Budget (pour estimer un panier) ;
 *  ⚖️ i36b_set           les personnes d'une liste de « Mes listes » ou des ancêtres (Sosa) ;
 *  🏖 i36b_reminders     les rappels non faits d'une période ; i36b_shift décale (↶ i36b_shift_undo) ;
 *  ✍️ i36b_sigs          les signatures d'une personne, rangées par date ;
 *  💶 i36b_budget_cost   le budget par année, divisé par les actes et les ancêtres ajoutés (Journal des modifications) ;
 *  🗂 i36b_tag_groups    les groupes d'étiquettes (tables créées au premier enregistrement) ; i36b_tag_group_save / _del / _restore, i36b_tag_set ;
 *  📝 i36b_word          les mots laissés dans le dossier partagé de « 🔄 Deux ordinateurs » (aucun autre chemin) ; i36b_word_send (qui sert aussi à remettre un mot lu, ↶) / i36b_word_read.
 * Rien n'est écrit par une lecture (GET) ; en consultation (kiosque, invités du réseau) : rien ne s'écrit, et ni vivant ni fiche confidentielle.
 */

const I36B_COLD_DAYS = 180;   // 🧊 après 6 mois en pause (choix conseillé)
const I36B_SLEEP_DAYS = 180;  // 💤 après 6 mois sans être touchée (choix conseillé)

function i36b_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function i36b_has(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    $r = (bool) $s->fetchColumn(); $s->closeCursor(); return $r;
}
function i36b_cols(PDO $pdo, string $t): array { return array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name'); }
/** « (p.living_status='living' OR p.is_private=1) » : une fiche à ne jamais montrer en consultation */
function i36b_hidden_sql(PDO $pdo, string $a): string
{
    return "(COALESCE($a.living_status,'')='living'" . (in_array('is_private', i36b_cols($pdo, 'persons'), true) ? " OR COALESCE($a.is_private,0)=1" : '') . ')';
}
function i36b_name_sql(string $a): string
{
    return "trim(replace(replace(COALESCE($a.first_name,'')||' '||COALESCE($a.middle_name,'')||' '||COALESCE($a.last_name,''),'  ',' '),'  ',' '))";
}

/* ═════════ 🧊 la relecture à froid ═════════ */
function i36b_cold(PDO $pdo): array
{
    if (i36b_kiosk() || !i36b_has($pdo, 'investigations')) { return ['items' => [], 'days' => I36B_COLD_DAYS]; }
    $s = $pdo->prepare("SELECT i.id, i.title, i.question, i.known_facts, i.updated_at, i.person_id, " . i36b_name_sql('p') . " AS person_name,
            CAST(julianday('now') - julianday(i.updated_at) AS INTEGER) AS days
        FROM investigations i LEFT JOIN persons p ON p.id=i.person_id
        WHERE i.status='paused' AND julianday('now') - julianday(i.updated_at) >= " . (int) I36B_COLD_DAYS . " ORDER BY i.updated_at ASC LIMIT 50");
    $s->execute(); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    if (function_exists('enqm_sealed_ids') && ($sealed = enqm_sealed_ids($pdo))) { $rows = array_values(array_filter($rows, static fn($r) => !isset($sealed[(int) $r['id']]))); } // 🔐 dossier protégé sans son mot de passe : ni sa question, ni sa dernière piste
    // (le nombre est écrit tel quel : lié, il serait du texte, et SQLite le comparerait mal)
    $lead = $pdo->prepare("SELECT title, status FROM investigation_items WHERE investigation_id=? ORDER BY CASE WHEN status IN ('explored','closed') THEN 1 ELSE 0 END, created_at DESC, id DESC LIMIT 1");
    foreach ($rows as &$r) {
        $lead->execute([(int) $r['id']]); $l = $lead->fetch(PDO::FETCH_ASSOC); $lead->closeCursor();
        $r['id'] = (int) $r['id']; $r['person_id'] = (int) $r['person_id']; $r['days'] = (int) $r['days'];
        $r['lead'] = $l ? ['title' => (string) $l['title'], 'done' => in_array($l['status'], ['explored', 'closed'], true)] : null;
    }
    unset($r);
    return ['items' => $rows, 'days' => I36B_COLD_DAYS];
}
function i36b_inv_status(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $to = (string) ($d['status'] ?? '');
    if (!in_array($to, ['open', 'paused', 'closed'], true)) { throw new LcndaBadInput('État inconnu.'); }
    $s = $pdo->prepare('SELECT status, updated_at, title FROM investigations WHERE id=?'); $s->execute([$id]); $old = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$old) { throw new LcndaBadInput('Enquête introuvable.'); }
    $when = (string) ($d['updated_at'] ?? ''); // ↶ : remettre aussi la date d'avant (sinon l'enquête ne reviendrait plus dans la relecture)
    if ($when !== '' && preg_match('/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/', $when)) { $pdo->prepare('UPDATE investigations SET status=?, updated_at=? WHERE id=?')->execute([$to, $when, $id]); }
    else { $pdo->prepare('UPDATE investigations SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$to, $id]); }
    $word = ['open' => 'reprise', 'paused' => 'remise en pause', 'closed' => 'classée'][$to];
    log_change($pdo, 'investigation', $id, 'update', 'Enquête « ' . $old['title'] . ' » ' . $word . ' (relecture à froid)', ['status' => $old['status']], ['status' => $to]);
    return ['id' => $id, 'before' => ['status' => (string) $old['status'], 'updated_at' => (string) $old['updated_at']]];
}

/* ═════════ 💤 les pistes qui dorment ═════════ */
function i36b_dormant(PDO $pdo): array
{
    if (i36b_kiosk() || !i36b_has($pdo, 'investigation_items')) { return ['items' => [], 'days' => I36B_SLEEP_DAYS]; }
    $touch = "MAX(ii.created_at, COALESCE((SELECT MAX(cl.created_at) FROM change_log cl WHERE cl.entity_type='investigation_item' AND cl.entity_id=ii.id), ii.created_at),
        CASE WHEN COALESCE(ii.reminder_done_at,'')<>'' THEN ii.reminder_done_at ELSE ii.created_at END)";
    $s = $pdo->prepare("SELECT * FROM (SELECT ii.id, ii.title, ii.kind, ii.status, ii.created_at, ii.investigation_id, i.title AS investigation_title, $touch AS touched
            FROM investigation_items ii JOIN investigations i ON i.id=ii.investigation_id
            WHERE ii.status NOT IN ('explored','closed') AND i.status<>'closed') x
        WHERE julianday('now') - julianday(x.touched) >= " . (int) I36B_SLEEP_DAYS . " ORDER BY x.touched ASC LIMIT 30");
    $s->execute(); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    if (function_exists('enqm_sealed_ids') && ($sealed = enqm_sealed_ids($pdo))) { $rows = array_values(array_filter($rows, static fn($r) => !isset($sealed[(int) $r['investigation_id']]))); } // 🔐 dossier protégé sans son mot de passe
    foreach ($rows as &$r) {
        $r['id'] = (int) $r['id']; $r['investigation_id'] = (int) $r['investigation_id'];
        $r['months'] = max(1, (int) floor((time() - (int) strtotime((string) $r['touched'] . ' UTC')) / (30.44 * 86400)));
        $r['opened_months'] = max(1, (int) floor((time() - (int) strtotime((string) $r['created_at'] . ' UTC')) / (30.44 * 86400)));
    }
    unset($r);
    return ['items' => $rows, 'days' => I36B_SLEEP_DAYS];
}
function i36b_piste_touch(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT title FROM investigation_items WHERE id=?'); $s->execute([$id]); $t = $s->fetchColumn(); $s->closeCursor();
    if ($t === false) { throw new LcndaBadInput('Piste introuvable.'); }
    log_change($pdo, 'investigation_item', $id, 'update', 'Piste relancée : « ' . $t . ' »');
    return ['log_id' => (int) $pdo->lastInsertId()];
}
function i36b_piste_untouch(PDO $pdo, array $d): array
{
    $pdo->prepare("DELETE FROM change_log WHERE id=? AND entity_type='investigation_item' AND summary LIKE 'Piste relancée : %'")->execute([safe_int($d['log_id'] ?? 0)]);
    return ['ok' => true];
}

/* ═════════ 🖨 la feuille de terrain → la battue ═════════ */
function i36b_battue_sheet(PDO $pdo, array $d): array
{
    $bid = safe_int($d['battue_id'] ?? 0); $insee = safe_text($d['insee_code'] ?? '');
    $s = $pdo->prepare('SELECT 1 FROM battues WHERE id=?'); $s->execute([$bid]); $ok = $s->fetchColumn(); $s->closeCursor();
    if (!$ok || $insee === '') { throw new LcndaBadInput('Battue et commune obligatoires.'); }
    $type = safe_text($d['record_type'] ?? 'naissance');
    if (function_exists('battue_target_types') && !isset(battue_target_types()[$type])) { $type = 'autre'; }
    $map = ['vu' => 'doubt_review', 'rien' => 'not_found', 'trouve' => 'found'];
    $ins = $pdo->prepare('INSERT INTO battue_search_items(battue_id,insee_code,record_type,period,register,status,note) VALUES(?,?,?,?,?,?,?)');
    $ids = [];
    foreach (array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, 300) as $r) {
        $mark = (string) ($r['mark'] ?? ''); if (!isset($map[$mark])) { continue; }
        $ins->execute([$bid, $insee, $type, mb_substr(safe_text($r['year'] ?? ''), 0, 40), mb_substr(safe_text($r['cote'] ?? ''), 0, 80), $map[$mark], mb_substr(safe_text($r['note'] ?? ''), 0, 400)]);
        $ids[] = (int) $pdo->lastInsertId();
    }
    if ($ids) {
        $pdo->prepare('UPDATE battues SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$bid]);
        log_change($pdo, 'battue', $bid, 'update', 'Feuille de terrain recopiée : ' . count($ids) . ' registre(s)');
    }
    return ['ids' => $ids];
}
function i36b_battue_unsheet(PDO $pdo, array $d): array
{
    $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? $d['ids'] : []))); if (!$ids) { return ['ok' => true]; }
    $pdo->prepare('DELETE FROM battue_search_items WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')')->execute($ids);
    return ['ok' => true];
}

/* ═════════ 🧮 les prix déjà notés au Budget ═════════ */
function i36b_prices(PDO $pdo): array
{
    if (!i36b_has($pdo, 'research_budget')) { return ['rows' => []]; }
    return ['rows' => $pdo->query("SELECT title, amount, COALESCE(currency,'EUR') AS currency, COALESCE(vendor,'') AS vendor FROM research_budget WHERE category='acte_payant' AND amount>0 ORDER BY expense_date DESC, id DESC LIMIT 400")->fetchAll(PDO::FETCH_ASSOC)];
}

/* ═════════ ⚖️ les personnes d'une liste ═════════ */
function i36b_set(PDO $pdo, array $q): array
{
    $src = (string) ($q['src'] ?? ''); $ids = [];
    if (preg_match('/^mylist:(\d+)$/', $src, $m)) {
        require_once __DIR__ . '/my_lists.php';
        $ids = function_exists('my_list_people_of_lists') ? my_list_people_of_lists($pdo, [(int) $m[1]]) : [];
    } elseif (preg_match('/^sosa:(\d+)$/', $src, $m)) {
        $ids = function_exists('sosa_positions') ? array_map('intval', array_keys(sosa_positions($pdo, (int) $m[1], 50000)['personSosas'] ?? [])) : [];
    } else { throw new LcndaBadInput('Liste inconnue.'); }
    $ids = array_slice(array_values(array_unique(array_map('intval', $ids))), 0, 5000);
    if (!$ids) { return ['people' => []]; }
    $hide = i36b_kiosk() ? ' AND NOT ' . i36b_hidden_sql($pdo, 'p') : '';
    $out = [];
    foreach (array_chunk($ids, 500) as $chunk) {
        $s = $pdo->query('SELECT p.id, ' . i36b_name_sql('p') . ' AS name FROM persons p WHERE p.id IN (' . implode(',', $chunk) . ")$hide");
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[] = ['id' => (int) $r['id'], 'name' => (string) $r['name']]; }
        $s->closeCursor();
    }
    return ['people' => $out];
}

/* ═════════ 🏖 tout décaler ═════════ */
function i36b_due_rows(PDO $pdo, string $from, string $to): array
{
    $rows = [];
    if (i36b_has($pdo, 'investigation_items')) {
        $s = $pdo->prepare("SELECT 'ii' AS t, id, title, reminder_due_at AS due FROM investigation_items WHERE reminder_mode<>'none' AND reminder_due_at<>'' AND reminder_done=0 AND reminder_due_at BETWEEN ? AND ? ORDER BY reminder_due_at");
        $s->execute([$from, $to]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    }
    if (i36b_has($pdo, 'standalone_reminders')) {
        $s = $pdo->prepare("SELECT 'sr' AS t, id, title, reminder_due_at AS due FROM standalone_reminders WHERE reminder_due_at<>'' AND reminder_done=0 AND reminder_due_at BETWEEN ? AND ? ORDER BY reminder_due_at");
        $s->execute([$from, $to]); $rows = array_merge($rows, $s->fetchAll(PDO::FETCH_ASSOC)); $s->closeCursor();
    }
    usort($rows, static fn($a, $b) => strcmp((string) $a['due'], (string) $b['due']));
    return array_map(static fn($r) => ['t' => $r['t'], 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'due' => substr((string) $r['due'], 0, 10)], $rows);
}
function i36b_iso(string $v): string
{
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) || !checkdate((int) substr($v, 5, 2), (int) substr($v, 8, 2), (int) substr($v, 0, 4))) { throw new LcndaBadInput('Date invalide.'); }
    return $v;
}
function i36b_reminders(PDO $pdo, array $q): array
{
    $from = i36b_iso((string) ($q['from'] ?? '')); $to = i36b_iso((string) ($q['to'] ?? ''));
    if ($to < $from) { [$from, $to] = [$to, $from]; }
    return ['rows' => i36b_kiosk() ? [] : i36b_due_rows($pdo, $from, $to)];
}
function i36b_shift(PDO $pdo, array $d): array
{
    $from = i36b_iso((string) ($d['from'] ?? '')); $to = i36b_iso((string) ($d['to'] ?? ''));
    if ($to < $from) { [$from, $to] = [$to, $from]; }
    $days = max(1, min(400, safe_int($d['days'] ?? 0)));
    $rows = i36b_due_rows($pdo, $from, $to); $changed = [];
    $u = ['ii' => $pdo->prepare('UPDATE investigation_items SET reminder_due_at=? WHERE id=?'), 'sr' => $pdo->prepare('UPDATE standalone_reminders SET reminder_due_at=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')];
    foreach ($rows as $r) {
        $new = date('Y-m-d', (int) strtotime($r['due'] . " +$days days"));
        $u[$r['t']]->execute([$new, $r['id']]); $changed[] = ['t' => $r['t'], 'id' => $r['id'], 'old' => $r['due'], 'new' => $new];
    }
    if ($changed) { log_change($pdo, 'reminder', null, 'update', count($changed) . " rappel(s) décalé(s) de $days jour(s) (absence du $from au $to)"); }
    return ['changed' => $changed];
}
function i36b_shift_undo(PDO $pdo, array $d): array
{
    $u = ['ii' => $pdo->prepare('UPDATE investigation_items SET reminder_due_at=? WHERE id=?'), 'sr' => $pdo->prepare('UPDATE standalone_reminders SET reminder_due_at=? WHERE id=?')];
    $n = 0;
    foreach (array_slice(is_array($d['changed'] ?? null) ? $d['changed'] : [], 0, 2000) as $c) {
        $t = (string) ($c['t'] ?? ''); if (!isset($u[$t])) { continue; }
        $u[$t]->execute([i36b_iso((string) ($c['old'] ?? '')), safe_int($c['id'] ?? 0)]); $n++;
    }
    return ['restored' => $n];
}

/* ═════════ ✍️ les signatures d'une personne ═════════ */
function i36b_sigs(PDO $pdo, array $q): array
{
    $pid = safe_int($q['person_id'] ?? 0);
    $s = $pdo->prepare('SELECT p.*, ' . i36b_name_sql('p') . ' AS name FROM persons p WHERE p.id=?'); $s->execute([$pid]); $p = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$p) { throw new LcndaBadInput('Fiche introuvable.'); }
    $hidden = (($p['living_status'] ?? '') === 'living') || (int) ($p['is_private'] ?? 0) === 1;
    if (i36b_kiosk() && $hidden) { return ['person' => null, 'sigs' => []]; }
    $s = $pdo->prepare("SELECT mt.id, mt.media_id, mt.x, mt.y, mt.w, mt.h, mt.confidence, mt.note, m.title, m.filename, m.thumbnail, m.date_text, m.document_title
        FROM media_tags mt JOIN media m ON m.id=mt.media_id WHERE mt.person_id=? AND COALESCE(mt.tag_type,'person')='signature' LIMIT 200");
    $s->execute([$pid]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    foreach ($rows as &$r) {
        $r['id'] = (int) $r['id']; $r['media_id'] = (int) $r['media_id'];
        foreach (['x', 'y', 'w', 'h'] as $k) { $r[$k] = (float) $r[$k]; }
        $r['year'] = preg_match('/\b(1[0-9]\d\d|20\d\d)\b/', (string) $r['date_text'], $m) ? (int) $m[1] : null;
    }
    unset($r);
    usort($rows, static fn($a, $b) => (($a['year'] ?? 9999) <=> ($b['year'] ?? 9999)) ?: ($a['id'] <=> $b['id']));
    $y = static function (string $tag) use ($pdo, $pid): ?int {
        $s = $pdo->prepare("SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag=? AND e.year>0");
        $s->execute([$pid, $tag]); $v = $s->fetchColumn(); $s->closeCursor(); return $v ? (int) $v : null;
    };
    return ['person' => ['id' => $pid, 'name' => (string) $p['name'], 'birth' => $y('BIRT') ?? $y('CHR') ?? $y('BAPM'), 'death' => $y('DEAT') ?? $y('BURI')], 'sigs' => $rows];
}

/* ═════════ 💶 ce que coûte un ancêtre ═════════ */
function i36b_budget_cost(PDO $pdo, array $q): array
{
    $years = [];
    $cat = [];
    if (i36b_has($pdo, 'research_budget')) {
        foreach ($pdo->query("SELECT substr(expense_date,1,4) AS y, category, SUM(amount) AS s FROM research_budget WHERE expense_date GLOB '[12][0-9][0-9][0-9]*' GROUP BY y, category")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $years[$r['y']]['spent'] = ($years[$r['y']]['spent'] ?? 0) + (float) $r['s'];
            $cat[$r['category']] = ($cat[$r['category']] ?? 0) + (float) $r['s'];
        }
    }
    // dans le Journal des modifications : les pièces ajoutées (médias, sources) et les fiches créées, année par année
    foreach ($pdo->query("SELECT substr(created_at,1,4) AS y, SUM(CASE WHEN entity_type IN ('media','source') THEN 1 ELSE 0 END) AS acts FROM change_log WHERE action='create' GROUP BY y")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (isset($years[$r['y']])) { $years[$r['y']]['acts'] = (int) $r['acts']; }
    }
    $root = safe_int($q['root'] ?? 0);
    $anc = $root && function_exists('sosa_positions') ? array_map('intval', array_keys(sosa_positions($pdo, $root, 50000)['personSosas'] ?? [])) : [];
    $anc = array_values(array_diff($anc, [$root]));
    $who = $anc ? ' AND entity_id IN (' . implode(',', array_slice($anc, 0, 20000)) . ')' : '';
    foreach ($pdo->query("SELECT substr(created_at,1,4) AS y, COUNT(DISTINCT entity_id) AS n FROM change_log WHERE action='create' AND entity_type='person'$who GROUP BY y")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (isset($years[$r['y']])) { $years[$r['y']]['people'] = (int) $r['n']; }
    }
    ksort($years);
    $out = [];
    foreach ($years as $y => $v) { $out[] = ['year' => (int) $y, 'spent' => round((float) ($v['spent'] ?? 0), 2), 'acts' => (int) ($v['acts'] ?? 0), 'people' => (int) ($v['people'] ?? 0)]; }
    arsort($cat);
    return ['years' => $out, 'categories' => $cat, 'ancestors' => (bool) $anc];
}

/* ═════════ 🗂 les groupes d'étiquettes ═════════ */
function i36b_tag_schema(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS i36b_label_groups (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, icon TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE TABLE IF NOT EXISTS i36b_label_group_links (label_id INTEGER PRIMARY KEY, group_id INTEGER NOT NULL)');
}
function i36b_tag_groups(PDO $pdo): array
{
    $labels = i36b_has($pdo, 'labels') ? $pdo->query('SELECT id, name, color FROM labels ORDER BY name COLLATE NOCASE')->fetchAll(PDO::FETCH_ASSOC) : [];
    if (!i36b_has($pdo, 'i36b_label_groups')) { return ['groups' => [], 'links' => (object) [], 'labels' => $labels]; }
    $links = [];
    foreach ($pdo->query('SELECT label_id, group_id FROM i36b_label_group_links')->fetchAll(PDO::FETCH_ASSOC) as $r) { $links[(string) $r['label_id']] = (int) $r['group_id']; }
    return ['groups' => $pdo->query('SELECT id, name, icon, position FROM i36b_label_groups ORDER BY position, id')->fetchAll(PDO::FETCH_ASSOC), 'links' => (object) $links, 'labels' => $labels];
}
function i36b_tag_group_save(PDO $pdo, array $d): array
{
    i36b_tag_schema($pdo);
    $name = mb_substr(trim(safe_text($d['name'] ?? '')), 0, 60); $icon = mb_substr(trim(safe_text($d['icon'] ?? '')), 0, 4);
    if ($name === '') { throw new LcndaBadInput('Le nom du groupe est obligatoire.'); }
    $id = safe_int($d['id'] ?? 0);
    if ($id) {
        $s = $pdo->prepare('SELECT name, icon FROM i36b_label_groups WHERE id=?'); $s->execute([$id]); $old = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if (!$old) { throw new LcndaBadInput('Groupe introuvable.'); }
        $pdo->prepare('UPDATE i36b_label_groups SET name=?, icon=? WHERE id=?')->execute([$name, $icon, $id]);
        return ['id' => $id, 'before' => $old];
    }
    $pos = (int) $pdo->query('SELECT COALESCE(MAX(position),0)+1 FROM i36b_label_groups')->fetchColumn();
    $pdo->prepare('INSERT INTO i36b_label_groups(name, icon, position) VALUES(?,?,?)')->execute([$name, $icon, $pos]);
    return ['id' => (int) $pdo->lastInsertId()];
}
function i36b_tag_group_del(PDO $pdo, array $d): array
{
    i36b_tag_schema($pdo);
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM i36b_label_groups WHERE id=?'); $s->execute([$id]); $g = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$g) { throw new LcndaBadInput('Groupe introuvable.'); }
    $s = $pdo->prepare('SELECT label_id FROM i36b_label_group_links WHERE group_id=?'); $s->execute([$id]); $l = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
    $pdo->prepare('DELETE FROM i36b_label_group_links WHERE group_id=?')->execute([$id]);
    $pdo->prepare('DELETE FROM i36b_label_groups WHERE id=?')->execute([$id]);
    return ['group' => $g, 'labels' => $l];
}
function i36b_tag_group_restore(PDO $pdo, array $d): array
{
    i36b_tag_schema($pdo);
    $g = is_array($d['group'] ?? null) ? $d['group'] : []; $id = safe_int($g['id'] ?? 0);
    if (!$id) { throw new LcndaBadInput('Groupe introuvable.'); }
    $pdo->prepare('INSERT OR REPLACE INTO i36b_label_groups(id, name, icon, position, created_at) VALUES(?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP))')
        ->execute([$id, mb_substr(safe_text($g['name'] ?? ''), 0, 60) ?: '?', mb_substr(safe_text($g['icon'] ?? ''), 0, 4), safe_int($g['position'] ?? 0), $g['created_at'] ?? null]);
    $ins = $pdo->prepare('INSERT OR REPLACE INTO i36b_label_group_links(label_id, group_id) VALUES(?,?)');
    foreach (array_slice(is_array($d['labels'] ?? null) ? $d['labels'] : [], 0, 2000) as $lid) { $ins->execute([(int) $lid, $id]); }
    return ['id' => $id];
}
function i36b_tag_set(PDO $pdo, array $d): array
{
    i36b_tag_schema($pdo);
    $lid = safe_int($d['label_id'] ?? 0); $gid = safe_int($d['group_id'] ?? 0);
    $s = $pdo->prepare('SELECT group_id FROM i36b_label_group_links WHERE label_id=?'); $s->execute([$lid]); $before = (int) ($s->fetchColumn() ?: 0); $s->closeCursor();
    if ($gid) {
        $s = $pdo->prepare('SELECT 1 FROM i36b_label_groups WHERE id=?'); $s->execute([$gid]); $ok = $s->fetchColumn(); $s->closeCursor();
        if (!$ok) { throw new LcndaBadInput('Groupe introuvable.'); }
        $pdo->prepare('INSERT OR REPLACE INTO i36b_label_group_links(label_id, group_id) VALUES(?,?)')->execute([$lid, $gid]);
    } else { $pdo->prepare('DELETE FROM i36b_label_group_links WHERE label_id=?')->execute([$lid]); }
    return ['label_id' => $lid, 'before' => $before];
}

/* ═════════ 📝 un mot pour l'autre ordinateur (seulement par le dossier de « 🔄 Deux ordinateurs ») ═════════ */
function i36b_word_dir(PDO $pdo): string
{
    if (!function_exists('sd_root') || !function_exists('sd_machine')) { return ''; }
    $root = sd_root($pdo);
    return $root !== '' && is_dir($root) ? $root . '/mots' : '';
}
function i36b_word_file(string $name): string
{
    if (!preg_match('/^[a-f0-9]{16}-\d{10,14}-[a-z0-9]{4,8}\.json$/', $name)) { throw new LcndaBadInput('Mot introuvable.'); }
    return $name;
}
function i36b_word(PDO $pdo): array
{
    $dir = i36b_word_dir($pdo);
    if (i36b_kiosk() || $dir === '') { return ['on' => $dir !== '' && !i36b_kiosk(), 'in' => [], 'out' => []]; }
    $me = sd_machine()['key']; $in = []; $out = [];
    foreach (glob($dir . '/*.json') ?: [] as $f) {
        $w = json_decode((string) @file_get_contents($f), true); if (!is_array($w)) { continue; }
        $row = ['file' => basename($f), 'text' => mb_substr((string) ($w['text'] ?? ''), 0, 600), 'from' => mb_substr((string) ($w['from_label'] ?? ''), 0, 60), 'author' => mb_substr((string) ($w['author'] ?? ''), 0, 60), 'at' => (string) ($w['at'] ?? '')];
        if (($w['from_key'] ?? '') === $me) { $out[] = $row; } else { $in[] = $row; }
    }
    usort($in, static fn($a, $b) => strcmp($a['at'], $b['at'])); usort($out, static fn($a, $b) => strcmp($a['at'], $b['at']));
    return ['on' => true, 'in' => $in, 'out' => $out];
}
function i36b_word_send(PDO $pdo, array $d): array
{
    $dir = i36b_word_dir($pdo);
    if ($dir === '') { throw new LcndaBadInput('Le dossier partagé de « Deux ordinateurs » n’est pas branché.'); }
    $text = trim(mb_substr(safe_text($d['text'] ?? ''), 0, 600));
    if ($text === '') { throw new LcndaBadInput('Le mot est vide.'); }
    if (!is_dir($dir) && !@mkdir($dir, 0775, true)) { throw new LcndaBadInput('Le dossier partagé n’accepte pas l’écriture.'); }
    $m = sd_machine();
    $name = isset($d['file']) ? i36b_word_file((string) $d['file']) : $m['key'] . '-' . time() . '-' . substr(bin2hex(random_bytes(3)), 0, 6) . '.json';
    $w = ['from_key' => isset($d['file']) ? (string) ($d['from_key'] ?? $m['key']) : $m['key'], 'from_label' => isset($d['file']) ? (string) ($d['from'] ?? $m['label']) : $m['label'],
        'author' => isset($d['file']) ? (string) ($d['author'] ?? '') : (string) (sync_settings($pdo)['author'] ?? ''), 'at' => isset($d['file']) ? (string) ($d['at'] ?? date('c')) : date('c'), 'text' => $text];
    if (@file_put_contents($dir . '/' . $name, json_encode($w, JSON_UNESCAPED_UNICODE)) === false) { throw new LcndaBadInput('Le dossier partagé n’accepte pas l’écriture.'); }
    return ['file' => $name];
}
function i36b_word_read(PDO $pdo, array $d): array
{
    $dir = i36b_word_dir($pdo); if ($dir === '') { return ['ok' => false]; }
    $f = $dir . '/' . i36b_word_file((string) ($d['file'] ?? ''));
    $w = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    if (is_file($f)) { @unlink($f); }
    return ['ok' => true, 'word' => is_array($w) ? $w : null];
}

function i36b_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite && i36b_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être changé.'); }
        $r = match (true) {
            !$isWrite && $action === 'i36b_cold' => i36b_cold($pdo),
            !$isWrite && $action === 'i36b_dormant' => i36b_dormant($pdo),
            !$isWrite && $action === 'i36b_prices' => i36b_prices($pdo),
            !$isWrite && $action === 'i36b_set' => i36b_set($pdo, $_GET),
            !$isWrite && $action === 'i36b_reminders' => i36b_reminders($pdo, $_GET),
            !$isWrite && $action === 'i36b_sigs' => i36b_sigs($pdo, $_GET),
            !$isWrite && $action === 'i36b_budget_cost' => i36b_budget_cost($pdo, $_GET),
            !$isWrite && $action === 'i36b_tag_groups' => i36b_tag_groups($pdo),
            !$isWrite && $action === 'i36b_word' => i36b_word($pdo),
            $isWrite && $action === 'i36b_inv_status' => i36b_inv_status($pdo, $payload),
            $isWrite && $action === 'i36b_piste_touch' => i36b_piste_touch($pdo, $payload),
            $isWrite && $action === 'i36b_piste_untouch' => i36b_piste_untouch($pdo, $payload),
            $isWrite && $action === 'i36b_battue_sheet' => i36b_battue_sheet($pdo, $payload),
            $isWrite && $action === 'i36b_battue_unsheet' => i36b_battue_unsheet($pdo, $payload),
            $isWrite && $action === 'i36b_shift' => i36b_shift($pdo, $payload),
            $isWrite && $action === 'i36b_shift_undo' => i36b_shift_undo($pdo, $payload),
            $isWrite && $action === 'i36b_tag_group_save' => i36b_tag_group_save($pdo, $payload),
            $isWrite && $action === 'i36b_tag_group_del' => i36b_tag_group_del($pdo, $payload),
            $isWrite && $action === 'i36b_tag_group_restore' => i36b_tag_group_restore($pdo, $payload),
            $isWrite && $action === 'i36b_tag_set' => i36b_tag_set($pdo, $payload),
            $isWrite && $action === 'i36b_word_send' => i36b_word_send($pdo, $payload),
            $isWrite && $action === 'i36b_word_read' => i36b_word_read($pdo, $payload),
            default => throw new LcndaBadInput('Action inconnue.'),
        };
        json_response($r);
    } catch (Throwable $e) {
        json_response(['error' => $e->getMessage()], 422);
    }
}
