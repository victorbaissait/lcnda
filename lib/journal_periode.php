<?php
declare(strict_types=1);

/**
 * 🗓 Ce qui a changé entre deux dates (maquette docs/design/ce-qui-manque.html, « Garder et transmettre ») : le Journal des
 * modifications (table change_log) lu « du … au … », regroupé par personne, pour la lettre aux cousins ; imprimable et
 * exportable (PDF, CSV) par la page (assets/js/heritage-journal-periode.js). Lecture seule.
 * « Sans les vivants » (coché au départ ; toujours en consultation et pour un invité) : une ligne qui touche une personne
 * vivante, probablement vivante ou confidentielle est laissée de côté, et son nom complet est retiré des phrases restantes.
 * Les lignes confidentielles (événements 🔒, éléments masqués) sont déjà retirées par change_log_hide_private (api.php).
 *
 *  GET jp_changes&from=AAAA-MM-JJ&to=AAAA-MM-JJ&no_living=1
 */

const JP_MAX_ROWS = 5000;
const JP_PERSON_KEYS = ['person_id', 'partner1_id', 'partner2_id', 'child_id', 'father_id', 'mother_id', 'spouse_id'];

/** les personnes dont parle une ligne du journal (la fiche elle-même, puis celles citées dans l'avant / après) */
function jp_persons(array $row, array $before, array $after): array
{
    $ids = [];
    if (($row['entity_type'] ?? '') === 'person' && (int) ($row['entity_id'] ?? 0) > 0) { $ids[] = (int) $row['entity_id']; }
    $walk = static function ($data) use (&$walk, &$ids): void {
        if (!is_array($data)) { return; }
        foreach ($data as $k => $v) {
            if (in_array((string) $k, JP_PERSON_KEYS, true) && (int) $v > 0) { $ids[] = (int) $v; }
            elseif (is_array($v)) { $walk($v); }
        }
    };
    $walk($after); $walk($before);
    return array_values(array_unique($ids));
}

/** [id => raison] : vivants, probablement vivants, confidentiels (la règle de l'export « Pour partager ») */
function jp_hidden(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
    if (!function_exists('df_hidden_people')) { require_once __DIR__ . '/dates_feter.php'; }
    try { $h = df_hidden_people($pdo); } catch (Throwable) { $h = []; foreach ($pdo->query('SELECT id FROM persons') as $r) { $h[(int) $r['id']] = 'failed'; } } // fail-closed
    foreach ($pdo->query("SELECT id FROM persons WHERE living_status='living' OR COALESCE(is_private,0)=1") as $r) { $h[(int) $r['id']] ??= 'living'; }
    return $memo = $h;
}

function jp_date(string $v, string $fallback): string
{
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) && checkdate((int) substr($v, 5, 2), (int) substr($v, 8, 2), (int) substr($v, 0, 4)) ? $v : $fallback;
}

