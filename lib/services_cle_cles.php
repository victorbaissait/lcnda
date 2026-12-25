<?php
declare(strict_types=1);

/**
 * 🔑 Services avec ma clé — la SEULE porte vers les clés (maquette VALIDÉE : docs/design/services-avec-cle.html).
 *
 *  Ce fichier ne range AUCUNE clé. Les clés sont gardées, chiffrées, par « 🔑 Mes clés » (lib/mes_cles.php, fabriqué à part) :
 *  jamais dans la base, une sauvegarde, un colis, le site familial ou un export. Tant que « Mes clés » n'est pas là, svk_get_key()
 *  rend null et chaque service reste éteint : l'app marche comme avant.
 *
 *  Branché sur « Mes clés » (lib/mes_cles.php) : lecture mes_cles_get($id, $pdo) ; la clé de secours de la copie chiffrée, fabriquée
 *  par l'app, y est rangée par mes_cles_save. Chaque id doit être dans son registre (MESCLES_SERVICES, et SERVICES de
 *  heritage-mes-cles.js) ; svk_registry() ci-dessous donne pour chacun : nom, usage, où obtenir la clé, en-tête / paramètre,
 *  hôte autorisé, ce qui part, licence.
 *
 */

/** Le registre des services à clé (repris par « 🔑 Mes clés »). Les textes sont en français, traduits à l'écran. */
function svk_registry(): array
{
    return [
        ['id' => 'geonames', 'icon' => '🌍', 'name' => 'GeoNames', 'use' => 'Les lieux du monde entier : position, région, anciens noms',
            'key' => 'Un nom d’utilisateur gratuit', 'get' => 'https://www.geonames.org/login', 'steps' => 'Crée un compte sur geonames.org, confirme le courriel, puis active « Free Web Services » dans ton compte. Le nom d’utilisateur est la clé.',
            'param' => 'paramètre username=', 'hosts' => ['secure.geonames.org', 'api.geonames.org'], 'sends' => 'Le nom du lieu',
            'licence' => 'Données CC BY 4.0 (« © GeoNames »)', 'licence_url' => 'https://www.geonames.org/about.html', 'free' => '10 000 recherches par jour, 1 000 par heure'],
        ['id' => 'mapillary', 'icon' => '📷', 'name' => 'Mapillary', 'use' => 'Les photos de la rue près d’un lieu ou d’une maison',
            'key' => 'Un jeton gratuit (« client token »)', 'get' => 'https://www.mapillary.com/dashboard/developers', 'steps' => 'Connecte-toi à Mapillary, ouvre « Developers », enregistre une application : copie le « Client Token » (MLY|…). Il faut avoir 16 ans ou plus.',
            'param' => 'en-tête Authorization: OAuth', 'hosts' => ['graph.mapillary.com'], 'sends' => 'Une position (latitude, longitude)',
            'licence' => 'Photos CC BY-SA (sauf mention contraire de Mapillary)', 'licence_url' => 'https://help.mapillary.com/hc/en-us/articles/115001770409'],
        ['id' => 'escriptorium', 'icon' => '✍️', 'name' => 'eScriptorium', 'use' => 'Lire l’écriture sur un serveur, ligne par ligne',
            'key' => 'Le jeton d’un serveur (université, association, ou le tien)', 'get' => 'https://gitlab.com/scripta/escriptorium', 'steps' => 'Sur le serveur eScriptorium : ton nom en haut → Profil → « API key ». Copie le jeton et l’adresse du serveur.',
            'param' => 'en-tête Authorization: Token', 'hosts' => [], 'user_host' => true, 'sends' => 'Les images des actes choisis',
            'licence' => 'Logiciel libre (MIT) ; tes images suivent les règles du serveur choisi', 'licence_url' => 'https://gitlab.com/scripta/escriptorium/-/blob/develop/LICENSE'],
        ['id' => 'libretranslate', 'icon' => '🌐', 'name' => 'LibreTranslate', 'use' => 'Traduire une lettre (allemand, italien, polonais…)',
            'key' => 'La clé payante du serveur public, ou ton propre serveur, gratuit et sans clé', 'get' => 'https://portal.libretranslate.com', 'steps' => 'Serveur public : achète une clé sur portal.libretranslate.com. Ton serveur : son adresse suffit, sans clé.',
            'param' => 'champ api_key', 'hosts' => ['libretranslate.com'], 'user_host' => true, 'sends' => 'Le texte à traduire',
            'licence' => 'Logiciel libre (AGPL-3.0)', 'licence_url' => 'https://github.com/LibreTranslate/LibreTranslate', 'optional_key' => true],
        ['id' => 'zotero', 'icon' => '📚', 'name' => 'Zotero', 'use' => 'Relire ma bibliothèque Zotero dans l’Atelier de recherche',
            'key' => 'Une clé Zotero gratuite (lecture seule suffit)', 'get' => 'https://www.zotero.org/settings/keys', 'steps' => 'zotero.org → Settings → Feeds/API → « Create new private key » : coche seulement « Allow library access ». Note aussi ton numéro d’utilisateur (« Your userID »).',
            'param' => 'en-tête Zotero-API-Key', 'hosts' => ['api.zotero.org'], 'sends' => 'Rien : l’app lit seulement ta bibliothèque',
            'licence' => 'Conditions d’utilisation du service Zotero', 'licence_url' => 'https://www.zotero.org/support/terms/terms_of_service'],
        ['id' => 'webdav', 'icon' => '☁️', 'name' => 'WebDAV (Nextcloud…)', 'use' => 'La copie de secours chez ton propre stockage, chiffrée avant de partir',
            'key' => 'Le mot de passe d’application du stockage', 'get' => 'https://docs.nextcloud.com/server/latest/user_manual/fr/session_management.html', 'steps' => 'Nextcloud : Paramètres → Sécurité → « Créer un mot de passe d’application ». L’adresse WebDAV est dans Fichiers → ⚙ Paramètres.',
            'param' => 'en-tête Authorization: Basic', 'hosts' => [], 'user_host' => true, 'sends' => 'La sauvegarde, chiffrée',
            'licence' => 'Protocole ouvert (RFC 4918)', 'licence_url' => 'https://www.rfc-editor.org/rfc/rfc4918'],
        ['id' => 's3', 'icon' => '🪣', 'name' => 'Stockage compatible S3', 'use' => 'La copie de secours chez ton propre stockage, chiffrée avant de partir',
            'key' => 'La clé secrète d’accès (« secret access key »)', 'get' => 'https://garagehq.deuxfleurs.fr/', 'steps' => 'Chez ton hébergeur (ou ton serveur Garage, MinIO…) : crée un compartiment et une clé limitée à ce compartiment.',
            'param' => 'signature AWS v4', 'hosts' => [], 'user_host' => true, 'sends' => 'La sauvegarde, chiffrée',
            'licence' => 'Interface ouverte et documentée', 'licence_url' => 'https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-authenticating-requests.html'],
        ['id' => 'ntfy', 'icon' => '📱', 'name' => 'ntfy', 'use' => 'Recevoir un message sur ton téléphone',
            'key' => 'Le jeton de ton serveur ntfy (facultatif sur le serveur public)', 'get' => 'https://docs.ntfy.sh/', 'steps' => 'Installe l’application ntfy sur le téléphone et abonne-toi au canal choisi ici. Avec un compte : Compte → « Jetons d’accès ».',
            'param' => 'en-tête Authorization: Bearer', 'hosts' => ['ntfy.sh'], 'user_host' => true, 'sends' => 'Le texte du message, sans nom au départ',
            'licence' => 'Logiciel libre (Apache 2.0 et GPLv2)', 'licence_url' => 'https://github.com/binwiederhier/ntfy', 'optional_key' => true],
        ['id' => 'caldav', 'icon' => '📅', 'name' => 'CalDAV', 'use' => 'Mon agenda synchronisé (anniversaires, fêtes, cousinades)',
            'key' => 'Le mot de passe d’application de l’agenda', 'get' => 'https://docs.nextcloud.com/server/latest/user_manual/fr/groupware/sync_ios.html', 'steps' => 'Crée un agenda à part (« Famille ») et copie son adresse CalDAV ; crée un mot de passe d’application.',
            'param' => 'en-tête Authorization: Basic', 'hosts' => [], 'user_host' => true, 'sends' => 'Les dates choisies',
            'licence' => 'Protocole ouvert (RFC 4791)', 'licence_url' => 'https://www.rfc-editor.org/rfc/rfc4791'],
        ['id' => 'smtp', 'icon' => '✉️', 'name' => 'Ma boîte mail (SMTP)', 'use' => 'Envoyer les invitations de la cousinade directement',
            'key' => 'Un mot de passe d’application de ta boîte', 'get' => 'https://www.rfc-editor.org/rfc/rfc5321', 'steps' => 'Dans les réglages de sécurité de ta messagerie : « mot de passe d’application ». Le serveur d’envoi (SMTP) et son port sont dans son aide.',
            'param' => 'AUTH PLAIN / LOGIN après TLS', 'hosts' => [], 'user_host' => true, 'sends' => 'Les invitations, par ta boîte',
            'licence' => 'Protocole ouvert (RFC 5321)', 'licence_url' => 'https://www.rfc-editor.org/rfc/rfc5321'],
    ];
}

