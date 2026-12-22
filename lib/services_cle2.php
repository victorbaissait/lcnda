<?php
declare(strict_types=1);

/**
 * 🔑 Services avec ma clé — SÉRIE 2 (maquette VALIDÉE : docs/design/services-avec-cle.html, partie « 2 · Encore d’autres »).
 * Écrans : assets/js/heritage-services-cle2.js (et heritage-services-cle2-outils.js) · essais : tests/test-services-cle2.js
 *
 *  Les 11 services cochés + les 3 « sans clé du tout » :
 *   📄 Paperless-ngx · 🖼 Immich · ✍️ LanguageTool · 🎙 Transcription sur un serveur → lib/services_cle2_serveurs.php (TON serveur)
 *   🇺🇸 DPLA · 🏺 Smithsonian · 🖼 Openverse · 🌿 BHL · 🇳🇿 DigitalNZ · 🇩🇪 DDB · 🇳🇱 Rijksmuseum · 🌦 NOAA → lib/services_cle2_fonds.php
 *   🚗 OpenRouteService : seulement TON serveur ORS (le service public gratuit interdit l'usage commercial : pas fabriqué)
 *   🏛 Paris Musées : lien ↗ seulement (conditions de l'API et forme des réponses pas lues : pages fermées à l'atelier)
 *
 *  Les règles (mêmes pour tous) :
 *   - AUCUNE clé ici : elles sont lues par sc2_get_key() (lib/services_cle2_cles.php) dans « 🔑 Mes clés » ; un service qui en
 *     demande une reste éteint sans elle. Les adresses de serveurs (pas secrètes) sont dans la table services_cle2_conf
 *     (créée au premier enregistrement, POST seulement).
 *   - invités du wifi, mode consultation, kiosque : rien du tout, aucune connexion (sc2_ro()).
 *   - tous les appels partent d'ici (jamais de la page), avec un User-Agent qui dit ce que c'est, délai et taille bornés ;
 *     anti-SSRF (sc2_http) : l'hôte officiel du service seulement ; pour TON serveur, l'hôte que tu as tapé, jamais une adresse
 *     privée sauf si « 🏠 Serveur de mon réseau » est coché ; jamais 169.254.x / fe80:: ; adresse vérifiée figée (CURLOPT_RESOLVE),
 *     pas de proxy, pas de redirection suivie.
 *   - rien ne part sur une personne confidentielle (jamais) ni vivante (sauf ton serveur, si tu l'as coché pour ce service ;
 *     LanguageTool sur ton serveur l'accepte d'office, comme le dit la maquette) : sc2_privacy_check().
 *   - ce qui revient garde sa source et sa licence (↗) ; les textes reçus sont nettoyés ici et échappés par la page.
 *   - un GET n'écrit jamais en base ; les curseurs sont fermés avant les écritures.
 */

require_once __DIR__ . '/services_cle2_cles.php';

const SC2_UA = 'LCNDA-genealogie/1.0 (logiciel de genealogie installe chez soi ; services avec cle, serie 2)';
const SC2_CONF = 'services_cle2_conf';

/* ═════════════════════ 📋 le registre (pour l'écran et pour « 🔑 Mes clés ») ═════════════════════ */

/**
 * need : 'required' (éteint sans clé), 'optional' (marche sans), 'none' (pas de clé) ; link : seulement un lien ↗.
 * own : le serveur est celui de la personne (adresse tapée) ; hosts : les seuls hôtes officiels.
 * licence_read : ce qui a été lu (adresse, texte exact) ; 'page' = la page elle-même, 'extrait' = l'extrait d'une recherche.
 */
