<?php
declare(strict_types=1);
/* LCNDA — 🔎 Enquête photo : le serveur des « 8 aides de plus » (assets/js/heritage-enquete-photo-plus8.js).
 * Chargé par lib/enquete_photo.php (même API : GET ep&op=writings, POST ep_write op=clue_import / clue_import_undo).
 *  ✍ writings          : les écritures connues de la famille, à mettre à côté de l'écriture au dos — les zones « signature » des
 *                         documents et les lettres, cartes, carnets… reliés à des personnes DÉCÉDÉES (jamais un vivant, jamais une fiche
 *                         confidentielle, jamais un document scellé en consultation). Rien ne part sur Internet, aucune IA : on compare à l'œil.
 *  👪 clue_import       : les indices d'un cousin (son fichier exporté) fusionnés dans l'enquête : chacun marqué « apporté par … »
 *                         (source « famille »), les doublons (même texte) laissés de côté ; un lot, pour ↶ Annuler.
 *  ↶  clue_import_undo  : retire les indices d'un lot importé (seulement ceux qui viennent de ce lot).
 * Essai : tests/test-enquete-photo-plus8.js.
 */

const EP8_HAND_WORDS = ['lettre', 'carte', 'courrier', 'correspondance', 'manuscrit', 'ecrit', 'ecriture', 'signature', 'carnet', 'cahier', 'livret', 'testament', 'journal intime', 'billet', 'note', 'recette', 'brouillon', 'agenda'];

/** ✍ les écritures connues de la famille (personnes décédées seulement) → {samples: [{kind, media_id, filename, title, year, x, y, w, h, person_id, name}], people: [{id, name}]} */
function ep8_writings(PDO $pdo, array $g): array
{
    $inq = safe_int($g['id'] ?? 0);
    $skip = [];
    if ($inq > 0) { $s = $pdo->prepare('SELECT media_id FROM photo_inquiry_images WHERE inquiry_id=?'); $s->execute([$inq]); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $m) { $skip[(int) $m] = true; } }
    $sealed = function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '';
    $rows = [];
    // les zones « signature » posées sur un document (media_tags.tag_type)
    $hasType = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('media_tags') WHERE name='tag_type'")->fetchColumn();
    if ($hasType) {
        foreach ($pdo->query("SELECT t.media_id, t.person_id, t.x, t.y, t.w, t.h, m.filename, m.title, m.date_text FROM media_tags t JOIN media m ON m.id=t.media_id
            WHERE t.tag_type='signature' AND m.media_type='image' AND m.filename<>'' AND t.w>0 AND t.h>0{$sealed} ORDER BY t.id LIMIT 400")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $rows[] = ['kind' => 'signature', 'media_id' => (int) $r['media_id'], 'person_id' => (int) $r['person_id'], 'x' => (float) $r['x'] / 100, 'y' => (float) $r['y'] / 100, 'w' => (float) $r['w'] / 100, 'h' => (float) $r['h'] / 100, // media_tags : en % → 0–1
                'filename' => (string) $r['filename'], 'title' => (string) $r['title'], 'date' => (string) $r['date_text']];
        }
    }
    // les documents écrits à la main reliés à une personne (lettres, cartes, carnets…) : d'après leur titre, leur sujet ou leur description
    foreach ($pdo->query("SELECT l.media_id, l.entity_id AS person_id, m.filename, m.title, m.date_text, m.description, m.media_subject_type, m.correspondence_reply_to_media_id AS reply
        FROM media_links l JOIN media m ON m.id=l.media_id WHERE l.entity_type='person' AND m.media_type='image' AND m.filename<>''{$sealed} ORDER BY l.id LIMIT 3000")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $txt = ep_fold($r['title'] . ' ' . $r['media_subject_type'] . ' ' . mb_substr((string) $r['description'], 0, 300));
        $hand = (int) $r['reply'] > 0;
        foreach (EP8_HAND_WORDS as $w) { if (!$hand && preg_match('/\b' . preg_quote($w, '/') . 's?\b/', $txt)) { $hand = true; } }
        if (!$hand) { continue; }
        $rows[] = ['kind' => 'document', 'media_id' => (int) $r['media_id'], 'person_id' => (int) $r['person_id'], 'x' => 0.0, 'y' => 0.0, 'w' => 1.0, 'h' => 1.0,
            'filename' => (string) $r['filename'], 'title' => (string) $r['title'], 'date' => (string) $r['date_text']];
    }
    $rows = array_values(array_filter($rows, static fn($r) => !isset($skip[$r['media_id']])));
    if (!$rows) { return ['samples' => [], 'people' => []]; }
    $pp = ep_persons($pdo, array_column($rows, 'person_id'));
    $privMedia = ep_media_private($pdo, array_column($rows, 'media_id')); // un document qui touche aussi un vivant : pas montré
    $out = []; $people = []; $seen = [];
    foreach ($rows as $r) {
        $p = $pp[$r['person_id']] ?? null;
        if (!$p || $p['private'] || $p['death'] === null || isset($privMedia[$r['media_id']])) { continue; } // décédés seulement (date de décès connue)
        $key = $r['kind'] . ':' . $r['media_id'] . ':' . $r['person_id'] . ':' . $r['x'] . ':' . $r['y'];
        if (isset($seen[$key])) { continue; } $seen[$key] = true;
        $y = preg_match('/\b(1[5-9]\d\d|20\d\d)\b/', $r['date'] . ' ' . $r['title'], $m) ? (int) $m[1] : null;
        $out[] = ['kind' => $r['kind'], 'media_id' => $r['media_id'], 'filename' => $r['filename'], 'title' => $r['title'], 'year' => $y,
            'x' => $r['x'], 'y' => $r['y'], 'w' => $r['w'], 'h' => $r['h'], 'person_id' => $p['id'], 'name' => $p['name'], 'life' => trim(($p['birth'] ?? '?') . '-' . $p['death'])];
        $people[$p['id']] = ['id' => $p['id'], 'name' => $p['name'], 'life' => trim(($p['birth'] ?? '?') . '-' . $p['death'])];
        if (count($out) >= 120) { break; }
    }
    usort($out, static fn($a, $b) => strcmp($a['name'], $b['name']) ?: (($a['year'] ?? 9999) <=> ($b['year'] ?? 9999)));
    $people = array_values($people); usort($people, static fn($a, $b) => strcmp($a['name'], $b['name']));
    return ['samples' => $out, 'people' => $people];
}

