<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🔒 Avant qu'un texte ou un document parte vers un service en ligne (🤖 IA, traduction, relecture, lecture d'actes, recherche, message) :
 * une personne vivante, peut-être vivante ou confidentielle y est-elle ? Une seule réponse pour tous les services : la règle du site et
 * du partage (website_privacy, lib/website.php), et les mêmes écritures d'un nom (lib/noms_caches.php).
 * Rend '' (il peut partir), 'living' (vivante ou peut-être vivante) ou 'private' (confidentielle). Si la vérification échoue : 'private'.
 */

require_once __DIR__ . '/vivants.php'; // la règle elle-même : vivants_hidden, vivants_birth_years
require_once __DIR__ . '/calc_cache.php';

function envoi_regle(PDO $pdo): array
{
    if (!function_exists('website_privacy')) { require_once __DIR__ . '/website.php'; }
    try { $pv = website_privacy($pdo); } catch (Throwable $_) { $pv = ['failed' => true]; }
    return $pv + ['hidden' => [], 'persons' => [], 'failed' => false];
}

/** Avant de lire dans la base ce qui va partir (agenda en ligne, message) : sans les événements, lieux, notes… confidentiels, comme pour tout export (les mêmes vues, le temps de la demande). */
function envoi_sans_confidentiel(PDO $pdo): void
{
    if (!function_exists('private_events_shadow')) { require_once __DIR__ . '/heritage_tools.php'; }
    require_once __DIR__ . '/visibilite.php';
    if (!private_events_shadow($pdo) || !vis_shadow($pdo, true, true)) { throw new RuntimeException(i18n_t('Export impossible : les événements confidentiels n’ont pas pu être retirés. Réessaie dans un instant.')); }
}

/** cet événement est-il confidentiel ? */
function envoi_evenement_prive(PDO $pdo, int $eventId): bool
{
    $s = $pdo->prepare('SELECT is_private FROM main.events WHERE id=?'); $s->execute([$eventId]); $v = (int) $s->fetchColumn(); $s->closeCursor();
    return $v === 1;
}

/** une de ces fiches est-elle cachée ? */
function envoi_fiches(PDO $pdo, array $ids): string
{
    $pv = envoi_regle($pdo); $why = '';
    foreach (array_unique(array_map('intval', $ids)) as $id) {
        if ($id <= 0) { continue; }
        if ($pv['failed'] || ($pv['hidden'][$id] ?? '') === 'private') { return 'private'; }
        if (isset($pv['hidden'][$id])) { $why = 'living'; }
    }
    return $why;
}

/**
 * Une seule fiche, pour une page qui s'ouvre ou une recherche en ligne faite pour elle : la même règle (lib/vivants.php), sans relire
 * toute la base. Une fiche sans aucun indice (aucune date, ni chez elle ni dans sa famille) : 'living' — dans le doute, rien ne part.
 */
function envoi_fiche(PDO $pdo, int $pid): string
{
    $s = $pdo->prepare('SELECT living_status, is_private FROM main.persons WHERE id=?'); $s->execute([$pid]); $p = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$p || (int) $p['is_private'] === 1) { return 'private'; }
    if ((string) $p['living_status'] === 'living') { return 'living'; }
    if ((string) $p['living_status'] === 'deceased') { return ''; }
    $s = $pdo->prepare("SELECT MAX(t.gedcom_tag IN ('DEAT','BURI','CREM')) AS dead, MIN(CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year>0 THEN e.year END) AS born
        FROM main.events e JOIN main.event_types t ON t.id=e.event_type_id WHERE e.person_id=?");
    $s->execute([$pid]); $e = $s->fetch(PDO::FETCH_ASSOC) ?: []; $s->closeCursor();
    if (!empty($e['dead'])) { return ''; }
    $born = $e['born'] ?? null;
    if ($born === null) { // estimée d'après ses autres actes, sinon sa famille : gardée tant que la base ne change pas
        static $memo = [];
        $years = static fn(): array => array_intersect_key(vivants_birth_years($pdo, []), array_flip($pdo->query("SELECT id FROM main.persons WHERE living_status NOT IN ('living','deceased')")->fetchAll(PDO::FETCH_COLUMN)));
        $memo[spl_object_id($pdo)] ??= calc_cached($pdo, 'annees-estimees', ['persons', 'events', 'event_types', 'families', 'family_children', 'census_members', 'census_records'], [], $years, true, true);
        $born = $memo[spl_object_id($pdo)][$pid] ?? null;
    }
    return $born !== null && (int) $born < (int) date_ici('Y') - VIVANTS_AGE ? '' : 'living';
}

/** toutes les fiches d'un document : reliées (fiche, événement, couple), visage repéré, portrait */
function envoi_media_fiches(PDO $pdo, int $mediaId): array
{
    if (!function_exists('website_media_people')) { require_once __DIR__ . '/website.php'; }
    return array_map('intval', array_keys(website_media_people($pdo)[$mediaId] ?? []));
}

/** le document lui-même : 'image' (confidentiel ou masqué), 'event' (relié à un événement confidentiel) ; sinon ses fiches */
function envoi_media(PDO $pdo, int $mediaId): string
{
    if (!function_exists('vis_conf_ids')) { require_once __DIR__ . '/visibilite.php'; }
    if (in_array($mediaId, vis_conf_ids($pdo, 'media'), true) || isset(vis_masked($pdo)[$mediaId]) || isset(vis_never_media($pdo)[$mediaId])) { return 'image'; }
    if (!function_exists('website_has_private_events')) { require_once __DIR__ . '/website.php'; }
    if (website_has_private_events($pdo)) {
        $s = $pdo->prepare("SELECT 1 FROM main.media_links ml JOIN main.events e ON e.id=ml.entity_id WHERE ml.entity_type='event' AND ml.media_id=? AND e.is_private=1 LIMIT 1");
        $s->execute([$mediaId]); $priv = (bool) $s->fetchColumn(); $s->closeCursor();
        if ($priv) { return 'event'; }
    }
    return envoi_fiches($pdo, envoi_media_fiches($pdo, $mediaId));
}

/** ce texte nomme-t-il une personne cachée ? $homonymes : un nom que porte aussi une personne montrée (un ancêtre) peut partir */
function envoi_texte(PDO $pdo, string $text, bool $homonymes = false): string
{
    if (trim($text) === '') { return ''; }
    $pv = envoi_regle($pdo); if ($pv['failed']) { return 'private'; }
    if (!function_exists('noms_trouver')) { require_once __DIR__ . '/noms_caches.php'; }
    $shown = $homonymes ? array_diff_key($pv['persons'], $pv['hidden']) : [];
    $private = array_filter($pv['hidden'], static fn($why) => $why === 'private');
    if (noms_trouver($text, noms_caches($pdo, $private, $shown)) !== null) { return 'private'; }
    return noms_trouver($text, noms_caches($pdo, array_diff_key($pv['hidden'], $private), $shown)) !== null ? 'living' : '';
}
