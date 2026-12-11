<?php
declare(strict_types=1);

/*
 * 🧩 Sortes de champs « 📋 Choix » (11 à 16) : valeurs nettoyées côté serveur
 * (le pendant de assets/js/heritage-champs-choix.js ; registre : lib/champs_plus.php).
 */

champs_plus_register('yesno', [
    'value' => static fn(array $f, mixed $v): string => in_array($v, ['oui', 'non', 'nsp'], true) ? $v : '',
]);
champs_plus_register('multi', [ // seulement des choix écrits dans la définition
    'value' => static fn(array $f, mixed $v): array => array_values(array_unique(array_filter(array_map(static fn($x) => champs_plus_txt($x, 80), is_array($v) ? array_slice($v, 0, 100) : []),
        static fn($x) => $x !== '' && in_array($x, is_array($f['options'] ?? null) ? $f['options'] : [], true)))),
]);
champs_plus_register('tags', [
    'value' => static function (array $f, mixed $v): array {
        $out = []; $seen = [];
        foreach (is_array($v) ? array_slice($v, 0, 60) : [] as $x) { $t = champs_plus_txt($x, 40); $k = champs_plus_fold($t); if ($t === '' || isset($seen[$k])) { continue; } $seen[$k] = 1; $out[] = $t; if (count($out) >= 30) { break; } }
        return $out;
    },
]);
champs_plus_register('certainty', [
    'value' => static fn(array $f, mixed $v): string => in_array($v, ['sure', 'probable', 'possible', 'doubt'], true) ? $v : '',
]);
champs_plus_register('color', [
    'value' => static fn(array $f, mixed $v): string => is_string($v) && preg_match('/^#[0-9a-f]{6}$/i', $v) ? strtolower($v) : '',
]);
champs_plus_register('lang', [
    'value' => static fn(array $f, mixed $v): string => champs_plus_txt($v, 40),
]);
