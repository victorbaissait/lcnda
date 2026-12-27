<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📚 « Regarde là » : les registres à consulter, gardés pour chaque ancêtre (écran : assets/js/heritage-regarde-la.js, heritage-regarde-la-ui.js).
 * La liste officielle des inventaires est lue dans le navigateur (assets/data/ri-*.json.gz) : le serveur ne garde que ce que l'on choisit.
 *
 *   regarde_la (id, person_id, act « ce qui lui manque », ref = l'inventaire dans la liste ('' : ajouté à la main), title, cote, dates,
 *               service, dep, ins, url, want_from et want_to = les années cherchées, state todo | none | found, note, seen_at,
 *               neg_id = sa recherche sans résultat, created_at, updated_at)
 *
 * Clé étrangère vers persons (ON DELETE CASCADE) : la fusion de deux fiches et la corbeille des personnes suivent toutes seules.
 * Le titre, la cote et le service sont recopiés : une piste se lit même si la liste change ou n'est pas là.
 * Lecture  : rla_list &person= | &ids=1,2,3 | &all=1 → {rows, quiet, people, counts}. Ne crée rien. « quiet » : les personnes pour qui
 *            rien ne se montre (vivantes ou peut-être vivantes) ; « people » : les autres, avec leur nom.
 * Écriture : rla_write {op}. add · state · edit · remove · restore · negative (« Recherches sans résultat » d'une enquête) · negative_undo.
 * 🔒 Consultation et invités : lecture seule ; ni personne vivante ou confidentielle, ni note.
 */

const RLA_ACTS = ['birth', 'parents', 'marriage', 'contract', 'military', 'census', 'death', 'succession'];
/** les autres sujets de « L’ajouter pour » (assets/js/heritage-regarde-la.js : MORE) ; en plus, « ~texte » : un sujet écrit à la main */
const RLA_MORE = ['children', 'divorce', 'guardian', 'foundling', 'family', 'land', 'sales', 'will', 'national', 'job', 'school', 'vote', 'passport', 'church', 'hospital', 'war', 'trial', 'town', 'other'];
const RLA_STATES = ['todo', 'none', 'found'];
const RLA_MAX_PERSON = 400;  // garde-fous (pas une limite de l'écran)
const RLA_MAX_IDS = 500;
const RLA_MAX_ROWS = 5000;
const RLA_YEARS = 120;       // sans décès connu, née il y a moins de 120 ans : peut-être encore en vie

function rla_ready(PDO $pdo): bool { return db_table_exists($pdo, 'regarde_la'); }

function rla_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS regarde_la (id INTEGER PRIMARY KEY AUTOINCREMENT, person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        act TEXT NOT NULL DEFAULT '', ref TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', cote TEXT NOT NULL DEFAULT '', dates TEXT NOT NULL DEFAULT '', service TEXT NOT NULL DEFAULT '',
        dep TEXT NOT NULL DEFAULT '', ins TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '', want_from INTEGER NOT NULL DEFAULT 0, want_to INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'todo', note TEXT NOT NULL DEFAULT '', seen_at TEXT NOT NULL DEFAULT '', neg_id INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_regarde_la_person ON regarde_la(person_id)');
}

/** consultation, ou appareil invité du réseau */
function rla_guest(): bool
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { return true; }
    return function_exists('lan_device') && lan_device() !== null;
}

/** un texte de la page : sans caractère de contrôle, coupé */
function rla_str(mixed $v, int $max, bool $lines = false): string
{
    $s = preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/u', ' ', str_replace("\r\n", "\n", scalar_text($v))) ?? '';
    if (!$lines) { $s = preg_replace('/\s+/u', ' ', $s) ?? $s; }
    return mb_substr(trim($s), 0, $max);
}
function rla_url(mixed $v): string
{
    $u = rla_str($v, 1000); if ($u === '') { return ''; }
    if (!preg_match('#^https?://[^\s<>"\']+$#i', $u) || !filter_var(preg_replace('/[^\x21-\x7e]/', 'x', $u), FILTER_VALIDATE_URL)) { throw new LcndaBadInput('Adresse Internet invalide : elle commence par https://'); }
    return $u;
}
/** « 1,2,3 » → [1, 2, 3] */
function rla_ids(mixed $v, int $max = RLA_MAX_IDS): array
{
    $l = is_array($v) ? $v : explode(',', scalar_text($v)); $out = [];
    foreach ($l as $x) { $n = safe_int(is_scalar($x) ? $x : 0); if ($n > 0) { $out[$n] = $n; } if (count($out) >= $max) { break; } }
    return array_values($out);
}