function sc2_registry(): array
{
    return [
        'paperless' => ['icon' => '📄', 'name' => 'Paperless-ngx', 'use' => 'Mes papiers scannés lus (OCR) et rangés',
            'need' => 'required', 'own' => true, 'how' => 'en-tête Authorization: Token', 'hosts' => [],
            'key' => 'Un jeton de ton serveur', 'get' => 'https://docs.paperless-ngx.com/api/', 'steps' => 'Dans Paperless : ton nom en haut à droite → « Mon profil » → « Jeton d’API » → créer, puis copier.',
            'sends' => 'Les scans choisis, vers ton serveur seulement', 'licence' => 'Logiciel libre (GPL-3.0)', 'licence_url' => 'https://github.com/paperless-ngx/paperless-ngx/blob/dev/LICENSE',
            'read' => ['url' => 'https://raw.githubusercontent.com/paperless-ngx/paperless-ngx/dev/LICENSE', 'how' => 'page', 'quote' => 'GNU GENERAL PUBLIC LICENSE — Version 3, 29 June 2007']],
        'immich' => ['icon' => '🖼', 'name' => 'Immich', 'use' => 'Prendre des photos dans mes albums de famille',
            'need' => 'required', 'own' => true, 'how' => 'en-tête x-api-key', 'hosts' => [],
            'key' => 'Une clé aux droits limités (lecture seule conseillée)', 'get' => 'https://immich.app/docs/api/', 'steps' => 'Dans Immich : Paramètres du compte → « Clés API » → nouvelle clé ; coche seulement la lecture des albums et des fichiers (album.read, asset.read, asset.view, asset.download).',
            'sends' => 'Rien : l’app lit tes albums. Rien n’est repris de sa reconnaissance des visages ni de ses personnes.', 'licence' => 'Logiciel libre (AGPL-3.0)', 'licence_url' => 'https://github.com/immich-app/immich/blob/main/LICENSE',
            'read' => ['url' => 'https://raw.githubusercontent.com/immich-app/immich/main/LICENSE', 'how' => 'page', 'quote' => 'GNU AFFERO GENERAL PUBLIC LICENSE — Version 3, 19 November 2007']],
        'languagetool' => ['icon' => '✍️', 'name' => 'LanguageTool', 'use' => 'Relire l’orthographe des récits, biographies et livres',
            'need' => 'optional', 'own' => true, 'how' => 'champs username et apiKey (service payant) ; rien sur ton serveur', 'hosts' => ['api.languagetoolplus.com'],
            'key' => 'Ton serveur sans clé, ou « courriel:clé » du service payant', 'get' => 'https://languagetool.org/proofreading-api', 'steps' => 'Ton serveur : son adresse suffit (ex. https://lt.maison.fr). Service payant : ta page de compte → « API » ; écris la clé sous la forme courriel:clé.',
            'sends' => 'Le texte relu (refusé s’il parle d’une personne vivante, sauf sur ton propre serveur ; jamais d’une fiche confidentielle)', 'licence' => 'Logiciel libre (LGPL-2.1) ; le service en ligne est payant', 'licence_url' => 'https://github.com/languagetool-org/languagetool/blob/master/COPYING.txt',
            'read' => ['url' => 'https://raw.githubusercontent.com/languagetool-org/languagetool/master/COPYING.txt', 'how' => 'page', 'quote' => 'GNU LESSER GENERAL PUBLIC LICENSE — Version 2.1, February 1999']],
        'transcription' => ['icon' => '🎙', 'name' => 'Transcription sur mon serveur (Speaches, whisper-server)', 'use' => 'Transcrire les longues interviews sur un ordinateur plus puissant',
            'need' => 'optional', 'own' => true, 'how' => 'en-tête Authorization: Bearer (si ton serveur en demande une)', 'hosts' => [],
            'key' => 'La clé de ton serveur (si tu en as mis une)', 'get' => 'https://github.com/speaches-ai/speaches', 'steps' => 'Speaches : l’adresse du serveur (ex. https://voix.maison.fr) ; la clé est celle de sa variable API_KEY. whisper-server (whisper.cpp) : son adresse, sans clé.',
            'sends' => 'Les sons choisis, vers ton serveur', 'licence' => 'Logiciels libres (Speaches : MIT ; whisper.cpp : MIT)', 'licence_url' => 'https://github.com/speaches-ai/speaches/blob/master/LICENSE',
            'read' => ['url' => 'https://raw.githubusercontent.com/speaches-ai/speaches/master/LICENSE · https://raw.githubusercontent.com/ggml-org/whisper.cpp/master/LICENSE', 'how' => 'page', 'quote' => 'MIT License — Copyright (c) 2024 Fedir Zadniprovskyi · MIT License — Copyright (c) 2023-2026 The ggml authors']],
        'parismusees' => ['icon' => '🏛', 'name' => 'Paris Musées', 'use' => 'Images des musées de Paris (Carnavalet…)', 'link' => true,
            'need' => 'required', 'own' => false, 'how' => '—', 'hosts' => [],
            'key' => 'Un jeton gratuit (pas utilisé : lien seulement)', 'get' => 'https://apicollections.parismusees.paris.fr/en', 'steps' => '',
            'sends' => 'Rien depuis l’app : le lien ouvre leur site avec les mots cherchés', 'licence' => 'Images des œuvres du domaine public en CC0 ; conditions de l’API pas lues', 'licence_url' => 'https://www.paris.fr/pages/150-000-oeuvres-des-musees-de-la-ville-de-paris-en-libre-utilisation-7420',
            'read' => ['url' => 'https://parismusees.paris.fr/en/actualite/open-content-150000-works-from-the-museum-collections-of-the-city-of-paris-freely', 'how' => 'extrait', 'quote' => 'Digital files that contain works that belong in the public sphere under a CCØ (Creative Commons Zero) licence will be made available to everyone (extrait ; la page de l’API et ses conditions ne s’ouvrent pas depuis l’atelier)']],
        'dpla' => ['icon' => '🇺🇸', 'name' => 'DPLA', 'use' => 'Bibliothèques des États-Unis : journaux, photos, documents',
            'need' => 'required', 'own' => false, 'how' => 'paramètre api_key', 'hosts' => ['api.dp.la'],
            'key' => 'Une clé gratuite reçue par courriel', 'get' => 'https://pro.dp.la/developers/api-basics', 'steps' => 'La page « API Basics » de DPLA explique comment demander la clé avec ton adresse de courriel ; elle arrive par courriel (32 signes).',
            'sends' => 'Les mots cherchés', 'licence' => 'Notices CC0 ; chaque document garde ses droits', 'licence_url' => 'https://dp.la/about/terms-conditions',
            'read' => ['url' => 'https://dp.la/about/terms-conditions', 'how' => 'extrait', 'quote' => 'all Metadata has been dedicated to the public pursuant to Creative Commons’ CC0 public domain dedication']],
        'smithsonian' => ['icon' => '🏺', 'name' => 'Smithsonian Open Access', 'use' => 'Objets, photos, archives pour illustrer une époque ou un métier',
            'need' => 'required', 'own' => false, 'how' => 'paramètre api_key', 'hosts' => ['api.si.edu'],
            'key' => 'Une clé gratuite api.data.gov', 'get' => 'https://api.data.gov/signup/', 'steps' => 'Remplis le formulaire de api.data.gov/signup : la clé arrive par courriel ; elle sert aussi à d’autres services publics américains.',
            'sends' => 'Les mots cherchés', 'licence' => 'Contenus ouverts CC0 (seulement ceux marqués CC0 sont gardés)', 'licence_url' => 'https://www.si.edu/openaccess',
            'read' => ['url' => 'https://www.si.edu/openaccess', 'how' => 'extrait', 'quote' => 'CC0 assets can be used for commercial purposes without attribution, permission, or fee paid to the Smithsonian']],
        'ors' => ['icon' => '🚗', 'name' => 'OpenRouteService (ton serveur)', 'use' => 'Trajets pour la cousinade : temps de route, covoiturages, plan d’accès',
            'need' => 'optional', 'own' => true, 'how' => 'en-tête Authorization (si ton serveur en demande une)', 'hosts' => [],
            'key' => 'La clé de ton serveur ORS (souvent aucune)', 'get' => 'https://giscience.github.io/openrouteservice/', 'steps' => 'Installe ORS chez toi (Docker) avec la carte de ta région, puis écris son adresse (ex. https://ors.maison.fr). Le service public gratuit d’ORS interdit l’usage commercial : il n’est pas proposé.',
            'sends' => 'Des positions seulement ; l’adresse de départ tapée par la personne elle-même, jamais tirée des fiches', 'licence' => 'Logiciel libre (GPL-3.0) ; données OpenStreetMap (ODbL)', 'licence_url' => 'https://github.com/GIScience/openrouteservice/blob/main/LICENSE',
            'read' => ['url' => 'https://raw.githubusercontent.com/GIScience/openrouteservice/main/LICENSE · https://openrouteservice.org/plans/', 'how' => 'page', 'quote' => 'GNU GENERAL PUBLIC LICENSE — Version 3, 29 June 2007 · offre Standard (extrait) : « Commercial use not allowed »']],
        'openverse' => ['icon' => '🖼', 'name' => 'Openverse', 'use' => 'Images libres de partout, licence et auteur gardés',
            'need' => 'optional', 'own' => false, 'how' => 'jeton Bearer obtenu avec client_id:client_secret (facultatif)', 'hosts' => ['api.openverse.org'],
            'key' => 'Marche sans clé ; « client_id:client_secret » donne plus de recherches', 'get' => 'https://api.openverse.org/v1/#tag/auth', 'steps' => 'Sans clé : rien à faire. Pour plus de recherches : inscris une application (POST /v1/auth_tokens/register/), confirme le courriel, puis écris client_id:client_secret.',
            'sends' => 'Les mots cherchés', 'licence' => 'Logiciel libre (MIT) ; chaque image avec sa licence Creative Commons (seules celles qui permettent tout usage sont montrées)', 'licence_url' => 'https://docs.openverse.org/terms_of_service.html',
            'read' => ['url' => 'https://raw.githubusercontent.com/WordPress/openverse/main/documentation/terms_of_service.md', 'how' => 'page', 'quote' => 'You must adhere to all rate limits, registration requirements… · You must not scrape the content in the Openverse catalog · Openverse reserves the right to charge fees for commercial uses of Openverse']],
        'bhl' => ['icon' => '🌿', 'name' => 'Biodiversity Heritage Library', 'use' => 'Ancêtres jardiniers et naturalistes : livres anciens de botanique, d’agriculture',
            'need' => 'required', 'own' => false, 'how' => 'paramètre apikey', 'hosts' => ['www.biodiversitylibrary.org'],
            'key' => 'Une clé gratuite', 'get' => 'https://www.biodiversitylibrary.org/getapikey', 'steps' => 'Crée un compte sur biodiversitylibrary.org, puis demande la clé sur la page « getapikey ».',
            'sends' => 'Les mots cherchés', 'licence' => 'Notices CC0 ; chaque ouvrage garde ses droits (souvent domaine public, parfois CC BY-NC-SA : voir l’ouvrage ↗)', 'licence_url' => 'https://about.biodiversitylibrary.org/?p=2894',
            'read' => ['url' => 'https://about.biodiversitylibrary.org/?p=2894', 'how' => 'extrait', 'quote' => 'The BHL makes its metadata available for public use under the CC0 1.0 Universal (CC0 1.0) Public Domain Dedication license']],
        'noaa' => ['icon' => '🌦', 'name' => 'NOAA (NCEI)', 'use' => 'La météo d’autrefois hors de France, quand une station existait',
            'need' => 'none', 'own' => false, 'how' => 'aucune (nouvelle adresse : Access Data Service v1)', 'hosts' => ['www.ncei.noaa.gov'],
            'key' => 'Aucune : la nouvelle adresse du service n’en demande pas', 'get' => 'https://www.ncei.noaa.gov/support/access-data-service-api-user-documentation', 'steps' => '',
            'sends' => 'Une position (arrondie) et une date', 'licence' => 'Domaine public aux États-Unis ; CC0 pour le reste du monde', 'licence_url' => 'https://www.ncei.noaa.gov/sites/default/files/2023-12/NCEI%20PD-10-2-02%20-%20Open%20Data%20Policy%20Signed.pdf',
            'read' => ['url' => 'https://www.ncei.noaa.gov/support/access-data-service-api-user-documentation', 'how' => 'page', 'quote' => 'Base URL https://www.ncei.noaa.gov/access/services/data/v1 (aucun jeton) · politique NCEI (extrait) : « these data are in the public domain in the United States… a Creative Commons CC0 license is applied for international users »']],
        'digitalnz' => ['icon' => '🇳🇿', 'name' => 'DigitalNZ', 'use' => 'Nouvelle-Zélande : photos, documents (Papers Past exclu : non commercial)',
            'need' => 'none', 'own' => false, 'how' => 'aucune', 'hosts' => ['api.digitalnz.org'],
            'key' => 'Aucune', 'get' => 'https://digitalnz.org/developers', 'steps' => '',
            'sends' => 'Les mots cherchés', 'licence' => 'Seules les notices marquées « usage commercial permis » sont montrées', 'licence_url' => 'https://digitalnz.org/about/terms-of-use/developer-api-terms-of-use',
            'read' => ['url' => 'https://digitalnz.org/about/terms-of-use/developer-api-terms-of-use · https://digitalnz.org/developers/api-docs-v3', 'how' => 'extrait', 'quote' => 'the DigitalNZ API no longer requires a key to access public content · Only API results where the is_commercial_use field set to True can be used for commercial purposes']],
        'ddb' => ['icon' => '🇩🇪', 'name' => 'Deutsche Digitale Bibliothek', 'use' => 'Allemagne : archives, bibliothèques, musées',
            'need' => 'none', 'own' => false, 'how' => 'aucune (API v2)', 'hosts' => ['api.deutsche-digitale-bibliothek.de'],
            'key' => 'Aucune', 'get' => 'https://api.deutsche-digitale-bibliothek.de/OpenAPI', 'steps' => '',
            'sends' => 'Les mots cherchés', 'licence' => 'Notices CC0 ; « Powered by Deutsche Digitale Bibliothek »', 'licence_url' => 'https://www.deutsche-digitale-bibliothek.de/content/terms/api',
            'read' => ['url' => 'https://www.deutsche-digitale-bibliothek.de/content/terms/api', 'how' => 'extrait', 'quote' => 'alle über die API zugänglichen Metadaten unter CC0 1.0 · Anwendungen … mit einem „Powered by Deutsche Digitale Bibliothek“-Logo gekennzeichnet']],
        'rijks' => ['icon' => '🇳🇱', 'name' => 'Rijksmuseum', 'use' => 'Pays-Bas : peintures, photos, objets',
            'need' => 'none', 'own' => false, 'how' => 'aucune (nouvelle API de recherche)', 'hosts' => ['data.rijksmuseum.nl', 'id.rijksmuseum.nl'],
            'key' => 'Aucune', 'get' => 'https://data.rijksmuseum.nl/docs/search', 'steps' => '',
            'sends' => 'Les mots cherchés', 'licence' => 'CC0 (notices et images)', 'licence_url' => 'https://www.rijksmuseum.nl/en/data/policy',
            'read' => ['url' => 'https://www.rijksmuseum.nl/en/data/policy', 'how' => 'extrait', 'quote' => 'waives rights through the Creative Commons Zero (CC0) Public Domain Statement']],
    ];
}

