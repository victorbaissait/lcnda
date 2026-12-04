<?php
declare(strict_types=1);

/**
 * 🧰 Données → les données ouvertes de l'Insee (Licence Ouverte / Open Licence 2.0, Etalab ; « Source : Insee »).
 * Écran : assets/js/heritage-insee-donnees.js (quatre listes du moteur de Listes → Données, et leurs fenêtres).
 *
 *  👶 insee_prenoms : la liste des prénoms, prénom par prénom (France entière, sexe par sexe) — lue dans le pack
 *     « Prénoms d'ici et d'ailleurs » déjà installé (lib/prenoms_pays.php, Insee, Fichier des prénoms). Le résumé (total,
 *     année record, premières et dernières années, rang, départements où il fut le plus donné) est calculé UNE fois sur
 *     l'ordinateur et gardé à côté du pack (prenoms-liste.sqlite, refait si le pack change). Une année choisie (📅 « en l'an »)
 *     donne le nombre de naissances et le rang de cette année-là.
 *  🏛 insee_cog : l'historique des communes depuis 1943 (Code officiel géographique) — les fichiers déjà livrés avec l'app
 *     (data/reference/frontieres, lib/commune_histoire.php) ; une ligne par nom porté par une commune, la commune d'aujourd'hui.
 *  👶⚰️ insee_ec : naissances et décès domiciliés par commune, 2008 → 2025 (assets/data/insee-etat-civil.json.gz).
 *  ⏳ insee_ev : espérance de vie à la naissance par département et par année, depuis 1975 (assets/data/insee-esperance-vie.json.gz).
 * Les deux fichiers assets/data viennent de scripts/insee/build-insee.py (fichiers à télécharger de l'Insee, rien d'autre).
 * Lecture seule ; rien n'est envoyé sur Internet (ni nom, ni lieu) ; marche en consultation.
 *
 *   GET insee_cog_history&code=… | &name=…   → l'histoire d'une commune (noms, événements, commune d'aujourd'hui)
 *   GET insee_ec_commune&code=…              → naissances et décès par année
 *   GET insee_ev_dep&code=…                  → espérance de vie, décès, mortalité par année (et la France)
 *   GET insee_about                          → les sources, licences, dates ; les noms de famille (pas intégrés : lien)
 * Les listes passent par ld_query / ld_facet (lib/listes_donnees.php : insee_ld_sources()).
 * Essai : tests/test-insee-donnees.js
 */

const INSEE_LICENCE = 'Licence Ouverte / Open Licence 2.0 (Etalab)';
const INSEE_LICENCE_URL = 'https://www.insee.fr/fr/information/2008466';
const INSEE_PRENOMS_LISTE_V = 2;

function insee_data_file(string $name): string { return APP_ROOT . '/assets/data/' . $name . '.json.gz'; }

/** un fichier assets/data/insee-*.json.gz, lu une fois par requête */
function insee_json(string $name): ?array
{
    static $memo = [];
    if (array_key_exists($name, $memo)) { return $memo[$name]; }
    $f = insee_data_file($name);
    $raw = is_file($f) ? @file_get_contents($f) : false;
    $d = is_string($raw) ? json_decode((string) @gzdecode($raw), true) : null;
    return $memo[$name] = is_array($d) ? $d : null;
}

/** les sources en « mode php » de lib/listes_donnees.php ont besoin d'un PDO ouvert : une base vide en mémoire */
function insee_mem(): PDO
{
    static $p = null;
    return $p ??= new PDO('sqlite::memory:');
}

function insee_ch(): ?array
{
    if (!function_exists('ch_index')) { require_once __DIR__ . '/commune_histoire.php'; }
    return ch_index();
}

/* ═════════════ 🏛 Historique des communes (COG) ═════════════ */

function insee_type_label(string $t): string
{
    return ['COM' => 'commune', 'COMD' => 'commune déléguée', 'COMA' => 'commune associée', 'ARM' => 'arrondissement municipal'][$t] ?? $t;
}

