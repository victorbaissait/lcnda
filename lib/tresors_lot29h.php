<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✨ Trésors — lot 29 (groupe H : biens, fêtes, enfants ; écran : assets/js/heritage-tresors-lot29h.js) : ce que ces trésors lisent
 * en plus dans la base. Lecture seule, rien ne part sur Internet.
 *
 *   GET api.php?action=tresor29h&what=acts&kind=contrat|testament → {rows: [{id, kind, title, date_text, year, notary, place, cote,
 *       people: [{id|null, name, role, zone}], goods: [{label, kind, value_amount, value_unit, value_text, share_text, to: [noms]}]}]}
 *       (💍 dots et contrats de mariage, 🖋 testaments : les actes de Listes → « 🏠 Héritages et successions ») ; jamais un acte dont
 *       la personne principale est vivante, confidentielle ou cachée au partage ; ces personnes-là ne sont jamais nommées dans un acte
 *       (ni par leur fiche, ni par les noms écrits à la main dans un acte de moins de 100 ans) ; les notes de l'acte ne sortent pas.
 *   GET what=books → {rows: [{from: object|inventory|act, title, who: id|null, year, detail}]} (📚 la bibliothèque de la famille :
 *       les objets de famille qui sont des livres, les livres des inventaires après décès et des actes de succession)
 *   GET what=village&place_id=… → {name, insee, county, populations: [[année, habitants]], population_source, current, place_ids}
 *       (🔢 le village d'origine en chiffres : ce qui est noté dans Listes → « Fiche d'un village »)
 */

require_once __DIR__ . '/tresors.php';

/** les fiches qu'on ne montre jamais ici [id => true] : vivantes, confidentielles, cachées au partage */
function t29h_hidden(PDO $pdo): array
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

function t29h_table(PDO $pdo, string $t): bool
{
    return (bool) $pdo->query('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=' . $pdo->quote($t))->fetchColumn();
}

function t29h_cut(mixed $v, int $n): string
{
    return mb_substr(trim((string) preg_replace('/\s+/u', ' ', (string) $v)), 0, $n);
}

/** 💍 🖋 les contrats de mariage ou les testaments (Héritages et successions), sans personne cachée */
function t29h_acts(PDO $pdo, string $kind): array
{
    if (!in_array($kind, ['contrat', 'testament'], true)) { throw new LcndaBadInput('Sorte d’acte inconnue.'); }
    if (!is_file(__DIR__ . '/successions.php')) { return ['rows' => []]; }
    require_once __DIR__ . '/successions.php';
    if (!successions_ready($pdo)) { return ['rows' => []]; }
    $hid = t29h_hidden($pdo); $old = (int) date_ici('Y') - 100; $out = [];
    foreach (succession_rows($pdo) as $a) {
        if ($a['kind'] !== $kind) { continue; }
        $main = array_values(array_filter($a['people'], static fn($p) => $p['zone'] === 'main'));
        if (array_filter($main, static fn($p) => $p['id'] && isset($hid[(int) $p['id']]))) { continue; }
        $freeOk = $a['year'] !== null && (int) $a['year'] <= $old; // un nom écrit à la main : seulement dans un acte de plus de 100 ans
        $hasHidden = false; $names = []; $people = [];
        foreach ($a['people'] as $p) {
            $key = $p['id'] ? (string) (int) $p['id'] : 'txt:' . (string) ($p['txt'] ?: $p['title']);
            if ($p['id'] && (isset($hid[(int) $p['id']]) || !empty($p['gone']))) { $hasHidden = true; continue; }
            if (!$p['id'] && !$freeOk) { $hasHidden = true; continue; }
            $names[$key] = t29h_cut($p['title'], 120);
            $people[] = ['id' => $p['id'] ? (int) $p['id'] : null, 'name' => $names[$key], 'gender' => (string) $p['gender'], 'role' => t29h_cut($p['role'], 60), 'zone' => (string) $p['zone']];
        }
        if (!$people) { continue; }
        $goods = [];
        foreach ($a['goods'] as $g) {
            $to = array_values(array_filter(array_map(static fn($k) => $names[(string) $k] ?? null, $g['to'])));
            $label = $g['ref_id'] ? trim(($g['ref_title'] ?: '') . ($g['label'] !== '' ? ' — ' . $g['label'] : '')) : (string) $g['label'];
            $goods[] = ['kind' => (string) $g['kind'], 'label' => t29h_cut($label, 200), 'value_amount' => $g['value_amount'], 'value_unit' => (string) $g['value_unit'],
                'value_text' => t29h_cut($g['value_text'], 80), 'share_text' => t29h_cut($g['share_text'], 80), 'to' => $to, 'to_all' => !$g['to']];
        }
        $out[] = ['id' => (int) $a['id'], 'kind' => $kind, 'title' => $hasHidden ? '' : t29h_cut($a['title'], 160), 'date_text' => t29h_cut($a['date_text'], 60), 'year' => $a['year'],
            'notary' => t29h_cut($a['notary_person_id'] && isset($hid[(int) $a['notary_person_id']]) ? '' : $a['notary'], 120), 'place' => t29h_cut($a['place'], 120), 'cote' => t29h_cut($a['cote'], 80),
            'people' => array_slice($people, 0, 60), 'goods' => array_slice($goods, 0, 120)];
    }
    return ['rows' => $out];
}

