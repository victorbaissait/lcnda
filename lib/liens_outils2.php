<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🔗 Liens entre outils, deuxième lot (15 passerelles) : rien n'est déplacé, chaque chose garde un « ↗ » vers l'autre.
 * Les mécanismes déjà là sont repris, aucun nouveau système parallèle :
 *  - cx_links (lib/connexions.php) : les paires reliées, dans les deux sens (courrier ↔ demande, rappel → demande, lacune → demande,
 *    dossier de preuve ↔ enquête, étape de circuit ↔ visite / tombe / maison, budget ↔ courrier / demande / visite, acte de succession
 *    ↔ transcription, transcription ↔ dépouillement, correspondance ADN ↔ contact / courrier, fiche thématique ↔ fiche / lieu / enquête) ;
 *  - tool_links (lib/liens_outils.php) : « ceci est devenu cela » quand un clic CRÉE quelque chose (le registre de « ↶ Annuler »),
 *    et l'acte transcrit d'où viennent une citation ou un événement (src_kind « lio2:citation » / « lio2:event ») ;
 *  - recueil_links (lib/recueils.php) : un papier de famille relié à un recueil (type « family_paper ») ;
 *  - colonnes ajoutées seulement au premier POST qui en a besoin : archive_service_id (visites, demandes, dépouillements ;
 *    courriers l'avait déjà), succession_acts.notary_service_id, old_maps.place_id.
 * Une lecture (GET) n'écrit jamais rien : sans table ni colonne, elle répond vide.
 * Mode consultation, invité, base en lecture seule : lecture seulement (le serveur refuse les écritures), jamais de vivant ni
 * de fiche confidentielle (ni correspondance ADN, ni contact). Rien n'est envoyé en ligne.
 *
 * GET  : lio2_info {items:"kind:id,…"} · lio2_search {kind, q, sort} · lio2_graves {trip_id} · lio2_tx_cites {ids}
 * POST : lio2_link · lio2_unlink · lio2_relink · lio2_make · lio2_undo · lio2_service · lio2_place · lio2_received · lio2_restore
 * Interface : assets/js/app-liens-outils2.js. Essai : tests/test-liens-outils2.js
 */

require_once __DIR__ . '/liens_outils.php';
require_once __DIR__ . '/liens_outils3.php';
require_once __DIR__ . '/liens_outils4.php'; // 4e lot : musée, colis, livre de famille, crises et mouvements du lieu, enquête, maison des objets, source // 3e lot : doutes, journal, trésors, voisins, même métier, contacts, services du lieu

/** kind => [table, colonne ou expression du titre, condition en plus, icône, nom] */
const LIO2_KINDS = [
    'courrier' => ['courriers', "COALESCE(NULLIF(objet,''), destinataire)", '', '✉️', 'Courrier'],
    'request' => ['archive_digest_requests', 'title', '', '🏛', 'Demande d’archives'],
    'gap' => ['archive_digest_gaps', 'title', '', '🕳', 'Lacune d’archives'],
    'reminder' => ['standalone_reminders', 'title', '', '⏰', 'Rappel'],
    'proof' => ['proof_cases', 'question', " AND COALESCE(deleted_at,'')=''", '🔬', 'Dossier de preuve'],
    'investigation' => ['investigations', 'title', '', '🔎', 'Enquête'],
    'visit' => ['archive_visit_plans', "COALESCE(NULLIF(title,''), archive_center)", '', '🏛', 'Visite aux archives'],
    'trip_stop' => ['field_trip_stops', "COALESCE(NULLIF(title,''), place_text)", '', '🚗', 'Étape de circuit'],
    'grave' => ['graves', "trim(COALESCE(NULLIF(cemetery_name,''),'Tombe')||CASE WHEN COALESCE(city,'')<>'' THEN ' — '||city ELSE '' END)", '', '🪦', 'Tombe'],
    'house' => ['houses', "COALESCE(NULLIF(name,''), place_text)", '', '🏠', 'Maison'],
    'budget' => ['research_budget', 'title', '', '💶', 'Budget'],
    'succ_act' => ['succession_acts', "COALESCE(NULLIF(title,''), kind)", ' AND deleted_at IS NULL', '📜', 'Acte de succession'],
    'transcription' => ['act_transcriptions', "COALESCE(NULLIF(title,''), 'Acte transcrit')", '', '📜', 'Transcription d’acte'],
    'digest' => ['archive_digest_entries', "trim(COALESCE(record_type,'')||' · '||COALESCE(NULLIF(city_name,''),city_alias,'')||' '||COALESCE(year_text,''))", '', '📑', 'Dépouillement'],
    'dna_match' => ['dna_matches', 'name', '', '🧬', 'Correspondance ADN'],
    'contact' => ['living_contacts', "trim(COALESCE(first_name,'')||' '||COALESCE(last_name,''))", '', '📇', 'Contact'],
    'family_paper' => ['family_papers', "trim(CASE WHEN COALESCE(class_number,'')<>'' THEN class_number||' · ' ELSE '' END||COALESCE(title,''))", '', '🗂', 'Papier de famille'],
    'recueil' => ['recueils', 'title', '', '📚', 'Recueil'],
    'media' => ['media', "COALESCE(NULLIF(title,''), filename)", '', '🖼', 'Média'],
    'old_map' => ['old_maps', 'title', '', '🗺', 'Carte ancienne'],
    'place' => ['places', 'name', '', '📍', 'Lieu'],
    'topic_sheet' => ['topic_sheets', 'title', '', '📒', 'Fiche thématique'],
    'person' => ['persons', "trim(COALESCE(first_name,'')||' '||upper(COALESCE(last_name,'')))", '', '👤', 'Fiche'],
    'service' => ['archive_services', 'name', '', '🏛', 'Service d’archives'],
    // 4e lot (lib/liens_outils4.php) : seulement montrés (pas de « Relier… » à la main)
    'family_object' => ['family_objects', 'title', '', '🏺', 'Objet de famille'],
    'family_memory' => ['family_memories', 'title', '', '📜', 'Souvenir de famille'],
    'source' => ['sources', 'title', '', '📚', 'Source'],
    'layout_doc' => ['layout_documents', 'name', ' AND is_design=0', '📐', 'Livre de famille'],
];

/** ce qui peut être relié à quoi (dans les deux sens) */
const LIO2_PAIRS = [
    'courrier' => ['request', 'gap', 'budget', 'dna_match'],
    'request' => ['courrier', 'reminder', 'gap', 'budget'],
    'gap' => ['request', 'courrier'],
    'reminder' => ['request', 'person'], // 29 ⏰ rappel ↔ 👤 fiche (lot 3)
    'proof' => ['investigation'],
    'investigation' => ['proof', 'topic_sheet'],
    'trip_stop' => ['visit', 'grave', 'house'],
    'visit' => ['trip_stop', 'budget'],
    'grave' => ['trip_stop'],
    'house' => ['trip_stop'],
    'budget' => ['courrier', 'request', 'visit'],
    'succ_act' => ['transcription'],
    'transcription' => ['succ_act', 'digest'],
    'digest' => ['transcription'],
    'dna_match' => ['contact', 'courrier', 'person'], // 53 🧬 ↔ 👤 ancêtre commun supposé (lot 3)
    'contact' => ['dna_match'],
    'topic_sheet' => ['person', 'place', 'investigation'],
    'person' => ['topic_sheet', 'reminder', 'dna_match'],
    'place' => ['topic_sheet', 'service'], // 30 📍 ↔ 🏛 (lot 3)
    'service' => ['place'],
];

/** les sortes jamais montrées en consultation (des vivants) */
const LIO2_LIVING = ['dna_match', 'contact'];
/** les sortes qui reçoivent un service d'archives (colonne archive_service_id ; succ_act : notary_service_id) */
const LIO2_SERVICE = ['visit' => ['archive_visit_plans', 'archive_service_id', 'archive_center'], 'request' => ['archive_digest_requests', 'archive_service_id', 'archive_service'],
    'digest' => ['archive_digest_entries', 'archive_service_id', 'archive_service'], 'courrier' => ['courriers', 'archive_service_id', 'destinataire'], 'succ_act' => ['succession_acts', 'notary_service_id', 'office_text']];

function lio2_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
/** les fiches qu'on ne nomme pas : en consultation, les confidentielles et les vivantes ; sinon aucune (c'est la base de la personne) */
function lio2_hidden_people(PDO $pdo): array { return lio2_kiosk() ? lio_hidden_people($pdo) : []; }
function lio2_tbl(PDO $pdo, string $t): bool { return lio_table($pdo, $t); }
function lio2_col(PDO $pdo, string $t, string $c): bool
{
    if (!lio2_tbl($pdo, $t)) { return false; }
    $s = $pdo->prepare('SELECT 1 FROM pragma_table_info(?) WHERE name=?'); $s->execute([$t, $c]);
    $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    return $ok;
}
/** POST seulement : une colonne ajoutée si elle manque (base en lecture seule : rien) */
function lio2_add_col(PDO $pdo, string $t, string $c, string $def): bool
{
    if (!lio2_tbl($pdo, $t)) { return false; }
    if (!lio2_col($pdo, $t, $c)) { try { $pdo->exec("ALTER TABLE $t ADD COLUMN $c $def"); } catch (Throwable $_) { return false; } }
    return true;
}
function lio2_str($v, int $max): string { return mb_substr(trim(is_scalar($v) ? (string) $v : ''), 0, $max); }

/** le titre d'un élément ; null : il n'existe pas (ou plus), ou on ne le montre pas ici */
function lio2_title(PDO $pdo, string $kind, int $id): ?string
{
    if ($id <= 0 || !isset(LIO2_KINDS[$kind])) { return null; }
    if (lio2_kiosk() && in_array($kind, LIO2_LIVING, true)) { return null; }
    if ($kind === 'person' && isset(lio2_hidden_people($pdo)[$id])) { return null; }
    [$t, $col, $more] = LIO2_KINDS[$kind];
    if (!lio2_tbl($pdo, $t)) { return null; }
    try { $s = $pdo->prepare("SELECT {$col} FROM {$t} WHERE id=?{$more}"); $s->execute([$id]); $v = $s->fetchColumn(); $s->closeCursor(); }
    catch (Throwable $_) { return null; }
    if ($v === false) { return null; }
    if ($kind === 'proof' && !lio2_proof_visible($pdo, $id)) { return null; }
    if ($kind === 'digest') { $v = lio2_digest_title($pdo, $id); }
    $v = trim((string) $v);
    return $v !== '' ? $v : i18n_t(LIO2_KINDS[$kind][4]);
}
/** « Décès · Valombre · 1922 · 3 E 12 » : la sorte d'acte en mots */
function lio2_digest_title(PDO $pdo, int $id): string
{
    $r = lio2_row($pdo, 'archive_digest_entries', $id);
    if (!$r) { return ''; }
    $types = function_exists('archive_digest_record_types') ? archive_digest_record_types() : [];
    return implode(' · ', array_filter([(string) ($types[$r['record_type']] ?? $r['record_type']), trim((string) ($r['city_name'] ?: $r['city_alias'])), (string) $r['year_text'], (string) $r['archive_reference']]));
}
function lio2_proof_visible(PDO $pdo, int $id): bool
{
    $s = $pdo->prepare('SELECT person_id, related_id FROM proof_cases WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { return false; }
    $h = lio2_hidden_people($pdo);
    return !isset($h[(int) $r['person_id']]) && !isset($h[(int) ($r['related_id'] ?? 0)]);
}
function lio2_row(PDO $pdo, string $table, int $id): ?array
{
    if (!lio2_tbl($pdo, $table)) { return null; }
    $s = $pdo->prepare("SELECT * FROM {$table} WHERE id=?"); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor();
    return $r;
}

/** ce qu'il faut pour ouvrir un élément (l'enquête d'une étape, le circuit d'une étape…) */
function lio2_more(PDO $pdo, string $kind, int $id): array
{
    if ($kind === 'trip_stop') { $r = lio2_row($pdo, 'field_trip_stops', $id); return $r ? ['trip_id' => (int) $r['trip_id'], 'stop_kind' => (string) $r['kind']] : []; }
    if ($kind === 'grave' && lio2_tbl($pdo, 'grave_persons')) {
        $s = $pdo->prepare('SELECT person_id FROM grave_persons WHERE grave_id=? ORDER BY id'); $s->execute([$id]); $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
        $h = lio2_hidden_people($pdo); foreach ($ids as $p) { if (!isset($h[$p])) { return ['person_id' => $p]; } }
    }
    if ($kind === 'request') { $r = lio2_row($pdo, 'archive_digest_requests', $id); return $r ? ['status' => (string) $r['status'], 'due' => (string) $r['due_at']] : []; }
    if ($kind === 'courrier') { $r = lio2_row($pdo, 'courriers', $id); return $r ? ['status' => (string) $r['statut']] : []; }
    if ($kind === 'gap') { $r = lio2_row($pdo, 'archive_digest_gaps', $id); return $r ? ['status' => (string) $r['status']] : []; }
    if ($kind === 'transcription') { $r = lio2_row($pdo, 'act_transcriptions', $id); return $r ? ['sort' => (string) $r['kind']] : []; }
    return [];
}

function lio2_item(PDO $pdo, string $kind, int $id, array $extra = []): ?array
{
    $t = lio2_title($pdo, $kind, $id);
    if ($t === null) { return null; }
    return ['kind' => $kind, 'id' => $id, 'title' => $t, 'icon' => LIO2_KINDS[$kind][3], 'label' => LIO2_KINDS[$kind][4]] + lio2_more($pdo, $kind, $id) + $extra;
}

/* ═════════════ les paires (cx_links) ═════════════ */

/** les liens cx_links d'un élément vers les sortes permises : [{link_id, kind, id, title…}] */
function lio2_pairs(PDO $pdo, string $kind, int $id): array
{
    if (!lio2_tbl($pdo, 'cx_links') || empty(LIO2_PAIRS[$kind])) { return []; }
    $ok = LIO2_PAIRS[$kind];
    $s = $pdo->prepare('SELECT id, a_type, a_id, b_type, b_id FROM cx_links WHERE (a_type=? AND a_id=?) OR (b_type=? AND b_id=?) ORDER BY id');
    $s->execute([$kind, $id, $kind, $id]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = [];
    foreach ($rows as $r) {
        [$ok2, $oid] = ($r['a_type'] === $kind && (int) $r['a_id'] === $id) ? [(string) $r['b_type'], (int) $r['b_id']] : [(string) $r['a_type'], (int) $r['a_id']];
        if (!in_array($ok2, $ok, true)) { continue; }
        if ($it = lio2_item($pdo, $ok2, $oid, ['link_id' => (int) $r['id']])) { $out[] = $it; }
    }
    return $out;
}

function lio2_pair_ok(string $a, string $b): bool { return in_array($b, LIO2_PAIRS[$a] ?? [], true); }

/** POST : relie deux éléments (cx_links, rangés dans l'ordre alphabétique des sortes) ; renvoie le n° du lien */
function lio2_put_pair(PDO $pdo, string $a, int $ai, string $b, int $bi): int
{
    require_once __DIR__ . '/connexions.php';
    cx_schema($pdo);
    if (strcmp($a, $b) > 0) { [$a, $ai, $b, $bi] = [$b, $bi, $a, $ai]; }
    $pdo->prepare('INSERT OR IGNORE INTO cx_links(a_type, a_id, b_type, b_id) VALUES(?,?,?,?)')->execute([$a, $ai, $b, $bi]);
    $s = $pdo->prepare('SELECT id FROM cx_links WHERE a_type=? AND a_id=? AND b_type=? AND b_id=?'); $s->execute([$a, $ai, $b, $bi]);
    $id = (int) $s->fetchColumn(); $s->closeCursor();
    return $id;
}

/** les éléments d'une sorte reliés à celui-ci (ids) */
function lio2_linked_ids(PDO $pdo, string $kind, int $id, string $other): array
{
    $out = [];
    foreach (lio2_pairs($pdo, $kind, $id) as $x) { if ($x['kind'] === $other) { $out[] = (int) $x['id']; } }
    return $out;
}

/* ═════════════ 🏛 service d'archives ═════════════ */

function lio2_service_info(PDO $pdo, int $sid): ?array
{
    if ($sid <= 0 || !lio2_tbl($pdo, 'archive_services')) { return null; }
    $r = lio2_row($pdo, 'archive_services', $sid);
    if (!$r) { return null; }
    return ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'kind' => (string) $r['kind'], 'address' => trim((string) $r['address'] . ((string) $r['city'] !== '' ? ', ' . $r['city'] : ''), ', '),
        'opening_hours' => (string) $r['opening_hours'], 'phone' => (string) $r['phone'], 'website_url' => preg_match('#^https?://#i', (string) $r['website_url']) ? (string) $r['website_url'] : ''];
}

/** les services dont le nom ressemble au texte tapé (proposés, jamais appliqués tout seuls) */
function lio2_service_suggest(PDO $pdo, string $text, string $onlyKind = ''): array
{
    if (trim($text) === '' || !lio2_tbl($pdo, 'archive_services') || !function_exists('archive_service_keys')) { return []; }
    $out = [];
    foreach ($pdo->query('SELECT * FROM archive_services ORDER BY name COLLATE NOCASE, id')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if ($onlyKind !== '' && (string) $r['kind'] !== $onlyKind) { continue; }
        if (archive_service_matches(archive_service_keys($r), $text)) { $out[] = ['id' => (int) $r['id'], 'name' => (string) $r['name']]; if (count($out) >= 3) { break; } }
    }
    return $out;
}

function lio2_service_of(PDO $pdo, string $kind, int $id): array
{
    if (!isset(LIO2_SERVICE[$kind])) { return []; }
    [$t, $col, $text] = LIO2_SERVICE[$kind];
    $r = lio2_row($pdo, $t, $id);
    if (!$r) { return []; }
    $sid = isset($r[$col]) ? (int) $r[$col] : 0;
    $svc = lio2_service_info($pdo, $sid);
    $typed = trim((string) ($r[$text] ?? ''));
    if ($kind === 'succ_act' && $typed === '') { $typed = trim((string) ($r['notary_text'] ?? '')); }
    return ['service' => $svc, 'typed' => $typed, 'suggest' => $svc ? [] : lio2_service_suggest($pdo, $typed, $kind === 'succ_act' ? 'notary' : ''), 'notary' => $kind === 'succ_act'];
}

/* ═════════════ 📜 transcriptions ↔ dépouillements (par les photos) ═════════════ */

/** les médias d'une transcription : l'image principale et les pages en plus */
function lio2_tx_media(array $t): array
{
    $ids = [(int) ($t['media_id'] ?? 0)];
    $d = json_decode((string) ($t['data_json'] ?? '{}'), true) ?: [];
    foreach (is_array($d['pages'] ?? null) ? $d['pages'] : [] as $p) { $ids[] = (int) (is_array($p) ? ($p['media_id'] ?? $p['id'] ?? 0) : $p); }
    return array_values(array_unique(array_filter($ids)));
}

/** les dépouillements dont une page porte une de ces photos : [digest_id => page] */
function lio2_digests_of_media(PDO $pdo, array $media): array
{
    $out = [];
    if (!$media) { return $out; }
    $in = implode(',', array_fill(0, count($media), '?'));
    if (lio2_tbl($pdo, 'archive_digest_media')) {
        $page = lio2_col($pdo, 'archive_digest_media', 'page_number') ? 'page_number' : "''";
        $s = $pdo->prepare("SELECT archive_digest_id, {$page} AS p FROM archive_digest_media WHERE media_id IN ($in)"); $s->execute($media);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(int) $r['archive_digest_id']] ??= (string) $r['p']; }
        $s->closeCursor();
    }
    if (lio2_tbl($pdo, 'recueil_digest_pages') && lio2_tbl($pdo, 'recueil_images')) {
        $s = $pdo->prepare("SELECT dp.archive_digest_id, dp.digest_page FROM recueil_images i JOIN recueil_digest_pages dp ON dp.page_id=i.page_id WHERE i.media_id IN ($in)"); $s->execute($media);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(int) $r['archive_digest_id']] ??= (string) $r['digest_page']; }
        $s->closeCursor();
    }
    return $out;
}

