<?php
declare(strict_types=1);

/**
 * 🌳 Mon site web → « Site familial complet » (ajouts v5a ; interface : assets/js/heritage-site-web-v5a.js). L'app fabrique
 * des fichiers (un .zip) ; elle ne met rien en ligne elle-même.
 *  138 une page par personne qui peut paraître + l'index des noms (A → Z) ;
 *  139 la recherche dans le site : un index JS fabriqué ici (rien n'est demandé à un serveur) ;
 *  140 sitemap.xml, robots.txt (dont « ne pas indexer »), favicon.svg, balises Open Graph ;
 *  141 🔒 verrou : le texte des pages de personnes, l'index des noms et l'index de recherche chiffrés (AES-256-GCM, clé tirée
 *      du mot de passe par PBKDF2-SHA-256) ; déchiffrés dans le navigateur (WebCrypto). Les photos et tes propres pages ne sont
 *      pas chiffrées (les portraits ne sont donc pas mis) ; le mot de passe n'est enregistré nulle part ;
 *  142 mentions légales : un modèle à remplir (ce n'est pas un conseil juridique) ;
 *  143 les pages fabriquées dans les langues de l'app (fr, en, es, de, it, pt, pl, nl) ;
 *  144 actualités + flux RSS ;
 *  145 QR code de l'adresse du site (dessiné ici d'après les cases envoyées par l'app).
 * RÈGLE : rien pour une personne vivante, confidentielle ou peut-être vivante : la règle du partage (gedcom_share_hidden, via
 * website_privacy) ET cl_hidden_people (si elle ne peut pas répondre : personne ne paraît) ; les événements confidentiels
 * jamais (private_events_shadow, et filtrés ici aussi). Cela vaut pour les pages, l'index des noms, la recherche, le sitemap,
 * le RSS et les balises Open Graph. Un nom complet de personne cachée écrit à la main (actualités, mentions) → « [nom retiré] ».
 */

const SITE_V5A_LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
const SITE_V5A_PEOPLE_MAX = 5000;   // pages de personnes (par langue)
const SITE_V5A_PAGES_MAX = 12000;   // toutes les pages fabriquées, toutes langues
const SITE_V5A_NEWS_MAX = 100;
const SITE_V5A_BYTES_MAX = 150000000; // le .zip fabriqué (sans compter tes médias déjà comptés par l'export)
const SITE_V5A_ITER = 210000;       // PBKDF2-SHA-256

/* ═════════ Réglages gardés avec le site (site.v5a) ═════════ */
function website_v5a_url(mixed $u): string
{
    $u = is_string($u) ? trim($u) : '';
    if ($u === '' || strlen($u) > 200 || !preg_match('#^https?://[a-z0-9.-]+(:\d{1,5})?(/[A-Za-z0-9._~%/-]*)?$#i', $u)) { return ''; }
    return rtrim($u, '/') . '/';
}
function website_v5a_clean(mixed $v, int &$removed = 0): array
{
    $v = is_array($v) ? $v : [];
    $txt = static fn($x, int $n) => mb_substr(trim(str_replace("\0", '', is_scalar($x) ? (string) $x : '')), 0, $n);
    $out = ['people' => !empty($v['people']), 'search' => !empty($v['search']), 'url' => website_v5a_url($v['url'] ?? ''), 'robots' => ($v['robots'] ?? '') === 'noindex' ? 'noindex' : 'index',
        'sitemap' => !empty($v['sitemap']), 'favicon' => !empty($v['favicon']), 'favColor' => website_color($v['favColor'] ?? '', '#7a2a2a'), 'og' => !empty($v['og']),
        'ogImage' => is_string($v['ogImage'] ?? null) && preg_match('#^[A-Za-z0-9._%\-/]{1,240}$#', $v['ogImage']) && !str_contains($v['ogImage'], '..') ? $v['ogImage'] : '',
        'lock' => !empty($v['lock']), 'rss' => !empty($v['rss']), 'qr' => !empty($v['qr']), 'portraits' => !array_key_exists('portraits', $v) || !empty($v['portraits'])];
    $l = is_array($v['legal'] ?? null) ? $v['legal'] : [];
    $out['legal'] = ['on' => !empty($l['on']), 'owner' => $txt($l['owner'] ?? '', 120), 'contact' => $txt($l['contact'] ?? '', 200), 'host' => $txt($l['host'] ?? '', 200), 'hostAddr' => $txt($l['hostAddr'] ?? '', 300), 'extra' => $txt($l['extra'] ?? '', 4000)];
    $langs = [];
    foreach (is_array($v['langs'] ?? null) ? array_slice($v['langs'], 0, 8) : [] as $x) { if (is_string($x) && in_array($x, SITE_V5A_LANGS, true)) { $langs[$x] = true; } }
    $out['langs'] = array_keys($langs);
    $news = []; $ids = [];
    foreach (is_array($v['news'] ?? null) ? array_slice(array_values($v['news']), 0, SITE_V5A_NEWS_MAX) : [] as $n) {
        if (!is_array($n)) { $removed++; continue; }
        $title = $txt($n['title'] ?? '', 160); $text = $txt($n['text'] ?? '', 6000);
        if ($title === '' && $text === '') { continue; }
        $date = is_string($n['date'] ?? null) && preg_match('/^\d{4}-\d\d-\d\d$/', $n['date']) ? $n['date'] : date('Y-m-d');
        $id = is_string($n['id'] ?? null) && preg_match('/^[a-z0-9-]{1,40}$/', $n['id']) && !isset($ids[$n['id']]) ? $n['id'] : 'n' . bin2hex(random_bytes(4));
        $ids[$id] = true;
        $news[] = ['id' => $id, 'date' => $date, 'title' => $title, 'text' => $text];
    }
    $out['news'] = $news;
    return $out;
}

/** l'export en cours (null : rien de v5a pour cette requête) */
function website_v5a_state(?array $set = null, bool $clear = false): ?array
{
    static $st = null;
    if ($clear) { $st = null; } elseif ($set !== null) { $st = $set; }
    return $st;
}

