<?php
declare(strict_types=1);

/*
 * 🧩 Champs des blocs, lot F (le pendant de assets/js/heritage-champs-plus-f.js ; registre : lib/champs_plus.php). Essais : tests/test-champs-plus-f.js
 *
 * Sortes nouvelles (« textes, médias, recherche, contexte ») :
 *   decision   72 🌳 arbre de décision            réglage tree (texte indenté) ; {path: [n…], note}
 *   filltext   76 🧾 texte à trous (+75 résumé)   réglages tpl, sum ; {fill: {trou: texte}} (les trous de la fiche se remplissent à l'affichage)
 *   photodate  78 👗 photo datée par la mode       {id (image), from, to, clues} ; la date de l'🔎 enquête photo relue (load)
 *   houseplan  81 🏠 plan de maison avec pièces    {rooms: [{n, fl, w, h, who, note}]}
 *   inherit    95 ⚖️ partage d'héritage            {what, rows: [{who, p, share « 1/3 »}]} ; le total = 1 vérifié (fractions exactes)
 *   coat      110 🛡 blason                        {id (blason de l'app), blazon, note} ; le blason relu (titre, blasonnement, devise, image)
 *   dnaseg    111 🧬 segments ADN                  {who, rows: [{chr, s, e, cm, snp}]}   🔒 jamais en consultation, jamais dans un groupe
 *   haplo     112 🧬 haplogroupe                   {line: y | mt, hg, test, who}           🔒 jamais en consultation, jamais dans un groupe
 *   tosee     116 🌍 sources à consulter           {done: [clés]} ; la liste vient de « Où chercher ? » (déjà cherchées : cochées toutes seules)
 *   progress  118 📶 avancement %                  rien à saisir (calculé : les champs remplis du bloc)
 *   dayctx    120-124 📆 ce jour-là                réglages cxMeteo, cxJour, cxLune, cxFete, cxPop ; {date, place: {text, lat, lon}}
 * Réglages de sortes qui existaient déjà (rien de neuf dans la palette) :
 *   annoimg + people (79 photo de groupe : chaque zone = une personne de l'app, montrée en vignette nommée ; 🔒 vivants cachés en consultation)
 *   beforeafter + cmp (80 comparer deux écritures ou signatures : ressemblances, différences, avis)
 *   table + grid (134 grille à cocher) + foot / rowTot (135 somme, moyenne… sans jamais exécuter de formule)
 *   auto + calc 'tree3' (82 mini-arbre sur 3 générations ; 83 mini-frise : existait déjà, calc 'places' / 'context')
 * Réglages communs de tout champ (cpf_common, appelé par champs_plus_common_d) :
 *   hist (88 historique des valeurs + retour arrière : data._hist), noPrint (89 masqué à l'impression), comment (90 commentaire : data._notes),
 *   aiFill (86 🤖 proposé par l'assistant IA de l'ordinateur, à valider), ocrFill (87 📷 lu dans une image, à vérifier) : data._chk.
 * API (api.php, cpf_*) : cpf_hist_restore (remettre une ancienne valeur, ↶ Annuler), cpf_ai_fill (l'IA locale, Ollama : rien ne part en ligne).
 */

require_once __DIR__ . '/champs_plus_medias.php'; // annoimg (79) : repris ici
require_once __DIR__ . '/champs_plus_textes.php'; // table (134, 135) : repris ici

function cpf_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function cpf_long(mixed $v, int $max): string { return function_exists('champs_plus_long') ? champs_plus_long($v, $max) : champs_plus_txt($v, $max); }
function cpf_int(mixed $v, int $min, int $max): ?int { $n = champs_plus_num($v); return $n === null ? null : max($min, min($max, (int) round($n))); }
function cpf_dec(mixed $v, float $max, int $d = 2): float|int|string { $n = champs_plus_num($v); if ($n === null || $n < 0) { return ''; } $n = round(min($max, $n), $d); return floor($n) === $n ? (int) $n : $n; }

