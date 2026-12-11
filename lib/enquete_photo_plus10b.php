<?php
declare(strict_types=1);
/* LCNDA — 🔎 Enquête photo : le serveur de la vague 10 b (assets/js/heritage-enquete-photo-plus10b.js).
 * Chargé par lib/enquete_photo.php ; ops préfixées p10b_ (GET ep&op=p10b_… ; POST ep_write op=p10b_…). Rien ne part sur Internet.
 * Pas de table de plus : tout est dans les indices (photo_inquiry_clues.data_json) et les réglages de l'enquête (settings_json).
 *  🔢 p10b_numbers      : les numéros de cliché ou de commande déjà notés (indices data.negnum) des AUTRES enquêtes, avec le studio
 *                         (data.photographer) et l'année de chaque photo : la date de la conclusion, sinon la fenêtre des autres
 *                         indices datés (jamais une date elle-même tirée d'un numéro, ni de la courbe) ; la liste des studios connus.
 *  📦 p10b_batch        : un même indice posé d'un coup sur plusieurs enquêtes (et, dans l'enquête ouverte, sur les images choisies) ;
 *     p10b_batch_undo   : ↶ le retire de tout le lot (seulement les indices de ce lot).
 *  🗃 p10b_conservation : « à numériser en premier » — la fiche de conservation (settings.conservation) de toutes les enquêtes,
 *                         la plus urgente d'abord (score calculé dans la page, gardé avec la fiche).
 * En consultation : les enquêtes confidentielles ne sont jamais listées ; aucune écriture (ep_write refuse déjà tout).
 * Essai : tests/test-enquete-photo-plus10b.js.
 */

function ep10b_dispatch_get(PDO $pdo, string $op): array
{
    return match ($op) {
        'p10b_numbers' => ep10b_numbers($pdo, $_GET),
        'p10b_conservation' => ep10b_conservation($pdo),
        default => throw new LcndaBadInput('Opération inconnue.'),
    };
}

function ep10b_dispatch_write(PDO $pdo, string $op, array $d): array
{
    return match ($op) {
        'p10b_batch' => ep10b_batch($pdo, $d),
        'p10b_batch_undo' => ep10b_batch_undo($pdo, $d),
        default => throw new LcndaBadInput('Opération inconnue.'),
    };
}

/** l'année (fenêtre) d'une enquête : la conclusion, sinon les autres indices datés (pas ceux tirés d'un numéro ni de la courbe) */
function ep10b_window(PDO $pdo, array $q): ?array
{
    $c = ep_dec((string) ($q['conclusion_json'] ?? ''));
    $f = ep_year($c['date']['from'] ?? null); $t = ep_year($c['date']['to'] ?? null);
    if ($f !== null || $t !== null) { return ['from' => $f ?? $t, 'to' => $t ?? $f, 'why' => 'conclusion']; }
    $s = $pdo->prepare("SELECT date_from, date_to, data_json FROM photo_inquiry_clues WHERE inquiry_id=? AND certainty<>'refuted' AND (date_from IS NOT NULL OR date_to IS NOT NULL)");
    $s->execute([(int) $q['id']]); $f = null; $t = null;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $d = ep_dec((string) $r['data_json']); if (!empty($d['negnum_est']) || !empty($d['curve'])) { continue; }
        $a = ep_year($r['date_from']); $b = ep_year($r['date_to']);
        if ($a !== null && ($f === null || $a > $f)) { $f = $a; }
        if ($b !== null && ($t === null || $b < $t)) { $t = $b; }
    }
    if ($f === null || $t === null || $f > $t) { return null; } // une seule borne : pas assez pour placer un numéro
    return ['from' => $f, 'to' => $t, 'why' => 'clues'];
}