/** les photos d'un dépouillement (directes et par le recueil) : [media_id => page] */
function lio2_media_of_digest(PDO $pdo, int $did): array
{
    $out = [];
    if (lio2_tbl($pdo, 'archive_digest_media')) {
        $page = lio2_col($pdo, 'archive_digest_media', 'page_number') ? 'page_number' : "''";
        $s = $pdo->prepare("SELECT media_id, {$page} AS p FROM archive_digest_media WHERE archive_digest_id=?"); $s->execute([$did]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(int) $r['media_id']] = (string) $r['p']; }
        $s->closeCursor();
    }
    if (lio2_tbl($pdo, 'recueil_digest_pages') && lio2_tbl($pdo, 'recueil_images')) {
        $s = $pdo->prepare('SELECT i.media_id, dp.digest_page FROM recueil_digest_pages dp JOIN recueil_images i ON i.page_id=dp.page_id WHERE dp.archive_digest_id=?'); $s->execute([$did]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(int) $r['media_id']] ??= (string) $r['digest_page']; }
        $s->closeCursor();
    }
    return $out;
}

/** « actes transcrits de ces pages » d'un dépouillement */
function lio2_tx_of_digest(PDO $pdo, int $did): array
{
    if (!lio2_tbl($pdo, 'act_transcriptions')) { return []; }
    $media = lio2_media_of_digest($pdo, $did);
    if (!$media) { return []; }
    $out = [];
    $deleted = lio2_tbl($pdo, 'act_transcription_deleted') ? ' AND id NOT IN (SELECT act_id FROM act_transcription_deleted)' : '';
    foreach ($pdo->query("SELECT id, title, kind, media_id, data_json FROM act_transcriptions WHERE 1=1{$deleted} ORDER BY id")->fetchAll(PDO::FETCH_ASSOC) as $t) {
        foreach (lio2_tx_media($t) as $m) {
            if (isset($media[$m])) { $out[] = ['kind' => 'transcription', 'id' => (int) $t['id'], 'title' => trim((string) $t['title']) ?: i18n_t('Acte transcrit'), 'icon' => '📜', 'label' => 'Transcription d’acte', 'page' => $media[$m], 'sort' => (string) $t['kind']]; break; }
        }
        if (count($out) >= 60) { break; }
    }
    return $out;
}