function jp_changes(PDO $pdo, array $q): array
{
    $to = jp_date((string) ($q['to'] ?? ''), date('Y-m-d'));
    $from = jp_date((string) ($q['from'] ?? ''), date('Y-m-d', strtotime($to . ' -30 days')));
    if ($from > $to) { [$from, $to] = [$to, $from]; }
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $noLiving = $kiosk || (string) ($q['no_living'] ?? '1') !== '0';
    $s = $pdo->prepare("SELECT * FROM change_log WHERE date(created_at,'localtime') BETWEEN ? AND ? ORDER BY created_at, id LIMIT " . (JP_MAX_ROWS + 1));
    $s->execute([$from, $to]);
    $rows = $s->fetchAll(); $s->closeCursor();
    $truncated = count($rows) > JP_MAX_ROWS; if ($truncated) { array_pop($rows); }
    $rows = function_exists('change_log_hide_private') ? change_log_hide_private($pdo, $rows) : $rows;
    $hidden = $noLiving ? jp_hidden($pdo) : [];
    $names = []; $nameOf = static function (int $id) use ($pdo, &$names): array {
        if (!isset($names[$id])) {
            $p = $pdo->prepare('SELECT id, first_name, last_name FROM persons WHERE id=?'); $p->execute([$id]); $r = $p->fetch() ?: null; $p->closeCursor();
            $names[$id] = $r ? ['name' => trim((string) $r['first_name'] . ' ' . (string) $r['last_name']), 'first' => trim((string) $r['first_name']), 'last' => trim((string) $r['last_name'])] : ['name' => '', 'first' => '', 'last' => ''];
        }
        return $names[$id];
    };
    // les noms complets des personnes cachées : retirés des phrases (« Ajout de Pierre DURAND » → « Ajout de [nom retiré] »)
    $forbidden = [];
    if ($hidden) {
        $p = $pdo->query("SELECT id, first_name, last_name FROM persons");
        foreach ($p as $r) {
            if (!isset($hidden[(int) $r['id']])) { continue; }
            $f = trim((string) $r['first_name']); $l = trim((string) $r['last_name']); if ($f === '' || $l === '') { continue; }
            foreach ([$f . ' ' . $l, $l . ' ' . $f] as $n) { if (mb_strlen($n) >= 5) { $forbidden[] = $n; } }
        }
        $p->closeCursor();
        usort($forbidden, static fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));
    }
    $scrub = static function (string $t) use ($forbidden): string {
        foreach ($forbidden as $n) { $t = str_ireplace($n, '[' . i18n_t('nom retiré') . ']', $t); }
        return $t;
    };
    $ACT = ['create' => i18n_t('Ajout'), 'update' => i18n_t('Modification'), 'delete' => i18n_t('Suppression'), 'restore' => i18n_t('Restauration'), 'merge' => i18n_t('Fusion'), 'import' => i18n_t('Import')];
    $groups = []; $others = []; $left = 0;
    foreach ($rows as $row) {
        $before = json_decode((string) ($row['before_json'] ?? ''), true) ?: [];
        $after = json_decode((string) ($row['after_json'] ?? ''), true) ?: [];
        $pids = jp_persons($row, is_array($before) ? $before : [], is_array($after) ? $after : []);
        if (!$pids && ($row['entity_type'] ?? '') === 'note' && (int) ($row['entity_id'] ?? 0) > 0) { // une note : la fiche qui la porte
            $n = $pdo->prepare("SELECT entity_id FROM notes WHERE id=? AND entity_type='person'"); $n->execute([(int) $row['entity_id']]); $pid = (int) $n->fetchColumn(); $n->closeCursor();
            if ($pid > 0) { $pids[] = $pid; }
        }
        if ($hidden) {
            foreach ($pids as $pid) { if (isset($hidden[$pid])) { $left++; continue 2; } }
            $gone = is_array($before) ? $before : []; // une fiche supprimée depuis : ce qu'elle disait d'elle-même
            if (($row['entity_type'] ?? '') === 'person' && (($gone['living_status'] ?? '') === 'living' || !empty($gone['is_private']))) { $left++; continue; }
        }
        $label = function_exists('change_entity_label') ? change_entity_label($pdo, $row, is_array($before) ? $before : [], is_array($after) ? $after : []) : '';
        $line = ['id' => (int) $row['id'], 'when' => (string) $row['created_at'], 'action' => (string) $row['action'], 'action_label' => $ACT[(string) $row['action']] ?? (string) $row['action'],
            'summary' => $scrub((string) $row['summary']), 'label' => $scrub($label), 'type' => (string) $row['entity_type']];
        $main = $pids[0] ?? 0;
        if ($main > 0) {
            if (!isset($groups[$main])) { $n = $nameOf($main); $groups[$main] = ['person_id' => $main, 'name' => $n['name'] !== '' ? $n['name'] : i18n_t('Personne supprimée'), 'last' => $n['last'], 'rows' => []]; }
            $groups[$main]['rows'][] = $line;
        } else { $others[] = $line; }
    }
    $groups = array_values($groups);
    usort($groups, static fn($a, $b) => [mb_strtolower($a['last']), mb_strtolower($a['name'])] <=> [mb_strtolower($b['last']), mb_strtolower($b['name'])]);
    $count = array_sum(array_map(static fn($g) => count($g['rows']), $groups)) + count($others);
    return ['from' => $from, 'to' => $to, 'no_living' => $noLiving, 'kiosk' => $kiosk, 'count' => $count, 'persons' => count($groups), 'left_out' => $left, 'truncated' => $truncated,
        'groups' => $groups, 'others' => $others];
}