/** une personne de l'app : ['id', 'name'] ; 🔒 en consultation, jamais un vivant ni une fiche confidentielle */
function cpf_person(PDO $pdo, int $pid): ?array
{
    if ($pid <= 0) { return null; }
    if (!function_exists('enqb_person')) { require_once __DIR__ . '/enquete_blocs.php'; }
    $q = enqb_person($pdo, $pid); if (!$q) { return null; }
    if (cpf_kiosk() && ($q['private'] || $q['living'])) { return ['id' => 0, 'name' => i18n_t($q['private'] ? 'Fiche confidentielle' : 'Personne vivante'), 'hid' => 1]; }
    $s = $pdo->prepare('SELECT first_name, last_name FROM persons WHERE id=?'); $s->execute([$pid]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: [];
    return ['id' => $pid, 'name' => trim(($r['first_name'] ?? '') . ' ' . ($r['last_name'] ?? ''))];
}

/* ═════════ réglages communs 86 · 87 · 88 · 89 · 90 (seulement quand ils servent) ═════════ */
function cpf_common(array $f): array
{
    $out = [];
    foreach (['hist', 'noPrint', 'comment', 'aiFill', 'ocrFill'] as $k) { if (!empty($f[$k])) { $out[$k] = true; } }
    return $out;
}

/** à l'enregistrement d'une ligne de bloc : commentaires (90), « à vérifier » (86, 87), historique (88) ; les valeurs d'avant viennent de la base */
function cpf_entry_keep(PDO $pdo, int $id, int $blockId, array $fields, array $in, array &$clean): void
{
    $old = [];
    if ($id) { $s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=? AND block_id=?'); $s->execute([$id, $blockId]); $old = json_decode((string) ($s->fetchColumn() ?: '{}'), true) ?: []; }
    $notes = []; $chk = []; $hist = is_array($old['_hist'] ?? null) ? $old['_hist'] : [];
    $inNotes = is_array($in['_notes'] ?? null) ? $in['_notes'] : []; $inChk = is_array($in['_chk'] ?? null) ? $in['_chk'] : [];
    $outHist = [];
    foreach ($fields as $f) {
        $k = (string) ($f['key'] ?? ''); if ($k === '') { continue; }
        if (!empty($f['comment'])) { $n = cpf_long($inNotes[$k] ?? '', 1000); if ($n !== '') { $notes[$k] = $n; } }
        if (!empty($f['aiFill']) || !empty($f['ocrFill'])) { $c = (string) ($inChk[$k] ?? ''); if (in_array($c, ['ai', 'ocr'], true) && !champs_plus_empty($clean[$k] ?? null)) { $chk[$k] = $c; } }
        if (!empty($f['hist'])) {
            $list = array_values(array_filter(is_array($hist[$k] ?? null) ? $hist[$k] : [], 'is_array'));
            $before = $old[$k] ?? null; $now = $clean[$k] ?? null;
            if ($id && !champs_plus_empty($before) && json_encode($before) !== json_encode($now)) { array_unshift($list, ['v' => $before, 'at' => gmdate('Y-m-d H:i:s')]); }
            if ($list) { $outHist[$k] = array_slice($list, 0, 20); }
        }
    }
    unset($clean['_notes'], $clean['_chk'], $clean['_hist']);
    if ($notes) { $clean['_notes'] = $notes; }
    if ($chk) { $clean['_chk'] = $chk; }
    if ($outHist) { $clean['_hist'] = $outHist; }
}

/** à l'affichage : 🔒 en consultation, ni l'historique ni les commentaires (ils peuvent nommer des vivants) */
function cpf_entry_load(array $fields, array &$e): void
{
    if (!cpf_kiosk() || !is_array($e['data'] ?? null)) { return; }
    unset($e['data']['_hist'], $e['data']['_notes'], $e['data']['_chk']);
}

/* ═════════ API : ↶ remettre une ancienne valeur (88) ; 🤖 l'assistant IA de l'ordinateur (86) ═════════ */
function cpf_api_post(PDO $pdo, string $action, array $d): array
{
    if (cpf_kiosk()) { throw new RuntimeException(i18n_t('Mode consultation : rien ne peut être modifié.')); }
    return match ($action) {
        'cpf_hist_restore' => cpf_hist_restore($pdo, $d),
        'cpf_ai_fill' => cpf_ai_fill($pdo, $d),
        default => throw new RuntimeException('Action inconnue.'),
    };
}

/** remet la valeur n° i de l'historique ; la valeur du moment passe en tête de l'historique (↶ Annuler = remettre la n° 0) */
function cpf_hist_restore(PDO $pdo, array $d): array
{
    $id = safe_int($d['entry_id'] ?? 0); $key = preg_replace('/[^a-z0-9_]/', '', strtolower((string) ($d['key'] ?? ''))) ?? ''; $i = safe_int($d['i'] ?? 0);
    $s = $pdo->prepare('SELECT e.data_json, e.person_id, e.block_id, b.fields_json, b.name FROM custom_block_entries e JOIN custom_block_defs b ON b.id=e.block_id WHERE e.id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); if (!$r) { throw new RuntimeException(i18n_t('Cette ligne de bloc n’existe plus.')); }
    $f = null; foreach (json_decode((string) $r['fields_json'], true) ?: [] as $x) { if (($x['key'] ?? '') === $key) { $f = $x; break; } }
    if (!$f || empty($f['hist'])) { throw new RuntimeException(i18n_t('Ce champ ne garde pas son historique.')); }
    $data = json_decode((string) $r['data_json'], true) ?: [];
    if (!empty($f['lockable']) && isset($data['_locks'][$key])) { throw new RuntimeException(i18n_t('« {name} » est verrouillé : déverrouille-le d’abord.', ['name' => $f['label'] ?? ''])); }
    $list = array_values(is_array($data['_hist'][$key] ?? null) ? $data['_hist'][$key] : []);
    if (!isset($list[$i]) || !is_array($list[$i])) { throw new RuntimeException(i18n_t('Cette ancienne valeur n’existe plus.')); }
    $back = $list[$i]['v'] ?? null; array_splice($list, $i, 1);
    if (!champs_plus_empty($data[$key] ?? null)) { array_unshift($list, ['v' => $data[$key], 'at' => gmdate('Y-m-d H:i:s')]); }
    $data[$key] = $back; $data['_hist'][$key] = array_slice($list, 0, 20);
    $pdo->prepare('UPDATE custom_block_entries SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode($data, JSON_UNESCAPED_UNICODE), $id]);
    if (function_exists('log_change')) { log_change($pdo, 'person', (int) $r['person_id'], 'update', 'Bloc « ' . $r['name'] . ' » : ancienne valeur remise'); }
    return ['ok' => true, 'person_id' => (int) $r['person_id']];
}

/** 🤖 une proposition pour un champ, par l'IA de CET ordinateur (Ollama) ; d'après la fiche seulement ; jamais enregistrée sans « Enregistrer » */
function cpf_ai_fill(PDO $pdo, array $d): array
{
    $pid = safe_int($d['person_id'] ?? 0);
    $label = champs_plus_txt($d['label'] ?? '', 80); $help = champs_plus_txt($d['help'] ?? '', 200);
    if ($label === '') { throw new RuntimeException(i18n_t('Rien à remplir.')); }
    if (!function_exists('aia_ollama')) { require_once __DIR__ . '/assistant_ia.php'; }
    $p = $pdo->prepare('SELECT first_name, last_name, gender, occupation FROM persons WHERE id=?'); $p->execute([$pid]); $person = $p->fetch(PDO::FETCH_ASSOC);
    if (!$person) { throw new RuntimeException(i18n_t('Personne introuvable.')); }
    $ev = $pdo->prepare('SELECT t.label, e.date_text, e.year, pl.name AS place, e.description FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id=? AND COALESCE(e.is_private,0)=0 ORDER BY e.year LIMIT 40');
    try { $ev->execute([$pid]); $events = $ev->fetchAll(PDO::FETCH_ASSOC); } catch (Throwable) { $events = []; }
    $lines = ['Personne : ' . trim($person['first_name'] . ' ' . $person['last_name']) . ($person['occupation'] ? ', ' . $person['occupation'] : '')];
    foreach ($events as $e) { $lines[] = '- ' . $e['label'] . ' : ' . trim(($e['date_text'] ?: (string) $e['year']) . ($e['place'] ? ' à ' . $e['place'] : '') . ($e['description'] ? ' (' . mb_substr((string) $e['description'], 0, 200) . ')' : '')); }
    $m = aia_pick_model('');
    $sys = "Tu aides à remplir un champ d'une fiche de généalogie. Réponds seulement par la valeur du champ, en " . I18N_FR_NAMES[i18n_lang()] . ", courte, sans phrase d'introduction. N'invente rien : si les informations ne suffisent pas, réponds exactement « ? ».";
    $user = "Champ : « {$label} »" . ($help !== '' ? " ({$help})" : '') . "\n\n" . implode("\n", $lines);
    [$msg, $err] = aia_ollama((string) ($m['tag'] ?? ''), [['role' => 'system', 'content' => $sys], ['role' => 'user', 'content' => $user]], null);
    if ($err !== '') { throw new RuntimeException($err); }
    $text = (string) preg_replace(['/[ \t]+/u', '/^[\s"«»]+|[\s"«»]+$/u'], [' ', ''], strip_tags((string) ($msg['content'] ?? ''))); // lettre par lettre : trim() coupait « Zoë » en deux
    if ($text === '' || $text === '?') { throw new RuntimeException(i18n_t('L’assistant ne sait pas : la fiche ne dit rien là-dessus.')); }
    return ['text' => mb_substr($text, 0, 2000)];
}

/* ═════════ 72 🌳 arbre de décision ═════════ */
/** le texte indenté → {q, ans: [{a, end, next}]} (même lecture que parseTree dans le navigateur) */
function cpf_tree(string $src): ?array
{
    $lines = [];
    foreach (preg_split('/\R/u', $src) ?: [] as $l) { $t = trim($l); if ($t === '') { continue; } preg_match('/^\s*/u', str_replace("\t", '  ', $l), $m); $lines[] = ['ind' => mb_strlen($m[0]), 't' => $t]; }
    if (!$lines) { return null; }
    $root = ['q' => preg_replace('/^[-–•*]\s*/u', '', $lines[0]['t']), 'ans' => []];
    $stack = [['ind' => -1, 'path' => []]];
    $at = static function &(array &$node, array $path) { $n = &$node; foreach ($path as $i) { $n = &$n['ans'][$i]['next']; } return $n; };
    foreach (array_slice($lines, 1) as $l) {
        if (!preg_match('/^[-–•*]\s*(.+?)\s*(?::|→|->)\s*(.*)$/u', $l['t'], $m) && !preg_match('/^[-–•*]\s*(.+)$/u', $l['t'], $m)) { continue; }
        while (count($stack) > 1 && end($stack)['ind'] >= $l['ind']) { array_pop($stack); }
        $path = end($stack)['path'];
        $parent = &$at($root, $path);
        $rest = trim($m[2] ?? '');
        $a = ['a' => trim($m[1]), 'end' => '', 'next' => null];
        if (preg_match('/\?\s*$/u', $rest)) { $a['next'] = ['q' => $rest, 'ans' => []]; }
        else { $a['end'] = $rest; }
        $parent['ans'][] = $a;
        if ($a['next']) { $stack[] = ['ind' => $l['ind'], 'path' => [...$path, count($parent['ans']) - 1]]; }
        unset($parent);
    }
    return $root;
}
/** le chemin suivi : [[question, réponse]…], la conclusion */
function cpf_tree_walk(?array $tree, array $path): array
{
    $steps = []; $end = ''; $n = $tree;
    foreach ($path as $i) {
        if (!$n || !isset($n['ans'][$i])) { break; }
        $a = $n['ans'][$i]; $steps[] = [$n['q'], $a['a']];
        if ($a['next']) { $n = $a['next']; } else { $end = $a['end']; $n = null; break; }
    }
    return ['steps' => $steps, 'end' => $end, 'open' => $n !== null];
}
champs_plus_register('decision', [
    'field' => static fn(array $f): array => ['tree' => cpf_long($f['tree'] ?? '', 4000)],
    'value' => static function (array $f, mixed $v): array {
        $path = []; $tree = cpf_tree((string) ($f['tree'] ?? '')); $n = $tree;
        foreach (array_slice(is_array($v) && is_array($v['path'] ?? null) ? array_values($v['path']) : [], 0, 30) as $i) {
            $i = (int) (is_scalar($i) ? $i : -1); if (!$n || !isset($n['ans'][$i])) { break; }
            $path[] = $i; $n = $n['ans'][$i]['next'];
        }
        $note = cpf_long(is_array($v) ? ($v['note'] ?? '') : '', 1000);
        return $path || $note !== '' ? ['path' => $path, 'note' => $note] : [];
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v)) { return ''; }
        $w = cpf_tree_walk(cpf_tree((string) ($f['tree'] ?? '')), is_array($v['path'] ?? null) ? $v['path'] : []);
        $t = implode(' → ', array_map(static fn($s) => $s[0] . ' ' . $s[1], $w['steps']));
        return trim($t . ($w['end'] !== '' ? ' ⇒ ' . $w['end'] : '') . (($v['note'] ?? '') !== '' ? ' (' . $v['note'] . ')' : ''));
    },
]);

/* ═════════ 76 🧾 texte à trous rempli depuis la fiche (+ 75 résumé des autres champs) ═════════ */
champs_plus_register('filltext', [
    'field' => static fn(array $f): array => ['tpl' => cpf_long($f['tpl'] ?? '', 3000), 'sum' => !empty($f['sum'])],
    'value' => static function (array $f, mixed $v): array {
        $fill = [];
        foreach (is_array($v) && is_array($v['fill'] ?? null) ? array_slice($v['fill'], 0, 40, true) : [] as $k => $x) {
            $k = champs_plus_txt($k, 40); $x = champs_plus_txt($x, 300);
            if ($k !== '' && $x !== '') { $fill[$k] = $x; }
        }
        return $fill ? ['fill' => $fill] : [];
    },
    'text' => static function (array $f, mixed $v): string {
        $fill = is_array($v) && is_array($v['fill'] ?? null) ? $v['fill'] : [];
        return trim((string) preg_replace_callback('/\{([^{}]{1,40})\}/u', static fn($m) => (string) ($fill[trim($m[1])] ?? '…'), (string) ($f['tpl'] ?? '')));
    },
]);

/* ═════════ 78 👗 photo datée par la mode (et par l'🔎 enquête photo) ═════════ */
/** la date retenue par l'enquête photo sur cette image (la plus récente) : ['text', 'from', 'to', 'certainty', 'inq'] */
function cpf_photo_inquiry(PDO $pdo, int $mediaId): ?array
{
    if ($mediaId <= 0) { return null; }
    try {
        $s = $pdo->prepare('SELECT q.id, q.conclusion_json, q.is_private FROM photo_inquiries q JOIN photo_inquiry_images i ON i.inquiry_id=q.id WHERE i.media_id=? ORDER BY q.updated_at DESC'); $s->execute([$mediaId]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if (cpf_kiosk() && (int) $r['is_private'] === 1) { continue; }
            $c = json_decode((string) $r['conclusion_json'], true); $dt = is_array($c['date'] ?? null) ? $c['date'] : [];
            if (($dt['text'] ?? '') === '' && empty($dt['from']) && empty($dt['to'])) { return ['inq' => (int) $r['id']]; }
            return ['inq' => (int) $r['id'], 'text' => champs_plus_txt($dt['text'] ?? '', 80), 'from' => isset($dt['from']) ? (int) $dt['from'] : null, 'to' => isset($dt['to']) ? (int) $dt['to'] : null, 'certainty' => champs_plus_txt($dt['certainty'] ?? '', 20)];
        }
    } catch (Throwable) { return null; } // pas encore d'enquête photo dans cette base
    return null;
}
champs_plus_register('photodate', [
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $o = is_array($v) ? $v : [];
        $m = champs_plus_media_ref($pdo, $o, ['image']) ?? [];
        $from = cpf_int($o['from'] ?? null, 1820, 2100); $to = cpf_int($o['to'] ?? null, 1820, 2100);
        if ($from !== null && $to !== null && $to < $from) { [$from, $to] = [$to, $from]; }
        $clues = cpf_long($o['clues'] ?? '', 1500);
        if (!$m && $from === null && $to === null && $clues === '') { return []; }
        return ($m ? ['id' => $m['id'], 'f' => $m['f'], 't' => $m['t'], 'mt' => $m['mt']] : []) + ['from' => $from, 'to' => $to, 'clues' => $clues];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): mixed {
        if (!is_array($v)) { return $v; }
        $id = (int) ($v['id'] ?? 0);
        if ($id > 0 && cpf_kiosk()) { if (!function_exists('ep_media_private')) { require_once __DIR__ . '/enquete_photo.php'; } if (!empty(ep_media_private($pdo, [$id])[$id])) { unset($v['id'], $v['f'], $v['t'], $v['mt']); return $v; } }
        $q = cpf_photo_inquiry($pdo, $id); if ($q) { $v['inq'] = $q; }
        return $v;
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v)) { return ''; }
        $y = ($v['from'] ?? null) && ($v['to'] ?? null) && $v['from'] !== $v['to'] ? $v['from'] . '–' . $v['to'] : (string) ($v['from'] ?? $v['to'] ?? '');
        return trim(implode(' — ', array_filter([(string) ($v['t'] ?? ''), $y !== '' ? 'vers ' . $y : '', (string) ($v['clues'] ?? '')])));
    },
]);

