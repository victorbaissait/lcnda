<?php
declare(strict_types=1);
/**
 * 🗃 « Les archives qui parlent » : la famille et la justice, côté serveur (lectures : assets/js/app-archives-famille.js). LECTURE SEULE.
 * Deux listes : les revues de toute la base (clé de la lecture → fonction) et les questions posées par l'écran (nom → fonction).
 * lib/archives_parlent.php les appelle, borne les lignes, retire les vivants et les fiches confidentielles. Préfixe des fonctions : apap_
 */

function apa_famille_revues(): array { return ['motif' => 'apap_revue_motif', 'conseil' => 'apap_revue_conseil', 'dispense' => 'apap_revue_dispense', 'mariage' => 'apap_revue_mariage', 'temoins' => 'apap_revue_temoins', 'secours' => 'apap_revue_secours']; }
function apa_famille_questions(): array { return ['six_noms' => 'apap_six_noms', 'branches' => 'apap_branches', 'suite' => 'apap_suite', 'temoins_ailleurs' => 'apap_temoins_ailleurs']; }

/** un nom comparé sans accents, sans majuscules, dans n'importe quel ordre : « Mazaud Jean » = « Jean MAZAUD » */
function apap_cle(string $s): string
{
    $s = strtr(mb_strtolower($s), ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'à' => 'a', 'â' => 'a', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ö' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ç' => 'c', 'œ' => 'oe']);
    $m = preg_split('/[^a-z0-9]+/', $s, -1, PREG_SPLIT_NO_EMPTY) ?: []; sort($m);
    return implode(' ', $m);
}
/** nom complet → id (le premier), pour les personnes visibles */
function apap_index(array $B): array
{
    $o = [];
    foreach ($B['p'] as $id => $p) { $k = apap_cle($p['f'] . ' ' . $p['l']); if ($k !== '') { $o[$k][] = $id; } }
    return $o;
}
function apap_noms(mixed $v): array { return array_values(array_filter(array_map(static fn ($n) => apa_str($n, 120), array_slice(is_array($v) ? $v : [], 0, 20)), 'strlen')); }
function apap_parent(array $B, int $id, string $g): int { foreach ($B['parents'][$id] ?? [] as $x) { if ($B['p'][$x]['g'] === $g) { return (int) $x; } } return 0; }
/** la première ligne d'abord : les années dans l'ordre */
function apap_tri(array &$l): void { usort($l, static fn ($a, $b) => ($a['annee'] ?: 9999) <=> ($b['annee'] ?: 9999) ?: $a['person_id'] <=> $b['person_id']); }

/** 🎲 les hommes des classes 1805 à 1904 dont le père est mort avant le tirage, ou sans date de décès */
function apap_revue_motif(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    foreach ($B['p'] as $id => $p) {
        $c = $p['by'] + 20; if ($p['g'] !== 'male' || !$p['by'] || $c < 1805 || $c > 1904 || ($p['dy'] && $p['dy'] < $c)) { continue; }
        $pere = apap_parent($B, $id, 'male'); if (!$pere) { continue; }
        $mere = apap_parent($B, $id, 'female'); $pd = $B['p'][$pere]['dy']; $md = $mere ? $B['p'][$mere]['dy'] : 0;
        if ($pd && $pd > $c + 1) { continue; }
        if ($pd && $md && $md <= $c) { $k = 'orph'; $ph = apa_t('Classe {c} : ses deux parents étaient morts. Cherche « aîné d’orphelins » à côté de son numéro.', ['c' => (string) $c]); }
        elseif ($pd) { $k = 'veuve'; $ph = apa_t('Classe {c} : son père était déjà mort. Cherche « fils aîné de veuve » à côté de son numéro.', ['c' => (string) $c]); }
        else { $k = 'veuve'; $ph = apa_t('Classe {c} : la date de décès de son père manque. Le motif à côté de son numéro peut le dire.', ['c' => (string) $c]); }
        $l[] = ['person_id' => $id, 'annee' => $c, 'degre' => 'voir', 'phrase' => $ph, 'ouvrir' => ['v' => ['classe' => $c, 'motif' => $k]]];
    }
    apap_tri($l);
    return ['lignes' => $l, 'lus' => count($B['p'])];
}