/** 📚 les livres de la famille : objets de famille, inventaires après décès, actes de succession */
function t29h_books(PDO $pdo): array
{
    $hid = t29h_hidden($pdo); $rows = [];
    $re = '/\b(livres?|biblioth[eè]que|bible|missel|almanach|dictionnaire|cahiers?|registres?|r[eé]cueil|atlas|grammaire|encyclop[eé]die|roman|manuscrit|partitions?|abécédaire|abecedaire|catéchisme|catechisme|grimoire|journal|herbier)\b/iu';
    if (t29h_table($pdo, 'family_objects')) {
        foreach ($pdo->query('SELECT id, title, kind, description, origin_text, holder_person_id FROM family_objects ORDER BY id') as $o) {
            if (!preg_match($re, $o['title'] . ' ' . $o['kind'])) { continue; }
            $h = (int) $o['holder_person_id'];
            $rows[] = ['from' => 'object', 'title' => t29h_cut($o['title'], 160), 'who' => $h && !isset($hid[$h]) ? $h : null, 'year' => preg_match('/\b(1[5-9]\d\d|20[0-2]\d)\b/', (string) $o['origin_text'], $m) ? (int) $m[1] : null,
                'detail' => t29h_cut($o['description'], 300)];
        }
    }
    if (t29h_table($pdo, 'probate_inventories') && function_exists('probate_inventories_data')) {
        foreach (probate_inventories_data($pdo) as $inv) {
            if (isset($hid[(int) $inv['person_id']])) { continue; }
            foreach ($inv['items'] ?? [] as $it) {
                if ($it['category'] !== 'livres' && !preg_match($re, (string) $it['description'])) { continue; }
                $rows[] = ['from' => 'inventory', 'title' => t29h_cut($it['description'], 200), 'who' => (int) $inv['person_id'], 'year' => $inv['year'] !== null ? (int) $inv['year'] : null,
                    'detail' => t29h_cut(trim($it['quantity'] . ' ' . ($it['value_text'] ?: ($it['value'] !== null ? $it['value'] . ' ' . $inv['currency'] : ''))), 120)];
            }
        }
    }
    if (is_file(__DIR__ . '/successions.php')) {
        require_once __DIR__ . '/successions.php';
        if (successions_ready($pdo)) {
            foreach (succession_rows($pdo) as $a) {
                $main = array_values(array_filter($a['people'], static fn($p) => $p['zone'] === 'main' && $p['id']));
                if (!$main || isset($hid[(int) $main[0]['id']])) { continue; }
                foreach ($a['goods'] as $g) {
                    $label = (string) ($g['label'] ?: $g['ref_title']);
                    if (!preg_match($re, $label)) { continue; }
                    $rows[] = ['from' => 'act', 'title' => t29h_cut($label, 200), 'who' => (int) $main[0]['id'], 'year' => $a['year'], 'detail' => t29h_cut($g['value_text'], 80)];
                }
            }
        }
    }
    return ['rows' => array_slice($rows, 0, 600)];
}

