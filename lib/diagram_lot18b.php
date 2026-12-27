<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * LCNDA — 📊 Diagrammes du lot 18 b (assets/js/heritage-diagram-lot18b.js) : ce qui se lit dans la base et que anim_people ne donne pas.
 * Même route que le lot 17 : GET api.php?action=diagram_lot17&what=l18b… (lib/diagram_lot17.php appelle diagram_lot18b_data).
 * Lecture seule (aucune table n'est créée ici : une table absente donne une liste vide), tout est borné ; les textes sont échappés
 * dans le navigateur.
 *  - l18bnames  : 🔤 combien de prénoms — les prénoms de chacun (prénom + autres prénoms), l'année de naissance, le prénom d'usage
 *                 (« prénom d'usage » des autres noms de la fiche, ou le prénom marqué d'une * ou entre guillemets) ;
 *  - l18blang   : 🗣 langues des actes — la langue de chaque acte (Langues d'un acte) et son année, comptées par année et par langue ;
 *  - l18bamount : 🔢 loi de Benford — les montants écrits dans les actes (argent, surfaces, mesures) : la valeur, l'unité, la sorte,
 *                 l'année ; jamais le texte ni le nom ;
 *  - l18bpop    : 🏘 exode rural — la population des lieux (relevés de 🗂 Archives en ligne par année, sinon la population d'aujourd'hui) ;
 *  - l18broles  : 🎭 les casquettes — pour chaque personne, combien de fois elle est sujet, parent, conjoint, témoin, parrain ou
 *                 marraine, déclarant, autre rôle (les témoins des actes : le rôle lu dans la note, comme le réseau des témoins) ;
 *  - l18bwork   : 🔥 où va mon temps de recherche — les modifications de chaque fiche (journal des modifications : la fiche, ses
 *                 événements, ses couples) et ce qu'on en sait (complétude sur 6 points).
 * Confidentialité : une fiche confidentielle n'est jamais prise ; un vivant n'est jamais pris non plus (ni nommé, ni compté par
 * personne), dans l'app comme en consultation 🔒 ou sur un appareil invité : ces diagrammes s'exportent et se partagent.
 */

const DL18B_WHAT = ['l18bnames', 'l18blang', 'l18bamount', 'l18bpop', 'l18broles', 'l18bwork'];

function dl18b_has_col(PDO $pdo, string $t, string $c): bool
{
    static $cache = [];
    if (!isset($cache[$t])) { $cache[$t] = []; try { foreach ($pdo->query("PRAGMA table_info($t)") as $r) { $cache[$t][] = (string) $r['name']; } } catch (Throwable) {} }
    return in_array($c, $cache[$t], true);
}

/** les personnes montrables : [id => nom] (ni vivant, ni fiche confidentielle, ni animal) */
function dl18b_people(PDO $pdo): array
{
    static $out = null;
    if ($out !== null) { return $out; }
    $h = dl17_hidden($pdo); $out = [];
    $kind = dl18b_has_col($pdo, 'persons', 'kind') ? " WHERE COALESCE(kind,'person')<>'animal'" : '';
    foreach ($pdo->query("SELECT id, first_name, last_name FROM persons$kind") as $r) {
        $id = (int) $r['id']; if (isset($h[$id])) { continue; }
        $n = trim(trim((string) $r['first_name']) . ' ' . mb_strtoupper(trim((string) $r['last_name'])));
        $out[$id] = mb_substr($n !== '' ? $n : 'Sans nom', 0, 120);
    }
    return $out;
}

/** l'année de naissance (ou de baptême) de chacun */
function dl18b_births(PDO $pdo): array
{
    $out = [];
    foreach ($pdo->query("SELECT e.person_id, MIN(e.year) y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.year IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') GROUP BY e.person_id") as $r) { $out[(int) $r['person_id']] = (int) $r['y']; }
    return $out;
}

/** 🔤 les prénoms de chacun */
function dl18b_names(PDO $pdo): array
{
    $P = dl18b_people($pdo); $by = dl18b_births($pdo); $usage = [];
    if (db_table_exists($pdo, 'name_variants')) {
        foreach ($pdo->query("SELECT person_id, first_name FROM name_variants WHERE type='usage' AND TRIM(COALESCE(first_name,''))<>'' ORDER BY id") as $r) { $usage[(int) $r['person_id']] ??= trim((string) $r['first_name']); }
    }
    $mid = dl18b_has_col($pdo, 'persons', 'middle_name') ? ", COALESCE(middle_name,'') AS mn" : ", '' AS mn";
    $rows = [];
    foreach ($pdo->query("SELECT id, COALESCE(first_name,'') AS fn$mid FROM persons ORDER BY id") as $r) {
        $id = (int) $r['id']; if (!isset($P[$id]) || !isset($by[$id])) { continue; }
        $names = trim(preg_replace('/\s+/u', ' ', trim((string) $r['fn']) . ' ' . trim((string) $r['mn'])) ?? '');
        if ($names === '') { continue; }
        $rows[] = ['name' => $P[$id], 'year' => $by[$id], 'names' => mb_substr($names, 0, 120), 'usage' => mb_substr($usage[$id] ?? '', 0, 60), 'pid' => $id];
        if (count($rows) >= 20000) { break; }
    }
    return ['rows' => $rows];
}

/** 🗣 la langue des actes, par année : [{year, lang, n}] */
function dl18b_lang(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'record_languages')) { return ['rows' => [], 'skipped' => 0]; }
    $h = dl17_hidden($pdo); $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    $m = []; $skipped = 0;
    $q = $pdo->query("SELECT rl.language, e.year, e.person_id, e.family_id FROM record_languages rl JOIN events e ON e.id=rl.entity_id WHERE rl.entity_type='event' AND e.year IS NOT NULL LIMIT 50000");
    foreach ($q as $r) {
        $who = $r['person_id'] !== null ? [(int) $r['person_id']] : ($fam[(int) $r['family_id']] ?? []);
        $hid = false; foreach ($who as $id) { if ($id && isset($h[$id])) { $hid = true; } }
        if ($hid) { $skipped++; continue; }
        $l = mb_substr(trim((string) $r['language']), 0, 40); if ($l === '') { continue; }
        $k = (int) $r['year'] . "\u{1}" . $l; $m[$k] = ($m[$k] ?? 0) + 1;
    }
    // les documents (médias) datés : leur langue aussi, quand le document n'est relié à aucune fiche cachée
    if (db_table_exists($pdo, 'media') && dl18b_has_col($pdo, 'media', 'date_text')) {
        $links = [];
        if (db_table_exists($pdo, 'media_links')) { foreach ($pdo->query("SELECT media_id, entity_type, entity_id FROM media_links WHERE entity_type='person'") as $l) { $links[(int) $l['media_id']][] = (int) $l['entity_id']; } }
        $q = $pdo->query("SELECT rl.entity_id AS mid, rl.language, m.date_text FROM record_languages rl JOIN media m ON m.id=rl.entity_id WHERE rl.entity_type='media' LIMIT 20000");
        foreach ($q->fetchAll() as $r) {
            if (!preg_match('/\b(1[0-9]\d\d|20[0-4]\d)\b/', (string) $r['date_text'], $mm)) { continue; }
            $hid = false; foreach ($links[(int) $r['mid']] ?? [] as $id) { if (isset($h[$id])) { $hid = true; } }
            if ($hid) { $skipped++; continue; }
            $l = mb_substr(trim((string) $r['language']), 0, 40); if ($l === '') { continue; }
            $k = (int) $mm[1] . "\u{1}" . $l; $m[$k] = ($m[$k] ?? 0) + 1;
        }
    }
    $rows = [];
    foreach ($m as $k => $n) { [$y, $l] = explode("\u{1}", $k, 2); $rows[] = ['year' => (int) $y, 'lang' => $l, 'n' => $n]; }
    usort($rows, static fn($a, $b) => [$a['year'], $a['lang']] <=> [$b['year'], $b['lang']]);
    return ['rows' => array_slice($rows, 0, 6000), 'skipped' => $skipped];
}

