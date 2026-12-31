<?php
declare(strict_types=1);

/**
 * 📄 « Un document » (Listes → 📚 Ranger ce qu'on a trouvé) : les documents que l'app a lus (un livre, un rapport, le travail d'un cousin…),
 * ce qui en a été pris, et le suivi. L'écran : assets/js/heritage-document-lu.js ; la lecture se fait dans la page (rien ne part).
 *
 *   document_lu           un document : son fichier (media_id : un PDF ; textdoc_id : un texte du Traitement de texte), qui l'a fait, l'année,
 *                         la page 1, les noms à y chercher, de qui il parle, son enquête, sa source, les pages vues, l'empreinte du fichier
 *   document_lu_items     ce que tu as décidé pour une proposition : pris (avec le reçu de lib/ranger_dest.php), doute, non, passé ; tes corrections ;
 *                         la suite d'une recherche (demandé, trouvé, rien trouvé) ; ce qui est dans le panier
 *   document_lu_versions  l'état d'avant, quand une nouvelle version du document est suivie (« ↶ Annuler »)
 *
 * Lecture : dlu_list · dlu_get &id= · dlu_same &size=&crc=[&media_id=|&textdoc_id=] · dlu_choices [&q=|&media_id=] · dlu_names · dlu_fiche &id= ·
 *           dlu_people &names=[…] · dlu_check &id=&type_id=&date=&place=[&related=].
 * Une lecture n'écrit rien et ne crée aucune table. Écriture : dlu_write {op}. Une info rangée passe toujours par rgd_apply (sa source, sa
 * page, la phrase exacte) et se reprend par rgd_undo. 🔒 Consultation et invités : lecture seule, vivants et confidentiels masqués.
 */

require_once __DIR__ . '/ranger_dest.php';

const DLU_STATES = ['', 'pris', 'doute', 'non', 'passe'];
const DLU_FOLLOW = ['', 'dem', 'oui', 'non', 'fait', 'afaire'];
/** rangé sur une fiche (le reste va dans une enquête, un courrier, l’histoire d’une commune…) */
const DLU_ON_FICHE = ['info', 'evt', 'acte', 'nom', 'personne', 'lien', 'note', 'image', 'dossier', 'menage'];
const DLU_MAX_ITEMS = 30000;
const DLU_MAX_BATCH = 600;
/** les fichiers de « Documents » que l’écran sait lire : un PDF, ou un texte rangé comme document (Word, LibreOffice, page web…) */
const DLU_READABLE = "(media_type='pdf' OR lower(filename) LIKE '%.docx' OR lower(filename) LIKE '%.odt' OR lower(filename) LIKE '%.rtf' OR lower(filename) LIKE '%.md' OR lower(filename) LIKE '%.txt' OR lower(filename) LIKE '%.html' OR lower(filename) LIKE '%.htm')";

/** ce que tu as dit de ce document, sans rien d'autre que des textes, des nombres et des oui/non */
const DLU_CHOIX = ['cols', 'separes', 'chap', 'qui', 'mis', 'tab', 'neuf'];
function dlu_choix(mixed $v): string
{
    $n = 0; $net = static function (mixed $x, int $prof) use (&$net, &$n): mixed {
        if (++$n > 60000 || $prof > 7) { return null; }
        if (is_array($x)) { $o = []; foreach ($x as $k => $y) { $o[is_int($k) ? $k : rgd_str($k, 600)] = $net($y, $prof + 1); } return $o; }
        return is_bool($x) || is_int($x) || is_float($x) && is_finite($x) ? $x : (is_string($x) ? rgd_str($x, 2000) : null);
    };
    return dlu_json($net(array_intersect_key(is_array($v) ? $v : [], array_flip(DLU_CHOIX)), 0), 1500000);
}
function dlu_choix_out(array $d): ?array
{
    $c = json_decode((string) ($d['choix_json'] ?? ''), true); if (!is_array($c) || !$c) { return null; }
    return dlu_guest() ? array_intersect_key($c, ['cols' => 1, 'separes' => 1, 'chap' => 1]) : $c; // (un invité : la même lecture, jamais les noms)
}

function dlu_ready(PDO $pdo): bool { return db_table_exists($pdo, 'document_lu') && db_table_exists($pdo, 'document_lu_items'); }

function dlu_ensure(PDO $pdo): void
{
    require_once __DIR__ . '/textdocs.php'; textdoc_ready($pdo); // la table que textdoc_id montre doit exister
    $pdo->exec("CREATE TABLE IF NOT EXISTS document_lu (id INTEGER PRIMARY KEY AUTOINCREMENT, media_id INTEGER REFERENCES media(id) ON DELETE SET NULL, textdoc_id INTEGER REFERENCES text_documents(id) ON DELETE SET NULL,
        file_name TEXT NOT NULL DEFAULT '', finger TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', version TEXT NOT NULL DEFAULT '', doc_date TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '', year TEXT NOT NULL DEFAULT '',
        page_one INTEGER NOT NULL DEFAULT 1, names TEXT NOT NULL DEFAULT '', lead_name TEXT, person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL, investigation_id INTEGER REFERENCES investigations(id) ON DELETE SET NULL,
        folder_id INTEGER NOT NULL DEFAULT 0, source_id INTEGER REFERENCES sources(id) ON DELETE SET NULL, unit TEXT NOT NULL DEFAULT 'page', pages INTEGER NOT NULL DEFAULT 0, words INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0,
        seen_json TEXT NOT NULL DEFAULT '[]', pos_json TEXT NOT NULL DEFAULT '', deleted_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    // choix_json : ce que tu as dit de CE document (les colonnes d'une page, les cotes séparées, les chapitres mis de côté, qui est qui)
    if (!in_array('choix_json', $pdo->query('PRAGMA table_info(document_lu)')->fetchAll(PDO::FETCH_COLUMN, 1), true)) { $pdo->exec("ALTER TABLE document_lu ADD COLUMN choix_json TEXT NOT NULL DEFAULT ''"); }
    // person_id : la fiche où l'info est rangée (la fiche supprimée ou fusionnée : la ligne suit toute seule)
    $pdo->exec("CREATE TABLE IF NOT EXISTS document_lu_items (id INTEGER PRIMARY KEY AUTOINCREMENT, doc_id INTEGER NOT NULL REFERENCES document_lu(id) ON DELETE CASCADE, item_key TEXT NOT NULL, kind TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT '',
        dest TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', phrase TEXT NOT NULL DEFAULT '', page TEXT NOT NULL DEFAULT '', file_page INTEGER NOT NULL DEFAULT 0, degree TEXT NOT NULL DEFAULT '', person_id INTEGER REFERENCES persons(id) ON DELETE CASCADE,
        data_json TEXT NOT NULL DEFAULT '', it_json TEXT NOT NULL DEFAULT '', receipt_json TEXT NOT NULL DEFAULT '', follow TEXT NOT NULL DEFAULT '', follow_at TEXT NOT NULL DEFAULT '', taken_at TEXT NOT NULL DEFAULT '', orphan INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(doc_id, item_key))");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_document_lu_items_person ON document_lu_items(person_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS document_lu_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, doc_id INTEGER NOT NULL REFERENCES document_lu(id) ON DELETE CASCADE, doc_json TEXT NOT NULL DEFAULT '', items_json TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
}

/** consultation, ou appareil invité du réseau */
function dlu_guest(): bool
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { return true; }
    return function_exists('lan_device') && lan_device() !== null;
}

/** [id => 1] : les fiches à ne pas montrer à ce lecteur (vivants, confidentielles) */
function dlu_hidden(PDO $pdo): array
{
    if (!dlu_guest()) { return []; }
    require_once __DIR__ . '/diagram_genea.php';
    return array_map(static fn() => 1, dgn_hidden($pdo));
}

/** pour un invité : la chose est dans la base, mais il ne la voit pas (confidentielle, masquée, dans un dossier protégé : lib/visibilite.php et private_events_shadow posent des vues du même nom) */
function dlu_unseen(PDO $pdo, string $t, int $id): bool
{
    if (!$id) { return false; }
    $has = static function (string $from) use ($pdo, $id): bool { $q = $pdo->prepare("SELECT 1 FROM {$from} WHERE id=?"); $q->execute([$id]); $ok = (bool) $q->fetchColumn(); $q->closeCursor(); return $ok; };
    return !$has($t) && $has('main.' . $t);
}

