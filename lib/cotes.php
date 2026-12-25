<?php
declare(strict_types=1);

/**
 * 🏷 Les cotes d'archives (« 3 E 123 », « GR 1 K 205 »…) : une fiche par cote, pour qu'elle soit reconnue partout où elle revient
 * (page d'une enquête, champs des pistes, documents, sources), quelle que soit l'écriture (« GR 1 K 205 », « GR1K205 », « gr 1 k 205 »).
 *
 * Pourquoi un petit registre à part (archive_cotes) plutôt qu'une source : une cote n'est pas forcément une source citée (on la note
 * avant de l'avoir consultée, elle peut ne rien donner) ; elle a un état (à consulter, commandée, reçue…), une date de consultation,
 * des dates couvertes, une sorte de document, d'autres écritures (« fusionner ») — des champs que les sources n'ont pas. Elle se relie
 * à ce qui existe déjà, sans rien recopier : la source qui porte cette cote (sources.archive_cote, reconnue toute seule), un recueil
 * (recueils.reference), un service d'archives (archive_services), des personnes, lieux, événements et médias.
 *
 *  GET  enquetes_plus&op=cote_get&cote= | &id=   → la fiche (ou null) et ce qui porte déjà cette cote (source, recueil)
 *  GET  enquetes_plus&op=cotes_list              → toutes les cotes connues (fiches, sources, recueils, textes des enquêtes et pistes)
 *  GET  enquetes_plus&op=cotes_known             → les cotes à reconnaître dans un texte (fiches, autres écritures, sources, recueils)
 *  POST enquetes_plus {op: cote_save | cote_restore | cote_merge | cote_merge_undo}   (↶ Annuler : restore / merge_undo)
 * Essai : tests/test-enquete-blocs.js (🏷)
 */

const COTE_STATES = ['todo', 'seen', 'ordered', 'received', 'none'];
const COTE_DOC_TYPES = ['etat_civil', 'paroissial', 'notarial', 'recensement', 'militaire', 'cadastre', 'judiciaire', 'hospitalier', 'presse', 'correspondance', 'plan', 'photo', 'autre'];
const COTE_LINK_KINDS = ['person', 'place', 'event', 'media'];
/** les cotes dans un texte (comme COTE_RE de heritage-enquete-perso.js) */
const COTE_RE_PHP = '/(?<![\p{L}\p{N}\/.,-])(?:GR\s?\d{1,3}\s?[A-Z]{1,2}\s?\d{1,6}|\d{1,4}\s?(?:ETP|EDT|Fi|Mi|E|M|J|W|Q|P|R|S|T|U|V|X|Z|L|K|H|G|F|D|C|B|O|Y)\s?\d{1,6})(?:\s?\/\s?\d{1,5})?(?![\p{L}\p{N}])/u';

function cotes_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_cotes (id INTEGER PRIMARY KEY AUTOINCREMENT, cote TEXT NOT NULL DEFAULT '', cote_key TEXT NOT NULL DEFAULT '',
        aliases TEXT NOT NULL DEFAULT '[]', title TEXT NOT NULL DEFAULT '', archive_service_id INTEGER, series TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '',
        dates TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', doc_type TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
        consulted_on TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT '', source_id INTEGER, recueil_id INTEGER, media_json TEXT NOT NULL DEFAULT '[]',
        links_json TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_archive_cotes_key ON archive_cotes(cote_key)');
    $done = true;
}

/** la clé de comparaison : sans casse, sans accents, sans espaces, points, tirets ni barres (« GR 1 K 205 » = « gr1k205 ») */
function cote_key(string $s): string
{
    $s = mb_strtolower(trim($s));
    if (function_exists('iconv')) { $t = @iconv('UTF-8', 'ASCII//TRANSLIT', $s); if ($t !== false) { $s = $t; } }
    return mb_substr(preg_replace('/[^a-z0-9]+/', '', $s) ?? '', 0, 60);
}

function cotes_has(PDO $pdo, string $t, string $c = ''): bool
{
    try {
        if ($c === '') { $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]); return (bool) $s->fetchColumn(); }
        return in_array($c, array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
    } catch (Throwable $_) { return false; }
}

function cote_dec(string $j): array { $v = json_decode($j, true); return is_array($v) ? $v : []; }

