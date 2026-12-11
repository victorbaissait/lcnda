<?php
declare(strict_types=1);

/**
 * ✨ Trésors — lot 27 (écran : assets/js/heritage-tresors-lot27.js, -lot27b.js) : le peu que les trésors lisent en plus, en
 * lecture seule ; rien ne part sur Internet.
 *
 *   GET api.php?action=tresor27&what=anecdotes → {rows: [{id, text}]} (🍽 les marque-places « Tu es assis à la place de… » :
 *       une anecdote vraie, le début de la première note écrite sur la fiche, coupé proprement à 220 caractères)
 *
 * Jamais une personne vivante ni une fiche confidentielle (ce qui s'imprime), ni, en consultation ou pour un invité du réseau
 * local, une personne cachée (tresor_hidden_people) ; aucune écriture ici.
 */

require_once __DIR__ . '/tresors.php';

/** le début d'une note : sans balises, sur une ligne, une ou deux phrases entières (au plus $max caractères) */
function t27_excerpt(string $txt, int $max = 220): string
{
    $t = trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />', '</p>'], ' ', $txt)), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? '');
    if ($t === '' || mb_strlen($t) <= $max) { return $t; }
    $cut = mb_substr($t, 0, $max);
    $end = max((int) mb_strrpos($cut, '. '), (int) mb_strrpos($cut, '! '), (int) mb_strrpos($cut, '? '));
    if ($end >= 60) { return mb_substr($cut, 0, $end + 1); }
    $sp = (int) mb_strrpos($cut, ' ');
    return rtrim(mb_substr($cut, 0, $sp > 40 ? $sp : $max), ' ,;:') . '…';
}

/** 🍽 une anecdote par personne disparue et non confidentielle : la première note de sa fiche */
function t27_anecdotes(PDO $pdo): array
{
    $hid = tresor_hidden_people($pdo);
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    $ok = [];
    foreach ($pdo->query("SELECT id FROM persons WHERE COALESCE(living_status,'')<>'living'" . ($hasPriv ? ' AND COALESCE(is_private,0)=0' : '')) as $r) {
        if (!isset($hid[(int) $r['id']])) { $ok[(int) $r['id']] = true; }
    }
    $rows = []; $seen = [];
    foreach ($pdo->query("SELECT entity_id, title, body FROM notes WHERE entity_type='person' ORDER BY id LIMIT 30000") as $n) {
        $id = (int) $n['entity_id'];
        if (!isset($ok[$id]) || isset($seen[$id])) { continue; }
        $text = t27_excerpt((string) $n['body']) ?: t27_excerpt((string) $n['title']);
        if (mb_strlen($text) < 12) { continue; }
        $seen[$id] = true;
        $rows[] = ['id' => $id, 'text' => $text];
        if (count($rows) >= 3000) { break; }
    }
    return ['rows' => $rows];
}

function tresor27_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor27') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'anecdotes' => t27_anecdotes($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