/* ═════════════════════ 🔒 qui a le droit : invités, consultation, kiosque ═════════════════════ */

function sc2_ro(): bool
{
    if (function_exists('lan_device') && lan_device()) { return true; }
    return function_exists('kiosk_state') && !empty(kiosk_state()['on']);
}
function sc2_no_ro(): void
{
    if (sc2_ro()) { throw new LcndaBadInput(i18n_t('Mode consultation ou appareil invité : aucun service en ligne, aucune connexion.')); }
}
function sc2_svc(string $id): array
{
    $r = sc2_registry()[$id] ?? null;
    if (!$r) { throw new LcndaBadInput(i18n_t('Service inconnu.')); }
    return $r + ['id' => $id];
}

/* ═════════════════════ ⚙️ les réglages d'un service (adresse de TON serveur, cases) — rien de secret ═════════════════════ */

function sc2_conf_all(PDO $pdo): array
{
    if (!db_table_exists($pdo, SC2_CONF)) { return []; }
    $st = $pdo->query('SELECT id, base_url, lan_ok, opts FROM ' . SC2_CONF);
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $o = json_decode((string) $r['opts'], true);
        $out[(string) $r['id']] = ['base_url' => (string) $r['base_url'], 'lan_ok' => (int) $r['lan_ok'] === 1, 'opts' => is_array($o) ? $o : []];
    }
    $st->closeCursor();
    return $out;
}
function sc2_conf(PDO $pdo, string $id): array { return sc2_conf_all($pdo)[$id] ?? ['base_url' => '', 'lan_ok' => false, 'opts' => []]; }