function lio2_digests_of_tx(PDO $pdo, int $tid): array
{
    $t = lio2_row($pdo, 'act_transcriptions', $tid);
    if (!$t) { return []; }
    $out = [];
    foreach (lio2_digests_of_media($pdo, lio2_tx_media($t)) as $did => $page) {
        if ($it = lio2_item($pdo, 'digest', (int) $did, ['page' => $page])) { $out[] = $it; }
    }
    return $out;
}

/* ═════════════ GET lio2_info ═════════════ */

function lio2_info(PDO $pdo, array $q): array
{
    $want = array_slice(array_values(array_unique(array_filter(explode(',', (string) ($q['items'] ?? ''))))), 0, 200);
    $out = [];
    foreach ($want as $key) {
        if (!preg_match('/^([a-z_]{2,20}):(\d{1,10})$/', $key, $m) || !isset(LIO2_KINDS[$m[1]])) { continue; }
        [$kind, $id] = [$m[1], (int) $m[2]];
        $title = lio2_title($pdo, $kind, $id);
        if ($title === null) { continue; }
        $one = ['title' => $title, 'links' => lio2_pairs($pdo, $kind, $id)] + lio2_more($pdo, $kind, $id);
        if (isset(LIO2_SERVICE[$kind])) { $one['service'] = lio2_service_of($pdo, $kind, $id); }
        switch ($kind) {
            case 'digest': $one['tx'] = lio2_tx_of_digest($pdo, $id); break;
            case 'transcription': $one['digests'] = lio2_digests_of_tx($pdo, $id); $one['proofs'] = lio2_proofs_citing($pdo, 'act_transcription', $id); break;
            case 'old_map':
                $r = lio2_row($pdo, 'old_maps', $id); $pid = $r && isset($r['place_id']) ? (int) $r['place_id'] : 0;
                $one['place'] = $pid ? lio2_item($pdo, 'place', $pid) : null; break;
            case 'place': $one['old_maps'] = lio2_maps_of_place($pdo, $id); break;
            case 'family_paper': $one['recueils'] = lio2_recueils_of($pdo, 'family_paper', (string) $id); break;
            case 'trip_stop': $one['can_visit'] = ($one['stop_kind'] ?? '') === 'archives'; break;
            case 'dna_match': $r = lio2_row($pdo, 'dna_matches', $id); $one['dna_status'] = (string) ($r['status'] ?? ''); $one['cm'] = (float) ($r['shared_cm'] ?? 0); break;
        }
        $one += lio3_extra($pdo, $kind, $id); // lot 3 (lib/liens_outils3.php)
        $one += lio4_extra($pdo, $kind, $id); // lot 4 (lib/liens_outils4.php)
        $out[$key] = $one;
    }
    return ['items' => $out ?: (object) [], 'ro' => lio2_kiosk()];
}