/* ═════════ 81 🏠 plan de maison avec pièces ═════════ */
champs_plus_register('houseplan', [
    'value' => static function (array $f, mixed $v): array {
        $rooms = [];
        foreach (array_slice(is_array($v) && is_array($v['rooms'] ?? null) ? array_values($v['rooms']) : [], 0, 40) as $r) {
            if (!is_array($r)) { continue; }
            $one = ['n' => champs_plus_txt($r['n'] ?? '', 60), 'fl' => champs_plus_txt($r['fl'] ?? '', 40), 'w' => cpf_dec($r['w'] ?? '', 100, 1), 'h' => cpf_dec($r['h'] ?? '', 100, 1), 'who' => champs_plus_txt($r['who'] ?? '', 120), 'note' => champs_plus_txt($r['note'] ?? '', 300)];
            if ($one['n'] === '' && $one['who'] === '' && $one['note'] === '') { continue; }
            $rooms[] = $one;
        }
        return $rooms ? ['rooms' => $rooms] : [];
    },
    'text' => static fn(array $f, mixed $v): string => implode(' ; ', array_map(static fn($r) => trim(($r['fl'] !== '' ? $r['fl'] . ' : ' : '') . $r['n'] . ($r['w'] !== '' && $r['h'] !== '' ? ' (' . $r['w'] . ' × ' . $r['h'] . ' m)' : '') . ($r['who'] !== '' ? ', ' . $r['who'] : '')), is_array($v) && is_array($v['rooms'] ?? null) ? $v['rooms'] : [])),
]);

