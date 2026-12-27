<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✅ « Ma liste à faire » (le carré de la barre du haut, assets/js/app-carres-plus.js) écrit dans les vrais ⏰ Rappels
 * (standalone_reminders, catégorie « À faire » = clé a_faire de standalone_reminder_categories(), api.php). Maquette :
 * docs/design/harmonisation-32.html, carte 6 (A8 + C7), option A.
 *  - une tâche du carré = un rappel « À faire » ; la date est facultative (seule cette catégorie accepte un rappel sans date :
 *    il est dans la liste des Rappels, dans Tout chercher ; il entre dans le Calendrier dès qu'il a une date) ;
 *  - ajouter, cocher, retirer passent par les actions des Rappels (save_standalone_reminder, set_reminder_done,
 *    delete_standalone_reminder + « ↶ Annuler ») : rien de neuf à côté ;
 *  - les tâches déjà notées dans le carré (réglage genealogie-carres-donnees → todo) sont recopiées UNE fois
 *    (POST carre_taches_write op=migrate) : chacune garde une marque dans carre_taches_moved (créée à ce moment-là),
 *    un deuxième envoi (autre ordinateur, autre onglet) ne recopie rien ; les cochées restent cochées ; la liste du
 *    réglage n'est pas effacée (rien de perdu) ;
 *  - « 📋 Il y a aussi des tâches dans : … » : les 3 autres listes, seulement comptées (le champ ☑️ Liste de tâches des fiches,
 *    les tâches de l'Atelier, celles des cousinades) ; jamais rien d'elles n'est modifié.
 * GET carre_taches : lecture seule (aucune table créée). Consultation (kiosque, invités) : la liste se lit, rien d'autre ;
 * aucun nom de fiche ni compte des autres listes (l'Atelier et les cousinades n'y sont jamais montrés).
 */

const TCAR_CAT = 'a_faire';

function tcar_has_table(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?");
    $s->execute([$t]);
    $ok = (bool) $s->fetchColumn();
    $s->closeCursor();
    return $ok;
}

function tcar_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** GET carre_taches → {items: [{id, t, due, done, done_at}], elsewhere: [{k, id, label, n}], kiosk} */
function carre_taches_data(PDO $pdo): array
{
    $items = [];
    $s = $pdo->prepare("SELECT id, title, reminder_due_at, reminder_done, reminder_done_at FROM standalone_reminders WHERE reminder_category=?
        ORDER BY reminder_done, CASE WHEN reminder_due_at='' THEN 1 ELSE 0 END, reminder_due_at, id");
    $s->execute([TCAR_CAT]);
    $done = 0;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if ((int) $r['reminder_done'] === 1 && ++$done > 30) { continue; } // les 30 dernières faites suffisent ici (toutes restent dans les Rappels)
        $items[] = ['id' => (int) $r['id'], 't' => (string) $r['title'], 'due' => substr((string) $r['reminder_due_at'], 0, 10), 'done' => (int) $r['reminder_done'] === 1, 'done_at' => (string) $r['reminder_done_at']];
        if (count($items) >= 300) { break; }
    }
    $s->closeCursor();
    $kiosk = tcar_kiosk();
    return ['items' => $items, 'elsewhere' => $kiosk ? [] : tcar_elsewhere($pdo), 'kiosk' => $kiosk];
}

/** les tâches pas encore faites des 3 autres listes, comptées (rien n'est modifié) */
function tcar_elsewhere(PDO $pdo): array
{
    $out = [];
    // ☑️ le champ « Liste de tâches » des blocs faits soi-même, par fiche (lib/champs_plus_textes.php)
    try {
        if (tcar_has_table($pdo, 'custom_block_defs') && tcar_has_table($pdo, 'custom_block_entries')) {
            $keys = [];
            foreach ($pdo->query('SELECT id, fields_json FROM custom_block_defs WHERE deleted_at IS NULL')->fetchAll(PDO::FETCH_ASSOC) as $d) {
                foreach (json_decode((string) $d['fields_json'], true) ?: [] as $f) { if (is_array($f) && ($f['type'] ?? '') === 'tasks' && ($f['key'] ?? '') !== '') { $keys[(int) $d['id']][] = (string) $f['key']; } }
            }
            $per = [];
            if ($keys) {
                $q = $pdo->query('SELECT block_id, person_id, data_json FROM custom_block_entries WHERE block_id IN (' . implode(',', array_map('intval', array_keys($keys))) . ')');
                foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $e) {
                    $data = json_decode((string) $e['data_json'], true) ?: [];
                    foreach ($keys[(int) $e['block_id']] as $k) {
                        foreach (is_array($data[$k] ?? null) ? $data[$k] : [] as $t) {
                            $txt = is_string($t) ? $t : (is_array($t) ? (string) ($t['t'] ?? '') : '');
                            if (trim($txt) !== '' && !(is_array($t) && !empty($t['done']))) { $per[(int) $e['person_id']] = ($per[(int) $e['person_id']] ?? 0) + 1; }
                        }
                    }
                }
            }
            if ($per) {
                arsort($per);
                $ids = array_slice(array_keys($per), 0, 8);
                $names = [];
                foreach ($pdo->query('SELECT id, first_name, last_name FROM persons WHERE id IN (' . implode(',', array_map('intval', $ids)) . ')')->fetchAll(PDO::FETCH_ASSOC) as $p) {
                    $names[(int) $p['id']] = trim((string) $p['first_name'] . ' ' . (string) $p['last_name']);
                }
                foreach ($ids as $pid) { if (isset($names[$pid])) { $out[] = ['k' => 'person', 'id' => $pid, 'label' => $names[$pid], 'n' => $per[$pid]]; } }
            }
        }
    } catch (Throwable $_) {}
    // ✅ les tâches de l'Atelier (le widget « À faire avant… » les lit)
    try {
        if (tcar_has_table($pdo, 'atelier_items')) {
            $n = 0;
            foreach ($pdo->query("SELECT data_json FROM atelier_items WHERE type='task' AND trashed=0")->fetchAll(PDO::FETCH_COLUMN) as $j) { $d = json_decode((string) $j, true) ?: []; if (empty($d['done'])) { $n++; } }
            if ($n) { $out[] = ['k' => 'atelier', 'id' => 0, 'label' => '', 'n' => $n]; }
        }
    } catch (Throwable $_) {}
    // 🎉 les tâches des cousinades (qui fait quoi, lib/cousinade_v4b.php)
    try {
        if (tcar_has_table($pdo, 'cousinade_plan') && tcar_has_table($pdo, 'cousinades')) {
            $n = 0;
            foreach ($pdo->query("SELECT p.data_json FROM cousinade_plan p JOIN cousinades c ON c.id=p.cousinade_id WHERE p.kind='task' AND c.deleted_at IS NULL")->fetchAll(PDO::FETCH_COLUMN) as $j) { $d = json_decode((string) $j, true) ?: []; if (empty($d['done'])) { $n++; } }
            if ($n) { $out[] = ['k' => 'cousinade', 'id' => 0, 'label' => '', 'n' => $n]; }
        }
    } catch (Throwable $_) {}
    return $out;
}

/**
 * POST carre_taches_write {op: 'migrate', items: [{t, due, done}]} : recopie une fois les tâches du carré dans les Rappels.
 * → {moved: n (recopiées cette fois), already: n (déjà recopiées avant)}
 */
function carre_taches_write(PDO $pdo, array $d): array
{
    $op = (string) ($d['op'] ?? '');
    if ($op !== 'migrate') { throw new RuntimeException('Action inconnue.'); }
    $pdo->exec("CREATE TABLE IF NOT EXISTS carre_taches_moved (k TEXT PRIMARY KEY, reminder_id INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $list = is_array($d['items'] ?? null) ? array_slice(array_values($d['items']), 0, 100) : [];
    $moved = 0; $already = 0;
    $seen = $pdo->prepare('SELECT 1 FROM carre_taches_moved WHERE k=?');
    $pdo->beginTransaction();
    try {
        foreach ($list as $i => $x) {
            if (!is_array($x)) { continue; }
            $t = mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) (is_scalar($x['t'] ?? null) ? $x['t'] : '')) ?? ''), 0, 140);
            if ($t === '') { continue; }
            $due = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) (is_scalar($x['due'] ?? null) ? $x['due'] : '')) ? (string) $x['due'] : '';
            $done = !empty($x['done']) ? 1 : 0;
            $k = sha1($i . "\x1F" . $t . "\x1F" . $due); // la place dans la liste du carré + le texte + la date : deux fois la même tâche reste deux tâches
            $seen->execute([$k]); $was = (bool) $seen->fetchColumn(); $seen->closeCursor();
            if ($was) { $already++; continue; }
            $pdo->prepare("INSERT INTO standalone_reminders(title, notes, reminder_mode, reminder_due_at, reminder_done, reminder_done_at, reminder_category) VALUES(?,?,'on',?,?,?,?)")
                ->execute([$t, 'Venue de « ✅ Ma liste à faire ».', $due, $done, $done ? date('Y-m-d H:i:s') : '', TCAR_CAT]);
            $id = (int) $pdo->lastInsertId();
            $pdo->prepare('INSERT INTO carre_taches_moved(k, reminder_id) VALUES(?,?)')->execute([$k, $id]);
            log_change($pdo, 'standalone_reminder', $id, 'create', 'Rappel ajouté : ' . $t, null, ['id' => $id, 'title' => $t, 'reminder_due_at' => $due, 'reminder_category' => TCAR_CAT, 'reminder_done' => $done]);
            $moved++;
        }
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['moved' => $moved, 'already' => $already];
}

