<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🗃 « Les archives qui parlent », les listes, la terre et les copies (idées 10, 13, 15, 16, 17, 24, 25, 26), côté serveur
 * (lectures : assets/js/app-archives-terre.js). LECTURE SEULE : une revue de toute la base par idée, et quatre questions.
 * Les personnes viennent d'apa_arbre() : ni vivants, ni fiches confidentielles.
 */

function apa_terre_revues(): array
{
    return ['listes' => 'apat_revue_listes', 'comptes' => 'apat_revue_comptes', 'voisins' => 'apat_revue_voisins', 'hypotheques' => 'apat_revue_hypotheques',
        'adresses' => 'apat_revue_adresses', 'copies' => 'apat_revue_copies', 'eglise' => 'apat_revue_eglise', 'an4' => 'apat_revue_an4'];
}
function apa_terre_questions(): array { return ['lieux_geo' => 'apat_lieux_geo', 'voisins_rec' => 'apat_voisins_rec', 'an4_listes' => 'apat_an4_listes', 'communes_voisines' => 'apat_communes_voisines']; }

/** pour comparer des noms écrits : minuscules, sans accents ni ponctuation */
function apat_cle(string $s): string
{
    $s = strtr(mb_strtolower($s), ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'ç' => 'c', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ö' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ÿ' => 'y', 'œ' => 'oe', 'æ' => 'ae']);
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', $s));
}
/** « MAZAUD Pierre », comme dans un registre */
function apat_registre(array $p): string { return trim(mb_strtoupper($p['l']) . ' ' . $p['f']); }
function apat_ligne(int $id, int $annee, string $phrase, array $v = [], string $degre = 'voir'): array
{
    return ['person_id' => $id, 'annee' => $annee, 'degre' => $degre, 'phrase' => $phrase, 'ouvrir' => ['v' => $v]];
}
function apat_fin(array $l, array $B): array
{
    usort($l, static fn ($a, $b) => $a['annee'] <=> $b['annee'] ?: $a['person_id'] <=> $b['person_id']);
    return ['lignes' => $l, 'lus' => count($B['p'])];
}

/** sans date de décès, avec une dernière année sûre où la personne vit (son mariage, la naissance d'un enfant) */
function apat_revue_listes(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    foreach ($B['p'] as $id => $p) {
        if ($p['dy'] || $p['l'] === '') { continue; }
        $vu = 0;
        foreach ($B['parU'][$id] ?? [] as $i) { $vu = max($vu, (int) $B['unions'][$i]['y']); }
        foreach ($B['enfants'][$id] ?? [] as $c) { $y = (int) $B['p'][$c]['by']; if ($y) { $vu = max($vu, $p['g'] === 'female' ? $y : $y - 1); } }
        if ($vu < 1650 || $vu > 1940) { continue; }
        $l[] = apat_ligne($id, $vu, apa_t('En vie en {y}, sans date de décès : suis son nom sur les listes à partir de là.', ['y' => $vu]), ['nom' => apat_registre($p)]);
    }
    return apat_fin($l, $B);
}

