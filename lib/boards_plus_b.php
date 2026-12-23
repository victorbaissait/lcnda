<?php
declare(strict_types=1);

/**
 * 🧩 Tableaux, la suite — partie B (docs/design/tableaux-plus.html, cartes 4-5, 12-17), côté serveur de assets/js/heritage-boards-plus-b.js.
 *  4 🧵 fil qui calcule : la vraie parenté entre deux fiches posées (qm_kinship de lib/question_more.php, chemin cpb_path de lib/champs_plus_b.php),
 *    les alliances (beau-frère, belle-mère…), « aucune parenté trouvée » ;
 *  5 🔍 points communs entre les fiches posées : même témoin, parrain / marraine, maison (adresse), lieu, date, métier ; les ✗ sont retenus par tableau ;
 *    vivants et fiches confidentielles jamais fouillés ;
 * 12-13 ⚙️ modèles de tableaux gardés dans la généalogie (table board_templates) : les miens, et pour les modèles fournis : modifié / caché ;
 *    reprise des « mes modèles » de l'ancien réglage (localStorage) sans rien perdre ; un tableau ouvert « en mode modèle » ;
 * 14 🎤 notes pour moi et minutes par étape, temps prévu (table board_present) : jamais dans un export du tableau ;
 * 16 ↗ notes ❓ et lignes ☐ versées dans l'enquête du tableau (table board_leads : rien n'est versé deux fois) ;
 * 17 🔔 la fiche posée a changé : ce qu'elle disait quand on l'a posée (table board_person_snaps), comparé à l'arbre.
 * GET api.php?action=bpb_…, POST action=bpb_… Les tables sont créées à la première écriture (jamais par une lecture).
 * Consultation (kiosque, invités du réseau) : lecture seule ; rien sur les vivants ni les fiches confidentielles.
 * Essai : tests/test-boards-plus-b.js
 */

function bpb_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function bpb_has(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    return (bool) $s->fetchColumn();
}
/** les tables (seulement dans une écriture) */
function bpb_schema(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS board_templates (id INTEGER PRIMARY KEY AUTOINCREMENT, tkey TEXT NOT NULL UNIQUE, kind TEXT NOT NULL DEFAULT 'mine',
        name TEXT NOT NULL DEFAULT '', icon TEXT NOT NULL DEFAULT '⭐', hint TEXT NOT NULL DEFAULT '', ask TEXT NOT NULL DEFAULT '', base TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '', hidden INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0, legacy_id TEXT NOT NULL DEFAULT '', edit_board INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS board_person_snaps (board_id INTEGER NOT NULL, item TEXT NOT NULL, person_id INTEGER NOT NULL, snap_json TEXT NOT NULL DEFAULT '{}',
        mute TEXT NOT NULL DEFAULT '', placed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (board_id, item))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS board_common_refused (board_id INTEGER NOT NULL, fkey TEXT NOT NULL, PRIMARY KEY (board_id, fkey))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS board_present (board_id INTEGER NOT NULL, step TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', minutes INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (board_id, step))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS board_leads (board_id INTEGER NOT NULL, item_key TEXT NOT NULL, investigation_id INTEGER NOT NULL, inv_item_id INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (board_id, item_key, investigation_id))");
    $done = true;
}

/* ═════════ personnes ═════════ */
/** les fiches lues (nom, sexe, vivant, confidentiel) */
function bpb_people(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids), static fn($i) => $i > 0)));
    if (!$ids) { return []; }
    $out = [];
    foreach ($pdo->query('SELECT id, first_name, last_name, gender, living_status, COALESCE(is_private,0) AS is_private, COALESCE(occupation,\'\') AS occupation FROM persons WHERE id IN (' . implode(',', array_slice($ids, 0, 2000)) . ')') as $r) {
        $out[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => trim(preg_replace('/\s+/', ' ', $r['first_name'] . ' ' . $r['last_name'])) ?: 'Sans nom', 'first' => (string) $r['first_name'],
            'gender' => (string) $r['gender'], 'living' => $r['living_status'] === 'living', 'private' => !empty($r['is_private']), 'occupation' => (string) $r['occupation']];
    }
    return $out;
}
/** fouillée ? (ni vivante, ni confidentielle) */
function bpb_open(array $p): bool { return empty($p['living']) && empty($p['private']); }

