<?php
declare(strict_types=1);

/**
 * 📎 Sources partagées : une source (le document) peut servir à autant de faits qu'on veut, chacun avec sa citation.
 * Maquette : docs/design/sources-partagees (approuvée) — parties A, B et F.
 *  GET  source_similar&title=&url=&cote=&exclude=   ⚠ « Une source qui ressemble existe déjà : la réutiliser ? » (5 au plus)
 *  GET  source_usage&id=                             « Cette source est citée N fois » : chaque citation, avec le nom des fiches
 *  GET  sources_nearby&person_id=                    « Déjà sur cette fiche et sa famille » : les sources citées autour de la fiche
 *  GET  citation_targets&link_id=                    « ↪ Utiliser aussi pour… » : les gens de l'acte, leurs faits, ce qu'on peut créer
 *  POST citation_copy {link_id, cite:[event_id…], create:[{person_id, kind: job|residence|age|signature, value, date}]}
 *       la même citation (page, qualité, note, référence détaillée) copiée sur d'autres faits ; une seule annulation
 *  POST citation_copy_undo {token}                   ↶ Annuler tout le lot (métiers remis comme avant, faits créés retirés)
 * Aucune table nouvelle : sources / source_links (citation_json) existent déjà. Mode consultation et appareil invité :
 * les écritures sont refusées avant d'arriver ici (kiosk_guard), le jeton CSRF est vérifié par api.php.
 * Écran : assets/js/app-sources-partagees.js. Essai : tests/test-sources-partagees-ab.js.
 */

require_once __DIR__ . '/sources_gestion.php';

const SPART_CREATE_KINDS = ['job' => ['OCCU', 'Profession', 'occupation'], 'residence' => ['RESI', 'Lieu de résidence', 'residence'], 'age' => ['FACT', 'Âge', 'age-acte'], 'signature' => ['FACT', 'Signature', 'signature-acte']];
const SPART_MARRIAGE_TAGS = ['MARR', 'MARB', 'MARC', 'MARL', 'MARS', 'MRCI', 'MRRE', 'ENGA'];
const SPART_BIRTH_TAGS = ['BIRT', 'CHR', 'BAPM'];

function spart_get(PDO $pdo, string $action, array $q): array
{
    return match ($action) {
        'source_similar' => spart_similar($pdo, $q),
        'source_usage' => spart_usage($pdo, safe_int($q['id'] ?? 0)),
        'sources_nearby' => spart_nearby($pdo, safe_int($q['person_id'] ?? 0)),
        'citation_targets' => spart_targets($pdo, safe_int($q['link_id'] ?? 0)),
        default => throw new RuntimeException('Action inconnue.'),
    };
}

function spart_name(array $p): string
{
    $n = function_exists('full_name') ? trim(full_name($p)) : trim(($p['first_name'] ?? '') . ' ' . ($p['last_name'] ?? ''));
    return $n !== '' ? $n : '?';
}

/** les sources avec leur dépôt, leur cote et leur nombre de citations (pour les suggestions) */
function spart_source_rows(PDO $pdo, string $where = '1', array $params = [], int $limit = 20000): array
{
    $svc = srcm_has_col($pdo, 'sources', 'archive_service_id') && srcm_table_exists($pdo, 'archive_services');
    $cote = srcm_has_col($pdo, 'sources', 'archive_cote');
    $s = $pdo->prepare('SELECT s.id, s.title, s.author, s.agency, s.url, ' . ($cote ? 's.archive_cote' : "'' AS archive_cote") . ', ' . ($svc ? 'a.name' : "''") . " AS service_name,
        (SELECT count(*) FROM source_links sl WHERE sl.source_record_id=s.id) AS citations
        FROM sources s " . ($svc ? 'LEFT JOIN archive_services a ON a.id=s.archive_service_id ' : '') . "WHERE $where ORDER BY s.id LIMIT " . max(1, $limit));
    $s->execute($params);
    return array_map(static fn($r) => ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'author' => (string) $r['author'], 'url' => (string) $r['url'],
        'depot' => trim((string) ($r['service_name'] ?: $r['agency'])), 'cote' => trim((string) $r['archive_cote']), 'citations' => (int) $r['citations']], $s->fetchAll(PDO::FETCH_ASSOC));
}