/* ═════════ 95 ⚖️ partage d'héritage (fractions exactes, total = 1) ═════════ */
function cpf_gcd(int $a, int $b): int { $a = abs($a); $b = abs($b); while ($b) { [$a, $b] = [$b, $a % $b]; } return $a ?: 1; }
/** « 1/3 », « 25 % », « 0,25 » → [num, den] réduits (null : illisible) */
function cpf_frac(mixed $v): ?array
{
    $s = str_replace([' ', ' ', ','], ['', '', '.'], trim(is_scalar($v) ? (string) $v : ''));
    if (preg_match('/^(\d{1,6})\/(\d{1,6})$/', $s, $m) && (int) $m[2] > 0) { $n = (int) $m[1]; $d = (int) $m[2]; }
    elseif (preg_match('/^(\d{1,3}(?:\.\d{1,4})?)%$/', $s, $m)) { $d = 1000000; $n = (int) round((float) $m[1] * 10000); }
    elseif (preg_match('/^(0?\.\d{1,6}|1(?:\.0+)?)$/', $s)) { $d = 1000000; $n = (int) round((float) $s * 1000000); }
    else { return null; }
    if ($n > $d) { return null; }
    $g = cpf_gcd($n, $d); return [intdiv($n, $g), intdiv($d, $g)];
}
champs_plus_register('inherit', [
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $rows = [];
        foreach (array_slice(is_array($v) && is_array($v['rows'] ?? null) ? array_values($v['rows']) : [], 0, 40) as $r) {
            if (!is_array($r)) { continue; }
            $fr = cpf_frac($r['share'] ?? '');
            $p = (int) (champs_plus_num($r['p'] ?? 0) ?? 0);
            if ($p > 0) { $q = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $q->execute([$p]); if (!$q->fetchColumn()) { $p = 0; } }
            $one = ['who' => champs_plus_txt($r['who'] ?? '', 120), 'p' => max(0, $p), 'share' => $fr ? $fr[0] . '/' . $fr[1] : ''];
            if ($one['who'] === '' && !$one['p'] && $one['share'] === '') { continue; }
            $rows[] = $one;
        }
        $what = champs_plus_txt(is_array($v) ? ($v['what'] ?? '') : '', 160);
        return $rows || $what !== '' ? ['what' => $what, 'rows' => $rows] : [];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): mixed {
        if (!is_array($v) || !is_array($v['rows'] ?? null)) { return $v; }
        foreach ($v['rows'] as &$r) { if ((int) ($r['p'] ?? 0) > 0) { $pp = cpf_person($pdo, (int) $r['p']); $r['pn'] = $pp['name'] ?? ''; if (!$pp || !empty($pp['hid'])) { $r['p'] = 0; if ($pp) { $r['who'] = $pp['name']; } } } }
        unset($r);
        return $v;
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v)) { return ''; }
        $parts = array_map(static fn($r) => trim(($r['pn'] ?? '') ?: ($r['who'] ?? '')) . ($r['share'] !== '' ? ' : ' . $r['share'] : ''), is_array($v['rows'] ?? null) ? $v['rows'] : []);
        return trim(($v['what'] ?? '') . ($parts ? (($v['what'] ?? '') !== '' ? ' — ' : '') . implode(' ; ', $parts) : ''));
    },
]);

