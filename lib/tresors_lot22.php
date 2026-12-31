<?php
declare(strict_types=1);

/**
 * ✨ Trésors — lot 22 (écran : assets/js/heritage-tresors-lot22.js, -lot22b.js) : ce que les douze trésors lisent dans la base,
 * en lecture seule, déjà rangé ; rien ne part sur Internet.
 *
 *   GET  api.php?action=tresor22&what=nicknames → {rows: [{id, pid, nick, origin, src (variant|dit|memory|event), can_delete}]}
 *        (🏷 les surnoms : name_variants de sorte « nickname », « X dit Y » dans le nom, Mémoire familiale « Surnom », événement NICK)
 *   GET  what=letters  → {rows: [{id, title, type, date, year, text, file, thumb, image, people: [id], corr: [{id, name}], reply_to}]}
 *        (💌 les médias marqués « Correspondance » ; jamais une lettre scellée en consultation)
 *   GET  what=schools  → {rows: [{id, pid, kind, stype, title, school, place_id, place, from, to, date}]} (🏫 « Diplômes et formation »)
 *   GET  what=homes    → {rows: [{pid, tag, year, place_id, address}]} (🗺 résidences, recensements, adresses des événements)
 *   GET  what=notes    → {rows: [{type, id, title, text}]} (💃 les notes qui parlent de bal, de fête, de rencontre)
 *   GET  what=remedies → {rows: [{id, pid, name, ingredients, steps, region}]} (🌿 « remède de grand-mère » du bloc 🍽 Recettes et savoir-faire)
 *   GET  what=streets  → {have: {ban, lieuxdits: [dép.], dicotopo: [dép.]}, user_deps, rows: [{name, kind, commune, dep, lat, lon, surname, src, url}]}
 *        (🛣 les rues — Base Adresse Nationale des communes déjà lues —, lieux-dits — packs IGN installés —, anciens noms — DicoTopo livré)
 *   POST api.php?action=tresor22_write {op: nick_add, person_id, nick, origin} → {ok, id} (un « autre nom » de sorte surnom sur la fiche)
 *        {op: nick_delete, id} → {ok, undo} ; {op: restore, undo} (↶ Annuler, la corbeille des Trésors : tresor_trash_*)
 *
 * En consultation (et pour un invité du réseau local) : ni vivant ni fiche confidentielle (tresor_hidden_people), aucune écriture
 * (kiosk_guard). Tables lues seulement si elles existent (*_ensure des autres modules : rien n'est créé ici).
 */

require_once __DIR__ . '/tresors.php';

function t22_has(PDO $pdo, string $table, string $col = ''): bool
{
    static $memo = [];
    $k = $table . '.' . $col;
    if (!isset($memo[$k])) {
        $memo[$k] = $col === '' ? (bool) $pdo->query('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=' . $pdo->quote($table))->fetchColumn()
            : (bool) $pdo->query('SELECT 1 FROM pragma_table_info(' . $pdo->quote($table) . ') WHERE name=' . $pdo->quote($col))->fetchColumn();
    }
    return $memo[$k];
}