/** ⚠ une source qui ressemble à ce titre (ou ce lien) existe déjà */
function spart_similar(PDO $pdo, array $q): array
{
    $title = mb_substr(trim(safe_text((string) ($q['title'] ?? ''))), 0, 500);
    $url = srcm_url_key(mb_substr(trim(safe_text((string) ($q['url'] ?? ''))), 0, 2000));
    $cote = srcm_fold(mb_substr(safe_text((string) ($q['cote'] ?? '')), 0, 200));
    $exclude = safe_int($q['exclude'] ?? 0);
    $ft = srcm_fold($title);
    if (mb_strlen($ft) < 6 && $url === '') { return ['items' => []]; }
    $out = [];
    foreach (spart_source_rows($pdo) as $r) {
        if ($r['id'] === $exclude) { continue; }
        $score = 0; $why = '';
        if ($url !== '' && srcm_url_key($r['url']) === $url) { $score = 95; $why = 'url'; }
        $fr = srcm_fold($r['title']);
        if ($ft !== '' && $fr !== '') {
            if ($fr === $ft) { $score = max($score, 100); $why = 'title'; }
            elseif (mb_strlen($ft) >= 6) {
                similar_text($ft, $fr, $pct);
                $short = min(mb_strlen($ft), mb_strlen($fr)); $long = max(mb_strlen($ft), mb_strlen($fr));
                if ($pct >= 88 || ($short >= 12 && $short / $long >= 0.6 && (str_starts_with($fr, $ft) || str_starts_with($ft, $fr)))) { if ((int) $pct > $score) { $score = (int) $pct; $why = 'close'; } }
            }
        }
        if (!$score) { continue; }
        if ($cote !== '' && $r['cote'] !== '' && srcm_fold($r['cote']) !== $cote) { $score -= 20; } // autre cote : sans doute un autre document
        $out[] = $r + ['score' => $score, 'why' => $why];
    }
    usort($out, static fn($a, $b) => $b['score'] <=> $a['score'] ?: $b['citations'] <=> $a['citations'] ?: $a['id'] <=> $b['id']);
    return ['items' => array_slice($out, 0, 5)];
}

/** « Cette source est citée N fois » : chaque citation, nommée (jamais un numéro) */
function spart_usage(PDO $pdo, int $id): array
{
    if (!$id || !record_exists($pdo, 'sources', $id)) { throw new RuntimeException('Source introuvable.'); }
    $s = $pdo->prepare('SELECT id, entity_type, entity_id, page, quality, note FROM source_links WHERE source_record_id=? ORDER BY entity_type, entity_id, id LIMIT 500'); $s->execute([$id]);
    $rows = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $l) {
        $t = srcm_link_target($pdo, (string) $l['entity_type'], (int) $l['entity_id']);
        $rows[] = ['link_id' => (int) $l['id'], 'entity_type' => (string) $l['entity_type'], 'entity_id' => (int) $l['entity_id'], 'page' => (string) $l['page'], 'quality' => (string) $l['quality'], 'note' => mb_substr((string) $l['note'], 0, 200)] + $t;
    }
    $c = $pdo->prepare('SELECT count(*) FROM source_links WHERE source_record_id=?'); $c->execute([$id]);
    $src = spart_source_rows($pdo, 's.id=?', [$id], 1)[0] ?? null;
    return ['source' => $src, 'count' => (int) $c->fetchColumn(), 'rows' => $rows];
}

/** la fiche et sa famille proche : elle, ses conjoints, ses parents, ses enfants */
function spart_family_ids(PDO $pdo, int $pid): array
{
    $ids = [$pid];
    $s = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=?'); $s->execute([$pid, $pid]);
    foreach ($s->fetchAll(PDO::FETCH_NUM) as [$a, $b]) { foreach ([$a, $b] as $x) { if ($x) { $ids[] = (int) $x; } } }
    foreach (child_parent_ids($pdo, $pid) as $x) { $ids[] = $x; }
    $c = $pdo->prepare('SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id=? OR f.partner2_id=? LIMIT 60'); $c->execute([$pid, $pid]);
    foreach ($c->fetchAll(PDO::FETCH_COLUMN) as $x) { $ids[] = (int) $x; }
    return array_values(array_unique(array_filter($ids)));
}

