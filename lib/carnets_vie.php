<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📒 Carnets de la vie (maquette validée docs/design/idees-inattendues.html, les 25 carnets « dans l'esprit du suivi des animaux ») :
 *  un seul moteur pour les 25 carnets (maison, véhicules, cave, prêts, matériel, déménagement, maison de vacances, comptes partagés,
 *  planning, aidant, jeux, palmarès, parcours scolaire, potager, plantes, pêche et cueillette, randonnées, journal de bord, bois,
 *  collections, instruments, ouvrages, voyages, associations, mon journal).
 * Écrans : assets/js/app-carnets-vie.js (toujours là : le menu, ⌘K, 🧭, le widget) puis, à la demande (app-a-la-demande.js, groupe
 * « carnets ») : app-carnets-vie-core.js (calculs), heritage-carnets-vie-defs.js (les 25 carnets), heritage-carnets-vie.js (le moteur),
 * heritage-carnets-vie-b.js (ce qui est propre à chaque carnet). Style : assets/css/carnets-vie.css. Essai : tests/test-carnets-vie.js.
 *
 * Une seule table, cv_items : kind « rec » (une fiche du carnet : un véhicule, un carton, une randonnée), « ent » (une entrée datée,
 * rattachée à une fiche ou au carnet), « rem » (un rappel : d_iso = l'échéance, data.every_months / every_days, data.done).
 * Les pièces jointes (photos, factures, partitions) : cv_files. Les tables sont créées à la demande dans un POST (jamais par une GET).
 *
 * GET  api.php?action=carnets_vie&op=home|all|file|spot|search|due|share|meteo    n'écrit jamais (db_table_exists : sans table, du vide)
 * POST api.php?action=carnets_vie_write {op: save|delete|restore|done|file_add|file_delete|file_restore|move_done|move_undo|share_apply|share_undo}
 *
 * 🔒 Confidentiels (aidant, parcours scolaire, comptes, mon journal) : le titre et le contenu (et leurs pièces jointes) sont CHIFFRÉS
 *    dans la base avec la clé locale de 🔑 Mes clés (mes_cles_seal : XChaCha20-Poly1305, clé hors de la base) ; jamais rendus en
 *    consultation ni à un appareil invité du réseau (kiosk_state) ; jamais dans un export (aucun export ne lit cv_items ; une base
 *    copiée n'en emporte qu'un texte illisible) ; dans l'agenda, un rappel confidentiel n'a qu'un titre neutre.
 * 🎣 Les coins secrets (pêche et cueillette) : la position est TOUJOURS chiffrée à part (colonne spot), jamais dans data ; rendue
 *    seulement sur demande (op=spot), jamais en consultation, jamais dans un partage, une recherche ou un export.
 * 🚗 ⛵ Véhicules, bateau : aucune plaque ni immatriculation n'est gardée (les clés plate, immat… sont retirées), rien en ligne.
 * 🏖️ 👶 Maison de vacances, planning : partagés par le réseau local (lecture seule pour l'invité) ou par un fichier « .lccarnet »
 *    (op=share → op=share_apply, ↶ op=share_undo). Rien ne part sur Internet : aucune fonction de ce fichier n'ouvre le réseau.
 * 💶 Comptes partagés : on calcule seulement (dans le navigateur) ; aucun paiement n'est jamais lancé.
 */

const CV_CARNETS = ['maison', 'vehicules', 'cave', 'prets', 'materiel', 'demenagement', 'vacances', 'comptes', 'planning', 'aidant', 'jeux',
    'palmares', 'scolaire', 'potager', 'plantes', 'peche', 'rando', 'bateau', 'bois', 'collections', 'instruments', 'ouvrages', 'voyages',
    'associations', 'journal'];
/** confidentiels : chiffrés, jamais montrés en consultation ni aux invités, jamais exportés */
/** ce que dit un carnet fermé ici, quand le mot de passe de secours l'ouvre (lib/carnets_secours.php) */
const CV_FERME = 'Ce carnet est fermé : ouvre-le avec ton mot de passe de secours ou ta feuille (Réglages → Sauvegarde automatique). Rien n’est changé.';
const CV_CONF = ['aidant', 'scolaire', 'comptes', 'journal'];
/** partageables par fichier (et lisibles par un invité du réseau) */
const CV_SHARE = ['vacances', 'planning'];
/** les noms des rappels confidentiels dans l'agenda : neutres */
const CV_CONF_LABEL = ['aidant' => 'Rappel du carnet de l’aidant', 'scolaire' => 'Rappel du parcours scolaire', 'comptes' => 'Rappel des comptes partagés', 'journal' => 'Rappel de mon journal'];
const CV_KINDS = ['rec', 'ent', 'rem'];
/** jamais gardé, où que ce soit (véhicules, bateau : « aucune plaque, aucune immatriculation ») */
const CV_FORBIDDEN_KEYS = ['plate', 'plaque', 'immat', 'immatriculation', 'registration', 'vin', 'owner_lookup'];
const CV_FILE_MAX = 4 * 1024 * 1024;
const CV_DATA_MAX = 400 * 1024;

function cv_ro(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function cv_has(PDO $pdo, string $t): bool { return db_table_exists($pdo, $t); }
function cv_conf(string $c): bool { return in_array($c, CV_CONF, true); }
function cv_carnet(mixed $v): string
{
    $c = is_string($v) ? $v : '';
    if (!in_array($c, CV_CARNETS, true)) { throw new RuntimeException('Carnet introuvable.'); }
    return $c;
}

function cv_schema(PDO $pdo): void
{
    static $done = null;
    if ($done === $pdo) { return; }
    $done = $pdo;
    $pdo->exec("CREATE TABLE IF NOT EXISTS cv_items (id INTEGER PRIMARY KEY AUTOINCREMENT, carnet TEXT NOT NULL, kind TEXT NOT NULL, parent_id INTEGER NOT NULL DEFAULT 0,
        d_iso TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', sealed TEXT NOT NULL DEFAULT '', spot TEXT NOT NULL DEFAULT '',
        uuid TEXT NOT NULL DEFAULT '', deleted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_cv_items_carnet ON cv_items(carnet, kind, deleted)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_cv_items_parent ON cv_items(parent_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS cv_files (id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER NOT NULL, carnet TEXT NOT NULL, name TEXT NOT NULL DEFAULT '',
        mime TEXT NOT NULL DEFAULT '', size INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL DEFAULT '', deleted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_cv_files_item ON cv_files(item_id, deleted)');
}

/* ═════════ le chiffrement (la clé du carnet, sinon celle de l'ordinateur : lib/carnets_secours.php ; jamais dans la base) ═════════ */
require_once __DIR__ . '/carnets_secours.php';
function cv_seal(string $ad, string $plain): string
{
    if (!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')) { throw new RuntimeException('Le chiffrement n’est pas disponible avec ce PHP : rien n’a été gardé.'); }
    return csec_seal('carnets-vie:' . $ad, $plain);
}
/** null : illisible ici (base venue d'un autre ordinateur, ou clé locale disparue) */
function cv_unseal(string $ad, string $sealed): ?string
{
    if ($sealed === '') { return ''; }
    if (!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt')) { return null; }
    return csec_open('carnets-vie:' . $ad, $sealed);
}

/* ═════════ petites aides ═════════ */
function cv_txt(mixed $v, int $max): string { return mb_substr(trim(str_replace("\0", '', (string) (is_scalar($v) ? $v : ''))), 0, $max); }
function cv_iso(mixed $v): string
{
    $t = trim((string) (is_scalar($v) ? $v : ''));
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $t, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { return $t; }
    return '';
}
function cv_ids(mixed $v, int $max = 200): array { return array_slice(array_values(array_unique(array_filter(array_map('intval', is_array($v) ? $v : []), static fn($i) => $i > 0))), 0, $max); }
/** une donnée propre : clés courtes [a-z0-9_], textes bornés, nombres finis, profondeur 4 ; jamais une plaque ni une position secrète */
function cv_clean(mixed $v, int $depth = 0): mixed
{
    if (is_bool($v) || $v === null) { return $v; }
    if (is_int($v)) { return $v; }
    if (is_float($v)) { return is_finite($v) ? round($v, 7) : null; }
    if (is_string($v)) { return mb_substr(str_replace("\0", '', $v), 0, 12000); }
    if (!is_array($v) || $depth > 4) { return null; }
    $out = []; $n = 0; $list = array_is_list($v);
    foreach ($v as $k => $x) {
        if (++$n > 4000) { break; }
        if (!$list) {
            $k = (string) $k;
            if (!preg_match('/^[a-z0-9_]{1,40}$/i', $k) || in_array(strtolower($k), CV_FORBIDDEN_KEYS, true)) { continue; }
        }
        $c = cv_clean($x, $depth + 1);
        if ($list) { $out[] = $c; } else { $out[$k] = $c; }
    }
    return $out;
}
function cv_json(mixed $d): string
{
    $j = json_encode($d ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    if (!is_string($j)) { throw new RuntimeException('Données illisibles.'); }
    if (strlen($j) > CV_DATA_MAX) { throw new RuntimeException('Trop de données pour une seule fiche (une trace GPX trop longue ?).'); }
    return $j;
}
function cv_uuid(): string { $h = bin2hex(random_bytes(16)); return substr($h, 0, 8) . '-' . substr($h, 8, 4) . '-4' . substr($h, 13, 3) . '-' . substr($h, 16, 4) . '-' . substr($h, 20, 12); }

/** une ligne → ce que l'écran reçoit (confidentiel : déchiffré ; en consultation, jamais appelé pour un carnet confidentiel) */
function cv_out(array $r): array
{
    $c = (string) $r['carnet']; $title = (string) $r['title']; $data = json_decode((string) $r['data_json'], true) ?: [];
    $locked = false;
    if ((string) $r['sealed'] !== '') {
        $p = cv_unseal($c, (string) $r['sealed']);
        if ($p === null) { $locked = true; $title = ''; $data = []; }
        else { $d = json_decode($p, true); $title = (string) ($d['title'] ?? ''); $data = is_array($d['data'] ?? null) ? $d['data'] : []; }
    }
    unset($data['spot']);
    return ['id' => (int) $r['id'], 'carnet' => $c, 'kind' => (string) $r['kind'], 'parent_id' => (int) $r['parent_id'], 'date' => (string) $r['d_iso'],
        'title' => $title, 'data' => $data ?: new stdClass(), 'has_spot' => (string) $r['spot'] !== '', 'unreadable' => $locked, 'uuid' => (string) $r['uuid'], 'updated_at' => (string) $r['updated_at']];
}
function cv_rows(PDO $pdo, string $where, array $args): array
{
    if (!cv_has($pdo, 'cv_items')) { return []; }
    $s = $pdo->prepare("SELECT * FROM cv_items WHERE deleted=0 AND $where ORDER BY d_iso, id LIMIT 20000");
    $s->execute($args); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return $rows;
}
function cv_row(PDO $pdo, int $id, bool $withDeleted = false): ?array
{
    if ($id <= 0 || !cv_has($pdo, 'cv_items')) { return null; }
    $s = $pdo->prepare('SELECT * FROM cv_items WHERE id=?' . ($withDeleted ? '' : ' AND deleted=0'));
    $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ?: null;
}

/** les personnes, lieux et maisons cités (data._p, _pl, _h) ; en consultation, jamais le nom d'un vivant ni d'une fiche confidentielle */
function cv_refs(PDO $pdo, array $items): array
{
    $p = []; $pl = []; $h = [];
    foreach ($items as $it) {
        $d = is_array($it['data']) ? $it['data'] : (array) $it['data'];
        foreach (cv_ids($d['_p'] ?? []) as $i) { $p[$i] = 1; }
        foreach (cv_ids($d['_pl'] ?? []) as $i) { $pl[$i] = 1; }
        foreach (cv_ids($d['_h'] ?? []) as $i) { $h[$i] = 1; }
    }
    $ro = cv_ro(); $people = []; $places = []; $houses = [];
    if ($p) {
        $in = implode(',', array_map('intval', array_keys(array_slice($p, 0, 3000, true))));
        $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
        foreach ($pdo->query("SELECT id, first_name, last_name, living_status" . ($hasPriv ? ', COALESCE(is_private,0) AS priv' : ', 0 AS priv') . " FROM persons WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $hide = $ro && ($r['living_status'] === 'living' || (int) $r['priv'] === 1);
            $people[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => $hide ? '' : trim(preg_replace('/\s+/', ' ', $r['first_name'] . ' ' . $r['last_name'])), 'hidden' => $hide, 'living' => $r['living_status'] === 'living'];
        }
    }
    if ($pl) {
        $in = implode(',', array_map('intval', array_keys(array_slice($pl, 0, 3000, true))));
        foreach ($pdo->query("SELECT id, name, latitude, longitude FROM places WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $places[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'lat' => $r['latitude'] !== null ? (float) $r['latitude'] : null, 'lon' => $r['longitude'] !== null ? (float) $r['longitude'] : null];
        }
    }
    if ($h && cv_has($pdo, 'houses')) {
        $in = implode(',', array_map('intval', array_keys(array_slice($h, 0, 500, true))));
        foreach ($pdo->query("SELECT id, name FROM houses WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $r) { $houses[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => (string) $r['name']]; }
    }
    return ['people' => $people ?: new stdClass(), 'places' => $places ?: new stdClass(), 'houses' => $houses ?: new stdClass()];
}

/* ═════════ lecture (GET : n'écrit jamais) ═════════ */
function cv_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($action === 'carnets_vie' && !$isWrite) { json_response(cv_get($pdo, $_GET)); }
        if ($action === 'carnets_vie_write' && $isWrite) {
            if (cv_ro()) { json_response(['error' => 'Mode consultation : rien ne peut être modifié.', 'kiosk' => true], 423); }
            cv_schema($pdo);
            $pdo->beginTransaction();
            try { $r = cv_write($pdo, $payload); $pdo->commit(); }
            catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
            json_response(['ok' => true, 'result' => $r]);
        }
        json_response(['error' => 'Demande inconnue.'], 400);
    } catch (Throwable $e) { json_response(['error' => $e->getMessage()], 422); }
}

function cv_get(PDO $pdo, array $q): array
{
    $op = (string) ($q['op'] ?? '');
    $known = ['home', 'all', 'file', 'spot', 'search', 'due', 'share', 'meteo'];
    if (!in_array($op, $known, true)) { throw new RuntimeException('Demande inconnue.'); }
    $ro = cv_ro();
    if ($op === 'home') { return cv_home($pdo, $ro); }
    if ($op === 'due') { return cv_due($pdo, $ro, max(1, min(400, safe_int($q['days'] ?? 30) ?: 30))); }
    if ($op === 'search') { return cv_search($pdo, $ro, (string) ($q['q'] ?? '')); }
    if ($op === 'meteo') { return cv_meteo($pdo, safe_int($q['place_id'] ?? 0), safe_int($q['year'] ?? 0) ?: (int) date_ici('Y')); }
    if ($op === 'file') { return cv_file($pdo, $ro, safe_int($q['id'] ?? 0)); }
    if ($op === 'spot') {
        if ($ro) { return ['locked' => true]; } // 🎣 jamais un coin secret en consultation ni pour un invité
        $r = cv_row($pdo, safe_int($q['id'] ?? 0));
        if (!$r || (string) $r['spot'] === '') { return ['spot' => null]; }
        $p = cv_unseal('spot:' . $r['carnet'], (string) $r['spot']); $d = $p !== null ? json_decode($p, true) : null;
        if ($p === null) { throw new RuntimeException(csec_ouvrable('carnets-vie:spot:' . $r['carnet'], (string) $r['spot']) ? i18n_t(CV_FERME) : i18n_t('Cette position a été chiffrée sur un autre ordinateur : elle ne se lit que là-bas.')); }
        return ['spot' => is_array($d) && isset($d['lat'], $d['lon']) ? ['lat' => (float) $d['lat'], 'lon' => (float) $d['lon']] : null];
    }
    $c = cv_carnet($q['carnet'] ?? '');
    if ($ro && cv_conf($c)) { return ['locked' => true, 'items' => []]; } // 🔒 confidentiel : rien en consultation ni pour un invité
    if ($op === 'share') {
        if (!in_array($c, CV_SHARE, true)) { throw new RuntimeException('Ce carnet ne se partage pas.'); }
        return cv_share_pack($pdo, $c);
    }
    // op=all : tout le carnet (fiches, entrées, rappels, pièces jointes sans leur contenu)
    $items = array_map('cv_out', cv_rows($pdo, 'carnet=?', [$c]));
    $files = [];
    if (cv_has($pdo, 'cv_files')) {
        $s = $pdo->prepare('SELECT id, item_id, name, mime, size FROM cv_files WHERE carnet=? AND deleted=0 ORDER BY id'); $s->execute([$c]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $f) { $files[] = ['id' => (int) $f['id'], 'item_id' => (int) $f['item_id'], 'name' => (string) $f['name'], 'mime' => (string) $f['mime'], 'size' => (int) $f['size']]; }
        $s->closeCursor();
    }
    return ['carnet' => $c, 'ro' => $ro, 'conf' => cv_conf($c), 'items' => $items, 'files' => $files, 'today' => date_ici('Y-m-d')] + cv_refs($pdo, $items);
}

function cv_home(PDO $pdo, bool $ro): array
{
    $out = [];
    foreach (CV_CARNETS as $c) { $out[$c] = ['rec' => 0, 'ent' => 0, 'rem' => 0, 'locked' => $ro && cv_conf($c), 'last' => '']; }
    if (cv_has($pdo, 'cv_items')) {
        foreach ($pdo->query("SELECT carnet, kind, COUNT(*) AS n, MAX(updated_at) AS last FROM cv_items WHERE deleted=0 GROUP BY carnet, kind")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $c = (string) $r['carnet']; if (!isset($out[$c]) || $out[$c]['locked']) { continue; }
            if (in_array($r['kind'], CV_KINDS, true)) { $out[$c][$r['kind']] = (int) $r['n']; }
            if ((string) $r['last'] > $out[$c]['last']) { $out[$c]['last'] = (string) $r['last']; }
        }
    }
    return ['ro' => $ro, 'carnets' => $out, 'conf' => CV_CONF, 'share' => CV_SHARE, 'today' => date_ici('Y-m-d'), 'due' => cv_due($pdo, $ro, 30)['items']];
}

/** les rappels : ceux qu'on a posés (non faits, échéance ≤ aujourd'hui + days) et ceux qui se calculent (un prêt pas rendu, un bocal à
 *  finir, une plante à arroser) ; confidentiel : un titre neutre, et rien du tout en consultation */
function cv_due(PDO $pdo, bool $ro, int $days): array
{
    if (!cv_has($pdo, 'cv_items')) { return ['items' => []]; }
    $lim = date_ici('Y-m-d', strtotime('+' . $days . ' days')); $today = date_ici('Y-m-d'); $out = [];
    $names = [];
    $rows = cv_rows($pdo, "kind='rem' AND d_iso<>'' AND d_iso<=?", [$lim]);
    $parents = [];
    foreach ($rows as $r) { if ((int) $r['parent_id'] > 0) { $parents[(int) $r['parent_id']] = 1; } }
    if ($parents) {
        foreach (cv_rows($pdo, 'id IN (' . implode(',', array_map('intval', array_keys($parents))) . ')', []) as $p) { $o = cv_out($p); $names[$o['id']] = $o['title']; }
    }
    foreach ($rows as $r) {
        $c = (string) $r['carnet']; $conf = cv_conf($c);
        if ($conf && $ro) { continue; }
        $o = cv_out($r); $d = (array) $o['data'];
        if (!empty($d['done'])) { continue; }
        $title = $conf ? (CV_CONF_LABEL[$c] ?? 'Rappel') : trim($o['title'] . (isset($names[$o['parent_id']]) && $names[$o['parent_id']] !== '' ? ' · ' . $names[$o['parent_id']] : ''));
        $out[] = ['carnet' => $c, 'id' => $o['id'], 'parent_id' => $o['parent_id'], 'date' => $o['date'], 'title' => $title, 'late' => $o['date'] < $today, 'auto' => '', 'conf' => $conf];
    }
    // 🔁 un prêt pas rendu au bout du délai (30 jours par défaut) : un rappel doux
    foreach (cv_rows($pdo, "carnet='prets' AND kind='rec'", []) as $r) {
        $o = cv_out($r); $d = (array) $o['data']; $on = cv_iso($d['lent_on'] ?? $o['date']);
        if ($on === '' || cv_iso($d['back_on'] ?? '') !== '') { continue; }
        $due = date('Y-m-d', strtotime($on . ' +' . max(1, min(3650, (int) ($d['remind_days'] ?? 30) ?: 30)) . ' days'));
        if ($due <= $lim) { $out[] = ['carnet' => 'prets', 'id' => $o['id'], 'parent_id' => 0, 'date' => $due, 'title' => $o['title'], 'late' => $due < $today, 'auto' => 'lent', 'conf' => false]; }
    }
    // 🫙 à consommer avant
    foreach (cv_rows($pdo, "carnet='cave' AND kind='rec'", []) as $r) {
        $o = cv_out($r); $d = (array) $o['data']; $b = cv_iso($d['before'] ?? '');
        if ($b === '' || (float) ($d['qty'] ?? 1) <= 0) { continue; }
        if ($b <= date_ici('Y-m-d', strtotime('+' . max($days, 60) . ' days'))) { $out[] = ['carnet' => 'cave', 'id' => $o['id'], 'parent_id' => 0, 'date' => $b, 'title' => $o['title'], 'late' => $b < $today, 'auto' => 'before', 'conf' => false]; }
    }
    // 🪴 à arroser
    foreach (cv_rows($pdo, "carnet='plantes' AND kind='rec'", []) as $r) {
        $o = cv_out($r); $d = (array) $o['data']; $w = cv_iso($d['watered'] ?? ''); $every = (int) ($d['water_every'] ?? 0);
        if ($w === '' || $every <= 0) { continue; }
        $due = date('Y-m-d', strtotime($w . ' +' . min(365, $every) . ' days'));
        if ($due <= $lim) { $out[] = ['carnet' => 'plantes', 'id' => $o['id'], 'parent_id' => 0, 'date' => $due, 'title' => $o['title'], 'late' => $due < $today, 'auto' => 'water', 'conf' => false]; }
    }
    usort($out, static fn($a, $b) => [$a['date'], $a['title']] <=> [$b['date'], $b['title']]);
    return ['items' => array_slice($out, 0, 300), 'today' => $today];
}

/** 🗓 Mon agenda (lib/calendars.php my_agenda) : les rappels posés dans les carnets ; confidentiel : un titre neutre ; rien en consultation */
function cv_agenda_items(PDO $pdo): array
{
    if (!cv_has($pdo, 'cv_items')) { return []; }
    $ro = cv_ro(); $out = [];
    foreach (cv_rows($pdo, "kind='rem' AND d_iso<>''", []) as $r) {
        $c = (string) $r['carnet']; $conf = cv_conf($c);
        if ($conf && $ro) { continue; }
        $o = cv_out($r); $d = (array) $o['data'];
        $out[] = ['src' => 'carnet', 'id' => $o['id'], 'title' => $conf ? '🔒 ' . (CV_CONF_LABEL[$c] ?? 'Rappel') : '📒 ' . $o['title'], 'start' => $o['date'], 'end' => '', 'sub' => 'Carnets de la vie', 'done' => !empty($d['done']), 'ref' => 0, 'carnet' => $c];
    }
    return $out;
}

function cv_search(PDO $pdo, bool $ro, string $q): array
{
    $q = trim(mb_substr($q, 0, 80)); if (mb_strlen($q) < 2 || !cv_has($pdo, 'cv_items')) { return ['items' => []]; }
    $fold = static fn(string $s) => mb_strtolower(function_exists('ascii_fold') ? ascii_fold($s) : $s);
    $needle = $fold($q); $out = [];
    foreach (cv_rows($pdo, '1=1', []) as $r) {
        $c = (string) $r['carnet']; if ($ro && cv_conf($c)) { continue; }
        $o = cv_out($r); $d = (array) $o['data']; unset($d['track'], $d['_p'], $d['_pl'], $d['_h']);
        $hay = $fold($o['title'] . ' ' . json_encode($d, JSON_UNESCAPED_UNICODE));
        if (str_contains($hay, $needle)) { $out[] = ['carnet' => $c, 'id' => $o['id'], 'kind' => $o['kind'], 'parent_id' => $o['parent_id'], 'title' => $o['title'], 'date' => $o['date']]; }
        if (count($out) >= 200) { break; }
    }
    return ['items' => $out];
}

function cv_file(PDO $pdo, bool $ro, int $id): array
{
    if ($id <= 0 || !cv_has($pdo, 'cv_files')) { throw new RuntimeException('Pièce jointe introuvable.'); }
    $s = $pdo->prepare('SELECT * FROM cv_files WHERE id=? AND deleted=0'); $s->execute([$id]); $f = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$f) { throw new RuntimeException('Pièce jointe introuvable.'); }
    $c = (string) $f['carnet'];
    if ($ro && cv_conf($c)) { return ['locked' => true]; }
    $data = (string) $f['data'];
    if (cv_conf($c)) { $p = cv_unseal('file:' . $c, $data); if ($p === null) { return ['locked' => true, 'unreadable' => true]; } $data = $p; }
    return ['id' => (int) $f['id'], 'name' => (string) $f['name'], 'mime' => (string) $f['mime'], 'data' => $data];
}

/** 🥕 la météo d'autrefois installée (fichiers à part, lib/meteo.php) : la normale de chaque mois au lieu du jardin ; rien en ligne */
function cv_meteo(PDO $pdo, int $placeId, int $year): array
{
    $out = ['installed' => false, 'months' => []];
    if ($placeId <= 0) { return $out; }
    $s = $pdo->prepare('SELECT name, latitude, longitude, country FROM places WHERE id=?'); $s->execute([$placeId]); $pl = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$pl || $pl['latitude'] === null || $pl['longitude'] === null) { return $out + ['no_coords' => true]; }
    require_once __DIR__ . '/meteo.php';
    if (!function_exists('meteo_files') || !meteo_files()) { return $out; }
    $out['installed'] = true; $out['place'] = (string) $pl['name'];
    $y = max(1900, min((int) date_ici('Y') - 1, $year));
    for ($m = 1; $m <= 12; $m++) {
        try {
            $r = meteo_day((float) $pl['latitude'], (float) $pl['longitude'], null, sprintf('%04d-%02d-15', $y, $m), null, ['detail' => true, 'country' => (string) $pl['country'], 'place' => (string) $pl['name']]);
            $n = $r['normal'] ?? null;
            $out['months'][$m] = is_array($n) ? ['tn' => $n['tn'] ?? null, 'tx' => $n['tx'] ?? null, 'rr' => $n['rr'] ?? null, 'period' => $n['period'] ?? ''] : null;
        } catch (Throwable $_) { $out['months'][$m] = null; }
    }
    return $out;
}

/* ═════════ 📤 partager un carnet (maison de vacances, planning) : un fichier, rien en ligne ═════════ */
function cv_share_pack(PDO $pdo, string $c): array
{
    $items = [];
    $byId = [];
    foreach (cv_rows($pdo, 'carnet=?', [$c]) as $r) { $byId[(int) $r['id']] = $r; }
    foreach ($byId as $r) {
        $o = cv_out($r); $d = (array) $o['data'];
        // les fiches de personnes ne voyagent pas (les numéros changent d'une base à l'autre) : seulement les noms déjà écrits
        unset($d['_p'], $d['_pl'], $d['_h']);
        $parent = (int) $r['parent_id'];
        $items[] = ['uuid' => $o['uuid'], 'parent' => $parent && isset($byId[$parent]) ? (string) $byId[$parent]['uuid'] : '', 'kind' => $o['kind'], 'date' => $o['date'],
            'title' => $o['title'], 'data' => $d ?: new stdClass(), 'updated_at' => $o['updated_at']];
    }
    return ['format' => 'lcnda-carnet', 'version' => 1, 'carnet' => $c, 'made' => date('c'), 'items' => $items];
}

/* ═════════ écriture ═════════ */
function cv_write(PDO $pdo, array $p): array
{
    $op = (string) ($p['op'] ?? '');
    return match ($op) {
        'save' => cv_save($pdo, $p),
        'delete' => cv_delete($pdo, safe_int($p['id'] ?? 0)),
        'restore' => cv_restore($pdo, cv_ids($p['ids'] ?? [], 5000), cv_ids($p['files'] ?? [], 5000)),
        'done' => cv_done($pdo, safe_int($p['id'] ?? 0), !array_key_exists('done', $p) || !empty($p['done'])),
        'file_add' => cv_file_add($pdo, $p),
        'file_delete' => cv_file_set($pdo, safe_int($p['id'] ?? 0), 1),
        'file_restore' => cv_file_set($pdo, safe_int($p['id'] ?? 0), 0),
        'move_done' => cv_move_done($pdo, $p),
        'move_undo' => cv_move_undo($pdo, $p),
        'share_apply' => cv_share_apply($pdo, is_array($p['package'] ?? null) ? $p['package'] : []),
        'share_undo' => cv_share_undo($pdo, is_array($p['receipt'] ?? null) ? $p['receipt'] : []),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}

/** 🔒 une ligne chiffrée avec la clé d'un autre ordinateur n'est jamais réécrite ici : l'écran la montre vide, l'enregistrer effacerait son contenu */
function cv_readable(array $r): void
{
    if ((string) $r['sealed'] !== '' && cv_unseal((string) $r['carnet'], (string) $r['sealed']) === null) { throw new RuntimeException(csec_ouvrable('carnets-vie:' . $r['carnet'], (string) $r['sealed']) ? i18n_t(CV_FERME) : i18n_t('Cette ligne a été chiffrée sur un autre ordinateur : elle ne se lit et ne se modifie que là-bas. Rien n’est changé.')); }
}

/** enregistrer une fiche, une entrée ou un rappel ; rend {id, prev} (prev : l'état d'avant, pour « ↶ Annuler » ; une position secrète
 *  changée y est telle qu'elle est gardée, chiffrée : spot_was) */
function cv_save(PDO $pdo, array $p): array
{
    $id = safe_int($p['id'] ?? 0);
    $old = $id ? cv_row($pdo, $id) : null;
    if ($id && !$old) { throw new RuntimeException('Cette ligne n’existe plus.'); }
    if ($old) { cv_readable($old); }
    $c = $old ? (string) $old['carnet'] : cv_carnet($p['carnet'] ?? '');
    $kind = $old ? (string) $old['kind'] : (string) ($p['kind'] ?? 'rec');
    if (!in_array($kind, CV_KINDS, true)) { throw new RuntimeException('Sorte de ligne impossible.'); }
    $parent = $old ? (int) $old['parent_id'] : safe_int($p['parent_id'] ?? 0);
    if ($parent) { $pr = cv_row($pdo, $parent); if (!$pr || $pr['carnet'] !== $c) { throw new RuntimeException('La fiche de rattachement n’existe plus.'); } }
    if ($kind === 'rec' && $parent) { $parent = 0; }
    $title = cv_txt($p['title'] ?? '', 300);
    $date = cv_iso($p['date'] ?? '');
    if ($kind === 'rem' && $date === '') { throw new RuntimeException('Un rappel a besoin d’une date.'); }
    $data = cv_clean(is_array($p['data'] ?? null) ? $p['data'] : []);
    $data = is_array($data) ? $data : [];
    unset($data['spot']);
    foreach (['_p', '_pl', '_h'] as $k) { if (isset($data[$k])) { $data[$k] = cv_ids($data[$k]); } }
    // 🎣 un coin secret : la position chiffrée à part (spot : {lat, lon} ; null = l'enlever ; absent = ne pas y toucher)
    $spot = $old ? (string) $old['spot'] : '';
    if (array_key_exists('spot', $p)) {
        $sp = $p['spot'];
        if ($spot !== '' && cv_unseal('spot:' . $c, $spot) === null) { throw new RuntimeException(csec_ouvrable('carnets-vie:spot:' . $c, $spot) ? i18n_t(CV_FERME) : i18n_t('Cette position a été chiffrée sur un autre ordinateur : elle ne se lit et ne se change que là-bas. Rien n’est changé. Pour noter un autre endroit ici, ajoute un nouveau coin.')); } // 🔒 comme une ligne de carnet : jamais réécrite ici
        if ($sp === null || $sp === '' || $sp === false) { $spot = ''; }
        elseif (is_array($sp) && is_numeric($sp['lat'] ?? null) && is_numeric($sp['lon'] ?? null) && abs((float) $sp['lat']) <= 90 && abs((float) $sp['lon']) <= 180) {
            if ($c !== 'peche') { throw new RuntimeException('Seuls les coins de pêche et de cueillette ont une position secrète.'); }
            $spot = cv_seal('spot:' . $c, json_encode(['lat' => round((float) $sp['lat'], 6), 'lon' => round((float) $sp['lon'], 6)]));
        } else { throw new RuntimeException('Position impossible : une latitude et une longitude.'); }
    } elseif ($old && $c === 'peche' && is_string($p['spot_was'] ?? null) && ($p['spot_was'] === '' || ($was = csec_remettre('carnets-vie:spot:' . $c, $p['spot_was'])) !== null)) {
        $spot = $p['spot_was'] === '' ? '' : $was; // ↶ Annuler : la position d'avant, remise (telle quelle si elle est fermée ici)
    }
    $conf = cv_conf($c);
    $sealed = ''; $tStore = $title; $dStore = cv_json($data);
    if ($conf) { $sealed = cv_seal($c, json_encode(['title' => $title, 'data' => $data ?: new stdClass()], JSON_UNESCAPED_UNICODE) ?: '{}'); $tStore = ''; $dStore = '{}'; }
    $prev = $old ? cv_out($old) : null;
    if ($old) {
        $pdo->prepare("UPDATE cv_items SET d_iso=?, title=?, data_json=?, sealed=?, spot=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$date, $tStore, $dStore, $sealed, $spot, $id]);
    } else {
        $uuid = is_string($p['uuid'] ?? null) && preg_match('/^[a-f0-9-]{36}$/', $p['uuid']) ? $p['uuid'] : cv_uuid();
        $pdo->prepare('INSERT INTO cv_items(carnet, kind, parent_id, d_iso, title, data_json, sealed, spot, uuid) VALUES(?,?,?,?,?,?,?,?,?)')->execute([$c, $kind, $parent, $date, $tStore, $dStore, $sealed, $spot, $uuid]);
        $id = (int) $pdo->lastInsertId();
    }
    return ['id' => $id, 'prev' => $prev ? ['date' => $prev['date'], 'title' => $prev['title'], 'data' => $prev['data']] + ($spot !== (string) $old['spot'] ? ['spot_was' => (string) $old['spot']] : []) : null];
}

/** retirer une ligne (et tout ce qui lui est rattaché) : « deleted=1 » ; ↶ op restore */
function cv_delete(PDO $pdo, int $id): array
{
    $r = cv_row($pdo, $id); if (!$r) { throw new RuntimeException('Cette ligne n’existe plus.'); }
    $ids = [$id]; $todo = [$id];
    while ($todo) {
        $in = implode(',', array_map('intval', $todo)); $todo = [];
        foreach ($pdo->query("SELECT id FROM cv_items WHERE deleted=0 AND parent_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN) as $k) { $k = (int) $k; if (!in_array($k, $ids, true)) { $ids[] = $k; $todo[] = $k; } }
    }
    $in = implode(',', array_map('intval', $ids));
    $files = array_map('intval', $pdo->query("SELECT id FROM cv_files WHERE deleted=0 AND item_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN));
    $pdo->exec("UPDATE cv_items SET deleted=1, updated_at=CURRENT_TIMESTAMP WHERE id IN ($in)");
    if ($files) { $pdo->exec('UPDATE cv_files SET deleted=1 WHERE id IN (' . implode(',', $files) . ')'); }
    return ['ids' => $ids, 'files' => $files];
}
function cv_restore(PDO $pdo, array $ids, array $files): array
{
    if ($ids) { $pdo->exec('UPDATE cv_items SET deleted=0, updated_at=CURRENT_TIMESTAMP WHERE id IN (' . implode(',', $ids) . ')'); }
    if ($files) { $pdo->exec('UPDATE cv_files SET deleted=0 WHERE id IN (' . implode(',', $files) . ')'); }
    return ['ids' => $ids, 'files' => $files];
}

/** + N mois sans déborder (31 janvier + 1 mois = 28 ou 29 février), toujours compté depuis la date de départ */
function cv_add_months(string $iso, int $n): string
{
    $y = (int) substr($iso, 0, 4); $m = (int) substr($iso, 5, 2); $d = (int) substr($iso, 8, 2);
    $t = $y * 12 + ($m - 1) + $n; $ny = intdiv($t, 12); $nm = $t % 12 + 1;
    $last = (int) date('t', mktime(12, 0, 0, $nm, 1, $ny));
    return sprintf('%04d-%02d-%02d', $ny, $nm, min($d, $last));
}

/** ✓ un rappel fait : s'il revient (tous les N mois ou N jours), la prochaine échéance est posée ; sinon il est marqué fait. Rend prev. */
function cv_done(PDO $pdo, int $id, bool $done): array
{
    $r = cv_row($pdo, $id); if (!$r || $r['kind'] !== 'rem') { throw new RuntimeException('Ce rappel n’existe plus.'); }
    cv_readable($r);
    $o = cv_out($r); $d = (array) $o['data']; $prev = ['date' => $o['date'], 'title' => $o['title'], 'data' => $o['data']];
    $months = max(0, min(240, (int) ($d['every_months'] ?? 0))); $days = max(0, min(3650, (int) ($d['every_days'] ?? 0)));
    $date = $o['date'];
    if ($done && ($months || $days)) {
        $base = $date !== '' ? $date : date_ici('Y-m-d');
        $today = date_ici('Y-m-d'); $k = 1;
        $next = $months ? cv_add_months($base, $months) : date('Y-m-d', strtotime($base . ' +' . $days . ' days'));
        while ($next <= $today && $k < 500) { $k++; $next = $months ? cv_add_months($base, $months * $k) : date('Y-m-d', strtotime($base . ' +' . ($days * $k) . ' days')); }
        $d['last_done'] = $today; $date = $next; $d['done'] = false;
    } else { $d['done'] = $done; if ($done) { $d['last_done'] = date_ici('Y-m-d'); } }
    cv_save($pdo, ['id' => $id, 'date' => $date, 'title' => $o['title'], 'data' => $d]);
    return ['id' => $id, 'prev' => $prev, 'next' => $date];
}

function cv_file_add(PDO $pdo, array $p): array
{
    $item = cv_row($pdo, safe_int($p['item_id'] ?? 0)); if (!$item) { throw new RuntimeException('La fiche n’existe plus.'); }
    $data = is_string($p['data'] ?? null) ? $p['data'] : '';
    if (!preg_match('#^data:([a-z0-9.+/-]{3,80});base64,([A-Za-z0-9+/=]+)$#i', $data, $m)) { throw new RuntimeException('Fichier illisible.'); }
    $size = (int) floor(strlen($m[2]) * 3 / 4);
    if ($size > CV_FILE_MAX) { throw new RuntimeException('Fichier trop gros (4 Mo au plus).'); }
    $mime = strtolower($m[1]);
    if (!preg_match('#^(image/(jpeg|png|webp|gif)|application/pdf|text/plain|audio/(mpeg|ogg|wav|mp4)|application/gpx\+xml|application/xml|text/xml)$#', $mime)) { throw new RuntimeException('Sorte de fichier refusée : photo, PDF, texte, son ou GPX.'); }
    $c = (string) $item['carnet'];
    $store = cv_conf($c) ? cv_seal('file:' . $c, $data) : $data;
    $pdo->prepare('INSERT INTO cv_files(item_id, carnet, name, mime, size, data) VALUES(?,?,?,?,?,?)')->execute([(int) $item['id'], $c, cv_txt($p['name'] ?? 'fichier', 160), $mime, $size, $store]);
    return ['id' => (int) $pdo->lastInsertId()];
}
function cv_file_set(PDO $pdo, int $id, int $deleted): array
{
    if ($id <= 0) { throw new RuntimeException('Pièce jointe introuvable.'); }
    $pdo->prepare('UPDATE cv_files SET deleted=? WHERE id=?')->execute([$deleted, $id]);
    return ['id' => $id];
}

/** 📦 « Le déménagement est fait » : la nouvelle adresse devient un domicile (événement Résidence) de chaque personne choisie ;
 *  ↶ move_undo retire seulement ces événements-là (gardés dans la fiche du déménagement) */
function cv_move_done(PDO $pdo, array $p): array
{
    $r = cv_row($pdo, safe_int($p['id'] ?? 0));
    if (!$r || $r['carnet'] !== 'demenagement' || $r['kind'] !== 'rec') { throw new RuntimeException('Choisis le déménagement.'); }
    $persons = cv_ids($p['persons'] ?? [], 30);
    if (!$persons) { throw new RuntimeException('Choisis au moins une personne qui déménage.'); }
    $address = cv_txt($p['address'] ?? '', 500); $place = safe_int($p['place_id'] ?? 0);
    if ($address === '' && !$place) { throw new RuntimeException('Écris la nouvelle adresse.'); }
    $date = cv_iso($p['date'] ?? '') ?: date_ici('Y-m-d');
    if (!function_exists('add_event')) { throw new RuntimeException('Les domiciles ne peuvent pas être ajoutés ici.'); }
    $s = $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='RESI' ORDER BY id LIMIT 1"); $type = (int) $s->fetchColumn(); $s->closeCursor();
    if (!$type) { throw new RuntimeException('La sorte d’événement « Résidence » manque dans cette base.'); }
    [$y, $m, $d] = explode('-', $date);
    $mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][(int) $m - 1];
    $ev = [];
    foreach ($persons as $pid) {
        $res = add_event($pdo, ['person_id' => $pid, 'event_type_id' => $type, 'date_text' => ((int) $d === 1 ? '1er' : (string) (int) $d) . ' ' . $mois . ' ' . $y, 'address' => $address, 'place_id' => $place ?: '', 'description' => 'Déménagement (📒 Carnets de la vie)']);
        $ev[] = (int) $res['id'];
    }
    $o = cv_out($r); $dd = (array) $o['data']; $dd['done_events'] = array_values(array_unique(array_merge(cv_ids($dd['done_events'] ?? []), $ev))); $dd['moved'] = $date;
    cv_save($pdo, ['id' => (int) $r['id'], 'date' => $o['date'], 'title' => $o['title'], 'data' => $dd]);
    return ['events' => $ev];
}
function cv_move_undo(PDO $pdo, array $p): array
{
    $r = cv_row($pdo, safe_int($p['id'] ?? 0)); if (!$r || $r['carnet'] !== 'demenagement') { throw new RuntimeException('Choisis le déménagement.'); }
    $o = cv_out($r); $dd = (array) $o['data']; $mine = cv_ids($dd['done_events'] ?? []);
    $gone = [];
    foreach (cv_ids($p['events'] ?? []) as $e) {
        if (!in_array($e, $mine, true)) { continue; } // seulement les domiciles ajoutés par ce carnet
        if (function_exists('delete_event')) { try { delete_event($pdo, ['id' => $e]); $gone[] = $e; } catch (Throwable $_) {} }
    }
    $dd['done_events'] = array_values(array_diff($mine, $gone)); if (!$dd['done_events']) { unset($dd['moved']); }
    cv_save($pdo, ['id' => (int) $r['id'], 'date' => $o['date'], 'title' => $o['title'], 'data' => $dd]);
    return ['removed' => $gone];
}

/** ⤒ recevoir un carnet partagé : ce qui est nouveau entre, ce qui a changé (plus récent) remplace ; tout est noté pour ↶ */
function cv_share_apply(PDO $pdo, array $pk): array
{
    if (($pk['format'] ?? '') !== 'lcnda-carnet' || !is_array($pk['items'] ?? null)) { throw new RuntimeException('Ce fichier n’est pas un carnet partagé.'); }
    $c = cv_carnet($pk['carnet'] ?? '');
    if (!in_array($c, CV_SHARE, true)) { throw new RuntimeException('Ce carnet ne se partage pas.'); }
    $mine = [];
    foreach (cv_rows($pdo, 'carnet=?', [$c]) as $r) { if ($r['uuid'] !== '') { $mine[(string) $r['uuid']] = $r; } }
    $added = []; $replaced = []; $map = [];
    $items = array_slice($pk['items'], 0, 5000);
    usort($items, static fn($a, $b) => (($a['parent'] ?? '') === '' ? 0 : 1) <=> (($b['parent'] ?? '') === '' ? 0 : 1));
    foreach ($items as $it) {
        if (!is_array($it)) { continue; }
        $uuid = is_string($it['uuid'] ?? null) && preg_match('/^[a-f0-9-]{36}$/', $it['uuid']) ? $it['uuid'] : '';
        if ($uuid === '') { continue; }
        $kind = in_array($it['kind'] ?? '', CV_KINDS, true) ? (string) $it['kind'] : 'rec';
        $parentUuid = (string) ($it['parent'] ?? '');
        $parent = $parentUuid !== '' ? ($map[$parentUuid] ?? (isset($mine[$parentUuid]) ? (int) $mine[$parentUuid]['id'] : 0)) : 0;
        if ($kind !== 'rec' && $parentUuid !== '' && !$parent) { continue; }
        $body = ['carnet' => $c, 'kind' => $kind, 'parent_id' => $parent, 'date' => $it['date'] ?? '', 'title' => $it['title'] ?? '', 'data' => is_array($it['data'] ?? null) ? $it['data'] : []];
        if (isset($mine[$uuid])) {
            $have = $mine[$uuid]; $map[$uuid] = (int) $have['id'];
            if ((string) ($it['updated_at'] ?? '') <= (string) $have['updated_at']) { continue; }
            $r = cv_save($pdo, ['id' => (int) $have['id']] + $body);
            $replaced[] = ['id' => (int) $have['id'], 'prev' => $r['prev']];
        } else {
            $r = cv_save($pdo, $body + ['uuid' => $uuid]);
            $added[] = $r['id']; $map[$uuid] = $r['id'];
        }
    }
    return ['carnet' => $c, 'added' => $added, 'replaced' => $replaced];
}
function cv_share_undo(PDO $pdo, array $rc): array
{
    $added = cv_ids($rc['added'] ?? [], 5000);
    if ($added) { $pdo->exec('UPDATE cv_items SET deleted=1 WHERE id IN (' . implode(',', $added) . ')'); }
    foreach (is_array($rc['replaced'] ?? null) ? $rc['replaced'] : [] as $x) {
        $id = safe_int($x['id'] ?? 0); $prev = is_array($x['prev'] ?? null) ? $x['prev'] : null;
        if ($id && $prev && cv_row($pdo, $id)) { cv_save($pdo, ['id' => $id, 'date' => $prev['date'] ?? '', 'title' => $prev['title'] ?? '', 'data' => is_array($prev['data'] ?? null) ? $prev['data'] : []]); }
    }
    return ['ok' => true];
}
