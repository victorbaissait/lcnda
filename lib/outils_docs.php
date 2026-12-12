<?php
declare(strict_types=1);

/**
 * 🛠️ Les projets de trois outils de modification (Listes → 🛠️ Outils de modification) :
 *   🖼 collage (planche de photos, assets/js/heritage-collage.js), ✍️ ecriture (la police d'écriture d'un ancêtre,
 *   assets/js/heritage-ecriture.js), 🎞 gif (GIF simple du Montage, assets/js/heritage-gif-simple.js).
 * Un projet : son nom, ses réglages (un objet JSON borné : les photos par numéro de média, les lettres découpées…), une petite
 * vignette (image data: JPEG ou PNG). Les photos elles-mêmes restent dans les Médias (l'original n'est jamais touché).
 * Table créée à la première écriture (tool_docs_ensure, pas de migration numérotée).
 *
 * GET  api.php?action=tool_docs&kind=collage|ecriture|gif   → {docs: [{id, kind, name, thumb, updated_at, info}]}
 * GET  api.php?action=tool_doc&id=                          → {doc: {id, kind, name, data, thumb, updated_at}}
 * GET  api.php?action=collage_family&id=&what=line|siblings|couple|one|media (id = média)[&side=father|mother]
 *        → {people: [{id, name, years, birth_year, death_year, photo: {id, filename} | null, hidden}]} : les fiches d'un modèle
 *          (« 4 générations », « la fratrie », « un couple »), avec leur portrait ; hidden = vivante, peut-être vivante ou confidentielle
 *          (mêmes règles que les cartes : cl_hidden_people) — en mode consultation, son nom n'est pas envoyé.
 * POST api.php?action=tool_doc_write {op: save {id?, kind, name, data, thumb} | rename {id, name} | delete {id}}
 *        delete rend {undo} : « ↶ Annuler » par restore_project (lib/projets_annuler.php).
 * Mode consultation, invités : kiosk_guard et lan_guest_route refusent déjà toute écriture.
 */

const TOOL_DOC_KINDS = ['collage', 'ecriture', 'gif'];
const TOOL_DOC_MAX_DATA = 3_000_000;   // les lettres vectorisées d'une écriture prennent de la place
const TOOL_DOC_MAX_THUMB = 120_000;

function tool_docs_table(PDO $pdo): bool
{
    $q = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='tool_docs'");
    $q->execute();
    return (bool) $q->fetchColumn();
}

function tool_docs_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS tool_docs (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, name TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}', thumb TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_tool_docs_kind ON tool_docs(kind, updated_at)');
}

function tool_doc_kind(mixed $k): string
{
    $k = is_string($k) ? $k : '';
    if (!in_array($k, TOOL_DOC_KINDS, true)) { throw new LcndaBadInput('Sorte de projet inconnue.'); }
    return $k;
}

function tool_doc_name(mixed $n, string $fallback): string
{
    $n = trim(preg_replace('/[\x00-\x1f\x7f]+/u', ' ', is_scalar($n) ? (string) $n : '') ?? '');
    return mb_substr($n !== '' ? $n : $fallback, 0, 160);
}

/** la vignette : une image data: (JPEG, PNG ou WebP) en base64, bornée ; sinon rien */
function tool_doc_thumb(mixed $t): string
{
    $t = is_string($t) ? $t : '';
    if ($t === '' || strlen($t) > TOOL_DOC_MAX_THUMB || !preg_match('#^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$#', $t)) { return ''; }
    return $t;
}

/** ce que le navigateur dit en une ligne (nombre de photos, de lettres…) : calculé ici, jamais de HTML */
function tool_doc_info(string $kind, array $d): string
{
    if ($kind === 'collage') { $n = count(array_filter((array) ($d['slots'] ?? []), static fn($s) => is_array($s) && !empty($s['filename']))); return $n . ' photo' . ($n > 1 ? 's' : ''); }
    if ($kind === 'ecriture') { $n = count((array) ($d['glyphs'] ?? [])); return $n . ' lettre' . ($n > 1 ? 's' : '') . (!empty($d['fontName']) ? ' · ' . mb_substr((string) $d['fontName'], 0, 80) : ''); }
    $n = count((array) ($d['frames'] ?? [])); return $n . ' photo' . ($n > 1 ? 's' : '');
}

