<?php
declare(strict_types=1);

/**
 * LCNDA — 📊 Diagrammes du lot 18 a (assets/js/heritage-diagram-lot18a.js) : ce qui se lit dans la base et que anim_people ne donne pas.
 * Même route que le lot 17 : GET api.php?action=diagram_lot17&what=… (lib/diagram_lot17.php appelle diagram_lot18a_data).
 * Lecture seule (aucune table créée, aucune écriture), tout est borné ; les textes sont échappés dans le navigateur.
 *  - l18ainst  : 🏥 les institutions d'une vie — école, collège, caserne, hôpital, hospice, asile, couvent, orphelinat, prison :
 *                les événements dont le type, le lieu, l'adresse, le titre ou la description en parlent, et le dossier militaire
 *                de la fiche ; « sure » si le type ou le lieu le dit, « probable » si seul un texte le dit ;
 *  - l18aquals : 🎖 l'échelle des qualités — le champ « 🎖️ Titre, qualité, fonction » (titleq) des blocs, le préfixe du nom
 *                (Sieur, Me…), les métiers et les titres (événements OCCU, TITL) : le texte brut, le niveau est estimé dans le navigateur ;
 *  - l18aphys  : 🧍 portrait-robot de la lignée — le champ « 🧍 Signalement physique » (physical) des blocs, le dossier militaire
 *                de la fiche (cheveux, yeux, taille) et les événements « Description physique » (DSCR) : des mots et une taille,
 *                jamais une photo ni une analyse de visage.
 * Confidentialité : une fiche confidentielle et une personne vivante ne sont jamais prises (ni nom, ni texte, ni signalement),
 * dans l'app comme en consultation 🔒 ou en partage.
 */

require_once __DIR__ . '/diagram_nouveaux5.php'; // dn5_people (sans vivant ni fiche confidentielle), dn5_cols, dn5_cut, dn5_year

const DL18A_WHAT = ['l18ainst', 'l18aquals', 'l18aphys'];

/** les institutions : [sorte => motif] (l'ordre compte : la première qui va) */
function dl18a_inst_rx(): array
{
    return [
        'orphelinat' => '/orphelinat|hospice des enfants|enfants? trouv[ée]|assistance publique|pupille de l/iu',
        'hospice' => '/hospice|maison de retraite|asile de vieillards|maison de vieillards/iu',
        'asile' => '/asile d.ali[ée]n|asile d[ée]partemental|maison de sant[ée] (de|d.)|h[ôo]pital psychiatrique/iu',
        'hopital' => '/h[ôo]pital|h[ôo]tel-dieu|infirmerie|ambulance|clinique|sanatorium/iu',
        'caserne' => '/caserne|r[ée]giment|garnison|incorpor[ée]|bataillon|conscrit|arsenal|service militaire/iu',
        'college' => '/coll[èe]ge|lyc[ée]e|universit[ée]|facult[ée]|pensionnat|[ée]cole normale/iu',
        'ecole' => '/[ée]cole|[ée]colier|certificat d.[ée]tudes|scolaris|apprentissage|apprenti\b/iu',
        'couvent' => '/couvent|abbaye|monast[èe]re|communaut[ée] religieuse/iu',
        'prison' => '/prison|maison d.arr[êe]t|maison centrale|bagne|d[ée]tenu|incarc[ée]r|[ée]crou/iu',
    ];
}

function dl18a_inst_kind(string $s): string
{
    foreach (dl18a_inst_rx() as $k => $rx) { if ($s !== '' && preg_match($rx, $s)) { return $k; } }
    return '';
}

