<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🎨 Catalogue raisonné, en plus (maquette docs/design/catalogue-raisonne-plus.html, interface assets/js/heritage-catalogue-plus*.js).
 * Tout s'appuie sur le moteur des fiches (lib/art_engine.php : items, item_people, item_rows) ; rien n'est recopié.
 *   GET  api.php?action=catplus&op=person&person_id=N   👤 « Seulement cette personne » : ses œuvres et celles où elle paraît,
 *                                                       dans TOUS les catalogues, avec ses rôles (index « Lié à ») ;
 *        op=places&ids=1,2                              🗺 coordonnées des lieux (carte des œuvres, voyages) ;
 *        op=people&ids=1,2                              ⚖️ 👥 années de mort, « Mort pour la France », vivants (domaine public, réseau) ;
 *        op=artist&person_id=N                          👥 élèves trouvés à l'envers, 🗺 lieux de vie (événements datés et placés) ;
 *        op=biblio&person_id=N                          📚 bibliographie dans les styles des sources (lib/citation_styles.php) + RIS / BibTeX ;
 *        op=loans_due                                   📄 🔔 prêts dont le retour approche (ou est passé) ;
 *        op=quiz                                        🎲 les œuvres avec une image, pour le quiz (tous les catalogues) ;
 *        op=notes&person_id=N                           🔢 « sauté exprès », 🪞 « deux œuvres différentes » (réglages du catalogue) ;
 *   POST action=catplus_write op=notes                  les mêmes, enregistrés (table layout_prefs, clé « catplus:N »).
 * Mode consultation : ni personne vivante ou confidentielle, ni catalogue d'une telle personne ; tout en lecture seule (kiosk_guard).
 * 🔨 Ventes aux enchères : une sorte de fiche de plus du moteur (clé « auction »), déclarée par $GLOBALS['ART_EXTRA_TYPES'].
 */

$GLOBALS['ART_EXTRA_TYPES'] = (is_array($GLOBALS['ART_EXTRA_TYPES'] ?? null) ? $GLOBALS['ART_EXTRA_TYPES'] : [])
    + ['auction' => ['Vente aux enchères', 'Ventes aux enchères', '🔨', 'art', '', 'artist']];

function catplus_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** les personnes qu'on ne montre pas en mode consultation (vivantes, confidentielles) */
function catplus_hide_sql(string $alias = 'p'): string
{
    if (!catplus_kiosk()) { return ''; }
    return " AND COALESCE({$alias}.living_status,'')<>'living' AND COALESCE({$alias}.is_private,0)=0";
}

function catplus_ids(string $raw, int $max = 2000): array
{
    return array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', $raw)), static fn($v) => $v > 0))), 0, $max);
}

function catplus_name(array $r): string { return trim(((string) ($r['first_name'] ?? '')) . ' ' . mb_strtoupper((string) ($r['last_name'] ?? ''))); }

/** le rôle d'une personne dans une fiche, lisible : celui écrit dans la fiche, sinon d'après le champ */
function catplus_role(string $role, string $field): string
{
    if (trim($role) !== '') { return mb_substr(trim($role), 0, 60); }
    return match ($field) {
        'owner', 'provenance', 'casts' => 'propriétaire', 'exhibitions' => 'prêteur', 'dedicatee' => 'dédicataire', 'sitters' => 'modèle',
        'coauthors' => 'co-auteur', 'authors' => 'auteur', 'states' => 'restaurateur', 'curator' => 'commissaire', 'members' => 'membre du groupe',
        'loans' => 'emprunteur', 'credits' => 'crédit', default => $field !== '' ? $field : 'cité',
    };
}

