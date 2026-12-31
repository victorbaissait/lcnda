<?php
declare(strict_types=1);

/**
 * 📚 Ranger UNE info vérifiée, et la reprendre exactement. Partagé par « 📄 Un document » (lib/document_lu.php) et
 * « 🧩 Des trouvailles » (lib/trouvailles.php). Préfixe rgd_.
 *
 *   rgd_apply(PDO $pdo, array $it, array $src): array  → le reçu {done:[{table, id, …}], label, person_id, open, dest, source_id, already?}
 *   rgd_undo(PDO $pdo, array $receipt): array          → retire exactement ce que dit ce reçu ; rend ce qui est GARDÉ parce que tu l’as changé
 *     toi-même depuis : [{label, person_id, table, id}] ([] = tout est parti). Alors rien de ce reçu ne part : l’info reste entière, avec sa source.
 *   (corriger une info déjà rangée : rgd_undo(…, false), rgd_again, rgd_apply, puis rgd_free_made sur l’ancien reçu — voir dlu_take)
 *
 * « Changé toi-même » : ce que le rangement laisse est noté (rgd_made.print, une empreinte de ce qui est écrit : rgd_sign). Une correction, une photo,
 * une source, un témoin… ajoutés à la main se voient (rgd_touched). Ce que le rangement change lui-même ensuite, « Je l’ai vu sur l’acte », la
 * fiabilité, la fiche seulement ouverte ne comptent pas. Un reçu sans empreinte : tout part, comme avant.
 *
 * On appelle les deux DANS une transaction d’écriture (rgd_begin l’ouvre si l’appelant ne l’a pas fait). Rien n’est inventé :
 * chaque info porte sa source (« titre, auteur, année, page ») et la phrase exacte en citation. Rien n’est écrit deux fois : la même
 * info, de la même source, rend un reçu « déjà rangé » (already = true, done vide).
 *
 * $it : dest = info | evt | acte | nom | personne | lien | note | piste | question | hypothese | repere (un fait d’histoire, dans la frise de l’enquête) | document | livre | lieu | courrier |
 *       image | dossier | cite (juste son nom, dans « Noms cités ») | rien
 *       person_id, ou person {first, last, gender (m|f), birth, death, birth_place, death_place, birth_text, death_text (ce que le document écrit, quand on ne sait pas le découper : la description), occupation, living, outside}
 *       event {tag|type_id|slug, date, place|place_id, text, k (« repere » : AAAAMMJJ, sa place dans la frise)} · more [{event, title}] (d’autres du même coup : plusieurs métiers) · comment (gardé avec la source) · title · text · quote (la phrase exacte) · page (imprimée) · file_page (dans le fichier)
 *       seen (« j’ai vu l’acte moi-même ») · degree etabli|probable|hypothese|inconnu · investigation_id · folders [ids] · ref {archive, commune, register, years, cote, view, act}
 *       conflict fiche|doc|deux (sa fiche a déjà une naissance, un décès… qui dit autre chose) · related_id ou related {…} et relation
 *       parent|child|spouse (« lien », mariage) · project_id (Atelier de recherche) · to (le destinataire d’un courrier) · media_id (« image »)
 * $src : source_id (déjà créée), ou title, author, year, kind livre|gens|asso|ia|moi ; media_id (le document, l’image) ; url
 */

require_once __DIR__ . '/transcription_actes.php';

const RGD_DESTS = ['info', 'evt', 'acte', 'nom', 'personne', 'lien', 'note', 'piste', 'question', 'hypothese', 'repere', 'menage', 'essai', 'tableau', 'document', 'livre', 'lieu', 'courrier', 'image', 'dossier', 'cite', 'rien'];
const RGD_DEGREES = ['etabli', 'probable', 'hypothese', 'inconnu'];
require_once __DIR__ . '/ranger_tableaux.php';
const RGD_KINDS = ['livre', 'gens', 'asso', 'ia', 'moi'];
/** une fiche n’en a qu’un : s’il y en a déjà un qui dit autre chose, c’est à l’utilisateur de choisir */
const RGD_UNIQUE = ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM', 'MARR'];
const RGD_REF = ['archive', 'commune', 'register', 'years', 'cote', 'view', 'view_total', 'act'];

/* ─────────── petites mains ─────────── */

function rgd_t(string $s, array $v = []): string
{
    if (function_exists('i18n_t')) { return i18n_t($s, $v); }
    foreach ($v as $k => $x) { $s = str_replace('{' . $k . '}', (string) $x, $s); }
    return $s;
}

/** un texte d’une ligne, borné */
function rgd_str(mixed $v, int $max): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = mb_check_encoding($s, 'UTF-8') ? $s : (string) mb_convert_encoding($s, 'UTF-8', 'UTF-8');
    return mb_substr(trim((string) preg_replace('/[\s\p{Cc}]+/u', ' ', $s)), 0, $max);
}

/** un texte de plusieurs lignes, borné */
function rgd_long(mixed $v, int $max): string
{
    $s = is_scalar($v) ? str_replace(["\r\n", "\r"], "\n", (string) $v) : '';
    $s = mb_check_encoding($s, 'UTF-8') ? $s : (string) mb_convert_encoding($s, 'UTF-8', 'UTF-8');
    return mb_substr(trim((string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s)), 0, $max);
}

function rgd_fold(string $s): string
{
    if (function_exists('ip_fold')) { return ip_fold($s); }
    $s = mb_strtolower($s);
    if (class_exists('Normalizer')) { $s = (string) preg_replace('/\p{Mn}+/u', '', (string) Normalizer::normalize($s, Normalizer::FORM_D)); }
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', strtr($s, ['œ' => 'oe', 'æ' => 'ae', '’' => ' '])));
}

/** « 7 » → « p. 7 » ; « p. 7 » et « f° 12 » restent tels quels */
function rgd_page(mixed $v): string
{
    $p = rgd_str($v, 60);
    return $p !== '' && preg_match('/^\d+(\s*[-–]\s*\d+)?$/u', $p) ? 'p. ' . $p : $p;
}

function rgd_quote(string $q): string { return $q === '' ? '' : '« ' . trim($q, " \t\n«»") . ' »'; }

function rgd_short(string $s, int $n = 110): string
{
    $s = rgd_str($s, 4000);
    return mb_strlen($s) <= $n ? $s : ((string) preg_replace('/\s\S*$/u', '', mb_substr($s, 0, $n - 1))) . '…';
}

/** la transaction : ouverte ici si l’appelant n’en a pas (true : c’est donc ici qu’on valide) */
function rgd_begin(PDO $pdo): bool
{
    if ($pdo->inTransaction()) { return false; }
    if (function_exists('begin_write_transaction')) { begin_write_transaction($pdo); } else { $pdo->beginTransaction(); }
    return true;
}

/** ce que le rangement a créé lui-même (une source, une fiche, un lieu…) : le dernier reçu repris l’enlève s’il ne sert plus à rien */
function rgd_made_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS rgd_made (kind TEXT NOT NULL, id INTEGER NOT NULL, source INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, print TEXT NOT NULL DEFAULT '', PRIMARY KEY(kind, id))");
    if (!$pdo->query("SELECT 1 FROM pragma_table_info('rgd_made') WHERE name='print'")->fetchColumn()) { $pdo->exec("ALTER TABLE rgd_made ADD COLUMN print TEXT NOT NULL DEFAULT ''"); }
}
function rgd_made(PDO $pdo, string $kind, int $id, int $source = 0): void
{
    rgd_made_ensure($pdo);
    $pdo->prepare('INSERT OR IGNORE INTO rgd_made(kind, id, source) VALUES(?,?,?)')->execute([$kind, $id, $source]);
}
function rgd_is_made(PDO $pdo, string $kind, int $id): bool
{
    if (!$id || !db_table_exists($pdo, 'rgd_made')) { return false; }
    $s = $pdo->prepare('SELECT 1 FROM rgd_made WHERE kind=? AND id=?'); $s->execute([$kind, $id]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    return $ok;
}

/** cette info se sert d’une chose créée par le rangement : c’est noté dans son reçu (le dernier reçu repris l’enlève) */
function rgd_uses(PDO $pdo, string $kind, string $table, int $id, array &$R): void
{
    if (!rgd_is_made($pdo, $kind, $id)) { return; }
    foreach ($R['done'] as $d) { if ($d['table'] === $table && $d['id'] === $id && !isset($d['was'])) { return; } }
    $R['done'][] = ['table' => $table, 'id' => $id];
}

/* ─────────── « Ce que tu as changé toi-même depuis reste » ─────────── */

/** les cases que l’app remplit ou recalcule seule, à qui la ligne appartient (une fusion la déplace), et les marques qu’un bouton pose (« Je l’ai vu sur l’acte », la fiabilité) : pas une correction à toi */
const RGD_AUTO = ['id', 'uid', 'unique_id', 'source_id', 'created_at', 'updated_at', 'added_at', 'position', 'sort_date', 'date_converted', 'name_key', 'surname_group_id', 'verify_status', 'quality', 'fact_confidence', 'confidence_origin', 'confidence_media_id',
    'scope', 'person_id', 'family_id', 'partner1_id', 'partner2_id', 'child_id', 'entity_type', 'entity_id', 'investigation_id', 'investigation_item_id', 'media_id'];

/** une table qui ne dit rien de ce que tu as fait : la recherche, les fiches ouvertes, les journaux, nos propres listes */
function rgd_technical(string $t): bool
{
    require_once __DIR__ . '/media_sert_ailleurs.php';
    return preg_match(MSA_TECHNIQUE, $t) === 1 || preg_match('/^(sqlite_|person_search|document_lu|trouvailles|rgd_|colis_|calc_|data_gen$|items$|adn_livres_seen$)/', $t) === 1;
}

/** ce qui est écrit dans une ligne, en court : les mêmes mots donnent la même empreinte (une case vide, un espace de plus ne comptent pas) ; '' = la ligne n’est plus là */
function rgd_print(PDO $pdo, string $t, int $id): string
{
    $q = $pdo->prepare('SELECT * FROM "' . str_replace('"', '', $t) . '" WHERE rowid=?'); $q->execute([$id]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); if (!$r) { return ''; }
    $clean = static function (mixed $v) use (&$clean): mixed {
        if (is_string($v) && preg_match('/^\s*[\[{]/', $v)) { $j = json_decode($v, true); if (is_array($j)) { $v = $j; } }
        if (is_array($v)) { $o = []; foreach ($v as $k => $x) { $x = $clean($x); if ($x !== null) { $o[$k] = $x; } } if (!array_is_list($v)) { ksort($o); } return $o ?: null; }
        $s = trim((string) preg_replace('/\s+/u', ' ', is_scalar($v) ? (string) $v : '')); return $s === '' || $s === '0' ? null : $s;
    };
    $skip = $t === 'cited_names' || $t === 'census_members' ? array_diff(RGD_AUTO, ['person_id']) : ($t === 'events' ? [...RGD_AUTO, 'year'] : RGD_AUTO); // (un nom cité que tu relies à une fiche ; l’année d’un événement se calcule)
    return substr(sha1((string) json_encode($clean(array_diff_key($r, array_flip($skip))) ?? [], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE)), 0, 16);
}

/** le rangement note ce qu’il laisse */
function rgd_sign(PDO $pdo, string $t, int $id): void
{
    $p = rgd_print($pdo, $t, $id); if ($p === '') { return; } rgd_made_ensure($pdo);
    if ($t === 'persons') { $pdo->prepare("UPDATE rgd_made SET print=? WHERE kind='person' AND id=?")->execute([$p, $id]); return; } // (seulement une fiche qu’il a créée)
    $pdo->prepare('INSERT INTO rgd_made(kind, id, print) VALUES(?,?,?) ON CONFLICT(kind, id) DO UPDATE SET print=excluded.print')->execute([$t, $id, $p]);
}

/** true : telle que le rangement l’a laissée · false : changée depuis · null : elle n’est plus là, ou il ne l’a jamais notée */
function rgd_mine(PDO $pdo, string $t, int $id): ?bool
{
    if (!$id || !db_table_exists($pdo, 'rgd_made')) { return null; } rgd_made_ensure($pdo);
    $q = $pdo->prepare('SELECT print FROM rgd_made WHERE kind=? AND id=?'); $q->execute([$t === 'persons' ? 'person' : $t, $id]); $p = (string) $q->fetchColumn(); $q->closeCursor(); if ($p === '') { return null; }
    if ($t === 'atelier_items') { $q = $pdo->prepare('SELECT trashed FROM atelier_items WHERE id=?'); $q->execute([$id]); $bin = (bool) $q->fetchColumn(); $q->closeCursor(); if ($bin) { return null; } } // déjà jetée par toi : elle peut partir
    $now = rgd_print($pdo, $t, $id); return $now === '' ? null : $now === $p;
}

/** ce qui est accroché à une chose (une photo, une source, une note, un témoin, une preuve, un dossier, une famille…) : [[table, n° de ligne]] */
function rgd_held(PDO $pdo, string $t, int $id): array
{
    $one = ['events' => 'event', 'notes' => 'note', 'persons' => 'person', 'families' => 'family', 'hypotheses' => 'hypothesis', 'atelier_items' => 'atelier_item', 'courriers' => 'courrier', 'census_records' => 'census'][$t] ?? '';
    $col = ['events' => 'event_id', 'persons' => 'person_id', 'families' => 'family_id', 'hypotheses' => 'hypothesis_id', 'investigation_items' => 'investigation_item_id', 'investigation_negatives' => 'negative_id', 'courriers' => 'courrier_id', 'census_records' => 'census_id'][$t] ?? ''; $W = [];
    if ($col !== '') { foreach (rgd_tables_with($pdo, $col) as $x) { $W[] = [$x, '"' . $col . '"=?']; } }
    if ($one !== '') { foreach (array_intersect(rgd_tables_with($pdo, 'entity_type'), rgd_tables_with($pdo, 'entity_id')) as $x) { $W[] = [$x, "entity_type='" . $one . "' AND entity_id=?"]; } }
    if ($t === 'persons') { array_push($W, ['families', 'partner1_id=?'], ['families', 'partner2_id=?'], ['family_children', 'child_id=?']); if (db_table_exists($pdo, 'person_relations')) { $W[] = ['person_relations', 'other_id=?']; } }
    $o = []; foreach ($W as [$x, $where]) { if (rgd_technical($x)) { continue; } $q = $pdo->prepare('SELECT rowid FROM "' . str_replace('"', '', $x) . '" WHERE ' . $where . ' LIMIT 500'); $q->execute([$id]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $i) { $o[$x . ':' . $i] = [$x, (int) $i]; } }
    return array_values($o);
}

/** la ligne d’une personne dans un dossier (0 : elle n’y est pas) */
function rgd_folder_row(PDO $pdo, int $folder, int $person): int
{
    if (!db_table_exists($pdo, 'person_folder_items')) { return 0; }
    $q = $pdo->prepare('SELECT rowid FROM person_folder_items WHERE folder_id=? AND person_id=?'); $q->execute([$folder, $person]); $i = (int) $q->fetchColumn(); $q->closeCursor();
    return $i;
}

/** une autre info rangée se sert encore de cet événement (sa source, sa photo) : il ne part pas avec celle-ci */
function rgd_shared(PDO $pdo, int $event, array $done): bool
{
    foreach (['source_links', 'media_links'] as $t) {
        $own = []; foreach ($done as $d) { if (($d['table'] ?? '') === $t) { $own[safe_int($d['id'] ?? 0)] = 1; } }
        $q = $pdo->prepare("SELECT id FROM {$t} WHERE entity_type='event' AND entity_id=?"); $q->execute([$event]);
        foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $i) { if (!isset($own[(int) $i])) { return true; } }
    }
    return false;
}

