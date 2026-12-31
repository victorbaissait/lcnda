<?php
declare(strict_types=1);

/**
 * Migrations numérotées de la base SQLite.
 *
 * Le numéro de structure est rangé dans la base elle-même (PRAGMA user_version). À l'ouverture :
 *  - base à jour : rien à faire (une seule lecture, aucune vérification de colonnes à chaque requête) ;
 *  - base plus ancienne : un seul processus à la fois (verrou), copie de sécurité complète (VACUUM INTO)
 *    dans backups/, puis chaque migration manquante dans l'ordre. Chacune se fait dans UNE transaction SQLite, avec
 *    son numéro (user_version) et sa ligne app_migrations : si l'ordinateur s'éteint ou si elle plante au milieu, la
 *    base reste entière à la structure d'avant (aucune table à moitié faite) et la migration repart au lancement suivant ;
 *  - base plus récente que l'application : refus (ne jamais toucher une base qu'on ne connaît pas).
 *
 * POUR CHANGER LA STRUCTURE : ajouter une fonction schema_vN() et l'inscrire dans migration_steps(),
 * puis augmenter SCHEMA_VERSION. Ne jamais modifier une migration déjà publiée. Ne plus ajouter de
 * « try { ALTER TABLE … } catch » dans api.php ou upload.php.
 *
 * DANS UNE MIGRATION : elle tourne déjà dans une transaction. Pas de VACUUM (impossible en transaction), pas de
 * PRAGMA journal_mode (réglé dans db(), avant), PRAGMA foreign_keys sans effet (restent comme db() les a mis : ON).
 * Pour un morceau qu'on veut pouvoir annuler seul : migration_tx_begin / _commit / _rollback (point de reprise
 * SAVEPOINT), jamais $pdo->beginTransaction() directement (« already an active transaction »). Une fonction d'un
 * autre fichier appelée ici doit faire « $own = !$pdo->inTransaction() » avant d'ouvrir la sienne.
 */

const SCHEMA_VERSION = 115;

/** @return array<int, callable(PDO): void> numéro de structure => migration qui y mène */
function migration_steps(): array
{
    return [
        1 => 'schema_v1',
        2 => 'schema_v2',
        3 => 'schema_v3',
        4 => 'schema_v4',
        5 => 'schema_v5',
        6 => 'schema_v6',
        7 => 'schema_v7',
        8 => 'schema_v8',
        9 => 'schema_v9',
        10 => 'schema_v10',
        11 => 'schema_v11',
        12 => 'schema_v12',
        13 => 'schema_v13',
        14 => 'schema_v14',
        15 => 'schema_v15',
        16 => 'schema_v16',
        17 => 'schema_v17',
        18 => 'schema_v18',
        19 => 'schema_v19',
        20 => 'schema_v20',
        21 => 'schema_v21',
        22 => 'schema_v22',
        23 => 'schema_v23',
        24 => 'schema_v24',
        25 => 'schema_v25',
        26 => 'schema_v26',
        27 => 'schema_v27',
        28 => 'schema_v28',
        29 => 'schema_v29',
        30 => 'schema_v30',
        31 => 'schema_v31',
        32 => 'schema_v32',
        33 => 'schema_v33',
        34 => 'schema_v34',
        35 => 'schema_v35',
        36 => 'schema_v36',
        37 => 'schema_v37',
        38 => 'schema_v38',
        39 => 'schema_v39',
        40 => 'schema_v40',
        41 => 'schema_v41',
        42 => 'schema_v42',
        43 => 'schema_v43',
        44 => 'schema_v44',
        45 => 'schema_v45',
        46 => 'schema_v46',
        47 => 'schema_v47',
        48 => 'schema_v48',
        49 => 'schema_v49',
        50 => 'schema_v50',
        51 => 'schema_v51',
        52 => 'schema_v52',
        53 => 'schema_v53',
        54 => 'schema_v54',
        55 => 'schema_v55',
        56 => 'schema_v56',
        57 => 'schema_v57',
        58 => 'schema_v58',
        59 => 'schema_v59',
        60 => 'schema_v60',
        61 => 'schema_v61',
        62 => 'schema_v62',
        63 => 'schema_v63',
        64 => 'schema_v64',
        65 => 'schema_v65',
        66 => 'schema_v66',
        67 => 'schema_v67',
        68 => 'schema_v68',
        69 => 'schema_v69',
        70 => 'schema_v70',
        71 => 'schema_v71',
        72 => 'schema_v72',
        73 => 'schema_v73',
        74 => 'schema_v74',
        75 => 'schema_v75',
        76 => 'schema_v76',
        77 => 'schema_v77',
        78 => 'schema_v78',
        79 => 'schema_v79',
        80 => 'schema_v80',
        81 => 'schema_v81',
        82 => 'schema_v82',
        83 => 'schema_v83',
        84 => 'schema_v84',
        85 => 'schema_v85',
        86 => 'schema_v86',
        87 => 'schema_v87',
        88 => 'schema_v88',
        89 => 'schema_v89',
        90 => 'schema_v90',
        91 => 'schema_v91',
        92 => 'schema_v92',
        93 => 'schema_v93',
        94 => 'schema_v94',
        95 => 'schema_v95',
        96 => 'schema_v96',
        97 => 'schema_v97',
        98 => 'schema_v98',
        99 => 'schema_v99',
        100 => 'schema_v100',
        101 => 'schema_v101',
        102 => 'schema_v102',
        103 => 'schema_v103',
        104 => 'schema_v104',
        105 => 'schema_v105',
        106 => 'schema_v106',
        107 => 'schema_v107',
        108 => 'schema_v108',
        109 => 'schema_v109',
        110 => 'schema_v110',
        111 => 'schema_v111',
        112 => 'schema_v112',
        113 => 'schema_v113',
        114 => 'schema_v114',
        115 => 'schema_v115',
    ];
}

/**
 * @param array<int, callable(PDO): void>|null $steps pour les essais seulement (tests/test-migrations.js) : d'autres
 *        marches que migration_steps() ; la dernière donne alors le numéro visé.
 */