/* ═════════ 4 🧵 la parenté entre deux fiches ═════════ */
function bpb_kin_word(int $a, int $b, string $ga, string $gb, bool $half): string
{
    $demi = $half ? 'demi-' : '';
    if ($a === $b && $a === 1) { return $ga === 'female' && $gb === 'female' ? "{$demi}sœurs" : ($ga === 'male' && $gb === 'male' ? "{$demi}frères" : "{$demi}frère et sœur"); }
    if ($a === $b && $a >= 2) {
        $f = $ga === 'female' && $gb === 'female'; $c = $f ? 'cousines' : 'cousins'; $e = $f ? 'es' : 's'; $deg = $a - 1;
        return $demi . match ($deg) { 1 => "{$c} germain{$e}", 2 => "{$c} issu{$e} de germains", 3 => "{$c} issu{$e} d’issus de germains", default => "{$c} au " . ($deg + 1) . 'e degré' };
    }
    return '';
}
/** « Jean ← Pierre MAZAUD ← Antoine MAZAUD → Jeanne MAZAUD → Louis » : flèche ← vers un parent, → vers un enfant, ⚭ un conjoint */
function bpb_path_text(PDO $pdo, array $steps, array $commons = []): string
{
    if (!$steps) { return ''; }
    $pp = bpb_people($pdo, array_merge(array_map(static fn($s) => (int) $s[0], $steps), $commons));
    $hid = static fn(int $id) => bpb_kiosk() && isset($pp[$id]) && !bpb_open($pp[$id]);
    $nm = static fn(int $id) => $hid($id) ? 'une personne' : ($pp[$id]['name'] ?? '?');
    $out = '';
    foreach ($steps as $i => [$id, $rel]) {
        $name = $nm((int) $id);
        // l'ancêtre commun : « Antoine MAZAUD & Marguerite LACOMBE » quand le couple l'est
        if ($commons && in_array((int) $id, $commons, true) && count($commons) > 1) { $o = array_values(array_diff($commons, [(int) $id]))[0] ?? 0; if ($o) { $name .= ' & ' . $nm($o); } }
        $out .= $name;
        if ($i < count($steps) - 1) { $out .= str_contains($rel, 'fils de') || str_contains($rel, 'fille de') || str_contains($rel, 'enfant de') ? ' ← ' : (str_contains($rel, 'père de') || str_contains($rel, 'mère de') || str_contains($rel, 'parent de') ? ' → ' : ' ⚭ '); }
    }
    return $out;
}
/** la parenté : ['label' => mot, 'path' => chemin, 'how' => blood|alliance|spouse|same|none] (ce que B est pour A quand le mot n'est pas commun aux deux) */
function bpb_kin(PDO $pdo, int $a, int $b): array
{
    if ($a <= 0 || $b <= 0) { throw new LcndaBadInput('Deux fiches, s’il te plaît.'); }
    if ($a === $b) { return ['how' => 'same', 'label' => 'la même personne', 'path' => '']; }
    $pp = bpb_people($pdo, [$a, $b]);
    if (!isset($pp[$a], $pp[$b])) { return ['how' => 'none', 'label' => '', 'path' => '']; }
    if (bpb_kiosk() && (!bpb_open($pp[$a]) || !bpb_open($pp[$b]))) { return ['how' => 'hidden', 'label' => '', 'path' => '']; }
    if (!function_exists('qm_kinship')) { require_once __DIR__ . '/question_more.php'; }
    if (!function_exists('cpb_path')) { require_once __DIR__ . '/champs_plus_b.php'; }
    $ga = $pp[$a]['gender']; $gb = $pp[$b]['gender'];
    $k = qm_kinship($pdo, $b, $a); // ce que B est pour A
    if ($k) {
        $ka = (int) $k['a']; $kb = (int) $k['b']; $half = !empty($k['half']);
        $word = bpb_kin_word($ka, $kb, $gb, $ga, $half);
        if ($word === '') { $word = preg_replace('/^(le |la |l’)/u', '', qm_kin_label($ka, $kb, $gb, $half)) . ' ' . qm_de($pp[$a]['first'] !== '' ? $pp[$a]['first'] : $pp[$a]['name']); }
        $path = cpb_path($pdo, $a, $b, false);
        return ['how' => 'blood', 'label' => $word, 'path' => bpb_path_text($pdo, $path['steps'] ?? [], array_map('intval', $k['commons'] ?? [])), 'civil' => $ka + $kb];
    }
    // alliances : conjoints, beaux-frères, beaux-parents ; sinon « par alliance » avec le chemin
    $sp = static function (int $x) use ($pdo): array { $s = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=?'); $s->execute([$x, $x]); $o = []; foreach ($s->fetchAll(PDO::FETCH_NUM) as [$p, $q]) { $y = (int) $p === $x ? (int) $q : (int) $p; if ($y) { $o[] = $y; } } return array_values(array_unique($o)); };
    if (in_array($b, $sp($a), true)) { return ['how' => 'spouse', 'label' => $ga === 'male' && $gb === 'female' || $ga === 'female' && $gb === 'male' ? 'époux et épouse' : 'conjoints', 'path' => bpb_path_text($pdo, [[$a, 'conjoint de'], [$b, '']])]; }
    $inLaw = static function (int $x, int $y, string $gy) use ($pdo, $sp): string { // y est le beau-… de x par le conjoint de x, ou x par le conjoint de y
        foreach ($sp($x) as $z) { $k2 = qm_kinship($pdo, $y, $z); if ($k2 && (int) $k2['a'] === 1 && (int) $k2['b'] === 1) { return $gy === 'female' ? 'belle-sœur' : 'beau-frère'; } if ($k2 && (int) $k2['a'] === 0 && (int) $k2['b'] === 1) { return $gy === 'female' ? 'belle-mère' : 'beau-père'; } }
        foreach ($sp($y) as $z) { $k2 = qm_kinship($pdo, $z, $x); if ($k2 && (int) $k2['a'] === 1 && (int) $k2['b'] === 1) { return $gy === 'female' ? 'belle-sœur' : 'beau-frère'; } if ($k2 && (int) $k2['a'] === 1 && (int) $k2['b'] === 0) { return $gy === 'female' ? 'belle-fille' : 'gendre'; } }
        return '';
    };
    $w = $inLaw($a, $b, $gb);
    $path = cpb_path($pdo, $a, $b, true);
    if ($w !== '' || ($path['how'] ?? '') === 'any') {
        return ['how' => 'alliance', 'label' => $w !== '' ? $w . ' ' . qm_de($pp[$a]['first'] !== '' ? $pp[$a]['first'] : $pp[$a]['name']) : 'parents par alliance', 'path' => bpb_path_text($pdo, $path['steps'] ?? [])];
    }
    // le plus proche : combien de générations connues de chaque côté
    $ga0 = count(qm_ancestors($pdo, $a, 12)) - 1; $gb0 = count(qm_ancestors($pdo, $b, 12)) - 1;
    return ['how' => 'none', 'label' => '', 'path' => '', 'known' => [$ga0, $gb0]];
}

/* ═════════ 5 🔍 points communs ═════════ */
const BPB_CRIT = ['temoin', 'parrain', 'maison', 'lieu', 'date', 'metier'];
function bpb_norm(string $s): string { $s = mb_strtolower(trim(preg_replace('/\s+/u', ' ', $s))); return function_exists('ascii_fold') ? ascii_fold($s) : $s; }
function bpb_common(PDO $pdo, array $q): array
{
    $board = safe_int($q['board_id'] ?? 0);
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', (string) ($q['ids'] ?? ''))), static fn($i) => $i > 0))), 0, 300);
    $crit = array_values(array_intersect(BPB_CRIT, explode(',', (string) ($q['crit'] ?? 'temoin,parrain,maison'))));
    if (bpb_kiosk()) { return ['findings' => [], 'kiosk' => true]; }
    $pp = bpb_people($pdo, $ids);
    $ids = array_values(array_filter($ids, static fn($i) => isset($pp[$i]) && bpb_open($pp[$i]))); // vivants et confidentiels : jamais fouillés
    if (count($ids) < 2 || !$crit) { return ['findings' => [], 'searched' => count($ids)]; }
    $in = implode(',', $ids);
    // les événements de chaque fiche (les siens et ceux de ses couples)
    $evs = $pdo->query("SELECT e.id, e.person_id AS pid, e.date_text, e.year, e.place_id, COALESCE(e.address,'') AS address, t.label, pl.name AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id IN ($in)
        UNION ALL SELECT e.id, CASE WHEN f.partner1_id IN ($in) THEN f.partner1_id ELSE f.partner2_id END, e.date_text, e.year, e.place_id, COALESCE(e.address,''), t.label, pl.name FROM events e JOIN families f ON f.id=e.family_id JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE f.partner1_id IN ($in) OR f.partner2_id IN ($in)")->fetchAll(PDO::FETCH_ASSOC);
    $what = static fn(array $e) => trim(mb_strtolower((string) $e['label']) . ($e['year'] ? ', ' . $e['year'] : ''));
    $groups = []; // fkey => [crit, valeur montrée, [pid => ce qui le relie]]
    $add = static function (string $c, string $k, string $label, int $pid, string $why) use (&$groups) { $g = &$groups[$c . ':' . $k]; $g ??= [$c, $label, []]; $g[2][$pid] ??= $why; };
    if (array_intersect(['temoin', 'parrain'], $crit) && bpb_has($pdo, 'event_witnesses') && $evs) {
        $byEv = []; foreach ($evs as $e) { $byEv[(int) $e['id']][] = $e; }
        $w = $pdo->query('SELECT event_id, person_id, note FROM event_witnesses WHERE event_id IN (' . implode(',', array_keys($byEv)) . ')')->fetchAll(PDO::FETCH_ASSOC);
        $wp = bpb_people($pdo, array_column($w, 'person_id'));
        foreach ($w as $r) {
            $x = (int) $r['person_id']; if (!isset($wp[$x]) || !bpb_open($wp[$x])) { continue; }
            $c = preg_match('/parrain|marraine/i', (string) $r['note']) ? 'parrain' : 'temoin'; if (!in_array($c, $crit, true)) { continue; }
            foreach ($byEv[(int) $r['event_id']] as $e) {
                if ((int) $e['pid'] === $x) { continue; }
                $add($c, (string) $x, $wp[$x]['name'], (int) $e['pid'], $what($e));
                if (in_array($x, $ids, true)) { $add($c, (string) $x, $wp[$x]['name'], $x, $c === 'parrain' ? 'parrain ou marraine' : 'témoin'); } // le témoin est lui-même posé
            }
        }
    }
    foreach ($evs as $e) {
        $pid = (int) $e['pid'];
        if (in_array('maison', $crit, true) && trim((string) $e['address']) !== '') { $add('maison', bpb_norm((string) $e['address']), trim((string) $e['address']), $pid, $what($e)); }
        if (in_array('lieu', $crit, true) && (int) $e['place_id']) { $add('lieu', (string) (int) $e['place_id'], (string) $e['place'], $pid, $what($e)); }
        // une date précise (le jour) seulement : « 1868 » seul ferait trop de bruit
        if (in_array('date', $crit, true) && preg_match('/\b\d{1,2}\b.*\b\d{4}\b|^\d{4}-\d{2}-\d{2}/u', (string) $e['date_text'])) { $add('date', bpb_norm((string) $e['date_text']), (string) $e['date_text'], $pid, $what($e)); }
    }
    if (in_array('maison', $crit, true) && bpb_has($pdo, 'census_members')) {
        foreach ($pdo->query("SELECT m.person_id AS pid, r.address, r.year FROM census_members m JOIN census_records r ON r.id=m.census_id WHERE m.person_id IN ($in) AND TRIM(COALESCE(r.address,''))<>''") as $r) { $add('maison', bpb_norm((string) $r['address']), trim((string) $r['address']), (int) $r['pid'], 'recensement ' . $r['year']); }
    }
    if (in_array('metier', $crit, true)) {
        foreach ($ids as $pid) { $o = bpb_norm($pp[$pid]['occupation']); if ($o === '') { continue; } $k = preg_replace('/(es|e|s)$/', '', $o); $add('metier', $k, $pp[$pid]['occupation'], $pid, $pp[$pid]['occupation']); }
    }
    $refused = [];
    if ($board && bpb_has($pdo, 'board_common_refused')) { $s = $pdo->prepare('SELECT fkey FROM board_common_refused WHERE board_id=?'); $s->execute([$board]); $refused = array_flip($s->fetchAll(PDO::FETCH_COLUMN)); }
    $out = [];
    foreach ($groups as [$c, $label, $who]) {
        if (count($who) < 2) { continue; }
        ksort($who); $key = $c . ':' . substr(sha1($label . '|' . implode(',', array_keys($who))), 0, 16);
        if (isset($refused[$key])) { continue; }
        $out[] = ['key' => $key, 'crit' => $c, 'label' => $label, 'people' => array_map(static fn($pid, $why) => ['id' => $pid, 'name' => $pp[$pid]['name'] ?? '', 'why' => $why], array_keys($who), $who)];
        if (count($out) >= 120) { break; }
    }
    usort($out, static fn($x, $y) => array_search($x['crit'], BPB_CRIT, true) <=> array_search($y['crit'], BPB_CRIT, true));
    return ['findings' => $out, 'searched' => count($ids), 'refused' => count($refused)];
}
function bpb_common_refuse(PDO $pdo, array $d): array
{
    $board = safe_int($d['board_id'] ?? 0); $keys = array_slice(array_filter(array_map(static fn($k) => preg_match('/^[a-z]{3,10}:[0-9a-f]{16}$/', (string) $k) ? (string) $k : '', (array) ($d['keys'] ?? [])), 'strlen'), 0, 200);
    if (!$board || !$keys) { throw new LcndaBadInput('Rien à retenir.'); }
    bpb_schema($pdo);
    $st = $pdo->prepare(!empty($d['undo']) ? 'DELETE FROM board_common_refused WHERE board_id=? AND fkey=?' : 'INSERT OR IGNORE INTO board_common_refused(board_id, fkey) VALUES(?,?)');
    foreach ($keys as $k) { $st->execute([$board, $k]); }
    return ['ok' => true, 'n' => count($keys)];
}

/* ═════════ 17 🔔 la fiche posée a changé ═════════ */
/** ce qu'une fiche dit (ce qui compte pour un tableau) */
function bpb_snap_of(PDO $pdo, array $ids): array
{
    $data = board_people($pdo, $ids);
    $rel = []; foreach ($data as $d) { $rel = array_merge($rel, $d['parents'], array_column($d['partners'], 'id')); }
    $names = bpb_people($pdo, $rel);
    $brief = static fn($e) => $e ? trim(trim((string) ($e['date'] ?? '')) . ((string) ($e['place'] ?? '') !== '' ? ', ' . $e['place'] : ''), ', ') : '';
    $out = [];
    foreach ($data as $id => $d) {
        $out[(int) $id] = ['name' => (string) $d['name'], 'birth' => $brief($d['birth']), 'death' => $brief($d['death']),
            'parents' => implode(' & ', array_map(static fn($p) => $names[$p]['name'] ?? '?', $d['parents'])), 'partners' => implode(' · ', array_map(static fn($p) => $names[(int) $p['id']]['name'] ?? '?', $d['partners'])),
            'occupation' => (string) $d['occupation'], 'children' => (string) count($d['children'])];
    }
    return $out;
}
function bpb_hash(array $s): string { return substr(sha1((string) json_encode($s, JSON_UNESCAPED_UNICODE)), 0, 16); }
function bpb_changes(PDO $pdo, array $q): array
{
    $board = safe_int($q['board_id'] ?? 0);
    if (!$board || bpb_kiosk() || !bpb_has($pdo, 'board_person_snaps')) { return ['snaps' => (object) [], 'changed' => []]; }
    $s = $pdo->prepare('SELECT item, person_id, snap_json, mute, placed_at FROM board_person_snaps WHERE board_id=?'); $s->execute([$board]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    $now = bpb_snap_of($pdo, array_column($rows, 'person_id'));
    $snaps = []; $changed = [];
    foreach ($rows as $r) {
        $pid = (int) $r['person_id']; $old = json_decode((string) $r['snap_json'], true) ?: []; $cur = $now[$pid] ?? null;
        $snaps[(string) $r['item']] = $pid;
        if (!$cur) { continue; }
        $h = bpb_hash($cur); if ($h === bpb_hash($old) || $h === (string) $r['mute']) { continue; }
        $diff = [];
        foreach (['name' => 'Nom', 'birth' => 'Naissance', 'death' => 'Décès', 'parents' => 'Parents', 'partners' => 'Conjoint', 'occupation' => 'Métier', 'children' => 'Enfants'] as $k => $l) { if ((string) ($old[$k] ?? '') !== (string) ($cur[$k] ?? '')) { $diff[] = ['field' => $k, 'label' => $l, 'before' => (string) ($old[$k] ?? ''), 'now' => (string) ($cur[$k] ?? '')]; } }
        $u = $pdo->prepare('SELECT MAX(updated_at) FROM (SELECT updated_at FROM persons WHERE id=? UNION ALL SELECT updated_at FROM events WHERE person_id=?)'); $u->execute([$pid, $pid]);
        $changed[] = ['item' => (string) $r['item'], 'person_id' => $pid, 'name' => $cur['name'], 'placed_at' => (string) $r['placed_at'], 'changed_at' => (string) ($u->fetchColumn() ?: ''), 'diff' => $diff, 'hash' => $h];
    }
    return ['snaps' => (object) $snaps, 'changed' => $changed];
}
/** les fiches posées sans « ce qu'elle disait » : gardé maintenant */
function bpb_snap(PDO $pdo, array $d): array
{
    $board = safe_int($d['board_id'] ?? 0); $cards = array_slice(is_array($d['cards'] ?? null) ? $d['cards'] : [], 0, 500);
    if (!$board) { throw new LcndaBadInput('Tableau inconnu.'); }
    $pairs = []; foreach ($cards as $c) { $it = preg_replace('/[^a-z0-9_-]/i', '', (string) ($c['item'] ?? '')); $pid = safe_int($c['person_id'] ?? 0); if ($it !== '' && $pid) { $pairs[$it] = $pid; } }
    if (!$pairs) { return ['added' => 0]; }
    bpb_schema($pdo);
    $now = bpb_snap_of($pdo, array_values($pairs)); $n = 0;
    $st = $pdo->prepare('INSERT INTO board_person_snaps(board_id, item, person_id, snap_json) VALUES(?,?,?,?) ON CONFLICT(board_id, item) DO UPDATE SET person_id=excluded.person_id, snap_json=excluded.snap_json, mute=\'\' WHERE board_person_snaps.person_id<>excluded.person_id');
    foreach ($pairs as $it => $pid) { if (!isset($now[$pid])) { continue; } $st->execute([$board, $it, $pid, json_encode($now[$pid], JSON_UNESCAPED_UNICODE)]); $n += $st->rowCount(); }
    return ['added' => $n];
}
/** ⟳ mettre à jour (ce qu'elle dit maintenant), ✓ garder comme avant (ne plus prévenir), ↶ remettre (l'ancien) */
function bpb_snap_set(PDO $pdo, array $d): array
{
    $board = safe_int($d['board_id'] ?? 0); $item = preg_replace('/[^a-z0-9_-]/i', '', (string) ($d['item'] ?? '')); $mode = (string) ($d['mode'] ?? '');
    if (!$board || $item === '' || !in_array($mode, ['update', 'mute', 'restore'], true)) { throw new LcndaBadInput('Demande incomplète.'); }
    bpb_schema($pdo);
    $s = $pdo->prepare('SELECT person_id, snap_json, mute FROM board_person_snaps WHERE board_id=? AND item=?'); $s->execute([$board, $item]); $row = $s->fetch(PDO::FETCH_ASSOC);
    if (!$row) { throw new LcndaBadInput('L’app ne suit pas les changements de cette fiche.'); }
    $before = ['snap' => (string) $row['snap_json'], 'mute' => (string) $row['mute']];
    if ($mode === 'restore') {
        $snap = is_string($d['snap'] ?? null) && strlen($d['snap']) < 20000 && is_array(json_decode($d['snap'], true)) ? $d['snap'] : $row['snap_json'];
        $pdo->prepare('UPDATE board_person_snaps SET snap_json=?, mute=? WHERE board_id=? AND item=?')->execute([$snap, mb_substr((string) ($d['mute'] ?? ''), 0, 40), $board, $item]);
        return ['ok' => true];
    }
    $cur = bpb_snap_of($pdo, [(int) $row['person_id']])[(int) $row['person_id']] ?? null;
    if (!$cur) { throw new LcndaBadInput('La fiche n’existe plus.'); }
    if ($mode === 'update') { $pdo->prepare('UPDATE board_person_snaps SET snap_json=?, mute=\'\' WHERE board_id=? AND item=?')->execute([json_encode($cur, JSON_UNESCAPED_UNICODE), $board, $item]); }
    else { $pdo->prepare('UPDATE board_person_snaps SET mute=? WHERE board_id=? AND item=?')->execute([bpb_hash($cur), $board, $item]); }
    return ['ok' => true, 'before' => $before];
}

/* ═════════ 12-13 ⚙️ modèles de tableaux ═════════ */
const BPB_BUILTIN = ['blank', 'clues', 'mind', 'timeline', 'family', 'life', 'cousins', 'hyp', 'photo', 'migr', 'plan', 'homonyms', 'puzzle'];
function bpb_tpl_row(array $r): array
{
    $data = json_decode((string) $r['data_json'], true);
    return ['id' => (int) $r['id'], 'tkey' => (string) $r['tkey'], 'kind' => (string) $r['kind'], 'name' => (string) $r['name'], 'icon' => (string) $r['icon'], 'hint' => (string) $r['hint'],
        'ask' => (string) $r['ask'], 'base' => (string) $r['base'], 'data' => is_array($data) ? $data : null, 'hidden' => !empty($r['hidden']), 'deleted' => !empty($r['deleted']),
        'legacy_id' => (string) $r['legacy_id'], 'edit_board' => (int) $r['edit_board'], 'updated_at' => (string) $r['updated_at']];
}
function bpb_tpl_list(PDO $pdo): array
{
    if (!bpb_has($pdo, 'board_templates')) { return ['templates' => [], 'legacy' => []]; }
    $rows = array_map('bpb_tpl_row', $pdo->query('SELECT * FROM board_templates ORDER BY kind, id')->fetchAll(PDO::FETCH_ASSOC));
    return ['templates' => array_values(array_filter($rows, static fn($r) => !$r['deleted'])), 'legacy' => array_values(array_filter(array_map(static fn($r) => $r['legacy_id'], $rows), 'strlen'))];
}
/** le contenu d'un modèle, nettoyé comme un tableau (lib/boards.php) */
function bpb_tpl_data(mixed $raw): ?array
{
    if (!is_array($raw)) { return null; }
    $items = array_values(array_filter(array_map(static fn($it) => is_array($it) ? board_clean_item($it) : null, array_slice(is_array($raw['items'] ?? null) ? $raw['items'] : [], 0, 3000))));
    $bg = function_exists('board_fond_bg') ? board_fond_bg($raw['bg'] ?? '') : (in_array($raw['bg'] ?? '', ['dots', 'grid', 'lines', 'plain', 'paper', 'dark', 'cork', 'custom'], true) ? (string) $raw['bg'] : 'dots'); // 🧩 lib/boards_fonds.php
    $out = ['items' => $items, 'bg' => $bg, 'bgColor' => preg_match('/^#[0-9a-f]{6}$/i', (string) ($raw['bgColor'] ?? '')) ? (string) $raw['bgColor'] : '', 'bgPattern' => in_array($raw['bgPattern'] ?? '', ['', 'dots', 'grid', 'lines'], true) ? (string) ($raw['bgPattern'] ?? '') : ''];
    if (function_exists('board_fond_clean') && ($bf = board_fond_clean($raw['bgFond'] ?? null, $bg))) { $out['bgFond'] = $bf; }
    if (strlen((string) json_encode($out)) > 3000000) { throw new LcndaBadInput('Modèle trop lourd.'); }
    return $out;
}
function bpb_tpl_save(PDO $pdo, array $d): array
{
    bpb_schema($pdo);
    $id = safe_int($d['id'] ?? 0); $tkey = (string) ($d['tkey'] ?? '');
    $f = ['name' => mb_substr(safe_text($d['name'] ?? ''), 0, 60), 'icon' => mb_substr(safe_text($d['icon'] ?? '⭐'), 0, 4) ?: '⭐', 'hint' => mb_substr(safe_text($d['hint'] ?? ''), 0, 120),
        'ask' => in_array($d['ask'] ?? '', ['', 'person', 'two'], true) ? (string) $d['ask'] : '', 'base' => in_array($d['base'] ?? '', BPB_BUILTIN, true) ? (string) $d['base'] : ''];
    $hasData = array_key_exists('data', $d); $data = $hasData && $d['data'] !== null ? bpb_tpl_data($d['data']) : null;
    if (in_array($tkey, BPB_BUILTIN, true)) { // un modèle fourni : changé, caché, remis comme à l'origine
        $pdo->prepare("INSERT OR IGNORE INTO board_templates(tkey, kind) VALUES(?, 'builtin')")->execute([$tkey]);
        $sets = []; $vals = [];
        if (array_key_exists('hidden', $d)) { $sets[] = 'hidden=?'; $vals[] = !empty($d['hidden']) ? 1 : 0; }
        if ($hasData) { $sets[] = 'data_json=?'; $vals[] = $data ? json_encode($data, JSON_UNESCAPED_UNICODE) : ''; }
        foreach (['name', 'icon', 'hint'] as $k) { if (array_key_exists($k, $d)) { $sets[] = "$k=?"; $vals[] = $f[$k]; } }
        if ($sets) { $vals[] = $tkey; $pdo->prepare('UPDATE board_templates SET ' . implode(',', $sets) . ', updated_at=CURRENT_TIMESTAMP WHERE tkey=?')->execute($vals); }
        $s = $pdo->prepare('SELECT * FROM board_templates WHERE tkey=?'); $s->execute([$tkey]);
        return ['template' => bpb_tpl_row($s->fetch(PDO::FETCH_ASSOC))];
    }
    if ($f['name'] === '') { throw new LcndaBadInput('Donne un nom au modèle.'); }
    if (!$data && $f['base'] === '') { $data = ['items' => [], 'bg' => 'dots', 'bgColor' => '', 'bgPattern' => '']; }
    $legacy = mb_substr(preg_replace('/[^a-z0-9_-]/i', '', (string) ($d['legacy_id'] ?? '')), 0, 40);
    if ($id) {
        $sets = ['name=?', 'icon=?', 'hint=?', 'ask=?']; $vals = [$f['name'], $f['icon'], $f['hint'], $f['ask']];
        if ($hasData) { $sets[] = 'data_json=?'; $vals[] = $data ? json_encode($data, JSON_UNESCAPED_UNICODE) : ''; }
        if (array_key_exists('deleted', $d)) { $sets[] = 'deleted=?'; $vals[] = !empty($d['deleted']) ? 1 : 0; }
        $vals[] = $id; $pdo->prepare('UPDATE board_templates SET ' . implode(',', $sets) . ", updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind='mine'")->execute($vals);
    } else {
        $pdo->prepare("INSERT INTO board_templates(tkey, kind, name, icon, hint, ask, base, data_json, legacy_id) VALUES(?, 'mine', ?, ?, ?, ?, ?, ?, ?)")
            ->execute(['my' . bin2hex(random_bytes(5)), $f['name'], $f['icon'], $f['hint'], $f['ask'], $f['base'], $data ? json_encode($data, JSON_UNESCAPED_UNICODE) : '', $legacy]);
        $id = (int) $pdo->lastInsertId();
    }
    $s = $pdo->prepare('SELECT * FROM board_templates WHERE id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); if (!$r) { throw new LcndaBadInput('Modèle introuvable.'); }
    return ['template' => bpb_tpl_row($r)];
}
/** les « mes modèles » de l'ancien réglage : repris une seule fois chacun (même supprimés ensuite, ils ne reviennent pas) */
function bpb_tpl_migrate(PDO $pdo, array $d): array
{
    bpb_schema($pdo);
    $known = array_flip($pdo->query("SELECT legacy_id FROM board_templates WHERE legacy_id<>''")->fetchAll(PDO::FETCH_COLUMN)); $n = 0;
    foreach (array_slice(is_array($d['list'] ?? null) ? $d['list'] : [], 0, 200) as $t) {
        if (!is_array($t)) { continue; }
        $lid = mb_substr(preg_replace('/[^a-z0-9_-]/i', '', (string) ($t['id'] ?? '')), 0, 40); if ($lid === '' || isset($known[$lid])) { continue; }
        bpb_tpl_save($pdo, ['name' => $t['name'] ?? 'Mon modèle', 'icon' => $t['icon'] ?? '⭐', 'hint' => $t['hint'] ?? '', 'legacy_id' => $lid,
            'data' => ['items' => $t['items'] ?? [], 'bg' => $t['bg'] ?? 'dots', 'bgColor' => $t['bgColor'] ?? '', 'bgPattern' => $t['bgPattern'] ?? '']]);
        $known[$lid] = 1; $n++;
    }
    return ['migrated' => $n];
}
/** un tableau ouvert « en mode modèle » (✎) : lequel ; le fermer en enregistrant (ou pas) */
function bpb_tpl_editing(PDO $pdo, array $q): array
{
    $b = safe_int($q['board_id'] ?? 0);
    if (!$b || !bpb_has($pdo, 'board_templates')) { return ['template' => null]; }
    $s = $pdo->prepare('SELECT * FROM board_templates WHERE edit_board=? AND deleted=0'); $s->execute([$b]); $r = $s->fetch(PDO::FETCH_ASSOC);
    return ['template' => $r ? bpb_tpl_row($r) : null];
}
function bpb_tpl_edit(PDO $pdo, array $d): array
{
    bpb_schema($pdo);
    $tkey = (string) ($d['tkey'] ?? ''); $board = safe_int($d['board_id'] ?? 0); $op = (string) ($d['op'] ?? '');
    // un vrai tableau, et seulement lui : « annuler » ou « enregistrer » le supprime ensuite (un numéro nul toucherait tous les modèles)
    if ($board <= 0) { throw new LcndaBadInput('Tableau introuvable.'); }
    $b = $pdo->prepare('SELECT 1 FROM boards WHERE id=?'); $b->execute([$board]);
    if ($op === 'start' && !$b->fetchColumn()) { throw new LcndaBadInput('Tableau introuvable.'); }
    if ($op === 'start') {
        $s = $pdo->prepare('SELECT id FROM board_templates WHERE tkey=?'); $s->execute([$tkey]);
        if (!$s->fetchColumn()) { if (!in_array($tkey, BPB_BUILTIN, true)) { throw new LcndaBadInput('Modèle introuvable.'); } $pdo->prepare("INSERT INTO board_templates(tkey, kind) VALUES(?, 'builtin')")->execute([$tkey]); }
        $pdo->prepare('UPDATE board_templates SET edit_board=? WHERE tkey=?')->execute([$board, $tkey]);
        return ['ok' => true];
    }
    $s = $pdo->prepare('SELECT * FROM board_templates WHERE edit_board=?'); $s->execute([$board]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new LcndaBadInput('Ce tableau n’est pas un modèle en cours.'); }
    if ($op === 'save') { $data = bpb_tpl_data($d['data'] ?? null); $pdo->prepare('UPDATE board_templates SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode($data, JSON_UNESCAPED_UNICODE), (int) $r['id']]); }
    $pdo->prepare('UPDATE board_templates SET edit_board=0 WHERE id=?')->execute([(int) $r['id']]);
    if (in_array($op, ['save', 'cancel'], true)) { delete_board($pdo, ['id' => $board]); }
    $s = $pdo->prepare('SELECT * FROM board_templates WHERE id=?'); $s->execute([(int) $r['id']]);
    return ['template' => bpb_tpl_row($s->fetch(PDO::FETCH_ASSOC))];
}

/* ═════════ 14 🎤 notes pour moi ═════════ */
function bpb_present(PDO $pdo, array $q): array
{
    $b = safe_int($q['board_id'] ?? 0);
    if (!$b || !bpb_has($pdo, 'board_present')) { return ['steps' => (object) [], 'plan' => 0, 'warn' => 0]; }
    $s = $pdo->prepare('SELECT step, notes, minutes FROM board_present WHERE board_id=?'); $s->execute([$b]);
    $out = []; $plan = 0; $warn = 0;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if ($r['step'] === '__plan') { $plan = (int) $r['minutes']; $warn = (int) $r['notes']; continue; }
        $out[(string) $r['step']] = ['notes' => bpb_kiosk() ? '' : (string) $r['notes'], 'min' => (int) $r['minutes']]; // notes pour moi : jamais en consultation
    }
    return ['steps' => (object) $out, 'plan' => $plan, 'warn' => $warn];
}
function bpb_present_save(PDO $pdo, array $d): array
{
    $b = safe_int($d['board_id'] ?? 0); if (!$b) { throw new LcndaBadInput('Tableau inconnu.'); }
    bpb_schema($pdo);
    $st = $pdo->prepare('INSERT INTO board_present(board_id, step, notes, minutes) VALUES(?,?,?,?) ON CONFLICT(board_id, step) DO UPDATE SET notes=excluded.notes, minutes=excluded.minutes');
    foreach (array_slice(is_array($d['steps'] ?? null) ? $d['steps'] : [], 0, 100, true) as $k => $v) {
        $k = preg_replace('/[^a-z0-9_-]/i', '', (string) $k); if ($k === '' || !is_array($v)) { continue; }
        $st->execute([$b, $k, mb_substr(safe_text($v['notes'] ?? ''), 0, 4000), max(0, min(600, (int) ($v['min'] ?? 0)))]);
    }
    if (array_key_exists('plan', $d)) { $st->execute([$b, '__plan', (string) max(0, min(600, (int) ($d['warn'] ?? 0))), max(0, min(600, (int) $d['plan']))]); }
    return ['ok' => true];
}

/* ═════════ 16 ↗ verser dans l'enquête ═════════ */
function bpb_leads(PDO $pdo, array $q): array
{
    $b = safe_int($q['board_id'] ?? 0); $inv = safe_int($q['investigation_id'] ?? 0);
    if (!$b || !$inv || !bpb_has($pdo, 'board_leads')) { return ['sent' => []]; }
    $s = $pdo->prepare('SELECT l.item_key FROM board_leads l JOIN investigation_items i ON i.id=l.inv_item_id WHERE l.board_id=? AND l.investigation_id=?'); $s->execute([$b, $inv]);
    return ['sent' => $s->fetchAll(PDO::FETCH_COLUMN)];
}
function bpb_verser(PDO $pdo, array $d): array
{
    $b = safe_int($d['board_id'] ?? 0); $inv = safe_int($d['investigation_id'] ?? 0);
    $s = $pdo->prepare("SELECT title, owner_type, owner_id FROM boards WHERE id=?"); $s->execute([$b]); $board = $s->fetch(PDO::FETCH_ASSOC);
    if (!$board || $board['owner_type'] !== 'investigation' || (int) $board['owner_id'] !== $inv) { throw new LcndaBadInput('Ce tableau n’est pas rangé dans cette enquête.'); }
    bpb_schema($pdo);
    $sent = array_flip(bpb_leads($pdo, ['board_id' => $b, 'investigation_id' => $inv])['sent']);
    $ins = $pdo->prepare('INSERT INTO investigation_items(investigation_id, kind, title, notes, status) VALUES(?,?,?,?,?)');
    $map = $pdo->prepare('INSERT OR REPLACE INTO board_leads(board_id, item_key, investigation_id, inv_item_id) VALUES(?,?,?,?)');
    $ids = []; $leads = 0; $todos = 0;
    foreach (array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, 300) as $r) {
        $key = mb_substr(preg_replace('/[^a-z0-9_:-]/i', '', (string) ($r['key'] ?? '')), 0, 80); $title = mb_substr(trim(preg_replace('/\s+/u', ' ', safe_text($r['title'] ?? ''))), 0, 200);
        if ($key === '' || $title === '' || isset($sent[$key])) { continue; } // rien n'est versé deux fois
        $todo = ($r['kind'] ?? '') === 'todo';
        $status = $todo ? 'to_explore' : (['todo' => 'to_explore', 'ok' => 'explored', 'no' => 'closed'][(string) ($r['hyp'] ?? 'todo')] ?? 'to_explore');
        $item = preg_replace('/:.*$/', '', $key);
        $notes = '🧩 Depuis le tableau « ' . $board['title'] . ' » — ↗ #enquetes/tableaux/' . $b . '/' . $item;
        $ins->execute([$inv, $todo ? 'note' : 'lead', ($todo ? '☐ ' : '') . $title, $notes, $status]);
        $id = (int) $pdo->lastInsertId(); $map->execute([$b, $key, $inv, $id]); $ids[] = $id; $sent[$key] = 1;
        if ($todo) { $todos++; } else { $leads++; }
    }
    if ($ids) { $pdo->prepare('UPDATE investigations SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$inv]); }
    return ['ids' => $ids, 'leads' => $leads, 'todos' => $todos];
}
function bpb_verser_undo(PDO $pdo, array $d): array
{
    $b = safe_int($d['board_id'] ?? 0); $ids = array_slice(array_values(array_filter(array_map('intval', (array) ($d['ids'] ?? [])), static fn($i) => $i > 0)), 0, 300);
    if (!$b || !$ids || !bpb_has($pdo, 'board_leads')) { return ['removed' => 0]; }
    $in = implode(',', $ids);
    // seulement ce que ce tableau a versé
    $mine = $pdo->query("SELECT inv_item_id FROM board_leads WHERE board_id=$b AND inv_item_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN);
    if (!$mine) { return ['removed' => 0]; }
    $in = implode(',', array_map('intval', $mine));
    $pdo->exec("DELETE FROM investigation_items WHERE id IN ($in)"); $pdo->exec("DELETE FROM board_leads WHERE inv_item_id IN ($in)");
    return ['removed' => count($mine)];
}

/** Aiguillage (api.php, après verify_csrf et kiosk_guard) */
function bpb_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite && bpb_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être changé.'); }
        $r = match (true) {
            !$isWrite && $action === 'bpb_kin' => bpb_kin($pdo, safe_int($_GET['a'] ?? 0), safe_int($_GET['b'] ?? 0)),
            !$isWrite && $action === 'bpb_common' => bpb_common($pdo, $_GET),
            !$isWrite && $action === 'bpb_changes' => bpb_changes($pdo, $_GET),
            !$isWrite && $action === 'bpb_templates' => bpb_tpl_list($pdo),
            !$isWrite && $action === 'bpb_tpl_editing' => bpb_tpl_editing($pdo, $_GET),
            !$isWrite && $action === 'bpb_present' => bpb_present($pdo, $_GET),
            !$isWrite && $action === 'bpb_leads' => bpb_leads($pdo, $_GET),
            $isWrite && $action === 'bpb_common_refuse' => bpb_common_refuse($pdo, $payload),
            $isWrite && $action === 'bpb_snap' => bpb_snap($pdo, $payload),
            $isWrite && $action === 'bpb_snap_set' => bpb_snap_set($pdo, $payload),
            $isWrite && $action === 'bpb_tpl_save' => bpb_tpl_save($pdo, $payload),
            $isWrite && $action === 'bpb_tpl_migrate' => bpb_tpl_migrate($pdo, $payload),
            $isWrite && $action === 'bpb_tpl_edit' => bpb_tpl_edit($pdo, $payload),
            $isWrite && $action === 'bpb_present_save' => bpb_present_save($pdo, $payload),
            $isWrite && $action === 'bpb_verser' => bpb_verser($pdo, $payload),
            $isWrite && $action === 'bpb_verser_undo' => bpb_verser_undo($pdo, $payload),
            default => throw new LcndaBadInput('Action inconnue.'),
        };
        json_response($r);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (Throwable $e) {
        json_response(['error' => $e->getMessage()], 422);
    }
}
