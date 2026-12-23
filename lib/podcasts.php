<?php
declare(strict_types=1);
/**
 * 🎧 Écouter et ranger ses podcasts (maquette VALIDÉE : docs/design/carre-ecouter-podcasts.html).
 *
 *  Le serveur ne va sur Internet QUE sur un geste de la personne (＋ Ajouter, ↻ Actualiser, ⤓ Télécharger, 📑 chapitres) ou à
 *  l'ouverture de « 🎧 Mes podcasts » (réglage par défaut) — toujours en POST, donc jamais pour un invité ni en mode consultation
 *  (kiosk_guard refuse toute écriture : lib/heritage_tools.php). Les GET ne lisent que la base et n'écrivent jamais.
 *
 *  🛡 Récupération d'un flux (pc_http_get) :
 *   - http ou https seulement ; le nom est résolu, et TOUTES ses adresses doivent être publiques (link_safe_resolve et
 *     link_ip_public, lib/collections.php : ni 127.x, ni ::1, ni 10.x / 172.16 / 192.168, ni 169.254 (link-local), ni 100.64/10,
 *     ni fc00::/7, fe80::/10, ni une IPv4 cachée dans une IPv6) ; l'adresse vérifiée est figée (CURLOPT_RESOLVE : pas de
 *     « DNS rebinding ») ; jamais par un proxy ; chaque redirection (5 au plus) est revérifiée ;
 *   - taille bornée (flux 5 Mo, couverture 2 Mo, chapitres / transcription 1 Mo, épisode 600 Mo), délais courts ;
 *   - un User-Agent qui dit ce que c'est (sans rien de personnel) : PC_UA.
 *  📄 Le XML est lu sans entités : un flux qui déclare une entité (<!ENTITY …>) est refusé (XXE, « milliard de rires »),
 *     et libxml ne charge ni DTD ni rien du réseau (LIBXML_NONET, sans LIBXML_NOENT / LIBXML_DTDLOAD).
 *  🧹 Le contenu du flux n'est pas de confiance : les descriptions sont nettoyées (liste blanche : p, br, b, strong, i, em, u,
 *     ul, ol, li, blockquote, a href http(s)/mailto avec rel="noopener noreferrer") ; tout le reste est échappé à l'affichage.
 *  🖼 La couverture est téléchargée une fois (vraie image, 2 Mo au plus) et gardée dans media/podcasts/couvertures : l'écran
 *     ne la recharge jamais d'Internet. Le son d'un épisode non téléchargé est lu par le navigateur, directement depuis l'adresse
 *     du flux (http(s) seulement ; la CSP de l'app ne restreint pas media-src) ; un invité ou le mode consultation n'écoute que
 *     ce qui est déjà sur l'ordinateur.
 *
 *  Tables (créées au premier POST) : podcasts, podcast_episodes, podcast_folders, podcast_positions, podcast_links.
 *  Essais : tests/test-ecouter-podcasts.js (un faux flux servi par l'essai, autorisé seulement quand GENEALOGY_TEST=1 et
 *  LCNDA_TEST_PODCAST_ORIGIN donne son adresse exacte).
 */

const PC_UA = 'LCNDA-Podcasts/1.0 (lecteur de podcasts d’une application de généalogie sur ordinateur)';
const PC_FEED_MAX = 5 * 1024 * 1024;
const PC_COVER_MAX = 2 * 1024 * 1024;
const PC_EXTRA_MAX = 1024 * 1024;
const PC_EPISODE_MAX = 600 * 1024 * 1024;
const PC_MAX_EPISODES = 3000;
const PC_FOLDER_DEPTH = 64;
const PC_FOLDERS_MAX = 1000;
const PC_LINK_TYPES = ['person', 'investigation', 'place', 'artwork'];

/* ═════════ tables ═════════ */
function pc_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo); if (isset($done[$k])) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS podcasts (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL DEFAULT 'feed', feed_url TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '',
        cover TEXT NOT NULL DEFAULT '', folder TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0, speed REAL NOT NULL DEFAULT 0, no_refresh INTEGER NOT NULL DEFAULT 0,
        dl_mode TEXT NOT NULL DEFAULT 'stream', added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, refreshed_at TEXT NOT NULL DEFAULT '', last_error TEXT NOT NULL DEFAULT '',
        removed_at TEXT NOT NULL DEFAULT '')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS podcast_episodes (id INTEGER PRIMARY KEY AUTOINCREMENT, podcast_id INTEGER NOT NULL, guid TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', audio_url TEXT NOT NULL DEFAULT '', audio_type TEXT NOT NULL DEFAULT '',
        audio_bytes INTEGER NOT NULL DEFAULT 0, duration INTEGER NOT NULL DEFAULT 0, pub_date TEXT NOT NULL DEFAULT '', season INTEGER NOT NULL DEFAULT 0, episode INTEGER NOT NULL DEFAULT 0,
        chapters_url TEXT NOT NULL DEFAULT '', chapters_json TEXT NOT NULL DEFAULT '', transcript_url TEXT NOT NULL DEFAULT '', transcript_type TEXT NOT NULL DEFAULT '', transcript TEXT NOT NULL DEFAULT '',
        is_new INTEGER NOT NULL DEFAULT 1, played INTEGER NOT NULL DEFAULT 0, played_at TEXT NOT NULL DEFAULT '', starred INTEGER NOT NULL DEFAULT 0,
        local_file TEXT NOT NULL DEFAULT '', local_media_id INTEGER NOT NULL DEFAULT 0, downloaded_at TEXT NOT NULL DEFAULT '', added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(podcast_id, guid))");
    $pdo->exec('CREATE INDEX IF NOT EXISTS podcast_episodes_pod ON podcast_episodes(podcast_id, pub_date)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS podcast_folders (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', parent TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS podcast_positions (item TEXT PRIMARY KEY, position REAL NOT NULL DEFAULT 0, duration REAL NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS podcast_links (id INTEGER PRIMARY KEY AUTOINCREMENT, episode_id INTEGER NOT NULL, target_type TEXT NOT NULL, target_id INTEGER NOT NULL,
        target_title TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(episode_id, target_type, target_id))");
    $done[$k] = true;
}
function pc_ready(PDO $pdo): bool { return db_table_exists($pdo, 'podcasts') && db_table_exists($pdo, 'podcast_episodes'); }
function pc_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function pc_txt(mixed $v, int $max): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u', '', $s) ?? '';
    return mb_substr(trim($s), 0, $max);
}
function pc_url_ok(string $u): string
{
    $u = trim($u);
    if ($u === '' || strlen($u) > 2000 || !preg_match('#^https?://[^\s<>"\']+$#i', $u)) { return ''; }
    $p = parse_url($u); if (!is_array($p) || empty($p['host']) || isset($p['user']) || isset($p['pass'])) { return ''; }
    return $u;
}

/* ═════════ Internet, avec les protections ═════════ */
/** l'adresse de l'essai (seulement GENEALOGY_TEST=1 et l'origine exacte donnée par l'essai) */
function pc_test_origin_ok(string $url): bool
{
    $o = (string) getenv('LCNDA_TEST_PODCAST_ORIGIN');
    if (getenv('GENEALOGY_TEST') !== '1' || $o === '' || !preg_match('#^http://127\.0\.0\.1:\d{2,5}$#', $o)) { return false; }
    return str_starts_with($url, $o . '/');
}
/**
 * GET d'une adresse publique ; renvoie [contenu, adresse finale, type]. $toFile : écrit dans ce fichier au lieu de renvoyer le contenu.
 * @throws LcndaBadInput adresse refusée, trop gros, erreur du site
 */
