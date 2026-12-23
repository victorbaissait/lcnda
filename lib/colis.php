<?php
declare(strict_types=1);
/**
 * 📦 Colis (maquette docs/design/colis.html ; écran assets/js/app-colis.js, assets/css/colis.css) : envoyer à quelqu'un qui a
 * l'app un mélange (recueil, album, photos, vidéos, sons, documents, textes, panier, et tout ce que les modules inscrivent dans
 * le registre ext.colis côté page) AVEC les vrais fichiers, en un ou plusieurs fichiers « .lcnda-colis ».
 *
 * LE FICHIER : un ZIP « stocké » (sans compression, comme les sauvegardes de lib/backup.php), renommé .lcnda-colis. Chaque part
 * s'ouvre seule et contient :
 *   LISEZ-MOI.html       lisible sans l'app (mot, contenu par part, comment l'ouvrir, LCNDA libre AGPL-3.0) ; jamais chiffré,
 *                         et réduit à « colis protégé » quand il y a un mot de passe ;
 *   colis.json           la part : {format, version, id, part, parts, entries[], thumbs[], parts_digest[], global_sha} ;
 *   colis-global.json    le même dans toutes les parts (mêmes octets) : groupes, fichiers, personnes, identifications, mot ;
 *   f/<fid>.<ext>[.pK]   les fichiers (un fichier plus gros qu'une part est coupé en morceaux .p1, .p2… recollés à l'arrivée) ;
 *   v/<fid>.jpg          une petite vignette (≤ 200 px).
 * 🛡 Empreintes : sha256 de chaque fichier (et de chaque morceau) ; l'empreinte d'une part = sha256 de la liste de ses fichiers ;
 * 🔑 le code de vérification (6 signes, « 4F7-K2Q ») = sha256(id + empreintes des parts + sha256 de colis-global.json).
 * 🔒 Mot de passe facultatif : AES-256 du ZIP (ZipArchive::EM_AES_256, comme lib/backup.php) ; jamais enregistré : la page le
 * redonne à chaque appel qui en a besoin.
 *
 * CE QUI NE PART JAMAIS : fiche confidentielle (et toute photo où elle figure), événement confidentiel, élément 🔒 confidentiel
 * ou image masquée (lib/visibilite.php), album confidentiel, enquête confidentielle ou protégée (lib/enquete_modeles.php, dont
 * « Retrouver ses origines »), la vie privée (adresse, téléphone, santé : jamais lues ici), les notes (sauf « Mettre aussi mes
 * notes »). Une personne vivante : seulement si elle est cochée ET « d'accord » (consent) ; sinon son identification est retirée
 * des photos. Le colis dit combien de personnes vivantes il contient.
 *
 * API (api.php → colis_dispatch). GET ne fait que lire (aucune table créée) ; POST avec jeton CSRF ; consultation et invités :
 * aucun POST (kiosk_guard), et ni colis_items ni colis_dl.
 *   GET  colis_state                       limites (taille des envois par morceaux), chiffrement possible
 *   GET  colis_items?src=…&to=…             ce qui peut partir (groupes, fichiers, personnes, jamais), « déjà envoyé », « colis de suite »
 *   POST colis_build {…}                    prépare un colis (dossier de travail) → {token}
 *   POST colis_step {token, password}       un pas : empreintes, vignettes, puis une part par appel → avancement, parts, code
 *   GET  colis_dl?token=&n=                 télécharge la part n (la fenêtre « Enregistrer sous » de l'app)
 *   POST colis_forget {token}
 *   POST colis_recv_begin / colis_recv_chunk (corps brut) / colis_recv_open {up, password} : recevoir une part, la vérifier
 *   POST colis_recv_preview {colis_id, password} : doublons (empreinte), « c'est sans doute ta fiche … ? », parts manquantes
 *   POST colis_import {…} → tout ce qui est gardé porte « 📦 reçu de X, le … » ; {token} pour ↶ Annuler (colis_undo)
 *   POST colis_undo {token} · POST colis_remove_all {colis_id} (🧹) · POST colis_reimport {colis_id, password}
 *   GET  colis_carnet                       📒 carnet, 📊 statistiques, 🧭 qui a quoi
 *   GET  colis_from?colis_id=               ce qui vient d'un colis
 *   GET  colis_reply?colis_id=              ↩️ ce qui a été ajouté depuis (pour répondre par un colis)
 */

require_once __DIR__ . '/archives.php'; // arch_media_items (et paniers.php)
require_once __DIR__ . '/lots.php';     // LOT_TYPES, lot_dup_check

const COLIS_VERSION = 1;
const COLIS_MAX_FILES = 20000;
const COLIS_MAX_PERSONS = 5000;
const COLIS_MAX_GROUPS = 500;
const COLIS_MAX_EXTRA = 5 * 1048576;      // une chose d'un module : 5 Mo de JSON
const COLIS_MAX_GLOBAL = 48 * 1048576;    // colis-global.json
const COLIS_MIN_PART = 1048576;           // 1 Mo
const COLIS_MAX_PART = 16 * 1073741824;
const COLIS_THUMB_PX = 200;
const COLIS_CODE_ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // ni 0/O, ni 1/I/L
const COLIS_ENTRY_RX = '#^(LISEZ-MOI\.html|colis\.json|colis-global\.json|f/m\d{1,10}(\.[a-z0-9]{1,5})?(\.p\d{1,6})?|v/m\d{1,10}\.jpg)$#';
const COLIS_EXTRA_NEVER = ['coffre', 'secret', 'secrets', 'password', 'motdepasse', 'compte', 'comptes', 'account', 'accounts', 'session', 'settings', 'reglages-cles', 'origines'];
const COLIS_EXTRA_CONSENT = ['depouillement', 'pet_sitter', 'battue'];
const COLIS_EXTRA_VIS = ['board' => 'board', 'source' => 'source', 'note' => 'note', 'place' => 'place'];
const COLIS_SOURCES = ['recueil', 'album', 'text', 'basket', 'media', 'investigation', 'person'];

class ColisRefuse extends RuntimeException {}

function colis_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    @set_time_limit(0);
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    try {
        if (!$isWrite) {
            if ($action === 'colis_state') { json_response(colis_state_info($kiosk)); }
            if ($action === 'colis_carnet') { json_response(function_exists('kiosk_state') && !empty(kiosk_state()['on']) ? ['entries' => [], 'stats' => ['sent' => 0, 'recv' => 0, 'photos_sent' => 0, 'photos_recv' => 0, 'peers' => []], 'who_has' => (object) [], 'locked' => true] : colis_carnet($pdo)); } // 🔒 consultation, invité : le carnet des colis (noms des cousins) ne sort pas
            if ($action === 'colis_from') { json_response(colis_from($pdo, (string) ($_GET['colis_id'] ?? ''))); }
            if ($kiosk) { json_response(['error' => 'Mode consultation : on peut regarder un colis, pas en fabriquer.'], 403); }
            if ($action === 'colis_items') { json_response(colis_items($pdo, (string) ($_GET['src'] ?? ''), (string) ($_GET['to'] ?? ''))); }
            if ($action === 'colis_dl') { colis_download((string) ($_GET['token'] ?? ''), safe_int($_GET['n'] ?? 0)); }
            if ($action === 'colis_reply') { json_response(colis_reply($pdo, (string) ($_GET['colis_id'] ?? ''))); }
            if ($action === 'colis_view') { colis_view((string) ($_GET['colis_id'] ?? ''), (string) ($_GET['f'] ?? '')); }
            if ($action === 'colis_inbox') { json_response(colis_inbox($pdo)); }
            if ($action === 'colis_find_person') { json_response(colis_find_person($pdo, (string) ($_GET['name'] ?? ''), (string) ($_GET['dates'] ?? ''))); }
            json_response(['error' => 'Cette action s’envoie en POST.'], 405);
        }
        if ($kiosk) { json_response(['error' => 'Mode consultation : rien ne peut être modifié.', 'kiosk' => true], 423); }
        $r = match ($action) {
            'colis_build' => colis_build($pdo, $payload),
            'colis_step' => colis_step($pdo, $payload),
            'colis_forget' => colis_forget((string) ($payload['token'] ?? '')),
            'colis_recv_begin' => colis_recv_begin($payload),
            'colis_recv_chunk' => colis_recv_chunk((string) ($_GET['up'] ?? ''), safe_int($_GET['off'] ?? -1)),
            'colis_recv_open' => colis_recv_open($payload),
            'colis_recv_preview' => colis_recv_preview($pdo, $payload),
            'colis_import' => colis_import($pdo, $payload),
            'colis_undo' => colis_undo($pdo, $payload),
            'colis_remove_all' => colis_remove_all($pdo, $payload),
            'colis_reimport' => colis_reimport($pdo, $payload),
            'colis_extra_done' => colis_extra_done($pdo, $payload),
            'colis_inbox_set' => colis_inbox_set($pdo, $payload),
            'colis_inbox_open' => colis_inbox_open($pdo, $payload),
            default => null,
        };
        if ($r === null) { json_response(['error' => 'Action inconnue'], 404); }
        json_response(['ok' => true, 'result' => $r]);
    } catch (ColisRefuse | LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    }
}

/* ═════════════ petits outils ═════════════ */

function colis_dir(string $sub): string
{
    $d = DATA_DIR . '/cache/' . $sub;
    if (!is_dir($d) && !@mkdir($d, 0700, true) && !is_dir($d)) { throw new RuntimeException('Impossible de créer le dossier de travail des colis.'); }
    return $d;
}
function colis_txt(mixed $v, int $max = 300): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s) ?? '';
    if (!mb_check_encoding($s, 'UTF-8')) { $s = mb_convert_encoding($s, 'UTF-8', 'UTF-8'); }
    return mb_substr(trim($s), 0, $max);
}
function colis_tok_ok(string $t): bool { return (bool) preg_match('/^[a-f0-9]{32}$/', $t); }
function colis_has_table(PDO $pdo, string $t): bool { return arch_has_table($pdo, $t); }
function colis_tr(string $s, array $v = [], string $lang = 'fr'): string
{
    $d = function_exists('i18n_dict') ? i18n_dict($lang) : [];
    $x = $d[$s] ?? $s;
    if (is_array($x)) { $x = (string) ($x[0] ?? $s); }
    return preg_replace_callback('/\{(\w+)\}/', static fn($m) => array_key_exists($m[1], $v) ? (string) $v[$m[1]] : $m[0], (string) $x) ?? $s;
}
function colis_size_text(int $n): string
{
    if ($n >= 1073741824) { return str_replace('.', ',', (string) round($n / 1073741824, 2)) . ' Go'; }
    if ($n >= 1048576) { return str_replace('.', ',', (string) round($n / 1048576, 1)) . ' Mo'; }
    return max(1, (int) round($n / 1024)) . ' Ko';
}
/** 🔑 le code de vérification : 6 signes sans ambiguïté, en deux groupes (« 4F7-K2Q ») */
function colis_code(string $id, array $partDigests, string $globalSha): string
{
    $h = hash('sha256', $id . "\n" . implode("\n", $partDigests) . "\n" . $globalSha);
    $bits = ''; foreach (str_split(substr($h, 0, 8)) as $c) { $bits .= str_pad(base_convert($c, 16, 2), 4, '0', STR_PAD_LEFT); }
    $out = '';
    for ($i = 0; $i < 6; $i++) { $out .= COLIS_CODE_ALPHA[bindec(substr($bits, $i * 5, 5)) % strlen(COLIS_CODE_ALPHA)]; }
    return substr($out, 0, 3) . '-' . substr($out, 3);
}
function colis_part_digest(array $entries, array $thumbs): string
{
    $lines = [];
    foreach ($entries as $e) { $lines[] = $e['path'] . '|' . $e['size'] . '|' . $e['sha256']; }
    foreach ($thumbs as $e) { $lines[] = $e['path'] . '|' . $e['size'] . '|' . $e['sha256']; }
    return hash('sha256', implode("\n", $lines));
}
/** un JSON reçu : sans __proto__ / constructor / prototype, profondeur et nombre de clés bornés */
function colis_clean_json(mixed $v, int $depth = 0): mixed
{
    if ($depth > 24) { throw new ColisRefuse('Colis refusé : données trop imbriquées.'); }
    if (!is_array($v)) { return is_string($v) ? colis_txt($v, 2000000) : (is_int($v) || is_float($v) || is_bool($v) || $v === null ? $v : null); }
    $out = [];
    $n = 0;
    foreach ($v as $k => $x) {
        if (++$n > 200000) { throw new ColisRefuse('Colis refusé : beaucoup trop d’éléments.'); }
        if (is_string($k) && in_array($k, ['__proto__', 'constructor', 'prototype'], true)) { continue; }
        $out[$k] = colis_clean_json($x, $depth + 1);
    }
    return $out;
}

function colis_state_info(bool $kiosk): array
{
    $ini = static function (string $k): int { $v = trim((string) ini_get($k)); $n = (int) $v; $u = strtolower(substr($v, -1)); return match ($u) { 'g' => $n * 1073741824, 'm' => $n * 1048576, 'k' => $n * 1024, default => $n }; };
    $post = $ini('post_max_size');
    $chunk = $post > 0 ? max(262144, min(16 * 1048576, (int) ($post * 0.8))) : 4 * 1048576;
    return ['kiosk' => $kiosk, 'guest' => function_exists('lan_device') && (bool) lan_device(), 'zip' => class_exists('ZipArchive'), 'aes' => defined('ZipArchive::EM_AES_256'), 'chunk' => $chunk,
        'parts' => [0, 25 * 1048576, 100 * 1048576, 1073741824, 4 * 1073741824], 'min_part' => COLIS_MIN_PART];
}

/* ═════════════ ce qui ne part jamais ═════════════ */

/** les enquêtes confidentielles ou protégées (« Retrouver ses origines » et cie) : [id => true] */
function colis_sealed_investigations(PDO $pdo): array
{
    if (!function_exists('enqm_conf_map')) { @include_once __DIR__ . '/enquete_modeles.php'; }
    $out = [];
    try { foreach (function_exists('enqm_conf_map') ? enqm_conf_map($pdo) : [] as $id => $c) { if (!empty($c['conf']) || !empty($c['lock'])) { $out[(int) $id] = true; } } } catch (Throwable $_) {}
    if (function_exists('vis_item_blocked') && colis_has_table($pdo, 'investigations')) {
        foreach ($pdo->query('SELECT id FROM investigations')->fetchAll(PDO::FETCH_COLUMN) as $id) { if (vis_item_blocked($pdo, 'investigation', (int) $id)) { $out[(int) $id] = true; } }
    }
    return $out;
}

/** pourquoi une personne ne part pas d'office : 'private' (jamais), 'living' (seulement avec son accord), '' (part) */
function colis_person_state(PDO $pdo, int $pid): string
{
    static $c = [];
    if (isset($c[$pid])) { return $c[$pid]; }
    $s = $pdo->prepare('SELECT COALESCE(is_private,0) FROM persons WHERE id=?'); $s->execute([$pid]); $p = $s->fetchColumn();
    if ($p === false) { return $c[$pid] = 'private'; }
    if ((int) $p === 1 || (function_exists('vis_item_blocked') && vis_item_blocked($pdo, 'person', $pid))) { return $c[$pid] = 'private'; }
    return $c[$pid] = pn_person_blocked($pdo, $pid) ? 'living' : '';
}

/** une photo : ne part jamais si elle est masquée, confidentielle, rangée dans une enquête protégée, ou montre une fiche confidentielle
 *  ou un événement confidentiel. Une personne vivante dessus n'empêche pas la photo : seule son identification reste (si accord). */
function colis_media_why(PDO $pdo, int $mid, array $masked, array $sealed): string
{
    if (isset($masked[$mid])) { return 'image masquée'; }
    if (function_exists('vis_item_blocked') && (vis_item_blocked($pdo, 'media', $mid) || colis_media_only_conf($pdo, $mid))) { return 'confidentiel'; }
    if ($sealed && colis_has_table($pdo, 'investigation_media')) {
        $s = $pdo->prepare('SELECT investigation_id FROM investigation_media WHERE media_id=?'); $s->execute([$mid]);
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $iid) { if (isset($sealed[(int) $iid])) { return 'dossier confidentiel ou protégé'; } }
    }
    $s = $pdo->prepare("SELECT entity_type, entity_id FROM media_links WHERE media_id=? AND entity_type IN ('person','event') LIMIT 300"); $s->execute([$mid]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $l) {
        if ($l['entity_type'] === 'person' && colis_person_state($pdo, (int) $l['entity_id']) === 'private') { return 'fiche confidentielle'; }
        if ($l['entity_type'] === 'event') {
            $e = $pdo->prepare('SELECT person_id' . (pn_has_col($pdo, 'events', 'is_private') ? ', is_private' : ', 0 AS is_private') . ' FROM events WHERE id=?'); $e->execute([(int) $l['entity_id']]); $ev = $e->fetch(PDO::FETCH_ASSOC);
            if ($ev && ((int) $ev['is_private'] === 1 || ((int) $ev['person_id'] && colis_person_state($pdo, (int) $ev['person_id']) === 'private'))) { return 'événement confidentiel'; }
        }
    }
    if (colis_has_table($pdo, 'media_tags')) {
        $s = $pdo->prepare('SELECT person_id FROM media_tags WHERE media_id=? LIMIT 300'); $s->execute([$mid]);
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $pid) { if (colis_person_state($pdo, (int) $pid) === 'private') { return 'fiche confidentielle'; } }
    }
    return '';
}

/** une image jointe seulement à une source confidentielle, ou rangée seulement à un lieu confidentiel : elle part avec lui (comme vis_shadow) */
function colis_media_only_conf(PDO $pdo, int $mid): bool
{
    $s = $pdo->prepare('SELECT DISTINCT entity_type, entity_id FROM media_links WHERE media_id=? LIMIT 300'); $s->execute([$mid]); $links = $s->fetchAll(PDO::FETCH_ASSOC);
    if ($links) { foreach ($links as $l) { if ($l['entity_type'] !== 'source' || !vis_item_blocked($pdo, 'source', (int) $l['entity_id'])) { return false; } } return true; }
    if (!pn_has_col($pdo, 'media', 'place_id')) { return false; }
    $s = $pdo->prepare('SELECT place_id FROM media WHERE id=?'); $s->execute([$mid]);
    return vis_item_blocked($pdo, 'place', (int) $s->fetchColumn());
}

