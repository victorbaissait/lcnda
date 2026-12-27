<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✍️ « Lis le vrai mot de l'acte » (jeu, assets/js/app-jeu-mots-memoire.js) : les actes transcrits dans l'Atelier dont on peut découper
 * des mots dans la vraie image.
 *   GET api.php?action=jeu_mots_actes → {acts: [{id, title, filename, body, zones: [{x, y, w, h, s, e, wb?, wl?, kind?}], people: [ids]}],
 *                                         stats: {acts, with_text, with_zones, with_words, hidden}}
 * La place des mots vient des zones de l'Atelier : posées par une lecture (écriture à la main, lecture approfondie, OCR), importées d'un
 * fichier ALTO ou PAGE XML (heritage-transcribe-xml.js, lib/transcription_v4b.php), ou dessinées à la main ; wb = la place exacte de chaque
 * mot quand la lecture l'a donnée (« boîtes de mots ») ; sinon le jeu découpe la ligne (LCNDA_EXT.txCtx.wordBoxes).
 * Jamais un acte qui touche une personne vivante (déclarée ou probable), une fiche confidentielle ou « respect », ni un acte récent
 * (moins de 75 ans : txp2_recent), ni une image scellée. Lecture seule : rien n'est créé (db_table_exists), rien n'est écrit.
 */

function jeu_mots_actes(PDO $pdo): array
{
    $stats = ['acts' => 0, 'with_text' => 0, 'with_zones' => 0, 'with_words' => 0, 'hidden' => 0];
    if (!db_table_exists($pdo, 'act_transcriptions')) { return ['acts' => [], 'stats' => $stats]; }
    require_once __DIR__ . '/atelier_idees.php';
    require_once __DIR__ . '/atelier_plus2.php';
    require_once __DIR__ . '/atelier_plus3.php';
    if (!function_exists('tresor_share_hidden_all')) { require_once __DIR__ . '/tresors.php'; }
    // les fiches à ne jamais montrer : vivants déclarés ou probables, fiches confidentielles (la règle de l'export « Pour partager »), « respect »
    try { $hidden = tresor_share_hidden_all($pdo); } catch (Throwable $_) { $hidden = null; }
    if (function_exists('so2_respect_ids')) { try { $hidden = ($hidden ?? []) + so2_respect_ids($pdo); } catch (Throwable $_) {} }
    $sealed = function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '';
    $rows = $pdo->query("SELECT t.id, t.title, t.kind, t.media_id, t.date_text, t.body, t.data_json, m.filename FROM act_transcriptions t JOIN media m ON m.id=t.media_id
        WHERE COALESCE(m.filename,'') <> ''" . $sealed . ' ORDER BY t.id LIMIT 400')->fetchAll(PDO::FETCH_ASSOC);
    $out = []; $year = (int) date_ici('Y');
    foreach ($rows as $r) {
        $stats['acts']++;
        $body = (string) $r['body'];
        if (trim($body) === '') { continue; }
        $stats['with_text']++;
        $d = json_decode((string) $r['data_json'], true) ?: [];
        $home = (int) $r['media_id'];
        $zones = [];
        foreach (is_array($d['zones'] ?? null) ? $d['zones'] : [] as $z) {
            if (!is_array($z)) { continue; }
            $p = (int) ($z['p'] ?? 0); if ($p && $p !== $home) { continue; } // une autre page de l'acte : une autre image
            $s = (int) ($z['s'] ?? 0); $e = (int) ($z['e'] ?? 0); $w = (float) ($z['w'] ?? 0); $h = (float) ($z['h'] ?? 0);
            if ($e <= $s || $w <= 0 || $h <= 0) { continue; } // la fin dans le texte : vérifiée par le jeu (positions comptées comme en JavaScript)
            $one = ['x' => (float) ($z['x'] ?? 0), 'y' => (float) ($z['y'] ?? 0), 'w' => $w, 'h' => $h, 's' => $s, 'e' => $e];
            if (in_array($z['kind'] ?? '', ['skip', 'margin', 'head', 'sign', 'note'], true)) { $one['kind'] = $z['kind']; }
            if (is_array($z['wb'] ?? null) && $z['wb']) { $one['wb'] = array_slice($z['wb'], 0, 300); $one['wl'] = (int) ($z['wl'] ?? 0); }
            $zones[] = $one;
            if (count($zones) >= 2000) { break; }
        }
        if (!$zones) { continue; }
        $stats['with_zones']++;
        $act = ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'kind' => (string) $r['kind'], 'media_id' => $home, 'date_text' => (string) $r['date_text'], 'data' => $d];
        // un acte récent, ou qui touche une fiche à cacher : jamais dans le jeu (dans le doute : caché)
        $ids = txp3_linked_persons($pdo, $act);
        if (txp2_recent($act, $year) || $hidden === null || array_filter($ids, static fn($id) => isset($hidden[(int) $id]))) { $stats['hidden']++; continue; }
        if (array_filter($zones, static fn($z) => isset($z['wb']))) { $stats['with_words']++; }
        $out[] = ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'filename' => (string) $r['filename'], 'body' => $body, 'zones' => $zones, 'people' => array_values(array_map('intval', $ids))];
    }
    return ['acts' => $out, 'stats' => $stats];
}
