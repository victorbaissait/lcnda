<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📣 Préparer une annonce (maquette docs/design/recherche-origines.html, partie B) : le côté serveur.
 * Écran : assets/js/heritage-annonce.js. Essai : tests/test-annonce.js.
 *
 * Une annonce se prépare depuis TOUTE enquête (scope « inv » : table investigations) ou depuis une enquête photo (scope « ep » :
 * table photo_inquiries). Elle est gardée avec l'enquête, dans la table annonces (créée à la première utilisation, pas de structure
 * numérotée) : le brouillon (titre, texte court, ce que l'on sait, ce que l'on cherche, photos choisies, comment répondre) et
 * « 📌 Où l'ai-je publiée ? » (endroits notés à la main : où, date, lien facultatif, réponses reçues).
 * Une réponse ne devient une piste que par « ➜ En faire une piste » : une piste « À explorer » (enquête) ou un indice « Supposé »
 * (enquête photo) ; ↶ la retire.
 *
 *   GET  api.php?action=annonce&op=list&scope&ref       → {annonces, ro}
 *   GET  api.php?action=annonce&op=prefill&scope&ref    → {prefill, private_names, ro}  (refusé en consultation et pour un appareil invité)
 *   POST api.php?action=annonce_write {op, …, csrf} : check · save · delete · restore · places · lead · unlead
 *
 * Règles : l'app ne publie nulle part et ne se connecte à aucun forum (aucun appel réseau ici) ; les fiches confidentielles ne sont
 * jamais reprises (remplacées dans le texte prérempli et signalées par « check ») ; les vivants sont signalés ; en consultation et
 * pour un appareil invité : rien ne se prépare, rien ne s'écrit.
 */

const ANN_SCOPES = ['inv', 'ep'];

function ann_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function ann_ro(): bool { return ann_kiosk() || (function_exists('lan_device') && (bool) lan_device()); }

function ann_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS annonces (id INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT NOT NULL DEFAULT 'inv', ref_id INTEGER NOT NULL DEFAULT 0,
        title TEXT NOT NULL DEFAULT '', draft_json TEXT NOT NULL DEFAULT '{}', places_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_annonces_ref ON annonces(scope, ref_id)');
    $done = true;
}

