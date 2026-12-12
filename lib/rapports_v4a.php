<?php
declare(strict_types=1);

/**
 * 📊 🧰 Ajouts v4a des rapports et des « Corrections en lot des fiches » (lib/rapports_traitements.php s'en sert).
 *
 * Rapports (lire seulement) :
 *   46 📈 un graphique dans le rapport (barres, barres couchées, camembert, courbe) : layout.chart ;
 *   47 🖼 les portraits à côté des noms : layout.portraits (seulement les lignes déjà permises par la vie privée) ;
 *   48 🎨 mise en forme conditionnelle : layout.cformat (une colonne, une condition, des couleurs) ;
 *   49 ❓ des critères demandés au lancement : ask [{rule, label}].
 * Corrections en lot (50) — mêmes règles que les autres gestes : aperçu fait puis défait (ROLLBACK), copie de la base,
 * journal, « ↶ Annuler » réel (ro_undo kind « batch », ro_set_if : rien n'est écrasé si la case a changé depuis) :
 *   fill_field (remplir un champ), source_attach (une source attachée à plusieurs fiches), geocode (coordonnées des lieux,
 *   hors ligne : la base puis les villes livrées, heritage_geocode), occupation_norm (métiers : orthographe du dictionnaire
 *   livré, minuscules, capitale), event_type (changer le type d'un événement, même genre seulement), notes_regex (expression
 *   bornée : 200 caractères, pas de quantificateurs imbriqués, limite de retours en arrière, 3 s au plus), label_remove
 *   (retirer une étiquette), mark_private (fiches 🔒 privées ou non).
 * Bornes : 5 000 lignes par geste, 2 000 lieux à géocoder, notes de 50 000 caractères au plus.
 * Routes : rt_ocr_append (⚙️ Traitements par lot de fichiers : le texte lu par l'OCR ajouté à la transcription, ↶ par ro_undo).
 * Essai : tests/test-outils-v4a.js
 */

const RT4_OPS = ['fill_field', 'source_attach', 'geocode', 'occupation_norm', 'event_type', 'notes_regex', 'label_remove', 'mark_private'];
const RT4_NAMES = ['fill_field' => 'champ rempli', 'source_attach' => 'source attachée', 'geocode' => 'lieux géocodés', 'occupation_norm' => 'métiers',
    'event_type' => 'type d’événement', 'notes_regex' => 'notes (expression)', 'label_remove' => 'étiquette retirée', 'mark_private' => 'fiches privées'];
/** les champs qu'on peut remplir : [table, colonne] */
const RT4_FILL = ['occupation' => ['persons', 'occupation'], 'reference_number' => ['persons', 'reference_number'], 'prefix' => ['persons', 'prefix'], 'suffix' => ['persons', 'suffix'],
    'county' => ['places', 'county'], 'country' => ['places', 'country']];
const RT4_MAX = 5000;
const RT4_GEO_MAX = 2000;
const RT4_CF_OPS = ['empty', 'filled', 'eq', 'contains', 'gt', 'lt'];
const RT4_CHARTS = ['bar', 'hbar', 'pie', 'line'];

/* ═════════════ 📊 les réglages des rapports ═════════════ */

function rt4_txt(mixed $v, int $n): string
{
    return mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]/u', '', is_scalar($v) ? (string) $v : '') ?? ''), 0, $n);
}

function rt4_hex(mixed $v): string { return is_string($v) && preg_match('/^#[0-9a-f]{6}$/i', $v) ? strtolower($v) : ''; }

/** layout.chart, layout.portraits, layout.cformat ; $col : une colonne connue, sinon '' */
function rt4_layout_extra(array $l, callable $col): array
{
    $out = [];
    $c = is_array($l['chart'] ?? null) ? $l['chart'] : [];
    if (in_array($c['type'] ?? '', RT4_CHARTS, true)) {
        $out['chart'] = ['type' => $c['type'], 'col' => $col($c['col'] ?? ''), 'pos' => ($c['pos'] ?? '') === 'bottom' ? 'bottom' : 'top',
            'color' => rt4_hex($c['color'] ?? '') ?: '#2a5db0', 'max' => max(3, min(30, (int) ($c['max'] ?? 12))), 'title' => rt4_txt($c['title'] ?? '', 80)];
    }
    if (in_array($l['portraits'] ?? '', ['small', 'large'], true)) { $out['portraits'] = $l['portraits']; }
    $cf = [];
    foreach (array_slice(is_array($l['cformat'] ?? null) ? $l['cformat'] : [], 0, 8) as $r) {
        if (!is_array($r) || ($k = $col($r['col'] ?? '')) === '' || !in_array($r['op'] ?? '', RT4_CF_OPS, true)) { continue; }
        $cf[] = ['col' => $k, 'op' => $r['op'], 'value' => rt4_txt($r['value'] ?? '', 60), 'bg' => rt4_hex($r['bg'] ?? ''), 'fg' => rt4_hex($r['fg'] ?? ''), 'bold' => !empty($r['bold'])];
    }
    if ($cf) { $out['cformat'] = $cf; }
    return $out;
}

