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

const TC_PARTS = ['persons', 'sources', 'documents', 'investigations', 'sheets', 'places', 'work', 'succession', 'data'];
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
    foreach ($terms as $k => $t) { $rx[$k] = '/' . tc_term_rx($t, $o) . '/iu'; }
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
        'word' => !empty($o['word']),
        'who' => ['mode' => $mode, 'ref' => mb_substr(trim((string) ($who['ref'] ?? '')), 0, 120), 'id' => max(0, (int) ($who['id'] ?? 0)),
            'gens' => max(1, min(40, (int) ($who['gens'] ?? 30))), 'from' => max(1, (int) ($who['from'] ?? 1)), 'to' => max(1, min(1048575, (int) ($who['to'] ?? 0)))],
        'when' => ['from' => $y1 === null ? null : max(-9999, min(9999, $y1)), 'to' => $y2 === null ? null : max(-9999, min(9999, $y2)),
            'on' => in_array($when['on'] ?? '', ['event', 'added', 'modified'], true) ? $when['on'] : 'event', 'type' => max(0, (int) ($when['type'] ?? 0))],
        'where' => ['place_id' => max(0, (int) ($where['place_id'] ?? 0)), 'km' => max(0, min(500, (float) ($where['km'] ?? 0))), 'text' => mb_substr(trim((string) ($where['text'] ?? '')), 0, 80)],
        'docs' => ['kind' => in_array($docs['kind'] ?? '', ['acte', 'photo', 'carte', 'lettre'], true) ? $docs['kind'] : '',
            'fmt' => array_values(array_intersect(['image', 'pdf', 'audio', 'video'], is_array($docs['fmt'] ?? null) ? $docs['fmt'] : [])),
            'mo' => max(0, min(10000, (float) ($docs['mo'] ?? 0))), 'px' => max(0, min(100000, (int) ($docs['px'] ?? 0)))],
        'state' => ['src' => $ws($st['src'] ?? ''), 'txt' => $ws($st['txt'] ?? ''), 'photo' => $ws($st['photo'] ?? '')],
    ];
}

/** les critères en service : 'who', 'when_event' | 'when_added' | 'when_modified', 'where', 'src', 'txt', 'photo' */
function tc_active(array $o): array
{
    $a = [];
    if ($o['who']['mode'] !== 'all') { $a[] = 'who'; }
    if ($o['when']['from'] !== null || $o['when']['to'] !== null || ($o['when']['type'] && $o['when']['on'] === 'event')) { $a[] = 'when_' . $o['when']['on']; }
    if ($o['where']['place_id'] || $o['where']['text'] !== '') { $a[] = 'where'; }
    foreach (['src', 'txt', 'photo'] as $k) { if ($o['state'][$k] !== '') { $a[] = $k; } }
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
                ? "SELECT f.partner1_id AS id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id IN ($in) UNION SELECT f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id IN ($in)"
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
    $par = $pdo->prepare("SELECT p.id, p.gender FROM family_children fc JOIN families f ON f.id=fc.family_id JOIN persons p ON p.id IN (f.partner1_id, f.partner2_id) WHERE fc.child_id=?");
    $out = []; $queue = [[$root, 1]]; $guard = 0;
    while ($queue && $guard++ < 100000) {
        [$pid, $n] = array_shift($queue);
        if ($n > $to) { continue; }
        if ($n >= $from) { $out[$pid] = true; }
        $par->execute([$pid]); $rows = $par->fetchAll(PDO::FETCH_ASSOC); $par->closeCursor();
        $father = null; $mother = null;
        foreach ($rows as $r) { if ($r['gender'] === 'female' && !$mother) { $mother = (int) $r['id']; } elseif (!$father && $r['gender'] !== 'female') { $father = (int) $r['id']; } elseif (!$mother) { $mother = (int) $r['id']; } }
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
            'where' => 'p.id IN (' . tc_people_with_event_sql('e.place_id IN (SELECT id FROM temp.tc_pl)') . ')',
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
                'kiosk' => 'i.person_id NOT IN (SELECT id FROM temp.tc_hide)']];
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
    /* ⚖️ Successions (jamais en consultation) */
    if (tc_has_table($pdo, 'succession_acts')) {
        $K['succ_act'] = ['part' => 'succession', 'label' => 'Héritages et successions', 'from' => 'succession_acts sa', 'id' => 'sa.id',
            'self' => ["COALESCE(sa.title,'')", "COALESCE(sa.notes,'')", "COALESCE(sa.notary_text,'')", "COALESCE(sa.office_text,'')", "COALESCE(sa.place_text,'')", "COALESCE(sa.cote,'')"], 'via' => [],
            'base' => 'sa.deleted_at IS NULL', 'select' => 'sa.id, sa.title, sa.kind, sa.date_text, sa.year AS y, sa.notes, sa.place_text, sa.created_at, sa.updated_at', 'order' => 'sa.year, sa.id',
            'f' => ['when_event' => 'sa.year BETWEEN :y1 AND :y2', 'when_added' => 'sa.created_at', 'when_modified' => 'sa.updated_at']];
    }
    if (tc_has_table($pdo, 'succ_cases')) {
        $K['succ_case'] = ['part' => 'succession', 'label' => 'Dossiers de succession', 'from' => 'succ_cases sc', 'id' => 'sc.id',
            'self' => ["COALESCE(sc.title,'')", "COALESCE(sc.number,'')", "COALESCE(sc.situation,'')", "COALESCE(sc.testament,'')", "COALESCE(sc.notary_text,'')", "COALESCE(sc.hypothesis_note,'')", "COALESCE(sc.death_place_text,'')"], 'via' => [],
            'base' => 'sc.deleted_at IS NULL', 'select' => 'sc.id, sc.title, sc.number, sc.situation, sc.death_date_text, sc.created_at, sc.updated_at, tc_year(sc.death_iso) AS y', 'order' => 'sc.updated_at DESC',
            'f' => ['who' => 'sc.deceased_id IN (SELECT id FROM temp.tc_who)', 'when_event' => 'tc_year(sc.death_iso) BETWEEN :y1 AND :y2', 'when_added' => 'sc.created_at', 'when_modified' => 'sc.updated_at']];
    }
    return $K;
}

