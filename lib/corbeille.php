<?php
declare(strict_types=1);

/**
 * 🗑 La corbeille commune (assets/js/app-corbeille.js, Réglages → 🗑 Corbeille).
 *  - corbeille_list (GET)    : tout ce qui a été jeté depuis moins de 30 jours, dans les tables qui ont une colonne deleted_at
 *                              (cartes, diagrammes, notes rapides, dossiers de preuve, héritages, recherche d'héritiers…) ;
 *                              rien n'est écrit (aucune table créée), les curseurs sont fermés.
 *  - corbeille_restore (POST) : « ↶ Remettre » un élément (deleted_at vidé) ; corbeille_rejeter (POST) : le ↶ Annuler de ce geste.
 * Vider pour de bon reste dans chaque partie (chacune garde son bouton). Mode consultation et appareils invités du réseau
 * (kiosk_state) : rien n'est montré, rien ne se remet.
 */

const CORB_DAYS = 30;
/** table => [sorte, icône, ce que c'est] ; les sortes servent au filtre */
const CORB_TABLES = [
    'custom_maps' => ['cartes', '🗺', 'carte'],
    'map_layers' => ['cartes', '🗺', 'couche de carte'],
    'photo_maps' => ['cartes', '🗺', 'carte de photos'],
    'photo_map_items' => ['cartes', '🗺', 'point d’une carte de photos'],
    'diagrams' => ['diagrammes', '📈', 'diagramme'],
    'custom_widgets' => ['diagrammes', '📈', 'graphique'],
    'quick_notes' => ['notes', '📝', 'note rapide'],
    'quick_note_folders' => ['notes', '📝', 'dossier de notes'],
    'proof_cases' => ['preuves', '🔬', 'dossier de preuve'],
    'proof_items' => ['preuves', '🔬', 'ligne d’un dossier de preuve'],
    'succession_acts' => ['heritages', '📜', 'acte (Héritages des ancêtres)'],
    'succ_cases' => ['heritiers', '⚖️', 'dossier (Recherche d’héritiers)'],
    'succ_case_persons' => ['heritiers', '⚖️', 'personne d’un dossier'],
    'succ_calls' => ['heritiers', '⚖️', 'appel'],
    'succ_deadlines' => ['heritiers', '⚖️', 'échéance'],
    'succ_fees' => ['heritiers', '⚖️', 'honoraires'],
    'succ_funds' => ['heritiers', '⚖️', 'somme reçue ou versée'],
    'succ_homonym_no' => ['heritiers', '⚖️', 'homonymes écartés'],
    'succ_p3_items' => ['heritiers', '⚖️', 'élément d’un dossier'],
    'succ_p4_items' => ['heritiers', '⚖️', 'élément d’un dossier'],
    'succ_p7_book' => ['heritiers', '⚖️', 'adresse du carnet'],
    'succ_questionnaires' => ['heritiers', '⚖️', 'questionnaire'],
    'succ_templates' => ['heritiers', '⚖️', 'modèle de courrier'],
    'cousinades' => ['famille', '👪', 'cousinade'],
    'cousinade_guests' => ['famille', '👪', 'invité d’une cousinade'],
    'family_letters' => ['famille', '👪', 'lettre de famille'],
    'family_reviews' => ['famille', '👪', 'relecture par la famille'],
    'ulist_lists' => ['listes', '📋', 'liste'],
    'custom_block_defs' => ['listes', '📋', 'bloc perso'],
    'doc_missing_pieces' => ['listes', '📋', 'pièce manquante'],
    'archive_service_people' => ['listes', '📋', 'personne d’un service d’archives'],
];
const CORB_KINDS = [
    'cartes' => ['🗺', 'Cartes'], 'diagrammes' => ['📈', 'Diagrammes'], 'notes' => ['📝', 'Notes'], 'preuves' => ['🔬', 'Preuves'],
    'heritages' => ['📜', 'Héritages des ancêtres'], 'heritiers' => ['⚖️', 'Recherche d’héritiers'], 'famille' => ['👪', 'Famille'], 'listes' => ['📋', 'Listes et blocs'],
];
/** les colonnes qui nomment une ligne, dans cet ordre */
const CORB_TITLE_COLS = ['title', 'name', 'question', 'label', 'subject', 'number', 'body', 'text', 'who_text', 'person_name', 'full_name', 'filename', 'kind'];

function corb_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** colonnes d'une table : nom => notnull (PRAGMA, lecture seule) ; [] si la table n'existe pas encore */
function corb_cols(PDO $pdo, string $t): array
{
    if (!isset(CORB_TABLES[$t])) { return []; }
    $s = $pdo->prepare("SELECT 1 FROM main.sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    if (!$ok) { return []; }
    $out = [];
    $q = $pdo->query('PRAGMA main.table_info(' . $t . ')');
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $c) { $out[(string) $c['name']] = (int) $c['notnull'] === 1; }
    $q->closeCursor();
    return $out;
}

function corb_age(string $at): int
{
    $ts = strtotime($at . (preg_match('/(Z|[+-]\d\d:?\d\d)$/', $at) ? '' : ' UTC'));
    return $ts ? max(0, (int) floor((time() - $ts) / 86400)) : 0;
}