/* ═════════ Les textes des pages fabriquées, dans les langues de l'app ═════════ */
function website_v5a_t(string $lang, string $k): string
{
    static $T = [
        'home' => ['Accueil', 'Home', 'Inicio', 'Startseite', 'Home', 'Início', 'Strona główna', 'Home'],
        'names' => ['Index des noms', 'Index of names', 'Índice de nombres', 'Namensverzeichnis', 'Indice dei nomi', 'Índice de nomes', 'Indeks nazwisk', 'Namenregister'],
        'search' => ['Rechercher', 'Search', 'Buscar', 'Suchen', 'Cerca', 'Pesquisar', 'Szukaj', 'Zoeken'],
        'searchPh' => ['Un nom, un prénom, un lieu…', 'A surname, a first name, a place…', 'Un apellido, un nombre, un lugar…', 'Ein Name, ein Vorname, ein Ort…', 'Un cognome, un nome, un luogo…', 'Um apelido, um nome, um lugar…', 'Nazwisko, imię, miejsce…', 'Een achternaam, voornaam, plaats…'],
        'results' => ['résultats', 'results', 'resultados', 'Treffer', 'risultati', 'resultados', 'wyników', 'resultaten'],
        'none' => ['Aucun résultat.', 'No results.', 'Ningún resultado.', 'Keine Treffer.', 'Nessun risultato.', 'Nenhum resultado.', 'Brak wyników.', 'Geen resultaten.'],
        'news' => ['Actualités', 'News', 'Noticias', 'Neuigkeiten', 'Novità', 'Notícias', 'Aktualności', 'Nieuws'],
        'legal' => ['Mentions légales', 'Legal notice', 'Aviso legal', 'Impressum', 'Note legali', 'Aviso legal', 'Nota prawna', 'Colofon'],
        'parents' => ['Parents', 'Parents', 'Padres', 'Eltern', 'Genitori', 'Pais', 'Rodzice', 'Ouders'],
        'spouses' => ['Conjoints', 'Spouses', 'Cónyuges', 'Ehepartner', 'Coniugi', 'Cônjuges', 'Małżonkowie', 'Echtgenoten'],
        'children' => ['Enfants', 'Children', 'Hijos', 'Kinder', 'Figli', 'Filhos', 'Dzieci', 'Kinderen'],
        'events' => ['Sa vie', 'Life events', 'Su vida', 'Lebensdaten', 'La sua vita', 'A sua vida', 'Życie', 'Levensloop'],
        'occupation' => ['Métier', 'Occupation', 'Oficio', 'Beruf', 'Mestiere', 'Profissão', 'Zawód', 'Beroep'],
        'people' => ['personnes', 'people', 'personas', 'Personen', 'persone', 'pessoas', 'osób', 'personen'],
        'locked' => ['Page protégée par un mot de passe', 'Password-protected page', 'Página protegida con contraseña', 'Passwortgeschützte Seite', 'Pagina protetta da password', 'Página protegida por palavra-passe', 'Strona chroniona hasłem', 'Pagina beveiligd met wachtwoord'],
        'password' => ['Mot de passe', 'Password', 'Contraseña', 'Passwort', 'Password', 'Palavra-passe', 'Hasło', 'Wachtwoord'],
        'open' => ['Ouvrir', 'Open', 'Abrir', 'Öffnen', 'Apri', 'Abrir', 'Otwórz', 'Openen'],
        'bad' => ['Mot de passe incorrect.', 'Wrong password.', 'Contraseña incorrecta.', 'Falsches Passwort.', 'Password errata.', 'Palavra-passe errada.', 'Błędne hasło.', 'Onjuist wachtwoord.'],
        'nocrypto' => ['Ce navigateur ne peut pas ouvrir la page (il faut une adresse https:// ou le fichier ouvert sur l’ordinateur).', 'This browser cannot open the page (it needs an https:// address or the file opened on the computer).', 'Este navegador no puede abrir la página (hace falta una dirección https:// o el archivo abierto en el ordenador).', 'Dieser Browser kann die Seite nicht öffnen (nötig: eine https://-Adresse oder die Datei auf dem Computer).', 'Questo browser non può aprire la pagina (serve un indirizzo https:// o il file aperto sul computer).', 'Este navegador não consegue abrir a página (é preciso um endereço https:// ou o ficheiro aberto no computador).', 'Ta przeglądarka nie może otworzyć strony (potrzebny adres https:// lub plik otwarty na komputerze).', 'Deze browser kan de pagina niet openen (nodig: een https://-adres of het bestand op de computer).'],
        'noscript' => ['Il faut JavaScript pour ouvrir cette page.', 'JavaScript is needed to open this page.', 'Se necesita JavaScript para abrir esta página.', 'JavaScript wird benötigt.', 'Serve JavaScript per aprire questa pagina.', 'É preciso JavaScript para abrir esta página.', 'Do otwarcia strony potrzebny jest JavaScript.', 'JavaScript is nodig om deze pagina te openen.'],
        'phone' => ['Ce site sur un téléphone', 'This site on a phone', 'Este sitio en un teléfono', 'Diese Seite auf dem Handy', 'Questo sito sul telefono', 'Este site no telemóvel', 'Ta strona na telefonie', 'Deze site op een telefoon'],
        'rss' => ['Flux RSS', 'RSS feed', 'Canal RSS', 'RSS-Feed', 'Feed RSS', 'Feed RSS', 'Kanał RSS', 'RSS-feed'],
        'nonews' => ['Pas encore d’actualité.', 'No news yet.', 'Aún no hay noticias.', 'Noch keine Neuigkeiten.', 'Ancora nessuna novità.', 'Ainda sem notícias.', 'Brak aktualności.', 'Nog geen nieuws.'],
        'nobody' => ['Les personnes vivantes et les fiches confidentielles ne figurent pas sur ce site.', 'Living people and private records are not shown on this site.', 'Las personas vivas y las fichas confidenciales no figuran en este sitio.', 'Lebende Personen und vertrauliche Einträge erscheinen nicht auf dieser Seite.', 'Le persone viventi e le schede riservate non compaiono su questo sito.', 'As pessoas vivas e as fichas confidenciais não aparecem neste site.', 'Osoby żyjące i poufne wpisy nie są pokazywane na tej stronie.', 'Levende personen en vertrouwelijke gegevens staan niet op deze site.'],
        'owner' => ['Responsable de la publication', 'Publisher', 'Responsable de la publicación', 'Verantwortlich', 'Responsabile della pubblicazione', 'Responsável pela publicação', 'Wydawca', 'Verantwoordelijke uitgever'],
        'contact' => ['Contact', 'Contact', 'Contacto', 'Kontakt', 'Contatto', 'Contacto', 'Kontakt', 'Contact'],
        'host' => ['Hébergeur', 'Hosting provider', 'Alojamiento', 'Hosting', 'Hosting', 'Alojamento', 'Hosting', 'Hostingprovider'],
        'tofill' => ['[à compléter]', '[to be completed]', '[a completar]', '[zu ergänzen]', '[da completare]', '[a completar]', '[do uzupełnienia]', '[in te vullen]'],
        'privacy' => ['Vie privée', 'Privacy', 'Privacidad', 'Datenschutz', 'Privacy', 'Privacidade', 'Prywatność', 'Privacy'],
        'privacyTxt' => ['Ce site est fait de pages simples : il ne dépose aucun cookie et ne mesure pas les visites. Pour faire corriger ou retirer une information, écrire au contact ci-dessus.', 'This site is made of plain pages: it sets no cookies and does not track visits. To have information corrected or removed, write to the contact above.', 'Este sitio está hecho de páginas simples: no deja cookies ni mide las visitas. Para corregir o retirar una información, escribir al contacto indicado.', 'Diese Seite besteht aus einfachen Seiten: keine Cookies, keine Besuchsmessung. Für Korrekturen oder Löschungen bitte an den Kontakt oben schreiben.', 'Questo sito è fatto di pagine semplici: nessun cookie, nessuna misurazione delle visite. Per correggere o togliere un’informazione, scrivere al contatto indicato.', 'Este site é feito de páginas simples: não deixa cookies nem mede as visitas. Para corrigir ou retirar uma informação, escrever ao contacto acima.', 'Ta strona składa się z prostych stron: bez plików cookie i bez liczenia odwiedzin. Aby poprawić lub usunąć informację, napisz na kontakt powyżej.', 'Deze site bestaat uit eenvoudige pagina’s: geen cookies, geen bezoekersmeting. Voor correctie of verwijdering: schrijf naar het contact hierboven.'],
        'lang' => ['Langue', 'Language', 'Idioma', 'Sprache', 'Lingua', 'Língua', 'Język', 'Taal'],
    ];
    $i = array_search($lang, SITE_V5A_LANGS, true);
    return $T[$k][$i === false ? 0 : $i] ?? $T[$k][0] ?? $k;
}
/** le nom d'un type d'événement courant dans la langue de la page (sinon le nom de la base) */
function website_v5a_ev(string $lang, string $tag, string $label): string
{
    static $E = ['BIRT' => ['Naissance', 'Birth', 'Nacimiento', 'Geburt', 'Nascita', 'Nascimento', 'Urodzenie', 'Geboorte'], 'CHR' => ['Baptême', 'Baptism', 'Bautismo', 'Taufe', 'Battesimo', 'Batismo', 'Chrzest', 'Doop'],
        'BAPM' => ['Baptême', 'Baptism', 'Bautismo', 'Taufe', 'Battesimo', 'Batismo', 'Chrzest', 'Doop'], 'DEAT' => ['Décès', 'Death', 'Defunción', 'Tod', 'Morte', 'Óbito', 'Zgon', 'Overlijden'],
        'BURI' => ['Inhumation', 'Burial', 'Entierro', 'Beerdigung', 'Sepoltura', 'Enterro', 'Pochówek', 'Begrafenis'], 'MARR' => ['Mariage', 'Marriage', 'Matrimonio', 'Heirat', 'Matrimonio', 'Casamento', 'Ślub', 'Huwelijk'],
        'OCCU' => ['Métier', 'Occupation', 'Oficio', 'Beruf', 'Mestiere', 'Profissão', 'Zawód', 'Beroep'], 'RESI' => ['Domicile', 'Residence', 'Residencia', 'Wohnort', 'Residenza', 'Residência', 'Miejsce zamieszkania', 'Woonplaats'],
        'CENS' => ['Recensement', 'Census', 'Censo', 'Volkszählung', 'Censimento', 'Recenseamento', 'Spis', 'Volkstelling'], 'CREM' => ['Crémation', 'Cremation', 'Cremación', 'Einäscherung', 'Cremazione', 'Cremação', 'Kremacja', 'Crematie']];
    if ($lang === 'fr' || !isset($E[$tag])) { return $label !== '' ? $label : ($E[$tag][0] ?? 'Événement'); }
    $i = array_search($lang, SITE_V5A_LANGS, true);
    return $E[$tag][$i === false ? 0 : $i];
}