/* ═════════════════════════════ Le SQL d'une sorte ═════════════════════════════ */

/** « la colonne contient le mot n° k » : sans accents (fold_like_sql), affiné par tc_rx quand il faut (mot entier, début, accents exacts) */
function tc_col_match(string $col, int $k, array $t, array $o): string
{
    $sql = fold_like_sql($col, ":r$k", ":f$k", ":l$k");
    return (!empty($o['word']) || $t['prefix'] || empty($o['accents'])) ? "($sql AND tc_rx($col, $k))" : $sql;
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
    $o = tc_options($g);
    $kiosk = tc_kiosk();
    if ($kiosk) { $o['parts'] = array_values(array_diff($o['parts'], ['work', 'succession'])) ?: ['persons']; }
    $chips = tc_chips($pdo, $o, $kiosk);
    $p = tc_parse((string) ($g['q'] ?? ''));
    if (isset($p['error'])) { return ['ok' => false, 'problem' => $p['error'], 'chips' => $chips]; }
    return ['ok' => true, 'sentence' => tc_sentence($p['ast'], $o, $chips), 'chips' => $chips];
}

/** les noms des parties */
function tc_part_names(): array
{
    return ['persons' => 'Personnes', 'sources' => 'Sources et transcriptions', 'documents' => 'Documents et photos', 'investigations' => 'Enquêtes', 'sheets' => 'Fiches',
        'places' => 'Lieux', 'work' => 'Atelier, Journal, Paniers', 'succession' => 'Successions', 'data' => 'Données installées'];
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
    return $c;
}

/**
 * api.php?action=tout_chercher&q=…&o={…} → {ok, sentence, chips, terms: [{rx}], groups: [{key, label, n, more, items}], skipped, kiosk}
 * ou {ok: false, problem} (« problem », pas « error » : api() de la page en ferait une exception ; une faute de frappe dans la recherche : jamais une erreur du serveur).
 */