/** les personnes vues sur des médias (liens directs, par un événement, identifications) : [mid => [pid…]] */
function colis_media_persons(PDO $pdo, array $mids): array
{
    $out = [];
    foreach (array_chunk(array_values(array_unique(array_map('intval', $mids))), 500) as $ch) {
        $in = implode(',', $ch);
        foreach ($pdo->query("SELECT l.media_id, CASE WHEN l.entity_type='person' THEN l.entity_id ELSE (SELECT e.person_id FROM events e WHERE e.id=l.entity_id) END AS pid FROM media_links l WHERE l.media_id IN ($in) AND l.entity_type IN ('person','event')")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if ((int) $r['pid']) { $out[(int) $r['media_id']][(int) $r['pid']] = (int) $r['pid']; }
        }
        if (colis_has_table($pdo, 'media_tags')) {
            foreach ($pdo->query("SELECT media_id, person_id FROM media_tags WHERE media_id IN ($in) AND COALESCE(tag_type,'person')='person'")->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(int) $r['media_id']][(int) $r['person_id']] = (int) $r['person_id']; }
        }
    }
    return array_map('array_values', $out);
}

/** une personne, réduite au minimum : nom, sexe, naissance et décès (date, lieu) — jamais notes, adresse, téléphone, santé */
function colis_person_min(PDO $pdo, int $pid): ?array
{
    $s = $pdo->prepare('SELECT id, first_name, last_name, gender, living_status FROM persons WHERE id=?'); $s->execute([$pid]); $p = $s->fetch(PDO::FETCH_ASSOC);
    if (!$p) { return null; }
    $ev = static function (array $tags) use ($pdo, $pid): ?array {
        $in = "'" . implode("','", $tags) . "'";
        $s = $pdo->prepare("SELECT e.date_text, e.year, e.place_id, pl.name AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
            WHERE e.person_id=? AND t.gedcom_tag IN ($in)" . (pn_has_col($pdo, 'events', 'is_private') ? ' AND COALESCE(e.is_private,0)=0' : '') . ' ORDER BY e.id LIMIT 1');
        $s->execute([$pid]); $r = $s->fetch(PDO::FETCH_ASSOC);
        if ($r && function_exists('vis_item_blocked') && vis_item_blocked($pdo, 'place', (int) $r['place_id'])) { $r['place'] = ''; } // un lieu confidentiel
        return $r ? array_filter(['date' => colis_txt($r['date_text'], 60), 'year' => $r['year'] !== null ? (int) $r['year'] : null, 'place' => colis_txt($r['place'] ?? '', 200)], static fn($x) => $x !== '' && $x !== null) : null;
    };
    $living = colis_person_state($pdo, $pid) === 'living';
    return array_filter(['first' => colis_txt($p['first_name'], 120), 'last' => colis_txt($p['last_name'], 120), 'sex' => in_array($p['gender'], ['male', 'female', 'nonbinary'], true) ? $p['gender'] : '',
        'living' => $living, 'birth' => $ev(['BIRT', 'CHR', 'BAPM']), 'death' => $living ? null : $ev(['DEAT', 'BURI'])], static fn($x) => $x !== null && $x !== '');
}
function colis_person_label(array $p): string
{
    $y = static fn($e) => $e['year'] ?? (preg_match('/\b(\d{3,4})\b/', (string) ($e['date'] ?? ''), $m) ? (int) $m[1] : null);
    $b = isset($p['birth']) ? $y($p['birth']) : null; $d = isset($p['death']) ? $y($p['death']) : null;
    $name = trim(($p['first'] ?? '') . ' ' . mb_strtoupper($p['last'] ?? ''));
    return $name . ($b || $d ? ' (' . ($b ?? '?') . ($d ? '-' . $d : '') . ')' : '');
}

/* ═════════════ ce qui peut partir ═════════════ */

/** « album:3,recueil:2,text:5,basket:1,media:1-2-3,investigation:4 » → [[kind, id|ids]] */
function colis_parse_src(string $src): array
{
    $out = [];
    foreach (array_slice(explode(',', $src), 0, COLIS_MAX_GROUPS) as $part) {
        [$k, $v] = array_pad(explode(':', trim($part), 2), 2, '');
        if (!in_array($k, COLIS_SOURCES, true)) { continue; }
        if ($k === 'media') { $ids = array_slice(array_values(array_filter(array_map('intval', explode('-', $v)), static fn($x) => $x > 0)), 0, COLIS_MAX_FILES); if ($ids) { $out[] = ['media', $ids]; } continue; }
        $id = (int) $v; if ($id > 0) { $out[] = [$k, $id]; }
    }
    return $out;
}

function colis_col(PDO $pdo, string $sql, array $a = []): array { return arch_col($pdo, $sql, $a); }

/** un groupe : {key, kind, id, title, icon, sub, files:[mid], why (s'il ne part pas), data} */
function colis_group(PDO $pdo, string $kind, int|array $id, array $sealed, bool $withData, bool $notes): ?array
{
    $g = ['key' => $kind . ':' . (is_array($id) ? implode('-', $id) : $id), 'kind' => $kind, 'id' => is_array($id) ? 0 : $id, 'title' => '', 'icon' => '', 'sub' => '', 'files' => [], 'why' => ''];
    if ($kind === 'album') {
        if (!colis_has_table($pdo, 'photo_albums')) { return null; }
        $s = $pdo->prepare('SELECT * FROM photo_albums WHERE id=?'); $s->execute([$id]); $a = $s->fetch(PDO::FETCH_ASSOC); if (!$a) { return null; }
        $g['icon'] = '🖼'; $g['title'] = colis_txt($a['title'], 200) ?: i18n_t('Album');
        if ((int) ($a['is_private'] ?? 0) === 1 || (function_exists('vis_item_blocked') && vis_item_blocked($pdo, 'album', (int) $id))) { $g['why'] = 'album confidentiel'; return $g; }
        $s = $pdo->prepare('SELECT media_id, caption, page_break FROM photo_album_items WHERE album_id=? ORDER BY position, id'); $s->execute([$id]); $items = $s->fetchAll(PDO::FETCH_ASSOC);
        $g['files'] = array_map(static fn($r) => (int) $r['media_id'], $items);
        if ($withData) { $g['data'] = ['title' => $g['title'], 'description' => colis_txt($a['description'], 4000), 'date_text' => colis_txt($a['date_text'], 80), 'per_page' => (int) $a['per_page'], 'style' => colis_txt($a['style'], 20),
            'items' => array_map(static fn($r) => ['f' => 'm' . (int) $r['media_id'], 'caption' => colis_txt($r['caption'], 2000), 'page_break' => (int) $r['page_break']], $items)]; }
    } elseif ($kind === 'recueil') {
        if (!colis_has_table($pdo, 'recueils')) { return null; }
        $s = $pdo->prepare('SELECT * FROM recueils WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); if (!$r) { return null; }
        $g['icon'] = '📚'; $g['title'] = colis_txt($r['title'], 200) ?: i18n_t('Recueil');
        $pages = $pdo->prepare('SELECT id, position, label, transcription, notes FROM recueil_pages WHERE recueil_id=? ORDER BY position, id'); $pages->execute([$id]); $pages = $pages->fetchAll(PDO::FETCH_ASSOC);
        $vers = $pdo->prepare('SELECT id, name, date_text FROM recueil_versions WHERE recueil_id=? ORDER BY position, id'); $vers->execute([$id]); $vers = $vers->fetchAll(PDO::FETCH_ASSOC);
        $imgs = $pdo->prepare('SELECT version_id, page_id, media_id, role, position FROM recueil_images WHERE recueil_id=? ORDER BY position, id'); $imgs->execute([$id]); $imgs = $imgs->fetchAll(PDO::FETCH_ASSOC);
        $g['files'] = array_values(array_unique(array_map(static fn($x) => (int) $x['media_id'], $imgs)));
        $g['sub'] = i18n_t('{n} pages', ['n' => count($pages)]);
        if ($withData) {
            $pIdx = array_flip(array_map(static fn($p) => (int) $p['id'], $pages)); $vIdx = array_flip(array_map(static fn($v) => (int) $v['id'], $vers));
            $g['data'] = ['title' => $g['title'], 'icon' => colis_txt($r['icon'], 16), 'description' => colis_txt($r['description'], 4000), 'reference' => colis_txt($r['reference'], 300), 'place_text' => colis_txt($r['place_text'], 300),
                'date_text' => colis_txt($r['date_text'], 80), 'summary' => colis_txt($r['summary'], 20000),
                'versions' => array_map(static fn($v) => ['name' => colis_txt($v['name'], 200), 'date_text' => colis_txt($v['date_text'], 80)], $vers),
                'pages' => array_map(static fn($p) => ['label' => colis_txt($p['label'], 200), 'transcription' => colis_txt($p['transcription'], 200000), 'notes' => $notes ? colis_txt($p['notes'], 20000) : ''], $pages),
                'images' => array_values(array_filter(array_map(static fn($x) => ['f' => 'm' . (int) $x['media_id'], 'v' => $vIdx[(int) $x['version_id']] ?? 0, 'p' => $x['page_id'] !== null && isset($pIdx[(int) $x['page_id']]) ? $pIdx[(int) $x['page_id']] : null, 'role' => in_array($x['role'], ['page', 'detail'], true) ? $x['role'] : 'page'], $imgs)))];
        }
    } elseif ($kind === 'text') {
        if (!colis_has_table($pdo, 'text_documents')) { return null; }
        $s = $pdo->prepare("SELECT id, name, data_json FROM text_documents WHERE id=? AND kind='doc'"); $s->execute([$id]); $t = $s->fetch(PDO::FETCH_ASSOC); if (!$t) { return null; }
        $g['icon'] = '📝'; $g['title'] = colis_txt($t['name'], 200) ?: i18n_t('Texte');
        $g['sub'] = colis_size_text(strlen((string) $t['data_json']));
        if ($withData) { $d = json_decode((string) $t['data_json'], true); $g['data'] = ['name' => $g['title'], 'doc' => is_array($d) ? $d : []]; }
    } elseif ($kind === 'basket') {
        if (!colis_has_table($pdo, 'cx_baskets')) { return null; }
        try { $b = pn_basket($pdo, (int) $id); } catch (Throwable $_) { return null; }
        $g['icon'] = '🧺'; $g['title'] = colis_txt($b['name'], 200) ?: i18n_t('Panier');
        $rows = $pdo->prepare('SELECT * FROM cx_basket_items WHERE basket_id=? ORDER BY position, id'); $rows->execute([$id]); $rows = $rows->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $r) { if ($r['kind'] === 'media' && (int) $r['ref_id']) { $g['files'][] = (int) $r['ref_id']; } }
        $g['sub'] = i18n_t('{n} éléments', ['n' => count($rows)]);
        if ($withData) { // ♻ le fichier .lcnda-panier (lib/paniers.php) : les vivants et confidentiels n'y sont jamais, ni les notes
            if (!function_exists('cx_row_out')) { require_once __DIR__ . '/connexions.php'; }
            $all = array_map(static fn($r) => (int) $r['id'], $rows);
            $g['data'] = ['panier' => pn_share_build($pdo, ['basket_id' => (int) $id, 'include' => $all])['share']];
        }
    } elseif ($kind === 'investigation') {
        if (!colis_has_table($pdo, 'investigations')) { return null; }
        $s = $pdo->prepare('SELECT * FROM investigations WHERE id=?'); $s->execute([$id]); $inv = $s->fetch(PDO::FETCH_ASSOC); if (!$inv) { return null; }
        $g['icon'] = '🔎'; $g['title'] = colis_txt($inv['title'] ?? '', 200) ?: i18n_t('Enquête');
        if (isset($sealed[(int) $id])) { $g['why'] = 'dossier confidentiel ou protégé'; $g['title'] = i18n_t('Dossier confidentiel'); return $g; }
        $subj = (int) ($inv['person_id'] ?? 0); // la personne de l'enquête : jamais une confidentielle (l'enquête ne part pas), vivante seulement avec l'accord
        if ($subj && colis_person_state($pdo, $subj) === 'private') { $g['why'] = 'fiche confidentielle'; $g['title'] = i18n_t('Dossier confidentiel'); return $g; }
        $g['subject'] = $subj;
        $g['files'] = colis_has_table($pdo, 'investigation_media') ? colis_col($pdo, 'SELECT media_id FROM investigation_media WHERE investigation_id=? ORDER BY id', [$id]) : [];
        if ($withData) { $keep = []; foreach (['title', 'question', 'known_facts', 'documents', 'description', 'status', 'conclusion', 'hypothesis', 'summary'] as $c) { if (array_key_exists($c, $inv)) { $keep[$c] = colis_txt($inv[$c], 20000); } }
            if ($notes && array_key_exists('notes', $inv)) { $keep['notes'] = colis_txt($inv['notes'], 20000); }
            $g['data'] = ['investigation' => $keep, 'files' => array_map(static fn($m) => 'm' . $m, $g['files']), 'subject' => $subj ? 'p' . $subj : '']; }
    } elseif ($kind === 'person') { // 📮 une demande : les photos et documents d'une fiche (jamais une fiche confidentielle)
        $pm = colis_person_min($pdo, (int) $id); if (!$pm) { return null; }
        $g['icon'] = '👤'; $g['title'] = colis_person_label($pm);
        if (colis_person_state($pdo, (int) $id) === 'private') { $g['why'] = 'fiche confidentielle'; $g['title'] = i18n_t('Fiche confidentielle'); return $g; }
        $ev = colis_col($pdo, 'SELECT id FROM events WHERE person_id=?', [$id]);
        $g['files'] = array_values(array_unique(array_merge(colis_col($pdo, "SELECT media_id FROM media_links WHERE entity_type='person' AND entity_id=? ORDER BY position", [$id]),
            $ev ? colis_col($pdo, "SELECT media_id FROM media_links WHERE entity_type='event' AND entity_id IN (" . implode(',', $ev) . ') ORDER BY position') : [],
            colis_has_table($pdo, 'media_tags') ? colis_col($pdo, 'SELECT media_id FROM media_tags WHERE person_id=?', [$id]) : [])));
        $g['kind'] = 'media'; $g['key'] = 'person:' . $id; $g['of'] = (int) $id;
    } elseif ($kind === 'media') {
        $g['icon'] = '🖼'; $g['title'] = count($id) > 1 ? i18n_t('{n} documents', ['n' => count($id)]) : i18n_t('Document'); $g['files'] = $id;
    }
    return $g;
}

/** tout ce qui part, après les règles : {groups, media{mid→info}, persons{pid→…}, never[]} */
function colis_collect(PDO $pdo, array $srcs, array $o = []): array
{
    $sealed = colis_sealed_investigations($pdo);
    $masked = function_exists('vis_masked') ? vis_masked($pdo) : [];
    $groups = []; $never = []; $mids = [];
    foreach ($srcs as [$k, $id]) {
        $g = colis_group($pdo, $k, $id, $sealed, !empty($o['data']), !empty($o['notes']));
        if (!$g) { continue; }
        if ($g['why'] !== '') { $never[] = ['title' => $g['title'], 'icon' => $g['icon'], 'why' => $g['why']]; continue; }
        $groups[] = $g; foreach ($g['files'] as $m) { $mids[$m] = true; }
    }
    $media = []; $okMids = [];
    foreach (array_chunk(array_keys($mids), 500) as $ch) {
        foreach (arch_media_items($pdo, $ch, '-') as $it) { // '-' : on remplace la règle des archives par celle des colis
            $why = colis_media_why($pdo, (int) $it['id'], $masked, $sealed);
            $media[(int) $it['id']] = ['title' => $it['title'], 'kind' => $it['kind'], 'size' => $it['size'], 'missing' => $it['missing'], 'filename' => $it['filename'], 'date' => $it['date'], 'why' => $why];
            if ($why === '' && !$it['missing']) { $okMids[] = (int) $it['id']; }
            elseif ($why !== '') { $never[] = ['title' => $it['title'], 'icon' => '🔒', 'why' => $why]; }
        }
    }
    $mp = colis_media_persons($pdo, $okMids);
    $persons = [];
    foreach ($mp as $mid => $pids) { foreach ($pids as $pid) { if (!isset($persons[$pid])) { $st = colis_person_state($pdo, $pid); if ($st === 'private') { continue; } $pm = colis_person_min($pdo, $pid); if (!$pm) { continue; } $persons[$pid] = $pm + ['id' => $pid, 'on' => []]; } $persons[$pid]['on'][] = $mid; } }
    foreach ($groups as $gg) { $sp = (int) ($gg['subject'] ?? 0); if ($sp && ($gg['why'] ?? '') === '' && !isset($persons[$sp]) && colis_person_state($pdo, $sp) !== 'private' && ($pm = colis_person_min($pdo, $sp))) { $persons[$sp] = $pm + ['id' => $sp, 'on' => [], 'subject' => true]; } elseif ($sp && isset($persons[$sp])) { $persons[$sp]['subject'] = true; } }
    if (count($persons) > COLIS_MAX_PERSONS) { $persons = array_slice($persons, 0, COLIS_MAX_PERSONS, true); }
    foreach ($groups as &$g) { $g['files'] = array_values(array_filter($g['files'], static fn($m) => isset($media[$m]) && $media[$m]['why'] === '' && !$media[$m]['missing'])); $g['size'] = array_sum(array_map(static fn($m) => $media[$m]['size'], $g['files'])); }
    unset($g);
    return ['groups' => $groups, 'media' => $media, 'persons' => $persons, 'never' => $never, 'media_persons' => $mp];
}

/** 📒 le carnet : les envois à quelqu'un (nom sans casse ni accents) */
function colis_peer_key(string $s): string { return function_exists('search_fold') ? search_fold($s) : mb_strtolower(trim($s)); }

function colis_sent_to(PDO $pdo, string $to): array
{
    if ($to === '' || !colis_has_table($pdo, 'colis_log')) { return []; }
    $s = $pdo->prepare("SELECT at, items_json FROM colis_log WHERE dir='sent' AND peer_key=? AND state<>'undone' ORDER BY at DESC, id DESC LIMIT 200"); $s->execute([colis_peer_key($to)]);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $j = json_decode((string) $r['items_json'], true); $out[] = ['at' => (string) $r['at'], 'media' => is_array($j['media'] ?? null) ? $j['media'] : [], 'groups' => is_array($j['groups'] ?? null) ? $j['groups'] : []]; }
    return $out;
}