/* ═════════ 110 🛡 blason (les blasons de l'app : Listes → Blasons) ═════════ */
champs_plus_register('coat', [
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $id = (int) (champs_plus_num(is_array($v) ? ($v['id'] ?? 0) : 0) ?? 0);
        if ($id > 0) { try { $s = $pdo->prepare('SELECT 1 FROM coats_of_arms WHERE id=?'); $s->execute([$id]); if (!$s->fetchColumn()) { $id = 0; } } catch (Throwable) { $id = 0; } }
        $out = ['id' => max(0, $id), 'blazon' => cpf_long(is_array($v) ? ($v['blazon'] ?? '') : '', 1000), 'note' => champs_plus_txt(is_array($v) ? ($v['note'] ?? '') : '', 300)];
        return $out['id'] || $out['blazon'] !== '' || $out['note'] !== '' ? $out : [];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): mixed {
        if (!is_array($v) || (int) ($v['id'] ?? 0) <= 0) { return $v; }
        try {
            $s = $pdo->prepare('SELECT title, blazon, motto FROM coats_of_arms WHERE id=?'); $s->execute([(int) $v['id']]); $c = $s->fetch(PDO::FETCH_ASSOC);
            if (!$c) { $v['id'] = 0; return $v; }
            $v['c'] = ['title' => (string) $c['title'], 'blazon' => (string) ($c['blazon'] ?? ''), 'motto' => (string) ($c['motto'] ?? '')];
            $m = function_exists('heritage_media') ? (heritage_media($pdo, 'coat_of_arms', [(int) $v['id']])[(int) $v['id']] ?? []) : [];
            foreach ($m as $x) { if (($x['media_type'] ?? '') === 'image' && ($x['filename'] ?? '') !== '') { $v['c']['img'] = (string) $x['filename']; break; } }
        } catch (Throwable) { /* pas de blasons dans cette base */ }
        return $v;
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? trim(implode(' — ', array_filter([(string) ($v['c']['title'] ?? ''), (string) (($v['c']['blazon'] ?? '') ?: ($v['blazon'] ?? '')), (string) ($v['note'] ?? '')]))) : '',
]);

