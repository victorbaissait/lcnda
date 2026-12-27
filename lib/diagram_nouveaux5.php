<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * LCNDA — 📊 Douze diagrammes de plus (assets/js/heritage-diagram-nouveaux5.js) : ce qui se lit dans la base et que anim_people ne
 * donne pas. Même route que le lot 17 : GET api.php?action=diagram_lot17&what=… (lib/diagram_lot17.php appelle diagram_nouveaux5_data).
 * Lecture seule, tout est borné ; les textes sont échappés dans le navigateur.
 *  - n5events&theme=mili|emig|educ : les événements militaires (et le dossier militaire de la fiche, le bloc Poilu 14-18),
 *                   les départs à l'étranger (émigration, immigration, naturalisation, embarquement), les écoles et diplômes ;
 *  - n5census     : chaque recensement (adresse, lieu, ordre des ménages) et ses habitants dans l'ordre de la liste,
 *                   et les événements « résidence / domicile » avec leur adresse ;
 *  - n5ages       : les âges écrits dans les recensements et dans les actes (« âgé de 40 ans ») ;
 *  - n5filiation  : enfants adoptés, recueillis, reconnus, légitimés, trouvés (liens des foyers, événements, mentions des actes).
 * Confidentialité (comme le lot 17) : une fiche confidentielle n'est jamais prise ; un vivant n'est jamais nommé (« Personne vivante »),
 * ses dates, son âge et ses textes ne sont jamais donnés.
 */

const DN5_WHAT = ['n5events', 'n5census', 'n5ages', 'n5filiation'];

function dn5_cols(PDO $pdo, string $t): array
{
    static $c = [];
    if (!isset($c[$t])) { $c[$t] = []; foreach ($pdo->query("PRAGMA table_info($t)") as $r) { $c[$t][] = (string) $r['name']; } }
    return $c[$t];
}

function dn5_cut(?string $s, int $n): string { return mb_substr(trim(preg_replace('/\s+/u', ' ', (string) $s)), 0, $n); }

/** les personnes montrables : [id => ['name', 'sex']] (sans vivant ni fiche confidentielle) */
function dn5_people(PDO $pdo): array
{
    static $out = null;
    if ($out !== null) { return $out; }
    $h = dl17_hidden($pdo); $out = [];
    foreach ($pdo->query("SELECT id, first_name, last_name, gender FROM persons") as $r) {
        $id = (int) $r['id']; if (isset($h[$id])) { continue; }
        $n = trim(trim((string) $r['first_name']) . ' ' . mb_strtoupper(trim((string) $r['last_name'])));
        $out[$id] = ['name' => mb_substr($n !== '' ? $n : 'Sans nom', 0, 120), 'sex' => $r['gender'] === 'male' ? 'm' : ($r['gender'] === 'female' ? 'f' : 'u')];
    }
    return $out;
}

function dn5_year(string $s): ?int { return preg_match('/\b(1[5-9]\d\d|20[0-4]\d)\b/', $s, $m) ? (int) $m[1] : null; }

