<?php
declare(strict_types=1);
/**
 * 🔑 La clé d'un service d'IA en ligne — UN SEUL endroit pour la lire : iael_get_key(serviceId).
 * L'app ne garde AUCUNE clé ici : le stockage chiffré unique est « 🔑 Mes clés » (lib/mes_cles.php : mes_cles_get, qui ne rend
 * rien pour un invité ou en consultation). Les identifiants ia-claude, ia-chatgpt, ia-mistral, ia-compatible sont dans son registre
 * (MESCLES_SERVICES, et SERVICES de heritage-mes-cles.js). Sans « Mes clés », pas de clé : l'IA en ligne reste éteinte.
 * Essais (GENEALOGY_TEST=1 seulement) : LCNDA_IAEL_TEST_KEY donne une FAUSSE clé, jamais une vraie.
 */

/** la fonction de lecture de « Mes clés » */
const IAEL_MES_CLES_GETTERS = ['mes_cles_get'];

/** les services d'IA en ligne, tels que « 🔑 Mes clés » doit les ranger (id → nom, où obtenir la clé, licence, ce qui part) */
function iael_key_services(): array
{
    return [
        'ia-claude' => ['label' => 'Claude (Anthropic)', 'get_key' => 'https://platform.claude.com/settings/keys', 'licence' => 'Service propriétaire', 'leaves' => 'Le texte ou l’image envoyés, après ta confirmation'],
        'ia-chatgpt' => ['label' => 'ChatGPT (OpenAI)', 'get_key' => 'https://platform.openai.com/api-keys', 'licence' => 'Service propriétaire', 'leaves' => 'Le texte ou l’image envoyés, après ta confirmation'],
        'ia-mistral' => ['label' => 'Mistral AI', 'get_key' => 'https://console.mistral.ai/api-keys', 'licence' => 'Service propriétaire (certains modèles sont ouverts)', 'leaves' => 'Le texte ou l’image envoyés, après ta confirmation'],
        'ia-compatible' => ['label' => 'Serveur compatible (ton propre serveur)', 'get_key' => '', 'licence' => 'Selon ton serveur', 'leaves' => 'Le texte ou l’image envoyés, après ta confirmation'],
    ];
}

/** « Mes clés » est-il là ? (pour le dire à l'écran) */
function iael_key_store_ready(): bool
{
    if (is_file(__DIR__ . '/mes_cles.php')) { require_once __DIR__ . '/mes_cles.php'; }
    foreach (IAEL_MES_CLES_GETTERS as $f) { if (function_exists($f)) { return true; } }
    return false;
}

/** la clé du service, ou '' (jamais écrite dans un journal, un export, une réponse au navigateur) */
function iael_get_key(string $serviceId): string
{
    if (!isset(iael_key_services()[$serviceId])) { return ''; }
    if (getenv('GENEALOGY_TEST') === '1') {
        $t = (string) getenv('LCNDA_IAEL_TEST_KEY');
        if ($t !== '') { return $t; }
    }
    if (iael_key_store_ready()) {
        foreach (IAEL_MES_CLES_GETTERS as $f) {
            if (!function_exists($f)) { continue; }
            try { $k = $f($serviceId); } catch (Throwable $_) { return ''; }
            return is_string($k) ? trim($k) : '';
        }
    }
    return '';
}