const DL18B_MONEY = 'livres?|£|sols?|sous?|deniers?|[ée]cus?|francs?|frs?|f\.|fr\.|liards?|pistoles?|louis|florins?|thalers?|ducats?|r[ée]aux|euros?|€|centimes?|lires?|pesos?|dollars?|\$|marks?|kreuzers?|guin[ée]es?|shillings?|pence';
const DL18B_SURF = 'arpents?|perches?|toises?|journaux|journal|hectares?|ha|ares?|centiares?|ca|s[ée]t[ée]r[ée]es?|setiers?|boissel[ée]es?|quartonn[ée]es?|cartonn[ée]es?|verges?|acres?|m2|m²|ouvr[ée]es?|bonniers?|fauch[ée]es?|homm[ée]es?|cordes?';
const DL18B_MEAS = 'm[eè]tres?|pieds?|pouces?|lignes?|aunes?|lieues?|kilom[eè]tres?|km|kilos?|kg|kilogrammes?|grammes?|quintaux|quintal|tonnes?|muids?|setiers? de bl[ée]|boisseaux?|pintes?|litres?|hectolitres?|hl|t[eê]tes?|ans?';

/** 🔢 un nombre écrit « 1 200 », « 1.200 », « 3 500,50 », « 12,5 » → float (NAN sinon) */
function dl18b_num(string $s): float
{
    $s = trim(str_replace(["\u{a0}", "\u{202f}"], ' ', $s));
    if (preg_match('/^\d{1,3}(?:[ .]\d{3})+(?:,\d+)?$/', $s)) { $s = str_replace([' ', '.'], '', $s); }
    $s = str_replace([' ', ','], ['', '.'], $s);
    return is_numeric($s) ? (float) $s : NAN;
}

