<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/*
 * 🧩 Sortes de champs du lot A : réglages et valeurs nettoyés, relus côté serveur
 * (le pendant de assets/js/heritage-champs-plus-a.js ; registre : lib/champs_plus.php). Essais : tests/test-champs-plus-a.js
 *   ageat      🎂 âge à une date + naissance déduite   {y, m, d, at}
 *   dnacm      🧬 cM partagés + parenté probable       {cm, segs, longest, who, rel}      🔒 jamais en consultation
 *   physical   🧍 signalement physique                 {unit: cm | pp, cm | ft, inch, lig, hair, brows, eyes, front, nose, mouth, chin, face, skin, marks}
 *   sosanum    🔢 numéro Sosa / d'Aboville             (calculé dans le navigateur : rien n'est gardé)
 *   deadline   ⏰ échéance / rappel                    {date: AAAA-MM-JJ, what, rid}       🔒 jamais en consultation ; « fait » relu dans standalone_reminders
 *   evidence   ⚖️ qualité de la preuve                 {q, i, e, note} (mots de lib/preuve.php)
 *   oldjob     🛠️ métier                               {text, key, when} ; la définition relue dans le dictionnaire (trades_dict)
 *   titleq     🎖️ titre, qualité, fonction             {kind, text, when, ex}
 *   deathcause 🩺 cause de décès                       {text, ex: [[mot, sens]…]}
 *   countryat  🗺 pays à une date                      {place, lat, lon, date, nat, then, now}
 *   applist    📋 choix dans une liste de l'app        {k, id} ; le nom relu (event_types, menu de choix commun) : jamais « #12 »
 * 🔒 En consultation (kiosque, invité du réseau, site familial : kiosk_state) : l'ADN et les échéances ne partent pas ; un âge dont la
 * date a moins de 100 ans ne donne ni la date ni la naissance déduite (une personne peut-être vivante).
 */

const CPA_LISTS = ['event_type', 'label', 'house', 'periodical', 'employer', 'branch'];
const CPA_SIG = ['hair', 'brows', 'eyes', 'front', 'nose', 'mouth', 'chin', 'face', 'skin'];

function cpa_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** un entier positif (ou '') */
function cpa_int(mixed $v, int $max = 9999): int|string
{
    $n = champs_plus_num($v);
    return $n === null || $n < 0 ? '' : min($max, (int) $n);
}

/** un nombre positif à une décimale (ou '') */
function cpa_dec(mixed $v, float $max): float|int|string
{
    $n = champs_plus_num($v);
    if ($n === null || $n < 0) { return ''; }
    $n = round(min($max, $n), 1);
    return floor($n) === $n ? (int) $n : $n;
}

/* ═════════ 1 🎂 âge à une date ═════════ */
champs_plus_register('ageat', [
    'value' => static fn(array $f, mixed $v): array => ['y' => cpa_int(is_array($v) ? ($v['y'] ?? '') : '', 150), 'm' => cpa_int(is_array($v) ? ($v['m'] ?? '') : '', 11), 'd' => cpa_int(is_array($v) ? ($v['d'] ?? '') : '', 31),
        'at' => champs_plus_txt(is_array($v) ? ($v['at'] ?? '') : '', 60)],
    'load' => static function (array $f, mixed $v, PDO $pdo): ?array {
        if (!is_array($v)) { return null; }
        if (cpa_kiosk()) { // 🔒 une date de moins de 100 ans : ni la date ni la naissance déduite
            $y = preg_match('/\b(\d{3,4})\b/', (string) ($v['at'] ?? ''), $m) ? (int) $m[1] : 0;
            if ($y === 0 || $y > (int) date_ici('Y') - 100) { $v['at'] = ''; $v['hid'] = 1; }
        }
        return $v;
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v)) { return ''; }
        $p = [];
        foreach (['y' => ['an', 'ans'], 'm' => ['mois', 'mois'], 'd' => ['jour', 'jours']] as $k => [$a, $b]) { if (($v[$k] ?? '') !== '' && (int) $v[$k] > 0) { $p[] = (int) $v[$k] . ' ' . ((int) $v[$k] > 1 ? $b : $a); } }
        $t = count($p) > 1 ? implode(', ', array_slice($p, 0, -1)) . ' et ' . end($p) : ($p[0] ?? '');
        return trim($t . (($v['at'] ?? '') !== '' ? ' le ' . $v['at'] : ''));
    },
]);

