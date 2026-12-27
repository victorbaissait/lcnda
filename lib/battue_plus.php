<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🔦 Battue, ce qui s'ajoute (maquette docs/design/battue-ajouts.html : 📅 Les années, 🔎 Quand on trouve, ⏱ Le suivi, 🤝 Avec les autres).
 * Écran : assets/js/heritage-battue-plus.js (style assets/css/battue-plus.css). Actions « bplus_… » (api.php les envoie ici).
 *  📅 la grille des années : les coches à la main (table bplus_years) ; le reste est calculé dans la page depuis les annotations ;
 *  🕳 « registres perdus » : l'état « lost » de battue_commune_statuses (api.php) + ses années et sa cause (bplus_commune) ;
 *  📚 tables décennales : de simples annotations « Tables décennales » (save_battue_search_item) ;
 *  🎯 « Trouvé ! » : les images de l'annotation jointes à l'événement créé (found_attach, ↶ found_detach), fermer la battue avec
 *     un récapitulatif (close, ↶ close_undo) ;
 *  👥 homonymes rencontrés : il n'y a pas de liste d'homonymes « hors base » dans l'app (les homonymes de lib/homonymes_contact.php
 *     et lib/enquete_blocs.php sont des fiches de la base) : une liste dans la battue (bplus_homonyms) ;
 *  🚫 déjà parcouru : les autres battues (même commune, même type, années qui se recouvrent) et les recherches négatives des
 *     enquêtes (même cote, comme enqp_check_negative de lib/enquetes_plus.php) ; et l'inverse : bplus_battue_cote_matches() ;
 *  ⏱ temps passé par battue et par commune (comme le chrono des enquêtes : secondes + départ en cours) ; 📈 prévision de fin ;
 *  📱 mode archives : save_battue_search_item + item_media (une photo jointe à l'annotation) ;
 *  🤝 partager des communes : bplus_colis_export (registre ext.colis) ; à l'arrivée merge_preview (n'écrit rien) puis merge (↶ merge_undo) ;
 *  📣 annonce : bplus_annonce (le texte prérempli et les noms à ne pas montrer) ; rien n'est posté par l'app ;
 *  🏛 visite aux archives : bplus_visit (les registres à voir, rangés par dépôt et par cote, ce qui est en ligne à part).
 * Tables créées à la première écriture (POST) seulement ; une lecture (GET) n'écrit jamais. Consultation et invités : lecture seule,
 * ni export pour un colis, ni annonce. Essai : tests/test-battue-plus.js
 */

const BPLUS_DONE = ['found', 'not_found', 'homonym_rejected', 'homonym_verify', 'doubt_review', 'incomplete']; // un registre parcouru
const BPLUS_LOST = ['nonexistent', 'missing'];                                                               // un registre qui n'existe plus
const BPLUS_MARKS = ['done', 'lost', 'todo'];

function bplus_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function bplus_has(PDO $pdo, string $t): bool
{
    if (function_exists('db_table_exists')) { return db_table_exists($pdo, $t); }
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]); $r = (bool) $s->fetchColumn(); $s->closeCursor(); return $r;
}
function bplus_str($v, int $max = 300): string { return mb_substr(trim(str_replace("\0", '', is_scalar($v) ? (string) $v : '')), 0, $max); }
function bplus_fold(string $s): string
{
    $s = mb_strtolower(trim($s));
    if (function_exists('iconv')) { $t = @iconv('UTF-8', 'ASCII//TRANSLIT', $s); if ($t !== false) { $s = $t; } }
    return preg_replace('/[^a-z0-9]+/', '', $s) ?? '';
}
/** « 1790 », « 1790-1795 », « 1793–1802 », « vers 1788 » → [de, à] ; [0, 0] sans année */
function bplus_years(string $s): array
{
    preg_match_all('/(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)/', $s, $m);
    $y = array_map('intval', $m[1] ?? []);
    return $y ? [min($y), max($y)] : [0, 0];
}
function bplus_overlap(array $a, array $b): bool { return $a[0] && $b[0] && max($a[0], $b[0]) <= min($a[1], $b[1]); }

function bplus_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS bplus_years (battue_id INTEGER NOT NULL, insee_code TEXT NOT NULL, year INTEGER NOT NULL, mark TEXT NOT NULL DEFAULT 'done',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(battue_id, insee_code, year), FOREIGN KEY(battue_id) REFERENCES battues(id) ON DELETE CASCADE)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS bplus_commune (battue_id INTEGER NOT NULL, insee_code TEXT NOT NULL DEFAULT '', lost_years TEXT NOT NULL DEFAULT '', lost_cause TEXT NOT NULL DEFAULT '',
        seconds INTEGER NOT NULL DEFAULT 0, chrono_started TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(battue_id, insee_code), FOREIGN KEY(battue_id) REFERENCES battues(id) ON DELETE CASCADE)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS bplus_battue (battue_id INTEGER PRIMARY KEY, period_from INTEGER NOT NULL DEFAULT 0, period_to INTEGER NOT NULL DEFAULT 0,
        grid_from INTEGER NOT NULL DEFAULT 0, grid_to INTEGER NOT NULL DEFAULT 0, share_uid TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(battue_id) REFERENCES battues(id) ON DELETE CASCADE)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS bplus_homonyms (id INTEGER PRIMARY KEY AUTOINCREMENT, battue_id INTEGER NOT NULL, insee_code TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '',
        date_text TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '', cote TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(battue_id) REFERENCES battues(id) ON DELETE CASCADE)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_bplus_homonyms ON bplus_homonyms(battue_id)');
    $done = true;
}

function bplus_battue(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT b.*, c.name AS start_name, c.centroid_lat, c.centroid_lon FROM battues b LEFT JOIN commune_contours c ON c.insee_code=b.start_insee_code WHERE b.id=?');
    $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { throw new LcndaBadInput('Battue introuvable.'); }
    return $r;
}
function bplus_rows(PDO $pdo, string $sql, array $a = []): array { $s = $pdo->prepare($sql); $s->execute($a); $r = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor(); return $r; }
function bplus_one(PDO $pdo, string $sql, array $a = []) { $s = $pdo->prepare($sql); $s->execute($a); $r = $s->fetchColumn(); $s->closeCursor(); return $r; }

/** l'identifiant de partage : gardé s'il existe (colis reçu), sinon calculé sans rien écrire (même battue → même identifiant) */
function bplus_share_uid(PDO $pdo, array $b): string
{
    if (bplus_has($pdo, 'bplus_battue')) { $u = (string) bplus_one($pdo, 'SELECT share_uid FROM bplus_battue WHERE battue_id=?', [(int) $b['id']]); if ($u !== '') { return $u; } }
    return substr(sha1('lcnda-battue|' . $b['id'] . '|' . $b['created_at'] . '|' . $b['start_insee_code']), 0, 24);
}