/** ask : les critères demandés au lancement (leur numéro dans la liste des critères) */
function rt4_def_extra(array $d, int $nRules): array
{
    $ask = []; $seen = [];
    foreach (array_slice(is_array($d['ask'] ?? null) ? $d['ask'] : [], 0, 6) as $a) {
        $i = is_array($a) ? (int) ($a['rule'] ?? -1) : -1;
        if ($i < 0 || $i >= $nRules || isset($seen[$i])) { continue; }
        $seen[$i] = true; $ask[] = ['rule' => $i, 'label' => rt4_txt($a['label'] ?? '', 80)];
    }
    return $ask ? ['ask' => $ask] : [];
}

/** 🖼 les portraits des personnes des lignes (la photo choisie de la fiche ; une lettre scellée n'est jamais montrée en consultation) */
function rt4_portraits(PDO $pdo, array $pids, bool $strict = true): array
{
    $out = []; $mids = [];
    $seal = function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '';
    foreach (array_chunk(array_map('intval', $pids), 400) as $ch) {
        if (!$ch) { continue; }
        $sql = 'SELECT p.id, m.id AS mid, m.filename, m.thumbnail FROM persons p JOIN media m ON m.id=p.portrait_media_id WHERE p.id IN (' . implode(',', $ch) . ") AND lower(COALESCE(m.media_type,''))='image' AND trim(COALESCE(m.filename,''))<>''" . $seal;
        try { foreach ($pdo->query($sql) as $r) { $f = (string) ($r['thumbnail'] ?: $r['filename']); if ($f !== '' && !str_contains($f, '..')) { $out[(int) $r['id']] = 'media/' . rawurlencode($f); $mids[(int) $r['id']] = (int) $r['mid']; } } } catch (Throwable $_) {}
    }
    // 🔒 une photo de groupe où paraît (ou qui est reliée à) un vivant ou une fiche confidentielle : pas montrée (comme les albums)
    if ($strict && $out) {
        if (!function_exists('ep_media_private')) { require_once __DIR__ . '/enquete_photo.php'; }
        $priv = ep_media_private($pdo, array_values($mids));
        foreach ($mids as $pid => $mid) { if (isset($priv[$mid])) { unset($out[$pid]); } }
    }
    return $out;
}

/** 🔒 en consultation : les lignes d'un rapport d'événements sans les événements confidentiels (events.is_private) */
function rt4_drop_private_events(PDO $pdo, array $rows): array
{
    if (!ro_has_table_col($pdo, 'events', 'is_private')) { return $rows; }
    $eids = array_map(static fn($r) => (int) substr((string) ($r['key'] ?? ''), 2), $rows);
    $priv = [];
    foreach (array_chunk(array_values(array_filter($eids)), 400) as $ch) {
        foreach ($pdo->query('SELECT id FROM events WHERE COALESCE(is_private,0)<>0 AND id IN (' . implode(',', $ch) . ')') as $e) { $priv[(int) $e['id']] = true; }
    }
    return $priv ? array_values(array_filter($rows, static fn($r) => !isset($priv[(int) substr((string) ($r['key'] ?? ''), 2)]))) : $rows;
}

/** ce que l'écran des traitements doit connaître en plus : les sources (pour « attacher une source ») */
function rt4_meta_extra(PDO $pdo): array
{
    $src = [];
    try { $src = $pdo->query("SELECT id, title FROM sources WHERE trim(COALESCE(title,''))<>'' ORDER BY title COLLATE NOCASE LIMIT 3000")->fetchAll(PDO::FETCH_ASSOC); } catch (Throwable $_) {}
    $fill = [];
    foreach (RT4_FILL as $k => [$t, $c]) { if (ro_has_table_col($pdo, $t, $c)) { $fill[] = $k; } }
    return ['sources' => $src, 'fill_fields' => $fill];
}

/* ═════════════ 🧰 les gestes ═════════════ */

