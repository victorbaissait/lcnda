<?php
declare(strict_types=1);

/*
 * 🔎 Recherche › « Tout chercher » (assets/js/app-tout-chercher.js) : une seule barre pour toute la base.
 *
 *  Langage (tc_parse) : des mots = tous (ET) ; "…" = l'expression exacte ; ET, OU ; -mot ou SAUF = sans ; mot* = début de mot ;
 *  ( ) pour grouper. Une faute (guillemet ou parenthèse qui manque, OU tout seul…) : un message en français, jamais d'erreur.
 *  La phrase sous la barre (tc_say) redit en français ce que la recherche va faire.
 *  Sécurité : rien de ce qui est tapé n'entre dans le SQL ; chaque mot est un paramètre lié (fold_like_sql de lib/text.php,
 *  sans tenir compte des accents), affiné au besoin (mot entier, début de mot, accents exacts) par une expression régulière
 *  fabriquée ici (tc_term_rx : chaque caractère est échappé), appelée par la fonction SQL tc_rx(texte, n°).
 *  Les parties (« Où chercher ») : Personnes, Sources et transcriptions, Documents et photos (et leurs textes lus), Enquêtes,
 *  Fiches, Lieux, Atelier / Journal / Paniers, Successions, Données installées ; chacune dit les critères qu'elle comprend,
 *  une partie à qui un critère ne s'applique pas est laissée de côté (et c'est dit).
 *  Rapide sur une grosse base : chaque mot est un ensemble de numéros calculé une fois (sous-requête non corrélée, index
 *  d'entité), les ensembles de personnes et de lieux des critères sont des tables temporaires, 60 résultats au plus par partie,
 *  les comptes s'arrêtent à 1 000.
 *  Consultation (kiosque, invité du réseau) : jamais une personne vivante ou confidentielle, ni ce qui la touche (notes, sources,
 *  documents, actes, enquêtes), ni un média scellé ; ni l'Atelier, le Journal, les Paniers et les Successions. Les événements
 *  confidentiels sont déjà cachés pour toute lecture en consultation (private_events_shadow, api.php).
 *  Rien n'est écrit dans la base, sauf le petit cache des tailles d'images (tout_chercher_ensure : tc_media_meta).
 */

require_once __DIR__ . '/tout_chercher_index.php'; // ⚡ l'index du texte (FTS5), la version des données, l'index des 🧰 Données
require_once __DIR__ . '/tout_chercher_fam.php'; // 🔎 les critères « fam » (où : zone, altitude, commune disparue ; famille ; actes ; métiers)
require_once __DIR__ . '/tout_chercher_pers.php'; // 🔎 les critères « pers » (où chercher, lire les mots, parmi, quand, âges)
require_once __DIR__ . '/tout_chercher_work.php'; // 🔎 les critères « work » (documents, militaire, biens, ADN, contexte, mon travail, qualité)
if (is_file(__DIR__ . '/tout_chercher_mon.php')) { require_once __DIR__ . '/tout_chercher_mon.php'; } // 🔎 « mon » : « ＋ Créer mon critère » (mon:…, pas-mon:…)
if (is_file(__DIR__ . '/tout_chercher_c2.php')) { require_once __DIR__ . '/tout_chercher_c2.php'; } // 🔎 les critères « c2 » (33 à 64 : morts, fratries, mariages, Sosa, lettres, souvenirs…)
if (is_file(__DIR__ . '/tout_chercher_c1.php')) { require_once __DIR__ . '/tout_chercher_c1.php'; } // 🔎 les critères « c1 » (1 à 32 : surnoms, prénoms reçus, enfants, remariages, distances, sources, couleurs)
if (is_file(__DIR__ . '/tout_chercher_c3.php')) { require_once __DIR__ . '/tout_chercher_c3.php'; } // 🔎 les critères « c3 » (65 à 95 : lieux de vie, métiers, sources, documents, génération)

const TC_PARTS = ['persons', 'sources', 'documents', 'investigations', 'sheets', 'places', 'work', 'succession', 'data', 'maps', 'games', 'trash'];
const TC_DEFAULT_PARTS = ['persons', 'sources', 'documents', 'investigations', 'sheets', 'places', 'work'];
const TC_FETCH = 60;       // résultats au plus par sorte
const TC_COUNT_MAX = 1000; // les comptes s'arrêtent là (« 1 000 et plus »)
const TC_MAX_TERMS = 12;

function tc_t(string $s, array $v = []): string
{
    if (function_exists('i18n_t')) { return i18n_t($s, $v); }
    foreach ($v as $k => $x) { $s = str_replace('{' . $k . '}', (string) $x, $s); }
    return $s;
}

function tc_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

function tc_has_table(PDO $pdo, string $t): bool
{
    static $memo = [];
    $k = spl_object_id($pdo) . ':' . $t;
    if (!isset($memo[$k])) { $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND name=?"); $s->execute([$t]); $memo[$k] = (bool) $s->fetchColumn(); }
    return $memo[$k];
}

function tc_has_col(PDO $pdo, string $t, string $c): bool
{
    static $memo = [];
    $k = spl_object_id($pdo) . ':' . $t;
    if (!isset($memo[$k])) { $memo[$k] = tc_has_table($pdo, $t) ? array_column($pdo->query('PRAGMA table_info(' . $t . ')')->fetchAll(PDO::FETCH_ASSOC), 'name') : []; }
    return in_array($c, $memo[$k], true);
}

/** 🖼 le cache des tailles et dimensions des fichiers (lu seulement quand un critère « Documents » le demande) */
function tout_chercher_ensure(PDO $pdo): void
{
    static $done = [];
    if (isset($done[spl_object_id($pdo)])) { return; }
    $done[spl_object_id($pdo)] = true;
    try {
        $pdo->exec('CREATE TABLE IF NOT EXISTS tc_media_meta (media_id INTEGER PRIMARY KEY, filename TEXT NOT NULL DEFAULT \'\', mtime INTEGER NOT NULL DEFAULT 0,
            bytes INTEGER NOT NULL DEFAULT 0, w INTEGER NOT NULL DEFAULT 0, h INTEGER NOT NULL DEFAULT 0)');
    } catch (Throwable $_) {} // base en lecture seule : on calcule sans garder
}

/* ═════════════════════════════ Le langage ═════════════════════════════ */

/** les morceaux du texte tapé ; ['error' => phrase] si un guillemet manque */
function tc_tokens(string $q): array
{
    $ch = preg_split('//u', $q, -1, PREG_SPLIT_NO_EMPTY) ?: [];
    $n = count($ch); $i = 0; $out = [];
    $space = static fn(string $c): bool => (bool) preg_match('/\s/u', $c);
    $close = ['"' => '"', '«' => '»', '“' => '”', '„' => '“'];
    while ($i < $n) {
        $c = $ch[$i];
        if ($space($c)) { $i++; continue; }
        if ($c === '(' || $c === ')') { $out[] = ['k' => $c]; $i++; continue; }
        $neg = false;
        if (($c === '-' || $c === '+') && $i + 1 < $n && !$space($ch[$i + 1])) {
            $neg = $c === '-'; $i++; $c = $ch[$i];
            if ($c === '(') { if ($neg) { $out[] = ['k' => 'not']; } continue; } // -( … ) : sans tout le groupe
        }
        if (isset($close[$c])) {
            $end = null;
            for ($j = $i + 1; $j < $n; $j++) { if ($ch[$j] === $close[$c] || ($c !== '"' && $ch[$j] === '"') || ($c === '"' && in_array($ch[$j], ['»', '”'], true))) { $end = $j; break; } }
            if ($end === null) { return ['error' => tc_t('Il manque un guillemet fermant : une expression exacte s’écrit entre deux guillemets, comme "moulin de la Rive".')]; }
            $phrase = trim((string) preg_replace('/\s+/u', ' ', implode('', array_slice($ch, $i + 1, $end - $i - 1))));
            $i = $end + 1;
            if ($phrase === '') { continue; }
            $out[] = ['k' => 'term', 'v' => $phrase, 'phrase' => true, 'prefix' => false, 'neg' => $neg];
            continue;
        }
        if (in_array($c, ['»', '”'], true)) { $i++; continue; } // un guillemet fermant tout seul : ignoré
        $w = '';
        while ($i < $n && !$space($ch[$i]) && !in_array($ch[$i], ['(', ')', '"', '«', '»', '“', '”'], true)) { $w .= $ch[$i]; $i++; }
        if (!$neg) {
            $u = mb_strtoupper($w);
            if (in_array($u, ['ET', 'OU', 'SAUF'], true) || in_array($w, ['AND', 'OR', 'NOT', '&&', '||'], true)) {
                $out[] = ['k' => in_array($u, ['ET', 'AND', '&&'], true) ? 'and' : (in_array($u, ['OU', 'OR', '||'], true) ? 'or' : 'not'), 'w' => $w];
                continue;
            }
        }
        $prefix = str_ends_with($w, '*');
        $w = trim(str_replace('*', '', $w), " \t.,;:!?");
        if ($w === '') {
            if ($prefix) { return ['error' => tc_t('Mets au moins deux lettres avant * (par exemple cordonn*).')]; }
            continue;
        }
        if ($prefix && mb_strlen($w) < 2) { return ['error' => tc_t('Mets au moins deux lettres avant * (par exemple cordonn*).')]; }
        $out[] = ['k' => 'term', 'v' => $w, 'phrase' => false, 'prefix' => $prefix, 'neg' => $neg];
    }
    return ['tokens' => $out];
}

/**
 * Le texte tapé → l'arbre de la recherche : ['ast' => nœud, 'terms' => [n° => terme]] ou ['error' => phrase].
 * Nœuds : ['t' => 'term', 'k' => n°, 'v', 'phrase', 'prefix'] · ['t' => 'and'|'or', 'c' => [nœuds]] · ['t' => 'not', 'c' => nœud].
 */
function tc_parse(string $q): array
{
    $q = trim($q);
    if ($q === '') { return ['ast' => null, 'terms' => []]; }
    if (mb_strlen($q) > 400) { return ['error' => tc_t('La recherche est trop longue (400 caractères au plus).')]; }
    $tk = tc_tokens($q);
    if (isset($tk['error'])) { return $tk; }
    $toks = $tk['tokens']; $pos = 0; $terms = []; $err = null; $depth = 0;
    $peek = static function () use (&$toks, &$pos): ?array { return $toks[$pos] ?? null; };
    $opWord = static fn(array $t): string => (string) ($t['w'] ?? ($t['k'] === 'and' ? 'ET' : ($t['k'] === 'or' ? 'OU' : 'SAUF')));
    $fail = static function (string $m) use (&$err) { if ($err === null) { $err = $m; } return null; };
    $parseOr = null; $parseUnary = null;
    $parseUnary = static function () use (&$toks, &$pos, &$terms, &$peek, &$parseOr, &$parseUnary, &$depth, $fail, $opWord): ?array {
        $t = $peek();
        if ($t === null) { return $fail(tc_t('La recherche s’arrête trop tôt : il manque un mot à la fin.')); }
        if ($t['k'] === 'not') {
            $pos++;
            $nx = $peek();
            if ($nx === null || in_array($nx['k'], ['and', 'or', ')'], true)) { return $fail(tc_t('Après « {op} », écris le mot à enlever (par exemple : Durand SAUF Paris).', ['op' => $opWord($t)])); }
            $c = $parseUnary();
            return $c === null ? null : ['t' => 'not', 'c' => $c];
        }
        if ($t['k'] === 'term') {
            $pos++;
            if (count($terms) >= TC_MAX_TERMS) { return $fail(tc_t('Trop de mots : {n} au plus.', ['n' => TC_MAX_TERMS])); }
            $k = count($terms);
            $node = ['t' => 'term', 'k' => $k, 'v' => $t['v'], 'phrase' => $t['phrase'], 'prefix' => $t['prefix']];
            $terms[$k] = $node;
            return $t['neg'] ? ['t' => 'not', 'c' => $node] : $node;
        }
        if ($t['k'] === '(') {
            $pos++;
            if (($peek()['k'] ?? '') === ')') { return $fail(tc_t('Des parenthèses vides : mets des mots entre ( et ).')); }
            if (++$depth > 8) { return $fail(tc_t('Trop de parenthèses les unes dans les autres.')); }
            $c = $parseOr();
            $depth--;
            if ($c === null) { return null; }
            if (($peek()['k'] ?? '') !== ')') { return $fail(tc_t('Il manque une parenthèse fermante ).')); }
            $pos++;
            return $c;
        }
        if ($t['k'] === ')') { return $fail(tc_t('Une parenthèse fermante ) de trop.')); }
        return $fail(tc_t('« {op} » doit être entre deux mots (par exemple : meunier {op} farinier).', ['op' => $opWord($t)]));
    };
    $parseAnd = static function () use (&$toks, &$pos, &$peek, $parseUnary, $fail, $opWord): ?array {
        $first = $parseUnary();
        if ($first === null) { return null; }
        $items = [$first];
        while (($t = $peek()) !== null) {
            if ($t['k'] === 'and') {
                $pos++;
                $nx = $peek();
                if ($nx === null || in_array($nx['k'], ['and', 'or', ')'], true)) { return $fail(tc_t('« {op} » doit être entre deux mots (par exemple : meunier {op} farinier).', ['op' => $opWord($t)])); }
                $c = $parseUnary(); if ($c === null) { return null; } $items[] = $c; continue;
            }
            if (in_array($t['k'], ['term', 'not', '('], true)) { $c = $parseUnary(); if ($c === null) { return null; } $items[] = $c; continue; }
            break;
        }
        return count($items) === 1 ? $items[0] : ['t' => 'and', 'c' => $items];
    };
    $parseOr = static function () use (&$pos, &$peek, $parseAnd, $fail, $opWord): ?array {
        $first = $parseAnd();
        if ($first === null) { return null; }
        $items = [$first];
        while (($t = $peek()) !== null && $t['k'] === 'or') {
            $pos++;
            $nx = $peek();
            if ($nx === null || in_array($nx['k'], ['and', 'or', ')'], true)) { return $fail(tc_t('« {op} » doit être entre deux mots (par exemple : meunier {op} farinier).', ['op' => $opWord($t)])); }
            $c = $parseAnd(); if ($c === null) { return null; } $items[] = $c;
        }
        return count($items) === 1 ? $items[0] : ['t' => 'or', 'c' => $items];
    };
    if (!$toks) { return ['ast' => null, 'terms' => []]; }
    $ast = $parseOr();
    if ($err === null && $ast !== null && $pos < count($toks)) {
        $t = $toks[$pos];
        $err = $t['k'] === ')' ? tc_t('Une parenthèse fermante ) de trop.') : tc_t('La recherche n’a pas pu être lue jusqu’au bout.');
    }
    if ($err !== null || $ast === null) { return ['error' => $err ?? tc_t('La recherche n’a pas pu être lue jusqu’au bout.')]; }
    $ast = tc_flatten($ast);
    if (!tc_anchored($ast)) {
        return ['error' => $ast['t'] === 'or'
            ? tc_t('Avec OU, chaque côté doit chercher au moins un mot (pas seulement en enlever un).')
            : tc_t('Ajoute au moins un mot à chercher : « -mot » et SAUF ne font qu’enlever.')];
    }
    return ['ast' => $ast, 'terms' => $terms];
}

/** (a ET (b ET c)) → (a ET b ET c), pareil pour OU */
function tc_flatten(array $n): array
{
    if ($n['t'] === 'not') { return ['t' => 'not', 'c' => tc_flatten($n['c'])]; }
    if ($n['t'] === 'and' || $n['t'] === 'or') {
        $c = [];
        foreach ($n['c'] as $x) { $x = tc_flatten($x); if ($x['t'] === $n['t']) { array_push($c, ...$x['c']); } else { $c[] = $x; } }
        return ['t' => $n['t'], 'c' => $c];
    }
    return $n;
}

/** la recherche cherche-t-elle au moins un mot (et pas seulement « sans … ») ? Chaque côté d'un OU doit en chercher un. */
function tc_anchored(array $n): bool
{
    return match ($n['t']) {
        'term' => true,
        'not' => false,
        'and' => (bool) array_filter($n['c'], 'tc_anchored'),
        'or' => !array_filter($n['c'], static fn($x) => !tc_anchored($x)),
        default => false,
    };
}

/** les mots cherchés (pas ceux qu'on enlève) : pour surligner, trier et faire l'extrait */
function tc_positive_terms(?array $n, bool $neg = false): array
{
    if ($n === null) { return []; }
    return match ($n['t']) {
        'term' => $neg ? [] : [$n['k'] => $n],
        'not' => tc_positive_terms($n['c'], !$neg),
        default => array_reduce($n['c'], static fn($acc, $x) => $acc + tc_positive_terms($x, $neg), []),
    };
}

/** la phrase en français (sans le « Cherche ») */
function tc_say(array $n, string $parent = ''): string
{
    if ($n['t'] === 'term') {
        if ($n['phrase']) { return tc_t('l’expression exacte « {x} »', ['x' => $n['v']]); }
        if ($n['prefix']) { return tc_t('les mots qui commencent par « {x} »', ['x' => $n['v']]); }
        return '« ' . $n['v'] . ' »';
    }
    if ($n['t'] === 'not') { return tc_t('sans {x}', ['x' => tc_say($n['c'], 'not')]); }
    if ($n['t'] === 'or') {
        $s = implode(' ' . tc_t('ou') . ' ', array_map(static fn($x) => tc_say($x, 'or'), $n['c']));
        return $parent === 'not' ? '(' . $s . ')' : $s;
    }
    $pos = array_values(array_filter($n['c'], static fn($x) => $x['t'] !== 'not'));
    $neg = array_values(array_filter($n['c'], static fn($x) => $x['t'] === 'not'));
    $s = implode(', ' . tc_t('avec') . ' ', array_map(static fn($x) => tc_say($x, 'and'), $pos));
    if ($neg) { $s .= ($s !== '' ? ', ' . tc_t('mais') . ' ' : '') . implode(' ' . tc_t('et') . ' ', array_map(static fn($x) => tc_say($x, 'and'), $neg)); }
    return in_array($parent, ['or', 'not'], true) ? '(' . $s . ')' : $s;
}

/* ═════════════════════════════ Les mots → expressions régulières ═════════════════════════════ */

/**
 * L'expression régulière d'un mot, écrite pour PHP (PCRE) ET pour le navigateur (RegExp, drapeaux « iu ») : seuls les caractères
 * spéciaux sont échappés (\ ^ $ . | ? * + ( ) [ ] { } /). Accents ignorés : chaque voyelle (et c, n, y) devient la liste de ses
 * formes accentuées (« helene » trouve « Hélène ») ; « oe » trouve « œ ». Mot entier : rien de collé avant ni après ; mot* : rien avant.
 */
function tc_term_rx(array $t, array $o): string
{
    static $map = ['a' => '[aàâäáãå]', 'e' => '[eéèêë]', 'i' => '[iîïíì]', 'o' => '[oôöóòõø]', 'u' => '[uùûüú]', 'c' => '[cç]', 'y' => '[yÿý]', 'n' => '[nñ]'];
    $v = (string) $t['v'];
    if (!empty($o['accents'])) { $v = mb_strtolower(ascii_fold($v)); }
    $ch = preg_split('//u', $v, -1, PREG_SPLIT_NO_EMPTY) ?: [];
    $out = ''; $sep = false;
    for ($i = 0, $n = count($ch); $i < $n; $i++) {
        $c = $ch[$i];
        if (preg_match('/[\s\-\'’]/u', $c)) { $sep = true; continue; }
        if ($sep) { $out .= '[\s\-\'’.,]+'; $sep = false; }
        if (!empty($o['accents']) && ($c === 'o' || $c === 'a') && ($ch[$i + 1] ?? '') === 'e') { $out .= $c === 'o' ? '(?:o[eéèêë]|œ)' : '(?:a[eéèêë]|æ)'; $i++; continue; }
        if (!empty($o['accents']) && isset($map[$c])) { $out .= $map[$c]; continue; }
        $out .= str_contains('\\^$.|?*+()[]{}/', $c) ? '\\' . $c : $c;
    }
    if ($out === '') { $out = '(?!)'; }
    $word = !empty($o['word']) && !$t['prefix'];
    return ($word || $t['prefix'] ? '(?<![\p{L}\p{N}])' : '') . $out . ($word ? '(?![\p{L}\p{N}])' : '');
}

/** les expressions régulières PHP (avec délimiteurs) de chaque mot */
function tc_rx_compile(array $terms, array $o): array
{
    $rx = [];
    foreach ($terms as $k => $t) { $rx[$k] = '/' . tc_term_rx($t, $o) . '/' . (!empty($o['casse']) ? 'u' : 'iu'); }
    return $rx;
}

/** le texte répond-il à la recherche ? (Fiches, Données installées, tri) */
function tc_eval(?array $n, string $text, array $rx): bool
{
    if ($n === null) { return true; }
    return match ($n['t']) {
        'term' => (bool) @preg_match($rx[$n['k']], $text),
        'not' => !tc_eval($n['c'], $text, $rx),
        'and' => !array_filter($n['c'], static fn($x) => !tc_eval($x, $text, $rx)),
        'or' => (bool) array_filter($n['c'], static fn($x) => tc_eval($x, $text, $rx)),
        default => false,
    };
}

/** quelques mots autour du premier mot trouvé */
function tc_excerpt(string $text, array $rx, int $len = 170): string
{
    $text = trim((string) preg_replace('/\s+/u', ' ', mb_substr($text, 0, 200000)));
    if ($text === '') { return ''; }
    $best = null;
    foreach ($rx as $r) { if (@preg_match($r, $text, $m, PREG_OFFSET_CAPTURE) && ($best === null || $m[0][1] < $best)) { $best = $m[0][1]; } }
    $total = mb_strlen($text);
    if ($best === null) { return $total > $len ? rtrim(mb_substr($text, 0, $len)) . ' …' : $text; }
    $at = mb_strlen(substr($text, 0, $best));
    $start = max(0, $at - 60);
    return ($start > 0 ? '… ' : '') . trim(mb_substr($text, $start, $len)) . ($start + $len < $total ? ' …' : '');
}

/** combien de fois les mots cherchés sont là (pour la pertinence) */
function tc_hits(string $text, array $rx): int
{
    $n = 0;
    foreach ($rx as $r) { $n += min(5, (int) @preg_match_all($r, $text)); }
    return $n;
}

/* ═════════════════════════════ Les options ═════════════════════════════ */

/** les réglages envoyés par la page, nettoyés (jamais repris tels quels dans le SQL) */
function tc_options(array $g): array
{
    $o = json_decode((string) ($g['o'] ?? '{}'), true);
    $o = is_array($o) ? $o : [];
    $int = static fn($v) => is_numeric($v) ? (int) $v : null;
    $parts = array_values(array_intersect(TC_PARTS, is_array($o['parts'] ?? null) ? $o['parts'] : TC_DEFAULT_PARTS));
    $who = is_array($o['who'] ?? null) ? $o['who'] : [];
    $mode = in_array($who['mode'] ?? '', ['all', 'branch', 'asc', 'desc', 'label', 'list', 'basket', 'sosa'], true) ? $who['mode'] : 'all';
    $when = is_array($o['when'] ?? null) ? $o['when'] : [];
    $where = is_array($o['where'] ?? null) ? $o['where'] : [];
    $docs = is_array($o['docs'] ?? null) ? $o['docs'] : [];
    $st = is_array($o['state'] ?? null) ? $o['state'] : [];
    $ws = static fn($v) => in_array($v, ['with', 'without'], true) ? $v : '';
    $y1 = $int($when['from'] ?? null); $y2 = $int($when['to'] ?? null);
    if ($y1 !== null && $y2 !== null && $y1 > $y2) { [$y1, $y2] = [$y2, $y1]; }
    return [
        'parts' => $parts ?: ['persons'],
        'accents' => !array_key_exists('accents', $o) || !empty($o['accents']),
        'phon' => !empty($o['phon']),
        'phon_est' => !empty($o['phon_est']), // 🔤 + Europe de l'Est (Daitch-Mokotoff, lib/idees36_a.php)
        'word' => !empty($o['word']),
        'who' => ['mode' => $mode, 'ref' => mb_substr(trim((string) ($who['ref'] ?? '')), 0, 120), 'id' => max(0, (int) ($who['id'] ?? 0)),
            'gens' => max(1, min(40, (int) ($who['gens'] ?? 30))), 'from' => max(1, (int) ($who['from'] ?? 1)), 'to' => max(1, min(1048575, (int) ($who['to'] ?? 0))),
            'name' => mb_substr(trim((string) ($who['name'] ?? '')), 0, 120)],
        'when' => ['from' => $y1 === null ? null : max(-9999, min(9999, $y1)), 'to' => $y2 === null ? null : max(-9999, min(9999, $y2)),
            'on' => in_array($when['on'] ?? '', ['event', 'added', 'modified'], true) ? $when['on'] : 'event', 'type' => max(0, (int) ($when['type'] ?? 0)),
            'days' => max(0, min(36500, (int) ($when['days'] ?? 0))), 'type_label' => mb_substr(trim((string) ($when['type_label'] ?? '')), 0, 80)],
        'where' => ['place_id' => max(0, (int) ($where['place_id'] ?? 0)), 'km' => max(0, min(500, (float) ($where['km'] ?? 0))), 'text' => mb_substr(trim((string) ($where['text'] ?? '')), 0, 80),
            'name' => mb_substr(trim((string) ($where['name'] ?? '')), 0, 120)],
        'docs' => ['kind' => in_array($docs['kind'] ?? '', ['acte', 'photo', 'carte', 'lettre'], true) ? $docs['kind'] : '',
            'fmt' => array_values(array_intersect(['image', 'pdf', 'audio', 'video'], is_array($docs['fmt'] ?? null) ? $docs['fmt'] : [])),
            'mo' => max(0, min(10000, (float) ($docs['mo'] ?? 0))), 'px' => max(0, min(100000, (int) ($docs['px'] ?? 0)))],
        'state' => ['src' => $ws($st['src'] ?? ''), 'txt' => $ws($st['txt'] ?? ''), 'photo' => $ws($st['photo'] ?? '')],
        'casse' => !empty($o['casse']),
        'f' => tc_clean_f(is_array($o['f'] ?? null) ? $o['f'] : []),
    ];
}

/** les critères en service : 'who', 'when_event' | 'when_added' | 'when_modified', 'where', 'src', 'txt', 'photo' */
function tc_active(array $o): array
{
    $a = [];
    if ($o['who']['mode'] !== 'all') { $a[] = 'who'; }
    if ($o['when']['from'] !== null || $o['when']['to'] !== null || ($o['when']['on'] !== 'event' && $o['when']['days']) || ($o['when']['type'] && $o['when']['on'] === 'event')) { $a[] = 'when_' . $o['when']['on']; }
    if ($o['where']['place_id'] || $o['where']['text'] !== '') { $a[] = 'where'; }
    foreach (['src', 'txt', 'photo'] as $k) { if ($o['state'][$k] !== '') { $a[] = $k; } }
    foreach (tc_f_active($o) as $k) { $a[] = 'x_' . $k; }
    return $a;
}

function tc_docs_on(array $o): bool { return $o['docs']['kind'] !== '' || $o['docs']['fmt'] || $o['docs']['mo'] > 0 || $o['docs']['px'] > 0; }

/* ═════════════════════════════ Les ensembles des critères (tables temporaires) ═════════════════════════════ */

function tc_temp(PDO $pdo, string $name): void
{
    $pdo->exec("CREATE TEMP TABLE IF NOT EXISTS {$name} (id INTEGER PRIMARY KEY)");
    $pdo->exec("DELETE FROM temp.{$name}");
}

function tc_temp_fill(PDO $pdo, string $name, array $ids): void
{
    tc_temp($pdo, $name);
    $ins = $pdo->prepare("INSERT OR IGNORE INTO temp.{$name}(id) VALUES(?)");
    foreach ($ids as $id) { $ins->execute([(int) $id]); }
}

/** les parents (ou les enfants) d'un ensemble de personnes, génération après génération */
function tc_walk(PDO $pdo, int $start, string $dir, int $gens): array
{
    $seen = [$start => true]; $front = [$start];
    for ($g = 0; $g < $gens && $front && count($seen) < 200000; $g++) {
        $next = [];
        foreach (array_chunk($front, 500) as $chunk) {
            $in = implode(',', array_map('intval', $chunk));
            $sql = $dir === 'asc'
                ? "SELECT f.partner1_id AS id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id IN ($in) AND COALESCE(fc.relation_to_partner1,'') NOT IN ('step','foster') UNION SELECT f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id IN ($in) AND COALESCE(fc.relation_to_partner2,'') NOT IN ('step','foster')"
                : "SELECT fc.child_id AS id FROM families f JOIN family_children fc ON fc.family_id=f.id WHERE f.partner1_id IN ($in) OR f.partner2_id IN ($in)";
            foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN) as $id) { $id = (int) $id; if ($id && !isset($seen[$id])) { $seen[$id] = true; $next[] = $id; } }
        }
        $front = $next;
    }
    unset($seen[$start]);
    return array_keys($seen);
}