/* ═════════ Qui paraît : jamais un vivant, une fiche confidentielle, un peut-être vivant ═════════ */
/** [id => ligne] des personnes qui peuvent paraître (et le nombre de cachées) ; si une vérification ne répond pas : personne */
function website_v5a_people(PDO $pdo): array
{
    if (!function_exists('gedcom_share_hidden')) { return ['open' => [], 'hidden' => 0, 'failed' => true]; } // la règle du partage manque : personne (fail-closed)
    try { $pv = website_privacy($pdo); } catch (Throwable $_) { return ['open' => [], 'hidden' => 0, 'failed' => true]; }
    if (!empty($pv['failed'])) { return ['open' => [], 'hidden' => count($pv['persons']), 'failed' => true]; } // website_privacy n'a pas pu vérifier : personne (fail-closed)
    $ids = [];
    foreach ($pv['persons'] as $id => $_) { if (!isset($pv['hidden'][$id])) { $ids[] = (int) $id; } }
    try {
        if (!function_exists('cl_hidden_people')) { require_once __DIR__ . '/carte_libre.php'; }
        $cl = cl_hidden_people($pdo, $ids);
    } catch (Throwable $_) { return ['open' => [], 'hidden' => count($pv['persons']), 'failed' => true]; } // fail-closed
    $open = [];
    foreach ($ids as $id) { if (!isset($cl[$id])) { $open[$id] = $pv['persons'][$id]; } }
    return ['open' => $open, 'hidden' => count($pv['persons']) - count($open), 'failed' => false];
}
/** les noms complets écrits à la main à retirer : ceux de la règle du partage ET ceux des personnes que cl_hidden_people cache
 *  (sauf si une personne qui paraît porte le même nom) */
function website_v5a_forbidden(PDO $pdo, array $open): array
{
    $pv = website_privacy($pdo);
    $fold = static function (string $s): string { $s = mb_strtolower(trim((string) preg_replace('/\s+/u', ' ', $s))); $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s); return $t !== false && $t !== '' ? $t : $s; };
    $shown = [];
    foreach ($open as $p) { $shown[$fold($p['first_name'] . ' ' . $p['last_name'])] = true; $shown[$fold($p['last_name'] . ' ' . $p['first_name'])] = true; }
    $out = $pv['forbidden'];
    foreach ($pv['persons'] as $id => $p) {
        if (isset($open[$id]) || isset($pv['hidden'][$id])) { continue; }
        $first = trim((string) $p['first_name']); $last = trim((string) $p['last_name']);
        if ($first === '' || $last === '') { continue; }
        $one = trim(preg_split('/\s+/u', $first)[0] ?? '');
        foreach (array_unique([$first . ' ' . $last, $last . ' ' . $first, $one . ' ' . $last, $last . ' ' . $one]) as $full) {
            if (mb_strlen($full) >= 5 && !isset($shown[$fold($full)])) { $out[] = $full; }
        }
    }
    $out = array_values(array_unique($out));
    usort($out, static fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));
    return $out;
}
/** un texte écrit à la main : chaque nom de $names devient « [nom retiré] » */
function website_v5a_redact_names(array $names, string $s): string
{
    if ($s === '') { return $s; }
    foreach ($names as $name) {
        $re = '/(?<![\p{L}])' . implode('[\s\-]+', array_map(static fn($w) => preg_quote($w, '/'), preg_split('/\s+/u', (string) $name))) . '(?![\p{L}])/iu';
        $s = (string) preg_replace($re, SITE_REDACTED, $s);
    }
    return $s;
}
/** pendant un export v5a : les noms cachés (règle du partage + cl_hidden_people) retirés ; hors export, la règle du partage */
function website_v5a_redact(PDO $pdo, string $s): string
{
    $st = website_v5a_state();
    return isset($st['forbid']) ? website_v5a_redact_names($st['forbid'], $s) : website_redact($pdo, $s)[0];
}

