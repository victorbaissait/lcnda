<?php
declare(strict_types=1);

/**
 * LCNDA — 👁 L'historique des fiches ouvertes (pour 🔎 Tout chercher : avec:jamais-ouvert, avec:déjà-ouvert, ouvert:7j|mois|année|AAAA,
 * avec:jamais-regardé ; lib/tout_chercher_c2.php et _c3.php).
 *  · Une ligne par personne : person_views(person_id, first_at, last_at, n, years) ; les dates en UTC (« AAAA-MM-JJ HH:MM:SS ») ;
 *    years : les années où la fiche a été ouverte (« ,2026,2027, »). Le début de l'historique : person_views_meta (k='since').
 *    Tables créées par person_views_ensure (pas de migration numérotée), à la première fiche ouverte.
 *  · Noté par la page (app-tout-chercher-vues.js : LCNDA_EXT.fichesOuvertes.seen), seulement quand la fiche est vraiment montrée
 *    à son propriétaire (app.js : rememberDashboardPerson, module Personnes) : jamais une liste de résultats, une recherche, un export,
 *    une fiche demandée d'avance. En consultation (kiosque) et pour un appareil invité : rien n'est noté (refusé ici aussi).
 *  · Au premier enregistrement, les 30 dernières fiches « vues récemment » de ce navigateur (genealogie-dashboard-recent-people)
 *    sont reprises, avec leur date.
 *  · 🧹 Effacer : les lignes vont dans person_views_undo (↶ Annuler les remet, fusionnées avec ce qui a été ouvert entre-temps) ;
 *    l'historique recommence ce jour-là.
 * API (api.php, une ligne) : GET fiches_ouvertes_info · POST fiches_ouvertes_vue {id, seed?}, fiches_ouvertes_effacer, fiches_ouvertes_remettre.
 * Pas de déclencheur data_gen : ouvrir une fiche ne refait aucun calcul gardé. Essai : tests/test-tout-chercher-vues-histoire.js
 */

function fo_has(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    return (bool) $s->fetchColumn();
}

function fo_now(): string { return gmdate('Y-m-d H:i:s'); }

/** les tables de l'historique (créées une fois ; le début de l'historique : maintenant) */
function person_views_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (isset($done[$k])) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS person_views (person_id INTEGER PRIMARY KEY, first_at TEXT NOT NULL, last_at TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, years TEXT NOT NULL DEFAULT '') WITHOUT ROWID");
    $pdo->exec("CREATE TABLE IF NOT EXISTS person_views_undo (person_id INTEGER PRIMARY KEY, first_at TEXT NOT NULL, last_at TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, years TEXT NOT NULL DEFAULT '') WITHOUT ROWID");
    $pdo->exec('CREATE TABLE IF NOT EXISTS person_views_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID');
    $pdo->prepare("INSERT OR IGNORE INTO person_views_meta(k, v) VALUES('since', ?)")->execute([fo_now()]);
    $done[$k] = true;
}

function fo_meta(PDO $pdo, string $k): ?string
{
    if (!fo_has($pdo, 'person_views_meta')) { return null; }
    $s = $pdo->prepare('SELECT v FROM person_views_meta WHERE k=?'); $s->execute([$k]);
    $v = $s->fetchColumn();
    return $v === false ? null : (string) $v;
}

function fo_set_meta(PDO $pdo, string $k, ?string $v): void
{
    if ($v === null) { $pdo->prepare('DELETE FROM person_views_meta WHERE k=?')->execute([$k]); return; }
    $pdo->prepare('INSERT INTO person_views_meta(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v')->execute([$k, $v]);
}

/** une date venue de la page (ISO) → « AAAA-MM-JJ HH:MM:SS » UTC ; null : illisible ou dans le futur */
function fo_date(mixed $s): ?string
{
    if (!is_string($s) || strlen($s) > 40) { return null; }
    $t = strtotime($s);
    if ($t === false || $t > time() + 60 || $t < 946684800) { return null; }
    return gmdate('Y-m-d H:i:s', $t);
}

/** une ouverture (ou une reprise d'une ouverture plus ancienne : $at) */
function fo_record(PDO $pdo, int $id, string $at, bool $onlyNew = false): void
{
    $y = ',' . substr($at, 0, 4) . ',';
    if ($onlyNew) {
        $pdo->prepare('INSERT OR IGNORE INTO person_views(person_id, first_at, last_at, n, years) VALUES(?, ?, ?, 1, ?)')->execute([$id, $at, $at, $y]);
        return;
    }
    $pdo->prepare('INSERT INTO person_views(person_id, first_at, last_at, n, years) VALUES(?, ?, ?, 1, ?)
        ON CONFLICT(person_id) DO UPDATE SET last_at=max(last_at, excluded.last_at), first_at=min(first_at, excluded.first_at), n=n+1,
        years=CASE WHEN instr(years, excluded.years)>0 THEN years WHEN years=\'\' THEN excluded.years ELSE years || substr(excluded.years, 2) END')
        ->execute([$id, $at, $at, $y]);
}

/** ce que la page sait de l'historique */
function fo_info(PDO $pdo): array
{
    $on = fo_has($pdo, 'person_views');
    return ['since' => $on ? fo_meta($pdo, 'since') : null, 'n' => $on ? (int) $pdo->query('SELECT count(*) FROM person_views WHERE person_id IN (SELECT id FROM persons)')->fetchColumn() : 0,
        'seeded' => $on && fo_meta($pdo, 'seeded') !== null, 'undo' => $on && fo_meta($pdo, 'undo_since') !== null, 'kiosk' => function_exists('kiosk_state') && !empty(kiosk_state()['on'])];
}