function insee_mod_label(int $m): string
{
    return [10 => 'Changement de nom', 20 => 'Création', 21 => 'Rétablissement', 30 => 'Suppression', 31 => 'Fusion simple', 32 => 'Création de commune nouvelle',
        33 => 'Fusion association', 34 => 'Transformation de fusion association en fusion simple', 35 => 'Suppression de commune déléguée',
        41 => 'Changement de code dû à un changement de département', 50 => 'Changement de code dû à un transfert de chef-lieu',
        70 => 'Transformation de commune associée en commune déléguée', 71 => 'Rétablissement de commune déléguée', 72 => 'Création de commune déléguée'][$m] ?? 'Événement';
}

/** une ligne par nom porté par une commune depuis 1943 (≈ 40 000) : le nom, ses années, la commune d'aujourd'hui */
function insee_cog_rows(PDO $pdo): array
{
    $idx = insee_ch(); if (!$idx) { return []; }
    $pos = ld_code_positions($pdo, null); $out = [];
    foreach ($idx['rows'] as $code => $rows) {
        $code = (string) $code;
        [$nowCode, $nowName] = ch_now($idx, $code);
        $n = 0; foreach (['in', 'out'] as $k) { foreach ($idx[$k][$code] ?? [] as $evs) { $n += count($evs); } }
        foreach ($rows as [$from, $to, $name]) {
            $status = $to === '' ? 'commune d’aujourd’hui' : ((string) $nowCode === $code ? 'ancien nom' : 'ancienne commune');
            $out[] = ['name' => $name, 'code' => $code, 'dep' => ch_dep($code), 'from' => (int) substr($from, 0, 4), 'to' => $to === '' ? null : (int) substr($to, 0, 4),
                'status' => $status, 'now' => $to === '' ? $name : $nowName, 'now_code' => (string) $nowCode, 'events' => $n,
                'lat' => $pos[(string) $nowCode][0] ?? null, 'lon' => $pos[(string) $nowCode][1] ?? null];
        }
    }
    return $out;
}

