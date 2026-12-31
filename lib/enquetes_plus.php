<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🕵️ Enquêtes : ce qui s'ajoute aux enquêtes (assets/js/app-enquetes.js).
 * - ✅ conclusion d'une enquête : conclusion écrite, argument de preuve, pistes retenues comme sources (table investigation_extras) ;
 * - ⏱ temps passé : chronomètre par enquête (secondes cumulées + départ en cours) ;
 * - 🚫 recherches négatives : « rien trouvé » avec la cote, les années parcourues, la date (table investigation_negatives),
 *   et l'avertissement « déjà parcouru » avant de refaire le même registre ;
 * - 🧩 pistes en colonnes : changer l'état d'une piste sans toucher au reste ;
 * - ↶ Annuler : un dossier de pièces supprimé, un média retiré d'une piste, une recherche négative supprimée ;
 * - ⧉ dupliquer une enquête (question, personnes, pistes ; pas les pièces) ;
 * - 📎 pièces jointes d'une recherche négative : des images de l'app (table investigation_negative_media : seul le lien,
 *   le média reste dans l'app quand la recherche est supprimée) et un dossier de l'ordinateur (colonne folder_path : le chemin
 *   seulement, rien n'est copié ; ouvert par l'app de bureau, electron/preload.js openFolder).
 * - 🧩 page d'une enquête à la carte (assets/js/heritage-enquete-perso.js) : blocs (ordre, largeur, plié, caché), cadres à soi,
 *   boutons du haut, apparence, état des documents, états des pistes, champs en plus des pistes (dépôt, cote, coût, demandée le,
 *   réponse attendue le → un rappel sur la piste), filtres gardés, blocs imprimés : un texte JSON (colonne perso de investigation_extras) ;
 *   cotes d'archives retrouvées dans les sources de la base ; un document devenu source.
 * GET api.php?action=enquetes_plus&op=…, POST action=enquetes_plus {op, …}. Tables créées à la première utilisation.
 * - 🧩 blocs automatiques de la page (op blocks : arbre, frise, homonymes, ADN, contexte, carte, besoins, temps par semaine…) : lib/enquete_blocs.php.
 * - 🧱 lots 3 et 4 de la bibliothèque commune (27 sortes : candidats, paroisses voisines, dépouillement, ADN, contexte, presse, preuve, fichiers joints,
 *   fil de discussion, bloc privé, mots-clés, parcours, adresse, cadastre, témoignage, photo à dater, bibliographie, carte mentale, sommaire…) : lib/blocs_communs3.php.
 * - 🧱 lots 5 et 6 (31 sortes : temps qu'il faisait, ciel, lieu à l'époque, monnaies, carte ancienne, foyer, Sosa, inventaire, glossaire, quiz, vote,
 *   métier, coût de la vie, prénoms, population, voyage, signatures, langue, images du lieu, actes qui manquent, onglets, bandeau…) : lib/blocs_communs5.php.
 * - ⭐ « Mes blocs » : la sorte « mine » (un bloc fait dans Réglages → Éditeur de blocs, cible Enquêtes ou Fiches) : def (sa définition,
 *   lib/heritage_more.php) et ses morceaux, vérifiés comme les parties d'un bloc composé.
 * Essais : tests/test-mes-blocs.js, tests/test-audit-enquetes.js, tests/test-enquete-perso.js, tests/test-enquete-blocs.js, tests/test-blocs-communs34.js
 */

require_once __DIR__ . '/blocs_communs3.php'; // 🧱 lots 3 et 4 des blocs riches (enquête et fiches)
require_once __DIR__ . '/blocs_communs5.php'; // 🧱 lots 5 et 6 des blocs riches (enquête et fiches)
require_once __DIR__ . '/blocs_enquetes2.php'; // 🧱 blocs d'enquête, 2e série (et les blocs partagés entre enquête et fiches)
require_once __DIR__ . '/blocs_enquetes3.php'; // 🧱 blocs d'enquête, 3e série : fil d'Ariane, cotes vues, même nom au même endroit, budget et temps, journal, ce qui ferait changer d'avis
require_once __DIR__ . '/blocs_fiches3.php'; // 📒 blocs des fiches, 3e série : mot d'époque, la vie d'un jour, chanson ou poème, source à lire, questions pour aller plus loin, remerciements et crédits
require_once __DIR__ . '/blocs_modeles3.php'; // 🧩 pièces des modèles de blocs, 3e série : photo numérotée, âges et durées calculés
require_once __DIR__ . '/blocs_succ.php'; // ⚖️ bloc partagé « Dossier de succession » (enquête et fiches)
require_once __DIR__ . '/fisc_deces.php'; // 🧾 bloc d'enquête « La mort vue par le fisc » (et la fiche de la personne, les numéros des pièces)
require_once __DIR__ . '/archives_parlent.php'; // 🗃 bloc d'enquête « Une archive qui parle » (et la fiche, la page, la revue de toute la base)
require_once __DIR__ . '/enquete_modeles.php'; // 🗂 modèles d'enquête et blocs du lot 7 (démarches, sources par série, personnes impliquées, limites, fiche matricule…)
require_once __DIR__ . '/fiches_plus.php'; // 📒 Fiches, 10 blocs de plus (recette, objet, lettre, chiffres clés, arbre, chronologie mondiale, carte, notes, le saviez-vous, audio / vidéo)

function enqp_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_extras (investigation_id INTEGER PRIMARY KEY, conclusion TEXT NOT NULL DEFAULT '', proof TEXT NOT NULL DEFAULT '',
        kept_item_ids TEXT NOT NULL DEFAULT '', concluded_at TEXT NOT NULL DEFAULT '', seconds INTEGER NOT NULL DEFAULT 0, chrono_started TEXT NOT NULL DEFAULT '',
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP, perso TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_negatives (id INTEGER PRIMARY KEY AUTOINCREMENT, investigation_id INTEGER NOT NULL, repository TEXT NOT NULL DEFAULT '',
        cote TEXT NOT NULL DEFAULT '', year_from INTEGER NOT NULL DEFAULT 0, year_to INTEGER NOT NULL DEFAULT 0, searched_on TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_inv_neg ON investigation_negatives(investigation_id)");
    // 📎 pièces jointes : les images (liens vers la table media) et un dossier de l'ordinateur (le chemin seulement)
    $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_negative_media (negative_id INTEGER NOT NULL, media_id INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(negative_id, media_id))");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_inv_neg_media ON investigation_negative_media(media_id)");
    $cols = array_column($pdo->query('PRAGMA table_info(investigation_negatives)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('folder_path', $cols, true)) { $pdo->exec("ALTER TABLE investigation_negatives ADD COLUMN folder_path TEXT NOT NULL DEFAULT ''"); }
    if (!in_array('why', $cols, true)) { $pdo->exec("ALTER TABLE investigation_negatives ADD COLUMN why TEXT NOT NULL DEFAULT ''"); } // ❓ pourquoi rien (heritage-enquete-modeles.js : ENQP_NEG_WHY)
    // 🧩 la page à la carte : un texte JSON par enquête (heritage-enquete-perso.js)
    $cols = array_column($pdo->query('PRAGMA table_info(investigation_extras)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('perso', $cols, true)) { $pdo->exec("ALTER TABLE investigation_extras ADD COLUMN perso TEXT NOT NULL DEFAULT ''"); }
    $done = true;
}

function enqp_inv_exists(PDO $pdo, int $id): bool
{
    $s = $pdo->prepare('SELECT 1 FROM investigations WHERE id=?'); $s->execute([$id]); return (bool) $s->fetchColumn();
}

/** 🔒 les tables de ce fichier sont-elles là ? (une lecture ne les crée jamais : elles naissent au premier enregistrement, enqp_post) */
function enqp_ready(PDO $pdo): bool
{
    return db_tables_exist($pdo, ['investigation_extras', 'investigation_negatives', 'investigation_negative_media']);
}

function enqp_extras(PDO $pdo, int $id): array
{
    $r = false;
    if (enqp_ready($pdo)) { enqp_ensure($pdo); $s = $pdo->prepare('SELECT * FROM investigation_extras WHERE investigation_id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); }
    $r = $r ?: ['investigation_id' => $id, 'conclusion' => '', 'proof' => '', 'kept_item_ids' => '', 'concluded_at' => '', 'seconds' => 0, 'chrono_started' => ''];
    $r['seconds'] = (int) $r['seconds'];
    $r['perso'] = enqp_perso_decode((string) ($r['perso'] ?? ''));
    $r['kept_item_ids'] = array_values(array_filter(array_map('intval', explode(',', (string) $r['kept_item_ids']))));
    $r['running'] = $r['chrono_started'] !== '';
    $r['elapsed'] = $r['seconds'] + ($r['running'] ? max(0, time() - (int) strtotime((string) $r['chrono_started'])) : 0);
    return $r;
}

function enqp_upsert(PDO $pdo, int $id, array $set): void
{
    enqp_ensure($pdo);
    $pdo->prepare('INSERT OR IGNORE INTO investigation_extras(investigation_id) VALUES(?)')->execute([$id]);
    $cols = []; $vals = [];
    foreach ($set as $k => $v) { $cols[] = "$k=?"; $vals[] = $v; }
    $vals[] = $id;
    $pdo->prepare('UPDATE investigation_extras SET ' . implode(',', $cols) . ',updated_at=CURRENT_TIMESTAMP WHERE investigation_id=?')->execute($vals);
}

/* ── 🧩 la page à la carte ── */
function enqp_perso_decode(string $json)
{
    if ($json === '') { return new stdClass(); }
    $v = json_decode($json, true);
    return is_array($v) && $v ? $v : new stdClass();
}

function enqp_perso(PDO $pdo, int $id): array
{
    $v = enqp_extras($pdo, $id)['perso'];
    return is_array($v) ? $v : [];
}

function enqp_perso_store(PDO $pdo, int $id, array $perso): void
{
    $json = $perso ? json_encode($perso, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : '';
    if ($json === false) { throw new RuntimeException('Réglages illisibles.'); }
    if (strlen($json) > 400000) { throw new RuntimeException('Trop de contenu dans les cadres de cette enquête.'); }
    enqp_upsert($pdo, $id, ['perso' => $json]);
}

/* ── 🧱 la bibliothèque commune des blocs riches (assets/js/heritage-blocs-communs.js, …2.js) : les « cadres à toi » d'une
 *    enquête (perso.custom) et les blocs « kit » des Fiches (lib/topic_sheets.php) passent par ici avant d'être gardés :
 *    sortes connues pour l'hôte, tailles bornées, types tenus, adresses web en http(s) seulement, images, documents et lieux
 *    relus dans la base, notes vocales seulement dans leur dossier. En consultation, enqp_custom_kiosk masque les vivants et
 *    les fiches confidentielles. Les tâches datées et les réponses attendues ont leur rappel (enqp_reminders_sync). ── */
const ENQP_NEW_KINDS = ['map', 'query', 'excerpt', 'grid', 'kanban', 'sched', 'mail', 'chrono', 'ptree', 'htree', 'inv', 'voice', 'sketch'];
const ENQP_CUSTOM_KINDS = ['text', 'list', 'budget', 'table', 'timeline', 'gallery', 'links', 'fields', 'counter', 'qa', 'compose', 'mine', ...ENQP_NEW_KINDS, ...ENQP3_E, ...ENQP5_E, ...ENQ7_E, ...ENQ7_SHARE_E, ...FP_E, ...SD_E, ...FD_KINDS, 'archive', ...ENQ8_KINDS, ...BF3_KINDS, ...BM3_KINDS, ...ENQM_KINDS];
const ENQP_PART_KINDS = ['text', 'list', 'table', 'timeline', 'gallery', 'links', 'fields', 'counter', 'qa', ...ENQP_NEW_KINDS, ...ENQP3_E, 'datecalc', ...ENQP5_E, ...ENQ7_SHARE_E, ...FP_E, ...ENQ8_PART, ...BF3_PART, ...BM3_PART, ...ENQM_PART]; // + 🔢 ◧ 🎞 ❓ partagés depuis les Fiches (🎞 reste hors des composés)
// dans une fiche : pas de frise, galerie ni liens (ceux des Fiches), ni ce qui ne sert qu'à une enquête (compteur, kanban, échéancier, courriers, temps)
const ENQP_FICHE_KINDS = ['text', 'table', 'fields', 'qa', 'compose', 'mine', 'map', 'query', 'excerpt', 'grid', 'ptree', 'htree', 'inv', 'voice', 'sketch', ...ENQP3_F, ...ENQP5_F, ...ENQ7_F, ...ENQ7_SHARE_F, ...FP_F, ...SD_F, ...ENQ8_KINDS, ...BF3_KINDS, ...BM3_KINDS, ...ENQM_KINDS];
// ❓ « Recherches sans résultat » : pourquoi rien (registre lacunaire, illisible, mauvaise commune, dates incompatibles, pas encore en ligne, autre)
const ENQP_NEG_WHY = ['', 'gap', 'illegible', 'wrong_place', 'dates', 'not_online', 'other'];
const ENQP_COL_TYPES = ['text', 'number', 'date', 'check', 'choice', 'person', 'link'];
const ENQP_LETTER_ACTS = ['naissance', 'bapteme', 'mariage', 'deces', 'sepulture', 'autre'];
const ENQP_AUDIO_RE = '~^enquetes-audio/(?:enq|fiche)\d{1,9}-[a-f0-9]{16}\.(?:webm|ogg|m4a)$~';

function enqp_str($v, int $max): string
{
    return is_scalar($v) ? mb_substr(str_replace("\r\n", "\n", (string) $v), 0, $max) : '';
}
function enqp_sid($v, string $fallback): string
{
    $v = is_scalar($v) ? (string) $v : '';
    return preg_match('~^[A-Za-z0-9_-]{1,40}$~', $v) ? $v : $fallback . bin2hex(random_bytes(4));
}
function enqp_url($v): string
{
    $u = trim(enqp_str($v, 1000));
    return preg_match('~^https?://[^\s"<>]+$~i', $u) ? $u : '';
}
function enqp_numv($v): float
{
    if (is_bool($v)) { return $v ? 1.0 : 0.0; }
    $x = is_numeric($v) ? (float) $v : (float) str_replace([',', ' ', "\u{a0}", "\u{202f}"], ['.', '', '', ''], (string) (is_scalar($v) ? $v : 0));
    return is_finite($x) ? max(-1e12, min(1e12, $x)) : 0.0;
}
/** les media encore dans la base : id => [filename, thumbnail, title] */
function enqp_media_rows(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids)))); $out = [];
    foreach (array_chunk($ids, 400) as $chunk) {
        foreach ($pdo->query('SELECT id, filename, thumbnail, title FROM media WHERE id IN (' . implode(',', $chunk) . ')') as $r) { $out[(int) $r['id']] = $r; }
    }
    return $out;
}
/** une colonne (tableau) ou un champ (fiche) : {id, n, t, o?} */
function enqp_col_clean($c): ?array
{
    if (!is_array($c)) { return null; }
    $t = in_array($c['t'] ?? '', ENQP_COL_TYPES, true) ? $c['t'] : 'text';
    $out = ['id' => enqp_sid($c['id'] ?? '', 'k'), 'n' => enqp_str($c['n'] ?? '', 80), 't' => $t];
    if ($t === 'choice') { $out['o'] = array_values(array_unique(array_filter(array_map(static fn($o) => trim(enqp_str($o, 80)), array_slice(is_array($c['o'] ?? null) ? $c['o'] : [], 0, 40)), 'strlen'))); }
    return $out;
}
/** une valeur selon le type de sa colonne */
function enqp_cell_clean(array $col, $v)
{
    switch ($col['t']) {
        case 'check': return !empty($v) && $v !== 'false' && $v !== '0';
        case 'number': { $x = is_scalar($v) && !is_bool($v) ? trim(mb_substr((string) $v, 0, 40)) : ''; return preg_match('~^[-+]?[\d\s\x{a0}\x{202f}]*[.,]?\d*$~u', $x) && preg_match('~\d~', $x) ? $x : ''; } // tel qu'écrit (« 12,5 »)
        case 'choice': { $v = trim(enqp_str($v, 80)); return in_array($v, $col['o'] ?? [], true) ? $v : ''; }
        case 'person': return is_array($v) && (int) ($v['id'] ?? 0) > 0 ? ['id' => (int) $v['id'], 'n' => enqp_str($v['n'] ?? '', 120)] : '';
        case 'link': return enqp_url($v);
        case 'date': return trim(enqp_str($v, 80));
        default: return enqp_str($v, 1000);
    }
}
/** un cadre à toi (ou une partie d'un bloc composé), revu ; null s'il n'est pas reconnu */
function enqp_custom_one(?PDO $pdo, $c, bool $part, array &$media, string $host = 'enquete'): ?array
{
    if (!is_array($c)) { return null; }
    $kind = (string) ($c['kind'] ?? 'text');
    if (!in_array($kind, $host === 'fiche' ? ENQP_FICHE_KINDS : ($part ? ENQP_PART_KINDS : ENQP_CUSTOM_KINDS), true)) { return null; }
    if ($part && ($kind === 'compose' || $kind === 'mine' || in_array($kind, ENQP3_NOPART, true) || in_array($kind, ENQP5_NOPART, true) || in_array($kind, FP_NOPART, true))) { return null; } // pas de bloc composé (ni ⭐ bloc à soi) (ni privé, sommaire, mots-clés, version à partager) dans un bloc composé
    // 🧮 Calcul de dates : aussi dans l'enquête (il remplace la carte « 📆 Convertisseur de dates » de la bibliothèque, heritage-enquete-blocs2.js)
    $out = $c; // les sortes anciennes (texte, liste, budget) gardent leur forme ; on borne quand même
    $out['id'] = $part ? enqp_sid($c['id'] ?? '', 'p') : (preg_match('~^c_[A-Za-z0-9]{1,40}$~', (string) ($c['id'] ?? '')) ? (string) $c['id'] : 'c_' . bin2hex(random_bytes(4)));
    $out['kind'] = $kind;
    $out['title'] = enqp_str($c['title'] ?? '', 80);
    $out['icon'] = enqp_str($c['icon'] ?? '', 8);
    if (isset($c['color']) && preg_match('~^#[0-9a-fA-F]{6}$~', (string) $c['color'])) { $out['color'] = (string) $c['color']; } else { unset($out['color']); }
    if (isset($c['text'])) { $out['text'] = enqp_str($c['text'], 500000); }
    if (isset($c['items'])) { $out['items'] = array_values(array_filter(array_slice(is_array($c['items']) ? $c['items'] : [], 0, 5000), 'is_array')); }
    if (array_key_exists('fold', $c)) { $out['fold'] = !empty($c['fold']); } // ⇄ dans l'enquête : le bloc d'avant montré dedans (heritage-enquete-perso.js, FOLD)
    if ($kind === 'ba') { $out['mode'] = in_array($c['mode'] ?? '', ['side', 'curtain'], true) ? $c['mode'] : 'curtain'; } // ↔ avant / après : rideau, ou côte à côte (l'ancien « Comparer deux images »)
    switch ($kind) {
        case 'table': {
            $cols = array_values(array_filter(array_map('enqp_col_clean', array_slice(is_array($c['cols'] ?? null) ? $c['cols'] : [], 0, 30))));
            $by = []; foreach ($cols as $col) { $by[$col['id']] = $col; }
            $rows = [];
            foreach (array_slice(is_array($c['rows'] ?? null) ? $c['rows'] : [], 0, 5000) as $r) { // un long tableau n’est jamais coupé en silence
                if (!is_array($r)) { continue; }
                $v = []; foreach ($by as $cid => $col) { if (array_key_exists($cid, is_array($r['v'] ?? null) ? $r['v'] : [])) { $v[$cid] = enqp_cell_clean($col, $r['v'][$cid]); } }
                $rows[] = ['id' => enqp_sid($r['id'] ?? '', 'r'), 'v' => (object) $v];
            }
            $out['cols'] = $cols; $out['rows'] = $rows; if (isset($c['note'])) { $out['note'] = enqp_str($c['note'], 600); } // d'où il vient (lib/ranger_tableaux.php)
            $sort = is_array($c['sort'] ?? null) && isset($by[(string) ($c['sort']['c'] ?? '')]) ? ['c' => (string) $c['sort']['c'], 'd' => (int) ($c['sort']['d'] ?? 1) < 0 ? -1 : 1] : null;
            if ($sort) { $out['sort'] = $sort; } else { unset($out['sort']); }
            break;
        }
        case 'fields': {
            $out['fields'] = [];
            foreach (array_slice(is_array($c['fields'] ?? null) ? $c['fields'] : [], 0, 60) as $f) { $col = enqp_col_clean($f); if ($col) { $col['v'] = enqp_cell_clean($col, $f['v'] ?? ''); $out['fields'][] = $col; } }
            break;
        }
        case 'timeline': {
            $out['events'] = [];
            foreach (array_slice(is_array($c['events'] ?? null) ? $c['events'] : [], 0, 5000) as $e) {
                if (!is_array($e)) { continue; }
                $out['events'][] = ['id' => enqp_sid($e['id'] ?? '', 'e'), 'd' => trim(enqp_str($e['d'] ?? '', 80)), 'k' => is_numeric($e['k'] ?? null) ? (int) $e['k'] : null, 't' => enqp_str($e['t'] ?? '', 1000)];
            }
            break;
        }
        case 'gallery': {
            $out['imgs'] = [];
            foreach (array_slice(is_array($c['imgs'] ?? null) ? $c['imgs'] : [], 0, 200) as $m) {
                if (!is_array($m) || (int) ($m['mid'] ?? 0) <= 0) { continue; }
                $media['media'][] = (int) $m['mid'];
                $out['imgs'][] = ['mid' => (int) $m['mid'], 'f' => '', 'th' => '', 't' => '', 'cap' => enqp_str($m['cap'] ?? '', 300)];
            }
            break;
        }
        case 'links': {
            $out['links'] = [];
            foreach (array_slice(is_array($c['links'] ?? null) ? $c['links'] : [], 0, 300) as $l) {
                if (!is_array($l)) { continue; }
                $k = (string) ($l['k'] ?? '');
                $x = ['id' => enqp_sid($l['id'] ?? '', 'l'), 'k' => $k, 'ref' => (int) ($l['ref'] ?? 0), 'n' => enqp_str($l['n'] ?? '', 120), 'url' => ''];
                if ($k === 'url') { $x['ref'] = 0; $x['url'] = enqp_url($l['url'] ?? ''); if ($x['url'] === '') { continue; } }
                elseif (in_array($k, ['person', 'place', 'source', 'media'], true)) { if ($x['ref'] <= 0) { continue; } if ($k === 'media') { $x['f'] = ''; $media['media'][] = $x['ref']; } }
                else { continue; }
                $out['links'][] = $x;
            }
            break;
        }
        case 'counter': {
            $out['n'] = enqp_numv($c['n'] ?? 0); $out['goal'] = max(0, enqp_numv($c['goal'] ?? 0)); $out['unit'] = enqp_str($c['unit'] ?? '', 40);
            break;
        }
        case 'qa': {
            $out['qs'] = [];
            foreach (array_slice(is_array($c['qs'] ?? null) ? $c['qs'] : [], 0, 200) as $q) {
                if (!is_array($q)) { continue; }
                $out['qs'][] = ['id' => enqp_sid($q['id'] ?? '', 'q'), 'q' => enqp_str($q['q'] ?? '', 300), 'a' => enqp_str($q['a'] ?? '', 6000), 'st' => ($q['st'] ?? '') === 'done' ? 'done' : 'open'];
            }
            break;
        }
        case 'map': {
            $out['pts'] = [];
            foreach (array_slice(is_array($c['pts'] ?? null) ? $c['pts'] : [], 0, 100) as $m) {
                if (!is_array($m)) { continue; }
                $lat = is_numeric($m['lat'] ?? null) ? (float) $m['lat'] : null; $lon = is_numeric($m['lon'] ?? null) ? (float) $m['lon'] : null;
                if ($lat === null || $lon === null || abs($lat) > 90 || abs($lon) > 180) { $lat = $lon = null; }
                $pl = max(0, (int) ($m['pl'] ?? 0)); if ($pl) { $media['place'][] = $pl; }
                $out['pts'][] = ['id' => enqp_sid($m['id'] ?? '', 'm'), 'pl' => $pl, 'n' => enqp_str($m['n'] ?? '', 120), 'lat' => $lat, 'lon' => $lon, 'note' => enqp_str($m['note'] ?? '', 300)];
            }
            break;
        }
        case 'query': { $out['q'] = trim(enqp_str($c['q'] ?? '', 300)); $out['max'] = max(1, min(100, (int) ($c['max'] ?? 20))); break; }
        case 'excerpt': {
            $out['its'] = [];
            foreach (array_slice(is_array($c['its'] ?? null) ? $c['its'] : [], 0, 12) as $it) {
                if (!is_array($it) || (int) ($it['media_id'] ?? 0) <= 0) { continue; }
                $x = ['act_id' => max(0, (int) ($it['act_id'] ?? 0)), 'media_id' => (int) $it['media_id'], 'tx' => ($it['tx'] ?? '') === 'excerpt' ? 'excerpt' : 'line',
                    'iw' => max(0, min(100000, (int) ($it['iw'] ?? 0))), 'ih' => max(0, min(100000, (int) ($it['ih'] ?? 0))), 'txl' => [], 'showText' => ($it['showText'] ?? true) !== false, 'title' => enqp_str($it['title'] ?? '', 300), 'f' => ''];
                if (is_array($it['crop'] ?? null) && count($it['crop']) === 4) { $x['crop'] = array_map(static fn($v) => round(max(0, min(100000, (float) $v)), 1), array_values($it['crop'])); }
                foreach (array_slice(is_array($it['txl'] ?? null) ? $it['txl'] : [], 0, 120) as $l) {
                    if (!is_array($l)) { continue; }
                    $z = []; foreach (array_slice(is_array($l['z'] ?? null) ? $l['z'] : [], 0, 12) as $r) { if (is_array($r) && count($r) === 4) { $z[] = array_map(static fn($v) => round(max(0, min(100000, (float) $v)), 1), array_values($r)); } }
                    $x['txl'][] = ['n' => max(0, (int) ($l['n'] ?? 0)), 't' => enqp_str($l['t'] ?? '', 2000), 'z' => $z];
                }
                $media['media'][] = $x['media_id'];
                $out['its'][] = $x;
            }
            break;
        }
        case 'grid': {
            $facts = []; foreach (array_slice(is_array($c['facts'] ?? null) ? $c['facts'] : [], 0, 40) as $f) { if (is_array($f)) { $facts[] = ['id' => enqp_sid($f['id'] ?? '', 'k'), 'n' => enqp_str($f['n'] ?? '', 80)]; } }
            $srcs = []; foreach (array_slice(is_array($c['srcs'] ?? null) ? $c['srcs'] : [], 0, 12) as $x) { if (is_array($x) && (int) ($x['ref'] ?? 0) > 0) { $srcs[] = ['id' => enqp_sid($x['id'] ?? '', 's'), 'ref' => (int) $x['ref'], 'n' => enqp_str($x['n'] ?? '', 120)]; } }
            $cells = []; $in = is_array($c['cells'] ?? null) ? $c['cells'] : [];
            foreach ($facts as $f) { foreach ($srcs as $x) { $v = trim(enqp_str($in[$f['id']][$x['id']] ?? '', 300)); if ($v !== '') { $cells[$f['id']][$x['id']] = $v; } } }
            $out['facts'] = $facts; $out['srcs'] = $srcs; $out['cells'] = (object) $cells;
            break;
        }
        case 'kanban': {
            $cols = []; foreach (array_slice(is_array($c['cols'] ?? null) ? $c['cols'] : [], 0, 8) as $x) { if (is_array($x)) { $cols[] = ['id' => enqp_sid($x['id'] ?? '', 'k'), 'n' => enqp_str($x['n'] ?? '', 60)]; } }
            $ids = array_column($cols, 'id'); $cards = [];
            foreach (array_slice(is_array($c['cards'] ?? null) ? $c['cards'] : [], 0, 300) as $x) { if (is_array($x)) { $col = (string) ($x['c'] ?? ''); $cards[] = ['id' => enqp_sid($x['id'] ?? '', 'c'), 't' => enqp_str($x['t'] ?? '', 300), 'c' => in_array($col, $ids, true) ? $col : ($ids[0] ?? '')]; } }
            $out['cols'] = $cols; $out['cards'] = $cards;
            break;
        }
        case 'sched': {
            $out['tasks'] = [];
            foreach (array_slice(is_array($c['tasks'] ?? null) ? $c['tasks'] : [], 0, 200) as $x) { if (is_array($x)) { $out['tasks'][] = ['id' => enqp_sid($x['id'] ?? '', 't'), 't' => enqp_str($x['t'] ?? '', 200), 'd' => enqp_ymd($x['d'] ?? ''), 'done' => !empty($x['done']), 'rid' => max(0, (int) ($x['rid'] ?? 0))]; } }
            break;
        }
        case 'mail': {
            $out['mails'] = [];
            foreach (array_slice(is_array($c['mails'] ?? null) ? $c['mails'] : [], 0, 200) as $x) {
                if (!is_array($x)) { continue; }
                $out['mails'][] = ['id' => enqp_sid($x['id'] ?? '', 'w'), 'dir' => ($x['dir'] ?? '') === 'in' ? 'in' : 'out', 'd' => enqp_ymd($x['d'] ?? ''), 'who' => enqp_str($x['who'] ?? '', 160), 'subj' => enqp_str($x['subj'] ?? '', 200),
                    'exp' => enqp_ymd($x['exp'] ?? ''), 'got' => !empty($x['got']), 'rid' => max(0, (int) ($x['rid'] ?? 0))];
            }
            $tpl = is_array($c['tpl'] ?? null) ? $c['tpl'] : []; $t = [];
            foreach (['to' => 300, 'who' => 160, 'date' => 80, 'place' => 120, 'sign' => 120, 'from' => 400, 'why' => 1000] as $k => $max) { $v = trim(enqp_str($tpl[$k] ?? '', $max)); if ($v !== '') { $t[$k] = $v; } }
            if (in_array($tpl['act'] ?? '', ENQP_LETTER_ACTS, true)) { $t['act'] = $tpl['act']; }
            $out['tpl'] = (object) $t;
            break;
        }
        case 'chrono': {
            $run = trim(enqp_str($c['run'] ?? '', 40)); $out['run'] = $run !== '' && strtotime($run) ? $run : '';
            $out['ents'] = [];
            foreach (array_slice(is_array($c['ents'] ?? null) ? $c['ents'] : [], 0, 5000) as $x) { if (is_array($x) && (int) ($x['min'] ?? 0) > 0) { $out['ents'][] = ['id' => enqp_sid($x['id'] ?? '', 't'), 'd' => enqp_ymd($x['d'] ?? ''), 'min' => min(1440, (int) $x['min']), 'note' => enqp_str($x['note'] ?? '', 200)]; } }
            break;
        }
        case 'ptree': {
            $out['pp'] = []; $seen = [];
            foreach (array_slice(is_array($c['pp'] ?? null) ? $c['pp'] : [], 0, 24) as $x) { $pid = is_array($x) ? (int) ($x['id'] ?? 0) : 0; if ($pid > 0 && !isset($seen[$pid])) { $seen[$pid] = true; $out['pp'][] = ['id' => $pid, 'n' => enqp_str($x['n'] ?? '', 120)]; } }
            break;
        }
        case 'htree': {
            $nodes = [];
            foreach (array_slice(is_array($c['nodes'] ?? null) ? $c['nodes'] : [], 0, 100) as $x) {
                if (!is_array($x)) { continue; }
                $ev = [];
                foreach (array_slice(is_array($x['ev'] ?? null) ? $x['ev'] : [], 0, 40) as $e) {
                    if (!is_array($e)) { continue; }
                    $k = in_array($e['k'] ?? '', ['source', 'media'], true) ? $e['k'] : ''; $ref = $k ? max(0, (int) ($e['ref'] ?? 0)) : 0; if (!$ref) { $k = ''; }
                    if ($k === 'media') { $media['media'][] = $ref; }
                    $ev[] = ['id' => enqp_sid($e['id'] ?? '', 'v'), 's' => ($e['s'] ?? '') === '-' ? '-' : '+', 't' => enqp_str($e['t'] ?? '', 400), 'k' => $k, 'ref' => $ref, 'n' => $k ? enqp_str($e['n'] ?? '', 120) : ''];
                }
                $nodes[] = ['id' => enqp_sid($x['id'] ?? '', 'h'), 'par' => is_scalar($x['par'] ?? null) ? (string) $x['par'] : '', 'si' => enqp_str($x['si'] ?? '', 300), 'alors' => enqp_str($x['alors'] ?? '', 300),
                    'st' => in_array($x['st'] ?? '', ['open', 'ok', 'ko'], true) ? $x['st'] : 'open', 'ev' => $ev];
            }
            $ids = array_column($nodes, 'id');
            foreach ($nodes as &$n) { if ($n['par'] === $n['id'] || !in_array($n['par'], $ids, true)) { $n['par'] = ''; } } unset($n);
            $out['nodes'] = $nodes;
            break;
        }
        case 'inv': { $out['iid'] = max(0, (int) ($c['iid'] ?? 0)); $out['n'] = enqp_str($c['n'] ?? '', 120); break; }
        case 'voice': {
            $out['notes'] = [];
            foreach (array_slice(is_array($c['notes'] ?? null) ? $c['notes'] : [], 0, 20) as $x) {
                $f = is_array($x) ? (string) ($x['f'] ?? '') : '';
                if (!preg_match(ENQP_AUDIO_RE, $f) || (defined('MEDIA_DIR') && !is_file(MEDIA_DIR . '/' . $f))) { continue; }
                $out['notes'][] = ['id' => enqp_sid($x['id'] ?? '', 'a'), 'f' => $f, 'dur' => max(0, min(600, (int) ($x['dur'] ?? 0))), 'at' => enqp_ymd($x['at'] ?? ''), 'cap' => enqp_str($x['cap'] ?? '', 200)];
            }
            break;
        }
        case 'sketch': {
            $vw = max(100, min(2000, (int) ($c['vw'] ?? 800))); $vh = max(100, min(2000, (int) ($c['vh'] ?? 400)));
            $strokes = []; $total = 0;
            foreach (array_slice(is_array($c['strokes'] ?? null) ? $c['strokes'] : [], 0, 400) as $x) {
                if (!is_array($x)) { continue; }
                $pts = [];
                foreach (array_slice(is_array($x['p'] ?? null) ? $x['p'] : [], 0, 2000) as $pt) { if (is_array($pt) && count($pt) >= 2) { $pts[] = [max(-50, min($vw + 50, (int) round((float) $pt[0]))), max(-50, min($vh + 50, (int) round((float) $pt[1])))]; } }
                if (!$pts || ($total += count($pts)) > 6000) { break; }
                $strokes[] = ['c' => preg_match('~^#[0-9a-fA-F]{6}$~', (string) ($x['c'] ?? '')) ? (string) $x['c'] : '#111111', 'w' => max(1, min(20, (int) ($x['w'] ?? 3))), 'p' => $pts];
            }
            $out['vw'] = $vw; $out['vh'] = $vh; $out['strokes'] = $strokes;
            break;
        }
        case 'mine': { // ⭐ un bloc de « Mes blocs » (Réglages → Éditeur de blocs) : le numéro de sa définition, ses morceaux remplis ; la forme vient de la définition (heritage-mes-blocs.js)
            $out = ['id' => $out['id'], 'kind' => 'mine', 'title' => $out['title'], 'icon' => $out['icon'], 'def' => max(0, (int) ($c['def'] ?? 0)),
                'dn' => enqp_str($c['dn'] ?? '', 80), 'di' => enqp_str($c['di'] ?? '', 16), 'parts' => []] + (isset($out['color']) ? ['color' => $out['color']] : []);
            foreach (array_slice(is_array($c['parts'] ?? null) ? $c['parts'] : [], 0, 12) as $pp) { $x = enqp_custom_one($pdo, $pp, true, $media, $host); if ($x) { $out['parts'][] = $x; } }
            break;
        }
        case 'compose': {
            $out['parts'] = [];
            foreach (array_slice(is_array($c['parts'] ?? null) ? $c['parts'] : [], 0, 12) as $pp) { $x = enqp_custom_one($pdo, $pp, true, $media, $host); if ($x) { $out['parts'][] = $x; } }
            break;
        }
        default:
            if (in_array($kind, ENQM_KINDS, true)) { enqm_one($c, $out, $media); break; } // 🗂 lot 7 (lib/enquete_modeles.php)
            if (in_array($kind, BM3_KINDS, true)) { bm3_one($c, $out, $media); break; } // 🧩 pièces des modèles, 3e série (lib/blocs_modeles3.php)
            if (in_array($kind, BF3_KINDS, true)) { bf3_one($c, $out, $media); break; } // 📒 blocs des fiches, 3e série (lib/blocs_fiches3.php)
            if (in_array($kind, ENQ8_KINDS, true)) { enq8_one($pdo, $c, $out, $media, $host); break; } // 🧱 3e série (lib/blocs_enquetes3.php)
            if (in_array($kind, SD_F, true)) { sd_one($pdo, $c, $out); break; } // ⚖️ bloc « Dossier de succession » (lib/blocs_succ.php)
            if (in_array($kind, FD_KINDS, true)) { fd_one($c, $out, $media); break; } // 🧾 « La mort vue par le fisc » (lib/fisc_deces.php)
            if ($kind === 'archive') { apa_one($c, $out); break; } // 🗃 une archive qui parle : le numéro de la lecture (lib/archives_parlent.php)
            if (in_array($kind, FP_F, true)) { fp_one($pdo, $c, $out, $media, $host); break; } // 📒 Fiches, 10 blocs de plus (lib/fiches_plus.php)
            if (in_array($kind, ENQ7_E, true) || in_array($kind, ENQ7_F, true)) { enq7_one($pdo, $c, $out, $media, $host); break; } // 🧱 blocs d'enquête, 2e série (lib/blocs_enquetes2.php)
            if (in_array($kind, ENQP5_E, true) || in_array($kind, ENQP5_F, true)) { enqp5_one($pdo, $c, $out, $media, $host); break; } // 🧱 lots 5 et 6 (lib/blocs_communs5.php)
            enqp3_one($pdo, $c, $out, $media, $host); // 🧱 lots 3 et 4 (lib/blocs_communs3.php)
    }
    bf3_extra($c, $out); // 🔧 fiches, 3e série : 🥖 prix et salaires à soi, 📕 couverture, ▦ en galerie, 🔖 intertitres, 🧰 savoir-faire
    enq8_extra($c, $out); // 🔧 3e série : 🎯 ma prochaine action, ✉️ reçue le / relance, 🗺 candidat / cherché / trouvé, 🧬 ce que ça suggère
    return $out;
}
/** tous les cadres à toi d'une page (host : 'enquete' ou 'fiche') ; images, documents et lieux relus dans la base */
function enqp_custom_clean(PDO $pdo, $list, string $host = 'enquete'): array
{
    $refs = ['media' => [], 'place' => []]; $out = []; $seen = [];
    foreach (array_slice(is_array($list) ? $list : [], 0, 160) as $c) { $x = enqp_custom_one($pdo, $c, false, $refs, $host); if ($x && !isset($seen[$x['id']])) { $seen[$x['id']] = true; $out[] = $x; } }
    return enqp_custom_fix($pdo, $out, $refs);
}
/** les noms de fichier des images et documents, les coordonnées des lieux : toujours ceux de la base (jamais ceux envoyés) */
function enqp_custom_fix(PDO $pdo, array $list, array $refs): array
{
    $rows = enqp_media_rows($pdo, $refs['media'] ?? []);
    $places = [];
    $pids = array_values(array_unique(array_filter(array_map('intval', $refs['place'] ?? []))));
    foreach (array_chunk($pids, 400) as $chunk) { try { foreach ($pdo->query('SELECT id, name, latitude, longitude FROM places WHERE id IN (' . implode(',', $chunk) . ')') as $r) { $places[(int) $r['id']] = $r; } } catch (Throwable $_) {} }
    $fix = static function (array &$c) use (&$fix, $rows, $places): void {
        if (isset($c['imgs'])) {
            $c['imgs'] = array_values(array_filter(array_map(static function ($m) use ($rows) {
                $r = $rows[$m['mid']] ?? null; if (!$r || (string) $r['filename'] === '') { return null; }
                return ['mid' => $m['mid'], 'f' => (string) $r['filename'], 'th' => preg_replace('~^media/~', '', (string) $r['thumbnail']), 't' => mb_substr((string) $r['title'], 0, 200), 'cap' => $m['cap']];
            }, $c['imgs'])));
        }
        if (isset($c['links']) && ($c['kind'] ?? '') === 'links') {
            $c['links'] = array_values(array_filter(array_map(static function ($l) use ($rows) {
                if ($l['k'] !== 'media') { return $l; }
                $r = $rows[$l['ref']] ?? null; if (!$r) { return null; }
                $l['f'] = (string) $r['filename']; if ($l['n'] === '') { $l['n'] = mb_substr((string) $r['title'], 0, 120); }
                return $l;
            }, $c['links'])));
        }
        if (isset($c['its'])) {
            $c['its'] = array_values(array_filter(array_map(static function ($it) use ($rows) { $r = $rows[$it['media_id']] ?? null; if (!$r || (string) $r['filename'] === '') { return null; } $it['f'] = (string) $r['filename']; return $it; }, $c['its'])));
        }
        if (isset($c['pts'])) {
            foreach ($c['pts'] as &$m) {
                if (!$m['pl']) { continue; }
                $r = $places[$m['pl']] ?? null; if (!$r) { $m['pl'] = 0; continue; }
                if ($m['n'] === '') { $m['n'] = mb_substr((string) $r['name'], 0, 120); }
                $m['lat'] = is_numeric($r['latitude']) ? (float) $r['latitude'] : null; $m['lon'] = is_numeric($r['longitude']) ? (float) $r['longitude'] : null;
            }
            unset($m);
        }
        if (in_array($c['kind'] ?? '', ['cadas', 'photod', 'illeg'], true) && isset($c['mid'])) { // 📐 📸 🔤 l'image : son fichier relu dans la base
            $r = $rows[(int) $c['mid']] ?? null; if ($r && (string) $r['filename'] !== '') { $c['f'] = (string) $r['filename']; } else { $c['mid'] = 0; $c['f'] = ''; }
        }
        if (($c['kind'] ?? '') === 'route' && is_array($c['steps'] ?? null)) { // 🛤 les lieux de la base : leurs coordonnées
            foreach ($c['steps'] as &$st) { if (!$st['pl']) { continue; } $r = $places[$st['pl']] ?? null; if (!$r) { $st['pl'] = 0; continue; } if ($st['pn'] === '') { $st['pn'] = mb_substr((string) $r['name'], 0, 120); }
                $st['lat'] = is_numeric($r['latitude']) ? (float) $r['latitude'] : null; $st['lon'] = is_numeric($r['longitude']) ? (float) $r['longitude'] : null; }
            unset($st);
        }
        if (isset($c['nodes']) && ($c['kind'] ?? '') === 'htree') {
            foreach ($c['nodes'] as &$n) { foreach ($n['ev'] as &$e) { if ($e['k'] === 'media') { $r = $rows[$e['ref']] ?? null; if (!$r) { $e['k'] = ''; $e['ref'] = 0; $e['n'] = ''; } elseif ($e['n'] === '') { $e['n'] = mb_substr((string) $r['title'], 0, 120); } } } unset($e); }
            unset($n);
        }
        enqm_fix($c, $rows); // 🗂 lot 7 : les images (fiche matricule, médailles, signatures)
        enqp5_fix($c, $rows); // 🧱 lots 5 et 6 : ↔ avant / après, 🎞 visite guidée, 🎏 bandeau
        enq7_fix($c, $rows); // 🧱 2e série : ✒️ les écritures
        bf3_fix($c, $rows); // 📃 l'image de l'acte
        bm3_fix($c, $rows); // 🔢 la photo numérotée
        if (($c['kind'] ?? '') === 'fisc') { fd_fix($c, $rows); } // 🧾 l'image de la ligne
        fp_fix($c, $rows); // 📒 🍲 ✉️ 🎧 : la photo, l'image de la lettre, le son ou la vidéo
        if (isset($c['parts'])) { foreach ($c['parts'] as &$pp) { $fix($pp); } unset($pp); }
    };
    foreach ($list as &$c) { $fix($c); } unset($c);
    return $list;
}
/** 🔒 en consultation : ni nom d'un vivant ou d'une fiche confidentielle, ni image ou document qui les montre */
function enqp_custom_kiosk(PDO $pdo, array $list): array
{
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
    if (!function_exists('ep_media_private')) { require_once __DIR__ . '/enquete_photo.php'; }
    $mini = static fn(int $id) => function_exists('enqb_mini') ? enqb_mini($pdo, $id) : null;
    $mids = [];
    $collect = static function (array $c) use (&$collect, &$mids): void {
        foreach ($c['imgs'] ?? [] as $m) { if (is_array($m)) { $mids[] = (int) ($m['mid'] ?? 0); } }
        foreach ($c['links'] ?? [] as $l) { if (is_array($l) && ($l['k'] ?? '') === 'media') { $mids[] = (int) ($l['ref'] ?? 0); } }
        foreach ($c['its'] ?? [] as $it) { if (is_array($it)) { $mids[] = (int) ($it['media_id'] ?? 0); } }
        foreach ($c['nodes'] ?? [] as $n) { foreach (is_array($n) ? ($n['ev'] ?? []) : [] as $e) { if (is_array($e) && ($e['k'] ?? '') === 'media') { $mids[] = (int) ($e['ref'] ?? 0); } } }
        if (in_array($c['kind'] ?? '', ['cadas', 'photod', 'illeg'], true)) { $mids[] = (int) ($c['mid'] ?? 0); }
        array_push($mids, ...enqm_mids($c)); // 🗂 lot 7
        array_push($mids, ...enqp5_mids($c)); // 🧱 lots 5 et 6
        array_push($mids, ...enq7_mids($c)); // 🧱 2e série
        array_push($mids, ...bf3_mids($c)); // 📒 fiches, 3e série
        array_push($mids, ...bm3_mids($c)); // 🧩 pièces des modèles, 3e série
        array_push($mids, ...fd_mids($c)); // 🧾 « La mort vue par le fisc »
        array_push($mids, ...fp_mids($c)); // 📒 Fiches, 10 blocs de plus
        foreach ($c['parts'] ?? [] as $pp) { if (is_array($pp)) { $collect($pp); } }
    };
    foreach ($list as $c) { if (is_array($c)) { $collect($c); } }
    $priv = function_exists('ep_media_private') ? ep_media_private($pdo, $mids) : [];
    $person = static function ($v) use ($mini) {
        if (!is_array($v) || (int) ($v['id'] ?? 0) <= 0) { return $v; }
        $m = $mini((int) $v['id']); if (!$m) { return ['id' => 0, 'n' => '?']; }
        return (int) $m['id'] === 0 ? ['id' => 0, 'n' => $m['name']] : $v;
    };
    $invHidden = static function (int $iid) use ($pdo): bool {
        if ($iid <= 0) { return false; }
        $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$iid]); $pid = (int) $s->fetchColumn();
        $p = $pid && function_exists('enqb_person') ? enqb_person($pdo, $pid) : null;
        return $p && ($p['living'] || $p['private']);
    };
    $fix = static function (array $c) use (&$fix, $priv, $person, $mini, $invHidden): ?array {
        if (is_array($c['its'] ?? null)) { $c['its'] = array_values(array_filter($c['its'], static fn($it) => is_array($it) && empty($priv[(int) ($it['media_id'] ?? 0)]))); }
        if (is_array($c['nodes'] ?? null)) { foreach ($c['nodes'] as &$n) { if (is_array($n) && is_array($n['ev'] ?? null)) { foreach ($n['ev'] as &$e) { if (is_array($e) && ($e['k'] ?? '') === 'media' && !empty($priv[(int) ($e['ref'] ?? 0)])) { $e['k'] = ''; $e['ref'] = 0; $e['n'] = ''; } } unset($e); } } unset($n); }
        if (is_array($c['pp'] ?? null)) { $c['pp'] = array_map(static function ($x) use ($mini) { if (!is_array($x)) { return $x; } $m = $mini((int) ($x['id'] ?? 0)); if ($m && (int) $m['id'] === 0) { $x['n'] = $m['name']; } return $x; }, $c['pp']); }
        if (($c['kind'] ?? '') === 'inv' && $invHidden((int) ($c['iid'] ?? 0))) { $c['n'] = 'Enquête confidentielle'; }
        $pcols = [];
        foreach ($c['cols'] ?? [] as $col) { if (is_array($col) && ($col['t'] ?? '') === 'person') { $pcols[] = (string) $col['id']; } }
        if ($pcols && is_array($c['rows'] ?? null)) { foreach ($c['rows'] as &$r) { if (is_array($r) && (is_array($r['v'] ?? null) || is_object($r['v'] ?? null))) { $obj = is_object($r['v']); $v = (array) $r['v']; foreach ($pcols as $cid) { if (isset($v[$cid])) { $v[$cid] = $person(is_object($v[$cid]) ? (array) $v[$cid] : $v[$cid]); } } $r['v'] = $obj ? (object) $v : $v; } } unset($r); }
        if (is_array($c['fields'] ?? null)) { foreach ($c['fields'] as &$f) { if (is_array($f) && ($f['t'] ?? '') === 'person') { $f['v'] = $person($f['v'] ?? ''); } } unset($f); }
        if (is_array($c['imgs'] ?? null)) { $c['imgs'] = array_values(array_filter($c['imgs'], static fn($m) => is_array($m) && empty($priv[(int) ($m['mid'] ?? 0)]))); }
        if (is_array($c['links'] ?? null)) {
            $c['links'] = array_values(array_filter(array_map(static function ($l) use ($priv, $mini) {
                if (!is_array($l)) { return null; }
                if (($l['k'] ?? '') === 'media' && !empty($priv[(int) ($l['ref'] ?? 0)])) { return null; }
                if (($l['k'] ?? '') === 'person') { $m = $mini((int) ($l['ref'] ?? 0)); if (!$m) { return null; } if ((int) $m['id'] === 0) { $l['ref'] = 0; $l['n'] = $m['name']; } }
                return $l;
            }, $c['links'])));
        }
        if (is_array($c['parts'] ?? null)) { $c['parts'] = array_values(array_filter(array_map(static fn($pp) => is_array($pp) ? $fix($pp) : $pp, $c['parts']), static fn($pp) => $pp !== null)); }
        $c = enqp3_kiosk($c, $mini, $priv); // 🧱 lots 3 et 4 : le bloc privé disparaît (null), les vivants et les ADN sans nom
        if ($c !== null) { $c = enqm_kiosk($c, $mini, $priv); } // 🗂 lot 7 : 👥 vivants sans nom, images privées retirées
        if ($c !== null) { $c = fd_kiosk($c, $mini, $priv); } // 🧾 rien d'une personne vivante ou confidentielle
        return $c === null ? null : bm3_kiosk(bf3_kiosk(enq8_kiosk(sd_kiosk(fp_kiosk(enq7_kiosk(enqp5_kiosk($c, $mini, $priv), $mini, $priv), $mini, $priv)), $mini), $mini, $priv), $mini, $priv); // 🧱 lots 5 et 6 : vivants, images privées, votes sans nom ; 2e série : la personne choisie, les écritures
    };
    return array_values(array_filter(array_map(static fn($c) => is_array($c) ? $fix($c) : $c, $list), static fn($c) => $c !== null));
}

/** une date AAAA-MM-JJ, ou rien */
/**
 * ⏰ les rappels des blocs « Échéancier » (une tâche datée, pas faite) et « Courriers » (une réponse attendue, pas reçue) : un rappel
 * (standalone_reminders, catégorie « Enquêtes ») par chose ; son numéro (rid) n'est repris que de l'enregistrement d'avant (jamais celui envoyé) ;
 * une chose faite, reçue, sans date ou retirée : son rappel pas encore fait est retiré. Rien ne bloque l'enregistrement si ça échoue.
 */
function enqp_reminders_sync(PDO $pdo, int $invId, array &$custom, array $before): void
{
    try {
        $old = [];
        $walk = static function ($list) use (&$walk, &$old): void {
            foreach (is_array($list) ? $list : [] as $c) {
                if (!is_array($c)) { continue; }
                foreach (['tasks' => 't', 'mails' => 'm'] as $key => $p) { foreach (is_array($c[$key] ?? null) ? $c[$key] : [] as $x) { if (is_array($x) && !empty($x['rid'])) { $old[$p . ':' . ($x['id'] ?? '')] = (int) $x['rid']; } } }
                if (isset($c['parts'])) { $walk($c['parts']); }
            }
        };
        $walk($before['custom'] ?? []);
        $s = $pdo->prepare('SELECT title FROM investigations WHERE id=?'); $s->execute([$invId]); $inv = (string) $s->fetchColumn();
        $used = [];
        $exists = static function (int $rid) use ($pdo): bool { if (!$rid) { return false; } $q = $pdo->prepare('SELECT 1 FROM standalone_reminders WHERE id=?'); $q->execute([$rid]); return (bool) $q->fetchColumn(); };
        $fix = static function (array &$list) use (&$fix, &$old, &$used, $pdo, $inv, $exists): void {
            foreach ($list as &$c) {
                if (!is_array($c)) { continue; }
                foreach (['tasks' => 't', 'mails' => 'm'] as $key => $p) {
                    if (!is_array($c[$key] ?? null)) { continue; }
                    foreach ($c[$key] as &$x) {
                        $rid = $old[$p . ':' . $x['id']] ?? 0;
                        $due = $p === 't' ? (empty($x['done']) ? (string) $x['d'] : '') : (empty($x['got']) && ($x['dir'] ?? '') === 'out' ? ((string) ($x['rel'] ?? '') !== '' ? (string) $x['rel'] : (string) $x['exp']) : ''); // ✉️ une relance prévue passe avant la réponse attendue
                        if ($due === '') { $x['rid'] = 0; continue; }
                        $title = $p === 't' ? 'Enquête « ' . $inv . ' » : ' . $x['t'] : 'Enquête « ' . $inv . ' » : réponse attendue' . ($x['who'] !== '' ? ' ' . i18n_fr_de($x['who']) : '') . ($x['subj'] !== '' ? ' — ' . $x['subj'] : '');
                        $title = mb_substr($title, 0, 300);
                        if ($exists($rid)) { $pdo->prepare("UPDATE standalone_reminders SET title=?, reminder_due_at=?, reminder_done=0, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$title, $due, $rid]); }
                        else { $pdo->prepare("INSERT INTO standalone_reminders(title, notes, reminder_mode, reminder_due_at, reminder_category) VALUES(?,?,'on',?,'Enquêtes')")->execute([$title, 'Voir l’enquête « ' . $inv . ' ».', $due]); $rid = (int) $pdo->lastInsertId(); }
                        $x['rid'] = $rid; $used[$rid] = true;
                    }
                    unset($x);
                }
                if (is_array($c['parts'] ?? null)) { $fix($c['parts']); }
            }
            unset($c);
        };
        $fix($custom);
        foreach (array_unique(array_values($old)) as $rid) { if (!isset($used[$rid])) { $pdo->prepare('DELETE FROM standalone_reminders WHERE id=? AND reminder_done=0')->execute([$rid]); } }
    } catch (Throwable $_) {}
}

/** 🔎 « Recherche enregistrée » : la question posée à la base (comme 🔎 Question) ; en consultation, ni réponse écrite ni vivant / fiche confidentielle */
function enqp_kq(PDO $pdo, array $q): array
{
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
    if (!function_exists('ask_question')) { require_once __DIR__ . '/heritage_links.php'; }
    $text = mb_substr(trim(safe_text($q['q'] ?? '')), 0, 300); $max = max(1, min(50, safe_int($q['max'] ?? 20)));
    if ($text === '') { return ['answer' => '', 'count' => 0, 'people' => [], 'hidden' => 0]; }
    $r = ask_question($pdo, $text);
    $kiosk = enqb_kiosk(); $people = []; $hidden = 0; $seen = 0;
    foreach (array_slice(is_array($r['people'] ?? null) ? $r['people'] : [], 0, 1000) as $p) {
        $pid = (int) ($p['id'] ?? 0); if ($pid <= 0) { continue; }
        if (!$kiosk && count($people) >= $max) { break; }
        $m = enqb_mini($pdo, $pid); if (!$m) { continue; }
        $seen++;
        if ((int) $m['id'] === 0) { $hidden++; continue; }
        if (count($people) < $max) { $people[] = ['id' => (int) $m['id'], 'name' => (string) $m['name'], 'years' => (string) $m['years']]; }
    }
    $count = max((int) ($r['count'] ?? 0), count(is_array($r['people'] ?? null) ? $r['people'] : []));
    return ['answer' => $kiosk ? '' : mb_substr(trim(strip_tags((string) ($r['answer'] ?? ''))), 0, 600), 'count' => $kiosk ? max(0, $count - $hidden) : $count, 'people' => $people, 'hidden' => $hidden];
}

/** 🌳 « Petit arbre » : les personnes choisies (24 au plus), qui est parent / conjoint de qui, et sinon le chemin le plus court entre elles */
function enqp_kin(PDO $pdo, array $q): array
{
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', (string) ($q['ids'] ?? '')))))), 0, 24);
    $nodes = []; $shown = [];
    foreach ($ids as $n => $pid) { $m = enqb_mini($pdo, $pid); if (!$m) { continue; } $sid = (int) $m['id'] ?: -($n + 1); $nodes[] = ['id' => $sid, 'name' => (string) $m['name'], 'years' => (string) $m['years']]; $shown[$pid] = $sid; }
    $edges = []; $linked = [];
    $add = static function (int $a, int $b, string $k, string $n = '') use (&$edges, &$linked, $shown): void { $key = min($a, $b) . '-' . max($a, $b); if (isset($linked[$key])) { return; } $linked[$key] = true; $edges[] = ['a' => $shown[$a], 'b' => $shown[$b], 'k' => $k, 'n' => $n]; };
    $real = array_keys($shown);
    if (count($real) > 1) {
        $in = implode(',', $real);
        try {
            foreach ($pdo->query("SELECT f.partner1_id AS p1, f.partner2_id AS p2, fc.child_id AS c FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id IN ($in)") as $r) {
                foreach ([(int) $r['p1'], (int) $r['p2']] as $par) { if ($par && isset($shown[$par])) { $add($par, (int) $r['c'], 'parent'); } }
            }
            foreach ($pdo->query("SELECT partner1_id AS a, partner2_id AS b FROM families WHERE partner1_id IN ($in) AND partner2_id IN ($in)") as $r) { if ((int) $r['a'] !== (int) $r['b']) { $add((int) $r['a'], (int) $r['b'], 'spouse'); } }
            // une personne seule : le chemin le plus court (parents, enfants, conjoints ; 8 pas, 4000 fiches au plus) vers une autre
            $par = $pdo->prepare('SELECT f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=?');
            $kid = $pdo->prepare('SELECT fc.child_id FROM families f JOIN family_children fc ON fc.family_id=f.id WHERE f.partner1_id=? OR f.partner2_id=?');
            $sp = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=?');
            $near = static function (int $x) use ($par, $kid, $sp): array {
                $o = [];
                $par->execute([$x]); foreach ($par->fetchAll(PDO::FETCH_NUM) as $r) { $o[] = (int) $r[0]; $o[] = (int) $r[1]; }
                $kid->execute([$x, $x]); foreach ($kid->fetchAll(PDO::FETCH_NUM) as $r) { $o[] = (int) $r[0]; }
                $sp->execute([$x, $x]); foreach ($sp->fetchAll(PDO::FETCH_NUM) as $r) { $o[] = (int) $r[0]; $o[] = (int) $r[1]; }
                return array_values(array_unique(array_filter($o, static fn($v) => $v > 0 && $v !== $x)));
            };
            foreach ($real as $start) {
                $has = false; foreach ($real as $o) { if ($o !== $start && isset($linked[min($start, $o) . '-' . max($start, $o)])) { $has = true; break; } }
                if ($has) { continue; }
                $dist = [$start => 0]; $front = [$start]; $found = 0; $steps = 0;
                while ($front && !$found && $steps < 8 && count($dist) < 4000) {
                    $steps++; $next = [];
                    foreach ($front as $x) { foreach ($near($x) as $y) { if (isset($dist[$y])) { continue; } $dist[$y] = $steps; if (isset($shown[$y])) { $found = $y; break 2; } $next[] = $y; } }
                    $front = $next;
                }
                if ($found) { $add($start, $found, 'far', (string) $steps); } // n : le nombre de pas (parent, enfant, conjoint), « {n} pas » côté page
            }
        } catch (Throwable $_) {}
    }
    return ['nodes' => $nodes, 'edges' => $edges];
}

/** 🕵️ « Lien vers une autre enquête » : son titre, son état, sa personne, ses pistes faites, sa conclusion ; en consultation, rien d'une enquête sur un vivant / une fiche confidentielle */
function enqp_kinv(PDO $pdo, array $q): array
{
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
    $iid = safe_int($q['iid'] ?? 0);
    $s = $pdo->prepare('SELECT id, title, status, person_id FROM investigations WHERE id=?'); $s->execute([$iid]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new RuntimeException('Enquête introuvable.'); }
    $m = (int) $r['person_id'] ? enqb_mini($pdo, (int) $r['person_id']) : null;
    // 🔐 aussi une enquête confidentielle en consultation, ou protégée sans son mot de passe (lib/enquete_modeles.php)
    if (($m && (int) $m['id'] === 0) || (function_exists('enqm_sealed_ids') && isset(enqm_sealed_ids($pdo)[$iid]))) { return ['hidden' => 1, 'title' => '', 'status' => '', 'person' => '', 'done' => 0, 'total' => 0, 'conclusion' => '']; }
    $c = $pdo->prepare("SELECT count(*) AS n, sum(CASE WHEN status IN ('explored','closed') THEN 1 ELSE 0 END) AS d FROM investigation_items WHERE investigation_id=?"); $c->execute([$iid]); $n = $c->fetch(PDO::FETCH_ASSOC) ?: [];
    $ex = enqp_extras($pdo, $iid);
    return ['hidden' => 0, 'title' => (string) $r['title'], 'status' => (string) $r['status'], 'person' => $m ? trim($m['name'] . ($m['years'] !== '' ? ' (' . $m['years'] . ')' : '')) : '',
        'done' => (int) ($n['d'] ?? 0), 'total' => (int) ($n['n'] ?? 0), 'conclusion' => mb_substr((string) ($ex['conclusion'] ?? ''), 0, 4000)];
}

function enqp_ymd($v): string
{
    $v = trim((string) $v);
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
}

/** les champs en plus d'une piste, propres */
function enqp_item_fields(array $f): array
{
    $t = static fn($k, $n = 200) => mb_substr(trim((string) ($f[$k] ?? '')), 0, $n);
    $out = ['depot' => $t('depot'), 'cote' => $t('cote', 120), 'cost' => $t('cost', 40), 'asked' => enqp_ymd($f['asked'] ?? ''), 'due' => enqp_ymd($f['due'] ?? ''),
        'place_id' => max(0, (int) ($f['place_id'] ?? 0)), 'place' => $t('place'), 'answered' => !empty($f['answered']) ? 1 : 0];
    if (isset($f['st'])) { $out['st'] = mb_substr(preg_replace('/[^a-z0-9_]/', '', strtolower((string) $f['st'])) ?? '', 0, 40); }
    return array_filter($out, static fn($v) => $v !== '' && $v !== 0);
}

/** 🗺 les lieux des pistes (pour la vue « Carte ») : celui choisi dans les champs de la piste, sinon celui de l'événement relié */
function enqp_item_places(PDO $pdo, int $id): array
{
    $out = [];
    try {
        $perso = enqp_perso($pdo, $id); $want = [];
        foreach ((array) ($perso['items'] ?? []) as $iid => $f) { if (is_array($f) && (int) ($f['place_id'] ?? 0) > 0) { $want[(int) $iid] = (int) $f['place_id']; } }
        $s = $pdo->prepare('SELECT ii.id, e.place_id FROM investigation_items ii JOIN events e ON e.id=ii.linked_event_id WHERE ii.investigation_id=? AND ii.linked_event_id>0 AND e.place_id IS NOT NULL'); $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if (!isset($want[(int) $r['id']])) { $want[(int) $r['id']] = (int) $r['place_id']; } }
        if (!$want) { return []; }
        $pl = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE id=?');
        foreach ($want as $iid => $pid) {
            $pl->execute([$pid]); $r = $pl->fetch(PDO::FETCH_ASSOC);
            if ($r && $r['latitude'] !== null && $r['longitude'] !== null && $r['latitude'] !== '' ) { $out[$iid] = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'lat' => (float) $r['latitude'], 'lon' => (float) $r['longitude']]; }
        }
    } catch (Throwable $_) { return []; }
    return $out;
}

/** les cotes : la source de la base qui porte cette cote (et son service d'archives) */
function enqp_cote_lookup(PDO $pdo, array $cotes): array
{
    $cotes = array_slice(array_values(array_unique(array_filter(array_map(static fn($c) => mb_substr(trim((string) $c), 0, 80), $cotes)))), 0, 60);
    if (!$cotes) { return []; }
    $cols = array_column($pdo->query('PRAGMA table_info(sources)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $hasCote = in_array('archive_cote', $cols, true); $hasSvc = in_array('archive_service_id', $cols, true);
    $hasSvcT = (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='archive_services'")->fetchColumn();
    $rows = $pdo->query('SELECT id, title, publication, text' . ($hasCote ? ', archive_cote' : '') . ($hasSvc ? ', archive_service_id' : '') . ' FROM sources ORDER BY id DESC LIMIT 20000')->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($cotes as $c) {
        $k = enqp_cote_key($c); if (strlen($k) < 2) { continue; }
        // 🏷 sa fiche d'abord (lib/cotes.php) : son nom, son dépôt, sa source, son recueil, sa clé (« GR 1 K 205 » = « gr1k205 »)
        require_once __DIR__ . '/cotes.php';
        $rec = cote_find($pdo, $k);
        if ($rec) {
            $o = cote_out($pdo, $rec);
            $out[$c] = ['record' => ['id' => $o['id'], 'cote' => $o['cote'], 'title' => $o['title'], 'url' => $o['url'], 'state' => $o['state'], 'recueil_id' => $o['recueil_id'], 'recueil' => $o['recueil']],
                'source' => $o['source_id'] ? ['id' => $o['source_id'], 'title' => $o['source']] : null, 'service' => $o['archive_service_id'] ? ['id' => $o['archive_service_id'], 'name' => $o['service']] : null];
            continue;
        }
        $hit = null;
        foreach ($rows as $r) {
            $own = $hasCote ? enqp_cote_key((string) $r['archive_cote']) : '';
            if ($own !== '' && $own === $k) { $hit = $r; break; }
        }
        if (!$hit) {
            $chars = preg_split('//u', (string) preg_replace('/\s+/u', '', mb_strtolower($c)), -1, PREG_SPLIT_NO_EMPTY) ?: [];
            $re = '/(^|[^a-z0-9])' . implode('\s*', array_map(static fn($ch) => preg_quote($ch, '/'), $chars)) . '($|[^a-z0-9])/u';
            foreach ($rows as $r) { if (@preg_match($re, mb_strtolower($r['title'] . ' ' . $r['publication'] . ' ' . $r['text']))) { $hit = $r; break; } }
        }
        if (!$hit) { $car = cote_carriers($pdo, [$k]); if ($car['recueil']) { $out[$c] = ['source' => null, 'service' => null, 'recueil' => $car['recueil']]; } continue; } // 📚 un recueil qui a cette cote pour référence
        $svc = null;
        if ($hasSvc && $hasSvcT && !empty($hit['archive_service_id'])) { $s = $pdo->prepare('SELECT id, name, short_name FROM archive_services WHERE id=?'); $s->execute([(int) $hit['archive_service_id']]); $svc = $s->fetch(PDO::FETCH_ASSOC) ?: null; }
        $out[$c] = ['source' => ['id' => (int) $hit['id'], 'title' => (string) $hit['title']], 'service' => $svc ? ['id' => (int) $svc['id'], 'name' => (string) ($svc['short_name'] ?: $svc['name'])] : null];
    }
    return $out;
}

/** la cote « AD19 - 4 E 272/12 » et « ad 19 4e272/12 » sont la même : lettres et chiffres seulement, en minuscules */
function enqp_cote_key(string $s): string
{
    $s = mb_strtolower(trim($s));
    if (function_exists('iconv')) { $t = @iconv('UTF-8', 'ASCII//TRANSLIT', $s); if ($t !== false) { $s = $t; } }
    return preg_replace('/[^a-z0-9]+/', '', $s) ?? '';
}

function enqp_negatives(PDO $pdo, int $id): array
{
    if (!enqp_ready($pdo)) { return []; } // 🔒 une lecture ne crée rien
    enqp_ensure($pdo);
    $s = $pdo->prepare('SELECT * FROM investigation_negatives WHERE investigation_id=? ORDER BY searched_on DESC, id DESC'); $s->execute([$id]);
    return array_map(static fn($r) => ['id' => (int) $r['id'], 'investigation_id' => (int) $r['investigation_id'], 'repository' => $r['repository'], 'cote' => $r['cote'],
        'year_from' => (int) $r['year_from'], 'year_to' => (int) $r['year_to'], 'searched_on' => $r['searched_on'], 'note' => $r['note'], 'created_at' => $r['created_at'],
        'folder_path' => (string) ($r['folder_path'] ?? ''), 'why' => (string) ($r['why'] ?? ''), 'media' => enqp_negative_media($pdo, (int) $r['id'])], $s->fetchAll(PDO::FETCH_ASSOC));
}

/** 📎 les images jointes à une recherche négative (seulement celles encore dans l'app), dans l'ordre choisi */
function enqp_negative_media(PDO $pdo, int $nid): array
{
    $s = $pdo->prepare('SELECT m.* FROM investigation_negative_media l JOIN media m ON m.id=l.media_id WHERE l.negative_id=? ORDER BY l.position, l.media_id'); $s->execute([$nid]);
    return array_map(static fn($m) => ['id' => (int) $m['id']] + $m, $s->fetchAll(PDO::FETCH_ASSOC));
}

/** 📎 remplace les images jointes (des médias de l'app qui existent ; au plus 200) */
function enqp_set_negative_media(PDO $pdo, int $nid, array $ids): void
{
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', $ids), static fn($x) => $x > 0))), 0, 200);
    $pdo->prepare('DELETE FROM investigation_negative_media WHERE negative_id=?')->execute([$nid]);
    $ok = $pdo->prepare('SELECT 1 FROM media WHERE id=?');
    $ins = $pdo->prepare('INSERT OR IGNORE INTO investigation_negative_media(negative_id, media_id, position) VALUES(?,?,?)');
    foreach ($ids as $i => $mid) { $ok->execute([$mid]); if ($ok->fetchColumn()) { $ins->execute([$nid, $mid, $i]); } }
}

/** 📁 le chemin d'un dossier de l'ordinateur (texte seulement : l'app de bureau vérifie que c'est bien un dossier avant de l'ouvrir) */
function enqp_folder_path($v): string
{
    $p = trim(str_replace(["\0", "\r", "\n"], '', (string) $v));
    return mb_substr($p, 0, 1000);
}

/** ⚠️ déjà parcouru ? même cote (lettres et chiffres) et des années qui se recouvrent, dans n'importe quelle enquête */
function enqp_check_negative(PDO $pdo, array $q): array
{
    $key = enqp_cote_key((string) ($q['cote'] ?? ''));
    if ($key === '') { return ['matches' => []]; }
    $ready = enqp_ready($pdo); if ($ready) { enqp_ensure($pdo); } // 🔒 une lecture ne crée rien ; sans recherche négative notée, les registres des battues comptent quand même
    $from = safe_int($q['year_from'] ?? 0); $to = safe_int($q['year_to'] ?? 0); if ($to && $from > $to) { [$from, $to] = [$to, $from]; }
    $except = safe_int($q['except'] ?? 0);
    $rows = !$ready ? [] : $pdo->query("SELECT n.*, i.title AS investigation_title FROM investigation_negatives n LEFT JOIN investigations i ON i.id=n.investigation_id ORDER BY n.searched_on DESC, n.id DESC")->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $r) {
        if ((int) $r['id'] === $except || enqp_cote_key((string) $r['cote']) !== $key) { continue; }
        $a = (int) $r['year_from']; $b = (int) $r['year_to'] ?: $a;
        $overlap = !$from || !$a || (max($from, $a) <= min($to ?: $from, $b ?: $a));
        if (!$overlap) { continue; }
        $out[] = ['id' => (int) $r['id'], 'investigation_id' => (int) $r['investigation_id'], 'investigation_title' => (string) ($r['investigation_title'] ?? ''), 'repository' => $r['repository'], 'cote' => $r['cote'],
            'year_from' => $a, 'year_to' => (int) $r['year_to'], 'searched_on' => $r['searched_on']];
    }
    if (!function_exists('bplus_battue_cote_matches')) { require_once __DIR__ . '/battue_plus.php'; } // 🚫 et les registres déjà parcourus dans une battue (même cote)
    $out = array_merge($out, bplus_battue_cote_matches($pdo, $key, $from, $to));
    return ['matches' => $out];
}

function enqp_get(PDO $pdo, array $q): array
{
    $op = (string) ($q['op'] ?? '');
    if ($op === 'cotes_known') { require_once __DIR__ . '/cotes.php'; return ['known' => (object) cotes_known($pdo)]; } // 🏷 lu à chaque ouverture : rien à créer pour lire (lib/cotes.php)
    if (in_array($op, ['cote_get', 'cotes_list', 'cotes_known'], true)) { require_once __DIR__ . '/cotes.php'; return match ($op) { 'cote_get' => cote_get($pdo, $q), 'cotes_list' => cotes_list($pdo), 'cotes_known' => ['known' => (object) cotes_known($pdo)] }; } // 🏷 lib/cotes.php // (avant enqp_ensure : une cote se lit sans rien créer)
    $ready = enqp_ready($pdo); if ($ready) { enqp_ensure($pdo); } // 🔒 une lecture ne crée rien : sans les tables, réponses vides
    if ($op === 'detail') { $id = safe_int($q['id'] ?? 0); $ex = enqp_extras($pdo, $id);
        if (is_array($ex['perso']) && is_array($ex['perso']['custom'] ?? null) && function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { $ex['perso']['custom'] = apa_kiosk_inv($pdo, fd_kiosk_inv($pdo, $id, enqp_custom_kiosk($pdo, $ex['perso']['custom']))); }
        return ['extras' => $ex, 'negatives' => enqp_negatives($pdo, $id), 'places' => (object) enqp_item_places($pdo, $id), 'pieces' => fd_pieces($pdo, $id, is_array($ex['perso']) ? $ex['perso'] : [])]; } // 🗂 le numéro de chaque pièce (lib/fisc_deces.php)
    if ($op === 'check_negative') { return enqp_check_negative($pdo, $q); }
    if ($op === 'blocks') { require_once __DIR__ . '/enquete_blocs.php'; return enqb_blocks($pdo, $q); } // 🧩 les blocs automatiques de la page (lib/enquete_blocs.php)
    if ($op === 'cotes') { $c = $q['cotes'] ?? ''; return ['found' => (object) enqp_cote_lookup($pdo, is_array($c) ? $c : explode('|', (string) $c))]; }
    if ($op === 'kq') { return enqp_kq($pdo, $q); }     // 🔎 bloc « Recherche enregistrée » (enquête et fiches)
    if ($op === 'kin') { return enqp_kin($pdo, $q); }   // 🌳 bloc « Petit arbre »
    if ($op === 'kinv') { return enqp_kinv($pdo, $q); } // 🕵️ bloc « Lien vers une autre enquête »
    if (($rs = sd_get($pdo, $op, $q)) !== null) { return $rs; } // ⚖️ bloc « Dossier de succession » : le résumé (masqué en consultation)
    if (($rd = fd_get($pdo, $op, $q)) !== null) { return $rd; } // 🧾 « La mort vue par le fisc » : la personne (masquée en consultation)
    if (($rf = fp_get($pdo, $op, $q)) !== null) { return $rf; } // 📒 chiffres clés, arbre, chronologie mondiale, carte de la fiche
    if (($r8 = enq8_get($pdo, $op, $q)) !== null) { return $r8; } // 🧱 3e série : la personne de la lettre, même nom au même endroit
    if (($r7 = enq7_get($pdo, $op, $q)) !== null) { return $r7; } // 🧱 2e série : personne, plan, âges, parrains et témoins, distances
    if (($r5 = enqp5_get($pdo, $op, $q)) !== null) { return $r5; } // 🧱 lots 5 et 6 : lieu, foyer, Sosa, métier, prénoms, population, trajet, signatures, actes qui manquent
    if (($r3 = enqp3_get($pdo, $op, $q)) !== null) { return $r3; } // 🧱 lots 3 et 4 : candidats, paroisses, ADN, contexte, parcours, adresse, où chercher, confiance, changements, mots-clés
    if ($op === 'pistes') { return enqp_pistes($pdo, $q); } // 📌 toutes les pistes de toutes les enquêtes (Enquêtes → 📌 Pistes)
    if ($op === 'times') { // le temps passé de chaque enquête (la liste)
        $out = [];
        foreach ($ready ? $pdo->query('SELECT investigation_id FROM investigation_extras')->fetchAll(PDO::FETCH_COLUMN) : [] as $id) { $e = enqp_extras($pdo, (int) $id); $out[(int) $id] = ['elapsed' => $e['elapsed'], 'running' => $e['running'], 'concluded' => $e['conclusion'] !== '']; }
        return ['times' => (object) $out];
    }
    throw new RuntimeException('Demande inconnue.');
}

/**
 * 📌 Enquêtes → Pistes : toutes les pistes (« Pistes, liens et sources ») de toutes les enquêtes, en une liste.
 * « Fait » = explorée ou fermée (impasse) ; « non fait » = à explorer ou en cours. Par défaut : non faites d'abord, puis les plus récentes.
 * Filtres : q (titre, note, lien, enquête), state (todo | done), kind, investigation_id, person_id (la personne de l'enquête ou reliée à la piste) ;
 * sort : '' | date_desc | date_asc | alpha_asc | alpha_desc | enquete. Une seule requête (les personnes reliées en group_concat), 500 lignes au plus.
 * Mode consultation : rien des enquêtes d'une personne vivante ou confidentielle, ni ces personnes dans les pastilles.
 */
function enqp_pistes(PDO $pdo, array $q): array
{
    if (function_exists('ensure_investigation_item_persons')) { ensure_investigation_item_persons($pdo); }
    else { $pdo->exec('CREATE TABLE IF NOT EXISTS investigation_item_persons (id INTEGER PRIMARY KEY AUTOINCREMENT, investigation_item_id INTEGER NOT NULL, person_id INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0)'); }
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $pcols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $hidden = static fn(string $a) => "(COALESCE($a.living_status,'')='living'" . (in_array('is_private', $pcols, true) ? " OR COALESCE($a.is_private,0)=1" : '') . ')';
    $done = "ii.status IN ('explored','closed')";
    $where = []; $params = [];
    if ($kiosk) { $where[] = 'NOT ' . $hidden('p'); }
    $sealed = function_exists('enqm_sealed_ids') ? array_keys(enqm_sealed_ids($pdo)) : []; // 🔐 confidentielle en consultation, protégée sans son mot de passe : ni ses pistes, ni son titre
    $sealedSql = $sealed ? 'i.id NOT IN (' . implode(',', array_map('intval', $sealed)) . ')' : '';
    if ($sealedSql !== '') { $where[] = $sealedSql; }
    $state = (string) ($q['state'] ?? '');
    if ($state === 'todo') { $where[] = "NOT $done"; } elseif ($state === 'done') { $where[] = $done; }
    $kind = (string) ($q['kind'] ?? '');
    if (in_array($kind, ['lead', 'link', 'source', 'document', 'note', 'event'], true)) { $where[] = 'ii.kind=?'; $params[] = $kind; }
    $inv = safe_int($q['investigation_id'] ?? 0); if ($inv > 0) { $where[] = 'ii.investigation_id=?'; $params[] = $inv; }
    $pid = safe_int($q['person_id'] ?? 0);
    if ($pid > 0) { $where[] = '(i.person_id=? OR ii.id IN (SELECT investigation_item_id FROM investigation_item_persons WHERE person_id=?))'; $params[] = $pid; $params[] = $pid; }
    $text = trim((string) ($q['q'] ?? ''));
    if ($text !== '') { $where[] = '(ii.title LIKE ? COLLATE NOCASE OR ii.notes LIKE ? COLLATE NOCASE OR ii.url LIKE ? COLLATE NOCASE OR i.title LIKE ? COLLATE NOCASE)'; for ($n = 0; $n < 4; $n++) { $params[] = '%' . $text . '%'; } }
    $w = $where ? ' WHERE ' . implode(' AND ', $where) : '';
    $from = ' FROM investigation_items ii JOIN investigations i ON i.id=ii.investigation_id JOIN persons p ON p.id=i.person_id';
    $order = match ((string) ($q['sort'] ?? '')) {
        'date_desc' => 'ii.created_at DESC, ii.id DESC', 'date_asc' => 'ii.created_at ASC, ii.id ASC',
        'alpha_asc' => 'ii.title COLLATE NOCASE ASC, ii.id', 'alpha_desc' => 'ii.title COLLATE NOCASE DESC, ii.id',
        'enquete' => "i.title COLLATE NOCASE, CASE WHEN $done THEN 1 ELSE 0 END, ii.created_at DESC, ii.id DESC",
        default => "CASE WHEN $done THEN 1 ELSE 0 END, ii.created_at DESC, ii.id DESC",
    };
    $c = $pdo->prepare("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN $done THEN 0 ELSE 1 END),0) AS todo$from$w"); $c->execute($params); $cnt = $c->fetch(PDO::FETCH_ASSOC) ?: ['n' => 0, 'todo' => 0];
    $limit = max(1, min(2000, safe_int($q['limit'] ?? 500) ?: 500));
    $hideLinked = $kiosk ? ' AND NOT ' . $hidden('lp') : '';
    $sql = "SELECT ii.*, i.title AS investigation_title, i.status AS investigation_status, i.person_id AS investigation_person_id,
        trim(replace(replace(COALESCE(p.first_name,'')||' '||COALESCE(p.middle_name,'')||' '||COALESCE(p.last_name,''),'  ',' '),'  ',' ')) AS person_name,
        (SELECT group_concat(x.id || ':' || x.nm, '|') FROM (SELECT lp.id, trim(replace(COALESCE(lp.first_name,'')||' '||COALESCE(lp.last_name,''),'  ',' ')) AS nm
            FROM investigation_item_persons iip JOIN persons lp ON lp.id=iip.person_id WHERE iip.investigation_item_id=ii.id$hideLinked ORDER BY iip.position, iip.id) x) AS linked_people,
        CASE WHEN $done THEN 1 ELSE 0 END AS is_done$from$w ORDER BY $order LIMIT $limit";
    $s = $pdo->prepare($sql); $s->execute($params);
    $rows = [];
    $evPriv = in_array('is_private', array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    $evStmt = $kiosk && $evPriv ? $pdo->prepare('SELECT COALESCE(is_private,0) FROM events WHERE id=?') : null;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $ids = []; $names = [];
        foreach (array_filter(explode('|', (string) ($r['linked_people'] ?? ''))) as $part) { [$id, $nm] = array_pad(explode(':', $part, 2), 2, ''); if ((int) $id > 0) { $ids[] = (int) $id; $names[] = $nm; } }
        unset($r['linked_people']);
        $r['linked_person_ids'] = implode(',', $ids); $r['linked_person_names'] = implode('|', $names);
        $r['id'] = (int) $r['id']; $r['investigation_id'] = (int) $r['investigation_id']; $r['is_done'] = (int) $r['is_done'];
        $ev = (int) ($r['linked_event_id'] ?? 0);
        if ($ev && $evStmt) { $evStmt->execute([$ev]); if ((int) $evStmt->fetchColumn() === 1) { $r['linked_event_id'] = 0; $r['linked_event_label'] = ''; } }
        elseif ($ev && function_exists('investigation_event_label')) { $l = investigation_event_label($pdo, $ev); if ($l !== '') { $r['linked_event_label'] = $l; } }
        $rows[] = $r;
    }
    // les enquêtes (pour le filtre « Enquête ») : celles qui ont au moins une piste
    $invs = $pdo->query('SELECT i.id, i.title, COUNT(ii.id) AS n FROM investigations i JOIN investigation_items ii ON ii.investigation_id=i.id JOIN persons p ON p.id=i.person_id'
        . ($kiosk || $sealedSql !== '' ? ' WHERE ' . implode(' AND ', array_filter([$kiosk ? 'NOT ' . $hidden('p') : '', $sealedSql])) : '') . ' GROUP BY i.id ORDER BY i.title COLLATE NOCASE')->fetchAll(PDO::FETCH_ASSOC);
    return ['pistes' => $rows, 'total' => (int) $cnt['n'], 'todo' => (int) $cnt['todo'], 'investigations' => array_map(static fn($x) => ['id' => (int) $x['id'], 'title' => (string) $x['title'], 'n' => (int) $x['n']], $invs), 'limit' => $limit];
}

function enqp_post(PDO $pdo, array $d): array
{
    enqp_ensure($pdo);
    $op = (string) ($d['op'] ?? '');
    $id = safe_int($d['investigation_id'] ?? 0);
    $needInv = static function () use ($pdo, $id) { if (!$id || !enqp_inv_exists($pdo, $id)) { throw new RuntimeException('Enquête introuvable.'); } };
    if (($r7 = enq7_post($pdo, $op, $d)) !== null) { return $r7; } // 🧱 🏠 recensement → la base (et ↶)
    if (($r3 = enqp3_post($pdo, $op, $d, $id)) !== null) { return $r3; } // 🧱 📎 fichier joint, 📖 dépouillement → la base (et ↶)
    if (($rd = fd_post($pdo, $op, $d, $id)) !== null) { return $rd; } // 🧾 « La mort vue par le fisc » : sur la fiche, vers une enquête, numéros des pièces (et ↶)
    switch ($op) {
        case 'save_conclusion': {
            $needInv();
            $before = enqp_extras($pdo, $id);
            $kept = array_values(array_unique(array_filter(array_map('intval', is_array($d['kept_item_ids'] ?? null) ? $d['kept_item_ids'] : explode(',', (string) ($d['kept_item_ids'] ?? '')))))) ;
            $conclusion = mb_substr(safe_text($d['conclusion'] ?? ''), 0, 20000);
            enqp_upsert($pdo, $id, ['conclusion' => $conclusion, 'proof' => mb_substr(safe_text($d['proof'] ?? ''), 0, 40000), 'kept_item_ids' => implode(',', $kept),
                'concluded_at' => $conclusion !== '' ? ($before['concluded_at'] ?: date('Y-m-d H:i:s')) : '']);
            $status = null;
            if (!empty($d['close'])) {
                $s = $pdo->prepare('SELECT status FROM investigations WHERE id=?'); $s->execute([$id]); $status = (string) $s->fetchColumn();
                $pdo->prepare("UPDATE investigations SET status='closed', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$id]);
            }
            if (function_exists('log_change')) { log_change($pdo, 'investigation', $id, 'update', 'Conclusion de l’enquête', ['conclusion' => $before['conclusion']], ['conclusion' => $conclusion]); }
            return ['extras' => enqp_extras($pdo, $id), 'before' => ['conclusion' => $before['conclusion'], 'proof' => $before['proof'], 'kept_item_ids' => $before['kept_item_ids'], 'concluded_at' => $before['concluded_at'], 'status' => $status]];
        }
        case 'restore_conclusion': { // ↶ Annuler : la conclusion d'avant (et l'état d'avant la clôture)
            $needInv();
            $b = is_array($d['before'] ?? null) ? $d['before'] : [];
            enqp_upsert($pdo, $id, ['conclusion' => safe_text($b['conclusion'] ?? ''), 'proof' => safe_text($b['proof'] ?? ''), 'kept_item_ids' => implode(',', array_map('intval', (array) ($b['kept_item_ids'] ?? []))), 'concluded_at' => safe_text($b['concluded_at'] ?? '')]);
            $st = (string) ($b['status'] ?? '');
            if (in_array($st, ['open', 'paused', 'closed'], true)) { $pdo->prepare('UPDATE investigations SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$st, $id]); }
            return ['extras' => enqp_extras($pdo, $id)];
        }
        case 'chrono': { // ⏱ start | stop | reset | set (secondes)
            $needInv();
            $e = enqp_extras($pdo, $id); $what = (string) ($d['what'] ?? '');
            if ($what === 'start' && !$e['running']) { enqp_upsert($pdo, $id, ['chrono_started' => date('Y-m-d H:i:s')]); }
            elseif ($what === 'stop' && $e['running']) { enqp_upsert($pdo, $id, ['seconds' => $e['elapsed'], 'chrono_started' => '']); require_once __DIR__ . '/enquete_blocs.php'; enqb_time_log($pdo, $id, (string) $e['chrono_started'], $e['elapsed'] - $e['seconds']); } // ⏱ et une ligne pour « Temps passé » par semaine
            elseif ($what === 'reset') { enqp_upsert($pdo, $id, ['seconds' => 0, 'chrono_started' => '']); }
            elseif ($what === 'set') { enqp_upsert($pdo, $id, ['seconds' => max(0, min(10_000_000, safe_int($d['seconds'] ?? 0))), 'chrono_started' => $e['running'] ? date('Y-m-d H:i:s') : '']); }
            return ['extras' => enqp_extras($pdo, $id), 'before' => ['seconds' => $e['elapsed']]];
        }
        case 'save_negative': {
            $needInv();
            $nid = safe_int($d['id'] ?? 0);
            $cote = mb_substr(safe_text($d['cote'] ?? ''), 0, 300); $repo = mb_substr(safe_text($d['repository'] ?? ''), 0, 300);
            if ($cote === '' && $repo === '') { throw new RuntimeException('Donne au moins la cote ou le fonds parcouru.'); }
            $from = safe_int($d['year_from'] ?? 0); $to = safe_int($d['year_to'] ?? 0); if ($to && $from > $to) { [$from, $to] = [$to, $from]; }
            $on = safe_text($d['searched_on'] ?? ''); if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $on)) { $on = date_ici('Y-m-d'); }
            $vals = [$repo, $cote, $from, $to, $on, mb_substr(safe_text($d['note'] ?? ''), 0, 4000)];
            if ($nid) {
                $c = $pdo->prepare('SELECT 1 FROM investigation_negatives WHERE id=? AND investigation_id=?'); $c->execute([$nid, $id]);
                if (!$c->fetchColumn()) { throw new RuntimeException('Recherche introuvable.'); }
                $vals[] = $nid; $vals[] = $id; $pdo->prepare('UPDATE investigation_negatives SET repository=?, cote=?, year_from=?, year_to=?, searched_on=?, note=? WHERE id=? AND investigation_id=?')->execute($vals);
            }
            else { $pdo->prepare('INSERT INTO investigation_negatives(repository, cote, year_from, year_to, searched_on, note, investigation_id) VALUES(?,?,?,?,?,?,?)')->execute([...$vals, $id]); $nid = (int) $pdo->lastInsertId(); }
            // 📎 pièces jointes : seulement si la fenêtre les envoie (une ancienne fenêtre ne les efface pas)
            if (array_key_exists('media_ids', $d)) { enqp_set_negative_media($pdo, $nid, is_array($d['media_ids']) ? $d['media_ids'] : explode(',', (string) $d['media_ids'])); }
            if (array_key_exists('folder_path', $d)) { $pdo->prepare('UPDATE investigation_negatives SET folder_path=? WHERE id=?')->execute([enqp_folder_path($d['folder_path']), $nid]); }
            if (array_key_exists('why', $d)) { $pdo->prepare('UPDATE investigation_negatives SET why=? WHERE id=?')->execute([in_array($d['why'], ENQP_NEG_WHY, true) ? (string) $d['why'] : '', $nid]); } // ❓ pourquoi rien
            $pdo->prepare('UPDATE investigations SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$id]);
            return ['id' => $nid];
        }
        case 'delete_negative': {
            $nid = safe_int($d['id'] ?? 0);
            $s = $pdo->prepare('SELECT * FROM investigation_negatives WHERE id=?'); $s->execute([$nid]); $row = $s->fetch(PDO::FETCH_ASSOC);
            if (!$row) { throw new RuntimeException('Recherche introuvable.'); }
            $m = $pdo->prepare('SELECT media_id FROM investigation_negative_media WHERE negative_id=? ORDER BY position, media_id'); $m->execute([$nid]);
            $row['media_ids'] = array_map('intval', $m->fetchAll(PDO::FETCH_COLUMN)); // 📎 pour ↶ : les médias restent dans l'app, seul le lien part
            $pdo->prepare('DELETE FROM investigation_negative_media WHERE negative_id=?')->execute([$nid]);
            $pdo->prepare('DELETE FROM investigation_negatives WHERE id=?')->execute([$nid]);
            return ['row' => $row];
        }
        case 'restore_negative': {
            $r = is_array($d['row'] ?? null) ? $d['row'] : [];
            $nid = safe_int($r['id'] ?? 0); $inv = safe_int($r['investigation_id'] ?? 0);
            if (!$nid || !enqp_inv_exists($pdo, $inv)) { throw new RuntimeException('L’enquête de cette recherche n’existe plus.'); }
            $pdo->prepare('INSERT OR IGNORE INTO investigation_negatives(id, investigation_id, repository, cote, year_from, year_to, searched_on, note, created_at) VALUES(?,?,?,?,?,?,?,?,?)')
                ->execute([$nid, $inv, safe_text($r['repository'] ?? ''), safe_text($r['cote'] ?? ''), safe_int($r['year_from'] ?? 0), safe_int($r['year_to'] ?? 0), safe_text($r['searched_on'] ?? ''), safe_text($r['note'] ?? ''), safe_text($r['created_at'] ?? '') ?: date('Y-m-d H:i:s')]);
            // 📎 ses pièces jointes reviennent aussi (le dossier et les images encore dans l'app)
            $pdo->prepare('UPDATE investigation_negatives SET folder_path=?, why=? WHERE id=?')->execute([enqp_folder_path($r['folder_path'] ?? ''), in_array($r['why'] ?? '', ENQP_NEG_WHY, true) ? (string) $r['why'] : '', $nid]);
            if (is_array($r['media_ids'] ?? null) && $r['media_ids']) { enqp_set_negative_media($pdo, $nid, $r['media_ids']); }
            return ['id' => $nid];
        }
        case 'item_status': { // 🧩 une piste glissée dans une autre colonne : seul son état change
            $iid = safe_int($d['item_id'] ?? 0); $st = (string) ($d['status'] ?? '');
            if (!in_array($st, ['promising', 'explored', 'to_explore_priority', 'to_explore', 'closed'], true)) { throw new RuntimeException('État inconnu.'); }
            $s = $pdo->prepare('SELECT * FROM investigation_items WHERE id=?'); $s->execute([$iid]); $old = $s->fetch(PDO::FETCH_ASSOC);
            if (!$old) { throw new RuntimeException('Piste introuvable.'); }
            $pdo->prepare('UPDATE investigation_items SET status=? WHERE id=?')->execute([$st, $iid]);
            $pdo->prepare('UPDATE investigations SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([(int) $old['investigation_id']]);
            if (function_exists('log_change')) { log_change($pdo, 'investigation_item', $iid, 'update', 'Piste : ' . $old['title'], ['status' => $old['status']], ['status' => $st]); }
            return ['id' => $iid, 'old' => (string) $old['status']];
        }
        case 'restore_folder': { // ↶ un dossier de pièces supprimé : le même dossier, ses médias et sous-dossiers y reviennent
            $f = is_array($d['folder'] ?? null) ? $d['folder'] : [];
            $fid = safe_int($f['id'] ?? 0); $inv = safe_int($f['investigation_id'] ?? 0); $parent = safe_int($f['parent_id'] ?? 0) ?: null;
            if (!$fid || !enqp_inv_exists($pdo, $inv)) { throw new RuntimeException('L’enquête de ce dossier n’existe plus.'); }
            if ($parent) { $c = $pdo->prepare('SELECT 1 FROM investigation_media_folders WHERE id=? AND investigation_id=?'); $c->execute([$parent, $inv]); if (!$c->fetchColumn()) { $parent = null; } }
            $st = function_exists('investigation_folder_style') ? investigation_folder_style(['color' => $f['color'] ?? '', 'icon' => $f['icon'] ?? '']) : ['color' => '', 'icon' => '']; // 🎨 sa couleur et son icône aussi
            $pdo->prepare('INSERT OR IGNORE INTO investigation_media_folders(id, investigation_id, parent_id, name, color, icon) VALUES(?,?,?,?,?,?)')->execute([$fid, $inv, $parent, safe_text($f['name'] ?? 'Dossier') ?: 'Dossier', $st['color'], $st['icon']]);
            $m = $pdo->prepare('UPDATE investigation_media SET folder_id=? WHERE id=? AND investigation_id=?');
            foreach ((array) ($d['media_links'] ?? []) as $l) { $m->execute([$fid, safe_int($l), $inv]); }
            $c = $pdo->prepare('UPDATE investigation_media_folders SET parent_id=? WHERE id=? AND investigation_id=?');
            foreach ((array) ($d['children'] ?? []) as $k) { if (safe_int($k) !== $fid) { $c->execute([$fid, safe_int($k), $inv]); } }
            return ['id' => $fid];
        }
        case 'relink_media_item': { // ↶ un média retiré d'une piste
            $lid = safe_int($d['link_id'] ?? 0); $iid = safe_int($d['item_id'] ?? 0);
            if (!$lid || !$iid) { throw new RuntimeException('Paramètres manquants'); }
            $pdo->prepare('INSERT OR IGNORE INTO investigation_media_items(investigation_media_id, investigation_item_id) VALUES(?,?)')->execute([$lid, $iid]);
            return ['ok' => true];
        }
        case 'perso_save': { // 🧩 la page à la carte d'une enquête (tout le réglage ; « before » pour ↶ Annuler)
            $needInv();
            $before = enqp_perso($pdo, $id);
            $p = $d['perso'] ?? [];
            if (is_string($p)) { $p = json_decode($p, true); }
            if (!is_array($p)) { $p = []; }
            // 🖌 les cadres (blocs, sections, « tous les blocs ») : validés comme partout (lib/cadres.php), jamais de CSS gardé tel quel
            if (array_key_exists('cadres', $p)) { $c = function_exists('cadre_clean_any') ? cadre_clean_any($p['cadres']) : []; if ($c) { $p['cadres'] = $c; } else { unset($p['cadres']); } }
            // 🔗 les liens gardés (bloc « Liens utiles ») : seulement http(s) ; javascript:, data:… retirés
            if (is_array($p['bx']['links'] ?? null)) { $p['bx']['links'] = array_values(array_filter($p['bx']['links'], static fn($x) => is_array($x) && preg_match('~^https?://[^\s"<>]+$~i', trim((string) ($x['url'] ?? ''))))); }
            // 🧩 les cadres à toi : sortes connues, tailles bornées, types tenus, images et documents relus dans la base
            // 🙈 jamais de bloc perdu en silence (enqp_custom_clean n'en garde que 160) : au-delà, on le dit et rien n'est écrit
            if (is_array($p['custom'] ?? null) && count($p['custom']) > 160) { throw new RuntimeException('Trop de blocs dans cette enquête (160 au plus) : retires-en un avant d’en ajouter.'); }
            if (array_key_exists('custom', $p)) { $p['custom'] = enqp_custom_clean($pdo, $p['custom']); if (!$p['custom']) { unset($p['custom']); } }
            // ⏰ échéancier et courriers : une tâche datée pas faite, une réponse attendue pas reçue → un rappel (catégorie « Enquêtes »)
            $cu = is_array($p['custom'] ?? null) ? $p['custom'] : [];
            enqp_reminders_sync($pdo, $id, $cu, is_array($before) ? $before : []);
            if ($cu) { $p['custom'] = $cu; }
            fd_perso_save($pdo, $id, $p, is_array($before) ? $before : []); // 🧾 « Il n'est pas dans la table » → recherche sans résultat ; 🗂 les numéros des pièces gardés
            if (is_array($p['groups'] ?? null)) { foreach ($p['groups'] as &$g) { if (is_array($g) && array_key_exists('frame', $g)) { $g['frame'] = !empty($g['frame']); } } unset($g); }
            enqp_perso_store($pdo, $id, $p);
            return ['perso' => enqp_extras($pdo, $id)['perso'], 'before' => $before ?: new stdClass()];
        }
        case 'perso_audio': { // 🎙 une note vocale (bloc « Note vocale ») : enregistrée dans media/enquetes-audio/, jamais envoyée ailleurs
            if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { throw new RuntimeException('Mode consultation : rien ne peut être modifié.'); }
            $sheet = safe_int($d['sheet_id'] ?? 0);
            if ($id) { $needInv(); } elseif ($sheet) { $s = $pdo->prepare('SELECT 1 FROM topic_sheets WHERE id=?'); $s->execute([$sheet]); if (!$s->fetchColumn()) { throw new RuntimeException('Fiche introuvable.'); } }
            else { throw new RuntimeException('Enquête introuvable.'); }
            $raw = (string) ($d['data'] ?? '');
            if ($raw === '' || strlen($raw) > 5_600_000) { throw new RuntimeException('Note trop longue (4 Mo au plus).'); }
            $bin = base64_decode($raw, true);
            if ($bin === false || $bin === '' || strlen($bin) > 4_000_000) { throw new RuntimeException('Note trop longue (4 Mo au plus).'); }
            // le contenu dit ce qu'il est (pas le nom envoyé) : WebM / Matroska, Ogg, MP4 (m4a)
            $ext = str_starts_with($bin, "\x1A\x45\xDF\xA3") ? 'webm' : (str_starts_with($bin, 'OggS') ? 'ogg' : (substr($bin, 4, 4) === 'ftyp' ? 'm4a' : ''));
            if ($ext === '') { throw new RuntimeException('Ce n’est pas un enregistrement audio reconnu.'); }
            if (!defined('MEDIA_DIR')) { throw new RuntimeException('Dossier des médias introuvable.'); }
            $dir = MEDIA_DIR . '/enquetes-audio';
            if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) { throw new RuntimeException('Impossible de créer le dossier des notes vocales.'); }
            $f = 'enquetes-audio/' . ($id ? 'enq' . $id : 'fiche' . $sheet) . '-' . bin2hex(random_bytes(8)) . '.' . $ext;
            if (@file_put_contents(MEDIA_DIR . '/' . $f, $bin) === false) { throw new RuntimeException('Impossible d’enregistrer la note vocale.'); }
            return ['f' => $f];
        }
        case 'set_text': { // ✎ la question, ce que je sais, les documents : écrits sur la page
            $needInv();
            $field = (string) ($d['field'] ?? '');
            if (!in_array($field, ['question', 'known_facts', 'documents'], true)) { throw new RuntimeException('Champ inconnu.'); }
            $s = $pdo->prepare("SELECT $field FROM investigations WHERE id=?"); $s->execute([$id]); $before = (string) $s->fetchColumn();
            $value = mb_substr(str_replace("\r\n", "\n", (string) ($d['value'] ?? '')), 0, 60000);
            $pdo->prepare("UPDATE investigations SET $field=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$value, $id]);
            if (function_exists('log_change')) { log_change($pdo, 'investigation', $id, 'update', 'Enquête : ' . $field, [$field => $before], [$field => $value]); }
            return ['before' => $before, 'value' => $value];
        }
        case 'item_fields': { // 📋 les champs en plus d'une piste ; « réponse attendue le » → un rappel sur la piste (s'il n'y en a pas déjà un)
            $needInv();
            $iid = safe_int($d['item_id'] ?? 0);
            $s = $pdo->prepare('SELECT * FROM investigation_items WHERE id=? AND investigation_id=?'); $s->execute([$iid, $id]); $item = $s->fetch(PDO::FETCH_ASSOC);
            if (!$item) { throw new RuntimeException('Piste introuvable.'); }
            $perso = enqp_perso($pdo, $id);
            $items = is_array($perso['items'] ?? null) ? $perso['items'] : [];
            $beforeFields = $items[(string) $iid] ?? new stdClass();
            $f = enqp_item_fields(is_array($d['fields'] ?? null) ? $d['fields'] : []);
            if (!empty($d['keep_st']) && is_array($beforeFields) && isset($beforeFields['st']) && !isset($f['st'])) { $f['st'] = $beforeFields['st']; }
            if ($f) { $items[(string) $iid] = $f; } else { unset($items[(string) $iid]); }
            $perso['items'] = $items ?: new stdClass();
            enqp_perso_store($pdo, $id, $perso);
            $beforeRem = ['reminder_mode' => (string) $item['reminder_mode'], 'reminder_due_at' => (string) $item['reminder_due_at'], 'reminder_done' => (int) $item['reminder_done']];
            $reminder = false;
            $due = $f['due'] ?? '';
            if ($due !== '' && empty($f['answered']) && ((string) $item['reminder_mode'] === 'none' || (string) $item['reminder_due_at'] === '' || !empty($d['set_reminder']))) {
                $pdo->prepare("UPDATE investigation_items SET reminder_mode='on', reminder_due_at=?, reminder_done=0 WHERE id=?")->execute([$due, $iid]);
                $reminder = true;
            }
            $pdo->prepare('UPDATE investigations SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$id]);
            return ['fields' => $f ?: new stdClass(), 'before' => $beforeFields, 'before_reminder' => $beforeRem, 'reminder' => $reminder, 'overdue' => $due !== '' && $due < date_ici('Y-m-d') && empty($f['answered'])];
        }
        case 'item_reminder_restore': { // ↶ le rappel d'avant
            $iid = safe_int($d['item_id'] ?? 0); $r = is_array($d['reminder'] ?? null) ? $d['reminder'] : [];
            $mode = in_array($r['reminder_mode'] ?? 'none', ['none', 'on', 'before', 'after'], true) ? $r['reminder_mode'] : 'none';
            $pdo->prepare('UPDATE investigation_items SET reminder_mode=?, reminder_due_at=?, reminder_done=? WHERE id=?')->execute([$mode, enqp_ymd($r['reminder_due_at'] ?? ''), (int) ($r['reminder_done'] ?? 0) ? 1 : 0, $iid]);
            return ['ok' => true];
        }
        case 'cote_save': case 'cote_restore': case 'cote_merge': case 'cote_merge_undo': { // 🏷 la fiche d'une cote (lib/cotes.php)
            require_once __DIR__ . '/cotes.php';
            return match ($op) { 'cote_save' => cote_save($pdo, $d), 'cote_restore' => cote_restore($pdo, $d), 'cote_merge' => cote_merge($pdo, $d), 'cote_merge_undo' => cote_merge_undo($pdo, $d) };
        }
        case 'doc_to_source': { // 📚 « → en faire une source » : une source de la base, reliée à la personne de l'enquête
            $needInv();
            $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$id]); $pid = (int) $s->fetchColumn();
            $title = mb_substr(safe_text($d['title'] ?? ''), 0, 300); $url = safe_text($d['url'] ?? '');
            if ($title === '') { throw new RuntimeException('Donne un nom à la source.'); }
            if ($url !== '' && (!filter_var($url, FILTER_VALIDATE_URL) || !in_array(parse_url($url, PHP_URL_SCHEME), ['http', 'https'], true))) { $url = ''; }
            $pdo->prepare("INSERT INTO sources(title, url, text) VALUES(?,?,?)")->execute([$title, $url, mb_substr(safe_text($d['note'] ?? ''), 0, 4000)]);
            $sid = (int) $pdo->lastInsertId();
            $cols = array_column($pdo->query('PRAGMA table_info(sources)')->fetchAll(PDO::FETCH_ASSOC), 'name');
            if (in_array('source_type', $cols, true)) { $pdo->prepare('UPDATE sources SET source_type=? WHERE id=?')->execute([$url !== '' ? 'internet' : 'archive', $sid]); }
            $cote = mb_substr(safe_text($d['cote'] ?? ''), 0, 120);
            if ($cote !== '' && in_array('archive_cote', $cols, true)) { $pdo->prepare('UPDATE sources SET archive_cote=? WHERE id=?')->execute([$cote, $sid]); }
            if ($pid) { $pdo->prepare("INSERT INTO source_links(entity_type, entity_id, source_record_id, page, note) VALUES('person',?,?,'',?)")->execute([$pid, $sid, mb_substr(safe_text($d['link_note'] ?? ''), 0, 300)]); }
            if (function_exists('log_change')) { log_change($pdo, 'source', $sid, 'create', 'Source « ' . $title . ' » (depuis une enquête)'); }
            return ['id' => $sid];
        }
        case 'undo_source': { // ↶ la source faite depuis un document (seulement si personne d'autre ne la cite)
            $sid = safe_int($d['source_id'] ?? 0);
            // 🔒 une source citée ailleurs (plus d'un lien, ou reliée depuis) ne s'efface pas : seul le lien fait depuis l'enquête existait
            $n = $pdo->prepare('SELECT COUNT(*) FROM source_links WHERE source_record_id=?'); $n->execute([$sid]);
            if ((int) $n->fetchColumn() > 1) { throw new RuntimeException('Cette source est déjà citée ailleurs : elle reste.'); }
            $pdo->prepare('DELETE FROM source_links WHERE source_record_id=?')->execute([$sid]);
            $pdo->prepare('DELETE FROM sources WHERE id=?')->execute([$sid]);
            return ['ok' => true];
        }
        case 'duplicate': { // ⧉ question, personnes, pistes (sans les pièces ni le temps)
            $needInv();
            $s = $pdo->prepare('SELECT * FROM investigations WHERE id=?'); $s->execute([$id]); $inv = $s->fetch(PDO::FETCH_ASSOC);
            $title = mb_substr(safe_text($d['title'] ?? '') ?: ($inv['title'] . ' (copie)'), 0, 300);
            $pdo->prepare("INSERT INTO investigations(person_id, title, question, known_facts, documents, status) VALUES(?,?,?,?,?,'open')")->execute([(int) $inv['person_id'], $title, (string) $inv['question'], (string) $inv['known_facts'], (string) $inv['documents']]);
            $new = (int) $pdo->lastInsertId();
            $pdo->prepare('INSERT OR IGNORE INTO investigation_persons(investigation_id, person_id, role) SELECT ?, person_id, role FROM investigation_persons WHERE investigation_id=?')->execute([$new, $id]);
            $pdo->prepare("INSERT INTO investigation_items(investigation_id, kind, title, url, notes, status) SELECT ?, kind, title, url, notes, status FROM investigation_items WHERE investigation_id=? ORDER BY id")->execute([$new, $id]);
            $perso = enqp_perso($pdo, $id); unset($perso['items'], $perso['docs'], $perso['pieces']['nums']); foreach (is_array($perso['custom'] ?? null) ? $perso['custom'] : [] as $ci => $cc) { if (is_array($cc) && ($cc['kind'] ?? '') === 'fisc') { $perso['custom'][$ci]['nid'] = 0; } if (is_array($cc) && ($cc['kind'] ?? '') === 'archive' && !empty($cc['rid'])) { try { $perso['custom'][$ci]['rid'] = apa_copy($pdo, (int) $cc['rid'], $new); } catch (Throwable $_) { $perso['custom'][$ci]['rid'] = 0; } } } // 🧩 la page à la carte suit (pas l'état des documents ni les champs des pistes)
            if ($perso) { enqp_perso_store($pdo, $new, $perso); }
            if (function_exists('log_change')) { log_change($pdo, 'investigation', $new, 'create', 'Enquête « ' . $title . ' » (copie)'); }
            return ['id' => $new];
        }
    }
    throw new RuntimeException('Demande inconnue.');
}