/** les événements d'un thème : militaire, départs, écoles */
function dn5_events(PDO $pdo, string $theme): array
{
    $P = dn5_people($pdo); $rows = [];
    $RX = [
        'mili' => ['tags' => ['_MILT', '_MILI', 'MILI', 'MISE', 'MIIN', 'MIDE', 'MIAW'], 'rx' => '/milit|r[ée]giment|garnison|bataille|matricul|conscri|incorpor|campagne de guerre|bless[ée] de guerre|d[ée]cor[ée]|l[ée]gion d.honneur|m[ée]daille militaire|croix de guerre|d[ée]mobilis|r[ée]form[ée]/iu'],
        'emig' => ['tags' => ['EMIG', 'IMMI', 'NATU'], 'rx' => '/[ée]migr|immigr|naturalis|embarqu|passeport|travers[ée]e|d[ée]part pour l|retour (en|de) |exil/iu'],
        'educ' => ['tags' => ['EDUC', 'GRAD', 'APPR', '_DEG', 'DEGR'], 'rx' => '/[ée]cole|scolar|dipl[ôo]me|certificat d.[ée]tudes|baccalaur|brevet|lyc[ée]e|coll[èe]ge|universit|apprenti|[ée]tudes|formation|instituteur normal/iu'],
    ][$theme];
    $tags = "'" . implode("','", $RX['tags']) . "'";
    $q = $pdo->query("SELECT e.person_id AS pid, e.year, COALESCE(e.date_text,'') AS dt, COALESCE(t.gedcom_tag,'') AS tag, COALESCE(t.label,'') AS lab, COALESCE(e.title,'') AS ti,
        COALESCE(e.description,'') AS de, COALESCE(e.address,'') AS ad, COALESCE(p.name,'') AS place
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE e.person_id IS NOT NULL ORDER BY e.year, e.id LIMIT 30000");
    foreach ($q as $e) {
        $pid = (int) $e['pid']; if (!isset($P[$pid])) { continue; }
        $tag = strtoupper((string) $e['tag']); $txt = $e['lab'] . ' ' . $e['ti'] . ' ' . $e['de'];
        $hit = in_array($tag, $RX['tags'], true) || preg_match($RX['rx'], (string) $e['lab']);
        // un métier de soldat ; un texte d'acte qui parle d'école ou de départ (pas les naissances ni les décès)
        if (!$hit && $theme === 'mili' && $tag === 'OCCU' && preg_match('/\b(soldat|militaire|caporal|sergent|grenadier|fusilier|chasseur [àa] pied|dragon|hussard|cuirassier|artilleur|zouave|marin de l.[ée]tat|conscrit)\b/iu', $e['ti'] . ' ' . $e['de'])) { $hit = true; }
        if (!$hit && !in_array($tag, ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'MARR', 'OCCU', 'CENS'], true) && preg_match($RX['rx'], $e['ti'] . ' ' . $e['de'])) { $hit = true; }
        if (!$hit) { continue; }
        $y = $e['year'] !== null && (int) $e['year'] > 0 ? (int) $e['year'] : dn5_year($txt);
        $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'sex' => $P[$pid]['sex'], 'year' => $y, 'date' => dn5_cut($e['dt'], 40), 'tag' => $tag, 'label' => dn5_cut($e['lab'], 60),
            'title' => dn5_cut($e['ti'], 120), 'text' => dn5_cut($e['de'], 240), 'place' => dn5_cut($e['place'], 100), 'address' => dn5_cut($e['ad'], 100), 'from' => 'event'];
        if (count($rows) >= 4000) { break; }
    }
    if ($theme === 'mili') {
        // le dossier militaire de la fiche (registre matricule : régiment, campagnes, blessures, décorations…)
        if (in_array('military_data', dn5_cols($pdo, 'persons'), true)) {
            foreach ($pdo->query("SELECT id, military_data FROM persons WHERE TRIM(COALESCE(military_data,''))<>''") as $r) {
                $pid = (int) $r['id']; if (!isset($P[$pid])) { continue; }
                $m = json_decode((string) $r['military_data'], true); if (!is_array($m)) { continue; }
                foreach ($m as $k => $v) {
                    if (!is_scalar($v) || trim((string) $v) === '' || preg_match('/taille|cheveux|yeux|front|nez|visage|bouche|menton|teint|marques/iu', (string) $k)) { continue; }
                    foreach (preg_split('/\s*[;\n]\s*/u', (string) $v) as $part) {
                        if (trim($part) === '') { continue; }
                        $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'sex' => $P[$pid]['sex'], 'year' => dn5_year($part), 'date' => '', 'tag' => '', 'label' => dn5_cut((string) $k, 60),
                            'title' => '', 'text' => dn5_cut($part, 240), 'place' => '', 'address' => '', 'from' => 'fiche'];
                    }
                }
            }
        }
        if (dl17_has_table($pdo, 'poilu_events')) {
            foreach ($pdo->query('SELECT person_id, event_date, kind, place_text, note FROM poilu_events ORDER BY event_date, id LIMIT 3000') as $r) {
                $pid = (int) $r['person_id']; if (!isset($P[$pid])) { continue; }
                $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'sex' => $P[$pid]['sex'], 'year' => dn5_year((string) $r['event_date']), 'date' => dn5_cut((string) $r['event_date'], 40), 'tag' => '',
                    'label' => dn5_cut((string) $r['kind'], 60), 'title' => '', 'text' => dn5_cut((string) $r['note'], 240), 'place' => dn5_cut((string) $r['place_text'], 100), 'address' => '', 'from' => 'poilu'];
            }
        }
        if (in_array('mort_pour_la_france', dn5_cols($pdo, 'persons'), true)) {
            foreach ($pdo->query("SELECT p.id, (SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag='DEAT') AS y FROM persons p WHERE COALESCE(p.mort_pour_la_france,0)<>0") as $r) {
                $pid = (int) $r['id']; if (!isset($P[$pid])) { continue; }
                $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'sex' => $P[$pid]['sex'], 'year' => $r['y'] !== null ? (int) $r['y'] : null, 'date' => '', 'tag' => '', 'label' => 'Mort pour la France',
                    'title' => '', 'text' => '', 'place' => '', 'address' => '', 'from' => 'fiche'];
            }
        }
    }
    return ['rows' => $rows];
}

