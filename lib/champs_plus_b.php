<?php
declare(strict_types=1);

/*
 * 🧩 Sortes de champs 15 à 24 (lot B) : réglages et valeurs nettoyés côté serveur, valeurs relues pour l'affichage
 * (le pendant de assets/js/heritage-champs-plus-b.js ; registre : lib/champs_plus.php).
 *   15 couple     : un couple / une famille de la base          {id}            → relu : les deux, le mariage, les enfants
 *   16-17 kinship : degré ET/OU chemin de parenté calculés       {a: {id}, b: {id}} ; réglage show = degree | path | both (une seule sorte : pas
 *                   de doublon) → relu : « la cousine germaine », degrés civil et canonique, [{p, rel}] (ancêtre commun, sinon alliances)
 *   18 contact    : contact d'aujourd'hui 🔒                   {cid, name, rel, phone, email, addr, note} — privé comme la note privée (33) :
 *                   'private' => true (lib/champs_plus_textes.php : retiré de « data », jamais en consultation, aucun texte d'export)
 *   19 Identifiant sur un autre site : pas de sorte à part (le champ « 🔗 Lien internet » et le modèle « Références externes » : Site,
 *                   Lien, Identifiant — existaient déjà)
 *   21 zone       : zone dessinée sur la carte                 {name, pts: [[lat, lon]…], color}
 *   22 parcel     : parcelle cadastrale                         {id (▦ Cadastre de l'app), commune, year, section, num, lieudit, nature, surf, unit, url}
 *   20+23 placeat : lieu ancien / actuel et rattachements à une date {place, lat, lon, date, extra: [{k, v}]} → relu : commune à la date et
 *                   aujourd'hui (communes fusionnées : historique INSEE), département, canton… ; avant 1790 province, généralité, diocèse, bailliage
 *   24 Maison / bâtiment : pas de sorte à part (un assemblage d'adresse + photos + habitants : un modèle « tout fait » plus tard)
 * Réutilisé (« existait déjà ») : les noms relus et cachés en consultation de lib/champs_plus_liens.php (cpl_person…), le calcul des liens
 * de sang des questions (qm_kinship, qm_kin_label : lib/question_more.php), les liens parents / enfants des diagrammes (dgn_links),
 * l'historique des communes de l'INSEE (ch_index : lib/commune_histoire.php), le découpage 2025 (communes-decoupage.json.gz),
 * l'Atlas d'Ancien Régime (dp-ancien-regime.json.gz), le code INSEE des lieux (cc_find_insee), le Répertoire des vivants
 * (living_contacts), le Cadastre (cadastre_parcels).
 * 🔒 En consultation (kiosque, invité, site) : personnes vivantes et fiches confidentielles jamais nommées ; le contact jamais envoyé.
 * Essais : tests/test-champs-plus-b.js
 */

function cpb_kiosk(): bool { return function_exists('cpl_kiosk') ? cpl_kiosk() : (function_exists('kiosk_state') && !empty(kiosk_state()['on'])); }
function cpb_arr(mixed $v): array { return is_array($v) ? $v : []; }

/** un numéro de fiche (12, « 12 », {id: 12}) ; 0 = rien */
function cpb_pid(mixed $v): int
{
    if (is_array($v)) { $v = $v['id'] ?? 0; }
    return (is_int($v) || (is_string($v) && preg_match('/^\d{1,10}$/', $v))) ? max(0, (int) $v) : 0;
}
function cpb_url(mixed $v): string { $u = champs_plus_txt($v, 500); return preg_match('#^https?://[^\s<>"]+$#i', $u) ? $u : ''; }
function cpb_coord(mixed $lat, mixed $lon): ?array
{
    $a = champs_plus_num($lat); $b = champs_plus_num($lon);
    return $a !== null && $b !== null && abs($a) <= 90 && abs($b) <= 180 ? [round($a, 6), round($b, 6)] : null;
}
function cpb_has_table(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    return (bool) $s->fetchColumn();
}
function cpb_gender(PDO $pdo, int $id): string
{
    $s = $pdo->prepare('SELECT gender FROM persons WHERE id=?'); $s->execute([$id]);
    return (string) $s->fetchColumn();
}
/** une personne relue (cpl_person : nom, années ; cachée en consultation) */
function cpb_person(PDO $pdo, int $id): array
{
    if (function_exists('cpl_person')) { return cpl_person($pdo, $id); }
    return ['id' => 0, 'n' => 'Personne vivante', 'hid' => 1];
}
function cpb_name(?array $p): string { return function_exists('cpl_ref_text') ? cpl_ref_text($p) : (string) ($p['n'] ?? ''); }