/* ═════════ 111 🧬 segments ADN · 112 haplogroupe — 🔒 jamais en consultation ═════════ */
const CPF_CHR = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', 'X'];
champs_plus_register('dnaseg', [
    'private' => true,
    'value' => static function (array $f, mixed $v): array {
        $rows = [];
        foreach (array_slice(is_array($v) && is_array($v['rows'] ?? null) ? array_values($v['rows']) : [], 0, 100) as $r) {
            if (!is_array($r)) { continue; }
            $chr = strtoupper(champs_plus_txt($r['chr'] ?? '', 3));
            if (!in_array($chr, CPF_CHR, true)) { continue; }
            $rows[] = ['chr' => $chr, 's' => cpf_dec($r['s'] ?? '', 300000000, 3), 'e' => cpf_dec($r['e'] ?? '', 300000000, 3), 'cm' => cpf_dec($r['cm'] ?? '', 400, 2), 'snp' => cpf_dec($r['snp'] ?? '', 1000000, 0)];
        }
        $who = champs_plus_txt(is_array($v) ? ($v['who'] ?? '') : '', 80);
        return $rows || $who !== '' ? ['who' => $who, 'rows' => $rows] : [];
    },
    'load' => static fn(array $f, mixed $v, PDO $pdo): mixed => cpf_kiosk() ? null : $v,
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? trim(implode(' ; ', array_map(static fn($r) => 'chr ' . $r['chr'] . ($r['cm'] !== '' ? ' : ' . $r['cm'] . ' cM' : ''), is_array($v['rows'] ?? null) ? $v['rows'] : [])) . (($v['who'] ?? '') !== '' ? ' (avec ' . $v['who'] . ')' : '')) : '',
]);
champs_plus_register('haplo', [
    'private' => true,
    'value' => static function (array $f, mixed $v): array {
        $o = is_array($v) ? $v : [];
        $hg = preg_replace('/[^A-Za-z0-9*~\-_.]/', '', champs_plus_txt($o['hg'] ?? '', 40)) ?? '';
        $out = ['line' => ($o['line'] ?? '') === 'mt' ? 'mt' : 'y', 'hg' => $hg, 'test' => champs_plus_txt($o['test'] ?? '', 80), 'who' => champs_plus_txt($o['who'] ?? '', 80)];
        return $hg !== '' ? $out : [];
    },
    'load' => static fn(array $f, mixed $v, PDO $pdo): mixed => cpf_kiosk() ? null : $v,
    'text' => static fn(array $f, mixed $v): string => is_array($v) && ($v['hg'] ?? '') !== '' ? ($v['line'] === 'mt' ? 'ADN mitochondrial' : 'ADN-Y') . ' : ' . $v['hg'] . (($v['who'] ?? '') !== '' ? ' (' . $v['who'] . ')' : '') : '',
]);

