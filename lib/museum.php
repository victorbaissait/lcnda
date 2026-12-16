<?php
declare(strict_types=1);

/**
 * 🏛️ Musée de famille (structure n°16) : on y entre par la Pièce d'archives (porte « Musée »).
 *  - des salles (nom, texte d'accueil, enregistrement audio, taille, couleur des murs, sol) ;
 *  - dans chaque salle : photos et documents de la base, objets de famille (en vitrine), œuvres (cadre large,
 *    chevalet), textes aux murs, décor et sièges ; chaque œuvre a son cartel, sa description et son audio ;
 *  - un livre d'or, un catalogue imprimable, une visite autoguidée (enregistrements ou voix de synthèse) ;
 *  - partage : un site web autonome (index.html à ouvrir d'un double-clic) ou un fichier .lcnda-musee
 *    qu'un autre utilisateur de LCNDA importe (« musées reçus »).
 * Les fichiers propres au musée (audios, images ajoutées depuis l'ordinateur, musées reçus) sont dans media/musee/<id>/.
 *
 * 🏛 Musée, 20 nouveautés (maquette docs/design/musee-plus-20.html) — tout dans settings_json, aucune table de plus :
 *  🎬 vidéo au mur (kind video, t0/t1), 🎵 musique du musée et de chaque salle (settings.music), 💡 spot (item.settings.spot),
 *  ✨ remplir une salle (museum_fill / museum_unfill), 🗓 exposition temporaire (room.settings.expo), 🌳 arbre au mur (kind tree),
 *  📅 couloir du temps (room.settings.corridor), 🗺 carte des origines (kind map : image dessinée hors ligne + points),
 *  🕯 coin hommage (décor « hommage », souvenirs), 🪜 étages et escalier (room.settings.level, kind stairs), 🌿 jardin
 *  (room.settings.garden + tree_person), 🏛 décor d'époque (room.settings.decor), 🧒 chasse aux objets (settings.hunt),
 *  📈 diagramme au mur (kind diagram : image figée, sans les vivants). Vivants et fiches confidentielles : jamais dans le site
 *  exporté ni pour un invité (museum_hidden()).
 */

const MUSEUM_KINDS = ['photo', 'document', 'artwork', 'object', 'text', 'decor', 'seat', 'video', 'tree', 'map', 'diagram', 'stairs'];
const MUSEUM_DECORS = ['none', '1900', 'artdeco', '50s', '70s'];
const MUSEUM_WALLS = ['back', 'left', 'right', 'front', 'center'];
const MUSEUM_MODELS = ['bench', 'chair', 'sofa', 'plant', 'column', 'pedestal', 'rope', 'rug', 'lamp', 'vase', 'piano', 'table', 'screen', 'vitrine', 'hommage'];
const MUSEUM_VIDEO = ['video/mp4' => 'mp4', 'video/webm' => 'webm', 'video/ogg' => 'ogv', 'video/quicktime' => 'mov'];
const MUSEUM_AUDIO = ['audio/mpeg' => 'mp3', 'audio/mp4' => 'm4a', 'audio/x-m4a' => 'm4a', 'audio/wav' => 'wav', 'audio/x-wav' => 'wav', 'audio/ogg' => 'ogg', 'audio/webm' => 'webm', 'video/webm' => 'webm'];
const MUSEUM_IMAGES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];

function museum_dir(int $id): string
{
    $dir = MEDIA_DIR . '/musee/' . $id;
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) { throw new RuntimeException('Impossible de créer le dossier du musée.'); }
    return $dir;
}

/** Adresse web d'un fichier de media/ (chaque morceau du chemin est encodé). */
function museum_url(string $relative): string
{
    return $relative === '' ? '' : 'media/' . implode('/', array_map('rawurlencode', explode('/', $relative)));
}

/** Le musée de l'utilisateur : créé avec une première salle la première fois qu'on y entre. */
function museum_own_id(PDO $pdo): int
{
    $id = (int) $pdo->query('SELECT id FROM museums WHERE imported=0 ORDER BY id LIMIT 1')->fetchColumn();
    if ($id) { return $id; }
    $pdo->prepare('INSERT INTO museums(title, subtitle, intro, settings_json) VALUES(?,?,?,?)')->execute(['Musée de la famille', '', 'Bienvenue dans le musée de notre famille.', json_encode(['guestbook' => true])]);
    $id = (int) $pdo->lastInsertId();
    $pdo->prepare('INSERT INTO museum_rooms(museum_id, position, name, intro, settings_json) VALUES(?,?,?,?,?)')->execute([$id, 1, 'Les visages de la famille', 'Les portraits de ceux qui nous ont précédés.', json_encode(['size' => 'medium', 'wall' => '#ffffff', 'floor' => 'light'])]);
    return $id;
}