/** 👤 les œuvres d'une personne et celles où elle paraît, dans tous les catalogues */
function catplus_person(PDO $pdo, int $pid): array
{
    art_ensure($pdo);
    $p = $pdo->prepare('SELECT id, first_name, last_name, gender, living_status, COALESCE(is_private,0) AS is_private FROM persons WHERE id=?'); $p->execute([$pid]);
    $person = $p->fetch(PDO::FETCH_ASSOC);
    if (!$person) { throw new LcndaBadInput('Personne introuvable : cette fiche n’existe pas, ou plus.'); }
    if (catplus_kiosk() && ($person['living_status'] === 'living' || (int) $person['is_private'] === 1)) { throw new LcndaBadInput('Cette personne n’est pas montrée en mode consultation.'); }
    $hide = catplus_hide_sql('a');
    $s = $pdo->prepare("SELECT i.*, a.first_name, a.last_name FROM items i JOIN persons a ON a.id=i.person_id
        WHERE i.type_key<>'profile' AND substr(i.type_key,1,8)<>'profile_' {$hide}
          AND (i.person_id=? OR i.id IN (SELECT item_id FROM item_people WHERE person_id=?))
        ORDER BY COALESCE(i.year, 9999), i.title COLLATE NOCASE LIMIT 3000");
    $s->execute([$pid, $pid]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    $ids = array_map(static fn($r) => (int) $r['id'], $rows);
    $roles = [];
    if ($ids) {
        $q = $pdo->query('SELECT item_id, role, field FROM item_people WHERE person_id=' . $pid . ' AND item_id IN (' . implode(',', $ids) . ') ORDER BY item_id, ord');
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { $roles[(int) $r['item_id']][] = catplus_role((string) $r['role'], (string) $r['field']); }
    }
    $items = []; $cats = [];
    foreach ($rows as $r) {
        $id = (int) $r['id']; $own = (int) $r['person_id'] === $pid;
        $rl = array_values(array_unique(array_merge($own ? ['artiste'] : [], $roles[$id] ?? [])));
        $items[] = art_row($r) + ['artist' => catplus_name($r), 'roles' => $rl];
        $cats[(int) $r['person_id']] = true;
    }
    $total = (int) $pdo->query("SELECT count(*) FROM items i JOIN persons a ON a.id=i.person_id WHERE i.type_key<>'profile' AND substr(i.type_key,1,8)<>'profile_'" . catplus_hide_sql('a'))->fetchColumn();
    $ppl = $ids ? art_people_of($pdo, $ids) : [];
    if (catplus_kiosk() && $ppl) { // en consultation : pas le nom d'une personne vivante ou confidentielle citée
        $hid = array_flip(array_map('intval', $pdo->query("SELECT id FROM persons WHERE living_status='living' OR COALESCE(is_private,0)=1")->fetchAll(PDO::FETCH_COLUMN)));
        $ppl = array_values(array_filter($ppl, static fn($x) => !isset($hid[(int) $x['person_id']])));
    }
    return ['person' => ['id' => $pid, 'name' => catplus_name($person), 'gender' => (string) $person['gender']], 'items' => $items, 'people' => $ppl,
        'links' => $ids ? art_links_of($pdo, $ids) : [], 'catalogues' => count($cats), 'total' => $total];
}

/** 🗺 les lieux : nom, pays, coordonnées */
function catplus_places(PDO $pdo, array $ids): array
{
    if (!$ids) { return ['places' => []]; }
    $out = [];
    foreach ($pdo->query('SELECT id, name, country, latitude, longitude FROM places WHERE id IN (' . implode(',', $ids) . ')')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $out[] = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'country' => (string) ($r['country'] ?? ''),
            'lat' => is_numeric($r['latitude']) ? (float) $r['latitude'] : null, 'lon' => is_numeric($r['longitude']) ? (float) $r['longitude'] : null];
    }
    return ['places' => $out];
}

/** ⚖️ 👥 des personnes : nom, année de mort, « Mort pour la France » (champ de la fiche, ou cause du décès), vivante */
function catplus_people(PDO $pdo, array $ids): array
{
    if (!$ids) { return ['people' => []]; }
    $in = implode(',', $ids);
    $cols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $mpfCol = in_array('mort_pour_la_france', $cols, true) ? "COALESCE(p.mort_pour_la_france,'')" : "''";
    $rows = $pdo->query("SELECT p.id, p.first_name, p.last_name, p.gender, p.living_status, COALESCE(p.is_private,0) AS is_private, {$mpfCol} AS mpf FROM persons p WHERE p.id IN ({$in})")->fetchAll(PDO::FETCH_ASSOC);
    $death = [];
    try {
        foreach ($pdo->query("SELECT e.person_id, MIN(e.year) AS y, MAX(COALESCE(e.cause,'')) AS cause FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ({$in}) AND t.gedcom_tag='DEAT' GROUP BY e.person_id")->fetchAll(PDO::FETCH_ASSOC) as $e) {
            $death[(int) $e['person_id']] = ['y' => $e['y'] !== null ? (int) $e['y'] : null, 'cause' => (string) $e['cause']];
        }
    } catch (Throwable $e) {}
    $out = [];
    foreach ($rows as $r) {
        $id = (int) $r['id']; $hidden = catplus_kiosk() && ($r['living_status'] === 'living' || (int) $r['is_private'] === 1);
        if ($hidden) { $out[] = ['id' => $id, 'hidden' => true]; continue; }
        $cause = $death[$id]['cause'] ?? '';
        $out[] = ['id' => $id, 'name' => catplus_name($r), 'gender' => (string) $r['gender'], 'living' => $r['living_status'] === 'living', 'death' => $death[$id]['y'] ?? null,
            'mpf' => in_array(mb_strtolower(trim((string) $r['mpf'])), ['yes', '1', 'oui'], true) || (bool) preg_match('/mort pour la france/iu', $cause)];
    }
    return ['people' => $out];
}

/** 👥 les élèves (leur fiche dit « Élève de : … ») et 🗺 les lieux de vie datés */
function catplus_artist(PDO $pdo, int $pid): array
{
    art_ensure($pdo);
    $hide = catplus_hide_sql('p');
    $s = $pdo->prepare("SELECT DISTINCT p.id, p.first_name, p.last_name, p.gender, i.data FROM item_people a JOIN items i ON i.id=a.item_id JOIN persons p ON p.id=i.person_id
        WHERE a.person_id=? AND a.field='training' AND i.type_key='profile' AND i.person_id<>? {$hide} LIMIT 200");
    $s->execute([$pid, $pid]);
    $students = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $d = json_decode((string) $r['data'], true) ?: []; $yrs = '';
        foreach (is_array($d['training'] ?? null) ? $d['training'] : [] as $t) { if ((int) ($t['master']['pid'] ?? 0) === $pid) { $yrs = trim(((string) ($t['from'] ?? '')) . (($t['to'] ?? '') !== '' ? '-' . $t['to'] : '')); } }
        $students[] = ['id' => (int) $r['id'], 'name' => catplus_name($r), 'gender' => (string) $r['gender'], 'years' => $yrs];
    }
    $life = [];
    try {
        $e = $pdo->prepare("SELECT t.gedcom_tag AS tag, e.year, e.date_text, e.place_id, pl.name, pl.latitude, pl.longitude FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id
            WHERE e.person_id=? AND e.place_id IS NOT NULL ORDER BY COALESCE(e.year, 9999)");
        $e->execute([$pid]);
        foreach ($e->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $life[] = ['tag' => (string) $r['tag'], 'year' => $r['year'] !== null ? (int) $r['year'] : null, 'date' => (string) ($r['date_text'] ?? ''), 'place_id' => (int) $r['place_id'], 'name' => (string) $r['name'],
                'lat' => is_numeric($r['latitude']) ? (float) $r['latitude'] : null, 'lon' => is_numeric($r['longitude']) ? (float) $r['longitude'] : null];
        }
    } catch (Throwable $e) {}
    return ['students' => $students, 'life' => $life];
}

/** un livre du catalogue → les champs d'une source (pour reprendre les styles de lib/citation_styles.php) */
function catplus_book_source(array $d, string $title): array
{
    $names = [];
    foreach (is_array($d['authors'] ?? null) ? $d['authors'] : [] as $a) {
        if (!is_array($a)) { continue; }
        $n = trim((string) ($a['title'] ?? $a['pname'] ?? $a['txt'] ?? ''));
        if ($n !== '') { $names[] = $n; }
    }
    $pub = is_array($d['publisher'] ?? null) ? (string) ($d['publisher']['title'] ?? $d['publisher']['txt'] ?? '') : (string) ($d['publisher'] ?? '');
    $place = is_array($d['place'] ?? null) ? (string) ($d['place']['title'] ?? $d['place']['txt'] ?? '') : (string) ($d['place'] ?? '');
    $sub = trim((string) ($d['subtitle'] ?? ''));
    return ['source_type' => 'book', 'title' => $title . ($sub !== '' ? ' : ' . $sub : ''), 'author' => implode(' ; ', $names),
        'agency' => implode(', ', array_filter([trim($place), trim($pub)])), 'publication' => trim((string) ($d['year'] ?? '')), 'url' => trim((string) ($d['link'] ?? ''))];
}

/** 📚 la bibliographie de l'artiste dans les styles des sources (note et bibliographie), et en RIS / BibTeX */
function catplus_biblio(PDO $pdo, int $pid): array
{
    art_ensure($pdo);
    $s = $pdo->prepare("SELECT * FROM items WHERE person_id=? AND type_key IN ('work','book') ORDER BY COALESCE(year, 9999), id"); $s->execute([$pid]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    $books = []; $refs = [];
    $bookRow = static function (int $id) use ($pdo, &$books): ?array {
        if (isset($books[$id])) { return $books[$id]; }
        $q = $pdo->prepare("SELECT * FROM items WHERE id=? AND type_key='book'"); $q->execute([$id]); $r = $q->fetch(PDO::FETCH_ASSOC);
        return $books[$id] = $r ? ['id' => $id, 'src' => catplus_book_source(json_decode((string) $r['data'], true) ?: [], (string) $r['title'])] : null;
    };
    foreach ($rows as $r) { if ($r['type_key'] === 'book') { $bookRow((int) $r['id']); } }
    foreach ($rows as $r) {
        if ($r['type_key'] !== 'work') { continue; }
        $d = json_decode((string) $r['data'], true) ?: [];
        foreach (is_array($d['literature'] ?? null) ? $d['literature'] : [] as $l) {
            if (!is_array($l)) { continue; }
            $ref = $l['ref'] ?? null; $bid = is_array($ref) ? (int) ($ref['iid'] ?? 0) : 0;
            $b = $bid ? $bookRow($bid) : null;
            $src = $b ? $b['src'] : ['source_type' => 'book', 'title' => is_array($ref) ? (string) ($ref['txt'] ?? $ref['title'] ?? '') : (string) $ref, 'author' => '', 'agency' => '', 'publication' => ''];
            if (trim($src['title']) === '') { continue; }
            $cat = trim((string) ($d['catref'] ?? ''));
            $page = trim(implode(', ', array_filter([trim((string) ($l['page'] ?? '')), $cat !== '' && !str_contains((string) ($l['page'] ?? ''), $cat) ? $cat : ''])));
            $f = cite_format(cite_parts($src, [], ['page' => $page]));
            $refs[] = ['work' => (int) $r['id'], 'work_title' => (string) $r['title'], 'catref' => $cat, 'book' => $bid, 'fr' => $f['fr']['note'], 'chicago' => $f['chicago']['note']];
        }
    }
    $list = []; $ris = []; $bib = []; $used = [];
    foreach (array_filter($books) as $b) {
        $f = cite_format(cite_parts($b['src']));
        $list[] = ['book' => $b['id'], 'fr' => $f['fr']['biblio'], 'chicago' => $f['chicago']['biblio']];
        $src = $b['src']; $authors = function_exists('ip_authors') ? ip_authors($src['author']) : array_filter([$src['author']]);
        $year = preg_match('/(1[0-9]{3}|20[0-9]{2})/', $src['publication'], $m) ? $m[1] : '';
        $L = [['TY', 'BOOK'], ['TI', $src['title']]];
        foreach ($authors as $a) { $L[] = ['AU', $a]; }
        foreach ([['PY', $year], ['PB', $src['agency']], ['UR', $src['url']], ['ID', 'lcnda-livre-' . $b['id']]] as [$k, $v]) { if (trim($v) !== '') { $L[] = [$k, $v]; } }
        $L[] = ['ER', ''];
        $ris[] = implode("\r\n", array_map(static fn($x) => $x[0] . '  - ' . str_replace(["\r\n", "\r", "\n"], ' ', $x[1]), $L));
        $words = preg_split('/\s+/u', trim($authors[0] ?? $src['title'])) ?: ['livre'];
        $key = (strtolower((string) preg_replace('/[^A-Za-z0-9]/', '', function_exists('ascii_fold') ? ascii_fold((string) end($words)) : (string) end($words))) ?: 'livre') . $year;
        $base = $key; for ($i = 0; isset($used[$key]); $i++) { $key = $base . chr(97 + ($i % 26)) . ($i >= 26 ? $i : ''); } $used[$key] = true;
        $esc = static fn(string $v, bool $u = false) => function_exists('ip_bib_escape') ? ip_bib_escape($v, $u) : str_replace(['{', '}'], '', $v);
        $lines = [];
        foreach (['title' => $src['title'], 'author' => implode(' and ', $authors), 'publisher' => $src['agency'], 'year' => $year, 'url' => $src['url']] as $k => $v) { if (trim($v) !== '') { $lines[] = '  ' . $k . ' = {' . $esc($v, $k === 'url') . '}'; } }
        $bib[] = '@book{' . $key . ",\n" . implode(",\n", $lines) . "\n}";
    }
    return ['books' => $list, 'refs' => $refs, 'ris' => $ris ? implode("\r\n\r\n", $ris) . "\r\n" : '', 'bibtex' => $bib ? implode("\n\n", $bib) . "\n" : ''];
}

/** 📄 🔔 les prêts en cours dont le retour approche (14 jours) ou est passé */
function catplus_loans_due(PDO $pdo): array
{
    art_ensure($pdo);
    $out = []; $today = date_ici('Y-m-d'); $soon = date_ici('Y-m-d', strtotime('+14 days'));
    $rows = $pdo->query("SELECT i.id, i.person_id, i.title, i.data, a.first_name, a.last_name FROM items i JOIN persons a ON a.id=i.person_id WHERE i.type_key='work' AND i.data LIKE '%\"loans\"%'" . catplus_hide_sql('a') . ' LIMIT 5000')->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as $r) {
        $d = json_decode((string) $r['data'], true) ?: [];
        foreach (is_array($d['loans'] ?? null) ? $d['loans'] : [] as $i => $l) {
            if (!is_array($l) || in_array($l['step'] ?? '', ['back', 'checked'], true)) { continue; }
            $end = (string) ($l['to'] ?? '');
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $end) || $end > $soon) { continue; }
            $b = $l['borrower'] ?? ''; $bn = is_array($b) ? (string) ($b['title'] ?? $b['pname'] ?? $b['txt'] ?? '') : (string) $b;
            $out[] = ['item' => (int) $r['id'], 'artist_id' => (int) $r['person_id'], 'artist' => catplus_name($r), 'title' => (string) $r['title'], 'row' => (int) $i, 'to' => $end, 'late' => $end < $today, 'borrower' => $bn];
        }
    }
    usort($out, static fn($a, $b) => strcmp($a['to'], $b['to']));
    return ['loans' => array_slice($out, 0, 100), 'today' => $today];
}

