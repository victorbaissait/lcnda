<?php
declare(strict_types=1);

/*
 * 🧩 Sortes de champs « 📝 Textes et mise en forme » (27 à 33) : réglages et valeurs nettoyés côté serveur
 * (le pendant de assets/js/heritage-champs-textes.js ; registre : lib/champs_plus.php).
 *   27 richtext (HTML assaini : gras, italique, souligné, barré, listes, liens http(s)/mailto — rien d'autre, jamais de script)
 *   28 tasks · 29 table · 30 actextract (un média image de l'app + le cadre choisi + la transcription) · 31 section · 32 helptext
 *   33 privnote : la note privée. Gardée dans la base, mais retirée des données de la fiche (custom_blocks_for_person → private_notes,
 *      seulement pour le propriétaire : jamais en consultation / invité) ; aucun texte pour l'impression, l'export, la recherche.
 */

/** un texte long (garde les retours à la ligne, retire les autres caractères de contrôle) */
function champs_plus_long(mixed $v, int $max = 20000): string
{
    if (!is_scalar($v)) { return ''; }
    $s = str_replace(["\r\n", "\r"], "\n", (string) $v);
    return mb_substr(trim(preg_replace('/[\x00-\x08\x0B-\x1F\x7F]+/u', ' ', $s) ?? ''), 0, $max);
}

function champs_plus_esc(string $s): string
{
    return str_replace(['&', '<', '>', '"', "'"], ['&amp;', '&lt;', '&gt;', '&quot;', '&#39;'], $s);
}

/** 27 : le texte mis en forme, assaini (le même calcul que richClean dans heritage-champs-textes.js) */
function champs_plus_rich_clean(mixed $html): string
{
    if (!is_scalar($html)) { return ''; }
    $html = mb_substr(str_replace("\0", '', (string) $html), 0, 60000);
    if (trim($html) === '') { return ''; }
    if (!class_exists('DOMDocument')) { return nl2br(champs_plus_esc(trim(strip_tags($html))), false); }
    $doc = new DOMDocument();
    $prev = libxml_use_internal_errors(true);
    $ok = $doc->loadHTML('<?xml encoding="UTF-8"?><html><body><div id="cp-rich">' . $html . '</div></body></html>', LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    libxml_clear_errors(); libxml_use_internal_errors($prev);
    if (!$ok) { return ''; }
    $root = $doc->getElementById('cp-rich');
    if (!$root) { return ''; }
    $out = champs_plus_rich_kids($root, 0);
    $out = preg_replace('#(<p></p>)+#', '', $out) ?? '';
    return trim(champs_plus_rich_text($out)) === '' ? '' : mb_substr($out, 0, 40000);
}

function champs_plus_rich_kids(DOMNode $n, int $depth): string
{
    $s = '';
    foreach ($n->childNodes as $c) { $s .= champs_plus_rich_node($c, $depth + 1); }
    return $s;
}

function champs_plus_rich_node(DOMNode $n, int $depth): string
{
    if ($depth > 40) { return ''; }
    if ($n instanceof DOMText) { return str_replace(['&', '<', '>'], ['&amp;', '&lt;', '&gt;'], $n->data); }
    if (!$n instanceof DOMElement) { return ''; }
    $tag = strtolower($n->tagName);
    if (in_array($tag, ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'textarea', 'select', 'button', 'form', 'input', 'title', 'head', 'meta', 'link', 'frame', 'frameset', 'applet', 'img', 'video', 'audio', 'canvas'], true)) { return ''; }
    if ($tag === 'br') { return '<br>'; }
    $kids = champs_plus_rich_kids($n, $depth);
    if (in_array($tag, ['b', 'strong'], true)) { return "<b>$kids</b>"; }
    if (in_array($tag, ['i', 'em'], true)) { return "<i>$kids</i>"; }
    if (in_array($tag, ['u', 's', 'ul', 'ol', 'li'], true)) { return "<$tag>$kids</$tag>"; }
    if (in_array($tag, ['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'], true)) { return "<p>$kids</p>"; }
    if ($tag === 'a') {
        $href = trim(preg_replace('/[\x00-\x20\x7F]+/', '', $n->getAttribute('href')) ?? '');
        if (preg_match('#^(https?://[^\s"\'<>]+|mailto:[^\s"\'<>:]+@[^\s"\'<>]+)$#i', $href) && mb_strlen($href) <= 2000) {
            return '<a href="' . champs_plus_esc($href) . '" target="_blank" rel="noopener noreferrer">' . $kids . '</a>';
        }
        return $kids;
    }
    return $kids; // toute autre balise : son texte seulement
}

