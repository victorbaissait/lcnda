<?php
declare(strict_types=1);

/*
 * 🧩 Sortes de champs « 👤 Personnes et liens » (17 à 22) : réglages, valeurs nettoyées et relues côté serveur
 * (le pendant de assets/js/heritage-champs-liens.js ; registre : lib/champs_plus.php).
 *   17 people   : plusieurs personnes avec un rôle      [{id | txt, role, p}]
 *   18 relation : relation entre deux personnes         {a: {id | txt}, b: {id | txt}, rel}
 *   19 event    : un événement de la fiche              {id}
 *   20 sourceref: une source de la base + page / cote   {id, page}
 *   21 archref  : cote d'archives                       {svc: {id | txt}, series, num, url}
 *   22 applink  : un autre élément de l'app             {k: investigation | sheet | tresor | basket | custommap | oldmap | photomap, id}
 * On ne garde que des numéros et du texte court, jamais un nom : les noms et les titres sont relus à l'affichage ('load').
 * 🔒 En consultation (kiosque, appareil invité du réseau, site familial : kiosk_state) une personne vivante (ou probablement vivante)
 * ou une fiche confidentielle n'est jamais nommée : « Personne vivante » / « Fiche confidentielle » à sa place (comme enqb_mini) ;
 * un événement confidentiel ou d'une telle personne, une enquête ou un trésor qui la concerne : cachés de même.
 * Le menu de choix commun gagne deux sortes : ✨ trésors (tresor) et 🧺 paniers (basket) — picker_tresors(), picker_baskets() ci-dessous.
 */

const CPL_APP_KINDS = ['investigation', 'sheet', 'tresor', 'basket', 'custommap', 'oldmap', 'photomap'];

function cpl_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** une personne choisie : ['id' => n] ou ['txt' => nom sans fiche] (numéro, « txt:… », {id}, {txt}) ; null = rien */
function cpl_ref(mixed $v): ?array
{
    if (is_array($v)) {
        if ((int) ($v['id'] ?? 0) > 0) { return ['id' => (int) $v['id']]; }
        $t = champs_plus_txt($v['txt'] ?? '', 80);
        return $t !== '' ? ['txt' => $t] : null;
    }
    if (is_int($v) || (is_string($v) && preg_match('/^\d{1,10}$/', $v))) { return (int) $v > 0 ? ['id' => (int) $v] : null; }
    if (is_string($v) && str_starts_with($v, 'txt:')) { $t = champs_plus_txt(substr($v, 4), 80); return $t !== '' ? ['txt' => $t] : null; }
    return null;
}

/** une personne relue pour l'affichage : {id, n, y} ; cachée en consultation {id: 0, n: 'Personne vivante', hid: 1} */
function cpl_person(PDO $pdo, int $id): array
{
    static $memo = [];
    $key = $id . (cpl_kiosk() ? 'k' : '');
    if (isset($memo[$key])) { return $memo[$key]; }
    if (!function_exists('enqb_person')) { require_once __DIR__ . '/enquete_blocs.php'; }
    $p = $id > 0 ? enqb_person($pdo, $id) : null;
    if (!$p) { $out = ['id' => 0, 'n' => 'Fiche supprimée', 'gone' => 1]; }
    elseif (cpl_kiosk() && ($p['private'] || $p['living'])) { $out = ['id' => 0, 'n' => $p['private'] ? 'Fiche confidentielle' : 'Personne vivante', 'hid' => 1]; }
    else { $out = ['id' => (int) $p['id'], 'n' => $p['name'] !== '' ? $p['name'] : 'Sans nom', 'y' => (string) $p['years']]; }
    return $memo[$key] = $out;
}

/** une personne cachée en consultation ? */
function cpl_person_hidden(PDO $pdo, int $id): bool
{
    return $id > 0 && cpl_kiosk() && !empty(cpl_person($pdo, $id)['hid']);
}

/** un nom relu (ou le nom sans fiche) */
function cpl_ref_load(PDO $pdo, mixed $r): ?array
{
    $r = cpl_ref($r);
    if (!$r) { return null; }
    return isset($r['id']) ? cpl_person($pdo, $r['id']) : $r;
}