function lio2_proofs_citing(PDO $pdo, string $refKind, int $id): array
{
    if (!lio2_tbl($pdo, 'proof_items')) { return []; }
    $s = $pdo->prepare("SELECT DISTINCT case_id FROM proof_items WHERE ref_kind=? AND ref_id=? AND COALESCE(deleted_at,'')=''"); $s->execute([$refKind, $id]);
    $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
    return array_values(array_filter(array_map(static fn($c) => lio2_item($pdo, 'proof', $c), $ids)));
}

function lio2_maps_of_place(PDO $pdo, int $pid): array
{
    if (!lio2_col($pdo, 'old_maps', 'place_id')) { return []; }
    $s = $pdo->prepare('SELECT id FROM old_maps WHERE place_id=? ORDER BY year_text, id LIMIT 40'); $s->execute([$pid]);
    $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
    return array_values(array_filter(array_map(static function ($i) use ($pdo) {
        $r = lio2_row($pdo, 'old_maps', $i); return $r ? ['kind' => 'old_map', 'id' => $i, 'title' => (string) $r['title'] ?: i18n_t('Carte ancienne'), 'icon' => '🗺', 'label' => 'Carte ancienne', 'year' => (string) $r['year_text']] : null;
    }, $ids)));
}

function lio2_recueils_of(PDO $pdo, string $type, string $key): array
{
    if (!lio2_tbl($pdo, 'recueil_links') || !lio2_tbl($pdo, 'recueils')) { return []; }
    $s = $pdo->prepare('SELECT l.id, l.recueil_id, r.title FROM recueil_links l JOIN recueils r ON r.id=l.recueil_id WHERE l.entity_type=? AND l.entity_key=? ORDER BY r.title COLLATE NOCASE, l.id');
    $s->execute([$type, $key]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return array_map(static fn($r) => ['kind' => 'recueil', 'id' => (int) $r['recueil_id'], 'title' => (string) $r['title'], 'icon' => '📚', 'label' => 'Recueil', 'rlink_id' => (int) $r['id']], $rows);
}

/* ═════════════ GET lio2_search : pour « 🔗 Relier… » ═════════════ */

function lio2_search(PDO $pdo, array $q): array
{
    $kind = (string) ($q['kind'] ?? '');
    if (lio2_kiosk()) { return ['items' => []]; } // ne sert qu'à relier : rien en consultation
    $text = lio2_str($q['q'] ?? '', 80);
    $like = '%' . str_replace(['%', '_'], ['\\%', '\\_'], $text) . '%';
    $rows = [];
    $run = static function (string $sql, array $args) use ($pdo, &$rows): void { try { $s = $pdo->prepare($sql); $s->execute($args); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor(); } catch (Throwable $_) { $rows = []; } };
    if ($kind === 'service') {
        if (!lio2_tbl($pdo, 'archive_services')) { return ['items' => []]; }
        $only = ($q['sort'] ?? '') === 'notary' ? " AND kind='notary'" : '';
        $run("SELECT id, name AS title, trim(COALESCE(city,'')||' '||COALESCE(opening_hours,'')) AS sub FROM archive_services WHERE (name LIKE ? ESCAPE '\\' OR short_name LIKE ? ESCAPE '\\' OR aliases LIKE ? ESCAPE '\\'){$only} ORDER BY name COLLATE NOCASE LIMIT 30", [$like, $like, $like]);
        return ['items' => array_map(static fn($r) => ['kind' => 'service', 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'sub' => (string) $r['sub']], $rows)];
    }
    // pièces d'un dossier de preuve (sortes de proof_items.ref_kind)
    $alias = ['act_transcription' => 'transcription', 'investigation_item' => 'investigation_item', 'recueil_page' => 'recueil_page'];
    if ($kind === 'investigation_item') {
        if (!lio2_tbl($pdo, 'investigation_items')) { return ['items' => []]; }
        $run("SELECT ii.id, ii.title, v.title AS sub FROM investigation_items ii JOIN investigations v ON v.id=ii.investigation_id WHERE ii.title LIKE ? ESCAPE '\\' OR v.title LIKE ? ESCAPE '\\' ORDER BY ii.id DESC LIMIT 30", [$like, $like]);
        return ['items' => array_map(static fn($r) => ['kind' => 'investigation_item', 'id' => (int) $r['id'], 'title' => (string) $r['title'] ?: i18n_t('Piste'), 'sub' => i18n_t('Enquête « {t} »', ['t' => (string) $r['sub']])], $rows)];
    }
    if ($kind === 'recueil_page') {
        if (!lio2_tbl($pdo, 'recueil_pages')) { return ['items' => []]; }
        $run("SELECT p.id, p.position, p.label, r.title FROM recueil_pages p JOIN recueils r ON r.id=p.recueil_id WHERE r.title LIKE ? ESCAPE '\\' OR p.label LIKE ? ESCAPE '\\' ORDER BY r.title COLLATE NOCASE, p.position LIMIT 30", [$like, $like]);
        return ['items' => array_map(static fn($r) => ['kind' => 'recueil_page', 'id' => (int) $r['id'], 'title' => (string) $r['title'] . ' — ' . ((string) $r['label'] !== '' ? 'p. ' . $r['label'] : 'vue ' . (int) $r['position']), 'sub' => ''], $rows)];
    }
    $k = $alias[$kind] ?? $kind;
    if (!isset(LIO2_KINDS[$k]) || in_array($k, LIO2_LIVING, true) && lio2_kiosk()) { return ['items' => []]; }
    [$t, $col, $more] = LIO2_KINDS[$k];
    if (!lio2_tbl($pdo, $t)) { return ['items' => []]; }
    $order = $k === 'transcription' && ($q['sort'] ?? '') === 'notarial' ? "CASE WHEN kind='notarial' THEN 0 ELSE 1 END, " : '';
    $run("SELECT id, {$col} AS title FROM {$t} WHERE ({$col}) LIKE ? ESCAPE '\\'{$more} ORDER BY {$order}id DESC LIMIT 40", [$like]);
    $out = [];
    foreach ($rows as $r) {
        $it = lio2_item($pdo, $k, (int) $r['id']);
        if (!$it) { continue; }
        $it['kind'] = $kind === 'act_transcription' ? 'act_transcription' : $it['kind'];
        $it['sub'] = $k === 'transcription' && ($it['sort'] ?? '') === 'notarial' ? 'acte notarié' : ($k === 'request' ? (string) ($it['status'] ?? '') : '');
        $out[] = $it;
        if (count($out) >= 30) { break; }
    }
    return ['items' => $out];
}

/* ═════════════ GET lio2_graves : les tombes géolocalisées à proposer dans un circuit ═════════════ */

function lio2_graves(PDO $pdo, array $q): array
{
    $tid = safe_int($q['trip_id'] ?? 0);
    if (!lio2_tbl($pdo, 'graves') || !lio2_tbl($pdo, 'field_trips')) { return ['graves' => []]; }
    $trip = lio2_row($pdo, 'field_trips', $tid);
    if (!$trip) { return ['graves' => []]; }
    $people = [];
    foreach (json_decode((string) $trip['people_json'], true) ?: [] as $p) { if (is_array($p) && (int) ($p['id'] ?? 0)) { $people[(int) $p['id']] = true; } }
    $have = [];
    if (lio2_tbl($pdo, 'cx_links')) {
        $s = $pdo->prepare("SELECT l.a_id FROM cx_links l JOIN field_trip_stops st ON st.id=l.b_id WHERE l.a_type='grave' AND l.b_type='trip_stop' AND st.trip_id=?"); $s->execute([$tid]);
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $g) { $have[(int) $g] = true; }
        $s->closeCursor();
    }
    $titles = []; // « Préparer à nouveau » met déjà les tombes des personnes du circuit (titre « Cimetière — Ville ») : pas proposées deux fois
    $s = $pdo->prepare("SELECT lower(title) FROM field_trip_stops WHERE trip_id=? AND kind='tombe'"); $s->execute([$tid]);
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $t) { $titles[(string) $t] = true; }
    $s->closeCursor();
    $hidden = lio2_hidden_people($pdo);
    $gp = lio2_tbl($pdo, 'grave_persons');
    $out = [];
    foreach ($pdo->query('SELECT id, cemetery_name, city, gps_lat, gps_lon FROM graves WHERE gps_lat IS NOT NULL AND gps_lon IS NOT NULL ORDER BY city, cemetery_name, id LIMIT 400')->fetchAll(PDO::FETCH_ASSOC) as $g) {
        $gid = (int) $g['id'];
        if (isset($have[$gid]) || isset($titles[mb_strtolower((string) lio2_title($pdo, 'grave', $gid))])) { continue; }
        $who = []; $mine = false;
        if ($gp) {
            $s = $pdo->prepare('SELECT p.id, p.first_name, p.last_name FROM grave_persons gp JOIN persons p ON p.id=gp.person_id WHERE gp.grave_id=?'); $s->execute([$gid]);
            foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) { if (isset($hidden[(int) $p['id']])) { continue; } $who[] = trim($p['first_name'] . ' ' . mb_strtoupper((string) $p['last_name'])); if (isset($people[(int) $p['id']])) { $mine = true; } }
            $s->closeCursor();
        }
        $out[] = ['id' => $gid, 'title' => lio2_title($pdo, 'grave', $gid), 'who' => array_slice($who, 0, 4), 'mine' => $mine, 'lat' => (float) $g['gps_lat'], 'lon' => (float) $g['gps_lon']];
    }
    usort($out, static fn($a, $b) => [(int) !$a['mine'], $a['title']] <=> [(int) !$b['mine'], $b['title']]);
    return ['graves' => array_slice($out, 0, 40)];
}

