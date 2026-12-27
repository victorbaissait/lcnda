<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🤖 Une IA en ligne avec ta propre clé (maquette validée : docs/design/services-avec-cle.html, carte « 🤖 »).
 * Claude (Anthropic), ChatGPT (OpenAI), Mistral, ou « serveur compatible » (ton propre serveur, adresse saisie). L'IA de
 * l'ordinateur (Ollama, logiciel libre) reste le choix par défaut : ceci n'est qu'un choix de plus, ÉTEINT au départ.
 *
 * Règles (toutes vérifiées ICI, côté serveur, jamais seulement dans la page) :
 *  - la clé : lue par iael_get_key (lib/ia_en_ligne_cle.php → « 🔑 Mes clés »), jamais envoyée au navigateur, jamais écrite ;
 *  - invités du réseau, mode consultation, kiosque : jamais (aucune connexion, aucun réglage) ;
 *  - REFUS sans case pour forcer : personne vivante ou confidentielle (website_privacy, la règle des exports ; fiche 🔒 ;
 *    acte récent), média confidentiel, adresse, courriel, téléphone, dossier d'origines ou de succession ;
 *  - deux temps : iael_prepare (vérifie, fabrique la demande EXACTE, estime le prix au plus, la garde 15 min sur l'ordinateur)
 *    puis iael_send (envoie CE qui a été montré) ; la limite de dépense du mois coupe avant l'envoi ;
 *  - HTTPS vers l'hôte officiel du fournisseur seulement (adresse figée après vérification, sans proxy ni redirection) ;
 *    « serveur compatible » : l'hôte saisi, anti-SSRF (IP privées refusées sauf la case « serveur de mon réseau ») ;
 *  - délai et tailles bornés ; User-Agent sans donnée personnelle ; la réponse est du texte non fiable (nettoyée ici,
 *    échappée par la page) et marquée « 🤖 lu par une IA en ligne, à vérifier » ;
 *  - journal « quoi, quand, chez qui, combien » SANS le contenu ; tout est dans SHARED_DATA_DIR/ia-en-ligne (propre à
 *    l'ordinateur : jamais dans la base, les sauvegardes, les exports, les colis).
 * Prix : AUCUN en dur dans le calcul ; un tableau de tarifs modifiable (réglages avancés), prérempli avec ce qui a été lu
 * sur les pages officielles (date de lecture, lien « à vérifier ↗ »).
 *
 *  GET  iael_get                → réglage (sans clé), fournisseurs, liens, compteur du mois, journal
 *  POST iael_save {…}           → réglage (allumer : « J'ai compris » et limite obligatoires)
 *  POST iael_models {provider}  → la liste des modèles du service (seule la clé part)
 *  POST iael_prepare {task, text|image_b64, lang, context, consigne, act_id, media_id, person_ids, scope} → aperçu, prix
 *  POST iael_send {prep_id}     → le texte rendu ; POST iael_cancel {prep_id}
 * Essai : tests/test-ia-en-ligne.js (fournisseurs simulés sur cet ordinateur ; GENEALOGY_TEST=1 + LCNDA_IAEL_TEST_BASE).
 */

require_once __DIR__ . '/paths.php';
require_once __DIR__ . '/ia_en_ligne_cle.php';
require_once __DIR__ . '/envoi_prive.php'; // la même règle pour tous les services en ligne

const IAEL_UA = 'LCNDA-genealogie/1 (IA en ligne)';
const IAEL_ANTHROPIC_VERSION = '2026-10-21'; // l'en-tête des exemples de la documentation officielle (lu le 2026-12-21)
const IAEL_READ_ON = '2026-12-21';
const IAEL_MAX_TEXT = 30000;              // caractères envoyés au plus
const IAEL_MAX_IMAGE_B64 = 10 * 1024 * 1024; // 10 Mo en base64 (limite d'Anthropic, la plus basse des trois)
const IAEL_MAX_RESPONSE = 2 * 1024 * 1024;
const IAEL_TIMEOUT = 180;
const IAEL_OUT_MAX = ['lire' => 10000, 'traduire' => 4000, 'resumer' => 1200, 'traduire_page' => 12000, 'chercher' => 16000]; // traduire_page : 🌍 une page de 🌐 Mon site web (lib/website_avance_b.php) // jetons écrits au plus (bornent aussi le prix)
const IAEL_IMG_TOKENS_DEFAULT = 3000;     // jetons d'une image quand le tableau n'en dit rien (estimation prudente)

/** les fournisseurs : hôte officiel, adresses de l'API, et les pages officielles (montrées avec ↗ dans l'app) */
function iael_providers(): array
{
    return [
        'claude' => ['label' => 'Claude (Anthropic)', 'company' => 'Anthropic PBC', 'service' => 'ia-claude', 'api' => 'anthropic', 'host' => 'api.anthropic.com',
            'chat' => 'https://api.anthropic.com/v1/messages', 'models' => 'https://api.anthropic.com/v1/models',
            'where' => 'États-Unis (stockage) ; calcul « global » par défaut : n’importe quel pays où Anthropic a des serveurs',
            'retention' => 'Le contenu n’est pas gardé par défaut, sauf les « Covered Models » : 30 jours ; jusqu’à 2 ans si un envoi est signalé par leurs contrôles',
            'training' => 'Jamais utilisé pour entraîner leurs modèles sans ta permission expresse',
            'links' => [['Conservation des données et entraînement', 'https://platform.claude.com/docs/en/manage-claude/api-and-data-retention'],
                ['Pays de traitement (data residency)', 'https://platform.claude.com/docs/en/manage-claude/data-residency'],
                ['Envoyer une image (documentation de l’API)', 'https://platform.claude.com/docs/en/build-with-claude/vision'],
                ['Tarifs', 'https://platform.claude.com/docs/en/about-claude/pricing']],
            'pricing' => 'https://platform.claude.com/docs/en/about-claude/pricing', 'key_url' => 'https://platform.claude.com/settings/keys',
            'models_default' => ['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-haiku-5-5', 'claude-fable-5-2']],
        'chatgpt' => ['label' => 'ChatGPT (OpenAI)', 'company' => 'OpenAI', 'service' => 'ia-chatgpt', 'api' => 'openai', 'host' => 'api.openai.com',
            'chat' => 'https://api.openai.com/v1/chat/completions', 'models' => 'https://api.openai.com/v1/models',
            'where' => 'États-Unis par défaut (d’autres régions seulement sur demande à OpenAI)',
            'retention' => 'Journaux de surveillance des abus gardés jusqu’à 30 jours par défaut (ils peuvent contenir le texte et les réponses), plus si la loi l’exige',
            'training' => 'Pas utilisé pour l’entraînement, sauf si tu l’acceptes expressément',
            'links' => [['Conservation des données et entraînement', 'https://developers.openai.com/api/docs/guides/your-data'],
                ['Tarifs', 'https://openai.com/api/pricing/'],
                ['Documentation de l’API (texte et images)', 'https://developers.openai.com/api/docs']],
            'pricing' => 'https://openai.com/api/pricing/', 'key_url' => 'https://platform.openai.com/api-keys', 'models_default' => []],
        'mistral' => ['label' => 'Mistral AI', 'company' => 'Mistral AI (France)', 'service' => 'ia-mistral', 'api' => 'mistral', 'host' => 'api.mistral.ai',
            'chat' => 'https://api.mistral.ai/v1/chat/completions', 'models' => 'https://api.mistral.ai/v1/models',
            'where' => 'Union européenne par défaut, selon Mistral ; des sous-traitants peuvent être ailleurs (à vérifier ↗)',
            'retention' => 'Envois et réponses gardés 30 jours pour surveiller les abus (sauf « zéro conservation », ou obligation de la loi)',
            'training' => 'Selon ton offre, tes envois peuvent servir à l’entraînement : vérifie et refuse dans ton compte Mistral. Les modèles « labs » peuvent toujours s’en servir : l’app les écarte.',
            'links' => [['Confidentialité (officiel)', 'https://legal.mistral.ai/terms/privacy-policy'],
                ['Entraînement : refuser que tes données servent', 'https://help.mistral.ai/en/articles/455207-can-i-opt-out-of-my-input-or-output-data-being-used-for-training'],
                ['Zéro conservation des données', 'https://docs.mistral.ai/admin/monitor-comply/zero-data-retention'],
                ['Confidentialité et contrôle des données', 'https://docs.mistral.ai/admin/monitor-comply/privacy-data-controls'],
                ['Documentation de l’API', 'https://docs.mistral.ai/']],
            'pricing' => 'https://mistral.ai/pricing', 'key_url' => 'https://console.mistral.ai/api-keys', 'models_default' => []],
        'compatible' => ['label' => 'Serveur compatible (ton propre serveur)', 'company' => '', 'service' => 'ia-compatible', 'api' => 'openai', 'host' => '',
            'chat' => '', 'models' => '', 'where' => 'Là où est ton serveur', 'retention' => 'Selon ton serveur', 'training' => 'Selon ton serveur',
            'links' => [], 'pricing' => '', 'key_url' => '', 'models_default' => []],
    ];
}

/** le tableau de tarifs prérempli (USD par million de jetons, lus sur la page officielle le IAEL_READ_ON) — modifiable */
function iael_prices_default(): array
{
    $u = 'https://platform.claude.com/docs/en/about-claude/pricing';
    $row = static fn(string $m, float $in, float $out) => ['provider' => 'claude', 'model' => $m, 'in' => $in, 'out' => $out, 'img' => 4784, 'read_on' => IAEL_READ_ON, 'url' => $u];
    return [$row('claude-sonnet-5-6', 2, 10), $row('claude-opus-5-6', 4, 20), $row('claude-haiku-5-5', 0.10, 0.50), $row('claude-fable-5-2', 8, 40)];
}

/* ═════════ le réglage : SHARED_DATA_DIR/ia-en-ligne/reglage.json (jamais la clé) ═════════ */

function iael_dir(): string { return SHARED_DATA_DIR . '/ia-en-ligne'; }
function iael_file(): string { return iael_dir() . '/reglage.json'; }

function iael_config(bool $reload = false): array
{
    static $cache = null;
    if ($cache !== null && !$reload) { return $cache; }
    $c = ['enabled' => false, 'ack_at' => '', 'provider' => 'claude', 'model' => 'claude-sonnet-5-6', 'base_url' => '', 'private_net' => false,
        'limit' => 0.0, 'currency' => 'USD', 'prices' => iael_prices_default(), 'models' => []];
    $j = is_file(iael_file()) ? json_decode((string) @file_get_contents(iael_file()), true) : null;
    if (is_array($j)) {
        foreach (['enabled', 'private_net'] as $k) { if (isset($j[$k])) { $c[$k] = (bool) $j[$k]; } }
        foreach (['ack_at', 'model', 'base_url', 'currency'] as $k) { if (is_string($j[$k] ?? null)) { $c[$k] = $j[$k]; } }
        if (isset(iael_providers()[(string) ($j['provider'] ?? '')])) { $c['provider'] = (string) $j['provider']; }
        if (is_numeric($j['limit'] ?? null)) { $c['limit'] = max(0.0, (float) $j['limit']); }
        if (is_array($j['prices'] ?? null)) { $c['prices'] = iael_clean_prices($j['prices']); }
        if (is_array($j['models'] ?? null)) { $c['models'] = iael_clean_models($j['models']); }
    }
    return $cache = $c;
}

function iael_str($v, int $max): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = (string) preg_replace('/[\x00-\x1F\x7F]/u', '', $s);
    return mb_substr(trim($s), 0, $max);
}
function iael_model_ok(string $m): bool { return (bool) preg_match('/^[A-Za-z0-9][A-Za-z0-9._:\/@-]{0,119}$/', $m); }
/** Mistral : les modèles « labs » (essais) peuvent s'entraîner sur les envois et sont réservés aux professionnels : écartés */
function iael_model_banned(string $provider, string $m): bool { return $provider === 'mistral' && stripos($m, 'labs') === 0; }

function iael_clean_prices(array $rows): array
{
    $out = [];
    foreach (array_slice($rows, 0, 80) as $r) {
        if (!is_array($r)) { continue; }
        $p = (string) ($r['provider'] ?? ''); $m = iael_str($r['model'] ?? '', 120);
        if (!isset(iael_providers()[$p]) || !iael_model_ok($m)) { continue; }
        $num = static fn($v) => is_numeric($v) && (float) $v >= 0 && (float) $v < 100000 ? (float) $v : null;
        $url = iael_str($r['url'] ?? '', 300); if ($url !== '' && !preg_match('#^https://[^\s<>"]+$#', $url)) { $url = ''; }
        $out[] = ['provider' => $p, 'model' => $m, 'in' => $num($r['in'] ?? null), 'out' => $num($r['out'] ?? null),
            'img' => is_numeric($r['img'] ?? null) && (int) $r['img'] > 0 ? min(100000, (int) $r['img']) : null,
            'read_on' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($r['read_on'] ?? '')) ? (string) $r['read_on'] : '', 'url' => $url];
    }
    return $out;
}
function iael_clean_models(array $m): array
{
    $out = [];
    foreach (array_keys(iael_providers()) as $p) {
        $l = is_array($m[$p] ?? null) ? $m[$p] : [];
        $out[$p] = array_values(array_unique(array_filter(array_map(static fn($x) => iael_str($x, 120), array_slice($l, 0, 200)), static fn($x) => iael_model_ok($x) && !iael_model_banned($p, $x))));
    }
    return $out;
}

function iael_write_json(string $file, array $data): void
{
    if (!is_dir(dirname($file))) { @mkdir(dirname($file), 0700, true); }
    $tmp = $file . '.tmp';
    if (@file_put_contents($tmp, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)) === false || !@rename($tmp, $file)) {
        throw new RuntimeException(i18n_t('Écriture impossible dans le dossier des données.'));
    }
    @chmod($file, 0600);
}