function colis_items(PDO $pdo, string $src, string $to): array
{
    $c = colis_collect($pdo, colis_parse_src($src));
    $to = colis_txt($to, 120);
    $sent = colis_sent_to($pdo, $to);
    $already = []; $lastAt = '';
    foreach ($sent as $x) { $lastAt = $lastAt ?: $x['at']; foreach ($x['media'] as $mid => $fn) { $already[(int) $mid] = ['at' => $x['at'], 'filename' => (string) $fn]; } }
    $mine = [];
    foreach ($c['groups'] as $g) { foreach ($g['files'] as $m) { $mine[$m] = true; } }
    $dup = []; $new = [];
    foreach (array_keys($mine) as $m) {
        if (isset($already[$m]) && $already[$m]['filename'] === $c['media'][$m]['filename']) { $dup[] = $m; } else { $new[] = $m; }
    }
    $firstDup = $dup ? min(array_map(static fn($m) => $already[$m]['at'], $dup)) : '';
    $persons = array_values(array_map(static fn($p) => ['id' => $p['id'], 'name' => colis_person_label($p), 'living' => !empty($p['living']), 'photos' => count(array_unique($p['on']))], $c['persons']));
    return ['groups' => array_map(static fn($g) => array_diff_key($g, ['data' => 1]), $c['groups']),
        'media' => array_map(static fn($m) => array_diff_key($m, ['filename' => 1]), $c['media']), 'persons' => $persons, 'never' => array_slice($c['never'], 0, 200),
        'sent' => $dup ? ['to' => $to, 'at' => $firstDup, 'n' => count($dup), 'media' => $dup] : null,
        'suite' => $lastAt !== '' ? ['to' => $to, 'at' => $lastAt, 'n' => count($new), 'media' => $new] : null,
        'total' => array_sum(array_map(static fn($m) => $c['media'][$m]['size'], array_keys($mine)))];
}

/* ═════════════ fabriquer ═════════════ */

function colis_job_dir(string $token): string
{
    if (!colis_tok_ok($token)) { throw new ColisRefuse('Colis inconnu.'); }
    $d = colis_dir('colis') . '/' . $token;
    if (!is_dir($d)) { throw new ColisRefuse('Ce colis n’existe plus : recommence.'); }
    return $d;
}
function colis_job(string $token): array
{
    $j = json_decode((string) @file_get_contents(colis_job_dir($token) . '/job.json'), true);
    if (!is_array($j)) { throw new ColisRefuse('Ce colis n’existe plus : recommence.'); }
    return $j;
}
function colis_job_save(string $token, array $j): void { file_put_contents(colis_job_dir($token) . '/job.json', json_encode($j, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX); }
function colis_rrmdir(string $d): void
{
    if (!is_dir($d) || is_link($d)) { return; }
    foreach (scandir($d) ?: [] as $f) { if ($f === '.' || $f === '..') { continue; } $p = $d . '/' . $f; if (is_dir($p) && !is_link($p)) { colis_rrmdir($p); } else { @unlink($p); } }
    @rmdir($d);
}
function colis_cleanup(string $sub, int $age): void
{
    foreach (glob(colis_dir($sub) . '/*') ?: [] as $d) { if (@filemtime($d) < time() - $age) { is_dir($d) ? colis_rrmdir($d) : @unlink($d); } }
}

function colis_build(PDO $pdo, array $d): array
{
    if (!class_exists('ZipArchive')) { throw new ColisRefuse('Le format ZIP n’est pas disponible sur cet ordinateur.'); }
    colis_cleanup('colis', 2 * 86400);
    $o = is_array($d['opts'] ?? null) ? $d['opts'] : [];
    $opt = static fn(string $k, bool $def) => array_key_exists($k, $o) ? (bool) $o[$k] : $def;
    $opts = ['gps' => $opt('gps', true), 'notes' => $opt('notes', false), 'sender' => $opt('sender', true), 'reduce' => $opt('reduce', false), 'credits' => $opt('credits', true),
        'nodiffuse' => $opt('nodiffuse', false), 'readme' => $opt('readme', true), 'persons' => $opt('persons', true)];
    $lang = in_array((string) ($o['lang'] ?? ''), I18N_LANGS, true) ? (string) $o['lang'] : (function_exists('i18n_lang') ? i18n_lang() : 'fr');
    $part = safe_int($d['part'] ?? 0);
    if ($part !== 0) { $part = max(COLIS_MIN_PART, min(COLIS_MAX_PART, $part)); }
    $pw = (string) ($d['password'] ?? '');
    if ($pw !== '' && !defined('ZipArchive::EM_AES_256')) { throw new ColisRefuse('Le mot de passe n’est pas disponible sur cet ordinateur.'); }
    $srcs = colis_parse_src(is_array($d['src'] ?? null) ? implode(',', array_map('strval', $d['src'])) : (string) ($d['src'] ?? ''));
    $extras = []; $extraMedia = [];
    foreach (array_slice(is_array($d['extras'] ?? null) ? $d['extras'] : [], 0, COLIS_MAX_GROUPS) as $x) {
        if (!is_array($x)) { continue; }
        $type = preg_replace('/[^a-z0-9_-]/', '', strtolower((string) ($x['type'] ?? ''))) ?: '';
        if ($type === '' || in_array($type, COLIS_EXTRA_NEVER, true)) { continue; } // 🔒 jamais : coffre, mots de passe, comptes, réglages à clés
        $ref = safe_int($x['ref'] ?? 0);
        if ($ref && isset(COLIS_EXTRA_VIS[$type])) { // un tableau, un classeur… marqué confidentiel : ne part jamais
            if (!function_exists('vis_item_blocked') && is_file(__DIR__ . '/visibilite.php')) { require_once __DIR__ . '/visibilite.php'; }
            if (function_exists('vis_item_blocked') && vis_item_blocked($pdo, COLIS_EXTRA_VIS[$type], $ref)) { continue; }
        }
        $json = json_encode(colis_clean_json($x['data'] ?? null), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false || strlen($json) > COLIS_MAX_EXTRA) { throw new ColisRefuse(i18n_t('« {t} » est trop lourd pour un colis (5 Mo de données au plus).', ['t' => colis_txt($x['title'] ?? $type, 80)])); }
        $ms = array_slice(array_values(array_filter(array_map('intval', is_array($x['media'] ?? null) ? $x['media'] : []), static fn($v) => $v > 0)), 0, 5000);
        $extras[] = ['type' => $type, 'title' => colis_txt($x['title'] ?? '', 200) ?: $type, 'icon' => colis_txt($x['icon'] ?? '', 8), 'data' => json_decode($json, true), 'media' => $ms];
        foreach ($ms as $m) { $extraMedia[$m] = $m; }
    }
    $extraKey = '';
    if ($extraMedia) { $srcs[] = ['media', array_values($extraMedia)]; $extraKey = 'media:' . implode('-', array_values($extraMedia)); }
    if (!$srcs && !$extras) { throw new ColisRefuse('Le colis est vide.'); }
    $c = colis_collect($pdo, $srcs, ['data' => true, 'notes' => $opts['notes']]);
    $exclude = array_flip(array_map('intval', is_array($d['exclude'] ?? null) ? $d['exclude'] : []));
    $skipGroups = array_flip(array_map('strval', is_array($d['skip_groups'] ?? null) ? $d['skip_groups'] : []));
    $consent = array_flip(array_map('intval', is_array($d['consent'] ?? null) ? $d['consent'] : []));
    $personsOff = array_flip(array_map('intval', is_array($d['persons_off'] ?? null) ? $d['persons_off'] : []));
    $from = $opts['sender'] ? colis_txt($d['from'] ?? '', 120) : '';
    $to = colis_txt($d['to'] ?? '', 120);
    $id = bin2hex(random_bytes(16));
    // le nom d'une personne vivante (sans son accord) ou confidentielle, écrit à la main dans un titre, une légende, un texte : « [nom retiré] »
    require_once __DIR__ . '/noms_caches.php'; require_once __DIR__ . '/vivants.php';
    $mute = vivants_hidden($pdo, $pdo->query('SELECT id, living_status, COALESCE(is_private,0) AS is_private FROM persons')->fetchAll(PDO::FETCH_ASSOC));
    foreach ($c['persons'] as $pid => $p) { if (!empty($p['living'])) { $mute[(int) $pid] = 'living'; } }
    $noms = noms_caches($pdo, array_filter($mute, static fn($why, $pid) => $why === 'private' || !isset($consent[$pid]), ARRAY_FILTER_USE_BOTH)); $named = 0;
    $red = static function (mixed $v) use (&$red, $noms, &$named): mixed {
        if (is_array($v)) { return array_map($red, $v); }
        return is_string($v) && $noms && $v !== '' ? noms_retirer($v, $noms, '[nom retiré]', $named) : $v;
    };
    // les groupes gardés (les extras deviennent leurs propres groupes ; leurs médias passent par les mêmes règles)
    $groups = []; $files = [];
    foreach ($c['groups'] as $g) {
        if (isset($skipGroups[$g['key']]) || ($extraKey !== '' && $g['key'] === $extraKey)) { continue; }
        $g['files'] = array_values(array_filter($g['files'], static fn($m) => !isset($exclude[$m])));
        if ($g['kind'] === 'media' && !$g['files']) { continue; }
        foreach ($g['files'] as $m) { $files[$m] = true; }
        if (($g['of'] ?? 0) && ($c['persons'][$g['of']]['living'] ?? colis_person_state($pdo, $g['of']) === 'living') && !isset($consent[$g['of']])) { $g['title'] = i18n_t('Personne vivante'); } // sa fiche : seulement avec son accord
        $g['title'] = $red($g['title']); if (isset($g['data'])) { $g['data'] = $red($g['data']); }
        $groups[] = $g;
    }
    foreach ($extras as $i => $x) {
        $ok = array_values(array_filter($x['media'], static fn($m) => isset($c['media'][$m]) && $c['media'][$m]['why'] === '' && !$c['media'][$m]['missing'] && !isset($exclude[$m])));
        foreach ($ok as $m) { $files[$m] = true; }
        $own = in_array($x['type'], COLIS_EXTRA_CONSENT, true); // ces outils demandent eux-mêmes l'accord des vivants
        $groups[] = ['key' => 'x:' . ($i + 1), 'kind' => 'extra', 'type' => $x['type'], 'id' => 0, 'title' => $own ? $x['title'] : $red($x['title']), 'icon' => $x['icon'] ?: '📦', 'sub' => '', 'files' => $ok, 'data' => $own ? $x['data'] : $red($x['data'])];
    }
    if (!$groups) { throw new ColisRefuse('Le colis est vide.'); }
    if (count($files) > COLIS_MAX_FILES) { throw new ColisRefuse('Trop de fichiers pour un seul colis (20 000 au plus).'); }
    // les personnes : décédées (si « personnes » coché et pas retirée), vivantes seulement avec l'accord
    $persons = []; $living = 0; $tags = [];
    foreach ($c['persons'] as $pid => $p) {
        if (isset($personsOff[$pid])) { continue; }
        if (!empty($p['living'])) { if (!isset($consent[$pid])) { continue; } $living++; }
        elseif (!$opts['persons']) { continue; }
        $on = array_values(array_filter(array_unique($p['on']), static fn($m) => isset($files[$m])));
        if (!$on && empty($p['subject'])) { if (!empty($p['living'])) { $living--; } continue; }
        $persons['p' . $pid] = array_diff_key($p, ['id' => 1, 'on' => 1, 'subject' => 1]) + ['on' => array_map(static fn($m) => 'm' . $m, $on)];
    }
    if ($persons && colis_has_table($pdo, 'media_tags')) {
        foreach (array_chunk(array_keys($files), 500) as $ch) {
            foreach ($pdo->query('SELECT media_id, person_id, x, y, w, h, confidence FROM media_tags WHERE media_id IN (' . implode(',', $ch) . ')')->fetchAll(PDO::FETCH_ASSOC) as $t) {
                if (!isset($persons['p' . (int) $t['person_id']])) { continue; }
                $tags[] = ['f' => 'm' . (int) $t['media_id'], 'p' => 'p' . (int) $t['person_id'], 'x' => (float) $t['x'], 'y' => (float) $t['y'], 'w' => (float) $t['w'], 'h' => (float) $t['h'], 'c' => colis_txt($t['confidence'], 20)];
            }
        }
    }
    // les fichiers : leur fiche (titre, date, crédit, licence) ; les notes seulement si cochées
    $credits = [];
    if ($opts['credits'] && colis_has_table($pdo, 'colis_media_meta')) {
        foreach (array_chunk(array_keys($files), 500) as $ch) { foreach ($pdo->query('SELECT media_id, credit, licence FROM colis_media_meta WHERE media_id IN (' . implode(',', $ch) . ')')->fetchAll(PDO::FETCH_ASSOC) as $r) { $credits[(int) $r['media_id']] = $r; } }
    }
    $fileMeta = [];
    foreach (array_keys($files) as $m) {
        $s = $pdo->prepare('SELECT id, title, description, media_type, filename, thumbnail, date_text, document_title, document_reference, transcription FROM media WHERE id=?'); $s->execute([$m]); $r = $s->fetch(PDO::FETCH_ASSOC);
        if (!$r) { continue; }
        $fn = basename((string) $r['filename']); $ext = strtolower(pathinfo($fn, PATHINFO_EXTENSION));
        if (!preg_match('/^[a-z0-9]{1,5}$/', $ext)) { $ext = ''; }
        $meta = ['title' => colis_txt($r['title'] ?: $r['document_title'], 300), 'kind' => $c['media'][$m]['kind'], 'ext' => $ext, 'date' => colis_txt($r['date_text'], 80),
            'description' => colis_txt($r['description'], 8000), 'transcription' => colis_txt($r['transcription'], 100000), 'doc_title' => colis_txt($r['document_title'], 300), 'doc_ref' => colis_txt($r['document_reference'], 300)];
        if ($opts['credits']) { $meta['credit'] = colis_txt($credits[$m]['credit'] ?? '', 300) ?: $from; $meta['licence'] = colis_txt($credits[$m]['licence'] ?? '', 120); }
        if ($opts['notes'] && colis_has_table($pdo, 'notes')) { $n = $pdo->prepare("SELECT body FROM notes WHERE entity_type='media' AND entity_id=? ORDER BY id LIMIT 50"); $n->execute([$m]); $meta['notes'] = colis_txt(implode("\n\n", $n->fetchAll(PDO::FETCH_COLUMN)), 50000); }
        $fileMeta['m' . $m] = ['src' => MEDIA_DIR . '/' . $fn, 'thumb_src' => basename((string) $r['thumbnail']), 'filename' => $fn] + array_map($red, $meta);
    }
    $dir = colis_dir('colis') . '/' . bin2hex(random_bytes(16));
    @mkdir($dir, 0700, true);
    $token = basename($dir);
    $job = ['id' => $id, 'made' => date('Y-m-d'), 'at' => date('c'), 'from' => $from, 'to' => $to, 'message' => colis_txt($d['message'] ?? '', 2000), 'lang' => $lang, 'part' => $part,
        'opts' => $opts, 'encrypted' => $pw !== '', 'living' => $living, 'phase' => 'prep', 'cursor' => 0, 'order' => array_keys($fileMeta), 'files' => $fileMeta,
        'groups' => array_map(static fn($g) => ['key' => $g['key'], 'kind' => $g['kind'], 'type' => $g['type'] ?? '', 'title' => $g['title'], 'icon' => $g['icon'], 'sub' => $g['sub'], 'files' => array_map(static fn($m) => 'm' . $m, $g['files']), 'data' => $g['data'] ?? null], $groups),
        'persons' => $persons, 'tags' => $tags, 'names' => $named, 'parts' => [], 'written' => 0, 'base' => colis_txt($d['name'] ?? '', 60)];
    colis_job_save($token, $job);
    return ['token' => $token, 'files' => count($fileMeta), 'bytes' => array_sum(array_map(static fn($m) => $c['media'][(int) substr($m, 1)]['size'] ?? 0, array_keys($fileMeta))), 'living' => $living, 'persons' => count($persons)];
}

/** une photo préparée : sans GPS (réenregistrée, sens appliqué), réduite si demandé — la vidéo et les autres fichiers restent tels quels */
function colis_prepare_file(string $dir, string $fid, array $f, array $opts): array
{
    $src = $f['src'];
    if (!is_file($src) || is_link($src)) { throw new ColisRefuse(i18n_t('Fichier introuvable : {f}', ['f' => $f['title'] ?: $f['filename']])); }
    $path = $src; $ext = $f['ext'];
    if ($f['kind'] === 'image' && in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true) && ($opts['gps'] || $opts['reduce']) && extension_loaded('gd')) {
        if (!function_exists('tw_image')) { require_once __DIR__ . '/telephone_wifi.php'; }
        try {
            $img = tw_image($src, (int) filesize($src), ['max_mb' => 200, 'original' => $opts['reduce'] ? 'non' : 'oui', 'gps' => 'retire']);
            $path = $dir . '/w-' . $fid . '.' . $img['ext']; file_put_contents($path, $img['bytes']); $ext = $img['ext'];
        } catch (Throwable $_) { $path = $src; } // illisible par GD : le fichier part tel quel
    }
    return ['path' => $path, 'ext' => $ext === 'jpeg' ? 'jpg' : $ext, 'size' => (int) filesize($path)];
}

