<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🧩 Tableaux, ajouts « plus-a » (assets/js/heritage-boards-plus-a.js ; maquette docs/design/tableaux-plus.html, cartes 1 à 3, 6 à 11, 18 à 22) :
 *  🖊 la pression du stylet gardée sur chaque trait (pw), 💬 le prénom sur un commentaire (by) — board_clean_item → bpa_clean_item ;
 *  🔎 chercher dans tout le contenu des tableaux (notes, textes, fiches posées, mots des fils, commentaires, cadres) — GET ?op=search ;
 *  ⏯ l'historique du rejeu : les changements des 90 derniers jours, regroupés par minute (board_history, créée au premier enregistrement,
 *     jamais en lecture) — save_board → bpa_history_record ; GET ?op=history ; POST op=snapshot (« 📸 Garder cet état comme instantané »).
 * En consultation (kiosque, invités du réseau) : la recherche ne montre ni les fiches des vivants ni les fiches confidentielles ; rien ne s'écrit.
 * Essai : tests/test-boards-plus-a.js
 */

const BPA_HISTORY_DAYS = 90;          // le rejeu garde les changements des 90 derniers jours (le reste est replié dans l'état de départ)
const BPA_HISTORY_MAX = 3000000;      // au-delà de ~3 Mo de changements pour un tableau, les plus anciens sont repliés aussi

/** 🖊 pression (pw : une épaisseur relative par point) et 💬 prénom d'un commentaire, gardés après le nettoyage commun */
function bpa_clean_item(array $it, array $out): array
{
    if (($it['type'] ?? '') === 'draw' && isset($it['pw']) && is_array($it['pw']) && isset($out['points'])) {
        $pw = array_map(static fn($v) => is_numeric($v) ? round(max(0.05, min(5.0, (float) $v)), 2) : 1.0, array_slice(array_values($it['pw']), 0, count($out['points'])));
        if (count($pw) > 1) { $out['pw'] = $pw; }
    }
    if (isset($out['cmt']) && is_array($it['cmt'] ?? null)) {
        $by = [];
        foreach ($it['cmt'] as $c) { if (is_array($c) && isset($c['id'], $c['by']) && is_scalar($c['by'])) { $by[(string) preg_replace('/[^a-z0-9_-]/i', '', (string) $c['id'])] = mb_substr(trim((string) preg_replace('/[\x00-\x1F<>]/u', '', (string) $c['by'])), 0, 40); } }
        foreach ($out['cmt'] as &$c) { if (($by[$c['id']] ?? '') !== '') { $c['by'] = $by[$c['id']]; } }
        unset($c);
    }
    return $out;
}