/** une adresse de serveur tapée : https (http seulement avec « serveur de mon réseau »), sans identifiant ni fragment */
function sc2_clean_base(string $u, bool $lanOk): string
{
    $u = rtrim(trim($u), '/');
    if ($u === '') { return ''; }
    if (strlen($u) > 300 || preg_match('/[\s<>"\'\\\\`{}|^]/', $u)) { throw new LcndaBadInput(i18n_t('Adresse illisible.')); }
    $p = parse_url($u);
    if (!is_array($p) || empty($p['host']) || isset($p['user']) || isset($p['pass']) || isset($p['query']) || isset($p['fragment'])) { throw new LcndaBadInput(i18n_t('Écris seulement l’adresse du serveur, sans identifiant ni « ? ».')); }
    $s = strtolower((string) ($p['scheme'] ?? ''));
    if ($s !== 'https' && !($s === 'http' && $lanOk)) { throw new LcndaBadInput(i18n_t('L’adresse doit commencer par https:// (http:// seulement pour un serveur de ton réseau, case cochée).')); }
    return $u;
}

/** POST sc2_conf_save {id, base_url, lan_ok, opts} */
function sc2_conf_save(PDO $pdo, array $d): array
{
    sc2_no_ro();
    $svc = sc2_svc((string) ($d['id'] ?? ''));
    $lan = !empty($d['lan_ok']) && !empty($svc['own']);
    $base = !empty($svc['own']) ? sc2_clean_base((string) ($d['base_url'] ?? ''), $lan) : '';
    $optsIn = is_array($d['opts'] ?? null) ? $d['opts'] : [];
    $opts = [];
    if (!empty($svc['own'])) { $opts['allow_living'] = !empty($optsIn['allow_living']); }
    if ($svc['id'] === 'transcription') { $opts['kind'] = ($optsIn['kind'] ?? '') === 'whispercpp' ? 'whispercpp' : 'openai'; $opts['model'] = mb_substr(preg_replace('/[^A-Za-z0-9._\/:-]/', '', (string) ($optsIn['model'] ?? '')) ?? '', 0, 80); }
    if ($svc['id'] === 'ors') { $opts['profile'] = in_array($optsIn['profile'] ?? '', ['driving-car', 'driving-hgv', 'cycling-regular', 'foot-walking'], true) ? $optsIn['profile'] : 'driving-car'; }
    if ($svc['id'] === 'languagetool') { $opts['premium'] = !empty($optsIn['premium']); }
    if (in_array($svc['id'], ['noaa', 'digitalnz', 'ddb', 'rijks', 'openverse'], true)) { $opts['on'] = !empty($optsIn['on']); } // sans clé : allumé seulement quand tu le décides
    $before = sc2_conf($pdo, $svc['id']);
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . SC2_CONF . ' (id TEXT PRIMARY KEY, base_url TEXT NOT NULL DEFAULT \'\', lan_ok INTEGER NOT NULL DEFAULT 0, opts TEXT NOT NULL DEFAULT \'{}\', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    $pdo->prepare('INSERT INTO ' . SC2_CONF . '(id, base_url, lan_ok, opts, updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET base_url=excluded.base_url, lan_ok=excluded.lan_ok, opts=excluded.opts, updated_at=CURRENT_TIMESTAMP')
        ->execute([$svc['id'], $base, $lan ? 1 : 0, json_encode($opts, JSON_UNESCAPED_UNICODE)]);
    return ['ok' => true, 'id' => $svc['id'], 'before' => $before];
}

/** un service est-il prêt ? (adresse si c'est ton serveur ; clé quand il en faut une ; allumé pour les « sans clé ») */
function sc2_ready(PDO $pdo, string $id): array
{
    $svc = sc2_svc($id);
    if (!empty($svc['link'])) { return ['ok' => false, 'why' => 'link']; }
    $c = sc2_conf($pdo, $id);
    $key = $svc['need'] === 'none' ? '' : sc2_get_key($id, $pdo);
    if ($id === 'languagetool' && !empty($c['opts']['premium'])) {
        if ($key === '') { return ['ok' => false, 'why' => 'key']; }
        return ['ok' => true, 'key' => $key, 'conf' => $c];
    }
    if (!empty($svc['own']) && $c['base_url'] === '') { return ['ok' => false, 'why' => 'server']; }
    if ($svc['need'] === 'required' && $key === '') { return ['ok' => false, 'why' => 'key']; }
    if (in_array($id, ['noaa', 'digitalnz', 'ddb', 'rijks', 'openverse'], true) && empty($c['opts']['on'])) { return ['ok' => false, 'why' => 'off']; }
    return ['ok' => true, 'key' => $key, 'conf' => $c];
}
function sc2_need(PDO $pdo, string $id): array
{
    sc2_no_ro();
    $r = sc2_ready($pdo, $id);
    if (!$r['ok']) {
        throw new LcndaBadInput(match ($r['why']) {
            'key' => i18n_t('Service éteint : mets d’abord sa clé dans « 🔑 Mes clés ».'),
            'server' => i18n_t('Service éteint : écris d’abord l’adresse de ton serveur.'),
            'off' => i18n_t('Service éteint : allume-le d’abord dans ses réglages.'),
            default => i18n_t('Ce service n’existe ici que sous forme de lien.'),
        });
    }
    return $r;
}

/** GET sc2_state : le registre, l'état de chaque service — jamais une clé */
function sc2_state(PDO $pdo): array
{
    $ro = sc2_ro();
    $conf = $ro ? [] : sc2_conf_all($pdo);
    $out = [];
    foreach (sc2_registry() as $id => $s) {
        $r = $ro ? ['ok' => false, 'why' => 'ro'] : sc2_ready($pdo, $id);
        $out[] = ['id' => $id] + array_diff_key($s, ['read' => 1]) + ['read' => $s['read'],
            'ready' => $r['ok'], 'why' => $r['why'] ?? '', 'has_key' => !$ro && $s['need'] !== 'none' && empty($s['link']) && sc2_get_key($id, $pdo) !== '',
            'store_knows' => sc2_store_knows($id), 'conf' => $conf[$id] ?? ['base_url' => '', 'lan_ok' => false, 'opts' => []]];
    }
    return ['ro' => $ro, 'store' => sc2_store_ready(), 'services' => $out];
}

/* ═════════════════════ 🛡 la vie privée : vivants et confidentiels ═════════════════════ */

/** [id => 'living'|'private'|'maybe'|'failed'] pour toute la base (règle du partage : lib/website.php) */
function sc2_hidden(PDO $pdo): array
{
    if (!function_exists('website_privacy')) { require_once __DIR__ . '/website.php'; }
    try { $pv = website_privacy($pdo); } catch (Throwable $_) { throw new LcndaBadInput(i18n_t('La vérification des personnes vivantes n’a pas répondu : rien n’est envoyé.')); }
    if (!empty($pv['failed'])) { throw new LcndaBadInput(i18n_t('La vérification des personnes vivantes n’a pas répondu : rien n’est envoyé.')); }
    return $pv;
}
function sc2_fold(string $s): string
{
    $s = mb_strtolower(trim((string) preg_replace('/\s+/u', ' ', $s)));
    $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
    return ' ' . (string) preg_replace('/[^a-z0-9]+/', ' ', $t !== false && $t !== '' ? $t : $s) . ' ';
}

/**
 * Peut-on envoyer ? Personnes liées ($ids) et noms écrits dans le texte. Confidentielle : jamais. Vivante (ou peut-être) :
 * seulement si $livingOk (ton serveur, case cochée ; LanguageTool sur ton serveur). Sinon une exception qui dit pourquoi.
 */
function sc2_privacy_check(PDO $pdo, array $ids, string $text, bool $livingOk): void
{
    $pv = sc2_hidden($pdo);
    $hidden = $pv['hidden']; $persons = $pv['persons'];
    $isPrivate = static fn(int $id) => ($hidden[$id] ?? '') === 'private' || (int) ($persons[$id]['is_private'] ?? 0) === 1;
    foreach ($ids as $id) {
        $id = (int) $id; if ($id <= 0 || !isset($persons[$id])) { continue; }
        if ($isPrivate($id)) { throw new LcndaBadInput(i18n_t('Fiche confidentielle : rien n’est envoyé à un service extérieur.')); }
        if (isset($hidden[$id]) && !$livingOk) { throw new LcndaBadInput(i18n_t('Personne vivante (ou peut-être vivante) : rien n’est envoyé à ce service.')); }
    }
    if (trim($text) === '') { return; }
    $hay = sc2_fold($text);
    foreach ($hidden as $hid => $kind) {
        $p = $persons[$hid] ?? null; if (!$p) { continue; }
        $first = trim((string) $p['first_name']); $last = trim((string) $p['last_name']);
        if ($first === '' || $last === '') { continue; }
        $one = trim(preg_split('/\s+/u', $first)[0] ?? '');
        foreach (array_unique([$first . ' ' . $last, $last . ' ' . $first, $one . ' ' . $last, $last . ' ' . $one]) as $full) {
            if (mb_strlen($full) < 5 || !str_contains($hay, sc2_fold($full))) { continue; }
            if ($isPrivate((int) $hid)) { throw new LcndaBadInput(i18n_t('Le texte nomme une personne confidentielle : rien n’est envoyé.')); }
            if (!$livingOk) { throw new LcndaBadInput(i18n_t('Le texte nomme une personne vivante (ou peut-être vivante) : rien n’est envoyé à ce service.')); }
        }
    }
}

/** les personnes liées à un média */
function sc2_media_people(PDO $pdo, int $mediaId): array
{
    $st = $pdo->prepare("SELECT entity_id FROM media_links WHERE media_id=? AND entity_type='person'");
    $st->execute([$mediaId]); $ids = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN)); $st->closeCursor();
    return $ids;
}
function sc2_media_row(PDO $pdo, int $id): array
{
    $st = $pdo->prepare('SELECT * FROM media WHERE id=?'); $st->execute([$id]); $m = $st->fetch(PDO::FETCH_ASSOC); $st->closeCursor();
    if (!$m) { throw new LcndaBadInput(i18n_t('Média introuvable.')); }
    $f = MEDIA_DIR . '/' . basename((string) $m['filename']);
    if ((string) $m['filename'] === '' || !is_file($f)) { throw new LcndaBadInput(i18n_t('Le fichier de ce média n’est pas sur cet ordinateur.')); }
    $m['path'] = $f;
    return $m;
}

