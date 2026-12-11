<?php
declare(strict_types=1);

/*
 * 🧩 Champs des blocs faits soi-même : le registre côté serveur (le pendant de assets/js/heritage-champs-registre.js).
 *
 * Une nouvelle sorte de champ se déclare dans un fichier lib/champs_plus_<sujet>.php (chargé tout seul, ci-dessous) :
 *
 *   champs_plus_register('stars', [
 *       'field' => static fn(array $f): array => ['max' => 5],          // ses réglages, nettoyés (fusionnés dans le champ enregistré)
 *       'value' => static fn(array $f, mixed $v, PDO $pdo): mixed => …,  // la valeur saisie, nettoyée (null = rien à garder)
 *       'text'  => static fn(array $f, mixed $v): string => …,          // facultatif : le texte simple (impression, export)
 *       'load'  => static fn(array $f, mixed $v, PDO $pdo): mixed => …,  // facultatif : la valeur prête à montrer (noms relus ; 🔒 vivants
 *                                                                       //   et fiches confidentielles cachés en consultation) — custom_blocks_for_person
 *       'fillable' => true,                                             // false : rien à saisir (calculé)
 *   ]);
 *
 * Réglages communs de tous les champs (39, 40), nettoyés par champs_plus_common() : dflt (valeur par défaut), width ('' | half | full),
 * condKey / condOp / condVal (« seulement si le champ X est rempli / coché / vaut Y ») ; obligatoire : champs_plus_required_ok()
 * (un champ caché par sa condition n'est jamais exigé). Utilisé par lib/heritage_more.php (custom_fields_clean, save_custom_block_entry).
 */

$GLOBALS['LCNDA_CHAMPS_PLUS'] = $GLOBALS['LCNDA_CHAMPS_PLUS'] ?? [];

function champs_plus_register(string $type, array $def): void
{
    if (!preg_match('/^[a-z][a-z0-9_]{1,23}$/', $type)) { return; }
    $GLOBALS['LCNDA_CHAMPS_PLUS'][$type] = $def + ['fillable' => true];
}

/** @return string[] les sortes ajoutées (en plus des 16 de départ) */
function champs_plus_types(): array
{
    return array_keys($GLOBALS['LCNDA_CHAMPS_PLUS'] ?? []);
}

function champs_plus_def(string $type): ?array
{
    return $GLOBALS['LCNDA_CHAMPS_PLUS'][$type] ?? null;
}

/** un texte court, sans caractères de contrôle */
function champs_plus_txt(mixed $v, int $max = 200): string
{
    if (!is_scalar($v)) { return ''; }
    return mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $v) ?? ''), 0, $max);
}

function champs_plus_num(mixed $v): ?float
{
    if (is_int($v) || is_float($v)) { return is_finite((float) $v) ? (float) $v : null; }
    $s = str_replace([' ', ' ', ' ', ','], ['', '', '', '.'], trim((string) (is_scalar($v) ? $v : '')));
    return $s !== '' && is_numeric($s) ? (float) $s : null;
}

/** réglages communs (39, 40) + réglages de la sorte */
function champs_plus_common(array $f): array
{
    $op = (string) ($f['condOp'] ?? 'filled');
    $out = ['dflt' => champs_plus_txt($f['dflt'] ?? '', 200), 'width' => in_array($f['width'] ?? '', ['half', 'full'], true) ? $f['width'] : '',
        'condKey' => preg_replace('/[^a-z0-9_]/', '', strtolower((string) ($f['condKey'] ?? ''))) ?? '', 'condOp' => in_array($op, ['filled', 'empty', 'checked', 'equals', 'not'], true) ? $op : 'filled',
        'condVal' => champs_plus_txt($f['condVal'] ?? '', 80)];
    $d = champs_plus_def((string) ($f['type'] ?? ''));
    if ($d && isset($d['field'])) { $extra = ($d['field'])($f); if (is_array($extra)) { $out += $extra; } }
    return $out;
}

/** la valeur d'une sorte ajoutée, nettoyée (null = rien à garder) */
function champs_plus_value(PDO $pdo, array $f, mixed $v): mixed
{
    $d = champs_plus_def((string) ($f['type'] ?? ''));
    if (!$d || empty($d['fillable']) || !isset($d['value'])) { return null; }
    return ($d['value'])($f, $v, $pdo);
}