/** invité du réseau, mode consultation, kiosque : jamais */
function iael_guest(): bool
{
    if (!function_exists('app_settings_viewer_is_guest')) { require_once __DIR__ . '/settings.php'; }
    return app_settings_viewer_is_guest();
}

/** le prix d'un modèle dans le tableau (null : inconnu) */
function iael_price(array $cfg, string $provider, string $model): ?array
{
    foreach ($cfg['prices'] as $r) { if ($r['provider'] === $provider && $r['model'] === $model && $r['in'] !== null && $r['out'] !== null) { return $r; } }
    return null;
}

/* ═════════ le journal (sans le contenu) et le compteur du mois ═════════ */

function iael_journal_file(): string { return iael_dir() . '/journal.json'; }
function iael_journal(): array { $j = json_decode((string) @file_get_contents(iael_journal_file()), true); return is_array($j) ? array_values(array_filter($j, 'is_array')) : []; }
function iael_journal_add(array $row): void
{
    $l = iael_journal();
    array_unshift($l, $row);
    $cut = date('Y-m', strtotime('-13 months'));
    $l = array_values(array_filter($l, static fn($r) => substr((string) ($r['at'] ?? ''), 0, 7) >= $cut));
    iael_write_json(iael_journal_file(), array_slice($l, 0, 3000));
}
function iael_month_spent(?string $month = null): float
{
    $month ??= date_ici('Y-m');
    $s = 0.0;
    foreach (iael_journal() as $r) { if (substr((string) ($r['at'] ?? ''), 0, 7) === $month) { $s += (float) ($r['cost'] ?? 0); } }
    return round($s, 6);
}

