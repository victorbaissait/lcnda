<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🔗 Liens entre outils (harmonisation 32) : une chose faite dans un outil peut en devenir une autre, sans rien déplacer.
 * Chaque passage laisse une ligne dans tool_links (d'où ça vient → ce que c'est devenu), pour montrer « ↗ » des deux côtés
 * et pour que « ↶ Annuler » sache quoi retirer. La table n'est créée qu'au premier POST ; les GET répondent vide sans elle.
 *
 *  - 📝 note rapide → 📒 page du Journal, ⏰ rappel, 📌 piste d'enquête (la note reste, avec un ↗)
 *  - 🤖 piste trouvée automatiquement → 📌 piste d'une enquête (ouc_make_lead, le même chemin que « 🌍 Où chercher ? »)
 *  - 🔎 pièce d'enquête avec un coût → 💶 ligne du Budget de recherche (seulement sur clic)
 *  - ⚖️ dossier d'héritiers ↔ 📜 actes anciens de la même personne (lecture seule)
 *  - 📚 projet « Enquête » de l'Atelier → 🔎 « Relier » à l'enquête du même nom (une fois, choix retenu)
 *  - 🤔 hypothèse : « Montrée aussi dans… » + ✅ dossier de preuve depuis la réponse retenue
 *  - 📇 liste faite avec un modèle 🚗 / 🔎 / 📅 → 📤 copie dans les Circuits, Enquêtes, Visites aux archives
 *  - 👤 nom tapé dans un champ libre « Personne / Qui / Témoin » → « C'est peut-être … ? » (choix retenu)
 *
 * GET  : lio_links {src, keys}, lio_succ {case_id|act_id}, lio_atelier {project_id}, lio_hypo {hypothesis_id}, lio_hypo_also {person_id|investigation_id|board_id|photo_id}, lio_name {q}
 *        (lio_hypo / lio_hypo_also : pour=0 → sans les tableaux « pour / contre », réglage genealogie-hypo-pour)
 * POST : lio_note_to, lio_auto_keep, lio_budget_add, lio_atelier_choice, lio_hypo_proof, lio_list_copy, lio_name_choice, lio_undo
 */

const LIO_SRC = ['note', 'piste_auto', 'inv_item', 'atelier', 'hypothesis', 'listrec', 'name'];

function lio_table(PDO $pdo, string $t): bool
{
    static $memo = [];
    if (!empty($memo[$t])) { return true; }
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    if ($ok) { $memo[$t] = true; }
    return $ok;
}

function lio_has(PDO $pdo): bool { return lio_table($pdo, 'tool_links'); }

/** POST seulement : la table des liens */
function lio_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS tool_links (id INTEGER PRIMARY KEY AUTOINCREMENT, src_kind TEXT NOT NULL, src_key TEXT NOT NULL,
        dst_kind TEXT NOT NULL, dst_id INTEGER NOT NULL DEFAULT 0, extra TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(src_kind, src_key, dst_kind))");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_tool_links_dst ON tool_links(dst_kind, dst_id)');
}

function lio_fold(string $s): string
{
    $s = function_exists('ascii_fold') ? ascii_fold($s) : $s;
    return trim((string) preg_replace('/\s+/', ' ', (string) preg_replace('/[^a-z0-9]+/', ' ', strtolower($s))));
}