function t22_year(string $s): ?int { return preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', $s, $m) ? (int) $m[1] : null; }

/** 🏷 les surnoms */
function t22_nicknames(PDO $pdo): array
{
    $hid = tresor_hidden_people($pdo); $rows = []; $seen = [];
    $add = static function (int $pid, string $nick, string $origin, string $src, int $id = 0, bool $del = false) use (&$rows, &$seen, $hid): void {
        $nick = trim(preg_replace('/\s+/u', ' ', $nick) ?? ''); if ($pid <= 0 || $nick === '' || isset($hid[$pid])) { return; }
        $k = $pid . '|' . mb_strtolower($nick); if (isset($seen[$k])) { if ($origin !== '' && $rows[$seen[$k]]['origin'] === '') { $rows[$seen[$k]]['origin'] = mb_substr($origin, 0, 600); } return; }
        $seen[$k] = count($rows);
        $rows[] = ['id' => $id, 'pid' => $pid, 'nick' => mb_substr($nick, 0, 80), 'origin' => mb_substr(trim($origin), 0, 600), 'src' => $src, 'can_delete' => $del];
    };
    $cut = static fn(string $s): string => preg_match('/^(.*?)\s+(?:dit|dite|dits|dites|alias|surnommée?)\s+(.+)$/iu', trim($s), $m) ? trim($m[2]) : '';
    if (t22_has($pdo, 'name_variants')) {
        $note = t22_has($pdo, 'name_variants', 'source_note') ? 'source_note' : "''";
        foreach ($pdo->query("SELECT id, person_id, type, first_name, last_name, $note AS note FROM name_variants WHERE COALESCE(type,'')<>'misread' ORDER BY position, id") as $v) {
            $t = mb_strtolower((string) $v['type']);
            if (preg_match('/nick|surnom|^dit|alias|aka/u', $t)) { $add((int) $v['person_id'], trim((string) $v['first_name']) ?: trim((string) $v['last_name']), (string) $v['note'], 'variant', (int) $v['id'], $t === 'nickname'); }
            elseif (($d = $cut((string) $v['last_name'])) !== '') { $add((int) $v['person_id'], $d, (string) $v['note'], 'dit'); }
        }
    }
    foreach ($pdo->query('SELECT id, first_name, last_name FROM persons') as $p) {
        $d = $cut((string) $p['last_name']) ?: $cut((string) $p['first_name']);
        if ($d !== '') { $add((int) $p['id'], $d, '', 'dit'); }
    }
    if (t22_has($pdo, 'family_memories') && t22_has($pdo, 'family_memory_people')) {
        $origin = t22_has($pdo, 'family_memories', 'origin_text') ? 'm.origin_text' : "''";
        foreach ($pdo->query("SELECT m.title, m.content, $origin AS origin, mp.person_id FROM family_memories m JOIN family_memory_people mp ON mp.memory_id=m.id WHERE m.kind='nickname' ORDER BY m.id") as $m) {
            $add((int) $m['person_id'], (string) $m['title'], trim((string) $m['content'] . ((string) $m['origin'] !== '' ? ' (' . $m['origin'] . ')' : '')), 'memory');
        }
    }
    $priv = t22_has($pdo, 'events', 'is_private') ? ' AND COALESCE(e.is_private,0)=0' : '';
    foreach ($pdo->query("SELECT e.person_id, e.title, e.description FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='NICK' AND e.person_id IS NOT NULL$priv") as $e) {
        $t = trim((string) $e['title']); $add((int) $e['person_id'], $t !== '' ? $t : (string) $e['description'], $t !== '' ? (string) $e['description'] : '', 'event');
    }
    return ['rows' => array_slice($rows, 0, 3000)];
}

/** 💌 la correspondance */
function t22_letters(PDO $pdo): array
{
    if (!t22_has($pdo, 'media', 'correspondence_type')) { return ['rows' => []]; }
    $hid = tresor_hidden_people($pdo);
    $cj = t22_has($pdo, 'media', 'correspondent_json') ? 'm.correspondent_json' : "''";
    $rp = t22_has($pdo, 'media', 'correspondence_reply_to_media_id') ? 'm.correspondence_reply_to_media_id' : '0';
    $sealed = function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '';
    $links = []; foreach ($pdo->query("SELECT l.media_id, l.entity_id FROM media_links l JOIN media m ON m.id=l.media_id WHERE l.entity_type='person' AND m.correspondence_type<>''") as $l) { $links[(int) $l['media_id']][] = (int) $l['entity_id']; }
    $rows = [];
    foreach ($pdo->query("SELECT m.id, m.title, m.correspondence_type, m.correspondent_name, $cj AS cj, $rp AS rp, m.date_text, m.transcription, m.description, m.filename, m.thumbnail, m.media_type FROM media m WHERE m.correspondence_type<>''$sealed ORDER BY m.id LIMIT 600") as $m) {
        $id = (int) $m['id']; $people = array_values(array_unique($links[$id] ?? []));
        $corr = [];
        $j = json_decode((string) $m['cj'], true);
        if (is_array($j)) { foreach ($j as $c) { if (is_array($c)) { $corr[] = ['id' => (int) ($c['id'] ?? 0), 'name' => mb_substr(trim((string) ($c['name'] ?? '')), 0, 120)]; } } }
        elseif (trim((string) $m['correspondent_name']) !== '') { foreach (explode(',', (string) $m['correspondent_name']) as $n) { if (trim($n) !== '') { $corr[] = ['id' => 0, 'name' => mb_substr(trim($n), 0, 120)]; } } }
        $ids = array_merge($people, array_filter(array_column($corr, 'id')));
        if (array_filter($ids, static fn($x) => isset($hid[(int) $x]))) { continue; } // consultation : une lettre d'un vivant ou d'une fiche confidentielle ne sort pas
        $text = trim((string) $m['transcription']) !== '' ? (string) $m['transcription'] : (string) $m['description'];
        $rows[] = ['id' => $id, 'title' => (string) $m['title'], 'type' => (string) $m['correspondence_type'], 'date' => (string) $m['date_text'], 'year' => t22_year((string) $m['date_text']),
            'text' => mb_substr(trim($text), 0, 2400), 'file' => (string) $m['filename'], 'thumb' => (string) ($m['thumbnail'] ?: $m['filename']), 'image' => $m['media_type'] === 'image' || preg_match('/\.(png|jpe?g|gif|webp)$/i', (string) $m['filename']) === 1,
            'people' => $people, 'corr' => $corr, 'reply_to' => (int) $m['rp']];
    }
    return ['rows' => $rows];
}

/** l'identifiant d'un lieu dans les données d'une fiche (« place » : un nombre, {id}, ou un texte) → [id, nom] */
function t22_place_ref(mixed $v): array
{
    if (is_int($v) || (is_string($v) && ctype_digit($v))) { return [(int) $v, '']; }
    if (is_array($v)) { return [(int) ($v['id'] ?? $v['place_id'] ?? 0), mb_substr(trim((string) ($v['name'] ?? $v['label'] ?? $v['title'] ?? '')), 0, 120)]; }
    return [0, mb_substr(trim((string) $v), 0, 120)];
}

/** 🏫 les écoles (« 🎓 Diplômes et formation » : étapes de scolarité et diplômes) et les événements Formation / Diplôme */
function t22_schools(PDO $pdo): array
{
    $hid = tresor_hidden_people($pdo); $rows = [];
    if (t22_has($pdo, 'items')) {
        $schools = [];
        foreach ($pdo->query("SELECT id, title, place_id, data FROM items WHERE type_key='school'") as $s) {
            $d = json_decode((string) $s['data'], true) ?: []; [$pid, $pname] = t22_place_ref($d['place'] ?? null);
            $schools[(int) $s['id']] = ['title' => (string) $s['title'], 'place_id' => (int) ($s['place_id'] ?: $pid), 'place' => $pname];
        }
        foreach ($pdo->query("SELECT id, type_key, person_id, title, date_text, date_min, date_max, year, place_id, data FROM items WHERE type_key IN ('school_step','diploma') AND person_id>0 ORDER BY COALESCE(date_min, year, 9999), id LIMIT 4000") as $r) {
            $pid = (int) $r['person_id']; if (isset($hid[$pid])) { continue; }
            $d = json_decode((string) $r['data'], true) ?: []; [$plId, $plName] = t22_place_ref($d['place'] ?? null);
            $sref = $d['school'] ?? null; $sid = is_array($sref) ? (int) ($sref['id'] ?? 0) : (int) $sref; $sch = $schools[$sid] ?? null;
            $plId = (int) ($r['place_id'] ?: $plId ?: ($sch['place_id'] ?? 0)); if ($plName === '' && $sch) { $plName = $sch['place']; }
            $date = trim((string) ($d['date'] ?? $r['date_text']));
            preg_match_all('/\b(1[5-9]\d\d|20\d\d)\b/', $date, $yy); $ys = array_map('intval', $yy[1] ?? []);
            $from = $r['date_min'] !== null ? (int) $r['date_min'] : ($ys ? min($ys) : ($r['year'] !== null ? (int) $r['year'] : null));
            $to = $r['date_max'] !== null ? (int) $r['date_max'] : ($ys ? max($ys) : $from);
            if ($from !== null && $from > 3000) { $from = (int) substr((string) $from, 0, 4); } if ($to !== null && $to > 3000) { $to = (int) substr((string) $to, 0, 4); }
            $rows[] = ['id' => (int) $r['id'], 'pid' => $pid, 'kind' => (string) $r['type_key'], 'stype' => mb_substr((string) ($d['stype'] ?? ''), 0, 30), 'title' => mb_substr((string) $r['title'], 0, 160),
                'school' => $sch ? mb_substr($sch['title'], 0, 160) : '', 'place_id' => $plId, 'place' => $plName, 'from' => $from, 'to' => $to, 'date' => mb_substr($date, 0, 80), 'level' => mb_substr((string) ($d['level'] ?? ''), 0, 80)];
        }
    }
    $priv = t22_has($pdo, 'events', 'is_private') ? ' AND COALESCE(e.is_private,0)=0' : '';
    foreach ($pdo->query("SELECT e.id, e.person_id, e.year, e.place_id, e.title, e.description, e.agency, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('EDUC','GRAD') AND e.person_id IS NOT NULL$priv ORDER BY e.year, e.id LIMIT 4000") as $e) {
        $pid = (int) $e['person_id']; if (isset($hid[$pid])) { continue; }
        $title = trim((string) ($e['title'] ?: $e['agency'] ?: $e['description']));
        $rows[] = ['id' => -(int) $e['id'], 'pid' => $pid, 'kind' => $e['gedcom_tag'] === 'GRAD' ? 'diploma' : 'school_step', 'stype' => '', 'title' => mb_substr($title, 0, 160), 'school' => mb_substr(trim((string) $e['agency']), 0, 160),
            'place_id' => (int) $e['place_id'], 'place' => '', 'from' => $e['year'] !== null ? (int) $e['year'] : null, 'to' => $e['year'] !== null ? (int) $e['year'] : null, 'date' => '', 'level' => ''];
    }
    return ['rows' => $rows];
}

/** 🗺 où habitaient-ils : résidences, recensements, adresses notées sur les événements */
function t22_homes(PDO $pdo): array
{
    $hid = tresor_hidden_people($pdo); $rows = [];
    $priv = t22_has($pdo, 'events', 'is_private') ? ' AND COALESCE(e.is_private,0)=0' : '';
    foreach ($pdo->query("SELECT e.person_id, e.year, e.place_id, COALESCE(e.address,'') AS address, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id
            WHERE e.person_id IS NOT NULL AND (t.gedcom_tag IN ('RESI','CENS') OR COALESCE(e.address,'')<>'')$priv ORDER BY e.year, e.id LIMIT 20000") as $e) {
        $pid = (int) $e['person_id']; if (isset($hid[$pid])) { continue; }
        $rows[] = ['pid' => $pid, 'tag' => (string) $e['gedcom_tag'], 'year' => $e['year'] !== null ? (int) $e['year'] : null, 'place_id' => (int) $e['place_id'], 'address' => mb_substr(trim(preg_replace('/\s+/u', ' ', (string) $e['address']) ?? ''), 0, 140)];
    }
    return ['rows' => $rows];
}

/** 💃 les notes qui parlent de bal, de danse, de fête, de rencontre (personnes et couples) */
function t22_notes(PDO $pdo): array
{
    $hid = tresor_hidden_people($pdo); $rows = [];
    $fam = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    $re = '/\b(bals?|dans(e|es|é|ée|aient|ait|er)|danseu|guinguette|valse|polka|java|bourrée|mazurka|quadrille|fête|fêtes|foire|frairie|vogue|kermesse|assemblée|rencontr|noce)/iu';
    foreach ($pdo->query("SELECT id, entity_type, entity_id, title, body FROM notes WHERE entity_type IN ('person','family') ORDER BY id LIMIT 20000") as $n) {
        $txt = trim((string) $n['title'] . ' ' . (string) $n['body']); if (!preg_match($re, $txt)) { continue; }
        $ids = $n['entity_type'] === 'family' ? ($fam[(int) $n['entity_id']] ?? []) : [(int) $n['entity_id']];
        if (array_filter($ids, static fn($x) => isset($hid[$x]))) { continue; }
        $rows[] = ['type' => (string) $n['entity_type'], 'id' => (int) $n['entity_id'], 'title' => mb_substr(trim((string) $n['title']), 0, 160), 'text' => mb_substr(trim(strip_tags((string) $n['body'])), 0, 900)];
        if (count($rows) >= 400) { break; }
    }
    return ['rows' => $rows];
}

/** 🌿 les remèdes notés dans le bloc « 🍽 Recettes et savoir-faire » des fiches (sorte « remède de grand-mère ») */
function t22_remedies(PDO $pdo): array
{
    if (!t22_has($pdo, 'custom_block_defs', 'builtin') || !t22_has($pdo, 'custom_block_entries')) { return ['rows' => []]; }
    $hid = tresor_hidden_people($pdo); $rows = [];
    $del = t22_has($pdo, 'custom_block_defs', 'deleted_at') ? ' AND deleted_at IS NULL' : '';
    foreach ($pdo->query("SELECT id, fields_json FROM custom_block_defs WHERE builtin='recettes'$del") as $def) {
        $fields = json_decode((string) $def['fields_json'], true); if (!is_array($fields)) { continue; }
        $by = static function (string $type, int $nth = 0) use ($fields): string { $k = 0; foreach ($fields as $f) { if (is_array($f) && ($f['type'] ?? '') === $type) { if ($k++ === $nth) { return (string) ($f['key'] ?? ''); } } } return ''; };
        $kSort = $by('select'); $kName = $by('text'); $kWho = $by('person'); $kIng = $by('longtext'); $kSteps = $by('longtext', 1); $kRegion = $by('text', 3);
        $st = $pdo->prepare('SELECT id, person_id, data_json FROM custom_block_entries WHERE block_id=? ORDER BY person_id, position, id LIMIT 3000'); $st->execute([(int) $def['id']]);
        foreach ($st as $e) {
            $d = json_decode((string) $e['data_json'], true) ?: [];
            if (!preg_match('/rem[eè]de/iu', (string) ($d[$kSort] ?? ''))) { continue; }
            $who = $d[$kWho] ?? null; $wid = is_array($who) ? (int) ($who['id'] ?? 0) : (int) $who; $pid = $wid ?: (int) $e['person_id'];
            if (isset($hid[$pid]) || isset($hid[(int) $e['person_id']])) { continue; }
            $s = static fn($v) => mb_substr(trim(is_scalar($v) ? (string) $v : ''), 0, 3000);
            $rows[] = ['id' => (int) $e['id'], 'pid' => $pid, 'name' => mb_substr($s($d[$kName] ?? ''), 0, 160), 'ingredients' => $s($d[$kIng] ?? ''), 'steps' => $s($d[$kSteps] ?? ''), 'region' => mb_substr($s($d[$kRegion] ?? ''), 0, 120)];
        }
    }
    return ['rows' => $rows];
}

/** 🛣 les rues et les lieux qui portent un nom de la famille (données déjà installées seulement) */
function t22_streets(PDO $pdo): array
{
    require_once __DIR__ . '/lieux_patrimoine.php';
    $hid = tresor_hidden_people($pdo);
    $names = [];
    foreach ($pdo->query("SELECT id, last_name FROM persons WHERE COALESCE(last_name,'')<>''") as $p) {
        if (isset($hid[(int) $p['id']])) { continue; }
        $raw = trim(preg_replace('/\s+(dit|dite|alias)\s+.*$/iu', '', (string) $p['last_name']) ?? '');
        $k = lp_fold($raw); if (mb_strlen($k) < 4 || in_array($k, ['rue', 'route', 'place', 'chemin', 'saint', 'sainte', 'grand', 'grande', 'petit', 'petite', 'moulin', 'bois', 'pont', 'font', 'fontaine', 'croix', 'eglise', 'chateau', 'ville', 'mont', 'champ', 'pre'], true)) { continue; }
        $names[$k] ??= ['label' => mb_strtoupper($raw), 'n' => 0]; $names[$k]['n']++;
    }
    uasort($names, static fn($a, $b) => $b['n'] <=> $a['n']); $names = array_slice($names, 0, 60, true);
    $rx = $names ? '/\b(' . implode('|', array_map(static fn($k) => preg_quote($k, '/'), array_keys($names))) . ')\b/' : null;
    $rows = []; $seen = [];
    $add = static function (array $r) use (&$rows, &$seen): void { $k = $r['kind'] . '|' . lp_fold($r['name']) . '|' . $r['commune']; if (isset($seen[$k]) || count($rows) >= 800) { return; } $seen[$k] = true; $rows[] = $r; };
    $match = static function (string $s) use ($rx, $names): string { if (!$rx || !preg_match($rx, lp_fold($s), $m)) { return ''; } return $names[$m[1]]['label']; };
    $have = ['ban' => 0, 'lieuxdits' => [], 'dicotopo' => []];
    // 🏘 les rues d'aujourd'hui (Base Adresse Nationale), pour les communes déjà lues dans 🗺️ Plan des adresses
    if (t22_has($pdo, 'ban_addresses')) {
        $have['ban'] = (int) $pdo->query('SELECT COUNT(DISTINCT insee) FROM ban_addresses')->fetchColumn();
        $communes = []; if (t22_has($pdo, 'commune_contours')) { foreach ($pdo->query('SELECT insee_code, name FROM commune_contours WHERE insee_code IN (SELECT DISTINCT insee FROM ban_addresses)') as $c) { $communes[(string) $c['insee_code']] = (string) $c['name']; } }
        if ($rx) { foreach ($pdo->query('SELECT street, insee, AVG(lat) AS lat, AVG(lon) AS lon FROM ban_addresses GROUP BY insee, street_key LIMIT 200000') as $b) {
            $s = $match((string) $b['street']); if ($s === '') { continue; }
            $add(['name' => (string) $b['street'], 'kind' => 'rue', 'commune' => $communes[(string) $b['insee']] ?? (string) $b['insee'], 'dep' => substr((string) $b['insee'], 0, 2), 'lat' => (float) $b['lat'], 'lon' => (float) $b['lon'], 'surname' => $s, 'src' => 'ban', 'url' => '']);
        } }
    }
    if ($rx && t22_has($pdo, 'addr_streets')) { // les anciens noms de rues notés à la main (🗺️ Plan des adresses)
        $cols = array_column($pdo->query("SELECT name FROM pragma_table_info('addr_streets')")->fetchAll(), 'name');
        $nm = in_array('old_name', $cols, true) ? 'old_name' : (in_array('name', $cols, true) ? 'name' : '');
        if ($nm !== '') { foreach ($pdo->query("SELECT $nm AS n" . (in_array('insee', $cols, true) ? ', insee' : ", '' AS insee") . ' FROM addr_streets LIMIT 5000') as $a) { $s = $match((string) $a['n']); if ($s !== '') { $add(['name' => (string) $a['n'], 'kind' => 'ancienne rue', 'commune' => (string) $a['insee'], 'dep' => substr((string) $a['insee'], 0, 2), 'lat' => null, 'lon' => null, 'surname' => $s, 'src' => 'addr', 'url' => '']); } } }
    }
    // 🏘️ les lieux-dits (IGN BD TOPO, packs « Lieux-dits » installés dans Réglages)
    foreach (glob(lp_dir() . '/lieuxdits-*.sqlite') ?: [] as $f) {
        $dep = explode('-', basename($f, '.sqlite'), 2)[1] ?? ''; $lp = $dep !== '' ? lp_pdo("lieuxdits-$dep") : null; if (!$lp) { continue; }
        $have['lieuxdits'][] = $dep; if (!$rx) { continue; }
        foreach (array_keys($names) as $k) {
            $s = $lp->prepare('SELECT l.nom, l.nature, l.lat, l.lon, c.nom AS commune FROM lieux l LEFT JOIN communes c ON c.insee=l.insee WHERE l.cle LIKE ? LIMIT 60'); $s->execute(['%' . $k . '%']);
            foreach ($s->fetchAll() as $l) { if ($match((string) $l['nom']) === '') { continue; } $add(['name' => (string) $l['nom'], 'kind' => 'lieu-dit', 'commune' => (string) ($l['commune'] ?? ''), 'dep' => $dep, 'lat' => $l['lat'] === null ? null : (float) $l['lat'], 'lon' => $l['lon'] === null ? null : (float) $l['lon'], 'surname' => $names[$k]['label'], 'src' => 'bdtopo', 'url' => '']); }
        }
    }
    // 📜 les anciens noms (DicoTopo, livré avec l'app) des départements de la famille
    $userDeps = lp_user_deps($pdo); $covered = array_map('strval', array_keys(lp_dico_index()['deps']));
    foreach (array_slice(array_values(array_intersect($userDeps, $covered)), 0, 8) as $dep) {
        $d = lp_dico($dep); if (!$d) { continue; }
        $have['dicotopo'][] = $dep; if (!$rx) { continue; }
        foreach ($d['p'] as $p) {
            $s = $match((string) $p[1]); if ($s === '') { continue; } $c = $d['c'][(string) $p[2]] ?? null;
            $add(['name' => (string) $p[1], 'kind' => 'lieu ancien', 'commune' => (string) ($c[0] ?? ''), 'dep' => $dep, 'lat' => $c[2] ?? null, 'lon' => $c[1] ?? null, 'surname' => $s, 'src' => 'dicotopo', 'url' => LP_DICO_URL . '/places/P' . $p[0], 'desc' => mb_substr((string) $p[3], 0, 200)]);
        }
    }
    return ['have' => $have, 'user_deps' => $userDeps, 'surnames' => array_values(array_column($names, 'label')), 'rows' => $rows];
}

/** 🏷 un surnom ajouté depuis le trésor : un « autre nom » de sorte surnom sur la fiche (là où l'import GEDCOM range NICK) */
function t22_nick_add(PDO $pdo, array $p): array
{
    $pid = (int) ($p['person_id'] ?? 0); $nick = mb_substr(trim((string) ($p['nick'] ?? '')), 0, 80); $origin = mb_substr(trim((string) ($p['origin'] ?? '')), 0, 600);
    if ($nick === '') { throw new LcndaBadInput('Écris le surnom.'); }
    $ok = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $ok->execute([$pid]); if (!$ok->fetchColumn()) { throw new LcndaBadInput('Choisis la personne.'); }
    if (!t22_has($pdo, 'name_variants')) { throw new LcndaBadInput('Les autres noms ne sont pas encore prêts sur cette base.'); }
    $cols = ['person_id', 'type', 'first_name']; $vals = [$pid, 'nickname', $nick];
    if (t22_has($pdo, 'name_variants', 'source_note')) { $cols[] = 'source_note'; $vals[] = $origin; }
    if (t22_has($pdo, 'name_variants', 'position')) { $cols[] = 'position'; $vals[] = (int) $pdo->query('SELECT COALESCE(MAX(position),0)+1 FROM name_variants WHERE person_id=' . $pid)->fetchColumn(); }
    $pdo->prepare('INSERT INTO name_variants(' . implode(',', $cols) . ') VALUES(' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute($vals);
    $pdo->prepare('UPDATE persons SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$pid]);
    return ['ok' => true, 'id' => (int) $pdo->lastInsertId()];
}

function tresor22_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor22') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'nicknames' => t22_nicknames($pdo), 'letters' => t22_letters($pdo), 'schools' => t22_schools($pdo), 'homes' => t22_homes($pdo),
                'notes' => t22_notes($pdo), 'remedies' => t22_remedies($pdo), 'streets' => t22_streets($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        if ($isWrite && $action === 'tresor22_write') {
            $op = (string) ($payload['op'] ?? '');
            if ($op === 'nick_add') { json_response(t22_nick_add($pdo, $payload)); }
            if ($op === 'nick_delete') {
                $id = (int) ($payload['id'] ?? 0); $k = $pdo->prepare("SELECT person_id FROM name_variants WHERE id=? AND type='nickname'"); $k->execute([$id]); $pid = $k->fetchColumn(); $k->closeCursor();
                if ($pid === false) { throw new LcndaBadInput('Surnom introuvable.'); }
                $undo = tresor_trash_keep($pdo, 'nickname', [['name_variants', 'id', $id]]);
                $pdo->prepare('DELETE FROM name_variants WHERE id=?')->execute([$id]);
                $pdo->prepare('UPDATE persons SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([(int) $pid]);
                json_response(['ok' => true, 'undo' => $undo]);
            }
            if ($op === 'restore') { json_response(tresor_trash_restore($pdo, (string) ($payload['undo'] ?? ''))); }
            throw new LcndaBadInput('Opération inconnue.');
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
