<?php
declare(strict_types=1);

/**
 * 🕵️ Enquêtes : ce qui s'ajoute aux enquêtes (assets/js/app-enquetes.js).
 * - ✅ conclusion d'une enquête : conclusion écrite, argument de preuve, pistes retenues comme sources (table investigation_extras) ;
 * - ⏱ temps passé : chronomètre par enquête (secondes cumulées + départ en cours) ;
 * - 🚫 recherches négatives : « rien trouvé » avec la cote, les années parcourues, la date (table investigation_negatives),
 *   et l'avertissement « déjà parcouru » avant de refaire le même registre ;
 * - 🧩 pistes en colonnes : changer l'état d'une piste sans toucher au reste ;
 * - ↶ Annuler : un dossier de pièces supprimé, un média retiré d'une piste, une recherche négative supprimée ;
 * - ⧉ dupliquer une enquête (question, personnes, pistes ; pas les pièces) ;
 * - 📎 pièces jointes d'une recherche négative : des images de l'app (table investigation_negative_media : seul le lien,
 *   le média reste dans l'app quand la recherche est supprimée) et un dossier de l'ordinateur (colonne folder_path : le chemin
 *   seulement, rien n'est copié ; ouvert par l'app de bureau, electron/preload.js openFolder).
 * - 🧩 page d'une enquête à la carte (assets/js/heritage-enquete-perso.js) : blocs (ordre, largeur, plié, caché), cadres à soi,
 *   boutons du haut, apparence, état des documents, états des pistes, champs en plus des pistes (dépôt, cote, coût, demandée le,
 *   réponse attendue le → un rappel sur la piste), filtres gardés, blocs imprimés : un texte JSON (colonne perso de investigation_extras) ;
 *   cotes d'archives retrouvées dans les sources de la base ; un document devenu source.
 * GET api.php?action=enquetes_plus&op=…, POST action=enquetes_plus {op, …}. Tables créées à la première utilisation.
 * - 🧩 blocs automatiques de la page (op blocks : arbre, frise, homonymes, ADN, contexte, carte, besoins, temps par semaine…) : lib/enquete_blocs.php.
 * Essais : tests/test-audit-enquetes.js, tests/test-enquete-perso.js, tests/test-enquete-blocs.js
 */

