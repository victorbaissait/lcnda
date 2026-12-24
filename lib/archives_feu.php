<?php
declare(strict_types=1);
/**
 * 🗃 « Les archives qui parlent », idée 9 : 🪦 « Feu », présent, consentant, côté serveur (lecture : assets/js/app-archives-feu.js). LECTURE SEULE.
 * La revue : pour chaque personne sans date de décès, le dernier acte où elle vit sûrement et le premier où elle est morte (« Dit décédé dans l’acte »,
 * noté par l'Atelier de transcription ; conjoint remarié, hors des années du divorce). Les questions : ses actes déjà dans la base, ses parents et grands-parents.
 */

function apa_feu_revues(): array { return ['feu' => 'apax_revue_feu']; }
function apa_feu_questions(): array { return ['feu_actes' => 'apax_feu_actes', 'feu_autour' => 'apax_feu_autour']; }

/** un remariage prouve la mort du conjoint quand le divorce n'existe pas : avant le 20 septembre 1792, puis du 8 mai 1816 au 27 juillet 1884 (assets/data/dp-lois.json) */
function apax_sans_divorce(int $y): bool { return $y < 1792 || ($y > 1816 && $y < 1884); }

/** ce que la base dit de la vie d'une personne : [vivant jusqu'à {y, t, l}, mort avant {y, t, l, sur}] ; l = la ligne à mettre dans la lecture */
function apax_cadre(array $B, int $id, array $faits): array
{
    $p = $B['p'][$id]; $vit = null; $mort = null;
    $v = static function (int $y, string $t, ?array $l = null) use (&$vit) { if ($y && (!$vit || $y > $vit['y'])) { $vit = ['y' => $y, 't' => $t, 'l' => $l]; } };
    $m = static function (int $y, string $t, ?array $l = null, bool $sur = true) use (&$mort) { if ($y && (!$mort || $y < $mort['y'])) { $mort = ['y' => $y, 't' => $t, 'l' => $l, 'sur' => $sur]; } };
    foreach ($B['enfants'][$id] ?? [] as $c) {
        $e = $B['p'][$c]; if (!$e['by']) { continue; }
        // la mère vit à la naissance ; le père peut être mort depuis neuf mois : l'année d'avant
        $v($e['by'] - ($p['g'] === 'female' ? 0 : 1), apa_t('naissance de {nom}', ['nom' => $e['f']]), ['date' => (string) $e['by'], 'quoi' => 'autre', 'nom' => apa_t('naissance de {nom}', ['nom' => $e['f']]), 'dit' => $p['g'] === 'female' ? 'present' : '']);
    }
    $der = 0; foreach ($B['parU'][$id] ?? [] as $i) { $u = $B['unions'][$i]; if ($u['y']) { $v($u['y'], apa_t('son mariage'), ['date' => $u['d'] ?: (string) $u['y'], 'quoi' => 'autre', 'nom' => apa_t('son mariage'), 'dit' => 'present']); $der = max($der, $u['y']); } }
    foreach ($faits[$id] ?? [] as [$tag, $y, $t, $d]) { if ($tag === '-') { $m($y, $t, ['date' => (string) $y, 'quoi' => 'autre', 'nom' => $t, 'dit' => 'feu']); } else { $v($y, $t, ['date' => (string) $y, 'quoi' => 'autre', 'nom' => $t, 'dit' => 'vivant']); } }
    foreach ($B['parU'][$id] ?? [] as $i) {
        $u = $B['unions'][$i]; $x = $u['a'] === $id ? $u['b'] : $u['a']; if (!$x || !$u['y']) { continue; }
        foreach ($B['parU'][$x] ?? [] as $j) {
            $w = $B['unions'][$j]; if ($j === $i || $w['y'] <= $u['y'] || !$w['y']) { continue; }
            $n = $w['a'] === $x ? $w['b'] : $w['a']; if (!$n || $n === $id) { continue; }
            $m($w['y'], apa_t('remariage de {nom}', ['nom' => $B['p'][$x]['f']]), ['date' => $w['d'] ?: (string) $w['y'], 'quoi' => 'conjoint', 'nom' => apa_nom($B['p'][$n]), 'dit' => 'veuf'], apax_sans_divorce($w['y']));
        }
    }
    return [$vit, $mort];
}