/** l'histoire d'une commune : ses noms, chaque événement (avant → après), la commune d'aujourd'hui */
function insee_cog_history(array $q): array
{
    $idx = insee_ch();
    if (!$idx) { return ['found' => false, 'installed' => false]; }
    $code = strtoupper(trim((string) ($q['code'] ?? '')));
    if ($code === '' && trim((string) ($q['name'] ?? '')) !== '') {
        $codes = $idx['names'][ch_fold((string) $q['name'])] ?? [];
        $dep = trim((string) ($q['dep'] ?? ''));
        if ($dep !== '') { $codes = array_values(array_filter($codes, static fn($c) => ch_dep((string) $c) === $dep)); }
        if (count($codes) !== 1) {
            return ['found' => false, 'installed' => true, 'choices' => array_map(static function ($c) use ($idx) { $rs = $idx['rows'][$c] ?? []; $l = end($rs) ?: ['', '', ''];
                return ['code' => (string) $c, 'name' => $l[2], 'dep' => ch_dep((string) $c), 'to' => $l[1]]; }, array_slice($codes, 0, 30))];
        }
        $code = (string) $codes[0];
    }
    if (!preg_match('/^[0-9][0-9AB][0-9]{3}$/', $code) || !isset($idx['rows'][$code])) { return ['found' => false, 'installed' => true]; }
    $names = array_map(static fn($r) => ['from' => $r[0], 'to' => $r[1], 'name' => $r[2]], $idx['rows'][$code]);
    $before = static function (string $date) use ($idx, $code): string { // le nom juste avant le changement
        $prev = date('Y-m-d', strtotime($date . ' -1 day') ?: 0);
        return ch_name_at($idx, $code, $prev, ch_name_at($idx, $code, $date, ''));
    };
    $events = []; $seen = [];
    foreach ($idx['in'][$code] ?? [] as $date => $evs) {
        foreach ($evs as [$mod, $c, $n, $t]) {
            $av = ['code' => (string) $c, 'name' => (string) $n, 'type' => (string) $t]; $ap = ['code' => $code, 'name' => ch_name_at($idx, $code, (string) $date, $names[count($names) - 1]['name']), 'type' => 'COM'];
            $k = "$date|$mod|{$av['code']}|{$av['name']}|{$av['type']}|{$ap['code']}|{$ap['name']}|COM";
            if (isset($seen[$k])) { continue; } $seen[$k] = 1;
            $events[] = ['date' => (string) $date, 'mod' => (int) $mod, 'label' => insee_mod_label((int) $mod), 'av' => $av, 'ap' => $ap, 'side' => $av['code'] === $code ? 'self' : 'in'];
        }
    }
    foreach ($idx['out'][$code] ?? [] as $date => $evs) {
        foreach ($evs as [$mod, $c, $n, $t]) {
            $av = ['code' => $code, 'name' => $before((string) $date), 'type' => 'COM']; $ap = ['code' => (string) $c, 'name' => (string) $n, 'type' => (string) $t];
            $k = "$date|$mod|{$av['code']}|{$av['name']}|COM|{$ap['code']}|{$ap['name']}|{$ap['type']}";
            if (isset($seen[$k])) { continue; } $seen[$k] = 1;
            if ($av['name'] === $ap['name'] && $ap['code'] === $code && $ap['type'] === 'COM') { continue; } // « reste elle-même » : rien à dire
            $events[] = ['date' => (string) $date, 'mod' => (int) $mod, 'label' => insee_mod_label((int) $mod), 'av' => $av, 'ap' => $ap, 'side' => $ap['code'] === $code ? 'self' : 'out'];
        }
    }
    usort($events, static fn($a, $b) => [$a['date'], $a['side'] === 'in' ? 1 : 0, $a['av']['name']] <=> [$b['date'], $b['side'] === 'in' ? 1 : 0, $b['av']['name']]);
    foreach ($events as &$e) { $e['av']['type_label'] = insee_type_label($e['av']['type']); $e['ap']['type_label'] = insee_type_label($e['ap']['type']); }
    unset($e);
    [$nowCode, $nowName] = ch_now($idx, $code);
    $ec = insee_json('insee-etat-civil');
    $hasEc = false; foreach ($ec['communes'] ?? [] as $r) { if ($r[0] === (string) $nowCode) { $hasEc = true; break; } }
    return ['found' => true, 'installed' => true, 'code' => $code, 'dep' => ch_dep($code), 'names' => $names, 'events' => $events,
        'now' => ['code' => (string) $nowCode, 'name' => (string) $nowName, 'same' => (string) $nowCode === $code && end($names)['to'] === ''], 'ec' => $hasEc,
        'source' => ['nom' => 'Insee, Code officiel géographique (COG) : communes depuis 1943 et événements sur les communes', 'licence' => INSEE_LICENCE, 'licence_url' => INSEE_LICENCE_URL,
            'url' => 'https://www.insee.fr/fr/information/8740222', 'search' => 'https://www.insee.fr/fr/metadonnees/historique-commune', 'date' => 'COG au 1er janvier 2026']];
}

/* ═════════════ 👶⚰️ Naissances et décès par commune ═════════════ */

function insee_ec_source(array $d): array
{
    return ['nom' => 'Insee, statistiques de l’état civil — naissances et décès domiciliés par commune', 'licence' => INSEE_LICENCE, 'licence_url' => INSEE_LICENCE_URL,
        'url' => (string) ($d['url'] ?? ''), 'url_deces' => (string) ($d['url_deces'] ?? ''), 'date' => (string) ($d['maj'] ?? ''), 'note' => (string) ($d['note'] ?? '')];
}