/** un invité ne voit pas ce document : la fiche dont il parle, son fichier ou sa source lui sont cachés, ou le fichier n’est plus là */
function dlu_doc_hidden(PDO $pdo, array $d, array $hid): bool
{
    $pid = (int) $d['person_id']; $mid = (int) $d['media_id']; $tid = (int) $d['textdoc_id'];
    if (($pid && isset($hid[$pid])) || dlu_unseen($pdo, 'media', $mid) || dlu_unseen($pdo, 'sources', (int) $d['source_id'])) { return true; }
    $t = false; if ($tid) { $q = $pdo->prepare('SELECT 1 FROM text_documents WHERE id=?'); $q->execute([$tid]); $t = (bool) $q->fetchColumn(); $q->closeCursor(); }
    return !$t && !($mid && record_exists($pdo, 'media', $mid));
}

/** une info rangée ne sort chez un invité que si l’endroit où elle est se voit : une fiche visible, ou une enquête visible ; et rien de ce qu’elle touche n’est caché (l’autre personne d’un lien, un événement confidentiel…) */
function dlu_guest_sees(PDO $pdo, array $row, array $hid): bool
{
    $rc = json_decode((string) $row['receipt_json'], true); $it = json_decode((string) $row['it_json'], true); if ((string) $row['state'] !== 'pris' || !is_array($rc)) { return false; }
    $who = static fn(mixed $i): bool => !safe_int($i) || (!isset($hid[safe_int($i)]) && person_exists($pdo, safe_int($i)));
    $open = is_array($rc['open'] ?? null) ? $rc['open'] : []; $pid = (int) $row['person_id'];
    if (!$pid && (($open['kind'] ?? '') !== 'investigation' || !record_exists($pdo, 'investigations', safe_int($open['id'] ?? 0)))) { return false; }
    if (!$who($pid) || !$who($rc['person_id'] ?? 0) || !$who($it['person_id'] ?? 0) || !$who($it['related_id'] ?? 0) || dlu_unseen($pdo, 'events', safe_int($rc['event_id'] ?? 0))) { return false; }
    foreach (rgd_done($rc) as $d) {
        $t = (string) ($d['table'] ?? ''); $id = safe_int($d['id'] ?? 0);
        if (in_array($t, ['persons', 'relation', 'living'], true) ? !$who($id) || !$who($d['related'] ?? 0) : in_array($t, ['events', 'notes', 'media_links', 'source_links', 'sources', 'places', 'investigation_items'], true) && dlu_unseen($pdo, $t, $id)) { return false; }
    }
    return true;
}

function dlu_name(array $r): string { return trim(trim((string) ($r['first_name'] ?? '')) . ' ' . trim((string) ($r['last_name'] ?? ''))); }

/* ═════════════ lire ═════════════ */

/** « Mes documents lus » */
function dlu_list(PDO $pdo, array $q): array
{
    if (!dlu_ready($pdo)) { return ['docs' => []]; }
    $hid = dlu_hidden($pdo); $guest = dlu_guest();
    $rows = $pdo->query("SELECT d.*, m.filename AS m_file, m.id AS m_ok, t.id AS t_ok, p.first_name, p.last_name, i.id AS i_ok, i.title AS inv_title FROM document_lu d LEFT JOIN media m ON m.id=d.media_id LEFT JOIN text_documents t ON t.id=d.textdoc_id
        LEFT JOIN persons p ON p.id=d.person_id LEFT JOIN investigations i ON i.id=d.investigation_id WHERE d.deleted_at='' ORDER BY d.updated_at DESC, d.id DESC LIMIT 2000")->fetchAll(PDO::FETCH_ASSOC);
    $n = [];
    foreach ($pdo->query("SELECT doc_id, state, count(*) AS n FROM document_lu_items GROUP BY doc_id, state")->fetchAll(PDO::FETCH_ASSOC) as $r) { $n[(int) $r['doc_id']][(string) $r['state']] = (int) $r['n']; }
    if ($guest) { $n = []; foreach ($pdo->query("SELECT * FROM document_lu_items WHERE state='pris'") as $r) { if (dlu_guest_sees($pdo, $r, $hid)) { $n[(int) $r['doc_id']]['pris'] = ($n[(int) $r['doc_id']]['pris'] ?? 0) + 1; } } }
    $f = []; foreach ($pdo->query("SELECT doc_id, follow, count(*) AS n FROM document_lu_items WHERE follow<>'' GROUP BY doc_id, follow")->fetchAll(PDO::FETCH_ASSOC) as $r) { $f[(int) $r['doc_id']][(string) $r['follow']] = (int) $r['n']; }
    $out = [];
    foreach ($rows as $r) {
        $id = (int) $r['id']; $pid = (int) $r['person_id'];
        if ($guest && dlu_doc_hidden($pdo, $r, $hid)) { continue; }
        $c = $n[$id] ?? [];
        $out[] = ['id' => $id, 'title' => (string) $r['title'], 'version' => (string) $r['version'], 'kind' => (string) $r['kind'], 'author' => (string) $r['author'], 'year' => (string) $r['year'], 'media_id' => (int) $r['media_id'], 'textdoc_id' => (int) $r['textdoc_id'], 'file_name' => (string) $r['file_name'],
            'missing' => !$r['m_ok'] && !$r['t_ok'], 'unit' => (string) $r['unit'], 'pages' => (int) $r['pages'], 'total' => (int) $r['total'], 'counts' => ['pris' => $c['pris'] ?? 0] + ($guest ? [] : ['doute' => $c['doute'] ?? 0, 'non' => $c['non'] ?? 0]), 'follow' => $guest ? [] : ($f[$id] ?? []),
            'person' => $pid ? ['id' => $pid, 'name' => dlu_name($r)] : null, 'investigation' => $r['i_ok'] ? ['id' => (int) $r['investigation_id'], 'title' => (string) $r['inv_title']] : null, 'updated_at' => (string) $r['updated_at']];
    }
    return ['docs' => $out];
}

function dlu_row(PDO $pdo, int $id, bool $alsoDeleted = false): array
{
    $r = false; if ($id && dlu_ready($pdo)) { $q = $pdo->prepare('SELECT * FROM document_lu WHERE id=?' . ($alsoDeleted ? '' : " AND deleted_at=''")); $q->execute([$id]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); }
    if (!$r) { throw new LcndaBadInput(rgd_t('Ce document n’est plus dans « Mes documents lus ».')); }
    return $r;
}

function dlu_item_out(array $r): array
{
    $rc = json_decode((string) $r['receipt_json'], true); $d = json_decode((string) $r['data_json'], true); $it = json_decode((string) $r['it_json'], true);
    return ['key' => (string) $r['item_key'], 'kind' => (string) $r['kind'], 'state' => (string) $r['state'], 'dest' => (string) $r['dest'], 'title' => (string) $r['title'], 'phrase' => (string) $r['phrase'], 'page' => (string) $r['page'], 'file_page' => (int) $r['file_page'], 'degree' => (string) $r['degree'],
        'person_id' => (int) $r['person_id'], 'data' => is_array($d) ? $d : null, 'it' => is_array($it) ? $it : null, 'label' => is_array($rc) ? (string) ($rc['label'] ?? '') : '', 'open' => is_array($rc) ? ($rc['open'] ?? null) : null, 'follow' => (string) $r['follow'], 'taken_at' => (string) $r['taken_at'], 'orphan' => (int) $r['orphan']];
}

/** un document et tout ce que tu y as fait */
function dlu_get(PDO $pdo, array $q): array
{
    $d = dlu_row($pdo, safe_int($q['id'] ?? 0)); $id = (int) $d['id']; $hid = dlu_hidden($pdo); $guest = dlu_guest();
    if ($guest && dlu_doc_hidden($pdo, $d, $hid)) { throw new LcndaBadInput(rgd_t('Ce document n’est plus dans « Mes documents lus ».')); }
    $s = $pdo->prepare('SELECT * FROM document_lu_items WHERE doc_id=? ORDER BY id'); $s->execute([$id]); $items = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if ($guest && !dlu_guest_sees($pdo, $r, $hid)) { continue; }
        $o = dlu_item_out($r); if ($guest) { $o['data'] = null; $o['it'] = null; $o['follow'] = ''; if (($o['open']['kind'] ?? '') !== 'person') { $o['open'] = null; } }
        $items[] = $o;
    }
    $who = []; foreach ($items as $o) { foreach (['person', 'avecP'] as $k) { $i = safe_int($o['data'][$k]['id'] ?? 0); if ($i) { $who[$i] = 1; } } }
    if ($who) { // une fiche choisie, puis supprimée ou fusionnée depuis : elle n'est plus proposée
        $here = []; foreach (array_chunk(array_keys($who), 500) as $c) { $q2 = $pdo->prepare('SELECT id FROM persons WHERE id IN (' . implode(',', array_fill(0, count($c), '?')) . ')'); $q2->execute($c); foreach ($q2->fetchAll(PDO::FETCH_COLUMN) as $i) { $here[(int) $i] = 1; } }
        foreach ($items as &$o) { foreach (['person', 'avecP'] as $k) { $i = safe_int($o['data'][$k]['id'] ?? 0); if ($i && !isset($here[$i])) { unset($o['data'][$k]); } } } unset($o);
    }
    return ['doc' => dlu_doc_out($pdo, $d), 'items' => $items, 'ro' => $guest];
}

