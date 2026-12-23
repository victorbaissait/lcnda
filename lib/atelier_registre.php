<?php
declare(strict_types=1);

/**
 * 📚 Un registre entier, et un peu plus (maquette docs/design/atelier-registre-et-plus.html) — le côté serveur de
 * assets/js/heritage-atelier-registre.js :
 *   📈 stats : les baptêmes, mariages et sépultures d'un registre (Atelier → 📚 Registre entier → 📈 Statistiques) ou d'un recueil
 *      (💡 Ce qu'on trouve → « 📈 Courbes et pics »), par année, mois par mois et par mois de l'année, d'après les actes transcrits
 *      (leur sorte et leur date). Un pic de sépultures : une année au moins 2 fois l'habitude (la médiane des années), ou un mois au
 *      moins 3 fois l'habitude (la moyenne des mois). L'événement proposé vient seulement de « 🌍 Le monde autour » (la liste livrée
 *      avec l'app et mes événements) et touche la France ou le département du registre : jamais inventé ;
 *   👁 acts : les actes d'une année ou d'un mois ; ✎ mark : « Noter dans le registre » et « ✕ Pas ça » (gardés par registre) ;
 *   🗺 places : les lieux cités dans un acte, trouvés dans les lieux de la base (avec leur position), et « 📍 Placer… » (place_alias) ;
 *   📒 notaires : les actes notariés transcrits, rangés par notaire (même nom + même commune = le même notaire ; « ⤵ Fusionner »
 *      à la main : notary_merge), et les lignes des répertoires de notaire (gabarit « Ligne de répertoire ») sans minute transcrite ;
 *      rep_match : la minute transcrite qui correspond à une ligne de répertoire (même date, mêmes parties) ;
 *   📋 ready : avant le relevé d'un registre ou d'un recueil, ce qui n'est pas prêt (vues pas transcrites, actes pas relus,
 *      sans date, sans nom). Le relevé lui-même est lib/atelier_plus2.php (txp2_releve, portée « recueil », ordre, colonne « Relu »).
 * Tables (créées ici, sans migration numérotée) : atelier_registre_marks, atelier_notary_alias, atelier_place_alias.
 * Consultation et appareil invité : lecture seule ; un acte qui touche une fiche vivante, confidentielle ou récente n'est pas nommé.
 * Rien n'est envoyé sur Internet. Essai : tests/test-atelier-registre.js.
 */

require_once __DIR__ . '/atelier_idees.php';
require_once __DIR__ . '/atelier_plus2.php';
require_once __DIR__ . '/transcription_v4b.php';

const ATR_CRISIS = ['épidémie', 'famine', 'hiver', 'guerre', 'crise'];
const ATR_MONTHS = ['janvier' => 1, 'janv' => 1, 'jan' => 1, 'fevrier' => 2, 'fevr' => 2, 'fev' => 2, 'mars' => 3, 'avril' => 4, 'avr' => 4, 'mai' => 5, 'juin' => 6,
    'juillet' => 7, 'juil' => 7, 'aout' => 8, 'septembre' => 9, 'sept' => 9, '7bre' => 9, 'octobre' => 10, 'oct' => 10, '8bre' => 10, 'novembre' => 11, 'nov' => 11, '9bre' => 11,
    'decembre' => 12, 'dec' => 12, '10bre' => 12, 'xbre' => 12];