/** « Déjà sur cette fiche et sa famille » : les sources citées sur la fiche (d'abord) et sur les fiches proches */
function spart_nearby(PDO $pdo, int $pid): array
{
    if (!$pid || !person_exists($pdo, $pid)) { return ['items' => []]; }
    $ids = spart_family_ids($pdo, $pid);
    $in = implode(',', array_map('intval', $ids));
    $cited = static function (string $list) use ($pdo): array {
        $s = $pdo->query("SELECT DISTINCT sl.source_record_id FROM source_links sl WHERE (sl.entity_type='person' AND sl.entity_id IN ($list))
            OR (sl.entity_type='event' AND sl.entity_id IN (SELECT id FROM events WHERE person_id IN ($list) OR family_id IN (SELECT id FROM families WHERE partner1_id IN ($list) OR partner2_id IN ($list))))");
        return array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    };
    $mine = $cited((string) $pid);
    $all = array_values(array_unique(array_merge($mine, $cited($in))));
    if (!$all) { return ['items' => []]; }
    $rows = spart_source_rows($pdo, 's.id IN (' . implode(',', $all) . ')');
    foreach ($rows as &$r) { $r['mine'] = in_array($r['id'], $mine, true); }
    unset($r);
    usort($rows, static fn($a, $b) => (int) $b['mine'] <=> (int) $a['mine'] ?: $b['id'] <=> $a['id']);
    return ['items' => array_slice($rows, 0, 12)];
}

/** une citation (link) et ce qu'elle cite */
function spart_link(PDO $pdo, int $linkId): array
{
    $s = $pdo->prepare('SELECT sl.*, s.title FROM source_links sl JOIN sources s ON s.id=sl.source_record_id WHERE sl.id=?'); $s->execute([$linkId]);
    $l = $s->fetch(PDO::FETCH_ASSOC);
    if (!$l) { throw new RuntimeException('Citation introuvable : elle a peut-être été supprimée.'); }
    return $l;
}

function spart_event(PDO $pdo, int $id): ?array
{
    $s = $pdo->prepare('SELECT e.*, t.gedcom_tag, t.label AS type_label, pl.name AS place_name FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE e.id=?');
    $s->execute([$id]);
    return $s->fetch(PDO::FETCH_ASSOC) ?: null;
}

/** ↪ « Utiliser aussi pour… » : les gens de l'acte, leurs faits existants (avec « déjà cité ») et les faits à créer */
function spart_targets(PDO $pdo, int $linkId): array
{
    $l = spart_link($pdo, $linkId);
    $src = (int) $l['source_record_id'];
    $act = null; $people = []; // person_id => role
    $add = static function (int $pid, string $role, string $of = '', string $note = '', ?int $signed = null) use (&$people): void {
        if ($pid && !isset($people[$pid])) { $people[$pid] = ['role' => $role, 'of' => $of, 'note' => $note, 'signed' => $signed]; }
    };
    $pname = static function (int $pid) use ($pdo): array { $s = $pdo->prepare('SELECT * FROM persons WHERE id=?'); $s->execute([$pid]); return $s->fetch(PDO::FETCH_ASSOC) ?: []; };
    if ($l['entity_type'] === 'event') {
        $e = spart_event($pdo, (int) $l['entity_id']);
        if ($e) {
            $tag = (string) $e['gedcom_tag'];
            $act = ['event_id' => (int) $e['id'], 'label' => (string) $e['type_label'], 'tag' => $tag, 'date' => (string) $e['date_text'], 'year' => $e['year'] !== null ? (int) $e['year'] : null,
                'place_id' => $e['place_id'] !== null ? (int) $e['place_id'] : null, 'place' => (string) ($e['place_name'] ?? '')];
            $s1 = isset($e['signed1']) && $e['signed1'] !== null ? (int) $e['signed1'] : null;
            $s2 = isset($e['signed2']) && $e['signed2'] !== null ? (int) $e['signed2'] : null;
            if ($e['family_id']) {
                $f = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $f->execute([(int) $e['family_id']]); [$a, $b] = $f->fetch(PDO::FETCH_NUM) ?: [0, 0];
                $add((int) $a, 'spouse', '', '', $s1); $add((int) $b, 'spouse', '', '', $s2);
                if (in_array($tag, SPART_MARRIAGE_TAGS, true)) {
                    foreach ([(int) $a, (int) $b] as $x) { if (!$x) { continue; } $n = spart_name($pname($x)); foreach (child_parent_ids($pdo, $x) as $par) { $add($par, 'parent', $n); } }
                }
            } elseif ($e['person_id']) {
                $add((int) $e['person_id'], 'principal', '', '', $s1);
                if (in_array($tag, SPART_BIRTH_TAGS, true)) { $n = spart_name($pname((int) $e['person_id'])); foreach (child_parent_ids($pdo, (int) $e['person_id']) as $par) { $add($par, 'parent', $n); } }
            }
            if (srcm_table_exists($pdo, 'event_witnesses')) {
                $hasSigned = srcm_has_col($pdo, 'event_witnesses', 'signed');
                $w = $pdo->prepare('SELECT person_id, note' . ($hasSigned ? ', signed' : ', NULL AS signed') . ' FROM event_witnesses WHERE event_id=? ORDER BY position, id'); $w->execute([(int) $e['id']]);
                foreach ($w->fetchAll(PDO::FETCH_ASSOC) as $r) { $add((int) $r['person_id'], 'witness', '', (string) $r['note'], $r['signed'] !== null ? (int) $r['signed'] : null); }
            }
        }
    } elseif ($l['entity_type'] === 'person') {
        $add((int) $l['entity_id'], 'principal');
    } elseif ($l['entity_type'] === 'family') {
        $f = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $f->execute([(int) $l['entity_id']]);
        foreach ($f->fetch(PDO::FETCH_NUM) ?: [] as $x) { $add((int) $x, 'spouse'); }
    }
    $year = $act['year'] ?? null;
    $out = [];
    $evq = $pdo->prepare("SELECT e.id, e.date_text, e.year, e.description, e.title, t.gedcom_tag, t.label AS type_label, pl.name AS place_name,
            EXISTS(SELECT 1 FROM source_links x WHERE x.entity_type='event' AND x.entity_id=e.id AND x.source_record_id=?) AS cited
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE (e.person_id=? OR e.family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?)) AND e.id<>?
          AND (t.gedcom_tag IN ('OCCU','RESI','FACT','EVEN','CENS','TITL','PROP','EDUC','RELI','NATI') OR (? IS NOT NULL AND e.year BETWEEN ?-1 AND ?+1))
        ORDER BY CASE WHEN ? IS NULL OR e.year IS NULL THEN 9999 ELSE abs(e.year-?) END, e.id LIMIT 12");
    $birth = $pdo->prepare("SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year IS NOT NULL ORDER BY CASE t.gedcom_tag WHEN 'BIRT' THEN 0 ELSE 1 END, e.year LIMIT 1");
    $actId = (int) ($act['event_id'] ?? 0);
    foreach (array_slice($people, 0, 30, true) as $pid => $info) {
        $p = $pname((int) $pid);
        if (!$p) { continue; }
        $evq->execute([$src, $pid, $pid, $pid, $actId, $year, $year, $year, $year, $year]);
        $events = array_map(static fn($r) => ['id' => (int) $r['id'], 'tag' => (string) $r['gedcom_tag'], 'label' => (string) $r['type_label'], 'date' => (string) $r['date_text'], 'year' => $r['year'] !== null ? (int) $r['year'] : null,
            'value' => trim((string) ($r['description'] ?: $r['title'])), 'place' => (string) ($r['place_name'] ?? ''), 'cited' => (bool) $r['cited']], $evq->fetchAll(PDO::FETCH_ASSOC));
        $birth->execute([$pid]); $by = $birth->fetchColumn();
        $age = ($year && $by) ? $year - (int) $by : null;
        $out[] = ['person_id' => (int) $pid, 'name' => spart_name($p), 'gender' => (string) ($p['gender'] ?? ''), 'role' => $info['role'], 'of' => $info['of'], 'note' => $info['note'],
            'locked' => !empty($p['is_locked']), 'events' => $events,
            'suggest' => ['job' => trim((string) ($p['occupation'] ?? '')), 'residence' => '', 'age' => $age !== null && $age >= 0 && $age < 130 ? (string) $age . ' ans' : '',
                'signature' => $info['signed'] === 1 ? 'a signé' : ($info['signed'] === 0 ? 'ne signe pas' : '')]];
    }
    return ['link' => ['id' => (int) $l['id'], 'page' => (string) $l['page'], 'note' => (string) $l['note']], 'source' => ['id' => $src, 'title' => (string) $l['title']], 'act' => $act, 'people' => $out];
}

/** le type d'événement d'un fait à créer (Profession, Lieu de résidence, Âge, Signature) : celui qui existe, sinon créé */
function spart_type_id(PDO $pdo, string $kind): int
{
    [$tag, $label, $slug] = SPART_CREATE_KINDS[$kind];
    if ($tag !== 'FACT') {
        $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? AND scope IN ('person','') ORDER BY is_custom, id LIMIT 1"); $s->execute([$tag]);
        if ($id = (int) $s->fetchColumn()) { return $id; }
    }
    $s = $pdo->prepare("SELECT id FROM event_types WHERE slug=? OR (gedcom_tag=? AND label=? AND scope IN ('person','')) ORDER BY id LIMIT 1"); $s->execute([$slug, $tag, $label]);
    if ($id = (int) $s->fetchColumn()) { return $id; }
    $pdo->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag,icon,color,is_custom,is_active) VALUES('person',?,?,?,'diamond','#0066cc',1,1)")->execute([$slug, $label, $tag]);
    return (int) $pdo->lastInsertId();
}