function museums_list(PDO $pdo): array
{
    museum_own_id($pdo);
    return $pdo->query('SELECT m.id, m.title, m.subtitle, m.author, m.imported, m.created_at, (SELECT count(*) FROM museum_rooms r WHERE r.museum_id=m.id) AS rooms,
        (SELECT count(*) FROM museum_items i JOIN museum_rooms r ON r.id=i.room_id WHERE r.museum_id=m.id) AS items FROM museums m ORDER BY m.imported, m.id')->fetchAll();
}

function museum_settings(string $json): array
{
    $s = json_decode($json, true);
    return is_array($s) ? $s : [];
}

/** 🔒 En consultation (borne, invité du réseau) : les vivants et les fiches confidentielles sont masqués */
function museum_kiosk(): bool
{
    return function_exists('kiosk_state') && !empty(kiosk_state()['on']);
}

/** Les personnes à ne jamais montrer hors de l'app : vivants déclarés ou probables, fiches confidentielles [id => true] */
function museum_hidden(PDO $pdo): array
{
    static $memo = [];
    $key = spl_object_id($pdo);
    if (isset($memo[$key])) { return $memo[$key]; }
    $out = [];
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    foreach ($pdo->query("SELECT id FROM persons WHERE COALESCE(living_status,'')='living'" . ($hasPriv ? ' OR COALESCE(is_private,0)=1' : '')) as $r) { $out[(int) $r['id']] = true; }
    try {
        if (!function_exists('tresor_share_hidden_all')) { require_once __DIR__ . '/tresors.php'; }
        if (!function_exists('export_death_cutoff_year')) { function export_death_cutoff_year(): ?int { return null; } } // hors d'api.php (ligne de commande) : sans délai après décès, comme fc_hidden()
        foreach (tresor_share_hidden_all($pdo) as $h => $_) { $out[(int) $h] = true; } // la règle de l'export « Pour partager » (vivants probables : moins de 100 ans…)
    } catch (Throwable $e) { foreach ($pdo->query('SELECT id FROM persons') as $r) { $out[(int) $r['id']] = true; } } // dans le doute, personne
    return $memo[$key] = $out;
}

/** Les fiches confidentielles seules [id => true] (« toujours exclues » quand l'app remplit une salle) */
function museum_private(PDO $pdo): array
{
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    if (!$hasPriv) { return []; }
    $out = [];
    foreach ($pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1') as $r) { $out[(int) $r['id']] = true; }
    return $out;
}

/** Une année lue dans un texte (« vers 1925 », « 12 mai 1907 ») */
function museum_year(string ...$texts): ?int
{
    foreach ($texts as $t) { if (preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', $t, $m)) { return (int) $m[1]; } }
    return null;
}

/** Nom et années (« 1885–1962 ») de quelques personnes [id => ['name', 'years', 'living']] */
function museum_people(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) { return []; }
    $out = [];
    foreach (array_chunk($ids, 400) as $chunk) {
        $in = implode(',', $chunk);
        foreach ($pdo->query("SELECT id, first_name, last_name, living_status FROM persons WHERE id IN ($in)") as $p) {
            $out[(int) $p['id']] = ['name' => trim(((string) $p['first_name']) . ' ' . ((string) $p['last_name'])), 'years' => '', 'by' => null, 'dy' => null, 'living' => $p['living_status'] === 'living'];
        }
        foreach ($pdo->query("SELECT e.person_id, t.gedcom_tag, MIN(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ($in) AND t.gedcom_tag IN ('BIRT','DEAT') AND e.year IS NOT NULL GROUP BY e.person_id, t.gedcom_tag") as $e) {
            $id = (int) $e['person_id']; if (!isset($out[$id])) { continue; }
            $out[$id][$e['gedcom_tag'] === 'BIRT' ? 'by' : 'dy'] = (int) $e['y'];
        }
    }
    foreach ($out as &$p) { $p['years'] = $p['by'] || $p['dy'] ? (($p['by'] ?: '?') . '–' . ($p['dy'] ?: ($p['living'] ? '' : '?'))) : ''; }
    return $out;
}

/** Les parents [enfant => [père, mère]] et les enfants [parent => [enfants]] de toute la base (lus une fois) */
function museum_family_graph(PDO $pdo): array
{
    static $memo = [];
    $key = spl_object_id($pdo);
    if (isset($memo[$key])) { return $memo[$key]; }
    $parents = []; $children = [];
    foreach ($pdo->query('SELECT f.partner1_id AS a, f.partner2_id AS b, c.child_id AS c, COALESCE(pa.gender, \'\') AS ga FROM family_children c JOIN families f ON f.id=c.family_id LEFT JOIN persons pa ON pa.id=f.partner1_id ORDER BY c.family_id, c.position') as $r) {
        $c = (int) $r['c']; $a = (int) $r['a']; $b = (int) $r['b'];
        if (!isset($parents[$c])) { $parents[$c] = $r['ga'] === 'female' ? [$b, $a] : [$a, $b]; } // le père d'abord (Sosa pair)
        foreach ([$a, $b] as $p) { if ($p) { $children[$p][] = $c; } }
    }
    foreach ($children as &$list) { $list = array_values(array_unique($list)); }
    return $memo[$key] = ['parents' => $parents, 'children' => $children];
}

/** Les ancêtres (numéros Sosa) ou les descendants d'une personne, sur $gens générations (elle comprise) [pid…] */
function museum_relatives(PDO $pdo, int $pid, string $dir, int $gens): array
{
    $g = museum_family_graph($pdo);
    $out = [$pid]; $front = [$pid];
    for ($k = 1; $k < $gens && $front; $k++) {
        $next = [];
        foreach ($front as $p) { foreach ($dir === 'desc' ? ($g['children'][$p] ?? []) : ($g['parents'][$p] ?? []) as $q) { if ($q && !in_array($q, $out, true)) { $out[] = $q; $next[] = $q; } } }
        $front = $next;
        if (count($out) > 2000) { break; }
    }
    return $out;
}

/**
 * 🌳 L'arbre d'une personne pour un mur ou le jardin : [{k, p, gen, pid, name, years, hidden}] ; ancêtres : k = numéro Sosa
 * (p = k/2) ; descendants : k dans l'ordre, p = le parent. Une personne masquée ($mask) devient une case vide « personne vivante ».
 */
function museum_tree(PDO $pdo, int $pid, string $dir, int $gens, array $mask = []): array
{
    if ($pid <= 0) { return []; }
    $gens = max(2, min(5, $gens));
    $g = museum_family_graph($pdo);
    $nodes = [];
    if ($dir === 'desc') {
        $nodes[] = ['k' => 1, 'p' => 0, 'gen' => 0, 'pid' => $pid]; $front = [[1, $pid]]; $k = 1;
        for ($gen = 1; $gen < $gens && $front; $gen++) {
            $next = [];
            foreach ($front as [$pk, $p]) { foreach ($g['children'][$p] ?? [] as $c) { if (++$k > 90) { break 3; } $nodes[] = ['k' => $k, 'p' => $pk, 'gen' => $gen, 'pid' => $c]; $next[] = [$k, $c]; } }
            $front = $next;
        }
    } else {
        $front = [1 => $pid]; $nodes[] = ['k' => 1, 'p' => 0, 'gen' => 0, 'pid' => $pid];
        for ($gen = 1; $gen < $gens; $gen++) {
            $next = [];
            foreach ($front as $k => $p) { [$f, $m] = $g['parents'][$p] ?? [0, 0]; if ($f) { $next[2 * $k] = $f; } if ($m) { $next[2 * $k + 1] = $m; } }
            foreach ($next as $k => $p) { $nodes[] = ['k' => $k, 'p' => intdiv($k, 2), 'gen' => $gen, 'pid' => $p]; }
            $front = $next;
        }
    }
    $people = museum_people($pdo, array_column($nodes, 'pid'));
    return array_map(static function ($n) use ($people, $mask) {
        $p = $people[$n['pid']] ?? ['name' => '', 'years' => ''];
        if (isset($mask[$n['pid']])) { return ['k' => $n['k'], 'p' => $n['p'], 'gen' => $n['gen'], 'pid' => null, 'name' => '', 'years' => '', 'hidden' => 1]; }
        return ['k' => $n['k'], 'p' => $n['p'], 'gen' => $n['gen'], 'pid' => $n['pid'], 'name' => $p['name'], 'years' => $p['years'], 'hidden' => 0];
    }, $nodes);
}

/** Le portrait d'une personne (sa photo marquée « portrait », sinon sa première image) */
function museum_portrait(PDO $pdo, int $pid): string
{
    $s = $pdo->prepare("SELECT m.filename FROM media_links l JOIN media m ON m.id=l.media_id WHERE l.entity_type='person' AND l.entity_id=? AND m.media_type='image' ORDER BY m.is_person_photo DESC, l.position, l.id LIMIT 1");
    $s->execute([$pid]);
    return (string) $s->fetchColumn();
}

/**
 * Tout le musée, prêt pour la visite (adresses des images et des sons) et pour l'aménagement.
 * $mask : les personnes à masquer [id => true] ; null = celles du mode consultation (rien dans l'app elle-même).
 */
function museum_get(PDO $pdo, int $id, ?array $mask = null): array
{
    if (!$id) { $id = museum_own_id($pdo); }
    $s = $pdo->prepare('SELECT * FROM museums WHERE id=?'); $s->execute([$id]);
    $m = $s->fetch();
    if (!$m) { throw new RuntimeException('Musée introuvable.'); }
    if ($mask === null) { $mask = museum_kiosk() ? museum_hidden($pdo) : []; }
    $rooms = $pdo->prepare('SELECT * FROM museum_rooms WHERE museum_id=? ORDER BY position, id'); $rooms->execute([$id]);
    $rooms = $rooms->fetchAll();
    $items = $pdo->prepare("SELECT i.*, me.filename AS media_file, me.title AS media_title, me.date_text AS media_date, me.description AS media_description, me.thumbnail AS media_thumb, me.media_type AS media_kind,
            o.title AS object_title, o.kind AS object_kind, o.description AS object_description,
            (SELECT m2.filename FROM family_collection_media cm JOIN media m2 ON m2.id=cm.media_id WHERE cm.collection_type='family_object' AND cm.collection_id=i.object_id AND m2.media_type='image' ORDER BY cm.position, cm.id LIMIT 1) AS object_file,
            TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) AS person_name
        FROM museum_items i JOIN museum_rooms r ON r.id=i.room_id LEFT JOIN media me ON me.id=i.media_id LEFT JOIN family_objects o ON o.id=i.object_id LEFT JOIN persons p ON p.id=i.person_id
        WHERE r.museum_id=? ORDER BY i.position, i.id");
    $items->execute([$id]);
    $byRoom = [];
    foreach ($items->fetchAll() as $it) {
        $file = $it['file'] !== '' ? (string) $it['file'] : (string) ($it['media_file'] ?: $it['object_file'] ?: '');
        $st = museum_settings((string) $it['settings_json']);
        $pid = $it['person_id'] ? (int) $it['person_id'] : null;
        $masked = $pid && isset($mask[$pid]);
        if ($masked) { continue; } // 🔒 relié à une personne vivante ou à une fiche confidentielle : ni en consultation ni dans le partage
        $row = [
            'id' => (int) $it['id'], 'room_id' => (int) $it['room_id'], 'position' => (int) $it['position'], 'kind' => $it['kind'], 'wall' => $it['wall'],
            'media_id' => $it['media_id'] ? (int) $it['media_id'] : null, 'object_id' => $it['object_id'] ? (int) $it['object_id'] : null,
            'person_id' => $masked ? null : $pid, 'person_name' => $masked ? '' : trim((string) $it['person_name']),
            'file' => (string) $it['file'], 'source_title' => (string) ($it['media_title'] ?: $it['object_title'] ?: ''),
            'title' => $it['title'], 'cartel' => $it['cartel'], 'description' => $it['description'],
            'image' => in_array($it['kind'], ['text', 'decor', 'seat', 'stairs', 'tree', 'video'], true) ? '' : museum_url($file), 'image_file' => $file,
            'audio' => museum_url((string) $it['audio_file']), 'audio_file' => (string) $it['audio_file'],
            'in_tour' => (int) $it['in_tour'], 'settings' => $st,
            'year' => $masked ? null : museum_year((string) $it['media_date'], (string) $it['cartel'], (string) $it['title']), // 📅 pour le couloir du temps et 👣 le parcours d'une vie
        ];
        if ($it['kind'] === 'video') { // 🎬 la vidéo choisie dans Médias, et son image d'attente
            $row['video'] = museum_url($file); $row['video_file'] = $file;
            $thumb = (string) ($it['media_thumb'] ?? ''); $row['image'] = $thumb !== '' && $thumb !== $file ? museum_url($thumb) : ''; $row['image_file'] = $thumb !== $file ? $thumb : '';
        }
        $row['masked'] = $masked ? 1 : 0;
        if ($it['kind'] === 'tree') { $row['tree'] = !empty($st['tree']) && empty($st['person']) ? $st['tree'] : museum_tree($pdo, (int) ($st['person'] ?? 0), ($st['dir'] ?? 'anc') === 'desc' ? 'desc' : 'anc', (int) ($st['gens'] ?? 4), $mask); } // musée reçu : l'arbre tel qu'il est venu
        if ($it['kind'] === 'decor' && ($st['model'] ?? '') === 'hommage') { // 🕯 le coin hommage : pour une personne décédée, jamais pour une fiche masquée
            $hp = (int) ($st['person'] ?? 0);
            if ($hp && isset($mask[$hp])) { continue; }
            $pp = $hp ? (museum_people($pdo, [$hp])[$hp] ?? null) : null;
            $portrait = $hp ? museum_portrait($pdo, $hp) : '';
            if (!$hp) { $portrait = (string) $it['file']; $pp = ['name' => (string) $it['title'], 'years' => (string) $it['cartel']]; } // musée reçu : le nom, les dates et le portrait venus avec lui
            $row['hommage'] = $pp ? ['name' => $pp['name'], 'years' => $pp['years']] : null;
            $row['image'] = museum_url($portrait); $row['image_file'] = $portrait;
        }
        $byRoom[(int) $it['room_id']][] = $row;
    }
    $out = [];
    foreach ($rooms as $r) {
        $rs = museum_settings((string) $r['settings_json']);
        $room = ['id' => (int) $r['id'], 'position' => (int) $r['position'], 'name' => $r['name'], 'intro' => $r['intro'],
            'audio' => museum_url((string) $r['audio_file']), 'audio_file' => (string) $r['audio_file'], 'settings' => $rs,
            'music' => museum_url((string) ($rs['music'] ?? '')), 'items' => $byRoom[(int) $r['id']] ?? []];
        if (!empty($rs['garden']) && empty($rs['tree_plain'])) { $room['tree'] = !empty($rs['tree']) && empty($rs['tree_person']) ? $rs['tree'] : museum_tree($pdo, (int) ($rs['tree_person'] ?? 0), 'anc', 4, $mask); } // 🌿 le grand arbre du jardin
        $out[] = $room;
    }
    $book = $pdo->prepare('SELECT id, name, message, created_at FROM museum_guestbook WHERE museum_id=? ORDER BY id'); $book->execute([$id]);
    $guestbook = array_map(static fn($g) => ['id' => (int) $g['id'], 'name' => $g['name'], 'message' => $g['message'], 'date' => date('d/m/Y', strtotime((string) $g['created_at']) ?: time())], $book->fetchAll());
    $ms = museum_settings((string) $m['settings_json']);
    return ['id' => (int) $m['id'], 'title' => $m['title'], 'subtitle' => $m['subtitle'], 'intro' => $m['intro'], 'author' => $m['author'], 'imported' => (int) $m['imported'],
        'settings' => $ms, 'music' => museum_url((string) ($ms['music'] ?? '')), 'rooms' => $out, 'guestbook' => $guestbook, 'today' => date('Y-m-d')];
}

/** Un musée reçu se visite mais ne se modifie pas (sauf pendant son import). */
function museum_writable(PDO $pdo, int $museumId): void
{
    $s = $pdo->prepare('SELECT imported FROM museums WHERE id=?'); $s->execute([$museumId]);
    $v = $s->fetchColumn();
    if ($v === false) { throw new RuntimeException('Musée introuvable.'); }
    if ((int) $v === 1 && empty($GLOBALS['museum_importing'])) { throw new RuntimeException('Un musée reçu ne se modifie pas.'); }
}
function museum_of_room(PDO $pdo, int $roomId): int
{
    $s = $pdo->prepare('SELECT museum_id FROM museum_rooms WHERE id=?'); $s->execute([$roomId]);
    return (int) $s->fetchColumn();
}
function museum_of_item(PDO $pdo, int $itemId): int
{
    $s = $pdo->prepare('SELECT r.museum_id FROM museum_items i JOIN museum_rooms r ON r.id=i.room_id WHERE i.id=?'); $s->execute([$itemId]);
    return (int) $s->fetchColumn();
}

function museum_check(PDO $pdo, int $museumId): void
{
    $s = $pdo->prepare('SELECT 1 FROM museums WHERE id=?'); $s->execute([$museumId]);
    if (!$s->fetchColumn()) { throw new RuntimeException('Musée introuvable.'); }
}

function museum_clean_settings(mixed $raw, array $allowed): string
{
    $raw = is_array($raw) ? $raw : (is_string($raw) ? (json_decode($raw, true) ?: []) : []);
    $out = [];
    foreach ($allowed as $k => $type) {
        if (!array_key_exists($k, $raw)) { continue; }
        $v = $raw[$k];
        if ($type === 'color') { if (is_string($v) && preg_match('/^#[0-9a-f]{6}$/i', $v)) { $out[$k] = $v; } }
        elseif ($type === 'meters') { if (is_numeric($v)) { $out[$k] = max(8, min(40, round((float) $v * 2) / 2)); } } // taille d'une salle sur mesure
        elseif ($type === 'bool') { $out[$k] = !empty($v) && $v !== '0'; }
        elseif ($type === 'pos') { if ($v !== '' && $v !== null && is_numeric($v)) { $out[$k] = max(-400, min(400, round((float) $v * 2) / 2)); } } // place d'une salle sur le plan du musée (m)
        elseif ($type === 'keys') { if (is_array($v)) { $out[$k] = array_values(array_slice(array_unique(array_filter(array_map('strval', $v), static fn($x) => (bool) preg_match('/^[a-z0-9]{1,12}-[a-z0-9]{1,12}$/i', $x))), 0, 400)); } } // portes fermées « id-id »
        elseif ($type === 'num') { if ($v !== '' && $v !== null && is_numeric($v)) { $out[$k] = max(-1, min(3.4, round((float) $v, 3))); } }
        elseif ($type === 'deg') { if ($v !== '' && $v !== null && is_numeric($v)) { $d = fmod((float) $v + 180, 360); if ($d < 0) { $d += 360; } $out[$k] = (int) round($d - 180); } }
        elseif ($type === 'file') { if (is_string($v) && ($v === '' || (str_starts_with($v, 'musee/') && !str_contains($v, '..') && mb_strlen($v) < 200))) { $out[$k] = $v; } } // 🎵 un son du musée
        elseif ($type === 'vol') { if (is_numeric($v)) { $out[$k] = max(0, min(1, round((float) $v, 2))); } }
        elseif ($type === 'level') { if (is_numeric($v)) { $out[$k] = max(0, min(2, (int) $v)); } } // 🪜 3 étages au plus
        elseif ($type === 'levels') { if (is_numeric($v)) { $out[$k] = max(1, min(3, (int) $v)); } }
        elseif ($type === 'pid') { if (is_numeric($v) && (int) $v > 0) { $out[$k] = (int) $v; } }
        elseif ($type === 'gens') { if (is_numeric($v)) { $out[$k] = max(2, min(8, (int) $v)); } }
        elseif ($type === 'secs') { if ($v !== '' && $v !== null && is_numeric($v)) { $out[$k] = max(0, min(86400, round((float) $v, 1))); } }
        elseif ($type === 'text') { if (is_scalar($v)) { $out[$k] = mb_substr(trim(safe_text((string) $v)), 0, 200); } }
        elseif ($type === 'expo') { // 🗓 exposition temporaire : titre, du… au…, et ce qui se passe à la fin
            if (!is_array($v)) { continue; }
            $date = static fn($d) => is_string($d) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) ? $d : '';
            $e = ['title' => mb_substr(trim(safe_text((string) ($v['title'] ?? ''))), 0, 120), 'from' => $date($v['from'] ?? ''), 'to' => $date($v['to'] ?? ''), 'after' => in_array($v['after'] ?? '', ['reserve', 'ended'], true) ? $v['after'] : 'reserve'];
            if ($e['title'] !== '' || $e['from'] !== '' || $e['to'] !== '') { $out[$k] = $e; }
        }
        elseif ($type === 'memories') { // 🕯 souvenirs du coin hommage : un court texte signé
            if (!is_array($v)) { continue; }
            $out[$k] = array_values(array_filter(array_map(static fn($m) => is_array($m) ? ['text' => mb_substr(trim((string) ($m['text'] ?? '')), 0, 600), 'by' => mb_substr(trim(safe_text((string) ($m['by'] ?? ''))), 0, 80)] : null, array_slice($v, 0, 60)), static fn($m) => $m && $m['text'] !== ''));
        }
        elseif ($type === 'points') { // 🗺 les points de la carte des origines (x, y de 0 à 1 dans l'image)
            if (!is_array($v)) { continue; }
            $out[$k] = array_values(array_filter(array_map(static fn($p) => is_array($p) && is_numeric($p['x'] ?? null) && is_numeric($p['y'] ?? null) ? ['x' => max(0, min(1, round((float) $p['x'], 4))), 'y' => max(0, min(1, round((float) $p['y'], 4))), 'label' => mb_substr(trim(safe_text((string) ($p['label'] ?? ''))), 0, 200)] : null, array_slice($v, 0, 300))));
        }
        elseif ($type === 'hunt') { // 🧒 chasse aux objets : de 3 à 10 éléments, chacun son indice
            if (!is_array($v)) { continue; }
            $items = array_values(array_filter(array_map(static fn($h) => is_array($h) && is_numeric($h['id'] ?? null) && (int) $h['id'] > 0 ? ['id' => (int) $h['id'], 'hint' => mb_substr(trim(safe_text((string) ($h['hint'] ?? ''))), 0, 200)] : null, array_slice(is_array($v['items'] ?? null) ? $v['items'] : [], 0, 10))));
            $out[$k] = ['items' => $items];
        }
        elseif ($type === 'nodes') { // 🌳 l'arbre d'un musée reçu (les personnes ne sont pas dans cette base)
            if (!is_array($v)) { continue; }
            $out[$k] = array_values(array_filter(array_map(static fn($n) => is_array($n) && is_numeric($n['k'] ?? null) ? ['k' => (int) $n['k'], 'p' => (int) ($n['p'] ?? 0), 'gen' => max(0, min(8, (int) ($n['gen'] ?? 0))), 'pid' => null,
                'name' => mb_substr(safe_text((string) ($n['name'] ?? '')), 0, 120), 'years' => mb_substr(safe_text((string) ($n['years'] ?? '')), 0, 20), 'hidden' => !empty($n['hidden']) ? 1 : 0] : null, array_slice($v, 0, 120))));
        }
        elseif (is_array($type)) { if (in_array($v, $type, true)) { $out[$k] = $v; } }
    }
    return json_encode($out, JSON_UNESCAPED_UNICODE);
}

/** Les réglages acceptés : du musée, d'une salle, d'un élément (les nouveautés de la maquette musee-plus-20 comprises) */
const MUSEUM_SET_MUSEUM = ['guestbook' => 'bool', 'wall' => 'color', 'plan' => 'bool', 'closed' => 'keys', 'music' => 'file', 'music_vol' => 'vol', 'music_duck' => 'bool', 'music_loop' => 'bool', 'levels' => 'levels', 'hunt' => 'hunt'];
const MUSEUM_SET_ROOM = ['size' => ['small', 'medium', 'large', 'custom'], 'width' => 'meters', 'depth' => 'meters', 'wall' => 'color', 'floor' => ['light', 'wood', 'stone', 'dark', 'grass'], 'mx' => 'pos', 'mz' => 'pos',
    'music' => 'file', 'music_vol' => 'vol', 'music_duck' => 'bool', 'music_loop' => 'bool', 'level' => 'level', 'garden' => 'bool', 'corridor' => 'bool', 'decor' => MUSEUM_DECORS, 'expo' => 'expo', 'tree_person' => 'pid', 'tree_plain' => 'bool', 'tree' => 'nodes'];
const MUSEUM_SET_ITEM = ['scale' => 'num', 'px' => 'num', 'pz' => 'num', 'along' => 'num', 'y' => 'num', 'rot' => 'deg', 'model' => MUSEUM_MODELS, 'spot' => 'bool', 't0' => 'secs', 't1' => 'secs',
    'person' => 'pid', 'dir' => ['anc', 'desc'], 'gens' => 'gens', 'accent' => 'color', 'font' => 'text', 'diagram' => 'pid', 'snap' => 'text', 'memories' => 'memories', 'points' => 'points', 'who' => ['anc', 'all'], 'tree' => 'nodes'];

/** 🎵 La musique enregistrée dans les réglages d'un musée ou d'une salle */
function museum_music_of(PDO $pdo, string $table, int $id): string
{
    $s = $pdo->prepare('SELECT settings_json FROM ' . ($table === 'museums' ? 'museums' : 'museum_rooms') . ' WHERE id=?'); $s->execute([$id]);
    return (string) (museum_settings((string) $s->fetchColumn())['music'] ?? '');
}

function museum_save(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0) ?: museum_own_id($pdo);
    museum_writable($pdo, $id);
    $oldMusic = museum_music_of($pdo, 'museums', $id);
    $pdo->prepare('UPDATE museums SET title=?, subtitle=?, intro=?, author=?, settings_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([
        mb_substr(safe_text($data['title'] ?? ''), 0, 120) ?: 'Musée de la famille', mb_substr(safe_text($data['subtitle'] ?? ''), 0, 200), h_long($data, 'intro', 4000),
        mb_substr(safe_text($data['author'] ?? ''), 0, 120), museum_clean_settings($data['settings'] ?? [], MUSEUM_SET_MUSEUM), $id]);
    if ($oldMusic !== '' && $oldMusic !== museum_music_of($pdo, 'museums', $id)) { museum_gc($pdo, [$oldMusic]); }
    return ['id' => $id];
}

