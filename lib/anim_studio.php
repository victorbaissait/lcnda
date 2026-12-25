<?php
declare(strict_types=1);

/*
 * 🎞 Studio d'animation (maquette docs/design/studio-animation.html) — côté serveur :
 *  - les projets (anim_projects : titre, réglages et scènes en JSON), avec ↶ Annuler d'une suppression (restore) ;
 *  - les données des modèles : chaque personne avec sa naissance, son décès (année, lieu, coordonnées), ses parents,
 *    et ses événements placés (pour les migrations). Le dessin, l'animation et la vidéo se font dans le navigateur
 *    (assets/js/heritage-anim-*.js). En mode consultation : lecture seule, et les fiches confidentielles ne sortent pas.
 * Migration 110 (rejouable). Essai : tests/test-anim-studio.js.
 */

const ANIM_MAX_JSON = 2000000; // 2 Mo de réglages par projet, largement assez (les images et les sons restent dans les médias)

function anim_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    anim_install($pdo);
    $done = true;
}

/** migration 110 */
function anim_install(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS anim_projects (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL DEFAULT \'\', data TEXT NOT NULL DEFAULT \'{}\',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
}

function anim_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** GET anim_projects : la liste (sans les réglages) */
function anim_projects_list(PDO $pdo): array
{
    anim_ensure($pdo);
    $rows = $pdo->query('SELECT id, title, data, updated_at FROM anim_projects ORDER BY updated_at DESC, id DESC')->fetchAll(PDO::FETCH_ASSOC);
    return ['projects' => array_map(static function ($r) {
        $d = json_decode((string) $r['data'], true) ?: [];
        $sc = is_array($d['scenes'] ?? null) ? $d['scenes'] : [];
        $dur = 0.0; foreach ($sc as $s) { $dur += max(0, (float) ($s['dur'] ?? 0)); }
        return ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'scenes' => count($sc), 'seconds' => round($dur, 1), 'format' => (string) ($d['format'] ?? '16:9'), 'updated_at' => (string) $r['updated_at']];
    }, $rows)];
}

/** GET anim_project&id= */
function anim_project_get(PDO $pdo, int $id): array
{
    anim_ensure($pdo);
    $s = $pdo->prepare('SELECT * FROM anim_projects WHERE id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new RuntimeException('Projet introuvable (supprimé ?).'); }
    return ['project' => ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'data' => json_decode((string) $r['data'], true) ?: new stdClass(), 'updated_at' => (string) $r['updated_at'], 'rev' => vl_rev($pdo, 'anim_projects', $id)]];
}

/** les réglages d'un projet, nettoyés : un objet JSON, pas trop gros */
function anim_clean_data($data): string
{
    if (!is_array($data)) { throw new RuntimeException('Réglages du projet illisibles.'); }
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) { throw new RuntimeException('Réglages du projet illisibles.'); }
    if (strlen($json) > ANIM_MAX_JSON) { throw new RuntimeException('Projet trop gros : enlève des scènes ou des légendes.'); }
    return $json;
}

