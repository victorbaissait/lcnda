<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📒 Fiches (onglet « Fiches », masqué au départ) : une page sur un sujet — « La Pologne avant les guerres
 * napoléoniennes », un métier, un lieu… — faite de blocs rangés sur une grille : texte, images et documents,
 * personnes, frise de dates, citation, liens, intertitre, et tout ce que l'app sait montrer (écrans, listes,
 * Mes listes, widgets et graphiques à soi). Table topic_sheets (structure n°42) ; les images sont des médias
 * rattachés à la fiche (family_collection_media, type « topic_sheet », rôle = le bloc).
 * Audit des onglets (§13) : 🕘 versions (topic_sheet_versions, créée à la demande : l'état d'avant chaque enregistrement,
 * au plus une toutes les 2 minutes, 60 par fiche ; « ↺ Revenir » garde l'état actuel d'abord) ; suppression d'une fiche ou
 * d'un modèle gardée pour « ↶ Annuler » (undelete) ; bloc 🤖 « Les personnes de la base qui… » (auto, tenu à jour) ;
 * ↩ « Cité dans » (cited_in : notes, enquêtes, lieux, autres fiches qui nomment la fiche) ; texte des blocs pour chercher.
 * 📁 Dossiers et sous-dossiers (facultatifs, profondeur libre) : table topic_sheet_folders et colonne topic_sheets.folder, créées à la
 * demande (topic_folders_ensure, sans changer le numéro de structure) ; une fiche sans dossier reste « à la racine ». L'arbre entier
 * s'enregistre d'un coup (save_topic_folders : chaque geste et son « ↶ Annuler »), nettoyé comme celui de Graphiques (app-side-folders.js).
 * ⭐ « Mes blocs » (Réglages → Éditeur de blocs, cibles « Fiches ») : un bloc kit de sorte « mine » (lib/enquetes_plus.php, enqp_custom_one).
 */

const TOPIC_BLOCK_TYPES = ['text', 'images', 'people', 'dates', 'quote', 'links', 'divider', 'screen', 'widget', 'diagram', 'photomap', 'auto', 'data', 'kit', 'basket']; // kit : 🧱 un bloc riche commun avec l'enquête (lib/enquetes_plus.php, enqp_custom_one hôte « fiche ») ; photomap : 📸 carte de photos (lib/photomaps.php) ; data : 📊 une liste de données (topic_clean_data)
const TOPIC_DATA_MAX_ROWS = 500;      // 📊 une copie figée : au plus 500 lignes,
const TOPIC_DATA_MAX_BYTES = 300000;  //    et 300 Ko une fois écrite (sinon les dernières lignes sont laissées de côté)
const TOPIC_WIDTHS = ['3', '4', '6', '8', '9', '12'];

function topic_text($v, int $max): string
{
    return mb_substr(trim(str_replace("\r", '', (string) (is_scalar($v) ? $v : ''))), 0, $max);
}

/** 📊 un bloc « Données » (heritage-fiches.js) : la liste et ses filtres ; en mode « Figé », la copie datée des lignes (chaque ligne
 *  garde sa source ↗, seulement des adresses http(s)) ; la colonne « 👪 Dans la famille » ne nomme jamais une personne vivante ni une
 *  fiche confidentielle (lib/donnees_plus.php : la même règle que les listes partagées sur le site familial). */
function topic_clean_data(array $b): array
{
    $key = static fn($v, int $max = 80) => preg_match('/^[A-Za-z0-9_\-~]{1,' . $max . '}$/', (string) (is_scalar($v) ? $v : '')) ? (string) $v : '';
    $year = static fn($v) => ($v === null || $v === '' || !is_numeric($v)) ? null : max(-9999, min(2999, (int) $v));
    $url = static fn($v) => preg_match('#^https?://[^\s"\'<>]+$#i', $u = topic_text($v, 1500)) ? $u : '';
    $c = is_array($b['center'] ?? null) ? $b['center'] : null;
    $center = $c && is_numeric($c['lat'] ?? null) && is_numeric($c['lon'] ?? null) && abs((float) $c['lat']) <= 90 && abs((float) $c['lon']) <= 180
        ? ['lat' => round((float) $c['lat'], 6), 'lon' => round((float) $c['lon'], 6), 'title' => topic_text($c['title'] ?? '', 160)] : null;
    $out = ['mode' => ($b['mode'] ?? '') === 'frozen' ? 'frozen' : 'live', 'list' => $key($b['list'] ?? ''), 'ask' => topic_text($b['ask'] ?? '', 300), 'q' => topic_text($b['q'] ?? '', 120),
        'from' => $year($b['from'] ?? null), 'to' => $year($b['to'] ?? null), 'near' => in_array($b['near'] ?? '', ['place', 'subject'], true) ? $b['near'] : '', 'center' => $center,
        'km' => max(1, min(2000, (int) ($b['km'] ?? 30) ?: 30)), 'family' => !empty($b['family']), 'famcol' => !empty($b['famcol']),
        'cols' => array_values(array_filter(array_map(static fn($k) => $key($k, 60), array_slice(is_array($b['cols'] ?? null) ? $b['cols'] : [], 0, 16)))),
        'limit' => max(1, min(TOPIC_DATA_MAX_ROWS, (int) ($b['limit'] ?? 20) ?: 20)), 'sort' => $key($b['sort'] ?? '', 60), 'dir' => ($b['dir'] ?? '') === 'desc' ? 'desc' : 'asc',
        'view' => in_array($b['view'] ?? '', ['table', 'list', 'map', 'timeline'], true) ? $b['view'] : 'table'];
    if ($out['near'] === 'place' && !$center) { $out['near'] = ''; }
    $s = is_array($b['snap'] ?? null) ? $b['snap'] : null;
    if ($out['mode'] !== 'frozen' || !$s) { return $out; }
    $cols = [];
    foreach (array_slice(is_array($s['cols'] ?? null) ? array_values($s['cols']) : [], 0, 16) as $col) {
        if (is_array($col)) { $cols[] = ['k' => $key($col['k'] ?? '', 60) ?: 'c' . count($cols), 'l' => topic_text($col['l'] ?? '', 120)]; }
    }
    $fam = array_search('_fam', array_column($cols, 'k'), true);
    $hidden = [];
    if ($fam !== false) { // 👪 jamais un nom caché (vivant, ou fiche confidentielle) dans la colonne « Dans la famille »
        try { if (!function_exists('dplus_hidden_names')) { require_once __DIR__ . '/donnees_plus.php'; } $hidden = dplus_hidden_names(db()); } catch (Throwable $e) { $hidden = null; }
    }
    $rows = [];
    foreach (array_slice(is_array($s['rows'] ?? null) ? array_values($s['rows']) : [], 0, TOPIC_DATA_MAX_ROWS) as $r) {
        if (!is_array($r)) { continue; }
        $cells = array_map(static fn($v) => topic_text($v, 400), array_slice(is_array($r['c'] ?? null) ? array_values($r['c']) : [], 0, count($cols)));
        $cells = array_pad($cells, count($cols), '');
        if ($fam !== false && $cells[$fam] !== '' && ($hidden === null || ($hidden && dplus_names_hit($cells[$fam], $hidden)))) { $cells[$fam] = '—'; }
        $g = is_array($r['g'] ?? null) && count($r['g']) === 2 && is_numeric($r['g'][0]) && is_numeric($r['g'][1]) && abs((float) $r['g'][0]) <= 90 && abs((float) $r['g'][1]) <= 180 ? [round((float) $r['g'][0], 5), round((float) $r['g'][1], 5)] : null;
        $rows[] = ['c' => $cells, 's' => topic_text($r['s'] ?? '', 200), 'u' => $url($r['u'] ?? ''), 'g' => $g, 'y' => $year($r['y'] ?? null)];
    }
    $snap = ['at' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($s['at'] ?? '')) ? (string) $s['at'] : date_ici('Y-m-d'), 'list' => $key($s['list'] ?? ''), 'label' => topic_text($s['label'] ?? '', 200),
        'icon' => topic_text($s['icon'] ?? '', 16), 'source' => topic_text($s['source'] ?? '', 400), 'sourceUrl' => $url($s['sourceUrl'] ?? ''), 'licence' => topic_text($s['licence'] ?? '', 200),
        'crit' => topic_text($s['crit'] ?? '', 600), 'total' => max(0, (int) ($s['total'] ?? count($rows))), 'cols' => $cols, 'rows' => $rows];
    while ($snap['rows'] && strlen((string) json_encode($snap, JSON_UNESCAPED_UNICODE)) > TOPIC_DATA_MAX_BYTES) { // trop gros : les dernières lignes s'en vont
        array_splice($snap['rows'], -max(1, intdiv(count($snap['rows']), 10)));
    }
    $out['snap'] = $snap;
    return $out;
}