function lio_put(PDO $pdo, string $sk, string $key, string $dk, int $did, array $extra = []): int
{
    $pdo->prepare('DELETE FROM tool_links WHERE src_kind=? AND src_key=? AND dst_kind=?')->execute([$sk, $key, $dk]);
    $pdo->prepare('INSERT INTO tool_links(src_kind, src_key, dst_kind, dst_id, extra) VALUES(?,?,?,?,?)')
        ->execute([$sk, $key, $dk, $did, json_encode($extra, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
    return (int) $pdo->lastInsertId();
}

function lio_link_row(PDO $pdo, int $id): ?array
{
    if (!lio_has($pdo)) { return null; }
    $s = $pdo->prepare('SELECT * FROM tool_links WHERE id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor();
    if ($r) { $r['extra'] = json_decode((string) $r['extra'], true) ?: []; }
    return $r;
}

function lio_find(PDO $pdo, string $sk, string $key, string $dk): ?array
{
    if (!lio_has($pdo)) { return null; }
    $s = $pdo->prepare('SELECT * FROM tool_links WHERE src_kind=? AND src_key=? AND dst_kind=?'); $s->execute([$sk, $key, $dk]);
    $r = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor();
    if ($r) { $r['extra'] = json_decode((string) $r['extra'], true) ?: []; }
    return $r;
}

function lio_person_name(PDO $pdo, int $id): string
{
    if ($id <= 0) { return ''; }
    $s = $pdo->prepare('SELECT first_name, last_name FROM persons WHERE id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ? (trim(trim((string) $r['first_name']) . ' ' . mb_strtoupper(trim((string) $r['last_name']))) ?: 'Personne sans nom') : '';
}

/** Les personnes qu'on ne montre pas : confidentielles toujours ; en consultation aussi les vivants */
function lio_hidden_people(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    $memo = [];
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    if ($hasPriv) { foreach ($pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1')->fetchAll(PDO::FETCH_COLUMN) as $id) { $memo[(int) $id] = true; } }
    if (function_exists('vis_conf_ids')) { foreach (vis_conf_ids($pdo, 'person') as $id) { $memo[(int) $id] = true; } }
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) {
        foreach ($pdo->query("SELECT id FROM persons WHERE COALESCE(living_status,'')='living'")->fetchAll(PDO::FETCH_COLUMN) as $id) { $memo[(int) $id] = true; }
    }
    return $memo;
}

/** Le titre de ce qu'est devenu un élément ; null : il n'existe plus */
function lio_title(PDO $pdo, string $kind, int $id): ?string
{
    if ($id <= 0) { return null; }
    [$table, $col, $more] = match ($kind) {
        'journal' => ['research_journal', 'title', ''],
        'reminder' => ['standalone_reminders', 'title', ''],
        'lead' => ['investigation_items', 'title', ''],
        'investigation' => ['investigations', 'title', ''],
        'budget' => ['research_budget', 'title', ''],
        'proof' => ['proof_cases', 'question', " AND COALESCE(deleted_at,'')=''"],
        'field_trip' => ['field_trips', 'title', ''],
        'archive_visit' => ['archive_visit_plans', 'title', ''],
        'atelier_item' => ['atelier_items', 'title', ''],
        'person' => ['persons', "trim(COALESCE(first_name,'')||' '||upper(COALESCE(last_name,'')))", ''],
        default => ['', '', ''],
    };
    if ($table === '' || !lio_table($pdo, $table)) { return null; }
    $s = $pdo->prepare("SELECT {$col} FROM {$table} WHERE id=?{$more}"); $s->execute([$id]);
    $v = $s->fetchColumn(); $s->closeCursor();
    return $v === false ? null : (string) $v;
}

/** les infos utiles pour ouvrir la cible (enquête d'une piste, personne d'une page du journal…) */
function lio_target_more(PDO $pdo, string $kind, int $id): array
{
    if ($kind === 'lead' && lio_table($pdo, 'investigation_items')) {
        $s = $pdo->prepare('SELECT i.investigation_id, v.title FROM investigation_items i JOIN investigations v ON v.id=i.investigation_id WHERE i.id=?'); $s->execute([$id]);
        $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        return $r ? ['investigation_id' => (int) $r['investigation_id'], 'investigation_title' => (string) $r['title']] : [];
    }
    if ($kind === 'atelier_item' && lio_table($pdo, 'atelier_items')) {
        $s = $pdo->prepare('SELECT project_id FROM atelier_items WHERE id=?'); $s->execute([$id]);
        $p = $s->fetchColumn(); $s->closeCursor();
        return ['project_id' => (int) $p];
    }
    return [];
}

function lio_out(PDO $pdo, array $r): ?array
{
    $extra = is_array($r['extra']) ? $r['extra'] : (json_decode((string) $r['extra'], true) ?: []);
    $did = (int) $r['dst_id'];
    if ((string) $r['dst_kind'] === 'person' && $did > 0 && isset(lio_hidden_people($pdo)[$did])) { return null; } // jamais le nom d'une fiche confidentielle (ni d'un vivant en consultation)
    $title = $did > 0 ? lio_title($pdo, (string) $r['dst_kind'], $did) : '';
    if ($title === null) { return null; } // la cible a été supprimée ailleurs : le lien ne se montre plus
    return ['link_id' => (int) $r['id'], 'src' => (string) $r['src_kind'], 'key' => (string) $r['src_key'], 'kind' => (string) $r['dst_kind'], 'id' => $did, 'title' => $title, 'extra' => $extra] + lio_target_more($pdo, (string) $r['dst_kind'], $did);
}

/** GET lio_links {src, keys:"1,2,3"} → {links:{key:[…]}} ; {dst, ids} → les liens qui arrivent sur ces éléments */
function lio_links(PDO $pdo, array $q): array
{
    $out = ['links' => (object) []];
    if (!lio_has($pdo)) { return $out; }
    $keys = array_values(array_unique(array_filter(array_map(static fn($k) => mb_substr(trim((string) $k), 0, 200), explode(',', (string) ($q['keys'] ?? ''))), static fn($k) => $k !== '')));
    $keys = array_slice($keys, 0, 500);
    $links = [];
    if (in_array($q['src'] ?? '', LIO_SRC, true) && $keys) {
        $s = $pdo->prepare('SELECT * FROM tool_links WHERE src_kind=? AND src_key IN (' . implode(',', array_fill(0, count($keys), '?')) . ') ORDER BY id');
        $s->execute([(string) $q['src'], ...$keys]);
        $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
        foreach ($rows as $r) { if ($o = lio_out($pdo, $r)) { $links[(string) $r['src_key']][] = $o; } }
    }
    $out['links'] = $links ?: (object) [];
    return $out;
}

/* ═════════════ 📝 note rapide → 📒 Journal, ⏰ rappel, 📌 piste ═════════════ */

function lio_note(PDO $pdo, int $id): array
{
    require_once __DIR__ . '/notes_rapides.php';
    qnote_ensure($pdo);
    $s = $pdo->prepare('SELECT * FROM quick_notes WHERE id=? AND deleted_at IS NULL'); $s->execute([$id]);
    $n = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$n) { throw new LcndaBadInput('Cette note n’existe plus.'); }
    $body = trim((string) $n['body']);
    if ($body === '') { throw new LcndaBadInput('La note est vide : écris quelque chose d’abord.'); }
    $lines = preg_split('/\R/u', $body) ?: [$body];
    $first = '';
    foreach ($lines as $l) { if (trim($l) !== '') { $first = trim($l); break; } }
    $title = mb_strlen($first) > 120 ? mb_substr($first, 0, 119) . '…' : $first;
    $rest = trim(mb_substr($body, mb_strpos($body, $first) + mb_strlen($first)));
    $pid = (int) ($n['ctx_person_id'] ?? 0);
    if ($pid && !lio_person_name($pdo, $pid)) { $pid = 0; }
    return ['id' => (int) $n['id'], 'title' => $title, 'body' => $body, 'rest' => $rest, 'person_id' => $pid, 'investigation_id' => (int) ($n['ctx_investigation_id'] ?? 0)];
}

/** POST lio_note_to {note_id, to: journal|reminder|lead, due, investigation_id | new_investigation + title + person_id} */
function lio_note_to(PDO $pdo, array $d): array
{
    $n = lio_note($pdo, safe_int($d['note_id'] ?? 0));
    $to = (string) ($d['to'] ?? '');
    if (!in_array($to, ['journal', 'reminder', 'lead'], true)) { throw new LcndaBadInput('Destination inconnue.'); }
    $old = lio_find($pdo, 'note', (string) $n['id'], $to);
    if ($old && lio_title($pdo, $to, (int) $old['dst_id']) !== null) {
        throw new LcndaBadInput(['journal' => 'Cette note est déjà dans le Journal.', 'reminder' => 'Cette note est déjà un rappel.', 'lead' => 'Cette note est déjà une piste.'][$to]);
    }
    $extra = ['made' => 1];
    switch ($to) {
        case 'journal':
            require_once __DIR__ . '/tresors_listes.php';
            $r = tl_note_save($pdo, ['row' => ['title' => $n['title'], 'body' => $n['rest'] !== '' ? $n['rest'] : $n['body'], 'person_id' => $n['person_id']]]);
            $id = (int) $r['id'];
            break;
        case 'reminder':
            $due = trim((string) ($d['due'] ?? ''));
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $due) || !checkdate((int) substr($due, 5, 2), (int) substr($due, 8, 2), (int) substr($due, 0, 4))) { throw new LcndaBadInput('Choisis la date du rappel.'); }
            $id = (int) save_standalone_reminder($pdo, ['title' => $n['title'], 'notes' => $n['rest'], 'reminder_mode' => 'on', 'reminder_due_at' => $due])['id'];
            break;
        default: // lead
            $inv = safe_int($d['investigation_id'] ?? 0);
            $pdo->beginTransaction();
            try {
                if (!$inv) {
                    $pid = safe_int($d['person_id'] ?? 0) ?: $n['person_id'];
                    if (!$pid) { throw new LcndaBadInput('Choisis d’abord une enquête (ou écris la note depuis la fiche d’une personne).'); }
                    $inv = (int) save_investigation($pdo, ['person_id' => $pid, 'title' => mb_substr(trim((string) ($d['title'] ?? '')) ?: $n['title'], 0, 200), 'question' => '', 'status' => 'open'])['id'];
                    $extra['created_investigation'] = $inv;
                } elseif (lio_title($pdo, 'investigation', $inv) === null) { throw new LcndaBadInput('Enquête introuvable.'); }
                $id = (int) add_investigation_item($pdo, ['investigation_id' => $inv, 'kind' => 'note', 'title' => $n['title'], 'notes' => $n['rest'], 'status' => 'to_explore', 'linked_person_ids' => $n['person_id'] ? (string) $n['person_id'] : ''])['id'];
                $extra['investigation_id'] = $inv;
                $pdo->commit();
            } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    }
    $lid = lio_put($pdo, 'note', (string) $n['id'], $to, $id, $extra);
    return ['link' => lio_out($pdo, lio_link_row($pdo, $lid))];
}

/* ═════════════ ↶ défaire un passage ═════════════ */

/** POST lio_undo {link_id | link_ids} : retire ce que le passage a créé (seulement ça), puis le lien */
function lio_undo(PDO $pdo, array $d): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', is_array($d['link_ids'] ?? null) ? $d['link_ids'] : [$d['link_id'] ?? 0]))));
    $done = 0;
    foreach ($ids as $lid) {
        $l = lio_link_row($pdo, $lid);
        if (!$l) { continue; }
        $x = $l['extra']; $did = (int) $l['dst_id'];
        if (!empty($x['made']) && $did > 0 && lio_title($pdo, (string) $l['dst_kind'], $did) !== null) {
            switch ($l['dst_kind']) {
                case 'journal': require_once __DIR__ . '/tresors_listes.php'; tl_row_delete($pdo, 'notes', $did); break;
                case 'reminder': delete_standalone_reminder($pdo, ['id' => $did]); break;
                case 'lead': delete_investigation_item($pdo, ['id' => $did]); break;
                case 'budget': delete_research_budget_item($pdo, ['id' => $did]); break;
                case 'proof': preuve_delete_case($pdo, ['id' => $did]); break;
                case 'field_trip': delete_field_trip($pdo, ['id' => $did]); break;
                case 'archive_visit': delete_archive_visit_plan($pdo, ['id' => $did]); break;
                case 'investigation': delete_investigation($pdo, ['id' => $did]); break;
            }
        }
        if (!empty($x['atelier_item']) && lio_title($pdo, 'atelier_item', (int) $x['atelier_item']) !== null) {
            $pj = (int) $l['src_key'];
            atelier_items_action($pdo, ['project_id' => $pj, 'ids' => [(int) $x['atelier_item']], 'action' => 'trash']);
            atelier_items_action($pdo, ['project_id' => $pj, 'ids' => [(int) $x['atelier_item']], 'action' => 'delete']);
        }
        if (!empty($x['created_investigation']) && lio_title($pdo, 'investigation', (int) $x['created_investigation']) !== null) {
            $left = $pdo->prepare('SELECT count(*) FROM investigation_items WHERE investigation_id=?'); $left->execute([(int) $x['created_investigation']]);
            $n = (int) $left->fetchColumn(); $left->closeCursor();
            if ($n === 0) { delete_investigation($pdo, ['id' => (int) $x['created_investigation']]); }
        }
        $pdo->prepare('DELETE FROM tool_links WHERE id=?')->execute([$lid]);
        $done++;
    }
    return ['ok' => true, 'undone' => $done];
}

/* ═════════════ 🤖 piste trouvée automatiquement → 📌 piste d'enquête ═════════════ */

/** POST lio_auto_keep {piste_id, investigation_id | new_investigation + new_title} */
function lio_auto_keep(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/pistes_auto.php';
    $r = pst_row($pdo, safe_int($d['piste_id'] ?? 0));
    $old = lio_find($pdo, 'piste_auto', (string) $r['id'], 'lead');
    if ($old && lio_title($pdo, 'lead', (int) $old['dst_id']) !== null) { throw new LcndaBadInput('Cette piste est déjà gardée dans une enquête.'); }
    $D = is_array($r['data']) ? $r['data'] : [];
    $url = (string) $r['url'];
    if ($url !== '' && (!filter_var($url, FILTER_VALIDATE_URL) || !preg_match('#^https?://#i', $url))) { $url = ''; }
    $why = array_values(array_filter(array_map(static fn($w) => is_string($w) ? $w : (is_array($w) ? (string) ($w['t'] ?? $w['text'] ?? '') : ''), is_array($D['why'] ?? null) ? $D['why'] : [])));
    $notes = trim('Trouvée automatiquement' . ((string) ($D['archive'] ?? '') !== '' ? ' (' . $D['archive'] . ')' : '') . '.' . ($why ? ' ' . implode(' ; ', $why) : '')
        . (trim((string) ($D['date'] ?? '') . ' ' . (string) ($D['place'] ?? '')) !== '' ? ' — ' . trim((string) ($D['date'] ?? '') . ' ' . (string) ($D['place'] ?? '')) : ''));
    $pdo->beginTransaction();
    try {
        $res = ouc_make_lead($pdo, ['person_id' => (int) $r['person_id'], 'title' => (string) $r['title'] ?: 'Piste trouvée automatiquement', 'url' => $url, 'notes' => $notes,
            'investigation_id' => safe_int($d['investigation_id'] ?? 0), 'new_investigation' => !empty($d['new_investigation']), 'new_title' => (string) ($d['new_title'] ?? '')]);
        $extra = ['made' => 1, 'investigation_id' => (int) $res['investigation_id']];
        if (!empty($res['created'])) { $extra['created_investigation'] = (int) $res['investigation_id']; }
        $lid = lio_put($pdo, 'piste_auto', (string) $r['id'], 'lead', (int) $res['item_id'], $extra);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['link' => lio_out($pdo, lio_link_row($pdo, $lid)), 'created' => !empty($res['created'])];
}

/** pour pst_list : « 📌 Gardée dans l'enquête … » sur chaque piste déjà gardée */
function lio_pistes_kept(PDO $pdo, array $rows): array
{
    if (!$rows || !lio_has($pdo)) { return $rows; }
    $ids = array_map(static fn($r) => (string) $r['id'], $rows);
    $l = lio_links($pdo, ['src' => 'piste_auto', 'keys' => implode(',', $ids)])['links'];
    $l = is_array($l) ? $l : [];
    foreach ($rows as &$r) { if (!empty($l[(string) $r['id']][0])) { $r['kept'] = $l[(string) $r['id']][0]; } }
    unset($r);
    return $rows;
}

/* ═════════════ 💶 pièce d'enquête → Budget de recherche ═════════════ */

function lio_amount(string $cost): float
{
    if (!preg_match('/(\d[\d\s\x{00A0}\x{202F}]*(?:[.,]\d{1,2})?)/u', $cost, $m)) { return 0.0; }
    return (float) str_replace([',', ' ', "\u{00A0}", "\u{202F}"], ['.', '', '', ''], $m[1]);
}

/** POST lio_budget_add {item_id, cost, depot} */
function lio_budget_add(PDO $pdo, array $d): array
{
    $iid = safe_int($d['item_id'] ?? 0);
    $s = $pdo->prepare('SELECT i.id, i.title, i.investigation_id, v.title AS inv_title FROM investigation_items i JOIN investigations v ON v.id=i.investigation_id WHERE i.id=?'); $s->execute([$iid]);
    $it = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$it) { throw new LcndaBadInput('Pièce d’enquête introuvable.'); }
    $old = lio_find($pdo, 'inv_item', (string) $iid, 'budget');
    if ($old && lio_title($pdo, 'budget', (int) $old['dst_id']) !== null) { throw new LcndaBadInput('Cette dépense est déjà dans le budget.'); }
    $cost = mb_substr(trim((string) ($d['cost'] ?? '')), 0, 100);
    $title = (string) $it['title'];
    $cat = preg_match('/d[ée]placement|trajet|train|essence|voyage|p[ée]age|parking/iu', $title . ' ' . $cost) ? 'deplacement_archives'
        : (preg_match('/acte|copie|extrait|registre|reproduction|photocopie/iu', $title . ' ' . $cost) ? 'acte_payant' : 'autre');
    $currency = preg_match('/\$|usd/i', $cost) ? 'USD' : (preg_match('/£|gbp/i', $cost) ? 'GBP' : (preg_match('/chf/i', $cost) ? 'CHF' : 'EUR'));
    $notes = 'Venant de l’enquête « ' . $it['inv_title'] . ' »' . ($cost !== '' ? ' — coût noté : ' . $cost : '') . '.';
    $id = (int) save_research_budget_item($pdo, ['title' => $title, 'category' => $cat, 'amount' => lio_amount($cost), 'currency' => $currency, 'expense_date' => date_ici('Y-m-d'),
        'vendor' => mb_substr(trim((string) ($d['depot'] ?? '')), 0, 200), 'notes' => $notes])['id'];
    $lid = lio_put($pdo, 'inv_item', (string) $iid, 'budget', $id, ['made' => 1, 'investigation_id' => (int) $it['investigation_id']]);
    return ['link' => lio_out($pdo, lio_link_row($pdo, $lid)), 'amount' => lio_amount($cost), 'category' => $cat];
}

/** pour la liste « Budget de recherche » : de quelle enquête vient chaque ligne */
function lio_budget_from(PDO $pdo, array $rows): array
{
    if (!$rows || !lio_has($pdo)) { return $rows; }
    $ids = array_map(static fn($r) => (int) $r['id'], $rows);
    $s = $pdo->prepare("SELECT l.dst_id, v.id AS inv, v.title FROM tool_links l JOIN investigations v ON v.id=CAST(json_extract(l.extra,'$.investigation_id') AS INTEGER)
        WHERE l.src_kind='inv_item' AND l.dst_kind='budget' AND l.dst_id IN (" . implode(',', array_fill(0, count($ids), '?')) . ')');
    $s->execute($ids);
    $by = []; foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $by[(int) $r['dst_id']] = $r; }
    $s->closeCursor();
    foreach ($rows as &$r) { if (isset($by[(int) $r['id']])) { $r['from_inv_id'] = (int) $by[(int) $r['id']]['inv']; $r['from_inv_title'] = (string) $by[(int) $r['id']]['title']; } }
    unset($r);
    return $rows;
}

/* ═════════════ ⚖️ dossiers d'héritiers ↔ 📜 actes anciens ═════════════ */

const LIO_ACT_KINDS = ['testament' => 'testament', 'partage' => 'partage', 'inventaire' => 'inventaire après décès', 'donation' => 'donation', 'vente' => 'vente', 'contrat' => 'contrat', 'declaration' => 'déclaration de succession', 'autre' => 'acte'];

/** GET lio_succ {case_id} → les actes anciens de la personne décédée ; {act_id} → les dossiers d'héritiers de ses personnes principales */
function lio_succ(PDO $pdo, array $q): array
{
    $hid = lio_hidden_people($pdo);
    if (($cid = safe_int($q['case_id'] ?? 0)) > 0) {
        if (!lio_table($pdo, 'succ_cases') || !lio_table($pdo, 'succession_acts') || !lio_table($pdo, 'succession_people')) { return ['acts' => []]; }
        $s = $pdo->prepare('SELECT deceased_id FROM succ_cases WHERE id=?'); $s->execute([$cid]); $pid = (int) $s->fetchColumn(); $s->closeCursor();
        if (!$pid || isset($hid[$pid])) { return ['acts' => []]; }
        $s = $pdo->prepare("SELECT DISTINCT a.id, a.kind, a.title, a.year, a.date_text FROM succession_acts a JOIN succession_people sp ON sp.act_id=a.id
            WHERE sp.person_id=? AND a.deleted_at IS NULL ORDER BY COALESCE(a.year, 9999), a.id LIMIT 20");
        $s->execute([$pid]);
        $acts = array_map(static fn($r) => ['id' => (int) $r['id'], 'kind' => (string) $r['kind'], 'kind_label' => LIO_ACT_KINDS[$r['kind']] ?? 'acte', 'title' => (string) $r['title'],
            'year' => $r['year'] !== null ? (int) $r['year'] : null, 'date_text' => (string) $r['date_text']], $s->fetchAll(PDO::FETCH_ASSOC));
        $s->closeCursor();
        return ['person' => ['id' => $pid, 'name' => lio_person_name($pdo, $pid)], 'acts' => $acts];
    }
    if (($aid = safe_int($q['act_id'] ?? 0)) > 0) {
        if (!lio_table($pdo, 'succ_cases') || !lio_table($pdo, 'succession_people')) { return ['cases' => []]; }
        $s = $pdo->prepare("SELECT DISTINCT person_id FROM succession_people WHERE act_id=? AND person_id IS NOT NULL AND zone IN ('main','primary')"); $s->execute([$aid]);
        $pids = array_values(array_filter(array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)), static fn($p) => $p > 0 && !isset($hid[$p]))); $s->closeCursor();
        if (!$pids) { return ['cases' => []]; }
        $s = $pdo->prepare('SELECT id, number, title, deceased_id FROM succ_cases WHERE deleted_at IS NULL AND deceased_id IN (' . implode(',', array_fill(0, count($pids), '?')) . ') ORDER BY id LIMIT 10');
        $s->execute($pids);
        $cases = array_map(static fn($r) => ['id' => (int) $r['id'], 'number' => (string) $r['number'], 'title' => (string) $r['title'], 'person_id' => (int) $r['deceased_id'], 'person' => lio_person_name($pdo, (int) $r['deceased_id'])], $s->fetchAll(PDO::FETCH_ASSOC));
        $s->closeCursor();
        return ['cases' => $cases];
    }
    return [];
}

/* ═════════════ 📚 projet « Enquête » de l'Atelier ↔ 🔎 enquête ═════════════ */

function lio_project(PDO $pdo, int $id): ?array
{
    if (!lio_table($pdo, 'atelier_projects')) { return null; }
    $s = $pdo->prepare('SELECT id, title, kind FROM atelier_projects WHERE id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor();
    return $r;
}

/** l'enquête qui ressemble au projet : même titre, ou l'un contient l'autre */
function lio_atelier_candidate(PDO $pdo, array $p): ?array
{
    $t = lio_fold((string) $p['title']);
    if ($t === '' || !lio_table($pdo, 'investigations')) { return null; }
    $hid = lio_hidden_people($pdo);
    $best = null; $bestScore = 0;
    foreach ($pdo->query('SELECT id, title, person_id FROM investigations ORDER BY updated_at DESC, id DESC LIMIT 2000')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (isset($hid[(int) $r['person_id']])) { continue; }
        $f = lio_fold((string) $r['title']);
        if ($f === '') { continue; }
        $score = $f === $t ? 3 : ((mb_strlen($f) >= 6 && str_contains($t, $f)) || (mb_strlen($t) >= 6 && str_contains($f, $t)) ? 2 : 0);
        if ($score > $bestScore) { $best = $r; $bestScore = $score; }
    }
    return $best ? ['id' => (int) $best['id'], 'title' => (string) $best['title'], 'person' => lio_person_name($pdo, (int) $best['person_id'])] : null;
}

/** GET lio_atelier {project_id} → {ask: {investigation}} la première fois ; {linked|refused} ensuite */
function lio_atelier(PDO $pdo, array $q): array
{
    $p = lio_project($pdo, safe_int($q['project_id'] ?? 0));
    if (!$p || $p['kind'] !== 'enquete') { return []; }
    if ($l = lio_find($pdo, 'atelier', (string) $p['id'], 'investigation')) {
        $title = lio_title($pdo, 'investigation', (int) $l['dst_id']);
        if (($l['extra']['choice'] ?? '') === 'no') { return ['refused' => true]; }
        if ($title !== null) { return ['linked' => ['link_id' => (int) $l['id'], 'id' => (int) $l['dst_id'], 'title' => $title]]; }
    }
    $c = lio_atelier_candidate($pdo, $p);
    if (!$c) { return []; }
    // déjà dans le projet (glissée à la main) : rien à proposer
    if (lio_table($pdo, 'atelier_items')) {
        $s = $pdo->prepare("SELECT 1 FROM atelier_items WHERE project_id=? AND type='app' AND data_json LIKE ? LIMIT 1");
        $s->execute([(int) $p['id'], '%"key":"' . $c['id'] . '"%']);
        $has = $s->fetchColumn(); $s->closeCursor();
        if ($has) { return []; }
    }
    return ['ask' => $c];
}

/** POST lio_atelier_choice {project_id, investigation_id, choice: link|no} */
function lio_atelier_choice(PDO $pdo, array $d): array
{
    $p = lio_project($pdo, safe_int($d['project_id'] ?? 0));
    if (!$p) { throw new LcndaBadInput('Projet introuvable.'); }
    $inv = safe_int($d['investigation_id'] ?? 0);
    $title = lio_title($pdo, 'investigation', $inv);
    if ($title === null) { throw new LcndaBadInput('Enquête introuvable.'); }
    if (($d['choice'] ?? '') === 'no') {
        $lid = lio_put($pdo, 'atelier', (string) $p['id'], 'investigation', $inv, ['choice' => 'no']);
        return ['link_id' => $lid, 'choice' => 'no'];
    }
    $item = save_atelier_item($pdo, ['id' => 0, 'project_id' => (int) $p['id'], 'type' => 'app', 'title' => '🔎 ' . $title,
        'data' => ['kind' => 'investigation', 'key' => (string) $inv, 'sub' => '', 'label' => $title, 'extra' => '', 'notes' => '', 'related' => []], 'tags' => [], 'folder_ids' => [], 'starred' => 0]);
    $itemId = (int) ($item['id'] ?? ($item['item']['id'] ?? 0));
    $lid = lio_put($pdo, 'atelier', (string) $p['id'], 'investigation', $inv, ['choice' => 'link', 'atelier_item' => $itemId]);
    return ['link_id' => $lid, 'choice' => 'link', 'item_id' => $itemId, 'title' => $title];
}

/* ═════════════ 🤔 hypothèses : « Montrée aussi dans… » et ✅ dossier de preuve ═════════════ */

/**
 * Le calcul commun : les endroits qui pèsent des hypothèses pour la personne $pid.
 * $titles : textes d'hypothèses à rapprocher (même question) ; $skip : « sorte:id » à ne pas redonner (l'endroit où l'on est) ;
 * $allHyp : toutes les 🤔 hypothèses de la personne (sinon seulement celles dont le titre ressemble à un des $titles).
 * $pour : compter aussi les tableaux à colonnes « 👍 pour / 👎 contre » (réglage genealogie-hypo-pour ; non : seulement les fiches « hypothèse »).
 * Utilisé par lio_hypo (la fenêtre « 🤔 Hypothèses à comparer ») et lio_hypo_also (« 🤔 Voir aussi » des autres endroits).
 */
function lio_hypo_places(PDO $pdo, int $pid, array $titles, array $skip = [], bool $allHyp = false, bool $pour = true): array
{
    $places = []; $skip = array_flip($skip);
    $add = static function (string $k, int $id, string $title) use (&$places, $skip): void {
        if ($id > 0 && !isset($skip[$k . ':' . $id])) { foreach ($places as $p) { if ($p['kind'] === $k && $p['id'] === $id) { return; } } $places[] = ['kind' => $k, 'id' => $id, 'title' => $title]; }
    };
    $folds = array_values(array_filter(array_map(static fn($t) => lio_fold((string) $t), $titles), static fn($f) => $f !== ''));
    if ($pid >= 0 && !isset(lio_hidden_people($pdo)[$pid])) { // (une hypothèse sans personne : seulement les autres hypothèses de même titre)
        // 🔎 enquêtes de la personne avec un bloc « 🎲 Hypothèses en % » rempli
        if (lio_table($pdo, 'investigation_extras')) {
            $s = $pdo->prepare("SELECT v.id, v.title FROM investigations v JOIN investigation_extras x ON x.investigation_id=v.id WHERE v.person_id=? AND x.perso LIKE '%\"hypo\":[{%' ORDER BY v.updated_at DESC LIMIT 5");
            $s->execute([$pid]);
            foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $add('investigation', (int) $r['id'], (string) $r['title']); }
            $s->closeCursor();
        }
        // 🗂 tableaux de la personne (ou de ses enquêtes) avec des fiches « hypothèse » ou les colonnes « 👍 pour / 👎 contre »
        if (lio_table($pdo, 'boards')) {
            $s = $pdo->prepare("SELECT id, title FROM boards WHERE (data_json LIKE '%\"hyp\":%'" . ($pour ? " OR data_json LIKE '%\"side\":\"pour\"%'" : '') . ") AND ((owner_type='person' AND owner_id=?) OR (owner_type='investigation' AND owner_id IN (SELECT id FROM investigations WHERE person_id=?))) ORDER BY updated_at DESC LIMIT 5");
            $s->execute([$pid, $pid]);
            foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $add('board', (int) $r['id'], (string) $r['title'] ?: i18n_t('Tableau', [], 'board')); }
            $s->closeCursor();
        }
        // 👤 la fiche : un bloc personnalisé « Hypothèses » rempli
        if ($pid > 0 && lio_table($pdo, 'custom_block_entries') && lio_table($pdo, 'custom_block_defs')) {
            $s = $pdo->prepare("SELECT 1 FROM custom_block_entries e JOIN custom_block_defs d ON d.id=e.block_id WHERE e.person_id=? AND (d.fields_json LIKE '%hypoth%' OR d.name LIKE '%ypoth%') LIMIT 1");
            try { $s->execute([$pid]); if ($s->fetchColumn()) { $add('person', $pid, lio_person_name($pdo, $pid)); } } catch (Throwable $_) {}
            $s->closeCursor();
        }
        // 🤔 les hypothèses de la même personne (sur la même question : titre voisin ; ou toutes)
        if (lio_table($pdo, 'hypotheses')) {
            $s = $pdo->prepare('SELECT id, title FROM hypotheses WHERE person_id=? ORDER BY id DESC LIMIT 50'); $s->execute([$pid]);
            $n = 0;
            foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $f = lio_fold((string) $r['title']); $near = false;
                foreach ($folds as $t) { if ($f !== '' && ($f === $t || (mb_strlen($f) >= 8 && str_contains($t, $f)) || (mb_strlen($t) >= 8 && str_contains($f, $t)))) { $near = true; break; } }
                if ($near || ($allHyp && $n < 5)) { $add('hypothesis', (int) $r['id'], (string) $r['title']); $n++; }
            }
            $s->closeCursor();
        }
    }
    // 📷 enquêtes photo (non privées) dont une hypothèse porte le même texte
    if ($folds && lio_table($pdo, 'photo_inquiry_hypotheses')) {
        foreach ($pdo->query("SELECT h.label, i.id, i.title FROM photo_inquiry_hypotheses h JOIN photo_inquiries i ON i.id=h.inquiry_id WHERE COALESCE(i.is_private,0)=0 LIMIT 2000")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if (in_array(lio_fold((string) $r['label']), $folds, true)) { $add('photo', (int) $r['id'], (string) $r['title']); }
        }
    }
    return $places;
}