/* ═════════ ce que voit le navigateur (jamais la clé) ═════════ */

function iael_public(): array
{
    $cfg = iael_config();
    if (iael_guest()) { return ['guest' => true, 'enabled' => false]; }
    $prov = [];
    foreach (iael_providers() as $id => $p) {
        $prov[$id] = ['label' => $p['label'], 'company' => $p['company'], 'host' => $p['host'], 'where' => $p['where'], 'retention' => $p['retention'], 'training' => $p['training'],
            'links' => $p['links'], 'pricing' => $p['pricing'], 'key_url' => $p['key_url'], 'service' => $p['service'], 'has_key' => iael_get_key($p['service']) !== '',
            'models' => array_values(array_unique(array_merge($p['models_default'], $cfg['models'][$id] ?? [])))];
    }
    $price = iael_price($cfg, $cfg['provider'], $cfg['model']);
    return ['guest' => false, 'enabled' => $cfg['enabled'], 'ack_at' => $cfg['ack_at'], 'provider' => $cfg['provider'], 'model' => $cfg['model'], 'base_url' => $cfg['base_url'],
        'private_net' => $cfg['private_net'], 'limit' => $cfg['limit'], 'currency' => $cfg['currency'], 'prices' => $cfg['prices'], 'providers' => $prov,
        'key_store' => iael_key_store_ready(), 'has_price' => $price !== null, 'month' => ['spent' => iael_month_spent(), 'limit' => $cfg['limit'], 'month' => date_ici('Y-m')],
        'journal' => array_slice(iael_journal(), 0, 200), 'read_on' => IAEL_READ_ON, 'ready' => iael_ready_reason($cfg) === ''];
}

/** '' si l'IA en ligne peut servir ; sinon la raison (pour l'écran) */
function iael_ready_reason(array $cfg): string
{
    if (!$cfg['enabled']) { return i18n_t('L’IA en ligne est éteinte (Réglages → 🤖 IA → ⚙️ Réglages avancés).'); }
    if ($cfg['limit'] <= 0) { return i18n_t('Mets d’abord une limite de dépense par mois.'); }
    $p = iael_providers()[$cfg['provider']];
    if ($cfg['provider'] === 'compatible' && $cfg['base_url'] === '') { return i18n_t('Écris d’abord l’adresse de ton serveur.'); }
    if ($cfg['provider'] !== 'compatible' && iael_get_key($p['service']) === '') { return i18n_t('Aucune clé pour {s} : ajoute-la dans « 🔑 Mes clés ».', ['s' => $p['label']]); }
    if (!iael_model_ok($cfg['model'])) { return i18n_t('Choisis d’abord un modèle.'); }
    if (iael_model_banned($cfg['provider'], $cfg['model'])) { return i18n_t('Les modèles « labs » de Mistral sont écartés (ils peuvent s’entraîner sur tes envois) : choisis-en un autre.'); }
    if (iael_price($cfg, $cfg['provider'], $cfg['model']) === null) { return i18n_t('Le prix de ce modèle n’est pas dans le tableau des tarifs : remplis-le (réglages avancés), sinon impossible de compter la dépense.'); }
    return '';
}

function iael_save(array $d): array
{
    $old = iael_config(true);
    $c = $old;
    if (isset($d['provider'])) { $p = (string) $d['provider']; if (!isset(iael_providers()[$p])) { throw new LcndaBadInput(i18n_t('Fournisseur inconnu.')); } $c['provider'] = $p; }
    if (isset($d['model'])) { $m = iael_str($d['model'], 120); if ($m !== '' && !iael_model_ok($m)) { throw new LcndaBadInput(i18n_t('Nom de modèle illisible.')); } if (iael_model_banned((string) $c['provider'], $m)) { throw new LcndaBadInput(i18n_t('Les modèles « labs » de Mistral sont écartés (ils peuvent s’entraîner sur tes envois) : choisis-en un autre.')); } $c['model'] = $m; }
    if (isset($d['base_url'])) {
        $u = rtrim(iael_str($d['base_url'], 300), '/');
        if ($u !== '') { iael_check_url($u . '/x', !empty($d['private_net'] ?? $c['private_net']), false); }
        $c['base_url'] = $u;
    }
    if (isset($d['private_net'])) { $c['private_net'] = (bool) $d['private_net']; }
    if (isset($d['limit'])) { if (!is_numeric($d['limit']) || (float) $d['limit'] < 0 || (float) $d['limit'] > 100000) { throw new LcndaBadInput(i18n_t('Limite de dépense illisible.')); } $c['limit'] = round((float) $d['limit'], 2); }
    if (isset($d['currency'])) { $cur = strtoupper(iael_str($d['currency'], 3)); $c['currency'] = preg_match('/^[A-Z]{3}$/', $cur) ? $cur : 'USD'; }
    if (isset($d['prices']) && is_array($d['prices'])) { $c['prices'] = iael_clean_prices($d['prices']); }
    if (isset($d['enabled'])) {
        $on = (bool) $d['enabled'];
        if ($on && !$old['enabled']) {
            if (empty($d['ack'])) { throw new LcndaBadInput(i18n_t('Coche d’abord « J’ai compris » : tous les avertissements doivent être lus avant d’allumer.')); }
            if ($c['limit'] <= 0) { throw new LcndaBadInput(i18n_t('Mets d’abord une limite de dépense par mois.')); }
            $c['ack_at'] = date('c');
        }
        $c['enabled'] = $on;
    }
    if ($c['enabled'] && $c['limit'] <= 0) { throw new LcndaBadInput(i18n_t('Une limite de dépense par mois est obligatoire tant que l’IA en ligne est allumée.')); }
    iael_write_json(iael_file(), $c);
    iael_config(true);
    return iael_public() + ['before' => $old];
}

/* ═════════ l'adresse : hôte officiel, ou « serveur compatible » vérifié (anti-SSRF) ═════════ */

/** IP de la maison / du bureau (10/8, 172.16/12, 192.168/16, fc00::/7) — jamais 127.x, 169.254.x, fe80::, 0.x */
function iael_ip_private_lan(string $ip): bool
{
    $bin = @inet_pton($ip); if ($bin === false) { return false; }
    if (strlen($bin) === 4) {
        $a = ord($bin[0]); $b = ord($bin[1]);
        return $a === 10 || ($a === 172 && $b >= 16 && $b <= 31) || ($a === 192 && $b === 168);
    }
    return (ord($bin[0]) & 0xfe) === 0xfc;
}

