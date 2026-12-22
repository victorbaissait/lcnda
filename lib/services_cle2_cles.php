<?php
declare(strict_types=1);

/**
 * 🔑 Services avec ma clé, série 2 — UN SEUL endroit pour LIRE une clé : sc2_get_key(serviceId).
 *
 *  Ce fichier ne range AUCUNE clé. Le seul stockage est « 🔑 Mes clés » (lib/mes_cles.php, fabriqué à part : table mes_cles
 *  chiffrée, clé locale hors de la base). On y lit la clé par mes_cles_get('<id>') ; tant que « Mes clés » ne connaît pas
 *  l'identifiant (registre MESCLES_SERVICES), il n'y a pas de clé : le service reste éteint et l'écran renvoie vers « Mes clés ».
 *  Pour rebrancher autrement : seulement ce fichier (SC2_GETTERS).
 *
 *  Essais seulement (GENEALOGY_TEST=1) : LCNDA_TEST_SC2_KEYS = un fichier JSON {id: FAUSSE clé} ; jamais une vraie clé.
 */

/** les noms de fonction de lecture que « Mes clés » offre (ou pourrait offrir), essayés dans l'ordre */
const SC2_GETTERS = ['mes_cles_get', 'mes_cles_secret', 'mes_cles_value'];

function sc2_load_store(): void
{
    static $tried = false;
    if ($tried) { return; }
    $tried = true;
    if (!function_exists('mes_cles_get') && is_file(__DIR__ . '/mes_cles.php')) { require_once __DIR__ . '/mes_cles.php'; }
}

/** « Mes clés » est-il là ? */
function sc2_store_ready(): bool
{
    if (getenv('GENEALOGY_TEST') === '1' && (string) getenv('LCNDA_TEST_SC2_KEYS') !== '') { return true; }
    sc2_load_store();
    foreach (SC2_GETTERS as $f) { if (function_exists($f)) { return true; } }
    return false;
}

/** « Mes clés » sait-il ranger la clé de ce service ? (son registre connaît l'identifiant) */
function sc2_store_knows(string $id): bool
{
    if (getenv('GENEALOGY_TEST') === '1' && (string) getenv('LCNDA_TEST_SC2_KEYS') !== '') { return true; }
    sc2_load_store();
    return defined('MESCLES_SERVICES') && isset(MESCLES_SERVICES[$id]);
}

/** la clé du service, ou '' (jamais écrite dans un journal, un export, une réponse au navigateur) */
function sc2_get_key(string $id, ?PDO $pdo = null): string
{
    if (!preg_match('/^[a-z0-9]{2,20}$/', $id)) { return ''; }
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { return ''; } // invité du wifi, mode consultation : jamais
    if (getenv('GENEALOGY_TEST') === '1' && ($f = (string) getenv('LCNDA_TEST_SC2_KEYS')) !== '') {
        $j = is_file($f) ? json_decode((string) file_get_contents($f), true) : null;
        $v = is_array($j) ? ($j[$id] ?? '') : '';
        return is_string($v) ? trim($v) : '';
    }
    sc2_load_store();
    foreach (SC2_GETTERS as $fn) {
        if (!function_exists($fn)) { continue; }
        try {
            // mes_cles_get(string $serviceOrId, ?PDO $pdo) ; une autre forme (PDO d'abord) est aussi comprise
            $r = new ReflectionFunction($fn);
            $first = $r->getParameters()[0] ?? null;
            $t = $first?->getType();
            $v = ($t instanceof ReflectionNamedType && $t->getName() === 'PDO') ? $fn($pdo ?? db(), $id) : $fn($id, $pdo);
        } catch (Throwable $_) { return ''; }
        return is_string($v) ? trim($v) : '';
    }
    return '';
}