/**
 * GET lio_hypo_also {person_id | investigation_id | board_id | photo_id, titles?} : « 🤔 Voir aussi » — le même calcul que la fenêtre
 * « 🤔 Hypothèses à comparer », pour les autres endroits qui pèsent des hypothèses (bloc « 🎲 Hypothèses en % », tableau « pour / contre »,
 * champ de fiche, enquête photo). L'endroit où l'on est n'est pas redonné ; personne confidentielle (ou vivante en consultation) : rien.
 */
function lio_hypo_also(PDO $pdo, array $q): array
{
    $pids = []; $skip = [];
    $titles = array_slice(array_filter(array_map('strval', (array) ($q['titles'] ?? [])), static fn($t) => trim($t) !== ''), 0, 30);
    $invPerson = static function (int $inv) use ($pdo): int {
        if ($inv <= 0 || !lio_table($pdo, 'investigations')) { return 0; }
        $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$inv]); $p = (int) $s->fetchColumn(); $s->closeCursor(); return $p;
    };
    if ($id = safe_int($q['person_id'] ?? 0)) { $pids[] = $id; $skip[] = 'person:' . $id; }
    if ($id = safe_int($q['investigation_id'] ?? 0)) { $pids[] = $invPerson($id); $skip[] = 'investigation:' . $id; }
    if (($id = safe_int($q['board_id'] ?? 0)) && lio_table($pdo, 'boards')) {
        $skip[] = 'board:' . $id;
        $s = $pdo->prepare('SELECT owner_type, owner_id FROM boards WHERE id=?'); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if ($b && $b['owner_type'] === 'person') { $pids[] = (int) $b['owner_id']; }
        elseif ($b && $b['owner_type'] === 'investigation') { $pids[] = $invPerson((int) $b['owner_id']); }
    }
    if (($id = safe_int($q['photo_id'] ?? 0)) && lio_table($pdo, 'photo_inquiries')) {
        $skip[] = 'photo:' . $id;
        $s = $pdo->prepare('SELECT COALESCE(is_private,0) FROM photo_inquiries WHERE id=?'); $s->execute([$id]); $priv = $s->fetchColumn(); $s->closeCursor();
        if ($priv === false || (int) $priv === 1) { return ['places' => []]; }
        if (lio_table($pdo, 'photo_inquiry_hypotheses')) {
            $s = $pdo->prepare('SELECT label FROM photo_inquiry_hypotheses WHERE inquiry_id=? LIMIT 30'); $s->execute([$id]);
            $titles = array_merge($titles, array_map('strval', $s->fetchAll(PDO::FETCH_COLUMN))); $s->closeCursor();
        }
        if (lio_table($pdo, 'photo_inquiry_links')) {
            $s = $pdo->prepare("SELECT kind, ref_id FROM photo_inquiry_links WHERE inquiry_id=? AND kind IN ('person','investigation') ORDER BY id LIMIT 6"); $s->execute([$id]);
            $links = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
            foreach ($links as $l) { $pids[] = $l['kind'] === 'person' ? (int) $l['ref_id'] : $invPerson((int) $l['ref_id']); }
        }
    }
    $pids = array_values(array_unique(array_filter($pids)));
    $hidden = lio_hidden_people($pdo);
    foreach ($pids as $pid) { if (isset($hidden[$pid])) { return ['places' => []]; } } // une personne qu'on ne montre pas : rien
    $places = [];
    foreach (array_slice($pids ?: [-1], 0, 3) as $pid) {
        foreach (lio_hypo_places($pdo, $pid, $titles, $skip, true, (string) ($q['pour'] ?? '1') !== '0') as $p) { $places[$p['kind'] . ':' . $p['id']] = $p; }
    }
    return ['places' => array_slice(array_values($places), 0, 10)];
}