function rt4_step_clean(string $op, array $p): array
{
    $t = static fn(string $k, int $n = 120) => rt4_txt($p[$k] ?? '', $n);
    $c = match ($op) {
        'fill_field' => ['field' => isset(RT4_FILL[$p['field'] ?? '']) ? (string) $p['field'] : 'occupation', 'value' => $t('value'), 'mode' => ($p['mode'] ?? '') === 'all' ? 'all' : 'empty'],
        'source_attach' => ['source' => safe_int($p['source'] ?? 0), 'page' => $t('page', 120), 'source_title' => $t('source_title', 200)],
        'geocode' => ['country' => $t('country', 60)],
        'occupation_norm' => ['how' => in_array($p['how'] ?? '', ['dict', 'lower', 'capital'], true) ? $p['how'] : 'dict'],
        'event_type' => ['from' => safe_int($p['from'] ?? 0), 'to' => safe_int($p['to'] ?? 0), 'from_label' => $t('from_label', 120), 'to_label' => $t('to_label', 120)],
        'notes_regex' => ['find' => mb_substr(is_scalar($p['find'] ?? null) ? (string) $p['find'] : '', 0, 200), 'replace' => mb_substr(is_scalar($p['replace'] ?? null) ? (string) $p['replace'] : '', 0, 200), 'icase' => rt_bool($p, 'icase', true)],
        'label_remove' => ['name' => $t('name', 80)],
        'mark_private' => ['value' => rt_bool($p, 'value', true) ? 1 : 0],
    };
    if ($op === 'fill_field' && $c['value'] === '') { throw new LcndaBadInput('Écris ce qu’il faut mettre dans le champ.'); }
    if ($op === 'source_attach' && !$c['source'] && $c['source_title'] === '') { throw new LcndaBadInput('Choisis la source à attacher.'); }
    if ($op === 'event_type' && ((!$c['from'] && $c['from_label'] === '') || (!$c['to'] && $c['to_label'] === ''))) { throw new LcndaBadInput('Choisis le type d’événement à changer et le nouveau type.'); }
    if ($op === 'event_type' && $c['from'] && $c['from'] === $c['to']) { throw new LcndaBadInput('Le nouveau type est le même que l’ancien.'); }
    if ($op === 'notes_regex') { if (trim($c['find']) === '') { throw new LcndaBadInput('Écris l’expression à chercher dans les notes.'); } rt4_regex($c['find'], $c['icase']); }
    if ($op === 'label_remove' && $c['name'] === '') { throw new LcndaBadInput('Écris le nom de l’étiquette à retirer.'); }
    return ['op' => $op, 'params' => $c];
}

/**
 * Une expression régulière bornée (protégée contre les expressions qui « explosent ») : 200 caractères au plus, pas de
 * quantificateur sur un groupe qui en contient déjà un (« (a+)+ », « (\w*)* »), pas de renvoi « \1 » répété, pas de code.
 * Rend le motif PCRE, ou refuse avec un message simple.
 */
function rt4_regex(string $find, bool $icase): string
{
    if (mb_strlen($find) > 200) { throw new LcndaBadInput('Expression trop longue (200 caractères au plus).'); }
    if (preg_match('/\((?:[^()\\\\]|\\\\.)*[+*}](?:[^()\\\\]|\\\\.)*\)\s*(?:[+*]|\{\d*,)/u', $find) || preg_match('/\\\\[1-9]\s*[+*{]/', $find)) {
        throw new LcndaBadInput('Expression refusée : un groupe répété qui contient déjà une répétition (comme « (a+)+ ») peut bloquer l’app. Simplifie-la.');
    }
    if (preg_match('/\(\?[^:=!<>#a-zA-Z]|\(\?C|\(\*/', $find)) { throw new LcndaBadInput('Expression refusée : cette forme n’est pas permise ici.'); }
    // (*NO_JIT) + limites dans le motif : elles valent même si PCRE a gardé en cache une version compilée avec le JIT,
    // et ne peuvent qu'être abaissées (le motif de l'utilisateur ne peut pas les remonter : « (* » est refusé plus haut)
    $rx = '#(*NO_JIT)(*LIMIT_MATCH=200000)(*LIMIT_DEPTH=20000)' . preg_replace('/(?<!\\\\)#/', '\\#', $find) . '#u' . ($icase ? 'i' : '');
    set_error_handler(static fn() => true);
    try { $ok = preg_match($rx, ''); } finally { restore_error_handler(); }
    if ($ok === false) { throw new LcndaBadInput('Expression mal écrite : vérifie les parenthèses et les crochets.'); }
    return $rx;
}

/** un nom (jamais « n° ») pour une personne ; repli : « (sans nom) » */
function rt4_who(array $r): string { $n = trim(((string) ($r['first_name'] ?? '')) . ' ' . ((string) ($r['last_name'] ?? ''))); return $n !== '' ? $n : '(sans nom)'; }

function rt4_type(PDO $pdo, int $id, string $label): ?array
{
    if ($id) { $s = $pdo->prepare('SELECT id, label, scope FROM event_types WHERE id=?'); $s->execute([$id]); }
    else { $s = $pdo->prepare('SELECT id, label, scope FROM event_types WHERE label=? COLLATE NOCASE ORDER BY id LIMIT 1'); $s->execute([$label]); }
    $r = $s->fetch(PDO::FETCH_ASSOC);
    return $r ?: null;
}