/** l’info vient d’être rangée : noter la chose, et ce que l’app y a accroché en la créant */
function rgd_sign_all(PDO $pdo, array $R): void
{
    foreach ($R['done'] as $d) {
        $t = (string) $d['table']; $id = (int) $d['id']; if (isset($d['was']) || !empty($d['use'])) { continue; }
        if ($t === 'person_folder_items') { rgd_sign($pdo, $t, rgd_folder_row($pdo, $id, (int) $d['person'])); continue; }
        if ($t === 'relation') { foreach (['families', 'family_children'] as $x) { foreach ($d['links']['after'][$x] ?? [] as $i => $row) { if (($d['links']['before'][$x][$i] ?? null) != $row) { rgd_sign($pdo, $x, (int) $i); } } } continue; }
        if ($t === 'persons' ? empty($d['new']) : (!in_array($t, RGD_TABLES, true) || in_array($t, RGD_LINKS, true))) { continue; }
        rgd_sign($pdo, $t, $id); foreach (rgd_held($pdo, $t, $id) as [$x, $i]) { if (rgd_mine($pdo, $x, $i) === null) { rgd_sign($pdo, $x, $i); } }
    }
    foreach ($R['mine'] ?? [] as $pid => $m) { if ($m) { rgd_sign($pdo, 'persons', (int) $pid); } } // une fiche créée plus tôt, que tu n’avais pas changée : ce qu’il vient d’y mettre est à lui
}

/** ce que ce reçu avait créé et que tu as changé toi-même depuis (corrigé, complété, ou avec quelque chose d’accroché à la main) ; [] = rien.
 *  Une fiche créée au passage (pour une date, un métier, un lien) ne retient pas l’info : l’info part, la fiche que tu as remplie reste (rgd_free_made). */
function rgd_touched(PDO $pdo, array $receipt): array
{
    $done = rgd_done($receipt); $page = ($receipt['dest'] ?? '') === 'personne'; $by = static function (string $t, int $id) use ($pdo): bool { foreach (rgd_held($pdo, $t, $id) as [$x, $i]) { if (rgd_mine($pdo, $x, $i) !== true) { return true; } } return false; };
    foreach ($done as $d) {
        $t = (string) ($d['table'] ?? ''); $id = safe_int($d['id'] ?? 0); if (isset($d['was'])) { continue; } $hit = false;
        if ($t === 'village_memo') { // le bloc-notes d’une commune : le début du texte y est encore, mais plus tout
            $q = $pdo->prepare('SELECT memo FROM village_profiles WHERE place_key=?'); $q->execute([(string) ($d['key'] ?? '')]); $memo = (string) $q->fetchColumn(); $q->closeCursor(); $add = (string) ($d['add'] ?? '');
            $hit = $add !== '' && !str_contains($memo, $add) && str_contains($memo, mb_substr($add, 0, 60));
        } elseif ($t === 'inv_repere') { // un repère d'histoire : encore dans la frise, mais écrit autrement
            $e = rgd_landmark_of($pdo, $id, (string) ($d['ev'] ?? '')); $hit = $e !== null && rgd_landmark_sig($e) !== (string) ($d['sig'] ?? '');
        } elseif ($t === 'inv_ligne' || $t === 'inv_bloc') { // un tableau de l'enquête : une ligne que tu as remplie, cochée
            $hit = rgd_board_mine($pdo, $d) === false;
        } elseif ($t === 'relation') { // le lien, ou le couple (sa date de mariage, une note, un enfant mis à la main)
            foreach (['families', 'family_children'] as $x) {
                foreach ($d['links']['after'][$x] ?? [] as $i => $row) {
                    if (($d['links']['before'][$x][$i] ?? null) == $row) { continue; } $m = rgd_mine($pdo, $x, (int) $i);
                    if ($m === false || ($m && $x === 'families' && ($d['type'] ?? '') === 'spouse' && !isset($d['links']['before'][$x][$i]) && $by($x, (int) $i))) { $hit = true; }
                }
            }
        } else {
            if ($t === 'person_folder_items') { $id = rgd_folder_row($pdo, $id, safe_int($d['person'] ?? 0)); }
            elseif ($t === 'persons' ? !$page || empty($d['new']) : !in_array($t, RGD_TABLES, true)) { continue; }
            if (!$id || !empty($d['use']) && rgd_shared($pdo, $id, $done)) { continue; }
            $m = rgd_mine($pdo, $t, $id); if ($m === null) { continue; } $hit = !$m;
            $hit = $hit || ($t !== 'person_folder_items' && !in_array($t, RGD_LINKS, true) && $by($t, $id));
        }
        if ($hit) { return [['label' => rgd_str($receipt['label'] ?? '', 300), 'person_id' => safe_int($receipt['person_id'] ?? 0), 'table' => $t, 'id' => $id]]; }
    }
    return [];
}

/** le registre oublie ce qui n’est plus là */
function rgd_forget(PDO $pdo, array $list): void
{
    if (!$list || !db_table_exists($pdo, 'rgd_made')) { return; } $del = $pdo->prepare('DELETE FROM rgd_made WHERE kind=? AND id=?');
    foreach ($list as [$t, $i]) { if (!db_table_exists($pdo, $t) || rgd_print($pdo, $t, $i) === '') { $del->execute([$t, $i]); } }
}

function rgd_done(array $receipt): array { return array_values(array_filter(array_slice(is_array($receipt['done'] ?? null) ? $receipt['done'] : [], 0, 500), 'is_array')); }

/* ─────────── la source ─────────── */

function rgd_src(array $src): array
{
    $url = rgd_str($src['url'] ?? '', 2000);
    return ['source_id' => max(0, safe_int($src['source_id'] ?? 0)), 'title' => rgd_str($src['title'] ?? '', 500), 'version' => rgd_str($src['version'] ?? '', 40), 'author' => rgd_str($src['author'] ?? '', 300), 'year' => rgd_str($src['year'] ?? '', 40),
        'kind' => in_array($src['kind'] ?? '', RGD_KINDS, true) ? (string) $src['kind'] : '', 'agency' => rgd_str($src['agency'] ?? '', 300), 'media_id' => max(0, safe_int($src['media_id'] ?? 0)),
        'url' => preg_match('#^https?://#i', $url) ? $url : ''];
}

/** « Histoire de Montval, Antoine Rochebrune, 1912, p. 7 » ; un document qui a plusieurs versions dit laquelle : ses pages changent de l'une à l'autre */
function rgd_ref(array $s, string $page = ''): string
{
    return implode(', ', array_filter([$s['title'], ($s['version'] ?? '') !== '' ? rgd_t('version {v}', ['v' => $s['version']]) : '', $s['author'], $s['year'], $page], static fn($x) => $x !== ''));
}

/** la source de l’info : celle qu’on donne, la même déjà dans l’app (même titre, même auteur), ou une nouvelle ; 0 = pas de source donnée */
function rgd_source(PDO $pdo, array &$s, array &$R): int
{
    $id = 0;
    if ($s['source_id'] && record_exists($pdo, 'sources', $s['source_id'])) { $id = $s['source_id']; }
    if (!$id && $s['title'] !== '') {
        $q = $pdo->prepare("SELECT id FROM sources WHERE title=? COLLATE NOCASE AND COALESCE(author,'')=? COLLATE NOCASE ORDER BY id LIMIT 1"); $q->execute([$s['title'], $s['author']]); $id = (int) $q->fetchColumn(); $q->closeCursor();
        if (!$id) {
            $type = ['livre' => 'book', 'gens' => 'testimony'][$s['kind']] ?? ($s['kind'] === '' && $s['url'] !== '' ? 'internet' : 'other');
            $who = ['gens' => 'Fait par une personne.', 'asso' => 'Fait par une association.', 'ia' => 'Fait par une IA : à vérifier dans les documents.', 'moi' => 'Fait par moi.'][$s['kind']] ?? '';
            $pdo->prepare('INSERT INTO sources(source_type,title,author,agency,publication,url,text) VALUES(?,?,?,?,?,?,?)')->execute([$type, $s['title'], $s['author'], $s['agency'], $s['year'], $s['url'], $who === '' ? '' : rgd_t($who)]);
            $id = (int) $pdo->lastInsertId(); rgd_made($pdo, 'source', $id);
            if (function_exists('log_change')) { log_change($pdo, 'source', $id, 'create', 'Source ajoutée : ' . $s['title']); }
        }
    }
    if (!$id) { return 0; }
    if ($s['title'] === '') { $q = $pdo->prepare('SELECT title, author, publication FROM sources WHERE id=?'); $q->execute([$id]); $r = $q->fetch(PDO::FETCH_ASSOC) ?: []; $q->closeCursor(); $s['title'] = rgd_str($r['title'] ?? '', 500); $s['author'] = $s['author'] ?: rgd_str($r['author'] ?? '', 300); $s['year'] = $s['year'] ?: rgd_str($r['publication'] ?? '', 40); }
    $R['done'][] = ['table' => 'sources', 'id' => $id];
    if ($s['media_id'] && record_exists($pdo, 'media', $s['media_id'])) { rgd_media_link($pdo, $s['media_id'], 'source', $id, $R); } else { $s['media_id'] = 0; }
    $s['source_id'] = $id;
    return $id;
}

/** relier un document ou une image à une fiche, un événement, une source ; déjà relié : rien */
function rgd_media_link(PDO $pdo, int $media, string $type, int $id, array &$R): bool
{
    $q = $pdo->prepare('SELECT 1 FROM media_links WHERE media_id=? AND entity_type=? AND entity_id=?'); $q->execute([$media, $type, $id]); $has = (bool) $q->fetchColumn(); $q->closeCursor();
    if ($has) { return false; }
    $pdo->prepare('INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?,?,?,(SELECT COALESCE(MAX(position),0)+1 FROM media_links WHERE entity_type=? AND entity_id=?))')->execute([$media, $type, $id, $type, $id]);
    $lid = (int) $pdo->lastInsertId(); $R['done'][] = ['table' => 'media_links', 'id' => $lid]; if ($type !== 'source') { rgd_sign($pdo, 'media_links', $lid); }
    return true;
}

/** la citation : la page, la phrase exacte, l’acte cité (cote, vue…) et le document ; déjà citée au même endroit : rien */
function rgd_cite(PDO $pdo, string $type, int $id, int $sid, array $s, array $it, array &$R, string $before = ''): bool
{
    if (!$sid || !$id) { return false; }
    $page = rgd_page($it['page'] ?? ''); $seen = !empty($it['seen']); $note = trim(rgd_str($before, 600) . ' ' . ($seen ? rgd_t('J’ai vu l’acte moi-même.') . ' ' : '') . rgd_quote(rgd_long($it['quote'] ?? '', 2000)));
    $say = rgd_str($it['comment'] ?? '', 600); if ($say !== '' && !str_contains(rgd_fold($note), rgd_fold($say))) { $note = trim($note . ' ' . $say); } // ce que tu as écrit à côté de la valeur
    $c = []; $ref = is_array($it['ref'] ?? null) ? $it['ref'] : []; foreach (RGD_REF as $f) { $c['citation_' . $f] = rgd_str($ref[$f] ?? '', 300); }
    $act = function_exists('citation_from') ? citation_reference(citation_from($c)) : '';
    if ($act !== '') { $page = trim($page . ' (' . rgd_t('acte cité : {ref}', ['ref' => $act]) . ')'); }
    $q = $pdo->prepare("SELECT 1 FROM source_links WHERE entity_type=? AND entity_id=? AND source_record_id=? AND COALESCE(page,'')=? AND (COALESCE(note,'')=? OR (?<>'' AND substr(note, -length(?))=?))"); $q->execute([$type, $id, $sid, $page, $note, $note, $note, $note]); // (« Sa fiche disait : … » peut être écrit devant)
    $has = (bool) $q->fetchColumn(); $q->closeCursor();
    if ($has) { return false; }
    $pdo->prepare('INSERT INTO source_links(entity_type,entity_id,source_record_id,page,quality,note) VALUES(?,?,?,?,?,?)')->execute([$type, $id, $sid, $page, $seen ? '3' : '', $note]);
    $lid = (int) $pdo->lastInsertId();
    if ($s['media_id']) { $c['citation_media_id'] = $s['media_id']; }
    store_citation($pdo, $lid, $c + ['page' => $page]);
    $fp = min(100000, max(0, safe_int($it['file_page'] ?? 0)));
    if ($fp) { // la page dans le fichier (pas toujours celle qui est imprimée) : pour « voir la page »
        $q = $pdo->prepare('SELECT citation_json FROM source_links WHERE id=?'); $q->execute([$lid]); $j = json_decode((string) $q->fetchColumn(), true); $q->closeCursor();
        $pdo->prepare('UPDATE source_links SET citation_json=? WHERE id=?')->execute([json_encode((is_array($j) ? $j : []) + ['doc_page' => $fp], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $lid]);
    }
    $R['done'][] = ['table' => 'source_links', 'id' => $lid]; rgd_sign($pdo, 'source_links', $lid);
    return true;
}

/* ─────────── la personne, le lieu, la sorte d’événement ─────────── */

/** la fiche choisie, ou une nouvelle (avec sa naissance et son décès, chacun avec sa source) ; 0 = personne n’est donnée */
function rgd_person(PDO $pdo, mixed $id, mixed $p, array $s, int $sid, array $it, array &$R): int
{
    $pid = safe_int(is_scalar($id) ? $id : 0);
    if ($pid) {
        if (!person_exists($pdo, $pid)) { throw new LcndaBadInput(rgd_t('Cette fiche n’existe plus : choisis-en une autre.')); }
        assert_person_unlocked($pdo, $pid);
        if (rgd_is_made($pdo, 'person', $pid)) { $R['mine'][$pid] ??= (bool) rgd_mine($pdo, 'persons', $pid); $R['done'][] = ['table' => 'persons', 'id' => $pid] + (empty($it['again']) ? [] : ['new' => 1]); if (is_array($p) && !empty($it['again'])) { rgd_person_dates($pdo, $pid, $p, $s, $sid, $it, $R); } }
        return $pid;
    }
    if (!is_array($p)) { return 0; }
    $first = rgd_str($p['first'] ?? '', 120); $last = rgd_str($p['last'] ?? '', 120);
    if ($first === '' && $last === '') { return 0; }
    if ($sid && db_table_exists($pdo, 'rgd_made')) { // déjà créée depuis ce document : la même fiche, jamais deux
        $q = $pdo->prepare("SELECT p.id, p.first_name, p.last_name FROM persons p JOIN rgd_made m ON m.kind='person' AND m.id=p.id AND m.source=? ORDER BY p.id"); $q->execute([$sid]);
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { if (rgd_fold((string) $r['first_name']) === rgd_fold($first) && rgd_fold((string) $r['last_name']) === rgd_fold($last)) { $R['mine'][(int) $r['id']] ??= (bool) rgd_mine($pdo, 'persons', (int) $r['id']); $R['done'][] = ['table' => 'persons', 'id' => (int) $r['id']]; rgd_person_dates($pdo, (int) $r['id'], $p, $s, $sid, $it, $R); return (int) $r['id']; } }
    }
    $row = save_person($pdo, rgd_person_fields($p));
    $pid = (int) $row['id']; rgd_made($pdo, 'person', $pid, $sid); $R['done'][] = ['table' => 'persons', 'id' => $pid, 'new' => 1]; $R['created'] = true;
    rgd_person_dates($pdo, $pid, $p, $s, $sid, $it, $R);
    return $pid;
}

/** {first, last, gender, living, occupation, outside} → les cases de la fiche */
function rgd_person_fields(array $p): array
{
    $g = mb_strtolower(rgd_str($p['gender'] ?? '', 20));
    return ['first_name' => rgd_str($p['first'] ?? '', 120), 'last_name' => rgd_str($p['last'] ?? '', 120), 'gender' => ['m' => 'male', 'h' => 'male', 'male' => 'male', 'f' => 'female', 'female' => 'female'][$g] ?? 'unknown',
        'living_status' => !empty($p['living']) ? 'living' : 'unknown', 'occupation' => rgd_str($p['occupation'] ?? '', 200), 'outside_genealogy' => !empty($p['outside']) ? 1 : 0];
}

/** « ? », « — », « Inconnu », « non trouvé » : ce n’est pas une date ni un lieu, rien à écrire */
function rgd_nothing(string $t): bool
{
    return (bool) preg_match('/^(?:[\s?—–\-.…*]*|(?:date\s+|lieu\s+)?inconnue?s?|(?:non|pas)\s+(?:trouvé|retrouvé|connu|renseigné|su|dit)e?s?|néant)[\s.?!]*$/iu', $t);
}

/** ce que le document dit d’une fiche qu’il a fait créer : sa naissance et son décès (seulement ce qu’elle n’a pas encore), et d’où elle vient */
function rgd_person_dates(PDO $pdo, int $pid, array $p, array $s, int $sid, array $it, array &$R): void
{
    foreach ([['BIRT', 'birth'], ['DEAT', 'death']] as [$tag, $k]) {
        $d = rgd_str($p[$k] ?? '', 120); $l = rgd_str($p[$k . '_place'] ?? '', 200); $x = rgd_long($p[$k . '_text'] ?? '', 2000);
        [$d, $l, $x] = array_map(static fn(string $z): string => rgd_nothing($z) ? '' : $z, [$d, $l, $x]); if ($d === '' && $l === '' && $x === '') { continue; }
        [$type] = rgd_type($pdo, ['tag' => $tag], $tag, $R); $q = $pdo->prepare('SELECT 1 FROM events WHERE person_id=? AND event_type_id=? LIMIT 1'); $q->execute([$pid, $type]); $has = (bool) $q->fetchColumn(); $q->closeCursor();
        if (!$has) { rgd_event_new($pdo, ['event_scope' => 'person', 'person_id' => $pid, 'event_type_id' => $type], $d, ['place' => $l], '', $x, $s, $sid, $it, $R); }
    }
    $q = $pdo->prepare("SELECT 1 FROM source_links WHERE entity_type='person' AND entity_id=? AND source_record_id=? LIMIT 1"); $q->execute([$pid, $sid]); $has = (bool) $q->fetchColumn(); $q->closeCursor();
    if (!$has) { rgd_cite($pdo, 'person', $pid, $sid, $s, $it, $R); }
}

/** 💾 une fiche créée depuis un document, rangée de nouveau après une correction : c’est la même fiche qu’on corrige, jamais une deuxième.
 *  À appeler entre rgd_undo($pdo, $receipt, false) et rgd_apply ; ce que tu as changé toi-même sur la fiche n’est pas touché. */
function rgd_again(PDO $pdo, array $receipt, array $was, array $it): array
{
    $pid = safe_int($receipt['person_id'] ?? 0); $a = $was['person'] ?? null; $b = $it['person'] ?? null;
    if (!$pid || !is_array($a) || !is_array($b) || ($was['dest'] ?? '') !== 'personne' || ($it['dest'] ?? '') !== 'personne' || !rgd_is_made($pdo, 'person', $pid) || !person_exists($pdo, $pid)) { return $it; }
    $q = $pdo->prepare('SELECT * FROM persons WHERE id=?'); $q->execute([$pid]); $cur = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); $new = rgd_person_fields($b); $set = [];
    if ($new['first_name'] === '' && $new['last_name'] === '') { return $it; }
    foreach (rgd_person_fields($a) as $k => $v) { if ((string) $v !== (string) $new[$k] && (string) $cur[$k] === (string) $v) { $set[$k] = $new[$k]; } }
    if ($set) { $mine = rgd_mine($pdo, 'persons', $pid); save_person($pdo, ['id' => $pid] + $set); if ($mine) { rgd_sign($pdo, 'persons', $pid); } }
    return ['person_id' => $pid, 'again' => 1] + $it;
}

