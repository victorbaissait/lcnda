<?php
declare(strict_types=1);
/** Enregistrement refusé parce que la même chose a changé ailleurs (autre onglet, autre fenêtre) depuis son ouverture : réponse 409. */
if (!class_exists('LcndaConflict')) { class LcndaConflict extends RuntimeException {} }
if (!class_exists('LcndaBadInput')) { class LcndaBadInput extends RuntimeException {} } // donnée de mauvaise forme envoyée par la page → 422
/** La base est tenue par un autre programme (verrou SQLite) dès son ouverture : réponse 503, message « que faire » (db()). */
if (!class_exists('LcndaDbBusy')) { class LcndaDbBusy extends RuntimeException {} }
const DB_BUSY_MESSAGE = 'La base est occupée par un autre programme : une autre copie de l’application, un logiciel qui a ouvert le fichier, ou une synchronisation (OneDrive, Dropbox, iCloud…) en train de le recopier. Ferme cet autre programme ou attends la fin de la synchronisation, puis relance l’application. Rien n’a été modifié.';
/** Version d'un contenu enregistré (tableau, mise en page) : change dès que le contenu change, même dans la même seconde. */
function content_rev(?string $json): string { return substr(sha1((string) $json), 0, 16); }
/** Le JSON reçu est lu en tableaux PHP : un objet vide {} y devient [] et repartait ainsi au navigateur (où ce qu'on y range
 *  ensuite est ignoré). Remet un objet vide pour les clés qui sont des objets côté JS (ex. look, tf, kf du montage). */
function json_keep_objects(mixed $v, array $objectKeys): mixed
{
    if (!is_array($v)) { return $v; }
    foreach ($v as $k => $x) {
        if (is_string($k) && in_array($k, $objectKeys, true) && $x === []) { $v[$k] = new stdClass(); }
        elseif (is_array($x)) { $v[$k] = json_keep_objects($x, $objectKeys); }
    }
    return $v;
}

require_once __DIR__ . '/host_guard.php'; // noms d'hôte locaux seulement (aussi sous Apache / MAMP, sans router.php)
if (!lcnda_host_guard()) exit;
require_once __DIR__ . '/paths.php';   // APP_ROOT, DATA_DIR, MEDIA_DIR
require_once __DIR__ . '/reseau_local.php'; // 🖧 appareil invité (porte du wifi) : lecture seule, registre
require_once __DIR__ . '/text.php';    // ascii_fold()
require_once __DIR__ . '/recherche_fr.php'; // 🔎 recherche « à la française » (noms, prénoms, lieux, dates)
require_once __DIR__ . '/i18n.php';    // 🌐 i18n_t() : messages d'erreur dans la langue de la page
require_once __DIR__ . '/versions_lues.php'; // 🔁 un même projet dans deux fenêtres : version lue, version écrasée gardée
require_once __DIR__ . '/migrations.php'; // migrate_database(), SCHEMA_VERSION
require_once __DIR__ . '/calc_cache.php'; // 🐘 calculs lourds gardés tant que la généalogie ne change pas (data_gen, migration 100)
require_once __DIR__ . '/reference.php';
require_once __DIR__ . '/registers.php';
require_once __DIR__ . '/research.php';
require_once __DIR__ . '/saints.php';     // prénom et saint du jour
require_once __DIR__ . '/employers.php';
require_once __DIR__ . '/cadres.php'; // 🖌 cadres des blocs, widgets et sections (cadre_clean)
require_once __DIR__ . '/fonds_perso.php'; // 🧩 ✏️ Mes fonds : le SVG des fonds à soi, repassé par une liste blanche
require_once __DIR__ . '/family_booklets.php';
require_once __DIR__ . '/pets.php';
require_once __DIR__ . '/boards.php'; // tableaux (façon Freeform) // livrets de famille
require_once __DIR__ . '/topic_sheets.php'; // 📒 Fiches sur un sujet
require_once __DIR__ . '/diagrams.php';
require_once __DIR__ . '/cartes_separees.php'; // 🗂 Cartes séparées : lignes des Cartes à dessiner rangées à part, classeurs de cartes
require_once __DIR__ . '/vector.php';
require_once __DIR__ . '/workbooks.php'; // 🧾 Tableur : les classeurs (Outils de modification)
require_once __DIR__ . '/textdocs.php'; // 📝 Traitement de texte : les documents et leurs versions (Outils de modification)
require_once __DIR__ . '/website.php'; // 🌐 Mon site web : les sites, leurs versions, les blocs de la généalogie, l'export (Outils de modification)
require_once __DIR__ . '/cadastre.php'; // 🗺 Cadastre : les parcelles et leurs liens (Listes → Lieux et maisons)
require_once __DIR__ . '/successions.php'; // 🏠 Héritages et successions : actes, héritiers, biens, chaîne des propriétaires
require_once __DIR__ . '/transcriptions.php'; // 📜 Transcription d'actes
require_once __DIR__ . '/media_pages.php'; // 📑 un document en plusieurs pages (ensembles de pages)
require_once __DIR__ . '/doc_links.php'; // 🔗 documents liés (deux documents différents, reliés pour une raison)
require_once __DIR__ . '/recueil_etat.php'; // 🗂 état des pages d'un recueil (migration 106)
require_once __DIR__ . '/recueil_toc.php'; // 📑 sommaire d'un recueil (migration 107)
require_once __DIR__ . '/recueil_fiche.php'; // 🏛 fiche d'identité d'un recueil (migration 108)
require_once __DIR__ . '/recueil_sens.php'; // 💡 ce qu'on trouve dans un recueil
require_once __DIR__ . '/recueil_plus.php';
require_once __DIR__ . '/recueil_iiif.php'; // 📚 un recueil depuis un registre en ligne (IIIF)
require_once __DIR__ . '/recueil_dossiers.php'; // 📁 ranger les recueils : dossiers, service et série
require_once __DIR__ . '/anim_studio.php'; // 🎞 Studio d'animation : projets, données des modèles (migration 110) // ➕ confiée à, avancement, EAD (migration 109)
require_once __DIR__ . '/slideshows.php'; // 🎞️ Diaporamas et récits
require_once __DIR__ . '/houses.php'; // 🏠 Maisons de famille
require_once __DIR__ . '/house_library.php'; // 🏠 Plan de maison : objets créés, bibliothèque en ligne libre de droit, packs ZIP
require_once __DIR__ . '/dna.php';          // 🧬 ADN       // ✒️ Dessin vectoriel     // 📊 Mes diagrammes
require_once __DIR__ . '/periodicals.php';  // 📰 Revues et magazines, ✉️ petites annonces
require_once __DIR__ . '/layout_docs.php'; // 📐 Atelier de mise en page
require_once __DIR__ . '/montage_projects.php'; // 🎬 Projets de montage vidéo
require_once __DIR__ . '/retouch_projects.php'; // 🎚️ Projets de retouche
require_once __DIR__ . '/audio_projects.php'; // 🎧 Projets audio
require_once __DIR__ . '/projets_annuler.php'; // ↶ Annuler la suppression d'un projet d'outil (au lieu de « Es-tu sûr ? »)
require_once __DIR__ . '/audio_studio.php'; // 🎚️ Studio son : zones, passages reliés, transcription
require_once __DIR__ . '/family_book.php'; // livre de famille (parties, formats) // fiches d'employeurs
require_once __DIR__ . '/suggestions.php'; // suggestions de recherche (trous de la lignée Sosa)
require_once __DIR__ . '/research_gaps.php'; // « Que manque-t-il ? » : les actes à chercher, où et dans quelle série
require_once __DIR__ . '/socface.php'; // 🧾 Recensements SocFace (FranceArchives) : import des CSV, vérification, écarts
require_once __DIR__ . '/sources_ouvertes.php'; // 🗂 Archives en ligne : Mémoire des hommes, Léonore, matricules, presse (ouvre le navigateur, importe ce qu'on a téléchargé)
require_once __DIR__ . '/sources_ouvertes_3.php'; // 🌍 Archives en ligne (3e lot) : CICR, Sycomore, brevets, thèses, Polytechnique, Antenati, Open Archives, FreeBMD, Find a Grave, Justes… (même modèle, aucune requête vers les sites)
require_once __DIR__ . '/sources_ouvertes_5.php'; // 🌍 Archives en ligne (5e lot) : FamilySearch, WikiTree, Fichier Origine, Castle Garden, Sainte-Hélène, ANMT, mémoriaux, Maitron, CCFr, Calames, Pamyat Naroda, Memorial
require_once __DIR__ . '/sources_ouvertes_4.php'; // 🗂 Archives en ligne (4e lot) : MémorialGenWeb, cimetières, Cassini (population), Géopatronyme, Huguenots, rôles d'équipage, Matricula, Europe du Nord, presse étrangère
require_once __DIR__ . '/sources_ouvertes_2.php'; // 🗂 Archives en ligne (suite) : AN, ANOM, SHD, déportation et fusillés, JO, annuaires, patrimoine, étranger
require_once __DIR__ . '/sources_ouvertes_6.php'; // 📚 Archives en ligne (6e lot) : bibliothèques régionales, IdRef, data.bnf, Wikisource, gens de mer, notaires, HisKi, Old Bailey, sites payants (aucune requête vers les sites)
require_once __DIR__ . '/sources_ouvertes_7.php'; // 🌍 Archives en ligne (7e lot) : Archives Portal Europe, Justes, enfants assistés, MonumentsMorts, cercles, cadastres anciens (aucune requête vers les sites)
require_once __DIR__ . '/research_journal.php'; // 🗓 Journal des recherches : tout ce qui a été cherché, « Déjà dans ton suivi », visites faites
require_once __DIR__ . '/semaine.php'; // 🗓 Ma semaine de recherche : rappels, courriers, visites, pistes, « Que manque-t-il ? », à vérifier, entraide, fait cette semaine
require_once __DIR__ . '/ou_chercher.php'; // 🌍 Où chercher ? (sites à consulter pour une personne) et 🧩 Murs de brique (ancêtres où l'on bloque)
require_once __DIR__ . '/archives_dispo.php'; // 🏛 Cet acte est-il en ligne aux archives ? (pastilles, config/archives-en-ligne.json, corrections ✓ / ✗)
require_once __DIR__ . '/preuve.php'; // ⚖️ Dossiers de preuve (pour / contre, conclusion, certitude) et 🛡 solidité des liens parent-enfant (Branches fragiles)
require_once __DIR__ . '/archive_services.php'; // 🏛 Services d'archives (F14) : fiches, séries, ce qui a été consulté chez eux
require_once __DIR__ . '/citation_styles.php'; // ❝ Citation des sources toute prête (F4) : classique, Evidence Explained, Chicago, forum
require_once __DIR__ . '/hypothesis_compare.php'; // ⚖️ Hypothèses à comparer (F2) : réponses, preuves pour / contre, conclusion
require_once __DIR__ . '/controle.php'; // ✅ Contrôle de la base (F3) : une seule liste d'alertes, exceptions, seuils, widget, bandeau de la fiche
require_once __DIR__ . '/artist_catalog.php'; // 🎨 catalogue d'un artiste : bibliographie, œuvres, discographie, filmographie
require_once __DIR__ . '/oeuvres.php'; // 🧩 types d'œuvres (sculpture, affiche, concerto, pièce, ferronnerie… 131 types) : clés permises du moteur
require_once __DIR__ . '/profils.php'; // 🧩 profils d'une personne (politique, sportif, militaire… et les siens) : sortes du moteur, « Cette personne était… »
require_once __DIR__ . '/sciences.php'; // 🔬 inventions, découvertes, publications, expéditions (sur le moteur lib/art_engine.php)
require_once __DIR__ . '/catalogue_plus.php'; // 🎨 catalogue raisonné, en plus : 👤 seulement cette personne, 🗺 carte, 📚 bibliographie, 🔨 ventes aux enchères…
require_once __DIR__ . '/blocs.php'; // 📰 🏆 🎓 blocs communs à toute personne : médias, récompenses, formation
require_once __DIR__ . '/faces.php'; // 🏷️ « Qui est qui ? » : empreintes des visages (reconnaissance en local)
require_once __DIR__ . '/question_more.php'; // 🔎 questions en français qui demandent un calcul (parenté, records, moyennes…)
require_once __DIR__ . '/question_famille.php'; // 🔎 questions en français : mariage (âge, remariage, célibataires) et nombre d'enfants
require_once __DIR__ . '/question_tours.php'; // 🔎 les tournures courantes (« De qui Louis est-il le fils ? », « métier de … », « sans lieu de décès »)
require_once __DIR__ . '/question_plus.php'; // 🔎 questions en français : fautes, dates, « moi », négations, OU, parenté élargie, renvois vers les outils
require_once __DIR__ . '/question_i18n.php'; // 🌐 « Poser une question » en anglais, espagnol, allemand, italien, portugais, polonais, néerlandais : récrite en français
require_once __DIR__ . '/collections.php';
require_once __DIR__ . '/heritage.php';
require_once __DIR__ . '/heritage_tools.php';
require_once __DIR__ . '/heritage_links.php'; // question en français, langues, liens @, citations détaillées, entraide // dossier Scans, paroisses, noms cités, voyages impossibles, travail à deux, consultation    // départs, enfants placés, armoiries, poilus, circuits, papiers, cartes anciennes…
require_once __DIR__ . '/heritage_more.php';
require_once __DIR__ . '/biographie.php';     // 📖 biographie écrite par l'app (fiche, livres, Fiches, présentations)
require_once __DIR__ . '/monde_autour.php';   // 🌍 le monde autour : grands événements et histoire locale
require_once __DIR__ . '/mouvements.php';     // 🌍 ta famille dans les grands mouvements de population
require_once __DIR__ . '/sante.php';          // 🩺 santé de la famille (privée : cachée au départ, jamais exportée)
require_once __DIR__ . '/cousinade.php';      // 🎉 organiser une cousinade (descendants vivants, invités, badges, plan de table)
require_once __DIR__ . '/successoral.php';    // ⚖️ généalogiste successoral : dossiers de succession (jamais exportés)
require_once __DIR__ . '/metiers_anciens.php'; // 🛠️ fiche d'un métier ancien (dictionnaire livré)
require_once __DIR__ . '/village.php';
require_once __DIR__ . '/voters.php';         // cartes d'électeur, dates de vote, droit de vote dans le monde
require_once __DIR__ . '/insee_remote.php';   // décès INSEE : fichiers de data.gouv.fr téléchargés et importés
require_once __DIR__ . '/media_limits.php';   // 📎 taille des fichiers ajoutés, points d'une image décodée (Réglages → Fichiers des médias)
require_once __DIR__ . '/htr_setup.php';
require_once __DIR__ . '/studio.php';         // retouche des photos (l'original est gardé)
require_once __DIR__ . '/museum.php';         // musée de famille en 3D (pièce d'archives), visite guidée, partage
require_once __DIR__ . '/my_lists.php';        // Mes listes : listes sur mesure (critères, colonnes, colonnes à remplir)       // reconnaissance d'écriture : installation de Kraken et des modèles         // fiche d'un village (familles, métiers, église, population, Cassini)  // actes à demander, contexte historique, coffre cousin, âges, variantes, lieux, tailles, résistants, éditeur de blocs
require_once __DIR__ . '/media_av.php';
require_once __DIR__ . '/recueils.php';
require_once __DIR__ . '/calendars.php';
require_once __DIR__ . '/addr_map.php';         // 🗺️ plan des adresses (BAN locale, anciens noms de rues)
require_once __DIR__ . '/digest_pages.php';     // Listes › Dépouillements : une page à la fois (même source que Recherche)        // listes Audios et Vidéos (durée, rattachements)
require_once __DIR__ . '/atelier.php';         // Atelier de recherche : projets, dossiers imbriqués, références, notes, citations…
require_once __DIR__ . '/offline_map.php';
require_once __DIR__ . '/merge.php';
require_once __DIR__ . '/shortcuts.php';       // fusion de l'arbre d'un cousin // fond de carte sans Internet // objets, mémoire familiale, lieux précis, liens web   // dates estimées, implexe  // « Registres en ligne » des battues
require_once __DIR__ . '/verrou.php';
require_once __DIR__ . '/complements.php'; // 🧩 🏛 études de notaire, ⚠️ homonyme avant de contacter, 📋 tous les doutes, 📱 visite aux archives     // 🔐 mot de passe d'une généalogie (verrou d'ouverture) et 📜 registre « Qui a vu quoi »
require_once __DIR__ . '/settings.php';   // réglages de l'interface rangés dans la base  // ensure_reference_data() : communes françaises livrées avec l'app