/* ═════════ 116 🌍 sources à consulter (Où chercher ?) ═════════ */
champs_plus_register('tosee', [
    'value' => static function (array $f, mixed $v): array {
        $done = [];
        foreach (array_slice(is_array($v) && is_array($v['done'] ?? null) ? array_values($v['done']) : [], 0, 100) as $k) { $k = is_scalar($k) ? (string) $k : ''; if (preg_match('/^[A-Za-z0-9_:.\-]{1,60}$/', $k)) { $done[] = $k; } }
        return $done ? ['done' => array_values(array_unique($done))] : [];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) && !empty($v['done']) ? i18n_fr_s(count($v['done']) . ' source(s) consultée(s)') : '',
]);

/* ═════════ 118 📶 avancement (calculé) · 120-124 📆 ce jour-là ═════════ */
champs_plus_register('progress', ['fillable' => false, 'field' => static fn(array $f): array => ['only' => array_values(array_slice(array_filter(array_map(static fn($k) => preg_replace('/[^a-z0-9_]/', '', strtolower(is_scalar($k) ? (string) $k : '')) ?? '', is_array($f['only'] ?? null) ? $f['only'] : [])), 0, 60))]]);
champs_plus_register('dayctx', [
    'field' => static fn(array $f): array => array_combine(['cxMeteo', 'cxJour', 'cxLune', 'cxFete', 'cxPop'], array_map(static fn($k) => !array_key_exists($k, $f) || !empty($f[$k]), ['cxMeteo', 'cxJour', 'cxLune', 'cxFete', 'cxPop'])),
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $o = is_array($v) ? $v : [];
        $date = champs_plus_txt($o['date'] ?? '', 60);
        $pl = is_array($o['place'] ?? null) ? $o['place'] : ['text' => $o['place'] ?? ''];
        $p = ['text' => champs_plus_txt($pl['text'] ?? '', 200), 'lat' => is_numeric($pl['lat'] ?? null) && abs((float) $pl['lat']) <= 90 ? (float) $pl['lat'] : null, 'lon' => is_numeric($pl['lon'] ?? null) && abs((float) $pl['lon']) <= 180 ? (float) $pl['lon'] : null];
        if ($p['text'] !== '' && $p['lat'] === null && function_exists('heritage_geocode')) { $g = heritage_geocode($pdo, $p['text']); if ($g) { $p['lat'] = $g['lat']; $p['lon'] = $g['lon']; } }
        return $date !== '' || $p['text'] !== '' ? ['date' => $date, 'place' => $p] : [];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? trim(($v['date'] ?? '') . (($v['place']['text'] ?? '') !== '' ? ', ' . $v['place']['text'] : ''), ', ') : '',
]);