/** ⚖️ les enfants qui perdent un parent avant 21 ans */
function apap_revue_conseil(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    foreach ($B['p'] as $id => $p) {
        if (!$p['by']) { continue; }
        $pere = apap_parent($B, $id, 'male'); $mere = apap_parent($B, $id, 'female'); $premier = null;
        foreach ([[$pere, 'mere'], [$mere, 'pere']] as [$x, $tut]) {
            $y = $x ? $B['p'][$x]['dy'] : 0;
            if ($y >= max(1791, $p['by']) && $y <= 1964 && $y - $p['by'] < 21 && (!$p['dy'] || $p['dy'] >= $y) && (!$premier || $y < $premier[0])) { $premier = [$y, $tut, $x]; }
        }
        if (!$premier) { continue; }
        [$y, $tut, $x] = $premier;
        $v = ['an' => $y, 'tut' => $tut, 'nom_p' => $p['l'], 'nom_m' => $mere ? $B['p'][$mere]['l'] : ''];
        $l[] = ['person_id' => $id, 'annee' => $y, 'degre' => 'voir', 'phrase' => apa_t('Âge à la mort de {p}, en {y} : {n}. Cherche le conseil de famille.', ['n' => $y - $p['by'], 'p' => apa_nom($B['p'][$x]), 'y' => (string) $y]), 'ouvrir' => ['v' => $v]];
    }
    apap_tri($l);
    return ['lignes' => $l, 'lus' => count($B['p'])];
}

/** les ancêtres d'une personne, étage par étage : [1 => ids des parents, 2 => des grands-parents…] */
function apap_ancetres(array $B, int $id, int $n = 4): array
{
    $o = []; $cur = [$id];
    for ($g = 1; $g <= $n; $g++) { $s = []; foreach ($cur as $x) { foreach ($B['parents'][$x] ?? [] as $y) { $s[$y] = (int) $y; } } $o[$g] = array_values($s); $cur = $o[$g]; }
    return $o;
}
/** les ancêtres communs les plus proches : [['person_id', 'nom', 'a', 'b']] */
function apap_communs(array $B, int $h, int $f): array
{
    $A = apap_ancetres($B, $h); $C = apap_ancetres($B, $f); $vu = [];
    foreach ($A as $a => $la) { foreach ($C as $b => $lb) { foreach (array_intersect($la, $lb) as $x) { if (!isset($vu[$x]) || $a + $b < $vu[$x][0]) { $vu[$x] = [$a + $b, $a, $b]; } } } }
    if (!$vu) { return []; }
    $min = min(array_column($vu, 0)); $o = [];
    foreach ($vu as $x => [$s, $a, $b]) { if ($s === $min) { $o[] = ['person_id' => $x, 'nom' => apa_nom($B['p'][$x]), 'a' => $a, 'b' => $b]; } }
    return $o;
}

