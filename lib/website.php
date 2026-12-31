<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🌐 Mon site web (Listes → 🛠️ Outils de modification → « 🌐 Mon site web » ; interface : assets/js/heritage-site-web*.js,
 * styles : assets/css/site-web.css). Un site = des pages (HTML), une feuille de styles (CSS), un script (JS), des couleurs
 * et polices (« 🎨 Styles »), gardés en JSON dans la table websites (migration schema_v60) ; les versions dans website_versions.
 *
 * Sûreté :
 *  - le HTML des pages est désamorcé à l'enregistrement (website_defuse : pas de <script>, d'<iframe>, d'objet, de <base>,
 *    d'attribut on…, de lien javascript:/data:) ; le JavaScript de la personne est gardé à part, en texte : il ne tourne que
 *    dans l'aperçu isolé (iframe sandbox, origine opaque) et dans le site exporté (js/script.js) ; jamais dans l'app ;
 *  - les blocs de la généalogie (arbre, fiche, frise, carte, chiffres, photos d'une personne, gens d'un lieu) sont remplis
 *    ici, figés à l'export, avec la règle du partage F11 (gedcom_share_hidden) : aucune personne vivante ni fiche
 *    confidentielle ; une image n'y part que si personne de caché n'y est relié ou repéré ; le nom complet d'une personne
 *    cachée écrit à la main dans un texte est remplacé par « [nom retiré] » à l'export ;
 *  - les images sont réenregistrées (sans EXIF), réduites à 1600 px, avec des noms fabriqués (images/m1.jpg) ;
 *  - les vidéos et les sons gardent leur image et leur son (copie de flux), sans GPS ni appareil si FFmpeg est installé (website_av_clean) ;
 *  - le site exporté a une politique de sécurité (CSP) : scripts seulement depuis ses propres fichiers, rien d'autre.
 * 📁 Fichiers en plus (site.files : css/…, js/…, includes/….php, data/….json ; chemins vérifiés par website_file_path) : écrits à
 * leur chemin dans le .zip, vérifiés comme le reste (noms cachés, images) ; css et js liés après style.css / script.js sur les
 * pages voulues. 🐘 Pages PHP (page.ext = 'php' → slug.php, index.php) : écrites telles quelles à l'export (le PHP n'y est pas
 * exécuté), exécutées pour l'aperçu dans un PHP à part et isolé (lib/website_php.php). site.breakpoints : gardé pour l'éditeur.
 */

require_once __DIR__ . '/website_v5a.php';
require_once __DIR__ . '/website_avance_b.php'; // 🌐 version avancée 14-26 : traductions, hors ligne, moteurs, mesure, livre d’or, auteurs, présentation, liens, livre (lib/website_avance_b.php)
require_once __DIR__ . '/website_avance.php'; // ✨ site avancé (1re moitié) : grille, blocs avancés, thèmes, fil d’Ariane, arbre et frise interactifs, actes, mur, branches, visionneuse, images légères, verrou étendu // 🌳 site familial complet : pages de personnes, recherche, sitemap, verrou, mentions, langues, actualités, QR (v5a)

const SITE_MAX = 20000000;      // octets de JSON
const SITE_PAGES_MAX = 60;
const SITE_HTML_MAX = 2000000;  // une page
const SITE_CSS_MAX = 600000;
const SITE_JS_MAX = 600000;
const SITE_VERSIONS_MAX = 100;
/** 📁 Fichiers en plus (site.files) : css/carte.css, js/menu.js, includes/entete.php, data/x.json… */
const SITE_FILES_MAX = 300;
const SITE_FILE_MAX = 1000000;       // un fichier
const SITE_FILES_TOTAL = 8000000;    // tous les fichiers
const SITE_FILE_KINDS = ['css' => 'css', 'js' => 'js', 'php' => 'php', 'html' => 'html', 'htm' => 'html', 'json' => 'json', 'txt' => 'txt', 'md' => 'txt', 'csv' => 'txt', 'xml' => 'txt',
    'png' => 'image', 'jpg' => 'image', 'jpeg' => 'image', 'gif' => 'image', 'webp' => 'image', 'svg' => 'image', 'ico' => 'image', 'avif' => 'image'];
/** 🖼 une image du site (dossier importé…) : gardée en « data: » dans le JSON, écrite en vrai fichier à l'export */
const SITE_IMAGE_DATA = '#^data:image/(png|jpeg|gif|webp|svg\+xml|x-icon|vnd\.microsoft\.icon|avif);base64,[A-Za-z0-9+/=\s]+$#';
const SITE_IMG_MAX = 1600;
const SITE_REDACTED = '[nom retiré]';
const SITE_BLOCK_KINDS = ['menu', 'person', 'tree', 'timeline', 'map', 'chart', 'photos', 'place', 'diagram', 'arbrevif', 'frisevive', 'mur', 'chiffresvifs', 'pdf']; // les 5 derniers : lib/website_avance.php
const SITE_FROZEN_MAX = 3500000;
/** 🎬 🎧 Les vidéos et les sons du site (blocs « Vidéo », « Son ») : copiés dans medias/ sans être réencodés ; leurs infos cachées
 *  (GPS, appareil, dates, ID3) retirées par FFmpeg s'il est déjà installé (website_av_clean), sinon tels quels, et l'export le dit */
const SITE_AV_EXT = ['mp4' => 'video/mp4', 'm4v' => 'video/mp4', 'webm' => 'video/webm', 'ogv' => 'video/ogg', 'mov' => 'video/quicktime',
    'mp3' => 'audio/mpeg', 'm4a' => 'audio/mp4', 'aac' => 'audio/aac', 'wav' => 'audio/wav', 'ogg' => 'audio/ogg', 'oga' => 'audio/ogg', 'opus' => 'audio/ogg', 'flac' => 'audio/flac'];
const SITE_AV_MAX = 90000000;       // un fichier (les hébergeurs gratuits refusent souvent plus de 100 Mo)
const SITE_AV_TOTAL = 300000000;    // toutes les vidéos et tous les sons d'un site
const SITE_AV_INLINE_MAX = 12000000; // dans une page seule (.html, tout dedans) : au-delà, la vidéo n'y est pas  // une carte figée (image) ou un diagramme figé (SVG)
/** 🗺 Fonds qu'on peut aussi montrer en « carte interactive » dans le site publié : leurs conditions permettent qu'un site
 *  les affiche avec leur mention (OpenStreetMap, OpenTopoMap, OpenHistoricalMap ; CARTO demande maintenant une clé). Les autres fonds (Esri, IGN,
 *  bibliothèques…) restent en image figée ; leur carte interactive passe au fond OpenStreetMap. */
const SITE_MAP_LIVE = [
    'osm' => ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© les contributeurs d’OpenStreetMap', 19],
    'osmfr' => ['https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', '© OpenStreetMap France · © les contributeurs d’OpenStreetMap', 19],
    'osmde' => ['https://a.tile.openstreetmap.de/{z}/{x}/{y}.png', '© les contributeurs d’OpenStreetMap', 18],
    'cyclosm' => ['https://a.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png', '© CyclOSM · © les contributeurs d’OpenStreetMap', 19],
    'relief' => ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png', '© OpenTopoMap (CC-BY-SA) · © les contributeurs d’OpenStreetMap', 17],
    'ohm' => ['https://tile.openhistoricalmap.org/map/{z}/{x}/{y}.png', '© les contributeurs d’OpenHistoricalMap', 18],
];

function website_ready(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    website_schema($pdo); // une ancienne base qui n'aurait pas encore la migration : mêmes tables que schema_v60
    $done = true;
}

function website_schema(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS websites (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}', info_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS website_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, site_id INTEGER NOT NULL,
        label TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (site_id) REFERENCES websites(id) ON DELETE CASCADE)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_website_versions_site ON website_versions(site_id, id)');
    // L3 🕘 Versions : « automatique » (gardée toute seule, par ex. avant un retour en arrière) ou nommée
    $cols = array_column($pdo->query('PRAGMA table_info(website_versions)')->fetchAll(), 'name');
    if (!in_array('auto', $cols, true)) { $pdo->exec('ALTER TABLE website_versions ADD COLUMN auto INTEGER NOT NULL DEFAULT 0'); }
}

/* ═════════ Nettoyage ═════════ */
require_once __DIR__ . '/html_attributs.php';

/** Une adresse sans danger : relative (sans « schéma »), http(s), mailto, tel, # ; pour une image aussi data:image (png, jpeg, gif, webp). */
function website_url_ok(string $raw, bool $isSrc): bool
{
    $v = html_attr_value($raw);
    $v = trim((string) preg_replace('/[\x00-\x20\x7f]+/', '', $v));
    if ($v === '') { return true; }
    if ($isSrc && preg_match('#^data:image/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$#i', $v)) { return true; }
    if (preg_match('#^([a-z][a-z0-9+.\-]*):#i', $v, $m)) { return in_array(strtolower($m[1]), ['http', 'https', 'mailto', 'tel'], true); }
    return true; // une adresse relative (page.html, images/x.jpg, #ancre)
}

/** Les balises qui n'ont rien à faire dans une page de site */
const WEBSITE_TAGS_OUT = ['script', 'style', 'iframe', 'object', 'applet', 'template', 'noscript', 'title', 'frameset', 'noembed', 'noframes', 'xmp', 'plaintext', 'embed', 'base', 'meta', 'link', 'frame', 'portal',
    'animate', 'set', 'animatemotion', 'animatetransform', 'discard', 'foreignobject', 'handler', 'listener', 'param'];

/** Retire d'un HTML de page ce qui pourrait s'exécuter. $removed : combien de choses ont été retirées. */
function website_defuse(string $html, int &$removed = 0): string
{
    $html = (string) preg_replace('/[\x00-\x08\x0B\x0E-\x1F]+/', '', $html);
    $paired = 'script|style|iframe|object|applet|template|noscript|title|frameset|noembed|noframes|xmp|plaintext|handler|listener';
    $single = implode('|', WEBSITE_TAGS_OUT);
    for ($i = 0; $i < 6; $i++) { // <scr<script>ipt> : on recommence jusqu'à ce que plus rien ne bouge
        $before = $html;
        $html = (string) preg_replace_callback('#<\s*(' . $paired . ')\b[^>]*>.*?<\s*/\s*\1\s*>#is', static function () use (&$removed) { $removed++; return ''; }, $html);
        $html = (string) preg_replace_callback('#<\s*/?\s*(' . $single . ')\b[^>]*(?:>|\z)#is', static function () use (&$removed) { $removed++; return ''; }, $html);
        $html = (string) preg_replace('#<\s*/?\s*(html|head|body|!doctype)\b[^>]*>#is', '', $html);
        if ($html === $before) { break; }
    }
    // attributs : événements, srcdoc, formaction, xlink:href, ping, srcset (des adresses qu'on ne vérifie pas une à une)
    $html = (string) preg_replace_callback('#(<[a-z][^>]*?)\s(on[a-z0-9_\-]*|formaction|srcdoc|xlink:href|ping|srcset|imagesrcset)\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#is', static function ($m) use (&$removed) { $removed++; return $m[1]; }, $html);
    for ($i = 0; $i < 3; $i++) { // un attribut sans valeur « onload » (sans =) ne fait rien ; on repasse pour les suites d'attributs
        $html = (string) preg_replace_callback('#(<[a-z][^>]*?)\s(on[a-z0-9_\-]*|formaction|srcdoc|xlink:href|ping|srcset)\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#is', static function ($m) use (&$removed) { $removed++; return $m[1]; }, $html);
    }
    // adresses : href, src, action, poster, data, background, cite, href d'un <use>
    $html = (string) preg_replace_callback('#(\s)(href|src|action|poster|data|background|cite|codebase|dynsrc|lowsrc)\s*=\s*("([^"]*)"|\'([^\']*)\'|([^\s>]+))#i', static function ($m) use (&$removed) {
        $v = $m[4] !== '' ? $m[4] : (($m[5] ?? '') !== '' ? $m[5] : ($m[6] ?? ''));
        if (website_url_ok($v, strtolower($m[2]) !== 'href' && strtolower($m[2]) !== 'action' && strtolower($m[2]) !== 'cite')) { return $m[0]; }
        $removed++;
        return $m[1] . $m[2] . '=""';
    }, $html);
    // style="…" : pas d'expression(), de javascript:, de -moz-binding, de behavior
    $html = (string) preg_replace_callback('#\sstyle\s*=\s*("([^"]*)"|\'([^\']*)\')#i', static function ($m) use (&$removed) {
        $v = $m[2] !== '' ? $m[2] : ($m[3] ?? '');
        $clean = website_css_value_clean(html_entity_decode($v, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        if ($clean !== html_entity_decode($v, ENT_QUOTES | ENT_HTML5, 'UTF-8')) { $removed++; }
        return ' style="' . htmlspecialchars($clean, ENT_QUOTES | ENT_HTML5, 'UTF-8', false) . '"';
    }, $html);
    $html = (string) preg_replace('#(java|vb|live)script\s*:#i', '', $html);
    // puis chaque balise relue comme un navigateur la lit (lib/html_attributs.php) : c'est ce passage qui décide
    return html_filter_attributes($html, static fn(string $n, string $v): bool => !str_starts_with($n, 'on') && !in_array($n, ['formaction', 'srcdoc', 'xlink:href', 'ping', 'srcset', 'imagesrcset'], true)
        && (!in_array($n, ['href', 'src', 'action', 'poster', 'data', 'background', 'cite', 'codebase', 'dynsrc', 'lowsrc'], true) || website_url_ok($v, !in_array($n, ['href', 'action', 'cite'], true))), $removed, WEBSITE_TAGS_OUT);
}

/** Une page ou un fichier .php : le HTML autour du code est désamorcé comme une page ; le code (<?php … ?>, <?= … ?>) est
 *  gardé tel quel (il ne s'exécute que dans le site exporté, ou dans un PHP à part, isolé : lib/website_php.php). */
function website_defuse_php(string $src, int &$removed = 0): string
{
    $parts = preg_split('#(<\?(?:php\b|=).*?(?:\?>|\z))#is', str_replace("\0", '', $src), -1, PREG_SPLIT_DELIM_CAPTURE);
    if ($parts === false) { return website_defuse($src, $removed); }
    foreach ($parts as $i => $p) { if ($i % 2 === 0 && $p !== '') { $parts[$i] = website_defuse($p, $removed); } }
    return implode('', $parts);
}

/** Le chemin d'un fichier en plus : minuscules, chiffres, - _ . / ; ni « .. », ni / au début ; 120 caractères ; null si inutilisable */
function website_file_path(mixed $raw): ?string
{
    if (!is_string($raw)) { return null; }
    $p = strtolower(str_replace('\\', '/', trim($raw)));
    if ($p === '' || strlen($p) > 120 || !preg_match('#^[a-z0-9\-_./]+$#', $p) || str_starts_with($p, '/')) { return null; }
    $seg = explode('/', $p);
    foreach ($seg as $s) { if ($s === '' || $s === '.' || $s === '..' || str_starts_with($s, '.')) { return null; } }
    if (!isset(SITE_FILE_KINDS[pathinfo($p, PATHINFO_EXTENSION)])) { return null; }
    return $p;
}

/** Le nom du fichier d'une page : index.html / index.php pour l'accueil, slug.html ou slug.php */
function website_page_file(array $page, int $i): string
{
    return ($i === 0 ? 'index' : $page['slug']) . '.' . (($page['ext'] ?? 'html') === 'php' ? 'php' : 'html');
}

/** Les fichiers css ou js en plus d'une page, dans l'ordre (pages vide = toutes les pages) */
function website_page_assets(array $site, string $slug, string $kind): array
{
    return array_values(array_filter(is_array($site['files'] ?? null) ? $site['files'] : [], static fn($f) => $f['kind'] === $kind && (empty($f['pages']) || in_array($slug, $f['pages'], true))));
}

/** Un SVG dessiné par l'app (diagramme) : seulement la balise <svg>, désamorcé comme une page (pas de script, d'événement, de lien) */
function website_svg_clean(string $svg, int &$removed = 0): string
{
    $svg = trim($svg);
    if (!preg_match('#^<svg\b[^>]*>.*</svg>$#is', $svg)) { return ''; }
    $svg = website_defuse($svg, $removed);
    $svg = str_replace('<?', '&lt;?', $svg); // jamais de code PHP dans un dessin
    $svg = (string) preg_replace('#\s(href)\s*=\s*("(?!\#)[^"]*"|\'(?!\#)[^\']*\')#i', '', $svg); // dans un SVG : seulement des liens internes (#…)
    $svg = html_filter_attributes($svg, static fn(string $n, string $v): bool => $n !== 'href' || str_starts_with($v, '#'), $removed, WEBSITE_TAGS_OUT);
    return preg_match('#^<svg\b#i', ltrim($svg)) ? $svg : '';
}

/**
 * 🎢 Une course à manipuler (assets/js/heritage-diagram-course-sorties.js : pack ; lue par assets/js/site-course-vive.js) : des dessins types,
 * des textes, des nombres. Tout ce qui n'est pas un dessin simple la refuse en entier (null) : balise inconnue, évènement, adresse.
 */
function website_course_clean(array $v): ?array
{
    $t = $v['t'] ?? null; $s = $v['s'] ?? null; $f = $v['f'] ?? null;
    if (!is_array($t) || !is_array($s) || !is_array($f) || !array_is_list($t) || !array_is_list($s) || !array_is_list($f) || count($f) < 2 || count($f) > 700 || count($t) > 700 || count($s) > 60000) { return null; }
    if (strlen((string) json_encode($v)) > SITE_FROZEN_MAX) { return null; }
    $slots = []; $nums = [];
    foreach ($t as $i => $x) {
        if (!is_string($x) || !preg_match('#^<svg\b[^<>]*>.*</svg>$#su', $x) || preg_match('/&(?!amp;|lt;|gt;|quot;|\#39;)|<[?!]|javascript:|expression\s*\(|@import|https?:/iu', $x)) { return null; }
        if (preg_match_all('#<(/?)([a-z][\w:-]*)((?:\s+[\w:-]+="[^"<>]*")*)\s*/?>#iu', $x, $tags, PREG_SET_ORDER) !== substr_count($x, '<')) { return null; }
        foreach ($tags as $g) {
            if (!preg_match('/^(svg|g|defs|clippath|lineargradient|radialgradient|stop|rect|circle|ellipse|line|polyline|polygon|path|text|tspan|title|desc|image|pattern|mask|use|filter|fe[a-z]+|marker)$/i', $g[2])) { return null; }
            if (preg_match('/\s(on[\w-]*|src|srcset|formaction|xlink:href)\s*=/i', $g[3]) || preg_match('/\shref\s*=\s*"(?!\#|\x{E003}")/iu', $g[3]) || preg_match('/url\(\s*(?!\#)/i', $g[3])) { return null; }
        }
        $slots[$i] = preg_match_all('/[\x{E001}\x{E003}]/u', $x); $nums[$i] = preg_match_all('/\x{E000}/u', $x);
    }
    foreach ($s as $x) { if (!is_string($x) || (strlen($x) > 2500 && !preg_match('#^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$#', $x))) { return null; } }
    $out = [];
    foreach ($f as $x) {
        if (!is_array($x) || !is_int($x[0] ?? null) || !isset($t[$x[0]]) || !is_numeric($x[1] ?? null) || !is_array($x[2] ?? null) || !is_array($x[3] ?? null) || count($x[2]) !== $nums[$x[0]] || count($x[3]) !== $slots[$x[0]]) { return null; }
        foreach ($x[2] as $n) { if (!is_int($n) && !is_float($n)) { return null; } }
        foreach ($x[3] as $n) { if (!is_int($n) || !isset($s[$n])) { return null; } }
        $out[] = [$x[0], $x[1] + 0, array_values($x[2]), array_values($x[3])];
    }
    $l = is_array($v['l'] ?? null) ? $v['l'] : [];
    return ['v' => 1, 'w' => max(100, min(4000, (int) ($v['w'] ?? 1280))), 'h' => max(80, min(8000, (int) ($v['h'] ?? 720))), 'dur' => max(1, min(900, (float) ($v['dur'] ?? 20))), 'hold' => max(0, min(60, (float) ($v['hold'] ?? 2))),
        't' => $t, 's' => $s, 'f' => $out, 'l' => array_map(static fn($k) => mb_substr(safe_text($l[$k] ?? ''), 0, 60), ['play' => 'play', 'pause' => 'pause', 'year' => 'year'])];
}

/** Le petit script des courses à manipuler (assets/js/site-course-vive.js), copié dans le site */
function website_course_js(): string
{
    return (string) @file_get_contents(APP_ROOT . '/assets/js/site-course-vive.js');
}

/** Une page qui a une course à manipuler (bloc 🏛️ diagramme) */
function website_has_course(string $html): bool
{
    return str_contains($html, 'class="lc-course-vive"');
}

/** Une image envoyée en data: (carte figée) : relue et réenregistrée par GD (sans métadonnées), 2000 px au plus ; [octets, extension] */
function website_image_from_data(string $data): ?array
{
    if (!preg_match('#^data:image/(jpeg|png);base64,([A-Za-z0-9+/=]+)$#', $data, $m) || !extension_loaded('gd')) { return null; }
    $bytes = base64_decode($m[2], true);
    $info = $bytes !== false ? @getimagesizefromstring($bytes) : false;
    if (!$info || $info[0] * $info[1] > 8000000) { return null; }
    $im = @imagecreatefromstring($bytes);
    if (!$im) { return null; }
    $r = min(1, 2000 / max($info[0], $info[1])); $w = max(1, (int) round($info[0] * $r)); $h = max(1, (int) round($info[1] * $r));
    $out = imagecreatetruecolor($w, $h); imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
    imagecopyresampled($out, $im, 0, 0, 0, 0, $w, $h, $info[0], $info[1]);
    ob_start(); imagejpeg($out, null, 86); $b = (string) ob_get_clean();
    imagedestroy($out); imagedestroy($im);
    return [$b, 'jpg'];
}

/** La clé d'une carte figée : la même que dans l'app (heritage-site-web.js, mapKey) */
function website_map_key(array $a): string
{
    return 'map:' . safe_int($a['person'] ?? 0) . ':' . (($a['scope'] ?? '') === 'ancestors' ? 'ancestors' : 'person') . ':' . max(1, min(12, safe_int($a['gens'] ?? 6) ?: 6)) . ':' . (preg_match('/^[a-z0-9_]{1,30}$/', (string) ($a['fond'] ?? '')) ? $a['fond'] : 'svg');
}

/** Les lieux d'une carte (personne seule, ou avec ses ancêtres), sans personne cachée : [{lat, lng, name, n}] */
function website_map_points(PDO $pdo, array $a): array
{
    $pid = safe_int($a['person'] ?? 0);
    if (!website_open($pdo, $pid)) { return []; }
    $ids = ($a['scope'] ?? '') === 'ancestors' ? array_keys(h_ancestors($pdo, $pid, max(1, min(12, safe_int($a['gens'] ?? 6) ?: 6)))) : [$pid];
    $pts = [];
    foreach (array_slice($ids, 0, 400) as $id) {
        foreach (website_events($pdo, (int) $id) as $e) {
            if (($e['lat'] === null || $e['lng'] === null) && $e['p'] !== '') { $g = website_geo($pdo, $e['p']); if ($g) { $e['lat'] = $g[0]; $e['lng'] = $g[1]; } } // lieu sans coordonnées : villes du monde de l'app
            if ($e['lat'] === null || $e['lng'] === null || abs($e['lat']) > 85 || abs($e['lng']) > 180) { continue; }
            $k = round($e['lat'], 3) . ',' . round($e['lng'], 3);
            $pts[$k] ??= ['lat' => round($e['lat'], 5), 'lng' => round($e['lng'], 5), 'name' => $e['p'], 'n' => 0];
            $pts[$k]['n']++;
        }
    }
    uasort($pts, static fn($x, $y) => $y['n'] <=> $x['n']);
    return array_values($pts);
}

function website_css_value_clean(string $css): string
{
    $css = str_replace(["\0", '<', '>'], '', $css);
    $css = (string) preg_replace('#expression\s*\(|(java|vb|live)script\s*:|-moz-binding|behavior\s*:|@import#i', '', $css);
    return $css;
}

/** La feuille de styles : pas de « </style », pas d'expression(), @import seulement vers Google Fonts (https). */
function website_css_clean(string $css): string
{
    $css = str_replace("\0", '', $css);
    $css = (string) preg_replace('#<\s*/?\s*(style|script)\b[^>]*>?#i', '', $css);
    $css = str_replace(['<!--', '-->'], '', $css);
    $css = (string) preg_replace('#expression\s*\(|(java|vb|live)script\s*:|-moz-binding|behavior\s*:#i', '', $css);
    $css = (string) preg_replace_callback('#@import\s+(url\()?\s*["\']?([^"\')\s;]+)["\']?\s*\)?[^;]*;?#i', static fn($m) => preg_match('#^https://fonts\.googleapis\.com/#', $m[2]) ? $m[0] : '', $css);
    return (string) preg_replace('#<(?=\s*/?\s*(?:style|script)|!--)#i', '\\\\3c ', $css); // rien de reformé par les retraits ci-dessus (\3c = « < » en CSS)
}

/** Le script : du texte, jamais lancé dans l'app ; « </script » coupé pour qu'il ne sorte pas de sa balise dans l'aperçu. */
function website_js_clean(string $js): string
{
    return (string) preg_replace('#<\s*/\s*script#i', '<\/script', str_replace("\0", '', $js));
}

function website_color(mixed $v, string $d): string
{
    return is_string($v) && preg_match('/^#[0-9a-f]{6}$/i', $v) ? strtolower($v) : $d;
}

function website_font(mixed $v, string $d): string
{
    $v = is_string($v) ? trim(preg_replace('/[^\p{L}\p{N} \-\'.,]/u', '', $v) ?? '') : '';
    return $v !== '' ? mb_substr($v, 0, 80) : $d;
}

function website_slug(string $s): string
{
    require_once __DIR__ . '/text.php'; // ascii_fold : « Hélène » → « helene » sur tous les ordinateurs (iconv en faisait « h-el-ene » sur Mac et Windows)
    $t = strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '-', ascii_fold($s)), '-'));
    return mb_substr($t, 0, 60) ?: 'page';
}

