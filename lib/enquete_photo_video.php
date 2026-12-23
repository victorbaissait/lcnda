<?php
declare(strict_types=1);
/**
 * 📷 Vue d'ensemble et zooms · 🎞 Enquête vidéo · 📰 Fragments de journal · 🔎 « Déjà dans l'app ? » — le côté serveur
 * (maquette validée : maquette-enquete-photo-video.html). Chargé par lib/enquete_photo.php (même API : GET ep, POST ep_write, ops « zv_… »).
 * Écrans : assets/js/heritage-enquete-photo-zooms.js, heritage-enquete-photo-journal.js, heritage-enquete-video.js, heritage-deja-dans-app.js ;
 * calculs (sur l'ordinateur, dans un fil à part) : assets/js/app-epv-core.js, assets/js/epv-worker.js. Essais : tests/test-enquete-photo-video*.js.
 *
 * Tables (epv_ensure, rejouable — pas de structure numérotée) :
 *  - photo_inquiries.kind        : « photo » (par défaut), « journal » (📰 fragments de journal), « video » (🎞 enquête vidéo)
 *  - photo_inquiry_zooms         : un zoom = une autre photo prise de plus près (media_id) reliée à un cadre sur la vue d'ensemble, ou un cadre
 *                                  tracé dans la photo ; dans une vidéo, un moment ou un passage (t_from → t_to) et une zone de l'image ;
 *                                  kind « speech » : qui parle et la transcription d'un passage
 *  - photo_inquiry_fragments     : 📰 un morceau de papier (polygone 0–1 sur la photo), son texte (tapé ou lu par le lecteur de l'app), ses
 *                                  couleurs, sa sorte d'impression, les mots coupés complétés, sa place sur la table « Recoller »
 *  - media_same_links            : 🔎 « c'est la même → relier les deux » et « pas la même » (gardé), pour un média ou une image de l'ordinateur (sha1)
 * Les empreintes des images sont celles de lib/image_prints.php (table image_prints, recalculées quand le fichier change).
 *
 * Mode consultation et appareils invités : lecture seule (kiosk_guard, ep_write refuse) ; les médias qui montrent une personne vivante
 * ou une fiche confidentielle ne sont jamais rendus (epv_mask). Aucune reconnaissance de visage, rien ne part sur Internet.
 */

const EPV_ZOOM_KINDS = ['photo', 'frame', 'moment', 'speech'];
const EPV_INQ_KINDS = ['photo', 'journal', 'video', 'son']; // 🎙 son : heritage-enquete-son.js
const EPV_PRINT_TYPES = ['', 'simili', 'chromo', 'litho', 'bois', 'taille', 'typo', 'offset', 'autre'];
const EPV_MAX_DATAURL = 12000000;