/** ✂️ Un texte ou une liste qui dépasse la place prévue par topic_clean_block : refusé avec sa taille, jamais coupé sans un mot */
function topic_check_sizes($b): void
{
    if (!is_array($b)) { return; }
    $fmt = static fn(int $n) => number_format($n, 0, ',', ' ');
    $of = ($t = topic_text($b['title'] ?? '', 60)) !== '' ? ' du bloc « ' . $t . ' »' : '';
    $len = static fn($v) => is_scalar($v) ? mb_strlen(trim(str_replace("\r", '', (string) $v))) : 0;
    $text = static function ($v, int $max, string $what, string $how) use ($fmt, $of, $len): void {
        if (($n = $len($v)) > $max) { throw new RuntimeException($what . $of . ' contient trop de texte (' . $fmt($n) . ' caractères) : ' . $fmt($max) . ' au plus. ' . $how); }
    };
    $many = static function ($list, int $max, string $what) use ($fmt, $of): void {
        if (is_array($list) && count($list) > $max) { throw new RuntimeException('Trop de ' . $what . $of . ' (' . $fmt(count($list)) . ') : ' . $max . ' au plus. Mets la suite dans un autre bloc.'); }
    };
    switch ($b['type'] ?? '') {
        case 'text': $text($b['text'] ?? '', 60000, 'Le texte', 'Mets la suite dans un autre bloc.'); break;
        case 'quote': $text($b['text'] ?? '', 8000, 'La citation', 'Mets la suite dans un bloc de texte.'); break;
        case 'people': $many($b['ids'] ?? [], 300, 'personnes'); break;
        case 'dates':
            $many($b['rows'] ?? [], 400, 'dates');
            foreach (is_array($b['rows'] ?? null) ? $b['rows'] : [] as $r) { if (is_array($r)) { $text($r['date'] ?? '', 60, 'Une date', 'Raccourcis-la.'); $text($r['text'] ?? '', 1000, 'Une ligne', 'Raccourcis-la.'); } }
            break;
        case 'links':
            $many($b['rows'] ?? [], 200, 'liens');
            foreach (is_array($b['rows'] ?? null) ? $b['rows'] : [] as $r) { if (is_array($r)) { $text($r['label'] ?? '', 200, 'Le nom d’un lien', 'Raccourcis-le.'); $text($r['url'] ?? '', 1500, 'L’adresse d’un lien', 'Raccourcis-la.'); $text($r['note'] ?? '', 500, 'La note d’un lien', 'Raccourcis-la.'); } }
            break;
    }
}

/** Un bloc remis d'aplomb (ce qui n'est pas prévu est laissé de côté) */
function topic_clean_block($b): ?array
{
    if (!is_array($b) || !in_array($b['type'] ?? '', TOPIC_BLOCK_TYPES, true)) { return null; }
    $id = (string) ($b['id'] ?? '');
    if (!preg_match('/^b_[a-z0-9]{3,24}$/', $id)) { $id = 'b_' . bin2hex(random_bytes(5)); }
    $color = (string) ($b['color'] ?? '');
    $out = ['id' => $id, 'type' => $b['type'], 'title' => topic_text($b['title'] ?? '', 200),
        'width' => in_array((string) ($b['width'] ?? ''), TOPIC_WIDTHS, true) ? (string) $b['width'] : '12',
        'color' => preg_match('/^#[0-9a-f]{6}$/i', $color) ? $color : ''];
    // 🖌 le cadre du bloc (trait, couleur, coins…, lib/cadres.php) ; un intertitre : « Cadre autour de la section » (frame) et son style
    $cadre = function_exists('cadre_clean') ? cadre_clean($b['cadre'] ?? null) : [];
    if ($cadre) { $out['cadre'] = $cadre; }
    if ($b['type'] === 'divider' && !empty($b['frame'])) { $out['frame'] = true; }
    switch ($b['type']) {
        case 'text': $out['text'] = topic_text($b['text'] ?? '', 500000); break;
        case 'quote': $out['text'] = topic_text($b['text'] ?? '', 60000); $out['source'] = topic_text($b['source'] ?? '', 1000); break;
        case 'images': $out['layout'] = in_array($b['layout'] ?? '', ['grid', 'large', 'strip'], true) ? $b['layout'] : 'grid'; $out['caption'] = topic_text($b['caption'] ?? '', 1000); break;
        case 'people':
            $out['ids'] = array_values(array_unique(array_filter(array_map('intval', array_slice(is_array($b['ids'] ?? null) ? $b['ids'] : [], 0, 5000)))));
            $out['note'] = topic_text($b['note'] ?? '', 2000); break;
        case 'dates':
            $rows = [];
            foreach (array_slice(is_array($b['rows'] ?? null) ? $b['rows'] : [], 0, 5000) as $r) {
                if (!is_array($r)) { continue; }
                $d = topic_text($r['date'] ?? '', 60); $t = topic_text($r['text'] ?? '', 20000);
                if ($d !== '' || $t !== '') { $rows[] = ['date' => $d, 'text' => $t]; }
            }
            $out['rows'] = $rows; break;
        case 'links':
            $rows = [];
            foreach (array_slice(is_array($b['rows'] ?? null) ? $b['rows'] : [], 0, 2000) as $r) {
                if (!is_array($r)) { continue; }
                $u = topic_text($r['url'] ?? '', 1500);
                if ($u !== '' && !preg_match('#^https?://#i', $u)) { continue; } // seulement des adresses web
                $l = topic_text($r['label'] ?? '', 200);
                if ($u !== '' || $l !== '') { $rows[] = ['label' => $l, 'url' => $u, 'note' => topic_text($r['note'] ?? '', 500)]; }
            }
            $out['rows'] = $rows; break;
        case 'basket': $out['basket'] = max(0, (int) ($b['basket'] ?? 0)); $out['limit'] = max(1, min(500, (int) ($b['limit'] ?? 50))); break; // 🧺 un panier (heritage-connexions.js), tenu à jour
        case 'photomap': // 📸 une carte de photos (ou toutes : mapId vide), sa période, le filtre photos / vidéos
            $c = is_array($b['config'] ?? null) ? $b['config'] : [];
            $out['config'] = ['mapId' => max(0, (int) ($c['mapId'] ?? 0)) ?: null, 'mapName' => topic_text($c['mapName'] ?? '', 160),
                'type' => in_array($c['type'] ?? '', ['all', 'image', 'video'], true) ? $c['type'] : 'all', 'period' => topic_text($c['period'] ?? '', 120),
                'height' => max(220, min(1200, (int) ($c['height'] ?? 380))), 'track' => !empty($c['track'])];
            break;
        case 'screen':
            $t = topic_text($b['target'] ?? '', 200);
            $out['target'] = preg_match('/^[a-z_]+:[A-Za-z0-9_:.\-]{1,160}$/', $t) ? $t : 'module:carte';
            $out['height'] = max(240, min(2000, (int) ($b['height'] ?? 560)));
            $out['sidebar'] = !empty($b['sidebar']);
            $out['personName'] = topic_text($b['personName'] ?? '', 200);
            foreach (['layout'] as $k) { if (isset($b[$k]) && is_array($b[$k])) { $j = json_encode($b[$k]); if ($j !== false && strlen($j) < 4000) { $out[$k] = $b[$k]; } } }
            break;
        case 'diagram':
            $out['diagram'] = max(0, (int) ($b['diagram'] ?? 0)); break;
        case 'auto': // 🤖 « Les personnes de la base qui… » : métier, lieu, période ; la liste est recalculée à chaque ouverture
            $out['occupation'] = topic_text($b['occupation'] ?? '', 120); $out['place'] = topic_text($b['place'] ?? '', 120);
            $out['from'] = max(0, min(2999, (int) ($b['from'] ?? 0))); $out['to'] = max(0, min(2999, (int) ($b['to'] ?? 0)));
            $out['limit'] = max(5, min(300, (int) ($b['limit'] ?? 60))); $out['note'] = topic_text($b['note'] ?? '', 2000); break;
        case 'data': $out += topic_clean_data($b); break;
        case 'kit': { // 🧱 tableau, fiche à champs, questions-réponses, bloc composé, carte, recherche enregistrée, extrait d'acte, grille des sources, petit arbre…
            $refs = ['media' => [], 'place' => []];
            if (!function_exists('enqp_custom_one')) { require_once __DIR__ . '/enquetes_plus.php'; }
            $k = enqp_custom_one(null, $b['kit'] ?? null, false, $refs, 'fiche');
            if (!$k) { return null; }
            $out['kit'] = $k; break;
        }
        case 'widget':
            $w = (string) ($b['widget'] ?? '');
            $out['widget'] = preg_match('/^cw_[a-z0-9]{4,24}$/', $w) ? $w : ''; break;
    }
    return $out;
}