function ann_str($v, int $max): string
{
    $s = is_scalar($v) ? str_replace(["\r\n", "\0"], ["\n", ''], (string) $v) : '';
    return trim(mb_substr($s, 0, $max));
}
function ann_sid($v, string $p): string
{
    $v = is_scalar($v) ? (string) $v : '';
    return preg_match('~^[A-Za-z0-9_-]{1,40}$~', $v) ? $v : $p . bin2hex(random_bytes(4));
}
function ann_ymd($v): string
{
    $s = is_scalar($v) ? (string) $v : '';
    return preg_match('~^\d{4}-\d{2}-\d{2}$~', $s) ? $s : '';
}
function ann_url($v): string
{
    $u = ann_str($v, 1000);
    return preg_match('~^https?://[^\s"<>]+$~i', $u) ? $u : '';
}
function ann_scope(array $q): array
{
    $scope = (string) ($q['scope'] ?? ''); $ref = safe_int($q['ref'] ?? 0);
    if (!in_array($scope, ANN_SCOPES, true) || $ref <= 0) { throw new LcndaBadInput(i18n_t('Enquête introuvable.')); }
    return [$scope, $ref];
}
function ann_need_ref(PDO $pdo, string $scope, int $ref): void
{
    if ($scope === 'inv') { $s = $pdo->prepare('SELECT 1 FROM investigations WHERE id=?'); }
    else { if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='photo_inquiries'")->fetchColumn()) { throw new RuntimeException(i18n_t('Enquête introuvable.')); } $s = $pdo->prepare('SELECT 1 FROM photo_inquiries WHERE id=?'); }
    $s->execute([$ref]); if (!$s->fetchColumn()) { throw new RuntimeException(i18n_t('Enquête introuvable.')); }
}

/* ═════════ les personnes : vivantes, confidentielles, enfants ═════════ */
/** id → [name, first, last, living (vivant ou né il y a moins de 100 ans sans décès), confidential (fiche confidentielle), child (moins de 18 ans)] */
function ann_persons(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids)))); if (!$ids) { return []; }
    $out = []; $now = (int) date_ici('Y');
    foreach (array_chunk($ids, 400) as $chunk) {
        $in = implode(',', array_fill(0, count($chunk), '?'));
        $s = $pdo->prepare("SELECT id, first_name, last_name, is_private, living_status FROM persons WHERE id IN ($in)"); $s->execute($chunk);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) {
            $first = trim((string) $p['first_name']); $last = trim((string) $p['last_name']);
            $out[(int) $p['id']] = ['id' => (int) $p['id'], 'name' => trim($first . ' ' . mb_strtoupper($last)), 'first' => $first, 'last' => $last,
                'living' => (string) $p['living_status'] === 'living', 'confidential' => (int) $p['is_private'] === 1, 'child' => false, 'birth' => null, 'death' => null];
        }
        try {
            $s = $pdo->prepare("SELECT e.person_id, t.gedcom_tag, MIN(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ($in) AND e.year IS NOT NULL
                AND t.gedcom_tag IN ('BIRT','BAPM','CHR','DEAT','BURI') GROUP BY e.person_id, t.gedcom_tag"); $s->execute($chunk);
            foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $pid = (int) $r['person_id']; if (!isset($out[$pid])) { continue; }
                $k = in_array($r['gedcom_tag'], ['BIRT', 'BAPM', 'CHR'], true) ? 'birth' : 'death';
                if ($out[$pid][$k] === null || (int) $r['y'] < $out[$pid][$k]) { $out[$pid][$k] = (int) $r['y']; }
            }
        } catch (Throwable $_) {}
    }
    foreach ($out as &$p) {
        if (!$p['living'] && $p['death'] === null && $p['birth'] !== null && $now - $p['birth'] < 100) { $p['living'] = true; } // prudence : comme l'enquête photo
        $p['child'] = $p['death'] === null && $p['birth'] !== null && $now - $p['birth'] < 18;
        if ($p['child']) { $p['living'] = true; }
    }
    unset($p);
    return $out;
}
/** les visages identifiés sur ces images (media_tags, en % de l'image) → media_id → [{x, y, w, h, private, child}] ; aucun nom rendu */
function ann_faces(PDO $pdo, array $mediaIds): array
{
    $mediaIds = array_values(array_filter(array_map('intval', $mediaIds))); if (!$mediaIds) { return []; }
    $out = [];
    try {
        $in = implode(',', $mediaIds);
        $tags = $pdo->query("SELECT media_id, person_id, x, y, w, h FROM media_tags WHERE media_id IN ($in) AND COALESCE(tag_type,'person')='person' AND w>0 AND h>0")->fetchAll(PDO::FETCH_ASSOC);
        $pp = ann_persons($pdo, array_column($tags, 'person_id'));
        foreach ($tags as $t) { $p = $pp[(int) $t['person_id']] ?? null;
            $out[(int) $t['media_id']][] = ['x' => (float) $t['x'] / 100, 'y' => (float) $t['y'] / 100, 'w' => (float) $t['w'] / 100, 'h' => (float) $t['h'] / 100,
                'private' => !$p || $p['living'] || $p['confidential'], 'child' => (bool) ($p['child'] ?? false)]; }
    } catch (Throwable $_) {}
    return $out;
}
/** pliage pour comparer : minuscules, sans accents */
function ann_fold(string $s): string
{
    $s = mb_strtolower($s);
    if (class_exists('Normalizer')) { $n = Normalizer::normalize($s, Normalizer::FORM_D); if (is_string($n)) { $s = preg_replace('/\p{Mn}+/u', '', $n) ?? $s; } }
    return strtr($s, ['œ' => 'oe', 'æ' => 'ae', '’' => "'"]);
}
/** les fiches de la base nommées dans le texte (prénom ET nom), vivantes ou confidentielles → [{name, confidential, living}] */
function ann_names_in(PDO $pdo, string $text): array
{
    $words = preg_split('/[^\p{L}\'’-]+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [];
    $cands = [];
    // « d’Élodie », « DURAND's » : le mot entier ET ses morceaux autour de l'apostrophe ou du trait d'union
    foreach ($words as $w) { foreach (array_unique([$w, ...(preg_split('/[\'’-]+/u', $w, -1, PREG_SPLIT_NO_EMPTY) ?: [])]) as $x) { if (mb_strlen($x) < 2) { continue; } foreach ([$x, mb_strtoupper($x), mb_convert_case(mb_strtolower($x), MB_CASE_TITLE)] as $v) { $cands[$v] = 1; } } }
    $cands = array_slice(array_keys($cands), 0, 15000); if (!$cands) { return []; } // tout le texte (20 000 signes) : un nom à la fin compte autant qu'au début
    $ids = [];
    foreach (array_chunk($cands, 300) as $chunk) {
        $in = implode(',', array_fill(0, count($chunk), '?'));
        $s = $pdo->prepare("SELECT id FROM persons WHERE last_name IN ($in) COLLATE NOCASE LIMIT 3000"); $s->execute($chunk);
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $id) { $ids[] = (int) $id; }
    }
    $norm = static fn(string $t): string => trim((string) preg_replace('/[^\p{L}]+/u', ' ', ann_fold($t))); // le texte et les noms pliés pareil (apostrophes, traits d'union → espace)
    $folded = ' ' . $norm($text) . ' ';
    $out = []; $seen = [];
    foreach (ann_persons($pdo, $ids) as $p) {
        if (!$p['living'] && !$p['confidential']) { continue; }
        $f = $norm(preg_split('/[\s-]+/u', $p['first'])[0] ?? ''); $l = $norm($p['last']);
        if ($f === '' || $l === '' || !str_contains($folded, ' ' . $f . ' ') || !str_contains($folded, ' ' . $l . ' ')) { continue; }
        if (isset($seen[$p['name']])) { continue; } $seen[$p['name']] = 1;
        $out[] = ['name' => $p['name'], 'first' => $p['first'], 'last' => $p['last'], 'confidential' => $p['confidential'], 'living' => $p['living']];
    }
    return $out;
}
/** un texte prérempli : les noms donnés (vivants, confidentiels) remplacés — tous les prénoms ou le premier, avant et après le nom, avec ou sans accents */
function ann_scrub(string $s, array $names): string
{
    require_once __DIR__ . '/noms_caches.php';
    $all = [];
    foreach ($names as $n) { $f = trim((string) ($n['first'] ?? '')); $all = array_merge($all, noms_ecritures(['first_name' => $f, 'last_name' => (string) ($n['last'] ?? '')], [preg_split('/[\s-]+/u', $f)[0]], [], false)); }
    return noms_retirer($s, $all, i18n_t('une personne de la famille'));
}
/** les lignes d'un texte (« Ce que je sais ») : une par ligne ou par puce ; gras et italique retirés */
function ann_lines(string $s, int $max = 12): array
{
    $out = [];
    foreach (preg_split('/\n+|(?<=[.;])\s+(?=[A-ZÀ-Ý])/u', $s) ?: [] as $l) {
        $l = trim(preg_replace('/^[\s\-•*·]+/u', '', str_replace(['**', '__'], '', $l)) ?? '');
        if ($l !== '' && $l !== '—') { $out[] = mb_substr($l, 0, 300); }
        if (count($out) >= $max) { break; }
    }
    return $out;
}