/** les événements d'une personne qui paraît, sans événement confidentiel, un événement de couple seulement si l'autre paraît aussi */
function website_v5a_events(PDO $pdo, int $pid, array $open): array
{
    static $hasPriv = null;
    if ($hasPriv === null) { $hasPriv = in_array('is_private', array_column($pdo->query('PRAGMA main.table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true); }
    $s = $pdo->prepare("SELECT e.date_text, e.year, e.sort_date, e.id, t.label AS type_label, t.gedcom_tag, pl.name AS place, pl.county, f.partner1_id, f.partner2_id
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id LEFT JOIN families f ON f.id=e.family_id
        WHERE (e.person_id=? OR (e.family_id IS NOT NULL AND (f.partner1_id=? OR f.partner2_id=?)))" . ($hasPriv ? ' AND COALESCE(e.is_private,0)=0' : '') . "
        ORDER BY COALESCE(e.sort_date,''), COALESCE(e.year, 9999), e.id LIMIT 200");
    $s->execute([$pid, $pid, $pid]);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $e) {
        foreach ([(int) $e['partner1_id'], (int) $e['partner2_id']] as $other) { if ($other && $other !== $pid && !isset($open[$other])) { continue 2; } } // un événement de couple : l'autre doit paraître aussi
        $out[] = ['tag' => (string) $e['gedcom_tag'], 'label' => (string) ($e['type_label'] ?? ''), 'y' => $e['year'] !== null ? (int) $e['year'] : null, 'd' => trim(display_date(trim((string) $e['date_text']))), 'p' => implode(', ', array_values(array_filter([trim((string) $e['place']), trim((string) $e['county'])])))];
    }
    return $out;
}
/** parents, conjoints, enfants qui paraissent : [rôle => [ids]] */
function website_v5a_family(PDO $pdo, int $pid, array $open): array
{
    $r = ['parents' => [], 'spouses' => [], 'children' => []];
    $s = $pdo->prepare('SELECT f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=? ORDER BY fc.id LIMIT 2'); $s->execute([$pid]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $f) { foreach ([(int) $f['partner1_id'], (int) $f['partner2_id']] as $x) { if ($x && isset($open[$x])) { $r['parents'][$x] = true; } } }
    $s = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=? ORDER BY id LIMIT 20'); $s->execute([$pid, $pid]);
    $c = $pdo->prepare('SELECT child_id FROM family_children WHERE family_id=? ORDER BY id LIMIT 40');
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $f) {
        $o = (int) $f['partner1_id'] === $pid ? (int) $f['partner2_id'] : (int) $f['partner1_id'];
        if ($o && isset($open[$o])) { $r['spouses'][$o] = true; }
        $c->execute([(int) $f['id']]); foreach ($c->fetchAll(PDO::FETCH_COLUMN) as $k) { if (isset($open[(int) $k])) { $r['children'][(int) $k] = true; } }
    }
    return array_map('array_keys', $r);
}

/** une image de la base : seulement si toutes les personnes reliées à elle ou repérées dessus paraissent (règle du partage + cl_hidden_people) */
function website_v5a_media_ok(PDO $pdo, int $mid, array $open): bool
{
    if ($mid <= 0) { return false; }
    try {
        foreach (array_keys(website_media_people($pdo)[$mid] ?? []) as $who) { if (!isset($open[(int) $who])) { return false; } }
        return website_media_ok($pdo, $mid);
    } catch (Throwable $_) { return false; } // fail-closed
}
/** le portrait : seulement si toutes les personnes reliées à l'image ou repérées dessus paraissent aussi */
function website_v5a_portrait(PDO $pdo, array $p, array $open, callable $url): string
{
    $mid = (int) ($p['portrait_media_id'] ?? 0); if (!$mid) { return ''; }
    if (!website_v5a_media_ok($pdo, $mid, $open)) { return ''; }
    $s = $pdo->prepare('SELECT filename FROM media WHERE id=?'); $s->execute([$mid]); $f = (string) $s->fetchColumn();
    $u = $f !== '' ? $url($f) : '';
    return $u !== '' ? '<img class="lc-portrait" src="' . website_e($u) . '" alt="' . website_e(function_exists('website_media_alt') ? website_media_alt($pdo, $mid, website_name($p)) : website_name($p)) . '">' : '';
}

/* ═════════ 🔒 141 le verrou : chiffrer un morceau de HTML ═════════ */
function website_v5a_seal(string $plain, string $key): array
{
    $iv = random_bytes(12); $tag = '';
    $ct = openssl_encrypt($plain, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, '', 16);
    if ($ct === false) { throw new RuntimeException('Le chiffrement a échoué : rien n’a été fabriqué.'); }
    return ['v' => base64_encode($iv), 'c' => base64_encode($ct . $tag)];
}

/* ═════════ Les pages fabriquées ═════════ */
function website_v5a_esc(mixed $s): string { return website_e($s); }
/** le haut de chaque page fabriquée : titre, langue, CSP, styles du site, favicon, Open Graph, robots */
function website_v5a_doc(array $site, array $st, string $lang, string $file, string $title, string $desc, string $body, bool $locked, array $scripts = []): string
{
    $up = str_repeat('../', substr_count($file, '/'));
    $home = website_page_file($site['pages'][0], 0);
    $langDir = $lang === $st['main'] ? '' : $lang . '/';
    $rel = $langDir !== '' ? substr($file, strlen($langDir)) : $file; // le même fichier dans une autre langue
    $nav = '<nav class="lc5-nav"><a href="' . website_e($up . $home) . '">' . website_e(website_v5a_t($lang, 'home')) . '</a>';
    $inLang = str_repeat('../', substr_count($rel, '/'));
    if ($st['v']['people']) { $nav .= ' <a href="' . website_e($inLang . 'noms.html') . '">' . website_e(website_v5a_t($lang, 'names')) . '</a>'; }
    if ($st['v']['search'] && $st['v']['people']) { $nav .= ' <a href="' . website_e($inLang . 'recherche.html') . '">' . website_e(website_v5a_t($lang, 'search')) . '</a>'; }
    if ($st['v']['news']) { $nav .= ' <a href="' . website_e($inLang . 'actualites.html') . '">' . website_e(website_v5a_t($lang, 'news')) . '</a>'; }
    if ($st['v']['legal']['on']) { $nav .= ' <a href="' . website_e($inLang . 'mentions-legales.html') . '">' . website_e(website_v5a_t($lang, 'legal')) . '</a>'; }
    if (count($st['langs']) > 1) {
        $nav .= ' <span class="lc5-langs" aria-label="' . website_e(website_v5a_t($lang, 'lang')) . '">';
        foreach ($st['langs'] as $l) {
            $to = $up . ($l === $st['main'] ? '' : $l . '/') . $rel; // $up remonte déjà jusqu'à la racine du site
            $nav .= $l === $lang ? ' <b>' . website_e(strtoupper($l)) . '</b>' : ' <a href="' . website_e($to) . '" hreflang="' . website_e($l) . '" lang="' . website_e($l) . '">' . website_e(strtoupper($l)) . '</a>';
        }
        $nav .= '</span>';
    }
    $nav .= '</nav>';
    $head = "<!doctype html>\n<html lang=\"" . website_e($lang) . "\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
        . '<meta http-equiv="Content-Security-Policy" content="' . htmlspecialchars(website_csp('export'), ENT_COMPAT) . "\">\n<meta name=\"referrer\" content=\"strict-origin-when-cross-origin\">\n"
        . '<title>' . website_e($title) . "</title>\n" . ($desc !== '' ? '<meta name="description" content="' . website_e($desc) . "\">\n" : '')
        . '<link rel="stylesheet" href="' . website_e($up) . "css/style.css\">\n<link rel=\"stylesheet\" href=\"" . website_e($up) . "css/familial-lcnda.css\">\n"
        . website_v5a_meta($site, $st, $lang, $file, $locked ? website_v5a_t($lang, 'locked') : $title, $locked ? '' : $desc, $up, !$locked);
    $foot = '<footer class="lc5-foot"><p>' . website_e(website_v5a_t($lang, 'nobody')) . '</p>'
        . ($st['qr'] !== '' ? '<p class="lc5-qr"><img src="' . website_e($up) . 'qr-site.svg" width="120" height="120" alt="' . website_e(website_v5a_t($lang, 'phone')) . '"><span>' . website_e(website_v5a_t($lang, 'phone')) . '</span></p>' : '')
        . ($st['v']['rss'] && $st['rssOk'] && $st['v']['news'] ? '<p><a href="' . website_e($up) . 'rss.xml">' . website_e(website_v5a_t($lang, 'rss')) . '</a></p>' : '') . '</footer>';
    $js = '';
    foreach ($scripts as $s) { $js .= '<script src="' . website_e($up . $s) . "\" defer></script>\n"; }
    return $head . "</head>\n<body class=\"lc5\">\n<header class=\"lc5-head\"><p class=\"lc5-site\">" . website_e($st['siteTitle'] ?? '') . "</p>\n" . $nav . "</header>\n" . $body . "\n" . $foot . "\n" . $js . "</body>\n</html>\n";
}
/** 140 favicon, Open Graph, robots : pour les pages fabriquées et (via website_v5a_head) les pages du site */
function website_v5a_meta(array $site, array $st, string $lang, string $file, string $title, string $desc, string $up, bool $ogOn = true): string
{
    $v = $st['v']; $h = '';
    if ($v['favicon']) { $h .= '<link rel="icon" href="' . website_e($up) . "favicon.svg\" type=\"image/svg+xml\">\n"; }
    if ($v['robots'] === 'noindex') { $h .= "<meta name=\"robots\" content=\"noindex, nofollow\">\n"; }
    if ($v['og'] && $ogOn) {
        $loc = ['fr' => 'fr_FR', 'en' => 'en_GB', 'es' => 'es_ES', 'de' => 'de_DE', 'it' => 'it_IT', 'pt' => 'pt_PT', 'pl' => 'pl_PL', 'nl' => 'nl_NL'][$lang] ?? 'fr_FR';
        $h .= '<meta property="og:type" content="website">' . "\n" . '<meta property="og:title" content="' . website_e($title) . "\">\n" . ($desc !== '' ? '<meta property="og:description" content="' . website_e($desc) . "\">\n" : '')
            . (($st['siteTitle'] ?? '') !== '' ? '<meta property="og:site_name" content="' . website_e($st['siteTitle']) . "\">\n" : '') . '<meta property="og:locale" content="' . $loc . "\">\n";
        if ($v['url'] !== '') { $h .= '<meta property="og:url" content="' . website_e($v['url'] . $file) . "\">\n"; if ($st['ogImg'] !== '') { $h .= '<meta property="og:image" content="' . website_e($v['url'] . $st['ogImg']) . "\">\n"; } }
    } elseif ($v['og'] && !$ogOn) {
        $h .= '<meta property="og:title" content="' . website_e($title) . "\">\n";
    }
    return $h;
}
/** appelé par website_document : les balises en plus des pages du site (rien hors d'un export v5a) */
function website_v5a_head(array $site, int $idx): string
{
    $st = website_v5a_state(); if (!$st) { return ''; }
    $p = $site['pages'][$idx] ?? null; if (!$p) { return ''; }
    $title = $p['title'] !== '' ? $p['title'] : trim($p['name'] . (($st['siteTitle'] ?? '') !== '' ? ' — ' . $st['siteTitle'] : ''));
    $title = website_v5a_redact($st['pdo'], $title);
    $desc = website_v5a_redact($st['pdo'], $p['desc'] !== '' ? $p['desc'] : $site['settings']['desc']);
    return website_v5a_meta($site, $st, $st['main'], website_page_file($p, $idx), $title, $desc, '');
}

/** la feuille des pages fabriquées (bords nets, rien ne déborde à 390 px, thème sombre de l'appareil) */
function website_v5a_css(): string
{
    return ".lc5{max-width:1100px;margin:0 auto;padding:12px 16px;overflow-wrap:anywhere}.lc5 *{box-sizing:border-box}.lc5-head{border-bottom:2px solid currentColor;padding:8px 0 10px;margin-bottom:16px}.lc5-site{margin:0 0 6px;font-weight:700}"
        . ".lc5-nav{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center}.lc5-nav a{text-decoration:underline}.lc5-langs{display:inline-flex;gap:6px;flex-wrap:wrap}"
        . ".lc5-card{border:2px solid currentColor;border-radius:0;padding:12px;margin:0 0 14px;box-shadow:4px 4px 0 rgba(5,93,255,.55)}.lc5-card h2{margin-top:0}"
        . ".lc5-person{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}.lc5-person img.lc-portrait{max-width:180px;height:auto;border:2px solid currentColor}"
        . ".lc5-ev{list-style:none;padding:0;margin:0}.lc5-ev li{padding:4px 0;border-bottom:1px dotted currentColor}.lc5-ev b{display:inline-block;min-width:8em}"
        . ".lc5-letters{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.lc5-letters a{display:inline-block;min-width:2em;text-align:center;border:2px solid currentColor;padding:2px 6px}"
        . ".lc5-names{columns:3 16em;column-gap:24px;padding:0;list-style:none}.lc5-names li{break-inside:avoid;padding:2px 0}.lc5-names h2{break-after:avoid}"
        . ".lc5-form{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:0 0 12px}.lc5-form label{display:grid;gap:4px;flex:1 1 220px;min-width:0}.lc5-form input{width:100%;min-width:0;padding:8px;border:2px solid currentColor;border-radius:0;font:inherit}"
        . ".lc5-form button{padding:8px 14px;border:2px solid currentColor;border-radius:0;font:inherit;cursor:pointer;background:transparent;color:inherit}"
        . ".lc5-res{list-style:none;padding:0}.lc5-res li{padding:6px 0;border-bottom:1px dotted currentColor}.lc5-news article{border-left:4px solid currentColor;padding:4px 12px;margin:0 0 16px}.lc5-news time{font-size:.9em;opacity:.8}"
        . ".lc5-foot{border-top:2px solid currentColor;margin-top:24px;padding-top:10px;font-size:.9em}.lc5-qr{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.lc5-qr img{background:#fff;padding:4px;border:2px solid currentColor}"
        . ".lc5-err{color:#b00020;font-weight:700}@media (prefers-color-scheme:dark){.lc5-err{color:#ff8a80}}";
}

/** 🔒 le petit script du verrou (le nôtre, sans bibliothèque) : PBKDF2-SHA-256 → AES-GCM, dans le navigateur */
function website_v5a_lock_js(): string
{
    return <<<'JS'
(function(){"use strict";
function b64(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}
var cache=null;
function keyFor(pw,salt,iter){if(!window.crypto||!crypto.subtle)return Promise.reject(new Error("nocrypto"));if(cache&&cache.pw===pw)return Promise.resolve(cache.key);
return crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]).then(function(k){return crypto.subtle.deriveKey({name:"PBKDF2",salt:b64(salt),iterations:iter,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["decrypt"]);}).then(function(key){cache={pw:pw,key:key};return key;});}
function unseal(o,pw){var c=window.LCNDA_VERROU_CLE||{};return keyFor(pw,c.s,c.i).then(function(key){return crypto.subtle.decrypt({name:"AES-GCM",iv:b64(o.v)},key,b64(o.c));}).then(function(buf){return new TextDecoder().decode(buf);});}
function stored(){try{return sessionStorage.getItem("lcnda-verrou")||"";}catch(e){return "";}}
function keep(pw){try{sessionStorage.setItem("lcnda-verrou",pw);}catch(e){}}
function open(main,pw){var o={v:main.getAttribute("data-lc5-v"),c:main.getAttribute("data-lc5-c")};return unseal(o,pw).then(function(html){var doc=new DOMParser().parseFromString("<div>"+html+"</div>","text/html");doc.querySelectorAll("script,iframe,object,embed").forEach(function(x){x.remove();});
var box=doc.body.firstElementChild;main.replaceChildren.apply(main,Array.prototype.slice.call(box.childNodes).map(function(n){return document.adoptNode(n);}));main.removeAttribute("data-lc5-v");main.removeAttribute("data-lc5-c");keep(pw);document.dispatchEvent(new CustomEvent("lc5-open",{detail:{pw:pw}}));});}
window.LCNDA_VERROU={unseal:function(o){return unseal(o,stored());}};
document.addEventListener("DOMContentLoaded",function(){var main=document.querySelector("[data-lc5-c]");if(!main)return;var f=main.querySelector("form"),msg=main.querySelector(".lc5-err");
function bad(k){if(msg){msg.textContent=main.getAttribute(k==="nocrypto"?"data-lc5-nocrypto":"data-lc5-bad")||"";msg.hidden=false;}}
var pw=stored();if(pw)open(main,pw).catch(function(){try{sessionStorage.removeItem("lcnda-verrou");}catch(e){}});
if(f)f.addEventListener("submit",function(e){e.preventDefault();var v=f.querySelector("input[type=password]").value;open(main,v).catch(function(er){bad(er&&er.message);});});});})();
JS;
}
/** 139 le script de la recherche (le nôtre) : un index local, résultats écrits sans innerHTML */
function website_v5a_search_js(): string
{
    return <<<'JS'
(function(){"use strict";
function fold(s){return String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();}
function start(list){var f=document.getElementById("lc5-q"),out=document.getElementById("lc5-res"),info=document.getElementById("lc5-info");if(!f||!out)return;var input=f.querySelector("input");
function run(){var q=fold(input.value).trim().split(/\s+/).filter(Boolean);while(out.firstChild)out.removeChild(out.firstChild);if(!q.length){info.textContent="";return;}
var hits=list.filter(function(p){var t=p.f;return q.every(function(w){return t.indexOf(w)>=0;});}).slice(0,200);
info.textContent=hits.length?hits.length+" "+(f.getAttribute("data-results")||""):(f.getAttribute("data-none")||"");
hits.forEach(function(p){if(!/^personnes\/[a-z0-9-]+\.html$/.test(p.u))return;var li=document.createElement("li"),a=document.createElement("a");a.href=p.u;a.textContent=p.n;li.appendChild(a);if(p.y){li.appendChild(document.createTextNode(" "+p.y));}if(p.p){var s=document.createElement("small");s.textContent=" · "+p.p;li.appendChild(s);}out.appendChild(li);});}
f.addEventListener("submit",function(e){e.preventDefault();run();});input.addEventListener("input",run);var m=/[?&]q=([^&]*)/.exec(location.search);if(m){input.value=decodeURIComponent(m[1].replace(/\+/g," "));run();}}
function go(){var d=window.LCNDA_RECHERCHE;if(Array.isArray(d))return start(d);if(d&&d.c&&window.LCNDA_VERROU){window.LCNDA_VERROU.unseal(d).then(function(t){start(JSON.parse(t));}).catch(function(){});}}
document.addEventListener("lc5-open",go);document.addEventListener("DOMContentLoaded",function(){if(!document.querySelector("[data-lc5-c]"))go();});})();
JS;
}

/** 145 le QR code : dessiné ici d'après les cases (0/1) envoyées par l'app ; rien d'autre n'est accepté */
function website_v5a_qr_svg(mixed $rows): string
{
    if (!is_array($rows)) { return ''; }
    $n = count($rows); if ($n < 21 || $n > 177) { return ''; }
    $path = ''; $q = 2;
    foreach (array_values($rows) as $y => $r) {
        if (!is_string($r) || strlen($r) !== $n || !preg_match('/^[01]+$/', $r)) { return ''; }
        for ($x = 0; $x < $n; $x++) { if ($r[$x] === '1') { $path .= 'M' . ($x + $q) . ' ' . ($y + $q) . 'h1v1h-1z'; } }
    }
    $s = $n + 2 * $q;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' . $s . ' ' . $s . '" width="240" height="240" shape-rendering="crispEdges"><rect width="' . $s . '" height="' . $s . '" fill="#ffffff"/><path fill="#000000" d="' . $path . '"/></svg>';
}

/* ═════════ Fabriquer : appelé à la fin de website_build quand un export v5a est en cours ═════════ */
function website_v5a_extend(PDO $pdo, array $site, array &$files, array &$sum, callable $img, string $mode): void
{
    $st = website_v5a_state(); if (!$st) { return; }
    $v = $st['v']; $langs = $st['langs']; $main = $st['main']; $sealKey = $st['key'];
    $siteTitle = (string) ($st['siteTitle'] ?? ''); $tt = $siteTitle !== '' ? ' — ' . $siteTitle : '';
    $sum['v5a'] = ['people' => 0, 'hidden' => 0, 'pages' => 0, 'langs' => $langs, 'locked' => $sealKey !== '', 'sitemap' => false, 'rss' => false, 'robots' => $v['robots'], 'qr' => $st['qr'] !== '', 'news' => 0, 'notes' => []];
    $S = &$sum['v5a'];
    $files['css/familial-lcnda.css'] = website_v5a_css();
    $add = static function (string $path, string $content) use (&$files, &$S): void {
        if (isset($files[$path])) { throw new LcndaBadInput('Le fichier « ' . $path . ' » existe déjà dans ton site : renomme ta page ou ton fichier.'); }
        $files[$path] = $content; $S['pages']++;
        if ($S['pages'] > SITE_V5A_PAGES_MAX) { throw new LcndaBadInput('Trop de pages à fabriquer (' . SITE_V5A_PAGES_MAX . ' au plus) : moins de langues, ou sans les pages de personnes.'); }
    };
    $seal = static fn(string $html) => website_v5a_seal($html, $sealKey);
    $lockedMain = static function (string $lang, string $html) use ($seal): string {
        $x = $seal($html);
        return '<main class="lc5-card" data-lc5-v="' . $x['v'] . '" data-lc5-c="' . $x['c'] . '" data-lc5-bad="' . website_e(website_v5a_t($lang, 'bad')) . '" data-lc5-nocrypto="' . website_e(website_v5a_t($lang, 'nocrypto')) . '">'
            . '<h1>🔒 ' . website_e(website_v5a_t($lang, 'locked')) . '</h1><form class="lc5-form"><label>' . website_e(website_v5a_t($lang, 'password')) . '<input type="password" autocomplete="current-password" required></label><button type="submit">' . website_e(website_v5a_t($lang, 'open')) . '</button></form>'
            . '<p class="lc5-err" hidden></p><noscript><p>' . website_e(website_v5a_t($lang, 'noscript')) . '</p></noscript></main>';
    };
    $locked = $sealKey !== '';
    $sitemap = []; // fichiers publics (jamais une page protégée)
    foreach ($site['pages'] as $i => $p) { if (!function_exists('website_avA_is_locked') || !website_avA_is_locked($site, $i)) { $sitemap[] = website_page_file($p, $i); } } // une page verrouillée (✨) : jamais au sitemap
    $people = ['open' => [], 'hidden' => 0];
    // ── 138 les personnes ──
    if ($v['people']) {
        $people = $st['people'] ?? website_v5a_people($pdo);
        if (!empty($people['failed'])) { $S['notes'][] = 'La vérification des personnes vivantes n’a pas répondu : aucune page de personne.'; }
        if (count($people['open']) > SITE_V5A_PEOPLE_MAX) { throw new LcndaBadInput('Plus de ' . SITE_V5A_PEOPLE_MAX . ' personnes : le site serait trop gros (fais-en plusieurs, par branche).'); }
        $S['people'] = count($people['open']); $S['hidden'] = $people['hidden'];
        $open = $people['open'];
        $name = static fn(array $p) => website_name($p);
        $sortKey = static function (array $p): string { $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', mb_strtoupper(trim((string) $p['last_name'])) . ' ' . trim((string) $p['first_name'])); return strtoupper($t !== false ? $t : (string) $p['last_name']); };
        uasort($open, static fn($a, $b) => strcmp($sortKey($a), $sortKey($b)));
        // le nom de fichier : lisible, ou opaque si la page est protégée (le nom ne doit pas se lire dans l'adresse)
        $salt = $locked ? random_bytes(16) : '';
        $fileOf = [];
        $taken = [];
        foreach ($open as $id => $p) {
            $base = $locked ? 'f' . substr(hash_hmac('sha256', (string) $id, $salt), 0, 16) : website_slug(trim($p['first_name'] . ' ' . $p['last_name'])) . '-' . $id;
            while (isset($taken[$base])) { $base .= 'x'; }
            $taken[$base] = true; $fileOf[$id] = 'personnes/' . $base . '.html';
        }
        $portraits = $v['portraits'] && !$locked;
        $index = [];
        foreach ($langs as $lang) {
            $dir = $lang === $main ? '' : $lang . '/';
            foreach ($open as $id => $p) {
                $nm = $name($p); $yrs = website_years($p);
                $body = '<main class="lc5-card lc5-person"><h1>' . website_e($nm) . ($yrs !== '' ? ' <small>' . website_e($yrs) . '</small>' : '') . '</h1>';
                if ($portraits) { $body .= website_v5a_portrait($pdo, $p, $open, static fn($f) => ($u = $img($f)) !== '' ? '../' . ($dir !== '' ? '../' : '') . $u : ''); }
                $occ = trim((string) ($p['occupation'] ?? ''));
                if ($occ !== '') { $occ = website_v5a_redact($pdo, $occ); $body .= '<p><b>' . website_e(website_v5a_t($lang, 'occupation')) . ' :</b> ' . website_e($occ) . '</p>'; }
                $ev = website_v5a_events($pdo, (int) $id, $open);
                if ($ev) { $body .= '<h2>' . website_e(website_v5a_t($lang, 'events')) . '</h2><ul class="lc5-ev">'; foreach ($ev as $e) { $body .= '<li><b>' . website_e(website_v5a_ev($lang, $e['tag'], $e['label'])) . '</b> ' . website_e(trim($e['d'] . ($e['p'] !== '' ? ' · ' . $e['p'] : ''), ' ·')) . '</li>'; } $body .= '</ul>'; }
                foreach (website_v5a_family($pdo, (int) $id, $open) as $role => $list) {
                    if (!$list) { continue; }
                    $body .= '<h2>' . website_e(website_v5a_t($lang, $role)) . '</h2><ul>';
                    foreach ($list as $o) { $body .= '<li><a href="' . website_e(basename($fileOf[$o])) . '">' . website_e($name($open[$o])) . '</a> ' . website_e(website_years($open[$o])) . '</li>'; }
                    $body .= '</ul>';
                }
                $body .= '</main>';
                if (!$locked && function_exists('website_avb_person_jsonld')) { $body .= website_avb_person_jsonld($site, $p, $ev, $nm); } // 🔎 schema.org : décédés seulement, si le propriétaire a choisi d’être trouvé (lib/website_avance_b.php)
                $file = $dir . $fileOf[$id];
                if ($mode === 'check') { $S['pages']++; } else { $add($file, website_v5a_doc($site, $st, $lang, $file, $locked ? website_v5a_t($lang, 'locked') : $nm . $tt, $locked ? '' : trim($nm . ' ' . $yrs), $locked ? $lockedMain($lang, substr($body, strlen('<main class="lc5-card lc5-person">'), -strlen('</main>'))) : $body, $locked, $locked ? ['js/verrou-lcnda.js'] : [])); }
                if (!$locked && $lang === $main) { $sitemap[] = $fileOf[$id]; }
                if ($lang === $main) {
                    $bp = ''; foreach ($ev as $e) { if (in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true) && $e['p'] !== '') { $bp = $e['p']; break; } }
                    $index[] = ['n' => $nm, 'y' => $yrs, 'u' => $fileOf[$id], 'p' => $bp, 'f' => mb_strtolower((string) (@iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $nm . ' ' . $bp) ?: $nm . ' ' . $bp))];
                }
            }
            // l'index des noms, par lettre
            $letters = []; foreach ($open as $id => $p) { $L = substr($sortKey($p), 0, 1); $L = preg_match('/[A-Z]/', $L) ? $L : '#'; $letters[$L][] = $id; }
            $nb = '<h1>' . website_e(website_v5a_t($lang, 'names')) . '</h1><p>' . count($open) . ' ' . website_e(website_v5a_t($lang, 'people')) . '</p><p class="lc5-letters">';
            foreach (array_keys($letters) as $L) { $nb .= '<a href="#l-' . website_e($L === '#' ? 'x' : $L) . '">' . website_e($L) . '</a>'; }
            $nb .= '</p>';
            foreach ($letters as $L => $ids) { $nb .= '<h2 id="l-' . website_e($L === '#' ? 'x' : $L) . '">' . website_e($L) . '</h2><ul class="lc5-names">'; foreach ($ids as $id) { $nb .= '<li><a href="' . website_e($fileOf[$id]) . '">' . website_e($name($open[$id])) . '</a> ' . website_e(website_years($open[$id])) . '</li>'; } $nb .= '</ul>'; }
            $f = $dir . 'noms.html';
            if ($mode !== 'check') { $add($f, website_v5a_doc($site, $st, $lang, $f, $locked ? website_v5a_t($lang, 'locked') : website_v5a_t($lang, 'names') . $tt, '', $locked ? $lockedMain($lang, $nb) : '<main class="lc5-card">' . $nb . '</main>', $locked, $locked ? ['js/verrou-lcnda.js'] : [])); } else { $S['pages']++; }
            if (!$locked && $lang === $main) { $sitemap[] = 'noms.html'; }
            // ── 139 la recherche ──
            if ($v['search']) {
                $form = '<h1>' . website_e(website_v5a_t($lang, 'search')) . '</h1><form id="lc5-q" class="lc5-form" role="search" data-results="' . website_e(website_v5a_t($lang, 'results')) . '" data-none="' . website_e(website_v5a_t($lang, 'none')) . '"><label>' . website_e(website_v5a_t($lang, 'search')) . '<input type="search" name="q" autocomplete="off" placeholder="' . website_e(website_v5a_t($lang, 'searchPh')) . '"></label><button type="submit">' . website_e(website_v5a_t($lang, 'search')) . '</button></form><p id="lc5-info" aria-live="polite"></p><ul id="lc5-res" class="lc5-res"></ul>';
                $f = $dir . 'recherche.html';
                if ($mode !== 'check') { $add($f, website_v5a_doc($site, $st, $lang, $f, $locked ? website_v5a_t($lang, 'locked') : website_v5a_t($lang, 'search') . $tt, '', $locked ? $lockedMain($lang, $form) : '<main class="lc5-card">' . $form . '</main>', $locked, array_merge($locked ? ['js/verrou-lcnda.js'] : [], ['js/index-recherche-lcnda.js', 'js/recherche-lcnda.js']))); } else { $S['pages']++; }
                if (!$locked && $lang === $main) { $sitemap[] = 'recherche.html'; }
            }
        }
        if ($v['search'] && $mode !== 'check') {
            $json = json_encode($index, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE);
            $files['js/index-recherche-lcnda.js'] = 'window.LCNDA_RECHERCHE=' . ($locked ? json_encode($seal((string) $json), JSON_UNESCAPED_SLASHES) : $json) . ";\n";
            $files['js/recherche-lcnda.js'] = website_v5a_search_js();
        }
        if ($locked && $mode !== 'check') { $files['js/verrou-lcnda.js'] = 'window.LCNDA_VERROU_CLE=' . json_encode(['s' => base64_encode($st['salt']), 'i' => SITE_V5A_ITER]) . ";\n" . website_v5a_lock_js(); }
    }
    // ── 144 actualités ──
    if ($v['news']) {
        $news = $v['news']; usort($news, static fn($a, $b) => strcmp($b['date'], $a['date']));
        foreach ($news as &$n) { $n['title'] = website_v5a_redact($pdo, $n['title']); $n['text'] = website_v5a_redact($pdo, $n['text']); } unset($n);
        $S['news'] = count($news);
        foreach ($langs as $lang) {
            $dir = $lang === $main ? '' : $lang . '/';
            $b = '<main class="lc5-card lc5-news"><h1>' . website_e(website_v5a_t($lang, 'news')) . '</h1>';
            foreach ($news as $n) { $b .= '<article id="n-' . website_e($n['id']) . '"><h2>' . website_e($n['title']) . '</h2><time datetime="' . website_e($n['date']) . '">' . website_e($n['date']) . '</time>' . implode('', array_map(static fn($para) => '<p>' . nl2br(website_e($para)) . '</p>', preg_split('/\n\s*\n/', $n['text']) ?: [])) . '</article>'; }
            if (!$news) { $b .= '<p>' . website_e(website_v5a_t($lang, 'nonews')) . '</p>'; }
            $b .= '</main>';
            $f = $dir . 'actualites.html';
            if ($mode !== 'check') { $add($f, website_v5a_doc($site, $st, $lang, $f, website_v5a_t($lang, 'news') . $tt, '', $b, false)); } else { $S['pages']++; }
        }
        $sitemap[] = 'actualites.html';
        if ($v['rss']) {
            if ($v['url'] === '') { $S['notes'][] = 'Flux RSS : donne l’adresse du site (https://…) pour le fabriquer.'; }
            else {
                $x = static fn($s) => htmlspecialchars((string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', (string) $s), ENT_XML1 | ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); // XML : sans caractère de contrôle
                $rss = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<rss version=\"2.0\">\n<channel>\n<title>" . $x($siteTitle !== '' ? $siteTitle : website_v5a_t($main, 'news')) . "</title>\n<link>" . $x($v['url']) . "</link>\n<description>" . $x($site['settings']['desc'] !== '' ? website_v5a_redact($pdo, $site['settings']['desc']) : website_v5a_t($main, 'news')) . "</description>\n<language>" . $x($main) . "</language>\n";
                foreach (array_slice($news, 0, 50) as $n) { $ts = strtotime($n['date'] . ' 12:00:00 UTC') ?: time(); $rss .= "<item>\n<title>" . $x($n['title'] !== '' ? $n['title'] : $n['date']) . "</title>\n<link>" . $x($v['url'] . 'actualites.html#n-' . $n['id']) . "</link>\n<guid isPermaLink=\"false\">" . $x($n['id']) . "</guid>\n<pubDate>" . gmdate('D, d M Y H:i:s', $ts) . " +0000</pubDate>\n<description>" . $x(mb_substr($n['text'], 0, 1500)) . "</description>\n</item>\n"; }
                $rss .= "</channel>\n</rss>\n";
                if ($mode !== 'check') { $files['rss.xml'] = $rss; } $S['rss'] = true;
            }
        }
    }
    // ── 142 mentions légales (un modèle) ──
    if ($v['legal']['on']) {
        $L = $v['legal'];
        foreach ($langs as $lang) {
            $dir = $lang === $main ? '' : $lang . '/'; $fill = static fn($s) => $s !== '' ? website_e($s) : '<em>' . website_e(website_v5a_t($lang, 'tofill')) . '</em>';
            $extra = $L['extra'] !== '' ? website_v5a_redact($pdo, $L['extra']) : '';
            $b = "<!-- Modèle de mentions légales fabriqué par LCNDA : à compléter et à vérifier ; ce n’est pas un conseil juridique. -->\n<main class=\"lc5-card\"><h1>" . website_e(website_v5a_t($lang, 'legal')) . '</h1>'
                . '<h2>' . website_e(website_v5a_t($lang, 'owner')) . '</h2><p>' . $fill($L['owner']) . '</p><h2>' . website_e(website_v5a_t($lang, 'contact')) . '</h2><p>' . $fill($L['contact']) . '</p>'
                . '<h2>' . website_e(website_v5a_t($lang, 'host')) . '</h2><p>' . $fill($L['host']) . '<br>' . $fill($L['hostAddr']) . '</p>'
                . '<h2>' . website_e(website_v5a_t($lang, 'privacy')) . '</h2><p>' . website_e(website_v5a_t($lang, 'nobody')) . ' ' . website_e(website_v5a_t($lang, 'privacyTxt')) . '</p>'
                . ($extra !== '' ? implode('', array_map(static fn($para) => '<p>' . nl2br(website_e($para)) . '</p>', preg_split('/\n\s*\n/', $extra) ?: [])) : '') . '</main>';
            $f = $dir . 'mentions-legales.html';
            if ($mode !== 'check') { $add($f, website_v5a_doc($site, $st, $lang, $f, website_v5a_t($lang, 'legal') . $tt, '', $b, false)); } else { $S['pages']++; }
        }
        $sitemap[] = 'mentions-legales.html';
    }
    // ── 140 favicon, robots, sitemap ──
    if ($v['favicon']) {
        $t = trim($siteTitle !== '' ? $siteTitle : 'L');
        $letter = mb_strtoupper(mb_substr(preg_replace('/[^\p{L}\p{N}]/u', '', $t) ?: 'L', 0, 1));
        $files['favicon.svg'] = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="' . website_color($v['favColor'], '#7a2a2a') . '"/><text x="32" y="45" font-size="40" font-family="Georgia, serif" font-weight="700" text-anchor="middle" fill="#ffffff">' . htmlspecialchars($letter, ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</text></svg>' . "\n";
    }
    $files['robots.txt'] = $v['robots'] === 'noindex' ? "# Ce site demande à ne pas être indexé par les moteurs de recherche.\nUser-agent: *\nDisallow: /\n" : "User-agent: *\nAllow: /\n" . ($v['sitemap'] && $v['url'] !== '' ? 'Sitemap: ' . $v['url'] . "sitemap.xml\n" : '');
    if ($v['sitemap']) {
        if ($v['url'] === '') { $S['notes'][] = 'sitemap.xml : donne l’adresse du site (https://…) pour le fabriquer.'; }
        elseif ($v['robots'] === 'noindex') { $S['notes'][] = 'sitemap.xml : pas fabriqué, puisque le site demande à ne pas être indexé.'; }
        else {
            $x = static fn($s) => htmlspecialchars((string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', (string) $s), ENT_XML1 | ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); // XML : sans caractère de contrôle
            $sm = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n";
            foreach (array_values(array_unique($sitemap)) as $u) { if (str_ends_with($u, '.php') || str_ends_with($u, '.html')) { $sm .= '<url><loc>' . $x($v['url'] . ($u === 'index.html' ? '' : $u)) . "</loc></url>\n"; } }
            $sm .= "</urlset>\n";
            if ($mode !== 'check') { $files['sitemap.xml'] = $sm; } $S['sitemap'] = true;
        }
    }
    if ($st['qr'] !== '') { $files['qr-site.svg'] = $st['qr']; }
    $total = 0; foreach ($files as $fp => $c) { if (!str_starts_with((string) $fp, 'medias/')) { $total += strlen($c); } } // les vidéos et sons : déjà bornés par l'export (SITE_AV_TOTAL)
    if ($total > SITE_V5A_BYTES_MAX) { throw new LcndaBadInput('Le site fabriqué dépasserait ' . round(SITE_V5A_BYTES_MAX / 1000000) . ' Mo : moins de langues, ou sans les portraits.'); }
}

/* ═════════ POST website_v5a : {id, mode: 'check'|'zip', password?, qr_rows?} ═════════ */
function website_v5a_dispatch(PDO $pdo, array $q): never
{
    try {
        if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { json_response(['error' => 'Mode consultation : pas d’export.', 'kiosk' => true], 423); }
        if (function_exists('lan_device') && lan_device()) { json_response(['error' => 'Invité du réseau : lecture seulement.'], 403); }
        if (function_exists('private_events_shadow') && !private_events_shadow($pdo)) { json_response(['error' => 'Export impossible : les événements confidentiels n’ont pas pu être retirés. Réessaie dans un instant.'], 503); }
        @ini_set('memory_limit', '1024M'); @set_time_limit(600);
        [$row, $site] = website_load($pdo, safe_int($q['id'] ?? 0));
        $v = website_v5a_clean($site['v5a'] ?? []);
        $main = in_array($site['settings']['lang'], SITE_V5A_LANGS, true) ? $site['settings']['lang'] : (in_array(substr($site['settings']['lang'], 0, 2), SITE_V5A_LANGS, true) ? substr($site['settings']['lang'], 0, 2) : 'fr');
        $langs = array_values(array_unique(array_merge([$main], $v['langs'])));
        $mode = ($q['mode'] ?? '') === 'zip' ? 'export' : 'check';
        $key = ''; $salt = '';
        if ($v['lock'] && ($v['people'] || (function_exists('website_avA_has_locked') && website_avA_has_locked($site)))) { // ✨ aussi les pages écrites à la main qu'on a verrouillées
            $pw = is_string($q['password'] ?? null) ? $q['password'] : '';
            if ($mode === 'export') {
                if (mb_strlen($pw) < 8 || strlen($pw) > 200) { throw new LcndaBadInput('Le mot de passe du verrou : 8 caractères au moins.'); }
                if (!function_exists('openssl_encrypt')) { throw new LcndaBadInput('Le chiffrement n’est pas disponible avec ce PHP : décoche le verrou.'); }
                $salt = random_bytes(16); $key = hash_pbkdf2('sha256', $pw, $salt, SITE_V5A_ITER, 32, true);
            } else { $key = str_repeat("\0", 32); }
        }
        $qr = '';
        if ($v['qr']) {
            if ($v['url'] === '') { $qrNote = 'QR code : donne l’adresse du site (https://…).'; }
            elseif (strlen($v['url']) > 200) { $qrNote = 'QR code : l’adresse fait plus de 200 octets.'; }
            else { $qr = website_v5a_qr_svg($q['qr_rows'] ?? null); if ($qr === '' && $mode === 'export') { $qrNote = 'QR code : pas reçu de l’app.'; } }
        }
        $ogImg = '';
        // qui paraît (règle du partage + cl_hidden_people) : vérifié une fois ; si la vérification ne répond pas, rien n'est fabriqué
        $people = website_v5a_people($pdo);
        if (!empty($people['failed'])) { json_response(['error' => 'Export impossible : la vérification des personnes vivantes ou confidentielles n’a pas répondu. Rien n’a été fabriqué.'], 503); }
        $forbid = website_v5a_forbidden($pdo, $people['open']);
        $siteTitle = website_v5a_redact_names($forbid, (string) $site['settings']['title']);
        website_v5a_state(['v' => $v + ['news' => $v['news']], 'langs' => $langs, 'main' => $main, 'key' => $key, 'salt' => $salt, 'qr' => $qr, 'ogImg' => '', 'rssOk' => $v['url'] !== '', 'pdo' => $pdo,
            'people' => $people, 'forbid' => $forbid, 'siteTitle' => $siteTitle]);
        $st = website_v5a_state();
        $st['v']['news'] = $v['news']; // [] : pas de page d'actualités
        if ($v['og'] && $v['ogImage'] !== '' && $v['url'] !== '') {
            // l'image de partage : une image de la base sans personne cachée dessus, réduite comme les autres
            $m = website_media_by_file($pdo, $v['ogImage']);
            if ($m && website_v5a_media_ok($pdo, (int) $m['id'], $people['open'])) { $p = website_media_path((string) $m['filename']); $b = $p ? website_image_bytes($p, 1200) : null; if ($b) { $ogImg = 'images/partage.' . $b[1]; $st['ogBytes'] = $b[0]; } }
        }
        $st['ogImg'] = $ogImg; website_v5a_state($st);
        $b = website_build($pdo, $site, $mode);
        if (isset($st['ogBytes']) && $mode === 'export') { $b['files'][$ogImg] = $st['ogBytes']; }
        website_v5a_state(null, true);
        $sum = $b['summary']; if (isset($qrNote)) { $sum['v5a']['notes'][] = $qrNote; }
        if (!empty($sum['av_note'])) { $sum['v5a']['notes'][] = $sum['av_note']; } // 🎬 🎧 vidéos et sons partis avec leurs infos cachées (FFmpeg absent ou en échec)
        if ($mode === 'check') { json_response(['ok' => true, 'summary' => $sum, 'files' => array_keys($b['files'])]); }
        if (!class_exists('ZipArchive')) { json_response(['error' => 'Export impossible : l’extension PHP zip manque.'], 500); }
        $tmp = tempnam(sys_get_temp_dir(), 'site');
        $zip = new ZipArchive();
        if ($zip->open($tmp, ZipArchive::OVERWRITE) !== true) { throw new RuntimeException('Impossible de préparer le fichier.'); }
        foreach ($b['files'] as $path => $bytes) { $zip->addFromString($path, $bytes); }
        $zip->close();
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="' . website_slug($row['name']) . '-familial-' . date('Y-m-d') . '.zip"');
        website_av_headers($sum);
        header('Content-Length: ' . filesize($tmp));
        header('Cache-Control: no-store, private');
        header('X-Content-Type-Options: nosniff');
        readfile($tmp); @unlink($tmp);
        exit;
    } catch (LcndaBadInput $e) {
        website_v5a_state(null, true);
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        website_v5a_state(null, true);
        json_response(['error' => $e->getMessage()], 422);
    }
}
