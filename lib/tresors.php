<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✨ Trésors de famille (écran : assets/js/heritage-tresors*.js) — le stockage commun des nouveautés qui gardent quelque chose
 * et une vue d'ensemble de l'arbre pour les jeux, les calculs et les créations :
 *
 *   GET  api.php?action=tresors[&kind=letter|candle|passport|stamp|sense…][&person_id=N]
 *        → {items: [...]} ; une lettre encore scellée (open_at dans le futur) n'envoie pas son texte, seulement sa date
 *   POST api.php?action=tresor_write {op: save | delete, item: {id?, kind, person_id?, place_id?, title, body, data, open_at}, csrf}
 *        delete → {ok, undo} ; {op: restore, undo} remet l'élément (↶ Annuler, 24 h) ; pareil pour tresor_memory_write
 *   GET  api.php?action=tresors&dash=… → les calculs en plus du tableau de bord (lib/tableau_de_bord_plus.php)
 *   GET  api.php?action=tresor_media&ids=1,2 → {media: [{id, title, media_type, filename, thumbnail}]}
 *   POST api.php?action=tresor_write {op: link_media, media_id, person_id} → le média (un entretien enregistré) rangé sur la fiche
 *   GET  api.php?action=tresor_signatures → {signatures: [{media_id, filename, person_id, x, y, w, h, year}]} (les zones « signature » des médias)
 *   GET  api.php?action=tresor_photos&person_id=N → {photos: [{id, filename, thumbnail, title, face: {x, y, w, h} | null}]} (7 familles : choisir la photo)
 *   GET  api.php?action=tresor_faces → {faces: [{media_id, filename, person_id, x, y, w, h}]} (les visages identifiés sur les photos)
 *   GET  api.php?action=tresor_tree   → {people: [{id, name, first, last, gender, living, by, bd (AAAA-MM-JJ), bplace, dy, dd,
 *        dplace, occ, portrait, father, mother, start, touched (dernière modification de la fiche), priv (fiche confidentielle), mpf (« Mort pour la France », si noté)}]
 *        — en mode consultation, sans les vivants ni les fiches confidentielles, families: [{id, a, b, my, md, mplace}], places: {id: {name, lat, lng}},
 *        events: [{p, f, tag, label, y, d, place, what, cause (décès : la cause, si notée)}]}  (les fiches d'animaux sont laissées de côté)
 *
 * Une seule table, créée à la demande (rien à mettre à jour dans la base) ; tout ce qui arrive est relu et borné ; requêtes préparées.
 */

/** mode consultation (la famille regarde) : rien ne s'écrit, et ni les vivants ni les fiches confidentielles ne sortent */
function tresor_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

const TRESOR_KINDS = ['letter', 'candle', 'passport', 'stamp', 'sense', 'hunt', 'gazette', 'share', 'story', 'reminder', 'recipe', 'song', 'interview', 'object_to', 'blason', 'height', 'drawing', 'first', 'voices', 'secret', 'planted', 'challenge', 'kidword', 'value', 'trip', 'feast', 'chinese', 'visit', 'talent', 'quote', 'photovote', 'haiku', 'babyletter', 'wish', 'sweetword', 'guestbook', 'remedy', 'ball', 'tune', 'pano', 'trail', 'cousbook']; // idées inattendues 2b (heritage-inattendues-2b-*.js) : tune 🎼 air fredonné, pano 🌐 visite à 360°, trail 🧭 jeu de piste, cousbook 🖊️ livre d’or de la cousinade ; lot 22 (heritage-tresors-lot22*.js) : guestbook 📖 livre d'or de la maison, remedy 🌿 remèdes de grand-mère, ball 💃 carnet de bal ; lot 21 quater (heritage-tresors-lot21quater*.js) : quote 💬 « Qui a dit ça ? », photovote 🏆 concours photo, haiku 🌸 haïkus, babyletter 👶 lettre au futur bébé, wish 🌳 arbre à vœux, sweetword 💌 mots doux pour les aînés ; lot 21 ter (heritage-tresors-lot21ter*.js) : kidword 🗣️ mots d'enfants, value 🧭 valeurs de la famille, trip 🧳 carnet de voyage, feast 🎊 fêtes de famille, chinese 🀄 portrait chinois, visit 👵 visites aux aînés, talent 🌳 arbre des talents ; lot 21 (heritage-tresors-lot21*.js) : height 📏 la toise, drawing 🖍️ dessins des enfants, first 🌟 premières fois, voices 🎧 mur des voix, secret 🔐 boîte à secrets (chiffrée dans le navigateur), planted 🌳 arbres plantés, challenge 🎯 défis de la semaine ; object_to : « à qui il ira » d'un objet de famille (🏺 L'inventaire des objets, heritage-tresors-jeux2.js) ; blason : 🛡️ le blason de la famille (heritage-tresors-creer2.js)

/** consultation : ni la boîte à secrets ni ce qui parle des enfants d'aujourd'hui (toise, dessins, premières fois, arbres plantés pour leur naissance) */
const TRESOR_KIOSK_HIDDEN = ['share', 'object_to', 'secret', 'height', 'drawing', 'first', 'planted', 'kidword', 'trip', 'feast', 'visit', 'talent', 'quote', 'photovote', 'babyletter', 'wish', 'sweetword', 'guestbook', 'cousbook']; // idées inattendues 2b : le livre d’or de la cousinade est écrit par les vivants d’aujourd’hui ; lot 26 : « à qui il ira » (🎁 à qui je transmets) ne se montre ni en consultation ni à un invité ; lot 22 : le livre d'or de la maison est écrit par les vivants d'aujourd'hui ; lot 21 quater : les phrases, les votes, la lettre au bébé, les vœux et les mots doux viennent des vivants d'aujourd'hui ; lot 21 ter : les mots des enfants, les voyages, les fêtes, les visites aux aînés et les talents parlent des vivants d'aujourd'hui

function tresors_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    // la table vient de la migration 68 ; filet pour une base pas encore à jour, jamais en consultation (aucune écriture)
    if (tresor_kiosk()) { if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='tresor_items'")->fetchColumn()) { throw new LcndaBadInput('Les Trésors ne sont pas encore prêts sur cette base.'); } $done = true; return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS tresor_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL,
        person_id INTEGER,
        place_id INTEGER,
        title TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        open_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_tresor_kind ON tresor_items(kind, person_id)');
    $done = true;
}

function tresor_clean_data(mixed $v, int $depth = 0): mixed
{
    if ($depth > 40) { return null; } // un morceau dans une boîte, dans une autre boîte : deux niveaux de plus à chaque fois
    if (is_array($v)) { $out = []; $n = 0; foreach ($v as $k => $x) { if (++$n > 400) { break; } $kk = is_int($k) ? $k : mb_substr(preg_replace('/[^\w\-]/u', '', (string) $k), 0, 40); if ($kk === '') { continue; } $out[$kk] = tresor_clean_data($x, $depth + 1); } return $out; }
    if (is_bool($v) || is_int($v) || is_float($v) || $v === null) { return $v; }
    return mb_substr((string) $v, 0, 20000);
}

function tresors_list(PDO $pdo, string $kind, int $personId): array
{
    tresors_ensure($pdo);
    $sql = 'SELECT * FROM tresor_items WHERE 1=1'; $args = [];
    if ($kind !== '') { $sql .= ' AND kind=?'; $args[] = $kind; }
    if ($personId > 0) { $sql .= ' AND person_id=?'; $args[] = $personId; }
    $st = $pdo->prepare($sql . ' ORDER BY COALESCE(NULLIF(open_at,\'\'), created_at) DESC, id DESC LIMIT 2000'); $st->execute($args);
    $today = date_ici('Y-m-d');
    return array_map(static function (array $r) use ($today): array {
        $r['id'] = (int) $r['id']; $r['person_id'] = $r['person_id'] !== null ? (int) $r['person_id'] : null; $r['place_id'] = $r['place_id'] !== null ? (int) $r['place_id'] : null;
        $r['data'] = json_decode((string) $r['data_json'], true) ?: new stdClass(); unset($r['data_json']);
        $r['sealed'] = $r['kind'] === 'letter' && $r['open_at'] !== '' && $r['open_at'] > $today;
        if ($r['sealed']) { $r['body'] = ''; if (is_array($r['data'])) { $r['data'] = array_intersect_key($r['data'], array_flip(['to', 'from', 'occasion', 'media_kind'])); } } // scellée : seulement qui, pour qui, quand
        return $r;
    }, $st->fetchAll(PDO::FETCH_ASSOC));
}

function tresor_save(PDO $pdo, array $item): array
{
    tresors_ensure($pdo);
    $kind = (string) ($item['kind'] ?? ''); if (!in_array($kind, TRESOR_KINDS, true)) { throw new LcndaBadInput('Sorte inconnue.'); }
    $id = (int) ($item['id'] ?? 0);
    $pid = (int) ($item['person_id'] ?? 0); if ($pid > 0) { $ok = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $ok->execute([$pid]); if (!$ok->fetchColumn()) { $pid = 0; } }
    $plid = (int) ($item['place_id'] ?? 0); if ($plid > 0) { $ok = $pdo->prepare('SELECT 1 FROM places WHERE id=?'); $ok->execute([$plid]); if (!$ok->fetchColumn()) { $plid = 0; } }
    $title = mb_substr(trim((string) ($item['title'] ?? '')), 0, 300);
    $body = mb_substr((string) ($item['body'] ?? ''), 0, 200000);
    $open = (string) ($item['open_at'] ?? ''); if ($open !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $open)) { $open = ''; }
    $data = json_encode(tresor_clean_data(is_array($item['data'] ?? null) ? $item['data'] : []), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
    if ($id > 0) {
        $old = $pdo->prepare('SELECT kind, open_at, body, data_json FROM tresor_items WHERE id=?'); $old->execute([$id]); $o = $old->fetch(PDO::FETCH_ASSOC);
        if (!$o) { throw new LcndaBadInput('Élément introuvable.'); }
        if ($o['kind'] === 'letter' && $o['open_at'] > date_ici('Y-m-d')) {
            // une lettre scellée ne se relit pas en douce : ni texte renvoyé (donc pas écrasé par du vide), ni changement de sorte,
            // ni date avancée (on peut la repousser, ou la supprimer) ; ses pièces jointes et ses réglages cachés restent
            $kind = 'letter';
            if ($body === '') { $body = (string) $o['body']; }
            if ($open === '' || $open < $o['open_at']) { $open = (string) $o['open_at']; }
            $oldData = json_decode((string) $o['data_json'], true) ?: []; $newData = json_decode($data, true) ?: [];
            foreach (['media', 'for_person', 'age', 'when'] as $k) { if (empty($newData[$k]) && isset($oldData[$k])) { $newData[$k] = $oldData[$k]; } }
            $data = json_encode(array_replace($oldData, $newData), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: $data;
        }
        $pdo->prepare('UPDATE tresor_items SET kind=?, person_id=?, place_id=?, title=?, body=?, data_json=?, open_at=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
            ->execute([$kind, $pid ?: null, $plid ?: null, $title, $body, $data, $open, $id]);
    } else {
        $pdo->prepare('INSERT INTO tresor_items(kind, person_id, place_id, title, body, data_json, open_at) VALUES(?,?,?,?,?,?,?)')->execute([$kind, $pid ?: null, $plid ?: null, $title, $body, $data, $open]);
        $id = (int) $pdo->lastInsertId();
    }
    return ['ok' => true, 'id' => $id];
}

/** Une vue d'ensemble légère de l'arbre (personnes, couples, lieux, événements datés) */
function tresor_tree(PDO $pdo): array
{
    $hasKind = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='kind'")->fetchColumn();
    $hasOcc = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='occupation'")->fetchColumn();
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    // mode consultation (la famille regarde) : ni les vivants ni les fiches confidentielles, comme ailleurs dans l'application
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $cond = []; if ($hasKind) { $cond[] = "COALESCE(p.kind,'human')<>'animal'"; }
    if ($kiosk) { $cond[] = "COALESCE(p.living_status,'')<>'living'"; if ($hasPriv) { $cond[] = 'COALESCE(p.is_private,0)=0'; } }
    $people = []; $where = $cond ? 'WHERE ' . implode(' AND ', $cond) : '';
    $respect = function_exists('so2_respect_ids') ? so2_respect_ids($pdo) : []; // 🕯 déporté(e) ou fusillé(e) : « mem » → jamais dans les jeux des Trésors
    if (function_exists('so7_respect_ids')) { $respect += so7_respect_ids($pdo); } // 🕯 « Juste parmi les nations » (lib/sources_ouvertes_7.php) : jamais dans les jeux
    foreach ($pdo->query('SELECT p.id, p.first_name, p.middle_name, p.last_name, p.gender, p.living_status, p.is_start, p.updated_at, ' . ($hasPriv ? 'COALESCE(p.is_private,0) AS priv, ' : '0 AS priv, ') . ($hasOcc ? 'p.occupation' : "'' AS occupation") . ",
            (SELECT COALESCE(NULLIF(m.thumbnail,''),m.filename) FROM media m WHERE m.id=p.portrait_media_id) AS portrait FROM persons p $where") as $r) {
        $id = (int) $r['id'];
        $people[$id] = ['id' => $id, 'first' => trim((string) $r['first_name']), 'last' => trim((string) $r['last_name']), 'name' => trim(preg_replace('/\s+/', ' ', $r['first_name'] . ' ' . $r['middle_name'] . ' ' . $r['last_name'])),
            'gender' => $r['gender'], 'living' => $r['living_status'] === 'living', 'start' => (int) $r['is_start'] === 1, 'occ' => trim((string) $r['occupation']), 'portrait' => $r['portrait'] ?: null, 'touched' => jour_note((string) $r['updated_at']), 'priv' => (int) $r['priv'] === 1, 'mem' => isset($respect[$id]),
            'by' => null, 'bd' => null, 'bplace' => null, 'dy' => null, 'dd' => null, 'dplace' => null, 'father' => null, 'mother' => null];
    }
    // 🪦 « Mort pour la France » noté sur la fiche (le monument aux morts de la famille, heritage-tresors-epoque.js)
    if ((bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='mort_pour_la_france'")->fetchColumn()) {
        foreach ($pdo->query("SELECT id FROM persons WHERE mort_pour_la_france IN ('yes','1','oui')") as $r) { if (isset($people[(int) $r['id']])) { $people[(int) $r['id']]['mpf'] = true; } }
    }
    $places = [];
    foreach ($pdo->query('SELECT id, name, county, latitude, longitude FROM places') as $r) { $places[(int) $r['id']] = ['name' => (string) $r['name'], 'county' => (string) ($r['county'] ?? ''), 'lat' => $r['latitude'] !== null ? (float) $r['latitude'] : null, 'lng' => $r['longitude'] !== null ? (float) $r['longitude'] : null]; } // county : la rubrique « Département » de Listes › Passeport des lieux (H10)
    $families = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $r) { $families[(int) $r['id']] = ['id' => (int) $r['id'], 'a' => $r['partner1_id'] !== null ? (int) $r['partner1_id'] : null, 'b' => $r['partner2_id'] !== null ? (int) $r['partner2_id'] : null, 'my' => null, 'md' => null, 'mplace' => null, 'children' => []]; }
    foreach ($pdo->query('SELECT family_id, child_id FROM family_children ORDER BY position, id') as $r) {
        $f = $families[(int) $r['family_id']] ?? null; $c = (int) $r['child_id']; if (!$f || !isset($people[$c])) { continue; }
        $families[(int) $r['family_id']]['children'][] = $c;
    }
    require_once __DIR__ . '/filiation.php'; // le même père et la même mère que partout (adoption, beau-parent…)
    foreach (filiation_parents($pdo) as $c => [$fa, $mo]) {
        if (!isset($people[$c])) { continue; }
        if ($fa && isset($people[$fa])) { $people[$c]['father'] = $fa; } if ($mo && isset($people[$mo])) { $people[$c]['mother'] = $mo; }
    }
    $events = [];
    $hasCause = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('events') WHERE name='cause'")->fetchColumn(); // 🧠 la cause du décès (carte mentale « ses branches »)
    $q = $pdo->query('SELECT e.person_id, e.family_id, e.year, e.sort_date, e.place_id, e.title, e.description, ' . ($hasCause ? 'e.cause' : "'' AS cause") . " , t.gedcom_tag, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id ORDER BY COALESCE(e.sort_date,''), e.year, e.id");
    foreach ($q as $e) {
        $d = null; if (preg_match('/^(\d{3,4})-(\d{2})-(\d{2})/', (string) $e['sort_date'], $m) && (int) $m[2] > 0 && (int) $m[3] > 0) { $d = sprintf('%04d-%02d-%02d', $m[1], $m[2], $m[3]); }
        $y = $e['year'] !== null ? (int) $e['year'] : ($d ? (int) substr($d, 0, 4) : null);
        $pid = $e['person_id'] !== null ? (int) $e['person_id'] : null; $fid = $e['family_id'] !== null ? (int) $e['family_id'] : null; $pl = $e['place_id'] !== null ? (int) $e['place_id'] : null; $tag = (string) $e['gedcom_tag'];
        if ($pid && !isset($people[$pid])) { continue; }
        $events[] = ['p' => $pid, 'f' => $fid, 'tag' => $tag, 'label' => (string) $e['label'], 'y' => $y, 'd' => $d, 'place' => $pl, 'what' => mb_substr(trim((string) ($e['title'] ?: $e['description'])), 0, 120)] + (in_array($tag, ['DEAT', 'BURI'], true) && trim((string) $e['cause']) !== '' ? ['cause' => mb_substr(trim((string) $e['cause']), 0, 80)] : []);
        if ($pid && $tag === 'BIRT' && $people[$pid]['by'] === null) { $people[$pid]['by'] = $y; $people[$pid]['bd'] = $d; $people[$pid]['bplace'] = $pl; }
        if ($pid && in_array($tag, ['CHR', 'BAPM'], true) && $people[$pid]['by'] === null) { $people[$pid]['by'] = $y; $people[$pid]['bplace'] ??= $pl; }
        if ($pid && $tag === 'DEAT' && $people[$pid]['dy'] === null) { $people[$pid]['dy'] = $y; $people[$pid]['dd'] = $d; $people[$pid]['dplace'] = $pl; }
        if ($pid && $tag === 'OCCU' && $people[$pid]['occ'] === '' && $e['title'] . $e['description'] !== '') { $people[$pid]['occ'] = mb_substr(trim((string) ($e['title'] ?: $e['description'])), 0, 80); }
        if ($fid && isset($families[$fid]) && in_array($tag, ['MARR', 'MRCI', 'MRRE'], true) && $families[$fid]['my'] === null) { $families[$fid]['my'] = $y; $families[$fid]['md'] = $d; $families[$fid]['mplace'] = $pl; }
    }
    // 🔗 partage : la règle de l'export « Pour partager » (vivants déclarés ou probables, fiches confidentielles), calculée ici
    // pour que le navigateur n'ait pas à deviner (un enfant sans date d'une personne née en 1950 est aussi retiré)
    if (function_exists('person_select')) {
        require_once __DIR__ . '/gedcom.php';
        try { foreach (tresor_share_hidden_all($pdo) as $hid => $_) { if (isset($people[(int) $hid])) { $people[(int) $hid]['sh'] = true; } } }
        catch (Throwable $e) { foreach ($people as $id => $_) { $people[$id]['sh'] = true; } } // dans le doute, rien ne part
    }
    if ($kiosk) { // consultation : aussi les vivants probables (même règle que le partage), et leurs événements
        $hid = tresor_hidden_people($pdo);
        $people = array_diff_key($people, $hid);
        $events = array_values(array_filter($events, static fn($e) => !isset($hid[(int) ($e['p'] ?? 0)])));
        // plus aucun numéro de personne cachée : parents, couples, enfants, et les événements d'un couple dont l'un est caché
        foreach ($people as $id => $pp) { foreach (['father', 'mother'] as $k) { if ($pp[$k] !== null && !isset($people[$pp[$k]])) { $people[$id][$k] = null; } } }
        $hiddenFam = [];
        foreach ($families as $fid => $f) {
            foreach (['a', 'b'] as $k) { if ($f[$k] !== null && !isset($people[$f[$k]])) { $families[$fid][$k] = null; $hiddenFam[$fid] = true; } }
            if (!empty($f['children'])) { $families[$fid]['children'] = array_values(array_filter($f['children'], static fn($c) => isset($people[$c]))); }
            if (isset($hiddenFam[$fid])) { $families[$fid]['my'] = null; $families[$fid]['md'] = null; $families[$fid]['mplace'] = null; }
        }
        $events = array_values(array_filter($events, static fn($e) => !isset($hiddenFam[(int) ($e['f'] ?? 0)])));
    }
    return ['people' => array_values($people), 'families' => array_values($families), 'places' => (object) $places, 'events' => $events];
}

/**
 * La règle de l'export « Pour partager » sur toute la base (vivants déclarés ou probables, fiches confidentielles) :
 * gedcom_share_hidden(tresor_share_rows(), familles) [id => 'living'|'private']. 🐘 1,5 s à 200 000 fiches, demandé par
 * plusieurs écrans (fiche, Trésors, fiabilité) : gardé tant que fiches, événements et familles ne changent pas (l'année
 * compte : « moins de 100 ans ») ; une erreur n'est jamais gardée.
 */
function tresor_share_hidden_all(PDO $pdo): array
{
    if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
    $run = static fn() => gedcom_share_hidden($pdo, tresor_share_rows($pdo), $pdo->query('SELECT id, partner1_id, partner2_id FROM families')->fetchAll());
    if (!function_exists('calc_cached')) { return $run(); }
    return calc_cached($pdo, 'share_hidden', ['persons', 'events', 'event_types', 'families', 'family_children', 'census_members', 'census_records'], [date_ici('Y'), $_GET['death_cutoff_year'] ?? ''], $run);
}

/** En consultation : les personnes à ne jamais montrer (vivants déclarés ou probables, fiches confidentielles) [id => true] ; [] sinon */
/**
 * Ce que gedcom_share_hidden() lit de chaque fiche (privée, vivante, années de naissance, de décès, de mariage), comme person_select()
 * le donne — la première naissance, le premier décès, le premier mariage dans l'ordre des événements —, sans ses douze sous-requêtes :
 * person_select() sur 100 000 fiches prenait plusieurs secondes et des centaines de Mo.
 */
function tresor_share_rows(PDO $pdo): array
{
    $rows = [];
    foreach ($pdo->query('SELECT id, living_status, COALESCE(is_private,0) AS is_private FROM persons') as $r) {
        $rows[(int) $r['id']] = ['id' => (int) $r['id'], 'living_status' => $r['living_status'], 'is_private' => (int) $r['is_private'], 'birth_year' => null, 'death_year' => null, 'marr_year' => null];
    }
    $seen = [];
    foreach ($pdo->query("SELECT e.person_id, t.gedcom_tag, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','DEAT') ORDER BY e.id") as $e) {
        $id = (int) $e['person_id']; $k = $e['gedcom_tag'] === 'BIRT' ? 'birth_year' : 'death_year';
        if (!isset($rows[$id]) || isset($seen[$k][$id])) { continue; }
        $seen[$k][$id] = true; $rows[$id][$k] = $e['year'];
    }
    foreach ($pdo->query("SELECT f.partner1_id, f.partner2_id, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id WHERE t.gedcom_tag IN ('MARR','MRCI','MRRE') ORDER BY e.id") as $e) {
        foreach ([(int) $e['partner1_id'], (int) $e['partner2_id']] as $id) {
            if (!$id || !isset($rows[$id]) || isset($seen['m'][$id])) { continue; }
            $seen['m'][$id] = true; $rows[$id]['marr_year'] = $e['year'];
        }
    }
    return array_values($rows);
}

function tresor_hidden_people(PDO $pdo): array
{
    static $memo = null;
    if (!tresor_kiosk()) { return []; }
    if ($memo !== null) { return $memo; }
    $memo = [];
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    foreach ($pdo->query("SELECT id FROM persons WHERE COALESCE(living_status,'')='living'" . ($hasPriv ? ' OR COALESCE(is_private,0)=1' : '')) as $r) { $memo[(int) $r['id']] = true; }
    try {
        if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
        foreach (tresor_share_hidden_all($pdo) as $h => $_) { $memo[(int) $h] = true; }
    } catch (Throwable $e) { foreach ($pdo->query('SELECT id FROM persons') as $r) { $memo[(int) $r['id']] = true; } } // dans le doute, personne
    return $memo;
}

/* ─── 🥘 🎶 👃 Recettes, chansons et souvenirs des sens : rangés dans la Mémoire familiale (une seule liste, pas de doublon) ───
 * Les pages des Trésors gardent leurs champs (ingrédients, air, sens…) : ils vont dans family_memories.data_json ; le texte lisible
 * partout (content, origin_text, notes) est écrit aussi, pour la liste « Mémoire familiale ». Les anciens éléments des Trésors y sont
 * déplacés une fois, sans rien perdre (médias, personne). Les identifiants sont « m12 » : jamais confondus avec ceux des Trésors. */
const TRESOR_MEM_KINDS = ['recipe', 'song', 'sense', 'remedy', 'quote', 'value']; // lot 32 (lib/tresors_listes.php) : 🌿 remèdes, 💬 phrases cultes, 🧭 valeurs = trois sortes de plus de la Mémoire familiale (« 📋 Mettre dans la liste ? » une fois pour les anciens)

function tresor_mem_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    $has = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('family_memories') WHERE name='data_json'")->fetchColumn();
    if (!$has && !tresor_kiosk()) { $pdo->exec("ALTER TABLE family_memories ADD COLUMN data_json TEXT NOT NULL DEFAULT '{}'"); }
    $done = true;
}

/** le texte lisible dans la Mémoire familiale, à partir des champs des Trésors */
function tresor_mem_text(string $kind, string $body, array $d): array
{
    $from = is_string($d['from'] ?? null) && !ctype_digit((string) $d['from']) ? trim((string) $d['from']) : '';
    if ($kind === 'recipe') {
        $ing = trim((string) ($d['ingredients'] ?? ''));
        $content = ($ing !== '' ? "Ingrédients :\n" . $ing . "\n\n" : '') . ($body !== '' ? ($ing !== '' ? "Préparation :\n" : '') . $body : '');
        $origin = trim(($from !== '' ? 'La recette ' . i18n_fr_de($from) : '') . (($d['serves'] ?? '') !== '' ? ($from !== '' ? ', ' : '') . (string) $d['serves'] : ''));
    } elseif ($kind === 'song') {
        $content = $body; $origin = trim(($from !== '' ? 'Chantée par ' . $from : '') . (($d['tune'] ?? '') !== '' ? ($from !== '' ? ', ' : '') . 'sur l’air de « ' . $d['tune'] . ' »' : ''));
    } elseif (in_array($kind, ['remedy', 'quote', 'value'], true)) { // lot 32 : le texte lisible dans la Mémoire familiale (les champs restent dans data_json)
        $sv = static fn($k) => is_scalar($d[$k] ?? null) ? trim((string) $d[$k]) : '';
        if ($kind === 'remedy') { $content = ($sv('forwhat') !== '' ? 'Contre : ' . $sv('forwhat') . "\n" : '') . ($sv('ingredients') !== '' ? "Ingrédients :\n" . $sv('ingredients') . "\n\n" : '') . $body; $origin = $sv('region'); }
        elseif ($kind === 'quote') { $content = $sv('text') !== '' ? $sv('text') : $body; $origin = implode(' · ', array_filter([$sv('author'), $sv('when')], static fn($x) => $x !== '')); }
        else { $content = $body !== '' ? $body : implode("\n", array_filter([$sv('saying'), $sv('why'), $sv('example')], static fn($x) => $x !== '')); $origin = $sv('value'); }
        $content = trim($content);
    } else {
        $content = $body; $origin = implode(' · ', array_filter([$from !== '' ? 'ça rappelle ' . $from : '', (string) ($d['place'] ?? ''), (string) ($d['when'] ?? '')], static fn($x) => $x !== ''));
    }
    return [$content, mb_substr($origin, 0, 300), mb_substr((string) ($d['story'] ?? ''), 0, 4000)];
}

/** une ligne de la Mémoire familiale → un élément comme ceux des Trésors */
function tresor_mem_item(PDO $pdo, array $m): array
{
    $d = json_decode((string) ($m['data_json'] ?? '{}'), true); if (!is_array($d)) { $d = []; }
    $content = (string) $m['content'];
    $same = isset($d['_content']) && $d['_content'] === $content; // modifiée ailleurs (Mémoire familiale) : le texte complet devient le corps
    $body = $same ? (string) ($d['_body'] ?? '') : $content;
    if (!$same) { unset($d['ingredients']); }
    unset($d['_content'], $d['_body']);
    $pp = $pdo->prepare("SELECT person_id FROM family_memory_people WHERE memory_id=? ORDER BY CASE role WHEN 'transmitted' THEN 0 ELSE 1 END, id LIMIT 1"); $pp->execute([(int) $m['id']]); $pid = $pp->fetchColumn(); $pp->closeCursor();
    if ($pid && !isset($d['from'])) { $d['from'] = (string) $pid; }
    $md = $pdo->prepare("SELECT media_id FROM family_collection_media WHERE collection_type='family_memory' AND collection_id=? ORDER BY id"); $md->execute([(int) $m['id']]);
    $d['media'] = array_map('intval', $md->fetchAll(PDO::FETCH_COLUMN));
    if (!$same && $m['notes'] !== '' && !isset($d['story'])) { $d['story'] = (string) $m['notes']; }
    return ['id' => 'm' . (int) $m['id'], 'mid' => (int) $m['id'], 'mem' => true, 'kind' => (string) $m['kind'], 'person_id' => $pid ? (int) $pid : null, 'place_id' => null, 'title' => (string) $m['title'], 'body' => $body,
        'data' => $d ?: new stdClass(), 'open_at' => '', 'sealed' => false, 'created_at' => (string) $m['created_at'], 'updated_at' => (string) $m['updated_at']];
}

/** enregistrer (créer ou modifier) dans la Mémoire familiale ; item comme ceux des Trésors (id « m12 » pour modifier) */
function tresor_mem_save(PDO $pdo, array $item): array
{
    tresor_mem_ensure($pdo);
    $kind = (string) ($item['kind'] ?? ''); if (!in_array($kind, TRESOR_MEM_KINDS, true)) { throw new LcndaBadInput('Sorte inconnue.'); }
    $mid = preg_match('/^m(\d+)$/', (string) ($item['id'] ?? ''), $mm) ? (int) $mm[1] : 0;
    if ($mid) { $k = $pdo->prepare('SELECT kind FROM family_memories WHERE id=?'); $k->execute([$mid]); $old = $k->fetchColumn(); $k->closeCursor(); if ($old === false) { throw new LcndaBadInput('Élément introuvable.'); } }
    $d = tresor_clean_data(is_array($item['data'] ?? null) ? $item['data'] : []); if (!is_array($d)) { $d = []; }
    $body = mb_substr(trim((string) ($item['body'] ?? '')), 0, 20000);
    [$content, $origin, $notes] = tresor_mem_text($kind, $body, $d);
    $media = array_values(array_unique(array_filter(array_map('intval', is_array($d['media'] ?? null) ? $d['media'] : []))));
    $from = (string) ($d['from'] ?? ''); $people = ctype_digit($from) && (int) $from > 0 ? [['person_id' => (int) $from, 'role' => 'transmitted']] : [];
    unset($d['media']); $d['_content'] = $content; $d['_body'] = $body;
    $pdo->beginTransaction();
    try {
        $r = save_family_memory($pdo, ['id' => $mid, 'kind' => $kind, 'title' => (string) ($item['title'] ?? ''), 'content' => $content, 'origin_text' => $origin, 'notes' => $notes, 'people' => $people]);
        $id = (int) $r['id'];
        $pdo->prepare('UPDATE family_memories SET data_json=? WHERE id=?')->execute([json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}', $id]);
        $pdo->prepare("DELETE FROM family_collection_media WHERE collection_type='family_memory' AND collection_id=?")->execute([$id]);
        $ok = $pdo->prepare('SELECT 1 FROM media WHERE id=?'); $ins = $pdo->prepare("INSERT INTO family_collection_media(collection_type, collection_id, media_id) VALUES('family_memory', ?, ?)");
        foreach (array_slice($media, 0, 40) as $m) { $ok->execute([$m]); if ($ok->fetchColumn()) { $ins->execute([$id, $m]); } $ok->closeCursor(); }
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e instanceof RuntimeException ? new LcndaBadInput($e->getMessage()) : $e; }
    return ['id' => 'm' . $id];
}

/** les anciens éléments des Trésors (recettes, chansons, souvenirs des sens) passent dans la Mémoire familiale, une fois */
function tresor_mem_migrate(PDO $pdo): int
{
    tresors_ensure($pdo); tresor_mem_ensure($pdo);
    $st = $pdo->query("SELECT * FROM tresor_items WHERE kind IN ('recipe','song','sense') ORDER BY id"); $rows = $st->fetchAll(PDO::FETCH_ASSOC); $st->closeCursor();
    $n = 0;
    foreach ($rows as $r) {
        $d = json_decode((string) $r['data_json'], true); if (!is_array($d)) { $d = []; }
        if (!isset($d['from']) && $r['person_id'] !== null) { $d['from'] = (string) $r['person_id']; }
        tresor_mem_save($pdo, ['kind' => $r['kind'], 'title' => (string) $r['title'] !== '' ? (string) $r['title'] : 'Sans titre', 'body' => (string) $r['body'], 'data' => $d]);
        $pdo->prepare('DELETE FROM tresor_items WHERE id=?')->execute([(int) $r['id']]); $n++;
    }
    return $n;
}

function tresor_mem_list(PDO $pdo, string $kind, int $personId = 0): array
{
    if (!tresor_kiosk()) { tresor_mem_migrate($pdo); } // en consultation, une lecture n'écrit rien
    else { tresor_mem_ensure($pdo); }
    $sql = 'SELECT * FROM family_memories WHERE kind' . ($kind !== '' ? '=?' : " IN ('recipe','song','sense')"); $args = $kind !== '' ? [$kind] : [];
    if ($personId > 0) { $sql .= ' AND id IN (SELECT memory_id FROM family_memory_people WHERE person_id=?)'; $args[] = $personId; }
    $st = $pdo->prepare($sql . ' ORDER BY updated_at DESC, id DESC LIMIT 2000'); $st->execute($args);
    return array_map(static fn(array $m) => tresor_mem_item($pdo, $m), $st->fetchAll(PDO::FETCH_ASSOC));
}

/**
 * ↶ Les éléments supprimés gardés de côté (24 h) pour « ↶ Annuler » : les lignes de chaque table, copiées telles quelles côté
 * serveur (une lettre scellée ne repasse donc jamais par l'écran). $parts : [[table, colonne ou condition, valeur]].
 */
function tresor_trash_ensure(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS tresor_trash (token TEXT PRIMARY KEY, what TEXT NOT NULL, rows_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    $pdo->exec("DELETE FROM tresor_trash WHERE created_at < datetime('now', '-1 day')");
}
function tresor_trash_keep(PDO $pdo, string $what, array $parts): string
{
    tresor_trash_ensure($pdo);
    $rows = [];
    foreach ($parts as [$table, $col, $val]) {
        if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name=" . $pdo->quote($table))->fetchColumn()) { continue; }
        $st = $pdo->prepare("SELECT * FROM {$table} WHERE {$col}=?"); $st->execute([$val]);
        $rows[$table] = $st->fetchAll(PDO::FETCH_ASSOC);
    }
    $token = bin2hex(random_bytes(12));
    $pdo->prepare('INSERT INTO tresor_trash(token, what, rows_json) VALUES(?,?,?)')->execute([$token, $what, json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
    return $token;
}
function tresor_trash_restore(PDO $pdo, string $token): array
{
    tresor_trash_ensure($pdo);
    $st = $pdo->prepare('SELECT rows_json FROM tresor_trash WHERE token=?'); $st->execute([$token]); $json = $st->fetchColumn(); $st->closeCursor();
    if ($json === false) { return ['ok' => true, 'already' => true]; }
    $rows = json_decode((string) $json, true) ?: [];
    $pdo->beginTransaction();
    try {
        foreach ($rows as $table => $list) {
            if (!preg_match('/^[a-z_]+$/', (string) $table)) { continue; }
            foreach ($list as $r) {
                $cols = array_keys($r); if (!$cols || array_filter($cols, static fn($c) => !preg_match('/^[a-z_0-9]+$/', (string) $c))) { continue; }
                $pdo->prepare("INSERT OR IGNORE INTO {$table}(" . implode(',', $cols) . ') VALUES(' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($r));
            }
        }
        $pdo->prepare('DELETE FROM tresor_trash WHERE token=?')->execute([$token]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['ok' => true];
}

function tresors_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        // 🏠 les calculs en plus du tableau de bord (lib/tableau_de_bord_plus.php), en attendant une action à eux dans api.php
        if (!$isWrite && $action === 'tresors' && isset($_GET['dash'])) {
            require_once __DIR__ . '/tableau_de_bord_plus.php';
            dashplus_dispatch($pdo, (string) $_GET['dash']);
        }
        if (!$isWrite && $action === 'tresors') {
            $kind = (string) ($_GET['kind'] ?? ''); if ($kind !== '' && !in_array($kind, TRESOR_KINDS, true)) { $kind = '-'; }
            $hid = tresor_hidden_people($pdo);
            json_response(['items' => array_values(array_filter(tresors_list($pdo, $kind, safe_int($_GET['person_id'] ?? 0)), static fn($it) => !isset($hid[(int) ($it['person_id'] ?? 0)]) && !(!empty($it['sealed']) && tresor_kiosk()) && !(tresor_kiosk() && in_array($it['kind'], TRESOR_KIOSK_HIDDEN, true))))]); // consultation (et invités du réseau local, kiosk_state) : ni secrets ni enfants d'aujourd'hui // consultation : une lettre scellée (capsule temporelle) reste invisible
        }
        if (!$isWrite && $action === 'tresor_tree') {
            // 🐘 l'arbre entier (200 000 fiches : 7 s, 130 Mo) : gardé déjà encodé tant que les tables lues ne changent pas ;
            // le mode consultation, l'année (« vivant probable » : moins de 100 ans) et les modules chargés comptent
            $kioskOn = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
            json_response_encoded(calc_cached($pdo, 'tresor_tree' . ($kioskOn ? '_kiosk' : ''), ['persons', 'media', 'places', 'families', 'family_children', 'events', 'event_types', 'so_imports', 'items'],
                [$kioskOn, date_ici('Y'), $_GET['death_cutoff_year'] ?? '', 'cause1', function_exists('so2_respect_ids'), function_exists('so3_respect_ids'), function_exists('so7_respect_ids'), function_exists('person_select')],
                static function () use ($pdo): string { if (function_exists('memory_for_persons')) { memory_for_persons($pdo, 5.5, 1024); } return json_encode(tresor_tree($pdo), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR); }));
        }
        if (!$isWrite && $action === 'tresor_media') { // les médias joints (lettres, souvenirs) : nom de fichier et sorte, pour les lire sur place
            $ids = array_slice(array_values(array_filter(array_map('intval', explode(',', (string) ($_GET['ids'] ?? ''))))), 0, 200); if (!$ids) { json_response(['media' => []]); }
            $st = $pdo->prepare('SELECT m.id, m.title, m.media_type, m.filename, m.thumbnail FROM media m WHERE m.id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')' . sealed_media_sql($pdo)); $st->execute($ids);
            json_response(['media' => $st->fetchAll(PDO::FETCH_ASSOC)]);
        }
        if (!$isWrite && $action === 'tresor_signatures') { // le mur des signatures : chaque zone marquée « signature » sur un document
            $hasType = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('media_tags') WHERE name='tag_type'")->fetchColumn();
            if (!$hasType) { json_response(['signatures' => []]); }
            $out = []; $hid = tresor_hidden_people($pdo); // consultation : ni vivants ni fiches confidentielles, ni lettres encore scellées
            foreach ($pdo->query("SELECT t.media_id, t.person_id, t.x, t.y, t.w, t.h, m.filename, m.date_text, m.title FROM media_tags t JOIN media m ON m.id=t.media_id WHERE t.tag_type='signature' AND m.media_type='image'" . sealed_media_sql($pdo) . " ORDER BY t.id LIMIT 3000") as $r) {
                if (isset($hid[(int) $r['person_id']])) { continue; }
                $out[] = ['media_id' => (int) $r['media_id'], 'person_id' => (int) $r['person_id'], 'x' => (float) $r['x'], 'y' => (float) $r['y'], 'w' => (float) $r['w'], 'h' => (float) $r['h'],
                    'filename' => (string) $r['filename'], 'title' => (string) $r['title'], 'year' => preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', (string) $r['date_text'] . ' ' . $r['title'], $m) ? (int) $m[1] : null];
            }
            json_response(['signatures' => $out]);
        }
        if (!$isWrite && $action === 'tresor_faces') { // le visage de la lignée, la mosaïque : les visages encadrés dans la visionneuse
            $hasType = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('media_tags') WHERE name='tag_type'")->fetchColumn();
            $out = []; $hid = tresor_hidden_people($pdo);
            foreach ($pdo->query('SELECT t.media_id, t.person_id, t.x, t.y, t.w, t.h, m.filename FROM media_tags t JOIN media m ON m.id=t.media_id WHERE m.media_type=\'image\' AND t.w>0 AND t.h>0' . ($hasType ? " AND COALESCE(t.tag_type,'person')<>'signature'" : '') . sealed_media_sql($pdo) . ' ORDER BY t.id LIMIT 5000') as $r) {
                if (isset($hid[(int) $r['person_id']])) { continue; }
                $out[] = ['media_id' => (int) $r['media_id'], 'person_id' => (int) $r['person_id'], 'x' => (float) $r['x'], 'y' => (float) $r['y'], 'w' => (float) $r['w'], 'h' => (float) $r['h'], 'filename' => (string) $r['filename']];
            }
            json_response(['faces' => $out]);
        }
        if (!$isWrite && $action === 'tresor_photos') { // 🃏 7 familles : les photos d'une personne (jointes à sa fiche, ou avec son visage encadré)
            $pid = safe_int($_GET['person_id'] ?? 0); if ($pid <= 0) { json_response(['photos' => []]); }
            if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
                $c = $pdo->prepare("SELECT 1 FROM persons WHERE id=? AND COALESCE(living_status,'')<>'living'" . ($hasPriv ? ' AND COALESCE(is_private,0)=0' : '')); $c->execute([$pid]); if (!$c->fetchColumn()) { json_response(['photos' => []]); } $c->closeCursor(); }
            $out = [];
            $st = $pdo->prepare("SELECT m.id, m.filename, m.thumbnail, m.title FROM media_links l JOIN media m ON m.id=l.media_id WHERE l.entity_type='person' AND l.entity_id=? AND m.media_type='image' ORDER BY l.position, m.id LIMIT 60"); $st->execute([$pid]);
            foreach ($st as $r) { $out[(int) $r['id']] = ['id' => (int) $r['id'], 'filename' => (string) $r['filename'], 'thumbnail' => (string) ($r['thumbnail'] ?: $r['filename']), 'title' => (string) $r['title'], 'face' => null]; }
            if ($pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='media_tags'")->fetchColumn()) {
                $st = $pdo->prepare("SELECT t.media_id, t.x, t.y, t.w, t.h, m.filename, m.thumbnail, m.title FROM media_tags t JOIN media m ON m.id=t.media_id WHERE t.person_id=? AND m.media_type='image' AND t.w>0 AND t.h>0 ORDER BY t.id LIMIT 60"); $st->execute([$pid]);
                foreach ($st as $r) { $id = (int) $r['media_id']; $out[$id] ??= ['id' => $id, 'filename' => (string) $r['filename'], 'thumbnail' => (string) ($r['thumbnail'] ?: $r['filename']), 'title' => (string) $r['title'], 'face' => null];
                    $out[$id]['face'] ??= ['x' => (float) $r['x'], 'y' => (float) $r['y'], 'w' => (float) $r['w'], 'h' => (float) $r['h']]; }
            }
            json_response(['photos' => array_values($out)]);
        }
        if (!$isWrite && $action === 'tresor_memories') {
            $kind = (string) ($_GET['kind'] ?? ''); if ($kind !== '' && !in_array($kind, TRESOR_MEM_KINDS, true)) { $kind = 'recipe'; }
            if ($kind === 'quote' && tresor_kiosk()) { json_response(['items' => []]); } // lot 32 : les phrases des vivants d'aujourd'hui, jamais en consultation
            json_response(['items' => tresor_mem_list($pdo, $kind, safe_int($_GET['person_id'] ?? 0))]);
        }
        if ($isWrite && $action === 'tresor_memory_write') {
            $op = (string) ($payload['op'] ?? '');
            if ($op === 'save') { json_response(tresor_mem_save($pdo, is_array($payload['item'] ?? null) ? $payload['item'] : [])); }
            if ($op === 'delete') { $mid = preg_match('/^m(\d+)$/', (string) ($payload['id'] ?? ''), $mm) ? (int) $mm[1] : 0; $k = $pdo->prepare('SELECT kind FROM family_memories WHERE id=?'); $k->execute([$mid]);
                if (!in_array($k->fetchColumn(), TRESOR_MEM_KINDS, true)) { throw new LcndaBadInput('Élément introuvable.'); } $k->closeCursor();
                $undo = tresor_trash_keep($pdo, 'memory', [['family_memories', 'id', $mid], ['family_memory_people', 'memory_id', $mid], ['label_links', "entity_type='family_memory' AND entity_id", $mid], ['family_collection_media', "collection_type='family_memory' AND collection_id", $mid]]);
                delete_family_memory($pdo, ['id' => $mid]); json_response(['ok' => true, 'undo' => $undo]); }
            if ($op === 'restore') { json_response(tresor_trash_restore($pdo, (string) ($payload['undo'] ?? ''))); }
            throw new LcndaBadInput('Opération inconnue.');
        }
        if ($isWrite && $action === 'tresor_write') {
            $op = (string) ($payload['op'] ?? '');
            if ($op === 'save') { json_response(tresor_save($pdo, is_array($payload['item'] ?? null) ? $payload['item'] : [])); }
            if ($op === 'link_media') { // un média tout juste enregistré (entretien, veillée) rangé dans les médias de la fiche
                $mid = (int) ($payload['media_id'] ?? 0); $pid = (int) ($payload['person_id'] ?? 0);
                $ok = $pdo->prepare('SELECT (SELECT 1 FROM media WHERE id=?) AND (SELECT 1 FROM persons WHERE id=?)'); $ok->execute([$mid, $pid]);
                if (!$ok->fetchColumn()) { throw new LcndaBadInput('Média ou fiche introuvable.'); } $ok->closeCursor();
                $has = $pdo->prepare("SELECT 1 FROM media_links WHERE media_id=? AND entity_type='person' AND entity_id=?"); $has->execute([$mid, $pid]);
                $linked = $has->fetchColumn(); $has->closeCursor(); if (!$linked) { $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?, 'person', ?, (SELECT COALESCE(MAX(position),0)+1 FROM media_links WHERE entity_type='person' AND entity_id=?))")->execute([$mid, $pid, $pid]); }
                json_response(['ok' => true]);
            }
            if ($op === 'delete') { tresors_ensure($pdo); $id = (int) ($payload['id'] ?? 0); $undo = tresor_trash_keep($pdo, 'item', [['tresor_items', 'id', $id]]);
                $pdo->prepare('DELETE FROM tresor_items WHERE id=?')->execute([$id]); json_response(['ok' => true, 'undo' => $undo]); }
            // ↶ Annuler une suppression : la ligne gardée de côté revient telle quelle (même numéro), sans repasser par l'écran
            if ($op === 'restore') { json_response(tresor_trash_restore($pdo, (string) ($payload['undo'] ?? ''))); }
            throw new LcndaBadInput('Opération inconnue.');
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 400);
    }
}