/** ⛪ les mariages dont le texte parle d'une dispense */
function apap_revue_dispense(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = []; $U = [];
    foreach ($B['unions'] as $u) { $U[$u['fam']] = $u; }
    $s = $pdo->query("SELECT e.family_id, e.description, e.year FROM events e JOIN event_types t ON t.id = e.event_type_id
        WHERE e.family_id IS NOT NULL AND t.gedcom_tag = 'MARR' AND e.description LIKE '%ispense%' ORDER BY e.year LIMIT 5000");
    foreach ($s as $e) {
        $u = $U[(int) $e['family_id']] ?? null; if (!$u || !$u['a'] || !$u['b']) { continue; }
        [$h, $f] = $B['p'][$u['a']]['g'] === 'female' ? [$u['b'], $u['a']] : [$u['a'], $u['b']];
        $t = mb_strtolower((string) $e['description']); $v = ['h' => apa_nom($B['p'][$h]), 'f' => apa_nom($B['p'][$f]), 'an' => (int) $e['year'], 'sorte' => str_contains($t, 'affinit') || str_contains($t, 'alliance') ? 'alliance' : 'parente'];
        if (preg_match('/dispense[^.;]{0,20}\bbans?\b/u', $t) && !preg_match('/degr|parent|consanguin|affinit/u', $t)) { continue; }
        $n = [2 => 'deuxi|second|2', 3 => 'troisi|3', 4 => 'quatri|4']; $deg = [];
        if (preg_match_all('/(second|deuxi\S+|troisi\S+|quatri\S+|[234] ?(?:e|è|ème|eme|nd)\b)/u', $t, $m)) { foreach ($m[1] as $mot) { foreach ($n as $k => $re) { if (preg_match("/^($re)/u", $mot)) { $deg[] = $k; } } } }
        if ($deg) { $v['deg'] = max($deg) . '-' . min($deg); }
        $c = apap_communs($B, $h, $f);
        $l[] = ['person_id' => $h, 'annee' => (int) $e['year'], 'degre' => $c ? 'prob' : 'voir',
            'phrase' => $c ? apa_t('Dispense avec {n} : ton arbre leur connaît un ancêtre commun, {c}.', ['n' => apa_nom($B['p'][$f]), 'c' => $c[0]['nom']]) : apa_t('Dispense avec {n} : le couple commun n’est pas encore dans ton arbre.', ['n' => apa_nom($B['p'][$f])]),
            'ouvrir' => ['v' => $v, 'avec' => $f]];
    }
    return ['lignes' => $l, 'lus' => count($B['p'])];
}

/** 💍 les mariages depuis 1804 dont un époux n'a pas de date de naissance sûre */
function apap_revue_mariage(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = []; $de = max(1793, (int) ($o['r']['depuis'] ?? 1804) ?: 1804);
    foreach ($B['unions'] as $u) {
        if ($u['y'] < $de || $u['y'] > 1920) { continue; }
        foreach ([[$u['a'], $u['b']], [$u['b'], $u['a']]] as [$id, $autre]) {
            if (!$id) { continue; }
            $p = $B['p'][$id];
            if ($p['bd'] !== '' && !preg_match('/^\s*(\d{4}\s*$|avant|après|vers|entre|ca\b|env|abt|bef|aft|bet)/iu', $p['bd'])) { continue; }
            $v = ['mar' => $u['y'], 'nais' => true];
            $l[] = ['person_id' => $id, 'annee' => $u['y'], 'degre' => 'voir', 'phrase' => apa_t('Mariage de {y} : pas de jour de naissance. Le dossier du mariage peut le donner.', ['y' => (string) $u['y']]), 'ouvrir' => ['v' => $v, 'avec' => $autre]];
        }
    }
    apap_tri($l);
    return ['lignes' => $l, 'lus' => count($B['p'])];
}

/** les témoins notés sur les mariages : [famille => [[id, note]]] */
function apap_temoins_maries(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'event_witnesses')) { return []; }
    $o = [];
    $s = $pdo->query("SELECT e.family_id, w.person_id, w.note FROM event_witnesses w JOIN events e ON e.id = w.event_id JOIN event_types t ON t.id = e.event_type_id
        WHERE e.family_id IS NOT NULL AND t.gedcom_tag = 'MARR' ORDER BY w.position, w.id LIMIT 50000");
    foreach ($s as $r) { $o[(int) $r['family_id']][] = [(int) $r['person_id'], (string) $r['note']]; }
    return $o;
}
/** 👥 tous les mariages avec des témoins */
function apap_revue_temoins(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = []; $T = apap_temoins_maries($pdo);
    $LIENS = ['oncle paternel' => 'op', 'oncle maternel' => 'om', 'beau-frère' => 'bf', 'beau frère' => 'bf', 'cousin germain' => 'cg', 'frère' => 'fr'];
    foreach ($B['unions'] as $u) {
        $w = $T[$u['fam']] ?? []; if (!$w || !$u['a'] || !$u['b'] || ($u['y'] && $u['y'] < 1804)) { continue; }
        [$h, $f] = $B['p'][$u['a']]['g'] === 'female' ? [$u['b'], $u['a']] : [$u['a'], $u['b']];
        $noms = [apap_cle($B['p'][$h]['l']), apap_cle($B['p'][$f]['l'])]; $tem = []; $meme = 0;
        foreach (array_slice($w, 0, 8) as [$id, $note]) {
            if (!isset($B['p'][$id]) || str_contains(mb_strtolower($note), 'parrain') || str_contains(mb_strtolower($note), 'marraine')) { continue; }
            $lien = 'am'; $n = mb_strtolower($note);
            if (!str_contains($n, 'non parent') && !str_contains($n, 'ni parent')) { foreach ($LIENS as $mot => $k) { if (str_contains($n, $mot)) { $lien = $k; break; } } }
            $i = array_search(apap_cle($B['p'][$id]['l']), $noms, true); if ($i !== false && $noms[$i] !== '') { $meme++; }
            $tem[] = ['nom' => apa_nom($B['p'][$id]), 'lien' => $lien, 'cote' => str_contains($n, 'épouse') || ($lien === 'am' && $i === 1) ? 'epouse' : 'epoux'];
        }
        if (!$tem) { continue; }
        $V = ['n' => count($tem), 'm' => $meme, 'f' => apa_nom($B['p'][$f])];
        $ph = $meme ? apa_t('Mariage avec {f}. Témoins notés : {n}. Au nom d’un des mariés : {m}.', $V) : apa_t('Mariage avec {f}. Témoins notés : {n}.', $V);
        $l[] = ['k' => $meme, 'person_id' => $h, 'annee' => $u['y'], 'degre' => 'voir', 'phrase' => $ph, 'ouvrir' => ['v' => ['lui' => apa_nom($B['p'][$h]), 'elle' => apa_nom($B['p'][$f]), 'an' => $u['y'] ?: '', 'tem' => $tem], 'avec' => $f]];
    }
    usort($l, static fn ($a, $b) => $b['k'] <=> $a['k'] ?: $a['annee'] <=> $b['annee']);
    return ['lignes' => $l, 'lus' => count($B['p'])];
}