/**
 * Vérifie l'adresse et rend l'entrée CURLOPT_RESOLVE « nom:port:ip » qui la fige (rien pour une IP écrite en chiffres).
 * Officiel : https + IP publique. « Serveur compatible » : https + IP publique ; avec $privateOk : aussi une IP du réseau
 * de la maison (http permis alors), jamais l'ordinateur lui-même ni 169.254 (pour lui, c'est l'IA de l'ordinateur).
 */
function iael_check_url(string $url, bool $privateOk, bool $resolve = true): array
{
    $u = parse_url($url);
    $scheme = strtolower((string) ($u['scheme'] ?? '')); $host = strtolower(trim((string) ($u['host'] ?? ''), '[]'));
    if ($host === '' || isset($u['user']) || isset($u['pass']) || isset($u['query']) || isset($u['fragment']) || !in_array($scheme, ['https', 'http'], true)) {
        throw new LcndaBadInput(i18n_t('Adresse refusée : https://nom-du-serveur, sans identifiant dans l’adresse.'));
    }
    $port = (int) ($u['port'] ?? ($scheme === 'https' ? 443 : 80));
    $ips = [];
    if (filter_var($host, FILTER_VALIDATE_IP)) { $ips = [$host]; }
    elseif (!$resolve) { $ips = []; }
    else {
        if ($host === 'localhost' || str_ends_with($host, '.localhost') || !str_contains($host, '.')) { throw new LcndaBadInput(i18n_t('Adresse refusée : pour l’IA de cet ordinateur, utilise « Où tourne l’IA » (Ollama…), pas l’IA en ligne.')); }
        $ips = gethostbynamel($host) ?: [];
        foreach ((@dns_get_record($host, DNS_AAAA) ?: []) as $r) { if (!empty($r['ipv6'])) { $ips[] = $r['ipv6']; } }
        if (!$ips) { throw new LcndaBadInput(i18n_t('Serveur introuvable : {h}', ['h' => $host])); }
    }
    if (!function_exists('link_ip_public')) { require_once __DIR__ . '/collections.php'; }
    $allPrivate = true;
    foreach ($ips as $ip) {
        $pub = link_ip_public($ip); $lan = iael_ip_private_lan($ip);
        if (!$lan) { $allPrivate = false; }
        if ($pub) { continue; }
        if ($lan && $privateOk) { continue; }
        throw new LcndaBadInput($lan ? i18n_t('Adresse du réseau de la maison refusée : coche « serveur de mon réseau » (réglages avancés) si c’est bien ton serveur.')
            : i18n_t('Adresse refusée : cet ordinateur, une adresse locale ou réservée.'));
    }
    if ($scheme === 'http' && !($privateOk && $ips && $allPrivate)) { throw new LcndaBadInput(i18n_t('Adresse refusée : https obligatoire (http seulement pour un serveur de ton réseau).')); }
    $pin = $ips && !filter_var($host, FILTER_VALIDATE_IP) ? $host . ':' . $port . ':' . (str_contains($ips[0], ':') ? '[' . $ips[0] . ']' : $ips[0]) : '';
    return ['url' => $url, 'host' => $host, 'resolve' => $pin, 'scheme' => $scheme];
}

/** l'adresse de l'API de chat (ou de la liste des modèles) du fournisseur choisi */
function iael_endpoint(array $cfg, string $what = 'chat'): string
{
    $p = iael_providers()[$cfg['provider']];
    if ($cfg['provider'] !== 'compatible') { return (string) $p[$what]; }
    $b = rtrim($cfg['base_url'], '/');
    if ($b === '') { throw new LcndaBadInput(i18n_t('Écris d’abord l’adresse de ton serveur.')); }
    $v1 = str_ends_with($b, '/v1') ? $b : $b . '/v1';
    return $v1 . ($what === 'chat' ? '/chat/completions' : '/models');
}

/**
 * La demande HTTP : HTTPS (ou http d'un serveur du réseau coché), adresse figée, sans proxy ni redirection, délai et taille bornés.
 * Essais seulement : GENEALOGY_TEST=1 et LCNDA_IAEL_TEST_BASE (http://127.0.0.1:port) remplacent « https://hôte » (faux fournisseur).
 */
function iael_http(string $method, string $url, array $headers, ?string $body, array $cfg, int $timeout = IAEL_TIMEOUT): array
{
    if (!function_exists('curl_init')) { throw new RuntimeException(i18n_t('L’IA en ligne a besoin de l’extension cURL de PHP.')); }
    $test = getenv('GENEALOGY_TEST') === '1' ? (string) getenv('LCNDA_IAEL_TEST_BASE') : '';
    $resolve = ''; $proto = CURLPROTO_HTTPS;
    if ($test !== '' && preg_match('#^http://127\.0\.0\.1:\d+$#', $test)) {
        $url = (string) preg_replace('#^https?://[^/]+#', $test, $url); $proto = CURLPROTO_HTTP;
    } else {
        $chk = iael_check_url($url, $cfg['provider'] === 'compatible' && $cfg['private_net']);
        if ($cfg['provider'] !== 'compatible' && $chk['host'] !== iael_providers()[$cfg['provider']]['host']) { throw new LcndaBadInput(i18n_t('Adresse refusée.')); }
        $resolve = $chk['resolve']; if ($chk['scheme'] === 'http') { $proto = CURLPROTO_HTTP; }
    }
    if ($body !== null && strlen($body) > IAEL_MAX_IMAGE_B64 + 2 * 1024 * 1024) { throw new LcndaBadInput(i18n_t('Envoi trop gros.')); }
    $raw = ''; $too = false;
    $ch = curl_init($url);
    $opts = ($resolve !== '' ? [CURLOPT_RESOLVE => [$resolve]] : []) + [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROXY => '', CURLOPT_NOPROXY => '*',
        CURLOPT_PROTOCOLS => $proto, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_TIMEOUT => $timeout, CURLOPT_USERAGENT => IAEL_UA, CURLOPT_HTTPHEADER => $headers,
        CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_WRITEFUNCTION => static function ($c, string $chunk) use (&$raw, &$too): int { $raw .= $chunk; if (strlen($raw) > IAEL_MAX_RESPONSE) { $too = true; return 0; } return strlen($chunk); }];
    if ($body !== null) { $opts[CURLOPT_POSTFIELDS] = $body; }
    if (!function_exists('lcnda_curl_tls')) { require_once __DIR__ . '/collections.php'; }
    curl_setopt_array($ch, $opts + lcnda_curl_tls());
    $ok = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $err = curl_errno($ch); $sent = $code > 0 || (int) curl_getinfo($ch, CURLINFO_SIZE_UPLOAD) > 0;
    unset($ch);
    if ($too) { return ['ok' => false, 'code' => $code, 'raw' => '', 'error' => 'too_big']; }
    if ($ok === false) { return ['ok' => false, 'code' => 0, 'raw' => '', 'error' => $err === CURLE_OPERATION_TIMEDOUT ? 'timeout' : ($sent ? 'cut' : 'unreachable')]; } // cut : la demande est partie, la réponse a été coupée
    return ['ok' => $code >= 200 && $code < 300, 'code' => $code, 'raw' => $raw];
}