/** la citation (page, qualité, note, référence détaillée) recopiée sur un autre événement */
function spart_copy_link(PDO $pdo, array $l, int $eventId): void
{
    $hasJson = srcm_has_col($pdo, 'source_links', 'citation_json');
    $pdo->prepare('INSERT INTO source_links(entity_type,entity_id,source_record_id,page,quality,note' . ($hasJson ? ',citation_json' : '') . ") VALUES('event',?,?,?,?,?" . ($hasJson ? ',?' : '') . ')')
        ->execute(array_merge([$eventId, (int) $l['source_record_id'], (string) ($l['page'] ?? ''), (string) ($l['quality'] ?? ''), (string) ($l['note'] ?? '')], $hasJson ? [(string) ($l['citation_json'] ?? '')] : []));
}

/** ↪ citer le même acte sur d'autres faits (existants ou créés ici), en une fois ; renvoie le jeton de « ↶ Annuler » */
function spart_citation_copy(PDO $pdo, array $d): array
{
    $l = spart_link($pdo, safe_int($d['link_id'] ?? 0));
    $src = (int) $l['source_record_id'];
    $cite = array_slice(array_values(array_unique(array_filter(array_map('intval', is_array($d['cite'] ?? null) ? $d['cite'] : []), static fn($x) => $x > 0))), 0, 200);
    $create = array_slice(array_values(array_filter(is_array($d['create'] ?? null) ? $d['create'] : [], 'is_array')), 0, 200);
    if (!$cite && !$create) { throw new LcndaBadInput('Coche au moins un fait à citer.'); }
    $act = $l['entity_type'] === 'event' ? spart_event($pdo, (int) $l['entity_id']) : null;
    // tout est vérifié avant d'écrire : fiches verrouillées, événements disparus, sortes inconnues
    foreach ($cite as $eid) { if (!record_exists($pdo, 'events', $eid)) { throw new RuntimeException('Événement introuvable : il a peut-être été supprimé.'); } assert_event_unlocked($pdo, $eid); }
    $plan = [];
    foreach ($create as $c) {
        $pid = safe_int($c['person_id'] ?? 0); $kind = (string) ($c['kind'] ?? '');
        if (!isset(SPART_CREATE_KINDS[$kind])) { throw new LcndaBadInput('Sorte de fait inconnue.'); }
        if (!$pid || !person_exists($pdo, $pid)) { throw new RuntimeException('Personne introuvable : la fiche a peut-être été supprimée.'); }
        assert_person_unlocked($pdo, $pid);
        $value = mb_substr(trim(safe_text((string) ($c['value'] ?? ''))), 0, 300);
        if ($value === '') { throw new LcndaBadInput('Écris la valeur lue dans l’acte (profession, domicile, âge, signature).'); }
        $plan[] = ['pid' => $pid, 'kind' => $kind, 'value' => $value, 'date' => mb_substr(trim(safe_text((string) ($c['date'] ?? ($act['date_text'] ?? '')))), 0, 120)];
    }
    $before = import_receipt_begin($pdo);
    $count = ['cited' => 0, 'created' => 0, 'skipped' => 0];
    $occBefore = [];
    $already = $pdo->prepare("SELECT 1 FROM source_links WHERE entity_type='event' AND entity_id=? AND source_record_id=? LIMIT 1");
    foreach ($cite as $eid) {
        $already->execute([$eid, $src]);
        if ($already->fetchColumn()) { $count['skipped']++; continue; }
        spart_copy_link($pdo, $l, $eid); $count['cited']++;
    }
    foreach ($plan as $c) {
        $data = ['event_scope' => 'person', 'person_id' => $c['pid'], 'event_type_id' => spart_type_id($pdo, $c['kind']), 'date_text' => $c['date'], 'fact_confidence' => 'unknown'];
        if ($c['kind'] === 'residence') { $data['place_name'] = $c['value']; }
        else { $data['description'] = $c['value']; if ($act && $act['place_id']) { $data['place_id'] = (int) $act['place_id']; } }
        $row = add_event($pdo, $data);
        $eid = (int) ($row['id'] ?? 0);
        if (!$eid) { continue; }
        if ($c['kind'] === 'residence') { $pdo->prepare("UPDATE events SET description=? WHERE id=? AND COALESCE(description,'')=''")->execute([$c['value'], $eid]); }
        if ($c['kind'] === 'job') {
            $o = $pdo->prepare('SELECT occupation FROM persons WHERE id=?'); $o->execute([$c['pid']]); $old = (string) $o->fetchColumn();
            if (trim($old) === '' && !isset($occBefore[$c['pid']])) { $occBefore[$c['pid']] = [$old, $c['value']]; $pdo->prepare('UPDATE persons SET occupation=? WHERE id=?')->execute([$c['value'], $c['pid']]); }
        }
        spart_copy_link($pdo, $l, $eid); $count['created']++;
    }
    if (function_exists('gedimport_rebuild_search')) { gedimport_rebuild_search($pdo); }
    $label = mb_substr((string) $l['title'], 0, 80);
    $undo = import_receipt_save($pdo, 'tree', $before, ['label' => $label, 'citation_copy' => ['occupations' => $occBefore, 'link_id' => (int) $l['id']]]);
    log_change($pdo, 'source', $src, 'update', 'Citation « ' . $label . ' » utilisée aussi pour ' . ($count['cited'] + $count['created']) . ' fait(s)');
    return $count + ['undo' => $undo, 'source_id' => $src];
}

/** ↶ Annuler « Utiliser aussi pour… » : les métiers remis comme avant, puis les citations et les faits ajoutés retirés */
function spart_citation_copy_undo(PDO $pdo, array $d): array
{
    $token = (string) ($d['token'] ?? '');
    $r = import_receipt_load($token, 'tree');
    if (!is_array($r['citation_copy'] ?? null)) { throw new LcndaBadInput('Annulation impossible : ce n’est pas une citation recopiée.'); }
    foreach ((array) ($r['citation_copy']['occupations'] ?? []) as $pid => [$old, $set]) { $pdo->prepare('UPDATE persons SET occupation=? WHERE id=? AND occupation=?')->execute([(string) $old, (int) $pid, (string) $set]); }
    $res = import_undo($pdo, ['token' => $token]);
    return ['removed' => (int) ($res['removed'] ?? 0)];
}