function insee_ec_rows(PDO $pdo): array
{
    $d = insee_json('insee-etat-civil'); if (!$d) { return []; }
    $pos = ld_code_positions($pdo, null); $last = count($d['years']) - 1; $ly = (int) $d['years'][$last]; $out = [];
    $sum = static fn(?array $v) => $v ? array_sum(array_map('intval', array_filter($v, static fn($x) => $x !== null))) : null;
    foreach ($d['communes'] as $r) {
        [$code, $nom, $n, $dd] = $r;
        $sn = $sum($n); $sd = $sum($dd);
        $out[] = ['commune' => $nom, 'code' => $code, 'dep' => str_starts_with($code, '97') ? substr($code, 0, 3) : substr($code, 0, 2),
            'n_last' => $n[$last] ?? null, 'd_last' => $dd[$last] ?? null, 'n_total' => $sn, 'd_total' => $sd, 'solde' => $sn !== null && $sd !== null ? $sn - $sd : null,
            'year' => $ly, 'arm' => !empty($r[4]) ? 'oui' : 'non', 'lat' => $pos[$code][0] ?? null, 'lon' => $pos[$code][1] ?? null];
    }
    return $out;
}

function insee_ec_commune(array $q): array
{
    $d = insee_json('insee-etat-civil');
    if (!$d) { return ['found' => false, 'installed' => false]; }
    $code = strtoupper(trim((string) ($q['code'] ?? '')));
    $asked = $code; $moved = null;
    $find = static function (string $c) use ($d) { foreach ($d['communes'] as $r) { if ($r[0] === $c) { return $r; } } return null; };
    $r = $find($code);
    if (!$r && ($idx = insee_ch()) && isset($idx['rows'][$code])) { // une commune d'avant : les chiffres de la commune d'aujourd'hui
        [$nc, $nn] = ch_now($idx, $code); $r = $find((string) $nc); if ($r) { $moved = ['code' => (string) $nc, 'name' => (string) $nn]; }
    }
    if (!$r) { return ['found' => false, 'installed' => true, 'code' => $asked]; }
    return ['found' => true, 'installed' => true, 'code' => $r[0], 'name' => $r[1], 'asked' => $asked, 'moved' => $moved, 'years' => $d['years'],
        'naissances' => $r[2], 'deces' => $r[3], 'source' => insee_ec_source($d)];
}

/* ═════════════ ⏳ Espérance de vie par département ═════════════ */

function insee_ev_source(array $d): array
{
    return ['nom' => 'Insee — DEP4 : décès, mortalité et espérance de vie par département et région (séries depuis 1975)', 'licence' => INSEE_LICENCE, 'licence_url' => INSEE_LICENCE_URL,
        'url' => (string) ($d['url'] ?? ''), 'date' => (string) ($d['maj'] ?? '')];
}

function insee_ev_rows(): array
{
    $d = insee_json('insee-esperance-vie'); if (!$d) { return []; }
    $out = [];
    foreach ($d['deps'] as $code => $dep) {
        foreach ($d['years'] as $i => $y) {
            $v = $dep['v'][$i] ?? null; if (!$v || ($v[2] === null && $v[3] === null)) { continue; }
            $out[] = ['dep' => $dep['nom'], 'code' => (string) $code, 'year' => (int) $y, 'ev_f' => $v[2], 'ev_h' => $v[3], 'ecart' => $v[2] !== null && $v[3] !== null ? round($v[2] - $v[3], 1) : null,
                'deces' => $v[0], 'taux' => $v[1]];
        }
    }
    return $out;
}

