<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 💡 Idées inattendues, suite — lot « a » (maquette VALIDÉE : docs/design/idees-inattendues-2.html, idées 1 à 10).
 *  🎬 Ma vidéothèque (les vidéos des médias + année, lieu, chapitres, « qui est à l'écran », reprise) ;
 *  📖 Ma liseuse (EPUB et PDF gardés dans media/livres/ ; marque-pages, surlignages, notes ; lien à un ancêtre ou un lieu) ;
 *  ☎️ Répondeur des souvenirs (les thèmes des voix du « mur des voix ») ; 📚 Wiki de la famille (pages, @liens, « pages qui en parlent ») ;
 *  ✍️ Atelier du roman familial (plan, scènes, versions) ; 💬 Messages d'un proche disparu (fils importés, 🔒 confidentiels) ;
 *  📨 Boîtes mail .mbox (les mails choisis, 🔒 confidentiels) ; 🔗 Signets par ancêtre (« vérifier » sur clic seulement).
 *  L'écran de veille et le réveil n'ont rien ici : ils vivent dans le navigateur (app-inattendues-2a.js).
 *
 *  🌐 Aucune connexion, sauf « 🔎 Vérifier » d'un signet, sur un clic : une demande (2 Ko au plus, 20 s au plus, adresse publique
 *     seulement, redirections revérifiées) avec les aides de la vérification des liens (lib/collections.php).
 *  🔒 Consultation et invités du réseau (lecture seule) : jamais les messages, les mails ni les brouillons du roman ; jamais une personne
 *     vivante (ou probablement vivante) ou confidentielle (liens, signets, @mentions du wiki masquées). Aucun export ne lit ces tables.
 *  🔒 Une GET n'écrit jamais : les tables sont créées au premier POST (i2a_ensure) ; les lectures vérifient db_table_exists.
 *  Écrans : assets/js/app-inattendues-2a.js (+ -core, heritage-inattendues-2a*.js). Essai : tests/test-inattendues-2a.js.
 */

const I2A_THEMES = ['guerre', 'ecole', 'recettes', 'fetes', 'travail', 'enfance', 'chansons', 'amour', 'voyages', 'autre'];
const I2A_BOOK_MAX = 300 * 1024 * 1024;
const I2A_THREAD_MAX = 100000; // messages d'une conversation : gardés tous et relus tous, ou refusés (jamais coupés sans le dire)