/** 🔢 les montants écrits dans les actes : [{v, unit, kind, year}] */
function dl18b_amount(PDO $pdo): array
{
    $h = dl17_hidden($pdo); $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    $rx = '/(?<![\d,.])(\d{1,3}(?:[ \x{a0}\x{202f}.]\d{3})+(?:,\d+)?|\d+(?:,\d+)?)\s*(' . DL18B_MONEY . '|' . DL18B_SURF . '|' . DL18B_MEAS . ')(?![\p{L}])/iu';
    $kind = static function (string $u): string {
        if (preg_match('/^(' . DL18B_MONEY . ')$/iu', $u)) { return 'argent'; }
        if (preg_match('/^(' . DL18B_SURF . ')$/iu', $u)) { return 'surface'; }
        if (preg_match('/^ans?$/iu', $u)) { return 'âge'; }
        return 'mesure';
    };
    $rows = []; $skipped = 0;
    $q = $pdo->query("SELECT e.person_id, e.family_id, e.year, COALESCE(e.title,'') || ' ' || COALESCE(e.description,'') AS txt FROM events e
        WHERE (e.description GLOB '*[0-9]*' OR e.title GLOB '*[0-9]*') ORDER BY e.id LIMIT 40000");
    foreach ($q as $e) {
        $who = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []);
        $hid = false; foreach ($who as $id) { if ($id && isset($h[$id])) { $hid = true; } }
        if ($hid) { $skipped++; continue; }
        if (!preg_match_all($rx, (string) $e['txt'], $mm, PREG_SET_ORDER)) { continue; }
        foreach ($mm as $m) {
            $v = dl18b_num($m[1]); if (!is_finite($v) || $v <= 0) { continue; }
            $u = mb_strtolower($m[2]); $k = $kind($u);
            if ($k === 'âge') { continue; } // un âge n'est pas un montant
            $rows[] = ['v' => $v, 'unit' => mb_substr($u, 0, 20), 'kind' => $k, 'year' => $e['year'] !== null ? (int) $e['year'] : null];
            if (count($rows) >= 12000) { break 2; }
        }
    }
    // les biens des dossiers de succession (la valeur de chaque bien), sauf ceux d'une fiche cachée
    if (db_table_exists($pdo, 'succession_acts') && db_table_exists($pdo, 'succession_goods')) {
        try {
            $hidAct = [];
            if (db_table_exists($pdo, 'succession_people')) { foreach ($pdo->query('SELECT act_id, person_id FROM succession_people WHERE person_id IS NOT NULL') as $r) { if (isset($h[(int) $r['person_id']])) { $hidAct[(int) $r['act_id']] = true; } } }
            foreach ($pdo->query("SELECT g.act_id, g.value_amount AS v, LOWER(TRIM(COALESCE(g.value_unit,''))) AS u, a.year FROM succession_goods g JOIN succession_acts a ON a.id=g.act_id WHERE a.deleted_at IS NULL AND g.value_amount > 0 LIMIT 8000")->fetchAll() as $r) {
                if (isset($hidAct[(int) $r['act_id']])) { $skipped++; continue; }
                $rows[] = ['v' => (float) $r['v'], 'unit' => mb_substr((string) $r['u'], 0, 20), 'kind' => 'argent', 'year' => is_numeric($r['year'] ?? null) ? (int) $r['year'] : null];
            }
        } catch (Throwable) {}
    }
    return ['rows' => $rows, 'skipped' => $skipped];
}

