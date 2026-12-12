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

/** E : des réglages en plus pour une sorte, même une des 16 de départ (date, nombre, lieu…) : fn(array $f): array, rangé par champs_plus_common */
function champs_plus_settings(string $type, callable $fn): void
{
    $GLOBALS['LCNDA_CHAMPS_SETTINGS'][$type][] = $fn;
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
    foreach ($GLOBALS['LCNDA_CHAMPS_SETTINGS'][(string) ($f['type'] ?? '')] ?? [] as $fx) { $more = $fx($f); if (is_array($more)) { $out += $more; } } // E : réglages en plus (champs_plus_settings)
    return $out + champs_plus_common_d($f) // D : 38 verrou, 39 couleur selon la valeur, 40 format attendu (seulement s'ils servent)
        + (function_exists('cptf_field_settings') ? cptf_field_settings($f) : []); // G : 🔗 lié à… · 📦 total, 🔒 privé (lib/champs_plus_toutfaits.php)
}

/** 🔗 Lien internet : « Site » et « Adresse avec l'identifiant » ({id}) — fusion des doublons (l'identifiant sur un autre site) ;
 *  rangés seulement s'ils servent ; la valeur du champ reste l'adresse complète (https://…) */
function champs_plus_url_settings(array $f): array
{
    $tpl = mb_substr(trim(is_scalar($f['idUrl'] ?? null) ? (string) $f['idUrl'] : ''), 0, 300);
    return array_filter(['site' => champs_plus_txt($f['site'] ?? '', 60), 'idUrl' => preg_match('#^https?://[^\s<>"]*\{id\}[^\s<>"]*$#i', $tpl) ? $tpl : ''], static fn($x) => $x !== '');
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

/* ═════════ D. Réglages communs 38 · 39 · 40 et sortes 36 · 37 (le pendant de heritage-champs-registre.js et heritage-champs-plus-d.js) ═════════
 * Rangés dans le champ seulement quand ils servent (les anciens champs restent tels quels) :
 *   lockable (38 : 🔒 verrouillé une fois validé ; les validations vont dans data._locks = {clé: {at}}, champs_plus_locks_keep),
 *   colorRules (39 : [{op, val, color}] ; la couleur choisie avec UI.colorField), fmt / mask (40 : format attendu, champs_plus_format_error).
 * Une sorte peut se dire 'private' => true (jamais dans un groupe) ; un groupe (36) ne contient jamais de groupe. */
const CHAMPS_PLUS_FMTS = ['digits', 'letters', 'year', 'cote', 'mask'];
const CHAMPS_PLUS_COLOR_OPS = ['equals', 'not', 'contains', 'gt', 'lt', 'filled'];

/** 39 : les règles de couleur, nettoyées (texte JSON ou tableau) */
function champs_plus_color_rules(mixed $v): array
{
    if (is_string($v)) { $v = json_decode($v, true); }
    $out = [];
    foreach (array_slice(is_array($v) ? array_values($v) : [], 0, 8) as $r) {
        if (!is_array($r) || !preg_match('/^#[0-9a-f]{6}$/i', (string) ($r['color'] ?? ''))) { continue; }
        $out[] = ['op' => in_array($r['op'] ?? '', CHAMPS_PLUS_COLOR_OPS, true) ? $r['op'] : 'equals', 'val' => champs_plus_txt($r['val'] ?? '', 80), 'color' => strtolower((string) $r['color'])];
    }
    return $out;
}

/** 38 · 39 · 40 : les réglages ajoutés au champ, seulement s'ils servent */
function champs_plus_common_d(array $f): array
{
    $out = [];
    if (!empty($f['lockable'])) { $out['lockable'] = true; }
    $fmt = (string) ($f['fmt'] ?? '');
    if (in_array($fmt, CHAMPS_PLUS_FMTS, true)) {
        $mask = mb_substr(preg_replace('/[\x00-\x1F\x7F<>]+/u', '', (string) (is_scalar($f['mask'] ?? '') ? $f['mask'] ?? '' : '')) ?? '', 0, 40);
        if ($fmt !== 'mask' || trim($mask) !== '') { $out['fmt'] = $fmt; if ($fmt === 'mask') { $out['mask'] = $mask; } }
    }
    $rules = champs_plus_color_rules($f['colorRules'] ?? null);
    if ($rules) { $out['colorRules'] = $rules; }
    if (function_exists('cpf_common')) { $out += cpf_common($f); } // F : 88 historique, 89 masqué à l'impression, 90 commentaire, 86 IA, 87 OCR (lib/champs_plus_f.php)
    return $out;
}

/** 40 : un masque simple (9 = un chiffre, A = une lettre, * = une lettre ou un chiffre ; le reste tel quel) → l'expression */
function champs_plus_mask_regex(string $mask): string
{
    $re = '';
    foreach (preg_split('//u', $mask, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $c) {
        $re .= match ($c) { '9' => '\d', 'A', 'a' => '\p{L}', '*' => '[\p{L}\d]', ' ' => '\s?', default => preg_quote($c, '/') };
    }
    return '/^' . $re . '$/u';
}
/** un exemple lisible pour un masque : « AA-999 » → « AB-123 » */
function champs_plus_mask_example(string $mask): string
{
    $out = ''; $d = 0; $l = 0;
    foreach (preg_split('//u', $mask, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $c) {
        $out .= match ($c) { '9' => (string) (($d++ % 9) + 1), 'A', 'a' => chr(65 + ($l++ % 26)), '*' => (string) (($d++ % 9) + 1), default => $c };
    }
    return $out;
}

/** 40 : '' si la valeur a le format attendu (ou est vide, ou n'est pas un texte), sinon le message clair en français */
function champs_plus_format_error(array $f, mixed $v): string
{
    $fmt = (string) ($f['fmt'] ?? '');
    if ($fmt === '' || !(is_string($v) || is_int($v) || is_float($v))) { return ''; }
    $s = trim((string) $v);
    if ($s === '') { return ''; }
    $tr = static fn(string $t, array $x = []) => function_exists('i18n_t') ? i18n_t($t, $x) : strtr($t, array_combine(array_map(static fn($k) => '{' . $k . '}', array_keys($x)), array_values($x)) ?: []);
    switch ($fmt) {
        case 'digits': return preg_match('/^\d+$/u', $s) ? '' : $tr('Seulement des chiffres, par exemple 1885.');
        case 'letters': return preg_match('/^[\p{L}][\p{L}\s\'’-]*$/u', $s) ? '' : $tr('Seulement des lettres, par exemple MAZAUD.');
        case 'year': return preg_match('/^\d{3,4}$/', $s) ? '' : $tr('Une année, par exemple 1885.');
        case 'cote': return preg_match('/^\d{1,4}\s?\p{L}{1,4}(\s?\d{1,6}([\/.-]\d{1,6})*)?$/u', $s) ? '' : $tr('Une cote d’archives, par exemple 3 E 45/12.');
        case 'mask':
            $m = (string) ($f['mask'] ?? '');
            if ($m === '' || preg_match(champs_plus_mask_regex($m), $s)) { return ''; }
            return $tr('Le format attendu est « {mask} », par exemple {ex} (9 = un chiffre, A = une lettre, * = une lettre ou un chiffre).', ['mask' => $m, 'ex' => champs_plus_mask_example($m)]);
    }
    return '';
}
/** 40 : refuse un champ mal écrit (la fiche n'est pas enregistrée) */
function champs_plus_format_check(array $f, array $clean, string $where = ''): void
{
    $err = champs_plus_format_error($f, $clean[$f['key'] ?? ''] ?? null);
    if ($err !== '') { throw new RuntimeException('« ' . ($f['label'] ?? '') . ' »' . $where . ' : ' . $err); }
}

/** 38 : un champ validé reste tel quel tant qu'on ne l'a pas déverrouillé (data._lock = clés à valider, data._unlock = clés à déverrouiller) */
function champs_plus_locks_keep(PDO $pdo, int $id, int $blockId, array $fields, array $in, array &$clean): void
{
    $old = [];
    if ($id) { $s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=? AND block_id=?'); $s->execute([$id, $blockId]); $old = json_decode((string) ($s->fetchColumn() ?: '{}'), true) ?: []; }
    $locks = is_array($old['_locks'] ?? null) ? $old['_locks'] : [];
    $keys = static fn($x) => array_map(static fn($k) => is_scalar($k) ? (string) $k : '', is_array($x) ? $x : []);
    $want = $keys($in['_lock'] ?? []); $unlock = $keys($in['_unlock'] ?? []);
    $out = [];
    foreach ($fields as $f) {
        $k = (string) ($f['key'] ?? '');
        if (empty($f['lockable']) || $k === '') { continue; }
        if (isset($locks[$k]) && !in_array($k, $unlock, true)) { // verrouillé : la valeur enregistrée l'emporte sur ce que la page envoie
            if (array_key_exists($k, $old)) { $clean[$k] = $old[$k]; } else { unset($clean[$k]); }
            $out[$k] = ['at' => champs_plus_txt(is_array($locks[$k]) ? ($locks[$k]['at'] ?? '') : '', 30)];
            continue;
        }
        if (in_array($k, $want, true) && !champs_plus_empty($clean[$k] ?? null)) { $out[$k] = ['at' => gmdate('Y-m-d H:i:s')]; }
    }
    unset($clean['_locks']);
    if ($out) { $clean['_locks'] = $out; }
}

/* ═════════ 36 🔁 Groupe de champs répétable : des lignes, chacune avec ses sous-champs (de n'importe quelle sorte, sauf un groupe) ═════════ */
const CHAMPS_PLUS_GROUP_NO = ['group', 'media', 'person_info', 'map', 'journey', 'widget', 'stat', 'auto'];
function champs_plus_group_type_ok(string $t): bool
{
    if (in_array($t, CHAMPS_PLUS_GROUP_NO, true)) { return false; }
    if (in_array($t, ['text', 'longtext', 'date', 'number', 'select', 'checkbox', 'url', 'person', 'place'], true)) { return true; }
    $d = champs_plus_def($t);
    return $d && !empty($d['fillable']) && empty($d['private']);
}
/** les sous-champs, nettoyés comme les champs d'un bloc (clé, intitulé, aide, choix, obligatoire, réglages communs et de la sorte) */
function champs_plus_group_subs(mixed $v): array
{
    if (is_string($v)) { $v = json_decode($v, true); }
    $out = []; $seen = [];
    foreach (array_slice(is_array($v) ? array_values($v) : [], 0, 12) as $s) {
        if (!is_array($s) || !champs_plus_group_type_ok((string) ($s['type'] ?? ''))) { continue; }
        $key = preg_replace('/[^a-z0-9_]/', '', strtolower((string) ($s['key'] ?? ''))) ?: 's' . bin2hex(random_bytes(3));
        if (isset($seen[$key])) { continue; } $seen[$key] = true;
        $opts = $s['options'] ?? [];
        if (is_string($opts)) { $opts = explode("\n", $opts); }
        $out[] = ['key' => $key, 'type' => (string) $s['type'], 'label' => champs_plus_txt($s['label'] ?? '', 80) ?: 'Champ', 'help' => champs_plus_txt($s['help'] ?? '', 200),
            'options' => array_values(array_filter(array_map(static fn($o) => champs_plus_txt($o, 80), is_array($opts) ? array_slice($opts, 0, 60) : []))), 'required' => !empty($s['required'])]
            + (($s['type'] ?? '') === 'url' ? champs_plus_url_settings($s) : []) + champs_plus_common($s);
    }
    return $out;
}
/** la valeur d'un sous-champ, nettoyée comme sur la fiche (save_custom_block_entry) ; null = rien à garder */
function champs_plus_sub_value(PDO $pdo, array $f, mixed $v): mixed
{
    $txt = static fn($x, int $n) => mb_substr(trim(is_scalar($x) ? (string) $x : ''), 0, $n);
    switch ($f['type']) {
        case 'checkbox': return !empty($v) ? 1 : 0;
        case 'number': $n = str_replace(',', '.', $txt($v, 60)); return is_numeric($n) ? (float) $n : '';
        case 'person': return (int) (is_scalar($v) ? $v : 0) > 0 ? (int) $v : '';
        case 'place':
            $p = is_array($v) ? ['text' => champs_plus_txt($v['text'] ?? '', 300), 'lat' => is_numeric($v['lat'] ?? null) && abs((float) $v['lat']) <= 90 ? (float) $v['lat'] : null, 'lon' => is_numeric($v['lon'] ?? null) && abs((float) $v['lon']) <= 180 ? (float) $v['lon'] : null]
                : ['text' => champs_plus_txt($v, 300), 'lat' => null, 'lon' => null];
            if ($p['text'] !== '' && $p['lat'] === null && function_exists('heritage_geocode')) { $g = heritage_geocode($pdo, $p['text']); if ($g) { $p['lat'] = $g['lat']; $p['lon'] = $g['lon']; } }
            return $p['text'] === '' ? '' : $p;
        case 'url': $u = champs_plus_txt($v, 500); return preg_match('#^https?://[^\s<>"]+$#i', $u) ? $u : '';
        case 'longtext': return $txt($v, 8000);
        case 'text': case 'date': case 'select': return champs_plus_txt($v, 2000);
    }
    return champs_plus_value($pdo, $f, $v);
}
function champs_plus_sub_text(array $f, mixed $v, array $row = []): string
{
    if ($v === null || $v === '') { return ''; }
    switch ($f['type']) {
        case 'checkbox': return (int) $v ? (function_exists('i18n_t') ? i18n_t('oui') : 'oui') : '';
        case 'place': return is_array($v) ? (string) ($v['text'] ?? '') : '';
        case 'person': $p = $row['_people'][$f['key']] ?? null; return is_array($p) ? trim(($p['first_name'] ?? '') . ' ' . ($p['last_name'] ?? '')) : '';
    }
    return champs_plus_text($f, $v);
}

champs_plus_register('group', [
    'field' => static fn(array $f): array => ['sub' => champs_plus_group_subs($f['sub'] ?? []), 'rowName' => champs_plus_txt($f['rowName'] ?? '', 40)],
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $subs = champs_plus_group_subs($f['sub'] ?? []);
        $rows = [];
        foreach (array_slice(is_array($v) ? array_values($v) : [], 0, 200) as $r) {
            if (!is_array($r)) { continue; }
            $c = [];
            foreach ($subs as $s) { $x = champs_plus_sub_value($pdo, $s, $r[$s['key']] ?? null); if ($x !== null) { $c[$s['key']] = $x; } }
            foreach ($subs as $s) { if (!champs_plus_cond_ok($s, $c, $subs)) { unset($c[$s['key']]); } } // 🔀 un sous-champ caché par sa condition n'est pas gardé
            if (champs_plus_empty(array_filter($c, static fn($x) => $x !== 0))) { continue; } // ligne vide : retirée
            $n = count($rows) + 1; $where = ' (' . (function_exists('i18n_t') ? i18n_t('ligne {n} de « {group} »', ['n' => $n, 'group' => $f['label'] ?? '']) : "ligne $n") . ')';
            foreach ($subs as $s) {
                if (!champs_plus_required_ok($s, $c, $subs)) { throw new RuntimeException(function_exists('i18n_t') ? i18n_t('Le champ « {label} » est obligatoire.', ['label' => $s['label']]) . $where : 'Le champ « ' . $s['label'] . ' » est obligatoire.' . $where); }
                champs_plus_format_check($s, $c, $where);
            }
            $id = (string) ($r['_id'] ?? '');
            $rows[] = ['_id' => preg_match('/^[a-z0-9]{3,16}$/', $id) ? $id : 'r' . bin2hex(random_bytes(4))] + $c;
        }
        return $rows;
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): array {
        $subs = champs_plus_group_subs($f['sub'] ?? []);
        $rows = is_array($v) ? array_values(array_filter($v, 'is_array')) : [];
        $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
        foreach ($rows as &$r) {
            foreach ($subs as $s) {
                if (!array_key_exists($s['key'], $r)) { continue; }
                if ($s['type'] === 'person' && (int) $r[$s['key']] > 0) { // 👤 le nom relu ; 🔒 en consultation, jamais un vivant ni une fiche confidentielle
                    $pid = (int) $r[$s['key']];
                    if (function_exists('collection_people') && function_exists('person_select')) { $p = collection_people($pdo, [$pid])[$pid] ?? null; }
                    else { $q0 = $pdo->prepare('SELECT id, first_name, last_name, gender, living_status, is_private FROM persons WHERE id=?'); $q0->execute([$pid]); $p = $q0->fetch(PDO::FETCH_ASSOC) ?: null; }
                    if ($p && $kiosk) {
                        if (!function_exists('enqb_person')) { require_once __DIR__ . '/enquete_blocs.php'; }
                        $q = enqb_person($pdo, $pid);
                        if (!$q || $q['private'] || $q['living']) { $p = ['id' => 0, 'first_name' => $q && $q['private'] ? 'Fiche confidentielle' : 'Personne vivante', 'last_name' => '', 'hid' => 1]; $r[$s['key']] = 0; }
                    }
                    $r['_people'][$s['key']] = $p;
                } elseif (champs_plus_def($s['type'])) { $r[$s['key']] = champs_plus_load($pdo, $s, $r[$s['key']]); }
            }
        }
        unset($r);
        return $rows;
    },
    'text' => static function (array $f, mixed $v): string {
        $subs = champs_plus_group_subs($f['sub'] ?? []); $out = [];
        foreach (is_array($v) ? array_values(array_filter($v, 'is_array')) : [] as $i => $r) {
            $parts = [];
            foreach ($subs as $s) { if (!champs_plus_cond_ok($s, $r, $subs)) { continue; } $t = champs_plus_sub_text($s, $r[$s['key']] ?? null, $r); if ($t !== '') { $parts[] = $s['label'] . ' : ' . $t; } }
            if ($parts) { $out[] = ($i + 1) . '. ' . implode(', ', $parts); }
        }
        return implode(' ; ', $out);
    },
]);

/* ═════════ 37 🕓 Dates de saisie et de modification : rien à saisir, l'app les note (custom_block_entries.created_at / updated_at, existait déjà) ═════════ */
champs_plus_register('stamps', [
    'field' => static fn(array $f): array => ['show' => in_array($f['show'] ?? '', ['both', 'created', 'updated'], true) ? $f['show'] : 'both', 'time' => !empty($f['time'])],
    'fillable' => false,
]);

foreach (glob(__DIR__ . '/champs_plus_*.php') ?: [] as $champsPlusFile) { require_once $champsPlusFile; }
unset($champsPlusFile);