function atelier_registre_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    txi_ensure($pdo);
    transcription_v4b_ensure($pdo);
    $pdo->exec("CREATE TABLE IF NOT EXISTS atelier_registre_marks (id INTEGER PRIMARY KEY AUTOINCREMENT, reg_key TEXT NOT NULL, year INTEGER NOT NULL DEFAULT 0,
        kind TEXT NOT NULL DEFAULT 'note', event_id TEXT NOT NULL DEFAULT '', text TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_atelier_registre_marks ON atelier_registre_marks(reg_key)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS atelier_notary_alias (alias_key TEXT PRIMARY KEY, target_key TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS atelier_place_alias (name_key TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', place_id INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $done = true;
}

function atr_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

function atr_text(mixed $v, int $max): string
{
    $s = is_scalar($v) ? (string) $v : '';
    return mb_substr(trim((string) preg_replace('/[\x00-\x1F\x7F]/u', ' ', $s)), 0, $max);
}

/** « 18 février 1709 », « 2 févr. 1709 », « 7bre 1709 », « 1709-02-18 », « 18/02/1709 » → [année, mois (0 : pas dit), jour] */
function atr_date(string $text): array
{
    $t = txi_norm($text);
    if (preg_match('/\b(1[0-9]{3}|20[0-9]{2})\s+(\d{1,2})\s+(\d{1,2})\b/', $t, $m) && (int) $m[2] >= 1 && (int) $m[2] <= 12) { return [(int) $m[1], (int) $m[2], (int) $m[3]]; }
    if (preg_match('/\b(\d{1,2})\s+(\d{1,2})\s+(1[0-9]{3}|20[0-9]{2})\b/', $t, $m) && (int) $m[2] >= 1 && (int) $m[2] <= 12) { return [(int) $m[3], (int) $m[2], (int) $m[1]]; }
    $y = preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', $t, $m) ? (int) $m[1] : 0;
    if (!$y) { return [0, 0, 0]; }
    $mo = 0; $d = 0;
    foreach (explode(' ', $t) as $i => $w) {
        if (isset(ATR_MONTHS[$w])) { $mo = ATR_MONTHS[$w]; $prev = explode(' ', $t)[$i - 1] ?? ''; if (ctype_digit($prev) && (int) $prev >= 1 && (int) $prev <= 31) { $d = (int) $prev; } break; }
    }
    return [$y, $mo, $d];
}

/** la série d'une sorte d'acte : b (baptêmes, naissances), m (mariages), s (sépultures, décès), '' (le reste) */
function atr_series(string $kind): string
{
    return match ($kind) { 'bapteme', 'naissance' => 'b', 'mariage' => 'm', 'sepulture', 'deces' => 's', default => '' };
}

/** les actes d'un registre : de l'Atelier (act_id, sinon une image), ou d'un recueil → {ids, reg_key, title, recueil, texts (pour le département)} */
function atr_scope(PDO $pdo, array $q): array
{
    $rid = safe_int($q['recueil'] ?? 0);
    if ($rid) {
        $r = recueil_row($pdo, $rid);
        if (function_exists('recueil_hidden_in_kiosk') && recueil_hidden_in_kiosk($pdo, $r)) { throw new RuntimeException(i18n_t('Mode consultation : ce recueil n’est pas communicable.')); }
        $ids = array_map(static fn($a) => (int) $a['id'], recueil_sens_acts($pdo, [$rid]));
        return ['ids' => $ids, 'reg_key' => 'r:' . $rid, 'title' => atr_kiosk() ? '' : (string) ($r['title'] ?? ''), 'recueil' => $rid, 'texts' => [(string) ($r['place_text'] ?? ''), (string) ($r['title'] ?? '')]];
    }
    $actId = safe_int($q['act_id'] ?? 0); $mediaId = safe_int($q['media_id'] ?? 0);
    $info = txi_reg_info($pdo, $actId, $mediaId);
    $ids = [];
    if ($actId && txi_act_row($pdo, $actId)) { $ids = txp2_register_ids($pdo, $actId); }
    elseif (!empty($info['recueil'])) { $ids = array_map(static fn($a) => (int) $a['id'], recueil_sens_acts($pdo, [(int) $info['recueil']])); }
    $key = (string) ($info['reg_key'] ?? '');
    if ($key === '' && !empty($info['recueil'])) { $key = 'r:' . (int) $info['recueil']; }
    if ($key === '' && $actId) { $key = 'a:' . $actId; }
    $act = $actId ? txi_act_row($pdo, $actId) : null;
    return ['ids' => $ids, 'reg_key' => $key, 'title' => atr_kiosk() ? '' : (string) ($info['title'] ?: ($act['data']['reg']['register'] ?? '')), 'recueil' => (int) ($info['recueil'] ?? 0),
        'texts' => [(string) ($act['place'] ?? ''), (string) ($act['data']['reg']['register'] ?? ''), (string) ($info['title'] ?? '')]];
}

/** les lignes des actes (sans leur texte) : id, kind, date_text, place, title, data */
function atr_rows(PDO $pdo, array $ids): array
{
    $out = [];
    foreach (array_chunk(array_values(array_unique(array_map('intval', $ids))), 400) as $chunk) {
        $s = $pdo->prepare('SELECT id, title, kind, media_id, date_text, place, data_json FROM act_transcriptions WHERE id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ') ORDER BY id');
        $s->execute($chunk);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $r['data'] = json_decode((string) $r['data_json'], true) ?: []; unset($r['data_json']); $out[(int) $r['id']] = $r; }
    }
    return $out;
}

/** le numéro du département d'un registre : un « (18) », un nom de département, ou un lieu de la base au même nom */
function atr_dept(PDO $pdo, array $texts): string
{
    $codes = world_dept_codes();
    foreach ($texts as $t) {
        $t = (string) $t; if (trim($t) === '') { continue; }
        if (preg_match('/\((97\d|2[AB]|\d{2})\)/i', $t, $m)) { return strtoupper($m[1]); }
        foreach (preg_split('/[,;()\/]+/u', $t) ?: [] as $part) { $f = world_fold($part); if ($f !== '' && isset($codes[$f])) { return $codes[$f]; } }
    }
    $s = $pdo->prepare("SELECT * FROM places WHERE name = ? COLLATE NOCASE OR name LIKE ? COLLATE NOCASE ORDER BY id LIMIT 5");
    foreach ($texts as $t) {
        foreach (array_slice(preg_split('/[,;()]+/u', (string) $t) ?: [], 0, 3) as $part) {
            $part = trim((string) preg_replace('/^(?:BMS|GG|EC|NMD|registre|paroisse(?: de)?|commune(?: de)?)\s+/iu', '', trim($part)));
            $part = trim((string) preg_replace('/\s+\d{3,4}(?:\s*-\s*\d{2,4})?$/u', '', $part));
            if (mb_strlen($part) < 3) { continue; }
            $s->execute([$part, $part . ',%']);
            foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $pl) { if (($d = world_place_dept($pl)) !== '') { return $d; } }
        }
    }
    return '';
}

/** les événements connus de l'app (crises : épidémie, famine, hiver, guerre, crise) qui touchent la France ou ce département, cette année-là */
function atr_events(PDO $pdo, int $year, string $dept): array
{
    $where = ['france' => true, 'depts' => $dept !== '' ? [$dept => true] : [], 'texts' => []];
    $out = [];
    $cats = world_events_bundled()['cats'] ?? [];
    foreach (array_merge(world_events_bundled()['events'], world_own_as_events($pdo)) as $e) {
        if ((int) $e['from'] > $year || (int) $e['to'] < $year) { continue; }
        if (!in_array((string) $e['cat'], ATR_CRISIS, true)) { continue; }
        if (!empty($e['own']) && ($e['reach'] ?? '') === 'commune') { $hit = $dept !== '' && ($e['dept'] ?? '') === $dept ? 'local' : ''; }
        else { $hit = world_scope_hit((string) $e['scope'], $where); }
        if ($hit !== 'france' && $hit !== 'local') { continue; } // la France ou le département : pas l'Europe ni le monde
        $out[] = ['id' => (string) $e['id'], 'title' => (string) $e['title'], 'cat' => (string) $e['cat'], 'icon' => (string) ($cats[$e['cat']]['icon'] ?? '📌'), 'from' => (int) $e['from'], 'to' => (int) $e['to'],
            'scope' => $hit === 'local' ? ($dept !== '' ? $dept : (string) $e['scope']) : 'France', 'local' => $hit === 'local', 'quand' => (string) ($e['quand'] ?? ''), 'url' => (string) ($e['url'] ?? ''), 'src' => (string) ($e['src'] ?? ''), 'own' => !empty($e['own'])];
    }
    usort($out, static fn($a, $b) => [$b['local'] ? 1 : 0, ($a['to'] - $a['from'])] <=> [$a['local'] ? 1 : 0, ($b['to'] - $b['from'])]); // le local d'abord, puis le plus court
    return array_slice($out, 0, 3);
}