/** « Montval (Jura) », « Montval, Jura » : le lieu déjà dans l’app s’il y est (même nom, même département), sinon un nouveau */
function rgd_place(PDO $pdo, array $ev, array &$R): ?int
{
    $id = rgd_place_id($pdo, $ev); if ($id) { rgd_uses($pdo, 'place', 'places', $id, $R); }
    return $id;
}

function rgd_place_id(PDO $pdo, array $ev): ?int
{
    $id = safe_int($ev['place_id'] ?? 0);
    if ($id && record_exists($pdo, 'places', $id)) { return $id; }
    $txt = trim(rgd_str($ev['place'] ?? '', 200), " ,;.");
    if ($txt === '') { return null; }
    $name = $txt; $dep = ''; $land = 'France';
    if (preg_match('/^(.+?)\s*\(([^()]{2,60})\)$/u', $txt, $m) || preg_match('/^([^,]+?)\s*,\s*([^,]{2,60})$/u', $txt, $m)) { $name = trim($m[1]); $dep = trim($m[2]); }
    $abroad = static fn(string $x): bool => $x !== '' && (preg_match(AD_FOREIGN, $x) === 1 || preg_match(AD_COLONIES, $x) === 1);
    if (preg_match('/^(\d{2,3}|2[AB])$/i', $dep)) { $dep = (string) (gaps_departments()[strtoupper($dep)]['name'] ?? $dep); } // « Montval (39) »
    elseif ($abroad($dep)) { $land = $dep; $dep = ''; } // « Liège (Belgique) » : un pays, pas un département
    elseif ($dep === '' && $abroad($name)) { $land = $name; }
    $q = $pdo->prepare('SELECT id, name, subdivision, county, state, country FROM places WHERE name=? COLLATE NOCASE OR subdivision=? COLLATE NOCASE ORDER BY (latitude IS NOT NULL) DESC, population DESC, id LIMIT 200');
    foreach (array_unique([$txt, $name]) as $n) {
        $q->execute([$n, $n]); $rows = $q->fetchAll(PDO::FETCH_ASSOC); if (!$rows) { continue; }
        if ($n === $txt && $dep === '') { return (int) $rows[0]['id']; }
        if ($n === $txt) { return (int) $rows[0]['id']; } // écrit tout pareil dans l’app
        if ($land !== 'France') { foreach ($rows as $r) { if (rgd_fold((string) $r['country']) === rgd_fold($land)) { return (int) $r['id']; } } continue; }
        foreach ($rows as $r) { foreach (['county', 'state', 'subdivision'] as $k) { if ($dep !== '' && rgd_fold((string) $r[$k]) === rgd_fold($dep)) { return (int) $r['id']; } } }
        $bare = array_values(array_filter($rows, static fn($r) => trim($r['county'] . $r['state']) === '')); if (count($rows) === 1 && $bare) { return (int) $bare[0]['id']; }
    }
    $before = (int) $pdo->query('SELECT COALESCE(MAX(id),0) FROM places')->fetchColumn();
    $pdo->prepare('INSERT INTO places(name, county, country) VALUES(?,?,?)')->execute([$name, $dep, $land]);
    $id = (int) $pdo->lastInsertId();
    if ($id > $before) { rgd_made($pdo, 'place', $id); }
    return $id;
}

/** la sorte d’événement : [n°, portée, étiquette GEDCOM, nom] */
function rgd_type(PDO $pdo, array $ev, string $fallback, array &$R): array
{
    $t = rgd_type_of($pdo, $ev, $fallback); rgd_uses($pdo, 'type', 'event_types', $t[0], $R);
    return $t;
}

function rgd_type_of(PDO $pdo, array $ev, string $fallback): array
{
    $out = static fn(array $r): array => [(int) $r['id'], (string) $r['scope'], strtoupper((string) $r['gedcom_tag']), (string) $r['label']];
    $id = safe_int($ev['type_id'] ?? 0);
    if ($id) { $q = $pdo->prepare('SELECT id, scope, gedcom_tag, label FROM event_types WHERE id=?'); $q->execute([$id]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); if ($r) { return $out($r); } }
    $slug = preg_replace('/[^a-z0-9-]/', '', mb_strtolower(rgd_str($ev['slug'] ?? '', 60)));
    if ($slug !== '') { $q = $pdo->prepare("SELECT id, scope, gedcom_tag, label FROM event_types WHERE slug=? ORDER BY scope DESC, id LIMIT 1"); $q->execute([$slug]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); if ($r) { return $out($r); } }
    $tag = strtoupper((string) preg_replace('/[^A-Za-z0-9_]/', '', rgd_str($ev['tag'] ?? '', 20))) ?: $fallback;
    if (!in_array($tag, ['EVEN', 'FACT'], true)) {
        foreach ($tag === 'BAPM' ? ['CHR', 'BAPM'] : [$tag] as $t) { $q = $pdo->prepare("SELECT id, scope, gedcom_tag, label FROM event_types WHERE gedcom_tag=? ORDER BY is_active DESC, is_custom, scope DESC, id LIMIT 1"); $q->execute([$t]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); if ($r) { return $out($r); } }
        $tag = 'EVEN';
    }
    $label = $tag === 'FACT' ? 'Info' : 'Autre événement'; // « Autre événement » et « Info » d’une personne : ceux de « ＋ Ajouter à une fiche » (lib/transcription_actes.php)
    $q = $pdo->prepare("SELECT id, scope, gedcom_tag, label FROM event_types WHERE scope='person' AND gedcom_tag=? AND (label=? OR slug=?) ORDER BY is_custom, id LIMIT 1"); $q->execute([$tag, $label, strtolower($tag) . '-acte']); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor();
    if ($r) { return $out($r); }
    $pdo->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag,icon,color,is_custom,is_active) VALUES('person',?,?,?,'diamond','#0066cc',1,1)")->execute([strtolower($tag) . '-acte', $label, $tag]);
    $id = (int) $pdo->lastInsertId(); rgd_made($pdo, 'type', $id);
    return [$id, 'person', $tag, $label];
}

/** le couple d’un mariage : l’autre personne donnée (ou créée), sinon le seul couple de la fiche ; 0 = on ne sait pas avec qui */
function rgd_family(PDO $pdo, int $pid, array $it, array $s, int $sid, array &$R): int
{
    $rel = rgd_person($pdo, $it['related_id'] ?? 0, $it['related'] ?? null, $s, $sid, $it, $R);
    if ($rel && $rel !== $pid) { $R['related_id'] = $rel; rgd_relation($pdo, $pid, $rel, 'spouse', $R); return (int) couple_family_id($pdo, $pid, $rel); }
    $q = $pdo->prepare('SELECT id FROM families WHERE (partner1_id=? OR partner2_id=?) AND partner1_id IS NOT NULL AND partner2_id IS NOT NULL LIMIT 2'); $q->execute([$pid, $pid]); $f = $q->fetchAll(PDO::FETCH_COLUMN);
    return count($f) === 1 ? (int) $f[0] : 0;
}

/** $rel est-il déjà le conjoint, le parent ou l’enfant de $pid ? */
function rgd_linked(PDO $pdo, int $pid, int $rel, string $type): bool
{
    return $type === 'spouse' ? (bool) couple_family_id($pdo, $pid, $rel) : in_array($type === 'parent' ? $rel : $pid, array_map('intval', child_parent_ids($pdo, $type === 'parent' ? $pid : $rel)), true);
}

/** d’un lien rangé, seulement les lignes qu’il a changées, et les familles qu’elles nomment : la même personne a pu entrer depuis dans une autre famille */
function rgd_own_links(array $l): array
{
    $keep = ['families' => [], 'family_children' => []];
    foreach (['families', 'family_children'] as $t) {
        foreach (($l['before'][$t] ?? []) + ($l['after'][$t] ?? []) as $i => $_) {
            $a = $l['before'][$t][$i] ?? null; $b = $l['after'][$t][$i] ?? null; if ($a == $b) { continue; } $keep[$t][$i] = 1;
            if ($t === 'family_children') { foreach ([$a, $b] as $r) { if (is_array($r) && !empty($r['family_id'])) { $keep['families'][(int) $r['family_id']] = 1; } } }
        }
    }
    $cut = static function (array $w) use ($keep): array { foreach ($keep as $t => $k) { $w[$t] = array_intersect_key(is_array($w[$t] ?? null) ? $w[$t] : [], $k); } return $w; };
    return [$cut($l['before']), $cut($l['after'])];
}

/** un lien de parenté (la fonction de la fiche : pas de boucle, pas de troisième parent) ; déjà là : rien */
function rgd_relation(PDO $pdo, int $pid, int $rel, string $type, array &$R): bool
{
    if (rgd_linked($pdo, $pid, $rel, $type)) { return false; }
    require_once __DIR__ . '/liens_avant.php'; $was = la_links($pdo, [$pid, $rel]);
    try { add_relation($pdo, ['person_id' => $pid, 'related_id' => $rel, 'relation_type' => $type]); }
    catch (LcndaBadInput $e) { throw $e; }
    catch (RuntimeException $e) { throw new LcndaBadInput($e->getMessage()); }
    // les familles telles qu’elles étaient : pour les remettre exactement (l’enfant d’un couple est aussi rangé avec l’autre parent)
    $R['done'][] = ['table' => 'relation', 'id' => $pid, 'related' => $rel, 'type' => $type, 'links' => ['before' => $was, 'after' => la_links($pdo, [$pid, $rel], array_keys($was['families']))]];
    return true;
}

/* ─────────── les événements ─────────── */

/** la fiabilité d’un fait, telle que le document la donne */
function rgd_confidence(mixed $degree): string { return ['etabli' => 'certain', 'probable' => 'deduced', 'hypothese' => 'doubt'][is_string($degree) ? $degree : ''] ?? 'unknown'; }

/** un repère de date comparable : [année, clé de tri, précision 0 rien · 1 année · 2 mois · 3 jour] */
function rgd_date(string $d): array
{
    if ($d === '') { return [0, '', 0]; }
    [$y, , $sort] = event_year_and_converted($d, '', 'gregorian');
    $f = (string) preg_replace('/\b1er\b/', '1', rgd_fold($d)); $p = 1;
    if (preg_match('#\b\d{1,2}[/.-]\d{1,2}[/.-]\d{4}\b|\b\d{4}-\d{2}-\d{2}\b#', $d)) { $p = 3; }
    elseif (preg_match('/\b(janv|fev|mars|avr|mai|juin|juil|aou|sept|octo|nove|dece|jan|feb|apr|may|jun|jul|aug|sep|oct|nov|dec|vend|brum|frim|nivo|pluv|vent|germ|flor|prai|mess|ther|fruc)/', $f)) { $p = preg_match('/(^|\s)\d{1,2}\s+[a-z]/', $f) ? 3 : 2; }
    elseif (preg_match('#\b\d{1,2}[/.-]\d{4}\b|\b\d{4}-\d{2}\b#', $d)) { $p = 2; }
    return [(int) $y, (string) $sort, $y ? $p : 0];
}