function enqp_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_extras (investigation_id INTEGER PRIMARY KEY, conclusion TEXT NOT NULL DEFAULT '', proof TEXT NOT NULL DEFAULT '',
        kept_item_ids TEXT NOT NULL DEFAULT '', concluded_at TEXT NOT NULL DEFAULT '', seconds INTEGER NOT NULL DEFAULT 0, chrono_started TEXT NOT NULL DEFAULT '',
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP, perso TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_negatives (id INTEGER PRIMARY KEY AUTOINCREMENT, investigation_id INTEGER NOT NULL, repository TEXT NOT NULL DEFAULT '',
        cote TEXT NOT NULL DEFAULT '', year_from INTEGER NOT NULL DEFAULT 0, year_to INTEGER NOT NULL DEFAULT 0, searched_on TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_inv_neg ON investigation_negatives(investigation_id)");
    // 📎 pièces jointes : les images (liens vers la table media) et un dossier de l'ordinateur (le chemin seulement)
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_negative_media (negative_id INTEGER NOT NULL, media_id INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(negative_id, media_id))");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_inv_neg_media ON investigation_negative_media(media_id)");
    $cols = array_column($pdo->query('PRAGMA table_info(investigation_negatives)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('folder_path', $cols, true)) { $pdo->exec("ALTER TABLE investigation_negatives ADD COLUMN folder_path TEXT NOT NULL DEFAULT ''"); }
    // 🧩 la page à la carte : un texte JSON par enquête (heritage-enquete-perso.js)
    $cols = array_column($pdo->query('PRAGMA table_info(investigation_extras)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('perso', $cols, true)) { $pdo->exec("ALTER TABLE investigation_extras ADD COLUMN perso TEXT NOT NULL DEFAULT ''"); }
    $done = true;
}

function enqp_inv_exists(PDO $pdo, int $id): bool
{
    $s = $pdo->prepare('SELECT 1 FROM investigations WHERE id=?'); $s->execute([$id]); return (bool) $s->fetchColumn();
}

function enqp_extras(PDO $pdo, int $id): array
{
    enqp_ensure($pdo);
    $s = $pdo->prepare('SELECT * FROM investigation_extras WHERE investigation_id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC) ?: ['investigation_id' => $id, 'conclusion' => '', 'proof' => '', 'kept_item_ids' => '', 'concluded_at' => '', 'seconds' => 0, 'chrono_started' => ''];
    $r['seconds'] = (int) $r['seconds'];
    $r['perso'] = enqp_perso_decode((string) ($r['perso'] ?? ''));
    $r['kept_item_ids'] = array_values(array_filter(array_map('intval', explode(',', (string) $r['kept_item_ids']))));
    $r['running'] = $r['chrono_started'] !== '';
    $r['elapsed'] = $r['seconds'] + ($r['running'] ? max(0, time() - (int) strtotime((string) $r['chrono_started'])) : 0);
    return $r;
}

function enqp_upsert(PDO $pdo, int $id, array $set): void
{
    enqp_ensure($pdo);
    $pdo->prepare('INSERT OR IGNORE INTO investigation_extras(investigation_id) VALUES(?)')->execute([$id]);
    $cols = []; $vals = [];
    foreach ($set as $k => $v) { $cols[] = "$k=?"; $vals[] = $v; }
    $vals[] = $id;
    $pdo->prepare('UPDATE investigation_extras SET ' . implode(',', $cols) . ',updated_at=CURRENT_TIMESTAMP WHERE investigation_id=?')->execute($vals);
}

/* ── 🧩 la page à la carte ── */
function enqp_perso_decode(string $json)
{
    if ($json === '') { return new stdClass(); }
    $v = json_decode($json, true);
    return is_array($v) && $v ? $v : new stdClass();
}

function enqp_perso(PDO $pdo, int $id): array
{
    $v = enqp_extras($pdo, $id)['perso'];
    return is_array($v) ? $v : [];
}

function enqp_perso_store(PDO $pdo, int $id, array $perso): void
{
    $json = $perso ? json_encode($perso, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : '';
    if ($json === false) { throw new RuntimeException('Réglages illisibles.'); }
    if (strlen($json) > 400000) { throw new RuntimeException('Trop de contenu dans les cadres de cette enquête.'); }
    enqp_upsert($pdo, $id, ['perso' => $json]);
}

/** une date AAAA-MM-JJ, ou rien */
function enqp_ymd($v): string
{
    $v = trim((string) $v);
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
}

/** les champs en plus d'une piste, propres */
function enqp_item_fields(array $f): array
{
    $t = static fn($k, $n = 200) => mb_substr(trim((string) ($f[$k] ?? '')), 0, $n);
    $out = ['depot' => $t('depot'), 'cote' => $t('cote', 120), 'cost' => $t('cost', 40), 'asked' => enqp_ymd($f['asked'] ?? ''), 'due' => enqp_ymd($f['due'] ?? ''),
        'place_id' => max(0, (int) ($f['place_id'] ?? 0)), 'place' => $t('place'), 'answered' => !empty($f['answered']) ? 1 : 0];
    if (isset($f['st'])) { $out['st'] = mb_substr(preg_replace('/[^a-z0-9_]/', '', strtolower((string) $f['st'])) ?? '', 0, 40); }
    return array_filter($out, static fn($v) => $v !== '' && $v !== 0);
}

/** 🗺 les lieux des pistes (pour la vue « Carte ») : celui choisi dans les champs de la piste, sinon celui de l'événement relié */
function enqp_item_places(PDO $pdo, int $id): array
{
    $out = [];
    try {
        $perso = enqp_perso($pdo, $id); $want = [];
        foreach ((array) ($perso['items'] ?? []) as $iid => $f) { if (is_array($f) && (int) ($f['place_id'] ?? 0) > 0) { $want[(int) $iid] = (int) $f['place_id']; } }
        $s = $pdo->prepare('SELECT ii.id, e.place_id FROM investigation_items ii JOIN events e ON e.id=ii.linked_event_id WHERE ii.investigation_id=? AND ii.linked_event_id>0 AND e.place_id IS NOT NULL'); $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if (!isset($want[(int) $r['id']])) { $want[(int) $r['id']] = (int) $r['place_id']; } }
        if (!$want) { return []; }
        $pl = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE id=?');
        foreach ($want as $iid => $pid) {
            $pl->execute([$pid]); $r = $pl->fetch(PDO::FETCH_ASSOC);
            if ($r && $r['latitude'] !== null && $r['longitude'] !== null && $r['latitude'] !== '' ) { $out[$iid] = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'lat' => (float) $r['latitude'], 'lon' => (float) $r['longitude']]; }
        }
    } catch (Throwable $_) { return []; }
    return $out;
}

/** les cotes : la source de la base qui porte cette cote (et son service d'archives) */
function enqp_cote_lookup(PDO $pdo, array $cotes): array
{
    $cotes = array_slice(array_values(array_unique(array_filter(array_map(static fn($c) => mb_substr(trim((string) $c), 0, 80), $cotes)))), 0, 60);
    if (!$cotes) { return []; }
    $cols = array_column($pdo->query('PRAGMA table_info(sources)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $hasCote = in_array('archive_cote', $cols, true); $hasSvc = in_array('archive_service_id', $cols, true);
    $hasSvcT = (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='archive_services'")->fetchColumn();
    $rows = $pdo->query('SELECT id, title, publication, text' . ($hasCote ? ', archive_cote' : '') . ($hasSvc ? ', archive_service_id' : '') . ' FROM sources ORDER BY id DESC LIMIT 20000')->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($cotes as $c) {
        $k = enqp_cote_key($c); if (strlen($k) < 2) { continue; }
        // 🏷 sa fiche d'abord (lib/cotes.php) : son nom, son dépôt, sa source, son recueil, sa clé (« GR 2 C 14 » = « gr2c14 »)
        require_once __DIR__ . '/cotes.php';
        $rec = cote_find($pdo, $k);
        if ($rec) {
            $o = cote_out($pdo, $rec);
            $out[$c] = ['record' => ['id' => $o['id'], 'cote' => $o['cote'], 'title' => $o['title'], 'url' => $o['url'], 'state' => $o['state'], 'recueil_id' => $o['recueil_id'], 'recueil' => $o['recueil']],
                'source' => $o['source_id'] ? ['id' => $o['source_id'], 'title' => $o['source']] : null, 'service' => $o['archive_service_id'] ? ['id' => $o['archive_service_id'], 'name' => $o['service']] : null];
            continue;
        }
        $hit = null;
        foreach ($rows as $r) {
            $own = $hasCote ? enqp_cote_key((string) $r['archive_cote']) : '';
            if ($own !== '' && $own === $k) { $hit = $r; break; }
        }
        if (!$hit) {
            $chars = preg_split('//u', (string) preg_replace('/\s+/u', '', mb_strtolower($c)), -1, PREG_SPLIT_NO_EMPTY) ?: [];
            $re = '/(^|[^a-z0-9])' . implode('\s*', array_map(static fn($ch) => preg_quote($ch, '/'), $chars)) . '($|[^a-z0-9])/u';
            foreach ($rows as $r) { if (@preg_match($re, mb_strtolower($r['title'] . ' ' . $r['publication'] . ' ' . $r['text']))) { $hit = $r; break; } }
        }
        if (!$hit) { $car = cote_carriers($pdo, [$k]); if ($car['recueil']) { $out[$c] = ['source' => null, 'service' => null, 'recueil' => $car['recueil']]; } continue; } // 📚 un recueil qui a cette cote pour référence
        $svc = null;
        if ($hasSvc && $hasSvcT && !empty($hit['archive_service_id'])) { $s = $pdo->prepare('SELECT id, name, short_name FROM archive_services WHERE id=?'); $s->execute([(int) $hit['archive_service_id']]); $svc = $s->fetch(PDO::FETCH_ASSOC) ?: null; }
        $out[$c] = ['source' => ['id' => (int) $hit['id'], 'title' => (string) $hit['title']], 'service' => $svc ? ['id' => (int) $svc['id'], 'name' => (string) ($svc['short_name'] ?: $svc['name'])] : null];
    }
    return $out;
}

/** la cote « AD19 - 4 E 272/12 » et « ad 19 4e272/12 » sont la même : lettres et chiffres seulement, en minuscules */
function enqp_cote_key(string $s): string
{
    $s = mb_strtolower(trim($s));
    if (function_exists('iconv')) { $t = @iconv('UTF-8', 'ASCII//TRANSLIT', $s); if ($t !== false) { $s = $t; } }
    return preg_replace('/[^a-z0-9]+/', '', $s) ?? '';
}

function enqp_negatives(PDO $pdo, int $id): array
{
    enqp_ensure($pdo);
    $s = $pdo->prepare('SELECT * FROM investigation_negatives WHERE investigation_id=? ORDER BY searched_on DESC, id DESC'); $s->execute([$id]);
    return array_map(static fn($r) => ['id' => (int) $r['id'], 'investigation_id' => (int) $r['investigation_id'], 'repository' => $r['repository'], 'cote' => $r['cote'],
        'year_from' => (int) $r['year_from'], 'year_to' => (int) $r['year_to'], 'searched_on' => $r['searched_on'], 'note' => $r['note'], 'created_at' => $r['created_at'],
        'folder_path' => (string) ($r['folder_path'] ?? ''), 'media' => enqp_negative_media($pdo, (int) $r['id'])], $s->fetchAll(PDO::FETCH_ASSOC));
}

/** 📎 les images jointes à une recherche négative (seulement celles encore dans l'app), dans l'ordre choisi */
function enqp_negative_media(PDO $pdo, int $nid): array
{
    $s = $pdo->prepare('SELECT m.* FROM investigation_negative_media l JOIN media m ON m.id=l.media_id WHERE l.negative_id=? ORDER BY l.position, l.media_id'); $s->execute([$nid]);
    return array_map(static fn($m) => ['id' => (int) $m['id']] + $m, $s->fetchAll(PDO::FETCH_ASSOC));
}

/** 📎 remplace les images jointes (des médias de l'app qui existent ; au plus 200) */
function enqp_set_negative_media(PDO $pdo, int $nid, array $ids): void
{
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', $ids), static fn($x) => $x > 0))), 0, 200);
    $pdo->prepare('DELETE FROM investigation_negative_media WHERE negative_id=?')->execute([$nid]);
    $ok = $pdo->prepare('SELECT 1 FROM media WHERE id=?');
    $ins = $pdo->prepare('INSERT OR IGNORE INTO investigation_negative_media(negative_id, media_id, position) VALUES(?,?,?)');
    foreach ($ids as $i => $mid) { $ok->execute([$mid]); if ($ok->fetchColumn()) { $ins->execute([$nid, $mid, $i]); } }
}

/** 📁 le chemin d'un dossier de l'ordinateur (texte seulement : l'app de bureau vérifie que c'est bien un dossier avant de l'ouvrir) */
function enqp_folder_path($v): string
{
    $p = trim(str_replace(["\0", "\r", "\n"], '', (string) $v));
    return mb_substr($p, 0, 1000);
}

/** ⚠️ déjà parcouru ? même cote (lettres et chiffres) et des années qui se recouvrent, dans n'importe quelle enquête */
function enqp_check_negative(PDO $pdo, array $q): array
{
    enqp_ensure($pdo);
    $key = enqp_cote_key((string) ($q['cote'] ?? ''));
    if ($key === '') { return ['matches' => []]; }
    $from = safe_int($q['year_from'] ?? 0); $to = safe_int($q['year_to'] ?? 0); if ($to && $from > $to) { [$from, $to] = [$to, $from]; }
    $except = safe_int($q['except'] ?? 0);
    $rows = $pdo->query("SELECT n.*, i.title AS investigation_title FROM investigation_negatives n LEFT JOIN investigations i ON i.id=n.investigation_id ORDER BY n.searched_on DESC, n.id DESC")->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $r) {
        if ((int) $r['id'] === $except || enqp_cote_key((string) $r['cote']) !== $key) { continue; }
        $a = (int) $r['year_from']; $b = (int) $r['year_to'] ?: $a;
        $overlap = !$from || !$a || (max($from, $a) <= min($to ?: $from, $b ?: $a));
        if (!$overlap) { continue; }
        $out[] = ['id' => (int) $r['id'], 'investigation_id' => (int) $r['investigation_id'], 'investigation_title' => (string) ($r['investigation_title'] ?? ''), 'repository' => $r['repository'], 'cote' => $r['cote'],
            'year_from' => $a, 'year_to' => (int) $r['year_to'], 'searched_on' => $r['searched_on']];
    }
    return ['matches' => $out];
}

function enqp_get(PDO $pdo, array $q): array
{
    enqp_ensure($pdo);
    $op = (string) ($q['op'] ?? '');
    if ($op === 'detail') { $id = safe_int($q['id'] ?? 0); return ['extras' => enqp_extras($pdo, $id), 'negatives' => enqp_negatives($pdo, $id), 'places' => (object) enqp_item_places($pdo, $id)]; }
    if ($op === 'check_negative') { return enqp_check_negative($pdo, $q); }
    if ($op === 'blocks') { require_once __DIR__ . '/enquete_blocs.php'; return enqb_blocks($pdo, $q); } // 🧩 les blocs automatiques de la page (lib/enquete_blocs.php)
    if (in_array($op, ['cote_get', 'cotes_list', 'cotes_known'], true)) { require_once __DIR__ . '/cotes.php'; return match ($op) { 'cote_get' => cote_get($pdo, $q), 'cotes_list' => cotes_list($pdo), 'cotes_known' => ['known' => (object) cotes_known($pdo)] }; } // 🏷 lib/cotes.php
    if ($op === 'cotes') { $c = $q['cotes'] ?? ''; return ['found' => (object) enqp_cote_lookup($pdo, is_array($c) ? $c : explode('|', (string) $c))]; }
    if ($op === 'pistes') { return enqp_pistes($pdo, $q); } // 📌 toutes les pistes de toutes les enquêtes (Enquêtes → 📌 Pistes)
    if ($op === 'times') { // le temps passé de chaque enquête (la liste)
        $out = [];
        foreach ($pdo->query('SELECT investigation_id FROM investigation_extras')->fetchAll(PDO::FETCH_COLUMN) as $id) { $e = enqp_extras($pdo, (int) $id); $out[(int) $id] = ['elapsed' => $e['elapsed'], 'running' => $e['running'], 'concluded' => $e['conclusion'] !== '']; }
        return ['times' => (object) $out];
    }
    throw new RuntimeException('Demande inconnue.');
}

/**
 * 📌 Enquêtes → Pistes : toutes les pistes (« Pistes, liens et sources ») de toutes les enquêtes, en une liste.
 * « Fait » = explorée ou fermée (impasse) ; « non fait » = à explorer ou en cours. Par défaut : non faites d'abord, puis les plus récentes.
 * Filtres : q (titre, note, lien, enquête), state (todo | done), kind, investigation_id, person_id (la personne de l'enquête ou reliée à la piste) ;
 * sort : '' | date_desc | date_asc | alpha_asc | alpha_desc | enquete. Une seule requête (les personnes reliées en group_concat), 500 lignes au plus.
 * Mode consultation : rien des enquêtes d'une personne vivante ou confidentielle, ni ces personnes dans les pastilles.
 */
function enqp_pistes(PDO $pdo, array $q): array
{
    if (function_exists('ensure_investigation_item_persons')) { ensure_investigation_item_persons($pdo); }
    else { $pdo->exec('CREATE TABLE IF NOT EXISTS investigation_item_persons (id INTEGER PRIMARY KEY AUTOINCREMENT, investigation_item_id INTEGER NOT NULL, person_id INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0)'); }
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $pcols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $hidden = static fn(string $a) => "(COALESCE($a.living_status,'')='living'" . (in_array('is_private', $pcols, true) ? " OR COALESCE($a.is_private,0)=1" : '') . ')';
    $done = "ii.status IN ('explored','closed')";
    $where = []; $params = [];
    if ($kiosk) { $where[] = 'NOT ' . $hidden('p'); }
    $state = (string) ($q['state'] ?? '');
    if ($state === 'todo') { $where[] = "NOT $done"; } elseif ($state === 'done') { $where[] = $done; }
    $kind = (string) ($q['kind'] ?? '');
    if (in_array($kind, ['lead', 'link', 'source', 'document', 'note', 'event'], true)) { $where[] = 'ii.kind=?'; $params[] = $kind; }
    $inv = safe_int($q['investigation_id'] ?? 0); if ($inv > 0) { $where[] = 'ii.investigation_id=?'; $params[] = $inv; }
    $pid = safe_int($q['person_id'] ?? 0);
    if ($pid > 0) { $where[] = '(i.person_id=? OR ii.id IN (SELECT investigation_item_id FROM investigation_item_persons WHERE person_id=?))'; $params[] = $pid; $params[] = $pid; }
    $text = trim((string) ($q['q'] ?? ''));
    if ($text !== '') { $where[] = '(ii.title LIKE ? COLLATE NOCASE OR ii.notes LIKE ? COLLATE NOCASE OR ii.url LIKE ? COLLATE NOCASE OR i.title LIKE ? COLLATE NOCASE)'; for ($n = 0; $n < 4; $n++) { $params[] = '%' . $text . '%'; } }
    $w = $where ? ' WHERE ' . implode(' AND ', $where) : '';
    $from = ' FROM investigation_items ii JOIN investigations i ON i.id=ii.investigation_id JOIN persons p ON p.id=i.person_id';
    $order = match ((string) ($q['sort'] ?? '')) {
        'date_desc' => 'ii.created_at DESC, ii.id DESC', 'date_asc' => 'ii.created_at ASC, ii.id ASC',
        'alpha_asc' => 'ii.title COLLATE NOCASE ASC, ii.id', 'alpha_desc' => 'ii.title COLLATE NOCASE DESC, ii.id',
        'enquete' => "i.title COLLATE NOCASE, CASE WHEN $done THEN 1 ELSE 0 END, ii.created_at DESC, ii.id DESC",
        default => "CASE WHEN $done THEN 1 ELSE 0 END, ii.created_at DESC, ii.id DESC",
    };
    $c = $pdo->prepare("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN $done THEN 0 ELSE 1 END),0) AS todo$from$w"); $c->execute($params); $cnt = $c->fetch(PDO::FETCH_ASSOC) ?: ['n' => 0, 'todo' => 0];
    $limit = max(1, min(2000, safe_int($q['limit'] ?? 500) ?: 500));
    $hideLinked = $kiosk ? ' AND NOT ' . $hidden('lp') : '';
    $sql = "SELECT ii.*, i.title AS investigation_title, i.status AS investigation_status, i.person_id AS investigation_person_id,
        trim(replace(replace(COALESCE(p.first_name,'')||' '||COALESCE(p.middle_name,'')||' '||COALESCE(p.last_name,''),'  ',' '),'  ',' ')) AS person_name,
        (SELECT group_concat(x.id || ':' || x.nm, '|') FROM (SELECT lp.id, trim(replace(COALESCE(lp.first_name,'')||' '||COALESCE(lp.last_name,''),'  ',' ')) AS nm
            FROM investigation_item_persons iip JOIN persons lp ON lp.id=iip.person_id WHERE iip.investigation_item_id=ii.id$hideLinked ORDER BY iip.position, iip.id) x) AS linked_people,
        CASE WHEN $done THEN 1 ELSE 0 END AS is_done$from$w ORDER BY $order LIMIT $limit";
    $s = $pdo->prepare($sql); $s->execute($params);
    $rows = [];
    $evPriv = in_array('is_private', array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $evStmt = $kiosk && $evPriv ? $pdo->prepare('SELECT COALESCE(is_private,0) FROM events WHERE id=?') : null;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $ids = []; $names = [];
        foreach (array_filter(explode('|', (string) ($r['linked_people'] ?? ''))) as $part) { [$id, $nm] = array_pad(explode(':', $part, 2), 2, ''); if ((int) $id > 0) { $ids[] = (int) $id; $names[] = $nm; } }
        unset($r['linked_people']);
        $r['linked_person_ids'] = implode(',', $ids); $r['linked_person_names'] = implode('|', $names);
        $r['id'] = (int) $r['id']; $r['investigation_id'] = (int) $r['investigation_id']; $r['is_done'] = (int) $r['is_done'];
        $ev = (int) ($r['linked_event_id'] ?? 0);
        if ($ev && $evStmt) { $evStmt->execute([$ev]); if ((int) $evStmt->fetchColumn() === 1) { $r['linked_event_id'] = 0; $r['linked_event_label'] = ''; } }
        elseif ($ev && function_exists('investigation_event_label')) { $l = investigation_event_label($pdo, $ev); if ($l !== '') { $r['linked_event_label'] = $l; } }
        $rows[] = $r;
    }
    // les enquêtes (pour le filtre « Enquête ») : celles qui ont au moins une piste
    $invs = $pdo->query('SELECT i.id, i.title, COUNT(ii.id) AS n FROM investigations i JOIN investigation_items ii ON ii.investigation_id=i.id JOIN persons p ON p.id=i.person_id'
        . ($kiosk ? ' WHERE NOT ' . $hidden('p') : '') . ' GROUP BY i.id ORDER BY i.title COLLATE NOCASE')->fetchAll(PDO::FETCH_ASSOC);
    return ['pistes' => $rows, 'total' => (int) $cnt['n'], 'todo' => (int) $cnt['todo'], 'investigations' => array_map(static fn($x) => ['id' => (int) $x['id'], 'title' => (string) $x['title'], 'n' => (int) $x['n']], $invs), 'limit' => $limit];
}

function enqp_post(PDO $pdo, array $d): array
{
    enqp_ensure($pdo);
    $op = (string) ($d['op'] ?? '');
    $id = safe_int($d['investigation_id'] ?? 0);
    $needInv = static function () use ($pdo, $id) { if (!$id || !enqp_inv_exists($pdo, $id)) { throw new RuntimeException('Enquête introuvable.'); } };
    switch ($op) {
        case 'save_conclusion': {
            $needInv();
            $before = enqp_extras($pdo, $id);
            $kept = array_values(array_unique(array_filter(array_map('intval', is_array($d['kept_item_ids'] ?? null) ? $d['kept_item_ids'] : explode(',', (string) ($d['kept_item_ids'] ?? '')))))) ;
            $conclusion = mb_substr(safe_text($d['conclusion'] ?? ''), 0, 20000);
            enqp_upsert($pdo, $id, ['conclusion' => $conclusion, 'proof' => mb_substr(safe_text($d['proof'] ?? ''), 0, 40000), 'kept_item_ids' => implode(',', $kept),
                'concluded_at' => $conclusion !== '' ? ($before['concluded_at'] ?: date('Y-m-d H:i:s')) : '']);
            $status = null;
            if (!empty($d['close'])) {
                $s = $pdo->prepare('SELECT status FROM investigations WHERE id=?'); $s->execute([$id]); $status = (string) $s->fetchColumn();
                $pdo->prepare("UPDATE investigations SET status='closed', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$id]);
            }
            if (function_exists('log_change')) { log_change($pdo, 'investigation', $id, 'update', 'Conclusion de l’enquête', ['conclusion' => $before['conclusion']], ['conclusion' => $conclusion]); }
            return ['extras' => enqp_extras($pdo, $id), 'before' => ['conclusion' => $before['conclusion'], 'proof' => $before['proof'], 'kept_item_ids' => $before['kept_item_ids'], 'concluded_at' => $before['concluded_at'], 'status' => $status]];
        }
        case 'restore_conclusion': { // ↶ Annuler : la conclusion d'avant (et l'état d'avant la clôture)
            $needInv();
            $b = is_array($d['before'] ?? null) ? $d['before'] : [];
            enqp_upsert($pdo, $id, ['conclusion' => safe_text($b['conclusion'] ?? ''), 'proof' => safe_text($b['proof'] ?? ''), 'kept_item_ids' => implode(',', array_map('intval', (array) ($b['kept_item_ids'] ?? []))), 'concluded_at' => safe_text($b['concluded_at'] ?? '')]);
            $st = (string) ($b['status'] ?? '');
            if (in_array($st, ['open', 'paused', 'closed'], true)) { $pdo->prepare('UPDATE investigations SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$st, $id]); }
            return ['extras' => enqp_extras($pdo, $id)];
        }
        case 'chrono': { // ⏱ start | stop | reset | set (secondes)
            $needInv();
            $e = enqp_extras($pdo, $id); $what = (string) ($d['what'] ?? '');
            if ($what === 'start' && !$e['running']) { enqp_upsert($pdo, $id, ['chrono_started' => date('Y-m-d H:i:s')]); }
            elseif ($what === 'stop' && $e['running']) { enqp_upsert($pdo, $id, ['seconds' => $e['elapsed'], 'chrono_started' => '']); require_once __DIR__ . '/enquete_blocs.php'; enqb_time_log($pdo, $id, (string) $e['chrono_started'], $e['elapsed'] - $e['seconds']); } // ⏱ et une ligne pour « Temps passé » par semaine
            elseif ($what === 'reset') { enqp_upsert($pdo, $id, ['seconds' => 0, 'chrono_started' => '']); }
            elseif ($what === 'set') { enqp_upsert($pdo, $id, ['seconds' => max(0, min(10_000_000, safe_int($d['seconds'] ?? 0))), 'chrono_started' => $e['running'] ? date('Y-m-d H:i:s') : '']); }
            return ['extras' => enqp_extras($pdo, $id), 'before' => ['seconds' => $e['elapsed']]];
        }
        case 'save_negative': {
            $needInv();
            $nid = safe_int($d['id'] ?? 0);
            $cote = mb_substr(safe_text($d['cote'] ?? ''), 0, 300); $repo = mb_substr(safe_text($d['repository'] ?? ''), 0, 300);
            if ($cote === '' && $repo === '') { throw new RuntimeException('Donne au moins la cote ou le fonds parcouru.'); }
            $from = safe_int($d['year_from'] ?? 0); $to = safe_int($d['year_to'] ?? 0); if ($to && $from > $to) { [$from, $to] = [$to, $from]; }
            $on = safe_text($d['searched_on'] ?? ''); if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $on)) { $on = date('Y-m-d'); }
            $vals = [$repo, $cote, $from, $to, $on, mb_substr(safe_text($d['note'] ?? ''), 0, 4000)];
            if ($nid) {
                $c = $pdo->prepare('SELECT 1 FROM investigation_negatives WHERE id=? AND investigation_id=?'); $c->execute([$nid, $id]);
                if (!$c->fetchColumn()) { throw new RuntimeException('Recherche introuvable.'); }
                $vals[] = $nid; $vals[] = $id; $pdo->prepare('UPDATE investigation_negatives SET repository=?, cote=?, year_from=?, year_to=?, searched_on=?, note=? WHERE id=? AND investigation_id=?')->execute($vals);
            }
            else { $pdo->prepare('INSERT INTO investigation_negatives(repository, cote, year_from, year_to, searched_on, note, investigation_id) VALUES(?,?,?,?,?,?,?)')->execute([...$vals, $id]); $nid = (int) $pdo->lastInsertId(); }
            // 📎 pièces jointes : seulement si la fenêtre les envoie (une ancienne fenêtre ne les efface pas)
            if (array_key_exists('media_ids', $d)) { enqp_set_negative_media($pdo, $nid, is_array($d['media_ids']) ? $d['media_ids'] : explode(',', (string) $d['media_ids'])); }
            if (array_key_exists('folder_path', $d)) { $pdo->prepare('UPDATE investigation_negatives SET folder_path=? WHERE id=?')->execute([enqp_folder_path($d['folder_path']), $nid]); }
            $pdo->prepare('UPDATE investigations SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$id]);
            return ['id' => $nid];
        }
        case 'delete_negative': {
            $nid = safe_int($d['id'] ?? 0);
            $s = $pdo->prepare('SELECT * FROM investigation_negatives WHERE id=?'); $s->execute([$nid]); $row = $s->fetch(PDO::FETCH_ASSOC);
            if (!$row) { throw new RuntimeException('Recherche introuvable.'); }
            $m = $pdo->prepare('SELECT media_id FROM investigation_negative_media WHERE negative_id=? ORDER BY position, media_id'); $m->execute([$nid]);
            $row['media_ids'] = array_map('intval', $m->fetchAll(PDO::FETCH_COLUMN)); // 📎 pour ↶ : les médias restent dans l'app, seul le lien part
            $pdo->prepare('DELETE FROM investigation_negative_media WHERE negative_id=?')->execute([$nid]);
            $pdo->prepare('DELETE FROM investigation_negatives WHERE id=?')->execute([$nid]);
            return ['row' => $row];
        }
        case 'restore_negative': {
            $r = is_array($d['row'] ?? null) ? $d['row'] : [];
            $nid = safe_int($r['id'] ?? 0); $inv = safe_int($r['investigation_id'] ?? 0);
            if (!$nid || !enqp_inv_exists($pdo, $inv)) { throw new RuntimeException('L’enquête de cette recherche n’existe plus.'); }
            $pdo->prepare('INSERT OR IGNORE INTO investigation_negatives(id, investigation_id, repository, cote, year_from, year_to, searched_on, note, created_at) VALUES(?,?,?,?,?,?,?,?,?)')
                ->execute([$nid, $inv, safe_text($r['repository'] ?? ''), safe_text($r['cote'] ?? ''), safe_int($r['year_from'] ?? 0), safe_int($r['year_to'] ?? 0), safe_text($r['searched_on'] ?? ''), safe_text($r['note'] ?? ''), safe_text($r['created_at'] ?? '') ?: date('Y-m-d H:i:s')]);
            // 📎 ses pièces jointes reviennent aussi (le dossier et les images encore dans l'app)
            $pdo->prepare('UPDATE investigation_negatives SET folder_path=? WHERE id=?')->execute([enqp_folder_path($r['folder_path'] ?? ''), $nid]);
            if (is_array($r['media_ids'] ?? null) && $r['media_ids']) { enqp_set_negative_media($pdo, $nid, $r['media_ids']); }
            return ['id' => $nid];
        }
        case 'item_status': { // 🧩 une piste glissée dans une autre colonne : seul son état change
            $iid = safe_int($d['item_id'] ?? 0); $st = (string) ($d['status'] ?? '');
            if (!in_array($st, ['promising', 'explored', 'to_explore_priority', 'to_explore', 'closed'], true)) { throw new RuntimeException('État inconnu.'); }
            $s = $pdo->prepare('SELECT * FROM investigation_items WHERE id=?'); $s->execute([$iid]); $old = $s->fetch(PDO::FETCH_ASSOC);
            if (!$old) { throw new RuntimeException('Piste introuvable.'); }
            $pdo->prepare('UPDATE investigation_items SET status=? WHERE id=?')->execute([$st, $iid]);
            $pdo->prepare('UPDATE investigations SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([(int) $old['investigation_id']]);
            if (function_exists('log_change')) { log_change($pdo, 'investigation_item', $iid, 'update', 'Piste : ' . $old['title'], ['status' => $old['status']], ['status' => $st]); }
            return ['id' => $iid, 'old' => (string) $old['status']];
        }
        case 'restore_folder': { // ↶ un dossier de pièces supprimé : le même dossier, ses médias et sous-dossiers y reviennent
            $f = is_array($d['folder'] ?? null) ? $d['folder'] : [];
            $fid = safe_int($f['id'] ?? 0); $inv = safe_int($f['investigation_id'] ?? 0); $parent = safe_int($f['parent_id'] ?? 0) ?: null;
            if (!$fid || !enqp_inv_exists($pdo, $inv)) { throw new RuntimeException('L’enquête de ce dossier n’existe plus.'); }
            if ($parent) { $c = $pdo->prepare('SELECT 1 FROM investigation_media_folders WHERE id=? AND investigation_id=?'); $c->execute([$parent, $inv]); if (!$c->fetchColumn()) { $parent = null; } }
            $st = function_exists('investigation_folder_style') ? investigation_folder_style(['color' => $f['color'] ?? '', 'icon' => $f['icon'] ?? '']) : ['color' => '', 'icon' => '']; // 🎨 sa couleur et son icône aussi
            $pdo->prepare('INSERT OR IGNORE INTO investigation_media_folders(id, investigation_id, parent_id, name, color, icon) VALUES(?,?,?,?,?,?)')->execute([$fid, $inv, $parent, safe_text($f['name'] ?? 'Dossier') ?: 'Dossier', $st['color'], $st['icon']]);
            $m = $pdo->prepare('UPDATE investigation_media SET folder_id=? WHERE id=? AND investigation_id=?');
            foreach ((array) ($d['media_links'] ?? []) as $l) { $m->execute([$fid, safe_int($l), $inv]); }
            $c = $pdo->prepare('UPDATE investigation_media_folders SET parent_id=? WHERE id=? AND investigation_id=?');
            foreach ((array) ($d['children'] ?? []) as $k) { if (safe_int($k) !== $fid) { $c->execute([$fid, safe_int($k), $inv]); } }
            return ['id' => $fid];
        }
        case 'relink_media_item': { // ↶ un média retiré d'une piste
            $lid = safe_int($d['link_id'] ?? 0); $iid = safe_int($d['item_id'] ?? 0);
            if (!$lid || !$iid) { throw new RuntimeException('Paramètres manquants'); }
            $pdo->prepare('INSERT OR IGNORE INTO investigation_media_items(investigation_media_id, investigation_item_id) VALUES(?,?)')->execute([$lid, $iid]);
            return ['ok' => true];
        }
        case 'perso_save': { // 🧩 la page à la carte d'une enquête (tout le réglage ; « before » pour ↶ Annuler)
            $needInv();
            $before = enqp_perso($pdo, $id);
            $p = $d['perso'] ?? [];
            if (is_string($p)) { $p = json_decode($p, true); }
            if (!is_array($p)) { $p = []; }
            // 🖌 les cadres (blocs, sections, « tous les blocs ») : validés comme partout (lib/cadres.php), jamais de CSS gardé tel quel
            if (array_key_exists('cadres', $p)) { $c = function_exists('cadre_clean_any') ? cadre_clean_any($p['cadres']) : []; if ($c) { $p['cadres'] = $c; } else { unset($p['cadres']); } }
            // 🔗 les liens gardés (bloc « Liens utiles ») : seulement http(s) ; javascript:, data:… retirés
            if (is_array($p['bx']['links'] ?? null)) { $p['bx']['links'] = array_values(array_filter($p['bx']['links'], static fn($x) => is_array($x) && preg_match('~^https?://[^\s"<>]+$~i', trim((string) ($x['url'] ?? ''))))); }
            if (is_array($p['groups'] ?? null)) { foreach ($p['groups'] as &$g) { if (is_array($g) && array_key_exists('frame', $g)) { $g['frame'] = !empty($g['frame']); } } unset($g); }
            enqp_perso_store($pdo, $id, $p);
            return ['perso' => enqp_extras($pdo, $id)['perso'], 'before' => $before ?: new stdClass()];
        }
        case 'set_text': { // ✎ la question, ce que je sais, les documents : écrits sur la page
            $needInv();
            $field = (string) ($d['field'] ?? '');
            if (!in_array($field, ['question', 'known_facts', 'documents'], true)) { throw new RuntimeException('Champ inconnu.'); }
            $s = $pdo->prepare("SELECT $field FROM investigations WHERE id=?"); $s->execute([$id]); $before = (string) $s->fetchColumn();
            $value = mb_substr(str_replace("\r\n", "\n", (string) ($d['value'] ?? '')), 0, 60000);
            $pdo->prepare("UPDATE investigations SET $field=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$value, $id]);
            if (function_exists('log_change')) { log_change($pdo, 'investigation', $id, 'update', 'Enquête : ' . $field, [$field => $before], [$field => $value]); }
            return ['before' => $before, 'value' => $value];
        }
        case 'item_fields': { // 📋 les champs en plus d'une piste ; « réponse attendue le » → un rappel sur la piste (s'il n'y en a pas déjà un)
            $needInv();
            $iid = safe_int($d['item_id'] ?? 0);
            $s = $pdo->prepare('SELECT * FROM investigation_items WHERE id=? AND investigation_id=?'); $s->execute([$iid, $id]); $item = $s->fetch(PDO::FETCH_ASSOC);
            if (!$item) { throw new RuntimeException('Piste introuvable.'); }
            $perso = enqp_perso($pdo, $id);
            $items = is_array($perso['items'] ?? null) ? $perso['items'] : [];
            $beforeFields = $items[(string) $iid] ?? new stdClass();
            $f = enqp_item_fields(is_array($d['fields'] ?? null) ? $d['fields'] : []);
            if (!empty($d['keep_st']) && is_array($beforeFields) && isset($beforeFields['st']) && !isset($f['st'])) { $f['st'] = $beforeFields['st']; }
            if ($f) { $items[(string) $iid] = $f; } else { unset($items[(string) $iid]); }
            $perso['items'] = $items ?: new stdClass();
            enqp_perso_store($pdo, $id, $perso);
            $beforeRem = ['reminder_mode' => (string) $item['reminder_mode'], 'reminder_due_at' => (string) $item['reminder_due_at'], 'reminder_done' => (int) $item['reminder_done']];
            $reminder = false;
            $due = $f['due'] ?? '';
            if ($due !== '' && empty($f['answered']) && ((string) $item['reminder_mode'] === 'none' || (string) $item['reminder_due_at'] === '' || !empty($d['set_reminder']))) {
                $pdo->prepare("UPDATE investigation_items SET reminder_mode='on', reminder_due_at=?, reminder_done=0 WHERE id=?")->execute([$due, $iid]);
                $reminder = true;
            }
            $pdo->prepare('UPDATE investigations SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$id]);
            return ['fields' => $f ?: new stdClass(), 'before' => $beforeFields, 'before_reminder' => $beforeRem, 'reminder' => $reminder, 'overdue' => $due !== '' && $due < date('Y-m-d') && empty($f['answered'])];
        }
        case 'item_reminder_restore': { // ↶ le rappel d'avant
            $iid = safe_int($d['item_id'] ?? 0); $r = is_array($d['reminder'] ?? null) ? $d['reminder'] : [];
            $mode = in_array($r['reminder_mode'] ?? 'none', ['none', 'on', 'before', 'after'], true) ? $r['reminder_mode'] : 'none';
            $pdo->prepare('UPDATE investigation_items SET reminder_mode=?, reminder_due_at=?, reminder_done=? WHERE id=?')->execute([$mode, enqp_ymd($r['reminder_due_at'] ?? ''), (int) ($r['reminder_done'] ?? 0) ? 1 : 0, $iid]);
            return ['ok' => true];
        }
        case 'cote_save': case 'cote_restore': case 'cote_merge': case 'cote_merge_undo': { // 🏷 la fiche d'une cote (lib/cotes.php)
            require_once __DIR__ . '/cotes.php';
            return match ($op) { 'cote_save' => cote_save($pdo, $d), 'cote_restore' => cote_restore($pdo, $d), 'cote_merge' => cote_merge($pdo, $d), 'cote_merge_undo' => cote_merge_undo($pdo, $d) };
        }
        case 'doc_to_source': { // 📚 « → en faire une source » : une source de la base, reliée à la personne de l'enquête
            $needInv();
            $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$id]); $pid = (int) $s->fetchColumn();
            $title = mb_substr(safe_text($d['title'] ?? ''), 0, 300); $url = safe_text($d['url'] ?? '');
            if ($title === '') { throw new RuntimeException('Donne un nom à la source.'); }
            if ($url !== '' && (!filter_var($url, FILTER_VALIDATE_URL) || !in_array(parse_url($url, PHP_URL_SCHEME), ['http', 'https'], true))) { $url = ''; }
            $pdo->prepare("INSERT INTO sources(title, url, text) VALUES(?,?,?)")->execute([$title, $url, mb_substr(safe_text($d['note'] ?? ''), 0, 4000)]);
            $sid = (int) $pdo->lastInsertId();
            $cols = array_column($pdo->query('PRAGMA table_info(sources)')->fetchAll(PDO::FETCH_ASSOC), 'name');
            if (in_array('source_type', $cols, true)) { $pdo->prepare('UPDATE sources SET source_type=? WHERE id=?')->execute([$url !== '' ? 'internet' : 'archive', $sid]); }
            $cote = mb_substr(safe_text($d['cote'] ?? ''), 0, 120);
            if ($cote !== '' && in_array('archive_cote', $cols, true)) { $pdo->prepare('UPDATE sources SET archive_cote=? WHERE id=?')->execute([$cote, $sid]); }
            if ($pid) { $pdo->prepare("INSERT INTO source_links(entity_type, entity_id, source_record_id, page, note) VALUES('person',?,?,'',?)")->execute([$pid, $sid, mb_substr(safe_text($d['link_note'] ?? ''), 0, 300)]); }
            if (function_exists('log_change')) { log_change($pdo, 'source', $sid, 'create', 'Source « ' . $title . ' » (depuis une enquête)'); }
            return ['id' => $sid];
        }
        case 'undo_source': { // ↶ la source faite depuis un document (seulement si personne d'autre ne la cite)
            $sid = safe_int($d['source_id'] ?? 0);
            // 🔒 une source citée ailleurs (plus d'un lien, ou reliée depuis) ne s'efface pas : seul le lien fait depuis l'enquête existait
            $n = $pdo->prepare('SELECT COUNT(*) FROM source_links WHERE source_record_id=?'); $n->execute([$sid]);
            if ((int) $n->fetchColumn() > 1) { throw new RuntimeException('Cette source est déjà citée ailleurs : elle reste.'); }
            $pdo->prepare('DELETE FROM source_links WHERE source_record_id=?')->execute([$sid]);
            $pdo->prepare('DELETE FROM sources WHERE id=?')->execute([$sid]);
            return ['ok' => true];
        }
        case 'duplicate': { // ⧉ question, personnes, pistes (sans les pièces ni le temps)
            $needInv();
            $s = $pdo->prepare('SELECT * FROM investigations WHERE id=?'); $s->execute([$id]); $inv = $s->fetch(PDO::FETCH_ASSOC);
            $title = mb_substr(safe_text($d['title'] ?? '') ?: ($inv['title'] . ' (copie)'), 0, 300);
            $pdo->prepare("INSERT INTO investigations(person_id, title, question, known_facts, documents, status) VALUES(?,?,?,?,?,'open')")->execute([(int) $inv['person_id'], $title, (string) $inv['question'], (string) $inv['known_facts'], (string) $inv['documents']]);
            $new = (int) $pdo->lastInsertId();
            $pdo->prepare('INSERT OR IGNORE INTO investigation_persons(investigation_id, person_id, role) SELECT ?, person_id, role FROM investigation_persons WHERE investigation_id=?')->execute([$new, $id]);
            $pdo->prepare("INSERT INTO investigation_items(investigation_id, kind, title, url, notes, status) SELECT ?, kind, title, url, notes, status FROM investigation_items WHERE investigation_id=? ORDER BY id")->execute([$new, $id]);
            $perso = enqp_perso($pdo, $id); unset($perso['items'], $perso['docs']); // 🧩 la page à la carte suit (pas l'état des documents ni les champs des pistes)
            if ($perso) { enqp_perso_store($pdo, $new, $perso); }
            if (function_exists('log_change')) { log_change($pdo, 'investigation', $new, 'create', 'Enquête « ' . $title . ' » (copie)'); }
            return ['id' => $new];
        }
    }
    throw new RuntimeException('Demande inconnue.');
}