/** une vignette ≤ 200 px (JPEG) : celle de l'app si elle existe, sinon faite ici (images seulement) */
function colis_thumb(string $dir, string $fid, array $f, string $path): ?array
{
    if (!extension_loaded('gd')) { return null; }
    $cands = [];
    if ($f['kind'] === 'image') { $cands[] = $path; }
    if ($f['thumb_src'] !== '' && preg_match('/^[A-Za-z0-9._-]{1,200}$/', $f['thumb_src'])) { $cands[] = MEDIA_DIR . '/' . $f['thumb_src']; }
    foreach ($cands as $p) {
        if (!is_file($p) || is_link($p) || filesize($p) > 80 * 1048576) { continue; }
        $info = @getimagesize($p);
        if (!is_array($info) || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP, IMAGETYPE_GIF], true) || $info[0] * $info[1] > 60000000) { continue; }
        $load = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp', IMAGETYPE_GIF => 'imagecreatefromgif'][$info[2]];
        if (!function_exists($load)) { continue; }
        $im = @$load($p); if (!$im instanceof GdImage) { continue; }
        $w = imagesx($im); $h = imagesy($im); $r = min(1, COLIS_THUMB_PX / max($w, $h));
        $nw = max(1, (int) round($w * $r)); $nh = max(1, (int) round($h * $r));
        $out = imagecreatetruecolor($nw, $nh); imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
        imagecopyresampled($out, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
        $tp = $dir . '/t-' . $fid . '.jpg';
        if (!imagejpeg($out, $tp, 72)) { continue; }
        return ['path' => $tp, 'size' => (int) filesize($tp), 'sha256' => hash_file('sha256', $tp)];
    }
    return null;
}

/** la taille d'un morceau d'un fichier plus gros qu'une part : la part moins une marge pour le manifeste et le LISEZ-MOI */
function colis_chunk_size(int $part): int { return $part > 0 ? $part - max(524288, (int) ($part * 0.1)) : 0; }

/** un pas du travail : on rend la main au bout d'environ 2 s (la page montre l'avancement) */
function colis_step(PDO $pdo, array $d): array
{
    $token = (string) ($d['token'] ?? ''); $j = colis_job($token); $dir = colis_job_dir($token);
    $pw = (string) ($d['password'] ?? '');
    if ($j['encrypted'] && $pw === '') { throw new ColisRefuse('Redonne le mot de passe du colis.'); }
    $t0 = microtime(true);
    if ($j['phase'] === 'prep') {
        $total = count($j['order']);
        while ($j['cursor'] < $total && microtime(true) - $t0 < 2.0) {
            $fid = $j['order'][$j['cursor']]; $f = $j['files'][$fid];
            $p = colis_prepare_file($dir, $fid, $f, $j['opts']);
            $f['path'] = $p['path']; $f['ext'] = $p['ext']; $f['size'] = $p['size'];
            // empreinte du fichier entier, et de chaque morceau s'il est plus gros qu'une part
            $chunk = colis_chunk_size($j['part']);
            $whole = hash_init('sha256'); $chunks = [];
            $fh = fopen($p['path'], 'rb'); $ci = null; $inChunk = 0;
            while (!feof($fh)) {
                $buf = fread($fh, 1048576); if ($buf === '' || $buf === false) { break; }
                hash_update($whole, $buf);
                if ($chunk > 0 && $p['size'] > $chunk) {
                    $off = 0; $len = strlen($buf);
                    while ($off < $len) {
                        if ($ci === null) { $ci = hash_init('sha256'); $inChunk = 0; }
                        $take = min($len - $off, $chunk - $inChunk);
                        hash_update($ci, substr($buf, $off, $take)); $off += $take; $inChunk += $take;
                        if ($inChunk >= $chunk) { $chunks[] = ['size' => $inChunk, 'sha256' => hash_final($ci)]; $ci = null; }
                    }
                }
            }
            fclose($fh);
            if ($ci !== null) { $chunks[] = ['size' => $inChunk, 'sha256' => hash_final($ci)]; }
            $f['sha256'] = hash_final($whole); $f['chunks'] = $chunks;
            $th = colis_thumb($dir, $fid, $f, $p['path']); $f['thumb'] = $th;
            $j['files'][$fid] = $f; $j['cursor']++;
        }
        if ($j['cursor'] >= $total) { $j = colis_plan($j); $j['phase'] = 'write'; $j['cursor'] = 0; }
        colis_job_save($token, $j);
        return ['phase' => $j['phase'] === 'write' ? 'prep' : 'prep', 'done' => $j['cursor'] >= $total ? $total : $j['cursor'], 'total' => $total, 'parts' => count($j['parts'] ?? [])];
    }
    if ($j['phase'] === 'write') {
        $n = $j['written'] + 1;
        colis_write_part($j, $dir, $n, $pw);
        $j['written'] = $n;
        if ($n >= count($j['parts'])) { $j['phase'] = 'done'; colis_log_sent($pdo, $j); }
        colis_job_save($token, $j);
        return ['phase' => $j['phase'] === 'done' ? 'done' : 'write', 'done' => $n, 'total' => count($j['parts']), 'parts' => colis_parts_out($j, $dir), 'code' => $j['code'], 'living' => $j['living'], 'names' => $j['names'] ?? 0];
    }
    return ['phase' => 'done', 'done' => count($j['parts']), 'total' => count($j['parts']), 'parts' => colis_parts_out($j, $dir), 'code' => $j['code'], 'living' => $j['living'], 'names' => $j['names'] ?? 0];
}

function colis_parts_out(array $j, string $dir): array
{
    $base = colis_file_base($j); $N = count($j['parts']); $out = [];
    for ($n = 1; $n <= $N; $n++) { $p = $dir . '/part-' . $n . '.zip'; $out[] = ['n' => $n, 'name' => $base . ($N > 1 ? "-$n-sur-$N" : '') . '.lcnda-colis', 'size' => is_file($p) ? (int) filesize($p) : (int) $j['parts'][$n - 1]['bytes'], 'ready' => is_file($p)]; }
    return $out;
}
function colis_file_base(array $j): string
{
    $s = $j['base'] !== '' ? $j['base'] : ($j['to'] !== '' ? $j['to'] : ($j['groups'][0]['title'] ?? 'colis'));
    $s = strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '-', (string) iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s)), '-'));
    return 'colis-' . (substr($s, 0, 40) ?: 'lcnda');
}

/** ✂️ le découpage : un fichier n'est jamais coupé s'il tient dans une part ; plus gros, il part en morceaux */
function colis_plan(array $j): array
{
    $limit = $j['part'] > 0 ? $j['part'] : PHP_INT_MAX;
    $global = colis_global($j);
    $overhead = strlen($global) * 1 + 400000; // colis-global.json + colis.json + LISEZ-MOI
    if ($j['part'] > 0 && ($overhead > $limit / 2 || $overhead > $limit - colis_chunk_size($j['part']))) { throw new ColisRefuse('Trop de choses pour des parts si petites : choisis des parts plus grandes.'); }
    $budget = $limit === PHP_INT_MAX ? PHP_INT_MAX : $limit - $overhead;
    $parts = []; $cur = ['items' => [], 'bytes' => 0];
    $push = static function () use (&$parts, &$cur) { if ($cur['items']) { $parts[] = $cur; } $cur = ['items' => [], 'bytes' => 0]; };
    foreach ($j['order'] as $fid) {
        $f = $j['files'][$fid];
        $tb = $f['thumb']['size'] ?? 0;
        if ($f['chunks']) { // plus gros qu'une part : un morceau par part, dans des parts à lui
            $push();
            foreach ($f['chunks'] as $k => $ch) { $cur['items'][] = ['fid' => $fid, 'k' => $k + 1, 'thumb' => $k === 0]; $cur['bytes'] += $ch['size'] + ($k === 0 ? $tb : 0); $push(); }
            continue;
        }
        if ($cur['items'] && $cur['bytes'] + $f['size'] + $tb > $budget) { $push(); }
        $cur['items'][] = ['fid' => $fid, 'k' => 0, 'thumb' => true]; $cur['bytes'] += $f['size'] + $tb;
    }
    $push();
    if (!$parts) { $parts[] = ['items' => [], 'bytes' => 0]; }
    $N = count($parts); $digests = [];
    foreach ($parts as $i => &$p) {
        [$entries, $thumbs] = colis_part_entries($j, $p);
        $p['entries'] = $entries; $p['thumbs'] = $thumbs; $digests[] = colis_part_digest($entries, $thumbs);
    }
    unset($p);
    $j['parts'] = $parts; $j['parts_digest'] = $digests;
    $j['global_sha'] = hash('sha256', $global);
    $j['code'] = colis_code($j['id'], $digests, $j['global_sha']);
    file_put_contents(colis_dir('colis') . '/' . '.g-' . $j['id'], $global); // relu à l'écriture (mêmes octets dans chaque part)
    return $j;
}
function colis_part_entries(array $j, array $p): array
{
    $entries = []; $thumbs = [];
    foreach ($p['items'] as $it) {
        $f = $j['files'][$it['fid']];
        $path = 'f/' . $it['fid'] . ($f['ext'] !== '' ? '.' . $f['ext'] : '') . ($it['k'] ? '.p' . $it['k'] : '');
        if ($it['k']) { $ch = $f['chunks'][$it['k'] - 1]; $entries[] = ['path' => $path, 'f' => $it['fid'], 'k' => $it['k'], 'size' => $ch['size'], 'sha256' => $ch['sha256']]; }
        else { $entries[] = ['path' => $path, 'f' => $it['fid'], 'k' => 0, 'size' => $f['size'], 'sha256' => $f['sha256']]; }
        if ($it['thumb'] && !empty($f['thumb'])) { $thumbs[] = ['path' => 'v/' . $it['fid'] . '.jpg', 'f' => $it['fid'], 'size' => $f['thumb']['size'], 'sha256' => $f['thumb']['sha256']]; }
    }
    return [$entries, $thumbs];
}