/** les deux dates disent la même chose (« 12 mars 1874 » et « 12/03/1874 »), ou le document est seulement moins précis (« 1874 ») */
function rgd_date_ok(string $fiche, string $doc): bool
{
    if ($doc === '' || rgd_fold($fiche) === rgd_fold($doc)) { return true; }
    if ($fiche === '') { return false; }
    [$ya, $sa, $pa] = rgd_date($fiche); [$yb, $sb, $pb] = rgd_date($doc);
    if (!$ya || !$yb || $ya !== $yb) { return false; }
    $vague = '/\b(vers|avant|apres|entre|environ|ou|circa)\b/'; if (preg_match($vague, rgd_fold($fiche)) !== preg_match($vague, rgd_fold($doc))) { return false; }
    return $pb < $pa ? ($pb === 1 || substr($sa, 0, 7) === substr($sb, 0, 7)) : ($pa === $pb && $sa === $sb);
}

function rgd_place_name(PDO $pdo, mixed $id): string
{
    if (!safe_int($id)) { return ''; }
    $q = $pdo->prepare('SELECT name FROM places WHERE id=?'); $q->execute([safe_int($id)]); $n = (string) $q->fetchColumn(); $q->closeCursor();
    return $n;
}

/** écrire un événement neuf (la fonction de la fiche), et sa citation */
function rgd_event_new(PDO $pdo, array $base, string $date, array $ev, string $title, string $text, array $s, int $sid, array $it, array &$R): int
{
    $place = rgd_place($pdo, $ev, $R);
    $deg = is_string($it['degree'] ?? null) ? (string) $it['degree'] : '';
    $row = add_event($pdo, $base + ['date_text' => $date, 'place_id' => $place ?: '', 'title' => $title, 'description' => $text, 'fact_confidence' => rgd_confidence($deg),
        'confidence_origin' => rgd_confidence($deg) === 'unknown' ? '' : rgd_t('D’après {source}', ['source' => rgd_ref($s, rgd_page($it['page'] ?? ''))])]);
    $id = (int) ($row['id'] ?? 0); if (!$id) { throw new LcndaBadInput(rgd_t('L’événement n’a pas pu être ajouté.')); }
    $R['done'][] = ['table' => 'events', 'id' => $id];
    if (!empty($row['status_auto']['person_id'])) { $R['done'][] = ['table' => 'living', 'id' => (int) $row['status_auto']['person_id']]; }
    rgd_cite($pdo, 'event', $id, $sid, $s, $it, $R);
    return $id;
}

/** corriger un événement déjà là (date, lieu, texte), en gardant ce qu’il disait pour le reçu */
function rgd_event_fix(PDO $pdo, array $cur, array $set, array &$R): void
{
    $was = []; $now = []; foreach ($set as $k => $v) { $old = $cur[$k] ?? null; if ((string) $old === (string) $v) { continue; } $was[$k] = $old; $now[$k] = $v; }
    if (!$now) { return; } $mine = rgd_mine($pdo, 'events', (int) $cur['id']);
    save_event($pdo, array_merge($cur, $now, ['id' => (int) $cur['id'], 'date_converted' => array_key_exists('date_text', $now) ? '' : (string) ($cur['date_converted'] ?? '')]));
    $was += ['date_converted' => $cur['date_converted'] ?? '', 'date_calendar' => $cur['date_calendar'] ?? 'gregorian', 'sort_date' => $cur['sort_date'] ?? null];
    $R['done'][] = ['table' => 'events', 'id' => (int) $cur['id'], 'was' => $was, 'now' => $now]; if ($mine) { rgd_sign($pdo, 'events', (int) $cur['id']); }
}

/** « Une info », « Un événement », « Un acte » : sur la fiche, ou sur le couple pour un mariage */
function rgd_event(PDO $pdo, string $dest, int $pid, array $it, array $s, int $sid, array &$R): string
{
    $ev = is_array($it['event'] ?? null) ? $it['event'] : [];
    $title = rgd_str($it['title'] ?? '', 200); $text = rgd_long($ev['text'] ?? '', 4000) ?: rgd_long($it['text'] ?? '', 4000); $date = rgd_str($ev['date'] ?? '', 120);
    [$type, $scope, $tag, $label] = rgd_type($pdo, $ev, ['acte' => 'DEED', 'evt' => 'EVEN'][$dest] ?? 'FACT', $R);
    if ($title === '' && $text === '' && $date === '' && rgd_str($ev['place'] ?? '', 200) === '' && !safe_int($ev['place_id'] ?? 0)) { throw new LcndaBadInput(rgd_t('Rien à ranger : remplis au moins une case.')); }
    $base = ['event_scope' => 'person', 'person_id' => $pid, 'event_type_id' => $type];
    if ($scope === 'family') {
        $fid = rgd_family($pdo, $pid, $it, $s, $sid, $R);
        if ($fid) { $base = ['event_scope' => 'family', 'family_id' => $fid, 'person_id' => $pid, 'event_type_id' => $type]; }
        else { // on ne sait pas avec qui : un événement de la fiche, qui dit ce que c’est
            $title = $title !== '' ? $title : $label; [$type, , $tag] = rgd_type($pdo, ['tag' => 'EVEN'], 'EVEN', $R); $base['event_type_id'] = $type; $scope = 'person';
        }
    }
    $owner = $scope === 'family' ? $base['family_id'] : $pid; $col = $scope === 'family' ? 'family_id' : 'person_id';
    if ($title !== '' && rgd_fold($title) === rgd_fold($label)) { $title = ''; } // « Naissance : Naissance » ne dit rien de plus
    // le même événement, du même document : déjà rangé
    $docPlace = safe_int($ev['place_id'] ?? 0) ? rgd_place_name($pdo, $ev['place_id']) : trim((string) preg_replace('/\s*[(,].*$/u', '', rgd_str($ev['place'] ?? '', 200)));
    $placeOk = static fn(string $la): bool => $docPlace === '' || $la === '' || rgd_fold($la) === rgd_fold($docPlace) || str_contains(' ' . rgd_fold($la) . ' ', ' ' . rgd_fold($docPlace) . ' ');
    $q = $pdo->prepare("SELECT DISTINCT e.* FROM events e JOIN source_links l ON l.entity_type='event' AND l.entity_id=e.id AND l.source_record_id=? WHERE e.{$col}=? AND e.event_type_id=? AND COALESCE(e.date_text,'')=? AND COALESCE(e.title,'')=? AND COALESCE(e.description,'')=? ORDER BY e.id LIMIT 20");
    $q->execute([$sid, $owner, $type, $date, $title, $text]);
    foreach ($sid ? $q->fetchAll(PDO::FETCH_ASSOC) : [] as $cur) {
        if (!$placeOk(rgd_place_name($pdo, $cur['place_id'] ?? 0))) { continue; } $R['event_id'] = (int) $cur['id']; if (rgd_mine($pdo, 'events', (int) $cur['id']) !== null) { $R['done'][] = ['table' => 'events', 'id' => (int) $cur['id'], 'use' => 1]; }
        $set = !safe_int($cur['place_id'] ?? 0) && $docPlace !== '' ? ['place_id' => rgd_place($pdo, $ev, $R)] : []; rgd_event_fix($pdo, $cur, $set, $R); // un autre passage donne le lieu, ou tu viens de l’ajouter
        if (!rgd_cite($pdo, 'event', (int) $cur['id'], $sid, $s, $it, $R) && !$set) { $R['already'] = true; } // une autre page qui dit la même chose : une source de plus
        return $title !== '' ? $title : $label;
    }
    $choice = in_array($it['conflict'] ?? '', ['fiche', 'doc', 'deux'], true) ? (string) $it['conflict'] : '';
    if (in_array($tag, RGD_UNIQUE, true) && $choice !== 'deux') {
        $q = $pdo->prepare("SELECT * FROM events WHERE {$col}=? AND event_type_id=? ORDER BY id LIMIT 1"); $q->execute([$owner, $type]); $cur = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor();
        if ($cur) {
            $curPlace = rgd_place_name($pdo, $cur['place_id'] ?? 0);
            $okDate = (string) $cur['date_text'] === '' || rgd_date_ok((string) $cur['date_text'], $date); $okPlace = $placeOk($curPlace);
            $R['event_id'] = (int) $cur['id']; if (rgd_mine($pdo, 'events', (int) $cur['id']) !== null) { $R['done'][] = ['table' => 'events', 'id' => (int) $cur['id'], 'use' => 1]; } // créé par une autre info rangée : il s’en ira avec la dernière qui le cite
            if ($okDate && $okPlace) { // la fiche dit la même chose, ou n’avait pas encore la date ou le lieu : on complète, et le document devient une source de plus
                $set = []; if ((string) $cur['date_text'] === '' && $date !== '') { $set['date_text'] = $date; } if (!safe_int($cur['place_id'] ?? 0) && $docPlace !== '') { $set['place_id'] = rgd_place($pdo, $ev, $R); } if (trim((string) $cur['description']) === '' && $text !== '' && $text !== $date) { $set['description'] = $text; }
                rgd_event_fix($pdo, $cur, $set, $R);
                if (!rgd_cite($pdo, 'event', (int) $cur['id'], $sid, $s, $it, $R) && !$set) { $R['already'] = true; }
                return $label;
            }
            $says = trim(implode(', ', array_filter([(string) $cur['date_text'], $curPlace]))); $doc = trim(implode(', ', array_filter([$date, rgd_str($ev['place'] ?? '', 200) ?: $docPlace])));
            if ($choice === '') { throw new LcndaBadInput(rgd_t('Sa fiche dit déjà autre chose ({quoi} : {fiche}). Choisis ce que tu gardes.', ['quoi' => $label, 'fiche' => $says])); }
            if ($choice === 'fiche') { if (!rgd_cite($pdo, 'event', (int) $cur['id'], $sid, $s, $it, $R, rgd_t('Ce document dit autre chose : {doc}.', ['doc' => $doc]))) { $R['already'] = true; } return $label; }
            $set = []; if ($date !== '') { $set['date_text'] = $date; } if ($docPlace !== '') { $set['place_id'] = rgd_place($pdo, $ev, $R); } if (trim((string) $cur['description']) === '' && $text !== '') { $set['description'] = $text; }
            rgd_event_fix($pdo, $cur, $set, $R);
            rgd_cite($pdo, 'event', (int) $cur['id'], $sid, $s, $it, $R, rgd_t('Sa fiche disait : {fiche}.', ['fiche' => $says]));
            return $label;
        }
    }
    if ($tag === 'OCCU' && $choice !== 'deux' && $scope === 'person') { // ce métier y est déjà : le document devient une source de plus, pas un deuxième « sabotier »
        $job = rgd_fold($text !== '' ? $text : $title); $q = $pdo->prepare('SELECT * FROM events WHERE person_id=? AND event_type_id=? ORDER BY id'); $q->execute([$pid, $type]);
        foreach ($job !== '' ? $q->fetchAll(PDO::FETCH_ASSOC) : [] as $cur) {
            if (rgd_fold((string) $cur['description']) !== $job && ((string) $cur['description'] !== '' || rgd_fold((string) $cur['title']) !== $job)) { continue; } if ($date !== '' && (string) $cur['date_text'] !== '' && !rgd_date_ok((string) $cur['date_text'], $date)) { continue; }
            $R['event_id'] = (int) $cur['id']; if (rgd_mine($pdo, 'events', (int) $cur['id']) !== null) { $R['done'][] = ['table' => 'events', 'id' => (int) $cur['id'], 'use' => 1]; }
            $set = (string) $cur['date_text'] === '' && $date !== '' ? ['date_text' => $date] : []; if ($set) { rgd_event_fix($pdo, $cur, $set, $R); }
            if (!rgd_cite($pdo, 'event', (int) $cur['id'], $sid, $s, $it, $R) && !$set) { $R['already'] = true; }
            return $label . ' : ' . rgd_short($text !== '' ? $text : $title, 80);
        }
    }
    if ($tag === 'OCCU') { // la profession de la fiche, si elle était vide (comme « ＋ Ajouter à une fiche »)
        $q = $pdo->prepare('SELECT occupation FROM persons WHERE id=?'); $q->execute([$pid]); $old = (string) $q->fetchColumn(); $q->closeCursor(); $job = mb_substr($text !== '' ? rgd_str($text, 200) : $title, 0, 200);
        if (trim($old) === '' && $job !== '') { $pdo->prepare('UPDATE persons SET occupation=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$job, $pid]); $R['done'][] = ['table' => 'persons', 'id' => $pid, 'was' => ['occupation' => $old], 'now' => ['occupation' => $job]]; }
        if ($text === '' && $title !== '') { $text = $title; $title = ''; }
    }
    $R['event_id'] = rgd_event_new($pdo, $base, $date, $ev, $title, $text, $s, $sid, $it, $R);
    return $title !== '' ? $title : ($text !== '' && in_array($tag, ['OCCU', 'FACT', 'EVEN'], true) ? $label . ' : ' . rgd_short($text, 80) : $label);
}

/** ce que la fiche dit déjà d’un événement qui n’arrive qu’une fois (naissance, décès, mariage…) : la règle de rgd_event, sans rien écrire → new | same | fill | other */
function rgd_unique_now(PDO $pdo, int $pid, int $type, string $date, string $place, int $related = 0): array
{
    $one = static function (string $sql, array $a) use ($pdo): array { $q = $pdo->prepare($sql); $q->execute($a); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); return $r ?: []; };
    $new = ['state' => 'new', 'says' => '', 'doc' => '']; $t = $one('SELECT scope, gedcom_tag FROM event_types WHERE id=?', [$type]); if (!$t || !in_array(strtoupper((string) $t['gedcom_tag']), RGD_UNIQUE, true)) { return $new; }
    $owner = $pid; $col = 'person_id';
    if ($t['scope'] === 'family') {
        $q = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE (partner1_id=? OR partner2_id=?) AND partner1_id IS NOT NULL AND partner2_id IS NOT NULL ORDER BY id'); $q->execute([$pid, $pid]); $F = $q->fetchAll(PDO::FETCH_ASSOC);
        if ($related) { $F = array_values(array_filter($F, static fn($f) => (int) $f['partner1_id'] === $related || (int) $f['partner2_id'] === $related)); } elseif (count($F) !== 1) { $F = []; }
        if (!$F) { return $new; } $owner = (int) $F[0]['id']; $col = 'family_id';
    }
    $cur = $one("SELECT * FROM events WHERE {$col}=? AND event_type_id=? ORDER BY id LIMIT 1", [$owner, $type]); if (!$cur) { return $new; }
    $curDate = (string) $cur['date_text']; $curPlace = rgd_place_name($pdo, $cur['place_id'] ?? 0); $docPlace = trim((string) preg_replace('/\s*[(,].*$/u', '', $place));
    $okDate = $curDate === '' || rgd_date_ok($curDate, $date); $okPlace = $docPlace === '' || $curPlace === '' || rgd_fold($curPlace) === rgd_fold($docPlace) || str_contains(' ' . rgd_fold($curPlace) . ' ', ' ' . rgd_fold($docPlace) . ' ');
    $says = trim(implode(', ', array_filter([$curDate, $curPlace]))); $doc = trim(implode(', ', array_filter([$date, $place])));
    return ['state' => !$okDate || !$okPlace ? 'other' : (($curDate === '' && $date !== '') || ($curPlace === '' && $docPlace !== '') ? 'fill' : 'same'), 'says' => $says, 'doc' => $doc];
}

/* ─────────── ailleurs que sur la fiche ─────────── */

function rgd_inv(PDO $pdo, array $it): int
{
    $id = safe_int($it['investigation_id'] ?? 0);
    if ($id && !record_exists($pdo, 'investigations', $id)) { throw new LcndaBadInput(rgd_t('Cette enquête n’existe plus : choisis-en une autre.')); }
    return $id;
}

/** une ligne de l’enquête (piste, question, hypothèse, document, note, acte à voir) */
function rgd_inv_item(PDO $pdo, int $inv, string $kind, string $title, string $notes, string $status, int $pid, array $s, array &$R): void
{
    $q = $pdo->prepare("SELECT id FROM investigation_items WHERE investigation_id=? AND kind=? AND title=? AND COALESCE(notes,'')=? LIMIT 1"); $q->execute([$inv, $kind, $title, $notes]); $same = (int) $q->fetchColumn(); $q->closeCursor();
    if ($same) { $R['already'] = true; return; }
    $row = add_investigation_item($pdo, ['investigation_id' => $inv, 'kind' => $kind, 'title' => $title, 'notes' => $notes, 'status' => $status, 'url' => filter_var($s['url'], FILTER_VALIDATE_URL) ? $s['url'] : ''] + ($pid ? ['linked_person_ids' => [$pid]] : []));
    $R['done'][] = ['table' => 'investigation_items', 'id' => (int) $row['id']];
    if (!empty($s['doc'])) { // une pièce sur cette ligne : « 📄 Voir la page » rouvre le document lu, à la phrase
        require_once __DIR__ . '/connexions.php'; $ref = rgd_ref(['title' => $s['title'], 'author' => '', 'year' => ''], (string) $s['doc_page_txt']);
        cx_add_item_link($pdo, (int) $row['id'], cx_clean_item(['kind' => 'datum', 'title' => $ref !== '' ? $ref : rgd_t('Le document'), 'origin' => ['kind' => 'document', 'id' => $s['doc'], 'label' => rgd_ref($s, (string) $s['doc_page_txt']), 'open' => ['doc_lu' => $s['doc'], 'page' => $s['doc_page'], 'phrase' => mb_substr((string) $s['doc_quote'], 0, 300)]]]));
    }
}

/** le journal de recherche de la fiche : pour une piste quand aucune enquête n’est choisie */
function rgd_journal(PDO $pdo, int $pid, string $title, string $body, string $result, string $next, array &$R): void
{
    $q = $pdo->prepare("SELECT id FROM research_journal WHERE person_id=? AND title=? AND COALESCE(body,'')=? LIMIT 1"); $q->execute([$pid, $title, $body]); $same = (int) $q->fetchColumn(); $q->closeCursor();
    if ($same) { $R['already'] = true; return; }
    $row = save_research_note($pdo, ['person_id' => $pid, 'title' => $title, 'body' => $body, 'result' => $result, 'next_step' => $next]);
    $R['done'][] = ['table' => 'research_journal', 'id' => (int) $row['id']];
}

/* 🕰 un repère d'histoire : une ligne datée dans la frise « Repères d’histoire » de l'enquête (un cadre de sa page, fait au premier repère) ; sur aucune fiche */
const RGD_FRISE = 'c_reperes';
function rgd_landmark_sig(array $e): string { return md5(trim((string) ($e['d'] ?? '')) . '|' . trim((string) ($e['t'] ?? ''))); }
/** [la page de l'enquête, la place de la frise dedans] ; -1 : pas encore de frise */
function rgd_landmark_page(PDO $pdo, int $inv): array
{
    require_once __DIR__ . '/enquetes_plus.php'; if (!enqp_inv_exists($pdo, $inv) || !db_table_exists($pdo, 'investigation_extras')) { return [[], -1]; } $p = enqp_perso($pdo, $inv);
    foreach (is_array($p['custom'] ?? null) ? $p['custom'] : [] as $i => $c) { if (is_array($c) && ($c['id'] ?? '') === RGD_FRISE && ($c['kind'] ?? '') === 'timeline') { return [$p, (int) $i]; } }
    return [$p, -1];
}
function rgd_landmark_of(PDO $pdo, int $inv, string $ev): ?array
{
    [$p, $at] = rgd_landmark_page($pdo, $inv); if ($at < 0 || $ev === '') { return null; }
    foreach (is_array($p['custom'][$at]['events'] ?? null) ? $p['custom'][$at]['events'] : [] as $e) { if (is_array($e) && (string) ($e['id'] ?? '') === $ev) { return $e; } }
    return null;
}
function rgd_landmark(PDO $pdo, int $inv, string $date, ?int $k, string $text, array &$R): void
{
    require_once __DIR__ . '/enquetes_plus.php'; enqp_ensure($pdo); [$p, $at] = rgd_landmark_page($pdo, $inv); $p['custom'] = is_array($p['custom'] ?? null) ? array_values($p['custom']) : [];
    if ($at < 0) { if (count($p['custom']) >= 160) { throw new LcndaBadInput(rgd_t('Cette enquête a déjà trop de cadres : retire-en un, ou choisis une autre enquête.')); } $p['custom'][] = ['id' => RGD_FRISE, 'kind' => 'timeline', 'title' => rgd_t('Repères d’histoire'), 'icon' => '🕰', 'events' => []]; $at = count($p['custom']) - 1; }
    $L = is_array($p['custom'][$at]['events'] ?? null) ? array_values($p['custom'][$at]['events']) : []; $e = ['id' => 'e' . bin2hex(random_bytes(6)), 'd' => $date, 'k' => $k, 't' => $text]; $sig = rgd_landmark_sig($e);
    foreach ($L as $x) { if (is_array($x) && rgd_landmark_sig($x) === $sig) { $R['already'] = true; return; } }
    if (count($L) >= 5000) { throw new LcndaBadInput(rgd_t('Cette frise est pleine : choisis une autre enquête.')); }
    $L[] = $e; $p['custom'][$at]['events'] = $L; enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => $inv, 'perso' => $p]);
    $now = rgd_landmark_of($pdo, $inv, $e['id']); if ($now === null) { throw new LcndaBadInput(rgd_t('Ce repère n’a pas pu être gardé dans la frise.')); }
    $R['done'][] = ['table' => 'inv_repere', 'id' => $inv, 'ev' => $e['id'], 'sig' => rgd_landmark_sig($now)];
}
/** ↶ : ce repère s'en va ; la frise aussi quand elle n'a plus rien */
function rgd_landmark_off(PDO $pdo, int $inv, string $ev): void
{
    if (rgd_landmark_of($pdo, $inv, $ev) === null) { return; } [$p, $at] = rgd_landmark_page($pdo, $inv);
    $L = array_values(array_filter($p['custom'][$at]['events'], static fn($e) => !is_array($e) || (string) ($e['id'] ?? '') !== $ev)); $p['custom'][$at]['events'] = $L;
    if (!$L) { array_splice($p['custom'], $at, 1); if (is_array($p['pieces']['nums'] ?? null)) { unset($p['pieces']['nums']['c:' . RGD_FRISE]); } }
    enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => $inv, 'perso' => $p]);
    rgd_extras_free($pdo, $inv);
}
/** une ligne qui ne dit plus rien (créée pour un repère, un tableau) : comme avant, elle n'y est pas */
function rgd_extras_free(PDO $pdo, int $inv): void
{
    $pdo->prepare("DELETE FROM investigation_extras WHERE investigation_id = ? AND conclusion = '' AND proof = '' AND kept_item_ids = '' AND concluded_at = '' AND seconds = 0 AND chrono_started = '' AND perso = ''")->execute([$inv]);
}