/* ═════════ 3 🧬 ADN : cM partagés ═════════ */
champs_plus_register('dnacm', [
    'value' => static fn(array $f, mixed $v): array => ['cm' => cpa_dec(is_array($v) ? ($v['cm'] ?? '') : '', 4000), 'segs' => cpa_int(is_array($v) ? ($v['segs'] ?? '') : '', 500), 'longest' => cpa_dec(is_array($v) ? ($v['longest'] ?? '') : '', 4000),
        'who' => champs_plus_txt(is_array($v) ? ($v['who'] ?? '') : '', 80), 'rel' => champs_plus_txt(is_array($v) ? ($v['rel'] ?? '') : '', 200)],
    'load' => static fn(array $f, mixed $v, PDO $pdo): ?array => cpa_kiosk() || !is_array($v) ? null : $v, // 🔒 des vivants : jamais en consultation
    'text' => static fn(array $f, mixed $v): string => is_array($v) && ($v['cm'] ?? '') !== '' ? implode(' — ', array_filter([$v['cm'] . ' cM', ($v['who'] ?? '') !== '' ? 'avec ' . $v['who'] : '', ($v['rel'] ?? '') !== '' ? 'parenté probable : ' . $v['rel'] : ''])) : '',
]);

/* ═════════ 4 🧍 signalement physique ═════════ */
champs_plus_register('physical', [
    'value' => static function (array $f, mixed $v): array {
        $o = is_array($v) ? $v : []; $pp = ($o['unit'] ?? '') === 'pp';
        $out = ['unit' => $pp ? 'pp' : 'cm'] + ($pp ? ['ft' => cpa_int($o['ft'] ?? '', 9), 'inch' => cpa_int($o['inch'] ?? '', 40), 'lig' => cpa_int($o['lig'] ?? '', 40)] : ['cm' => cpa_dec($o['cm'] ?? '', 300)]);
        foreach (CPA_SIG as $k) { $out[$k] = champs_plus_txt($o[$k] ?? '', 60); }
        $out['marks'] = champs_plus_txt($o['marks'] ?? '', 200);
        return $out;
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v)) { return ''; }
        $cm = ($v['unit'] ?? '') === 'pp' ? (float) ($v['ft'] ?: 0) * 32.4839 + (float) ($v['inch'] ?: 0) * 2.707 + (float) ($v['lig'] ?: 0) * 0.225583 : (float) ($v['cm'] ?: 0);
        $p = $cm > 0 ? ['taille ' . number_format($cm / 100, 2, ',', '') . ' m'] : [];
        foreach (CPA_SIG as $k) { if (($v[$k] ?? '') !== '') { $p[] = $v[$k]; } }
        if (($v['marks'] ?? '') !== '') { $p[] = 'marques : ' . $v['marks']; }
        return implode(', ', $p);
    },
]);

/* ═════════ 5 🔢 Sosa / d'Aboville : calculé dans le navigateur (les numéros de l'app) ═════════ */
champs_plus_register('sosanum', [
    'fillable' => false,
    'field' => static fn(array $f): array => ['show' => in_array($f['show'] ?? '', ['both', 'sosa', 'dab'], true) ? $f['show'] : 'both'],
]);

