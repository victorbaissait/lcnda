<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🌐 Mon site web, version avancée — idées 14 à 26 (maquette docs/design/site-web-avance.html, groupes « Publier », « Qualité »,
 * « Travailler à plusieurs » ; interface : assets/js/heritage-site-web-avb.js ; essai : tests/test-site-avance-b.js).
 *  Réglages gardés avec le site : site.avb (website_avb_clean). Ce qui part dans le site exporté ou publié (website_avb_extend,
 *  appelé à la fin de website_build) :
 *   18 📱 site installable et hors ligne : manifest.webmanifest + sw.js (cache nommé d'après l'empreinte de l'export) — SEULEMENT
 *      dans le site exporté, jamais dans l'app (sa CSP ne change pas) ;
 *   20 Aa mode lecture du visiteur (gros texte, sans décor) ;
 *   21 🔎 moteurs : « ne pas indexer » au départ (balise noindex + robots.txt Disallow) ; « être trouvé » seulement si le
 *      propriétaire le choisit ; données schema.org (Person) des seules personnes DÉCÉDÉES qui paraissent (pages du site familial) ;
 *   22 🌍 traductions des pages écrites à la main (index.en.html…) avec un sélecteur de langue ;
 *   23 📊 mesure des visites : rien au départ ; un outil libre que le propriétaire héberge (adresse https donnée par lui), ajouté à
 *      la CSP des pages, et une phrase dans les mentions légales ;
 *   24 ✍️ livre d'or / contact : rien au départ ; un formulaire vers l'adresse choisie, ou un courriel préparé ; modération ;
 *   25 🤝 « Page écrite par … » ;
 *   26 🖥️ mode présentation (plein écran, page après page) dans le site exporté ; la télécommande du téléphone passe SEULEMENT
 *      par 🖧 Plusieurs ordinateurs de l'app (website_avb_remote), jamais par le site exporté.
 *  Et, sur le clic du propriétaire seulement (jamais invité ni consultation) :
 *   17 🔗 vérifier les liens extérieurs : côté serveur, adresses publiques seulement (privé, boucle, lien local refusés, revérifiés
 *      après chaque redirection, adresse figée), HEAD puis GET, délais, taille bornée, User-Agent qui dit ce que c'est, une fois chacun ;
 *   15 🌐 nom de domaine : la vérification du HTTPS ;
 *   19 📕 le site en livre (HTML prêt à imprimer : sommaire, numéros de page, index des noms).
 *  Le filtre des personnes cachées s'applique à tout : les traductions passent par website_html_body (blocs, images, noms retirés).
 */

const SITE_AVB_LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
const SITE_AVB_TR_TOTAL = 8000000;   // octets de toutes les traductions
const SITE_AVB_LINKS_MAX = 300;      // liens extérieurs vérifiés d'un coup
const SITE_AVB_LINK_BYTES = 65536;   // octets lus au plus d'une page vérifiée
const SITE_AVB_UA = 'LCNDA-verification-des-liens/1.0 (logiciel de genealogie installe chez soi ; un seul essai par lien, a la demande du proprietaire)';
const SITE_AVB_ENTRIES_MAX = 200;

/* ═════════ Les réglages (site.avb) ═════════ */
function website_avb_txt(mixed $x, int $n): string
{
    return mb_substr(trim((string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', ' ', is_scalar($x) ? (string) $x : '')), 0, $n);
}
/** une adresse https (sans identifiant, sans espace ni guillemet) ; '' sinon */
function website_avb_https(mixed $u): string
{
    $u = is_string($u) ? trim($u) : '';
    if ($u === '' || strlen($u) > 500 || preg_match('/[\s"\'<>\\\\`]/', $u)) { return ''; }
    $p = parse_url($u);
    if (!is_array($p) || strtolower((string) ($p['scheme'] ?? '')) !== 'https' || empty($p['host']) || isset($p['user']) || isset($p['pass'])) { return ''; }
    if (!preg_match('/^[a-z0-9.-]+$/i', (string) $p['host']) || !str_contains((string) $p['host'], '.')) { return ''; }
    return $u;
}
/** l'origine d'une adresse https (pour la CSP) */
function website_avb_origin(string $u): string
{
    $p = parse_url($u);
    return 'https://' . strtolower((string) ($p['host'] ?? '')) . (isset($p['port']) ? ':' . (int) $p['port'] : '');
}
/** un nom de domaine (famille-mazaud.fr, www.famille-mazaud.fr) ; '' sinon */
function website_avb_domain(mixed $h): string
{
    $h = strtolower(trim(is_string($h) ? $h : ''));
    $h = (string) preg_replace('#^https?://#', '', $h); $h = rtrim($h, '/');
    return preg_match('/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/', $h) ? $h : '';
}
function website_avb_clean(mixed $v, int &$removed = 0, array $slugs = []): array
{
    $v = is_array($v) ? $v : [];
    $known = $slugs ? array_flip($slugs) : null;
    $seo = is_array($v['seo'] ?? null) ? $v['seo'] : [];
    $st = is_array($v['stats'] ?? null) ? $v['stats'] : [];
    $c = is_array($v['contact'] ?? null) ? $v['contact'] : [];
    $pr = is_array($v['present'] ?? null) ? $v['present'] : [];
    $out = ['pwa' => !empty($v['pwa']), 'pwaName' => website_avb_txt($v['pwaName'] ?? '', 40), 'pwaColor' => website_color($v['pwaColor'] ?? '', '#7a2a2a'),
        'read' => !empty($v['read']),
        'seo' => ['findable' => !empty($seo['findable']), 'jsonld' => !empty($seo['jsonld'])],
        'stats' => ['on' => false, 'url' => website_avb_https($st['url'] ?? '')],
        'contact' => ['on' => !empty($c['on']), 'mode' => ($c['mode'] ?? '') === 'form' ? 'form' : 'mailto', 'email' => '', 'endpoint' => website_avb_https($c['endpoint'] ?? ''),
            'guestbook' => !empty($c['guestbook']), 'title' => website_avb_txt($c['title'] ?? '', 80), 'entries' => []],
        'present' => ['on' => !empty($pr['on']), 'delay' => max(4, min(120, (int) ($pr['delay'] ?? 12)))],
        'domain' => website_avb_domain($v['domain'] ?? ''),
        'tr' => ['langs' => [], 'pages' => []], 'authors' => []];
    $out['stats']['on'] = !empty($st['on']) && $out['stats']['url'] !== '';
    $mail = website_avb_txt($c['email'] ?? '', 200);
    $out['contact']['email'] = filter_var($mail, FILTER_VALIDATE_EMAIL) ? $mail : '';
    foreach (is_array($c['entries'] ?? null) ? array_slice(array_values($c['entries']), 0, SITE_AVB_ENTRIES_MAX) : [] as $e) {
        if (!is_array($e)) { $removed++; continue; }
        $t = website_avb_txt($e['text'] ?? '', 2000); if ($t === '') { continue; }
        $out['contact']['entries'][] = ['name' => website_avb_txt($e['name'] ?? '', 80), 'text' => $t, 'date' => is_string($e['date'] ?? null) && preg_match('/^\d{4}-\d\d-\d\d$/', $e['date']) ? $e['date'] : date_ici('Y-m-d')];
    }
    $tr = is_array($v['tr'] ?? null) ? $v['tr'] : [];
    foreach (is_array($tr['langs'] ?? null) ? array_slice($tr['langs'], 0, 8) : [] as $l) { if (is_string($l) && in_array($l, SITE_AVB_LANGS, true) && !in_array($l, $out['tr']['langs'], true)) { $out['tr']['langs'][] = $l; } }
    $total = 0;
    foreach (is_array($tr['pages'] ?? null) ? array_slice($tr['pages'], 0, 60, true) : [] as $slug => $byLang) {
        $slug = (string) $slug;
        if (!preg_match('/^[a-z0-9-]{1,80}$/', $slug) || ($known !== null && !isset($known[$slug])) || !is_array($byLang)) { continue; }
        foreach ($byLang as $l => $t) {
            if (!is_string($l) || !in_array($l, SITE_AVB_LANGS, true) || !is_array($t)) { continue; }
            $html = is_string($t['html'] ?? null) ? $t['html'] : '';
            if (trim($html) === '' || strlen($html) > SITE_HTML_MAX) { continue; }
            $total += strlen($html);
            if ($total > SITE_AVB_TR_TOTAL) { throw new LcndaBadInput('Les traductions sont trop lourdes (8 Mo en tout au plus).'); }
            $out['tr']['pages'][$slug][$l] = ['name' => website_avb_txt($t['name'] ?? '', 80), 'html' => website_defuse($html, $removed),
                'src' => is_string($t['src'] ?? null) && preg_match('/^[a-f0-9]{8,64}$/', $t['src']) ? $t['src'] : '', 'ai' => !empty($t['ai'])];
        }
    }
    foreach (is_array($v['authors'] ?? null) ? array_slice($v['authors'], 0, 60, true) : [] as $slug => $a) {
        $slug = (string) $slug;
        if (!preg_match('/^[a-z0-9-]{1,80}$/', $slug) || ($known !== null && !isset($known[$slug])) || !is_array($a)) { continue; }
        $n = website_avb_txt($a['name'] ?? '', 60); if ($n === '') { continue; }
        $out['authors'][$slug] = ['name' => $n, 'at' => is_string($a['at'] ?? null) && preg_match('/^\d{4}-\d\d-\d\d$/', $a['at']) ? $a['at'] : ''];
    }
    if (!$out['tr']['pages']) { $out['tr']['pages'] = new stdClass(); }
    if (!$out['authors']) { $out['authors'] = new stdClass(); }
    return $out;
}

/* ═════════ Les textes du site exporté (8 langues) ═════════ */
function website_avb_t(string $lang, string $k): string
{
    static $T = [
        'read' => ['Aa Lecture', 'Aa Reading', 'Aa Lectura', 'Aa Lesen', 'Aa Lettura', 'Aa Leitura', 'Aa Czytanie', 'Aa Lezen'],
        'readT' => ['Mode lecture : gros texte, sans décor', 'Reading mode: large text, no decoration', 'Modo lectura: texto grande, sin decoración', 'Lesemodus: große Schrift, ohne Dekor', 'Modalità lettura: testo grande, senza decori', 'Modo leitura: texto grande, sem decoração', 'Tryb czytania: duży tekst, bez ozdób', 'Leesmodus: grote tekst, zonder versiering'],
        'present' => ['🖥️ Présentation', '🖥️ Slideshow', '🖥️ Presentación', '🖥️ Präsentation', '🖥️ Presentazione', '🖥️ Apresentação', '🖥️ Prezentacja', '🖥️ Presentatie'],
        'pause' => ['Pause', 'Pause', 'Pausa', 'Pause', 'Pausa', 'Pausa', 'Pauza', 'Pauze'],
        'prev' => ['Précédente', 'Previous', 'Anterior', 'Zurück', 'Precedente', 'Anterior', 'Poprzednia', 'Vorige'],
        'next' => ['Suivante', 'Next', 'Siguiente', 'Weiter', 'Successiva', 'Seguinte', 'Następna', 'Volgende'],
        'close' => ['Fermer', 'Close', 'Cerrar', 'Schließen', 'Chiudi', 'Fechar', 'Zamknij', 'Sluiten'],
        'by' => ['Page écrite par', 'Page written by', 'Página escrita por', 'Seite geschrieben von', 'Pagina scritta da', 'Página escrita por', 'Stronę napisał(a)', 'Pagina geschreven door'],
        'lang' => ['Langue', 'Language', 'Idioma', 'Sprache', 'Lingua', 'Língua', 'Język', 'Taal'],
        'contact' => ['✍️ Livre d’or et contact', '✍️ Guestbook and contact', '✍️ Libro de visitas y contacto', '✍️ Gästebuch und Kontakt', '✍️ Libro degli ospiti e contatto', '✍️ Livro de visitas e contacto', '✍️ Księga gości i kontakt', '✍️ Gastenboek en contact'],
        'write' => ['Écrire un message', 'Write a message', 'Escribir un mensaje', 'Nachricht schreiben', 'Scrivi un messaggio', 'Escrever uma mensagem', 'Napisz wiadomość', 'Bericht schrijven'],
        'name' => ['Ton nom', 'Your name', 'Tu nombre', 'Dein Name', 'Il tuo nome', 'O teu nome', 'Twoje imię', 'Je naam'],
        'msg' => ['Ton message', 'Your message', 'Tu mensaje', 'Deine Nachricht', 'Il tuo messaggio', 'A tua mensagem', 'Twoja wiadomość', 'Je bericht'],
        'send' => ['Envoyer', 'Send', 'Enviar', 'Senden', 'Invia', 'Enviar', 'Wyślij', 'Versturen'],
        'mail' => ['✉️ Écrire par courriel', '✉️ Write by e-mail', '✉️ Escribir por correo', '✉️ Per E-Mail schreiben', '✉️ Scrivi per e-mail', '✉️ Escrever por e-mail', '✉️ Napisz e-mail', '✉️ Per e-mail schrijven'],
        'moder' => ['Les messages du livre d’or sont relus avant d’être affichés ici.', 'Guestbook messages are read before being shown here.', 'Los mensajes se revisan antes de mostrarse aquí.', 'Einträge werden vor der Veröffentlichung gelesen.', 'I messaggi vengono letti prima di essere pubblicati qui.', 'As mensagens são lidas antes de aparecerem aqui.', 'Wpisy są czytane przed publikacją.', 'Berichten worden gelezen voordat ze hier verschijnen.'],
        'book' => ['Le livre d’or', 'The guestbook', 'El libro de visitas', 'Das Gästebuch', 'Il libro degli ospiti', 'O livro de visitas', 'Księga gości', 'Het gastenboek'],
        'stats' => ['Les visites sont comptées par un outil libre de mesure, hébergé par l’auteur du site.', 'Visits are counted by a free (open-source) measurement tool hosted by the site’s author.', 'Las visitas se cuentan con una herramienta libre de medición, alojada por el autor del sitio.', 'Besuche werden mit einem freien Messwerkzeug gezählt, das der Autor der Website selbst betreibt.', 'Le visite sono contate da uno strumento libero di misurazione, ospitato dall’autore del sito.', 'As visitas são contadas por uma ferramenta livre de medição, alojada pelo autor do site.', 'Odwiedziny są liczone wolnym narzędziem pomiarowym, utrzymywanym przez autora witryny.', 'Bezoeken worden geteld met een vrij meethulpmiddel dat de auteur van de site zelf host.'], // rien de promis sur l'outil (cookies…) : c'est le propriétaire qui l'a choisi
        'notr' => ['pas encore traduite', 'not translated yet', 'aún no traducida', 'noch nicht übersetzt', 'non ancora tradotta', 'ainda não traduzida', 'jeszcze nie przetłumaczona', 'nog niet vertaald'],
    ];
    $i = array_search($lang, SITE_AVB_LANGS, true);
    return $T[$k][$i === false ? 0 : $i] ?? $T[$k][0] ?? $k;
}
function website_avb_lang_name(string $l): string
{
    return ['fr' => 'Français', 'en' => 'English', 'es' => 'Español', 'de' => 'Deutsch', 'it' => 'Italiano', 'pt' => 'Português', 'pl' => 'Polski', 'nl' => 'Nederlands'][$l] ?? strtoupper($l);
}
/** index.html → index.en.html ; contact.php → contact.en.php */
function website_avb_tr_file(string $file, string $lang): string
{
    return (string) preg_replace('/\.(html|php)$/', '.' . $lang . '.$1', $file);
}

/* ═════════ Petits outils d'injection dans le HTML ═════════ */
function website_avb_in_head(string $html, string $s): string
{
    $i = stripos($html, '</head>');
    return $i === false ? $html : substr($html, 0, $i) . $s . substr($html, $i);
}
function website_avb_body_end(string $html, string $s): string
{
    $i = strripos($html, '</body>');
    return $i === false ? $html : substr($html, 0, $i) . $s . substr($html, $i);
}
function website_avb_body_start(string $html, string $s): string
{
    return preg_match('#<body\b[^>]*>#i', $html, $m, PREG_OFFSET_CAPTURE) ? substr($html, 0, $m[0][1] + strlen($m[0][0])) . $s . substr($html, $m[0][1] + strlen($m[0][0])) : $html;
}
function website_avb_is_page(string $path, string $bytes): bool
{
    return (bool) preg_match('/\.(html|php)$/i', $path) && !preg_match('#^(images/|medias/)#i', $path) && stripos($bytes, '</head>') !== false;
}

/* ═════════ 22 25 23 24 26 20 18 21 : ce qui part dans le site ═════════ */
function website_avb_extend(PDO $pdo, array $site, array &$files, array &$sum, callable $img, string $mode): void
{
    if ($mode === 'inline') { return; } // l'aperçu dans l'app et la page seule : rien de tout cela
    $slugs = array_column($site['pages'], 'slug');
    $_r = 0; $v = website_avb_clean($site['avb'] ?? [], $_r, $slugs);
    $main = in_array($site['settings']['lang'] ?? 'fr', SITE_AVB_LANGS, true) ? (string) $site['settings']['lang'] : 'fr';
    $S = ['tr' => 0, 'untranslated' => 0, 'langs' => $v['tr']['langs'], 'pwa' => false, 'noindex' => !$v['seo']['findable'], 'jsonld' => $v['seo']['findable'] && $v['seo']['jsonld'],
        'stats' => $v['stats']['on'], 'contact' => $v['contact']['on'], 'present' => $v['present']['on'], 'read' => $v['read'], 'authors' => 0, 'files' => []];
    $check = $mode === 'check';
    $add = static function (string $path, string $bytes) use (&$files, &$S, $check): void { $files[$path] = $check ? '' : $bytes; $S['files'][] = $path; };
    $groups = []; // fichier d'origine → [langue => fichier]
    // ── 22 🌍 les traductions des pages écrites à la main ──
    $trLangs = array_values(array_filter($v['tr']['langs'], static fn($l) => $l !== $main));
    foreach ($site['pages'] as $i => $p) {
        $file = website_page_file($p, $i);
        if (!isset($files[$file]) || !$trLangs) { continue; }
        $have = is_array($v['tr']['pages']) ? ($v['tr']['pages'][$p['slug']] ?? []) : [];
        $groups[$file] = [$main => $file];
        foreach ($trLangs as $l) {
            if (!isset($have[$l])) { $S['untranslated']++; continue; }
            $t = $have[$l]; $tf = website_avb_tr_file($file, $l);
            if (isset($files[$tf])) { continue; }
            $groups[$file][$l] = $tf; $S['tr']++;
            if ($check) { $add($tf, ''); continue; }
            $site2 = $site; $site2['settings']['lang'] = $l; $site2['pages'][$i]['html'] = $t['html'];
            if ($t['name'] !== '') { $site2['pages'][$i]['name'] = $t['name']; $site2['pages'][$i]['title'] = ''; }
            $isLive = false;
            [$body] = website_html_body($pdo, $site2, $t['html'], $p['slug'], $img, $mode, null, static function () use (&$isLive) { $isLive = true; });
            if (function_exists('website_avA_is_locked') && website_avA_is_locked($site, $i)) { $body = website_avA_lock($body, $l, $site['avA'], $mode, $files, $sum); } // 🔒 la traduction d'une page protégée l'est aussi
            $x = ['slider' => website_has_slider($body)];
            foreach (['css', 'js'] as $kind) { foreach (website_page_assets($site, $p['slug'], $kind) as $f) { $x[$kind][$f['path']] = (string) ($files[$f['path']] ?? ''); } }
            $add($tf, website_document($site2, $i, $body, null, null, 'export', $isLive, $x));
            if ($isLive && !isset($files['js/carte-lcnda.js'])) { $files['js/carte-lcnda.js'] = website_live_map_js(); }
            if (website_has_course($body) && !isset($files['js/course-lcnda.js'])) { $files['js/course-lcnda.js'] = website_course_js(); }
            if ($x['slider'] && !isset($files['js/diaporama-lcnda.js'])) { $files['js/diaporama-lcnda.js'] = website_slider_js(); }
        }
    }
    if ($check) { $sum['avb'] = $S; return; }
    foreach ($groups as $orig => $g) {
        if (count($g) < 2) { continue; }
        foreach ($g as $lang => $f) {
            $nav = '<nav class="lc-avb-langs" aria-label="' . website_e(website_avb_t($lang, 'lang')) . '">';
            foreach (array_merge([$main], $trLangs) as $l) {
                if (isset($g[$l])) { $nav .= $l === $lang ? '<b lang="' . $l . '">' . website_e(website_avb_lang_name($l)) . '</b>' : '<a href="' . website_e($g[$l]) . '" hreflang="' . $l . '" lang="' . $l . '">' . website_e(website_avb_lang_name($l)) . '</a>'; }
            }
            $nav .= '</nav>';
            $alt = ''; foreach ($g as $l => $ff) { if ($l !== $lang) { $alt .= '<link rel="alternate" hreflang="' . $l . '" href="' . website_e($ff) . "\">\n"; } }
            $files[$f] = website_avb_body_start(website_avb_in_head($files[$f], $alt), $nav);
        }
    }
    // ── 25 🤝 « Page écrite par … » (le nom passe par le filtre des noms cachés) ──
    foreach ($site['pages'] as $i => $p) {
        $a = is_array($v['authors']) ? ($v['authors'][$p['slug']] ?? null) : null;
        if (!$a) { continue; }
        [$nm] = website_redact($pdo, $a['name']);
        $S['authors']++;
        $file = website_page_file($p, $i);
        foreach (array_merge([$main => $file], $groups[$file] ?? []) as $lang => $f) {
            if (isset($files[$f])) { $files[$f] = website_avb_body_end($files[$f], '<p class="lc-avb-auteur">✍️ ' . website_e(website_avb_t((string) $lang, 'by')) . ' ' . website_e($nm) . '</p>'); }
        }
    }
    // ── 24 ✍️ livre d'or et contact ──
    $contactFile = '';
    if ($v['contact']['on'] && ($v['contact']['email'] !== '' || ($v['contact']['mode'] === 'form' && $v['contact']['endpoint'] !== ''))) {
        $contactFile = isset($files['livre-d-or.html']) ? 'livre-d-or-lcnda.html' : 'livre-d-or.html';
        $L = $main; $c = $v['contact'];
        $title = $c['title'] !== '' ? $c['title'] : trim(str_replace('✍️', '', website_avb_t($L, 'contact')));
        $b = '<main class="lc-avb-contact"><h1>' . website_e($title) . '</h1>';
        if ($c['mode'] === 'form' && $c['endpoint'] !== '') {
            $b .= '<form method="post" action="' . website_e($c['endpoint']) . '" class="lc-avb-form"><h2>' . website_e(website_avb_t($L, 'write')) . '</h2>'
                . '<label>' . website_e(website_avb_t($L, 'name')) . '<input name="nom" maxlength="80" required autocomplete="name"></label>'
                . '<label>' . website_e(website_avb_t($L, 'msg')) . '<textarea name="message" rows="6" maxlength="4000" required></textarea></label>'
                . '<p class="lc-avb-hp" aria-hidden="true"><label>Ne pas remplir<input name="site_web" tabindex="-1" autocomplete="off"></label></p>'
                . '<button type="submit">' . website_e(website_avb_t($L, 'send')) . '</button></form>';
        }
        if ($c['email'] !== '') { $b .= '<p><a class="lc-avb-mail" href="mailto:' . website_e($c['email']) . '?subject=' . rawurlencode($site['settings']['title'] !== '' ? $site['settings']['title'] : $title) . '">' . website_e(website_avb_t($L, 'mail')) . '</a></p>'; }
        if ($c['guestbook']) {
            $b .= '<h2>' . website_e(website_avb_t($L, 'book')) . '</h2><p class="lc-avb-note">' . website_e(website_avb_t($L, 'moder')) . '</p><ul class="lc-avb-book">';
            foreach ($c['entries'] as $e) {
                [$tx] = website_redact($pdo, $e['text']); [$nm] = website_redact($pdo, $e['name']);
                $b .= '<li><blockquote>' . nl2br(website_e($tx)) . '</blockquote><p>— ' . website_e($nm) . ' · <time datetime="' . website_e($e['date']) . '">' . website_e(display_date($e['date'])) . '</time></p></li>';
            }
            $b .= '</ul>';
        }
        $b .= '</main>';
        $site2 = $site; $site2['pages'][] = ['id' => 'avb-contact', 'name' => $title, 'slug' => preg_replace('/\.html$/', '', $contactFile), 'ext' => 'html', 'html' => '', 'title' => '', 'desc' => ''];
        $files[$contactFile] = website_document($site2, count($site2['pages']) - 1, $b, null, null, 'export');
        $S['files'][] = $contactFile;
    }
    // ── les pages de premier niveau (pas celles du site familial dans des dossiers) : lien du livre d'or, mesure, scripts ──
    $pages = [];
    foreach ($files as $path => $bytes) { if (is_string($bytes) && website_avb_is_page((string) $path, $bytes)) { $pages[] = (string) $path; } }
    $hasLegal = false;
    foreach ($pages as $path) { if (preg_match('#(^|/)mentions-legales\.html$#', $path)) { $hasLegal = true; } }
    $order = array_values(array_filter(array_map(static fn($p, $i) => website_page_file($p, $i), $site['pages'], array_keys($site['pages'])), static fn($f) => isset($files[$f]) && str_ends_with($f, '.html')));
    $runtime = $v['read'] || $v['present']['on'] || $v['pwa'];
    foreach ($pages as $path) {
        $up = str_repeat('../', substr_count($path, '/'));
        $h = $files[$path];
        if (preg_match('#^lisez-moi\.html$#i', $path)) { // le mode d'emploi du .zip : seulement « ne pas indexer »
            if (!$v['seo']['findable'] && !preg_match('#<meta\s+name="robots"#i', $h)) { $files[$path] = website_avb_in_head($h, "<meta name=\"robots\" content=\"noindex, nofollow\">\n"); }
            continue;
        }
        $lang = preg_match('#<html\b[^>]*\blang="([a-z]{2})#i', $h, $mm) && in_array($mm[1], SITE_AVB_LANGS, true) ? $mm[1] : $main;
        if ($contactFile !== '' && $path !== $contactFile) { $h = website_avb_body_end($h, '<p class="lc-avb-pied"><a href="' . website_e($up . $contactFile) . '">' . website_e(website_avb_t($lang, 'contact')) . '</a></p>'); }
        // 23 📊 la mesure des visites : l'outil choisi, permis dans la CSP de la page, et dit
        if ($v['stats']['on']) {
            $o = website_avb_origin($v['stats']['url']);
            $h = (string) preg_replace_callback('#(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(")#i', static function ($m) use ($o) {
                $c = (string) preg_replace("#script-src 'self'#", "script-src 'self' " . $o, $m[2], 1);
                $c = (string) preg_replace("#connect-src 'self'#", "connect-src 'self' " . $o, $c, 1);
                return $m[1] . $c . $m[3];
            }, $h, 1);
            $h = website_avb_in_head($h, '<script src="' . website_e($v['stats']['url']) . '" defer data-lcnda-mesure></script>' . "\n");
            if (!$hasLegal) { $h = website_avb_body_end($h, '<p class="lc-avb-pied lc-avb-small">' . website_e(website_avb_t($lang, 'stats')) . '</p>'); }
        }
        // 21 🔎 ne pas indexer, sauf si le propriétaire a choisi d'être trouvé
        if (!$v['seo']['findable'] && !preg_match('#<meta\s+name="robots"#i', $h)) { $h = website_avb_in_head($h, "<meta name=\"robots\" content=\"noindex, nofollow\">\n"); }
        // 20 Aa lecture · 26 🖥️ présentation · 18 📱 hors ligne : un seul petit script, des réglages en data-
        if ($runtime) {
            $attrs = ' data-lang="' . $lang . '"' . ($v['read'] ? ' data-read="' . website_e(website_avb_t($lang, 'read')) . '" data-read-title="' . website_e(website_avb_t($lang, 'readT')) . '"' : '')
                . ($v['present']['on'] && $up === '' ? ' data-present="' . website_e(implode('|', $order)) . '" data-delay="' . $v['present']['delay'] . '" data-label-present="' . website_e(website_avb_t($lang, 'present')) . '" data-label-pause="' . website_e(website_avb_t($lang, 'pause')) . '" data-label-prev="' . website_e(website_avb_t($lang, 'prev')) . '" data-label-next="' . website_e(website_avb_t($lang, 'next')) . '" data-label-close="' . website_e(website_avb_t($lang, 'close')) . '"' : '')
                . ($v['pwa'] ? ' data-sw="' . website_e($up . 'sw.js') . '"' : '');
            $h = website_avb_in_head($h, '<link rel="stylesheet" href="' . website_e($up . 'css/site-plus-lcnda.css') . "\">\n" . ($v['pwa'] ? '<link rel="manifest" href="' . website_e($up . 'manifest.webmanifest') . "\">\n<meta name=\"theme-color\" content=\"" . website_e($v['pwaColor']) . "\">\n" : '')
                . '<script src="' . website_e($up . 'js/site-plus-lcnda.js') . '" defer' . $attrs . "></script>\n");
        }
        if (preg_match('#(^|/)mentions-legales\.html$#', $path) && $v['stats']['on']) {
            $h = (string) preg_replace('#<p>[^<]*(ne mesure pas les visites|does not track visits|no mide las visitas|keine Besuchsmessung|nessuna misurazione delle visite|nem mede as visitas|bez liczenia odwiedzin|geen bezoekersmeting)[^<]*</p>#u', '<p>' . website_e(website_avb_t($lang, 'stats')) . '</p>', $h);
            if (!str_contains($h, website_avb_t($lang, 'stats'))) { $h = website_avb_body_end($h, '<p>' . website_e(website_avb_t($lang, 'stats')) . '</p>'); }
        }
        $files[$path] = $h;
    }
    if ($runtime || $contactFile !== '' || $S['authors'] || $groups || ($v['stats']['on'] && !$hasLegal)) {
        $files['css/site-plus-lcnda.css'] = (string) @file_get_contents(APP_ROOT . '/assets/css/site-avance-visiteur.css');
        if (!$runtime) { foreach ($pages as $path) { if (preg_match('#^lisez-moi\.html$#i', $path)) { continue; } $files[$path] = website_avb_in_head($files[$path], '<link rel="stylesheet" href="' . website_e(str_repeat('../', substr_count($path, '/')) . 'css/site-plus-lcnda.css') . "\">\n"); } }
    }
    if ($runtime) { $files['js/site-plus-lcnda.js'] = (string) @file_get_contents(APP_ROOT . '/assets/js/site-avance-visiteur.js'); }
    // 21 robots.txt (le site familial complet a le sien, choisi dans sa fenêtre)
    if (!isset($files['robots.txt'])) { $files['robots.txt'] = $v['seo']['findable'] ? "User-agent: *\nAllow: /\n" : "# Ce site demande à ne pas être indexé par les moteurs de recherche.\nUser-agent: *\nDisallow: /\n"; }
    // 18 📱 installable et hors ligne : en dernier, l'empreinte de tout l'export nomme le cache
    if ($v['pwa']) {
        if (function_exists('website_avA_final')) { website_avA_final($files); } // ce qui est parti dans une page protégée n'entre pas dans la liste hors ligne
        $name = $v['pwaName'] !== '' ? $v['pwaName'] : (mb_substr(trim((string) $site['settings']['title']), 0, 40) ?: 'Notre famille');
        $files['icone-lcnda.svg'] = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="' . website_e($v['pwaColor']) . '"/><text x="256" y="340" font-size="280" text-anchor="middle" font-family="Georgia,serif" fill="#ffffff">' . website_e(mb_strtoupper(mb_substr($name, 0, 1))) . '</text></svg>';
        foreach ([192, 512] as $px) { $png = website_avb_icon_png($v['pwaColor'], $px); if ($png !== '') { $files["icone-lcnda-{$px}.png"] = $png; } }
        $icons = [['src' => 'icone-lcnda.svg', 'sizes' => 'any', 'type' => 'image/svg+xml']];
        foreach ([192, 512] as $px) { if (isset($files["icone-lcnda-{$px}.png"])) { $icons[] = ['src' => "icone-lcnda-{$px}.png", 'sizes' => "{$px}x{$px}", 'type' => 'image/png']; } }
        $files['manifest.webmanifest'] = json_encode(['name' => $name, 'short_name' => mb_substr($name, 0, 12), 'lang' => $main, 'start_url' => './', 'scope' => './', 'display' => 'standalone',
            'background_color' => '#ffffff', 'theme_color' => $v['pwaColor'], 'icons' => $icons], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
        $list = []; $bytes = 0;
        ksort($files);
        $h = hash_init('sha256');
        foreach ($files as $path => $b) {
            $path = (string) $path;
            if ($path === 'sw.js' || str_starts_with($path, 'LISEZ-MOI')) { continue; }
            hash_update($h, $path . "\0" . hash('sha256', (string) $b) . "\n");
            if (str_starts_with($path, 'medias/') || $bytes + strlen((string) $b) > 60000000) { continue; } // vidéos et sons : pas gardés d'avance (lus par morceaux, en ligne)
            $bytes += strlen((string) $b); $list[] = $path;
        }
        $ver = substr(hash_final($h), 0, 16);
        $sw = (string) @file_get_contents(APP_ROOT . '/assets/js/site-avance-sw.js');
        $files['sw.js'] = str_replace(['"__LCNDA_VERSION__"', '["__LCNDA_FILES__"]'], [json_encode($ver), json_encode(array_merge(['./'], $list), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)], $sw);
        $S['pwa'] = true; $S['pwa_version'] = $ver;
    }
    $sum['avb'] = $S;
}

/** une icône carrée unie (PNG) ; '' sans GD */
function website_avb_icon_png(string $hex, int $px): string
{
    if (!function_exists('imagecreatetruecolor')) { return ''; }
    $im = imagecreatetruecolor($px, $px);
    $c = imagecolorallocate($im, hexdec(substr($hex, 1, 2)), hexdec(substr($hex, 3, 2)), hexdec(substr($hex, 5, 2)));
    imagefill($im, 0, 0, $c);
    $w = imagecolorallocate($im, 255, 255, 255);
    $m = (int) round($px * .28); imagefilledrectangle($im, $m, $m, $px - $m, (int) ($m + $px * .06), $w); imagefilledrectangle($im, $m, $px - $m - (int) ($px * .06), $px - $m, $px - $m, $w);
    ob_start(); imagepng($im); $b = (string) ob_get_clean(); imagedestroy($im);
    return $b;
}

/** 21 schema.org Person : seulement si le propriétaire a choisi d'être trouvé, seulement une personne DÉCÉDÉE (qui paraît déjà) */
function website_avb_person_jsonld(array $site, array $p, array $ev, string $name): string
{
    $v = website_avb_clean($site['avb'] ?? []);
    if (!$v['seo']['findable'] || !$v['seo']['jsonld']) { return ''; }
    $dead = ($p['living_status'] ?? '') === 'deceased';
    foreach ($ev as $e) { if (in_array($e['tag'], ['DEAT', 'BURI', 'CREM'], true)) { $dead = true; } }
    if (!$dead || (int) ($p['is_private'] ?? 0) === 1) { return ''; }
    $o = ['@context' => 'https://schema.org', '@type' => 'Person', 'name' => $name];
    if (trim((string) ($p['first_name'] ?? '')) !== '') { $o['givenName'] = trim((string) $p['first_name']); }
    if (trim((string) ($p['last_name'] ?? '')) !== '') { $o['familyName'] = trim((string) $p['last_name']); }
    foreach ($ev as $e) {
        if (!isset($o['birthDate']) && in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true) && $e['y']) { $o['birthDate'] = (string) $e['y']; if ($e['p'] !== '') { $o['birthPlace'] = ['@type' => 'Place', 'name' => $e['p']]; } }
        if (!isset($o['deathDate']) && in_array($e['tag'], ['DEAT', 'BURI', 'CREM'], true) && $e['y']) { $o['deathDate'] = (string) $e['y']; if ($e['p'] !== '' && $e['tag'] === 'DEAT') { $o['deathPlace'] = ['@type' => 'Place', 'name' => $e['p']]; } }
    }
    return '<script type="application/ld+json">' . json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . '</script>';
}

/* ═════════ 17 🔗 vérifier les liens extérieurs (sur le clic du propriétaire) ═════════ */
/** « nom:port:ip » à figer, '' (adresse IP publique écrite en chiffres), ou null (refusée : privée, boucle, lien local, introuvable) */
function website_avb_resolve(string $url): ?string
{
    $tp = (int) getenv('LCNDA_SITE_LINKS_TEST_PORT');
    if (getenv('GENEALOGY_TEST') === '1' && $tp > 0) { // essais seulement : le faux site « site-public.test » sur CE port est tenu pour public
        $p = parse_url($url);
        if (strtolower((string) ($p['host'] ?? '')) === 'site-public.test' && (int) ($p['port'] ?? 0) === $tp) { return 'site-public.test:' . $tp . ':127.0.0.1'; }
    }
    return link_safe_resolve($url);
}
/** un lien essayé : HEAD, puis GET (début seulement) si le site refuse HEAD ; chaque redirection revérifiée → {code, ok, final, error} */
function website_avb_link_check(string $url, bool $verify = true): array
{
    $cur = $url;
    for ($hop = 0; $hop <= 5; $hop++) {
        $pin = website_avb_resolve($cur);
        if ($pin === null) { return ['code' => 0, 'ok' => false, 'final' => $cur, 'error' => $hop ? 'Redirection vers une adresse privée ou introuvable : refusée.' : 'Adresse privée, locale ou introuvable : pas essayée.', 'refused' => true]; }
        $code = 0; $loc = ''; $err = ''; $errno = 0;
        foreach (['HEAD', 'GET'] as $m) {
            $got = 0;
            $ch = curl_init($cur);
            curl_setopt_array($ch, ($pin !== '' ? [CURLOPT_RESOLVE => [$pin]] : []) + [CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROXY => '', CURLOPT_NOPROXY => '*',
                CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_TIMEOUT => 12, CURLOPT_USERAGENT => SITE_AVB_UA,
                CURLOPT_SSL_VERIFYPEER => $verify, CURLOPT_SSL_VERIFYHOST => $verify ? 2 : 0, CURLOPT_HTTPHEADER => ['Accept: text/html,*/*;q=0.8'],
                CURLOPT_NOBODY => $m === 'HEAD', CURLOPT_RETURNTRANSFER => false, CURLOPT_HEADER => false,
                CURLOPT_WRITEFUNCTION => static function ($c, $chunk) use (&$got) { $got += strlen($chunk); return $got > SITE_AVB_LINK_BYTES ? 0 : strlen($chunk); }]
                + ($m === 'GET' ? [CURLOPT_RANGE => '0-2047'] : []) + ($verify && function_exists('lcnda_curl_tls') ? lcnda_curl_tls() : []));
            curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $loc = (string) (curl_getinfo($ch, CURLINFO_REDIRECT_URL) ?: ''); $errno = curl_errno($ch);
            $err = $errno && $errno !== CURLE_WRITE_ERROR ? curl_strerror($errno) : '';
            unset($ch);
            if ($m === 'HEAD' && ($code === 0 || in_array($code, [400, 403, 404, 405, 406, 501], true)) && !in_array($errno, [6, 7, 28], true)) { continue; } // HEAD refusé : on lit le début avec GET
            break;
        }
        if (in_array($code, [301, 302, 303, 307, 308], true) && $loc !== '') { $cur = link_absolute_url($cur, $loc); continue; }
        $ok = ($code >= 200 && $code < 400) || $code === 416;
        return ['code' => $code, 'ok' => $ok, 'doubtful' => in_array($code, [401, 403, 429], true), 'final' => $cur, 'error' => $ok ? '' : $err, 'errno' => $errno, 'refused' => false];
    }
    return ['code' => 0, 'ok' => false, 'final' => $cur, 'error' => 'Trop de redirections.', 'refused' => false];
}
/** les liens extérieurs du site enregistré : adresse → pages où il est (une fois chacun) */
function website_avb_external_links(array $site): array
{
    $out = [];
    $scan = static function (string $html, string $where) use (&$out): void {
        if (!preg_match_all('#\s(?:href|src)\s*=\s*["\'](https?://[^"\'\s<>]{4,1000})["\']#i', $html, $m)) { return; }
        foreach ($m[1] as $u) { $u = html_entity_decode($u, ENT_QUOTES | ENT_HTML5, 'UTF-8'); $u = (string) preg_replace('/#.*$/', '', $u); if (!isset($out[$u]) && count($out) >= SITE_AVB_LINKS_MAX) { continue; } $out[$u][$where] = true; }
    };
    foreach ($site['pages'] as $p) { $scan((string) $p['html'], (string) $p['name']); }
    $v = website_avb_clean($site['avb'] ?? []);
    foreach (is_array($v['tr']['pages']) ? $v['tr']['pages'] : [] as $slug => $byLang) {
        $nm = $slug; foreach ($site['pages'] as $p) { if ($p['slug'] === $slug) { $nm = $p['name']; } }
        foreach ($byLang as $l => $t) { $scan($t['html'], $nm . ' (' . $l . ')'); }
    }
    foreach (is_array($site['files'] ?? null) ? $site['files'] : [] as $f) {
        if (!in_array($f['kind'], ['html', 'php', 'css'], true)) { continue; }
        $c = (string) $f['content'];
        if (preg_match_all('#url\(\s*["\']?(https?://[^"\')\s]+)#i', $c, $mm)) { $c .= ' href="' . implode('" href="', $mm[1]) . '"'; }
        $scan($c, (string) $f['path']);
    }
    return array_map(static fn($w) => array_keys($w), $out);
}

/* ═════════ 19 📕 le site en livre ═════════ */
function website_avb_book(PDO $pdo, array $row, array $site): array
{
    $b = website_build($pdo, $site, 'inline');
    $site = $b['site']; [$row['name']] = website_redact($pdo, (string) $row['name']); // titres et adresses sans le nom d'une personne cachée
    $chapters = [];
    foreach ($site['pages'] as $i => $p) {
        $doc = (string) ($b['files'][website_page_file($p, $i)] ?? '');
        if ($doc === '' || !preg_match('#<body\b[^>]*>(.*)</body>#is', $doc, $m)) { continue; }
        $body = (string) preg_replace(['#<script\b.*?</script>#is', '#<(iframe|object|embed|form|button|input|select|textarea|video|audio)\b.*?(</\1>|/?>)#is', '#\son[a-z]+\s*=\s*("[^"]*"|\'[^\']*\')#i'], '', $m[1]);
        $chapters[] = ['title' => $p['title'] !== '' ? $p['title'] : $p['name'], 'html' => $body, 'text' => trim(html_entity_decode(strip_tags($body), ENT_QUOTES | ENT_HTML5, 'UTF-8'))];
    }
    // l'index des noms : les personnes qui paraissent, là où leur nom est écrit
    $index = [];
    $ppl = function_exists('website_v5a_people') ? website_v5a_people($pdo) : ['open' => []];
    foreach ($ppl['open'] as $pp) {
        $nm = trim((string) $pp['first_name'] . ' ' . (string) $pp['last_name']); if (mb_strlen($nm) < 4) { continue; }
        $where = [];
        foreach ($chapters as $k => $c) { if (mb_stripos($c['text'], $nm) !== false || mb_stripos($c['text'], trim((string) $pp['last_name'] . ' ' . (string) $pp['first_name'])) !== false) { $where[] = $k; } }
        if ($where) { $index[mb_strtoupper((string) $pp['last_name']) . ' ' . $pp['first_name']] = ['name' => website_name($pp), 'ch' => $where]; }
    }
    uksort($index, static fn($a, $b) => fold_cmp((string) $a, (string) $b));
    $title = $site['settings']['title'] !== '' ? $site['settings']['title'] : (string) $row['name'];
    [$css] = website_redact($pdo, website_full_css($site));
    $toc = ''; $main = '';
    foreach ($chapters as $k => $c) {
        $toc .= '<li><a href="#ch' . ($k + 1) . '">' . website_e($c['title']) . '</a></li>';
        $main .= '<section class="lc-book-ch" id="ch' . ($k + 1) . '"><p class="lc-book-num">' . ($k + 1) . '</p>' . $c['html'] . '</section>';
    }
    $idx = '';
    foreach ($index as $e) { $idx .= '<li>' . website_e($e['name']) . ' — ' . implode(', ', array_map(static fn($k) => '<a href="#ch' . ($k + 1) . '">' . ($k + 1) . '</a>', $e['ch'])) . '</li>'; }
    $html = "<!doctype html>\n<html lang=\"" . website_e($site['settings']['lang']) . "\"><head><meta charset=\"utf-8\"><title>" . website_e($title) . "</title><style>" . str_ireplace('</style', '<\/style', $css)
        . "\n@page{size:A4;margin:20mm 18mm 22mm;@bottom-center{content:counter(page);font:11pt Georgia,serif}}@page :first{@bottom-center{content:none}}"
        . "body{max-width:none!important;margin:0!important;background:#fff!important;color:#111!important}.lc-book-cover{break-after:page;display:flex;flex-direction:column;justify-content:center;min-height:240mm;text-align:center}"
        . ".lc-book-cover h1{font-size:34pt;margin:0 0 12pt}.lc-book-toc{break-after:page}.lc-book-toc li a::after{content:leader('.') target-counter(attr(href),page)}.lc-book-toc a{color:inherit;text-decoration:none}"
        . ".lc-book-ch{break-before:page}.lc-book-num{font:700 11pt Georgia,serif;letter-spacing:.2em;color:#666}.lc-book-index{break-before:page;columns:2}img{max-width:100%;height:auto;break-inside:avoid}nav,.lc-avb-langs{display:none}</style></head><body>"
        . '<section class="lc-book-cover"><h1>' . website_e($title) . '</h1>' . ($site['settings']['desc'] !== '' ? '<p>' . website_e($site['settings']['desc']) . '</p>' : '') . '<p>' . website_e(date_ici('Y')) . '</p></section>'
        . '<section class="lc-book-toc"><h2>Sommaire</h2><ol>' . $toc . '</ol></section>' . $main
        . ($idx !== '' ? '<section class="lc-book-index" id="index-des-noms"><h2>Index des noms</h2><ul>' . $idx . '</ul></section>' : '') . '</body></html>';
    return ['html' => $html, 'title' => $title, 'chapters' => count($chapters), 'names' => count($index), 'index' => array_values($index)];
}

/* ═════════ 26 🖥️ la télécommande (téléphone relié par 🖧 Plusieurs ordinateurs) ═════════ */
function website_avb_remote_file(): string { return DATA_DIR . '/site-presentation.json'; }
function website_avb_remote_read(): array
{
    $j = is_file(website_avb_remote_file()) ? json_decode((string) @file_get_contents(website_avb_remote_file()), true) : null;
    return is_array($j) && (int) ($j['until'] ?? 0) > time() ? $j : [];
}
function website_avb_remote_write(?array $j): void
{
    if ($j === null) { @unlink(website_avb_remote_file()); return; }
    @file_put_contents(website_avb_remote_file(), json_encode($j), LOCK_EX); @chmod(website_avb_remote_file(), 0600);
}
/** POST website_present_remote {code, cmd} : SEULEMENT un appareil invité du réseau de la maison ; n'écrit rien dans la base */
function website_avb_remote(array $d): never
{
    if (!function_exists('lan_device') || !lan_device() || !empty(lan_device()['forged'])) {
        if (function_exists('kiosk_guard')) { kiosk_guard('website_present_remote', true); } // l'ordinateur principal en consultation : le refus habituel (423)
        json_response(['error' => 'La télécommande marche seulement depuis un téléphone relié par 🖧 Plusieurs ordinateurs.'], 403);
    }
    $j = website_avb_remote_read();
    if (!$j) { json_response(['error' => 'Aucune présentation en cours sur l’ordinateur.'], 404); }
    $cmd = (string) ($d['cmd'] ?? '');
    if (($j['tries'] ?? 0) >= 8) { website_avb_remote_write(null); json_response(['error' => 'Trop d’essais : relance la présentation sur l’ordinateur.'], 429); }
    if (!is_string($d['code'] ?? null) || !hash_equals((string) $j['code'], (string) $d['code'])) { $j['tries'] = ($j['tries'] ?? 0) + 1; website_avb_remote_write($j); json_response(['error' => 'Code incorrect.'], 403); }
    if (!in_array($cmd, ['next', 'prev', 'pause', 'play', 'hello'], true)) { json_response(['error' => 'Commande inconnue.'], 422); }
    $j['n'] = (int) ($j['n'] ?? 0) + 1; $j['cmds'] = array_slice(array_merge($j['cmds'] ?? [], [['n' => $j['n'], 'cmd' => $cmd]]), -20);
    website_avb_remote_write($j);
    json_response(['ok' => true, 'n' => $j['n']]);
}

/* ═════════ POST website_avb {op, …} (propriétaire seulement) ; GET website_avb_poll ═════════ */
function website_avb_owner_only(): void
{
    if (function_exists('lan_device') && lan_device()) { json_response(['error' => 'Appareil invité : lecture seule.'], 403); }
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { json_response(['error' => 'Mode consultation : rien ne part sur Internet.', 'kiosk' => true], 423); }
}
function website_avb_dispatch(PDO $pdo, string $action, bool $isWrite, array $q): never
{
    website_avb_owner_only();
    try {
        if ($action === 'website_avb_poll') { // GET : la télécommande, lue seulement
            $j = website_avb_remote_read(); $after = (int) ($q['after'] ?? 0);
            json_response(['on' => (bool) $j, 'n' => (int) ($j['n'] ?? 0), 'cmds' => array_values(array_filter($j['cmds'] ?? [], static fn($c) => (int) $c['n'] > $after))]);
        }
        if (!$isWrite) { json_response(['error' => 'Demande inconnue.'], 422); }
        $op = (string) ($q['op'] ?? '');
        switch ($op) {
            case 'links': {
                @set_time_limit(600);
                [, $site] = website_load($pdo, safe_int($q['id'] ?? 0));
                $links = website_avb_external_links($site); $out = [];
                foreach ($links as $u => $where) {
                    $r = preg_match('#^https?://#i', $u) ? website_avb_link_check($u) : ['code' => 0, 'ok' => false, 'error' => 'Adresse illisible.', 'refused' => true];
                    $out[] = ['url' => $u, 'pages' => $where, 'code' => $r['code'], 'ok' => $r['ok'], 'doubtful' => !empty($r['doubtful']), 'refused' => !empty($r['refused']), 'error' => $r['error'], 'final' => $r['final'] !== $u ? $r['final'] : ''];
                }
                json_response(['ok' => true, 'links' => $out, 'checked' => count($out)]);
            }
            case 'https': {
                $dom = website_avb_domain($q['domain'] ?? '');
                if ($dom === '') { throw new LcndaBadInput('Écris le nom de domaine, par exemple famille-mazaud.fr.'); }
                $r = website_avb_link_check('https://' . $dom . '/');
                if ($r['ok']) { json_response(['ok' => true, 'https' => true, 'code' => $r['code'], 'message' => 'HTTPS en place : le certificat est valable et le site répond.']); }
                $cert = in_array((int) ($r['errno'] ?? 0), [35, 51, 58, 60, 77, 83, 90, 91], true);
                json_response(['ok' => true, 'https' => false, 'code' => $r['code'], 'message' => !empty($r['refused']) ? 'Ce nom ne pointe pas (encore) vers une adresse publique : le changement chez le registraire peut prendre quelques heures.'
                    : ($cert ? 'Le site répond, mais son certificat HTTPS n’est pas (encore) valable : l’hébergeur le fabrique souvent dans l’heure qui suit.' : ($r['code'] ? 'Le site répond par une erreur ({c}).' : 'Pas de réponse en HTTPS pour l’instant.'))]); // {c} : le code, mis par l'écran (i18n)
            }
            case 'book': {
                [$row, $site] = website_load($pdo, safe_int($q['id'] ?? 0));
                json_response(['ok' => true] + website_avb_book($pdo, $row, $site));
            }
            case 'present_start': {
                $code = (string) random_int(100000, 999999);
                website_avb_remote_write(['code' => $code, 'until' => time() + 4 * 3600, 'n' => 0, 'cmds' => [], 'tries' => 0]);
                json_response(['ok' => true, 'code' => $code]);
            }
            case 'present_stop': website_avb_remote_write(null); json_response(['ok' => true]);
            default: throw new LcndaBadInput('Précise ce qu’il faut faire (vérifier les liens, le HTTPS, le livre, la présentation).');
        }
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 422); }
}