/** 🏥 les institutions d'une vie */
function dl18a_inst(PDO $pdo): array
{
    $P = dn5_people($pdo); $rows = [];
    $tagKind = ['EDUC' => 'ecole', 'GRAD' => 'ecole', 'APPR' => 'ecole', '_MILT' => 'caserne', '_MILI' => 'caserne', 'MILI' => 'caserne', 'MISE' => 'caserne', 'MIIN' => 'caserne'];
    $cols = dn5_cols($pdo, 'events'); $ad = in_array('address', $cols, true) ? "COALESCE(e.address,'')" : "''";
    $q = $pdo->query("SELECT e.person_id AS pid, e.year, COALESCE(e.date_text,'') AS dt, COALESCE(t.gedcom_tag,'') AS tag, COALESCE(t.label,'') AS lab, COALESCE(e.title,'') AS ti,
        COALESCE(e.description,'') AS de, $ad AS ad, COALESCE(p.name,'') AS place
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE e.person_id IS NOT NULL ORDER BY e.year, e.id LIMIT 40000");
    $all = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
    foreach ($all as $e) {
        $pid = (int) $e['pid']; if (!isset($P[$pid])) { continue; }
        $tag = strtoupper((string) $e['tag']); $sure = true;
        $kind = dl18a_inst_kind($e['place'] . ' ' . $e['ad']);                       // le lieu ou l'adresse le dit : sûr
        if ($kind === '' && isset($tagKind[$tag])) { $kind = dl18a_inst_kind($e['ti'] . ' ' . $e['de']) ?: $tagKind[$tag]; } // le type le dit
        if ($kind === '') { $kind = dl18a_inst_kind($e['lab']); }
        if ($kind === '') { $kind = dl18a_inst_kind($e['ti'] . ' ' . $e['de']); $sure = false; } // seul un texte le dit : probable
        if ($kind === '') { continue; }
        $y = $e['year'] !== null && (int) $e['year'] > 0 ? (int) $e['year'] : dn5_year($e['dt'] . ' ' . $e['ti'] . ' ' . $e['de']);
        if ($y === null) { continue; }
        $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'year' => $y, 'kind' => $kind, 'place' => dn5_cut($e['place'] !== '' ? $e['place'] : $e['ad'], 80),
            'text' => dn5_cut($e['ti'] !== '' ? $e['ti'] : ($e['de'] !== '' ? $e['de'] : $e['lab']), 120), 'sure' => $sure];
        if (count($rows) >= 4000) { break; }
    }
    // le dossier militaire de la fiche (registre matricule) : la caserne, l'année d'incorporation si elle est écrite
    if (in_array('military_data', dn5_cols($pdo, 'persons'), true) && count($rows) < 4000) {
        $q = $pdo->query("SELECT id, military_data FROM persons WHERE TRIM(COALESCE(military_data,'')) NOT IN ('','{}','[]','null')"); $mil = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
        foreach ($mil as $r) {
            $pid = (int) $r['id']; if (!isset($P[$pid])) { continue; }
            $m = json_decode((string) $r['military_data'], true); if (!is_array($m)) { continue; }
            $txt = ''; $y = null;
            foreach ($m as $k => $v) { if (!is_scalar($v) || preg_match('/taille|cheveux|yeux|sourcils|front|nez|bouche|menton|visage|teint|marques/iu', (string) $k)) { continue; }
                $v = (string) $v; if ($y === null && preg_match('/incorpor|classe|arriv|appel/iu', (string) $k)) { $y = dn5_year($v); } if ($txt === '' && preg_match('/corps|r[ée]giment|affect/iu', (string) $k) && trim($v) !== '') { $txt = $v; } }
            if ($y === null) { foreach ($m as $v) { if (is_scalar($v) && ($y = dn5_year((string) $v)) !== null) { break; } } }
            if ($y === null) { continue; }
            $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'year' => $y, 'kind' => 'caserne', 'place' => '', 'text' => dn5_cut($txt !== '' ? $txt : 'Registre matricule', 120), 'sure' => true];
        }
    }
    return ['rows' => $rows];
}

/** les valeurs des champs d'une sorte (titleq, physical…) dans les blocs faits soi-même : [[pid, valeur, date]] ; rien si les tables n'existent pas */
function dl18a_block_values(PDO $pdo, string $type): array
{
    if (!db_table_exists($pdo, 'custom_block_defs') || !db_table_exists($pdo, 'custom_block_entries')) { return []; }
    $keys = [];
    $q = $pdo->query('SELECT id, fields_json FROM custom_block_defs'); $defs = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
    foreach ($defs as $d) { foreach (json_decode((string) $d['fields_json'], true) ?: [] as $f) { if (is_array($f) && ($f['type'] ?? '') === $type && ($f['key'] ?? '') !== '') { $keys[(int) $d['id']][] = (string) $f['key']; } } }
    if (!$keys) { return []; }
    $out = [];
    $q = $pdo->query('SELECT block_id, person_id, data_json, created_at FROM custom_block_entries WHERE block_id IN (' . implode(',', array_map('intval', array_keys($keys))) . ') ORDER BY id LIMIT 20000');
    $all = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
    foreach ($all as $r) { $data = json_decode((string) $r['data_json'], true); if (!is_array($data)) { continue; }
        foreach ($keys[(int) $r['block_id']] ?? [] as $k) { if (isset($data[$k])) { $out[] = [(int) $r['person_id'], $data[$k]]; } } }
    return $out;
}

