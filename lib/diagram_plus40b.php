<?php
declare(strict_types=1);

/**
 * LCNDA — ➕ Diagrammes « plus 40 », seconde moitié (assets/js/heritage-diagram-plus40b.js) : les textes de la base pour
 * 🔤 « Les mots dans le temps » et 🔎 « Mot en contexte » (GET api.php?action=diagram_lot17&what=p4texts).
 *  Les textes : les transcriptions d'actes (📜 Atelier), les transcriptions des médias, les notes (personnes, familles, événements, sources).
 *  La règle des exports : un texte relié à une personne vivante ou à une fiche confidentielle (directement, par un événement, une famille,
 *  un média ou une personne relevée dans l'acte) n'est jamais pris ; le nom complet d'une personne vivante écrit dans un autre texte
 *  devient « Personne vivante ». L'année : celle de l'acte, du média ou de l'événement ; pour une note de personne, son année de naissance.
 *  ref : de quoi rouvrir la source (« act:N », « media:N », « person:N ») — jamais montré. Rien n'est écrit dans la base.
 */

require_once __DIR__ . '/dates_feter.php'; // df_hidden_people

function dp4b_year(string $s): ?int
{
    return preg_match('/(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)/', $s, $m) ? (int) $m[1] : null;
}

function dp4b_has(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    return (bool) $s->fetchColumn();
}

function diagram_plus40b_texts(PDO $pdo, array $q): array
{
    $hid = df_hidden_people($pdo); // [id => 'living'|'private']
    $bad = static fn($id) => $id && isset($hid[(int) $id]);
    // les personnes de chaque famille et de chaque événement
    $fam = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    $ev = []; $evYear = [];
    foreach ($pdo->query('SELECT id, person_id, family_id, year FROM events') as $e) {
        $ev[(int) $e['id']] = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []);
        $evYear[(int) $e['id']] = $e['year'] !== null ? (int) $e['year'] : null;
    }
    $whoOf = static function (string $type, int $id) use ($fam, $ev): array {
        return match ($type) { 'person' => [$id], 'family' => $fam[$id] ?? [], 'event' => $ev[$id] ?? [], default => [] };
    };
    // les médias reliés : leurs personnes
    $mediaWho = [];
    foreach ($pdo->query('SELECT media_id, entity_type, entity_id FROM media_links') as $l) {
        foreach ($whoOf((string) $l['entity_type'], (int) $l['entity_id']) as $pid) { $mediaWho[(int) $l['media_id']][] = $pid; }
    }
    $mediaBad = static fn(int $mid) => (bool) array_filter($mediaWho[$mid] ?? [], $bad);
    // l'année de naissance des personnes (pour dater leurs notes)
    $by = [];
    foreach ($pdo->query("SELECT e.person_id, MIN(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.year IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') GROUP BY e.person_id") as $r) { $by[(int) $r['person_id']] = (int) $r['y']; }
    // les noms complets des vivants, à masquer dans les textes des autres
    $mask = [];
    $st = $pdo->query('SELECT id, first_name, last_name FROM persons');
    foreach ($st as $p) {
        if (($hid[(int) $p['id']] ?? '') !== 'living') { continue; }
        $f = trim((string) $p['first_name']); $l = trim((string) $p['last_name']);
        if (mb_strlen($f) > 1 && mb_strlen($l) > 1) { $mask[] = '/(?<!\p{L})' . preg_quote($f, '/') . '\s+' . preg_quote($l, '/') . '(?!\p{L})/iu'; $mask[] = '/(?<!\p{L})' . preg_quote($l, '/') . '\s+' . preg_quote($f, '/') . '(?!\p{L})/iu'; }
    }
    $clean = static function (string $s) use ($mask): string {
        $s = mb_substr(trim(preg_replace('/\s+/u', ' ', strip_tags($s)) ?? ''), 0, 20000);
        return $mask ? (preg_replace($mask, 'Personne vivante', $s) ?? $s) : $s;
    };
    $rows = []; $max = 3000; $skipped = 0;
    $add = static function (string $text, ?int $year, string $source, string $kind, string $ref) use (&$rows, $clean, $max) {
        if (count($rows) >= $max) { return; }
        $t = $clean($text); if ($t === '') { return; }
        $rows[] = ['text' => $t, 'year' => $year === null ? '' : (string) $year, 'source' => mb_substr(trim($source), 0, 90), 'kind' => $kind, 'ref' => $ref];
    };
    if (dp4b_has($pdo, 'act_transcriptions')) {
        foreach ($pdo->query("SELECT id, title, media_id, date_text, body, data_json FROM act_transcriptions WHERE TRIM(body)<>'' ORDER BY id LIMIT 20000") as $t) {
            if ($t['media_id'] !== null && $mediaBad((int) $t['media_id'])) { $skipped++; continue; }
            $d = json_decode((string) $t['data_json'], true); $ppl = is_array($d['people'] ?? null) ? $d['people'] : [];
            if (array_filter($ppl, static fn($p) => is_array($p) && $bad((int) ($p['person_id'] ?? 0)))) { $skipped++; continue; }
            $add((string) $t['body'], dp4b_year((string) $t['date_text']), (string) ($t['title'] ?: 'Acte transcrit'), 'act', 'act:' . (int) $t['id']);
        }
    }
    foreach ($pdo->query("SELECT id, title, transcription, date_text FROM media WHERE TRIM(COALESCE(transcription,''))<>'' ORDER BY id LIMIT 20000") as $m) {
        if ($mediaBad((int) $m['id'])) { $skipped++; continue; }
        $add((string) $m['transcription'], dp4b_year((string) $m['date_text']), (string) ($m['title'] ?: 'Document'), 'media', 'media:' . (int) $m['id']);
    }
    foreach ($pdo->query("SELECT id, entity_type, entity_id, title, body FROM notes WHERE TRIM(COALESCE(body,''))<>'' ORDER BY id LIMIT 20000") as $n) {
        $type = (string) $n['entity_type']; $eid = (int) $n['entity_id']; $who = $whoOf($type, $eid);
        if (array_filter($who, $bad)) { $skipped++; continue; }
        $year = $type === 'event' ? ($evYear[$eid] ?? null) : ($who ? ($by[$who[0]] ?? null) : null);
        $add((string) $n['body'], $year, (string) ($n['title'] ?: 'Note'), 'note', $who ? 'person:' . $who[0] : '');
    }
    return ['rows' => $rows, 'skipped' => $skipped];
}