/**
 * Les personnes pour qui rien ne se montre ni ne se garde : vivantes, ou peut-être. La règle du partage (lib/vivants.php), en plus
 * large : sans décès connu, née il y a moins de 120 ans. Sans date de naissance : l'année estimée d'après sa famille.
 */
function rla_quiet(PDO $pdo, array $ids): array
{
    if (!$ids) { return []; }
    require_once __DIR__ . '/vivants.php';
    require_once __DIR__ . '/calc_cache.php';
    $limit = (int) date_ici('Y') - RLA_YEARS; $out = []; $ask = [];
    foreach (array_chunk($ids, 400) as $part) {
        $in = implode(',', array_map('intval', $part));
        $q = $pdo->query("SELECT p.id, p.living_status, MAX(COALESCE(t.gedcom_tag IN ('DEAT','BURI','CREM'),0)) AS dead,
                MIN(CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year>0 THEN e.year END) AS born
            FROM main.persons p LEFT JOIN main.events e ON e.person_id=p.id LEFT JOIN main.event_types t ON t.id=e.event_type_id WHERE p.id IN ($in) GROUP BY p.id");
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $id = (int) $r['id'];
            if ((string) $r['living_status'] === 'living') { $out[$id] = $id; continue; }
            if ((string) $r['living_status'] === 'deceased' || (int) $r['dead']) { continue; }
            if ($r['born'] === null) { $ask[] = $id; } elseif ((int) $r['born'] >= $limit) { $out[$id] = $id; }
        }
        $q->closeCursor();
    }
    if ($ask) { // gardées tant que la base ne change pas
        $years = static fn(): array => array_intersect_key(vivants_birth_years($pdo, []), array_flip($pdo->query("SELECT id FROM main.persons WHERE living_status NOT IN ('living','deceased')")->fetchAll(PDO::FETCH_COLUMN)));
        $born = calc_cached($pdo, 'annees-estimees', ['persons', 'events', 'event_types', 'families', 'family_children', 'census_members', 'census_records'], [], $years, true, true); // le même calcul que lib/envoi_prive.php
        foreach ($ask as $id) { if (isset($born[$id]) && (int) $born[$id] >= $limit) { $out[$id] = $id; } }
    }
    return array_values($out);
}

/** une ligne pour l'écran */
function rla_row(array $r, bool $guest = false): array
{
    return ['id' => (int) $r['id'], 'person_id' => (int) $r['person_id'], 'act' => $guest && str_starts_with((string) $r['act'], '~') ? 'other' : (string) $r['act'], 'ref' => (string) $r['ref'], 'title' => (string) $r['title'], 'cote' => (string) $r['cote'], 'dates' => (string) $r['dates'],
        'service' => (string) $r['service'], 'dep' => (string) $r['dep'], 'ins' => (string) $r['ins'], 'url' => (string) $r['url'], 'want_from' => (int) $r['want_from'], 'want_to' => (int) $r['want_to'], 'state' => (string) $r['state'], 'note' => $guest ? '' : (string) $r['note'],
        'seen_at' => (string) $r['seen_at'], 'neg_id' => $guest ? 0 : (int) $r['neg_id'], 'created_at' => (string) $r['created_at']];
}
function rla_get(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM regarde_la WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { throw new LcndaBadInput('Cette piste n’existe plus.'); }
    return $r;
}

/* ═════════ Lecture ═════════ */