function dlu_doc_out(PDO $pdo, array $d): array
{
    $one = static function (string $sql, int $id) use ($pdo): array { if (!$id) { return []; } $s = $pdo->prepare($sql); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); return $r ?: []; };
    $m = $one('SELECT id, filename, title, media_type FROM media WHERE id=?', (int) $d['media_id']); $t = $one('SELECT id, name FROM text_documents WHERE id=?', (int) $d['textdoc_id']);
    $p = $one('SELECT id, first_name, last_name FROM persons WHERE id=?', (int) $d['person_id']); $i = $one('SELECT id, title FROM investigations WHERE id=?', (int) $d['investigation_id']);
    $v = $pdo->prepare('SELECT id, doc_json, created_at FROM document_lu_versions WHERE doc_id=? ORDER BY id DESC LIMIT 20'); $v->execute([(int) $d['id']]);
    $old = array_map(static function (array $r): array { $j = json_decode((string) $r['doc_json'], true) ?: []; return ['id' => (int) $r['id'], 'version' => (string) ($j['version'] ?? ''), 'title' => (string) ($j['title'] ?? ''), 'media_id' => (int) ($j['media_id'] ?? 0), 'at' => (string) $r['created_at']]; }, $v->fetchAll(PDO::FETCH_ASSOC));
    $guest = dlu_guest(); if ($guest) { $old = []; if (!$p) { $d['person_id'] = 0; } if (!$i) { $d['investigation_id'] = 0; } $d['folder_id'] = 0; }
    return ['id' => (int) $d['id'], 'title' => (string) $d['title'], 'version' => (string) $d['version'], 'doc_date' => (string) $d['doc_date'], 'kind' => (string) $d['kind'], 'author' => (string) $d['author'], 'year' => (string) $d['year'], 'page_one' => (int) $d['page_one'], 'names' => (string) $d['names'],
        'lead_name' => $d['lead_name'], 'person_id' => (int) $d['person_id'], 'person' => $p ? ['id' => (int) $p['id'], 'name' => dlu_name($p)] : null, 'investigation_id' => (int) $d['investigation_id'], 'investigation' => $i ? ['id' => (int) $i['id'], 'title' => (string) $i['title']] : null,
        'folder_id' => (int) $d['folder_id'], 'source_id' => (int) $d['source_id'], 'finger' => (string) $d['finger'], 'file_name' => (string) $d['file_name'], 'unit' => (string) $d['unit'], 'pages' => (int) $d['pages'], 'words' => (int) $d['words'], 'total' => (int) $d['total'],
        'seen' => array_map('intval', json_decode((string) $d['seen_json'], true) ?: []), 'pos' => json_decode((string) $d['pos_json'], true) ?: null, 'choix' => dlu_choix_out($d), 'media' => $m ? ['id' => (int) $m['id'], 'file' => (string) $m['filename'], 'title' => (string) $m['title'], 'type' => (string) $m['media_type']] : null,
        'textdoc' => $t ? ['id' => (int) $t['id'], 'name' => (string) $t['name']] : null, 'versions' => $old, 'updated_at' => (string) $d['updated_at']];
}

/** ce fichier est-il déjà dans l'app (même taille, même contenu), ou déjà lu ? */
function dlu_same(PDO $pdo, array $q): array
{
    $mid = safe_int($q['media_id'] ?? 0); $tid = safe_int($q['textdoc_id'] ?? 0); $sid = safe_int($q['source_id'] ?? 0); $size = max(0, safe_int($q['size'] ?? 0)); $crc = strtolower(rgd_str($q['crc'] ?? '', 8)); $crc = preg_match('/^[0-9a-f]{8}$/', $crc) ? $crc : '';
    $ready = dlu_ready($pdo); $guest = dlu_guest(); $out = ['doc_id' => 0, 'media_id' => 0, 'media_title' => ''];
    $doc = static function (string $where, array $args) use ($pdo, $ready): int { if (!$ready) { return 0; } $s = $pdo->prepare("SELECT id FROM document_lu WHERE deleted_at='' AND {$where} ORDER BY updated_at DESC LIMIT 1"); $s->execute($args); $id = (int) $s->fetchColumn(); $s->closeCursor(); return $id; };
    if ($sid) { $out['doc_id'] = $doc('source_id=?', [$sid]); } // « Voir la page » d’une source : le document d’où elle vient
    if ($mid && !$out['doc_id']) { $out['doc_id'] = $doc('media_id=?', [$mid]); }
    if ($tid) { $out['doc_id'] = $doc('textdoc_id=?', [$tid]); }
    if ($size && $crc !== '' && !$guest) {
        if (!$out['doc_id']) { $out['doc_id'] = $doc('finger=?', [$size . '-' . $crc]); }
        foreach ($pdo->query('SELECT id, title, filename FROM media WHERE ' . DLU_READABLE . " AND COALESCE(filename,'')<>''")->fetchAll(PDO::FETCH_ASSOC) as $m) {
            $f = MEDIA_DIR . '/' . basename((string) $m['filename']); if (!is_file($f) || (int) @filesize($f) !== $size) { continue; }
            if (@hash_file('crc32b', $f) === $crc) { $out['media_id'] = (int) $m['id']; $out['media_title'] = (string) $m['title']; if (!$out['doc_id']) { $out['doc_id'] = $doc('media_id=?', [(int) $m['id']]); } break; }
        }
    }
    if ($guest && $out['doc_id'] && dlu_doc_hidden($pdo, dlu_row($pdo, $out['doc_id']), dlu_hidden($pdo))) { $out['doc_id'] = 0; }
    return $out;
}

/** ce que la fiche dit déjà (pour « Déjà sur sa fiche », « Sa fiche dit autre chose ») */
function dlu_fiche(PDO $pdo, array $q): array
{
    $id = safe_int($q['id'] ?? 0); $s = $pdo->prepare('SELECT id, first_name, last_name, gender, living_status, occupation, is_locked FROM persons WHERE id=?'); $s->execute([$id]); $p = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$p || isset(dlu_hidden($pdo)[$id])) { return ['person' => null, 'events' => [], 'names' => [], 'spouses' => [], 'kids' => [], 'parents' => [], 'siblings' => []]; }
    $e = $pdo->prepare("SELECT e.id, t.gedcom_tag AS tag, t.slug, t.label, e.scope, e.date_text AS date, e.year, pl.name AS place, e.title, e.description AS text FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE e.person_id=? OR e.family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?) ORDER BY COALESCE(e.sort_date, e.year), e.id LIMIT 1000"); $e->execute([$id, $id, $id]);
    $n = $pdo->prepare('SELECT first_name, last_name FROM name_variants WHERE person_id=? ORDER BY position, id LIMIT 200'); $n->execute([$id]);
    $ne = "(SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag='BIRT') AS y"; // son année de naissance : pour ne pas confondre deux enfants du même prénom
    $f = $pdo->prepare("SELECT p.id, p.first_name, p.last_name, p.gender, $ne FROM families f JOIN persons p ON p.id=CASE WHEN f.partner1_id=? THEN f.partner2_id ELSE f.partner1_id END WHERE f.partner1_id=? OR f.partner2_id=?"); $f->execute([$id, $id, $id]);
    $k = $pdo->prepare("SELECT DISTINCT p.id, p.first_name, p.last_name, p.gender, $ne FROM family_children c JOIN families f ON f.id=c.family_id JOIN persons p ON p.id=c.child_id WHERE f.partner1_id=? OR f.partner2_id=? LIMIT 100"); $k->execute([$id, $id]);
    $o = $pdo->prepare("SELECT DISTINCT p.id, p.first_name, p.last_name, p.gender, $ne FROM family_children c JOIN families f ON f.id=c.family_id JOIN persons p ON p.id IN (f.partner1_id, f.partner2_id) WHERE c.child_id=? LIMIT 20"); $o->execute([$id]);
    $b = $pdo->prepare("SELECT DISTINCT p.id, p.first_name, p.last_name, p.gender, $ne FROM family_children c JOIN family_children o ON o.family_id=c.family_id AND o.child_id<>c.child_id JOIN persons p ON p.id=o.child_id WHERE c.child_id=? LIMIT 100"); $b->execute([$id]);
    $un = static fn(array $r): array => ['id' => (int) $r['id'], 'name' => dlu_name($r), 'first' => (string) $r['first_name'], 'last' => (string) $r['last_name'], 'gender' => (string) $r['gender'], 'year' => (int) $r['y']];
    $hid = dlu_hidden($pdo); $vus = static fn(PDOStatement $q): array => array_values(array_filter(array_map($un, $q->fetchAll(PDO::FETCH_ASSOC)), static fn($r) => !isset($hid[$r['id']])));
    return ['person' => ['id' => $id, 'name' => dlu_name($p), 'first' => (string) $p['first_name'], 'last' => (string) $p['last_name'], 'gender' => (string) $p['gender'], 'locked' => (int) $p['is_locked'], 'occupation' => (string) $p['occupation']],
        'events' => $e->fetchAll(PDO::FETCH_ASSOC), 'names' => array_map('dlu_name', $n->fetchAll(PDO::FETCH_ASSOC)),
        'spouses' => $vus($f), 'kids' => $vus($k), 'parents' => $vus($o), 'siblings' => $vus($b)];
}

