<?php
declare(strict_types=1);

/*
 * 📦 Champs « tout faits » et 🔗 champs liés (champs-plus-4, lot G) — le pendant de assets/js/heritage-champs-toutfaits.js.
 *
 * Un tout fait n'est PAS une sorte de champ : c'est un 🔁 Groupe (36, sorte « group ») déjà garni de sous-champs, posé par la palette
 * (catégorie 📦) et modifiable ensuite comme tout groupe. Il n'ajoute ici que trois réglages, rangés seulement quand ils servent
 * (cptf_field_settings, appelé par champs_plus_common pour un champ comme pour un sous-champ) :
 *   - sumKey (groupe) : le sous-champ Nombre dont le total s'affiche tout seul (inventaire après décès, frais) ;
 *   - priv (groupe)   : 🔒 privé (santé) : comme la note privée, hors de « data » (jamais imprimé, exporté, partagé ni montré en
 *                       consultation) ; pour une personne vivante ou une fiche confidentielle, rien n'est montré du tout (gardé quand même) ;
 *   - linkFrom / linkWhat (85, tout champ ou sous-champ Texte, Texte long, Date ou Lieu) : 🔗 la valeur se lit à la source à chaque
 *     affichage (cptf_links_resolve) : la personne de la fiche (self) ou la personne / l'événement / la source choisis dans un autre
 *     champ du bloc (ou de la même ligne du groupe). Changée ailleurs = changée ici ; la dernière valeur lue est gardée dans la ligne.
 *     Source disparue (ou vidée) : la dernière valeur connue reste, marquée ⚠ (rien n'est jamais perdu). « Détacher » (data._links = {chemin: 'off'})
 *     garde sa propre valeur ; « Modifier aussi dans la fiche » écrit la donnée d'origine (cptf_link_push, ↶ Annuler côté page).
 *   🔒 Consultation (kiosque, invités) : lecture seule ; une valeur lue chez une personne vivante ou confidentielle, ou dans un
 *     événement confidentiel, n'est jamais montrée.
 * Chemins de liaison : « clé » pour un champ, « groupe/ligne/sous-champ » pour un sous-champ. Essais : tests/test-champs-toutfaits.js
 */

const CPTF_LINK_TYPES = ['text', 'longtext', 'date', 'place'];
/** ce qu'on peut lire : [clé => [genre de source, sorte de valeur (date | place | text)]] */
const CPTF_WHAT = [
    'name' => ['person', 'text'], 'first_name' => ['person', 'text'], 'last_name' => ['person', 'text'], 'occupation' => ['person', 'text'],
    'birth_date' => ['person', 'date'], 'birth_place' => ['person', 'place'], 'bapt_date' => ['person', 'date'], 'bapt_place' => ['person', 'place'],
    'marr_date' => ['person', 'date'], 'marr_place' => ['person', 'place'], 'death_date' => ['person', 'date'], 'death_place' => ['person', 'place'],
    'buri_date' => ['person', 'date'], 'buri_place' => ['person', 'place'],
    'ev_date' => ['event', 'date'], 'ev_place' => ['event', 'place'], 'ev_title' => ['event', 'text'],
    'src_title' => ['source', 'text'], 'src_author' => ['source', 'text'], 'src_cote' => ['source', 'text'], 'src_notary' => ['source', 'text'], 'src_agency' => ['source', 'text'],
];
const CPTF_EV_TAGS = ['birth' => ['BIRT'], 'bapt' => ['CHR', 'BAPM'], 'marr' => ['MARR', 'MRCI', 'MRRE'], 'death' => ['DEAT'], 'buri' => ['BURI', 'CREM']];
/** la sorte du champ « source » choisie dans linkFrom → le genre de source */
const CPTF_FROM_KIND = ['person' => 'person', 'people' => 'person', 'event' => 'event', 'sourceref' => 'source'];

