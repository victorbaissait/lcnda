<?php
declare(strict_types=1);

/**
 * ⚖️ Le bloc partagé « Dossier de succession » (enquêtes et fiches) : assets/js/heritage-blocs-succ.js.
 * Un dossier en résumé : le défunt, les héritiers et leur état, l'avancement (%), la prochaine échéance, l'actif net.
 * Appelé par lib/enquetes_plus.php (sortes SD_E / SD_F, sd_one, sd_kiosk, sd_get : op « kssucc » et « kssucclist »).
 * En consultation (kiosque, appareil invité du réseau local) : le serveur ne rend que le n° du dossier, l'avancement et la date
 * de la prochaine échéance ; le défunt passe par enqb_mini (fiche confidentielle masquée) ; ni héritier, ni état, ni montant.
 * Rien de neuf dans la base : le bloc ne garde que le n° du dossier choisi. Essai : tests/test-successoral-plus4.js.
 */

function sd_need(): void
{
    if (!function_exists('succ_p2_has')) { require_once __DIR__ . '/successoral.php'; }
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
}
const SD_E = ['succdos'];
const SD_F = ['succdos'];
function sd_one(?PDO $pdo, array $c, array &$out): void
{
    $base = array_intersect_key($out, array_flip(['id', 'kind', 'title', 'icon', 'color', 'fold']));
    $out = $base + ['cid' => max(0, (int) ($c['cid'] ?? 0)), 'cn' => enqp_str($c['cn'] ?? '', 60)];
}
/** en consultation : la config ne garde que le n° du dossier (le titre peut porter un nom) */
function sd_kiosk(array $c): array
{
    if (($c['kind'] ?? '') !== 'succdos') { return $c; }
    $c['cn'] = preg_replace('/[^0-9A-Za-z\/._-]/', '', (string) ($c['cn'] ?? ''));
    return $c;
}
const SD_PROGRESS = ['ouvert' => 10, 'recherche' => 35, 'trouves' => 60, 'remis' => 85, 'clos' => 100, 'archive' => 100];
function sd_summary(PDO $pdo, int $cid): array
{
    sd_need();
    if (!succ_p2_has($pdo, 'succ_cases')) { return ['none' => 1]; }
    $s = $pdo->prepare('SELECT * FROM succ_cases WHERE id=? AND deleted_at IS NULL'); $s->execute([$cid]); $c = $s->fetch(PDO::FETCH_ASSOC);
    if (!$c) { return ['none' => 1]; }
    $kiosk = enqb_kiosk();
    $dm = (int) $c['deceased_id'] ? enqb_mini($pdo, (int) $c['deceased_id']) : null;
    $snap = json_decode((string) $c['snapshot_json'], true) ?: [];
    $shares = is_array($snap['shares'] ?? null) ? $snap['shares'] : [];
    $prog = isset($c['progress']) && $c['progress'] !== null ? (int) $c['progress'] : (SD_PROGRESS[(string) $c['state']] ?? 0);
    $n = $pdo->prepare("SELECT due, label FROM succ_deadlines WHERE case_id=? AND deleted_at IS NULL AND done=0 ORDER BY due LIMIT 1"); $n->execute([$cid]); $next = $n->fetch(PDO::FETCH_ASSOC) ?: null;
    $out = ['id' => (int) $c['id'], 'number' => (string) $c['number'], 'state' => (string) $c['state'], 'progress' => max(0, min(100, $prog)), 'heirs_n' => count($shares),
        'deceased' => $dm ? ['id' => (int) $dm['id'], 'n' => (string) $dm['name'], 'years' => (string) $dm['years']] : null, 'death' => $kiosk && $dm && (int) $dm['id'] === 0 ? '' : (string) $c['death_date_text'],
        'next' => $next ? ['due' => (string) $next['due'], 'label' => $kiosk ? '' : (string) $next['label']] : null, 'kiosk' => $kiosk ? 1 : 0];
    if ($kiosk) { return $out; } // 🔒 ni les héritiers (vivants), ni leur état, ni un montant ; ni le titre
    $out['title'] = (string) $c['title'];
    $contacts = [];
    if (succ_p2_has($pdo, 'succ_case_persons')) { $q = $pdo->prepare("SELECT person_id, contact_state FROM succ_case_persons WHERE case_id=? AND contact_state<>''"); try { $q->execute([$cid]); foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { $contacts[(int) $r['person_id']] = (string) $r['contact_state']; } } catch (Throwable $_) {} }
    $signed = []; try { $q = $pdo->prepare("SELECT person_id, signe_le, date_envoi FROM courriers WHERE succ_case_id=?"); $q->execute([$cid]); foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { $p = (int) $r['person_id']; if ($r['signe_le'] !== '') { $signed[$p] = 'signe'; } elseif ($r['date_envoi'] !== '' && !isset($signed[$p])) { $signed[$p] = 'ecrit'; } } } catch (Throwable $_) {}
    $ov = json_decode((string) $c['overrides_json'], true) ?: [];
    $opt = [];
    if (succ_p2_has($pdo, 'succ_p4_items')) { $q = $pdo->prepare("SELECT data_json FROM succ_p4_items WHERE case_id=? AND tool='option' AND deleted_at IS NULL"); $q->execute([$cid]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $j) { $x = json_decode((string) $j, true); if (!empty($x['person_id'])) { $opt[(int) $x['person_id']] = (string) ($x['choice'] ?? ''); } } }
    $heirs = [];
    foreach (array_slice($shares, 0, 40, true) as $pid => $sh) {
        $pid = (int) $pid; $m = enqb_mini($pdo, $pid);
        $st = match (true) {
            ($ov[$pid]['status'] ?? '') === 'renonce' || ($opt[$pid] ?? '') === 'renonciation' => 'renonce',
            in_array($opt[$pid] ?? '', ['pure_simple', 'actif_net'], true) => 'accepte',
            ($signed[$pid] ?? '') === 'signe' => 'signe',
            ($contacts[$pid] ?? '') === 'introuvable' => 'introuvable',
            isset($signed[$pid]) => 'ecrit',
            default => 'a_contacter',
        };
        $heirs[] = ['id' => $m ? (int) $m['id'] : 0, 'n' => $m ? (string) $m['name'] : '?', 'share' => (string) $sh, 'status' => $st];
    }
    $out['heirs'] = $heirs;
    $out['net'] = function_exists('succ_p4_net') ? succ_p4_net($pdo, $cid) : null; // 💶 hors consultation seulement
    return $out;
}
function sd_get(PDO $pdo, string $op, array $q): ?array
{
    if (!in_array($op, ['kssucc', 'kssucclist'], true)) { return null; }
    if ($op === 'kssucclist') {
        sd_need();
        if (enqb_kiosk() || !succ_p2_has($pdo, 'succ_cases')) { return ['items' => []]; }
        return ['items' => array_map(static fn($r) => ['id' => (int) $r['id'], 'number' => (string) $r['number'], 'title' => (string) $r['title']], $pdo->query("SELECT id, number, title FROM succ_cases WHERE deleted_at IS NULL AND state<>'archive' ORDER BY updated_at DESC LIMIT 300")->fetchAll(PDO::FETCH_ASSOC))];
    }
    return sd_summary($pdo, safe_int($q['cid'] ?? 0));
}