/** la valeur relue pour l'affichage (sortes qui ont 'load') ; une erreur ne montre rien plutôt que trop */
function champs_plus_load(PDO $pdo, array $f, mixed $v): mixed
{
    $d = champs_plus_def((string) ($f['type'] ?? ''));
    if (!$d || !isset($d['load'])) { return $v; }
    try { return ($d['load'])($f, $v, $pdo); } catch (Throwable $e) { error_log('[champs_plus] ' . ($f['type'] ?? '') . ' : ' . $e->getMessage()); return null; }
}

function champs_plus_text(array $f, mixed $v): string
{
    $d = champs_plus_def((string) ($f['type'] ?? ''));
    if ($d && isset($d['text'])) { return (string) ($d['text'])($f, $v); }
    if (is_scalar($v)) { return (string) $v; }
    if (is_array($v)) { return implode(', ', array_filter(array_map(static fn($x) => is_scalar($x) ? (string) $x : '', $v), static fn($x) => $x !== '')); }
    return '';
}

function champs_plus_empty(mixed $v): bool
{
    if ($v === null || $v === '' || $v === false || $v === []) { return true; }
    if (is_array($v)) { foreach ($v as $x) { if (!champs_plus_empty($x)) { return false; } } return true; }
    return false;
}

function champs_plus_fold(string $s): string
{
    $s = function_exists('ascii_fold') ? ascii_fold($s) : $s;
    return trim(preg_replace('/\s+/', ' ', mb_strtolower($s)) ?? '');
}

/** 40 : le champ est-il montré, d'après les autres valeurs ? (le même calcul que LCNDA_FIELDS.condOk) */
function champs_plus_cond_ok(array $f, array $data, array $fields): bool
{
    $k = (string) ($f['condKey'] ?? '');
    if ($k === '' || $k === ($f['key'] ?? '')) { return true; }
    $src = null; foreach ($fields as $x) { if (($x['key'] ?? '') === $k) { $src = $x; break; } }
    if (!$src) { return true; }
    $v = $data[$k] ?? null; $op = (string) ($f['condOp'] ?? 'filled');
    $empty = ($src['type'] ?? '') === 'place' ? trim((string) ($v['text'] ?? '')) === '' : (($src['type'] ?? '') === 'checkbox' ? !(int) $v : champs_plus_empty($v));
    if ($op === 'filled') { return !$empty; }
    if ($op === 'empty') { return $empty; }
    if ($op === 'checked') { return $v === 1 || $v === true || in_array(champs_plus_fold(is_scalar($v) ? (string) $v : ''), ['1', 'on', 'oui', 'yes', 'true'], true); }
    $words = array_map(static fn($x) => champs_plus_fold(is_scalar($x) ? (string) $x : ''), is_array($v) ? (isset($v['text']) ? [$v['text']] : array_values($v)) : [$v]);
    $hit = in_array(champs_plus_fold((string) ($f['condVal'] ?? '')), $words, true);
    return $op === 'not' ? !$hit : $hit;
}

/** 39 : obligatoire — vrai si tout va bien (un champ caché par sa condition n'est pas exigé ; une case à cocher ne l'est jamais) */
function champs_plus_required_ok(array $f, array $clean, array $fields): bool
{
    if (empty($f['required'])) { return true; }
    $t = (string) ($f['type'] ?? '');
    $old = ['text', 'longtext', 'date', 'select', 'person', 'number', 'url', 'place'];
    $d = champs_plus_def($t);
    if (!in_array($t, $old, true) && !($d && !empty($d['fillable']))) { return true; }
    if (!champs_plus_cond_ok($f, $clean, $fields)) { return true; }
    $v = $clean[$f['key']] ?? '';
    return $t === 'place' ? trim((string) ($v['text'] ?? '')) !== '' : !champs_plus_empty($v);
}

foreach (glob(__DIR__ . '/champs_plus_*.php') ?: [] as $champsPlusFile) { require_once $champsPlusFile; }
unset($champsPlusFile);