/** l’histoire de la commune : un événement daté (« Le monde autour », avec sa commune), ou une ligne de son bloc-notes sans année */
function rgd_village(PDO $pdo, array $it, string $title, string $text, string $from, array $s, array &$R): string
{
    $ev = is_array($it['event'] ?? null) ? $it['event'] : []; $place = rgd_place($pdo, $ev, $R);
    if (!$place) { throw new LcndaBadInput(rgd_t('Dis de quelle commune il s’agit.')); }
    $q = $pdo->prepare('SELECT * FROM places WHERE id=?'); $q->execute([$place]); $pl = $q->fetch(PDO::FETCH_ASSOC) ?: []; $q->closeCursor();
    $name = (string) ($pl['name'] ?? ''); $date = rgd_str($ev['date'] ?? '', 80); $R['open'] = ['kind' => 'place', 'id' => $place];
    preg_match_all('/\b(1[0-9]{3}|20[0-9]{2})\b/', $date, $m); $years = array_map('intval', $m[1]);
    if ($years && function_exists('world_save_event')) {
        $dup = $pdo->prepare('SELECT id FROM history_events WHERE place_id=? AND from_year=? AND title=? AND description=? LIMIT 1'); $dup->execute([$place, min($years), $title, $text]); $has = (int) $dup->fetchColumn(); $dup->closeCursor();
        if ($has) { $R['already'] = true; return $name; }
        $row = world_save_event($pdo, ['from_year' => min($years), 'to_year' => max($years), 'date_text' => $date, 'title' => $title, 'category' => 'société', 'description' => $text, 'source' => mb_substr($from, 0, 500), 'url' => $s['url'], 'place_id' => $place, 'reach' => 'commune']);
        $R['done'][] = ['table' => 'history_events', 'id' => (int) $row['id']];
        return $name;
    }
    require_once __DIR__ . '/village.php';
    $key = village_key($pl); $q = $pdo->prepare('SELECT memo FROM village_profiles WHERE place_key=?'); $q->execute([$key]); $memo = $q->fetchColumn(); $q->closeCursor(); $new = $memo === false; $memo = (string) $memo;
    $add = trim($title . ($text !== '' && $text !== $title ? "\n" . $text : '') . "\n— " . $from);
    if (str_contains($memo, $add)) { $R['already'] = true; return $name; }
    if (mb_strlen($memo) + mb_strlen($add) > 49000) { throw new LcndaBadInput(rgd_t('Le bloc-notes de cette commune est plein : range cette info en note.')); }
    save_village_memo($pdo, ['key' => $key, 'name' => $name, 'memo' => trim($memo) === '' ? $add : rtrim($memo) . "\n\n" . $add]);
    $R['done'][] = ['table' => 'village_memo', 'id' => $place, 'key' => $key, 'add' => $add] + ($new ? ['new' => 1] : []);
    return $name;
}

/** l’Atelier de recherche : une référence à lire, dans le projet choisi (ou « Livres à lire », créé la première fois) */
function rgd_book(PDO $pdo, array $it, string $title, string $from, string $quote, array &$R): string
{
    require_once __DIR__ . '/atelier.php';
    $proj = safe_int($it['project_id'] ?? 0); $name = rgd_t('Livres à lire');
    if ($proj) { $q = $pdo->prepare('SELECT title FROM atelier_projects WHERE id=?'); $q->execute([$proj]); $t = $q->fetchColumn(); $q->closeCursor(); if ($t === false) { $proj = 0; } else { $name = (string) $t; } }
    if (!$proj) {
        $q = $pdo->prepare('SELECT id FROM atelier_projects WHERE title=? COLLATE NOCASE ORDER BY id LIMIT 1'); $q->execute([$name]); $proj = (int) $q->fetchColumn(); $q->closeCursor();
        if (!$proj) { $proj = (int) save_atelier_project($pdo, ['title' => $name, 'icon' => '📚', 'kind' => 'autre', 'description' => rgd_t('Les livres et les articles cités dans les documents que tu lis.')])['id']; rgd_made($pdo, 'project', $proj); }
    }
    if (rgd_is_made($pdo, 'project', $proj)) { $R['done'][] = ['table' => 'atelier_projects', 'id' => $proj]; }
    $b = is_array($it['book'] ?? null) ? $it['book'] : []; $author = rgd_str($b['author'] ?? '', 240); $year = rgd_str($b['year'] ?? '', 20);
    $R['open'] = ['kind' => 'atelier', 'id' => $proj];
    $q = $pdo->prepare("SELECT id FROM atelier_items WHERE project_id=? AND type='reference' AND title=? COLLATE NOCASE AND trashed=0 LIMIT 1"); $q->execute([$proj, $title]); $same = (int) $q->fetchColumn(); $q->closeCursor();
    if ($same) { $R['already'] = true; $R['open']['item'] = $same; return $name; }
    $cr = []; foreach (array_slice(preg_split('/\s*(?:;|\bet\b|&)\s*/u', $author) ?: [], 0, 10) as $a) { if ($a === '') { continue; } $p = str_contains($a, ',') ? array_map('trim', explode(',', $a, 2)) : null; if (!$p) { $w = preg_split('/\s+/u', $a) ?: [$a]; $ln = array_pop($w); $p = [$ln, implode(' ', $w)]; } $cr[] = ['last' => $p[0], 'first' => $p[1]]; }
    $row = save_atelier_item($pdo, ['project_id' => $proj, 'type' => 'reference', 'title' => $title, 'data' => ['kind' => 'livre', 'creators' => $cr, 'year' => $year, 'publisher' => rgd_str($b['publisher'] ?? '', 200), 'call_number' => rgd_str(($it['ref'] ?? [])['cote'] ?? '', 200), 'archive' => rgd_str(($it['ref'] ?? [])['archive'] ?? '', 200),
        'url' => rgd_str($b['url'] ?? '', 2000), 'read' => 'a_lire', 'notes' => trim(rgd_long($it['text'] ?? '', 8000) . "\n\n" . rgd_t('Cité dans : {source}', ['source' => $from]) . ($quote !== '' ? "\n" . rgd_quote($quote) : ''))]]);
    $R['done'][] = ['table' => 'atelier_items', 'id' => (int) $row['id']]; $R['open']['item'] = (int) $row['id'];
    return $name;
}

/* ═════════════ ranger ═════════════ */

function rgd_apply(PDO $pdo, array $it, array $src): array
{
    $own = rgd_begin($pdo);
    try { $R = rgd_apply_in($pdo, $it, $src); if ($own) { $pdo->commit(); } }
    catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return $R;
}