/** des noms du document → les fiches qui portent déjà ce nom (jamais « c'est la même personne » : à toi de dire) */
function dlu_people(PDO $pdo, array $q): array
{
    require_once __DIR__ . '/imports_plus.php';
    $names = json_decode((string) (is_scalar($q['names'] ?? '') ? $q['names'] : ''), true); $names = array_slice(is_array($names) ? $names : [], 0, 200); $folds = [];
    foreach ($names as $n) { if (is_array($n)) { $folds[] = ip_fold(rgd_str($n['last'] ?? '', 120)); } }
    $idx = ip_people_index($pdo, $folds); $hid = dlu_hidden($pdo); $out = [];
    foreach ($names as $k => $n) {
        if (!is_array($n)) { $out[] = []; continue; }
        $c = ip_candidates($idx, rgd_str($n['first'] ?? '', 120), rgd_str($n['last'] ?? '', 120), '', safe_int($n['year'] ?? 0) ?: null, 'any');
        $out[] = array_values(array_map(static fn($x) => ['id' => $x['id'], 'name' => $x['title'], 'years' => $x['years'], 'same' => $x['score'] >= 3], array_filter($c, static fn($x) => !isset($hid[$x['id']]))));
    }
    return ['people' => $out];
}

/** les PDF et les textes déjà dans l'app, pour en lire un (« Un document déjà dans l'app ») ; media_id : un seul fichier */
function dlu_choices(PDO $pdo, array $q): array
{
    $ready = dlu_ready($pdo); $guest = dlu_guest(); $mid = safe_int($q['media_id'] ?? 0); $w = rgd_fold(rgd_str($q['q'] ?? '', 120)); $out = ['media' => [], 'texts' => [], 'more' => false]; $readM = []; $readT = [];
    if ($ready) { foreach ($pdo->query("SELECT media_id, textdoc_id FROM document_lu WHERE deleted_at=''")->fetchAll(PDO::FETCH_ASSOC) as $r) { if ($r['media_id']) { $readM[(int) $r['media_id']] = 1; } if ($r['textdoc_id']) { $readT[(int) $r['textdoc_id']] = 1; } } }
    if ($guest) { $seen = array_column(dlu_list($pdo, [])['docs'], 'media_id'); if (!$mid || !in_array($mid, $seen, true)) { return $out; } } // un invité : seulement le fichier d'un document qu'il voit
    $s = $pdo->prepare("SELECT id, title, filename, thumbnail, media_type, COALESCE(document_title,'') AS dt FROM media WHERE " . DLU_READABLE . " AND COALESCE(filename,'')<>''" . ($mid ? ' AND id=?' : '') . ' ORDER BY id DESC LIMIT 20000'); $s->execute($mid ? [$mid] : []); $L = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) { if ($w === '' || str_contains(rgd_fold($m['title'] . ' ' . $m['dt'] . ' ' . $m['filename']), $w)) { $L[] = $m; } if (count($L) > 60) { $out['more'] = true; break; } }
    $L = array_slice($L, 0, 60); $who = [];
    if ($L && !$guest) { $ids = array_map(static fn($m) => (int) $m['id'], $L); $p = $pdo->prepare("SELECT l.media_id, p.first_name, p.last_name FROM media_links l JOIN persons p ON p.id=l.entity_id WHERE l.entity_type='person' AND l.media_id IN (" . implode(',', array_fill(0, count($ids), '?')) . ') ORDER BY l.position, l.id'); $p->execute($ids); foreach ($p->fetchAll(PDO::FETCH_ASSOC) as $r) { $who[(int) $r['media_id']][] = dlu_name($r); } }
    foreach ($L as $m) { $id = (int) $m['id']; $out['media'][] = ['id' => $id, 'title' => trim((string) $m['title']) !== '' ? (string) $m['title'] : ((string) $m['dt'] !== '' ? (string) $m['dt'] : (string) $m['filename']), 'file' => (string) $m['filename'], 'pdf' => $m['media_type'] === 'pdf' || preg_match('/\.pdf$/i', (string) $m['filename']) === 1, 'thumb' => (string) $m['thumbnail'], 'people' => implode(', ', array_slice($who[$id] ?? [], 0, 3)), 'read' => isset($readM[$id])]; }
    if (!$mid && !$guest && db_table_exists($pdo, 'text_documents')) {
        foreach ($pdo->query("SELECT id, name FROM text_documents WHERE kind='doc' ORDER BY updated_at DESC, id DESC LIMIT 5000")->fetchAll(PDO::FETCH_ASSOC) as $t) { if ($w !== '' && !str_contains(rgd_fold((string) $t['name']), $w)) { continue; } if (count($out['texts']) >= 60) { $out['more'] = true; break; } $out['texts'][] = ['id' => (int) $t['id'], 'name' => (string) $t['name'], 'read' => isset($readT[(int) $t['id']])]; }
    }
    return $out;
}

/** les noms de famille de la base, du plus porté au moins porté : l'écran garde ceux qui sont écrits dans le document */
function dlu_names(PDO $pdo): array
{
    if (dlu_guest()) { return ['names' => []]; }
    return ['names' => $pdo->query("SELECT trim(last_name) FROM persons WHERE trim(COALESCE(last_name,''))<>'' AND COALESCE(outside_genealogy,0)=0 GROUP BY lower(trim(last_name)) ORDER BY count(*) DESC, 1 LIMIT 20000")->fetchAll(PDO::FETCH_COLUMN)];
}

/** la fiche a-t-elle déjà cet événement ? la même règle que pour ranger (rgd_event), sans rien écrire */
function dlu_check(PDO $pdo, array $q): array
{
    $id = safe_int($q['id'] ?? 0); if (!$id || isset(dlu_hidden($pdo)[$id])) { return ['state' => 'new', 'says' => '', 'doc' => '']; }
    return rgd_unique_now($pdo, $id, safe_int($q['type_id'] ?? 0), rgd_str($q['date'] ?? '', 120), rgd_str($q['place'] ?? '', 200), safe_int($q['related'] ?? 0));
}

/* ═════════════ écrire ═════════════ */