/** la racine des numéros Sosa (Listes → SOSA, sinon la personne de départ) */
function tc_sosa_root(PDO $pdo): int
{
    $root = 0;
    try { $v = $pdo->query("SELECT value FROM app_settings WHERE key='genealogie-sosa-root'")->fetchColumn(); $d = json_decode((string) $v, true); $root = (int) (is_scalar($d) ? $d : $v); } catch (Throwable $_) {}
    if ($root) { $s = $pdo->prepare('SELECT id FROM persons WHERE id=?'); $s->execute([$root]); if (!$s->fetchColumn()) { $root = 0; } }
    return $root ?: (int) $pdo->query('SELECT id FROM persons WHERE is_start=1 LIMIT 1')->fetchColumn();
}

/** les personnes de « Sosa de … à … » */
function tc_sosa_range(PDO $pdo, int $from, int $to): array
{
    $root = tc_sosa_root($pdo);
    if (!$root || $to < $from) { return []; }
    require_once __DIR__ . '/filiation.php';
    $out = []; $queue = [[$root, 1]]; $guard = 0;
    while ($queue && $guard++ < 100000) {
        [$pid, $n] = array_shift($queue);
        if ($n > $to) { continue; }
        if ($n >= $from) { $out[$pid] = true; }
        [$father, $mother] = filiation_parents($pdo, [$pid])[$pid] ?? [0, 0];
        if ($father) { $queue[] = [$father, $n * 2]; }
        if ($mother) { $queue[] = [$mother, $n * 2 + 1]; }
    }
    return array_keys($out);
}