/** les métiers : le nom du dictionnaire livré pour une variante d'orthographe (le texte entier, pas un morceau) */
function rt4_trade_norm(string $v, string $how): string
{
    $s = trim($v);
    if ($s === '') { return $v; }
    if ($how === 'lower') { return mb_strtolower($s); }
    if ($how === 'capital') { return mb_strtoupper(mb_substr($s, 0, 1)) . mb_strtolower(mb_substr($s, 1)); }
    if (!function_exists('trades_dict')) { require_once __DIR__ . '/metiers_anciens.php'; }
    $D = trades_dict(); $f = trade_fold($s);
    $k = $D['ix'][$f] ?? ($D['ix'][preg_replace('/(?<=[a-z])[sx]\b/', '', $f)] ?? null);
    if (!$k || !isset($D['by'][$k]['name'])) { return $v; }
    $name = (string) $D['by'][$k]['name'];
    $isFem = isset($D['by'][$k]['fem']) && trade_fold((string) $D['by'][$k]['fem']) === $f; // « couturière » reste au féminin
    if ($isFem) { $name = (string) $D['by'][$k]['fem']; }
    $upper = mb_substr($s, 0, 1) !== mb_strtolower(mb_substr($s, 0, 1));
    $out = $upper ? mb_strtoupper(mb_substr($name, 0, 1)) . mb_substr($name, 1) : mb_strtolower(mb_substr($name, 0, 1)) . mb_substr($name, 1);
    return $out;
}