function cptf_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** les réglages du lot G, rangés seulement quand ils servent (appelé par champs_plus_common) */
function cptf_field_settings(array $f): array
{
    $out = [];
    $t = (string) ($f['type'] ?? '');
    $from = preg_replace('/[^a-z0-9_]/', '', strtolower((string) (is_scalar($f['linkFrom'] ?? null) ? $f['linkFrom'] : ''))) ?? '';
    $what = (string) (is_scalar($f['linkWhat'] ?? null) ? $f['linkWhat'] : '');
    if (in_array($t, CPTF_LINK_TYPES, true) && $from !== '' && isset(CPTF_WHAT[$what]) && ($from !== 'self' || CPTF_WHAT[$what][0] === 'person') && ($from !== ($f['key'] ?? ''))) {
        $out['linkFrom'] = $from; $out['linkWhat'] = $what;
    }
    if ($t === 'group') {
        $sum = preg_replace('/[^a-z0-9_]/', '', strtolower((string) (is_scalar($f['sumKey'] ?? null) ? $f['sumKey'] : ''))) ?? '';
        if ($sum !== '') { $out['sumKey'] = $sum; }
        if (!empty($f['priv']) && $f['priv'] !== '0') { $out['priv'] = true; }
        $tf = preg_replace('/[^a-z0-9_:]/', '', strtolower((string) (is_scalar($f['tf'] ?? null) ? $f['tf'] : ''))) ?? '';
        if ($tf !== '') { $out['tf'] = mb_substr($tf, 0, 40); } // d'où vient ce groupe (pour mémoire : changer le tout fait ne le touche jamais)
    }
    return $out;
}

/** la liste entière (champs d'un bloc ou sous-champs d'un groupe) : une liaison 🔗 vers un champ absent ou d'une autre nature est retirée */
function cptf_fields_check(array $fields): array
{
    $kinds = [];
    foreach ($fields as $f) { if (is_array($f) && isset(CPTF_FROM_KIND[$f['type'] ?? ''])) { $kinds[(string) $f['key']] = CPTF_FROM_KIND[$f['type']]; } }
    foreach ($fields as &$f) {
        if (!is_array($f)) { continue; }
        if (($f['type'] ?? '') === 'group' && is_array($f['sub'] ?? null)) { $f['sub'] = cptf_fields_check($f['sub']); }
        if (!isset($f['linkFrom'])) { continue; }
        $need = CPTF_WHAT[$f['linkWhat'] ?? ''][0] ?? '';
        $ok = $f['linkFrom'] === 'self' ? $need === 'person' : ($kinds[$f['linkFrom']] ?? '') === $need;
        if (!$ok) { unset($f['linkFrom'], $f['linkWhat']); }
    }
    unset($f);
    return $fields;
}

/** l'identifiant de la source lue dans la valeur brute du champ « source » (personne, personnes, événement, source de la base) */
function cptf_from_id(string $type, mixed $v): int
{
    switch ($type) {
        case 'person': return is_scalar($v) ? max(0, (int) $v) : (is_array($v) ? max(0, (int) ($v['id'] ?? 0)) : 0);
        case 'people': foreach (is_array($v) ? $v : [] as $x) { if (is_array($x) && (int) ($x['id'] ?? 0) > 0) { return (int) $x['id']; } } return 0;
        case 'event': case 'sourceref': return is_array($v) ? max(0, (int) ($v['id'] ?? 0)) : (is_scalar($v) ? max(0, (int) $v) : 0);
    }
    return 0;
}

/** le premier événement d'une personne pour birth / bapt / marr / death / buri (mariage : par ses couples) */
function cptf_person_event(PDO $pdo, int $pid, string $which): ?array
{
    $tags = CPTF_EV_TAGS[$which] ?? null; if (!$tags || $pid <= 0) { return null; }
    $in = implode(',', array_map(static fn($t) => $pdo->quote($t), $tags));
    $priv = in_array('is_private', array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true) ? 'e.is_private' : '0';
    $sql = "SELECT e.id, e.date_text, e.year, $priv AS is_private, pl.name AS place, pl.latitude AS lat, pl.longitude AS lon FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE t.gedcom_tag IN ($in) AND ";
    $sql .= $which === 'marr' ? '(e.family_id IN (SELECT id FROM families WHERE partner1_id=:p OR partner2_id=:p) OR e.person_id=:p)' : 'e.person_id=:p';
    $s = $pdo->prepare($sql . ' ORDER BY (COALESCE(e.date_text, \'\')=\'\' AND e.year IS NULL), e.sort_date, e.id LIMIT 1'); $s->execute(['p' => $pid]);
    return $s->fetch(PDO::FETCH_ASSOC) ?: null;
}