/** Le site reçu → [données nettoyées, résumé, nombre de choses retirées] */
function website_check(mixed $data): array
{
    if (!is_array($data) || !isset($data['pages']) || !is_array($data['pages']) || !array_is_list($data['pages'])) {
        throw new LcndaBadInput('Site illisible : il manque ses pages.');
    }
    if (count($data['pages']) < 1 || count($data['pages']) > SITE_PAGES_MAX) { throw new LcndaBadInput('Un site a de 1 à ' . SITE_PAGES_MAX . ' pages.'); }
    $removed = 0; $pages = []; $slugs = []; $ids = [];
    foreach ($data['pages'] as $i => $p) {
        if (!is_array($p)) { throw new LcndaBadInput('Page illisible.'); }
        $html = is_string($p['html'] ?? null) ? $p['html'] : '';
        if (strlen($html) > SITE_HTML_MAX) { throw new LcndaBadInput('Une page est trop lourde (plus de 2 Mo) : range les images dans les médias, ou partage-la en deux pages.'); }
        $id = is_string($p['id'] ?? null) && preg_match('/^[a-z0-9\-]{1,40}$/', $p['id']) && !isset($ids[$p['id']]) ? $p['id'] : 'p' . ($i + 1) . '-' . bin2hex(random_bytes(3));
        $ids[$id] = true;
        $name = mb_substr(safe_text($p['name'] ?? ''), 0, 80) ?: ($i === 0 ? 'Accueil' : 'Page ' . ($i + 1));
        $slug = $i === 0 ? 'index' : website_slug(is_string($p['slug'] ?? null) && $p['slug'] !== '' ? $p['slug'] : $name);
        if (($slug === 'index' || $slug === 'lisez-moi') && $i > 0) { $slug = 'page-' . ($i + 1); } // « lisez-moi.html » écraserait LISEZ-MOI.html du .zip (Mac, Windows : majuscules = minuscules)
        $base = $slug; $k = 2;
        while (isset($slugs[$slug])) { $slug = $base . '-' . $k++; }
        $slugs[$slug] = true;
        $ext = ($p['ext'] ?? '') === 'php' ? 'php' : 'html';
        $html = website_cadre_attrs($html); // 🖌 data-cadre d'un bloc : validé (cadre_clean), écrit toujours de la même façon
        $pages[] = ['id' => $id, 'name' => $name, 'slug' => $slug, 'ext' => $ext, 'html' => $ext === 'php' ? website_defuse_php($html, $removed) : website_defuse($html, $removed),
            'title' => mb_substr(safe_text($p['title'] ?? ''), 0, 160), 'desc' => mb_substr(safe_text($p['desc'] ?? ''), 0, 300)];
        // 📝 une page écrite en Markdown : son texte source est gardé (la page elle-même reste son HTML, nettoyé comme les autres)
        if (is_string($p['md'] ?? null) && $ext === 'html' && strlen($p['md']) <= SITE_HTML_MAX) { $pages[count($pages) - 1]['md'] = str_replace("\0", '', $p['md']); }
    }
    // 📁 les fichiers en plus : chemin sûr, sorte d'après l'extension, contenu nettoyé comme la feuille, le script ou une page
    $files = []; $paths = []; $total = 0;
    $taken = ['css/style.css' => 1, 'js/script.js' => 1, 'js/carte-lcnda.js' => 1, 'js/diaporama-lcnda.js' => 1, 'js/course-lcnda.js' => 1, 'lisez-moi.txt' => 1, 'lisez-moi.html' => 1];
    foreach ($pages as $i => $p) { $taken[website_page_file($p, $i)] = 1; $taken[($i === 0 ? 'index' : $p['slug']) . '.' . ($p['ext'] === 'php' ? 'html' : 'php')] = 1; }
    $rawFiles = is_array($data['files'] ?? null) ? array_values($data['files']) : [];
    if (count($rawFiles) > SITE_FILES_MAX) { throw new LcndaBadInput('Un site a au plus ' . SITE_FILES_MAX . ' fichiers en plus.'); }
    foreach ($rawFiles as $f) {
        $path = is_array($f) ? website_file_path($f['path'] ?? null) : null;
        if ($path === null || isset($taken[$path]) || isset($paths[$path]) || str_starts_with($path, 'images/') || str_starts_with($path, 'medias/')) { $removed++; continue; } // chemin dangereux, réservé ou en double
        $content = is_string($f['content'] ?? null) ? $f['content'] : '';
        if (strlen($content) > SITE_FILE_MAX) { throw new LcndaBadInput('Le fichier « ' . $path . ' » est trop lourd (1 Mo au plus).'); }
        $total += strlen($content);
        if ($total > SITE_FILES_TOTAL) { throw new LcndaBadInput('Les fichiers en plus sont trop lourds (8 Mo en tout au plus).'); }
        $kind = SITE_FILE_KINDS[pathinfo($path, PATHINFO_EXTENSION)];
        if ($kind === 'image' && !preg_match(SITE_IMAGE_DATA, $content)) { $removed++; continue; } // une image : seulement « data:image/…;base64, »
        $clean = match ($kind) { 'css' => website_css_clean($content), 'js' => website_js_clean($content), 'html' => website_defuse($content, $removed), 'php' => website_defuse_php($content, $removed), 'image' => preg_replace('#\s+#', '', $content), default => str_replace("\0", '', $content) };
        if ($kind === 'css' && $clean !== $content) { $removed++; }
        $paths[$path] = true;
        $id = is_string($f['id'] ?? null) && preg_match('/^[a-z0-9\-_]{1,40}$/i', $f['id']) ? $f['id'] : 'f' . bin2hex(random_bytes(4));
        $on = []; $gone = [];
        if (in_array($kind, ['css', 'js'], true) && is_array($f['pages'] ?? null)) { foreach (array_slice($f['pages'], 0, SITE_PAGES_MAX) as $s) { if (is_string($s) && isset($slugs[$s])) { $on[] = $s; } elseif (is_string($s) && preg_match('/^[a-z0-9-]{1,80}$/', $s)) { $gone[] = $s; } } }
        $on = $on ?: $gone; // toutes ses pages ont été supprimées : il ne sert plus nulle part (une liste vide voudrait dire « sur toutes les pages »)
        $files[] = ['id' => $id, 'path' => $path, 'kind' => $kind, 'content' => $clean, 'pages' => array_values(array_unique($on))];
    }
    // les tailles d'écran de l'éditeur (📱 💻) : gardées telles quelles, seulement des valeurs simples
    $bps = [];
    foreach (is_array($data['breakpoints'] ?? null) ? array_slice(array_values($data['breakpoints']), 0, 40) : [] as $b) {
        if (!is_array($b)) { continue; }
        $bps[] = array_map(static fn($v) => is_string($v) ? mb_substr(str_replace("\0", '', $v), 0, 200) : $v, array_filter(array_slice($b, 0, 20, true), static fn($v, $k) => is_string($k) && (is_string($v) || is_int($v) || is_float($v) || is_bool($v) || $v === null), ARRAY_FILTER_USE_BOTH));
    }
    $css = is_string($data['css'] ?? null) ? $data['css'] : '';
    $js = is_string($data['js'] ?? null) ? $data['js'] : '';
    if (strlen($css) > SITE_CSS_MAX || strlen($js) > SITE_JS_MAX) { throw new LcndaBadInput('La feuille de styles ou le script est trop lourd (600 ko au plus).'); }
    $cssClean = website_css_clean($css);
    if ($cssClean !== $css) { $removed++; }
    $t = is_array($data['theme'] ?? null) ? $data['theme'] : [];
    $num = static fn($v, float $a, float $b, float $d) => is_numeric($v) ? max($a, min($b, (float) $v)) : $d;
    $theme = ['primary' => website_color($t['primary'] ?? '', '#7a2a2a'), 'accent' => website_color($t['accent'] ?? '', '#c8a45c'), 'bg' => website_color($t['bg'] ?? '', '#fbf8f3'),
        'text' => website_color($t['text'] ?? '', '#2b2420'), 'font' => website_font($t['font'] ?? '', 'Georgia'), 'headFont' => website_font($t['headFont'] ?? '', 'Georgia'),
        'width' => (int) $num($t['width'] ?? 1100, 480, 2400, 1100), 'radius' => (int) $num($t['radius'] ?? 8, 0, 60, 8), 'size' => (int) $num($t['size'] ?? 17, 11, 28, 17)];
    if ($cadreAll = cadre_clean($t['cadre'] ?? null)) { $theme['cadre'] = $cadreAll; } // 🖌 le cadre de tous les blocs de la généalogie (lib/cadres.php)
    $theme += website_fond_clean($t); // 🧩 le motif du fond (catalogue commun, lib/fonds_partout.php)
    $s = is_array($data['settings'] ?? null) ? $data['settings'] : [];
    $settings = ['lang' => is_string($s['lang'] ?? null) && preg_match('/^[a-z]{2}(-[A-Z]{2})?$/', $s['lang']) ? $s['lang'] : 'fr',
        'title' => mb_substr(safe_text($s['title'] ?? ''), 0, 120), 'desc' => mb_substr(safe_text($s['desc'] ?? ''), 0, 300),
        'tpl' => is_string($s['tpl'] ?? null) && preg_match('/^[\w-]{1,40}$/', $s['tpl']) ? $s['tpl'] : '', 'credit' => !array_key_exists('credit', $s) || !empty($s['credit'])];
    // ce qui a été figé dans l'app : diagrammes (SVG, dessinés par Graphiques → Mes diagrammes) et cartes avec leur fond (image)
    $frozen = [];
    $allHtml = implode('', array_column($pages, 'html'));
    foreach (is_array($data['frozen'] ?? null) ? array_slice($data['frozen'], 0, 200, true) : [] as $k => $v) {
        $k = (string) $k;
        if (preg_match('/^diagram:(\d{1,9})$/', $k, $m) && is_string($v) && strlen($v) <= SITE_FROZEN_MAX && preg_match('#data-diagram\s*=\s*["\']?' . $m[1] . '\b#', $allHtml)) {
            $svg = website_svg_clean($v, $removed);
            if ($svg !== '') { $frozen[$k] = $svg; }
        } elseif (preg_match('/^course:(\d{1,9})$/', $k, $m) && is_array($v) && preg_match('#data-diagram\s*=\s*["\']?' . $m[1] . '\b#', $allHtml)) {
            $course = website_course_clean($v); if ($course !== null) { $frozen[$k] = $course; } else { $removed++; } // 🎢 une course à manipuler (heritage-diagram-course-sorties.js)
        } elseif (preg_match('/^pdf:(\d{1,9}):(\d{1,2})$/', $k, $m) && is_string($v) && strlen($v) <= SITE_FROZEN_MAX && preg_match('#^data:image/(jpeg|png);base64,[A-Za-z0-9+/=]+$#', $v)
            && preg_match('#data-media\s*=\s*["\']?' . $m[1] . '\b#', $allHtml)) {
            $frozen[$k] = $v; // ✨ 📜 une page d'un PDF, dessinée par l'app (pdf.js) : le bloc « pdf » (lib/website_avance.php)
        } elseif (preg_match('/^map:\d{1,9}:(person|ancestors):\d{1,2}:[a-z0-9_]{1,30}$/', $k) && is_array($v) && is_string($v['img'] ?? null) && strlen($v['img']) <= SITE_FROZEN_MAX
            && preg_match('#^data:image/(jpeg|png);base64,[A-Za-z0-9+/=]+$#', $v['img'])) {
            $frozen[$k] = ['img' => $v['img'], 'credit' => mb_substr(safe_text($v['credit'] ?? ''), 0, 200), 'w' => max(100, min(2000, (int) ($v['w'] ?? 760))), 'h' => max(80, min(2000, (int) ($v['h'] ?? 460))),
                'view' => is_array($v['view'] ?? null) ? ['lat' => max(-85, min(85, (float) ($v['view']['lat'] ?? 0))), 'lng' => max(-180, min(180, (float) ($v['view']['lng'] ?? 0))), 'z' => max(1, min(18, (int) ($v['view']['z'] ?? 6)))] : null];
        }
    }
    $clean = ['v' => 1, 'pages' => $pages, 'css' => $cssClean, 'js' => website_js_clean($js), 'theme' => $theme, 'settings' => $settings, 'frozen' => $frozen ?: new stdClass(), 'files' => $files, 'breakpoints' => $bps];
    if (isset($data['v5a']) && function_exists('website_v5a_clean')) { $clean['v5a'] = website_v5a_clean($data['v5a'], $removed); } // 🌳 v5a (lib/website_v5a.php)
    if (isset($data['avb']) && function_exists('website_avb_clean')) { $clean['avb'] = website_avb_clean($data['avb'], $removed, array_column($pages, 'slug')); } // 🌐 version avancée 14-26 (lib/website_avance_b.php)
    if (isset($data['avA']) && function_exists('website_avA_clean')) { $clean['avA'] = website_avA_clean($data['avA'], $pages); } // ✨ site avancé (lib/website_avance.php)
    $first = ''; $blocks = 0;
    foreach ($pages as $p) {
        if ($first === '' && preg_match('#<h[1-2]\b[^>]*>(.*?)</h[1-2]>#is', $p['html'], $m)) { $first = mb_substr(trim(html_entity_decode(strip_tags($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8')), 0, 120); }
        $blocks += preg_match_all('#data-lc-block\s*=#i', $p['html']);
    }
    $info = ['pages' => count($pages), 'head' => $first, 'blocks' => $blocks, 'tpl' => $settings['tpl'], 'colors' => [$theme['primary'], $theme['bg'], $theme['accent']], 'js' => trim($js) !== '',
        'files' => count($files), 'php' => (bool) array_filter($pages, static fn($p) => $p['ext'] === 'php')];
    return [$clean, $info, $removed];
}

/* ═════════ Les sites et leurs versions ═════════ */

function websites_list(PDO $pdo): array
{
    website_ready($pdo);
    return array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'created_at' => $r['created_at'], 'updated_at' => $r['updated_at'],
        'info' => json_decode((string) $r['info_json'], true) ?: new stdClass()], $pdo->query('SELECT id, name, info_json, created_at, updated_at FROM websites ORDER BY updated_at DESC, id DESC')->fetchAll());
}

function website_get(PDO $pdo, int $id): array
{
    website_ready($pdo);
    $s = $pdo->prepare('SELECT * FROM websites WHERE id=?'); $s->execute([$id]); $r = $s->fetch();
    if (!$r) { throw new RuntimeException('Site introuvable.'); }
    $n = $pdo->prepare('SELECT count(*) FROM website_versions WHERE site_id=?'); $n->execute([$id]);
    return ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'data' => json_decode((string) $r['data_json'], true) ?: new stdClass(),
        'versions' => (int) $n->fetchColumn(), 'updated_at' => $r['updated_at'], 'created_at' => $r['created_at'], 'rev' => content_rev((string) $r['data_json'])];
}

function save_website(PDO $pdo, array $data): array
{
    website_ready($pdo);
    $id = safe_int($data['id'] ?? 0);
    $name = mb_substr(safe_text($data['name'] ?? ''), 0, 200) ?: 'Mon site';
    [$clean, $info, $removed] = website_check($data['data'] ?? null);
    $json = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false || strlen($json) > SITE_MAX) { throw new LcndaBadInput('Site trop lourd (plus de 20 Mo) : range les images dans les médias plutôt que dans les pages.'); }
    $infoJson = json_encode($info, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
    $kept = '';
    if ($id > 0) {
        if (isset($data['rev']) && is_string($data['rev']) && $data['rev'] !== '') { // un autre onglet a enregistré entre-temps
            $c = $pdo->prepare('SELECT data_json FROM websites WHERE id=?'); $c->execute([$id]); $cur = $c->fetchColumn();
            if ($cur !== false && content_rev((string) $cur) !== $data['rev']) {
                if (empty($data['force'])) {
                    $a = $pdo->prepare('SELECT updated_at FROM websites WHERE id=?'); $a->execute([$id]); $GLOBALS['vl_at'] = (string) $a->fetchColumn();
                    throw new LcndaConflict('Ce site a été modifié ailleurs (autre onglet ou autre fenêtre) depuis que tu l’as ouvert.');
                }
                $kept = vl_keep($pdo, 'websites', $id); // « Remplacer » : la version de l'autre fenêtre reste dans la liste
            }
        }
        $s = $pdo->prepare('UPDATE websites SET name=?, data_json=?, info_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$name, $json, $infoJson, $id]);
        if (!$s->rowCount()) { throw new RuntimeException('Site introuvable.'); }
    } else {
        $pdo->prepare('INSERT INTO websites(name, data_json, info_json) VALUES(?,?,?)')->execute([$name, $json, $infoJson]);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'meta', 0, 'update', 'Site web enregistré : ' . $name);
    $u = $pdo->prepare('SELECT updated_at FROM websites WHERE id=?'); $u->execute([$id]);
    return ['id' => $id, 'updated_at' => $u->fetchColumn(), 'rev' => content_rev($json), 'removed' => $removed, 'data' => $clean, 'kept' => $kept];
}

function rename_website(PDO $pdo, array $data): array
{
    website_ready($pdo);
    $id = safe_int($data['id'] ?? 0); $name = mb_substr(safe_text($data['name'] ?? ''), 0, 200);
    if ($id <= 0 || $name === '') { throw new LcndaBadInput('Nom manquant.'); }
    $s = $pdo->prepare('UPDATE websites SET name=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$name, $id]);
    if (!$s->rowCount()) { throw new RuntimeException('Site introuvable.'); }
    return ['id' => $id];
}

/** supprime et rend le site entier, avec ses versions (l'écran peut le remettre avec « ↶ Annuler ») */
function delete_website(PDO $pdo, array $data): array
{
    website_ready($pdo);
    $id = safe_int($data['id'] ?? 0);
    $old = website_get($pdo, $id);
    $v = $pdo->prepare('SELECT label, data_json, created_at FROM website_versions WHERE site_id=? ORDER BY id'); $v->execute([$id]);
    $old['version_rows'] = array_map(static fn($r) => ['label' => $r['label'], 'data' => json_decode((string) $r['data_json'], true), 'created_at' => $r['created_at']], $v->fetchAll());
    $pdo->prepare('DELETE FROM website_versions WHERE site_id=?')->execute([$id]);
    $pdo->prepare('DELETE FROM websites WHERE id=?')->execute([$id]);
    log_change($pdo, 'meta', 0, 'delete', 'Site web supprimé : ' . $old['name']);
    return ['id' => $id, 'site' => $old];
}

function restore_website(PDO $pdo, array $data): array
{
    website_ready($pdo);
    $d = is_array($data['site'] ?? null) ? $data['site'] : [];
    $r = save_website($pdo, ['name' => $d['name'] ?? 'Mon site', 'data' => $d['data'] ?? null]);
    if ($was = safe_int($d['id'] ?? 0)) { // le même numéro qu'avant, s'il est resté libre : ses étiquettes et ses liens le retrouvent
        $u = $pdo->prepare('UPDATE websites SET id=? WHERE id=? AND NOT EXISTS (SELECT 1 FROM websites WHERE id=?)'); $u->execute([$was, $r['id'], $was]);
        if ($u->rowCount()) { $r['id'] = $was; }
    }
    foreach (array_slice(is_array($d['version_rows'] ?? null) ? $d['version_rows'] : [], 0, SITE_VERSIONS_MAX) as $v) {
        if (!is_array($v)) { continue; }
        try { [$clean] = website_check($v['data'] ?? null); } catch (Throwable $_) { continue; }
        $pdo->prepare('INSERT INTO website_versions(site_id, label, data_json, created_at) VALUES(?,?,?,?)')->execute([$r['id'], mb_substr(safe_text($v['label'] ?? ''), 0, 120), json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            preg_match('/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d)?$/', (string) ($v['created_at'] ?? '')) ? $v['created_at'] : date('Y-m-d H:i:s')]);
    }
    unset($r['data']);
    return $r;
}

function duplicate_website(PDO $pdo, array $data): array
{
    website_ready($pdo);
    $old = website_get($pdo, safe_int($data['id'] ?? 0));
    $r = save_website($pdo, ['name' => mb_substr(safe_text($data['name'] ?? '') ?: ($old['name'] . ' (copie)'), 0, 200), 'data' => $old['data']]);
    unset($r['data']);
    return $r;
}

function website_versions(PDO $pdo, int $siteId): array
{
    website_ready($pdo);
    $s = $pdo->prepare('SELECT id, label, auto, created_at FROM website_versions WHERE site_id=? ORDER BY id DESC'); $s->execute([$siteId]);
    return array_map(static fn($r) => ['id' => (int) $r['id'], 'label' => (string) $r['label'], 'auto' => (int) $r['auto'], 'created_at' => $r['created_at']], $s->fetchAll());
}

function website_version(PDO $pdo, int $id): array
{
    website_ready($pdo);
    $s = $pdo->prepare('SELECT * FROM website_versions WHERE id=?'); $s->execute([$id]); $r = $s->fetch();
    if (!$r) { throw new RuntimeException('Version introuvable.'); }
    return ['id' => (int) $r['id'], 'site_id' => (int) $r['site_id'], 'label' => (string) $r['label'], 'auto' => (int) ($r['auto'] ?? 0), 'created_at' => $r['created_at'], 'data' => json_decode((string) $r['data_json'], true) ?: new stdClass()];
}

function save_website_version(PDO $pdo, array $data): array
{
    website_ready($pdo);
    $siteId = safe_int($data['site_id'] ?? 0);
    $e = $pdo->prepare('SELECT count(*) FROM websites WHERE id=?'); $e->execute([$siteId]);
    if (!(int) $e->fetchColumn()) { throw new RuntimeException('Site introuvable : enregistre-le d’abord.'); }
    [$clean] = website_check($data['data'] ?? null);
    $json = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false || strlen($json) > SITE_MAX) { throw new LcndaBadInput('Version trop lourde.'); }
    $label = mb_substr(safe_text($data['label'] ?? ''), 0, 120) ?: (empty($data['auto']) ? 'Version du ' . date_ici('d/m/Y à H:i') : 'Enregistrement automatique');
    [$keepId, $keepAt] = versions_keep_identity($pdo, 'website_versions', $data);
    $pdo->prepare('INSERT INTO website_versions(id, site_id, label, data_json, auto, created_at) VALUES(?,?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP))')->execute([$keepId, $siteId, $label, $json, empty($data['auto']) ? 0 : 1, $keepAt]);
    $vid = (int) $pdo->lastInsertId();
    $pdo->prepare('DELETE FROM website_versions WHERE site_id=? AND auto=1 AND id NOT IN (SELECT id FROM website_versions WHERE site_id=? ORDER BY id DESC LIMIT ' . SITE_VERSIONS_MAX . ')')->execute([$siteId, $siteId]);
    return ['id' => $vid, 'label' => $label];
}

function delete_website_version(PDO $pdo, array $data): array
{
    website_ready($pdo);
    $old = website_version($pdo, safe_int($data['id'] ?? 0));
    $pdo->prepare('DELETE FROM website_versions WHERE id=?')->execute([$old['id']]);
    return ['id' => $old['id'], 'version' => $old];
}

function restore_website_version(PDO $pdo, array $data): array
{
    website_ready($pdo);
    $v = is_array($data['version'] ?? null) ? $data['version'] : [];
    return save_website_version($pdo, ['site_id' => $v['site_id'] ?? 0, 'label' => $v['label'] ?? '', 'data' => $v['data'] ?? null, 'auto' => !empty($v['auto']), 'restore_id' => $v['id'] ?? 0, 'created_at' => $v['created_at'] ?? null]);
}

/** L3 ✎ Renommer une version du site (elle devient « nommée ») */
function rename_website_version(PDO $pdo, array $data): array
{
    website_ready($pdo);
    $old = website_version($pdo, safe_int($data['id'] ?? 0));
    $label = mb_substr(trim(safe_text($data['label'] ?? '')), 0, 120);
    if ($label === '') { throw new LcndaBadInput('Donne un nom à la version.'); }
    $pdo->prepare('UPDATE website_versions SET label=?, auto=0 WHERE id=?')->execute([$label, $old['id']]);
    return ['id' => $old['id'], 'label' => $label, 'before' => $old['label']];
}

/* ═════════ Qui peut paraître : la règle du partage F11 ═════════ */

/**
 * ['hidden' => [id => living|private|maybe|failed], 'persons' => [id => ligne], 'forbidden' => [noms complets des cachés], 'failed' => bool]
 * (une fois par requête). Caché = l'UNION de la règle du partage F11 (gedcom_share_hidden : living, private) et de
 * cl_hidden_people (lib/carte_libre.php : sans date ni décès prouvé, peut-être vivante → maybe). Si l'une des deux ne peut
 * pas répondre : tout le monde est caché et 'failed' est vrai (website_build refuse alors l'export : website_privacy_guard).
 */
function website_privacy(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) { return $cache; }
    $all = $pdo->query(person_select())->fetchAll();
    $families = $pdo->query('SELECT * FROM families')->fetchAll();
    $byId = [];
    foreach ($all as $p) { $byId[(int) $p['id']] = $p; }
    $failed = false;
    try {
        if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
        $hidden = gedcom_share_hidden($pdo, $all, $families);
        if (!function_exists('cl_hidden_people')) { require_once __DIR__ . '/carte_libre.php'; }
        foreach (cl_hidden_people($pdo, array_keys($byId)) as $hid => $_) { $hidden[(int) $hid] ??= 'maybe'; } // peut-être vivante : jamais en ligne
    } catch (Throwable $_) { $failed = true; $hidden = array_fill_keys(array_keys($byId), 'failed'); } // fail-closed : personne ne paraît
    require_once __DIR__ . '/noms_caches.php';
    $forbidden = noms_caches($pdo, $hidden);
    return $cache = ['hidden' => $hidden, 'persons' => $byId, 'forbidden' => $forbidden, 'failed' => $failed];
}

/** Avant tout ce qui sort de l'ordinateur (zip, page seule, publication, widget publié) : la vérification des personnes
 *  cachées et le retrait des événements confidentiels doivent avoir répondu, sinon rien n'est fabriqué (fail-closed). */
function website_privacy_guard(PDO $pdo): void
{
    $msg = static fn(string $s): string => function_exists('i18n_t') ? i18n_t($s) : $s;
    if (function_exists('private_events_masked') && !private_events_masked() && function_exists('private_events_shadow') && !private_events_shadow($pdo)) {
        throw new RuntimeException($msg('Export impossible : les événements confidentiels n’ont pas pu être retirés. Réessaie dans un instant.'));
    }
    if (!function_exists('vis_shadow')) { require_once __DIR__ . '/visibilite.php'; }
    if (!vis_shadow($pdo, true, true)) { throw new RuntimeException($msg('Export impossible : les éléments confidentiels n’ont pas pu être retirés. Réessaie dans un instant.')); }
    try { $pv = website_privacy($pdo); } catch (Throwable $_) { $pv = ['failed' => true]; }
    if (!empty($pv['failed'])) { throw new RuntimeException($msg('Export impossible : la vérification des personnes vivantes ou confidentielles n’a pas répondu. Rien n’a été fabriqué.')); }
}

/** Les événements confidentiels : la colonne existe-t-elle ? (bases d'avant la structure 111 : aucun) */
function website_has_private_events(PDO $pdo): bool
{
    static $has = null;
    if ($has === null) { try { $has = in_array('is_private', array_column($pdo->query('PRAGMA main.table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true); } catch (Throwable $_) { $has = false; } }
    return $has;
}

function website_open(PDO $pdo, int $id): bool
{
    $pv = website_privacy($pdo);
    return $id > 0 && isset($pv['persons'][$id]) && !isset($pv['hidden'][$id]);
}

/** media_id → [person_id => true] : reliées (fiche, événement, famille), repérées (visages), portrait ; comme F11. Une fois par requête. */
function website_media_people(PDO $pdo): array
{
    static $map = null;
    if ($map !== null) { return $map; }
    $map = [];
    $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    foreach ($pdo->query("SELECT ml.media_id, ml.entity_type, ml.entity_id, e.person_id AS ev_person, e.family_id AS ev_family FROM media_links ml LEFT JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id") as $l) {
        $who = [];
        $t = (string) $l['entity_type']; $eid = (int) $l['entity_id'];
        if ($t === 'person') { $who[] = $eid; }
        elseif ($t === 'event') { $who[] = (int) $l['ev_person']; foreach ($fam[(int) $l['ev_family']] ?? [] as $x) { $who[] = $x; } }
        elseif ($t === 'family') { foreach ($fam[$eid] ?? [] as $x) { $who[] = $x; } }
        foreach (array_filter($who) as $pid) { $map[(int) $l['media_id']][$pid] = true; }
    }
    try { foreach ($pdo->query('SELECT media_id, person_id FROM media_tags WHERE person_id IS NOT NULL') as $t) { $map[(int) $t['media_id']][(int) $t['person_id']] = true; } } catch (Throwable $_) {}
    foreach ($pdo->query('SELECT id, portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL') as $p) { $map[(int) $p['portrait_media_id']][(int) $p['id']] = true; }
    return $map;
}

/** Une image de la base peut-elle paraître sur le site ? (personne de caché dessus ; un fichier du dossier des médias) */
function website_media_ok(PDO $pdo, int $mediaId): bool
{
    static $privMedia = null;
    $pv = website_privacy($pdo);
    if (!empty($pv['failed'])) { return false; } // fail-closed
    foreach (array_keys(website_media_people($pdo)[$mediaId] ?? []) as $pid) { if (isset($pv['hidden'][$pid])) { return false; } }
    if ($privMedia === null) { // une image jointe à un événement confidentiel ne part pas (même si private_events_shadow l'a déjà retirée)
        $privMedia = [];
        try { if (website_has_private_events($pdo)) { foreach ($pdo->query("SELECT ml.media_id FROM main.media_links ml JOIN main.events e ON e.id=ml.entity_id WHERE ml.entity_type='event' AND e.is_private=1") as $r) { $privMedia[(int) $r['media_id']] = true; } } }
        catch (Throwable $_) { $privMedia = ['*' => true]; }
    }
    return !isset($privMedia['*']) && !isset($privMedia[$mediaId]);
}

/** « media/nom.jpg » → la ligne du média (ou null) */
function website_media_by_file(PDO $pdo, string $file): ?array
{
    static $cache = [];
    if (array_key_exists($file, $cache)) { return $cache[$file]; }
    $s = $pdo->prepare('SELECT id, title, filename, media_type, date_text FROM media WHERE filename=? OR thumbnail=? LIMIT 1'); $s->execute([$file, $file]);
    return $cache[$file] = ($s->fetch(PDO::FETCH_ASSOC) ?: null);
}

/** Le nom complet d'une personne cachée, écrit à la main dans un texte, devient « [nom retiré] ». Rend [texte, combien]. */
function website_redact(PDO $pdo, string $html): array
{
    $n = 0;
    $html = noms_retirer($html, website_privacy($pdo)['forbidden'], SITE_REDACTED, $n);
    return [$html, $n];
}

/**
 * Le nom d'une personne cachée hors du corps des pages : titre et description du site, nom, titre et description d'une page
 * (« [nom retiré] ») ; l'adresse d'une page ou d'un fichier en plus (« page-2.html », « textes/fichier-1.txt » : les liens suivent).
 */
function website_redact_site(PDO $pdo, array $site, int &$n): array
{
    $red = static function (string $s) use ($pdo, &$n): string { [$s, $k] = website_redact($pdo, $s); $n += $k; return $s; };
    $named = static fn(string $s): bool => website_redact($pdo, $s)[1] > 0;
    foreach (['title', 'desc'] as $k) { $site['settings'][$k] = $red((string) ($site['settings'][$k] ?? '')); }
    if (isset($site['avb']['pwaName'])) { $site['avb']['pwaName'] = $red((string) $site['avb']['pwaName']); }
    if (isset($site['avb']['contact']['title'])) { $site['avb']['contact']['title'] = $red((string) $site['avb']['contact']['title']); }
    $slugs = array_fill_keys(array_column($site['pages'], 'slug'), true); $to = []; $paths = [];
    foreach ($site['pages'] as $i => $p) {
        foreach (['name', 'title', 'desc'] as $k) { $site['pages'][$i][$k] = $red((string) ($p[$k] ?? '')); }
        if ($i === 0 || !$named((string) $p['slug'])) { continue; }
        for ($k = $i + 1; isset($slugs["page-$k"]); $k++) { }
        $slugs["page-$k"] = true; $to[(string) $p['slug']] = "page-$k"; $n++;
    }
    $files = is_array($site['files'] ?? null) ? $site['files'] : []; $have = array_fill_keys(array_column($files, 'path'), true); $dirs = [];
    foreach ($files as $i => $f) {
        $path = (string) $f['path']; if (!$named($path)) { continue; }
        $old = basename($path); $dir = $path === $old ? '' : dirname($path); $ext = pathinfo($old, PATHINFO_EXTENSION);
        $both = !$named($old) && !$named($dir); // le nom à cheval : « durand/helene.txt »
        $base = $both || $named($old) ? 'fichier-' . ($i + 1) . '.' . $ext : $old;
        if ($dir !== '' && ($both || $named($dir))) { $dirs[$dir] ??= implode('/', array_fill(0, substr_count($dir, '/') + 1, 'dossier-' . (count($dirs) + 1))); $dir = $dirs[$dir]; }
        for ($new = ($dir !== '' ? $dir . '/' : '') . $base, $k = 2; isset($have[$new]); $k++) { $new = ($dir !== '' ? $dir . '/' : '') . 'fichier-' . ($i + 1) . '-' . $k . '.' . $ext; }
        $have[$new] = true; $paths[$path] = $new; if ($base !== $old) { $paths[$old] = basename($new); }
        $site['files'][$i]['path'] = $new; $n++;
    }
    if (!$to && !$paths) { return $site; }
    $links = static function (string $s) use ($to, $paths): string { // les liens suivent (pages, feuilles, scripts, traductions)
        if ($to) { $s = (string) preg_replace_callback('#(?<![a-z0-9\-])(' . implode('|', array_map(static fn($x) => preg_quote((string) $x, '#'), array_keys($to))) . ')(?=\.(?:html|php)\b)#i', static fn($m) => $to[strtolower($m[1])] ?? $m[1], $s); }
        return $paths ? strtr($s, $paths) : $s;
    };
    foreach ($site['pages'] as $i => $p) { $site['pages'][$i]['slug'] = $to[$p['slug']] ?? $p['slug']; $site['pages'][$i]['html'] = $links((string) $p['html']); }
    foreach (['css', 'js'] as $k) { $site[$k] = $links((string) ($site[$k] ?? '')); }
    foreach (is_array($site['files'] ?? null) ? $site['files'] : [] as $i => $f) {
        if ($f['kind'] !== 'image') { $site['files'][$i]['content'] = $links((string) $f['content']); }
        $site['files'][$i]['pages'] = array_map(static fn($s) => $to[$s] ?? $s, $f['pages'] ?? []);
    }
    foreach (['pages', 'authors'] as $k) { // 🌐 les traductions et les auteurs sont rangés par adresse de page
        $by = $k === 'pages' ? ($site['avb']['tr']['pages'] ?? null) : ($site['avb']['authors'] ?? null);
        if (!is_array($by)) { continue; }
        $out = []; foreach ($by as $slug => $v) { if ($k === 'pages') { foreach ($v as $l => $t) { $v[$l]['html'] = $links((string) ($t['html'] ?? '')); } } $out[$to[$slug] ?? $slug] = $v; }
        if ($k === 'pages') { $site['avb']['tr']['pages'] = $out; } else { $site['avb']['authors'] = $out; }
    }
    return $site;
}

/**
 * ♿ Les sous-titres d'une vidéo ou d'un son (WebVTT) : sa transcription avec l'heure de chaque ligne (🎧 studio du son, table
 * audio_transcripts), noms cachés retirés comme dans les pages. '' s'il n'y en a pas. Appelée seulement pour un média qui part déjà
 * (website_media_ok : jamais un média confidentiel ou d'une personne vivante cachée). Lecture seule.
 */
function website_vtt(PDO $pdo, array $m): string
{
    try {
        $s = $pdo->prepare('SELECT lines_json FROM audio_transcripts WHERE media_id=? AND filename=?'); $s->execute([(int) $m['id'], (string) $m['filename']]);
        $lines = json_decode((string) ($s->fetchColumn() ?: '[]'), true);
    } catch (Throwable $_) { return ''; }
    if (!is_array($lines)) { return ''; }
    $lines = array_values(array_filter($lines, static fn($l) => is_array($l) && trim((string) ($l['text'] ?? '')) !== ''));
    if (!$lines) { return ''; }
    $tm = static function (float $t): string { $t = max(0.0, $t); $h = (int) floor($t / 3600); $mi = (int) floor(fmod($t, 3600) / 60); return sprintf('%02d:%02d:%06.3f', $h, $mi, fmod($t, 60)); };
    $clean = static fn(string $x): string => str_replace(['&', '<', '>', '-->'], ['&amp;', '&lt;', '&gt;', '→'], trim((string) preg_replace('/\s+/u', ' ', $x)));
    $out = "WEBVTT\n";
    foreach ($lines as $i => $l) {
        $t = (float) ($l['t'] ?? 0); $end = isset($lines[$i + 1]) ? (float) ($lines[$i + 1]['t'] ?? 0) : $t + 6; $end = max($end, $t + 0.5);
        $who = $clean((string) ($l['who'] ?? ''));
        $out .= "\n" . ($i + 1) . "\n" . $tm($t) . ' --> ' . $tm($end) . "\n" . ($who !== '' ? '<v ' . $who . '>' : '') . $clean((string) $l['text']) . "\n";
    }
    return website_redact($pdo, $out)[0];
}

/** ♿ chaque <video> ou <audio> d'une page dont le fichier a ses sous-titres ($vtt : « mK » → adresse du .vtt, à côté) reçoit son <track kind="captions"> */
function website_add_tracks(string $html, array $vtt): string
{
    if (!$vtt || stripos($html, 'medias/m') === false && stripos($html, 'data:') === false) { return $html; }
    return (string) preg_replace_callback('#<(video|audio)\b([^>]*?)\ssrc\s*=\s*"([^"]*)"([^>]*)>(?!\s*<track)#i', static function ($m) use ($vtt) {
        $key = null;
        if (preg_match('#(?:^|/)medias/(m\d+)\.[a-z0-9]+$#i', $m[3], $k)) { $key = $k[1]; $src = isset($vtt[$key]) && !str_starts_with($vtt[$key], 'data:') ? substr($m[3], 0, -strlen(basename($m[3]))) . basename($vtt[$key]) : ($vtt[$key] ?? ''); }
        else { $src = $vtt['@' . md5($m[3])] ?? ''; }
        if ($src === '') { return $m[0]; }
        return $m[0] . '<track kind="captions" src="' . htmlspecialchars($src, ENT_QUOTES) . '" srclang="fr" label="Transcription">';
    }, $html);
}

/* ═════════ Les blocs de la généalogie ═════════ */

function website_e(mixed $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

/** le nom tel qu'il s'écrit sur le site (nom de famille en capitales) ; ✍️ suit Réglages → « Noms et dates » (l'ordre, le prénom usuel) ; sans réglage : comme avant */
function website_name(array $p): string
{
    return name_or($p, website_name_plain($p), true) ?: 'Sans nom';
}

/** le nom comme avant, sans le réglage : pour trier */
function website_name_plain(array $p): string
{
    return trim(trim((string) $p['first_name'] . ' ' . (string) ($p['middle_name'] ?? '')) . ' ' . mb_strtoupper(trim((string) $p['last_name']))) ?: 'Sans nom';
}

function website_years(array $p): string
{
    $b = $p['birth_year'] ?? $p['bapt_year'] ?? null; $d = $p['death_year'] ?? $p['buri_year'] ?? null;
    return $b || $d ? '(' . ($b ?: '?') . ' – ' . ($d ?: '?') . ')' : '';
}

/** Les événements d'une personne qui paraît : [{t, tag, d, y, p, lat, lng}] ; un événement de couple seulement si le conjoint paraît aussi */
function website_events(PDO $pdo, int $pid): array
{
    if (!website_open($pdo, $pid)) { return []; }
    $s = $pdo->prepare("SELECT e.date_text, e.year, e.sort_date, e.id, t.label AS type_label, t.gedcom_tag, pl.name AS place, pl.county, pl.latitude, pl.longitude, f.partner1_id, f.partner2_id
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id LEFT JOIN families f ON f.id=e.family_id
        WHERE (e.person_id=? OR (e.family_id IS NOT NULL AND (f.partner1_id=? OR f.partner2_id=?)))" . (website_has_private_events($pdo) ? ' AND COALESCE(e.is_private,0)=0' : '') . "
        ORDER BY COALESCE(e.sort_date,''), COALESCE(e.year, 9999), e.id");
    $s->execute([$pid, $pid, $pid]);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $e) {
        $other = (int) $e['partner1_id'] === $pid ? (int) $e['partner2_id'] : (int) $e['partner1_id'];
        if ($e['partner1_id'] !== null && $other && !website_open($pdo, $other)) { continue; } // mariage avec une personne cachée : il ne paraît pas
        $place = implode(', ', array_values(array_filter([trim((string) $e['place']), trim((string) $e['county'])])));
        $out[] = ['t' => (string) ($e['type_label'] ?: 'Événement'), 'tag' => (string) $e['gedcom_tag'], 'd' => trim(display_date(trim((string) $e['date_text']))), 'y' => $e['year'] !== null ? (int) $e['year'] : null, 'p' => $place,
            'lat' => is_numeric($e['latitude']) ? (float) $e['latitude'] : null, 'lng' => is_numeric($e['longitude']) ? (float) $e['longitude'] : null];
    }
    // 👥 les événements partagés où elle participe (si la personne principale paraît aussi) et 🏠 ses recensements du foyer
    $more = [];
    if (function_exists('evp_ready') && evp_ready($pdo)) {
        $s = $pdo->prepare("SELECT e.date_text, e.year, e.sort_date, e.person_id, t.label AS type_label, t.gedcom_tag, pl.name AS place, pl.county, pl.latitude, pl.longitude, ep.role, ep.role_label
            FROM event_participants ep JOIN events e ON e.id=ep.event_id JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE ep.person_id=?" . (website_has_private_events($pdo) ? ' AND COALESCE(e.is_private,0)=0' : ''));
        $s->execute([$pid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $e) { if ((int) $e['person_id'] && website_open($pdo, (int) $e['person_id'])) { $more[] = $e; } }
    }
    try {
        $s = $pdo->prepare("SELECT COALESCE(NULLIF(cr.date_text,''), cr.year) AS date_text, cr.year, '' AS sort_date, 'Recensement' AS type_label, 'CENS' AS gedcom_tag, pl.name AS place, pl.county, pl.latitude, pl.longitude, cm.role, '' AS role_label
            FROM census_members cm JOIN census_records cr ON cr.id=cm.census_id LEFT JOIN places pl ON pl.id=cr.place_id WHERE cm.person_id=? AND cr.status='found'");
        $s->execute([$pid]);
        $more = array_merge($more, $s->fetchAll(PDO::FETCH_ASSOC));
    } catch (Throwable) { /* colonne role absente : pas encore de foyer */ }
    foreach ($more as $e) {
        $role = trim((string) $e['role_label']) !== '' ? trim((string) $e['role_label']) : ((string) ($e['role'] ?? '') !== '' && function_exists('evp_role_label') ? evp_role_label((string) $e['role']) : '');
        $out[] = ['t' => (string) ($e['type_label'] ?: 'Événement') . ($role !== '' ? ' (' . $role . ')' : ''), 'tag' => (string) $e['gedcom_tag'], 'd' => trim(display_date(trim((string) $e['date_text']))), 'y' => $e['year'] !== null ? (int) $e['year'] : null,
            'p' => implode(', ', array_values(array_filter([trim((string) $e['place']), trim((string) $e['county'])]))), 'lat' => is_numeric($e['latitude']) ? (float) $e['latitude'] : null, 'lng' => is_numeric($e['longitude']) ? (float) $e['longitude'] : null];
    }
    if ($more) { usort($out, static fn($a, $b) => ($a['y'] ?? 9999) <=> ($b['y'] ?? 9999)); }
    return $out;
}

/** Coordonnées d'un lieu écrit (« Tulle, Corrèze ») : la base puis les villes du monde de l'app (heritage_geocode), une fois par requête */
function website_geo(PDO $pdo, string $text): ?array
{
    static $cache = [];
    if (array_key_exists($text, $cache)) { return $cache[$text]; }
    if (count($cache) > 300 || !function_exists('heritage_geocode')) { return null; }
    try { $g = heritage_geocode($pdo, $text); } catch (Throwable $_) { $g = null; }
    return $cache[$text] = $g ? [(float) $g['lat'], (float) $g['lon']] : null;
}

/** Les parents (qui paraissent) d'une personne */
function website_parents(PDO $pdo, int $pid): array
{
    require_once __DIR__ . '/filiation.php'; // le même père et la même mère que dans l'app (adoption, beau-parent…)
    [$fa, $mo] = filiation_parents($pdo, [$pid])[$pid] ?? [0, 0]; $pv = website_privacy($pdo);
    return ['father' => isset($pv['persons'][$fa]) ? $fa : 0, 'mother' => isset($pv['persons'][$mo]) ? $mo : 0];
}

/** ♿ la description d'un média écrite pour les lecteurs d'écran (réglage « genealogie-media-alt », fenêtre du média) ; sinon $fallback.
 *  Seulement pour un média déjà publiable (website_media_ok vérifié par l'appelant) : rien d'une image cachée ne sort. */
function website_media_alt(PDO $pdo, int $mid, string $fallback): string
{
    static $memo = [];
    $k = spl_object_id($pdo);
    if (!isset($memo[$k])) {
        $memo[$k] = [];
        try {
            $s = $pdo->prepare("SELECT value FROM app_settings WHERE key='genealogie-media-alt'"); $s->execute();
            $v = json_decode((string) ($s->fetchColumn() ?: ''), true); $s->closeCursor();
            if (is_array($v)) { foreach ($v as $id => $t) { if (is_string($t) && trim($t) !== '') { $memo[$k][(int) $id] = mb_substr(trim(preg_replace('/\s+/u', ' ', $t) ?? ''), 0, 600); } } }
        } catch (Throwable $_) { $memo[$k] = []; }
    }
    return $memo[$k][$mid] ?? $fallback;
}

function website_portrait(PDO $pdo, int $pid, callable $img): string
{
    $p = website_privacy($pdo)['persons'][$pid] ?? null;
    $mid = (int) ($p['portrait_media_id'] ?? 0);
    if (!$mid || !website_media_ok($pdo, $mid)) { return ''; }
    $s = $pdo->prepare('SELECT filename FROM media WHERE id=?'); $s->execute([$mid]); $f = (string) $s->fetchColumn();
    $url = $f !== '' ? $img($f) : '';
    return $url !== '' ? '<img class="lc-portrait" src="' . website_e($url) . '" alt="' . website_e(website_media_alt($pdo, $mid, website_name($p))) . '">' : '';
}

function website_hidden_note(string $what = 'Cette fiche'): string
{
    return '<p class="lc-note">' . website_e($what) . ' n’est pas publiée sur le site (personne vivante ou peut-être vivante, ou fiche confidentielle).</p>';
}

/** Le HTML d'un bloc de la généalogie. $a = ses attributs data-… ; $img(nomDuFichier) → l'adresse de l'image ('' si refusée). */
function website_block_html(PDO $pdo, array $a, callable $img, array $ctx = []): string
{
    $kind = (string) ($a['kind'] ?? '');
    $pid = safe_int($a['person'] ?? 0);
    $pv = website_privacy($pdo);
    switch ($kind) {
        case 'menu':
            $pages = is_array($ctx['pages'] ?? null) ? $ctx['pages'] : [];
            $li = array_map(static fn($p) => '<li><a href="' . website_e(($p['slug'] ?? 'index') . (($p['ext'] ?? '') === 'php' ? '.php' : '.html')) . '"' . (($p['slug'] ?? '') === ($ctx['current'] ?? '') ? ' aria-current="page"' : '') . '>' . website_e($p['name'] ?? '') . '</a></li>', $pages);
            return '<ul class="lc-menu-list">' . implode('', $li) . '</ul>';
        case 'person':
            if (!website_open($pdo, $pid)) { return website_hidden_note(); }
            $p = $pv['persons'][$pid];
            $ev = website_events($pdo, $pid);
            $life = static function (string $sign, ?string $d, array $ev, array $tags) { foreach ($ev as $e) { if (in_array($e['tag'], $tags, true)) { return $sign . ' ' . trim($e['d'] . ($e['p'] !== '' ? ', ' . $e['p'] : '')); } } return $d ? $sign . ' ' . display_date($d) : ''; };
            $lines = array_filter([$life('°', $p['birth_date'] ?? null, $ev, ['BIRT', 'CHR', 'BAPM']), $life('†', $p['death_date'] ?? null, $ev, ['DEAT', 'BURI'])]);
            $par = website_parents($pdo, $pid); $parTxt = [];
            foreach (['father', 'mother'] as $k) { if ($par[$k] && website_open($pdo, $par[$k])) { $parTxt[] = website_name($pv['persons'][$par[$k]]); } }
            $gender = (string) $p['gender'];
            $h = '<article class="lc-fiche">' . website_portrait($pdo, $pid, $img) . '<div class="lc-fiche-txt"><h3>' . website_e(website_name($p)) . '</h3>';
            if ($lines) { $h .= '<p class="lc-fiche-dates">' . implode('<br>', array_map('website_e', $lines)) . '</p>'; }
            if ($parTxt) { $h .= '<p class="lc-fiche-parents">' . website_e(($gender === 'female' ? 'Fille ' : ($gender === 'male' ? 'Fils ' : 'Enfant ')) . implode(' et ', array_map(i18n_fr_de(...), $parTxt))) . '</p>'; }
            $more = array_values(array_filter($ev, static fn($e) => !in_array($e['tag'], ['BIRT', 'DEAT'], true)));
            if ($more && ($a['events'] ?? '1') !== '0') {
                $h .= '<ul class="lc-fiche-ev">' . implode('', array_map(static fn($e) => '<li><b>' . website_e($e['t']) . '</b> ' . website_e(trim($e['d'] . ($e['p'] !== '' ? ' · ' . $e['p'] : ''))) . '</li>', array_slice($more, 0, 30))) . '</ul>';
            }
            return $h . '</div></article>';
        case 'tree':
            if (!website_open($pdo, $pid)) { return website_hidden_note('Cet arbre'); }
            $gens = max(2, min(5, safe_int($a['gens'] ?? 3) ?: 3));
            $sosa = [1 => $pid];
            for ($n = 1; $n < (1 << ($gens - 1)); $n++) {
                if (empty($sosa[$n])) { continue; }
                $par = website_parents($pdo, $sosa[$n]);
                if ($par['father']) { $sosa[2 * $n] = $par['father']; }
                if ($par['mother']) { $sosa[2 * $n + 1] = $par['mother']; }
            }
            $cols = '';
            for ($g = 0; $g < $gens; $g++) {
                $boxes = '';
                for ($n = 1 << $g; $n < (1 << ($g + 1)); $n++) {
                    $id = $sosa[$n] ?? 0;
                    if ($id && website_open($pdo, $id)) {
                        $p = $pv['persons'][$id];
                        $boxes .= '<div class="lc-tree-box is-' . website_e(match ((string) $p['gender']) { 'male' => 'm', 'female' => 'f', default => 'u' }) . '"><b>' . website_e(website_name($p)) . '</b><small>' . website_e(website_years($p)) . '</small></div>';
                    } else {
                        $boxes .= '<div class="lc-tree-box is-empty"><small>' . ($id ? 'non publié' : '?') . '</small></div>';
                    }
                }
                $cols .= '<div class="lc-tree-col">' . $boxes . '</div>';
            }
            return '<div class="lc-tree" style="--lc-gens:' . $gens . '">' . $cols . '</div>';
        case 'timeline':
            if (!website_open($pdo, $pid)) { return website_hidden_note('Cette frise'); }
            $ev = array_values(array_filter(website_events($pdo, $pid), static fn($e) => $e['y'] !== null || $e['d'] !== ''));
            if (!$ev) { return '<p class="lc-note">Pas encore d’événement daté pour cette personne.</p>'; }
            return '<ol class="lc-frise">' . implode('', array_map(static fn($e) => '<li><span class="lc-frise-an">' . website_e($e['y'] ?? '') . '</span><div><b>' . website_e($e['t']) . '</b><br><small>' . website_e(trim($e['d'] . ($e['p'] !== '' ? ' · ' . $e['p'] : ''))) . '</small></div></li>', array_slice($ev, 0, 60))) . '</ol>';
        case 'map':
            if (!website_open($pdo, $pid)) { return website_hidden_note('Cette carte'); }
            $pts = website_map_points($pdo, $a);
            if (!$pts) { return '<p class="lc-note">Pas encore de lieu placé sur la carte (coordonnées) pour ' . (($a['scope'] ?? '') === 'ancestors' ? 'ces personnes' : 'cette personne') . '.</p>'; }
            $list = '';
            foreach ($pts as $pt) { $list .= '<li>' . website_e($pt['name']) . ' <small>(' . $pt['n'] . ')</small></li>'; }
            // une carte avec son fond (figée en image dans l'app) ; « interactive » : on peut la déplacer et zoomer dans le site
            $fz = $ctx['frozen'][website_map_key($a)] ?? null;
            $asset = $ctx['asset'] ?? null;
            if (is_array($fz) && $asset) {
                $url = $asset($fz['img'], 'carte');
                if ($url !== '') {
                    $img = '<img class="lc-map-img" src="' . website_e($url) . '" alt="Carte des lieux" width="' . (int) $fz['w'] . '" height="' . (int) $fz['h'] . '">';
                    $credit = '<small class="lc-map-credit">' . website_e($fz['credit']) . '</small>';
                    if (($a['vive'] ?? '') === '1' && !empty($fz['view'])) {
                        $live = SITE_MAP_LIVE[(string) ($a['fond'] ?? '')] ?? SITE_MAP_LIVE['osm'];
                        $data = json_encode(['tiles' => $live[0], 'credit' => $live[1], 'max' => $live[2], 'view' => $fz['view'], 'pts' => array_map(static fn($p) => [$p['lat'], $p['lng'], mb_substr((string) $p['name'], 0, 80), $p['n']], array_slice($pts, 0, 300))], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                        if (isset($ctx['live'])) { $ctx['live'](); }
                        return '<figure class="lc-map"><div class="lc-carte-vive" data-carte="' . website_e((string) $data) . '">' . $img . '</div><figcaption>' . $credit . '<ul class="lc-map-list">' . $list . '</ul></figcaption></figure>';
                    }
                    return '<figure class="lc-map">' . $img . '<figcaption>' . $credit . '<ul class="lc-map-list">' . $list . '</ul></figcaption></figure>';
                }
            }
            $lats = array_column($pts, 'lat'); $lngs = array_column($pts, 'lng');
            $minLa = min($lats); $maxLa = max($lats); $minLo = min($lngs); $maxLo = max($lngs);
            $padLa = max(0.2, ($maxLa - $minLa) * 0.15); $padLo = max(0.3, ($maxLo - $minLo) * 0.15);
            $minLa -= $padLa; $maxLa += $padLa; $minLo -= $padLo; $maxLo += $padLo;
            $W = 600; $H = (int) max(220, min(600, round($W * ($maxLa - $minLa) / max(0.0001, ($maxLo - $minLo) * cos(deg2rad(($minLa + $maxLa) / 2))))));
            $svg = '<svg class="lc-map-svg" viewBox="0 0 ' . $W . ' ' . $H . '" role="img" aria-label="Carte des lieux"><rect width="100%" height="100%" class="lc-map-bg"/>';
            foreach ($pts as $pt) {
                $x = round(($pt['lng'] - $minLo) / ($maxLo - $minLo) * $W, 1); $y = round(($maxLa - $pt['lat']) / ($maxLa - $minLa) * $H, 1);
                $r = min(14, 4 + 2 * $pt['n']);
                $svg .= '<circle cx="' . $x . '" cy="' . $y . '" r="' . $r . '" class="lc-map-dot"><title>' . website_e($pt['name']) . '</title></circle>';
                if ($pt['n'] > 1 || count($pts) < 12) { $svg .= '<text x="' . ($x + $r + 3) . '" y="' . ($y + 4) . '" class="lc-map-lbl">' . website_e(mb_substr((string) preg_replace('/,.*$/', '', $pt['name']), 0, 30)) . '</text>'; }
            }
            return '<figure class="lc-map">' . $svg . '</svg><figcaption><ul class="lc-map-list">' . $list . '</ul></figcaption></figure>';
        case 'diagram':
            $svg = $ctx['frozen']['diagram:' . safe_int($a['diagram'] ?? 0)] ?? '';
            if (is_string($svg) && $svg !== '') {
                // dessiné par l'app : les noms complets cachés sont retirés ; un nom encore lisible une fois le texte remis bout à bout
                // (prénom et nom dans deux balises) → le diagramme ne part pas
                $svg = website_redact($pdo, $svg)[0];
                $plain = trim((string) preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(str_replace('<', ' <', $svg)), ENT_QUOTES | ENT_HTML5, 'UTF-8')));
                if (website_redact($pdo, $plain)[1] > 0) { return website_hidden_note('Cette illustration'); }
            }
            $course = $ctx['frozen']['course:' . safe_int($a['diagram'] ?? 0)] ?? null;
            if (is_array($course) && is_string($svg) && $svg !== '') { // 🎢 la course à manipuler : un seul nom à cacher dans ses textes → rien ne part
                foreach ($course['s'] as $x) { if (!str_starts_with($x, 'data:image/') && website_redact($pdo, $x)[1] > 0) { return website_hidden_note('Cette illustration'); } }
                if (website_redact($pdo, implode(' ', array_filter($course['s'], static fn($x) => !str_starts_with($x, 'data:image/'))))[1] > 0) { return website_hidden_note('Cette illustration'); }
                $svg = '<div class="lc-course-vive" data-course="' . website_e((string) json_encode($course, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) . '">' . $svg . '</div>';
            }
            return is_string($svg) && $svg !== '' ? '<figure class="lc-diagramme">' . $svg . '</figure>' : '<p class="lc-note">Ce diagramme n’a pas encore été dessiné : ouvre le site dans LCNDA (il se dessine tout seul), puis enregistre.</p>';
        case 'chart':
            $ids = $pid && website_open($pdo, $pid) ? array_keys(h_ancestors($pdo, $pid, 20)) : array_keys($pv['persons']);
            $ids = array_values(array_filter($ids, static fn($id) => website_open($pdo, (int) $id)));
            if (($a['chart'] ?? '') === 'prenoms') {
                $c = [];
                foreach ($ids as $id) { $f = trim(preg_split('/\s+/u', trim((string) $pv['persons'][$id]['first_name']))[0] ?? ''); if ($f !== '') { $c[$f] = ($c[$f] ?? 0) + 1; } }
                arsort($c); $c = array_slice($c, 0, 10, true);
                if (!$c) { return '<p class="lc-note">Pas encore de prénom à compter.</p>'; }
                $max = max($c); $rows = '';
                foreach ($c as $name => $k) { $rows .= '<div class="lc-bar"><span>' . website_e($name) . '</span><i style="width:' . round($k / $max * 100) . '%"></i><b>' . $k . '</b></div>'; }
                return '<figure class="lc-chart"><figcaption>Les prénoms les plus portés</figcaption>' . $rows . '</figure>';
            }
            $dec = [];
            foreach ($ids as $id) { $y = $pv['persons'][$id]['birth_year'] ?? $pv['persons'][$id]['bapt_year'] ?? null; if ($y) { $d = (int) (floor((int) $y / 10) * 10); $dec[$d] = ($dec[$d] ?? 0) + 1; } }
            if (!$dec) { return '<p class="lc-note">Pas encore de naissance datée à compter.</p>'; }
            ksort($dec);
            for ($d = (int) array_key_first($dec); $d < (int) array_key_last($dec) && count($dec) < 80; $d += 10) { $dec[$d] ??= 0; } // les décennies vides aussi
            ksort($dec);
            $max = max($dec); $n = count($dec); $W = 600; $H = 200; $bw = $W / max(1, $n);
            $svg = '<svg class="lc-chart-svg" viewBox="0 0 ' . $W . ' ' . ($H + 24) . '" role="img" aria-label="Naissances par décennie">';
            $i = 0;
            foreach ($dec as $d => $k) {
                $h = round($k / $max * $H, 1); $x = round($i * $bw + 2, 1);
                if ($k > 0) { $svg .= '<rect x="' . $x . '" y="' . ($H - $h) . '" width="' . max(1, round($bw - 4, 1)) . '" height="' . $h . '" class="lc-chart-bar"><title>' . $d . ' : ' . $k . '</title></rect>'; }
                if ($n <= 16 || $i % (int) ceil($n / 12) === 0) { $svg .= '<text x="' . round($x + $bw / 2 - 2, 1) . '" y="' . ($H + 16) . '" class="lc-chart-lbl" text-anchor="middle">' . $d . '</text>'; }
                $i++;
            }
            return '<figure class="lc-chart"><figcaption>Naissances par décennie (' . array_sum($dec) . ')</figcaption>' . $svg . '</svg></figure>';
        case 'photos':
            if (!website_open($pdo, $pid)) { return website_hidden_note('Cette galerie'); }
            $max = max(1, min(60, safe_int($a['max'] ?? 12) ?: 12));
            $mids = [];
            foreach (website_media_people($pdo) as $mid => $people) { if (isset($people[$pid])) { $mids[] = (int) $mid; } }
            $figs = '';
            if ($mids) {
                $in = implode(',', array_map('intval', $mids));
                foreach ($pdo->query("SELECT id, title, filename, date_text FROM media WHERE id IN ($in) AND media_type='image' ORDER BY COALESCE(date_text,''), id") as $m) {
                    if (substr_count($figs, '<figure') >= $max) { break; }
                    if (!website_media_ok($pdo, (int) $m['id'])) { continue; }
                    $url = $img((string) $m['filename']); if ($url === '') { continue; }
                    $figs .= '<figure><img src="' . website_e($url) . '" alt="' . website_e(website_media_alt($pdo, (int) $m['id'], (string) $m['title'])) . '" loading="lazy"><figcaption>' . website_e(trim($m['title'] . ($m['date_text'] ? ' · ' . display_date($m['date_text']) : ''))) . '</figcaption></figure>';
                }
            }
            return $figs !== '' ? '<div class="lc-galerie">' . $figs . '</div>' : '<p class="lc-note">Pas encore de photo publiable pour cette personne.</p>';
        case 'place':
            $plid = safe_int($a['place'] ?? 0);
            $s = $pdo->prepare('SELECT name, county, country FROM places WHERE id=?'); $s->execute([$plid]); $pl = $s->fetch(PDO::FETCH_ASSOC);
            if (!$pl) { return '<p class="lc-note">Choisis un lieu pour ce bloc.</p>'; }
            $q = $pdo->prepare("SELECT DISTINCT e.person_id AS p, f.partner1_id AS a, f.partner2_id AS b, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN families f ON f.id=e.family_id WHERE e.place_id=?" . (website_has_private_events($pdo) ? ' AND COALESCE(e.is_private,0)=0' : ''));
            $q->execute([$plid]); $who = [];
            foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $ids = array_values(array_unique(array_filter([(int) $r['p'], (int) $r['a'], (int) $r['b']])));
                if (!$ids || array_filter($ids, static fn($id) => !website_open($pdo, $id))) { continue; } // un événement de couple avec une personne cachée : ni l'un ni l'autre
                foreach ($ids as $id) { $who[$id][] = mb_strtolower((string) $r['label']); }
            }
            if (!$who) { return '<p class="lc-note">Personne de publiable n’est encore liée à ' . website_e($pl['name']) . '.</p>'; }
            uksort($who, static fn($x, $y) => strcmp(website_name_plain($pv['persons'][$x]), website_name_plain($pv['persons'][$y]))); // (le tri ne suit pas le réglage des noms)
            $li = '';
            foreach (array_slice($who, 0, 300, true) as $id => $what) { $li .= '<li><b>' . website_e(website_name($pv['persons'][$id])) . '</b> ' . website_e(website_years($pv['persons'][$id])) . ' <small>' . website_e(implode(', ', array_unique($what))) . '</small></li>'; }
            return '<div class="lc-lieu"><p class="lc-lieu-tete">' . website_e(count($who) . (count($who) > 1 ? ' personnes liées à ' : ' personne liée à ') . trim($pl['name'] . ($pl['county'] ? ' (' . $pl['county'] . ')' : ''))) . '</p><ul>' . $li . '</ul></div>';
    }
    if (function_exists('website_avA_block') && ($av = website_avA_block($pdo, $a, $img, $ctx)) !== null) { return $av; } // ✨ arbre et frise interactifs, mur, chiffres, PDF
    return '<p class="lc-note">Bloc inconnu.</p>';
}

/** Les styles des blocs de la généalogie (ajoutés au site, avant la feuille de la personne : elle peut tout changer). */
function website_blocks_css(): string
{
    return <<<'CSS'
/* Blocs de la généalogie (fabriqués par LCNDA : tu peux les changer plus bas dans ta feuille) */
.lc-note{color:#7a6f66;font-style:italic}
.lc-fiche{display:flex;gap:1.2em;align-items:flex-start;padding:1em;border:1px solid rgba(0,0,0,.12);border-radius:var(--lc-arrondi,8px);background:rgba(255,255,255,.6)}
.lc-fiche h3{margin:0 0 .3em}
.lc-portrait{width:120px;height:150px;object-fit:cover;border-radius:var(--lc-arrondi,8px);flex:none}
.lc-fiche-ev{margin:.6em 0 0;padding-left:1.1em}
.lc-tree{display:grid;grid-template-columns:repeat(var(--lc-gens,3),minmax(0,1fr));gap:.6em;overflow-x:auto}
.lc-tree-col{display:flex;flex-direction:column;justify-content:space-around;gap:.4em}
.lc-tree-box{border:1px solid rgba(0,0,0,.18);border-left:4px solid #888;border-radius:6px;padding:.35em .5em;background:#fff;font-size:.85em;line-height:1.25}
.lc-tree-box b{display:block}.lc-tree-box small{color:#666}
.lc-tree-box.is-m{border-left-color:#3d6fb6}.lc-tree-box.is-f{border-left-color:#c2577f}.lc-tree-box.is-empty{opacity:.45}
.lc-frise{list-style:none;margin:0;padding:0;border-left:3px solid var(--lc-principale,#7a2a2a)}
.lc-frise li{display:flex;gap:.8em;margin:0 0 .9em;padding-left:.8em;position:relative}
.lc-frise li::before{content:'';position:absolute;left:-8px;top:.35em;width:13px;height:13px;border-radius:50%;background:var(--lc-principale,#7a2a2a)}
.lc-frise-an{font-weight:700;min-width:3.2em}
.lc-map-img{display:block;width:100%;max-width:760px;height:auto;border-radius:var(--lc-arrondi,8px)}.lc-map-credit{display:block;font-size:.75em;color:#6b625b;margin:.3em 0}
.lc-carte-vive{position:relative;max-width:760px;aspect-ratio:760/460;overflow:hidden;border-radius:var(--lc-arrondi,8px);background:#e8eef3;touch-action:none}.lc-carte-vive .lc-map-img{position:absolute;inset:0;height:100%}
.lcc-view{background:#fff;color:#1d1d1f}.lcc-view [tabindex]:focus-visible{outline:2px solid #1d1d1f}.lcc-bar{display:flex;gap:10px;align-items:center;margin:.6em 0}.lcc-play{min-width:48px;min-height:44px;border:1px solid currentColor;border-radius:0;background:none;color:inherit;font-size:18px;cursor:pointer}.lcc-range{flex:1;min-width:0;min-height:32px;accent-color:currentColor}.lcc-year{font-weight:700;font-variant-numeric:tabular-nums;min-width:4ch;text-align:right}.lcc-tip{position:fixed;z-index:50;max-width:min(320px,90vw);padding:6px 9px;background:#1d1d1f;color:#fff;font-size:14px;pointer-events:none}
.lc-diagramme{margin:0;max-width:900px}.lc-diagramme svg{width:100%;height:auto;display:block}
.lc-map{margin:0}.lc-map-svg{width:100%;max-width:720px;height:auto;display:block;border-radius:var(--lc-arrondi,8px)}.lc-map-bg{fill:#e8eef3}
.lc-map-dot{fill:var(--lc-principale,#7a2a2a);fill-opacity:.75;stroke:#fff;stroke-width:1.5}.lc-map-lbl{font:12px sans-serif;fill:#333}
.lc-map-list{columns:2;font-size:.9em}
.lc-chart{margin:0}.lc-chart figcaption{font-weight:700;margin-bottom:.4em}.lc-chart-svg{width:100%;max-width:640px;height:auto;display:block}
.lc-chart-bar{fill:var(--lc-principale,#7a2a2a)}.lc-chart-lbl{font:11px sans-serif;fill:#555}
.lc-bar{display:grid;grid-template-columns:8em 1fr 2.5em;gap:.5em;align-items:center;margin:.2em 0}.lc-bar i{display:block;height:.9em;background:var(--lc-principale,#7a2a2a);border-radius:3px}
.lc-galerie{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:.8em}
.lc-galerie figure{margin:0}.lc-galerie img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:var(--lc-arrondi,8px);display:block}
.lc-galerie figcaption{font-size:.85em;color:#666;margin-top:.3em}
.lc-lieu ul{columns:2;padding-left:1.1em}.lc-lieu-tete{font-weight:700}
.lc-menu-list{list-style:none;display:flex;flex-wrap:wrap;gap:.3em 1.2em;margin:0;padding:0}
.lc-menu-list a{text-decoration:none;color:inherit;font-weight:600}.lc-menu-list a[aria-current]{text-decoration:underline;text-underline-offset:.3em}
/* Vidéo, son, dessin, document, diaporama */
.lc-video,.lc-son,.lc-dessin{margin:0}.lc-video video{display:block;width:100%;max-width:960px;height:auto;border-radius:var(--lc-arrondi,8px);background:#111}
.lc-son audio{display:block;width:100%;max-width:640px}.lc-video figcaption,.lc-son figcaption,.lc-dessin figcaption,.lc-diapo figcaption{font-size:.9em;color:#6b625b;margin-top:.4em}
.lc-transcription{margin-top:.8em;max-width:46em}.lc-transcription summary{cursor:pointer;font-weight:700}.lc-transcription p{margin:.4em 0}
.lc-dessin svg{display:block;max-width:100%;height:auto}
.lc-document{max-width:46em}.lc-document img{max-width:100%;height:auto}.lc-document table{border-collapse:collapse}.lc-document td,.lc-document th{border:1px solid rgba(0,0,0,.2);padding:.3em .5em}
.lc-diaporama{position:relative;max-width:960px}
.lc-diapo-piste{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;border-radius:var(--lc-arrondi,8px);-webkit-overflow-scrolling:touch}
.lc-diapo{flex:0 0 100%;scroll-snap-align:center;margin:0}.lc-diapo img{display:block;width:100%;aspect-ratio:16/10;object-fit:contain;background:#1d1a17}
.lc-diapo-nav{position:absolute;top:calc(50% - 1.6em);width:2.4em;height:2.4em;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font-size:1.2em;cursor:pointer}
.lc-diapo-nav:hover,.lc-diapo-nav:focus-visible{background:rgba(0,0,0,.8)}.lc-diapo-prec{left:.5em}.lc-diapo-suiv{right:.5em}
.lc-diapo-num{display:block;text-align:center;font-size:.85em;color:#6b625b;margin-top:.3em}
@media (prefers-reduced-motion:reduce){.lc-diapo-piste{scroll-behavior:auto}}
@media (max-width:640px){.lc-fiche{flex-direction:column}.lc-map-list,.lc-lieu ul{columns:1}.lc-tree{grid-template-columns:repeat(var(--lc-gens,3),minmax(140px,1fr))}}
CSS . (function_exists('website_avA_blocks_css') ? "\n" . website_avA_blocks_css() : ''); // ✨ blocs avancés (lib/website_avance.php)
}

/**
 * 🧩 Le motif du fond du site (assets/js/heritage-site-web.js : pickFond) : la clé du catalogue (ou un de Mes fonds, sa tuile assainie)
 * et son CSS tout fait. Ce CSS ne garde que des dégradés et des images « data:image/svg+xml » : ni « ; », ni accolades, ni « < > \ @ ».
 */
function website_fond_clean(array $t): array
{
    require_once __DIR__ . '/fonds_partout.php';
    $k = fond_partout_value($t['fond'] ?? '');
    if ($k === '') { return []; }
    $ok = static function (mixed $v, int $max): ?string {
        if (!is_string($v) || $v === '' || strlen($v) > $max) { return null; }
        $chk = str_replace('data:image/svg+xml;utf8,', 'data:image/svg+xml,', $v);
        if (preg_match('/[;{}<>\\\\@]|expression|javascript/i', $chk)) { return null; }
        // les images : seulement url("data:image/svg+xml,…") (leur dessin encodé peut garder url(#motif) en dedans) ; aucune autre url(
        if (stripos((string) preg_replace('/url\("data:image\/svg\+xml,[^"]*"\)/i', '', $chk), 'url(') !== false) { return null; }
        return $v;
    };
    $img = $ok($t['fondImg'] ?? null, 120000); $size = $ok($t['fondSize'] ?? null, 600); $rep = $ok($t['fondRep'] ?? null, 300);
    if ($img === null || $size === null || $rep === null) { return []; }
    $out = ['fond' => $k, 'fondImg' => $img, 'fondSize' => $size, 'fondRep' => $rep, 'fondCol' => website_color($t['fondCol'] ?? '', '')];
    if ($p = fond_partout_perso($k, $t['fondP'] ?? null)) { $out['fondP'] = $p; }
    return $out;
}

function website_theme_css(array $t): string
{
    $f = static fn(string $font) => "'" . str_replace("'", '', $font) . "', Georgia, serif";
    return "/* Couleurs et polices du site (onglet 🎨 Styles de LCNDA) */\n:root{--lc-principale:{$t['primary']};--lc-accent:{$t['accent']};--lc-fond:{$t['bg']};--lc-texte:{$t['text']};"
        . "--lc-police:" . $f($t['font']) . ";--lc-police-titres:" . $f($t['headFont']) . ";--lc-largeur:{$t['width']}px;--lc-arrondi:{$t['radius']}px;--lc-taille:{$t['size']}px}\n"
        . (!empty($t['fondImg']) ? 'html body{' . (!empty($t['fondCol']) ? "background-color:{$t['fondCol']};" : '') . "background-image:{$t['fondImg']};background-size:{$t['fondSize']};background-repeat:{$t['fondRep']};background-position:0 0}\n" : ''); // 🧩 le motif du fond
}

/**
 * Trouve les blocs <… data-lc-block="…"> d'une page et remplace leur contenu par le HTML de $fill(attributs).
 * Petit lecteur maison (pas de DOM : PHP 8.3 lit mal le HTML5) : il compte les balises du même nom pour trouver la fin du bloc.
 */
function website_fill_blocks(string $html, callable $fill): string
{
    $out = ''; $pos = 0; $guard = 0;
    while ($guard++ < 2000 && preg_match('#<([a-z][a-z0-9]*)\b([^>]*\sdata-lc-block\s*=\s*["\']?([a-z]+)["\']?[^>]*)>#i', $html, $m, PREG_OFFSET_CAPTURE, $pos)) {
        $tag = strtolower($m[1][0]); $open = $m[0][1]; $afterOpen = $open + strlen($m[0][0]);
        $attrs = ['kind' => strtolower($m[3][0])];
        if (preg_match_all('#\sdata-([a-z][a-z0-9\-]*)\s*=\s*("([^"]*)"|\'([^\']*)\'|([^\s>]+))#i', $m[2][0], $am, PREG_SET_ORDER)) {
            foreach ($am as $x) { $k = strtolower($x[1]); if ($k === 'lc-block') { continue; } $attrs[$k] = html_entity_decode($x[3] !== '' ? $x[3] : (($x[4] ?? '') !== '' ? $x[4] : ($x[5] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8'); }
        }
        // la fin du bloc : la balise fermante du même nom, en comptant celles qui s'ouvrent dedans
        $depth = 1; $scan = $afterOpen; $close = -1; $closeEnd = -1;
        while ($depth > 0 && preg_match('#<(/?)' . preg_quote($tag, '#') . '\b[^>]*>#i', $html, $t, PREG_OFFSET_CAPTURE, $scan)) {
            $depth += $t[1][0] === '/' ? -1 : 1;
            $scan = $t[0][1] + strlen($t[0][0]);
            if ($depth === 0) { $close = $t[0][1]; $closeEnd = $scan; }
        }
        $out .= substr($html, $pos, $afterOpen - $pos);
        $inner = in_array($attrs['kind'], SITE_BLOCK_KINDS, true) ? $fill($attrs) : '';
        $inner = str_replace('<?', '&lt;?', $inner); // ce que l'app écrit ne devient jamais du code dans une page .php (s'affiche pareil en HTML)
        if ($close < 0) { $out .= $inner . '</' . $tag . '>'; $pos = strlen($html); break; }
        $out .= $inner . '</' . $tag . '>';
        $pos = $closeEnd;
    }
    return $out . substr($html, $pos);
}

/**
 * Une page du site, prête : blocs remplis, images remplacées ($img), noms cachés retirés.
 * $mode : 'preview' (dans l'app : adresses media/…), 'export' (le .zip), 'inline' (un seul fichier, images en data:).
 * Rend [html du corps, nombre de noms retirés, images refusées].
 */
function website_page_body(PDO $pdo, array $site, int $idx, callable $img, string $mode, ?callable $asset = null, ?callable $live = null): array
{
    return website_html_body($pdo, $site, $site['pages'][$idx]['html'], $site['pages'][$idx]['slug'], $img, $mode, $asset, $live);
}

/** Les liens vers une page du site prennent la bonne extension (contact.html → contact.php si la page est en PHP, et inversement) */
function website_page_links(array $site, string $html): string
{
    $ext = [];
    foreach ($site['pages'] as $i => $p) { $ext[$i === 0 ? 'index' : $p['slug']] = ($p['ext'] ?? 'html') === 'php' ? 'php' : 'html'; }
    return (string) preg_replace_callback('#(\s(?:href|action)\s*=\s*["\'])([a-z0-9\-]+)\.(html|php)(?=[?\#"\'])#i', static fn($m) => isset($ext[strtolower($m[2])]) ? $m[1] . $m[2] . '.' . $ext[strtolower($m[2])] : $m[0], $html);
}

/** Le HTML d'une page ou d'un fichier en plus (.html, .php) : comme website_page_body ($current : la page, pour le menu) */
function website_html_body(PDO $pdo, array $site, string $html, string $current, callable $img, string $mode, ?callable $asset = null, ?callable $live = null): array
{
    $ctx = ['pages' => array_map(static fn($p) => ['slug' => $p['slug'], 'name' => $p['name'], 'ext' => $p['ext'] ?? 'html'], $site['pages']), 'current' => $current,
        'frozen' => is_array($site['frozen'] ?? null) ? $site['frozen'] : [], 'asset' => $asset, 'live' => $live];
    if ($mode !== 'preview') { $html = website_block_labels($pdo, $html); }
    $html = website_fill_blocks(website_local_media($html), static fn($a) => website_block_html($pdo, $a, $img, $ctx));
    $html = website_page_links($site, $html);
    // les images de la page et des styles écrits dans la page : media/… → l'adresse de l'export (ou rien si refusée)
    $refused = 0;
    // une image refusée (une personne cachée dessus) part en entier : la balise et son texte de remplacement
    $html = (string) preg_replace_callback('#<img\b[^>]*?\ssrc\s*=\s*["\']media/([^"\'?\#]+)["\'][^>]*>#i', static function ($m) use ($img, &$refused) {
        $u = $img(rawurldecode($m[1])); if ($u === '') { $refused++; return ''; }
        return (string) preg_replace('#(\ssrc\s*=\s*["\'])media/[^"\'?\#]+#i', '${1}' . str_replace(['\\', '$'], ['\\\\', '\\$'], htmlspecialchars($u, ENT_QUOTES)), $m[0], 1);
    }, $html);
    $html = (string) preg_replace_callback('#(\s(?:src|href|poster)\s*=\s*["\'])media/([^"\'?\#]+)(["\'])#i', static function ($m) use ($img, &$refused) {
        $u = $img(rawurldecode($m[2])); if ($u === '') { $refused++; return $m[1] . 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' . $m[3]; }
        return $m[1] . htmlspecialchars($u, ENT_QUOTES) . $m[3];
    }, $html);
    $html = (string) preg_replace_callback('#url\(\s*(["\']?)media/([^"\')]+)\1\s*\)#i', static function ($m) use ($img, &$refused) { $u = $img(rawurldecode($m[2])); if ($u === '') { $refused++; return 'none'; } return 'url(' . $u . ')'; }, $html);
    $names = 0;
    if ($mode !== 'preview') { [$html, $names] = website_redact($pdo, $html); }
    return [$html, $names, $refused];
}

/** Le nom d'un bloc pour l'éditeur (data-lc-name : « Fiche de Jean MAZAUD ») ne part pas quand le bloc vise une personne cachée */
function website_block_labels(PDO $pdo, string $html): string
{
    return (string) preg_replace_callback('#<[a-z][a-z0-9]*\b[^>]*\sdata-lc-block\s*=[^>]*>#i', static function ($m) use ($pdo) {
        if (!preg_match('#\sdata-person\s*=\s*["\']?(\d+)#i', $m[0], $pm) || website_open($pdo, (int) $pm[1])) { return $m[0]; }
        return (string) preg_replace('#\sdata-lc-name\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '', $m[0]);
    }, $html);
}

/** Une image de l'app écrite avec son adresse complète (http://127.0.0.1:8000/media/x.jpg, celle de l'aperçu) redevient « media/x.jpg » :
 *  elle part alors dans images/ comme les autres, et le site exporté n'a aucune adresse de cet ordinateur. */
function website_local_media(string $s): string
{
    $hosts = ['127\\.0\\.0\\.1', 'localhost', '\\[::1\\]'];
    $h = strtolower((string) preg_replace('/:\\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
    if ($h !== '' && preg_match('/^[a-z0-9.\\-]+$/', $h)) { $hosts[] = preg_quote($h, '#'); }
    return (string) preg_replace('#(["\'(]\\s*)https?://(?:' . implode('|', $hosts) . ')(?::\\d+)?/(?:[^"\'()\\s<>]*/)?media/#i', '$1media/', $s);
}

/** $up : « ../ » pour une feuille rangée dans un dossier (css/style.css → ../images/m1.jpg) */
function website_css_with_media(PDO $pdo, string $css, callable $img, int &$refused, string $up = ''): string
{
    $css = website_local_media($css);
    return (string) preg_replace_callback('#url\(\s*(["\']?)media/([^"\')]+)\1\s*\)#i', static function ($m) use ($img, &$refused, $up) { $u = $img(rawurldecode($m[2])); if ($u === '') { $refused++; return 'none'; } return 'url("' . (str_starts_with($u, 'images/') ? $up : '') . $u . '")'; }, $css);
}

/** Une image de la base pour le site : réduite (1600 px), réenregistrée sans EXIF ; [octets, extension] ou null */
function website_image_bytes(string $path, int $max = SITE_IMG_MAX): ?array
{
    $info = @getimagesize($path);
    if (!$info || !extension_loaded('gd') || (int) $info[0] * (int) $info[1] > 60000000) { return null; }
    $loader = match ($info[2]) { IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp', IMAGETYPE_GIF => 'imagecreatefromgif', default => null };
    $im = $loader && function_exists($loader) ? @$loader($path) : null;
    if (!$im) { return null; }
    $alpha = in_array($info[2], [IMAGETYPE_PNG, IMAGETYPE_GIF, IMAGETYPE_WEBP], true);
    $r = min(1, $max / max($info[0], $info[1]));
    $w = max(1, (int) round($info[0] * $r)); $h = max(1, (int) round($info[1] * $r));
    $out = imagecreatetruecolor($w, $h);
    if ($alpha) { imagealphablending($out, false); imagesavealpha($out, true); imagefill($out, 0, 0, imagecolorallocatealpha($out, 0, 0, 0, 127)); }
    else { imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255)); }
    imagecopyresampled($out, $im, 0, 0, 0, 0, $w, $h, $info[0], $info[1]);
    ob_start();
    if ($alpha) { imagepng($out, null, 8); $ext = 'png'; } else { imagejpeg($out, null, 84); $ext = 'jpg'; }
    $bytes = (string) ob_get_clean();
    imagedestroy($out); imagedestroy($im);
    return [$bytes, $ext];
}

/** 🎬 🎧 Le format de sortie de FFmpeg pour chaque sorte de vidéo ou de son du site (le même que l'original : rien n'est réencodé) */
const SITE_AV_MUX = ['mp4' => 'mp4', 'm4v' => 'mp4', 'mov' => 'mov', 'webm' => 'webm', 'ogv' => 'ogg', 'ogg' => 'ogg', 'oga' => 'ogg', 'opus' => 'ogg',
    'mp3' => 'mp3', 'm4a' => 'mp4', 'aac' => 'adts', 'wav' => 'wav', 'flac' => 'flac'];
const SITE_AV_CLEAN_SECONDS = 300; // un fichier : 5 min au plus (une copie de flux prend quelques secondes)
/** la phrase dite quand les infos cachées des vidéos et des sons restent (traduite : assets/i18n) */
const SITE_AV_KEPT_NOTE = 'Vidéos et sons : leurs infos cachées (lieu GPS, appareil) sont restées, car FFmpeg n’est pas installé sur cet ordinateur.';
const SITE_AV_FAILED_NOTE = 'Vidéos et sons : FFmpeg n’a pas réussi à retirer les infos cachées (lieu GPS, appareil) de certains fichiers ; ils sont partis tels quels.';

/** FFmpeg, s'il est DÉJÀ installé sur cet ordinateur (l'appli ne le livre jamais : brevets du H.264) — la recherche de lib/outils_v3a.php */
function website_av_ffmpeg(): ?string
{
    if (getenv('LCNDA_TEST_NO_FFMPEG') === '1') { return null; } // essais : faire comme si FFmpeg manquait
    if (!function_exists('ov3a_ffmpeg')) { require_once __DIR__ . '/outils_v3a.php'; }
    return function_exists('proc_open') ? ov3a_ffmpeg() : null;
}

/**
 * 🎬 🎧 Une vidéo ou un son pour le site, sans ses infos cachées : lieu GPS (©xyz, loci, piste de données des téléphones),
 * appareil, dates, étiquettes (ID3, Vorbis, INFO), chapitres, pochette. FFmpeg en copie de flux (« -c copy ») : l'image et le
 * son ne sont pas réencodés. Lancé sans shell (proc_open, tableau d'arguments), borné dans le temps, fichier temporaire
 * effacé. Les octets nettoyés, ou null (FFmpeg absent ou en échec : l'appelant garde le fichier tel quel et le dit).
 */
function website_av_clean(string $path, string $ext, ?string $ff): ?string
{
    $fmt = SITE_AV_MUX[strtolower($ext)] ?? null;
    if ($ff === null || $ff === '' || $fmt === null || !is_file($path)) { return null; }
    $out = tempnam(sys_get_temp_dir(), 'lcav');
    $err = tempnam(sys_get_temp_dir(), 'lcae');
    if ($out === false || $err === false) { if ($out) { @unlink($out); } if ($err) { @unlink($err); } return null; }
    $args = [$ff, '-hide_banner', '-nostdin', '-v', 'error', '-y', '-format_whitelist', MEDIA_FFMPEG_FORMATS, '-i', $path,
        '-map', '0:V?', '-map', '0:a?', // l'image et le son seulement : ni pochette (une photo, avec son EXIF), ni piste de données (GPS des téléphones, GoPro), ni sous-titres
        '-map_metadata', '-1', '-map_metadata:s:v', '-1', '-map_metadata:s:a', '-1', '-map_chapters', '-1',
        '-c', 'copy', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact'];
    if ($fmt === 'mp4' || $fmt === 'mov') { array_push($args, '-movflags', '+faststart'); } // la lecture en ligne commence tout de suite
    if ($fmt === 'mp3') { array_push($args, '-id3v2_version', '0', '-write_id3v1', '0'); } // ni ID3v2 ni ID3v1
    array_push($args, '-f', $fmt, $out);
    $null = DIRECTORY_SEPARATOR === '\\' ? 'NUL' : '/dev/null';
    $bytes = null;
    try {
        $proc = @proc_open($args, [0 => ['file', $null, 'r'], 1 => ['file', $null, 'w'], 2 => ['file', $err, 'w']], $pipes, null, null, ['bypass_shell' => true]);
        if (!is_resource($proc)) { return null; }
        $end = microtime(true) + SITE_AV_CLEAN_SECONDS;
        $code = -1;
        while (true) {
            $st = proc_get_status($proc);
            if (!$st['running']) { $code = (int) $st['exitcode']; break; }
            if (microtime(true) > $end) { proc_terminate($proc, 9); break; } // trop long : arrêté, le fichier part tel quel
            usleep(50000);
        }
        $c2 = proc_close($proc);
        if ($code === -1 && $c2 >= 0) { $code = $c2; }
        clearstatcache(true, $out);
        if ($code === 0 && is_file($out) && filesize($out) > 0) { $b = (string) file_get_contents($out); $bytes = $b !== '' ? $b : null; }
    } finally {
        @unlink($out); @unlink($err);
    }
    return $bytes;
}

/** 🎬 🎧 La phrase à dire quand des vidéos ou des sons partent avec leurs infos cachées ('' si tout est propre) */
function website_av_note(array $sum): string
{
    if (empty($sum['av_kept'])) { return ''; }
    return empty($sum['av_ffmpeg']) ? SITE_AV_KEPT_NOTE : SITE_AV_FAILED_NOTE;
}

/** 🎬 🎧 Le fichier téléchargé (.zip, .html) dit à la page combien de vidéos ou de sons gardent leurs infos cachées, et pourquoi */
function website_av_headers(array $sum): void
{
    header('X-Lcnda-Av-Kept: ' . (int) ($sum['av_kept'] ?? 0));
    header('X-Lcnda-Av-Ffmpeg: ' . (empty($sum['av_ffmpeg']) ? '0' : '1'));
}

/** Le fichier d'un média, s'il est bien dans le dossier des médias */
function website_media_path(string $file): ?string
{
    $root = realpath(MEDIA_DIR);
    $path = $root ? realpath(MEDIA_DIR . '/' . $file) : false;
    return $root && $path && str_starts_with($path, $root . DIRECTORY_SEPARATOR) && is_file($path) ? $path : null;
}

function website_csp(string $mode): string
{
    return $mode === 'export'
        ? "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self' mailto: https:"
        : "default-src 'none'; img-src data: https:; media-src data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; script-src 'unsafe-inline'; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
}

/** Le document HTML complet d'une page. $css / $js : le texte (inline) ou null (fichiers css/style.css et js/script.js). */
/** Le petit script des cartes interactives (assets/js/site-carte-vive.js), copié dans le site */
function website_live_map_js(): string
{
    return (string) @file_get_contents(APP_ROOT . '/assets/js/site-carte-vive.js');
}

/** Le petit script du bloc « Diaporama » (boutons ‹ › ; sans lui, on fait glisser les images) */
function website_slider_js(): string
{
    return (string) @file_get_contents(APP_ROOT . '/assets/js/heritage-site-web-diaporama.js');
}

/** Une page qui a un diaporama (bloc 🎞️) */
function website_has_slider(string $html): bool
{
    return (bool) preg_match('#\sclass\s*=\s*["\'][^"\']*\blc-diaporama\b#i', $html);
}

/** $extra : les fichiers css et js en plus de cette page (['css' => [chemin => texte], 'js' => […]]), liés après style.css et
 *  script.js (ou écrits dedans, comme eux, quand $css / $js sont donnés). Une page PHP qui commence par un bloc <?php … ?> :
 *  ce bloc passe avant <!doctype> (header(), session_start() y marchent encore). */
function website_document(array $site, int $idx, string $body, ?string $css, ?string $js, string $mode, bool $live = false, array $extra = []): string
{
    $page = $site['pages'][$idx];
    $first = '';
    if (($page['ext'] ?? '') === 'php') {
        if (preg_match('#^\s*(<\?php\b.*?\?>)\s*#s', $body, $m)) { $first = $m[1]; $body = substr($body, strlen($m[0])); }
        /* un code PHP laissé ouvert à la fin (sans balise de fin, l'habitude des fichiers .php) : fermé, sinon la fin de la page serait lue comme du PHP */
        if (preg_match_all('#<\?(?:php\b|=).*?(?:\?>|\z)#is', $body, $mm) && !str_ends_with(end($mm[0]), '?>')) { $body .= "\n?>"; }
    }
    $xc = ''; $xj = '';
    foreach ($extra['css'] ?? [] as $p => $c) { $xc .= $css === null ? '<link rel="stylesheet" href="' . website_e($p) . "\">\n" : '<style>/* ' . str_replace('*/', '', $p) . ' */' . str_ireplace('</style', '<\/style', $c) . "</style>\n"; }
    foreach ($extra['js'] ?? [] as $p => $c) { $xj .= $js === null ? '<script src="' . website_e($p) . "\" defer></script>\n" : (trim($c) !== '' ? '<script>' . website_js_clean($c) . "</script>\n" : ''); }
    $title = $page['title'] !== '' ? $page['title'] : trim($page['name'] . ($site['settings']['title'] !== '' && $idx > 0 ? ' — ' . $site['settings']['title'] : ($idx === 0 && $site['settings']['title'] !== '' ? ' — ' . $site['settings']['title'] : '')));
    $desc = $page['desc'] !== '' ? $page['desc'] : $site['settings']['desc'];
    $h = $first . "<!doctype html>\n<html lang=\"" . website_e($site['settings']['lang']) . "\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
        . '<meta http-equiv="Content-Security-Policy" content="' . htmlspecialchars(website_csp($mode), ENT_COMPAT) . "\">\n<meta name=\"referrer\" content=\"strict-origin-when-cross-origin\">\n"
        . '<title>' . website_e($title) . "</title>\n" . ($desc !== '' ? '<meta name="description" content="' . website_e($desc) . "\">\n" : '') . '<meta name="generator" content="LCNDA — Mon site web">' . "\n"
        . ($css === null ? "<link rel=\"stylesheet\" href=\"css/style.css\">\n" : '<style>' . str_ireplace('</style', '<\/style', $css) . "</style>\n") . $xc . (function_exists('website_v5a_head') ? website_v5a_head($site, $idx) : '') . "</head>\n<body>\n" . $body . "\n";
    if ($js === null) { $h .= ($live ? "<script src=\"js/carte-lcnda.js\" defer></script>\n" : '') . (!empty($extra['slider']) ? "<script src=\"js/diaporama-lcnda.js\" defer></script>\n" : '') . (trim($site['js']) !== '' ? "<script src=\"js/script.js\" defer></script>\n" : ''); }
    else { if ($live) { $h .= '<script>' . website_js_clean(website_live_map_js()) . "</script>\n"; } if (!empty($extra['slider'])) { $h .= '<script>' . website_js_clean(website_slider_js()) . "</script>\n"; } if (trim($js) !== '') { $h .= '<script>' . website_js_clean($js) . "</script>\n"; } }
    if (website_has_course($body)) { $h .= $js === null ? "<script src=\"js/course-lcnda.js\" defer></script>\n" : '<script>' . website_js_clean(website_course_js()) . "</script>\n"; }
    $h .= $xj . "</body>\n</html>\n";
    return function_exists('website_avA_doc') ? website_avA_doc($site, $idx, $h, $js) : $h; // ✨ thème, clair/sombre, fil d’Ariane, plan, visionneuse
}

/** 🖌 L'attribut data-cadre="bw:5;bc:rouge;br:12" d'un bloc (le cadre choisi dans l'éditeur) : validé par cadre_clean, réécrit
 *  de la même façon (la feuille le retrouve par [data-cadre="…"]) ; vide ou faux : retiré. */
function website_cadre_attrs(string $html): string
{
    if (stripos($html, 'data-cadre') === false) { return $html; }
    return (string) preg_replace_callback('#\sdata-cadre\s*=\s*("([^"]*)"|\'([^\']*)\'|([^\s>]+))#i', static function ($m) {
        $v = cadre_to_attr(cadre_from_attr(html_entity_decode(($m[2] ?? '') !== '' ? $m[2] : (($m[3] ?? '') !== '' ? $m[3] : ($m[4] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8')));
        return $v === '' ? '' : ' data-cadre="' . $v . '"';
    }, $html);
}

/** 🖌 Les cadres des blocs : celui de tous les blocs (thème), puis celui de chaque bloc ([data-cadre="…"]), en CSS simple */
function website_cadres_css(array $site): string
{
    $all = cadre_clean($site['theme']['cadre'] ?? null); $out = [];
    if ($all) { $out[] = '[data-lc-block]{' . cadre_inline($all, true) . '}'; }
    $seen = [];
    foreach ($site['pages'] ?? [] as $p) {
        if (!preg_match_all('#\sdata-cadre\s*=\s*"([^"]{1,400})"#i', (string) ($p['html'] ?? ''), $mm)) { continue; }
        foreach ($mm[1] as $raw) {
            $st = cadre_from_attr($raw); $a = cadre_to_attr($st);
            if ($a === '' || isset($seen[$a])) { continue; }
            $seen[$a] = true;
            $out[] = '[data-lc-block][data-cadre="' . $a . '"]{' . cadre_inline(cadre_merge($all, $st), true) . '}';
        }
    }
    return $out ? "/* 🖌 Cadres des blocs (LCNDA) */\n" . implode("\n", $out) . "\n" : '';
}

/** La feuille complète : couleurs et polices, blocs de la généalogie (et leurs cadres), puis celle de la personne */
function website_full_css(array $site): string
{
    return website_theme_css($site['theme']) . "\n" . website_blocks_css() . "\n" . website_cadres_css($site) . (function_exists('website_avA_css') ? website_avA_css($site) : '') . "\n/* Ta feuille de styles */\n" . $site['css'];
}

/** Le site enregistré, relu et revérifié (comme à l'enregistrement) */
function website_load(PDO $pdo, int $id): array
{
    $r = website_get($pdo, $id);
    [$clean] = website_check($r['data']);
    return [$r, $clean];
}

/** 📦 Le mode d'emploi rangé dans le .zip (texte et page) : double-clic, MAMP, WAMP / XAMPP, autre serveur, hébergeur. */
function website_readme(array $site, array $files, bool $live, array $sum = []): array
{
    $av = count(array_filter(array_keys($files), static fn($f) => str_starts_with((string) $f, 'medias/')));
    $title = trim((string) ($site['settings']['title'] ?? '')) ?: 'Mon site';
    $pageFiles = array_map(static fn($p, $i) => website_page_file($p, $i), $site['pages'], array_keys($site['pages']));
    $pages = array_values(array_filter($pageFiles, static fn($f) => isset($files[$f])));
    $php = array_values(array_filter($pages, static fn($f) => str_ends_with($f, '.php')));
    $home = $pages[0] ?? 'index.html';
    $extra = array_values(array_filter(array_map(static fn($f) => $f['path'], is_array($site['files'] ?? null) ? $site['files'] : []), static fn($f) => isset($files[$f])));
    $fonts = (bool) array_filter([$site['theme']['font'] ?? '', $site['theme']['headFont'] ?? ''], static fn($f) => $f !== '' && !preg_match('/^(Georgia|Verdana|Arial|Helvetica|Times|Trebuchet|Tahoma|Courier|system-ui|serif|sans-serif)/i', (string) $f));
    $parts = [
        ['Ce qu’il y a dans ce dossier', [
            count($pages) . ' page' . (count($pages) > 1 ? 's' : '') . ' (' . $home . ' est l’accueil), le dossier css/ (les styles), js/ (les scripts), images/ (les photos, réduites et sans données GPS).',
            $av ? $av . ' vidéo' . ($av > 1 ? 's' : '') . ' ou son' . ($av > 1 ? 's' : '') . ' dans medias/' . (!empty($sum['av_note']) ? '. ⚠️ ' . $sum['av_note'] : ' (sans données GPS ni appareil ; ni réduits ni réencodés).') : '',
            $extra ? count($extra) . ' fichier' . (count($extra) > 1 ? 's' : '') . ' en plus, rangé' . (count($extra) > 1 ? 's' : '') . ' à leur place : ' . implode(', ', array_slice($extra, 0, 12)) . (count($extra) > 12 ? '…' : '') . '.' : '',
            'Tout est rangé avec des adresses relatives : le dossier marche tel quel, où que tu le poses, même dans un sous-dossier (par exemple http://localhost/mon-site/).',
            $php ? 'Attention : ' . count($php) . ' page' . (count($php) > 1 ? 's sont' : ' est') . ' en PHP (' . implode(', ', array_slice($php, 0, 8)) . (count($php) > 8 ? '…' : '') . '). Une page .php a besoin d’un serveur PHP pour s’afficher : MAMP (Mac), WAMP ou XAMPP (Windows), « php -S », ou un hébergeur qui accepte le PHP (presque tous). En double-cliquant dessus, le navigateur montrerait le code au lieu de la page.'
                : 'Il n’y a besoin ni de PHP ni de base de données : ce sont des pages simples, lisibles par n’importe quel navigateur et n’importe quel hébergeur.',
            'Les personnes vivantes et les fiches confidentielles n’y figurent pas.',
        ]],
        ['1. Sans rien installer (double-clic)', [
            $php ? ($home === 'index.html' ? 'Les pages .html s’ouvrent d’un double-clic ; les pages .php non (il leur faut un serveur PHP : voir 2, 3 ou 4 ci-dessous).' : 'L’accueil est une page PHP (index.php) : le double-clic ne suffit pas, il faut un serveur PHP (voir 2, 3 ou 4 ci-dessous).')
                : 'Décompresse le .zip, puis ouvre index.html d’un double-clic : le site s’ouvre dans ton navigateur, avec ses pages, ses photos et ses scripts.',
            $live ? 'La carte interactive se déplace et zoome ; son fond (les tuiles) vient d’Internet : sans connexion, c’est l’image de la carte rangée dans images/ qui s’affiche.' : '',
            $fonts ? 'Les polices choisies viennent de Google Fonts : sans connexion, le navigateur prend une police proche.' : '',
        ]],
        ['2. Avec MAMP (Mac)', [
            'Ouvre MAMP et clique sur « Start ».',
            'Copie le dossier du site dans /Applications/MAMP/htdocs/ (par exemple /Applications/MAMP/htdocs/mon-site/).',
            'Ouvre http://localhost:8888/mon-site/ dans ton navigateur (8888 est le port de MAMP ; avec MAMP PRO, souvent http://localhost/mon-site/).',
        ]],
        ['3. Avec WAMP ou XAMPP (Windows)', [
            'WAMP : lance WampServer (l’icône devient verte), copie le dossier dans C:\\wamp64\\www\\mon-site\\, puis ouvre http://localhost/mon-site/.',
            'XAMPP : démarre « Apache » dans le panneau XAMPP, copie le dossier dans C:\\xampp\\htdocs\\mon-site\\, puis ouvre http://localhost/mon-site/.',
        ]],
        ['4. Avec un autre petit serveur', [
            $php ? 'Dans le dossier du site : « php -S localhost:8000 » (PHP installé sur l’ordinateur), puis ouvre http://localhost:8000/. Un simple serveur de fichiers (python3 -m http.server) n’exécute pas le PHP.'
                : 'Dans le dossier du site : « php -S localhost:8000 » ou « python3 -m http.server 8000 », puis ouvre http://localhost:8000/.',
        ]],
        ['5. Le mettre en ligne', [
            $php ? 'Les pages .php ne marchent que chez un hébergeur qui accepte le PHP (OVH, o2switch, Infomaniak… le font) ; Netlify et GitHub Pages ne l’exécutent pas.' : '',
            'Envoie TOUT le contenu du dossier (' . $home . ', les autres pages, css/, js/, images/' . ($extra ? ' et les fichiers en plus' : '') . ') chez ton hébergeur (OVH, o2switch, Infomaniak…) avec son outil d’envoi ou un logiciel FTP comme FileZilla, dans le dossier « www » ou « public_html ».',
            'Tu peux aussi le publier depuis LCNDA : Mon site web → 📤 Publier (Netlify, GitHub Pages ou FTP sécurisé).',
        ]],
    ];
    $date = date_ici('d/m/Y');
    $txt = "« {$title} » — site fait avec LCNDA ({$date})\r\n";
    $htm = '';
    foreach ($parts as [$h, $lines]) {
        $lines = array_values(array_filter($lines));
        $txt .= "\r\n" . mb_strtoupper($h) . "\r\n" . implode('', array_map(static fn($l) => "  - {$l}\r\n", $lines));
        $htm .= '<h2>' . htmlspecialchars($h) . "</h2>\n<ul>" . implode('', array_map(static fn($l) => '<li>' . htmlspecialchars($l) . '</li>', $lines)) . "</ul>\n";
    }
    $htm = "<!doctype html>\n<html lang=\"fr\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
        . "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\">\n<title>Lisez-moi — " . htmlspecialchars($title) . "</title>\n"
        . "<style>body{font:17px/1.6 system-ui,sans-serif;max-width:760px;margin:32px auto;padding:0 16px;color:#222;background:#fff}h1{font-size:1.6em}h2{font-size:1.15em;margin-top:1.6em}li{margin:.3em 0}code{background:#f2f2f2;padding:0 .3em}@media (prefers-color-scheme:dark){body{background:#1b1b1b;color:#eee}code{background:#333}}</style>\n</head>\n<body>\n"
        . '<h1>« ' . htmlspecialchars($title) . " » — comment l’ouvrir</h1>\n<p>Site fait avec LCNDA le {$date}. <a href=\"" . htmlspecialchars($home) . "\">→ Ouvrir le site</a>" . ($php ? ' (avec un serveur PHP)' : '') . "</p>\n" . $htm . "</body>\n</html>\n";
    return [$txt, $htm];
}

/** Tout le site : fichiers à mettre dans le .zip (chemin → octets) et le résumé ; rien n'est écrit sur le disque. */
function website_build(PDO $pdo, array $site, string $mode = 'export'): array
{
    website_privacy_guard($pdo); // 🔒 rien ne sort si la vérification des personnes cachées (partage + peut-être vivantes) ne répond pas
    $files = []; $assets = []; $k = 0; $sum = ['pages' => 0, 'images' => 0, 'refused' => 0, 'names' => 0, 'missing' => 0, 'bytes' => 0, 'refused_titles' => [], 'av' => 0, 'av_big' => 0,
        'av_clean' => 0, 'av_kept' => 0, 'av_ffmpeg' => false, 'av_note' => ''];
    $site = website_redact_site($pdo, $site, $sum['names']);
    if (function_exists('website_avA_hide_meta')) { $site = website_avA_hide_meta($site); } // 🔒 une page protégée ne dit pas son titre ni sa description
    $avBytes = 0; $vtt = []; // ♿ « mK » (ou « @md5 » de l'adresse « data: » d'un aperçu) → les sous-titres (.vtt) d'une vidéo ou d'un son
    $ff = website_av_ffmpeg(); $sum['av_ffmpeg'] = $ff !== null; // 🎬 🎧 FFmpeg déjà installé ? (sinon les vidéos et les sons partent tels quels, et on le dit)
    $img = static function (string $file) use ($pdo, &$assets, &$k, &$files, &$sum, &$avBytes, &$vtt, $mode, $ff): string {
        $file = ltrim(str_replace('\\', '/', $file), '/');
        if (isset($assets[$file])) { return $assets[$file]; }
        $m = website_media_by_file($pdo, $file);
        if (!$m) { $sum['missing']++; return $assets[$file] = ''; } // un fichier qui n'est pas un média de la base : il ne part pas
        if (!website_media_ok($pdo, (int) $m['id'])) { $sum['refused']++; if (count($sum['refused_titles']) < 8) { $sum['refused_titles'][] = (string) ($m['title'] ?: 'image'); } return $assets[$file] = ''; }
        $path = website_media_path((string) $m['filename']);
        // 🎬 🎧 une vidéo ou un son, dans medias/ : pas réencodé ; ses infos cachées (GPS, appareil, dates, ID3) retirées par FFmpeg s'il est là
        $ext = strtolower(pathinfo((string) $m['filename'], PATHINFO_EXTENSION));
        if (isset(SITE_AV_EXT[$ext])) {
            if (!$path) { $sum['missing']++; return $assets[$file] = ''; }
            $size = (int) @filesize($path);
            if ($size > SITE_AV_MAX || $avBytes + $size > SITE_AV_TOTAL || ($mode === 'inline' && $size > SITE_AV_INLINE_MAX)) { $sum['av_big']++; return $assets[$file] = ''; }
            $avBytes += $size; $k++; $sum['av']++;
            if ($mode === 'check') { if ($ff === null) { $sum['av_kept']++; } return $assets[$file] = "medias/m{$k}.{$ext}"; } // le résumé : sans lancer FFmpeg
            $bytes = website_av_clean($path, $ext, $ff);
            if ($bytes !== null) { $sum['av_clean']++; }
            else {
                $bytes = (string) @file_get_contents($path);
                if ($bytes === '') { $sum['av']--; $sum['missing']++; return $assets[$file] = ''; }
                $sum['av_kept']++;
            }
            $cap = website_vtt($pdo, $m); // ♿ ses sous-titres, s'il a une transcription avec les heures
            if ($mode === 'inline') { $u = 'data:' . SITE_AV_EXT[$ext] . ';base64,' . base64_encode($bytes); if ($cap !== '') { $vtt['@' . md5($u)] = 'data:text/vtt;base64,' . base64_encode($cap); } return $assets[$file] = $u; }
            $name = "medias/m{$k}.{$ext}"; $files[$name] = $bytes; $sum['bytes'] += strlen($bytes);
            if ($cap !== '') { $files["medias/m{$k}.vtt"] = $cap; $vtt["m{$k}"] = "medias/m{$k}.vtt"; $sum['captions'] = ($sum['captions'] ?? 0) + 1; }
            return $assets[$file] = $name;
        }
        if ($mode === 'check') { if (!$path) { $sum['missing']++; return $assets[$file] = ''; } $k++; $sum['images']++; return $assets[$file] = "images/m{$k}.jpg"; } // le résumé : sans refaire les images
        $bytes = $path ? website_image_bytes($path) : null;
        if (!$bytes) { $sum['missing']++; return $assets[$file] = ''; }
        $k++;
        if ($mode === 'inline') { return $assets[$file] = 'data:image/' . ($bytes[1] === 'png' ? 'png' : 'jpeg') . ';base64,' . base64_encode($bytes[0]); }
        $name = "images/m{$k}.{$bytes[1]}";
        $files[$name] = $bytes[0]; $sum['images']++; $sum['bytes'] += strlen($bytes[0]);
        return $assets[$file] = $name;
    };
    if (function_exists('website_avA_wrap_img')) { website_avA_ctx(['lang' => substr((string) ($site['settings']['lang'] ?? 'fr'), 0, 2), 'mode' => $mode]); $img = website_avA_wrap_img($img); } // ✨ quelle image vient de quel média (images légères, visionneuse)
    // les cartes figées (image envoyée par l'app) : réenregistrées, nom fabriqué
    $c = 0;
    $asset = static function (string $data, string $base) use (&$files, &$sum, &$c, $mode): string {
        if ($mode === 'check') { $c++; $sum['images']++; return "images/{$base}-{$c}.jpg"; }
        $b = website_image_from_data($data); if (!$b) { $sum['missing']++; return ''; }
        $c++;
        if ($mode === 'inline') { return 'data:image/jpeg;base64,' . base64_encode($b[0]); }
        $name = "images/{$base}-{$c}.{$b[1]}"; $files[$name] = $b[0]; $sum['images']++; $sum['bytes'] += strlen($b[0]);
        return $name;
    };
    $livePages = [];
    $pages = [];
    foreach ($site['pages'] as $i => $p) {
        [$body, $names, $refused] = website_page_body($pdo, $site, $i, $img, $mode, $asset, static function () use (&$livePages, $i) { $livePages[$i] = true; });
        $sum['names'] += $names;
        $pages[$i] = $body;
        $sum['pages']++;
    }
    $refusedCss = 0;
    $css = website_css_with_media($pdo, website_full_css($site), $img, $refusedCss, '../');
    [$cssRed, $n2] = website_redact($pdo, $css); $sum['names'] += $n2;
    [$js, $n3] = website_redact($pdo, $site['js']); $sum['names'] += $n3;
    // 📁 les fichiers en plus, vérifiés comme le reste : images de la base (sans personne cachée), noms cachés retirés
    $extra = []; $imgs = [];
    foreach (is_array($site['files'] ?? null) ? $site['files'] : [] as $f) {
        $c = (string) $f['content'];
        if ($f['kind'] === 'image') { // ni texte ni noms : l'image, sans ses infos cachées (lieu GPS, appareil, date)
            $at = (int) strpos($c, ',') + 1; $c = substr($c, 0, $at) . base64_encode(image_strip_metadata((string) base64_decode(substr($c, $at), true)));
            $imgs[$f['path']] = $c; $extra[$f['path']] = $c; continue;
        }
        if ($f['kind'] === 'html' || $f['kind'] === 'php') { [$c, $n4] = website_html_body($pdo, $site, $c, '', $img, $mode, $asset); $sum['names'] += $n4; } // inclus depuis une page : adresses depuis la racine
        else {
            if ($f['kind'] === 'css') { $c = website_css_with_media($pdo, $c, $img, $refusedCss, str_repeat('../', substr_count($f['path'], '/'))); }
            [$c, $n4] = website_redact($pdo, $c); $sum['names'] += $n4;
        }
        $extra[$f['path']] = $c;
    }
    // 🖼 aperçu (tout dans un fichier) : les adresses des images du site deviennent leurs « data: »
    if ($mode === 'inline' && $imgs) {
        $cssRed = website_inline_images($cssRed, $imgs);
        foreach ($extra as $p => $c) { if (!isset($imgs[$p])) { $extra[$p] = website_inline_images($c, $imgs); } }
    }
    $sum['files'] = count($extra);
    if ($vtt) { // ♿ les sous-titres à côté de chaque vidéo, de chaque son
        foreach ($pages as $i => $body) { $pages[$i] = website_add_tracks($body, $vtt); }
        foreach ($extra as $p => $c) { if (!isset($imgs[$p]) && preg_match('/\.(html?|php)$/i', (string) $p)) { $extra[$p] = website_add_tracks($c, $vtt); } }
    }
    if (function_exists('website_avA_pages')) { website_avA_pages($pdo, $site, $pages, $files, $sum, $mode); } // ✨ images légères, légendes, pages verrouillées, plan du site
    foreach ($pages as $i => $body) {
        $slug = $site['pages'][$i]['slug'];
        $x = ['slider' => website_has_slider($body)];
        foreach (['css', 'js'] as $kind) { foreach (website_page_assets($site, $slug, $kind) as $f) { $x[$kind][$f['path']] = $extra[$f['path']]; } }
        if ($mode === 'inline' && $imgs) { $body = website_inline_images($body, $imgs); }
        $files[website_page_file($site['pages'][$i], $i)] = $mode === 'inline' ? website_document($site, $i, $body, $cssRed, $js, 'preview', isset($livePages[$i]), $x) : website_document($site, $i, $body, null, null, 'export', isset($livePages[$i]), $x);
    }
    // les liens vers une page qui n'existe plus (supprimée) : comptés pour le dire avant l'export
    $sum['broken'] = 0;
    foreach ($site['pages'] as $p) { if (preg_match_all('#\shref\s*=\s*["\']([a-z0-9\-]+\.(?:html|php))(?:[?\#][^"\']*)?["\']#i', website_page_links($site, (string) $p['html']), $mm)) { foreach ($mm[1] as $f) { if (!isset($files[strtolower($f)]) && !isset($extra[strtolower($f)])) { $sum['broken']++; } } } }
    if ($livePages && $mode !== 'inline') { $files['js/carte-lcnda.js'] = website_live_map_js(); }
    if ($mode !== 'inline' && array_filter($pages, 'website_has_slider')) { $files['js/diaporama-lcnda.js'] = website_slider_js(); } // 🎞️ le diaporama : ses boutons ‹ › // la carte interactive : notre petit script, pas de bibliothèque
    if ($mode !== 'inline' && array_filter($pages, 'website_has_course')) { $files['js/course-lcnda.js'] = website_course_js(); } // 🎢 lecture, curseur, chiffres au survol
    $sum['av_note'] = website_av_note($sum);
    if ($mode !== 'inline') {
        $files['css/style.css'] = $cssRed;
        if (trim($js) !== '') { $files['js/script.js'] = $js; }
        foreach ($extra as $p => $c) { $files[$p] = isset($imgs[$p]) ? (string) base64_decode(substr($c, (int) strpos($c, ',') + 1), true) : $c; } // les chemins ont été vérifiés par website_check (ni réservés, ni en double) ; une image : ses octets
        [$txt, $htm] = website_readme($site, $files, (bool) $livePages, $sum);
        $files['LISEZ-MOI.txt'] = $txt;
        $files['LISEZ-MOI.html'] = $htm;
    }
    if (function_exists('website_v5a_extend') && website_v5a_state()) { website_v5a_extend($pdo, $site, $files, $sum, $img, $mode); } // 🌳 v5a : le site familial complet (lib/website_v5a.php)
    if (function_exists('website_avb_extend')) { website_avb_extend($pdo, $site, $files, $sum, $img, $mode); } // 🌐 version avancée 14-26 : après le v5a, sur toutes les pages (lib/website_avance_b.php)
    if (function_exists('website_avA_final')) { website_avA_final($files); } // 🔒 ce qui est parti dans une page chiffrée ne reste pas en clair
    $sum['av_note'] = website_av_note($sum); // (les pages de personnes du v5a peuvent avoir ajouté des vidéos ou des sons)
    return ['files' => $files, 'summary' => $sum, 'extra' => $extra, 'site' => $site]; // site : celui qui part (noms cachés retirés)
}

/** src="img/a.png", url(../img/a.png)… → l'image en « data: » (aperçu dans un seul fichier) */
function website_inline_images(string $text, array $imgs): string
{
    if ($text === '' || !$imgs) { return $text; }
    return (string) preg_replace_callback('#((?:src|href|poster)\s*=\s*["\']|url\(\s*["\']?)((?:\./|\.\./)*)([a-z0-9\-_./]+\.(?:png|jpe?g|gif|webp|svg|ico|avif))(?=["\')?\#\s])#i', static function ($m) use ($imgs) {
        $p = strtolower($m[3]);
        return isset($imgs[$p]) ? $m[1] . $imgs[$p] : $m[0];
    }, $text);
}

/** Petit bout de HTML des blocs pour l'aperçu de l'app (images en media/…, rien de caché) */
/** ⤓ « Insérer mes données » du bloc « 📈 Diagramme en code » : des chiffres de l'arbre déjà comptés (naissances ou décès par
 *  décennie, prénoms), sans aucune personne vivante, peut-être vivante ou confidentielle (website_privacy, comme le bloc « Chiffres »).
 *  Lecture seule ; rien n'est écrit. */
function website_chart_data(PDO $pdo, array $q): array
{
    website_privacy_guard($pdo); // les événements confidentiels retirés (vues temporaires de la connexion, rien d'écrit), les personnes cachées connues
    $pv = website_privacy($pdo);
    if (!empty($pv['failed'])) { throw new RuntimeException('La vérification des personnes vivantes ou confidentielles n’a pas répondu : rien n’est compté.'); }
    $what = in_array($q['what'] ?? '', ['naissances', 'deces', 'prenoms'], true) ? (string) $q['what'] : 'naissances';
    $count = [];
    $n = 0;
    foreach ($pv['persons'] as $id => $p) {
        if (isset($pv['hidden'][(int) $id])) { continue; }
        if ($what === 'prenoms') {
            $f = trim(preg_split('/\s+/u', trim((string) ($p['first_name'] ?? '')))[0] ?? '');
            if ($f !== '') { $count[$f] = ($count[$f] ?? 0) + 1; $n++; }
            continue;
        }
        $y = $what === 'deces' ? ($p['death_year'] ?? $p['buri_year'] ?? null) : ($p['birth_year'] ?? $p['bapt_year'] ?? null);
        if (!$y || (int) $y < 1000 || (int) $y > 2200) { continue; }
        $d = (int) (floor((int) $y / 10) * 10); $count[$d] = ($count[$d] ?? 0) + 1; $n++;
    }
    $rows = [];
    if ($what === 'prenoms') {
        arsort($count);
        foreach (array_slice($count, 0, 15, true) as $k => $v) { $rows[] = ['prenom' => (string) $k, 'nombre' => $v]; }
    } else {
        ksort($count);
        if ($count) { for ($d = (int) array_key_first($count); $d < (int) array_key_last($count) && count($count) < 120; $d += 10) { $count[$d] ??= 0; } ksort($count); }
        foreach ($count as $k => $v) { $rows[] = ['decennie' => (string) $k, 'nombre' => $v]; }
    }
    $title = ['naissances' => 'Naissances par décennie', 'deces' => 'Décès par décennie', 'prenoms' => 'Les prénoms les plus portés'][$what];
    return ['what' => $what, 'title' => function_exists('i18n_t') ? i18n_t($title) : $title, 'rows' => $rows, 'total' => $n];
}

function website_render(PDO $pdo, array $q): array
{
    $list = json_decode((string) ($q['blocks'] ?? '[]'), true);
    $pages = json_decode((string) ($q['pages'] ?? '[]'), true);
    $ctx = ['pages' => is_array($pages) ? array_slice(array_values(array_filter($pages, 'is_array')), 0, SITE_PAGES_MAX) : [], 'current' => (string) ($q['current'] ?? '')];
    $img = static function (string $file) use ($pdo): string {
        $m = website_media_by_file($pdo, ltrim($file, '/'));
        return $m && website_media_ok($pdo, (int) $m['id']) && website_media_path((string) $m['filename']) ? 'media/' . rawurlencode((string) $m['filename']) : '';
    };
    $out = [];
    foreach (array_slice(is_array($list) ? $list : [], 0, 80) as $a) {
        if (!is_array($a) || !in_array((string) ($a['kind'] ?? ''), SITE_BLOCK_KINDS, true)) { $out[] = ''; continue; }
        $a = array_map(static fn($v) => is_scalar($v) ? mb_substr((string) $v, 0, 200) : '', $a);
        $out[] = website_block_html($pdo, $a, $img, $ctx);
    }
    return ['html' => $out, 'css' => website_blocks_css(), 'live' => SITE_MAP_LIVE] + (function_exists('website_avA_render_info') ? ['avA' => website_avA_render_info()] : []); // les fonds des cartes interactives : [modèle de tuile, mention, zoom maxi]
}

/** GET website_preview / website_export / website_export_check */
function website_dispatch(PDO $pdo, string $action, array $q): never
{
    try {
        @ini_set('memory_limit', '1024M');
        [$row, $site] = website_load($pdo, safe_int($q['id'] ?? 0));
        if ($action === 'website_export_check') {
            $b = website_build($pdo, $site, 'check');
            $s = $b['summary'];
            json_response(['ok' => true, 'summary' => $s, 'files' => array_keys($b['files']), 'gd' => extension_loaded('gd'), 'zip' => class_exists('ZipArchive')]);
        }
        $slug = website_slug((string) ($q['page'] ?? 'index'));
        $idx = 0;
        foreach ($site['pages'] as $i => $p) { if ($p['slug'] === $slug) { $idx = $i; } }
        if ($action === 'website_preview' || ($action === 'website_export' && ($q['format'] ?? '') === 'html')) {
            // une page seule, tout dedans (styles, script, images en data:) ; dans le navigateur, isolée (origine opaque)
            // une page PHP y est exécutée (dans un PHP à part, isolé : lib/website_php.php), avec les paramètres de l'adresse
            require_once __DIR__ . '/website_php.php';
            $query = website_php_query(array_diff_key($q, ['action' => 1, 'id' => 1, 'page' => 1, 'format' => 1]));
            try { $r = website_php_page($pdo, $site, $site['pages'][$idx]['slug'], $query); }
            catch (LcndaBadInput $e) {
                if ($action !== 'website_preview') { throw $e; }
                $r = ['html' => '<!doctype html><meta charset="utf-8"><p style="font:16px system-ui;padding:20px">' . htmlspecialchars($e->getMessage()) . '</p>', 'errors' => []];
            }
            $html = $r['html'];
            if ($action === 'website_preview') {
                // les liens vers les autres pages restent dans l'aperçu
                $id = (int) $row['id'];
                $html = website_php_links($site, $html, static fn(string $s, array $p = []) => 'api.php?' . http_build_query(['action' => 'website_preview', 'id' => $id, 'page' => $s] + $p));
                // ✕ pour revenir à l'éditeur (Échap aussi) : seulement dans l'aperçu, jamais dans le site exporté
                $bar = '<div id="lcnda-apercu" style="position:fixed;z-index:2147483647;right:12px;bottom:12px;display:flex;gap:8px;align-items:center;font:600 13px/1.2 system-ui,sans-serif">'
                    . '<span id="lcnda-apercu-msg" style="display:none;background:#fff;color:#111;border:2px solid #111;padding:6px 10px">Ferme cet onglet pour revenir à l’éditeur.</span>'
                    . '<button type="button" id="lcnda-apercu-x" title="Fermer l’aperçu et revenir à l’éditeur (Échap)" style="cursor:pointer;background:#111;color:#fff;border:2px solid #111;padding:7px 12px;font:inherit;box-shadow:3px 3px 0 rgba(0,0,0,.25)">✕ Fermer l’aperçu</button></div>'
                    . '<script>(function(){function x(){window.close();setTimeout(function(){var m=document.getElementById("lcnda-apercu-msg");if(m)m.style.display="inline-block";},250);}'
                    . 'document.getElementById("lcnda-apercu-x").addEventListener("click",x);document.addEventListener("keydown",function(e){if(e.key==="Escape")x();});})();</script>';
                $html = stripos($html, '</body>') !== false ? (string) preg_replace('#</body>#i', $bar . '</body>', $html, 1) : $html . $bar;
                header('Content-Security-Policy: sandbox allow-scripts allow-forms; ' . website_csp('preview'));
                header('Content-Type: text/html; charset=utf-8');
                header('X-Content-Type-Options: nosniff');
                header('Cache-Control: no-store, private');
                header('Referrer-Policy: no-referrer');
                echo $html;
                exit;
            }
            header('Content-Type: text/html; charset=utf-8');
            header('Content-Disposition: attachment; filename="' . website_slug(website_redact($pdo, (string) $row['name'])[0]) . '-' . website_slug(website_redact($pdo, str_replace('-', ' ', $site['pages'][$idx]['slug']))[0]) . '.html"');
            website_av_headers($r['summary'] ?? []);
            header('X-Content-Type-Options: nosniff');
            header('Cache-Control: no-store, private');
            echo $html;
            exit;
        }
        if (!class_exists('ZipArchive')) { json_response(['error' => 'Export impossible : l’extension PHP zip manque.'], 500); }
        @set_time_limit(600);
        $b = website_build($pdo, $site, 'export');
        $tmp = tempnam(sys_get_temp_dir(), 'site');
        $zip = new ZipArchive();
        if ($zip->open($tmp, ZipArchive::OVERWRITE) !== true) { throw new RuntimeException('Impossible de préparer le fichier.'); }
        foreach ($b['files'] as $path => $bytes) { $zip->addFromString($path, $bytes); }
        require_once __DIR__ . '/export_diag.php'; export_zip_fini($zip, $tmp); // disque plein : c'est dit, un fichier vide ne part pas
        $name = website_slug(website_redact($pdo, (string) $row['name'])[0]) . '-' . date_ici('Y-m-d') . '.zip'; // nom-du-site-AAAA-MM-JJ.zip
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="' . $name . '"');
        header('Content-Length: ' . filesize($tmp));
        header('Cache-Control: no-store, private');
        header('X-Content-Type-Options: nosniff');
        website_av_headers($b['summary']);
        readfile($tmp); @unlink($tmp);
        exit;
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        require_once __DIR__ . '/export_diag.php'; export_refuse($e);
    }
}