function rgd_apply_in(PDO $pdo, array $it, array $src): array
{
    $dest = (string) ($it['dest'] ?? ''); $dest = ['hypo' => 'hypothese', 'doc' => 'document'][$dest] ?? $dest;
    if (!in_array($dest, RGD_DESTS, true)) { throw new LcndaBadInput(rgd_t('Dis où ranger cette info.')); }
    if (is_array($it['receipt'] ?? null) && rgd_alive($pdo, $it['receipt'])) { return ['already' => true] + $it['receipt']; }
    $s = rgd_src($src); $R = ['done' => [], 'label' => '', 'person_id' => 0, 'open' => null, 'dest' => $dest, 'source_id' => 0];
    $title = rgd_str($it['title'] ?? '', 300); $text = rgd_long($it['text'] ?? '', 8000); $quote = rgd_long($it['quote'] ?? '', 2000); $page = rgd_page($it['page'] ?? '');
    $inv = rgd_inv($pdo, $it); $folders = array_slice(array_values(array_unique(array_filter(array_map('intval', is_array($it['folders'] ?? null) ? $it['folders'] : [])))), 0, 30);
    $sid = 0; $from = rgd_ref($s, $page);
    $body = static fn(string $t): string => trim($t . ($quote !== '' && rgd_fold($quote) !== rgd_fold($t) ? "\n\n" . rgd_quote($quote) : '') . ($from !== '' ? "\n— " . $from : ''));
    $s['doc'] = safe_int($it['doc'] ?? 0); $s['doc_page'] = safe_int($it['file_page'] ?? 0); $s['doc_page_txt'] = $page; $s['doc_quote'] = $quote; // le document lu dans l’app d’où ça vient (lib/document_lu.php)
    $needSrc = in_array($dest, ['info', 'evt', 'acte', 'nom', 'personne', 'lien', 'note', 'dossier', 'image', 'menage'], true) || ($dest !== 'cite' && is_array($it['person'] ?? null));
    if ($needSrc) { $sid = rgd_source($pdo, $s, $R); $from = rgd_ref($s, $page); }
    $R['source_id'] = $sid;
    $made0 = count($R['done']);
    $pid = $dest === 'cite' ? 0 : rgd_person($pdo, $it['person_id'] ?? 0, $it['person'] ?? null, $s, $sid, $it, $R);
    $R['person_id'] = $pid; $who = $pid ? person_label_by_id($pdo, $pid) : '';
    $needP = static function () use ($pid): void { if (!$pid) { throw new LcndaBadInput(rgd_t('Choisis d’abord la personne.')); } };
    if ($pid) { $R['open'] = ['kind' => 'person', 'id' => $pid]; }
    $what = $title !== '' ? $title : rgd_short($text !== '' ? $text : $quote, 90); $where = $who; $lui = $pid; // $lui : à qui appartiennent les faits donnés avec (« plus »)

    switch ($dest) {
        case 'info': case 'evt': case 'acte':
            if ($dest === 'acte' && !$pid && $inv) { rgd_inv_item($pdo, $inv, 'source', $what !== '' ? $what : rgd_t('Un acte à retrouver'), $body($text), 'to_explore', 0, $s, $R); $where = ''; break; }
            $needP(); $what = rgd_event($pdo, $dest, $pid, $it, $s, $sid, $R);
            if (is_array($it['more'] ?? null)) { // plusieurs métiers cochés : un événement chacun, un seul reçu (« ↶ Annuler » les reprend tous)
                $noms = [$what]; $deja = !empty($R['already']); foreach (array_slice(array_filter($it['more'], 'is_array'), 0, 20) as $m) { unset($R['already']); $noms[] = rgd_event($pdo, $dest, $pid, ['event' => is_array($m['event'] ?? null) ? $m['event'] : [], 'title' => $m['title'] ?? ($it['title'] ?? '')] + $it, $s, $sid, $R); $deja = $deja && !empty($R['already']); }
                if ($deja) { $R['already'] = true; } else { unset($R['already']); } $p0 = explode(' : ', $noms[0], 2)[0] . ' : '; $what = $noms[0] . (count($noms) > 1 ? ', ' . implode(', ', array_map(static fn($n) => str_starts_with($n, $p0) ? substr($n, strlen($p0)) : $n, array_slice($noms, 1))) : '');
            }
            break;
        case 'nom': {
            $needP(); $v = is_array($it['variant'] ?? null) ? $it['variant'] : []; $f = rgd_str($v['first'] ?? '', 120); $l = rgd_str($v['last'] ?? '', 120);
            if ($f === '' && $l === '') { $l = rgd_str($text !== '' ? $text : $title, 120); }
            if ($f === '' && $l === '') { throw new LcndaBadInput(rgd_t('Écris le nom comme dans le document.')); }
            $what = trim($f . ' ' . $l); $q = $pdo->prepare('SELECT first_name, last_name FROM name_variants WHERE person_id=?'); $q->execute([$pid]); $same = false;
            foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { if (mb_strtolower(trim((string) $r['first_name'])) === mb_strtolower($f) && mb_strtolower(trim((string) $r['last_name'])) === mb_strtolower($l)) { $same = true; } }
            if ($same) { $R['already'] = true; break; }
            $row = add_variant($pdo, ['person_id' => $pid, 'type' => 'variant', 'first_name' => $f, 'last_name' => $l, 'date_text' => rgd_str(($it['event'] ?? [])['date'] ?? '', 120), 'source_note' => trim($from . ($quote !== '' ? ' : ' . rgd_quote($quote) : ''))]);
            $R['done'][] = ['table' => 'name_variants', 'id' => (int) $row['id']]; break;
        }
        case 'personne':
            $needP(); $what = $who; $where = ''; if (($dit = rgd_str($it['fact'] ?? '', 120)) !== '') { $what = $dit; $where = $who; } // « Prénom », déjà sur sa fiche : le document en devient une source
            if ($text !== '' && !$folders) { rgd_note($pdo, $pid, $title !== '' ? $title : rgd_t('D’après un document'), $body($text), $sid, $s, $it, $R); }
            if (empty($R['created']) && !$folders && !rgd_cite($pdo, 'person', $pid, $sid, $s, $it, $R) && $text === '') { $R['already'] = true; }
            break;
        case 'lien': {
            $needP(); $type = (string) ($it['relation'] ?? ''); if (!in_array($type, ['parent', 'child', 'spouse'], true)) { throw new LcndaBadInput(rgd_t('Dis quel est le lien : parent, enfant ou conjoint.')); }
            $rel = rgd_person($pdo, $it['related_id'] ?? 0, $it['related'] ?? null, $s, $sid, $it, $R);
            if (!$rel) { throw new LcndaBadInput(rgd_t('Choisis l’autre personne.')); } if ($rel === $pid) { throw new LcndaBadInput(rgd_t('Une personne ne peut pas être liée à elle-même.')); }
            $lui = $rel; $R['related_id'] = $rel; $R['open'] = ['kind' => 'person', 'id' => $rel]; $new = rgd_relation($pdo, $pid, $rel, $type, $R); $cite = rgd_cite($pdo, 'person', $pid, $sid, $s, $it, $R); if (!$new && !$cite) { $R['already'] = true; }
            $what = person_label_by_id($pdo, $rel) . ' (' . rgd_t(['parent' => 'parent', 'child' => 'enfant', 'spouse' => 'conjoint'][$type]) . ')'; break;
        }
        case 'note':
            if ($text === '' && $quote === '' && $title === '') { throw new LcndaBadInput(rgd_t('Écris la note.')); }
            if ($pid) { rgd_note($pdo, $pid, $title !== '' ? $title : rgd_t('D’après un document'), $body($text !== '' ? $text : $title), $sid, $s, $it, $R); break; }
            if (!$inv) { throw new LcndaBadInput(rgd_t('Choisis une personne ou une enquête pour cette note.')); }
            rgd_inv_item($pdo, $inv, 'note', $what, $body($text), 'explored', 0, $s, $R); break;
        case 'piste': case 'question': case 'document': case 'hypothese': {
            if ($what === '') { throw new LcndaBadInput(rgd_t('Écris ce qu’il faut chercher.')); }
            $kind = $dest === 'document' ? 'document' : 'lead'; $status = $dest === 'document' ? 'explored' : ($dest === 'piste' && !empty($it['priority']) ? 'to_explore_priority' : 'to_explore');
            $t = $dest === 'question' && !str_ends_with(rtrim($what, ' »'), '?') ? rgd_t('Question : {x}', ['x' => $what]) : ($dest === 'hypothese' ? rgd_t('Hypothèse : {x}', ['x' => $what]) : $what); $full = $title !== '' ? $text : ($text !== '' && mb_strlen($text) > 90 ? $text : '');
            if ($inv) {
                rgd_inv_item($pdo, $inv, $kind, $t, $body($full), $status, $pid, $s, $R);
                if ($dest === 'document' && $s['media_id'] && record_exists($pdo, 'media', $s['media_id'])) { rgd_inv_media($pdo, $inv, $s['media_id'], $R); }
                break;
            }
            if (!$pid) { throw new LcndaBadInput(rgd_t('Choisis une enquête (ou une personne) où ranger ça.')); }
            if ($dest === 'hypothese') {
                $st = $body($text !== '' ? $text : $what); $q = $pdo->prepare("SELECT id FROM hypotheses WHERE person_id=? AND title=? AND COALESCE(statement,'')=? LIMIT 1"); $q->execute([$pid, $what, $st]); $same = (int) $q->fetchColumn(); $q->closeCursor();
                if ($same) { $R['already'] = true; break; }
                $row = save_hypothesis($pdo, ['person_id' => $pid, 'title' => $what, 'statement' => $st, 'type' => 'other', 'confidence' => ['probable' => 'high', 'etabli' => 'high', 'inconnu' => 'low'][(string) ($it['degree'] ?? '')] ?? 'medium', 'status' => 'open']);
                $R['done'][] = ['table' => 'hypotheses', 'id' => (int) $row['id']]; break;
            }
            rgd_journal($pdo, $pid, $t, $body($full), '', $dest === 'piste' ? $what : '', $R); break;
        }
        case 'repere': { // un fait d'histoire : dans l'enquête seulement
            if (!$inv) { throw new LcndaBadInput(rgd_t('Un repère d’histoire va dans la frise d’une enquête : choisis-la d’abord.')); } $ev = is_array($it['event'] ?? null) ? $it['event'] : [];
            $t = trim(rgd_short($title !== '' && $text !== '' && rgd_fold($text) !== rgd_fold($title) ? $title . "\n" . $text : ($title !== '' ? $title : ($text !== '' ? $text : $quote)), 700)); if ($t === '') { throw new LcndaBadInput(rgd_t('Écris ce qui se passe.')); }
            $k = $ev['k'] ?? null; $k = is_numeric($k) && abs((float) $k) < 100000000 ? (int) $k : null; rgd_landmark($pdo, $inv, rgd_str($ev['date'] ?? '', 80), $k, $t . ($from !== '' ? ' — ' . rgd_short($from, 280) : ''), $R); break;
        }
        case 'rien': {
            $repo = rgd_str(($it['ref'] ?? [])['archive'] ?? '', 300) ?: rgd_str($it['where'] ?? '', 300); $cote = rgd_str(($it['ref'] ?? [])['cote'] ?? '', 300); if ($repo === '' && $cote === '') { $repo = $what; }
            if ($repo === '' && $cote === '') { throw new LcndaBadInput(rgd_t('Dis où la recherche a été faite.')); }
            preg_match_all('/\b(1[0-9]{3}|20[0-9]{2})\b/', rgd_str(($it['ref'] ?? [])['years'] ?? '', 80) . ' ' . rgd_str(($it['event'] ?? [])['date'] ?? '', 80), $m); $ys = array_map('intval', $m[1]); $note = $body($text !== '' && $text !== $repo ? $text : ($what !== $repo ? $what : ''));
            if (!$inv) {
                if (!$pid) { throw new LcndaBadInput(rgd_t('Choisis une enquête (ou une personne) où ranger ça.')); }
                rgd_journal($pdo, $pid, rgd_t('Recherche sans résultat : {x}', ['x' => trim($repo . ' ' . $cote)]), $note, rgd_t('Rien trouvé'), '', $R); break;
            }
            require_once __DIR__ . '/enquetes_plus.php';
            if (db_table_exists($pdo, 'investigation_negatives')) { $q = $pdo->prepare("SELECT id FROM investigation_negatives WHERE investigation_id=? AND COALESCE(repository,'')=? AND COALESCE(cote,'')=? AND COALESCE(note,'')=? LIMIT 1"); $q->execute([$inv, $repo, $cote, mb_substr($note, 0, 4000)]); $same = (int) $q->fetchColumn(); $q->closeCursor(); if ($same) { $R['already'] = true; break; } }
            $row = enqp_post($pdo, ['op' => 'save_negative', 'investigation_id' => $inv, 'repository' => $repo, 'cote' => $cote, 'year_from' => $ys ? min($ys) : 0, 'year_to' => $ys ? max($ys) : 0, 'note' => $note]);
            $R['done'][] = ['table' => 'investigation_negatives', 'id' => (int) ($row['id'] ?? 0), 'investigation' => $inv]; break;
        }
        case 'livre': if ($what === '') { throw new LcndaBadInput(rgd_t('Écris le titre du livre.')); } $where = rgd_book($pdo, $it, $what, $from, $quote, $R); break;
        case 'lieu': if ($what === '') { throw new LcndaBadInput(rgd_t('Écris ce que le document dit de la commune.')); } $where = rgd_village($pdo, $it, rgd_short($what, 180), $body($title !== '' ? $text : ''), $from, $s, $R); break;
        case 'courrier': {
            $letter = $text !== '' ? $text : $quote; if ($letter === '') { throw new LcndaBadInput(rgd_t('Écris la lettre.')); }
            $quand = rgd_str($it['when'] ?? '', 400); if ($quand !== '') { $letter = rgd_t('Quand l’envoyer : {x}', ['x' => $quand]) . "\n\n" . $letter; } // l’ordre d’envoi que donne le document, en tête du brouillon
            $to = rgd_str($it['to'] ?? '', 200) ?: rgd_t('À compléter'); $obj = $title !== '' ? $title : rgd_t('Courrier à envoyer');
            $q = $pdo->prepare('SELECT id FROM courriers WHERE objet=? AND notes=? LIMIT 1'); $q->execute([$obj, $letter]); $same = (int) $q->fetchColumn(); $q->closeCursor(); $where = rgd_t('Registre de courriers'); $what = $obj;
            if ($same) { $R['already'] = true; $R['open'] = ['kind' => 'courrier', 'id' => $same]; break; }
            $row = save_courrier($pdo, ['organisme' => preg_match('/mairie/iu', $to) ? 'mairie' : (preg_match('/archives/iu', $to) ? 'archives' : (preg_match('/notaire/iu', $to) ? 'notaire' : 'autre')), 'destinataire' => $to, 'objet' => $obj, 'date_envoi' => '', 'statut' => 'en_attente', 'relance_delai_jours' => 0, 'notes' => $letter]);
            $cid = (int) $row['id']; $R['done'][] = ['table' => 'courriers', 'id' => $cid]; $R['open'] = ['kind' => 'courrier', 'id' => $cid];
            if ($pid) { $pdo->prepare('UPDATE courriers SET person_id=? WHERE id=?')->execute([$pid, $cid]); }
            break;
        }
        case 'image': {
            $mid = safe_int($it['media_id'] ?? 0) ?: $s['media_id']; if (!$mid || !record_exists($pdo, 'media', $mid)) { throw new LcndaBadInput(rgd_t('Cette image n’est plus dans l’app.')); }
            $what = $what !== '' ? $what : rgd_t('Une image');
            if ($pid) { if (!rgd_media_link($pdo, $mid, 'person', $pid, $R)) { $R['already'] = true; } break; }
            if (!$inv) { throw new LcndaBadInput(rgd_t('Choisis une personne ou une enquête pour cette image.')); }
            if (!rgd_inv_media($pdo, $inv, $mid, $R)) { $R['already'] = true; } break;
        }
        case 'cite': { // juste son nom : « Noms cités », sans fiche
            $n = is_array($it['person'] ?? null) ? trim(rgd_str($it['person']['first'] ?? '', 120) . ' ' . rgd_str($it['person']['last'] ?? '', 120)) : ''; $n = $n !== '' ? $n : $what; if ($n === '') { throw new LcndaBadInput(rgd_t('Écris le nom comme dans le document.')); }
            $mid = $s['media_id'] && record_exists($pdo, 'media', $s['media_id']) ? $s['media_id'] : 0; $note = trim($text . ($from !== '' ? "\n— " . $from : '')); $what = $n; $where = rgd_t('Noms cités'); $R['open'] = ['kind' => 'cite', 'id' => 0];
            $q = $pdo->prepare('SELECT id FROM cited_names WHERE name=? AND COALESCE(media_id,0)=CAST(? AS INTEGER) AND note=? LIMIT 1'); $q->execute([$n, $mid, mb_substr($note, 0, 4000)]); $same = (int) $q->fetchColumn(); $q->closeCursor(); if ($same) { $R['already'] = true; break; }
            $row = save_cited_name($pdo, ['name' => $n, 'media_id' => $mid, 'snippet' => $quote, 'note' => $note]); $R['done'][] = ['table' => 'cited_names', 'id' => (int) $row['id']]; break;
        }
        case 'menage': if (!$pid) { throw new LcndaBadInput(rgd_t('Dis d’abord qui, dans ce ménage, a déjà sa fiche.')); } $what = rgd_household($pdo, $pid, $it, $s, $sid, $R); break;
        case 'essai': case 'tableau':
            if (!$inv) { throw new LcndaBadInput(rgd_t($dest === 'essai' ? 'Les noms à essayer vont dans une enquête : choisis-la d’abord.' : 'Un tableau gardé tel quel va dans une enquête : choisis-la d’abord.')); }
            $what = $dest === 'essai' ? rgd_try_names($pdo, $inv, is_array($it['essais'] ?? null) ? $it['essais'] : [], $from, $R) : rgd_table($pdo, $inv, $what, is_array($it['tableau'] ?? null) ? $it['tableau'] : [], $from, $R); break;
        case 'dossier': $needP(); $what = $who; $where = ''; if (!$folders) { throw new LcndaBadInput(rgd_t('Choisis au moins un dossier de personnes.')); } break;
    }
    if ($pid && $folders) { // 📁 et dans les dossiers de personnes choisis
        require_once __DIR__ . '/dossiers_personnes.php'; if (!function_exists('pfd_add')) { throw new LcndaBadInput(rgd_t('Les dossiers de personnes ne sont pas encore là.')); }
        $n = 0; foreach ($folders as $f) { $a = pfd_add($pdo, $f, [$pid], rgd_long($it['folder_note'] ?? ($dest === 'dossier' || $dest === 'personne' ? $text : ''), 2000), ['kind' => 'document', 'label' => rgd_short($from, 280), 'ref' => $s['media_id'] ? 'media:' . $s['media_id'] : '']); if ($a['added']) { $R['done'][] = ['table' => 'person_folder_items', 'id' => $f, 'person' => $pid]; $n++; } }
        if (!$n && ($dest === 'dossier' || $dest === 'personne') && empty($R['created'])) { $R['already'] = true; }
        if ($dest === 'dossier' || $dest === 'personne') { $where = $n > 1 ? rgd_t('{n} dossiers', ['n' => $n]) : rgd_folder_name($pdo, $folders[0]); }
        if ($dest === 'dossier') { $R['open'] = ['kind' => 'folder', 'id' => $folders[0]]; }
    }
    if ($inv && in_array($dest, ['piste', 'question', 'document', 'hypothese', 'repere', 'rien', 'essai', 'tableau'], true) || ($inv && !$pid && in_array($dest, ['note', 'image', 'acte'], true))) {
        $q = $pdo->prepare('SELECT title FROM investigations WHERE id=?'); $q->execute([$inv]); $where = (string) $q->fetchColumn(); $q->closeCursor(); $R['open'] = ['kind' => 'investigation', 'id' => $inv];
    }
    if ($lui && !empty($it['plus'])) { $neuf = false; $noms = rgd_plus($pdo, $it, $lui, $sid, $src, $R, $neuf); if ($neuf) { unset($R['already']); } if ($noms) { $what .= (str_ends_with($what, ')') ? ' : ' : ', ') . rgd_ensemble($noms); } } // tout ce que le document dit d’elle, dans le même reçu
    if ($pid && !empty($it['photos']) && is_array($it['photos'])) { rgd_photos($pdo, $it['photos'], $pid, $sid, $R); } // 🖼 les photos dont parle la phrase
    if (!empty($R['already'])) { // rien de neuf : pas de trace (la source, la fiche déjà là restent comme elles sont)
        $extra = array_filter(array_slice($R['done'], $made0), static fn($d) => empty($d['use']) && (!in_array($d['table'], ['sources', 'persons', 'places', 'event_types', 'atelier_projects'], true) || isset($d['was'])));
        if ($extra) { unset($R['already']); }
    }
    if (!empty($R['already'])) { rgd_free_made($pdo, $R); $R['done'] = []; } else { rgd_sign_all($pdo, $R); }
    $what = rgd_short($what, 120); $R['label'] = $where !== '' && $where !== $what ? $what . ' → ' . $where : $what; unset($R['created'], $R['mine']);
    return $R;
}