/** GET lio_hypo {hypothesis_id} : les autres endroits qui parlent d'hypothèses pour la même personne + le dossier de preuve déjà ouvert */
function lio_hypo(PDO $pdo, array $q): array
{
    $hid = safe_int($q['hypothesis_id'] ?? 0);
    if (!$hid || !lio_table($pdo, 'hypotheses')) { return ['places' => []]; }
    $s = $pdo->prepare('SELECT id, person_id, title FROM hypotheses WHERE id=?'); $s->execute([$hid]);
    $h = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$h) { return ['places' => []]; }
    $pid = (int) $h['person_id'];
    if (isset(lio_hidden_people($pdo)[$pid])) { return ['places' => []]; }
    $places = lio_hypo_places($pdo, $pid, [(string) $h['title']], ['hypothesis:' . $hid], false, (string) ($q['pour'] ?? '1') !== '0');
    $proof = null;
    if ($l = lio_find($pdo, 'hypothesis', (string) $hid, 'proof')) {
        $pt = lio_title($pdo, 'proof', (int) $l['dst_id']);
        if ($pt !== null) { $proof = ['link_id' => (int) $l['id'], 'id' => (int) $l['dst_id'], 'title' => $pt]; }
    }
    return ['person' => ['id' => $pid, 'name' => lio_person_name($pdo, $pid)], 'places' => $places, 'proof' => $proof];
}

