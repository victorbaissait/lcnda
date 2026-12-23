<?php
declare(strict_types=1);

/**
 * 🗂 Cartes séparées : le rangement des données des Cartes à dessiner, hors de diagrams.spec_json, et les classeurs de cartes.
 * Maquette validée : docs/design/cartes-separees-qgis.html (fonctions 1 à 8). Socle JS et API : assets/js/heritage-cartes-separees.js.
 *
 *  Une carte reste une ligne de « diagrams » (sorte « cartelibre ») : liens, étiquettes, corbeille, favoris ne changent pas. En plus :
 *   csep_maps   ce qu'on sait d'une carte : son classeur, sa place, rev (tout) et spec_rev (la Spec) ; stored = 1 dès que ses lignes sont rangées ici
 *   csep_sets   un jeu de lignes (les entités d'un calque) ; slot : data (calque), frozen (données figées), tree (renvois vers l'arbre)
 *   csep_rows   une ligne = une entité GeoJSON, gardée au caractère près ; rid = son numéro stable ; deleted = retirée (↶ la remet)
 *   csep_on     sur quelles cartes la ligne paraît : 1 cochée à la main, 2 par une règle, 0 décochée à la main (une règle ne la remet pas)
 *   csep_books, csep_rules, csep_models   classeurs (réglages communs), règles « telle donnée va sur telle carte », modèles
 *   csep_old    la Spec d'avant, tant que la carte rangée n'a pas été relue et comparée ; csep_stage  gros envois en morceaux
 *  Un calque dit où sont ses lignes : L.store = {set, map}. Une carte d'avant s'ouvre telle quelle et n'est convertie qu'à l'enregistrement.
 *  Aucune lecture n'écrit. 🔒 Consultation et invités : lignes des personnes vivantes ou confidentielles ôtées ici ; tout export aussi.
 *  Deux fenêtres : base = la version lue ; ce qui a changé entre-temps des deux côtés → LcndaConflict (409), rien n'est écrasé.
 */

const CSEP_ROWS_MAX = 200000;      // lignes par carte
const CSEP_ROW_BYTES = 8388608;    // une entité
const CSEP_MAP_BYTES = 125829120;  // 120 Mo par carte
const CSEP_BOOK_MAPS = 200;
/** réglage => chemins dans la Spec (les mêmes que SETTINGS, heritage-cartes-separees.js) */
const CSEP_SETTINGS = [
    'fond' => ['theme.bg', 'theme.fond', 'theme.fondImage', 'theme.fondOpacity', 'theme.land'],
    'projection' => ['view.projection'],
    'couleurs' => ['preset', 'modified', 'theme.ink', 'theme.water', 'theme.park', 'theme.acc', 'theme.labelColor'],
    'noms' => ['theme.font', 'theme.weight', 'theme.italic', 'theme.caps', 'theme.ls', 'theme.halo', 'theme.overlap'],
    'legende' => ['deco.visible', 'deco.legend.show', 'deco.legend.title', 'deco.scale.show', 'deco.north.show', 'deco.title.show', 'deco.attribution'],
    'langue' => ['mapCities.lang'],
    'taille' => ['@points'],
    'format' => ['view.width', 'view.height'],
];

function csep_ensure(PDO $pdo): void
{
    static $done = []; $k = spl_object_id($pdo); if (isset($done[$k])) { return; }
    diagrams_ensure($pdo);
    $pdo->exec("CREATE TABLE IF NOT EXISTS csep_books (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', common_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at TEXT)");
    $pdo->exec('CREATE TABLE IF NOT EXISTS csep_maps (map_id INTEGER PRIMARY KEY, book_id INTEGER, position INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL DEFAULT 0, spec_rev INTEGER NOT NULL DEFAULT 0, stored INTEGER NOT NULL DEFAULT 0)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS csep_sets (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', slot TEXT NOT NULL DEFAULT 'data', book_id INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS csep_rows (set_id INTEGER NOT NULL, rid TEXT NOT NULL, pos REAL NOT NULL DEFAULT 0, rev INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0, json TEXT NOT NULL, PRIMARY KEY (set_id, rid))");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_csep_rows_pos ON csep_rows(set_id, pos, rid)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS csep_on (map_id INTEGER NOT NULL, set_id INTEGER NOT NULL, rid TEXT NOT NULL, state INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (map_id, set_id, rid)) WITHOUT ROWID');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_csep_on_set ON csep_on(set_id, rid)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS csep_rules (id INTEGER PRIMARY KEY AUTOINCREMENT, book_id INTEGER NOT NULL, map_id INTEGER NOT NULL, name TEXT NOT NULL DEFAULT '', test_json TEXT NOT NULL DEFAULT '{}', tree INTEGER NOT NULL DEFAULT 1)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS csep_models (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE TABLE IF NOT EXISTS csep_old (map_id INTEGER PRIMARY KEY, spec_json TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS csep_stage (token TEXT NOT NULL, seq INTEGER NOT NULL, json TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (token, seq))');
    $pdo->exec('CREATE TABLE IF NOT EXISTS csep_seq (k INTEGER PRIMARY KEY CHECK (k=1), n INTEGER NOT NULL DEFAULT 0)');
    $pdo->exec('INSERT OR IGNORE INTO csep_seq(k, n) VALUES(1, 0)');
    $done[$k] = true;
}

/** les tables sont-elles là ? (une lecture ne les crée pas) */
function csep_has(PDO $pdo): bool { return db_table_exists($pdo, 'csep_maps') && db_table_exists($pdo, 'csep_seq'); }

function csep_q(PDO $pdo, string $sql, array $args = []): array { $s = $pdo->prepare($sql); $s->execute($args); $r = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor(); return $r; }
function csep_run(PDO $pdo, string $sql, array $args = []): int { $s = $pdo->prepare($sql); $s->execute($args); return $s->rowCount(); }
function csep_next(PDO $pdo): int { $pdo->exec('UPDATE csep_seq SET n=n+1 WHERE k=1'); return (int) csep_q($pdo, 'SELECT n FROM csep_seq WHERE k=1')[0]['n']; }
function csep_enc(mixed $v): string { $j = json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION); if ($j === false) { throw new LcndaBadInput('Carte illisible.'); } return $j; }
function csep_dec(string $j): stdClass { $o = json_decode($j); return $o instanceof stdClass ? $o : new stdClass(); }