function i2a_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo); if (isset($done[$k])) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_videos (media_id INTEGER PRIMARY KEY, year INTEGER NOT NULL DEFAULT 0, place TEXT NOT NULL DEFAULT '', persons TEXT NOT NULL DEFAULT '[]',
        chapters TEXT NOT NULL DEFAULT '[]', pos REAL NOT NULL DEFAULT 0, watched INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_books (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL DEFAULT 'epub', title TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '',
        path TEXT NOT NULL DEFAULT '', fhash TEXT NOT NULL DEFAULT '', size INTEGER NOT NULL DEFAULT 0, person_id INTEGER NOT NULL DEFAULT 0, reason TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '',
        pos TEXT NOT NULL DEFAULT '', added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_marks (id INTEGER PRIMARY KEY AUTOINCREMENT, book_id INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT 'mark', loc TEXT NOT NULL DEFAULT '',
        text TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_voice_themes (vkey TEXT PRIMARY KEY, themes TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_wiki (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_roman (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_roman_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, roman_id INTEGER NOT NULL, label TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}',
        at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_threads (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL DEFAULT '', me TEXT NOT NULL DEFAULT '', person_id INTEGER NOT NULL DEFAULT 0,
        source TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, thread_id INTEGER NOT NULL, ts TEXT NOT NULL DEFAULT '', sender TEXT NOT NULL DEFAULT '',
        me INTEGER NOT NULL DEFAULT 0, body TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'text')");
    $pdo->exec('CREATE INDEX IF NOT EXISTS i2a_msgs_t ON i2a_msgs(thread_id, ts)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_mails (id INTEGER PRIMARY KEY AUTOINCREMENT, box TEXT NOT NULL DEFAULT '', mfrom TEXT NOT NULL DEFAULT '', mto TEXT NOT NULL DEFAULT '',
        subject TEXT NOT NULL DEFAULT '', mdate TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', person_ids TEXT NOT NULL DEFAULT '[]', mhash TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i2a_bookmarks (id INTEGER PRIMARY KEY AUTOINCREMENT, person_id INTEGER NOT NULL DEFAULT 0, url TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '', status INTEGER NOT NULL DEFAULT 0, ok INTEGER NOT NULL DEFAULT -1, final_url TEXT NOT NULL DEFAULT '', error TEXT NOT NULL DEFAULT '', checked_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec('CREATE INDEX IF NOT EXISTS i2a_bookmarks_p ON i2a_bookmarks(person_id)');
    $done[$k] = true;
}
function i2a_has(PDO $pdo, string $t): bool { return db_table_exists($pdo, $t); }
/** lecture seule : mode consultation ou appareil invité du réseau de la maison */
function i2a_ro(): bool { return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null); }
function i2a_txt(mixed $v, int $max): string
{
    $s = is_scalar($v) ? (string) $v : '';
    if (!mb_check_encoding($s, 'UTF-8')) { $s = mb_convert_encoding($s, 'UTF-8', 'Windows-1252'); }
    $s = preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u', '', $s) ?? '';
    return mb_substr(trim($s), 0, $max);
}
/** un long texte écrit par la personne : gardé en entier, ou refusé avec des mots (jamais coupé sans le dire) */
function i2a_whole(mixed $v, int $max): string
{
    $s = i2a_txt($v, PHP_INT_MAX);
    if (mb_strlen($s) > $max) { throw new LcndaBadInput(i18n_t('Un des textes est trop long ({n} signes au plus) : rien n’a été enregistré. Coupe-le en deux, puis recommence.', ['n' => number_format($max, 0, ',', ' ')])); }
    return $s;
}
function i2a_ids(mixed $v, int $max = 200): array
{
    return array_values(array_unique(array_filter(array_map('intval', is_array($v) ? array_slice($v, 0, $max) : []), static fn($x) => $x > 0)));
}
function i2a_json(mixed $v): string { return (string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }
function i2a_dec(?string $s, mixed $def = []): mixed { $d = json_decode((string) $s, true); return $d ?? $def; }

/** les personnes citées : nom, années ; « hidden » = vivante, probablement vivante (moins de 100 ans, sans décès) ou confidentielle */
function i2a_persons(PDO $pdo, array $ids): array
{
    $ids = i2a_ids($ids, 5000);
    if (!$ids) { return []; }
    $out = [];
    $hasPriv = (bool) array_filter($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), static fn($c) => $c['name'] === 'is_private');
    foreach (array_chunk($ids, 400) as $chunk) {
        $in = implode(',', $chunk);
        $rows = $pdo->query("SELECT id, first_name, last_name, gender, COALESCE(living_status,'unknown') AS st" . ($hasPriv ? ', COALESCE(is_private,0) AS priv' : ', 0 AS priv') . " FROM persons WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC);
        $years = [];
        foreach ($pdo->query("SELECT e.person_id AS pid, MIN(CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') THEN e.year END) AS b, MAX(CASE WHEN t.gedcom_tag IN ('DEAT','BURI','CREM') THEN COALESCE(e.year, 1) END) AS d
            FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ($in) GROUP BY e.person_id")->fetchAll(PDO::FETCH_ASSOC) as $y) { $years[(int) $y['pid']] = $y; }
        foreach ($rows as $r) {
            $id = (int) $r['id']; $b = (int) ($years[$id]['b'] ?? 0); $d = (int) ($years[$id]['d'] ?? 0); $st = (string) $r['st'];
            $hidden = (int) $r['priv'] === 1 || $st === 'living' || ($st !== 'deceased' && !$d && !($b > 0 && $b <= (int) date_ici('Y') - 100));
            $name = trim(preg_replace('/\s+/', ' ', trim((string) $r['first_name']) . ' ' . trim((string) $r['last_name'])) ?? '');
            $out[$id] = ['id' => $id, 'name' => $name !== '' ? $name : i18n_t('Sans nom'), 'by' => $b ?: null, 'dy' => $d > 1 ? $d : null, 'gender' => (string) $r['gender'], 'hidden' => $hidden];
        }
    }
    return $out;
}
/** en lecture seule, les personnes cachées disparaissent ; sinon toutes (avec leur drapeau) */
function i2a_visible(array $persons): array
{
    if (!i2a_ro()) { return $persons; }
    return array_filter($persons, static fn($p) => empty($p['hidden']));
}
/** « @[Nom|12] » d'une personne cachée → « @[…] » en lecture seule */
function i2a_mask_mentions(PDO $pdo, string $text): string
{
    if (!i2a_ro() || !str_contains($text, '@[')) { return $text; }
    preg_match_all('/@\[[^\]|]{1,80}\|(\d+)\]/', $text, $m);
    $p = i2a_persons($pdo, array_map('intval', $m[1] ?? []));
    return (string) preg_replace_callback('/@\[([^\]|]{1,80})\|(\d+)\]/', static fn($x) => !empty($p[(int) $x[2]]['hidden']) || !isset($p[(int) $x[2]]) ? '[…]' : $x[0], $text);
}

/* ═════════ 🎬 Ma vidéothèque ═════════ */
function i2a_videos(PDO $pdo): array
{
    $dur = in_array('duration_seconds', array_column($pdo->query('PRAGMA table_info(media)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true) ? 'duration_seconds' : '0 AS duration_seconds';
    $rows = $pdo->query("SELECT id, title, description, filename, date_text, $dur, created_at FROM media WHERE media_type='video' ORDER BY id DESC")->fetchAll(PDO::FETCH_ASSOC);
    $meta = [];
    if (i2a_has($pdo, 'i2a_videos')) { foreach ($pdo->query('SELECT * FROM i2a_videos')->fetchAll(PDO::FETCH_ASSOC) as $m) { $meta[(int) $m['media_id']] = $m; } }
    // les fiches rattachées dans les médias comptent aussi pour « qui est à l'écran »
    $linked = [];
    if ($rows) {
        $in = implode(',', array_map(static fn($r) => (int) $r['id'], $rows));
        foreach ($pdo->query("SELECT media_id, entity_id FROM media_links WHERE entity_type='person' AND media_id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $l) { $linked[(int) $l['media_id']][] = (int) $l['entity_id']; }
    }
    $all = [];
    foreach ($rows as $r) { foreach (array_merge(i2a_ids(i2a_dec($meta[(int) $r['id']]['persons'] ?? '[]')), $linked[(int) $r['id']] ?? []) as $pid) { $all[] = $pid; } }
    $persons = i2a_persons($pdo, $all); $vis = i2a_visible($persons);
    $out = [];
    foreach ($rows as $r) {
        $id = (int) $r['id']; $m = $meta[$id] ?? [];
        $pids = array_values(array_unique(array_merge(i2a_ids(i2a_dec($m['persons'] ?? '[]')), $linked[$id] ?? [])));
        if (i2a_ro() && array_filter($pids, static fn($p) => !isset($vis[$p]))) {
            // une vidéo où paraît une personne vivante ou confidentielle n'est pas montrée en consultation
            continue;
        }
        $year = (int) ($m['year'] ?? 0); if (!$year && preg_match('/\b(1[89]\d\d|20\d\d)\b/', (string) $r['date_text'], $y)) { $year = (int) $y[1]; }
        $out[] = ['id' => $id, 'title' => (string) ($r['title'] ?: $r['filename']), 'description' => (string) $r['description'], 'filename' => (string) $r['filename'], 'date_text' => (string) $r['date_text'],
            'duration' => (float) ($r['duration_seconds'] ?? 0), 'year' => $year, 'place' => (string) ($m['place'] ?? ''), 'persons' => array_values(array_filter($pids, static fn($p) => isset($vis[$p]))),
            'own_persons' => i2a_ids(i2a_dec($m['persons'] ?? '[]')), 'chapters' => i2a_dec($m['chapters'] ?? '[]'), 'pos' => (float) ($m['pos'] ?? 0), 'watched' => (int) ($m['watched'] ?? 0),
            'exists' => $r['filename'] !== '' && is_file(MEDIA_DIR . '/' . basename((string) $r['filename']))];
    }
    return ['videos' => $out, 'persons' => (object) array_map(static fn($p) => ['id' => $p['id'], 'name' => $p['name'], 'by' => $p['by'], 'dy' => $p['dy']], $vis), 'ro' => i2a_ro()];
}
function i2a_video_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['media_id'] ?? 0);
    $ok = $pdo->prepare("SELECT 1 FROM media WHERE id=? AND media_type='video'"); $ok->execute([$id]); $exists = (bool) $ok->fetchColumn(); $ok->closeCursor();
    if (!$exists) { throw new LcndaBadInput(i18n_t('Vidéo introuvable.')); }
    $chapters = [];
    foreach (array_slice(is_array($d['chapters'] ?? null) ? $d['chapters'] : [], 0, 200) as $c) {
        if (!is_array($c)) { continue; } $t = max(0, (float) ($c['t'] ?? 0)); $title = i2a_txt($c['title'] ?? '', 120); if ($title === '') { continue; }
        $chapters[] = ['t' => round($t, 1), 'title' => $title];
    }
    usort($chapters, static fn($a, $b) => $a['t'] <=> $b['t']);
    $old = $pdo->prepare('SELECT * FROM i2a_videos WHERE media_id=?'); $old->execute([$id]); $prev = $old->fetch(PDO::FETCH_ASSOC) ?: null; $old->closeCursor();
    $pdo->prepare("INSERT INTO i2a_videos(media_id, year, place, persons, chapters, updated_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(media_id) DO UPDATE SET year=excluded.year, place=excluded.place, persons=excluded.persons, chapters=excluded.chapters, updated_at=CURRENT_TIMESTAMP")
        ->execute([$id, max(0, min(2200, safe_int($d['year'] ?? 0))), i2a_txt($d['place'] ?? '', 160), i2a_json(i2a_ids($d['persons'] ?? [])), i2a_json($chapters)]);
    return ['ok' => true, 'before' => $prev ? ['media_id' => $id, 'year' => (int) $prev['year'], 'place' => $prev['place'], 'persons' => i2a_dec($prev['persons']), 'chapters' => i2a_dec($prev['chapters'])] : ['media_id' => $id, 'year' => 0, 'place' => '', 'persons' => [], 'chapters' => []]];
}
function i2a_video_pos(PDO $pdo, array $d): array
{
    $id = safe_int($d['media_id'] ?? 0); if ($id <= 0) { throw new LcndaBadInput(i18n_t('Vidéo introuvable.')); }
    $pos = max(0, (float) ($d['pos'] ?? 0)); $watched = !empty($d['watched']) ? 1 : 0;
    $pdo->prepare('INSERT INTO i2a_videos(media_id, pos, watched) VALUES(?,?,?) ON CONFLICT(media_id) DO UPDATE SET pos=excluded.pos, watched=MAX(watched, excluded.watched)')->execute([$id, $pos, $watched]);
    return ['ok' => true];
}

/* ═════════ 📖 Ma liseuse ═════════ */
function i2a_book_out(array $b, array $persons): array
{
    $pid = (int) $b['person_id'];
    return ['id' => (int) $b['id'], 'kind' => (string) $b['kind'], 'title' => (string) $b['title'], 'author' => (string) $b['author'], 'size' => (int) $b['size'],
        'person_id' => isset($persons[$pid]) ? $pid : 0, 'person' => isset($persons[$pid]) ? $persons[$pid]['name'] : '', 'reason' => isset($persons[$pid]) ? (string) $b['reason'] : '',
        'place' => (string) $b['place'], 'pos' => i2a_dec($b['pos'], null), 'added_at' => (string) $b['added_at']];
}
function i2a_books(PDO $pdo): array
{
    if (!i2a_has($pdo, 'i2a_books')) { return ['books' => [], 'ro' => i2a_ro()]; }
    $rows = $pdo->query("SELECT * FROM i2a_books WHERE removed_at='' ORDER BY title COLLATE NOCASE")->fetchAll(PDO::FETCH_ASSOC);
    $persons = i2a_visible(i2a_persons($pdo, array_map(static fn($b) => (int) $b['person_id'], $rows)));
    return ['books' => array_map(static fn($b) => i2a_book_out($b, $persons), $rows), 'ro' => i2a_ro()];
}
function i2a_book(PDO $pdo, int $id): array
{
    if (!i2a_has($pdo, 'i2a_books')) { throw new LcndaBadInput(i18n_t('Livre introuvable.')); }
    $s = $pdo->prepare("SELECT * FROM i2a_books WHERE id=? AND removed_at=''"); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$b) { throw new LcndaBadInput(i18n_t('Livre introuvable.')); }
    $persons = i2a_visible(i2a_persons($pdo, [(int) $b['person_id']]));
    $m = $pdo->prepare("SELECT id, kind, loc, text, note, color, created_at FROM i2a_marks WHERE book_id=? AND removed_at='' ORDER BY id"); $m->execute([$id]);
    return ['book' => i2a_book_out($b, $persons), 'marks' => $m->fetchAll(PDO::FETCH_ASSOC), 'ro' => i2a_ro()];
}
/** EPUB (zip qui commence par « mimetype » / PK) ou PDF (%PDF) : vérifié aux premiers octets */
function i2a_book_sniff(string $h): string
{
    if (str_starts_with($h, '%PDF-')) { return 'pdf'; }
    if (str_starts_with($h, "PK\x03\x04")) { return 'epub'; }
    return '';
}
function i2a_book_upload(PDO $pdo, ?array $file, array $d): array
{
    if (!$file || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file((string) $file['tmp_name'])) { throw new LcndaBadInput(i18n_t('Le fichier n’a pas été reçu.')); }
    $tmp = (string) $file['tmp_name'];
    if ((int) filesize($tmp) > I2A_BOOK_MAX) { throw new LcndaBadInput(i18n_t('Ce livre est trop gros (300 Mo au plus).')); }
    $kind = i2a_book_sniff((string) file_get_contents($tmp, false, null, 0, 8));
    if ($kind === '') { throw new LcndaBadInput(i18n_t('Ce fichier n’est ni un EPUB ni un PDF.')); }
    $hash = (string) sha1_file($tmp);
    $ex = $pdo->prepare('SELECT id FROM i2a_books WHERE fhash=? ORDER BY id LIMIT 1'); $ex->execute([$hash]); $old = (int) $ex->fetchColumn(); $ex->closeCursor();
    if ($old) { $pdo->prepare("UPDATE i2a_books SET removed_at='' WHERE id=?")->execute([$old]); return ['id' => $old, 'dup' => true]; }
    $dir = MEDIA_DIR . '/livres'; if (!is_dir($dir)) { @mkdir($dir, 0775, true); }
    $rel = 'livres/' . substr($hash, 0, 24) . '.' . $kind;
    require_once __DIR__ . '/fichier_recu.php';
    if (!received_file_keep($tmp, MEDIA_DIR . '/' . $rel)) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); }
    $title = i2a_txt($d['title'] ?? '', 200); if ($title === '') { $title = i2a_txt(preg_replace('/\.(epub|pdf)$/i', '', (string) ($file['name'] ?? '')) ?? '', 200); }
    $pdo->prepare('INSERT INTO i2a_books(kind, title, author, path, fhash, size) VALUES(?,?,?,?,?,?)')->execute([$kind, $title, i2a_txt($d['author'] ?? '', 200), $rel, $hash, (int) filesize(MEDIA_DIR . '/' . $rel)]);
    return ['id' => (int) $pdo->lastInsertId(), 'dup' => false];
}
function i2a_book_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM i2a_books WHERE id=?'); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$b) { throw new LcndaBadInput(i18n_t('Livre introuvable.')); }
    $set = []; $args = [];
    foreach (['title' => 200, 'author' => 200, 'reason' => 60, 'place' => 160] as $f => $max) { if (array_key_exists($f, $d)) { $set[] = "$f=?"; $args[] = i2a_txt($d[$f], $max); } }
    if (array_key_exists('person_id', $d)) { $set[] = 'person_id=?'; $args[] = max(0, safe_int($d['person_id'])); }
    if ($set) { $args[] = $id; $pdo->prepare('UPDATE i2a_books SET ' . implode(',', $set) . ' WHERE id=?')->execute($args); }
    return ['ok' => true, 'before' => array_intersect_key($b, array_flip(['id', 'title', 'author', 'reason', 'place', 'person_id']))];
}
function i2a_book_pos(PDO $pdo, array $d): array
{
    $pos = is_array($d['pos'] ?? null) ? array_intersect_key($d['pos'], array_flip(['ch', 'page', 'y', 'pct'])) : [];
    $pdo->prepare('UPDATE i2a_books SET pos=? WHERE id=?')->execute([i2a_json(array_map(static fn($v) => is_numeric($v) ? (float) $v : 0, $pos)), safe_int($d['id'] ?? 0)]);
    return ['ok' => true];
}
function i2a_mark_add(PDO $pdo, array $d): array
{
    $book = safe_int($d['book_id'] ?? 0);
    $s = $pdo->prepare("SELECT 1 FROM i2a_books WHERE id=? AND removed_at=''"); $s->execute([$book]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    if (!$ok) { throw new LcndaBadInput(i18n_t('Livre introuvable.')); }
    $kind = in_array($d['kind'] ?? '', ['mark', 'hl', 'note'], true) ? (string) $d['kind'] : 'mark';
    $loc = is_array($d['loc'] ?? null) ? i2a_json(array_map(static fn($v) => is_numeric($v) ? (float) $v : 0, array_intersect_key($d['loc'], array_flip(['ch', 'page', 'y', 'pct'])))) : '{}';
    $color = preg_match('/^#[0-9a-f]{6}$/i', (string) ($d['color'] ?? '')) ? strtolower((string) $d['color']) : '';
    $pdo->prepare('INSERT INTO i2a_marks(book_id, kind, loc, text, note, color) VALUES(?,?,?,?,?,?)')->execute([$book, $kind, $loc, i2a_txt($d['text'] ?? '', 2000), i2a_txt($d['note'] ?? '', 4000), $color]);
    return ['id' => (int) $pdo->lastInsertId()];
}
function i2a_serve_book(PDO $pdo, int $id): never
{
    $file = '';
    if (i2a_has($pdo, 'i2a_books')) {
        $s = $pdo->prepare("SELECT path, kind FROM i2a_books WHERE id=? AND removed_at=''"); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if ($b && preg_match('#^livres/[0-9a-f]{24}\.(epub|pdf)$#', (string) $b['path'])) { $file = MEDIA_DIR . '/' . $b['path']; }
    }
    if ($file === '' || !is_file($file)) { http_response_code(404); header('Content-Type: application/json'); echo json_encode(['error' => i18n_t('Livre introuvable.')]); exit; }
    while (ob_get_level() > 0) { ob_end_clean(); }
    header('Content-Type: ' . (str_ends_with($file, '.pdf') ? 'application/pdf' : 'application/epub+zip'));
    header('X-Content-Type-Options: nosniff'); header('Cache-Control: private, no-cache'); header('Content-Disposition: inline');
    header('Content-Length: ' . (int) filesize($file));
    readfile($file); exit;
}

/* ═════════ ☎️ Répondeur des souvenirs : les thèmes des voix ═════════ */
function i2a_voice_themes(PDO $pdo): array
{
    $out = [];
    if (i2a_has($pdo, 'i2a_voice_themes')) { foreach ($pdo->query('SELECT vkey, themes FROM i2a_voice_themes')->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[$r['vkey']] = array_values(array_filter(explode(',', (string) $r['themes']))); } }
    return ['themes' => (object) $out, 'list' => I2A_THEMES];
}
function i2a_voice_themes_save(PDO $pdo, array $d): array
{
    $key = (string) ($d['vkey'] ?? ''); if (!preg_match('/^[iv]\d{1,10}$/', $key)) { throw new LcndaBadInput(i18n_t('Enregistrement inconnu.')); }
    $themes = array_values(array_unique(array_filter(array_map(static fn($t) => i2a_txt($t, 30), is_array($d['themes'] ?? null) ? array_slice($d['themes'], 0, 12) : []), static fn($t) => $t !== '' && !str_contains($t, ','))));
    $old = $pdo->prepare('SELECT themes FROM i2a_voice_themes WHERE vkey=?'); $old->execute([$key]); $before = (string) $old->fetchColumn(); $old->closeCursor();
    $pdo->prepare('INSERT INTO i2a_voice_themes(vkey, themes) VALUES(?,?) ON CONFLICT(vkey) DO UPDATE SET themes=excluded.themes')->execute([$key, implode(',', $themes)]);
    return ['ok' => true, 'before' => array_values(array_filter(explode(',', $before)))];
}

/* ═════════ 📚 Le wiki de la famille ═════════ */
function i2a_wiki_list(PDO $pdo): array
{
    if (!i2a_has($pdo, 'i2a_wiki')) { return ['pages' => [], 'ro' => i2a_ro()]; }
    $rows = $pdo->query("SELECT id, title, body, updated_at FROM i2a_wiki WHERE removed_at='' ORDER BY title COLLATE NOCASE")->fetchAll(PDO::FETCH_ASSOC);
    return ['pages' => array_map(static fn($r) => ['id' => (int) $r['id'], 'title' => $r['title'], 'updated_at' => $r['updated_at'], 'words' => str_word_count(strip_tags((string) $r['body']))], $rows), 'ro' => i2a_ro()];
}
function i2a_wiki_page(PDO $pdo, int $id): array
{
    if (!i2a_has($pdo, 'i2a_wiki')) { throw new LcndaBadInput(i18n_t('Page introuvable.')); }
    $s = $pdo->prepare("SELECT id, title, body, created_at, updated_at FROM i2a_wiki WHERE id=? AND removed_at=''"); $s->execute([$id]); $p = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$p) { throw new LcndaBadInput(i18n_t('Page introuvable.')); }
    // les pages qui en parlent : un lien [[Titre]] vers elle
    $back = [];
    foreach ($pdo->query("SELECT id, title, body FROM i2a_wiki WHERE removed_at='' AND id<>" . (int) $id)->fetchAll(PDO::FETCH_ASSOC) as $o) {
        if (mb_stripos((string) $o['body'], '[[' . $p['title'] . ']]') !== false || mb_stripos((string) $o['body'], '[[' . $p['title'] . '|') !== false) { $back[] = ['id' => (int) $o['id'], 'title' => $o['title']]; }
    }
    $p['id'] = (int) $p['id']; $p['body'] = i2a_mask_mentions($pdo, (string) $p['body']);
    return ['page' => $p, 'backlinks' => $back, 'ro' => i2a_ro()];
}
function i2a_wiki_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $title = i2a_txt($d['title'] ?? '', 120); $body = i2a_whole($d['body'] ?? '', 200000);
    if ($title === '') { throw new LcndaBadInput(i18n_t('Donne un titre à la page.')); }
    $dup = $pdo->prepare("SELECT id FROM i2a_wiki WHERE title=? COLLATE NOCASE AND removed_at='' AND id<>?"); $dup->execute([$title, $id]); $d2 = (int) $dup->fetchColumn(); $dup->closeCursor();
    if ($d2) { throw new LcndaBadInput(i18n_t('Une page porte déjà ce titre.')); }
    if ($id > 0) {
        $s = $pdo->prepare('SELECT title, body FROM i2a_wiki WHERE id=?'); $s->execute([$id]); $old = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if (!$old) { throw new LcndaBadInput(i18n_t('Page introuvable.')); }
        $pdo->prepare('UPDATE i2a_wiki SET title=?, body=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$title, $body, $id]);
        return ['id' => $id, 'before' => $old];
    }
    $pdo->prepare('INSERT INTO i2a_wiki(title, body) VALUES(?,?)')->execute([$title, $body]);
    return ['id' => (int) $pdo->lastInsertId(), 'before' => null];
}
/** « Cité dans » de la fiche (lib/heritage_links.php, person_mentions) : les pages du wiki qui la citent par « @[Nom|id] » */
function i2a_wiki_mentions(PDO $pdo, int $personId): array
{
    if (!i2a_has($pdo, 'i2a_wiki')) { return []; }
    $s = $pdo->prepare("SELECT id, title, body FROM i2a_wiki WHERE removed_at='' AND body LIKE ?"); $s->execute(['%@[%|' . $personId . ']%']);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $pos = (int) strpos((string) $r['body'], '|' . $personId . ']'); $start = max(0, $pos - 90);
        $out[] = ['kind' => 'wiki', 'label' => i18n_t('Page du wiki « {t} »', ['t' => $r['title']]), 'wiki_id' => (int) $r['id'], 'snippet' => ($start ? '… ' : '') . trim(mb_strcut(i2a_mask_mentions($pdo, (string) $r['body']), $start, 220)) . ' …'];
    }
    return $out;
}

/* ═════════ ✍️ L'atelier du roman familial ═════════ */
function i2a_roman_list(PDO $pdo): array
{
    if (i2a_ro()) { return ['romans' => [], 'ro' => true, 'hidden' => true]; }
    if (!i2a_has($pdo, 'i2a_roman')) { return ['romans' => [], 'ro' => false]; }
    return ['romans' => array_map(static fn($r) => ['id' => (int) $r['id'], 'title' => $r['title'], 'updated_at' => $r['updated_at']], $pdo->query("SELECT id, title, updated_at FROM i2a_roman WHERE removed_at='' ORDER BY updated_at DESC")->fetchAll(PDO::FETCH_ASSOC)), 'ro' => false];
}
function i2a_roman_get(PDO $pdo, int $id): array
{
    if (i2a_ro() || !i2a_has($pdo, 'i2a_roman')) { throw new LcndaBadInput(i18n_t('Récit introuvable.')); }
    $s = $pdo->prepare("SELECT id, title, data, updated_at FROM i2a_roman WHERE id=? AND removed_at=''"); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { throw new LcndaBadInput(i18n_t('Récit introuvable.')); }
    $v = $pdo->prepare('SELECT id, label, at FROM i2a_roman_versions WHERE roman_id=? ORDER BY id DESC LIMIT 50'); $v->execute([$id]);
    return ['roman' => ['id' => (int) $r['id'], 'title' => $r['title'], 'data' => i2a_dec($r['data'], (object) []), 'updated_at' => $r['updated_at']], 'versions' => $v->fetchAll(PDO::FETCH_ASSOC)];
}
function i2a_roman_clean(mixed $data): array
{
    $acts = []; $list = is_array($data['acts'] ?? null) ? $data['acts'] : [];
    if (count($list) > 30 || array_filter($list, static fn($a) => is_array($a) && is_array($a['scenes'] ?? null) && count($a['scenes']) > 120)) {
        throw new LcndaBadInput(i18n_t('Un récit garde 30 actes au plus, et 120 scènes par acte : rien n’a été enregistré. Réunis des actes ou des scènes, puis recommence.'));
    }
    foreach ($list as $a) {
        if (!is_array($a)) { continue; }
        $scenes = [];
        foreach (is_array($a['scenes'] ?? null) ? $a['scenes'] : [] as $sc) {
            if (!is_array($sc)) { continue; }
            $scenes[] = ['title' => i2a_txt($sc['title'] ?? '', 160), 'year' => max(0, min(2200, safe_int($sc['year'] ?? 0))), 'place' => i2a_txt($sc['place'] ?? '', 160),
                'persons' => i2a_ids($sc['persons'] ?? [], 40), 'text' => i2a_whole($sc['text'] ?? '', 100000)];
        }
        $acts[] = ['title' => i2a_txt($a['title'] ?? '', 160), 'scenes' => $scenes];
    }
    return ['acts' => $acts, 'characters' => i2a_ids($data['characters'] ?? [], 200), 'era' => i2a_whole($data['era'] ?? '', 20000), 'notes' => i2a_whole($data['notes'] ?? '', 20000)];
}
function i2a_roman_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $title = i2a_txt($d['title'] ?? '', 160); if ($title === '') { $title = i2a_txt(i18n_t('Mon récit'), 160); }
    $data = i2a_json(i2a_roman_clean(is_array($d['data'] ?? null) ? $d['data'] : []));
    if ($id > 0) {
        $s = $pdo->prepare('SELECT id FROM i2a_roman WHERE id=?'); $s->execute([$id]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
        if (!$ok) { throw new LcndaBadInput(i18n_t('Récit introuvable.')); }
        $pdo->prepare('UPDATE i2a_roman SET title=?, data=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$title, $data, $id]);
    } else { $pdo->prepare('INSERT INTO i2a_roman(title, data) VALUES(?,?)')->execute([$title, $data]); $id = (int) $pdo->lastInsertId(); }
    if (($label = i2a_txt($d['version'] ?? '', 120)) !== '') { $pdo->prepare('INSERT INTO i2a_roman_versions(roman_id, label, data) VALUES(?,?,?)')->execute([$id, $label, $data]); }
    return ['id' => $id];
}
function i2a_roman_version(PDO $pdo, int $vid): array
{
    $s = $pdo->prepare('SELECT roman_id, label, data, at FROM i2a_roman_versions WHERE id=?'); $s->execute([$vid]); $v = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$v) { throw new LcndaBadInput(i18n_t('Version introuvable.')); }
    return ['roman_id' => (int) $v['roman_id'], 'label' => $v['label'], 'at' => $v['at'], 'data' => i2a_dec($v['data'], (object) [])];
}

/* ═════════ 💬 Messages d'un proche disparu (🔒 confidentiels) ═════════ */
function i2a_threads(PDO $pdo): array
{
    if (i2a_ro()) { return ['threads' => [], 'hidden' => true]; }
    if (!i2a_has($pdo, 'i2a_threads')) { return ['threads' => []]; }
    $rows = $pdo->query("SELECT t.id, t.title, t.me, t.person_id, t.source, t.created_at, (SELECT COUNT(*) FROM i2a_msgs m WHERE m.thread_id=t.id) AS n,
        (SELECT MIN(ts) FROM i2a_msgs m WHERE m.thread_id=t.id) AS first, (SELECT MAX(ts) FROM i2a_msgs m WHERE m.thread_id=t.id) AS last FROM i2a_threads t WHERE t.removed_at='' ORDER BY t.id DESC")->fetchAll(PDO::FETCH_ASSOC);
    $persons = i2a_persons($pdo, array_map(static fn($r) => (int) $r['person_id'], $rows));
    foreach ($rows as &$r) { $r['id'] = (int) $r['id']; $r['n'] = (int) $r['n']; $r['person_id'] = (int) $r['person_id']; $r['person'] = $persons[$r['person_id']]['name'] ?? ''; }
    return ['threads' => $rows];
}
function i2a_thread(PDO $pdo, int $id, string $q): array
{
    if (i2a_ro() || !i2a_has($pdo, 'i2a_threads')) { throw new LcndaBadInput(i18n_t('Conversation introuvable.')); }
    $s = $pdo->prepare("SELECT id, title, me, person_id, source FROM i2a_threads WHERE id=? AND removed_at=''"); $s->execute([$id]); $t = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$t) { throw new LcndaBadInput(i18n_t('Conversation introuvable.')); }
    $sql = 'SELECT id, ts, sender, me, body, kind FROM i2a_msgs WHERE thread_id=?'; $args = [$id];
    if ($q !== '') { $sql .= ' AND (body LIKE ? OR sender LIKE ?)'; $args[] = '%' . $q . '%'; $args[] = '%' . $q . '%'; }
    $m = $pdo->prepare($sql . ' ORDER BY ts, id LIMIT ' . I2A_THREAD_MAX); $m->execute($args);
    $t['id'] = (int) $t['id']; $t['person_id'] = (int) $t['person_id'];
    $t['person'] = i2a_persons($pdo, [$t['person_id']])[$t['person_id']]['name'] ?? '';
    return ['thread' => $t, 'messages' => array_map(static fn($r) => ['id' => (int) $r['id'], 'ts' => $r['ts'], 'sender' => $r['sender'], 'me' => (int) $r['me'], 'body' => $r['body'], 'kind' => $r['kind']], $m->fetchAll(PDO::FETCH_ASSOC))];
}
function i2a_thread_import(PDO $pdo, array $d): array
{
    $msgs = is_array($d['messages'] ?? null) ? $d['messages'] : [];
    if (!$msgs) { throw new LcndaBadInput(i18n_t('Aucun message à garder.')); }
    if (count($msgs) > I2A_THREAD_MAX) { throw new LcndaBadInput(i18n_t('Cette conversation a plus de {n} messages : rien n’a été gardé. Coupe le fichier en deux, puis garde chaque moitié.', ['n' => (string) I2A_THREAD_MAX])); }
    $pdo->beginTransaction();
    try {
        $pdo->prepare('INSERT INTO i2a_threads(title, me, person_id, source) VALUES(?,?,?,?)')->execute([i2a_txt($d['title'] ?? '', 160) ?: i2a_txt(i18n_t('Conversation'), 160), i2a_txt($d['me'] ?? '', 80), max(0, safe_int($d['person_id'] ?? 0)), in_array($d['source'] ?? '', ['xml', 'text'], true) ? $d['source'] : 'text']);
        $tid = (int) $pdo->lastInsertId();
        $ins = $pdo->prepare('INSERT INTO i2a_msgs(thread_id, ts, sender, me, body, kind) VALUES(?,?,?,?,?,?)');
        foreach ($msgs as $m) {
            if (!is_array($m)) { continue; }
            $ts = preg_match('/^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?)?/', (string) ($m['ts'] ?? ''), $x) ? $x[0] : '';
            $ins->execute([$tid, $ts, i2a_txt($m['sender'] ?? '', 80), !empty($m['me']) ? 1 : 0, i2a_txt($m['body'] ?? '', 20000), ($m['kind'] ?? '') === 'system' ? 'system' : 'text']);
        }
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }
    return ['id' => $tid, 'n' => count($msgs)];
}
function i2a_thread_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT title, me, person_id FROM i2a_threads WHERE id=?'); $s->execute([$id]); $old = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$old) { throw new LcndaBadInput(i18n_t('Conversation introuvable.')); }
    $pdo->prepare('UPDATE i2a_threads SET title=?, me=?, person_id=? WHERE id=?')->execute([i2a_txt($d['title'] ?? $old['title'], 160), i2a_txt($d['me'] ?? $old['me'], 80), max(0, safe_int($d['person_id'] ?? $old['person_id'])), $id]);
    return ['ok' => true, 'before' => $old + ['id' => $id]];
}

/* ═════════ 📨 Boîtes mail .mbox (🔒 confidentiels) ═════════ */
function i2a_mails(PDO $pdo, string $q): array
{
    if (i2a_ro()) { return ['mails' => [], 'hidden' => true]; }
    if (!i2a_has($pdo, 'i2a_mails')) { return ['mails' => []]; }
    $sql = "SELECT id, box, mfrom, mto, subject, mdate, body, person_ids FROM i2a_mails WHERE removed_at=''"; $args = [];
    if ($q !== '') { $sql .= ' AND (subject LIKE ? OR body LIKE ? OR mfrom LIKE ?)'; array_push($args, "%$q%", "%$q%", "%$q%"); }
    $s = $pdo->prepare($sql . ' ORDER BY mdate DESC, id DESC LIMIT 5000'); $s->execute($args); $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    $all = []; foreach ($rows as $r) { foreach (i2a_ids(i2a_dec($r['person_ids'])) as $p) { $all[] = $p; } }
    $persons = i2a_persons($pdo, $all);
    return ['mails' => array_map(static fn($r) => ['id' => (int) $r['id'], 'box' => $r['box'], 'from' => $r['mfrom'], 'to' => $r['mto'], 'subject' => $r['subject'], 'date' => $r['mdate'], 'body' => $r['body'],
        'persons' => array_values(array_map(static fn($p) => ['id' => $p, 'name' => $persons[$p]['name'] ?? ''], array_filter(i2a_ids(i2a_dec($r['person_ids'])), static fn($p) => isset($persons[$p]))))], $rows)];
}
function i2a_mails_import(PDO $pdo, array $d): array
{
    $mails = is_array($d['mails'] ?? null) ? array_slice($d['mails'], 0, 5000) : [];
    if (!$mails) { throw new LcndaBadInput(i18n_t('Aucun mail choisi.')); }
    $box = i2a_txt($d['box'] ?? '', 160); $pids = i2a_json(i2a_ids($d['person_ids'] ?? []));
    $ex = $pdo->prepare("SELECT id FROM i2a_mails WHERE mhash=? AND removed_at=''");
    $ins = $pdo->prepare('INSERT INTO i2a_mails(box, mfrom, mto, subject, mdate, body, person_ids, mhash) VALUES(?,?,?,?,?,?,?,?)');
    $ids = []; $dup = 0;
    $pdo->beginTransaction();
    try {
        foreach ($mails as $m) {
            if (!is_array($m)) { continue; }
            $row = [i2a_txt($m['from'] ?? '', 300), i2a_txt($m['to'] ?? '', 600), i2a_txt($m['subject'] ?? '', 400), i2a_txt($m['date'] ?? '', 40), i2a_txt($m['body'] ?? '', 500000)];
            $h = sha1(implode("\n", $row));
            $ex->execute([$h]); $had = (int) $ex->fetchColumn(); $ex->closeCursor();
            if ($had) { $dup++; continue; }
            $ins->execute([$box, ...$row, $pids, $h]); $ids[] = (int) $pdo->lastInsertId();
        }
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }
    return ['ids' => $ids, 'dup' => $dup];
}
function i2a_mail_link(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT person_ids FROM i2a_mails WHERE id=?'); $s->execute([$id]); $old = $s->fetchColumn(); $s->closeCursor();
    if ($old === false) { throw new LcndaBadInput(i18n_t('Mail introuvable.')); }
    $pdo->prepare('UPDATE i2a_mails SET person_ids=? WHERE id=?')->execute([i2a_json(i2a_ids($d['person_ids'] ?? [])), $id]);
    return ['ok' => true, 'before' => i2a_ids(i2a_dec((string) $old))];
}

/* ═════════ 🔗 Signets par ancêtre ═════════ */
function i2a_bm_out(array $r, array $persons): array
{
    $pid = (int) $r['person_id'];
    return ['id' => (int) $r['id'], 'person_id' => $pid, 'person' => $persons[$pid]['name'] ?? '', 'url' => $r['url'], 'title' => $r['title'], 'note' => $r['note'], 'status' => (int) $r['status'],
        'ok' => (int) $r['ok'], 'final_url' => $r['final_url'], 'error' => $r['error'], 'checked_at' => $r['checked_at']];
}
function i2a_bookmarks(PDO $pdo, int $person): array
{
    if (!i2a_has($pdo, 'i2a_bookmarks')) { return ['bookmarks' => [], 'ro' => i2a_ro()]; }
    $s = $person > 0 ? $pdo->prepare("SELECT * FROM i2a_bookmarks WHERE removed_at='' AND person_id=? ORDER BY id") : $pdo->prepare("SELECT * FROM i2a_bookmarks WHERE removed_at='' ORDER BY person_id, id");
    $s->execute($person > 0 ? [$person] : []); $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    $persons = i2a_visible(i2a_persons($pdo, array_map(static fn($r) => (int) $r['person_id'], $rows)));
    $rows = array_values(array_filter($rows, static fn($r) => isset($persons[(int) $r['person_id']])));
    return ['bookmarks' => array_map(static fn($r) => i2a_bm_out($r, $persons), $rows), 'ro' => i2a_ro()];
}
function i2a_url_clean(string $u): string
{
    $u = trim($u);
    if ($u !== '' && !preg_match('#^[a-z][a-z0-9+.-]*:#i', $u)) { $u = 'https://' . $u; }
    if (!preg_match('#^https?://[^\s/?\#]+#i', $u) || strlen($u) > 2000 || preg_match('/[\x00-\x20"<>\\\\^`{|}]/', $u)) { throw new LcndaBadInput(i18n_t('Cette adresse ne ressemble pas à une adresse web (http ou https).')); }
    return $u;
}
function i2a_bm_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $pid = safe_int($d['person_id'] ?? 0);
    $url = i2a_url_clean((string) ($d['url'] ?? '')); $title = i2a_txt($d['title'] ?? '', 200); $note = i2a_txt($d['note'] ?? '', 4000);
    if ($id > 0) {
        $s = $pdo->prepare('SELECT * FROM i2a_bookmarks WHERE id=?'); $s->execute([$id]); $old = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if (!$old) { throw new LcndaBadInput(i18n_t('Signet introuvable.')); }
        $same = $old['url'] === $url;
        $pdo->prepare("UPDATE i2a_bookmarks SET url=?, title=?, note=?" . ($same ? '' : ", status=0, ok=-1, final_url='', error='', checked_at=''") . ' WHERE id=?')->execute([$url, $title, $note, $id]);
        return ['id' => $id, 'before' => ['id' => $id, 'person_id' => (int) $old['person_id'], 'url' => $old['url'], 'title' => $old['title'], 'note' => $old['note']]];
    }
    $ok = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $ok->execute([$pid]); $exists = (bool) $ok->fetchColumn(); $ok->closeCursor();
    if (!$exists) { throw new LcndaBadInput(i18n_t('Choisis la personne.')); }
    $pdo->prepare('INSERT INTO i2a_bookmarks(person_id, url, title, note) VALUES(?,?,?,?)')->execute([$pid, $url, $title, $note]);
    return ['id' => (int) $pdo->lastInsertId(), 'before' => null];
}
/**
 * 🔎 Vérifier un signet : SEULEMENT sur un clic. Une demande GET des 2 premiers Ko (CURLOPT_RANGE), 10 s pour se connecter, 20 s en tout,
 * adresse publique seulement (link_safe_resolve : jamais 127.0.0.1 ni le réseau de la maison), sans proxy, redirections revérifiées
 * (link_follow_redirects), avec un nom de logiciel qui dit ce que c'est (link_curl_options). Pas de copie cherchée ailleurs.
 */
function i2a_bm_check(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/collections.php';
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare("SELECT * FROM i2a_bookmarks WHERE id=? AND removed_at=''"); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$b) { throw new LcndaBadInput(i18n_t('Signet introuvable.')); }
    $url = (string) $b['url']; $code = 0; $final = ''; $error = '';
    $resolve = function_exists('link_safe_resolve') ? link_safe_resolve($url) : null;
    if ($resolve === null) { $error = i18n_t('Adresse locale ou introuvable : non vérifiée'); }
    elseif (!function_exists('curl_init')) { $error = i18n_t('Vérification impossible sur cet ordinateur.'); }
    else {
        $ch = curl_init($url);
        curl_setopt_array($ch, link_curl_options($resolve) + [CURLOPT_MAXFILESIZE => 1048576]);
        curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $loc = (string) (curl_getinfo($ch, CURLINFO_REDIRECT_URL) ?: '');
        unset($ch); // (l'erreur de curl est en anglais : l'écran dit « ne répond plus »)
        if ($loc !== '') { [$code, $to, $hop] = link_follow_redirects($code, $url, $loc); if (str_starts_with($hop, 'Redirection')) { $error = $hop; } if ($to !== $url && function_exists('link_really_moved') && link_really_moved($url, $to)) { $final = $to; } }
    }
    $ok = ($code >= 200 && $code < 400) || $code === 416 ? 1 : (in_array($code, [401, 403, 405, 429], true) ? 2 : 0);
    $pdo->prepare('UPDATE i2a_bookmarks SET status=?, ok=?, final_url=?, error=?, checked_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$code, $ok, $final, mb_substr($error, 0, 300), $id]);
    return ['id' => $id, 'status' => $code, 'ok' => $ok, 'final_url' => $final, 'problem' => $error]; // (« problem », pas « error » : l'app lirait un échec)
}

/* ═════════ retirer / remettre (↶ Annuler) ═════════ */
const I2A_REMOVABLE = ['book' => 'i2a_books', 'mark' => 'i2a_marks', 'wiki' => 'i2a_wiki', 'roman' => 'i2a_roman', 'thread' => 'i2a_threads', 'mail' => 'i2a_mails', 'bm' => 'i2a_bookmarks'];
function i2a_remove(PDO $pdo, array $d, bool $remove): array
{
    $t = I2A_REMOVABLE[(string) ($d['what'] ?? '')] ?? ''; if ($t === '') { throw new LcndaBadInput(i18n_t('Rien à retirer.')); }
    $ids = i2a_ids($d['ids'] ?? [$d['id'] ?? 0], 5000); if (!$ids) { throw new LcndaBadInput(i18n_t('Rien à retirer.')); }
    $pdo->exec("UPDATE $t SET removed_at=" . ($remove ? 'CURRENT_TIMESTAMP' : "''") . ' WHERE id IN (' . implode(',', $ids) . ')');
    return ['ok' => true, 'ids' => $ids];
}

/* ═════════ le guichet (api.php) ═════════ */
function i2a_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'i2a_file') { i2a_serve_book($pdo, safe_int($_GET['id'] ?? 0)); }
        if (!$isWrite && $action === 'i2a') {
            $op = scalar_text($_GET['op'] ?? 'status', 'op');
            json_response(match ($op) {
                'videos' => i2a_videos($pdo),
                'books' => i2a_books($pdo),
                'book' => i2a_book($pdo, safe_int($_GET['id'] ?? 0)),
                'voice_themes' => i2a_voice_themes($pdo),
                'wiki' => i2a_wiki_list($pdo),
                'wiki_page' => i2a_wiki_page($pdo, safe_int($_GET['id'] ?? 0)),
                'romans' => i2a_roman_list($pdo),
                'roman' => i2a_roman_get($pdo, safe_int($_GET['id'] ?? 0)),
                'roman_version' => i2a_ro() ? throw new LcndaBadInput(i18n_t('Version introuvable.')) : i2a_roman_version($pdo, safe_int($_GET['id'] ?? 0)),
                'threads' => i2a_threads($pdo),
                'thread' => i2a_thread($pdo, safe_int($_GET['id'] ?? 0), i2a_txt($_GET['q'] ?? '', 120)),
                'mails' => i2a_mails($pdo, i2a_txt($_GET['q'] ?? '', 120)),
                'bookmarks' => i2a_bookmarks($pdo, safe_int($_GET['person'] ?? 0)),
                'status' => ['ro' => i2a_ro(), 'ready' => i2a_has($pdo, 'i2a_books')],
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        if ($isWrite && $action === 'i2a_write') {
            i2a_ensure($pdo);
            $op = scalar_text($payload['op'] ?? ($_POST['op'] ?? ''), 'op');
            json_response(match ($op) {
                'video_save' => i2a_video_save($pdo, $payload),
                'video_pos' => i2a_video_pos($pdo, $payload),
                'book_upload' => i2a_book_upload($pdo, $_FILES['file'] ?? null, $_POST),
                'book_save' => i2a_book_save($pdo, $payload),
                'book_pos' => i2a_book_pos($pdo, $payload),
                'mark_add' => i2a_mark_add($pdo, $payload),
                'voice_themes' => i2a_voice_themes_save($pdo, $payload),
                'wiki_save' => i2a_wiki_save($pdo, $payload),
                'roman_save' => i2a_roman_save($pdo, $payload),
                'thread_import' => i2a_thread_import($pdo, $payload),
                'thread_save' => i2a_thread_save($pdo, $payload),
                'mails_import' => i2a_mails_import($pdo, $payload),
                'mail_link' => i2a_mail_link($pdo, $payload),
                'bm_save' => i2a_bm_save($pdo, $payload),
                'bm_check' => i2a_bm_check($pdo, $payload),
                'remove' => i2a_remove($pdo, $payload, true),
                'restore' => i2a_remove($pdo, $payload, false),
                default => throw new LcndaBadInput('Opération inconnue.'),
            });
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (Throwable $e) {
        error_log('LCNDA i2a : ' . $e->getMessage());
        json_response(['error' => $e->getMessage()], 500);
    }
}