/** GET lio_from_proof {case_id} : l'hypothèse d'où vient un dossier de preuve */
function lio_from_proof(PDO $pdo, array $q): array
{
    $cid = safe_int($q['case_id'] ?? 0);
    if (!$cid || !lio_has($pdo)) { return []; }
    $s = $pdo->prepare("SELECT src_key FROM tool_links WHERE src_kind='hypothesis' AND dst_kind='proof' AND dst_id=? LIMIT 1"); $s->execute([$cid]);
    $k = (int) $s->fetchColumn(); $s->closeCursor();
    if (!$k || !lio_table($pdo, 'hypotheses')) { return []; }
    $s = $pdo->prepare('SELECT title FROM hypotheses WHERE id=?'); $s->execute([$k]);
    $t = $s->fetchColumn(); $s->closeCursor();
    return $t === false ? [] : ['hypothesis' => ['id' => $k, 'title' => (string) $t]];
}

/** POST lio_hypo_proof {hypothesis_id} : un dossier de preuve avec la question, la réponse retenue et ses preuves */
function lio_hypo_proof(PDO $pdo, array $d): array
{
    $hid = safe_int($d['hypothesis_id'] ?? 0);
    $old = lio_find($pdo, 'hypothesis', (string) $hid, 'proof');
    if ($old && lio_title($pdo, 'proof', (int) $old['dst_id']) !== null) { throw new LcndaBadInput('Un dossier de preuve est déjà ouvert pour cette hypothèse.'); }
    $c = hypothesis_compare_data($pdo, $hid);
    $h = $c['hypothesis'];
    $chosen = null;
    foreach ($c['options'] as $o) { if ($o['chosen']) { $chosen = $o; } }
    if (!$chosen) { throw new LcndaBadInput('Retiens d’abord une réponse.'); }
    $s = $pdo->prepare('SELECT related_person_id FROM hypotheses WHERE id=?'); $s->execute([$hid]); $rel = (int) $s->fetchColumn(); $s->closeCursor();
    $subject = match ($h['type']) { 'place' => 'place', 'date' => 'date', 'identity' => $rel ? 'identity' : 'other', 'relationship' => $rel ? 'parent' : 'other', default => 'other' };
    $line = static function (array $p, string $prefix = ''): array {
        $txt = $prefix . $p['title'] . ($p['meta'] !== '' && $p['meta'] !== 'Texte libre' ? ' — ' . $p['meta'] : '') . ($p['note'] !== '' ? ' (' . $p['note'] . ')' : '');
        $rk = in_array($p['ref_kind'], ['source', 'digest'], true) && !$p['missing'] ? $p['ref_kind'] : '';
        return ['text' => mb_substr($txt, 0, 4000), 'ref_kind' => $rk, 'ref_id' => $rk ? (int) $p['ref_id'] : 0];
    };
    $pdo->beginTransaction();
    try {
        $case = preuve_save_case($pdo, ['subject' => $subject, 'person_id' => (int) $h['person_id'], 'related_id' => $rel ?: 0, 'event_id' => (int) $h['event_id'],
            'question' => mb_substr((string) $h['title'], 0, 500), 'conclusion' => 'Réponse retenue dans « 🤔 Hypothèses à comparer » : « ' . $chosen['label'] . ' ».', 'certainty' => 'tocheck'])['case'];
        $cid = (int) ($case['c']['id'] ?? $case['id'] ?? 0);
        if (!$cid) { $cid = (int) $pdo->query('SELECT max(id) FROM proof_cases')->fetchColumn(); }
        $n = 0;
        foreach ($chosen['proofs'] as $p) { preuve_save_item($pdo, ['case_id' => $cid, 'kind' => $p['stance'] === 'against' ? 'against' : 'for'] + $line($p)); $n++; }
        foreach ($c['options'] as $o) {
            if ($o['chosen']) { continue; }
            foreach ($o['proofs'] as $p) { if ($p['stance'] === 'for') { preuve_save_item($pdo, ['case_id' => $cid, 'kind' => 'against'] + $line($p, 'Pour « ' . $o['label'] . ' » : ')); $n++; } }
        }
        $lid = lio_put($pdo, 'hypothesis', (string) $hid, 'proof', $cid, ['made' => 1]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['link' => lio_out($pdo, lio_link_row($pdo, $lid)), 'items' => $n];
}

/* ═════════════ 📇 liste faite avec un modèle → 📤 le vrai outil ═════════════ */

/** de quel modèle vient la liste : circuits, projets, visites (par ses champs, sinon par son icône) */
function lio_list_kind(array $list, array $def): string
{
    $labels = array_map(static fn($f) => lio_fold((string) ($f['label'] ?? '')), is_array($def['fields'] ?? null) ? $def['fields'] : []);
    $has = static fn(string $l) => in_array(lio_fold($l), $labels, true);
    if ($has('Point de départ') && $has('Étapes')) { return 'field_trip'; }
    if ($has('Question') && $has('Pistes à suivre')) { return 'investigation'; }
    if ($has('Objet') && $has('À emporter')) { return 'archive_visit'; }
    return match ((string) ($list['icon'] ?? '')) { '🚗' => 'field_trip', '🔎' => 'investigation', '📅' => 'archive_visit', default => '' };
}

function lio_val(mixed $v): string
{
    if (is_array($v)) { return trim((string) ($v['text'] ?? $v['label'] ?? $v['name'] ?? '')); }
    return trim((string) $v);
}

/** GET lio_list_info {list_id} : la sorte de modèle et combien de fiches sont déjà copiées */
function lio_list_info(PDO $pdo, array $q): array
{
    $lid = safe_int($q['list_id'] ?? 0);
    if (!$lid || !lio_table($pdo, 'custom_lists')) { return []; }
    $s = $pdo->prepare('SELECT id, name, icon, definition_json FROM custom_lists WHERE id=?'); $s->execute([$lid]);
    $l = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$l) { return []; }
    $kind = lio_list_kind($l, json_decode((string) $l['definition_json'], true) ?: []);
    $copied = 0;
    if ($kind !== '' && lio_has($pdo)) {
        $s = $pdo->prepare("SELECT dst_kind, dst_id FROM tool_links WHERE src_kind='listrec' AND src_key LIKE ?"); $s->execute([$lid . ':%']);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if (lio_title($pdo, (string) $r['dst_kind'], (int) $r['dst_id']) !== null) { $copied++; } }
        $s->closeCursor();
    }
    return ['kind' => $kind, 'copied' => $copied];
}