/* ─── 📁 Dossiers des fiches ─── */
const TOPIC_FOLDERS_MAX = 500;
const TOPIC_FOLDERS_DEPTH = 32; // « profondeur libre » : une borne seulement contre les arbres absurdes
function topic_folders_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS topic_sheet_folders (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', parent TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0)");
    $cols = array_column($pdo->query('PRAGMA table_info(topic_sheets)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('folder', $cols, true)) { $pdo->exec("ALTER TABLE topic_sheets ADD COLUMN folder TEXT NOT NULL DEFAULT ''"); }
    $done = true;
}
/** l'arbre remis d'aplomb : ids f_…, noms bornés, parents qui existent, pas de boucle, profondeur bornée */
function topic_folders_clean($raw): array
{
    $out = []; $seen = [];
    foreach (array_slice(is_array($raw) ? array_values($raw) : [], 0, TOPIC_FOLDERS_MAX) as $f) {
        if (!is_array($f)) { continue; }
        $id = (string) ($f['id'] ?? '');
        if (!preg_match('/^f_[a-z0-9]{1,16}$/', $id) || isset($seen[$id])) { continue; }
        $seen[$id] = true;
        $name = trim(preg_replace('/\s+/u', ' ', preg_replace('/[\x00-\x1f\x7f]+/u', ' ', topic_text($f['name'] ?? '', 200))));
        $parent = (string) ($f['parent'] ?? '');
        $out[$id] = ['id' => $id, 'name' => mb_substr($name, 0, 60) ?: 'Dossier', 'parent' => preg_match('/^f_[a-z0-9]{1,16}$/', $parent) && $parent !== $id ? $parent : ''];
    }
    foreach ($out as $id => $f) { if ($f['parent'] !== '' && !isset($out[$f['parent']])) { $out[$id]['parent'] = ''; } }
    foreach (array_keys($out) as $id) { // pas de boucle, pas plus de TOPIC_FOLDERS_DEPTH niveaux
        $path = [$id => true]; $p = $out[$id]['parent']; $n = 1;
        while ($p !== '') { if (isset($path[$p]) || ++$n > TOPIC_FOLDERS_DEPTH) { $out[$id]['parent'] = ''; break; } $path[$p] = true; $p = $out[$p]['parent']; }
    }
    return array_values($out);
}
function topic_folders_get(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'topic_sheet_folders')) { return ['folders' => [], 'of' => (object) []]; } // 🔒 une lecture ne crée rien : les dossiers (et la colonne folder) naissent au premier rangement (POST)
    topic_folders_ensure($pdo);
    $folders = array_map(static fn($r) => ['id' => (string) $r['id'], 'name' => (string) $r['name'], 'parent' => (string) $r['parent'] ?: null], $pdo->query('SELECT id, name, parent FROM topic_sheet_folders ORDER BY position, rowid')->fetchAll(PDO::FETCH_ASSOC));
    $of = [];
    foreach ($pdo->query("SELECT id, folder FROM topic_sheets WHERE folder<>''")->fetchAll(PDO::FETCH_ASSOC) as $r) { $of[(string) $r['id']] = (string) $r['folder']; }
    $known = array_flip(array_column($folders, 'id'));
    return ['folders' => $folders, 'of' => (object) array_filter($of, static fn($f) => isset($known[$f]))];
}
/** 📁 enregistrer l'arbre (tout l'arbre) et, pour les fiches nommées dans « of », leur dossier ('' : à la racine) */
function save_topic_folders(PDO $pdo, array $data): array
{
    topic_folders_ensure($pdo);
    $folders = topic_folders_clean($data['folders'] ?? []);
    $known = array_flip(array_column($folders, 'id'));
    $own = !$pdo->inTransaction(); // api.php ouvre déjà une transaction pour les écritures
    if ($own) { $pdo->beginTransaction(); }
    try {
        $pdo->exec('DELETE FROM topic_sheet_folders');
        $ins = $pdo->prepare('INSERT INTO topic_sheet_folders(id, name, parent, position) VALUES(?,?,?,?)');
        foreach ($folders as $i => $f) { $ins->execute([$f['id'], $f['name'], $f['parent'], $i]); }
        $set = $pdo->prepare("UPDATE topic_sheets SET folder=? WHERE id=? AND folder<>?");
        foreach (array_slice(is_array($data['of'] ?? null) ? $data['of'] : [], 0, 20000, true) as $sid => $fid) {
            $fid = is_string($fid) && isset($known[$fid]) ? $fid : '';
            $set->execute([$fid, (int) $sid, $fid]);
        }
        // une fiche rangée dans un dossier qui n'existe plus : à la racine
        $all = $folders ? implode(',', array_map(static fn($f) => $pdo->quote($f['id']), $folders)) : "''";
        $pdo->exec("UPDATE topic_sheets SET folder='' WHERE folder<>'' AND folder NOT IN ($all)");
        if ($own) { $pdo->commit(); }
    } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    log_change($pdo, 'meta', 0, 'update', 'Dossiers des fiches rangés');
    return topic_folders_get($pdo);
}