/** le nom d'une fiche (pour les phrases) ; '' si elle n'existe pas ou ne se montre pas en consultation */
function tc_person_label(PDO $pdo, int $id, bool $kiosk): string
{
    $s = $pdo->prepare('SELECT first_name, last_name, living_status, is_private FROM persons WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r || ($kiosk && ($r['living_status'] === 'living' || (int) $r['is_private'] === 1))) { return ''; }
    return tc_name($r);
}

/** « Parmi quelles personnes » en mots ; '' : le critère ne vaut rien (rien de choisi) */
function tc_who_label(PDO $pdo, array $o, bool $kiosk): string
{
    $w = $o['who'];
    $one = static function (string $sql, int $id) use ($pdo): string { try { $s = $pdo->prepare($sql); $s->execute([$id]); return (string) $s->fetchColumn(); } catch (Throwable $_) { return ''; } };
    switch ($w['mode']) {
        case 'branch':
            if (preg_match('/^b:(\d+)$/', $w['ref'], $m)) { $n = tc_has_table($pdo, 'branches') ? $one('SELECT name FROM branches WHERE id=?', (int) $m[1]) : ''; return $n !== '' ? tc_t('Branche {x}', ['x' => $n]) : ''; }
            if (preg_match('/^s:(.+)$/u', $w['ref'], $m)) { return tc_t('Branche {x}', ['x' => mb_strtoupper($m[1])]); }
            return '';
        case 'asc':
        case 'desc':
            if (!$w['id']) { return ''; }
            $who = tc_person_label($pdo, $w['id'], $kiosk);
            if ($who === '') { return tc_t('une fiche non montrée en consultation'); } // l'ensemble restera vide : rien
            return $w['mode'] === 'asc' ? tc_t('Ascendants de {x}', ['x' => $who]) : tc_t('Descendants de {x}', ['x' => $who]);
        case 'label': $n = $w['id'] ? $one('SELECT name FROM labels WHERE id=?', $w['id']) : ''; return $n !== '' ? tc_t('Étiquette {x}', ['x' => $n]) : '';
        case 'list': $n = $w['id'] && tc_has_table($pdo, 'custom_lists') ? $one('SELECT name FROM custom_lists WHERE id=?', $w['id']) : ''; return $n !== '' ? tc_t('Liste {x}', ['x' => $n]) : '';
        case 'basket': $n = $w['id'] && !$kiosk && tc_has_table($pdo, 'cx_baskets') ? $one('SELECT name FROM cx_baskets WHERE id=?', $w['id']) : ''; return $n !== '' ? tc_t('Panier {x}', ['x' => $n]) : '';
        case 'sosa': return $w['to'] ? tc_t('Sosa {a} à {b}', ['a' => $w['from'], 'b' => $w['to']]) : '';
    }
    return '';
}

/** « Parmi quelles personnes » → temp.tc_who */
function tc_fill_who(PDO $pdo, array $o, bool $kiosk): void
{
    $w = $o['who'];
    tc_temp($pdo, 'tc_who');
    switch ($w['mode']) {
        case 'branch':
            if (preg_match('/^b:(\d+)$/', $w['ref'], $m) && tc_has_table($pdo, 'branch_people')) {
                $pdo->prepare('INSERT OR IGNORE INTO temp.tc_who(id) SELECT person_id FROM branch_people WHERE branch_id=? UNION SELECT root_person_id FROM branches WHERE id=? AND root_person_id IS NOT NULL')->execute([(int) $m[1], (int) $m[1]]);
            } elseif (preg_match('/^s:(.+)$/u', $w['ref'], $m)) {
                $pdo->prepare('INSERT OR IGNORE INTO temp.tc_who(id) SELECT id FROM persons WHERE last_name=? COLLATE NOCASE')->execute([$m[1]]);
            }
            return;
        case 'asc':
        case 'desc':
            if ($w['id'] && tc_person_label($pdo, $w['id'], $kiosk) !== '') { tc_temp_fill($pdo, 'tc_who', tc_walk($pdo, $w['id'], $w['mode'], $w['gens'])); }
            return;
        case 'label': $pdo->prepare("INSERT OR IGNORE INTO temp.tc_who(id) SELECT entity_id FROM label_links WHERE entity_type='person' AND label_id=?")->execute([$w['id']]); return;
        case 'list':
            if (!function_exists('my_list_people_of_lists') && is_file(__DIR__ . '/my_lists.php')) { require_once __DIR__ . '/my_lists.php'; }
            tc_temp_fill($pdo, 'tc_who', function_exists('my_list_people_of_lists') && tc_has_table($pdo, 'custom_lists') ? my_list_people_of_lists($pdo, [$w['id']]) : []);
            return;
        case 'basket':
            if (!$kiosk && tc_has_table($pdo, 'cx_basket_items')) { $pdo->prepare("INSERT OR IGNORE INTO temp.tc_who(id) SELECT ref_id FROM cx_basket_items WHERE kind='person' AND basket_id=?")->execute([$w['id']]); }
            return;
        case 'sosa': tc_temp_fill($pdo, 'tc_who', tc_sosa_range($pdo, $w['from'], $w['to'])); return;
    }
}

function tc_person_shown(PDO $pdo, int $id): bool
{
    $s = $pdo->prepare("SELECT 1 FROM persons WHERE id=? AND COALESCE(living_status,'')<>'living' AND COALESCE(is_private,0)=0"); $s->execute([$id]);
    return (bool) $s->fetchColumn();
}

/** « Où » en mots */
function tc_where_label(PDO $pdo, array $o): string
{
    $w = $o['where'];
    if ($w['place_id']) {
        $s = $pdo->prepare('SELECT name FROM places WHERE id=?'); $s->execute([$w['place_id']]); $n = (string) $s->fetchColumn();
        if ($n === '') { return ''; }
        return $w['km'] > 0 ? tc_t('à {km} km de {p}', ['km' => rtrim(rtrim(number_format($w['km'], 1, ',', ''), '0'), ','), 'p' => $n]) : tc_t('à {p}', ['p' => $n]);
    }
    return $w['text'] !== '' ? tc_t('à {p}', ['p' => $w['text']]) : '';
}

/** « Où » → temp.tc_pl (les lieux) */
function tc_fill_where(PDO $pdo, array $o): void
{
    $w = $o['where'];
    tc_temp($pdo, 'tc_pl');
    if ($w['place_id']) {
        $s = $pdo->prepare('SELECT id, latitude, longitude FROM places WHERE id=?'); $s->execute([$w['place_id']]); $pl = $s->fetch(PDO::FETCH_ASSOC);
        if (!$pl) { return; }
        $ids = [(int) $pl['id']];
        $km = $w['km'];
        if ($km > 0 && $pl['latitude'] !== null && $pl['longitude'] !== null) {
            $lat = (float) $pl['latitude']; $lon = (float) $pl['longitude'];
            $dLat = $km / 111.0; $dLon = $km / max(1.0, 111.0 * cos(deg2rad($lat)));
            $q = $pdo->prepare('SELECT id, latitude, longitude FROM places WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?');
            $q->execute([$lat - $dLat, $lat + $dLat, $lon - $dLon, $lon + $dLon]);
            foreach ($q->fetchAll(PDO::FETCH_NUM) as [$id, $la, $lo]) {
                $a = sin(deg2rad((float) $la - $lat) / 2) ** 2 + cos(deg2rad($lat)) * cos(deg2rad((float) $la)) * sin(deg2rad((float) $lo - $lon) / 2) ** 2;
                if (6371 * 2 * asin(min(1, sqrt($a))) <= $km) { $ids[] = (int) $id; }
            }
        }
        tc_temp_fill($pdo, 'tc_pl', $ids);
        return;
    }
    if ($w['text'] !== '') {
        [$r, $f, $l] = fold_like_params($w['text']);
        $cols = array_map(static fn($c) => fold_like_sql("COALESCE($c,'')", ':r', ':f', ':l'), ['name', 'county', 'state', 'country']);
        $s = $pdo->prepare('INSERT OR IGNORE INTO temp.tc_pl(id) SELECT id FROM places WHERE (id IN (SELECT place_id FROM events WHERE place_id IS NOT NULL)'
            . (tc_has_col($pdo, 'media', 'place_id') ? ' OR id IN (SELECT place_id FROM media WHERE place_id IS NOT NULL)' : '') . ') AND (' . implode(' OR ', $cols) . ')');
        $s->execute([':r' => $r, ':f' => $f, ':l' => $l]);
    }
}

/** 🔒 en consultation : les fiches à ne jamais montrer → temp.tc_hide */
function tc_fill_hide(PDO $pdo): void
{
    tc_temp($pdo, 'tc_hide');
    $pdo->exec("INSERT OR IGNORE INTO temp.tc_hide(id) SELECT id FROM persons WHERE living_status='living' OR COALESCE(is_private,0)=1");
}

/* ═════════════════════════════ Les sortes de résultats ═════════════════════════════ */

/** les médias reliés à ces personnes (directement, par un événement, par une famille) : SQL d'un ensemble de media_id */
function tc_media_of_people_sql(string $set): string
{
    return "SELECT ml.media_id FROM media_links ml WHERE ml.entity_type='person' AND ml.entity_id IN ($set)
        UNION SELECT ml.media_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE e.person_id IN ($set)
        UNION SELECT ml.media_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id JOIN families f ON f.id=e.family_id WHERE f.partner1_id IN ($set) OR f.partner2_id IN ($set)
        UNION SELECT ml.media_id FROM media_links ml JOIN families f ON ml.entity_type='family' AND f.id=ml.entity_id WHERE f.partner1_id IN ($set) OR f.partner2_id IN ($set)";
}

/** les sources citées pour ces personnes ou leurs événements : SQL d'un ensemble de source_record_id */
function tc_sources_of_people_sql(string $set): string
{
    return "SELECT sl.source_record_id FROM source_links sl WHERE sl.entity_type='person' AND sl.entity_id IN ($set)
        UNION SELECT sl.source_record_id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE e.person_id IN ($set)
        UNION SELECT sl.source_record_id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id JOIN families f ON f.id=e.family_id WHERE f.partner1_id IN ($set) OR f.partner2_id IN ($set)";
}

/** les personnes qui ont un événement qui répond à {E} (condition sur e) : SQL d'un ensemble de person_id */
function tc_people_with_event_sql(string $cond): string
{
    return "SELECT e.person_id FROM events e WHERE e.person_id IS NOT NULL AND ($cond)
        UNION SELECT f.partner1_id FROM events e JOIN families f ON f.id=e.family_id WHERE ($cond)
        UNION SELECT f.partner2_id FROM events e JOIN families f ON f.id=e.family_id WHERE ($cond)";
}

/**
 * Les sortes de résultats. Chacune : la partie (« Où chercher »), la table, les colonnes du texte cherché (self : la ligne elle-même ;
 * via : d'autres tables, en ensembles de numéros), et ses critères (f) ; un critère absent de f : la sorte est laissée de côté.
 */
function tc_kinds(PDO $pdo, array $o): array
{
    $ev = static fn(string $extra = '') => "e.year BETWEEN :y1 AND :y2" . ($o['when']['type'] ? ' AND e.event_type_id=:et' : '') . $extra;
    $K = [];
    /* 👤 Personnes : nom, autres noms, métier, notes, événements (titre, description) et lieux de leurs événements */
    $K['person'] = ['part' => 'persons', 'label' => 'Personnes', 'from' => 'persons p', 'id' => 'p.id',
        'self' => ["COALESCE(p.first_name,'')||' '||COALESCE(p.middle_name,'')||' '||COALESCE(p.last_name,'')", "COALESCE(p.occupation,'')"],
        'via' => [
            ["SELECT n.entity_id FROM notes n WHERE n.entity_type='person' AND ({c})", ["COALESCE(n.title,'')", "COALESCE(n.body,'')"]],
            ["SELECT v.person_id FROM name_variants v WHERE {c}", ["COALESCE(v.first_name,'')||' '||COALESCE(v.last_name,'')"]],
            ["SELECT e.person_id FROM events e WHERE e.person_id IS NOT NULL AND ({c})", ["COALESCE(e.title,'')", "COALESCE(e.description,'')"]],
            ["SELECT e.person_id FROM events e WHERE e.person_id IS NOT NULL AND e.place_id IN (SELECT pl.id FROM places pl WHERE {c})", ["COALESCE(pl.name,'')"]],
        ],
        'phon' => true,
        'select' => "p.id, p.first_name, p.middle_name, p.last_name, p.occupation, p.created_at, p.updated_at,
            (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year>0) AS y_birth,
            (SELECT max(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.year>0) AS y_death",
        'order' => 'p.last_name COLLATE NOCASE, p.first_name COLLATE NOCASE, p.id',
        'f' => [
            'who' => 'p.id IN (SELECT id FROM temp.tc_who)',
            'when_event' => 'p.id IN (' . tc_people_with_event_sql($ev()) . ')',
            'when_added' => 'p.created_at', 'when_modified' => 'p.updated_at',
            'where' => 'p.id IN (' . tc_people_with_event_sql('e.place_id IN (SELECT id FROM temp.tc_pl)' . tc_lieude_sql($o)) . ')',
            'src' => "p.id IN (SELECT sl.entity_id FROM source_links sl WHERE sl.entity_type='person' UNION SELECT e.person_id FROM events e JOIN source_links sl ON sl.entity_type='event' AND sl.entity_id=e.id)",
            'photo' => "(p.portrait_media_id IS NOT NULL OR p.id IN (SELECT ml.entity_id FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type='person' AND m.media_type='image'))",
            'kiosk' => 'p.id NOT IN (SELECT id FROM temp.tc_hide)',
        ]];
    /* 📜 Sources (et leurs citations : page, note) */
    $K['source'] = ['part' => 'sources', 'label' => 'Sources', 'from' => 'sources s', 'id' => 's.id',
        'self' => array_map(static fn($c) => "COALESCE(s.$c,'')", array_values(array_filter(['title', 'author', 'agency', 'publication', 'text', 'archive_cote'], static fn($c) => tc_has_col($pdo, 'sources', $c)))),
        'via' => [["SELECT sl.source_record_id FROM source_links sl WHERE {c}", ["COALESCE(sl.page,'')", "COALESCE(sl.note,'')"]]],
        'select' => 's.id, s.title, s.author, s.publication, s.text' . (tc_has_col($pdo, 'sources', 'archive_cote') ? ', s.archive_cote' : ", '' AS archive_cote"),
        'order' => 's.title COLLATE NOCASE, s.id',
        'f' => [
            'who' => 's.id IN (' . tc_sources_of_people_sql('SELECT id FROM temp.tc_who') . ')',
            'when_event' => "s.id IN (SELECT sl.source_record_id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE " . $ev() . ')',
            'where' => "s.id IN (SELECT sl.source_record_id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE e.place_id IN (SELECT id FROM temp.tc_pl))",
            'txt' => "trim(COALESCE(s.text,''))<>''",
            'kiosk' => 's.id NOT IN (' . tc_sources_of_people_sql('SELECT id FROM temp.tc_hide') . ')',
        ]];
    /* 📜 Actes transcrits (Atelier de transcription) */
    if (tc_has_table($pdo, 'act_transcriptions')) {
        $actPeople = static fn(string $set) => "EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(a.data_json) THEN a.data_json ELSE '{}' END, '$.people') j WHERE CAST(json_extract(j.value, '$.person_id') AS INTEGER) IN ($set))";
        $K['act'] = ['part' => 'sources', 'label' => 'Transcriptions', 'from' => 'act_transcriptions a', 'id' => 'a.id',
            'self' => ["COALESCE(a.title,'')", "COALESCE(a.place,'')", "COALESCE(a.source,'')", "COALESCE(a.body,'')", "COALESCE(a.date_text,'')"],
            'via' => [],
            'select' => 'a.id, a.title, a.kind, a.media_id, a.date_text, a.place, a.source, a.body, a.created_at, a.updated_at, tc_year(a.date_text) AS y',
            'order' => 'a.id DESC',
            'f' => [
                'who' => $actPeople('SELECT id FROM temp.tc_who'),
                'when_event' => 'tc_year(a.date_text) BETWEEN :y1 AND :y2',
                'when_added' => 'a.created_at', 'when_modified' => 'a.updated_at',
                'txt' => "trim(COALESCE(a.body,''))<>''",
                'kiosk' => 'NOT ' . $actPeople('SELECT id FROM temp.tc_hide') . ' AND (a.media_id IS NULL OR a.media_id NOT IN (' . tc_media_of_people_sql('SELECT id FROM temp.tc_hide') . '))' . (function_exists('sealed_media_sql') ? sealed_media_sql($pdo, 'COALESCE(a.media_id,0)') : ''),
            ]];
    }
    /* 🖼 Documents et photos : titres, descriptions, cotes, textes lus */
    $mcols = array_values(array_filter(['title', 'description', 'document_title', 'document_reference', 'transcription', 'archive_series', 'correspondent_name'], static fn($c) => tc_has_col($pdo, 'media', $c)));
    $hasMPlace = tc_has_col($pdo, 'media', 'place_id');
    $K['media'] = ['part' => 'documents', 'label' => 'Documents', 'from' => 'media m', 'id' => 'm.id',
        'self' => array_map(static fn($c) => "COALESCE(m.$c,'')", $mcols),
        'via' => tc_has_table($pdo, 'act_transcriptions') ? [["SELECT a.media_id FROM act_transcriptions a WHERE a.media_id IS NOT NULL AND ({c})", ["COALESCE(a.body,'')"]]] : [],
        'select' => "m.id, m.title, m.document_title, m.filename, m.media_type, m.date_text, m.description, m.transcription, m.created_at, tc_year(m.date_text) AS y"
            . (tc_has_col($pdo, 'media', 'postcard_group') ? ', m.postcard_group' : ", '' AS postcard_group") . (tc_has_col($pdo, 'media', 'correspondence_type') ? ', m.correspondence_type' : ", '' AS correspondence_type"),
        'order' => 'm.id DESC',
        'f' => [
            'who' => 'm.id IN (' . tc_media_of_people_sql('SELECT id FROM temp.tc_who') . ')',
            'when_event' => "(tc_year(m.date_text) BETWEEN :y1 AND :y2 OR m.id IN (SELECT ml.media_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE " . $ev() . '))',
            'when_added' => 'm.created_at',
            'where' => '(' . ($hasMPlace ? 'm.place_id IN (SELECT id FROM temp.tc_pl) OR ' : '') . "m.id IN (SELECT ml.media_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE e.place_id IN (SELECT id FROM temp.tc_pl)))",
            'src' => "m.id IN (SELECT ml.media_id FROM media_links ml WHERE ml.entity_type='source')",
            'txt' => "(trim(COALESCE(m.transcription,''))<>''" . (tc_has_table($pdo, 'act_transcriptions') ? " OR m.id IN (SELECT a.media_id FROM act_transcriptions a WHERE trim(a.body)<>'')" : '') . ')',
            'kiosk' => 'm.id NOT IN (' . tc_media_of_people_sql('SELECT id FROM temp.tc_hide') . ') AND m.id NOT IN (SELECT portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL AND id IN (SELECT id FROM temp.tc_hide))' . (function_exists('sealed_media_sql') ? sealed_media_sql($pdo, 'm.id') : ''),
        ]];
    /* 🕵️ Enquêtes (et leurs pistes) */
    if (tc_has_table($pdo, 'investigations')) {
        $K['investigation'] = ['part' => 'investigations', 'label' => 'Enquêtes', 'from' => 'investigations i', 'id' => 'i.id',
            'self' => ["COALESCE(i.title,'')", "COALESCE(i.question,'')", "COALESCE(i.known_facts,'')", "COALESCE(i.documents,'')"],
            'via' => tc_has_table($pdo, 'investigation_items') ? [["SELECT it.investigation_id FROM investigation_items it WHERE {c}", ["COALESCE(it.title,'')", "COALESCE(it.notes,'')"]]] : [],
            'select' => 'i.id, i.title, i.question, i.known_facts, i.status, i.person_id, i.created_at, i.updated_at',
            'order' => 'i.updated_at DESC, i.id DESC',
            'f' => ['who' => 'i.person_id IN (SELECT id FROM temp.tc_who)', 'when_added' => 'i.created_at', 'when_modified' => 'i.updated_at',
                'kiosk' => 'i.person_id NOT IN (SELECT id FROM temp.tc_hide)' . (tc_has_table($pdo, 'investigation_conf') ? ' AND i.id NOT IN (SELECT investigation_id FROM investigation_conf WHERE conf=1)' : '')]]; // 🔐 enquête confidentielle : introuvable en consultation (lib/enquete_modeles.php)
    }
    /* 📍 Lieux cités (pas les 80 000 lieux du répertoire) */
    $K['place'] = ['part' => 'places', 'label' => 'Lieux', 'from' => 'places pl', 'id' => 'pl.id',
        'self' => ["COALESCE(pl.name,'')", "COALESCE(pl.alternate_names,'')", "COALESCE(pl.county,'')", "COALESCE(pl.state,'')", "COALESCE(pl.country,'')", "COALESCE(pl.description,'')"],
        'via' => [],
        'base' => 'pl.id IN (SELECT place_id FROM events WHERE place_id IS NOT NULL' . ($hasMPlace ? ' UNION SELECT place_id FROM media WHERE place_id IS NOT NULL' : '') . ')',
        'select' => 'pl.id, pl.name, pl.county, pl.country, pl.description, (SELECT count(*) FROM events e WHERE e.place_id=pl.id) AS uses',
        'order' => 'pl.name COLLATE NOCASE, pl.id',
        'f' => ['who' => 'pl.id IN (SELECT e.place_id FROM events e WHERE e.person_id IN (SELECT id FROM temp.tc_who))',
            'when_event' => 'pl.id IN (SELECT e.place_id FROM events e WHERE ' . $ev() . ')',
            'where' => 'pl.id IN (SELECT id FROM temp.tc_pl)']];
    /* 🧰 Atelier, Journal, Paniers (jamais en consultation) */
    if (tc_has_table($pdo, 'atelier_items') && tc_has_table($pdo, 'atelier_projects')) {
        $K['atelier'] = ['part' => 'work', 'label' => 'Atelier', 'from' => 'atelier_items ai JOIN atelier_projects ap ON ap.id=ai.project_id', 'id' => 'ai.id',
            'self' => ["COALESCE(ai.title,'')", "COALESCE(ai.data_json,'')", "COALESCE(ap.title,'')"], 'via' => [], 'base' => 'ai.trashed=0',
            'select' => 'ai.id, ai.title, ai.type, ai.data_json, ai.project_id, ap.title AS project, ai.created_at, ai.updated_at', 'order' => 'ai.updated_at DESC',
            'f' => ['when_added' => 'ai.created_at', 'when_modified' => 'ai.updated_at']];
    }
    if (tc_has_table($pdo, 'research_journal')) {
        $K['journal'] = ['part' => 'work', 'label' => 'Journal', 'from' => 'research_journal rj', 'id' => 'rj.id',
            'self' => ["COALESCE(rj.title,'')", "COALESCE(rj.body,'')", "COALESCE(rj.result,'')", "COALESCE(rj.next_step,'')"], 'via' => [],
            'select' => 'rj.id, rj.title, rj.body, rj.result, rj.next_step, rj.person_id, rj.created_at, rj.updated_at', 'order' => 'rj.updated_at DESC',
            'f' => ['who' => 'rj.person_id IN (SELECT id FROM temp.tc_who)', 'when_added' => 'rj.created_at', 'when_modified' => 'rj.updated_at']];
    }
    if (tc_has_table($pdo, 'cx_basket_items') && tc_has_table($pdo, 'cx_baskets')) {
        $K['basket'] = ['part' => 'work', 'label' => 'Paniers', 'from' => 'cx_basket_items bi JOIN cx_baskets b ON b.id=bi.basket_id', 'id' => 'bi.id',
            'self' => ["COALESCE(bi.title,'')", "COALESCE(bi.value,'')", tc_has_col($pdo, 'cx_basket_items', 'note') ? "COALESCE(bi.note,'')" : "''", "COALESCE(b.name,'')"], 'via' => [],
            'select' => 'bi.id, bi.title, bi.value, bi.kind, bi.ref_id, bi.basket_id, b.name AS basket, bi.created_at', 'order' => 'bi.id DESC',
            'f' => ['when_added' => 'bi.created_at']];
    }
    if (tc_has_table($pdo, 'standalone_reminders')) { // ⏰ les rappels, et les tâches de « ✅ Ma liste à faire » (catégorie « À faire », lib/taches_carre.php)
        $K['reminder'] = ['part' => 'work', 'label' => 'Rappels', 'from' => 'standalone_reminders sr', 'id' => 'sr.id',
            'self' => ["COALESCE(sr.title,'')", "COALESCE(sr.notes,'')"], 'via' => [],
            'select' => 'sr.id, sr.title, sr.notes, sr.reminder_due_at, sr.reminder_category, sr.reminder_done, sr.created_at, sr.updated_at', 'order' => 'sr.reminder_done, sr.reminder_due_at, sr.id',
            'f' => ['when_added' => 'sr.created_at', 'when_modified' => 'sr.updated_at']];
    }
    /* ⚖️ Successions (jamais en consultation) */
    if (tc_has_table($pdo, 'succession_acts')) {
        $K['succ_act'] = ['part' => 'succession', 'label' => 'Héritages des ancêtres', 'from' => 'succession_acts sa', 'id' => 'sa.id',
            'self' => ["COALESCE(sa.title,'')", "COALESCE(sa.notes,'')", "COALESCE(sa.notary_text,'')", "COALESCE(sa.office_text,'')", "COALESCE(sa.place_text,'')", "COALESCE(sa.cote,'')"], 'via' => [],
            'base' => 'sa.deleted_at IS NULL', 'select' => 'sa.id, sa.title, sa.kind, sa.date_text, sa.year AS y, sa.notes, sa.place_text, sa.created_at, sa.updated_at', 'order' => 'sa.year, sa.id',
            'f' => ['when_event' => 'sa.year BETWEEN :y1 AND :y2', 'when_added' => 'sa.created_at', 'when_modified' => 'sa.updated_at']];
    }
    if (tc_has_table($pdo, 'succ_cases')) {
        $K['succ_case'] = ['part' => 'succession', 'label' => 'Recherche d’héritiers', 'from' => 'succ_cases sc', 'id' => 'sc.id',
            'self' => ["COALESCE(sc.title,'')", "COALESCE(sc.number,'')", "COALESCE(sc.situation,'')", "COALESCE(sc.testament,'')", "COALESCE(sc.notary_text,'')", "COALESCE(sc.hypothesis_note,'')", "COALESCE(sc.death_place_text,'')"], 'via' => [],
            'base' => 'sc.deleted_at IS NULL', 'select' => 'sc.id, sc.title, sc.number, sc.situation, sc.death_date_text, sc.created_at, sc.updated_at, tc_year(sc.death_iso) AS y', 'order' => 'sc.updated_at DESC',
            'f' => ['who' => 'sc.deceased_id IN (SELECT id FROM temp.tc_who)', 'when_event' => 'tc_year(sc.death_iso) BETWEEN :y1 AND :y2', 'when_added' => 'sc.created_at', 'when_modified' => 'sc.updated_at']];
    }
    if (tc_has_table($pdo, 'rgt_lignes')) { require_once __DIR__ . '/registre_entier.php'; $K['regline'] = rgt_tc_kind($pdo); } // 📚 les noms d'un registre relevé (« Tout un registre »)
    foreach ($K as $kk => &$kind) { $kind['f'] += tc_x_filters($pdo, $o, $kk); }
    if (function_exists('tc_fam_filters')) { foreach ($K as $kk => &$kind) { $kind['f'] += tc_fam_filters($pdo, $o, $kk); } } // 🔎 « fam »
    unset($kind);
    if (function_exists('tcp_kinds')) { tcp_kinds($pdo, $o, $K); } // 🔎 « pers » : Cartes, Trésors, Corbeille + leurs critères (lib/tout_chercher_pers.php)
    return $K;
}

/** « Lieu de : naissance / décès / mariage » : seulement ces événements pour le critère « Où » */
function tc_lieude_sql(array $o): string
{
    $tags = ['naissance' => "'BIRT','CHR','BAPM'", 'deces' => "'DEAT','BURI','CREM'", 'mariage' => "'MARR','MARB','MARC','MARL','MARS','ENGA'"][$o['f']['lieude'] ?? ''] ?? '';
    return $tags !== '' ? " AND e.event_type_id IN (SELECT id FROM event_types WHERE gedcom_tag IN ($tags))" : '';
}

/** les critères ++ de chaque sorte (une sorte sans le critère est laissée de côté, et c'est dit) */
function tc_x_filters(PDO $pdo, array $o, string $kk): array
{
    $fl = static fn(string $col, string $n) => fold_like_sql("COALESCE($col,'')", ":x{$n}_r", ":x{$n}_f", ":x{$n}_l");
    $rng = static fn(string $expr, string $n) => "($expr) BETWEEN CAST(:x{$n}1 AS REAL) AND CAST(:x{$n}2 AS REAL)"; // (PDO lie en texte : sans CAST, une expression ne se compare jamais à un nombre)
    $birth = "SELECT e.person_id AS pid, min(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year>0 AND e.person_id IS NOT NULL GROUP BY e.person_id";
    $death = "SELECT e.person_id AS pid, max(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.year>0 AND e.person_id IS NOT NULL GROUP BY e.person_id";
    $tag = static fn(string $tags, string $cond) => "SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ($tags) AND e.person_id IS NOT NULL AND ($cond)";
    switch ($kk) {
        case 'person':
            $f = [
                'x_sexe' => 'p.gender = :xsexe', 'x_statut' => 'p.living_status = :xstatut',
                'x_nom' => '(' . $fl('p.last_name', 'nom') . ' OR p.id IN (SELECT v.person_id FROM name_variants v WHERE ' . $fl('v.last_name', 'nom') . '))',
                'x_prenom' => '(' . $fl('p.first_name', 'prenom') . ' OR ' . $fl('p.middle_name', 'prenom') . ')',
                'x_metier' => '(' . $fl('p.occupation', 'metier') . ' OR p.id IN (' . $tag("'OCCU'", $fl("e.description||' '||e.title", 'metier')) . '))',
                'x_metierpere' => "p.id IN (SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id JOIN persons pp ON pp.id IN (f.partner1_id, f.partner2_id) AND pp.gender<>'female' WHERE " . $fl('pp.occupation', 'metierpere') . ')',
                'x_cause' => 'p.id IN (' . $tag("'DEAT','BURI'", $fl("e.cause||' '||e.description", 'cause')) . ')',
                'x_enfants' => $rng('(SELECT count(*) FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id=p.id) + (SELECT count(*) FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner2_id=p.id)', 'enfants'),
                'x_mariages' => $rng('(SELECT count(*) FROM families f WHERE f.partner1_id=p.id AND f.partner2_id IS NOT NULL) + (SELECT count(*) FROM families f WHERE f.partner2_id=p.id AND f.partner1_id IS NOT NULL)', 'mariages'),
                'x_sansparents' => 'NOT EXISTS (SELECT 1 FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=p.id AND (f.partner1_id IS NOT NULL OR f.partner2_id IS NOT NULL))',
                'x_sansconjoint' => 'NOT EXISTS (SELECT 1 FROM families f WHERE f.partner1_id=p.id AND f.partner2_id IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM families f WHERE f.partner2_id=p.id AND f.partner1_id IS NOT NULL)',
                'x_agedeces' => "p.id IN (SELECT b.pid FROM ($birth) b JOIN ($death) d ON d.pid=b.pid WHERE " . $rng('d.y-b.y', 'agedeces') . ')',
                'x_agemariage' => "p.id IN (SELECT b.pid FROM ($birth) b JOIN (SELECT f.partner1_id AS pid, e.year AS y FROM events e JOIN families f ON f.id=e.family_id JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='MARR' AND e.year>0
                    UNION ALL SELECT f.partner2_id, e.year FROM events e JOIN families f ON f.id=e.family_id JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='MARR' AND e.year>0) m ON m.pid=b.pid WHERE " . $rng('m.y-b.y', 'agemariage') . ')',
                'x_distance' => 'p.id IN (SELECT id FROM temp.tc_x_dist WHERE km IS NOT NULL AND ' . $rng('km', 'distance') . ')',
                'x_migration' => 'p.id IN (SELECT id FROM temp.tc_x_dist WHERE moved=1)',
                'x_etranger' => 'p.id IN (' . tc_people_with_event_sql("e.place_id IN (SELECT id FROM places WHERE trim(COALESCE(country,''))<>'' AND lower(trim(country)) NOT IN ('france','fr'))") . ')',
                'x_sansdate' => 'p.id IN (SELECT person_id FROM events WHERE person_id IS NOT NULL AND COALESCE(year,0)=0)',
                'x_sanslieu' => 'p.id IN (SELECT person_id FROM events WHERE person_id IS NOT NULL AND place_id IS NULL)',
                'x_sanscoord' => 'p.id IN (SELECT e.person_id FROM events e JOIN places pl ON pl.id=e.place_id WHERE e.person_id IS NOT NULL AND (pl.latitude IS NULL OR pl.longitude IS NULL))',
                'x_dateapprox' => "p.id IN (SELECT person_id FROM events WHERE person_id IS NOT NULL AND (" . implode(' OR ', array_map(static fn($w) => "date_text LIKE '$w%'", ['vers', 'env', 'avant', 'apr', 'entre', 'ABT', 'BEF', 'AFT', 'BET', 'EST', 'CAL', '~', 'circa', 'ca.'])) . '))',
                'x_sources2' => "(SELECT count(*) FROM (SELECT sl.source_record_id FROM source_links sl WHERE sl.entity_type='person' AND sl.entity_id=p.id UNION SELECT sl.source_record_id FROM source_links sl JOIN events e ON sl.entity_type='event' AND sl.entity_id=e.id WHERE e.person_id=p.id)) >= 2",
                'x_pendant' => 'p.id IN (SELECT id FROM temp.tc_x_pend)',
            ];
            if (tc_has_col($pdo, 'persons', 'is_bookmarked')) { $f['x_favori'] = 'p.is_bookmarked=1'; }
            if (tc_has_col($pdo, 'persons', 'mort_pour_la_france')) { $f['x_mpf'] = "CAST(COALESCE(p.mort_pour_la_france,'') AS TEXT) IN ('1','yes','oui','true')"; }
            if (tc_has_table($pdo, 'succ_cases')) { $f['x_succession'] = 'p.id IN (SELECT deceased_id FROM succ_cases WHERE deleted_at IS NULL AND deceased_id IS NOT NULL)'; }
            if (tc_has_table($pdo, 'investigations')) { $f['x_enquete'] = 'p.id IN (SELECT person_id FROM investigations WHERE ' . $fl('title', 'enquete') . ')'; }
            return $f;
        case 'source':
            return tc_has_col($pdo, 'sources', 'archive_cote') ? ['x_cote' => $fl('s.archive_cote', 'cote')] : [];
        case 'act':
            return ['x_cote' => $fl('a.source', 'cote')];
        case 'media':
            $f = ['x_sansdate' => "trim(COALESCE(m.date_text,''))=''",
                'x_personne' => "(m.id IN (SELECT media_id FROM media_links WHERE entity_type='person') OR m.id IN (SELECT portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL))",
                'x_sanslien' => 'm.id NOT IN (SELECT media_id FROM media_links) AND m.id NOT IN (SELECT portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL)'];
            if (tc_has_col($pdo, 'media', 'document_reference')) { $f['x_cote'] = $fl('m.document_reference', 'cote'); }
            if (tc_has_col($pdo, 'media', 'correspondent_name')) { $f['x_correspondant'] = $fl('m.correspondent_name', 'correspondant'); }
            return $f;
        case 'investigation':
            return ['x_enquete' => $fl('i.title', 'enquete')];
    }
    return [];
}

/* ═════════════════════════════ Le SQL d'une sorte ═════════════════════════════ */

/** « la colonne contient le mot n° k » : sans accents (fold_like_sql), affiné par tc_rx quand il faut (mot entier, début, accents exacts) */
function tc_col_match(string $col, int $k, array $t, array $o): string
{
    $sql = fold_like_sql($col, ":r$k", ":f$k", ":l$k");
    return (!empty($o['word']) || $t['prefix'] || empty($o['accents']) || !empty($o['casse'])) ? "($sql AND tc_rx($col, $k))" : $sql;
}

/** la condition SQL de l'arbre pour une sorte ; $phon : n° du mot → paramètres de ses clés phonétiques */
function tc_sql(array $n, array $kind, array $o, array $phon, bool $mat = false): string
{
    if ($n['t'] === 'not') { return 'NOT ' . tc_sql($n['c'], $kind, $o, $phon, $mat); }
    if ($n['t'] === 'and' || $n['t'] === 'or') { return '(' . implode($n['t'] === 'and' ? ' AND ' : ' OR ', array_map(static fn($x) => tc_sql($x, $kind, $o, $phon, $mat), $n['c'])) . ')'; }
    $k = $n['k'];
    if ($mat) { return '(' . $kind['id'] . " IN (SELECT id FROM temp.tc_m{$k}))"; } // l'ensemble du mot, calculé une fois (tc_search_data)
    $or = $kind['self'] ? ['(' . implode(' OR ', array_map(static fn($c) => tc_col_match($c, $k, $n, $o), $kind['self'])) . ')'] : [];
    $subs = [];
    foreach ($kind['via'] as [$tmpl, $cols]) { $subs[] = str_replace('{c}', implode(' OR ', array_map(static fn($c) => tc_col_match($c, $k, $n, $o), $cols)), $tmpl); }
    if (!empty($kind['phon']) && isset($phon[$k])) { $subs[] = $phon[$k]; }
    if (isset($kind['xtra'][$k])) { $subs[] = $kind['xtra'][$k]; } // 🔤 fautes tolérées, variantes de prénoms, anciens noms (tcp_prepare)
    if ($subs) { $or[] = $kind['id'] . ' IN (' . implode(' UNION ', $subs) . ')'; }
    return '(' . ($or ? implode(' OR ', $or) : '0') . ')';
}

/** les paramètres utilisés par une requête, et seulement eux (PDO refuse un paramètre en trop) */
function tc_run(PDO $pdo, string $sql, array $params): array
{
    $use = array_filter($params, static fn($k) => (bool) preg_match('/' . preg_quote($k, '/') . '(?![A-Za-z0-9_])/', $sql), ARRAY_FILTER_USE_KEY);
    $s = $pdo->prepare($sql);
    $s->execute($use);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    $s->closeCursor();
    return $rows;
}

/** les fonctions SQL : tc_rx(texte, n°) et tc_year(date écrite) */
function tc_register(PDO $pdo, array $rx): void
{
    $GLOBALS['TC_RX'] = $rx;
    $det = defined('PDO::SQLITE_DETERMINISTIC') ? PDO::SQLITE_DETERMINISTIC : 0;
    $pdo->sqliteCreateFunction('tc_rx', static function ($v, $k): int { $r = $GLOBALS['TC_RX'][(int) $k] ?? null; return $r !== null && $v !== null && @preg_match($r, (string) $v) ? 1 : 0; }, 2);
    $pdo->sqliteCreateFunction('tc_year', static fn($v): ?int => $v !== null && preg_match('/(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)/', (string) $v, $m) ? (int) $m[1] : null, 1, $det);
}

/* ═════════════════════════════ La recherche ═════════════════════════════ */

/** ce que la recherche va faire (la phrase sous la barre) et les critères en étiquettes, sans chercher */
function tc_explain_data(PDO $pdo, array $g): array
{
    $kiosk = tc_kiosk();
    [$o, $rest] = tc_full_options($pdo, $g, $kiosk);
    $chips = tc_chips($pdo, $o, $kiosk);
    $p = tc_parse($rest);
    if (isset($p['error'])) { return ['ok' => false, 'problem' => $p['error'], 'chips' => $chips]; }
    return ['ok' => true, 'sentence' => tc_sentence($p['ast'], $o, $chips), 'chips' => $chips];
}

/** les noms des parties */
function tc_part_names(): array
{
    return ['persons' => 'Personnes', 'sources' => 'Sources et transcriptions', 'documents' => 'Documents et photos', 'investigations' => 'Enquêtes', 'sheets' => 'Fiches',
        'places' => 'Lieux', 'work' => 'Atelier, Journal, Paniers', 'succession' => 'Successions', 'data' => 'Données installées',
        'maps' => 'Cartes et diagrammes', 'games' => 'Trésors', 'trash' => 'Corbeille'];
}

/** la phrase : « Cherche … » + « Dans : … » + les options et les critères */
function tc_sentence(?array $ast, array $o, array $chips): string
{
    $names = tc_part_names();
    $s = ($ast ? tc_t('Cherche {x}', ['x' => tc_say($ast)]) : tc_t('Montre tout ce qui répond aux critères')) . '. ';
    $s .= tc_t('Dans : {x}.', ['x' => implode(', ', array_map(static fn($p) => tc_t($names[$p]), $o['parts']))]);
    $bits = [];
    if ($ast) {
        $bits[] = $o['accents'] ? tc_t('sans tenir compte des accents') : tc_t('en respectant les accents');
        if ($o['word']) { $bits[] = tc_t('mots entiers seulement'); }
        if ($o['phon']) { $bits[] = tc_t('noms qui se prononcent pareil aussi'); }
        if (!empty($o['phon_est'])) { $bits[] = tc_t('noms d’Europe de l’Est qui se ressemblent (Schmidt ≈ Szmit)'); } // 🔤 lib/idees36_a.php
    }
    foreach ($chips as $c) { if ($c['k'] !== 'parts') { $bits[] = $c['k'] === 'who' ? tc_t('parmi : {x}', ['x' => $c['t']]) : $c['t']; } }
    if ($bits) { $s .= ' ' . mb_strtoupper(mb_substr($bits[0], 0, 1)) . mb_substr($bits[0], 1) . (count($bits) > 1 ? ', ' . implode(', ', array_slice($bits, 1)) : '') . '.'; }
    return $s;
}

/** les critères ajoutés, en étiquettes : [{k: parts|who|when|where|docs|state, t}] */
function tc_chips($pdo, array $o, bool $kiosk): array
{
    $c = [];
    $def = $kiosk ? array_values(array_diff(TC_DEFAULT_PARTS, ['work', 'succession'])) : TC_DEFAULT_PARTS;
    if ($o['parts'] !== $def) { $names = tc_part_names(); $c[] = ['k' => 'parts', 't' => tc_t('Dans : {x}', ['x' => implode(', ', array_map(static fn($p) => tc_t($names[$p]), $o['parts']))])]; }
    if ($o['who']['mode'] !== 'all' && ($t = tc_who_label($pdo, $o, $kiosk)) !== '') { $c[] = ['k' => 'who', 't' => $t]; }
    $w = $o['when'];
    if ($w['from'] !== null || $w['to'] !== null || ($w['type'] && $w['on'] === 'event')) {
        $on = ['event' => tc_t('date de l’événement'), 'added' => tc_t('date d’ajout'), 'modified' => tc_t('date de modification')][$w['on']];
        $span = $w['from'] !== null && $w['to'] !== null ? tc_t('de {a} à {b}', ['a' => $w['from'], 'b' => $w['to']]) : ($w['from'] !== null ? tc_t('depuis {a}', ['a' => $w['from']]) : ($w['to'] !== null ? tc_t('jusqu’à {b}', ['b' => $w['to']]) : ''));
        if ($w['type'] && $w['on'] === 'event') { $s = $pdo->prepare('SELECT label FROM event_types WHERE id=?'); $s->execute([$w['type']]); $span = trim(tc_t('événement : {x}', ['x' => (string) $s->fetchColumn()]) . ' ' . $span); }
        $c[] = ['k' => 'when', 't' => trim($span . ' (' . $on . ')')];
    } elseif ($w['on'] !== 'event' && $w['days'] > 0) {
        $c[] = ['k' => 'when', 't' => ($w['on'] === 'added' ? tc_t('ajouté ces {n} derniers jours', ['n' => $w['days']]) : tc_t('modifié ces {n} derniers jours', ['n' => $w['days']]))];
    }
    if (($t = tc_where_label($pdo, $o)) !== '') { $c[] = ['k' => 'where', 't' => $t]; }
    $d = $o['docs'];
    if (tc_docs_on($o)) {
        $parts = [];
        if ($d['kind'] !== '') { $parts[] = tc_t(['acte' => 'actes', 'photo' => 'photos', 'carte' => 'cartes postales', 'lettre' => 'lettres'][$d['kind']]); }
        if ($d['fmt']) { $parts[] = implode(', ', array_map(static fn($f) => tc_t(['image' => 'images', 'pdf' => 'PDF', 'audio' => 'sons', 'video' => 'vidéos'][$f]), $d['fmt'])); }
        if ($d['mo'] > 0) { $parts[] = tc_t('plus de {n} Mo', ['n' => rtrim(rtrim(number_format($d['mo'], 1, ',', ''), '0'), ',')]); }
        if ($d['px'] > 0) { $parts[] = tc_t('au moins {n} px de large', ['n' => $d['px']]); }
        $c[] = ['k' => 'docs', 't' => tc_t('documents : {x}', ['x' => implode(' · ', $parts)])];
    }
    $st = $o['state']; $sb = [];
    if ($st['src'] !== '') { $sb[] = $st['src'] === 'with' ? tc_t('avec une source') : tc_t('sans source'); }
    if ($st['txt'] !== '') { $sb[] = $st['txt'] === 'with' ? tc_t('avec du texte lu') : tc_t('sans texte lu'); }
    if ($st['photo'] !== '') { $sb[] = $st['photo'] === 'with' ? tc_t('avec une photo') : tc_t('sans photo'); }
    if ($sb) { $c[] = ['k' => 'state', 't' => implode(', ', $sb)]; }
    // les critères ++ (panneau « ＋ Ajouter un critère » ou clé:valeur dans la barre)
    foreach ($o['f'] ?? [] as $k => $v) { if (($t = tc_f_label((string) $k, $v)) !== '') { $c[] = ['k' => 'f:' . $k, 't' => $t]; } }
    return $c;
}

/**
 * api.php?action=tout_chercher&q=…&o={…}[&part=…] → {ok, sentence, chips, terms: [{rx}], groups: [{key, label, n, more, items}], skipped, kiosk, ver, ms}
 * ou {ok: false, problem} (« problem », pas « error » : api() de la page en ferait une exception ; une faute de frappe dans la recherche : jamais une erreur du serveur).
 * « part » : une seule partie (la page les demande une à une et les montre dès qu'elles arrivent).
 * Les mots passent par l'index FTS5 (lib/tout_chercher_index.php) quand il est là ; sinon, comme avant, par LIKE.
 */
function tc_search_data(PDO $pdo, array $g): array
{
    $t0 = microtime(true);
    $kiosk = tc_kiosk();
    [$o, $rest] = tc_full_options($pdo, $g, $kiosk);
    $only = in_array((string) ($g['part'] ?? ''), TC_PARTS, true) ? (string) $g['part'] : '';
    $want = static fn(string $part): bool => in_array($part, $o['parts'], true) && ($only === '' || $only === $part);
    $p = tc_parse($rest);
    if (isset($p['error'])) { return ['ok' => false, 'problem' => $p['error'], 'chips' => tc_chips($pdo, $o, $kiosk)]; }
    $ast = $p['ast']; $terms = $p['terms'];
    $active = tc_active($o);
    $docsOn = tc_docs_on($o);
    if ($ast === null && !$active && !$docsOn) { return ['ok' => true, 'empty' => true, 'sentence' => tc_t('Tape un ou plusieurs mots, ou ajoute un critère.'), 'chips' => tc_chips($pdo, $o, $kiosk), 'groups' => [], 'terms' => [], 'skipped' => [], 'kiosk' => $kiosk]; }
    if (function_exists('tcm_prepare')) { tcm_prepare($pdo, $o); } // 🔎 « mon » : mes critères, chacun une recherche à lui, AVANT les tables temporaires de celle-ci
    $ix = tout_chercher_index_ensure($pdo);
    $fts = $kiosk ? [] : $ix['kinds']; // en consultation : LIKE (les notes confidentielles ne doivent rien faire trouver)
    $rx = tc_rx_compile($terms, $o);
    tc_register($pdo, $rx);
    if (function_exists('register_search_fold')) { register_search_fold($pdo); }
    // les ensembles des critères
    $chips = tc_chips($pdo, $o, $kiosk);
    $has = array_column($chips, 'k');
    if (in_array('who', $active, true)) { if (in_array('who', $has, true)) { tc_fill_who($pdo, $o, $kiosk); } else { $active = array_values(array_diff($active, ['who'])); } }
    if (in_array('where', $active, true)) { if (in_array('where', $has, true)) { tc_fill_where($pdo, $o); } else { $active = array_values(array_diff($active, ['where'])); } }
    if ($kiosk) { tc_fill_hide($pdo); }
    $needPers = $want('persons');
    if ($needPers && in_array('x_pendant', $active, true)) { tc_fill_pendant($pdo, (string) $o['f']['pendant']); }
    if ($needPers && (in_array('x_distance', $active, true) || in_array('x_migration', $active, true))) { tc_fill_dist($pdo); }
    if (function_exists('tc_fam_prepare')) { tc_fam_prepare($pdo, $o, $active); } // 🔎 « fam » : les ensembles de ses critères
    // les paramètres des mots
    $params = [];
    foreach ($terms as $k => $t) {
        [$params[":r$k"], $params[":f$k"], $params[":l$k"]] = fold_like_params((string) $t['v']);
        if (($m = tc_fts_match($t, $o)) !== null) { $params[":m$k"] = $m; }
    }
    $w = $o['when'];
    $params[':y1'] = $w['from'] ?? -99999; $params[':y2'] = $w['to'] ?? 99999;
    if ($w['type']) { $params[':et'] = $w['type']; }
    $params[':d1'] = sprintf('%04d-01-01', max(0, (int) ($w['from'] ?? 0))); $params[':d2'] = sprintf('%04d-01-01', min(9999, (int) ($w['to'] ?? 9998) + 1));
    if ($w['on'] !== 'event' && $w['days'] > 0 && $w['from'] === null) { $params[':d1'] = gmdate('Y-m-d H:i:s', time() - $w['days'] * 86400); }
    // les paramètres des critères ++
    foreach ($o['f'] as $k => $v) {
        if (in_array($k, TC_F_TEXT, true)) { [$params[":x{$k}_r"], $params[":x{$k}_f"], $params[":x{$k}_l"]] = fold_like_params((string) $v); }
        if (in_array($k, TC_F_RANGE, true)) { $params[":x{$k}1"] = $v[0] ?? -999999; $params[":x{$k}2"] = $v[1] ?? 999999; }
    }
    if (isset($o['f']['sexe'])) { $params[':xsexe'] = $o['f']['sexe']; }
    if (isset($o['f']['statut'])) { $params[':xstatut'] = $o['f']['statut']; }
    if (function_exists('tc_fam_params')) { $params += tc_fam_params($o); } // 🔎 « fam »
    // 🔊 sons proches : les clés phonétiques des noms de la base proches de chaque mot (lib/recherche_fr.php)
    $phon = [];
    if ($o['phon'] && $needPers && function_exists('rfr_phon')) {
        if (function_exists('rfr_refresh')) { rfr_refresh($pdo); }
        foreach ($terms as $k => $t) {
            if ($t['phrase'] || $t['prefix']) { continue; }
            $key = rfr_phon((string) $t['v']);
            if (strlen($key) < 2) { continue; }
            $keys = array_values(array_unique(array_merge([$key], function_exists('rfr_near_keys') ? array_slice(rfr_near_keys($pdo, $key), 0, 30) : [])));
            $marks = [];
            foreach ($keys as $j => $kk) { $params[":pk{$k}_{$j}"] = $kk; $marks[] = ":pk{$k}_{$j}"; }
            $params[":pf$k"] = '% ' . $key . ' %';
            $phon[$k] = 'SELECT rn.person_id FROM rfr_names rn WHERE rn.last_phon IN (' . implode(',', $marks) . ") OR rn.first_phons LIKE :pf$k";
        }
    }
    if (!empty($o['phon_est']) && $needPers) { require_once __DIR__ . '/idees36_a.php'; i36a_tc_dm($pdo, $terms, $params, $phon); } // 🔤 + Europe de l'Est : Schmidt ≈ Szmit ≈ Smit (Daitch-Mokotoff, lib/idees36_a.php)
    $refine = empty($o['accents']) || !empty($o['casse']);
    $fetch = (int) ($o['f']['max'] ?? TC_FETCH);
    $groups = []; $skipped = [];
    $kinds = tc_kinds($pdo, $o);
    if (function_exists('tcp_prepare')) { tcp_prepare($pdo, $o, $ast, $terms, $params, $kinds, $kiosk); } // 🔎 « pers » : ensembles, champ, mots proches, lectures
    if (function_exists('tcw_prepare')) { tcw_prepare($pdo, $o, $params, $kinds, $kiosk); } // 🔎 « work » : ses ensembles et ses filtres (lib/tout_chercher_work.php)
    if (function_exists('tcm_kinds')) { tcm_kinds($pdo, $o, $kinds); } // 🔎 « mon » : les filtres de mes critères (lib/tout_chercher_mon.php)
    if (function_exists('tc1_prepare')) { tc1_prepare($pdo, $o, $params, $kinds, $kiosk); } // 🔎 « c1 » (lib/tout_chercher_c1.php)
    if (function_exists('tc2_prepare')) { tc2_prepare($pdo, $o, $params, $kinds, $kiosk); } // 🔎 « c2 » (lib/tout_chercher_c2.php)
    if (function_exists('tc3_prepare')) { tc3_prepare($pdo, $o, $params, $kinds, $kiosk); } // 🔎 « c3 » (lib/tout_chercher_c3.php)
    $pos = tc_positive_terms($ast);
    $posRx = array_intersect_key($rx, $pos);
    foreach ($kinds as $kk => $kind) {
        if (!$want($kind['part'])) { continue; }
        // sans mot cherché : seulement les sortes à qui un critère s'applique (jamais « toute la base »)
        if ($ast === null && !$active && !($kk === 'media' && $docsOn)) { continue; }
        $where = [];
        if (!empty($kind['base'])) { $where[] = $kind['base']; }
        $miss = false;
        foreach ($active as $a) {
            $f = $kind['f'][$a] ?? null;
            if ($f === null) { $miss = true; break; }
            if (in_array($a, ['when_added', 'when_modified'], true)) { $where[] = "($f >= :d1 AND $f < :d2)"; continue; }
            if (in_array($a, ['src', 'txt', 'photo'], true)) { $where[] = $o['state'][$a] === 'with' ? "($f)" : "NOT ($f)"; continue; }
            $where[] = "($f)";
        }
        if ($miss) { $skipped[$kind['label']] = true; continue; }
        if ($kiosk && !empty($kind['f']['kiosk'])) { $where[] = '(' . $kind['f']['kiosk'] . ')'; }
        if ($kk === 'media' && $docsOn) { $where = array_merge($where, tc_docs_sql($o)); }
        if ($ast !== null) {
            // chaque mot : l'ensemble de ses numéros, calculé UNE fois pour cette sorte (la liste et le compte s'en servent) ; par l'index quand il y en a un
            try {
                foreach ($terms as $k => $t) {
                    tc_temp($pdo, "tc_m{$k}");
                    if (isset($fts[$kk], $params[":m$k"])) {
                        $sql = "INSERT OR IGNORE INTO temp.tc_m{$k}(id) SELECT rowid FROM tc_fts_{$kk} WHERE tc_fts_{$kk} MATCH :m$k" . ($refine ? " AND tc_rx(body, $k)" : '');
                        if (!empty($kind['phon']) && isset($phon[$k])) { $sql .= ' UNION ' . $phon[$k]; }
                        if (isset($kind['xtra'][$k])) { $sql .= ' UNION ' . $kind['xtra'][$k]; }
                        tc_run($pdo, $sql, $params);
                    } else {
                        tc_run($pdo, "INSERT OR IGNORE INTO temp.tc_m{$k}(id) SELECT {$kind['id']} FROM {$kind['from']} WHERE " . ($kind['base'] ?? '1') . ' AND ' . tc_sql($t, $kind, $o, $phon), $params);
                    }
                }
            } catch (Throwable $e) { error_log('[tout chercher] ' . $kk . ' : ' . $e->getMessage()); continue; }
            $where[] = tc_sql($ast, $kind, $o, $phon, true);
        }
        $wsql = $where ? implode(' AND ', $where) : '1';
        try {
            $needFiles = $kk === 'media' && ($o['docs']['mo'] > 0 || $o['docs']['px'] > 0);
            // les critères sont évalués UNE fois : leurs numéros dans temp.tc_res, puis le compte et la page triée en sortent
            tc_temp($pdo, 'tc_res');
            tc_run($pdo, "INSERT OR IGNORE INTO temp.tc_res(id) SELECT {$kind['id']} FROM {$kind['from']} WHERE {$wsql}", $params);
            $all = (int) $pdo->query('SELECT count(*) FROM temp.tc_res')->fetchColumn();
            if (!empty($g['_ids']) && !$needFiles) { $idsOut[$kk] = array_map('intval', $pdo->query('SELECT id FROM temp.tc_res')->fetchAll(PDO::FETCH_COLUMN)); continue; } // 🔎 « mon » : seulement les numéros, tous (lib/tout_chercher_mon.php)
            $wsql = "{$kind['id']} IN (SELECT id FROM temp.tc_res)";
            $rows = $all ? tc_run($pdo, "SELECT {$kind['select']} FROM {$kind['from']} WHERE {$wsql} ORDER BY {$kind['order']} LIMIT " . ($needFiles ? 3000 : $fetch), $params) : [];
            if ($needFiles) {
                $rows = tc_media_size_filter($pdo, $rows, $o['docs']);
                $n = count($rows); $more = $n > $fetch; $rows = array_slice($rows, 0, $fetch);
                if (!empty($g['_ids'])) { $idsOut[$kk] = array_map('intval', array_column($rows, 'id')); continue; } // 🔎 « mon » (taille, largeur : lues dans les fichiers)
            } else {
                $n = min($all, TC_COUNT_MAX); $more = $all > TC_COUNT_MAX;
            }
        } catch (Throwable $e) {
            error_log('[tout chercher] ' . $kk . ' : ' . $e->getMessage());
            continue;
        }
        if (!$rows) { continue; }
        $items = tc_items($pdo, $kk, $rows, $posRx, $kiosk, $o);
        $part = $kind['part'];
        $groups[$part] ??= ['key' => $part, 'n' => 0, 'more' => false, 'items' => []];
        $groups[$part]['n'] += $n; $groups[$part]['more'] = $groups[$part]['more'] || $more;
        array_push($groups[$part]['items'], ...$items);
    }
    // 📒 Fiches : lues en PHP (leur texte est rangé en blocs), d'abord triées par l'index
    if ($want('sheets') && tc_has_table($pdo, 'topic_sheets')) {
        $bad = array_diff($active, ['when_added', 'when_modified']);
        if ($bad) { $skipped['Fiches'] = true; }
        elseif ($ast === null && !$active) { /* rien à chercher dans les fiches */ }
        else {
            $pre = '';
            if ($ast !== null && isset($fts['sheet'])) {
                try {
                    foreach ($terms as $k => $t) {
                        tc_temp($pdo, "tc_m{$k}");
                        if (isset($params[":m$k"])) { tc_run($pdo, "INSERT OR IGNORE INTO temp.tc_m{$k}(id) SELECT rowid FROM tc_fts_sheet WHERE tc_fts_sheet MATCH :m$k", $params); }
                        else { $pre = null; break; }
                    }
                    if ($pre !== null) { $pre = ' AND ' . tc_sql($ast, ['id' => 'id'], $o, [], true); }
                } catch (Throwable $_) { $pre = ''; }
            }
            $g2 = tc_sheets($pdo, $ast, $rx, $posRx, $o, $active, $kiosk, (string) $pre);
            if ($g2) { $groups['sheets'] = $g2; }
        }
    }
    // 🧰 Données installées : l'index léger des noms, lieux et années (lib/tout_chercher_index.php)
    $dataPending = [];
    if ($want('data')) {
        $bad = array_diff($active, ['when_event', 'where']);
        if ($bad || ($ast === null && !$active)) { if ($bad) { $skipped['Données installées'] = true; } }
        else { $g3 = tc_data($pdo, $ast, $terms, $rx, $posRx, $o); if ($g3) { $groups['data'] = $g3; } }
        $dataPending = array_keys(array_filter(tc_data_state($pdo), static fn($s) => $s !== 'ready'));
    }
    $order = array_flip(TC_PARTS);
    uasort($groups, static fn($a, $b) => $order[$a['key']] <=> $order[$b['key']]);
    $labels = ['persons' => ['👤', 'Personnes'], 'sources' => ['📜', 'Sources et transcriptions'], 'documents' => ['🖼', 'Documents et photos'], 'investigations' => ['🕵️', 'Enquêtes'],
        'sheets' => ['📒', 'Fiches'], 'places' => ['📍', 'Lieux'], 'work' => ['🧰', 'Atelier, Journal, Paniers'], 'succession' => ['⚖️', 'Successions'], 'data' => ['🧰', 'Données']];
    $labels += ['maps' => ['🗺', 'Cartes et diagrammes'], 'games' => ['✨', 'Trésors'], 'trash' => ['🗑', 'Corbeille']];
    foreach ($groups as &$gr) { $gr['icon'] = $labels[$gr['key']][0]; $gr['label'] = tc_t($labels[$gr['key']][1]); }
    unset($gr);
    $skip = array_values(array_map(static fn($l) => tc_t($l), array_keys($skipped))); // (noms traduits)
    $out = ['ok' => true, 'sentence' => tc_sentence($ast, $o, $chips), 'chips' => $chips, 'terms' => array_values(array_map(static fn($k) => ['rx' => tc_term_rx(['v' => function_exists('vis_guest_words') ? vis_guest_words((string) $terms[$k]['v']) : $terms[$k]['v']] + $terms[$k], $o)], array_keys($posRx))),
        'groups' => array_values($groups), 'skipped' => $skip, 'kiosk' => $kiosk, 'parts' => $o['parts'], 'part' => $only, 'index' => (bool) $fts,
        'ver' => tc_data_version($pdo) . ($kiosk ? 'k' : '') . (function_exists('i18n_lang') ? i18n_lang() : ''), 'ms' => (int) round((microtime(true) - $t0) * 1000)];
    if ($want('data')) { $out['data_pending'] = $dataPending; }
    if (!empty($g['_ids'])) { $out['ids'] = $idsOut ?? []; } // 🔎 « mon »
    return $out;
}

/** 📄 « Documents » : sorte et format (en SQL) */
function tc_docs_sql(array $o): array
{
    $d = $o['docs']; $w = [];
    $ext = static fn(array $e) => '(' . implode(' OR ', array_map(static fn($x) => "lower(COALESCE(m.filename,'')) LIKE '%.$x'", $e)) . ')';
    if ($d['kind'] === 'acte') { $w[] = "(m.media_type='document' OR m.id IN (SELECT media_id FROM act_transcriptions WHERE media_id IS NOT NULL))"; }
    if ($d['kind'] === 'photo') { $w[] = "(m.media_type='image' AND COALESCE(m.postcard_group,'')='' AND COALESCE(m.correspondence_type,'')='')"; }
    if ($d['kind'] === 'carte') { $w[] = "COALESCE(m.postcard_group,'')<>''"; }
    if ($d['kind'] === 'lettre') { $w[] = "COALESCE(m.correspondence_type,'')<>''"; }
    if ($d['fmt']) {
        $f = [];
        if (in_array('image', $d['fmt'], true)) { $f[] = "(m.media_type='image' OR " . $ext(['jpg', 'jpeg', 'png', 'gif', 'webp', 'tif', 'tiff', 'heic']) . ')'; }
        if (in_array('pdf', $d['fmt'], true)) { $f[] = $ext(['pdf']); }
        if (in_array('audio', $d['fmt'], true)) { $f[] = "(m.media_type='audio' OR " . $ext(['mp3', 'wav', 'ogg', 'm4a', 'flac']) . ')'; }
        if (in_array('video', $d['fmt'], true)) { $f[] = "(m.media_type='video' OR " . $ext(['mp4', 'mov', 'webm', 'avi', 'mkv']) . ')'; }
        $w[] = '(' . implode(' OR ', $f) . ')';
    }
    return $w;
}

/** la taille et les dimensions d'un fichier (gardées tant que le fichier ne change pas) */
function tc_media_meta(PDO $pdo, array $rows): array
{
    tout_chercher_ensure($pdo);
    $ids = array_map(static fn($r) => (int) $r['id'], $rows);
    $have = [];
    try {
        foreach (array_chunk($ids, 500) as $ch) { foreach ($pdo->query('SELECT * FROM tc_media_meta WHERE media_id IN (' . implode(',', $ch) . ')')->fetchAll(PDO::FETCH_ASSOC) as $r) { $have[(int) $r['media_id']] = $r; } }
    } catch (Throwable $_) {}
    $out = []; $put = null;
    try { $put = $pdo->prepare('INSERT OR REPLACE INTO tc_media_meta(media_id, filename, mtime, bytes, w, h) VALUES(?,?,?,?,?,?)'); } catch (Throwable $_) {}
    foreach ($rows as $r) {
        $id = (int) $r['id']; $fn = basename((string) ($r['filename'] ?? ''));
        $path = $fn !== '' ? MEDIA_DIR . '/' . $fn : '';
        $mt = $path !== '' && is_file($path) ? (int) @filemtime($path) : 0;
        $c = $have[$id] ?? null;
        if ($c && $c['filename'] === $fn && (int) $c['mtime'] === $mt) { $out[$id] = ['bytes' => (int) $c['bytes'], 'w' => (int) $c['w'], 'h' => (int) $c['h']]; continue; }
        $bytes = $mt ? (int) @filesize($path) : 0; $wv = 0; $hv = 0;
        if ($mt && preg_match('/\.(jpe?g|png|gif|webp|bmp|tiff?|heic)$/i', $fn)) { $info = @getimagesize($path); if ($info) { $wv = (int) $info[0]; $hv = (int) $info[1]; } }
        $out[$id] = ['bytes' => $bytes, 'w' => $wv, 'h' => $hv];
        if ($put) { try { $put->execute([$id, $fn, $mt, $bytes, $wv, $hv]); } catch (Throwable $_) { $put = null; } }
    }
    return $out;
}

function tc_media_size_filter(PDO $pdo, array $rows, array $d): array
{
    $meta = tc_media_meta($pdo, $rows);
    return array_values(array_filter($rows, static function ($r) use ($meta, $d) {
        $m = $meta[(int) $r['id']] ?? ['bytes' => 0, 'w' => 0];
        return (!$d['mo'] || $m['bytes'] > $d['mo'] * 1048576) && (!$d['px'] || $m['w'] >= $d['px']);
    }));
}

/** le nom affiché d'une personne (jamais un numéro) */
function tc_name(array $r, string $p = ''): string
{
    $n = trim(trim((string) ($r[$p . 'first_name'] ?? '')) . ' ' . mb_strtoupper(trim((string) ($r[$p . 'last_name'] ?? ''))));
    if ($n !== '' && !names_default()) { $n = name_or(['first_name' => $r[$p . 'first_name'] ?? '', 'middle_name' => $r[$p . 'middle_name'] ?? '', 'last_name' => $r[$p . 'last_name'] ?? '', 'prefix' => $r[$p . 'prefix'] ?? '', 'suffix' => $r[$p . 'suffix'] ?? ''], $n, true); } // ✍️ Noms et dates
    return $n !== '' ? $n : tc_t('Personne sans nom');
}

/** les personnes (noms) reliées : sources → qui les cite ; en consultation, jamais un vivant ni une fiche confidentielle */
function tc_names(PDO $pdo, array $ids, bool $kiosk): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) { return []; }
    $out = [];
    foreach (array_chunk($ids, 500) as $ch) {
        foreach ($pdo->query('SELECT id, first_name, last_name FROM persons WHERE id IN (' . implode(',', $ch) . ')' . ($kiosk ? " AND COALESCE(living_status,'')<>'living' AND COALESCE(is_private,0)=0" : ''))->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(int) $r['id']] = tc_name($r); }
    }
    return $out;
}

