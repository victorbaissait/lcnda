<?php
declare(strict_types=1);

/*
 * 🧩 Sortes de champs, lot C (25 à 35) : réglages et valeurs nettoyés côté serveur (le pendant de assets/js/heritage-champs-plus-c.js ;
 * registre : lib/champs_plus.php). Les médias passent tous par la table media (champs_plus_media_ref, lib/champs_plus_medias.php).
 *   Sortes nouvelles : 25 translation (texte d'origine + traduction, deux langues) · 26 transcript (lignes numérotées ; lettres ajoutées
 *   entre [crochets]) · 28 oldword (mot ancien + son sens, souvent tiré du glossaire de l'app) · 29 hypotheses (hypothèses, où elles en
 *   sont, indices pour / contre) · 30 qrcode (vers la fiche, une adresse http(s) ou un texte) · 31 beforeafter (deux images de l'app)
 *   Réglages de sortes qui existaient déjà (cpc_extend_media) : 32 voice + tx (témoignage oral : transcription minutée ; 🔒 témoin vivant :
 *   rien en consultation) · 33 file + atpage (un PDF ouvert à une page) · 35 mediapick + slides (diaporama dans l'ordre, avec légendes).
 *   27 (citation) et 34 (objet de famille) : pas de sorte, ce sont des assemblages de champs existants (futurs « 📦 tout fait »).
 * 🔒 Consultation (kiosque, invités) : un média relié à une personne vivante ou à une fiche confidentielle n'est pas montré
 * (ep_media_private), ni le témoignage d'un témoin vivant.
 */

function cpc_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** un texte long (garde les retours à la ligne) */
function cpc_long(mixed $v, int $max): string
{
    if (function_exists('champs_plus_long')) { return champs_plus_long($v, $max); }
    if (!is_scalar($v)) { return ''; }
    $s = str_replace(["\r\n", "\r"], "\n", (string) $v);
    return mb_substr(trim(preg_replace('/[\x00-\x08\x0B-\x1F\x7F]+/u', ' ', $s) ?? ''), 0, $max);
}

/** une adresse web http(s) seulement (sinon '') */
function cpc_http(mixed $v, int $max = 600): string
{
    $u = champs_plus_txt($v, $max);
    return preg_match('#^https?://[^\s<>"\'`]+$#i', $u) ? $u : '';
}

function cpc_lang(mixed $v, string $dflt): string
{
    $s = strtolower(champs_plus_txt($v, 10));
    return preg_match('/^[a-z]{2,3}$/', $s) ? $s : $dflt;
}

/** un média de l'app d'une sorte permise : ['id', 'f', 't', 'mt'] ou null */
function cpc_media(PDO $pdo, mixed $v, array $types): ?array
{
    if (!function_exists('champs_plus_media_ref')) { require_once __DIR__ . '/champs_plus_medias.php'; }
    return champs_plus_media_ref($pdo, $v, $types);
}

/** 🔒 en consultation : les médias reliés à une personne vivante ou confidentielle [id => true] */
function cpc_private_media(PDO $pdo, array $ids): array
{
    $ids = array_values(array_filter(array_map('intval', $ids)));
    if (!$ids || !cpc_kiosk()) { return []; }
    if (!function_exists('ep_media_private')) { require_once __DIR__ . '/enquete_photo.php'; }
    return ep_media_private($pdo, $ids);
}

/** un média gardé, sans celui qu'on ne montre pas en consultation */
function cpc_media_load(PDO $pdo, mixed $m): ?array
{
    if (!is_array($m) || (int) ($m['id'] ?? 0) <= 0) { return null; }
    return empty(cpc_private_media($pdo, [(int) $m['id']])[(int) $m['id']]) ? $m : null;
}

/** des lignes (texte avec retours ou liste) */
function cpc_lines(mixed $v, int $maxLines, int $maxLen): array
{
    $list = is_array($v) ? array_values($v) : explode("\n", str_replace(["\r\n", "\r"], "\n", is_scalar($v) ? (string) $v : ''));
    $out = [];
    foreach (array_slice($list, 0, $maxLines) as $l) { $out[] = rtrim(mb_substr(preg_replace('/[\x00-\x08\x0A-\x1F\x7F]+/u', ' ', is_scalar($l) ? (string) $l : '') ?? '', 0, $maxLen)); }
    while ($out && trim(end($out)) === '') { array_pop($out); }
    while ($out && trim($out[0]) === '') { array_shift($out); }
    return $out;
}

/** « [0:12] » */
function cpc_mmss(int $s): string
{
    return $s >= 3600 ? sprintf('%d:%02d:%02d', intdiv($s, 3600), intdiv($s % 3600, 60), $s % 60) : sprintf('%d:%02d', intdiv($s, 60), $s % 60);
}

