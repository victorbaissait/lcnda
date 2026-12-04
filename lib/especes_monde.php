<?php
declare(strict_types=1);

/**
 * 🌍 Le catalogue des espèces DU MONDE (en plus du petit catalogue écrit à la main, lib/especes-catalogue.json) : faune sauvage
 * (mammifères, oiseaux, reptiles, amphibiens, poissons, insectes, araignées, crustacés, mollusques…), races domestiques de tous les
 * pays (avec l'espèce et le pays d'origine), plantes (arbres, plantes cultivées, plantes à fleurs, fougères, mousses), variétés et
 * cépages. Pour chaque espèce : numéro Wikidata, nom français, noms en 7 autres langues, nom scientifique, groupe, titre de
 * l'article de Wikipédia en français ; pour une race ou une variété : l'espèce et le pays d'origine.
 * Source : Wikidata (CC0 1.0, https://www.wikidata.org/wiki/Wikidata:Licensing), fabriqué par scripts/especes/catalogue-monde.py
 * (.github/workflows/especes-catalogue.yml). Lu SANS Internet.
 *
 *  - Le cœur, livré avec l'app : assets/data/especes-monde.json.gz (les plus connues de chaque groupe, toutes les races et variétés).
 *  - Le pack facultatif « toutes les espèces » : tv-especes_monde (📦 grands packs, version telech-v-donnees) — installé, il remplace le cœur.
 *  Rien n'est lu au démarrage de l'app : à la première recherche, le fichier est « déplié » une fois dans une petite base SQLite du
 *  cache (cache/especes-animales/monde.sqlite ; refaite toute seule quand le fichier change : taille, date), puis interrogée.
 *  Le fichier : un objet JSON, une espèce par ligne (lu ligne à ligne) — colonnes : sorte (a|p), n° (sans Q), fr, latin, groupe,
 *  articles (Wikipédias), titre frwiki (« = » : le nom français), espèce, pays (codes ISO, « , »), noms [en, es, de, it, pt, pl, nl], autres noms (« | »).
 */

const ESP_MONDE_FILE = 'especes-monde.json.gz';
const ESP_MONDE_PACK = 'tv-especes_monde';

/** le fichier lu : le pack complet s'il est installé, sinon le cœur livré ; null s'il n'y a rien */
function esp_monde_file(): ?string
{
    if (($t = (string) getenv('LCNDA_TEST_ESP_MONDE')) !== '' && getenv('GENEALOGY_TEST') === '1') { return is_file($t) ? $t : null; }
    if (!function_exists('gp_dir')) { require_once __DIR__ . '/grands_packs_route.php'; }
    $f = gp_dir() . '/' . ESP_MONDE_PACK . '.json.gz';
    if (is_file($f)) { return $f; }
    $f = APP_ROOT . '/assets/data/' . ESP_MONDE_FILE;
    return is_file($f) ? $f : null;
}