/** les lignes → les résultats affichés : titre, sous-titre, extrait, étiquette, année, de quoi l'ouvrir, pertinence */
function tc_items(PDO $pdo, string $kk, array $rows, array $rx, bool $kiosk, array $o): array
{
    $ids = array_map(static fn($r) => (int) $r['id'], $rows);
    $in = implode(',', $ids ?: [0]);
    $items = [];
    $mk = static function (array $it, string $titleText, string $otherText) use ($rx): array {
        $it['r'] = tc_hits($titleText, $rx) * 3 + tc_hits($otherText, $rx);
        return $it;
    };
    switch ($kk) {
        case 'person':
            $notes = []; $evs = [];
            foreach ($pdo->query("SELECT entity_id, COALESCE(title,'') || ' ' || COALESCE(body,'') AS t FROM notes WHERE entity_type='person' AND entity_id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $r) { $notes[(int) $r['entity_id']][] = (string) $r['t']; }
            foreach ($pdo->query("SELECT e.person_id, COALESCE(e.title,'') || ' ' || COALESCE(e.description,'') || ' ' || COALESCE(pl.name,'') AS t FROM events e LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $r) { $evs[(int) $r['person_id']][] = trim((string) $r['t']); }
            $misread = []; // 🧾 trouvé seulement par une mauvaise lecture de son nom (lib/fisc_deces.php) : on le dit, ce n'est pas un nom qu'il a porté
            if ($rx) { foreach ($pdo->query("SELECT person_id, type, COALESCE(first_name,'') || ' ' || COALESCE(last_name,'') AS t FROM name_variants WHERE person_id IN (SELECT person_id FROM name_variants WHERE type='misread' AND person_id IN ($in))")->fetchAll(PDO::FETCH_ASSOC) as $r) { if (tc_hits((string) $r['t'], $rx)) { $misread[(int) $r['person_id']] = ($misread[(int) $r['person_id']] ?? true) && $r['type'] === 'misread'; } } }
            // 📊 pour grouper et compter (app-tout-chercher-vues.js) : le lieu de naissance (sinon d'un autre événement)
            $born = [];
            foreach ($pdo->query("SELECT e.person_id AS p, pl.name AS n, CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') THEN 0 ELSE 1 END AS o FROM events e JOIN places pl ON pl.id=e.place_id LEFT JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ($in) AND trim(COALESCE(pl.name,''))<>'' ORDER BY o, e.year")->fetchAll(PDO::FETCH_ASSOC) as $r) { $born[(int) $r['p']] ??= trim((string) $r['n']); }
            foreach ($rows as $r) {
                $id = (int) $r['id'];
                $name = trim(implode(' ', array_filter([trim((string) $r['first_name']), trim((string) $r['middle_name'])]))) . ' ' . mb_strtoupper(trim((string) $r['last_name']));
                $name = trim($name) !== '' ? trim($name) : tc_t('Personne sans nom');
                $yrs = ($r['y_birth'] || $r['y_death']) ? ($r['y_birth'] ?: '?') . '–' . ($r['y_death'] ?: '') : '';
                $occ = trim((string) $r['occupation']);
                $note = implode(' · ', $notes[$id] ?? []); $ev = implode(' · ', $evs[$id] ?? []);
                $lbl = tc_t('nom'); $x = $occ;
                if ($rx && !tc_hits($name, $rx)) {
                    if ($occ !== '' && tc_hits($occ, $rx)) { $lbl = tc_t('métier'); }
                    elseif ($note !== '' && tc_hits($note, $rx)) { $lbl = tc_t('note'); $x = tc_excerpt($note, $rx); }
                    elseif ($ev !== '' && tc_hits($ev, $rx)) { $lbl = tc_t('événement'); $x = tc_excerpt($ev, $rx); }
                    else { $lbl = !empty($misread[$id]) ? tc_t('mauvaise lecture') : ($o['phon'] ? tc_t('son proche') : tc_t('autre nom')); }
                }
                $items[] = $mk(['k' => 'person', 'id' => $id, 't' => name_or($r, $name, true), 's' => $yrs, 'x' => $x, 'l' => $lbl, 'y' => $r['y_birth'] ? (int) $r['y_birth'] : null,
                    'm' => $occ, 'ln' => mb_strtoupper(trim((string) $r['last_name'])), 'pl' => $born[$id] ?? ''], $name, $occ . ' ' . $note . ' ' . $ev);
            }
            break;
        case 'source':
            $who = [];
            foreach ($pdo->query("SELECT sl.source_record_id AS s, CASE WHEN sl.entity_type='person' THEN sl.entity_id ELSE e.person_id END AS p FROM source_links sl LEFT JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE sl.source_record_id IN ($in) LIMIT 2000")->fetchAll(PDO::FETCH_ASSOC) as $r) { if ($r['p']) { $who[(int) $r['s']][(int) $r['p']] = true; } }
            $names = tc_names($pdo, array_merge(...array_map('array_keys', array_values($who ?: [[]]))), $kiosk);
            foreach ($rows as $r) {
                $id = (int) $r['id'];
                $title = trim((string) $r['title']) !== '' ? trim((string) $r['title']) : tc_t('Source sans titre');
                $text = trim((string) $r['author'] . ' · ' . $r['publication'] . ' · ' . $r['archive_cote'] . ' · ' . $r['text'], ' ·');
                $ppl = [];
                foreach (array_keys($who[$id] ?? []) as $pid) { if (isset($names[$pid])) { $ppl[] = ['id' => $pid, 'n' => $names[$pid]]; } if (count($ppl) >= 3) { break; } }
                $items[] = $mk(['k' => 'source', 'id' => $id, 't' => $title, 's' => trim((string) $r['author']), 'x' => tc_excerpt($text, $rx), 'l' => tc_t('source'), 'y' => null, 'p' => $ppl], $title, $text);
            }
            break;
        case 'act':
            foreach ($rows as $r) {
                $title = trim((string) $r['title']) !== '' ? trim((string) $r['title']) : tc_t('Acte sans titre');
                $text = trim((string) $r['place'] . ' · ' . $r['source'] . ' · ' . $r['body'], ' ·');
                $items[] = $mk(['k' => 'act', 'id' => (int) $r['id'], 't' => $title, 's' => trim(display_date(trim((string) $r['date_text']))), 'x' => tc_excerpt((string) $r['body'] !== '' ? (string) $r['body'] : $text, $rx), 'l' => tc_t('transcription'), 'y' => $r['y'] ? (int) $r['y'] : null, 'pl' => trim((string) $r['place'])], $title, $text);
            }
            break;
        case 'media':
            $meta = tc_media_meta($pdo, $rows);
            foreach ($rows as $r) {
                $id = (int) $r['id'];
                $title = trim((string) $r['title']) ?: trim((string) $r['document_title']) ?: (string) $r['filename'];
                $type = (string) $r['media_type'];
                $kind = preg_match('/\.pdf$/i', (string) $r['filename']) ? 'PDF' : ($r['postcard_group'] !== '' && $r['postcard_group'] !== null ? tc_t('carte postale') : ($r['correspondence_type'] ? tc_t('lettre') : tc_t(['image' => 'photo', 'document' => 'document', 'audio' => 'son', 'video' => 'vidéo'][$type] ?? 'document')));
                $m = $meta[$id] ?? ['bytes' => 0, 'w' => 0, 'h' => 0];
                $bits = [$kind];
                if ($m['bytes'] > 0) { $bits[] = $m['bytes'] >= 1048576 ? str_replace('.', ',', (string) round($m['bytes'] / 1048576, 1)) . ' ' . tc_t('Mo') : max(1, (int) round($m['bytes'] / 1024)) . ' ' . tc_t('ko'); }
                if ($m['w'] > 0) { $bits[] = $m['w'] . '×' . $m['h']; }
                $text = trim((string) $r['description'] . ' · ' . $r['transcription'], ' ·');
                $items[] = $mk(['k' => 'media', 'id' => $id, 't' => $title, 's' => trim(display_date(trim((string) $r['date_text']))), 'x' => tc_excerpt($text, $rx), 'l' => implode(' · ', $bits), 'y' => $r['y'] ? (int) $r['y'] : null], $title, $text);
            }
            break;
        case 'investigation':
            $pn = tc_names($pdo, array_column($rows, 'person_id'), $kiosk);
            foreach ($rows as $r) {
                $title = trim((string) $r['title']) ?: tc_t('Enquête sans titre');
                $text = trim((string) $r['question'] . ' · ' . $r['known_facts'], ' ·');
                $items[] = $mk(['k' => 'investigation', 'id' => (int) $r['id'], 't' => $title, 's' => $pn[(int) $r['person_id']] ?? '', 'x' => tc_excerpt($text, $rx), 'l' => tc_t('enquête'), 'y' => null], $title, $text);
            }
            break;
        case 'place':
            foreach ($rows as $r) {
                $title = trim((string) $r['name']) ?: tc_t('Lieu sans nom');
                $sub = implode(', ', array_filter([trim((string) $r['county']), trim((string) $r['country'])]));
                $items[] = $mk(['k' => 'place', 'id' => (int) $r['id'], 't' => $title, 's' => $sub, 'pl' => $title, 'x' => tc_excerpt((string) $r['description'], $rx), 'l' => tc_t('événements : {n}', ['n' => (int) $r['uses']]), 'y' => null,
                    'o' => ['name' => (string) $r['name'], 'county' => (string) $r['county'], 'country' => (string) $r['country']]], $title, $sub . ' ' . $r['description']);
            }
            break;
        case 'atelier':
            foreach ($rows as $r) {
                $d = json_decode((string) $r['data_json'], true);
                $text = is_array($d) ? implode(' · ', array_filter(array_map(static fn($v) => is_scalar($v) ? trim((string) $v) : '', $d), static fn($v) => $v !== '' && !is_numeric($v))) : '';
                $title = trim((string) $r['title']) ?: tc_t('Élément sans titre');
                $items[] = $mk(['k' => 'atelier', 'id' => (int) $r['id'], 't' => $title, 's' => (string) $r['project'], 'x' => tc_excerpt($text, $rx), 'l' => tc_t('Atelier'), 'y' => null, 'o' => ['project' => (int) $r['project_id']]], $title, $text);
            }
            break;
        case 'journal':
            $pn = tc_names($pdo, array_column($rows, 'person_id'), $kiosk);
            foreach ($rows as $r) {
                $title = trim((string) $r['title']) ?: tc_t('Note de recherche');
                $text = trim((string) $r['body'] . ' · ' . $r['result'] . ' · ' . $r['next_step'], ' ·');
                $items[] = $mk(['k' => 'journal', 'id' => (int) $r['id'], 't' => $title, 's' => $pn[(int) $r['person_id']] ?? '', 'x' => tc_excerpt($text, $rx), 'l' => tc_t('Journal'), 'y' => null, 'o' => ['person' => (int) $r['person_id']]], $title, $text);
            }
            break;
        case 'basket':
            foreach ($rows as $r) {
                $title = trim((string) $r['title']) ?: tc_t('Élément sans titre');
                $items[] = $mk(['k' => 'basket', 'id' => (int) $r['id'], 't' => $title, 's' => tc_t('Panier {x}', ['x' => (string) $r['basket']]), 'x' => tc_excerpt((string) $r['value'], $rx), 'l' => tc_t('Paniers'), 'y' => null,
                    'o' => ['basket' => (int) $r['basket_id'], 'kind' => (string) $r['kind'], 'ref' => (int) $r['ref_id']]], $title, (string) $r['value']);
            }
            break;
        case 'reminder':
            foreach ($rows as $r) {
                $title = trim((string) $r['title']) ?: tc_t('Rappel');
                $due = (string) $r['reminder_due_at'];
                $sub = trim(((string) $r['reminder_category'] === 'a_faire' ? tc_t('À faire') : tc_t('Rappel')) . ' · ' . ($due !== '' ? $due : tc_t('Sans date')) . ((int) $r['reminder_done'] ? ' · ✓' : ''));
                $items[] = $mk(['k' => 'reminder', 'id' => (int) $r['id'], 't' => $title, 's' => $sub, 'x' => tc_excerpt((string) $r['notes'], $rx), 'l' => tc_t('Rappels'), 'y' => null, 'o' => ['cat' => (string) $r['reminder_category']]], $title, (string) $r['notes']);
            }
            break;
        case 'succ_act':
            foreach ($rows as $r) {
                $title = trim((string) $r['title']) ?: tc_t('Acte sans titre');
                $items[] = $mk(['k' => 'succ_act', 'id' => (int) $r['id'], 't' => $title, 's' => trim(display_date((string) $r['date_text']) . ' ' . $r['place_text']), 'x' => tc_excerpt((string) $r['notes'], $rx), 'l' => tc_t('héritage'), 'y' => $r['y'] ? (int) $r['y'] : null], $title, (string) $r['notes']);
            }
            break;
        case 'succ_case':
            foreach ($rows as $r) {
                $title = trim((string) $r['title']) ?: tc_t('Dossier sans titre');
                $items[] = $mk(['k' => 'succ_case', 'id' => (int) $r['id'], 't' => $title, 's' => trim(display_date(trim((string) $r['death_date_text']))), 'x' => tc_excerpt((string) $r['situation'], $rx), 'l' => tc_t('dossier de succession'), 'y' => $r['y'] ? (int) $r['y'] : null], $title, (string) $r['situation']);
            }
            break;
        case 'regline': return rgt_tc_items($pdo, $rows, $rx); // 📚 lib/registre_entier.php
        default:
            if (function_exists('tcp_items')) { $items = tcp_items($pdo, $kk, $rows, $rx, $kiosk); } // 🔎 « pers » : Cartes, Trésors, Corbeille
    }
    return $items;
}

/** 📒 les Fiches : le texte de leurs blocs (lib/topic_sheets.php : topic_plain_text), vérifié ici */
function tc_sheets(PDO $pdo, ?array $ast, array $rx, array $posRx, array $o, array $active, bool $kiosk, string $pre = ''): ?array
{
    if (!function_exists('topic_plain_text') && is_file(__DIR__ . '/topic_sheets.php')) { require_once __DIR__ . '/topic_sheets.php'; }
    if (!function_exists('topic_plain_text')) { return null; }
    $where = ''; $args = [];
    foreach ($active as $a) {
        if ($a === 'when_added' || $a === 'when_modified') { $col = $a === 'when_added' ? 'created_at' : 'updated_at'; $where .= " AND $col >= ? AND $col < ?"; $args[] = sprintf('%04d-01-01', max(0, (int) ($o['when']['from'] ?? 0))); $args[] = sprintf('%04d-01-01', min(9999, (int) ($o['when']['to'] ?? 9998) + 1)); }
    }
    $s = $pdo->prepare("SELECT id, title, subtitle, icon, data_json, updated_at FROM topic_sheets WHERE 1{$where}{$pre} ORDER BY updated_at DESC LIMIT 3000"); $s->execute($args);
    $items = []; $n = 0;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $d = json_decode((string) $r['data_json'], true) ?: [];
        if (!empty($d['template'])) { continue; }
        $blocks = array_values(array_filter(is_array($d['blocks'] ?? null) ? $d['blocks'] : [], static fn($b) => is_array($b) && !(($b['type'] ?? '') === 'kit' && (($b['kit']['kind'] ?? '') === 'priv'))));
        $body = topic_plain_text($blocks);
        $all = trim((string) $r['title'] . "\n" . $r['subtitle'] . "\n" . $body);
        if (!tc_eval($ast, $all, $rx)) { continue; }
        $n++;
        if (count($items) < TC_FETCH) {
            $title = trim((string) $r['title']) ?: tc_t('Fiche sans titre');
            $items[] = ['k' => 'sheet', 'id' => (int) $r['id'], 't' => $title, 's' => trim((string) $r['subtitle']), 'x' => tc_excerpt($body, $posRx), 'l' => tc_t('fiche'), 'y' => null,
                'r' => tc_hits($title, $posRx) * 3 + tc_hits($body, $posRx)];
        }
    }
    return $items ? ['key' => 'sheets', 'n' => $n, 'more' => false, 'items' => $items] : null;
}

/**
 * 🧰 les Données installées : l'index léger (titre, lieu, années) de chaque jeu installé (lib/tout_chercher_index.php), jamais les gros fichiers lus en entier.
 * Les mots cherchent dans le titre et le lieu ; « Quand » garde les lignes dont les années touchent la période ; « Où » cherche le nom du lieu.
 * Les jeux de la page (« js:… ») reviennent tous : la page garde ceux qui sont installés chez elle (isInstalled).
 */
function tc_data(PDO $pdo, ?array $ast, array $terms, array $rx, array $posRx, array $o): ?array
{
    $x = tc_data_pdo();
    if (!$x) { return null; }
    if (!function_exists('ld_sources')) { require_once __DIR__ . '/listes_donnees.php'; }
    $state = tc_data_state($pdo);
    $srcs = array_keys($state); // les jeux serveur installés (prêts ou en cours d'index : ce qui est déjà indexé sert)
    $match = [];
    foreach (tc_positive_terms($ast) as $k => $t) { if (($m = tc_fts_match($t, $o)) !== null) { $match[] = '{title place} : ' . $m; } }
    $where = $o['where'];
    $placeName = '';
    if ($where['place_id']) { $s = $pdo->prepare('SELECT name FROM places WHERE id=?'); $s->execute([$where['place_id']]); $placeName = (string) $s->fetchColumn(); }
    elseif ($where['text'] !== '') { $placeName = $where['text']; }
    if ($placeName !== '' && ($m = tc_fts_match(['v' => $placeName, 'phrase' => true, 'prefix' => false], $o)) !== null) { $match[] = 'place : ' . $m; }
    if (!$match) { return null; }
    $sql = 'SELECT rowid, src, title, place, y1, y2, row FROM d WHERE d MATCH ?';
    $args = ['(' . implode(') OR (', $match) . ')'];
    if ($placeName !== '' && count($match) > 1) { $args = ['(' . implode(') OR (', array_slice($match, 0, -1)) . ') AND (' . end($match) . ')']; }
    $w = $o['when'];
    if ($w['on'] === 'event' && ($w['from'] !== null || $w['to'] !== null)) {
        $sql .= ' AND y1 IS NOT NULL AND COALESCE(y2, y1) >= ? AND y1 <= ?'; $args[] = $w['from'] ?? -99999; $args[] = $w['to'] ?? 99999;
    }
    $okSrc = static fn(string $id): bool => str_starts_with($id, 'js:') || in_array($id, $srcs, true);
    $sql .= ' ORDER BY rank LIMIT 1500';
    try { $s = $x->prepare($sql); $s->execute($args); $rows = $s->fetchAll(PDO::FETCH_ASSOC); } catch (Throwable $e) { error_log('[tout chercher] données : ' . $e->getMessage()); return null; }
    $fetch = (int) ($o['f']['max'] ?? TC_FETCH);
    $items = []; $n = 0;
    foreach ($rows as $r) {
        $src = (string) $r['src'];
        if (!$okSrc($src)) { continue; }
        $text = trim($r['title'] . ' · ' . $r['place'], ' ·');
        if ($ast !== null && !tc_eval($ast, $text, $rx)) { continue; }
        $n++;
        if (count($items) >= $fetch) { continue; }
        $row = json_decode((string) $r['row'], true) ?: [];
        $y1 = $r['y1'] !== null ? (int) $r['y1'] : null; $y2 = $r['y2'] !== null ? (int) $r['y2'] : null;
        $items[] = ['k' => 'data', 'id' => (int) $r['rowid'], 't' => (string) $r['title'], 's' => (string) $r['place'], 'x' => '', 'l' => '',
            'src' => $src, 'row' => $row, 'url' => (string) ($row['url'] ?? ''), 'q' => (string) $r['title'],
            'y' => $y1, 'y2' => $y2 !== $y1 ? $y2 : null, 'r' => tc_hits((string) $r['title'], $posRx) * 3 + tc_hits($text, $posRx)];
    }
    return $items ? ['key' => 'data', 'n' => $n, 'more' => count($rows) >= 1500, 'items' => $items] : null;
}

/* ═════════════════════════════ Ce que les menus proposent ═════════════════════════════ */

/** api.php?action=tout_chercher_choices : branches, noms, étiquettes, listes, paniers, types d'événements */
function tc_choices_data(PDO $pdo): array
{
    $kiosk = tc_kiosk();
    $q = static function (string $sql) use ($pdo): array { try { return $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC); } catch (Throwable $_) { return []; } };
    $out = [
        'branches' => tc_has_table($pdo, 'branches') ? $q('SELECT id, name FROM branches ORDER BY name COLLATE NOCASE LIMIT 200') : [],
        'surnames' => array_map(static fn($r) => (string) $r['n'], $q("SELECT upper(trim(last_name)) AS n, count(*) AS c FROM persons WHERE trim(COALESCE(last_name,''))<>''" . ($kiosk ? " AND COALESCE(living_status,'')<>'living' AND COALESCE(is_private,0)=0" : '') . ' GROUP BY n ORDER BY c DESC LIMIT 60')),
        'labels' => $q("SELECT l.id, l.name FROM labels l WHERE EXISTS (SELECT 1 FROM label_links ll WHERE ll.label_id=l.id AND ll.entity_type='person') ORDER BY l.name COLLATE NOCASE LIMIT 300"),
        'lists' => tc_has_table($pdo, 'custom_lists') ? $q("SELECT id, name FROM custom_lists WHERE source IN ('persons','events') ORDER BY name COLLATE NOCASE LIMIT 300") : [],
        'baskets' => !$kiosk && tc_has_table($pdo, 'cx_baskets') ? $q('SELECT id, name FROM cx_baskets ORDER BY name COLLATE NOCASE LIMIT 300') : [],
        'types' => $q('SELECT t.id, t.label FROM event_types t WHERE EXISTS (SELECT 1 FROM events e WHERE e.event_type_id=t.id) ORDER BY t.label COLLATE NOCASE'),
        'parts' => array_values(array_filter(TC_PARTS, static fn($p) => !($kiosk && in_array($p, ['work', 'succession'], true)))),
        'kiosk' => $kiosk,
    ];
    return $out;
}

/* ═════════════════════════════ 📋 Faire une liste ═════════════════════════════ */

/** POST tout_chercher_liste {name, rows: [[nom, partie, détail, date]]} → une liste « à remplir » de Mes listes (lib/my_lists.php) */
function tc_make_list(PDO $pdo, array $d): array
{
    if (!function_exists('save_my_list')) { require_once __DIR__ . '/my_lists.php'; }
    $name = mb_substr(trim(safe_text($d['name'] ?? '')), 0, 80) ?: tc_t('Recherche');
    $rows = array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, 2000);
    if (!$rows) { throw new LcndaBadInput(tc_t('Rien à mettre dans la liste.')); }
    $cols = [['key' => 'nom', 'label' => tc_t('Nom'), 'type' => 'text'], ['key' => 'partie', 'label' => tc_t('Partie'), 'type' => 'text'], ['key' => 'detail', 'label' => tc_t('Détail'), 'type' => 'text'], ['key' => 'date', 'label' => tc_t('Date'), 'type' => 'text']];
    $own = !$pdo->inTransaction();
    if ($own) { $pdo->beginTransaction(); }
    try {
        $saved = save_my_list($pdo, ['name' => $name, 'icon' => '🔎', 'description' => mb_substr(safe_text($d['description'] ?? ''), 0, 500), 'source' => 'free', 'definition' => ['custom' => $cols]]);
        $ins = $pdo->prepare('INSERT INTO custom_list_rows(list_id, row_key, included, data_json) VALUES(?,?,1,?)');
        $i = 0;
        foreach ($rows as $r) {
            if (!is_array($r)) { continue; }
            $v = [];
            foreach (['nom', 'partie', 'detail', 'date'] as $j => $k) { $v[$k] = mb_substr(safe_text(is_scalar($r[$j] ?? null) ? (string) $r[$j] : ''), 0, 500); }
            $ins->execute([$saved['id'], 'f:' . (++$i), json_encode($v, JSON_UNESCAPED_UNICODE)]);
        }
        log_change($pdo, 'custom_list', (int) $saved['id'], 'create', sprintf('Liste « %s » faite depuis Tout chercher (%d lignes)', $name, $i));
        if ($own) { $pdo->commit(); }
    } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['id' => (int) $saved['id'], 'name' => $name, 'rows' => $i];
}

/* ═════════════════════════════ ++ Les critères « champ:valeur » (la barre et le volet) ═════════════════════════════ */

const TC_F_TEXT = ['nom', 'prenom', 'metier', 'metierpere', 'cause', 'cote', 'correspondant', 'enquete'];
const TC_F_ENUM = ['sexe' => ['female', 'male'], 'statut' => ['living', 'deceased', 'unknown'], 'pendant' => ['guerre', 'epidemie', 'famine', 'hiver', 'revolution'], 'lieude' => ['naissance', 'deces', 'mariage']];
const TC_F_RANGE = ['enfants', 'mariages', 'agedeces', 'agemariage', 'distance'];
const TC_F_FLAG = ['sansparents', 'sansconjoint', 'sansdate', 'sanslieu', 'sanscoord', 'dateapprox', 'sources2', 'favori', 'succession', 'migration', 'etranger', 'personne', 'sanslien', 'mpf'];

/** les critères « ++ » envoyés par la page, nettoyés */
function tc_clean_f(array $f): array
{
    $out = [];
    foreach (TC_F_TEXT as $k) { $v = mb_substr(trim((string) (is_scalar($f[$k] ?? null) ? $f[$k] : '')), 0, 80); if ($v !== '') { $out[$k] = $v; } }
    foreach (TC_F_ENUM as $k => $ok) { if (in_array($f[$k] ?? '', $ok, true)) { $out[$k] = $f[$k]; } }
    foreach (TC_F_RANGE as $k) {
        $r = is_array($f[$k] ?? null) ? $f[$k] : null; if (!$r) { continue; }
        $a = is_numeric($r[0] ?? null) ? max(-99999, min(99999, (int) $r[0])) : null; $b = is_numeric($r[1] ?? null) ? max(-99999, min(99999, (int) $r[1])) : null;
        if ($a !== null && $b !== null && $a > $b) { [$a, $b] = [$b, $a]; }
        if ($a !== null || $b !== null) { $out[$k] = [$a, $b]; }
    }
    foreach (TC_F_FLAG as $k) { if (!empty($f[$k])) { $out[$k] = 1; } }
    if (is_numeric($f['max'] ?? null) && (int) $f['max'] > 0) { $out['max'] = max(5, min(500, (int) $f['max'])); }
    if (function_exists('tcp_clean_f')) { $out += tcp_clean_f($f); } // 🔎 « pers »
    if (function_exists('tcw_clean_f')) { $out += tcw_clean_f($f); } // 🔎 « work »
    if (function_exists('tcm_clean_f')) { $out += tcm_clean_f($f); } // 🔎 « mon »
    if (function_exists('tc1_clean_f')) { $out += tc1_clean_f($f); } // 🔎 « c1 »
    if (function_exists('tc2_clean_f')) { $out += tc2_clean_f($f); } // 🔎 « c2 »
    if (function_exists('tc3_clean_f')) { $out += tc3_clean_f($f); } // 🔎 « c3 »
    if (function_exists('tc_fam_clean_f')) { $out += tc_fam_clean_f($f); } // 🔎 « fam »
    return $out;
}

/** un mot sans accents ni majuscules (clés, valeurs à choix) */
function tc_fold_key(string $s): string { return trim(mb_strtolower(ascii_fold(trim($s)))); }

/** les clés de la barre (et leurs autres écritures, sans accents) → la clé */
function tc_bar_keys(): array
{
    return ['annee' => 'annee', 'annees' => 'annee', 'an' => 'annee', 'avant' => 'avant', 'apres' => 'apres', 'siecle' => 'siecle', 'decennie' => 'decennie',
        'ajoute' => 'ajoute', 'modifie' => 'modifie', 'evenement' => 'evenement', 'pendant' => 'pendant', 'lieu' => 'lieu', 'autour' => 'autour', 'lieu-de' => 'lieude',
        'dans' => 'dans', 'sexe' => 'sexe', 'statut' => 'statut', 'nom' => 'nom', 'prenom' => 'prenom', 'metier' => 'metier', 'metier-pere' => 'metierpere',
        'avec' => 'avec', 'sans' => 'sans', 'enfants' => 'enfants', 'mariages' => 'mariages', 'age-deces' => 'agedeces', 'age-mariage' => 'agemariage',
        'distance' => 'distance', 'type' => 'type', 'format' => 'format', 'taille' => 'taille', 'largeur' => 'largeur', 'cote' => 'cote', 'correspondant' => 'correspondant',
        'cause' => 'cause', 'branche' => 'branche', 'ascendants' => 'ascendants', 'descendants' => 'descendants', 'etiquette' => 'etiquette', 'liste' => 'liste',
        'panier' => 'panier', 'sosa' => 'sosa', 'enquete' => 'enquete', 'max' => 'max', 'date' => 'date',
        'lieude' => 'lieude', 'metierpere' => 'metierpere', 'agedeces' => 'agedeces', 'agemariage' => 'agemariage', 'age-au-deces' => 'agedeces', 'age-au-mariage' => 'agemariage']
        + (function_exists('tcp_bar_keys') ? tcp_bar_keys() : []) // 🔎 « pers »
        + (function_exists('tcw_bar_keys') ? tcw_bar_keys() : []) // 🔎 « work »
        + (function_exists('tcm_bar_keys') ? tcm_bar_keys() : []) // 🔎 « mon »
        + (function_exists('tc1_bar_keys') ? tc1_bar_keys() : []) // 🔎 « c1 »
        + (function_exists('tc3_bar_keys') ? tc3_bar_keys() : []) // 🔎 « c3 »
        + (function_exists('tc_fam_bar_keys') ? tc_fam_bar_keys() : []); // 🔎 « fam »
}

/** « 1780..1830 », « 1789 », « >1780 », « <1800 », « 8+ » → [de, à] (null : pas de borne) ; null si illisible */
function tc_range(string $v): ?array
{
    $v = str_replace(['–', '—', ' '], ['..', '..', ''], trim($v));
    if (preg_match('/^(-?\d+)\.\.(-?\d+)?$/', $v, $m)) { return [(int) $m[1], isset($m[2]) && $m[2] !== '' ? (int) $m[2] : null]; }
    if (preg_match('/^\.\.(-?\d+)$/', $v, $m)) { return [null, (int) $m[1]]; }
    if (preg_match('/^>=?(-?\d+)$/', $v, $m)) { return [(int) $m[1] + (str_contains($v, '=') ? 0 : 1), null]; }
    if (preg_match('/^<=?(-?\d+)$/', $v, $m)) { return [null, (int) $m[1] - (str_contains($v, '=') ? 0 : 1)]; }
    if (preg_match('/^(\d+)\+$/', $v, $m)) { return [(int) $m[1], null]; }
    if (preg_match('/^-?\d+$/', $v)) { return [(int) $v, (int) $v]; }
    return null;
}

/** « XVIIIe », « 18e », « 18 » → le siècle (18) */
function tc_century(string $v): ?int
{
    $v = strtoupper(trim(preg_replace('/(?:E|ÈME|EME|ER)\b.*$/iu', '', trim($v)) ?? ''));
    if (preg_match('/^\d{1,2}$/', $v)) { return (int) $v; }
    if (preg_match('/^[IVXL]+$/', $v)) { $map = ['L' => 50, 'X' => 10, 'V' => 5, 'I' => 1]; $n = 0; $prev = 0; foreach (array_reverse(str_split($v)) as $c) { $x = $map[$c]; $n += $x < $prev ? -$x : $x; $prev = max($prev, $x); } return $n ?: null; }
    return null;
}

/**
 * Le texte de la barre → [le reste (les mots), les critères [[clé, valeur, texte]]]. Seules les clés connues sont prises ;
 * « autour:"Saint-Flour" 20km » garde son rayon. Le reste est lu comme avant (tc_parse).
 */
function tc_fields_extract(string $q): array
{
    $keys = tc_bar_keys(); $fields = [];
    if (function_exists('tc2_bar_keys')) { $keys += tc2_bar_keys(); } // 🔎 « c2 »
    $rest = preg_replace_callback('/(?<![^\s(])([\p{L}][\p{L}\-]*):(?:"([^"]*)"?|«\s*([^»]*?)\s*»?|([^\s()"«]+))(?:\s+(\d+(?:[.,]\d+)?)\s?km\b)?/u', static function ($m) use ($keys, &$fields) {
        $k = $keys[tc_fold_key($m[1])] ?? null;
        if ($k === null) { return $m[0]; }
        $v = ($m[2] ?? '') !== '' ? $m[2] : (($m[3] ?? '') !== '' ? $m[3] : ($m[4] ?? ''));
        $km = $m[5] ?? '';
        $fields[] = [$k, trim($v), $k === 'autour' ? $km : ''];
        return $km !== '' && $k !== 'autour' ? ' ' . $km . 'km' : ' ';
    }, $q) ?? $q;
    return [trim((string) preg_replace('/\s+/u', ' ', $rest)), $fields];
}

/** les critères de la barre → les options (ils remplacent ceux du volet : la barre dit tout) */
function tc_apply_fields(array $o, array $fields): array
{
    $setYears = static function (?int $a, ?int $b, string $on = 'event') use (&$o) { $o['when']['from'] = $a; $o['when']['to'] = $b; $o['when']['on'] = $on; };
    $parts = ['personnes' => 'persons', 'personne' => 'persons', 'sources' => 'sources', 'source' => 'sources', 'transcriptions' => 'sources', 'documents' => 'documents', 'document' => 'documents', 'photos' => 'documents',
        'enquetes' => 'investigations', 'enquete' => 'investigations', 'fiches' => 'sheets', 'fiche' => 'sheets', 'lieux' => 'places', 'lieu' => 'places', 'atelier' => 'work', 'journal' => 'work', 'paniers' => 'work', 'travail' => 'work',
        'successions' => 'succession', 'succession' => 'succession', 'donnees' => 'data', 'data' => 'data'];
    $parts += ['cartes' => 'maps', 'carte' => 'maps', 'diagrammes' => 'maps', 'tresors' => 'games', 'tresor' => 'games', 'jeux' => 'games', 'corbeille' => 'trash'];
    $parts += ['heritages' => 'succession', 'heritage' => 'succession', 'heritiers' => 'succession', 'recherche-heritiers' => 'succession']; // 📜 Héritages des ancêtres, ⚖️ Recherche d'héritiers (anciens noms : successions)
    foreach ($fields as [$k, $v, $km]) {
        $fv = tc_fold_key($v);
        if (function_exists('tcp_apply_field') && tcp_apply_field($o, $k, $v, $fv)) { continue; } // 🔎 « pers »
        if (function_exists('tcw_apply_field') && tcw_apply_field($o, $k, $v, $fv)) { continue; } // 🔎 « work »
        if (function_exists('tcm_apply_field') && tcm_apply_field($o, $k, $v, $fv)) { continue; } // 🔎 « mon »
        if (function_exists('tc_fam_apply') && tc_fam_apply($o, $k, $v, $fv)) { continue; } // 🔎 « fam »
        if (function_exists('tc1_apply_field') && tc1_apply_field($o, $k, $v, $fv)) { continue; } // 🔎 « c1 »
        if (function_exists('tc2_apply_field') && tc2_apply_field($o, $k, $v, $fv)) { continue; } // 🔎 « c2 »
        if (function_exists('tc3_apply') && tc3_apply($o, $k, $v, $fv)) { continue; } // 🔎 « c3 »
        switch ($k) {
            case 'annee': if (($r = tc_range($v)) !== null) { $setYears($r[0], $r[1]); } break;
            case 'avant': if (preg_match('/^-?\d+$/', $v)) { $setYears($o['when']['on'] === 'event' ? $o['when']['from'] : null, (int) $v); } break;
            case 'apres': if (preg_match('/^-?\d+$/', $v)) { $setYears((int) $v, $o['when']['on'] === 'event' ? $o['when']['to'] : null); } break;
            case 'siecle': if (($c = tc_century($v)) !== null) { $setYears(($c - 1) * 100 + 1, $c * 100); } break;
            case 'decennie': if (preg_match('/^(\d{3})\d?s?$/', $v, $m)) { $setYears((int) $m[1] * 10, (int) $m[1] * 10 + 9); } break;
            case 'ajoute': case 'modifie':
                $on = $k === 'ajoute' ? 'added' : 'modified';
                if (preg_match('/^(\d+)\s*j$/', $fv, $m)) { $setYears(null, null, $on); $o['when']['days'] = (int) $m[1]; }
                elseif (($r = tc_range($v)) !== null) { $setYears($r[0], $r[1], $on); }
                break;
            case 'evenement': $o['when']['type_label'] = mb_substr($v, 0, 80); $o['when']['type'] = 0; break;
            case 'pendant': $map = ['guerre' => 'guerre', 'guerres' => 'guerre', 'epidemie' => 'epidemie', 'epidemies' => 'epidemie', 'famine' => 'famine', 'hiver' => 'hiver', 'revolution' => 'revolution'];
                if (isset($map[$fv])) { $o['f']['pendant'] = $map[$fv]; } break;
            case 'lieu': if (in_array($fv, ['etranger', 'a-l-etranger'], true)) { $o['f']['etranger'] = 1; } else { $o['where']['text'] = mb_substr($v, 0, 80); $o['where']['place_id'] = 0; $o['where']['name'] = ''; } break;
            case 'autour': $o['where']['name'] = mb_substr($v, 0, 120); $o['where']['place_id'] = 0; $o['where']['text'] = ''; $o['where']['km'] = $km !== '' ? max(0, min(500, (float) str_replace(',', '.', $km))) : 20; break;
            case 'lieude': $map = ['naissance' => 'naissance', 'bapteme' => 'naissance', 'deces' => 'deces', 'mort' => 'deces', 'sepulture' => 'deces', 'mariage' => 'mariage'];
                if (isset($map[$fv])) { $o['f']['lieude'] = $map[$fv]; } break;
            case 'dans': $ps = []; foreach (preg_split('/[,+]/', $fv) ?: [] as $w) { $w = trim($w); if (isset($parts[$w])) { $ps[] = $parts[$w]; } } if ($ps) { $o['parts'] = array_values(array_unique($ps)); } break;
            case 'sexe': $o['f']['sexe'] = in_array($fv, ['f', 'femme', 'femmes', 'fille', 'female'], true) ? 'female' : (in_array($fv, ['m', 'h', 'homme', 'hommes', 'garcon', 'male'], true) ? 'male' : ($o['f']['sexe'] ?? null)); if (!$o['f']['sexe']) { unset($o['f']['sexe']); } break;
            case 'statut': $m = ['decede' => 'deceased', 'decedee' => 'deceased', 'mort' => 'deceased', 'vivant' => 'living', 'vivante' => 'living', 'inconnu' => 'unknown', 'a-verifier' => 'unknown', 'a verifier' => 'unknown'];
                if (isset($m[$fv])) { $o['f']['statut'] = $m[$fv]; } break;
            case 'nom': case 'prenom': case 'metier': case 'metierpere': case 'cause': case 'cote': case 'correspondant': case 'enquete':
                if ($v !== '') { $o['f'][$k] = mb_substr($v, 0, 80); } break;
            case 'enfants': case 'mariages': case 'agedeces': case 'agemariage': case 'distance':
                $vv = in_array($fv, ['aucun', 'aucune', '0'], true) ? '0' : preg_replace('/\s*(ans|km)$/u', '', $v);
                if (($r = tc_range((string) $vv)) !== null) { $o['f'][$k] = $k === 'distance' && $r[0] !== null && $r[1] === $r[0] ? [$r[0], null] : $r; } break;
            case 'avec': case 'sans':
                $with = $k === 'avec';
                $st = ['source' => 'src', 'sources' => 'src', 'photo' => 'photo', 'photos' => 'photo', 'texte' => 'txt', 'texte-lu' => 'txt', 'transcription' => 'txt', 'transcrit' => 'txt'];
                if (isset($st[$fv])) { $o['state'][$st[$fv]] = $with ? 'with' : 'without'; break; }
                $flags = $with ? ['favori' => 'favori', 'succession' => 'succession', 'migration' => 'migration', 'etranger' => 'etranger', 'personne' => 'personne', 'deux-sources' => 'sources2', '2-sources' => 'sources2', 'sources2' => 'sources2', 'mpf' => 'mpf', 'mort-pour-la-france' => 'mpf']
                    : ['date' => 'sansdate', 'lieu' => 'sanslieu', 'parents' => 'sansparents', 'conjoint' => 'sansconjoint', 'coordonnees' => 'sanscoord', 'lien' => 'sanslien', 'fiche' => 'sanslien'];
                if (isset($flags[$fv])) { $o['f'][$flags[$fv]] = 1; } elseif (!$with && $fv === 'enfants') { $o['f']['enfants'] = [0, 0]; }
                break;
            case 'date': if (in_array($fv, ['approx', 'approximative', 'environ'], true)) { $o['f']['dateapprox'] = 1; } break;
            case 'type': $m = ['acte' => 'acte', 'actes' => 'acte', 'photo' => 'photo', 'photos' => 'photo', 'carte' => 'carte', 'carte-postale' => 'carte', 'cartes' => 'carte', 'lettre' => 'lettre', 'lettres' => 'lettre'];
                if (isset($m[$fv])) { $o['docs']['kind'] = $m[$fv]; } break;
            case 'format': $m = ['image' => 'image', 'images' => 'image', 'pdf' => 'pdf', 'son' => 'audio', 'sons' => 'audio', 'audio' => 'audio', 'video' => 'video', 'videos' => 'video'];
                $fs = []; foreach (preg_split('/[,+]/', $fv) ?: [] as $w) { if (isset($m[trim($w)])) { $fs[] = $m[trim($w)]; } } if ($fs) { $o['docs']['fmt'] = array_values(array_unique($fs)); } break;
            case 'taille': if (preg_match('/^>?\s*(\d+(?:[.,]\d+)?)\s*(mo)?$/', $fv, $m)) { $o['docs']['mo'] = (float) str_replace(',', '.', $m[1]); } break;
            case 'largeur': if (preg_match('/^>?=?\s*(\d+)\s*(px)?$/', $fv, $m)) { $o['docs']['px'] = (int) $m[1]; } break;
            case 'branche': $o['who'] = ['mode' => 'branch', 'ref' => 'n:' . mb_substr($v, 0, 100), 'id' => 0] + $o['who']; break;
            case 'ascendants': case 'descendants': $o['who'] = ['mode' => $k === 'ascendants' ? 'asc' : 'desc', 'id' => 0, 'name' => mb_substr($v, 0, 120)] + $o['who']; break;
            case 'etiquette': case 'liste': case 'panier': $o['who'] = ['mode' => ['etiquette' => 'label', 'liste' => 'list', 'panier' => 'basket'][$k], 'id' => 0, 'label' => mb_substr($v, 0, 120)] + $o['who']; break;
            case 'sosa': if (($r = tc_range($v)) !== null) { $o['who'] = ['mode' => 'sosa', 'from' => max(1, (int) ($r[0] ?? 1)), 'to' => max(1, min(1048575, (int) ($r[1] ?? $r[0] ?? 1)))] + $o['who']; } break;
            case 'max': if (preg_match('/^\d+$/', $v)) { $o['f']['max'] = max(5, min(500, (int) $v)); } break;
        }
    }
    return $o;
}

/** les noms écrits dans la barre → les numéros (lieu « autour: », personne des ascendants, branche, étiquette, liste, panier, sorte d'événement) */
function tc_resolve(PDO $pdo, array $o, bool $kiosk): array
{
    $one = static function (string $sql, array $args) use ($pdo) { try { $s = $pdo->prepare($sql); $s->execute($args); return $s->fetchColumn(); } catch (Throwable $_) { return false; } };
    if (!$o['where']['place_id'] && ($o['where']['name'] ?? '') !== '') {
        $n = $o['where']['name'];
        $base = preg_replace('/\s*\(.*$/u', '', $n) ?? $n;
        // d'abord un lieu de la généalogie (cité par un événement), puis n'importe quel lieu du même nom
        $id = $one("SELECT pl.id FROM places pl WHERE pl.name=? COLLATE NOCASE ORDER BY (SELECT count(*) FROM events e WHERE e.place_id=pl.id) DESC, pl.id LIMIT 1", [$base]);
        if (!$id && function_exists('search_fold')) {
            $id = $one('SELECT pl.id FROM places pl WHERE lc_fold(pl.name)=? ORDER BY (SELECT count(*) FROM events e WHERE e.place_id=pl.id) DESC, pl.id LIMIT 1', [search_fold($base)]);
        }
        if ($id) { $o['where']['place_id'] = (int) $id; } else { $o['where']['text'] = mb_substr($base, 0, 80); }
    }
    $w = &$o['who'];
    if (($w['mode'] === 'asc' || $w['mode'] === 'desc') && !$w['id'] && ($w['name'] ?? '') !== '' && function_exists('search_fold')) {
        $f = search_fold($w['name']);
        $id = $one("SELECT id FROM persons WHERE lc_fold(trim(COALESCE(first_name,'')||' '||COALESCE(last_name,'')))=? OR lc_fold(trim(COALESCE(last_name,'')||' '||COALESCE(first_name,'')))=?" . ($kiosk ? " AND COALESCE(living_status,'')<>'living' AND COALESCE(is_private,0)=0" : '') . ' ORDER BY id LIMIT 1', [$f, $f]);
        if ($id) { $w['id'] = (int) $id; }
    }
    if ($w['mode'] === 'branch' && str_starts_with((string) $w['ref'], 'n:')) {
        $n = mb_substr((string) $w['ref'], 2);
        $id = tc_has_table($pdo, 'branches') ? $one('SELECT id FROM branches WHERE name=? COLLATE NOCASE LIMIT 1', [$n]) : false;
        $w['ref'] = $id ? 'b:' . (int) $id : 's:' . mb_strtoupper($n);
    }
    if (in_array($w['mode'], ['label', 'list', 'basket'], true) && !$w['id'] && ($w['label'] ?? '') !== '') {
        $t = ['label' => 'labels', 'list' => 'custom_lists', 'basket' => 'cx_baskets'][$w['mode']];
        $id = tc_has_table($pdo, $t) ? $one("SELECT id FROM {$t} WHERE name=? COLLATE NOCASE LIMIT 1", [$w['label']]) : false;
        if ($id) { $w['id'] = (int) $id; }
    }
    unset($w);
    if (!$o['when']['type'] && ($o['when']['type_label'] ?? '') !== '') {
        $l = $o['when']['type_label'];
        $syn = ['naissance' => 'BIRT', 'bapteme' => 'CHR', 'deces' => 'DEAT', 'mariage' => 'MARR', 'inhumation' => 'BURI', 'sepulture' => 'BURI', 'recensement' => 'CENS', 'profession' => 'OCCU', 'residence' => 'RESI'];
        $tag = $syn[tc_fold_key($l)] ?? null;
        $id = $tag ? $one('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1', [$tag]) : false;
        if (!$id) { $id = $one('SELECT id FROM event_types WHERE label=? COLLATE NOCASE OR slug=? COLLATE NOCASE ORDER BY id LIMIT 1', [$l, $l]); }
        if ($id) { $o['when']['type'] = (int) $id; }
    }
    return $o;
}

/** les options + les critères de la barre, résolus */
function tc_full_options(PDO $pdo, array $g, bool $kiosk): array
{
    [$rest, $fields] = tc_fields_extract((string) ($g['q'] ?? ''));
    $o = tc_apply_fields(tc_options($g), $fields);
    $o['f'] = tc_clean_f($o['f']);
    if ($kiosk) { $o['parts'] = array_values(array_diff($o['parts'], ['work', 'succession', 'maps', 'games', 'trash'])) ?: ['persons']; }
    return [tc_resolve($pdo, $o, $kiosk), $rest, $fields];
}

/** les critères ++ en service (sauf max et « lieu de », qui changent les autres) */
function tc_f_active(array $o): array
{
    return array_values(array_diff(array_keys($o['f']), ['max', 'lieude'], defined('TCP_PASSIVE') ? TCP_PASSIVE : []));
}

/** les mots d'un critère ++, pour l'étiquette et la phrase */
function tc_f_label(string $k, $v): string
{
    if (function_exists('tcp_f_label') && ($s = tcp_f_label($k, $v)) !== null) { return $s; } // 🔎 « pers »
    if (function_exists('tcw_f_label') && ($s = tcw_f_label($k, $v)) !== null) { return $s; } // 🔎 « work »
    if (function_exists('tcm_f_label') && ($s = tcm_f_label($k, $v)) !== null) { return $s; } // 🔎 « mon »
    if (function_exists('tc_fam_label') && ($s = tc_fam_label($k, $v)) !== '') { return $s; } // 🔎 « fam »
    if (function_exists('tc1_f_label') && ($s = tc1_f_label($k, $v)) !== null) { return $s; } // 🔎 « c1 »
    if (function_exists('tc2_f_label') && ($s = tc2_f_label($k, $v)) !== null) { return $s; } // 🔎 « c2 »
    if (function_exists('tc3_label') && ($s = tc3_label($k, $v)) !== null) { return $s; } // 🔎 « c3 »
    $rng =static function ($r, string $unit = '') { [$a, $b] = $r; $u = $unit !== '' ? ' ' . $unit : '';
        if ($a !== null && $b !== null) { return $a === $b ? $a . $u : tc_t('de {a} à {b}', ['a' => $a, 'b' => $b]) . $u; }
        return $a !== null ? tc_t('au moins {n}', ['n' => $a]) . $u : tc_t('au plus {n}', ['n' => $b]) . $u; };
    return match ($k) {
        'sexe' => $v === 'female' ? tc_t('femmes') : tc_t('hommes'),
        'statut' => ['living' => tc_t('vivants'), 'deceased' => tc_t('décédés'), 'unknown' => tc_t('statut à vérifier')][$v] ?? '',
        'nom' => tc_t('nom : {x}', ['x' => $v]), 'prenom' => tc_t('prénom : {x}', ['x' => $v]), 'metier' => tc_t('métier : {x}', ['x' => $v]),
        'metierpere' => tc_t('métier du père : {x}', ['x' => $v]), 'cause' => tc_t('cause de décès : {x}', ['x' => $v]), 'cote' => tc_t('cote : {x}', ['x' => $v]),
        'correspondant' => tc_t('expéditeur ou destinataire : {x}', ['x' => $v]), 'enquete' => tc_t('enquête : {x}', ['x' => $v]),
        'pendant' => ['guerre' => tc_t('pendant une guerre'), 'epidemie' => tc_t('pendant une épidémie'), 'famine' => tc_t('pendant une famine'), 'hiver' => tc_t('pendant un hiver terrible'), 'revolution' => tc_t('pendant la Révolution')][$v] ?? '',
        'lieude' => ['naissance' => tc_t('lieu de naissance'), 'deces' => tc_t('lieu de décès'), 'mariage' => tc_t('lieu de mariage')][$v] ?? '',
        'enfants' => tc_t('enfants : {x}', ['x' => $v === [0, 0] ? tc_t('aucun') : $rng($v)]), 'mariages' => tc_t('mariages : {x}', ['x' => $rng($v)]),
        'agedeces' => tc_t('âge au décès : {x}', ['x' => $rng($v, tc_t('ans'))]), 'agemariage' => tc_t('âge au mariage : {x}', ['x' => $rng($v, tc_t('ans'))]),
        'distance' => tc_t('naissance → décès : {x}', ['x' => $rng($v, 'km')]),
        'sansparents' => tc_t('sans parents'), 'sansconjoint' => tc_t('sans conjoint'), 'sansdate' => tc_t('sans date'), 'sanslieu' => tc_t('sans lieu'), 'sanscoord' => tc_t('lieu imprécis'),
        'dateapprox' => tc_t('date approximative'), 'sources2' => tc_t('au moins 2 sources'), 'favori' => tc_t('favori'), 'succession' => tc_t('avec une succession'),
        'migration' => tc_t('a migré'), 'etranger' => tc_t('à l’étranger'), 'personne' => tc_t('personne identifiée'), 'sanslien' => tc_t('rattaché à aucune fiche'), 'mpf' => tc_t('mort pour la France'),
        'max' => tc_t('{n} résultats au plus', ['n' => $v]),
        default => $k,
    };
}

/** « le mot n° k » pour l'index FTS5 : "a b"* (début de mot), "a b" (mot entier ou expression) ; null : rien d'indexable */
function tc_fts_match(array $t, array $o): ?string
{
    $toks = array_values(array_filter(preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower((string) $t['v'])) ?: [], static fn($x) => $x !== ''));
    if (!$toks) { return null; }
    $exact = $t['phrase'] || (!empty($o['word']) && !$t['prefix']);
    return '"' . implode(' ', $toks) . '"' . ($exact ? '' : '*');
}