/* ═════════════ GET lio2_tx_cites : l'acte transcrit d'où viennent ces citations (fiche → source) ═════════════ */

function lio2_tx_cites(PDO $pdo, array $q): array
{
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', (string) ($q['ids'] ?? '')))))), 0, 300);
    if (!$ids || !lio2_tbl($pdo, 'tool_links')) { return ['cites' => (object) []]; }
    $s = $pdo->prepare("SELECT src_key, dst_id, extra FROM tool_links WHERE src_kind='lio2:citation' AND dst_kind='transcription' AND src_key IN (" . implode(',', array_fill(0, count($ids), '?')) . ')');
    $s->execute(array_map('strval', $ids)); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = [];
    $chk = $pdo->prepare('SELECT entity_type, entity_id, source_record_id FROM source_links WHERE id=?');
    foreach ($rows as $r) {
        $x = json_decode((string) $r['extra'], true) ?: [];
        $chk->execute([(int) $r['src_key']]); $sl = $chk->fetch(PDO::FETCH_ASSOC); $chk->closeCursor();
        if (!$sl || ($x && ($sl['entity_type'] . ':' . $sl['entity_id'] !== ($x['ent'] ?? '') || (int) $sl['source_record_id'] !== (int) ($x['src'] ?? 0)))) { continue; } // une citation retirée (↶ Annuler) puis remplacée : pas la même
        if ($it = lio2_item($pdo, 'transcription', (int) $r['dst_id'])) { $out[(string) $r['src_key']] = $it; }
    }
    return ['cites' => $out ?: (object) []];
}

/** POST : où en sont les citations et les événements avant « ✓ Ajouter à la généalogie » d'un acte transcrit */
function lio2_tx_snapshot(PDO $pdo): array
{
    return [(int) $pdo->query('SELECT COALESCE(max(id),0) FROM source_links')->fetchColumn(), (int) $pdo->query('SELECT COALESCE(max(id),0) FROM events')->fetchColumn()];
}
/** POST (après « ✓ Ajouter à la généalogie ») : chaque citation, chaque événement venu de l'acte garde l'acte d'où il vient */
function lio2_tx_mark(PDO $pdo, int $tid, array $snap, int $sourceId): void
{
    if ($tid <= 0 || !lio2_tbl($pdo, 'act_transcriptions') || !lio2_row($pdo, 'act_transcriptions', $tid)) { return; }
    $s = $pdo->prepare('SELECT id, entity_type, entity_id, source_record_id FROM source_links WHERE id>? AND source_record_id=?'); $s->execute([(int) $snap[0], $sourceId]);
    $cites = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $s = $pdo->prepare('SELECT id FROM events WHERE id>?'); $s->execute([(int) $snap[1]]);
    $events = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
    if (!$cites && !$events) { return; }
    lio_ensure($pdo);
    foreach ($cites as $c) { lio_put($pdo, 'lio2:citation', (string) $c['id'], 'transcription', $tid, ['ent' => $c['entity_type'] . ':' . $c['entity_id'], 'src' => (int) $c['source_record_id']]); }
    foreach ($events as $e) { lio_put($pdo, 'lio2:event', (string) $e, 'transcription', $tid); }
}

/* ═════════════ POST : relier, délier ═════════════ */

function lio2_link(PDO $pdo, array $d): array
{
    $a = (string) ($d['a_kind'] ?? ''); $b = (string) ($d['b_kind'] ?? '');
    $ai = safe_int($d['a_id'] ?? 0); $bi = safe_int($d['b_id'] ?? 0);
    if (!lio2_pair_ok($a, $b)) { throw new LcndaBadInput('Ces deux choses ne se relient pas.'); }
    if (lio2_title($pdo, $a, $ai) === null || lio2_title($pdo, $b, $bi) === null) { throw new LcndaBadInput('Élément introuvable.'); }
    if (in_array($bi, lio2_linked_ids($pdo, $a, $ai, $b), true)) { throw new LcndaBadInput('C’est déjà relié.'); }
    $lid = lio2_put_pair($pdo, $a, $ai, $b, $bi);
    return ['link_id' => $lid, 'item' => lio2_item($pdo, $b, $bi, ['link_id' => $lid])];
}

function lio2_unlink(PDO $pdo, array $d): array
{
    $lid = safe_int($d['link_id'] ?? 0);
    if (!lio2_tbl($pdo, 'cx_links')) { throw new LcndaBadInput('Lien introuvable.'); }
    $s = $pdo->prepare('SELECT * FROM cx_links WHERE id=?'); $s->execute([$lid]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r || !lio2_pair_ok((string) $r['a_type'], (string) $r['b_type'])) { throw new LcndaBadInput('Lien introuvable.'); }
    $pdo->prepare('DELETE FROM cx_links WHERE id=?')->execute([$lid]);
    return ['ok' => true, 'restore' => ['a_kind' => (string) $r['a_type'], 'a_id' => (int) $r['a_id'], 'b_kind' => (string) $r['b_type'], 'b_id' => (int) $r['b_id']]];
}

/** ↶ Annuler un « délier » : le même lien revient */
function lio2_relink(PDO $pdo, array $d): array
{
    $a = (string) ($d['a_kind'] ?? ''); $b = (string) ($d['b_kind'] ?? '');
    if (!lio2_pair_ok($a, $b)) { throw new LcndaBadInput('Ces deux choses ne se relient pas.'); }
    if (lio2_title($pdo, $a, safe_int($d['a_id'] ?? 0)) === null || lio2_title($pdo, $b, safe_int($d['b_id'] ?? 0)) === null) { throw new LcndaBadInput('Élément introuvable.'); }
    return ['link_id' => lio2_put_pair($pdo, $a, safe_int($d['a_id'] ?? 0), $b, safe_int($d['b_id'] ?? 0))];
}