function epv_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    $cols = array_column($pdo->query('PRAGMA table_info(photo_inquiries)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    if ($cols && !in_array('kind', $cols, true)) { $pdo->exec("ALTER TABLE photo_inquiries ADD COLUMN kind TEXT NOT NULL DEFAULT 'photo'"); }
    $pdo->exec("CREATE TABLE IF NOT EXISTS photo_inquiry_zooms (id INTEGER PRIMARY KEY AUTOINCREMENT, inquiry_id INTEGER NOT NULL REFERENCES photo_inquiries(id) ON DELETE CASCADE,
        num INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT 'frame', base_media_id INTEGER NOT NULL DEFAULT 0, media_id INTEGER NOT NULL DEFAULT 0,
        x REAL NOT NULL DEFAULT 0, y REAL NOT NULL DEFAULT 0, w REAL NOT NULL DEFAULT 0, h REAL NOT NULL DEFAULT 0, label TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '', t_from REAL, t_to REAL, data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_piz_inquiry ON photo_inquiry_zooms(inquiry_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS photo_inquiry_fragments (id INTEGER PRIMARY KEY AUTOINCREMENT, inquiry_id INTEGER NOT NULL REFERENCES photo_inquiries(id) ON DELETE CASCADE,
        num INTEGER NOT NULL DEFAULT 0, base_media_id INTEGER NOT NULL DEFAULT 0, zoom_id INTEGER NOT NULL DEFAULT 0, poly_json TEXT NOT NULL DEFAULT '[]', label TEXT NOT NULL DEFAULT '',
        text TEXT NOT NULL DEFAULT '', text_source TEXT NOT NULL DEFAULT '', colors_json TEXT NOT NULL DEFAULT '[]', print_type TEXT NOT NULL DEFAULT '', words_json TEXT NOT NULL DEFAULT '[]',
        table_x REAL, table_y REAL, table_rot REAL NOT NULL DEFAULT 0, data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_pif_inquiry ON photo_inquiry_fragments(inquiry_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS media_same_links (id INTEGER PRIMARY KEY AUTOINCREMENT, media_a INTEGER NOT NULL DEFAULT 0, media_b INTEGER NOT NULL DEFAULT 0,
        query_sha1 TEXT NOT NULL DEFAULT '', verdict TEXT NOT NULL DEFAULT 'same', score INTEGER NOT NULL DEFAULT 0, how TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_msl_a ON media_same_links(media_a)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_msl_b ON media_same_links(media_b)');
    $done = true;
}

/** consultation ou appareil invité : rien n'est écrit, les médias des vivants et des fiches confidentielles sont masqués */
function epv_ro(): bool { return ep_kiosk() || ep_guest(); }
function epv_num(mixed $v, float $min, float $max, float $def = 0): float { return is_numeric($v) ? max($min, min($max, (float) $v)) : $def; }
function epv_time(mixed $v): ?float { return is_numeric($v) ? round(max(0, min(86400, (float) $v)), 3) : null; }
function epv_color(mixed $v): string { $c = (string) $v; return preg_match('/^#[0-9a-f]{6}$/i', $c) ? strtolower($c) : ''; }

/** les médias à cacher en consultation / pour un invité (vivants, fiches confidentielles) */
function epv_mask(PDO $pdo, array $ids): array
{
    if (!epv_ro()) { return []; }
    return ep_media_private($pdo, $ids);
}

function epv_media_brief(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids)))); if (!$ids) { return []; }
    $hidden = epv_mask($pdo, $ids); $out = [];
    $hasPlace = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('media') WHERE name='place_id'")->fetchColumn();
    foreach (array_chunk($ids, 400) as $chunk) {
        $in = implode(',', $chunk);
        foreach ($pdo->query('SELECT id, title, media_type, filename, thumbnail, date_text' . ($hasPlace ? ', place_id' : '') . " FROM media WHERE id IN ($in)") as $m) {
            $id = (int) $m['id'];
            if (isset($hidden[$id])) { $out[$id] = ['id' => $id, 'masked' => true, 'title' => i18n_t('Photo confidentielle'), 'media_type' => (string) $m['media_type'], 'filename' => '', 'thumbnail' => '']; continue; }
            $out[$id] = ['id' => $id, 'title' => (string) $m['title'], 'media_type' => (string) $m['media_type'], 'filename' => (string) $m['filename'], 'thumbnail' => (string) $m['thumbnail'], 'date_text' => (string) $m['date_text'], 'place_id' => $hasPlace && $m['place_id'] !== null ? (int) $m['place_id'] : null];
        }
    }
    return $out;
}

/* ═════════ lecture ═════════ */

function epv_zoom_out(array $z): array
{
    return ['id' => (int) $z['id'], 'num' => (int) $z['num'], 'kind' => (string) $z['kind'], 'base_media_id' => (int) $z['base_media_id'], 'media_id' => (int) $z['media_id'],
        'x' => (float) $z['x'], 'y' => (float) $z['y'], 'w' => (float) $z['w'], 'h' => (float) $z['h'], 'label' => (string) $z['label'], 'note' => (string) $z['note'], 'color' => (string) $z['color'],
        't_from' => $z['t_from'] !== null ? (float) $z['t_from'] : null, 't_to' => $z['t_to'] !== null ? (float) $z['t_to'] : null, 'data' => ep_dec($z['data_json'])];
}
function epv_frag_out(array $f): array
{
    return ['id' => (int) $f['id'], 'num' => (int) $f['num'], 'base_media_id' => (int) $f['base_media_id'], 'zoom_id' => (int) $f['zoom_id'], 'poly' => ep_dec($f['poly_json']), 'label' => (string) $f['label'],
        'text' => (string) $f['text'], 'text_source' => (string) $f['text_source'], 'colors' => ep_dec($f['colors_json']), 'print_type' => (string) $f['print_type'], 'words' => ep_dec($f['words_json']),
        'table_x' => $f['table_x'] !== null ? (float) $f['table_x'] : null, 'table_y' => $f['table_y'] !== null ? (float) $f['table_y'] : null, 'table_rot' => (float) $f['table_rot'], 'data' => ep_dec($f['data_json'])];
}

/** les zooms, fragments, personnes étiquetées (media_tags : seulement celles posées à la main) et médias de l'enquête */
function epv_get(PDO $pdo, int $id): array
{
    $q = ep_inquiry_row($pdo, $id);
    $s = $pdo->prepare('SELECT * FROM photo_inquiry_zooms WHERE inquiry_id=? ORDER BY num, id'); $s->execute([$id]);
    $zooms = array_map('epv_zoom_out', $s->fetchAll(PDO::FETCH_ASSOC));
    $s = $pdo->prepare('SELECT * FROM photo_inquiry_fragments WHERE inquiry_id=? ORDER BY num, id'); $s->execute([$id]);
    $frags = array_map('epv_frag_out', $s->fetchAll(PDO::FETCH_ASSOC));
    $s = $pdo->prepare('SELECT media_id FROM photo_inquiry_images WHERE inquiry_id=?'); $s->execute([$id]);
    $mids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    foreach ($zooms as $z) { $mids[] = $z['base_media_id']; $mids[] = $z['media_id']; if (!empty($z['data']['frame_media_id'])) { $mids[] = (int) $z['data']['frame_media_id']; } }
    $mids = array_values(array_unique(array_filter($mids)));
    $media = epv_media_brief($pdo, $mids);
    $tags = [];
    if ($mids) {
        try {
            $in = implode(',', $mids);
            $rows = $pdo->query("SELECT id, media_id, person_id, x, y, w, h FROM media_tags WHERE media_id IN ($in) AND COALESCE(tag_type,'person')='person'")->fetchAll(PDO::FETCH_ASSOC);
            $pp = ep_persons($pdo, array_column($rows, 'person_id'));
            foreach ($rows as $t) {
                if (!empty($media[(int) $t['media_id']]['masked'])) { continue; }
                $p = isset($pp[(int) $t['person_id']]) ? ep_person_out($pp[(int) $t['person_id']]) : null; if (!$p) { continue; }
                $tags[] = ['media_id' => (int) $t['media_id'], 'person_id' => (int) $p['id'], 'name' => (string) $p['name'], 'private' => !empty($p['private']),
                    'x' => (float) $t['x'] / 100, 'y' => (float) $t['y'] / 100, 'w' => (float) $t['w'] / 100, 'h' => (float) $t['h'] / 100];
            }
        } catch (Throwable $_) {}
    }
    return ['kind' => (string) ($q['kind'] ?? 'photo'), 'zooms' => $zooms, 'fragments' => $frags, 'media' => array_values($media), 'tags' => $tags, 'ro' => epv_ro()];
}

/** 🎞 les vidéos des médias (pour choisir laquelle regarder) */
function epv_videos(PDO $pdo): array
{
    $rows = $pdo->query("SELECT id FROM media WHERE lower(media_type)='video' AND trim(COALESCE(filename,''))<>'' ORDER BY id DESC LIMIT 500")->fetchAll(PDO::FETCH_COLUMN);
    return ['videos' => array_values(array_filter(epv_media_brief($pdo, $rows), static fn($m) => empty($m['masked'])))];
}

/** 🔎 les personnes qui ont une étiquette posée sur une photo (jamais devinées : seulement media_tags) */
/** en consultation ou pour un invité : les personnes à taire (vivantes, peut-être vivantes, confidentielles), règle commune
 *  cl_hidden_people ; si elle ne peut pas répondre, toutes sont tues (fail-closed) → [id => true] */
function epv_ro_hidden(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids)))); if (!$ids) { return []; }
    try { if (!function_exists('cl_hidden_people')) { require_once __DIR__ . '/carte_libre.php'; } return cl_hidden_people($pdo, $ids); }
    catch (Throwable $_) { return array_fill_keys($ids, true); }
}