/** les photos citées, reliées à la fiche et à la source ; notées « photo » dans le reçu : ↶ les délie aussi de la source */
function rgd_photos(PDO $pdo, array $ids, int $pid, int $sid, array &$R): void
{
    foreach (array_slice(array_values(array_unique(array_filter(array_map(static fn($i) => safe_int($i), $ids)))), 0, 60) as $mid) {
        if (!record_exists($pdo, 'media', $mid)) { continue; }
        foreach (['person' => $pid, 'source' => $sid] as $type => $id) { if ($id && rgd_media_link($pdo, $mid, $type, $id, $R) && $type === 'source') { $R['done'][count($R['done']) - 1]['photo'] = 1; } }
    }
}

function rgd_folder_name(PDO $pdo, int $id): string
{
    $q = $pdo->prepare('SELECT name FROM person_folders WHERE id=?'); $q->execute([$id]); $n = (string) $q->fetchColumn(); $q->closeCursor();
    return $n;
}

function rgd_note(PDO $pdo, int $pid, string $title, string $body, int $sid, array $s, array $it, array &$R): void
{
    $q = $pdo->prepare("SELECT id FROM notes WHERE entity_type='person' AND entity_id=? AND body=? LIMIT 1"); $q->execute([$pid, $body]); $same = (int) $q->fetchColumn(); $q->closeCursor();
    if ($same) { $R['already'] = true; return; }
    $row = add_note($pdo, ['person_id' => $pid, 'title' => $title, 'body' => $body]);
    $R['done'][] = ['table' => 'notes', 'id' => (int) $row['id']]; rgd_cite($pdo, 'note', (int) $row['id'], $sid, $s, $it, $R);
}

/** un document ou une image dans l’enquête ; déjà dedans : rien */
function rgd_inv_media(PDO $pdo, int $inv, int $media, array &$R): bool
{
    $q = $pdo->prepare('SELECT id FROM investigation_media WHERE investigation_id=? AND media_id=?'); $q->execute([$inv, $media]); $has = (int) $q->fetchColumn(); $q->closeCursor();
    if ($has) { return false; }
    link_investigation_media($pdo, ['investigation_id' => $inv, 'media_ids' => [$media]]); $q->execute([$inv, $media]); $id = (int) $q->fetchColumn(); $q->closeCursor();
    $R['done'][] = ['table' => 'investigation_media', 'id' => $id]; rgd_sign($pdo, 'investigation_media', $id);
    return true;
}

/* ═════════════ reprendre ═════════════ */

const RGD_LINKS = ['media_links', 'investigation_media', 'source_links']; // notés dès qu’ils sont posés
const RGD_TABLES = ['events', 'notes', 'name_variants', 'hypotheses', 'investigation_items', 'investigation_negatives', 'research_journal', 'courriers', 'atelier_items', 'history_events', 'media_links', 'investigation_media', 'source_links', 'cited_names', 'census_records', 'census_members'];

/** un reçu dont quelque chose existe encore (sinon : tout a été enlevé à la main, on peut ranger à nouveau) */
function rgd_alive(PDO $pdo, array $receipt): bool
{
    foreach (array_slice(is_array($receipt['done'] ?? null) ? $receipt['done'] : [], 0, 200) as $d) {
        if (!is_array($d)) { continue; } $t = (string) ($d['table'] ?? ''); $id = safe_int($d['id'] ?? 0);
        if ($t === 'person_folder_items') { if (db_table_exists($pdo, $t)) { $q = $pdo->prepare('SELECT 1 FROM person_folder_items WHERE folder_id=? AND person_id=?'); $q->execute([$id, safe_int($d['person'] ?? 0)]); if ($q->fetchColumn()) { return true; } } continue; }
        if ($t === 'village_memo') { $q = $pdo->prepare('SELECT memo FROM village_profiles WHERE place_key=?'); $q->execute([(string) ($d['key'] ?? '')]); if (str_contains((string) $q->fetchColumn(), (string) ($d['add'] ?? "\0"))) { return true; } continue; }
        if ($t === 'inv_repere') { if (rgd_landmark_of($pdo, $id, (string) ($d['ev'] ?? '')) !== null) { return true; } continue; }
        if ($t === 'inv_ligne' || $t === 'inv_bloc') { if (rgd_board_mine($pdo, $d) !== null) { return true; } continue; }
        if (!in_array($t, RGD_TABLES, true) || !db_table_exists($pdo, $t)) { continue; }
        $q = $pdo->prepare("SELECT 1 FROM {$t} WHERE id=?"); $q->execute([$id]); if ($q->fetchColumn()) { return true; }
    }
    return false;
}

/**
 * Deux fiches vont n’en faire plus qu’une (merge_people, avant que tout passe d’une fiche à l’autre) : les reçus et les propositions qui désignaient
 * celle qui s’en va désignent celle qui reste. « Retirer » et « Corriger » marchent donc encore après. Jamais la fiche gardée n’est à effacer pour
 * autant, ni un dossier où tu l’avais mise toi-même.
 */
function rgd_before_merge(PDO $pdo, int $to, int $from): void
{
    $is = static fn(mixed $v): bool => (is_int($v) || is_string($v)) && (string) $v === (string) $from;
    $walk = static function (array $a) use (&$walk, $is, $pdo, $to): array {
        $t = is_string($a['table'] ?? null) ? $a['table'] : '';
        if ($t === 'person_folder_items' && $is($a['person'] ?? null)) { if (rgd_folder_row($pdo, safe_int($a['id'] ?? 0), $to)) { return []; } $a['person'] = $to; }
        foreach (['person_id', 'related_id', 'partner1_id', 'partner2_id', 'child_id'] as $k) { if ($is($a[$k] ?? null)) { $a[$k] = $to; } }
        if ($t === 'relation' && $is($a['related'] ?? null)) { $a['related'] = $to; }
        if ($is($a['id'] ?? null) && (in_array($t, ['persons', 'living', 'relation'], true) || ($a['kind'] ?? '') === 'person' || ($a['op'] ?? '') === 'cases')) { $a['id'] = $to; if ($t === 'persons') { unset($a['new']); } }
        foreach ($a as $k => $v) {
            if (!is_array($v)) { continue; }
            if ($k === 'persons' && (isset($a['families']) || isset($a['family_children']))) { $o = []; foreach ($v as $i => $r) { $o[$is($i) ? $to : $i] = is_array($r) && $is($r['id'] ?? null) ? ['id' => $to] + $r : $r; } $a[$k] = $o; continue; } // les familles d’avant et d’après
            $a[$k] = $walk($v);
        }
        return $a;
    };
    foreach (['document_lu_items' => 'it_json', 'trouvailles_items' => 'data_json', 'archive_readings' => 'data_json'] as $t => $c) {
        if (!db_table_exists($pdo, $t)) { continue; }
        $q = $pdo->prepare("SELECT id, receipt_json AS a, {$c} AS b FROM {$t} WHERE receipt_json LIKE ? OR {$c} LIKE ?"); $q->execute(['%' . $from . '%', '%' . $from . '%']); $rows = $q->fetchAll(PDO::FETCH_ASSOC);
        $up = $pdo->prepare("UPDATE {$t} SET receipt_json=?, {$c}=? WHERE id=?");
        foreach ($rows as $r) {
            $new = []; foreach (['a', 'b'] as $k) { $j = json_decode((string) $r[$k], true); $w = is_array($j) ? $walk($j) : null; $new[$k] = $w !== null && $w !== $j ? (string) json_encode($w, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) : (string) $r[$k]; }
            if ($new['a'] !== (string) $r['a'] || $new['b'] !== (string) $r['b']) { $up->execute([$new['a'], $new['b'], (int) $r['id']]); }
        }
    }
    if (db_table_exists($pdo, 'rgd_made')) { $pdo->prepare("DELETE FROM rgd_made WHERE kind='person' AND id=?")->execute([$from]); }
}

/** retirer exactement ce que dit le reçu ; ce qui a déjà été enlevé à la main est passé, ce qui sert encore ailleurs reste.
 *  $free = false : pour ranger la même info de nouveau (une correction) ; la fiche, la source, le lieu créés restent, puis rgd_free_made enlève ce qui ne sert plus.
 *  Rend ce qui est gardé parce que tu l’as changé toi-même depuis ([] : tout est parti) ; alors rien de ce reçu n’a été retiré. */
function rgd_undo(PDO $pdo, array $receipt, bool $free = true): array
{
    $own = rgd_begin($pdo);
    try { $kept = rgd_touched($pdo, $receipt); if (!$kept) { rgd_undo_in($pdo, $receipt); if ($free) { rgd_free_made($pdo, $receipt); } } if ($own) { $pdo->commit(); } }
    catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return $kept;
}

