<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * LCNDA — 📊 Huit diagrammes de plus (assets/js/heritage-diagram-nouveaux2.js) : les données prises dans l'arbre.
 * GET api.php?action=diagram_nouveaux2&what=…  (lecture seule, tout est borné ; les textes sont échappés dans le navigateur)
 *  - impasses : 🧱 où l'arbre s'arrête — par génération, les parents manquants (places Sosa vides) et la raison notée dans
 *               l'app : branche fermée (closed_branches, « ascendance ») ou mur « 🧱 Je bloque ici » (brick_walls) ;
 *  - srcgen   : 🗂️ types de sources par génération — état civil, registres paroissiaux, notaires, recensements, militaire,
 *               autres (le titre ou la série de la source, sinon la sorte d'acte et son année) ;
 *  - progress : 📈 ta progression — personnes, sources, actes (événements) et médias ajoutés chaque mois (created_at ;
 *               les sources n'en ont pas : la date vient du journal des changements, change_log) ;
 *  - dna      : 🧬 correspondances ADN d'un test (cM, côté) et leurs « correspondances en commun » en liens ;
 *  - life     : 🪪 infographie d'une vie — chiffres clés, lieux (avec coordonnées), événements, famille proche, sources.
 * Confidentialité : une fiche confidentielle n'est jamais nommée ; en mode consultation 🔒 (et pour un appareil invité du
 * réseau local, qui est en consultation) ou avec share=1, un vivant devient « Personne vivante » ; une correspondance ADN
 * n'est nommée que si on le demande (names=1), jamais en consultation.
 */

require_once __DIR__ . '/diagram_chiffres.php'; // dchf_date, dchf_age
require_once __DIR__ . '/diagram_genea.php';    // dgn_links, dgn_root, dgn_sosa, dgn_name
require_once __DIR__ . '/diagram_more.php';     // dmo_lives, dmo_iso
require_once __DIR__ . '/dates_feter.php';      // df_hidden_people

const DN2_WHAT = ['impasses', 'srcgen', 'progress', 'dna', 'life'];
const DN2_SRC_TYPES = ['ec', 'par', 'not', 'cens', 'mil', 'aut'];

function dn2_kiosk(): bool { return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null); } // 🔒 consultation ou invité du réseau

/** [id => 'living'|'private', faut-il cacher les vivants ?] */
function dn2_privacy(PDO $pdo, bool $share): array
{
    static $hidden = null;
    $hidden ??= df_hidden_people($pdo);
    return [$hidden, $share || dn2_kiosk()];
}

/** les numéros de fiche qu'on peut montrer dans une liste (ni confidentielle, ni vivant caché) */
function dn2_ids(array $ids, array $priv, int $max = 400): string
{
    [$hidden, $mask] = $priv; $out = [];
    foreach ($ids as $id) {
        $h = $hidden[$id] ?? '';
        if ($h === 'private' || ($h === 'living' && $mask)) { continue; }
        $out[$id] = true; if (count($out) >= $max) { break; }
    }
    return implode(',', array_keys($out));
}

/** le nom montré d'une personne de la famille proche, et son numéro de fiche (0 = pas de lien) */
function dn2_who(int $id, array $lives, array $priv): array
{
    [$hidden, $mask] = $priv; $h = $hidden[$id] ?? '';
    if ($h === 'private') { return ['Fiche confidentielle', 0]; }
    if ($h === 'living' && $mask) { return ['Personne vivante', 0]; }
    return [$lives[$id]['name'] ?? 'Sans nom', $id];
}

function dn2_has_table(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    return (bool) $s->fetchColumn();
}

/* ═════════ 8 🧱 Tes impasses ═════════ */
/** id → ['all' => raison] ou ['f' => raison] (enfant naturel : seulement le père) — ce que l'app a noté */
function dn2_wall_reasons(PDO $pdo): array
{
    $out = [];
    if (dn2_has_table($pdo, 'closed_branches')) {
        $labels = defined('BRANCH_REASONS') ? BRANCH_REASONS : [];
        foreach ($pdo->query("SELECT person_id, partner_id, reason FROM closed_branches WHERE direction='ascendance' ORDER BY id") as $r) {
            $code = (string) $r['reason'];
            $label = ($labels[$code] ?? '') !== '' ? $labels[$code] : 'Branche fermée (raison non précisée)';
            foreach ([(int) $r['person_id'], (int) ($r['partner_id'] ?? 0)] as $p) {
                if ($p <= 0 || isset($out[$p])) { continue; }
                $out[$p] = $code === 'unknown_father' ? ['f' => $label] : ['all' => $label];
            }
        }
    }
    if (dn2_has_table($pdo, 'brick_walls')) {
        foreach ($pdo->query("SELECT person_id, status FROM brick_walls WHERE status IN ('open','progress','abandoned')") as $r) {
            $p = (int) $r['person_id']; if (isset($out[$p])) { continue; }
            $out[$p] = ['all' => $r['status'] === 'abandoned' ? 'Mur : recherche abandonnée' : 'Mur : je bloque ici'];
        }
    }
    return $out;
}