function cpl_ref_text(mixed $r): string
{
    if (!is_array($r)) { return ''; }
    if (isset($r['txt'])) { return (string) $r['txt']; }
    $n = (string) ($r['n'] ?? ''); $y = (string) ($r['y'] ?? '');
    return $n . ($y !== '' ? " ($y)" : '');
}

/** les titres d'éléments de l'app, relus par le menu de choix commun (picker_kind avec ids=…) : [id => item] */
function cpl_titles(PDO $pdo, string $kind, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids), static fn($i) => $i > 0)));
    if (!$ids) { return []; }
    try {
        if (!function_exists('picker_kind')) { require_once __DIR__ . '/picker.php'; }
        if (in_array($kind, ['sheet', 'oldmap'], true) && !function_exists('picker_wl_sheets')) { require_once __DIR__ . '/widget_links.php'; }
        $keep = picker_ids(); picker_ids($ids);
        try { $r = picker_kind($pdo, $kind, '', 0, 100, ['animals' => 0, 'person_id' => 0, 'media_type' => '', 'graph_kinds' => '', 'as_kind' => '']); }
        finally { picker_ids($keep); }
    } catch (Throwable $e) { error_log('[champs_plus_liens] ' . $kind . ' : ' . $e->getMessage()); return []; }
    $out = [];
    foreach ($r['groups'] ?? [] as $g) { foreach ($g['items'] ?? [] as $it) { if (in_array((int) ($it['id'] ?? 0), $ids, true)) { $out[(int) $it['id']] = $it; } } }
    return $out;
}

/** un titre sans « #12 » (quelques sortes de l'app en mettent un quand le titre est vide) */
function cpl_title(string $t, string $empty): string
{
    $t = trim($t);
    return $t === '' || preg_match('/#\s*\d+\s*$/u', $t) ? $empty : $t;
}

/* ═════════ ✨ 🧺 deux sortes en plus pour le menu de choix commun (lib/picker.php, assets/js/app-picker.js) ═════════ */

/** ✨ les trésors (table tresor_items) ; en consultation : ni ceux des vivants / fiches confidentielles, ni les sortes cachées */
function picker_tresors(PDO $pdo, string $q, int $offset, int $limit): array
{
    if (!picker_table_exists($pdo, 'tresor_items')) { return ['total' => 0, 'items' => []]; }
    $params = [];
    $where = picker_text_where(['t.title'], $q, $params);
    if (cpl_kiosk()) {
        if (!function_exists('tresor_hidden_people')) { require_once __DIR__ . '/tresors.php'; }
        $hid = array_map('intval', array_keys(tresor_hidden_people($pdo)));
        $where .= " AND t.kind NOT IN ('" . implode("','", TRESOR_KIOSK_HIDDEN) . "')" . ($hid ? ' AND COALESCE(t.person_id, 0) NOT IN (' . implode(',', $hid) . ')' : '');
    }
    [$total, $rows] = picker_page($pdo, 'SELECT t.id, t.kind, t.title, t.person_id, p.first_name, p.last_name', "FROM tresor_items t LEFT JOIN persons p ON p.id=t.person_id WHERE {$where}", 't.updated_at DESC, t.id DESC', $params, $offset, $limit);
    return ['total' => $total, 'items' => array_map(static function ($r) {
        $who = trim(($r['first_name'] ?? '') . ' ' . ($r['last_name'] ?? ''));
        return ['kind' => 'tresor', 'id' => (int) $r['id'], 'title' => cpl_title((string) $r['title'], 'Trésor sans titre'), 'meta' => implode(' · ', array_filter(['Trésor', $who])),
            'badge' => '', 'badge_style' => '', 'group' => 'tresor', 'icon' => '✨', 'short' => $who, 'tkind' => (string) $r['kind'], 'person_id' => (int) ($r['person_id'] ?? 0)];
    }, $rows)];
}