/** une adresse http(s) seulement, sans les paramètres de pistage (utm_*, fbclid…) */
function cote_url(string $u): string
{
    $u = trim($u);
    if ($u === '' || !preg_match('~^https?://[^\s"<>]+$~i', $u)) { return ''; }
    $p = parse_url($u); if (!$p || empty($p['host'])) { return ''; }
    if (!empty($p['query'])) {
        parse_str($p['query'], $q);
        foreach (array_keys($q) as $k) { if (preg_match('/^(utm_[a-z_]*|fbclid|gclid|gclsrc|dclid|msclkid|yclid|igshid|mc_cid|mc_eid|_ga|_gl|mkt_tok|srsltid)$/i', (string) $k)) { unset($q[$k]); } }
        $base = preg_replace('/\?.*$/', '', $u) ?? $u; $frag = isset($p['fragment']) ? '#' . $p['fragment'] : '';
        $base = preg_replace('/#.*$/', '', $base) ?? $base;
        $u = $base . ($q ? '?' . http_build_query($q) : '') . $frag;
    }
    return mb_substr($u, 0, 1000);
}

/** la fiche telle qu'on la montre : décodée, avec les noms de ce qui est relié */
function cote_out(PDO $pdo, array $r): array
{
    $one = static function (string $sql, $id) use ($pdo) { if (!$id) { return ''; } try { $s = $pdo->prepare($sql); $s->execute([(int) $id]); return (string) ($s->fetchColumn() ?: ''); } catch (Throwable $_) { return ''; } };
    $links = [];
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    foreach (cote_dec((string) $r['links_json']) as $l) {
        if (!is_array($l) || !in_array($l['kind'] ?? '', COTE_LINK_KINDS, true) || !(int) ($l['id'] ?? 0)) { continue; }
        $id = (int) $l['id'];
        $label = match ($l['kind']) {
            'person' => $kiosk && $one('SELECT is_private FROM persons WHERE id=?', $id) === '1' ? 'Fiche confidentielle' : $one("SELECT trim(COALESCE(first_name,'')||' '||COALESCE(last_name,'')) FROM persons WHERE id=?", $id), // 🔒 en consultation : jamais le nom d'une fiche confidentielle
            'place' => $one('SELECT name FROM places WHERE id=?', $id),
            'event' => $one("SELECT t.label || CASE WHEN e.date_text<>'' THEN ' — ' || e.date_text ELSE '' END FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.id=?", $id),
            'media' => $one("SELECT COALESCE(NULLIF(title,''), filename) FROM media WHERE id=?", $id),
            default => '',
        };
        if ($label !== '') { $links[] = ['kind' => $l['kind'], 'id' => $id, 'label' => $label]; }
    }
    $svc = (int) ($r['archive_service_id'] ?? 0);
    return ['id' => (int) $r['id'], 'cote' => (string) $r['cote'], 'key' => (string) $r['cote_key'], 'aliases' => array_values(array_filter(cote_dec((string) $r['aliases']), 'is_string')),
        'title' => (string) $r['title'], 'archive_service_id' => $svc ?: null, 'service' => $svc && cotes_has($pdo, 'archive_services') ? $one('SELECT COALESCE(NULLIF(short_name,\'\'), name) FROM archive_services WHERE id=?', $svc) : '',
        'series' => (string) $r['series'], 'url' => (string) $r['url'], 'dates' => (string) $r['dates'], 'description' => (string) $r['description'], 'doc_type' => (string) $r['doc_type'],
        'note' => (string) $r['note'], 'consulted_on' => (string) $r['consulted_on'], 'state' => (string) $r['state'],
        'source_id' => (int) ($r['source_id'] ?? 0) ?: null, 'source' => $one('SELECT title FROM sources WHERE id=?', $r['source_id'] ?? 0),
        'recueil_id' => (int) ($r['recueil_id'] ?? 0) ?: null, 'recueil' => cotes_has($pdo, 'recueils') ? $one('SELECT title FROM recueils WHERE id=?', $r['recueil_id'] ?? 0) : '',
        'links' => $links, 'updated_at' => (string) $r['updated_at']];
}