/* ═════════ lecture : tout ce que la page ajoute (GET, rien n'est écrit) ═════════ */
function bplus_state(PDO $pdo, array $q): array
{
    $id = safe_int($q['battue_id'] ?? 0); $b = bplus_battue($pdo, $id);
    $out = ['period' => ['from' => 0, 'to' => 0, 'grid_from' => 0, 'grid_to' => 0, 'saved' => false], 'marks' => new stdClass(), 'lost' => new stdClass(),
        'time' => ['elapsed' => 0, 'running' => '', 'communes' => new stdClass()], 'homonyms' => [], 'recent_done' => 0, 'recent_days' => 30, 'ro' => bplus_kiosk()];
    [$gf, $gt] = bplus_years((string) $b['target_text'] . ' ' . (string) $b['title']); // la période devinée d'après la cible (« Naissance vers 1788 »)
    $out['period']['from'] = $gf; $out['period']['to'] = $gt;
    if (bplus_has($pdo, 'bplus_battue')) {
        foreach (bplus_rows($pdo, 'SELECT * FROM bplus_battue WHERE battue_id=?', [$id]) as $r) {
            $out['period'] = ['from' => (int) $r['period_from'], 'to' => (int) $r['period_to'], 'grid_from' => (int) $r['grid_from'], 'grid_to' => (int) $r['grid_to'], 'saved' => true];
        }
    }
    if (bplus_has($pdo, 'bplus_years')) {
        $m = [];
        foreach (bplus_rows($pdo, 'SELECT insee_code, year, mark FROM bplus_years WHERE battue_id=?', [$id]) as $r) { $m[(string) $r['insee_code']][(int) $r['year']] = (string) $r['mark']; }
        $out['marks'] = (object) array_map(static fn($x) => (object) $x, $m);
    }
    if (bplus_has($pdo, 'bplus_commune')) {
        $lost = []; $com = []; $total = 0; $run = '';
        foreach (bplus_rows($pdo, 'SELECT * FROM bplus_commune WHERE battue_id=?', [$id]) as $r) {
            $insee = (string) $r['insee_code'];
            $el = (int) $r['seconds'] + ($r['chrono_started'] !== '' ? max(0, time() - (int) strtotime((string) $r['chrono_started'])) : 0);
            $total += $el; if ($r['chrono_started'] !== '') { $run = $insee === '' ? '*' : $insee; }
            if ($insee !== '') { $com[$insee] = ['elapsed' => $el, 'running' => $r['chrono_started'] !== '']; }
            if ($insee !== '' && ($r['lost_years'] !== '' || $r['lost_cause'] !== '')) { $lost[$insee] = ['years' => (string) $r['lost_years'], 'cause' => (string) $r['lost_cause']]; }
        }
        $out['lost'] = (object) $lost; $out['time'] = ['elapsed' => $total, 'running' => $run, 'communes' => (object) $com];
    }
    if (bplus_has($pdo, 'bplus_homonyms')) {
        $out['homonyms'] = array_map(static fn($r) => ['id' => (int) $r['id'], 'insee_code' => (string) $r['insee_code'], 'name' => (string) $r['name'], 'date_text' => (string) $r['date_text'],
            'place' => (string) $r['place'], 'cote' => (string) $r['cote'], 'note' => (string) $r['note'], 'created_at' => (string) $r['created_at']],
            bplus_rows($pdo, 'SELECT * FROM bplus_homonyms WHERE battue_id=? ORDER BY name COLLATE NOCASE, id', [$id]));
    }
    // 📈 le rythme : communes passées à « Terminé » ou « Registres perdus » ces 30 derniers jours
    $out['recent_done'] = (int) bplus_one($pdo, "SELECT count(*) FROM battue_commune_statuses WHERE battue_id=? AND status IN ('done','lost') AND julianday('now') - julianday(updated_at) <= 30", [$id]);
    $out['first_done'] = (string) (bplus_one($pdo, "SELECT min(updated_at) FROM battue_commune_statuses WHERE battue_id=? AND status IN ('done','lost')", [$id]) ?: '');
    return $out;
}