/* ═════════════ POST lio2_make : un clic crée la chose reliée (↶ Annuler la retire) ═════════════ */

function lio2_amount($v): float { return function_exists('lio_amount') ? lio_amount(is_scalar($v) ? (string) $v : '') : 0.0; }

function lio2_make(PDO $pdo, array $d): array
{
    $from = (string) ($d['from'] ?? ''); $fid = safe_int($d['from_id'] ?? 0); $to = (string) ($d['to'] ?? '');
    $ftitle = lio2_title($pdo, $from, $fid);
    if ($ftitle === null) { throw new LcndaBadInput('Élément introuvable.'); }
    $key = $from . '>' . $to;
    $extra = ['made' => 1];
    $pdo->beginTransaction();
    try {
        switch ($key) {
            case 'courrier>request': {
                if (lio2_linked_ids($pdo, 'courrier', $fid, 'request')) { throw new LcndaBadInput('Ce courrier a déjà sa demande d’archives.'); }
                $c = lio2_row($pdo, 'courriers', $fid);
                $status = (string) $c['statut'] === 'reponse_recue' ? 'received' : ((string) $c['date_envoi'] !== '' ? 'ordered' : 'todo');
                $newId = (int) save_archive_digest_request($pdo, ['title' => $ftitle, 'request_type' => (string) $c['organisme'] === 'copies' ? 'copy' : 'order', 'status' => $status,
                    'archive_service' => (string) $c['destinataire'], 'notes' => 'Demandée par courrier' . ((string) $c['date_envoi'] !== '' ? ' (envoyé le ' . $c['date_envoi'] . ')' : '') . '.'])['id'];
                break;
            }
            case 'gap>request': case 'gap>courrier': {
                $g = lio2_row($pdo, 'archive_digest_gaps', $fid);
                $dg = (int) ($g['archive_digest_id'] ?? 0) ? lio2_row($pdo, 'archive_digest_entries', (int) $g['archive_digest_id']) : null;
                $what = 'Demander ce qui manque : ' . $ftitle . ((string) ($g['period_text'] ?? '') !== '' ? ' (' . $g['period_text'] . ')' : '');
                if ($to === 'request') {
                    $newId = (int) save_archive_digest_request($pdo, ['archive_digest_id' => $dg ? (int) $dg['id'] : 0, 'title' => mb_substr($what, 0, 300), 'request_type' => 'other', 'status' => 'todo',
                        'archive_service' => (string) ($dg['archive_service'] ?? ''), 'archive_reference' => (string) ($dg['archive_reference'] ?? ''), 'notes' => trim((string) ($g['notes'] ?? ''))])['id'];
                } else {
                    $newId = (int) save_courrier($pdo, ['organisme' => 'archives', 'destinataire' => trim((string) ($dg['archive_service'] ?? '')) ?: 'Archives', 'objet' => mb_substr($what, 0, 300), 'statut' => 'envoye',
                        'notes' => trim(((string) ($dg['archive_reference'] ?? '') !== '' ? 'Cote : ' . $dg['archive_reference'] . "\n" : '') . (string) ($g['notes'] ?? ''))])['id'];
                }
                break;
            }
            case 'courrier>budget': case 'request>budget': case 'visit>budget': {
                if (lio2_linked_ids($pdo, $from, $fid, 'budget')) { throw new LcndaBadInput('C’est déjà dans le budget.'); }
                $vendor = $from === 'courrier' ? (string) (lio2_row($pdo, 'courriers', $fid)['destinataire'] ?? '') : ($from === 'visit' ? (string) (lio2_row($pdo, 'archive_visit_plans', $fid)['archive_center'] ?? '') : (string) (lio2_row($pdo, 'archive_digest_requests', $fid)['archive_service'] ?? ''));
                $date = $from === 'visit' ? (string) (lio2_row($pdo, 'archive_visit_plans', $fid)['visit_date'] ?? '') : '';
                $newId = (int) save_research_budget_item($pdo, ['title' => $ftitle, 'category' => $from === 'visit' ? 'deplacement_archives' : 'acte_payant', 'amount' => lio2_amount($d['amount'] ?? ''),
                    'currency' => 'EUR', 'expense_date' => preg_match('/^\d{4}-\d{2}-\d{2}/', $date) ? substr($date, 0, 10) : date_ici('Y-m-d'), 'vendor' => $vendor,
                    'notes' => ['courrier' => 'Venant du courrier « ', 'request' => 'Venant de la demande d’archives « ', 'visit' => 'Venant de la visite « '][$from] . $ftitle . ' ».'])['id'];
                break;
            }
            case 'trip_stop>visit': {
                if (lio2_linked_ids($pdo, 'trip_stop', $fid, 'visit')) { throw new LcndaBadInput('Cette étape a déjà sa feuille de visite.'); }
                $st = lio2_row($pdo, 'field_trip_stops', $fid); $trip = lio2_row($pdo, 'field_trips', (int) $st['trip_id']);
                $date = '';
                if ($trip && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $trip['date_start'])) { $date = date('Y-m-d', strtotime($trip['date_start'] . ' +' . max(0, (int) $st['day'] - 1) . ' days')); }
                $newId = (int) save_archive_visit_plan($pdo, ['title' => 'Visite — ' . $ftitle, 'archive_center' => $ftitle, 'visit_date' => $date, 'address' => trim((string) $st['address'] . ' ' . (string) $st['place_text']),
                    'opening_hours' => (string) $st['opening_hours'], 'notes' => 'Étape du circuit « ' . ($trip['title'] ?? '') . ' » (jour ' . (int) $st['day'] . ').'])['id'];
                $extra['date'] = $date;
                break;
            }
            case 'grave>trip_stop': {
                $tripId = safe_int($d['trip_id'] ?? 0);
                if (!lio2_row($pdo, 'field_trips', $tripId)) { throw new LcndaBadInput('Circuit introuvable.'); }
                $g = lio2_row($pdo, 'graves', $fid);
                if ($g['gps_lat'] === null) { throw new LcndaBadInput('Cette tombe n’a pas de coordonnées.'); }
                $newId = (int) save_field_trip_stop($pdo, ['trip_id' => $tripId, 'day' => max(1, safe_int($d['day'] ?? 1, 1)), 'kind' => 'tombe', 'title' => $ftitle, 'place_text' => (string) $g['city'], 'address' => (string) $g['address'],
                    'lat' => (float) $g['gps_lat'], 'lon' => (float) $g['gps_lon'], 'to_photograph' => 'La tombe : pierre entière, inscription lisible, emplacement' . ((string) $g['plan_ref'] !== '' ? ' (' . $g['plan_ref'] . ')' : '')])['id'];
                $extra['trip_id'] = $tripId;
                break;
            }
            case 'dna_match>contact': {
                if (lio2_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
                if (lio2_linked_ids($pdo, 'dna_match', $fid, 'contact')) { throw new LcndaBadInput('Ce cousin ADN est déjà dans le répertoire.'); }
                $m = lio2_row($pdo, 'dna_matches', $fid);
                $parts = preg_split('/\s+/u', trim((string) $m['name'])) ?: [''];
                $last = count($parts) > 1 ? (string) array_pop($parts) : ''; $first = trim(implode(' ', $parts));
                $newId = (int) save_living_contact($pdo, ['first_name' => $first, 'last_name' => $last, 'relationship' => 'Cousin ADN', 'country' => '',
                    'notes' => '🔒 Confidentiel — correspondance ADN (' . rtrim(rtrim(number_format((float) $m['shared_cm'], 1, ',', ''), '0'), ',') . ' cM). Ne se publie pas.'])['id'];
                if (!empty($d['courrier'])) {
                    $cid = (int) save_courrier($pdo, ['organisme' => 'autre', 'destinataire' => (string) $m['name'], 'objet' => 'Prise de contact — cousin ADN', 'statut' => 'envoye', 'notes' => '🔒 Confidentiel.'])['id'];
                    $extra['courrier'] = $cid; $extra['courrier_link'] = lio2_put_pair($pdo, 'dna_match', $fid, 'courrier', $cid);
                }
                if (in_array((string) $m['status'], ['', 'todo'], true)) { $extra['prev_status'] = (string) $m['status']; $pdo->prepare("UPDATE dna_matches SET status='contacted', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$fid]); }
                break;
            }
            default: throw new LcndaBadInput('Passage inconnu.');
        }
        $pair = $key === 'grave>trip_stop' ? lio2_put_pair($pdo, 'grave', $fid, 'trip_stop', $newId) : lio2_put_pair($pdo, $from, $fid, $to, $newId);
        lio_ensure($pdo);
        $tl = lio_put($pdo, 'lio2:' . $from, (string) $fid . ($key === 'grave>trip_stop' ? '@' . $newId : ''), $to, $newId, $extra + ['cx' => $pair]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['undo_id' => $tl, 'link_id' => $pair, 'made' => lio2_item($pdo, $to, $newId, (($extra['date'] ?? '') !== '') ? ['date' => $extra['date']] : [])];
}

/** POST lio2_undo {undo_id} : retire ce que le clic a créé (seulement ça) et le lien */
function lio2_undo(PDO $pdo, array $d): array
{
    $l = lio_link_row($pdo, safe_int($d['undo_id'] ?? 0));
    if (!$l || !str_starts_with((string) $l['src_kind'], 'lio2:') || in_array($l['src_kind'], ['lio2:citation', 'lio2:event'], true)) { throw new LcndaBadInput('Rien à annuler.'); }
    $x = $l['extra']; $did = (int) $l['dst_id']; $from = substr((string) $l['src_kind'], 5); $fid = (int) $l['src_key'];
    $pdo->beginTransaction();
    try {
        if (!empty($x['made']) && $did > 0 && lio2_title($pdo, (string) $l['dst_kind'], $did) !== null) {
            match ((string) $l['dst_kind']) {
                'request' => delete_archive_digest_request($pdo, ['id' => $did]),
                'courrier' => delete_courrier($pdo, ['id' => $did]),
                'budget' => delete_research_budget_item($pdo, ['id' => $did]),
                'visit' => delete_archive_visit_plan($pdo, ['id' => $did]),
                'trip_stop' => delete_field_trip_stop($pdo, ['id' => $did]),
                'contact' => delete_living_contact($pdo, ['id' => $did]),
                'reminder' => delete_standalone_reminder($pdo, ['id' => $did]),
                default => null,
            };
        }
        if (!empty($x['courrier']) && lio2_row($pdo, 'courriers', (int) $x['courrier'])) { delete_courrier($pdo, ['id' => (int) $x['courrier']]); }
        if (array_key_exists('prev_status', $x) && $from === 'dna_match') { $pdo->prepare('UPDATE dna_matches SET status=? WHERE id=?')->execute([in_array($x['prev_status'], ['', 'todo'], true) ? $x['prev_status'] : '', $fid]); }
        foreach (['cx', 'courrier_link'] as $k) { if (!empty($x[$k])) { $pdo->prepare('DELETE FROM cx_links WHERE id=?')->execute([(int) $x[$k]]); } }
        $pdo->prepare('DELETE FROM tool_links WHERE id=?')->execute([(int) $l['id']]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['ok' => true];
}

/* ═════════════ POST lio2_service : le service d'archives choisi (jamais appliqué tout seul) ═════════════ */

function lio2_service(PDO $pdo, array $d): array
{
    $kind = (string) ($d['kind'] ?? ''); $id = safe_int($d['id'] ?? 0);
    if (!isset(LIO2_SERVICE[$kind]) || lio2_title($pdo, $kind, $id) === null) { throw new LcndaBadInput('Élément introuvable.'); }
    [$t, $col] = LIO2_SERVICE[$kind];
    $sid = safe_int($d['service_id'] ?? 0);
    if ($sid && !lio2_service_info($pdo, $sid)) { throw new LcndaBadInput('Service d’archives introuvable.'); }
    if (!lio2_add_col($pdo, $t, $col, 'INTEGER')) { throw new LcndaBadInput('Impossible d’enregistrer le service ici.'); }
    $prev = (int) (lio2_row($pdo, $t, $id)[$col] ?? 0);
    $pdo->prepare("UPDATE {$t} SET {$col}=? WHERE id=?")->execute([$sid ?: null, $id]);
    return ['prev' => $prev, 'service' => lio2_service_info($pdo, $sid)];
}

/** POST lio2_place {old_map_id, place_id} : le lieu d'une carte ancienne */
function lio2_place(PDO $pdo, array $d): array
{
    $mid = safe_int($d['old_map_id'] ?? 0); $pid = safe_int($d['place_id'] ?? 0);
    if (lio2_title($pdo, 'old_map', $mid) === null) { throw new LcndaBadInput('Carte introuvable.'); }
    if ($pid && lio2_title($pdo, 'place', $pid) === null) { throw new LcndaBadInput('Lieu introuvable.'); }
    if (!lio2_add_col($pdo, 'old_maps', 'place_id', 'INTEGER')) { throw new LcndaBadInput('Impossible d’enregistrer le lieu.'); }
    $prev = (int) (lio2_row($pdo, 'old_maps', $mid)['place_id'] ?? 0);
    $pdo->prepare('UPDATE old_maps SET place_id=? WHERE id=?')->execute([$pid ?: null, $mid]);
    return ['prev' => $prev, 'place' => $pid ? lio2_item($pdo, 'place', $pid) : null];
}

/* ═════════════ 📬 la réponse est arrivée : les états suivent (courrier → demande → lacune → cousin ADN) ═════════════ */

/** fait suivre les états ; renvoie de quoi tout remettre (lio2_restore) */
function lio2_follow(PDO $pdo, string $kind, int $id, array &$prev): void
{
    if (!lio2_tbl($pdo, 'cx_links')) { return; }
    $set = static function (string $table, string $col, int $rid, string $val, string $pk) use ($pdo, &$prev): void {
        $r = lio2_row($pdo, $table, $rid); if (!$r || (string) $r[$col] === $val) { return; }
        $prev[$pk][$rid] ??= (string) $r[$col];
        $pdo->prepare("UPDATE {$table} SET {$col}=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$val, $rid]);
    };
    if ($kind === 'courrier') {
        foreach (lio2_linked_ids($pdo, 'courrier', $id, 'request') as $r) { $row = lio2_row($pdo, 'archive_digest_requests', $r); if ($row && in_array($row['status'], ['todo', 'ordered', 'waiting'], true)) { $set('archive_digest_requests', 'status', $r, 'received', 'requests'); lio2_follow($pdo, 'request', $r, $prev); } }
        foreach (lio2_linked_ids($pdo, 'courrier', $id, 'gap') as $g) { $set('archive_digest_gaps', 'status', $g, 'closed', 'gaps'); }
        foreach (lio2_linked_ids($pdo, 'courrier', $id, 'dna_match') as $m) { $row = lio2_row($pdo, 'dna_matches', $m); if ($row && in_array($row['status'], ['', 'todo', 'contacted', 'no_reply'], true)) { $set('dna_matches', 'status', $m, 'replied', 'dna'); } }
    }
    if ($kind === 'request') {
        foreach (lio2_linked_ids($pdo, 'request', $id, 'gap') as $g) { $set('archive_digest_gaps', 'status', $g, 'closed', 'gaps'); }
    }
}

/** après l'enregistrement d'un courrier (api.php save_courrier) ou « ✓ Réponse reçue » (Ma semaine) */
function lio2_after_courrier(PDO $pdo, int $id, string $new, string $old): array
{
    $prev = [];
    if ($new === 'reponse_recue' && $old !== 'reponse_recue') { lio2_follow($pdo, 'courrier', $id, $prev); }
    return $prev;
}
/** après l'enregistrement d'une demande (api.php save_archive_digest_request) */
function lio2_after_request(PDO $pdo, int $id, string $new, string $old): array
{
    $prev = [];
    if (in_array($new, ['received', 'done'], true) && !in_array($old, ['received', 'done'], true)) { lio2_follow($pdo, 'request', $id, $prev); }
    return $prev;
}

/** POST lio2_received {kind: gap|request|courrier, id} : « 📬 Réponse reçue » d'un clic, avec ↶ Annuler */
function lio2_received(PDO $pdo, array $d): array
{
    $kind = (string) ($d['kind'] ?? ''); $id = safe_int($d['id'] ?? 0);
    if (!in_array($kind, ['gap', 'request', 'courrier'], true) || lio2_title($pdo, $kind, $id) === null) { throw new LcndaBadInput('Élément introuvable.'); }
    $prev = [];
    $pdo->beginTransaction();
    try {
        $mark = static function (string $k, int $i) use ($pdo, &$prev): void {
            if ($k === 'courrier') { $r = lio2_row($pdo, 'courriers', $i); if ($r && $r['statut'] !== 'reponse_recue') { $prev['courriers'][$i] = [(string) $r['statut'], (string) $r['relance_date']]; $pdo->prepare("UPDATE courriers SET statut='reponse_recue', relance_date='', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$i]); if (function_exists('compl_courrier_received')) { compl_courrier_received($pdo, $i); } } lio2_follow($pdo, 'courrier', $i, $prev); }
            if ($k === 'request') { $r = lio2_row($pdo, 'archive_digest_requests', $i); if ($r && !in_array($r['status'], ['received', 'done'], true)) { $prev['requests'][$i] ??= (string) $r['status']; $pdo->prepare("UPDATE archive_digest_requests SET status='received', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$i]); } lio2_follow($pdo, 'request', $i, $prev); }
            if ($k === 'gap') { $r = lio2_row($pdo, 'archive_digest_gaps', $i); if ($r && $r['status'] !== 'closed') { $prev['gaps'][$i] ??= (string) $r['status']; $pdo->prepare("UPDATE archive_digest_gaps SET status='closed', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$i]); } }
        };
        if ($kind === 'gap') { foreach (['courrier', 'request'] as $k) { foreach (lio2_linked_ids($pdo, 'gap', $id, $k) as $o) { $mark($k, $o); } } }
        $mark($kind, $id);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['prev' => $prev];
}

/** POST lio2_restore {prev} : ↶ Annuler — chaque état remis comme avant (valeurs vérifiées une à une) */
function lio2_restore(PDO $pdo, array $d): array
{
    $p = is_array($d['prev'] ?? null) ? $d['prev'] : [];
    lio2_restore_prev($pdo, $p);
    return ['ok' => true];
}
function lio2_restore_prev(PDO $pdo, array $p): void
{
    $req = ['todo', 'ordered', 'waiting', 'received', 'done', 'cancelled'];
    foreach (is_array($p['requests'] ?? null) ? $p['requests'] : [] as $i => $st) { if (in_array($st, $req, true)) { $pdo->prepare('UPDATE archive_digest_requests SET status=? WHERE id=?')->execute([$st, (int) $i]); } }
    foreach (is_array($p['gaps'] ?? null) ? $p['gaps'] : [] as $i => $st) { if (in_array($st, ['open', 'closed'], true)) { $pdo->prepare('UPDATE archive_digest_gaps SET status=? WHERE id=?')->execute([$st, (int) $i]); } }
    foreach (is_array($p['dna'] ?? null) ? $p['dna'] : [] as $i => $st) { if (defined('DNA_STATUSES') ? in_array($st, DNA_STATUSES, true) : in_array($st, ['', 'todo', 'contacted', 'replied', 'no_reply'], true)) { $pdo->prepare('UPDATE dna_matches SET status=? WHERE id=?')->execute([$st, (int) $i]); } }
    foreach (is_array($p['courriers'] ?? null) ? $p['courriers'] : [] as $i => $v) {
        if (!is_array($v) || !in_array($v[0] ?? '', ['envoye', 'en_attente', 'reponse_recue'], true)) { continue; }
        $rel = is_string($v[1] ?? null) && ($v[1] === '' || preg_match('/^\d{4}-\d{2}-\d{2}$/', $v[1])) ? $v[1] : '';
        $pdo->prepare('UPDATE courriers SET statut=?, relance_date=? WHERE id=?')->execute([$v[0], $rel, (int) $i]);
        if (lio2_col($pdo, 'courriers', 'recu_le') && $v[0] !== 'reponse_recue') { $pdo->prepare("UPDATE courriers SET recu_le='' WHERE id=?")->execute([(int) $i]); }
    }
}

/* ═════════════ 🗓 Mon agenda et Ma semaine : les demandes d'archives avec une date ═════════════ */

function lio2_agenda_items(PDO $pdo): array
{
    if (!lio2_tbl($pdo, 'archive_digest_requests')) { return []; }
    $out = [];
    foreach ($pdo->query("SELECT id, title, due_at, status, archive_service FROM archive_digest_requests WHERE COALESCE(due_at,'')<>''")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $out[] = ['src' => 'request', 'id' => (int) $r['id'], 'title' => '🏛 ' . $r['title'], 'start' => substr((string) $r['due_at'], 0, 10), 'end' => '', 'sub' => (string) $r['archive_service'], 'done' => in_array($r['status'], ['received', 'done', 'cancelled'], true)];
    }
    return $out;
}

function lio2_semaine_items(PDO $pdo): array
{
    if (!lio2_tbl($pdo, 'archive_digest_requests') || !function_exists('semaine_urgency')) { return []; }
    $types = function_exists('archive_digest_request_statuses') ? archive_digest_request_statuses() : [];
    $out = [];
    foreach ($pdo->query("SELECT id, title, due_at, status, archive_service FROM archive_digest_requests WHERE COALESCE(due_at,'')<>'' AND status IN ('todo','ordered','waiting') ORDER BY due_at LIMIT 200")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $due = substr((string) $r['due_at'], 0, 10);
        $u = semaine_urgency($due); if ($u === 'later') { continue; }
        $out[] = ['key' => 'demande:' . (int) $r['id'], 'sort' => 'rappel', 'urgency' => $u, 'title' => '🏛 ' . trim((string) $r['title']),
            'detail' => implode(' · ', array_filter([i18n_t('Demande d’archives'), i18n_t('pour le {date}', ['date' => semaine_fr_date($due)]), i18n_t($types[$r['status']] ?? ''), trim((string) $r['archive_service'])])),
            'date' => $due, 'open' => ['kind' => 'demande', 'id' => (int) $r['id']], 'done_label' => i18n_t('Reçu'), 'snooze' => 'mark'];
    }
    return $out;
}

/* ═════════════ l'aiguillage ═════════════ */

function lio2_dispatch(PDO $pdo, string $action, bool $isWrite, array $d): never
{
    try {
        if (!$isWrite) {
            json_response(match ($action) {
                'lio2_info' => lio2_info($pdo, $_GET),
                'lio2_search' => lio2_search($pdo, $_GET),
                'lio2_graves' => lio2_graves($pdo, $_GET),
                'lio2_tx_cites' => lio2_tx_cites($pdo, $_GET),
                default => ['error' => 'Action inconnue'],
            });
        }
        if (lio2_kiosk()) { json_response(['error' => 'Mode consultation : rien ne peut être modifié.', 'kiosk' => true], 423); }
        $r = match ($action) {
            'lio2_link' => lio2_link($pdo, $d),
            'lio2_unlink' => lio2_unlink($pdo, $d),
            'lio2_relink' => lio2_relink($pdo, $d),
            'lio2_make' => lio2_make($pdo, $d),
            'lio2_undo' => lio2_undo($pdo, $d),
            'lio2_service' => lio2_service($pdo, $d),
            'lio2_place' => lio2_place($pdo, $d),
            'lio2_received' => lio2_received($pdo, $d),
            'lio2_restore' => lio2_restore($pdo, $d),
            'lio2_doubt_request' => lio3_doubt_request($pdo, $d),
            'lio2_redo' => lio3_redo($pdo, $d),
            default => null,
        };
        json_response($r === null ? ['error' => 'Action inconnue'] : ['ok' => true, 'result' => $r], $r === null ? 404 : 200);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 422);
    }
}