function tc_search_data(PDO $pdo, array $g): array
{
    $t0 = microtime(true);
    $o = tc_options($g);
    $kiosk = tc_kiosk();
    if ($kiosk) { $o['parts'] = array_values(array_diff($o['parts'], ['work', 'succession'])) ?: ['persons']; }
    $p = tc_parse((string) ($g['q'] ?? ''));
    if (isset($p['error'])) { return ['ok' => false, 'problem' => $p['error'], 'chips' => tc_chips($pdo, $o, $kiosk)]; }
    $ast = $p['ast']; $terms = $p['terms'];
    $active = tc_active($o);
    $docsOn = tc_docs_on($o);
    if ($ast === null && !$active && !$docsOn) { return ['ok' => true, 'empty' => true, 'sentence' => tc_t('Tape un ou plusieurs mots, ou ajoute un critère.'), 'chips' => tc_chips($pdo, $o, $kiosk), 'groups' => [], 'terms' => [], 'skipped' => [], 'kiosk' => $kiosk]; }
    $rx = tc_rx_compile($terms, $o);
    tc_register($pdo, $rx);
    if (function_exists('register_search_fold')) { register_search_fold($pdo); }
    // les ensembles des critères
    $chips = tc_chips($pdo, $o, $kiosk);
    $has = array_column($chips, 'k');
    if (in_array('who', $active, true)) { if (in_array('who', $has, true)) { tc_fill_who($pdo, $o, $kiosk); } else { $active = array_values(array_diff($active, ['who'])); } }
    if (in_array('where', $active, true)) { if (in_array('where', $has, true)) { tc_fill_where($pdo, $o); } else { $active = array_values(array_diff($active, ['where'])); } }
    if ($kiosk) { tc_fill_hide($pdo); }
    // les paramètres des mots
    $params = [];
    foreach ($terms as $k => $t) { [$params[":r$k"], $params[":f$k"], $params[":l$k"]] = fold_like_params((string) $t['v']); }
    $w = $o['when'];
    $params[':y1'] = $w['from'] ?? -99999; $params[':y2'] = $w['to'] ?? 99999;
    if ($w['type']) { $params[':et'] = $w['type']; }
    $params[':d1'] = sprintf('%04d-01-01', max(0, (int) ($w['from'] ?? 0))); $params[':d2'] = sprintf('%04d-01-01', min(9999, (int) ($w['to'] ?? 9998) + 1));
    // 🔊 sons proches : les clés phonétiques des noms de la base proches de chaque mot (lib/recherche_fr.php)
    $phon = [];
    if ($o['phon'] && in_array('persons', $o['parts'], true) && function_exists('rfr_phon')) {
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
    $groups = []; $skipped = [];
    $kinds = tc_kinds($pdo, $o);
    $pos = tc_positive_terms($ast);
    $posRx = array_intersect_key($rx, $pos);
    foreach ($kinds as $kk => $kind) {
        if (!in_array($kind['part'], $o['parts'], true)) { continue; }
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
            // chaque mot : l'ensemble de ses numéros, calculé UNE fois pour cette sorte (la liste et le compte s'en servent)
            try {
                foreach ($terms as $k => $t) {
                    tc_temp($pdo, "tc_m{$k}");
                    tc_run($pdo, "INSERT OR IGNORE INTO temp.tc_m{$k}(id) SELECT {$kind['id']} FROM {$kind['from']} WHERE " . ($kind['base'] ?? '1') . ' AND ' . tc_sql($t, $kind, $o, $phon), $params);
                }
            } catch (Throwable $e) { error_log('[tout chercher] ' . $kk . ' : ' . $e->getMessage()); continue; }
            $where[] = tc_sql($ast, $kind, $o, $phon, true);
        }
        $wsql = $where ? implode(' AND ', $where) : '1';
        try {
            $needFiles = $kk === 'media' && ($o['docs']['mo'] > 0 || $o['docs']['px'] > 0);
            $rows = tc_run($pdo, "SELECT {$kind['select']} FROM {$kind['from']} WHERE {$wsql} ORDER BY {$kind['order']} LIMIT " . ($needFiles ? 3000 : TC_FETCH), $params);
            if ($needFiles) {
                $rows = tc_media_size_filter($pdo, $rows, $o['docs']);
                $n = count($rows); $more = $n > TC_FETCH; $rows = array_slice($rows, 0, TC_FETCH);
            } else {
                $n = count($rows) < TC_FETCH ? count($rows) : (int) (tc_run($pdo, "SELECT count(*) AS n FROM (SELECT 1 FROM {$kind['from']} WHERE {$wsql} LIMIT " . (TC_COUNT_MAX + 1) . ')', $params)[0]['n'] ?? 0);
                $more = $n > TC_COUNT_MAX; $n = min($n, TC_COUNT_MAX);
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
    // 📒 Fiches : lues en PHP (leur texte est rangé en blocs)
    if (in_array('sheets', $o['parts'], true) && tc_has_table($pdo, 'topic_sheets')) {
        $bad = array_diff($active, ['when_added', 'when_modified']);
        if ($bad) { $skipped['Fiches'] = true; }
        elseif ($ast === null && !$active) { /* rien à chercher dans les fiches */ }
        else { $g2 = tc_sheets($pdo, $ast, $rx, $posRx, $o, $active, $kiosk); if ($g2) { $groups['sheets'] = $g2; } }
    }
    // 🗂 Données installées : lues par lib/listes_donnees.php (le mot le plus long), puis vérifiées ici
    if (in_array('data', $o['parts'], true)) {
        if ($active || $ast === null) { $skipped['Données installées'] = true; }
        else { $g3 = tc_data($pdo, $ast, $rx, $posRx, $pos); if ($g3) { $groups['data'] = $g3; } }
    }
    $order = array_flip(TC_PARTS);
    uasort($groups, static fn($a, $b) => $order[$a['key']] <=> $order[$b['key']]);
    $labels = ['persons' => ['👤', 'Personnes'], 'sources' => ['📜', 'Sources et transcriptions'], 'documents' => ['🖼', 'Documents et photos'], 'investigations' => ['🕵️', 'Enquêtes'],
        'sheets' => ['📒', 'Fiches'], 'places' => ['📍', 'Lieux'], 'work' => ['🧰', 'Atelier, Journal, Paniers'], 'succession' => ['⚖️', 'Successions'], 'data' => ['🗂', 'Données installées']];
    foreach ($groups as &$gr) { $gr['icon'] = $labels[$gr['key']][0]; $gr['label'] = tc_t($labels[$gr['key']][1]); }
    unset($gr);
    $skip = array_values(array_map(static fn($l) => tc_t($l), array_keys($skipped))); // (noms traduits)
    return ['ok' => true, 'sentence' => tc_sentence($ast, $o, $chips), 'chips' => $chips, 'terms' => array_values(array_map(static fn($k) => ['rx' => tc_term_rx($terms[$k], $o)], array_keys($posRx))),
        'groups' => array_values($groups), 'skipped' => $skip, 'kiosk' => $kiosk, 'parts' => $o['parts'], 'ms' => (int) round((microtime(true) - $t0) * 1000)];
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
                    else { $lbl = $o['phon'] ? tc_t('son proche') : tc_t('autre nom'); }
                }
                $items[] = $mk(['k' => 'person', 'id' => $id, 't' => $name, 's' => $yrs, 'x' => $x, 'l' => $lbl, 'y' => $r['y_birth'] ? (int) $r['y_birth'] : null], $name, $occ . ' ' . $note . ' ' . $ev);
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
                $items[] = $mk(['k' => 'act', 'id' => (int) $r['id'], 't' => $title, 's' => trim((string) $r['date_text']), 'x' => tc_excerpt((string) $r['body'] !== '' ? (string) $r['body'] : $text, $rx), 'l' => tc_t('transcription'), 'y' => $r['y'] ? (int) $r['y'] : null], $title, $text);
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
                $items[] = $mk(['k' => 'media', 'id' => $id, 't' => $title, 's' => trim((string) $r['date_text']), 'x' => tc_excerpt($text, $rx), 'l' => implode(' · ', $bits), 'y' => $r['y'] ? (int) $r['y'] : null], $title, $text);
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
                $items[] = $mk(['k' => 'place', 'id' => (int) $r['id'], 't' => $title, 's' => $sub, 'x' => tc_excerpt((string) $r['description'], $rx), 'l' => tc_t('événements : {n}', ['n' => (int) $r['uses']]), 'y' => null,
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
        case 'succ_act':
            foreach ($rows as $r) {
                $title = trim((string) $r['title']) ?: tc_t('Acte sans titre');
                $items[] = $mk(['k' => 'succ_act', 'id' => (int) $r['id'], 't' => $title, 's' => trim((string) $r['date_text'] . ' ' . $r['place_text']), 'x' => tc_excerpt((string) $r['notes'], $rx), 'l' => tc_t('héritage'), 'y' => $r['y'] ? (int) $r['y'] : null], $title, (string) $r['notes']);
            }
            break;
        case 'succ_case':
            foreach ($rows as $r) {
                $title = trim((string) $r['title']) ?: tc_t('Dossier sans titre');
                $items[] = $mk(['k' => 'succ_case', 'id' => (int) $r['id'], 't' => $title, 's' => trim((string) $r['death_date_text']), 'x' => tc_excerpt((string) $r['situation'], $rx), 'l' => tc_t('dossier de succession'), 'y' => $r['y'] ? (int) $r['y'] : null], $title, (string) $r['situation']);
            }
            break;
    }
    return $items;
}

/** 📒 les Fiches : le texte de leurs blocs (lib/topic_sheets.php : topic_plain_text), vérifié ici */
function tc_sheets(PDO $pdo, ?array $ast, array $rx, array $posRx, array $o, array $active, bool $kiosk): ?array
{
    if (!function_exists('topic_plain_text') && is_file(__DIR__ . '/topic_sheets.php')) { require_once __DIR__ . '/topic_sheets.php'; }
    if (!function_exists('topic_plain_text')) { return null; }
    $where = ''; $args = [];
    foreach ($active as $a) {
        if ($a === 'when_added' || $a === 'when_modified') { $col = $a === 'when_added' ? 'created_at' : 'updated_at'; $where .= " AND $col >= ? AND $col < ?"; $args[] = sprintf('%04d-01-01', max(0, (int) ($o['when']['from'] ?? 0))); $args[] = sprintf('%04d-01-01', min(9999, (int) ($o['when']['to'] ?? 9998) + 1)); }
    }
    $s = $pdo->prepare("SELECT id, title, subtitle, icon, data_json, updated_at FROM topic_sheets WHERE 1{$where} ORDER BY updated_at DESC LIMIT 3000"); $s->execute($args);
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

/** 🗂 les Données installées (lib/listes_donnees.php) : le mot le plus long est cherché par la liste, le reste vérifié ici */
function tc_data(PDO $pdo, array $ast, array $rx, array $posRx, array $pos): ?array
{
    if (!is_file(__DIR__ . '/listes_donnees.php')) { return null; }
    require_once __DIR__ . '/listes_donnees.php';
    if (!function_exists('ld_sources') || !function_exists('ld_query')) { return null; }
    $words = array_map(static fn($t) => (string) $t['v'], $pos);
    usort($words, static fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));
    $long = $words[0] ?? '';
    if ($long === '') { return null; }
    $t0 = microtime(true); $items = []; $n = 0;
    foreach (ld_sources() as $src => $def) {
        if (microtime(true) - $t0 > 2.5) { break; }
        try {
            if (!($def['open'])()) { continue; }
            $r = ld_query($pdo, (string) $src, ['query' => json_encode(['q' => $long, 'limit' => 40])]);
            foreach ($r['rows'] ?? [] as $row) {
                if (!is_array($row)) { continue; }
                $vals = []; foreach ($row as $k => $v) { if (is_scalar($v) && $v !== '' && !in_array($k, ['lat', 'lon', 'id', 'code'], true)) { $vals[] = (string) $v; } }
                $text = implode(' · ', $vals);
                if (!tc_eval($ast, $text, $rx)) { continue; }
                $n++;
                if (count($items) < TC_FETCH) {
                    $tk = $def['text'][0] ?? null;
                    $title = $tk && isset($row[$tk]) && is_scalar($row[$tk]) && (string) $row[$tk] !== '' ? (string) $row[$tk] : ($vals[0] ?? '');
                    $items[] = ['k' => 'data', 'id' => count($items) + 1, 't' => $title, 's' => '', 'x' => tc_excerpt($text, $posRx), 'l' => '', 'src' => (string) $src, 'q' => $long,
                        'y' => isset($def['y1'], $row[$def['y1']]) && is_numeric($row[$def['y1']]) ? (int) $row[$def['y1']] : null, 'r' => tc_hits($title, $posRx) * 3 + tc_hits($text, $posRx)];
                }
            }
        } catch (Throwable $_) {}
    }
    return $items ? ['key' => 'data', 'n' => $n, 'more' => false, 'items' => $items] : null;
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
