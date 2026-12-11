<?php
declare(strict_types=1);

/**
 * ✨ Trésors — lot 28 (groupe B, « raconter » ; écran : assets/js/heritage-tresors-lot28b.js) : ce que ces trésors lisent en plus
 * dans la base. Lecture seule, rien ne part sur Internet.
 *
 *   GET api.php?action=tresor28b&what=inventories → {rows: [{id, person_id, date_text, year, notary, place_text, currency, total, debts,
 *       net, items: [{room, category, description, quantity, value, value_text}]}]} (📜 l'inventaire après décès illustré : les
 *       inventaires transcrits dans Listes → Inventaires après décès ; jamais celui d'une fiche vivante, confidentielle ou cachée au partage)
 *   GET what=votes → {rows: [{p, y, what}]} (🥇 le livre des « premières » : le premier vote noté de chaque fiche, d'après les cartes
 *       d'électeur et les votes de la fiche ; mêmes règles)
 */

require_once __DIR__ . '/tresors.php';

/** les fiches qu'on ne montre jamais ici [id => true] : vivantes, confidentielles, cachées au partage (et en consultation) */
function t28b_hidden(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    $memo = tresor_hidden_people($pdo);
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    foreach ($pdo->query("SELECT id FROM persons WHERE COALESCE(living_status,'')='living'" . ($hasPriv ? ' OR COALESCE(is_private,0)=1' : '')) as $r) { $memo[(int) $r['id']] = true; }
    try { foreach (tresor_share_hidden_all($pdo) as $h => $_) { $memo[(int) $h] = true; } }
    catch (Throwable $e) { foreach ($pdo->query('SELECT id FROM persons') as $r) { $memo[(int) $r['id']] = true; } } // dans le doute, personne
    return $memo;
}

function t28b_table(PDO $pdo, string $t): bool
{
    return (bool) $pdo->query('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=' . $pdo->quote($t))->fetchColumn();
}

/** 📜 les inventaires après décès transcrits, objet par objet */
function t28b_inventories(PDO $pdo): array
{
    if (!t28b_table($pdo, 'probate_inventories') || !function_exists('probate_inventories_data')) { return ['rows' => []]; }
    $hid = t28b_hidden($pdo); $out = [];
    foreach (probate_inventories_data($pdo) as $r) {
        if (isset($hid[(int) $r['person_id']])) { continue; }
        $items = array_map(static fn($it) => ['room' => mb_substr((string) $it['room'], 0, 80), 'category' => (string) $it['category'], 'description' => mb_substr((string) $it['description'], 0, 300),
            'quantity' => mb_substr((string) $it['quantity'], 0, 40), 'value' => $it['value'] !== null ? (float) $it['value'] : null, 'value_text' => mb_substr((string) $it['value_text'], 0, 60)], $r['items'] ?? []);
        $out[] = ['id' => (int) $r['id'], 'person_id' => (int) $r['person_id'], 'date_text' => mb_substr((string) $r['date_text'], 0, 60), 'year' => $r['year'] !== null ? (int) $r['year'] : null,
            'notary' => mb_substr((string) $r['notary'], 0, 120), 'place_text' => mb_substr((string) $r['place_text'], 0, 120), 'currency' => (string) $r['currency'],
            'total' => (float) $r['total'], 'debts' => (float) $r['debts'], 'net' => (float) $r['net'], 'items' => array_slice($items, 0, 400)];
    }
    return ['rows' => $out];
}

/** 🗳 le premier vote noté de chaque fiche (votes datés, sinon carte d'électeur) */
function t28b_votes(PDO $pdo): array
{
    $hid = t28b_hidden($pdo); $best = [];
    $put = static function (int $p, int $y, string $what) use (&$best, $hid): void { if ($p <= 0 || $y < 1700 || isset($hid[$p])) { return; } if (!isset($best[$p]) || $y < $best[$p]['y']) { $best[$p] = ['p' => $p, 'y' => $y, 'what' => mb_substr($what, 0, 120)]; } };
    if (t28b_table($pdo, 'voter_votes')) {
        $labels = defined('VOTE_ELECTIONS') ? VOTE_ELECTIONS : [];
        foreach ($pdo->query('SELECT person_id, year, date_text, election FROM voter_votes') as $r) {
            $y = $r['year'] !== null ? (int) $r['year'] : (preg_match('/\b(1[6-9]\d\d|20\d\d)\b/', (string) $r['date_text'], $m) ? (int) $m[1] : 0);
            $put((int) $r['person_id'], $y, (string) ($labels[$r['election']] ?? ($r['election'] ?: 'Vote')));
        }
    }
    if (t28b_table($pdo, 'voter_cards')) {
        foreach ($pdo->query('SELECT person_id, issued, valid_from, commune FROM voter_cards') as $r) {
            if (preg_match('/\b(1[6-9]\d\d|20\d\d)\b/', (string) $r['valid_from'] . ' ' . (string) $r['issued'], $m)) { $put((int) $r['person_id'], (int) $m[1], 'Carte d’électeur' . ($r['commune'] !== '' ? ' (' . $r['commune'] . ')' : '')); }
        }
    }
    return ['rows' => array_values($best)];
}

function tresor28b_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor28b') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'inventories' => t28b_inventories($pdo), 'votes' => t28b_votes($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