// Aucun avertissement PHP ne doit s'afficher dans une réponse : il s'ajouterait au JSON et l'interface
// afficherait « réponse illisible du serveur ». Les erreurs restent journalisées (visibles dans le Terminal).
ini_set('display_errors', '0');
ini_set('log_errors', '1');
error_reporting(E_ALL & ~E_DEPRECATED); // ce qu'un PHP futur changera n'est pas une erreur : sinon une ligne au journal pour chaque ligne d'un tableau importé

const DEFAULT_DB_PATH = DATA_DIR . '/genealogy.sqlite';

foreach ([DATA_DIR, MEDIA_DIR, DATA_DIR . '/backups'] as $appDir) {
    if (!is_dir($appDir)) {
        @mkdir($appDir, 0775, true);
    }
}
unset($appDir);

function database_selector_path(): string
{
    return DATA_DIR . '/active_database.txt';
}

/** 🧾 Le registre des devis et factures du cabinet (lib/successoral_factures.php) est rangé à côté des bases, mais n'en est pas une : ni à ouvrir, ni à supprimer comme « base de test ». */
function is_register_file(string $path): bool { return strcasecmp(basename(str_replace('\\', '/', $path)), 'factures-cabinet.sqlite') === 0; }

function database_path_from_key(string $key): ?string
{
    $key = trim(str_replace('\\', '/', $key));
    if (!preg_match('#^data/(bases/)?[A-Za-z0-9._ -]+\.(sqlite|db)$#i', $key) || is_register_file($key)) {
        return null;
    }
    // Les clés restent « data/… » (c'est ce que voit l'interface) ; le vrai dossier est DATA_DIR.
    $path = DATA_DIR . '/' . substr($key, 5);
    return is_file($path) ? $path : null;
}

function active_database_key(): string
{
    $selector = database_selector_path();
    if (is_file($selector)) {
        $key = trim((string) file_get_contents($selector));
        if ($key !== '' && database_path_from_key($key)) {
            return $key;
        }
    }
    return 'data/genealogy.sqlite';
}

function active_database_path(): string
{
    return database_path_from_key(active_database_key()) ?: DEFAULT_DB_PATH;
}

function available_database_profiles(): array
{
    $profiles = [];
    foreach ([DATA_DIR, DATA_DIR . '/bases'] as $dir) {
        if (!is_dir($dir)) {
            continue;
        }
        foreach (array_merge(glob($dir . '/*.sqlite') ?: [], glob($dir . '/*.db') ?: []) as $path) {
            if (preg_match('/-(wal|shm|journal)$/', $path) || is_register_file($path)) {
                continue;
            }
            $key = 'data/' . (str_starts_with($path, DATA_DIR . '/bases/') ? 'bases/' : '') . basename($path);
            $profiles[$key] = [
                'key' => $key,
                'name' => basename($path),
                'size' => filesize($path) ?: 0,
                'active' => $key === active_database_key(),
            ];
        }
    }
    ksort($profiles, SORT_NATURAL | SORT_FLAG_CASE);
    return array_values($profiles);
}

define('DB_PATH', active_database_path());

if (PHP_SAPI !== 'cli' && session_status() !== PHP_SESSION_ACTIVE) {
    $sessionDir = getenv('GENEALOGY_SESSION_DIR');
    if (is_string($sessionDir) && $sessionDir !== '') {
        if (!is_dir($sessionDir)) {
            @mkdir($sessionDir, 0775, true);
        }
        if (is_dir($sessionDir)) {
            session_save_path($sessionDir);
        }
    }
    // 🔐 cookie HttpOnly + SameSite=Strict, identifiants de session inconnus refusés (lib/verrou.php)
    lcnda_session_config();
    session_start();
    // Le jeton CSRF est créé tout de suite, puis la session est refermée : PHP verrouille le fichier
    // de session tant qu'elle est ouverte, ce qui bloquerait toutes les autres requêtes pendant
    // une opération longue (import, restauration…). La lecture de $_SESSION['csrf'] reste possible.
    csrf_token();
    session_write_close();
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(24));
    }
    // un jeton par généalogie, et par base quand on en a ouvert une autre (« Base active ») : une fenêtre restée sur l'ancienne ne peut pas écrire dans celle-ci
    $g = defined('GENEALOGY_ID') ? (string) GENEALOGY_ID : '';
    $base = active_database_key();
    if ($base !== 'data/genealogy.sqlite') { $g .= '|' . $base; }
    return $g === '' ? $_SESSION['csrf'] : substr(hash_hmac('sha256', 'genealogy:' . $g, $_SESSION['csrf']), 0, 48);
}

function verify_csrf(array $data): void
{
    $token = (string) ($data['csrf'] ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''));
    if (!hash_equals(csrf_token(), $token)) {
        json_response(['error' => 'Session expirée, ou une autre généalogie a été ouverte entre-temps (autre fenêtre) : recharge la page.'], 419);
    }
}

/**
 * Une fois par base (repère dans app_migrations) : les témoins / parrains restés après la suppression de leur fiche ou de
 * leur événement (event_witnesses n'a pas de clé étrangère) sont retirés. Les suppressions le font maintenant elles-mêmes.
 */
function cleanup_orphan_witnesses_once(PDO $pdo): void
{
    try {
        $mark = 'cleanup_event_witnesses_orphans_1';
        $s = $pdo->prepare('SELECT 1 FROM app_migrations WHERE name=?'); $s->execute([$mark]);
        if ($s->fetchColumn()) { return; }
        $pdo->exec('DELETE FROM event_witnesses WHERE person_id NOT IN (SELECT id FROM persons) OR event_id NOT IN (SELECT id FROM events)');
        $pdo->prepare('INSERT OR REPLACE INTO app_migrations(name) VALUES(?)')->execute([$mark]);
    } catch (Throwable $_) { /* table absente ou base occupée : ce sera fait à la prochaine ouverture */ }
}

/**
 * ⚰️ Une fois par base : les fiches restées « À vérifier » qui ont un décès, une inhumation ou une crémation passent « Décédées »
 * (comme à l'import GEDCOM, lib/gedcom.php ; un statut choisi à la main n'est jamais touché). Ensuite, add_event / save_event
 * s'en chargent (event_auto_deceased dans api.php). Pas de numéro de migration : sans risque à refaire.
 */
function living_status_from_death_ensure(PDO $pdo): void
{
    try {
        $mark = 'living_status_from_death_events_1';
        $s = $pdo->prepare('SELECT 1 FROM app_migrations WHERE name=?'); $s->execute([$mark]);
        if ($s->fetchColumn()) { return; }
        $pdo->exec("UPDATE persons SET living_status='deceased' WHERE COALESCE(living_status,'unknown')='unknown' AND id IN (SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('DEAT','BURI','CREM'))");
        $pdo->prepare('INSERT OR REPLACE INTO app_migrations(name) VALUES(?)')->execute([$mark]);
    } catch (Throwable $_) { /* table absente ou base occupée : ce sera fait à la prochaine ouverture */ }
}

/**
 * 📅 Une fois par base : l'année et la clé de tri des événements déjà saisis, relues depuis leur date tapée (event_date_point,
 * lib/calendars.php, la même lecture que la fenêtre Événements) : « 12 brum. an III » rangé en 12 → 1794, « entre 1778 et 1780 » → clé de tri 1779 (l’année reste 1778)…
 * Seulement quand la valeur relue diffère ; une date illisible garde ses valeurs ; le texte tapé n'est jamais touché.
 */
function event_dates_sort_ensure(PDO $pdo): void
{
    try {
        $mark = 'event_dates_sort_key_1';
        $s = $pdo->prepare('SELECT 1 FROM app_migrations WHERE name=?'); $s->execute([$mark]);
        if ($s->fetchColumn()) { return; } $s->closeCursor();
        if (!function_exists('event_date_point')) { return; }
        $own = !$pdo->inTransaction(); if ($own) { $pdo->beginTransaction(); }
        try {
            $up = $pdo->prepare('UPDATE events SET year=?, sort_date=? WHERE id=?');
            $rows = $pdo->query("SELECT id, date_text, COALESCE(date_calendar,'gregorian') AS cal, year, sort_date FROM events WHERE trim(COALESCE(date_text,''))<>''")->fetchAll(PDO::FETCH_ASSOC);
            foreach ($rows as $r) {
                $pt = event_date_point((string) $r['date_text'], (string) $r['cal']);
                if (!$pt) { continue; }
                if ((int) ($r['year'] ?? 0) !== $pt[3] || (string) ($r['sort_date'] ?? '') !== $pt[1]) { $up->execute([$pt[3], $pt[1], (int) $r['id']]); }
            }
            $pdo->prepare('INSERT OR REPLACE INTO app_migrations(name) VALUES(?)')->execute([$mark]);
            if ($own) { $pdo->commit(); }
        } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    } catch (Throwable $_) { /* base occupée : ce sera fait à la prochaine ouverture */ }
}

/**
 * 📅 Une fois par base : les dates où il manque des chiffres (« 187? », « 18xx », « 19e siècle », « 52 av. J.-C. ») étaient rangées en
 * l'an 187, 18, 19 ou 52. Relues comme à l'enregistrement (event_year_and_converted, api.php) : les années 1870, ou pas d'année.
 * Une vraie date ancienne (« vers 845 », « 12.03.187 ») garde la sienne ; le texte tapé n'est jamais touché.
 */
function event_dates_missing_digits_once(PDO $pdo): void
{
    try {
        $mark = 'event_dates_missing_digits_1';
        $s = $pdo->prepare('SELECT 1 FROM app_migrations WHERE name=?'); $s->execute([$mark]);
        if ($s->fetchColumn()) { return; } $s->closeCursor();
        $rows = $pdo->query("SELECT id, date_text, COALESCE(date_converted,'') AS conv, COALESCE(date_calendar,'gregorian') AS cal, year FROM events WHERE year BETWEEN 1 AND 209 AND trim(COALESCE(date_text,''))<>''")->fetchAll(PDO::FETCH_ASSOC);
        if ($rows && !function_exists('event_year_and_converted')) { return; } // (api.php pas chargé) ce sera fait à la prochaine ouverture ; rien à relire : c'est fait
        $own = !$pdo->inTransaction(); if ($own) { $pdo->beginTransaction(); }
        try {
            $up = $pdo->prepare('UPDATE events SET year=?, sort_date=? WHERE id=?');
            foreach ($rows as $r) {
                if (!preg_match('/(?<!\d)(?:1\d\d|20\d|1\d|20)\s?[x?_*.…•·-]|\d\s*(?:e|è|[èe]me|th)\s+(?:si[èe]cle|century)|\bav(?:ant|\.)?\s*J[.\s-]*C/iu', (string) $r['date_text'])) { continue; }
                [$year, , $sort] = event_year_and_converted((string) $r['date_text'], (string) $r['conv'], (string) $r['cal']);
                if ($year !== (int) $r['year']) { $up->execute([$year, $sort, (int) $r['id']]); }
            }
            $pdo->prepare('INSERT OR REPLACE INTO app_migrations(name) VALUES(?)')->execute([$mark]);
            if ($own) { $pdo->commit(); }
        } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    } catch (Throwable $_) { /* base occupée : ce sera fait à la prochaine ouverture */ }
}

/**
 * La base ouverte par db() : PDO, avec deux gestes sûrs.
 *  - Une transaction prend le verrou d'écriture TOUT DE SUITE (sauf pendant une lecture GET, qui n'écrit pas) : sans lui, lire puis
 *    écrire pendant qu'une autre demande enregistre échoue aussitôt (« database is locked » : en mode WAL, ce qui a été lu n'est plus
 *    à jour), sans même attendre son tour. Donc rien de long (réseau, IA, programme) dans une transaction : db_wait_unlocked().
 *    Et aucune lecture ouverte à ce moment-là : fermer la requête dès que la ligne est lue ($s->closeCursor()), sinon SQLite refuse
 *    tout de suite au lieu d'attendre. tests/test-base-occupee.js relit tout le code.
 *  - Un échec grave (disque plein) fait annuler la transaction par SQLite lui-même : rollBack() ne lève pas alors une seconde
 *    erreur (« no transaction is active ») qui cacherait la vraie et empêcherait la suite du nettoyage.
 *  - Pour un invité ou un export, des vues temporaires du même nom que les tables cachent ce qui est confidentiel (lib/visibilite.php,
 *    lib/visibilite_annexes.php). SQLite refuse un « CREATE INDEX », un « ALTER TABLE » ou une écriture sur une vue : pour ces tables-là
 *    ($masked), l'ordre vise la vraie table (main.), comme s'il n'y avait pas de vue.
 */
final class LcndaDb extends PDO
{
    /** @var array<string, true> tables cachées par une vue temporaire */
    public array $masked = [];

    private function real(string $sql): string
    {
        if (!$this->masked || !preg_match('/\b(?:INDEX|ALTER|INSERT|REPLACE|UPDATE|DELETE)\b/i', $sql)) { return $sql; }
        $t = '"?(?:' . implode('|', array_map(static fn($n) => preg_quote((string) $n, '/'), array_keys($this->masked))) . ')"?';
        $sql = (string) preg_replace('/\b(CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?)("?\w+"?\s+ON\s+' . $t . '\s*\()/i', '$1main.$2', $sql);
        return (string) preg_replace('/\b(ALTER\s+TABLE\s+|INSERT\s+(?:OR\s+\w+\s+)?INTO\s+|REPLACE\s+INTO\s+|DELETE\s+FROM\s+|UPDATE\s+(?:OR\s+\w+\s+)?)(' . $t . ')(?=[\s(;]|$)/i', '$1main.$2', $sql);
    }
    public function exec(string $statement): int|false { return parent::exec($this->real($statement)); }
    public function prepare(string $query, array $options = []): PDOStatement|false { return parent::prepare($this->real($query), $options); }
    public function query(string $query, ?int $fetchMode = null, mixed ...$fetchModeArgs): PDOStatement|false { return parent::query($this->real($query), $fetchMode, ...$fetchModeArgs); }

    public function beginTransaction(): bool
    {
        $ok = parent::beginTransaction();
        if ($ok && empty($GLOBALS['LCNDA_READ_REQUEST'])) {
            try { parent::exec('DELETE FROM main.persons WHERE 0'); }
            catch (Throwable $e) { if (db_error_is_busy($e)) { $this->rollBack(); throw $e; } } // autre erreur (table absente, base en lecture seule) : la vraie écriture la dira
        }
        return $ok;
    }