function csep_map_row(PDO $pdo, int $id): array
{
    $r = csep_q($pdo, "SELECT id, name, spec_json, kind FROM diagrams WHERE id=?", [$id]);
    if (!$r || $r[0]['kind'] !== 'cartelibre') { throw new LcndaBadInput('Carte introuvable.'); }
    return $r[0];
}
function csep_state(PDO $pdo, int $id): array { return csep_q($pdo, 'SELECT * FROM csep_maps WHERE map_id=?', [$id])[0] ?? ['map_id' => $id, 'book_id' => null, 'position' => 0, 'rev' => 0, 'spec_rev' => 0, 'stored' => 0]; }
function csep_touch(PDO $pdo, int $map, int $rev, bool $spec = false): void
{
    csep_run($pdo, 'INSERT OR IGNORE INTO csep_maps(map_id) VALUES(?)', [$map]);
    csep_run($pdo, 'UPDATE csep_maps SET rev=?' . ($spec ? ', spec_rev=' . $rev : '') . ' WHERE map_id=?', [$rev, $map]);
}
function csep_put_spec(PDO $pdo, int $map, stdClass $spec, int $rev): void
{
    $j = csep_enc($spec); if (strlen($j) > DIAGRAM_SPEC_MAX) { throw new LcndaBadInput('Les réglages de cette carte sont trop gros (plus de 1,5 Mo sans les lignes) : retire des images posées en dur ou des points « donnés ».'); }
    csep_run($pdo, 'UPDATE diagrams SET spec_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$j, $map]); csep_touch($pdo, $map, $rev, true);
}

/** tous les L.store d'une Spec (calques et données figées), modifiables sur place */
function csep_stores(stdClass $spec): array
{
    $out = [];
    foreach (is_array($spec->layers ?? null) ? $spec->layers : [] as $L) { if (($L->store ?? null) instanceof stdClass && empty($L->source)) { $out[] = $L->store; } }
    if (($spec->frozen ?? null) instanceof stdClass && ($spec->frozen->store ?? null) instanceof stdClass) { foreach (get_object_vars($spec->frozen->store) as $st) { if ($st instanceof stdClass) { $out[] = $st; } } }
    return $out;
}

/* ═════════ classeurs ═════════ */

function csep_live_col(PDO $pdo): string { return in_array('deleted_at', array_column($pdo->query('PRAGMA table_info(diagrams)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true) ? 'd.deleted_at IS NULL' : '1'; }
function csep_book(PDO $pdo, int $id): ?array
{
    if ($id <= 0) { return null; }
    $b = csep_q($pdo, 'SELECT id, name, common_json FROM csep_books WHERE id=? AND deleted_at IS NULL', [$id]); if (!$b) { return null; }
    $maps = csep_q($pdo, 'SELECT d.id, d.name, m.position FROM csep_maps m JOIN diagrams d ON d.id=m.map_id WHERE m.book_id=? AND ' . csep_live_col($pdo) . ' ORDER BY m.position, d.id', [$id]);
    return ['id' => (int) $b[0]['id'], 'name' => (string) $b[0]['name'], 'common' => json_decode((string) $b[0]['common_json']) ?: new stdClass(),
        'maps' => array_map(static fn($m) => ['id' => (int) $m['id'], 'name' => (string) $m['name'], 'position' => (int) $m['position']], $maps)];
}
function csep_need_book(PDO $pdo, int $id): array { $b = csep_book($pdo, $id); if (!$b) { throw new LcndaBadInput('Classeur introuvable.'); } return $b; }

function csep_path_get(stdClass $s, string $p): mixed
{
    if ($p === '@points') { foreach (is_array($s->layers ?? null) ? $s->layers : [] as $L) { $k = csep_pt_key($L); if ($k !== '') { return $L->style->$k ?? null; } } return null; }
    $o = $s; foreach (explode('.', $p) as $k) { if (!($o instanceof stdClass) || !property_exists($o, $k)) { return null; } $o = $o->$k; } return $o;
}
function csep_pt_key(mixed $L): string { if (!($L instanceof stdClass)) { return ''; } $t = $L->type ?? ''; if ($t === 'points') { return 'size'; } return $t === 'source' && ($L->style ?? null) instanceof stdClass && isset($L->style->pointSize) ? 'pointSize' : ''; }
function csep_path_put(stdClass $s, string $p, mixed $v): void
{
    if ($p === '@points') { if ($v !== null) { foreach (is_array($s->layers ?? null) ? $s->layers : [] as $L) { $k = csep_pt_key($L); if ($k !== '') { if (!(($L->style ?? null) instanceof stdClass)) { $L->style = new stdClass(); } $L->style->$k = $v; } } } return; }
    $ks = explode('.', $p); $last = array_pop($ks); $o = $s;
    foreach ($ks as $k) { if (!(($o->$k ?? null) instanceof stdClass)) { if ($v === null || $p === 'mapCities.lang') { return; } $o->$k = new stdClass(); } $o = $o->$k; }
    if ($v === null) { unset($o->$last); } else { $o->$last = $v; }
}
/** la valeur d'un réglage : {chemin: valeur|null} */
function csep_setting(stdClass $spec, string $key): stdClass { $o = new stdClass(); foreach (CSEP_SETTINGS[$key] as $p) { $o->$p = csep_path_get($spec, $p); } return $o; }
function csep_apply(stdClass $spec, string $key, mixed $val): void { if (!($val instanceof stdClass)) { return; } foreach (CSEP_SETTINGS[$key] as $p) { if (property_exists($val, $p)) { csep_path_put($spec, $p, $val->$p); } } }
/** même valeur ? (rien = pas réglé : « modified: false » ou absent, c'est pareil) */
function csep_same(mixed $a, mixed $b): bool { $n = static function ($v) { $o = []; foreach ((array) $v as $k => $x) { if ($x !== null && $x !== '' && $x !== false) { $o[$k] = is_int($x) || is_float($x) ? (float) $x : $x; } } ksort($o); return json_encode($o); }; return $n($a) === $n($b); }
function csep_empty(string $key, stdClass $v): bool { if (!in_array($key, ['taille', 'langue'], true)) { return false; } foreach (get_object_vars($v) as $x) { if ($x !== null) { return false; } } return true; }
function csep_own(stdClass $spec): array { return array_values(array_intersect(array_keys(CSEP_SETTINGS), array_filter((array) ($spec->own ?? []), 'is_string'))); }

/** après l'enregistrement d'une carte d'un classeur : un réglage « commun » changé ici suit partout. → [les réglages communs, nombre de cartes changées] */
function csep_common_follow(PDO $pdo, int $map, int $bookId, stdClass $spec, int $rev): array
{
    $book = csep_book($pdo, $bookId); if (!$book) { return [null, 0]; }
    $common = $book['common']; $own = csep_own($spec); $changed = [];
    foreach (array_keys(CSEP_SETTINGS) as $key) {
        if (in_array($key, $own, true)) { continue; } $v = csep_setting($spec, $key); if (csep_empty($key, $v)) { continue; }
        if (!property_exists($common, $key) || !csep_same($common->$key, $v)) { $common->$key = $v; $changed[] = $key; }
    }
    if (!$changed) { return [$common, 0]; }
    csep_run($pdo, 'UPDATE csep_books SET common_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [csep_enc($common), $bookId]); $n = 0;
    foreach ($book['maps'] as $m) {
        if ($m['id'] === $map) { continue; } $s = csep_dec((string) csep_map_row($pdo, $m['id'])['spec_json']); $o = csep_own($s); $hit = false;
        foreach ($changed as $key) { if (!in_array($key, $o, true) && !csep_same(csep_setting($s, $key), $common->$key)) { csep_apply($s, $key, $common->$key); $hit = true; } }
        if ($hit) { csep_run($pdo, 'UPDATE diagrams SET spec_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [csep_enc($s), $m['id']]); csep_touch($pdo, $m['id'], $rev, true); $n++; }
    }
    return [$common, $n];
}

/** faire entrer une carte : elle garde son allure (ce qui diffère du commun devient « propre à cette carte ») ; la première donne les réglages communs */
function csep_enter(PDO $pdo, int $map, int $bookId, ?int $pos, bool $follow = false): void
{
    $book = csep_need_book($pdo, $bookId); if (count($book['maps']) >= CSEP_BOOK_MAPS) { throw new LcndaBadInput('Ce classeur a déjà ' . CSEP_BOOK_MAPS . ' cartes : ouvre un deuxième classeur.'); }
    $row = csep_map_row($pdo, $map); $spec = csep_dec((string) $row['spec_json']); $rev = csep_next($pdo); $common = $book['common']; $own = [];
    foreach (array_keys(CSEP_SETTINGS) as $key) {
        $v = csep_setting($spec, $key); if (csep_empty($key, $v)) { if ($follow && property_exists($common, $key)) { csep_apply($spec, $key, $common->$key); } continue; }
        if (!property_exists($common, $key)) { $common->$key = $v; } elseif ($follow) { csep_apply($spec, $key, $common->$key); } elseif (!csep_same($common->$key, $v)) { $own[] = $key; }
    }
    csep_run($pdo, 'UPDATE csep_books SET common_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [csep_enc($common), $bookId]);
    $spec->own = $own; csep_run($pdo, 'UPDATE diagrams SET spec_json=? WHERE id=?', [csep_enc($spec), $map]);
    if ($pos === null) { $pos = 1 + max([0, ...array_column($book['maps'], 'position')]); }
    csep_touch($pdo, $map, $rev, true); csep_run($pdo, 'UPDATE csep_maps SET book_id=?, position=? WHERE map_id=?', [$bookId, $pos, $map]);
}

/* ═════════ lignes ═════════ */

function csep_rid(mixed $r): string { $r = is_string($r) ? $r : ''; if (!preg_match('/^[\w:.-]{1,60}$/', $r)) { throw new LcndaBadInput('Numéro de ligne illisible.'); } return $r; }
function csep_new_set(PDO $pdo, string $name, string $slot, ?int $book = null): int { csep_run($pdo, 'INSERT INTO csep_sets(name, slot, book_id) VALUES(?,?,?)', [mb_substr($name, 0, 120), $slot, $book]); return (int) $pdo->lastInsertId(); }
/** les cartes qui montrent des lignes de ce jeu : prévenues qu'il a changé */
function csep_touch_set(PDO $pdo, int $set, int $rev, int $but = 0): void { foreach (csep_q($pdo, 'SELECT DISTINCT map_id FROM csep_on WHERE set_id=?', [$set]) as $m) { if ((int) $m['map_id'] !== $but) { csep_touch($pdo, (int) $m['map_id'], $rev); } } }

/** écrit les changements d'un jeu : up [[rid, pos, texte]], pos [[rid, pos]], del [rid] ; refuse d'écraser une ligne changée ailleurs depuis $base */
function csep_write_rows(PDO $pdo, int $map, int $set, array $ch, int $base, int $rev, bool $force): void
{
    $get = $pdo->prepare('SELECT json, rev, deleted FROM csep_rows WHERE set_id=? AND rid=?');
    $ins = $pdo->prepare('INSERT INTO csep_rows(set_id, rid, pos, rev, deleted, json) VALUES(?,?,?,?,0,?) ON CONFLICT(set_id, rid) DO UPDATE SET pos=excluded.pos, rev=excluded.rev, deleted=0, json=excluded.json');
    $on = $pdo->prepare('INSERT INTO csep_on(map_id, set_id, rid, state) VALUES(?,?,?,1) ON CONFLICT(map_id, set_id, rid) DO UPDATE SET state=CASE WHEN state=0 THEN 1 ELSE state END');
    $guard = static function (string $rid, ?string $json) use ($get, $set, $base, $force): ?array {
        $get->execute([$set, $rid]); $r = $get->fetch(PDO::FETCH_ASSOC) ?: null; $get->closeCursor();
        if ($r && !$force && (int) $r['rev'] > $base && ($json === null || ((string) $r['json'] !== $json && !(int) $r['deleted']))) { throw new LcndaConflict('Cette carte a été modifiée dans une autre fenêtre depuis que tu l’as ouverte.'); }
        return $r; };
    foreach (is_array($ch['up'] ?? null) ? $ch['up'] : [] as $u) {
        if (!is_array($u) || !is_string($u[2] ?? null)) { throw new LcndaBadInput('Ligne illisible.'); }
        $rid = csep_rid($u[0] ?? ''); $j = $u[2]; if (strlen($j) > CSEP_ROW_BYTES) { throw new LcndaBadInput('Une forme est trop détaillée (plus de 8 Mo) : simplifie-la d’abord.'); }
        $o = json_decode($j); if (!($o instanceof stdClass) || ($o->type ?? '') !== 'Feature') { throw new LcndaBadInput('Ligne illisible.'); }
        if (isset($o->ref) && !preg_match('/^[ec]:\d{1,12}$/', (string) (is_scalar($o->ref) ? $o->ref : ''))) { throw new LcndaBadInput('Renvoi vers l’arbre illisible.'); }
        $guard($rid, $j); $ins->execute([$set, $rid, (float) ($u[1] ?? 0), $rev, $j]); $on->execute([$map, $set, $rid]);
    }
    if (!empty($ch['pos'])) { $mv = $pdo->prepare('UPDATE csep_rows SET pos=? WHERE set_id=? AND rid=?'); foreach ((array) $ch['pos'] as $p) { $mv->execute([(float) ($p[1] ?? 0), $set, csep_rid($p[0] ?? '')]); } }
    if (!empty($ch['del'])) {
        $off = $pdo->prepare('INSERT INTO csep_on(map_id, set_id, rid, state) VALUES(?,?,?,0) ON CONFLICT(map_id, set_id, rid) DO UPDATE SET state=0');
        $else = $pdo->prepare('SELECT 1 FROM csep_on WHERE set_id=? AND rid=? AND state>0 AND map_id<>? LIMIT 1'); $gone = $pdo->prepare('UPDATE csep_rows SET deleted=1, rev=? WHERE set_id=? AND rid=?');
        foreach ((array) $ch['del'] as $rid) { $rid = csep_rid($rid); $else->execute([$set, $rid, $map]); $kept = (bool) $else->fetchColumn(); $else->closeCursor(); if (!$kept) { $guard($rid, null); $gone->execute([$rev, $set, $rid]); } $off->execute([$map, $set, $rid]); } // montrée ailleurs : seulement ôtée de cette carte
    }
}

function csep_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $base = safe_int($d['base'] ?? 0); $force = !empty($d['force']); $name = mb_substr(safe_text($d['name'] ?? ''), 0, 200); $row = null;
    $st = csep_state($pdo, $id); if ($id > 0) { $row = csep_map_row($pdo, $id); }
    $spec = isset($d['spec_json']) && is_string($d['spec_json']) ? json_decode($d['spec_json']) : null;
    if (isset($d['spec_json']) && (!($spec instanceof stdClass) || !is_array($spec->layers ?? null))) { throw new LcndaBadInput('Carte illisible.'); }
    if (!$row && !$spec) { throw new LcndaBadInput('Carte vide.'); }
    $stale = $row && (int) $st['rev'] > $base && !$force;
    if ($stale && $spec && (int) $st['spec_rev'] > $base) { throw new LcndaConflict('Cette carte a été modifiée dans une autre fenêtre depuis que tu l’as ouverte.'); }
    $rev = csep_next($pdo);
    if (!$row) {
        csep_run($pdo, "INSERT INTO diagrams(name, kind, spec_json, position) VALUES(?, 'cartelibre', '{}', (SELECT COALESCE(MAX(position),0)+10 FROM diagrams))", [$name !== '' ? $name : 'Ma carte']);
        $id = (int) $pdo->lastInsertId(); $st = csep_state($pdo, $id);
    } elseif ($name !== '' && $name !== $row['name']) { csep_run($pdo, 'UPDATE diagrams SET name=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$name, $id]); }
    // les jeux de lignes : ceux qui sont nouveaux, puis ce qui a changé (en un envoi, ou en morceaux rangés avant)
    $ids = []; $sets = is_array($d['sets'] ?? null) ? $d['sets'] : []; if (count($sets) > 2000) { throw new LcndaBadInput('Cette carte a plus de 2 000 calques de données : partage-la en plusieurs cartes d’un classeur.'); }
    foreach ($sets as $s) { $k = (string) ($s['set'] ?? ''); if (str_starts_with($k, 'new:')) { $ids[$k] = csep_new_set($pdo, safe_text($s['name'] ?? ''), ($s['slot'] ?? '') === 'frozen' ? 'frozen' : 'data', $st['book_id'] !== null ? (int) $st['book_id'] : null); } }
    $setId = static function (mixed $k) use ($ids, $pdo): int { $n = is_string($k) && str_starts_with($k, 'new:') ? ($ids[$k] ?? 0) : safe_int($k); if ($n <= 0 || !csep_q($pdo, 'SELECT 1 FROM csep_sets WHERE id=?', [$n])) { throw new LcndaBadInput('Lignes de carte introuvables : recharge la carte.'); } return $n; };
    $todo = []; foreach ($sets as $s) { $todo[] = $s; }
    $token = is_string($d['token'] ?? null) && preg_match('/^[\w-]{1,60}$/', $d['token']) ? $d['token'] : '';
    if ($token !== '') { foreach (array_column(csep_q($pdo, 'SELECT seq FROM csep_stage WHERE token=? ORDER BY seq', [$token]), 'seq') as $sq) { $part = json_decode((string) csep_q($pdo, 'SELECT json FROM csep_stage WHERE token=? AND seq=?', [$token, $sq])[0]['json'], true); foreach ((array) $part as $s) { csep_write_rows($pdo, $id, $setId($s['set'] ?? 0), ['up' => $s['up'] ?? []], $base, $rev, $force); $todo[] = ['set' => $s['set'], 'seen' => 1]; } } csep_run($pdo, "DELETE FROM csep_stage WHERE token=? OR at < datetime('now', '-1 day')", [$token]); }
    $touched = [];
    foreach ($todo as $s) { $n = $setId($s['set'] ?? 0); if (empty($s['seen'])) { csep_write_rows($pdo, $id, $n, $s, $base, $rev, $force); } $touched[$n] = true; }
    if ($touched) {
        $c = csep_q($pdo, 'SELECT count(*) AS n, COALESCE(sum(length(CAST(r.json AS BLOB))),0) AS b FROM csep_on o JOIN csep_rows r ON r.set_id=o.set_id AND r.rid=o.rid AND r.deleted=0 WHERE o.map_id=? AND o.state>0', [$id])[0];
        if ((int) $c['n'] > CSEP_ROWS_MAX) { throw new LcndaBadInput('Cette carte a plus de 200 000 lignes : partage-la en plusieurs cartes d’un classeur.'); }
        if ((int) $c['b'] > CSEP_MAP_BYTES) { throw new LcndaBadInput('Cette carte pèse plus de 120 Mo : simplifie les formes ou partage-la en plusieurs cartes d’un classeur.'); }
        foreach (array_keys($touched) as $n) { csep_touch_set($pdo, $n, $rev, $id); }
    }
    $converted = false; $common = null; $followed = 0;
    if ($spec) {
        if ($row && !(int) $st['stored'] && $ids) { $converted = true; csep_run($pdo, 'INSERT OR IGNORE INTO csep_old(map_id, spec_json) VALUES(?,?)', [$id, (string) $row['spec_json']]); }
        foreach (csep_stores($spec) as $s) { $k = $s->set ?? 0; if (is_string($k) && str_starts_with($k, 'new:')) { $s->set = $setId($k); $s->map = $id; } }
        csep_adopt($pdo, $id, $spec);
        csep_put_spec($pdo, $id, $spec, $rev); csep_run($pdo, 'UPDATE csep_maps SET stored=1 WHERE map_id=?', [$id]);
        if ($st['book_id'] !== null) { [$common, $followed] = csep_common_follow($pdo, $id, (int) $st['book_id'], $spec, $rev); }
    }
    csep_touch($pdo, $id, $rev);
    if ($touched && $st['book_id'] !== null) { $hit = []; csep_rules_run($pdo, (int) $st['book_id'], array_keys($touched), $rev, $hit); if (isset($hit[$id])) { $stale = true; } } // une règle a changé cette carte aussi : la fenêtre la relit
    if (is_array($d['add_link'] ?? null)) { diagram_add_link($pdo, $id, $d['add_link']); }
    if ($spec) { log_change($pdo, 'meta', 0, 'update', 'Diagramme enregistré : ' . ($name !== '' ? $name : ($row['name'] ?? 'Ma carte'))); }
    return ['id' => $id, 'rev' => $rev, 'sets' => (object) $ids, 'converted' => $converted, 'stale' => $stale, 'common' => $common, 'followed' => $followed];
}

/** les jeux de lignes d'une autre carte (Spec copiée) : chacun recopié pour celle-ci ; un jeu qui n'existe plus : calque vide */
function csep_adopt(PDO $pdo, int $id, stdClass $spec): bool
{
    $hit = false;
    foreach (csep_stores($spec) as $s) { $n = safe_int($s->set ?? 0); $from = safe_int($s->map ?? 0); if ($from === $id && $n > 0) { continue; } $hit = true; $s->map = $id;
        if ($n <= 0 || !csep_q($pdo, 'SELECT 1 FROM csep_sets WHERE id=?', [$n])) { $s->set = csep_new_set($pdo, '', 'data'); continue; }
        $s->set = csep_copy_set($pdo, $n, $from, $id); }
    return $hit;
}
function csep_copy_set(PDO $pdo, int $set, int $from, int $to): int
{
    $o = csep_q($pdo, 'SELECT * FROM csep_sets WHERE id=?', [$set])[0]; $new = csep_new_set($pdo, (string) $o['name'], $o['slot'] === 'tree' ? 'data' : (string) $o['slot']); $rev = csep_next($pdo);
    csep_run($pdo, 'INSERT INTO csep_rows(set_id, rid, pos, rev, deleted, json) SELECT ?, r.rid, r.pos, ?, 0, r.json FROM csep_rows r JOIN csep_on o ON o.set_id=r.set_id AND o.rid=r.rid WHERE r.set_id=? AND r.deleted=0 AND o.map_id=? AND o.state>0', [$new, $rev, $set, $from]);
    csep_run($pdo, 'INSERT INTO csep_on(map_id, set_id, rid, state) SELECT ?, set_id, rid, 1 FROM csep_rows WHERE set_id=?', [$to, $new]); return $new;
}
/** une carte vient d'être copiée ligne pour ligne dans « diagrams » (⧉ Dupliquer) : ses lignes aussi, à part */
function csep_after_copy(PDO $pdo, int $new): void
{
    if (!csep_has($pdo)) { return; } $r = csep_q($pdo, "SELECT spec_json FROM diagrams WHERE id=? AND kind='cartelibre'", [$new]); if (!$r || !str_contains((string) $r[0]['spec_json'], '"store"')) { return; }
    csep_ensure($pdo); $spec = csep_dec((string) $r[0]['spec_json']); if (!csep_adopt($pdo, $new, $spec)) { return; }
    csep_put_spec($pdo, $new, $spec, csep_next($pdo)); csep_run($pdo, 'UPDATE csep_maps SET stored=1 WHERE map_id=?', [$new]);
}
/** save_diagram() a écrit la Spec d'une carte (renommer, ancien écran…) : les autres fenêtres le sauront, les lignes copiées sont recopiées */
function csep_after_save(PDO $pdo, int $id): void { if (!csep_has($pdo)) { return; } csep_after_copy($pdo, $id); if (csep_q($pdo, 'SELECT 1 FROM csep_maps WHERE map_id=?', [$id])) { csep_touch($pdo, $id, csep_next($pdo), true); } }
/** effacée pour de bon (corbeille vidée) : ses lignes partent, sauf celles qu'une autre carte montre */
function csep_erase_map(PDO $pdo, int $id): void
{
    if (!csep_has($pdo)) { return; } $sets = array_column(csep_q($pdo, 'SELECT DISTINCT set_id FROM csep_on WHERE map_id=?', [$id]), 'set_id');
    foreach (['csep_on', 'csep_maps', 'csep_old', 'csep_rules'] as $t) { csep_run($pdo, "DELETE FROM $t WHERE map_id=?", [$id]); }
    foreach ($sets as $s) { if (!csep_q($pdo, 'SELECT 1 FROM csep_on WHERE set_id=? AND state>0 LIMIT 1', [$s])) { foreach (['csep_rows' => 'set_id', 'csep_on' => 'set_id', 'csep_sets' => 'id'] as $t => $c) { csep_run($pdo, "DELETE FROM $t WHERE $c=?", [$s]); } } }
}

/* ═════════ 🔒 lecture ═════════ */

function csep_owner(): bool { require_once __DIR__ . '/diagram_bulle.php'; return dbl_viewer_is_owner(); }
/** les lignes venues de l'arbre, relues dans la base : ['e:12' => entité] (mêmes champs que « Lieux de ma famille », heritage-carte-libre.js) */
function csep_tree(PDO $pdo, array $refs): array
{
    $want = ['e' => [], 'c' => []]; foreach ($refs as $r) { if (preg_match('/^([ec]):(\d+)$/', (string) $r, $m)) { $want[$m[1]][] = (int) $m[2]; } }
    $cat = ['BIRT' => 'naiss', 'CHR' => 'naiss', 'BAPM' => 'naiss', 'MARR' => 'mar', 'MARB' => 'mar', 'MARC' => 'mar', 'ENGA' => 'mar', 'DEAT' => 'dec', 'BURI' => 'dec', 'CREM' => 'dec', 'RESI' => 'dom', 'CENS' => 'dom'];
    $out = []; $cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'); $pre = in_array('precise_lat', $cols, true) ? 'e.precise_lat, e.precise_lon' : 'NULL AS precise_lat, NULL AS precise_lon'; $priv = in_array('is_private', $cols, true) ? 'COALESCE(e.is_private,0)' : '0';
    $sql = ['e' => "SELECT e.id, $priv AS is_private, e.year, e.date_text, e.address, t.label AS type_label, t.gedcom_tag, COALESCE(p.id, p1.id, p2.id) AS person_id, COALESCE(p1.id,0) AS p1, COALESCE(p2.id,0) AS p2,
            COALESCE(NULLIF(trim(p.first_name),''), trim(COALESCE(p1.first_name,'')||CASE WHEN p2.id IS NOT NULL THEN ' & '||COALESCE(p2.first_name,'') ELSE '' END)) AS first_name,
            COALESCE(NULLIF(trim(p.last_name),''), trim(COALESCE(p1.last_name,'')||CASE WHEN p2.id IS NOT NULL AND COALESCE(p2.last_name,'')<>COALESCE(p1.last_name,'') THEN ' / '||COALESCE(p2.last_name,'') ELSE '' END)) AS last_name,
            pl.id AS place_id, pl.name, pl.country, pl.latitude, pl.longitude, $pre
            FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id LEFT JOIN persons p ON p.id=e.person_id LEFT JOIN families f ON f.id=e.family_id LEFT JOIN persons p1 ON p1.id=f.partner1_id LEFT JOIN persons p2 ON p2.id=f.partner2_id WHERE e.id IN ",
        'c' => "SELECT cr.id, 0 AS is_private, cr.year, COALESCE(NULLIF(cr.date_text,''),CAST(cr.year AS TEXT)) AS date_text, cr.address, 'Recensement '||cr.year AS type_label, 'CENS' AS gedcom_tag, p.id AS person_id, 0 AS p1, 0 AS p2, p.first_name, p.last_name,
            pl.id AS place_id, pl.name, pl.country, pl.latitude, pl.longitude, NULL AS precise_lat, NULL AS precise_lon FROM census_records cr JOIN places pl ON pl.id=cr.place_id
            JOIN census_members cm ON cm.census_id=cr.id AND cm.id=(SELECT id FROM census_members WHERE census_id=cr.id ORDER BY is_primary DESC, id ASC LIMIT 1) LEFT JOIN persons p ON p.id=cm.person_id WHERE cr.id IN "];
    foreach ($want as $k => $ids) { if (!$ids || ($k === 'c' && !db_table_exists($pdo, 'census_records'))) { continue; }
        foreach (array_chunk(array_unique($ids), 500) as $ch) { foreach (csep_q($pdo, $sql[$k] . '(' . implode(',', $ch) . ')') as $r) {
            $p = is_numeric($r['precise_lat']) && is_numeric($r['precise_lon']); $lat = $p ? $r['precise_lat'] : $r['latitude']; $lon = $p ? $r['precise_lon'] : $r['longitude']; if (!is_numeric($lat) || !is_numeric($lon) || (!(float) $lat && !(float) $lon)) { continue; }
            $tag = strtoupper((string) $r['gedcom_tag']); $who = trim($r['first_name'] . ' ' . $r['last_name']); $date = (string) ($r['date_text'] ?? ''); $y = $r['year'] !== null ? (int) $r['year'] : null;
            $out[$k . ':' . $r['id']] = ['type' => 'Feature', 'ref' => $k . ':' . $r['id'], 'geometry' => ['type' => 'Point', 'coordinates' => [(float) $lon, (float) $lat]], 'properties' => ['id' => (int) $r['id'], 'name' => trim($who . ($who !== '' && $r['type_label'] !== '' ? ' — ' : '') . $r['type_label']),
                'tag' => $tag, 'cat' => $cat[$tag] ?? 'autre', 'label' => (string) $r['type_label'], 'year' => $y, '_year' => $y, 'date' => $date, 'person_id' => (int) $r['person_id'], 'person' => $who, 'family' => explode(' / ', (string) $r['last_name'])[0], 'place' => (string) $r['name'], 'place_id' => (int) $r['place_id'],
                'address' => (string) ($r['address'] ?? ''), 'precise' => $p, 'private' => (int) $r['is_private'] === 1, 'approx' => false, 'country' => (string) ($r['country'] ?? '')], '_who' => array_values(array_filter([(int) $r['person_id'], (int) $r['p1'], (int) $r['p2']]))]; } } }
    return $out;
}
/** les personnes citées par une entité (instantané d'avant ou d'une autre source) */
function csep_people(string $json): array
{
    if (!preg_match_all('/"_?person(?:ne)?_?id"\s*:\s*"?(\d+)/i', $json, $m)) { $m = [[], []]; } $ids = array_map('intval', $m[1]);
    if (preg_match('/"(?:person_ids|persons|pids|ids)"\s*:\s*\[([\d,\s"]+)\]/', $json, $n)) { /* « ids » : les calques « Ma famille dans la rue » */ $ids = array_merge($ids, array_map('intval', preg_split('/[^\d]+/', $n[1]) ?: [])); }
    return array_values(array_filter(array_unique($ids)));
}
/**
 * Des lignes [rid, pos, json, …] prêtes à sortir : renvois vers l'arbre relus, et si $mask, vivants, confidentiels et faits privés ôtés.
 * → [lignes, nombre d'ôtées]
 */
function csep_present(PDO $pdo, array $rows, bool $mask): array
{
    $refs = []; $who = [];
    foreach ($rows as $i => $r) { if (str_contains($r[2], '"ref"')) { $o = json_decode($r[2]); if (is_string($o->ref ?? null)) { $refs[$i] = $o->ref; } } }
    $tree = $refs ? csep_tree($pdo, array_values($refs)) : [];
    foreach ($rows as $i => $r) { $who[$i] = isset($refs[$i]) ? ($tree[$refs[$i]]['_who'] ?? []) : ($mask ? csep_people($r[2]) : []); }
    $hidden = []; if ($mask) { require_once __DIR__ . '/carte_libre.php'; $hidden = cl_hidden_people($pdo, array_merge([], ...array_values($who))); }
    $out = []; $off = 0;
    foreach ($rows as $i => $r) {
        if ($mask && (array_filter($who[$i], static fn($p) => isset($hidden[$p])) || preg_match('/"(?:private|is_private)":(?:true|1|"1")/', $r[2]) || !empty($tree[$refs[$i] ?? '']['properties']['private']))) { $off++; continue; }
        if (isset($refs[$i])) { $f = $tree[$refs[$i]] ?? null; if (!$f) { continue; } unset($f['_who']); $r[2] = csep_enc($f); } // l'événement n'existe plus, ou n'a plus de lieu : la ligne ne paraît pas
        $out[] = $r; }
    return [$out, $off];
}

function csep_rows_get(PDO $pdo, array $q): never
{
    $set = safe_int($q['set'] ?? 0); $map = safe_int($q['map'] ?? 0); $after = (string) (is_scalar($q['after'] ?? '') ? $q['after'] ?? '' : ''); $states = !empty($q['states']); $mask = !csep_owner();
    $w = 'r.set_id=? AND r.deleted=0'; $a = [$set]; if ($after !== '' && preg_match('/^(-?[\d.eE+-]+)\|(.+)$/', $after, $m)) { $w .= ' AND (r.pos>? OR (r.pos=? AND r.rid>?))'; array_push($a, (float) $m[1], (float) $m[1], $m[2]); }
    if ($map > 0) { $w .= ' AND EXISTS (SELECT 1 FROM csep_on o WHERE o.map_id=? AND o.set_id=r.set_id AND o.rid=r.rid AND o.state>0)'; $a[] = $map; }
    if (!csep_has($pdo)) { json_response(['rows' => [], 'next' => '', 'rev' => 0]); }
    $s = $pdo->prepare("SELECT r.rid, r.pos, r.json FROM csep_rows r WHERE $w ORDER BY r.pos, r.rid"); foreach ($a as $i => $v) { $s->bindValue($i + 1, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR); if (is_float($v)) { $s->bindValue($i + 1, sprintf('%.17g', $v), PDO::PARAM_STR); } }
    $s->execute(); $rows = []; $bytes = 0; $next = '';
    while ($r = $s->fetch(PDO::FETCH_NUM)) { $rows[] = [(string) $r[0], (float) $r[1], (string) $r[2]]; $bytes += strlen((string) $r[2]); if (count($rows) >= 8000 || $bytes > 6000000) { $next = sprintf('%.17g', $r[1]) . '|' . $r[0]; break; } }
    $s->closeCursor(); [$rows] = csep_present($pdo, $rows, $mask); $on = [];
    if ($states && $rows) { foreach (csep_q($pdo, 'SELECT rid, map_id FROM csep_on WHERE set_id=? AND state>0', [$set]) as $r) { $on[$r['rid']][] = (int) $r['map_id']; } }
    $rev = csep_q($pdo, 'SELECT n FROM csep_seq WHERE k=1')[0]['n'] ?? 0;
    // le texte rangé sort tel quel (une chaîne dans la réponse) : jamais relu ni réécrit par PHP
    json_response(['rows' => array_map(static fn($r) => $states ? [$r[0], $r[1], $r[2], $on[$r[0]] ?? []] : $r, $rows), 'next' => $next, 'rev' => (int) $rev]); // jamais le nombre des lignes ôtées
}

/** 🔒 les calques d'une carte d'avant (données dans la Spec) : mêmes règles que les lignes rangées. → nombre d'ôtées */
function csep_mask_inline(PDO $pdo, stdClass $spec): int
{
    $n = 0; $do = static function (mixed $fc) use ($pdo, &$n): void { if (!($fc instanceof stdClass) || !is_array($fc->features ?? null)) { return; } $rows = array_map(static fn($f, $i) => [$i, 0, csep_enc($f)], $fc->features, array_keys($fc->features)); [$keep, $off] = csep_present($pdo, $rows, true); $n += $off; if ($off) { $k = array_flip(array_column($keep, 0)); $fc->features = array_values(array_filter($fc->features, static fn($i) => isset($k[$i]), ARRAY_FILTER_USE_KEY)); } };
    foreach (is_array($spec->layers ?? null) ? $spec->layers : [] as $L) { $do($L->data ?? null); }
    if (($spec->frozen ?? null) instanceof stdClass && ($spec->frozen->data ?? null) instanceof stdClass) { foreach (get_object_vars($spec->frozen->data) as $fc) { $do($fc); } }
    return $n;
}

/** 🔒 la liste des diagrammes en consultation : les Cartes à dessiner sans les vivants ni les fiches confidentielles */
function csep_guest_specs(PDO $pdo, array $rows): array
{
    if (csep_owner()) { return $rows; }
    foreach ($rows as &$r) { if (($r['kind'] ?? '') === 'cartelibre') { $s = csep_dec((string) $r['spec_json']); if (csep_mask_inline($pdo, $s)) { $r['spec_json'] = csep_enc($s); } } } unset($r); return $rows;
}

/** GET cartes_sep : ne modifie jamais la base */
function csep_get(PDO $pdo, array $q): never
{
    $op = (string) (is_scalar($q['op'] ?? '') ? $q['op'] ?? '' : ''); $has = csep_has($pdo);
    try {
        if ($op === 'rows') { csep_rows_get($pdo, $q); }
        if ($op === 'map' || $op === 'rev') {
            $id = safe_int($q['id'] ?? 0); if (!db_table_exists($pdo, 'diagrams')) { throw new LcndaBadInput('Carte introuvable.'); }
            $r = csep_map_row($pdo, $id); $st = $has ? csep_state($pdo, $id) : ['rev' => 0, 'stored' => 0, 'book_id' => null]; $book = $has && $st['book_id'] !== null ? csep_book($pdo, (int) $st['book_id']) : null; $o = ['id' => $id, 'rev' => (int) $st['rev'], 'book' => $book];
            if ($op === 'map') { $spec = (string) $r['spec_json']; if (!csep_owner()) { $s = csep_dec($spec); if (csep_mask_inline($pdo, $s)) { $spec = csep_enc($s); } } $o += ['name' => (string) $r['name'], 'spec_json' => $spec, 'stored' => (int) $st['stored'], 'unchecked' => $has && (bool) csep_q($pdo, 'SELECT 1 FROM csep_old WHERE map_id=?', [$id])]; }
            json_response($o);
        }
        if ($op === 'books') { json_response(['books' => $has ? array_values(array_filter(array_map(static fn($b) => csep_book($pdo, (int) $b['id']), csep_q($pdo, 'SELECT id FROM csep_books WHERE deleted_at IS NULL ORDER BY updated_at DESC, id DESC')))) : []]); }
        if ($op === 'sets') {
            $book = $has ? csep_book($pdo, safe_int($q['book'] ?? 0)) : null; $maps = $book ? array_column($book['maps'], 'id') : [safe_int($q['map'] ?? 0)]; if (!$has || !$maps) { json_response(['sets' => []]); }
            $in = implode(',', array_map('intval', $maps)); json_response(['sets' => array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'slot' => (string) $r['slot']], csep_q($pdo, "SELECT s.id, s.name, s.slot FROM csep_sets s WHERE s.slot IN ('data','tree') AND s.id IN (SELECT DISTINCT set_id FROM csep_on WHERE map_id IN ($in)) ORDER BY s.id"))]);
        }
        if ($op === 'rules') { json_response(['rules' => $has ? array_map(static fn($r) => ['id' => (int) $r['id'], 'map' => (int) $r['map_id'], 'name' => (string) $r['name'], 'tree' => (int) $r['tree'], 'test' => json_decode((string) $r['test_json'])], csep_q($pdo, 'SELECT * FROM csep_rules WHERE book_id=? ORDER BY id', [safe_int($q['book'] ?? 0)])) : []]); }
        if ($op === 'models') { json_response(['models' => $has ? array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'created_at' => $r['created_at']], csep_q($pdo, 'SELECT id, name, created_at FROM csep_models ORDER BY name COLLATE NOCASE, id')) : []]); }
        throw new LcndaBadInput('Lecture de carte inconnue : recharge la page.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
}

/* ═════════ « cette donnée va sur telle carte » ═════════ */

function csep_fold(mixed $v): string
{
    if (is_bool($v)) { $v = $v ? 'true' : 'false'; } if (!is_scalar($v)) { return ''; } $s = mb_strtolower((string) $v);
    if (class_exists('Normalizer')) { $s = preg_replace('/[\x{0300}-\x{036f}]/u', '', (string) Normalizer::normalize($s, Normalizer::FORM_D)) ?? $s; } else { $s = strtr($s, ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'á' => 'a', 'ã' => 'a', 'å' => 'a', 'ç' => 'c', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'í' => 'i', 'ì' => 'i', 'ñ' => 'n', 'ô' => 'o', 'ö' => 'o', 'ó' => 'o', 'ò' => 'o', 'õ' => 'o', 'û' => 'u', 'ü' => 'u', 'ù' => 'u', 'ú' => 'u', 'ÿ' => 'y']); }
    return trim($s);
}
const CSEP_GROUPS = ['@annee' => ['_year', 'year', 'annee', 'an', '_date', 'date'], '@quoi' => ['label', 'type', 'quoi', 'kind', 'cat', 'tag'], '@qui' => ['person', 'name', 'nom', 'family', 'famille'], '@lieu' => ['place', 'lieu', 'commune', '_zname']];
function csep_values(array $p, string $k): array
{
    if (!isset(CSEP_GROUPS[$k])) { return isset($p[$k]) ? [$p[$k]] : []; } $by = []; foreach ($p as $n => $x) { $by[csep_fold((string) $n)] = $x; }
    $v = []; foreach (CSEP_GROUPS[$k] as $n) { $x = array_key_exists($n, $p) ? $p[$n] : ($by[$n] ?? null); if ($x !== null && $x !== '') { $v[] = $x; } }
    if ($k === '@annee') { foreach ($v as $x) { if (is_scalar($x) && preg_match('/-?\d{3,4}/', (string) $x, $m)) { return [(int) $m[0]]; } } return []; }
    return $v;
}
/** les mêmes règles que matches() (heritage-cartes-separees.js) : {all: [{k, op, v}]} */
function csep_match(array $props, array $test): bool
{
    $all = is_array($test['all'] ?? null) ? $test['all'] : []; if (!$all) { return false; }
    $num = static function (mixed $x): ?float { $s = trim(str_replace(',', '.', is_scalar($x) ? (string) $x : 'x')); return $s !== '' && is_numeric($s) ? (float) $s : null; };
    foreach ($all as $c) {
        $vals = csep_values($props, (string) ($c['k'] ?? '')); $op = (string) ($c['op'] ?? ''); $q = csep_fold($c['v'] ?? ''); $n = $num($c['v'] ?? ''); $ok = false;
        if ($op === 'empty' || $op === 'notempty') { $full = (bool) array_filter($vals, static fn($x) => csep_fold($x) !== ''); $ok = $op === 'empty' ? !$full : $full; }
        elseif ($op === 'ne') { $ok = !array_filter($vals, static fn($x) => csep_fold($x) === $q); }
        else { foreach ($vals as $x) { $m = $num($x); if (match ($op) { 'eq' => csep_fold($x) === $q, 'has' => $q !== '' && str_contains(csep_fold($x), $q), 'lt' => $m !== null && $n !== null && $m < $n, 'le' => $m !== null && $n !== null && $m <= $n, 'gt' => $m !== null && $n !== null && $m > $n, 'ge' => $m !== null && $n !== null && $m >= $n, default => false }) { $ok = true; break; } } }
        if (!$ok) { return false; }
    }
    return true;
}
function csep_clean_test(mixed $t): array
{
    $all = is_array($t) && is_array($t['all'] ?? null) ? $t['all'] : []; if (count($all) > 12) { throw new LcndaBadInput('Une règle a au plus 12 conditions : fais-en deux.'); }
    $out = []; foreach ($all as $c) { if (is_array($c) && mb_strlen(safe_text($c['v'] ?? '')) > 200) { throw new LcndaBadInput('Une valeur de règle a au plus 200 signes.'); } if (!is_array($c)) { continue; } $k = mb_substr(safe_text($c['k'] ?? ''), 0, 80); $op = (string) ($c['op'] ?? ''); if ($k !== '' && in_array($op, ['eq', 'ne', 'has', 'lt', 'le', 'gt', 'ge', 'empty', 'notempty'], true)) { $out[] = ['k' => $k, 'op' => $op, 'v' => mb_substr(safe_text($c['v'] ?? ''), 0, 200)]; } }
    if (!$out) { throw new LcndaBadInput('Écris au moins une condition.'); } return ['all' => $out];
}
/** la carte a-t-elle un calque pour ce jeu ? sinon celui d'une autre carte du classeur est repris (même allure, mêmes lignes) */
function csep_need_layer(PDO $pdo, int $map, int $set, int $rev): void
{
    $spec = csep_dec((string) csep_map_row($pdo, $map)['spec_json']); $has = static function (stdClass $s) use ($set): ?stdClass { foreach (is_array($s->layers ?? null) ? $s->layers : [] as $L) { if (safe_int($L->store->set ?? 0) === $set) { return $L; } } return null; };
    if ($has($spec)) { return; } $L = null;
    foreach (csep_q($pdo, 'SELECT DISTINCT o.map_id FROM csep_on o JOIN diagrams d ON d.id=o.map_id WHERE o.set_id=? AND o.map_id<>?', [$set, $map]) as $m) { $x = $has(csep_dec((string) csep_map_row($pdo, (int) $m['map_id'])['spec_json'])); if ($x) { $L = csep_dec(csep_enc($x)); break; } }
    if (!$L) { $s = csep_q($pdo, 'SELECT name, slot FROM csep_sets WHERE id=?', [$set])[0] ?? ['name' => '', 'slot' => 'data']; $L = csep_dec(csep_enc(['type' => 'points', 'name' => $s['name'], 'visible' => true, 'locked' => false, 'opacity' => 1, 'blend' => 'normal', 'style' => ['mode' => $s['slot'] === 'tree' ? 'cat' : 'points', 'size' => 4.5]])); }
    $L->id = 'd' . bin2hex(random_bytes(5)); $L->store = (object) ((array) ($L->store ?? []) + []); $L->store->set = $set; $L->store->map = $map; $L->visible = true; if (!is_array($spec->layers ?? null)) { $spec->layers = []; } $spec->layers[] = $L;
    if ($rows = csep_book_common($pdo, $map)) { if (!in_array('taille', csep_own($spec), true) && property_exists($rows, 'taille')) { csep_apply($spec, 'taille', $rows->taille); } }
    csep_put_spec($pdo, $map, $spec, $rev);
}
function csep_book_common(PDO $pdo, int $map): ?stdClass { $st = csep_state($pdo, $map); return $st['book_id'] !== null ? (csep_book($pdo, (int) $st['book_id'])['common'] ?? null) : null; }
function csep_tree_set(PDO $pdo, int $book): int { $r = csep_q($pdo, "SELECT id FROM csep_sets WHERE slot='tree' AND book_id=?", [$book]); return $r ? (int) $r[0]['id'] : csep_new_set($pdo, 'Ma généalogie', 'tree', $book); }

function csep_assign(PDO $pdo, array $d): array
{
    $map = safe_int($d['map'] ?? 0); csep_map_row($pdo, $map); $st = csep_state($pdo, $map); $yes = !empty($d['on']); $rev = csep_next($pdo); $sets = []; $n = 0;
    $put = $pdo->prepare('INSERT INTO csep_on(map_id, set_id, rid, state) VALUES(?,?,?,?) ON CONFLICT(map_id, set_id, rid) DO UPDATE SET state=excluded.state'); $known = $pdo->prepare('SELECT 1 FROM csep_rows WHERE set_id=? AND rid=? AND deleted=0');
    $offs = []; // lignes de l'arbre que la carte montre d'elle-même (calque « ma généalogie ») : décochées dans le calque
    $items = is_array($d['items'] ?? null) ? $d['items'] : []; if (count($items) > CSEP_ROWS_MAX) { throw new LcndaBadInput('Cette carte a plus de 200 000 lignes : partage-la en plusieurs cartes d’un classeur.'); }
    foreach ($items as $it) {
        $ref = (string) ($it['ref'] ?? ''); $set = safe_int($it['set'] ?? 0); $rid = (string) ($it['rid'] ?? ''); $dyn = array_filter((array) ($it['dyn'] ?? []), 'is_string');
        if ($ref !== '') {
            if (!preg_match('/^[ec]:\d{1,12}$/', $ref)) { throw new LcndaBadInput('Ligne illisible.'); } if ($dyn) { foreach ($dyn as $lid) { $offs[$lid][$ref] = !$yes; } $n++; if ($yes) { continue; } }
            if ($yes && $st['book_id'] === null) { throw new LcndaBadInput('Mets d’abord la carte dans un classeur.'); }
            if ($set <= 0) { if ($st['book_id'] === null) { continue; } $set = csep_tree_set($pdo, (int) $st['book_id']); $rid = $ref; }
            if ($yes) { csep_run($pdo, 'INSERT INTO csep_rows(set_id, rid, pos, rev, deleted, json) VALUES(?,?,(SELECT COALESCE(MAX(pos),0)+1024 FROM csep_rows WHERE set_id=?),?,0,?) ON CONFLICT(set_id, rid) DO UPDATE SET deleted=0', [$set, $rid, $set, $rev, csep_enc(['type' => 'Feature', 'ref' => $ref])]); }
        }
        if ($set <= 0) { continue; } $rid = csep_rid($rid); $known->execute([$set, $rid]); $ok = (bool) $known->fetchColumn(); $known->closeCursor(); if (!$ok) { continue; }
        $put->execute([$map, $set, $rid, $yes ? 1 : 0]); $sets[$set] = true; if (!$dyn) { $n++; }
    }
    if ($yes) { foreach (array_keys($sets) as $s) { csep_need_layer($pdo, $map, $s, $rev); } }
    if ($offs) { $spec = csep_dec((string) csep_map_row($pdo, $map)['spec_json']); foreach (is_array($spec->layers ?? null) ? $spec->layers : [] as $L) { $ch = $offs[$L->id ?? ''] ?? null; if (!$ch) { continue; } $cur = array_fill_keys(array_filter((array) ($L->off ?? []), 'is_string'), true); foreach ($ch as $r => $o) { if ($o) { $cur[$r] = true; } else { unset($cur[$r]); } } if ($cur) { $L->off = array_keys($cur); } else { unset($L->off); } } csep_put_spec($pdo, $map, $spec, $rev); }
    csep_touch($pdo, $map, $rev); return ['n' => $n, 'rev' => $rev];
}

/** refait les règles d'un classeur (pour ces jeux, ou tous) ; une case cochée ou décochée à la main passe toujours devant */
function csep_rules_run(PDO $pdo, int $book, ?array $sets, int $rev, array &$hitMaps = []): int
{
    $rules = csep_q($pdo, 'SELECT * FROM csep_rules WHERE book_id=?', [$book]); $b = csep_book($pdo, $book); if (!$b || !$b['maps']) { return 0; } $maps = implode(',', array_column($b['maps'], 'id'));
    if (!$rules && !csep_q($pdo, "SELECT 1 FROM csep_on WHERE state=2 AND map_id IN ($maps) LIMIT 1")) { return 0; }
    $sets ??= array_map('intval', array_column(csep_q($pdo, "SELECT DISTINCT o.set_id FROM csep_on o JOIN csep_sets s ON s.id=o.set_id WHERE s.slot='data' AND o.map_id IN ($maps)"), 'set_id')); $by = []; foreach ($b['maps'] as $m) { $by[$m['id']] = []; }
    foreach ($rules as $r) { if (isset($by[(int) $r['map_id']])) { $by[(int) $r['map_id']][] = json_decode((string) $r['test_json'], true) ?: []; } } $n = 0;
    $add = $pdo->prepare('INSERT OR IGNORE INTO csep_on(map_id, set_id, rid, state) VALUES(?,?,?,2)'); $rem = $pdo->prepare('DELETE FROM csep_on WHERE map_id=? AND set_id=? AND rid=? AND state=2');
    foreach ($sets as $set) {
        if ((csep_q($pdo, 'SELECT slot FROM csep_sets WHERE id=?', [$set])[0]['slot'] ?? '') !== 'data') { continue; } $new = []; $on = [];
        foreach (csep_q($pdo, 'SELECT map_id, rid FROM csep_on WHERE set_id=? AND state=2', [$set]) as $o) { $on[$o['map_id'] . '|' . $o['rid']] = true; }
        foreach (csep_q($pdo, 'SELECT rid, json FROM csep_rows WHERE set_id=? AND deleted=0', [$set]) as $row) { $p = json_decode((string) $row['json'], true)['properties'] ?? []; if (!is_array($p)) { $p = []; }
            foreach ($by as $map => $tests) { $hit = false; foreach ($tests as $t) { if (csep_match($p, $t)) { $hit = true; break; } } $was = isset($on[$map . '|' . $row['rid']]); if ($hit && !$was) { $add->execute([$map, $set, $row['rid']]); if ($add->rowCount()) { $new[$map] = $hitMaps[$map] = true; $n++; } } elseif (!$hit && $was) { $rem->execute([$map, $set, $row['rid']]); $n++; $hitMaps[$map] = true; csep_touch($pdo, $map, $rev); } } }
        foreach (array_keys($new) as $map) { csep_need_layer($pdo, $map, $set, $rev); csep_touch($pdo, $map, $rev); }
    }
    return $n;
}
function csep_rule_save(PDO $pdo, array $d): array
{
    $map = safe_int($d['map'] ?? 0); $st = csep_state($pdo, $map); if ($st['book_id'] === null) { throw new LcndaBadInput('Mets d’abord la carte dans un classeur.'); } $test = csep_clean_test($d['test'] ?? null); $tree = !empty($d['tree']); $rev = csep_next($pdo); $name = mb_substr(safe_text($d['name'] ?? ''), 0, 160);
    csep_run($pdo, 'INSERT INTO csep_rules(book_id, map_id, name, test_json, tree) VALUES(?,?,?,?,?)', [(int) $st['book_id'], $map, $name, csep_enc($test), $tree ? 1 : 0]); $id = (int) $pdo->lastInsertId();
    $n = csep_rules_run($pdo, (int) $st['book_id'], null, $rev);
    if ($tree) { // l'arbre : un calque vivant qui suit la règle (vivants masqués, comme « ＋ Ajouter des données »)
        $spec = csep_dec((string) csep_map_row($pdo, $map)['spec_json']); if (!is_array($spec->layers ?? null)) { $spec->layers = []; }
        $spec->layers[] = csep_dec(csep_enc(['id' => 'g' . bin2hex(random_bytes(5)), 'type' => 'points', 'name' => $name !== '' ? $name : 'Ma généalogie (règle)', 'source' => 'clo-genea', 'params' => ['what' => 'events', 'living' => 'hide'], 'visible' => true, 'locked' => false, 'opacity' => 1, 'blend' => 'normal', 'style' => ['mode' => 'cat', 'size' => 4.5], 'rule' => $test, 'meta' => ['origin' => 'genea', 'ruleId' => $id]]));
        csep_put_spec($pdo, $map, $spec, $rev); }
    csep_touch($pdo, $map, $rev); return ['id' => $id, 'n' => $n];
}
function csep_rule_delete(PDO $pdo, int $id): array
{
    $r = csep_q($pdo, 'SELECT * FROM csep_rules WHERE id=?', [$id])[0] ?? null; if (!$r) { throw new LcndaBadInput('Règle introuvable.'); } $rev = csep_next($pdo); csep_run($pdo, 'DELETE FROM csep_rules WHERE id=?', [$id]); csep_rules_run($pdo, (int) $r['book_id'], null, $rev);
    if ((int) $r['tree'] && csep_q($pdo, 'SELECT 1 FROM diagrams WHERE id=?', [(int) $r['map_id']])) { $spec = csep_dec((string) csep_map_row($pdo, (int) $r['map_id'])['spec_json']); $spec->layers = array_values(array_filter((array) ($spec->layers ?? []), static fn($L) => safe_int($L->meta->ruleId ?? 0) !== $id)); csep_put_spec($pdo, (int) $r['map_id'], $spec, $rev); }
    return ['rule' => ['map' => (int) $r['map_id'], 'name' => $r['name'], 'tree' => (int) $r['tree'], 'test' => json_decode((string) $r['test_json'])]];
}

/* ═════════ fichier de projet, modèles ═════════ */

/** les lignes d'une carte pour un fichier : {sets: {numéro: {name, slot, rows}}, masked} ; les renvois vers l'arbre deviennent des lignes ordinaires */
function csep_export_map(PDO $pdo, int $id, string $specJson, bool $mask = true): array
{
    $spec = csep_dec($specJson); $sets = []; $masked = $mask ? csep_mask_inline($pdo, $spec) : 0; if (csep_has($pdo)) {
        foreach (csep_stores($spec) as $s) { $n = safe_int($s->set ?? 0); if ($n <= 0 || isset($sets[$n])) { continue; } $o = csep_q($pdo, 'SELECT name, slot FROM csep_sets WHERE id=?', [$n])[0] ?? null; if (!$o) { continue; }
            $rows = array_map(static fn($r) => [(string) $r['rid'], (float) $r['pos'], (string) $r['json']], csep_q($pdo, 'SELECT r.rid, r.pos, r.json FROM csep_rows r JOIN csep_on o ON o.set_id=r.set_id AND o.rid=r.rid WHERE r.set_id=? AND r.deleted=0 AND o.map_id=? AND o.state>0 ORDER BY r.pos, r.rid', [$n, $id]));
            if ($mask) { [$rows, $off] = csep_present($pdo, $rows, true); $masked += $off; $rows = array_map(static function ($r) { if (!str_contains($r[2], '"ref"')) { return $r; } $f = json_decode($r[2]); if (is_string($f->ref ?? null)) { unset($f->ref, $f->properties->id, $f->properties->person_id, $f->properties->place_id); $r[0] = str_replace(':', '-', $r[0]); $r[2] = csep_enc($f); } return $r; }, $rows); }
            $sets[$n] = ['name' => (string) $o['name'], 'slot' => $o['slot'] === 'frozen' ? 'frozen' : 'data', 'rows' => $rows]; } }
    unset($spec->own); return ['spec_json' => csep_enc($spec), 'sets' => (object) $sets, 'masked' => $masked];
}
/** l'inverse : $new est déjà dans « diagrams » avec cette Spec ; les jeux sont recréés. Tout est vérifié (un fichier reçu n'est pas sûr) ; un renvoi vers l'arbre n'est gardé que pour un modèle d'ici ($mine). */
function csep_import_map(PDO $pdo, int $new, array $file, bool $mine = false): void
{
    $r = csep_map_row($pdo, $new); $spec = csep_dec((string) $r['spec_json']); $stores = csep_stores($spec); if (!$stores) { return; } csep_ensure($pdo); $rev = csep_next($pdo); $ids = []; $sets = is_array($file['sets'] ?? null) ? $file['sets'] : []; $total = 0;
    foreach ($stores as $s) { $k = safe_int($s->set ?? 0); if (!isset($ids[$k])) { $o = is_array($sets[$k] ?? null) ? $sets[$k] : []; $ids[$k] = csep_new_set($pdo, safe_text($o['name'] ?? ''), ($o['slot'] ?? '') === 'frozen' ? 'frozen' : 'data'); $rows = is_array($o['rows'] ?? null) ? $o['rows'] : []; if (!$mine) { $rows = array_values(array_filter($rows, static fn($u) => !(is_array($u) && is_string($u[2] ?? null) && isset(json_decode($u[2])->ref)))); } $total += count($rows);
            if ($total > CSEP_ROWS_MAX) { throw new LcndaBadInput('Ce fichier a plus de 200 000 lignes.'); } csep_write_rows($pdo, $new, $ids[$k], ['up' => $rows], 0, $rev, true); }
        $s->set = $ids[$k]; $s->map = $new; }
    unset($spec->own); csep_put_spec($pdo, $new, $spec, $rev); csep_run($pdo, 'UPDATE csep_maps SET stored=1 WHERE map_id=?', [$new]);
}
function csep_new_map(PDO $pdo, string $name, string $specJson): int
{
    $o = json_decode($specJson); if (!($o instanceof stdClass) || !is_array($o->layers ?? null) || strlen($specJson) > DIAGRAM_SPEC_MAX) { throw new LcndaBadInput('Carte illisible.'); }
    csep_run($pdo, "INSERT INTO diagrams(name, kind, spec_json, position) VALUES(?, 'cartelibre', ?, (SELECT COALESCE(MAX(position),0)+10 FROM diagrams))", [mb_substr($name !== '' ? $name : 'Ma carte', 0, 200), $specJson]); return (int) $pdo->lastInsertId();
}

/* ═════════ POST cartes_sep_write (dans la transaction de api.php ; jamais en consultation : kiosk_guard) ═════════ */

function csep_write(PDO $pdo, array $d): array
{
    if (!csep_owner()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
    csep_ensure($pdo); $op = (string) (is_scalar($d['op'] ?? '') ? $d['op'] ?? '' : ''); $id = safe_int($d['id'] ?? 0); $name = mb_substr(safe_text($d['name'] ?? ''), 0, 200);
    switch ($op) {
        case 'save': return csep_save($pdo, $d);
        case 'stage':
            $t = (string) ($d['token'] ?? ''); if (!preg_match('/^[\w-]{1,60}$/', $t) || !is_array($d['sets'] ?? null)) { throw new LcndaBadInput('Morceau illisible.'); }
            if ((int) csep_q($pdo, 'SELECT count(*) AS n FROM csep_stage WHERE token=?', [$t])[0]['n'] > 400) { throw new LcndaBadInput('Cette carte est trop lourde.'); }
            csep_run($pdo, 'INSERT OR REPLACE INTO csep_stage(token, seq, json) VALUES(?,?,?)', [$t, safe_int($d['seq'] ?? 0), csep_enc($d['sets'])]); return ['ok' => true];
        case 'checked': csep_run($pdo, 'DELETE FROM csep_old WHERE map_id=?', [$id]); return ['id' => $id];
        case 'rollback':
            $o = csep_q($pdo, 'SELECT spec_json FROM csep_old WHERE map_id=?', [$id]); if (!$o) { throw new LcndaBadInput('Rien à remettre.'); } $st = csep_state($pdo, $id); $rev = csep_next($pdo);
            csep_erase_map($pdo, $id); csep_run($pdo, 'UPDATE diagrams SET spec_json=? WHERE id=?', [$o[0]['spec_json'], $id]); if ($st['book_id'] !== null) { csep_touch($pdo, $id, $rev, true); csep_run($pdo, 'UPDATE csep_maps SET book_id=?, position=? WHERE map_id=?', [$st['book_id'], $st['position'], $id]); } return ['id' => $id];
        case 'book_new':
            csep_run($pdo, 'INSERT INTO csep_books(name) VALUES(?)', [$name !== '' ? $name : 'Mon classeur de cartes']); $b = (int) $pdo->lastInsertId();
            foreach (array_map('intval', (array) ($d['maps'] ?? [])) as $m) { csep_enter($pdo, $m, $b, null); } log_change($pdo, 'meta', 0, 'create', 'Classeur de cartes créé'); return ['book' => csep_book($pdo, $b)];
        case 'book_name': csep_need_book($pdo, $id); if ($name === '') { throw new LcndaBadInput('Donne un nom au classeur.'); } csep_run($pdo, 'UPDATE csep_books SET name=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$name, $id]); return ['book' => csep_book($pdo, $id)];
        case 'book_add': // une carte qui existe (elle garde son allure), ou une neuve (elle prend les réglages communs)
            $m = safe_int($d['map'] ?? 0); $new = false; if ($m <= 0) { $m = csep_new_map($pdo, $name, (string) ($d['spec_json'] ?? '')); csep_after_copy($pdo, $m); $new = true; } elseif (csep_state($pdo, $m)['book_id'] !== null && csep_book($pdo, (int) csep_state($pdo, $m)['book_id'])) { throw new LcndaBadInput('Cette carte est déjà dans un classeur : sors-la d’abord, ou duplique-la.'); }
            csep_enter($pdo, $m, $id, isset($d['position']) ? safe_int($d['position']) : null, $new); return ['id' => $m, 'book' => csep_book($pdo, $id)];
        case 'book_order': csep_need_book($pdo, $id); foreach (array_values((array) ($d['ids'] ?? [])) as $i => $m) { csep_run($pdo, 'UPDATE csep_maps SET position=? WHERE map_id=? AND book_id=?', [$i + 1, safe_int($m), $id]); } return ['book' => csep_book($pdo, $id)];
        case 'book_out': // la carte repart seule avec sa copie des lignes partagées ; les anciennes marques restent pour ↶ (book_back)
            $st = csep_state($pdo, $id); if ($st['book_id'] === null) { throw new LcndaBadInput('Cette carte n’est pas dans un classeur.'); } $row = csep_map_row($pdo, $id); $spec = csep_dec((string) $row['spec_json']); $rev = csep_next($pdo); $swap = [];
            foreach (csep_stores($spec) as $s) { $n = safe_int($s->set ?? 0); if ($n > 0 && csep_q($pdo, 'SELECT 1 FROM csep_on WHERE set_id=? AND map_id<>? AND state>0 LIMIT 1', [$n, $id])) { $c = csep_copy_set($pdo, $n, $id, $id); $swap[$c] = $n; $s->set = $c; } }
            $own = $spec->own ?? []; unset($spec->own); csep_put_spec($pdo, $id, $spec, $rev); csep_run($pdo, 'UPDATE csep_maps SET book_id=NULL WHERE map_id=?', [$id]);
            return ['id' => $id, 'undo' => ['id' => $id, 'book' => (int) $st['book_id'], 'position' => (int) $st['position'], 'own' => $own, 'swap' => (object) $swap]];
        case 'book_back':
            csep_need_book($pdo, safe_int($d['book'] ?? 0)); $spec = csep_dec((string) csep_map_row($pdo, $id)['spec_json']); $swap = (array) ($d['swap'] ?? []); foreach (csep_stores($spec) as $s) { $o = safe_int($swap[(string) ($s->set ?? '')] ?? 0); if ($o > 0 && csep_q($pdo, 'SELECT 1 FROM csep_on WHERE set_id=? AND map_id=? LIMIT 1', [$o, $id])) { foreach (['csep_rows', 'csep_on'] as $t) { csep_run($pdo, "DELETE FROM $t WHERE set_id=?", [$s->set]); } csep_run($pdo, 'DELETE FROM csep_sets WHERE id=?', [$s->set]); $s->set = $o; } }
            $spec->own = array_values(array_intersect(array_keys(CSEP_SETTINGS), (array) ($d['own'] ?? []))); csep_put_spec($pdo, $id, $spec, csep_next($pdo)); csep_run($pdo, 'UPDATE csep_maps SET book_id=?, position=? WHERE map_id=?', [safe_int($d['book'] ?? 0), safe_int($d['position'] ?? 0), $id]); return ['id' => $id];
        case 'book_trash': csep_need_book($pdo, $id); csep_run($pdo, "UPDATE csep_books SET deleted_at=datetime('now') WHERE id=?", [$id]); log_change($pdo, 'meta', 0, 'delete', 'Classeur de cartes défait (les cartes restent)'); return ['id' => $id];
        case 'book_restore': csep_run($pdo, 'UPDATE csep_books SET deleted_at=NULL WHERE id=?', [$id]); return ['id' => $id];
        case 'copy': // ⧉ dupliquer l'onglet : ses lignes sont recopiées, les deux cartes sont indépendantes
            $r = csep_map_row($pdo, $id); $st = csep_state($pdo, $id); $m = csep_new_map($pdo, $name !== '' ? $name : mb_substr($r['name'] . ' (copie)', 0, 200), '{"layers":[]}'); csep_run($pdo, 'UPDATE diagrams SET spec_json=? WHERE id=?', [$r['spec_json'], $m]); csep_after_copy($pdo, $m);
            csep_run($pdo, 'INSERT OR IGNORE INTO diagram_links(diagram_id, entity_type, entity_id) SELECT ?, entity_type, entity_id FROM diagram_links WHERE diagram_id=?', [$m, $id]);
            if ($st['book_id'] !== null && csep_book($pdo, (int) $st['book_id'])) { csep_run($pdo, 'UPDATE csep_maps SET position=position+1 WHERE book_id=? AND position>?', [(int) $st['book_id'], (int) $st['position']]); csep_touch($pdo, $m, csep_next($pdo), true); csep_run($pdo, 'UPDATE csep_maps SET book_id=?, position=? WHERE map_id=?', [(int) $st['book_id'], (int) $st['position'] + 1, $m]); }
            return ['id' => $m];
        case 'layer_copy': // un calque vers une autre carte : mêmes lignes (liées, dans un classeur) ou une copie à part
            $to = safe_int($d['to'] ?? 0); $src = csep_dec((string) csep_map_row($pdo, $id)['spec_json']); $L = null; foreach ((array) ($src->layers ?? []) as $x) { if (($x->id ?? '') === ($d['lid'] ?? null)) { $L = csep_dec(csep_enc($x)); } } if (!$L) { throw new LcndaBadInput('Calque introuvable.'); }
            $dst = csep_dec((string) csep_map_row($pdo, $to)['spec_json']); $rev = csep_next($pdo); $L->id = 'd' . bin2hex(random_bytes(5)); $set = safe_int($L->store->set ?? 0);
            if ($set > 0 && empty($L->source)) { $a = csep_state($pdo, $id)['book_id']; $linked = !empty($d['linked']) && $a !== null && $a === csep_state($pdo, $to)['book_id'];
                if ($linked) { csep_run($pdo, 'INSERT INTO csep_on(map_id, set_id, rid, state) SELECT ?, set_id, rid, 1 FROM csep_on WHERE map_id=? AND set_id=? AND state>0 ON CONFLICT(map_id, set_id, rid) DO UPDATE SET state=1', [$to, $id, $set]); foreach ((array) ($dst->layers ?? []) as $x) { if (safe_int($x->store->set ?? 0) === $set) { csep_touch($pdo, $to, $rev); return ['id' => $to, 'lid' => $x->id ?? '']; } } } else { $L->store->set = csep_copy_set($pdo, $set, $id, $to); } $L->store->map = $to; }
            if (!is_array($dst->layers ?? null)) { $dst->layers = []; } $dst->layers[] = $L; csep_put_spec($pdo, $to, $dst, $rev); return ['id' => $to, 'lid' => $L->id];
        case 'assign': return csep_assign($pdo, $d);
        case 'rule_save': return csep_rule_save($pdo, $d);
        case 'rule_delete': return csep_rule_delete($pdo, $id);
        case 'model_save':
            $r = csep_map_row($pdo, $id); $x = csep_export_map($pdo, $id, (string) $r['spec_json'], false); if (empty($d['rows'])) { foreach ($x['sets'] as $k => $s) { $s['rows'] = []; $x['sets']->$k = $s; } $s = csep_dec($x['spec_json']); foreach ((array) ($s->layers ?? []) as $L) { if (isset($L->data->features)) { $L->data->features = []; } } unset($s->frozen); $x['spec_json'] = csep_enc($s); }
            csep_run($pdo, 'INSERT INTO csep_models(name, json) VALUES(?,?)', [$name !== '' ? $name : (string) $r['name'], csep_enc($x)]); return ['id' => (int) $pdo->lastInsertId()];
        case 'model_use':
            $r = csep_q($pdo, 'SELECT name, json FROM csep_models WHERE id=?', [$id])[0] ?? null; if (!$r) { throw new LcndaBadInput('Modèle introuvable.'); } $x = json_decode((string) $r['json'], true); $m = csep_new_map($pdo, $name !== '' ? $name : (string) $r['name'], '{"layers":[]}'); csep_run($pdo, 'UPDATE diagrams SET spec_json=? WHERE id=?', [(string) $x['spec_json'], $m]); csep_import_map($pdo, $m, $x, true); $b = safe_int($d['book'] ?? 0); if ($b > 0) { csep_enter($pdo, $m, $b, null); } return ['id' => $m];
        case 'model_delete': $r = csep_q($pdo, 'SELECT name, json FROM csep_models WHERE id=?', [$id])[0] ?? null; if (!$r) { throw new LcndaBadInput('Modèle introuvable.'); } csep_run($pdo, 'DELETE FROM csep_models WHERE id=?', [$id]); csep_run($pdo, "DELETE FROM csep_stage WHERE token LIKE 'modele-%' AND at < datetime('now','-1 day')"); $t = 'modele-' . bin2hex(random_bytes(6)); csep_run($pdo, 'INSERT INTO csep_stage(token, seq, json) VALUES(?,0,?)', [$t, csep_enc(['name' => $r['name'], 'json' => $r['json']])]); return ['undo' => $t];
        case 'model_restore': $r = csep_q($pdo, 'SELECT json FROM csep_stage WHERE token=? AND seq=0', [(string) ($d['token'] ?? '')])[0] ?? null; $x = $r && str_starts_with((string) $d['token'], 'modele-') ? json_decode((string) $r['json'], true) : null; if (!is_array($x)) { throw new LcndaBadInput('Trop tard pour annuler.'); } csep_run($pdo, 'INSERT INTO csep_models(name, json) VALUES(?,?)', [(string) $x['name'], (string) $x['json']]); csep_run($pdo, 'DELETE FROM csep_stage WHERE token=?', [(string) $d['token']]); return ['id' => (int) $pdo->lastInsertId()];
    }
    throw new LcndaBadInput('Écriture de carte inconnue : recharge la page.');
}