function rla_list(PDO $pdo, array $q): array
{
    $all = !empty($q['all']); $one = safe_int(is_scalar($q['person'] ?? 0) ? $q['person'] ?? 0 : 0);
    $ids = $one > 0 ? [$one] : ($all ? [] : rla_ids(is_scalar($q['ids'] ?? '') ? $q['ids'] ?? '' : ''));
    $guest = rla_guest(); $rows = [];
    if (rla_ready($pdo) && ($all || $ids)) {
        $w = $all ? '1=1' : 'l.person_id IN (' . implode(',', array_map('intval', $ids)) . ')';
        $s = $pdo->query("SELECT l.* FROM regarde_la l JOIN persons p ON p.id=l.person_id WHERE $w ORDER BY p.last_name COLLATE NOCASE, p.first_name COLLATE NOCASE, l.person_id, l.id LIMIT " . RLA_MAX_ROWS);
        $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    }
    $who = $all ? array_values(array_unique(array_map(static fn($r) => (int) $r['person_id'], $rows))) : $ids;
    $quiet = rla_quiet($pdo, $who); $skip = array_flip($quiet);
    if ($guest) { // un invité : ni vivante, ni confidentielle (la règle des diagrammes)
        require_once __DIR__ . '/diagram_genea.php';
        $hidden = dgn_hidden($pdo); foreach ($who as $id) { if (isset($hidden[$id]) && !isset($skip[$id])) { $skip[$id] = 1; $quiet[] = $id; } }
    }
    $out = []; $people = []; $counts = array_fill_keys(RLA_STATES, 0);
    foreach ($rows as $r) {
        $pid = (int) $r['person_id']; if (isset($skip[$pid])) { continue; }
        $out[] = rla_row($r, $guest); $counts[$r['state']] = ($counts[$r['state']] ?? 0) + 1;
    }
    foreach (array_chunk(array_filter($who, static fn($id) => !isset($skip[$id])), 400) as $part) {
        $s = $pdo->query('SELECT id, first_name, last_name, gender FROM persons WHERE id IN (' . implode(',', array_map('intval', $part)) . ')');
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) { $people[] = ['id' => (int) $p['id'], 'first_name' => (string) $p['first_name'], 'last_name' => (string) $p['last_name'], 'gender' => (string) $p['gender']]; }
        $s->closeCursor();
    }
    return ['rows' => $out, 'quiet' => $quiet, 'people' => $people, 'counts' => $counts];
}

/* ═════════ Écriture ═════════ */

/** les champs écrits par l'utilisateur ou recopiés de la liste */
function rla_fields(array $d): array
{
    $dep = strtoupper(rla_str($d['dep'] ?? '', 3)); $ins = strtoupper(rla_str($d['ins'] ?? '', 5));
    return ['title' => rla_str($d['title'] ?? '', 400), 'cote' => rla_str($d['cote'] ?? '', 300), 'dates' => rla_str($d['dates'] ?? '', 120), 'service' => rla_str($d['service'] ?? '', 200),
        'dep' => preg_match('/^(\d{2,3}|2[AB])$/', $dep) ? $dep : '', 'ins' => preg_match('/^\d[\dAB]\d{3}$/', $ins) ? $ins : '', 'url' => rla_url($d['url'] ?? ''), 'note' => rla_str($d['note'] ?? '', 2000, true)];
}
/** les années cherchées, dans l'ordre (0 : pas connues) */
function rla_want(array $d): array
{
    $y = static function (mixed $v): int { $n = safe_int(is_scalar($v) ? $v : 0); return $n >= 1000 && $n <= 2100 ? $n : 0; };
    $a = $y($d['want_from'] ?? 0); $b = $y($d['want_to'] ?? 0); $a = $a ?: $b; $b = $b ?: $a;
    return $a <= $b ? [$a, $b] : [$b, $a];
}
function rla_act(mixed $v): string
{
    $a = scalar_text($v);
    if (str_starts_with($a, '~') && ($own = rla_str(substr($a, 1), 60)) !== '') { return '~' . $own; }
    if (!in_array($a, RLA_ACTS, true) && !in_array($a, RLA_MORE, true)) { throw new LcndaBadInput('Choisis l’acte que tu cherches.'); }
    return $a;
}