function epv_tag_people(PDO $pdo): array
{
    $out = [];
    try {
        $rows = $pdo->query("SELECT person_id, COUNT(DISTINCT media_id) AS n FROM media_tags WHERE COALESCE(tag_type,'person')='person' GROUP BY person_id")->fetchAll(PDO::FETCH_ASSOC);
        $pp = ep_persons($pdo, array_column($rows, 'person_id'));
        $hid = epv_ro() ? epv_ro_hidden($pdo, array_column($rows, 'person_id')) : [];
        foreach ($rows as $r) {
            $p = $pp[(int) $r['person_id']] ?? null; if (!$p) { continue; }
            if (epv_ro() && ($p['private'] || !empty($hid[$p['id']]))) { continue; }
            $out[] = ['id' => $p['id'], 'name' => $p['name'], 'n' => (int) $r['n'], 'birth' => $p['birth'], 'death' => $p['death']];
        }
    } catch (Throwable $_) {}
    usort($out, static fn($a, $b) => strcmp(ep_fold($a['name']), ep_fold($b['name'])));
    return ['people' => $out];
}

/** 👤 les visages d'UNE personne, posés à la main (media_tags) sur ses photos de l'app : pour les comparer côte à côte à plusieurs âges
 *  (heritage-enquete-photo-outils.js). Jamais deviné, jamais en ligne ; en consultation ou pour un invité, rien pour une personne vivante
 *  ou confidentielle ; les photos masquées sont laissées de côté. */
function epv_face_ages(PDO $pdo, int $pid): array
{
    $p = ep_persons($pdo, [$pid])[$pid] ?? null;
    if (!$p || (epv_ro() && $p['private'])) { return ['person' => null, 'faces' => []]; }
    if (epv_ro() && !empty(epv_ro_hidden($pdo, [$pid])[$pid])) { return ['person' => null, 'faces' => []]; }
    $out = [];
    try {
        $s = $pdo->prepare("SELECT id, media_id, x, y, w, h FROM media_tags WHERE person_id=? AND COALESCE(tag_type,'person')='person' AND w>0 AND h>0 ORDER BY id LIMIT 300"); $s->execute([$pid]);
        $tags = $s->fetchAll(PDO::FETCH_ASSOC); $brief = epv_media_brief($pdo, array_column($tags, 'media_id'));
        foreach ($tags as $t) {
            $m = $brief[(int) $t['media_id']] ?? null;
            if (!$m || !empty($m['masked']) || strtolower((string) $m['media_type']) !== 'image' || (string) $m['filename'] === '') { continue; }
            $year = preg_match('/\b(1[5-9]\d\d|20\d\d)\b/', (string) ($m['date_text'] ?? ''), $mm) ? (int) $mm[1] : null;
            $out[] = ['tag_id' => (int) $t['id'], 'media_id' => (int) $m['id'], 'title' => (string) $m['title'], 'filename' => (string) $m['filename'], 'date_text' => (string) ($m['date_text'] ?? ''), 'year' => $year,
                'x' => max(0.0, min(1.0, (float) $t['x'] / 100)), 'y' => max(0.0, min(1.0, (float) $t['y'] / 100)), 'w' => max(0.0, min(1.0, (float) $t['w'] / 100)), 'h' => max(0.0, min(1.0, (float) $t['h'] / 100))];
        }
    } catch (Throwable $_) {}
    usort($out, static fn($a, $b) => ($a['year'] ?? 9999) <=> ($b['year'] ?? 9999));
    return ['person' => ['id' => $p['id'], 'name' => $p['name'], 'birth' => $p['birth'], 'death' => $p['death']], 'faces' => $out];
}