/* ═════════════════════ 🌐 le réseau : sûr, borné, côté serveur ═════════════════════ */

/** essais (GENEALOGY_TEST=1) : LCNDA_TEST_SC2_ORIGIN = http://127.0.0.1:port remplace les hôtes officiels (faux services locaux) */
function sc2_test_origin(): string
{
    $o = (string) getenv('LCNDA_TEST_SC2_ORIGIN');
    return getenv('GENEALOGY_TEST') === '1' && preg_match('#^http://127\.0\.0\.1:\d{2,5}$#', $o) ? $o : '';
}
/** l'adresse d'un service officiel (ou celle du faux service de l'essai) */
function sc2_official(string $url): string
{
    $o = sc2_test_origin();
    if ($o === '') { return $url; }
    $p = parse_url($url);
    return $o . '/' . ($p['host'] ?? '') . ($p['path'] ?? '/') . (isset($p['query']) ? '?' . $p['query'] : '');
}
/** une IP permise ? publique toujours ; privée seulement avec « serveur de mon réseau » ; jamais lien-local, jamais « non spécifiée » */
function sc2_ip_ok(string $ip, bool $lanOk): bool
{
    if (link_ip_public($ip)) { return true; }
    if (!$lanOk) { return false; }
    $bin = @inet_pton($ip); if ($bin === false) { return false; }
    if (strlen($bin) === 16 && str_starts_with($bin, str_repeat("\0", 10) . "\xff\xff")) { return sc2_ip_ok((string) inet_ntop(substr($bin, 12)), $lanOk); }
    if (strlen($bin) === 4) { return !(ord($bin[0]) === 169 && ord($bin[1]) === 254) && ord($bin[0]) !== 0; }
    if (ord($bin[0]) === 0xfe && (ord($bin[1]) & 0xc0) === 0x80) { return false; }
    return $bin !== str_repeat("\0", 16);
}