/** les recensements (ménages dans l'ordre de la liste, habitants dans l'ordre) et les résidences avec adresse */
function dn5_census(PDO $pdo): array
{
    $P = dn5_people($pdo); $h = dl17_hidden($pdo); $lim = (int) date_ici('Y') - 100; $out = []; $resi = [];
    if (dl17_has_table($pdo, 'census_records') && dl17_has_table($pdo, 'census_members')) {
        $places = []; foreach ($pdo->query('SELECT id, name FROM places') as $p) { $places[(int) $p['id']] = (string) $p['name']; }
        $rec = [];
        foreach ($pdo->query('SELECT id, year, address, place_id FROM census_records ORDER BY year, place_id, id LIMIT 2000') as $r) {
            $rec[(int) $r['id']] = ['cid' => (int) $r['id'], 'year' => (int) $r['year'], 'address' => dn5_cut((string) $r['address'], 100), 'place' => dn5_cut($places[(int) $r['place_id']] ?? '', 100), 'members' => []];
        }
        $masked = []; $named = [];
        foreach ($pdo->query('SELECT census_id, person_id, display_name, age_text, household_position FROM census_members ORDER BY census_id, is_primary DESC, id') as $m) {
            $cid = (int) $m['census_id']; if (!isset($rec[$cid]) || count($rec[$cid]['members']) >= 40) { continue; }
            $pid = $m['person_id'] !== null ? (int) $m['person_id'] : 0; $y = $rec[$cid]['year'];
            $age = preg_match('/^\s*(\d{1,3})/', (string) $m['age_text'], $mm) ? (int) $mm[1] : null;
            if ($pid && ($h[$pid] ?? '') === 'private') { $masked[$cid] = true; continue; }
            $living = $pid ? ($h[$pid] ?? '') === 'living' : ($y >= $lim && ($age === null || $y - $age > $lim));
            $name = $living ? 'Personne vivante' : ($pid && isset($P[$pid]) ? $P[$pid]['name'] : (dn5_cut((string) $m['display_name'], 80) ?: 'Sans nom'));
            if ($living) { $masked[$cid] = true; } else { $named[$cid] = true; }
            $rec[$cid]['members'][] = ['name' => $name, 'pid' => $living ? 0 : $pid, 'age' => $living ? null : $age, 'ageText' => $living ? '' : dn5_cut((string) $m['age_text'], 20),
                'role' => dn5_cut((string) $m['household_position'], 40), 'sex' => !$living && $pid && isset($P[$pid]) ? $P[$pid]['sex'] : 'u'];
        }
        foreach ($masked as $cid => $_) { // 🔒 un foyer où personne n'est nommé : pas son adresse ; et pas du tout s'il n'y reste personne
            if (isset($named[$cid])) { continue; }
            if (!$rec[$cid]['members']) { unset($rec[$cid]); } else { $rec[$cid]['address'] = ''; $rec[$cid]['place'] = ''; }
        }
        $out = array_values($rec);
    }
    $q = $pdo->query("SELECT e.person_id AS pid, e.year, COALESCE(e.address,'') AS ad, COALESCE(p.name,'') AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id
        WHERE e.person_id IS NOT NULL AND e.year IS NOT NULL AND (t.gedcom_tag='RESI' OR LOWER(t.slug) IN ('residence','domicile') OR LOWER(t.label) LIKE '%domicile%' OR LOWER(t.label) LIKE '%résidence%') ORDER BY e.year, e.id LIMIT 5000");
    foreach ($q as $e) {
        $pid = (int) $e['pid']; if (!isset($P[$pid]) || trim((string) $e['ad']) === '') { continue; }
        $resi[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'year' => (int) $e['year'], 'address' => dn5_cut($e['ad'], 100), 'place' => dn5_cut($e['place'], 100)];
    }
    return ['census' => $out, 'resi' => $resi];
}

/** les âges écrits : recensements et actes (« âgé de 40 ans », « âgée d'environ 35 ans ») */
function dn5_ages(PDO $pdo): array
{
    $P = dn5_people($pdo); $rows = [];
    foreach (dn5_census($pdo)['census'] as $c) {
        foreach ($c['members'] as $m) { if ($m['age'] !== null && $m['age'] < 120) { $rows[] = ['name' => $m['name'], 'pid' => $m['pid'], 'year' => $c['year'], 'age' => $m['age'], 'src' => 'Recensement']; } }
    }
    $q = $pdo->query("SELECT e.person_id AS pid, e.year, COALESCE(t.label,'') AS lab, COALESCE(e.title,'') || ' ' || COALESCE(e.description,'') AS txt FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.person_id IS NOT NULL AND e.year IS NOT NULL AND (e.description LIKE '%ans%' OR e.title LIKE '%ans%') LIMIT 20000");
    foreach ($q as $e) {
        $pid = (int) $e['pid']; if (!isset($P[$pid])) { continue; }
        if (preg_match('/[âa]g[ée]e?\s+(?:de\s+|d[\'’]\s*)?(?:environ\s+|d[\'’]environ\s+)?(\d{1,3})\s*ans/iu', (string) $e['txt'], $m) && (int) $m[1] < 120) {
            $rows[] = ['name' => $P[$pid]['name'], 'pid' => $pid, 'year' => (int) $e['year'], 'age' => (int) $m[1], 'src' => dn5_cut((string) $e['lab'], 40) ?: 'Acte'];
        }
        if (count($rows) >= 8000) { break; }
    }
    return ['rows' => $rows];
}

/** les filiations particulières : liens des foyers (adopté, recueilli…), événements (adoption, reconnaissance, légitimation), mentions */
function dn5_filiation(PDO $pdo): array
{
    $P = dn5_people($pdo); $rows = []; $seen = [];
    $add = static function (int $pid, ?int $y, string $kind, string $text) use (&$rows, &$seen, $P): void {
        if (!isset($P[$pid])) { return; } $k = "$pid|$kind"; if (isset($seen[$k])) { return; } $seen[$k] = true;
        $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'year' => $y, 'kind' => $kind, 'text' => dn5_cut($text, 160)];
    };
    foreach ($pdo->query("SELECT child_id, LOWER(COALESCE(relation_to_partner1,'')) AS r1, LOWER(COALESCE(relation_to_partner2,'')) AS r2 FROM family_children") as $r) {
        foreach ([$r['r1'], $r['r2']] as $rel) {
            if (in_array($rel, ['adopted', 'adoptive'], true)) { $add((int) $r['child_id'], null, 'adopté', ''); }
            elseif (in_array($rel, ['foster', 'step'], true)) { $add((int) $r['child_id'], null, 'recueilli', ''); }
        }
    }
    $q = $pdo->query("SELECT e.person_id AS pid, e.year, COALESCE(t.gedcom_tag,'') AS tag, COALESCE(t.slug,'') AS slug, COALESCE(t.label,'') AS lab, COALESCE(e.title,'') || ' ' || COALESCE(e.description,'') AS txt
        FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL LIMIT 40000");
    foreach ($q as $e) {
        $pid = (int) $e['pid']; if (!isset($P[$pid])) { continue; }
        $y = $e['year'] !== null ? (int) $e['year'] : null; $lab = mb_strtolower($e['lab'] . ' ' . $e['slug']); $txt = mb_strtolower((string) $e['txt']);
        if ($e['tag'] === 'ADOP' || preg_match('/adopt/u', $lab)) { $add($pid, $y, 'adopté', (string) $e['txt']); continue; }
        if (preg_match('/l[ée]gitim/u', $lab . ' ' . $txt)) { $add($pid, $y, 'légitimé', (string) $e['txt']); }
        if (preg_match('/reconnaissance|reconnu/u', $lab) || preg_match('/\breconnue? (par|le|la)\b/u', $txt)) { $add($pid, $y, 'reconnu', (string) $e['txt']); }
        if (preg_match('/enfant trouv|expos[ée]e? (au|à la|sur)|abandonn[ée]e?\b|tour d.abandon|pupille de l|hospice des enfants/u', $txt . ' ' . $lab)) { $add($pid, $y, 'trouvé', (string) $e['txt']); }
        if (preg_match('/\bjume(au|aux|lle|lles)\b|tripl[ée]s?\b|gemellaire/u', $txt)) { $add($pid, $y, 'jumeau', (string) $e['txt']); }
        if (preg_match('/enfant naturel|fille naturelle|fils naturel|p[èe]re inconnu/u', $txt)) { $add($pid, $y, 'naturel', (string) $e['txt']); }
    }
    return ['rows' => $rows];
}

function diagram_nouveaux5_data(PDO $pdo, string $what, array $q): array
{
    return match ($what) {
        'n5events' => dn5_events($pdo, in_array($q['theme'] ?? '', ['mili', 'emig', 'educ'], true) ? $q['theme'] : throw new LcndaBadInput('Valeur incorrecte : theme.')),
        'n5census' => dn5_census($pdo),
        'n5ages' => dn5_ages($pdo),
        'n5filiation' => dn5_filiation($pdo),
    };
}