/** côté père (p) ou côté mère (m) : seulement les numéros Sosa de cette moitié de l'ascendance (la personne de départ gardée) */
function dn2_side(array $sosa, string $side): array
{
    if ($side !== 'p' && $side !== 'm') { return $sosa; }
    $top = $side === 'p' ? 2 : 3;
    return array_filter($sosa, static function ($s) use ($top) { $s = (int) $s; $g = strlen(decbin($s)); return $g === 1 || ($s >> ($g - 2)) === $top; }, ARRAY_FILTER_USE_KEY);
}

function dn2_impasses(PDO $pdo, int $root, int $gens, bool $share, string $side = ''): array
{
    $root = dgn_root($pdo, $root); $gens = max(2, min(50, $gens));
    if (!$root) { return ['rows' => [], 'gens' => [], 'root_name' => '']; }
    $L = dgn_links($pdo); $sosa = dn2_side(dgn_sosa($pdo, $root, $gens, 40000), $side); $lives = dmo_lives($pdo);
    $why = dn2_wall_reasons($pdo); $priv = dn2_privacy($pdo, $share);
    $keep = function_exists('dgo_restrict') ? dgo_restrict($pdo, null) : null; // le groupe et les critères communs (dg_*)
    $cells = []; $found = [];
    foreach ($sosa as $s => $id) {
        $g = strlen(decbin((int) $s)); $found[$g] = ($found[$g] ?? 0) + 1;
        if ($g >= $gens) { continue; }
        if ($keep !== null && !isset($keep[(int) $id])) { continue; } // « ＋ Ajouter un critère » : seulement les impasses des ancêtres qui répondent
        foreach ([0, 1] as $k) {
            if ($g === 1 && $side !== '' && $k !== ($side === 'p' ? 0 : 1)) { continue; } // l'autre moitié n'est pas demandée
            if (!empty($L['parents'][$id][$k])) { continue; }
            $w = $why[$id] ?? [];
            $reason = $w['all'] ?? ($k === 0 ? ($w['f'] ?? '') : '');
            if ($reason === '') { $reason = 'Raison non notée'; }
            $key = ($g + 1) . "\x1f" . $reason;
            $cells[$key] ??= ['gen' => $g + 1, 'reason' => $reason, 'n' => 0, 'ids' => []];
            $cells[$key]['n']++; $cells[$key]['ids'][] = (int) $id;
        }
    }
    $rows = array_values($cells);
    usort($rows, static fn($a, $b) => ($a['gen'] <=> $b['gen']) ?: (($a['reason'] === 'Raison non notée') <=> ($b['reason'] === 'Raison non notée')) ?: strcmp($a['reason'], $b['reason']));
    $rows = array_map(static fn($r) => ['gen' => $r['gen'], 'reason' => $r['reason'], 'n' => $r['n'], 'ids' => dn2_ids(array_unique($r['ids']), $priv)], $rows);
    $out = [];
    for ($g = 2; $g <= $gens; $g++) { if (!empty($found[$g - 1])) { $out[] = ['gen' => $g, 'possible' => $g === 2 && $side !== '' ? 1 : 2 * $found[$g - 1], 'found' => $found[$g] ?? 0]; } }
    return ['rows' => $rows, 'gens' => $out, 'root_name' => dn2_who($root, $lives, $priv)[0]];
}