/**
 * ⏱ GET temps_enquetes : le temps passé sur les enquêtes (investigation_time_log, lib/enquete_blocs.php, rempli à chaque arrêt
 * du chronomètre d'une enquête ; et le chronomètre en marche, investigation_extras) aujourd'hui et sur 7 jours, par enquête.
 * Lecture seule : une table absente = rien. Consultation : rien (des titres d'enquêtes).
 * → {today: s, week: s, list: [{id, title, today, week, on}]}
 */
function temps_enquetes_data(PDO $pdo): array
{
    $out = ['today' => 0, 'week' => 0, 'list' => []];
    if (tcar_kiosk()) { return $out; }
    $t0 = (new DateTimeImmutable(date_ici('Y-m-d'), fuseau_ici()))->getTimestamp(); $w0 = strtotime('-6 days', $t0); $now = time();
    $per = [];
    $add = static function (int $id, int $from, int $sec) use (&$per, $t0, $w0, $now): void {
        if ($sec <= 0) { return; }
        $to = min($now, $from + $sec);
        $per[$id] ??= ['today' => 0, 'week' => 0, 'on' => false];
        $per[$id]['today'] += max(0, $to - max($from, $t0));
        $per[$id]['week'] += max(0, $to - max($from, $w0));
    };
    try {
        if (tcar_has_table($pdo, 'investigation_time_log')) {
            $s = $pdo->prepare('SELECT investigation_id, started, seconds FROM investigation_time_log WHERE started>=?');
            $s->execute([date('Y-m-d', strtotime('-7 days', $t0))]);
            foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $f = strtotime((string) $r['started']); if ($f) { $add((int) $r['investigation_id'], $f, (int) $r['seconds']); } }
        }
        if (tcar_has_table($pdo, 'investigation_extras')) {
            foreach ($pdo->query("SELECT investigation_id, chrono_started FROM investigation_extras WHERE chrono_started<>''")->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $f = strtotime((string) $r['chrono_started']); if (!$f) { continue; }
                $id = (int) $r['investigation_id']; $add($id, $f, $now - $f); if (isset($per[$id])) { $per[$id]['on'] = true; }
            }
        }
    } catch (Throwable $_) { return $out; }
    $per = array_filter($per, static fn($p) => $p['week'] > 0);
    if (!$per) { return $out; }
    $titles = [];
    if (tcar_has_table($pdo, 'investigations')) {
        foreach ($pdo->query('SELECT id, title FROM investigations WHERE id IN (' . implode(',', array_map('intval', array_keys($per))) . ')')->fetchAll(PDO::FETCH_ASSOC) as $r) { $titles[(int) $r['id']] = (string) $r['title']; }
    }
    foreach ($per as $id => $p) {
        $out['today'] += $p['today']; $out['week'] += $p['week'];
        $out['list'][] = ['id' => $id, 'title' => $titles[$id] ?? '', 'today' => $p['today'], 'week' => $p['week'], 'on' => $p['on']];
    }
    usort($out['list'], static fn($a, $b) => $b['today'] <=> $a['today'] ?: $b['week'] <=> $a['week']);
    return $out;
}
