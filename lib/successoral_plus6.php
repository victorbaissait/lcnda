<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ⚖️ Dossiers de succession, six aides de plus : l'onglet « 🧭 Aides » d'un dossier et deux outils de la page des successions.
 * Écrans : assets/js/heritage-successoral-plus6.js ; calculs sans écran : heritage-successoral-plus6-core.js ;
 * essai : tests/test-successoral-plus6.js.
 *
 *  1 🔍 autres héritiers possibles ? (les trous de l'arbre, calculés dans le navigateur ; ici : la case « vérifié » de chaque piste)
 *  2 👵 valeur de l'usufruit (barème de l'art. 669 du CGI, dans le navigateur ; ici : l'âge tapé à la main, s'il y en a un)
 *  3 🌐 courriers en langue étrangère · 4 📝 procuration et attestation sur l'honneur (rien ici : les modèles « à moi » existants)
 *  5 ⏱ délais moyens sur tous les dossiers (étapes, réponses des héritiers, organismes) — jamais le dossier d'exemple
 *  6 🎓 le dossier d'exemple (famille VALOMBRE, fictive) : une ligne de succ_cases marquée is_example, son arbre est écrit ici
 *    (aucune fiche n'est créée dans la généalogie) ; supprimable avec « ↶ Annuler » (delete / restore existants).
 *
 * Rangement : la clé « p6 » de succ_cases.options_json et la colonne succ_cases.is_example (succ_p6_ensure, sans migration
 * numérotée). Mode consultation : rien (successoral_api_get / _post refusent tout). Données d'exemple : fictives.
 */

const SUCC_P6_EX = 2000000000; // les numéros des personnes de l'exemple : au-delà de toute fiche réelle (jamais lus dans la base)
const SUCC_P6_UNDO_KEYS = ['usu_age'];

function succ_p6_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (!empty($done[$k])) { return; }
    if (!empty($GLOBALS['LCNDA_READ_REQUEST'])) { return; } // 🔒 une lecture (GET) ne change pas la structure : sans la colonne, succ_p6_real et succ_p6_is_example s'en passent
    if (succ_p2_has($pdo, 'succ_cases') && !succ_p2_has($pdo, 'succ_cases', 'is_example')) { $pdo->exec('ALTER TABLE succ_cases ADD COLUMN is_example INTEGER NOT NULL DEFAULT 0'); }
    $done[$k] = true;
}
/** « AND … » pour écarter le dossier d'exemple des rapports et des statistiques ($col : la colonne id des dossiers, ou '' pour succ_cases) */
function succ_p6_real(PDO $pdo, string $col = ''): string
{
    if (!succ_p2_has($pdo, 'succ_cases', 'is_example')) { return ''; }
    return $col === '' ? ' AND COALESCE(is_example,0)=0' : " AND $col NOT IN (SELECT id FROM succ_cases WHERE is_example=1)";
}
function succ_p6_is_example(array $r): bool { return !empty($r['is_example']); }