/** 🔢 un village : les populations notées (Fiche d'un village) et celle d'aujourd'hui */
function t29h_village(PDO $pdo, int $placeId): array
{
    if (!function_exists('village_key') && is_file(__DIR__ . '/village.php')) { require_once __DIR__ . '/village.php'; }
    $s = $pdo->prepare('SELECT id, name, county, admin4_code, COALESCE(population,0) AS population FROM places WHERE id=?'); $s->execute([$placeId]);
    $pl = $s->fetch(PDO::FETCH_ASSOC);
    if (!$pl) { throw new LcndaBadInput('Lieu introuvable.'); }
    $key = function_exists('village_key') ? village_key($pl) : '';
    $ids = $key !== '' && function_exists('village_place_ids') ? village_place_ids($pdo, $key) : [$placeId];
    $current = 0;
    if ($ids) { $current = (int) $pdo->query('SELECT MAX(COALESCE(population,0)) FROM places WHERE id IN (' . implode(',', array_map('intval', $ids)) . ')')->fetchColumn(); }
    $pops = []; $src = '';
    if ($key !== '' && t29h_table($pdo, 'village_profiles')) {
        $q = $pdo->prepare('SELECT * FROM village_profiles WHERE place_key=?'); $q->execute([$key]);
        if ($r = $q->fetch(PDO::FETCH_ASSOC)) {
            foreach ((array) json_decode((string) ($r['populations_json'] ?? '[]'), true) as $x) { if (is_array($x) && count($x) >= 2 && (int) $x[0] > 1000 && (int) $x[1] > 0) { $pops[] = [(int) $x[0], (int) $x[1]]; } }
            $src = t29h_cut($r['population_source'] ?? '', 200);
        }
    }
    // 🗂 Archives en ligne : les populations relevées sur « Des villages de Cassini… » (place_populations), pour les années pas déjà notées
    if ($ids && t29h_table($pdo, 'place_populations')) {
        $have = array_flip(array_column($pops, 0)); $origins = [];
        foreach ($pdo->query('SELECT year, MAX(population) AS n, MAX(origin) AS origin FROM place_populations WHERE place_id IN (' . implode(',', array_map('intval', $ids)) . ') GROUP BY year') as $x) {
            if ((int) $x['year'] > 1000 && (int) $x['n'] > 0 && !isset($have[(int) $x['year']])) { $pops[] = [(int) $x['year'], (int) $x['n']]; if ($x['origin'] !== '') { $origins[(string) $x['origin']] = true; } }
        }
        if ($origins) { $src = t29h_cut(implode(' ; ', array_filter([$src, ...array_keys($origins)])), 200); }
    }
    usort($pops, static fn($a, $b) => $a[0] <=> $b[0]);
    $name = (string) $pl['name']; $insee = trim((string) $pl['admin4_code']);
    if ($insee !== '' && t29h_table($pdo, 'commune_contours')) { try { $c = $pdo->prepare('SELECT name FROM commune_contours WHERE insee_code=?'); $c->execute([$insee]); $n = $c->fetchColumn(); if ($n) { $name = (string) $n; } } catch (Throwable $_) {} }
    return ['name' => $name, 'insee' => $insee, 'county' => (string) $pl['county'], 'key' => $key, 'populations' => $pops, 'population_source' => $src, 'current' => $current, 'place_ids' => array_map('intval', $ids)];
}

function tresor29h_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor29h') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'acts' => t29h_acts($pdo, (string) ($_GET['kind'] ?? '')), 'books' => t29h_books($pdo), 'village' => t29h_village($pdo, (int) ($_GET['place_id'] ?? 0)),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