/* ═════════ 9 🗂️ Types de sources par génération ═════════ */
function dn2_fold(string $s): string
{
    $s = mb_strtolower($s);
    $t = function_exists('transliterator_transliterate') ? transliterator_transliterate('Any-Latin; Latin-ASCII', $s) : false;
    if (!is_string($t)) { $t = strtr($s, ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'à' => 'a', 'â' => 'a', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ö' => 'o', 'û' => 'u', 'ù' => 'u', 'ü' => 'u', 'ç' => 'c', 'œ' => 'oe']); }
    return ' ' . preg_replace('/[^a-z0-9]+/', ' ', $t) . ' ';
}

/**
 * La sorte d'une source : d'abord ce que disent son titre et sa série (« Registre matricule », « BMS », « État civil »…),
 * sinon la sorte d'acte qu'elle prouve et son année (avant 1793 : registres paroissiaux ; après : état civil).
 */
function dn2_src_type(string $title, string $tag, ?int $year): string
{
    $t = dn2_fold($title);
    if (preg_match('/ (recensement|recensements|census|denombrement|liste nominative)/', $t)) { return 'cens'; }
    if (preg_match('/ (matricule|matricules|militaire|militaires|armee|regiment|conscription|conscrit|recrutement|poilu|poilus|memoire des hommes|mort pour la france|service historique de la defense)/', $t)) { return 'mil'; }
    if (preg_match('/ (notaire|notaires|notarie|notariee|notaries|notariees|minute|minutes|testament|inventaire apres deces|contrat de mariage|tabellion|insinuation|insinuations|succession|successions|partage)/', $t)) { return 'not'; }
    if (preg_match('/ (paroisse|paroissial|paroissiaux|paroissiale|bms|bapteme|baptemes|sepulture|sepultures|registre catholique|cure|eglise|protestant|protestants|temple)/', $t)) { return 'par'; }
    if (preg_match('/ (etat civil|ec|tables decennales|table decennale|mairie|acte de naissance|acte de mariage|acte de deces|naissances|mariages|deces)/', $t)) { return 'ec'; }
    if ($tag === 'CENS') { return 'cens'; }
    if (in_array($tag, ['WILL', 'PROB', 'DEED', 'LATR'], true)) { return 'not'; }
    if (in_array($tag, ['MISE', 'MIIN', 'MIDE', 'MIAW', '_MILT', '_MILI', 'MILI'], true)) { return 'mil'; }
    if (in_array($tag, ['CHR', 'BAPM', 'BURI', 'MRRE', 'CONF', 'FCOM'], true)) { return 'par'; }
    if (in_array($tag, ['BIRT', 'DEAT', 'MARR', 'MRCI', 'DIV', 'MARB', 'MARC'], true)) { return $year !== null && $year < 1793 ? 'par' : 'ec'; }
    return 'aut';
}

/** personne → sorte → nombre de pièces (sources reliées, recensements relevés, actes de notaire, fiches militaires) */
function dn2_person_sources(PDO $pdo): array
{
    $by = [];
    $add = static function (int $p, string $k) use (&$by): void { if ($p > 0) { $by[$p][$k] = ($by[$p][$k] ?? 0) + 1; } };
    $q = $pdo->query("SELECT sl.entity_type AS et, sl.entity_id AS eid, COALESCE(s.title,'') || ' ' || COALESCE(s.archive_series,'') AS title,
            e.person_id AS ep, e.family_id AS ef, e.year AS ey, e.sort_date AS esd, t.gedcom_tag AS tag
        FROM source_links sl LEFT JOIN sources s ON s.id=sl.source_record_id
        LEFT JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id LEFT JOIN event_types t ON t.id=e.event_type_id");
    $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    foreach ($q as $r) {
        $d = dchf_date($r['esd'], $r['ey']); $k = dn2_src_type((string) $r['title'], (string) ($r['tag'] ?? ''), $d ? $d[0] : null);
        if ($r['et'] === 'person') { $add((int) $r['eid'], $k); }
        elseif ($r['et'] === 'family') { foreach ($fam[(int) $r['eid']] ?? [] as $p) { $add($p, $k); } }
        elseif ($r['et'] === 'event') { if ($r['ep']) { $add((int) $r['ep'], $k); } elseif ($r['ef']) { foreach ($fam[(int) $r['ef']] ?? [] as $p) { $add($p, $k); } } }
    }
    if (dn2_has_table($pdo, 'census_members')) { foreach ($pdo->query('SELECT person_id FROM census_members WHERE person_id IS NOT NULL') as $r) { $add((int) $r['person_id'], 'cens'); } }
    if (dn2_has_table($pdo, 'succession_people')) { foreach ($pdo->query('SELECT DISTINCT person_id, act_id FROM succession_people WHERE person_id IS NOT NULL') as $r) { $add((int) $r['person_id'], 'not'); } }
    if (dn2_has_table($pdo, 'poilu_events')) { foreach ($pdo->query('SELECT person_id FROM poilu_events') as $r) { $add((int) $r['person_id'], 'mil'); } }
    return $by;
}

function dn2_srcgen(PDO $pdo, int $root, int $gens, bool $share, string $side = ''): array
{
    $root = dgn_root($pdo, $root); $gens = max(2, min(50, $gens));
    if (!$root) { return ['rows' => [], 'root_name' => '']; }
    $by = dn2_person_sources($pdo); $priv = dn2_privacy($pdo, $share); $lives = dmo_lives($pdo);
    $rows = [];
    $keep = function_exists('dgo_restrict') ? dgo_restrict($pdo, null) : null; // le groupe et les critères communs (dg_*)
    foreach (dn2_side(dgn_sosa($pdo, $root, $gens, 20000), $side) as $s => $id) {
        if ($keep !== null && !isset($keep[(int) $id])) { continue; }
        $g = strlen(decbin((int) $s));
        $rows[$g] ??= ['gen' => $g, 'found' => 0] + array_fill_keys(DN2_SRC_TYPES, 0) + ['ids' => array_fill_keys(DN2_SRC_TYPES, [])];
        $rows[$g]['found']++;
        foreach (DN2_SRC_TYPES as $k) { if (!empty($by[$id][$k])) { $rows[$g][$k]++; $rows[$g]['ids'][$k][] = (int) $id; } }
    }
    ksort($rows); $out = [];
    foreach ($rows as $r) {
        $o = ['gen' => $r['gen'], 'found' => $r['found']];
        foreach (DN2_SRC_TYPES as $k) { $o[$k] = $r[$k]; $o['i_' . $k] = dn2_ids(array_unique($r['ids'][$k]), $priv); }
        $out[] = $o;
    }
    return ['rows' => $out, 'root_name' => dn2_who($root, $lives, $priv)[0]];
}

/* ═════════ 10 📈 Ta progression ═════════ */
function dn2_progress(PDO $pdo, int $months): array
{
    $months = max(6, min(600, $months));
    $bucket = []; $undated = ['persons' => 0, 'events' => 0, 'media' => 0, 'sources' => 0];
    $count = static function (string $sql, string $k) use ($pdo, &$bucket, &$undated): void {
        foreach ($pdo->query($sql) as $r) {
            $m = (string) ($r['m'] ?? '');
            if (!preg_match('/^(1[89]\d\d|2\d\d\d)-(0[1-9]|1[0-2])$/', $m)) { $undated[$k] += (int) $r['n']; continue; }
            $bucket[$m][$k] = ($bucket[$m][$k] ?? 0) + (int) $r['n'];
        }
    };
    $count("SELECT substr(created_at,1,7) AS m, COUNT(*) AS n FROM persons WHERE COALESCE(kind,'')<>'animal' GROUP BY m", 'persons');
    $count('SELECT substr(created_at,1,7) AS m, COUNT(*) AS n FROM events GROUP BY m', 'events');
    $count('SELECT substr(created_at,1,7) AS m, COUNT(*) AS n FROM media GROUP BY m', 'media');
    // les sources n'ont pas de date d'ajout : celle du journal des changements (« Ajout de la source… ») ; les autres sont comptées à part
    $logged = [];
    foreach ($pdo->query("SELECT entity_id, MIN(created_at) AS d FROM change_log WHERE entity_type='source' AND action='create' AND entity_id IS NOT NULL GROUP BY entity_id") as $r) { $logged[(int) $r['entity_id']] = (string) $r['d']; }
    foreach ($pdo->query('SELECT id FROM sources') as $r) {
        $d = $logged[(int) $r['id']] ?? '';
        $m = substr($d, 0, 7);
        if ($d === '' || !preg_match('/^\d{4}-\d{2}$/', $m)) { $undated['sources']++; continue; }
        $bucket[$m]['sources'] = ($bucket[$m]['sources'] ?? 0) + 1;
    }
    ksort($bucket);
    $keys = array_keys($bucket); $rows = [];
    if ($keys) {
        // tous les mois entre le premier et le dernier (au plus $months, les plus récents)
        [$y, $mo] = array_map('intval', explode('-', $keys[0])); [$y2, $mo2] = array_map('intval', explode('-', end($keys)));
        $all = [];
        while ($y < $y2 || ($y === $y2 && $mo <= $mo2)) { $all[] = sprintf('%04d-%02d', $y, $mo); if (++$mo > 12) { $mo = 1; $y++; } if (count($all) > 3000) { break; } }
        $cut = array_slice($all, -$months);
        $before = ['persons' => 0, 'sources' => 0, 'events' => 0, 'media' => 0];
        foreach ($bucket as $m => $v) { if ($m < $cut[0]) { foreach ($before as $k => $_) { $before[$k] += $v[$k] ?? 0; } } }
        foreach ($cut as $m) { $rows[] = ['month' => $m, 'persons' => $bucket[$m]['persons'] ?? 0, 'sources' => $bucket[$m]['sources'] ?? 0, 'events' => $bucket[$m]['events'] ?? 0, 'media' => $bucket[$m]['media'] ?? 0]; }
    }
    return ['rows' => $rows, 'undated' => $undated, 'before' => $before ?? null];
}

/* ═════════ 11–12 🧬 Correspondances ADN ═════════ */
function dn2_dna(PDO $pdo, int $kit, bool $names): array
{
    if (function_exists('dna_ensure')) { dna_ensure($pdo); }
    if (!dn2_has_table($pdo, 'dna_matches')) { return ['kits' => [], 'kit' => 0, 'rows' => [], 'names' => false]; }
    $kits = $pdo->query("SELECT id, COALESCE(NULLIF(label,''), NULLIF(company,''), 'Test n° ' || id) AS name FROM dna_kits ORDER BY id")->fetchAll(PDO::FETCH_ASSOC);
    $ids = array_map(static fn($k) => (int) $k['id'], $kits);
    $kit = in_array($kit, $ids, true) ? $kit : ($ids[0] ?? 0);
    $names = $names && !dn2_kiosk(); // jamais de nom en consultation (ni pour un appareil invité)
    [$hidden] = dn2_privacy($pdo, false);
    $s = $pdo->prepare('SELECT id, name, person_id, shared_cm, side, data_json FROM dna_matches WHERE kit_id=? ORDER BY shared_cm DESC, id LIMIT 3000'); $s->execute([$kit]);
    $list = $s->fetchAll(PDO::FETCH_ASSOC);
    $shown = []; $byName = [];
    foreach ($list as $m) {
        $id = (int) $m['id']; $pid = (int) ($m['person_id'] ?? 0);
        $ok = $names && !($pid && ($hidden[$pid] ?? '') === 'private');
        $shown[$id] = $ok && trim((string) $m['name']) !== '' ? mb_substr(trim((string) $m['name']), 0, 80) : 'Correspondance n° ' . $id;
        $k = mb_strtolower(trim((string) $m['name'])); if ($k !== '' && !isset($byName[$k])) { $byName[$k] = $id; }
    }
    $rows = [];
    foreach ($list as $m) {
        $id = (int) $m['id']; $data = json_decode((string) $m['data_json'], true) ?: [];
        $sh = [];
        foreach ((array) ($data['shared_matches'] ?? []) as $n) { $o = $byName[mb_strtolower(trim((string) $n))] ?? 0; if ($o && $o !== $id) { $sh[$o] = $shown[$o]; } }
        $pid = (int) ($m['person_id'] ?? 0);
        $rows[] = ['name' => $shown[$id], 'cm' => round((float) $m['shared_cm'], 1), 'side' => (string) $m['side'], 'shared' => implode('; ', array_values($sh)),
            'pid' => $names && $pid && !isset($hidden[$pid]) ? $pid : 0];
    }
    return ['kits' => array_map(static fn($k) => ['id' => (int) $k['id'], 'name' => (string) $k['name']], $kits), 'kit' => $kit, 'rows' => $rows, 'names' => $names];
}

/* ═════════ 15 🪪 Infographie d'une vie ═════════ */
function dn2_life(PDO $pdo, int $id, bool $share): array
{
    $id = dgn_root($pdo, $id); if (!$id) { return ['refused' => 'none']; }
    $priv = dn2_privacy($pdo, $share); [$hidden, $mask] = $priv;
    if (($hidden[$id] ?? '') === 'private') { return ['refused' => 'private']; }
    if (($hidden[$id] ?? '') === 'living' && $mask) { return ['refused' => 'living']; }
    $lives = dmo_lives($pdo); $L = dgn_links($pdo);
    $p = $pdo->prepare("SELECT id, first_name, last_name, gender, living_status, COALESCE(occupation,'') AS occupation FROM persons WHERE id=?"); $p->execute([$id]); $me = $p->fetch(PDO::FETCH_ASSOC);
    if (!$me) { return ['refused' => 'none']; }
    $years = static function (int $x) use ($lives): string { $b = $lives[$x]['b'][0] ?? null; $d = $lives[$x]['d'][0] ?? null; return $b || $d ? trim(($b ?: '?') . '–' . ($d ?: (($lives[$x]['living'] ?? false) ? '' : '?')), '–') : ''; };
    $rel = static function (int $x, string $role, string $extra = '') use ($lives, $priv, $years): array { [$n, $pid] = dn2_who($x, $lives, $priv); return ['role' => $role, 'name' => $n, 'years' => $pid ? $years($x) : '', 'note' => $extra, 'pid' => $pid]; };
    $rels = [];
    foreach ([0, 1] as $k) { $par = (int) ($L['parents'][$id][$k] ?? 0); if ($par) { $rels[] = $rel($par, $k === 0 ? 'Père' : 'Mère'); } }
    $fams = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=? ORDER BY id'); $fams->execute([$id, $id]); $famIds = [];
    foreach ($fams->fetchAll(PDO::FETCH_ASSOC) as $f) {
        $famIds[] = (int) $f['id'];
        $o = (int) $f['partner1_id'] === $id ? (int) $f['partner2_id'] : (int) $f['partner1_id'];
        if (!$o) { continue; }
        $my = $pdo->prepare("SELECT e.year, e.sort_date FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id=? AND t.gedcom_tag IN ('MARR','MRCI','MRRE') ORDER BY COALESCE(e.sort_date,''), e.id LIMIT 1"); $my->execute([(int) $f['id']]);
        $mr = $my->fetch(PDO::FETCH_ASSOC); $d = $mr ? dchf_date($mr['sort_date'], $mr['year']) : null;
        $rels[] = $rel($o, 'Conjoint', $d ? (string) $d[0] : '');
    }
    $kids = $L['children'][$id] ?? [];
    usort($kids, static fn($a, $b) => (($lives[$a]['b'][0] ?? 9999) <=> ($lives[$b]['b'][0] ?? 9999)) ?: $a <=> $b);
    foreach (array_slice($kids, 0, 40) as $c) { $rels[] = $rel((int) $c, 'Enfant'); }
    // les événements de la vie, avec leurs lieux
    $in = $famIds ? ' OR e.family_id IN (' . implode(',', $famIds) . ')' : '';
    $ev = $pdo->query("SELECT e.id, e.year, e.sort_date, e.date_text, t.gedcom_tag AS tag, COALESCE(NULLIF(t.label,''), t.gedcom_tag, '') AS label, COALESCE(NULLIF(TRIM(e.title),''), NULLIF(TRIM(e.description),''), '') AS val,
            COALESCE(pl.name,'') AS place, pl.latitude AS lat, pl.longitude AS lon, COALESCE(e.is_private,0) AS priv
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE (e.person_id=$id$in) ORDER BY COALESCE(NULLIF(e.sort_date,''), CAST(e.year AS TEXT), '9999'), e.id LIMIT 200")->fetchAll(PDO::FETCH_ASSOC);
    $rows = []; $places = []; $jobs = [];
    if (trim((string) $me['occupation']) !== '') { foreach (preg_split('/\s*[,;\/]\s*/u', trim((string) $me['occupation'])) ?: [] as $j) { $j = mb_substr(trim($j), 0, 60); if ($j !== '') { $jobs[mb_strtolower($j)] = $j; } } }
    foreach ($ev as $e) {
        if ((int) $e['priv'] === 1) { continue; } // un événement confidentiel ne sort pas
        $d = dchf_date($e['sort_date'], $e['year']);
        if ($e['tag'] === 'OCCU' && $e['val'] !== '') { $j = mb_substr((string) $e['val'], 0, 60); $jobs[mb_strtolower($j)] ??= $j; }
        $place = mb_substr(trim((string) $e['place']), 0, 80);
        $lat = $e['lat'] !== null && $e['lat'] !== '' ? (float) $e['lat'] : null; $lon = $e['lon'] !== null && $e['lon'] !== '' ? (float) $e['lon'] : null;
        if ($lat !== null && ($lat < -90 || $lat > 90 || $lon === null || $lon < -180 || $lon > 180)) { $lat = $lon = null; }
        if ($place !== '') { $places[mb_strtolower($place)] = true; }
        if (count($rows) < 60) { $rows[] = ['date' => $d ? dmo_iso([$d[0], $d[1], $d[2]]) : '', 'label' => mb_substr((string) $e['label'], 0, 60), 'place' => $place, 'lat' => $lat === null ? '' : (string) round($lat, 5), 'lon' => $lon === null ? '' : (string) round($lon, 5)]; }
    }
    // les sources : celles de la fiche, de ses événements et de ceux de ses couples
    $src = $pdo->query("SELECT COUNT(DISTINCT source_record_id) FROM source_links WHERE (entity_type='person' AND entity_id=$id)
        OR (entity_type='event' AND entity_id IN (SELECT e.id FROM events e WHERE e.person_id=$id$in))" . ($famIds ? ' OR (entity_type=\'family\' AND entity_id IN (' . implode(',', $famIds) . '))' : ''))->fetchColumn();
    $media = (int) $pdo->query("SELECT COUNT(DISTINCT media_id) FROM media_links WHERE entity_type='person' AND entity_id=$id")->fetchColumn();
    $b = $lives[$id]['b'] ?? null; $dd = $lives[$id]['d'] ?? null; $living = ($hidden[$id] ?? '') === 'living' || ($lives[$id]['living'] ?? false);
    $age = null;
    if ($b && $dd) { $age = dchf_age($b, $dd); }
    elseif ($b && $living) { $age = dchf_age($b, [(int) date_ici('Y'), (int) date_ici('n'), (int) date_ici('j'), true]); }
    $pn = static fn(int $pl) => $pl ? (string) ($pdo->query('SELECT name FROM places WHERE id=' . $pl)->fetchColumn() ?: '') : '';
    return ['refused' => '', 'person' => ['name' => dgn_name($me), 'gender' => (string) $me['gender'], 'birth' => dmo_iso($b), 'birth_place' => mb_substr($pn((int) ($lives[$id]['bp'] ?? 0)), 0, 80),
        'death' => dmo_iso($dd), 'death_place' => mb_substr($pn((int) ($lives[$id]['dp'] ?? 0)), 0, 80), 'living' => $living, 'age' => $age, 'jobs' => implode(', ', array_slice(array_values($jobs), 0, 6)),
        'children' => count($kids), 'sources' => (int) $src, 'media' => $media, 'places' => count($places)], 'rows' => $rows, 'rels' => $rels];
}

function diagram_nouveaux2_data(PDO $pdo, array $q): array
{
    $q = array_map(static fn($v) => is_scalar($v) ? (string) $v : '', $q);
    $what = (string) ($q['what'] ?? '');
    if (!in_array($what, DN2_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    foreach (['root', 'gens', 'kit', 'months', 'id'] as $k) { if (($q[$k] ?? '') !== '' && !preg_match('/^\d{1,9}$/', $q[$k])) { throw new LcndaBadInput('Valeur incorrecte : ' . $k . '.'); } }
    $share = ($q['share'] ?? '') === '1';
    if ($what === 'impasses' || $what === 'srcgen') { require_once __DIR__ . '/diagram_options.php'; dgo_request($q); } // groupe et critères communs (dg_pop, dg_rules…) : refusés s'ils sont de mauvaise forme
    $side = (string) ($q['side'] ?? '');
    if (!in_array($side, ['', 'p', 'm'], true)) { throw new LcndaBadInput('Valeur incorrecte : side.'); }
    return match ($what) {
        'impasses' => dn2_impasses($pdo, (int) ($q['root'] ?? 0), (int) ($q['gens'] ?? 8), $share, $side),
        'srcgen' => dn2_srcgen($pdo, (int) ($q['root'] ?? 0), (int) ($q['gens'] ?? 6), $share, $side),
        'progress' => dn2_progress($pdo, (int) ($q['months'] ?? 60)),
        'dna' => dn2_dna($pdo, (int) ($q['kit'] ?? 0), ($q['names'] ?? '') === '1'),
        'life' => dn2_life($pdo, (int) ($q['id'] ?? 0), $share),
    };
}