/** la fiche d'une cote (par sa clé, ou une de ses autres écritures) */
function cote_find(PDO $pdo, string $key): ?array
{
    if ($key === '' || !db_table_exists($pdo, 'archive_cotes')) { return null; } // 🔒 une lecture ne crée rien : sans la table, rien à montrer
    $s = $pdo->prepare('SELECT * FROM archive_cotes WHERE cote_key=? OR aliases LIKE ? LIMIT 1'); $s->execute([$key, '%"' . $key . '"%']);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ?: null;
}

/** ce qui porte déjà cette cote : une source (archive_cote), un recueil (reference) */
function cote_carriers(PDO $pdo, array $keys): array
{
    $keys = array_values(array_filter(array_unique($keys))); $out = ['source' => null, 'recueil' => null];
    if (!$keys) { return $out; }
    if (cotes_has($pdo, 'sources', 'archive_cote')) {
        foreach ($pdo->query("SELECT id, title, archive_cote FROM sources WHERE archive_cote<>'' ORDER BY id")->fetchAll(PDO::FETCH_ASSOC) as $r) { if (in_array(cote_key((string) $r['archive_cote']), $keys, true)) { $out['source'] = ['id' => (int) $r['id'], 'title' => (string) $r['title']]; break; } }
    }
    if (cotes_has($pdo, 'recueils')) {
        foreach ($pdo->query("SELECT id, title, reference FROM recueils WHERE reference<>'' ORDER BY id")->fetchAll(PDO::FETCH_ASSOC) as $r) { if (in_array(cote_key((string) $r['reference']), $keys, true)) { $out['recueil'] = ['id' => (int) $r['id'], 'title' => (string) $r['title']]; break; } }
    }
    return $out;
}