/* ═════════ 15 👫 Couple / famille ═════════ */
function cpb_couple_load(PDO $pdo, int $id): ?array
{
    if ($id <= 0) { return null; }
    $s = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE id=?'); $s->execute([$id]);
    $f = $s->fetch(PDO::FETCH_ASSOC);
    if (!$f) { return ['id' => 0, 'n' => 'Couple supprimé', 'gone' => 1]; }
    $a = (int) $f['partner1_id'] ? cpb_person($pdo, (int) $f['partner1_id']) : null;
    $b = (int) $f['partner2_id'] ? cpb_person($pdo, (int) $f['partner2_id']) : null;
    $hidA = $a && !empty($a['hid']); $hidB = $b && !empty($b['hid']);
    if (($hidA || !$a) && ($hidB || !$b)) { return ['id' => 0, 'n' => 'Couple caché', 'hid' => 1]; }
    $out = ['id' => (int) $f['id'], 'a' => $a, 'b' => $b, 'm' => '', 'mp' => '', 'kids' => [], 'nk' => 0];
    if (!$hidA && !$hidB) { // 🔒 le mariage d'une personne vivante n'est pas montré en consultation
        $priv = in_array('is_private', array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
        $e = $pdo->prepare("SELECT e.date_text, e.year, pl.name AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
            WHERE e.family_id=? AND t.gedcom_tag IN ('MARR','MRCI','MRRE')" . ($priv && cpb_kiosk() ? ' AND COALESCE(e.is_private,0)=0' : '') . ' ORDER BY e.year IS NULL, e.year, e.id LIMIT 1');
        $e->execute([$id]);
        if ($m = $e->fetch(PDO::FETCH_ASSOC)) { $out['m'] = trim((string) $m['date_text']) ?: ($m['year'] ? (string) $m['year'] : ''); $out['mp'] = trim((string) $m['place']); }
    }
    $k = $pdo->prepare('SELECT child_id FROM family_children WHERE family_id=? ORDER BY position, id'); $k->execute([$id]);
    $kids = array_map('intval', $k->fetchAll(PDO::FETCH_COLUMN));
    $out['nk'] = count($kids);
    $out['kids'] = array_map(static fn($c) => cpb_person($pdo, $c), array_slice($kids, 0, 30));
    return $out;
}
function cpb_couple_text(mixed $v): string
{
    $o = cpb_arr($v);
    if (!empty($o['hid']) || !empty($o['gone'])) { return (string) ($o['n'] ?? ''); }
    if (empty($o['id'])) { return ''; }
    $t = implode(' et ', array_filter([cpb_name($o['a'] ?? null), cpb_name($o['b'] ?? null)])) ?: 'Couple';
    if (($o['m'] ?? '') !== '' || ($o['mp'] ?? '') !== '') { $t .= ', mariés' . (($o['m'] ?? '') !== '' ? ' ' . $o['m'] : '') . (($o['mp'] ?? '') !== '' ? ' à ' . $o['mp'] : ''); }
    $kids = array_filter(array_map('cpb_name', cpb_arr($o['kids'] ?? [])));
    if ($kids) { $t .= ' ; enfants : ' . implode(', ', $kids); }
    return $t;
}
champs_plus_register('couple', [
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $id = cpb_pid($v);
        if ($id > 0) { $s = $pdo->prepare('SELECT 1 FROM families WHERE id=?'); $s->execute([$id]); if (!$s->fetchColumn()) { $id = 0; } }
        return ['id' => $id ?: ''];
    },
    'load' => static fn(array $f, mixed $v, PDO $pdo): ?array => cpb_couple_load($pdo, cpb_pid($v)),
    'text' => static fn(array $f, mixed $v): string => cpb_couple_text($v),
]);

/* ═════════ 16 🧮 Degré de parenté · 17 🧭 Chemin de parenté : deux fiches de la base ═════════ */
function cpb_pair_value(mixed $v): array
{
    $o = cpb_arr($v); $a = cpb_pid($o['a'] ?? 0); $b = cpb_pid($o['b'] ?? 0);
    return ['a' => $a ? ['id' => $a] : null, 'b' => $b ? ['id' => $b] : null];
}
/** les deux fiches relues ; null si l'une manque ; ['hid'] si l'une est cachée en consultation */
function cpb_pair_load(PDO $pdo, mixed $v): array
{
    $o = cpb_pair_value($v); $a = cpb_pid($o['a']); $b = cpb_pid($o['b']);
    $out = ['a' => $a ? cpb_person($pdo, $a) : null, 'b' => $b ? cpb_person($pdo, $b) : null];
    if ($a && $b && (!empty($out['a']['hid']) || !empty($out['b']['hid']))) { $out['hid'] = 1; }
    if ($a && $b && (!empty($out['a']['gone']) || !empty($out['b']['gone']))) { $out['gone'] = 1; }
    return $out + ['ia' => $a, 'ib' => $b];
}
function cpb_spouses(PDO $pdo, int $a, int $b): bool
{
    $s = $pdo->prepare('SELECT 1 FROM families WHERE (partner1_id=? AND partner2_id=?) OR (partner1_id=? AND partner2_id=?)'); $s->execute([$a, $b, $b, $a]);
    return (bool) $s->fetchColumn();
}
function cpb_degree_load(PDO $pdo, mixed $v): array
{
    $o = cpb_pair_load($pdo, $v); $a = $o['ia']; $b = $o['ib']; unset($o['ia'], $o['ib']);
    if (!$a || !$b || !empty($o['hid']) || !empty($o['gone'])) { return $o; }
    if ($a === $b) { return $o + ['same' => 1]; }
    if (!function_exists('qm_kinship')) { return $o + ['none' => 1]; }
    $k = qm_kinship($pdo, $b, $a); // ce que B est pour A : a = générations de B à l'ancêtre commun, b = de A
    if ($k) {
        $g = cpb_gender($pdo, $b);
        $ancs = array_map(static fn($x) => cpb_person($pdo, (int) $x), array_slice($k['commons'] ?? [], 0, 2));
        return $o + ['label' => qm_kin_label((int) $k['a'], (int) $k['b'], $g, !empty($k['half'])), 'civil' => (int) $k['a'] + (int) $k['b'], 'canon' => max((int) $k['a'], (int) $k['b']),
            'ga' => (int) $k['b'], 'gb' => (int) $k['a'], 'direct' => (int) $k['a'] === 0 || (int) $k['b'] === 0, 'anc' => array_values(array_filter($ancs, static fn($p) => empty($p['hid'])))];
    }
    if (cpb_spouses($pdo, $a, $b)) { $g = cpb_gender($pdo, $b); return $o + ['label' => $g === 'female' ? 'l’épouse' : ($g === 'male' ? 'l’époux' : 'le conjoint ou la conjointe'), 'spouse' => 1]; }
    return $o + ['none' => 1];
}
function cpb_degree_text(array $f, mixed $v): string
{
    $o = cpb_arr($v);
    if (!empty($o['hid'])) { return 'Lien caché'; }
    $na = cpb_name($o['a'] ?? null); $nb = cpb_name($o['b'] ?? null);
    if ($na === '' || $nb === '') { return ''; }
    if (!empty($o['same'])) { return $na . ' : la même personne'; }
    if (!empty($o['none'])) { return $nb . ' et ' . $na . ' : aucun lien de parenté trouvé dans la base'; }
    if (empty($o['label'])) { return ''; }
    $law = (string) ($f['law'] ?? 'both'); $deg = [];
    if (empty($o['spouse'])) {
        if ($law !== 'canon') { $deg[] = $o['civil'] . 'e degré civil'; }
        if ($law !== 'civil') { $deg[] = $o['canon'] . 'e degré canonique'; }
    }
    return $nb . ' est ' . $o['label'] . ' ' . i18n_fr_de($na) . ($deg ? ' (' . implode(', ', $deg) . ')' : '');
}

/** le chemin le plus court de a à b : [[id, lien vers le suivant]…] ; par l'ancêtre commun le plus proche, sinon (alliances) par parents, enfants et conjoints */
function cpb_path(PDO $pdo, int $a, int $b, bool $alliances): array
{
    if (!function_exists('dgn_links')) { require_once __DIR__ . '/diagram_genea.php'; }
    $L = dgn_links($pdo);
    $up = static function (int $x) use ($L): array { // ancêtre => [générations, l'enfant par lequel on y arrive]
        $out = [$x => [0, 0]]; $level = [$x];
        for ($g = 1; $g <= 40 && $level; $g++) {
            $next = [];
            foreach ($level as $y) { foreach ($L['parents'][$y] ?? [] as $p) { $p = (int) $p; if ($p && !isset($out[$p])) { $out[$p] = [$g, $y]; $next[] = $p; } } }
            $level = $next;
            if (count($out) > 60000) { break; }
        }
        return $out;
    };
    $A = $up($a); $B = $up($b); $best = null;
    foreach ($A as $c => [$da]) { if (isset($B[$c])) { $k = [$da + $B[$c][0], max($da, $B[$c][0])]; if ($best === null || $k < $best[0]) { $best = [$k, $c]; } } }
    $ids = []; $how = 'blood';
    if ($best) {
        $c = $best[1];
        $down = static function (array $M, int $anc): array { $out = [$anc]; $x = $anc; $g = 0; while (($M[$x][1] ?? 0) && $g++ < 60) { $x = (int) $M[$x][1]; $out[] = $x; } return $out; };
        $ids = array_merge(array_reverse($down($A, $c)), array_slice($down($B, $c), 1));
    } elseif ($alliances) {
        $sp = [];
        foreach ($pdo->query('SELECT partner1_id AS x, partner2_id AS y FROM families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL') as $r) { $sp[(int) $r['x']][] = (int) $r['y']; $sp[(int) $r['y']][] = (int) $r['x']; }
        $prev = [$a => 0]; $queue = [$a]; $head = 0;
        while ($head < count($queue) && $head < 300000) {
            $x = $queue[$head++]; if ($x === $b) { break; }
            foreach ([...array_map('intval', array_values($L['parents'][$x] ?? [])), ...array_map('intval', $L['children'][$x] ?? []), ...($sp[$x] ?? [])] as $y) {
                if ($y && !isset($prev[$y])) { $prev[$y] = $x; $queue[] = $y; }
            }
        }
        if (isset($prev[$b])) { for ($x = $b; $x; $x = $prev[$x]) { $ids[] = $x; if (count($ids) > 80) { break; } } $ids = array_reverse($ids); $how = 'any'; }
    }
    if (!$ids || count($ids) > 80) { return ['how' => 'none', 'steps' => []]; }
    $steps = [];
    foreach ($ids as $i => $x) {
        $y = $ids[$i + 1] ?? 0; $g = (string) ($L['gender'][$x] ?? '');
        $rel = '';
        if ($y) {
            if (in_array($y, array_map('intval', array_values($L['parents'][$x] ?? [])), true)) { $rel = $g === 'female' ? 'fille de' : ($g === 'male' ? 'fils de' : 'enfant de'); }
            elseif (in_array($x, array_map('intval', array_values($L['parents'][$y] ?? [])), true)) { $rel = $g === 'female' ? 'mère de' : ($g === 'male' ? 'père de' : 'parent de'); }
            else { $rel = $g === 'female' ? 'épouse de' : ($g === 'male' ? 'époux de' : 'conjoint de'); }
        }
        $steps[] = [$x, $rel];
    }
    return ['how' => $how, 'steps' => $steps];
}
/** 16-17 : le lien calculé ; réglage show = degree (degré et nom du lien) | path (chemin) | both (les deux, par défaut) */
champs_plus_register('kinship', [
    'field' => static fn(array $f): array => ['law' => in_array($f['law'] ?? '', ['civil', 'canon'], true) ? $f['law'] : 'both',
        'show' => in_array($f['show'] ?? '', ['degree', 'path'], true) ? $f['show'] : 'both', 'alliances' => !array_key_exists('alliances', $f) || !empty($f['alliances'])],
    'value' => static fn(array $f, mixed $v): array => cpb_pair_value($v),
    'load' => static function (array $f, mixed $v, PDO $pdo): array {
        $show = (string) ($f['show'] ?? 'both');
        $o = $show === 'path' ? (static function () use ($pdo, $v) { $o = cpb_pair_load($pdo, $v); unset($o['ia'], $o['ib']); return $o; })() : cpb_degree_load($pdo, $v);
        if ($show === 'degree' || !empty($o['hid']) || !empty($o['gone']) || !empty($o['same'])) { return $o; }
        $a = cpb_pid(cpb_pair_value($v)['a']); $b = cpb_pid(cpb_pair_value($v)['b']);
        if (!$a || !$b || $a === $b) { return $o; }
        $p = cpb_path($pdo, $a, $b, !array_key_exists('alliances', $f) || !empty($f['alliances']));
        // 🔒 chaque personne du chemin relue : une personne vivante ou confidentielle reste « Personne vivante » en consultation
        return $o + ['how' => $p['how'], 'steps' => array_map(static fn($s) => ['p' => cpb_person($pdo, $s[0]), 'rel' => $s[1]], $p['steps'])];
    },
    'text' => static function (array $f, mixed $v): string {
        $o = cpb_arr($v); $show = (string) ($f['show'] ?? 'both');
        $deg = $show === 'path' ? '' : cpb_degree_text($f, $v);
        if ($show === 'degree' || !empty($o['hid']) || !empty($o['same'])) { return $deg; }
        $steps = cpb_arr($o['steps'] ?? []);
        $path = $steps ? implode(' ', array_map(static fn($s) => cpb_name($s['p'] ?? null) . (($s['rel'] ?? '') !== '' ? ' → ' . $s['rel'] . ' →' : ''), $steps)) : '';
        if ($path === '' && $show === 'path' && ($o['a'] ?? null) && ($o['b'] ?? null)) { $path = cpb_name($o['a']) . ' et ' . cpb_name($o['b']) . ' : aucun chemin trouvé dans la base'; }
        return implode(' ; ', array_filter([$deg, $path]));
    },
]);

/* ═════════ 18 📇 Contact d'aujourd'hui 🔒 (privé comme la note privée 33) ═════════ */
champs_plus_register('contact', [
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $o = cpb_arr($v);
        $out = ['cid' => cpb_pid($o['cid'] ?? 0), 'name' => champs_plus_txt($o['name'] ?? '', 120), 'rel' => champs_plus_txt($o['rel'] ?? '', 80), 'phone' => champs_plus_txt($o['phone'] ?? '', 40),
            'email' => champs_plus_txt($o['email'] ?? '', 160), 'addr' => function_exists('champs_plus_long') ? champs_plus_long($o['addr'] ?? '', 400) : champs_plus_txt($o['addr'] ?? '', 400),
            'note' => function_exists('champs_plus_long') ? champs_plus_long($o['note'] ?? '', 2000) : champs_plus_txt($o['note'] ?? '', 2000)];
        if ($out['email'] !== '' && !filter_var($out['email'], FILTER_VALIDATE_EMAIL)) { $out['email'] = ''; }
        if ($out['phone'] !== '' && !preg_match('/^[+0-9 ().\/-]{4,40}$/', $out['phone'])) { $out['phone'] = trim(preg_replace(['/[^+0-9 ().\/-]/', '/\s+/'], ['', ' '], strip_tags($out['phone'])) ?? ''); }
        if ($out['cid'] > 0) { // 📇 pris dans le Répertoire des vivants (existait déjà) : les cases vides se remplissent avec sa fiche
            $r = null;
            if (cpb_has_table($pdo, 'living_contacts')) { $s = $pdo->prepare('SELECT * FROM living_contacts WHERE id=?'); $s->execute([$out['cid']]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: null; }
            if (!$r) { $out['cid'] = 0; }
            else {
                $fill = ['name' => trim(trim((string) $r['first_name']) . ' ' . mb_strtoupper(trim((string) $r['last_name']))), 'rel' => trim((string) $r['relationship']),
                    'phone' => trim((string) (($r['phone_mobile'] ?? '') ?: (($r['phone_landline'] ?? '') ?: ($r['phone'] ?? '')))), 'email' => trim((string) $r['email']),
                    'addr' => trim(implode("\n", array_filter([trim((string) $r['address']), trim(trim((string) $r['postal_code']) . ' ' . trim((string) $r['city'])), in_array(mb_strtolower(trim((string) $r['country'])), ['', 'france'], true) ? '' : trim((string) $r['country'])])))];
                foreach ($fill as $k => $x) { if ($out[$k] === '' && $x !== '') { $out[$k] = mb_substr($x, 0, 400); } }
            }
        }
        if (!$out['cid']) { unset($out['cid']); }
        return array_filter($out, static fn($x) => $x !== '' && $x !== 0) ?: [];
    },
    'text' => static fn(array $f, mixed $v): string => '', // 🔒 jamais imprimé, exporté, partagé ni cherché
    'private' => true,
]);

/* ═════════ 20 🏚 Lieu ancien / actuel · 23 🧭 Rattachements d'un lieu à une date (données déjà livrées avec l'app) ═════════ */
/** le découpage 2025 (INSEE COG, Licence Ouverte) : départements, arrondissements, cantons, fusions depuis le tracé */
function cpb_decoupage(): array
{
    static $D = null;
    if ($D === null) { $f = APP_ROOT . '/assets/data/communes-decoupage.json.gz'; $D = is_file($f) ? (json_decode((string) gzdecode((string) file_get_contents($f)), true) ?: []) : []; }
    return $D;
}
/** l'Atlas d'Ancien Régime (Th. Fressin, CC BY-SA 4.0) : par commune actuelle, sa généralité, son bailliage… en 1789 */
function cpb_atlas(): array
{
    static $D = null;
    if ($D === null) { $f = APP_ROOT . '/assets/data/dp-ancien-regime.json.gz'; $D = is_file($f) ? (json_decode((string) gzdecode((string) file_get_contents($f)), true) ?: []) : []; }
    return $D;
}
function cpb_ch(): ?array
{
    if (!function_exists('ch_index')) { if (!is_file(__DIR__ . '/commune_histoire.php')) { return null; } require_once __DIR__ . '/commune_histoire.php'; }
    try { return ch_index(); } catch (Throwable $e) { error_log('[champs_plus_b] ' . $e->getMessage()); return null; }
}
function cpb_dep_name(string $code): string
{
    $dep = str_starts_with($code, '97') ? substr($code, 0, 3) : substr($code, 0, 2);
    return (string) (cpb_decoupage()['dep'][$dep] ?? (cpb_atlas()['deps'][$dep] ?? ''));
}
/** « Saint-Martin (19) », « Saint-Martin, Corrèze » → [nom, numéro de département ou ''] */
function cpb_split_place(string $t): array
{
    $t = trim($t); $dep = '';
    if (preg_match('/\((\d[\dAB]|97\d)\)\s*$/i', $t, $m)) { $dep = strtoupper($m[1]); }
    $parts = array_map('trim', explode(',', preg_replace('/\s*\([^)]*\)\s*$/', '', $t) ?? $t));
    if ($dep === '' && count($parts) > 1 && function_exists('ch_fold')) {
        foreach (array_slice($parts, 1) as $p) { foreach ((cpb_decoupage()['dep'] ?? []) as $c => $n) { if (ch_fold((string) $n) === ch_fold($p)) { $dep = (string) $c; break 2; } } }
    }
    return [$parts[0], $dep];
}
/** le code INSEE d'une commune (d'aujourd'hui ou disparue) : par son nom dans l'historique, puis le département, puis le point sur la carte */
function cpb_insee(array $idx, string $text, ?array $pt): string
{
    [$name, $dep] = cpb_split_place($text);
    if ($name === '') { return ''; }
    $codes = $idx['names'][ch_fold($name)] ?? [];
    if ($dep !== '') { $in = array_values(array_filter($codes, static fn($c) => ch_dep((string) $c) === $dep)); if ($in) { $codes = $in; } }
    if (count($codes) === 1) { return (string) $codes[0]; }
    if (count($codes) > 1 && $pt) { // la commune d'aujourd'hui sous le point (cc_find_insee, la liste des communes livrée)
        if (!function_exists('cc_find_insee') && is_file(__DIR__ . '/commune_culture.php')) { require_once __DIR__ . '/commune_plus.php'; require_once __DIR__ . '/commune_culture.php'; }
        $here = function_exists('cc_find_insee') ? cc_find_insee('', '', $pt[0], $pt[1]) : '';
        if ($here !== '') {
            foreach ($codes as $c) { if ((string) $c === $here || ch_now($idx, (string) $c)[0] === $here) { return (string) $c; } }
            foreach ($codes as $c) { if (ch_dep((string) $c) === ch_dep($here)) { return (string) $c; } }
        }
    }
    return '';
}
function cpb_iso_of(string $date): ?array
{
    if (trim($date) === '' || !function_exists('ch_event_date')) { return null; }
    $d = ch_event_date($date, null);
    return $d ? [$d[0], ch_ref_iso($d)] : null;
}
const CPB_INSEE_SRC = ['l' => 'INSEE, Code officiel géographique — historique des communes depuis 1943', 'lic' => 'Licence Ouverte 2.0 (Etalab)', 'u' => 'https://www.insee.fr/fr/metadonnees/historique-commune'];

/** 23 : les rattachements calculés (commune, département, canton…, et avant 1790 l'Ancien Régime) : [[intitulé, valeur, n° de source]] */
function cpb_placeat_calc(string $place, ?array $pt, string $date): array
{
    $idx = cpb_ch(); $srcs = []; $lines = [];
    if (!$idx || trim($place) === '') { return ['lines' => [], 'srcs' => []]; }
    $code = cpb_insee($idx, $place, $pt);
    if ($code === '' && $pt) {
        if (!function_exists('cc_find_insee') && is_file(__DIR__ . '/commune_culture.php')) { require_once __DIR__ . '/commune_plus.php'; require_once __DIR__ . '/commune_culture.php'; }
        $code = function_exists('cc_find_insee') ? cc_find_insee(cpb_split_place($place)[0], '', $pt[0], $pt[1]) : '';
    }
    if ($code === '') { return ['lines' => [], 'srcs' => []]; }
    $iso = cpb_iso_of($date); $y = $iso[0] ?? 0;
    [$nowCode, $nowName] = ch_now($idx, $code);
    $src = static function (array $s) use (&$srcs): int { foreach ($srcs as $i => $x) { if ($x['u'] === $s['u']) { return $i; } } $srcs[] = $s; return count($srcs) - 1; };
    $i = $src(CPB_INSEE_SRC); $dep = str_starts_with($nowCode, '97') ? substr($nowCode, 0, 3) : substr($nowCode, 0, 2);
    if ($y >= 1790) {
        $then = ch_name_at($idx, $code, $iso[1], '');
        if ($then === '' && $y < 1943) { $then = ch_name_at($idx, $code, '1943-01-01', ''); }
        if ($then !== '') { $lines[] = ['Commune en {year}', $then, $i]; }
        if ($y < 1968 && in_array($dep, ['75', '77', '78', '91', '92', '93', '94', '95'], true)) { $lines[] = ['Département en {year}', in_array($dep, ['75', '92', '93', '94'], true) ? 'Seine' : ($dep === '77' ? 'Seine-et-Marne' : 'Seine-et-Oise'), $i]; }
        elseif ($y < 1976 && in_array($dep, ['2A', '2B'], true)) { $lines[] = ['Département en {year}', 'Corse', $i]; }
        else { $lines[] = ['Département en {year}', cpb_dep_name($nowCode) . ' (' . $dep . ')', $i]; }
    }
    $lines[] = ['Commune aujourd’hui', $nowName, $i];
    $rows = $idx['rows'][$code] ?? []; $last = $rows ? $rows[count($rows) - 1] : null;
    if ($last && $last[1] !== '') { // 20 : un lieu ancien — fusion, commune nouvelle, suppression… (historique INSEE)
        if (!function_exists('cp_mod_label') && is_file(__DIR__ . '/cartes_plus.php')) { require_once __DIR__ . '/cartes_plus.php'; }
        $mod = ''; $kept = '';
        foreach ($idx['out'][$code][$last[1]] ?? [] as [$m, $cap, $lap, $tap]) { $mod = function_exists('cp_mod_label') ? cp_mod_label((int) $m) : ''; if (in_array($tap, ['COMD', 'COMA'], true) && $cap === $code) { $kept = $tap === 'COMD' ? 'commune déléguée' : 'commune associée'; } }
        $lines[] = ['Changement', trim(($kept !== '' ? $last[2] . ' : ' . $kept . ' ' . i18n_fr_de($nowName) : $last[2] . ' → ' . $nowName) . ', le ' . ch_date_fr($last[1]) . ($mod !== '' ? ' (' . $mod . ')' : '')), $i];
    } elseif ($last && count($rows) > 1 && $rows[count($rows) - 2][2] !== $nowName) {
        $lines[] = ['Changement', $rows[count($rows) - 2][2] . ' → ' . $nowName . ', le ' . ch_date_fr($last[0]) . ' (changement de nom)', $i];
    }
    $out_link = 'https://www.insee.fr/fr/metadonnees/geographie/commune/' . $nowCode;
    if ($y < 1790) { $lines[] = ['Département aujourd’hui', cpb_dep_name($nowCode) . ' (' . $dep . ')', $i]; }
    $D = cpb_decoupage(); $c = $D['c'][$D['succ'][$nowCode] ?? $nowCode] ?? null;
    if ($c) {
        $j = $src(['l' => (string) ($D['attr'] ?? 'INSEE, Code officiel géographique 2025'), 'lic' => (string) ($D['licence'] ?? 'Licence Ouverte'), 'u' => (string) ($D['url'] ?? 'https://www.insee.fr/')]);
        if (($c[0] ?? '') !== '' && isset($D['arr'][$c[0]])) { $lines[] = ['Arrondissement aujourd’hui', (string) $D['arr'][$c[0]], $j]; }
        if (($c[1] ?? '') !== '' && isset($D['can'][$c[1]])) { $lines[] = ['Canton aujourd’hui', (string) $D['can'][$c[1]], $j]; }
    }
    if (!$y || $y < 1790) { // l'Ancien Régime : l'état de 1789 (Atlas d'Ancien Régime, déjà livré pour « Droit et pouvoir »)
        $AR = cpb_atlas(); $r = $AR['c'][$nowCode] ?? ($AR['c'][$code] ?? null);
        if ($r && (int) ($r[1] ?? 0) !== 0) {
            $k = $src(['l' => (string) ($AR['cite'] ?? 'Atlas d’Ancien Régime'), 'lic' => (string) ($AR['licence'] ?? 'CC BY-SA 4.0'), 'u' => (string) ($AR['site'] ?? ($AR['url'] ?? ''))]);
            $names = ['p' => 'Province en 1789', 'g' => 'Généralité en 1789', 'd' => 'Diocèse en 1789', 'b' => 'Bailliage ou sénéchaussée en 1789', 'pa' => 'Parlement en 1789', 'gv' => 'Gouvernement en 1789'];
            $at = [];
            foreach (($AR['layers'] ?? []) as $i => $layer) { $j = $r[3 + $i] ?? -1; if (is_int($j) && $j >= 0 && isset($AR['ents'][$layer][$j]['n'])) { $at[$layer] = (string) $AR['ents'][$layer][$j]['n']; } }
            foreach ($names as $layer => $lab) { if (($at[$layer] ?? '') !== '') { $lines[] = [$lab, $at[$layer], $k]; } }
        }
    }
    return ['lines' => $lines, 'srcs' => $srcs, 'y' => $y, 'insee' => $out_link];
}
champs_plus_register('placeat', [
    'value' => static function (array $f, mixed $v): array {
        $o = cpb_arr($v); $pt = cpb_coord($o['lat'] ?? null, $o['lon'] ?? null); $extra = [];
        foreach (array_slice(cpb_arr($o['extra'] ?? []), 0, 20) as $x) { $k = champs_plus_txt(is_array($x) ? ($x['k'] ?? '') : '', 40); $w = champs_plus_txt(is_array($x) ? ($x['v'] ?? '') : '', 120); if ($w !== '') { $extra[] = ['k' => $k, 'v' => $w]; } if (count($extra) >= 12) { break; } }
        $out = ['place' => champs_plus_txt($o['place'] ?? '', 200), 'lat' => $pt[0] ?? null, 'lon' => $pt[1] ?? null, 'date' => champs_plus_txt($o['date'] ?? '', 60), 'extra' => $extra];
        return $out['place'] === '' && !$extra ? [] : $out;
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): array {
        $o = cpb_arr($v);
        return $o + ['calc' => cpb_placeat_calc((string) ($o['place'] ?? ''), cpb_coord($o['lat'] ?? null, $o['lon'] ?? null), (string) ($o['date'] ?? ''))];
    },
    'text' => static function (array $f, mixed $v): string {
        $o = cpb_arr($v); if (($o['place'] ?? '') === '') { return ''; }
        $y = (int) (cpb_arr($o['calc'] ?? [])['y'] ?? 0);
        $parts = array_map(static fn($l) => str_replace('{year}', (string) $y, (string) $l[0]) . ' : ' . $l[1], cpb_arr(cpb_arr($o['calc'] ?? [])['lines'] ?? []));
        foreach (cpb_arr($o['extra'] ?? []) as $x) { $parts[] = (($x['k'] ?? '') !== '' ? $x['k'] . ' : ' : '') . ($x['v'] ?? ''); }
        return trim($o['place'] . (($o['date'] ?? '') !== '' ? ' (' . $o['date'] . ')' : '') . ($parts ? ' — ' . implode(' ; ', $parts) : ''));
    },
]);

/* ═════════ 21 ✏️ Zone dessinée sur la carte ═════════ */
/** l'aire d'un polygone [[lat, lon]…] en m² (sur la sphère) */
function cpb_area(array $pts): float
{
    $n = count($pts); if ($n < 3) { return 0.0; }
    $R = 6371008.8; $s = 0.0;
    for ($i = 0; $i < $n; $i++) {
        [$la1, $lo1] = $pts[$i]; [$la2, $lo2] = $pts[($i + 1) % $n];
        $s += deg2rad($lo2 - $lo1) * (2 + sin(deg2rad($la1)) + sin(deg2rad($la2)));
    }
    return abs($s * $R * $R / 2);
}
function cpb_area_text(float $m2): string
{
    if ($m2 <= 0) { return ''; }
    if ($m2 < 10000) { return number_format($m2, 0, ',', ' ') . ' m²'; }
    if ($m2 < 1e7) { return rtrim(rtrim(number_format($m2 / 10000, 2, ',', ' '), '0'), ',') . ' ha'; }
    return rtrim(rtrim(number_format($m2 / 1e6, 1, ',', ' '), '0'), ',') . ' km²';
}
champs_plus_register('zone', [
    'value' => static function (array $f, mixed $v): array {
        $o = cpb_arr($v); $pts = [];
        foreach (array_slice(cpb_arr($o['pts'] ?? []), 0, 300) as $p) { $c = is_array($p) ? cpb_coord($p[0] ?? ($p['lat'] ?? null), $p[1] ?? ($p['lon'] ?? null)) : null; if ($c) { $pts[] = $c; } }
        $col = is_string($o['color'] ?? null) && preg_match('/^#[0-9a-f]{6}$/i', $o['color']) ? strtolower($o['color']) : '';
        $name = champs_plus_txt($o['name'] ?? '', 80);
        return count($pts) < 3 ? ($name !== '' ? ['name' => $name, 'pts' => [], 'color' => $col] : []) : ['name' => $name, 'pts' => $pts, 'color' => $col];
    },
    'text' => static function (array $f, mixed $v): string {
        $o = cpb_arr($v); $pts = cpb_arr($o['pts'] ?? []);
        if (count($pts) < 3) { return (string) ($o['name'] ?? ''); }
        return trim((($o['name'] ?? '') !== '' ? $o['name'] . ' : ' : '') . 'zone de ' . count($pts) . ' points, environ ' . cpb_area_text(cpb_area($pts)));
    },
]);

/* ═════════ 22 ▦ Parcelle cadastrale ═════════ */
const CPB_UNITS = ['m2' => 'm²', 'a' => 'a', 'ha' => 'ha'];
function cpb_parcel_text(array $o): string
{
    $p = cpb_arr($o['p'] ?? []);
    $commune = ($o['commune'] ?? '') !== '' ? $o['commune'] : (string) ($p['c'] ?? '');
    $sec = ($o['section'] ?? '') !== '' ? 'section ' . $o['section'] : ''; $num = ($o['num'] ?? '') !== '' ? 'n° ' . $o['num'] : '';
    $parts = [$commune, ($o['year'] ?? '') !== '' ? 'cadastre de ' . $o['year'] : '', trim($sec . ' ' . $num), ($o['lieudit'] ?? '') !== '' ? '« ' . $o['lieudit'] . ' »' : '', (string) ($o['nature'] ?? ''),
        ($o['surf'] ?? '') !== '' && $o['surf'] !== null ? str_replace('.', ',', (string) $o['surf']) . ' ' . (CPB_UNITS[$o['unit'] ?? 'm2'] ?? 'm²') : ''];
    if (!empty($p['t']) && $sec === '' && $num === '') { $parts[] = 'aujourd’hui ' . $p['t']; }
    return implode(', ', array_filter($parts, static fn($x) => $x !== ''));
}
champs_plus_register('parcel', [
    'value' => static function (array $f, mixed $v, PDO $pdo): array {
        $o = cpb_arr($v); $id = cpb_pid($o['id'] ?? 0);
        if ($id > 0) { if (!cpb_has_table($pdo, 'cadastre_parcels')) { $id = 0; } else { $s = $pdo->prepare('SELECT 1 FROM cadastre_parcels WHERE id=?'); $s->execute([$id]); if (!$s->fetchColumn()) { $id = 0; } } }
        $y = (int) (champs_plus_num($o['year'] ?? '') ?? 0); $surf = champs_plus_num($o['surf'] ?? '');
        $out = ['id' => $id ?: '', 'commune' => champs_plus_txt($o['commune'] ?? '', 120), 'year' => $y >= 1600 && $y <= 2100 ? $y : '', 'section' => champs_plus_txt($o['section'] ?? '', 12),
            'num' => champs_plus_txt($o['num'] ?? '', 24), 'lieudit' => champs_plus_txt($o['lieudit'] ?? '', 120), 'nature' => champs_plus_txt($o['nature'] ?? '', 60),
            'surf' => $surf !== null && $surf >= 0 && $surf < 1e9 ? round($surf, 4) : '', 'unit' => isset(CPB_UNITS[$o['unit'] ?? '']) ? $o['unit'] : 'm2', 'url' => cpb_url($o['url'] ?? '')];
        foreach ($out as $k => $x) { if ($k !== 'unit' && $x !== '' && $x !== null) { return $out; } }
        return [];
    },
    'load' => static function (array $f, mixed $v, PDO $pdo): array {
        $o = cpb_arr($v); $id = cpb_pid($o['id'] ?? 0);
        if ($id > 0) {
            $r = null;
            if (cpb_has_table($pdo, 'cadastre_parcels')) { $s = $pdo->prepare('SELECT id, commune_name, section, numero, lieu_dit, surface_m2, nature, old_ref FROM cadastre_parcels WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: null; }
            $o['p'] = $r ? ['id' => $id, 't' => function_exists('cadastre_title') ? cadastre_title($r) : trim('Section ' . $r['section'] . ' n° ' . $r['numero']), 'c' => (string) $r['commune_name'], 'ld' => (string) $r['lieu_dit'],
                's' => $r['surface_m2'] !== null ? (int) $r['surface_m2'] : null, 'n' => (string) $r['nature'], 'old' => (string) $r['old_ref']] : ['id' => 0, 'n' => 'Parcelle supprimée', 'gone' => 1];
        }
        return $o;
    },
    'text' => static fn(array $f, mixed $v): string => cpb_parcel_text(cpb_arr($v)),
]);