/* ═════════ Ce que le dossier garde (clé « p6 ») ═════════ */
function succ_p6_meta(PDO $pdo, int $cid): array { $o = succ_p2_options($pdo, $cid); return is_array($o['p6'] ?? null) ? $o['p6'] : []; }
function succ_p6_case_extra(PDO $pdo, int $id, array $r): array
{
    $o = json_decode((string) $r['options_json'], true);
    $m = is_array($o) && is_array($o['p6'] ?? null) ? $o['p6'] : [];
    return ['gaps' => (object) (is_array($m['gaps'] ?? null) ? $m['gaps'] : []), 'usu_age' => isset($m['usu_age']) ? (int) $m['usu_age'] : null, 'example' => succ_p6_is_example($r)];
}
/** 🔍 une piste cochée « vérifié » (la date) ou décochée ('') ; renvoie l'état d'avant pour ↶ */
function succ_p6_gap_set(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $key = (string) ($d['key'] ?? '');
    if (!preg_match('/^[a-z]{2,12}:\d{1,12}$/', $key)) { throw new LcndaBadInput('Piste inconnue.'); }
    $v = is_scalar($d['value'] ?? null) ? trim((string) $d['value']) : '';
    if ($v !== '' && !succ_date_ok($v)) { throw new LcndaBadInput('Date incorrecte.'); }
    $o = succ_p2_options($pdo, $cid); $m = is_array($o['p6'] ?? null) ? $o['p6'] : [];
    $gaps = is_array($m['gaps'] ?? null) ? $m['gaps'] : [];
    $prev = (string) ($gaps[$key] ?? '');
    if ($v === '') { unset($gaps[$key]); } else { $gaps[$key] = $v; }
    if (count($gaps) > 500) { throw new LcndaBadInput('Trop de pistes cochées.'); }
    $m['gaps'] = $gaps; $o['p6'] = $m; succ_p2_options_save($pdo, $cid, $o);
    if ($v !== '' && empty($d['undo'])) { succ_journal($pdo, $cid, 'search', '🔍 Piste vérifiée : ' . succ_txt($d['label'] ?? $key, 200)); }
    return ['key' => $key, 'prev' => $prev];
}
/** 👵 l'âge de l'usufruitier tapé à la main (vide : celui des fiches) */
function succ_p6_meta_save(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $key = (string) ($d['key'] ?? '');
    if (!in_array($key, SUCC_P6_UNDO_KEYS, true)) { throw new LcndaBadInput('Réglage inconnu.'); }
    $raw = $d['value'] ?? null;
    $v = null;
    if ($raw !== null && $raw !== '') {
        if (!is_numeric($raw) || (int) $raw != $raw || (int) $raw < 0 || (int) $raw > 120) { throw new LcndaBadInput('Âge incorrect (de 0 à 120 ans).'); }
        $v = (int) $raw;
    }
    $o = succ_p2_options($pdo, $cid); $m = is_array($o['p6'] ?? null) ? $o['p6'] : [];
    $prev = $m[$key] ?? null;
    if ($v === null) { unset($m[$key]); } else { $m[$key] = $v; }
    $o['p6'] = $m; succ_p2_options_save($pdo, $cid, $o);
    return ['prev' => $prev];
}