const CPC_CERT = ['tocheck', 'proved', 'probable', 'possible', 'refuted'];
const CPC_CERT_FR = ['tocheck' => 'à vérifier', 'proved' => 'prouvé', 'probable' => 'probable', 'possible' => 'possible', 'refuted' => 'réfuté'];

/* ═════════ 25 🌐 Traduction côte à côte ═════════ */
champs_plus_register('translation', [
    // (lsrc / ltr : « from » est déjà un réglage commun des champs, lib/heritage_more.php)
    'field' => static fn(array $f): array => ['lsrc' => cpc_lang($f['lsrc'] ?? '', 'la'), 'ltr' => cpc_lang($f['ltr'] ?? '', 'fr')],
    'value' => static function (array $f, mixed $v): array {
        $v = is_array($v) ? $v : [];
        $src = cpc_long($v['src'] ?? '', 20000); $tr = cpc_long($v['tr'] ?? '', 20000);
        if ($src === '' && $tr === '') { return []; }
        return ['src' => $src, 'tr' => $tr, 'from' => cpc_lang($v['from'] ?? '', cpc_lang($f['lsrc'] ?? '', 'la')), 'to' => cpc_lang($v['to'] ?? '', cpc_lang($f['ltr'] ?? '', 'fr'))];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? trim(($v['src'] ?? '') . (($v['tr'] ?? '') !== '' ? ' → ' . $v['tr'] : '')) : '',
]);

/* ═════════ 26 📃 Transcription ligne à ligne ═════════ */
champs_plus_register('transcript', [
    'field' => static fn(array $f): array => ['abbr' => !array_key_exists('abbr', $f) || !empty($f['abbr'])],
    'value' => static function (array $f, mixed $v): array {
        $v = is_array($v) && !array_is_list($v) ? $v : ['lines' => $v];
        $lines = cpc_lines($v['lines'] ?? '', 2000, 1000);
        if (!$lines) { return []; }
        return ['lines' => $lines, 'start' => max(1, min(99999, (int) (champs_plus_num($v['start'] ?? 1) ?? 1)))];
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v) || empty($v['lines'])) { return ''; }
        $n = (int) ($v['start'] ?? 1); $out = [];
        foreach ($v['lines'] as $l) { $out[] = ($n++) . '. ' . str_replace(['[', ']'], '', (string) $l); }
        return implode("\n", $out);
    },
]);