/** 🧺 les paniers (s'il y en a) */
function epv_baskets(PDO $pdo): array
{
    try {
        if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='cx_baskets'")->fetchColumn()) { return ['baskets' => []]; }
        $rows = $pdo->query("SELECT b.id, b.name, (SELECT COUNT(*) FROM cx_basket_items i WHERE i.basket_id=b.id AND i.kind='media') AS n FROM cx_baskets b ORDER BY b.updated_at DESC, b.id DESC LIMIT 300")->fetchAll(PDO::FETCH_ASSOC);
        return ['baskets' => array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'n' => (int) $r['n']], $rows)];
    } catch (Throwable $_) { return ['baskets' => []]; }
}

/**
 * 🔎 « Déjà dans l'app ? » : les médias où chercher (portée et filtres), calculés ici.
 *  scope : all (photos, documents, arrêts sur image) · person (ses photos : étiquetées ou reliées) · inquiry (une enquête photo ou vidéo) · basket (un panier 🧺)
 *  filtres : tag_person (étiquettes posées seulement), y1 / y2 (année du média, lue dans sa date), place_id + km (coordonnées des lieux de l'app)
 * → {ids, meta: {id: {year, km}}, masked: n} ; les médias masqués (consultation / invité) ne sont jamais rendus.
 */