function insee_ev_dep(array $q): array
{
    $d = insee_json('insee-esperance-vie');
    if (!$d) { return ['found' => false, 'installed' => false]; }
    $code = strtoupper(trim((string) ($q['code'] ?? '')));
    if ($code === '20') { $code = '2A'; }
    $dep = $d['deps'][$code] ?? null;
    if (!$dep) { return ['found' => false, 'installed' => true]; }
    $rows = []; foreach ($d['years'] as $i => $y) { $v = $dep['v'][$i] ?? null; if ($v) { $rows[] = [(int) $y, $v[0], $v[1], $v[2], $v[3]]; } }
    $fr = []; foreach ($d['years'] as $i => $y) { $v = $d['france']['France'][$i] ?? ($d['france']['France métropolitaine'][$i] ?? null); if ($v) { $fr[] = [(int) $y, $v[2], $v[3]]; } }
    return ['found' => true, 'installed' => true, 'code' => $code, 'name' => $dep['nom'], 'rows' => $rows, 'france' => $fr, 'source' => insee_ev_source($d)];
}

/* ═════════════ 👶 La liste des prénoms (pack « Prénoms d'ici et d'ailleurs ») ═════════════ */

function insee_pp(): ?PDO
{
    if (!function_exists('pp_pdo')) { require_once __DIR__ . '/prenoms_pays.php'; }
    return pp_pdo();
}

