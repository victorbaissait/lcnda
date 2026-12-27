<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🔒 Visibilité d'un élément : « Confidentiel » et « 🙈 Masqué à l'écran » (maquettes docs/design/confidentiel-partout.html et
 * docs/design/images-masquees.html ; écran : assets/js/app-visibilite.js, assets/css/visibilite.css).
 *
 * LES DONNÉES
 *  - Une fiche (persons.is_private), un événement (events.is_private), un album (photo_albums.is_private) et une enquête photo
 *    (photo_inquiries.is_private) ont déjà leur case « confidentiel » : on s'en sert telle quelle, rien n'est recopié.
 *  - Les autres (images et documents, sources, notes, lieux, listes, tableaux, enquêtes) : la table element_visibility
 *    (entity_type, entity_id, confidential, masked, reason, updated_at), créée à la première écriture seulement (jamais par une
 *    lecture). « masked » ne vaut que pour une image ; « reason » est le texte lu à la place de l'image (une raison retirée de la
 *    liste reste écrite sur les images déjà masquées).
 *  - « Qui peut afficher une image masquée ? » : app_settings « lcnda-vis-reveal » (hors « genealogie-… » : save_settings ne peut
 *    pas l'écrire) = all | code | none. « code » = le mot de passe de cette généalogie (lib/verrou.php) ; il faut ce mot de passe pour
 *    quitter « code » ou « none », et pour ne plus masquer une image dans ces deux modes.
 *  - Les raisons proposées : réglage « genealogie-visibilite-raisons » de la page (suit la base comme les autres).
 *
 * CE QUI NE SORT JAMAIS (côté serveur, le même chemin que les événements confidentiels : private_events_hidden_for)
 *  - exports pour d'autres (GEDCOM, JSON, CSV, GEDCOM-X, .ics, KML…), 📤 partage avec la famille, 🌐 site, livre, rapport, mise en
 *    page, et toute lecture en consultation (kiosque) ou par un appareil invité : vis_shadow() pose, le temps de la requête, des vues
 *    temporaires du même nom (media, media_links, notes, sources, source_links, places, custom_lists, boards, investigations) sans les
 *    éléments confidentiels ni les images masquées ; elles se posent PAR-DESSUS celles de private_events_shadow(). Rien n'est écrit.
 *  - une photo ou un document rangé dans un dossier confidentiel ou protégé, dans un album confidentiel, ou joint à une lettre encore scellée : partout pareil, même
 *    relié à une personne visible ou rangé aussi dans un dossier ordinaire (vis_never_media) ; un export « tout, pour moi » le garde.
 *  - diaporamas, économiseur, photo du jour, jeux, puzzle, collages, trésors : sans les images masquées (VIS_NO_MASKED_PREFIXES).
 *  - le site de la famille (famille.php) : vis_shadow() aussi (lib/comptes_famille.php).
 *  - les fichiers : router.php refuse en consultation et aux invités le fichier d'un élément confidentiel ou d'une image masquée
 *    (vis_router_media) ; dans les modes « code » et « none », le fichier d'une image masquée ne part qu'avec le jeton donné par
 *    « 👁 Afficher cette fois ».
 *  - pour moi, à l'écran : une image masquée n'est jamais envoyée à la page. Chaque réponse JSON remplace son nom de fichier (et sa
 *    vignette) par « __masquee__/<n°>.svg » (vis_json_filter), un carré neutre dessiné par router.php : la page ne peut même pas
 *    demander la vraie image. Un nom remplacé que la page renvoie dans une écriture est remis tel qu'il était (vis_request_begin).
 *  - une sauvegarde à moi (export_full_backup, export_sqlite) garde tout.
 * Aucune détection automatique, rien n'est envoyé sur Internet.
 */

const VIS_TABLE = 'element_visibility';
const VIS_MODE_KEY = 'lcnda-vis-reveal';
const VIS_MODES = ['all', 'code', 'none'];
const VIS_PH = '__masquee__';
const VIS_REASON_MAX = 80;
/** sorte => [table, titre (SQL), colonne « confidentiel » propre ou null (element_visibility), icône, nom du groupe] */
const VIS_KINDS = [
    'person' => ['persons', "TRIM(COALESCE(first_name,'') || ' ' || COALESCE(last_name,''))", 'is_private', '👤', 'Fiches confidentielles'],
    'event' => ['events', '', 'is_private', '📅', 'Événements 🔒'],
    'media' => ['media', "COALESCE(NULLIF(title,''), filename)", null, '🖼', 'Images et documents'],
    'source' => ['sources', 'title', null, '📚', 'Sources'],
    'note' => ['notes', "COALESCE(NULLIF(title,''), substr(body,1,80))", null, '📝', 'Notes'],
    'place' => ['places', 'name', null, '📍', 'Lieux'],
    'list' => ['custom_lists', 'name', null, '📋', 'Listes'],
    'board' => ['boards', 'title', null, '🧩', 'Tableaux'],
    'investigation' => ['investigations', 'title', null, '🔎', 'Enquêtes'],
    'album' => ['photo_albums', 'title', 'is_private', '📒', 'Albums'],
    'inquiry' => ['photo_inquiries', 'title', 'is_private', '🔎', 'Enquêtes photo'],
];
/** les lectures pour un diaporama, l'économiseur, la photo du jour, un jeu, un puzzle, un collage, une mosaïque, les trésors : sans image masquée */
const VIS_NO_MASKED_PREFIXES = ['slideshow', 'image_pick', 'puzzle', 'collage', 'mosaic', 'mosaique', 'tresor', 'desk_widget', 'screensaver', 'ecran_veille', 'random_media', 'jeu_', 'game', 'memory'];
/** les exports où « Mode confidentialité » (?privacy=1) et « sans les vivants » (?include_living=0) passent par les vues de vis_guests_shadow() */
const VIS_PRIVACY_EXPORTS = ['export_json', 'export_csv', 'export_csv_global', 'export_family_book', 'export_research_report', 'sources_export'];
const VIS_IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'tif', 'tiff', 'bmp', 'heic', 'heif'];

/* ═══════════ La table ═══════════ */

function vis_has_table(PDO $pdo): bool
{
    try { return (bool) $pdo->query("SELECT 1 FROM main.sqlite_master WHERE type='table' AND name='" . VIS_TABLE . "'")->fetchColumn(); }
    catch (Throwable $_) { return false; }
}

/** Seulement pour une écriture (POST) : une lecture ne crée jamais rien. */
function vis_ensure(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . VIS_TABLE . " (entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL,
        confidential INTEGER NOT NULL DEFAULT 0, masked INTEGER NOT NULL DEFAULT 0, reason TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(entity_type, entity_id))");
}

function vis_table_exists(PDO $pdo, string $t): bool
{
    static $memo = [];
    $k = spl_object_id($pdo) . ':' . $t;
    if (!isset($memo[$k])) {
        try { $memo[$k] = (bool) $pdo->query("SELECT 1 FROM main.sqlite_master WHERE type='table' AND name=" . $pdo->quote($t))->fetchColumn(); }
        catch (Throwable $_) { $memo[$k] = false; }
    }
    return $memo[$k];
}