/** Un geste v4a → les changements prévus (même forme que rt_step_candidates) */
function rt4_candidates(PDO $pdo, array $step, ?array $ids): array
{
    $p = $step['params'];
    $out = [];
    $cell = static fn(string $t, string $c, int $id, $before, $after) => ['t' => $t, 'c' => $c, 'id' => $id, 'before' => $before, 'after' => $after];
    $in = $ids === null ? null : (implode(',', array_map('intval', $ids)) ?: '0');
    $placeScope = 'id IN (' . rt_places_sql($ids) . ')';
    switch ($step['op']) {
        case 'fill_field':
            [$t, $c] = RT4_FILL[$p['field']];
            if (!ro_has_table_col($pdo, $t, $c)) { return []; }
            $empty = $p['mode'] === 'empty' ? " AND trim(COALESCE(x.{$c},''))=''" : " AND COALESCE(x.{$c},'')<>?";
            $args = $p['mode'] === 'empty' ? [] : [$p['value']];
            if ($t === 'persons') {
                $st = $pdo->prepare("SELECT x.id, x.first_name, x.last_name, x.{$c} AS v, COALESCE(x.is_locked,0) AS locked FROM persons x WHERE COALESCE(x.kind,'human')<>'animal'" . rt_in($ids, 'x.id') . $empty . ' ORDER BY x.last_name COLLATE NOCASE, x.first_name COLLATE NOCASE, x.id LIMIT ' . RT4_MAX);
                try { $st->execute($args); } catch (Throwable $_) { $st = $pdo->prepare("SELECT x.id, x.first_name, x.last_name, x.{$c} AS v, COALESCE(x.is_locked,0) AS locked FROM persons x WHERE 1" . rt_in($ids, 'x.id') . $empty . ' ORDER BY x.id LIMIT ' . RT4_MAX); $st->execute($args); }
                foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                    $out[] = ['key' => "persons:{$c}:" . $r['id'], 'what' => 'person', 'who' => rt4_who($r), 'person_id' => (int) $r['id'], 'locked' => (int) $r['locked'] > 0, 'cells' => [$cell('persons', $c, (int) $r['id'], (string) ($r['v'] ?? ''), $p['value'])]];
                }
            } else {
                $st = $pdo->prepare("SELECT x.id, x.name, x.{$c} AS v FROM places x WHERE trim(COALESCE(x.name,''))<>'' AND x.{$placeScope}" . $empty . ' ORDER BY x.name COLLATE NOCASE LIMIT ' . RT4_MAX);
                $st->execute($args);
                foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[] = ['key' => "places:{$c}:" . $r['id'], 'what' => 'place', 'who' => (string) $r['name'], 'cells' => [$cell('places', $c, (int) $r['id'], (string) ($r['v'] ?? ''), $p['value'])]]; }
            }
            break;
        case 'source_attach':
            $s = $p['source'] ? $pdo->prepare('SELECT id, title FROM sources WHERE id=?') : $pdo->prepare('SELECT id, title FROM sources WHERE title=? COLLATE NOCASE ORDER BY id LIMIT 1');
            $s->execute([$p['source'] ?: $p['source_title']]);
            $src = $s->fetch(PDO::FETCH_ASSOC);
            if (!$src) { throw new LcndaBadInput('Cette source n’existe plus.'); }
            $sid = (int) $src['id'];
            foreach ($pdo->query("SELECT p.id, p.first_name, p.last_name, COALESCE(p.is_locked,0) AS locked FROM persons p WHERE 1" . rt_in($ids, 'p.id')
                . " AND NOT EXISTS (SELECT 1 FROM source_links sl WHERE sl.entity_type='person' AND sl.entity_id=p.id AND sl.source_record_id={$sid}) ORDER BY p.last_name COLLATE NOCASE, p.first_name COLLATE NOCASE, p.id LIMIT " . RT4_MAX)->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $out[] = ['key' => 'persons:source:' . $r['id'], 'what' => 'person', 'who' => rt4_who($r), 'person_id' => (int) $r['id'], 'locked' => (int) $r['locked'] > 0, 'cells' => [],
                    'v4a' => ['kind' => 'source', 'sid' => $sid, 'pid' => (int) $r['id'], 'page' => $p['page']], 'show_before' => '—', 'show_after' => '📚 ' . $src['title'] . ($p['page'] !== '' ? ' · ' . $p['page'] : '')];
            }
            break;
        case 'geocode':
            if (!function_exists('heritage_geocode')) { require_once __DIR__ . '/heritage.php'; }
            $t0 = microtime(true);
            foreach ($pdo->query("SELECT id, name, county, state, country, latitude, longitude FROM places WHERE trim(COALESCE(name,''))<>'' AND (latitude IS NULL OR longitude IS NULL OR (latitude=0 AND longitude=0)) AND {$placeScope} ORDER BY name COLLATE NOCASE, id LIMIT " . RT4_GEO_MAX)->fetchAll(PDO::FETCH_ASSOC) as $r) {
                if (microtime(true) - $t0 > 20) { break; } // borne de temps : le reste à la fois suivante
                $q = implode(', ', array_filter([trim((string) $r['name']), trim((string) $r['county']), trim((string) ($r['country'] ?: $p['country']))]));
                try { $g = heritage_geocode($pdo, $q); } catch (Throwable $_) { $g = null; }
                if (!$g) { continue; }
                $lat = round((float) $g['lat'], 6); $lon = round((float) $g['lon'], 6);
                $out[] = ['key' => 'places:geo:' . $r['id'], 'what' => 'place', 'who' => trim($r['name'] . ($r['county'] ? ' (' . $r['county'] . ')' : '')),
                    'cells' => [$cell('places', 'latitude', (int) $r['id'], $r['latitude'], $lat), $cell('places', 'longitude', (int) $r['id'], $r['longitude'], $lon)],
                    'show_before' => '—', 'show_after' => sprintf('%.4f, %.4f', $lat, $lon), 'note' => 'd’après : ' . mb_substr((string) $g['label'], 0, 120)];
            }
            break;
        case 'occupation_norm':
            if (ro_has_table_col($pdo, 'persons', 'occupation')) {
                foreach ($pdo->query("SELECT id, first_name, last_name, occupation, COALESCE(is_locked,0) AS locked FROM persons WHERE trim(COALESCE(occupation,''))<>''" . rt_in($ids, 'id') . ' ORDER BY id LIMIT ' . RT4_MAX)->fetchAll(PDO::FETCH_ASSOC) as $r) {
                    $after = rt4_trade_norm((string) $r['occupation'], $p['how']);
                    if ($after === (string) $r['occupation']) { continue; }
                    $out[] = ['key' => 'persons:occupation:' . $r['id'], 'what' => 'person', 'who' => rt4_who($r), 'person_id' => (int) $r['id'], 'locked' => (int) $r['locked'] > 0, 'cells' => [$cell('persons', 'occupation', (int) $r['id'], (string) $r['occupation'], $after)]];
                }
            }
            $scope = $in === null ? '' : " AND x.person_id IN ({$in})";
            foreach ($pdo->query("SELECT x.id, x.title, p.id AS pid, p.first_name, p.last_name, COALESCE(p.is_locked,0) AS locked FROM events x JOIN event_types et ON et.id=x.event_type_id JOIN persons p ON p.id=x.person_id
                WHERE et.gedcom_tag='OCCU' AND trim(COALESCE(x.title,''))<>''{$scope} ORDER BY x.id LIMIT " . RT4_MAX)->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $after = rt4_trade_norm((string) $r['title'], $p['how']);
                if ($after === (string) $r['title']) { continue; }
                $out[] = ['key' => 'events:occu:' . $r['id'], 'what' => 'event', 'who' => rt4_who($r) . ' · Profession', 'person_id' => (int) $r['pid'], 'locked' => (int) $r['locked'] > 0, 'cells' => [$cell('events', 'title', (int) $r['id'], (string) $r['title'], $after)]];
            }
            break;
        case 'event_type':
            $from = rt4_type($pdo, $p['from'], $p['from_label']); $to = rt4_type($pdo, $p['to'], $p['to_label']);
            if (!$from || !$to) { throw new LcndaBadInput('Ce type d’événement n’existe plus.'); }
            if ($from['scope'] !== $to['scope']) { throw new LcndaBadInput('Les deux types doivent être du même genre : d’une personne, ou d’un couple.'); }
            if ((int) $from['id'] === (int) $to['id']) { throw new LcndaBadInput('Le nouveau type est le même que l’ancien.'); }
            $scope = $in === null ? '' : " AND (x.person_id IN ({$in}) OR f.partner1_id IN ({$in}) OR f.partner2_id IN ({$in}))";
            $st = $pdo->prepare("SELECT x.id, x.date_text, " . RT_LOCK_EVENT . " AS locked, p.id AS pid, p.first_name, p.last_name FROM events x LEFT JOIN families f ON f.id=x.family_id LEFT JOIN persons p ON p.id=COALESCE(x.person_id, f.partner1_id)
                WHERE x.event_type_id=?{$scope} ORDER BY x.id LIMIT " . RT4_MAX);
            $st->execute([(int) $from['id']]);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $out[] = ['key' => 'events:type:' . $r['id'], 'what' => 'event', 'who' => rt4_who($r) . ($r['date_text'] ? ' · ' . $r['date_text'] : ''), 'person_id' => $r['pid'] ? (int) $r['pid'] : null, 'locked' => (int) $r['locked'] > 0,
                    'cells' => [$cell('events', 'event_type_id', (int) $r['id'], (int) $from['id'], (int) $to['id'])], 'show_before' => (string) $from['label'], 'show_after' => (string) $to['label']];
            }
            break;
        case 'notes_regex':
            $rx = rt4_regex($p['find'], $p['icase']);
            $scope = $in === null ? '' : " AND n.entity_type='person' AND n.entity_id IN ({$in})";
            $old = [ini_get('pcre.backtrack_limit'), ini_get('pcre.recursion_limit'), ini_get('pcre.jit')];
            ini_set('pcre.backtrack_limit', '200000'); ini_set('pcre.recursion_limit', '20000'); ini_set('pcre.jit', '0');
            $t0 = microtime(true);
            try {
                foreach ($pdo->query("SELECT n.id, n.title, n.body, n.entity_type, n.entity_id, p.first_name, p.last_name, COALESCE(p.is_locked,0) AS locked FROM notes n LEFT JOIN persons p ON n.entity_type='person' AND p.id=n.entity_id
                    WHERE 1{$scope} AND length(COALESCE(n.body,'')) <= 50000 ORDER BY n.id LIMIT " . RT4_MAX)->fetchAll(PDO::FETCH_ASSOC) as $r) {
                    if (microtime(true) - $t0 > 3) { throw new LcndaBadInput('Expression trop lente sur tes notes (plus de 3 secondes) : simplifie-la.'); }
                    $cells = [];
                    foreach (['title', 'body'] as $c) {
                        $v = (string) ($r[$c] ?? ''); if ($v === '') { continue; }
                        $after = @preg_replace($rx, $p['replace'], $v);
                        if ($after === null && preg_last_error() === PREG_BAD_UTF8_ERROR) { continue; } // une note mal encodée : laissée telle quelle (jamais vidée)
                        if (!is_string($after) || preg_last_error() !== PREG_NO_ERROR) { throw new LcndaBadInput('Expression trop coûteuse : elle a été arrêtée avant de bloquer l’app. Simplifie-la.'); }
                        if ($after !== $v) { $cells[] = $cell('notes', $c, (int) $r['id'], $v, $after); }
                    }
                    if (!$cells) { continue; }
                    $who = $r['entity_type'] === 'person' ? rt4_who($r) : 'note';
                    $out[] = ['key' => 'notes:rx:' . $r['id'], 'what' => 'note', 'who' => $who . ' · ' . ((string) $r['title'] !== '' ? mb_substr((string) $r['title'], 0, 60) : 'note'), 'person_id' => $r['entity_type'] === 'person' ? (int) $r['entity_id'] : null, 'locked' => (int) ($r['locked'] ?? 0) > 0,
                        'cells' => $cells, 'show_before' => mb_substr(implode(' · ', array_column($cells, 'before')), 0, 300), 'show_after' => mb_substr(implode(' · ', array_column($cells, 'after')), 0, 300)];
                }
            } finally { ini_set('pcre.backtrack_limit', (string) $old[0]); ini_set('pcre.recursion_limit', (string) $old[1]); ini_set('pcre.jit', (string) $old[2]); }
            break;
        case 'label_remove':
            $lq = $pdo->prepare('SELECT id, name FROM labels WHERE name=? COLLATE NOCASE'); $lq->execute([$p['name']]);
            $l = $lq->fetch(PDO::FETCH_ASSOC);
            if (!$l) { return []; }
            $lid = (int) $l['id'];
            foreach ($pdo->query("SELECT p.id, p.first_name, p.last_name, COALESCE(p.is_locked,0) AS locked FROM label_links ll JOIN persons p ON p.id=ll.entity_id WHERE ll.label_id={$lid} AND ll.entity_type='person'" . rt_in($ids, 'p.id') . ' ORDER BY p.last_name COLLATE NOCASE, p.first_name COLLATE NOCASE LIMIT ' . RT4_MAX)->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $out[] = ['key' => 'persons:unlabel:' . $r['id'], 'what' => 'person', 'who' => rt4_who($r), 'person_id' => (int) $r['id'], 'locked' => (int) $r['locked'] > 0, 'cells' => [],
                    'v4a' => ['kind' => 'unlabel', 'lid' => $lid, 'pid' => (int) $r['id']], 'show_before' => '🏷 ' . $l['name'], 'show_after' => '—'];
            }
            break;
        case 'mark_private':
            $v = (int) $p['value'];
            foreach ($pdo->query("SELECT id, first_name, last_name, is_private, COALESCE(is_locked,0) AS locked FROM persons WHERE COALESCE(is_private,0)<>{$v}" . rt_in($ids, 'id') . ' ORDER BY last_name COLLATE NOCASE, first_name COLLATE NOCASE, id LIMIT ' . RT4_MAX)->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $out[] = ['key' => 'persons:private:' . $r['id'], 'what' => 'person', 'who' => rt4_who($r), 'person_id' => (int) $r['id'], 'locked' => (int) $r['locked'] > 0,
                    'cells' => [$cell('persons', 'is_private', (int) $r['id'], (int) $r['is_private'], $v)], 'show_before' => (int) $r['is_private'] ? '🔒 privée' : 'visible', 'show_after' => $v ? '🔒 privée' : 'visible'];
            }
            break;
    }
    return $out;
}