/* ═════════ 7 ⏰ échéance / rappel ═════════ */
champs_plus_register('deadline', [
    'value' => static function (array $f, mixed $v): array {
        $o = is_array($v) ? $v : []; $d = (string) ($o['date'] ?? '');
        return ['date' => preg_match('/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/', $d) ? $d : '', 'what' => champs_plus_txt($o['what'] ?? '', 120), 'rid' => (int) ($o['rid'] ?? 0) > 0 ? (int) $o['rid'] : ''];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): ?array {
        if (cpa_kiosk() || !is_array($v)) { return null; } // 🔒 le travail en cours ne se montre pas en consultation
        $rid = (int) ($v['rid'] ?? 0);
        if ($rid > 0) {
            try { $s = $pdo->prepare('SELECT reminder_done FROM standalone_reminders WHERE id=?'); $s->execute([$rid]); $done = $s->fetchColumn(); }
            catch (Throwable $e) { $done = false; }
            if ($done === false) { $v['rid'] = ''; } else { $v['done'] = (int) $done === 1 ? 1 : 0; }
        }
        return $v;
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? implode(' — ', array_filter([(string) ($v['date'] ?? ''), (string) ($v['what'] ?? ''), !empty($v['done']) ? 'fait' : ''])) : '',
]);

/* ═════════ 9 ⚖️ qualité de la preuve (les mots de lib/preuve.php) ═════════ */
champs_plus_register('evidence', [
    'value' => static function (array $f, mixed $v): array {
        $o = is_array($v) ? $v : [];
        return ['q' => in_array($o['q'] ?? '', ['original', 'derived', 'authored'], true) ? $o['q'] : '', 'i' => in_array($o['i'] ?? '', ['primary', 'secondary', 'unknown'], true) ? $o['i'] : '',
            'e' => in_array($o['e'] ?? '', ['direct', 'indirect', 'negative'], true) ? $o['e'] : '', 'note' => champs_plus_txt($o['note'] ?? '', 200)];
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v)) { return ''; }
        $w = ['original' => 'source originale', 'derived' => 'source dérivée', 'authored' => 'source d’auteur', 'primary' => 'information primaire', 'secondary' => 'information secondaire', 'unknown' => 'information d’origine inconnue',
            'direct' => 'indice direct', 'indirect' => 'indice indirect', 'negative' => 'indice négatif'];
        return implode(', ', array_filter([$w[$v['q'] ?? ''] ?? '', $w[$v['i'] ?? ''] ?? '', $w[$v['e'] ?? ''] ?? '', (string) ($v['note'] ?? '')]));
    },
]);

/* ═════════ 10 🛠️ métier (le dictionnaire des métiers anciens : lib/metiers_anciens.php) ═════════ */
champs_plus_register('oldjob', [
    'value' => static function (array $f, mixed $v): array {
        $o = is_array($v) ? $v : ['text' => is_scalar($v) ? (string) $v : ''];
        $text = champs_plus_txt($o['text'] ?? '', 80); $key = preg_replace('/[^a-z0-9_-]/', '', (string) ($o['key'] ?? '')) ?? '';
        if (function_exists('trades_dict')) { $D = trades_dict(); if ($key !== '' && !isset($D['by'][$key])) { $key = ''; } if ($key === '' && $text !== '') { $key = trade_match($text) ?? ''; } }
        return ['text' => $text, 'key' => $text === '' ? '' : $key, 'when' => champs_plus_txt($o['when'] ?? '', 40)];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): ?array {
        if (!is_array($v)) { return null; }
        $t = function_exists('trades_dict') ? (trades_dict()['by'][(string) ($v['key'] ?? '')] ?? null) : null;
        return $v + ($t ? ['def' => (string) ($t['desc'] ?? '')] : []);
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) && ($v['text'] ?? '') !== '' ? $v['text'] . (($v['when'] ?? '') !== '' ? ' (' . $v['when'] . ')' : '') . (($v['def'] ?? '') !== '' ? ' : ' . $v['def'] : '') : '',
]);

/* ═════════ 11 🎖️ titre, qualité, fonction ═════════ */
champs_plus_register('titleq', [
    'value' => static function (array $f, mixed $v): array {
        $o = is_array($v) ? $v : []; $text = champs_plus_txt($o['text'] ?? '', 80);
        return ['kind' => in_array($o['kind'] ?? '', ['titre', 'qualite', 'fonction'], true) ? $o['kind'] : 'qualite', 'text' => $text, 'when' => champs_plus_txt($o['when'] ?? '', 60), 'ex' => $text === '' ? '' : champs_plus_txt($o['ex'] ?? '', 300)];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) && ($v['text'] ?? '') !== '' ? implode(' — ', array_filter([$v['text'] . (($v['when'] ?? '') !== '' ? ', ' . $v['when'] : ''), (string) ($v['ex'] ?? '')])) : '',
]);