/** les faits datés des fiches (sauf naissance, décès et ce qui se passe après la mort), et les « Dit décédé dans l’acte » ; $ids vide : toute la base */
function apax_faits(PDO $pdo, array $B, array $ids = []): array
{
    $in = $ids ? ' AND e.person_id IN (' . implode(',', array_map('intval', $ids)) . ')' : ''; $o = [];
    $s = $pdo->query("SELECT e.person_id, t.gedcom_tag AS tag, t.label, e.year, e.date_text, e.description FROM events e JOIN event_types t ON t.id = e.event_type_id
        WHERE e.person_id IS NOT NULL AND e.year IS NOT NULL AND t.gedcom_tag IN ('DEAT','RESI','CENS','OCCU','MILI','EDUC','GRAD','EMIG','IMMI','NATU','RETI','ORDN','CONF','FCOM')$in ORDER BY e.year LIMIT 400000");
    foreach ($s as $e) {
        $id = (int) $e['person_id']; if (!isset($B['p'][$id])) { continue; }
        if ($e['tag'] === 'DEAT') { if (preg_match('/^\s*avant\b/iu', (string) $e['date_text'])) { $o[$id][] = ['-', (int) $e['year'], str_starts_with((string) $e['description'], 'Dit décédé') ? apa_t('un acte parle déjà de sa mort') : apa_t('sa fiche : {d}', ['d' => (string) $e['date_text']]), '']; } continue; }
        if (!preg_match('/^\s*(avant|après|vers|entre|ca|env)/iu', (string) $e['date_text'])) { $o[$id][] = ['+', (int) $e['year'], apa_t((string) $e['label']), '']; }
    }
    return $o;
}
/** sa mort est déjà datée (« avant 1829 », « entre … » ne comptent pas) */
function apax_connue(array $p): bool { return $p['dy'] > 0 && !preg_match('/^\s*(avant|après|vers|entre|ca|env|abt|bef|aft|bet)/iu', $p['dd']); }

function apax_phrase(array $p, ?array $d, ?array $f): array
{
    $V = ['a' => (string) ($d['y'] ?? ''), 'x' => $d['t'] ?? '', 'b' => (string) ($f['y'] ?? ''), 'y' => $f['t'] ?? ''];
    if ($d && $f && $f['y'] < $d['y']) { return ['att', apa_t('Deux faits se contredisent : en vie en {a} ({x}), mais décès avant {b} ({y}).', $V)]; }
    if ($d && $f) { return [$f['sur'] ? 'sur' : 'prob', apa_t('Décès entre {a} ({x}) et {b} ({y}) : {n} ans à fouiller.', $V + ['n' => max(1, $f['y'] - $d['y'])])]; }
    if ($f) { return ['voir', apa_t('Décès avant {b} ({y}). Il manque un acte où la personne est en vie.', $V)]; }
    return ['voir', apa_t('En vie en {a} ({x}). Aucun acte ne dit sa mort.', $V)];
}

/** toute la base : les morts encadrées d'abord (la plus petite fourchette en premier), puis les contradictions, puis celles à encadrer d'un seul côté */
function apax_revue_feu(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $F = apax_faits($pdo, $B); $l = [];
    foreach ($B['p'] as $id => $p) {
        if (apax_connue($p)) { continue; }
        [$d, $f] = apax_cadre($B, $id, $F); if (!$d && !$f) { continue; }
        [$deg, $ph] = apax_phrase($p, $d, $f); $k = $d && $f ? ($f['y'] < $d['y'] ? 1000 : $f['y'] - $d['y']) : 2000;
        if ($k === 2000 && count($l) > 4000) { continue; }
        $l[] = ['k' => $k, 'person_id' => $id, 'annee' => (int) (($f ?? $d)['y']), 'degre' => $deg, 'phrase' => $ph, 'ouvrir' => ['v' => ['actes' => array_values(array_filter([$d['l'] ?? null, $f['l'] ?? null]))]]];
    }
    usort($l, static fn ($a, $b) => $a['k'] <=> $b['k'] ?: $a['annee'] <=> $b['annee']);
    return ['lignes' => $l, 'lus' => count($B['p'])];
}

/** les actes de la base qui peuvent parler d'une personne : mariages de ses enfants, naissances de ses petits-enfants, remariages de son conjoint */
function apax_feu_actes(PDO $pdo, array $q): array
{
    $B = apa_arbre($pdo); $id = (int) ($q['id'] ?? 0); if (!isset($B['p'][$id])) { return ['actes' => []]; }
    $l = [];
    $age = static fn (array $p, int $y) => $p['by'] && $y - $p['by'] >= 12 && $y - $p['by'] <= 90 ? $y - $p['by'] : '';
    foreach ($B['enfants'][$id] ?? [] as $c) {
        $e = $B['p'][$c]; $x = $e['g'] === 'female' ? 'fille' : ($e['g'] === 'male' ? 'fils' : '');
        foreach ($B['parU'][$c] ?? [] as $i) { $u = $B['unions'][$i]; if ($u['y']) { $l[] = ['date' => $u['d'] ?: (string) $u['y'], 'y' => $u['y'], 'quoi' => 'mariage', 'nom' => $e['f'], 'sexe' => $x, 'age' => $age($e, $u['y']), 'person_id' => $c, 'p' => $B['lieux'][$u['lieu']] ?? '']; } }
        if ($e['dy'] && $e['dd']) { $l[] = ['date' => $e['dd'], 'y' => $e['dy'], 'quoi' => 'deces', 'nom' => $e['f'], 'person_id' => $c, 'p' => $B['lieux'][$e['dp']] ?? '']; }
        foreach ($B['enfants'][$c] ?? [] as $g) { $k = $B['p'][$g]; if ($k['by']) { $l[] = ['date' => $k['bd'], 'y' => $k['by'], 'quoi' => 'petit', 'nom' => $k['f'], 'person_id' => $g, 'p' => $B['lieux'][$k['bp']] ?? '']; } }
    }
    foreach ($B['parU'][$id] ?? [] as $i) {
        $u = $B['unions'][$i]; $x = $u['a'] === $id ? $u['b'] : $u['a']; if (!$x) { continue; }
        foreach ($B['parU'][$x] ?? [] as $j) { $w = $B['unions'][$j]; $n = $w['a'] === $x ? $w['b'] : $w['a']; if ($j !== $i && $w['y'] && $w['y'] > $u['y'] && $n && $n !== $id) { $l[] = ['date' => $w['d'] ?: (string) $w['y'], 'y' => $w['y'], 'quoi' => 'conjoint', 'nom' => apa_nom($B['p'][$n]), 'person_id' => $n, 'p' => $B['lieux'][$w['lieu']] ?? '']; } }
    }
    usort($l, static fn ($a, $b) => $a['y'] <=> $b['y']);
    return ['actes' => array_slice($l, 0, 40)];
}

/** son conjoint, ses parents, ses grands-parents : ce que la base encadre déjà pour chacun */
function apax_feu_autour(PDO $pdo, array $q): array
{
    $B = apa_arbre($pdo); $id = (int) ($q['id'] ?? 0); if (!isset($B['p'][$id])) { return ['lignes' => []]; }
    $ids = $B['parents'][$id] ?? []; foreach ($ids as $p) { $ids = array_merge($ids, $B['parents'][$p] ?? []); }
    $F = apax_faits($pdo, $B, $ids ?: [0]); $l = [];
    foreach (array_unique($ids) as $p) {
        $x = $B['p'][$p]; [$d, $f] = apax_cadre($B, $p, $F);
        if (apax_connue($x)) { $deg = 'sur'; $ph = apa_t('Sa mort est connue : {d}.', ['d' => $x['dd']]); } elseif ($d || $f) { [$deg, $ph] = apax_phrase($x, $d, $f); } else { $deg = 'voir'; $ph = apa_t('Aucun acte ne parle encore de sa mort.'); }
        $l[] = ['person_id' => $p, 'nom' => apa_nom($x), 'degre' => $deg, 'phrase' => $ph, 'actes' => apax_feu_actes($pdo, ['id' => $p])['actes']];
    }
    return ['lignes' => $l];
}