function topic_sheets_list(PDO $pdo): array
{
    $hasFolders = db_table_exists($pdo, 'topic_sheet_folders'); // 🔒 une lecture ne crée rien : sans dossiers, pas de colonne folder à ajouter pour lire
    if ($hasFolders) { topic_folders_ensure($pdo); } // 📁 la colonne folder
    $rows = array_values(array_filter($pdo->query('SELECT id, title, subtitle, icon, color, data_json, updated_at, ' . ($hasFolders ? 'folder' : "'' AS folder") . ' FROM topic_sheets ORDER BY title COLLATE NOCASE, id')->fetchAll(),
        static fn($r) => empty((json_decode((string) $r['data_json'], true) ?: [])['template'])));
    $media = heritage_media($pdo, 'topic_sheet', array_column($rows, 'id'));
    $labels = function_exists('collection_labels') ? collection_labels($pdo, 'topic_sheet', array_column($rows, 'id')) : []; // Listes › Fiches thématiques : Filtrer › Étiquette (H10)
    return array_map(static function ($r) use ($media, $labels) {
        $d = json_decode((string) $r['data_json'], true) ?: [];
        $blocks = is_array($d['blocks'] ?? null) ? $d['blocks'] : [];
        $pids = [];
        foreach ($blocks as $b) { if (is_array($b) && ($b['type'] ?? '') === 'people' && is_array($b['ids'] ?? null)) { $pids = array_merge($pids, array_map('intval', $b['ids'])); } }
        $tags = []; // 🏷 les mots-clés des blocs « Mots-clés » (filtre de la liste)
        foreach ($blocks as $b) { if (is_array($b) && ($b['type'] ?? '') === 'kit' && (($b['kit']['kind'] ?? '') === 'tags')) { foreach (is_array($b['kit']['tags'] ?? null) ? $b['kit']['tags'] : [] as $t) { if (is_string($t) && $t !== '') { $tags[mb_strtolower($t)] = $t; } } } }
        return ['id' => (int) $r['id'], 'title' => $r['title'], 'subtitle' => $r['subtitle'], 'icon' => $r['icon'], 'color' => $r['color'], 'folder' => (string) ($r['folder'] ?? ''),
            'blocks' => count($blocks), 'cover' => topic_sheet_cover($media[(int) $r['id']] ?? []), 'labels' => $labels[(int) $r['id']] ?? [], 'updated_at' => $r['updated_at'],
            'text' => mb_substr(topic_plain_text($blocks), 0, 20000), 'people_ids' => array_values(array_unique(array_filter($pids))), 'tags' => array_values($tags)]; // 🔍 chercher dans le contenu ; 📒 sur la fiche d'une personne
    }, $rows);
}

/** le texte d'une fiche, sans mise en forme (🔍 chercher dans les fiches, aperçu des 🕘 versions, export Markdown) */
function topic_plain_text(array $blocks): string
{
    $out = [];
    foreach ($blocks as $b) {
        if (!is_array($b)) { continue; }
        if (($b['title'] ?? '') !== '') { $out[] = (string) $b['title']; }
        foreach (['text', 'source', 'caption', 'note'] as $k) { if (is_string($b[$k] ?? null) && $b[$k] !== '') { $out[] = $b[$k]; } }
        foreach (is_array($b['rows'] ?? null) ? $b['rows'] : [] as $r) { if (is_array($r)) { $out[] = trim(implode(' ', array_filter(array_map(static fn($v) => is_scalar($v) ? (string) $v : '', $r)))); } }
        if (($b['type'] ?? '') === 'auto') { $out[] = trim(implode(' ', array_filter([(string) ($b['occupation'] ?? ''), (string) ($b['place'] ?? '')]))); }
        if (($b['type'] ?? '') === 'data') { $out[] = trim(implode(' ', array_filter([(string) ($b['ask'] ?? ''), (string) ($b['snap']['label'] ?? ''), (string) ($b['snap']['crit'] ?? '')]))); } // 📊
    }
    return trim(implode("\n", array_filter($out, static fn($t) => trim((string) $t) !== '')));
}