/* ═════════ des sortes qui existaient déjà, avec un réglage en plus (79, 80, 134, 135) ═════════ */
function cpf_extend(): void
{
    $R = &$GLOBALS['LCNDA_CHAMPS_PLUS'];
    // 79 🏷 image annotée → photo de groupe : chaque zone peut nommer une personne de l'app (vignettes)
    if (isset($R['annoimg']) && empty($R['annoimg']['cpf'])) {
        $o = $R['annoimg'];
        $R['annoimg'] = ['cpf' => 1, 'fillable' => true,
            'field' => static fn(array $f): array => (isset($o['field']) ? ($o['field'])($f) : []) + (!empty($f['people']) ? ['people' => true] : []),
            'value' => static function (array $f, mixed $v, PDO $pdo) use ($o): array {
                $m = ($o['value'])($f, $v, $pdo);
                if (empty($f['people']) || !$m || empty($m['zones'])) { return $m; }
                $in = is_array($v) && is_array($v['zones'] ?? null) ? array_values($v['zones']) : [];
                $key = static fn($z) => implode(',', array_map(static fn($k) => round((float) (champs_plus_num($z[$k] ?? 0) ?? 0), 1), ['x', 'y', 'w', 'h']));
                $pids = []; foreach ($in as $z) { if (is_array($z) && (int) ($z['p'] ?? 0) > 0) { $pids[$key($z)] = (int) $z['p']; } }
                foreach ($m['zones'] as &$z) { $pid = $pids[$key($z)] ?? 0; if ($pid > 0) { $q = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $q->execute([$pid]); if ($q->fetchColumn()) { $z['p'] = $pid; } } }
                unset($z);
                return $m;
            },
            'load' => static function (array $f, mixed $v, PDO $pdo) use ($o): mixed {
                if (isset($o['load'])) { $v = ($o['load'])($f, $v, $pdo); }
                if (!is_array($v) || !is_array($v['zones'] ?? null)) { return $v; }
                foreach ($v['zones'] as &$z) {
                    if ((int) ($z['p'] ?? 0) <= 0) { continue; }
                    $pp = cpf_person($pdo, (int) $z['p']);
                    if (!$pp) { $z['p'] = 0; continue; }
                    if (!empty($pp['hid'])) { $z = ['x' => $z['x'], 'y' => $z['y'], 'w' => $z['w'], 'h' => $z['h'], 'n' => $pp['name'], 'p' => 0, 'hid' => 1]; continue; } // 🔒 ni son nom, ni son visage
                    $z['pn'] = $pp['name'];
                }
                unset($z);
                return $v;
            },
            'text' => $o['text'] ?? null];
        if ($R['annoimg']['text'] === null) { unset($R['annoimg']['text']); }
    }
    // 80 ◧ avant / après → comparer deux écritures ou signatures
    if (isset($R['beforeafter']) && empty($R['beforeafter']['cpf'])) {
        $o = $R['beforeafter'];
        $R['beforeafter'] = ['cpf' => 1, 'fillable' => true,
            'field' => static fn(array $f): array => (isset($o['field']) ? ($o['field'])($f) : []) + (!empty($f['cmp']) ? ['cmp' => true] : []),
            'value' => static function (array $f, mixed $v, PDO $pdo) use ($o): mixed {
                $m = ($o['value'])($f, $v, $pdo);
                if (empty($f['cmp'])) { return $m; }
                $lines = static fn($x) => array_values(array_filter(array_map(static fn($l) => champs_plus_txt($l, 200), array_slice(is_array($x) ? $x : explode("\n", is_scalar($x) ? (string) $x : ''), 0, 30)), static fn($l) => $l !== ''));
                $c = ['same' => $lines(is_array($v) ? ($v['same'] ?? []) : []), 'diff' => $lines(is_array($v) ? ($v['diff'] ?? []) : []), 'verdict' => in_array(is_array($v) ? ($v['verdict'] ?? '') : '', ['yes', 'likely', 'unsure', 'unlikely', 'no'], true) ? $v['verdict'] : ''];
                if (!$m && !$c['same'] && !$c['diff'] && $c['verdict'] === '') { return $m; }
                return (is_array($m) ? $m : []) + $c;
            },
            'load' => $o['load'] ?? null,
            'text' => static function (array $f, mixed $v) use ($o): string {
                $t = isset($o['text']) ? (string) ($o['text'])($f, $v) : '';
                if (empty($f['cmp']) || !is_array($v)) { return $t; }
                $verdicts = ['yes' => 'même main', 'likely' => 'sans doute la même main', 'unsure' => 'je ne sais pas', 'unlikely' => 'sans doute pas la même main', 'no' => 'pas la même main'];
                return trim(implode(' — ', array_filter([$t, ($v['verdict'] ?? '') !== '' ? 'avis : ' . $verdicts[$v['verdict']] : '', !empty($v['same']) ? 'ressemblances : ' . implode(', ', $v['same']) : '', !empty($v['diff']) ? 'différences : ' . implode(', ', $v['diff']) : ''])));
            }];
        if ($R['beforeafter']['load'] === null) { unset($R['beforeafter']['load']); }
    }
    // 134 ▦ grille à cocher · 135 ligne du bas (somme, moyenne…) et total de chaque ligne : des réglages du Tableau
    if (isset($R['table']) && empty($R['table']['cpf'])) {
        $o = $R['table'];
        $R['table'] = ['cpf' => 1, 'fillable' => true, 'value' => $o['value'], 'text' => $o['text'] ?? null,
            'field' => static fn(array $f): array => (isset($o['field']) ? ($o['field'])($f) : []) + array_filter(['grid' => !empty($f['grid']),
                'foot' => in_array($f['foot'] ?? '', ['sum', 'avg', 'minmax', 'count'], true) ? $f['foot'] : '', 'rowTot' => !empty($f['rowTot'])])];
        if ($R['table']['text'] === null) { unset($R['table']['text']); }
    }
}
cpf_extend();
