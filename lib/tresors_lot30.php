<?php
declare(strict_types=1);

/**
 * ✨ Trésors — lot 30 (écran : assets/js/heritage-tresors-lot30.js) : ce que gardent les trésors qui parlent des vivants
 * d'aujourd'hui — 🎟 la tombola de la cousinade (les lots, les numéros tirés), 👶 les pronostics de naissance (les bulletins),
 * 💌 la lettre de valeurs (le brouillon), 🃏 la carte à tampons des visites aux aînés (les tampons).
 * Tout reste dans la base de cet ordinateur : jamais en consultation, jamais chez un invité du réseau local, jamais sur le site de la
 * famille (rien de tout cela n'est publié). Rien ne part sur Internet.
 *
 *   GET  api.php?action=tresor30&what=doc&kind=tombola|prono|lettre|tampons → {data: {…}|null, updated_at}
 *        (en consultation : {data: null})
 *   POST action=tresor30_write {op: save, kind, data} → {ok, updated_at} ; {op: clear, kind} → {ok, undo} ; {op: restore, undo}
 *
 * Une seule table (tresor_brouillons : un document JSON par trésor, sans chiffre dans le nom pour que ↶ tresor_trash_restore la
 * reprenne ; créée à la demande, jamais en consultation).
 */

require_once __DIR__ . '/tresors.php';

const T30_KINDS = ['tombola', 'prono', 'lettre', 'tampons'];

function t30_ensure(PDO $pdo): bool
{
    static $done = null; if ($done !== null) { return $done; }
    if (tresor_kiosk()) { return $done = (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='tresor_brouillons'")->fetchColumn(); }
    $pdo->exec("CREATE TABLE IF NOT EXISTS tresor_brouillons (
        kind TEXT PRIMARY KEY,
        data_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    return $done = true;
}

function t30_kind(mixed $k): string
{
    $k = (string) $k; if (!in_array($k, T30_KINDS, true)) { throw new LcndaBadInput('Trésor inconnu.'); }
    return $k;
}

function t30_doc(PDO $pdo, string $kind): array
{
    if (tresor_kiosk() || !t30_ensure($pdo)) { return ['data' => null, 'updated_at' => '']; } // en consultation : rien de ce qu'écrit la famille d'aujourd'hui
    $st = $pdo->prepare('SELECT data_json, updated_at FROM tresor_brouillons WHERE kind=?'); $st->execute([$kind]); $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return ['data' => null, 'updated_at' => '']; }
    $d = json_decode((string) $r['data_json'], true);
    return ['data' => is_array($d) ? $d : null, 'updated_at' => (string) $r['updated_at']];
}

function t30_save(PDO $pdo, string $kind, mixed $data): array
{
    if (!is_array($data)) { throw new LcndaBadInput('Rien à garder.'); }
    t30_ensure($pdo);
    $json = json_encode(tresor_clean_data($data), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
    if (strlen($json) > 400000) { throw new LcndaBadInput('Trop long pour être gardé.'); }
    $pdo->prepare("INSERT INTO tresor_brouillons(kind, data_json, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(kind) DO UPDATE SET data_json=excluded.data_json, updated_at=CURRENT_TIMESTAMP")->execute([$kind, $json]);
    $st = $pdo->prepare('SELECT updated_at FROM tresor_brouillons WHERE kind=?'); $st->execute([$kind]);
    return ['ok' => true, 'updated_at' => (string) $st->fetchColumn()];
}

function tresor30_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor30') {
            $what = (string) ($_GET['what'] ?? '');
            if ($what === 'doc') { json_response(t30_doc($pdo, t30_kind($_GET['kind'] ?? ''))); }
            throw new LcndaBadInput('Demande inconnue.');
        }
        if ($isWrite && $action === 'tresor30_write') {
            if (tresor_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
            $op = (string) ($payload['op'] ?? '');
            if ($op === 'save') { json_response(t30_save($pdo, t30_kind($payload['kind'] ?? ''), $payload['data'] ?? null)); }
            if ($op === 'clear') {
                $kind = t30_kind($payload['kind'] ?? ''); t30_ensure($pdo);
                $undo = tresor_trash_keep($pdo, 'tresor30', [['tresor_brouillons', 'kind', $kind]]);
                $pdo->prepare('DELETE FROM tresor_brouillons WHERE kind=?')->execute([$kind]);
                json_response(['ok' => true, 'undo' => $undo]);
            }
            if ($op === 'restore') { t30_ensure($pdo); json_response(tresor_trash_restore($pdo, (string) ($payload['undo'] ?? ''))); }
            throw new LcndaBadInput('Opération inconnue.');
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