function pc_http_get(string $url, int $max, string $accept = '*/*', int $timeout = 20, ?string $toFile = null): array
{
    if (!function_exists('curl_init')) { throw new RuntimeException(i18n_t('Téléchargement impossible : PHP n’a pas l’extension curl.')); }
    for ($hop = 0; $hop < 6; $hop++) {
        if (pc_url_ok($url) === '') { throw new LcndaBadInput(i18n_t('Adresse refusée : seulement une adresse publique en http ou https.')); }
        $test = pc_test_origin_ok($url);
        $resolve = $test ? '' : link_safe_resolve($url);
        if ($resolve === null) { throw new LcndaBadInput(link_refused_text()); }
        $body = ''; $size = 0; $too = false; $fh = null;
        if ($toFile !== null) { $fh = fopen($toFile, 'wb'); if (!$fh) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); } }
        $ch = curl_init($url);
        curl_setopt_array($ch, ($resolve !== '' ? [CURLOPT_RESOLVE => [$resolve]] : []) + [CURLOPT_RETURNTRANSFER => false, CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_PROXY => '', CURLOPT_NOPROXY => '*', CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => $timeout, CURLOPT_LOW_SPEED_LIMIT => 512, CURLOPT_LOW_SPEED_TIME => 20,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS, CURLOPT_USERAGENT => PC_UA, CURLOPT_ENCODING => '',
            CURLOPT_HTTPHEADER => ['Accept: ' . $accept],
            CURLOPT_WRITEFUNCTION => function ($c, $chunk) use (&$body, &$size, &$too, $max, $fh) {
                $size += strlen($chunk); if ($size > $max) { $too = true; return 0; }
                if ($fh) { return fwrite($fh, $chunk) === false ? 0 : strlen($chunk); }
                $body .= $chunk; return strlen($chunk);
            }] + lcnda_curl_tls());
        curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $loc = (string) (curl_getinfo($ch, CURLINFO_REDIRECT_URL) ?: '');
        $type = strtolower((string) (curl_getinfo($ch, CURLINFO_CONTENT_TYPE) ?: '')); $err = curl_errno($ch) ? curl_strerror(curl_errno($ch)) : '';
        unset($ch); if ($fh) { fclose($fh); }
        if ($too) { throw new LcndaBadInput(i18n_t('Fichier trop gros ({n} Mo au plus).', ['n' => (string) round($max / 1048576)])); }
        if (in_array($code, [301, 302, 303, 307, 308], true) && $loc !== '') { $url = link_absolute_url($url, $loc); continue; }
        if ($code < 200 || $code >= 300) { throw new LcndaBadInput($err !== '' ? i18n_t('Le site ne répond pas : {err}', ['err' => $err]) : i18n_t('Adresse introuvable (erreur {code}).', ['code' => (string) $code])); }
        if ($err !== '') { throw new LcndaBadInput(i18n_t('Téléchargement interrompu : réessaie.')); } // « 200 », puis la connexion est tombée : ce n'est pas le fichier entier
        return [$body, $url, $type];
    }
    throw new LcndaBadInput(i18n_t('Trop de redirections.'));
}

/* ═════════ lire un flux ═════════ */
/** du XML sans entités ni DTD (refuse <!ENTITY) → DOMDocument */
function pc_xml(string $xml): ?DOMDocument
{
    if (preg_match('/<!ENTITY/i', $xml)) { throw new LcndaBadInput(i18n_t('Ce flux déclare des entités XML : refusé par sécurité.')); }
    $xml = preg_replace('/^\xEF\xBB\xBF/', '', $xml) ?? $xml;
    $d = new DOMDocument();
    $old = libxml_use_internal_errors(true);
    $ok = $xml !== '' && $d->loadXML($xml, LIBXML_NONET | LIBXML_NOCDATA | LIBXML_COMPACT); // une réponse vide n'est pas un flux
    libxml_clear_errors(); libxml_use_internal_errors($old);
    if (!$ok || !$d->documentElement) { return null; }
    foreach ($d->childNodes as $n) { if ($n instanceof DOMDocumentType && ($n->internalSubset ?? '') !== '' && stripos((string) $n->internalSubset, 'ENTITY') !== false) { throw new LcndaBadInput(i18n_t('Ce flux déclare des entités XML : refusé par sécurité.')); } }
    return $d;
}
/** les enfants directs d'un élément qui ont ce nom local (et, si donné, dont l'espace de noms contient $ns) */
function pc_kids(DOMNode $el, string $local, ?string $ns = null): array
{
    $out = [];
    foreach ($el->childNodes as $c) {
        if (!$c instanceof DOMElement || $c->localName !== $local) { continue; }
        $u = (string) $c->namespaceURI;
        if ($ns === null ? ($u === '' || str_contains($u, 'w3.org/2005/Atom')) : str_contains($u, $ns)) { $out[] = $c; }
    }
    return $out;
}
function pc_kid_text(DOMNode $el, string $local, ?string $ns = null): string { $k = pc_kids($el, $local, $ns); return $k ? trim($k[0]->textContent) : ''; }
function pc_duration(string $s): int
{
    $s = trim($s); if ($s === '') { return 0; }
    if (preg_match('/^\d+(\.\d+)?$/', $s)) { return (int) round((float) $s); }
    $p = array_map('intval', explode(':', $s)); $n = 0; foreach ($p as $v) { $n = $n * 60 + $v; }
    return max(0, min(360000, $n));
}
function pc_date(string $s): string { $t = $s !== '' ? strtotime($s) : false; return $t ? gmdate('Y-m-d H:i:s', $t) : ''; }

/** 🧹 HTML d'un flux → HTML sûr (liste blanche) */
function pc_clean_html(string $html, int $max = 20000): string
{
    $html = mb_substr($html, 0, 200000);
    if (!preg_match('/<[a-z!\/]/i', $html)) { return nl2br(htmlspecialchars(mb_substr(trim(html_entity_decode($html, ENT_QUOTES | ENT_HTML5, 'UTF-8')), 0, $max), ENT_QUOTES, 'UTF-8')); }
    $d = new DOMDocument(); $old = libxml_use_internal_errors(true);
    $d->loadHTML('<?xml encoding="utf-8"?><div id="pcroot">' . $html . '</div>', LIBXML_NONET | LIBXML_HTML_NODEFDTD);
    libxml_clear_errors(); libxml_use_internal_errors($old);
    $root = $d->getElementById('pcroot'); if (!$root) { return ''; }
    $keep = ['p', 'br', 'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li', 'blockquote', 'a'];
    $drop = ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'form', 'input', 'button', 'textarea', 'select', 'img', 'video', 'audio', 'source', 'link', 'meta', 'base', 'frame', 'frameset', 'head', 'title'];
    $out = '';
    $walk = function (DOMNode $n) use (&$walk, $keep, $drop): string {
        $s = '';
        foreach ($n->childNodes as $c) {
            if ($c instanceof DOMText) { $s .= htmlspecialchars($c->textContent, ENT_QUOTES, 'UTF-8'); continue; }
            if (!$c instanceof DOMElement) { continue; }
            $t = strtolower($c->tagName);
            if (in_array($t, $drop, true)) { continue; }
            $inner = $walk($c);
            if (!in_array($t, $keep, true)) { $s .= in_array($t, ['div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr', 'section', 'article'], true) ? '<p>' . $inner . '</p>' : $inner; continue; }
            if ($t === 'br') { $s .= '<br>'; continue; }
            if ($t === 'a') {
                $h = trim((string) $c->getAttribute('href'));
                $s .= preg_match('#^(https?://|mailto:)#i', $h) ? '<a href="' . htmlspecialchars($h, ENT_QUOTES, 'UTF-8') . '" target="_blank" rel="noopener noreferrer">' . $inner . '</a>' : $inner;
                continue;
            }
            $s .= "<$t>$inner</$t>";
        }
        return $s;
    };
    $out = $walk($root);
    $out = preg_replace('#(<p>\s*</p>)+#', '', $out) ?? $out;
    return mb_strlen($out) > $max ? htmlspecialchars(mb_substr(trim(html_entity_decode(strip_tags($out), ENT_QUOTES | ENT_HTML5, 'UTF-8')), 0, $max), ENT_QUOTES, 'UTF-8') : $out;
}