function dlu_json(mixed $v, int $max): string
{
    if (!is_array($v) || !$v) { return ''; }
    $j = (string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    if (strlen($j) > $max) { throw new LcndaBadInput(rgd_t('Ce passage est trop long : prends un morceau plus court.')); }
    return $j;
}

/** les champs d'un document envoyés par la page, bornés */
function dlu_fields(PDO $pdo, array $d): array
{
    $o = [];
    foreach (['title' => 500, 'version' => 40, 'doc_date' => 80, 'author' => 300, 'year' => 40, 'file_name' => 300, 'lead_name' => 200] as $k => $n) { if (array_key_exists($k, $d)) { $o[$k] = $k === 'lead_name' && $d[$k] === null ? null : rgd_str($d[$k], $n); } }
    if (array_key_exists('names', $d)) { $o['names'] = rgd_long($d['names'], 4000); }
    if (array_key_exists('kind', $d)) { $o['kind'] = in_array($d['kind'], RGD_KINDS, true) ? $d['kind'] : ''; }
    if (array_key_exists('unit', $d)) { $o['unit'] = $d['unit'] === 'partie' ? 'partie' : 'page'; }
    foreach (['page_one' => [1, 5000], 'pages' => [0, 100000], 'words' => [0, 100000000], 'total' => [0, 1000000], 'folder_id' => [0, PHP_INT_MAX]] as $k => [$a, $b]) { if (array_key_exists($k, $d)) { $o[$k] = min($b, max($a, safe_int($d[$k]))); } }
    foreach (['person_id' => 'persons', 'investigation_id' => 'investigations', 'media_id' => 'media'] as $k => $t) { if (array_key_exists($k, $d)) { $v = safe_int($d[$k]); if ($v && !record_exists($pdo, $t, $v)) { throw new LcndaBadInput(rgd_t($k === 'person_id' ? 'Cette fiche n’existe plus : choisis-en une autre.' : ($k === 'media_id' ? 'Ce fichier n’est plus dans l’app.' : 'Cette enquête n’existe plus : choisis-en une autre.'))); } $o[$k] = $v ?: null; } }
    if (array_key_exists('textdoc_id', $d)) { $v = safe_int($d['textdoc_id']); if ($v) { $q = $pdo->prepare('SELECT 1 FROM text_documents WHERE id=?'); $q->execute([$v]); if (!$q->fetchColumn()) { throw new LcndaBadInput(rgd_t('Ce fichier n’est plus dans l’app.')); } } $o['textdoc_id'] = $v ?: null; }
    if (array_key_exists('finger', $d)) { $o['finger'] = preg_match('/^\d{1,15}-[0-9a-f]{8}$/', (string) (is_scalar($d['finger']) ? $d['finger'] : '')) ? (string) $d['finger'] : ''; }
    if (array_key_exists('seen', $d)) { $o['seen_json'] = json_encode(array_slice(array_values(array_unique(array_filter(array_map('intval', is_array($d['seen']) ? $d['seen'] : []), static fn($n) => $n > 0 && $n <= 100000))), 0, 100000)); }
    if (array_key_exists('pos', $d)) { $p = is_array($d['pos']) ? $d['pos'] : []; $o['pos_json'] = json_encode(['step' => min(6, max(1, safe_int($p['step'] ?? 1))), 'page' => min(100000, max(1, safe_int($p['page'] ?? 1))), 'list' => rgd_str($p['list'] ?? '', 20), 'key' => rgd_str($p['key'] ?? '', 600), 'ch' => rgd_str($p['ch'] ?? '', 120)], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE); }
    if (array_key_exists('choix', $d)) { $o['choix_json'] = dlu_choix($d['choix']); }
    return $o;
}

function dlu_update(PDO $pdo, int $id, array $f): void
{
    if (!$f) { return; }
    $pdo->prepare('UPDATE document_lu SET ' . implode(',', array_map(static fn($k) => "$k=?", array_keys($f))) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...array_values($f), $id]);
}

/** la source du document, telle que lib/ranger_dest.php la veut */
function dlu_src(array $d): array
{
    return ['source_id' => (int) $d['source_id'], 'title' => (string) $d['title'], 'version' => (string) $d['version'], 'author' => (string) $d['author'], 'year' => (string) $d['year'] !== '' ? (string) $d['year'] : (string) $d['doc_date'], 'kind' => (string) $d['kind'], 'media_id' => (int) $d['media_id']];
}

/** créer (ou retrouver) la source du document, et la garder à jour quand tu corriges qui l'a fait, le titre ou l'année */
function dlu_source(PDO $pdo, array $d): int
{
    $s = rgd_src(dlu_src($d)); $R = ['done' => []]; if ($s['title'] === '') { return 0; }
    $id = rgd_source($pdo, $s, $R);
    if ($id && $id !== (int) $d['source_id']) { $pdo->prepare('UPDATE document_lu SET source_id=? WHERE id=?')->execute([$id, (int) $d['id']]); }
    return $id;
}

/** le document tient-il toujours à cette source ? (rgd_free_made ne l'enlève pas tant qu'un document lu s'en sert) */
function dlu_source_used(PDO $pdo, int $source): bool
{
    if (!dlu_ready($pdo)) { return false; }
    $q = $pdo->prepare("SELECT 1 FROM document_lu WHERE source_id=? AND deleted_at='' LIMIT 1"); $q->execute([$source]); $ok = (bool) $q->fetchColumn(); $q->closeCursor();
    return $ok;
}

function dlu_item_row(PDO $pdo, int $doc, string $key): array
{
    $q = $pdo->prepare('SELECT * FROM document_lu_items WHERE doc_id=? AND item_key=?'); $q->execute([$doc, $key]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor();
    return $r ?: [];
}

/** écrire une ligne (créée au premier geste) */
function dlu_item_set(PDO $pdo, int $doc, string $key, array $f): void
{
    $row = dlu_item_row($pdo, $doc, $key);
    if (!$row) {
        $q = $pdo->prepare('SELECT count(*) FROM document_lu_items WHERE doc_id=?'); $q->execute([$doc]); if ((int) $q->fetchColumn() >= DLU_MAX_ITEMS) { throw new LcndaBadInput(rgd_t('Ce document a trop de lignes suivies.')); } $q->closeCursor();
        $pdo->prepare('INSERT INTO document_lu_items(doc_id, item_key) VALUES(?,?)')->execute([$doc, $key]);
    }
    if ($f) { $pdo->prepare('UPDATE document_lu_items SET ' . implode(',', array_map(static fn($k) => "$k=?", array_keys($f))) . ', updated_at=CURRENT_TIMESTAMP WHERE doc_id=? AND item_key=?')->execute([...array_values($f), $doc, $key]); }
}

/** ce que la page dit d'une proposition (pour l'afficher plus tard sans relire le document) */
function dlu_item_fields(array $x): array
{
    $o = [];
    foreach (['kind' => 20, 'title' => 600, 'page' => 60] as $k => $n) { if (array_key_exists($k, $x)) { $o[$k] = rgd_str($x[$k], $n); } }
    if (array_key_exists('phrase', $x)) { $o['phrase'] = rgd_long($x['phrase'], 3000); }
    if (array_key_exists('file_page', $x)) { $o['file_page'] = min(100000, max(0, safe_int($x['file_page']))); }
    if (array_key_exists('degree', $x)) { $o['degree'] = in_array($x['degree'], RGD_DEGREES, true) ? $x['degree'] : ''; }
    if (array_key_exists('data', $x)) { $o['data_json'] = dlu_json($x['data'], 200000); }
    return $o;
}

function dlu_key(mixed $v): string { $k = rgd_str($v, 600); if ($k === '') { throw new LcndaBadInput(rgd_t('Demande incomplète.')); } return $k; }

/** reprendre une info rangée. $out : gone (les fiches qu'elle avait créées et qui partent avec elle : la page les oublie aussi), left (la fiche qu'elle avait créée reste : d'autres infos y sont),
 *  also (la même chose prise une deuxième fois dans ce document, « C’était déjà rangé » : il n'en reste rien, elle redevient à voir), kept (tu l'as changée toi-même depuis : elle reste
 *  rangée, entière). Rend false quand elle reste. */
function dlu_unfile(PDO $pdo, array $row, array &$out): bool
{
    $rc = json_decode((string) ($row['receipt_json'] ?? ''), true); if (!is_array($rc)) { return true; }
    if (rgd_undo($pdo, $rc)) { $out['kept'][] = dlu_item_out($row); return false; }
    $E = []; foreach (rgd_done($rc) as $d) { // un mariage qu’une autre info a rangé, ou cite encore : le couple s’en ira avec elle
        if (($d['table'] ?? '') === 'events' && !isset($d['was'])) { $E[] = safe_int($d['id'] ?? 0); }
        if (($d['table'] ?? '') === 'relation' && ($d['type'] ?? '') === 'spouse' && ($f = (int) couple_family_id($pdo, safe_int($d['id'] ?? 0), safe_int($d['related'] ?? 0)))) { $q = $pdo->prepare('SELECT id FROM events WHERE family_id=? ORDER BY id LIMIT 20'); $q->execute([$f]); array_push($E, ...array_map('intval', $q->fetchAll(PDO::FETCH_COLUMN))); }
    }
    foreach (array_unique($E) as $e) {
        if (!$e || !record_exists($pdo, 'events', $e)) { continue; }
        $q = $pdo->prepare("SELECT id, receipt_json FROM document_lu_items WHERE doc_id=? AND state='pris' AND id<>? AND receipt_json LIKE ? ORDER BY id"); $q->execute([(int) $row['doc_id'], (int) $row['id'], '%"table":"events","id":' . $e . '%']);
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { $x = json_decode((string) $r['receipt_json'], true); if (!is_array($x) || !array_filter(rgd_done($x), static fn($z) => ($z['table'] ?? '') === 'events' && safe_int($z['id'] ?? 0) === $e)) { continue; } if (rgd_hand($pdo, $rc, $x)) { $pdo->prepare('UPDATE document_lu_items SET receipt_json=? WHERE id=?')->execute([dlu_json($x, 400000), (int) $r['id']]); } break; }
    }
    dlu_gone($pdo, $rc, $out['gone']); foreach (rgd_done($rc) as $d) { if (($d['table'] ?? '') === 'persons' && !empty($d['new']) && person_exists($pdo, safe_int($d['id'] ?? 0))) { $out['left'][] = safe_int($d['id']); } }
    if (empty($rc['already'])) {
        $q = $pdo->prepare("SELECT item_key, receipt_json FROM document_lu_items WHERE doc_id=? AND state='pris' AND id<>? AND receipt_json LIKE '%\"already\":true%'"); $q->execute([(int) $row['doc_id'], (int) $row['id']]);
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $x = json_decode((string) $r['receipt_json'], true); if (!is_array($x) || ($x['label'] ?? '') !== ($rc['label'] ?? '') || (int) ($x['person_id'] ?? 0) !== (int) ($rc['person_id'] ?? 0)) { continue; }
            dlu_item_set($pdo, (int) $row['doc_id'], (string) $r['item_key'], ['state' => '', 'receipt_json' => '', 'person_id' => null, 'taken_at' => '']); $out['also'][] = (string) $r['item_key'];
        }
    }
    return true;
}

