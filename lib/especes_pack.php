<?php
declare(strict_types=1);

/**
 * 🐾🌱 Espèces : le catalogue livré (lib/especes-catalogue.json) et le pack facultatif « photos et aires de répartition »
 * (tv-especes_animaux, tv-especes_plantes : 📦 grands packs du lot V, lib/grands_packs.php). Lu par lib/especes_animales.php.
 *
 *  - Le catalogue (≈ 170 animaux, ≈ 190 plantes, races et variétés anciennes de France) : noms écrits à la main, numéros Wikidata
 *    retrouvés par scripts/especes/catalogue.py (CC0). Livré avec l'app : on cherche et on choisit SANS Internet.
 *  - Le pack (facultatif, fabriqué par .github/workflows/especes-packs.yml → scripts/especes/build_pack.py, déposé dans la version
 *    GitHub « telech-v-donnees ») : une photo par espèce et sa carte de répartition (Wikimedia Commons, CC0 / domaine public / CC BY /
 *    CC BY-SA SEULEMENT, auteur + licence + page gardés), les observations GBIF (CC0 et CC BY 4.0 seulement, par degré) et les pays.
 *    Installé, il est lu sans Internet : à la première lecture il est « déplié » dans le cache (cache/especes-animales/pack-<sorte>/ :
 *    une petite fiche par espèce, les images à part), refait tout seul quand le pack change (taille, date), oublié quand il est retiré.
 *  - 🌍 Le catalogue du monde (lib/especes_monde.php : assets/data/especes-monde.json.gz, ou le pack complet tv-especes_monde) : esp_catalog
 *    y cherche aussi (recherche tapée, groupe, pays), esp_catalog_entry et la fiche courte le connaissent.
 *  Rien ne part sur Internet ici : on lit des fichiers de l'ordinateur (même en mode consultation).
 */

require_once __DIR__ . '/especes_monde.php';

const ESP_PACK_IDS = ['animal' => 'tv-especes_animaux', 'plante' => 'tv-especes_plantes'];
const ESP_KINDS = ['animal', 'plante'];

function esp_kind(mixed $k): string { $k = is_string($k) ? strtolower(trim($k)) : ''; return in_array($k, ESP_KINDS, true) ? $k : 'animal'; }

/* ═════════════════════ le catalogue livré ═════════════════════ */

function esp_catalog_all(): array
{
    static $c = null;
    if ($c === null) {
        $j = json_decode((string) @file_get_contents(__DIR__ . '/especes-catalogue.json'), true);
        $c = is_array($j) ? $j : ['cats' => [], 'animal' => [], 'plante' => []];
    }
    return $c;
}
/** une entrée du catalogue (toutes sortes) */
function esp_catalog_entry(string $qid): ?array
{
    foreach (ESP_KINDS as $k) { foreach (esp_catalog_all()[$k] ?? [] as $r) { if (($r['q'] ?? '') === $qid) { return $r + ['kind' => $k]; } } }
    // 🌍 sinon le catalogue du monde (lib/especes_monde.php) : même forme (q, fr, la, cat, sorte, kind) + groupe, pays, espèce, titre Wikipédia
    $m = esp_monde_entry($qid);
    return $m ? ['q' => $m['qid'], 'fr' => $m['fr'], 'la' => $m['la'], 'cat' => '', 'sorte' => $m['sorte'], 'kind' => $m['kind'], 'g' => $m['g'], 'pays' => $m['pays'],
        'esp' => $m['esp'], 'w' => $m['w'], 'alt' => $m['alt'], 'names' => $m['names'], 'monde' => true] : null;
}

/* ═════════════════════ le pack (installé ou livré) ═════════════════════ */

/** le fichier du pack : livré avec l'app (assets/data), sinon installé (📦 grands packs) ; null s'il n'y en a pas */
function esp_pack_file(string $kind): ?string
{
    $id = ESP_PACK_IDS[esp_kind($kind)];
    $f = APP_ROOT . '/assets/data/' . $id . '.json.gz';
    if (is_file($f)) { return $f; }
    if (!function_exists('gp_dir')) { require_once __DIR__ . '/grands_packs_route.php'; }
    $f = gp_dir() . '/' . $id . '.json.gz';
    return is_file($f) ? $f : null;
}
function esp_pack_dir(string $kind): string { return esp_cache_dir() . '/pack-' . esp_kind($kind); }