/** 🎖 les hommes de 16 à 40 ans en 1794, avec leurs parents ou leur femme dans l'arbre */
function apap_revue_secours(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    foreach ($B['p'] as $id => $p) {
        if ($p['g'] !== 'male' || $p['by'] < 1754 || $p['by'] > 1778 || ($p['dy'] && $p['dy'] < 1793)) { continue; }
        $vivant = static fn (int $x) => $x && (!$B['p'][$x]['dy'] || $B['p'][$x]['dy'] >= 1794);
        $qui = []; $q = '';
        foreach ([['male', 'pere'], ['female', 'mere2']] as [$g, $k]) { $x = apap_parent($B, $id, $g); if ($vivant($x)) { $qui[] = apa_nom($B['p'][$x]); $q = $q ?: $k; if (!isset($nom)) { $nom = apa_nom($B['p'][$x]); } } }
        foreach ($B['parU'][$id] ?? [] as $i) { $u = $B['unions'][$i]; $x = $u['a'] === $id ? $u['b'] : $u['a']; if ($u['y'] && $u['y'] <= 1794 && $vivant($x)) { $qui[] = apa_nom($B['p'][$x]); $q = $q ?: 'femme'; if (!isset($nom)) { $nom = apa_nom($B['p'][$x]); } } }
        if ($qui) {
            $l[] = ['person_id' => $id, 'annee' => 1794, 'degre' => 'voir', 'phrase' => apa_t('{n} ans en 1794. S’il servait, un secours a pu aller à : {q}.', ['n' => 1794 - $p['by'], 'q' => implode(', ', $qui)]),
                'ouvrir' => ['v' => ['q' => $q, 'nom_b' => $nom, 'soldat' => ['id' => $id, 'n' => apa_nom($p)]]]];
        }
        unset($nom);
    }
    return ['lignes' => $l, 'lus' => count($B['p'])];
}