/** la base dépliée (SQLite, en lecture) ; null si le catalogue est absent ou illisible */
function esp_monde_db(): ?PDO
{
    static $memo = false;
    if ($memo !== false) { return $memo; }
    $f = esp_monde_file();
    if ($f === null) { return $memo = null; }
    clearstatcache(true, $f);
    $sig = basename($f) . '-' . filesize($f) . '-' . filemtime($f);
    $db = esp_cache_dir() . '/monde.sqlite';
    $open = static function (string $p): ?PDO {
        try {
            $pdo = new PDO('sqlite:' . $p, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
            $pdo->exec('PRAGMA query_only = 1');
            return $pdo;
        } catch (Throwable $e) { return null; }
    };
    $sigOf = static function (?PDO $pdo): string {
        try { return $pdo ? (string) $pdo->query("SELECT v FROM meta WHERE k='sig'")->fetchColumn() : ''; } catch (Throwable $e) { return ''; }
    };
    $pdo = is_file($db) ? $open($db) : null;
    if ($sigOf($pdo) !== $sig) {
        $pdo = null;
        if (!esp_monde_unfold($f, $sig, $db)) { return $memo = null; }
        $pdo = $open($db);
    }
    return $memo = $pdo;
}

/** déplie le fichier dans la base (une fois par version du fichier) */
function esp_monde_unfold(string $file, string $sig, string $db): bool
{
    $lock = @fopen(esp_cache_dir(true) . '/monde.lock', 'c');
    if ($lock) { flock($lock, LOCK_EX); }
    $tmp = $db . '.tmp-' . bin2hex(random_bytes(4));
    try {
        if (is_file($db)) { // déplié entre-temps par une autre demande ?
            try { $p = new PDO('sqlite:' . $db); if ((string) $p->query("SELECT v FROM meta WHERE k='sig'")->fetchColumn() === $sig) { return true; } } catch (Throwable $e) { /* refaite */ }
            $p = null;
        }
        $in = @gzopen($file, 'rb');
        if (!$in) { return false; }
        $first = (string) gzgets($in, 1 << 20);
        $head = json_decode(substr(rtrim($first), 0, -strlen(',"rows":[')) . '}', true);
        if (!is_array($head) || !str_ends_with(rtrim($first), '"rows":[')) { gzclose($in); return false; }
        $pdo = new PDO('sqlite:' . $tmp, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $pdo->exec('PRAGMA journal_mode = OFF'); $pdo->exec('PRAGMA synchronous = OFF');
        $pdo->exec('CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT)');
        $pdo->exec('CREATE TABLE sp (q TEXT PRIMARY KEY, kind TEXT, fr TEXT, la TEXT, g TEXT, sl INTEGER, w TEXT, esp TEXT, pays TEXT, names TEXT, alt TEXT, hay TEXT, ffr TEXT)');
        $pdo->beginTransaction();
        $ins = $pdo->prepare('INSERT OR IGNORE INTO sp VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
        $groups = [];
        foreach (['animal', 'plante'] as $k) { foreach ((array) ($head['groups'][$k] ?? []) as $g) { if (is_array($g) && preg_match('/^[a-z]{2,20}$/', (string) ($g[0] ?? ''))) { $groups[$k][] = [(string) $g[0], mb_substr((string) ($g[1] ?? ''), 0, 4), mb_substr((string) ($g[2] ?? ''), 0, 80)]; } } }
        $known = []; foreach ($groups as $k => $gs) { foreach ($gs as $g) { $known[$k][$g[0]] = true; } }
        $s = static fn($v, int $n = 160) => mb_substr(trim((string) (is_scalar($v) ? $v : '')), 0, $n);
        $n = 0; $count = []; $pays = [];
        while (!gzeof($in)) {
            $line = rtrim((string) gzgets($in, 1 << 20));
            if ($line === '' || $line === ']}') { continue; }
            $r = json_decode(rtrim($line, ','), true);
            if (!is_array($r) || count($r) < 11) { continue; }
            $kind = $r[0] === 'p' ? 'plante' : ($r[0] === 'a' ? 'animal' : '');
            $q = 'Q' . (int) $r[1]; $g = (string) $r[4];
            if ($kind === '' || (int) $r[1] <= 0 || empty($known[$kind][$g])) { continue; }
            $fr = $s($r[2]); $la = $s($r[3]); $w = (string) $r[6] === '=' ? mb_strtoupper(mb_substr($fr, 0, 1)) . mb_substr($fr, 1) : $s($r[6], 200);
            $names = array_map(static fn($x) => $s($x), array_slice(is_array($r[9]) ? $r[9] : [], 0, 7));
            $alt = $s($r[10], 300);
            $cc = implode(',', array_filter(explode(',', (string) $r[8]), static fn($c) => (bool) preg_match('/^[A-Z]{2}$/', $c)));
            $hay = ' ' . implode(' ', array_unique(array_filter(array_map('esp_fold', [$fr, $la, $w, $s($r[7]), ...$names, ...explode('|', $alt)])))) . ' ';
            $ins->execute([$q, $kind, $fr, $la, $g, (int) $r[5], $w, $s($r[7], 80), $cc, json_encode($names, JSON_UNESCAPED_UNICODE), $alt, $hay, esp_fold($fr)]);
            $n++; $count[$kind][$g] = ($count[$kind][$g] ?? 0) + 1;
            foreach ($cc !== '' ? explode(',', $cc) : [] as $c) { $pays[$kind][$c] = ($pays[$kind][$c] ?? 0) + 1; }
        }
        gzclose($in);
        foreach ($pays as $k => $v) { arsort($pays[$k]); }
        $meta = ['sig' => $sig, 'built' => $s($head['built'] ?? '', 10), 'licence' => $s($head['licence'] ?? 'CC0 1.0', 40), 'url' => $s($head['url'] ?? '', 200),
            'source' => $s($head['source'] ?? 'Wikidata', 80), 'rows' => (string) $n, 'full' => basename($file) === ESP_MONDE_PACK . '.json.gz' ? '1' : '0',
            'groups' => json_encode($groups, JSON_UNESCAPED_UNICODE), 'count' => json_encode($count), 'pays' => json_encode($pays)];
        $m = $pdo->prepare('INSERT INTO meta VALUES (?,?)');
        foreach ($meta as $k => $v) { $m->execute([$k, (string) $v]); }
        $pdo->commit();
        $pdo->exec('CREATE INDEX sp_kind ON sp(kind, g, sl)');
        $pdo->exec('CREATE INDEX sp_sl ON sp(kind, sl)');
        $pdo = null;
        if ($n === 0) { @unlink($tmp); return false; }
        @unlink($db);
        if (!@rename($tmp, $db)) { @unlink($tmp); return false; }
        return true;
    } catch (Throwable $e) {
        @unlink($tmp);
        return false;
    } finally {
        if ($lock) { flock($lock, LOCK_UN); fclose($lock); }
    }
}

function esp_monde_meta(): array
{
    static $m = null;
    if ($m !== null) { return $m; }
    $pdo = esp_monde_db();
    if (!$pdo) { return $m = []; }
    $m = [];
    foreach ($pdo->query('SELECT k, v FROM meta') as $r) { $m[$r['k']] = $r['v']; }
    foreach (['groups', 'count', 'pays'] as $k) { $m[$k] = json_decode((string) ($m[$k] ?? '[]'), true) ?: []; }
    return $m;
}

/** une ligne de la base → une ligne pour l'écran */
function esp_monde_row(array $r): array
{
    $names = json_decode((string) $r['names'], true) ?: [];
    $other = [];
    foreach (['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'] as $i => $l) { if (($names[$i] ?? '') !== '') { $other[$l] = (string) $names[$i]; } }
    return ['qid' => (string) $r['q'], 'fr' => (string) $r['fr'], 'la' => (string) $r['la'], 'cat' => '', 'g' => (string) $r['g'],
        'sorte' => $r['g'] === 'races' ? 'race' : ($r['g'] === 'varietes' ? 'variete' : ''), 'esp' => (string) $r['esp'],
        'pays' => (string) $r['pays'] !== '' ? explode(',', (string) $r['pays']) : [], 'w' => (string) $r['w'], 'names' => $other,
        'alt' => (string) $r['alt'] !== '' ? explode('|', (string) $r['alt']) : [], 'sl' => (int) $r['sl'], 'pimg' => '', 'catalog' => true, 'monde' => true];
}

/**
 * chercher dans le catalogue du monde (sans accents ; français, latin, autres langues, autres noms, titre Wikipédia)
 * $g : un groupe ; $pays : un code ISO (races, variétés) ; $not : numéros déjà montrés (le catalogue écrit à la main)
 */
function esp_monde_search(string $kind, string $text, string $g = '', string $pays = '', int $limit = 80, array $not = []): array
{
    $pdo = esp_monde_db();
    if (!$pdo) { return []; }
    $f = esp_fold($text);
    $where = ['kind = ?']; $args = [$kind];
    if ($g !== '' && preg_match('/^[a-z]{2,20}$/', $g)) { $where[] = 'g = ?'; $args[] = $g; }
    if ($pays !== '' && preg_match('/^[A-Z]{2}$/', $pays)) { $where[] = "(',' || pays || ',') LIKE ?"; $args[] = '%,' . $pays . ',%'; }
    // chaque mot tapé doit se trouver (dans l'ordre qu'on veut) ; le nom français qui commence par ce qu'on a tapé d'abord
    foreach (array_slice(array_filter(explode('-', $f)), 0, 6) as $wd) { $where[] = 'hay LIKE ?'; $args[] = '%' . $wd . '%'; }
    $order = $f !== '' ? 'CASE WHEN ffr = ? THEN 0 WHEN ffr LIKE ? THEN 1 WHEN hay LIKE ? THEN 2 ELSE 3 END, sl DESC, fr' : 'sl DESC, fr';
    $oargs = $f !== '' ? [$f, $f . '%', '% ' . $f . '%'] : [];
    $limit = max(1, min(400, $limit));
    $st = $pdo->prepare('SELECT * FROM sp WHERE ' . implode(' AND ', $where) . ' ORDER BY ' . $order . ' LIMIT ' . ($limit + count($not)));
    $st->execute([...$args, ...$oargs]);
    $skip = array_flip($not); $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (isset($skip[$r['q']])) { continue; }
        $out[] = esp_monde_row($r);
        if (count($out) >= $limit) { break; }
    }
    return $out;
}

/** des espèces par numéro (pour compléter le catalogue écrit à la main : groupe, pays, autres noms) */
function esp_monde_get(array $qids): array
{
    $pdo = esp_monde_db();
    $qids = array_values(array_filter($qids, static fn($q) => (bool) preg_match('/^Q[1-9]\d{0,11}$/', (string) $q)));
    if (!$pdo || !$qids) { return []; }
    $out = [];
    foreach (array_chunk($qids, 400) as $ch) {
        $st = $pdo->prepare('SELECT * FROM sp WHERE q IN (' . implode(',', array_fill(0, count($ch), '?')) . ')');
        $st->execute($ch);
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[$r['q']] = esp_monde_row($r) + ['kind' => (string) $r['kind']]; }
    }
    return $out;
}
function esp_monde_entry(string $qid): ?array { return esp_monde_get([$qid])[$qid] ?? null; }

/** le nom d'un groupe (« Races domestiques ») */
function esp_monde_group_label(string $kind, string $g): string
{
    foreach (esp_monde_meta()['groups'][$kind] ?? [] as $x) { if ($x[0] === $g) { return (string) $x[2]; } }
    return '';
}

/** ce que l'écran montre : groupes (avec leur nombre), pays des races et variétés, date, source ↗ ; le pack complet installé ou non */
function esp_monde_info(string $kind): array
{
    $m = esp_monde_meta();
    if (!$m) { return ['ok' => false, 'rows' => 0, 'groups' => [], 'pays' => [], 'pack' => ESP_MONDE_PACK]; }
    $count = $m['count'][$kind] ?? [];
    $groups = array_map(static fn($g) => [$g[0], $g[1], $g[2], (int) ($count[$g[0]] ?? 0)], $m['groups'][$kind] ?? []);
    $pays = [];
    foreach (($m['pays'][$kind] ?? []) as $c => $n) { $pays[] = [(string) $c, (int) $n]; }
    return ['ok' => true, 'rows' => array_sum($count), 'all' => (int) ($m['rows'] ?? 0), 'groups' => array_values(array_filter($groups, static fn($g) => $g[3] > 0)), 'pays' => $pays,
        'built' => (string) ($m['built'] ?? ''), 'full' => ($m['full'] ?? '0') === '1', 'pack' => ESP_MONDE_PACK,
        'source' => ['label' => 'Wikidata', 'licence' => (string) ($m['licence'] ?? 'CC0 1.0'), 'url' => (string) ($m['url'] ?? '') ?: 'https://www.wikidata.org/wiki/Wikidata:Licensing']];
}