function vis_has_col(PDO $pdo, string $t, string $c): bool
{
    if (!vis_table_exists($pdo, $t)) { return false; }
    try { return in_array($c, array_column($pdo->query("PRAGMA main.table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name'), true); }
    catch (Throwable $_) { return false; }
}

function vis_is_image(array $m): bool
{
    $type = strtolower((string) ($m['media_type'] ?? ''));
    $ext = strtolower(pathinfo((string) ($m['filename'] ?? ''), PATHINFO_EXTENSION));
    return in_array($type, ['image', 'photo', 'portrait'], true) || in_array($ext, VIS_IMAGE_EXT, true);
}

/** Les images masquées : [id => ['reason', 'filename', 'thumbnail', 'title']] (lu une fois par requête) */
function vis_masked(PDO $pdo, bool $fresh = false): array
{
    static $memo = null;
    if ($memo !== null && !$fresh) { return $memo; }
    $memo = [];
    if (!vis_has_table($pdo)) { return $memo; }
    try {
        $st = $pdo->query('SELECT v.entity_id AS id, v.reason, m.filename, m.thumbnail, m.title FROM main.' . VIS_TABLE . " v JOIN main.media m ON m.id=v.entity_id WHERE v.entity_type='media' AND v.masked=1");
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) { $memo[(int) $r['id']] = ['reason' => (string) $r['reason'], 'filename' => (string) $r['filename'], 'thumbnail' => (string) $r['thumbnail'], 'title' => (string) $r['title']]; }
        $st->closeCursor();
    } catch (Throwable $_) { $memo = []; }
    return $memo;
}

/** Les n° confidentiels d'une sorte de la table element_visibility */
function vis_conf_ids(PDO $pdo, string $kind): array
{
    if (!vis_has_table($pdo)) { return []; }
    $s = $pdo->prepare('SELECT entity_id FROM main.' . VIS_TABLE . ' WHERE entity_type=? AND confidential=1');
    $s->execute([$kind]);
    $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    $s->closeCursor();
    return $ids;
}

function vis_mode(PDO $pdo): string
{
    try {
        $s = $pdo->prepare('SELECT value FROM app_settings WHERE key=?'); $s->execute([VIS_MODE_KEY]);
        $v = json_decode((string) ($s->fetchColumn() ?: ''), true); $s->closeCursor();
        $m = is_array($v) ? (string) ($v['mode'] ?? 'all') : 'all';
        return in_array($m, VIS_MODES, true) ? $m : 'all';
    } catch (Throwable $_) { return 'all'; }
}

/** Le mode qui s'applique : « code » sans mot de passe posé = tout le monde (il n'y a rien à demander) */
function vis_effective_mode(PDO $pdo): string
{
    $m = vis_mode($pdo);
    return $m === 'code' && !vis_code_exists() ? 'all' : $m;
}

function vis_code_exists(): bool { return function_exists('glock_info') && !empty(glock_info()['locked']); }

function vis_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/* ═══════════ Ce qui sort : vues temporaires ═══════════ */

/**
 * Le temps d'une requête, des vues temporaires du même nom cachent les éléments confidentiels ($conf) et les images masquées
 * ($masked). Posées après private_events_shadow() : une vue déjà là est reprise (enveloppée), une copie temporaire (⚖️) est
 * vidée de ce qui doit partir. Rien n'est écrit dans la base. false : le masquage a échoué (la requête doit alors être refusée).
 */
function vis_shadow(PDO $pdo, bool $conf = true, bool $masked = true, bool $never = true): bool
{
    if (!vis_shadow_elements($pdo, $conf, $masked)) { return false; }
    if (!$conf) { return true; }
    require_once __DIR__ . '/visibilite_annexes.php'; // les lignes rattachées à un élément caché, dans toutes les autres tables
    return (!$never || vis_never_shadow($pdo)) && vis_annex_shadow($pdo);
}

/**
 * 🔐 ✉️ Les images et documents qui ne sortent jamais et qu'un invité ne voit pas, même reliés à une personne visible ou rangés aussi
 * ailleurs : dans un dossier confidentiel ou protégé (ou joints à une de ses pistes), dans une lettre encore scellée. [id => true]
 * Lu dans main : les vues ont déjà retiré les dossiers 🔐, plus rien ne dirait qu'ils le sont.
 */
function vis_never_media(PDO $pdo): array
{
    static $memo = [];
    $k = spl_object_id($pdo);
    if (isset($memo[$k])) { return $memo[$k]; }
    if (!function_exists('sealed_letter_media_ids')) { require_once __DIR__ . '/heritage_tools.php'; }
    $never = sealed_letter_media_ids($pdo); $in = [];
    if (vis_table_exists($pdo, 'investigation_conf')) { $in[] = "SELECT investigation_id FROM main.investigation_conf WHERE conf=1 OR COALESCE(lock_hash,'')<>''"; }
    if (vis_has_table($pdo)) { $in[] = 'SELECT entity_id FROM main.' . VIS_TABLE . " WHERE entity_type='investigation' AND confidential=1"; }
    $in = '(' . implode(' UNION ALL ', $in) . ')'; $sql = [];
    if ($in !== '()' && vis_table_exists($pdo, 'investigation_media')) { $sql[] = "SELECT media_id FROM main.investigation_media WHERE investigation_id IN $in"; }
    if ($in !== '()' && vis_table_exists($pdo, 'investigation_item_links')) { $sql[] = "SELECT l.entity_id FROM main.investigation_item_links l JOIN main.investigation_items i ON i.id=l.investigation_item_id WHERE l.entity_type='media' AND i.investigation_id IN $in"; }
    // 📒 les photos d'un album confidentiel : même règle que celles d'un dossier confidentiel
    if (vis_table_exists($pdo, 'photo_album_items') && vis_has_col($pdo, 'photo_albums', 'is_private')) { $sql[] = 'SELECT i.media_id FROM main.photo_album_items i JOIN main.photo_albums a ON a.id=i.album_id WHERE a.is_private=1'; }
    foreach ($sql as $q) { foreach ($pdo->query($q)->fetchAll(PDO::FETCH_COLUMN) as $id) { $never[(int) $id] = true; } }
    return $memo[$k] = $never;
}

/**
 * Cette demande garde-t-elle les images de vis_never_media() ? Un export « tout, pour moi » (ni « Pour partager », ni « Mode
 * confidentialité », ni « sans les vivants »), oui ; la copie 📤 aussi : elle les retire et les compte elle-même (family_share_build).
 */
function vis_never_kept(string $action): bool
{
    if (vis_kiosk()) { return false; }
    if (in_array($action, ['family_share_preview', 'family_share_export'], true)) { return true; }
    return in_array($action, [...VIS_PRIVACY_EXPORTS, 'export_gedcom', 'gedcom_rapport_export', 'export_plus'], true) && !export_option_enabled('share', $action === 'export_plus') // (« Pour partager » d'office pour les paquets)
        && !export_privacy_enabled() && export_option_enabled('include_living') && !in_array($_GET['target'] ?? '', ['geneanet', 'ancestry'], true);
}

/** Les éléments eux-mêmes et leurs liens directs (sans les tables annexes : vis_shadow) */
function vis_shadow_elements(PDO $pdo, bool $conf = true, bool $masked = true): bool
{
    static $done = [];
    $k = spl_object_id($pdo) . ($conf ? 'c' : '') . ($masked ? 'm' : '');
    if (isset($done[$k])) { return true; }
    $done[$k] = true;
    if (!vis_has_table($pdo)) { return true; }
    try {
        $any = $pdo->query('SELECT 1 FROM main.' . VIS_TABLE . ' WHERE ' . ($conf ? 'confidential=1' : '0') . ($masked ? " OR (masked=1 AND entity_type='media')" : '') . ' LIMIT 1')->fetchColumn();
        if (!$any) { return true; }
        $V = 'main.' . VIS_TABLE;
        $c = static fn(string $kind): string => $conf ? "(SELECT entity_id FROM $V WHERE entity_type='$kind' AND confidential=1)" : '(SELECT NULL WHERE 0)';
        $mediaOut = '(SELECT entity_id FROM ' . $V . " WHERE entity_type='media' AND (" . ($conf ? 'confidential=1' : '0') . ($masked ? ' OR masked=1' : '') . '))';
        // une image jointe seulement à une source confidentielle part avec elle (comme pour un événement confidentiel)
        $srcOnly = $conf ? " AND NOT (id IN (SELECT media_id FROM main.media_links WHERE entity_type='source' AND entity_id IN {$c('source')})"
            . " AND id NOT IN (SELECT media_id FROM main.media_links WHERE NOT (entity_type='source' AND entity_id IN {$c('source')})))" : '';
        // de même une photo rangée seulement à un lieu confidentiel (media.place_id, aucun autre lien)
        $placeOnly = $conf && vis_has_col($pdo, 'media', 'place_id') ? " AND NOT (COALESCE(place_id,0) IN {$c('place')} AND id NOT IN (SELECT media_id FROM main.media_links))" : '';
        $ownOf = static fn(string $col): string => "NOT ((entity_type IN ('media','medium') AND $col IN $mediaOut) OR (entity_type='source' AND $col IN {$c('source')}) OR (entity_type='place' AND $col IN {$c('place')}))";
        $conds = [
            'media' => "id NOT IN $mediaOut$srcOnly$placeOnly",
            'media_links' => "media_id NOT IN $mediaOut AND NOT (entity_type='source' AND entity_id IN {$c('source')})",
            'notes' => "id NOT IN {$c('note')} AND " . $ownOf('entity_id'),
            'sources' => "id NOT IN {$c('source')}",
            'source_links' => "source_record_id NOT IN {$c('source')} AND " . $ownOf('entity_id'),
            'places' => "id NOT IN {$c('place')}",
            'custom_lists' => "id NOT IN {$c('list')}",
            'boards' => "id NOT IN {$c('board')}",
            'investigations' => "id NOT IN {$c('investigation')}",
        ];
        if (!$conf) { $conds = array_intersect_key($conds, ['media' => 1, 'media_links' => 1, 'source_links' => 1, 'notes' => 1]); }
        $temp = [];
        foreach ($pdo->query("SELECT name, type, sql FROM temp.sqlite_master WHERE type IN ('table','view')")->fetchAll(PDO::FETCH_ASSOC) as $r) { $temp[$r['name']] = $r; }
        foreach ($conds as $t => $where) {
            if (!vis_table_exists($pdo, $t)) { continue; }
            if ($t === 'source_links' && !vis_has_col($pdo, $t, 'source_record_id')) { continue; }
            if (isset($temp[$t]) && $temp[$t]['type'] === 'table') { $pdo->exec("DELETE FROM temp.$t WHERE NOT ($where)"); continue; } // ⚖️ une copie filtrée
            if (isset($temp[$t])) { // une vue de private_events_shadow : on l'enveloppe
                $old = preg_replace('/^\s*CREATE\s+(TEMP\s+|TEMPORARY\s+)?VIEW\s+("?[\w]+"?\s+)AS\s+/is', '', (string) $temp[$t]['sql']);
                if ($old === null || $old === (string) $temp[$t]['sql']) { throw new RuntimeException("vue $t illisible"); }
                $pdo->exec("DROP VIEW temp.$t");
                $pdo->exec("CREATE TEMP VIEW $t AS SELECT * FROM ($old) WHERE $where");
                continue;
            }
            $pdo->exec("CREATE TEMP VIEW $t AS SELECT * FROM main.$t WHERE $where");
        }
        return true;
    } catch (Throwable $e) {
        error_log('LCNDA : éléments confidentiels non retirés : ' . $e->getMessage());
        return false;
    }
}

/** Les vues pour cette requête (api.php, juste après private_events_shadow). false : refuser la requête. */
function vis_shadow_for(PDO $pdo, string $action, bool $isWrite): bool
{
    $ok = true;
    $out = function_exists('private_events_hidden_for') && private_events_hidden_for($action, $isWrite);
    if ($out) { $ok = vis_shadow_elements($pdo, true, true); }
    elseif (!$isWrite && vis_no_masked_action($action)) { $ok = vis_shadow_elements($pdo, false, true); }
    // 👀 réglage du propriétaire « Masquer les personnes vivantes et confidentielles » : toute lecture d'un invité (consultation, réseau)
    if ($ok && !$isWrite && vis_kiosk() && vis_guests_hide($pdo)) { $ok = vis_guests_shadow($pdo); $GLOBALS['LCNDA_VIS_NOMS'] = $pdo; if ($ok) { vis_guests_typed($pdo); } }
    // ⤓ un export « Mode confidentialité » (ou sans les vivants) : ce qui est joint à une fiche laissée de côté part avec elle. Le GEDCOM
    // et ses cousins (export_plus) font eux-mêmes ce tri, et comptent ce qu'ils retirent (gedcom_share_hidden).
    elseif ($ok && in_array($action, VIS_PRIVACY_EXPORTS, true)) {
        require_once __DIR__ . '/vivants.php';
        $ids = vivants_export_hidden($pdo);
        if ($ids) { vis_guest_hidden_ids($pdo, $ids); $ok = vis_guests_shadow($pdo); }
    }
    if ($ok && $out) { require_once __DIR__ . '/visibilite_annexes.php'; $ok = (vis_never_kept($action) || vis_never_shadow($pdo)) && vis_annex_shadow($pdo); } // en dernier : ce qui est rattaché à tout ce qui vient d'être caché
    return $ok;
}

/* ═══════════ 👀 Ce que voient les invités (consultation / kiosque et appareils invités du réseau) ═══════════
 * Au départ (comme avant) : les invités voient les personnes vivantes et les fiches confidentielles dans Personnes, la fiche, la
 * carte, la recherche et l'arbre (beaucoup de modules les cachent déjà d'eux-mêmes). Réglage du propriétaire, rangé dans la base
 * (app_settings « lcnda-vis-guests », hors « genealogie-… » : save_settings ne peut pas l'écrire ; un invité n'écrit rien :
 * kiosk_guard, lan_guest_route) : {"hide": true} → le temps d'une lecture d'invité, des vues temporaires (rien n'est écrit) :
 *  - persons : une fiche vivante (sauf un animal) ou confidentielle reste à sa place dans l'arbre, mais devient « Personne vivante »
 *    ou « Fiche confidentielle » (même texte que les modules, cpl_person…) : ni nom, ni autre prénom, ni portrait, ni métier, ni
 *    description ; son sexe, son statut et ses liens de famille restent (l'arbre garde sa forme) ;
 *  - ses événements, autres noms et témoignages : absents ; les événements d'un couple dont l'un est caché aussi (pas de date de mariage) ;
 *  - notes, médias liés, sources liées (entity_type / entity_id) : sans ce qui est joint à elle, à ses événements, à sa famille ; une
 *    image jointe seulement à elle part aussi ;
 *  - la recherche (rfr_person_run, lib/recherche_fr.php) ne la trouve pas par son vrai nom ;
 *  - son nom écrit à la main dans un texte (note, légende, titre, source…) devient « Personne vivante » (vis_guests_texts, à la sortie).
 * Le propriétaire (fenêtre principale hors consultation) n'est jamais concerné. */
const VIS_GUESTS_KEY = 'lcnda-vis-guests';

function vis_guests_hide(PDO $pdo): bool
{
    static $memo = [];
    $k = spl_object_id($pdo);
    if (isset($memo[$k])) { return $memo[$k]; }
    try {
        if (!vis_table_exists($pdo, 'app_settings')) { return $memo[$k] = false; }
        $s = $pdo->prepare('SELECT value FROM main.app_settings WHERE key=?'); $s->execute([VIS_GUESTS_KEY]);
        $v = json_decode((string) ($s->fetchColumn() ?: ''), true); $s->closeCursor();
        return $memo[$k] = is_array($v) && !empty($v['hide']);
    } catch (Throwable $_) { return $memo[$k] = false; }
}

/** Les vues de vis_guests_shadow sont-elles posées pour cette requête ? (la recherche s'en sert) */
function vis_guests_masking(?bool $set = null): bool
{
    static $on = false;
    if ($set !== null) { $on = $set; }
    return $on;
}

/**
 * Les fiches cachées aux invités quand le réglage est allumé : id => 'living' | 'private'. La règle de tout ce qui sort (lib/vivants.php) :
 * confidentielle, marquée vivante, ou probablement vivante (née il y a moins de 100 ans, sans décès connu) — après un import GEDCOM,
 * presque aucune fiche n'est marquée « Vivant ». Un animal n'est caché que s'il est confidentiel.
 */
function vis_guest_hidden_ids(PDO $pdo, ?array $set = null): array
{
    static $memo = [];
    $k = spl_object_id($pdo);
    if ($set !== null) { $memo[$k] = $set; } // un export « Mode confidentialité » : ses propres options (vis_shadow_for)
    if (isset($memo[$k])) { return $memo[$k]; }
    $run = static function () use ($pdo): array {
        require_once __DIR__ . '/vivants.php';
        $kind = vis_has_col($pdo, 'persons', 'kind') ? "COALESCE(kind,'')<>'animal'" : '1';
        return vivants_hidden($pdo, $pdo->query("SELECT id, living_status, is_private FROM main.persons WHERE COALESCE(is_private,0)=1 OR $kind")->fetchAll(PDO::FETCH_ASSOC));
    };
    // gardé tant que les fiches ne changent pas ; tout est lu dans main.* : juste aussi derrière les vues déjà posées
    return $memo[$k] = function_exists('calc_cached')
        ? calc_cached($pdo, 'vis_invites', ['persons', 'events', 'event_types', 'families', 'family_children', 'census_members', 'census_records'], [date_ici('Y')], $run, true, true) : $run();
}

/** La condition SQL « cette fiche est cachée aux invités » sur l'alias $a de persons (temp.vis_hid_person : les n°, posés une fois par requête) */
function vis_guest_hidden_sql(PDO $pdo, string $a = 'p'): string
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (!isset($done[$k])) {
        $pdo->exec('CREATE TEMP TABLE IF NOT EXISTS vis_hid_person (id INTEGER PRIMARY KEY)');
        $pdo->prepare('INSERT OR IGNORE INTO temp.vis_hid_person(id) SELECT value FROM json_each(?)')->execute([json_encode(array_keys(vis_guest_hidden_ids($pdo)))]);
        $done[$k] = true;
    }
    return "($a.id IN (SELECT id FROM temp.vis_hid_person))";
}

/** POST vis_guests {hide: 0|1} : seulement le propriétaire (un invité ne peut rien écrire : kiosk_guard / lan_guest_route ; revérifié ici) */
function vis_guests_set(PDO $pdo, array $d): array
{
    if (vis_kiosk() || (function_exists('lan_device') && lan_device())) { throw new LcndaBadInput(i18n_t('Mode consultation : rien ne peut être modifié.')); }
    $before = vis_guests_hide($pdo);
    $hide = !empty($d['hide']) && $d['hide'] !== '0' && $d['hide'] !== 'false';
    $pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP)')->execute([VIS_GUESTS_KEY, json_encode(['hide' => $hide])]);
    return ['hide' => $hide, 'before' => $before];
}

/**
 * Ce que cette requête cache : '' si rien n'est filtré. À mettre dans la signature d'un résultat gardé sur le disque : les comptes d'une
 * table peuvent être les mêmes avec et sans les vues (une personne cachée sans aucun événement), pas le résultat (les noms).
 */
function vis_filter_sig(PDO $pdo): string
{
    $o = $pdo->query("SELECT name, sql FROM temp.sqlite_master WHERE name IN (SELECT name FROM main.sqlite_master WHERE type='table') ORDER BY name")->fetchAll(PDO::FETCH_KEY_PAIR);
    if (!$o) { return ''; }
    foreach ($pdo->query("SELECT name FROM temp.sqlite_master WHERE type='table' AND substr(name, 1, 8)='vis_hid_' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN) as $t) {
        $o[$t] = $pdo->query("SELECT count(*)||'.'||total(id*(id%97+1)) FROM temp.\"$t\"")->fetchColumn();
    }
    if (vis_has_table($pdo)) { $o[VIS_TABLE] = $pdo->query("SELECT count(*)||'.'||COALESCE(max(updated_at),'')||'.'||total(entity_id*(1+confidential+2*masked)) FROM main." . VIS_TABLE)->fetchColumn(); }
    return md5((string) json_encode($o));
}

function vis_guests_shadow(PDO $pdo): bool
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (isset($done[$k])) { return $done[$k]; }
    try {
        if (!vis_table_exists($pdo, 'persons')) { return $done[$k] = true; }
        $pc = array_column($pdo->query('PRAGMA main.table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), null, 'name');
        if (!isset($pc['is_private'], $pc['living_status'])) { return $done[$k] = true; }
        $hidOf = static fn(string $a): string => vis_guest_hidden_sql($pdo, $a);
        $hidOf('p');
        $HID = '(SELECT id FROM temp.vis_hid_person)';
        if (!$pdo->query("SELECT 1 FROM $HID LIMIT 1")->fetchColumn()) { vis_guests_masking(true); return $done[$k] = true; } // personne à cacher
        $HF = vis_table_exists($pdo, 'families') ? "(SELECT id FROM main.families WHERE partner1_id IN $HID OR partner2_id IN $HID)" : '(SELECT NULL WHERE 0)';
        $HE = "(SELECT id FROM main.events WHERE COALESCE(person_id,0) IN $HID" . (vis_has_col($pdo, 'events', 'family_id') ? " OR COALESCE(family_id,0) IN $HF" : '') . ')';
        $temp = [];
        foreach ($pdo->query("SELECT name, type, sql FROM temp.sqlite_master WHERE type IN ('table','view')")->fetchAll(PDO::FETCH_ASSOC) as $r) { $temp[$r['name']] = $r; }
        $old = static function (string $t) use ($temp): string { // la requête d'une vue déjà posée (événements confidentiels, éléments confidentiels)
            $sql = (string) $temp[$t]['sql'];
            $o = preg_replace('/^\s*CREATE\s+(TEMP\s+|TEMPORARY\s+)?VIEW\s+("?[\w]+"?\s+)AS\s+/is', '', $sql);
            if ($o === null || $o === $sql) { throw new RuntimeException("vue $t illisible"); }
            return $o;
        };
        $filter = static function (string $t, string $where) use ($pdo, $temp, $old): void {
            if (isset($temp[$t]) && $temp[$t]['type'] === 'table') { $pdo->exec("DELETE FROM temp.\"$t\" WHERE NOT ($where)"); return; } // ⚖️ une copie filtrée
            if (isset($temp[$t])) { $o = $old($t); $pdo->exec("DROP VIEW temp.\"$t\""); $pdo->exec("CREATE TEMP VIEW \"$t\" AS SELECT * FROM ($o) WHERE $where"); return; }
            $pdo->exec("CREATE TEMP VIEW \"$t\" AS SELECT * FROM main.\"$t\" WHERE $where");
        };
        // 1. la fiche elle-même : à sa place, sans rien qui la nomme ou la décrive
        $keep = ['id', 'gender', 'is_private', 'kind', 'is_start', 'is_locked', 'is_bookmarked', 'spouse_status', 'children_status', 'created_at', 'updated_at', 'outside_genealogy', 'uid'];
        $lab = 'CASE WHEN COALESCE(is_private,0)=1 THEN ' . $pdo->quote(i18n_t('Fiche confidentielle')) . ' ELSE ' . $pdo->quote(i18n_t('Personne vivante')) . ' END';
        $cols = []; $sets = [];
        foreach ($pc as $name => $c) {
            $q = '"' . str_replace('"', '""', (string) $name) . '"';
            if (in_array($name, $keep, true) || preg_match('/^(show_|no_)/', (string) $name)) { $cols[] = $q; continue; }
            if ($name === 'living_status') { // probablement vivante : « vivante » pour les modules qui cachent les vivants d'eux-mêmes
                $cols[] = "CASE WHEN COALESCE(is_private,0)=0 AND " . $hidOf('persons_') . " THEN 'living' ELSE $q END AS $q";
                $sets[] = "$q = CASE WHEN COALESCE(is_private,0)=0 THEN 'living' ELSE $q END";
                continue;
            }
            $type = strtoupper((string) $c['type']);
            $blank = $name === 'first_name' ? $lab : ($c['dflt_value'] !== null && $name !== 'surname_group_id' && $name !== 'portrait_media_id' ? (string) $c['dflt_value'] : (preg_match('/INT|REAL|NUM|FLOA|DOUB/', $type) ? 'NULL' : "''"));
            $cols[] = "CASE WHEN " . $hidOf('persons_') . " THEN $blank ELSE $q END AS $q";
            $sets[] = "$q = $blank";
        }
        if (isset($temp['persons']) && $temp['persons']['type'] === 'table') {
            $pdo->exec('UPDATE temp.persons SET ' . implode(', ', $sets) . ' WHERE ' . $hidOf('persons'));
        } else {
            $from = isset($temp['persons']) ? '(' . $old('persons') . ')' : 'main.persons';
            if (isset($temp['persons'])) { $pdo->exec('DROP VIEW temp.persons'); }
            $pdo->exec('CREATE TEMP VIEW persons AS SELECT ' . implode(', ', $cols) . " FROM $from AS persons_");
        }
        // 2. ce qui la touche, dans les tables lues par les écrans principaux (les mêmes que private_events_shadow, plus les autres
        //    noms) ; toutes les autres tables à person_id, event_id, media_id… : vis_annex_shadow (lib/visibilite_annexes.php), juste après.
        if (vis_table_exists($pdo, 'events')) { $filter('events', "id NOT IN $HE"); } // $HE se lit dans main, pas dans la vue
        if (vis_table_exists($pdo, 'name_variants')) { $filter('name_variants', "COALESCE(person_id,0) NOT IN $HID"); }
        if (vis_table_exists($pdo, 'event_witnesses')) { $filter('event_witnesses', "COALESCE(person_id,0) NOT IN $HID" . (vis_has_col($pdo, 'event_witnesses', 'event_id') ? " AND COALESCE(event_id,0) NOT IN $HE" : '')); }
        // 3. ce qui lui est joint (entity_type / entity_id) : notes, médias liés, sources liées
        $ent = "(entity_type='person' AND COALESCE(entity_id,0) IN $HID) OR (entity_type='event' AND COALESCE(entity_id,0) IN $HE) OR (entity_type='family' AND COALESCE(entity_id,0) IN $HF)";
        foreach (['notes', 'media_links', 'source_links'] as $t) {
            if (vis_table_exists($pdo, $t) && vis_has_col($pdo, $t, 'entity_type') && vis_has_col($pdo, $t, 'entity_id')) { $filter($t, "NOT (COALESCE($ent, 0))"); }
        }
        // une image jointe seulement à une fiche cachée (ou à ses événements, à sa famille) part aussi ; son portrait aussi
        if (vis_table_exists($pdo, 'media') && vis_table_exists($pdo, 'media_links')) {
            $portrait = isset($pc['portrait_media_id']) ? " OR id IN (SELECT portrait_media_id FROM main.persons hp WHERE portrait_media_id IS NOT NULL AND {$hidOf('hp')} AND portrait_media_id NOT IN (SELECT portrait_media_id FROM main.persons hq WHERE portrait_media_id IS NOT NULL AND NOT {$hidOf('hq')}))" : '';
            $filter('media', "NOT ((id IN (SELECT media_id FROM main.media_links WHERE $ent) AND id NOT IN (SELECT media_id FROM main.media_links WHERE NOT (COALESCE($ent, 0))))$portrait)");
        }
        // une source citée seulement pour une fiche cachée (« Acte de naissance de … ») part de même
        if (vis_table_exists($pdo, 'sources') && vis_has_col($pdo, 'source_links', 'source_record_id')) {
            $filter('sources', "NOT (id IN (SELECT source_record_id FROM main.source_links WHERE $ent) AND id NOT IN (SELECT source_record_id FROM main.source_links WHERE source_record_id IS NOT NULL AND NOT (COALESCE($ent, 0))))");
        }
        vis_guests_masking(true);
        return $done[$k] = true;
    } catch (Throwable $e) {
        error_log('LCNDA : personnes vivantes et confidentielles non masquées pour un invité : ' . $e->getMessage());
        return $done[$k] = false;
    }
}

function vis_no_masked_action(string $action): bool
{
    foreach (VIS_NO_MASKED_PREFIXES as $p) { if (str_starts_with($action, $p)) { return true; } }
    return false;
}

/* ═══════════ À l'écran : la page ne reçoit jamais le nom d'une image masquée ═══════════ */

function vis_ph(int $id): string { return VIS_PH . '/' . $id . '.svg'; }

/** Appelé juste après db() dans api.php : prépare le filtre des réponses et remet les vrais noms dans ce que la page renvoie. */
function vis_request_begin(PDO $pdo, string $action, bool $isWrite, mixed &$payload): void
{
    $GLOBALS['LCNDA_VIS_PAIRS'] = null;
    $masked = vis_masked($pdo);
    $GLOBALS['LCNDA_VIS_MASKED_IDS'] = $masked;
    if (!$masked) { return; }
    if (!is_file(vis_marker_path())) { vis_marker_write($pdo); } // une base restaurée, copiée ou déplacée : le repère de router.php est refait
    $pairs = []; $back = [];
    foreach ($masked as $id => $m) {
        $ph = vis_ph((int) $id);
        foreach (array_unique(array_filter([$m['filename'], $m['thumbnail']])) as $f) {
            $back[$ph] = $back[$ph] ?? $m['filename'];
            if ($f === $m['thumbnail'] && $f !== $m['filename']) { $back[$ph . '#t'] = $f; }
            foreach ([json_encode($f, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), json_encode($f, JSON_UNESCAPED_UNICODE), json_encode($f)] as $enc) {
                $pairs[$enc] = json_encode($ph, JSON_UNESCAPED_SLASHES);
            }
            foreach (['media/' . $f, 'media/' . rawurlencode($f), 'media/' . implode('/', array_map('rawurlencode', explode('/', $f)))] as $u) {
                $pairs[$u] = 'media/' . $ph;
                $pairs[str_replace('/', '\/', $u)] = 'media\/' . str_replace('/', '\/', $ph);
                $pairs[json_encode($u, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)] = json_encode('media/' . $ph);
            }
        }
    }
    uksort($pairs, static fn($a, $b) => strlen((string) $b) <=> strlen((string) $a)); // les plus longs d'abord
    $GLOBALS['LCNDA_VIS_PAIRS'] = $pairs;
    if ($isWrite && is_array($payload)) { $payload = vis_unmask_payload($payload, $back); }
}

/** Un « __masquee__/n.svg » renvoyé par la page (une fiche enregistrée telle qu'elle a été lue) redevient le vrai nom. */
function vis_unmask_payload(mixed $v, array $back): mixed
{
    if (is_array($v)) { foreach ($v as $k => $x) { $v[$k] = vis_unmask_payload($x, $back); } return $v; }
    if (!is_string($v) || !str_contains($v, VIS_PH . '/')) { return $v; }
    return (string) preg_replace_callback('#(media/)?' . VIS_PH . '/(\d+)\.svg#', static function ($m) use ($back) {
        $ph = VIS_PH . '/' . $m[2] . '.svg';
        return isset($back[$ph]) ? ($m[1] ?? '') . $back[$ph] : $m[0];
    }, $v);
}

/** json_response() : le texte JSON sans aucun nom de fichier d'image masquée (bootstrap.php) */
function vis_json_filter(string $json): string
{
    if (($GLOBALS['LCNDA_VIS_NOMS'] ?? null) instanceof PDO) { $json = vis_guests_texts($GLOBALS['LCNDA_VIS_NOMS'], $json); }
    $json = vis_guest_words($json);
    $pairs = $GLOBALS['LCNDA_VIS_PAIRS'] ?? null;
    if (!$pairs || !empty($GLOBALS['LCNDA_VIS_OFF'])) { return $json; }
    return strtr($json, $pairs);
}

/**
 * Les noms des personnes cachées aux invités (lib/noms_caches.php) : « Fiche confidentielle » et « Personne vivante » => [nom => nom
 * sans accents]. Gardé tant que les fiches ne changent pas ; tout est lu dans main.*.
 */
function vis_guest_names(PDO $pdo): array
{
    static $memo = [];
    $k = spl_object_id($pdo);
    if (isset($memo[$k])) { return $memo[$k]; }
    require_once __DIR__ . '/noms_caches.php';
    $run = static function () use ($pdo): array {
        $hidden = vis_guest_hidden_ids($pdo); $shown = []; $out = ['noms' => [], 'entiers' => []];
        foreach ($pdo->query('SELECT id FROM main.persons') as $p) { if (!isset($hidden[(int) $p['id']])) { $shown[(int) $p['id']] = true; } }
        $priv = array_filter($hidden, static fn($h) => $h === 'private');
        foreach (['Fiche confidentielle' => $priv, 'Personne vivante' => array_diff_key($hidden, $priv)] as $label => $ids) {
            foreach (noms_caches($pdo, $ids, $shown) as $n) { $key = noms_plier($n); $out['noms'][$label][$n] = $key; if ($e = noms_entiers($key)) { $out['entiers'][$key] = $e; } }
        }
        return $out;
    };
    $r = function_exists('calc_cached') ? calc_cached($pdo, 'vis_noms', ['persons', 'name_variants', 'events', 'event_types', 'families', 'family_children', 'census_members', 'census_records'], [date_ici('Y')], $run, true, true) : $run();
    foreach ($r['entiers'] as $key => $list) { foreach ($list as $full) { noms_entiers((string) $key, $full); } }
    return $memo[$k] = $r['noms'];
}

/** Ceux de ces noms dont tous les mots sont quelque part dans ce texte (souvent aucun) : « Personne vivante » => [nom…] */
function vis_guest_names_in(PDO $pdo, string $text): array
{
    $lists = vis_guest_names($pdo); $some = [];
    $here = array_fill_keys(explode(' ', noms_plier($text)), true);
    foreach ($lists as $label => $names) { foreach ($names as $n => $key) { foreach (explode(' ', trim($key)) as $w) { if (!isset($here[$w])) { continue 2; } } $some[$label][] = (string) $n; } }
    return $some;
}

/**
 * 👀 « Masquer » allumé, un invité cherche le nom entier d'une personne cachée : la lecture se fait avec des mots qui ne sont nulle part,
 * et la réponse redit les siens (vis_json_filter). C'est exactement la réponse faite à un nom absent de cette généalogie.
 */
function vis_guests_typed(PDO $pdo): void
{
    $typed = []; array_walk_recursive($_GET, static function ($v, $k) use (&$typed): void { if ($k !== 'action' && is_string($v) && preg_match('/\pL[^\pL]+\pL/u', $v = mb_scrub($v, 'UTF-8'))) { $typed[] = $v; } });
    $names = $typed ? array_merge(...array_values(vis_guest_names_in($pdo, implode(' ', $typed)) ?: [[]])) : [];
    if (!$names) { return; }
    $GLOBALS['LCNDA_VIS_TAPES'] = [];
    $autre = static function (string $mot): string { $x = 'zq' . strtr(bin2hex(random_bytes(3)), '0123456789abcdef', 'bdfghjklmpqrtvwx'); $GLOBALS['LCNDA_VIS_TAPES'][$x] = $mot; return $x; };
    array_walk_recursive($_GET, static function (&$v, $k) use ($names, $autre): void {
        if (!is_string($v) || $k === 'action') { return; }
        $text = mb_scrub($v, 'UTF-8');
        foreach (noms_presents($text, $names) as $n) {
            $new = preg_replace_callback(noms_re($n, true), static fn(array $m): string => (string) preg_replace_callback('/[\pL\p{Mn}]+/u', static fn(array $w): string => $autre($w[0]), $m[0]), $text, -1, $fait);
            $key = noms_plier($n); $mots = explode(' ', trim($key));
            if (!$fait && !noms_entiers($key) && count(explode(' ', trim(noms_plier($text)))) <= count($mots) + 2) { // les mêmes mots, dans un autre ordre ou séparés par une année, une commune
                $new = preg_replace_callback('/[\pL\p{Mn}]+/u', static fn(array $w): string => in_array(trim(noms_plier($w[0])), $mots, true) ? $autre($w[0]) : $w[0], $text);
            }
            if (is_string($new)) { $v = $text = $new; }
        }
    });
}

/** Les mots tapés par l'invité, redits tels quels (vis_guests_typed en a pris d'autres pour lire) */
function vis_guest_words(string $s): string
{
    $typed = $GLOBALS['LCNDA_VIS_TAPES'] ?? [];
    return $typed ? str_ireplace(array_keys($typed), array_values($typed), $s) : $s;
}

/** 👀 « Masquer » allumé : la réponse à un invité ne dit pas non plus leur nom dans un texte écrit à la main (note, légende, titre, source…) */
function vis_guests_texts(PDO $pdo, string $json): string
{
    $some = vis_guest_names_in($pdo, (string) preg_replace('/\\\\(?:u[0-9a-f]{4}|.)/i', ' ', $json));
    if (!$some) { return $json; }
    $out = preg_replace_callback('/"(?:filename|thumbnail|img)":"(?:[^"\\\\]++|\\\\.)*+"(*SKIP)(*F)|"((?:[^"\\\\]++|\\\\.)*+)"(:?)/s', static function (array $m) use ($some): string {
        if (strlen($m[1]) < 5 || str_starts_with($m[1], 'data:')) { return $m[0]; } // un mot trop court, une image
        $t = str_contains($m[1], '\\') ? json_decode('"' . $m[1] . '"') : $m[1];
        if (!is_string($t)) { return $m[0]; }
        $o = $t; foreach ($some as $label => $names) { $o = noms_retirer($o, $names, $label); }
        return $o === $t ? $m[0] : json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) . $m[2]; // une clé (« nom »: …) suit la même règle
    }, $json);
    return is_string($out) ? $out : (string) json_encode(['error' => i18n_t('Lecture impossible.')], JSON_UNESCAPED_UNICODE); // jamais la réponse avec les noms
}

/* ═══════════ Fichiers : router.php ═══════════ */

/** Le chemin de la base ouverte (même règle que active_database_path, sans charger bootstrap.php) */
function vis_router_db_path(): string
{
    $sel = DATA_DIR . '/active_database.txt';
    $key = is_file($sel) ? trim((string) file_get_contents($sel)) : '';
    if ($key !== '' && preg_match('#^data/(bases/)?[A-Za-z0-9._ -]+\.(sqlite|db)$#i', $key) && is_file(DATA_DIR . '/' . substr($key, 5))) { return DATA_DIR . '/' . substr($key, 5); }
    return DATA_DIR . '/genealogy.sqlite';
}

function vis_marker_path(?string $db = null): string { return DATA_DIR . '/visibilite-' . substr(sha1((string) ($db ?? (defined('DB_PATH') ? DB_PATH : vis_router_db_path()))), 0, 12) . '.json'; }

function vis_secret(bool $create): string
{
    $f = DATA_DIR . '/visibilite-cle.txt';
    if (is_file($f)) { $s = trim((string) file_get_contents($f)); if (strlen($s) >= 32) { return $s; } }
    if (!$create) { return ''; }
    $s = bin2hex(random_bytes(32));
    @file_put_contents($f, $s); @chmod($f, 0600);
    return $s;
}

function vis_token(string $file, int $slot): string { return substr(hash_hmac('sha256', $file . '|' . $slot, vis_secret(false)), 0, 32); }

/** Après une écriture : ce que router.php doit savoir des fichiers (noms, sans rien d'autre), pour la base ouverte. */
function vis_marker_write(PDO $pdo): void
{
    $files = ['masked' => [], 'conf' => [], 'mode' => vis_effective_mode($pdo)];
    if (vis_has_table($pdo)) {
        $st = $pdo->query('SELECT v.confidential, v.masked, m.filename, m.thumbnail FROM main.' . VIS_TABLE . " v JOIN main.media m ON m.id=v.entity_id WHERE v.entity_type='media' AND (v.confidential=1 OR v.masked=1)");
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
            foreach (array_filter([(string) $r['filename'], (string) $r['thumbnail']]) as $f) {
                if ((int) $r['masked'] === 1) { $files['masked'][] = $f; }
                if ((int) $r['confidential'] === 1) { $files['conf'][] = $f; }
            }
        }
        $st->closeCursor();
    }
    $path = vis_marker_path();
    if (!$files['masked'] && !$files['conf']) { if (is_file($path)) { @unlink($path); } return; }
    @file_put_contents($path, json_encode($files, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
}

/** Le nom d'un fichier de médias tel que l'ordinateur le lit : « //Photo.JPG » est le même fichier (majuscules, accents écrits de deux façons, « ./ ») */
function vis_file_key(string $relative): string
{
    if (!function_exists('ascii_fold')) { require_once __DIR__ . '/text.php'; }
    $root = realpath(MEDIA_DIR); $real = $root !== false ? realpath($root . '/' . $relative) : false;
    if ($real !== false && str_starts_with($real, $root . DIRECTORY_SEPARATOR)) { $relative = substr($real, strlen($root) + 1); }
    return strtolower(ascii_fold(trim((string) preg_replace('#[/\\\\]+#', '/', $relative), '/')));
}

/**
 * Les fichiers qu'un invité (consultation, wifi) ne reçoit jamais, même s'il en connaît le nom : ceux des images et documents que ses
 * écrans ne montrent pas (confidentiels, masqués, joints seulement à un événement ou une source confidentiels ; réglage « Masquer les
 * personnes… » allumé : joints seulement à une fiche cachée) et leurs anciennes versions. [nom => true] ; null : la base n'a pas
 * répondu (rien n'est servi). Gardé dans DATA_DIR/cache tant que la base ne change pas.
 */
function vis_guest_files(): ?array
{
    $db = vis_router_db_path();
    if (!is_file($db)) { return []; }
    clearstatcache();
    $state = []; $last = 0;
    foreach ([$db, $db . '-wal'] as $f) { $st = @stat($f); $state[] = $st ? [$st['mtime'], $st['size']] : null; $last = max($last, $st ? (int) $st['mtime'] : 0); }
    $sig = md5(json_encode([$state, date_ici('Y-m-d'), MEDIA_DIR, (int) @filemtime(__FILE__), 1]));
    $file = DATA_DIR . '/cache/vis-fichiers-' . substr(sha1($db), 0, 12) . '.json';
    $c = is_file($file) ? json_decode((string) @file_get_contents($file), true) : null;
    if (is_array($c) && ($c['sig'] ?? '') === $sig && is_array($c['files'] ?? null)) { return array_fill_keys($c['files'], true); }
    try {
        foreach (['private_events_shadow' => 'heritage_tools', 'i18n_t' => 'i18n', 'vis_annex_hidden' => 'visibilite_annexes'] as $fn => $lib) { if (!function_exists($fn)) { require_once __DIR__ . "/$lib.php"; } }
        $pdo = new PDO('sqlite:' . $db, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
        $pdo->exec('PRAGMA busy_timeout = 5000');
        $names = [];
        if (vis_table_exists($pdo, 'media')) {
            if (!private_events_shadow($pdo) || !vis_shadow_elements($pdo, true, true) || (vis_guests_hide($pdo) && !vis_guests_shadow($pdo)) || !vis_never_shadow($pdo)) { return null; }
            if (in_array('media', vis_annex_hidden($pdo), true)) {
                $in = 'IN (SELECT id FROM temp.vis_hid_media)';
                $sql = ["SELECT filename AS f FROM main.media WHERE id $in", "SELECT thumbnail FROM main.media WHERE id $in"];
                foreach (['media_versions', 'media_originals'] as $t) { if (vis_has_col($pdo, $t, 'filename')) { $sql[] = "SELECT filename FROM main.$t WHERE media_id $in"; } }
                $names = array_map('vis_file_key', $pdo->query('SELECT f FROM (' . implode(' UNION ', $sql) . ") WHERE COALESCE(f,'')<>'' EXCEPT SELECT filename FROM media EXCEPT SELECT thumbnail FROM media")->fetchAll(PDO::FETCH_COLUMN));
            }
        }
    } catch (Throwable $e) {
        error_log('LCNDA : fichiers confidentiels non lus : ' . $e->getMessage());
        return null;
    }
    if ($last < time() - 1 && (is_dir(dirname($file)) || @mkdir(dirname($file), 0775, true))) { // une base écrite à l'instant : relue la prochaine fois
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        if (@file_put_contents($tmp, (string) json_encode(['sig' => $sig, 'files' => array_values(array_unique($names))])) !== false) { @rename($tmp, $file); } else { @unlink($tmp); }
    }
    return array_fill_keys($names, true);
}

/**
 * router.php, pour /media/… (après le verrou 🔐) : true si la réponse est faite ici (le carré neutre, ou un refus).
 * En consultation et pour un appareil invité : ni fichier confidentiel ni image masquée. Pour moi, dans les modes « code » et
 * « none » : une image masquée seulement avec le jeton de « 👁 Afficher cette fois ».
 */
function vis_router_media(string $relative): bool
{
    if (preg_match('#^' . VIS_PH . '/(\d+)\.svg$#', $relative, $m)) {
        if ((function_exists('lan_device') && lan_device()) || vis_router_kiosk()) { http_response_code(404); header('Cache-Control: no-store'); return true; } // invité : pas même le carré
        vis_router_placeholder((int) $m[1]); return true;
    }
    $guest = (function_exists('lan_device') && lan_device()) || vis_router_kiosk();
    $deny = static function (): bool { http_response_code(404); header('Content-Type: text/plain; charset=utf-8'); header('Cache-Control: no-store'); echo 'Introuvable'; return true; };
    if ($guest) { // d'après la base, pas le repère : il manque après une restauration, une copie ou un déplacement du dossier
        $hide = vis_guest_files();
        return $hide === null || isset($hide[vis_file_key($relative)]) ? $deny() : false;
    }
    $marker = vis_marker_path(vis_router_db_path());
    if (!is_file($marker)) { return false; }
    $files = json_decode((string) @file_get_contents($marker), true);
    if (!is_array($files)) { return false; }
    if (in_array($files['mode'] ?? 'all', ['code', 'none'], true) && in_array(vis_file_key($relative), array_map('vis_file_key', (array) ($files['masked'] ?? [])), true)) {
        $tok = is_string($_GET['vis'] ?? null) ? (string) $_GET['vis'] : '';
        $slot = intdiv(time(), 600);
        if ($tok === '' || vis_secret(false) === '' || !(hash_equals(vis_token($relative, $slot), $tok) || hash_equals(vis_token($relative, $slot - 1), $tok))) { return $deny(); }
    }
    return false;
}

function vis_router_kiosk(): bool
{
    $f = DATA_DIR . '/consultation.json';
    if (!is_file($f)) { return false; }
    $raw = json_decode((string) @file_get_contents($f), true);
    return is_array($raw) && !empty($raw['hash']);
}

/** Le carré neutre « 🙈 Image masquée · raison » (rien de l'image : ni forme, ni couleur) */
function vis_router_placeholder(int $id): void
{
    $reason = '';
    $db = vis_router_db_path();
    $guest = (function_exists('lan_device') && lan_device()) || vis_router_kiosk();
    if (!$guest && is_file($db)) {
        try {
            $pdo = new PDO('sqlite:' . $db, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
            $pdo->exec('PRAGMA busy_timeout = 2000');
            if ($pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='" . VIS_TABLE . "'")->fetchColumn()) {
                $s = $pdo->prepare('SELECT reason FROM ' . VIS_TABLE . " WHERE entity_type='media' AND entity_id=? AND masked=1"); $s->execute([$id]);
                $reason = (string) ($s->fetchColumn() ?: '');
            }
            $pdo = null;
        } catch (Throwable $_) { $reason = ''; }
    }
    if (!function_exists('i18n_t')) { require_once __DIR__ . '/i18n.php'; }
    $t = static fn(string $s): string => htmlspecialchars(function_exists('i18n_t') ? i18n_t($s) : $s, ENT_QUOTES | ENT_XML1, 'UTF-8');
    $r = $reason !== '' ? htmlspecialchars(mb_strimwidth(function_exists('i18n_t') ? i18n_t($reason) : $reason, 0, 40, '…'), ENT_QUOTES | ENT_XML1, 'UTF-8') : '';
    $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300" role="img" aria-label="' . $t('Image masquée') . '">'
        . '<style>.bg{fill:#e9e9e6}.tx{fill:#555;font:600 22px system-ui,Arial,sans-serif}.sm{fill:#555;font:16px system-ui,Arial,sans-serif}'
        . '@media (prefers-color-scheme:dark){.bg{fill:#2a2d34}.tx,.sm{fill:#a9adb6}}</style>'
        . '<rect class="bg" width="400" height="300"/><text x="200" y="128" text-anchor="middle" font-size="44">🙈</text>'
        . '<text class="tx" x="200" y="172" text-anchor="middle">' . $t('Image masquée') . '</text>'
        . ($r !== '' ? '<text class="sm" x="200" y="200" text-anchor="middle">' . $r . '</text>' : '') . '</svg>';
    header('Content-Type: image/svg+xml; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store, private');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'");
    echo $svg;
}

/* ═══════════ Les actions (api.php) ═══════════ */

function vis_kind_ok(string $kind): array
{
    if (!isset(VIS_KINDS[$kind])) { throw new LcndaBadInput(i18n_t('Cette sorte d’élément ne peut pas être rendue confidentielle.')); }
    return VIS_KINDS[$kind];
}

/** Le titre d'un élément (jamais un numéro) */
function vis_title(PDO $pdo, string $kind, int $id): ?string
{
    [$table, $expr] = vis_kind_ok($kind);
    if (!vis_table_exists($pdo, $table)) { return null; }
    if ($kind === 'event') {
        $s = $pdo->prepare("SELECT COALESCE(t.label,'') AS tl, COALESCE(e.date_text,'') AS d, p.first_name, p.middle_name, p.last_name FROM events e LEFT JOIN event_types t ON t.id=e.event_type_id LEFT JOIN persons p ON p.id=e.person_id WHERE e.id=?");
        $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if (!$r) { return null; }
        $who = trim((string) ($r['first_name'] ?? '') . ' ' . (string) ($r['last_name'] ?? ''));
        return trim(implode(' · ', array_filter([(string) $r['tl'] ?: i18n_t('Événement'), (string) $r['d'], $who])));
    }
    $from = vis_kiosk() ? $table : "main.$table"; // un invité, la consultation : seulement ce que leurs écrans montrent (les vues de cette demande)
    $s = $pdo->prepare("SELECT $expr FROM $from WHERE id=?");
    $s->execute([$id]); $v = $s->fetchColumn(); $s->closeCursor();
    if ($v === false) { return null; }
    $v = trim((string) $v);
    return $v !== '' ? $v : ($kind === 'person' ? i18n_t('Personne sans nom') : i18n_t('Sans titre'));
}

/** L'état d'un élément : {kind, id, title, confidential, masked, reason, can_mask, own} */
function vis_get(PDO $pdo, string $kind, int $id): array
{
    [$table, , $own] = vis_kind_ok($kind);
    $title = vis_title($pdo, $kind, $id);
    if ($title === null) { throw new LcndaBadInput(i18n_t('Cet élément n’existe plus.')); }
    $conf = false; $masked = false; $reason = '';
    if ($own) {
        if (vis_has_col($pdo, $table, $own)) { $s = $pdo->prepare("SELECT COALESCE($own,0) FROM main.$table WHERE id=?"); $s->execute([$id]); $conf = (int) $s->fetchColumn() === 1; $s->closeCursor(); }
    } elseif (vis_has_table($pdo)) {
        $s = $pdo->prepare('SELECT confidential, masked, reason FROM main.' . VIS_TABLE . ' WHERE entity_type=? AND entity_id=?'); $s->execute([$kind, $id]);
        $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if ($r) { $conf = (int) $r['confidential'] === 1; $masked = (int) $r['masked'] === 1; $reason = (string) $r['reason']; }
    }
    if (($conf || $masked) && $kind !== 'person' && vis_kiosk()) { throw new LcndaBadInput(i18n_t('Cet élément n’existe plus.')); }
    $canMask = false;
    if ($kind === 'media') { $s = $pdo->prepare('SELECT media_type, filename FROM media WHERE id=?'); $s->execute([$id]); $m = $s->fetch(PDO::FETCH_ASSOC) ?: []; $s->closeCursor(); $canMask = vis_is_image($m); }
    $living = false;
    if ($kind === 'person') { $s = $pdo->prepare("SELECT living_status FROM persons WHERE id=?"); $s->execute([$id]); $living = $s->fetchColumn() === 'living'; $s->closeCursor(); }
    // une photo qui ne part jamais (elle, ou ce qu'elle montre, est confidentiel) : la même règle que le colis ; dans le doute, elle ne part pas
    $blocked = $conf || $masked;
    if ($kind === 'media' && !$blocked) { try { foreach (['paniers' => 'pn_person_blocked', 'colis' => 'colis_media_why'] as $lib => $fn) { if (!function_exists($fn)) { require_once __DIR__ . "/$lib.php"; } } $blocked = colis_media_why($pdo, $id, vis_masked($pdo), colis_sealed_investigations($pdo)) !== ''; } catch (Throwable $_) { $blocked = true; } }
    return ['kind' => $kind, 'id' => $id, 'title' => $title, 'confidential' => $conf, 'masked' => $masked, 'reason' => $reason, 'can_mask' => $canMask, 'own' => (bool) $own, 'living' => $living, 'blocked' => $blocked];
}

function vis_check_code(PDO $pdo, string $password, string $why): void
{
    if (!vis_code_exists()) { return; }
    if (!function_exists('glock_try')) { throw new RuntimeException(i18n_t('Le mot de passe ne peut pas être vérifié.')); }
    if ($password === '') { throw new LcndaBadInput(i18n_t('Le mot de passe de cette généalogie est demandé.')); } // rien d'essayé : pas compté comme un mauvais essai
    $r = glock_try(glock_info(), $password, $why);
    if (!$r['ok']) { glock_refuse($r); }
}

/** POST vis_set {kind, id, confidential?, masked?, reason?, password?} → {before, after} */
function vis_set(PDO $pdo, array $d): array
{
    $kind = (string) ($d['kind'] ?? ''); $id = (int) ($d['id'] ?? 0);
    [$table, , $own] = vis_kind_ok($kind);
    $before = vis_get($pdo, $kind, $id);
    $conf = array_key_exists('confidential', $d) ? !empty($d['confidential']) : $before['confidential'];
    $masked = array_key_exists('masked', $d) ? !empty($d['masked']) : $before['masked'];
    $reason = array_key_exists('reason', $d) ? mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $d['reason'])), 0, VIS_REASON_MAX) : $before['reason'];
    if ($masked && !$before['can_mask']) { throw new LcndaBadInput(i18n_t('Seule une image peut être masquée.')); }
    // ne plus masquer : le mot de passe, si le réglage le demande
    if ($before['masked'] && !$masked && in_array(vis_effective_mode($pdo), ['code', 'none'], true)) { vis_check_code($pdo, (string) ($d['password'] ?? ''), 'vis_unmask'); }
    if ($own) {
        if (!vis_has_col($pdo, $table, $own)) { throw new LcndaBadInput(i18n_t('Cet élément ne peut pas être rendu confidentiel.')); }
        $pdo->prepare("UPDATE main.$table SET $own=? WHERE id=?")->execute([$conf ? 1 : 0, $id]);
    } else {
        vis_ensure($pdo);
        if (!$conf && !$masked) { $pdo->prepare('DELETE FROM ' . VIS_TABLE . ' WHERE entity_type=? AND entity_id=?')->execute([$kind, $id]); }
        else { $pdo->prepare('INSERT INTO ' . VIS_TABLE . '(entity_type, entity_id, confidential, masked, reason, updated_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(entity_type, entity_id) DO UPDATE SET confidential=excluded.confidential, masked=excluded.masked, reason=excluded.reason, updated_at=CURRENT_TIMESTAMP')
            ->execute([$kind, $id, $conf ? 1 : 0, $masked ? 1 : 0, $masked ? $reason : '']); }
    }
    $after = vis_get($pdo, $kind, $id);
    if ($before['confidential'] !== $after['confidential'] || $before['masked'] !== $after['masked'] || $before['reason'] !== $after['reason']) {
        $what = $after['confidential'] !== $before['confidential'] ? ($after['confidential'] ? '🔒 Rendu confidentiel' : 'Plus confidentiel') : ($after['masked'] ? '🙈 Image masquée' : 'Image plus masquée');
        log_change($pdo, $kind === 'media' ? 'media' : $kind, $id, 'update', i18n_t($what) . ' : ' . $after['title'], ['confidential' => $before['confidential'], 'masked' => $before['masked']], ['confidential' => $after['confidential'], 'masked' => $after['masked']]);
    }
    vis_masked($pdo, true);
    vis_marker_write($pdo);
    return ['before' => $before, 'after' => $after];
}

/** GET vis_state : ce que la page doit savoir (images masquées et leur raison, éléments confidentiels de la table, le réglage) */
function vis_state(PDO $pdo): array
{
    $ro = vis_kiosk();
    $masked = [];
    foreach (vis_masked($pdo) as $id => $m) { $masked[(string) $id] = $m['reason']; }
    $conf = [];
    if (!$ro && vis_has_table($pdo)) {
        $st = $pdo->query('SELECT entity_type, entity_id FROM main.' . VIS_TABLE . ' WHERE confidential=1');
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) { $conf[(string) $r['entity_type']][] = (int) $r['entity_id']; }
        $st->closeCursor();
    }
    foreach (['album', 'inquiry'] as $k) {
        [$t, , $col] = VIS_KINDS[$k];
        if (!$ro && vis_has_col($pdo, $t, $col)) { $conf[$k] = array_map('intval', $pdo->query("SELECT id FROM main.$t WHERE $col=1")->fetchAll(PDO::FETCH_COLUMN)); }
    }
    return ['masked' => $ro ? (object) [] : (object) $masked, 'conf' => (object) $conf, 'mode' => vis_mode($pdo), 'effective' => vis_effective_mode($pdo), 'has_code' => vis_code_exists(), 'ro' => $ro];
}

/** Tous les éléments confidentiels, rangés par sorte (Réglages → Confidentialité), et les images masquées */
function vis_list(PDO $pdo): array
{
    $groups = [];
    foreach (VIS_KINDS as $kind => [$table, $expr, $own, $icon, $label]) {
        if (!vis_table_exists($pdo, $table)) { continue; }
        $items = [];
        if ($own) {
            if (!vis_has_col($pdo, $table, $own)) { continue; }
            $ids = array_map('intval', $pdo->query("SELECT id FROM main.$table WHERE COALESCE($own,0)=1 ORDER BY id LIMIT 2000")->fetchAll(PDO::FETCH_COLUMN));
        } else { $ids = vis_conf_ids($pdo, $kind); }
        foreach ($ids as $id) {
            $title = vis_title($pdo, $kind, $id); if ($title === null) { continue; }
            $it = ['kind' => $kind, 'id' => $id, 'title' => $title];
            if ($kind === 'event') { $s = $pdo->prepare('SELECT person_id FROM events WHERE id=?'); $s->execute([$id]); $it['person_id'] = (int) $s->fetchColumn(); $s->closeCursor(); }
            if ($kind === 'media') { $s = $pdo->prepare('SELECT filename, media_type FROM media WHERE id=?'); $s->execute([$id]); $it += ($s->fetch(PDO::FETCH_ASSOC) ?: []); $s->closeCursor(); }
            $items[] = $it;
        }
        usort($items, static fn($a, $b) => strcmp(fold_lower((string) $a['title']), fold_lower((string) $b['title'])));
        $groups[] = ['kind' => $kind, 'icon' => $icon, 'label' => i18n_t($label), 'own' => (bool) $own, 'items' => $items];
    }
    $masked = [];
    foreach (vis_masked($pdo) as $id => $m) { $masked[] = ['id' => (int) $id, 'title' => $m['title'] !== '' ? $m['title'] : i18n_t('Sans titre'), 'reason' => $m['reason'], 'filename' => $m['filename'], 'media_type' => 'image']; }
    return ['groups' => $groups, 'masked' => $masked, 'mode' => vis_mode($pdo), 'effective' => vis_effective_mode($pdo), 'has_code' => vis_code_exists(), 'ro' => vis_kiosk()];
}

/** GET vis_export_summary : ce qui ne partira pas d'un export ou d'un partage (le nombre par sorte) */
function vis_export_summary(PDO $pdo): array
{
    $by = [];
    foreach (VIS_KINDS as $kind => [$table, , $own]) {
        if ($kind === 'person' || !vis_table_exists($pdo, $table)) { continue; } // les fiches : la règle habituelle, dite à part
        if ($own) { if (!vis_has_col($pdo, $table, $own)) { continue; } $n = (int) $pdo->query("SELECT count(*) FROM main.$table WHERE COALESCE($own,0)=1")->fetchColumn(); }
        elseif (vis_has_table($pdo)) { $n = (int) $pdo->query('SELECT count(*) FROM main.' . VIS_TABLE . " v JOIN main.$table x ON x.id=v.entity_id WHERE v.entity_type=" . $pdo->quote($kind) . ' AND v.confidential=1')->fetchColumn(); }
        else { $n = 0; }
        if ($n) { $by[$kind] = $n; }
    }
    $maskedOnly = 0;
    if (vis_has_table($pdo)) { $maskedOnly = (int) $pdo->query('SELECT count(*) FROM main.' . VIS_TABLE . " v JOIN main.media m ON m.id=v.entity_id WHERE v.entity_type='media' AND v.masked=1 AND v.confidential=0")->fetchColumn(); }
    return ['by' => (object) $by, 'total' => array_sum($by), 'masked' => $maskedOnly];
}

/** POST vis_reveal {id, password?} : « 👁 Afficher cette fois » → l'adresse de la vraie image (jamais retenu) */
function vis_reveal(PDO $pdo, array $d): never
{
    $id = (int) ($d['id'] ?? 0);
    $m = vis_masked($pdo)[$id] ?? null;
    if (!$m) { throw new LcndaBadInput(i18n_t('Cette image n’est pas masquée.')); }
    $mode = vis_effective_mode($pdo);
    if ($mode === 'none') { json_response(['error' => i18n_t('Les images masquées ne s’affichent pas : il faut d’abord changer le réglage (avec le mot de passe).'), 'vis_none' => true], 403); }
    if ($mode === 'code') { vis_check_code($pdo, (string) ($d['password'] ?? ''), 'vis_reveal'); }
    $f = $m['filename'];
    $url = 'media/' . implode('/', array_map('rawurlencode', explode('/', $f)));
    if ($mode !== 'all') { vis_secret(true); $url .= '?vis=' . vis_token($f, intdiv(time(), 600)); }
    $GLOBALS['LCNDA_VIS_OFF'] = true; // la seule réponse qui porte le vrai nom
    json_response(['ok' => true, 'src' => $url]);
}

/** POST vis_mode {mode, password?} */
function vis_set_mode(PDO $pdo, array $d): array
{
    $mode = (string) ($d['mode'] ?? '');
    if (!in_array($mode, VIS_MODES, true)) { throw new LcndaBadInput(i18n_t('Réglage inconnu.')); }
    if ($mode === 'code' && !vis_code_exists()) { throw new LcndaBadInput(i18n_t('Pose d’abord un mot de passe sur cette généalogie (Réglages → 🔐 Mot de passe).')); }
    $cur = vis_effective_mode($pdo);
    if ($cur !== $mode && in_array($cur, ['code', 'none'], true)) { vis_check_code($pdo, (string) ($d['password'] ?? ''), 'vis_mode'); }
    $pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP)')->execute([VIS_MODE_KEY, json_encode(['mode' => $mode])]);
    vis_marker_write($pdo);
    return ['mode' => $mode, 'before' => $cur, 'effective' => vis_effective_mode($pdo)];
}