/** le texte simple d'un texte mis en forme (listes : « • », retours à la ligne) */
function champs_plus_rich_text(string $html): string
{
    $s = preg_replace('#<li>#i', "\n• ", $html) ?? '';
    $s = preg_replace('#<br>|</p>|</li>|<ul>|<ol>|</ul>|</ol>#i', "\n", $s) ?? '';
    $s = html_entity_decode(strip_tags($s), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    return trim(preg_replace("/\n{2,}/", "\n", preg_replace('/[ \t]+\n/', "\n", $s) ?? '') ?? '');
}

$cp_pct = static fn(mixed $v): float => round(max(0.0, min(100.0, champs_plus_num($v) ?? 0.0)), 3);

champs_plus_register('richtext', [
    'value' => static fn(array $f, mixed $v): string => champs_plus_rich_clean($v),
    'text' => static fn(array $f, mixed $v): string => is_string($v) ? champs_plus_rich_text(champs_plus_rich_clean($v)) : '',
]);
champs_plus_register('tasks', [
    'value' => static function (array $f, mixed $v): array {
        $out = [];
        foreach (is_array($v) ? array_slice($v, 0, 300) : [] as $t) {
            $txt = champs_plus_txt(is_array($t) ? ($t['t'] ?? '') : $t, 300);
            if ($txt === '') { continue; }
            $out[] = ['t' => $txt, 'done' => is_array($t) && !empty($t['done'])];
            if (count($out) >= 200) { break; }
        }
        return $out;
    },
    'text' => static fn(array $f, mixed $v): string => implode(' ; ', array_map(static fn($t) => (!empty($t['done']) ? '☑ ' : '☐ ') . ($t['t'] ?? ''), is_array($v) ? array_filter($v, 'is_array') : [])),
]);
champs_plus_register('table', [
    'field' => static fn(array $f): array => ['rows' => max(1, min(50, (int) (champs_plus_num($f['rows'] ?? 3) ?? 3)))],
    'value' => static function (array $f, mixed $v): array {
        $v = is_array($v) ? $v : [];
        $cols = array_map(static fn($c) => champs_plus_txt($c, 80), array_slice(is_array($v['cols'] ?? null) ? array_values($v['cols']) : [], 0, 30));
        $n = max(1, count($cols));
        $rows = [];
        foreach (array_slice(is_array($v['rows'] ?? null) ? array_values($v['rows']) : [], 0, 200) as $r) {
            $cells = array_map(static fn($c) => champs_plus_txt($c, 500), array_slice(is_array($r) ? array_values($r) : [], 0, $n));
            $cells = array_pad($cells, $n, '');
            if (implode('', $cells) === '') { continue; }
            $rows[] = $cells;
        }
        if (!$rows) { return []; }
        return ['cols' => array_pad($cols, $n, ''), 'rows' => $rows];
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v) || empty($v['rows'])) { return ''; }
        $lines = [];
        if (implode('', $v['cols'] ?? []) !== '') { $lines[] = implode(' | ', $v['cols']); }
        foreach ($v['rows'] as $r) { $lines[] = implode(' | ', is_array($r) ? $r : []); }
        return implode(' ; ', $lines);
    },
]);
champs_plus_register('actextract', [
    'value' => static function (array $f, mixed $v, PDO $pdo) use ($cp_pct): array {
        $v = is_array($v) ? $v : [];
        $m = function_exists('champs_plus_media_ref') ? champs_plus_media_ref($pdo, $v['id'] ?? 0, ['image']) : null;
        $text = champs_plus_long($v['text'] ?? '', 20000);
        if (!$m && $text === '') { return []; }
        $c = is_array($v['crop'] ?? null) ? $v['crop'] : [];
        $crop = ['x' => $cp_pct($c['x'] ?? 0), 'y' => $cp_pct($c['y'] ?? 0), 'w' => $cp_pct($c['w'] ?? 100), 'h' => $cp_pct($c['h'] ?? 100)];
        if ($crop['w'] < 1 || $crop['h'] < 1) { $crop = ['x' => 0.0, 'y' => 0.0, 'w' => 100.0, 'h' => 100.0]; }
        $crop['w'] = min($crop['w'], 100 - $crop['x']); $crop['h'] = min($crop['h'], 100 - $crop['y']);
        $r = champs_plus_num($v['r'] ?? 1) ?? 1.0;
        return ($m ?? ['id' => 0, 'f' => '', 't' => '', 'mt' => '']) + ['crop' => $crop, 'r' => round(max(0.05, min(20.0, $r)), 4), 'text' => $text];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? trim(($v['text'] ?? '') . (!empty($v['t']) ? ' (extrait de « ' . $v['t'] . ' »)' : '')) : '',
]);
champs_plus_register('section', [
    'fillable' => false,
    'field' => static fn(array $f): array => ['style' => ($f['style'] ?? '') === 'line' ? 'line' : 'title'],
]);
champs_plus_register('helptext', [
    'fillable' => false,
    'field' => static fn(array $f): array => ['text' => champs_plus_long($f['text'] ?? '', 1000), 'onFiche' => !empty($f['onFiche'])],
]);
champs_plus_register('privnote', [
    'value' => static function (array $f, mixed $v): array { $t = champs_plus_long(is_array($v) ? ($v['text'] ?? '') : $v, 20000); return $t === '' ? [] : ['text' => $t]; },
    'text' => static fn(array $f, mixed $v): string => '', // 🔒 jamais imprimée, exportée ni cherchée
    'private' => true,
]);
unset($cp_pct);

/** 🔒 les clés des notes privées d'un bloc */
function champs_plus_private_keys(array $fields): array
{
    $out = [];
    foreach ($fields as $f) { if (is_array($f) && !empty(champs_plus_def((string) ($f['type'] ?? ''))['private'])) { $out[] = (string) ($f['key'] ?? ''); } }
    return array_values(array_filter($out, static fn($k) => $k !== ''));
}

/**
 * 🔒 une ligne de bloc lue pour la fiche : les notes privées quittent « data » (que lisent l'impression, les exports, les trésors, les recueils,
 * les enquêtes, la recherche…) ; elles vont dans « private_notes », seulement pour le propriétaire (jamais en consultation ni pour un invité).
 */
function champs_plus_private_split(array $fields, array &$entry, ?bool $keep = null): void
{
    $keys = champs_plus_private_keys($fields);
    if (!$keys || !is_array($entry['data'] ?? null)) { return; }
    $keep ??= !(function_exists('kiosk_state') && kiosk_state()['on']);
    $priv = [];
    foreach ($keys as $k) { if (array_key_exists($k, $entry['data'])) { if ($keep) { $priv[$k] = $entry['data'][$k]; } unset($entry['data'][$k]); } }
    if ($priv) { $entry['private_notes'] = $priv; }
}

/** 🔒 une ligne enregistrée sans sa note privée (un autre outil qui ne la connaît pas) : l'ancienne note est gardée */
function champs_plus_private_keep(PDO $pdo, int $entryId, array $fields, array $in, array &$clean): void
{
    if ($entryId <= 0) { return; }
    $keys = array_filter(champs_plus_private_keys($fields), static fn($k) => !array_key_exists($k, $in));
    if (!$keys) { return; }
    $s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$entryId]);
    $old = json_decode((string) $s->fetchColumn(), true);
    foreach ($keys as $k) { if (is_array($old) && isset($old[$k])) { $clean[$k] = $old[$k]; } }
}