/* ═════════ ⏱ Délais moyens (tous les vrais dossiers ; jamais l'exemple) ═════════ */
const SUCC_P6_STEPS = ['ouvert', 'recherche', 'trouves', 'remis', 'clos'];
function succ_p6_days(string $a, string $b): ?int
{
    $a = substr($a, 0, 10); $b = substr($b, 0, 10);
    if (!succ_date_ok($a) || !succ_date_ok($b)) { return null; }
    $n = (int) round((strtotime($b) - strtotime($a)) / 86400);
    return $n < 0 ? null : $n;
}
function succ_p6_delays(PDO $pdo): array
{
    $real = succ_p6_real($pdo);
    $cases = $pdo->query("SELECT id, state, opened_at, created_at FROM succ_cases WHERE deleted_at IS NULL$real")->fetchAll(PDO::FETCH_ASSOC);
    $label = array_combine(array_map(static fn($k) => SUCC_STATE_LABELS[$k], SUCC_P6_STEPS), SUCC_P6_STEPS); // « En recherche » → recherche
    $steps = []; // « ouvert>recherche » → [jours…]
    $j = $pdo->prepare("SELECT at, text FROM succ_journal WHERE case_id=? AND kind='state' ORDER BY at, id");
    foreach ($cases as $c) {
        $reached = ['ouvert' => (string) ($c['opened_at'] ?: jour_note((string) $c['created_at']))];
        $j->execute([(int) $c['id']]);
        foreach ($j->fetchAll(PDO::FETCH_ASSOC) as $e) {
            if (!preg_match('/→ (.+?)(?: \(|$)/u', (string) $e['text'], $m)) { continue; }
            $k = $label[trim($m[1])] ?? null;
            if ($k !== null && !isset($reached[$k])) { $reached[$k] = jour_note((string) $e['at']); }
        }
        $prevK = null;
        foreach (SUCC_P6_STEPS as $k) {
            if (!isset($reached[$k])) { continue; }
            if ($prevK !== null) { $n = succ_p6_days($reached[$prevK], $reached[$k]); if ($n !== null) { $steps["$prevK>$k"][] = $n; } }
            $prevK = $k;
        }
    }
    $outSteps = [];
    foreach ($steps as $k => $l) { [$a, $b] = explode('>', $k); $outSteps[] = ['from' => $a, 'to' => $b, 'n' => count($l), 'avg' => (int) round(array_sum($l) / count($l))]; }
    usort($outSteps, static fn($x, $y) => [array_search($x['from'], SUCC_P6_STEPS, true), array_search($x['to'], SUCC_P6_STEPS, true)] <=> [array_search($y['from'], SUCC_P6_STEPS, true), array_search($y['to'], SUCC_P6_STEPS, true)]);
    // les héritiers : un courrier (contact, contrat, relance, étranger) → une réponse notée, un contrat signé
    $heirs = ['contacted' => 0, 'answered' => 0, 'signed' => 0, 'rate' => null, 'sign_days' => null];
    $orgs = [];
    if (succ_p2_has($pdo, 'courriers', 'succ_case_id')) {
        $rc = succ_p6_real($pdo, 'succ_case_id');
        $per = [];
        $signDays = [];
        foreach ($pdo->query("SELECT succ_case_id, person_id, reponse, signe_le, date_envoi FROM courriers WHERE succ_case_id IS NOT NULL AND person_id IS NOT NULL AND succ_kind IN ('contact','contrat','relance','etranger')$rc")->fetchAll(PDO::FETCH_ASSOC) as $k) {
            $key = (int) $k['succ_case_id'] . ':' . (int) $k['person_id'];
            $per[$key] ??= ['ans' => false, 'signed' => false];
            if (in_array((string) $k['reponse'], ['yes', 'no', 'later'], true) || (string) $k['signe_le'] !== '') { $per[$key]['ans'] = true; }
            if ((string) $k['signe_le'] !== '') { $per[$key]['signed'] = true; $n = succ_p6_days((string) $k['date_envoi'], (string) $k['signe_le']); if ($n !== null) { $signDays[] = $n; } }
        }
        $heirs['contacted'] = count($per);
        $heirs['answered'] = count(array_filter($per, static fn($x) => $x['ans']));
        $heirs['signed'] = count(array_filter($per, static fn($x) => $x['signed']));
        $heirs['rate'] = $per ? (int) round($heirs['answered'] * 100 / count($per)) : null;
        $heirs['sign_days'] = $signDays ? (int) round(array_sum($signDays) / count($signDays)) : null;
        // les organismes : demande d'acte envoyée → réponse reçue (la date « reçu le », sinon le jour où l'état est passé à « réponse reçue »)
        $recu = succ_p2_has($pdo, 'courriers', 'recu_le') ? "NULLIF(recu_le,'')" : 'NULL';
        foreach ($pdo->query("SELECT destinataire, organisme, date_envoi, statut, COALESCE($recu, CASE WHEN statut='reponse_recue' THEN substr(updated_at,1,10) END) AS rep FROM courriers WHERE succ_case_id IS NOT NULL AND succ_kind='acte' AND date_envoi<>''$rc")->fetchAll(PDO::FETCH_ASSOC) as $k) {
            $who = trim((string) $k['destinataire']) ?: trim((string) $k['organisme']) ?: '—';
            $orgs[$who] ??= ['who' => $who, 'n' => 0, 'answered' => 0, 'pending' => 0, 'days' => []];
            $orgs[$who]['n']++;
            $n = $k['rep'] ? succ_p6_days((string) $k['date_envoi'], (string) $k['rep']) : null;
            if ($n !== null) { $orgs[$who]['answered']++; $orgs[$who]['days'][] = $n; } else { $orgs[$who]['pending']++; }
        }
    }
    $outOrgs = array_values(array_map(static fn($o) => ['who' => $o['who'], 'n' => $o['n'], 'answered' => $o['answered'], 'pending' => $o['pending'], 'avg' => $o['days'] ? (int) round(array_sum($o['days']) / count($o['days'])) : null], $orgs));
    usort($outOrgs, static fn($a, $b) => [$b['n'], $a['who']] <=> [$a['n'], $b['who']]);
    return ['cases' => count($cases), 'steps' => $outSteps, 'heirs' => $heirs, 'orgs' => array_slice($outOrgs, 0, 60)];
}