function cptf_event_row(PDO $pdo, int $id): ?array
{
    $priv = in_array('is_private', array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true) ? 'e.is_private' : '0';
    $s = $pdo->prepare("SELECT e.id, e.title, e.date_text, e.year, e.person_id, $priv AS is_private, t.label, pl.name AS place, pl.latitude AS lat, pl.longitude AS lon, f.partner1_id, f.partner2_id
        FROM events e LEFT JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id LEFT JOIN families f ON f.id=e.family_id WHERE e.id=?");
    $s->execute([$id]);
    return $s->fetch(PDO::FETCH_ASSOC) ?: null;
}

/** les cases d'un modèle de citation (lib/sources_gestion.php : notaire, cote…), si la table existe */
function cptf_source_model(PDO $pdo, int $id): array
{
    $t = $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='source_models'")->fetchColumn();
    if (!$t) { return []; }
    $s = $pdo->prepare('SELECT fields_json FROM source_models WHERE source_id=?'); $s->execute([$id]);
    $j = json_decode((string) ($s->fetchColumn() ?: '{}'), true);
    return is_array($j) ? $j : [];
}

function cptf_date_text(array $e): string
{
    $d = trim((string) ($e['date_text'] ?? ''));
    return $d !== '' ? $d : (!empty($e['year']) ? (string) (int) $e['year'] : '');
}

/**
 * 🔗 lit une donnée à la source.
 * @return array{st: string, v?: mixed, n?: string, k?: string, id?: int} st : ok (v = la valeur, '' si vide), gone (la source n'existe plus),
 *         hid (cachée en consultation : vivant, confidentiel), none (rien de choisi)
 */
function cptf_resolve(PDO $pdo, string $kind, int $id, string $what): array
{
    if ($id <= 0 || !isset(CPTF_WHAT[$what]) || CPTF_WHAT[$what][0] !== $kind) { return ['st' => 'none']; }
    $vk = CPTF_WHAT[$what][1];
    $place = static fn(array $r) => trim((string) ($r['place'] ?? '')) === '' ? '' : ['text' => trim((string) $r['place']), 'lat' => is_numeric($r['lat'] ?? null) ? (float) $r['lat'] : null, 'lon' => is_numeric($r['lon'] ?? null) ? (float) $r['lon'] : null];
    if ($kind === 'person') {
        if (!function_exists('cpl_person')) { return ['st' => 'none']; }
        $p = cpl_person($pdo, $id);
        if (!empty($p['gone'])) { return ['st' => 'gone', 'k' => 'person', 'id' => $id]; }
        if (!empty($p['hid'])) { return ['st' => 'hid', 'k' => 'person', 'id' => 0]; }
        $base = ['st' => 'ok', 'k' => 'person', 'id' => $id, 'n' => (string) $p['n']];
        if (in_array($what, ['name', 'first_name', 'last_name', 'occupation'], true)) {
            $s = $pdo->prepare('SELECT first_name, last_name, occupation FROM persons WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: [];
            $v = $what === 'name' ? trim(trim((string) ($r['first_name'] ?? '')) . ' ' . trim((string) ($r['last_name'] ?? ''))) : trim((string) ($r[$what] ?? ''));
            return $base + ['v' => $v];
        }
        [$which] = explode('_', $what);
        $e = cptf_person_event($pdo, $id, $which);
        if (!$e) { return $base + ['v' => '']; }
        if (cptf_kiosk() && !empty($e['is_private'])) { return ['st' => 'hid', 'k' => 'person', 'id' => 0]; }
        return $base + ['v' => $vk === 'date' ? cptf_date_text($e) : $place($e), 'ev' => (int) $e['id']];
    }
    if ($kind === 'event') {
        $e = cptf_event_row($pdo, $id);
        if (!$e) { return ['st' => 'gone', 'k' => 'event', 'id' => $id]; }
        if (cptf_kiosk() && (!empty($e['is_private']) || (function_exists('cpl_person_hidden') && (cpl_person_hidden($pdo, (int) $e['person_id']) || cpl_person_hidden($pdo, (int) $e['partner1_id']) || cpl_person_hidden($pdo, (int) $e['partner2_id']))))) {
            return ['st' => 'hid', 'k' => 'event', 'id' => 0];
        }
        $n = trim((string) ($e['title'] ?: $e['label'] ?: 'Événement'));
        $v = $what === 'ev_date' ? cptf_date_text($e) : ($what === 'ev_place' ? $place($e) : $n);
        return ['st' => 'ok', 'k' => 'event', 'id' => $id, 'n' => $n, 'v' => $v];
    }
    // source de la base
    $s = $pdo->prepare('SELECT * FROM sources WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return ['st' => 'gone', 'k' => 'source', 'id' => $id]; }
    $m = in_array($what, ['src_cote', 'src_notary'], true) ? cptf_source_model($pdo, $id) : [];
    $v = match ($what) {
        'src_title' => trim((string) $r['title']), 'src_author' => trim((string) $r['author']), 'src_agency' => trim((string) $r['agency']),
        'src_cote' => trim((string) ($r['archive_cote'] ?? '')) !== '' ? trim((string) $r['archive_cote']) : trim(is_scalar($m['cote'] ?? null) ? (string) $m['cote'] : ''),
        'src_notary' => trim(is_scalar($m['notaire'] ?? null) ? (string) $m['notaire'] : ''),
        default => '',
    };
    return ['st' => 'ok', 'k' => 'source', 'id' => $id, 'n' => trim((string) $r['title']) ?: 'Source', 'v' => $v];
}

/** la valeur lue, mise à la forme du champ (un Lieu garde {text, lat, lon} ; les autres un texte) */
function cptf_shape(string $ftype, mixed $v): mixed
{
    if ($ftype === 'place') { return is_array($v) ? $v : (trim((string) $v) === '' ? '' : ['text' => trim((string) $v), 'lat' => null, 'lon' => null]); }
    return is_array($v) ? (string) ($v['text'] ?? '') : (string) $v;
}
function cptf_val_text(mixed $v): string { return trim(is_array($v) ? (string) ($v['text'] ?? '') : (is_scalar($v) ? (string) $v : '')); }

/** un champ lié : la source qu'il lit, d'après les valeurs brutes du bloc (ou de la ligne du groupe) ; [genre, id] ou null */
function cptf_link_source(array $f, array $siblings, array $data, int $personId): ?array
{
    $from = (string) ($f['linkFrom'] ?? ''); $what = (string) ($f['linkWhat'] ?? '');
    if ($from === '' || !isset(CPTF_WHAT[$what]) || !in_array((string) ($f['type'] ?? ''), CPTF_LINK_TYPES, true)) { return null; }
    if ($from === 'self') { return CPTF_WHAT[$what][0] === 'person' ? ['person', $personId] : null; }
    foreach ($siblings as $s) {
        if (($s['key'] ?? '') !== $from) { continue; }
        $kind = CPTF_FROM_KIND[(string) ($s['type'] ?? '')] ?? null;
        if (!$kind || $kind !== CPTF_WHAT[$what][0]) { return null; }
        return [$kind, cptf_from_id((string) $s['type'], $data[$from] ?? null)];
    }
    return null;
}

/** 🔒 la personne de la fiche est-elle vivante ou confidentielle ? (enqb_person, comme l'export) */
function cptf_person_private(PDO $pdo, int $pid): bool
{
    if (!function_exists('enqb_person')) { require_once __DIR__ . '/enquete_blocs.php'; }
    $p = enqb_person($pdo, $pid);
    return !$p || $p['living'] || $p['private'];
}

/**
 * Une ligne de bloc lue pour la fiche (custom_blocks_for_person, avant la relecture des noms) :
 *  - 🔒 groupe privé (priv) : hors de « data » ; pour le propriétaire, dans private_notes (une personne décédée seulement) ; sinon rien ;
 *  - 🔗 champs liés : la valeur lue à la source ; e._linked[chemin] = {st, k, id, n} ; e._links = les liaisons détachées.
 * Une valeur lue qui a changé est notée dans la ligne (la dernière valeur connue), jamais en consultation.
 */
function cptf_links_resolve(PDO $pdo, array $fields, array &$e, int $personId): void
{
    if (!is_array($e['data'] ?? null)) { return; }
    $kiosk = cptf_kiosk();
    $links = is_array($e['data']['_links'] ?? null) ? $e['data']['_links'] : [];
    unset($e['data']['_links']);
    if ($links) { $e['_links'] = $links; }
    // 🔒 groupes privés (santé…)
    foreach ($fields as $f) {
        if (($f['type'] ?? '') !== 'group' || empty($f['priv'])) { continue; }
        $k = (string) $f['key'];
        if (!array_key_exists($k, $e['data'])) { continue; }
        $v = $e['data'][$k]; unset($e['data'][$k]);
        if ($kiosk) { continue; }
        if (cptf_person_private($pdo, $personId)) { $e['_privhid'][$k] = 1; continue; } // vivant ou confidentiel : rien de montré (gardé dans la base)
        $e['private_notes'][$k] = $v;
    }
    $patch = []; // [chemin => valeur] à noter comme dernière valeur connue
    $one = static function (array $f, array $siblings, array $data, string $path) use ($pdo, $personId, $links, &$patch): ?array {
        if (($links[$path] ?? '') === 'off') { return ['st' => 'off']; }
        $src = cptf_link_source($f, $siblings, $data, $personId);
        if (!$src) { return null; }
        $r = cptf_resolve($pdo, $src[0], (int) $src[1], (string) $f['linkWhat']);
        if ($r['st'] === 'none') { return null; }
        $cur = $data[$f['key']] ?? '';
        if ($r['st'] === 'ok') {
            $nv = cptf_shape((string) $f['type'], $r['v']);
            if (cptf_val_text($nv) === '' && cptf_val_text($cur) !== '') { $r['st'] = 'gone'; $r['empty'] = 1; return $r; } // vidée à la source : la dernière valeur connue reste (⚠)
            if (cptf_val_text($nv) !== cptf_val_text($cur)) { $patch[$path] = $nv; }
            $r['v'] = $nv;
        }
        return $r;
    };
    $info = static fn(array $r) => array_filter(['st' => $r['st'], 'k' => $r['k'] ?? '', 'id' => (int) ($r['id'] ?? 0), 'n' => (string) ($r['n'] ?? ''), 'empty' => (int) ($r['empty'] ?? 0)], static fn($x) => $x !== '' && $x !== 0);
    $raw = $e['data'];
    foreach ($fields as $f) {
        $k = (string) ($f['key'] ?? '');
        if (!empty($f['linkFrom'])) {
            $r = $one($f, $fields, $raw, $k);
            if ($r) {
                if ($r['st'] === 'ok') { $e['data'][$k] = $r['v']; }
                if ($r['st'] === 'hid') { $e['data'][$k] = ''; }
                $e['_linked'][$k] = $info($r);
            }
        }
        if (($f['type'] ?? '') !== 'group' || !is_array($e['data'][$k] ?? null) || !function_exists('champs_plus_group_subs')) { continue; }
        $subs = array_values(array_filter(champs_plus_group_subs($f['sub'] ?? []), static fn($s) => !empty($s['linkFrom'])));
        if (!$subs) { continue; }
        $all = champs_plus_group_subs($f['sub'] ?? []);
        foreach ($e['data'][$k] as $i => $row) {
            if (!is_array($row)) { continue; }
            $rid = (string) ($row['_id'] ?? '');
            foreach ($subs as $s) {
                $r = $one($s, $all, $row, $k . '/' . $rid . '/' . $s['key']);
                if (!$r) { continue; }
                if ($r['st'] === 'ok') { $e['data'][$k][$i][$s['key']] = $r['v']; }
                if ($r['st'] === 'hid') { $e['data'][$k][$i][$s['key']] = ''; }
                $e['data'][$k][$i]['_lk'][$s['key']] = $info($r);
            }
        }
    }
    if ($patch && !$kiosk && (int) ($e['id'] ?? 0) > 0) { cptf_links_note($pdo, (int) $e['id'], $patch); }
}

/** note la dernière valeur lue dans la ligne enregistrée (sans toucher à la date de modification ni au reste) */
function cptf_links_note(PDO $pdo, int $entryId, array $patch): void
{
    try {
        $s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$entryId]);
        $d = json_decode((string) ($s->fetchColumn() ?: ''), true);
        if (!is_array($d)) { return; }
        foreach ($patch as $path => $v) {
            $p = explode('/', (string) $path);
            if (count($p) === 1) { $d[$p[0]] = $v; continue; }
            if (count($p) !== 3 || !is_array($d[$p[0]] ?? null)) { continue; }
            foreach ($d[$p[0]] as $i => $row) { if (is_array($row) && (string) ($row['_id'] ?? '') === $p[1]) { $d[$p[0]][$i][$p[2]] = $v; } }
        }
        $pdo->prepare('UPDATE custom_block_entries SET data_json=? WHERE id=?')->execute([json_encode($d, JSON_UNESCAPED_UNICODE), $entryId]);
    } catch (Throwable $e) { error_log('[champs_plus_toutfaits] ' . $e->getMessage()); }
}

/**
 * Une ligne enregistrée (save_custom_block_entry) : les liaisons détachées sont gardées (data._links), « Détacher » (data._linkOff)
 * et « Relier de nouveau » (data._linkOn) appliqués ; 🔒 un groupe privé que la fenêtre n'envoie pas (vivant : rien de montré) garde son contenu.
 */
function cptf_links_keep(PDO $pdo, int $id, int $blockId, array $fields, array $in, array &$clean): void
{
    $old = [];
    if ($id) { $s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=? AND block_id=?'); $s->execute([$id, $blockId]); $old = json_decode((string) ($s->fetchColumn() ?: '{}'), true) ?: []; }
    foreach ($fields as $f) {
        if (($f['type'] ?? '') === 'group' && !empty($f['priv']) && !array_key_exists($f['key'], $in) && array_key_exists($f['key'], $old)) { $clean[$f['key']] = $old[$f['key']]; }
    }
    $links = is_array($old['_links'] ?? null) ? $old['_links'] : [];
    $paths = static fn($x) => array_values(array_filter(array_map(static fn($k) => is_scalar($k) ? (string) $k : '', is_array($x) ? array_slice($x, 0, 400) : []), static fn($k) => preg_match('/^[a-z0-9_]{1,40}(\/[a-z0-9]{3,16}\/[a-z0-9_]{1,40})?$/', $k) === 1));
    foreach ($paths($in['_linkOff'] ?? []) as $p) { $links[$p] = 'off'; }
    foreach ($paths($in['_linkOn'] ?? []) as $p) { unset($links[$p]); }
    // seulement des chemins qui existent encore (champ lié, ligne encore là)
    $byKey = array_column($fields, null, 'key');
    foreach (array_keys($links) as $p) {
        $x = explode('/', (string) $p); $f = $byKey[$x[0]] ?? null; $ok = false;
        if ($f && count($x) === 1) { $ok = !empty($f['linkFrom']); }
        elseif ($f && count($x) === 3 && ($f['type'] ?? '') === 'group') {
            foreach (is_array($clean[$x[0]] ?? null) ? $clean[$x[0]] : [] as $row) { if (is_array($row) && (string) ($row['_id'] ?? '') === $x[1]) { $ok = true; break; } }
        }
        if (!$ok || $links[$p] !== 'off') { unset($links[$p]); }
    }
    unset($clean['_links']);
    if ($links) { $clean['_links'] = $links; }
}

/**
 * 🔗 « Modifier aussi dans la fiche » : écrit la donnée d'origine (personne, événement, source). Renvoie l'ancienne valeur (↶ Annuler :
 * la page renvoie cette ancienne valeur). Jamais en consultation (kiosk_guard) ; une fiche verrouillée reste telle quelle.
 */
function cptf_link_push(PDO $pdo, array $data): array
{
    if (cptf_kiosk()) { throw new RuntimeException('Mode consultation : rien ne se modifie.'); }
    $kind = (string) ($data['kind'] ?? ''); $id = (int) ($data['id'] ?? 0); $what = (string) ($data['what'] ?? '');
    if ($id <= 0 || !isset(CPTF_WHAT[$what]) || CPTF_WHAT[$what][0] !== $kind) { throw new RuntimeException('Donnée d’origine inconnue.'); }
    $raw = $data['value'] ?? '';
    $val = champs_plus_txt(is_array($raw) ? ($raw['text'] ?? '') : $raw, 300);
    $before = cptf_resolve($pdo, $kind, $id, $what);
    if ($before['st'] === 'gone') { throw new RuntimeException('La donnée d’origine n’existe plus.'); }
    $prev = cptf_val_text($before['v'] ?? '');
    $vk = CPTF_WHAT[$what][1];
    $tr = static fn(string $t, array $v = []) => function_exists('i18n_t') ? i18n_t($t, $v) : $t;
    $setEvent = static function (int $eid, string $vk, string $val) use ($pdo): void {
        if (function_exists('assert_event_unlocked')) { assert_event_unlocked($pdo, $eid); }
        if ($vk === 'date') {
            $s = $pdo->prepare('SELECT date_calendar FROM events WHERE id=?'); $s->execute([$eid]); $cal = (string) ($s->fetchColumn() ?: 'gregorian');
            if (function_exists('event_year_and_converted')) { [$year, $conv, $sort] = event_year_and_converted($val, '', $cal); }
            else { $year = preg_match('/\b(\d{3,4})\b/', $val, $m) ? (int) $m[1] : null; $conv = ''; $sort = $year ? sprintf('%04d-00-00', $year) : null; }
            $pdo->prepare('UPDATE events SET date_text=?, year=?, date_converted=?, sort_date=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$val, $year, $conv, $sort, $eid]);
        } elseif ($vk === 'place') {
            $pid = $val === '' ? null : (function_exists('find_or_create_place') ? find_or_create_place($pdo, $val) : null);
            if ($val !== '' && !$pid) { throw new RuntimeException('Lieu introuvable.'); }
            $pdo->prepare('UPDATE events SET place_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$pid, $eid]);
        } else {
            $pdo->prepare('UPDATE events SET title=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$val, $eid]);
        }
    };
    if ($kind === 'person') {
        if ($before['st'] !== 'ok') { throw new RuntimeException('Donnée d’origine inconnue.'); }
        if (function_exists('assert_person_unlocked')) { assert_person_unlocked($pdo, $id); }
        if ($what === 'name') { throw new RuntimeException($tr('Change le prénom et le nom séparément, sur la fiche.')); }
        if (in_array($what, ['first_name', 'last_name', 'occupation'], true)) {
            $pdo->prepare("UPDATE persons SET $what=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$val, $id]);
        } else {
            $ev = (int) ($before['ev'] ?? 0);
            if ($ev <= 0) { throw new RuntimeException($tr('Pas encore d’événement sur la fiche pour cette donnée : ajoute-le d’abord dans la fiche.')); }
            $setEvent($ev, $vk, $val);
        }
        log_change($pdo, 'person', $id, 'update', 'Donnée modifiée depuis un champ lié (' . $what . ')');
    } elseif ($kind === 'event') {
        $setEvent($id, $vk, $val);
        log_change($pdo, 'event', $id, 'update', 'Événement modifié depuis un champ lié (' . $what . ')');
    } else {
        if (in_array($what, ['src_title', 'src_author', 'src_agency'], true)) {
            $col = ['src_title' => 'title', 'src_author' => 'author', 'src_agency' => 'agency'][$what];
            $pdo->prepare("UPDATE sources SET $col=? WHERE id=?")->execute([$val, $id]);
        } elseif ($what === 'src_cote' && in_array('archive_cote', array_column($pdo->query('PRAGMA table_info(sources)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true)) {
            $pdo->prepare('UPDATE sources SET archive_cote=? WHERE id=?')->execute([$val, $id]);
        } else { // le notaire : une case du modèle de citation « Acte notarié » (lib/sources_gestion.php)
            if (function_exists('srcm_ensure')) { srcm_ensure($pdo); }
            $m = cptf_source_model($pdo, $id); $m['notaire'] = $val;
            $pdo->prepare("INSERT INTO source_models(source_id, model, fields_json, updated_at) VALUES(?, 'notaire', ?, CURRENT_TIMESTAMP)
                ON CONFLICT(source_id) DO UPDATE SET fields_json=excluded.fields_json, updated_at=CURRENT_TIMESTAMP")->execute([$id, json_encode($m, JSON_UNESCAPED_UNICODE)]);
        }
        log_change($pdo, 'source', $id, 'update', 'Source modifiée depuis un champ lié (' . $what . ')');
    }
    $after = cptf_resolve($pdo, $kind, $id, $what);
    return ['ok' => true, 'prev' => $prev, 'value' => cptf_val_text($after['v'] ?? ''), 'n' => (string) ($after['n'] ?? '')];
}