function svk_registry_ids(): array { return array_column(svk_registry(), 'id'); }

/** La clé d'un service (ou null : service éteint). Jamais écrite dans un journal ni renvoyée à la page. */
function svk_get_key(PDO $pdo, string $id): ?string
{
    if (!in_array($id, svk_registry_ids(), true) && $id !== 'copie-chiffree') { return null; }
    svk_load_mes_cles();
    if (!function_exists('mes_cles_get') || !svk_known($id)) { return null; }
    try { $v = mes_cles_get($id, $pdo); } catch (Throwable $_) { return null; } // lib/mes_cles.php : mes_cles_get(string $service, ?PDO $pdo): string ('' = pas de clé)
    return is_string($v) && $v !== '' ? $v : null;
}

/** « 🔑 Mes clés » est-il là ? (sinon : les services restent éteints, et l'écran le dit) */
function svk_mes_cles_ready(): bool
{
    svk_load_mes_cles();
    return function_exists('mes_cles_get');
}

/** « Mes clés » connaît-il ce service ? (son registre MESCLES_SERVICES) */
function svk_known(string $id): bool
{
    svk_load_mes_cles();
    return defined('MESCLES_SERVICES') && isset(MESCLES_SERVICES[$id]);
}

/** Ranger une clé fabriquée par l'app (la clé de secours de la copie chiffrée) : seulement par « Mes clés ». */
function svk_set_key(PDO $pdo, string $id, string $value): bool
{
    svk_load_mes_cles();
    if (!function_exists('mes_cles_save') || !svk_known($id)) { return false; }
    try { mes_cles_ensure($pdo); mes_cles_save($pdo, ['service' => $id, 'key' => $value]); return true; } catch (Throwable $_) { return false; }
}

function svk_load_mes_cles(): void
{
    static $tried = false;
    if ($tried) { return; }
    $tried = true;
    if (!function_exists('mes_cles_get') && is_file(__DIR__ . '/mes_cles.php')) { require_once __DIR__ . '/mes_cles.php'; }
}