/** POST lio_list_copy {list_id} : une fiche de la liste = un circuit, une enquête ou une visite ; déjà copiées : pas deux fois */
function lio_list_copy(PDO $pdo, array $d): array
{
    $lid = safe_int($d['list_id'] ?? 0);
    $s = $pdo->prepare('SELECT id, name, icon, definition_json FROM custom_lists WHERE id=?'); $s->execute([$lid]);
    $l = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$l) { throw new LcndaBadInput('Liste introuvable.'); }
    $def = json_decode((string) $l['definition_json'], true) ?: [];
    $kind = lio_list_kind($l, $def);
    if ($kind === '') { throw new LcndaBadInput('Cette liste n’a pas été faite avec un modèle 🚗 Circuits, 🔎 Projets de recherche ou 📅 Rendez-vous et visites.'); }
    $fields = is_array($def['fields'] ?? null) ? $def['fields'] : [];
    $key = static function (string $label, ?array $list = null) use ($fields): ?array {
        foreach ($list ?? $fields as $f) { if (lio_fold((string) ($f['label'] ?? '')) === lio_fold($label)) { return $f; } }
        foreach ($list ?? $fields as $f) { if (str_starts_with(lio_fold((string) ($f['label'] ?? '')), lio_fold($label))) { return $f; } }
        return null;
    };
    $get = static function (array $data, string $label, ?array $list = null) use ($key) { $f = $key($label, $list); return $f ? ($data[$f['key'] ?? ''] ?? null) : null; };
    $s = $pdo->prepare('SELECT id, data_json, status FROM custom_list_records WHERE list_id=? ORDER BY position, id'); $s->execute([$lid]);
    $recs = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $made = []; $already = 0; $noPerson = 0;
    $pdo->beginTransaction();
    try {
        foreach ($recs as $rec) {
            $src = $lid . ':' . (int) $rec['id'];
            $old = lio_find($pdo, 'listrec', $src, $kind);
            if ($old && lio_title($pdo, $kind, (int) $old['dst_id']) !== null) { $already++; continue; }
            $data = json_decode((string) $rec['data_json'], true) ?: [];
            if ($kind === 'field_trip') {
                $title = lio_val($get($data, 'Nom')) ?: 'Circuit';
                $people = array_map(static fn($p) => ['id' => (int) (is_array($p) ? ($p['id'] ?? 0) : $p), 'mode' => 'person'], is_array($get($data, 'Ancêtres ou personnes')) ? $get($data, 'Ancêtres ou personnes') : []);
                $notes = lio_val($get($data, 'Notes'));
                $id = (int) save_field_trip($pdo, ['title' => $title, 'status' => $rec['status'] === 'done' ? 'done' : 'todo', 'date_start' => lio_val($get($data, 'Du')), 'date_end' => lio_val($get($data, 'Au')),
                    'start_place' => lio_val($get($data, 'Point de départ')), 'people' => $people, 'notes' => $notes])['id'];
                $stepsF = $key('Étapes'); $sub = is_array($stepsF['fields'] ?? null) ? $stepsF['fields'] : [];
                foreach (is_array($stepsF ? ($data[$stepsF['key']] ?? null) : null) ? $data[$stepsF['key']] : [] as $st) {
                    if (!is_array($st)) { continue; }
                    $bits = array_filter([lio_val($get($st, 'Arrivée', $sub)) !== '' ? 'Arrivée : ' . lio_val($get($st, 'Arrivée', $sub)) : '', lio_val($get($st, 'Transport', $sub)),
                        lio_val($get($st, 'Ce que je cherche', $sub)), lio_val($get($st, 'Compte rendu', $sub))]);
                    save_field_trip_stop($pdo, ['trip_id' => $id, 'day' => max(1, (int) lio_val($get($st, 'Jour', $sub))), 'title' => lio_val($get($st, 'Titre', $sub)) ?: 'Étape',
                        'place_text' => lio_val($get($st, 'Lieu', $sub)), 'notes' => implode("\n", $bits), 'done' => !empty($st['done'])]);
                }
            } elseif ($kind === 'investigation') {
                $pid = (int) lio_val($get($data, 'Personne concernée'));
                if (!$pid || lio_person_name($pdo, $pid) === '') { $noPerson++; continue; }
                $q = lio_val($get($data, 'Question')) ?: 'Projet de recherche';
                $known = trim(implode("\n\n", array_filter([lio_val($get($data, 'Ce que j’ai trouvé')) ?: lio_val($get($data, "Ce que j'ai trouvé")), lio_val($get($data, 'Conclusion')) !== '' ? 'Conclusion : ' . lio_val($get($data, 'Conclusion')) : ''])));
                $id = (int) save_investigation($pdo, ['person_id' => $pid, 'title' => mb_substr($q, 0, 200), 'question' => $q, 'known_facts' => $known, 'status' => $rec['status'] === 'done' ? 'closed' : 'open'])['id'];
                $stepsF = $key('Pistes à suivre'); $sub = is_array($stepsF['fields'] ?? null) ? $stepsF['fields'] : [];
                foreach (is_array($stepsF ? ($data[$stepsF['key']] ?? null) : null) ? $data[$stepsF['key']] : [] as $st) {
                    if (!is_array($st)) { continue; }
                    $t = lio_val($get($st, 'Piste', $sub)); if ($t === '') { continue; }
                    $res = lio_val($get($st, 'Résultat', $sub));
                    $status = $res === 'Trouvé' ? 'explored' : ($res === 'Rien trouvé' ? 'closed' : (!empty($st['done']) ? 'explored' : 'to_explore'));
                    add_investigation_item($pdo, ['investigation_id' => $id, 'kind' => 'lead', 'title' => $t, 'status' => $status,
                        'notes' => implode("\n", array_filter([lio_val($get($st, 'Où chercher', $sub)) !== '' ? 'Où chercher : ' . lio_val($get($st, 'Où chercher', $sub)) : '', $res !== '' ? 'Résultat : ' . $res : '']))]);
                }
            } else { // archive_visit
                $obj = lio_val($get($data, 'Objet'));
                $center = lio_val($get($data, 'Lieu')) ?: ($obj ?: 'Rendez-vous');
                $stepsF = $key('À emporter'); $things = [];
                foreach (is_array($stepsF ? ($data[$stepsF['key']] ?? null) : null) ? $data[$stepsF['key']] : [] as $st) { if (is_array($st)) { $v = implode(', ', array_filter(array_map('lio_val', array_diff_key($st, ['done' => 1])))); if ($v !== '') { $things[] = '- ' . $v; } } }
                $notes = implode("\n", array_filter([lio_val($get($data, 'Heure')) !== '' ? 'Heure : ' . lio_val($get($data, 'Heure')) : '', lio_val($get($data, 'Contact')) !== '' ? 'Contact : ' . lio_val($get($data, 'Contact')) : '',
                    lio_val($get($data, 'Téléphone')) !== '' ? 'Téléphone : ' . lio_val($get($data, 'Téléphone')) : '', $things ? "À emporter :\n" . implode("\n", $things) : '', lio_val($get($data, 'Compte rendu'))]));
                $date = lio_val($get($data, 'Date'));
                $id = (int) save_archive_visit_plan($pdo, ['title' => $obj ?: 'Visite — ' . $center, 'visit_date' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) ? $date : '', 'archive_center' => $center, 'notes' => $notes])['id'];
            }
            $made[] = lio_put($pdo, 'listrec', $src, $kind, $id, ['made' => 1, 'list_id' => $lid]);
        }
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['kind' => $kind, 'link_ids' => $made, 'count' => count($made), 'already' => $already, 'no_person' => $noPerson];
}

