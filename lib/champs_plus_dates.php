<?php
declare(strict_types=1);

/*
 * 🧩 Sortes de champs « 📅 Dates, durées, nombres » (1 à 10) : réglages et valeurs nettoyés côté serveur
 * (le pendant de assets/js/heritage-champs-dates.js ; registre : lib/champs_plus.php).
 */

$cp_pair = static fn(mixed $v, array $keys, int $max = 80): array => array_combine($keys, array_map(static fn($k) => champs_plus_txt(is_array($v) ? ($v[$k] ?? '') : '', $max), $keys));
$cp_year = static function (mixed $v): int|string { $n = champs_plus_num($v); return $n === null || abs($n) > 3000 ? '' : (int) $n; };

champs_plus_register('period', [
    'field' => static fn(array $f): array => ['showDur' => !array_key_exists('showDur', $f) || !empty($f['showDur']), 'durOnly' => !empty($f['durOnly'])],
    // « Durée seule (sans dates) » (lot A) : ans, mois, semaines, jours (entiers 0 à 9999) et « environ »
    'value' => static fn(array $f, mixed $v): array => !empty($f['durOnly'])
        ? array_map(static function ($x) { $n = champs_plus_num($x); return $n === null || $n < 0 ? '' : min(9999, (int) $n); }, ['y' => is_array($v) ? ($v['y'] ?? '') : '', 'm' => is_array($v) ? ($v['m'] ?? '') : '', 'w' => is_array($v) ? ($v['w'] ?? '') : '', 'd' => is_array($v) ? ($v['d'] ?? '') : '']) + ['approx' => is_array($v) && !empty($v['approx']) ? 1 : 0]
        : $cp_pair($v, ['from', 'to'], 60),
    'text' => static function (array $f, mixed $v): string {
        $o = is_array($v) ? $v : [];
        if (empty($f['durOnly'])) { return implode(', ', array_filter([(string) ($o['from'] ?? ''), (string) ($o['to'] ?? '')], static fn($x) => $x !== '')); }
        $p = []; foreach (['y' => ['an', 'ans'], 'm' => ['mois', 'mois'], 'w' => ['semaine', 'semaines'], 'd' => ['jour', 'jours']] as $k => [$a, $b]) { $n = (int) ($o[$k] ?? 0); if ($n > 0) { $p[] = $n . ' ' . ($n > 1 ? $b : $a); } }
        $t = count($p) > 1 ? implode(', ', array_slice($p, 0, -1)) . ' et ' . end($p) : ($p[0] ?? '');
        return $t !== '' && !empty($o['approx']) ? 'environ ' . $t : $t;
    },
]);
champs_plus_register('time', [
    'value' => static fn(array $f, mixed $v): string => preg_match('/^([01]?\d|2[0-3]):[0-5]\d$/', (string) (is_scalar($v) ? $v : '')) ? str_pad((string) $v, 5, '0', STR_PAD_LEFT) : '',
]);
champs_plus_register('years', [
    'value' => static fn(array $f, mixed $v): array => ['from' => $cp_year(is_array($v) ? ($v['from'] ?? '') : ''), 'to' => $cp_year(is_array($v) ? ($v['to'] ?? '') : ''), 'cent' => champs_plus_txt(is_array($v) ? ($v['cent'] ?? '') : '', 12)],
]);
champs_plus_register('caldate', [
    'field' => static fn(array $f): array => ['cal' => ($f['cal'] ?? '') === 'julian' ? 'julian' : 'republican'],
    'value' => static fn(array $f, mixed $v): array => ['cal' => (is_array($v) && ($v['cal'] ?? '') === 'julian') ? 'julian' : 'republican', 'text' => champs_plus_txt(is_array($v) ? ($v['text'] ?? '') : '', 80),
        'greg' => is_array($v) && preg_match('/^\d{1,4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/', (string) ($v['greg'] ?? '')) ? (string) $v['greg'] : ''],
]);
champs_plus_register('money', [
    'value' => static fn(array $f, mixed $v): array => ['text' => champs_plus_txt(is_array($v) ? ($v['text'] ?? '') : $v, 120), 'year' => $cp_year(is_array($v) ? ($v['year'] ?? '') : '')],
]);
champs_plus_register('measure', [
    'field' => static fn(array $f): array => ['region' => preg_replace('/[^a-z0-9_-]/', '', strtolower((string) ($f['region'] ?? 'paris'))) ?: 'paris'],
    'value' => static fn(array $f, mixed $v): array => ['text' => champs_plus_txt(is_array($v) ? ($v['text'] ?? '') : $v, 120), 'region' => preg_replace('/[^a-z0-9_-]/', '', strtolower((string) (is_array($v) ? ($v['region'] ?? '') : ''))) ?: ($f['region'] ?? 'paris')],
]);
champs_plus_register('stars', [
    'value' => static function (array $f, mixed $v): int|string { $n = (int) round(champs_plus_num($v) ?? 0); return $n >= 1 && $n <= 5 ? $n : ''; },
]);
champs_plus_register('slider', [
    'field' => static function (array $f): array {
        $min = champs_plus_num($f['min'] ?? 0) ?? 0.0; $max = champs_plus_num($f['max'] ?? 100) ?? 100.0; if ($max <= $min) { $max = $min + 100; }
        $step = champs_plus_num($f['step'] ?? 1) ?? 1.0; if ($step <= 0) { $step = 1.0; }
        return ['min' => $min, 'max' => $max, 'step' => $step, 'unit' => champs_plus_txt($f['unit'] ?? '%', 12)];
    },
    'value' => static function (array $f, mixed $v): float|string {
        $n = champs_plus_num($v); if ($n === null) { return ''; }
        $min = champs_plus_num($f['min'] ?? 0) ?? 0.0; $max = champs_plus_num($f['max'] ?? 100) ?? 100.0; if ($max <= $min) { $max = $min + 100; }
        return max($min, min($max, $n));
    },
]);
champs_plus_register('counter', [
    'field' => static fn(array $f): array => ['min' => ($f['min'] ?? '') === '' || ($f['min'] ?? null) === null ? '' : (int) (champs_plus_num($f['min']) ?? 0), 'step' => max(1, (int) (champs_plus_num($f['step'] ?? 1) ?? 1))],
    'value' => static function (array $f, mixed $v): int|string { $n = champs_plus_num($v); if ($n === null) { return ''; } $n = (int) $n; if (($f['min'] ?? '') !== '' && $n < (int) $f['min']) { $n = (int) $f['min']; } return max(-1000000000, min(1000000000, $n)); },
]);
champs_plus_register('formula', [ // 🧮 rien n'est gardé : calculé à l'affichage à partir des autres champs
    'fillable' => false,
    'field' => static fn(array $f): array => ['formula' => champs_plus_txt($f['formula'] ?? '', 300), 'unit' => champs_plus_txt($f['unit'] ?? '', 12),
        'decimals' => ($f['decimals'] ?? '') === '' || ($f['decimals'] ?? null) === null ? '' : max(0, min(6, (int) $f['decimals']))],
]);
unset($cp_pair, $cp_year);
