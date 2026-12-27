<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🎵 Ma musique (maquette VALIDÉE : docs/design/lecteur-musique.html) : un outil à part pour écouter SES PROPRES fichiers son.
 *
 *  🌐 Aucune connexion : rien n'est envoyé, rien n'est téléchargé, rien n'est cherché en ligne (ni pochettes, ni paroles, ni comptes).
 *  📁 Les fichiers : 1) un dossier de musique de l'ordinateur, REFERENCÉ (rien n'est recopié : les gigaoctets restent où ils sont ;
 *     le dossier est relu à la demande, « ↻ Relire le dossier ») ; 2) un son déjà dans les médias de l'app (référencé, pas recopié) ;
 *     3) un fichier ajouté depuis l'ordinateur, gardé une fois dans media/musique/ (même empreinte = pas de doublon).
 *     MP3, FLAC, Ogg / Opus, M4A / AAC, WAV (vérifiés à leurs premiers octets, pas au nom).
 *  ▶ Un morceau est servi par musique_file (plages d'octets : on avance dans le morceau) ; un fichier de dossier n'est servi que s'il
 *     est DANS un dossier enregistré (chemin réel vérifié) et s'il a une extension de son ; un invité du réseau n'en reçoit aucun
 *     (il voit seulement « ce qui joue », 🎧 Écouter ensemble).
 *  🏷 Étiquettes : lues dans le navigateur (assets/js/app-musique-core.js) et gardées ici ; une correction est rangée dans la base
 *     (le fichier n'est pas touché) ; « ✍️ écrire dans les fichiers » (MP3, FLAC, Ogg / Opus, M4A, WAV d'un dossier suivi), sur
 *     demande, propriétaire seulement, vérifié puis remplacé d'un coup, avec ↶ (l'original exact est gardé) : lib/musique_ecrire.php.
 *  🌳 Liens morceau ↔ personnes (plusieurs, avec une raison et une note) : 🔒 en consultation et pour un invité, une personne vivante
 *     (ou « probablement vivante » : statut inconnu, née il y a moins de 100 ans, sans décès) ou confidentielle n'apparaît jamais.
 *  🔒 Une GET n'écrit jamais : les tables sont créées au premier POST (mm_ensure) ; les lectures vérifient db_table_exists.
 *
 *  Tables : mm_tracks, mm_folders, mm_lists, mm_list_items, mm_list_folders, mm_links, mm_state, mm_id3_backup, mm_write_backup.
 *  Essais : tests/test-musique-core.js (le calcul), tests/test-ma-musique.js (serveur et navigateur), tests/test-musique-ecrire.js.
 */

require_once __DIR__ . '/musique_ecrire.php';

const MM_EXT = ['mp3', 'flac', 'ogg', 'oga', 'opus', 'm4a', 'mp4', 'aac', 'wav'];
const MM_TYPES = ['mp3' => 'audio/mpeg', 'flac' => 'audio/flac', 'ogg' => 'audio/ogg', 'oga' => 'audio/ogg', 'opus' => 'audio/ogg', 'm4a' => 'audio/mp4', 'mp4' => 'audio/mp4', 'aac' => 'audio/aac', 'wav' => 'audio/wav'];
const MM_REASONS = ['favorite', 'wedding', 'played', 'sung', 'danced', 'country', 'youth', 'other'];
const MM_FIELDS = ['title', 'artist', 'album', 'album_artist', 'genre', 'year', 'track_no', 'disc_no'];
const MM_SCAN_MAX = 50000;
const MM_FOLDER_DEPTH = 64;
const MM_FOLDERS_MAX = 1000;