function museum_save_room(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $settings = museum_clean_settings($data['settings'] ?? [], MUSEUM_SET_ROOM);
    $vals = [mb_substr(safe_text($data['name'] ?? ''), 0, 120) ?: 'Nouvelle salle', h_long($data, 'intro', 4000), $settings];
    if ($id) {
        museum_writable($pdo, museum_of_room($pdo, $id));
        $oldMusic = museum_music_of($pdo, 'museum_rooms', $id);
        $pdo->prepare('UPDATE museum_rooms SET name=?, intro=?, settings_json=? WHERE id=?')->execute([...$vals, $id]);
        if ($oldMusic !== '' && $oldMusic !== museum_music_of($pdo, 'museum_rooms', $id)) { museum_gc($pdo, [$oldMusic]); }
        if (array_key_exists('audio_file', $data) && $data['audio_file'] === '') { museum_drop_file($pdo, 'museum_rooms', $id); }
        return ['id' => $id];
    }
    $museumId = safe_int($data['museum_id'] ?? 0) ?: museum_own_id($pdo);
    museum_writable($pdo, $museumId);
    $pdo->prepare('INSERT INTO museum_rooms(museum_id, position, name, intro, settings_json) VALUES(?,(SELECT COALESCE(max(position),0)+1 FROM museum_rooms WHERE museum_id=?),?,?,?)')->execute([$museumId, $museumId, ...$vals]);
    return ['id' => (int) $pdo->lastInsertId()];
}