/** 🌍 « pendant une guerre, une épidémie… » : les personnes qui ont un événement pendant une crise qui touche son lieu → temp.tc_x_pend */
function tc_fill_pendant(PDO $pdo, string $what): void
{
    tc_temp($pdo, 'tc_x_pend');
    $crises = [];
    if ($what === 'revolution') { $crises[] = [1789, 1799, 'France']; }
    else {
        if (!function_exists('historical_crises')) { require_once __DIR__ . '/monde_autour.php'; }
        $cat = ['guerre' => 'guerre', 'epidemie' => 'épidémie', 'famine' => 'famine', 'hiver' => 'hiver'][$what] ?? '';
        foreach (historical_crises($pdo) as $c) { if ($c[2] === $cat) { $crises[] = [(int) $c[0], max((int) $c[0], (int) $c[1]), (string) $c[4]]; } }
    }
    if (!$crises) { return; }
    if (!function_exists('world_fold')) { require_once __DIR__ . '/monde_autour.php'; }
    // une crise = des années × une portée (« France », des départements…) ; peu de portées différentes : leurs lieux sont calculés une fois chacune
    $scopes = []; $years = [];
    foreach ($crises as [$a, $b, $scope]) { $si = $scopes[$scope] ??= count($scopes); for ($y = $a; $y <= $b && $y - $a < 200; $y++) { $years[$y . ':' . $si] = [$y, $si]; } }
    $pdo->exec('CREATE TEMP TABLE IF NOT EXISTS tc_x_yr (y INTEGER NOT NULL, s INTEGER NOT NULL, PRIMARY KEY (y, s)) WITHOUT ROWID');
    $pdo->exec('CREATE TEMP TABLE IF NOT EXISTS tc_x_sp (s INTEGER NOT NULL, pl INTEGER NOT NULL, PRIMARY KEY (s, pl)) WITHOUT ROWID');
    $pdo->exec('DELETE FROM temp.tc_x_yr'); $pdo->exec('DELETE FROM temp.tc_x_sp');
    $own = !$pdo->inTransaction();
    if ($own) { $pdo->beginTransaction(); }
    try {
        $iy = $pdo->prepare('INSERT OR IGNORE INTO temp.tc_x_yr(y, s) VALUES(?, ?)');
        foreach ($years as [$y, $si]) { $iy->execute([$y, $si]); }
        $ip = $pdo->prepare('INSERT OR IGNORE INTO temp.tc_x_sp(s, pl) VALUES(?, ?)');
        // sans lieu : la France (comme Le monde autour)
        $none = ['france' => true, 'depts' => [], 'texts' => []];
        foreach ($scopes as $scope => $si) { if (world_scope_hit((string) $scope, $none) !== '') { $ip->execute([$si, 0]); } }
        $q = $pdo->query('SELECT * FROM places');
        $memo = []; // (pays, département, région) → les portées touchées
        while (($r = $q->fetch(PDO::FETCH_ASSOC)) !== false) {
            $c = world_fold((string) ($r['country'] ?? ''));
            $d = world_place_dept($r);
            $w = ['france' => $c === '' || $c === 'france' || $c === 'fr', 'depts' => $d !== '' ? [$d => true] : [], 'texts' => [world_fold(implode(' ', [(string) ($r['county'] ?? ''), (string) ($r['state'] ?? ''), (string) ($r['subdivision'] ?? '')]))]];
            $key = ($w['france'] ? 'F' : '-') . '|' . $d . '|' . $w['texts'][0];
            $memo[$key] ??= array_values(array_filter($scopes, static fn($si, $scope) => world_scope_hit((string) $scope, $w) !== '', ARRAY_FILTER_USE_BOTH));
            foreach ($memo[$key] as $si) { $ip->execute([$si, (int) $r['id']]); }
        }
        if ($own) { $pdo->commit(); }
    } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    $hit = 'SELECT {c} FROM temp.tc_x_yr r CROSS JOIN events e ON e.year=r.y JOIN temp.tc_x_sp sp ON sp.s=r.s AND sp.pl=COALESCE(e.place_id, 0)'; // (par les années : l'index de events.year)
    $pdo->exec('INSERT OR IGNORE INTO temp.tc_x_pend(id) ' . str_replace('{c}', 'e.person_id', $hit) . ' WHERE e.person_id IS NOT NULL
        UNION SELECT f.partner1_id FROM families f WHERE f.partner1_id IS NOT NULL AND f.id IN (' . str_replace('{c}', 'e.family_id', $hit) . ' WHERE e.family_id IS NOT NULL)
        UNION SELECT f.partner2_id FROM families f WHERE f.partner2_id IS NOT NULL AND f.id IN (' . str_replace('{c}', 'e.family_id', $hit) . ' WHERE e.family_id IS NOT NULL)');
}

/** ➜ naissance → décès : les personnes qui ont migré, et la distance (km) → temp.tc_x_dist(id, km, moved) */
function tc_fill_dist(PDO $pdo): void
{
    $pdo->exec('CREATE TEMP TABLE IF NOT EXISTS tc_x_dist (id INTEGER PRIMARY KEY, km REAL, moved INTEGER)');
    $pdo->exec('DELETE FROM temp.tc_x_dist');
    $sql = "SELECT b.pid, b.pl AS b, d.pl AS d, bp.latitude AS la1, bp.longitude AS lo1, dp.latitude AS la2, dp.longitude AS lo2 FROM
        (SELECT e.person_id AS pid, min(e.place_id) AS pl FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.place_id IS NOT NULL AND e.person_id IS NOT NULL GROUP BY e.person_id) b
        JOIN (SELECT e.person_id AS pid, min(e.place_id) AS pl FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.place_id IS NOT NULL AND e.person_id IS NOT NULL GROUP BY e.person_id) d ON d.pid=b.pid
        LEFT JOIN places bp ON bp.id=b.pl LEFT JOIN places dp ON dp.id=d.pl";
    $ins = $pdo->prepare('INSERT OR REPLACE INTO temp.tc_x_dist(id, km, moved) VALUES(?, ?, ?)');
    foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $km = null;
        if ($r['la1'] !== null && $r['la2'] !== null) {
            $a = sin(deg2rad((float) $r['la2'] - (float) $r['la1']) / 2) ** 2 + cos(deg2rad((float) $r['la1'])) * cos(deg2rad((float) $r['la2'])) * sin(deg2rad((float) $r['lo2'] - (float) $r['lo1']) / 2) ** 2;
            $km = round(6371 * 2 * asin(min(1, sqrt($a))), 1);
        }
        $ins->execute([(int) $r['pid'], $km, (int) $r['b'] !== (int) $r['d'] ? 1 : 0]);
    }
}