/* ═════════ 12 🩺 cause de décès ═════════ */
champs_plus_register('deathcause', [
    'value' => static function (array $f, mixed $v): array {
        $o = is_array($v) ? $v : ['text' => is_scalar($v) ? (string) $v : '']; $text = champs_plus_txt($o['text'] ?? '', 160); $ex = [];
        foreach (is_array($o['ex'] ?? null) ? array_slice($o['ex'], 0, 3) : [] as $x) { if (is_array($x) && count($x) >= 2) { $w = champs_plus_txt($x[0], 60); $m = champs_plus_txt($x[1], 300); if ($w !== '' && $m !== '') { $ex[] = [$w, $m]; } } }
        return ['text' => $text, 'ex' => $text === '' ? [] : $ex];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) && ($v['text'] ?? '') !== '' ? implode(' — ', [$v['text'], ...array_map(static fn($x) => '« ' . $x[0] . ' » : ' . $x[1], is_array($v['ex'] ?? null) ? $v['ex'] : [])]) : '',
]);

/* ═════════ 13 🗺 pays à une date ═════════ */
champs_plus_register('countryat', [
    'value' => static function (array $f, mixed $v): array {
        $o = is_array($v) ? $v : []; $lat = champs_plus_num($o['lat'] ?? null); $lon = champs_plus_num($o['lon'] ?? null);
        $pt = $lat !== null && $lon !== null && abs($lat) <= 90 && abs($lon) <= 180 && !($lat == 0 && $lon == 0);
        return ['place' => champs_plus_txt($o['place'] ?? '', 200), 'lat' => $pt ? $lat : null, 'lon' => $pt ? $lon : null, 'date' => champs_plus_txt($o['date'] ?? '', 60), 'nat' => champs_plus_txt($o['nat'] ?? '', 60),
            'then' => $pt ? champs_plus_txt($o['then'] ?? '', 120) : '', 'now' => $pt ? champs_plus_txt($o['now'] ?? '', 120) : ''];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? implode(' — ', array_filter([implode(', ', array_filter([(string) ($v['place'] ?? ''), (string) ($v['date'] ?? '')])), ($v['then'] ?? '') !== '' ? 'pays de l’époque : ' . $v['then'] : '',
        ($v['now'] ?? '') !== '' && ($v['now'] ?? '') !== ($v['then'] ?? '') ? 'aujourd’hui : ' . $v['now'] : '', ($v['nat'] ?? '') !== '' ? 'nationalité notée : ' . $v['nat'] : ''])) : '',
]);

/* ═════════ 14 📋 choix dans une liste de l'app ═════════ */
champs_plus_register('applist', [
    'field' => static fn(array $f): array => ['list' => in_array($f['list'] ?? '', CPA_LISTS, true) ? $f['list'] : 'event_type'],
    'value' => static function (array $f, mixed $v): array {
        $id = (int) (is_array($v) ? ($v['id'] ?? 0) : (is_scalar($v) ? $v : 0)); $k = (string) ($f['list'] ?? 'event_type');
        return $id > 0 && in_array($k, CPA_LISTS, true) ? ['k' => $k, 'id' => $id] : ['k' => '', 'id' => ''];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): ?array {
        $k = is_array($v) ? (string) ($v['k'] ?? '') : ''; $id = (int) (is_array($v) ? ($v['id'] ?? 0) : 0);
        if ($id <= 0 || !in_array($k, CPA_LISTS, true)) { return null; }
        if ($k === 'event_type') {
            $s = $pdo->prepare('SELECT label FROM event_types WHERE id=?'); $s->execute([$id]); $t = $s->fetchColumn();
            return $t === false ? ['k' => $k, 'id' => 0, 'n' => 'Élément supprimé', 'gone' => 1] : ['k' => $k, 'id' => $id, 't' => (string) $t];
        }
        $it = function_exists('cpl_titles') ? (cpl_titles($pdo, $k, [$id])[$id] ?? null) : null; // le menu de choix commun (ses règles de consultation comprises)
        if (!$it) { return cpa_kiosk() ? ['k' => $k, 'id' => 0, 'n' => 'Élément caché', 'hid' => 1] : ['k' => $k, 'id' => 0, 'n' => 'Élément supprimé', 'gone' => 1]; }
        $t = trim((string) ($it['title'] ?? ''));
        return ['k' => $k, 'id' => $id, 't' => $t === '' || preg_match('/#\s*\d+\s*$/u', $t) ? 'Sans nom' : $t];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? (string) ($v['t'] ?? $v['n'] ?? '') : '',
]);