/** les personnes reliées à une parcelle du cadastre (et, si on le veut, aux héritages de terres et de maisons) */
function apat_proprietaires(PDO $pdo, array $B, bool $heritages = false): array
{
    $o = [];
    if (db_table_exists($pdo, 'cadastre_parcel_links') && db_table_exists($pdo, 'cadastre_parcels')) {
        foreach ($pdo->query("SELECT l.target_id, l.date_from, p.section, p.numero, p.lieu_dit, p.commune_name FROM cadastre_parcel_links l JOIN cadastre_parcels p ON p.id = l.parcel_id
            WHERE l.kind = 'person' AND l.target_id > 0 ORDER BY l.parcel_id LIMIT 5000") as $r) {
            $id = (int) $r['target_id']; if (!isset($B['p'][$id]) || isset($o[$id])) { continue; }
            $nom = trim(trim($r['section'] . ' ' . $r['numero']) . ' ' . $r['lieu_dit']) . ($r['commune_name'] !== '' ? ', ' . $r['commune_name'] : '');
            $o[$id] = ['p' => trim($nom, ' ,'), 'y' => preg_match('/\b(1[5-9]\d\d|20\d\d)\b/', (string) $r['date_from'], $m) ? (int) $m[1] : 0];
        }
    }
    if ($heritages && db_table_exists($pdo, 'succession_acts') && db_table_exists($pdo, 'succession_goods')) {
        foreach ($pdo->query("SELECT sp.person_id, a.year, g.label, a.title FROM succession_acts a JOIN succession_goods g ON g.act_id = a.id JOIN succession_people sp ON sp.act_id = a.id
            WHERE a.deleted_at IS NULL AND sp.person_id > 0 AND g.kind IN ('parcel','land') ORDER BY a.year LIMIT 5000") as $r) {
            $id = (int) $r['person_id']; if (!isset($B['p'][$id]) || isset($o[$id])) { continue; }
            $o[$id] = ['p' => (string) ($r['label'] !== '' ? $r['label'] : $r['title']), 'y' => (int) $r['year']];
        }
    }
    return $o;
}
function apat_revue_comptes(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    foreach (apat_proprietaires($pdo, $B) as $id => $x) {
        $l[] = apat_ligne($id, $x['y'] ?: (int) $B['p'][$id]['by'], apa_t('Parcelle {p} : suis-la dans la matrice jusqu’au compte suivant.', ['p' => $x['p'] ?: '?']), ['comptes' => [['nom' => apat_registre($B['p'][$id])]]]);
    }
    return apat_fin($l, $B);
}
function apat_revue_voisins(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    foreach (apat_proprietaires($pdo, $B, true) as $id => $x) {
        $l[] = apat_ligne($id, $x['y'] ?: (int) $B['p'][$id]['by'], apa_t('Sa terre ({p}) : lis les actes, ils nomment les voisins des quatre côtés.', ['p' => $x['p'] ?: '?']), ['a_qui' => trim($B['p'][$id]['f'] . ' ' . mb_strtoupper($B['p'][$id]['l']))]);
    }
    return apat_fin($l, $B);
}

/** les ventes, donations et partages d'une terre ou d'une maison, à partir de 1799 */
function apat_revue_hypotheques(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = []; $vus = [];
    if (db_table_exists($pdo, 'succession_acts') && db_table_exists($pdo, 'succession_goods')) {
        foreach ($pdo->query("SELECT sp.person_id, a.id, a.year, a.kind FROM succession_acts a JOIN succession_people sp ON sp.act_id = a.id
            WHERE a.deleted_at IS NULL AND sp.person_id > 0 AND a.year >= 1799 AND a.kind IN ('vente','donation','partage')
            AND EXISTS (SELECT 1 FROM succession_goods g WHERE g.act_id = a.id AND g.kind IN ('parcel','house','land')) ORDER BY a.year, a.id LIMIT 5000") as $r) {
            $id = (int) $r['person_id']; if (!isset($B['p'][$id]) || isset($vus[(int) $r['id']])) { continue; }
            $vus[(int) $r['id']] = true;
            $l[] = apat_ligne($id, (int) $r['year'], apa_t('Un acte de {y} sur une terre ou une maison : cherche sa transcription aux hypothèques.', ['y' => (int) $r['year']]), ['q' => 't', 'qui' => apat_registre($B['p'][$id]), 'an' => (int) $r['year']]);
        }
    }
    return apat_fin($l, $B);
}

/** les hommes à registre matricule : ceux dont les localités sont notées d'abord, puis ceux nés de 1847 à 1920 dont la fiche n'en dit rien */
function apat_revue_adresses(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = []; $mil = [];
    foreach ($pdo->query("SELECT id, military_data FROM persons WHERE military_data IS NOT NULL AND military_data <> '' LIMIT 20000") as $r) {
        $d = json_decode((string) $r['military_data'], true); if (is_array($d) && $d) { $mil[(int) $r['id']] = trim((string) ($d['localites_successives'] ?? '')); }
    }
    foreach ($B['p'] as $id => $p) {
        if ($p['g'] !== 'male') { continue; }
        if (($mil[$id] ?? '') !== '') { $l[] = apat_ligne($id, (int) $p['by'], apa_t('Ses localités sont notées : « {t} ». Tire-en la commune de chaque recensement.', ['t' => apa_str($mil[$id], 80)]), [], 'prob'); }
        elseif ($p['by'] >= 1847 && $p['by'] <= 1920) { $l[] = apat_ligne($id, $p['by'], apa_t('Né en {y} : cherche son registre matricule, il peut noter ses adresses.', ['y' => $p['by']])); }
    }
    return apat_fin($l, $B);
}

/** « 📚 Regarde là » : les actes cherchés sans les trouver */
function apat_revue_copies(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    if (db_table_exists($pdo, 'regarde_la')) {
        $vus = [];
        foreach ($pdo->query("SELECT person_id, act, want_from, want_to FROM regarde_la WHERE state = 'none' AND act IN ('birth','contract','succession') ORDER BY id LIMIT 5000") as $r) {
            $id = (int) $r['person_id']; if (!isset($B['p'][$id]) || isset($vus[$id . $r['act']])) { continue; }
            $vus[$id . $r['act']] = true;
            $y = (int) ($r['want_from'] ?: $r['want_to'] ?: $B['p'][$id]['by']);
            [$q, $ph] = match ((string) $r['act']) {
                'contract' => ['notaire', apa_t('Acte de notaire non trouvé : des copies restent à voir.')],
                'succession' => ['vente', apa_t('Acte de biens non trouvé : des copies restent à voir.')],
                default => ['naiss', apa_t('Acte de naissance non trouvé : des copies restent à voir.')],
            };
            $l[] = apat_ligne($id, $y, $ph, ['q' => $q] + ($y ? ['an' => $y] : []));
        }
    }
    return apat_fin($l, $B);
}

/** nés de 1792 à il y a cent ans, sans jour de naissance, dans un des huit départements de la liste */
function apat_revue_eglise(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = []; $deps = [];
    $dates = ['01' => [[1792, 1919]], '13' => [[1791, 1923]], '30' => [[1793, 1985]], '33' => [[1792, 1915]], '34' => [[1790, 1952]], '37' => [[1804, 1840], [1883, 1904]], '86' => [[1792, 1899]], '93' => [[1801, 1899]]];
    foreach ($pdo->query("SELECT id, admin4_code FROM places WHERE admin4_code <> '' LIMIT 100000") as $r) { $deps[(int) $r['id']] = substr((string) $r['admin4_code'], 0, 2); }
    $cent = max(50, min(150, (int) (($o['r']['cent'] ?? 0) ?: 100))); $max = (int) date_ici('Y') - $cent;
    foreach ($B['p'] as $id => $p) {
        $y = (int) $p['by']; if ($y < 1792 || $y > $max) { continue; }
        $d = $deps[$p['bp']] ?? ''; if (!isset($dates[$d])) { continue; }
        if (preg_match('/^\s*\d{1,2}(er)?[\s\/.-]+[\p{L}\d]+[\s\/.-]+\d{2,4}\s*$/u', $p['bd'])) { continue; } // le jour est connu
        foreach ($dates[$d] as [$a, $z]) {
            if ($y >= $a && $y <= $z) { $l[] = apat_ligne($id, $y, apa_t('Naissance vers {y}, sans le jour : le registre de catholicité peut le donner.', ['y' => $y]), ['dep' => $d, 'an' => $y]); break; }
        }
    }
    return apat_fin($l, $B);
}

/** douze ans au moins à l'année du tableau, et pas mort avant */
function apat_revue_an4(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    $an = max(1795, min(1800, (int) (($o['r']['annee'] ?? 0) ?: 1795))); $min = max(0, min(30, (int) ($o['r']['age_min'] ?? 12)));
    foreach ($B['p'] as $id => $p) {
        $y = (int) $p['by']; if (!$y || $y > $an - $min || $y < $an - 90 || ($p['dy'] && $p['dy'] < $an) || (!$p['dy'] && $y < $an - 75)) { continue; }
        $l[] = apat_ligne($id, $y, apa_t('Vers {n} ans en {y} : cherche son nom au tableau de sa commune.', ['n' => $an - $y, 'y' => $an]), ['habitants' => [['nom' => apat_registre($p), 'age' => $an - $y]]], 'prob');
    }
    return apat_fin($l, $B);
}

/* ─────────────── les questions ─────────────── */

/** un lieu (par son numéro, sinon par son nom exact) et sa position */
function apat_lieu(PDO $pdo, int $id, string $nom): ?array
{
    if ($id > 0) { $s = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE id = CAST(? AS INTEGER)'); $s->execute([$id]); }
    elseif ($nom !== '') { $s = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE name = ? COLLATE NOCASE ORDER BY (latitude IS NULL), id LIMIT 1'); $s->execute([$nom]); }
    else { return null; }
    $r = $s->fetch(PDO::FETCH_ASSOC); if (!$r) { return null; }
    $ok = is_numeric($r['latitude']) && is_numeric($r['longitude']);
    return ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'lat' => $ok ? (float) $r['latitude'] : null, 'lon' => $ok ? (float) $r['longitude'] : null];
}
function apat_lieux_geo(PDO $pdo, array $q): array
{
    $o = [];
    foreach (array_slice(is_array($q['l'] ?? null) ? $q['l'] : [], 0, 60) as $x) {
        $g = is_array($x) ? apat_lieu($pdo, (int) ($x['id'] ?? 0), apa_str($x['n'] ?? '', 120)) : null;
        $o[] = $g ? ['lat' => $g['lat'], 'lon' => $g['lon']] : ['lat' => null, 'lon' => null];
    }
    return ['l' => $o];
}
/** le premier mot d'un nom écrit qui est un nom de famille connu */
function apat_familles(array $noms, array $connus): array
{
    $o = [];
    foreach (array_slice($noms, 0, 80) as $n) {
        $n = apa_str($n, 120);
        foreach (explode(' ', apat_cle($n)) as $m) { if (strlen($m) > 2 && isset($connus[$m])) { $o[$m] = true; break; } }
    }
    return $o;
}
/** les foyers relevés (recensements) où l'un de ces noms apparaît, autour de l'année de l'acte et, si on le sait, dans la commune */
function apat_voisins_rec(PDO $pdo, array $q): array
{
    if (!db_table_exists($pdo, 'census_records') || !db_table_exists($pdo, 'census_members')) { return ['lignes' => []]; }
    $B = apa_arbre($pdo); $noms = []; $masque = [];
    foreach (array_slice(is_array($q['noms'] ?? null) ? $q['noms'] : [], 0, 20) as $n) {
        foreach (explode(' ', apat_cle(apa_str($n, 120))) as $m) { if (strlen($m) > 3) { $noms[$m] = true; } }
    }
    if (!$noms) { return ['lignes' => []]; }
    require_once __DIR__ . '/diagram_genea.php';
    $masque = dgn_hidden($pdo); $lieu = (int) ($q['lieu'] ?? 0); $an = (int) ($q['an'] ?? 0); $l = [];
    $s = $pdo->prepare('SELECT m.person_id, m.display_name, c.year, c.address, p.name AS commune FROM census_members m JOIN census_records c ON c.id = m.census_id LEFT JOIN places p ON p.id = c.place_id
        WHERE (CAST(? AS INTEGER) = 0 OR c.place_id = CAST(? AS INTEGER)) AND c.year < 1946 ORDER BY ABS(c.year - CAST(? AS INTEGER)), c.year, m.id LIMIT 60000');
    $s->execute([$lieu, $lieu, $an ?: 1836]);
    foreach ($s as $r) {
        $id = (int) $r['person_id']; if ($id && (isset($masque[$id]) || !isset($B['p'][$id]))) { continue; }
        $nom = $id ? apa_nom($B['p'][$id]) : (string) $r['display_name'];
        if (!$id && (int) $r['year'] > (int) date_ici('Y') - 100) { continue; }
        if (!array_intersect_key($noms, array_flip(explode(' ', apat_cle($nom))))) { continue; }
        $l[] = ['t' => $nom, 'p' => trim(apa_t('Recensement de {y}', ['y' => (int) $r['year']]) . ' · ' . trim(($r['commune'] ?? '') . ' ' . $r['address'])), 'person_id' => $id, 'annee' => (int) $r['year']];
        if (count($l) >= 40) { break; }
    }
    return ['lignes' => $l];
}
/** les mêmes noms de famille dans la base entre 1760 et 1830 : naissances, mariages, décès */
function apat_an4_listes(PDO $pdo, array $q): array
{
    $B = apa_arbre($pdo); $connus = [];
    foreach ($B['p'] as $id => $p) { $k = apat_cle($p['l']); if ($k !== '') { foreach (explode(' ', $k) as $m) { $connus[$m][] = $id; } } }
    $l = [];
    foreach (array_keys(apat_familles(is_array($q['noms'] ?? null) ? $q['noms'] : [], $connus)) as $nom) {
        foreach ($connus[$nom] as $id) {
            $p = $B['p'][$id]; $faits = [];
            if ($p['by'] >= 1760 && $p['by'] <= 1830) { $faits[] = trim(apa_t('naissance en {y}', ['y' => $p['by']]) . ' ' . ($B['lieux'][$p['bp']] ?? '')); }
            foreach ($B['parU'][$id] ?? [] as $i) { $u = $B['unions'][$i]; if ($u['y'] >= 1760 && $u['y'] <= 1830) { $faits[] = trim(apa_t('mariage en {y}', ['y' => $u['y']]) . ' ' . ($B['lieux'][$u['lieu']] ?? '')); } }
            if ($p['dy'] >= 1760 && $p['dy'] <= 1830) { $faits[] = trim(apa_t('mort en {y}', ['y' => $p['dy']]) . ' ' . ($B['lieux'][$p['dp']] ?? '')); }
            if ($faits) { $l[] = ['t' => apa_nom($p), 'p' => implode(' · ', $faits), 'person_id' => $id, 'annee' => (int) $p['by']]; }
            if (count($l) >= 60) { break 2; }
        }
    }
    return ['lignes' => $l];
}
/** les communes de la base à moins de {km} km d'un lieu placé sur la carte */
function apat_communes_voisines(PDO $pdo, array $q): array
{
    $c = apat_lieu($pdo, (int) ($q['id'] ?? 0), apa_str($q['n'] ?? '', 120));
    if (!$c || $c['lat'] === null) { return ['lignes' => []]; }
    $km = max(1, min(50, (int) ($q['km'] ?? 10))); $dla = $km / 110; $dlo = $km / (111 * max(0.2, cos(deg2rad($c['lat']))));
    $s = $pdo->prepare('SELECT name, latitude, longitude FROM places WHERE CAST(latitude AS REAL) BETWEEN CAST(? AS REAL) AND CAST(? AS REAL) AND CAST(longitude AS REAL) BETWEEN CAST(? AS REAL) AND CAST(? AS REAL) LIMIT 4000');
    $s->execute([$c['lat'] - $dla, $c['lat'] + $dla, $c['lon'] - $dlo, $c['lon'] + $dlo]);
    $o = [];
    foreach ($s as $r) {
        $n = trim((string) $r['name']); if ($n === '' || apat_cle($n) === apat_cle($c['name'])) { continue; }
        $d = 6371 * sqrt((deg2rad((float) $r['latitude'] - $c['lat'])) ** 2 + (deg2rad((float) $r['longitude'] - $c['lon']) * cos(deg2rad($c['lat']))) ** 2);
        if ($d <= $km && (!isset($o[apat_cle($n)]) || $d < $o[apat_cle($n)]['d'])) { $o[apat_cle($n)] = ['n' => $n, 'd' => $d]; }
    }
    usort($o, static fn ($a, $b) => $a['d'] <=> $b['d']);
    return ['lignes' => array_map(static fn ($x) => ['n' => $x['n'], 'km' => max(1, (int) round($x['d']))], array_slice($o, 0, 12))];
}