/** 🧺 les paniers (table cx_baskets, lib/connexions.php) */
function picker_baskets(PDO $pdo, string $q, int $offset, int $limit): array
{
    if (!picker_table_exists($pdo, 'cx_baskets')) { return ['total' => 0, 'items' => []]; }
    $cols = array_column($pdo->query('PRAGMA table_info(cx_baskets)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $params = [];
    $where = picker_text_where(['b.name'], $q, $params);
    [$total, $rows] = picker_page($pdo, 'SELECT b.id, b.name' . (in_array('icon', $cols, true) ? ', b.icon' : ", '' AS icon"), "FROM cx_baskets b WHERE {$where}", 'b.updated_at DESC, b.id DESC', $params, $offset, $limit);
    return ['total' => $total, 'items' => array_map(static fn($r) => ['kind' => 'basket', 'id' => (int) $r['id'], 'title' => cpl_title((string) $r['name'], 'Panier sans nom'), 'meta' => 'Panier',
        'badge' => '', 'badge_style' => '', 'group' => 'basket', 'icon' => mb_substr(trim((string) $r['icon']), 0, 8) ?: '🧺', 'short' => ''], $rows)];
}

/* ═════════ 17 👥 Plusieurs personnes avec un rôle ═════════ */
champs_plus_register('people', [
    'value' => static function (array $f, mixed $v): array {
        $list = is_array($v) && isset($v['people']) && is_array($v['people']) ? $v['people'] : (is_array($v) && array_is_list($v) ? $v : []);
        if (is_array($v) && !empty($v['main'])) { array_unshift($list, ['id' => $v['main'], 'p' => true]); }
        $out = []; $seen = [];
        foreach (array_slice($list, 0, 120) as $x) {
            $r = cpl_ref(is_array($x) && !isset($x['id']) && !isset($x['txt']) ? null : $x); if (!$r) { continue; }
            $k = isset($r['id']) ? 'i' . $r['id'] : 't' . champs_plus_fold($r['txt']); if (isset($seen[$k])) { continue; } $seen[$k] = 1;
            $out[] = $r + ['role' => champs_plus_txt(is_array($x) ? ($x['role'] ?? '') : '', 40), 'p' => is_array($x) && (!empty($x['p']) || !empty($x['primary']))];
            if (count($out) >= 60) { break; }
        }
        return $out;
    },
    'load' => static fn(array $f, mixed $v, PDO $pdo): array => array_values(array_filter(array_map(static function ($x) use ($pdo) {
        $r = cpl_ref_load($pdo, $x); return $r ? $r + ['role' => champs_plus_txt(is_array($x) ? ($x['role'] ?? '') : '', 40), 'p' => is_array($x) && !empty($x['p'])] : null;
    }, is_array($v) ? $v : []))),
    'text' => static fn(array $f, mixed $v): string => implode(' ; ', array_map(static fn($x) => cpl_ref_text($x) . (($x['role'] ?? '') !== '' ? ', ' . $x['role'] : ''), is_array($v) ? array_filter($v, 'is_array') : [])),
]);

/* ═════════ 18 🔗 Relation entre deux personnes ═════════ */
champs_plus_register('relation', [
    'value' => static fn(array $f, mixed $v): array => ['a' => cpl_ref(is_array($v) ? ($v['a'] ?? null) : null), 'b' => cpl_ref(is_array($v) ? ($v['b'] ?? null) : null),
        'rel' => champs_plus_txt(is_array($v) ? ($v['rel'] ?? '') : '', 60)],
    'load' => static fn(array $f, mixed $v, PDO $pdo): array => ['a' => cpl_ref_load($pdo, is_array($v) ? ($v['a'] ?? null) : null), 'b' => cpl_ref_load($pdo, is_array($v) ? ($v['b'] ?? null) : null),
        'rel' => champs_plus_txt(is_array($v) ? ($v['rel'] ?? '') : '', 60)],
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? implode(' — ', array_filter([cpl_ref_text($v['a'] ?? null), (string) ($v['rel'] ?? ''), cpl_ref_text($v['b'] ?? null)], static fn($x) => $x !== '')) : '',
]);

/* ═════════ 19 📅 Un événement de la fiche ═════════ */
champs_plus_register('event', [
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $id = (int) (is_array($v) ? ($v['id'] ?? 0) : (is_scalar($v) ? $v : 0));
        if ($id <= 0) { return ['id' => '']; }
        $s = $pdo->prepare('SELECT 1 FROM events WHERE id=?'); $s->execute([$id]);
        return ['id' => $s->fetchColumn() ? $id : ''];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): ?array {
        $id = (int) (is_array($v) ? ($v['id'] ?? 0) : 0); if ($id <= 0) { return null; }
        $priv = in_array('is_private', array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
        $s = $pdo->prepare('SELECT e.id, e.title, e.date_text, e.year, e.person_id, t.label, pl.name AS place, f.partner1_id, f.partner2_id' . ($priv ? ', e.is_private' : ', 0 AS is_private')
            . ' FROM events e LEFT JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id LEFT JOIN families f ON f.id=e.family_id WHERE e.id=?');
        $s->execute([$id]); $e = $s->fetch(PDO::FETCH_ASSOC);
        if (!$e) { return ['id' => 0, 'n' => 'Événement supprimé', 'gone' => 1]; }
        if (cpl_kiosk() && (!empty($e['is_private']) || cpl_person_hidden($pdo, (int) $e['person_id']) || cpl_person_hidden($pdo, (int) $e['partner1_id']) || cpl_person_hidden($pdo, (int) $e['partner2_id']))) {
            return ['id' => 0, 'n' => 'Événement caché', 'hid' => 1];
        }
        return ['id' => (int) $e['id'], 't' => trim((string) ($e['title'] ?: $e['label'] ?: 'Événement')), 'type' => trim((string) $e['label']), 'd' => trim((string) $e['date_text']) ?: ($e['year'] ? (string) $e['year'] : ''), 'pl' => trim((string) $e['place'])];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) && isset($v['n']) ? (string) $v['n'] : (is_array($v) && isset($v['t']) ? implode(', ', array_filter([$v['t'], $v['d'] ?? '', $v['pl'] ?? ''])) : ''),
]);

/* ═════════ 20 📚 Une source de la base + page ou cote ═════════ */
champs_plus_register('sourceref', [
    'value' => static fn(array $f, mixed $v): array => ['id' => (int) (is_array($v) ? ($v['id'] ?? 0) : 0) ?: '', 'page' => champs_plus_txt(is_array($v) ? ($v['page'] ?? '') : '', 120)],
    'load' => static function (array $f, mixed $v, PDO $pdo): ?array {
        $id = (int) (is_array($v) ? ($v['id'] ?? 0) : 0); $page = champs_plus_txt(is_array($v) ? ($v['page'] ?? '') : '', 120);
        if ($id <= 0) { return $page !== '' ? ['id' => 0, 'page' => $page] : null; }
        $s = $pdo->prepare('SELECT title, author FROM sources WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
        return $r ? ['id' => $id, 't' => cpl_title((string) $r['title'], 'Source sans titre'), 'au' => trim((string) $r['author']), 'page' => $page] : ['id' => 0, 'n' => 'Source supprimée', 'gone' => 1, 'page' => $page];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? implode(', ', array_filter([(string) ($v['t'] ?? $v['n'] ?? ''), (string) ($v['page'] ?? '')])) : '',
]);

/* ═════════ 21 🏛 Cote d'archives (service, série, numéro, lien vers l'image) ═════════ */
champs_plus_register('archref', [
    'value' => static function (array $f, mixed $v): array {
        $u = champs_plus_txt(is_array($v) ? ($v['url'] ?? '') : '', 500);
        return ['svc' => cpl_ref(is_array($v) ? ($v['svc'] ?? null) : null), 'series' => champs_plus_txt(is_array($v) ? ($v['series'] ?? '') : '', 60), 'num' => champs_plus_txt(is_array($v) ? ($v['num'] ?? '') : '', 80),
            'url' => preg_match('#^https?://[^\s<>"]+$#i', $u) ? $u : ''];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): array {
        $o = is_array($v) ? $v : []; $svc = cpl_ref($o['svc'] ?? null);
        if ($svc && isset($svc['id'])) {
            $it = cpl_titles($pdo, 'archive_service', [$svc['id']])[$svc['id']] ?? null;
            $svc = $it ? ['id' => $svc['id'], 'n' => (string) $it['title'], 'short' => (string) ($it['short'] ?? '')] : ['id' => 0, 'n' => 'Service supprimé', 'gone' => 1];
        }
        return ['svc' => $svc, 'series' => champs_plus_txt($o['series'] ?? '', 60), 'num' => champs_plus_txt($o['num'] ?? '', 80), 'url' => preg_match('#^https?://[^\s<>"]+$#i', (string) ($o['url'] ?? '')) ? (string) $o['url'] : ''];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? implode(', ', array_filter([cpl_ref_text($v['svc'] ?? null), (string) ($v['series'] ?? ''), (string) ($v['num'] ?? ''), (string) ($v['url'] ?? '')])) : '',
]);

/* ═════════ 22 🧭 Lien vers un autre élément de l'app ═════════ */
champs_plus_register('applink', [
    'field' => static fn(array $f): array => ['kinds' => in_array($f['kinds'] ?? '', CPL_APP_KINDS, true) ? $f['kinds'] : 'all'],
    'value' => static function (array $f, mixed $v): array {
        $k = is_array($v) ? (string) ($v['k'] ?? '') : ''; $id = (int) (is_array($v) ? ($v['id'] ?? 0) : 0);
        $only = (string) ($f['kinds'] ?? 'all');
        return in_array($k, CPL_APP_KINDS, true) && $id > 0 && ($only === 'all' || $only === '' || $only === $k) ? ['k' => $k, 'id' => $id] : ['k' => '', 'id' => ''];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): ?array {
        $k = is_array($v) ? (string) ($v['k'] ?? '') : ''; $id = (int) (is_array($v) ? ($v['id'] ?? 0) : 0);
        if (!in_array($k, CPL_APP_KINDS, true) || $id <= 0) { return null; }
        $it = cpl_titles($pdo, $k, [$id])[$id] ?? null;
        if (!$it) { return cpl_kiosk() ? ['k' => $k, 'id' => 0, 'n' => 'Élément caché', 'hid' => 1] : ['k' => $k, 'id' => 0, 'n' => 'Élément supprimé', 'gone' => 1]; } // en consultation, le menu de choix le filtre déjà
        if (cpl_kiosk()) { // 🔒 une enquête sur une personne vivante, un trésor d'une personne vivante ou d'une sorte cachée en consultation
            if (in_array($k, ['investigation', 'tresor'], true) && cpl_person_hidden($pdo, (int) ($it['person_id'] ?? 0))) { return ['k' => $k, 'id' => 0, 'n' => 'Élément caché', 'hid' => 1]; }
            if ($k === 'tresor') { // les règles des trésors (lib/tresors.php), plus strictes : celles du menu de choix
                if (!function_exists('tresor_hidden_people')) { require_once __DIR__ . '/tresors.php'; }
                if (in_array((string) ($it['tkind'] ?? ''), TRESOR_KIOSK_HIDDEN, true) || isset(tresor_hidden_people($pdo)[(int) ($it['person_id'] ?? 0)])) { return ['k' => $k, 'id' => 0, 'n' => 'Élément caché', 'hid' => 1]; }
            }
        }
        $empty = ['investigation' => 'Enquête sans titre', 'sheet' => 'Fiche sans titre', 'tresor' => 'Trésor sans titre', 'basket' => 'Panier sans nom', 'custommap' => 'Carte sans titre', 'oldmap' => 'Carte sans titre', 'photomap' => 'Carte sans titre'][$k];
        return ['k' => $k, 'id' => $id, 't' => cpl_title((string) ($it['title'] ?? ''), $empty), 'ic' => mb_substr((string) ($it['icon'] ?? ''), 0, 8), 'tk' => (string) ($it['tkind'] ?? '')];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? (string) ($v['t'] ?? $v['n'] ?? '') : '',
]);