/* ─── 🕘 Versions et ↶ suppression gardée ─── */
function topic_versions_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS topic_sheet_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, sheet_id INTEGER NOT NULL, title TEXT NOT NULL DEFAULT '',
        subtitle TEXT NOT NULL DEFAULT '', icon TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', reason TEXT NOT NULL DEFAULT '',
        extra_json TEXT NOT NULL DEFAULT '', saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_topic_versions_sheet ON topic_sheet_versions(sheet_id, id)');
    $done = true;
}
/** garde l'état actuel d'une fiche ($force : même si la dernière version a moins de 2 minutes) → id de la version, ou 0 */
function topic_snapshot(PDO $pdo, int $id, string $reason = 'auto', bool $force = false, array $extra = []): int
{
    topic_versions_ensure($pdo);
    $s = $pdo->prepare('SELECT * FROM topic_sheets WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return 0; }
    if (!$force) {
        $l = $pdo->prepare("SELECT data_json, title, (julianday('now') - julianday(saved_at)) * 1440 AS mins FROM topic_sheet_versions WHERE sheet_id=? AND reason<>'deleted' ORDER BY id DESC LIMIT 1"); $l->execute([$id]);
        $last = $l->fetch(PDO::FETCH_ASSOC);
        if ($last && ((float) $last['mins'] < 2 || ((string) $last['data_json'] === (string) $r['data_json'] && (string) $last['title'] === (string) $r['title']))) { return 0; }
    }
    $pdo->prepare('INSERT INTO topic_sheet_versions(sheet_id, title, subtitle, icon, color, data_json, reason, extra_json) VALUES(?,?,?,?,?,?,?,?)')
        ->execute([$id, (string) $r['title'], (string) $r['subtitle'], (string) $r['icon'], (string) $r['color'], (string) $r['data_json'], mb_substr($reason, 0, 80), $extra ? json_encode($extra, JSON_UNESCAPED_UNICODE) : '']);
    $vid = (int) $pdo->lastInsertId();
    // 60 versions par fiche au plus (les suppressions gardées ne comptent pas)
    $pdo->prepare("DELETE FROM topic_sheet_versions WHERE sheet_id=? AND reason<>'deleted' AND id NOT IN (SELECT id FROM topic_sheet_versions WHERE sheet_id=? AND reason<>'deleted' ORDER BY id DESC LIMIT 60)")->execute([$id, $id]);
    return $vid;
}
function topic_versions_list(PDO $pdo, int $id): array
{
    try {
        if (!db_table_exists($pdo, 'topic_sheet_versions')) { return []; } // 🔒 une lecture ne crée rien
        $s = $pdo->prepare("SELECT id, title, data_json, reason, saved_at FROM topic_sheet_versions WHERE sheet_id=? AND reason<>'deleted' ORDER BY id DESC LIMIT 60"); $s->execute([$id]);
        return array_map(static function ($v) { $d = json_decode((string) $v['data_json'], true) ?: []; return ['id' => (int) $v['id'], 'title' => (string) $v['title'], 'reason' => (string) $v['reason'], 'saved_at' => (string) $v['saved_at'], 'blocks' => count($d['blocks'] ?? [])]; }, $s->fetchAll(PDO::FETCH_ASSOC));
    } catch (Throwable $e) { return []; }
}

/** 🤖 les personnes de la base qui… (métier, lieu d'un événement, période) */
function topic_auto_people(PDO $pdo, array $b): array
{
    $where = ["COALESCE(p.kind,'person')<>'animal'"]; $args = [];
    if (($b['occupation'] ?? '') !== '') {
        $like = '%' . $b['occupation'] . '%';
        $where[] = "(p.occupation LIKE ? OR EXISTS (SELECT 1 FROM events eo JOIN event_types t2 ON t2.id=eo.event_type_id WHERE eo.person_id=p.id AND t2.gedcom_tag='OCCU' AND (COALESCE(eo.description,'') LIKE ? OR COALESCE(eo.title,'') LIKE ?)))";
        array_push($args, $like, $like, $like);
    }
    $evWhere = []; $evArgs = [];
    if (($b['place'] ?? '') !== '') { $evWhere[] = 'pl.name LIKE ?'; $evArgs[] = '%' . $b['place'] . '%'; }
    if (!empty($b['from'])) { $evWhere[] = 'e.year >= ?'; $evArgs[] = (int) $b['from']; }
    if (!empty($b['to'])) { $evWhere[] = 'e.year <= ?'; $evArgs[] = (int) $b['to']; }
    if ($evWhere) { $where[] = 'EXISTS (SELECT 1 FROM events e LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id=p.id AND ' . implode(' AND ', $evWhere) . ')'; $args = array_merge($args, $evArgs); }
    if (count($where) < 2) { return []; } // rien de choisi : pas toute la base
    // mode consultation : ni vivants ni fiches confidentielles (mêmes règles que l'onglet Documents)
    $hide = '';
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { if (!function_exists('onglets_hidden_people_sql')) { require_once __DIR__ . '/onglets.php'; } $hide = onglets_hidden_people_sql($pdo, 'p'); }
    try {
        $s = $pdo->prepare('SELECT p.id FROM persons p WHERE ' . implode(' AND ', $where) . $hide . ' ORDER BY p.last_name COLLATE NOCASE, p.first_name COLLATE NOCASE LIMIT ' . (int) ($b['limit'] ?? 60));
        $s->execute($args);
        return array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    } catch (Throwable $e) { return []; }
}

/** ↩ « Cité dans » : ce qui nomme cette fiche (son titre, ou « fiche:N ») — notes, enquêtes, lieux, autres fiches */
function topic_cited_in(PDO $pdo, int $id, string $title): array
{
    $out = []; $t = trim($title);
    if (mb_strlen($t) < 4) { return []; }
    $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $t) . '%'; $ref = '%fiche:' . $id . '%';
    $esc = " ESCAPE '\\'";
    $q = static function (string $sql, array $args) use ($pdo): array { try { $s = $pdo->prepare($sql); $s->execute($args); return $s->fetchAll(PDO::FETCH_ASSOC); } catch (Throwable $e) { return []; } };
    $hide = '';
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { if (!function_exists('onglets_hidden_people_sql')) { require_once __DIR__ . '/onglets.php'; } $hide = onglets_hidden_people_sql($pdo, 'p'); }
    foreach ($q("SELECT n.entity_type, n.entity_id, n.title FROM notes n WHERE (n.body LIKE ?{$esc} OR n.title LIKE ?{$esc} OR n.body LIKE ?) LIMIT 60", [$like, $like, $ref]) as $r) {
        if ($r['entity_type'] === 'person') {
            $p = $q("SELECT p.id, trim(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) AS n FROM persons p WHERE p.id=?{$hide}", [(int) $r['entity_id']])[0] ?? null;
            if ($p) { $out[] = ['kind' => 'person', 'id' => (int) $p['id'], 'label' => '👤 ' . ($p['n'] ?: 'Sans nom'), 'via' => 'note']; }
        } elseif ($r['entity_type'] === 'place') {
            $p = $q('SELECT id, name FROM places WHERE id=?', [(int) $r['entity_id']])[0] ?? null;
            if ($p) { $out[] = ['kind' => 'place', 'id' => (int) $p['id'], 'label' => '📍 ' . $p['name'], 'via' => 'note']; }
        }
    }
    foreach ($q("SELECT id, name FROM places WHERE description LIKE ?{$esc} OR description LIKE ? LIMIT 30", [$like, $ref]) as $r) { $out[] = ['kind' => 'place', 'id' => (int) $r['id'], 'label' => '📍 ' . $r['name'], 'via' => 'description']; }
    foreach ($q("SELECT id, title FROM investigations WHERE title LIKE ?{$esc} OR question LIKE ?{$esc} OR known_facts LIKE ?{$esc} OR documents LIKE ?{$esc} OR known_facts LIKE ? LIMIT 30", [$like, $like, $like, $like, $ref]) as $r) { $out[] = ['kind' => 'investigation', 'id' => (int) $r['id'], 'label' => '🔍 ' . $r['title'], 'via' => 'enquête']; }
    foreach ($q("SELECT id, title, icon FROM topic_sheets WHERE id<>? AND (data_json LIKE ?{$esc} OR data_json LIKE ?) LIMIT 30", [$id, $like, $ref]) as $r) { $out[] = ['kind' => 'sheet', 'id' => (int) $r['id'], 'label' => ($r['icon'] ?: '📒') . ' ' . $r['title'], 'via' => 'fiche']; }
    $seen = []; $uniq = [];
    foreach ($out as $o) { $k = $o['kind'] . ':' . $o['id']; if (isset($seen[$k])) { continue; } $seen[$k] = true; $uniq[] = $o; }
    return array_slice($uniq, 0, 80);
}

/** Vignette d'une fiche : l'image de couverture choisie (⚙️ La fiche), sinon sa première image */
function topic_sheet_cover(array $media): ?array
{
    foreach ($media as $m) { if (($m['role'] ?? '') === 'cover') { return $m; } }
    foreach ($media as $m) { if (($m['media_type'] ?? '') === 'image') { return $m; } }
    return $media[0] ?? null;
}

/** ⭐ Les modèles de fiche (des fiches marquées « template », rangées à part) : leurs blocs servent à créer des fiches construites pareil */
function topic_sheet_templates(PDO $pdo): array
{
    $out = [];
    if (!function_exists('fp_print_clean')) { require_once __DIR__ . '/enquetes_plus.php'; } // 🖨 📕 lib/fiches_plus.php
    foreach ($pdo->query('SELECT id, title, subtitle, icon, color, data_json, updated_at FROM topic_sheets ORDER BY title COLLATE NOCASE, id') as $r) {
        $d = json_decode((string) $r['data_json'], true) ?: [];
        if (empty($d['template'])) { continue; }
        $out[] = ['id' => (int) $r['id'], 'title' => $r['title'], 'subtitle' => $r['subtitle'], 'icon' => $r['icon'], 'color' => $r['color'],
            'blocks' => array_values(array_filter(array_map('topic_clean_block', is_array($d['blocks'] ?? null) ? $d['blocks'] : []))), 'updated_at' => $r['updated_at'],
            'print' => (object) fp_print_clean($d['print'] ?? null), 'garde' => (object) fp_garde_clean($d['garde'] ?? null)]; // 🖨 📕 un modèle garde sa mise en page
    }
    return $out;
}