/**
 * Une demande vers un service. $o : url, method, headers[], body (texte ou tableau multipart), hosts[] (hôtes officiels permis)
 * ou own=true (l'hôte tapé par la personne, lan_ok), timeout, max, secret (masqué des messages).
 * → ['code', 'body', 'type']. Aucune redirection suivie, aucun proxy, IP vérifiée puis figée.
 */
function sc2_http(array $o): array
{
    if (!function_exists('curl_init')) { throw new RuntimeException(i18n_t('Impossible : PHP n’a pas l’extension curl.')); }
    sc2_no_ro();
    $url = (string) $o['url']; $lan = !empty($o['lan_ok']);
    $secret = (string) ($o['secret'] ?? '');
    $clean = static fn(string $s) => $secret !== '' ? str_replace([$secret, rawurlencode($secret)], '•••', $s) : $s;
    $p = parse_url($url);
    $scheme = strtolower((string) ($p['scheme'] ?? '')); $host = strtolower(trim((string) ($p['host'] ?? ''), '[]'));
    $test = sc2_test_origin() !== '' && str_starts_with($url, sc2_test_origin() . '/');
    $resolve = [];
    if (!$test) {
        $refuse = new LcndaBadInput(i18n_t('Adresse refusée : seulement le serveur du service.'));
        if ($host === '' || isset($p['user']) || isset($p['pass'])) { throw $refuse; }
        if (empty($o['own'])) {
            if ($scheme !== 'https' || !in_array($host, array_map('strtolower', (array) ($o['hosts'] ?? [])), true)) { throw $refuse; }
            $lan = false;
        } elseif ($scheme !== 'https' && !($scheme === 'http' && $lan)) { throw $refuse; }
        $port = (int) ($p['port'] ?? ($scheme === 'https' ? 443 : 80));
        $privMsg = i18n_t('Adresse refusée : ce serveur est sur un réseau privé. Coche « 🏠 Serveur de mon réseau » si c’est le tien.');
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            if (!sc2_ip_ok($host, $lan)) { throw new LcndaBadInput($privMsg); }
        } else {
            if (!$lan && ($host === 'localhost' || str_ends_with($host, '.localhost') || str_ends_with($host, '.local') || str_ends_with($host, '.lan') || str_ends_with($host, '.home') || !str_contains($host, '.'))) { throw new LcndaBadInput($privMsg); }
            $ips = $host === 'localhost' ? ['127.0.0.1'] : (@gethostbynamel($host) ?: []);
            foreach ((@dns_get_record($host, DNS_AAAA) ?: []) as $rec) { if (!empty($rec['ipv6'])) { $ips[] = $rec['ipv6']; } }
            if (!$ips) { throw new RuntimeException(i18n_t('Serveur introuvable : vérifie l’adresse (ou la connexion à Internet).')); }
            foreach ($ips as $ip) { if (!sc2_ip_ok($ip, $lan)) { throw new LcndaBadInput($privMsg); } }
            $resolve = [CURLOPT_RESOLVE => [$host . ':' . $port . ':' . (str_contains($ips[0], ':') ? '[' . $ips[0] . ']' : $ips[0])]];
        }
    }
    $max = max(1024, min(60 * 1024 * 1024, (int) ($o['max'] ?? 3 * 1024 * 1024)));
    $body = ''; $size = 0; $too = false;
    $headers = array_values(array_filter(array_map('strval', (array) ($o['headers'] ?? [])), static fn($h) => !preg_match('/[\r\n]/', $h)));
    $ch = curl_init($url);
    $opt = $resolve + [CURLOPT_CUSTOMREQUEST => strtoupper((string) ($o['method'] ?? 'GET')), CURLOPT_RETURNTRANSFER => false, CURLOPT_FOLLOWLOCATION => false, CURLOPT_MAXREDIRS => 0,
        CURLOPT_PROXY => '', CURLOPT_NOPROXY => '*', CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => max(3, min(900, (int) ($o['timeout'] ?? 20))),
        CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS, CURLOPT_USERAGENT => SC2_UA, CURLOPT_ENCODING => '', CURLOPT_HTTPHEADER => $headers,
        CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_WRITEFUNCTION => static function ($c, $chunk) use (&$body, &$size, &$too, $max) { $size += strlen($chunk); if ($size > $max) { $too = true; return 0; } $body .= $chunk; return strlen($chunk); },
    ] + lcnda_curl_tls();
    if (array_key_exists('body', $o) && $o['body'] !== null) { $opt[CURLOPT_POSTFIELDS] = $o['body']; }
    curl_setopt_array($ch, $opt);
    curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $type = strtolower((string) (curl_getinfo($ch, CURLINFO_CONTENT_TYPE) ?: '')); $errno = curl_errno($ch);
    unset($ch);
    if ($too) { throw new RuntimeException(i18n_t('Réponse trop grosse : arrêtée.')); }
    if ($errno && !$code) { throw new RuntimeException($clean($errno === CURLE_OPERATION_TIMEDOUT ? i18n_t('Le serveur met trop de temps à répondre.') : i18n_t('Le serveur ne répond pas (pas de réseau ?).'))); }
    return ['code' => $code, 'body' => $body, 'type' => $type];
}