/** le résumé, prénom par prénom (France entière) : calculé une fois, gardé à côté du pack, refait s'il change */
function insee_prenoms_ensure(): ?PDO
{
    static $memo = [];
    $pack = insee_pp(); if (!$pack) { return null; }
    $p = pp_path(); clearstatcache(true, $p);
    $sig = INSEE_PRENOMS_LISTE_V . ':' . filesize($p) . ':' . filemtime($p);
    if (isset($memo[$sig])) { return $memo[$sig]; }
    $f = pp_dir() . '/prenoms-liste.sqlite';
    $o = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC];
    if (is_file($f)) {
        try { $x = new PDO('sqlite:' . $f, null, null, $o); if ($x->query("SELECT v FROM meta WHERE k='sig'")->fetchColumn() === $sig) { $x->exec('ATTACH DATABASE ' . $x->quote($p) . ' AS pk'); return $memo[$sig] = $x; } } catch (Throwable) {}
        $x = null; @unlink($f);
    }
    @set_time_limit(300);
    $tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
    $x = new PDO('sqlite:' . $tmp, null, null, $o);
    $x->exec('PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;
        CREATE TABLE meta(k TEXT PRIMARY KEY, v TEXT);
        CREATE TABLE s(id INTEGER NOT NULL, sexe INTEGER NOT NULL, prenom TEXT NOT NULL, total INTEGER, peak INTEGER, peak_n INTEGER, first INTEGER, last INTEGER, rank INTEGER, deps TEXT, dep1 TEXT, zones TEXT,
            PRIMARY KEY(id, sexe)) WITHOUT ROWID;');
    $nat = (int) $pack->query("SELECT id FROM zones WHERE pays='FR' AND code='' LIMIT 1")->fetchColumn();
    $deps = []; foreach ($pack->query("SELECT id, nom FROM zones WHERE pays='FR' AND code<>''") as $z) { $deps[(int) $z['id']] = (string) $z['nom']; }
    $rows = [];
    if ($nat) {
        $s = $pack->prepare("SELECT c.name, c.sexe, SUM(c.n) t, MIN(c.annee) a, MAX(c.annee) b,
                (SELECT c2.annee || ':' || c2.n FROM counts c2 WHERE c2.name=c.name AND c2.zone=c.zone AND c2.sexe=c.sexe ORDER BY c2.n DESC, c2.annee LIMIT 1) pk, nm.prenom
            FROM counts c JOIN names nm ON nm.id=c.name WHERE c.zone=? GROUP BY c.name, c.sexe");
        $s->execute([$nat]);
        foreach ($s as $r) {
            if (($r['prenom'][0] ?? '_') === '_') { continue; }
            [$py, $pn] = explode(':', (string) $r['pk']) + ['', ''];
            $rows[$r['name'] . ':' . $r['sexe']] = ['id' => (int) $r['name'], 'sexe' => (int) $r['sexe'], 'prenom' => (string) $r['prenom'], 'total' => (int) $r['t'], 'peak' => (int) $py, 'peak_n' => (int) $pn, 'first' => (int) $r['a'], 'last' => (int) $r['b'], 'deps' => []];
        }
    }
    if ($deps && $rows) { // les départements où il fut le plus donné (en nombre, toutes années)
        $s = $pack->query('SELECT name, zone, sexe, SUM(n) t FROM counts WHERE zone IN (' . implode(',', array_keys($deps)) . ') GROUP BY name, zone, sexe');
        foreach ($s as $r) { $k = $r['name'] . ':' . $r['sexe']; if (isset($rows[$k])) { $rows[$k]['deps'][$deps[(int) $r['zone']]] = (int) $r['t']; } }
    }
    foreach ([1, 2] as $sx) { // le rang sur toutes les années, sexe par sexe
        $ofSex = array_filter($rows, static fn($r) => $r['sexe'] === $sx); uasort($ofSex, static fn($a, $b) => $b['total'] <=> $a['total']);
        $i = 0; $rank = 0; $prev = null; foreach ($ofSex as $k => $r) { $i++; if ($r['total'] !== $prev) { $rank = $i; $prev = $r['total']; } $rows[$k]['rank'] = $rank; }
    }
    $ins = $x->prepare('INSERT INTO s VALUES(?,?,?,?,?,?,?,?,?,?,?,?)'); $zoneOf = array_flip($deps);
    $x->beginTransaction();
    foreach ($rows as $r) {
        arsort($r['deps']); $top = array_slice($r['deps'], 0, 3, true);
        $ins->execute([$r['id'], $r['sexe'], $r['prenom'], $r['total'], $r['peak'], $r['peak_n'], $r['first'], $r['last'], $r['rank'] ?? null,
            implode(' · ', array_map(static fn($n, $v) => $n . ' (' . number_format($v, 0, ',', ' ') . ')', array_keys($top), $top)), (string) (array_key_first($top) ?? ''),
            implode(',', array_filter([$nat, $zoneOf[array_key_first($top) ?? ''] ?? null]))]);
    }
    $x->prepare('INSERT INTO meta VALUES(?,?)')->execute(['sig', $sig]);
    $x->prepare('INSERT INTO meta VALUES(?,?)')->execute(['nat', (string) $nat]);
    $x->commit(); $x = null;
    if (!@rename($tmp, $f)) { @unlink($tmp); return null; }
    $x = new PDO('sqlite:' . $f, null, null, $o);
    $x->exec('ATTACH DATABASE ' . $x->quote($p) . ' AS pk');
    return $memo[$sig] = $x;
}

/** l'année choisie (📅 « en l'an X », ou une période : sa première année) */
function insee_prenoms_year(array $qq): ?int
{
    $y = $qq['years'] ?? null; if (!$y) { return null; }
    $v = $y['from'] ?? $y['to'] ?? null;
    return $v === null ? null : (int) $v;
}

function insee_prenoms_sql(PDO $x, ?int $year): array
{
    $nat = (int) $x->query("SELECT v FROM meta WHERE k='nat'")->fetchColumn();
    $cols = "s.prenom AS name, CASE s.sexe WHEN 1 THEN 'garçon' ELSE 'fille' END AS sex, s.total AS total, s.rank AS rank, s.peak AS peak, s.peak_n AS peak_n, s.first AS first, s.last AS last, s.deps AS deps, s.dep1 AS dep1, s.zones AS zones, s.id AS name_id";
    if ($year === null) { return ["SELECT $cols, NULL AS year, NULL AS n_year, NULL AS rank_year FROM s", []]; }
    return ["SELECT $cols, $year AS year, c.n AS n_year, c.rang AS rank_year FROM s JOIN pk.counts c ON c.name=s.id AND c.zone=$nat AND c.sexe=s.sexe AND c.annee=" . (int) $year, []];
}

/** le fichier écrit « MARIE-THERESE » : « thérèse » doit le trouver */
function insee_prenoms_fold(array $qq): array
{
    $f = static fn($v) => is_string($v) ? strtoupper(ascii_fold($v)) : $v;
    $qq['q'] = $f($qq['q']);
    foreach ($qq['filters'] as &$x) { if (($x['key'] ?? '') === 'name' && isset($x['value'])) { $x['value'] = is_array($x['value']) ? array_map($f, $x['value']) : $f($x['value']); } }
    return $qq;
}

const INSEE_PRENOMS_KEYS = ['name', 'sex', 'total', 'rank', 'peak', 'peak_n', 'first', 'last', 'deps', 'dep1', 'year', 'n_year', 'rank_year'];

function insee_prenoms_query(PDO $pdo, PDO $pack, array $qq): array
{
    $x = insee_prenoms_ensure(); if (!$x) { return ['rows' => [], 'total' => 0, 'installed' => false]; }
    $year = insee_prenoms_year($qq); $qq = insee_prenoms_fold($qq);
    [$sql] = insee_prenoms_sql($x, $year);
    $def = ['keys' => INSEE_PRENOMS_KEYS, 'text' => ['name']];
    [$where, $args] = ld_sql_where($def, ['years' => null, 'near' => null] + $qq, $pdo);
    $c = $x->prepare('SELECT COUNT(*) FROM (' . $sql . ') t' . $where); $c->execute($args); $total = (int) $c->fetchColumn();
    $sort = in_array($qq['sort'], INSEE_PRENOMS_KEYS, true) ? $qq['sort'] : ($year !== null ? 'rank_year' : 'total');
    $dir = $qq['sort'] !== '' ? $qq['dir'] : ($sort === 'total' ? 'desc' : 'asc');
    $s = $x->prepare('SELECT * FROM (' . $sql . ') t' . $where . ' ORDER BY t."' . $sort . '" IS NULL, t."' . $sort . '" ' . strtoupper($dir) . ', t."total" DESC LIMIT ' . $qq['limit'] . ' OFFSET ' . $qq['offset']);
    $s->execute($args);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as &$r) { $r['name'] = insee_prenom_display((string) $r['name']); }
    return ['rows' => $rows, 'total' => $total, 'more' => false, 'year' => $year];
}