/** Efface les fichiers du musée qui ne servent plus à aucune salle ni œuvre. */
function museum_gc(PDO $pdo, array $files): void
{
    $used = $pdo->prepare('SELECT (SELECT count(*) FROM museum_items WHERE file=? OR audio_file=?) + (SELECT count(*) FROM museum_rooms WHERE audio_file=? OR settings_json LIKE ?) + (SELECT count(*) FROM museums WHERE settings_json LIKE ?)'); // 🎵 les musiques sont dans les réglages
    foreach (array_unique(array_filter(array_map('strval', $files))) as $f) {
        if (!str_starts_with($f, 'musee/') || str_contains($f, '..')) { continue; }
        $like = '%' . str_replace('/', '\\/', $f) . '%'; // json_encode écrit « musee\/1\/x.mp3 »
        $used->execute([$f, $f, $f, $like, $like]);
        if (!(int) $used->fetchColumn()) { @unlink(MEDIA_DIR . '/' . $f); }
    }
}

/** Efface l'audio d'une salle ou d'une œuvre (et son fichier). */
function museum_drop_file(PDO $pdo, string $table, int $id): void
{
    $s = $pdo->prepare("SELECT audio_file FROM {$table} WHERE id=?"); $s->execute([$id]);
    $f = (string) $s->fetchColumn();
    $pdo->prepare("UPDATE {$table} SET audio_file='' WHERE id=?")->execute([$id]);
    museum_gc($pdo, [$f]);
}

function museum_delete_room(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $museumId = museum_of_room($pdo, $id);
    museum_writable($pdo, $museumId);
    $files = $pdo->prepare("SELECT audio_file FROM museum_rooms WHERE id=? UNION ALL SELECT audio_file FROM museum_items WHERE room_id=? UNION ALL SELECT file FROM museum_items WHERE room_id=?");
    $files->execute([$id, $id, $id]);
    $list = $files->fetchAll(PDO::FETCH_COLUMN);
    $rs = $pdo->prepare('SELECT settings_json FROM museum_rooms WHERE id=?'); $rs->execute([$id]);
    $list[] = (string) (museum_settings((string) $rs->fetchColumn())['music'] ?? ''); // 🎵 la musique de la salle
    $undo = empty($GLOBALS['museum_importing']); // un musée reçu supprimé en entier : rien à remettre salle par salle
    if ($undo) { undo_keep($pdo, 'museum_room', $id, 'Salle du musée supprimée', [['museum_rooms', 'id=?', [$id]], ['museum_items', 'room_id=?', [$id]]], ['needs' => [['museums', $museumId, 'Le musée n’existe plus.']], 'files' => array_values(array_filter($list))]); }
    $pdo->prepare('DELETE FROM museum_items WHERE room_id=?')->execute([$id]);
    $pdo->prepare('DELETE FROM museum_rooms WHERE id=?')->execute([$id]);
    museum_gc($pdo, $undo ? museum_undo_files($pdo) : $list); // ↶ Annuler (H7) : les fichiers restent un jour
    return ['ok' => true];
}

/** Les sons et images des salles et œuvres supprimées il y a plus d'un jour (gardés pour « ↶ Annuler ») : au ménage. */
function museum_undo_files(PDO $pdo): array
{
    return array_merge(undo_old_files($pdo, 'museum_room'), undo_old_files($pdo, 'museum_item'));
}

/** Change l'ordre des salles d'un musée, ou des œuvres d'une salle (liste des numéros dans le nouvel ordre). */
function museum_reorder(PDO $pdo, array $data): array
{
    $rooms = ($data['what'] ?? '') === 'rooms';
    $ids = array_values(array_map('intval', is_array($data['ids'] ?? null) ? $data['ids'] : []));
    if (!$ids) { return ['ok' => true]; }
    // Tous dans le même musée (salles) ou la même salle (œuvres), et ce musée doit être modifiable
    $groups = array_unique(array_map(static fn($id) => $rooms ? museum_of_room($pdo, $id) : museum_of_item($pdo, $id) . ':' . (int) $pdo->query('SELECT room_id FROM museum_items WHERE id=' . $id)->fetchColumn(), $ids));
    if (count($groups) !== 1 || str_starts_with((string) reset($groups), '0')) { throw new RuntimeException('Ordre impossible : éléments de salles différentes.'); }
    museum_writable($pdo, (int) reset($groups));
    $up = $pdo->prepare('UPDATE ' . ($rooms ? 'museum_rooms' : 'museum_items') . ' SET position=? WHERE id=?');
    foreach ($ids as $k => $id) { $up->execute([$k + 1, $id]); }
    return ['ok' => true];
}

function museum_save_item(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $kind = in_array($data['kind'] ?? '', MUSEUM_KINDS, true) ? $data['kind'] : 'photo';
    $wall = in_array($data['wall'] ?? '', MUSEUM_WALLS, true) ? $data['wall'] : (in_array($kind, ['object', 'decor', 'seat'], true) ? 'center' : 'back');
    if (in_array($kind, ['decor', 'seat', 'stairs'], true)) { $wall = 'center'; }
    $settings = museum_clean_settings($data['settings'] ?? [], MUSEUM_SET_ITEM);
    $file = safe_text($data['file'] ?? '');
    if ($file !== '' && (!str_starts_with($file, 'musee/') || str_contains($file, '..'))) { $file = ''; }
    $vals = [$kind, $wall, safe_int($data['media_id'] ?? 0) ?: null, safe_int($data['object_id'] ?? 0) ?: null, safe_int($data['person_id'] ?? 0) ?: null, $file,
        mb_substr(safe_text($data['title'] ?? ''), 0, 200), h_long($data, 'cartel', 1000), h_long($data, 'description', 6000), !empty($data['in_tour']) ? 1 : 0, $settings];
    if ($id) {
        museum_writable($pdo, museum_of_item($pdo, $id));
        $pdo->prepare('UPDATE museum_items SET kind=?, wall=?, media_id=?, object_id=?, person_id=?, file=?, title=?, cartel=?, description=?, in_tour=?, settings_json=? WHERE id=?')->execute([...$vals, $id]);
        if (array_key_exists('audio_file', $data) && $data['audio_file'] === '') { museum_drop_file($pdo, 'museum_items', $id); }
        return ['id' => $id];
    }
    $roomId = safe_int($data['room_id'] ?? 0);
    $s = $pdo->prepare('SELECT 1 FROM museum_rooms WHERE id=?'); $s->execute([$roomId]);
    if (!$s->fetchColumn()) { throw new RuntimeException('Salle introuvable.'); }
    museum_writable($pdo, museum_of_room($pdo, $roomId));
    $pdo->prepare('INSERT INTO museum_items(kind, wall, media_id, object_id, person_id, file, title, cartel, description, in_tour, settings_json, room_id, position)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,(SELECT COALESCE(max(position),0)+1 FROM museum_items WHERE room_id=?))')->execute([...$vals, $roomId, $roomId]);
    return ['id' => (int) $pdo->lastInsertId()];
}