/* ═════════════ 👤 nom tapé en texte libre → « C'est peut-être … ? » ═════════════ */

/** GET lio_name {q} : la fiche (ou les deux ou trois) qui porte exactement ce nom ; ou le choix déjà fait pour ce nom */
function lio_name(PDO $pdo, array $q): array
{
    $raw = mb_substr(trim((string) ($q['q'] ?? '')), 0, 120);
    $f = lio_fold($raw);
    $words = $f === '' ? [] : explode(' ', $f);
    if (count($words) < 2) { return ['people' => []]; }
    $hid = lio_hidden_people($pdo);
    if ($l = lio_find($pdo, 'name', $f, 'person')) {
        if ((int) $l['dst_id'] === 0) { return ['free' => true, 'people' => []]; }
        if (!isset($hid[(int) $l['dst_id']]) && ($n = lio_person_name($pdo, (int) $l['dst_id'])) !== '') { return ['chosen' => ['id' => (int) $l['dst_id'], 'name' => $n], 'people' => []]; }
    }
    $s = $pdo->prepare("SELECT id, first_name, last_name FROM persons WHERE COALESCE(kind,'human')<>'animal' AND (last_name LIKE ? COLLATE NOCASE OR last_name LIKE ? COLLATE NOCASE) LIMIT 400");
    $s->execute(['%' . end($words) . '%', '%' . $words[0] . '%']);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = [];
    foreach ($rows as $r) {
        $id = (int) $r['id'];
        if (isset($hid[$id])) { continue; }
        $fn = lio_fold((string) $r['first_name']); $ln = lio_fold((string) $r['last_name']);
        if ($fn === '' || $ln === '') { continue; }
        $first1 = explode(' ', $fn)[0];
        $ok = in_array($f, [$fn . ' ' . $ln, $ln . ' ' . $fn, $first1 . ' ' . $ln, $ln . ' ' . $first1], true);
        if (!$ok) { continue; }
        $out[$id] = ['id' => $id, 'name' => lio_person_name($pdo, $id)];
        if (count($out) >= 3) { break; }
    }
    if ($out && function_exists('picker_person_items')) {
        $b = $pdo->query("SELECT p.id, (SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','BAPM','CHR') AND e.year IS NOT NULL ORDER BY e.year LIMIT 1) AS b,
            (SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI') AND e.year IS NOT NULL ORDER BY e.year LIMIT 1) AS d FROM persons p WHERE p.id IN (" . implode(',', array_keys($out)) . ')');
        foreach ($b->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(int) $r['id']]['dates'] = trim(($r['b'] ?? '') . ' – ' . ($r['d'] ?? ''), ' –'); }
    }
    return ['people' => array_values($out)];
}

