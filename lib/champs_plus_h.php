<?php
declare(strict_types=1);

/*
 * 🧩 Champs des blocs, lot H (champs-plus-5) — le pendant de assets/js/heritage-champs-plus-h.js. Sans doublon : presque tout reprend ce
 * qui existait déjà.
 *   auto       calc en plus (CUSTOM_AUTO_CALCS de lib/heritage_more.php), calculés dans la page avec les lectures qui existaient déjà :
 *              communic (🏛 communicabilité de ses actes et publication en ligne : GET ad_person, lib/archives_dispo.php), implexe (GET implexe,
 *              implexe_data de lib/research.php), consang (coefficient de Wright : GET diagram_lot_a&what=implexe + LCNDA_DIAGPLUS.inbreeding),
 *              prenom (GET prenoms_transmis&person=, lib/prenoms_france.php), photoages (ses photos de la fiche, l'âge sous chacune) ;
 *              réglage phon (« variantes du nom » + codes phonétiques : la phonétique de 🔎 Tout chercher + Soundex français)
 *   mediapick  réglage rv (🔄 recto / verso retournable) : la valeur garde aussi « back » (un 2e média image de l'app, relu dans la base)
 *   sourceref  réglage cite (❝ citation rédigée selon un modèle : fr, ee, chicago, forum — lib/citation_styles.php — ou « own », le modèle de
 *              citation de la source, lib/sources_gestion.php) : le texte est rédigé à chaque affichage (load), donc toujours à jour
 * Une seule sorte neuve : tune (🎵 air ou chanson notée, notation ABC simplifiée écrite à la main ; rendu et écoute dans la page).
 * Les tout faits (mention marginale, reconnaissance, tutelle, inscription maritime, carrière) sont des groupes : rien ici.
 * Essais : tests/test-champs-plus-h.js
 */

require_once __DIR__ . '/champs_plus_liens.php';  // sourceref (repris plus bas) ; require_once : chargés une seule fois
require_once __DIR__ . '/champs_plus_medias.php'; // mediapick

const CPH_CITE = ['fr', 'ee', 'chicago', 'forum', 'own'];

/* ═════════ réglages ═════════ */
champs_plus_settings('auto', static fn(array $f): array => ($f['calc'] ?? '') === 'namevars' && !empty($f['phon']) ? ['phon' => true] : []);
champs_plus_settings('mediapick', static fn(array $f): array => !empty($f['rv']) && empty($f['slides']) ? ['rv' => true] : []);
champs_plus_settings('sourceref', static fn(array $f): array => in_array($f['cite'] ?? '', CPH_CITE, true) ? ['cite' => $f['cite']] : []);

/* ═════════ 12 🔄 Un média de l'app : recto / verso ═════════ */
if (isset($GLOBALS['LCNDA_CHAMPS_PLUS']['mediapick']) && empty($GLOBALS['LCNDA_CHAMPS_PLUS']['mediapick']['cph'])) {
    $o = $GLOBALS['LCNDA_CHAMPS_PLUS']['mediapick'];
    $GLOBALS['LCNDA_CHAMPS_PLUS']['mediapick'] = ['cph' => 1,
        'value' => static function (array $f, mixed $v, PDO $pdo) use ($o): mixed {
            $m = ($o['value'])($f, $v, $pdo);
            if (empty($f['rv']) || !is_array($m) || !$m || !is_array($v)) { return $m; }
            $b = champs_plus_media_ref($pdo, $v['back'] ?? null, ['image']);
            return $b ? $m + ['back' => $b] : $m;
        },
        'text' => static function (array $f, mixed $v) use ($o): string {
            $t = (string) ($o['text'])($f, $v);
            $b = is_array($v) && is_array($v['back'] ?? null) ? (string) (($v['back']['t'] ?? '') !== '' ? $v['back']['t'] : ($v['back']['f'] ?? '')) : '';
            return $b !== '' ? trim($t . ' (verso : ' . $b . ')') : $t;
        },
    ] + $o;
    unset($o);
}