/** une erreur lisible (jamais l'adresse complète ni la clé) */
function sc2_http_error(int $code): string
{
    return match (true) {
        $code === 401, $code === 403 => i18n_t('Clé refusée par le service (vérifie-la dans « 🔑 Mes clés »).'),
        $code === 404 => i18n_t('Adresse introuvable sur ce serveur.'),
        $code === 429 => i18n_t('Trop de demandes : le service demande d’attendre un peu.'),
        $code >= 500 => i18n_t('Le service a un problème (erreur {code}) : réessaie plus tard.', ['code' => (string) $code]),
        default => i18n_t('Réponse inattendue du service (erreur {code}).', ['code' => (string) $code]),
    };
}
function sc2_json(array $r): array
{
    if ($r['code'] < 200 || $r['code'] >= 300) { throw new RuntimeException(sc2_http_error($r['code'])); }
    $j = json_decode($r['body'], true);
    if (!is_array($j)) { throw new RuntimeException(i18n_t('Réponse illisible du service.')); }
    return $j;
}
/** un texte reçu : sans balises ni caractères de contrôle, borné (la page l'échappe en plus) */
function sc2_txt(mixed $v, int $max = 300): string
{
    if (is_array($v)) { $v = implode(' · ', array_filter(array_map(static fn($x) => is_scalar($x) ? (string) $x : '', array_slice($v, 0, 5)))); }
    $s = is_scalar($v) ? (string) $v : '';
    $s = html_entity_decode(strip_tags($s), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $s = (string) preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/u', '', $s);
    return mb_substr(trim((string) preg_replace('/\s+/u', ' ', $s)), 0, $max);
}
/** une adresse reçue : seulement https (ou http) sans espace ni guillemet ; sinon '' */
function sc2_url(mixed $v): string
{
    $s = is_string($v) ? trim($v) : '';
    return preg_match('#^https?://[^\s<>"\'`]{3,1500}$#i', $s) ? $s : '';
}

/** au plus 1 demande par demi-seconde et 30 par minute, par service (fichier verrouillé) */
function sc2_throttle(string $id): void
{
    $f = rtrim((string) (defined('DATA_DIR') ? DATA_DIR : sys_get_temp_dir()), '/') . '/sc2-' . preg_replace('/[^a-z0-9]/', '', $id) . '-throttle.json';
    $h = @fopen($f, 'c+'); if (!$h) { return; }
    try {
        flock($h, LOCK_EX);
        $st = json_decode((string) stream_get_contents($h), true); $now = microtime(true);
        $recent = array_values(array_filter(array_map('floatval', is_array($st) ? ($st['t'] ?? []) : []), static fn($t) => $t > $now - 60));
        if (count($recent) >= 30) { throw new RuntimeException(i18n_t('Beaucoup de demandes en une minute : attends un peu, puis réessaie.')); }
        $last = $recent ? max($recent) : 0.0;
        if ($now - $last < 0.5) { usleep((int) ((0.5 - ($now - $last)) * 1e6)); $now = microtime(true); }
        $recent[] = $now;
        ftruncate($h, 0); rewind($h); fwrite($h, json_encode(['t' => $recent]));
    } finally { flock($h, LOCK_UN); fclose($h); }
}

/* ═════════════════════ 🖼 garder une image reçue dans les médias, avec sa source et sa licence ═════════════════════ */

/** l'extension d'une image d'après ses premiers octets ('' si ce n'en est pas une) */
function sc2_image_ext(string $b): string
{
    return match (true) {
        str_starts_with($b, "\xFF\xD8\xFF") => 'jpg',
        str_starts_with($b, "\x89PNG\r\n\x1a\n") => 'png',
        str_starts_with($b, 'GIF87a'), str_starts_with($b, 'GIF89a') => 'gif',
        str_starts_with($b, 'RIFF') && substr($b, 8, 4) === 'WEBP' => 'webp',
        default => '',
    };
}

/**
 * POST : range l'image (déjà reçue) dans les médias ; la description dit d'où elle vient, sa licence et son auteur ; reliée à la
 * fiche choisie (si elle n'est pas verrouillée). Repère : document_reference = « sc2:<service>:<id> » (pour ↶ Annuler).
 */
function sc2_store_image(PDO $pdo, string $bytes, array $m, int $personId = 0): array
{
    $ext = sc2_image_ext($bytes);
    if ($ext === '') { throw new RuntimeException(i18n_t('Ce n’est pas une image : rien n’est gardé.')); }
    if ($personId) {
        if (!person_exists($pdo, $personId)) { throw new LcndaBadInput(i18n_t('Personne introuvable.')); }
        if (person_is_locked($pdo, $personId)) { throw new LcndaBadInput(i18n_t('Fiche verrouillée : on n’y relie pas de nouveau média. Déverrouille-la d’abord.')); }
    }
    if (!is_dir(MEDIA_DIR)) { @mkdir(MEDIA_DIR, 0775, true); }
    $name = bin2hex(random_bytes(16)) . '.' . $ext;
    if (@file_put_contents(MEDIA_DIR . '/' . $name, $bytes) === false) { throw new RuntimeException(i18n_t('Impossible de ranger le fichier dans les médias.')); }
    $desc = implode("\n", array_filter([
        $m['source'] !== '' ? i18n_t('Source : {s}', ['s' => $m['source']]) : '',
        ($m['licence'] ?? '') !== '' ? i18n_t('Licence : {l}', ['l' => $m['licence']]) : '',
        ($m['creator'] ?? '') !== '' ? i18n_t('Auteur : {a}', ['a' => $m['creator']]) : '',
        ($m['licence_url'] ?? '') !== '' ? '↗ ' . $m['licence_url'] : '',
    ]));
    $pdo->prepare("INSERT INTO media(title, description, media_type, filename, thumbnail, date_text, document_title, document_url, document_reference) VALUES(?,?,'image',?,?,?,?,?,?)")
        ->execute([mb_substr($m['title'] !== '' ? $m['title'] : 'Image', 0, 300), mb_substr($desc, 0, 1500), $name, $name, mb_substr((string) ($m['date'] ?? ''), 0, 80),
            mb_substr($m['source'], 0, 200), sc2_url($m['url'] ?? ''), mb_substr((string) $m['ref'], 0, 200)]);
    $mid = (int) $pdo->lastInsertId();
    if ($personId) {
        $pos = $pdo->prepare("SELECT COALESCE(MAX(position),0)+1 FROM media_links WHERE entity_type='person' AND entity_id=?"); $pos->execute([$personId]); $p = (float) $pos->fetchColumn(); $pos->closeCursor();
        $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?,'person',?,?)")->execute([$mid, $personId, $p]);
    }
    return ['media_id' => $mid, 'filename' => $name];
}