/** 🏘 la population des lieux : [place_id => {pops: [[année, habitants]…], now: habitants|null}] */
function dl18b_pop(PDO $pdo): array
{
    $out = [];
    if (db_table_exists($pdo, 'place_populations')) {
        foreach ($pdo->query('SELECT place_id, year, population FROM place_populations WHERE population > 0 ORDER BY place_id, year LIMIT 60000') as $r) {
            $out[(int) $r['place_id']]['pops'][] = [(int) $r['year'], (int) $r['population']];
        }
    }
    if (dl18b_has_col($pdo, 'places', 'population')) {
        foreach ($pdo->query('SELECT id, population FROM places WHERE COALESCE(population,0) > 0 LIMIT 60000') as $r) { $out[(int) $r['id']]['now'] = (int) $r['population']; }
    }
    $res = [];
    foreach ($out as $id => $x) { $res[(string) $id] = ['pops' => $x['pops'] ?? [], 'now' => $x['now'] ?? null]; }
    return ['places' => (object) $res];
}

/** 🎭 les rôles de chacun dans les actes : [{pid, name, subject, parent, spouse, witness, godparent, declarant, other}] */
function dl18b_roles(PDO $pdo): array
{
    $P = dl18b_people($pdo); $c = [];
    $add = static function (int $id, string $k, int $n = 1) use (&$c, $P): void { if ($id && isset($P[$id])) { $c[$id][$k] = ($c[$id][$k] ?? 0) + $n; } };
    // sujet : les événements de la personne
    foreach ($pdo->query('SELECT person_id, COUNT(*) n FROM events WHERE person_id IS NOT NULL GROUP BY person_id') as $r) { $add((int) $r['person_id'], 'subject', (int) $r['n']); }
    // conjoint : les événements du couple (mariage, contrat, divorce…)
    $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    foreach ($pdo->query('SELECT family_id, COUNT(*) n FROM events WHERE family_id IS NOT NULL GROUP BY family_id') as $r) { foreach ($fam[(int) $r['family_id']] ?? [] as $p) { $add($p, 'spouse', (int) $r['n']); } }
    // parent : l'acte de naissance ou de baptême de chaque enfant
    $born = [];
    foreach ($pdo->query("SELECT DISTINCT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM')") as $r) { $born[(int) $r['person_id']] = true; }
    foreach ($pdo->query('SELECT family_id, child_id FROM family_children') as $r) { if (!isset($born[(int) $r['child_id']])) { continue; } foreach ($fam[(int) $r['family_id']] ?? [] as $p) { $add($p, 'parent'); } }
    // témoin, parrain ou marraine, déclarant… : les témoins des actes (le rôle lu dans la note)
    if (db_table_exists($pdo, 'event_witnesses')) {
        foreach ($pdo->query("SELECT person_id, LOWER(TRIM(COALESCE(note,''))) AS note FROM event_witnesses LIMIT 60000") as $r) {
            $n = (string) $r['note'];
            $k = preg_match('/parrain|marraine/u', $n) ? 'godparent' : (preg_match('/d[ée]clarant|comparant/u', $n) ? 'declarant' : (($n === '' || str_contains($n, 'témoin') || str_contains($n, 'temoin')) ? 'witness' : 'other'));
            $add((int) $r['person_id'], $k);
        }
    }
    $rows = [];
    foreach ($c as $id => $x) {
        $rows[] = ['pid' => $id, 'name' => $P[$id], 'subject' => $x['subject'] ?? 0, 'parent' => $x['parent'] ?? 0, 'spouse' => $x['spouse'] ?? 0, 'witness' => $x['witness'] ?? 0,
            'godparent' => $x['godparent'] ?? 0, 'declarant' => $x['declarant'] ?? 0, 'other' => $x['other'] ?? 0];
    }
    usort($rows, static fn($a, $b) => ($b['witness'] + $b['godparent'] + $b['declarant'] + $b['other']) <=> ($a['witness'] + $a['godparent'] + $a['declarant'] + $a['other']) ?: $a['pid'] <=> $b['pid']);
    return ['rows' => array_slice($rows, 0, 4000)];
}