/* ═════════ 🚫 déjà parcouru ═════════ */
function bplus_seen(PDO $pdo, array $q): array
{
    $battueId = safe_int($q['battue_id'] ?? 0); $except = safe_int($q['except'] ?? 0);
    $insee = bplus_str($q['insee_code'] ?? '', 12); $type = bplus_str($q['record_type'] ?? '', 40);
    $ys = bplus_years(bplus_str($q['period'] ?? '', 80)); $key = bplus_fold(bplus_str($q['register'] ?? '', 120));
    $out = [];
    if ($insee !== '' && $type !== '') {
        $rows = bplus_rows($pdo, "SELECT si.id, si.battue_id, si.period, si.register, si.status, si.updated_at, b.title AS battue_title, c.name AS commune
            FROM battue_search_items si JOIN battues b ON b.id=si.battue_id LEFT JOIN commune_contours c ON c.insee_code=si.insee_code
            WHERE si.insee_code=? AND si.record_type=? AND si.battue_id<>? AND si.id<>? AND si.status<>'todo' ORDER BY si.updated_at DESC LIMIT 200", [$insee, $type, $battueId, $except]);
        foreach ($rows as $r) {
            $ry = bplus_years((string) $r['period']); $rk = bplus_fold((string) $r['register']);
            $hit = ($ys[0] && $ry[0]) ? bplus_overlap($ys, $ry) : ($key !== '' && $rk === $key);
            if ($hit) { $out[] = ['kind' => 'battue', 'battue_id' => (int) $r['battue_id'], 'title' => (string) $r['battue_title'], 'commune' => (string) ($r['commune'] ?? ''), 'period' => (string) $r['period'], 'register' => (string) $r['register'], 'status' => (string) $r['status'], 'date' => jour_note((string) $r['updated_at'])]; }
        }
    }
    if ($key !== '' && bplus_has($pdo, 'investigation_negatives')) { // les recherches négatives des enquêtes : même cote (comme enqp_check_negative)
        foreach (bplus_rows($pdo, 'SELECT n.*, i.title AS investigation_title FROM investigation_negatives n LEFT JOIN investigations i ON i.id=n.investigation_id ORDER BY n.searched_on DESC, n.id DESC LIMIT 2000') as $r) {
            $k = function_exists('enqp_cote_key') ? enqp_cote_key((string) $r['cote']) : bplus_fold((string) $r['cote']);
            if ($k !== $key) { continue; }
            $a = (int) $r['year_from']; $ry = [$a, (int) $r['year_to'] ?: $a];
            if ($ys[0] && $a && !bplus_overlap($ys, $ry)) { continue; }
            $out[] = ['kind' => 'enquete', 'investigation_id' => (int) $r['investigation_id'], 'title' => (string) ($r['investigation_title'] ?? ''), 'register' => (string) $r['cote'], 'period' => $a ? ($ry[1] !== $a ? "$a-{$ry[1]}" : (string) $a) : '', 'date' => (string) $r['searched_on']];
        }
    }
    return ['matches' => array_slice($out, 0, 20)];
}

/** l'inverse, pour une recherche négative d'enquête (lib/enquetes_plus.php) : les annotations de battue de la même cote, années qui se recouvrent */
function bplus_battue_cote_matches(PDO $pdo, string $key, int $from, int $to): array
{
    if ($key === '' || !bplus_has($pdo, 'battue_search_items')) { return []; }
    $out = [];
    foreach (bplus_rows($pdo, "SELECT si.id, si.battue_id, si.period, si.register, si.updated_at, b.title FROM battue_search_items si JOIN battues b ON b.id=si.battue_id WHERE si.status<>'todo' AND trim(si.register)<>'' ORDER BY si.updated_at DESC LIMIT 3000") as $r) {
        $k = function_exists('enqp_cote_key') ? enqp_cote_key((string) $r['register']) : bplus_fold((string) $r['register']);
        if ($k !== $key) { continue; }
        $ry = bplus_years((string) $r['period']);
        if ($from && $ry[0] && !bplus_overlap([$from, $to ?: $from], $ry)) { continue; }
        $out[] = ['id' => -(int) $r['id'], 'investigation_id' => 0, 'battue_id' => (int) $r['battue_id'], 'investigation_title' => (string) $r['title'], // app-enquetes.js écrit « battue « … » » quand battue_id est là
            'repository' => '', 'cote' => (string) $r['register'], 'year_from' => $ry[0], 'year_to' => $ry[1], 'searched_on' => jour_note((string) $r['updated_at'])];
    }
    return $out;
}

/* ═════════ 🏛 préparer la visite aux archives ═════════ */
function bplus_dept(string $insee): string
{
    if (preg_match('/^(97\d|2A|2B|\d{2})/', strtoupper($insee), $m)) { return $m[1]; }
    return '';
}
function bplus_visit(PDO $pdo, array $q): array
{
    $id = safe_int($q['battue_id'] ?? 0); $b = bplus_battue($pdo, $id);
    $rows = bplus_rows($pdo, "SELECT si.*, c.name AS commune, a.name AS alias_name, ade.archive_service AS digest_service, ade.archive_reference AS digest_ref, ade.archive_url AS digest_url
        FROM battue_search_items si LEFT JOIN commune_contours c ON c.insee_code=si.insee_code LEFT JOIN battue_commune_aliases a ON a.id=si.alias_id
        LEFT JOIN archive_digest_entries ade ON ade.id=si.archive_digest_id
        WHERE si.battue_id=? AND si.status IN ('todo','not_online','doubt_review','incomplete')", [$id]);
    $types = function_exists('battue_target_types') ? battue_target_types() : [];
    $groups = []; $online = [];
    foreach ($rows as $r) {
        $cote = trim((string) $r['register']) !== '' ? (string) $r['register'] : (string) ($r['digest_ref'] ?? '');
        $url = trim((string) $r['url']) !== '' ? (string) $r['url'] : (string) ($r['digest_url'] ?? '');
        $dept = bplus_dept((string) $r['insee_code']);
        $depot = trim((string) ($r['digest_service'] ?? '')) !== '' ? (string) $r['digest_service'] : ($dept !== '' ? i18n_t('Archives départementales ({dept})', ['dept' => $dept]) : i18n_t('Dépôt non noté'));
        $it = ['id' => (int) $r['id'], 'insee_code' => (string) $r['insee_code'], 'commune' => (string) ($r['alias_name'] ?: $r['commune']), 'type' => (string) ($types[$r['record_type']] ?? $r['record_type']),
            'record_type' => (string) $r['record_type'], 'period' => (string) $r['period'], 'cote' => $cote, 'status' => (string) $r['status'], 'url' => $url, 'depot' => $depot, 'guessed' => trim((string) ($r['digest_service'] ?? '')) === ''];
        if ($url !== '' && $r['status'] !== 'not_online') { $online[] = $it; continue; }
        $groups[$depot][] = $it;
    }
    $nat = static fn($a, $b) => strnatcasecmp($a['cote'] ?: '~', $b['cote'] ?: '~') ?: fold_cmp((string) $a['commune'], (string) $b['commune']) ?: strnatcasecmp($a['period'], $b['period']);
    $out = [];
    foreach ($groups as $depot => $items) { usort($items, $nat); $out[] = ['depot' => (string) $depot, 'items' => $items]; }
    usort($out, static fn($a, $b) => count($b['items']) <=> count($a['items']) ?: fold_cmp((string) $a['depot'], (string) $b['depot']));
    usort($online, $nat);
    return ['battue' => ['id' => $id, 'title' => (string) $b['title']], 'groups' => $out, 'online' => $online];
}

/* ═════════ 🛡 vivants et confidentiels : jamais dans un colis ni une annonce ═════════ */
/** les fiches liées à la battue qu'on ne doit pas nommer : vivantes (ou peut-être), ou confidentielles */
function bplus_hidden_names(PDO $pdo, int $battueId): array
{
    $cols = array_column(bplus_rows($pdo, 'PRAGMA table_info(persons)'), 'name');
    $priv = in_array('is_private', $cols, true) ? ' OR COALESCE(p.is_private,0)=1' : '';
    $isPriv = $priv !== '' ? 'COALESCE(p.is_private,0)' : '0';
    $rows = bplus_rows($pdo, "SELECT p.id, p.first_name, p.last_name, p.living_status, $isPriv AS priv FROM battue_persons bp JOIN persons p ON p.id=bp.person_id WHERE bp.battue_id=? AND (COALESCE(p.living_status,'')<>'deceased'$priv)", [$battueId]);
    // une fiche « inconnue » (pas confidentielle) née il y a plus de 110 ans n'est plus vivante
    $out = [];
    foreach ($rows as $r) {
        if ($r['living_status'] === 'unknown' && !(int) $r['priv']) {
            $y = (int) bplus_one($pdo, "SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year IS NOT NULL ORDER BY e.id LIMIT 1", [(int) $r['id']]);
            if ($y && $y < (int) date_ici('Y') - 110) { continue; }
        }
        $out[] = ['id' => (int) $r['id'], 'first' => (string) $r['first_name'], 'last' => (string) $r['last_name']];
    }
    return $out;
}
function bplus_scrub(string $s, array $names): string
{
    require_once __DIR__ . '/noms_caches.php';
    $all = []; // tous les prénoms, avec ou sans accents, une virgule après le nom ; ensuite le premier prénom seul, et ce qui le suit
    foreach ($names as $n) { $all = array_merge($all, noms_ecritures(['first_name' => (string) $n['first'], 'last_name' => (string) $n['last']], [preg_split('/[\s-]+/u', trim((string) $n['first']))[0]], [], false)); }
    $s = noms_retirer($s, $all, i18n_t('une personne de la famille'));
    foreach ($names as $n) {
        $first = trim((string) preg_split('/[\s-]+/u', (string) $n['first'])[0]); $last = trim((string) $n['last']);
        if ($last === '') { continue; }
        $q = static fn($x) => preg_quote($x, '/');
        $alts = $first !== '' ? [$q($first) . '(?:-\p{L}+)?\s+' . $q($last), $q($last) . '\s+' . $q($first) . '(?:-\p{L}+)?'] : [$q($last)];
        $s = (string) preg_replace('/(?<!\p{L})(' . implode('|', $alts) . ')(?!\p{L})/iu', i18n_t('une personne de la famille'), $s);
    }
    return $s;
}

/* ═════════ 🤝 un colis avec une partie des communes ═════════ */
function bplus_colis_export(PDO $pdo, array $q): array
{
    if (bplus_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être exporté.'); }
    $id = safe_int($q['battue_id'] ?? 0); $b = bplus_battue($pdo, $id);
    $want = array_values(array_filter(array_map(static fn($x) => bplus_str($x, 12), is_array($q['communes'] ?? null) ? $q['communes'] : explode(',', (string) ($q['communes'] ?? ''))), 'strlen'));
    if ($want === ['*'] && function_exists('battue_level_map')) { $want = array_map('strval', array_keys(battue_level_map($pdo, (string) $b['start_insee_code'], max(0, min(10, (int) $b['max_level']))))); } // toute la battue
    if (!$want) { throw new LcndaBadInput('Choisis au moins une commune.'); }
    $want = array_slice(array_unique($want), 0, 2000);
    $hidden = bplus_hidden_names($pdo, $id); $sc = static fn($s) => bplus_scrub((string) $s, $hidden);
    $in = implode(',', array_fill(0, count($want), '?'));
    $names = []; foreach (bplus_rows($pdo, "SELECT insee_code, name FROM commune_contours WHERE insee_code IN ($in)", $want) as $r) { $names[(string) $r['insee_code']] = (string) $r['name']; }
    $status = []; foreach (bplus_rows($pdo, "SELECT insee_code, status FROM battue_commune_statuses WHERE battue_id=? AND insee_code IN ($in)", [$id, ...$want]) as $r) { $status[(string) $r['insee_code']] = (string) $r['status']; }
    $aliases = []; foreach (bplus_rows($pdo, "SELECT id, insee_code, name, note FROM battue_commune_aliases WHERE battue_id=? AND insee_code IN ($in)", [$id, ...$want]) as $r) { $aliases[(int) $r['id']] = $r; }
    $marks = []; $lost = [];
    if (bplus_has($pdo, 'bplus_years')) { foreach (bplus_rows($pdo, "SELECT insee_code, year, mark FROM bplus_years WHERE battue_id=? AND insee_code IN ($in)", [$id, ...$want]) as $r) { $marks[(string) $r['insee_code']][(string) $r['year']] = (string) $r['mark']; } }
    if (bplus_has($pdo, 'bplus_commune')) { foreach (bplus_rows($pdo, "SELECT insee_code, lost_years, lost_cause FROM bplus_commune WHERE battue_id=? AND insee_code IN ($in)", [$id, ...$want]) as $r) { if ($r['lost_years'] !== '' || $r['lost_cause'] !== '') { $lost[(string) $r['insee_code']] = ['years' => (string) $r['lost_years'], 'cause' => $sc($r['lost_cause'])]; } } }
    // les images : seulement celles qui ne montrent aucune fiche vivante ou confidentielle (le serveur des colis refait ses propres vérifications)
    $hiddenIds = array_column($hidden, 'id');
    $living = array_map('intval', array_column(bplus_rows($pdo, "SELECT id FROM persons WHERE COALESCE(living_status,'')='living'"), 'id'));
    $badPeople = array_flip(array_merge($hiddenIds, $living));
    $mediaOk = static function (int $mid) use ($pdo, $badPeople): bool {
        foreach (bplus_rows($pdo, "SELECT entity_type, entity_id FROM media_links WHERE media_id=?", [$mid]) as $l) {
            if ($l['entity_type'] === 'person' && isset($badPeople[(int) $l['entity_id']])) { return false; }
        }
        return true;
    };
    $communes = []; $media = [];
    foreach ($want as $insee) {
        if (!isset($names[$insee])) { continue; }
        $communes[$insee] = ['insee_code' => $insee, 'name' => $names[$insee], 'status' => $status[$insee] ?? 'not_started', 'marks' => (object) ($marks[$insee] ?? []), 'lost' => $lost[$insee] ?? null, 'aliases' => [], 'items' => []];
    }
    foreach ($aliases as $a) { if (isset($communes[(string) $a['insee_code']])) { $communes[(string) $a['insee_code']]['aliases'][] = ['name' => (string) $a['name'], 'note' => $sc($a['note'])]; } }
    foreach (bplus_rows($pdo, "SELECT * FROM battue_search_items WHERE battue_id=? AND insee_code IN ($in) ORDER BY id", [$id, ...$want]) as $it) {
        $insee = (string) $it['insee_code']; if (!isset($communes[$insee])) { continue; }
        $mids = [];
        foreach (bplus_rows($pdo, "SELECT media_id FROM media_links WHERE entity_type='battue_item' AND entity_id=? ORDER BY position, id", [(int) $it['id']]) as $m) { $mid = (int) $m['media_id']; if ($mediaOk($mid)) { $mids[] = $mid; $media[$mid] = true; } }
        $communes[$insee]['items'][] = ['alias' => isset($aliases[(int) $it['alias_id']]) ? (string) $aliases[(int) $it['alias_id']]['name'] : '', 'record_type' => (string) $it['record_type'], 'period' => (string) $it['period'],
            'register' => (string) $it['register'], 'title' => $sc($it['title']), 'status' => (string) $it['status'], 'note' => $sc($it['note']), 'url' => (string) $it['url'], 'media' => $mids];
    }
    $homs = [];
    if (bplus_has($pdo, 'bplus_homonyms')) {
        foreach (bplus_rows($pdo, "SELECT * FROM bplus_homonyms WHERE battue_id=? AND insee_code IN ($in)", [$id, ...$want]) as $h) {
            [$hy] = bplus_years((string) $h['date_text']);
            if (!$hy || $hy > (int) date_ici('Y') - 100) { continue; } // un homonyme sans date, ou de moins de 100 ans : il pourrait être vivant
            $homs[] = ['insee_code' => (string) $h['insee_code'], 'name' => $sc($h['name']), 'date_text' => (string) $h['date_text'], 'place' => (string) $h['place'], 'cote' => (string) $h['cote'], 'note' => $sc($h['note'])];
        }
    }
    $levels = function_exists('battue_level_map') ? battue_level_map($pdo, (string) $b['start_insee_code'], max(0, min(10, (int) $b['max_level']))) : [];
    foreach ($communes as $k => &$c) { $c['level'] = $levels[$k] ?? null; } unset($c);
    $title = $sc($b['title']);
    return ['title' => $title, 'icon' => '🔦', 'media' => array_keys($media), 'data' => ['format' => 'lcnda-battue-part', 'version' => 1, 'uid' => bplus_share_uid($pdo, $b),
        'battue' => ['title' => $title, 'target_type' => (string) $b['target_type'], 'target_text' => $sc($b['target_text']), 'start_insee_code' => (string) $b['start_insee_code'], 'start_name' => (string) ($b['start_name'] ?? ''), 'max_level' => (int) $b['max_level']],
        'communes' => array_values($communes), 'homonyms' => $homs]];
}

/** la battue qui reçoit : même identifiant de partage, sinon (pour une fusion) celle choisie */
function bplus_target(PDO $pdo, array $data, int $battueId): ?array
{
    if ($battueId) { return bplus_battue($pdo, $battueId); }
    $uid = bplus_str($data['uid'] ?? '', 40);
    if ($uid === '') { return null; }
    if (bplus_has($pdo, 'bplus_battue')) { $id = (int) bplus_one($pdo, 'SELECT battue_id FROM bplus_battue WHERE share_uid=?', [$uid]); if ($id) { return bplus_battue($pdo, $id); } }
    foreach (bplus_rows($pdo, 'SELECT id, created_at, start_insee_code FROM battues') as $r) { if (substr(sha1('lcnda-battue|' . $r['id'] . '|' . $r['created_at'] . '|' . $r['start_insee_code']), 0, 24) === $uid) { return bplus_battue($pdo, (int) $r['id']); } }
    return null;
}
function bplus_item_key(string $insee, string $alias, string $type, string $period, string $register): string
{
    return implode('|', [$insee, bplus_fold($alias), $type, bplus_fold($period), bplus_fold($register)]);
}
/** 🔍 l'aperçu (sans rien écrire) ou la fusion : rien de ce qui existe ici n'est écrasé */
function bplus_merge(PDO $pdo, array $d, bool $dry): array
{
    $data = is_array($d['data'] ?? null) ? $d['data'] : [];
    if (($data['format'] ?? '') !== 'lcnda-battue-part' || !is_array($data['communes'] ?? null)) { throw new LcndaBadInput('Ce fichier n’est pas un morceau de battue.'); }
    $from = bplus_str($d['from'] ?? '', 80); $map = is_array($d['map'] ?? null) ? $d['map'] : [];
    $target = bplus_target($pdo, $data, safe_int($d['battue_id'] ?? 0));
    $types = function_exists('battue_target_types') ? battue_target_types() : [];
    $sts = function_exists('battue_search_statuses') ? battue_search_statuses() : [];
    $cst = function_exists('battue_commune_statuses') ? battue_commune_statuses() : [];
    $plan = ['new_items' => [], 'same_items' => 0, 'states' => [], 'conflicts' => [], 'years' => 0, 'lost' => 0, 'homonyms' => 0, 'unknown' => [], 'target' => $target ? ['id' => (int) $target['id'], 'title' => (string) $target['title']] : null];
    $tid = $target ? (int) $target['id'] : 0;
    $have = []; $localStatus = []; $localAlias = []; $localMarks = []; $localLost = []; $localHom = [];
    if ($tid) {
        foreach (bplus_rows($pdo, 'SELECT si.*, a.name AS alias_name FROM battue_search_items si LEFT JOIN battue_commune_aliases a ON a.id=si.alias_id WHERE si.battue_id=?', [$tid]) as $r) { $have[bplus_item_key((string) $r['insee_code'], (string) ($r['alias_name'] ?? ''), (string) $r['record_type'], (string) $r['period'], (string) $r['register'])] = true; }
        foreach (bplus_rows($pdo, 'SELECT insee_code, status FROM battue_commune_statuses WHERE battue_id=?', [$tid]) as $r) { $localStatus[(string) $r['insee_code']] = (string) $r['status']; }
        foreach (bplus_rows($pdo, 'SELECT id, insee_code, name FROM battue_commune_aliases WHERE battue_id=?', [$tid]) as $r) { $localAlias[$r['insee_code'] . '|' . bplus_fold((string) $r['name'])] = (int) $r['id']; }
        if (bplus_has($pdo, 'bplus_years')) { foreach (bplus_rows($pdo, 'SELECT insee_code, year FROM bplus_years WHERE battue_id=?', [$tid]) as $r) { $localMarks[$r['insee_code'] . '|' . $r['year']] = true; } }
        if (bplus_has($pdo, 'bplus_commune')) { foreach (bplus_rows($pdo, "SELECT insee_code FROM bplus_commune WHERE battue_id=? AND (lost_years<>'' OR lost_cause<>'')", [$tid]) as $r) { $localLost[(string) $r['insee_code']] = true; } }
        if (bplus_has($pdo, 'bplus_homonyms')) { foreach (bplus_rows($pdo, 'SELECT name, date_text FROM bplus_homonyms WHERE battue_id=?', [$tid]) as $r) { $localHom[bplus_fold($r['name'] . '|' . $r['date_text'])] = true; } }
    }
    $exists = $pdo->prepare('SELECT name FROM commune_contours WHERE insee_code=?');
    $todo = ['items' => [], 'states' => [], 'marks' => [], 'lost' => [], 'homs' => [], 'aliases' => []];
    foreach (array_slice($data['communes'], 0, 3000) as $c) {
        if (!is_array($c)) { continue; }
        $insee = bplus_str($c['insee_code'] ?? '', 12); $exists->execute([$insee]); $cname = $exists->fetchColumn(); $exists->closeCursor();
        if ($cname === false) { $plan['unknown'][] = bplus_str($c['name'] ?? $insee, 120); continue; }
        $rs = bplus_str($c['status'] ?? 'not_started', 20); if (!isset($cst[$rs]) && $cst) { $rs = 'not_started'; }
        $ls = $localStatus[$insee] ?? 'not_started';
        if ($rs !== 'not_started' && $rs !== $ls) {
            if ($ls === 'not_started') { $plan['states'][] = ['insee_code' => $insee, 'commune' => (string) $cname, 'from' => $ls, 'to' => $rs]; $todo['states'][$insee] = $rs; }
            else { $plan['conflicts'][] = ['insee_code' => $insee, 'commune' => (string) $cname, 'here' => $ls, 'there' => $rs]; }
        }
        foreach (is_array($c['aliases'] ?? null) ? array_slice($c['aliases'], 0, 50) : [] as $a) { $n = bplus_str($a['name'] ?? '', 120); if ($n !== '' && !isset($localAlias[$insee . '|' . bplus_fold($n)])) { $todo['aliases'][$insee . '|' . bplus_fold($n)] = ['insee' => $insee, 'name' => $n, 'note' => bplus_str($a['note'] ?? '', 1000)]; } }
        foreach (is_array($c['items'] ?? null) ? array_slice($c['items'], 0, 2000) : [] as $it) {
            if (!is_array($it)) { continue; }
            $type = bplus_str($it['record_type'] ?? 'autre', 40); if ($types && !isset($types[$type])) { $type = 'autre'; }
            $st = bplus_str($it['status'] ?? 'todo', 30); if ($sts && !isset($sts[$st])) { $st = 'todo'; }
            $row = ['insee' => $insee, 'commune' => (string) $cname, 'alias' => bplus_str($it['alias'] ?? '', 120), 'record_type' => $type, 'period' => bplus_str($it['period'] ?? '', 80), 'register' => bplus_str($it['register'] ?? '', 120),
                'title' => bplus_str($it['title'] ?? '', 200), 'status' => $st, 'note' => bplus_str($it['note'] ?? '', 4000), 'url' => filter_var((string) ($it['url'] ?? ''), FILTER_VALIDATE_URL) ? bplus_str($it['url'], 1000) : '',
                'media' => array_values(array_filter(array_map(static fn($m) => (int) ($map['m' . (int) $m] ?? 0), is_array($it['media'] ?? null) ? $it['media'] : [])))];
            $k = bplus_item_key($insee, $row['alias'], $type, $row['period'], $row['register']);
            if (isset($have[$k])) { $plan['same_items']++; continue; }
            $have[$k] = true; $todo['items'][] = $row;
            $plan['new_items'][] = ['commune' => (string) $cname, 'type' => (string) ($types[$type] ?? $type), 'period' => $row['period'], 'register' => $row['register'], 'status' => (string) ($sts[$st] ?? $st)];
        }
        foreach ((array) ($c['marks'] ?? []) as $y => $m) { $y = (int) $y; $m = (string) $m; if ($y > 999 && $y < 2100 && in_array($m, BPLUS_MARKS, true) && !isset($localMarks[$insee . '|' . $y])) { $todo['marks'][] = [$insee, $y, $m]; $plan['years']++; } }
        if (is_array($c['lost'] ?? null) && !isset($localLost[$insee])) { $todo['lost'][$insee] = ['years' => bplus_str($c['lost']['years'] ?? '', 200), 'cause' => bplus_str($c['lost']['cause'] ?? '', 500)]; $plan['lost']++; }
    }
    foreach (is_array($data['homonyms'] ?? null) ? array_slice($data['homonyms'], 0, 2000) : [] as $h) {
        if (!is_array($h)) { continue; }
        $n = bplus_str($h['name'] ?? '', 200); $dt = bplus_str($h['date_text'] ?? '', 80);
        if ($n === '' || isset($localHom[bplus_fold($n . '|' . $dt)])) { continue; }
        $localHom[bplus_fold($n . '|' . $dt)] = true;
        $todo['homs'][] = ['insee' => bplus_str($h['insee_code'] ?? '', 12), 'name' => $n, 'date_text' => $dt, 'place' => bplus_str($h['place'] ?? '', 200), 'cote' => bplus_str($h['cote'] ?? '', 120), 'note' => bplus_str($h['note'] ?? '', 1000)];
        $plan['homonyms']++;
    }
    $plan['new_count'] = count($plan['new_items']); $plan['new_items'] = array_slice($plan['new_items'], 0, 300);
    if ($dry) { return $plan; }

    // ── la fusion ──
    bplus_ensure($pdo);
    $undo = ['created_battue' => 0, 'items' => [], 'states' => [], 'marks' => [], 'lost' => [], 'homonyms' => [], 'aliases' => []];
    $pdo->beginTransaction();
    try {
        if (!$tid) {
            $bb = is_array($data['battue'] ?? null) ? $data['battue'] : [];
            $start = bplus_str($bb['start_insee_code'] ?? '', 12); $exists->execute([$start]); $ok = $exists->fetchColumn() !== false; $exists->closeCursor();
            if (!$ok) { throw new LcndaBadInput('La commune de départ de cette battue n’existe pas ici (pays à ajouter dans « Pays des battues » ?).'); }
            $type = bplus_str($bb['target_type'] ?? 'naissance', 40); if ($types && !isset($types[$type])) { $type = 'autre'; }
            $title = bplus_str($bb['title'] ?? '', 200) ?: i18n_t('Battue reçue');
            if ($from !== '') { $title = mb_substr(i18n_t('{title} (📦 reçu de {who})', ['title' => $title, 'who' => $from]), 0, 200); }
            $pdo->prepare('INSERT INTO battues(title, target_type, target_text, start_insee_code, max_level) VALUES(?,?,?,?,?)')->execute([$title, $type, bplus_str($bb['target_text'] ?? '', 500), $start, max(0, min(10, (int) ($bb['max_level'] ?? 2)))]);
            $tid = (int) $pdo->lastInsertId(); $undo['created_battue'] = $tid;
            $pdo->prepare('INSERT OR REPLACE INTO bplus_battue(battue_id, share_uid) VALUES(?,?)')->execute([$tid, bplus_str($data['uid'] ?? '', 40)]);
        }
        $insAlias = $pdo->prepare('INSERT INTO battue_commune_aliases(battue_id, insee_code, name, note) VALUES(?,?,?,?)');
        foreach ($todo['aliases'] as $k => $a) { $insAlias->execute([$tid, $a['insee'], $a['name'], $a['note']]); $localAlias[$k] = (int) $pdo->lastInsertId(); $undo['aliases'][] = $localAlias[$k]; }
        $insItem = $pdo->prepare('INSERT INTO battue_search_items(battue_id, insee_code, alias_id, record_type, period, register, title, status, note, url) VALUES(?,?,?,?,?,?,?,?,?,?)');
        $insMl = $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?, 'battue_item', ?, ?)");
        $mOk = $pdo->prepare('SELECT 1 FROM media WHERE id=?');
        foreach ($todo['items'] as $it) {
            $aid = $it['alias'] !== '' ? ($localAlias[$it['insee'] . '|' . bplus_fold($it['alias'])] ?? null) : null;
            $note = $it['note']; if ($from !== '') { $note = trim($note . "\n" . i18n_t('📦 reçu de {who}', ['who' => $from])); }
            $insItem->execute([$tid, $it['insee'], $aid, $it['record_type'], $it['period'], $it['register'], $it['title'], $it['status'], $note, $it['url']]);
            $iid = (int) $pdo->lastInsertId(); $undo['items'][] = $iid;
            foreach ($it['media'] as $i => $mid) { $mOk->execute([$mid]); $ok = $mOk->fetchColumn(); $mOk->closeCursor(); if ($ok) { $insMl->execute([$mid, $iid, $i]); } }
        }
        $setSt = $pdo->prepare("INSERT INTO battue_commune_statuses(battue_id, insee_code, status, updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(battue_id, insee_code) DO UPDATE SET status=excluded.status, updated_at=CURRENT_TIMESTAMP");
        foreach ($todo['states'] as $insee => $st) { $insee = (string) $insee; $setSt->execute([$tid, $insee, $st]); $undo['states'][] = $insee; }
        $setY = $pdo->prepare('INSERT OR IGNORE INTO bplus_years(battue_id, insee_code, year, mark) VALUES(?,?,?,?)');
        foreach ($todo['marks'] as [$insee, $y, $m]) { $setY->execute([$tid, $insee, $y, $m]); $undo['marks'][] = [$insee, $y]; }
        $setL = $pdo->prepare("INSERT INTO bplus_commune(battue_id, insee_code, lost_years, lost_cause) VALUES(?,?,?,?) ON CONFLICT(battue_id, insee_code) DO UPDATE SET lost_years=excluded.lost_years, lost_cause=excluded.lost_cause, updated_at=CURRENT_TIMESTAMP");
        foreach ($todo['lost'] as $insee => $l) { $insee = (string) $insee; $setL->execute([$tid, $insee, $l['years'], $l['cause']]); $undo['lost'][] = $insee; }
        $insH = $pdo->prepare('INSERT INTO bplus_homonyms(battue_id, insee_code, name, date_text, place, cote, note) VALUES(?,?,?,?,?,?,?)');
        foreach ($todo['homs'] as $h) { $insH->execute([$tid, $h['insee'], $h['name'], $h['date_text'], $h['place'], $h['cote'], $h['note']]); $undo['homonyms'][] = (int) $pdo->lastInsertId(); }
        $pdo->prepare('UPDATE battues SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$tid]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    if (function_exists('log_change')) { log_change($pdo, 'battue', $tid, 'update', i18n_t('Battue : communes reçues et fusionnées'), null, ['items' => count($undo['items']), 'states' => count($undo['states'])]); }
    return ['battue_id' => $tid, 'undo' => $undo, 'plan' => $plan];
}
function bplus_merge_undo(PDO $pdo, int $tid, array $u): array
{
    bplus_ensure($pdo);
    $ids = static fn($l) => array_values(array_filter(array_map('intval', is_array($l) ? $l : [])));
    if (($cb = safe_int($u['created_battue'] ?? 0)) && $cb === $tid) { $pdo->prepare('DELETE FROM battues WHERE id=?')->execute([$cb]); return ['battue_id' => 0]; }
    foreach ($ids($u['items'] ?? []) as $iid) {
        $pdo->prepare("DELETE FROM media_links WHERE entity_type='battue_item' AND entity_id=?")->execute([$iid]);
        $pdo->prepare('DELETE FROM battue_search_items WHERE id=? AND battue_id=?')->execute([$iid, $tid]);
    }
    foreach ((array) ($u['states'] ?? []) as $insee) { $pdo->prepare('DELETE FROM battue_commune_statuses WHERE battue_id=? AND insee_code=?')->execute([$tid, bplus_str($insee, 12)]); }
    foreach ((array) ($u['marks'] ?? []) as $m) { if (is_array($m) && count($m) === 2) { $pdo->prepare('DELETE FROM bplus_years WHERE battue_id=? AND insee_code=? AND year=?')->execute([$tid, bplus_str($m[0], 12), (int) $m[1]]); } }
    foreach ((array) ($u['lost'] ?? []) as $insee) { $pdo->prepare("UPDATE bplus_commune SET lost_years='', lost_cause='' WHERE battue_id=? AND insee_code=?")->execute([$tid, bplus_str($insee, 12)]); }
    foreach ($ids($u['homonyms'] ?? []) as $hid) { $pdo->prepare('DELETE FROM bplus_homonyms WHERE id=? AND battue_id=?')->execute([$hid, $tid]); }
    foreach ($ids($u['aliases'] ?? []) as $aid) { $pdo->prepare('DELETE FROM battue_commune_aliases WHERE id=? AND battue_id=?')->execute([$aid, $tid]); }
    return ['battue_id' => $tid];
}

/* ═════════ 📣 annonce ═════════ */
function bplus_annonce(PDO $pdo, array $q): array
{
    if (bplus_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
    $id = safe_int($q['battue_id'] ?? 0); $b = bplus_battue($pdo, $id);
    $hidden = bplus_hidden_names($pdo, $id);
    $types = function_exists('battue_target_types') ? battue_target_types() : [];
    $done = bplus_rows($pdo, "SELECT s.insee_code, s.status, c.name FROM battue_commune_statuses s LEFT JOIN commune_contours c ON c.insee_code=s.insee_code WHERE s.battue_id=? AND s.status IN ('done','lost','doubt') ORDER BY c.name COLLATE NOCASE", [$id]);
    $regs = (int) bplus_one($pdo, "SELECT count(*) FROM battue_search_items WHERE battue_id=? AND status<>'todo'", [$id]);
    $type = (string) ($types[$b['target_type']] ?? $b['target_type']);
    $target = trim($type . ($b['target_text'] !== '' ? ' · ' . $b['target_text'] : ''));
    return ['title' => bplus_scrub(i18n_t('Recherche : {what}', ['what' => $target]), $hidden), 'target' => bplus_scrub($target, $hidden), 'start' => (string) ($b['start_name'] ?? ''),
        'done' => array_map(static fn($r) => ['insee_code' => (string) $r['insee_code'], 'name' => (string) ($r['name'] ?? $r['insee_code']), 'status' => (string) $r['status']], $done),
        'registers' => $regs, 'hidden_names' => array_map(static fn($n) => ['first' => $n['first'], 'last' => $n['last']], $hidden)]; // les noms à remplacer, sans leur fiche
}

/* ═════════ écritures ═════════ */
function bplus_need_battue(PDO $pdo, int $id): void { if (!$id || !bplus_one($pdo, 'SELECT 1 FROM battues WHERE id=?', [$id])) { throw new LcndaBadInput('Battue introuvable.'); } }
function bplus_chrono_row(PDO $pdo, int $bid, string $insee): array
{
    $s = $pdo->prepare('SELECT * FROM bplus_commune WHERE battue_id=? AND insee_code=?'); $s->execute([$bid, $insee]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    $r = $r ?: ['seconds' => 0, 'chrono_started' => ''];
    $el = (int) $r['seconds'] + ($r['chrono_started'] !== '' ? max(0, time() - (int) strtotime((string) $r['chrono_started'])) : 0);
    return ['elapsed' => $el, 'running' => $r['chrono_started'] !== ''];
}
function bplus_post(PDO $pdo, array $d): array
{
    if (bplus_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
    $op = (string) ($d['op'] ?? ''); $bid = safe_int($d['battue_id'] ?? 0);
    if ($op === 'merge_preview') { return bplus_merge($pdo, $d, true); } // n'écrit rien
    bplus_ensure($pdo);
    switch ($op) {
        case 'years_put': { // 📅 des coches à la main : {insee_code, marks: {année: done|lost|todo|''}} → les anciennes (↶)
            bplus_need_battue($pdo, $bid); $insee = bplus_str($d['insee_code'] ?? '', 12);
            $marks = is_array($d['marks'] ?? null) ? array_slice($d['marks'], 0, 400, true) : [];
            $before = [];
            $get = $pdo->prepare('SELECT mark FROM bplus_years WHERE battue_id=? AND insee_code=? AND year=?');
            $put = $pdo->prepare('INSERT INTO bplus_years(battue_id, insee_code, year, mark) VALUES(?,?,?,?) ON CONFLICT(battue_id, insee_code, year) DO UPDATE SET mark=excluded.mark, updated_at=CURRENT_TIMESTAMP');
            $del = $pdo->prepare('DELETE FROM bplus_years WHERE battue_id=? AND insee_code=? AND year=?');
            foreach ($marks as $y => $m) {
                $y = (int) $y; if ($y < 1000 || $y > 2100) { continue; }
                $get->execute([$bid, $insee, $y]); $old = $get->fetchColumn(); $get->closeCursor(); $before[$y] = $old === false ? '' : (string) $old;
                $m = (string) $m; if (in_array($m, BPLUS_MARKS, true)) { $put->execute([$bid, $insee, $y, $m]); } else { $del->execute([$bid, $insee, $y]); }
            }
            return ['before' => (object) $before];
        }
        case 'period': { // la période recherchée (surlignée) et l'étendue de la grille
            bplus_need_battue($pdo, $bid);
            $s = $pdo->prepare('SELECT * FROM bplus_battue WHERE battue_id=?'); $s->execute([$bid]); $old = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor();
            $v = static fn($k) => max(0, min(2100, safe_int($d[$k] ?? 0)));
            $pdo->prepare('INSERT INTO bplus_battue(battue_id, period_from, period_to, grid_from, grid_to) VALUES(?,?,?,?,?) ON CONFLICT(battue_id) DO UPDATE SET period_from=excluded.period_from, period_to=excluded.period_to, grid_from=excluded.grid_from, grid_to=excluded.grid_to, updated_at=CURRENT_TIMESTAMP')
                ->execute([$bid, $v('from'), $v('to'), $v('grid_from'), $v('grid_to')]);
            return ['before' => $old ? ['from' => (int) $old['period_from'], 'to' => (int) $old['period_to'], 'grid_from' => (int) $old['grid_from'], 'grid_to' => (int) $old['grid_to']] : null];
        }
        case 'lost': { // 🕳 les années et la cause des registres perdus
            bplus_need_battue($pdo, $bid); $insee = bplus_str($d['insee_code'] ?? '', 12); if ($insee === '') { throw new LcndaBadInput('Commune manquante.'); }
            $s = $pdo->prepare('SELECT lost_years, lost_cause FROM bplus_commune WHERE battue_id=? AND insee_code=?'); $s->execute([$bid, $insee]); $old = $s->fetch(PDO::FETCH_ASSOC) ?: ['lost_years' => '', 'lost_cause' => '']; $s->closeCursor();
            $pdo->prepare("INSERT INTO bplus_commune(battue_id, insee_code, lost_years, lost_cause) VALUES(?,?,?,?) ON CONFLICT(battue_id, insee_code) DO UPDATE SET lost_years=excluded.lost_years, lost_cause=excluded.lost_cause, updated_at=CURRENT_TIMESTAMP")
                ->execute([$bid, $insee, bplus_str($d['years'] ?? '', 200), bplus_str($d['cause'] ?? '', 500)]);
            return ['before' => ['years' => (string) $old['lost_years'], 'cause' => (string) $old['lost_cause']]];
        }
        case 'chrono': { // ⏱ start | stop | reset | set ; un seul chrono tourne par battue (lancer une commune arrête les autres)
            bplus_need_battue($pdo, $bid); $insee = bplus_str($d['insee_code'] ?? '', 12); $what = (string) ($d['what'] ?? '');
            $stop = function (string $code) use ($pdo, $bid) { $r = bplus_chrono_row($pdo, $bid, $code); $pdo->prepare("UPDATE bplus_commune SET seconds=?, chrono_started='' WHERE battue_id=? AND insee_code=?")->execute([$r['elapsed'], $bid, $code]); };
            $pdo->prepare('INSERT OR IGNORE INTO bplus_commune(battue_id, insee_code) VALUES(?,?)')->execute([$bid, $insee]);
            if ($what === 'start') { foreach (bplus_rows($pdo, "SELECT insee_code FROM bplus_commune WHERE battue_id=? AND chrono_started<>''", [$bid]) as $r) { $stop((string) $r['insee_code']); } $pdo->prepare('UPDATE bplus_commune SET chrono_started=? WHERE battue_id=? AND insee_code=?')->execute([date('Y-m-d H:i:s'), $bid, $insee]); }
            elseif ($what === 'stop') { $stop($insee); }
            elseif ($what === 'reset') { $pdo->prepare("UPDATE bplus_commune SET seconds=0, chrono_started='' WHERE battue_id=? AND insee_code=?")->execute([$bid, $insee]); }
            elseif ($what === 'set') { $pdo->prepare('UPDATE bplus_commune SET seconds=? WHERE battue_id=? AND insee_code=?')->execute([max(0, min(10_000_000, safe_int($d['seconds'] ?? 0))), $bid, $insee]); }
            else { throw new LcndaBadInput('Demande inconnue.'); }
            return bplus_chrono_row($pdo, $bid, $insee);
        }
        case 'homonym_save': {
            bplus_need_battue($pdo, $bid); $hid = safe_int($d['id'] ?? 0); $name = bplus_str($d['name'] ?? '', 200);
            if ($name === '') { throw new LcndaBadInput('Écris au moins le nom.'); }
            $vals = [bplus_str($d['insee_code'] ?? '', 12), $name, bplus_str($d['date_text'] ?? '', 80), bplus_str($d['place'] ?? '', 200), bplus_str($d['cote'] ?? '', 120), bplus_str($d['note'] ?? '', 1000)];
            if ($hid) { $pdo->prepare('UPDATE bplus_homonyms SET insee_code=?, name=?, date_text=?, place=?, cote=?, note=? WHERE id=? AND battue_id=?')->execute([...$vals, $hid, $bid]); }
            else { $pdo->prepare('INSERT INTO bplus_homonyms(insee_code, name, date_text, place, cote, note, battue_id) VALUES(?,?,?,?,?,?,?)')->execute([...$vals, $bid]); $hid = (int) $pdo->lastInsertId(); }
            return ['id' => $hid];
        }
        case 'homonym_delete': {
            $hid = safe_int($d['id'] ?? 0); $s = $pdo->prepare('SELECT * FROM bplus_homonyms WHERE id=?'); $s->execute([$hid]); $row = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
            if (!$row) { throw new LcndaBadInput('Homonyme introuvable.'); }
            $pdo->prepare('DELETE FROM bplus_homonyms WHERE id=?')->execute([$hid]);
            return ['row' => $row];
        }
        case 'homonym_restore': {
            $r = is_array($d['row'] ?? null) ? $d['row'] : []; bplus_need_battue($pdo, safe_int($r['battue_id'] ?? 0));
            $pdo->prepare('INSERT OR IGNORE INTO bplus_homonyms(id, battue_id, insee_code, name, date_text, place, cote, note, created_at) VALUES(?,?,?,?,?,?,?,?,?)')
                ->execute([safe_int($r['id'] ?? 0) ?: null, safe_int($r['battue_id']), bplus_str($r['insee_code'] ?? '', 12), bplus_str($r['name'] ?? '', 200), bplus_str($r['date_text'] ?? '', 80), bplus_str($r['place'] ?? '', 200), bplus_str($r['cote'] ?? '', 120), bplus_str($r['note'] ?? '', 1000), bplus_str($r['created_at'] ?? date('Y-m-d H:i:s'), 30)]);
            return ['ok' => true];
        }
        case 'item_media': { // 📱 la photo de la page, jointe à l'annotation
            $iid = safe_int($d['item_id'] ?? 0); $mid = safe_int($d['media_id'] ?? 0);
            if (!bplus_one($pdo, 'SELECT 1 FROM battue_search_items WHERE id=?', [$iid])) { throw new LcndaBadInput('Annotation introuvable.'); }
            if (!bplus_one($pdo, 'SELECT 1 FROM media WHERE id=?', [$mid])) { throw new LcndaBadInput('Image introuvable.'); }
            $pos = (int) bplus_one($pdo, "SELECT count(*) FROM media_links WHERE entity_type='battue_item' AND entity_id=?", [$iid]);
            $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?, 'battue_item', ?, ?)")->execute([$mid, $iid, $pos]);
            return ['link_id' => (int) $pdo->lastInsertId()];
        }
        case 'found_attach': { // 🎯 les images de l'annotation jointes à l'événement créé
            $iid = safe_int($d['item_id'] ?? 0); $eid = safe_int($d['event_id'] ?? 0);
            if (!bplus_one($pdo, 'SELECT 1 FROM events WHERE id=?', [$eid])) { throw new LcndaBadInput('Événement introuvable.'); }
            $ids = [];
            $has = $pdo->prepare("SELECT 1 FROM media_links WHERE media_id=? AND entity_type='event' AND entity_id=?");
            foreach (bplus_rows($pdo, "SELECT media_id FROM media_links WHERE entity_type='battue_item' AND entity_id=? ORDER BY position, id", [$iid]) as $i => $m) {
                $has->execute([(int) $m['media_id'], $eid]); $ex = $has->fetchColumn(); $has->closeCursor(); if ($ex) { continue; }
                $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?, 'event', ?, ?)")->execute([(int) $m['media_id'], $eid, $i]); $ids[] = (int) $pdo->lastInsertId();
            }
            return ['link_ids' => $ids];
        }
        case 'links_remove': { // ↶ des liens d'images ajoutés ici (found_attach, item_media)
            $n = 0; foreach (array_slice(array_map('intval', is_array($d['ids'] ?? null) ? $d['ids'] : []), 0, 200) as $lid) { $s = $pdo->prepare("DELETE FROM media_links WHERE id=? AND entity_type IN ('event','battue_item')"); $s->execute([$lid]); $n += $s->rowCount(); }
            return ['removed' => $n];
        }
        case 'close': { // 🏁 fermer la battue, le récapitulatif ajouté à ses notes
            $b = bplus_battue($pdo, $bid); $recap = bplus_str($d['recap'] ?? '', 4000);
            $notes = trim((string) $b['notes'] . ($recap !== '' ? "\n\n" . $recap : ''));
            $pdo->prepare("UPDATE battues SET status='closed', notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$notes, $bid]);
            return ['before' => ['status' => (string) $b['status'], 'notes' => (string) $b['notes']]];
        }
        case 'close_undo': {
            bplus_need_battue($pdo, $bid); $st = (string) ($d['status'] ?? 'open'); if (!in_array($st, ['open', 'paused', 'closed'], true)) { $st = 'open'; }
            $pdo->prepare('UPDATE battues SET status=?, notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$st, bplus_str($d['notes'] ?? '', 100000), $bid]);
            return ['ok' => true];
        }
        case 'merge': return bplus_merge($pdo, $d, false);
        case 'merge_undo': return bplus_merge_undo($pdo, $bid, is_array($d['undo'] ?? null) ? $d['undo'] : []);
    }
    throw new LcndaBadInput('Demande inconnue.');
}

function bplus_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite && bplus_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
        $r = match (true) {
            !$isWrite && $action === 'bplus_state' => bplus_state($pdo, $_GET),
            !$isWrite && $action === 'bplus_seen' => bplus_seen($pdo, $_GET),
            !$isWrite && $action === 'bplus_visit' => bplus_visit($pdo, $_GET),
            !$isWrite && $action === 'bplus_colis_export' => bplus_colis_export($pdo, $_GET),
            !$isWrite && $action === 'bplus_annonce' => bplus_annonce($pdo, $_GET),
            $isWrite && $action === 'bplus_write' => bplus_post($pdo, $payload),
            default => throw new LcndaBadInput('Demande inconnue.'),
        };
        json_response($r);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 400); }
}