function iael_headers(array $cfg, string $key, bool $json = true): array
{
    $h = $json ? ['Content-Type: application/json', 'Accept: application/json'] : ['Accept: application/json'];
    if (iael_providers()[$cfg['provider']]['api'] === 'anthropic') { $h[] = 'x-api-key: ' . $key; $h[] = 'anthropic-version: ' . IAEL_ANTHROPIC_VERSION; }
    elseif ($key !== '') { $h[] = 'Authorization: Bearer ' . $key; }
    return $h;
}

/** un message d'erreur du service, en clair, sans jamais recopier la clé */
function iael_error_text(array $r, string $key): string
{
    $e = $r['error'] ?? '';
    if ($e === 'timeout') { return i18n_t('Le service n’a pas répondu à temps.'); }
    if ($e === 'unreachable') { return i18n_t('Le service ne répond pas (Internet coupé, ou adresse fausse).'); }
    if ($e === 'too_big') { return i18n_t('Réponse trop longue : arrêtée.'); }
    if ($e === 'cut') { return i18n_t('Réponse illisible du service.'); }
    $code = (int) ($r['code'] ?? 0);
    if ($code === 401 || $code === 403) { return i18n_t('Clé refusée par le service (HTTP {c}) : vérifie-la dans « 🔑 Mes clés ».', ['c' => $code]); }
    if ($code === 429) { return i18n_t('Le service dit « trop de demandes » ou « crédit épuisé » (HTTP 429).'); }
    $j = json_decode((string) ($r['raw'] ?? ''), true); $m = '';
    if (is_array($j)) { $x = $j['error'] ?? $j['message'] ?? $j['detail'] ?? ''; if (is_array($x)) { $x = $x['message'] ?? ''; } $m = is_scalar($x) ? (string) $x : ''; }
    $m = iael_clean_text($m, 240);
    if ($key !== '') { $m = str_replace($key, '••••', $m); }
    return i18n_t('Le service a répondu {c}.', ['c' => $code]) . ($m !== '' ? ' — ' . $m : '');
}

/** la réponse : du texte non fiable (aucun caractère de contrôle, longueur bornée) — la page l'échappe en plus */
function iael_clean_text(string $s, int $max = 60000): string
{
    $s = str_replace("\r\n", "\n", $s);
    $s = (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\x{202A}-\x{202E}\x{2066}-\x{2069}]/u', '', $s);
    return mb_substr($s, 0, $max);
}

/* ═════════ 🔒 les refus : vivants, confidentiels, adresses, origines, successions (sans case pour forcer) ═════════ */

/** les fiches reliées : celles données, celles de l'acte (lib/atelier_plus3.php), celles de l'image (fiche, événement, couple, visage, portrait) */
function iael_linked_persons(PDO $pdo, array $d, ?array &$act = null): array
{
    $ids = [];
    foreach ((array) ($d['person_ids'] ?? []) as $p) { $p = (int) $p; if ($p > 0) { $ids[$p] = true; } }
    $act = null;
    $aid = (int) ($d['act_id'] ?? 0);
    if ($aid > 0) {
        if (!function_exists('txi_act_row')) { require_once __DIR__ . '/atelier_idees.php'; }
        if (!function_exists('txp3_linked_persons')) { require_once __DIR__ . '/atelier_plus3.php'; }
        try { $act = txi_act_row($pdo, $aid); } catch (Throwable $_) { $act = null; }
        if ($act) { foreach (txp3_linked_persons($pdo, $act) as $p) { $ids[(int) $p] = true; } }
    }
    $mid = (int) ($d['media_id'] ?? 0) ?: (int) ($act['media_id'] ?? 0);
    if ($mid > 0) { foreach (envoi_media_fiches($pdo, $mid) as $p) { $ids[$p] = true; } }
    return array_keys($ids);
}