function epv_scope(PDO $pdo, array $g): array
{
    $scope = (string) ($g['scope'] ?? 'all');
    $ids = null;
    if ($scope === 'person') {
        $pid = safe_int($g['person_id'] ?? 0); $ids = [];
        try { $s = $pdo->prepare("SELECT DISTINCT media_id FROM media_tags WHERE person_id=? AND COALESCE(tag_type,'person')='person'"); $s->execute([$pid]); $ids = array_merge($ids, $s->fetchAll(PDO::FETCH_COLUMN)); } catch (Throwable $_) {}
        try { $s = $pdo->prepare("SELECT DISTINCT media_id FROM media_links WHERE entity_type='person' AND entity_id=?"); $s->execute([$pid]); $ids = array_merge($ids, $s->fetchAll(PDO::FETCH_COLUMN)); } catch (Throwable $_) {}
    } elseif ($scope === 'inquiry') {
        $iid = safe_int($g['inquiry_id'] ?? 0); $ids = [];
        $s = $pdo->prepare('SELECT media_id FROM photo_inquiry_images WHERE inquiry_id=?'); $s->execute([$iid]); $ids = $s->fetchAll(PDO::FETCH_COLUMN);
        $s = $pdo->prepare('SELECT media_id, base_media_id, data_json FROM photo_inquiry_zooms WHERE inquiry_id=?'); $s->execute([$iid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $z) { $ids[] = $z['media_id']; $ids[] = $z['base_media_id']; $d = ep_dec($z['data_json']); if (!empty($d['frame_media_id'])) { $ids[] = $d['frame_media_id']; } }
    } elseif ($scope === 'basket') {
        $bid = safe_int($g['basket_id'] ?? 0); $ids = [];
        try { $s = $pdo->prepare("SELECT ref_id FROM cx_basket_items WHERE basket_id=? AND kind='media'"); $s->execute([$bid]); $ids = $s->fetchAll(PDO::FETCH_COLUMN); } catch (Throwable $_) {}
    }
    $hasPlace = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('media') WHERE name='place_id'")->fetchColumn();
    $sql = 'SELECT m.id, m.date_text, m.media_type, m.filename' . ($hasPlace ? ', p.latitude, p.longitude' : ', NULL AS latitude, NULL AS longitude') . ' FROM media m' . ($hasPlace ? ' LEFT JOIN places p ON p.id=m.place_id' : '')
        . " WHERE trim(COALESCE(m.filename,''))<>'' AND lower(m.media_type) NOT IN ('audio','video')";
    if ($ids !== null) {
        $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
        if (!$ids) { return ['ids' => [], 'meta' => new stdClass(), 'masked' => 0]; }
        $sql .= ' AND m.id IN (' . implode(',', $ids) . ')';
    }
    $rows = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    // 👤 une personne : seulement les étiquettes déjà posées (media_tags)
    $tagP = safe_int($g['tag_person'] ?? 0);
    if ($tagP) {
        $tagged = [];
        try { $s = $pdo->prepare("SELECT DISTINCT media_id FROM media_tags WHERE person_id=? AND COALESCE(tag_type,'person')='person'"); $s->execute([$tagP]); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $m) { $tagged[(int) $m] = 1; } } catch (Throwable $_) {}
        $rows = array_values(array_filter($rows, static fn($r) => isset($tagged[(int) $r['id']])));
    }
    $y1 = ep_year($g['y1'] ?? null); $y2 = ep_year($g['y2'] ?? null);
    $center = null; $km = epv_num($g['km'] ?? 0, 0, 2000);
    $plid = safe_int($g['place_id'] ?? 0);
    if ($plid) { $s = $pdo->prepare('SELECT latitude, longitude FROM places WHERE id=?'); $s->execute([$plid]); $c = $s->fetch(PDO::FETCH_ASSOC); if ($c && $c['latitude'] !== null && $c['longitude'] !== null) { $center = ['lat' => (float) $c['latitude'], 'lon' => (float) $c['longitude']]; } }
    $out = []; $meta = [];
    foreach ($rows as $r) {
        $year = null; if (preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', (string) $r['date_text'], $m)) { $year = (int) $m[1]; }
        if (($y1 || $y2) && ($year === null || ($y1 && $year < $y1) || ($y2 && $year > $y2))) { continue; }
        $d = null;
        if ($plid) {
            if (!$center || $r['latitude'] === null || $r['longitude'] === null) { continue; }
            $d = epv_km($center['lat'], $center['lon'], (float) $r['latitude'], (float) $r['longitude']);
            if ($d > max(0.5, $km)) { continue; }
        }
        $out[] = (int) $r['id']; $meta[(int) $r['id']] = ['year' => $year, 'km' => $d !== null ? round($d, 1) : null];
    }
    $hidden = epv_mask($pdo, $out);
    $kept = array_values(array_filter($out, static fn($i) => !isset($hidden[$i])));
    $meta = array_intersect_key($meta, array_flip($kept));
    return ['ids' => $kept, 'meta' => $meta ?: new stdClass(), 'masked' => count($out) - count($kept)];
}
function epv_km(float $a1, float $o1, float $a2, float $o2): float
{
    $r = M_PI / 180; $dp = ($a2 - $a1) * $r; $dl = ($o2 - $o1) * $r;
    $x = sin($dp / 2) ** 2 + cos($a1 * $r) * cos($a2 * $r) * sin($dl / 2) ** 2;
    return 6371 * 2 * atan2(sqrt($x), sqrt(1 - $x));
}

/** 🔎 ce qu'on a déjà dit d'une image : « c'est la même » (reliées) et « pas la même » (gardé) */
function epv_same_list(PDO $pdo, array $g): array
{
    $mid = safe_int($g['media_id'] ?? 0); $sha = preg_match('/^[0-9a-f]{40}$/', (string) ($g['sha1'] ?? '')) ? (string) $g['sha1'] : '';
    if (!$mid && $sha === '') { return ['links' => []]; }
    $s = $mid ? $pdo->prepare('SELECT * FROM media_same_links WHERE media_a=? OR media_b=? ORDER BY id') : $pdo->prepare("SELECT * FROM media_same_links WHERE media_a=0 AND query_sha1=? ORDER BY id");
    $s->execute($mid ? [$mid, $mid] : [$sha]);
    return ['links' => array_map(static fn($r) => ['id' => (int) $r['id'], 'other' => (int) ((int) $r['media_a'] === $mid ? $r['media_b'] : $r['media_a']), 'verdict' => (string) $r['verdict'], 'score' => (int) $r['score'], 'how' => (string) $r['how']], $s->fetchAll(PDO::FETCH_ASSOC))];
}

/* ═════════ écriture ═════════ */

function epv_zoom_row(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM photo_inquiry_zooms WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new RuntimeException(i18n_t('Zoom introuvable.')); }
    return $r;
}
function epv_zoom_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    if ($id) { $old = epv_zoom_row($pdo, $id); $iid = (int) $old['inquiry_id']; }
    else { $iid = safe_int($d['inquiry_id'] ?? 0); ep_inquiry_row($pdo, $iid); $old = null; }
    $f = [];
    if (!$id || array_key_exists('kind', $d)) { $k = (string) ($d['kind'] ?? 'frame'); $f['kind'] = in_array($k, EPV_ZOOM_KINDS, true) ? $k : 'frame'; }
    foreach (['base_media_id', 'media_id'] as $k) { if (array_key_exists($k, $d)) { $v = safe_int($d[$k]); if ($v) { ep_media_row($pdo, $v); } $f[$k] = $v; } }
    foreach (['x', 'y', 'w', 'h'] as $k) { if (array_key_exists($k, $d)) { $f[$k] = round(epv_num($d[$k], 0, 1), 6); } }
    foreach (['label' => 160, 'note' => 4000] as $k => $max) { if (array_key_exists($k, $d)) { $f[$k] = ep_text($d[$k], $max, $k === 'note'); } }
    if (array_key_exists('color', $d)) { $f['color'] = epv_color($d['color']); }
    foreach (['t_from', 't_to'] as $k) { if (array_key_exists($k, $d)) { $f[$k] = epv_time($d[$k]); } }
    if (array_key_exists('data', $d)) { $f['data_json'] = ep_json(is_array($d['data']) ? $d['data'] : [], 40000); }
    if (isset($f['x'], $f['w'])) { $f['w'] = min($f['w'], 1 - $f['x']); }
    if (isset($f['y'], $f['h'])) { $f['h'] = min($f['h'], 1 - $f['y']); }
    if ($id) {
        if ($f) { $pdo->prepare('UPDATE photo_inquiry_zooms SET ' . implode(',', array_map(static fn($k) => "$k=?", array_keys($f))) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...array_values($f), $id]); }
    } else {
        $f['num'] = (int) $pdo->query('SELECT COALESCE(MAX(num),0)+1 FROM photo_inquiry_zooms WHERE inquiry_id=' . $iid)->fetchColumn();
        $f['inquiry_id'] = $iid;
        $pdo->prepare('INSERT INTO photo_inquiry_zooms(' . implode(',', array_keys($f)) . ') VALUES(' . implode(',', array_fill(0, count($f), '?')) . ')')->execute(array_values($f));
        $id = (int) $pdo->lastInsertId();
        ep_journal_add($pdo, $iid, i18n_t('Zoom ajouté'), (string) ($f['label'] ?? ''));
    }
    ep_touch($pdo, $iid);
    return ['zoom' => epv_zoom_out(epv_zoom_row($pdo, $id)), 'before' => $old ? epv_zoom_out($old) : null];
}
function epv_frag_row(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM photo_inquiry_fragments WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new RuntimeException(i18n_t('Fragment introuvable.')); }
    return $r;
}
function epv_poly(mixed $v): string
{
    $pts = [];
    foreach (is_array($v) ? array_slice($v, 0, 200) : [] as $p) { if (is_array($p) && count($p) >= 2 && is_numeric($p[0]) && is_numeric($p[1])) { $pts[] = [round(epv_num($p[0], 0, 1), 5), round(epv_num($p[1], 0, 1), 5)]; } }
    return json_encode($pts);
}
function epv_frag_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    if ($id) { $old = epv_frag_row($pdo, $id); $iid = (int) $old['inquiry_id']; }
    else { $iid = safe_int($d['inquiry_id'] ?? 0); ep_inquiry_row($pdo, $iid); $old = null; }
    $f = [];
    if (array_key_exists('base_media_id', $d)) { $v = safe_int($d['base_media_id']); if ($v) { ep_media_row($pdo, $v); } $f['base_media_id'] = $v; }
    if (array_key_exists('zoom_id', $d)) { $f['zoom_id'] = safe_int($d['zoom_id']); }
    if (array_key_exists('poly', $d)) { $f['poly_json'] = epv_poly($d['poly']); }
    foreach (['label' => 160, 'text' => 6000] as $k => $max) { if (array_key_exists($k, $d)) { $f[$k] = ep_text($d[$k], $max, $k === 'text'); } }
    if (array_key_exists('text_source', $d)) { $f['text_source'] = in_array($d['text_source'], ['', 'hand', 'ocr'], true) ? $d['text_source'] : 'hand'; }
    if (array_key_exists('colors', $d)) { $cols = []; foreach (is_array($d['colors']) ? array_slice($d['colors'], 0, 8) : [] as $c) { if (is_array($c) && epv_color($c['hex'] ?? '')) { $cols[] = ['hex' => epv_color($c['hex']), 'share' => round(epv_num($c['share'] ?? 0, 0, 1), 3), 'name' => ep_text($c['name'] ?? '', 40)]; } } $f['colors_json'] = json_encode($cols, JSON_UNESCAPED_UNICODE); }
    if (array_key_exists('print_type', $d)) { $f['print_type'] = in_array($d['print_type'], EPV_PRINT_TYPES, true) ? $d['print_type'] : ''; }
    if (array_key_exists('words', $d)) { $f['words_json'] = ep_json(array_slice(is_array($d['words']) ? $d['words'] : [], 0, 40), 20000); }
    foreach (['table_x', 'table_y'] as $k) { if (array_key_exists($k, $d)) { $f[$k] = $d[$k] === null ? null : round(epv_num($d[$k], -5, 5), 5); } }
    if (array_key_exists('table_rot', $d)) { $f['table_rot'] = fmod(epv_num($d['table_rot'], -3600, 3600), 360); }
    if (array_key_exists('data', $d)) { $f['data_json'] = ep_json(is_array($d['data']) ? $d['data'] : [], 20000); }
    if ($id) {
        if ($f) { $pdo->prepare('UPDATE photo_inquiry_fragments SET ' . implode(',', array_map(static fn($k) => "$k=?", array_keys($f))) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...array_values($f), $id]); }
    } else {
        $f['num'] = (int) $pdo->query('SELECT COALESCE(MAX(num),0)+1 FROM photo_inquiry_fragments WHERE inquiry_id=' . $iid)->fetchColumn();
        $f['inquiry_id'] = $iid;
        $pdo->prepare('INSERT INTO photo_inquiry_fragments(' . implode(',', array_keys($f)) . ') VALUES(' . implode(',', array_fill(0, count($f), '?')) . ')')->execute(array_values($f));
        $id = (int) $pdo->lastInsertId();
        ep_journal_add($pdo, $iid, i18n_t('Fragment découpé'), 'F' . $f['num']);
    }
    ep_touch($pdo, $iid);
    return ['fragment' => epv_frag_out(epv_frag_row($pdo, $id)), 'before' => $old ? epv_frag_out($old) : null];
}
/** 🗑 un zoom ou un fragment : la ligne entière revient avec « ↶ Annuler » (zv_restore) */
function epv_delete(PDO $pdo, string $table, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $row = $table === 'photo_inquiry_zooms' ? epv_zoom_row($pdo, $id) : epv_frag_row($pdo, $id);
    $pdo->prepare("DELETE FROM $table WHERE id=?")->execute([$id]);
    ep_touch($pdo, (int) $row['inquiry_id']);
    return ['ok' => true, 'row' => $row];
}
function epv_restore(PDO $pdo, string $table, array $d): array
{
    $row = is_array($d['row'] ?? null) ? $d['row'] : [];
    $cols = array_column($pdo->query("PRAGMA table_info($table)")->fetchAll(PDO::FETCH_ASSOC), 'name');
    $row = array_intersect_key($row, array_flip($cols));
    $id = safe_int($row['id'] ?? 0); $iid = safe_int($row['inquiry_id'] ?? 0);
    if (!$id || !$iid) { throw new LcndaBadInput(i18n_t('Rien à remettre.')); }
    ep_inquiry_row($pdo, $iid);
    $row = array_map(static fn($v) => is_scalar($v) || $v === null ? $v : json_encode($v), $row);
    $pdo->prepare("INSERT OR REPLACE INTO $table(" . implode(',', array_keys($row)) . ') VALUES(' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
    return ['ok' => true, 'id' => $id];
}

/** la sorte d'enquête : 📷 photo · 📰 fragments de journal · 🎞 vidéo */
function epv_set_kind(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $q = ep_inquiry_row($pdo, $id);
    $k = (string) ($d['kind'] ?? 'photo'); if (!in_array($k, EPV_INQ_KINDS, true)) { $k = 'photo'; }
    $pdo->prepare('UPDATE photo_inquiries SET kind=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$k, $id]);
    return ['ok' => true, 'kind' => $k, 'before' => (string) ($q['kind'] ?? 'photo')];
}

/** un fichier écrit dans le dossier des médias → une ligne de média (l'image n'est jamais touchée ensuite) */
function epv_media_insert(PDO $pdo, string $bytes, string $ext, string $type, string $title, string $description = '', string $date = '', string $from = ''): array
{
    $stored = bin2hex(random_bytes(16)) . '.' . $ext;
    require_once __DIR__ . '/fichier_recu.php';
    if ($from !== '' ? !received_file_keep($from, MEDIA_DIR . '/' . $stored) : @file_put_contents(MEDIA_DIR . '/' . $stored, $bytes) === false) { @unlink(MEDIA_DIR . '/' . $stored); throw new RuntimeException(i18n_t('Impossible d’écrire le fichier dans les médias.')); }
    $pdo->prepare('INSERT INTO media(title, media_type, filename, thumbnail, description, date_text) VALUES(?,?,?,?,?,?)')
        ->execute([mb_substr($title, 0, 300), $type, $stored, $type === 'image' ? $stored : '', mb_substr($description, 0, 2000), mb_substr($date, 0, 80)]);
    $mid = (int) $pdo->lastInsertId();
    if (function_exists('log_change')) { log_change($pdo, 'media', $mid, 'create', $title); }
    return ['id' => $mid, 'title' => $title, 'media_type' => $type, 'filename' => $stored, 'thumbnail' => $type === 'image' ? $stored : ''];
}

/** ⏸ « Arrêt sur image → photo » : l'image (PNG / JPEG / WebP fait par la page) va dans les Documents */
function epv_frame_save(PDO $pdo, array $d): array
{
    $url = (string) ($d['data'] ?? '');
    if (strlen($url) > EPV_MAX_DATAURL || !preg_match('#^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$#', $url, $m)) { throw new LcndaBadInput(i18n_t('Image incorrecte.')); }
    $bytes = base64_decode($m[2], true);
    if ($bytes === false || strlen($bytes) < 60) { throw new LcndaBadInput(i18n_t('Image incorrecte.')); }
    $info = @getimagesizefromstring($bytes);
    if (!$info || !in_array($info['mime'] ?? '', ['image/png', 'image/jpeg', 'image/webp'], true)) { throw new LcndaBadInput(i18n_t('Image incorrecte.')); }
    $video = safe_int($d['video_media_id'] ?? 0); $vt = '';
    if ($video) { $v = ep_media_row($pdo, $video); $vt = (string) $v['title']; }
    $t = epv_time($d['t'] ?? 0) ?? 0.0;
    $mmss = sprintf('%d:%02d', (int) floor($t / 60), (int) floor(fmod($t, 60)));
    $title = ep_text($d['title'] ?? '', 200) ?: i18n_t('Arrêt sur image — {video} à {t}', ['video' => $vt ?: i18n_t('vidéo'), 't' => $mmss]);
    $ext = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'][$info['mime']];
    $date = '';
    if ($video) { $s = $pdo->prepare('SELECT date_text FROM media WHERE id=?'); $s->execute([$video]); $date = (string) $s->fetchColumn(); }
    $media = epv_media_insert($pdo, $bytes, $ext, 'image', $title, i18n_t('Image tirée de la vidéo « {video} » à {t}.', ['video' => $vt ?: '?', 't' => $mmss]), $date);
    $zid = safe_int($d['zoom_id'] ?? 0);
    if ($zid) { $z = epv_zoom_row($pdo, $zid); $data = ep_dec($z['data_json']); $data['frame_media_id'] = $media['id']; $pdo->prepare('UPDATE photo_inquiry_zooms SET data_json=?, media_id=CASE WHEN media_id=0 THEN ? ELSE media_id END WHERE id=?')->execute([ep_json($data, 40000), $media['id'], $zid]); }
    $iid = safe_int($d['inquiry_id'] ?? 0);
    if ($iid) { ep_inquiry_row($pdo, $iid); ep_journal_add($pdo, $iid, i18n_t('Arrêt sur image'), $title); }
    return ['media' => $media];
}
/** 🗑 l'arrêt sur image retiré (↶ Annuler juste après) : le média et son fichier, seulement s'il n'est relié à rien d'autre */
function epv_frame_undo(PDO $pdo, array $d): array
{
    $mid = safe_int($d['media_id'] ?? 0); $m = ep_media_row($pdo, $mid);
    $used = (int) $pdo->query('SELECT (SELECT COUNT(*) FROM media_links WHERE media_id=' . $mid . ') + (SELECT COUNT(*) FROM photo_inquiry_images WHERE media_id=' . $mid . ')')->fetchColumn();
    if ($used) { throw new LcndaBadInput(i18n_t('Cette image est déjà utilisée ailleurs : elle reste dans les Documents.')); }
    $pdo->prepare('UPDATE photo_inquiry_zooms SET media_id=0 WHERE media_id=?')->execute([$mid]);
    $pdo->prepare('DELETE FROM media WHERE id=?')->execute([$mid]);
    $f = (string) $m['filename']; if ($f !== '' && !str_contains($f, '/') && !str_contains($f, '..') && is_file(MEDIA_DIR . '/' . $f)) { @unlink(MEDIA_DIR . '/' . $f); }
    return ['ok' => true];
}

/** 📥 importer une vidéo ou une photo (multipart : file) pour une enquête — elle entre dans les médias */
function epv_upload(PDO $pdo, array $d): array
{
    $file = $_FILES['file'] ?? null;
    if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file((string) $file['tmp_name'])) { throw new LcndaBadInput(i18n_t('Aucun fichier reçu.')); }
    $mime = (string) (new finfo(FILEINFO_MIME_TYPE))->file((string) $file['tmp_name']);
    $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif', 'video/mp4' => 'mp4', 'video/quicktime' => 'mov', 'video/webm' => 'webm', 'audio/webm' => 'webm', 'video/ogg' => 'ogv'];
    if (!isset($allowed[$mime])) { throw new LcndaBadInput(i18n_t('Format non accepté : {name}', ['name' => (string) $file['name']])); }
    $type = str_starts_with($mime, 'image/') ? 'image' : 'video';
    $limit = function_exists('media_limits') ? (int) media_limits($pdo)[$type === 'video' ? 'av_mb' : 'image_mb'] : 250;
    if ((int) $file['size'] > $limit * 1024 * 1024) { throw new LcndaBadInput(i18n_t('{name} dépasse {n} Mo.', ['name' => (string) $file['name'], 'n' => $limit])); }
    $title = ep_text($d['title'] ?? '', 200) ?: pathinfo((string) $file['name'], PATHINFO_FILENAME);
    return ['media' => epv_media_insert($pdo, '', $allowed[$mime], $type, $title, '', '', (string) $file['tmp_name'])]; // rangé tel quel : un film ne tient pas dans la mémoire de PHP
}

/** 🔎 « c'est la même → relier les deux » / « pas la même » (gardé, la recherche ne la propose plus) */
function epv_same_save(PDO $pdo, array $d): array
{
    $a = safe_int($d['media_a'] ?? 0); $b = safe_int($d['media_b'] ?? 0);
    $sha = preg_match('/^[0-9a-f]{40}$/', (string) ($d['query_sha1'] ?? '')) ? (string) $d['query_sha1'] : '';
    if (!$b || (!$a && $sha === '') || $a === $b) { throw new LcndaBadInput(i18n_t('Deux images différentes sont nécessaires.')); }
    ep_media_row($pdo, $b); if ($a) { ep_media_row($pdo, $a); }
    $v = ($d['verdict'] ?? '') === 'not' ? 'not' : 'same';
    if ($v === 'same' && !$a) { throw new LcndaBadInput(i18n_t('L’image de l’ordinateur n’est pas dans l’app : ajoute-la d’abord aux Documents pour la relier.')); }
    if ($a > $b) { [$a, $b] = [$b, $a]; }
    $pdo->prepare('DELETE FROM media_same_links WHERE media_a=? AND media_b=? AND query_sha1=?')->execute([$a, $b, $a ? '' : $sha]);
    $pdo->prepare('INSERT INTO media_same_links(media_a, media_b, query_sha1, verdict, score, how) VALUES(?,?,?,?,?,?)')
        ->execute([$a, $b, $a ? '' : $sha, $v, max(0, min(100, safe_int($d['score'] ?? 0))), ep_text($d['how'] ?? '', 40)]);
    $id = (int) $pdo->lastInsertId();
    if ($v === 'same' && function_exists('log_change')) { log_change($pdo, 'media', $a, 'update', 'Même image que le média ' . $b); }
    return ['ok' => true, 'id' => $id];
}

function epv_dispatch_get(PDO $pdo, string $op): array
{
    return match ($op) {
        'zv_get' => epv_get($pdo, safe_int($_GET['id'] ?? 0)),
        'zv_videos' => epv_videos($pdo),
        'zv_tag_people' => epv_tag_people($pdo),
        'zv_face_ages' => epv_face_ages($pdo, safe_int($_GET['person_id'] ?? 0)), // 👤 un visage à plusieurs âges
        'zv_baskets' => epv_baskets($pdo),
        'zv_scope' => epv_scope($pdo, $_GET),
        'zv_same' => epv_same_list($pdo, $_GET),
        'zv_media' => ['media' => epv_media_brief($pdo, [safe_int($_GET['media_id'] ?? 0)])[safe_int($_GET['media_id'] ?? 0)] ?? null],
        default => throw new LcndaBadInput('Opération inconnue.'),
    };
}
function epv_dispatch_write(PDO $pdo, string $op, array $d): array
{
    if (epv_ro()) { throw new LcndaBadInput(i18n_t('Mode consultation : rien ne peut être modifié.')); }
    return match ($op) {
        'zv_zoom_save' => epv_zoom_save($pdo, $d),
        'zv_zoom_delete' => epv_delete($pdo, 'photo_inquiry_zooms', $d),
        'zv_zoom_restore' => epv_restore($pdo, 'photo_inquiry_zooms', $d),
        'zv_frag_save' => epv_frag_save($pdo, $d),
        'zv_frag_delete' => epv_delete($pdo, 'photo_inquiry_fragments', $d),
        'zv_frag_restore' => epv_restore($pdo, 'photo_inquiry_fragments', $d),
        'zv_kind' => epv_set_kind($pdo, $d),
        'zv_frame' => epv_frame_save($pdo, $d),
        'zv_frame_undo' => epv_frame_undo($pdo, $d),
        'zv_upload' => epv_upload($pdo, $d),
        'zv_same' => epv_same_save($pdo, $d),
        'zv_same_delete' => (static function () use ($pdo, $d) { $pdo->prepare('DELETE FROM media_same_links WHERE id=?')->execute([safe_int($d['id'] ?? 0)]); return ['ok' => true]; })(),
        default => throw new LcndaBadInput('Opération inconnue.'),
    };
}