/** 🧱 les blocs riches (type kit) d'une fiche : médias et lieux relus dans la base (enqp_custom_fix) */
function topic_kits_fix(PDO $pdo, array $blocks): array
{
    if (!function_exists('enqp_custom_fix')) { require_once __DIR__ . '/enquetes_plus.php'; }
    $kits = []; $refs = ['media' => [], 'place' => []];
    foreach ($blocks as $i => $b) { if (($b['type'] ?? '') === 'kit') { $r = ['media' => [], 'place' => []]; $k = enqp_custom_one($pdo, json_decode(json_encode($b['kit']), true) ?: [], false, $r, 'fiche'); /* déjà nettoyé par topic_clean_block : les « (object) » (cases d'un tableau…) redeviennent des tableaux, sinon le 2e nettoyage les vidait */ if ($k) { $kits[$i] = $k; $refs['media'] = array_merge($refs['media'], $r['media']); $refs['place'] = array_merge($refs['place'], $r['place']); } } }
    if (!$kits) { return $blocks; }
    $fixed = enqp_custom_fix($pdo, array_values($kits), $refs);
    foreach (array_keys($kits) as $n => $i) { $blocks[$i]['kit'] = $fixed[$n]; }
    return $blocks;
}
/** 👥 en mode consultation (kiosque, appareil invité du réseau local) : les blocs « Personnes » perdent les personnes vivantes et
 *  les fiches confidentielles (onglets_hidden_people_sql) ; hors consultation, rien ne change. Essai : tests/test-blocs-fenetres.js */
function topic_people_kiosk(PDO $pdo, array $blocks): array
{
    if (!function_exists('kiosk_state') || empty(kiosk_state()['on'])) { return $blocks; }
    $ids = [];
    foreach ($blocks as $b) { if (($b['type'] ?? '') === 'people' && is_array($b['ids'] ?? null)) { $ids = array_merge($ids, array_map('intval', $b['ids'])); } }
    $ids = array_values(array_unique(array_filter($ids)));
    if (!$ids) { return $blocks; }
    if (!function_exists('onglets_hidden_people_sql')) { require_once __DIR__ . '/onglets.php'; }
    $ok = array_map('intval', $pdo->query('SELECT p.id FROM persons p WHERE p.id IN (' . implode(',', $ids) . ')' . onglets_hidden_people_sql($pdo, 'p'))->fetchAll(PDO::FETCH_COLUMN));
    foreach ($blocks as &$b) {
        if (($b['type'] ?? '') === 'people' && is_array($b['ids'] ?? null)) { $b['ids'] = array_values(array_filter(array_map('intval', $b['ids']), static fn($i) => in_array($i, $ok, true))); }
    }
    unset($b);
    return $blocks;
}
/** 🧱 en mode consultation (kiosque) : les blocs riches sans personne vivante ou confidentielle ni média privé (enqp_custom_kiosk) */
function topic_kits_kiosk(PDO $pdo, array $blocks): array
{
    if (!function_exists('kiosk_state') || empty(kiosk_state()['on'])) { return $blocks; }
    if (!function_exists('enqp_custom_kiosk')) { require_once __DIR__ . '/enquetes_plus.php'; }
    // 🔐 un bloc privé n'est jamais montré en consultation : le bloc entier disparaît
    $blocks = array_values(array_filter($blocks, static fn($b) => !(($b['type'] ?? '') === 'kit' && (($b['kit']['kind'] ?? '') === 'priv'))));
    $blocks = topic_people_kiosk($pdo, $blocks); // 👥 les blocs « Personnes » : ni vivant, ni fiche confidentielle (pas même leur numéro)
    $idx = []; foreach ($blocks as $i => $b) { if (($b['type'] ?? '') === 'kit') { $idx[] = $i; } }
    if (!$idx) { return $blocks; }
    $red = enqp_custom_kiosk($pdo, array_map(static fn($i) => $blocks[$i]['kit'], $idx));
    foreach ($idx as $n => $i) { $blocks[$i]['kit'] = $red[$n] ?? $blocks[$i]['kit']; }
    return $blocks;
}