/* ═════════ 28 📖 Mot ancien expliqué ═════════ */
champs_plus_register('oldword', [
    'value' => static function (array $f, mixed $v): array {
        $v = is_array($v) ? $v : ['w' => $v];
        $w = champs_plus_txt($v['w'] ?? '', 80); $m = cpc_long($v['m'] ?? '', 1000);
        if ($w === '' && $m === '') { return []; }
        return ['w' => $w, 'm' => $m, 'from' => in_array($v['from'] ?? '', ['app', 'mine'], true) ? $v['from'] : '', 'ex' => cpc_long($v['ex'] ?? '', 500)];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? trim(($v['w'] ?? '') . (($v['m'] ?? '') !== '' ? ' : ' . $v['m'] : '')) : '',
]);

/* ═════════ 29 ⚖️ Hypothèses pour / contre ═════════ */
champs_plus_register('hypotheses', [
    'value' => static function (array $f, mixed $v): array {
        $out = [];
        foreach (is_array($v) ? array_slice(array_values($v), 0, 40) : [] as $h) {
            if (!is_array($h)) { continue; }
            $one = ['h' => champs_plus_txt($h['h'] ?? '', 200), 'cert' => in_array($h['cert'] ?? '', CPC_CERT, true) ? $h['cert'] : 'tocheck',
                'pro' => array_values(array_filter(array_map(static fn($x) => champs_plus_txt($x, 300), array_slice(is_array($h['pro'] ?? null) ? array_values($h['pro']) : [], 0, 50)), static fn($x) => $x !== '')),
                'con' => array_values(array_filter(array_map(static fn($x) => champs_plus_txt($x, 300), array_slice(is_array($h['con'] ?? null) ? array_values($h['con']) : [], 0, 50)), static fn($x) => $x !== ''))];
            if ($one['h'] === '' && !$one['pro'] && !$one['con']) { continue; }
            $out[] = $one; if (count($out) >= 30) { break; }
        }
        return $out;
    },
    'text' => static fn(array $f, mixed $v): string => implode(' ; ', array_map(static fn($h) => '🧪 ' . ($h['h'] ?? '') . ' (' . (CPC_CERT_FR[$h['cert'] ?? ''] ?? 'à vérifier') . ')'
        . (!empty($h['pro']) ? ' — pour : ' . implode(', ', $h['pro']) : '') . (!empty($h['con']) ? ' — contre : ' . implode(', ', $h['con']) : ''), is_array($v) ? array_filter($v, 'is_array') : [])),
]);

/* ═════════ 30 ▦ Code QR imprimable (dessiné dans la page : heritage-qr.js, jamais un service en ligne) ═════════ */
champs_plus_register('qrcode', [
    'field' => static fn(array $f): array => ['base' => cpc_http($f['base'] ?? '', 300)],
    'value' => static function (array $f, mixed $v): array {
        $v = is_array($v) ? $v : [];
        $mode = in_array($v['mode'] ?? '', ['fiche', 'url', 'text'], true) ? $v['mode'] : 'fiche';
        $out = ['mode' => $mode, 'cap' => champs_plus_txt($v['cap'] ?? '', 120)];
        if ($mode === 'url') { $out['url'] = cpc_http($v['url'] ?? ''); if ($out['url'] === '') { return []; } }
        if ($mode === 'text') { $out['text'] = cpc_long($v['text'] ?? '', 200); if ($out['text'] === '') { return []; } }
        return $out;
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) && !empty($v['mode']) ? (($v['cap'] ?? '') !== '' ? (string) $v['cap'] : (string) ($v['url'] ?? $v['text'] ?? 'Code QR vers la fiche')) : '',
]);

/* ═════════ 31 ◧ Avant / après avec curseur ═════════ */
champs_plus_register('beforeafter', [
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $v = is_array($v) ? $v : [];
        $a = cpc_media($pdo, $v['a'] ?? 0, ['image']); $b = cpc_media($pdo, $v['b'] ?? 0, ['image']);
        if (!$a && !$b) { return []; }
        return ['a' => $a ?? [], 'b' => $b ?? [], 'la' => champs_plus_txt($v['la'] ?? '', 60), 'lb' => champs_plus_txt($v['lb'] ?? '', 60)];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): mixed {
        if (!is_array($v) || !cpc_kiosk()) { return $v; }
        $v['a'] = cpc_media_load($pdo, $v['a'] ?? null) ?? []; $v['b'] = cpc_media_load($pdo, $v['b'] ?? null) ?? [];
        return $v['a'] || $v['b'] ? $v : [];
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v)) { return ''; }
        $p = [];
        if (!empty($v['a']['id'])) { $p[] = 'Avant' . (($v['la'] ?? '') !== '' ? ' (' . $v['la'] . ')' : '') . ' : ' . ($v['a']['t'] ?: $v['a']['f']); }
        if (!empty($v['b']['id'])) { $p[] = 'Après' . (($v['lb'] ?? '') !== '' ? ' (' . $v['lb'] . ')' : '') . ' : ' . ($v['b']['t'] ?: $v['b']['f']); }
        return implode(' ; ', $p);
    },
]);

/* ═════════ 32, 33, 35 : des réglages des sortes « Médias » qui existaient déjà (lib/champs_plus_medias.php), pas de sorte en plus ═════════
 * voice + tx : la transcription minutée (témoignage oral) · file + atpage : un PDF ouvert à une page · mediapick + slides : un diaporama
 * dans l'ordre, chacun avec sa légende. Appelé à la fin de lib/champs_plus_medias.php (chargé après ce fichier). */