/* ═════════ tables ═════════ */
function mm_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo); if (isset($done[$k])) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS mm_tracks (id INTEGER PRIMARY KEY AUTOINCREMENT, src TEXT NOT NULL DEFAULT 'upload', media_id INTEGER NOT NULL DEFAULT 0, folder_id INTEGER NOT NULL DEFAULT 0,
        path TEXT NOT NULL DEFAULT '', ext TEXT NOT NULL DEFAULT '', size INTEGER NOT NULL DEFAULT 0, mtime INTEGER NOT NULL DEFAULT 0, fhash TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '', artist TEXT NOT NULL DEFAULT '', album TEXT NOT NULL DEFAULT '', album_artist TEXT NOT NULL DEFAULT '', genre TEXT NOT NULL DEFAULT '',
        year INTEGER NOT NULL DEFAULT 0, track_no INTEGER NOT NULL DEFAULT 0, disc_no INTEGER NOT NULL DEFAULT 0, duration REAL NOT NULL DEFAULT 0, cover TEXT NOT NULL DEFAULT '',
        tags_json TEXT NOT NULL DEFAULT '', edited TEXT NOT NULL DEFAULT '', tags_read INTEGER NOT NULL DEFAULT 0, lyrics TEXT NOT NULL DEFAULT '', lufs REAL, peak REAL NOT NULL DEFAULT 0,
        fav INTEGER NOT NULL DEFAULT 0, plays INTEGER NOT NULL DEFAULT 0, last_played TEXT NOT NULL DEFAULT '', family INTEGER NOT NULL DEFAULT 0, family_note TEXT NOT NULL DEFAULT '',
        nolink INTEGER NOT NULL DEFAULT 0, missing INTEGER NOT NULL DEFAULT 0, added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec('CREATE INDEX IF NOT EXISTS mm_tracks_path ON mm_tracks(folder_id, path)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS mm_folders (id INTEGER PRIMARY KEY AUTOINCREMENT, path TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '', added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        scanned_at TEXT NOT NULL DEFAULT '', removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS mm_lists (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'manual', rules TEXT NOT NULL DEFAULT '',
        folder TEXT NOT NULL DEFAULT '', icon TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS mm_list_items (id INTEGER PRIMARY KEY AUTOINCREMENT, list_id INTEGER NOT NULL, pos INTEGER NOT NULL DEFAULT 0, track_id INTEGER NOT NULL DEFAULT 0,
        m_title TEXT NOT NULL DEFAULT '', m_artist TEXT NOT NULL DEFAULT '', m_album TEXT NOT NULL DEFAULT '', m_duration REAL NOT NULL DEFAULT 0, m_path TEXT NOT NULL DEFAULT '')");
    $pdo->exec('CREATE INDEX IF NOT EXISTS mm_list_items_l ON mm_list_items(list_id, pos)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS mm_list_folders (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', parent TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS mm_links (id INTEGER PRIMARY KEY AUTOINCREMENT, track_id INTEGER NOT NULL, person_id INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT 'other', note TEXT NOT NULL DEFAULT '',
        year INTEGER NOT NULL DEFAULT 0, role TEXT NOT NULL DEFAULT 'link', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(track_id, person_id, reason, role))");
    $pdo->exec('CREATE INDEX IF NOT EXISTS mm_links_p ON mm_links(person_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS mm_state (k TEXT PRIMARY KEY, v TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS mm_id3_backup (track_id INTEGER PRIMARY KEY, tag BLOB, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $done[$k] = true;
}
function mm_ready(PDO $pdo): bool { return db_table_exists($pdo, 'mm_tracks'); }
function mm_ro(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function mm_guest(): bool { return function_exists('lan_device') && lan_device() !== null; }
function mm_txt(mixed $v, int $max): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u', '', $s) ?? '';
    if (!mb_check_encoding($s, 'UTF-8')) { $s = mb_convert_encoding($s, 'UTF-8', 'Windows-1252'); }
    return mb_substr(trim($s), 0, $max);
}
function mm_dir(string $sub = ''): string
{
    $d = MEDIA_DIR . '/musique' . ($sub !== '' ? '/' . $sub : '');
    if (!is_dir($d)) { @mkdir($d, 0775, true); }
    return $d;
}
/** le format d'après les premiers octets (jamais d'après le nom) */
function mm_sniff(string $h): string
{
    if (str_starts_with($h, 'ID3')) {
        $sz = ((ord($h[6] ?? "\0") & 0x7f) << 21) | ((ord($h[7] ?? "\0") & 0x7f) << 14) | ((ord($h[8] ?? "\0") & 0x7f) << 7) | (ord($h[9] ?? "\0") & 0x7f);
        return substr($h, $sz + 10, 4) === 'fLaC' ? 'flac' : 'mp3';
    }
    if (str_starts_with($h, 'fLaC')) { return 'flac'; }
    if (str_starts_with($h, 'OggS')) { return str_contains(substr($h, 0, 200), 'OpusHead') ? 'opus' : 'ogg'; }
    if (substr($h, 4, 4) === 'ftyp') { return 'm4a'; }
    if (str_starts_with($h, 'RIFF') && substr($h, 8, 4) === 'WAVE') { return 'wav'; }
    if (strlen($h) > 1 && ord($h[0]) === 0xFF && (ord($h[1]) & 0xE0) === 0xE0) { return (ord($h[1]) & 0x06) === 0 ? 'aac' : 'mp3'; }
    return '';
}

/* ═════════ 🔒 les personnes (vivantes, confidentielles) ═════════ */
/** [id => {id, name, by, dy, status, priv, gender, hidden}] ; hidden : vivante, probablement vivante ou confidentielle */
function mm_persons(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids), static fn($x) => $x > 0)));
    if (!$ids) { return []; }
    $out = [];
    $hasPriv = (bool) array_filter($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), static fn($c) => $c['name'] === 'is_private');
    foreach (array_chunk($ids, 400) as $chunk) {
        $in = implode(',', $chunk);
        $rows = $pdo->query("SELECT id, first_name, last_name, gender, COALESCE(living_status,'unknown') AS living_status" . ($hasPriv ? ', COALESCE(is_private,0) AS priv' : ', 0 AS priv') . " FROM persons WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC);
        $years = [];
        foreach ($pdo->query("SELECT e.person_id AS pid, MIN(CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') THEN e.year END) AS b, MAX(CASE WHEN t.gedcom_tag IN ('DEAT','BURI','CREM') THEN COALESCE(e.year, 1) END) AS d
            FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ($in) GROUP BY e.person_id")->fetchAll(PDO::FETCH_ASSOC) as $y) { $years[(int) $y['pid']] = $y; }
        foreach ($rows as $r) {
            $id = (int) $r['id']; $b = (int) ($years[$id]['b'] ?? 0); $d = (int) ($years[$id]['d'] ?? 0);
            $st = (string) $r['living_status'];
            $hidden = (int) $r['priv'] === 1 || $st === 'living' || ($st !== 'deceased' && !$d && !($b > 0 && $b <= (int) date_ici('Y') - 100));
            $name = trim(preg_replace('/\s+/', ' ', trim((string) $r['first_name']) . ' ' . trim((string) $r['last_name'])) ?? '');
            $out[$id] = ['id' => $id, 'name' => $name !== '' ? $name : ((int) $r['priv'] === 1 ? i18n_t('Personne confidentielle') : i18n_t('Personne sans nom')), 'by' => $b ?: null, 'dy' => $d > 1 ? $d : null,
                'status' => $st, 'priv' => (int) $r['priv'] === 1, 'gender' => (string) $r['gender'], 'hidden' => $hidden];
        }
    }
    return $out;
}

/* ═════════ lire ═════════ */
function mm_track_out(array $r): array
{
    return ['id' => (int) $r['id'], 'src' => $r['src'], 'ext' => $r['ext'], 'path' => $r['src'] === 'folder' ? (string) $r['path'] : '', 'file' => $r['src'] === 'folder' ? basename((string) $r['path']) : basename((string) $r['path']),
        'folder_id' => (int) $r['folder_id'], 'size' => (int) $r['size'], 'title' => (string) $r['title'], 'artist' => (string) $r['artist'], 'album' => (string) $r['album'], 'album_artist' => (string) $r['album_artist'],
        'genre' => (string) $r['genre'], 'year' => (int) $r['year'], 'track' => (int) $r['track_no'], 'disc' => (int) $r['disc_no'], 'duration' => (float) $r['duration'], 'cover' => (string) $r['cover'],
        'edited' => $r['edited'] !== '' ? (json_decode((string) $r['edited'], true) ?: []) : [], 'tags_read' => (int) $r['tags_read'], 'has_lyrics' => $r['lyrics'] !== '', 'lufs' => $r['lufs'] === null ? null : (float) $r['lufs'], 'peak' => (float) $r['peak'],
        'fav' => (int) $r['fav'], 'plays' => (int) $r['plays'], 'last_played' => (string) $r['last_played'], 'family' => (int) $r['family'], 'family_note' => (string) $r['family_note'],
        'nolink' => (int) $r['nolink'], 'missing' => (int) $r['missing'], 'added_at' => (string) $r['added_at']];
}
const MM_TCOLS = 'id, src, ext, path, folder_id, size, title, artist, album, album_artist, genre, year, track_no, disc_no, duration, cover, edited, tags_read, lyrics, lufs, peak, fav, plays, last_played, family, family_note, nolink, missing, added_at';
/** les liens montrables (en consultation / pour un invité : sans personne vivante ni confidentielle) et les personnes */
function mm_links_out(PDO $pdo, ?array $trackIds = null, int $personId = 0): array
{
    if (!db_table_exists($pdo, 'mm_links')) { return ['links' => [], 'persons' => []]; }
    $sql = 'SELECT id, track_id, person_id, reason, note, year, role FROM mm_links'; $args = [];
    if ($personId > 0) { $sql .= ' WHERE person_id=?'; $args[] = $personId; }
    $st = $pdo->prepare($sql . ' ORDER BY id'); $st->execute($args); $rows = $st->fetchAll(PDO::FETCH_ASSOC); $st->closeCursor();
    if ($trackIds !== null) { $set = array_flip($trackIds); $rows = array_values(array_filter($rows, static fn($r) => isset($set[(int) $r['track_id']]))); }
    $persons = mm_persons($pdo, array_column($rows, 'person_id'));
    $ro = mm_ro();
    $out = [];
    foreach ($rows as $r) {
        $p = $persons[(int) $r['person_id']] ?? null; if (!$p) { continue; }
        if ($ro && $p['hidden']) { continue; }
        $out[] = ['id' => (int) $r['id'], 'track_id' => (int) $r['track_id'], 'person_id' => (int) $r['person_id'], 'reason' => (string) $r['reason'], 'note' => (string) $r['note'], 'year' => (int) $r['year'], 'role' => (string) $r['role']];
    }
    if ($ro) { $persons = array_filter($persons, static fn($p) => !$p['hidden']); }
    return ['links' => $out, 'persons' => (object) array_map(static fn($p) => $p + ['living' => $p['hidden']], $persons)];
}
function mm_library(PDO $pdo): array
{
    $ro = mm_ro();
    $empty = ['tracks' => [], 'lists' => [], 'list_folders' => [], 'folders' => [], 'links' => [], 'persons' => (object) [], 'ro' => $ro, 'guest' => mm_guest(), 'media_audio' => 0];
    if (db_table_exists($pdo, 'media')) { try { $empty['media_audio'] = (int) $pdo->query("SELECT COUNT(*) FROM media WHERE media_type IN ('audio','sound')")->fetchColumn(); } catch (Throwable) {} }
    if (!mm_ready($pdo)) { return $empty; }
    $tracks = array_map('mm_track_out', $pdo->query('SELECT ' . MM_TCOLS . " FROM mm_tracks WHERE removed_at='' ORDER BY artist COLLATE NOCASE, album COLLATE NOCASE, disc_no, track_no, title COLLATE NOCASE LIMIT 60000")->fetchAll(PDO::FETCH_ASSOC));
    $lists = db_table_exists($pdo, 'mm_lists') ? $pdo->query("SELECT l.id, l.name, l.kind, l.rules, l.folder, l.icon, l.source, l.position, l.created_at, (SELECT COUNT(*) FROM mm_list_items i WHERE i.list_id=l.id) AS n,
        (SELECT COUNT(*) FROM mm_list_items i WHERE i.list_id=l.id AND i.track_id=0) AS missing FROM mm_lists l ORDER BY l.position, l.id")->fetchAll(PDO::FETCH_ASSOC) : [];
    foreach ($lists as &$l) { $l['id'] = (int) $l['id']; $l['n'] = (int) $l['n']; $l['missing'] = (int) $l['missing']; $l['position'] = (int) $l['position']; $l['rules'] = $l['rules'] !== '' ? json_decode((string) $l['rules'], true) : null; } unset($l);
    $lf = db_table_exists($pdo, 'mm_list_folders') ? $pdo->query('SELECT id, name, parent, color FROM mm_list_folders ORDER BY position, name')->fetchAll(PDO::FETCH_ASSOC) : [];
    $folders = $ro ? [] : $pdo->query("SELECT f.id, f.path, f.name, f.scanned_at, (SELECT COUNT(*) FROM mm_tracks t WHERE t.folder_id=f.id AND t.removed_at='') AS n FROM mm_folders f WHERE f.removed_at='' ORDER BY f.id")->fetchAll(PDO::FETCH_ASSOC);
    foreach ($folders as &$f) { $f['id'] = (int) $f['id']; $f['n'] = (int) $f['n']; $f['reachable'] = is_dir((string) $f['path']); } unset($f);
    if ($ro) { foreach ($tracks as &$t) { $t['path'] = ''; } unset($t); }
    $L = mm_links_out($pdo, array_column($tracks, 'id'));
    return ['tracks' => $tracks, 'lists' => $lists, 'list_folders' => array_map(static fn($f) => ['id' => $f['id'], 'name' => $f['name'], 'parent' => $f['parent'] ?: null, 'color' => $f['color']], $lf),
        'folders' => $folders, 'links' => $L['links'], 'persons' => $L['persons']] + $empty;
}
function mm_list_get(PDO $pdo, int $id): array
{
    if (!db_table_exists($pdo, 'mm_lists')) { throw new LcndaBadInput(i18n_t('Liste introuvable.')); }
    $s = $pdo->prepare('SELECT id, name, kind, rules, folder, icon, source FROM mm_lists WHERE id=?'); $s->execute([$id]); $l = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$l) { throw new LcndaBadInput(i18n_t('Liste introuvable.')); }
    $i = $pdo->prepare('SELECT id, pos, track_id, m_title, m_artist, m_album, m_duration, m_path FROM mm_list_items WHERE list_id=? ORDER BY pos, id'); $i->execute([$id]);
    $items = array_map(static fn($r) => ['id' => (int) $r['id'], 'track_id' => (int) $r['track_id'], 'title' => (string) $r['m_title'], 'artist' => (string) $r['m_artist'], 'album' => (string) $r['m_album'], 'duration' => (float) $r['m_duration'], 'path' => mm_ro() ? '' : (string) $r['m_path']], $i->fetchAll(PDO::FETCH_ASSOC));
    $l['id'] = (int) $l['id']; $l['rules'] = $l['rules'] !== '' ? json_decode((string) $l['rules'], true) : null;
    return ['list' => $l, 'items' => $items];
}
/** 🎵 Sa musique (la fiche d'une personne) */
function mm_person(PDO $pdo, int $pid): array
{
    $out = ['tracks' => [], 'links' => [], 'lib' => 0, 'hidden' => false];
    if (!mm_ready($pdo) || $pid <= 0) { return $out; }
    $out['lib'] = (int) $pdo->query("SELECT COUNT(*) FROM mm_tracks WHERE removed_at=''")->fetchColumn();
    $p = mm_persons($pdo, [$pid])[$pid] ?? null;
    if (!$p || (mm_ro() && $p['hidden'])) { $out['hidden'] = true; return $out; }
    $L = mm_links_out($pdo, null, $pid);
    $ids = array_values(array_unique(array_column($L['links'], 'track_id')));
    if ($ids) { $out['tracks'] = array_map('mm_track_out', $pdo->query('SELECT ' . MM_TCOLS . " FROM mm_tracks WHERE removed_at='' AND id IN (" . implode(',', array_map('intval', $ids)) . ')')->fetchAll(PDO::FETCH_ASSOC)); }
    if (mm_ro()) { foreach ($out['tracks'] as &$t) { $t['path'] = ''; } unset($t); }
    $out['links'] = $L['links']; $out['person'] = $p;
    return $out;
}
/** 🎂 l'année de naissance d'une personne (musique de l'année) ; rien pour une personne masquée en consultation */
function mm_who(PDO $pdo, int $pid): array
{
    $p = mm_persons($pdo, [$pid])[$pid] ?? null;
    if (!$p || (mm_ro() && $p['hidden'])) { return ['hidden' => true]; }
    return ['id' => $p['id'], 'name' => $p['name'], 'by' => $p['by']];
}
/** 🎧 Écouter ensemble : ce qui joue (pour les invités du réseau) — jamais une personne vivante ou confidentielle */
function mm_now(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'mm_state')) { return ['on' => false]; }
    $s = $pdo->prepare("SELECT v, updated_at FROM mm_state WHERE k='now'"); $s->execute(); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    $v = $r ? json_decode((string) $r['v'], true) : null;
    if (!is_array($v) || empty($v['on'])) { return ['on' => false]; }
    $out = ['on' => true, 'playing' => !empty($v['playing']), 'title' => mm_txt($v['title'] ?? '', 300), 'artist' => mm_txt($v['artist'] ?? '', 300), 'album' => mm_txt($v['album'] ?? '', 300),
        'year' => (int) ($v['year'] ?? 0), 'cover' => '', 'persons' => [], 'sentence' => '', 'radio' => !empty($v['radio']), 'updated_at' => (string) $r['updated_at']];
    $tid = (int) ($v['track_id'] ?? 0);
    if ($tid > 0 && mm_ready($pdo)) { $c = $pdo->prepare('SELECT cover FROM mm_tracks WHERE id=?'); $c->execute([$tid]); $out['cover'] = (string) ($c->fetchColumn() ?: ''); $c->closeCursor(); }
    $pids = array_values(array_filter(array_map('intval', is_array($v['person_ids'] ?? null) ? $v['person_ids'] : [])));
    $P = mm_persons($pdo, $pids);
    $anyHidden = false;
    foreach ($pids as $id) { $p = $P[$id] ?? null; if (!$p || $p['hidden']) { $anyHidden = true; continue; } $out['persons'][] = ['name' => $p['name'], 'by' => $p['by'], 'dy' => $p['dy']]; }
    if (!$anyHidden) { $out['sentence'] = mm_txt($v['sentence'] ?? '', 400); }
    return $out;
}
/** 📝 les paroles : celles écrites à la main, ou le fichier .lrc rangé à côté du morceau (dossier) */
function mm_lyrics(PDO $pdo, int $id): array
{
    if (!mm_ready($pdo)) { return ['text' => '', 'lrc' => '']; }
    $s = $pdo->prepare('SELECT src, path, lyrics, folder_id FROM mm_tracks WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { return ['text' => '', 'lrc' => '']; }
    $lrc = '';
    $file = mm_file_path($pdo, $id);
    if ($file !== '') {
        $cand = preg_replace('/\.[a-z0-9]{2,5}$/i', '', $file) . '.lrc';
        if (is_file($cand) && filesize($cand) < 1048576) { $lrc = (string) file_get_contents($cand); if (!mb_check_encoding($lrc, 'UTF-8')) { $lrc = mb_convert_encoding($lrc, 'UTF-8', 'Windows-1252'); } }
    }
    return ['text' => (string) $r['lyrics'], 'lrc' => $lrc];
}

/* ═════════ servir un morceau ═════════ */
/** le chemin réel d'un morceau (vérifié), ou '' */
function mm_file_path(PDO $pdo, int $id): string
{
    if (!mm_ready($pdo)) { return ''; }
    $s = $pdo->prepare("SELECT src, path, folder_id, ext FROM mm_tracks WHERE id=? AND removed_at=''"); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { return ''; }
    if (!in_array(strtolower((string) $r['ext']), MM_EXT, true) && !in_array(strtolower(pathinfo((string) $r['path'], PATHINFO_EXTENSION)), MM_EXT, true)) { return ''; }
    if ($r['src'] === 'folder') {
        $f = $pdo->prepare("SELECT path FROM mm_folders WHERE id=? AND removed_at=''"); $f->execute([(int) $r['folder_id']]); $dir = (string) ($f->fetchColumn() ?: ''); $f->closeCursor();
        if ($dir === '') { return ''; }
        $real = realpath((string) $r['path']); $rd = realpath($dir);
        if ($real === false || $rd === false || !str_starts_with($real, rtrim($rd, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR) || !is_file($real)) { return ''; }
        return $real;
    }
    $rel = (string) $r['path'];
    if ($rel === '' || str_contains($rel, '..') || str_starts_with($rel, '/')) { return ''; }
    $real = realpath(MEDIA_DIR . '/' . $rel); $rm = realpath(MEDIA_DIR);
    if ($real === false || $rm === false || !str_starts_with($real, rtrim($rm, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR) || !is_file($real)) { return ''; }
    return $real;
}
/** ▶ le morceau, avec les plages d'octets (Range) */
function mm_serve(PDO $pdo, int $id): never
{
    if (mm_guest()) { http_response_code(403); header('Content-Type: application/json'); echo json_encode(['error' => i18n_t('Appareil invité : ici, on voit seulement ce qui joue.')]); exit; }
    $file = mm_file_path($pdo, $id);
    if ($file === '') { http_response_code(404); header('Content-Type: application/json'); echo json_encode(['error' => i18n_t('Fichier introuvable (déplacé ou effacé ?).')]); exit; }
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    $fh = fopen($file, 'rb'); if ($fh === false) { http_response_code(404); exit; }
    $head = (string) fread($fh, 4096);
    $kind = mm_sniff($head);
    $type = MM_TYPES[$kind === 'opus' ? 'opus' : ($kind ?: $ext)] ?? (MM_TYPES[$ext] ?? 'application/octet-stream');
    $size = (int) filesize($file);
    while (ob_get_level() > 0) { ob_end_clean(); }
    header('Content-Type: ' . $type); header('X-Content-Type-Options: nosniff'); header('Accept-Ranges: bytes'); header('Cache-Control: private, no-cache');
    $start = 0; $end = max(0, $size - 1); $status = 200;
    $range = trim((string) ($_SERVER['HTTP_RANGE'] ?? ''));
    if ($size > 0 && preg_match('/^bytes=(\d*)-(\d*)$/', $range, $m) && ($m[1] !== '' || $m[2] !== '')) {
        if ($m[1] === '') { $start = max(0, $size - (int) $m[2]); } else { $start = (int) $m[1]; if ($m[2] !== '') { $end = min((int) $m[2], $size - 1); } }
        if ($start >= $size || $start > $end) { http_response_code(416); header('Content-Range: bytes */' . $size); fclose($fh); exit; }
        $status = 206; header('Content-Range: bytes ' . $start . '-' . $end . '/' . $size);
    }
    http_response_code($status);
    $len = $size > 0 ? $end - $start + 1 : 0; header('Content-Length: ' . $len);
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD' || $len === 0) { fclose($fh); exit; }
    fseek($fh, $start); $left = $len;
    while ($left > 0 && !feof($fh) && !connection_aborted()) { $c = fread($fh, min(65536, $left)); if ($c === false || $c === '') { break; } echo $c; $left -= strlen($c); }
    fclose($fh); exit;
}

/* ═════════ écrire ═════════ */
function mm_track_row(PDO $pdo, int $id): ?array
{
    $s = $pdo->prepare('SELECT ' . MM_TCOLS . ' FROM mm_tracks WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ? mm_track_out($r) : null;
}
function mm_insert_track(PDO $pdo, array $t): int
{
    $f = fromFilenameGuess((string) ($t['name'] ?? $t['path']));
    $pdo->prepare("INSERT INTO mm_tracks(src, media_id, folder_id, path, ext, size, mtime, fhash, title, artist, track_no) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
        ->execute([$t['src'], (int) ($t['media_id'] ?? 0), (int) ($t['folder_id'] ?? 0), $t['path'], $t['ext'], (int) ($t['size'] ?? 0), (int) ($t['mtime'] ?? 0), (string) ($t['fhash'] ?? ''), mm_txt($t['title'] ?? $f['title'], 300), mm_txt($f['artist'], 300), $f['track']]);
    return (int) $pdo->lastInsertId();
}
/** « 03 - Artiste - Titre.mp3 » → titre, artiste, numéro (en attendant les étiquettes) */
function fromFilenameGuess(string $name): array
{
    $s = trim(str_replace('_', ' ', (string) preg_replace('/\.[a-z0-9]{2,5}$/i', '', basename($name))));
    $out = ['title' => $s, 'artist' => '', 'track' => 0];
    if (preg_match('/^(\d{1,3})[\s.\-_)]+(.+)$/u', $s, $m)) { $out['track'] = (int) $m[1]; $s = $m[2]; $out['title'] = $s; }
    $p = preg_split('/\s+[-–]\s+/u', $s) ?: [$s];
    if (count($p) >= 2) { $out['artist'] = trim($p[0]); $out['title'] = trim(implode(' - ', array_slice($p, 1))); }
    return $out;
}
/** ⤒ un fichier de l'ordinateur, gardé une fois dans media/musique/ */
function mm_upload(PDO $pdo, ?array $file): array
{
    if (!$file || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file((string) $file['tmp_name'])) { throw new LcndaBadInput(i18n_t('Le fichier n’a pas été reçu.')); }
    $tmp = (string) $file['tmp_name'];
    $head = (string) file_get_contents($tmp, false, null, 0, 4096);
    $kind = mm_sniff($head);
    if ($kind === '') { throw new LcndaBadInput(i18n_t('Ce fichier n’est pas un son que l’app sait lire (MP3, FLAC, Ogg, Opus, M4A, WAV).')); }
    $ext = $kind;
    $hash = (string) sha1_file($tmp);
    $ex = $pdo->prepare("SELECT id, removed_at FROM mm_tracks WHERE fhash=? AND src='upload' ORDER BY id LIMIT 1"); $ex->execute([$hash]); $old = $ex->fetch(PDO::FETCH_ASSOC); $ex->closeCursor();
    if ($old) {
        if ($old['removed_at'] !== '') { $pdo->prepare("UPDATE mm_tracks SET removed_at='' WHERE id=?")->execute([(int) $old['id']]); }
        return ['track' => mm_track_row($pdo, (int) $old['id']), 'dup' => true];
    }
    $rel = 'musique/' . substr($hash, 0, 2) . '/' . substr($hash, 0, 20) . '.' . $ext;
    mm_dir(substr($hash, 0, 2));
    require_once __DIR__ . '/fichier_recu.php';
    if (!received_file_keep($tmp, MEDIA_DIR . '/' . $rel)) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); }
    $id = mm_insert_track($pdo, ['src' => 'upload', 'path' => $rel, 'ext' => $ext, 'size' => (int) filesize(MEDIA_DIR . '/' . $rel), 'fhash' => $hash, 'name' => (string) ($file['name'] ?? '')]);
    return ['track' => mm_track_row($pdo, $id), 'dup' => false];
}
/** 🖼 des sons déjà dans les médias de l'app : référencés, pas recopiés */
function mm_from_media(PDO $pdo, array $d): array
{
    $ids = array_values(array_filter(array_map('intval', is_array($d['media_ids'] ?? null) ? array_slice($d['media_ids'], 0, 2000) : []), static fn($x) => $x > 0));
    if (!$ids) { throw new LcndaBadInput(i18n_t('Aucun fichier son.')); }
    $rows = $pdo->query("SELECT id, title, filename FROM media WHERE media_type IN ('audio','sound') AND id IN (" . implode(',', $ids) . ')')->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $r) {
        $ext = strtolower(pathinfo((string) $r['filename'], PATHINFO_EXTENSION));
        if (!in_array($ext, MM_EXT, true)) { continue; }
        $ex = $pdo->prepare("SELECT id FROM mm_tracks WHERE src='media' AND media_id=?"); $ex->execute([(int) $r['id']]); $old = (int) $ex->fetchColumn(); $ex->closeCursor();
        if ($old) { $pdo->prepare("UPDATE mm_tracks SET removed_at='' WHERE id=?")->execute([$old]); $out[] = $old; continue; }
        $full = MEDIA_DIR . '/' . $r['filename'];
        $out[] = mm_insert_track($pdo, ['src' => 'media', 'media_id' => (int) $r['id'], 'path' => (string) $r['filename'], 'ext' => $ext, 'size' => is_file($full) ? (int) filesize($full) : 0, 'title' => trim((string) $r['title']) !== '' ? (string) $r['title'] : null, 'name' => (string) $r['filename']]);
    }
    return ['ids' => $out];
}
/** 📁 ajouter un dossier de musique (référencé : rien n'est recopié) */
function mm_folder_add(PDO $pdo, array $d): array
{
    $dir = function_exists('offsite_expand') ? offsite_expand(mm_txt($d['path'] ?? '', 2000)) : rtrim(mm_txt($d['path'] ?? '', 2000), '/\\');
    if ($dir === '' || !is_dir($dir)) { throw new LcndaBadInput(i18n_t('Dossier introuvable : vérifie le chemin (par exemple ~/Musique).')); }
    $real = realpath($dir) ?: $dir;
    if (function_exists('glock_refuse_dir')) { glock_refuse_dir($real); }
    if (in_array($real, ['/', 'C:\\', '/home', '/Users'], true)) { throw new LcndaBadInput(i18n_t('Choisis le dossier de ta musique, pas tout l’ordinateur.')); }
    $ex = $pdo->prepare('SELECT id FROM mm_folders WHERE path=?'); $ex->execute([$real]); $id = (int) $ex->fetchColumn(); $ex->closeCursor();
    if ($id) { $pdo->prepare("UPDATE mm_folders SET removed_at='' WHERE id=?")->execute([$id]); $pdo->prepare("UPDATE mm_tracks SET removed_at='' WHERE folder_id=? AND removed_at<>''")->execute([$id]); }
    else { $pdo->prepare('INSERT INTO mm_folders(path, name) VALUES(?,?)')->execute([$real, mm_txt(basename($real), 200)]); $id = (int) $pdo->lastInsertId(); }
    return ['folder' => ['id' => $id, 'path' => $real, 'name' => basename($real)]];
}
function mm_folder_remove(PDO $pdo, int $id, bool $on): array
{
    $pdo->prepare('UPDATE mm_folders SET removed_at=? WHERE id=?')->execute([$on ? gmdate('Y-m-d H:i:s') : '', $id]);
    $pdo->prepare('UPDATE mm_tracks SET removed_at=? WHERE folder_id=? AND ' . ($on ? "removed_at=''" : "removed_at<>''"))->execute([$on ? gmdate('Y-m-d H:i:s') : '', $id]);
    return ['ok' => true];
}
/** ↻ relire un dossier : les nouveaux fichiers son (500 par passage), ceux qui ont disparu marqués « manquants » */
function mm_folder_scan(PDO $pdo, int $id): array
{
    @set_time_limit(300);
    $f = $pdo->prepare("SELECT path FROM mm_folders WHERE id=? AND removed_at=''"); $f->execute([$id]); $dir = (string) ($f->fetchColumn() ?: ''); $f->closeCursor();
    if ($dir === '' || !is_dir($dir)) { throw new LcndaBadInput(i18n_t('Dossier introuvable : vérifie le chemin (par exemple ~/Musique).')); }
    $found = [];
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS | FilesystemIterator::CURRENT_AS_FILEINFO), RecursiveIteratorIterator::LEAVES_ONLY, RecursiveIteratorIterator::CATCH_GET_CHILD);
    $it->setMaxDepth(20);
    foreach ($it as $fi) {
        /** @var SplFileInfo $fi */
        if (count($found) >= MM_SCAN_MAX) { break; }
        $n = $fi->getFilename(); if ($n === '' || $n[0] === '.') { continue; }
        $ext = strtolower($fi->getExtension()); if (!in_array($ext, MM_EXT, true) || !$fi->isFile()) { continue; }
        $found[$fi->getPathname()] = [$ext, $fi->getSize(), $fi->getMTime()];
    }
    $known = [];
    $s = $pdo->prepare('SELECT id, path, missing FROM mm_tracks WHERE folder_id=?'); $s->execute([$id]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $known[(string) $r['path']] = [(int) $r['id'], (int) $r['missing']]; }
    $added = 0; $left = 0; $gone = 0;
    $pdo->beginTransaction();
    try {
        foreach ($found as $path => [$ext, $size, $mtime]) {
            if (isset($known[$path])) { if ($known[$path][1]) { $pdo->prepare('UPDATE mm_tracks SET missing=0 WHERE id=?')->execute([$known[$path][0]]); } continue; }
            if ($added >= 500) { $left++; continue; }
            mm_insert_track($pdo, ['src' => 'folder', 'folder_id' => $id, 'path' => $path, 'ext' => $ext, 'size' => $size, 'mtime' => $mtime, 'name' => basename($path)]); $added++;
        }
        foreach ($known as $path => [$tid, $miss]) { if (!isset($found[$path]) && !$miss) { $pdo->prepare('UPDATE mm_tracks SET missing=1 WHERE id=?')->execute([$tid]); $gone++; } }
        $pdo->prepare('UPDATE mm_folders SET scanned_at=? WHERE id=?')->execute([gmdate('Y-m-d H:i:s'), $id]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['added' => $added, 'left' => $left, 'gone' => $gone, 'total' => count($found)];
}
/** 🖼 une pochette (données base64) → media/musique/pochettes/<empreinte>.jpg|png|webp ; vérifiée à ses premiers octets */
function mm_store_cover(string $b64): string
{
    $raw = base64_decode(preg_replace('#^data:[^,]*,#', '', $b64) ?? '', true);
    if ($raw === false || strlen($raw) < 16 || strlen($raw) > 8 * 1048576) { return ''; }
    $ext = str_starts_with($raw, "\xFF\xD8") ? 'jpg' : (str_starts_with($raw, "\x89PNG") ? 'png' : (str_starts_with($raw, 'RIFF') && substr($raw, 8, 4) === 'WEBP' ? 'webp' : (str_starts_with($raw, 'GIF8') ? 'gif' : '')));
    if ($ext === '') { return ''; }
    $h = sha1($raw); $rel = 'musique/pochettes/' . substr($h, 0, 20) . '.' . $ext;
    if (!is_file(MEDIA_DIR . '/' . $rel)) { mm_dir('pochettes'); if (@file_put_contents(MEDIA_DIR . '/' . $rel, $raw) === false) { return ''; } }
    return $rel;
}
/** 🏷 les étiquettes lues par le navigateur (une correction déjà faite à la main n'est pas écrasée) */
function mm_tags(PDO $pdo, array $d): array
{
    $n = 0;
    foreach (array_slice(is_array($d['items'] ?? null) ? $d['items'] : [], 0, 200) as $it) {
        if (!is_array($it)) { continue; }
        $id = safe_int($it['id'] ?? 0); $t = is_array($it['tags'] ?? null) ? $it['tags'] : [];
        $s = $pdo->prepare('SELECT edited, title, cover FROM mm_tracks WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); if (!$r) { continue; }
        $edited = $r['edited'] !== '' ? (json_decode((string) $r['edited'], true) ?: []) : [];
        $map = ['title' => 'title', 'artist' => 'artist', 'album' => 'album', 'albumArtist' => 'album_artist', 'genre' => 'genre', 'year' => 'year', 'track' => 'track_no', 'disc' => 'disc_no'];
        $sets = []; $args = [];
        foreach ($map as $k => $col) {
            if (in_array($col, $edited, true) || !array_key_exists($k, $t)) { continue; }
            $v = in_array($col, ['year', 'track_no', 'disc_no'], true) ? max(0, min(9999, safe_int($t[$k]))) : mm_txt($t[$k], 300);
            if ($v === '' || $v === 0) { continue; }
            $sets[] = "$col=?"; $args[] = $v;
        }
        if (isset($t['duration']) && (float) $t['duration'] > 0) { $sets[] = 'duration=?'; $args[] = min(360000.0, (float) $t['duration']); }
        if (!in_array('lyrics', $edited, true) && !empty($t['lyrics'])) { $sets[] = 'lyrics=?'; $args[] = mm_txt($t['lyrics'], 60000); }
        if (!empty($it['cover']) && is_string($it['cover']) && !in_array('cover', $edited, true)) { $c = mm_store_cover($it['cover']); if ($c !== '') { $sets[] = 'cover=?'; $args[] = $c; } }
        $sets[] = 'tags_read=1'; $sets[] = 'tags_json=?'; $args[] = json_encode(array_intersect_key($t, array_flip(['title', 'artist', 'album', 'albumArtist', 'genre', 'year', 'track', 'disc', 'duration', 'format'])), JSON_UNESCAPED_UNICODE) ?: '';
        $args[] = $id; $pdo->prepare('UPDATE mm_tracks SET ' . implode(',', $sets) . ' WHERE id=?')->execute($args); $n++;
    }
    return ['updated' => $n];
}
/** ✏️ corriger les étiquettes (dans la base : le fichier n'est pas touché) ; rend l'état d'avant (↶) */
function mm_edit(PDO $pdo, array $d): array
{
    $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? array_slice($d['ids'], 0, 5000) : [safe_int($d['id'] ?? 0)]), static fn($x) => $x > 0));
    $p = is_array($d['patch'] ?? null) ? $d['patch'] : [];
    $prev = [];
    foreach ($ids as $id) {
        $s = $pdo->prepare('SELECT id, title, artist, album, album_artist, genre, year, track_no, disc_no, edited, lyrics, cover FROM mm_tracks WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); if (!$r) { continue; }
        $edited = $r['edited'] !== '' ? (json_decode((string) $r['edited'], true) ?: []) : [];
        $prev[] = ['id' => $id, 'patch' => array_intersect_key($r, array_flip(array_merge(MM_FIELDS, ['lyrics', 'cover']))) , 'edited' => $edited];
        $sets = []; $args = [];
        foreach (array_merge(MM_FIELDS, ['lyrics']) as $col) {
            if (!array_key_exists($col, $p)) { continue; }
            $v = in_array($col, ['year', 'track_no', 'disc_no'], true) ? max(0, min(9999, safe_int($p[$col]))) : mm_txt($p[$col], $col === 'lyrics' ? 60000 : 300);
            $sets[] = "$col=?"; $args[] = $v; if (!in_array($col, $edited, true)) { $edited[] = $col; }
        }
        if (array_key_exists('cover', $p)) { $c = is_string($p['cover']) && str_starts_with($p['cover'], 'data:') ? mm_store_cover($p['cover']) : (is_string($p['cover']) && preg_match('#^musique/pochettes/[a-f0-9]{20}\.(jpg|png|webp|gif)$#', $p['cover']) ? $p['cover'] : ''); $sets[] = 'cover=?'; $args[] = $c; if (!in_array('cover', $edited, true)) { $edited[] = 'cover'; } }
        if (isset($d['edited']) && is_array($d['edited'])) { $edited = array_values(array_intersect($d['edited'], array_merge(MM_FIELDS, ['lyrics', 'cover']))); }
        if (!$sets && !isset($d['edited'])) { continue; }
        $sets[] = 'edited=?'; $args[] = $edited ? json_encode(array_values($edited)) : ''; $args[] = $id;
        $pdo->prepare('UPDATE mm_tracks SET ' . implode(',', $sets) . ' WHERE id=?')->execute($args);
    }
    return ['prev' => $prev, 'tracks' => array_values(array_filter(array_map(static fn($i) => mm_track_row($pdo, $i), $ids)))];
}
function mm_flag(PDO $pdo, array $d): array
{
    $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? array_slice($d['ids'], 0, 5000) : [safe_int($d['id'] ?? 0)]), static fn($x) => $x > 0));
    $col = (string) ($d['flag'] ?? '');
    if (!in_array($col, ['fav', 'family', 'nolink'], true) || !$ids) { throw new LcndaBadInput(i18n_t('Donnée incorrecte.')); }
    $v = !empty($d['on']) ? 1 : 0;
    $pdo->prepare("UPDATE mm_tracks SET $col=? WHERE id IN (" . implode(',', $ids) . ')')->execute([$v]);
    if ($col === 'family' && array_key_exists('note', $d)) { $pdo->prepare('UPDATE mm_tracks SET family_note=? WHERE id IN (' . implode(',', $ids) . ')')->execute([mm_txt($d['note'], 500)]); }
    return ['ok' => true];
}
function mm_played(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $pdo->prepare('UPDATE mm_tracks SET plays=plays+1, last_played=? WHERE id=?')->execute([gmdate('Y-m-d H:i:s'), $id]);
    return ['ok' => true];
}
function mm_lufs(PDO $pdo, array $d): array
{
    $l = (float) ($d['lufs'] ?? 0);
    if (!is_finite($l) || $l < -90 || $l > 10) { throw new LcndaBadInput(i18n_t('Donnée incorrecte.')); }
    $pdo->prepare('UPDATE mm_tracks SET lufs=?, peak=? WHERE id=?')->execute([round($l, 2), max(0, min(4, (float) ($d['peak'] ?? 0))), safe_int($d['id'] ?? 0)]);
    return ['ok' => true];
}
/** 🌳 lier des morceaux à des personnes (plusieurs à la fois), avec une raison et une note */
function mm_link(PDO $pdo, array $d): array
{
    $tids = array_values(array_filter(array_map('intval', is_array($d['track_ids'] ?? null) ? array_slice($d['track_ids'], 0, 2000) : []), static fn($x) => $x > 0));
    $pids = array_values(array_filter(array_map('intval', is_array($d['person_ids'] ?? null) ? array_slice($d['person_ids'], 0, 50) : []), static fn($x) => $x > 0));
    $reason = in_array($d['reason'] ?? '', MM_REASONS, true) ? (string) $d['reason'] : 'other';
    $role = ($d['role'] ?? '') === 'perf' ? 'perf' : 'link';
    if (!$tids || !$pids) { throw new LcndaBadInput(i18n_t('Choisis au moins un morceau et une personne.')); }
    $ok = $pdo->query('SELECT id FROM persons WHERE id IN (' . implode(',', $pids) . ')')->fetchAll(PDO::FETCH_COLUMN);
    $made = [];
    $ins = $pdo->prepare('INSERT OR IGNORE INTO mm_links(track_id, person_id, reason, note, year, role) VALUES(?,?,?,?,?,?)');
    foreach ($tids as $t) { foreach ($ok as $p) { $ins->execute([$t, (int) $p, $reason, mm_txt($d['note'] ?? '', 1000), max(0, min(2999, safe_int($d['year'] ?? 0))), $role]); if ($ins->rowCount()) { $made[] = (int) $pdo->lastInsertId(); } } }
    $pdo->prepare('UPDATE mm_tracks SET nolink=0 WHERE id IN (' . implode(',', $tids) . ')')->execute();
    return ['ids' => $made];
}
function mm_unlink(PDO $pdo, array $d): array
{
    $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? array_slice($d['ids'], 0, 5000) : []), static fn($x) => $x > 0));
    if (!$ids) { return ['rows' => []]; }
    $rows = $pdo->query('SELECT track_id, person_id, reason, note, year, role FROM mm_links WHERE id IN (' . implode(',', $ids) . ')')->fetchAll(PDO::FETCH_ASSOC);
    $pdo->exec('DELETE FROM mm_links WHERE id IN (' . implode(',', $ids) . ')');
    return ['rows' => $rows];
}
function mm_relink(PDO $pdo, array $d): array
{
    $ins = $pdo->prepare('INSERT OR IGNORE INTO mm_links(track_id, person_id, reason, note, year, role) VALUES(?,?,?,?,?,?)'); $ids = [];
    foreach (array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, 5000) as $r) { if (!is_array($r)) { continue; } $ins->execute([safe_int($r['track_id'] ?? 0), safe_int($r['person_id'] ?? 0), in_array($r['reason'] ?? '', MM_REASONS, true) ? $r['reason'] : 'other', mm_txt($r['note'] ?? '', 1000), safe_int($r['year'] ?? 0), ($r['role'] ?? '') === 'perf' ? 'perf' : 'link']); if ($ins->rowCount()) { $ids[] = (int) $pdo->lastInsertId(); } }
    return ['ids' => $ids];
}
/* 📃 les listes */
function mm_clean_rules(mixed $r): string
{
    if (!is_array($r)) { return ''; }
    $conds = [];
    foreach (array_slice(is_array($r['conds'] ?? null) ? $r['conds'] : [], 0, 30) as $c) {
        if (!is_array($c) || !in_array($c['f'] ?? '', ['title', 'artist', 'album', 'genre', 'year', 'linked', 'person', 'fav', 'plays', 'never', 'added', 'family', 'duration', 'lastPlayed'], true)) { continue; }
        $conds[] = ['f' => $c['f'], 'op' => mm_txt($c['op'] ?? '', 12), 'v' => is_bool($c['v'] ?? null) ? $c['v'] : mm_txt($c['v'] ?? '', 200), 'v2' => mm_txt($c['v2'] ?? '', 20)];
    }
    return json_encode(['all' => ($r['all'] ?? true) !== false, 'conds' => $conds, 'order' => mm_txt($r['order'] ?? '', 12), 'limit' => max(0, min(5000, safe_int($r['limit'] ?? 0)))], JSON_UNESCAPED_UNICODE) ?: '';
}
function mm_list_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $name = mm_txt($d['name'] ?? '', 200) ?: i18n_t('Nouvelle liste');
    $kind = ($d['kind'] ?? '') === 'smart' ? 'smart' : 'manual';
    $folder = mm_txt($d['folder'] ?? '', 40); if ($folder !== '' && !preg_match('/^f_[a-z0-9]{1,16}$/', $folder)) { $folder = ''; }
    if ($id > 0) {
        $pdo->prepare('UPDATE mm_lists SET name=?, kind=?, rules=?, folder=?, icon=?, updated_at=? WHERE id=?')->execute([$name, $kind, mm_clean_rules($d['rules'] ?? null), $folder, mm_txt($d['icon'] ?? '', 8), gmdate('Y-m-d H:i:s'), $id]);
    } else {
        $pdo->prepare('INSERT INTO mm_lists(name, kind, rules, folder, icon, source, position) VALUES(?,?,?,?,?,?,(SELECT COALESCE(MAX(position),0)+1 FROM mm_lists))')->execute([$name, $kind, mm_clean_rules($d['rules'] ?? null), $folder, mm_txt($d['icon'] ?? '', 8), mm_txt($d['source'] ?? '', 40)]);
        $id = (int) $pdo->lastInsertId();
    }
    if (isset($d['items']) && is_array($d['items'])) { mm_list_items($pdo, ['id' => $id, 'items' => $d['items']]); }
    return mm_list_get($pdo, $id);
}
function mm_list_items(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM mm_list_items WHERE list_id=?')->execute([$id]);
        $ins = $pdo->prepare('INSERT INTO mm_list_items(list_id, pos, track_id, m_title, m_artist, m_album, m_duration, m_path) VALUES(?,?,?,?,?,?,?,?)');
        foreach (array_slice(is_array($d['items'] ?? null) ? $d['items'] : [], 0, 20000) as $i => $it) {
            if (!is_array($it)) { $it = ['track_id' => (int) $it]; }
            $ins->execute([$id, $i, max(0, safe_int($it['track_id'] ?? 0)), mm_txt($it['title'] ?? '', 300), mm_txt($it['artist'] ?? '', 300), mm_txt($it['album'] ?? '', 300), max(0, (float) ($it['duration'] ?? 0)), mm_txt($it['path'] ?? '', 2000)]);
        }
        $pdo->prepare('UPDATE mm_lists SET updated_at=? WHERE id=?')->execute([gmdate('Y-m-d H:i:s'), $id]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return mm_list_get($pdo, $id);
}
function mm_list_delete(PDO $pdo, int $id): array
{
    $full = mm_list_get($pdo, $id);
    $pdo->prepare('DELETE FROM mm_list_items WHERE list_id=?')->execute([$id]); $pdo->prepare('DELETE FROM mm_lists WHERE id=?')->execute([$id]);
    return $full;
}
function mm_list_folders_save(PDO $pdo, array $d): array
{
    $folders = array_slice(is_array($d['folders'] ?? null) ? $d['folders'] : [], 0, MM_FOLDERS_MAX);
    $pdo->beginTransaction();
    try {
        $pdo->exec('DELETE FROM mm_list_folders');
        $ins = $pdo->prepare('INSERT OR IGNORE INTO mm_list_folders(id, name, parent, color, position) VALUES(?,?,?,?,?)');
        foreach ($folders as $i => $f) {
            if (!is_array($f) || !preg_match('/^f_[a-z0-9]{1,16}$/', (string) ($f['id'] ?? ''))) { continue; }
            $par = (string) ($f['parent'] ?? ''); if ($par !== '' && !preg_match('/^f_[a-z0-9]{1,16}$/', $par)) { $par = ''; }
            $col = preg_match('/^#[0-9a-f]{6}$/i', (string) ($f['color'] ?? '')) ? strtolower((string) $f['color']) : '';
            $ins->execute([$f['id'], mm_txt($f['name'] ?? '', 60) ?: i18n_t('Dossier'), $par, $col, $i]);
        }
        if (is_array($d['of'] ?? null)) { $up = $pdo->prepare('UPDATE mm_lists SET folder=? WHERE id=?'); foreach (array_slice($d['of'], 0, 5000, true) as $lid => $fid) { $fid = (string) $fid; $up->execute([preg_match('/^f_[a-z0-9]{1,16}$/', $fid) ? $fid : '', (int) $lid]); } }
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['ok' => true];
}
function mm_remove(PDO $pdo, array $d, bool $on): array
{
    $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? array_slice($d['ids'], 0, 20000) : []), static fn($x) => $x > 0));
    if ($ids) { $pdo->prepare('UPDATE mm_tracks SET removed_at=? WHERE id IN (' . implode(',', $ids) . ')')->execute([$on ? gmdate('Y-m-d H:i:s') : '']); }
    return ['ids' => $ids];
}
/** 🎧 Écouter ensemble : ce qui joue, posé par l'ordinateur principal */
function mm_now_set(PDO $pdo, array $d): array
{
    $v = ['on' => !empty($d['on']), 'playing' => !empty($d['playing']), 'track_id' => safe_int($d['track_id'] ?? 0), 'title' => mm_txt($d['title'] ?? '', 300), 'artist' => mm_txt($d['artist'] ?? '', 300),
        'album' => mm_txt($d['album'] ?? '', 300), 'year' => safe_int($d['year'] ?? 0), 'radio' => !empty($d['radio']), 'sentence' => mm_txt($d['sentence'] ?? '', 400),
        'person_ids' => array_values(array_filter(array_map('intval', is_array($d['person_ids'] ?? null) ? array_slice($d['person_ids'], 0, 20) : [])))];
    $pdo->prepare("INSERT INTO mm_state(k, v, updated_at) VALUES('now', ?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v, updated_at=excluded.updated_at")->execute([json_encode($v, JSON_UNESCAPED_UNICODE), gmdate('Y-m-d H:i:s')]);
    return ['ok' => true];
}
/** ✍️ écrire l'étiquette dans le fichier : MP3 seulement, l'ancienne étiquette gardée (↶) ; le son lui-même n'est jamais réécrit autrement que recopié tel quel */
function mm_write_id3(PDO $pdo, array $d, bool $undo = false): array
{
    $id = safe_int($d['id'] ?? 0);
    $file = mm_file_path($pdo, $id);
    if ($file === '') { throw new LcndaBadInput(i18n_t('Fichier introuvable (déplacé ou effacé ?).')); }
    if (!is_writable($file) || !is_writable(dirname($file))) { throw new LcndaBadInput(i18n_t('Ce fichier ne peut pas être modifié (protégé en écriture).')); }
    $fh = fopen($file, 'rb'); if (!$fh) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); }
    $head = (string) fread($fh, 10);
    if (mm_sniff($head . (string) fread($fh, 4086)) !== 'mp3') { fclose($fh); throw new LcndaBadInput(i18n_t('Seulement pour un MP3 : pour les autres formats, la correction reste dans l’app.')); }
    $oldLen = 0;
    if (str_starts_with($head, 'ID3')) { $oldLen = 10 + (((ord($head[6]) & 0x7f) << 21) | ((ord($head[7]) & 0x7f) << 14) | ((ord($head[8]) & 0x7f) << 7) | (ord($head[9]) & 0x7f)) + ((ord($head[5]) & 0x10) ? 10 : 0); }
    rewind($fh); $oldTag = $oldLen > 0 ? (string) fread($fh, $oldLen) : '';
    if ($undo) {
        $b = $pdo->prepare('SELECT tag FROM mm_id3_backup WHERE track_id=?'); $b->execute([$id]); $new = $b->fetchColumn(); $b->closeCursor();
        if ($new === false) { fclose($fh); throw new LcndaBadInput(i18n_t('Rien à annuler.')); }
        $new = (string) $new;
    } else {
        $new = base64_decode((string) ($d['tag'] ?? ''), true);
        if ($new === false || strlen($new) < 10 || !str_starts_with($new, "ID3\x03") || strlen($new) > 16 * 1048576) { fclose($fh); throw new LcndaBadInput(i18n_t('Donnée incorrecte.')); }
        $declared = 10 + (((ord($new[6]) & 0x7f) << 21) | ((ord($new[7]) & 0x7f) << 14) | ((ord($new[8]) & 0x7f) << 7) | (ord($new[9]) & 0x7f));
        if ($declared !== strlen($new)) { fclose($fh); throw new LcndaBadInput(i18n_t('Donnée incorrecte.')); }
    }
    $size = (int) filesize($file); $audioLen = $size - $oldLen;
    $tmp = dirname($file) . '/.' . basename($file) . '.lcnda-tmp';
    $out = fopen($tmp, 'wb'); if (!$out) { fclose($fh); throw new RuntimeException(i18n_t('Enregistrement impossible.')); }
    try {
        fwrite($out, $new); fseek($fh, $oldLen);
        $copied = stream_copy_to_stream($fh, $out);
        fflush($out); fclose($out); fclose($fh);
        if ($copied !== $audioLen || filesize($tmp) !== strlen($new) + $audioLen) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); }
        if (!$undo) { $pdo->prepare('INSERT INTO mm_id3_backup(track_id, tag, at) VALUES(?,?,?) ON CONFLICT(track_id) DO UPDATE SET tag=excluded.tag, at=excluded.at')->execute([$id, $oldTag, gmdate('Y-m-d H:i:s')]); }
        if (!@rename($tmp, $file)) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); }
        if ($undo) { $pdo->prepare('DELETE FROM mm_id3_backup WHERE track_id=?')->execute([$id]); }
        $pdo->prepare('UPDATE mm_tracks SET size=? WHERE id=?')->execute([(int) filesize($file), $id]);
    } finally { if (is_file($tmp)) { @unlink($tmp); } }
    return ['ok' => true, 'size' => (int) filesize($file)];
}