function museum_delete_item(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    museum_writable($pdo, museum_of_item($pdo, $id));
    $s = $pdo->prepare('SELECT audio_file, file, room_id FROM museum_items WHERE id=?'); $s->execute([$id]);
    [$audio, $file, $roomId] = array_pad(array_values((array) $s->fetch(PDO::FETCH_NUM)), 3, '');
    undo_keep($pdo, 'museum_item', $id, 'Œuvre retirée du musée', [['museum_items', 'id=?', [$id]]], ['needs' => [['museum_rooms', (int) $roomId, 'La salle n’existe plus.']], 'files' => array_values(array_filter([(string) $audio, (string) $file]))]); // ↶ Annuler (H7)
    $pdo->prepare('DELETE FROM museum_items WHERE id=?')->execute([$id]);
    museum_gc($pdo, museum_undo_files($pdo)); // les fichiers de cette œuvre restent un jour
    return ['ok' => true];
}

/** Fichier envoyé depuis l'ordinateur : un son (salle ou œuvre) ou une image (œuvre qui n'est pas dans la base). */
function museum_upload(PDO $pdo, ?array $file, array $post): never
{
    if (!$file || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) { json_response(['error' => 'Fichier non reçu.'], 422); }
    $target = (string) ($post['target'] ?? ''); // room_audio | item_audio | item_image | room_music | museum_music
    $id = safe_int($post['id'] ?? 0);
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file((string) $file['tmp_name']);
    $isMusic = in_array($target, ['room_music', 'museum_music'], true); // 🎵 musique d'ambiance : rangée dans les réglages
    $isAudio = str_ends_with($target, '_audio') || $isMusic;
    $ext = $isAudio ? (MUSEUM_AUDIO[$mime] ?? null) : (MUSEUM_IMAGES[$mime] ?? null);
    if (!$ext && $isAudio && in_array(strtolower(pathinfo((string) $file['name'], PATHINFO_EXTENSION)), ['mp3', 'm4a', 'wav', 'ogg'], true)) { $ext = strtolower(pathinfo((string) $file['name'], PATHINFO_EXTENSION)); }
    if (!$ext) { json_response(['error' => $isAudio ? 'Il faut un son (MP3, M4A, WAV, OGG).' : 'Il faut une image (JPEG, PNG, WebP).'], 422); }
    if ((int) $file['size'] > ($isAudio ? 200 : 40) * 1024 * 1024) { json_response(['error' => 'Fichier trop lourd.'], 422); }
    $table = $target === 'museum_music' ? 'museums' : (in_array($target, ['room_audio', 'room_music'], true) ? 'museum_rooms' : 'museum_items');
    $q = $table === 'museums' ? 'SELECT id FROM museums WHERE id=?' : ($table === 'museum_rooms' ? 'SELECT museum_id FROM museum_rooms WHERE id=?' : 'SELECT r.museum_id FROM museum_items i JOIN museum_rooms r ON r.id=i.room_id WHERE i.id=?');
    $s = $pdo->prepare($q); $s->execute([$id]);
    $museumId = (int) $s->fetchColumn();
    if (!$museumId) { json_response(['error' => 'Salle ou œuvre introuvable.'], 404); }
    try { museum_writable($pdo, $museumId); } catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 422); }
    $name = bin2hex(random_bytes(10)) . '.' . $ext;
    $dest = museum_dir($museumId) . '/' . $name;
    if (!@move_uploaded_file((string) $file['tmp_name'], $dest) && !@copy((string) $file['tmp_name'], $dest)) { json_response(['error' => 'Impossible de ranger le fichier.'], 500); }
    $rel = 'musee/' . $museumId . '/' . $name;
    if ($isMusic) {
        $st = $pdo->prepare("SELECT settings_json FROM {$table} WHERE id=?"); $st->execute([$id]);
        $set = museum_settings((string) $st->fetchColumn()); $old = (string) ($set['music'] ?? ''); $set['music'] = $rel;
        $pdo->prepare("UPDATE {$table} SET settings_json=? WHERE id=?")->execute([json_encode($set, JSON_UNESCAPED_UNICODE), $id]);
        museum_gc($pdo, [$old]);
    } elseif ($isAudio) {
        museum_drop_file($pdo, $table, $id);
        $pdo->prepare("UPDATE {$table} SET audio_file=? WHERE id=?")->execute([$rel, $id]);
    } else {
        $old = $pdo->prepare('SELECT file FROM museum_items WHERE id=?'); $old->execute([$id]);
        $o = (string) $old->fetchColumn();
        $pdo->prepare('UPDATE museum_items SET file=?, media_id=NULL WHERE id=?')->execute([$rel, $id]);
        museum_gc($pdo, [$o]);
    }
    json_response(['ok' => true, 'file' => $rel, 'url' => museum_url($rel)]);
}

function museum_sign(PDO $pdo, array $data): array
{
    $id = safe_int($data['museum_id'] ?? 0) ?: museum_own_id($pdo);
    museum_check($pdo, $id);
    $st = $pdo->prepare('SELECT settings_json FROM museums WHERE id=?'); $st->execute([$id]);
    if ((museum_settings((string) $st->fetchColumn())['guestbook'] ?? true) === false) { throw new RuntimeException('Ce musée n’a pas de livre d’or.'); }
    $name = mb_substr(safe_text($data['name'] ?? ''), 0, 80);
    $message = mb_substr(trim((string) ($data['message'] ?? '')), 0, 2000);
    if ($name === '' || $message === '') { throw new RuntimeException('Il faut un nom et un message.'); }
    $pdo->prepare('INSERT INTO museum_guestbook(museum_id, name, message) VALUES(?,?,?)')->execute([$id, $name, $message]);
    return ['guestbook' => museum_get($pdo, $id)['guestbook']];
}

function museum_delete_guestbook(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $s = $pdo->prepare('SELECT museum_id FROM museum_guestbook WHERE id=?'); $s->execute([$id]);
    undo_keep($pdo, 'museum_guestbook', $id, 'Message du livre d’or supprimé', [['museum_guestbook', 'id=?', [$id]]], ['needs' => [['museums', (int) $s->fetchColumn(), 'Le musée n’existe plus.']]]); // ↶ Annuler (H7)
    $pdo->prepare('DELETE FROM museum_guestbook WHERE id=?')->execute([$id]);
    return ['ok' => true];
}

function museum_delete(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $s = $pdo->prepare('SELECT imported FROM museums WHERE id=?'); $s->execute([$id]);
    if ((string) $s->fetchColumn() !== '1') { throw new RuntimeException('Seul un musée reçu peut être supprimé ; le tien se vide salle par salle.'); }
    $GLOBALS['museum_importing'] = true; // un musée reçu ne se modifie pas… sauf pour être supprimé
    try { foreach ($pdo->query('SELECT id FROM museum_rooms WHERE museum_id=' . $id)->fetchAll(PDO::FETCH_COLUMN) as $rid) { museum_delete_room($pdo, ['id' => (int) $rid]); } }
    finally { $GLOBALS['museum_importing'] = false; }
    $pdo->prepare('DELETE FROM museum_guestbook WHERE museum_id=?')->execute([$id]);
    $pdo->prepare('DELETE FROM museums WHERE id=?')->execute([$id]);
    $dir = MEDIA_DIR . '/musee/' . $id;
    if (is_dir($dir)) { foreach (glob($dir . '/*') ?: [] as $f) { @unlink($f); } @rmdir($dir); }
    return ['ok' => true];
}