function insee_prenoms_facet(PDO $pdo, PDO $pack, string $key, array $qq): array
{
    $x = insee_prenoms_ensure(); if (!$x || !in_array($key, ['sex', 'dep1', 'peak'], true)) { return ['values' => []]; }
    [$sql] = insee_prenoms_sql($x, insee_prenoms_year($qq)); $qq = insee_prenoms_fold($qq);
    [$where, $args] = ld_sql_where(['keys' => INSEE_PRENOMS_KEYS, 'text' => ['name']], ['years' => null, 'near' => null] + $qq, $pdo, $key);
    $s = $x->prepare('SELECT t."' . $key . '" v, COUNT(*) n FROM (' . $sql . ') t' . $where . ' GROUP BY t."' . $key . '" ORDER BY n DESC LIMIT 300'); $s->execute($args);
    return ['values' => array_values(array_filter(array_map(static fn($r) => [(string) $r['v'], (int) $r['n']], $s->fetchAll(PDO::FETCH_ASSOC)), static fn($v) => $v[0] !== ''))];
}

/** « MARIE-THERESE » → « Marie-Therese » (le fichier de l'Insee écrit les prénoms en capitales sans accents) */
function insee_prenom_display(string $s): string
{
    return (string) preg_replace_callback('/(^|[-\s\'])(\p{L})/u', static fn($m) => $m[1] . mb_strtoupper($m[2]), mb_strtolower($s));
}

/* ═════════════ les sources pour lib/listes_donnees.php ═════════════ */

