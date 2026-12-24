<?php
declare(strict_types=1);

/**
 * 🖼 « Les photos dont il parle » : quelles photos un document lu cite, à quelle page, avec quelle phrase (préfixe pct_).
 * Le lien est calculé dans la page (assets/js/app-photos-citees-core.js) ; l'écran : assets/js/heritage-document-lu-photos.js.
 *
 *   photo_cites : une citation. media_id est vide pour une image d'une page web qui n'est pas (encore) dans l'app : page_text garde alors
 *                 son nom de fichier (c'est aussi le cas des images retrouvées, how = 'page'). state : '' · 'non' (ce n'est pas elle) · 'oui'.
 *                 how : nom · mot · colonne · index · page · nombre ; suivi de « ? » quand deux photos répondent au même numéro.
 *
 * Lecture : pct_doc &id= · pct_photo &media= · pct_pool &from=registre:5|recueil:5|app[&nums=3196,3197] · pct_sources.
 * Écriture : pct_write {op: set (id, cites) | non (ids) | oui (ids) | avis (avant)} ; chacune rend ce qu'il faut pour « ↶ Annuler ».
 * Une lecture ne crée rien. 🔒 Consultation et invités : lecture seule, jamais une photo confidentielle, masquée ou d'une personne cachée.
 */

require_once __DIR__ . '/document_lu.php';
require_once __DIR__ . '/registre_entier.php';

const PCT_MAX = 60000; // un gros index de noms en cite plus de 20 000
const PCT_HOW = ['nom', 'mot', 'colonne', 'index', 'page', 'nombre', 'nom?', 'mot?', 'colonne?', 'index?', 'page?'];
const PCT_COLS = ['id', 'document_id', 'media_id', 'page', 'page_text', 'phrase', 'how', 'state', 'position'];

function pct_ready(PDO $pdo): bool { return db_table_exists($pdo, 'photo_cites'); }

function pct_ensure(PDO $pdo): void
{
    dlu_ensure($pdo);
    $pdo->exec("CREATE TABLE IF NOT EXISTS photo_cites (id INTEGER PRIMARY KEY AUTOINCREMENT, document_id INTEGER NOT NULL REFERENCES document_lu(id) ON DELETE CASCADE, media_id INTEGER REFERENCES media(id) ON DELETE CASCADE,
        page INTEGER NOT NULL DEFAULT 0, page_text TEXT NOT NULL DEFAULT '', phrase TEXT NOT NULL DEFAULT '', how TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_photo_cites_doc ON photo_cites(document_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_photo_cites_media ON photo_cites(media_id)');
}

/** [media_id => true] : pour un invité, les photos d'une personne qu'il ne voit pas (reliée, sur un de ses événements, ou identifiée dessus) */
function pct_hidden_media(PDO $pdo): array
{
    $hid = array_keys(dlu_hidden($pdo)); $out = [];
    foreach (array_chunk($hid, 400) as $l) {
        $in = implode(',', array_fill(0, count($l), 'CAST(? AS INTEGER)'));
        $sql = ["SELECT media_id FROM media_links WHERE entity_type='person' AND entity_id IN ({$in})",
            "SELECT l.media_id FROM media_links l JOIN events e ON e.id=l.entity_id WHERE l.entity_type='event' AND e.person_id IN ({$in})",
            "SELECT id FROM media WHERE id IN (SELECT portrait_media_id FROM persons WHERE id IN ({$in}))"];
        if (db_table_exists($pdo, 'media_tags')) { $sql[] = "SELECT media_id FROM media_tags WHERE person_id IN ({$in})"; }
        foreach ($sql as $q) { $s = $pdo->prepare($q); $s->execute($l); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $m) { $out[(int) $m] = true; } }
    }
    return $out;
}

/** une photo telle qu'elle part à la page */
function pct_out(array $m): array { return ['id' => (int) $m['id'], 'title' => (string) $m['title'], 'file' => (string) $m['filename'], 'thumb' => (string) ($m['thumbnail'] ?: $m['filename'])]; }

/** [id => photo] parmi les images que ce lecteur peut voir */
function pct_photos(PDO $pdo, array $ids): array
{
    $out = []; $hid = pct_hidden_media($pdo);
    foreach (array_chunk(array_values(array_unique(array_filter($ids))), 400) as $l) {
        $s = $pdo->prepare('SELECT m.id, m.title, m.filename, m.thumbnail FROM media m WHERE ' . RGT_PHOTO . ' AND m.id IN (' . implode(',', array_fill(0, count($l), 'CAST(? AS INTEGER)')) . ')');
        $s->execute($l);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) { if (!isset($hid[(int) $m['id']])) { $out[(int) $m['id']] = pct_out($m); } }
    }
    return $out;
}