function rgd_undo_in(PDO $pdo, array $receipt): void
{
    $done = rgd_done($receipt);
    $of = static fn(string $t, bool $was = false): array => array_reverse(array_values(array_filter($done, static fn($d) => ($d['table'] ?? '') === $t && isset($d['was']) === $was)));
    $there = static function (string $t, int $id) use ($pdo): bool { if (!$id || !db_table_exists($pdo, $t)) { return false; } $q = $pdo->prepare("SELECT 1 FROM {$t} WHERE id=?"); $q->execute([$id]); $ok = (bool) $q->fetchColumn(); $q->closeCursor(); return $ok; };
    // le registre : ce qui va partir (et ce qui y est accroché), et ce qui était à lui et change encore maintenant
    $list = []; $mine = []; $note = static function (string $t, int $id) use ($pdo, &$mine): void { if (rgd_mine($pdo, $t, $id)) { $mine[$t . ':' . $id] = [$t, $id]; } };
    foreach ($done as $d) {
        $t = (string) ($d['table'] ?? ''); $id = safe_int($d['id'] ?? 0); if ($t === 'persons' || ($t === 'events' && isset($d['was']))) { $note($t, $id); continue; } if ($t === 'living') { $note('persons', $id); continue; }
        if ($t === 'person_folder_items') { $list[] = [$t, rgd_folder_row($pdo, $id, safe_int($d['person'] ?? 0))]; continue; }
        if ($t === 'relation') { foreach (['families', 'family_children'] as $x) { foreach ($d['links']['after'][$x] ?? [] as $i => $_) { $list[] = [$x, (int) $i]; } } $note('persons', $id); $note('persons', safe_int($d['related'] ?? 0)); continue; }
        if (in_array($t, RGD_TABLES, true)) { $list[] = [$t, $id]; if (!in_array($t, RGD_LINKS, true)) { array_push($list, ...rgd_held($pdo, $t, $id)); } }
    }
    foreach ($of('person_folder_items') as $d) { require_once __DIR__ . '/dossiers_personnes.php'; if (function_exists('pfd_take')) { pfd_take($pdo, safe_int($d['id'] ?? 0), [safe_int($d['person'] ?? 0)]); } }
    foreach ($of('relation') as $d) {
        $a = safe_int($d['id'] ?? 0); $b = safe_int($d['related'] ?? 0); if (!person_exists($pdo, $a) || !person_exists($pdo, $b)) { continue; }
        $type = (string) ($d['type'] ?? ''); $has = rgd_linked($pdo, $a, $b, $type);
        if ($type === 'spouse' && $has) { foreach ($of('events') as $e) { $i = safe_int($e['id'] ?? 0); if (!$there('events', $i)) { continue; } if (rgd_shared($pdo, $i, $done)) { $has = false; continue; } delete_event($pdo, ['id' => $i]); } } // le mariage rangé avec ce couple : avant le couple (cité aussi par une autre info : le couple reste)
        if ($type === 'spouse' && $has) { $q = $pdo->prepare('SELECT id FROM events WHERE family_id=?'); $q->execute([(int) couple_family_id($pdo, $a, $b)]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $i) { if (rgd_mine($pdo, 'events', (int) $i) !== null) { $has = false; break; } } } // leur mariage vient d’une autre info rangée : le couple s’en ira avec elle
        if (!$has) { continue; }
        $l = is_array($d['links'] ?? null) ? $d['links'] : null; assert_person_unlocked($pdo, $a); assert_person_unlocked($pdo, $b); require_once __DIR__ . '/liens_avant.php';
        if ($l && is_array($l['before'] ?? null) && is_array($l['after'] ?? null) && la_put_back($pdo, ...rgd_own_links($l))) { if (function_exists('log_change')) { log_change($pdo, 'person', $a, 'remove-relation', relation_log_text('Retrait', $pdo, $a, $b, $type)); } continue; }
        remove_relation($pdo, ['person_id' => $a, 'related_id' => $b, 'relation_type' => $type]); // les familles ont changé depuis : seulement ce lien
    }
    foreach (['events' => 'delete_event', 'notes' => 'delete_note', 'name_variants' => 'delete_variant', 'hypotheses' => 'delete_hypothesis', 'investigation_items' => 'delete_investigation_item', 'research_journal' => 'delete_research_note', 'courriers' => 'delete_courrier', 'cited_names' => 'delete_cited_name'] as $t => $fn) {
        foreach ($of($t) as $d) { $id = safe_int($d['id'] ?? 0); if (!$there($t, $id) || ($t === 'events' && rgd_shared($pdo, $id, $done))) { continue; } $fn($pdo, ['id' => $id]); if ($t === 'notes') { $pdo->prepare("DELETE FROM source_links WHERE entity_type='note' AND entity_id=?")->execute([$id]); } }
    }
    foreach ($of('investigation_negatives') as $d) { if ($there('investigation_negatives', safe_int($d['id'] ?? 0))) { require_once __DIR__ . '/enquetes_plus.php'; enqp_post($pdo, ['op' => 'delete_negative', 'id' => safe_int($d['id']), 'investigation_id' => safe_int($d['investigation'] ?? 0)]); } }
    foreach ($of('inv_repere') as $d) { rgd_landmark_off($pdo, safe_int($d['id'] ?? 0), (string) ($d['ev'] ?? '')); }
    rgd_board_off($pdo, $done); rgd_household_off($pdo, $done);
    foreach ($of('atelier_items') as $d) { $id = safe_int($d['id'] ?? 0); if ($there('atelier_items', $id)) { heritage_delete_media_links($pdo, 'atelier_item', $id); $pdo->prepare('DELETE FROM atelier_item_folders WHERE item_id=?')->execute([$id]); $pdo->prepare('DELETE FROM atelier_items WHERE id=?')->execute([$id]); } }
    foreach ($of('history_events') as $d) { if ($there('history_events', safe_int($d['id'] ?? 0)) && function_exists('world_delete_event')) { world_delete_event($pdo, ['id' => safe_int($d['id'])]); } }
    foreach ($of('village_memo') as $d) {
        $key = (string) ($d['key'] ?? ''); $q = $pdo->prepare('SELECT memo FROM village_profiles WHERE place_key=?'); $q->execute([$key]); $memo = (string) $q->fetchColumn(); $q->closeCursor(); $add = (string) ($d['add'] ?? '');
        if ($add !== '' && ($at = mb_strpos($memo, $add)) !== false) { $pdo->prepare('UPDATE village_profiles SET memo=?, updated_at=CURRENT_TIMESTAMP WHERE place_key=?')->execute([trim(rtrim(mb_substr($memo, 0, $at)) . "\n\n" . ltrim(mb_substr($memo, $at + mb_strlen($add)))), $key]); }
        if (!empty($d['new'])) { // la page du village n’existait pas : elle s’en va si rien d’autre n’y a été écrit
            $q = $pdo->prepare('SELECT * FROM village_profiles WHERE place_key=?'); $q->execute([$key]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor();
            if ($r && !array_filter(array_diff_key($r, array_flip(['id', 'place_key', 'name', 'created_at', 'updated_at'])), static fn($v) => !in_array(trim((string) $v), ['', '0', '[]', '{}'], true))) { $pdo->prepare('DELETE FROM village_profiles WHERE place_key=?')->execute([$key]); }
        }
    }
    foreach ($of('investigation_media') as $d) { if ($there('investigation_media', safe_int($d['id'] ?? 0))) { unlink_investigation_media($pdo, ['id' => safe_int($d['id'])]); } }
    foreach ($of('source_links') as $d) { $pdo->prepare('DELETE FROM source_links WHERE id=?')->execute([safe_int($d['id'] ?? 0)]); }
    // ce qui avait été corrigé : la valeur d’avant, seulement si personne n’y a retouché depuis
    foreach ($of('events', true) as $d) {
        $q = $pdo->prepare('SELECT * FROM events WHERE id=?'); $q->execute([safe_int($d['id'] ?? 0)]); $cur = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); if (!$cur) { continue; }
        $set = []; foreach ((array) ($d['now'] ?? []) as $k => $v) { if (in_array($k, ['date_text', 'place_id', 'description'], true) && (string) ($cur[$k] ?? '') === (string) $v) { $set[$k] = $d['was'][$k] ?? ($k === 'place_id' ? null : ''); } }
        if (!$set) { continue; }
        if (array_key_exists('date_text', $set)) { $set['date_converted'] = (string) ($d['was']['date_converted'] ?? ''); $set['date_calendar'] = (string) ($d['was']['date_calendar'] ?? 'gregorian'); }
        save_event($pdo, array_merge($cur, $set, ['id' => (int) $cur['id']]));
        if (array_key_exists('date_text', $set) && array_key_exists('sort_date', (array) $d['was'])) { $pdo->prepare('UPDATE events SET sort_date=? WHERE id=?')->execute([$d['was']['sort_date'], (int) $cur['id']]); } // sa place dans la vie, telle qu’elle était
    }
    foreach ($of('persons', true) as $d) { $id = safe_int($d['id'] ?? 0); if (!person_exists($pdo, $id)) { continue; } assert_person_unlocked($pdo, $id); $pdo->prepare('UPDATE persons SET occupation=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND occupation=?')->execute([(string) ($d['was']['occupation'] ?? ''), $id, (string) ($d['now']['occupation'] ?? '')]); }
    foreach ($of('living') as $d) { // « Décédée » mise toute seule par ce décès : retirée avec lui, s’il n’en reste pas d’autre
        $id = safe_int($d['id'] ?? 0); $q = $pdo->prepare("SELECT 1 FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag IN ('DEAT','BURI','CREM') LIMIT 1"); $q->execute([$id]); $dead = (bool) $q->fetchColumn(); $q->closeCursor();
        if (!$dead && person_exists($pdo, $id)) { undo_auto_deceased($pdo, ['person_id' => $id]); }
    }
    foreach ($of('media_links') as $d) { // l’image reliée à la fiche ; le document reste relié à sa source tant que la source est là
        $id = safe_int($d['id'] ?? 0); $q = $pdo->prepare('SELECT entity_type FROM media_links WHERE id=?'); $q->execute([$id]); $t = (string) $q->fetchColumn(); $q->closeCursor();
        if ($t !== '' && ($t !== 'source' || !empty($d['photo']))) { $pdo->prepare('DELETE FROM media_links WHERE id=?')->execute([$id]); }
    }
    foreach ($mine as [$t, $id]) { rgd_sign($pdo, $t, $id); } rgd_forget($pdo, $list);
}

/** un lien (un couple dont une autre info cite le mariage…) que ce reçu avait créé et qui reste : il passe à un autre reçu, et s’en ira avec lui */
function rgd_hand(PDO $pdo, array $old, array &$R): bool
{
    $n = 0;
    foreach (rgd_done($old) as $d) {
        if (($d['table'] ?? '') !== 'relation') { continue; } $a = safe_int($d['id'] ?? 0); $b = safe_int($d['related'] ?? 0); if (!person_exists($pdo, $a) || !person_exists($pdo, $b) || !rgd_linked($pdo, $a, $b, (string) ($d['type'] ?? ''))) { continue; }
        foreach ($R['done'] as $z) { if (($z['table'] ?? '') === 'relation' && [$z['id'] ?? 0, $z['related'] ?? 0, $z['type'] ?? ''] == [$d['id'], $d['related'] ?? 0, $d['type'] ?? '']) { continue 2; } }
        $R['done'][] = $d; $n++; foreach ([$a, $b] as $i) { rgd_uses($pdo, 'person', 'persons', $i, $R); }
    }
    return $n > 0;
}

/** les choses créées par le rangement, quand plus rien ne s’en sert : la fiche, la source, le lieu, la sorte d’événement, le projet */
function rgd_free_made(PDO $pdo, array $receipt): void
{
    $done = array_values(array_filter(is_array($receipt['done'] ?? null) ? $receipt['done'] : [], 'is_array')); $ids = static fn(string $t): array => array_values(array_unique(array_map(static fn($d) => safe_int($d['id'] ?? 0), array_filter($done, static fn($d) => ($d['table'] ?? '') === $t && !isset($d['was'])))));
    $drop = static function (string $kind, int $id) use ($pdo): void { $pdo->prepare('DELETE FROM rgd_made WHERE kind=? AND id=?')->execute([$kind, $id]); };
    foreach ($ids('persons') as $id) { if (rgd_is_made($pdo, 'person', $id) && person_exists($pdo, $id) && rgd_mine($pdo, 'persons', $id) !== false && rgd_person_free($pdo, $id)) { delete_person($pdo, ['id' => $id]); $drop('person', $id); } }
    foreach ($ids('sources') as $id) { // la source reste tant qu’une autre info s’en sert
        $q = $pdo->prepare('SELECT 1 FROM source_links WHERE source_record_id=? LIMIT 1'); $q->execute([$id]); $used = (bool) $q->fetchColumn(); $q->closeCursor();
        if ($used || !rgd_is_made($pdo, 'source', $id) || !record_exists($pdo, 'sources', $id) || (function_exists('dlu_source_used') && dlu_source_used($pdo, $id))) { continue; } // (📄 un document lu garde la sienne)
        $pdo->prepare("DELETE FROM media_links WHERE entity_type='source' AND entity_id=?")->execute([$id]); delete_source($pdo, ['id' => $id]); $drop('source', $id);
    }
    foreach ($ids('places') as $id) { if (rgd_is_made($pdo, 'place', $id) && rgd_place_free($pdo, $id)) { $pdo->prepare('DELETE FROM places WHERE id=?')->execute([$id]); $drop('place', $id); } }
    foreach ($ids('event_types') as $id) { if (!rgd_is_made($pdo, 'type', $id)) { continue; } $q = $pdo->prepare('SELECT 1 FROM events WHERE event_type_id=? LIMIT 1'); $q->execute([$id]); $used = (bool) $q->fetchColumn(); $q->closeCursor(); if (!$used) { $pdo->prepare('DELETE FROM event_types WHERE id=? AND is_custom=1')->execute([$id]); $drop('type', $id); } }
    foreach ($ids('atelier_projects') as $id) { if (!rgd_is_made($pdo, 'project', $id)) { continue; } $q = $pdo->prepare('SELECT (SELECT count(*) FROM atelier_items WHERE project_id=?) + (SELECT count(*) FROM atelier_folders WHERE project_id=?)'); $q->execute([$id, $id]); $used = (int) $q->fetchColumn(); $q->closeCursor(); if (!$used) { $pdo->prepare('DELETE FROM atelier_projects WHERE id=?')->execute([$id]); $drop('project', $id); } }
}

/** les tables qui ont une colonne de ce nom (une seule demande, gardée tant que la base n’a pas de nouvelle table) ; celles sans numéro de ligne sont des calculs de l’app (la recherche, les fiches ouvertes) */
function rgd_tables_with(PDO $pdo, string $col): array
{
    static $memo = []; $k = spl_object_id($pdo) . ':' . (int) $pdo->query('PRAGMA schema_version')->fetchColumn() . ':' . $col; if (isset($memo[$k])) { return $memo[$k]; }
    $q = $pdo->prepare("SELECT m.name FROM sqlite_master m JOIN pragma_table_info(m.name) c WHERE m.type='table' AND m.name NOT LIKE 'sqlite_%' AND m.sql NOT LIKE '%WITHOUT ROWID%' AND c.name=?"); $q->execute([$col]);
    return $memo[$k] = array_map('strval', $q->fetchAll(PDO::FETCH_COLUMN));
}

/** une fiche créée par le rangement, que plus rien n’utilise : ni événement, ni famille, ni note, ni image, ni dossier, ni enquête… (l’avoir seulement ouverte ne compte pas) */
function rgd_person_free(PDO $pdo, int $id): bool { return rgd_held($pdo, 'persons', $id) === []; }

function rgd_place_free(PDO $pdo, int $id): bool
{
    foreach (rgd_tables_with($pdo, 'place_id') as $t) {
        if (in_array($t, ['place_former_names', 'place_populations', 'dismissed_issues'], true)) { continue; }
        $q = $pdo->prepare('SELECT 1 FROM "' . str_replace('"', '', $t) . '" WHERE place_id=? LIMIT 1'); $q->execute([$id]); $has = (bool) $q->fetchColumn(); $q->closeCursor(); if ($has) { return false; }
    }
    $q = $pdo->prepare('SELECT * FROM places WHERE id=?'); $q->execute([$id]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); if (!$r) { return false; }
    require_once __DIR__ . '/village.php'; $q = $pdo->prepare("SELECT 1 FROM village_profiles WHERE place_key=? AND (trim(memo)<>'' OR trim(notes)<>'' OR trim(church)<>'')"); $q->execute([village_key($r)]); $has = (bool) $q->fetchColumn(); $q->closeCursor();
    return !$has;
}
