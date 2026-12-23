<?php
declare(strict_types=1);

/**
 * 🕊 Transmettre ma généalogie et 💾 Sur une clé USB (maquette docs/design/ce-qui-manque.html, « Garder et transmettre »).
 * L'assistant (assets/js/heritage-transmettre.js) rassemble ce qui existe déjà : la sauvegarde complète, le GedZip (GEDCOM 7 +
 * médias), le livre de famille et son PDF/A (atelier de mise en page), l'inventaire des objets de famille ; il écrit lui-même
 * une page LISEZ-MOI.html et une lettre à imprimer. Ici, seulement « le plan » : qui reprendra les recherches (texte libre,
 * JAMAIS envoyé : il reste dans la base, sur cet ordinateur), ce qu'on met dans le paquet, l'idée d'un dépôt, le rappel annuel,
 * la date du dernier paquet. Table transmission_plan (une ligne), créée au premier enregistrement (POST) ; GET n'écrit jamais.
 * 💾 portable_status : l'app de bureau en mode « clé USB » (electron/portable.js pose LCNDA_PORTABLE_DIR quand un fichier
 * portable.txt ou un dossier LCNDA-donnees est à côté du programme).
 *
 *  GET  transm_plan · portable_status
 *  POST transm_save {plan} · transm_done {}
 */

const TRANSM_PARTS = ['gedzip', 'backup', 'book', 'objects', 'readme', 'letter'];
const TRANSM_ACTIONS = ['transm_plan', 'transm_save', 'transm_done', 'portable_status'];

function transm_default(): array
{
    return ['successor' => '', 'link' => '', 'contact' => '', 'parts' => ['gedzip', 'book', 'objects', 'readme', 'letter'], 'no_living' => true,
        'depot' => '', 'where' => '', 'note' => '', 'name_in_readme' => false, 'reminder' => true, 'last_made' => '', 'updated_at' => ''];
}

function transm_clean(array $p): array
{
    $t = static fn($v, int $n) => mb_substr(trim(str_replace("\0", '', is_scalar($v) ? (string) $v : '')), 0, $n);
    $parts = array_values(array_intersect(TRANSM_PARTS, array_map('strval', is_array($p['parts'] ?? null) ? $p['parts'] : [])));
    $depot = $t($p['depot'] ?? '', 40); if (!in_array($depot, ['', 'cercle', 'ad', 'famille', 'autre'], true)) { $depot = ''; }
    return ['successor' => $t($p['successor'] ?? '', 160), 'link' => $t($p['link'] ?? '', 120), 'contact' => $t($p['contact'] ?? '', 600), 'parts' => $parts,
        'no_living' => !isset($p['no_living']) || !empty($p['no_living']), 'depot' => $depot, 'where' => $t($p['where'] ?? '', 300), 'note' => $t($p['note'] ?? '', 4000),
        'name_in_readme' => !empty($p['name_in_readme']), 'reminder' => !empty($p['reminder'])];
}

function transm_plan(PDO $pdo): array
{
    $plan = transm_default();
    if (db_table_exists($pdo, 'transmission_plan')) {
        $s = $pdo->query('SELECT data_json, last_made, updated_at FROM transmission_plan WHERE id=1'); $r = $s->fetch() ?: null; $s->closeCursor();
        if ($r) { $d = json_decode((string) $r['data_json'], true); if (is_array($d)) { $plan = array_merge($plan, transm_clean($d)); } $plan['last_made'] = (string) ($r['last_made'] ?? ''); $plan['updated_at'] = (string) ($r['updated_at'] ?? ''); }
    }
    $count = static function (string $sql) use ($pdo): int { try { return (int) $pdo->query($sql)->fetchColumn(); } catch (Throwable) { return 0; } };
    $stats = ['persons' => $count('SELECT count(*) FROM persons'), 'media' => $count('SELECT count(*) FROM media'), 'objects' => db_table_exists($pdo, 'family_objects') ? $count('SELECT count(*) FROM family_objects') : 0];
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    if ($kiosk) { $plan['successor'] = $plan['link'] = $plan['contact'] = $plan['note'] = $plan['where'] = ''; } // consultation : rien de ce qui est personnel
    $due = $plan['last_made'] !== '' && strtotime($plan['last_made']) !== false && strtotime($plan['last_made']) < strtotime('-1 year');
    return ['plan' => $plan, 'stats' => $stats, 'kiosk' => $kiosk, 'due' => $due && $plan['reminder'], 'parts' => TRANSM_PARTS];
}

function transm_save(PDO $pdo, array $d): array
{
    $plan = transm_clean(is_array($d['plan'] ?? null) ? $d['plan'] : []);
    $pdo->exec("CREATE TABLE IF NOT EXISTS transmission_plan (id INTEGER PRIMARY KEY CHECK (id=1), data_json TEXT NOT NULL DEFAULT '{}', last_made TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->prepare("INSERT INTO transmission_plan(id, data_json, updated_at) VALUES(1, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET data_json=excluded.data_json, updated_at=CURRENT_TIMESTAMP")
        ->execute([json_encode($plan, JSON_UNESCAPED_UNICODE)]);
    return ['ok' => true] + transm_plan($pdo);
}

/** « ✓ J'ai rangé le paquet » : la date, pour le rappel d'un an */
function transm_done(PDO $pdo, array $d): array
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS transmission_plan (id INTEGER PRIMARY KEY CHECK (id=1), data_json TEXT NOT NULL DEFAULT '{}', last_made TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $when = isset($d['undo']) && is_string($d['undo']) && preg_match('/^(\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?)?$/', $d['undo']) ? $d['undo'] : date('Y-m-d H:i:s');
    $pdo->prepare("INSERT INTO transmission_plan(id, data_json, last_made) VALUES(1, '{}', ?) ON CONFLICT(id) DO UPDATE SET last_made=excluded.last_made")->execute([$when]);
    return ['ok' => true] + transm_plan($pdo);
}

/** 💾 l'app de bureau tourne-t-elle depuis une clé (données à côté du programme) ? */
function portable_status(): array
{
    $dir = (string) getenv('LCNDA_PORTABLE_DIR');
    $refused = (string) getenv('LCNDA_PORTABLE_REFUSED'); // dossier portable en lecture seule : repli sur l’ordinateur (electron/main.js)
    return ['portable' => $dir !== '', 'folder' => $dir !== '' ? basename($dir) : '',
        'refused' => $refused !== '' ? basename($refused) : '', 'exe' => getenv('LCNDA_PORTABLE_EXE') === '1'];
}

function transm_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite) {
            json_response(match ($action) {
                'transm_save' => transm_save($pdo, $payload),
                'transm_done' => transm_done($pdo, $payload),
                default => throw new LcndaBadInput('Action inconnue.'),
            });
        }
        json_response(match ($action) {
            'transm_plan' => transm_plan($pdo),
            'portable_status' => portable_status(),
            default => throw new LcndaBadInput('Action inconnue.'),
        });
    } catch (Throwable $e) { json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : $e->getMessage()], $e instanceof LcndaBadInput ? 422 : 500); }
}