/** 🎖 les qualités, titres et métiers (texte brut ; le niveau est estimé dans le navigateur) */
function dl18a_quals(PDO $pdo): array
{
    $P = dn5_people($pdo); $rows = [];
    $add = static function (int $pid, ?int $y, string $text, string $src) use (&$rows, $P): void {
        $text = dn5_cut($text, 80); if ($text === '' || !isset($P[$pid]) || count($rows) >= 6000) { return; }
        $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'sex' => $P[$pid]['sex'], 'year' => $y, 'text' => $text, 'src' => $src];
    };
    foreach (dl18a_block_values($pdo, 'titleq') as [$pid, $v]) { if (is_array($v) && trim((string) ($v['text'] ?? '')) !== '') { $add($pid, dn5_year((string) ($v['when'] ?? '')), (string) $v['text'], 'titleq'); } }
    $q = $pdo->query("SELECT id, COALESCE(prefix,'') AS pf FROM persons WHERE TRIM(COALESCE(prefix,''))<>''"); $pf = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
    foreach ($pf as $r) { $add((int) $r['id'], null, (string) $r['pf'], 'prefix'); }
    $q = $pdo->query("SELECT e.person_id AS pid, e.year, COALESCE(e.date_text,'') AS dt, COALESCE(NULLIF(TRIM(e.title),''), NULLIF(TRIM(e.description),''), '') AS o, t.gedcom_tag AS tag
        FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND (t.gedcom_tag IN ('OCCU','TITL','PROP') OR t.slug IN ('occupation','profession','metier','métier','title','titre')) ORDER BY e.year, e.id LIMIT 30000");
    $all = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
    foreach ($all as $e) { $y = $e['year'] !== null && (int) $e['year'] > 0 ? (int) $e['year'] : dn5_year((string) $e['dt']); $add((int) $e['pid'], $y, (string) $e['o'], strtoupper((string) $e['tag']) === 'TITL' ? 'titre' : 'metier'); }
    return ['rows' => $rows];
}

/** 🧍 les signalements (registres matricules, passeports) : des mots et une taille */
function dl18a_phys(PDO $pdo): array
{
    $P = dn5_people($pdo); $rows = [];
    foreach (dl18a_block_values($pdo, 'physical') as [$pid, $v]) {
        if (!isset($P[$pid]) || !is_array($v)) { continue; }
        $cm = ($v['unit'] ?? '') === 'pp' ? (float) ($v['ft'] ?: 0) * 32.4839 + (float) ($v['inch'] ?: 0) * 2.707 + (float) ($v['lig'] ?: 0) * 0.225583 : (float) ($v['cm'] ?? 0);
        $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'sex' => $P[$pid]['sex'], 'hair' => dn5_cut((string) ($v['hair'] ?? ''), 40), 'eyes' => dn5_cut((string) ($v['eyes'] ?? ''), 40),
            'cm' => $cm > 50 && $cm < 260 ? round($cm, 1) : null, 'text' => '', 'src' => 'bloc'];
    }
    if (in_array('military_data', dn5_cols($pdo, 'persons'), true)) {
        $q = $pdo->query("SELECT id, military_data FROM persons WHERE TRIM(COALESCE(military_data,'')) NOT IN ('','{}','[]','null')"); $mil = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
        foreach ($mil as $r) {
            $pid = (int) $r['id']; if (!isset($P[$pid])) { continue; }
            $m = json_decode((string) $r['military_data'], true); if (!is_array($m)) { continue; }
            $h = dn5_cut((string) ($m['cheveux'] ?? ''), 40); $y = dn5_cut((string) ($m['yeux'] ?? ''), 40); $t = dn5_cut((string) ($m['taille'] ?? ''), 40);
            if ($h === '' && $y === '' && $t === '') { continue; }
            $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'sex' => $P[$pid]['sex'], 'hair' => $h, 'eyes' => $y, 'cm' => null, 'text' => $t !== '' ? 'taille ' . $t : '', 'src' => 'matricule'];
        }
    }
    $q = $pdo->query("SELECT e.person_id AS pid, COALESCE(e.title,'') || ' ' || COALESCE(e.description,'') AS tx FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag='DSCR' ORDER BY e.id LIMIT 5000");
    $all = $q->fetchAll(PDO::FETCH_ASSOC); $q->closeCursor();
    foreach ($all as $e) { $pid = (int) $e['pid']; $tx = dn5_cut((string) $e['tx'], 240); if (!isset($P[$pid]) || $tx === '') { continue; }
        $rows[] = ['pid' => $pid, 'name' => $P[$pid]['name'], 'sex' => $P[$pid]['sex'], 'hair' => '', 'eyes' => '', 'cm' => null, 'text' => $tx, 'src' => 'acte']; }
    return ['rows' => array_slice($rows, 0, 4000)];
}

function diagram_lot18a_data(PDO $pdo, string $what, array $q): array
{
    if (!in_array($what, DL18A_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    return match ($what) {
        'l18ainst' => dl18a_inst($pdo),
        'l18aquals' => dl18a_quals($pdo),
        'l18aphys' => dl18a_phys($pdo),
    };
}