/** POST lio_name_choice {name, person_id (0 = c'est du texte libre), reset} */
function lio_name_choice(PDO $pdo, array $d): array
{
    $f = lio_fold(mb_substr(trim((string) ($d['name'] ?? '')), 0, 120));
    if ($f === '') { throw new LcndaBadInput('Nom manquant.'); }
    if (!empty($d['reset'])) { $pdo->prepare("DELETE FROM tool_links WHERE src_kind='name' AND src_key=?")->execute([$f]); return ['ok' => true]; }
    $pid = safe_int($d['person_id'] ?? 0);
    if ($pid && lio_person_name($pdo, $pid) === '') { throw new LcndaBadInput('Fiche introuvable.'); }
    $lid = lio_put($pdo, 'name', $f, 'person', $pid, ['choice' => $pid ? 'person' : 'free']);
    return ['ok' => true, 'link_id' => $lid, 'person' => $pid ? ['id' => $pid, 'name' => lio_person_name($pdo, $pid)] : null];
}

/* ═════════════ aiguillage ═════════════ */

function lio_dispatch(PDO $pdo, string $action, bool $isWrite, array $d): never
{
    try {
        if (!$isWrite) {
            json_response(match ($action) {
                'lio_links' => lio_links($pdo, $_GET),
                'lio_succ' => lio_succ($pdo, $_GET),
                'lio_atelier' => lio_atelier($pdo, $_GET),
                'lio_hypo' => lio_hypo($pdo, $_GET),
                'lio_hypo_also' => lio_hypo_also($pdo, $_GET),
                'lio_from_proof' => lio_from_proof($pdo, $_GET),
                'lio_list_info' => lio_list_info($pdo, $_GET),
                'lio_name' => lio_name($pdo, $_GET),
                default => ['error' => 'Action inconnue'],
            });
        }
        if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) {
            json_response(['error' => 'Mode consultation : rien ne peut être modifié.', 'kiosk' => true], 423);
        }
        lio_ensure($pdo);
        json_response(match ($action) {
            'lio_note_to' => lio_note_to($pdo, $d),
            'lio_undo' => lio_undo($pdo, $d),
            'lio_auto_keep' => lio_auto_keep($pdo, $d),
            'lio_budget_add' => lio_budget_add($pdo, $d),
            'lio_atelier_choice' => lio_atelier_choice($pdo, $d),
            'lio_hypo_proof' => lio_hypo_proof($pdo, $d),
            'lio_list_copy' => lio_list_copy($pdo, $d),
            'lio_name_choice' => lio_name_choice($pdo, $d),
            default => ['error' => 'Action inconnue'],
        });
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 422);
    }
}