/** POST sc2_undo_keep {media_id} : ↶ retire une image gardée par un de ces services (dans l'heure) */
function sc2_undo_keep(PDO $pdo, array $d): array
{
    sc2_no_ro();
    $id = safe_int($d['media_id'] ?? 0);
    $st = $pdo->prepare("SELECT id, filename FROM media WHERE id=? AND document_reference LIKE 'sc2:%' AND created_at >= datetime('now', '-1 hour')");
    $st->execute([$id]); $m = $st->fetch(PDO::FETCH_ASSOC); $st->closeCursor();
    if (!$m) { throw new LcndaBadInput(i18n_t('Rien à annuler (déjà retiré, ou trop ancien).')); }
    $pdo->prepare('DELETE FROM media_links WHERE media_id=?')->execute([$id]);
    $pdo->prepare('DELETE FROM media WHERE id=?')->execute([$id]);
    $f = MEDIA_DIR . '/' . basename((string) $m['filename']); if ((string) $m['filename'] !== '' && is_file($f)) { @unlink($f); }
    return ['ok' => true];
}

/* ═════════════════════ les routes (api.php : préfixe « sc2_ ») ═════════════════════ */

function sc2_dispatch(PDO $pdo, string $action, bool $isWrite, array $data): never
{
    require_once __DIR__ . '/services_cle2_fonds.php';
    require_once __DIR__ . '/services_cle2_serveurs.php';
    try {
        if (!$isWrite) {
            json_response(match ($action) {
                'sc2_state' => sc2_state($pdo),
                'sc2_search' => sc2_search($pdo, $_GET),
                'sc2_search_thumb' => sc2_search_thumb($pdo, $_GET),
                'sc2_noaa_event' => sc2_noaa_event($pdo, $_GET),
                'sc2_immich_albums' => sc2_immich_albums($pdo),
                'sc2_immich_album' => sc2_immich_album($pdo, $_GET),
                'sc2_immich_thumb' => sc2_immich_thumb($pdo, $_GET),
                default => throw new RuntimeException('Action inconnue'),
            });
        }
        if ($action === 'sc2_transcribe') { $data = is_string($_POST['data'] ?? null) ? (json_decode((string) $_POST['data'], true) ?: []) : $data; }
        json_response(['ok' => true, 'result' => match ($action) {
            'sc2_conf_save' => sc2_conf_save($pdo, $data),
            'sc2_test' => sc2_test($pdo, $data),
            'sc2_keep' => sc2_keep($pdo, $data),
            'sc2_undo_keep' => sc2_undo_keep($pdo, $data),
            'sc2_paperless_send' => sc2_paperless_send($pdo, $data),
            'sc2_paperless_fetch' => sc2_paperless_fetch($pdo, $data),
            'sc2_paperless_undo' => sc2_paperless_undo($pdo, $data),
            'sc2_immich_take' => sc2_immich_take($pdo, $data),
            'sc2_lt_check' => sc2_lt_check($pdo, $data),
            'sc2_transcribe' => sc2_transcribe($pdo, $data, $_FILES['file'] ?? null),
            'sc2_ors_trips' => sc2_ors_trips($pdo, $data),
            default => throw new RuntimeException('Action inconnue'),
        }]);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (Throwable $e) {
        json_response(['error' => $e->getMessage() === 'Action inconnue' ? i18n_t('Demande inconnue.') : $e->getMessage()], $e->getMessage() === 'Action inconnue' ? 400 : 502);
    }
}