/** ce qui n'est pas une case : une source attachée, une étiquette retirée (gardé pour ↶) */
function rt4_apply(PDO $pdo, array $c, array &$undo, array &$stats): void
{
    $x = $c['v4a'];
    if ($x['kind'] === 'source') {
        $pdo->prepare("INSERT INTO source_links(entity_type, entity_id, source_record_id, page) VALUES('person', ?, ?, ?)")->execute([(int) $x['pid'], (int) $x['sid'], (string) $x['page']]);
        $undo['source_links'][] = (int) $pdo->lastInsertId();
        $pdo->prepare('UPDATE persons SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([(int) $x['pid']]);
    } elseif ($x['kind'] === 'unlabel') {
        $s = $pdo->prepare("SELECT * FROM label_links WHERE label_id=? AND entity_type='person' AND entity_id=?"); $s->execute([(int) $x['lid'], (int) $x['pid']]);
        if ($row = $s->fetch(PDO::FETCH_ASSOC)) { $undo['unlabeled'][] = $row; $pdo->prepare('DELETE FROM label_links WHERE id=?')->execute([(int) $row['id']]); $stats['labels']++; }
    }
}

/** ↶ : les sources attachées repartent, les étiquettes retirées reviennent */
function rt4_undo_extra(PDO $pdo, array $p): int
{
    $n = 0;
    $del = $pdo->prepare('DELETE FROM source_links WHERE id=?');
    foreach ($p['source_links'] ?? [] as $id) { $del->execute([(int) $id]); $n += $del->rowCount(); }
    foreach ($p['unlabeled'] ?? [] as $row) {
        $ex = $pdo->prepare('SELECT 1 FROM labels WHERE id=?'); $ex->execute([(int) $row['label_id']]);
        if (!$ex->fetchColumn()) { continue; }
        $ins = $pdo->prepare("INSERT OR IGNORE INTO label_links(label_id, entity_type, entity_id) VALUES(?, 'person', ?)"); $ins->execute([(int) $row['label_id'], (int) $row['entity_id']]); $n += $ins->rowCount();
    }
    return $n;
}

/** ↷ : de nouveau (les sources : de nouvelles lignes, dont les numéros remplacent les anciens pour le ↶ suivant) */
function rt4_redo_extra(PDO $pdo, int $undoId, array $p): int
{
    $n = 0;
    if (!empty($p['source_links'])) {
        // les lignes supprimées par ↶ ne sont plus là : on les recrée d'après le journal gardé (personne, source, page)
        $fresh = [];
        $ok = $pdo->prepare("SELECT (SELECT 1 FROM persons WHERE id=?) AND (SELECT 1 FROM sources WHERE id=?) AND NOT EXISTS (SELECT 1 FROM source_links WHERE entity_type='person' AND entity_id=? AND source_record_id=?)");
        foreach ($p['source_rows'] ?? [] as $r) {
            $ok->execute([(int) $r[0], (int) $r[1], (int) $r[0], (int) $r[1]]); if (!(int) $ok->fetchColumn()) { continue; } // fiche ou source supprimée depuis, ou déjà citée : rien en double
            $pdo->prepare("INSERT INTO source_links(entity_type, entity_id, source_record_id, page) VALUES('person', ?, ?, ?)")->execute([(int) $r[0], (int) $r[1], (string) $r[2]]);
            $fresh[] = (int) $pdo->lastInsertId(); $n++;
        }
        $p['source_links'] = $fresh;
        $pdo->prepare('UPDATE ro_undo SET payload_json=? WHERE id=?')->execute([json_encode($p, JSON_UNESCAPED_UNICODE), $undoId]);
    }
    $del = $pdo->prepare("DELETE FROM label_links WHERE label_id=? AND entity_type='person' AND entity_id=?");
    foreach ($p['unlabeled'] ?? [] as $row) { $del->execute([(int) $row['label_id'], (int) $row['entity_id']]); $n += $del->rowCount(); }
    return $n;
}

/** avant d'enregistrer le ↶ : de quoi refaire les sources (↷) */
function rt4_undo_payload(PDO $pdo, array $undo): array
{
    if (!empty($undo['source_links'])) {
        $rows = [];
        foreach (array_chunk(array_map('intval', $undo['source_links']), 400) as $ch) {
            foreach ($pdo->query('SELECT entity_id, source_record_id, page FROM source_links WHERE id IN (' . implode(',', $ch) . ')') as $r) { $rows[] = [(int) $r['entity_id'], (int) $r['source_record_id'], (string) $r['page']]; }
        }
        $undo['source_rows'] = $rows;
    }
    return $undo;
}

/* ═════════════ 📄 les recettes dans un fichier : les numéros de la base remplacés par des noms ═════════════ */

function rt4_steps_to_names(PDO $pdo, array $steps): array
{
    foreach ($steps as &$s) {
        if ($s['op'] === 'source_attach' && $s['params']['source']) { $q = $pdo->prepare('SELECT title FROM sources WHERE id=?'); $q->execute([$s['params']['source']]); $s['params']['source_title'] = (string) $q->fetchColumn(); $s['params']['source'] = 0; }
        if ($s['op'] === 'event_type') {
            foreach (['from', 'to'] as $k) { if ($s['params'][$k]) { $t = rt4_type($pdo, (int) $s['params'][$k], ''); $s['params'][$k . '_label'] = (string) ($t['label'] ?? ''); $s['params'][$k] = 0; } }
        }
    }
    unset($s);
    return $steps;
}

function rt4_steps_from_names(PDO $pdo, array $steps, array &$missing): array
{
    foreach ($steps as &$s) {
        if (!is_array($s)) { continue; }
        $op = (string) ($s['op'] ?? ''); $p = is_array($s['params'] ?? null) ? $s['params'] : [];
        if ($op === 'source_attach') {
            $q = $pdo->prepare('SELECT id FROM sources WHERE title=? COLLATE NOCASE ORDER BY id LIMIT 1'); $q->execute([rt4_txt($p['source_title'] ?? '', 200)]);
            $id = (int) $q->fetchColumn(); if (!$id) { $missing[] = 'la source « ' . rt4_txt($p['source_title'] ?? '?', 60) . ' »'; }
            $s['params']['source'] = $id;
        }
        if ($op === 'event_type') {
            foreach (['from', 'to'] as $k) { $t = rt4_type($pdo, 0, rt4_txt($p[$k . '_label'] ?? '', 120)); if (!$t) { $missing[] = 'type d’événement « ' . rt4_txt($p[$k . '_label'] ?? '?', 60) . ' »'; } $s['params'][$k] = (int) ($t['id'] ?? 0); }
        }
    }
    unset($s);
    return $steps;
}

/* ═════════════ ⚙️ Traitements par lot de fichiers : le texte lu (OCR) ajouté à la transcription ═════════════ */

function rt4_ocr_append(PDO $pdo, array $data): array
{
    $id = safe_int($data['media_id'] ?? 0);
    $text = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string) ($data['text'] ?? '')) ?? '');
    if (!$id) { throw new LcndaBadInput('Média manquant.'); }
    if ($text === '') { return ['undo_id' => 0, 'added' => 0]; }
    $text = mb_substr($text, 0, 100000);
    $s = $pdo->prepare('SELECT title, transcription FROM media WHERE id=?'); $s->execute([$id]);
    $m = $s->fetch(PDO::FETCH_ASSOC);
    if (!$m) { throw new LcndaBadInput('Média introuvable.'); }
    $before = (string) ($m['transcription'] ?? '');
    $after = $before . (trim($before) !== '' ? "\n\n— Texte lu par l’OCR (à relire) —\n" : '') . $text;
    if (mb_strlen($after) > 500000) { throw new LcndaBadInput('La transcription de ce média est déjà très longue : le texte lu n’a pas été ajouté.'); }
    $pdo->prepare('UPDATE media SET transcription=? WHERE id=?')->execute([$after, $id]);
    $undo = ro_undo_save($pdo, 'replace', 'Texte lu (OCR) : ' . mb_substr((string) ($m['title'] ?: 'document'), 0, 80), ['changes' => [['t' => 'media', 'c' => 'transcription', 'id' => $id, 'before' => $before, 'after' => $after]]]);
    log_change($pdo, 'media', $id, 'transcription', 'Texte lu par l’OCR ajouté à « ' . mb_substr((string) ($m['title'] ?: 'document'), 0, 80) . ' »', ['transcription' => $before], ['transcription' => $after]);
    return ['undo_id' => $undo, 'added' => mb_strlen($text)];
}