/** 🎲 les œuvres avec une image (photo « Face » de préférence), tous catalogues : pour le quiz */
function catplus_quiz(PDO $pdo): array
{
    art_ensure($pdo);
    $rows = $pdo->query("SELECT i.id, i.person_id, i.title, i.year, i.data, a.first_name, a.last_name FROM items i JOIN persons a ON a.id=i.person_id WHERE i.type_key='work' AND i.data LIKE '%\"photos\"%'" . catplus_hide_sql('a') . ' LIMIT 3000')->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $r) {
        $d = json_decode((string) $r['data'], true) ?: [];
        $ph = array_values(array_filter(is_array($d['photos'] ?? null) ? $d['photos'] : [], static fn($p) => is_array($p) && !empty($p['f'])));
        if (!$ph) { continue; }
        $face = null; foreach ($ph as $p) { if (($p['k'] ?? '') === 'face') { $face = $p; break; } }
        $p0 = $face ?? $ph[0];
        $place = $d['painted_at'] ?? null; $pl = is_array($place) ? (string) ($place['title'] ?? $place['txt'] ?? '') : (string) $place;
        $out[] = ['id' => (int) $r['id'], 'artist_id' => (int) $r['person_id'], 'artist' => catplus_name($r), 'title' => (string) $r['title'], 'year' => $r['year'] !== null ? (int) $r['year'] : null,
            'technique' => trim((string) ($d['technique'] ?? '')), 'place' => trim($pl), 'img' => 'media/' . rawurlencode((string) $p0['f'])];
    }
    return ['works' => $out];
}