/** POST save_anim_project {id?, title, data} → {id} */
function save_anim_project(PDO $pdo, array $data): array
{
    anim_ensure($pdo);
    $title = mb_substr(trim(safe_text((string) ($data['title'] ?? ''))), 0, 200) ?: 'Film sans titre';
    $json = anim_clean_data($data['data'] ?? []);
    $id = safe_int($data['id'] ?? 0);
    $kept = vl_check($pdo, 'anim_projects', $id, $data);
    if ($id) {
        $s = $pdo->prepare('UPDATE anim_projects SET title=?, data=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$title, $json, $id]);
        if (!$s->rowCount()) { throw new RuntimeException('Projet introuvable (supprimé ?).'); }
    } else {
        $pdo->prepare('INSERT INTO anim_projects(title, data) VALUES(?, ?)')->execute([$title, $json]);
        $id = (int) $pdo->lastInsertId();
    }
    return ['id' => $id, 'rev' => vl_rev($pdo, 'anim_projects', $id), 'kept' => $kept, 'rev_avant' => $GLOBALS['vl_avant'] ?? ''];
}

/** POST rename_anim_project {id, title} */
function rename_anim_project(PDO $pdo, array $data): array
{
    anim_ensure($pdo);
    $title = mb_substr(trim(safe_text((string) ($data['title'] ?? ''))), 0, 200);
    if ($title === '') { throw new RuntimeException('Donne un nom au film.'); }
    $avant = vl_rev($pdo, 'anim_projects', safe_int($data['id'] ?? 0));
    $s = $pdo->prepare('UPDATE anim_projects SET title=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$title, safe_int($data['id'] ?? 0)]);
    if (!$s->rowCount()) { throw new RuntimeException('Projet introuvable (supprimé ?).'); }
    return ['ok' => true, 'rev_avant' => $avant, 'rev' => vl_rev($pdo, 'anim_projects', safe_int($data['id'] ?? 0))];
}

/** POST delete_anim_project {id} → {row} (pour ↶ Annuler) */
function delete_anim_project(PDO $pdo, array $data): array
{
    anim_ensure($pdo);
    $id = safe_int($data['id'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM anim_projects WHERE id=?'); $s->execute([$id]);
    $row = $s->fetch(PDO::FETCH_ASSOC);
    if (!$row) { throw new RuntimeException('Projet introuvable (déjà supprimé ?).'); }
    $pdo->prepare('DELETE FROM anim_projects WHERE id=?')->execute([$id]);
    return ['row' => $row];
}

/** POST restore_anim_project {row} */
function restore_anim_project(PDO $pdo, array $data): array
{
    anim_ensure($pdo);
    $r = is_array($data['row'] ?? null) ? $data['row'] : [];
    $id = safe_int($r['id'] ?? 0);
    if (!$id) { throw new RuntimeException('Rien à remettre.'); }
    $json = anim_clean_data(json_decode((string) ($r['data'] ?? '{}'), true) ?: []);
    $pdo->prepare('INSERT OR REPLACE INTO anim_projects(id, title, data, created_at, updated_at) VALUES(?,?,?,?,?)')
        ->execute([$id, mb_substr(safe_text((string) ($r['title'] ?? '')), 0, 200), $json, (string) ($r['created_at'] ?? date('Y-m-d H:i:s')), (string) ($r['updated_at'] ?? date('Y-m-d H:i:s'))]);
    return ['id' => $id];
}

/**
 * GET anim_people : ce que les modèles animent.
 *  people : [{id, f (prénom), l (nom), g (m/f/u), by, dy (années), bp, dp (lieu id), fa, mo (parents)}]
 *  places : {id: [nom, lat, lon]}
 *  events : [[person_id, année, sorte, lieu id]] — les événements datés et placés (naissance, baptême, mariage, résidence, décès…)
 *  couples : [[personne, personne, année, lieu id]] — les mariages ; bt, dt : les dates écrites (« vers 1750 ») ; occ : le premier métier
 *  share=1 (le Studio : un film sort de l'app), ou un invité : une personne vivante ou confidentielle garde sa place dans l'arbre, sans nom,
 *  date, lieu, métier ni événement (elle n'est donc comptée nulle part) ; les événements d'un couple dont l'un est caché partent aussi.
 */
function anim_people(PDO $pdo): array
{
    require_once __DIR__ . '/diagram_bulle.php'; require_once __DIR__ . '/visibilite.php';
    $mask = !empty($_GET['share']) || !dbl_viewer_is_owner() ? vis_guest_hidden_ids($pdo) : [];
    $kiosk = anim_kiosk();
    // tout ce qui part d'ici finit dans une image ou un film : un acte ou un lieu confidentiel n'y est ni nommé ni compté (les vues temporaires des exports ; rien n'est écrit)
    if (!private_events_shadow($pdo) || !vis_shadow($pdo, true, false)) { throw new RuntimeException('Les éléments confidentiels n’ont pas pu être retirés : rien n’a été compté.'); }
    $hide = $kiosk ? ' AND COALESCE(p.is_private,0)=0' : '';
    $types = [];
    foreach ($pdo->query('SELECT id, slug, gedcom_tag FROM event_types') as $t) { $types[(int) $t['id']] = strtolower((string) ($t['slug'] ?: $t['gedcom_tag'])); }
    $isB = static fn($s) => in_array($s, ['birth', 'birt', 'naissance', 'baptism', 'bapm', 'chr', 'bapteme', 'baptême'], true);
    $isD = static fn($s) => in_array($s, ['death', 'deat', 'deces', 'décès', 'burial', 'buri', 'inhumation', 'sepulture'], true);
    $people = [];
    foreach ($pdo->query("SELECT p.id, p.first_name, p.last_name, p.gender FROM persons p WHERE p.kind<>'animal'$hide") as $p) {
        $people[(int) $p['id']] = ['id' => (int) $p['id'], 'f' => (string) $p['first_name'], 'l' => (string) $p['last_name'], 'g' => $p['gender'] === 'male' ? 'm' : ($p['gender'] === 'female' ? 'f' : 'u'), 'by' => null, 'dy' => null, 'bp' => null, 'dp' => null, 'fa' => null, 'mo' => null, 'bt' => '', 'dt' => '', 'occ' => ''];
        if ($h = $mask[(int) $p['id']] ?? '') { $people[(int) $p['id']] = ['f' => i18n_t($h === 'private' ? 'Fiche confidentielle' : 'Personne vivante'), 'l' => ''] + $people[(int) $p['id']]; }
    }
    $events = []; $placeIds = [];
    // le métier : le premier événement « profession » (son titre ou sa description)
    foreach ($pdo->query("SELECT e.person_id, COALESCE(NULLIF(TRIM(e.title),''), NULLIF(TRIM(e.description),''), '') AS o, t.slug FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.slug IN ('occupation','profession','metier','métier') ORDER BY COALESCE(e.year, 9999), e.id") as $r) {
        $pid = (int) $r['person_id']; if (isset($people[$pid]) && !isset($mask[$pid]) && $people[$pid]['occ'] === '' && $r['o'] !== '') { $people[$pid]['occ'] = mb_substr((string) $r['o'], 0, 80); }
    }
    $q = $pdo->query("SELECT e.person_id, e.family_id, e.event_type_id, e.year, e.place_id, e.date_text FROM events e WHERE e.year IS NOT NULL AND e.year > 0 ORDER BY e.year, e.id");
    $couples = [];
    $partners = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $partners[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    foreach ($q as $e) {
        $slug = $types[(int) $e['event_type_id']] ?? 'event';
        $year = (int) $e['year']; $pl = $e['place_id'] !== null ? (int) $e['place_id'] : null;
        $who = $e['person_id'] !== null ? [(int) $e['person_id']] : ($partners[(int) $e['family_id']] ?? []);
        if ($mask && array_intersect_key($mask, array_flip($who))) { continue; }
        if ($e['family_id'] !== null && preg_match('/^(marr|mari)/', $slug) && count($who) === 2 && isset($people[$who[0]], $people[$who[1]])) { $couples[] = [$who[0], $who[1], $year, $pl]; } // les couples mariés (cordes, distances)
        foreach ($who as $pid) {
            if (!isset($people[$pid])) { continue; }
            $real = in_array($slug, ['birth', 'birt', 'naissance', 'death', 'deat', 'deces', 'décès'], true); // la vraie naissance (le vrai décès) passe avant le baptême (l'inhumation)
            if ($isB($slug) && ($people[$pid]['by'] === null || ($real && empty($people[$pid]['_b'])))) { $people[$pid]['by'] = $year; $people[$pid]['_b'] = $real; $people[$pid]['bt'] = mb_substr((string) $e['date_text'], 0, 60); if ($pl) { $people[$pid]['bp'] = $pl; } }
            if ($isD($slug) && ($people[$pid]['dy'] === null || ($real && empty($people[$pid]['_d'])))) { $people[$pid]['dy'] = $year; $people[$pid]['_d'] = $real; $people[$pid]['dt'] = mb_substr((string) $e['date_text'], 0, 60); if ($pl) { $people[$pid]['dp'] = $pl; } }
            if ($pl) { $events[] = [$pid, $year, $slug, $pl]; $placeIds[$pl] = true; }
        }
    }
    foreach ($people as $p) { if ($p['bp']) { $placeIds[$p['bp']] = true; } if ($p['dp']) { $placeIds[$p['dp']] = true; } }
    // les parents : le même père et la même mère que partout (lib/filiation.php)
    require_once __DIR__ . '/filiation.php';
    foreach (filiation_parents($pdo) as $c => [$fa, $mo]) {
        if (!isset($people[$c])) { continue; }
        if (isset($people[$fa])) { $people[$c]['fa'] = $fa; } if (isset($people[$mo])) { $people[$c]['mo'] = $mo; }
    }
    $places = [];
    if ($placeIds) {
        $ids = array_keys($placeIds);
        foreach (array_chunk($ids, 500) as $chunk) {
            $s = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')'); $s->execute($chunk);
            foreach ($s as $pl) {
                $lat = $pl['latitude'] !== null ? (float) $pl['latitude'] : null; $lon = $pl['longitude'] !== null ? (float) $pl['longitude'] : null;
                if ($lat !== null && $lon !== null && abs($lat) < 1e-9 && abs($lon) < 1e-9) { $lat = $lon = null; }
                $places[(int) $pl['id']] = [mb_substr((string) $pl['name'], 0, 120), $lat, $lon];
            }
        }
    }
    $root = 0;
    try { $root = (int) ($pdo->query('SELECT id FROM persons WHERE is_start=1' . ($kiosk ? ' AND COALESCE(is_private,0)=0' : '') . ' ORDER BY id LIMIT 1')->fetchColumn() ?: 0); } catch (Throwable $_) {}
    $people = array_map(static function ($p) { unset($p['_b'], $p['_d']); return $p; }, $people);
    return ['people' => array_values($people), 'places' => (object) $places, 'events' => $events, 'couples' => $couples, 'root' => $root];
}