function topic_sheet_detail(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM topic_sheets WHERE id=?'); $s->execute([$id]);
    $r = $s->fetch();
    if (!$r) { throw new RuntimeException('Fiche introuvable.'); }
    // 🕘 &version=N : le contenu d'une version gardée (aperçu de la fenêtre « Versions »)
    $vid = safe_int($_GET['version'] ?? 0);
    if ($vid) {
        if (!db_table_exists($pdo, 'topic_sheet_versions')) { throw new RuntimeException('Version introuvable.'); } // 🔒 une lecture ne crée rien
        $v = $pdo->prepare('SELECT * FROM topic_sheet_versions WHERE id=? AND sheet_id=?'); $v->execute([$vid, $id]); $vr = $v->fetch(PDO::FETCH_ASSOC);
        if (!$vr) { throw new RuntimeException('Version introuvable.'); }
        $vd = json_decode((string) $vr['data_json'], true) ?: [];
        $vb = topic_kits_kiosk($pdo, array_values(array_filter(array_map('topic_clean_block', is_array($vd['blocks'] ?? null) ? $vd['blocks'] : []))));
        return ['id' => $id, 'version' => $vid, 'title' => $vr['title'], 'subtitle' => $vr['subtitle'], 'blocks' => $vb, 'text' => topic_plain_text($vb), 'saved_at' => $vr['saved_at']];
    }
    $d = json_decode((string) $r['data_json'], true) ?: [];
    $blocks = array_values(array_filter(array_map('topic_clean_block', is_array($d['blocks'] ?? null) ? $d['blocks'] : [])));
    $blocks = topic_kits_fix($pdo, $blocks); // 🧱 les noms de fichier des images (◧ avant / après, 🎞 visite, 🎏 bandeau, 📐 plan…) relus dans la base : le nettoyage les vide
    // 🤖 les blocs « Les personnes de la base qui… » : recalculés à chaque ouverture
    foreach ($blocks as &$b) { if ($b['type'] === 'auto') { $b['ids'] = topic_auto_people($pdo, $b); } }
    unset($b);
    $blocks = topic_kits_kiosk($pdo, $blocks); // 🧱 en consultation : pas de personne vivante ou confidentielle, pas d'image privée
    // les personnes des blocs « Personnes » : nom, dates, portrait
    $ids = [];
    foreach ($blocks as $b) { if ($b['type'] === 'people' || $b['type'] === 'auto') { $ids = array_merge($ids, $b['ids']); } }
    $people = [];
    if ($ids) {
        $in = implode(',', array_map('intval', array_unique($ids)));
        foreach ($pdo->query("SELECT p.id, p.first_name, p.last_name, p.gender, p.occupation,
                (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM')) AS birth_year,
                (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI')) AS death_year
            FROM persons p WHERE p.id IN ($in)") as $p) { $people[(int) $p['id']] = $p; }
    }
    if (!function_exists('fp_print_clean')) { require_once __DIR__ . '/enquetes_plus.php'; } // 🖨 📕 lib/fiches_plus.php
    return ['rev' => vl_rev($pdo, 'topic_sheets', (int) $r['id']), 'id' => (int) $r['id'], 'title' => $r['title'], 'subtitle' => $r['subtitle'], 'icon' => $r['icon'], 'color' => $r['color'],
        'template' => !empty($d['template']), 'blocks' => $blocks, 'cadre' => function_exists('cadre_clean') ? (object) cadre_clean($d['cadre'] ?? null) : new stdClass(), 'people' => $people, 'media' => heritage_media($pdo, 'topic_sheet', [$id])[$id] ?? [],
        'labels' => function_exists('collection_labels') ? (collection_labels($pdo, 'topic_sheet', [$id])[$id] ?? []) : [], 'created_at' => $r['created_at'], 'updated_at' => $r['updated_at'],
        'cited_in' => topic_cited_in($pdo, $id, (string) $r['title']), 'versions' => count(topic_versions_list($pdo, $id)),
        'print' => (object) fp_print_clean($d['print'] ?? null), 'garde' => (object) fp_garde_fix($pdo, fp_garde_clean($d['garde'] ?? null))]; // 🖨 📕 (lib/fiches_plus.php)
}

/**
 * 🖼 Les images des blocs « Images » suivent leur bloc : bloc absent de $blocks → ses images quittent la fiche et sont gardées à part
 * (« detached » : rôle → lignes, dans data_json) ; bloc revenu (« ↶ Annuler », une version d'avant) → elles reviennent avec lui.
 * Rend ce qui reste à part (les 40 derniers blocs enlevés).
 */
function topic_images_follow(PDO $pdo, int $id, array $blocks, array $detached): array
{
    $keep = array_column(array_filter($blocks, static fn($b) => is_array($b) && ($b['type'] ?? '') === 'images'), 'id');
    $rows = $pdo->prepare("SELECT * FROM family_collection_media WHERE collection_type='topic_sheet' AND collection_id=? AND role LIKE 'b\\_%' ESCAPE '\\' ORDER BY position, id"); $rows->execute([$id]);
    $has = []; $gone = [];
    foreach ($rows->fetchAll(PDO::FETCH_ASSOC) as $m) { $role = (string) $m['role']; if (in_array($role, $keep, true)) { $has[$role] = true; } else { $gone[$role][] = array_diff_key($m, ['id' => 1, 'collection_type' => 1, 'collection_id' => 1, 'role' => 1]); } }
    foreach ($gone as $role => $list) { unset($detached[$role]); $detached[$role] = array_slice($list, 0, 500); }
    foreach ($keep as $role) {
        if (isset($detached[$role]) && !isset($has[$role])) {
            foreach (is_array($detached[$role]) ? $detached[$role] : [] as $m) {
                if (!is_array($m) || !record_exists($pdo, 'media', (int) ($m['media_id'] ?? 0))) { continue; } // une image supprimée depuis
                $m = ['collection_type' => 'topic_sheet', 'collection_id' => $id, 'role' => (string) $role] + $m;
                $cols = array_values(array_filter(array_keys($m), static fn($k) => preg_match('/^[a-z_]{1,40}$/', (string) $k) && $k !== 'id'));
                $pdo->prepare('INSERT INTO family_collection_media(' . implode(',', $cols) . ') VALUES(' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_map(static fn($k) => $m[$k], $cols));
            }
        }
        unset($detached[$role]);
    }
    if ($gone) { $pdo->prepare("DELETE FROM family_collection_media WHERE collection_type='topic_sheet' AND collection_id=? AND role IN (" . implode(',', array_fill(0, count($gone), '?')) . ')')->execute([$id, ...array_map('strval', array_keys($gone))]); }
    return array_slice($detached, -40, null, true);
}

function save_topic_sheet(PDO $pdo, array $data): array
{
    // 🕘 Versions : la liste, garder l'état actuel, revenir à une version ; ↶ remettre une fiche supprimée
    if (!empty($data['undelete'])) { return topic_undelete($pdo, safe_int($data['undelete'])); }
    if (!empty($data['versions_of'])) { return ['versions' => topic_versions_list($pdo, safe_int($data['versions_of']))]; }
    if (!empty($data['keep_version'])) { $vid = topic_snapshot($pdo, safe_int($data['id'] ?? 0), mb_substr(topic_text($data['label'] ?? 'gardée', 80), 0, 80) ?: 'gardée', true); return ['version' => $vid]; }
    if (!empty($data['restore_version'])) {
        $sid = safe_int($data['id'] ?? 0); $vid = safe_int($data['restore_version']);
        topic_versions_ensure($pdo);
        $v = $pdo->prepare("SELECT * FROM topic_sheet_versions WHERE id=? AND sheet_id=? AND reason<>'deleted'"); $v->execute([$vid, $sid]); $vr = $v->fetch(PDO::FETCH_ASSOC);
        if (!$vr) { throw new RuntimeException('Version introuvable.'); }
        $snap = topic_snapshot($pdo, $sid, 'avant retour', true);
        $s = $pdo->prepare('SELECT data_json FROM topic_sheets WHERE id=?'); $s->execute([$sid]); $now = json_decode((string) $s->fetchColumn(), true) ?: []; $back = json_decode((string) $vr['data_json'], true) ?: [];
        $detached = topic_images_follow($pdo, $sid, is_array($back['blocks'] ?? null) ? $back['blocks'] : [], is_array($now['detached'] ?? null) ? $now['detached'] : []); // 🖼 les images reviennent avec leurs blocs
        unset($back['detached']); if ($detached) { $back['detached'] = $detached; }
        $pdo->prepare('UPDATE topic_sheets SET title=?, subtitle=?, icon=?, color=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$vr['title'], $vr['subtitle'], $vr['icon'], $vr['color'], json_encode($back, JSON_UNESCAPED_UNICODE), $sid]);
        log_change($pdo, 'meta', 0, 'update', 'Fiche remise à une version précédente : ' . $vr['title']);
        return ['id' => $sid, 'snapshot' => $snap, 'rev' => vl_rev($pdo, 'topic_sheets', $sid)];
    }
    $id = safe_int($data['id'] ?? 0);
    $kept = vl_check($pdo, 'topic_sheets', $id, $data);
    $title = topic_text($data['title'] ?? '', 200);
    if ($title === '') { throw new RuntimeException('Donne un titre à la fiche.'); }
    $icon = topic_text($data['icon'] ?? '📒', 16) ?: '📒';
    $color = preg_match('/^#[0-9a-f]{6}$/i', (string) ($data['color'] ?? '')) ? (string) $data['color'] : '';
    if (is_array($data['blocks'] ?? null) && count($data['blocks']) > 300) { throw new RuntimeException('Trop de blocs dans cette fiche (300 au plus) : retires-en un avant d’en ajouter.'); } // 🙈 jamais de bloc perdu en silence
    if (is_array($data['blocks'] ?? null)) { array_map('topic_check_sizes', $data['blocks']); } // ✂️ ni de texte coupé
    $blocks = array_values(array_filter(array_map('topic_clean_block', array_slice(is_array($data['blocks'] ?? null) ? $data['blocks'] : [], 0, 300))));
    $blocks = topic_kits_fix($pdo, $blocks); // 🧱 les blocs riches : noms de fichier des images et coordonnées des lieux relus dans la base
    $template = !empty($data['template']);
    $oldCadre = null; $oldPrint = null; $oldGarde = null; $detached = [];
    if ($id) { // une fiche garde ce qu'elle est (fiche ou modèle)
        $s = $pdo->prepare('SELECT data_json FROM topic_sheets WHERE id=?'); $s->execute([$id]);
        $old = json_decode((string) $s->fetchColumn(), true) ?: [];
        $template = !empty($old['template']);
        $oldCadre = $old['cadre'] ?? null; // 🖌 un enregistrement qui ne parle pas du cadre de la page le garde
        $oldPrint = $old['print'] ?? null; $oldGarde = $old['garde'] ?? null; // 🖨 📕 de même pour la mise en page et la page de garde
        $detached = topic_images_follow($pdo, $id, $blocks, is_array($old['detached'] ?? null) ? $old['detached'] : []); // 🖼 les images d'un bloc supprimé ne restent pas rattachées à la fiche ; elles reviennent avec lui
    }
    $cadreAll = function_exists('cadre_clean') ? cadre_clean(array_key_exists('cadre', $data) ? $data['cadre'] : $oldCadre) : []; // 🖌 « Pour tous les blocs de cette page »
    if (!function_exists('fp_print_clean')) { require_once __DIR__ . '/enquetes_plus.php'; }
    $print = fp_print_clean(array_key_exists('print', $data) ? $data['print'] : $oldPrint); // 🖨 la mise en page à l'impression de cette fiche (lib/fiches_plus.php)
    $garde = fp_garde_clean(array_key_exists('garde', $data) ? $data['garde'] : $oldGarde); // 📕 sa page de garde
    $json = json_encode(['blocks' => $blocks] + ($template ? ['template' => true] : []) + ($cadreAll ? ['cadre' => $cadreAll] : []) + ($print ? ['print' => $print] : []) + ($garde ? ['garde' => $garde] : []) + ($detached ? ['detached' => $detached] : []), JSON_UNESCAPED_UNICODE);
    $subtitle = topic_text($data['subtitle'] ?? '', 600);
    if ($id) {
        topic_snapshot($pdo, $id); // 🕘 l'état d'avant (une version toutes les 2 minutes au plus)
        $s = $pdo->prepare('UPDATE topic_sheets SET title=?, subtitle=?, icon=?, color=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?');
        $s->execute([$title, $subtitle, $icon, $color, $json, $id]);
        if (!$s->rowCount()) { throw new RuntimeException('Fiche introuvable.'); }
    } else {
        $pdo->prepare('INSERT INTO topic_sheets(title, subtitle, icon, color, data_json) VALUES(?,?,?,?,?)')->execute([$title, $subtitle, $icon, $color, $json]);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'meta', 0, ($data['id'] ?? 0) ? 'update' : 'create', ($template ? 'Modèle de fiche enregistré : ' : 'Fiche enregistrée : ') . $title);
    return ['id' => $id, 'title' => $title, 'rev' => vl_rev($pdo, 'topic_sheets', $id), 'kept' => $kept, 'rev_avant' => $GLOBALS['vl_avant'] ?? ''];
}

function delete_topic_sheet(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $s = $pdo->prepare('SELECT title FROM topic_sheets WHERE id=?'); $s->execute([$id]);
    $title = $s->fetchColumn();
    if ($title === false) { throw new RuntimeException('Fiche introuvable.'); }
    // ↶ Annuler : la fiche, ses images et ses étiquettes sont gardées (topic_sheet_versions, raison « deleted »)
    $keep = ['media' => [], 'labels' => []];
    try { $m = $pdo->prepare("SELECT * FROM family_collection_media WHERE collection_type='topic_sheet' AND collection_id=?"); $m->execute([$id]); $keep['media'] = $m->fetchAll(PDO::FETCH_ASSOC); } catch (Throwable $e) {}
    try { $l = $pdo->prepare("SELECT label_id FROM label_links WHERE entity_type='topic_sheet' AND entity_id=?"); $l->execute([$id]); $keep['labels'] = array_map('intval', $l->fetchAll(PDO::FETCH_COLUMN)); } catch (Throwable $e) {}
    $row = $pdo->prepare('SELECT created_at FROM topic_sheets WHERE id=?'); $row->execute([$id]); $keep['created_at'] = (string) $row->fetchColumn();
    topic_snapshot($pdo, $id, 'deleted', true, $keep);
    heritage_delete_media_links($pdo, 'topic_sheet', $id);
    $pdo->prepare("DELETE FROM label_links WHERE entity_type='topic_sheet' AND entity_id=?")->execute([$id]);
    $pdo->prepare('DELETE FROM topic_sheets WHERE id=?')->execute([$id]);
    log_change($pdo, 'meta', 0, 'delete', 'Fiche supprimée : ' . $title);
    return ['ok' => true];
}

/** ↶ remettre une fiche (ou un modèle) supprimée : même numéro, mêmes images et étiquettes */
function topic_undelete(PDO $pdo, int $id): array
{
    topic_versions_ensure($pdo);
    $e = $pdo->prepare('SELECT 1 FROM topic_sheets WHERE id=?'); $e->execute([$id]);
    if ($e->fetchColumn()) { return ['id' => $id, 'already' => true]; }
    $v = $pdo->prepare("SELECT * FROM topic_sheet_versions WHERE sheet_id=? AND reason='deleted' ORDER BY id DESC LIMIT 1"); $v->execute([$id]); $vr = $v->fetch(PDO::FETCH_ASSOC);
    if (!$vr) { throw new RuntimeException('Cette fiche ne peut plus être remise.'); }
    $x = json_decode((string) $vr['extra_json'], true) ?: [];
    $pdo->prepare('INSERT INTO topic_sheets(id, title, subtitle, icon, color, data_json, created_at) VALUES(?,?,?,?,?,?,COALESCE(NULLIF(?,\'\'),CURRENT_TIMESTAMP))')
        ->execute([$id, $vr['title'], $vr['subtitle'], $vr['icon'], $vr['color'], $vr['data_json'], (string) ($x['created_at'] ?? '')]);
    foreach (is_array($x['media'] ?? null) ? $x['media'] : [] as $m) {
        if (!is_array($m)) { continue; }
        $cols = array_values(array_filter(array_keys($m), static fn($k) => preg_match('/^[a-z_]{1,40}$/', (string) $k) && $k !== 'id'));
        try { $pdo->prepare('INSERT INTO family_collection_media(' . implode(',', $cols) . ') VALUES(' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_map(static fn($k) => $m[$k], $cols)); } catch (Throwable $e2) {}
    }
    foreach (is_array($x['labels'] ?? null) ? $x['labels'] : [] as $lid) { try { $pdo->prepare("INSERT OR IGNORE INTO label_links(label_id, entity_type, entity_id) VALUES(?, 'topic_sheet', ?)")->execute([(int) $lid, $id]); } catch (Throwable $e3) {} }
    $pdo->prepare('DELETE FROM topic_sheet_versions WHERE id=?')->execute([(int) $vr['id']]);
    log_change($pdo, 'meta', 0, 'create', 'Fiche remise : ' . $vr['title']);
    return ['id' => $id, 'title' => $vr['title']];
}