function bpa_table_exists(PDO $pdo): bool
{
    try { return (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='board_history'")->fetchColumn(); } catch (Throwable) { return false; }
}

/** les éléments d'un tableau (JSON enregistré) : id → élément */
function bpa_items_of(string $json): array
{
    $d = json_decode($json, true); $out = [];
    foreach ((is_array($d['items'] ?? null) ? $d['items'] : []) as $it) { if (is_array($it) && ($it['id'] ?? '') !== '') { $out[(string) $it['id']] = $it; } }
    return $out;
}

/**
 * ⏯ Appelé par save_board (POST) juste avant d'écrire : ce qui a changé depuis le dernier enregistrement, rangé par minute.
 * La première fois, l'état d'avant devient l'état de départ (« base »). Jamais d'erreur : le tableau s'enregistre quoi qu'il arrive.
 */
function bpa_history_record(PDO $pdo, int $boardId, string $newJson): void
{
    try {
        $s = $pdo->prepare('SELECT data_json, updated_at FROM boards WHERE id=?'); $s->execute([$boardId]); $old = $s->fetch();
        if (!$old) { return; }
        $before = bpa_items_of((string) $old['data_json']); $after = bpa_items_of($newJson);
        $add = []; $chg = []; $del = [];
        foreach ($after as $id => $it) { if (!isset($before[$id])) { $add[$id] = $it; } elseif (json_encode($before[$id]) !== json_encode($it)) { $chg[$id] = $it; } }
        foreach ($before as $id => $_) { if (!isset($after[$id])) { $del[] = (string) $id; } }
        if (!$add && !$chg && !$del) { return; }
        $pdo->exec('CREATE TABLE IF NOT EXISTS board_history (id INTEGER PRIMARY KEY AUTOINCREMENT, board_id INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT \'delta\', at TEXT NOT NULL, data TEXT NOT NULL)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_board_history_board ON board_history(board_id, id)');
        $minute = gmdate('Y-m-d H:i');
        $has = $pdo->prepare('SELECT count(*) FROM board_history WHERE board_id=?'); $has->execute([$boardId]);
        if (!(int) $has->fetchColumn()) {
            $at = preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d/', (string) $old['updated_at']) ? substr((string) $old['updated_at'], 0, 16) : $minute;
            $pdo->prepare("INSERT INTO board_history(board_id, kind, at, data) VALUES(?, 'base', ?, ?)")->execute([$boardId, $at, json_encode(['items' => array_values($before)], JSON_UNESCAPED_UNICODE)]);
        }
        $last = $pdo->prepare("SELECT id, at, data FROM board_history WHERE board_id=? AND kind='delta' ORDER BY id DESC LIMIT 1"); $last->execute([$boardId]); $row = $last->fetch();
        if ($row && $row['at'] === $minute) { // la même minute : on regroupe
            $d = json_decode((string) $row['data'], true) ?: [];
            $A = is_array($d['add'] ?? null) ? $d['add'] : []; $C = is_array($d['chg'] ?? null) ? $d['chg'] : []; $D = array_flip(is_array($d['del'] ?? null) ? $d['del'] : []);
            foreach ($add as $id => $it) { if (isset($D[$id])) { unset($D[$id]); $C[$id] = $it; } else { $A[$id] = $it; } }
            foreach ($chg as $id => $it) { if (isset($A[$id])) { $A[$id] = $it; } else { $C[$id] = $it; } }
            foreach ($del as $id) { if (isset($A[$id])) { unset($A[$id]); } else { unset($C[$id]); $D[$id] = 1; } }
            $pdo->prepare('UPDATE board_history SET data=? WHERE id=?')->execute([json_encode(['add' => (object) $A, 'chg' => (object) $C, 'del' => array_map('strval', array_keys($D))], JSON_UNESCAPED_UNICODE), (int) $row['id']]);
            return;
        }
        $pdo->prepare("INSERT INTO board_history(board_id, kind, at, data) VALUES(?, 'delta', ?, ?)")->execute([$boardId, $minute, json_encode(['add' => (object) $add, 'chg' => (object) $chg, 'del' => $del], JSON_UNESCAPED_UNICODE)]);
        bpa_history_prune($pdo, $boardId);
    } catch (Throwable $e) {
        error_log('LCNDA : historique du tableau non gardé : ' . $e->getMessage());
    }
}

/** les changements de plus de 90 jours (ou au-delà de ~3 Mo) sont repliés dans l'état de départ : le rejeu reste léger */
function bpa_history_prune(PDO $pdo, int $boardId): void
{
    $cut = gmdate('Y-m-d H:i', time() - BPA_HISTORY_DAYS * 86400);
    $q = $pdo->prepare("SELECT id, at, length(data) AS n FROM board_history WHERE board_id=? AND kind='delta' ORDER BY id"); $q->execute([$boardId]);
    $rows = $q->fetchAll(); $total = array_sum(array_map(static fn($r) => (int) $r['n'], $rows));
    $fold = [];
    foreach ($rows as $k => $r) {
        if ($k >= count($rows) - 1) { break; } // le dernier reste
        if ($r['at'] < $cut || $total > BPA_HISTORY_MAX) { $fold[] = (int) $r['id']; $total -= (int) $r['n']; } else { break; }
    }
    if (!$fold) { return; }
    $b = $pdo->prepare("SELECT id, data FROM board_history WHERE board_id=? AND kind='base' ORDER BY id LIMIT 1"); $b->execute([$boardId]); $base = $b->fetch();
    if (!$base) { return; }
    $items = [];
    foreach (json_decode((string) $base['data'], true)['items'] ?? [] as $it) { if (is_array($it) && isset($it['id'])) { $items[(string) $it['id']] = $it; } }
    $at = '';
    $in = implode(',', $fold);
    foreach ($pdo->query("SELECT at, data FROM board_history WHERE id IN ($in) ORDER BY id") as $r) {
        $d = json_decode((string) $r['data'], true) ?: [];
        foreach (array_merge((array) ($d['add'] ?? []), (array) ($d['chg'] ?? [])) as $id => $it) { $items[(string) $id] = $it; }
        foreach ((array) ($d['del'] ?? []) as $id) { unset($items[(string) $id]); }
        $at = (string) $r['at'];
    }
    $pdo->prepare('UPDATE board_history SET data=?, at=? WHERE id=?')->execute([json_encode(['items' => array_values($items)], JSON_UNESCAPED_UNICODE), $at, (int) $base['id']]);
    $pdo->exec("DELETE FROM board_history WHERE id IN ($in)");
}

/** GET (jamais d'écriture) : ?op=search&q=… ou ?op=history&id=… */
function bpa_get(PDO $pdo, array $q): array
{
    $op = (string) ($q['op'] ?? '');
    if ($op === 'search') { return bpa_search($pdo, (string) ($q['q'] ?? '')); }
    if ($op === 'history') {
        $id = safe_int($q['id'] ?? 0);
        if (!$id || !bpa_table_exists($pdo) || (function_exists('board_id_sealed') && board_id_sealed($pdo, $id))) { return ['base' => null, 'steps' => [], 'days' => BPA_HISTORY_DAYS]; }
        $s = $pdo->prepare('SELECT kind, at, data FROM board_history WHERE board_id=? ORDER BY id'); $s->execute([$id]);
        $base = null; $steps = [];
        foreach ($s->fetchAll() as $r) {
            $d = json_decode((string) $r['data'], true) ?: [];
            if ($r['kind'] === 'base') { $base = ['at' => (string) $r['at'], 'items' => array_values(array_filter(array_map(static fn($it) => is_array($it) ? board_clean_item($it) : null, (array) ($d['items'] ?? []))))]; continue; }
            $clean = static fn($list) => array_values(array_filter(array_map(static fn($it) => is_array($it) ? board_clean_item($it) : null, (array) $list)));
            $steps[] = ['at' => (string) $r['at'], 'add' => $clean($d['add'] ?? []), 'chg' => $clean($d['chg'] ?? []), 'del' => array_values(array_map('strval', (array) ($d['del'] ?? [])))];
        }
        return ['base' => $base, 'steps' => $steps, 'days' => BPA_HISTORY_DAYS];
    }
    throw new RuntimeException('Demande inconnue.');
}

/** 🔎 un mot cherché dans tout le contenu des tableaux, rangé par tableau (en consultation : ni vivants ni fiches confidentielles) */
function bpa_search(PDO $pdo, string $query): array
{
    $needle = search_fold($query);
    if (mb_strlen($needle) < 2) { return ['hits' => [], 'boards' => 0, 'total' => 0]; }
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $rows = $pdo->query('SELECT id, title, icon, parent_id, owner_type, owner_id, part, data_json FROM boards ORDER BY updated_at DESC, id DESC')->fetchAll();
    if (function_exists('enqm_sealed_ids') && ($sealed = enqm_sealed_ids($pdo))) { $rows = array_values(array_filter($rows, static fn($r) => !($r['owner_type'] === 'investigation' && isset($sealed[(int) $r['owner_id']])))); } // 🔐 enquête confidentielle (consultation) ou protégée sans son mot de passe
    $pids = [];
    foreach ($rows as $r) { if (str_contains((string) $r['data_json'], '"person_id"')) { foreach (json_decode((string) $r['data_json'], true)['items'] ?? [] as $it) { if (($it['type'] ?? '') === 'person' && (int) ($it['person_id'] ?? 0) > 0) { $pids[(int) $it['person_id']] = true; } } } }
    $people = [];
    if ($pids) {
        $in = implode(',', array_map('intval', array_keys($pids)));
        foreach ($pdo->query("SELECT id, trim(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')) AS name, living_status, COALESCE(is_private,0) AS priv FROM persons WHERE id IN ($in)") as $p) {
            $people[(int) $p['id']] = ['name' => (string) $p['name'], 'hidden' => $kiosk && ((string) $p['living_status'] === 'living' || !empty($p['priv']))];
        }
    }
    $titles = []; foreach ($rows as $r) { $titles[(int) $r['id']] = (string) $r['title']; }
    $snip = static function (string $t) use ($query): string {
        $t = trim((string) preg_replace('/\s+/u', ' ', strip_tags($t)));
        $p = mb_stripos($t, trim($query)); if ($p === false) { return mb_substr($t, 0, 110); }
        $a = max(0, $p - 40); return ($a > 0 ? '…' : '') . mb_substr($t, $a, 110) . (mb_strlen($t) > $a + 110 ? '…' : '');
    };
    $hits = []; $total = 0;
    foreach ($rows as $r) {
        $d = json_decode((string) $r['data_json'], true); $found = [];
        foreach ((is_array($d['items'] ?? null) ? $d['items'] : []) as $it) {
            if (!is_array($it) || !empty($it['hidden'])) { continue; }
            $type = (string) ($it['type'] ?? ''); $id = (string) ($it['id'] ?? ''); $cands = [];
            if ($type === 'person') {
                $p = $people[(int) ($it['person_id'] ?? 0)] ?? null; if (!$p || $p['hidden']) { continue; }
                $cands[] = ['person', trim((string) ($it['title'] ?? '')) ?: $p['name']];
            } elseif ($type === 'line') { if (($it['text'] ?? '') !== '') { $cands[] = ['fil', (string) $it['text']]; } }
            elseif ($type === 'frame') { $cands[] = ['frame', (string) ($it['title'] ?? '')]; }
            elseif (in_array($type, ['note', 'text', 'shape', 'tag'], true)) { $cands[] = [$type === 'note' ? 'note' : 'text', (string) ($it['text'] ?? '')]; }
            elseif ($type === 'checklist') { $cands[] = ['text', (string) ($it['title'] ?? '') . ' ' . implode(' · ', array_map(static fn($c) => (string) ($c['t'] ?? ''), (array) ($it['checks'] ?? [])))]; }
            elseif ($type === 'table') { $cands[] = ['text', implode(' · ', array_map(static fn($row) => implode(' ', array_map('strval', (array) $row)), (array) ($it['cells'] ?? [])))]; }
            elseif (($it['title'] ?? '') !== '') { $cands[] = ['text', (string) $it['title'] . ' ' . (string) ($it['sub'] ?? '')]; }
            if (($it['text'] ?? '') !== '' && in_array($type, ['media', 'webimage'], true)) { $cands[] = ['text', (string) $it['text']]; }
            foreach ((array) ($it['cmt'] ?? []) as $c) { if (is_array($c)) { $cands[] = ['comment', trim((string) ($c['w'] ?? '') . ' ' . (string) ($c['t'] ?? ''))]; } }
            foreach ($cands as [$kind, $txt]) {
                if ($txt === '' || !str_contains(search_fold($txt), $needle)) { continue; }
                $found[] = ['item' => $id, 'kind' => $kind, 'text' => $snip($txt)]; break;
            }
            if (count($found) >= 30) { break; }
        }
        if (!$found) { continue; }
        $total += count($found);
        $parent = $r['parent_id'] !== null ? ($titles[(int) $r['parent_id']] ?? '') : '';
        $hits[] = ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'icon' => (string) $r['icon'], 'owner_type' => (string) $r['owner_type'], 'owner_label' => board_owner_label($pdo, (string) $r['owner_type'], (int) $r['owner_id']), 'parent' => $parent, 'found' => $found];
        if (count($hits) >= 60) { break; }
    }
    return ['hits' => $hits, 'boards' => count($hits), 'total' => $total];
}

/** POST : op=snapshot — l'état montré par le rejeu gardé comme instantané (les éléments repassent au nettoyage commun) */
function bpa_post(PDO $pdo, array $data): array
{
    if ((string) ($data['op'] ?? '') !== 'snapshot') { throw new RuntimeException('Demande inconnue.'); }
    $id = safe_int($data['board_id'] ?? 0);
    $s = $pdo->prepare('SELECT data_json FROM boards WHERE id=?'); $s->execute([$id]); $cur = $s->fetchColumn();
    if ($cur === false) { throw new RuntimeException('Tableau introuvable.'); }
    $d = json_decode((string) $cur, true) ?: [];
    $items = array_values(array_filter(array_map(static fn($it) => is_array($it) ? board_clean_item($it) : null, array_slice(is_array($data['items'] ?? null) ? $data['items'] : [], 0, 3000))));
    $d['items'] = $items;
    $json = json_encode($d, JSON_UNESCAPED_UNICODE);
    if (strlen((string) $json) > 20 * 1024 * 1024) { throw new RuntimeException('Tableau trop lourd.'); }
    $label = mb_substr((string) preg_replace('/^[\x{23F1}\x{FE0F}\s]+/u', '', safe_text($data['label'] ?? '')), 0, 160) ?: 'Rejeu du ' . date_ici('d/m/Y H:i');
    $pdo->prepare('INSERT INTO board_snapshots(board_id, label, data_json, thumb, item_count) VALUES(?,?,?,?,?)')->execute([$id, $label, $json, '', count($items)]);
    return ['id' => (int) $pdo->lastInsertId(), 'label' => $label];
}
