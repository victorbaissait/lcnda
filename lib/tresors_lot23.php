<?php
declare(strict_types=1);

/**
 * ✨ Trésors — lot 23 (écran : assets/js/heritage-tresors-lot23.js, -lot23b.js) : le peu que les trésors lisent en plus dans la base,
 * en lecture seule ; rien ne part sur Internet.
 *
 *   GET api.php?action=tresor23&what=insee  → {rows: [{id, insee}]} (le code commune des lieux, pour le lien ↗ « espèces de la
 *       commune » de l'herbier des villages d'origine ; seulement les lieux qui en ont un)
 *   GET what=placephotos → {rows: [{kind (house|media), title, src}]} (🖍️ le coloriage de nos maisons et villages : l'aperçu des
 *       maisons de l'outil Maison, et les photos des médias qui montrent un lieu — titre ou description —, jamais une photo reliée
 *       à une fiche cachée : vivant ou confidentielle)
 *
 * En consultation (et pour un invité du réseau local) : les mêmes règles (tresor_hidden_people) ; aucune écriture ici.
 */

require_once __DIR__ . '/tresors.php';

function t23_has(PDO $pdo, string $table, string $col = ''): bool
{
    static $memo = [];
    $k = $table . '.' . $col;
    if (!isset($memo[$k])) {
        $memo[$k] = $col === '' ? (bool) $pdo->query('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=' . $pdo->quote($table))->fetchColumn()
            : (bool) $pdo->query('SELECT 1 FROM pragma_table_info(' . $pdo->quote($table) . ') WHERE name=' . $pdo->quote($col))->fetchColumn();
    }
    return $memo[$k];
}

/** le code commune (INSEE) des lieux qui en ont un */
function t23_insee(PDO $pdo): array
{
    if (!t23_has($pdo, 'places', 'admin4_code')) { return ['rows' => []]; }
    $rows = [];
    foreach ($pdo->query("SELECT id, admin4_code FROM places WHERE COALESCE(admin4_code,'')<>''") as $r) {
        $c = strtoupper(trim((string) $r['admin4_code']));
        if (preg_match('/^(\d{5}|2[AB]\d{3})$/', $c)) { $rows[] = ['id' => (int) $r['id'], 'insee' => $c]; }
    }
    return ['rows' => $rows];
}

/** 🖍️ les images de maisons et de villages */
function t23_placephotos(PDO $pdo): array
{
    $hid = tresor_hidden_people($pdo); $rows = [];
    if (t23_has($pdo, 'houses', 'thumb')) {
        foreach ($pdo->query("SELECT name, place_text, thumb FROM houses WHERE thumb LIKE 'data:image/%' ORDER BY updated_at DESC LIMIT 30") as $h) {
            $rows[] = ['kind' => 'house', 'title' => trim($h['name'] . ($h['place_text'] !== '' ? ' · ' . $h['place_text'] : '')) ?: 'Maison', 'src' => (string) $h['thumb']];
        }
    }
    $re = '/\b(maisons?|ferme|village|bourg|hameau|moulin|lavoir|rue|place|mairie|[ée]cole|ch[âa]teau|grange|vue|panorama|carte postale|pont|fontaine|halle|march[ée]|gare|quartier)\b/iu';
    $links = []; if (t23_has($pdo, 'media_links')) { foreach ($pdo->query("SELECT media_id, entity_id FROM media_links WHERE entity_type='person'") as $l) { $links[(int) $l['media_id']][] = (int) $l['entity_id']; } }
    foreach ($pdo->query("SELECT id, title, description, filename, thumbnail FROM media WHERE media_type='image' AND COALESCE(filename,'')<>'' ORDER BY id DESC LIMIT 2000") as $m) {
        $txt = $m['title'] . ' ' . $m['description'];
        if (!preg_match($re, $txt)) { continue; }
        $bad = false; foreach ($links[(int) $m['id']] ?? [] as $pid) { if (isset($hid[$pid])) { $bad = true; break; } }
        if ($bad || !preg_match('/\.(jpe?g|png|webp|gif)$/i', (string) $m['filename'])) { continue; }
        $rows[] = ['kind' => 'media', 'title' => mb_substr(trim((string) $m['title']) ?: 'Photo', 0, 80), 'src' => 'media/' . rawurlencode((string) $m['filename'])];
        if (count($rows) >= 80) { break; }
    }
    return ['rows' => $rows];
}

function tresor23_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor23') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'insee' => t23_insee($pdo), 'placephotos' => t23_placephotos($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