/** GET tout_chercher_ver : la version des données (la page garde ses résultats tant qu'elle ne change pas) */
function tc_ver_data(PDO $pdo): array
{
    $ix = tout_chercher_index_ensure($pdo);
    return ['ver' => tc_data_version($pdo) . (tc_kiosk() ? 'k' : '') . (function_exists('i18n_lang') ? i18n_lang() : ''), 'index' => (bool) $ix['ok'], 'built' => $ix['built'], 'index_ms' => $ix['ms']];
}

/**
 * GET tout_chercher_suggest&k=…&q=… : les valeurs de la base pour une clé (au format du menu de choix : groupes d'items).
 * Lieux et personnes : c'est le menu de choix lui-même (picker_search) qui cherche, côté page.
 */
function tc_suggest_data(PDO $pdo, array $g): array
{
    $k = (string) ($g['k'] ?? ''); $q = trim(mb_substr((string) ($g['q'] ?? ''), 0, 60));
    $kiosk = tc_kiosk();
    $hide = $kiosk ? " AND COALESCE(living_status,'')<>'living' AND COALESCE(is_private,0)=0" : '';
    [$r, $f, $l] = fold_like_params($q);
    $like = static fn(string $c) => $q === '' ? '1' : fold_like_sql($c, ':r', ':f', ':l');
    $args = $q === '' ? [] : [':r' => $r, ':f' => $f, ':l' => $l];
    $run = static function (string $sql) use ($pdo, $args): array { try { if (function_exists('register_search_fold')) { register_search_fold($pdo); } $s = $pdo->prepare($sql); $s->execute(array_filter($args, static fn($x) => str_contains($sql, $x), ARRAY_FILTER_USE_KEY)); return $s->fetchAll(PDO::FETCH_NUM); } catch (Throwable $_) { return []; } };
    $rows = match ($k) {
        'nom' => $run("SELECT upper(trim(last_name)) AS v, count(*) AS n FROM persons WHERE trim(COALESCE(last_name,''))<>'' AND " . $like('last_name') . $hide . ' GROUP BY v ORDER BY n DESC LIMIT 12'),
        'prenom' => $run("SELECT trim(first_name) AS v, count(*) AS n FROM persons WHERE trim(COALESCE(first_name,''))<>'' AND " . $like('first_name') . $hide . ' GROUP BY v ORDER BY n DESC LIMIT 12'),
        'metier', 'metierpere' => $run("SELECT lower(trim(occupation)) AS v, count(*) AS n FROM persons WHERE trim(COALESCE(occupation,''))<>'' AND " . $like('occupation') . $hide . ' GROUP BY v ORDER BY n DESC LIMIT 12'),
        'evenement' => $run("SELECT t.label AS v, (SELECT count(*) FROM events e WHERE e.event_type_id=t.id) AS n FROM event_types t WHERE " . $like('t.label') . ' AND EXISTS (SELECT 1 FROM events e WHERE e.event_type_id=t.id) ORDER BY n DESC LIMIT 12'),
        'etiquette' => $run('SELECT name AS v, (SELECT count(*) FROM label_links ll WHERE ll.label_id=labels.id) AS n FROM labels WHERE ' . $like('name') . ' ORDER BY n DESC LIMIT 12'),
        'liste' => tc_has_table($pdo, 'custom_lists') ? $run('SELECT name AS v, 0 AS n FROM custom_lists WHERE ' . $like('name') . ' ORDER BY name COLLATE NOCASE LIMIT 12') : [],
        'panier' => !$kiosk && tc_has_table($pdo, 'cx_baskets') ? $run('SELECT name AS v, 0 AS n FROM cx_baskets WHERE ' . $like('name') . ' ORDER BY name COLLATE NOCASE LIMIT 12') : [],
        'branche' => array_merge(tc_has_table($pdo, 'branches') ? $run('SELECT name AS v, 0 AS n FROM branches WHERE ' . $like('name') . ' ORDER BY name COLLATE NOCASE LIMIT 6') : [],
            $run("SELECT upper(trim(last_name)) AS v, count(*) AS n FROM persons WHERE trim(COALESCE(last_name,''))<>'' AND " . $like('last_name') . $hide . ' GROUP BY v ORDER BY n DESC LIMIT 8')),
        'enquete' => !$kiosk && tc_has_table($pdo, 'investigations') ? $run('SELECT title AS v, 0 AS n FROM investigations WHERE ' . $like('title') . ' ORDER BY updated_at DESC LIMIT 12') : [],
        'cote' => tc_has_col($pdo, 'sources', 'archive_cote') ? $run("SELECT archive_cote AS v, count(*) AS n FROM sources WHERE trim(COALESCE(archive_cote,''))<>'' AND " . $like('archive_cote') . ' GROUP BY v ORDER BY n DESC LIMIT 12') : [],
        'proche' => tc_suggest_near($pdo, $q, $hide),
        default => [],
    };
    $items = [];
    foreach ($rows as [$v, $n]) { if (trim((string) $v) === '') { continue; } $items[] = ['kind' => 'value', 'id' => count($items) + 1, 'title' => (string) $v, 'meta' => (int) $n ? ((int) $n === 1 ? tc_t('1 fiche') : tc_t('{n} fiches', ['n' => (int) $n])) : '', 'icon' => ['metier' => '⚒', 'metierpere' => '⚒', 'evenement' => '📅', 'etiquette' => '🏷', 'liste' => '📋', 'panier' => '🧺', 'branche' => '🌿', 'enquete' => '🕵️', 'cote' => '🗄'][$k] ?? '👤']; }
    $n = count($items);
    return ['groups' => $items ? [['key' => 'base', 'label' => tc_t('Dans ta généalogie'), 'total' => $n, 'items' => $items]] : [], 'more' => false,
        'head' => $n === 1 ? tc_t('1 proposition') : tc_t('{n} propositions', ['n' => $n])];
}