/** POST fiches_ouvertes_vue {id, seed: [{id, at}]} */
function fo_seen(PDO $pdo, array $d): array
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { return ['ok' => false, 'kiosk' => true]; } // consultation, appareil invité : rien n'est noté
    $id = (int) ($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $s->execute([$id]);
    $la = (bool) $s->fetchColumn(); $s->closeCursor(); // une lecture restée ouverte ferait échouer l'écriture qui suit si une autre demande vient d'enregistrer
    if ($id <= 0 || !$la) { return ['ok' => false]; }
    person_views_ensure($pdo);
    $pdo->beginTransaction();
    try {
        if (is_array($d['seed'] ?? null) && fo_meta($pdo, 'seeded') === null) {
            $ok = $pdo->prepare('SELECT 1 FROM persons WHERE id=?');
            foreach (array_slice($d['seed'], 0, 60) as $x) {
                $sid = (int) (is_array($x) ? ($x['id'] ?? 0) : 0); $at = is_array($x) ? fo_date($x['at'] ?? null) : null;
                if ($sid <= 0 || $at === null) { continue; }
                $ok->execute([$sid]); if (!$ok->fetchColumn()) { continue; }
                fo_record($pdo, $sid, $at, true);
            }
            fo_set_meta($pdo, 'seeded', fo_now());
        }
        fo_record($pdo, $id, fo_now());
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['ok' => true, 'since' => fo_meta($pdo, 'since')];
}

/** POST fiches_ouvertes_effacer : tout l'historique de côté (↶ Annuler) ; il recommence maintenant */
function fo_clear(PDO $pdo): array
{
    person_views_ensure($pdo);
    $pdo->beginTransaction();
    try {
        $n = (int) $pdo->query('SELECT count(*) FROM person_views')->fetchColumn();
        $pdo->exec('DELETE FROM person_views_undo');
        $pdo->exec('INSERT INTO person_views_undo SELECT person_id, first_at, last_at, n, years FROM person_views');
        $pdo->exec('DELETE FROM person_views');
        fo_set_meta($pdo, 'undo_since', fo_meta($pdo, 'since') ?? fo_now());
        fo_set_meta($pdo, 'since', fo_now());
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['ok' => true, 'n' => $n] + fo_info($pdo);
}

/** POST fiches_ouvertes_remettre : ↶ l'historique effacé revient (avec ce qui a été ouvert depuis) */
function fo_restore(PDO $pdo): array
{
    person_views_ensure($pdo);
    $since = fo_meta($pdo, 'undo_since');
    if ($since === null) { return ['ok' => false] + fo_info($pdo); }
    $pdo->beginTransaction();
    try {
        $now = [];
        foreach ($pdo->query('SELECT person_id, years FROM person_views') as $r) { $now[(int) $r['person_id']] = (string) $r['years']; }
        $up = $pdo->prepare('UPDATE person_views SET first_at=min(first_at, ?), last_at=max(last_at, ?), n=n+?, years=? WHERE person_id=?');
        $ins = $pdo->prepare('INSERT INTO person_views(person_id, first_at, last_at, n, years) VALUES(?, ?, ?, ?, ?)');
        foreach ($pdo->query('SELECT * FROM person_views_undo')->fetchAll() as $r) {
            $id = (int) $r['person_id'];
            if (isset($now[$id])) {
                $ys = array_unique(array_filter(array_merge(explode(',', $now[$id]), explode(',', (string) $r['years'])))); sort($ys);
                $up->execute([$r['first_at'], $r['last_at'], (int) $r['n'], $ys ? ',' . implode(',', $ys) . ',' : '', $id]);
            } else { $ins->execute([$id, $r['first_at'], $r['last_at'], (int) $r['n'], (string) $r['years']]); }
        }
        $pdo->exec('DELETE FROM person_views_undo');
        fo_set_meta($pdo, 'since', $since); fo_set_meta($pdo, 'undo_since', null);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['ok' => true] + fo_info($pdo);
}

/** api.php : une ligne pour toutes les actions fiches_ouvertes_* (répond toujours) */
function fo_api(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        $r = match (true) {
            !$isWrite && $action === 'fiches_ouvertes_info' => fo_info($pdo),
            $isWrite && $action === 'fiches_ouvertes_vue' => fo_seen($pdo, $payload),
            $isWrite && $action === 'fiches_ouvertes_effacer' => fo_clear($pdo),
            $isWrite && $action === 'fiches_ouvertes_remettre' => fo_restore($pdo),
            default => null,
        };
    } catch (Throwable $e) { json_response(['error' => $e->getMessage()], 500); }
    if ($r === null) { json_response(['error' => 'Action inconnue.'], 404); }
    json_response($r);
}

/* ═════ pour 🔎 Tout chercher : le SQL des critères (sur la sorte « personne », alias p) ═════ */

/** jamais ouverte / déjà ouverte / ouverte ces 7 jours, 30 jours, 12 mois, ou une année */
function fo_sql(PDO $pdo, string $what, string $v = ''): string
{
    $have = fo_has($pdo, 'person_views');
    return match ($what) {
        'never' => $have ? 'p.id NOT IN (SELECT person_id FROM person_views)' : '1',
        'ever' => $have ? 'p.id IN (SELECT person_id FROM person_views)' : '0',
        'when' => !$have ? '0' : (preg_match('/^\d{4}$/', $v) ? "p.id IN (SELECT person_id FROM person_views WHERE instr(years, ',$v,')>0)"
            : 'p.id IN (SELECT person_id FROM person_views WHERE last_at >= datetime(\'now\', \'' . ['7j' => '-7 days', 'mois' => '-30 days', 'annee' => '-365 days'][$v] . '\'))'),
        default => '0',
    };
}