function cote_get(PDO $pdo, array $q): array
{
    $id = safe_int($q['id'] ?? 0); $has = db_table_exists($pdo, 'archive_cotes'); // 🔒 une lecture ne crée rien : sans la table, rien à montrer
    if (!$has) { $r = null; }
    elseif ($id) { $s = $pdo->prepare('SELECT * FROM archive_cotes WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor(); }
    else { $r = cote_find($pdo, cote_key((string) ($q['cote'] ?? ''))); }
    $rec = $r ? cote_out($pdo, $r) : null;
    $keys = $rec ? [$rec['key'], ...$rec['aliases']] : [cote_key((string) ($q['cote'] ?? ''))];
    return ['record' => $rec, 'carriers' => cote_carriers($pdo, $keys), 'states' => COTE_STATES, 'doc_types' => COTE_DOC_TYPES];
}

/** les champs d'une fiche, propres */
function cote_fields(array $d): array
{
    $t = static fn($k, $n = 300) => mb_substr(trim(str_replace("\r\n", "\n", (string) ($d[$k] ?? ''))), 0, $n);
    $links = [];
    foreach ((array) ($d['links'] ?? []) as $l) { if (is_array($l) && in_array($l['kind'] ?? '', COTE_LINK_KINDS, true) && (int) ($l['id'] ?? 0) > 0) { $links[] = ['kind' => $l['kind'], 'id' => (int) $l['id']]; } }
    $links = array_slice(array_values(array_unique($links, SORT_REGULAR)), 0, 200);
    $consulted = trim((string) ($d['consulted_on'] ?? ''));
    return ['cote' => $t('cote', 80), 'title' => $t('title', 300), 'archive_service_id' => safe_int($d['archive_service_id'] ?? 0) ?: null, 'series' => $t('series', 200),
        'url' => cote_url((string) ($d['url'] ?? '')), 'dates' => $t('dates', 120), 'description' => $t('description', 8000),
        'doc_type' => in_array($d['doc_type'] ?? '', COTE_DOC_TYPES, true) ? (string) $d['doc_type'] : '', 'note' => $t('note', 8000),
        'consulted_on' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $consulted) ? $consulted : '', 'state' => in_array($d['state'] ?? '', COTE_STATES, true) ? (string) $d['state'] : '',
        'source_id' => safe_int($d['source_id'] ?? 0) ?: null, 'recueil_id' => safe_int($d['recueil_id'] ?? 0) ?: null, 'links_json' => json_encode($links, JSON_UNESCAPED_UNICODE)];
}

const COTE_COLS = ['cote', 'cote_key', 'aliases', 'title', 'archive_service_id', 'series', 'url', 'dates', 'description', 'doc_type', 'note', 'consulted_on', 'state', 'source_id', 'recueil_id', 'media_json', 'links_json'];

function cote_write(PDO $pdo, int $id, array $f): int
{
    $f = array_intersect_key($f, array_flip(COTE_COLS));
    if ($id) {
        $set = implode(',', array_map(static fn($k) => "$k=?", array_keys($f)));
        $pdo->prepare("UPDATE archive_cotes SET $set, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([...array_values($f), $id]);
        return $id;
    }
    $pdo->prepare('INSERT INTO archive_cotes(' . implode(',', array_keys($f)) . ') VALUES(' . implode(',', array_fill(0, count($f), '?')) . ')')->execute(array_values($f));
    return (int) $pdo->lastInsertId();
}

/** ✎ enregistrer la fiche d'une cote (nouvelle, ou celle qui a déjà cette cote) ; « before » pour ↶ Annuler */
function cote_save(PDO $pdo, array $d): array
{
    cotes_ensure($pdo);
    $f = cote_fields($d);
    $key = cote_key($f['cote']);
    if (strlen($key) < 2) { throw new LcndaBadInput('Écris la cote (au moins deux lettres ou chiffres).'); }
    $id = safe_int($d['id'] ?? 0);
    $other = cote_find($pdo, $key);
    if ($id && $other && (int) $other['id'] !== $id) { throw new LcndaBadInput('Cette cote a déjà sa fiche : « ' . ($other['title'] ?: $other['cote']) . ' ».'); }
    if (!$id && $other) { $id = (int) $other['id']; }
    $before = null;
    if ($id) { $s = $pdo->prepare('SELECT * FROM archive_cotes WHERE id=?'); $s->execute([$id]); $before = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor(); if (!$before) { $id = 0; } }
    $f['cote_key'] = $key;
    // la source qui porte déjà cette cote : reliée toute seule si on n'en a pas choisi
    if (!$f['source_id']) { $c = cote_carriers($pdo, [$key]); if ($c['source']) { $f['source_id'] = $c['source']['id']; } if (!$f['recueil_id'] && $c['recueil']) { $f['recueil_id'] = $c['recueil']['id']; } }
    $id = cote_write($pdo, $id, $f);
    if (function_exists('log_change')) { log_change($pdo, 'archive_cote', $id, $before ? 'update' : 'create', 'Cote ' . $f['cote'], $before ?: null, $f); }
    $s = $pdo->prepare('SELECT * FROM archive_cotes WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return ['id' => $id, 'record' => cote_out($pdo, $r), 'before' => $before ?: null];
}

/** ↶ une fiche : celle d'avant, ou plus de fiche (une fiche toute neuve) */
function cote_restore(PDO $pdo, array $d): array
{
    cotes_ensure($pdo);
    $id = safe_int($d['id'] ?? 0); $before = is_array($d['before'] ?? null) ? $d['before'] : null;
    if (!$before) { $pdo->prepare('DELETE FROM archive_cotes WHERE id=?')->execute([$id]); return ['ok' => true, 'deleted' => $id]; }
    $f = array_intersect_key($before, array_flip(COTE_COLS));
    // 🔒 « before » vient de l'écran : chaque champ repasse par les mêmes règles qu'à l'enregistrement (texte, longueur, adresse http(s), listes JSON)
    foreach ($f as $k => $v) {
        if (in_array($k, ['archive_service_id', 'source_id', 'recueil_id'], true)) { continue; }
        if (!is_scalar($v) && $v !== null) { $v = ''; }
        $v = (string) $v;
        if (in_array($k, ['aliases', 'media_json', 'links_json'], true)) { $j = json_decode($v, true); $v = is_array($j) ? (string) json_encode(array_slice(array_values($j), 0, 400), JSON_UNESCAPED_UNICODE) : '[]'; }
        elseif ($k === 'url') { $v = cote_url($v); }
        else { $v = mb_substr($v, 0, in_array($k, ['description', 'note'], true) ? 8000 : 300); }
        $f[$k] = $v;
    }
    if (isset($f['doc_type']) && !in_array($f['doc_type'], COTE_DOC_TYPES, true)) { $f['doc_type'] = ''; }
    if (isset($f['state']) && !in_array($f['state'], COTE_STATES, true)) { $f['state'] = ''; }
    foreach (['archive_service_id', 'source_id', 'recueil_id'] as $k) { $f[$k] = isset($f[$k]) && is_scalar($f[$k]) && (int) $f[$k] ? (int) $f[$k] : null; }
    foreach (COTE_COLS as $k) { if (!array_key_exists($k, $f)) { $f[$k] = in_array($k, ['archive_service_id', 'source_id', 'recueil_id'], true) ? null : (in_array($k, ['aliases', 'media_json', 'links_json'], true) ? '[]' : ''); } }
    $exists = $pdo->prepare('SELECT 1 FROM archive_cotes WHERE id=?'); $exists->execute([$id]); $there = (bool) $exists->fetchColumn(); $exists->closeCursor();
    if ($there) { cote_write($pdo, $id, $f); }
    else { $pdo->prepare('INSERT INTO archive_cotes(id,' . implode(',', array_keys($f)) . ') VALUES(?,' . implode(',', array_fill(0, count($f), '?')) . ')')->execute([$id, ...array_values($f)]); }
    return ['ok' => true, 'id' => $id];
}

/** ⇄ fusionner deux écritures d'une même cote : « from » (une fiche, ou une écriture sans fiche) devient une autre écriture de « into » */
function cote_merge(PDO $pdo, array $d): array
{
    cotes_ensure($pdo);
    $into = safe_int($d['into_id'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM archive_cotes WHERE id=?'); $s->execute([$into]); $a = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$a) { throw new RuntimeException('Fiche de cote introuvable.'); }
    $fromId = safe_int($d['from_id'] ?? 0); $b = null;
    if ($fromId) { $s->execute([$fromId]); $b = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor(); if (!$b || $fromId === $into) { throw new RuntimeException('Rien à fusionner.'); } }
    $fromKey = $b ? (string) $b['cote_key'] : cote_key((string) ($d['from_cote'] ?? ''));
    if (strlen($fromKey) < 2 || $fromKey === $a['cote_key']) { throw new LcndaBadInput('Rien à fusionner : c’est déjà la même cote.'); }
    $aliases = array_values(array_unique(array_filter([...cote_dec((string) $a['aliases']), $fromKey, ...($b ? cote_dec((string) $b['aliases']) : [])], static fn($k) => is_string($k) && $k !== '' && $k !== $a['cote_key'])));
    $f = ['aliases' => json_encode($aliases)];
    if ($b) { // ce que la fiche gardée n'a pas, elle le prend de l'autre
        foreach (['title', 'series', 'url', 'dates', 'description', 'doc_type', 'note', 'consulted_on', 'state'] as $k) { if ((string) $a[$k] === '' && (string) $b[$k] !== '') { $f[$k] = $b[$k]; } }
        foreach (['description', 'note'] as $k) { if ((string) $a[$k] !== '' && (string) $b[$k] !== '' && !str_contains((string) $a[$k], (string) $b[$k])) { $f[$k] = $a[$k] . "\n\n" . $b['cote'] . ' : ' . $b[$k]; } } // deux textes : l'un à la suite de l'autre
        foreach (['archive_service_id', 'source_id', 'recueil_id'] as $k) { if (!(int) $a[$k] && (int) $b[$k]) { $f[$k] = (int) $b[$k]; } }
        $f['links_json'] = json_encode(array_values(array_unique([...cote_dec((string) $a['links_json']), ...cote_dec((string) $b['links_json'])], SORT_REGULAR)));
        $pdo->prepare('DELETE FROM archive_cotes WHERE id=?')->execute([(int) $b['id']]);
    }
    cote_write($pdo, $into, $f);
    return ['ok' => true, 'into' => $into, 'before_into' => $a, 'before_from' => $b];
}

/** ↶ une fusion : la fiche gardée telle qu'avant, l'autre fiche revient (même numéro) */
function cote_merge_undo(PDO $pdo, array $d): array
{
    if (is_array($d['before_from'] ?? null)) { $b = $d['before_from']; cote_restore($pdo, ['id' => (int) $b['id'], 'before' => $b]); }
    if (is_array($d['before_into'] ?? null)) { $a = $d['before_into']; cote_restore($pdo, ['id' => (int) $a['id'], 'before' => $a]); }
    return ['ok' => true];
}

/** un motif souple pour retrouver une clé dans un texte (« gr1k205 » → « GR 1 K 205 », « gr.1.k.205 »…) */
function cote_flex_re(string $key): string
{
    $chars = preg_split('//u', $key, -1, PREG_SPLIT_NO_EMPTY) ?: [];
    return '/(?<![\p{L}\p{N}])' . implode('[\s.\-\/]*', array_map(static fn($c) => preg_quote($c, '/'), $chars)) . '(?![\p{L}\p{N}])/iu';
}

/** les cotes à reconnaître (fiches et leurs autres écritures, sources, recueils) : {key: {cote, title, record}} */
function cotes_known(PDO $pdo): array
{
    $out = [];
    // lecture : aucune cote encore notée → la table n'est pas créée pour autant (elle l'est à la première cote enregistrée)
    if (cotes_has($pdo, 'archive_cotes')) foreach ($pdo->query('SELECT id, cote, cote_key, aliases, title FROM archive_cotes')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $v = ['cote' => (string) $r['cote'], 'title' => (string) $r['title'], 'record' => (int) $r['id']];
        $out[(string) $r['cote_key']] = $v;
        foreach (cote_dec((string) $r['aliases']) as $k) { if (is_string($k) && $k !== '') { $out[$k] = $v; } }
    }
    if (cotes_has($pdo, 'sources', 'archive_cote')) { foreach ($pdo->query("SELECT title, archive_cote FROM sources WHERE archive_cote<>''") as $r) { $k = cote_key((string) $r['archive_cote']); if (strlen($k) >= 2 && !isset($out[$k])) { $out[$k] = ['cote' => (string) $r['archive_cote'], 'title' => (string) $r['title'], 'record' => 0]; } } }
    if (cotes_has($pdo, 'recueils')) { foreach ($pdo->query("SELECT title, reference FROM recueils WHERE reference<>''") as $r) { $k = cote_key((string) $r['reference']); if (strlen($k) >= 2 && !isset($out[$k])) { $out[$k] = ['cote' => (string) $r['reference'], 'title' => (string) $r['title'], 'record' => 0]; } } }
    return array_slice($out, 0, 3000, true);
}

/** 🏷 la liste des cotes : fiches, sources, recueils, et celles écrites dans les enquêtes et les pistes (« non renseignée ») */
function cotes_list(PDO $pdo): array
{
    $hasCotes = db_table_exists($pdo, 'archive_cotes'); // 🔒 une lecture ne crée rien : sans la table, rien à montrer
    $rows = []; $alias = [];
    $row = static function (string $key, string $cote) use (&$rows) {
        if (!isset($rows[$key])) { $rows[$key] = ['key' => $key, 'cote' => $cote, 'record' => null, 'title' => '', 'service' => '', 'series' => '', 'dates' => '', 'doc_type' => '', 'state' => '', 'consulted_on' => '', 'url' => '',
            'uses' => ['enquetes' => [], 'pistes' => [], 'sources' => [], 'recueils' => []], 'spellings' => []]; }
        if ($cote !== '' && !in_array($cote, $rows[$key]['spellings'], true)) { $rows[$key]['spellings'][] = $cote; }
        return $key;
    };
    foreach ($hasCotes ? $pdo->query('SELECT * FROM archive_cotes ORDER BY id')->fetchAll(PDO::FETCH_ASSOC) : [] as $r) {
        $o = cote_out($pdo, $r); $k = $row($o['key'], $o['cote']);
        $rows[$k] = array_merge($rows[$k], ['cote' => $o['cote'], 'record' => $o['id'], 'title' => $o['title'], 'service' => $o['service'], 'series' => $o['series'], 'dates' => $o['dates'], 'doc_type' => $o['doc_type'], 'state' => $o['state'], 'consulted_on' => $o['consulted_on'], 'url' => $o['url']]);
        foreach ($o['aliases'] as $a) { $alias[$a] = $k; }
        if ($o['source_id']) { $rows[$k]['uses']['sources'][$o['source_id']] = ['id' => $o['source_id'], 'title' => $o['source']]; }
        if ($o['recueil_id']) { $rows[$k]['uses']['recueils'][$o['recueil_id']] = ['id' => $o['recueil_id'], 'title' => $o['recueil']]; }
    }
    $to = static fn(string $k) => $alias[$k] ?? $k;
    if (cotes_has($pdo, 'sources', 'archive_cote')) {
        foreach ($pdo->query("SELECT id, title, archive_cote FROM sources WHERE archive_cote<>''") as $r) { $k = cote_key((string) $r['archive_cote']); if (strlen($k) < 2) { continue; } $k = $row($to($k), (string) $r['archive_cote']); $rows[$k]['uses']['sources'][(int) $r['id']] = ['id' => (int) $r['id'], 'title' => (string) $r['title']]; if ($rows[$k]['title'] === '' && !$rows[$k]['record']) { $rows[$k]['title'] = (string) $r['title']; } }
    }
    if (cotes_has($pdo, 'recueils')) {
        foreach ($pdo->query("SELECT id, title, reference FROM recueils WHERE reference<>''") as $r) { $k = cote_key((string) $r['reference']); if (strlen($k) < 2) { continue; } $k = $row($to($k), (string) $r['reference']); $rows[$k]['uses']['recueils'][(int) $r['id']] = ['id' => (int) $r['id'], 'title' => (string) $r['title']]; if ($rows[$k]['title'] === '' && !$rows[$k]['record']) { $rows[$k]['title'] = (string) $r['title']; } }
    }
    // les textes des enquêtes et des pistes (et le champ « cote » des pistes) : les cotes écrites, et les écritures souples des cotes connues
    $known = array_keys($rows + array_flip(array_keys($alias)));
    $flex = []; foreach ($known as $k) { if (strlen($k) >= 3) { $flex[$k] = cote_flex_re($k); } }
    $scan = static function (string $text) use ($flex): array {
        $found = [];
        if (preg_match_all(COTE_RE_PHP, $text, $m)) { foreach ($m[0] as $c) { $found[cote_key($c)] = preg_replace('/\s+/u', ' ', trim($c)); } }
        foreach ($flex as $k => $re) { if (!isset($found[$k]) && @preg_match($re, $text, $mm)) { $found[$k] = trim($mm[0]); } }
        return $found;
    };
    $invs = $pdo->query('SELECT id, title, question, known_facts, documents FROM investigations')->fetchAll(PDO::FETCH_ASSOC);
    $titles = array_column($invs, 'title', 'id');
    foreach ($invs as $i) {
        foreach ($scan($i['question'] . "\n" . $i['known_facts'] . "\n" . $i['documents']) as $k => $c) { $k = $row($to($k), $c); $rows[$k]['uses']['enquetes'][(int) $i['id']] = ['id' => (int) $i['id'], 'title' => (string) $i['title']]; }
    }
    $fieldCotes = [];
    if (cotes_has($pdo, 'investigation_extras', 'perso')) {
        foreach ($pdo->query("SELECT investigation_id, perso FROM investigation_extras WHERE perso<>''") as $e) { foreach ((array) (json_decode((string) $e['perso'], true)['items'] ?? []) as $iid => $f) { if (is_array($f) && trim((string) ($f['cote'] ?? '')) !== '') { $fieldCotes[(int) $iid] = (string) $f['cote']; } } }
    }
    foreach ($pdo->query('SELECT id, investigation_id, title, notes FROM investigation_items')->fetchAll(PDO::FETCH_ASSOC) as $it) {
        $found = $scan($it['title'] . "\n" . $it['notes']);
        if (isset($fieldCotes[(int) $it['id']])) { $c = $fieldCotes[(int) $it['id']]; $found[cote_key($c)] = $c; }
        foreach ($found as $k => $c) {
            if (strlen($k) < 2) { continue; }
            $k = $row($to($k), $c);
            $rows[$k]['uses']['pistes'][(int) $it['id']] = ['id' => (int) $it['id'], 'investigation_id' => (int) $it['investigation_id'], 'title' => (string) $it['title'], 'investigation' => (string) ($titles[(int) $it['investigation_id']] ?? '')];
            $rows[$k]['uses']['enquetes'][(int) $it['investigation_id']] ??= ['id' => (int) $it['investigation_id'], 'title' => (string) ($titles[(int) $it['investigation_id']] ?? '')];
        }
    }
    $out = [];
    foreach ($rows as $r) { foreach ($r['uses'] as $kk => $v) { $r['uses'][$kk] = array_values($v); } $out[] = $r; }
    usort($out, static fn($a, $b) => strnatcasecmp($a['cote'], $b['cote']));
    return ['rows' => $out, 'states' => COTE_STATES, 'doc_types' => COTE_DOC_TYPES];
}