/** 🔢 les numéros du même studio dans les autres enquêtes */
function ep10b_numbers(PDO $pdo, array $g): array
{
    $id = safe_int($g['id'] ?? 0); $kiosk = ep_kiosk(); $want = ep_fold(ep_text($g['studio'] ?? '', 120));
    $studios = [];
    try { foreach ($pdo->query('SELECT name FROM photo_photographers ORDER BY name LIMIT 1000')->fetchAll(PDO::FETCH_COLUMN) as $n) { $n = (string) $n; if (($f = ep_fold($n)) !== '') { $studios[$f] = $n; } } } catch (Throwable $_) {}
    $rows = $pdo->query("SELECT c.inquiry_id, c.num AS clue_num, c.data_json, q.id, q.title, q.conclusion_json, q.is_private FROM photo_inquiry_clues c JOIN photo_inquiries q ON q.id=c.inquiry_id
        WHERE c.certainty<>'refuted' AND c.data_json LIKE '%\"negnum\"%' ORDER BY c.inquiry_id, c.num LIMIT 5000")->fetchAll(PDO::FETCH_ASSOC);
    $points = []; $seen = [];
    foreach ($rows as $r) {
        if ($kiosk && (int) $r['is_private'] === 1) { continue; }
        $d = ep_dec((string) $r['data_json']); $n = safe_int($d['negnum'] ?? 0); $st = is_string($d['photographer'] ?? null) ? ep_text($d['photographer'], 120) : '';
        if (!$n || $st === '') { continue; }
        $f = ep_fold($st); $studios[$f] ??= $st;
        if ((int) $r['inquiry_id'] === $id || ($want !== '' && $f !== $want) || isset($seen[$r['inquiry_id'] . ':' . $n])) { continue; }
        $seen[$r['inquiry_id'] . ':' . $n] = 1;
        $w = ep10b_window($pdo, $r); if (!$w) { continue; }
        $points[] = ['inquiry_id' => (int) $r['inquiry_id'], 'title' => (string) $r['title'], 'studio' => $st, 'num' => $n, 'from' => $w['from'], 'to' => $w['to'], 'why' => $w['why']];
    }
    usort($points, static fn($a, $b) => $a['num'] <=> $b['num']);
    natcasesort($studios);
    return ['points' => array_slice($points, 0, 400), 'studios' => array_values($studios)];
}

/** 📦 un même indice sur plusieurs enquêtes ; renvoie les indices créés (pour ↶) */
function ep10b_batch(PDO $pdo, array $d): array
{
    $clue = is_array($d['clue'] ?? null) ? $d['clue'] : [];
    $targets = array_values(array_unique(array_filter(array_map('safe_int', is_array($d['targets'] ?? null) ? $d['targets'] : []))));
    if (!$targets) { throw new LcndaBadInput(i18n_t('Choisis au moins une photo.')); }
    if (count($targets) > 200) { $targets = array_slice($targets, 0, 200); }
    $imgSel = is_array($d['images'] ?? null) ? $d['images'] : []; // [inquiry_id => [image_id…]] ; sinon toutes ses images
    $token = preg_replace('/[^a-z0-9]/i', '', (string) ($d['token'] ?? '')) ?: bin2hex(random_bytes(6));
    $data = is_array($clue['data'] ?? null) ? $clue['data'] : []; $data['box'] = $token; $data['box_n'] = count($targets);
    $ims = $pdo->prepare('SELECT id FROM photo_inquiry_images WHERE inquiry_id=? ORDER BY position, id');
    $out = [];
    foreach ($targets as $iid) {
        ep_inquiry_row($pdo, $iid);
        $ims->execute([$iid]); $all = array_map('intval', $ims->fetchAll(PDO::FETCH_COLUMN));
        $pick = isset($imgSel[$iid]) && is_array($imgSel[$iid]) ? array_values(array_intersect($all, array_map('intval', $imgSel[$iid]))) : $all;
        if (!$pick) { $pick = $all; }
        $r = ep_clue_save($pdo, [
            'inquiry_id' => $iid, 'text' => $clue['text'] ?? '', 'kind' => $clue['kind'] ?? 'autre', 'certainty' => $clue['certainty'] ?? 'supposed', 'why' => $clue['why'] ?? '',
            'date_from' => $clue['date_from'] ?? null, 'date_to' => $clue['date_to'] ?? null, 'place_id' => $clue['place_id'] ?? null, 'url' => $clue['url'] ?? '', 'source' => 'compare',
            'images' => array_fill_keys(array_map('strval', $pick), 'yes'), 'data' => $data]);
        $out[] = ['id' => (int) $r['clue']['id'], 'inquiry_id' => $iid, 'num' => (int) $r['clue']['num']];
    }
    return ['ok' => true, 'token' => $token, 'clues' => $out, 'n' => count($out)];
}

/** ↶ tout le lot : seulement les indices qui portent ce lot */
function ep10b_batch_undo(PDO $pdo, array $d): array
{
    $token = preg_replace('/[^a-z0-9]/i', '', (string) ($d['token'] ?? '')); if ($token === '') { throw new LcndaBadInput('Lot inconnu.'); }
    $s = $pdo->prepare('SELECT id, data_json FROM photo_inquiry_clues WHERE data_json LIKE ?'); $s->execute(['%"box":"' . $token . '"%']); $n = 0;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if ((ep_dec((string) $r['data_json'])['box'] ?? '') === $token) { ep_clue_delete($pdo, ['id' => (int) $r['id']]); $n++; } }
    return ['ok' => true, 'removed' => $n];
}

/** 🗃 toutes les fiches de conservation, la plus urgente d'abord */
function ep10b_conservation(PDO $pdo): array
{
    $kiosk = ep_kiosk(); $out = [];
    $first = $pdo->prepare('SELECT m.filename, m.thumbnail FROM photo_inquiry_images i JOIN media m ON m.id=i.media_id WHERE i.inquiry_id=? ORDER BY i.position, i.id LIMIT 1');
    foreach ($pdo->query("SELECT id, title, settings_json, is_private FROM photo_inquiries WHERE settings_json LIKE '%\"conservation\"%' LIMIT 2000") as $q) {
        if ($kiosk && (int) $q['is_private'] === 1) { continue; }
        $c = ep_dec((string) $q['settings_json'])['conservation'] ?? null; if (!is_array($c)) { continue; }
        $dm = []; foreach ((is_array($c['damages'] ?? null) ? $c['damages'] : []) as $k => $v) { $v = (int) $v; if ($v > 0 && preg_match('/^[a-z]{2,20}$/', (string) $k)) { $dm[(string) $k] = min(2, $v); } }
        $first->execute([(int) $q['id']]); $m = $first->fetch(PDO::FETCH_ASSOC);
        $out[] = ['id' => (int) $q['id'], 'title' => (string) $q['title'], 'damages' => $dm, 'unique' => !empty($c['unique']), 'digitized' => !empty($c['digitized']),
            'score' => max(0, (int) ($c['score'] ?? 0)), 'level' => in_array($c['level'] ?? '', ['urgent', 'soon', 'later', 'none'], true) ? $c['level'] : 'none',
            'where' => ep_text($c['where'] ?? '', 160), 'thumb' => $m ? (string) ($m['thumbnail'] ?: $m['filename']) : ''];
    }
    usort($out, static fn($a, $b) => $b['score'] <=> $a['score'] ?: strcmp($a['title'], $b['title']));
    return ['items' => $out];
}