/** une page HTML → l'adresse du flux qu'elle annonce (<link rel="alternate" type="application/rss+xml" href="…">), ou '' */
function pc_feed_in_page(string $html, string $base): string
{
    if (!preg_match_all('#<link\b[^>]*>#i', mb_substr($html, 0, 400000), $m)) { return ''; }
    foreach ($m[0] as $tag) {
        if (!preg_match('#\brel\s*=\s*["\']?[^"\'>]*alternate#i', $tag) || !preg_match('#\btype\s*=\s*["\']?application/(rss|atom)\+xml#i', $tag)) { continue; }
        if (preg_match('#\bhref\s*=\s*("([^"]*)"|\'([^\']*)\'|([^\s>]+))#i', $tag, $h)) {
            $href = html_entity_decode($h[2] !== '' ? $h[2] : ($h[3] ?? '') . ($h[4] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $u = pc_url_ok(link_absolute_url($base, trim($href))); if ($u !== '') { return $u; }
        }
    }
    return '';
}

/** un flux RSS 2 ou Atom → {title, author, description, link, image, episodes[]} */
function pc_parse_feed(string $xml): array
{
    $d = pc_xml($xml);
    if (!$d) { throw new LcndaBadInput(i18n_t('Ce n’est pas un flux de podcast lisible (RSS ou Atom).')); }
    $root = $d->documentElement; $name = $root->localName;
    $feed = ['title' => '', 'author' => '', 'description' => '', 'link' => '', 'image' => '', 'episodes' => []];
    if ($name === 'rss' || $name === 'RDF') {
        $ch = pc_kids($root, 'channel')[0] ?? null; if (!$ch) { throw new LcndaBadInput(i18n_t('Ce n’est pas un flux de podcast lisible (RSS ou Atom).')); }
        $feed['title'] = pc_txt(pc_kid_text($ch, 'title'), 300);
        $feed['author'] = pc_txt(pc_kid_text($ch, 'author', 'itunes') ?: pc_kid_text($ch, 'managingEditor'), 200);
        $feed['description'] = pc_clean_html(pc_kid_text($ch, 'summary', 'itunes') ?: pc_kid_text($ch, 'description'), 4000);
        $feed['link'] = pc_url_ok(pc_kid_text($ch, 'link'));
        $img = pc_kids($ch, 'image', 'itunes')[0] ?? null;
        $feed['image'] = pc_url_ok($img ? (string) $img->getAttribute('href') : (($i = pc_kids($ch, 'image')[0] ?? null) ? pc_kid_text($i, 'url') : ''));
        $items = pc_kids($ch, 'item'); if (!$items && $name === 'RDF') { $items = pc_kids($root, 'item'); }
        foreach (array_slice($items, 0, PC_MAX_EPISODES) as $it) {
            $enc = pc_kids($it, 'enclosure')[0] ?? null;
            $audio = $enc ? pc_url_ok((string) $enc->getAttribute('url')) : '';
            $chap = pc_kids($it, 'chapters', 'podcastindex')[0] ?? (pc_kids($it, 'chapters', 'podcast')[0] ?? null);
            $trs = array_merge(pc_kids($it, 'transcript', 'podcastindex'), pc_kids($it, 'transcript', 'podcast'));
            $tr = null; foreach ($trs as $t) { $ty = strtolower((string) $t->getAttribute('type')); if (!$tr || preg_match('#vtt|srt|plain#', $ty)) { $tr = $t; } }
            $inline = [];
            foreach (pc_kids($it, 'chapters', 'podlove') as $pc) { foreach (pc_kids($pc, 'chapter', 'podlove') as $c) { $inline[] = ['startTime' => pc_duration((string) $c->getAttribute('start')), 'title' => pc_txt($c->getAttribute('title'), 200)]; } }
            $ep = ['guid' => pc_txt(pc_kid_text($it, 'guid'), 500), 'title' => pc_txt(pc_kid_text($it, 'title'), 400),
                'description' => pc_clean_html(pc_kid_text($it, 'encoded', 'purl.org/rss/1.0/modules/content') ?: (pc_kid_text($it, 'description') ?: pc_kid_text($it, 'summary', 'itunes'))),
                'link' => pc_url_ok(pc_kid_text($it, 'link')), 'audio_url' => $audio, 'audio_type' => $enc ? pc_txt($enc->getAttribute('type'), 60) : '', 'audio_bytes' => $enc ? max(0, (int) $enc->getAttribute('length')) : 0,
                'duration' => pc_duration(pc_kid_text($it, 'duration', 'itunes')), 'pub_date' => pc_date(pc_kid_text($it, 'pubDate') ?: pc_kid_text($it, 'date', 'purl.org/dc')),
                'season' => (int) pc_kid_text($it, 'season', 'itunes'), 'episode' => (int) pc_kid_text($it, 'episode', 'itunes'),
                'chapters_url' => $chap ? pc_url_ok((string) $chap->getAttribute('url')) : '', 'chapters_json' => $inline ? json_encode(array_slice($inline, 0, 500), JSON_UNESCAPED_UNICODE) : '',
                'transcript_url' => $tr ? pc_url_ok((string) $tr->getAttribute('url')) : '', 'transcript_type' => $tr ? pc_txt($tr->getAttribute('type'), 60) : ''];
            if ($ep['title'] === '' && $audio === '') { continue; }
            $feed['episodes'][] = $ep;
        }
    } elseif ($name === 'feed') {
        $feed['title'] = pc_txt(pc_kid_text($root, 'title'), 300);
        $au = pc_kids($root, 'author')[0] ?? null; $feed['author'] = $au ? pc_txt(pc_kid_text($au, 'name'), 200) : '';
        $feed['description'] = pc_clean_html(pc_kid_text($root, 'subtitle'), 4000);
        foreach (pc_kids($root, 'link') as $l) { if (in_array((string) $l->getAttribute('rel'), ['', 'alternate'], true)) { $feed['link'] = pc_url_ok((string) $l->getAttribute('href')); break; } }
        $feed['image'] = pc_url_ok(pc_kid_text($root, 'logo') ?: pc_kid_text($root, 'icon'));
        foreach (array_slice(pc_kids($root, 'entry'), 0, PC_MAX_EPISODES) as $en) {
            $audio = ''; $type = ''; $bytes = 0; $link = '';
            foreach (pc_kids($en, 'link') as $l) {
                $rel = (string) $l->getAttribute('rel');
                if ($rel === 'enclosure' && $audio === '') { $audio = pc_url_ok((string) $l->getAttribute('href')); $type = pc_txt($l->getAttribute('type'), 60); $bytes = max(0, (int) $l->getAttribute('length')); }
                elseif (($rel === '' || $rel === 'alternate') && $link === '') { $link = pc_url_ok((string) $l->getAttribute('href')); }
            }
            $content = pc_kids($en, 'content')[0] ?? null;
            $ep = ['guid' => pc_txt(pc_kid_text($en, 'id'), 500), 'title' => pc_txt(pc_kid_text($en, 'title'), 400),
                'description' => pc_clean_html($content ? $content->textContent : pc_kid_text($en, 'summary')), 'link' => $link, 'audio_url' => $audio, 'audio_type' => $type, 'audio_bytes' => $bytes,
                'duration' => 0, 'pub_date' => pc_date(pc_kid_text($en, 'published') ?: pc_kid_text($en, 'updated')), 'season' => 0, 'episode' => 0,
                'chapters_url' => '', 'chapters_json' => '', 'transcript_url' => '', 'transcript_type' => ''];
            if ($ep['title'] === '' && $audio === '') { continue; }
            $feed['episodes'][] = $ep;
        }
    } else {
        throw new LcndaBadInput(i18n_t('Ce n’est pas un flux de podcast lisible (RSS ou Atom).'));
    }
    if ($feed['title'] === '') { $feed['title'] = i18n_t('Podcast sans titre'); }
    foreach ($feed['episodes'] as &$e) {
        if ($e['guid'] === '') { $e['guid'] = $e['audio_url'] !== '' ? $e['audio_url'] : 'h:' . sha1($e['title'] . '|' . $e['pub_date']); }
        if ($e['title'] === '') { $e['title'] = i18n_t('Épisode sans titre'); }
    }
    unset($e);
    return $feed;
}

/** une adresse collée → [flux lu, adresse du flux] (une page HTML : son flux annoncé) */
function pc_fetch_feed(string $url): array
{
    $url = pc_url_ok($url);
    if ($url === '') { throw new LcndaBadInput(i18n_t('Colle une adresse qui commence par http:// ou https://.')); }
    [$body, $final, $type] = pc_http_get($url, PC_FEED_MAX, 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, text/html;q=0.5, */*;q=0.1');
    $head = ltrim(substr($body, 0, 2000));
    if (str_contains($type, 'html') || preg_match('/^(<!doctype html|<html)/i', $head)) {
        $feedUrl = pc_feed_in_page($body, $final);
        if ($feedUrl === '') { throw new LcndaBadInput(i18n_t('Cette page n’annonce pas de flux de podcast. Cherche sur le site de l’émission le lien « RSS ».')); }
        [$body, $final] = pc_http_get($feedUrl, PC_FEED_MAX, 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9');
    }
    return [pc_parse_feed($body), $final];
}

/* ═════════ couverture, fichiers ═════════ */
function pc_dir(string $sub = ''): string
{
    $d = MEDIA_DIR . '/podcasts' . ($sub !== '' ? '/' . $sub : '');
    if (!is_dir($d)) { @mkdir($d, 0775, true); }
    return $d;
}
/** la couverture téléchargée une fois → « podcasts/couvertures/…» (chemin sous media/), ou '' */
function pc_get_cover(int $id, string $url): string
{
    if ($url === '') { return ''; }
    try {
        [$bytes] = pc_http_get($url, PC_COVER_MAX, 'image/*', 15);
        $info = @getimagesizefromstring($bytes);
        if (!$info || (int) $info[0] < 1 || (int) $info[1] < 1 || (int) $info[0] * (int) $info[1] > 60000000) { return ''; }
        $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'][$info['mime'] ?? ''] ?? '';
        if ($ext === '') { return ''; }
        $name = 'pc' . $id . '-' . substr(sha1($bytes), 0, 10) . '.' . $ext;
        if (file_put_contents(pc_dir('couvertures') . '/' . $name, $bytes) === false) { return ''; }
        return 'podcasts/couvertures/' . $name;
    } catch (Throwable) { return ''; }
}

/* ═════════ enregistrer ═════════ */
function pc_store_episodes(PDO $pdo, int $pid, array $episodes, bool $markNew): array
{
    $known = $pdo->prepare('SELECT guid FROM podcast_episodes WHERE podcast_id=?'); $known->execute([$pid]);
    $have = array_flip($known->fetchAll(PDO::FETCH_COLUMN)); $known->closeCursor();
    $ins = $pdo->prepare('INSERT INTO podcast_episodes(podcast_id, guid, title, description, link, audio_url, audio_type, audio_bytes, duration, pub_date, season, episode, chapters_url, chapters_json, transcript_url, transcript_type, is_new)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    $upd = $pdo->prepare('UPDATE podcast_episodes SET title=?, description=?, link=?, audio_url=?, audio_type=?, duration=CASE WHEN ?>0 THEN ? ELSE duration END, chapters_url=?, transcript_url=?, transcript_type=? WHERE podcast_id=? AND guid=?');
    $new = [];
    foreach ($episodes as $e) {
        if (isset($have[$e['guid']])) { $upd->execute([$e['title'], $e['description'], $e['link'], $e['audio_url'], $e['audio_type'], $e['duration'], $e['duration'], $e['chapters_url'], $e['transcript_url'], $e['transcript_type'], $pid, $e['guid']]); continue; }
        $ins->execute([$pid, $e['guid'], $e['title'], $e['description'], $e['link'], $e['audio_url'], $e['audio_type'], $e['audio_bytes'], $e['duration'], $e['pub_date'], $e['season'], $e['episode'], $e['chapters_url'], $e['chapters_json'], $e['transcript_url'], $e['transcript_type'], $markNew ? 1 : 0]);
        $new[] = (int) $pdo->lastInsertId(); $have[$e['guid']] = true;
    }
    return $new;
}
function pc_add(PDO $pdo, array $d): array
{
    $url = pc_url_ok(pc_txt($d['url'] ?? '', 2000));
    if ($url === '') { throw new LcndaBadInput(i18n_t('Colle une adresse qui commence par http:// ou https://.')); }
    $s = $pdo->prepare("SELECT id, removed_at FROM podcasts WHERE kind='feed' AND feed_url=?"); $s->execute([$url]); $old = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if ($old && $old['removed_at'] === '') { return ['already' => true, 'podcast' => pc_podcast_row($pdo, (int) $old['id'])]; }
    [$feed, $final] = pc_fetch_feed($url);
    $s = $pdo->prepare("SELECT id, removed_at FROM podcasts WHERE kind='feed' AND feed_url=?"); $s->execute([$final]); $old2 = $s->fetch(PDO::FETCH_ASSOC) ?: $old; $s->closeCursor();
    $folder = pc_folder_ok($pdo, pc_txt($d['folder'] ?? '', 40));
    $mode = in_array($d['dl_mode'] ?? '', ['stream', 'new', 'pick'], true) ? $d['dl_mode'] : 'stream';
    $pdo->beginTransaction();
    try {
        if ($old2) { $id = (int) $old2['id']; $pdo->prepare("UPDATE podcasts SET removed_at='', feed_url=?, title=?, author=?, description=?, link=?, image_url=?, folder=?, dl_mode=?, refreshed_at=?, last_error='' WHERE id=?")->execute([$final, $feed['title'], $feed['author'], $feed['description'], $feed['link'], $feed['image'], $folder, $mode, gmdate('Y-m-d H:i:s'), $id]); }
        else {
            $pdo->prepare("INSERT INTO podcasts(kind, feed_url, title, author, description, link, image_url, folder, dl_mode, refreshed_at, position) VALUES('feed',?,?,?,?,?,?,?,?,?,(SELECT COALESCE(MAX(position),0)+1 FROM podcasts))")
                ->execute([$final, $feed['title'], $feed['author'], $feed['description'], $feed['link'], $feed['image'], $folder, $mode, gmdate('Y-m-d H:i:s')]);
            $id = (int) $pdo->lastInsertId();
        }
        // à l'ajout : le plus récent compte comme « nouveau », les anciens non (sinon 300 « nouveaux » d'un coup)
        $eps = $feed['episodes']; usort($eps, static fn($a, $b) => strcmp($b['pub_date'], $a['pub_date']));
        $newIds = pc_store_episodes($pdo, $id, $eps, false);
        if ($newIds) { $pdo->prepare('UPDATE podcast_episodes SET is_new=1 WHERE id=?')->execute([$newIds[0]]); }
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    $cover = pc_get_cover($id, $feed['image']);
    if ($cover !== '') { $pdo->prepare('UPDATE podcasts SET cover=? WHERE id=?')->execute([$cover, $id]); }
    return ['podcast' => pc_podcast_row($pdo, $id), 'count' => count($feed['episodes']), 'new_ids' => array_slice($newIds, 0, 1)];
}
function pc_refresh(PDO $pdo, array $d): array
{
    $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? $d['ids'] : []), static fn($x) => $x > 0));
    $stale = max(0, min(1440, safe_int($d['stale_min'] ?? 0)));
    $q = "SELECT id, feed_url FROM podcasts WHERE kind='feed' AND removed_at=''" . ($ids ? ' AND id IN (' . implode(',', array_slice($ids, 0, 50)) . ')' : ' AND no_refresh=0');
    if ($stale) { $q .= " AND (refreshed_at='' OR refreshed_at < '" . gmdate('Y-m-d H:i:s', time() - $stale * 60) . "')"; }
    $rows = $pdo->query($q . ' ORDER BY refreshed_at LIMIT 12')->fetchAll(PDO::FETCH_ASSOC);
    $out = ['done' => [], 'new_ids' => [], 'errors' => []];
    foreach ($rows as $r) {
        $id = (int) $r['id'];
        try {
            [$feed] = pc_fetch_feed((string) $r['feed_url']);
            $pdo->beginTransaction();
            $new = pc_store_episodes($pdo, $id, $feed['episodes'], true);
            $pdo->prepare("UPDATE podcasts SET title=?, author=?, description=?, link=?, image_url=?, refreshed_at=?, last_error='' WHERE id=?")->execute([$feed['title'], $feed['author'], $feed['description'], $feed['link'], $feed['image'], gmdate('Y-m-d H:i:s'), $id]);
            $pdo->commit();
            $out['new_ids'] = array_merge($out['new_ids'], $new);
            $c = $pdo->prepare('SELECT cover FROM podcasts WHERE id=?'); $c->execute([$id]); $has = (string) $c->fetchColumn(); $c->closeCursor();
            if ($has === '' && $feed['image'] !== '') { $cv = pc_get_cover($id, $feed['image']); if ($cv !== '') { $pdo->prepare('UPDATE podcasts SET cover=? WHERE id=?')->execute([$cv, $id]); } }
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) { $pdo->rollBack(); }
            $msg = mb_substr($e->getMessage(), 0, 300);
            $pdo->prepare('UPDATE podcasts SET last_error=?, refreshed_at=? WHERE id=?')->execute([$msg, gmdate('Y-m-d H:i:s'), $id]);
            $out['errors'][] = ['id' => $id, 'error' => $msg];
        }
        $out['done'][] = $id;
    }
    $left = $pdo->query("SELECT COUNT(*) FROM podcasts WHERE kind='feed' AND removed_at='' AND no_refresh=0" . ($stale ? " AND (refreshed_at='' OR refreshed_at < '" . gmdate('Y-m-d H:i:s', time() - $stale * 60) . "')" : ''))->fetchColumn();
    $out['left'] = $ids ? 0 : (int) $left;
    return $out;
}

/* ═════════ dossiers ═════════ */
function pc_folder_ok(PDO $pdo, string $id): string
{
    if ($id === '' || !preg_match('/^f_[a-z0-9]{1,16}$/', $id)) { return ''; }
    $s = $pdo->prepare('SELECT 1 FROM podcast_folders WHERE id=?'); $s->execute([$id]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    return $ok ? $id : '';
}
function pc_folders_save(PDO $pdo, array $d): array
{
    $raw = is_array($d['folders'] ?? null) ? array_slice($d['folders'], 0, PC_FOLDERS_MAX) : [];
    $folders = []; $seen = [];
    foreach ($raw as $f) {
        if (!is_array($f)) { continue; }
        $id = (string) ($f['id'] ?? ''); if (!preg_match('/^f_[a-z0-9]{1,16}$/', $id) || isset($seen[$id])) { continue; }
        $seen[$id] = true;
        $color = (string) ($f['color'] ?? ''); if (!preg_match('/^#[0-9a-f]{6}$/i', $color)) { $color = ''; }
        $folders[] = ['id' => $id, 'name' => pc_txt($f['name'] ?? '', 60) ?: i18n_t('Dossier'), 'parent' => is_string($f['parent'] ?? null) ? (string) $f['parent'] : '', 'color' => strtolower($color)];
    }
    $byId = array_column($folders, null, 'id');
    foreach ($folders as &$f) { if ($f['parent'] === $f['id'] || !isset($byId[$f['parent']])) { $f['parent'] = ''; } }
    unset($f);
    $byId = array_column($folders, null, 'id');
    foreach ($folders as &$f) { // pas de boucle, profondeur bornée
        $seenUp = [$f['id'] => true]; $p = $f['parent']; $depth = 1;
        while ($p !== '') { if (isset($seenUp[$p]) || ++$depth > PC_FOLDER_DEPTH) { $f['parent'] = ''; break; } $seenUp[$p] = true; $p = $byId[$p]['parent'] ?? ''; }
        $byId[$f['id']] = $f;
    }
    unset($f);
    $of = is_array($d['of'] ?? null) ? $d['of'] : [];
    $pdo->beginTransaction();
    try {
        $pdo->exec('DELETE FROM podcast_folders');
        $ins = $pdo->prepare('INSERT INTO podcast_folders(id, name, parent, color, position) VALUES(?,?,?,?,?)');
        foreach ($folders as $i => $f) { $ins->execute([$f['id'], $f['name'], $f['parent'], $f['color'], $i]); }
        $set = $pdo->prepare('UPDATE podcasts SET folder=? WHERE id=?');
        foreach ($of as $pid => $fid) { if (ctype_digit((string) $pid)) { $set->execute([isset($byId[(string) $fid]) ? (string) $fid : '', (int) $pid]); } }
        $all = $folders ? implode(',', array_map(static fn($f) => $pdo->quote($f['id']), $folders)) : "''";
        $pdo->exec("UPDATE podcasts SET folder='' WHERE folder<>'' AND folder NOT IN ($all)");
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return pc_library($pdo);
}

/* ═════════ lire ═════════ */
function pc_podcast_row(PDO $pdo, int $id): ?array
{
    $l = pc_library($pdo, $id);
    return $l['podcasts'][0] ?? null;
}
function pc_library(PDO $pdo, int $only = 0): array
{
    if (!pc_ready($pdo)) { return ['folders' => [], 'podcasts' => [], 'ready' => false]; }
    $folders = db_table_exists($pdo, 'podcast_folders') ? array_map(static fn($r) => ['id' => (string) $r['id'], 'name' => (string) $r['name'], 'parent' => $r['parent'] !== '' ? (string) $r['parent'] : null] + ($r['color'] !== '' ? ['color' => (string) $r['color']] : []),
        $pdo->query('SELECT id, name, parent, color FROM podcast_folders ORDER BY position, rowid')->fetchAll(PDO::FETCH_ASSOC)) : [];
    $posJoin = db_table_exists($pdo, 'podcast_positions') ? "LEFT JOIN podcast_positions pp ON pp.item='e:'||e.id" : '';
    $unfinished = $posJoin ? 'SUM(CASE WHEN e.played=0 AND pp.position>5 THEN 1 ELSE 0 END)' : '0';
    $s = $pdo->prepare("SELECT p.id, p.kind, p.feed_url, p.title, p.author, p.link, p.cover, p.folder, p.speed, p.no_refresh, p.dl_mode, p.refreshed_at, p.last_error,
            COUNT(e.id) AS n, SUM(CASE WHEN e.is_new=1 AND e.played=0 THEN 1 ELSE 0 END) AS n_new, SUM(CASE WHEN e.local_file<>'' THEN 1 ELSE 0 END) AS n_local, $unfinished AS n_unfinished, MAX(e.pub_date) AS last_pub
        FROM podcasts p LEFT JOIN podcast_episodes e ON e.podcast_id=p.id $posJoin WHERE p.removed_at=''" . ($only ? ' AND p.id=?' : '') . ' GROUP BY p.id ORDER BY p.position, p.id');
    $s->execute($only ? [$only] : []);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $pods = array_map(static fn($r) => ['id' => (int) $r['id'], 'kind' => (string) $r['kind'], 'feed_url' => pc_kiosk() ? '' : (string) $r['feed_url'], 'title' => (string) $r['title'], 'author' => (string) $r['author'],
        'link' => (string) $r['link'], 'cover' => (string) $r['cover'], 'folder' => (string) $r['folder'], 'speed' => (float) $r['speed'], 'no_refresh' => (int) $r['no_refresh'], 'dl_mode' => (string) $r['dl_mode'],
        'refreshed_at' => (string) $r['refreshed_at'], 'last_error' => (string) $r['last_error'], 'count' => (int) $r['n'], 'new' => (int) $r['n_new'], 'local' => (int) $r['n_local'], 'unfinished' => (int) $r['n_unfinished'], 'last_pub' => (string) $r['last_pub']], $rows);
    return ['folders' => $folders, 'podcasts' => $pods, 'ready' => true, 'kiosk' => pc_kiosk()];
}
function pc_ep_out(array $r, bool $full = false): array
{
    $local = (string) $r['local_file'];
    $o = ['id' => (int) $r['id'], 'podcast_id' => (int) $r['podcast_id'], 'podcast' => (string) ($r['ptitle'] ?? ''), 'cover' => (string) ($r['pcover'] ?? ''), 'title' => (string) $r['title'],
        'description' => (string) $r['description'], 'link' => (string) $r['link'], 'audio_url' => pc_kiosk() ? '' : (string) $r['audio_url'], 'duration' => (int) $r['duration'], 'pub_date' => (string) $r['pub_date'],
        'season' => (int) $r['season'], 'episode' => (int) $r['episode'], 'is_new' => (int) $r['is_new'], 'played' => (int) $r['played'], 'starred' => (int) $r['starred'],
        'position' => (float) ($r['pos'] ?? 0), 'local' => $local !== '' ? 'media/' . implode('/', array_map('rawurlencode', explode('/', $local))) : '', 'local_media_id' => (int) $r['local_media_id'],
        'has_chapters' => ($r['chapters_url'] !== '' || $r['chapters_json'] !== '') ? 1 : 0, 'has_transcript' => ($r['transcript_url'] !== '' || $r['transcript'] !== '') ? 1 : 0, 'links' => (int) ($r['nlinks'] ?? 0)];
    if (!$full) { $o['description'] = ''; $o['excerpt'] = mb_substr(trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(str_replace(['<br>', '</p>', '</li>'], ' ', (string) $r['description'])), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? ''), 0, 400); }
    if ($full) { $o['chapters'] = json_decode((string) $r['chapters_json'], true) ?: []; $o['transcript'] = (string) $r['transcript']; }
    return $o;
}
function pc_ep_select(PDO $pdo): string
{
    $pos = db_table_exists($pdo, 'podcast_positions') ? "(SELECT position FROM podcast_positions WHERE item='e:'||e.id)" : '0';
    $links = db_table_exists($pdo, 'podcast_links') ? '(SELECT COUNT(*) FROM podcast_links l WHERE l.episode_id=e.id)' : '0';
    return "SELECT e.*, p.title AS ptitle, p.cover AS pcover, $pos AS pos, $links AS nlinks FROM podcast_episodes e JOIN podcasts p ON p.id=e.podcast_id AND p.removed_at=''";
}
function pc_episodes(PDO $pdo, array $g): array
{
    if (!pc_ready($pdo)) { return ['episodes' => [], 'total' => 0]; }
    $where = []; $args = [];
    if (($pid = safe_int($g['podcast_id'] ?? 0)) > 0) { $where[] = 'e.podcast_id=?'; $args[] = $pid; }
    $f = (string) ($g['filter'] ?? '');
    if ($f === 'new') { $where[] = 'e.is_new=1 AND e.played=0'; }
    elseif ($f === 'unfinished') { $where[] = "e.played=0 AND COALESCE((SELECT position FROM podcast_positions WHERE item='e:'||e.id),0)>5"; if (!db_table_exists($pdo, 'podcast_positions')) { $where[] = '0'; } }
    elseif ($f === 'local') { $where[] = "e.local_file<>''"; }
    elseif ($f === 'star') { $where[] = 'e.starred=1'; }
    $q = trim(pc_txt($g['q'] ?? '', 120));
    if ($q !== '') { $where[] = "(e.title LIKE ? ESCAPE '\\' OR e.description LIKE ? ESCAPE '\\' OR p.title LIKE ? ESCAPE '\\')"; $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $q) . '%'; array_push($args, $like, $like, $like); }
    $order = ($g['order'] ?? '') === 'old' ? 'e.pub_date ASC, e.id ASC' : 'e.pub_date DESC, e.id DESC';
    $limit = max(1, min(500, safe_int($g['limit'] ?? 100))); $offset = max(0, safe_int($g['offset'] ?? 0));
    $sqlW = $where ? ' WHERE ' . implode(' AND ', $where) : '';
    $s = $pdo->prepare(pc_ep_select($pdo) . $sqlW . " ORDER BY $order LIMIT $limit OFFSET $offset"); $s->execute($args); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $c = $pdo->prepare("SELECT COUNT(*) FROM podcast_episodes e JOIN podcasts p ON p.id=e.podcast_id AND p.removed_at=''" . $sqlW); $c->execute($args); $total = (int) $c->fetchColumn(); $c->closeCursor();
    return ['episodes' => array_map('pc_ep_out', $rows), 'total' => $total];
}
function pc_episode(PDO $pdo, int $id): array
{
    if (!pc_ready($pdo)) { throw new LcndaBadInput(i18n_t('Épisode introuvable.')); }
    $s = $pdo->prepare(pc_ep_select($pdo) . ' WHERE e.id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { throw new LcndaBadInput(i18n_t('Épisode introuvable.')); }
    $o = pc_ep_out($r, true);
    $o['link_list'] = pc_kiosk() || !db_table_exists($pdo, 'podcast_links') ? [] : (function () use ($pdo, $id) { $l = $pdo->prepare('SELECT target_type, target_id, target_title FROM podcast_links WHERE episode_id=? ORDER BY id'); $l->execute([$id]); $x = $l->fetchAll(PDO::FETCH_ASSOC); $l->closeCursor(); return $x; })();
    return ['episode' => $o];
}
function pc_links_for(PDO $pdo, string $type, int $tid): array
{
    if (!in_array($type, PC_LINK_TYPES, true) || !pc_ready($pdo) || !db_table_exists($pdo, 'podcast_links')) { return ['episodes' => []]; }
    $s = $pdo->prepare(pc_ep_select($pdo) . ' JOIN podcast_links l ON l.episode_id=e.id WHERE l.target_type=? AND l.target_id=? ORDER BY e.pub_date DESC LIMIT 100'); $s->execute([$type, $tid]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return ['episodes' => array_map('pc_ep_out', $rows)];
}
function pc_opml_export(PDO $pdo): string
{
    $lib = pc_library($pdo); $byF = [];
    foreach ($lib['podcasts'] as $p) { if ($p['kind'] === 'feed') { $byF[$p['folder']][] = $p; } }
    $kids = []; foreach ($lib['folders'] as $f) { $kids[$f['parent'] ?? ''][] = $f; }
    $h = static fn($s) => htmlspecialchars((string) $s, ENT_QUOTES | ENT_XML1, 'UTF-8');
    $walk = function (string $parent, int $dep) use (&$walk, $kids, $byF, $h): string {
        $s = ''; $pad = str_repeat('  ', $dep + 2);
        foreach ($kids[$parent] ?? [] as $f) { $s .= "$pad<outline text=\"" . $h($f['name']) . "\">\n" . $walk($f['id'], $dep + 1) . "$pad</outline>\n"; }
        foreach ($byF[$parent] ?? [] as $p) { $s .= "$pad<outline type=\"rss\" text=\"" . $h($p['title']) . '" title="' . $h($p['title']) . '" xmlUrl="' . $h($p['feed_url']) . '"' . ($p['link'] !== '' ? ' htmlUrl="' . $h($p['link']) . '"' : '') . "/>\n"; }
        return $s;
    };
    return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<opml version=\"2.0\">\n  <head><title>" . $h(i18n_t('Mes podcasts')) . '</title><dateCreated>' . gmdate(DATE_RFC2822) . "</dateCreated></head>\n  <body>\n" . $walk('', 0) . "  </body>\n</opml>\n";
}
/** un fichier OPML → [{url, title, path:[dossiers]}] (aucune connexion) */
function pc_opml_parse(string $text): array
{
    if (strlen($text) > PC_FEED_MAX) { throw new LcndaBadInput(i18n_t('Fichier trop gros ({n} Mo au plus).', ['n' => '5'])); }
    $d = pc_xml($text);
    if (!$d || $d->documentElement->localName !== 'opml') { throw new LcndaBadInput(i18n_t('Ce n’est pas une liste OPML.')); }
    $out = [];
    $walk = function (DOMNode $n, array $path) use (&$walk, &$out) {
        foreach ($n->childNodes as $c) {
            if (!$c instanceof DOMElement || $c->localName !== 'outline' || count($out) >= 500) { continue; }
            $url = pc_url_ok((string) $c->getAttribute('xmlUrl'));
            $t = pc_txt($c->getAttribute('title') ?: $c->getAttribute('text'), 200);
            if ($url !== '') { $out[] = ['url' => $url, 'title' => $t, 'path' => $path]; }
            elseif (count($path) < 20) { $walk($c, [...$path, $t ?: i18n_t('Dossier')]); }
        }
    };
    $body = $d->getElementsByTagName('body')->item(0);
    if ($body) { $walk($body, []); }
    return ['feeds' => $out];
}

/* ═════════ épisodes : état, téléchargement ═════════ */
function pc_episode_patch(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $p = is_array($d['patch'] ?? null) ? $d['patch'] : [];
    $sets = []; $args = [];
    foreach (['played', 'starred', 'is_new'] as $k) { if (array_key_exists($k, $p)) { $sets[] = "$k=?"; $args[] = $p[$k] ? 1 : 0; } }
    if (array_key_exists('played', $p)) { $sets[] = 'played_at=?'; $args[] = $p['played'] ? gmdate('Y-m-d H:i:s') : ''; if ($p['played']) { $sets[] = 'is_new=0'; } }
    if (!$sets) { return ['ok' => true]; }
    $args[] = $id; $pdo->prepare('UPDATE podcast_episodes SET ' . implode(',', $sets) . ' WHERE id=?')->execute($args);
    return pc_episode($pdo, $id);
}
function pc_pos(PDO $pdo, array $d): array
{
    $item = (string) ($d['item'] ?? ''); if (!preg_match('/^(e|m):\d{1,12}$/', $item)) { throw new LcndaBadInput(i18n_t('Donnée incorrecte.')); }
    $pos = max(0.0, min(400000.0, (float) ($d['position'] ?? 0))); $dur = max(0.0, min(400000.0, (float) ($d['duration'] ?? 0)));
    $pdo->prepare('INSERT INTO podcast_positions(item, position, duration, updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(item) DO UPDATE SET position=excluded.position, duration=CASE WHEN excluded.duration>0 THEN excluded.duration ELSE duration END, updated_at=CURRENT_TIMESTAMP')->execute([$item, $pos, $dur]);
    if (str_starts_with($item, 'e:')) {
        $eid = (int) substr($item, 2);
        if ($dur > 0 && $pos >= $dur - 20) { $pdo->prepare("UPDATE podcast_episodes SET played=1, is_new=0, played_at=? WHERE id=? AND played=0")->execute([gmdate('Y-m-d H:i:s'), $eid]); }
        elseif ($pos > 5) { $pdo->prepare('UPDATE podcast_episodes SET is_new=0 WHERE id=? AND is_new=1')->execute([$eid]); }
        if ($dur > 0) { $pdo->prepare('UPDATE podcast_episodes SET duration=? WHERE id=? AND duration=0')->execute([(int) round($dur), $eid]); }
    }
    return ['ok' => true];
}
/** les premiers octets ressemblent-ils à un son ? (MP3 / ID3, MP4 / M4A, Ogg, WAV, FLAC) → extension ou '' */
function pc_audio_ext(string $head, string $type, string $url): string
{
    if (str_starts_with($head, 'ID3') || (strlen($head) > 1 && ord($head[0]) === 0xFF && (ord($head[1]) & 0xE0) === 0xE0)) { return 'mp3'; }
    if (substr($head, 4, 4) === 'ftyp') { return 'm4a'; }
    if (str_starts_with($head, 'OggS')) { return 'ogg'; }
    if (str_starts_with($head, 'RIFF') && substr($head, 8, 4) === 'WAVE') { return 'wav'; }
    return '';
}
function pc_download(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $where = ($d['where'] ?? '') === 'media' ? 'media' : 'folder';
    $s = $pdo->prepare('SELECT e.*, p.title AS ptitle FROM podcast_episodes e JOIN podcasts p ON p.id=e.podcast_id WHERE e.id=?'); $s->execute([$id]); $e = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$e) { throw new LcndaBadInput(i18n_t('Épisode introuvable.')); }
    if ($e['local_file'] !== '' && is_file(MEDIA_DIR . '/' . $e['local_file'])) { return pc_episode($pdo, $id); }
    if ($e['audio_url'] === '') { throw new LcndaBadInput(i18n_t('Cet épisode n’a pas de fichier son.')); }
    @set_time_limit(1800);
    $tmp = tempnam(sys_get_temp_dir(), 'lcpc'); if ($tmp === false) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); }
    try {
        [, , $type] = pc_http_get((string) $e['audio_url'], PC_EPISODE_MAX, 'audio/*, */*;q=0.5', 1500, $tmp);
        $head = (string) file_get_contents($tmp, false, null, 0, 16);
        $ext = pc_audio_ext($head, $type, (string) $e['audio_url']);
        if ($ext === '') { throw new LcndaBadInput(i18n_t('Ce fichier n’est pas un son que l’app sait garder (MP3, M4A, Ogg, WAV) : écoute-le en ligne.')); }
        $slug = trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower(iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', (string) $e['title']) ?: 'episode')), '-') ?: 'episode';
        $name = 'podcast-' . $id . '-' . substr($slug, 0, 40) . '.' . $ext;
        $rel = $where === 'media' ? $name : 'podcasts/episodes/' . $name;
        if ($where === 'folder') { pc_dir('episodes'); } elseif (!is_dir(MEDIA_DIR)) { @mkdir(MEDIA_DIR, 0775, true); }
        if (!@rename($tmp, MEDIA_DIR . '/' . $rel)) { if (!@copy($tmp, MEDIA_DIR . '/' . $rel)) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); } }
        $mid = 0;
        if ($where === 'media') {
            $pdo->prepare("INSERT INTO media(title, media_type, filename, description, date_text, source_type, document_title, document_url) VALUES(?, 'audio', ?, ?, ?, 'internet', ?, ?)")
                ->execute([mb_substr((string) $e['title'], 0, 300), $rel, mb_substr(trim(html_entity_decode(strip_tags((string) $e['description']), ENT_QUOTES | ENT_HTML5, 'UTF-8')), 0, 2000), substr((string) $e['pub_date'], 0, 10), (string) $e['ptitle'], (string) ($e['link'] ?: $e['audio_url'])]);
            $mid = (int) $pdo->lastInsertId();
            if ((int) $e['duration'] > 0) { try { $pdo->prepare('UPDATE media SET duration_seconds=? WHERE id=?')->execute([(int) $e['duration'], $mid]); } catch (Throwable) {} }
        }
        $pdo->prepare('UPDATE podcast_episodes SET local_file=?, local_media_id=?, downloaded_at=? WHERE id=?')->execute([$rel, $mid, gmdate('Y-m-d H:i:s'), $id]);
    } finally { if (is_file($tmp)) { @unlink($tmp); } }
    return pc_episode($pdo, $id);
}
/** efface le fichier d'un épisode téléchargé par l'app (jamais un autre média) */
function pc_undownload(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT local_file, local_media_id FROM podcast_episodes WHERE id=?'); $s->execute([$id]); $e = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$e) { throw new LcndaBadInput(i18n_t('Épisode introuvable.')); }
    if ($e['local_file'] === '') { return pc_episode($pdo, $id); }
    $f = (string) $e['local_file'];
    if (preg_match('#^(podcasts/episodes/)?podcast-\d+-[a-z0-9-]*\.(mp3|m4a|ogg|wav)$#', $f)) {
        $used = 0;
        if ((int) $e['local_media_id'] > 0) {
            require_once __DIR__ . '/media_sert_ailleurs.php'; // rangé dans un album, étiqueté, cité… : il reste dans les Documents
            $used = count(media_sert_ailleurs($pdo, [(int) $e['local_media_id']], ['podcast_episodes']));
            if (!$used) { $pdo->prepare('DELETE FROM media WHERE id=? AND filename=?')->execute([(int) $e['local_media_id'], $f]); }
        }
        if (!$used) { @unlink(MEDIA_DIR . '/' . $f); }
    }
    $pdo->prepare("UPDATE podcast_episodes SET local_file='', local_media_id=0, downloaded_at='' WHERE id=?")->execute([$id]);
    return pc_episode($pdo, $id);
}
/** 🧹 les épisodes écoutés depuis plus de N jours, sans ⭐ : leur fichier est effacé */
function pc_purge(PDO $pdo, array $d): array
{
    $days = max(1, min(3650, safe_int($d['days'] ?? 30)));
    $ids = $pdo->query("SELECT e.id FROM podcast_episodes e JOIN podcasts p ON p.id=e.podcast_id WHERE p.kind='feed' AND e.local_file<>'' AND e.starred=0 AND e.played=1 AND e.played_at<>'' AND e.played_at < '" . gmdate('Y-m-d H:i:s', time() - $days * 86400) . "' LIMIT 200")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($ids as $id) { pc_undownload($pdo, (int) $id); }
    return ['purged' => count($ids)];
}
/** 📑 chapitres et 📝 transcription donnés par le flux (lus une fois, puis gardés) */
function pc_extras(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT chapters_url, chapters_json, transcript_url, transcript_type, transcript FROM podcast_episodes WHERE id=?'); $s->execute([$id]); $e = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$e) { throw new LcndaBadInput(i18n_t('Épisode introuvable.')); }
    $errors = [];
    if ($e['chapters_json'] === '' && $e['chapters_url'] !== '') {
        try {
            [$b] = pc_http_get((string) $e['chapters_url'], PC_EXTRA_MAX, 'application/json+chapters, application/json');
            $j = json_decode($b, true); $out = [];
            foreach (is_array($j['chapters'] ?? null) ? array_slice($j['chapters'], 0, 500) : [] as $c) { if (is_array($c) && isset($c['startTime'])) { $out[] = ['startTime' => max(0, (float) $c['startTime']), 'title' => pc_txt($c['title'] ?? '', 200)]; } }
            $pdo->prepare('UPDATE podcast_episodes SET chapters_json=? WHERE id=?')->execute([json_encode($out, JSON_UNESCAPED_UNICODE), $id]);
        } catch (Throwable $x) { $errors[] = $x->getMessage(); }
    }
    if ($e['transcript'] === '' && $e['transcript_url'] !== '') {
        try {
            [$b] = pc_http_get((string) $e['transcript_url'], PC_EXTRA_MAX, 'text/vtt, application/x-subrip, text/plain, text/html;q=0.5, application/json;q=0.5');
            $t = (string) $b;
            if (str_contains((string) $e['transcript_type'], 'json')) { $j = json_decode($t, true); $t = implode("\n", array_map(static fn($s) => (string) ($s['body'] ?? ''), is_array($j['segments'] ?? null) ? $j['segments'] : [])); }
            elseif (str_contains((string) $e['transcript_type'], 'html') || preg_match('/<(p|div|span|br)\b/i', $t)) { $t = html_entity_decode(strip_tags(preg_replace('#<(br|/p|/div)[^>]*>#i', "\n", $t) ?? $t), ENT_QUOTES | ENT_HTML5, 'UTF-8'); }
            else { $t = preg_replace('/^WEBVTT.*$/m', '', $t) ?? $t; $t = preg_replace('/^\d+\s*$/m', '', $t) ?? $t; $t = preg_replace('/^[\d:.,]+ --> [\d:.,]+.*$/m', '', $t) ?? $t; }
            $t = mb_substr(trim(preg_replace("/\n{3,}/", "\n\n", str_replace("\r", '', $t)) ?? ''), 0, 400000);
            $pdo->prepare('UPDATE podcast_episodes SET transcript=? WHERE id=?')->execute([$t, $id]);
        } catch (Throwable $x) { $errors[] = $x->getMessage(); }
    }
    return pc_episode($pdo, $id) + ['errors' => $errors];
}

/* ═════════ fichiers son de l'ordinateur, liens ═════════ */
function pc_local_add(PDO $pdo, array $d): array
{
    $title = pc_txt($d['title'] ?? '', 200) ?: i18n_t('Mes sons');
    $ids = array_values(array_filter(array_map('intval', is_array($d['media_ids'] ?? null) ? array_slice($d['media_ids'], 0, 500) : []), static fn($x) => $x > 0));
    if (!$ids) { throw new LcndaBadInput(i18n_t('Aucun fichier son.')); }
    $rows = $pdo->query("SELECT id, title, filename, date_text, created_at FROM media WHERE media_type IN ('audio','video') AND id IN (" . implode(',', $ids) . ')')->fetchAll(PDO::FETCH_ASSOC);
    if (!$rows) { throw new LcndaBadInput(i18n_t('Aucun fichier son.')); }
    $pid = safe_int($d['podcast_id'] ?? 0);
    $pdo->beginTransaction();
    try {
        if ($pid <= 0) {
            $pdo->prepare("INSERT INTO podcasts(kind, title, folder, refreshed_at, position) VALUES('local',?,?,'',(SELECT COALESCE(MAX(position),0)+1 FROM podcasts))")->execute([$title, pc_folder_ok($pdo, pc_txt($d['folder'] ?? '', 40))]);
            $pid = (int) $pdo->lastInsertId();
        }
        $ins = $pdo->prepare("INSERT OR IGNORE INTO podcast_episodes(podcast_id, guid, title, pub_date, local_file, local_media_id, is_new) VALUES(?,?,?,?,?,?,0)");
        foreach ($rows as $r) { $ins->execute([$pid, 'm:' . $r['id'], (string) ($r['title'] ?: $r['filename']), (string) $r['created_at'], (string) $r['filename'], (int) $r['id']]); }
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['podcast' => pc_podcast_row($pdo, $pid)];
}
function pc_link(PDO $pdo, array $d, bool $on): array
{
    $eid = safe_int($d['episode_id'] ?? 0); $type = (string) ($d['type'] ?? ''); $tid = safe_int($d['target_id'] ?? 0);
    if ($eid <= 0 || $tid <= 0 || !in_array($type, PC_LINK_TYPES, true)) { throw new LcndaBadInput(i18n_t('Donnée incorrecte.')); }
    if ($on) { $pdo->prepare('INSERT OR IGNORE INTO podcast_links(episode_id, target_type, target_id, target_title) VALUES(?,?,?,?)')->execute([$eid, $type, $tid, pc_txt($d['title'] ?? '', 200)]); }
    else { $pdo->prepare('DELETE FROM podcast_links WHERE episode_id=? AND target_type=? AND target_id=?')->execute([$eid, $type, $tid]); }
    return pc_episode($pdo, $eid);
}
function pc_podcast_patch(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $p = is_array($d['patch'] ?? null) ? $d['patch'] : [];
    $sets = []; $args = [];
    if (array_key_exists('speed', $p)) { $sets[] = 'speed=?'; $args[] = max(0, min(3, (float) $p['speed'])); }
    if (array_key_exists('no_refresh', $p)) { $sets[] = 'no_refresh=?'; $args[] = $p['no_refresh'] ? 1 : 0; }
    if (array_key_exists('dl_mode', $p) && in_array($p['dl_mode'], ['stream', 'new', 'pick'], true)) { $sets[] = 'dl_mode=?'; $args[] = $p['dl_mode']; }
    if (array_key_exists('folder', $p)) { $sets[] = 'folder=?'; $args[] = pc_folder_ok($pdo, pc_txt($p['folder'], 40)); }
    if (array_key_exists('title', $p) && pc_txt($p['title'], 300) !== '') { $sets[] = 'title=?'; $args[] = pc_txt($p['title'], 300); }
    if (array_key_exists('removed', $p)) { $sets[] = 'removed_at=?'; $args[] = $p['removed'] ? gmdate('Y-m-d H:i:s') : ''; }
    if ($sets) { $args[] = $id; $pdo->prepare('UPDATE podcasts SET ' . implode(',', $sets) . ' WHERE id=?')->execute($args); }
    if (!empty($p['seen'])) { $pdo->prepare('UPDATE podcast_episodes SET is_new=0 WHERE podcast_id=?')->execute([$id]); }
    return ['podcast' => pc_podcast_row($pdo, $id)];
}

/* ═════════ le guichet (api.php) ═════════ */
function podcasts_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'podcasts') {
            $op = scalar_text($_GET['op'] ?? 'library', 'op');
            if ($op === 'opml') {
                if (pc_kiosk()) { json_response(['error' => i18n_t('Mode consultation : pas d’export.')], 423); }
                header('Content-Type: text/x-opml; charset=utf-8'); header('Content-Disposition: attachment; filename="mes-podcasts.opml"'); header('Cache-Control: no-store');
                echo pc_opml_export($pdo); exit;
            }
            json_response(match ($op) {
                'library' => pc_library($pdo),
                'episodes' => pc_episodes($pdo, $_GET),
                'episode' => pc_episode($pdo, safe_int($_GET['id'] ?? 0)),
                'new' => pc_episodes($pdo, ['filter' => 'new', 'limit' => safe_int($_GET['limit'] ?? 8) ?: 8]),
                // en consultation : seulement ce qui est rattaché à un lieu (sa page se regarde) ; jamais une personne, une enquête, une œuvre
                'links' => pc_kiosk() && ($_GET['type'] ?? '') !== 'place' ? ['episodes' => []] : pc_links_for($pdo, (string) ($_GET['type'] ?? ''), safe_int($_GET['target_id'] ?? 0)),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        if ($isWrite && $action === 'podcasts_write') {
            pc_ensure($pdo);
            $op = scalar_text($payload['op'] ?? '', 'op');
            json_response(match ($op) {
                'add' => pc_add($pdo, $payload),
                'refresh' => pc_refresh($pdo, $payload),
                'folders' => pc_folders_save($pdo, $payload),
                'podcast' => pc_podcast_patch($pdo, $payload),
                'episode' => pc_episode_patch($pdo, $payload),
                'pos' => pc_pos($pdo, $payload),
                'download' => pc_download($pdo, $payload),
                'undownload' => pc_undownload($pdo, safe_int($payload['id'] ?? 0)),
                'purge' => pc_purge($pdo, $payload),
                'extras' => pc_extras($pdo, safe_int($payload['id'] ?? 0)),
                'opml_parse' => pc_opml_parse((string) ($payload['text'] ?? '')),
                'local_add' => pc_local_add($pdo, $payload),
                'link' => pc_link($pdo, $payload, true),
                'unlink' => pc_link($pdo, $payload, false),
                default => throw new LcndaBadInput('Opération inconnue.'),
            });
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (Throwable $e) {
        error_log('LCNDA podcasts : ' . $e->getMessage());
        json_response(['error' => $e->getMessage()], 500);
    }
}