/** Choisir ce qu'on expose : les images de la base, ou les objets de famille. */
function museum_pick(PDO $pdo, string $what, string $q): array
{
    $like = '%' . $q . '%';
    if ($what === 'objects') {
        $s = $pdo->prepare("SELECT o.id, o.title, o.kind, o.description,
                (SELECT m.filename FROM family_collection_media cm JOIN media m ON m.id=cm.media_id WHERE cm.collection_type='family_object' AND cm.collection_id=o.id AND m.media_type='image' ORDER BY cm.position, cm.id LIMIT 1) AS filename
            FROM family_objects o WHERE o.title LIKE ? OR o.kind LIKE ? ORDER BY o.title COLLATE NOCASE LIMIT 80");
        $s->execute([$like, $like]);
        return array_map(static fn($r) => $r + ['url' => museum_url((string) $r['filename'])], $s->fetchAll());
    }
    $s = $pdo->prepare("SELECT m.id, m.title, m.filename, m.date_text, m.description, m.document_reference,
            (SELECT TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) FROM media_links l JOIN persons p ON p.id=l.entity_id WHERE l.media_id=m.id AND l.entity_type='person' ORDER BY l.position LIMIT 1) AS person_name,
            (SELECT l.entity_id FROM media_links l WHERE l.media_id=m.id AND l.entity_type='person' ORDER BY l.position LIMIT 1) AS person_id
        FROM media m WHERE m.media_type='image' AND (? = '' OR m.title LIKE ? OR m.description LIKE ? OR m.date_text LIKE ? OR m.id IN (
            SELECT l.media_id FROM media_links l JOIN persons p ON p.id=l.entity_id WHERE l.entity_type='person' AND (COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) LIKE ?))
        ORDER BY m.id DESC LIMIT 120");
    $s->execute([$q, $like, $like, $like, $like]);
    return array_map(static fn($r) => $r + ['url' => museum_url((string) $r['filename'])], $s->fetchAll());
}

/* ───────────── ✨ Remplir une salle d'un coup ───────────── */

/**
 * À partir d'une personne, d'une branche (ses descendants ou ses ancêtres) ou d'une époque (de… à…) : les photos, documents et
 * objets liés, rangés du plus ancien au plus récent, ajoutés à la suite de la salle (24 au plus). Les médias liés à une fiche
 * confidentielle sont toujours laissés de côté. Rend les éléments ajoutés (pour « ↶ Annuler ») et ce qui a été trouvé.
 */
function museum_fill(PDO $pdo, array $data): array
{
    $roomId = safe_int($data['room_id'] ?? 0);
    $museumId = museum_of_room($pdo, $roomId);
    if (!$museumId) { throw new RuntimeException('Salle introuvable.'); }
    museum_writable($pdo, $museumId);
    $mode = in_array($data['mode'] ?? '', ['person', 'branch', 'period'], true) ? $data['mode'] : 'person';
    $max = (int) ($data['max'] ?? 24); if (!in_array($max, [12, 24, 40], true)) { $max = 24; }
    $take = is_array($data['take'] ?? null) ? $data['take'] : ['photo' => 1, 'document' => 1, 'object' => 1];
    $want = static fn($k) => !empty($take[$k]) && $take[$k] !== '0';
    $priv = museum_private($pdo);
    $pid = safe_int($data['person_id'] ?? 0);
    $people = [];
    if ($mode !== 'period') {
        if (!$pid) { throw new RuntimeException('Choisis une personne.'); }
        if (isset($priv[$pid])) { throw new RuntimeException('Fiche confidentielle : elle ne va pas au musée.'); }
        $people = $mode === 'branch' ? museum_relatives($pdo, $pid, ($data['dir'] ?? 'desc') === 'anc' ? 'anc' : 'desc', 6) : [$pid];
        $people = array_values(array_filter($people, static fn($p) => !isset($priv[$p])));
    }
    $from = is_numeric($data['from'] ?? null) ? (int) $data['from'] : null; $to = is_numeric($data['to'] ?? null) ? (int) $data['to'] : null;
    if ($mode === 'period' && $from === null && $to === null) { throw new RuntimeException('Donne au moins une année (de… à…).'); }
    $inPeriod = static fn(?int $y) => $mode !== 'period' || ($y !== null && ($from === null || $y >= $from) && ($to === null || $y <= $to));
    $already = []; foreach ($pdo->query('SELECT media_id, object_id FROM museum_items WHERE room_id=' . $roomId) as $r) { if ($r['media_id']) { $already['m' . $r['media_id']] = true; } if ($r['object_id']) { $already['o' . $r['object_id']] = true; } }
    $names = museum_people($pdo, $people);
    $cands = []; $skipped = 0;
    if ($want('photo') || $want('document')) {
        $links = []; // média → personnes reliées
        foreach ($pdo->query("SELECT media_id, entity_id FROM media_links WHERE entity_type='person'") as $l) { $links[(int) $l['media_id']][] = (int) $l['entity_id']; }
        $set = array_flip($people);
        $q = $pdo->query("SELECT id, title, date_text, description, document_reference, filename FROM media WHERE media_type='image' AND COALESCE(filename,'')<>'' ORDER BY id");
        foreach ($q as $m) {
            $mid = (int) $m['id']; $linked = $links[$mid] ?? [];
            if ($mode !== 'period' && !array_intersect_key(array_flip($linked), $set)) { continue; }
            if (array_intersect_key(array_flip($linked), $priv)) { $skipped++; continue; } // 🔒 fiche confidentielle : jamais
            $y = museum_year((string) $m['date_text'], (string) $m['title']);
            if (!$inPeriod($y)) { continue; }
            $isDoc = (string) $m['document_reference'] !== '' || preg_match('/acte|registre|lettre|document|carte|facture|certificat|livret/i', (string) $m['title']);
            if (!$want($isDoc ? 'document' : 'photo')) { continue; }
            if (isset($already['m' . $mid])) { continue; }
            $who = $mode !== 'period' ? (array_values(array_intersect($linked, $people))[0] ?? null) : ($linked[0] ?? null);
            $cands[] = ['y' => $y, 'kind' => $isDoc ? 'document' : 'photo', 'media_id' => $mid, 'object_id' => null, 'person_id' => $who, 'title' => (string) $m['title'], 'date' => (string) $m['date_text'], 'description' => (string) $m['description'], 'ref' => (string) $m['document_reference']];
        }
    }
    if ($want('object') && $mode !== 'period' && $people) {
        $in = implode(',', array_map('intval', $people));
        $hasTr = (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='family_object_transfers'")->fetchColumn();
        $sql = "SELECT o.id, o.title, o.kind, o.description, o.holder_person_id FROM family_objects o WHERE o.holder_person_id IN ($in)" . ($hasTr ? " OR o.id IN (SELECT object_id FROM family_object_transfers WHERE from_person_id IN ($in) OR to_person_id IN ($in))" : '');
        foreach ($pdo->query($sql) as $o) {
            if (isset($already['o' . $o['id']])) { continue; }
            $cands[] = ['y' => museum_year((string) $o['description'], (string) $o['title']), 'kind' => 'object', 'media_id' => null, 'object_id' => (int) $o['id'], 'person_id' => in_array((int) $o['holder_person_id'], $people, true) ? (int) $o['holder_person_id'] : null, 'title' => (string) $o['title'], 'date' => '', 'description' => (string) $o['description'], 'ref' => (string) $o['kind']];
        }
    }
    if ($want('text') && $mode !== 'period') {
        foreach ($people as $p) { $n = $names[$p] ?? null; if (!$n) { continue; } $cands[] = ['y' => $n['by'], 'kind' => 'text', 'media_id' => null, 'object_id' => null, 'person_id' => $p, 'title' => $n['name'], 'date' => $n['years'], 'description' => $n['years'], 'ref' => '']; }
    }
    $found = count($cands);
    usort($cands, static fn($a, $b) => [$a['y'] === null ? 1 : 0, $a['y'] ?? 0] <=> [$b['y'] === null ? 1 : 0, $b['y'] ?? 0]); // les plus anciens d'abord, les non datés à la fin
    $cands = array_slice($cands, 0, $max);
    $added = [];
    $own = !$pdo->inTransaction(); // api.php ouvre déjà une transaction pour chaque envoi
    if ($own) { $pdo->beginTransaction(); }
    try {
        foreach ($cands as $c) {
            $who = $c['person_id'] ? ($names[$c['person_id']]['name'] ?? '') : '';
            $cartel = implode("\n", array_values(array_filter([$c['date'], $c['kind'] === 'text' ? '' : $who, $c['ref']])));
            $added[] = museum_save_item($pdo, ['room_id' => $roomId, 'kind' => $c['kind'], 'wall' => $c['kind'] === 'object' ? 'center' : 'back', 'media_id' => $c['media_id'], 'object_id' => $c['object_id'], 'person_id' => $c['person_id'],
                'title' => $c['title'], 'cartel' => $c['kind'] === 'text' ? '' : $cartel, 'description' => $c['description'], 'in_tour' => 1])['id'];
        }
        if ($own) { $pdo->commit(); }
    } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['ids' => $added, 'found' => $found, 'added' => count($added), 'private' => $skipped];
}

/** « ↶ Annuler » après « ✨ Remplir » : retire ce qui vient d'être ajouté (rien d'autre) */
function museum_unfill(PDO $pdo, array $data): array
{
    $ids = array_values(array_filter(array_map('intval', is_array($data['ids'] ?? null) ? $data['ids'] : [])));
    $n = 0;
    foreach (array_slice($ids, 0, 200) as $id) {
        $mid = museum_of_item($pdo, $id); if (!$mid) { continue; }
        museum_writable($pdo, $mid);
        $pdo->prepare("DELETE FROM museum_items WHERE id=? AND audio_file='' ")->execute([$id]); $n++;
    }
    return ['ok' => true, 'removed' => $n];
}

/**
 * 🗺 La carte des origines : les lieux de naissance des ancêtres d'une personne (ou de toutes les personnes des éléments du
 * musée), avec leurs coordonnées. Jamais un vivant ni une fiche confidentielle (la carte part dans le site exporté).
 */
function museum_origins(PDO $pdo, array $q): array
{
    $hidden = museum_hidden($pdo);
    $pid = safe_int($q['person_id'] ?? 0);
    if (($q['who'] ?? 'anc') === 'all') {
        $mid = safe_int($q['museum_id'] ?? 0) ?: museum_own_id($pdo);
        $s = $pdo->prepare('SELECT DISTINCT i.person_id FROM museum_items i JOIN museum_rooms r ON r.id=i.room_id WHERE r.museum_id=? AND i.person_id IS NOT NULL'); $s->execute([$mid]);
        $people = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    } else {
        if (!$pid) { throw new RuntimeException('Choisis une personne.'); }
        $people = museum_relatives($pdo, $pid, 'anc', max(2, min(10, safe_int($q['gens'] ?? 8) ?: 8)));
    }
    $people = array_values(array_filter($people, static fn($p) => !isset($hidden[$p])));
    if (!$people) { return ['places' => [], 'people' => 0]; }
    $in = implode(',', $people);
    $names = museum_people($pdo, $people);
    $places = []; $seen = [];
    foreach ($pdo->query("SELECT e.person_id, pl.id AS place_id, pl.name, pl.latitude, pl.longitude FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id
            WHERE e.person_id IN ($in) AND t.gedcom_tag IN ('BIRT','BAPM','CHR') AND pl.latitude IS NOT NULL AND pl.longitude IS NOT NULL ORDER BY (t.gedcom_tag='BIRT') DESC, e.id") as $e) {
        $p = (int) $e['person_id']; if (isset($seen[$p])) { continue; } $seen[$p] = true;
        $k = (int) $e['place_id'];
        $places[$k] ??= ['name' => trim(explode(',', (string) $e['name'])[0]), 'lat' => (float) $e['latitude'], 'lon' => (float) $e['longitude'], 'n' => 0, 'surnames' => []];
        $places[$k]['n']++;
        $last = trim((string) preg_replace('/^.*\s/u', '', $names[$p]['name'] ?? '')); if ($last !== '') { $places[$k]['surnames'][$last] = true; }
    }
    $out = array_map(static fn($p) => ['name' => $p['name'], 'lat' => $p['lat'], 'lon' => $p['lon'], 'n' => $p['n'], 'surnames' => array_slice(array_keys($p['surnames']), 0, 6)], array_values($places));
    usort($out, static fn($a, $b) => $b['n'] <=> $a['n']);
    return ['places' => array_slice($out, 0, 300), 'people' => count($people)];
}

/** 🎬 Le poids du site exporté (vidéos et sons compris), pour prévenir au-delà de 500 Mo */
function museum_export_size(PDO $pdo, int $id): array
{
    $m = museum_get($pdo, $id ?: museum_own_id($pdo), museum_hidden($pdo));
    $files = [];
    foreach ($m['rooms'] as $r) {
        $files[] = (string) $r['audio_file']; $files[] = (string) ($r['settings']['music'] ?? '');
        foreach ($r['items'] as $it) { $files[] = (string) $it['audio_file']; $files[] = (string) ($it['video_file'] ?? ''); $files[] = (string) $it['image_file']; }
    }
    $files[] = (string) ($m['settings']['music'] ?? '');
    $bytes = 0;
    foreach (array_unique(array_filter($files)) as $f) { $path = MEDIA_DIR . '/' . $f; if (!str_contains($f, '..') && is_file($path)) { $bytes += (int) filesize($path); } }
    return ['bytes' => $bytes, 'big' => $bytes > 500 * 1024 * 1024];
}

/* ───────────── Partage ───────────── */

/** Image réduite (bord le plus long ≤ $max) en JPEG, pour le site web ; sinon le fichier tel quel. */
function museum_shrunk_image(string $path, int $max): array
{
    $info = @getimagesize($path);
    if ($info && extension_loaded('gd') && max($info[0], $info[1]) > $max) {
        $loader = match ($info[2]) { IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp', IMAGETYPE_GIF => 'imagecreatefromgif', default => null };
        $img = $loader && function_exists($loader) ? @$loader($path) : null;
        if ($img) {
            $r = $max / max($info[0], $info[1]);
            $small = imagecreatetruecolor(max(1, (int) round($info[0] * $r)), max(1, (int) round($info[1] * $r)));
            imagefill($small, 0, 0, imagecolorallocate($small, 255, 255, 255));
            imagecopyresampled($small, $img, 0, 0, 0, 0, imagesx($small), imagesy($small), $info[0], $info[1]);
            ob_start(); imagejpeg($small, null, 86); $bytes = (string) ob_get_clean();
            return [$bytes, 'image/jpeg', 'jpg'];
        }
    }
    $mime = $info ? (string) $info['mime'] : 'image/jpeg';
    return [image_strip_metadata((string) file_get_contents($path)), $mime, MUSEUM_IMAGES[$mime] ?? 'jpg']; // 🔒 sans EXIF (GPS, appareil, date), sans réencoder
}

/**
 * Données du musée pour l'export : images et sons repris dans le paquet. Ce qui sort de l'app ne montre jamais une personne
 * vivante ni une fiche confidentielle : leurs noms et dates sont masqués (arbres, frise, parcours), et un élément relié à une
 * telle fiche n'est pas copié. Une exposition temporaire déjà finie (« rangée dans la Réserve ») n'est pas copiée non plus.
 */
function museum_package(PDO $pdo, int $id, string $format, ZipArchive $zip): array
{
    $m = museum_get($pdo, $id, museum_hidden($pdo));
    $today = date('Y-m-d');
    $n = 0; $done = [];
    $add = function (string $relative, bool $image) use ($zip, $format, &$n, &$done): string {
        if ($relative === '') { return ''; }
        if (isset($done[$relative])) { return $done[$relative]; } // même photo exposée deux fois : un seul fichier
        return $done[$relative] = (function () use ($relative, $image, $zip, $format, &$n): string {
        // jamais hors du dossier des médias (base reçue piégée : « ../… »)
        $root = realpath(MEDIA_DIR); $path = realpath(MEDIA_DIR . '/' . $relative);
        if (!$root || !$path || !str_starts_with($path, $root . DIRECTORY_SEPARATOR)) { return ''; }
        if (!is_file($path)) { return ''; }
        $n++;
        if ($image) {
            [$bytes, $mime, $ext] = museum_shrunk_image($path, 2400); // 🔍 la loupe : 2 400 px (site léger)
            if ($format === 'site') { return 'data:' . $mime . ';base64,' . base64_encode($bytes); } // dans la page : marche même ouverte d'un double-clic
            $zip->addFromString("fichiers/{$n}.{$ext}", $bytes); return "fichiers/{$n}.{$ext}";
        }
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        $zip->addFile($path, "fichiers/{$n}.{$ext}"); return "fichiers/{$n}.{$ext}";
        })();
    };
    $rooms = []; $kept = []; $itemIds = [];
    foreach ($m['rooms'] as $r) {
        $expo = $r['settings']['expo'] ?? null;
        if (is_array($expo) && ($expo['to'] ?? '') !== '' && $expo['to'] < $today && ($expo['after'] ?? 'reserve') === 'reserve') { continue; } // 🗓 déjà fermée : pas copiée
        $items = [];
        foreach ($r['items'] as $it) {
            if (!empty($it['masked'])) { continue; } // 🔒 relié à une personne vivante ou à une fiche confidentielle
            $row = ['id' => $it['id'], 'kind' => $it['kind'], 'wall' => $it['wall'], 'title' => $it['title'], 'cartel' => $it['cartel'], 'description' => $it['description'], 'in_tour' => $it['in_tour'], 'settings' => $it['settings'],
                'person' => $it['person_name'], 'pid' => $it['person_id'], 'year' => $it['year'],
                'image' => $it['image'] !== '' ? $add((string) $it['image_file'], true) : '', 'audio' => $add((string) $it['audio_file'], false)];
            if ($it['kind'] === 'video') { $row['video'] = $add((string) ($it['video_file'] ?? ''), false); }
            if (isset($it['tree'])) { $row['tree'] = $it['tree']; }
            if (isset($it['hommage'])) { $row['hommage'] = $it['hommage']; }
            $items[] = $row; $itemIds[$it['id']] = true;
        }
        $k = count($rooms); $kept[(string) $r['id']] = 'i' . $k;
        $room = ['key' => 'i' . $k, 'name' => $r['name'], 'intro' => $r['intro'], 'settings' => $r['settings'], 'audio' => $add((string) $r['audio_file'], false), 'music' => $add((string) ($r['settings']['music'] ?? ''), false), 'items' => $items];
        unset($room['settings']['music']);
        if (isset($r['tree'])) { $room['tree'] = $r['tree']; }
        $rooms[] = $room;
    }
    // portes fermées du plan : « id-id » devient « iN-iM » (n° des salles), les id ne voyagent pas
    $settings = $m['settings'];
    if (!empty($settings['closed']) && is_array($settings['closed'])) {
        $settings['closed'] = array_values(array_filter(array_map(static function ($key) use ($kept) { $p = explode('-', (string) $key); if (count($p) !== 2 || !isset($kept[$p[0]], $kept[$p[1]])) { return ''; } $q = [$kept[$p[0]], $kept[$p[1]]]; sort($q, SORT_STRING); return implode('-', $q); }, $settings['closed'])));
    }
    if (!empty($settings['hunt']['items'])) { $settings['hunt']['items'] = array_values(array_filter($settings['hunt']['items'], static fn($h) => isset($itemIds[$h['id']]))); } // 🧒 seulement les objets copiés
    $music = $add((string) ($settings['music'] ?? ''), false); unset($settings['music']);
    return ['type' => 'lcnda-musee', 'version' => 2, 'title' => $m['title'], 'subtitle' => $m['subtitle'], 'intro' => $m['intro'], 'author' => $m['author'], 'settings' => $settings, 'music' => $music,
        'rooms' => $rooms, 'guestbook' => array_map(static fn($g) => ['name' => $g['name'], 'message' => $g['message'], 'date' => $g['date']], $m['guestbook'])];
}

/** Télécharge le musée : « site » (site web à ouvrir partout) ou « lcnda » (fichier à importer dans LCNDA). */
function museum_export(PDO $pdo, int $id, string $format): never
{
    if (!class_exists('ZipArchive')) { json_response(['error' => 'Export impossible : l’extension PHP zip manque.'], 500); }
    $id = $id ?: museum_own_id($pdo);
    try { museum_check($pdo, $id); } catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 404); }
    $format = $format === 'site' ? 'site' : 'lcnda';
    $tmp = tempnam(sys_get_temp_dir(), 'musee');
    $zip = new ZipArchive();
    if ($zip->open($tmp, ZipArchive::OVERWRITE) !== true) { json_response(['error' => 'Impossible de préparer le fichier.'], 500); }
    $pkg = museum_package($pdo, $id, $format, $zip);
    $slug = trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower((string) iconv('UTF-8', 'ASCII//TRANSLIT', $pkg['title'] ?: 'musee'))), '-') ?: 'musee';
    if ($format === 'site') {
        $zip->addFromString('index.html', museum_site_html($pkg));
        $zip->addFromString('LISEZ-MOI.txt', "Musée « {$pkg['title']} »\r\n\r\nOuvrez le fichier index.html (double-clic) : la visite se fait dans le navigateur, sans internet ni logiciel à installer.\r\nPour le mettre en ligne, copiez tout ce dossier sur un hébergement web.\r\n\r\nFait avec LCNDA — Le Carnet numérique des ancêtres.\r\n");
        $name = "musee-{$slug}-site.zip";
    } else {
        $zip->addFromString('musee.json', json_encode($pkg, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        $name = "musee-{$slug}.lcnda-musee.zip";
    }
    $zip->close();
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="' . $name . '"');
    header('Content-Length: ' . filesize($tmp));
    readfile($tmp); @unlink($tmp);
    exit;
}

/** Le site web : une seule page qui contient Three.js, le moteur de visite et le musée (images comprises). */
function museum_site_html(array $pkg): string
{
    $three = (string) file_get_contents(APP_ROOT . '/assets/vendor/three.module.js');
    $three = (string) preg_replace('/^export\s*\{/m', 'const THREE = {', $three, 1); // le module devient un simple objet THREE
    $viewer = (string) file_get_contents(APP_ROOT . '/assets/js/museum-viewer.js');
    $css = (string) file_get_contents(APP_ROOT . '/assets/css/museum.css');
    $json = json_encode($pkg, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
    $title = htmlspecialchars((string) ($pkg['title'] ?: 'Musée de famille'), ENT_QUOTES);
    $safe = static fn(string $code) => str_ireplace('</script', '<\/script', $code);
    return "<!doctype html>\n<html lang=\"fr\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>{$title}</title>
<style>html,body{margin:0;height:100%;background:#fff;font-family:Georgia,'Times New Roman',serif}#musee{position:fixed;inset:0}{$css}</style></head>
<body><div id=\"musee\" tabindex=\"0\"></div>
<script>" . $safe($viewer) . "</script>
<script>(function(){" . $safe($three) . "
var data = " . $json . ";
var key = 'lcnda-musee-livre-' + (data.title || '');
try { data.guestbook = (data.guestbook || []).concat(JSON.parse(localStorage.getItem(key) || '[]')); } catch (e) {}
window.LCNDA_MUSEUM_VIEWER.mount(THREE, document.getElementById('musee'), data, {onSign: function (name, message) {
  var mine = []; try { mine = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
  var entry = {name: name, message: message, date: new Date().toLocaleDateString('fr-FR')}; mine.push(entry);
  try { localStorage.setItem(key, JSON.stringify(mine)); } catch (e) {}
  return Promise.resolve((data.guestbook || []).concat([entry]));
}});
})();</script></body></html>";
}

/** Importe un musée reçu (.lcnda-musee.zip) : il s'ajoute aux « musées reçus », le tien ne change pas. */
function museum_import(PDO $pdo, ?array $file): never
{
    if (!$file || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) { json_response(['error' => 'Fichier non reçu.'], 422); }
    if (!class_exists('ZipArchive')) { json_response(['error' => 'Import impossible : l’extension PHP zip manque.'], 500); }
    $zip = new ZipArchive();
    if ($zip->open((string) $file['tmp_name']) !== true) { json_response(['error' => 'Ce fichier n’est pas un musée LCNDA (.lcnda-musee.zip).'], 422); }
    $pkg = json_decode((string) $zip->getFromName('musee.json'), true);
    if (!is_array($pkg) || ($pkg['type'] ?? '') !== 'lcnda-musee') { $zip->close(); json_response(['error' => 'Ce fichier n’est pas un musée LCNDA.'], 422); }
    $pdo->beginTransaction();
    $GLOBALS['museum_importing'] = true;
    try {
        $pdo->prepare('INSERT INTO museums(title, subtitle, intro, author, imported, settings_json) VALUES(?,?,?,?,1,?)')->execute([
            mb_substr(safe_text($pkg['title'] ?? ''), 0, 120) ?: 'Musée reçu', mb_substr(safe_text($pkg['subtitle'] ?? ''), 0, 200), mb_substr((string) ($pkg['intro'] ?? ''), 0, 4000),
            mb_substr(safe_text($pkg['author'] ?? ''), 0, 120), museum_clean_settings($pkg['settings'] ?? [], MUSEUM_SET_MUSEUM)]);
        $mid = (int) $pdo->lastInsertId();
        $dir = museum_dir($mid);
        $taken = [];
        $take = function ($ref, array $allowed) use ($zip, $dir, $mid, &$taken): string {
            $ref = (string) $ref;
            if (isset($taken[$ref])) { return $taken[$ref]; } // même image pour deux œuvres : un seul fichier
            if (!preg_match('#^fichiers/(\d+)\.([a-z0-9]{2,5})$#', $ref, $mm) || !in_array($mm[2], $allowed, true)) { return ''; }
            $stat = $zip->statName($ref); // taille vérifiée AVANT de décompresser (un petit zip peut cacher un énorme fichier)
            if (!$stat || (int) $stat['size'] > 200 * 1024 * 1024) { return ''; }
            $bytes = $zip->getFromName($ref);
            if ($bytes === false) { return ''; }
            $name = bin2hex(random_bytes(10)) . '.' . $mm[2];
            file_put_contents($dir . '/' . $name, $bytes);
            return $taken[$ref] = 'musee/' . $mid . '/' . $name;
        };
        $images = array_values(array_unique(MUSEUM_IMAGES)); $sounds = array_values(array_unique(MUSEUM_AUDIO)); $videos = array_values(array_unique(MUSEUM_VIDEO)); $newIds = []; $itemMap = [];
        $setMusic = static function (string $table, int $rowId, string $file) use ($pdo): void { if ($file === '') { return; } $st = $pdo->prepare("SELECT settings_json FROM {$table} WHERE id=?"); $st->execute([$rowId]); $set = museum_settings((string) $st->fetchColumn()); $set['music'] = $file; $pdo->prepare("UPDATE {$table} SET settings_json=? WHERE id=?")->execute([json_encode($set, JSON_UNESCAPED_UNICODE), $rowId]); };
        $setMusic('museums', $mid, $take($pkg['music'] ?? '', $sounds)); // 🎵
        foreach (array_slice(is_array($pkg['rooms'] ?? null) ? $pkg['rooms'] : [], 0, 200) as $k => $r) {
            if (!is_array($r)) { continue; }
            $rset = is_array($r['settings'] ?? null) ? $r['settings'] : []; unset($rset['music'], $rset['tree_person']);
            if (is_array($r['tree'] ?? null)) { $rset['tree'] = $r['tree']; } // 🌿 l'arbre du jardin tel qu'il est venu
            $room = museum_save_room($pdo, ['museum_id' => $mid, 'name' => $r['name'] ?? '', 'intro' => $r['intro'] ?? '', 'settings' => $rset]);
            $newIds[is_string($r['key'] ?? null) ? $r['key'] : 'i' . $k] = (string) $room['id'];
            $setMusic('museum_rooms', (int) $room['id'], $take($r['music'] ?? '', $sounds));
            $audio = $take($r['audio'] ?? '', $sounds);
            if ($audio) { $pdo->prepare('UPDATE museum_rooms SET audio_file=? WHERE id=?')->execute([$audio, $room['id']]); }
            foreach (array_slice(is_array($r['items'] ?? null) ? $r['items'] : [], 0, 2000) as $it) {
                if (!is_array($it)) { continue; }
                $iset = is_array($it['settings'] ?? null) ? $it['settings'] : []; unset($iset['person'], $iset['diagram']); // les numéros de fiches ne voyagent pas
                if (is_array($it['tree'] ?? null)) { $iset['tree'] = $it['tree']; }
                $hom = is_array($it['hommage'] ?? null) ? $it['hommage'] : null; // 🕯 le nom et les dates restent dans le titre et le cartel
                $saved = museum_save_item($pdo, ['room_id' => $room['id'], 'kind' => $it['kind'] ?? 'photo', 'wall' => $it['wall'] ?? 'back', 'title' => $hom ? ($hom['name'] ?? '') : ($it['title'] ?? ''), 'cartel' => $hom ? ($hom['years'] ?? '') : ($it['cartel'] ?? ''),
                    'description' => $it['description'] ?? '', 'in_tour' => $it['in_tour'] ?? 1, 'settings' => $iset, 'file' => ($it['kind'] ?? '') === 'video' ? $take($it['video'] ?? '', $videos) : $take($it['image'] ?? '', $images)]);
                if (is_numeric($it['id'] ?? null)) { $itemMap[(int) $it['id']] = (int) $saved['id']; }
                $a = $take($it['audio'] ?? '', $sounds);
                if ($a) { $pdo->prepare('UPDATE museum_items SET audio_file=? WHERE id=?')->execute([$a, $saved['id']]); }
            }
        }
        // portes fermées du plan : « iN-iM » (n° des salles du paquet) redevient « id-id » ; 🧒 la chasse suit les nouveaux numéros
        $ms = museum_settings((string) $pdo->query('SELECT settings_json FROM museums WHERE id=' . $mid)->fetchColumn());
        if (!empty($ms['hunt']['items'])) { $ms['hunt']['items'] = array_values(array_filter(array_map(static fn($h) => isset($itemMap[$h['id']]) ? ['id' => $itemMap[$h['id']], 'hint' => $h['hint']] : null, $ms['hunt']['items']))); $pdo->prepare('UPDATE museums SET settings_json=? WHERE id=?')->execute([json_encode($ms, JSON_UNESCAPED_UNICODE), $mid]); }
        if (!empty($ms['closed'])) {
            $ms['closed'] = array_values(array_filter(array_map(static function ($key) use ($newIds) { $p = explode('-', (string) $key); if (count($p) !== 2 || !isset($newIds[$p[0]], $newIds[$p[1]])) { return ''; } $q = [$newIds[$p[0]], $newIds[$p[1]]]; sort($q, SORT_STRING); return implode('-', $q); }, $ms['closed'])));
            $pdo->prepare('UPDATE museums SET settings_json=? WHERE id=?')->execute([json_encode($ms), $mid]);
        }
        $ins = $pdo->prepare('INSERT INTO museum_guestbook(museum_id, name, message) VALUES(?,?,?)');
        foreach (array_slice(is_array($pkg['guestbook'] ?? null) ? $pkg['guestbook'] : [], 0, 2000) as $g) {
            if (is_array($g) && trim((string) ($g['message'] ?? '')) !== '') { $ins->execute([$mid, mb_substr(safe_text($g['name'] ?? ''), 0, 80), mb_substr((string) $g['message'], 0, 2000)]); }
        }
        $pdo->commit();
        $GLOBALS['museum_importing'] = false;
    } catch (Throwable $e) {
        $GLOBALS['museum_importing'] = false;
        if ($pdo->inTransaction()) { $pdo->rollBack(); }
        $zip->close();
        // les fichiers déjà copiés ne servent plus (et le numéro du musée sera réutilisé)
        if (isset($mid)) { foreach (glob(MEDIA_DIR . '/musee/' . (int) $mid . '/*') ?: [] as $f) { @unlink($f); } @rmdir(MEDIA_DIR . '/musee/' . (int) $mid); }
        json_response(['error' => 'Import impossible : ' . $e->getMessage()], 500);
    }
    $zip->close();
    json_response(['ok' => true, 'id' => $mid]);
}