function corbeille_list(PDO $pdo): array
{
    $kinds = [];
    foreach (CORB_KINDS as $k => [$i, $l]) { $kinds[] = ['key' => $k, 'icon' => $i, 'label' => $l]; }
    if (corb_kiosk()) { return ['items' => [], 'kinds' => $kinds, 'kiosk' => true, 'days' => CORB_DAYS]; }
    $items = [];
    $names = [];
    foreach (CORB_TABLES as $t => [$kind, $icon, $what]) {
        $cols = corb_cols($pdo, $t);
        if (!isset($cols['deleted_at'])) { continue; }
        $tc = null; foreach (CORB_TITLE_COLS as $c) { if (isset($cols[$c])) { $tc = $c; break; } }
        $sel = 'rowid AS rid, deleted_at' . ($tc ? ", $tc AS ttl" : '') . (isset($cols['person_id']) ? ', person_id' : '');
        try {
            $s = $pdo->query("SELECT $sel FROM main.$t WHERE deleted_at IS NOT NULL AND deleted_at<>'' ORDER BY deleted_at DESC LIMIT 300");
            $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
        } catch (Throwable $_) { continue; }
        foreach ($rows as $r) {
            $d = corb_age((string) $r['deleted_at']);
            if ($d >= CORB_DAYS) { continue; }
            $title = trim((string) preg_replace('/\s+/u', ' ', strip_tags((string) ($r['ttl'] ?? ''))));
            $pid = (int) ($r['person_id'] ?? 0);
            if ($pid) { $names[$pid] = true; }
            $items[] = ['table' => $t, 'id' => (int) $r['rid'], 'kind' => $kind, 'icon' => $icon, 'what' => $what,
                'title' => mb_substr($title, 0, 120), 'pid' => $pid, 'at' => (string) $r['deleted_at'], 'days' => $d, 'left' => CORB_DAYS - $d];
        }
    }
    // un élément sans nom : le nom de la personne qu'il concerne (jamais « Personne #id »)
    if ($names) {
        $ids = implode(',', array_map('intval', array_keys($names)));
        $P = [];
        try {
            $s = $pdo->query("SELECT id, TRIM(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')) AS n FROM main.persons WHERE id IN ($ids)");
            foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) { $P[(int) $p['id']] = (string) $p['n']; }
            $s->closeCursor();
        } catch (Throwable $_) {}
        foreach ($items as &$it) { if ($it['title'] === '' && isset($P[$it['pid']])) { $it['title'] = $P[$it['pid']]; } } unset($it);
    }
    foreach ($items as &$it) { unset($it['pid']); } unset($it);
    usort($items, static fn($a, $b) => strcmp($b['at'], $a['at']));
    return ['items' => array_slice($items, 0, 1500), 'kinds' => $kinds, 'kiosk' => false, 'days' => CORB_DAYS];
}

/** ↶ Remettre ($back=false) ou le rejeter à nouveau ($back=true, le ↶ Annuler de « Remettre », avec la date d'avant) */
function corbeille_set(PDO $pdo, array $d, bool $back): array
{
    if (corb_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne se remet.'); }
    $t = is_string($d['table'] ?? null) ? $d['table'] : ''; $id = is_numeric($d['id'] ?? null) ? (int) $d['id'] : 0; // seulement une table de la liste (corb_cols), un numéro entier
    $cols = corb_cols($pdo, $t);
    if (!$id || !isset($cols['deleted_at'])) { throw new LcndaBadInput('Cet élément n’est plus dans la corbeille.'); }
    $s = $pdo->prepare("SELECT deleted_at FROM main.$t WHERE rowid=?"); $s->execute([$id]); $was = $s->fetchColumn(); $s->closeCursor();
    if ($was === false) { throw new LcndaBadInput('Cet élément n’est plus dans la corbeille.'); }
    if ($back) {
        // la date d'avant « Remettre » : une vraie date des 30 derniers jours, sinon maintenant (une date inventée ferait sortir
        // l'élément de la corbeille, ou l'y garderait pour toujours)
        $at = is_string($d['at'] ?? null) ? trim($d['at']) : '';
        $ts = preg_match('/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?(Z|[+-]\d\d:?\d\d)?$/', $at) ? strtotime($at . (preg_match('/(Z|[+-]\d\d:?\d\d)$/', $at) ? '' : ' UTC')) : false;
        if (!$ts || $ts > time() + 60 || $ts < time() - CORB_DAYS * 86400) { $at = gmdate('Y-m-d H:i:s'); }
        $pdo->prepare("UPDATE main.$t SET deleted_at=? WHERE rowid=?")->execute([mb_substr($at, 0, 40), $id]);
    } else {
        if ($was === null || $was === '') { return ['ok' => true, 'id' => $id, 'table' => $t, 'at' => '']; }
        $pdo->prepare("UPDATE main.$t SET deleted_at=" . ($cols['deleted_at'] ? "''" : 'NULL') . ' WHERE rowid=?')->execute([$id]);
    }
    if (function_exists('log_change')) {
        try { log_change($pdo, 'trash', $id, $back ? 'delete' : 'restore', ($back ? 'Remis dans la corbeille : ' : 'Remis depuis la corbeille : ') . (CORB_TABLES[$t][2] ?? $t)); } catch (Throwable $_) {}
    }
    return ['ok' => true, 'id' => $id, 'table' => $t, 'at' => (string) $was];
}

function corbeille_dispatch(PDO $pdo, string $action, bool $isWrite, array $data): never
{
    try {
        if (!$isWrite) {
            json_response(match ($action) { 'corbeille_list' => corbeille_list($pdo), default => ['error' => 'Action inconnue'] });
        }
        json_response(match ($action) {
            'corbeille_restore' => corbeille_set($pdo, $data, false),
            'corbeille_rejeter' => corbeille_set($pdo, $data, true),
            default => ['error' => 'Action inconnue'],
        });
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (Throwable $e) { json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : $e->getMessage()], 422); }
}