/** les personnes de la base qui portent ces noms, avec leur portrait */
function apap_six_noms(PDO $pdo, array $p): array
{
    $B = apa_arbre($pdo); $I = apap_index($B); $l = []; $photo = $pdo->prepare("SELECT COALESCE(NULLIF(m.thumbnail,''),m.filename) FROM persons p JOIN media m ON m.id = p.portrait_media_id WHERE p.id = CAST(? AS INTEGER)");
    foreach (apap_noms($p['noms'] ?? []) as $n) {
        foreach (array_slice($I[apap_cle($n)] ?? [], 0, 5) as $id) {
            $x = $B['p'][$id]; $photo->execute([$id]);
            $l[] = ['person_id' => $id, 'cherche' => $n, 'nom' => apa_nom($x), 'dates' => apa_t('Naissance : {a}. Décès : {b}.', ['a' => $x['bd'] ?: '?', 'b' => $x['dd'] ?: '?']), 'photo' => (string) ($photo->fetchColumn() ?: '')];
        }
    }
    return ['lignes' => $l];
}

/** ⛪ les deux époux dans l'arbre : leurs ancêtres connus à la hauteur du degré, et ceux qu'ils ont en commun */
function apap_branches(PDO $pdo, array $p): array
{
    $B = apa_arbre($pdo); $I = apap_index($B); $o = ['h' => null, 'f' => null, 'commun' => []]; $ids = [];
    foreach (['h' => 'a', 'f' => 'b'] as $k => $deg) {
        $id = $I[apap_cle(apa_str($p[$k] ?? '', 120))][0] ?? 0; if (!$id) { continue; }
        $g = max(1, min(4, (int) ($p[$deg] ?? 2))); $ids[$k] = $id;
        $o[$k] = ['id' => $id, 'n' => count(apap_ancetres($B, $id, $g)[$g])];
    }
    if (count($ids) === 2) { $o['commun'] = array_slice(apap_communs($B, $ids['h'], $ids['f']), 0, 6); }
    return $o;
}

/** ⚖️ après le conseil : les autres unions de la mère, et le premier mariage de l'enfant */
function apap_suite(PDO $pdo, array $p): array
{
    $B = apa_arbre($pdo); $id = (int) ($p['id'] ?? 0); $o = ['remariages' => [], 'mariage' => 0];
    if (!isset($B['p'][$id])) { return $o; }
    $pere = apap_parent($B, $id, 'male'); $mere = apap_parent($B, $id, 'female');
    foreach ($mere ? $B['parU'][$mere] ?? [] : [] as $i) {
        $u = $B['unions'][$i]; $x = $u['a'] === $mere ? $u['b'] : $u['a'];
        if ($x && $x !== $pere) { $o['remariages'][] = ['id' => $x, 'nom' => apa_nom($B['p'][$x]), 'y' => $u['y']]; }
    }
    foreach ($B['parU'][$id] ?? [] as $i) { $y = $B['unions'][$i]['y']; if ($y && (!$o['mariage'] || $y < $o['mariage'])) { $o['mariage'] = $y; } }
    return $o;
}

/** 👥 dans combien d'actes chacun de ces témoins est noté */
function apap_temoins_ailleurs(PDO $pdo, array $p): array
{
    if (!db_table_exists($pdo, 'event_witnesses')) { return ['lignes' => []]; }
    $B = apa_arbre($pdo); $I = apap_index($B); $l = [];
    $s = $pdo->prepare('SELECT COUNT(DISTINCT event_id) FROM event_witnesses WHERE person_id = CAST(? AS INTEGER)');
    foreach (apap_noms($p['noms'] ?? []) as $n) {
        $id = $I[apap_cle($n)][0] ?? 0; if (!$id) { continue; }
        $s->execute([$id]); $k = (int) $s->fetchColumn();
        if ($k) { $l[] = ['person_id' => $id, 'nom' => apa_nom($B['p'][$id]), 'n' => $k]; }
    }
    return ['lignes' => $l];
}