/** 🔥 le travail fait sur chaque fiche et ce qu'on en sait : [{pid, name, edits, last, score, has: [6 cases]}] */
function dl18b_work(PDO $pdo): array
{
    $P = dl18b_people($pdo); $edits = []; $last = [];
    $evOwner = []; $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    foreach ($pdo->query('SELECT id, person_id, family_id FROM events') as $e) { $evOwner[(int) $e['id']] = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []); }
    $tick = static function (int $id, string $at) use (&$edits, &$last, $P): void { if (!isset($P[$id])) { return; } $edits[$id] = ($edits[$id] ?? 0) + 1; if ($at > ($last[$id] ?? '')) { $last[$id] = $at; } };
    $q = $pdo->query("SELECT entity_type, entity_id, created_at FROM change_log WHERE entity_type IN ('person','event','family') AND entity_id IS NOT NULL ORDER BY id DESC LIMIT 200000");
    foreach ($q as $r) {
        $id = (int) $r['entity_id']; $at = jour_note((string) $r['created_at']);
        $who = match ((string) $r['entity_type']) { 'person' => [$id], 'event' => $evOwner[$id] ?? [], default => $fam[$id] ?? [] };
        foreach ($who as $p) { $tick($p, $at); }
    }
    // ce qu'on sait : naissance (date, lieu), décès (date, lieu), les deux parents, au moins une source
    $has = [];
    foreach ($pdo->query("SELECT e.person_id AS p, t.gedcom_tag AS tag, MAX(CASE WHEN TRIM(COALESCE(e.date_text,''))<>'' OR e.year IS NOT NULL THEN 1 ELSE 0 END) AS d, MAX(CASE WHEN e.place_id IS NOT NULL THEN 1 ELSE 0 END) AS pl
        FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI','CREM') GROUP BY e.person_id, t.gedcom_tag") as $r) {
        $p = (int) $r['p']; $b = in_array($r['tag'], ['BIRT', 'CHR', 'BAPM'], true) ? 0 : 2;
        if ((int) $r['d']) { $has[$p][$b] = 1; } if ((int) $r['pl']) { $has[$p][$b + 1] = 1; }
    }
    $par = [];
    foreach ($pdo->query('SELECT fc.child_id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) { $n = (int) (bool) $r['partner1_id'] + (int) (bool) $r['partner2_id']; $c = (int) $r['child_id']; $par[$c] = max($par[$c] ?? 0, $n); }
    foreach ($par as $c => $n) { if ($n >= 2) { $has[$c][4] = 1; } }
    if (db_table_exists($pdo, 'source_links')) {
        foreach ($pdo->query("SELECT entity_type, entity_id FROM source_links WHERE entity_type IN ('person','event','family') LIMIT 200000") as $r) {
            $id = (int) $r['entity_id'];
            $who = match ((string) $r['entity_type']) { 'person' => [$id], 'event' => $evOwner[$id] ?? [], default => $fam[$id] ?? [] };
            foreach ($who as $p) { $has[$p][5] = 1; }
        }
    }
    $rows = [];
    foreach ($P as $id => $name) {
        $hv = []; for ($i = 0; $i < 6; $i++) { $hv[] = (int) (($has[$id][$i] ?? 0) ? 1 : 0); }
        if (!isset($edits[$id]) && !array_sum($hv)) { continue; }
        $rows[] = ['pid' => $id, 'name' => $name, 'edits' => $edits[$id] ?? 0, 'last' => $last[$id] ?? '', 'score' => (int) round(array_sum($hv) / 6 * 100), 'has' => $hv];
    }
    usort($rows, static fn($a, $b) => $b['edits'] <=> $a['edits'] ?: $a['pid'] <=> $b['pid']);
    return ['rows' => array_slice($rows, 0, 6000)];
}

function diagram_lot18b_data(PDO $pdo, string $what, array $q): array
{
    if (!in_array($what, DL18B_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    return match ($what) {
        'l18bnames' => dl18b_names($pdo),
        'l18blang' => dl18b_lang($pdo),
        'l18bamount' => dl18b_amount($pdo),
        'l18bpop' => dl18b_pop($pdo),
        'l18broles' => dl18b_roles($pdo),
        'l18bwork' => dl18b_work($pdo),
    };
}