/* ═════════ le guichet (api.php) ═════════ */
function musique_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'musique_file') { mm_serve($pdo, safe_int($_GET['id'] ?? 0)); }
        if (!$isWrite && $action === 'musique') {
            $op = scalar_text($_GET['op'] ?? 'library', 'op');
            if (mm_guest() && !in_array($op, ['now', 'status'], true)) { json_response(['guest' => true, 'tracks' => [], 'lists' => [], 'links' => [], 'persons' => (object) []]); }
            json_response(match ($op) {
                'library' => mm_library($pdo),
                'list' => mm_list_get($pdo, safe_int($_GET['id'] ?? 0)),
                'person' => mm_person($pdo, safe_int($_GET['id'] ?? 0)),
                'now' => mm_now($pdo),
                'lyrics' => mm_lyrics($pdo, safe_int($_GET['id'] ?? 0)),
                'who' => mm_who($pdo, safe_int($_GET['id'] ?? 0)),
                'status' => ['ready' => mm_ready($pdo), 'ro' => mm_ro(), 'guest' => mm_guest(), 'count' => mm_ready($pdo) ? (int) $pdo->query("SELECT COUNT(*) FROM mm_tracks WHERE removed_at=''")->fetchColumn() : 0],
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        if ($isWrite && $action === 'musique_write') {
            mm_ensure($pdo);
            $op = scalar_text($payload['op'] ?? ($_POST['op'] ?? ''), 'op');
            json_response(match ($op) {
                'upload' => mm_upload($pdo, $_FILES['file'] ?? null),
                'from_media' => mm_from_media($pdo, $payload),
                'folder_add' => mm_folder_add($pdo, $payload),
                'folder_remove' => mm_folder_remove($pdo, safe_int($payload['id'] ?? 0), true),
                'folder_restore' => mm_folder_remove($pdo, safe_int($payload['id'] ?? 0), false),
                'folder_scan' => mm_folder_scan($pdo, safe_int($payload['id'] ?? 0)),
                'tags' => mm_tags($pdo, $payload),
                'edit' => mm_edit($pdo, $payload),
                'flag' => mm_flag($pdo, $payload),
                'played' => mm_played($pdo, $payload),
                'lufs' => mm_lufs($pdo, $payload),
                'link' => mm_link($pdo, $payload),
                'unlink' => mm_unlink($pdo, $payload),
                'relink' => mm_relink($pdo, $payload),
                'list_save' => mm_list_save($pdo, $payload),
                'list_items' => mm_list_items($pdo, $payload),
                'list_delete' => mm_list_delete($pdo, safe_int($payload['id'] ?? 0)),
                'list_folders' => mm_list_folders_save($pdo, $payload),
                'remove' => mm_remove($pdo, $payload, true),
                'restore' => mm_remove($pdo, $payload, false),
                'now' => mm_now_set($pdo, $payload),
                'write_id3' => mm_write_id3($pdo, $payload),
                'write_id3_undo' => mm_write_id3($pdo, $payload, true),
                'write_check' => mmw_check($pdo, $payload),
                'write_tags' => mmw_write($pdo, $payload),
                'write_tags_undo' => mmw_undo($pdo, $payload),
                default => throw new LcndaBadInput('Opération inconnue.'),
            });
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (Throwable $e) {
        error_log('LCNDA musique : ' . $e->getMessage());
        json_response(['error' => $e->getMessage()], 500);
    }
}