/** le document, s'il existe et si ce lecteur peut le voir */
function pct_document(PDO $pdo, int $id): ?array
{
    if (!$id || !dlu_ready($pdo)) { return null; }
    $s = $pdo->prepare("SELECT * FROM document_lu WHERE id=? AND deleted_at=''"); $s->execute([$id]); $d = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return !$d || (dlu_guest() && dlu_doc_hidden($pdo, $d, dlu_hidden($pdo))) ? null : $d;
}

/* ═════════════ lire ═════════════ */

function pct_doc(PDO $pdo, array $q): array
{
    $id = safe_int($q['id'] ?? 0);
    if (!pct_ready($pdo) || !pct_document($pdo, $id)) { return ['cites' => [], 'photos' => []]; }
    $s = $pdo->prepare('SELECT * FROM photo_cites WHERE document_id=? ORDER BY position, id'); $s->execute([$id]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $P = pct_photos($pdo, array_map(static fn($r) => (int) $r['media_id'], $rows)); $guest = dlu_guest(); $out = [];
    foreach ($rows as $r) {
        $m = (int) $r['media_id']; if ($m && !isset($P[$m])) { continue; } if (!$m && $guest) { continue; }
        $out[] = ['id' => (int) $r['id'], 'media_id' => $m, 'page' => (int) $r['page'], 'page_text' => (string) $r['page_text'], 'phrase' => (string) $r['phrase'], 'how' => (string) $r['how'], 'state' => (string) $r['state']];
    }
    return ['cites' => $out, 'photos' => array_values($P)];
}

/** ce que les documents lus disent d'une photo */
function pct_photo(PDO $pdo, array $q): array
{
    $mid = safe_int($q['media'] ?? 0);
    if (!$mid || !pct_ready($pdo) || !isset(pct_photos($pdo, [$mid])[$mid])) { return ['dits' => []]; }
    $s = $pdo->prepare("SELECT c.page, c.page_text, c.phrase, c.how, c.state, d.id AS doc_id, d.title, d.author, d.year FROM photo_cites c JOIN document_lu d ON d.id=c.document_id
        WHERE c.media_id=CAST(? AS INTEGER) AND c.state<>'non' AND d.deleted_at='' ORDER BY d.title, d.id, c.page, c.position LIMIT 400");
    $s->execute([$mid]); $out = []; $seen = []; $may = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $doc = (int) $r['doc_id']; $may[$doc] ??= pct_document($pdo, $doc) !== null; $k = $doc . '|' . $r['page'] . '|' . $r['phrase'];
        if (!$may[$doc] || isset($seen[$k]) || count($out) >= 60) { continue; } $seen[$k] = true; $how = (string) $r['how'];
        $out[] = ['doc_id' => $doc, 'title' => (string) $r['title'], 'author' => (string) $r['author'], 'year' => (string) $r['year'], 'page' => (int) $r['page'], 'page_text' => str_starts_with($how, 'page') ? '' : (string) $r['page_text'],
            'phrase' => (string) $r['phrase'], 'sure' => $r['state'] === 'oui' || ($how !== 'nombre' && !str_ends_with($how, '?'))];
    }
    return ['dits' => $out];
}

/** les photos où chercher */
function pct_pool(PDO $pdo, array $q): array
{
    $from = is_string($q['from'] ?? null) ? $q['from'] : ''; $ids = []; $keys = [];
    if (preg_match('/^(recueil|registre):(\d{1,12})$/', $from, $m)) {
        $n = (int) $m[2];
        if ($m[1] === 'recueil') {
            if (db_table_exists($pdo, 'recueil_images') && rcdp_recueil_row($pdo, $n)) { $s = $pdo->prepare('SELECT media_id FROM recueil_images WHERE recueil_id=? ORDER BY position, id LIMIT ' . PCT_MAX); $s->execute([$n]); $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor(); }
            if ($ids && rgt_has($pdo)) { // fait par « Tout un registre » : le numéro de chaque photo y est déjà connu
                $s = $pdo->prepare('SELECT * FROM rgt_registres WHERE recueil_id=?'); $s->execute([$n]);
                foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { foreach (rgt_places($pdo, $r) as $k => $p) { if (!empty($p[0])) { $keys[(int) $p[0]] ??= (string) $k; } } }
            }
        } elseif (rgt_has($pdo)) {
            $s = $pdo->prepare('SELECT * FROM rgt_registres WHERE id=?'); $s->execute([$n]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
            if ($r && !(dlu_guest() && rgt_cache($pdo, $r))) { foreach (rgt_places($pdo, $r) as $k => $p) { if (!empty($p[0])) { $ids[] = (int) $p[0]; $keys[(int) $p[0]] = (string) $k; } } }
        }
        $P = pct_photos($pdo, $ids); foreach ($keys as $id => $k) { if (isset($P[$id])) { $P[$id]['k'] = $k; } }
        return ['photos' => array_values($P)];
    }
    if ($from !== 'app') { throw new LcndaBadInput(rgd_t('Demande incomplète.')); }
    $want = []; foreach (array_slice(explode(',', is_string($q['nums'] ?? null) ? $q['nums'] : ''), 0, 500) as $k) { $k = trim($k); if ($k !== '') { $want[$k] = true; } }
    if (!$want) { return ['photos' => []]; }
    $hid = pct_hidden_media($pdo); $out = [];
    $s = $pdo->query('SELECT m.id, m.title, m.filename, m.thumbnail FROM media m WHERE ' . RGT_PHOTO . ' ORDER BY m.id');
    while ($m = $s->fetch(PDO::FETCH_ASSOC)) {
        if (isset($hid[(int) $m['id']])) { continue; }
        foreach ([rgt_photo_key(str_replace(['/', '\\'], ' ', (string) $m['title'])), rgt_photo_fin((string) $m['title']), rgt_photo_key((string) $m['filename'])] as $k) {
            if ($k !== '' && isset($want[$k])) { $out[(int) $m['id']] = pct_out($m); break; }
        }
        if (count($out) >= PCT_MAX) { break; }
    }
    $s->closeCursor();
    if (db_table_exists($pdo, 'recueil_images')) { // dans quels recueils : pour choisir celui qui en a le plus
        foreach ($pdo->query('SELECT DISTINCT media_id, recueil_id FROM recueil_images') as $x) { if (isset($out[(int) $x[0]])) { $out[(int) $x[0]]['r'][] = (int) $x[1]; } }
    }
    return ['photos' => array_values($out)];
}

/** les recueils (et les registres sans recueil) qui ont des photos */
function pct_sources(PDO $pdo): array
{
    $out = []; $done = []; $de = rgt_has($pdo) ? $pdo->query('SELECT recueil_id, max(id) FROM rgt_registres WHERE recueil_id IS NOT NULL GROUP BY recueil_id')->fetchAll(PDO::FETCH_KEY_PAIR) : [];
    if (db_table_exists($pdo, 'recueil_images') && db_table_exists($pdo, 'recueils')) {
        $s = $pdo->query('SELECT r.id, r.title, count(DISTINCT m.id) AS n FROM recueils r JOIN recueil_images i ON i.recueil_id=r.id JOIN media m ON m.id=i.media_id WHERE ' . RGT_PHOTO . ' GROUP BY r.id ORDER BY r.title, r.id LIMIT 500');
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if (rcdp_recueil_row($pdo, (int) $r['id'])) { $done[(int) $r['id']] = true; $out[] = ['from' => 'recueil:' . $r['id'], 'title' => (string) $r['title'], 'n' => (int) $r['n'], 'registre' => (int) ($de[$r['id']] ?? 0)]; } }
    }
    if (rgt_has($pdo)) {
        foreach ($pdo->query('SELECT g.*, (SELECT count(*) FROM rgt_photos p WHERE p.registre_id=g.id AND p.media_id IS NOT NULL) AS n FROM rgt_registres g ORDER BY g.titre, g.id LIMIT 500')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if ((int) $r['n'] && !isset($done[(int) $r['recueil_id']]) && !(dlu_guest() && rgt_cache($pdo, $r))) { $out[] = ['from' => 'registre:' . $r['id'], 'title' => (string) $r['titre'], 'n' => (int) $r['n']]; }
        }
    }
    return ['sources' => $out];
}

/* ═════════════ écrire ═════════════ */

function pct_insert(PDO $pdo): PDOStatement { return $pdo->prepare('INSERT INTO photo_cites(document_id, media_id, page, page_text, phrase, how, state, position) VALUES(?,?,?,?,?,?,?,?)'); }

/** les citations d'un document sont remplacées ; ce que tu avais dit d'une photo (oui, non) est gardé ; rend les anciennes pour ↶ */
function pct_set(PDO $pdo, array $d): array
{
    $doc = dlu_row($pdo, safe_int($d['id'] ?? 0)); $id = (int) $doc['id']; $l = is_array($d['cites'] ?? null) ? $d['cites'] : [];
    if (count($l) > PCT_MAX) { throw new LcndaBadInput(rgd_t('Ce document cite trop de photos ({n} au plus).', ['n' => PCT_MAX])); }
    $s = $pdo->prepare('SELECT * FROM photo_cites WHERE document_id=? ORDER BY position, id'); $s->execute([$id]); $old = $s->fetchAll(PDO::FETCH_ASSOC);
    $dit = []; foreach ($old as $r) { if ($r['state'] !== '') { $dit[(int) $r['media_id']] = (string) $r['state']; } }
    $back = !empty($d['back']); // ↶ : tout revient tel quel
    $pdo->prepare('DELETE FROM photo_cites WHERE document_id=?')->execute([$id]);
    $has = []; $q = $pdo->prepare('SELECT 1 FROM media WHERE id=?'); $ins = pct_insert($pdo); $n = 0;
    foreach (array_values($l) as $pos => $x) {
        if (!is_array($x)) { continue; } $mid = safe_int($x['media_id'] ?? 0); $how = in_array($x['how'] ?? null, PCT_HOW, true) ? (string) $x['how'] : 'nombre';
        if ($mid && !isset($has[$mid])) { $q->execute([$mid]); $has[$mid] = (bool) $q->fetchColumn(); $q->closeCursor(); }
        if ($mid ? !$has[$mid] : !str_starts_with($how, 'page')) { continue; }
        $state = $back ? (in_array($x['state'] ?? '', ['non', 'oui'], true) ? (string) $x['state'] : '') : ($mid ? $dit[$mid] ?? '' : '');
        $ins->execute([$id, $mid ?: null, min(100000, max(0, safe_int($x['page'] ?? 0))), rgd_str($x['page_text'] ?? '', 200), rgd_str($x['phrase'] ?? '', 600), $how, $state, $pos]); $n++;
    }
    return ['id' => $id, 'n' => $n, 'avant' => array_map(static fn($r) => array_intersect_key($r, array_flip(array_slice(PCT_COLS, 2, 6))), $old)];
}

function pct_write(PDO $pdo, array $d): array
{
    pct_ensure($pdo); $op = is_string($d['op'] ?? null) ? $d['op'] : '';
    if ($op === 'set') { return pct_set($pdo, $d); }
    $avant = []; $one = $pdo->prepare('SELECT id, state FROM photo_cites WHERE id=?'); $up = $pdo->prepare('UPDATE photo_cites SET state=? WHERE id=?');
    $change = static function (int $id, string $state) use ($one, $up, &$avant): void { $one->execute([$id]); $r = $one->fetch(PDO::FETCH_ASSOC); $one->closeCursor(); if ($r) { $avant[] = ['id' => $id, 'state' => (string) $r['state']]; $up->execute([$state, $id]); } };
    if ($op === 'non' || $op === 'oui') { foreach (array_slice(is_array($d['ids'] ?? null) ? $d['ids'] : [], 0, PCT_MAX) as $i) { $change(safe_int($i), $op); } }
    elseif ($op === 'avis') { foreach (array_slice(is_array($d['avant'] ?? null) ? $d['avant'] : [], 0, PCT_MAX) as $x) { if (is_array($x)) { $change(safe_int($x['id'] ?? 0), in_array($x['state'] ?? '', ['non', 'oui'], true) ? (string) $x['state'] : ''); } } }
    else { throw new LcndaBadInput(rgd_t('Demande inconnue.')); }
    return ['avant' => $avant];
}

function pct_post(PDO $pdo, array $payload): array
{
    $own = rgd_begin($pdo);
    try { $r = pct_write($pdo, $payload); if ($own) { $pdo->commit(); } return $r; }
    catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
}

function pct_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite && dlu_guest()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
        $r = match (true) {
            !$isWrite && $action === 'pct_doc' => pct_doc($pdo, $_GET),
            !$isWrite && $action === 'pct_photo' => pct_photo($pdo, $_GET),
            !$isWrite && $action === 'pct_pool' => pct_pool($pdo, $_GET),
            !$isWrite && $action === 'pct_sources' => pct_sources($pdo),
            $isWrite && $action === 'pct_write' => pct_post($pdo, $payload),
            default => throw new LcndaBadInput('Demande inconnue.'),
        };
        json_response($r);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (PDOException $e) { json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : 'L’enregistrement a échoué.'], 422); }
    catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 400); }
}
