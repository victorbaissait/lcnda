<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✨ Trésors — lot 29 (groupe F, « recherche » ; écran : assets/js/heritage-tresors-lot29f.js) : ce que ces trésors lisent en plus
 * dans la base. Lecture seule, rien ne part sur Internet. Construit sur l'existant, sans rien recopier :
 *
 *   GET api.php?action=tresor29f&what=gaps&gen=7 → {root_id, archives: [{key, label, department}], items: [{key, person_id, name, sosa, generation,
 *       kind, from, to, place, why, archive, series, detail, decennial, digested}]} (🏛️ le carnet de visite aux archives : « Que manque-t-il ? »,
 *       research_gaps_data, lib/research_gaps.php)
 *   GET what=walls → {items: [{person_id, sosa, generation, missing, status, note, searched, leads, hints: [text]}]} (🧩 le mur des énigmes :
 *       « Murs de brique », ouc_walls_data et ouc_wall_detail, lib/ou_chercher.php ; ni ADN ni nom d'un inconnu des recensements)
 *   GET what=wall&id=12 → {person_id, tried: [texte], hints: [texte]} (💬 le message pour l'entraide : ce qui a déjà été cherché)
 *   GET what=acts → {rows: [{id, title, kind, date_text, year, reference, series, image, people: [id], text}]} (📖 le livre des actes :
 *       les médias transcrits, media.transcription, reliés à une fiche de l'arbre)
 * Jamais une fiche vivante, confidentielle ou cachée au partage (et en consultation : rien de ce qu'elle cache, ni les notes).
 */

require_once __DIR__ . '/tresors.php';

/** les fiches qu'on ne montre jamais ici [id => true] : vivantes, confidentielles, cachées au partage (et en consultation) */
function t29f_hidden(PDO $pdo): array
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

function t29f_table(PDO $pdo, string $t): bool
{
    return (bool) $pdo->query('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=' . $pdo->quote($t))->fetchColumn();
}

function t29f_kiosk(): bool
{
    return function_exists('kiosk_state') && !empty(kiosk_state()['on']);
}

/** 🏛️ les actes à chercher de la lignée, rangés par service d'archives (« Que manque-t-il ? ») */
function t29f_gaps(PDO $pdo, int $gen): array
{
    if (!function_exists('research_gaps_data')) { return ['root_id' => 0, 'archives' => [], 'items' => []]; }
    $d = research_gaps_data($pdo, ['gen' => max(2, min(12, $gen)), 'limit' => 4000]);
    $hid = t29f_hidden($pdo); $items = []; $arch = []; $recent = (int) date_ici('Y') - 75;
    foreach ($d['items'] ?? [] as $it) {
        $pid = (int) ($it['person_id'] ?? 0);
        if ($pid <= 0 || isset($hid[$pid])) { continue; }
        // un acte de moins de 75 ans ne se consulte pas aux archives (il se demande à la mairie) ; et ses années viennent souvent d'un enfant vivant
        if (($it['from'] ?? $it['to'] ?? null) !== null && (int) ($it['from'] ?? $it['to']) > $recent) { continue; }
        $a = $it['archive'] ?? []; $ak = (string) ($a['key'] ?? '');
        if ($ak === '') { continue; }
        $arch[$ak] ??= ['key' => $ak, 'label' => (string) ($a['label'] ?? ''), 'department' => (string) ($a['department'] ?? ''), 'count' => 0];
        $arch[$ak]['count']++;
        $w = $it['where'][0] ?? null;
        $items[] = ['key' => $pid . ':' . $it['kind'] . ':' . ($it['from'] ?? '') . ':' . ($it['to'] ?? ''), 'person_id' => $pid, 'name' => (string) $it['name'], 'sosa' => (int) $it['sosa'], 'generation' => (int) $it['generation'],
            'kind' => (string) $it['kind'], 'from' => $it['from'] ?? null, 'to' => $it['to'] ?? null, 'place' => (string) $it['place'], 'why' => (string) $it['why'], 'archive' => $ak,
            'series' => $w ? (string) $w['series'] : '', 'detail' => $w ? mb_substr((string) $w['detail'], 0, 400) : '', 'decennial' => array_slice(array_map('strval', $it['decennial'] ?? []), 0, 6), 'digested' => count($it['digested'] ?? [])];
    }
    $arch = array_values($arch); usort($arch, static fn($a, $b) => $b['count'] <=> $a['count']);
    return ['root_id' => (int) ($d['root_id'] ?? 0), 'archives' => $arch, 'items' => $items];
}

/** ce qu'on peut dire d'un indice de « Murs de brique » sans nommer personne de caché, ni un inconnu (recensement), ni l'ADN (des vivants) */
function t29f_hints(array $detail, array $hid): array
{
    $out = [];
    foreach ($detail['hints'] ?? [] as $h) {
        $sort = (string) ($h['sort'] ?? ''); $pid = (int) ($h['person_id'] ?? 0);
        if ($sort === 'dna' || ($pid && isset($hid[$pid]))) { continue; }
        $name = in_array($sort, ['homonym', 'witness'], true) && $pid ? trim((string) ($h['name'] ?? '')) : '';
        if (in_array($sort, ['homonym', 'witness'], true) && $name === '') { continue; }
        $out[] = mb_substr(($name !== '' ? $name . ' — ' : '') . (string) ($h['text'] ?? ''), 0, 220);
        if (count($out) >= 6) { break; }
    }
    return $out;
}

/** 🧩 les murs de brique de la lignée, avec quelques indices */
function t29f_walls(PDO $pdo): array
{
    if (!function_exists('ouc_walls_data')) { return ['items' => []]; }
    $d = ouc_walls_data($pdo, []); $hid = t29f_hidden($pdo); $kiosk = t29f_kiosk(); $out = [];
    foreach ($d['items'] ?? [] as $it) {
        $pid = (int) $it['person_id'];
        if (isset($hid[$pid]) || ($it['kind'] ?? '') === 'animal') { continue; }
        $hints = [];
        if (count($out) < 24) { try { $hints = t29f_hints(ouc_wall_detail($pdo, $pid), $hid); } catch (Throwable $_) {} }
        $out[] = ['person_id' => $pid, 'sosa' => $it['sosa'], 'generation' => $it['generation'], 'missing' => (string) $it['missing'], 'status' => (string) $it['status'],
            'note' => $kiosk ? '' : mb_substr((string) $it['note'], 0, 300), 'searched' => (int) $it['searched'], 'leads' => (int) $it['leads'], 'hints' => $hints];
    }
    return ['items' => $out];
}

/** 💬 ce qui a déjà été cherché pour une fiche (journal des recherches, courriers, pistes) et les indices */
function t29f_wall(PDO $pdo, int $pid): array
{
    $hid = t29f_hidden($pdo);
    if ($pid <= 0 || isset($hid[$pid]) || !function_exists('ouc_wall_detail')) { return ['person_id' => $pid, 'tried' => [], 'hints' => []]; }
    try { $d = ouc_wall_detail($pdo, $pid); } catch (Throwable $_) { return ['person_id' => $pid, 'tried' => [], 'hints' => []]; }
    $tried = [];
    foreach ($d['journal'] ?? [] as $j) { $t = trim((string) $j['title']); if ($t === '') { continue; } $tried[] = mb_substr($t . ($j['result_label'] !== '' ? ' (' . $j['result_label'] . ')' : ''), 0, 200); }
    foreach ($d['courriers'] ?? [] as $c) { $t = trim((string) ($c['objet'] ?? '')); if ($t !== '') { $tried[] = mb_substr(i18n_t('Courrier : {t}', ['t' => $t]), 0, 200); } }
    foreach ($d['leads'] ?? [] as $l) { $t = trim((string) ($l['title'] ?? '')); if ($t !== '') { $tried[] = mb_substr(i18n_t('Piste à suivre : {t}', ['t' => $t]), 0, 200); } }
    return ['person_id' => $pid, 'tried' => array_slice(array_values(array_unique($tried)), 0, 20), 'hints' => t29f_hints($d, $hid)];
}

/** 📖 les médias transcrits, reliés à au moins une fiche de l'arbre, et à aucune fiche cachée */
function t29f_acts(PDO $pdo): array
{
    $hid = t29f_hidden($pdo); $who = [];
    $fam = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    $years = [];
    foreach ($pdo->query("SELECT ml.media_id, ml.entity_type, ml.entity_id, e.person_id AS ep, e.family_id AS ef, e.year AS ey FROM media_links ml LEFT JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE ml.entity_type IN ('person','event','family')") as $l) {
        $mid = (int) $l['media_id']; $t = (string) $l['entity_type']; $ids = [];
        if ($t === 'person') { $ids[] = (int) $l['entity_id']; }
        elseif ($t === 'family') { $ids = $fam[(int) $l['entity_id']] ?? []; }
        else { if ((int) $l['ep']) { $ids[] = (int) $l['ep']; } if ((int) $l['ef']) { $ids = array_merge($ids, $fam[(int) $l['ef']] ?? []); } if ($l['ey'] !== null) { $years[$mid] = min($years[$mid] ?? 9999, (int) $l['ey']); } }
        foreach (array_filter($ids) as $pid) { $who[$mid][$pid] = true; }
    }
    if (t29f_table($pdo, 'media_tags')) { try { foreach ($pdo->query('SELECT media_id, person_id FROM media_tags WHERE person_id IS NOT NULL') as $t) { $who[(int) $t['media_id']][(int) $t['person_id']] = true; } } catch (Throwable $_) {} }
    $kinds = [];
    if (t29f_table($pdo, 'act_transcriptions')) { foreach ($pdo->query("SELECT media_id, kind FROM act_transcriptions WHERE media_id IS NOT NULL ORDER BY id") as $r) { $kinds[(int) $r['media_id']] ??= (string) $r['kind']; } }
    $hasSeries = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('media') WHERE name='archive_series'")->fetchColumn();
    $rows = $pdo->query("SELECT id, title, media_type, filename, date_text, COALESCE(document_reference,'') AS ref, " . ($hasSeries ? "COALESCE(archive_series,'')" : "''") . " AS series, transcription FROM media WHERE TRIM(COALESCE(transcription,''))<>'' ORDER BY id LIMIT 600")->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $m) {
        $mid = (int) $m['id']; $people = array_keys($who[$mid] ?? []);
        if (!$people || array_filter($people, static fn($p) => isset($hid[$p]))) { continue; } // personne de l'arbre, ou une fiche cachée dessus : pas dans le livre
        $ext = strtolower(pathinfo((string) $m['filename'], PATHINFO_EXTENSION));
        $img = (string) $m['media_type'] === 'image' && in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true) ? (string) $m['filename'] : '';
        $y = preg_match('/\b(1[0-9]\d\d|20\d\d)\b/', (string) $m['date_text'], $mm) ? (int) $mm[1] : ($years[$mid] ?? null);
        $out[] = ['id' => $mid, 'title' => mb_substr((string) $m['title'], 0, 160), 'kind' => $kinds[$mid] ?? '', 'date_text' => mb_substr((string) $m['date_text'], 0, 60), 'year' => $y === 9999 ? null : $y,
            'reference' => mb_substr((string) $m['ref'], 0, 120), 'series' => mb_substr((string) $m['series'], 0, 80), 'image' => $img, 'people' => $people, 'text' => mb_substr((string) $m['transcription'], 0, 12000)];
    }
    return ['rows' => $out];
}

function tresor29f_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor29f') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'gaps' => t29f_gaps($pdo, safe_int($_GET['gen'] ?? 7) ?: 7), 'walls' => t29f_walls($pdo), 'wall' => t29f_wall($pdo, safe_int($_GET['id'] ?? 0)), 'acts' => t29f_acts($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
