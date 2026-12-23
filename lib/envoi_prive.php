<?php
declare(strict_types=1);
/**
 * 🔒 Avant qu'un texte ou un document parte vers un service en ligne (🤖 IA, traduction, relecture, lecture d'actes, recherche, message) :
 * une personne vivante, peut-être vivante ou confidentielle y est-elle ? Une seule réponse pour tous les services : la règle du site et
 * du partage (website_privacy, lib/website.php), et les mêmes écritures d'un nom (lib/noms_caches.php).
 * Rend '' (il peut partir), 'living' (vivante ou peut-être vivante) ou 'private' (confidentielle). Si la vérification échoue : 'private'.
 */

function envoi_regle(PDO $pdo): array
{
    if (!function_exists('website_privacy')) { require_once __DIR__ . '/website.php'; }
    try { $pv = website_privacy($pdo); } catch (Throwable $_) { $pv = ['failed' => true]; }
    return $pv + ['hidden' => [], 'persons' => [], 'failed' => false];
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
    if (in_array($mediaId, vis_conf_ids($pdo, 'media'), true) || isset(vis_masked($pdo)[$mediaId])) { return 'image'; }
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