/** le document quitte une enquête : son fichier en sort aussi, sauf si une info prise dedans y est rangée ou si tu as annoté ce fichier là-bas */
function dlu_leave_investigation(PDO $pdo, int $doc, int $inv, int $media): void
{
    $q = $pdo->prepare("SELECT receipt_json FROM document_lu_items WHERE doc_id=? AND state='pris' AND receipt_json LIKE '%investigation%'"); $q->execute([$doc]);
    foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $j) { $o = json_decode((string) $j, true)['open'] ?? null; if (is_array($o) && ($o['kind'] ?? '') === 'investigation' && safe_int($o['id'] ?? 0) === $inv) { return; } }
    $q = $pdo->prepare('SELECT id FROM investigation_media WHERE investigation_id=? AND media_id=?'); $q->execute([$inv, $media]); $lid = (int) $q->fetchColumn(); $q->closeCursor();
    if ($lid && rgd_mine($pdo, 'investigation_media', $lid)) { unlink_investigation_media($pdo, ['id' => $lid]); rgd_forget($pdo, [['investigation_media', $lid]]); }
}

/** la phrase dite quand on ne touche pas à une info que tu as changée : là-bas, sur la fiche, ou ailleurs */
function dlu_changed(array $receipt): string
{
    return in_array($receipt['dest'] ?? '', DLU_ON_FICHE, true) ? rgd_t('Tu as changé cette info sur la fiche depuis : corrige-la là-bas.') : rgd_t('Tu as changé cette info toi-même depuis : corrige-la là où elle est rangée.');
}

function dlu_gone(PDO $pdo, array $rc, array &$gone): void
{
    foreach (is_array($rc['done'] ?? null) ? $rc['done'] : [] as $d) { $i = safe_int($d['id'] ?? 0); if (($d['table'] ?? '') === 'persons' && !isset($d['was']) && $i && !in_array($i, $gone, true) && !person_exists($pdo, $i)) { $gone[] = $i; } }
}

/** ranger une ou plusieurs infos ; déjà rangée : l'ancienne est d'abord reprise (💾 Enregistrer). Une seule : le refus est dit ; plusieurs : ce qui passe est rangé, le reste est expliqué. */
function dlu_take(PDO $pdo, array $doc, array $items): array
{
    $id = (int) $doc['id']; $ok = []; $bad = []; $gone = []; $one = count($items) === 1; $n = 0;
    foreach (array_slice($items, 0, DLU_MAX_BATCH) as $x) {
        if (!is_array($x)) { continue; } $key = dlu_key($x['key'] ?? ''); $it = is_array($x['it'] ?? null) ? $x['it'] : []; $f = dlu_item_fields($x); $was = null; $sp = 'dlu' . (++$n);
        $pdo->exec("SAVEPOINT {$sp}");
        try {
            $row = dlu_item_row($pdo, $id, $key); $was = $row && $row['state'] === 'pris' ? dlu_item_out($row) : null; $old = $was ? json_decode((string) $row['receipt_json'], true) : null; $old = is_array($old) ? $old : null;
            unset($it['receipt'], $it['again']); $it['doc'] = $id; $it += ['page' => $f['page'] ?? '', 'file_page' => $f['file_page'] ?? 0, 'quote' => $f['phrase'] ?? '', 'degree' => $f['degree'] ?? ''];
            $itJson = dlu_json($it, 100000);
            if ($old && rgd_undo($pdo, $old, false)) { throw new LcndaBadInput(dlu_changed($old)); } // tu l’as changée toi-même depuis : jamais une deuxième à côté
            if ($old) { $it = rgd_again($pdo, $old, (array) ($was['it'] ?? []), $it); } // 💾 corrigée : l’ancienne est retirée, la fiche qu’elle avait créée reste la même
            $R = rgd_apply($pdo, $it, dlu_src($doc));
            if ($old) { rgd_hand($pdo, $old, $R); rgd_free_made($pdo, $old); dlu_gone($pdo, $old, $gone); } // ce que l’ancienne avait créé et qui ne sert plus
            if (!empty($R['source_id']) && (int) $R['source_id'] !== (int) $doc['source_id']) { $doc['source_id'] = (int) $R['source_id']; $pdo->prepare('UPDATE document_lu SET source_id=? WHERE id=?')->execute([$doc['source_id'], $id]); }
            $onFiche = in_array($R['dest'], DLU_ON_FICHE, true);
            dlu_item_set($pdo, $id, $key, $f + ['state' => 'pris', 'dest' => $R['dest'], 'person_id' => $onFiche && $R['person_id'] ? $R['person_id'] : null, 'receipt_json' => dlu_json($R, 400000), 'it_json' => $itJson, 'taken_at' => $was['taken_at'] ?? date('Y-m-d H:i:s'), 'orphan' => 0]);
            $pdo->exec("RELEASE {$sp}");
            $ok[] = ['key' => $key, 'label' => $R['label'], 'open' => $R['open'], 'person_id' => $R['person_id'], 'related_id' => (int) ($R['related_id'] ?? 0), 'dest' => $R['dest'], 'already' => !empty($R['already']), 'was' => $was];
        } catch (LcndaBadInput | RuntimeException $e) {
            if ($e instanceof PDOException) { throw $e; }
            $pdo->exec("ROLLBACK TO {$sp}"); $pdo->exec("RELEASE {$sp}");
            if ($one) { throw $e instanceof LcndaBadInput ? $e : new LcndaBadInput($e->getMessage()); }
            $bad[] = ['key' => $key, 'title' => rgd_short($f['title'] ?? $key, 80), 'error' => $e->getMessage(), 'still' => !empty($was)]; // still : elle reste rangée comme avant
        }
    }
    return ['taken' => $ok, 'refused' => $bad, 'gone' => $gone, 'source_id' => (int) $doc['source_id']];
}