function atr_marks(PDO $pdo, string $key): array
{
    if ($key === '') { return []; }
    $s = $pdo->prepare('SELECT id, year, kind, event_id, text FROM atelier_registre_marks WHERE reg_key=? ORDER BY id'); $s->execute([$key]);
    return array_map(static fn($r) => ['id' => (int) $r['id'], 'year' => (int) $r['year'], 'kind' => (string) $r['kind'], 'event_id' => (string) $r['event_id'], 'text' => (string) $r['text']], $s->fetchAll(PDO::FETCH_ASSOC));
}

/** la médiane d'une liste de nombres */
function atr_median(array $v): float { sort($v); $n = count($v); if (!$n) { return 0.0; } return $n % 2 ? (float) $v[intdiv($n, 2)] : ($v[$n / 2 - 1] + $v[$n / 2]) / 2; }

/**
 * Les courbes et les pics d'une liste d'actes. $dept : pour les événements ; $marks : les notes et les « Pas ça » du registre.
 * Pic d'une année : sépultures ≥ 2 × la médiane des années (au moins 3 années avec des sépultures, et 5 sépultures au moins) ;
 * pic d'un mois : sépultures ≥ 3 × la moyenne des mois (et 4 au moins).
 */
function atr_compute(PDO $pdo, array $rows, string $dept, array $marks): array
{
    $byYear = []; $byMonth = []; $moy = []; $tot = ['b' => 0, 'm' => 0, 's' => 0, 'o' => 0]; $nodate = 0; $nomonth = 0;
    foreach ($rows as $r) {
        $k = atr_series((string) $r['kind']) ?: 'o';
        $tot[$k]++;
        [$y, $mo] = atr_date((string) $r['date_text']);
        if (!$y) { $nodate++; continue; }
        $byYear[$y] ??= ['b' => 0, 'm' => 0, 's' => 0, 'o' => 0]; $byYear[$y][$k]++;
        if ($mo) {
            $ym = sprintf('%04d-%02d', $y, $mo);
            $byMonth[$ym] ??= ['b' => 0, 'm' => 0, 's' => 0, 'o' => 0]; $byMonth[$ym][$k]++;
            $moy[$mo] ??= ['b' => 0, 'm' => 0, 's' => 0, 'o' => 0]; $moy[$mo][$k]++;
        } else { $nomonth++; }
    }
    ksort($byYear); ksort($byMonth); ksort($moy);
    $years = array_keys($byYear); $gaps = [];
    if (count($years) >= 2 && max($years) - min($years) <= 400) {
        $run = null;
        for ($y = min($years); $y <= max($years); $y++) {
            if (!isset($byYear[$y])) { $run = $run ? [$run[0], $y] : [$y, $y]; continue; }
            if ($run) { $gaps[] = $run; $run = null; }
        }
    }
    // l'habitude : la médiane des années qui ont des sépultures ; la moyenne des mois des années couvertes
    $sy = array_values(array_filter(array_map(static fn($k) => $k['s'], $byYear)));
    $usualY = count($sy) >= 3 ? atr_median($sy) : 0.0;
    $monthsCovered = max(1, count(array_filter($byYear, static fn($k) => $k['s'] > 0)) * 12);
    $usualM = array_sum(array_map(static fn($k) => $k['s'], $byYear)) / $monthsCovered;
    $monthPeaks = [];
    if ($usualM > 0) {
        foreach ($byMonth as $ym => $k) { if ($k['s'] >= 4 && $k['s'] >= 3 * $usualM) { $monthPeaks[$ym] = ['ym' => $ym, 'year' => (int) substr($ym, 0, 4), 'month' => (int) substr($ym, 5, 2), 'n' => $k['s'], 'usual' => round($usualM, 1)]; } }
    }
    $peakYears = [];
    if ($usualY > 0) { foreach ($byYear as $y => $k) { if ($k['s'] >= 5 && $k['s'] >= 2 * $usualY) { $peakYears[$y] = true; } } }
    foreach ($monthPeaks as $mp) { $peakYears[$mp['year']] = $peakYears[$mp['year']] ?? false; } // une année avec un mois très fort est aussi à regarder
    $notes = []; $nos = [];
    foreach ($marks as $mk) { if ($mk['kind'] === 'note') { $notes[$mk['year']][] = $mk; } elseif ($mk['kind'] === 'no') { $nos[$mk['year']][$mk['event_id']] = $mk['id']; } }
    $peaks = [];
    foreach ($peakYears as $y => $byYearRule) {
        $n = $byYear[$y]['s'] ?? 0;
        // le plus fort : la suite de mois de cette année la plus chargée (chaque mois au moins 2 fois la moyenne)
        $best = null; $run = null;
        for ($m = 1; $m <= 13; $m++) {
            $v = $m <= 12 ? ($byMonth[sprintf('%04d-%02d', $y, $m)]['s'] ?? 0) : 0;
            if ($m <= 12 && $usualM > 0 && $v >= 2 * $usualM && $v > 0) { $run = $run ? [$run[0], $m, $run[2] + $v] : [$m, $m, $v]; continue; }
            if ($run && (!$best || $run[2] > $best[2])) { $best = $run; }
            $run = null;
        }
        $events = array_values(array_filter(atr_events($pdo, $y, $dept), static fn($e) => !isset($nos[$y][$e['id']])));
        $peaks[] = ['year' => $y, 'n' => $n, 'usual' => $usualY > 0 ? round($usualY, 1) : round($usualM * 12, 1), 'ratio' => $usualY > 0 ? round($n / $usualY, 1) : 0, 'by_year' => $byYearRule,
            'best' => $best ? ['from' => $best[0], 'to' => $best[1], 'n' => $best[2], 'months' => $best[1] - $best[0] + 1] : null,
            'months' => array_values(array_filter($monthPeaks, static fn($mp) => $mp['year'] === $y)), 'events' => $events,
            'dismissed' => array_keys($nos[$y] ?? []), 'notes' => $notes[$y] ?? [], 'next' => $byYear[$y + 1]['s'] ?? 0];
    }
    usort($peaks, static fn($a, $b) => $a['year'] <=> $b['year']);
    return ['acts' => count($rows), 'totals' => $tot, 'years' => $years ? [min($years), max($years)] : [], 'by_year' => (object) $byYear, 'by_month' => (object) $byMonth, 'moy' => (object) $moy,
        'gaps' => $gaps, 'usual' => ['year' => round($usualY, 1), 'month' => round($usualM, 2)], 'peaks' => array_slice($peaks, 0, 30), 'month_peaks' => array_values($monthPeaks),
        'notes' => (object) array_map(static fn($l) => array_map(static fn($x) => ['id' => $x['id'], 'text' => $x['text']], $l), $notes), 'nodate' => $nodate, 'nomonth' => $nomonth, 'dept' => $dept];
}