/* ═════════ 13 ❝ Une source de la base : la citation rédigée selon un modèle ═════════ */
/** la citation d'une source, dans un style (ou le modèle de citation de la source ; à défaut Evidence Explained) ; '' si rien */
function cph_cite(PDO $pdo, int $id, string $page, string $style): string
{
    if ($id <= 0 || !in_array($style, CPH_CITE, true)) { return ''; }
    try {
        $s = $pdo->prepare('SELECT * FROM sources WHERE id=?'); $s->execute([$id]); $src = $s->fetch(PDO::FETCH_ASSOC);
        if (!$src) { return ''; }
        if ($style === 'own') {
            if (!function_exists('srcm_ee')) { require_once __DIR__ . '/sources_gestion.php'; }
            $m = $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='source_models'")->fetchColumn() ? $pdo->prepare('SELECT model, fields_json FROM source_models WHERE source_id=?') : null;
            $mr = null; if ($m) { $m->execute([$id]); $mr = $m->fetch(PDO::FETCH_ASSOC) ?: null; }
            if ($mr && (string) $mr['model'] !== '' && function_exists('srcm_ee')) {
                $svc = !empty($src['archive_service_id']) && function_exists('archive_service_row') ? archive_service_row($pdo, (int) $src['archive_service_id']) : null;
                $fields = json_decode((string) $mr['fields_json'], true) ?: [];
                $ee = srcm_ee((string) $mr['model'], $fields + srcm_auto_fields($src, $svc));
                $t = trim((string) ($ee['first'] ?? ''));
                if ($t !== '') { return mb_substr($t . ($page !== '' && !str_contains($t, $page) ? ' (' . $page . ')' : ''), 0, 1200); }
            }
            $style = 'ee';
        }
        if (!function_exists('cite_item')) { return ''; }
        $it = cite_item($pdo, $src, null, $page !== '' ? ['extra' => $page] : []);
        return mb_substr(trim((string) ($it['styles'][$style]['note'] ?? '')), 0, 1200);
    } catch (Throwable $e) { error_log('[champs_plus_h] cite : ' . $e->getMessage()); return ''; }
}
if (isset($GLOBALS['LCNDA_CHAMPS_PLUS']['sourceref']) && empty($GLOBALS['LCNDA_CHAMPS_PLUS']['sourceref']['cph'])) {
    $o = $GLOBALS['LCNDA_CHAMPS_PLUS']['sourceref'];
    $GLOBALS['LCNDA_CHAMPS_PLUS']['sourceref'] = ['cph' => 1,
        'load' => static function (array $f, mixed $v, PDO $pdo) use ($o): ?array {
            $r = ($o['load'])($f, $v, $pdo);
            $style = (string) ($f['cite'] ?? '');
            if (!is_array($r) || (int) ($r['id'] ?? 0) <= 0 || !in_array($style, CPH_CITE, true)) { return $r; }
            $c = cph_cite($pdo, (int) $r['id'], (string) ($r['page'] ?? ''), $style);
            return $c !== '' ? $r + ['cite' => $c] : $r;
        },
        'text' => static fn(array $f, mixed $v): string => is_array($v) && ($v['cite'] ?? '') !== '' ? (string) $v['cite'] : (string) ($o['text'])($f, $v),
    ] + $o;
    unset($o);
}

/* ═════════ 6 🎵 Air ou chanson notée (notation ABC simplifiée) ═════════ */
/** le texte ABC gardé : lignes sans caractères de contrôle, 4000 caractères au plus, 120 lignes */
function cph_abc(mixed $v): string
{
    $s = is_array($v) ? ($v['abc'] ?? '') : $v;
    if (!is_scalar($s)) { return ''; }
    $lines = preg_split('/\r\n|\r|\n/', (string) $s) ?: [];
    $out = [];
    foreach (array_slice($lines, 0, 120) as $l) { $out[] = rtrim(preg_replace('/[\x00-\x08\x0B-\x1F\x7F]+/u', ' ', $l) ?? ''); }
    return mb_substr(trim(implode("\n", $out)), 0, 4000);
}
/** le titre (T:) ou « Air noté » */
function cph_abc_title(string $abc): string
{
    return preg_match('/^T:\s*(.+)$/mu', $abc, $m) ? champs_plus_txt($m[1], 120) : 'Air noté';
}
champs_plus_register('tune', [
    'value' => static function (array $f, mixed $v): ?array { $a = cph_abc($v); return $a !== '' && preg_match('/[A-Ga-gz]/', preg_replace('/^[A-Za-z]:.*$/m', '', $a) ?? '') ? ['abc' => $a] : null; },
    'text' => static fn(array $f, mixed $v): string => is_array($v) && ($v['abc'] ?? '') !== '' ? cph_abc_title((string) $v['abc']) . ' (notation ABC) : ' . preg_replace('/\s*\n\s*/', ' / ', (string) $v['abc']) : '',
]);