function rla_add(PDO $pdo, array $d): array
{
    $pid = safe_int(is_scalar($d['person_id'] ?? 0) ? $d['person_id'] ?? 0 : 0); $act = rla_act($d['act'] ?? '');
    $s = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $s->execute([$pid]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    if (!$ok) { throw new LcndaBadInput('Fiche introuvable.'); }
    if (rla_quiet($pdo, [$pid])) { throw new LcndaBadInput('Cette personne est peut-être encore en vie : rien n’est gardé pour elle.'); }
    $f = rla_fields($d); if ($f['title'] === '') { throw new LcndaBadInput('Écris au moins son titre.'); }
    $ref = rla_str($d['ref'] ?? '', 80); $state = in_array($d['state'] ?? '', RLA_STATES, true) ? (string) $d['state'] : 'todo';
    if ($ref !== '') { // déjà là (double clic, autre fenêtre) : la même ligne
        $s = $pdo->prepare('SELECT * FROM regarde_la WHERE person_id=? AND act=? AND ref=? LIMIT 1'); $s->execute([$pid, $act, $ref]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if ($r) { return ['row' => rla_row($r), 'already' => true]; }
    }
    $s = $pdo->prepare('SELECT count(*) FROM regarde_la WHERE person_id=?'); $s->execute([$pid]); $n = (int) $s->fetchColumn(); $s->closeCursor();
    if ($n >= RLA_MAX_PERSON) { throw new LcndaBadInput('Trop de pistes pour cette personne : retire celles qui ne servent plus.'); }
    $pdo->prepare('INSERT INTO regarde_la(person_id, act, ref, title, cote, dates, service, dep, ins, url, note, want_from, want_to, state, seen_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        ->execute([$pid, $act, $ref, $f['title'], $f['cote'], $f['dates'], $f['service'], $f['dep'], $f['ins'], $f['url'], $f['note'], ...rla_want($d), $state, $state === 'todo' ? '' : date_ici('Y-m-d')]);
    return ['row' => rla_row(rla_get($pdo, (int) $pdo->lastInsertId())), 'already' => false];
}

/** ○ à voir · 🚫 vu, rien · ✓ trouvé ; « before » défait le geste (state + seen_at) */
function rla_state(PDO $pdo, array $d): array
{
    $r = rla_get($pdo, safe_int(is_scalar($d['id'] ?? 0) ? $d['id'] ?? 0 : 0)); $st = scalar_text($d['state'] ?? '');
    if (!in_array($st, RLA_STATES, true)) { throw new LcndaBadInput('État inconnu.'); }
    $at = scalar_text($d['seen_at'] ?? ''); if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $at)) { $at = date_ici('Y-m-d'); }
    $pdo->prepare('UPDATE regarde_la SET state=?, seen_at=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$st, $st === 'todo' ? '' : $at, (int) $r['id']]);
    return ['row' => rla_row(rla_get($pdo, (int) $r['id'])), 'before' => ['state' => (string) $r['state'], 'seen_at' => (string) $r['seen_at']]];
}

function rla_edit(PDO $pdo, array $d): array
{
    $r = rla_get($pdo, safe_int(is_scalar($d['id'] ?? 0) ? $d['id'] ?? 0 : 0)); $keep = array_intersect_key($d, array_flip(['title', 'cote', 'dates', 'service', 'url', 'note', 'dep', 'ins'])); // seulement ce qui est envoyé
    $f = array_intersect_key(rla_fields($keep + $r), $keep); if (array_key_exists('act', $d)) { $f['act'] = rla_act($d['act']); }
    if (array_key_exists('title', $f) && $f['title'] === '') { throw new LcndaBadInput('Écris au moins son titre.'); }
    if ($f) { $pdo->prepare('UPDATE regarde_la SET ' . implode(', ', array_map(static fn($k) => "$k=?", array_keys($f))) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...array_values($f), (int) $r['id']]); }
    $n = isset($f['note']) || isset($f['title']) ? rla_neg_row($pdo, (int) $r['neg_id']) : null; // la même note dans l'enquête, si elle n'y a pas été réécrite
    if ($n && trim((string) $n['note']) === rla_neg_note($r)) { $pdo->prepare('UPDATE investigation_negatives SET note=? WHERE id=?')->execute([rla_neg_note($f + $r), (int) $n['id']]); }
    return ['row' => rla_row(rla_get($pdo, (int) $r['id'])), 'before' => array_map('strval', array_intersect_key($r, $f))];
}

function rla_remove(PDO $pdo, array $d): array
{
    $ids = rla_ids($d['ids'] ?? [$d['id'] ?? 0]); $rows = [];
    foreach ($ids as $id) { $r = rla_get($pdo, $id); $rows[] = $r; $pdo->prepare('DELETE FROM regarde_la WHERE id=?')->execute([$id]); }
    if (!$rows) { throw new LcndaBadInput('Cette piste n’existe plus.'); }
    return ['rows' => array_map(static fn($r) => rla_row($r), $rows)];
}

/** ↶ : les pistes retirées reviennent, avec leur numéro s'il est encore libre */
function rla_restore(PDO $pdo, array $d): array
{
    $n = 0; $has = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $free = $pdo->prepare('SELECT 1 FROM regarde_la WHERE id=?');
    $list = array_filter(array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, RLA_MAX_IDS), 'is_array');
    $quiet = array_flip(rla_quiet($pdo, rla_ids(array_map(static fn($r) => is_scalar($r['person_id'] ?? 0) ? $r['person_id'] ?? 0 : 0, $list)))); // peut-être en vie, depuis : rien
    foreach ($list as $r) {
        $pid = safe_int(is_scalar($r['person_id'] ?? 0) ? $r['person_id'] ?? 0 : 0); if (isset($quiet[$pid])) { continue; } $has->execute([$pid]); $ok = (bool) $has->fetchColumn(); $has->closeCursor(); if (!$ok) { continue; }
        $f = rla_fields($r); if ($f['title'] === '') { continue; }
        $id = safe_int(is_scalar($r['id'] ?? 0) ? $r['id'] ?? 0 : 0); $free->execute([$id]); if ($id <= 0 || $free->fetchColumn()) { $id = null; } $free->closeCursor();
        $st = in_array($r['state'] ?? '', RLA_STATES, true) ? (string) $r['state'] : 'todo'; $at = scalar_text($r['seen_at'] ?? ''); $made = scalar_text($r['created_at'] ?? '');
        $pdo->prepare('INSERT INTO regarde_la(id, person_id, act, ref, title, cote, dates, service, dep, ins, url, note, want_from, want_to, state, seen_at, neg_id, created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
            ->execute([$id, $pid, rla_act($r['act'] ?? ''), rla_str($r['ref'] ?? '', 80), $f['title'], $f['cote'], $f['dates'], $f['service'], $f['dep'], $f['ins'], $f['url'], $f['note'], ...rla_want($r), $st, preg_match('/^\d{4}-\d{2}-\d{2}$/', $at) ? $at : '',
                max(0, safe_int(is_scalar($r['neg_id'] ?? 0) ? $r['neg_id'] ?? 0 : 0)), preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $made) ? $made : date('Y-m-d H:i:s')]);
        $n++;
    }
    return ['restored' => $n];
}