function cpc_extend_media(): void
{
    $R = &$GLOBALS['LCNDA_CHAMPS_PLUS'];
    if (isset($R['voice']) && empty($R['voice']['cpc'])) {
        $o = $R['voice'];
        $R['voice'] = ['cpc' => 1,
            'field' => static fn(array $f): array => (isset($o['field']) ? ($o['field'])($f) : []) + ['tx' => !empty($f['tx'])],
            'value' => static function (array $f, mixed $v, PDO $pdo) use ($o): array {
                $m = ($o['value'])($f, $v, $pdo);
                if (empty($f['tx'])) { return $m; }
                $lines = [];
                foreach (is_array($v) && is_array($v['lines'] ?? null) ? array_slice(array_values($v['lines']), 0, 1500) : [] as $l) {
                    if (!is_array($l)) { continue; }
                    $t = champs_plus_txt($l['t'] ?? '', 1000); if ($t === '') { continue; }
                    $lines[] = ['s' => max(0, min(36000, (int) (champs_plus_num($l['s'] ?? 0) ?? 0))), 't' => $t];
                    if (count($lines) >= 1000) { break; }
                }
                if (!$m && !$lines) { return []; }
                return $m + ['lines' => $lines, 'living' => is_array($v) && !empty($v['living'])];
            },
            // 🔒 consultation : le témoignage d'un témoin vivant n'arrive même pas dans la page ; le son d'une fiche vivante / confidentielle non plus
            'load' => static function (array $f, mixed $v, PDO $pdo): mixed {
                if (!is_array($v) || !cpc_kiosk()) { return $v; }
                if (!empty($v['living'])) { return ['hid' => 1]; }
                if ((int) ($v['id'] ?? 0) > 0 && !cpc_media_load($pdo, $v)) { return empty($v['lines']) ? [] : ['lines' => $v['lines']]; }
                return $v;
            },
            'text' => static function (array $f, mixed $v) use ($o): string {
                if (!is_array($v) || !empty($v['hid'])) { return ''; }
                $head = !empty($v['id']) ? (string) ($o['text'])($f, $v) : '';
                $l = implode(' ; ', array_map(static fn($x) => '[' . cpc_mmss((int) ($x['s'] ?? 0)) . '] ' . ($x['t'] ?? ''), is_array($v['lines'] ?? null) ? $v['lines'] : []));
                return implode(' : ', array_filter([$head, $l], static fn($x) => $x !== ''));
            },
        ] + $o;
    }
    if (isset($R['file']) && empty($R['file']['cpc'])) {
        $o = $R['file'];
        $R['file'] = ['cpc' => 1,
            'field' => static fn(array $f): array => (isset($o['field']) ? ($o['field'])($f) : []) + ['atpage' => !empty($f['atpage'])],
            'value' => static function (array $f, mixed $v, PDO $pdo) use ($o): array {
                $m = ($o['value'])($f, $v, $pdo);
                if (empty($f['atpage']) || !$m || !in_array($m['mt'] ?? '', ['pdf', 'document'], true)) { return $m; }
                $of = max(0, min(9999, (int) (champs_plus_num($v['of'] ?? 0) ?? 0)));
                $page = max(1, min(9999, (int) (champs_plus_num($v['page'] ?? 1) ?? 1)));
                return $m + ['page' => $of ? min($page, $of) : $page, 'of' => $of, 'note' => cpc_long($v['note'] ?? '', 1000)];
            },
            'text' => static function (array $f, mixed $v) use ($o): string {
                $t = (string) ($o['text'])($f, $v);
                if ($t === '' || !is_array($v) || empty($v['page'])) { return $t; }
                return $t . ', page ' . (int) $v['page'] . (!empty($v['of']) ? ' sur ' . (int) $v['of'] : '') . (($v['note'] ?? '') !== '' ? ' : ' . $v['note'] : '');
            },
        ] + $o;
    }
    if (isset($R['mediapick']) && empty($R['mediapick']['cpc'])) {
        $o = $R['mediapick'];
        $R['mediapick'] = ['cpc' => 1,
            'field' => static fn(array $f): array => (isset($o['field']) ? ($o['field'])($f) : []) + ['slides' => !empty($f['slides'])],
            'value' => static function (array $f, mixed $v, PDO $pdo) use ($o): array {
                if (empty($f['slides'])) { return ($o['value'])($f, $v, $pdo); }
                $items = [];
                foreach (is_array($v) && is_array($v['items'] ?? null) ? array_slice(array_values($v['items']), 0, 150) : [] as $it) {
                    $m = ($o['value'])($f, $it, $pdo); if (!$m) { continue; } // la même règle que le champ seul (« Quels médias proposer »)
                    $items[] = $m + ['cap' => champs_plus_txt(is_array($it) ? ($it['cap'] ?? '') : '', 300)];
                    if (count($items) >= 100) { break; }
                }
                return $items ? ['items' => $items] : [];
            },
            // 🔒 consultation : les médias reliés à une personne vivante ou confidentielle sont retirés du diaporama
            'load' => static function (array $f, mixed $v, PDO $pdo) use ($o): mixed {
                if (is_array($v) && isset($v['items']) && is_array($v['items'])) {
                    $hid = cpc_private_media($pdo, array_column($v['items'], 'id'));
                    $v['items'] = array_values(array_filter($v['items'], static fn($it) => empty($hid[(int) ($it['id'] ?? 0)])));
                    return $v['items'] ? $v : [];
                }
                if (is_array($v) && (int) ($v['id'] ?? 0) > 0 && cpc_kiosk()) { return cpc_media_load($pdo, $v) ?? []; }
                return isset($o['load']) ? ($o['load'])($f, $v, $pdo) : $v;
            },
            'text' => static fn(array $f, mixed $v): string => is_array($v) && isset($v['items']) && is_array($v['items'])
                ? implode(' ; ', array_map(static fn($it, $i) => ($i + 1) . '. ' . (($it['t'] ?? '') !== '' ? $it['t'] : ($it['f'] ?? '')) . (($it['cap'] ?? '') !== '' ? ' — ' . $it['cap'] : ''), $v['items'], array_keys($v['items'])))
                : (string) ($o['text'])($f, $v),
        ] + $o;
    }
}