function tool_docs_list(PDO $pdo, string $kind): array
{
    if (!tool_docs_table($pdo)) { return ['docs' => []]; }
    $q = $pdo->prepare('SELECT id, kind, name, thumb, data_json, updated_at FROM tool_docs WHERE kind=? ORDER BY updated_at DESC, id DESC LIMIT 500');
    $q->execute([$kind]);
    $out = [];
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $d = json_decode((string) $r['data_json'], true);
        $extra = [];
        if ($kind === 'ecriture' && is_array($d)) { $extra = ['font_id' => (string) ($d['fontId'] ?? ''), 'font_name' => (string) ($d['fontName'] ?? '')]; }
        $out[] = ['id' => (int) $r['id'], 'kind' => $r['kind'], 'name' => $r['name'], 'thumb' => $r['thumb'], 'updated_at' => $r['updated_at'], 'info' => tool_doc_info($kind, is_array($d) ? $d : [])] + $extra;
    }
    return ['docs' => $out];
}

function tool_doc_row(PDO $pdo, int $id): ?array
{
    if ($id <= 0 || !tool_docs_table($pdo)) { return null; }
    $q = $pdo->prepare('SELECT * FROM tool_docs WHERE id=?');
    $q->execute([$id]);
    $r = $q->fetch(PDO::FETCH_ASSOC);
    return $r ?: null;
}

function tool_doc_save(PDO $pdo, array $p): array
{
    tool_docs_ensure($pdo);
    $kind = tool_doc_kind($p['kind'] ?? '');
    $data = $p['data'] ?? [];
    if (!is_array($data)) { throw new LcndaBadInput('Donnée incorrecte (« réglages ») : un objet est attendu.'); }
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false || strlen($json) > TOOL_DOC_MAX_DATA) { throw new LcndaBadInput('Projet trop gros pour être enregistré.'); }
    $name = tool_doc_name($p['name'] ?? '', ['collage' => 'Collage', 'ecriture' => 'Écriture', 'gif' => 'GIF'][$kind]);
    $thumb = tool_doc_thumb($p['thumb'] ?? '');
    $id = safe_int($p['id'] ?? 0);
    if ($id > 0) {
        $r = tool_doc_row($pdo, $id);
        if (!$r || $r['kind'] !== $kind) { throw new RuntimeException('Projet introuvable.'); }
        $pdo->prepare("UPDATE tool_docs SET name=?, data_json=?, thumb=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$name, $json, $thumb, $id]);
        log_change($pdo, 'tool_doc', $id, 'update', 'Projet enregistré : ' . $name);
    } else {
        $pdo->prepare('INSERT INTO tool_docs(kind, name, data_json, thumb) VALUES(?,?,?,?)')->execute([$kind, $name, $json, $thumb]);
        $id = (int) $pdo->lastInsertId();
        log_change($pdo, 'tool_doc', $id, 'create', 'Projet créé : ' . $name);
    }
    return ['id' => $id, 'name' => $name];
}