/**
 * « Vouliez-vous dire … ? » (rien trouvé) : les noms de famille de la base qui se prononcent pareil (lib/recherche_fr.php : rfr_phon,
 * les mêmes clés que « Sons proches »), puis ceux qui s'écrivent presque pareil (une ou deux lettres de différence) → [[nom, fiches]].
 */
function tc_suggest_near(PDO $pdo, string $q, string $hide): array
{
    $fq = tc_fold_key($q);
    if (mb_strlen($fq) < 3 || !preg_match('/^[\p{L}\-\' ]+$/u', $q)) { return []; }
    if (!function_exists('rfr_phon') && is_file(__DIR__ . '/recherche_fr.php')) { require_once __DIR__ . '/recherche_fr.php'; }
    $out = [];
    $add = static function (string $v, int $n) use (&$out, $fq) { if ($v !== '' && tc_fold_key($v) !== $fq && !isset($out[$v])) { $out[$v] = $n; } };
    try {
        if (function_exists('rfr_phon')) {
            if (function_exists('rfr_refresh')) { rfr_refresh($pdo); }
            $key = rfr_phon($q);
            if (strlen($key) >= 2) {
                $keys = array_values(array_unique(array_merge([$key], function_exists('rfr_near_keys') ? array_slice(rfr_near_keys($pdo, $key), 0, 30) : [])));
                $s = $pdo->prepare('SELECT upper(trim(p.last_name)) AS v, count(DISTINCT p.id) AS n FROM rfr_names rn JOIN persons p ON p.id=rn.person_id WHERE rn.last_phon IN (' . implode(',', array_fill(0, count($keys), '?')) . ")
                    AND trim(COALESCE(p.last_name,''))<>''" . $hide . ' GROUP BY v ORDER BY n DESC LIMIT 6');
                $s->execute($keys);
                foreach ($s->fetchAll(PDO::FETCH_NUM) as [$v, $n]) { $add((string) $v, (int) $n); }
            }
        }
    } catch (Throwable $_) {}
    if (count($out) < 3 && mb_strlen($fq) >= 4) {
        try {
            $near = [];
            foreach ($pdo->query("SELECT upper(trim(last_name)) AS v, count(*) AS n FROM persons WHERE trim(COALESCE(last_name,''))<>''" . $hide . ' GROUP BY v ORDER BY n DESC LIMIT 20000')->fetchAll(PDO::FETCH_NUM) as [$v, $n]) {
                $d = levenshtein($fq, tc_fold_key((string) $v));
                if ($d > 0 && $d <= (mb_strlen($fq) >= 5 ? 2 : 1)) { $near[] = [$d, -(int) $n, (string) $v, (int) $n]; }
            }
            sort($near);
            foreach (array_slice($near, 0, 3) as [, , $v, $n]) { $add($v, $n); }
        } catch (Throwable $_) {}
    }
    $rows = [];
    foreach (array_slice($out, 0, 5, true) as $v => $n) { $rows[] = [(string) $v, $n]; }
    return $rows;
}

/** GET tout_chercher_data_build&id=… : un morceau de l'index d'un jeu de 🧰 Données (la page le demande en fond, jusqu'au bout) */
function tc_data_build_data(PDO $pdo, array $g): array
{
    $id = (string) ($g['id'] ?? '');
    if ($id === '') { return ['state' => tc_data_state($pdo)]; }
    return tc_data_build($pdo, $id, 2.0);
}