function migrate_database(PDO $pdo, string $dbPath, ?array $steps = null): void
{
    $steps ??= migration_steps();
    $latest = $steps ? max(array_keys($steps)) : SCHEMA_VERSION;
    $version = (int) $pdo->query('PRAGMA user_version')->fetchColumn();
    if ($version === $latest) {
        return;
    }
    if ($version > $latest) {
        throw new RuntimeException(
            "Cette base a été créée ou mise à jour par une version plus récente de l'application "
            . "(structure n°{$version} ; cette version connaît jusqu'au n°" . $latest . "). "
            . "Mets l'application à jour avant de l'ouvrir. La base n'a pas été modifiée."
        );
    }

    // Un seul processus PHP fait la migration ; les autres attendent ici, puis trouvent la base à jour.
    $lockPath = $dbPath . '.migration-lock';
    $lock = @fopen($lockPath, 'c');
    if ($lock === false) {
        throw new RuntimeException('Impossible de créer le verrou de mise à jour de la base : ' . $lockPath);
    }
    flock($lock, LOCK_EX);
    try {
        $version = (int) $pdo->query('PRAGMA user_version')->fetchColumn();
        if ($version >= $latest) {
            return;
        }
        // La mise à jour doit aller au bout même si la fenêtre se ferme ou recharge pendant ce temps.
        ignore_user_abort(true);
        @set_time_limit(3600);
        $started = microtime(true);
        // Copie de sécurité AVANT toute transaction : VACUUM INTO ne peut pas tourner dans une transaction.
        $backup = migration_backup($pdo, $dbPath, $version);
        if ($pdo->inTransaction()) {
            throw new RuntimeException('mise à jour de la base demandée pendant une transaction');
        }
        foreach ($steps as $target => $step) {
            if ($target <= $version) {
                continue;
            }
            // Une marche = une transaction : la structure, son numéro et sa ligne app_migrations arrivent ensemble
            // ou pas du tout (coupure de courant, plantage, disque plein…).
            $pdo->beginTransaction();
            try {
                if ($target === 9) { migration_v9_recover($pdo); }
                $step($pdo);
                $pdo->exec('PRAGMA user_version = ' . (int) $target);
                $pdo->exec('CREATE TABLE IF NOT EXISTS app_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
                $pdo->prepare('INSERT OR REPLACE INTO app_migrations(name) VALUES(?)')->execute(['schema_v' . $target]);
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    try { $pdo->rollBack(); } catch (Throwable $_) { /* SQLite a déjà tout annulé (disque plein…) */ }
                }
                throw new RuntimeException(
                    "La mise à jour de la base (structure n°{$target}) a échoué : " . $e->getMessage()
                    . " — La base est restée à la structure n°{$version}, sans changement à moitié fait."
                    . ($backup ? ' Copie de sécurité faite juste avant : backups/' . basename($backup) : ''),
                    0,
                    $e
                );
            }
            $version = $target;
        }
        fiche_indexes_ensure($pdo); // ⏱ les index de la fiche : posés avec la mise à jour de structure (plus à la lecture d'une fiche, un GET n'écrit rien)
        error_log(sprintf(
            '[migration] %s : structure n°%d en %.1f s%s',
            basename($dbPath), $version, microtime(true) - $started,
            $backup ? ' (copie de sécurité : ' . basename($backup) . ')' : ''
        ));
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

/**
 * Morceau d'une migration qu'on veut pouvoir annuler seul (ex. reconstruire une table, et garder l'ancienne si ça
 * échoue). Déjà dans la transaction de la marche : point de reprise SAVEPOINT ; sinon, transaction ordinaire.
 * @return string jeton à rendre à migration_tx_commit / migration_tx_rollback
 */
function migration_tx_begin(PDO $pdo): string
{
    static $n = 0;
    if (!$pdo->inTransaction()) {
        $pdo->beginTransaction();
        return '';
    }
    $name = 'lcnda_mig_' . (++$n);
    $pdo->exec('SAVEPOINT ' . $name);
    return $name;
}

function migration_tx_commit(PDO $pdo, ?string &$tx): void
{
    if ($tx === null) { return; }
    $token = $tx;
    $tx = null;
    if ($token === '') { $pdo->commit(); } else { $pdo->exec('RELEASE ' . $token); }
}

/** Sans effet si le morceau n'avait pas commencé ($tx encore null) ou est déjà validé. */
function migration_tx_rollback(PDO $pdo, ?string &$tx): void
{
    if ($tx === null) { return; }
    $token = $tx;
    $tx = null;
    if ($token === '') {
        if ($pdo->inTransaction()) { $pdo->rollBack(); }
        return;
    }
    $pdo->exec('ROLLBACK TO ' . $token);
    $pdo->exec('RELEASE ' . $token);
}

/**
 * Copie complète et cohérente de la base avant migration. Rien n'est copié pour une base neuve ou vide.
 * Nom en « genealogie-backup-…-migration-… » : visible dans la liste des sauvegardes, jamais supprimée
 * par la rotation automatique.
 */
function migration_backup(PDO $pdo, string $dbPath, int $fromVersion): ?string
{
    $hasPersons = (bool) $pdo->query("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='persons'")->fetchColumn();
    if (!$hasPersons || (int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn() === 0) {
        return null;
    }
    $dir = DATA_DIR . '/backups';
    if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
        throw new RuntimeException("Impossible de créer le dossier de sauvegarde : {$dir}");
    }
    $size = (int) @filesize($dbPath) + (int) @filesize($dbPath . '-wal');
    $free = @disk_free_space($dir);
    if ($free !== false && $free < $size * 1.1 + 200 * 1024 * 1024) {
        throw new RuntimeException(
            'Pas assez de place sur le disque pour la copie de sécurité faite avant la mise à jour de la base '
            . '(il faut environ ' . round($size / 1024 ** 3, 1) . ' Go libres). La base n’a pas été modifiée.'
        );
    }
    // Mise à jour qui a échoué puis relancée : la copie déjà faite pour ce même passage suffit si la base n'a pas
    // changé depuis (sinon une copie complète de plus à chaque lancement remplirait le disque).
    $changed = max((int) @filemtime($dbPath), (int) @filemtime($dbPath . '-wal'));
    foreach (glob($dir . '/genealogie-backup-*-migration-v' . $fromVersion . '-v' . SCHEMA_VERSION . '.db') ?: [] as $previous) {
        if ((int) @filemtime($previous) >= $changed && (int) @filesize($previous) > 0) { return $previous; }
    }
    $name = sprintf(
        'genealogie-backup-%s-%s-migration-v%d-v%d.db',
        date('Ymd-His'), bin2hex(random_bytes(2)), $fromVersion, SCHEMA_VERSION
    );
    $target = $dir . '/' . $name;
    db_copy_to($pdo, $target);
    return $target;
}

/**
 * Une copie cohérente de la base (VACUUM INTO, jamais le fichier ouvert recopié tel quel). Écrite sous un nom caché, elle ne prend son nom
 * qu'une fois entière : ordinateur éteint ou disque plein au milieu, aucune copie tronquée ne passe pour une bonne copie.
 */
function db_copy_to(PDO $pdo, string $target): void
{
    $part = dirname($target) . '/.' . basename($target) . '.part';
    foreach (glob(dirname($target) . '/.genealogie-backup-*.part*') ?: [] as $old) { if ((int) @filemtime($old) < time() - 86400) { @unlink($old); } }
    try {
        $pdo->exec('VACUUM main INTO ' . $pdo->quote($part));
        if (!@rename($part, $target)) { throw new RuntimeException('Impossible d’écrire la copie de sécurité « ' . basename($target) . ' ».'); }
    } catch (Throwable $e) {
        @unlink($part); @unlink($part . '-journal');
        throw $e;
    }
}

/**
 * Structure n°1 : tout ce qui était vérifié à chaque requête jusqu'ici (ensure_schema dans bootstrap.php,
 * le bloc du début d'api.php, les colonnes ajoutées dans upload.php). Ces étapes vérifient elles-mêmes ce qui
 * existe déjà : elles amènent n'importe quelle ancienne base au même point.
 *
 * Elles sont répétées jusqu'à ce que la structure ne change plus : sur une base ancienne, un passage reconstruit
 * media_links après y avoir ajouté collection_key/collection_label, qui ne revenaient qu'à la requête suivante
 * (constaté sur la base de juin 2026 : 2 passages nécessaires).
 */
function schema_v1(PDO $pdo): void
{
    $fingerprint = static fn(): string => md5(implode("\n", $pdo->query(
        "SELECT type || ' ' || name || ' ' || coalesce(sql, '') FROM sqlite_master ORDER BY type, name"
    )->fetchAll(PDO::FETCH_COLUMN)));
    for ($pass = 1; $pass <= 5; $pass++) {
        $before = $fingerprint();
        ensure_schema($pdo);
        schema_v1_api_part($pdo);
        if ($fingerprint() === $before) {
            return;
        }
    }
    throw new RuntimeException('la structure de la base ne se stabilise pas après 5 passages');
}

/**
 * Structure n°2 : index sur les deux conjoints d'une famille. Sans eux, la date de mariage de chaque personne
 * listée (person_select) parcourait toutes les familles, deux fois. Tableau de bord mesuré : 606 → 264 ms.
 */
function schema_v2(PDO $pdo): void
{
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_families_partner1 ON families(partner1_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_families_partner2 ON families(partner2_id)');
}

/**
 * Structure n°3 (2026-10-05) : catalogue complet des types d'événements, pour qu'une base neuve (ou importée
 * d'Hérédis, d'un GEDCOM…) propose les mêmes types que la généalogie de référence de Victor. On AJOUTE seulement
 * les types absents (même portée et même balise, ou même libellé) : rien n'est supprimé, désactivé ou réactivé,
 * aucun événement n'est touché. Les libellés restés en anglais (anciens imports MacFamilyTree) sont traduits.
 */
function event_type_catalog(): array
{
    // [portée, slug, libellé, balise, icône, couleur]
    return [
        ['person', 'naissance', 'Naissance', 'BIRT', 'star', '#00cc8f'],
        ['person', 'bapteme', 'Baptême', 'CHR', 'churchBuilding', '#00ccb4'],
        ['person', 'deces', 'Décès', 'DEAT', 'cross', '#111111'],
        ['person', 'inhumation', 'Inhumation', 'BURI', 'grave', '#111111'],
        ['person', 'incineration', 'Incinération', 'CREM', 'diamond', '#0066cc'],
        ['person', 'obseques', 'Obsèques', 'FUNE', 'diamond', '#0066cc'],
        ['person', 'profession', 'Profession', 'OCCU', 'tool', '#0066cc'],
        ['person', 'acte-notoriete', 'Acte de notoriété', 'EVEN', 'diamond', '#0066cc'],
        ['person', 'lieu-de-residence', 'Lieu de résidence', 'RESI', 'house', '#cc4700'],
        ['person', 'domicile', 'Domicile', '', 'house', '#cc8100'],
        ['person', 'recensement', 'Recensement', 'CENS', 'diamond', '#0066cc'],
        ['person', 'adoption', 'Adoption', 'ADOP', 'diamond', '#0066cc'],
        ['person', 'reconnaissance', 'Reconnaissance', '', 'flower', '#00b4cc'],
        ['person', 'jugement-de-naissance', 'Jugement de naissance', '', 'diamondX', '#00aacc'],
        ['person', 'premiere-communion', 'Première communion', 'FCOM', 'diamond', '#0066cc'],
        ['person', 'confirmation', 'Confirmation', 'CONF', 'diamond', '#0066cc'],
        ['person', 'bar-mitzvah', 'Bar Mitzvah', 'BARM', 'diamond', '#0066cc'],
        ['person', 'bas-mitzvah', 'Bas Mitzvah', 'BASM', 'diamond', '#0066cc'],
        ['person', 'circoncision', 'Circoncision', 'CIRC', 'diamond', '#0066cc'],
        ['person', 'ordination', 'Ordination', 'ORDN', 'diamond', '#0066cc'],
        ['person', 'religion', 'Religion', 'RELI', 'diamond', '#0066cc'],
        ['person', 'excommunication', 'Excommunication', 'EXCO', 'diamond', '#0066cc'],
        ['person', 'formation', 'Formation', 'EDUC', 'diamond', '#0066cc'],
        ['person', 'apprentissage', 'Apprentissage', 'APPR', 'diamond', '#0066cc'],
        ['person', 'diplome', 'Diplôme', 'GRAD', 'diamond', '#0066cc'],
        ['person', 'retraite', 'Retraite', 'RETI', 'diamond', '#0066cc'],
        ['person', 'service-militaire', 'Service militaire', 'MISE', 'diamond', '#0066cc'],
        ['person', 'incorporation-militaire', 'Incorporation militaire', 'MIIN', 'diamond', '#0066cc'],
        ['person', 'liberation-militaire', 'Libération du service militaire', 'MIDE', 'diamond', '#0066cc'],
        ['person', 'recompense-militaire', 'Récompense militaire', 'MIAW', 'diamond', '#0066cc'],
        ['person', 'prisonnier-de-guerre', 'Prisonnier de guerre', '', 'chains', '#a000cc'],
        ['person', 'mission', 'Mission', 'MISS', 'diamond', '#0066cc'],
        ['person', 'emigration', 'Émigration', 'EMIG', 'diamond', '#0066cc'],
        ['person', 'immigration', 'Immigration', 'IMMI', 'diamond', '#0066cc'],
        ['person', 'naturalisation', 'Naturalisation', 'NATU', 'diamond', '#0066cc'],
        ['person', 'nationalite', 'Nationalité', 'NATI', 'diamond', '#0066cc'],
        ['person', 'titre-de-noblesse', 'Titre de noblesse', 'NOBI', 'diamond', '#0066cc'],
        ['person', 'surnom', 'Surnom', 'NICK', 'diamond', '#0066cc'],
        ['person', 'maladie', 'Maladie', 'ILL', 'diamond', '#0066cc'],
        ['person', 'fausse-couche', 'Fausse-couche', 'MISC', 'diamond', '#0066cc'],
        ['person', 'testament', 'Testament', 'WILL', 'diamond', '#0066cc'],
        ['person', 'acte', 'Acte', 'DEED', 'circle', '#0066cc'],
        ['person', 'transaction-fonciere', 'Transaction foncière', 'LATR', 'diamond', '#0066cc'],
        ['family', 'mariage', 'Mariage', 'MARR', 'rings', '#7a47db'],
        ['family', 'mariage-civil', 'Mariage civil', 'MRCI', 'diamond', '#0066cc'],
        ['family', 'mariage-religieux', 'Mariage religieux', 'MRRE', 'diamond', '#0066cc'],
        ['family', 'licence-de-mariage', 'Licence de mariage', 'MARL', 'diamond', '#0066cc'],
        ['family', 'publication-des-bans', 'Publication des bans', 'MARB', 'diamond', '#0066cc'],
        ['family', 'contrat-de-mariage', 'Contrat de mariage', 'MARC', 'diamond', '#0066cc'],
        ['family', 'accord-de-mariage', 'Accord de mariage', 'MARS', 'diamond', '#0066cc'],
        ['family', 'fiancailles', 'Fiançailles', 'ENGA', 'diamond', '#0066cc'],
        ['family', 'union-libre', 'Union libre', '_PRS', 'diamond', '#0066cc'],
        ['family', 'separation', 'Séparation', '_SEP', 'diamond', '#0066cc'],
        ['family', 'divorce', 'Divorce', 'DIV', 'diamond', '#cc0014'],
        ['family', 'recensement-famille', 'Recensement', 'CENS', 'diamond', '#0066cc'],
        ['family', 'autre-evenement', 'Autre événement', 'EVEN', 'diamond', '#0066cc'],
    ];
}

function schema_v3(PDO $pdo): void
{
    // Libellés anglais laissés par d'anciens imports → français (seulement le libellé exact, rien d'autre)
    $english = [
        ['family', 'Contract', 'Contrat de mariage'], ['family', 'Partnership', 'Union libre'], ['family', 'Separation', 'Séparation'],
        ['family', 'Settlement', 'Accord de mariage'], ['person', 'Apprenticeship', 'Apprentissage'],
        ['person', 'Land Transaction', 'Transaction foncière'], ['person', 'Military Discharge', 'Libération du service militaire'],
        ['person', 'Military Induction', 'Incorporation militaire'], ['person', 'Récompense Militaire', 'Récompense militaire'],
        ['person', 'surnom', 'Surnom'], ['person', 'Jugement de Naissance', 'Jugement de naissance'],
    ];
    $exists = $pdo->prepare('SELECT count(*) FROM event_types WHERE scope=? AND label=?');
    $rename = $pdo->prepare('UPDATE event_types SET label=? WHERE scope=? AND label=?');
    foreach ($english as [$scope, $from, $to]) {
        $exists->execute([$scope, $to]);
        if ((int) $exists->fetchColumn() === 0) { $rename->execute([$to, $scope, $from]); }
    }

    $known = [];
    foreach ($pdo->query('SELECT scope, label, gedcom_tag, slug FROM event_types') as $t) {
        $known[$t['scope'] . '|label|' . ascii_fold(mb_strtolower(trim((string) $t['label'])))] = true;
        if (trim((string) $t['gedcom_tag']) !== '' && $t['gedcom_tag'] !== 'EVEN') { $known[$t['scope'] . '|tag|' . strtoupper((string) $t['gedcom_tag'])] = true; }
        $known['slug|' . $t['slug']] = true;
    }
    $insert = $pdo->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag,icon,color,is_custom,is_active,is_artistic,custom_fields) VALUES(?,?,?,?,?,?,0,1,0,'')");
    foreach (event_type_catalog() as [$scope, $slug, $label, $tag, $icon, $color]) {
        if (isset($known[$scope . '|label|' . ascii_fold(mb_strtolower($label))])) { continue; }
        if ($tag !== '' && $tag !== 'EVEN' && isset($known[$scope . '|tag|' . $tag])) { continue; }
        $finalSlug = isset($known['slug|' . $slug]) ? $slug . '-' . bin2hex(random_bytes(3)) : $slug;
        $insert->execute([$scope, $finalSlug, $label, $tag, $icon, $color]);
        $known[$scope . '|label|' . ascii_fold(mb_strtolower($label))] = true;
        $known['slug|' . $finalSlug] = true;
    }
}

/**
 * Structure n°4 (2026-10-05) : réglages de l'interface (menus, apparence, tableau de bord, archives enregistrées,
 * liens externes… : clés « genealogie-* » du navigateur) rangés aussi dans la base, pour qu'ils suivent la
 * sauvegarde complète et un autre ordinateur. Voir save_settings (api.php) et le début d'assets/js/app.js.
 */
function schema_v4(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
}

/**
 * Structure n°5 (2026-10-07) : index pour les ~81 000 communes livrées avec l'app.
 *  - places(admin4_code) : recherche de la commune de départ d'une battue (176 s pour « ar » → 0,02 s) ;
 *  - places(name COLLATE NOCASE) : recherche de lieux mal lisibles, qui vérifie pour chaque commune qu'aucun lieu du
 *    même nom n'existe (21 s pour « sa » → 0,09 s) ;
 *  - census_records(place_id) : recensements d'un lieu.
 */
function schema_v5(PDO $pdo): void
{
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_places_admin4 ON places(admin4_code)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_places_name_nocase ON places(name COLLATE NOCASE)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_census_records_place ON census_records(place_id)');
}

/**
 * Structure n°6 (2026-10-08) : objets de famille (et leur transmission), mémoire familiale (recettes, expressions,
 * chansons, surnoms, traditions) avec leurs personnes, photos de ces deux collections, contrôle des liens web.
 */
function schema_v6(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS family_objects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        origin_text TEXT NOT NULL DEFAULT '',
        holder_person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        holder_text TEXT NOT NULL DEFAULT '',
        location_text TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS family_object_transfers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        object_id INTEGER NOT NULL REFERENCES family_objects(id) ON DELETE CASCADE,
        from_person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        from_text TEXT NOT NULL DEFAULT '',
        to_person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        to_text TEXT NOT NULL DEFAULT '',
        date_text TEXT NOT NULL DEFAULT '',
        year INTEGER,
        note TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_object_transfers_object ON family_object_transfers(object_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS family_memories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL DEFAULT 'other',
        title TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL DEFAULT '',
        origin_text TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS family_memory_people (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        memory_id INTEGER NOT NULL REFERENCES family_memories(id) ON DELETE CASCADE,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        role TEXT NOT NULL DEFAULT 'transmitted',
        UNIQUE(memory_id, person_id, role)
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_memory_people_person ON family_memory_people(person_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS family_collection_media (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        collection_type TEXT NOT NULL CHECK(collection_type IN ('family_object','family_memory')),
        collection_id INTEGER NOT NULL,
        media_id INTEGER NOT NULL REFERENCES media(id) ON DELETE CASCADE,
        position INTEGER NOT NULL DEFAULT 0
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_collection_media ON family_collection_media(collection_type, collection_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS link_checks (
        url TEXT PRIMARY KEY,
        status INTEGER,
        final_url TEXT NOT NULL DEFAULT '',
        archive_url TEXT NOT NULL DEFAULT '',
        error TEXT NOT NULL DEFAULT '',
        checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/** Structure n°7 (2026-10-08) : salons et événements de généalogie (forums, congrès, journées portes ouvertes…). */
function schema_v7(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS genealogy_fairs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT '',
        date_start TEXT NOT NULL DEFAULT '',
        date_end TEXT NOT NULL DEFAULT '',
        hours_text TEXT NOT NULL DEFAULT '',
        place_text TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        access_text TEXT NOT NULL DEFAULT '',
        prepare_text TEXT NOT NULL DEFAULT '',
        stands_text TEXT NOT NULL DEFAULT '',
        links TEXT NOT NULL DEFAULT '',
        price_text TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        attended INTEGER NOT NULL DEFAULT 0,
        reminder_id INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_genealogy_fairs_date ON genealogy_fairs(date_start)');
}

/**
 * Structure n°8 (2026-10-09) : branches fermées. Une ascendance (plus d'ancêtres à trouver) ou une descendance (lignée
 * éteinte) déclarée fermée depuis une personne ou un couple, avec un degré de certitude et la raison.
 */
function schema_v8(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS closed_branches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        partner_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        direction TEXT NOT NULL CHECK(direction IN ('ascendance','descendance')),
        certainty TEXT NOT NULL DEFAULT 'likely',
        reason TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(person_id, direction)
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_closed_branches_partner ON closed_branches(partner_id)');
}

/**
 * Structure n°9 (2026-10-10) : départs (voyages, émigration), enfants placés, armoiries, poilus (unités et journaux de
 * marche), circuits « sur les traces de mes ancêtres », inventaire des papiers de famille, cartes anciennes posées sur la
 * carte, recherches enregistrées, prénoms de l'INSEE, inventaires après décès. Les photos de ces fiches vont dans
 * family_collection_media, recréée sans la liste fermée des types (et avec un rôle : liste de passagers, papiers…).
 */
function schema_v9(PDO $pdo): void
{
    foreach (['show_voyage_block', 'show_placement_block', 'show_heraldry_block', 'show_poilu_block'] as $col) {
        $has = (int) $pdo->query("SELECT count(*) FROM pragma_table_info('persons') WHERE name=" . $pdo->quote($col))->fetchColumn();
        if (!$has) { $pdo->exec("ALTER TABLE persons ADD COLUMN {$col} INTEGER NOT NULL DEFAULT 0"); }
    }

    $pdo->exec("CREATE TABLE family_collection_media_v9 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        collection_type TEXT NOT NULL,
        collection_id INTEGER NOT NULL,
        media_id INTEGER NOT NULL REFERENCES media(id) ON DELETE CASCADE,
        position INTEGER NOT NULL DEFAULT 0,
        role TEXT NOT NULL DEFAULT ''
    )");
    $pdo->exec('INSERT INTO family_collection_media_v9(id,collection_type,collection_id,media_id,position) SELECT id,collection_type,collection_id,media_id,position FROM family_collection_media');
    $pdo->exec('DROP TABLE family_collection_media');
    $pdo->exec('ALTER TABLE family_collection_media_v9 RENAME TO family_collection_media');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_collection_media ON family_collection_media(collection_type, collection_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_collection_media_media ON family_collection_media(media_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS person_voyages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        departure_date TEXT NOT NULL DEFAULT '',
        departure_year INTEGER,
        departure_port TEXT NOT NULL DEFAULT '',
        ship_name TEXT NOT NULL DEFAULT '',
        destination TEXT NOT NULL DEFAULT '',
        arrival_date TEXT NOT NULL DEFAULT '',
        arrival_port TEXT NOT NULL DEFAULT '',
        reason TEXT NOT NULL DEFAULT '',
        companions TEXT NOT NULL DEFAULT '',
        passenger_list_ref TEXT NOT NULL DEFAULT '',
        passenger_list_url TEXT NOT NULL DEFAULT '',
        passenger_list_text TEXT NOT NULL DEFAULT '',
        naturalization_date TEXT NOT NULL DEFAULT '',
        naturalization_place TEXT NOT NULL DEFAULT '',
        naturalization_text TEXT NOT NULL DEFAULT '',
        papers_text TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        stopovers TEXT NOT NULL DEFAULT '',
        dep_lat REAL, dep_lon REAL, dest_lat REAL, dest_lon REAL,
        route_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_person_voyages_person ON person_voyages(person_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS child_placements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        kind TEXT NOT NULL DEFAULT 'nourrice',
        institution TEXT NOT NULL DEFAULT '',
        matricule TEXT NOT NULL DEFAULT '',
        start_date TEXT NOT NULL DEFAULT '',
        start_year INTEGER,
        end_date TEXT NOT NULL DEFAULT '',
        end_year INTEGER,
        duration_text TEXT NOT NULL DEFAULT '',
        origin_text TEXT NOT NULL DEFAULT '',
        origin_lat REAL, origin_lon REAL,
        place_text TEXT NOT NULL DEFAULT '',
        lat REAL, lon REAL,
        nurse_name TEXT NOT NULL DEFAULT '',
        nurse_person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        wage_text TEXT NOT NULL DEFAULT '',
        outcome TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_child_placements_person ON child_placements(person_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS coats_of_arms (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        blazon TEXT NOT NULL DEFAULT '',
        motto TEXT NOT NULL DEFAULT '',
        title_of_nobility TEXT NOT NULL DEFAULT '',
        origin_text TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS coat_of_arms_people (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        coat_id INTEGER NOT NULL REFERENCES coats_of_arms(id) ON DELETE CASCADE,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        note TEXT NOT NULL DEFAULT '',
        UNIQUE(coat_id, person_id)
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_coat_people_person ON coat_of_arms_people(person_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS poilu_units (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        unit_name TEXT NOT NULL DEFAULT '',
        date_from TEXT NOT NULL DEFAULT '',
        date_to TEXT NOT NULL DEFAULT '',
        jmo_cote TEXT NOT NULL DEFAULT '',
        jmo_url TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_poilu_units_person ON poilu_units(person_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS poilu_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        event_date TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'autre',
        place_text TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT ''
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_poilu_events_person ON poilu_events(person_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS field_trips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'todo',
        date_start TEXT NOT NULL DEFAULT '',
        date_end TEXT NOT NULL DEFAULT '',
        start_place TEXT NOT NULL DEFAULT '',
        stops_per_day INTEGER NOT NULL DEFAULT 6,
        people_json TEXT NOT NULL DEFAULT '[]',
        notes TEXT NOT NULL DEFAULT '',
        done_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS field_trip_stops (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        trip_id INTEGER NOT NULL REFERENCES field_trips(id) ON DELETE CASCADE,
        day INTEGER NOT NULL DEFAULT 1,
        position INTEGER NOT NULL DEFAULT 0,
        kind TEXT NOT NULL DEFAULT 'autre',
        title TEXT NOT NULL DEFAULT '',
        place_text TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        lat REAL, lon REAL,
        to_photograph TEXT NOT NULL DEFAULT '',
        opening_hours TEXT NOT NULL DEFAULT '',
        people_text TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        done INTEGER NOT NULL DEFAULT 0
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_field_trip_stops_trip ON field_trip_stops(trip_id, day, position)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS family_papers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        class_number TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT '',
        date_text TEXT NOT NULL DEFAULT '',
        storage_location TEXT NOT NULL DEFAULT '',
        holder_text TEXT NOT NULL DEFAULT '',
        condition_text TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        people_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");

    $pdo->exec("CREATE TABLE IF NOT EXISTS old_maps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        year_text TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        media_id INTEGER REFERENCES media(id) ON DELETE SET NULL,
        img_w INTEGER NOT NULL DEFAULT 0,
        img_h INTEGER NOT NULL DEFAULT 0,
        control_points TEXT NOT NULL DEFAULT '[]',
        transform TEXT NOT NULL DEFAULT '',
        markers TEXT NOT NULL DEFAULT '[]',
        opacity INTEGER NOT NULL DEFAULT 70,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");

    $pdo->exec("CREATE TABLE IF NOT EXISTS saved_searches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        criteria TEXT NOT NULL DEFAULT '{}',
        seen_ids TEXT NOT NULL DEFAULT '[]',
        last_count INTEGER NOT NULL DEFAULT 0,
        last_run_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");

    $pdo->exec("CREATE TABLE IF NOT EXISTS insee_prenoms (
        prenom TEXT NOT NULL,
        sexe INTEGER NOT NULL,
        annee INTEGER NOT NULL,
        nombre INTEGER NOT NULL
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_insee_prenoms_prenom ON insee_prenoms(prenom, annee)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS probate_inventories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        date_text TEXT NOT NULL DEFAULT '',
        year INTEGER,
        notary TEXT NOT NULL DEFAULT '',
        place_text TEXT NOT NULL DEFAULT '',
        currency TEXT NOT NULL DEFAULT 'livre',
        reference TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_probate_inventories_person ON probate_inventories(person_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS probate_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        inventory_id INTEGER NOT NULL REFERENCES probate_inventories(id) ON DELETE CASCADE,
        room TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'autre',
        description TEXT NOT NULL DEFAULT '',
        quantity TEXT NOT NULL DEFAULT '',
        value REAL,
        value_text TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_probate_items_inventory ON probate_items(inventory_id, position)');
}

/**
 * Structure n°10 (2026-10-11) : paroisses d'Ancien Régime (rattachement d'un lieu à la paroisse d'à côté), index des noms
 * cités dans les transcriptions (le « cercle » autour des ancêtres), dossier « Scans » surveillé, travail à deux
 * (identifiants communs uid sur les fiches, photo de ce qui a déjà été envoyé, journal des paquets).
 */
function schema_v10(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS place_parishes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        place_id INTEGER REFERENCES places(id) ON DELETE CASCADE,
        place_text TEXT NOT NULL DEFAULT '',
        parish_name TEXT NOT NULL DEFAULT '',
        parish_place_id INTEGER REFERENCES places(id) ON DELETE SET NULL,
        until_year INTEGER NOT NULL DEFAULT 1790,
        from_year INTEGER,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_place_parishes_place ON place_parishes(place_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS cited_names (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        name_key TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT '',
        occupation TEXT NOT NULL DEFAULT '',
        place_text TEXT NOT NULL DEFAULT '',
        year INTEGER,
        date_text TEXT NOT NULL DEFAULT '',
        media_id INTEGER REFERENCES media(id) ON DELETE CASCADE,
        event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
        person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        snippet TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_cited_names_key ON cited_names(name_key)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_cited_names_media ON cited_names(media_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS scan_inbox_files (
        hash TEXT PRIMARY KEY,
        filename TEXT NOT NULL DEFAULT '',
        media_id INTEGER,
        imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");

    foreach (['persons', 'families', 'family_children', 'events', 'places', 'notes'] as $table) {
        $has = (int) $pdo->query("SELECT count(*) FROM pragma_table_info('{$table}') WHERE name='uid'")->fetchColumn();
        if (!$has) { $pdo->exec("ALTER TABLE {$table} ADD COLUMN uid TEXT"); }
        $pdo->exec("CREATE INDEX IF NOT EXISTS idx_{$table}_uid ON {$table}(uid)");
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS sync_snapshot (
        tbl TEXT NOT NULL,
        uid TEXT NOT NULL,
        hash TEXT NOT NULL,
        row_json TEXT NOT NULL,
        PRIMARY KEY (tbl, uid)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sync_packages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        direction TEXT NOT NULL,
        package_uid TEXT NOT NULL DEFAULT '',
        author TEXT NOT NULL DEFAULT '',
        change_count INTEGER NOT NULL DEFAULT 0,
        accepted_count INTEGER NOT NULL DEFAULT 0,
        summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/**
 * Structure n°11 (2026-10-12) : compagnons d'un voyage (avec la naturalisation de chacun), langues parlées (par une
 * personne et sa descendance) et langues des actes et des documents (avec un degré de certitude), demandes d'entraide,
 * citations de sources détaillées (service d'archives, cote, vue, acte…).
 */
function schema_v11(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS voyage_people (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        voyage_id INTEGER NOT NULL REFERENCES person_voyages(id) ON DELETE CASCADE,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        relation TEXT NOT NULL DEFAULT '',
        naturalization_date TEXT NOT NULL DEFAULT '',
        naturalization_place TEXT NOT NULL DEFAULT '',
        naturalization_text TEXT NOT NULL DEFAULT '',
        UNIQUE(voyage_id, person_id)
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_voyage_people_person ON voyage_people(person_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS person_languages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        language TEXT NOT NULL,
        certainty TEXT NOT NULL DEFAULT 'certain',
        to_descendants INTEGER NOT NULL DEFAULT 1,
        note TEXT NOT NULL DEFAULT ''
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_person_languages_person ON person_languages(person_id)');
    $has = (int) $pdo->query("SELECT count(*) FROM pragma_table_info('persons') WHERE name='no_inherited_language'")->fetchColumn();
    if (!$has) { $pdo->exec("ALTER TABLE persons ADD COLUMN no_inherited_language INTEGER NOT NULL DEFAULT 0"); }
    $has = (int) $pdo->query("SELECT count(*) FROM pragma_table_info('persons') WHERE name='show_language_block'")->fetchColumn();
    if (!$has) { $pdo->exec("ALTER TABLE persons ADD COLUMN show_language_block INTEGER NOT NULL DEFAULT 0"); }

    $pdo->exec("CREATE TABLE IF NOT EXISTS record_languages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_type TEXT NOT NULL CHECK(entity_type IN ('event','media')),
        entity_id INTEGER NOT NULL,
        language TEXT NOT NULL,
        certainty TEXT NOT NULL DEFAULT 'certain',
        UNIQUE(entity_type, entity_id, language)
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_record_languages ON record_languages(entity_type, entity_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS help_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER REFERENCES persons(id) ON DELETE CASCADE,
        target TEXT NOT NULL DEFAULT '',
        question TEXT NOT NULL DEFAULT '',
        message TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'draft',
        posted_where TEXT NOT NULL DEFAULT '',
        posted_url TEXT NOT NULL DEFAULT '',
        answer TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");

    $has = (int) $pdo->query("SELECT count(*) FROM pragma_table_info('source_links') WHERE name='citation_json'")->fetchColumn();
    if (!$has) { $pdo->exec("ALTER TABLE source_links ADD COLUMN citation_json TEXT NOT NULL DEFAULT ''"); }
}

/**
 * Structure n°12 (2026-10-13) : parcours de résistant, blocs créés avec l'éditeur de blocs (définitions, fiches,
 * cases par personne), coffre des copies confiées par les cousins, lien courrier → acte demandé.
 */
function schema_v12(PDO $pdo): void
{
    $has = (int) $pdo->query("SELECT count(*) FROM pragma_table_info('persons') WHERE name='show_resistance_block'")->fetchColumn();
    if (!$has) { $pdo->exec("ALTER TABLE persons ADD COLUMN show_resistance_block INTEGER NOT NULL DEFAULT 0"); }
    $pdo->exec("CREATE TABLE IF NOT EXISTS resistance_profiles (
        person_id INTEGER PRIMARY KEY REFERENCES persons(id) ON DELETE CASCADE,
        nom_de_guerre TEXT NOT NULL DEFAULT '',
        network TEXT NOT NULL DEFAULT '',
        movement TEXT NOT NULL DEFAULT '',
        rank TEXT NOT NULL DEFAULT '',
        joined TEXT NOT NULL DEFAULT '',
        left_date TEXT NOT NULL DEFAULT '',
        recognition TEXT NOT NULL DEFAULT '',
        arrested INTEGER NOT NULL DEFAULT 0,
        deported INTEGER NOT NULL DEFAULT 0,
        killed INTEGER NOT NULL DEFAULT 0,
        fate TEXT NOT NULL DEFAULT '',
        file_ref TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS resistance_steps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        date_start TEXT NOT NULL DEFAULT '',
        date_end TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'autre',
        place_text TEXT NOT NULL DEFAULT '',
        lat REAL, lon REAL,
        linked_person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        linked_text TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_resistance_steps_person ON resistance_steps(person_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_resistance_steps_linked ON resistance_steps(linked_person_id)');

    $pdo->exec("CREATE TABLE IF NOT EXISTS custom_block_defs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '🧩',
        description TEXT NOT NULL DEFAULT '',
        fields_json TEXT NOT NULL DEFAULT '[]',
        repeatable INTEGER NOT NULL DEFAULT 1,
        display TEXT NOT NULL DEFAULT 'flag',
        labels INTEGER NOT NULL DEFAULT 1,
        author TEXT NOT NULL DEFAULT '',
        version INTEGER NOT NULL DEFAULT 1,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS custom_block_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        block_id INTEGER NOT NULL REFERENCES custom_block_defs(id) ON DELETE CASCADE,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        data_json TEXT NOT NULL DEFAULT '{}',
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_custom_block_entries ON custom_block_entries(person_id, block_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS custom_block_flags (
        block_id INTEGER NOT NULL REFERENCES custom_block_defs(id) ON DELETE CASCADE,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        PRIMARY KEY (block_id, person_id)
    )");

    $pdo->exec("CREATE TABLE IF NOT EXISTS cousin_vault (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner TEXT NOT NULL DEFAULT '',
        copy_created_at TEXT NOT NULL DEFAULT '',
        received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        filename TEXT NOT NULL DEFAULT '',
        size INTEGER NOT NULL DEFAULT 0,
        note TEXT NOT NULL DEFAULT ''
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cousin_vault_sent (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cousin TEXT NOT NULL DEFAULT '',
        sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        size INTEGER NOT NULL DEFAULT 0,
        with_media INTEGER NOT NULL DEFAULT 0
    )");
    $has = (int) $pdo->query("SELECT count(*) FROM pragma_table_info('courriers') WHERE name='event_id'")->fetchColumn();
    if (!$has) { try { $pdo->exec("ALTER TABLE courriers ADD COLUMN event_id INTEGER"); } catch (Throwable $_) {} }
}

/** Bloc déplacé tel quel depuis le début d'api.php (il y tournait à chaque requête). */
function schema_v1_api_part(PDO $pdo): void
{
    // Ensure event_witnesses table exists (additive migration)
    $pdo->exec("CREATE TABLE IF NOT EXISTS event_witnesses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id INTEGER NOT NULL,
        person_id INTEGER NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");

    // Additive migration : fichier des personnes décédées de l'INSEE (import CSV + recherche dédiée)
    $pdo->exec("CREATE TABLE IF NOT EXISTS insee_deces (
        id                  INTEGER PRIMARY KEY AUTOINCREMENT,
        nom                 TEXT NOT NULL DEFAULT '',
        prenom              TEXT NOT NULL DEFAULT '',
        prenoms             TEXT NOT NULL DEFAULT '',
        sexe                TEXT NOT NULL DEFAULT '',
        date_naissance      TEXT NOT NULL DEFAULT '',
        annee_naissance     INTEGER,
        code_lieu_naissance TEXT NOT NULL DEFAULT '',
        commune_naissance   TEXT NOT NULL DEFAULT '',
        pays_naissance      TEXT NOT NULL DEFAULT '',
        date_deces          TEXT NOT NULL DEFAULT '',
        annee_deces         INTEGER,
        code_lieu_deces     TEXT NOT NULL DEFAULT '',
        commune_deces       TEXT NOT NULL DEFAULT '',
        numero_acte_deces   TEXT NOT NULL DEFAULT '',
        source_file         TEXT NOT NULL DEFAULT '',
        source_import_id    INTEGER,
        created_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_insee_deces_nom ON insee_deces(nom)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_insee_deces_prenom ON insee_deces(prenom)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_insee_deces_annee_naissance ON insee_deces(annee_naissance)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_insee_deces_annee_deces ON insee_deces(annee_deces)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_insee_deces_code_naissance ON insee_deces(code_lieu_naissance)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_insee_deces_code_deces ON insee_deces(code_lieu_deces)");
    // Journal des imports CSV successifs : permet d'afficher le nombre total de personnes dans la base
    // et jusqu'à quelle année/mois les données sont à jour.
    $pdo->exec("CREATE TABLE IF NOT EXISTS insee_deces_imports (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        filename         TEXT NOT NULL DEFAULT '',
        row_count        INTEGER NOT NULL DEFAULT 0,
        inserted_count   INTEGER NOT NULL DEFAULT 0,
        max_annee_deces  INTEGER,
        imported_at      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    // Additive migration : empreinte du fichier importé (protection anti double-import) et année
    // de décès la plus ancienne couverte par cet import, pour pouvoir afficher la plage complète
    // (de quand à quand) des données présentes en base.
    try { $pdo->exec("ALTER TABLE insee_deces_imports ADD COLUMN file_hash TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE insee_deces_imports ADD COLUMN min_annee_deces INTEGER"); } catch (Throwable $_) {}
    $inseeColumns = array_column($pdo->query("PRAGMA table_info(insee_deces)")->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('source_import_id', $inseeColumns, true)) {
        $pdo->exec("ALTER TABLE insee_deces ADD COLUMN source_import_id INTEGER");
    }
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_insee_deces_imports_hash ON insee_deces_imports(file_hash)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_insee_deces_source_file ON insee_deces(source_file)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_insee_deces_source_import ON insee_deces(source_import_id)");

    // Additive migration: ancien nom/pays du lieu sur les événements
    try { $pdo->exec("ALTER TABLE events ADD COLUMN date_calendar TEXT NOT NULL DEFAULT 'gregorian'"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE events ADD COLUMN date_converted TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE events ADD COLUMN date_alternative TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE events ADD COLUMN former_place_name TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE events ADD COLUMN former_country TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Additive migration: informations complémentaires (distinctes de la description et de l'adresse)
    try { $pdo->exec("ALTER TABLE events ADD COLUMN extra_info TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Additive migration: coordonnées GPS précises sur l'événement (rue, hameau…)
    try { $pdo->exec("ALTER TABLE events ADD COLUMN precise_lat REAL"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE events ADD COLUMN precise_lon REAL"); } catch (Throwable $_) {}
    // Additive migration: prénom et nom relevés dans l'acte (variante nominale pour l'événement)
    try { $pdo->exec("ALTER TABLE events ADD COLUMN first_name TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE events ADD COLUMN last_name TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Additive migration: prénom relevé séparé dans les membres de recensement
    try { $pdo->exec("ALTER TABLE census_members ADD COLUMN first_name TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Additive migration: hors généalogie (individu utile pour une enquête mais pas dans ma lignée)
    try { $pdo->exec("ALTER TABLE persons ADD COLUMN outside_genealogy INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    // Additive migration: bloc militaire (activé par défaut chez les hommes, optionnel chez les femmes)
    try { $pdo->exec("ALTER TABLE persons ADD COLUMN show_military_block INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE persons ADD COLUMN military_data TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Additive migration: artiste (photographie, peinture, littérature, cinéma, sculpture, théâtre, poésie, vidéo, arts plastiques, danse, scène)
    try { $pdo->exec("ALTER TABLE persons ADD COLUMN is_artist INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE persons ADD COLUMN artist_discipline TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE persons ADD COLUMN artist_events_display TEXT NOT NULL DEFAULT 'events'"); } catch (Throwable $_) {}
    // Additive migration: is_artistic sur event_types (flag pour les types liés à une pratique artistique)
    try { $pdo->exec("ALTER TABLE event_types ADD COLUMN is_artistic INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    // Additive migration: liste des champs spécifiques à une œuvre pour ce type d'événement (JSON, ex: ["Dimensions","Technique"])
    try { $pdo->exec("ALTER TABLE event_types ADD COLUMN custom_fields TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Additive migration: valeurs saisies pour les champs spécifiques d'une œuvre, sur l'événement (JSON, ex: {"Dimensions":"60x80cm"})
    try { $pdo->exec("ALTER TABLE events ADD COLUMN work_fields TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Niveau de confiance et justification sur le fait lui-même, indépendamment du média.
    try { $pdo->exec("ALTER TABLE events ADD COLUMN fact_confidence TEXT NOT NULL DEFAULT 'unknown'"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE events ADD COLUMN confidence_origin TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE events ADD COLUMN confidence_media_id INTEGER"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE media ADD COLUMN postcard_group TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE media ADD COLUMN postcard_side TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Un ensemble est rattaché à un contexte (événement ou fiche), jamais au média seul :
    // le même fichier peut donc être rangé différemment ailleurs dans la généalogie.
    try { $pdo->exec("ALTER TABLE media_links ADD COLUMN collection_key TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE media_links ADD COLUMN collection_label TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Migration unique des anciens lots d'images déjà associés à un même événement.
    // Elle ne touche ni aux fichiers ni aux autres rattachements éventuels du média.
    $pdo->exec("CREATE TABLE IF NOT EXISTS app_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $legacyEventCollectionsApplied = $pdo->prepare("SELECT 1 FROM app_migrations WHERE name=?");
    $legacyEventCollectionsApplied->execute(['event_media_collections_v1']);
    $legacyEventCollectionsDone = $legacyEventCollectionsApplied->fetchColumn(); $legacyEventCollectionsApplied->closeCursor();
    if (!$legacyEventCollectionsDone) {
        $legacyEvents = $pdo->query("SELECT entity_id FROM media_links WHERE entity_type='event' AND collection_key='' GROUP BY entity_id HAVING count(*) > 1")->fetchAll(PDO::FETCH_COLUMN);
        $assignLegacyCollection = $pdo->prepare("UPDATE media_links SET collection_key=?, collection_label=? WHERE entity_type='event' AND entity_id=? AND collection_key=''");
        $tx = migration_tx_begin($pdo);
        try {
            foreach ($legacyEvents as $legacyEventId) {
                $assignLegacyCollection->execute(['event-'.(int)$legacyEventId.'-legacy', 'Documents de l’événement', (int)$legacyEventId]);
            }
            $pdo->prepare("INSERT INTO app_migrations(name) VALUES(?)")->execute(['event_media_collections_v1']);
            migration_tx_commit($pdo, $tx);
        } catch (Throwable $e) {
            migration_tx_rollback($pdo, $tx);
            throw $e;
        }
    }
    // Additive migration: bloc "Correspondance" (lettres, cartes postales, télégrammes…) sur la fiche personne.
    // Un média devient une correspondance dès que correspondence_type n'est pas vide ; correspondent_name
    // sert à classer les correspondances par personne (expéditeur/destinataire), sans imposer de lien avec
    // une fiche généalogique. Le rattachement à un événement (ex: 1re Guerre mondiale) réutilise le mécanisme
    // générique media_links existant (entity_type='event'), déjà exposé dans la visionneuse de médias.
    try { $pdo->exec("ALTER TABLE media ADD COLUMN correspondence_type TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE media ADD COLUMN correspondent_name TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Additive migration: liste JSON des destinataires/expéditeurs d'une correspondance (plusieurs personnes possibles),
    // ex: [{"id":12,"name":"Jean Dupont"},{"id":0,"name":"Nom libre non retrouvé dans l'arbre"}]. correspondent_name
    // reste alimenté (liste des noms séparés par des virgules) pour compatibilité et tri existants.
    try { $pdo->exec("ALTER TABLE media ADD COLUMN correspondent_json TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE media ADD COLUMN correspondence_reply_to_media_id INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE media ADD COLUMN media_subject_type TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Additive migration: calendrier utilisé pour la date du média (grégorien par défaut), comme pour les événements
    try { $pdo->exec("ALTER TABLE media ADD COLUMN date_calendar TEXT NOT NULL DEFAULT 'gregorian'"); } catch (Throwable $_) {}
    // Additive migration: identification de personnes sur les médias (zones rectangulaires)
    $pdo->exec("CREATE TABLE IF NOT EXISTS media_tags (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        media_id   INTEGER NOT NULL,
        person_id  INTEGER NOT NULL,
        x          REAL    NOT NULL DEFAULT 0,
        y          REAL    NOT NULL DEFAULT 0,
        w          REAL    NOT NULL DEFAULT 0,
        h          REAL    NOT NULL DEFAULT 0,
        confidence TEXT    NOT NULL DEFAULT 'certain' CHECK(confidence IN ('certain','probable','possible','uncertain')),
        note       TEXT    NOT NULL DEFAULT '',
        created_at TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    try { $pdo->exec("ALTER TABLE media_tags ADD COLUMN tag_type TEXT NOT NULL DEFAULT 'person'"); } catch (Throwable $_) {}
    // Additive migration: dossiers (et sous-dossiers) pour ranger les médias évalués d'une enquête
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_media_folders (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        investigation_id INTEGER NOT NULL,
        parent_id       INTEGER,
        name            TEXT    NOT NULL DEFAULT 'Dossier',
        created_at      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    // Table des personnes liées à une enquête (principales ou secondaires)
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_persons (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        investigation_id INTEGER NOT NULL,
        person_id       INTEGER NOT NULL,
        role            TEXT    NOT NULL DEFAULT 'secondary' CHECK(role IN ('primary','secondary')),
        created_at      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(investigation_id, person_id)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS battue_persons (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        battue_id       INTEGER NOT NULL,
        person_id       INTEGER NOT NULL,
        role            TEXT    NOT NULL DEFAULT 'primary' CHECK(role IN ('primary','secondary')),
        created_at      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(battue_id, person_id)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_battues (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        investigation_id  INTEGER NOT NULL,
        battue_id         INTEGER NOT NULL,
        created_at        TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(investigation_id, battue_id)
    )");
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN reminder_due_at TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN reminder_mode TEXT NOT NULL DEFAULT 'none'"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN reminder_done INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN reminder_done_at TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN linked_event_id INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN linked_event_label TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE investigation_items ADD COLUMN archive_digest_id INTEGER"); } catch (Throwable $_) {}
    $pdo->exec("CREATE TABLE IF NOT EXISTS standalone_reminders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        reminder_mode TEXT NOT NULL DEFAULT 'on' CHECK(reminder_mode IN ('on','before','after')),
        reminder_due_at TEXT NOT NULL DEFAULT '',
        reminder_done INTEGER NOT NULL DEFAULT 0,
        reminder_done_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    try { $pdo->exec("ALTER TABLE standalone_reminders ADD COLUMN reminder_category TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    // Additive: fiches en ligne rattachées à une personne (ex. Geneanet, Filae…) avec vérification
    // champ par champ (exact / inexact / incomplet / approximatif / inconnu) + commentaire libre.
    $pdo->exec("CREATE TABLE IF NOT EXISTS person_online_sheets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL,
        label TEXT NOT NULL DEFAULT '',
        site TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        checks_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS research_budget (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'autre',
        amount REAL NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'EUR',
        expense_date TEXT NOT NULL DEFAULT '',
        renewal_date TEXT NOT NULL DEFAULT '',
        vendor TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS courriers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        organisme TEXT NOT NULL DEFAULT 'mairie',
        destinataire TEXT NOT NULL DEFAULT '',
        objet TEXT NOT NULL DEFAULT '',
        date_envoi TEXT NOT NULL DEFAULT '',
        statut TEXT NOT NULL DEFAULT 'envoye',
        relance_delai_jours INTEGER NOT NULL DEFAULT 30,
        relance_date TEXT NOT NULL DEFAULT '',
        fait INTEGER NOT NULL DEFAULT 0,
        fait_type TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    // Carnet d'adresses autonome : les vivants n'ont pas à être créés dans l'arbre
    // pour organiser une réunion familiale ou conserver un contact.
    $pdo->exec("CREATE TABLE IF NOT EXISTS living_contacts (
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
    )");
    try { $pdo->exec("ALTER TABLE living_contacts ADD COLUMN person_id INTEGER"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE living_contacts ADD COLUMN phone_mobile TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE living_contacts ADD COLUMN phone_landline TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    $pdo->exec("UPDATE living_contacts SET phone_mobile=phone WHERE phone_mobile='' AND phone<>''");
    // Détails structurés du bordereau de commande de copies, conservés avec le courrier.
    try { $pdo->exec("ALTER TABLE courriers ADD COLUMN copy_order_json TEXT NOT NULL DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE battue_search_items ADD COLUMN register TEXT DEFAULT ''"); } catch (Throwable $_) {}
    try { $pdo->exec("ALTER TABLE battue_search_items ADD COLUMN archive_digest_id INTEGER"); } catch (Throwable $_) {}
    // Additive migration: classement d'un média évalué dans un dossier (NULL = à la racine de l'enquête)
    try { $pdo->exec("ALTER TABLE investigation_media ADD COLUMN folder_id INTEGER"); } catch (Throwable $_) {}
    // Additive migration: colonne traçant les liens media_links créés automatiquement par une identification
    try { $pdo->exec("ALTER TABLE media_links ADD COLUMN media_tag_id INTEGER"); } catch (Throwable $_) {}
    // Additive migration: étendre la contrainte CHECK de media_links pour accepter entity_type='military'.
    // SQLite ne supporte pas ALTER TABLE … MODIFY CONSTRAINT, on recrée donc la table si la contrainte est encore restrictive.
    // On utilise les méthodes PDO (pas BEGIN/COMMIT en SQL brut) pour éviter toute transaction imbriquée.
    try {
        $mlDdl = $pdo->query("SELECT sql FROM sqlite_master WHERE type='table' AND name='media_links'")->fetchColumn();
        if ($mlDdl !== false && str_contains((string)$mlDdl, "'census'") && !str_contains((string)$mlDdl, "'military'")) {
            $pdo->exec("PRAGMA foreign_keys=OFF");
            $tx = migration_tx_begin($pdo);
            $pdo->exec("CREATE TABLE IF NOT EXISTS media_links_new (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                source_id INTEGER,
                media_id  INTEGER NOT NULL,
                entity_type TEXT NOT NULL CHECK(entity_type IN ('person','family','event','source','census','military','battue_item')),
                entity_id INTEGER NOT NULL,
                position  INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )");
            $mlCols = array_column($pdo->query("PRAGMA table_info(media_links)")->fetchAll(PDO::FETCH_ASSOC), 'name');
            if (in_array('created_at', $mlCols, true)) {
                $pdo->exec("INSERT INTO media_links_new SELECT id,source_id,media_id,entity_type,entity_id,position,created_at FROM media_links");
            } else {
                $pdo->exec("INSERT INTO media_links_new(id,source_id,media_id,entity_type,entity_id,position) SELECT id,source_id,media_id,entity_type,entity_id,position FROM media_links");
            }
            $pdo->exec("DROP TABLE media_links");
            $pdo->exec("ALTER TABLE media_links_new RENAME TO media_links");
            migration_tx_commit($pdo, $tx);
            $pdo->exec("PRAGMA foreign_keys=ON");
        }
    } catch (Throwable $_) { migration_tx_rollback($pdo, $tx); }
    try {
        $mlDdl = $pdo->query("SELECT sql FROM sqlite_master WHERE type='table' AND name='media_links'")->fetchColumn();
        if ($mlDdl !== false && !str_contains((string)$mlDdl, "'battue_item'")) {
            $pdo->exec("PRAGMA foreign_keys=OFF");
            $tx = migration_tx_begin($pdo);
            $mlCols = array_column($pdo->query("PRAGMA table_info(media_links)")->fetchAll(PDO::FETCH_ASSOC), 'name');
            $pdo->exec("CREATE TABLE media_links_new (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                source_id INTEGER,
                media_id  INTEGER NOT NULL,
                entity_type TEXT NOT NULL CHECK(entity_type IN ('person','family','event','source','census','military','battue_item')),
                entity_id INTEGER NOT NULL,
                position  INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                media_tag_id INTEGER
            )");
            $copy = array_values(array_filter(['id','source_id','media_id','entity_type','entity_id','position','created_at','media_tag_id'], static fn($col) => in_array($col, $mlCols, true)));
            $colList = implode(',', $copy);
            $pdo->exec("INSERT INTO media_links_new($colList) SELECT $colList FROM media_links");
            $pdo->exec("DROP TABLE media_links");
            $pdo->exec("ALTER TABLE media_links_new RENAME TO media_links");
            migration_tx_commit($pdo, $tx);
            $pdo->exec("PRAGMA foreign_keys=ON");
        }
    } catch (Throwable $_) { migration_tx_rollback($pdo, $tx); }
    // Additive migration: module Cimetière — une sépulture peut accueillir plusieurs personnes
    // (tombe familiale), et reste consultable même si elle n'existe plus (grave_exists=0).
    $pdo->exec("CREATE TABLE IF NOT EXISTS graves (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cemetery_name TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        plan_ref TEXT NOT NULL DEFAULT '',
        gps_lat REAL,
        gps_lon REAL,
        condition_state TEXT NOT NULL DEFAULT 'inconnu' CHECK(condition_state IN ('bon','moyen','mauvais','a_restaurer','disparu','inconnu')),
        grave_exists INTEGER NOT NULL DEFAULT 1,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS grave_persons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        grave_id INTEGER NOT NULL,
        person_id INTEGER NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(grave_id, person_id)
    )");
    // Dictionnaire personnel : vocabulaire de recherche propre à chaque généalogie.
    $pdo->exec("CREATE TABLE IF NOT EXISTS personal_dictionary_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        term TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'autre',
        definition TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_personal_dictionary_term ON personal_dictionary_entries(term COLLATE NOCASE)");
    // Additive migration: étendre la contrainte CHECK de media_links pour accepter entity_type='grave'
    // (photos datées de la sépulture). Même procédure de recréation de table que pour 'military'/'battue_item'.
    try {
        $mlDdl = $pdo->query("SELECT sql FROM sqlite_master WHERE type='table' AND name='media_links'")->fetchColumn();
        if ($mlDdl !== false && !str_contains((string)$mlDdl, "'grave'")) {
            $pdo->exec("PRAGMA foreign_keys=OFF");
            $tx = migration_tx_begin($pdo);
            $mlCols = array_column($pdo->query("PRAGMA table_info(media_links)")->fetchAll(PDO::FETCH_ASSOC), 'name');
            $pdo->exec("CREATE TABLE media_links_new (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                source_id INTEGER,
                media_id  INTEGER NOT NULL,
                entity_type TEXT NOT NULL CHECK(entity_type IN ('person','family','event','source','census','military','battue_item','grave')),
                entity_id INTEGER NOT NULL,
                position  INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                media_tag_id INTEGER
            )");
            $copy = array_values(array_filter(['id','source_id','media_id','entity_type','entity_id','position','created_at','media_tag_id'], static fn($col) => in_array($col, $mlCols, true)));
            $colList = implode(',', $copy);
            $pdo->exec("INSERT INTO media_links_new($colList) SELECT $colList FROM media_links");
            $pdo->exec("DROP TABLE media_links");
            $pdo->exec("ALTER TABLE media_links_new RENAME TO media_links");
            migration_tx_commit($pdo, $tx);
            $pdo->exec("PRAGMA foreign_keys=ON");
        }
    } catch (Throwable $_) { migration_tx_rollback($pdo, $tx); }

    // Seed des types d'événements généalogiques de base : évite une base neuve vide si la DB est supprimée.
    $defaultEventTypes = [
        ['person','birth','Naissance','BIRT','star','#00c896'],
        ['person','baptism','Baptême','CHR','water','#00a6c8'],
        ['family','marriage','Mariage','MARR','rings','#7c3aed'],
        ['family','divorce','Divorce','DIV','split','#c2410c'],
        ['person','death','Décès','DEAT','cross','#111111'],
        ['person','burial','Inhumation','BURI','cross','#3f3f46'],
        ['person','residence','Lieu de résidence','RESI','home','#2f80ed'],
        ['person','occupation','Profession','OCCU','briefcase','#1f8a70'],
        ['person','census','Recensement','CENS','list','#6b7280'],
        ['person','nationality','Nationalité','NATI','flag','#b45309'],
        ['person','mission','Mission','EVEN','diamond','#0066cc'],
    ];
    $defaultCheck = $pdo->prepare("SELECT id FROM event_types WHERE scope=? AND (slug=? OR label=? COLLATE NOCASE) LIMIT 1");
    $defaultInsert = $pdo->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag,icon,color,is_custom,is_active,is_artistic,custom_fields) VALUES(?,?,?,?,?,?,0,1,0,'')");
    foreach ($defaultEventTypes as [$scope, $slug, $label, $gedcom, $icon, $color]) {
        $defaultCheck->execute([$scope, $slug, $label]);
        if (!$defaultCheck->fetchColumn()) {
            $defaultInsert->execute([$scope, $slug, $label, $gedcom, $icon, $color]);
        }
    }

    // Insertion des types d'événements artistiques prédéfinis (une seule fois, idempotent par slug)
    // Chaque type correspond à une nature d'œuvre précise : les champs ne s'appliquent qu'à ce type
    // (ex. "Dimensions" pour une peinture/sculpture, "Durée" pour un film/vidéo, jamais l'inverse).
    $artisticTypes = [
        ['photographe',   'Photographie (œuvre)',        'camera',    '#5c3d99', ['Sujet','Technique','Format','Dimensions','Lieu de conservation']],
        ['peinture',      'Peinture (œuvre)',             'art',       '#8b4513', ['Technique','Dimensions','Matière','Lieu de conservation','Numéro de catalogue']],
        ['livre',         'Livre (publication)',          'pen',       '#1a5276', ['Éditeur','Nombre de pages','Genre','ISBN']],
        ['film',          'Film (réalisation)',           'movie',     '#1b4f72', ['Genre','Durée (minutes)','Producteur','Prix / récompenses']],
        ['sculpture',     'Sculpture (œuvre)',            'chisel',    '#7e5109', ['Matière','Dimensions','Lieu de conservation','Technique','Numéro de catalogue']],
        ['theatre',       'Théâtre (pièce)',              'mask',      '#922b21', ['Genre','Mise en scène','Lieu de création','Nombre de représentations']],
        ['poeme',         'Poème (publication)',          'pen',       '#4a235a', ['Recueil','Éditeur','Forme poétique','Nombre de vers']],
        ['video',         'Vidéo (œuvre)',                'play',      '#0b5345', ['Durée (minutes)','Format','Diffusion','Plateforme']],
        ['plastique',     'Arts plastiques (œuvre)',      'shape',     '#154360', ['Technique','Matériaux','Dimensions','Lieu d\'exposition','Numéro de catalogue']],
        ['danse',         'Danse (spectacle)',            'music',     '#880e4f', ['Compagnie','Chorégraphe','Lieu','Nombre de représentations']],
        ['scene',         'Scène / spectacle (rôle)',     'star',      '#4e342e', ['Titre du spectacle','Rôle','Metteur en scène','Lieu','Durée']],
    ];
    $stmtCheck = $pdo->prepare("SELECT id,custom_fields FROM event_types WHERE slug LIKE ? LIMIT 1");
    $stmtIns   = $pdo->prepare("INSERT INTO event_types(scope,slug,label,icon,color,is_custom,is_active,is_artistic,custom_fields) VALUES('person',?,?,?,?,1,1,1,?)");
    $stmtFillFields = $pdo->prepare("UPDATE event_types SET custom_fields=? WHERE id=?");
    foreach ($artisticTypes as [$slugBase, $label, $icon, $color, $customFields]) {
        $slugPattern = 'artistic-' . $slugBase . '%';
        $stmtCheck->execute([$slugPattern]);
        $existing = $stmtCheck->fetch();
        if (!$existing) {
            $slug = 'artistic-' . $slugBase . '-' . bin2hex(random_bytes(3));
            $stmtIns->execute([$slug, $label, $icon, $color, json_encode($customFields, JSON_UNESCAPED_UNICODE)]);
        } elseif (trim((string)($existing['custom_fields'] ?? '')) === '') {
            // Types déjà créés avant l'ajout de la colonne custom_fields : on complète une seule fois.
            $stmtFillFields->execute([json_encode($customFields, JSON_UNESCAPED_UNICODE), $existing['id']]);
        }
    }
    // Libère les curseurs des requêtes préparées ci-dessus : tant qu'une requête SQLite reste « en cours »
    // sur la connexion, VACUUM INTO / wal_checkpoint (sauvegarde, export, clone…) échouent avec
    // « database table is locked ».
    foreach ([$legacyEventCollectionsApplied ?? null, $defaultCheck ?? null, $defaultInsert ?? null, $stmtCheck, $stmtIns, $stmtFillFields] as $releasedStatement) {
        if ($releasedStatement instanceof PDOStatement) {
            $releasedStatement->closeCursor();
        }
    }
    unset($releasedStatement);
}

/** n°13 : fiche d'un village (église, paroisse, populations relevées, notes) — Listes → Fiche d'un village. */
function schema_v13(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS village_profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        place_key TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL DEFAULT '',
        church TEXT NOT NULL DEFAULT '',
        patron_saint TEXT NOT NULL DEFAULT '',
        diocese TEXT NOT NULL DEFAULT '',
        populations_json TEXT NOT NULL DEFAULT '[]',
        notes TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/** n°14 : « Mort pour la France » enregistré sur la fiche ; étapes de circuit préparées par l'app (refaites) ou ajoutées à la main (gardées). */
function schema_v14(PDO $pdo): void
{
    $has = static fn(string $t, string $c): bool => (bool) $pdo->query("SELECT count(*) FROM pragma_table_info('{$t}') WHERE name=" . $pdo->quote($c))->fetchColumn();
    if (!$has('persons', 'mort_pour_la_france')) { $pdo->exec("ALTER TABLE persons ADD COLUMN mort_pour_la_france TEXT NOT NULL DEFAULT 'unknown'"); }
    if (!$has('field_trip_stops', 'auto')) { $pdo->exec('ALTER TABLE field_trip_stops ADD COLUMN auto INTEGER NOT NULL DEFAULT 0'); }
}

/** n°9 interrompue entre la copie et le renommage : on repart d'un état propre (la migration se relance ensuite). */
function migration_v9_recover(PDO $pdo): void
{
    $exists = static fn(string $t): bool => (bool) $pdo->query("SELECT count(*) FROM sqlite_master WHERE type='table' AND name=" . $pdo->quote($t))->fetchColumn();
    if (!$exists('family_collection_media_v9')) { return; }
    if ($exists('family_collection_media')) { $pdo->exec('DROP TABLE family_collection_media_v9'); }
    else { $pdo->exec('ALTER TABLE family_collection_media_v9 RENAME TO family_collection_media'); }
}

/** n°15 : « Mes listes » (Réglages) — listes faites sur mesure : critères, colonnes, colonnes à remplir soi-même. */
function schema_v15(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS custom_lists (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '📋',
        description TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'persons',
        definition_json TEXT NOT NULL DEFAULT '{}',
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS custom_list_rows (
        list_id INTEGER NOT NULL REFERENCES custom_lists(id) ON DELETE CASCADE,
        row_key TEXT NOT NULL,
        included INTEGER NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL DEFAULT '{}',
        PRIMARY KEY (list_id, row_key)
    )");
}


/** Retouche des photos (l'original est gardé) et musée de famille en 3D (pièce d'archives). */
function schema_v16(PDO $pdo): void
{
    // Photo retouchée : l'original est rangé dans media/originaux/ pour pouvoir y revenir
    $pdo->exec("CREATE TABLE IF NOT EXISTS media_originals (
        media_id INTEGER PRIMARY KEY REFERENCES media(id) ON DELETE CASCADE,
        filename TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS museums (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        subtitle TEXT NOT NULL DEFAULT '',
        intro TEXT NOT NULL DEFAULT '',
        author TEXT NOT NULL DEFAULT '',
        imported INTEGER NOT NULL DEFAULT 0,
        settings_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS museum_rooms (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        museum_id INTEGER NOT NULL REFERENCES museums(id) ON DELETE CASCADE,
        position INTEGER NOT NULL DEFAULT 0,
        name TEXT NOT NULL DEFAULT '',
        intro TEXT NOT NULL DEFAULT '',
        audio_file TEXT NOT NULL DEFAULT '',
        settings_json TEXT NOT NULL DEFAULT '{}'
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_museum_rooms ON museum_rooms(museum_id, position)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS museum_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_id INTEGER NOT NULL REFERENCES museum_rooms(id) ON DELETE CASCADE,
        position INTEGER NOT NULL DEFAULT 0,
        wall TEXT NOT NULL DEFAULT 'back',
        kind TEXT NOT NULL DEFAULT 'photo',
        media_id INTEGER REFERENCES media(id) ON DELETE SET NULL,
        object_id INTEGER REFERENCES family_objects(id) ON DELETE SET NULL,
        person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        file TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        cartel TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        audio_file TEXT NOT NULL DEFAULT '',
        in_tour INTEGER NOT NULL DEFAULT 1,
        settings_json TEXT NOT NULL DEFAULT '{}'
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_museum_items ON museum_items(room_id, position)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS museum_guestbook (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        museum_id INTEGER NOT NULL REFERENCES museums(id) ON DELETE CASCADE,
        name TEXT NOT NULL DEFAULT '',
        message TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/**
 * Versions d'une photo : l'original est toujours gardé, chaque retouche est une version de plus, et on choisit celle
 * qui s'affiche (media.filename). Tous les fichiers restent dans media/ ; les originaux mis de côté par la
 * structure n°16 (media/originaux/) y reviennent.
 */
function schema_v17(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS media_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        media_id INTEGER NOT NULL REFERENCES media(id) ON DELETE CASCADE,
        filename TEXT NOT NULL,
        label TEXT NOT NULL DEFAULT '',
        is_original INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(media_id, filename)
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_media_versions ON media_versions(media_id)');
    $hasOld = (bool) $pdo->query("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='media_originals'")->fetchColumn();
    if (!$hasOld) { return; }
    $rows = $pdo->query('SELECT o.media_id, o.filename AS original, o.created_at, m.filename AS current FROM media_originals o JOIN media m ON m.id=o.media_id')->fetchAll();
    $ins = $pdo->prepare('INSERT OR IGNORE INTO media_versions(media_id, filename, label, is_original, created_at) VALUES(?,?,?,?,?)');
    foreach ($rows as $r) {
        $name = basename((string) $r['original']);
        $from = MEDIA_DIR . '/originaux/' . $name;
        if (is_file($from)) {
            if (is_file(MEDIA_DIR . '/' . $name)) { $name = bin2hex(random_bytes(4)) . '_' . $name; }
            if (!@rename($from, MEDIA_DIR . '/' . $name)) { error_log('[migration 17] original non déplacé : ' . $from); continue; }
        } elseif (!is_file(MEDIA_DIR . '/' . $name)) { error_log('[migration 17] original introuvable : ' . $name); continue; }
        $ins->execute([(int) $r['media_id'], $name, 'Original', 1, (string) $r['created_at']]);
        $ins->execute([(int) $r['media_id'], basename((string) $r['current']), 'Retouche', 0, (string) $r['created_at']]);
        // seulement ce qui a été repris : un original qui n'a pas pu bouger reste noté (et dans media/originaux/)
        $pdo->prepare('DELETE FROM media_originals WHERE media_id=?')->execute([(int) $r['media_id']]);
    }
}

/** Fiche d'un village : d'où viennent les chiffres de population (page Wikipédia récupérée). */
function schema_v18(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(village_profiles)')->fetchAll(), 'name');
    if (!in_array('population_source', $cols, true)) { $pdo->exec("ALTER TABLE village_profiles ADD COLUMN population_source TEXT NOT NULL DEFAULT ''"); }
}

/** n°19 : cartes d'électeur (bloc à cocher sur la fiche) et dates où la personne a voté. */
function schema_v19(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(), 'name');
    if (!in_array('show_voter_block', $cols, true)) { $pdo->exec('ALTER TABLE persons ADD COLUMN show_voter_block INTEGER NOT NULL DEFAULT 0'); }
    $pdo->exec("CREATE TABLE IF NOT EXISTS voter_cards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        commune TEXT NOT NULL DEFAULT '',
        lat REAL, lon REAL,
        country TEXT NOT NULL DEFAULT '',
        issued TEXT NOT NULL DEFAULT '',
        valid_from TEXT NOT NULL DEFAULT '',
        valid_to TEXT NOT NULL DEFAULT '',
        card_number TEXT NOT NULL DEFAULT '',
        list_number TEXT NOT NULL DEFAULT '',
        bureau TEXT NOT NULL DEFAULT '',
        bureau_address TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        written_name TEXT NOT NULL DEFAULT '',
        written_birth TEXT NOT NULL DEFAULT '',
        occupation TEXT NOT NULL DEFAULT '',
        reason TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_voter_cards_person ON voter_cards(person_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS voter_votes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        date_text TEXT NOT NULL DEFAULT '',
        year INTEGER,
        election TEXT NOT NULL DEFAULT '',
        round INTEGER NOT NULL DEFAULT 0,
        place_text TEXT NOT NULL DEFAULT '',
        stamp TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_voter_votes_person ON voter_votes(person_id)');
}

/** n°20 : « date incertaine » cochée sur un événement ; capture d'écran de l'arbre d'une fiche en ligne. */
function schema_v20(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(), 'name');
    if (!in_array('date_uncertain', $cols, true)) { $pdo->exec('ALTER TABLE events ADD COLUMN date_uncertain INTEGER NOT NULL DEFAULT 0'); }
    $cols = array_column($pdo->query('PRAGMA table_info(person_online_sheets)')->fetchAll(), 'name');
    if (!in_array('screenshot_media_id', $cols, true)) { $pdo->exec('ALTER TABLE person_online_sheets ADD COLUMN screenshot_media_id INTEGER'); }
}

/** n°21 : coffre des cousins rangé par base (identifiant au hasard dans l'en-tête des copies), plus par nom. */
function schema_v21(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(cousin_vault)')->fetchAll(), 'name');
    if ($cols && !in_array('base_uid', $cols, true)) { $pdo->exec("ALTER TABLE cousin_vault ADD COLUMN base_uid TEXT NOT NULL DEFAULT ''"); }
}

/** n°22 : point précis des recensements ; détails des étapes de circuit (logistique, technique, recherche, liste à cocher). */
function schema_v22(PDO $pdo): void
{
    // point précis d'un recensement (la carte du formulaire l'envoyait, mais rien ne le gardait)
    $cols = array_column($pdo->query('PRAGMA table_info(census_records)')->fetchAll(), 'name');
    if ($cols && !in_array('precise_lat', $cols, true)) { $pdo->exec('ALTER TABLE census_records ADD COLUMN precise_lat REAL'); $pdo->exec('ALTER TABLE census_records ADD COLUMN precise_lon REAL'); }
    $cols = array_column($pdo->query('PRAGMA table_info(field_trip_stops)')->fetchAll(), 'name');
    if ($cols && !in_array('extra_json', $cols, true)) { $pdo->exec("ALTER TABLE field_trip_stops ADD COLUMN extra_json TEXT NOT NULL DEFAULT '{}'"); }
}

/** n°23 : Éditeur de listes — listes de fiches que l'on remplit soi-même (comme les circuits), avec étapes et suivi « fait ». */
function schema_v23(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS custom_list_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        list_id INTEGER NOT NULL REFERENCES custom_lists(id) ON DELETE CASCADE,
        data_json TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL DEFAULT 'todo',
        done_at TEXT,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_custom_list_records_list ON custom_list_records(list_id, status, position)');
}

/** n°24 : Atelier de recherche — projets (thèse, livre…), dossiers imbriqués sans limite, éléments (références, notes, citations, images…). */
function schema_v24(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS atelier_projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        subtitle TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'livre',
        icon TEXT NOT NULL DEFAULT '📚',
        color TEXT NOT NULL DEFAULT '#0066cc',
        description TEXT NOT NULL DEFAULT '',
        target_words INTEGER NOT NULL DEFAULT 0,
        deadline TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS atelier_folders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL REFERENCES atelier_projects(id) ON DELETE CASCADE,
        parent_id INTEGER REFERENCES atelier_folders(id) ON DELETE CASCADE,
        name TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS atelier_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL REFERENCES atelier_projects(id) ON DELETE CASCADE,
        type TEXT NOT NULL DEFAULT 'note',
        title TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        tags_json TEXT NOT NULL DEFAULT '[]',
        starred INTEGER NOT NULL DEFAULT 0,
        trashed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS atelier_item_folders (
        item_id INTEGER NOT NULL REFERENCES atelier_items(id) ON DELETE CASCADE,
        folder_id INTEGER NOT NULL REFERENCES atelier_folders(id) ON DELETE CASCADE,
        position INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (item_id, folder_id)
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_atelier_folders_project ON atelier_folders(project_id, parent_id, position)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_atelier_items_project ON atelier_items(project_id, trashed)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_atelier_item_folders_folder ON atelier_item_folders(folder_id)');
}

/** n°25 : durée des sons et des vidéos (mesurée une fois par l'écran, pour trier les listes Audios et Vidéos). */
function schema_v25(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(media)')->fetchAll(), 'name');
    if ($cols && !in_array('duration_seconds', $cols, true)) { $pdo->exec('ALTER TABLE media ADD COLUMN duration_seconds REAL'); }
}

/**
 * 📚 Recueils (lib/recueils.php) : un ensemble de pages photographiées dans l'ordre (registre, liste, cahier…),
 * avec des versions qui coexistent (photos d'il y a dix ans, nouvelles photos), la transcription de chaque page,
 * l'image retenue pour chaque page (« la meilleure »), les détails (zooms) et les rattachements (tout ou partie).
 */
function schema_v26(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS recueils (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '📚',
        description TEXT NOT NULL DEFAULT '',
        reference TEXT NOT NULL DEFAULT '',
        place_text TEXT NOT NULL DEFAULT '',
        date_text TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS recueil_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recueil_id INTEGER NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        date_text TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        position REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (recueil_id) REFERENCES recueils(id) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS recueil_pages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recueil_id INTEGER NOT NULL,
        position REAL NOT NULL DEFAULT 0,
        label TEXT NOT NULL DEFAULT '',
        transcription TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        best_image_id INTEGER,
        FOREIGN KEY (recueil_id) REFERENCES recueils(id) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS recueil_images (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recueil_id INTEGER NOT NULL,
        version_id INTEGER NOT NULL,
        page_id INTEGER,
        media_id INTEGER NOT NULL,
        role TEXT NOT NULL DEFAULT 'page',
        position REAL NOT NULL DEFAULT 0,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (recueil_id) REFERENCES recueils(id) ON DELETE CASCADE,
        FOREIGN KEY (version_id) REFERENCES recueil_versions(id) ON DELETE CASCADE,
        FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS recueil_links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recueil_id INTEGER NOT NULL,
        entity_type TEXT NOT NULL,
        entity_key TEXT NOT NULL,
        page_from INTEGER,
        page_to INTEGER,
        label TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (recueil_id) REFERENCES recueils(id) ON DELETE CASCADE
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_recueil_pages ON recueil_pages(recueil_id, position)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_recueil_images ON recueil_images(recueil_id, version_id, position)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_recueil_images_page ON recueil_images(page_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_recueil_links ON recueil_links(entity_type, entity_key)');
}

/**
 * Recueils : dossiers pour trier les photos « à ranger » (recueils.trays, recueil_images.tray) ;
 * place d'un recueil rattaché à une enquête : un dossier de l'enquête, ou partout (recueil_links.folder_id NULL).
 */
function schema_v27(PDO $pdo): void
{
    $cols = static fn(string $t) => array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(), 'name');
    if (!in_array('trays', $cols('recueils'), true)) { $pdo->exec("ALTER TABLE recueils ADD COLUMN trays TEXT NOT NULL DEFAULT ''"); }
    if (!in_array('tray', $cols('recueil_images'), true)) { $pdo->exec("ALTER TABLE recueil_images ADD COLUMN tray TEXT NOT NULL DEFAULT ''"); }
    if (!in_array('folder_id', $cols('recueil_links'), true)) { $pdo->exec('ALTER TABLE recueil_links ADD COLUMN folder_id INTEGER'); }
}

/** Recueils : image de couverture choisie (une photo du recueil, une image de Médias ou une image envoyée exprès). */
function schema_v28(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(recueils)')->fetchAll(), 'name');
    if ($cols && !in_array('cover_media_id', $cols, true)) { $pdo->exec('ALTER TABLE recueils ADD COLUMN cover_media_id INTEGER'); }
}

/** Recueils : un tableur par page (listes à transposer : colonnes, lignes, cellules fusionnées, ligne rattachée à une fiche). */
function schema_v29(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(recueil_pages)')->fetchAll(), 'name');
    if ($cols && !in_array('table_json', $cols, true)) { $pdo->exec("ALTER TABLE recueil_pages ADD COLUMN table_json TEXT NOT NULL DEFAULT ''"); }
}

/** Dépouillements : nombre de pages du document lui-même (page_total reste le nombre de vues du scan en ligne). */
function schema_v30(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(archive_digest_entries)')->fetchAll(), 'name');
    if ($cols && !in_array('doc_pages', $cols, true)) { $pdo->exec('ALTER TABLE archive_digest_entries ADD COLUMN doc_pages INTEGER'); }
}

/**
 * 🗺️ Plan des adresses (lib/addr_map.php) : adresses de la BAN gardées pour les communes utiles (lues en local),
 * points des adresses relevées (placés automatiquement ou à la main), anciens noms de rues et rues disparues.
 */
function schema_v31(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS ban_addresses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        insee TEXT NOT NULL,
        street TEXT NOT NULL DEFAULT '',
        street_key TEXT NOT NULL DEFAULT '',
        house_key TEXT NOT NULL DEFAULT '',
        number TEXT NOT NULL DEFAULT '',
        lat REAL NOT NULL,
        lon REAL NOT NULL,
        ban_id TEXT NOT NULL DEFAULT '',
        voie_id TEXT NOT NULL DEFAULT ''
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_ban_addresses ON ban_addresses(insee, street_key, house_key)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS ban_imports (
        insee TEXT PRIMARY KEY,
        dept TEXT NOT NULL DEFAULT '',
        count INTEGER NOT NULL DEFAULT 0,
        imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS addr_points (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        insee TEXT NOT NULL,
        street_key TEXT NOT NULL DEFAULT '',
        house_key TEXT NOT NULL DEFAULT '',
        street TEXT NOT NULL DEFAULT '',
        house TEXT NOT NULL DEFAULT '',
        lat REAL NOT NULL,
        lon REAL NOT NULL,
        source TEXT NOT NULL DEFAULT 'ban',
        precision TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(insee, street_key, house_key)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS addr_streets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        insee TEXT NOT NULL,
        old_name TEXT NOT NULL DEFAULT '',
        old_key TEXT NOT NULL DEFAULT '',
        current_name TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'renamed',
        voie_id TEXT NOT NULL DEFAULT '',
        path_json TEXT NOT NULL DEFAULT '[]',
        note TEXT NOT NULL DEFAULT '',
        year_from TEXT NOT NULL DEFAULT '',
        year_to TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(insee, old_key)
    )");
}

/** Fiche d'un village : un bloc-notes libre. */
function schema_v32(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(village_profiles)')->fetchAll(), 'name');
    if ($cols && !in_array('memo', $cols, true)) { $pdo->exec("ALTER TABLE village_profiles ADD COLUMN memo TEXT NOT NULL DEFAULT ''"); }
}

/**
 * Dépouillements : chaque foyer a son identité (household_uid), indépendante de son numéro : renuméroter, changer l'adresse
 * ou supprimer un foyer ne touche que lui (deux foyers « sans numéro » ne se confondent plus).
 * Foyers déjà saisis : même numéro sur la même page = même foyer ; sans numéro, même adresse = même foyer.
 */
function schema_v33(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(archive_digest_people)')->fetchAll(), 'name');
    if ($cols && !in_array('household_uid', $cols, true)) {
        $pdo->exec("ALTER TABLE archive_digest_people ADD COLUMN household_uid TEXT NOT NULL DEFAULT ''");
        $pdo->exec("UPDATE archive_digest_people SET household_uid = CASE WHEN trim(COALESCE(household_key,''))<>'' THEN 'k:' || trim(household_key) ELSE 'a:' || lower(trim(COALESCE(address,''))) END");
    }
}

/** 🏢 Fiches d'employeurs (Listes → Employeurs) : une par nom d'employeur, le détail dans data_json. */
function schema_v34(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS employer_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/** 📘 Livrets de famille (Listes → Livrets de famille) : la transcription dans data_json, l'index des personnes à côté. */
function schema_v35(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS family_booklets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS family_booklet_people (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booklet_id INTEGER NOT NULL REFERENCES family_booklets(id) ON DELETE CASCADE,
        role TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        written_name TEXT NOT NULL DEFAULT ''
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_family_booklet_people ON family_booklet_people(person_id)');
}

/** 🧩 Tableaux (Enquêtes → Tableaux) : toile libre ; libre, ou dans une enquête, une battue, un projet ; parent_id pour les dossiers. */
function schema_v36(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS boards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        parent_id INTEGER REFERENCES boards(id) ON DELETE CASCADE,
        title TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '🧩',
        color TEXT NOT NULL DEFAULT '#0066cc',
        owner_type TEXT NOT NULL DEFAULT '',
        owner_id INTEGER NOT NULL DEFAULT 0,
        part TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        thumb TEXT NOT NULL DEFAULT '',
        item_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_boards_owner ON boards(owner_type, owner_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_boards_parent ON boards(parent_id)');
}

/** Tableaux : un état (en cours, en pause, terminé), comme les enquêtes et les battues. */
function schema_v37(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(boards)')->fetchAll(), 'name');
    if ($cols && !in_array('status', $cols, true)) { $pdo->exec("ALTER TABLE boards ADD COLUMN status TEXT NOT NULL DEFAULT 'open'"); }
}

/** Instantanés des tableaux : une copie figée du contenu, qu'on peut revoir, restaurer ou transformer en nouveau tableau */
function schema_v38(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS board_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        board_id INTEGER NOT NULL,
        label TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        thumb TEXT NOT NULL DEFAULT '',
        item_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_board_snapshots_board ON board_snapshots(board_id)');
}

/** Animaux de compagnie : une fiche par animal (détail en JSON), ses parents dans la base (pedigree), les fiches liées */
function schema_v39(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS pets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        data_json TEXT NOT NULL DEFAULT '{}',
        sire_id INTEGER,
        dam_id INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_pets_sire ON pets(sire_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_pets_dam ON pets(dam_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS pet_people (
        pet_id INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
        person_id INTEGER NOT NULL,
        role TEXT NOT NULL DEFAULT 'propriétaire',
        PRIMARY KEY (pet_id, person_id)
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_pet_people_person ON pet_people(person_id)');
}

/**
 * Animaux : en plus de leur fiche d'animal (la liste), ceux qu'on veut reçoivent une vraie fiche, comme une personne
 * (persons.kind = 'animal'), reliée par pets.person_id. Rien n'est converti d'office : on le choisit animal par animal.
 */
function schema_v40(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(), 'name');
    if (!in_array('kind', $cols, true)) { $pdo->exec("ALTER TABLE persons ADD COLUMN kind TEXT NOT NULL DEFAULT 'human'"); }
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_persons_kind ON persons(kind)');
    $pcols = array_column($pdo->query('PRAGMA table_info(pets)')->fetchAll(), 'name');
    if ($pcols && !in_array('person_id', $pcols, true)) { $pdo->exec('ALTER TABLE pets ADD COLUMN person_id INTEGER'); }
    if ($pcols) { $pdo->exec('CREATE INDEX IF NOT EXISTS idx_pets_person ON pets(person_id)'); }
}

/** Animaux qui ont une fiche complète : leurs photos et documents rejoignent les médias de la fiche, leurs notes et sources ses notes */
function schema_v41(PDO $pdo): void
{
    try { $ids = $pdo->query('SELECT id FROM pets WHERE person_id IS NOT NULL')->fetchAll(PDO::FETCH_COLUMN); } catch (Throwable) { return; }
    if (!function_exists('pet_move_to_person')) { require_once __DIR__ . '/pets.php'; }
    foreach ($ids as $id) { pet_move_to_person($pdo, (int) $id); }
}

/** 📒 Fiches sur un sujet (onglet « Fiches ») : des pages faites de blocs */
function schema_v42(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS topic_sheets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        subtitle TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '📒',
        color TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/** 📐 Atelier de mise en page : documents (livres) et designs (modèles) faits de pages, gabarits, calques… */
function schema_v43(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS layout_documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        is_design INTEGER NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/** 🎬 Projets de montage vidéo enregistrés (pour les rouvrir et continuer) */
function schema_v44(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS montage_projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/** 🎚️ Projets de retouche enregistrés (calques, groupes, masques, réglages) pour reprendre le travail */
function schema_v45(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS retouch_projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        media_id INTEGER NOT NULL DEFAULT 0,
        source TEXT NOT NULL DEFAULT '',
        thumb TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/** 🎧 Projets audio (« Modifier le son ») : le son en cours de travail, gardé à part, pour y revenir */
function schema_v46(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS audio_projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        media_id INTEGER NOT NULL DEFAULT 0,
        source TEXT NOT NULL DEFAULT '',
        work_file TEXT NOT NULL DEFAULT '',
        duration REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/** 🎨 Fiches « œuvres et réalisations » (moteur générique, lib/art_engine.php) : items (les fiches ; l'ancienne table
 *  artist_items y est recopiée, mêmes numéros, puis supprimée), item_types, type_fields, type_links, item_people,
 *  item_links (index tirés du JSON des fiches), profiles et person_profiles (le profil « Artiste »), layout_prefs. */
function schema_v47(PDO $pdo): void
{
    if (!function_exists('art_schema')) { require_once __DIR__ . '/art_engine.php'; }
    art_schema($pdo);
}

/** 🗓 Journal des recherches (lib/research_journal.php) : résultat simple d'un dépouillement (Trouvé / Rien trouvé / En partie),
 *  personnes cherchées d'un dépouillement (à part des personnes relevées), « ✓ Fait le … » d'une visite d'archives et
 *  résultat + note de chaque cote consultée. */
function schema_v48(PDO $pdo): void
{
    $has = static function (string $table, string $col) use ($pdo): bool {
        foreach ($pdo->query('PRAGMA table_info(' . $table . ')') as $c) { if ($c['name'] === $col) { return true; } }
        return false;
    };
    if (!$has('archive_digest_entries', 'result')) { $pdo->exec("ALTER TABLE archive_digest_entries ADD COLUMN result TEXT NOT NULL DEFAULT ''"); }
    if (!$has('archive_visit_plans', 'done_at')) { $pdo->exec("ALTER TABLE archive_visit_plans ADD COLUMN done_at TEXT NOT NULL DEFAULT ''"); }
    if (!$has('archive_visit_items', 'result')) { $pdo->exec("ALTER TABLE archive_visit_items ADD COLUMN result TEXT NOT NULL DEFAULT ''"); }
    if (!$has('archive_visit_items', 'result_note')) { $pdo->exec("ALTER TABLE archive_visit_items ADD COLUMN result_note TEXT NOT NULL DEFAULT ''"); }
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_digest_sought (
        archive_digest_id INTEGER NOT NULL,
        person_id INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(archive_digest_id, person_id),
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE CASCADE
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_archive_digest_sought_person ON archive_digest_sought(person_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_archive_digest_result ON archive_digest_entries(result)');
}

/** 💬 Questions aux proches (lib/questions_proches.php) : les questionnaires envoyés aux cousins (destinataire du Répertoire des
 *  vivants ou nom libre, questions, état préparé / envoyé / répondu / rangé, date d'envoi et de relance, versions envoyées,
 *  réponses importées) et mes propres questions (modèles). Les réponses deviennent des family_memories (sorte « testimony »
 *  pour un témoignage sur une fiche). */
function schema_v49(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS family_questionnaires (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL DEFAULT '',
        intro TEXT NOT NULL DEFAULT '',
        contact_id INTEGER REFERENCES living_contacts(id) ON DELETE SET NULL,
        recipient_text TEXT NOT NULL DEFAULT '',
        person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        questions_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'prepared' CHECK(status IN ('prepared','sent','answered','filed')),
        sent_at TEXT NOT NULL DEFAULT '',
        remind_at TEXT NOT NULL DEFAULT '',
        answered_at TEXT NOT NULL DEFAULT '',
        answered_by TEXT NOT NULL DEFAULT '',
        answers_json TEXT NOT NULL DEFAULT '{}',
        imports_json TEXT NOT NULL DEFAULT '[]',
        checksums_json TEXT NOT NULL DEFAULT '[]',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_questionnaires_contact ON family_questionnaires(contact_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_questionnaires_person ON family_questionnaires(person_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS questionnaire_templates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        theme TEXT NOT NULL DEFAULT 'mine',
        kind TEXT NOT NULL DEFAULT 'text' CHECK(kind IN ('text','person','photo')),
        text TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
}

/** 🧾 Tableur (lib/workbooks.php, assets/js/heritage-tableur.js) : les classeurs (plusieurs feuilles, formules, mise en forme)
 *  gardés en JSON ; kind = 'book' (un classeur) ou 'template' (« Mes modèles ») ; info = petit résumé pour la liste. */
function schema_v50(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS workbooks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'book' CHECK(kind IN ('book','template')),
        data_json TEXT NOT NULL DEFAULT '{}',
        info_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_workbooks_kind ON workbooks(kind, updated_at)');
}

/** 🏞 Cartes postales anciennes (lib/postcards.php, assets/js/heritage-postcards.js) : une carte = un média (le recto) et,
 *  à part, le verso ; l'éditeur, le numéro, la date d'envoi, qui l'a écrite et à qui (fiche ou nom libre), l'adresse, le lieu
 *  montré (places) et, si on le veut, le point d'où la vue a été prise et sa direction (angle de vue sur la Carte). Le texte
 *  du dos reste la transcription du média du verso (media.transcription), comme pour tout document. */
function schema_v51(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS postcards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        media_id INTEGER NOT NULL UNIQUE REFERENCES media(id) ON DELETE CASCADE,
        verso_media_id INTEGER REFERENCES media(id) ON DELETE SET NULL,
        title TEXT NOT NULL DEFAULT '',
        publisher TEXT NOT NULL DEFAULT '',
        card_number TEXT NOT NULL DEFAULT '',
        sent_date TEXT NOT NULL DEFAULT '',
        postmark TEXT NOT NULL DEFAULT '',
        writer_person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        writer_text TEXT NOT NULL DEFAULT '',
        recipient_person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        recipient_text TEXT NOT NULL DEFAULT '',
        recipient_address TEXT NOT NULL DEFAULT '',
        place_id INTEGER REFERENCES places(id) ON DELETE SET NULL,
        view_lat REAL,
        view_lon REAL,
        view_bearing REAL,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_postcards_place ON postcards(place_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_postcards_verso ON postcards(verso_media_id)');
}

/** 🔍 Comparer deux photos (lib/photo_compare.php, assets/js/heritage-photo-compare.js) : une comparaison enregistrée relie
 *  deux médias (A et B) et des personnes (people_json : numéros de fiches) ; mode (côte à côte, fondu, rideau), réglages de la
 *  vue (yeux posés, noir et blanc, contraste…), notes, ressemblance calculée par le modèle local (score, verdict prudent). */
function schema_v52(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS photo_comparisons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        media_a INTEGER NOT NULL REFERENCES media(id) ON DELETE CASCADE,
        media_b INTEGER NOT NULL REFERENCES media(id) ON DELETE CASCADE,
        people_json TEXT NOT NULL DEFAULT '[]',
        notes TEXT NOT NULL DEFAULT '',
        mode TEXT NOT NULL DEFAULT 'side',
        settings_json TEXT NOT NULL DEFAULT '{}',
        score REAL,
        verdict TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_photo_comparisons_a ON photo_comparisons(media_a)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_photo_comparisons_b ON photo_comparisons(media_b)');
}

/** F2 + F14 (2026-10-21) : ⚖️ hypothèses à comparer (réponses, preuves pour / contre et leur poids, conclusion ; lib/hypothesis_compare.php)
 *  et 🏛 services d'archives (table archive_services ; service, série et cote sur les sources et les médias ; lib/archive_services.php). */
function schema_v53(PDO $pdo): void
{
    hypothesis_compare_schema($pdo);
    archive_services_schema($pdo);
}

/** F3 (2026-10-21) : ✅ Contrôle de la base (lib/controle.php) : dismissed_issues garde les exceptions de toutes les sortes
 *  (sorte, titre, raison, note, empreinte des dates, « signaler de nouveau si une date change », fiches, lieu) ; les lieux
 *  écartés par l'ancien écran « Lieux mal placés » (réglage lcnda-place-ignored) y entrent. */
function schema_v54(PDO $pdo): void
{
    controle_schema($pdo);
}

/** 📖 🌍 🛠️ Biographie écrite par l'app (lib/biographie.php : ta version gardée et le texte de l'app du moment),
 *  le monde autour (lib/monde_autour.php : mes événements à moi, rattachés à une commune, un département, la France ou le monde)
 *  et la fiche d'un métier ancien (lib/metiers_anciens.php : ce que tu ajoutes, images, Fiche reliée). */
function schema_v55(PDO $pdo): void
{
    if (!function_exists('recits_schema')) { require_once __DIR__ . '/biographie.php'; }
    recits_schema($pdo);
}

/** 🎚️ Studio son (lib/audio_studio.php) : marqueurs et zones nommées d'un son (audio_regions, pour un fichier précis),
 *  passages reliés aux fiches (audio_region_links : personne, événement, rôle), transcription à la main (audio_transcripts),
 *  et le rack d'effets, l'historique et le multipiste d'un projet son (audio_projects.data_json). */
function schema_v56(PDO $pdo): void
{
    if (!function_exists('audio_studio_schema')) { require_once __DIR__ . '/audio_studio.php'; }
    audio_studio_schema($pdo);
}

/** 📝 Traitement de texte (lib/textdocs.php, assets/js/heritage-traitement-texte.js) : les documents (lettre, récit, rapport…)
 *  gardés en JSON (text_documents ; kind = 'doc' ou 'template' pour « Mes modèles » ; info = petit résumé pour la liste)
 *  et leurs versions (text_document_versions : « Enregistrer comme nouvelle version », « Comparer »). */
function schema_v57(PDO $pdo): void
{
    if (!function_exists('textdocs_schema')) { require_once __DIR__ . '/textdocs.php'; }
    textdocs_schema($pdo);
}

/** 🧾 Tableur, lien avec la base (lib/sheet_link.php) : les envois « 📤 Envoyer vers la base » (sheet_pushes : jeton
 *  d'annulation, ce que l'envoi a créé et les liens qu'il a posés), pour que « ↶ Annuler » remette la base comme avant. */
function schema_v58(PDO $pdo): void
{
    if (!function_exists('sheet_link_schema')) { require_once __DIR__ . '/sheet_link.php'; }
    sheet_link_schema($pdo);
}

/** ✍️ Savoir signer (diagramme D35 « Savoir signer », assets/js/heritage-diagram-vie.js) : qui a signé l'acte.
 *  events.signed1 / signed2 : la personne de l'acte (ou le 1er époux) / le 2e époux — NULL = on ne sait pas, 1 = a signé,
 *  0 = n'a pas signé (« ne sait pas signer ») ; event_witnesses.signed : pareil pour chaque témoin, parrain, marraine. */
function schema_v59(PDO $pdo): void
{
    $cols = static fn(string $t) => array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(), 'name');
    $ev = $cols('events');
    if ($ev && !in_array('signed1', $ev, true)) { $pdo->exec('ALTER TABLE events ADD COLUMN signed1 INTEGER'); }
    if ($ev && !in_array('signed2', $ev, true)) { $pdo->exec('ALTER TABLE events ADD COLUMN signed2 INTEGER'); }
    $ew = $cols('event_witnesses');
    if ($ew && !in_array('signed', $ew, true)) { $pdo->exec('ALTER TABLE event_witnesses ADD COLUMN signed INTEGER'); }
}

/** 🗺 Cadastre (lib/cadastre.php, assets/js/heritage-cadastre.js) : les parcelles (commune, section, numéro, lieu-dit,
 *  surface, nature, adresse, ancien numéro, contour GeoJSON) et leurs liens (personnes avec rôle et dates, maisons, lieux,
 *  événements, médias, sources, cartes anciennes calées). */
function schema_v60(PDO $pdo): void
{
    if (!function_exists('cadastre_schema')) { require_once __DIR__ . '/cadastre.php'; }
    cadastre_schema($pdo);
}

/** 🔍 Images semblables et 👯 doublons d'images (lib/image_prints.php, assets/js/app-image-prints.js) : les empreintes des
 *  photos calculées dans le navigateur (image_prints : hachages perceptuels, couleurs, points caractéristiques, taille et date
 *  du fichier pour les recalculer quand la photo change), les « Ce n'est pas un doublon » (image_not_duplicates) et les
 *  fusions de doublons notées pas à pas pour « ↶ Annuler » (image_dup_merges). */
function schema_v61(PDO $pdo): void
{
    if (!function_exists('image_prints_schema')) { require_once __DIR__ . '/image_prints.php'; }
    image_prints_schema($pdo);
}

/** 🌐 Mon site web (lib/website.php, assets/js/heritage-site-web.js) : les sites (websites : pages HTML, feuille de styles,
 *  script, couleurs et polices, gardés en JSON ; info = petit résumé pour la liste) et leurs versions (website_versions). */
function schema_v62(PDO $pdo): void
{
    if (!function_exists('website_schema')) { require_once __DIR__ . '/website.php'; }
    website_schema($pdo);
}

/** 🌦 Météo d'autrefois (lib/meteo.php, assets/js/heritage-meteo.js) : l'heure écrite dans l'acte (« 14:30 », saisie libre K17
 *  « à 3 heures du matin ») ; elle sert seulement à prendre la valeur météo la plus proche (remise en heure universelle). */
function schema_v63(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(), 'name');
    if ($cols && !in_array('event_time', $cols, true)) { $pdo->exec("ALTER TABLE events ADD COLUMN event_time TEXT NOT NULL DEFAULT ''"); }
}

/** 🌦 ⛰ Altitude d'un lieu (lib/meteo.php) : saisie à la main (m) ; NULL = automatique, prise sur la grille des altitudes
 *  (carte du relief, Copernicus DEM GLO-90) livrée avec la météo. Sert à choisir la station météo la plus semblable. */
function schema_v64(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(places)')->fetchAll(), 'name');
    if ($cols && !in_array('altitude', $cols, true)) { $pdo->exec('ALTER TABLE places ADD COLUMN altitude REAL'); }
}

/** 🐾 Suivi des animaux (lib/suivi.php, assets/js/heritage-suivi*.js) : marques (bagues, puces, balises…), observations,
 *  points GPS en masse, santé, sites et comptages, groupes sociaux et appartenances. L'animal est une fiche de « pets ». */
function schema_v65(PDO $pdo): void
{
    if (!function_exists('suivi_schema')) { require_once __DIR__ . '/suivi.php'; }
    suivi_schema($pdo);
}

/** 🐾 Suivi des animaux : une observation peut avoir plusieurs photos, sons ou vidéos (liste « 12,40,7 », 40 au plus).
 *  L'ancien media_id reste (= le premier de la liste) pour ce qui le lit encore ; la liste est remplie depuis lui. */
function schema_v66(PDO $pdo): void
{
    if (!function_exists('suivi_obs_media_column')) { require_once __DIR__ . '/suivi.php'; }
    suivi_obs_media_column($pdo);
}

/** 🐾 Fiche animal unique (docs/design/fiche-sections.html, F7) : la page simple « fiche d'animal » disparaît ; chaque animal
 *  qui n'avait qu'elle reçoit sa fiche complète (lib/pets.php, pets_give_full_fiche : nom, sexe, naissance, décès, parents,
 *  photos et notes y passent ; rien n'est effacé). Le nombre est gardé pour le message unique de la liste des animaux
 *  (réglage « genealogie-pets-merged », relu par heritage-pets.js puis effacé). */
function schema_v67(PDO $pdo): void
{
    if (!function_exists('pets_give_full_fiche')) { require_once __DIR__ . '/pets.php'; }
    $n = pets_give_full_fiche($pdo);
    if ($n > 0) {
        try { $pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP)')->execute(['genealogie-pets-merged', json_encode(['n' => $n], JSON_UNESCAPED_UNICODE)]); } catch (Throwable) { /* pas de table des réglages : pas de message */ }
    }
}

/** ✨ Trésors de famille (lib/tresors.php) : leur table et la colonne data_json de la Mémoire familiale, créées ici et non plus
 *  à la première lecture (une lecture ne doit jamais écrire, surtout en mode consultation). */
function schema_v68(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS tresor_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL,
        person_id INTEGER,
        place_id INTEGER,
        title TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        open_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_tresor_kind ON tresor_items(kind, person_id)');
    $hasMem = (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='family_memories'")->fetchColumn();
    if ($hasMem && !$pdo->query("SELECT 1 FROM pragma_table_info('family_memories') WHERE name='data_json'")->fetchColumn()) {
        $pdo->exec("ALTER TABLE family_memories ADD COLUMN data_json TEXT NOT NULL DEFAULT '{}'");
    }
}

/** 69 : index des témoins (le tableau de bord et le Suivi passaient de 7 s à 0,02 s sur 5 000 personnes). */
function schema_v69(PDO $pdo): void
{
    if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='event_witnesses'")->fetchColumn()) { return; }
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_event_witnesses_event ON event_witnesses(event_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_event_witnesses_person ON event_witnesses(person_id)');
}

/** 70 : versions « automatiques » ou nommées (L3) — la colonne auto, ajoutée ici et non pendant une lecture (consultation). */
function schema_v70(PDO $pdo): void
{
    foreach (['text_document_versions', 'website_versions'] as $t) {
        if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='$t'")->fetchColumn()) { continue; }
        if (!$pdo->query("SELECT 1 FROM pragma_table_info('$t') WHERE name='auto'")->fetchColumn()) { $pdo->exec("ALTER TABLE $t ADD COLUMN auto INTEGER NOT NULL DEFAULT 0"); }
    }
}

/** 71 : index pour les très grosses bases (100 000 personnes, tests/test-grosse-base.js) : sources citées, notes et médias
 *  d'une fiche, variantes de nom, journal… Sans eux, chaque fiche relisait toute la table (le tableau de bord ne finissait pas). */
function schema_v71(PDO $pdo): void
{
    $want = [
        'idx_source_links_entity' => ['source_links', 'entity_type, entity_id'],
        'idx_source_links_source' => ['source_links', 'source_record_id'],
        'idx_notes_entity' => ['notes', 'entity_type, entity_id'],
        'idx_media_links_media' => ['media_links', 'media_id'],
        'idx_name_variants_person' => ['name_variants', 'person_id'],
        'idx_change_log_entity' => ['change_log', 'entity_type, entity_id'],
        'idx_census_members_census' => ['census_members', 'census_id'],
        'idx_investigation_items_inv' => ['investigation_items', 'investigation_id'],
        'idx_investigation_persons_person' => ['investigation_persons', 'person_id'],
        'idx_media_tags_media' => ['media_tags', 'media_id'],
        'idx_media_tags_person' => ['media_tags', 'person_id'],
        'idx_cited_names_person' => ['cited_names', 'person_id'],
        'idx_cited_names_event' => ['cited_names', 'event_id'],
        'idx_living_contacts_person' => ['living_contacts', 'person_id'],
        // « dernières fiches modifiées sans source… » (tableau de bord) : lues dans l'ordre, on s'arrête aux 80 premières
        'idx_persons_updated' => ['persons', 'updated_at'],
        'idx_events_updated' => ['events', 'COALESCE(updated_at,created_at)'],
        // Listes › Événements : rangés par année (sans année à la fin) — la première page sans trier 300 000 lignes
        'idx_events_list_order' => ['events', 'COALESCE(year,9999), sort_date, id'],
    ];
    foreach ($want as $name => [$table, $cols]) {
        if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='$table'")->fetchColumn()) { continue; }
        $have = array_column($pdo->query("PRAGMA table_info('$table')")->fetchAll(PDO::FETCH_ASSOC), 'name');
        preg_match_all('/[a-z_]+/', str_replace('COALESCE', '', $cols), $m);
        foreach ($m[0] as $c) { if (!in_array($c, $have, true)) { continue 2; } }
        $pdo->exec("CREATE INDEX IF NOT EXISTS $name ON $table($cols)");
    }
}

/** 72 : le lieu d'une photo (media.place_id) — repris à l'import des photos (Google Photos, Apple Photos : ⤒ Importer des photos). */
function schema_v72(PDO $pdo): void
{
    if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='media'")->fetchColumn()) { return; }
    if (!$pdo->query("SELECT 1 FROM pragma_table_info('media') WHERE name='place_id'")->fetchColumn()) { $pdo->exec('ALTER TABLE media ADD COLUMN place_id INTEGER'); }
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_media_place ON media(place_id)');
}

/** 73 : identifiant Wikidata d'une fiche (« Q42 ») : lien ↗ dans « Références externes », « Compléter depuis Wikidata » à la demande,
 *  relu et écrit par les imports / exports GEDCOM (_WIKIDATA, EXID en GEDCOM 7) et GEDCOM-X. */
function schema_v73(PDO $pdo): void
{
    if (!$pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='wikidata_id'")->fetchColumn()) { $pdo->exec("ALTER TABLE persons ADD COLUMN wikidata_id TEXT DEFAULT ''"); }
}

/** 74 : 🧭 « Mes couches » de la Carte (zones, itinéraires, points, notes dessinés à la main ; GeoJSON / KML) — lib/cartes_outils.php. */
function schema_v74(PDO $pdo): void
{
    if (!function_exists('cartes_outils_schema')) { require_once __DIR__ . '/cartes_outils.php'; }
    cartes_outils_schema($pdo);
}

/** 75 : 🧾 Recensements SocFace (FranceArchives) — l'origine, les liens (notice, image), la cote, la page, « Vérifié sur l'image »
 *  sur census_records / census_members, et socface_imports pour « ↶ Annuler » un import (lib/socface.php). */
function schema_v75(PDO $pdo): void
{
    if (!function_exists('socface_schema')) { require_once __DIR__ . '/socface.php'; }
    socface_schema($pdo);
}

/** 76 : 🗂 Archives en ligne (Mémoire des hommes, Léonore, registres matricules, presse) — so_imports garde ce qu'un import a
 *  créé et les anciennes valeurs, pour « ↶ Annuler » (lib/sources_ouvertes.php). */
function schema_v76(PDO $pdo): void
{
    if (!function_exists('so_schema')) { require_once __DIR__ . '/sources_ouvertes.php'; }
    so_schema($pdo);
}

/** 77 : 🗂 Archives en ligne (suite) — les types d'événements Déportation, Décès en déportation, Fusillé, Condamnation, Arrivée au
 *  bagne, Libération ou décès au bagne, Décoration, Changement de nom (lib/sources_ouvertes_2.php). Rien n'est ajouté s'ils existent. */
function schema_v77(PDO $pdo): void
{
    if (!function_exists('so2_seed_types')) { require_once __DIR__ . '/sources_ouvertes_2.php'; }
    so2_seed_types($pdo);
}

/** 78 : 🗂 Archives en ligne (4e lot) — population d'une commune depuis 1793 (place_populations) et ses anciens noms
 *  (place_former_names), lus sur le site de l'EHESS « Des villages de Cassini… » ou recopiés (lib/sources_ouvertes_4.php). */
function schema_v78(PDO $pdo): void
{
    if (!function_exists('so4_schema')) { require_once __DIR__ . '/sources_ouvertes_4.php'; }
    so4_schema($pdo);
}

/** 79 : 🩺 Santé de la famille — maladies, handicaps, causes de décès, épidémies traversées (health_records), privées : cachées
 *  au départ et jamais exportées (lib/sante.php). */
function schema_v79(PDO $pdo): void
{
    if (!function_exists('sante_schema')) { require_once __DIR__ . '/sante.php'; }
    sante_schema($pdo);
}

/** 80 : 🔄 Deux ordinateurs et 🤝 travail à deux — identifiants communs (uid) aussi sur les sources, médias, liens de médias et
 *  citations ; conflits à régler (sync_conflicts) et fusions à défaire (sync_merges) (lib/sync_dossier.php). */
function schema_v80(PDO $pdo): void
{
    if (!function_exists('sd_schema')) { require_once __DIR__ . '/sync_dossier.php'; }
    sd_schema($pdo);
}

/** 81 : 🏠 Héritages et successions — les actes (testament, partage, inventaire après décès, donation, vente entre héritiers,
 *  contrat de mariage, déclaration de succession), leurs personnes avec rôle (défunt ou donateur, bénéficiaires, autres) et
 *  les biens transmis (maison, parcelle, objet de famille, terre, somme, meuble), à qui (lib/successions.php). */
function schema_v81(PDO $pdo): void
{
    if (!function_exists('successions_schema')) { require_once __DIR__ . '/successions.php'; }
    successions_schema($pdo);
}

/** 82 : 👶 Transmission des prénoms — les corrections à la main (« ce n'est pas ça », « choisir la personne ») :
 *  name_origin_choices (lib/prenoms_france.php). Le reste est calculé à la lecture. */
function schema_v82(PDO $pdo): void
{
    if (!function_exists('pf_schema')) { require_once __DIR__ . '/prenoms_france.php'; }
    pf_schema($pdo);
}

/** 83 : 🧩 Murs de brique — les ancêtres où l'on bloque : marque « 🧱 Je bloque ici », statut (à chercher, en cours, résolu,
 *  abandonné) et note (brick_walls) ; les murs eux-mêmes sont calculés (lib/ou_chercher.php). */
function schema_v83(PDO $pdo): void
{
    if (!function_exists('ouc_schema')) { require_once __DIR__ . '/ou_chercher.php'; }
    ouc_schema($pdo);
}

/** 84 : 🔍 « Qui est sur cette photo ? » à plusieurs (photo_asks : visages, noms proposés, réponses des cousins, imports à
 *  défaire — lib/photo_ask.php) et 📮 courriers tout prêts (courriers.person_id, letter_json, media_id — lib/courriers_actes.php). */
function schema_v84(PDO $pdo): void
{
    if (!function_exists('photo_ask_schema')) { require_once __DIR__ . '/photo_ask.php'; }
    photo_ask_schema($pdo);
    if (!function_exists('cl_schema')) { require_once __DIR__ . '/courriers_actes.php'; }
    cl_schema($pdo);
}

/** 85 : 📍 Images de lieux — « Où a-t-elle été prise ? » : ce qu'on sait de l'image (place_photos : sorte, auteur, photo
 *  d'aujourd'hui, comparaison) et ses hypothèses de lieu (place_photo_guesses : lieu, point, zone, rue, direction, certitude,
 *  pourquoi, auteur, une seule retenue) (lib/place_photos.php). */
function schema_v85(PDO $pdo): void
{
    if (!function_exists('place_photos_schema')) { require_once __DIR__ . '/place_photos.php'; }
    place_photos_schema($pdo);
}

/** 86 : 🎉 Organiser une cousinade — les projets (cousinades : ancêtre ou couple, personne de référence, date, lieu, réglages)
 *  et leurs invités (cousinade_guests : fiche ou nom libre, coordonnées propres au projet, réponse, régime, présence, table)
 *  (lib/cousinade.php). Les liens de parenté et les branches sont calculés à la lecture. */
function schema_v86(PDO $pdo): void
{
    if (!function_exists('cousinade_schema')) { require_once __DIR__ . '/cousinade.php'; }
    cousinade_schema($pdo);
}

/** 87 : 🗺 Mes cartes (Carte → « 🗺 Mes cartes ») — custom_maps : nom, description et définition (fond, période, vue, couches avec
 *  leurs filtres et leur style), jamais les données ; supprimée = gardée 30 jours pour « ↶ Annuler » (lib/cartes_perso.php). */
function schema_v87(PDO $pdo): void
{
    if (!function_exists('cartes_perso_schema')) { require_once __DIR__ . '/cartes_perso.php'; }
    cartes_perso_schema($pdo);
}

/** 88 : ⚖️ Dossiers de preuve (proof_cases : question, conclusion, certitude ; proof_items : indices pour et contre avec leur
 *  source ou citation, sorte d'indice et qualité, recherches faites, conflits et leur résolution) et 🛡 solidité des liens
 *  choisie à la main (link_strength) ; le reste est calculé à la lecture (lib/preuve.php). */
function schema_v88(PDO $pdo): void
{
    if (!function_exists('preuve_schema')) { require_once __DIR__ . '/preuve.php'; }
    preuve_schema($pdo);
}

/** 89 : 💌 Lettres de famille gardées (family_letters : mois, titre, ce qu'on y met, texte modifié ; supprimée = deleted_at),
 *  🖊 relectures d'une branche par un cousin (family_reviews : envoi, jeton, réponses ; family_review_items : une remarque
 *  par fait, « d'accord » ou « faux », décision ✓ / ✕ et ce qu'elle a créé pour « ↶ Annuler ») ; la 🛡 fiabilité par
 *  personne est calculée à la lecture (lib/plus_famille.php). */
function schema_v89(PDO $pdo): void
{
    if (!function_exists('pfam_schema')) { require_once __DIR__ . '/plus_famille.php'; }
    pfam_schema($pdo);
}

/** 90 : ⚖️ Généalogiste successoral — les dossiers de succession (succ_cases : défunt, notaire mandant, n° et réf., état,
 *  statuts établis à la main, hypothèse retenue), échéances (succ_deadlines), pièces justificatives (succ_pieces), journal
 *  horodaté qu'on ne peut ni modifier ni effacer (succ_journal), temps et frais (succ_fees) ; courriers.succ_case_id,
 *  succ_kind, reponse, signe_le (lib/successoral.php). La dévolution est calculée à la lecture. */
function schema_v90(PDO $pdo): void
{
    if (!function_exists('successoral_schema')) { require_once __DIR__ . '/successoral.php'; }
    successoral_schema($pdo);
}

/** ⚖️ Dossiers de succession : les fiches rattachées à chaque dossier (rôle), les homonymes écartés, l'avancement gardé */
function schema_v91(PDO $pdo): void
{
    if (!function_exists('succ_dossiers_schema')) { require_once __DIR__ . '/successoral_dossiers.php'; }
    succ_dossiers_schema($pdo);
}

/** 92 : ⚖️ Dossiers de succession — l'état de contact d'un héritier dans un dossier (« absent » au sens pratique, à ne pas
 *  confondre avec la présomption d'absence) : succ_case_persons.contact_state ('' | 'introuvable' | 'silence') et
 *  contact_state_at (date du dernier changement). */
function schema_v92(PDO $pdo): void
{
    if (!function_exists('succ_contact_schema')) { require_once __DIR__ . '/successoral_dossiers.php'; }
    succ_contact_schema($pdo);
}

/** 93 : ⚖️ Outils du successoral — les modèles de courriers à soi (succ_templates, dans la généalogie des dossiers) et
 * d'où vient une ligne de temps (succ_fees.source = « chrono » : comptée par le ⏱ chronomètre). lib/successoral_outils.php */
function schema_v93(PDO $pdo): void
{
    if (!function_exists('succ_outils_schema')) { require_once __DIR__ . '/successoral.php'; }
    if (!(bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='succ_fees'")->fetchColumn() && function_exists('successoral_schema')) { successoral_schema($pdo); }
    succ_outils_schema($pdo);
}

/** 94 : 🔐 mot de passe d'une généalogie (app_lock : une ligne, l'empreinte seulement, jamais le mot de passe) et 📜 registre
 * « Qui a vu quoi » (access_log : jamais modifié ; seules les lignes plus vieilles que la durée réglée partent). lib/verrou.php */
function schema_v94(PDO $pdo): void
{
    if (!function_exists('glock_schema')) { require_once __DIR__ . '/verrou.php'; }
    glock_schema($pdo);
}

/** 95 : 🏛 Actes en ligne aux archives — les corrections de la personne (archives_dispo_corr : ✓ trouvé en ligne, ✗ pas en
 *  ligne, ＋ limite notée avec son adresse ; pour tout le département ou seulement une commune, avec l'acte et la date).
 *  La table des limites elle-même est livrée dans config/archives-en-ligne.json (lib/archives_dispo.php). */
function schema_v95(PDO $pdo): void
{
    if (!function_exists('ad_schema')) { require_once __DIR__ . '/archives_dispo.php'; }
    ad_schema($pdo);
}

/**
 * Structure n°96 : 🔎 recherche « à la française » (lib/recherche_fr.php) : rfr_names, une ligne par nom (fiche, variantes)
 * avec ses clés précalculées (mots repliés, nom collé et sans particules, phonétique, prénoms de référence) ; remplie ici
 * pour toute la base, puis tenue à jour par signature à chaque recherche (pas de déclencheur : bootstrap.php les retire).
 */
function schema_v96(PDO $pdo): void
{
    if (!function_exists('rfr_schema')) { require_once __DIR__ . '/recherche_fr.php'; }
    rfr_schema($pdo);
    rfr_refresh($pdo, true);
}

/** 97 : ⚖️ successoral, quinze outils de plus (lib/successoral_plus2.php) : ⚰️ vérifications INSEE (succ_insee_checks), 📞 échanges
 * (succ_calls), 💶 fonds par héritier (succ_funds), 📋 questionnaires (succ_questionnaires), 📝 versions de tes modèles
 * (succ_template_versions), 🧾 registre des factures quand il est dans la généalogie (succ_invoices, lignes, compteurs) ;
 * colonnes : 📮 recommandés, réponse reçue le et version du modèle sur courriers, 🗓 dates importantes sur succ_deadlines,
 * 👥 fusion (succ_cases.merged_into, origin_case_id), 📅 date de délivrance et validité sur succ_pieces. */
function schema_v97(PDO $pdo): void
{
    if (!function_exists('succ_p2_schema')) { require_once __DIR__ . '/successoral.php'; }
    succ_p2_schema($pdo);
}

/** 98 : 🧩 compléter quatre outils existants (lib/complements.php) : 🏛 les notaires et clercs d'une étude (archive_service_people),
 *  succ_cases.notary_service_id / notary_people_id (l'étude et le notaire chargé d'un dossier ; notary_text, le nom tapé, reste),
 *  courriers.archive_service_id et recu_le (la date de réponse, pour le délai constaté), 📱 archive_visit_plans.succ_case_id,
 *  export_uid, export_sum, imported_at, photos_off, import_json et archive_visit_items.person_id, act_kind (visite aux archives). */
function schema_v98(PDO $pdo): void
{
    if (!function_exists('compl_schema')) { require_once __DIR__ . '/complements.php'; }
    compl_schema($pdo);
}

/** 99 : 🖧 plusieurs ordinateurs (lib/reseau_local.php, electron/lan-gate.js) : 📜 « Qui a vu quoi » note l'appareil réel
 * (access_log.device : vide pour l'ordinateur principal, sinon le nom de l'appareil invité). La liste des appareils et leurs
 * jetons (hachés) ne sont pas dans la généalogie : dossier de données de l'ordinateur, reseau-local/appareils.json. */
function schema_v99(PDO $pdo): void
{
    if (!function_exists('access_log_schema')) { require_once __DIR__ . '/verrou.php'; }
    access_log_schema($pdo);
    if (!(bool) $pdo->query("SELECT count(*) FROM pragma_table_info('access_log') WHERE name='device'")->fetchColumn()) {
        $pdo->exec("ALTER TABLE access_log ADD COLUMN device TEXT NOT NULL DEFAULT ''");
    }
}

/**
 * Structure n°100 (chantier « très grosses bases » ; si un autre chantier voulait aussi le n°100, le sien prend le n°101) :
 * la table des jetons data_gen et ses déclencheurs (lib/calc_cache.php). Les calculs lourds du tableau de bord (actes en
 * ligne aux archives, dates à fêter…) sont gardés tant que les tables qu'ils lisent ne changent pas. Sans risque si on la
 * rejoue (CREATE … IF NOT EXISTS).
 */
function schema_v100(PDO $pdo): void
{
    if (!function_exists('calc_gen_install')) { require_once __DIR__ . '/calc_cache.php'; }
    calc_gen_install($pdo);
}

/**
 * Structure n°101 : 📱 le téléphone par le wifi (lib/telephone_wifi.php, maquette docs/design/telephone-wifi.html) : la boîte
 * « 📥 À trier » (phone_inbox), où arrivent les photos déposées par un téléphone de terrain, hors de l'arbre tant qu'on ne les
 * relie pas. Les fichiers eux-mêmes sont dans le dossier de données (a-trier/), jamais servis tels quels. Sans risque si on
 * la rejoue (CREATE … IF NOT EXISTS).
 */
function schema_v101(PDO $pdo): void
{
    if (!function_exists('tw_schema')) { require_once __DIR__ . '/telephone_wifi.php'; }
    tw_schema($pdo);
}

/**
 * Structure n°102 : 📄 un seul texte par document (maquette docs/design/dossier-et-transcriptions.html, B1). Quand un document
 * avait la case de la visionneuse (media.transcription) et une transcription de l'Atelier (act_transcriptions) qui différaient,
 * les deux sont gardés l'un sous l'autre dans l'acte (le texte de l'Atelier d'abord, puis celui de la visionneuse), et la copie du
 * média devient le texte des actes. Rien n'est effacé ni écrasé. Sans risque si on la rejoue (lib/transcriptions.php,
 * act_doc_text_merge_all : rien à faire une fois la copie à jour). Aucune table si l'Atelier n'a jamais servi.
 */
function schema_v102(PDO $pdo): void
{
    if (!function_exists('act_doc_text_merge_all')) { require_once __DIR__ . '/transcriptions.php'; }
    act_doc_text_merge_all($pdo);
}

/**
 * Structure n°103 : le type d'événement « Acte de notoriété » (personne) — l'acte dressé devant un notaire ou un juge, par témoins,
 * qui remplace un acte de naissance introuvable ou établit la liste des héritiers. Ajouté seulement s'il n'existe pas (même libellé
 * ou même slug) : rien n'est modifié ; rejouable.
 */
function schema_v103(PDO $pdo): void
{
    $has = $pdo->prepare("SELECT id FROM event_types WHERE scope='person' AND (slug='acte-notoriete' OR label='Acte de notoriété' COLLATE NOCASE) LIMIT 1");
    $has->execute();
    if ($has->fetchColumn()) { return; }
    $pdo->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag,icon,color,is_custom,is_active,is_artistic,custom_fields) VALUES('person','acte-notoriete','Acte de notoriété','EVEN','diamond','#0066cc',0,1,0,'')")->execute();
}

/**
 * Structure n°104 : 📑 un document en plusieurs pages (Atelier de transcription, vague 3 ; lib/media_pages.php). La table
 * media_pages relie des médias en un ensemble ordonné (recto / verso, page 1…N, annexe, nom libre) ; une page n'appartient qu'à
 * un ensemble. Ajoutée seulement : aucune donnée n'est changée (les cartes postales gardent postcard_group / postcard_side).
 * Rejouable (CREATE … IF NOT EXISTS).
 */
function schema_v104(PDO $pdo): void
{
    if (!function_exists('media_pages_install')) { require_once __DIR__ . '/media_pages.php'; }
    media_pages_install($pdo);
}

/** 🔗 documents liés (lib/doc_links.php) : la table doc_links */
function schema_v105(PDO $pdo): void
{
    if (!function_exists('doc_links_install')) { require_once __DIR__ . '/doc_links.php'; }
    doc_links_install($pdo);
}

/** 111 : 👤 Personnes — 🔒 événement confidentiel (events.is_private : caché en consultation, dans les exports, les partages et
 *  le site) et 📝 note de recherche par fait (events.research_note : « à vérifier : cote, piste »), audit des onglets §2 */
function schema_v111(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('is_private', $cols, true)) { $pdo->exec('ALTER TABLE events ADD COLUMN is_private INTEGER NOT NULL DEFAULT 0'); }
    if (!in_array('research_note', $cols, true)) { $pdo->exec("ALTER TABLE events ADD COLUMN research_note TEXT NOT NULL DEFAULT ''"); }
}

/** 112 : 🕵️ Enquêtes — la couleur et l'icône d'un dossier de pièces (investigation_media_folders.color : « #rrggbb » ou vide ;
 *  .icon : un emoji, vide = 📁) */
function schema_v112(PDO $pdo): void
{
    $cols = array_column($pdo->query('PRAGMA table_info(investigation_media_folders)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('color', $cols, true)) { $pdo->exec("ALTER TABLE investigation_media_folders ADD COLUMN color TEXT NOT NULL DEFAULT ''"); }
    if (!in_array('icon', $cols, true)) { $pdo->exec("ALTER TABLE investigation_media_folders ADD COLUMN icon TEXT NOT NULL DEFAULT ''"); }
}

/** 113 : 🔎 Enquête photo — enquêtes, leurs images (calques), indices, hypothèses, liens, journal ; 📒 repères ; 📮 photographes (lib/enquete_photo.php) */
function schema_v113(PDO $pdo): void
{
    if (!function_exists('ep_install')) { require_once __DIR__ . '/enquete_photo.php'; }
    ep_install($pdo);
}

/** 114 : 🔎 Enquête photo — 📮 les décors de studio d'un photographe (photo_photographers.backdrops, lib/enquete_photo.php) */
/** 115 : 📒 albums photo (lib/albums.php) : un album = des photos dans l'ordre, un titre, une couverture, des dates, des légendes, une mise en page */
function schema_v115(PDO $pdo): void
{
    if (!function_exists('albums_install')) { require_once __DIR__ . '/albums.php'; }
    albums_install($pdo);
}

function schema_v114(PDO $pdo): void
{
    if (!function_exists('ep_install_114')) { require_once __DIR__ . '/enquete_photo.php'; }
    if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='photo_photographers'")->fetchColumn()) { ep_install($pdo); }
    ep_install_114($pdo);
}

/** 109 : ➕ recueils — l'avancement dans le temps (recueil_progress), « confiée à » d'une page, l'objectif d'un recueil */
/** 110 : 🎞 Studio d'animation, les projets */
function schema_v110(PDO $pdo): void
{
    if (!function_exists('anim_install')) { require_once __DIR__ . '/anim_studio.php'; }
    anim_install($pdo);
}

function schema_v109(PDO $pdo): void
{
    if (!function_exists('recueil_etat_install')) { require_once __DIR__ . '/recueil_etat.php'; }
    if (!function_exists('recueil_plus_install')) { require_once __DIR__ . '/recueil_plus.php'; }
    recueil_plus_install($pdo);
}

/** 108 : 🏛 la fiche d'identité d'un recueil (service d'archives, fonds, série, liens, autre exemplaire, communicabilité, réutilisation, support, état…) */
function schema_v108(PDO $pdo): void
{
    if (!function_exists('recueil_fiche_install')) { require_once __DIR__ . '/recueil_fiche.php'; }
    recueil_fiche_install($pdo);
}

/** 107 : 📑 le sommaire d'un recueil (chapitres sur plusieurs niveaux, passages décrits) */
function schema_v107(PDO $pdo): void
{
    if (!function_exists('recueil_toc_install')) { require_once __DIR__ . '/recueil_toc.php'; }
    recueil_toc_install($pdo);
}

/** 106 : 🗂 l'état des pages d'un recueil (état choisi, absence et sa raison, lisibilité, photo à refaire, lacune) ; numérotation et pages attendues */
function schema_v106(PDO $pdo): void
{
    if (!function_exists('recueil_etat_install')) { require_once __DIR__ . '/recueil_etat.php'; }
    recueil_etat_install($pdo);
}

/**
 * ⏱ Index de la fiche d'une personne (api.php : person_detail, cemetery_data), posés à chaque mise à jour de structure
 * (migrate_database, pas de numéro de structure ; avant : à la lecture d'une fiche, mais un GET n'écrit rien) : la fiche cherche ses sépultures et ses fiches en ligne par person_id, et
 * EXPLAIN QUERY PLAN montrait un parcours de toute la table (grave_persons n'a que (grave_id, person_id) ; person_online_sheets rien).
 */
function fiche_indexes_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_grave_persons_person ON grave_persons(person_id)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_person_online_sheets_person ON person_online_sheets(person_id, updated_at)');
    } catch (Throwable $_) { /* base en lecture seule ou occupée : la fiche se lit quand même, sans l'index */ }
}