/** le texte écrit dans l'enquête : le titre de l'inventaire, puis la note de la piste */
function rla_neg_note(array $r): string { return trim((string) $r['title'] . ((string) $r['note'] !== '' ? "\n" . $r['note'] : '')); }
/** la recherche sans résultat liée à cette piste (null : retirée depuis, ou aucune) */
function rla_neg_row(PDO $pdo, int $nid): ?array
{
    if (!$nid || !db_table_exists($pdo, 'investigation_negatives')) { return null; }
    $s = $pdo->prepare('SELECT * FROM investigation_negatives WHERE id=?'); $s->execute([$nid]); $n = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $n ?: null;
}

/** 🚫 « vu, rien » gardé dans « Recherches sans résultat » d'une enquête (lib/enquetes_plus.php) : la cote, le service, les années */
function rla_negative(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/enquetes_plus.php';
    $r = rla_get($pdo, safe_int(is_scalar($d['id'] ?? 0) ? $d['id'] ?? 0 : 0)); if ((int) $r['neg_id']) { return ['neg_id' => (int) $r['neg_id'], 'already' => true]; }
    $years = preg_match_all('~\b(1[0-9]{3}|20[0-9]{2})\b~', (string) $r['dates'], $m) ? array_map('intval', $m[1]) : [0]; // les années cherchées ; sinon celles de l'inventaire
    $from = (int) $r['want_from'] ?: min($years); $to = (int) $r['want_to'] ?: max($years);
    $x = enqp_post($pdo, ['op' => 'save_negative', 'investigation_id' => safe_int(is_scalar($d['investigation_id'] ?? 0) ? $d['investigation_id'] ?? 0 : 0), 'repository' => (string) $r['service'], 'cote' => (string) $r['cote'],
        'year_from' => $from, 'year_to' => $to, 'searched_on' => (string) $r['seen_at'], 'note' => rla_neg_note($r)]);
    $pdo->prepare('UPDATE regarde_la SET neg_id=? WHERE id=?')->execute([(int) $x['id'], (int) $r['id']]);
    return ['neg_id' => (int) $x['id'], 'already' => false];
}
function rla_negative_undo(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/enquetes_plus.php';
    $r = rla_get($pdo, safe_int(is_scalar($d['id'] ?? 0) ? $d['id'] ?? 0 : 0)); $n = rla_neg_row($pdo, (int) $r['neg_id']); $kept = false;
    if ($n) { // complétée dans l'enquête (une raison, des images, un dossier, une autre note) : elle y reste, la piste n'y est plus liée
        $m = 0; if (db_table_exists($pdo, 'investigation_negative_media')) { $s = $pdo->prepare('SELECT count(*) FROM investigation_negative_media WHERE negative_id=?'); $s->execute([(int) $n['id']]); $m = (int) $s->fetchColumn(); $s->closeCursor(); }
        $kept = $m > 0 || trim((string) ($n['why'] ?? '')) !== '' || trim((string) ($n['folder_path'] ?? '')) !== '' || trim((string) $n['note']) !== rla_neg_note($r);
        if (!$kept) { enqp_post($pdo, ['op' => 'delete_negative', 'id' => (int) $n['id']]); }
    }
    $pdo->prepare('UPDATE regarde_la SET neg_id=0 WHERE id=?')->execute([(int) $r['id']]);
    return ['ok' => true, 'investigation_id' => $n ? (int) $n['investigation_id'] : 0, 'kept' => $kept];
}

function rla_write(PDO $pdo, array $d): array
{
    rla_ensure($pdo);
    $op = scalar_text($d['op'] ?? ''); $own = !$pdo->inTransaction(); if ($own) { $pdo->beginTransaction(); }
    try {
        $r = match ($op) {
            'add' => rla_add($pdo, $d), 'state' => rla_state($pdo, $d), 'edit' => rla_edit($pdo, $d), 'remove' => rla_remove($pdo, $d), 'restore' => rla_restore($pdo, $d),
            'negative' => rla_negative($pdo, $d), 'negative_undo' => rla_negative_undo($pdo, $d), default => throw new LcndaBadInput('Demande inconnue.'),
        };
        if ($own) { $pdo->commit(); }
        return $r;
    } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
}

function rla_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite && rla_guest()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
        $r = match (true) {
            !$isWrite && $action === 'rla_list' => rla_list($pdo, $_GET),
            $isWrite && $action === 'rla_write' => rla_write($pdo, $payload),
            default => throw new LcndaBadInput('Demande inconnue.'),
        };
        json_response($r);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 400); }
}