/** '' si l'envoi est permis ; sinon la raison du refus (aucune case ne la contourne) */
function iael_refusal(PDO $pdo, array $d, string $text): string
{
    $scope = (string) ($d['scope'] ?? '');
    if (preg_match('/success|origine|adoption|accouchement|cnaop/i', $scope)) { return i18n_t('Refusé : un dossier d’origines ou de succession ne part jamais vers une IA en ligne.'); }
    $act = null;
    $ids = iael_linked_persons($pdo, $d, $act);
    $mid = (int) ($d['media_id'] ?? 0) ?: (int) ($act['media_id'] ?? 0);
    // la même règle que les exports et le site familial (fail-closed : si elle ne répond pas, rien ne part)
    if (!function_exists('website_privacy')) { require_once __DIR__ . '/website.php'; }
    try { $pv = website_privacy($pdo); } catch (Throwable $_) { $pv = ['failed' => true]; }
    if (!empty($pv['failed'])) { return i18n_t('Refusé : la vérification des personnes vivantes ou confidentielles n’a pas répondu. Rien n’est parti.'); }
    foreach ($ids as $pid) { if (isset($pv['hidden'][$pid])) { return i18n_t('Refusé : une personne vivante ou confidentielle est reliée à ce document. Utilise l’IA de ton ordinateur.'); } }
    if ($ids) { // 🔒 fiche confidentielle (colonne is_private, ou table de visibilité)
        try {
            $hasPriv = (bool) $pdo->query("SELECT count(*) FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
            $in = implode(',', array_fill(0, count($ids), '?'));
            $s = $pdo->prepare('SELECT COALESCE(living_status,\'\') AS l' . ($hasPriv ? ', COALESCE(is_private,0) AS p' : ', 0 AS p') . " FROM persons WHERE id IN ($in)"); $s->execute($ids);
            $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
            foreach ($rows as $r) { if ($r['l'] === 'living' || (int) $r['p'] === 1) { return i18n_t('Refusé : une personne vivante ou confidentielle est reliée à ce document. Utilise l’IA de ton ordinateur.'); } }
        } catch (Throwable $_) { return i18n_t('Refusé : la vérification des personnes vivantes ou confidentielles n’a pas répondu. Rien n’est parti.'); }
    }
    if (is_file(__DIR__ . '/visibilite.php')) {
        if (!function_exists('vis_conf_ids')) { require_once __DIR__ . '/visibilite.php'; }
        try {
            if ($ids && array_intersect($ids, vis_conf_ids($pdo, 'person'))) { return i18n_t('Refusé : une personne vivante ou confidentielle est reliée à ce document. Utilise l’IA de ton ordinateur.'); }
            if ($mid > 0 && in_array(envoi_media($pdo, $mid), ['image', 'event'], true)) { return i18n_t('Refusé : cette image est confidentielle ou masquée.'); }
        } catch (Throwable $_) { return i18n_t('Refusé : la vérification des personnes vivantes ou confidentielles n’a pas répondu. Rien n’est parti.'); }
    }
    if ($act) { // un acte de naissance, baptême ou mariage de moins de 75 ans peut concerner une personne vivante
        if (!function_exists('txp2_recent')) { require_once __DIR__ . '/atelier_plus2.php'; }
        if (txp2_recent($act, (int) date_ici('Y'))) { return i18n_t('Refusé : acte récent (moins de 75 ans), il peut concerner une personne vivante.'); }
    }
    if ($text !== '') {
        if (envoi_texte($pdo, $text, true) !== '') { return i18n_t('Refusé : le texte nomme une personne vivante ou confidentielle de ton arbre.'); }
        if (preg_match('/[\w.+-]+@[\w-]+\.[\w.]{2,}/u', $text)) { return i18n_t('Refusé : le texte contient une adresse de courriel.'); }
        if (preg_match('/(?:\+33\s?|\b0)[1-9](?:[\s.-]?\d{2}){4}\b/u', $text)) { return i18n_t('Refusé : le texte contient un numéro de téléphone.'); }
        if (preg_match('/\b\d{1,4}\s*(?:bis|ter)?\s*,?\s+(?:rue|avenue|av\.|boulevard|bd|chemin|all[ée]e|impasse|place|route|quai|cours|square|passage|lotissement|r[ée]sidence|faubourg|sentier|voie)\b/iu', $text)
            || preg_match('/\b(?:F-)?\d{5}\s+[A-ZÉÈÀ][\p{L}\'’ -]{2,}/u', $text)) { return i18n_t('Refusé : le texte contient une adresse.'); }
    }
    return '';
}

/* ═════════ fabriquer la demande, estimer, garder ═════════ */

/** les consignes : celles de l'IA de l'ordinateur, mot pour mot (lecture approfondie, traduction du latin, résumé) */
function iael_prompt(string $task, array $d, string $text): string
{
    if ($task === 'lire') {
        if (!function_exists('tx_deep_prompt')) { require_once __DIR__ . '/transcription_actes.php'; }
        $lang = (string) ($d['lang'] ?? 'fra'); if (!isset(TX_DEEP_LANGS[$lang])) { $lang = 'fra'; }
        return tx_deep_prompt($lang, is_array($d['context'] ?? null) ? $d['context'] : [], $d['consigne'] ?? null);
    }
    if ($task === 'traduire') {
        if (!function_exists('pfam_translate_prompt')) { require_once __DIR__ . '/plus_famille.php'; }
        return pfam_translate_prompt($text);
    }
    if ($task === 'chercher') { return $text; } // 🔎 Des trouvailles (assets/js/heritage-trouvailles-c.js) : la question, ce que tu as gardé du résumé, et la consigne, montrés mot pour mot avant l’envoi
    if ($task === 'traduire_page') { // 🌍 une page écrite à la main de 🌐 Mon site web → une autre langue (heritage-site-web-avb.js)
        $l = I18N_FR_NAMES[(string) ($d['lang'] ?? '')] ?? 'anglais';
        return "Traduis en {$l} le contenu de cette page web HTML d'un site de famille.\n"
            . "- Garde EXACTEMENT les balises, les attributs, les classes et les adresses ; ne traduis que le texte visible et les attributs alt et title.\n"
            . "- Ne traduis pas les noms de personnes ni de lieux. Les commentaires et les balises <div data-lc-block…> restent tels quels.\n"
            . "- Réponds seulement par le HTML traduit, sans explication ni bloc de code.\n\nPage :\n" . $text;
    }
    // 🧾 le résumé : la même consigne que txp2_summary_ai (lib/atelier_plus2.php)
    $s = static fn($v, $n) => iael_str($v, $n);
    return "Tu résumes un acte ancien (sorte : " . $s($d['kind'] ?? '', 40) . " ; date notée : " . $s($d['date'] ?? '', 80) . " ; lieu noté : " . $s($d['place'] ?? '', 120) . ").\n"
        . "Réponds seulement par un objet JSON : {\"who\": \"…\", \"what\": \"…\", \"when\": \"…\", \"where\": \"…\"}.\n"
        . "- who : les personnes principales (noms tels qu'écrits) ; what : ce qui se passe (baptême, mariage, sépulture, vente…) ;\n"
        . "- when : la date de l'acte ; where : la paroisse ou la commune.\n"
        . "- Chaque valeur en une courte ligne, en " . I18N_FR_NAMES[i18n_lang()] . " ; ce que le texte ne dit pas : \"\". N'invente rien.\n\nTexte de l'acte :\n" . $text;
}

/** l'image (JPEG ou PNG, comme la lecture approfondie) : {b64, mime, w, h} */
function iael_image(string $b64): array
{
    $b64 = (string) preg_replace('/^data:image\/[a-z]+;base64,/', '', trim($b64));
    if (strlen($b64) > IAEL_MAX_IMAGE_B64) { throw new LcndaBadInput(i18n_t('Image trop lourde pour un envoi en ligne (10 Mo au plus) : recadre une zone plus petite.')); }
    $bin = base64_decode($b64, true);
    $info = $bin !== false ? @getimagesizefromstring($bin) : false;
    if (!$info || !in_array($info[2] ?? 0, [IMAGETYPE_JPEG, IMAGETYPE_PNG], true)) { throw new LcndaBadInput(i18n_t('Image illisible.')); }
    if ((int) $info[0] < 8 || (int) $info[1] < 8 || (int) $info[0] > 8000 || (int) $info[1] > 8000) { throw new LcndaBadInput(i18n_t('Image trop grande.')); }
    return ['b64' => base64_encode($bin), 'mime' => $info[2] === IMAGETYPE_PNG ? 'image/png' : 'image/jpeg', 'w' => (int) $info[0], 'h' => (int) $info[1], 'bytes' => strlen($bin)];
}

/** le corps EXACT de la demande (sans la clé, qui part dans l'en-tête) */
function iael_body(array $cfg, string $prompt, ?array $img, int $maxOut): array
{
    $api = iael_providers()[$cfg['provider']]['api'];
    $model = $cfg['model'];
    if ($api === 'anthropic') {
        $content = [];
        if ($img) { $content[] = ['type' => 'image', 'source' => ['type' => 'base64', 'media_type' => $img['mime'], 'data' => $img['b64']]]; }
        $content[] = ['type' => 'text', 'text' => $prompt];
        return ['model' => $model, 'max_tokens' => $maxOut, 'messages' => [['role' => 'user', 'content' => $content]]];
    }
    $data = $img ? 'data:' . $img['mime'] . ';base64,' . $img['b64'] : '';
    if ($api === 'mistral') {
        $content = $img ? [['type' => 'text', 'text' => $prompt], ['type' => 'image_url', 'image_url' => $data]] : $prompt;
        return ['model' => $model, 'max_tokens' => $maxOut, 'messages' => [['role' => 'user', 'content' => $content]]];
    }
    $content = $img ? [['type' => 'text', 'text' => $prompt], ['type' => 'image_url', 'image_url' => ['url' => $data]]] : $prompt;
    return ['model' => $model, ($cfg['provider'] === 'chatgpt' ? 'max_completion_tokens' : 'max_tokens') => $maxOut, 'messages' => [['role' => 'user', 'content' => $content]]];
}

/** jetons d'une image : ⌈l/28⌉ × ⌈h/28⌉ (documentation d'Anthropic), plafonnés par le tableau (ou une valeur prudente) */
function iael_image_tokens(array $img, ?array $price): int
{
    $cap = (int) ($price['img'] ?? 0) ?: IAEL_IMG_TOKENS_DEFAULT;
    $w = $img['w']; $h = $img['h']; $long = max($w, $h);
    if ($long > 2576) { $r = 2576 / $long; $w = (int) ceil($w * $r); $h = (int) ceil($h * $r); }
    return min($cap, (int) (ceil($w / 28) * ceil($h / 28)));
}

/** prix au plus : jetons lus (texte ≈ 1 jeton pour 3 caractères, prudent) + jetons écrits au plus */
function iael_estimate(array $cfg, string $prompt, ?array $img, int $maxOut): array
{
    $price = iael_price($cfg, $cfg['provider'], $cfg['model']);
    $in = (int) ceil(mb_strlen($prompt) / 3) + 30 + ($img ? iael_image_tokens($img, $price) : 0);
    $cost = $price ? round(($in * $price['in'] + $maxOut * $price['out']) / 1e6, 6) : null;
    return ['in_tokens' => $in, 'out_max' => $maxOut, 'cost_max' => $cost, 'currency' => $cfg['currency'], 'price' => $price];
}

function iael_wait_dir(): string { return iael_dir() . '/attente'; }

/** POST iael_prepare : tout vérifier, fabriquer la demande exacte, l'estimer, la garder (15 min) → l'aperçu */
function iael_prepare(PDO $pdo, array $d): array
{
    $cfg = iael_config(true);
    if (($why = iael_ready_reason($cfg)) !== '') { throw new LcndaBadInput($why); }
    $task = (string) ($d['task'] ?? '');
    if (!isset(IAEL_OUT_MAX[$task])) { throw new LcndaBadInput(i18n_t('Demande inconnue.')); }
    $text = $task === 'lire' ? '' : iael_clean_text((string) ($d['text'] ?? ''), IAEL_MAX_TEXT + 1);
    if ($task !== 'lire' && mb_strlen(trim($text)) < 3) { throw new LcndaBadInput(i18n_t('Il n’y a pas encore de texte.')); }
    if (mb_strlen($text) > IAEL_MAX_TEXT) { throw new LcndaBadInput(i18n_t('Texte trop long pour un envoi en ligne (30 000 caractères au plus).')); }
    $img = $task === 'lire' ? iael_image((string) ($d['image_b64'] ?? '')) : null;
    $prompt = iael_prompt($task, $d, $text);
    // 🔒 refus : sur les fiches reliées ET sur tout le texte qui partirait (consigne, indices « Aider l'IA » compris)
    if (($no = iael_refusal($pdo, $d, $prompt)) !== '') { return ['refused' => true, 'reason' => $no]; }
    $maxOut = IAEL_OUT_MAX[$task];
    $est = iael_estimate($cfg, $prompt, $img, $maxOut);
    $spent = iael_month_spent();
    if ($est['cost_max'] === null) { throw new LcndaBadInput(i18n_t('Le prix de ce modèle n’est pas dans le tableau des tarifs : remplis-le (réglages avancés), sinon impossible de compter la dépense.')); }
    if ($spent + $est['cost_max'] > $cfg['limit']) {
        return ['refused' => true, 'limit' => true, 'reason' => i18n_t('Limite de dépense du mois atteinte ({s} sur {l} {c}) : l’IA en ligne est coupée jusqu’au mois prochain, ou monte la limite.', ['s' => iael_money($spent), 'l' => iael_money($cfg['limit']), 'c' => $cfg['currency']])];
    }
    $p = iael_providers()[$cfg['provider']];
    $url = iael_endpoint($cfg);
    $host = (string) parse_url($url, PHP_URL_HOST);
    $id = bin2hex(random_bytes(12));
    $dir = iael_wait_dir(); if (!is_dir($dir)) { @mkdir($dir, 0700, true); }
    foreach (glob($dir . '/*.json') ?: [] as $f) { if (filemtime($f) < time() - 900) { @unlink($f); } } // 15 min au plus
    $body = iael_body($cfg, $prompt, $img, $maxOut);
    iael_write_json($dir . '/' . $id . '.json', ['created' => time(), 'task' => $task, 'provider' => $cfg['provider'], 'model' => $cfg['model'], 'url' => $url, 'host' => $host,
        'body' => $body, 'est' => ['in_tokens' => $est['in_tokens'], 'out_max' => $maxOut, 'cost_max' => $est['cost_max']]]);
    return ['refused' => false, 'prep_id' => $id, 'task' => $task, 'provider' => $cfg['provider'], 'provider_label' => $p['label'], 'company' => $p['company'], 'host' => $host,
        'where' => $p['where'], 'retention' => $p['retention'], 'training' => $p['training'], 'links' => $p['links'], 'model' => $cfg['model'],
        'preview' => ['text' => $prompt, 'image' => $img ? ['data_url' => 'data:' . $img['mime'] . ';base64,' . $img['b64'], 'w' => $img['w'], 'h' => $img['h'], 'kb' => (int) ceil($img['bytes'] / 1024)] : null],
        'estimate' => ['in_tokens' => $est['in_tokens'], 'out_max' => $maxOut, 'cost_max' => $est['cost_max'], 'currency' => $cfg['currency'], 'read_on' => (string) ($est['price']['read_on'] ?? ''), 'price_url' => (string) ($est['price']['url'] ?? '')],
        'month' => ['spent' => $spent, 'limit' => $cfg['limit']]];
}

function iael_money(float $v): string { return rtrim(rtrim(number_format($v, 4, ',', ' '), '0'), ','); }

function iael_prep_file(string $id): string
{
    if (!preg_match('/^[a-f0-9]{24}$/', $id)) { throw new LcndaBadInput(i18n_t('Envoi introuvable : prépare-le à nouveau.')); }
    return iael_wait_dir() . '/' . $id . '.json';
}

function iael_cancel(array $d): array { $f = iael_prep_file((string) ($d['prep_id'] ?? '')); @unlink($f); return ['cancelled' => true]; }

/** le texte rendu par le service (sans la « réflexion ») */
function iael_parse(string $api, array $j): array
{
    if ($api === 'anthropic') {
        $t = '';
        foreach ((array) ($j['content'] ?? []) as $b) { if (is_array($b) && ($b['type'] ?? '') === 'text') { $t .= (string) ($b['text'] ?? ''); } }
        return ['text' => $t, 'in' => (int) ($j['usage']['input_tokens'] ?? 0), 'out' => (int) ($j['usage']['output_tokens'] ?? 0), 'has_usage' => isset($j['usage']['output_tokens']), 'stop' => (string) ($j['stop_reason'] ?? '')];
    }
    $m = $j['choices'][0]['message'] ?? []; $c = is_array($m) ? ($m['content'] ?? '') : '';
    if (is_array($c)) { $c = implode('', array_map(static fn($p) => is_array($p) ? (string) ($p['text'] ?? '') : (is_string($p) ? $p : ''), $c)); }
    return ['text' => is_string($c) ? $c : '', 'in' => (int) ($j['usage']['prompt_tokens'] ?? 0), 'out' => (int) ($j['usage']['completion_tokens'] ?? 0), 'has_usage' => isset($j['usage']['completion_tokens']), 'stop' => (string) ($j['choices'][0]['finish_reason'] ?? '')];
}

/** POST iael_send {prep_id} : la demande montrée, et rien d'autre ; un envoi à la fois ; la limite revérifiée */
function iael_send(array $d): array
{
    $cfg = iael_config(true);
    if (($why = iael_ready_reason($cfg)) !== '') { throw new LcndaBadInput($why); }
    $f = iael_prep_file((string) ($d['prep_id'] ?? ''));
    $prep = is_file($f) ? json_decode((string) file_get_contents($f), true) : null;
    @unlink($f); // une seule fois
    if (!is_array($prep) || (int) ($prep['created'] ?? 0) < time() - 900) { throw new LcndaBadInput(i18n_t('Envoi introuvable ou trop ancien : prépare-le à nouveau.')); }
    if ($prep['provider'] !== $cfg['provider'] || $prep['model'] !== $cfg['model'] || $prep['url'] !== iael_endpoint($cfg)) { throw new LcndaBadInput(i18n_t('Le réglage a changé depuis l’aperçu : prépare l’envoi à nouveau.')); }
    if (!is_dir(iael_dir())) { @mkdir(iael_dir(), 0700, true); }
    $lock = fopen(iael_dir() . '/envoi.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) { throw new LcndaBadInput(i18n_t('Un envoi à l’IA en ligne est déjà en cours : attends sa fin.')); }
    try {
        $spent = iael_month_spent(); $est = (float) $prep['est']['cost_max'];
        if ($spent + $est > $cfg['limit']) { throw new LcndaBadInput(i18n_t('Limite de dépense du mois atteinte ({s} sur {l} {c}) : l’IA en ligne est coupée jusqu’au mois prochain, ou monte la limite.', ['s' => iael_money($spent), 'l' => iael_money($cfg['limit']), 'c' => $cfg['currency']])); }
        $p = iael_providers()[$cfg['provider']];
        $key = iael_get_key($p['service']);
        $r = iael_http('POST', (string) $prep['url'], iael_headers($cfg, $key), json_encode($prep['body'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $cfg);
        unset($prep['body']);
        $price = iael_price($cfg, $cfg['provider'], $cfg['model']);
        $row = ['at' => date('c'), 'provider' => $cfg['provider'], 'label' => $p['label'], 'host' => (string) $prep['host'], 'model' => $cfg['model'], 'task' => (string) $prep['task'],
            'in' => 0, 'out' => 0, 'cost' => 0.0, 'estimated' => false, 'ok' => false, 'code' => (int) ($r['code'] ?? 0)];
        if (!$r['ok']) {
            // délai dépassé ou liaison coupée : le service a peut-être travaillé (et facturé) → compté au plus ; une erreur HTTP n'est pas facturée
            if (in_array($r['error'] ?? '', ['timeout', 'too_big', 'cut'], true)) { $row['cost'] = $est; $row['estimated'] = true; }
            iael_journal_add($row);
            throw new RuntimeException(iael_error_text($r, $key));
        }
        $j = json_decode((string) $r['raw'], true);
        if (!is_array($j)) { $row['cost'] = $est; $row['estimated'] = true; iael_journal_add($row); throw new RuntimeException(i18n_t('Réponse illisible du service.')); }
        $out = iael_parse($p['api'], $j);
        $row['ok'] = true; $row['in'] = $out['in']; $row['out'] = $out['out'];
        if ($out['has_usage'] && $price) { $row['cost'] = round(($out['in'] * $price['in'] + $out['out'] * $price['out']) / 1e6, 6); }
        else { $row['cost'] = $est; $row['estimated'] = true; }
        iael_journal_add($row);
        $text = iael_clean_text(trim($out['text']));
        // un refus (« HTTP 200 ») ou une réponse sans texte n'est pas une lecture : le dire, sinon la page remplace son texte par du vide
        $cut = in_array($out['stop'], ['max_tokens', 'length'], true);
        if (in_array($out['stop'], ['refusal', 'content_filter'], true)) { throw new RuntimeException(i18n_t('Le service a refusé de répondre à cette demande.')); }
        if ($text === '') { throw new RuntimeException(i18n_t('Le service n’a rendu aucun texte.') . ($cut ? ' ' . i18n_t('Le texte a été coupé (longueur maximale atteinte).') : '')); }
        $res = ['text' => $text, 'provider' => $cfg['provider'], 'provider_label' => $p['label'], 'model' => $cfg['model'], 'cost' => $row['cost'], 'estimated' => $row['estimated'],
            'currency' => $cfg['currency'], 'truncated' => $cut, 'month' => ['spent' => iael_month_spent(), 'limit' => $cfg['limit']],
            'mark' => i18n_t('🤖 lu par une IA en ligne, à vérifier'), 'task' => (string) $prep['task']];
        if ($prep['task'] === 'resumer') {
            $js = json_decode($text, true);
            if (!is_array($js) && preg_match('/\{.*\}/su', $text, $m)) { $js = json_decode($m[0], true); }
            foreach (['who', 'what', 'when', 'where'] as $k) { $res['summary'][$k] = iael_str(is_array($js) && is_scalar($js[$k] ?? null) ? $js[$k] : '', 240); }
        }
        return $res;
    } finally { flock($lock, LOCK_UN); fclose($lock); }
}

/** POST iael_models {provider} : la liste des modèles du service (seule la clé part) — rangée dans le réglage */
function iael_models(array $d): array
{
    $cfg = iael_config(true);
    $pid = (string) ($d['provider'] ?? $cfg['provider']);
    if (!isset(iael_providers()[$pid])) { throw new LcndaBadInput(i18n_t('Fournisseur inconnu.')); }
    $cfg['provider'] = $pid;
    $p = iael_providers()[$pid];
    $key = iael_get_key($p['service']);
    if ($pid !== 'compatible' && $key === '') { throw new LcndaBadInput(i18n_t('Aucune clé pour {s} : ajoute-la dans « 🔑 Mes clés ».', ['s' => $p['label']])); }
    $r = iael_http('GET', iael_endpoint($cfg, 'models'), iael_headers($cfg, $key, false), null, $cfg, 20);
    iael_journal_add(['at' => date('c'), 'provider' => $pid, 'label' => $p['label'], 'host' => (string) parse_url(iael_endpoint($cfg, 'models'), PHP_URL_HOST), 'model' => '', 'task' => 'modeles', 'in' => 0, 'out' => 0, 'cost' => 0.0, 'estimated' => false, 'ok' => $r['ok'], 'code' => (int) ($r['code'] ?? 0)]);
    if (!$r['ok']) { throw new RuntimeException(iael_error_text($r, $key)); }
    $j = json_decode((string) $r['raw'], true);
    if (!is_array($j)) { throw new RuntimeException(i18n_t('Réponse illisible du service.')); } // une page web (mauvaise adresse) : la liste d'avant reste
    $ids = [];
    foreach ((array) (is_array($j) ? ($j['data'] ?? $j['models'] ?? []) : []) as $m) { $id = is_array($m) ? iael_str($m['id'] ?? '', 120) : ''; if (iael_model_ok($id) && !iael_model_banned($pid, $id)) { $ids[] = $id; } if (count($ids) >= 200) { break; } }
    $all = iael_config(true); $all['models'][$pid] = array_values(array_unique($ids));
    iael_write_json(iael_file(), $all); iael_config(true);
    return ['models' => $all['models'][$pid]];
}

/* ═════════ api.php ═════════ */

function iael_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (iael_guest()) {
            if (!$isWrite && $action === 'iael_get') { json_response(['guest' => true, 'enabled' => false]); }
            json_response(['error' => i18n_t('Invités, mode consultation, kiosque : jamais d’IA en ligne.')], 403);
        }
        if (!$isWrite && $action === 'iael_get') { json_response(iael_public()); }
        if ($isWrite) {
            $r = match ($action) {
                'iael_save' => iael_save($payload),
                'iael_models' => iael_models($payload),
                'iael_prepare' => iael_prepare($pdo, $payload),
                'iael_send' => iael_send($payload),
                'iael_cancel' => iael_cancel($payload),
                default => null,
            };
            if ($r !== null) { json_response(['ok' => true, 'result' => $r]); }
        }
        json_response(['error' => i18n_t('Demande inconnue.')], 404);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (Throwable $e) { json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : $e->getMessage()], 502); }
}