/** POST vis_reason_rename {from, to} : les images déjà masquées pour cette raison suivent */
function vis_reason_rename(PDO $pdo, array $d): array
{
    $from = trim((string) ($d['from'] ?? '')); $to = mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) ($d['to'] ?? ''))), 0, VIS_REASON_MAX);
    if ($from === '' || $to === '' || !vis_has_table($pdo)) { return ['n' => 0]; }
    $s = $pdo->prepare('UPDATE ' . VIS_TABLE . " SET reason=? WHERE entity_type='media' AND masked=1 AND reason=?"); $s->execute([$to, $from]);
    return ['n' => $s->rowCount()];
}

/** Aiguillage depuis api.php (après db(), kiosk_guard et verify_csrf) */
function vis_dispatch(PDO $pdo, string $action, bool $isWrite, array $d): void
{
    if (!str_starts_with($action, 'vis_')) { return; }
    try {
        if (!$isWrite) {
            $out = match ($action) {
                'vis_state' => vis_state($pdo),
                'vis_get' => vis_get($pdo, (string) ($_GET['kind'] ?? ''), (int) ($_GET['id'] ?? 0)),
                'vis_list' => (vis_kiosk() ? ['groups' => [], 'masked' => [], 'ro' => true, 'mode' => vis_mode($pdo), 'effective' => vis_effective_mode($pdo), 'has_code' => vis_code_exists()] : vis_list($pdo)) + ['guests_hide' => vis_guests_hide($pdo)],
                'vis_export_summary' => vis_kiosk() ? ['by' => (object) [], 'total' => 0, 'masked' => 0] : vis_export_summary($pdo),
                default => null,
            };
            if ($out !== null) { json_response($out); }
            return;
        }
        if ($action === 'vis_reveal') { vis_reveal($pdo, $d); }
        $out = match ($action) {
            'vis_set' => vis_set($pdo, $d),
            'vis_mode' => vis_set_mode($pdo, $d),
            'vis_guests' => vis_guests_set($pdo, $d), // 👀 ce que voient les invités (le propriétaire seulement)
            'vis_reason_rename' => vis_reason_rename($pdo, $d),
            default => null,
        };
        if ($out !== null) { json_response(['ok' => true] + $out); }
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
}

/** Le journal lu pour sortir (export, consultation) : sans les lignes d'un élément confidentiel ni d'une image masquée (change_log_hide_private, api.php) */
function vis_change_log_filter(PDO $pdo, array $rows): array
{
    if (!$rows || !vis_has_table($pdo)) { return $rows; }
    try { $hide = $pdo->query('SELECT entity_type, entity_id FROM main.' . VIS_TABLE . ' WHERE confidential=1 OR masked=1')->fetchAll(PDO::FETCH_ASSOC); }
    catch (Throwable $_) { return $rows; }
    $set = [];
    foreach ($hide as $h) { $set[$h['entity_type'] . ':' . (int) $h['entity_id']] = true; }
    if (!$set) { return $rows; }
    return array_values(array_filter($rows, static fn($r) => !isset($set[(string) ($r['entity_type'] ?? '') . ':' . (int) ($r['entity_id'] ?? 0)])));
}

/** « AND col NOT IN (…) » : sans les images masquées (image au hasard du tableau de bord…), '' s'il n'y en a pas */
function vis_masked_sql(string $col): string
{
    $ids = array_keys($GLOBALS['LCNDA_VIS_MASKED_IDS'] ?? []);
    return $ids ? " AND $col NOT IN (" . implode(',', array_map('intval', $ids)) . ')' : '';
}

/**
 * 📤 La fiche ouverte, « Masqués (pour partager) » (app-fiche-exports.js, app-archives.js) : lue derrière les vues de share=1 (rien de
 * confidentiel), les proches (peut-être) vivants marqués vivants, et, dans les textes, sans le nom d'une autre personne cachée.
 */
function fiche_a_partager(PDO $pdo, int $id, array $d): array
{
    require_once __DIR__ . '/noms_caches.php';
    $hidden = vis_guest_hidden_ids($pdo); unset($hidden[$id]);
    foreach (['parents', 'partners', 'children', 'siblings'] as $k) {
        foreach ($d[$k] ?? [] as $i => $p) { if (($hidden[(int) $p['id']] ?? '') === 'living') { $d[$k][$i]['living_status'] = 'living'; } }
    }
    if ($noms = noms_caches($pdo, $hidden)) {
        $d['biography'] = noms_retirer((string) $d['biography'], $noms, i18n_t('Personne vivante'));
        noms_retirer_partout($d, $noms);
    }
    return $d;
}

/** Un élément envoyé à quelqu'un (🧺 panier, partage) : confidentiel, ou image masquée ? (pn_item_blocked, lib/paniers.php) */
function vis_item_blocked(PDO $pdo, string $kind, int $id): bool
{
    if (!$id || !isset(VIS_KINDS[$kind]) || in_array($kind, ['person', 'event'], true)) { return false; } // fiches et événements : leurs propres règles
    [$table, , $own] = VIS_KINDS[$kind];
    try {
        if ($kind === 'media' && isset(vis_never_media($pdo)[$id])) { return true; } // 🔐 dossier confidentiel ou protégé, lettre scellée
        if ($own) {
            if (!vis_has_col($pdo, $table, $own)) { return false; }
            $s = $pdo->prepare("SELECT COALESCE($own,0) FROM main.$table WHERE id=?"); $s->execute([$id]); $v = (int) $s->fetchColumn(); $s->closeCursor();
            return $v === 1;
        }
        if (vis_has_table($pdo)) {
            $s = $pdo->prepare('SELECT 1 FROM main.' . VIS_TABLE . ' WHERE entity_type=? AND entity_id=? AND (confidential=1 OR masked=1)'); $s->execute([$kind, $id]);
            $v = (bool) $s->fetchColumn(); $s->closeCursor();
            if ($v) { return true; }
        }
        return in_array($kind, ['media', 'source'], true) && vis_only_conf($pdo, $kind, $id);
    } catch (Throwable $_) { return true; } // dans le doute : ne part pas
}

/** Une image ou une source qui ne tient qu'à des éléments confidentiels (source, événement ; lieu où l'image est rangée) part avec eux, comme derrière les vues */
function vis_only_conf(PDO $pdo, string $kind, int $id): bool
{
    [$table, $col] = $kind === 'media' ? ['media_links', 'media_id'] : ['source_links', 'source_record_id'];
    $s = $pdo->prepare("SELECT DISTINCT entity_type, entity_id FROM main.$table WHERE $col=? LIMIT 300"); $s->execute([$id]); $links = $s->fetchAll(PDO::FETCH_ASSOC);
    foreach ($links as $l) {
        if ($l['entity_type'] === 'event' && vis_has_col($pdo, 'events', 'is_private')) {
            $s = $pdo->prepare('SELECT COALESCE(is_private,0) FROM main.events WHERE id=?'); $s->execute([(int) $l['entity_id']]); if ((int) $s->fetchColumn() === 1) { continue; }
        } elseif ($kind === 'media' && $l['entity_type'] === 'source' && vis_item_blocked($pdo, 'source', (int) $l['entity_id'])) { continue; }
        return false;
    }
    if ($kind === 'media') { // le portrait d'une fiche reste avec elle
        $s = $pdo->prepare('SELECT 1 FROM main.persons WHERE portrait_media_id=? LIMIT 1'); $s->execute([$id]); if ($s->fetchColumn()) { return false; }
    }
    if ($links) { return true; }
    if ($kind !== 'media' || !vis_has_col($pdo, 'media', 'place_id')) { return false; }
    $s = $pdo->prepare('SELECT place_id FROM main.media WHERE id=?'); $s->execute([$id]);
    return vis_item_blocked($pdo, 'place', (int) $s->fetchColumn());
}