/* ═════════ préremplir depuis l'enquête ═════════ */
function ann_prefill(PDO $pdo, string $scope, int $ref): array
{
    if (ann_ro()) { throw new LcndaBadInput(i18n_t('Mode consultation : rien ne peut être modifié.')); }
    ann_need_ref($pdo, $scope, $ref);
    return $scope === 'inv' ? ann_prefill_inv($pdo, $ref) : ann_prefill_ep($pdo, $ref);
}
/**
 * L’annonce part d’un dossier, d’une fiche ou d’un album confidentiel : la photo est décochée au départ, et la page dit pourquoi.
 * $why : la raison qui vaut pour tout le dossier (« dossier », « fiche » ou ''). Chaque photo reçoit la sienne (why).
 */
function ann_reasons(PDO $pdo, array $photos, string $why): array
{
    require_once __DIR__ . '/visibilite.php';
    $never = vis_never_media($pdo); $album = []; $private = [];
    if (db_table_exists($pdo, 'photo_album_items') && vis_has_col($pdo, 'photo_albums', 'is_private')) {
        foreach ($pdo->query('SELECT i.media_id FROM photo_album_items i JOIN photo_albums a ON a.id=i.album_id WHERE a.is_private=1')->fetchAll(PDO::FETCH_COLUMN) as $m) { $album[(int) $m] = true; }
    }
    foreach ($pdo->query("SELECT l.media_id FROM media_links l JOIN persons p ON p.id=l.entity_id WHERE l.entity_type='person' AND p.is_private=1")->fetchAll(PDO::FETCH_COLUMN) as $m) { $private[(int) $m] = true; }
    foreach ($photos as &$ph) {
        $m = (int) $ph['media_id'];
        $ph['why'] = $why !== '' ? $why : (isset($album[$m]) ? 'album' : (isset($never[$m]) ? 'dossier' : (isset($private[$m]) ? 'fiche' : (vis_item_blocked($pdo, 'media', $m) ? 'photo' : ''))));
        if ($ph['why'] !== '') { $ph['on'] = false; }
    }
    unset($ph);
    return $photos;
}
function ann_prefill_inv(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM investigations WHERE id=?'); $s->execute([$id]); $inv = $s->fetch(PDO::FETCH_ASSOC);
    $pids = [(int) $inv['person_id']];
    try { $s = $pdo->prepare('SELECT person_id FROM investigation_persons WHERE investigation_id=?'); $s->execute([$id]); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $p) { $pids[] = (int) $p; } } catch (Throwable $_) {}
    $pp = ann_persons($pdo, $pids);
    $priv = array_values(array_filter($pp, static fn($p) => $p['living'] || $p['confidential']));
    $main = $pp[(int) $inv['person_id']] ?? null;
    $who = $main && !$main['living'] && !$main['confidential'] ? $main['name'] : '';
    $sc = static fn(string $t) => ann_scrub($t, $priv);
    $question = $sc(trim((string) $inv['question']));
    $known = array_map(static fn($t) => ['t' => $sc($t), 'on' => true], ann_lines((string) $inv['known_facts']));
    $sought = [];
    if ($question !== '') { $sought[] = ['t' => $question, 'on' => true]; }
    $s = $pdo->prepare("SELECT title, status FROM investigation_items WHERE investigation_id=? AND status IN ('to_explore_priority','to_explore','promising') ORDER BY CASE status WHEN 'to_explore_priority' THEN 0 WHEN 'promising' THEN 1 ELSE 2 END, id LIMIT 12"); $s->execute([$id]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $it) { $t = $sc(trim((string) $it['title'])); if ($t !== '') { $sought[] = ['t' => $t, 'on' => false]; } } // les pistes : jamais cochées d'office, jamais leurs notes
    $s = $pdo->prepare("SELECT m.id, m.title, m.filename, m.media_type FROM investigation_media im JOIN media m ON m.id=im.media_id WHERE im.investigation_id=? AND im.verdict<>'rejected' AND m.media_type='image' AND COALESCE(m.filename,'')<>'' ORDER BY im.id LIMIT 12"); $s->execute([$id]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $faces = ann_faces($pdo, array_column($rows, 'id'));
    $photos = []; foreach ($rows as $i => $m) { $photos[] = ['media_id' => (int) $m['id'], 'title' => (string) $m['title'], 'filename' => (string) $m['filename'], 'faces' => $faces[(int) $m['id']] ?? [], 'on' => $i === 0]; }
    require_once __DIR__ . '/visibilite.php';
    $conf = db_table_exists($pdo, 'investigation_conf');
    if ($conf) { $s = $pdo->prepare("SELECT 1 FROM investigation_conf WHERE investigation_id=? AND (conf=1 OR COALESCE(lock_hash,'')<>'')"); $s->execute([$id]); $conf = (bool) $s->fetchColumn(); }
    $photos = ann_reasons($pdo, $photos, $conf || vis_item_blocked($pdo, 'investigation', $id) ? 'dossier' : ($main && $main['confidential'] ? 'fiche' : ''));
    return ['prefill' => ['title' => $sc((string) $inv['title']), 'text' => $who !== '' ? i18n_t('Je recherche tout renseignement sur {name}.', ['name' => $who]) : ($question !== '' ? $question : i18n_t('Je recherche tout renseignement sur cette personne.')),
        'known' => $known, 'sought' => $sought, 'photos' => $photos],
        'private_names' => array_map(static fn($p) => ['name' => $p['name'], 'first' => $p['first'], 'last' => $p['last'], 'confidential' => $p['confidential']], $priv), 'ro' => false];
}
function ann_prefill_ep(PDO $pdo, int $id): array
{
    require_once __DIR__ . '/enquete_photo.php';
    ep_ready($pdo);
    $g = ep_get($pdo, $id)['inquiry'];
    $pids = []; try { $pids = ep_people_of($pdo, array_column($g['images'], 'media_id'), $id); } catch (Throwable $_) {}
    $priv = array_values(array_filter(ann_persons($pdo, $pids), static fn($p) => $p['living'] || $p['confidential']));
    $hide = static function (string $t) use ($priv, $g): bool { $f = ann_fold($t); foreach ($priv as $p) { if (str_contains($f, ann_fold($p['last'])) && str_contains($f, ann_fold($p['first']))) { return true; } } foreach ($g['private_names'] ?? [] as $n) { if ($n !== '' && str_contains($f, ann_fold((string) $n))) { return true; } } return false; };
    $known = []; $c = $g['conclusion'] ?? [];
    if (!empty($c['place']['name'])) { $known[] = ['t' => (string) $c['place']['name'], 'on' => true]; }
    if (!empty($c['date']['text'])) { $known[] = ['t' => (string) $c['date']['text'], 'on' => true]; }
    foreach ($g['clues'] as $cl) {
        if ($cl['certainty'] === 'refuted' || in_array($cl['source'], ['visage', 'ia'], true) || $hide((string) $cl['text'])) { continue; } // 👤 jamais une proposition de visage
        $known[] = ['t' => mb_substr((string) $cl['text'], 0, 300), 'on' => in_array($cl['certainty'], ['proven', 'probable'], true)];
        if (count($known) >= 14) { break; }
    }
    $sought = [];
    if (empty($c['place'])) { $sought[] = ['t' => i18n_t('Le lieu de la photo'), 'on' => true]; }
    if (empty($c['date'])) { $sought[] = ['t' => i18n_t('La date de la photo'), 'on' => true]; }
    $sought[] = ['t' => i18n_t('Le nom des personnes sur la photo'), 'on' => true];
    foreach ($g['hypotheses'] ?? [] as $h) { if (!$hide((string) $h['label'])) { $sought[] = ['t' => i18n_t('Est-ce « {h} » ?', ['h' => (string) $h['label']]), 'on' => false]; } }
    $imgs = array_values(array_filter($g['images'], static fn($im) => ($im['media']['media_type'] ?? '') === 'image' && !empty($im['media']['filename'])));
    $faces = ann_faces($pdo, array_column($imgs, 'media_id'));
    $photos = []; foreach ($imgs as $i => $im) { $photos[] = ['media_id' => (int) $im['media_id'], 'title' => (string) ($im['label'] ?: ($im['media']['title'] ?? '')), 'filename' => (string) $im['media']['filename'], 'faces' => $faces[(int) $im['media_id']] ?? [], 'on' => $i === 0]; }
    $photos = ann_reasons($pdo, $photos, !empty($g['is_private']) ? 'dossier' : '');
    return ['prefill' => ['title' => i18n_t('Qui reconnaît cette photo ?') . ((string) $g['title'] !== '' && !$hide((string) $g['title']) ? ' ' . (string) $g['title'] : ''),
        'text' => i18n_t('Je cherche à identifier les personnes et le lieu de cette photo de famille.'), 'known' => $known, 'sought' => $sought, 'photos' => $photos],
        'private_names' => array_map(static fn($p) => ['name' => $p['name'], 'first' => $p['first'], 'last' => $p['last'], 'confidential' => $p['confidential']], $priv), 'ro' => false];
}