function tool_doc_rename(PDO $pdo, array $p): array
{
    $id = safe_int($p['id'] ?? 0); $r = tool_doc_row($pdo, $id);
    if (!$r) { throw new RuntimeException('Projet introuvable.'); }
    $name = tool_doc_name($p['name'] ?? '', $r['name']);
    $pdo->prepare('UPDATE tool_docs SET name=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$name, $id]);
    log_change($pdo, 'tool_doc', $id, 'update', 'Projet renommé : ' . $name);
    return ['id' => $id, 'name' => $name];
}

function tool_doc_delete(PDO $pdo, array $p): array
{
    $id = safe_int($p['id'] ?? 0); $r = tool_doc_row($pdo, $id);
    if (!$r) { throw new RuntimeException('Projet introuvable.'); }
    $undo = function_exists('project_undo_keep') ? project_undo_keep($pdo, 'tool_docs', $id) : '';
    $pdo->prepare('DELETE FROM tool_docs WHERE id=?')->execute([$id]);
    log_change($pdo, 'tool_doc', $id, 'delete', 'Projet supprimé : ' . $r['name']);
    return ['id' => $id, 'undo' => $undo];
}

/* ═════ Les fiches d'un modèle de collage ═════ */
function collage_people_rows(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) { return []; }
    $mk = implode(',', array_fill(0, count($ids), '?'));
    $q = $pdo->prepare("SELECT p.id, p.first_name, p.last_name, p.gender, p.portrait_media_id,
            (SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year IS NOT NULL ORDER BY e.year LIMIT 1) AS by,
            (SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI') AND e.year IS NOT NULL ORDER BY e.year LIMIT 1) AS dy,
            (SELECT m.id || '|' || m.filename FROM media m WHERE m.id=p.portrait_media_id AND m.media_type='image') AS portrait,
            (SELECT m.id || '|' || m.filename FROM media_links l JOIN media m ON m.id=l.media_id WHERE l.entity_type='person' AND l.entity_id=p.id AND m.media_type='image' ORDER BY l.position, m.id LIMIT 1) AS firstimg
        FROM persons p WHERE p.id IN ($mk)");
    $q->execute($ids);
    $byId = [];
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { $byId[(int) $r['id']] = $r; }
    if (!function_exists('cl_hidden_people')) { require_once __DIR__ . '/carte_libre.php'; }
    $hidden = cl_hidden_people($pdo, array_keys($byId));
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $out = [];
    foreach ($ids as $id) {
        $r = $byId[$id] ?? null; if (!$r) { continue; }
        $h = isset($hidden[$id]);
        $ph = (string) ($r['portrait'] ?: $r['firstimg'] ?: '');
        [$mid, $fn] = $ph !== '' ? explode('|', $ph, 2) + [1 => ''] : ['0', ''];
        $name = trim(($r['first_name'] ?? '') . ' ' . mb_strtoupper((string) ($r['last_name'] ?? '')));
        $by = $r['by'] !== null ? (int) $r['by'] : null; $dy = $r['dy'] !== null ? (int) $r['dy'] : null;
        $years = $by || $dy ? ($by ?: '?') . ' – ' . ($dy ?: ($h ? '' : '?')) : '';
        if ($kiosk && $h) { $name = ''; $years = ''; $by = null; $dy = null; }
        $out[] = ['id' => $id, 'name' => $name !== '' || ($kiosk && $h) ? $name : 'Sans nom', 'years' => rtrim($years, ' –'), 'birth_year' => $by, 'death_year' => $dy,
            'gender' => (string) $r['gender'], 'photo' => $fn !== '' ? ['id' => (int) $mid, 'filename' => $fn] : null, 'hidden' => $h];
    }
    return $out;
}

/** les parents d'une fiche : [père, mère] (0 si inconnu) */
function collage_parents(PDO $pdo, int $id): array
{
    $q = $pdo->prepare("SELECT p.id, p.gender FROM family_children fc JOIN families f ON f.id=fc.family_id JOIN persons p ON p.id IN (f.partner1_id, f.partner2_id) WHERE fc.child_id=? ORDER BY fc.family_id LIMIT 4");
    $q->execute([$id]);
    $father = 0; $mother = 0; $any = [];
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $pid = (int) $r['id']; $any[] = $pid;
        if ($r['gender'] === 'male' && !$father) { $father = $pid; } elseif ($r['gender'] === 'female' && !$mother) { $mother = $pid; }
    }
    foreach ($any as $pid) { if (!$father && $pid !== $mother) { $father = $pid; } elseif (!$mother && $pid !== $father) { $mother = $pid; } }
    return [$father, $mother];
}

function collage_family(PDO $pdo, array $q): array
{
    $id = safe_int($q['id'] ?? 0);
    $what = (string) ($q['what'] ?? 'line');
    if ($what === 'media') { // la première personne liée à une photo (case remplie depuis la fenêtre des médias)
        $s = $pdo->prepare("SELECT entity_id FROM media_links WHERE media_id=? AND entity_type='person' ORDER BY position, id LIMIT 1");
        try { $s->execute([$id]); $id = (int) ($s->fetchColumn() ?: 0); } catch (PDOException) { $id = 0; }
        return ['people' => $id > 0 ? collage_people_rows($pdo, [$id]) : []];
    }
    if ($id <= 0) { throw new LcndaBadInput('Choisis une personne.'); }
    $ids = [$id];
    if ($what === 'line') { // 4 générations : la personne, puis un parent, un grand-parent, un arrière-grand-parent (côté choisi, sinon l'autre)
        $side = ($q['side'] ?? 'father') === 'mother' ? 1 : 0; $cur = $id;
        for ($g = 0; $g < 3; $g++) {
            $par = collage_parents($pdo, $cur); $next = $par[$side] ?: $par[1 - $side];
            if (!$next || in_array($next, $ids, true)) { break; }
            $ids[] = $next; $cur = $next;
        }
    } elseif ($what === 'siblings') { // la fratrie : les enfants des mêmes familles, par année de naissance
        $s = $pdo->prepare("SELECT DISTINCT fc2.child_id FROM family_children fc JOIN family_children fc2 ON fc2.family_id=fc.family_id WHERE fc.child_id=?");
        $s->execute([$id]);
        $ids = array_values(array_unique(array_merge([$id], array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)))));
        $ids = array_slice($ids, 0, 24);
        $rows = collage_people_rows($pdo, $ids);
        usort($rows, static fn($a, $b) => ($a['birth_year'] ?? 9999) <=> ($b['birth_year'] ?? 9999));
        return ['people' => $rows];
    } elseif ($what === 'couple') { // un couple : la personne et son premier conjoint, et l'année du mariage
        $s = $pdo->prepare("SELECT f.id, CASE WHEN f.partner1_id=? THEN f.partner2_id ELSE f.partner1_id END AS other,
                (SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id=f.id AND t.gedcom_tag IN ('MARR','MRCI','MRRE') AND e.year IS NOT NULL ORDER BY e.year LIMIT 1) AS my
            FROM families f WHERE (f.partner1_id=? OR f.partner2_id=?) ORDER BY f.id LIMIT 1");
        $s->execute([$id, $id, $id]);
        $f = $s->fetch(PDO::FETCH_ASSOC);
        if ($f && (int) $f['other'] > 0) { $ids[] = (int) $f['other']; }
        $rows = collage_people_rows($pdo, $ids);
        $anyHidden = (bool) array_filter($rows, static fn($r) => $r['hidden']);
        return ['people' => $rows, 'marriage_year' => $f && $f['my'] !== null && !$anyHidden ? (int) $f['my'] : null];
    } elseif ($what !== 'one') {
        throw new LcndaBadInput('Modèle inconnu.');
    }
    return ['people' => collage_people_rows($pdo, $ids)];
}