/** 👪 les indices d'un cousin fusionnés : {id, from, clues: [{kind, text, certainty, why, date_from, date_to, url}]} → {added: [{id, num}], dup: [{text, num}], batch} */
function ep8_clue_import(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); ep_inquiry_row($pdo, $id);
    $from = ep_text($d['from'] ?? '', 80);
    if ($from === '') { throw new LcndaBadInput(i18n_t('Écris de qui viennent ces indices.')); }
    $list = is_array($d['clues'] ?? null) ? array_slice($d['clues'], 0, 500) : [];
    if (!$list) { throw new LcndaBadInput(i18n_t('Ce fichier ne contient aucun indice.')); }
    $have = [];
    $s = $pdo->prepare('SELECT num, text FROM photo_inquiry_clues WHERE inquiry_id=?'); $s->execute([$id]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $have[ep_fold((string) $r['text'])] = (int) $r['num']; }
    $batch = bin2hex(random_bytes(6)); $added = []; $dup = [];
    foreach ($list as $c) {
        if (!is_array($c)) { continue; }
        $text = ep_text($c['text'] ?? '', 600); $k = ep_fold($text);
        if ($k === '') { continue; }
        if (isset($have[$k])) { $dup[] = ['text' => $text, 'num' => $have[$k]]; continue; }
        $cert = ep_cert($c['certainty'] ?? 'supposed');
        $why = trim(i18n_t('Apporté par {n}', ['n' => $from]) . ((string) ($c['why'] ?? '') !== '' ? ' · ' . ep_text($c['why'], 3000, true) : ''));
        $r = ep_clue_save($pdo, ['inquiry_id' => $id, 'kind' => (string) ($c['kind'] ?? 'autre'), 'text' => $text, 'certainty' => $cert, 'why' => $why, 'source' => 'famille',
            'url' => (string) ($c['url'] ?? ''), 'date_from' => $c['date_from'] ?? null, 'date_to' => $c['date_to'] ?? null, 'images' => [],
            'data' => ['from' => $from, 'import' => $batch, 'orig_num' => safe_int($c['num'] ?? 0) ?: null]]);
        $have[$k] = (int) $r['clue']['num'];
        $added[] = ['id' => (int) $r['clue']['id'], 'num' => (int) $r['clue']['num']];
    }
    ep_journal_add($pdo, $id, i18n_t('👪 Indices apportés par {n}', ['n' => $from]), i18n_t('{a} ajouté(s), {d} doublon(s) laissé(s) de côté', ['a' => count($added), 'd' => count($dup)]));
    return ['ok' => true, 'added' => $added, 'dup' => $dup, 'batch' => $batch];
}

/** ↶ un lot importé retiré : seulement les indices de ce lot (data.import) */
function ep8_clue_import_undo(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); ep_inquiry_row($pdo, $id);
    $batch = preg_replace('/[^a-f0-9]/', '', (string) ($d['batch'] ?? ''));
    if ($batch === '') { throw new LcndaBadInput(i18n_t('Rien à annuler.')); }
    $s = $pdo->prepare('SELECT id, data_json FROM photo_inquiry_clues WHERE inquiry_id=?'); $s->execute([$id]); $n = 0;
    $del = $pdo->prepare('DELETE FROM photo_inquiry_clues WHERE id=?');
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if ((ep_dec((string) $r['data_json'])['import'] ?? '') === $batch) { $del->execute([(int) $r['id']]); $n++; } }
    if ($n) { ep_journal_add($pdo, $id, i18n_t('↶ Indices apportés retirés'), (string) $n); ep_touch($pdo, $id); }
    return ['ok' => true, 'removed' => $n];
}