/* ═════════ le brouillon et « Où l'ai-je publiée ? » ═════════ */
function ann_clean_draft(array $d): array
{
    $list = static function ($v, int $max): array { $out = []; foreach (is_array($v) ? array_slice($v, 0, $max) : [] as $x) { if (!is_array($x)) { continue; } $t = ann_str($x['t'] ?? '', 300); if ($t !== '') { $out[] = ['t' => $t, 'on' => !empty($x['on'])]; } } return $out; };
    $photos = []; foreach (is_array($d['photos'] ?? null) ? array_slice($d['photos'], 0, 12) : [] as $x) { if (is_array($x) && ($m = safe_int($x['media_id'] ?? 0)) > 0) { $photos[] = ['media_id' => $m, 'on' => !empty($x['on'])]; } }
    $accent = is_string($d['accent'] ?? null) && preg_match('/^#[0-9a-f]{6}$/i', $d['accent']) ? strtolower($d['accent']) : '';
    return ['title' => ann_str($d['title'] ?? '', 200), 'text' => ann_str($d['text'] ?? '', 3000), 'known' => $list($d['known'] ?? null, 40), 'sought' => $list($d['sought'] ?? null, 40),
        'photos' => $photos, 'reply' => ann_str($d['reply'] ?? '', 500), 'blur' => !array_key_exists('blur', $d) || !empty($d['blur']), 'qr' => !empty($d['qr']), 'accent' => $accent];
}
function ann_clean_places($v): array
{
    $out = [];
    foreach (is_array($v) ? array_slice($v, 0, 100) : [] as $p) {
        if (!is_array($p)) { continue; }
        $where = ann_str($p['where'] ?? '', 200); if ($where === '') { continue; }
        $replies = [];
        foreach (is_array($p['replies'] ?? null) ? array_slice($p['replies'], 0, 100) : [] as $r) {
            if (!is_array($r)) { continue; } $t = ann_str($r['t'] ?? '', 2000); if ($t === '') { continue; }
            $replies[] = ['id' => ann_sid($r['id'] ?? '', 'r'), 't' => $t, 'd' => ann_ymd($r['d'] ?? ''), 'lead' => max(0, safe_int($r['lead'] ?? 0))];
        }
        $out[] = ['id' => ann_sid($p['id'] ?? '', 'p'), 'where' => $where, 'd' => ann_ymd($p['d'] ?? ''), 'url' => ann_url($p['url'] ?? ''), 'replies' => $replies];
    }
    return $out;
}
function ann_row(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM annonces WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new RuntimeException(i18n_t('Annonce introuvable.')); }
    return $r;
}
function ann_out(array $r): array
{
    $d = json_decode((string) $r['draft_json'], true); $p = json_decode((string) $r['places_json'], true);
    return ['id' => (int) $r['id'], 'scope' => (string) $r['scope'], 'ref' => (int) $r['ref_id'], 'title' => (string) $r['title'], 'draft' => is_array($d) ? $d : new stdClass(),
        'places' => is_array($p) ? $p : [], 'created_at' => (string) $r['created_at'], 'updated_at' => (string) $r['updated_at']];
}
function ann_list(PDO $pdo, string $scope, int $ref): array
{
    if (ann_ro()) { return ['annonces' => [], 'ro' => true]; } // en consultation : ni brouillons ni réponses (elles peuvent nommer des vivants)
    $s = $pdo->prepare('SELECT * FROM annonces WHERE scope=? AND ref_id=? ORDER BY updated_at DESC, id DESC'); $s->execute([$scope, $ref]);
    return ['annonces' => array_map('ann_out', $s->fetchAll(PDO::FETCH_ASSOC)), 'ro' => false];
}
function ann_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $draft = ann_clean_draft(is_array($d['draft'] ?? null) ? $d['draft'] : []);
    $json = json_encode($draft, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($id) { ann_row($pdo, $id); $pdo->prepare('UPDATE annonces SET title=?, draft_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$draft['title'], $json, $id]); }
    else { [$scope, $ref] = ann_scope($d); ann_need_ref($pdo, $scope, $ref);
        $pdo->prepare('INSERT INTO annonces(scope, ref_id, title, draft_json) VALUES(?,?,?,?)')->execute([$scope, $ref, $draft['title'], $json]); $id = (int) $pdo->lastInsertId(); }
    return ['annonce' => ann_out(ann_row($pdo, $id))];
}
function ann_places(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $row = ann_row($pdo, $id);
    $old = json_decode((string) $row['places_json'], true); $leads = [];
    foreach (is_array($old) ? $old : [] as $p) { foreach ($p['replies'] ?? [] as $r) { if (!empty($r['lead'])) { $leads[(string) $r['id']] = (int) $r['lead']; } } }
    $places = ann_clean_places($d['places'] ?? []);
    foreach ($places as &$p) { foreach ($p['replies'] as &$r) { $r['lead'] = $leads[$r['id']] ?? 0; } unset($r); } unset($p); // le lien vers la piste : seulement par « lead » / « unlead »
    $pdo->prepare('UPDATE annonces SET places_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode($places, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id]);
    return ['annonce' => ann_out(ann_row($pdo, $id))];
}
/** ➜ En faire une piste : une piste « À explorer » (enquête) ou un indice « Supposé » (enquête photo) */
function ann_lead(PDO $pdo, array $d, bool $on): array
{
    $id = safe_int($d['id'] ?? 0); $row = ann_row($pdo, $id); $places = json_decode((string) $row['places_json'], true); $places = is_array($places) ? $places : [];
    $pid = (string) ($d['place'] ?? ''); $rid = (string) ($d['reply'] ?? ''); $found = false; $leadId = 0;
    foreach ($places as &$p) { if ((string) ($p['id'] ?? '') !== $pid) { continue; }
        foreach ($p['replies'] as &$r) { if ((string) ($r['id'] ?? '') !== $rid) { continue; } $found = true;
            $where = (string) $p['where'] . ($p['d'] ? ' · ' . $p['d'] : '');
            if ($on) {
                if (!empty($r['lead'])) { $leadId = (int) $r['lead']; break; }
                if ($row['scope'] === 'inv') {
                    $leadId = (int) add_investigation_item($pdo, ['investigation_id' => (int) $row['ref_id'], 'kind' => 'lead', 'status' => 'to_explore',
                        'title' => mb_substr(i18n_t('Réponse à l’annonce : {t}', ['t' => (string) $r['t']]), 0, 200), 'notes' => (string) $r['t'] . "\n\n" . i18n_t('Reçue sur : {w}', ['w' => $where])])['id'];
                } else {
                    require_once __DIR__ . '/enquete_photo.php'; ep_ready($pdo);
                    $leadId = (int) ep_clue_save($pdo, ['inquiry_id' => (int) $row['ref_id'], 'kind' => 'autre', 'source' => 'famille', 'certainty' => 'supposed', 'text' => mb_substr((string) $r['t'], 0, 600),
                        'why' => i18n_t('Réponse à l’annonce, reçue sur : {w}', ['w' => $where])])['clue']['id'];
                }
                $r['lead'] = $leadId;
            } else {
                $leadId = (int) ($r['lead'] ?? 0);
                if ($leadId) {
                    if ($row['scope'] === 'inv') { $s = $pdo->prepare('SELECT 1 FROM investigation_items WHERE id=? AND investigation_id=?'); $s->execute([$leadId, (int) $row['ref_id']]); if ($s->fetchColumn()) { delete_investigation_item($pdo, ['id' => $leadId]); } }
                    else { $pdo->prepare('DELETE FROM photo_inquiry_clues WHERE id=? AND inquiry_id=?')->execute([$leadId, (int) $row['ref_id']]); }
                }
                $r['lead'] = 0;
            }
            break; }
        unset($r); break; }
    unset($p);
    if (!$found) { throw new RuntimeException(i18n_t('Réponse introuvable.')); }
    $pdo->prepare('UPDATE annonces SET places_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode($places, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id]);
    return ['lead_id' => $leadId, 'annonce' => ann_out(ann_row($pdo, $id))];
}

function annonce_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite || db_table_exists($pdo, 'annonces')) { ann_ensure($pdo); }
        else { db_read_shadow($pdo, 'ann_ensure'); } // 🔒 une lecture ne crée rien : sans ses tables, des tables temporaires vides (db_read_shadow), la base n’est pas touchée
        if (!$isWrite && $action === 'annonce') {
            $op = (string) ($_GET['op'] ?? 'list');
            [$scope, $ref] = ann_scope($_GET);
            json_response(match ($op) {
                'list' => ann_list($pdo, $scope, $ref),
                'prefill' => ann_prefill($pdo, $scope, $ref),
                default => throw new LcndaBadInput('Opération inconnue.'),
            });
        }
        if ($isWrite && $action === 'annonce_write') {
            if (ann_ro()) { throw new LcndaBadInput(i18n_t('Mode consultation : rien ne peut être modifié.')); }
            $op = (string) ($payload['op'] ?? '');
            if ($op === 'check') { json_response(['names' => ann_names_in($pdo, ann_str($payload['text'] ?? '', 20000))]); }
            $own = !$pdo->inTransaction(); if ($own) { if (function_exists('begin_write_transaction')) { begin_write_transaction($pdo); } else { $pdo->beginTransaction(); } }
            try {
                $res = match ($op) {
                    'save' => ann_save($pdo, $payload),
                    'places' => ann_places($pdo, $payload),
                    'lead' => ann_lead($pdo, $payload, true),
                    'unlead' => ann_lead($pdo, $payload, false),
                    'delete' => (static function () use ($pdo, $payload) { $r = ann_row($pdo, safe_int($payload['id'] ?? 0)); $pdo->prepare('DELETE FROM annonces WHERE id=?')->execute([(int) $r['id']]); return ['ok' => true, 'snapshot' => $r]; })(),
                    'restore' => (static function () use ($pdo, $payload) {
                        $r = is_array($payload['snapshot'] ?? null) ? $payload['snapshot'] : []; [$scope, $ref] = ann_scope(['scope' => $r['scope'] ?? '', 'ref' => $r['ref_id'] ?? 0]); ann_need_ref($pdo, $scope, $ref);
                        $draft = ann_clean_draft(is_array($d = json_decode((string) ($r['draft_json'] ?? ''), true)) ? $d : []); $places = ann_clean_places(json_decode((string) ($r['places_json'] ?? ''), true));
                        foreach (json_decode((string) ($r['places_json'] ?? ''), true) ?: [] as $i => $p) { foreach ($p['replies'] ?? [] as $j => $x) { if (isset($places[$i]['replies'][$j])) { $places[$i]['replies'][$j]['lead'] = max(0, (int) ($x['lead'] ?? 0)); } } }
                        $pdo->prepare('INSERT INTO annonces(id, scope, ref_id, title, draft_json, places_json, created_at) VALUES(?,?,?,?,?,?,?)')->execute([safe_int($r['id'] ?? 0) ?: null, $scope, $ref, $draft['title'],
                            json_encode($draft, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), json_encode($places, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ann_str($r['created_at'] ?? '', 40) ?: date('Y-m-d H:i:s')]);
                        return ['annonce' => ann_out(ann_row($pdo, (int) $pdo->lastInsertId()))];
                    })(),
                    default => throw new LcndaBadInput('Opération inconnue.'),
                };
                if ($own) { $pdo->commit(); }
            } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
            json_response($res);
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], str_contains($e->getMessage(), 'introuvable') ? 404 : 422);
    } catch (Throwable $e) {
        error_log('LCNDA annonces : ' . $e->getMessage());
        json_response(['error' => i18n_t('L’annonce n’a pas pu être gardée.')], 500);
    }
}