/** colis-global.json : les mêmes octets dans chaque part (son empreinte entre dans le code de vérification) */
function colis_global(array $j): string
{
    $files = [];
    foreach ($j['order'] as $fid) {
        $f = $j['files'][$fid];
        $files[$fid] = array_filter(['title' => $f['title'], 'kind' => $f['kind'], 'ext' => $f['ext'], 'size' => $f['size'], 'sha256' => $f['sha256'], 'chunks' => count($f['chunks']), 'date' => $f['date'],
            'description' => $f['description'], 'transcription' => $f['transcription'], 'doc_title' => $f['doc_title'], 'doc_ref' => $f['doc_ref'], 'credit' => $f['credit'] ?? '', 'licence' => $f['licence'] ?? '',
            'notes' => $f['notes'] ?? '', 'thumb' => !empty($f['thumb'])], static fn($v) => $v !== '' && $v !== null && $v !== false);
    }
    $g = ['format' => 'lcnda-colis-global', 'version' => COLIS_VERSION, 'id' => $j['id'], 'made' => $j['made'], 'from' => $j['from'], 'to' => $j['to'], 'message' => $j['message'], 'lang' => $j['lang'],
        'living' => $j['living'], 'nodiffuse' => $j['opts']['nodiffuse'], 'notes' => $j['opts']['notes'], 'groups' => array_map(static fn($g) => array_filter($g, static fn($v) => $v !== null && $v !== ''), $j['groups']),
        'files' => (object) $files, 'persons' => (object) $j['persons'], 'tags' => $j['tags']];
    $s = json_encode($g, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
    if ($s === false || strlen($s) > COLIS_MAX_GLOBAL) { throw new ColisRefuse('Colis trop riche en textes : fais-en plusieurs.'); }
    return $s;
}

function colis_write_part(array $j, string $dir, int $n, string $pw): void
{
    $N = count($j['parts']); $p = $j['parts'][$n - 1];
    $global = (string) @file_get_contents(colis_dir('colis') . '/.g-' . $j['id']);
    if ($global === '' || hash('sha256', $global) !== $j['global_sha']) { throw new ColisRefuse('Colis interrompu : recommence.'); }
    $manifest = ['format' => 'lcnda-colis', 'version' => COLIS_VERSION, 'id' => $j['id'], 'part' => $n, 'parts' => $N, 'encrypted' => $j['encrypted'],
        'entries' => $p['entries'], 'thumbs' => $p['thumbs'], 'parts_digest' => $j['parts_digest'], 'global_sha' => $j['global_sha']];
    $path = $dir . '/part-' . $n . '.zip'; @unlink($path);
    $z = new ZipArchive();
    if ($z->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) { throw new RuntimeException('Impossible de créer la part du colis.'); }
    $enc = static function (string $name) use ($z, $pw): void { $z->setCompressionName($name, ZipArchive::CM_STORE); if ($pw !== '' && !$z->setEncryptionName($name, ZipArchive::EM_AES_256, $pw)) { throw new RuntimeException('Chiffrement impossible.'); } };
    if ($j['opts']['readme']) { $z->addFromString('LISEZ-MOI.html', colis_readme($j, $n)); $z->setCompressionName('LISEZ-MOI.html', ZipArchive::CM_DEFLATE); }
    $z->addFromString('colis.json', (string) json_encode($manifest, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); $enc('colis.json');
    $z->addFromString('colis-global.json', $global); $enc('colis-global.json');
    foreach ($p['entries'] as $e) {
        $f = $j['files'][$e['f']];
        $start = $e['k'] ? array_sum(array_map(static fn($c) => $c['size'], array_slice($f['chunks'], 0, $e['k'] - 1))) : 0;
        if (!$z->addFile($f['path'], $e['path'], $start, $e['size'])) { throw new RuntimeException('Impossible d’ajouter un fichier au colis.'); }
        $enc($e['path']);
    }
    foreach ($p['thumbs'] as $t) { $z->addFile($j['files'][$t['f']]['thumb']['path'], $t['path']); $enc($t['path']); }
    if (!$z->close()) { throw new RuntimeException('Impossible d’écrire la part du colis (place sur le disque ?).'); }
}

/** 📄 LISEZ-MOI.html : lisible sans l'app, sans script ni ressource extérieure, tout échappé */
function colis_readme(array $j, int $n): string
{
    $L = $j['lang']; $t = static fn(string $s, array $v = []) => htmlspecialchars(colis_tr($s, $v, $L), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $e = static fn(string $s) => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $N = count($j['parts']);
    $h = '<!doctype html><html lang="' . $e($L) . '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>' . $t('📦 Colis LCNDA') . '</title>'
        . '<style>body{font:16px/1.5 system-ui,sans-serif;max-width:46em;margin:2em auto;padding:0 16px;color:#111;background:#fff}h1{font-size:1.6em}section{border:2px solid #111;padding:8px 14px;margin:12px 0;box-shadow:4px 4px 0 #2f6fed}small{color:#555}li{margin:2px 0}code{font-size:1.1em;font-weight:700}</style></head><body>';
    $h .= '<h1>' . $t('📦 Colis LCNDA') . '</h1><p>' . $t('Part {n} sur {N}', ['n' => $n, 'N' => $N]) . ($j['from'] !== '' ? ' · ' . $t('envoyé par {who}', ['who' => $j['from']]) : '') . ' · ' . $e($j['made']) . '</p>';
    if ($j['encrypted']) {
        $h .= '<section><p>' . $t('Ce colis est protégé par un mot de passe : son contenu ne se lit qu’avec lui, dans l’app LCNDA.') . '</p></section>';
    } else {
        if ($j['message'] !== '') { $h .= '<section><p>✉️ « ' . $e($j['message']) . ' »</p></section>'; }
        $h .= '<section><h2>' . $t('Ce qu’il y a dans le colis') . '</h2><ul>';
        $inPart = [];
        foreach ($j['parts'] as $i => $p) { foreach ($p['items'] as $it) { $inPart[$it['fid']][$i + 1] = true; } }
        foreach ($j['groups'] as $g) {
            $sz = array_sum(array_map(static fn($f) => $j['files'][$f]['size'] ?? 0, $g['files']));
            $ps = []; foreach ($g['files'] as $f) { foreach (array_keys($inPart[$f] ?? []) as $k) { $ps[$k] = $k; } } ksort($ps);
            $h .= '<li>' . $e(($g['icon'] ?: '📦') . ' ' . $g['title']) . ' <small>— ' . $t('{n} fichiers', ['n' => count($g['files'])]) . ($sz ? ', ' . $e(colis_size_text($sz)) : '') . ($ps && $N > 1 ? ' · ' . $t('parts {p}', ['p' => implode(', ', $ps)]) : '') . '</small></li>';
        }
        $h .= '</ul>';
        if ($j['persons']) { $h .= '<p>' . $t('👤 {n} personnes des photos (nom, dates, lieux).', ['n' => count($j['persons'])]) . '</p>'; }
        if ($j['living']) { $h .= '<p>' . $t('⚠️ Contient {n} personne(s) vivante(s), envoyée(s) avec leur accord.', ['n' => $j['living']]) . '</p>'; }
        if ($j['opts']['nodiffuse']) { $h .= '<p>' . $t('🚫 Merci de ne pas diffuser ces photos.') . '</p>'; }
        $h .= '</section>';
    }
    $h .= '<section><h2>' . $t('Comment l’ouvrir') . '</h2><p>' . $t('Ouvre l’app LCNDA, puis glisse ce fichier dans sa fenêtre, ou Réglages → 📤 Partager → 📦 Colis → « ⤒ Ouvrir un colis ». N’importe quelle part peut être ouverte en premier ; l’app dit s’il en manque.') . '</p>'
        . '<p>' . $t('🔑 Code de vérification : {c}. Compare-le avec celui de l’envoyeur, par téléphone par exemple : s’il est le même, le colis vient bien de lui et n’a pas été modifié.', ['c' => $j['code']]) . '</p></section>';
    $h .= '<section><p>' . $t('LCNDA est une application de généalogie libre et gratuite (licence AGPL-3.0). Elle n’envoie rien par Internet : ce colis a été donné de la main à la main.') . '</p></section></body></html>';
    return $h;
}

function colis_download(string $token, int $n): never
{
    $j = colis_job($token); $dir = colis_job_dir($token);
    $N = count($j['parts']);
    if ($n < 1 || $n > $N) { json_response(['error' => 'Part inconnue.'], 404); }
    $p = $dir . '/part-' . $n . '.zip';
    if (!is_file($p)) { json_response(['error' => 'Cette part n’est pas encore prête.'], 409); }
    $name = colis_parts_out($j, $dir)[$n - 1]['name'];
    while (ob_get_level() > 0) { ob_end_clean(); }
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="' . $name . '"');
    header('Content-Length: ' . filesize($p));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store, private');
    $fh = fopen($p, 'rb');
    while (!feof($fh)) { echo fread($fh, 1048576); flush(); }
    fclose($fh);
    exit;
}

function colis_forget(string $token): array
{
    if (colis_tok_ok($token)) { $d = colis_dir('colis') . '/' . $token; $j = json_decode((string) @file_get_contents($d . '/job.json'), true); colis_rrmdir($d); if (is_array($j) && preg_match('/^[a-f0-9]{32}$/', (string) ($j['id'] ?? ''))) { @unlink(colis_dir('colis') . '/.g-' . $j['id']); } }
    return ['forgotten' => true];
}

/* ═════════════ 📒 le carnet ═════════════ */

function colis_schema(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS colis_log (id INTEGER PRIMARY KEY AUTOINCREMENT, dir TEXT NOT NULL CHECK(dir IN ('sent','recv')), colis_id TEXT NOT NULL, peer TEXT NOT NULL DEFAULT '',
        peer_key TEXT NOT NULL DEFAULT '', at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, code TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '', items_json TEXT NOT NULL DEFAULT '{}',
        undo_json TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'ok')");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_colis_log_peer ON colis_log(peer_key, dir)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS colis_media_meta (media_id INTEGER PRIMARY KEY, colis_id TEXT NOT NULL DEFAULT '', from_name TEXT NOT NULL DEFAULT '', received_at TEXT NOT NULL DEFAULT '',
        credit TEXT NOT NULL DEFAULT '', licence TEXT NOT NULL DEFAULT '', nodiffuse INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS colis_imported (id INTEGER PRIMARY KEY AUTOINCREMENT, colis_id TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL, label TEXT NOT NULL DEFAULT '')");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_colis_imported ON colis_imported(colis_id)');
}

function colis_log_sent(PDO $pdo, array $j): void
{
    colis_schema($pdo);
    $media = []; foreach ($j['files'] as $fid => $f) { $media[(int) substr($fid, 1)] = $f['filename']; }
    $sum = implode(' · ', array_map(static fn($g) => ($g['icon'] ?: '📦') . ' ' . $g['title'], array_slice($j['groups'], 0, 6)));
    $pdo->prepare("INSERT INTO colis_log(dir, colis_id, peer, peer_key, at, code, summary, items_json) VALUES('sent',?,?,?,?,?,?,?)")
        ->execute([$j['id'], $j['to'], colis_peer_key($j['to']), date('Y-m-d H:i:s'), $j['code'], mb_substr($sum, 0, 1000),
            json_encode(['media' => (object) $media, 'groups' => array_map(static fn($g) => ['key' => $g['key'], 'title' => $g['title'], 'icon' => $g['icon'], 'n' => count($g['files'])], $j['groups']), 'parts' => count($j['parts']), 'living' => $j['living'], 'persons' => count($j['persons']), 'bytes' => array_sum(array_map(static fn($f) => (int) ($f['size'] ?? 0), $j['files']))], JSON_UNESCAPED_UNICODE)]);
}

function colis_carnet(PDO $pdo): array
{
    if (!colis_has_table($pdo, 'colis_log')) { return ['entries' => [], 'stats' => ['sent' => 0, 'recv' => 0, 'photos_sent' => 0, 'photos_recv' => 0, 'peers' => []], 'who_has' => (object) []]; }
    $rows = $pdo->query('SELECT id, dir, colis_id, peer, at, code, summary, items_json, state FROM colis_log ORDER BY at DESC, id DESC LIMIT 500')->fetchAll(PDO::FETCH_ASSOC);
    $entries = []; $stats = ['sent' => 0, 'recv' => 0, 'photos_sent' => 0, 'photos_recv' => 0, 'peers' => []]; $who = [];
    foreach ($rows as $r) {
        $j = json_decode((string) $r['items_json'], true) ?: [];
        $nm = is_array($j['media'] ?? null) ? count($j['media']) : (int) ($j['files'] ?? 0);
        $entries[] = ['id' => (int) $r['id'], 'dir' => $r['dir'], 'colis_id' => $r['colis_id'], 'peer' => $r['peer'], 'at' => $r['at'], 'code' => $r['code'], 'summary' => $r['summary'], 'files' => $nm,
            'groups' => array_slice(is_array($j['groups'] ?? null) ? $j['groups'] : [], 0, 30), 'living' => (int) ($j['living'] ?? 0), 'state' => $r['state'], 'bytes' => (int) ($j['bytes'] ?? 0)];
        if ($r['state'] === 'undone') { continue; }
        $stats[$r['dir']]++; $stats[$r['dir'] === 'sent' ? 'photos_sent' : 'photos_recv'] += $nm;
        $pk = $r['peer'] !== '' ? $r['peer'] : '—';
        $stats['peers'][$pk] ??= ['peer' => $pk, 'sent' => 0, 'recv' => 0, 'files' => 0];
        $stats['peers'][$pk][$r['dir']]++; $stats['peers'][$pk]['files'] += $nm;
        if ($r['dir'] === 'sent') { foreach (array_keys(is_array($j['media'] ?? null) ? $j['media'] : []) as $mid) { $who[(int) $mid][$pk] = substr((string) $r['at'], 0, 10); } }
    }
    $stats['peers'] = array_values($stats['peers']);
    // 🧭 qui a quoi : les titres des médias envoyés (500 au plus)
    $titles = [];
    $ids = array_slice(array_keys($who), 0, 500);
    if ($ids) { foreach ($pdo->query('SELECT id, COALESCE(NULLIF(title,\'\'), filename) AS t FROM media WHERE id IN (' . implode(',', $ids) . ')')->fetchAll(PDO::FETCH_ASSOC) as $m) { $titles[(int) $m['id']] = colis_txt($m['t'], 120); } }
    $whoOut = [];
    foreach ($ids as $mid) { if (isset($titles[$mid])) { $whoOut[] = ['media_id' => $mid, 'title' => $titles[$mid], 'peers' => $who[$mid]]; } }
    return ['entries' => $entries, 'stats' => $stats, 'who_has' => $whoOut];
}

function colis_from(PDO $pdo, string $cid): array
{
    if (!preg_match('/^[a-f0-9]{32}$/', $cid) || !colis_has_table($pdo, 'colis_imported')) { return ['items' => []]; }
    $s = $pdo->prepare('SELECT entity_type, entity_id, label FROM colis_imported WHERE colis_id=? ORDER BY id LIMIT 5000'); $s->execute([$cid]);
    return ['items' => array_map(static fn($r) => ['type' => $r['entity_type'], 'id' => (int) $r['entity_id'], 'label' => $r['label']], $s->fetchAll(PDO::FETCH_ASSOC))];
}

/** ↩️ répondre : les médias ajoutés ou retouchés depuis la réception, liés aux mêmes personnes, ou du même jour ; et les identifications ajoutées */
function colis_reply(PDO $pdo, string $cid): array
{
    if (!preg_match('/^[a-f0-9]{32}$/', $cid) || !colis_has_table($pdo, 'colis_log')) { return ['to' => '', 'media' => []]; }
    $s = $pdo->prepare("SELECT peer, at FROM colis_log WHERE dir='recv' AND colis_id=? ORDER BY id DESC LIMIT 1"); $s->execute([$cid]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return ['to' => '', 'media' => []]; }
    $got = array_values(array_filter(colis_from($pdo, $cid)['items'], static fn($x) => $x['type'] === 'media'));
    $mids = array_map(static fn($x) => $x['id'], $got);
    $out = [];
    if ($mids) {
        $in = implode(',', $mids);
        $pids = array_map('intval', $pdo->query("SELECT DISTINCT entity_id FROM media_links WHERE entity_type='person' AND media_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN));
        if (colis_has_table($pdo, 'media_tags')) {
            $q = $pdo->prepare("SELECT DISTINCT media_id FROM media_tags WHERE media_id IN ($in) AND created_at > ?"); $q->execute([$r['at']]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $m) { $out[(int) $m] = 'identification'; }
            $pids = array_values(array_unique(array_merge($pids, array_map('intval', $pdo->query("SELECT DISTINCT person_id FROM media_tags WHERE media_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN)))));
        }
        if ($pids) { $q = $pdo->prepare("SELECT DISTINCT l.media_id FROM media_links l JOIN media m ON m.id=l.media_id WHERE l.entity_type='person' AND l.entity_id IN (" . implode(',', $pids) . ") AND m.created_at > ? AND l.media_id NOT IN ($in) LIMIT 500"); $q->execute([$r['at']]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $m) { $out[(int) $m] ??= 'même personne'; } }
        $dates = array_values(array_filter(array_map('strval', $pdo->query("SELECT DISTINCT date_text FROM media WHERE id IN ($in) AND date_text<>''")->fetchAll(PDO::FETCH_COLUMN))));
        if ($dates) { $q = $pdo->prepare('SELECT id FROM media WHERE date_text IN (' . implode(',', array_fill(0, count($dates), '?')) . ") AND created_at > ? AND id NOT IN ($in) LIMIT 500"); $q->execute([...$dates, $r['at']]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $m) { $out[(int) $m] ??= 'même jour'; } }
    }
    return ['to' => (string) $r['peer'], 'at' => (string) $r['at'], 'media' => array_map(static fn($m, $why) => ['id' => $m, 'why' => $why], array_keys($out), array_values($out))];
}

/* ═════════════ recevoir ═════════════ */

function colis_recv_begin(array $d): array
{
    colis_cleanup('colis-recus', 30 * 86400);
    $size = safe_int($d['size'] ?? 0);
    if ($size <= 0 || $size > 64 * 1073741824) { throw new ColisRefuse('Fichier vide ou beaucoup trop gros.'); }
    $up = bin2hex(random_bytes(16));
    file_put_contents(colis_dir('colis-recus') . '/up-' . $up . '.json', json_encode(['size' => $size, 'at' => date('c')]));
    touch(colis_dir('colis-recus') . '/up-' . $up . '.part');
    return ['up' => $up];
}
function colis_up_paths(string $up): array
{
    if (!colis_tok_ok($up)) { throw new ColisRefuse('Envoi inconnu.'); }
    $b = colis_dir('colis-recus') . '/up-' . $up;
    if (!is_file($b . '.json')) { throw new ColisRefuse('Envoi inconnu ou trop ancien : recommence.'); }
    return [$b . '.part', json_decode((string) file_get_contents($b . '.json'), true) ?: []];
}
/** un morceau du fichier, dans le corps brut de la requête, ajouté au bout (l'offset doit être juste) */
function colis_recv_chunk(string $up, int $off): array
{
    [$path, $meta] = colis_up_paths($up);
    clearstatcache(true, $path);
    $have = (int) filesize($path);
    if ($off !== $have) { throw new ColisRefuse('Morceau hors d’ordre : recommence l’envoi.'); }
    $in = fopen('php://input', 'rb'); $out = fopen($path, 'ab');
    $n = stream_copy_to_stream($in, $out, max(0, (int) $meta['size'] - $have) + 1);
    fclose($in); fclose($out);
    clearstatcache(true, $path);
    if ((int) filesize($path) > (int) $meta['size']) { @unlink($path); throw new ColisRefuse('Le fichier reçu est plus gros qu’annoncé.'); }
    return ['size' => (int) filesize($path), 'got' => (int) $n];
}

/** ouvrir une part : liste des noms (rien hors de la liste blanche), pas de bombe, manifeste propre ; le mot de passe n'est jamais gardé */
function colis_zip_open(string $path, string $pw): array
{
    $z = new ZipArchive();
    $rc = $z->open($path, ZipArchive::RDONLY | ZipArchive::CHECKCONS);
    if ($rc !== true) { throw new ColisRefuse('damaged'); }
    $n = $z->numFiles;
    if ($n < 2 || $n > 2 * COLIS_MAX_FILES + 10) { throw new ColisRefuse('Ce fichier n’est pas un colis LCNDA.'); }
    $total = 0; $encrypted = false;
    for ($i = 0; $i < $n; $i++) {
        $st = $z->statIndex($i);
        $name = (string) ($st['name'] ?? '');
        if (!preg_match(COLIS_ENTRY_RX, $name) || str_contains($name, '..')) { throw new ColisRefuse('Colis refusé : il contient un nom de fichier interdit.'); }
        $total += (int) $st['size'];
        if (!empty($st['encryption_method'])) { $encrypted = true; }
    }
    if ($total > filesize($path) * 1.05 + 8 * 1048576) { throw new ColisRefuse('Colis refusé : il se décompresse en beaucoup trop gros (bombe).'); }
    if ($encrypted) { if ($pw === '') { $z->close(); return ['needs_password' => true]; } $z->setPassword($pw); }
    $read = static function (string $name, int $max) use ($z): ?string {
        $st = $z->statName($name); if (!$st) { return null; }
        if ((int) $st['size'] > $max) { throw new ColisRefuse('Colis refusé : manifeste trop gros.'); }
        $s = $z->getFromName($name); return $s === false ? null : $s;
    };
    // un manifeste présent mais illisible ou dont l'empreinte (CRC) ne colle plus : la part a été abîmée en route
    $hurt = static function (string $name, ?string $raw) use ($z): bool { $st = $z->statName($name); return $st && ($raw === null || sprintf('%u', crc32($raw)) !== sprintf('%u', (int) $st['crc'] & 0xFFFFFFFF) || !is_array(json_decode($raw, true, 64))); };
    $mraw = $read('colis.json', 32 * 1048576);
    if (!$encrypted && ($hurt('colis.json', $mraw) || $hurt('colis-global.json', $read('colis-global.json', COLIS_MAX_GLOBAL)))) { $z->close(); throw new ColisRefuse('damaged'); }
    if ($mraw === null) { throw new ColisRefuse($encrypted ? 'Mot de passe incorrect.' : 'Ce fichier n’est pas un colis LCNDA.'); }
    $m = json_decode($mraw, true, 32);
    if (!is_array($m) && $encrypted) { throw new ColisRefuse('Mot de passe incorrect.'); }
    $graw = $read('colis-global.json', COLIS_MAX_GLOBAL);
    $g = $graw !== null ? json_decode($graw, true, 64) : null;
    if (!is_array($m) || ($m['format'] ?? '') !== 'lcnda-colis' || !is_array($g) || ($g['format'] ?? '') !== 'lcnda-colis-global') { throw new ColisRefuse('Ce fichier n’est pas un colis LCNDA.'); }
    if ((int) ($m['version'] ?? 0) > COLIS_VERSION) { throw new ColisRefuse('Ce colis vient d’une version plus récente de l’app : mets-la à jour.'); }
    $m = colis_clean_json($m); $g = colis_clean_json($g);
    if (!preg_match('/^[a-f0-9]{32}$/', (string) ($m['id'] ?? '')) || ($g['id'] ?? '') !== $m['id']) { throw new ColisRefuse('Ce fichier n’est pas un colis LCNDA.'); }
    $N = (int) ($m['parts'] ?? 0); $k = (int) ($m['part'] ?? 0);
    if ($N < 1 || $N > 100000 || $k < 1 || $k > $N || !is_array($m['parts_digest'] ?? null) || count($m['parts_digest']) !== $N || !is_array($m['entries'] ?? null) || !is_array($m['thumbs'] ?? null)) { throw new ColisRefuse('Ce fichier n’est pas un colis LCNDA.'); }
    // chaque entrée du manifeste : un objet, un chemin de la liste blanche, une seule fois, et pas plus que les fichiers du zip
    // (sinon un manifeste qui répète 100 000 fois le même gros fichier ferait hacher des centaines de gigaoctets)
    $paths = [];
    foreach (array_merge($m['entries'], $m['thumbs']) as $e) {
        $p = is_array($e) && is_string($e['path'] ?? null) ? $e['path'] : '';
        if (!preg_match(COLIS_ENTRY_RX, $p) || isset($paths[$p])) { throw new ColisRefuse('Ce fichier n’est pas un colis LCNDA.'); }
        $paths[$p] = true;
    }
    if (count($paths) > $n) { throw new ColisRefuse('Ce fichier n’est pas un colis LCNDA.'); }
    if (count(is_array($g['files'] ?? null) ? $g['files'] : []) > COLIS_MAX_FILES || count(is_array($g['persons'] ?? null) ? $g['persons'] : []) > COLIS_MAX_PERSONS || count(is_array($g['groups'] ?? null) ? $g['groups'] : []) > COLIS_MAX_GROUPS + 10 || count(is_array($g['tags'] ?? null) ? $g['tags'] : []) > 200000) { throw new ColisRefuse('Colis refusé : beaucoup trop d’éléments.'); }
    return ['zip' => $z, 'manifest' => $m, 'global' => $g, 'global_sha' => hash('sha256', $graw), 'encrypted' => $encrypted];
}

/** 🛡 vérifier une part : chaque fichier (sha256, lu en flux), l'empreinte de la part, puis le code */
function colis_verify(array $o): array
{
    $z = $o['zip']; $m = $o['manifest']; $bad = [];
    foreach (array_merge($m['entries'], $m['thumbs']) as $e) {
        $p = (string) ($e['path'] ?? '');
        if (!preg_match(COLIS_ENTRY_RX, $p)) { $bad[] = $p; continue; }
        $fp = $z->getStream($p);
        if (!$fp) { $bad[] = $p; continue; }
        $h = hash_init('sha256'); $len = 0;
        while (!feof($fp)) { $b = fread($fp, 1048576); if ($b === false) { break; } $len += strlen($b); hash_update($h, $b); }
        fclose($fp);
        if ($len !== (int) ($e['size'] ?? -1) || !hash_equals((string) ($e['sha256'] ?? ''), hash_final($h))) { $bad[] = $p; }
    }
    $digest = colis_part_digest($m['entries'], $m['thumbs']);
    $k = (int) $m['part'];
    if (!hash_equals((string) ($m['parts_digest'][$k - 1] ?? ''), $digest) || !hash_equals((string) ($m['global_sha'] ?? ''), $o['global_sha'])) { $bad[] = 'colis.json'; }
    return ['ok' => !$bad, 'bad' => array_slice($bad, 0, 20), 'code' => colis_code($m['id'], array_map('strval', $m['parts_digest']), $o['global_sha'])];
}

function colis_rx_dir(string $cid, bool $create = false): string
{
    if (!preg_match('/^[a-f0-9]{32}$/', $cid)) { throw new ColisRefuse('Colis inconnu.'); }
    $d = colis_dir('colis-recus') . '/' . $cid;
    if ($create && !is_dir($d)) { @mkdir($d, 0700, true); } // seulement pour ranger une part reçue (une lecture ne crée rien)
    return $d;
}

function colis_recv_open(array $d): array
{
    [$path, $meta] = colis_up_paths((string) ($d['up'] ?? ''));
    clearstatcache(true, $path);
    if ((int) filesize($path) !== (int) $meta['size']) { throw new ColisRefuse('Le fichier n’est pas arrivé en entier : recommence.'); }
    $pw = (string) ($d['password'] ?? '');
    try { $o = colis_zip_open($path, $pw); }
    catch (ColisRefuse $e) {
        if ($e->getMessage() === 'damaged') { @unlink($path); return ['damaged' => true, 'part' => 0, 'why' => i18n_t('Cette part est abîmée ou incomplète : redemande-la à l’envoyeur.')]; }
        if ($e->getMessage() !== 'Mot de passe incorrect.') { @unlink($path); @unlink(substr($path, 0, -5) . '.json'); }
        throw $e;
    }
    if (!empty($o['needs_password'])) { return ['needs_password' => true]; }
    $v = colis_verify($o); $o['zip']->close();
    $m = $o['manifest'];
    if (!$v['ok']) { @unlink($path); @unlink(substr($path, 0, -5) . '.json'); return ['damaged' => true, 'colis_id' => $m['id'], 'part' => (int) $m['part'], 'parts' => (int) $m['parts'], 'bad' => $v['bad'],
        'why' => i18n_t('La part {n} sur {N} est abîmée : redemande seulement celle-là.', ['n' => (int) $m['part'], 'N' => (int) $m['parts']])]; }
    $dir = colis_rx_dir($m['id'], true);
    rename($path, $dir . '/part-' . (int) $m['part'] . '.zip'); @unlink(substr($path, 0, -5) . '.json');
    return ['colis_id' => $m['id'], 'part' => (int) $m['part'], 'parts' => (int) $m['parts'], 'ok' => true, 'code' => $v['code'], 'encrypted' => $o['encrypted']];
}

/** les parts reçues d'un colis : [n => chemin] et le global (lu dans la première présente) */
function colis_rx_parts(string $cid, string $pw): array
{
    $dir = colis_rx_dir($cid); $parts = [];
    foreach (glob($dir . '/part-*.zip') ?: [] as $p) { if (preg_match('/part-(\d+)\.zip$/', $p, $mm)) { $parts[(int) $mm[1]] = $p; } }
    ksort($parts);
    if (!$parts) { throw new ColisRefuse('Aucune part de ce colis n’a été reçue.'); }
    $o = colis_zip_open(reset($parts), $pw);
    if (!empty($o['needs_password'])) { throw new ColisRefuse('Ce colis demande son mot de passe.'); }
    $o['zip']->close();
    $where = []; // chemin dans le zip → numéro de part
    foreach ($parts as $n => $p) {
        $z = colis_zip_open($p, $pw); $z['zip']->close();
        foreach ($z['manifest']['entries'] as $e) { $where[(string) $e['path']] = ['n' => $n, 'f' => (string) $e['f'], 'k' => (int) $e['k'], 'size' => (int) $e['size'], 'sha256' => (string) $e['sha256']]; }
        foreach ($z['manifest']['thumbs'] as $e) { $where[(string) $e['path']] = ['n' => $n, 'f' => (string) $e['f'], 'thumb' => true, 'sha256' => (string) ($e['sha256'] ?? '')]; }
    }
    return ['parts' => $parts, 'N' => (int) $o['manifest']['parts'], 'global' => $o['global'], 'encrypted' => $o['encrypted'], 'manifest' => $o['manifest'], 'where' => $where, 'code' => colis_code($o['manifest']['id'], array_map('strval', $o['manifest']['parts_digest']), (string) $o['manifest']['global_sha'])];
}
/** un fichier du colis : toutes ses parts sont là ? → [[part, chemin dans le zip]…] dans l'ordre, ou null */
function colis_rx_file_parts(array $rx, string $fid, array $f): ?array
{
    $ext = preg_match('/^[a-z0-9]{1,5}$/', (string) ($f['ext'] ?? '')) ? '.' . $f['ext'] : '';
    $ch = (int) ($f['chunks'] ?? 0);
    if ($ch <= 0) { $p = 'f/' . $fid . $ext; return isset($rx['where'][$p]) ? [[$rx['where'][$p]['n'], $p]] : null; }
    $out = [];
    for ($k = 1; $k <= $ch; $k++) { $p = 'f/' . $fid . $ext . '.p' . $k; if (!isset($rx['where'][$p])) { return null; } $out[] = [$rx['where'][$p]['n'], $p]; }
    return $out;
}

function colis_recv_preview(PDO $pdo, array $d): array
{
    $cid = (string) ($d['colis_id'] ?? ''); $pw = (string) ($d['password'] ?? '');
    $rx = colis_rx_parts($cid, $pw); $g = $rx['global'];
    $files = is_array($g['files'] ?? null) ? $g['files'] : [];
    $avail = []; foreach ($files as $fid => $f) { if (preg_match('/^m\d{1,10}$/', (string) $fid) && is_array($f)) { $avail[$fid] = colis_rx_file_parts($rx, (string) $fid, $f) !== null; } }
    // ⧉ doublons : même taille, même empreinte qu'un média déjà là (lib/lots.php)
    $items = []; foreach ($files as $fid => $f) { if (is_array($f) && preg_match('/^[a-f0-9]{64}$/', (string) ($f['sha256'] ?? ''))) { $items[] = ['size' => (int) ($f['size'] ?? 0), 'sha256' => (string) $f['sha256']]; } }
    $dups = (array) lot_dup_check($pdo, ['items' => $items])['dups'];
    $dupOf = []; foreach ($files as $fid => $f) { $h = (string) ($f['sha256'] ?? ''); if (isset($dups[$h])) { $dupOf[$fid] = (int) $dups[$h]; } }
    // 👤 « c'est sans doute ta fiche … ? » (lib/comptes_famille.php fc_similar : même nom, même premier prénom, années proches)
    if (!function_exists('fc_similar')) { require_once __DIR__ . '/comptes_famille.php'; }
    $match = [];
    foreach (is_array($g['persons'] ?? null) ? $g['persons'] : [] as $pk => $p) {
        if (!is_array($p)) { continue; }
        $y = $p['birth']['year'] ?? null; $y = is_int($y) ? $y : (preg_match('/\b(\d{4})\b/', (string) ($p['birth']['date'] ?? ''), $mm) ? (int) $mm[1] : null);
        $c = [];
        try { $c = fc_similar($pdo, (string) ($p['first'] ?? ''), (string) ($p['last'] ?? ''), $y); } catch (Throwable $_) {}
        $c = array_values(array_filter($c, static fn($x) => colis_person_state($pdo, (int) $x['id']) !== 'private'));
        foreach ($c as &$x) { $s = $pdo->prepare("SELECT pl.name FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM') ORDER BY e.id LIMIT 1"); $s->execute([(int) $x['id']]); $x['place'] = colis_txt((string) $s->fetchColumn(), 120); }
        unset($x);
        $match[$pk] = array_slice($c, 0, 3);
    }
    $done = colis_has_table($pdo, 'colis_log') ? (function () use ($pdo, $cid) { $s = $pdo->prepare("SELECT at FROM colis_log WHERE dir='recv' AND colis_id=? AND state='ok' ORDER BY id DESC LIMIT 1"); $s->execute([$cid]); return (string) $s->fetchColumn(); })() : '';
    // 🖼 les vignettes des fichiers présents (≤ 200 px, 400 au plus), pour la liste « Ce que tu veux garder »
    $thumbs = []; $byPart = [];
    foreach ($rx['where'] as $path => $w) { if (!empty($w['thumb'])) { $byPart[$w['n']][] = [$path, $w['f']]; } }
    foreach ($byPart as $n => $list) {
        $z = new ZipArchive(); if ($z->open($rx['parts'][$n], ZipArchive::RDONLY) !== true) { continue; }
        if ($pw !== '') { $z->setPassword($pw); }
        foreach ($list as [$path, $fid]) { if (count($thumbs) >= 400) { break; } $st = $z->statName($path); if (!$st || $st['size'] > 300000) { continue; } $b = $z->getFromName($path); if ($b !== false && str_starts_with($b, "\xFF\xD8\xFF")) { $thumbs[$fid] = 'data:image/jpeg;base64,' . base64_encode($b); } }
        $z->close();
    }
    return ['colis_id' => $cid, 'parts' => $rx['N'], 'present' => array_keys($rx['parts']), 'missing' => array_values(array_diff(range(1, $rx['N']), array_keys($rx['parts']))),
        'available' => (object) $avail, 'dups' => (object) $dupOf, 'matches' => (object) $match, 'code' => $rx['code'], 'already' => $done, 'global' => $g, 'thumbs' => (object) $thumbs, 'encrypted' => $rx['encrypted']];
}

/* ═════════════ ranger dans la base ═════════════ */

/** les premiers octets disent-ils bien ce que dit l'extension ? (même liste blanche que les Traitements par lot) */
function colis_magic_ok(string $path, string $ext): bool
{
    if (!isset(LOT_TYPES[$ext]) || LOT_TYPES[$ext][0] === 'archive') { return false; }
    $head = (string) @file_get_contents($path, false, null, 0, 64);
    return match ($ext) {
        'jpg', 'jpeg' => str_starts_with($head, "\xFF\xD8\xFF"), 'png' => str_starts_with($head, "\x89PNG\r\n\x1a\n"), 'gif' => str_starts_with($head, 'GIF8'),
        'webp' => str_starts_with($head, 'RIFF') && substr($head, 8, 4) === 'WEBP', 'avif' => substr($head, 4, 4) === 'ftyp', 'pdf' => str_starts_with($head, '%PDF-'),
        'docx', 'odt', 'xlsx', 'ods' => str_starts_with($head, "PK\x03\x04"), 'rtf' => str_starts_with(ltrim($head), '{\\rtf'),
        'md', 'txt', 'csv' => !str_contains($head, "\0"), 'html' => false, // un HTML reçu ne se range pas (jamais affiché comme une page)
        'mp3' => str_starts_with($head, 'ID3') || (strlen($head) > 1 && ord($head[0]) === 0xFF), 'wav' => str_starts_with($head, 'RIFF'), 'ogg' => str_starts_with($head, 'OggS'),
        'flac' => str_starts_with($head, 'fLaC'), 'm4a', 'mp4', 'mov' => in_array(substr($head, 4, 4), ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'], true),
        'aiff' => str_starts_with($head, 'FORM'), 'tif', 'tiff' => str_starts_with($head, "II*\0") || str_starts_with($head, "MM\0*"), 'webm' => str_starts_with($head, "\x1A\x45\xDF\xA3"),
        default => false,
    };
}

/** un fichier du colis recollé dans les médias (empreinte vérifiée), sous un nom tiré au hasard → nom du fichier */
function colis_extract(array $rx, array $pieces, string $ext, string $sha, string $pw): string
{
    $name = bin2hex(random_bytes(16)) . '.' . $ext; $dest = MEDIA_DIR . '/' . $name;
    $out = fopen($dest, 'wb'); $h = hash_init('sha256');
    try {
        foreach ($pieces as [$n, $p]) {
            $z = new ZipArchive(); if ($z->open($rx['parts'][$n], ZipArchive::RDONLY) !== true) { throw new ColisRefuse(i18n_t('La part {n} est abîmée : redemande seulement celle-là.', ['n' => $n])); }
            if ($pw !== '') { $z->setPassword($pw); }
            $fp = $z->getStream($p); if (!$fp) { $z->close(); throw new ColisRefuse(i18n_t('La part {n} est abîmée : redemande seulement celle-là.', ['n' => $n])); }
            while (!feof($fp)) { $b = fread($fp, 1048576); if ($b === false || $b === '') { break; } hash_update($h, $b); if (fwrite($out, $b) !== strlen($b)) { throw new ColisRefuse('Pas assez de place sur le disque.'); } }
            fclose($fp); $z->close();
        }
        $all = true;
    } finally { fclose($out); if (empty($all)) { @unlink($dest); } } // arrêté en route : pas de moitié de photo dans les médias
    if (!hash_equals($sha, hash_final($h))) { @unlink($dest); throw new ColisRefuse('Un fichier du colis ne correspond pas à son empreinte : redemande le colis.'); }
    if (!colis_magic_ok($dest, $ext)) { @unlink($dest); return ''; }
    return $name;
}

function colis_import(PDO $pdo, array $d): array
{
    $cid = (string) ($d['colis_id'] ?? ''); $pw = (string) ($d['password'] ?? '');
    $rx = colis_rx_parts($cid, $pw); $g = $rx['global'];
    $keep = array_flip(array_map('strval', is_array($d['keep'] ?? null) ? $d['keep'] : []));
    $dupMode = ($d['dup'] ?? 'skip') === 'both' ? 'both' : 'skip';
    $pchoice = is_array($d['persons'] ?? null) ? $d['persons'] : [];
    $from = colis_txt($g['from'] ?? '', 120); $made = colis_txt($g['made'] ?? '', 10); $today = date('Y-m-d');
    $nodiff = !empty($g['nodiffuse']);
    $prov = $from !== '' ? i18n_t('📦 reçu de {who}, le {d}', ['who' => $from, 'd' => date('d/m/Y')]) : i18n_t('📦 reçu dans un colis, le {d}', ['d' => date('d/m/Y')]);
    $nodiffTxt = $nodiff ? i18n_t('🚫 à ne pas diffuser, demande de {who}', ['who' => $from !== '' ? $from : i18n_t('l’envoyeur')]) : '';
    $files = is_array($g['files'] ?? null) ? $g['files'] : [];
    $groups = array_values(array_filter(is_array($g['groups'] ?? null) ? $g['groups'] : [], static fn($x) => is_array($x) && isset($keep[(string) ($x['key'] ?? '')])));
    if (!$groups) { throw new ColisRefuse('Coche au moins une chose à garder.'); }
    // un groupe reçu : sa liste de fichiers est une liste de noms (sinon count(), array_map() casseraient l'import)
    $groups = array_map(static fn(array $x) => ['files' => is_array($x['files'] ?? null) ? array_values(array_map('strval', array_filter($x['files'], 'is_scalar'))) : [], 'icon' => is_scalar($x['icon'] ?? null) ? colis_txt($x['icon'], 16) : null] + $x, $groups);
    $dups = (array) colis_recv_preview($pdo, ['colis_id' => $cid, 'password' => $pw])['dups'];
    colis_schema($pdo);
    if (!function_exists('albums_install')) { require_once __DIR__ . '/albums.php'; }
    $journal = []; $created = ['media' => 0, 'persons' => 0, 'groups' => 0, 'skipped_dups' => 0, 'skipped_missing' => 0, 'refused' => 0];
    $map = []; $extras = []; $newFiles = [];
    $mark = $pdo->prepare('INSERT INTO colis_imported(colis_id, entity_type, entity_id, label) VALUES(?,?,?,?)');
    $J = static function (string $t, int $id, string $label = '') use (&$journal, $mark, $cid): void { $journal[] = [$t, $id]; $mark->execute([$cid, $t, $id, mb_substr($label, 0, 200)]); };
    function_exists('begin_write_transaction') ? begin_write_transaction($pdo) : $pdo->beginTransaction();
    try {
        // 1. les fichiers des groupes gardés
        $need = []; foreach ($groups as $gr) { foreach (is_array($gr['files'] ?? null) ? $gr['files'] : [] as $fid) { $need[(string) $fid] = true; } }
        $ins = $pdo->prepare('INSERT INTO media(title, description, media_type, filename, thumbnail, date_text, document_title, document_reference, transcription) VALUES(?,?,?,?,?,?,?,?,?)');
        $meta = $pdo->prepare('INSERT OR REPLACE INTO colis_media_meta(media_id, colis_id, from_name, received_at, credit, licence, nodiffuse) VALUES(?,?,?,?,?,?,?)');
        foreach (array_keys($need) as $fid) {
            if (!preg_match('/^m\d{1,10}$/', $fid) || !is_array($files[$fid] ?? null)) { continue; }
            $f = $files[$fid];
            if (isset($dups[$fid]) && $dupMode === 'skip') { $map[$fid] = (int) $dups[$fid]; $created['skipped_dups']++; continue; }
            $pieces = colis_rx_file_parts($rx, $fid, $f);
            if ($pieces === null) { $created['skipped_missing']++; continue; }
            $ext = strtolower((string) ($f['ext'] ?? '')); if ($ext === 'jpeg') { $ext = 'jpg'; }
            if (!preg_match('/^[a-z0-9]{1,5}$/', $ext) || !isset(LOT_TYPES[$ext])) { $created['refused']++; continue; }
            $name = colis_extract($rx, $pieces, $ext, (string) ($f['sha256'] ?? ''), $pw);
            if ($name === '') { $created['refused']++; continue; }
            $newFiles[] = $name;
            $thumb = '';
            if (!empty($f['thumb']) && isset($rx['where']['v/' . $fid . '.jpg'])) {
                $w = $rx['where']['v/' . $fid . '.jpg'];
                try { $thumb = colis_extract($rx, [[$w['n'], 'v/' . $fid . '.jpg']], 'jpg', $w['sha256'], $pw); } catch (Throwable $_) { $thumb = ''; }
                if ($thumb !== '') { $newFiles[] = $thumb; }
            }
            $kind = in_array($f['kind'] ?? '', ['image', 'video', 'audio'], true) ? (string) $f['kind'] : (LOT_TYPES[$ext][1] ?? 'document');
            $credit = colis_txt($f['credit'] ?? '', 300); $lic = colis_txt($f['licence'] ?? '', 120);
            $desc = trim(implode("\n", array_filter([colis_txt($f['description'] ?? '', 8000), $credit !== '' || $lic !== '' ? '© ' . trim($credit . ($lic !== '' ? ', ' . $lic : ''), ', ') : '', $nodiffTxt, $prov, !empty($g['notes']) ? colis_txt($f['notes'] ?? '', 50000) : ''])));
            $ins->execute([colis_txt($f['title'] ?? '', 300) ?: 'Document', $desc, $kind, $name, $thumb, colis_txt($f['date'] ?? '', 80), colis_txt($f['doc_title'] ?? '', 300), colis_txt($f['doc_ref'] ?? '', 300), colis_txt($f['transcription'] ?? '', 100000)]);
            $mid = (int) $pdo->lastInsertId(); $map[$fid] = $mid; $created['media']++;
            $J('media', $mid, colis_txt($f['title'] ?? '', 200));
            $meta->execute([$mid, $cid, $from, $today, $credit, $lic, $nodiff ? 1 : 0]);
        }
        // 2. les personnes : Relier (une fiche à moi) / Nouvelle / Laisser ; une vivante reste marquée vivante
        $pmap = [];
        $subjects = []; foreach (is_array($g['groups'] ?? null) ? $g['groups'] : [] as $sg) { if (is_array($sg) && ($sg['kind'] ?? '') === 'investigation' && isset($keep[(string) ($sg['key'] ?? '')]) && is_string($sg['data']['subject'] ?? null)) { $subjects[$sg['data']['subject']] = true; } }
        $types = []; foreach ($pdo->query("SELECT id, gedcom_tag FROM event_types WHERE gedcom_tag IN ('BIRT','DEAT')")->fetchAll(PDO::FETCH_ASSOC) as $t) { $types[$t['gedcom_tag']] ??= (int) $t['id']; }
        foreach (is_array($g['persons'] ?? null) ? $g['persons'] : [] as $pk => $p) {
            if (!is_array($p) || !preg_match('/^p\d{1,10}$/', (string) $pk)) { continue; }
            $on = array_values(array_filter(is_array($p['on'] ?? null) ? $p['on'] : [], static fn($f) => isset($map[(string) $f])));
            if (!$on && !isset($subjects[(string) $pk])) { continue; } // sans photo : seulement la personne d'une enquête gardée
            $ch = (string) ($pchoice[$pk] ?? 'new');
            if (str_starts_with($ch, 'link:')) { $pid = (int) substr($ch, 5); if (!$pid || colis_person_state($pdo, $pid) === 'private') { continue; } }
            elseif ($ch === 'new') {
                $pdo->prepare('INSERT INTO persons(first_name, last_name, gender, living_status) VALUES(?,?,?,?)')->execute([colis_txt($p['first'] ?? '', 120), colis_txt($p['last'] ?? '', 120),
                    in_array($p['sex'] ?? '', ['male', 'female', 'nonbinary'], true) ? $p['sex'] : 'unknown', !empty($p['living']) ? 'living' : (!empty($p['death']) ? 'deceased' : 'unknown')]);
                $pid = (int) $pdo->lastInsertId(); $created['persons']++;
                $J('person', $pid, colis_person_label($p));
                foreach (['birth' => 'BIRT', 'death' => 'DEAT'] as $k => $tag) {
                    $e = $p[$k] ?? null; if (!is_array($e) || empty($types[$tag])) { continue; }
                    $placeId = null; $pl = colis_txt($e['place'] ?? '', 200);
                    if ($pl !== '') { $s = $pdo->prepare('SELECT id FROM places WHERE name=? LIMIT 1'); $s->execute([$pl]); $placeId = (int) $s->fetchColumn() ?: null;
                        if (!$placeId) { $pdo->prepare('INSERT INTO places(name) VALUES(?)')->execute([$pl]); $placeId = (int) $pdo->lastInsertId(); $J('place', $placeId, $pl); } }
                    $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, date_text, year, place_id, description) VALUES('person',?,?,?,?,?,?)")->execute([$pid, $types[$tag], colis_txt($e['date'] ?? '', 60), is_int($e['year'] ?? null) ? $e['year'] : null, $placeId, $prov]);
                    $J('event', (int) $pdo->lastInsertId());
                }
            } else { continue; }
            $pmap[$pk] = $pid;
            $lk = $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) SELECT ?, 'person', ?, 0 WHERE NOT EXISTS (SELECT 1 FROM media_links WHERE media_id=? AND entity_type='person' AND entity_id=?)");
            foreach ($on as $f) { $lk->execute([$map[$f], $pid, $map[$f], $pid]); if ($lk->rowCount()) { $J('media_link', (int) $pdo->lastInsertId()); } }
        }
        if ($pmap && colis_has_table($pdo, 'media_tags')) {
            $tg = $pdo->prepare('INSERT INTO media_tags(media_id, person_id, x, y, w, h, confidence) VALUES(?,?,?,?,?,?,?)');
            foreach (is_array($g['tags'] ?? null) ? $g['tags'] : [] as $t) {
                if (!is_array($t) || !isset($map[(string) ($t['f'] ?? '')], $pmap[(string) ($t['p'] ?? '')])) { continue; }
                $c = in_array($t['c'] ?? '', ['certain', 'probable', 'possible', 'uncertain'], true) ? $t['c'] : 'certain';
                $num = static fn($v) => max(0.0, min(1.0e6, (float) (is_numeric($v) ? $v : 0)));
                $tg->execute([$map[$t['f']], $pmap[$t['p']], $num($t['x'] ?? 0), $num($t['y'] ?? 0), $num($t['w'] ?? 0), $num($t['h'] ?? 0), $c]);
                $J('media_tag', (int) $pdo->lastInsertId());
            }
        }
        // 3. les groupes : un nouvel album, un nouveau recueil, un nouveau texte, un nouveau panier
        foreach ($groups as $gr) {
            $kind = (string) ($gr['kind'] ?? ''); $data = is_array($gr['data'] ?? null) ? $gr['data'] : [];
            $title = colis_txt($gr['title'] ?? '', 200);
            if ($kind === 'album') {
                albums_install($pdo);
                $pdo->prepare('INSERT INTO photo_albums(title, description, date_text, per_page, style) VALUES(?,?,?,?,?)')->execute([colis_txt($data['title'] ?? $title, 200) ?: 'Album', trim(colis_txt($data['description'] ?? '', 4000) . "\n" . $prov . ($nodiffTxt ? "\n" . $nodiffTxt : '')),
                    colis_txt($data['date_text'] ?? '', 80), in_array((int) ($data['per_page'] ?? 4), ALBUM_PER_PAGE, true) ? (int) $data['per_page'] : 4, in_array($data['style'] ?? '', ALBUM_STYLES, true) ? $data['style'] : 'classique']);
                $aid = (int) $pdo->lastInsertId(); $J('album', $aid, $title); $pos = 0;
                $ai = $pdo->prepare('INSERT OR IGNORE INTO photo_album_items(album_id, media_id, position, caption, page_break) VALUES(?,?,?,?,?)');
                foreach (is_array($data['items'] ?? null) ? $data['items'] : [] as $it) { if (is_array($it) && isset($map[(string) ($it['f'] ?? '')])) { $ai->execute([$aid, $map[$it['f']], ++$pos, colis_txt($it['caption'] ?? '', 2000), (int) !empty($it['page_break'])]); } }
                $created['groups']++;
            } elseif ($kind === 'recueil' && colis_has_table($pdo, 'recueils')) {
                $pdo->prepare('INSERT INTO recueils(title, icon, description, reference, place_text, date_text, summary) VALUES(?,?,?,?,?,?,?)')->execute([colis_txt($data['title'] ?? $title, 200) ?: 'Recueil', colis_txt($data['icon'] ?? '📚', 16) ?: '📚',
                    trim(colis_txt($data['description'] ?? '', 4000) . "\n" . $prov . ($nodiffTxt ? "\n" . $nodiffTxt : '')), colis_txt($data['reference'] ?? '', 300), colis_txt($data['place_text'] ?? '', 300), colis_txt($data['date_text'] ?? '', 80), colis_txt($data['summary'] ?? '', 20000)]);
                $rid = (int) $pdo->lastInsertId(); $J('recueil', $rid, $title);
                $vids = []; $pos = 0;
                foreach (is_array($data['versions'] ?? null) ? $data['versions'] : [['name' => 'Photos']] as $v) { $pdo->prepare('INSERT INTO recueil_versions(recueil_id, name, date_text, position) VALUES(?,?,?,?)')->execute([$rid, colis_txt($v['name'] ?? '', 200) ?: 'Photos', colis_txt($v['date_text'] ?? '', 80), ++$pos]); $vids[] = (int) $pdo->lastInsertId(); }
                if (!$vids) { $pdo->prepare('INSERT INTO recueil_versions(recueil_id, name, position) VALUES(?,?,1)')->execute([$rid, 'Photos']); $vids[] = (int) $pdo->lastInsertId(); }
                $pids = []; $pos = 0;
                foreach (is_array($data['pages'] ?? null) ? $data['pages'] : [] as $pg) { $pdo->prepare('INSERT INTO recueil_pages(recueil_id, position, label, transcription, notes) VALUES(?,?,?,?,?)')->execute([$rid, ++$pos, colis_txt($pg['label'] ?? '', 200), colis_txt($pg['transcription'] ?? '', 200000), colis_txt($pg['notes'] ?? '', 20000)]); $pids[] = (int) $pdo->lastInsertId(); }
                $pos = 0;
                $link = $pdo->prepare("INSERT INTO family_collection_media(collection_type, collection_id, media_id, position, role) SELECT 'recueil', ?, ?, ?, '' WHERE NOT EXISTS (SELECT 1 FROM family_collection_media WHERE collection_type='recueil' AND collection_id=? AND media_id=?)");
                foreach (is_array($data['images'] ?? null) ? $data['images'] : [] as $im) {
                    if (!is_array($im) || !isset($map[(string) ($im['f'] ?? '')])) { continue; }
                    $vi = $vids[(int) ($im['v'] ?? 0)] ?? $vids[0]; $pi = isset($im['p']) && $im['p'] !== null ? ($pids[(int) $im['p']] ?? null) : null;
                    $pdo->prepare('INSERT INTO recueil_images(recueil_id, version_id, page_id, media_id, role, position) VALUES(?,?,?,?,?,?)')->execute([$rid, $vi, $pi, $map[$im['f']], ($im['role'] ?? '') === 'detail' ? 'detail' : 'page', ++$pos]);
                    try { $link->execute([$rid, $map[$im['f']], $pos, $rid, $map[$im['f']]]); } catch (Throwable $_) {}
                }
                $created['groups']++;
            } elseif ($kind === 'text') {
                if (!function_exists('save_textdoc')) { require_once __DIR__ . '/textdocs.php'; }
                textdocs_schema($pdo);
                $doc = is_array($data['doc'] ?? null) ? $data['doc'] : [];
                $r = save_textdoc($pdo, ['name' => colis_txt($data['name'] ?? $title, 200) ?: 'Texte', 'kind' => 'doc', 'data' => $doc]); // textdoc_check : le HTML est nettoyé
                $J('text', (int) $r['id'], $title); $created['groups']++;
            } elseif ($kind === 'basket') {
                if (!function_exists('cx_basket_add')) { require_once __DIR__ . '/connexions.php'; }
                cx_schema($pdo);
                $pf = is_array($data['panier'] ?? null) ? $data['panier'] : null;
                if ($pf) { $r = pn_share_import($pdo, ['body' => json_encode($pf, JSON_UNESCAPED_UNICODE), 'name' => colis_txt($pf['name'] ?? $title, 120)]); $bid = (int) $r['basket_id'];
                    $J('basket', $bid, $title);
                    $add = []; foreach ($gr['files'] ?? [] as $f) { if (isset($map[(string) $f])) { $add[] = ['kind' => 'media', 'ref_id' => $map[$f], 'title' => colis_txt($files[$f]['title'] ?? 'Document', 300), 'value' => '']; } }
                    if ($add) { cx_basket_add($pdo, ['basket_id' => $bid, 'items' => $add]); }
                    $created['groups']++; }
            } elseif ($kind === 'investigation') {
                $inv = is_array($data['investigation'] ?? null) ? $data['investigation'] : [];
                $subjId = (int) ($pmap[(string) ($data['subject'] ?? '')] ?? 0);
                if (!$subjId) { // sa personne n'est pas venue (pas cochée, laissée) : l'enquête devient un texte, rien ne se perd
                    if (!function_exists('save_textdoc')) { require_once __DIR__ . '/textdocs.php'; }
                    textdocs_schema($pdo);
                    $html = ''; foreach (['question' => '❓', 'known_facts' => '📌', 'documents' => '📄', 'description' => '', 'conclusion' => '✅'] as $c => $ic) { if (trim((string) ($inv[$c] ?? '')) !== '') { $html .= '<p>' . htmlspecialchars(trim($ic . ' ' . colis_txt($inv[$c], 20000)), ENT_QUOTES, 'UTF-8') . '</p>'; } }
                    $html .= '<p>' . htmlspecialchars($prov, ENT_QUOTES, 'UTF-8') . '</p>';
                    $r = save_textdoc($pdo, ['name' => '🔎 ' . (colis_txt($inv['title'] ?? $title, 190) ?: 'Enquête'), 'kind' => 'doc', 'data' => ['sections' => [['html' => $html]]]]);
                    $J('text', (int) $r['id'], $title); $created['groups']++;
                } elseif (colis_has_table($pdo, 'investigations')) {
                    $cols = array_column($pdo->query('PRAGMA table_info(investigations)')->fetchAll(PDO::FETCH_ASSOC), 'name');
                    $vals = ['person_id' => $subjId, 'title' => (colis_txt($inv['title'] ?? $title, 200) ?: 'Enquête')]; foreach (['question', 'known_facts', 'documents', 'description', 'conclusion', 'hypothesis', 'summary'] as $c) { if (in_array($c, $cols, true) && isset($inv[$c])) { $vals[$c] = colis_txt($inv[$c], 20000); } }
                    if (in_array('description', $cols, true)) { $vals['description'] = trim(($vals['description'] ?? '') . "\n" . $prov); } elseif (in_array('known_facts', $cols, true)) { $vals['known_facts'] = trim(($vals['known_facts'] ?? '') . "\n" . $prov); }
                    $pdo->prepare('INSERT INTO investigations(' . implode(',', array_keys($vals)) . ') VALUES(' . implode(',', array_fill(0, count($vals), '?')) . ')')->execute(array_values($vals));
                    $iid = (int) $pdo->lastInsertId(); $J('investigation', $iid, $title);
                    if (colis_has_table($pdo, 'investigation_media')) { foreach ($gr['files'] ?? [] as $f) { if (isset($map[(string) $f])) { try { $pdo->prepare('INSERT INTO investigation_media(investigation_id, media_id) VALUES(?,?)')->execute([$iid, $map[$f]]); $J('investigation_media', (int) $pdo->lastInsertId()); } catch (Throwable $_) {} } } }
                    $created['groups']++;
                }
            } elseif ($kind === 'extra') {
                $extras[] = ['key' => (string) $gr['key'], 'type' => preg_replace('/[^a-z0-9_-]/', '', (string) ($gr['type'] ?? '')), 'title' => $title, 'data' => $data, 'media' => array_values(array_filter(array_map(static fn($f) => $map[(string) $f] ?? 0, $gr['files'] ?? [])))];
            }
        }
        $pdo->prepare("INSERT INTO colis_log(dir, colis_id, peer, peer_key, at, code, summary, items_json, undo_json) VALUES('recv',?,?,?,?,?,?,?,?)")
            ->execute([$cid, $from, colis_peer_key($from), date('Y-m-d H:i:s'), $rx['code'], mb_substr(implode(' · ', array_map(static fn($x) => ($x['icon'] ?? '📦') . ' ' . colis_txt($x['title'] ?? '', 80), array_slice($groups, 0, 6))), 0, 1000),
                json_encode(['media' => (object) array_map(static fn($m) => '', array_flip(array_values($map))), 'groups' => array_map(static fn($x) => ['key' => $x['key'], 'title' => colis_txt($x['title'] ?? '', 120), 'icon' => $x['icon'] ?? '', 'n' => count($x['files'] ?? [])], $groups), 'living' => (int) ($g['living'] ?? 0), 'choices' => ['keep' => array_keys($keep), 'dup' => $dupMode, 'persons' => $pchoice]], JSON_UNESCAPED_UNICODE),
                json_encode(['steps' => $journal, 'files' => $newFiles])]);
        $logId = (int) $pdo->lastInsertId();
        log_change($pdo, 'meta', 0, 'create', i18n_t('📦 Colis rangé ({n} fichiers)', ['n' => $created['media']]));
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) { $pdo->rollBack(); }
        foreach ($newFiles as $f) { @unlink(MEDIA_DIR . '/' . $f); }
        throw $e;
    }
    return ['log_id' => $logId, 'created' => $created, 'media_map' => (object) $map, 'extras' => $extras, 'from' => $from, 'living' => (int) ($g['living'] ?? 0)];
}

/** un module a rangé sa chose (registre ext.colis) : sa trace pour 🧹 et ↶ */
function colis_extra_done(PDO $pdo, array $d): array
{
    $logId = safe_int($d['log_id'] ?? 0); colis_schema($pdo);
    $s = $pdo->prepare("SELECT colis_id, items_json FROM colis_log WHERE id=? AND dir='recv'"); $s->execute([$logId]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new ColisRefuse('Colis inconnu.'); }
    $j = json_decode((string) $r['items_json'], true) ?: [];
    $j['extras'] = array_slice(array_merge(is_array($j['extras'] ?? null) ? $j['extras'] : [], array_map(static fn($x) => ['type' => colis_txt($x['type'] ?? '', 40), 'ref' => colis_txt(is_scalar($x['ref'] ?? null) ? $x['ref'] : json_encode($x['ref'] ?? ''), 400), 'title' => colis_txt($x['title'] ?? '', 120)], is_array($d['items'] ?? null) ? $d['items'] : [])), 0, 500);
    $pdo->prepare('UPDATE colis_log SET items_json=? WHERE id=?')->execute([json_encode($j, JSON_UNESCAPED_UNICODE), $logId]);
    return ['ok' => true];
}

/**
 * Ce qui est venu du colis et que tu as fait tien depuis : une personne reliée à ta famille, complétée ou corrigée ; une photo mise sur une autre
 * fiche, dans un autre album, relue… Cela reste, avec ce qui y est accroché. Rend ['person' => [n° => true], 'media' => [n° => true]].
 */
function colis_adopted(PDO $pdo, array $steps, string $since): array
{
    require_once __DIR__ . '/fusion_fiches.php'; require_once __DIR__ . '/media_sert_ailleurs.php';
    $names = ['media' => 'media', 'person' => 'persons', 'media_tag' => 'media_tags', 'media_link' => 'media_links', 'event' => 'events', 'album' => 'photo_albums', 'recueil' => 'recueils', 'basket' => 'cx_baskets', 'investigation_media' => 'investigation_media', 'investigation' => 'investigations'];
    $own = []; foreach ($steps as [$t, $id]) { if (isset($names[$t])) { $own[$names[$t]][(int) $id] = true; } }
    $in = ['album_id' => 'photo_albums', 'recueil_id' => 'recueils', 'basket_id' => 'cx_baskets', 'investigation_id' => 'investigations'];
    $mine = static function (string $table, array $row) use ($own, $in): bool { // une ligne du colis lui-même, ou rangée dans un album, un recueil… du colis
        if (isset($own[$table][(int) ($row['id'] ?? 0)])) { return true; }
        foreach ($in as $c => $t) { if (isset($row[$c], $own[$t][(int) $row[$c]])) { return true; } }
        return ($row['collection_type'] ?? '') === 'recueil' && isset($own['recueils'][(int) ($row['collection_id'] ?? 0)]);
    };
    $out = ['person' => [], 'media' => []];
    foreach (['person' => 'persons', 'media' => 'media'] as $kind => $root) {
        $ids = array_keys($own[$root] ?? []); if (!$ids) { continue; }
        foreach (array_chunk($ids, 500) as $part) {
            $list = implode(',', $part);
            foreach ([...ff_refs($pdo, $kind), ...($kind === 'media' ? [['persons', 'portrait_media_id', null]] : [])] as [$table, $col, $type]) {
                if (preg_match(MSA_TECHNIQUE, $table) || preg_match('/^(colis_|person_views|element_visibility)/', $table)) { continue; }
                foreach ($pdo->query('SELECT * FROM ' . ff_q($table) . ' WHERE ' . ff_q($col) . " IN ({$list})" . ($type !== null ? ' AND ' . ff_q($type) . '=' . $pdo->quote($kind) : ''))->fetchAll(PDO::FETCH_ASSOC) as $row) {
                    if (!$mine($table, $row)) { $out[$kind][(int) $row[$col]] = true; }
                }
            }
            $q = $pdo->prepare("SELECT DISTINCT entity_id FROM change_log WHERE entity_type=? AND action='update' AND created_at>? AND entity_id IN ({$list})"); $q->execute([$kind, $since]);
            foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $id) { $out[$kind][(int) $id] = true; }
        }
    }
    foreach (array_chunk(array_keys($own['events'] ?? []), 500) as $part) { // un événement reçu puis corrigé : sa personne est à toi
        $q = $pdo->prepare("SELECT DISTINCT e.person_id FROM events e JOIN change_log c ON c.entity_type='event' AND c.entity_id=e.id AND c.action='update' AND c.created_at>? WHERE e.id IN (" . implode(',', $part) . ')'); $q->execute([$since]);
        foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $id) { if (isset($own['persons'][(int) $id])) { $out['person'][(int) $id] = true; } }
    }
    foreach (array_keys($out['person']) as $p) { // les photos du colis posées sur une personne qui reste
        foreach ($pdo->query("SELECT media_id FROM media_links WHERE entity_type='person' AND entity_id=" . (int) $p)->fetchAll(PDO::FETCH_COLUMN) as $id) { if (isset($own['media'][(int) $id])) { $out['media'][(int) $id] = true; } }
    }
    return $out;
}

/** ↶ / 🧹 : tout ce qui est venu d'un colis repart, dans l'ordre inverse */
function colis_undo_log(PDO $pdo, int $logId): array
{
    colis_schema($pdo);
    $s = $pdo->prepare("SELECT * FROM colis_log WHERE id=? AND dir='recv'"); $s->execute([$logId]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new ColisRefuse('Colis inconnu.'); }
    if ($r['state'] === 'undone') { throw new ColisRefuse('Ce colis a déjà été retiré.'); }
    $u = json_decode((string) $r['undo_json'], true) ?: [];
    $tables = ['media_tag' => 'media_tags', 'media_link' => 'media_links', 'event' => 'events', 'place' => 'places', 'album' => 'photo_albums', 'text' => 'text_documents', 'basket' => 'cx_baskets', 'investigation_media' => 'investigation_media', 'investigation' => 'investigations'];
    $n = 0; $kept = 0;
    function_exists('begin_write_transaction') ? begin_write_transaction($pdo) : $pdo->beginTransaction();
    try {
        $steps = is_array($u['steps'] ?? null) ? $u['steps'] : []; $adopted = colis_adopted($pdo, $steps, gmdate('Y-m-d H:i:s', strtotime((string) $r['at']) ?: 0));
        $row = static function (string $table, int $id) use ($pdo): array { $s = $pdo->prepare("SELECT * FROM {$table} WHERE id=?"); $s->execute([$id]); return $s->fetch(PDO::FETCH_ASSOC) ?: []; };
        foreach (array_reverse($steps) as [$t, $id]) {
            $id = (int) $id;
            if (isset($adopted[$t][$id])) { $kept++; continue; } // fait tien depuis : reste
            if ($t === 'event' && isset($adopted['person'][(int) ($row('events', $id)['person_id'] ?? 0)])) { continue; }
            if ($t === 'media_link' && ($l = $row('media_links', $id)) && isset($adopted['media'][(int) $l['media_id']]) && ($l['entity_type'] ?? '') === 'person' && isset($adopted['person'][(int) $l['entity_id']])) { continue; }
            if ($t === 'media_tag' && ($l = $row('media_tags', $id)) && isset($adopted['media'][(int) $l['media_id']]) && (!(int) ($l['person_id'] ?? 0) || isset($adopted['person'][(int) $l['person_id']]))) { continue; }
            if ($t === 'media') { foreach (['media_links' => 'media_id=?', 'media_tags' => 'media_id=?', 'photo_album_items' => 'media_id=?', 'recueil_images' => 'media_id=?', 'family_collection_media' => 'media_id=?', 'colis_media_meta' => 'media_id=?', 'cx_basket_items' => "kind='media' AND ref_id=?"] as $tb => $w) { if (colis_has_table($pdo, $tb)) { $pdo->prepare("DELETE FROM $tb WHERE $w")->execute([$id]); } } $pdo->prepare('DELETE FROM media WHERE id=?')->execute([$id]); }
            elseif ($t === 'person') { foreach (['media_links' => "entity_type='person' AND entity_id=?", 'media_tags' => 'person_id=?', 'events' => 'person_id=?'] as $tb => $w) { if (colis_has_table($pdo, $tb)) { $pdo->prepare("DELETE FROM $tb WHERE $w")->execute([$id]); } } $pdo->prepare('DELETE FROM persons WHERE id=?')->execute([$id]); }
            elseif ($t === 'recueil') { foreach (['recueil_images', 'recueil_pages', 'recueil_versions'] as $tb) { $pdo->prepare("DELETE FROM $tb WHERE recueil_id=?")->execute([$id]); } $pdo->prepare("DELETE FROM family_collection_media WHERE collection_type='recueil' AND collection_id=?")->execute([$id]); $pdo->prepare('DELETE FROM recueils WHERE id=?')->execute([$id]); }
            elseif ($t === 'album') { $pdo->prepare('DELETE FROM photo_album_items WHERE album_id=?')->execute([$id]); $pdo->prepare('DELETE FROM photo_albums WHERE id=?')->execute([$id]); }
            elseif ($t === 'basket') { $pdo->prepare('DELETE FROM cx_basket_items WHERE basket_id=?')->execute([$id]); $pdo->prepare('DELETE FROM cx_baskets WHERE id=?')->execute([$id]); }
            elseif ($t === 'place') { $c = $pdo->prepare('SELECT count(*) FROM events WHERE place_id=?'); $c->execute([$id]); if (!(int) $c->fetchColumn()) { $pdo->prepare('DELETE FROM places WHERE id=?')->execute([$id]); } }
            elseif (isset($tables[$t]) && colis_has_table($pdo, $tables[$t])) { $pdo->prepare("DELETE FROM {$tables[$t]} WHERE id=?")->execute([$id]); }
            $n++;
        }
        $pdo->prepare('DELETE FROM colis_imported WHERE colis_id=?')->execute([$r['colis_id']]);
        $pdo->prepare("UPDATE colis_log SET state='undone' WHERE id=?")->execute([$logId]);
        log_change($pdo, 'meta', 0, 'delete', i18n_t('📦 Colis retiré ({n} éléments)', ['n' => $n]));
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    foreach (is_array($u['files'] ?? null) ? $u['files'] : [] as $f) { if (preg_match('/^[a-f0-9]{32}\.[a-z0-9]{2,5}$/', (string) $f)) { lot_drop_file($pdo, (string) $f); } }
    $j = json_decode((string) $r['items_json'], true) ?: [];
    return ['undone' => $n, 'kept' => $kept, 'colis_id' => $r['colis_id'], 'extras' => is_array($j['extras'] ?? null) ? $j['extras'] : []];
}
function colis_undo(PDO $pdo, array $d): array { return colis_undo_log($pdo, safe_int($d['log_id'] ?? 0)); }
function colis_remove_all(PDO $pdo, array $d): array
{
    $cid = (string) ($d['colis_id'] ?? '');
    if (!preg_match('/^[a-f0-9]{32}$/', $cid)) { throw new ColisRefuse('Colis inconnu.'); }
    colis_schema($pdo);
    // toutes les fois où ce colis a été rangé (le plus récent d'abord)
    $s = $pdo->prepare("SELECT id FROM colis_log WHERE dir='recv' AND colis_id=? AND state='ok' ORDER BY id DESC"); $s->execute([$cid]); $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
    if (!$ids) { throw new ColisRefuse('Rien de ce colis n’est rangé.'); }
    $out = ['undone' => 0, 'kept' => 0, 'colis_id' => $cid, 'extras' => []];
    foreach ($ids as $id) { $r = colis_undo_log($pdo, $id); $out['undone'] += (int) $r['undone']; $out['kept'] += (int) $r['kept']; $out['extras'] = array_merge($out['extras'], $r['extras']); }
    return $out + ['can_reimport' => is_dir(colis_dir('colis-recus') . '/' . $cid)];
}
/** ↶ après 🧹 : on range de nouveau, avec les mêmes choix (les parts reçues sont gardées 30 jours) */
function colis_reimport(PDO $pdo, array $d): array
{
    $cid = (string) ($d['colis_id'] ?? '');
    if (!preg_match('/^[a-f0-9]{32}$/', $cid)) { throw new ColisRefuse('Colis inconnu.'); }
    colis_schema($pdo);
    $s = $pdo->prepare("SELECT items_json FROM colis_log WHERE dir='recv' AND colis_id=? ORDER BY id DESC LIMIT 1"); $s->execute([$cid]);
    $j = json_decode((string) $s->fetchColumn(), true) ?: [];
    $c = is_array($j['choices'] ?? null) ? $j['choices'] : [];
    if (!glob(colis_dir('colis-recus') . '/' . $cid . '/part-*.zip')) { throw new ColisRefuse('Les parts de ce colis ne sont plus là : rouvre le colis.'); }
    return colis_import($pdo, ['colis_id' => $cid, 'password' => (string) ($d['password'] ?? ''), 'keep' => $c['keep'] ?? [], 'dup' => $c['dup'] ?? 'skip', 'persons' => $c['persons'] ?? []]);
}

/** 👀 regarder sans ranger : un fichier d'un colis reçu (non chiffré), servi tel quel en téléchargement ou en image/vidéo/son ;
 *  jamais comme une page (un HTML reçu n'est pas rangé ni affiché). Lecture seule. */
function colis_view(string $cid, string $fid): never
{
    if (!preg_match('/^m\d{1,10}$/', $fid)) { json_response(['error' => 'Fichier inconnu.'], 404); }
    $rx = colis_rx_parts($cid, '');
    $f = $rx['global']['files'][$fid] ?? null;
    if (!is_array($f)) { json_response(['error' => 'Fichier inconnu.'], 404); }
    $pieces = colis_rx_file_parts($rx, $fid, $f);
    if ($pieces === null) { json_response(['error' => 'Ce fichier est dans une part qui manque.'], 409); }
    $ext = strtolower((string) ($f['ext'] ?? ''));
    $types = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'gif' => 'image/gif', 'webp' => 'image/webp', 'avif' => 'image/avif', 'mp4' => 'video/mp4', 'mov' => 'video/quicktime', 'webm' => 'video/webm',
        'mp3' => 'audio/mpeg', 'wav' => 'audio/wav', 'ogg' => 'audio/ogg', 'm4a' => 'audio/mp4', 'flac' => 'audio/flac', 'pdf' => 'application/pdf', 'txt' => 'text/plain; charset=utf-8', 'md' => 'text/plain; charset=utf-8', 'csv' => 'text/plain; charset=utf-8'];
    $type = $types[$ext] ?? 'application/octet-stream';
    while (ob_get_level() > 0) { ob_end_clean(); }
    header('Content-Type: ' . $type);
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'none'; sandbox");
    header('Cache-Control: no-store, private');
    if ($type === 'application/octet-stream' || $ext === 'pdf') { header('Content-Disposition: attachment; filename="colis-' . $fid . ($ext !== '' ? '.' . $ext : '') . '"'); }
    header('Content-Length: ' . (int) ($f['size'] ?? 0));
    foreach ($pieces as [$n, $p]) {
        $z = new ZipArchive(); if ($z->open($rx['parts'][$n], ZipArchive::RDONLY) !== true) { exit; }
        $fp = $z->getStream($p); if (!$fp) { exit; }
        while (!feof($fp)) { echo fread($fp, 1048576); flush(); }
        fclose($fp); $z->close();
    }
    exit;
}

/* ═════════════ 📂 le dossier qui reçoit tout seul (comme le dossier « Scans » surveillé) ═════════════ */

function colis_inbox_settings(PDO $pdo): array
{
    if (!function_exists('ht_setting')) { return ['dir' => '', 'enabled' => false, 'seen' => []]; }
    return ht_setting($pdo, 'lcnda-colis-inbox', ['dir' => '', 'enabled' => false, 'seen' => []]);
}
function colis_inbox(PDO $pdo): array
{
    $s = colis_inbox_settings($pdo);
    $dir = function_exists('offsite_expand') ? offsite_expand((string) $s['dir']) : (string) $s['dir'];
    $seen = array_flip(is_array($s['seen'] ?? null) ? $s['seen'] : []);
    $files = [];
    if (!empty($s['enabled']) && $dir !== '' && is_dir($dir)) {
        foreach (scandir($dir) ?: [] as $name) {
            if ($name[0] === '.' || !str_ends_with(strtolower($name), '.lcnda-colis')) { continue; }
            $p = $dir . '/' . $name; if (!is_file($p) || is_link($p)) { continue; }
            clearstatcache(true, $p); if (time() - (int) @filemtime($p) < 3) { continue; } // encore en train d'arriver
            $key = $name . '|' . filesize($p);
            $files[] = ['name' => colis_txt($name, 200), 'size' => (int) filesize($p), 'new' => !isset($seen[$key])];
            if (count($files) >= 200) { break; }
        }
    }
    return ['dir' => $dir, 'enabled' => !empty($s['enabled']), 'reachable' => $dir !== '' && is_dir($dir), 'files' => $files, 'new' => count(array_filter($files, static fn($f) => $f['new']))];
}
function colis_inbox_set(PDO $pdo, array $d): array
{
    if (!function_exists('ht_save_setting')) { throw new ColisRefuse('Indisponible ici.'); }
    $dir = function_exists('offsite_expand') ? offsite_expand(safe_text($d['dir'] ?? '')) : safe_text($d['dir'] ?? '');
    if ($dir !== '' && !is_dir($dir)) { throw new ColisRefuse(i18n_t('Dossier introuvable : {d}', ['d' => $dir])); }
    if ($dir !== '' && function_exists('glock_refuse_dir')) { glock_refuse_dir($dir); }
    $s = colis_inbox_settings($pdo);
    ht_save_setting($pdo, 'lcnda-colis-inbox', ['dir' => $dir, 'enabled' => !empty($d['enabled']) && $dir !== '', 'seen' => is_array($s['seen'] ?? null) ? $s['seen'] : []]);
    return colis_inbox($pdo);
}
/** une part du dossier : copiée à part puis ouverte comme une part reçue (le fichier du dossier n'est jamais modifié) */
function colis_inbox_open(PDO $pdo, array $d): array
{
    $s = colis_inbox_settings($pdo);
    $dir = function_exists('offsite_expand') ? offsite_expand((string) $s['dir']) : (string) $s['dir'];
    $name = basename(str_replace('\\', '/', (string) ($d['name'] ?? '')));
    if ($dir === '' || !is_dir($dir) || $name === '' || $name[0] === '.' || str_contains($name, "\0") || !str_ends_with(strtolower($name), '.lcnda-colis')) { throw new ColisRefuse('Fichier introuvable.'); }
    $src = $dir . '/' . $name;
    if (!is_file($src) || is_link($src)) { throw new ColisRefuse('Fichier introuvable.'); }
    $size = (int) filesize($src);
    $up = colis_recv_begin(['size' => $size])['up'];
    [$path] = colis_up_paths($up);
    if (!@copy($src, $path)) { throw new ColisRefuse('Impossible de lire ce fichier.'); }
    $seen = is_array($s['seen'] ?? null) ? $s['seen'] : []; $seen[] = $name . '|' . $size;
    ht_save_setting($pdo, 'lcnda-colis-inbox', ['dir' => $dir, 'enabled' => !empty($s['enabled']), 'seen' => array_slice(array_values(array_unique($seen)), -500)]);
    return colis_recv_open(['up' => $up, 'password' => (string) ($d['password'] ?? '')]) + ['up' => $up];
}

/** 📮 une demande de colis : les fiches qui répondent au nom (et aux dates), jamais une confidentielle */
function colis_find_person(PDO $pdo, string $name, string $dates): array
{
    $name = colis_txt($name, 120);
    $parts = preg_split('/\s+/u', $name) ?: [];
    if (count($parts) < 2) { return ['persons' => []]; }
    $last = (string) array_pop($parts); $first = implode(' ', $parts);
    $y = preg_match('/\b(\d{4})\b/', $dates, $m) ? (int) $m[1] : null;
    if (!function_exists('fc_similar')) { require_once __DIR__ . '/comptes_famille.php'; }
    $c = [];
    try { $c = fc_similar($pdo, $first, $last, $y); if (!$c) { $c = fc_similar($pdo, $last, $first, $y); } } catch (Throwable $_) {}
    $out = [];
    foreach ($c as $x) { $st = colis_person_state($pdo, (int) $x['id']); if ($st === 'private') { continue; } $out[] = ['id' => (int) $x['id'], 'name' => $x['name'], 'years' => $x['years'], 'living' => $st === 'living']; }
    return ['persons' => $out];
}