/** GET stats {act_id, media_id | recueil} */
function atr_stats(PDO $pdo, array $q): array
{
    $sc = atr_scope($pdo, $q);
    $rows = atr_rows($pdo, $sc['ids']);
    $dept = atr_dept($pdo, array_merge($sc['texts'], array_slice(array_column($rows, 'place'), 0, 20)));
    return ['title' => $sc['title'], 'reg_key' => $sc['reg_key'], 'recueil' => $sc['recueil'], 'readonly' => atr_kiosk()] + atr_compute($pdo, $rows, $dept, atr_marks($pdo, $sc['reg_key']));
}

/** GET acts {…, year, month, series} → les actes d'une année (ou d'un mois), pas nommés quand ils touchent une fiche vivante ou confidentielle en consultation */
function atr_acts(PDO $pdo, array $q): array
{
    $sc = atr_scope($pdo, $q);
    $y = safe_int($q['year'] ?? 0); $mo = safe_int($q['month'] ?? 0); $series = (string) ($q['series'] ?? '');
    $out = [];
    foreach (atr_rows($pdo, $sc['ids']) as $r) {
        [$yy, $mm, $dd] = atr_date((string) $r['date_text']);
        if ($y && $yy !== $y) { continue; }
        if ($mo && $mm !== $mo) { continue; }
        if (in_array($series, ['b', 'm', 's'], true) && atr_series((string) $r['kind']) !== $series) { continue; }
        $shown = tx4b_shown($pdo, (int) $r['id']);
        $out[] = ['id' => (int) $r['id'], 'title' => $shown ? ((string) $r['title'] ?: 'Acte sans titre') : 'Acte confidentiel', 'hidden' => !$shown, 'date_text' => $shown ? (string) $r['date_text'] : (string) $yy,
            'kind' => (string) $r['kind'], 'sort' => sprintf('%04d%02d%02d', $yy, $mm, $dd)];
        if (count($out) >= 2000) { break; }
    }
    usort($out, static fn($a, $b) => [$a['sort'], $a['id']] <=> [$b['sort'], $b['id']]);
    return ['items' => $out, 'readonly' => atr_kiosk()];
}

/** POST mark {act_id|recueil, year, kind: note|no, event_id, text} → {id} ; mark_delete {id} → {row} (pour ↶ Annuler) */
function atr_mark(PDO $pdo, array $p): array
{
    $sc = atr_scope($pdo, $p);
    if ($sc['reg_key'] === '') { throw new LcndaBadInput(i18n_t('Cet acte ne vient pas d’un registre (recueil ou vues en ligne).')); }
    $y = safe_int($p['year'] ?? 0); if ($y < 1000 || $y > 2100) { throw new LcndaBadInput(i18n_t('Donne l’année de l’événement (entre 1000 et 2100).')); }
    $kind = ($p['kind'] ?? '') === 'no' ? 'no' : 'note';
    $text = atr_text($p['text'] ?? '', 300); $ev = atr_text($p['event_id'] ?? '', 40);
    if ($kind === 'note' && $text === '') { throw new LcndaBadInput(i18n_t('Écris la remarque.')); }
    $n = $pdo->prepare('SELECT count(*) FROM atelier_registre_marks WHERE reg_key=?'); $n->execute([$sc['reg_key']]);
    if ((int) $n->fetchColumn() >= 2000) { throw new LcndaBadInput(i18n_t('Trop de remarques sur ce registre.')); }
    $pdo->prepare('INSERT INTO atelier_registre_marks(reg_key, year, kind, event_id, text) VALUES(?,?,?,?,?)')->execute([$sc['reg_key'], $y, $kind, $ev, $text]);
    return ['id' => (int) $pdo->lastInsertId(), 'reg_key' => $sc['reg_key']];
}