/* ═════════ 🎓 Le dossier d'exemple (famille VALOMBRE, fictive) ═════════ */
/** l'arbre de l'exemple, au format de succ_graph() ; rien n'est lu ni écrit dans les fiches de la généalogie */
function succ_p6_example_graph(): array
{
    $X = SUCC_P6_EX;
    $p = static function (int $n, string $first, string $last, string $g, string $st, ?int $by, ?string $death, string $place = 'Tulle', string $cs = 'unknown') use ($X): array {
        $dy = $death ? (int) substr($death, 0, 4) : null;
        return ['id' => $X + $n, 'first' => $first, 'last' => $last, 'gender' => $g, 'status' => $st, 'children_status' => $cs, 'private' => false,
            'birth' => $by ? ['date' => (string) $by, 'text' => (string) $by, 'year' => $by, 'place' => $place, 'event_id' => 0, 'media' => false, 'tag' => 'BIRT'] : null,
            'death' => $death ? ['date' => $death, 'text' => $death, 'year' => $dy, 'place' => $place, 'event_id' => 0, 'media' => false, 'tag' => 'DEAT'] : null, 'dead_event' => (bool) $death];
    };
    $people = [
        $p(1, 'Albert', 'VALOMBRE', 'male', 'deceased', 1941, '2025-11-04'),
        $p(2, 'Jeanne', 'LACOMBE', 'female', 'living', 1947, null, 'Brive'),
        $p(3, 'Germaine', 'DURAND', 'female', 'unknown', 1943, null, 'Naves'),
        $p(4, 'Marc', 'VALOMBRE', 'male', 'living', 1971, null),
        $p(5, 'Sophie', 'VALOMBRE', 'female', 'deceased', 1974, '2019-03-02'),
        $p(6, 'Léa', 'MAZAUD', 'female', 'living', 1999, null, 'Brive', 'none'),
        $p(7, 'Pierre', 'MAZAUD', 'male', 'living', 1972, null, 'Brive'),
        $p(8, 'Hélène', 'DURAND', 'female', 'living', 1973, null),
        $p(10, 'Émile', 'VALOMBRE', 'male', 'deceased', 1910, '1975-06-12'),
        $p(11, 'Louise', 'MAZAUD', 'female', 'deceased', 1915, '1990-01-20'),
        $p(12, 'Henri', 'VALOMBRE', 'male', 'unknown', 1944, null),
        $p(13, 'Paul', 'VALOMBRE', 'male', 'deceased', 1965, '2010-09-15', 'Naves'),
        $p(14, 'Odette', 'LACOMBE', 'female', 'unknown', 1946, null, 'Naves'),
    ];
    $persons = [];
    foreach ($people as $x) { $persons[$x['id']] = $x; }
    $u = static fn(int $id, int $a, int $b, ?string $mar, ?string $div = null) => ['id' => $X + $id, 'a' => $X + $a, 'b' => $X + $b, 'married' => $mar ? true : null,
        'marriage' => ['date' => (string) $mar, 'text' => (string) $mar, 'event_id' => 0, 'place' => $mar ? 'Tulle' : ''], 'divorced' => (bool) $div, 'divorce' => ['date' => (string) $div], 'free' => false];
    $unions = [$u(901, 1, 3, '1963-04-20', '1968-02-01'), $u(902, 1, 2, '1970-07-11'), $u(903, 5, 7, '1997-06-14'), $u(904, 4, 8, '2001-09-08'), $u(905, 10, 11, '1938-05-03'), $u(906, 12, 14, '1968-10-12')];
    $parents = [];
    foreach ([[13, 1], [13, 3], [4, 1], [4, 2], [5, 1], [5, 2], [6, 5], [6, 7], [1, 10], [1, 11], [12, 10], [12, 11]] as [$c, $par]) { $parents[] = ['child' => $X + $c, 'parent' => $X + $par, 'rel' => 'biological']; }
    return ['persons' => $persons, 'parents' => $parents, 'unions' => $unions];
}
function succ_p6_example_dead(): int { return SUCC_P6_EX + 1; }
/** ouvrir l'exemple : le même s'il existe déjà, sinon un neuf (avec quelques lignes pour apprendre) */
function succ_p6_example_open(PDO $pdo): array
{
    $id = (int) $pdo->query('SELECT id FROM succ_cases WHERE is_example=1 AND deleted_at IS NULL ORDER BY id LIMIT 1')->fetchColumn();
    if ($id) { return ['id' => $id, 'created' => false]; }
    $pdo->prepare("INSERT INTO succ_cases(number, title, death_date_text, death_iso, death_place_text, opened_at, state, testament, situation, notary_text, options_json, is_example)
        VALUES('EXEMPLE', ?, '4 novembre 2025', '2025-11-04', 'Tulle', ?, 'recherche', 'Aucun testament connu (exemple).', 'Marié en secondes noces avec Jeanne LACOMBE ; un premier mariage avec Germaine DURAND, dissous par divorce (exemple).', 'Étude LACOMBE (fictive)', '{}', 1)")
        ->execute(['Exemple — Succession VALOMBRE (fictive)', date_ici('Y-m-d')]);
    $id = (int) $pdo->lastInsertId();
    $dl = $pdo->prepare('INSERT INTO succ_deadlines(case_id, due, label, kind) VALUES(?,?,?,?)');
    $dl->execute([$id, '2026-05-04', 'Exemple : déclaration de succession (6 mois après le décès)', 'declaration']);
    $dl->execute([$id, date_ici('Y-m-d', strtotime('+14 days')), 'Exemple : relancer la mairie de Tulle', 'relance']);
    succ_journal($pdo, $id, 'open', '🎓 Dossier d’exemple ouvert : famille VALOMBRE, entièrement fictive (aucune fiche de la généalogie)');
    if (function_exists('succ_p4_ensure')) {
        succ_p4_ensure($pdo);
        $ins = $pdo->prepare('INSERT INTO succ_p4_items(case_id, tool, pos, data_json) VALUES(?,?,?,?)');
        $pos = 0;
        foreach ([['actif', ['kind' => 'compte', 'label' => 'Livret A (exemple)', 'org' => 'Banque VALOMBRE', 'amount_cents' => 4500000]],
            ['actif', ['kind' => 'dette', 'label' => 'EHPAD Les Tilleuls (exemple)', 'amount_cents' => 350000]],
            ['actif', ['kind' => 'funeraire', 'label' => 'Obsèques (exemple)', 'amount_cents' => 420000]],
            ['immo', ['label' => 'Maison de Naves (exemple)', 'nature' => 'maison', 'commune' => 'Naves', 'cp' => '19460', 'value_cents' => 18000000]]] as [$tool, $data]) {
            $clean = succ_p3_clean_rules(SUCC_P4_TOOLS[$tool], SUCC_P4_NEED[$tool], $data);
            $ins->execute([$id, $tool, ++$pos, json_encode($clean, JSON_UNESCAPED_UNICODE)]);
        }
    }
    return ['id' => $id, 'created' => true];
}

/* ═════════ API ═════════ */
function succ_p6_get(PDO $pdo, string $op, array $g): ?array
{
    if (!str_starts_with($op, 'p6_')) { return null; }
    succ_p2_ensure($pdo); succ_p6_ensure($pdo);
    return match ($op) {
        'p6_delays' => succ_p6_delays($pdo),
        'p6_case' => (static function () use ($pdo, $g) { $c = succ_row($pdo, safe_int($g['case_id'] ?? 0)); return succ_p6_case_extra($pdo, (int) $c['id'], $c); })(),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
function succ_p6_post(PDO $pdo, string $op, array $d): ?array
{
    if (!str_starts_with($op, 'p6_')) { return null; }
    succ_p2_ensure($pdo); succ_p6_ensure($pdo);
    return match ($op) {
        'p6_gap_set' => succ_p6_gap_set($pdo, $d),
        'p6_meta_save' => succ_p6_meta_save($pdo, $d),
        'p6_example_open' => succ_p6_example_open($pdo),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