    public function rollBack(): bool
    {
        try { return parent::rollBack(); }
        catch (PDOException $e) {
            if (stripos($e->getMessage(), 'there is no active transaction') !== false) { return true; } // PHP 8.5 (livré avec l'app) sait déjà que SQLite a tout annulé, et le dit autrement que PHP 8.3 : rien à remettre d'accord
            if (stripos($e->getMessage(), 'no transaction is active') === false) { throw $e; }
            try { parent::exec('BEGIN'); parent::rollBack(); } catch (Throwable $_) {} // PDO se croit encore dans la transaction : les remettre d'accord
            return true;
        }
    }
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    if (!is_file(DB_PATH)) {
        throw new RuntimeException('La base locale n\'a pas encore été importée.');
    }
    // ⛔ un fichier devenu vide alors que de bonnes copies existent : jamais rempli par une base neuve (lib/sauvegarde_auto.php)
    clearstatcache(true, DB_PATH);
    if (filesize(DB_PATH) === 0 && function_exists('sa_best_copy') && sa_best_copy() !== null) {
        throw new RuntimeException('Le fichier de ta généalogie est abîmé (il est vide) : database disk image is malformed.');
    }

    $c = new LcndaDb('sqlite:' . DB_PATH, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    // Base tenue par un autre programme (logiciel qui l'a ouverte en exclusif, synchronisation qui la recopie…) : une seule
    // lecture d'essai, qui attend au plus db_open_wait_ms(), puis un message clair. Avant, chaque lecture de l'ouverture
    // (mode du journal, objets inattendus, numéro de structure) attendait 30 s chacune : 96 s avant le message au lancement.
    // En mode WAL, les écritures de l'application elle-même ne bloquent jamais cette lecture.
    // déjà attendue dans cette requête (🔐 lecture du mot de passe, lib/verrou.php glock_db_row) : un dernier essai court
    $c->exec('PRAGMA busy_timeout = ' . (db_busy_seen(DB_PATH) ? 300 : db_open_wait_ms()));
    try {
        $c->query('SELECT count(*) FROM sqlite_master')->fetchColumn();
    } catch (PDOException $e) {
        if (db_error_is_busy($e)) { throw new LcndaDbBusy(DB_BUSY_MESSAGE, 0, $e); }
        throw $e;
    }
    $pdo = $c;
    $pdo->exec('PRAGMA foreign_keys = ON');
    // Ce qui est effacé ou remplacé (une clé, une page confidentielle) l'est vraiment dans le fichier. Certains SQLite le font d'eux-mêmes
    // (celui de Debian), pas celui de l'app : on le demande à chaque ouverture.
    $pdo->exec('PRAGMA secure_delete = ON');
    register_search_fold($pdo); // lc_fold(x) : recherche sans accents ni tirets (lib/text.php)
    // Une écriture qui trouve la base occupée attend jusqu'à 30 s (au lieu d'échouer) : utile quand plusieurs
    // processus PHP travaillent en même temps (relais) pendant une opération longue.
    $pdo->exec('PRAGMA busy_timeout = 30000');
    // Mode WAL : une écriture ne bloque pas les lectures. Une base restaurée depuis une sauvegarde ou un
    // export (VACUUM INTO) arrive sans ce mode : on le remet. Sans gravité si c'est impossible à cet instant.
    try {
        if (strtolower((string) $pdo->query('PRAGMA journal_mode')->fetchColumn()) !== 'wal') {
            $pdo->query('PRAGMA journal_mode = WAL')->closeCursor();
        }
    } catch (Throwable $_) {
    }
    drop_unexpected_schema_objects($pdo);
    migrate_database($pdo, DB_PATH);
    cleanup_orphan_witnesses_once($pdo);
    living_status_from_death_ensure($pdo);
    event_dates_sort_ensure($pdo);
    event_dates_missing_digits_once($pdo);
    // Communes françaises (contours, voisinages, GeoNames) : chargées une fois si la base ne les a pas.
    ensure_reference_data($pdo, DB_PATH);
    return $pdo;
}

/**
 * Attente maximale de la lecture d'essai de db(). Au lancement de l'app de bureau (schema_status, electron/php-server.js
 * prepareDatabase) : 5 s, pour dire vite que la base est tenue ailleurs. Ailleurs : 30 s, comme les écritures (une page
 * ouverte n'échoue pas pour une attente courte).
 */
function db_open_wait_ms(): int
{
    if (PHP_SAPI === 'cli' || ($_GET['action'] ?? null) !== 'schema_status') { return 30000; }
    // Au lancement, les 5 s comptent depuis le début de la requête : une lecture faite avant db() qui a déjà attendu la base
    // (mot de passe, sauvegarde automatique, dossier partagé…) n'ajoute pas une deuxième attente complète (vu sur Mac : 10 s).
    $waited = (int) ((microtime(true) - (float) ($_SERVER['REQUEST_TIME_FLOAT'] ?? microtime(true))) * 1000);
    return max(300, 5000 - $waited);
}

/** La base $path a-t-elle déjà été trouvée tenue par un autre programme pendant cette requête ? ($mark : le noter) */
function db_busy_seen(string $path, bool $mark = false): bool
{
    static $seen = [];
    $k = (string) (realpath($path) ?: $path);
    if ($mark) { $seen[$k] = true; }
    return isset($seen[$k]);
}

/** SQLITE_BUSY (5) ou SQLITE_LOCKED (6) : la base est tenue par une autre connexion. */
function db_error_is_busy(Throwable $e): bool
{
    $code = $e instanceof PDOException ? (int) ($e->errorInfo[1] ?? 0) : 0;
    return $code === 5 || $code === 6 || (bool) preg_match('/database (table )?is locked|SQLITE_BUSY/i', $e->getMessage());
}

/**
 * Attendre un site pendant une écriture : le verrou d'écriture de la base, pris par handle_write (api.php), est rendu pendant l'attente
 * puis repris — sinon une fiche enregistrée en même temps attend elle aussi, puis échoue (« La base est occupée »).
 * À appeler avant toute écriture de la demande : ce qui précède est validé tout de suite (au plus une table créée à la demande).
 * Aucune lecture ne doit rester ouverte (closeCursor), sinon l'écriture qui suit est refusée si quelqu'un a écrit pendant l'attente.
 */
function db_wait_unlocked(PDO $pdo, callable $wait): mixed
{
    if (!$pdo->inTransaction()) { return $wait(); }
    $pdo->commit();
    try { return $wait(); }
    finally { $pdo->beginTransaction(); $pdo->exec('DELETE FROM persons WHERE 0'); } // le verrou, comme begin_write_transaction() (api.php)
}

/**
 * La table $table existe-t-elle déjà dans la base principale ? Pour les lectures (GET) : une table encore jamais créée se lit
 * comme vide, sans la créer (un GET n'écrit jamais ; la création reste dans les écritures). Seul « oui » est gardé en mémoire
 * (une écriture de la même requête peut la créer ensuite).
 */
function db_table_exists(PDO $pdo, string $table): bool
{
    static $seen = [];
    $k = spl_object_id($pdo) . '|' . $table;
    if (isset($seen[$k])) { return true; }
    $s = $pdo->prepare("SELECT 1 FROM main.sqlite_master WHERE type='table' AND name=?");
    $s->execute([$table]);
    $ok = (bool) $s->fetchColumn();
    $s->closeCursor();
    if ($ok) { $seen[$k] = true; }
    return $ok;
}

/**
 * 🔒 Une lecture (GET) sur un module dont les tables n'existent pas encore : on ne les crée PAS dans la base. On fait
 * tourner leur fonction « ensure » sur une copie vide de la structure, en mémoire, puis on recopie les tables (et index)
 * nouvelles en tables TEMPORAIRES de cette connexion. Les requêtes du module trouvent alors des tables vides, de la bonne
 * forme, et répondent « rien » ; le fichier de la base n'est pas touché. Les tables naissent pour de bon au premier
 * enregistrement (POST), qui appelle l'ensure normal (db_table_exists ne regarde que la base, pas ces tables temporaires).
 * Une colonne ajoutée par ALTER à une table qui existe déjà n'est pas imitée : le module doit s'en passer en lecture.
 */
function db_read_shadow(PDO $pdo, callable $ensure): void
{
    try {
        $mem = new PDO('sqlite::memory:');
        $mem->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $mem->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $mainSql = $pdo->query("SELECT type, name, sql FROM main.sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND type IN ('table','index') ORDER BY type DESC")->fetchAll(PDO::FETCH_ASSOC);
        $known = [];
        foreach ($mainSql as $r) {
            $known[$r['type'] . ' ' . $r['name']] = true;
            try { $mem->exec((string) $r['sql']); } catch (Throwable $_) {} // (une table virtuelle d'un module absent : laissée de côté)
        }
        $have = [];
        foreach ($pdo->query("SELECT type || ' ' || name FROM temp.sqlite_master")->fetchAll(PDO::FETCH_COLUMN) as $n) { $have[(string) $n] = true; }
        $was = $GLOBALS['LCNDA_SHADOWING'] ?? false; $GLOBALS['LCNDA_SHADOWING'] = true;
        try { $ensure($mem); } catch (Throwable $_) {} // ce qui a pu être créé avant une erreur reste utile
        finally { $GLOBALS['LCNDA_SHADOWING'] = $was; }
        $new = $mem->query("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND type IN ('table','index') ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END, rowid")->fetchAll(PDO::FETCH_ASSOC);
        $shadowTables = []; $virtual = [];
        foreach ($new as $r) { if ($r['type'] === 'table' && preg_match('/^\s*CREATE\s+VIRTUAL\s+TABLE/i', (string) $r['sql'])) { $virtual[] = $r['name'] . '_'; } }
        foreach ($new as $r) {
            $k = $r['type'] . ' ' . $r['name'];
            if (isset($known[$k]) || isset($have[$k])) { continue; }
            foreach ($virtual as $vp) { if (str_starts_with($r['name'], $vp) && in_array(substr($r['name'], strlen($vp)), ['data', 'idx', 'content', 'docsize', 'config'], true)) { continue 2; } } // (les tables internes d'un index FTS5 : il les refait ; « atelier_fts_state » n'en est pas une)
            $sql = (string) $r['sql'];
            if ($r['type'] === 'table') {
                if (preg_match('/^\s*CREATE\s+VIRTUAL\s+TABLE\s+/i', $sql)) { $sql = (string) preg_replace('/^\s*CREATE\s+VIRTUAL\s+TABLE\s+(IF\s+NOT\s+EXISTS\s+)?/i', 'CREATE VIRTUAL TABLE IF NOT EXISTS temp.', $sql); }
                else { $sql = (string) preg_replace('/^\s*CREATE\s+TABLE\s+(IF\s+NOT\s+EXISTS\s+)?/i', 'CREATE TEMP TABLE IF NOT EXISTS ', $sql); }
                $shadowTables[$r['name']] = true;
            } else {
                if (!preg_match('/\bON\s+"?(\w+)"?/i', $sql, $m) || !isset($shadowTables[$m[1]])) { continue; } // un index sur une table de la base : jamais
                $sql = (string) preg_replace('/^\s*CREATE\s+(UNIQUE\s+)?INDEX\s+(IF\s+NOT\s+EXISTS\s+)?"?(\w+)"?/i', 'CREATE $1INDEX IF NOT EXISTS temp.$3', $sql);
            }
            try { $pdo->exec($sql); } catch (Throwable $_) {}
        }
    } catch (Throwable $_) {}
}

/**
 * 🔒 À mettre en tête d'une fonction « ensure » appelée par beaucoup de lectures : pendant une requête GET (api.php pose
 * $GLOBALS['LCNDA_READ_REQUEST']), si ses tables manquent, elles sont imitées en tables temporaires (db_read_shadow) au lieu
 * d'être créées dans la base, et l'ensure s'arrête là (renvoie true). En POST, ou tables déjà là : false, l'ensure continue.
 *     if (db_read_request_shadow($pdo, ['ma_table'], __FUNCTION__)) { return; }
 */
function db_read_request_shadow(PDO $pdo, array $tables, callable $ensure): bool
{
    if (empty($GLOBALS['LCNDA_READ_REQUEST']) || !empty($GLOBALS['LCNDA_SHADOWING'])) { return false; }
    static $shadowed = [];
    $k = spl_object_id($pdo) . ':' . (is_string($ensure) ? $ensure : spl_object_id((object) $ensure));
    if (isset($shadowed[$k])) { return true; } // déjà imitées pour cette connexion : rien à refaire
    if (db_tables_exist($pdo, $tables)) { return false; }
    db_read_shadow($pdo, $ensure);
    $shadowed[$k] = true;
    return true;
}

/** 🔒 une lecture (GET) ne crée jamais de table : toutes ces tables sont-elles là ? (sinon la lecture répond vide ; la création se fait au premier enregistrement, en POST) */
function db_tables_exist(PDO $pdo, array $tables): bool
{
    foreach ($tables as $t) { if (!db_table_exists($pdo, (string) $t)) { return false; } }
    return true;
}

/**
 * Crée le fichier SQLite et applique le schéma de base si la base n'existe pas encore.
 * Utilisée par l'écran d'installation (créer une première personne / importer un fichier)
 * pour permettre un premier usage sans passer par scripts/import.php.
 */
/**
 * Sécurité : l'application ne crée aucun TRIGGER ni aucune VIEW. Une base ouverte (sauvegarde, fichier reçu…)
 * qui en contient en a reçu d'ailleurs : ils sont supprimés avant toute écriture, pour qu'aucun code caché
 * ne s'exécute pendant les modifications. Si un jour l'app en prévoit, les ajouter à $allowed. Seule exception : les
 * déclencheurs de lib/calc_cache.php (migration 100), reconnus à leur texte exact.
 */
function drop_unexpected_schema_objects(PDO $pdo): void
{
    $allowed = [];
    try {
        $rows = $pdo->query("SELECT type,name,sql FROM sqlite_master WHERE type IN ('trigger','view')")->fetchAll(PDO::FETCH_NUM);
        foreach ($rows as [$type, $name, $sql]) {
            if (in_array($name, $allowed, true)) { continue; }
            // 🐘 les déclencheurs de lib/calc_cache.php, seulement s'ils sont mot pour mot les nôtres (ils ne font que
            // retirer un jeton dans data_gen) ; un déclencheur du même nom mais d'un autre texte est supprimé comme les autres
            if ($type === 'trigger' && function_exists('calc_gen_trigger_allowed') && calc_gen_trigger_allowed((string) $name, $sql === null ? null : (string) $sql)) { continue; }
            // 🔎 les déclencheurs de l'index de Tout chercher (lib/tout_chercher_index.php), seulement s'ils sont mot pour mot les nôtres
            if ($type === 'trigger' && str_starts_with((string) $name, 'tc_fts_')) { require_once __DIR__ . '/tout_chercher_index.php'; if (tc_fts_trigger_allowed($pdo, (string) $name, $sql === null ? null : (string) $sql)) { continue; } }
            $pdo->exec('DROP ' . ($type === 'view' ? 'VIEW' : 'TRIGGER') . ' IF EXISTS "' . str_replace('"', '""', (string) $name) . '"');
            error_log('LCNDA : ' . $type . ' inattendu supprimé de la base : ' . $name);
        }
    } catch (Throwable $_) {
        // base en lecture seule ou occupée : on réessaiera à la prochaine ouverture
    }
}

function init_empty_database(): void
{
    if (is_file(DB_PATH) && filesize(DB_PATH) > 0) {
        return;
    }
    $dir = dirname(DB_PATH);
    if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
        throw new RuntimeException("Impossible de créer le dossier de la base : {$dir}");
    }
    $schemaPath = APP_ROOT . '/data/schema.sql';
    $schemaSql = is_file($schemaPath) ? (string) file_get_contents($schemaPath) : default_schema_sql();
    // Écrite à côté puis renommée : coupée en route (courant, disque plein), elle ne laisse pas une base à moitié faite que
    // plus aucun bouton de l'écran d'installation n'ouvrirait. Deux fenêtres en même temps : une seule la crée.
    $lock = @fopen(DB_PATH . '.migration-lock', 'c');
    if ($lock) { flock($lock, LOCK_EX); clearstatcache(true, DB_PATH); }
    $new = $dir . '/.nouvelle-' . bin2hex(random_bytes(6)) . '.sqlite';
    $pdo = null;
    try {
        if (is_file(DB_PATH) && filesize(DB_PATH) > 0) { return; }
        $pdo = new PDO('sqlite:' . $new, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $pdo->exec('PRAGMA foreign_keys = OFF');
        $pdo->exec($schemaSql);
        // 📐 une base neuve s'ouvre sur un tableau de bord court et demande « court ou complet ? » (assets/js/app.js, dashboardStart) ;
        // une base d'avant n'a pas ce réglage : elle garde tous ses blocs. (même table que schema_v4, lib/migrations.php)
        $pdo->exec('CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
        $pdo->exec("INSERT OR IGNORE INTO app_settings(key, value) VALUES('genealogie-dashboard-blocks', '{\"depart\":\"court\",\"demander\":1}')");
        $pdo = null;
        if (!@rename($new, DB_PATH)) { throw new RuntimeException('Écriture impossible dans le dossier des données.'); }
    } finally {
        $pdo = null;
        foreach ([$new, $new . '-wal', $new . '-shm', $new . '-journal'] as $file) { if (is_file($file)) { @unlink($file); } }
        if ($lock) { fclose($lock); }
    }
}

/**
 * Copie de secours du schéma SQL, utilisée si data/schema.sql est absent du disque
 * (par ex. après un nettoyage manuel du dossier data/) afin que l'initialisation de la
 * base depuis l'écran d'installation ne dépende plus de la présence de ce fichier.
 */
function default_schema_sql(): string
{
    return <<<'SQL'
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT
);

CREATE TABLE IF NOT EXISTS surname_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    description TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS persons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    unique_id TEXT,
    gedcom_id TEXT,
    first_name TEXT DEFAULT '',
    middle_name TEXT DEFAULT '',
    last_name TEXT DEFAULT '',
    prefix TEXT DEFAULT '',
    suffix TEXT DEFAULT '',
    gender TEXT NOT NULL DEFAULT 'unknown' CHECK(gender IN ('male','female','nonbinary','unknown')),
    living_status TEXT NOT NULL DEFAULT 'unknown' CHECK(living_status IN ('living','deceased','unknown')),
    is_private INTEGER NOT NULL DEFAULT 0,
    is_bookmarked INTEGER NOT NULL DEFAULT 0,
    is_start INTEGER NOT NULL DEFAULT 0,
    portrait_media_id INTEGER,
    spouse_status TEXT NOT NULL DEFAULT 'unknown',
    children_status TEXT NOT NULL DEFAULT 'unknown',
    is_locked INTEGER NOT NULL DEFAULT 0,
    surname_group_id INTEGER,
    reference_number TEXT DEFAULT '',
    familysearch_id TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (surname_group_id) REFERENCES surname_groups(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_persons_names ON persons(last_name, first_name);
CREATE INDEX IF NOT EXISTS idx_persons_group ON persons(surname_group_id);

CREATE TABLE IF NOT EXISTS name_variants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL,
    source_id INTEGER,
    type TEXT NOT NULL DEFAULT 'variant',
    first_name TEXT DEFAULT '',
    middle_name TEXT DEFAULT '',
    last_name TEXT DEFAULT '',
    prefix TEXT DEFAULT '',
    suffix TEXT DEFAULT '',
    from_year INTEGER,
    to_year INTEGER,
    date_text TEXT DEFAULT '',
    source_note TEXT DEFAULT '',
    source_media_id INTEGER,
    position INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE,
    FOREIGN KEY (source_media_id) REFERENCES media(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS families (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    partner1_id INTEGER,
    partner2_id INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (partner1_id) REFERENCES persons(id) ON DELETE SET NULL,
    FOREIGN KEY (partner2_id) REFERENCES persons(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS family_children (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    family_id INTEGER NOT NULL,
    child_id INTEGER NOT NULL,
    relation_to_partner1 TEXT NOT NULL DEFAULT 'biological',
    relation_to_partner2 TEXT NOT NULL DEFAULT 'biological',
    position REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (child_id) REFERENCES persons(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_children_family ON family_children(family_id);
CREATE INDEX IF NOT EXISTS idx_children_person ON family_children(child_id);

CREATE TABLE IF NOT EXISTS event_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    scope TEXT NOT NULL CHECK(scope IN ('person','family')),
    slug TEXT NOT NULL,
    label TEXT NOT NULL,
    gedcom_tag TEXT DEFAULT '',
    icon TEXT NOT NULL DEFAULT 'diamond',
    color TEXT NOT NULL DEFAULT '#0066cc',
    is_custom INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    UNIQUE(scope, slug)
);

CREATE TABLE IF NOT EXISTS places (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    name TEXT DEFAULT '',
    county TEXT DEFAULT '',
    state TEXT DEFAULT '',
    country TEXT DEFAULT '',
    alternate_names TEXT DEFAULT '',
    latitude REAL,
    longitude REAL,
    description TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    scope TEXT NOT NULL CHECK(scope IN ('person','family')),
    person_id INTEGER,
    family_id INTEGER,
    event_type_id INTEGER NOT NULL,
    date_text TEXT DEFAULT '',
    year INTEGER,
    sort_date TEXT,
    place_id INTEGER,
    address TEXT DEFAULT '',
    title TEXT DEFAULT '',
    description TEXT DEFAULT '',
    cause TEXT DEFAULT '',
    agency TEXT DEFAULT '',
    fact_confidence TEXT NOT NULL DEFAULT 'unknown',
    confidence_origin TEXT DEFAULT '',
    confidence_media_id INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (event_type_id) REFERENCES event_types(id),
    FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_events_person ON events(person_id, year);
CREATE INDEX IF NOT EXISTS idx_events_family ON events(family_id, year);
CREATE INDEX IF NOT EXISTS idx_events_place ON events(place_id);
CREATE INDEX IF NOT EXISTS idx_events_type_place ON events(event_type_id, place_id);

CREATE TABLE IF NOT EXISTS media (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    source_type TEXT NOT NULL DEFAULT 'internet',
    title TEXT DEFAULT '',
    description TEXT DEFAULT '',
    media_type TEXT NOT NULL DEFAULT 'image',
    filename TEXT DEFAULT '',
    thumbnail TEXT DEFAULT '',
    transcription TEXT DEFAULT '',
    date_text TEXT DEFAULT '',
    document_reference TEXT DEFAULT '',
    document_title TEXT DEFAULT '',
    document_url TEXT DEFAULT '',
    document_pages TEXT DEFAULT '',
    is_person_photo INTEGER NOT NULL DEFAULT 0,
    correspondence_reply_to_media_id INTEGER NOT NULL DEFAULT 0,
    media_subject_type TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS media_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    media_id INTEGER NOT NULL,
    entity_type TEXT NOT NULL CHECK(entity_type IN ('person','family','event','source','census','military','battue_item')),
    entity_id INTEGER NOT NULL,
    position REAL NOT NULL DEFAULT 0,
    collection_key TEXT NOT NULL DEFAULT '',
    collection_label TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_media_links_entity ON media_links(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS census_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER NOT NULL,
    date_text TEXT DEFAULT '',
    is_special INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'todo',
    address TEXT DEFAULT '',
    place_id INTEGER,
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(place_id) REFERENCES places(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS census_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    census_id INTEGER NOT NULL,
    person_id INTEGER,
    display_name TEXT DEFAULT '',
    age_text TEXT DEFAULT '',
    birth_place TEXT DEFAULT '',
    occupation TEXT DEFAULT '',
    employer TEXT DEFAULT '',
    nationality TEXT DEFAULT '',
    household_position TEXT DEFAULT '',
    personal_status TEXT DEFAULT '',
    extra_info TEXT DEFAULT '',
    is_primary INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(census_id) REFERENCES census_records(id) ON DELETE CASCADE,
    FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_census_records_year ON census_records(year);
CREATE INDEX IF NOT EXISTS idx_census_members_person ON census_members(person_id,census_id);

CREATE TABLE IF NOT EXISTS labels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    color TEXT NOT NULL DEFAULT '#0066cc',
    description TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS label_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    label_id INTEGER NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(label_id) REFERENCES labels(id) ON DELETE CASCADE,
    UNIQUE(label_id,entity_type,entity_id)
);

CREATE INDEX IF NOT EXISTS idx_label_links_entity ON label_links(entity_type,entity_id);
CREATE INDEX IF NOT EXISTS idx_label_links_label ON label_links(label_id);

CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    title TEXT DEFAULT '',
    body TEXT DEFAULT '',
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER UNIQUE,
    title TEXT DEFAULT '',
    author TEXT DEFAULT '',
    agency TEXT DEFAULT '',
    publication TEXT DEFAULT '',
    url TEXT DEFAULT '',
    text TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS source_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    source_record_id INTEGER NOT NULL,
    page TEXT DEFAULT '',
    quality TEXT DEFAULT '',
    note TEXT DEFAULT '',
    FOREIGN KEY (source_record_id) REFERENCES sources(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS personal_dictionary_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    term TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'autre',
    definition TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_personal_dictionary_term ON personal_dictionary_entries(term COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS saved_views (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    module TEXT NOT NULL,
    name TEXT NOT NULL,
    config_json TEXT NOT NULL DEFAULT '{}',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dismissed_issues (
    issue_key TEXT PRIMARY KEY,
    reason TEXT DEFAULT '',
    dismissed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS change_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id INTEGER,
    action TEXT NOT NULL,
    summary TEXT NOT NULL,
    before_json TEXT,
    after_json TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS investigations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    question TEXT DEFAULT '',
    known_facts TEXT DEFAULT '',
    documents TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS investigation_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    investigation_id INTEGER NOT NULL,
    kind TEXT NOT NULL DEFAULT 'lead',
    title TEXT NOT NULL,
    url TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'explored',
    reminder_due_at TEXT NOT NULL DEFAULT '',
    reminder_mode TEXT NOT NULL DEFAULT 'none',
    reminder_done INTEGER NOT NULL DEFAULT 0,
    reminder_done_at TEXT NOT NULL DEFAULT '',
    linked_event_id INTEGER NOT NULL DEFAULT 0,
    linked_event_label TEXT NOT NULL DEFAULT '',
    archive_digest_id INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS standalone_reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    reminder_mode TEXT NOT NULL DEFAULT 'on' CHECK(reminder_mode IN ('on','before','after')),
    reminder_due_at TEXT NOT NULL DEFAULT '',
    reminder_done INTEGER NOT NULL DEFAULT 0,
    reminder_done_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS living_contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER,
    first_name TEXT NOT NULL DEFAULT '',
    last_name TEXT NOT NULL DEFAULT '',
    relationship TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    phone_mobile TEXT NOT NULL DEFAULT '',
    phone_landline TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    postal_code TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT 'France',
    attendance_status TEXT NOT NULL DEFAULT 'unknown',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS investigation_media (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    investigation_id INTEGER NOT NULL,
    media_id INTEGER NOT NULL,
    verdict TEXT NOT NULL DEFAULT 'interesting',
    reason TEXT DEFAULT '',
    folder_id INTEGER,
    FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE,
    FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE,
    UNIQUE(investigation_id, media_id)
);

CREATE TABLE IF NOT EXISTS investigation_media_items (
    investigation_media_id INTEGER NOT NULL,
    investigation_item_id INTEGER NOT NULL,
    PRIMARY KEY (investigation_media_id, investigation_item_id),
    FOREIGN KEY (investigation_media_id) REFERENCES investigation_media(id) ON DELETE CASCADE,
    FOREIGN KEY (investigation_item_id) REFERENCES investigation_items(id) ON DELETE CASCADE
);

CREATE VIRTUAL TABLE IF NOT EXISTS person_search USING fts5(
    person_id UNINDEXED,
    first_name,
    last_name,
    variants,
    surname_group,
    tokenize='unicode61 remove_diacritics 2'
);
SQL;
}

function ensure_schema(PDO $pdo): void
{
    $personColumns = $pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_COLUMN, 1);
    if (!in_array('portrait_media_id', $personColumns, true)) {
        $pdo->exec('ALTER TABLE persons ADD COLUMN portrait_media_id INTEGER');
    }
    if (!in_array('spouse_status', $personColumns, true)) {
        $pdo->exec("ALTER TABLE persons ADD COLUMN spouse_status TEXT NOT NULL DEFAULT 'unknown'");
    }
    if (!in_array('children_status', $personColumns, true)) {
        $pdo->exec("ALTER TABLE persons ADD COLUMN children_status TEXT NOT NULL DEFAULT 'unknown'");
    }
    foreach ([
        'occupation' => "TEXT DEFAULT ''",
        'height_text' => "TEXT DEFAULT ''",
        'physical_description' => "TEXT DEFAULT ''",
        'eye_color' => "TEXT DEFAULT ''",
        'skin_color' => "TEXT DEFAULT ''",
        'nationality' => "TEXT DEFAULT ''",
        'ethnicity' => "TEXT DEFAULT ''",
        'verify_status' => "TEXT NOT NULL DEFAULT 'normal'",
        'is_locked' => "INTEGER NOT NULL DEFAULT 0",
    ] as $column => $definition) {
        if (!in_array($column, $personColumns, true)) {
            $pdo->exec("ALTER TABLE persons ADD COLUMN {$column} {$definition}");
        }
    }
    $mediaColumns = $pdo->query('PRAGMA table_info(media)')->fetchAll(PDO::FETCH_COLUMN, 1);
    if (!in_array('transcription', $mediaColumns, true)) {
        $pdo->exec("ALTER TABLE media ADD COLUMN transcription TEXT DEFAULT ''");
    }
    foreach ([
        'document_reference' => "TEXT DEFAULT ''",
        'document_title' => "TEXT DEFAULT ''",
        'document_url' => "TEXT DEFAULT ''",
        'document_pages' => "TEXT DEFAULT ''",
        'is_person_photo' => "INTEGER NOT NULL DEFAULT 0",
    ] as $column => $definition) {
        if (!in_array($column, $mediaColumns, true)) {
            $pdo->exec("ALTER TABLE media ADD COLUMN {$column} {$definition}");
        }
    }
    $sourceColumns = $pdo->query('PRAGMA table_info(sources)')->fetchAll(PDO::FETCH_COLUMN, 1);
    if (!in_array('source_type', $sourceColumns, true)) {
        $pdo->exec("ALTER TABLE sources ADD COLUMN source_type TEXT NOT NULL DEFAULT 'internet'");
    }
    $placeColumns = $pdo->query('PRAGMA table_info(places)')->fetchAll(PDO::FETCH_COLUMN, 1);
    foreach ([
        'geoname_id' => 'INTEGER',
        'subdivision' => "TEXT DEFAULT ''",
        'admin1_code' => "TEXT DEFAULT ''",
        'admin2_code' => "TEXT DEFAULT ''",
        'admin3_code' => "TEXT DEFAULT ''",
        'admin4_code' => "TEXT DEFAULT ''",
        'feature_code' => "TEXT DEFAULT ''",
        'population' => 'INTEGER DEFAULT 0',
    ] as $column => $definition) {
        if (!in_array($column, $placeColumns, true)) {
            $pdo->exec("ALTER TABLE places ADD COLUMN {$column} {$definition}");
        }
    }
    $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_places_geoname_id ON places(geoname_id) WHERE geoname_id IS NOT NULL');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_places_fr_lookup ON places(country,name,subdivision)');
    $variantColumns = $pdo->query('PRAGMA table_info(name_variants)')->fetchAll(PDO::FETCH_COLUMN, 1);
    if (!in_array('date_text', $variantColumns, true)) {
        $pdo->exec("ALTER TABLE name_variants ADD COLUMN date_text TEXT DEFAULT ''");
    }
    if (!in_array('source_media_id', $variantColumns, true)) {
        $pdo->exec('ALTER TABLE name_variants ADD COLUMN source_media_id INTEGER');
    }
    $mediaLinksSql = (string) $pdo->query("SELECT sql FROM sqlite_master WHERE type='table' AND name='media_links'")->fetchColumn();
    if ($mediaLinksSql !== '' && str_contains($mediaLinksSql, "CHECK(entity_type IN ('person','family','event','source'))")) {
        $pdo->exec('PRAGMA foreign_keys = OFF');
        $pdo->exec('ALTER TABLE media_links RENAME TO media_links_old');
        $pdo->exec("CREATE TABLE media_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source_id INTEGER UNIQUE,
            media_id INTEGER NOT NULL,
            entity_type TEXT NOT NULL CHECK(entity_type IN ('person','family','event','source','census','military','battue_item')),
            entity_id INTEGER NOT NULL,
            position REAL NOT NULL DEFAULT 0,
            collection_key TEXT NOT NULL DEFAULT '',
            collection_label TEXT NOT NULL DEFAULT '',
            FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE
        )");
        $pdo->exec('INSERT INTO media_links(id,source_id,media_id,entity_type,entity_id,position) SELECT id,source_id,media_id,entity_type,entity_id,position FROM media_links_old');
        $pdo->exec('DROP TABLE media_links_old');
        $pdo->exec('PRAGMA foreign_keys = ON');
    }
    $mediaLinksSql = (string) $pdo->query("SELECT sql FROM sqlite_master WHERE type='table' AND name='media_links'")->fetchColumn();
    if ($mediaLinksSql !== '' && !str_contains($mediaLinksSql, "'battue_item'")) {
        $cols = array_column($pdo->query('PRAGMA table_info(media_links)')->fetchAll(PDO::FETCH_ASSOC), 'name');
        $pdo->exec('PRAGMA foreign_keys = OFF');
        $pdo->exec('ALTER TABLE media_links RENAME TO media_links_old');
        $pdo->exec("CREATE TABLE media_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source_id INTEGER UNIQUE,
            media_id INTEGER NOT NULL,
            entity_type TEXT NOT NULL CHECK(entity_type IN ('person','family','event','source','census','military','battue_item')),
            entity_id INTEGER NOT NULL,
            position REAL NOT NULL DEFAULT 0,
            collection_key TEXT NOT NULL DEFAULT '',
            collection_label TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            media_tag_id INTEGER,
            FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE
        )");
        $copy = array_values(array_filter(['id','source_id','media_id','entity_type','entity_id','position','created_at','media_tag_id'], static fn($col) => in_array($col, $cols, true)));
        $colList = implode(',', $copy);
        $pdo->exec("INSERT INTO media_links($colList) SELECT $colList FROM media_links_old");
        $pdo->exec('DROP TABLE media_links_old');
        $pdo->exec('PRAGMA foreign_keys = ON');
    }
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_events_type_place ON events(event_type_id, place_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_media_links_entity ON media_links(entity_type, entity_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigations (
        id INTEGER PRIMARY KEY AUTOINCREMENT, person_id INTEGER NOT NULL, title TEXT NOT NULL,
        question TEXT DEFAULT '', known_facts TEXT DEFAULT '', documents TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE CASCADE)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT, investigation_id INTEGER NOT NULL,
        kind TEXT NOT NULL DEFAULT 'lead', title TEXT NOT NULL, url TEXT DEFAULT '', notes TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'explored', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(investigation_id) REFERENCES investigations(id) ON DELETE CASCADE)");
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN reminder_due_at TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN reminder_mode TEXT NOT NULL DEFAULT 'none'"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN reminder_done INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN reminder_done_at TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN linked_event_id INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN linked_event_label TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN archive_digest_id INTEGER"); } catch (Throwable $_) {}
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_media (
        id INTEGER PRIMARY KEY AUTOINCREMENT, investigation_id INTEGER NOT NULL, media_id INTEGER NOT NULL,
        verdict TEXT NOT NULL DEFAULT 'interesting', reason TEXT DEFAULT '',
        FOREIGN KEY(investigation_id) REFERENCES investigations(id) ON DELETE CASCADE,
        FOREIGN KEY(media_id) REFERENCES media(id) ON DELETE CASCADE,
        UNIQUE(investigation_id,media_id))");
    try { $pdo->exec("ALTER TABLE investigation_media ADD COLUMN folder_id INTEGER"); } catch (Throwable $_) {}
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_media_items (
        investigation_media_id INTEGER NOT NULL, investigation_item_id INTEGER NOT NULL,
        PRIMARY KEY(investigation_media_id,investigation_item_id),
        FOREIGN KEY(investigation_media_id) REFERENCES investigation_media(id) ON DELETE CASCADE,
        FOREIGN KEY(investigation_item_id) REFERENCES investigation_items(id) ON DELETE CASCADE)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS commune_contours (
        insee_code TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        geometry_json TEXT NOT NULL,
        min_lon REAL,
        min_lat REAL,
        max_lon REAL,
        max_lat REAL,
        centroid_lon REAL,
        centroid_lat REAL,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS commune_neighbors (
        insee_code TEXT NOT NULL,
        neighbor_insee_code TEXT NOT NULL,
        PRIMARY KEY(insee_code, neighbor_insee_code),
        FOREIGN KEY(insee_code) REFERENCES commune_contours(insee_code) ON DELETE CASCADE,
        FOREIGN KEY(neighbor_insee_code) REFERENCES commune_contours(insee_code) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS battues (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        target_type TEXT NOT NULL DEFAULT 'naissance',
        target_text TEXT DEFAULT '',
        start_insee_code TEXT NOT NULL,
        max_level INTEGER NOT NULL DEFAULT 2,
        status TEXT NOT NULL DEFAULT 'open',
        notes TEXT DEFAULT '',
        page_number TEXT DEFAULT '',
        household_key TEXT DEFAULT '',
        address TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(start_insee_code) REFERENCES commune_contours(insee_code) ON DELETE RESTRICT
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS battue_commune_aliases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        battue_id INTEGER NOT NULL,
        insee_code TEXT NOT NULL,
        name TEXT NOT NULL,
        note TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(battue_id) REFERENCES battues(id) ON DELETE CASCADE,
        FOREIGN KEY(insee_code) REFERENCES commune_contours(insee_code) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS battue_search_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        battue_id INTEGER NOT NULL,
        insee_code TEXT NOT NULL,
        alias_id INTEGER,
        record_type TEXT NOT NULL DEFAULT 'naissance',
        period TEXT DEFAULT '',
        register TEXT DEFAULT '',
        archive_digest_id INTEGER,
        title TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'todo',
        note TEXT DEFAULT '',
        url TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(battue_id) REFERENCES battues(id) ON DELETE CASCADE,
        FOREIGN KEY(insee_code) REFERENCES commune_contours(insee_code) ON DELETE CASCADE,
        FOREIGN KEY(alias_id) REFERENCES battue_commune_aliases(id) ON DELETE SET NULL,
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE SET NULL
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS battue_commune_statuses (
        battue_id INTEGER NOT NULL,
        insee_code TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'not_started',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(battue_id, insee_code),
        FOREIGN KEY(battue_id) REFERENCES battues(id) ON DELETE CASCADE,
        FOREIGN KEY(insee_code) REFERENCES commune_contours(insee_code) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS battue_persons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        battue_id INTEGER NOT NULL,
        person_id INTEGER NOT NULL,
        role TEXT NOT NULL DEFAULT 'primary' CHECK(role IN ('primary','secondary')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(battue_id, person_id),
        FOREIGN KEY(battue_id) REFERENCES battues(id) ON DELETE CASCADE,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE CASCADE
    )");
    try { $pdo->exec("ALTER TABLE battue_search_items ADD COLUMN register TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE battue_search_items ADD COLUMN archive_digest_id INTEGER"); } catch (Throwable $_) {}
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_commune_contours_name ON commune_contours(name)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_commune_neighbors_neighbor ON commune_neighbors(neighbor_insee_code)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_battues_start ON battues(start_insee_code)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_battue_aliases_commune ON battue_commune_aliases(battue_id,insee_code)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_battue_items_commune ON battue_search_items(battue_id,insee_code)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_battue_items_archive_digest ON battue_search_items(archive_digest_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_battue_commune_statuses_status ON battue_commune_statuses(battue_id,status)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_battue_persons_person ON battue_persons(person_id,battue_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_investigations_person ON investigations(person_id,status)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_digest_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        place_id INTEGER,
        city_name TEXT DEFAULT '',
        city_alias TEXT DEFAULT '',
        department TEXT DEFAULT '',
        region TEXT DEFAULT '',
        archive_service TEXT DEFAULT '',
        archive_reference TEXT DEFAULT '',
        archive_url TEXT DEFAULT '',
        year_text TEXT DEFAULT '',
        record_type TEXT NOT NULL DEFAULT 'autre',
        template_key TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'todo',
        searched TEXT DEFAULT '',
        found TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        address TEXT DEFAULT '',
        household_number TEXT DEFAULT '',
        is_exhaustive INTEGER NOT NULL DEFAULT 0,
        exhaustive_note TEXT DEFAULT '',
        act_number TEXT DEFAULT '',
        page_number TEXT DEFAULT '',
        page_total INTEGER,
        pages_checked TEXT DEFAULT '',
        pages_without_info TEXT DEFAULT '',
        pages_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(place_id) REFERENCES places(id) ON DELETE SET NULL
    )");
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN address TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN household_number TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN is_exhaustive INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN exhaustive_note TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN act_number TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN page_number TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN page_total INTEGER"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN pages_checked TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN pages_without_info TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN pages_json TEXT NOT NULL DEFAULT '[]'"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN archive_url TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN template_key TEXT DEFAULT ''"); } catch (Throwable $_) {}
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_place ON archive_digest_entries(place_id)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_city ON archive_digest_entries(city_name)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_status ON archive_digest_entries(status)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_type ON archive_digest_entries(record_type)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_digest_media (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        archive_digest_id INTEGER NOT NULL,
        media_id INTEGER NOT NULL,
        page_number TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(archive_digest_id, media_id),
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE,
        FOREIGN KEY(media_id) REFERENCES media(id) ON DELETE CASCADE
    )");
    try { $pdo->exec("ALTER TABLE archive_digest_media ADD COLUMN page_number TEXT DEFAULT ''"); } catch (Throwable $_) {}
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_media_entry ON archive_digest_media(archive_digest_id)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_digest_gaps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        archive_digest_id INTEGER,
        gap_type TEXT NOT NULL DEFAULT 'missing_period',
        period_text TEXT DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        notes TEXT DEFAULT '',
        url TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_gaps_entry ON archive_digest_gaps(archive_digest_id,status)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_digest_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        archive_digest_id INTEGER,
        request_type TEXT NOT NULL DEFAULT 'order',
        status TEXT NOT NULL DEFAULT 'todo',
        title TEXT NOT NULL DEFAULT '',
        archive_service TEXT DEFAULT '',
        archive_reference TEXT DEFAULT '',
        due_at TEXT DEFAULT '',
        url TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE SET NULL
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_requests_status ON archive_digest_requests(status,due_at)");
    // Préparation des visites : une feuille de mission peut reprendre les cotes
    // déjà suivies dans archive_digest_entries, tout en acceptant des cotes libres.
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_visit_plans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        visit_date TEXT NOT NULL DEFAULT '',
        archive_center TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        website_url TEXT NOT NULL DEFAULT '',
        info_url TEXT NOT NULL DEFAULT '',
        opening_hours TEXT NOT NULL DEFAULT '',
        closure_notice TEXT NOT NULL DEFAULT '',
        room_notes TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    try { $pdo->exec("ALTER TABLE archive_visit_plans ADD COLUMN website_url TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_visit_plans ADD COLUMN info_url TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_visit_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        visit_id INTEGER NOT NULL,
        archive_digest_id INTEGER,
        archive_service TEXT NOT NULL DEFAULT '',
        archive_reference TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        place_label TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        checked INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(visit_id) REFERENCES archive_visit_plans(id) ON DELETE CASCADE,
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE SET NULL
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_visit_items_visit ON archive_visit_items(visit_id,checked,id)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_visit_items_digest ON archive_visit_items(archive_digest_id)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_visit_investigations (
        visit_id INTEGER NOT NULL,
        investigation_id INTEGER NOT NULL,
        PRIMARY KEY(visit_id,investigation_id),
        FOREIGN KEY(visit_id) REFERENCES archive_visit_plans(id) ON DELETE CASCADE,
        FOREIGN KEY(investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_visit_battues (
        visit_id INTEGER NOT NULL,
        battue_id INTEGER NOT NULL,
        PRIMARY KEY(visit_id,battue_id),
        FOREIGN KEY(visit_id) REFERENCES archive_visit_plans(id) ON DELETE CASCADE,
        FOREIGN KEY(battue_id) REFERENCES battues(id) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_visit_investigations_investigation ON archive_visit_investigations(investigation_id)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_visit_battues_battue ON archive_visit_battues(battue_id)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_digest_transcription_lines (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        archive_digest_id INTEGER NOT NULL,
        media_id INTEGER,
        page_number TEXT DEFAULT '',
        line_number INTEGER NOT NULL DEFAULT 0,
        content TEXT NOT NULL DEFAULT '',
        zone_json TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE,
        FOREIGN KEY(media_id) REFERENCES media(id) ON DELETE SET NULL
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_transcription_lines_entry ON archive_digest_transcription_lines(archive_digest_id,page_number,line_number,id)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_digest_transcription_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        archive_digest_id INTEGER NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        lines_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_transcription_versions_entry ON archive_digest_transcription_versions(archive_digest_id,created_at DESC)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_digest_people (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        archive_digest_id INTEGER NOT NULL,
        person_id INTEGER,
        first_name TEXT DEFAULT '',
        last_name TEXT DEFAULT '',
        age_text TEXT DEFAULT '',
        birth_place TEXT DEFAULT '',
        occupation TEXT DEFAULT '',
        employer TEXT DEFAULT '',
        nationality TEXT DEFAULT '',
        household_position TEXT DEFAULT '',
        personal_status TEXT DEFAULT '',
        extra_info TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        page_number TEXT DEFAULT '',
        household_key TEXT DEFAULT '',
        address TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE SET NULL
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_people_entry ON archive_digest_people(archive_digest_id)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_digest_people_person ON archive_digest_people(person_id)");
    try { $pdo->exec("ALTER TABLE archive_digest_people ADD COLUMN page_number TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_people ADD COLUMN household_key TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE archive_digest_people ADD COLUMN address TEXT DEFAULT ''"); } catch (Throwable $_) {}
    $pdo->exec("CREATE TABLE IF NOT EXISTS battue_item_archive_digests (
        battue_item_id INTEGER NOT NULL,
        archive_digest_id INTEGER NOT NULL,
        PRIMARY KEY(battue_item_id, archive_digest_id),
        FOREIGN KEY(battue_item_id) REFERENCES battue_search_items(id) ON DELETE CASCADE,
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_item_archive_digests (
        investigation_item_id INTEGER NOT NULL,
        archive_digest_id INTEGER NOT NULL,
        PRIMARY KEY(investigation_item_id, archive_digest_id),
        FOREIGN KEY(investigation_item_id) REFERENCES investigation_items(id) ON DELETE CASCADE,
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE
    )");
    $pdo->exec("INSERT OR IGNORE INTO battue_item_archive_digests(battue_item_id,archive_digest_id) SELECT id,archive_digest_id FROM battue_search_items WHERE archive_digest_id IS NOT NULL AND archive_digest_id > 0");
    $pdo->exec("INSERT OR IGNORE INTO investigation_item_archive_digests(investigation_item_id,archive_digest_id) SELECT id,archive_digest_id FROM investigation_items WHERE archive_digest_id IS NOT NULL AND archive_digest_id > 0");
    $pdo->exec("UPDATE investigations SET status='open' WHERE status='promising'");
    $pdo->exec("CREATE TABLE IF NOT EXISTS hypotheses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL,
        related_person_id INTEGER,
        event_id INTEGER,
        type TEXT NOT NULL DEFAULT 'identity',
        title TEXT NOT NULL,
        statement TEXT DEFAULT '',
        confidence TEXT NOT NULL DEFAULT 'medium',
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE CASCADE,
        FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE SET NULL,
        FOREIGN KEY(related_person_id) REFERENCES persons(id) ON DELETE SET NULL)");
    $hypothesisColumns = $pdo->query('PRAGMA table_info(hypotheses)')->fetchAll(PDO::FETCH_COLUMN, 1);
    if (!in_array('event_id', $hypothesisColumns, true)) {
        $pdo->exec('ALTER TABLE hypotheses ADD COLUMN event_id INTEGER');
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS evidence_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL,
        event_id INTEGER,
        source_id INTEGER,
        title TEXT NOT NULL,
        subject TEXT DEFAULT '',
        quality TEXT NOT NULL DEFAULT 'unsourced',
        confidence TEXT NOT NULL DEFAULT 'medium',
        note TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE CASCADE,
        FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE SET NULL,
        FOREIGN KEY(source_id) REFERENCES sources(id) ON DELETE SET NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS research_journal (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        body TEXT DEFAULT '',
        result TEXT DEFAULT '',
        next_step TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE CASCADE)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_hypotheses_person ON hypotheses(person_id,status)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_evidence_person ON evidence_records(person_id,quality)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_research_journal_person ON research_journal(person_id,updated_at)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS branches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        root_person_id INTEGER,
        color TEXT DEFAULT '#0066cc',
        description TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(root_person_id) REFERENCES persons(id) ON DELETE SET NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS branch_people (
        branch_id INTEGER NOT NULL,
        person_id INTEGER NOT NULL,
        role TEXT DEFAULT '',
        PRIMARY KEY(branch_id,person_id),
        FOREIGN KEY(branch_id) REFERENCES branches(id) ON DELETE CASCADE,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE CASCADE)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS census_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        year INTEGER NOT NULL,
        date_text TEXT DEFAULT '',
        is_special INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'todo',
        address TEXT DEFAULT '',
        place_id INTEGER,
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(place_id) REFERENCES places(id) ON DELETE SET NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS census_members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        census_id INTEGER NOT NULL,
        person_id INTEGER,
        display_name TEXT DEFAULT '',
        age_text TEXT DEFAULT '',
        birth_place TEXT DEFAULT '',
        occupation TEXT DEFAULT '',
        employer TEXT DEFAULT '',
        nationality TEXT DEFAULT '',
        household_position TEXT DEFAULT '',
        personal_status TEXT DEFAULT '',
        extra_info TEXT DEFAULT '',
        is_primary INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(census_id) REFERENCES census_records(id) ON DELETE CASCADE,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE SET NULL)");
    $censusRecordColumns=$pdo->query('PRAGMA table_info(census_records)')->fetchAll(PDO::FETCH_COLUMN,1);
    if(!in_array('is_special',$censusRecordColumns,true))$pdo->exec('ALTER TABLE census_records ADD COLUMN is_special INTEGER NOT NULL DEFAULT 0');
    $censusMemberColumns=$pdo->query('PRAGMA table_info(census_members)')->fetchAll(PDO::FETCH_COLUMN,1);
    foreach([
        'birth_place'=>"TEXT DEFAULT ''",
        'employer'=>"TEXT DEFAULT ''",
    ] as $column=>$definition){
        if(!in_array($column,$censusMemberColumns,true))$pdo->exec("ALTER TABLE census_members ADD COLUMN {$column} {$definition}");
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS labels (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        color TEXT NOT NULL DEFAULT '#0066cc',
        description TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS label_links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        label_id INTEGER NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(label_id) REFERENCES labels(id) ON DELETE CASCADE,
        UNIQUE(label_id,entity_type,entity_id))");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_census_records_year ON census_records(year)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_census_members_person ON census_members(person_id,census_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_label_links_entity ON label_links(entity_type,entity_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_label_links_label ON label_links(label_id)');
}

/** Un travail lourd sur une très grosse base (contrôle, export) : au moins $mb Mo de mémoire pour PHP (« 1G », « 1024M »… ; -1 = sans limite). */
function memory_at_least(int $mb): void
{
    $cur = trim((string) ini_get('memory_limit'));
    if ($cur === '-1' || $cur === '') { return; }
    $bytes = (int) $cur * match (strtoupper(substr($cur, -1))) { 'G' => 1 << 30, 'M' => 1 << 20, 'K' => 1 << 10, default => 1 };
    if ($bytes < $mb * 1048576) { @ini_set('memory_limit', $mb . 'M'); }
}

/**
 * 🐘 Un calcul qui lit toute la base en mémoire (contrôle, fiabilité, export…) : au moins $minMb Mo, et plus sur une très
 * grosse base, à raison de $kbPerPerson Ko par fiche (mesuré à 200 000 fiches) + 512 Mo de marge, jusqu'à 8 Go au plus.
 * Sans cela, 500 000 fiches finissaient en « Allowed memory size exhausted » (erreur 500).
 */
function memory_for_persons(PDO $pdo, float $kbPerPerson, int $minMb = 2048): void
{
    try { $n = (int) $pdo->query('SELECT COALESCE(max(rowid),0) FROM persons')->fetchColumn(); } catch (Throwable $_) { $n = 0; }
    memory_at_least((int) min(8192, max($minMb, ceil($n * $kbPerPerson / 1024) + 512)));
}

/** Une erreur de la base (« SQLSTATE[HY000]: General error: 5 database is locked ») n'arrive jamais telle quelle à l'écran : la phrase d'api.php. */
function db_error_text(string $raw): string
{
    $e = new PDOException($raw);
    if (preg_match('/General error: (\d+)/', $raw, $m)) { $e->errorInfo = ['HY000', (int) $m[1], $raw]; }
    if (function_exists('readable_error_message')) { return readable_error_message($e); }
    error_log('LCNDA erreur base : ' . $raw);
    return db_error_is_busy($e) ? 'La base est occupée par une autre opération. Réessaie dans un instant.' : 'L’enregistrement a échoué (erreur de la base). Réessaie ; si ça recommence, fais une sauvegarde et signale-le.';
}

function json_response(mixed $data, int $status = 200): never
{
    if (!empty($GLOBALS['LCNDA_GARDE'])) { export_garde_lache(); } // un export en cours : ce qui était déjà écrit n'est pas donné (lib/export_diag.php)
    // une erreur n'est jamais un fichier : sans cela, elle s'enregistrait sous le nom de l'export, ou remplaçait l'app par une page blanche
    if ($status >= 400 && !headers_sent()) { foreach (['Content-Disposition', 'Content-Length'] as $h) { header_remove($h); } }
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    if (is_array($data) && is_string($data['error'] ?? null) && str_contains($data['error'], 'SQLSTATE[')) { $data['error'] = db_error_text($data['error']); }
    // 🔌 une lecture de fiche qui aurait eu besoin d'Internet le dit (lcnda_net_guard, lib/collections.php)
    if (!empty($GLOBALS['LCNDA_NET_WAIT']) && is_array($data) && $data && !array_is_list($data)) { $data['_need_net'] = true; $status = 200; http_response_code(200); }
    // 🌐 un message d'erreur connu part dans la langue de la page (lib/i18n.php) ; en français rien ne change
    if (is_array($data) && isset($data['error']) && is_string($data['error']) && function_exists('i18n_t') && i18n_lang() !== 'fr') { $data['error'] = i18n_t($data['error']); }
    // « ＋ Ajouter un critère » : la réponse dit si les critères ont vraiment servi (lib/diagram_options.php : dgo_people) — la page ne l'annonce qu'alors
    if (!empty($GLOBALS['LCNDA_CRIT_APPLIED']) && is_array($data) && $data && !array_is_list($data)) { $data['_crit_applied'] = true; }
    // un octet mal codé (vieux fichier importé) devient « � » à l'écran : une seule fiche abîmée ne ferme jamais toute l'application
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
    echo lan_hide_paths(function_exists('vis_json_filter') ? vis_json_filter($json) : $json); // 🙈 jamais le nom de fichier d'une image masquée (lib/visibilite.php), ni un dossier de l'ordinateur sur un appareil invité
    exit;
}

/**
 * PHP s'arrête net quand la mémoire ou le temps permis sont épuisés (un film choisi à la place d'un arbre, un fichier énorme) : sans
 * cela, la page recevait une réponse vide. Pas de « exit » ici : les ménages demandés ensuite (fichiers de travail) se font encore.
 */
function json_answer_when_php_stops(): void
{
    register_shutdown_function(static function (): void {
        $e = error_get_last(); $why = (string) ($e['message'] ?? '');
        $slow = str_starts_with($why, 'Maximum execution time');
        if (($e['type'] ?? 0) !== E_ERROR || headers_sent() || (!$slow && !str_starts_with($why, 'Allowed memory size'))) { return; }
        @ini_set('memory_limit', (string) (memory_get_usage(true) + 256 * 1048576)); @set_time_limit(20);
        while (ob_get_level() > 0) { ob_end_clean(); }
        foreach (['Content-Length', 'Content-Disposition', 'Content-Encoding'] as $h) { header_remove($h); } // un téléchargement commencé
        $say = $slow ? 'Trop long : l’app s’est arrêtée avant la fin. Recommence avec moins d’éléments à la fois.'
            : 'Trop gros pour être traité d’un coup : l’app a manqué de mémoire et s’est arrêtée avant la fin. Si c’est un fichier, vérifie que c’est le bon.';
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, private');
        echo json_encode(['error' => function_exists('i18n_t') ? i18n_t($say) : $say, 'why' => $slow ? 'time' : 'memory'], JSON_UNESCAPED_UNICODE);
    });
}

/** Une réponse JSON déjà encodée (comme json_response, pour un calcul gardé tel quel : lib/calc_cache.php) */
function json_response_encoded(string $json, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    echo lan_hide_paths(function_exists('vis_json_filter') ? vis_json_filter($json) : $json); // 🙈 (lib/visibilite.php)
    exit;
}

function request_json(): array
{
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return $_POST;
    }
    $data = json_decode($raw, true);
    // Un émoji coupé en deux (texte raccourci à l'écran) : JSON refusé en entier. La moitié seule est retirée, le reste s'enregistre.
    if ($data === null && json_last_error() === JSON_ERROR_UTF16) {
        $data = json_decode((string) preg_replace_callback('/\\\\(?:u[dD][89abAB][0-9a-fA-F]{2}\\\\u[dD][c-fC-F][0-9a-fA-F]{2}|u[dD][89a-fA-F][0-9a-fA-F]{2}|.)/s', static fn(array $m): string => strlen($m[0]) === 6 ? '' : $m[0], $raw), true);
    }
    // Les envois de fichiers utilisent multipart/form-data : php://input contient alors
    // le flux binaire, qui n'est pas du JSON, tandis que PHP a déjà rempli $_POST/$_FILES.
    // Revenir à $_POST évite de perdre le jeton CSRF et les paramètres de l'import.
    return is_array($data) ? $data : $_POST;
}

/** Une particule de nom (de, d', du, van, von…) : elle s'écrit devant le NOM, pas devant le prénom. */
function name_prefix_is_particle(string $prefix): bool
{
    return (bool) preg_match("/^(?:de|d['’]|du|des|de la|de l['’]|le|la|les|l['’]|van|van der|van den|van de|von|von der|von und zu|zu|di|da|del|della|dello|dos|das|do|ter|ten|af|av|y)$/iu", trim($prefix));
}

/** « Jean de LACOMBE », « Jeanne d'ARC », mais « Dr Jean LACOMBE » : la particule va devant le nom, un titre devant le prénom.
 *  Le nom tel qu'il est rangé, sans le réglage « ✍️ Noms et dates » : pour trier et comparer. */
function full_name_plain(array $person): string
{
    return full_name($person, ['order' => 'fl', 'caps' => false, 'first' => 'all']);
}

/** ✍️ Réglages → Apparence → « Noms et dates » (clé « genealogie-noms » de app_settings, la même que assets/js/app-noms-dates.js) :
 *  ordre Prénom NOM / NOM Prénom, nom en capitales, tous les prénoms ou le prénom usuel. Lu une fois par requête ; sans réglage : comme avant. */
function name_display_settings(?array $set = null): array
{
    static $cached = null;
    if ($set !== null) { $cached = $set; return $cached; } // (pour les essais)
    if ($cached !== null) { return $cached; }
    $cached = ['order' => 'fl', 'caps' => false, 'first' => 'all'];
    try {
        if (function_exists('db')) {
            $st = db()->prepare("SELECT value FROM app_settings WHERE key='genealogie-noms'");
            $st->execute(); $raw = $st->fetchColumn();
            $d = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($d)) {
                if (in_array($d['order'] ?? null, ['fl', 'lf'], true)) { $cached['order'] = $d['order']; }
                if (is_bool($d['caps'] ?? null)) { $cached['caps'] = $d['caps']; }
                if (in_array($d['first'] ?? null, ['all', 'usual'], true)) { $cached['first'] = $d['first']; }
            }
        }
    } catch (Throwable) { /* pas encore de table : comme avant */ }
    return $cached;
}

/** le prénom usuel : celui entre guillemets ou marqué d'une étoile, sinon le premier (« Jean-Pierre » reste entier) */
function usual_first_name(string $first, string $middle = ''): string
{
    $s = trim($first) !== '' ? trim($first) : trim($middle);
    if (preg_match('/["«“]\s*([^"»”]+?)\s*["»”]/u', $s, $m)) { return $m[1]; }
    if (preg_match('/(\S+)\*/u', $s, $m)) { return $m[1]; }
    return preg_split('/\s+/u', $s)[0] ?? '';
}

/** « Jean de LACOMBE », « Jeanne d'ARC », mais « Dr Jean LACOMBE » : la particule va devant le nom, un titre devant le prénom.
 *  Suit le réglage « ✍️ Noms et dates » (name_display_settings) pour le texte montré ou exporté ; pour trier : full_name_plain(). */
function full_name(array $person, ?array $opts = null): string
{
    $o = $opts ?? name_display_settings();
    $pre = trim((string) ($person['prefix'] ?? '')); $last = trim((string) ($person['last_name'] ?? ''));
    $first = trim((string) ($person['first_name'] ?? '')); $middle = trim((string) ($person['middle_name'] ?? ''));
    if (name_is_masked($person)) { return $first; } // 🔒 « Personne vivante » / « Fiche confidentielle » (invités) : tel quel, quel que soit le réglage
    if (($o['first'] ?? 'all') === 'usual') { $first = usual_first_name($first, $middle); $middle = ''; }
    if (!empty($o['caps']) && $last !== '') { $last = mb_strtoupper($last, 'UTF-8'); }
    $part = $pre !== '' && name_prefix_is_particle($pre);
    $lastFull = $part ? ($last === '' ? $pre : (preg_match("/['’]$/u", $pre) ? $pre . $last : $pre . ' ' . $last)) : $last;
    $suffix = (string) ($person['suffix'] ?? '');
    $parts = ($o['order'] ?? 'fl') === 'lf' ? [$part ? '' : $pre, $lastFull, $first, $middle, $suffix] : [$part ? '' : $pre, $first, $middle, $lastFull, $suffix];
    $name = implode(' ', array_filter($parts, static fn($x) => (string) $x !== ''));
    return trim(preg_replace('/\s+/u', ' ', $name) ?? text_lisible($name)); // (un octet mal codé, vieux fichier importé : le nom reste lisible, et rien ne s'arrête)
}

/**
 * Un texte que tout autre logiciel saura lire (fichiers exportés) : une lettre mal codée, venue d'un vieux fichier importé, est relue comme à
 * l'import (Windows-1252 : « é » et non « � ») ; un caractère de contrôle est retiré, un saut de Word devient une espace. Un bon texte reste tel quel.
 */
function text_lisible(string $s): string
{
    if (!mb_check_encoding($s, 'UTF-8')) {
        $s = (string) preg_replace_callback('/[\x00-\x7F]++|(?:[\xC2-\xDF][\x80-\xBF]|\xE0[\xA0-\xBF][\x80-\xBF]|\xED[\x80-\x9F][\x80-\xBF]|[\xE1-\xEC\xEE\xEF][\x80-\xBF]{2}|\xF0[\x90-\xBF][\x80-\xBF]{2}|[\xF1-\xF3][\x80-\xBF]{3}|\xF4[\x80-\x8F][\x80-\xBF]{2})|([\x80-\xFF])/',
            static fn(array $m): string => isset($m[1]) ? (string) mb_convert_encoding($m[1], 'UTF-8', 'Windows-1252') : $m[0], $s);
    }
    return strpbrk($s, "\x01\x02\x03\x04\x05\x06\x07\x08\x0B\x0C\x0E\x0F\x10\x11\x12\x13\x14\x15\x16\x17\x18\x19\x1A\x1B\x1C\x1D\x1E\x1F\x7F\0") === false ? $s
        : (string) preg_replace('/[\x00-\x08\x0E-\x1F\x7F]+/', '', strtr($s, "\x0B\x0C", '  '));
}

/* ═════ ✍️ Pour les écrans et les exports qui écrivaient le nom à leur façon ═════ */

/** 🔒 une fiche masquée pour un invité (lib/visibilite.php : prénom « Personne vivante » ou « Fiche confidentielle », sans nom) */
function name_is_masked(array $p): bool
{
    if (trim((string) ($p['last_name'] ?? '')) !== '' || trim((string) ($p['prefix'] ?? '')) !== '') { return false; }
    $f = trim((string) ($p['first_name'] ?? ''));
    if ($f === '') { return false; }
    foreach (['Personne vivante', 'Fiche confidentielle'] as $m) { if ($f === $m || (function_exists('i18n_t') && $f === i18n_t($m))) { return true; } }
    return false;
}

/** aucun réglage de nom changé (ordre, capitales, prénoms) : chaque écran écrit le nom exactement comme avant */
function names_default(?array $o = null): bool
{
    $o = $o ?? name_display_settings();
    return ($o['order'] ?? 'fl') === 'fl' && empty($o['caps']) && ($o['first'] ?? 'all') === 'all';
}

/** le nom d'un écran qui l'écrivait à sa façon ($legacy) : sans réglage, exactement comme avant ; sinon selon le réglage.
 *  $caps : cet écran écrivait déjà le nom de famille en capitales, il le garde. Sans prénom ni nom connus : $legacy. */
function name_or(array $p, string $legacy, bool $caps = false): string
{
    if (names_default()) { return $legacy; }
    if (trim((string) ($p['first_name'] ?? '')) === '' && trim((string) ($p['last_name'] ?? '')) === '') { return $legacy; }
    $o = name_display_settings();
    if ($caps) { $o['caps'] = true; }
    $n = full_name($p, $o);
    return $n !== '' ? $n : $legacy;
}

/**
 * Les noms déjà écrits par une requête (« prénom nom » fait en SQL, gardé tel quel pour chercher et trier) réécrits selon le réglage,
 * pour l'affichage : $map = ['person_name' => 'person_id', 'owner_name' => ['p1_id', 'p2_id'], 'who' => 'fam:family_id', …]
 * (colonne du nom => colonne(s) du n° de fiche ; « fam:col » : les deux conjoints de cette famille). Sans réglage : rien ne bouge
 * (aucune requête). Seul le nom brut d'une fiche est réécrit, là où il se trouve dans le texte (« Jean Lacombe · recensement »,
 * « Jean Lacombe et Marie Durand ») : un texte de remplacement (« Personne vivante », « Fiche confidentielle », un nom libre…)
 * reste comme il est. $rows : une ligne ou une liste de lignes.
 */
function nd_names_rows(PDO $pdo, array $rows, array $map): array
{
    if (!$rows || names_default()) { return $rows; }
    $single = !array_is_list($rows);
    $list = $single ? [$rows] : $rows;
    $fams = [];
    foreach ($list as $r) { if (!is_array($r)) { continue; } foreach ($map as $keys) { foreach ((array) $keys as $k) { if (str_starts_with($k, 'fam:') && (int) ($r[substr($k, 4)] ?? 0) > 0) { $fams[(int) $r[substr($k, 4)]] = []; } } } }
    if ($fams) {
        try {
            foreach (array_chunk(array_keys($fams), 400) as $chunk) {
                $st = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')'); $st->execute($chunk);
                foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $f) { $fams[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
            }
        } catch (Throwable) { /* pas de familles : rien */ }
    }
    $idsOf = static function (array $r, $keys) use ($fams): array {
        $out = [];
        foreach ((array) $keys as $k) {
            if (str_starts_with($k, 'fam:')) { foreach ($fams[(int) ($r[substr($k, 4)] ?? 0)] ?? [] as $id) { $out[] = $id; } }
            elseif ((int) ($r[$k] ?? 0) > 0) { $out[] = (int) $r[$k]; }
        }
        return array_values(array_unique($out));
    };
    $ids = [];
    foreach ($list as $r) { if (is_array($r)) { foreach ($map as $keys) { foreach ($idsOf($r, $keys) as $id) { $ids[$id] = true; } } } }
    if (!$ids) { return $rows; }
    $people = nd_name_parts($pdo, array_keys($ids));
    foreach ($list as $i => $r) {
        if (!is_array($r)) { continue; }
        foreach ($map as $nameKey => $keys) {
            if (!isset($r[$nameKey]) || !is_string($r[$nameKey]) || trim($r[$nameKey]) === '') { continue; }
            $text = $r[$nameKey];
            foreach ($idsOf($r, $keys) as $id) { if (isset($people[$id])) { $text = nd_replace_raw_name($text, $people[$id]); } }
            $list[$i][$nameKey] = $text;
        }
    }
    return $single ? $list[0] : $list;
}

/** un seul nom écrit par une requête ($raw, de la fiche $id), réécrit selon le réglage pour l'affichage (sans réglage : $raw tel quel) */
function nd_name_of(PDO $pdo, int $id, string $raw): string
{
    if ($raw === '' || $id <= 0 || names_default()) { return $raw; }
    return (string) (nd_names_rows($pdo, [['n' => $raw, 'id' => $id]], ['n' => 'id'])[0]['n'] ?? $raw);
}

/** le nom brut de la fiche (« prénom nom », avec ou sans les autres prénoms, la particule…) remplacé dans le texte par le nom selon le réglage */
function nd_replace_raw_name(string $text, array $p): string
{
    $f = trim((string) ($p['first_name'] ?? '')); $m = trim((string) ($p['middle_name'] ?? '')); $l = trim((string) ($p['last_name'] ?? ''));
    if ($f === '' && $l === '') { return $text; }
    $norm = static fn(string $s) => trim((string) preg_replace('/\s+/u', ' ', $s));
    $cands = array_values(array_unique(array_filter(array_map($norm, [$f . ' ' . $m . ' ' . $l, full_name_plain($p), $f . ' ' . $l, $f . ' ' . $m . ' ' . mb_strtoupper($l, 'UTF-8'), $f . ' ' . mb_strtoupper($l, 'UTF-8')]))));
    usort($cands, static fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));
    $shown = full_name($p);
    if (in_array($norm($text), $cands, true)) { return $shown; }
    foreach ($cands as $c) {
        $out = preg_replace('/(?<![\p{L}\p{N}])' . preg_quote($c, '/') . '(?![\p{L}\p{N}])/u', str_replace(['\\', '$'], ['\\\\', '\\$'], $shown), $text, 1, $n);
        if ($n && is_string($out)) { return $out; }
    }
    return $text;
}

/** les morceaux du nom de quelques fiches (lus une fois par requête) */
function nd_name_parts(PDO $pdo, array $ids): array
{
    static $cache = [];
    $want = array_values(array_filter(array_map('intval', $ids), static fn($id) => $id > 0 && !array_key_exists($id, $cache)));
    foreach (array_chunk($want, 400) as $chunk) {
        foreach ($chunk as $id) { $cache[$id] = null; }
        try {
            $st = $pdo->prepare('SELECT id, first_name, middle_name, last_name, prefix, suffix FROM persons WHERE id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')');
            $st->execute($chunk);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $p) { $cache[(int) $p['id']] = $p; }
        } catch (Throwable) { /* table absente : rien */ }
    }
    $out = [];
    foreach ($ids as $id) { $id = (int) $id; if (!empty($cache[$id])) { $out[$id] = $cache[$id]; } }
    return $out;
}

/* ═════ 📅 L'écriture des dates (la même règle que assets/js/app-noms-dates.js → formatDate) ═════ */

/** Réglages → Apparence → « Noms et dates » (clé « genealogie-dates ») ; sans réglage : la date comme tapée (en français) */
function date_display_settings(?array $set = null): array
{
    static $cached = null;
    if ($set !== null) { $cached = $set + ['style' => 'auto', 'country' => '', 'age' => false]; return $cached; } // (pour les essais)
    if ($cached !== null) { return $cached; }
    $cached = ['style' => 'auto', 'country' => '', 'age' => false];
    try {
        if (function_exists('db')) {
            $st = db()->prepare("SELECT value FROM app_settings WHERE key='genealogie-dates'");
            $st->execute(); $raw = $st->fetchColumn();
            $d = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($d)) {
                if (in_array($d['style'] ?? null, ['auto', 'long', 'num', 'year'], true)) { $cached['style'] = $d['style']; }
                if (in_array($d['country'] ?? null, ['', 'fr', 'us', 'gb', 'de', 'nl', 'iso', 'gen'], true)) { $cached['country'] = $d['country']; }
                if (is_bool($d['age'] ?? null)) { $cached['age'] = $d['age']; }
            }
        }
    } catch (Throwable) { /* pas encore de table : comme avant */ }
    return $cached;
}

/** le réglage résolu (null : la date reste comme tapée) */
function date_display_resolve(?array $s = null, ?string $lang = null): ?array
{
    $s = $s ?? date_display_settings();
    $lang = $lang ?? (function_exists('i18n_lang') ? i18n_lang() : 'fr');
    if (($s['style'] ?? 'auto') === 'auto' && ($s['country'] ?? '') === '' && $lang === 'fr') { return null; }
    $country = (string) ($s['country'] ?? '');
    if ($country === '') {
        if (in_array($lang, ['fr', 'es', 'it', 'pt', 'ca', 'lb'], true)) { $country = 'fr'; }
        elseif ($lang === 'en') { $country = preg_match('/\ben-(?!us\b)[a-z]{2}\b/i', (string) ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')) && !preg_match('/^\s*en-us\b/i', (string) ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')) ? 'gb' : 'us'; }
        elseif (in_array($lang, ['de', 'pl'], true)) { $country = 'de'; }
        elseif ($lang === 'nl') { $country = 'nl'; }
        else { $country = 'intl'; }
    }
    return ['style' => ($s['style'] ?? 'auto') === 'auto' ? 'num' : $s['style'], 'country' => $country, 'lang' => $lang];
}

function nd_fold(string $t): string
{
    if (class_exists('Normalizer')) { $n = Normalizer::normalize($t, Normalizer::FORM_D); if (is_string($n)) { return mb_strtolower((string) preg_replace('/\p{Mn}+/u', '', $n), 'UTF-8'); } }
    return mb_strtolower(strtr($t, ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'É' => 'E', 'È' => 'E', 'û' => 'u', 'Û' => 'U', 'ä' => 'a', 'Ä' => 'A', 'ô' => 'o', 'Ô' => 'O', 'à' => 'a', 'î' => 'i']), 'UTF-8');
}

function nd_month_of(string $w): int
{
    static $m = ['janvier' => 1, 'janv' => 1, 'jan' => 1, 'january' => 1, 'januar' => 1, 'fevrier' => 2, 'fevr' => 2, 'fev' => 2, 'february' => 2, 'feb' => 2, 'februar' => 2, 'mars' => 3, 'mar' => 3, 'march' => 3, 'marz' => 3, 'maerz' => 3,
        'avril' => 4, 'avr' => 4, 'april' => 4, 'apr' => 4, 'mai' => 5, 'may' => 5, 'juin' => 6, 'june' => 6, 'jun' => 6, 'juni' => 6, 'juillet' => 7, 'juil' => 7, 'juill' => 7, 'july' => 7, 'jul' => 7, 'juli' => 7, 'aout' => 8, 'august' => 8, 'aug' => 8,
        'septembre' => 9, 'sept' => 9, 'september' => 9, 'sep' => 9, '7bre' => 9, 'octobre' => 10, 'oct' => 10, 'october' => 10, 'oktober' => 10, 'okt' => 10, '8bre' => 10, 'novembre' => 11, 'nov' => 11, 'november' => 11, '9bre' => 11,
        'decembre' => 12, 'dec' => 12, 'december' => 12, 'dezember' => 12, 'dez' => 12, 'xbre' => 12, '10bre' => 12];
    return $m[(string) preg_replace('/\.$/', '', nd_fold($w))] ?? 0;
}

function nd_ok_day(int $y, int $mo, int $d): bool
{
    if ($mo < 1 || $mo > 12 || $d < 1) { return false; }
    $dim = [31, ($y % 4 === 0 && ($y % 100 !== 0 || $y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][$mo - 1];
    return $d <= $dim;
}

/** les dates trouvées dans le texte (positions en octets) : [{at, len, y, m, d}] */
function nd_find_dates(string $s): array
{
    $taken = []; $found = [];
    $add = static function (int $at, int $len, int $y, int $m, int $d) use (&$taken, &$found): void {
        $b = $at + $len;
        foreach ($taken as [$x, $z]) { if ($at < $z && $b > $x) { return; } }
        if (!$y || $y < 100 || $m < 1 || $m > 12 || ($d && !nd_ok_day($y, $m, $d))) { return; }
        $taken[] = [$at, $b]; $found[] = ['at' => $at, 'len' => $len, 'y' => $y, 'm' => $m, 'd' => $d];
    };
    $each = static function (string $re, callable $fn) use ($s): void {
        if (preg_match_all($re, $s, $all, PREG_SET_ORDER | PREG_OFFSET_CAPTURE)) { foreach ($all as $mt) { $fn($mt); } }
    };
    $each('/(?<![\p{L}\p{N}])(1er|[0-3]?\d)(?:er|e|ème|eme)?\s+(\p{L}{3,10}\.?|[789x]bre|10bre)\s*,?\s+(\d{3,4})(?!\p{N})/iu', static function ($mt) use ($add) {
        $m = nd_month_of($mt[2][0]); if ($m) { $add($mt[0][1], strlen($mt[0][0]), (int) $mt[3][0], $m, strtolower($mt[1][0]) === '1er' ? 1 : (int) $mt[1][0]); } });
    $each('/(?<![\p{L}\p{N}])(\p{L}{3,10})\.?\s+([0-3]?\d)(?:st|nd|rd|th)?,\s*(\d{3,4})(?!\p{N})/iu', static function ($mt) use ($add) {
        $m = nd_month_of($mt[1][0]); if ($m) { $add($mt[0][1], strlen($mt[0][0]), (int) $mt[3][0], $m, (int) $mt[2][0]); } });
    $each('/(?<![\p{N}\-\/.])(\d{4})-(\d{1,2})-(\d{1,2})(?![\p{N}\-\/])/u', static fn($mt) => $add($mt[0][1], strlen($mt[0][0]), (int) $mt[1][0], (int) $mt[2][0], (int) $mt[3][0]));
    $each('/(?<![\p{N}\/.\-])([0-3]?\d)([\/.\-])([01]?\d)\2(\d{3,4})(?![\p{N}\/.\-])/u', static fn($mt) => $add($mt[0][1], strlen($mt[0][0]), (int) $mt[4][0], (int) $mt[3][0], (int) $mt[1][0]));
    $each('/(?<![\p{L}\p{N}])(\p{L}{3,10}\.?|[789x]bre|10bre)\s+(\d{3,4})(?!\p{N})/iu', static function ($mt) use ($add) {
        $m = nd_month_of($mt[1][0]); if ($m) { $add($mt[0][1], strlen($mt[0][0]), (int) $mt[2][0], $m, 0); } });
    $each('/(?<![\p{N}\/.\-])([01]?\d)\/(\d{3,4})(?![\p{N}\/.\-])/u', static fn($mt) => $add($mt[0][1], strlen($mt[0][0]), (int) $mt[2][0], (int) $mt[1][0], 0));
    usort($found, static fn($a, $b) => $a['at'] <=> $b['at']);
    return $found;
}

/** un motif ICU (« d MMMM y ») rempli avec nos nombres (sans passer par le calendrier d'ICU, qui change de calendrier en 1582) */
function nd_icu_fill(string $pattern, string $locale, int $y, int $m, int $d): ?string
{
    if (!class_exists('IntlDateFormatter') && preg_match('/[ML]{3}/', $pattern)) { return null; } // sans intl, seuls les motifs tout en chiffres se remplissent
    try {
        $monthName = static function (string $tok) use ($locale, $m): string {
            $f = new IntlDateFormatter($locale, IntlDateFormatter::NONE, IntlDateFormatter::NONE, 'UTC', IntlDateFormatter::GREGORIAN, $tok);
            return (string) $f->format(gmmktime(12, 0, 0, $m, 15, 2000));
        };
        $out = '';
        preg_match_all("/'(?:[^']|'')*'|([a-zA-Z])\\1*|./u", $pattern, $toks);
        foreach ($toks[0] as $tok) {
            $c = $tok[0];
            if ($c === "'") { $out .= $tok === "''" ? "'" : str_replace("''", "'", substr($tok, 1, -1)); continue; }
            $n = strlen($tok);
            if ($c === 'd') { if (!$d) { return null; } $out .= $n >= 2 ? str_pad((string) $d, 2, '0', STR_PAD_LEFT) : (string) $d; }
            elseif ($c === 'M' || $c === 'L') { $out .= $n >= 3 ? $monthName(str_repeat($c, $n)) : ($n === 2 ? str_pad((string) $m, 2, '0', STR_PAD_LEFT) : (string) $m); }
            elseif ($c === 'y' || $c === 'Y' || $c === 'u') { $out .= (string) $y; }
            elseif (ctype_alpha($c)) { return null; } // un champ inconnu (jour de la semaine…) : on laisse la date comme tapée
            else { $out .= $tok; }
        }
        return trim($out);
    } catch (Throwable) { return null; }
}

/** les dates en chiffres « jour|mois seul » (motifs d'ICU) quand PHP n'a pas l'extension intl : c'est le cas de celui livré pour Mac et Linux */
const ND_NUM = ['bg' => "dd.MM.yyyy\u{202F}'г'.|MM.yyyy\u{202F}'г'.", 'cs' => 'dd. MM. yyyy|MM/yyyy', 'da' => 'dd.MM.yyyy|MM.yyyy', 'el' => 'dd/MM/yyyy|MM/yyyy', 'et' => 'dd.MM.yyyy|MM.yyyy',
    'fi' => 'dd.MM.yyyy|M.yyyy', 'hr' => 'dd. MM. yyyy.|MM. yyyy.', 'hu' => 'yyyy. MM. dd.|yyyy. MM.', 'id' => 'dd/MM/yyyy|MM/yyyy', 'is' => 'dd.MM.yyyy|MM. yyyy', 'lt' => 'yyyy-MM-dd|yyyy-MM',
    'lv' => 'dd.MM.yyyy|MM.yyyy.', 'mt' => 'dd/MM/yyyy|yyyy-MM', 'nb' => 'dd.MM.yyyy|MM.yyyy', 'ro' => 'dd.MM.yyyy|MM.yyyy', 'ru' => 'dd.MM.yyyy|MM.yyyy', 'sk' => 'dd. MM. yyyy|MM/yyyy',
    'sl' => 'dd. MM. yyyy|MM/yyyy', 'sq' => 'dd.MM.yyyy|MM.yyyy', 'sr' => 'dd.MM.yyyy.|MM.yyyy.', 'sv' => 'yyyy-MM-dd|yyyy-MM', 'tr' => 'dd.MM.yyyy|MM.yyyy', 'uk' => 'dd.MM.yyyy|MM.yyyy',
    'vi' => "dd/MM/yyyy|'tháng' MM, yyyy"];
function nd_icu_pattern(string $locale, string $skeleton, int $fallbackStyle): ?string
{
    if (!class_exists('IntlDateFormatter')) {
        [$day, $month] = explode('|', ND_NUM[$locale] ?? '|');
        return ($skeleton === 'ddMMyyyy' ? $day : ($skeleton === 'MMyyyy' ? $month : '')) ?: null;
    }
    try {
        if (class_exists('IntlDatePatternGenerator')) { $g = new IntlDatePatternGenerator($locale); $p = $g->getBestPattern($skeleton); if (is_string($p) && $p !== '') { return $p; } }
        if (class_exists('IntlDateFormatter')) { return (new IntlDateFormatter($locale, $fallbackStyle, IntlDateFormatter::NONE, 'UTC'))->getPattern() ?: null; }
    } catch (Throwable) {}
    return null;
}

/** une date sûre écrite selon le réglage ; null : la laisser comme tapée */
function nd_fmt_parts(array $x, array $cfg): ?string
{
    ['y' => $y, 'm' => $m, 'd' => $d] = $x;
    $p2 = static fn(int $n) => str_pad((string) $n, 2, '0', STR_PAD_LEFT);
    static $GED = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    static $LOC = ['fr' => 'fr_FR', 'en' => 'en_GB', 'es' => 'es_ES', 'de' => 'de_DE', 'it' => 'it_IT', 'pt' => 'pt_PT', 'pl' => 'pl_PL', 'nl' => 'nl_NL'];
    $lang = (string) $cfg['lang'];
    if ($cfg['style'] === 'year') { return (string) $y; }
    if ($cfg['style'] === 'long') {
        $loc = $lang === 'en' ? ($cfg['country'] === 'gb' ? 'en_GB' : ($cfg['country'] === 'us' ? 'en_US' : 'en_GB')) : ($LOC[$lang] ?? $lang);
        if ($lang === 'fr' && !class_exists('IntlDateFormatter')) {
            $mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][$m - 1];
            return $d ? ($d === 1 ? '1er' : (string) $d) . ' ' . $mois . ' ' . $y : $mois . ' ' . $y;
        }
        $pat = nd_icu_pattern($loc, $d ? 'dMMMMy' : 'MMMMy', 1); // 1 = IntlDateFormatter::LONG (classe absente du PHP livré)
        $out = $pat !== null ? nd_icu_fill($pat, $loc, $y, $m, $d) : null;
        if ($out === null || $out === '') { return null; }
        return $d === 1 && str_starts_with($loc, 'fr') ? (string) preg_replace('/^1(?=\s)/u', '1er', $out) : $out;
    }
    switch ($cfg['country']) {
        case 'gen': return $d ? "$d {$GED[$m - 1]} $y" : "{$GED[$m - 1]} $y";
        case 'iso': return $d ? "$y-{$p2($m)}-{$p2($d)}" : "$y-{$p2($m)}";
        case 'us': return $d ? "{$p2($m)}/{$p2($d)}/$y" : "{$p2($m)}/$y";
        case 'de': return $d ? "{$p2($d)}.{$p2($m)}.$y" : "{$p2($m)}.$y";
        case 'nl': return $d ? "{$p2($d)}-{$p2($m)}-$y" : "{$p2($m)}-$y";
        case 'intl':
            $loc = $LOC[$lang] ?? $lang; $pat = nd_icu_pattern($loc, $d ? 'ddMMyyyy' : 'MMyyyy', 3); // 3 = IntlDateFormatter::SHORT
            return $pat !== null ? nd_icu_fill($pat, $loc, $y, $m, $d) : null;
    }
    return $d ? "{$p2($d)}/{$p2($m)}/$y" : "{$p2($m)}/$y"; // fr, gb
}

/**
 * 📅 Une date montrée ou exportée selon le réglage « Noms et dates » (la même règle que formatDate d'app-noms-dates.js) :
 * sans réglage, en français, exactement comme tapée. Une date incomplète reste incomplète (rien d'inventé), les mots autour
 * (vers, avant, entre…) restent, une date d'un autre calendrier (républicain, julien, hébreu…) reste comme tapée. Rien n'est enregistré.
 */
function display_date(mixed $text, string $calendar = '', ?array $s = null, ?string $lang = null): string
{
    $t = $text === null ? '' : (string) $text;
    if (trim($t) === '' || !preg_match('/\d/', $t)) { return $t; }
    if ($calendar !== '' && !preg_match('/^gr[ée]gorien|^gregorian$/iu', $calendar)) { return $t; }
    if (preg_match('/@#|\ban\s+(?:[ivx]+|\d{1,2})\b|vend[ée]miaire|brumaire|frimaire|niv[ôo]se|pluvi[ôo]se|vent[ôo]se|germinal|flor[ée]al|prairial|messidor|thermidor|fructidor|sans-?culottides|\b(?:julian|french r|hebrew)\b/iu', $t)) { return $t; }
    $cfg = date_display_resolve($s, $lang);
    if ($cfg === null) { return $t; }
    $list = nd_find_dates($t);
    if (!$list) { return $t; }
    $out = ''; $pos = 0;
    foreach ($list as $x) { $f = nd_fmt_parts($x, $cfg); $out .= substr($t, $pos, $x['at'] - $pos) . ($f ?? substr($t, $x['at'], $x['len'])); $pos = $x['at'] + $x['len']; }
    return $out . substr($t, $pos);
}


function log_change(PDO $pdo, string $entityType, ?int $entityId, string $action, string $summary, ?array $before = null, ?array $after = null): void
{
    $stmt = $pdo->prepare('INSERT INTO change_log(entity_type, entity_id, action, summary, before_json, after_json) VALUES(?,?,?,?,?,?)');
    $stmt->execute([
        $entityType,
        $entityId,
        $action,
        i18n_fr_s($summary), // « 3 photo(s) ajoutée(s) » → « 3 photos ajoutées »
        // sans JSON_INVALID_UTF8_SUBSTITUTE, un seul octet mal codé rendait la copie VIDE : « Restaurer » ne rendait plus rien
        $before ? json_encode($before, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) : null,
        $after ? json_encode($after, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) : null,
    ]);
    // ⚖️ une fiche créée pendant que le filtre ⚖️ est actif est rattachée d'office au(x) dossier(s) du filtre (lib/successoral_dossiers.php)
    if ($entityType === 'person' && $action === 'create' && $entityId && !empty($_SERVER['HTTP_X_LCNDA_SUCC']) && function_exists('succ_auto_attach')) { succ_auto_attach($pdo, (int) $entityId); }
}

/**
 * H7 « ↶ Annuler » au lieu de « Es-tu sûr ? » : juste AVANT de supprimer, garder dans le journal tout ce que la suppression
 * emporte (une ou plusieurs tables). restore_last_delete($pdo, ['entity_type' => $type, 'entity_id' => $id]) remet tout (api.php).
 *   undo_keep($pdo, 'voter_cards', $personId, 'Cartes d’électeur effacées', [['voter_cards', 'person_id=?', [$personId]], …],
 *             ['needs' => [['persons', $personId, 'La fiche n’existe plus.']], 'set' => [['persons', $personId, ['show_voter_block' => 1]]], 'files' => […]]);
 * « needs » : ce qui doit encore exister pour remettre ; « set » : des cases à remettre comme avant ; « files » : fichiers gardés
 * le temps de pouvoir annuler (undo_old_files() les rend ensuite au ménage). Renvoie le numéro de la ligne du journal.
 */
function undo_keep(PDO $pdo, string $type, int $id, string $summary, array $parts, array $extra = []): int
{
    $rows = [];
    foreach ($parts as [$table, $where, $params]) {
        if (!preg_match('/^[a-z_]+$/', (string) $table)) { continue; }
        $s = $pdo->prepare("SELECT * FROM {$table} WHERE {$where}"); $s->execute($params);
        $rows[] = [$table, $s->fetchAll(PDO::FETCH_ASSOC)];
    }
    log_change($pdo, $type, $id, 'delete', $summary, ['_undo' => 1, '_rows' => $rows] + $extra);
    return (int) $pdo->lastInsertId();
}

/** Les fichiers gardés pour « ↶ Annuler » par des suppressions de cette sorte, faites il y a plus d'un jour : à rendre au ménage. */
function undo_old_files(PDO $pdo, string $type): array
{
    $s = $pdo->prepare("SELECT before_json FROM change_log WHERE action='delete' AND entity_type=? AND created_at < datetime('now','-1 day') ORDER BY id DESC LIMIT 200");
    $s->execute([$type]);
    $files = [];
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $j) { foreach ((json_decode((string) $j, true)['files'] ?? []) as $f) { $files[] = (string) $f; } }
    return array_values(array_unique(array_filter($files)));
}

function safe_int(mixed $value, int $fallback = 0): int
{
    return is_numeric($value) ? (int) $value : $fallback;
}

function safe_text(mixed $value): string
{
    return trim(scalar_text($value));
}

/** une valeur envoyée par la page, en texte : nombre, oui/non ou vide → texte ; un tableau ou un objet là où on attend
 *  un texte → refus clair (422) au lieu de « Array » et d'un avertissement PHP */
function scalar_text(mixed $value, string $what = ''): string
{
    if ($value === null || is_string($value)) { return (string) $value; }
    if (is_int($value) || is_float($value) || is_bool($value)) { return (string) $value; }
    if ($value instanceof Stringable) { return (string) $value; }
    throw new LcndaBadInput('Donnée incorrecte' . ($what !== '' ? ' (« ' . $what . ' »)' : '') . ' : un texte est attendu.');
}
