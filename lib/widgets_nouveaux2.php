<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🧩 Douze nouveaux widgets du tableau de bord, 2e moitié des « 24 idées de plus » (maquette docs/design/widgets-partout.html,
 * section 8 ; écran : assets/js/heritage-widgets-nouveaux2.js). Ici, seulement ce qui se calcule sur le serveur, en LECTURE SEULE :
 * aucune table créée, aucune écriture (db_table_exists avant chaque table facultative ; les fonctions des outils qui créent
 * leurs tables ne sont appelées que si ces tables existent déjà).
 *
 * GET api.php?action=widgets_nouveaux2&w=…   (&day=AAAA-MM-JJ : le jour de l'écran, pour « du jour » ; &skip=N : ↻ un autre)
 *   signature  ✍️ une zone « signature » des médias (media_tags.tag_type, comme Listes → Signatures et le mur des signatures)
 *   lettre     💌 une lettre : une correspondance des médias (media.correspondence_type : lettre, carte, télégramme…) ou une
 *              lettre du mois gardée (family_letters, Listes → 💌 Lettres de famille) ; &kinds=corr,mois
 *   maison     🏠 une maison de famille (houses_list de lib/houses.php : le plan, le lieu, les époques, les habitants)
 *   edifice    ⛪ une fiche d'édifice (tables sites / site_events / site_people de lib/edifices.php) et ses actes, par sorte
 *   oeuvre     🎨 une fiche de « Tout ce qui a été créé ou vécu » (table items, mêmes sortes que lib/creations.php)
 *   cousin     🧑‍🤝‍🧑 une personne éloignée de la personne de départ, et le nom du lien (pa_blood_link de lib/people_audit.php,
 *              celui de « 🧭 Ton lien avec cette personne ») ; &min=cousin|issu|all
 *   vivaient   🌍 qui de la famille vivait une année donnée (&year=AAAA), pour « Ce jour-là dans l'histoire »
 *   sepultures 🪦 les sépultures notées (graves, grave_persons) avec la Toussaint ou un anniversaire de décès qui approche ; &days=N
 *   lire       📚 les prochains numéros, livres, documentaires à lire ou à voir (periodical_issues, data.read vide) ; &limit=N
 *   village    🏘 les communes de la famille (villages_list) ; metier 🛠 les métiers notés (trades_list, &mine=1) : en consultation,
 *              comptés sans les personnes cachées
 *
 * Confidentialité : une fiche confidentielle (et un événement confidentiel) n'apparaît jamais ; en mode consultation et pour un
 * appareil invité (kiosk_state), ni les vivants ni les vivants probables (df_hidden_people de lib/dates_feter.php, la règle de
 * l'export « Pour partager ») ; les lettres du mois et la liste de lecture (organisation personnelle) ne sortent pas du tout.
 */

require_once __DIR__ . '/dates_feter.php';

function wn2_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** les fiches à ne pas montrer : confidentielles toujours ; en consultation aussi les vivants (et vivants probables) */
function wn2_hidden(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) { return $cache; }
    if (wn2_kiosk()) {
        try { return $cache = array_fill_keys(array_keys(df_hidden_people($pdo)), true); }
        catch (Throwable $_) { return $cache = array_fill_keys(array_map('intval', $pdo->query('SELECT id FROM persons')->fetchAll(PDO::FETCH_COLUMN)), true); } // dans le doute, personne
    }
    return $cache = wn2_col($pdo, 'persons', 'is_private') ? array_fill_keys(array_map('intval', $pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1')->fetchAll(PDO::FETCH_COLUMN)), true) : [];
}

function wn2_col(PDO $pdo, string $t, string $c): bool
{
    $s = $pdo->prepare('SELECT 1 FROM pragma_table_info(?) WHERE name=?'); $s->execute([$t, $c]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    return $ok;
}

/** le jour de l'écran (AAAA-MM-JJ, une vraie date : « 2026-13-40 » ferait planter DateTimeImmutable), sinon celui du serveur */
function wn2_day(array $q): string
{
    $d = is_scalar($q['day'] ?? null) ? (string) $q['day'] : '';
    return preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $d, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? $d : date_ici('Y-m-d');
}

/** le n-ième du jour : stable toute la journée, ↻ (skip) passe au suivant */
function wn2_pick(array $list, string $salt, array $q): ?array
{
    if (!$list) { return null; }
    $skip = max(0, min(100000, safe_int($q['skip'] ?? 0)));
    return $list[(int) ((crc32('lcnda-' . $salt . '|' . wn2_day($q)) + $skip) % count($list))];
}

/** naissance et décès (années) de quelques fiches → [id => ['name', 'by', 'dy', 'gender']] */
function wn2_people(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) { return []; }
    $out = [];
    foreach (array_chunk($ids, 900) as $ch) {
        $in = implode(',', $ch);
        foreach ($pdo->query("SELECT p.id, p.gender, TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) AS name,
                (SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','BAPM','CHR')) AS by,
                (SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI','CREM')) AS dy
                FROM persons p WHERE p.id IN ($in)") as $r) {
            $out[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => (string) $r['name'] !== '' ? (string) $r['name'] : 'Sans nom', 'gender' => (string) $r['gender'],
                'by' => $r['by'] === null ? null : (int) $r['by'], 'dy' => $r['dy'] === null ? null : (int) $r['dy']];
        }
    }
    return $out;
}

/** les médias qui montrent une fiche cachée (liée, encadrée sur l'image, ou par un événement confidentiel) */
function wn2_media_blocked(PDO $pdo, array $ids): array
{
    $hidden = wn2_hidden($pdo); $blocked = [];
    $priv = wn2_col($pdo, 'events', 'is_private');
    foreach (array_chunk(array_values(array_unique(array_map('intval', $ids))), 900) as $ch) {
        if (!$ch) { continue; }
        $list = implode(',', $ch);
        foreach ($pdo->query("SELECT media_id, entity_id FROM media_links WHERE entity_type='person' AND media_id IN ($list)") as $l) { if (isset($hidden[(int) $l['entity_id']])) { $blocked[(int) $l['media_id']] = true; } }
        foreach ($pdo->query('SELECT ml.media_id, e.person_id, f.partner1_id, f.partner2_id' . ($priv ? ', COALESCE(e.is_private,0) AS ep' : ', 0 AS ep') . " FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id LEFT JOIN families f ON f.id=e.family_id WHERE ml.media_id IN ($list)") as $l) {
            if ((int) $l['ep'] === 1 || isset($hidden[(int) $l['person_id']]) || isset($hidden[(int) $l['partner1_id']]) || isset($hidden[(int) $l['partner2_id']])) { $blocked[(int) $l['media_id']] = true; }
        }
        foreach ($pdo->query("SELECT ml.media_id, f.partner1_id, f.partner2_id FROM media_links ml JOIN families f ON ml.entity_type='family' AND f.id=ml.entity_id WHERE ml.media_id IN ($list)") as $l) {
            if (isset($hidden[(int) $l['partner1_id']]) || isset($hidden[(int) $l['partner2_id']])) { $blocked[(int) $l['media_id']] = true; }
        }
        if (db_table_exists($pdo, 'media_tags')) {
            foreach ($pdo->query("SELECT media_id, person_id FROM media_tags WHERE media_id IN ($list)") as $l) { if (isset($hidden[(int) $l['person_id']])) { $blocked[(int) $l['media_id']] = true; } }
        }
    }
    return $blocked;
}

function wn2_get(PDO $pdo, array $q): array
{
    $w = is_scalar($q['w'] ?? null) ? (string) $q['w'] : '';
    return match ($w) {
        'signature' => wn2_signature($pdo, $q),
        'lettre' => wn2_letter($pdo, $q),
        'maison' => wn2_house($pdo, $q),
        'edifice' => wn2_site($pdo, $q),
        'oeuvre' => wn2_creation($pdo, $q),
        'cousin' => wn2_cousin($pdo, $q),
        'vivaient' => wn2_alive($pdo, $q),
        'sepultures' => wn2_graves($pdo, $q),
        'lire' => wn2_reading($pdo, $q),
        'village' => wn2_villages($pdo),
        'metier' => wn2_trades($pdo),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}

/* ═════════════ 🏘 le village du jour, 🛠 le métier d'un ancêtre ═════════════
 * Pour le propriétaire : exactement les listes de Listes → Fiche d'un village (villages_list) et Métiers anciens (trades_list).
 * En consultation et pour un invité : les mêmes, comptées SANS les personnes cachées (vivants, vivants probables, fiches
 * confidentielles) : une commune ou un métier que seuls des vivants portent ne sort pas, et les nombres ne les comptent pas. */
function wn2_villages(PDO $pdo): array
{
    if (!function_exists('villages_list')) { require_once __DIR__ . '/village.php'; }
    $list = villages_list($pdo);
    if (!wn2_kiosk()) { return ['villages' => $list]; }
    $hidden = wn2_hidden($pdo);
    $key = [];
    foreach ($pdo->query('SELECT id, name, county, admin4_code FROM places', PDO::FETCH_ASSOC) as $pl) { $key[(int) $pl['id']] = village_key($pl); }
    $agg = [];
    $famCol = wn2_col($pdo, 'events', 'family_id');
    $sql = 'SELECT e.place_id, e.person_id, e.year' . ($famCol ? ', f.partner1_id, f.partner2_id FROM events e LEFT JOIN families f ON f.id=e.family_id' : ', NULL AS partner1_id, NULL AS partner2_id FROM events e') . ' WHERE e.place_id IS NOT NULL';
    foreach ($pdo->query($sql, PDO::FETCH_ASSOC) as $e) {
        $who = array_filter([(int) $e['person_id'], (int) $e['partner1_id'], (int) $e['partner2_id']]);
        if (array_filter($who, static fn($id) => isset($hidden[$id]))) { continue; }
        $k = $key[(int) $e['place_id']] ?? null; if ($k === null) { continue; }
        $a = &$agg[$k];
        $a ??= ['events' => 0, 'persons' => [], 'from' => null, 'to' => null];
        $a['events']++;
        if ((int) $e['person_id']) { $a['persons'][(int) $e['person_id']] = true; }
        if ($e['year'] !== null && (int) $e['year']) { $y = (int) $e['year']; $a['from'] = $a['from'] === null ? $y : min($a['from'], $y); $a['to'] = $a['to'] === null ? $y : max($a['to'], $y); }
        unset($a);
    }
    $out = [];
    foreach ($list as $v) {
        $a = $agg[$v['key']] ?? null;
        if (!$a || !$a['persons']) { continue; } // seulement des personnes cachées (ou personne) : la commune ne se montre pas
        $out[] = ['events' => $a['events'], 'persons' => count($a['persons']), 'from' => $a['from'], 'to' => $a['to']] + $v;
    }
    return ['villages' => $out, 'kiosk' => true];
}

function wn2_trades(PDO $pdo): array
{
    if (!function_exists('trades_list')) { require_once __DIR__ . '/metiers_anciens.php'; }
    $r = trades_list($pdo, ['mine' => 1]);
    if (!wn2_kiosk()) { return $r; }
    $hidden = wn2_hidden($pdo);
    $count = [];
    foreach (trade_occupations($pdo) as $val => $who) {
        $k = trade_key_for((string) $val);
        foreach (array_keys($who) as $pid) { if (!isset($hidden[(int) $pid])) { $count[$k][(int) $pid] = true; } }
    }
    $rows = [];
    foreach ($r['trades'] ?? [] as $t) {
        $n = count($count[$t['key']] ?? []);
        if ($n > 0) { $t['people'] = $n; $rows[] = $t; } // un métier que seuls des vivants exercent (« perso-… » : écrit sur leur fiche) ne sort pas
    }
    $r['trades'] = $rows; $r['kiosk'] = true;
    return $r;
}

/* ═════════════ ✍️ la signature du jour ═════════════ */
function wn2_signature(PDO $pdo, array $q): array
{
    if (!db_table_exists($pdo, 'media_tags') || !wn2_col($pdo, 'media_tags', 'tag_type')) { return ['item' => null, 'total' => 0]; }
    $sealed = function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '';
    $mask = function_exists('vis_masked_sql') ? vis_masked_sql('m.id') : '';
    $rows = $pdo->query("SELECT t.id, t.media_id, t.person_id, t.x, t.y, t.w, t.h, m.filename, m.title, m.document_title, m.document_reference, m.date_text
        FROM media_tags t JOIN media m ON m.id=t.media_id WHERE t.tag_type='signature' AND m.media_type='image' AND COALESCE(m.filename,'')<>'' AND t.w>0 AND t.h>0" . $sealed . $mask . ' ORDER BY t.id')->fetchAll(PDO::FETCH_ASSOC);
    if (!$rows) { return ['item' => null, 'total' => 0]; }
    $blocked = wn2_media_blocked($pdo, array_column($rows, 'media_id'));
    $hidden = wn2_hidden($pdo);
    $rows = array_values(array_filter($rows, static fn($r) => !isset($blocked[(int) $r['media_id']]) && !isset($hidden[(int) $r['person_id']])));
    $r = wn2_pick($rows, 'signature', $q);
    if (!$r) { return ['item' => null, 'total' => 0]; }
    $p = wn2_people($pdo, [(int) $r['person_id']])[(int) $r['person_id']] ?? null;
    return ['total' => count($rows), 'item' => ['media_id' => (int) $r['media_id'], 'filename' => (string) $r['filename'], 'x' => (float) $r['x'], 'y' => (float) $r['y'], 'w' => (float) $r['w'], 'h' => (float) $r['h'],
        'act' => trim((string) ($r['document_title'] ?: $r['title'])), 'ref' => (string) $r['document_reference'], 'date_text' => (string) $r['date_text'], 'person' => $p]];
}

/* ═════════════ 💌 une lettre de famille au hasard ═════════════ */
function wn2_letter(PDO $pdo, array $q): array
{
    $kinds = array_values(array_intersect(explode(',', is_scalar($q['kinds'] ?? null) ? (string) $q['kinds'] : ''), ['corr', 'mois'])) ?: ['corr', 'mois'];
    $pool = [];
    if (in_array('corr', $kinds, true) && wn2_col($pdo, 'media', 'correspondence_type')) {
        $mask = (function_exists('sealed_media_sql') ? sealed_media_sql($pdo) : '') . (function_exists('vis_masked_sql') ? vis_masked_sql('m.id') : '');
        $rows = $pdo->query("SELECT m.id, m.title, m.media_type, m.filename, m.thumbnail, m.date_text, m.correspondence_type AS ctype, m.correspondent_name, m.correspondent_json, m.transcription, m.description
            FROM media m WHERE TRIM(COALESCE(m.correspondence_type,''))<>''" . $mask . ' ORDER BY m.id')->fetchAll(PDO::FETCH_ASSOC);
        $blocked = wn2_media_blocked($pdo, array_column($rows, 'id'));
        foreach ($rows as $r) { if (!isset($blocked[(int) $r['id']])) { $pool[] = ['k' => 'corr'] + $r; } }
    }
    if (in_array('mois', $kinds, true) && !wn2_kiosk() && db_table_exists($pdo, 'family_letters')) { // la lettre du mois nomme les vivants (prénom et âge) : pas en consultation
        foreach ($pdo->query("SELECT id, month, title, number, body_html FROM family_letters WHERE COALESCE(deleted_at,'')='' ORDER BY id")->fetchAll(PDO::FETCH_ASSOC) as $r) { $pool[] = ['k' => 'mois'] + $r; }
    }
    $r = wn2_pick($pool, 'lettre', $q);
    if (!$r) { return ['letter' => null, 'total' => 0, 'kinds' => $kinds]; }
    $plain = static fn(string $s, int $n) => mb_substr(trim((string) preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(str_replace(['</p>', '<br>', '<br/>', '<br />'], ' ', $s)), ENT_QUOTES | ENT_HTML5, 'UTF-8'))), 0, $n);
    if ($r['k'] === 'mois') {
        return ['total' => count($pool), 'kinds' => $kinds, 'letter' => ['kind' => 'mois', 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'month' => (string) $r['month'], 'number' => (int) $r['number'], 'lines' => $plain((string) $r['body_html'], 260)]];
    }
    // qui : les fiches reliées au média (l'expéditeur ou le destinataire) et les correspondants notés
    $hidden = wn2_hidden($pdo);
    $s = $pdo->prepare("SELECT entity_id FROM media_links WHERE media_id=? AND entity_type='person' ORDER BY position, id LIMIT 4"); $s->execute([(int) $r['id']]);
    $linked = array_values(array_filter(array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)), static fn($id) => !isset($hidden[$id])));
    $people = wn2_people($pdo, $linked);
    $corr = [];
    $j = json_decode((string) $r['correspondent_json'], true);
    if (is_array($j)) { foreach ($j as $c) { if (!is_array($c)) { continue; } $cid = (int) ($c['id'] ?? 0); if ($cid && isset($hidden[$cid])) { continue; } $n = trim((string) ($c['name'] ?? '')); if ($n !== '') { $corr[] = ['id' => $cid, 'name' => mb_substr($n, 0, 120)]; } } }
    elseif (trim((string) $r['correspondent_name']) !== '') { foreach (explode(',', (string) $r['correspondent_name']) as $n) { if (trim($n) !== '') { $corr[] = ['id' => 0, 'name' => mb_substr(trim($n), 0, 120)]; } } }
    $text = trim((string) $r['transcription']) !== '' ? (string) $r['transcription'] : (string) $r['description'];
    return ['total' => count($pool), 'kinds' => $kinds, 'letter' => ['kind' => 'corr', 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'type' => (string) $r['ctype'], 'date_text' => (string) $r['date_text'],
        'media_type' => (string) $r['media_type'], 'filename' => (string) $r['filename'], 'thumbnail' => (string) $r['thumbnail'],
        'people' => array_values($people), 'correspondents' => array_slice($corr, 0, 4), 'lines' => $plain($text, 260)]];
}

/* ═════════════ 🏠 une maison de famille ═════════════ */
function wn2_house(PDO $pdo, array $q): array
{
    if (!db_table_exists($pdo, 'houses') || !db_table_exists($pdo, 'house_models')) { return ['house' => null, 'total' => 0]; } // houses_list ne crée rien quand les deux tables sont là
    require_once __DIR__ . '/houses.php';
    $list = houses_list($pdo);
    usort($list, static fn($a, $b) => $a['id'] <=> $b['id']);
    $hidden = wn2_hidden($pdo);
    // 🔒 consultation : la maison où n'ont vécu que des personnes cachées (les vivants d'aujourd'hui) ne se montre pas (son nom, son lieu les situent)
    if (wn2_kiosk()) {
        $list = array_values(array_filter($list, static function ($h) use ($hidden) {
            $ids = array_map(static fn($p) => (int) ($p['id'] ?? 0), is_array($h['links']['people'] ?? null) ? $h['links']['people'] : []);
            return !$ids || array_filter($ids, static fn($id) => !isset($hidden[$id]));
        }));
    }
    $h = wn2_pick($list, 'maison', $q);
    if (!$h) { return ['house' => null, 'total' => 0]; }
    $people = array_values(array_filter($h['links']['people'] ?? [], static fn($p) => !isset($hidden[(int) $p['id']])));
    $info = wn2_people($pdo, array_column($people, 'id'));
    $years = array_filter(array_merge(array_column($info, 'by'), array_column($info, 'dy')));
    $thumb = preg_match('#^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$#', (string) $h['thumb']) ? (string) $h['thumb'] : '';
    return ['total' => count($list), 'house' => ['id' => (int) $h['id'], 'name' => (string) $h['name'], 'place' => (string) $h['place'], 'period' => (string) $h['period'], 'thumb' => $thumb,
        'floors' => (int) $h['floors'], 'rooms' => (int) $h['rooms'], 'from' => $years ? min($years) : null, 'to' => $years ? max($years) : null,
        'people' => array_map(static fn($p) => ['id' => (int) $p['id'], 'name' => $info[(int) $p['id']]['name'] ?? (string) $p['label'], 'how' => array_slice((array) ($p['how'] ?? []), 0, 2)], array_slice($people, 0, 8)),
        'people_count' => count($people)]];
}

/* ═════════════ ⛪ un édifice de la famille ═════════════ */
const WN2_SITE_KIND = ['chateau' => 'Château', 'chateau_fort' => 'Château fort', 'forteresse' => 'Forteresse', 'manoir' => 'Manoir', 'maison_forte' => 'Maison forte', 'tour' => 'Tour', 'motte' => 'Motte castrale',
    'eglise' => 'Église', 'chapelle' => 'Chapelle', 'collegiale' => 'Collégiale', 'cathedrale' => 'Cathédrale', 'basilique' => 'Basilique', 'abbaye' => 'Abbaye', 'prieure' => 'Prieuré', 'monastere' => 'Monastère',
    'couvent' => 'Couvent', 'commanderie' => 'Commanderie', 'temple' => 'Temple', 'synagogue' => 'Synagogue', 'mosquee' => 'Mosquée'];
function wn2_site(PDO $pdo, array $q): array
{
    if (!db_table_exists($pdo, 'sites')) { return ['site' => null, 'total' => 0]; }
    $hasEv = db_table_exists($pdo, 'site_events'); $hasPe = db_table_exists($pdo, 'site_people');
    $rows = $pdo->query("SELECT s.id, s.kind, s.name, s.commune, s.built_from, s.built_to, s.state, s.patron_saint, p.name AS place_name, p.county FROM sites s LEFT JOIN places p ON p.id=s.place_id ORDER BY s.id")->fetchAll(PDO::FETCH_ASSOC);
    $r = wn2_pick($rows, 'edifice', $q);
    if (!$r) { return ['site' => null, 'total' => 0]; }
    $id = (int) $r['id']; $acts = []; $nActs = 0; $people = 0;
    if ($hasEv) {
        $priv = wn2_col($pdo, 'events', 'is_private') ? ' AND COALESCE(ev.is_private,0)=0' : '';
        $s = $pdo->prepare("SELECT t.gedcom_tag AS tag, t.label, count(*) AS n FROM site_events se JOIN events ev ON ev.id=se.event_id JOIN event_types t ON t.id=ev.event_type_id WHERE se.site_id=?$priv GROUP BY t.id ORDER BY n DESC");
        $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $a) { $acts[] = ['tag' => (string) $a['tag'], 'label' => (string) $a['label'], 'n' => (int) $a['n']]; $nActs += (int) $a['n']; }
    }
    if ($hasPe) { $s = $pdo->prepare('SELECT count(*) FROM site_people WHERE site_id=?'); $s->execute([$id]); $people = (int) $s->fetchColumn(); }
    return ['total' => count($rows), 'site' => ['id' => $id, 'kind' => (string) $r['kind'], 'kind_label' => i18n_sens(WN2_SITE_KIND, ['tour' => 'tower'])[(string) $r['kind']] ?? 'Édifice', 'name' => (string) $r['name'],
        'commune' => trim((string) ($r['commune'] ?: $r['place_name'])), 'county' => (string) $r['county'], 'built_from' => $r['built_from'] === null ? null : (int) $r['built_from'],
        'built_to' => $r['built_to'] === null ? null : (int) $r['built_to'], 'state' => (string) $r['state'], 'patron_saint' => (string) $r['patron_saint'],
        'acts' => array_slice($acts, 0, 5), 'acts_total' => $nActs, 'people' => $people]];
}

/* ═════════════ 🎨 une œuvre de la famille ═════════════ */
function wn2_creation(PDO $pdo, array $q): array
{
    if (!db_table_exists($pdo, 'items')) { return ['item' => null, 'total' => 0]; }
    $hidden = wn2_hidden($pdo);
    $rows = $pdo->query("SELECT i.id, i.type_key, i.person_id, i.title, i.year, i.date_text, i.data, COALESCE(pl.name,'') AS place FROM items i JOIN persons p ON p.id=i.person_id LEFT JOIN places pl ON pl.id=i.place_id
        WHERE i.type_key<>'profile' AND substr(i.type_key, 1, 8)<>'profile_' AND TRIM(COALESCE(i.title,''))<>'' ORDER BY i.id")->fetchAll(PDO::FETCH_ASSOC);
    $rows = array_values(array_filter($rows, static fn($r) => !isset($hidden[(int) $r['person_id']])));
    $r = wn2_pick($rows, 'oeuvre', $q);
    if (!$r) { return ['item' => null, 'total' => 0]; }
    $type = ['label' => (string) $r['type_key'], 'icon' => '🎨'];
    try { require_once __DIR__ . '/creations.php'; if (function_exists('creations_types') && defined('ART_BUILTIN_TYPES')) { $t = creations_types($pdo, [(string) $r['type_key']])[(string) $r['type_key']] ?? null; if ($t) { $type = ['label' => $t['label'], 'icon' => $t['icon']]; } } } catch (Throwable $_) {}
    $d = json_decode((string) $r['data'], true); $d = is_array($d) ? $d : [];
    $thumb = ''; // seulement une image de l'app (rien sur Internet)
    foreach (is_array($d['photos'] ?? null) ? $d['photos'] : [] as $x) { if (is_array($x) && !empty($x['f'])) { $thumb = 'media/' . rawurlencode((string) $x['f']); break; } }
    $owner = wn2_people($pdo, [(int) $r['person_id']])[(int) $r['person_id']] ?? null;
    return ['total' => count($rows), 'item' => ['id' => (int) $r['id'], 'kind' => (string) $r['type_key'], 'kind_label' => $type['label'], 'icon' => $type['icon'], 'title' => (string) $r['title'],
        'year' => $r['year'] === null ? null : (int) $r['year'], 'date_text' => (string) $r['date_text'], 'place' => (string) $r['place'], 'thumb' => $thumb, 'owner' => $owner]];
}

/* ═════════════ 🧑‍🤝‍🧑 le cousin du jour ═════════════ */
/** toute la parenté de sang de la racine hors lignée directe : id => [a, b] (a : générations jusqu'à l'ancêtre commun, b : de la racine) */
function wn2_kin_all(PDO $pdo, int $root): array
{
    require_once __DIR__ . '/people_audit.php';
    $anc = pa_ancestors($pdo, $root, 30);
    $kids = [];
    foreach (pa_parent_map($pdo) as $child => $parents) { foreach ($parents as $p) { $kids[$p][] = (int) $child; } }
    // en partant de chaque ancêtre (coût b) vers ses descendants (coût +1) : chacun reçoit le lien le plus court
    $best = []; $buckets = [];
    foreach ($anc as $id => $b) { $buckets[$b][] = [(int) $id, 0, (int) $b]; }
    $done = [];
    for ($cost = 0; $cost <= 80 && $buckets; $cost++) {
        foreach ($buckets[$cost] ?? [] as [$id, $a, $b]) {
            if (isset($done[$id])) { continue; }
            $done[$id] = true;
            if ($a >= 1 && $b >= 1) { $best[$id] = [$a, $b]; }
            foreach ($kids[$id] ?? [] as $c) { if (!isset($done[$c]) && !isset($anc[$c])) { $buckets[$cost + 1][] = [$c, $a + 1, $b]; } }
        }
        unset($buckets[$cost]);
    }
    return $best;
}
function wn2_cousin(PDO $pdo, array $q): array
{
    require_once __DIR__ . '/people_audit.php';
    $root = pa_root($pdo, 0);
    if (!$root) { return ['person' => null, 'total' => 0, 'root' => null]; }
    $min = in_array($q['min'] ?? '', ['cousin', 'issu', 'all'], true) ? (string) $q['min'] : 'cousin';
    $all = calc_cached($pdo, 'wn2_kin_' . $root, ['persons', 'families', 'family_children'], [$root, 1], static fn() => wn2_kin_all($pdo, $root));
    $hidden = wn2_hidden($pdo);
    $animal = wn2_col($pdo, 'persons', 'kind') ? array_fill_keys(array_map('intval', $pdo->query("SELECT id FROM persons WHERE COALESCE(kind,'human')='animal'")->fetchAll(PDO::FETCH_COLUMN)), true) : [];
    $cands = [];
    foreach ($all as $id => [$a, $b]) {
        if (isset($hidden[(int) $id]) || isset($animal[(int) $id])) { continue; }
        $ok = match ($min) { 'all' => true, 'issu' => $a >= 3 && $b >= 3, default => $a >= 2 && $b >= 2 };
        if ($ok) { $cands[] = (int) $id; }
    }
    sort($cands);
    $rootInfo = isset($hidden[$root]) ? null : (wn2_people($pdo, [$root])[$root] ?? null);
    $pick = wn2_pick(array_map(static fn($id) => [$id], $cands), 'cousin', $q);
    if (!$pick) { return ['person' => null, 'total' => 0, 'all' => count($all), 'root' => $rootInfo, 'min' => $min]; }
    $id = $pick[0];
    $link = pa_blood_link($pdo, $id, $root);
    $via = $link['via'] ?? null;
    if ($via && isset($hidden[(int) $via['id']])) { $via = null; }
    $common = array_values(array_filter(array_map('intval', $link['common'] ?? []), static fn($c) => !isset($hidden[$c])));
    return ['total' => count($cands), 'all' => count($all), 'min' => $min, 'root' => $rootInfo,
        'person' => wn2_people($pdo, [$id])[$id] ?? null, 'label' => (string) ($link['label'] ?? ''), 'a' => (int) ($link['a'] ?? $all[$id][0]), 'b' => (int) ($link['b'] ?? $all[$id][1]),
        'via' => $via, 'common' => array_values(wn2_people($pdo, array_slice($common, 0, 2)))];
}

/* ═════════════ 🌍 qui de la famille vivait cette année-là ═════════════ */
function wn2_alive(PDO $pdo, array $q): array
{
    $y = max(1000, min((int) date_ici('Y'), safe_int($q['year'] ?? 0)));
    $hidden = wn2_hidden($pdo);
    $animal = wn2_col($pdo, 'persons', 'kind') ? " AND COALESCE(p.kind,'human')<>'animal'" : '';
    $s = $pdo->prepare("SELECT p.id, b.by, d.dy FROM persons p
        JOIN (SELECT e.person_id, MIN(e.year) AS by FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','BAPM','CHR') AND e.year IS NOT NULL GROUP BY e.person_id) b ON b.person_id=p.id
        LEFT JOIN (SELECT e.person_id, MIN(e.year) AS dy FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.year IS NOT NULL GROUP BY e.person_id) d ON d.person_id=p.id
        WHERE b.by<=:y AND (d.dy>=:y OR (d.dy IS NULL AND b.by>:old))$animal ORDER BY b.by, p.id");
    $s->bindValue(':y', $y, PDO::PARAM_INT); $s->bindValue(':old', $y - 100, PDO::PARAM_INT); // des nombres : la sous-requête n'a pas d'affinité, un texte y serait toujours « plus grand »
    $s->execute();
    $ids = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if (!isset($hidden[(int) $r['id']])) { $ids[] = (int) $r['id']; } }
    $some = array_values(wn2_people($pdo, array_slice($ids, 0, 3))); // les plus âgés cette année-là
    return ['year' => $y, 'count' => count($ids), 'people' => array_map(static fn($p) => $p + ['age' => $p['by'] !== null ? $y - $p['by'] : null], $some)];
}

/* ═════════════ 🪦 sépultures à visiter ═════════════ */
function wn2_graves(PDO $pdo, array $q): array
{
    if (!db_table_exists($pdo, 'graves') || !db_table_exists($pdo, 'grave_persons')) { return ['graves' => [], 'total' => 0, 'toussaint' => null]; }
    $day = wn2_day($q); $days = max(1, min(366, safe_int($q['days'] ?? 30) ?: 30));
    $today = new DateTimeImmutable($day);
    /** dans combien de jours revient le jj/mm, et l'année où il revient → [jours, année] */
    $until = static function (int $m, int $d) use ($today): array {
        $y = (int) $today->format('Y');
        for ($k = 0; $k < 5; $k++) { if (!checkdate($m, $d, $y + $k)) { continue; } $t = new DateTimeImmutable(sprintf('%04d-%02d-%02d', $y + $k, $m, $d)); if ($t >= $today) { return [(int) $today->diff($t)->days, $y + $k]; } }
        return [999, $y];
    };
    $toussaint = $until(11, 1)[0];
    $hidden = wn2_hidden($pdo);
    $rows = $pdo->query("SELECT g.id, g.cemetery_name, g.city, g.plan_ref, g.condition_state, g.grave_exists, gp.person_id,
            (SELECT e.sort_date FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=gp.person_id AND t.gedcom_tag IN ('DEAT','BURI') AND e.sort_date LIKE '____-__-__%' ORDER BY (t.gedcom_tag='DEAT') DESC LIMIT 1) AS dsort
        FROM graves g JOIN grave_persons gp ON gp.grave_id=g.id ORDER BY g.id, gp.position, gp.id")->fetchAll(PDO::FETCH_ASSOC);
    $info = wn2_people($pdo, array_column($rows, 'person_id'));
    $out = [];
    foreach ($rows as $r) {
        $pid = (int) $r['person_id'];
        if (isset($hidden[$pid])) { continue; }
        $g = &$out[(int) $r['id']];
        $g ??= ['id' => (int) $r['id'], 'cemetery' => (string) $r['cemetery_name'], 'city' => (string) $r['city'], 'plan' => (string) $r['plan_ref'], 'state' => (string) $r['condition_state'], 'exists' => (int) $r['grave_exists'], 'people' => [], 'next' => null];
        $p = $info[$pid] ?? ['id' => $pid, 'name' => 'Sans nom', 'by' => null, 'dy' => null];
        $ann = null;
        if (preg_match('/^(\d{4})-(\d\d)-(\d\d)/', (string) $r['dsort'], $m) && (int) $m[2] >= 1 && (int) $m[2] <= 12) {
            [$n, $ny] = $until((int) $m[2], (int) $m[3]);
            $ann = ['days' => $n, 'date' => $m[1] . '-' . $m[2] . '-' . $m[3], 'years' => $ny - (int) $m[1]];
            if ($g['next'] === null || $n < $g['next']) { $g['next'] = $n; }
        }
        if (count($g['people']) < 6) { $g['people'][] = ['id' => $p['id'], 'name' => $p['name'], 'by' => $p['by'], 'dy' => $p['dy'], 'anniversary' => $ann]; }
        unset($g);
    }
    $all = array_values(array_filter($out, static fn($g) => $g['people']));
    $soon = array_values(array_filter($all, static fn($g) => $g['next'] !== null && $g['next'] <= $days));
    usort($soon, static fn($a, $b) => $a['next'] <=> $b['next'] ?: $a['id'] <=> $b['id']);
    $tous = $toussaint <= $days ? $all : [];
    return ['total' => count($all), 'days' => $days, 'toussaint' => $toussaint, 'soon' => array_slice($soon, 0, 20), 'all' => array_slice($tous, 0, 20)];
}

/* ═════════════ 📚 à lire, à voir ═════════════ */
const WN2_FAMILY = ['revue' => ['📰', 'Revue'], 'livre' => ['📚', 'Livre'], 'doc' => ['🎬', 'Documentaire'], 'podcast' => ['🎧', 'Podcast']];
function wn2_reading(PDO $pdo, array $q): array
{
    if (wn2_kiosk()) { return ['items' => [], 'total' => 0, 'kiosk' => true]; } // ta liste de lecture : organisation personnelle
    if (!db_table_exists($pdo, 'periodical_issues') || !db_table_exists($pdo, 'periodicals')) { return ['items' => [], 'total' => 0, 'all' => 0]; }
    $limit = max(1, min(20, safe_int($q['limit'] ?? 5) ?: 5));
    $fam = wn2_col($pdo, 'periodical_issues', 'family') ? "COALESCE(NULLIF(i.family,''),'revue')" : "'revue'";
    $rows = $pdo->query("SELECT i.id, i.number, i.title, i.date_text, i.sort_date, i.status, i.data_json, i.created_at, $fam AS fam, COALESCE(p.title,'') AS ptitle
        FROM periodical_issues i LEFT JOIN periodicals p ON p.id=i.periodical_id ORDER BY i.id")->fetchAll(PDO::FETCH_ASSOC);
    $all = count($rows); $todo = [];
    foreach ($rows as $r) {
        $d = json_decode((string) $r['data_json'], true); $d = is_array($d) ? $d : [];
        if (!empty($d['read']) || in_array((string) $r['status'], ['given', 'lent'], true)) { continue; } // déjà lu / vu, ou plus là
        $f = (string) $r['fam'];
        $todo[] = ['id' => (int) $r['id'], 'family' => $f, 'icon' => WN2_FAMILY[$f][0] ?? '📰', 'title' => trim((string) $r['title']), 'number' => (string) $r['number'], 'periodical' => (string) $r['ptitle'],
            'creators' => mb_substr((string) ($d['creators'] ?? ''), 0, 120), 'date_text' => (string) $r['date_text'], 'status' => (string) $r['status'],
            'have' => !in_array((string) $r['status'], ['wanted', 'ordered'], true), 'priority' => (int) ($d['priority'] ?? 0), 'created' => (string) $r['created_at']];
    }
    // d'abord ce que tu as déjà sous la main, puis le plus prioritaire, puis le plus ancien noté
    usort($todo, static fn($a, $b) => ($b['have'] <=> $a['have']) ?: ($b['priority'] <=> $a['priority']) ?: strcmp($a['created'], $b['created']) ?: $a['id'] <=> $b['id']);
    return ['items' => array_slice($todo, 0, $limit), 'total' => count($todo), 'all' => $all];
}