function dlu_write(PDO $pdo, array $d): array
{
    dlu_ensure($pdo); $op = (string) (is_scalar($d['op'] ?? '') ? ($d['op'] ?? '') : ''); $id = safe_int($d['id'] ?? 0);
    switch ($op) {
        case 'open': { // un document choisi : sa ligne (la même s'il a déjà été lu), et sa source (le fichier envoyé s'y accroche)
            $f = dlu_fields($pdo, $d); $row = false;
            foreach ([['media_id', $f['media_id'] ?? null], ['textdoc_id', $f['textdoc_id'] ?? null], ['finger', ($f['finger'] ?? '') !== '' ? $f['finger'] : null]] as [$k, $v]) {
                if ($row || !$v) { continue; } $q = $pdo->prepare("SELECT * FROM document_lu WHERE {$k}=? AND deleted_at='' ORDER BY updated_at DESC LIMIT 1"); $q->execute([$v]); $row = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor();
            }
            $new = !$row;
            if ($new) {
                if (($f['title'] ?? '') === '') { $f['title'] = rgd_t('Document sans titre'); }
                $pdo->prepare('INSERT INTO document_lu(title) VALUES(?)')->execute([$f['title']]); $id = (int) $pdo->lastInsertId(); dlu_update($pdo, $id, $f);
            } else { // déjà lu : le fichier manquait peut-être ; ce que tu as dit de lui ne change pas
                $id = (int) $row['id']; $set = array_filter(['media_id' => $row['media_id'] ? null : ($f['media_id'] ?? null), 'textdoc_id' => $row['textdoc_id'] ? null : ($f['textdoc_id'] ?? null), 'finger' => $row['finger'] === '' ? ($f['finger'] ?? null) : null]); dlu_update($pdo, $id, $set);
            }
            $doc = dlu_row($pdo, $id); if (!empty($d['source'])) { dlu_source($pdo, $doc); $doc = dlu_row($pdo, $id); }
            return ['id' => $id, 'new' => $new, 'source_id' => (int) $doc['source_id'], 'doc' => dlu_doc_out($pdo, $doc)];
        }
        case 'save': { // ce que tu dis du document (qui l'a fait, la page 1, l'enquête…), les pages vues, où tu en es
            $doc = dlu_row($pdo, $id); $f = dlu_fields($pdo, $d); dlu_update($pdo, $id, $f); $new = dlu_row($pdo, $id);
            if ((int) $new['source_id'] && record_exists($pdo, 'sources', (int) $new['source_id'])) {
                if (array_intersect(['title', 'author', 'year', 'kind'], array_keys($f)) && rgd_is_made($pdo, 'source', (int) $new['source_id'])) {
                    $s = rgd_src(dlu_src($new)); if ($s['title'] !== '') { $pdo->prepare('UPDATE sources SET title=?, author=?, publication=?, source_type=? WHERE id=?')->execute([$s['title'], $s['author'], $s['year'], ['livre' => 'book', 'gens' => 'testimony'][$s['kind']] ?? 'other', (int) $new['source_id']]); }
                }
                if (!empty($f['media_id'])) { $R = ['done' => []]; rgd_media_link($pdo, (int) $f['media_id'], 'source', (int) $new['source_id'], $R); }
            }
            $was = (int) $doc['investigation_id']; if ($was && $was !== (int) $new['investigation_id'] && (int) $new['media_id']) { dlu_leave_investigation($pdo, $id, $was, (int) $new['media_id']); }
            if (!empty($f['investigation_id']) && (int) $doc['investigation_id'] !== (int) $f['investigation_id'] && (int) $new['media_id']) { $R = ['done' => []]; rgd_inv_media($pdo, (int) $f['investigation_id'], (int) $new['media_id'], $R); } // le document est dans l'enquête
            return ['id' => $id, 'doc' => dlu_doc_out($pdo, dlu_row($pdo, $id))];
        }
        case 'mark': { // doute, laissé de côté, passé, tes corrections, le panier, la suite d'une recherche : rien n'est rangé
            dlu_row($pdo, $id); $n = 0; $u = ['gone' => [], 'kept' => [], 'left' => [], 'also' => []];
            foreach (array_slice(is_array($d['items'] ?? null) ? $d['items'] : [], 0, 5000) as $x) {
                if (!is_array($x)) { continue; } $key = dlu_key($x['key'] ?? ''); $row = dlu_item_row($pdo, $id, $key); $f = dlu_item_fields($x);
                if (array_key_exists('state', $x)) { $st = in_array($x['state'], DLU_STATES, true) ? (string) $x['state'] : ''; if ($st === 'pris') { throw new LcndaBadInput(rgd_t('Demande incomplète.')); } if ($row && $row['state'] === 'pris') { if (!dlu_unfile($pdo, $row, $u)) { continue; } $f += ['receipt_json' => '', 'person_id' => null, 'taken_at' => '']; } $f['state'] = $st; }
                if (array_key_exists('dest', $x)) { $f['dest'] = rgd_str($x['dest'], 20); }
                if (array_key_exists('follow', $x)) { $f['follow'] = in_array($x['follow'], DLU_FOLLOW, true) ? (string) $x['follow'] : ''; $f['follow_at'] = $f['follow'] === '' ? '' : date('Y-m-d H:i:s'); }
                dlu_item_set($pdo, $id, $key, $f); $n++;
            }
            $pdo->prepare('UPDATE document_lu SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$id]);
            return ['id' => $id, 'marked' => $n, 'gone' => $u['gone'], 'kept' => $u['kept'], 'also' => $u['also']];
        }
        case 'take': { $doc = dlu_row($pdo, $id); $r = dlu_take($pdo, $doc, is_array($d['items'] ?? null) ? $d['items'] : []); $pdo->prepare('UPDATE document_lu SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$id]); return ['id' => $id] + $r; }
        case 'untake': { // ✕ Reprendre : ce que ces infos avaient écrit est retiré, exactement ; les propositions restent dans la liste
            dlu_row($pdo, $id); $out = []; $u = ['gone' => [], 'kept' => [], 'left' => [], 'also' => []];
            $K = []; foreach (array_slice(is_array($d['keys'] ?? null) ? $d['keys'] : [], 0, DLU_MAX_BATCH) as $i => $k) { $key = dlu_key($k); $row = dlu_item_row($pdo, $id, $key); if ($row && $row['state'] === 'pris') { $K[$key] = [(string) $row['taken_at'], $i]; } }
            uasort($K, static fn($a, $b) => strcmp($b[0], $a[0]) ?: $b[1] <=> $a[1]); // la dernière rangée est reprise la première : une info qui se sert d’une autre part avant elle
            foreach (array_keys($K) as $key) {
                $key = (string) $key; $row = dlu_item_row($pdo, $id, $key); if (!$row || $row['state'] !== 'pris') { continue; }
                if (!dlu_unfile($pdo, $row, $u)) { continue; } $out[] = dlu_item_out($row); dlu_item_set($pdo, $id, $key, ['state' => '', 'receipt_json' => '', 'person_id' => null, 'taken_at' => '']);
            }
            $pdo->prepare('UPDATE document_lu SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$id]);
            return ['id' => $id, 'items' => $out, 'gone' => $u['gone'], 'kept' => $u['kept'], 'also' => $u['also'], 'left' => array_values(array_filter(array_unique($u['left']), static fn($i) => person_exists($pdo, $i)))];
        }
        case 'delete': // oublier un document : ce qui a été rangé reste dans l'app, le fichier reste dans Documents
            dlu_row($pdo, $id); $pdo->prepare('UPDATE document_lu SET deleted_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$id]);
            $pdo->exec("DELETE FROM document_lu WHERE deleted_at<>'' AND deleted_at<datetime('now','-30 days')");
            return ['id' => $id];
        case 'restore': dlu_row($pdo, $id, true); $pdo->prepare("UPDATE document_lu SET deleted_at='' WHERE id=?")->execute([$id]); return ['id' => $id];
        case 'version': return dlu_version($pdo, dlu_row($pdo, $id), $d);
        case 'version_back': return dlu_version_back($pdo, dlu_row($pdo, $id));
        default: throw new LcndaBadInput(rgd_t('Demande inconnue.'));
    }
}

/** suivre une nouvelle version : le nouveau fichier, tes décisions reportées sur les mêmes propositions, ce qui a changé signalé */
/** « N’est plus dans la version 3 du document. », écrit (ou enlevé) sous les sources qu’une info avait laissées ; jamais là où tu as changé la note toi-même. $list = [[source_links.id, le texte ajouté]…] */
function dlu_mention(PDO $pdo, mixed $list, bool $on): void
{
    $get = $pdo->prepare('SELECT note FROM source_links WHERE id=?'); $set = $pdo->prepare('UPDATE source_links SET note=? WHERE id=?');
    foreach (is_array($list) ? array_slice($list, 0, 500) : [] as $g) {
        $id = safe_int($g[0] ?? 0); $t = is_string($g[1] ?? null) ? $g[1] : ''; if (!$id || $t === '') { continue; }
        $get->execute([$id]); $n = $get->fetchColumn(); $get->closeCursor(); if ($n === false) { continue; } $n = (string) $n; $mine = rgd_mine($pdo, 'source_links', $id);
        if ($on ? $mine !== true : !str_ends_with($n, $t)) { continue; }
        $set->execute([$on ? $n . $t : substr($n, 0, -strlen($t)), $id]); if ($mine) { rgd_sign($pdo, 'source_links', $id); }
    }
}
/** les sources laissées par une info, et ce qu’il faut ajouter à leur note */
function dlu_mentions(PDO $pdo, string $receipt, string $say): array
{
    $q = $pdo->prepare('SELECT note FROM source_links WHERE id=?'); $out = [];
    foreach (rgd_done(json_decode($receipt, true) ?: []) as $r) {
        if (($r['table'] ?? '') !== 'source_links' || rgd_mine($pdo, 'source_links', (int) ($r['id'] ?? 0)) !== true) { continue; }
        $q->execute([(int) $r['id']]); $n = $q->fetchColumn(); $q->closeCursor(); if ($n !== false) { $out[] = [(int) $r['id'], ((string) $n === '' ? '' : ' ') . $say]; }
    }
    return $out;
}
function dlu_version(PDO $pdo, array $doc, array $d): array
{
    $id = (int) $doc['id']; $f = dlu_fields($pdo, $d); $s = $pdo->prepare('SELECT * FROM document_lu_items WHERE doc_id=?'); $s->execute([$id]); $rows = []; foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $rows[(string) $r['item_key']] = $r; }
    $pdo->prepare('INSERT INTO document_lu_versions(doc_id, doc_json, items_json) VALUES(?,?,?)')->execute([$id, (string) json_encode($doc, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), (string) json_encode(array_values($rows), JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE)]);
    $pdo->prepare('DELETE FROM document_lu_versions WHERE doc_id=? AND id NOT IN (SELECT id FROM document_lu_versions WHERE doc_id=? ORDER BY id DESC LIMIT 10)')->execute([$id, $id]);
    $moves = []; foreach (array_slice(is_array($d['moves'] ?? null) ? $d['moves'] : [], 0, DLU_MAX_ITEMS) as $m) { if (is_array($m)) { $from = rgd_str($m['from'] ?? '', 600); $to = rgd_str($m['to'] ?? '', 600); if ($from !== '' && $to !== '' && isset($rows[$from])) { $moves[$from] = [$to, !empty($m['maj'])]; } } }
    $pdo->prepare("UPDATE document_lu_items SET item_key='~' || id WHERE doc_id=?")->execute([$id]); $used = []; $kept = 0; $orph = 0;
    $v7 = trim((string) ($f['version'] ?? '')); $say = $v7 !== '' ? rgd_t('N’est plus dans la version {v} du document.', ['v' => $v7]) : rgd_t('N’est plus dans la nouvelle version du document.');
    $set = $pdo->prepare('UPDATE document_lu_items SET item_key=?, state=?, orphan=?, data_json=? WHERE id=?'); $del = $pdo->prepare('DELETE FROM document_lu_items WHERE id=?');
    foreach ($rows as $key => $r) {
        $taken = $r['state'] === 'pris'; [$to, $maj] = $moves[$key] ?? ['', false];
        if ($to !== '' && !isset($used[$to])) {
            $used[$to] = 1; $dj = json_decode((string) $r['data_json'], true) ?: []; unset($dj['maj']); if ($maj && $taken) { $dj['maj'] = 1; } if (isset($dj['gone'])) { dlu_mention($pdo, $dj['gone'], false); unset($dj['gone']); }
            $set->execute([$to, $maj && !$taken ? '' : (string) $r['state'], 0, $dj ? dlu_json($dj, 400000) : '', (int) $r['id']]); $kept++; continue;
        }
        if ($taken || $r['follow'] !== '') { $k = isset($used[$key]) || isset($moves[$key]) ? $key . '|ancien' . $r['id'] : $key; $used[$k] = 1; $dj = json_decode((string) $r['data_json'], true) ?: []; if ($taken && empty($dj['gone']) && ($g = dlu_mentions($pdo, (string) $r['receipt_json'], $say))) { dlu_mention($pdo, $g, true); $dj['gone'] = $g; } $set->execute([mb_substr($k, 0, 620), (string) $r['state'], 1, $dj ? dlu_json($dj, 400000) : '', (int) $r['id']]); $orph++; }
        else { $del->execute([(int) $r['id']]); }
    }
    dlu_update($pdo, $id, ['media_id' => $f['media_id'] ?? null, 'textdoc_id' => $f['textdoc_id'] ?? null, 'seen_json' => '[]', 'pos_json' => '', 'choix_json' => dlu_choix(array_diff_key(json_decode((string) ($doc['choix_json'] ?? ''), true) ?: [], ['cols' => 1, 'neuf' => 1]) + (is_array($d['neuf'] ?? null) ? ['neuf' => $d['neuf']] : []))] + array_intersect_key($f, array_flip(['finger', 'file_name', 'title', 'version', 'doc_date', 'unit', 'pages', 'words', 'total'])));
    $new = dlu_row($pdo, $id); if ((int) $new['source_id'] && (int) $new['media_id']) { $R = ['done' => []]; rgd_media_link($pdo, (int) $new['media_id'], 'source', (int) $new['source_id'], $R); }
    return ['id' => $id, 'kept' => $kept, 'orphans' => $orph] + dlu_get($pdo, ['id' => $id]);
}

/** ↶ revenir à la version d'avant (seulement si rien n'a été rangé ou repris depuis) */
function dlu_version_back(PDO $pdo, array $doc): array
{
    $id = (int) $doc['id']; $q = $pdo->prepare('SELECT * FROM document_lu_versions WHERE doc_id=? ORDER BY id DESC LIMIT 1'); $q->execute([$id]); $v = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); if (!$v) { throw new LcndaBadInput(rgd_t('Il n’y a pas de version d’avant.')); }
    $rows = json_decode((string) $v['items_json'], true) ?: []; $was = json_decode((string) $v['doc_json'], true) ?: [];
    // les mêmes infos sont rangées, telles quelles ? Une info mise à jour puis reprise (« ↶ ») a un nouveau reçu pour le même contenu : c'est lui qui reste
    $pris = static fn(array $l): array => array_column(array_filter($l, static fn($r) => $r['state'] === 'pris'), null, 'id'); $s = $pdo->prepare('SELECT id, state, person_id, it_json, receipt_json FROM document_lu_items WHERE doc_id=?'); $s->execute([$id]); $now = $pris($s->fetchAll(PDO::FETCH_ASSOC)); $then = $pris($rows);
    $same = count($now) === count($then); foreach ($then as $k => $r) { $z = $now[$k] ?? null; $same = $same && $z && ((string) $z['receipt_json'] === (string) $r['receipt_json'] || (string) $z['it_json'] !== '' && (string) $z['it_json'] === (string) $r['it_json']); }
    if (!$same) { throw new LcndaBadInput(rgd_t('Tu as rangé ou repris des infos depuis : reste sur cette version, ou reprends-les d’abord.')); }
    $q = $pdo->prepare("SELECT data_json FROM document_lu_items WHERE doc_id=? AND data_json LIKE '%\"gone\"%'"); $q->execute([$id]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $j) { dlu_mention($pdo, json_decode((string) $j, true)['gone'] ?? null, false); }
    $pdo->prepare('DELETE FROM document_lu_items WHERE doc_id=?')->execute([$id]);
    foreach ($rows as $r) { if ($r['state'] === 'pris') { $r['receipt_json'] = $now[$r['id']]['receipt_json']; $r['person_id'] = $now[$r['id']]['person_id']; } $g = json_decode((string) ($r['data_json'] ?? ''), true); if (is_array($g) && isset($g['gone'])) { dlu_mention($pdo, $g['gone'], true); } $r = array_intersect_key($r, array_flip(['id', 'doc_id', 'item_key', 'kind', 'state', 'dest', 'title', 'phrase', 'page', 'file_page', 'degree', 'person_id', 'data_json', 'it_json', 'receipt_json', 'follow', 'follow_at', 'taken_at', 'orphan', 'created_at', 'updated_at'])); if (!empty($r['person_id']) && !person_exists($pdo, (int) $r['person_id'])) { continue; } $pdo->prepare('INSERT INTO document_lu_items(' . implode(',', array_keys($r)) . ') VALUES(' . implode(',', array_fill(0, count($r), '?')) . ')')->execute(array_values($r)); }
    $f = array_intersect_key($was, array_flip(['media_id', 'textdoc_id', 'finger', 'file_name', 'title', 'version', 'doc_date', 'unit', 'pages', 'words', 'total', 'seen_json', 'pos_json', 'choix_json']));
    if (!empty($f['media_id']) && !record_exists($pdo, 'media', (int) $f['media_id'])) { $f['media_id'] = null; }
    dlu_update($pdo, $id, $f); $pdo->prepare('DELETE FROM document_lu_versions WHERE id=?')->execute([(int) $v['id']]);
    return dlu_get($pdo, ['id' => $id]);
}

function dlu_post(PDO $pdo, array $payload): array
{
    $own = rgd_begin($pdo);
    try { $r = dlu_write($pdo, $payload); if ($own) { $pdo->commit(); } return $r; }
    catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
}

function dlu_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite && dlu_guest()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
        $r = match (true) {
            !$isWrite && $action === 'dlu_list' => dlu_list($pdo, $_GET),
            !$isWrite && $action === 'dlu_get' => dlu_get($pdo, $_GET),
            !$isWrite && $action === 'dlu_same' => dlu_same($pdo, $_GET),
            !$isWrite && $action === 'dlu_fiche' => dlu_fiche($pdo, $_GET),
            !$isWrite && $action === 'dlu_people' => dlu_people($pdo, $_GET),
            !$isWrite && $action === 'dlu_choices' => dlu_choices($pdo, $_GET),
            !$isWrite && $action === 'dlu_names' => dlu_names($pdo),
            !$isWrite && $action === 'dlu_check' => dlu_check($pdo, $_GET),
            $isWrite && $action === 'dlu_write' => dlu_post($pdo, $payload),
            default => throw new LcndaBadInput('Demande inconnue.'),
        };
        json_response($r);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (PDOException $e) { json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : 'L’enregistrement a échoué.'], 422); }
    catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 400); }
}