/** 🔢 🪞 réglages d'un catalogue : numéros « sautés exprès », paires « deux œuvres différentes » */
function catplus_notes_get(PDO $pdo, int $pid): array
{
    art_ensure($pdo);
    $s = $pdo->prepare('SELECT data FROM layout_prefs WHERE key=?'); $s->execute(['catplus:' . $pid]);
    $d = json_decode((string) ($s->fetchColumn() ?: '{}'), true);
    $d = is_array($d) ? $d : [];
    return ['skipped' => array_values(array_filter(is_array($d['skipped'] ?? null) ? $d['skipped'] : [], 'is_array')), 'different' => array_values(array_filter(is_array($d['different'] ?? null) ? $d['different'] : [], 'is_string'))];
}

function catplus_notes_set(PDO $pdo, array $d): array
{
    art_ensure($pdo);
    $pid = safe_int($d['person_id'] ?? 0);
    $e = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $e->execute([$pid]);
    if (!$e->fetchColumn()) { throw new LcndaBadInput('Artiste introuvable.'); }
    if (function_exists('assert_person_unlocked')) { assert_person_unlocked($pdo, $pid); }
    $skipped = [];
    foreach (array_slice(is_array($d['skipped'] ?? null) ? $d['skipped'] : [], 0, 2000) as $x) {
        if (!is_array($x)) { continue; }
        $n = mb_substr(trim(scalar_text($x['n'] ?? '', 'n')), 0, 40);
        if ($n !== '') { $skipped[] = ['n' => $n, 'at' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($x['at'] ?? '')) ? (string) $x['at'] : date_ici('Y-m-d')]; }
    }
    $diff = [];
    foreach (array_slice(is_array($d['different'] ?? null) ? $d['different'] : [], 0, 5000) as $x) { if (is_string($x) && preg_match('/^\d{1,12}-\d{1,12}$/', $x)) { $diff[] = $x; } }
    $json = json_encode(['skipped' => $skipped, 'different' => array_values(array_unique($diff))], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $pdo->prepare('INSERT INTO layout_prefs(key, data) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data, updated_at=CURRENT_TIMESTAMP')->execute(['catplus:' . $pid, $json]);
    return ['ok' => true] + catplus_notes_get($pdo, $pid);
}

function catplus_api_get(PDO $pdo, array $g): array
{
    return match (scalar_text($g['op'] ?? '', 'op')) {
        'person' => catplus_person($pdo, safe_int($g['person_id'] ?? 0)),
        'places' => catplus_places($pdo, catplus_ids(scalar_text($g['ids'] ?? '', 'ids'))),
        'people' => catplus_people($pdo, catplus_ids(scalar_text($g['ids'] ?? '', 'ids'), 500)),
        'artist' => catplus_artist($pdo, safe_int($g['person_id'] ?? 0)),
        'biblio' => catplus_biblio($pdo, safe_int($g['person_id'] ?? 0)),
        'loans_due' => catplus_loans_due($pdo),
        'quiz' => catplus_quiz($pdo),
        'notes' => catplus_notes_get($pdo, safe_int($g['person_id'] ?? 0)),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}

function catplus_api_post(PDO $pdo, array $d): array
{
    return match (scalar_text($d['op'] ?? '', 'op')) {
        'notes' => catplus_notes_set($pdo, $d),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