function insee_ld_sources(): array
{
    return [
        'insee_prenoms' => ['open' => static fn() => insee_pp(), 'keys' => INSEE_PRENOMS_KEYS, 'text' => ['name'],
            'query' => static fn(PDO $pdo, PDO $pack, array $qq) => insee_prenoms_query($pdo, $pack, $qq),
            'facet' => static fn(PDO $pdo, PDO $pack, string $key, array $qq) => insee_prenoms_facet($pdo, $pack, $key, $qq)],
        'insee_cog' => ['open' => static function () { if (!function_exists('ch_files')) { require_once __DIR__ . '/commune_histoire.php'; } return ch_files() ? insee_mem() : null; }, 'php' => static fn(PDO $h, PDO $pdo) => insee_cog_rows($pdo),
            'text' => ['name', 'now', 'code'], 'y1' => 'from', 'y2' => 'to', 'geo' => ['lat', 'lon'], 'sort' => 'name'],
        'insee_ec' => ['open' => static fn() => is_file(insee_data_file('insee-etat-civil')) ? insee_mem() : null, 'php' => static fn(PDO $h, PDO $pdo) => insee_ec_rows($pdo),
            'text' => ['commune', 'code'], 'geo' => ['lat', 'lon'], 'sort' => 'commune'],
        'insee_ev' => ['open' => static fn() => is_file(insee_data_file('insee-esperance-vie')) ? insee_mem() : null, 'php' => static fn() => insee_ev_rows(),
            'text' => ['dep', 'code'], 'y1' => 'year', 'sort' => 'dep'],
    ];
}

/** les sources, pour « À propos » (et les noms de famille : publiés par l'Insee, pas intégrés ici — un lien) */
function insee_about(): array
{
    $ec = insee_json('insee-etat-civil') ?? []; $ev = insee_json('insee-esperance-vie') ?? [];
    return ['licence' => INSEE_LICENCE, 'licence_url' => INSEE_LICENCE_URL, 'sources' => [
        ['id' => 'prenoms', 'nom' => 'Insee — Fichier des prénoms (pack « Prénoms d’ici et d’ailleurs »)', 'url' => 'https://www.insee.fr/fr/statistiques/8205621', 'date' => 'selon le pack installé', 'installed' => (bool) insee_pp()],
        ['id' => 'cog', 'nom' => 'Insee — Code officiel géographique : communes depuis 1943, événements sur les communes', 'url' => 'https://www.insee.fr/fr/information/8740222', 'date' => 'COG au 1er janvier 2026', 'installed' => (bool) insee_ch()],
        ['id' => 'ec', 'nom' => 'Insee — Naissances et décès domiciliés par commune, 2008 → 2025', 'url' => 'https://www.insee.fr/fr/statistiques/1893255', 'url2' => 'https://www.insee.fr/fr/statistiques/1893253', 'date' => (string) ($ec['maj'] ?? ''), 'installed' => (bool) $ec],
        ['id' => 'ev', 'nom' => 'Insee — DEP4 : décès, mortalité et espérance de vie par département, depuis 1975', 'url' => 'https://www.insee.fr/fr/statistiques/8999023', 'date' => (string) ($ev['maj'] ?? ''), 'installed' => (bool) $ev],
    ], 'noms' => ['nom' => 'Insee — Fichier des noms (noms de famille par décennie de naissance, 1891 → 2000)', 'url' => 'https://www.insee.fr/fr/statistiques/3536630', 'date' => 'mai 2018',
        'licence' => INSEE_LICENCE, 'integre' => false]];
}

function insee_api_get(PDO $pdo, string $action, array $q): array
{
    if (!function_exists('ld_code_positions')) { require_once __DIR__ . '/listes_donnees.php'; }
    return match ($action) {
        'insee_cog_history' => insee_cog_history($q),
        'insee_ec_commune' => insee_ec_commune($q),
        'insee_ev_dep' => insee_ev_dep($q),
        'insee_about' => insee_about(),
        default => throw new LcndaBadInput('Action inconnue.'),
    };
}