/** le pack déplié (dossier) ; null s'il n'est pas installé ou illisible */
function esp_pack(string $kind): ?array
{
    static $memo = [];
    $kind = esp_kind($kind);
    if (array_key_exists($kind, $memo)) { return $memo[$kind]; }
    $f = esp_pack_file($kind);
    if ($f === null) { return $memo[$kind] = null; }
    clearstatcache(true, $f);
    $sig = filesize($f) . '-' . filemtime($f);
    $dir = esp_pack_dir($kind);
    $info = json_decode((string) @file_get_contents($dir . '/info.json'), true);
    if (!is_array($info) || ($info['sig'] ?? '') !== $sig) { $info = esp_pack_unfold($kind, $f, $sig); }
    return $memo[$kind] = $info;
}

/** déplie le pack : info.json (sommaire), index.json (lignes légères), q/<Q>.json (une espèce), img/<fichier> (les images) */
function esp_pack_unfold(string $kind, string $file, string $sig): ?array
{
    $dir = esp_pack_dir($kind);
    $lock = @fopen(esp_cache_dir(true) . '/pack-' . $kind . '.lock', 'c');
    if ($lock) { flock($lock, LOCK_EX); }
    try {
        $info = json_decode((string) @file_get_contents($dir . '/info.json'), true);
        if (is_array($info) && ($info['sig'] ?? '') === $sig) { return $info; } // déplié entre-temps par une autre demande
        @ini_set('memory_limit', '768M');
        $raw = @gzdecode((string) file_get_contents($file));
        $j = is_string($raw) ? json_decode($raw, true) : null; unset($raw);
        if (!is_array($j) || !is_array($j['rows'] ?? null)) { return null; }
        $tmp = $dir . '.tmp-' . bin2hex(random_bytes(4));
        @mkdir($tmp . '/q', 0775, true); @mkdir($tmp . '/img', 0775, true);
        $imgs = is_array($j['imgs'] ?? null) ? $j['imgs'] : [];
        $okImg = [];
        foreach ($imgs as $name => $v) {
            if (!is_string($name) || !preg_match('/^q\d{1,12}-(photo|range)\.(webp|jpg|png)$/', $name) || !is_array($v) || !is_string($v[0] ?? null)) { continue; }
            if (!preg_match('#^data:image/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$#', $v[0], $m)) { continue; }
            $bin = base64_decode($m[2], true);
            if ($bin === false || strlen($bin) < 8 || strlen($bin) > 2_000_000) { continue; }
            $magic = ['webp' => substr($bin, 8, 4) === 'WEBP', 'jpeg' => substr($bin, 0, 2) === "\xFF\xD8", 'png' => substr($bin, 0, 4) === "\x89PNG"];
            if (empty($magic[$m[1]])) { continue; }
            file_put_contents($tmp . '/img/' . $name, $bin);
            $okImg[$name] = true;
        }
        $s = static fn($v, int $n = 200) => mb_substr(trim((string) (is_scalar($v) ? $v : '')), 0, $n);
        $credit = static function ($c) use ($s, $okImg): ?array {
            if (!is_array($c) || empty($okImg[$c['f'] ?? ''])) { return null; }
            $page = (string) ($c['page'] ?? '');
            return ['f' => (string) $c['f'], 'title' => $s($c['title'] ?? '', 200), 'licence' => $s($c['lic'] ?? '', 60) ?: '?', 'author' => $s($c['author'] ?? '', 160) ?: 'auteur non indiqué',
                'licence_url' => preg_match('#^https?://#', (string) ($c['licurl'] ?? '')) ? $s($c['licurl'], 300) : '',
                'page' => preg_match('#^https://commons\.wikimedia\.org/#', $page) ? $s($page, 400) : ''];
        };
        $index = [];
        foreach ($j['rows'] as $r) {
            if (!is_array($r) || !preg_match('/^Q[1-9]\d{0,11}$/', (string) ($r['q'] ?? ''))) { continue; }
            $q = (string) $r['q'];
            $occ = null;
            if (is_array($r['occ'] ?? null)) {
                $o = $r['occ'];
                $pts = [];
                foreach (array_slice(is_array($o['points'] ?? null) ? $o['points'] : [], 0, 2000) as $p) { if (is_array($p) && count($p) >= 3 && is_numeric($p[0]) && is_numeric($p[1])) { $pts[] = ['lat' => (float) $p[0], 'lon' => (float) $p[1], 'n' => (int) $p[2]]; } }
                $cc = [];
                foreach (array_slice(is_array($o['countries'] ?? null) ? $o['countries'] : [], 0, 250) as $c) { if (is_array($c) && preg_match('/^[A-Z]{2}$/', (string) ($c[0] ?? ''))) { $cc[] = [(string) $c[0], (int) ($c[1] ?? 0)]; } }
                $lic = [];
                foreach ((is_array($o['licences'] ?? null) ? $o['licences'] : []) as $k => $v) { if (in_array($k, ['CC0 1.0', 'CC BY 4.0'], true)) { $lic[$k] = (int) $v; } }
                $occ = ['ok' => true, 'points' => $pts, 'countries' => $cc, 'total' => (int) ($o['total'] ?? 0), 'shown' => (int) ($o['shown'] ?? 0), 'licences' => $lic,
                    'datasets' => (int) ($o['datasets'] ?? 0), 'date' => $s($o['date'] ?? '', 10), 'url' => preg_match('#^https://www\.gbif\.org/#', (string) ($o['url'] ?? '')) ? $s($o['url'], 400) : ''];
            }
            $row = ['qid' => $q, 'fr' => $s($r['fr'] ?? '', 120), 'la' => $s($r['la'] ?? '', 120), 'cat' => $s($r['cat'] ?? '', 30),
                'photo' => $credit($r['photo'] ?? null), 'range' => $credit($r['range'] ?? null), 'occ' => $occ,
                'gbif' => (int) ($r['gbif'] ?? 0), 'inat' => preg_match('/^\d{1,10}$/', (string) ($r['inat'] ?? '')) ? (string) $r['inat'] : '',
                'iucn' => preg_match('/^\d{1,10}$/', (string) ($r['iucn'] ?? '')) ? (string) $r['iucn'] : ''];
            file_put_contents($tmp . '/q/' . $q . '.json', json_encode($row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
            $index[$q] = ['qid' => $q, 'fr' => $row['fr'], 'la' => $row['la'], 'cat' => $row['cat'], 'img' => $row['photo']['f'] ?? '', 'range' => !empty($row['range']), 'occ' => $occ !== null];
        }
        $info = ['sig' => $sig, 'kind' => $kind, 'id' => ESP_PACK_IDS[$kind], 'built' => $s($j['built'] ?? '', 10), 'rows' => count($index), 'images' => count($okImg),
            'photos' => count(array_filter($index, static fn($x) => $x['img'] !== '')), 'ranges' => count(array_filter($index, static fn($x) => $x['range'])),
            'licence' => $s($j['licence'] ?? '', 300), 'source' => $s($j['source'] ?? '', 300), 'mock' => !empty($j['mock'])];
        file_put_contents($tmp . '/index.json', json_encode($index, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        file_put_contents($tmp . '/info.json', json_encode($info, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        esp_rmdir($dir);
        if (!@rename($tmp, $dir)) { esp_rmdir($tmp); return null; }
        return $info;
    } catch (Throwable $e) {
        return null;
    } finally {
        if ($lock) { flock($lock, LOCK_UN); fclose($lock); }
    }
}
function esp_rmdir(string $d): void
{
    if (!is_dir($d)) { return; }
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($d, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) { $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname()); }
    @rmdir($d);
}
function esp_pack_index(string $kind): array
{
    if (!esp_pack($kind)) { return []; }
    $j = json_decode((string) @file_get_contents(esp_pack_dir($kind) . '/index.json'), true);
    return is_array($j) ? $j : [];
}
/** la ligne du pack pour une espèce (cherchée dans les deux packs) ; null sinon */
function esp_pack_row(string $qid, string $kind = ''): ?array
{
    foreach ($kind !== '' ? [esp_kind($kind)] : ESP_KINDS as $k) {
        if (!esp_pack($k)) { continue; }
        $f = esp_pack_dir($k) . '/q/' . $qid . '.json';
        if (is_file($f)) { $j = json_decode((string) file_get_contents($f), true); if (is_array($j)) { return $j + ['kind' => $k]; } }
    }
    return null;
}

/** GET esp_pimg&k=animal|plante&f=<fichier> : une image du pack (jamais un autre fichier) */
function esp_pimg(array $q): never
{
    $k = esp_kind($q['k'] ?? ''); $n = (string) ($q['f'] ?? '');
    $f = esp_pack($k) && preg_match('/^q\d{1,12}-(photo|range)\.(webp|jpg|png)$/', $n) ? esp_pack_dir($k) . '/img/' . $n : '';
    if ($f === '' || !is_file($f)) { http_response_code(404); header('Content-Type: text/plain'); echo 'Image absente.'; exit; }
    $mime = ['webp' => 'image/webp', 'jpg' => 'image/jpeg', 'png' => 'image/png'][pathinfo($n, PATHINFO_EXTENSION)];
    header('Content-Type: ' . $mime); header('X-Content-Type-Options: nosniff'); header('Cache-Control: private, max-age=86400'); header('Content-Length: ' . filesize($f));
    readfile($f); exit;
}

/** l'état des deux packs (pour l'écran : « installé le … » ou « 📦 Installer ») */
function esp_pack_info(): array
{
    $out = [];
    foreach (ESP_KINDS as $k) {
        $p = esp_pack($k);
        $out[$k] = ['id' => ESP_PACK_IDS[$k], 'installed' => (bool) $p] + ($p ? ['built' => $p['built'], 'rows' => $p['rows'], 'photos' => $p['photos'], 'ranges' => $p['ranges'], 'licence' => $p['licence'], 'source' => $p['source']] : []);
    }
    return $out;
}

/**
 * GET esp_catalog&kind=&cat=&q=[&g=&pays=&n=] → les espèces du catalogue écrit à la main (filtrées), puis, pour une recherche tapée ou un
 * groupe / pays choisi, celles du 🌍 catalogue du monde (lib/especes_monde.php : sans Internet) ; la vignette du pack s'il est installé.
 * g : un groupe du monde (« races », « oiseaux »…) ; pays : un code ISO (races et variétés) ; cat : une catégorie du catalogue écrit à la main.
 */
function esp_catalog(array $q): array
{
    $kind = esp_kind($q['kind'] ?? '');
    $cat = (string) ($q['cat'] ?? '');
    $g = preg_match('/^[a-z]{2,20}$/', (string) ($q['g'] ?? '')) ? (string) $q['g'] : '';
    $pays = preg_match('/^[A-Za-z]{2}$/', (string) ($q['pays'] ?? '')) ? strtoupper((string) $q['pays']) : '';
    $f = esp_fold((string) ($q['q'] ?? ''));
    $all = esp_catalog_all();
    $pix = esp_pack_index($kind);
    $rows = [];
    foreach ($all[$kind] ?? [] as $r) {
        if ($cat !== '' && ($r['cat'] ?? '') !== $cat) { continue; }
        if ($f !== '' && !str_contains(esp_fold(($r['fr'] ?? '') . ' ' . ($r['la'] ?? '')), $f)) { continue; }
        $rows[] = ['qid' => (string) $r['q'], 'fr' => (string) ($r['fr'] ?? ''), 'la' => (string) ($r['la'] ?? ''), 'cat' => (string) ($r['cat'] ?? ''), 'sorte' => (string) ($r['sorte'] ?? ''),
            'pimg' => (string) ($pix[$r['q']]['img'] ?? ''), 'catalog' => true];
    }
    if ($f !== '') { usort($rows, static fn($a, $b) => [!str_starts_with(esp_fold($a['fr']), $f), esp_fold($a['fr'])] <=> [!str_starts_with(esp_fold($b['fr']), $f), esp_fold($b['fr'])]); }
    // 🌍 le catalogue du monde : complète ces lignes (groupe, pays, espèce, autres noms) et ajoute les autres
    $monde = esp_monde_get(array_column($rows, 'qid'));
    foreach ($rows as &$r) {
        $m = $monde[$r['qid']] ?? null;
        if ($m) { $r += ['g' => $m['g'], 'esp' => $m['esp'], 'pays' => $m['pays'], 'w' => $m['w'], 'names' => $m['names']]; }
    }
    unset($r);
    if ($g !== '' || $pays !== '') { $rows = array_values(array_filter($rows, static fn($r) => ($g === '' || ($r['g'] ?? '') === $g) && ($pays === '' || in_array($pays, $r['pays'] ?? [], true)))); }
    if ($f !== '' || $g !== '' || $pays !== '') {
        foreach (esp_monde_search($kind, (string) ($q['q'] ?? ''), $g, $pays, max(20, min(400, (int) ($q['n'] ?? 0) ?: ($f !== '' ? 80 : 200))), array_column($rows, 'qid')) as $m) {
            $m['pimg'] = (string) ($pix[$m['qid']]['img'] ?? '');
            $rows[] = $m;
        }
    }
    return ['ok' => true, 'kind' => $kind, 'cats' => $all['cats'][$kind] ?? [], 'rows' => $rows, 'pack' => esp_pack_info()[$kind], 'no_net' => esp_no_net(),
        'monde' => esp_monde_info($kind),
        'source' => ['label' => 'Wikidata', 'licence' => (string) ($all['licence'] ?? 'CC0 1.0'), 'url' => (string) ($all['url'] ?? 'https://www.wikidata.org/wiki/Wikidata:Licensing'), 'built' => (string) ($all['built'] ?? '')]];
}

/** la fiche courte (sans Internet) : le catalogue et le pack — noms, sorte, liens ↗ (Wikidata, Wikipédia, GBIF, iNaturalist, UICN) */
function esp_min_card(string $qid, string $kind): ?array
{
    $c = esp_catalog_entry($qid); $p = esp_pack_row($qid);
    if (!$c && !$p) { return null; }
    $kind = $c['kind'] ?? $p['kind'] ?? $kind;
    $fr = (string) ($c['fr'] ?? $p['fr'] ?? ''); $la = (string) ($c['la'] ?? $p['la'] ?? '');
    $gbif = (int) ($p['gbif'] ?? 0);
    $cats = array_column(esp_catalog_all()['cats'][$kind] ?? [], 2, 0);
    $q = $la !== '' ? $la : $fr;
    $wt = (string) ($c['w'] ?? '');
    $links = array_values(array_filter([
        ['label' => 'Wikidata', 'url' => 'https://www.wikidata.org/wiki/' . $qid],
        ['label' => 'Wikipédia', 'url' => $wt !== '' ? 'https://fr.wikipedia.org/wiki/' . rawurlencode(str_replace(' ', '_', $wt)) : 'https://fr.wikipedia.org/w/index.php?' . http_build_query(['search' => $fr !== '' ? $fr : $la])],
        ['label' => 'GBIF', 'url' => $gbif ? 'https://www.gbif.org/species/' . $gbif : 'https://www.gbif.org/species/search?' . http_build_query(['q' => $q])],
        ($c['sorte'] ?? '') === '' ? ['label' => 'iNaturalist', 'url' => !empty($p['inat']) ? 'https://www.inaturalist.org/taxa/' . $p['inat'] : 'https://www.inaturalist.org/taxa/search?' . http_build_query(['q' => $q])] : null,
        $kind === 'animal' && ($c['sorte'] ?? '') === '' ? ['label' => 'Liste rouge UICN', 'url' => !empty($p['iucn']) ? 'https://www.iucnredlist.org/species/' . $p['iucn'] : 'https://www.iucnredlist.org/search?' . http_build_query(['query' => $q])] : null,
        ['label' => 'Commons', 'url' => 'https://commons.wikimedia.org/w/index.php?' . http_build_query(['search' => 'haswbstatement:P180=' . $qid, 'title' => 'Special:MediaSearch', 'type' => 'image'])],
    ]));
    // 🌍 une espèce du catalogue du monde : son groupe (et, pour une race ou une variété, l'espèce et le pays d'origine) ; ses autres noms
    $desc = (string) ($cats[$c['cat'] ?? $p['cat'] ?? ''] ?? '');
    if (!empty($c['monde'])) {
        $desc = implode(' · ', array_filter([i18n_t(esp_monde_group_label($kind, (string) $c['g'])), i18n_t((string) $c['esp']), implode(', ', array_map('esp_country_name', $c['pays'] ?? []))]));
    }
    $other = array_values(array_unique(array_filter([...($c['alt'] ?? []), ...array_values($c['names'] ?? [])], static fn($x) => $x !== '' && esp_fold($x) !== esp_fold($fr) && esp_fold($x) !== esp_fold($la))));
    return ['qid' => $qid, 'names' => ['fr' => $fr, 'la' => $la, 'other' => array_slice($other, 0, 10)], 'desc' => $desc, 'kind' => $kind, 'sorte' => (string) ($c['sorte'] ?? ''),
        'monde' => !empty($c['monde']) ? ['g' => (string) $c['g'], 'esp' => (string) $c['esp'], 'pays' => $c['pays'] ?? [], 'w' => $wt] : null,
        'rank' => '', 'classification' => [], 'facts' => [], 'kinds' => [], 'uses' => [], 'photos' => [], 'range' => [], 'links' => $links, 'minimal' => true, 'gbif_key' => $gbif,
        'sources' => ['wikidata' => ESP_SOURCES['wikidata']]];
}

/** le nom d'un pays (code ISO) dans la langue de l'app, si PHP le sait (extension intl) ; sinon le code */
function esp_country_name(string $cc): string
{
    $lang = function_exists('i18n_lang') ? (string) i18n_lang() : 'fr';
    $n = function_exists('locale_get_display_region') ? (string) locale_get_display_region('und-' . $cc, $lang ?: 'fr') : '';
    return $n !== '' && $n !== $cc && $n !== 'und-' . $cc ? $n : $cc;
}

/** ajoute à une fiche ce que donne le pack (photo et carte créditées, sans Internet) */
function esp_with_pack(array $card): array
{
    $p = esp_pack_row((string) $card['qid']);
    if (!$p) { return $card; }
    $k = $p['kind'];
    $img = static fn($c, $role) => $c ? ['title' => $c['title'], 'thumb' => '', 'page' => $c['page'], 'author' => $c['author'], 'licence' => $c['licence'], 'licence_url' => $c['licence_url'],
        'desc' => '', 'role' => $role, 'file' => '', 'pack' => $k, 'pfile' => $c['f']] : null;
    $card['pack'] = ['kind' => $k, 'photo' => $img($p['photo'], 'photo'), 'range' => $img($p['range'], 'range'), 'occ' => (bool) $p['occ'], 'gbif' => (int) $p['gbif']];
    // la photo du pack en premier (déjà sur l'ordinateur) ; une photo du même fichier n'est pas montrée deux fois
    foreach (['photo' => 'photos', 'range' => 'range'] as $role => $list) {
        $ph = $card['pack'][$role]; if (!$ph) { continue; }
        $card[$list] = array_values(array_filter($card[$list] ?? [], static fn($x) => str_replace('_', ' ', (string) ($x['title'] ?? '')) !== str_replace('_', ' ', $ph['title'])));
        array_unshift($card[$list], $ph);
    }
    if (empty($card['gbif_key']) && $p['gbif']) { $card['gbif_key'] = (int) $p['gbif']; }
    $card['sources'] = ($card['sources'] ?? []) + ['commons' => ESP_SOURCES['commons'], 'gbif' => ESP_SOURCES['gbif']];
    return $card;
}