function tool_docs_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite) {
            if ($action === 'tool_docs') { json_response(tool_docs_list($pdo, tool_doc_kind($_GET['kind'] ?? ''))); }
            if ($action === 'tool_doc') {
                $r = tool_doc_row($pdo, safe_int($_GET['id'] ?? 0));
                if (!$r) { json_response(['error' => 'Projet introuvable.'], 404); }
                $d = json_decode((string) $r['data_json'], true);
                json_response(['doc' => ['id' => (int) $r['id'], 'kind' => $r['kind'], 'name' => $r['name'], 'data' => is_array($d) ? $d : [], 'thumb' => $r['thumb'], 'updated_at' => $r['updated_at']]]);
            }
            if ($action === 'collage_family') { json_response(collage_family($pdo, $_GET)); }
        }
        if ($isWrite && $action === 'tool_doc_write') {
            $op = scalar_text($payload['op'] ?? '', 'op');
            $pdo->beginTransaction();
            try {
                $out = match ($op) {
                    'save' => tool_doc_save($pdo, $payload),
                    'rename' => tool_doc_rename($pdo, $payload),
                    'delete' => tool_doc_delete($pdo, $payload),
                    default => throw new LcndaBadInput('Opération inconnue sur les projets.'),
                };
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) { $pdo->rollBack(); }
                throw $e;
            }
            json_response(['ok' => true] + $out);
        }
        json_response(['error' => 'Action inconnue sur les projets des outils.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], str_contains($e->getMessage(), 'introuvable') ? 404 : 422);
    }
}