function atr_mark_delete(PDO $pdo, array $p): array
{
    $id = safe_int($p['id'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM atelier_registre_marks WHERE id=?'); $s->execute([$id]); $row = $s->fetch(PDO::FETCH_ASSOC);
    if (!$row) { throw new LcndaBadInput(i18n_t('Remarque introuvable.')); }
    $pdo->prepare('DELETE FROM atelier_registre_marks WHERE id=?')->execute([$id]);
    return ['row' => ['year' => (int) $row['year'], 'kind' => (string) $row['kind'], 'event_id' => (string) $row['event_id'], 'text' => (string) $row['text'], 'reg_key' => (string) $row['reg_key']]];
}

/* ═════════ 🗺 Les lieux de l'acte sur la carte ═════════ */

function atr_place_key(string $name): string { return txi_norm((string) preg_replace('/^(?:Sainct|St)\b/u', 'Saint', trim(explode(',', $name)[0]))); }

/** GET places {names: "a|b|c", act_place} → {places: {nom: {id, name, lat, lon} | null}, act: {…} | null} */
function atr_places(PDO $pdo, array $q): array
{
    $names = array_slice(array_values(array_filter(array_map(static fn($s) => atr_text($s, 120), explode('|', (string) ($q['names'] ?? ''))))), 0, 40);
    $actPlace = atr_text($q['act_place'] ?? '', 160);
    $alias = $pdo->prepare('SELECT place_id FROM atelier_place_alias WHERE name_key=?');
    $byId = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE id=?');
    $byName = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE (name = ? COLLATE NOCASE OR name LIKE ? COLLATE NOCASE) ORDER BY (latitude IS NULL), id LIMIT 20');
    $find = static function (string $name) use ($alias, $byId, $byName): ?array {
        $key = atr_place_key($name); if ($key === '') { return null; }
        $alias->execute([$key]); $pid = (int) $alias->fetchColumn();
        $row = null;
        if ($pid) { $byId->execute([$pid]); $row = $byId->fetch(PDO::FETCH_ASSOC) ?: null; }
        if (!$row) {
            $first = trim(explode(',', $name)[0]);
            $byName->execute([$first, $first . ',%']);
            foreach ($byName->fetchAll(PDO::FETCH_ASSOC) as $r) { if (atr_place_key((string) $r['name']) === $key) { $row = $r; break; } }
        }
        if (!$row) { return null; }
        $lat = is_numeric($row['latitude']) ? (float) $row['latitude'] : null; $lon = is_numeric($row['longitude']) ? (float) $row['longitude'] : null;
        return ['id' => (int) $row['id'], 'name' => (string) $row['name'], 'lat' => $lat, 'lon' => $lon, 'alias' => $pid > 0];
    };
    $out = [];
    foreach ($names as $n) { $out[$n] = $find($n); }
    return ['places' => (object) $out, 'act' => $actPlace !== '' ? $find($actPlace) : null, 'readonly' => atr_kiosk()];
}

/** POST place_alias {name, place_id} → {prev} ; place_id 0 : retiré */
function atr_place_alias(PDO $pdo, array $p): array
{
    $name = atr_text($p['name'] ?? '', 120); $key = atr_place_key($name);
    if ($key === '') { throw new LcndaBadInput(i18n_t('Lieu introuvable.')); }
    $s = $pdo->prepare('SELECT place_id FROM atelier_place_alias WHERE name_key=?'); $s->execute([$key]); $prev = (int) $s->fetchColumn();
    $pid = safe_int($p['place_id'] ?? 0);
    if ($pid) {
        if (!record_exists($pdo, 'places', $pid)) { throw new LcndaBadInput(i18n_t('Lieu introuvable.')); }
        $pdo->prepare('INSERT INTO atelier_place_alias(name_key, name, place_id) VALUES(?,?,?) ON CONFLICT(name_key) DO UPDATE SET name=excluded.name, place_id=excluded.place_id')->execute([$key, $name, $pid]);
    } else { $pdo->prepare('DELETE FROM atelier_place_alias WHERE name_key=?')->execute([$key]); }
    return ['prev' => $prev];
}

/* ═════════ 📒 Le répertoire des notaires ═════════ */

const ATR_NATURES = ['contrat de mariage' => 'Contrat de mariage', 'testament' => 'Testament', 'bail a ferme' => 'Bail à ferme', 'bail' => 'Bail', 'vente' => 'Vente', 'inventaire' => 'Inventaire',
    'quittance' => 'Quittance', 'partage' => 'Partage', 'obligation' => 'Obligation', 'donation' => 'Donation', 'procuration' => 'Procuration', 'echange' => 'Échange', 'cession' => 'Cession',
    'transaction' => 'Transaction', 'acquet' => 'Vente', 'constitution de rente' => 'Constitution de rente', 'accord' => 'Accord'];

/** « Vente d'un pré », « contrat de mariage » → la nature rangée (« Vente », « Contrat de mariage »), sinon le texte lui-même */
function atr_nature(string $v): string
{
    $f = txi_norm($v);
    foreach (ATR_NATURES as $k => $label) { if ($f !== '' && preg_match('/\b' . preg_quote($k, '/') . '\b/', $f)) { return $label; } }
    return $f === '' ? '' : mb_strtoupper(mb_substr(trim($v), 0, 1)) . mb_substr(trim($v), 1, 40);
}

/** « Me Pierre DURAND, notaire royal à Saint-Aubin » → [nom à montrer, nom de famille] */
function atr_notary_name(string $v): array
{
    $v = trim((string) preg_replace('/\s+/u', ' ', $v));
    $v = trim((string) preg_replace('/^(?:par-?devant|devant)\s+/iu', '', $v));
    $v = trim((string) preg_replace('/^(?:ma[iî]tre|me|m\.e|m\.?\s*e|sieur|sr)\.?\s+/iu', '', $v));
    $v = trim(preg_split('/\s*(?:,|\bnotaire\b|\bnot\.|\btabellion\b|\bgarde-?notes?\b|\bdemeurant\b|\bresidant\b|\brésidant\b)/iu', $v)[0] ?? '');
    if ($v === '') { return ['', '']; }
    [$sur, $giv] = txp2_split_name($v);
    if ($sur === '') { $w = explode(' ', $v); $sur = (string) end($w); }
    $show = trim($giv . ' ' . mb_strtoupper($sur));
    return [$show, txi_norm($sur)];
}

/** la commune d'un notaire : « notaire à Puy-Durand », la case Lieu, le lieu de l'acte */
function atr_notary_place(string $notaire, string $lieu, string $place): string
{
    if (preg_match('/\b(?:à|a|en|de)\s+([\p{Lu}][\p{L}\'’ -]{2,60})$/u', trim($notaire), $m)) { return trim($m[1]); }
    $x = trim(explode(',', $lieu !== '' ? $lieu : $place)[0]);
    return $x;
}

function atr_notary_aliases(PDO $pdo): array
{
    $out = []; foreach ($pdo->query('SELECT alias_key, target_key FROM atelier_notary_alias') as $r) { $out[(string) $r['alias_key']] = (string) $r['target_key']; }
    return $out;
}

/** une clé suivie à travers les fusions (au plus 20 pas) */
function atr_resolve(array $alias, string $k): string { $seen = 0; while (isset($alias[$k]) && $alias[$k] !== $k && $seen++ < 20) { $k = $alias[$k]; } return $k; }

/** l'état d'un acte : relu (checked, done, ou ✅ relu), à relire, en cours, à faire */
function atr_state(array $a, string $review): string
{
    $st = (string) ($a['data']['status'] ?? '');
    if ($review === 'done' || in_array($st, ['checked', 'done'], true)) { return 'relu'; }
    if ($review === 'ask') { return 'arelire'; }
    return $st === 'todo' ? 'afaire' : 'encours';
}

/** les personnes reliées vivantes ou confidentielles : [id => true] */
function atr_hidden_people(PDO $pdo): array
{
    $hasPriv = (bool) $pdo->query("SELECT count(*) FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    $out = []; foreach ($pdo->query("SELECT id FROM persons WHERE living_status='living'" . ($hasPriv ? ' OR COALESCE(is_private,0)=1' : '')) as $r) { $out[(int) $r['id']] = true; }
    return $out;
}

/**
 * GET notaires → {notaries: [{key, name, names (façons d'écrire), place, from, to, count, natures: {…}, acts: [{id, date, sort, nature, parties, prix, cote, vue, state, rep}]}], unknown: […]}
 * Le même notaire : même nom de famille et même commune ; « ⤵ Fusionner » relie deux clés à la main (atelier_notary_alias).
 */
function atr_notaires(PDO $pdo): array
{
    $alias = atr_notary_aliases($pdo);
    $hidden = atr_hidden_people($pdo); $kiosk = atr_kiosk();
    $s = $pdo->query("SELECT t.id, t.title, t.kind, t.media_id, t.date_text, t.place, t.body, t.data_json, COALESCE(r.state, '') AS rv FROM act_transcriptions t LEFT JOIN act_tx_reviews r ON r.act_id=t.id
        WHERE t.kind IN ('notarial', 'repertoire') ORDER BY t.id LIMIT 5000");
    $groups = []; $unknown = []; $linked = [];
    $add = static function (string $key, string $show, string $place, array $row) use (&$groups) {
        $g = &$groups[$key];
        if (!$g) { $g = ['key' => $key, 'name' => $show, 'names' => [], 'place' => $place, 'from' => 0, 'to' => 0, 'count' => 0, 'natures' => [], 'acts' => [], 'keys' => []]; }
        if ($show !== '' && !in_array($show, $g['names'], true)) { $g['names'][] = $show; }
        if (mb_strlen($show) > mb_strlen($g['name'])) { $g['name'] = $show; } // la forme la plus complète (« Pierre DURAND » plutôt que « DURAND »)
        if ($g['place'] === '' && $place !== '') { $g['place'] = $place; }
        $g['acts'][] = $row; $g['count']++;
        if ($row['nature'] !== '') { $g['natures'][$row['nature']] = ($g['natures'][$row['nature']] ?? 0) + 1; }
        if ($row['year']) { $g['from'] = $g['from'] ? min($g['from'], $row['year']) : $row['year']; $g['to'] = max($g['to'], $row['year']); }
        unset($g);
    };
    $all = $s->fetchAll(PDO::FETCH_ASSOC);
    foreach ($all as $r) { $d = json_decode((string) $r['data_json'], true) ?: []; foreach ((array) ($d['gabarit']['lines'] ?? []) as $l) { if (is_array($l) && safe_int($l['link'] ?? 0) > 0) { $linked[safe_int($l['link'])] = true; } } }
    foreach ($all as $r) {
        $d = json_decode((string) $r['data_json'], true) ?: []; $a = ['id' => (int) $r['id'], 'data' => $d];
        $priv = false; foreach ((array) ($d['people'] ?? []) as $p) { if (is_array($p) && isset($hidden[(int) ($p['person_id'] ?? 0)])) { $priv = true; break; } }
        if ($kiosk && !$priv) { $priv = !tx4b_shown($pdo, (int) $r['id']); }
        $f = []; foreach ((array) ($d['gabarit']['fields'] ?? []) as $k => $x) { if (is_array($x) && trim((string) ($x['v'] ?? '')) !== '') { $f[(string) $k] = trim((string) $x['v']); } }
        $notaire = $f['notaire'] ?? '';
        if ($notaire === '' && preg_match('/\b(?:par-?devant|devant)\s+((?:ma[iî]tre|Me|M\.?e)\s+[^,.;\n]{3,60})/iu', (string) $r['body'], $m)) { $notaire = $m[1]; }
        [$show, $sur] = atr_notary_name($notaire);
        $place = atr_notary_place($notaire, $f['lieu'] ?? '', (string) $r['place']);
        $reg = is_array($d['reg'] ?? null) ? $d['reg'] : [];
        $vue = !empty($reg['view']) ? (string) $reg['view'] : '';
        $state = atr_state($a, (string) $r['rv']);
        $key = $sur !== '' ? atr_resolve($alias, $sur . '|' . txi_norm($place)) : '';
        if ($r['kind'] === 'repertoire') {
            // 📒 les lignes du répertoire d'un notaire : seulement celles dont la minute n'est pas transcrite (sinon la minute est déjà là)
            foreach (array_slice((array) ($d['gabarit']['lines'] ?? []), 0, 300) as $i => $l) {
                if (!is_array($l) || safe_int($l['link'] ?? 0) > 0) { continue; }
                $date = trim((string) ($l['date'] ?? '')); [$y, $mo, $dd] = atr_date($date);
                if ($date === '' && trim((string) ($l['parties'] ?? '')) === '') { continue; }
                $row = ['id' => (int) $r['id'], 'line' => $i + 1, 'date' => $priv ? (string) ($y ?: '') : $date, 'year' => $y, 'sort' => sprintf('%04d%02d%02d', $y, $mo, $dd), 'nature' => atr_nature((string) ($l['nature'] ?? '')),
                    'parties' => $priv ? '' : trim((string) ($l['parties'] ?? '')), 'prix' => $priv ? '' : trim((string) ($l['droit'] ?? '')), 'cote' => (string) ($reg['cote'] ?? ''), 'vue' => $vue, 'state' => 'rep', 'rep' => true, 'hidden' => $priv, 'num' => (string) ($l['num'] ?? '')];
                if ($key === '') { $unknown[] = $row; } else { $add($key, $show, $place, $row); }
            }
            continue;
        }
        [$y, $mo, $dd] = atr_date((string) $r['date_text'] ?: ($f['date'] ?? ''));
        $row = ['id' => (int) $r['id'], 'line' => 0, 'date' => $priv ? (string) ($y ?: '') : ((string) $r['date_text'] ?: ($f['date'] ?? '')), 'year' => $y, 'sort' => sprintf('%04d%02d%02d', $y, $mo, $dd),
            'nature' => atr_nature($f['sorte'] ?? (preg_match('/\b(vente|contrat de mariage|testament|bail(?: à ferme)?|partage|inventaire|quittance|obligation|donation|procuration|cession|échange|transaction)\b/iu', (string) $r['body'], $m) ? $m[1] : '')),
            'parties' => $priv ? '' : ($f['parties'] ?? ''), 'prix' => $priv ? '' : ($f['prix'] ?? ''), 'cote' => (string) ($reg['cote'] ?? ''), 'vue' => $vue, 'state' => $state, 'rep' => false, 'hidden' => $priv,
            'title' => $priv ? '' : (string) $r['title']];
        if ($key === '') { $unknown[] = $row; } else { $add($key, $show, $place, $row); }
    }
    foreach ($groups as &$g) { usort($g['acts'], static fn($a, $b) => [$a['sort'], $a['id'], $a['line']] <=> [$b['sort'], $b['id'], $b['line']]); arsort($g['natures']); $g['natures'] = (object) $g['natures']; }
    unset($g);
    $list = array_values($groups);
    usort($list, static fn($a, $b) => [$b['count'], $a['name']] <=> [$a['count'], $b['name']]);
    return ['notaries' => $list, 'unknown' => $unknown, 'readonly' => $kiosk];
}

/** POST notary_merge {from, into} → {prev: la cible d'avant} ; into '' : la fusion est défaite */
function atr_notary_merge(PDO $pdo, array $p): array
{
    $from = atr_text($p['from'] ?? '', 200); $into = atr_text($p['into'] ?? '', 200);
    if ($from === '' || !str_contains($from, '|')) { throw new LcndaBadInput(i18n_t('Notaire introuvable.')); }
    $s = $pdo->prepare('SELECT target_key FROM atelier_notary_alias WHERE alias_key=?'); $s->execute([$from]); $prev = (string) ($s->fetchColumn() ?: '');
    if ($into === '' || $into === $from) { $pdo->prepare('DELETE FROM atelier_notary_alias WHERE alias_key=?')->execute([$from]); return ['prev' => $prev]; }
    if (!str_contains($into, '|') || atr_resolve(atr_notary_aliases($pdo), $into) === $from) { throw new LcndaBadInput(i18n_t('Notaire introuvable.')); }
    $pdo->prepare('INSERT INTO atelier_notary_alias(alias_key, target_key) VALUES(?,?) ON CONFLICT(alias_key) DO UPDATE SET target_key=excluded.target_key')->execute([$from, $into]);
    return ['prev' => $prev];
}

/** les noms de famille d'une case « Parties » (mots en capitales, sinon le dernier mot de chaque nom) */
function atr_surnames(string $v): array
{
    $out = [];
    foreach (preg_split('/\s*(?:,|;|\bet\b|\bà\b|–|-\s)\s*/u', $v) ?: [] as $part) { [$sur] = txp2_split_name($part); $f = txi_norm($sur); if (mb_strlen($f) >= 3) { $out[$f] = true; } }
    return array_keys($out);
}

/** GET rep_match {act_id, date, parties} → {items: [{id, title, date, cote, vue, score}]} : la minute transcrite d'une ligne de répertoire (même date, mêmes parties) */
function atr_rep_match(PDO $pdo, array $q): array
{
    $actId = safe_int($q['act_id'] ?? 0);
    [$y, $mo, $dd] = atr_date(atr_text($q['date'] ?? '', 120));
    $sur = atr_surnames(atr_text($q['parties'] ?? '', 300));
    if (!$y) { return ['items' => []]; }
    $s = $pdo->prepare("SELECT id, title, date_text, data_json FROM act_transcriptions WHERE kind='notarial' AND id<>? AND date_text LIKE ? LIMIT 400"); $s->execute([$actId, '%' . $y . '%']);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        [$yy, $mm, $d2] = atr_date((string) $r['date_text']);
        if ($yy !== $y || ($mo && $mm && $mm !== $mo) || ($dd && $d2 && $dd !== $d2)) { continue; }
        $d = json_decode((string) $r['data_json'], true) ?: [];
        $hay = txi_norm(((string) ($d['gabarit']['fields']['parties']['v'] ?? '')) . ' ' . (string) $r['title'] . ' ' . implode(' ', array_map(static fn($p) => is_array($p) ? (string) ($p['name'] ?? '') : '', (array) ($d['people'] ?? []))));
        $hit = count(array_filter($sur, static fn($w) => preg_match('/\b' . preg_quote($w, '/') . '\b/', $hay)));
        if ($sur && !$hit) { continue; }
        $shown = tx4b_shown($pdo, (int) $r['id']);
        $out[] = ['id' => (int) $r['id'], 'title' => $shown ? ((string) $r['title'] ?: 'Acte sans titre') : 'Acte confidentiel', 'date' => $shown ? (string) $r['date_text'] : (string) $yy,
            'cote' => (string) ($d['reg']['cote'] ?? ''), 'vue' => (string) ($d['reg']['view'] ?? ''), 'score' => $hit * 10 + ($mo && $mm === $mo ? 2 : 0) + ($dd && $d2 === $dd ? 1 : 0)];
    }
    usort($out, static fn($a, $b) => $b['score'] <=> $a['score'] ?: $a['id'] <=> $b['id']);
    return ['items' => array_slice($out, 0, 5)];
}

/** les actes notariés d'un notaire (clé), pour le filtre « Notaire » de la liste des transcriptions */
function atr_notary_act_ids(PDO $pdo, string $key): array
{
    atelier_registre_ensure($pdo);
    foreach (atr_notaires($pdo)['notaries'] as $g) { if ($g['key'] === $key) { return array_values(array_unique(array_map(static fn($a) => (int) $a['id'], $g['acts']))); } }
    return [];
}

/** pour « Filtrer ▾ → Notaire » : [[clé, nom, nombre]] */
function atr_notary_options(PDO $pdo): array
{
    atelier_registre_ensure($pdo);
    $n = (int) $pdo->query("SELECT count(*) FROM act_transcriptions WHERE kind IN ('notarial','repertoire')")->fetchColumn();
    if (!$n) { return []; }
    return array_map(static fn($g) => [$g['key'], $g['name'] . ($g['place'] !== '' ? ' (' . $g['place'] . ')' : ''), $g['count']], array_slice(atr_notaires($pdo)['notaries'], 0, 200));
}

/* ═════════ 📋 Le relevé d'un registre : est-il prêt ? ═════════ */

/** GET ready {scope: register|recueil|all|act, act_id, recueil} → {acts, views_total, views_todo, next_view, unreviewed: [{id, title}], nodate, noname} */
function atr_ready(PDO $pdo, array $q): array
{
    $scope = (string) ($q['scope'] ?? 'register'); $actId = safe_int($q['act_id'] ?? 0); $rid = safe_int($q['recueil'] ?? 0);
    $ids = match ($scope) { 'recueil' => array_map(static fn($a) => (int) $a['id'], recueil_sens_acts($pdo, [$rid])), 'register' => txp2_register_ids($pdo, $actId), 'all' => array_keys(txp2_all_acts($pdo)), default => $actId ? [$actId] : [] };
    $rows = atr_rows($pdo, $ids);
    $rv = [];
    if ($rows) { $s = $pdo->query('SELECT act_id, state FROM act_tx_reviews WHERE act_id IN (' . implode(',', array_keys($rows)) . ')'); foreach ($s->fetchAll(PDO::FETCH_NUM) as [$id, $st]) { $rv[(int) $id] = (string) $st; } }
    $unrev = []; $nodate = []; $noname = [];
    foreach ($rows as $id => $r) {
        $shown = tx4b_shown($pdo, $id); $t = $shown ? ((string) $r['title'] ?: 'Acte sans titre') : 'Acte confidentiel';
        if (atr_state($r, $rv[$id] ?? '') !== 'relu') { $unrev[] = ['id' => $id, 'title' => $t, 'hidden' => !$shown]; }
        if (!atr_date((string) $r['date_text'])[0]) { $nodate[] = ['id' => $id, 'title' => $t, 'hidden' => !$shown]; }
        $line = txp2_releve_row($r + ['kind' => $r['kind']]);
        if (trim($line['nom'] . $line['prenom']) === '') { $noname[] = ['id' => $id, 'title' => $t, 'hidden' => !$shown]; }
    }
    $out = ['acts' => count($rows), 'unreviewed' => array_slice($unrev, 0, 300), 'n_unreviewed' => count($unrev), 'nodate' => array_slice($nodate, 0, 300), 'n_nodate' => count($nodate),
        'noname' => array_slice($noname, 0, 300), 'n_noname' => count($noname), 'views_total' => 0, 'views_todo' => 0, 'next_view' => null];
    // les vues du registre (recueil ou vues en ligne) qui n'ont encore aucun acte
    $reg = null;
    if ($scope === 'recueil' && $rid) {
        $pages = array_map('intval', $pdo->query('SELECT id FROM recueil_pages WHERE recueil_id=' . $rid . ' ORDER BY position, id')->fetchAll(PDO::FETCH_COLUMN));
        $views = []; foreach (array_slice($pages, 0, 5000) as $j => $pg) { $m = txi_page_media($pdo, $pg); $views[] = ['view' => $j + 1, 'media_id' => $m, 'acts' => $m ? txi_acts_on($pdo, $m) : []]; }
        $reg = ['total' => count($pages), 'views' => $views];
    } elseif ($scope === 'register' && $actId) {
        $R = tx4b_register($pdo, $actId, 0);
        if ($R['register']) { $reg = ['total' => (int) $R['total'], 'views' => $R['views']]; }
    }
    if ($reg) {
        $todo = array_values(array_filter($reg['views'], static fn($v) => empty($v['acts'])));
        $out['views_total'] = $reg['total']; $out['views_todo'] = count($todo) + max(0, $reg['total'] - count($reg['views']));
        foreach ($todo as $v) { if (!empty($v['media_id'])) { $fn = $pdo->prepare('SELECT filename FROM media WHERE id=?'); $fn->execute([(int) $v['media_id']]); $out['next_view'] = ['view' => (int) $v['view'], 'media_id' => (int) $v['media_id'], 'filename' => (string) $fn->fetchColumn()]; break; } }
    }
    return $out + ['readonly' => atr_kiosk()];
}

function atelier_registre_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite || db_tables_exist($pdo, ['act_transcriptions', 'act_transcription_versions', 'act_transcription_deleted', 'act_tx_comments', 'act_tx_reviews', 'atelier_fts', 'atelier_fts_state', 'atelier_iiif_views', 'atelier_reg_models', 'atelier_notary_alias', 'atelier_place_alias', 'atelier_registre_marks'])) { atelier_registre_ensure($pdo); }
        else { db_read_shadow($pdo, 'atelier_registre_ensure'); } // 🔒 une lecture ne crée rien : sans ses tables, des tables temporaires vides (db_read_shadow), la base n’est pas touchée
        if (!$isWrite && $action === 'atelier_actes') {
            json_response(match ((string) ($_GET['op'] ?? '')) {
                'stats' => atr_stats($pdo, $_GET),
                'acts' => atr_acts($pdo, $_GET),
                'places' => atr_places($pdo, $_GET),
                'notaires' => atr_notaires($pdo),
                'rep_match' => atr_rep_match($pdo, $_GET),
                'ready' => atr_ready($pdo, $_GET),
                default => throw new LcndaBadInput(i18n_t('Demande inconnue.')),
            });
        }
        if ($isWrite && $action === 'atelier_actes_write') {
            if (atr_kiosk()) { throw new LcndaBadInput(i18n_t('Mode consultation : rien ne peut être modifié.')); }
            json_response(['result' => match ((string) ($payload['op'] ?? '')) {
                'mark' => atr_mark($pdo, $payload),
                'mark_delete' => atr_mark_delete($pdo, $payload),
                'place_alias' => atr_place_alias($pdo, $payload),
                'notary_merge' => atr_notary_merge($pdo, $payload),
                default => throw new LcndaBadInput(i18n_t('Demande inconnue.')),
            }]);
        }
        json_response(['error' => i18n_t('Demande inconnue.')], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 400);
    }
}
