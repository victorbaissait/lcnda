<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ⚖️ Dossiers de succession, quatorze ajouts : l'onglet « 🧮 Succession » d'un dossier et deux tableaux du cabinet.
 * Écrans : assets/js/heritage-successoral-plus4.js ; calculs sans écran : heritage-successoral-plus4-core.js ;
 * bloc partagé « ⚖️ Dossier de succession » (enquêtes et fiches) : assets/js/heritage-blocs-succ.js + sd_* plus bas ;
 * essai : tests/test-successoral-plus4.js.
 *
 *  1 📄 brouillon de la déclaration de succession (2705) : un tableau rempli d'après le dossier, à recopier à la main
 *  2 🛡 assurances-vie (à part de la succession) · 3 🧾 inventaire de l'actif et du passif (l'actif net nourrit les parts en euros)
 *  4 🏡 biens immobiliers (références cadastrales, lien vers le cadastre de l'app) · 5 🎁 donations antérieures (rapport)
 *  6 🔮 « et si… » (le moteur de dévolution existant, rien n'est gardé avant « Appliquer ») · 7 ✍️ options des héritiers
 *  8 🧒 héritier mineur ou protégé · 9 📅 rendez-vous (les 📞 Échanges, la frise du journal, un rappel de l'app)
 *  10 🗺 pièces à obtenir par mairie ou archives · 11 bloc partagé · 12 📋 modèles de dossier
 *  13 📊 rentabilité (temps et facturé, par dossier et par mois) · 14 📅 rapport annuel du cabinet (imprimable, CSV)
 *
 * Rangement : une table succ_p4_items (une ligne par élément, data_json vérifié par succ_p3_clean_rules) et la clé « p4 » de
 * succ_cases.options_json (le modèle choisi). Pas de migration numérotée : succ_p4_ensure() crée ce qui manque.
 * Aucun taux ni article inventé : les règles fiscales sont des liens ↗ vers Légifrance et impots.gouv.fr, « à vérifier ».
 * Mode consultation : rien (successoral_api_get / _post refusent tout) ; le bloc partagé masque les vivants, les fiches
 * confidentielles, les héritiers et les montants. Données d'exemple : fictives.
 */

const SUCC_P4_PROTECT_STEPS = ['jugement', 'pouvoir', 'juge_option', 'juge_partage', 'assistance', 'compte', 'notaire'];
const SUCC_P4_TOOLS = [
    'av' => ['assureur' => 'text:200', 'contrat' => 'text:120', 'souscrit' => 'date', 'benef' => 'parts', 'primes_avant' => 'cents', 'primes_apres' => 'cents', 'capital' => 'cents',
        'status' => 'enum:a_verifier,declare,verse', 'note' => 'multi:1000'],
    'actif' => ['kind' => 'enum:bien,compte,dette,funeraire', 'label' => 'text:200', 'org' => 'text:200', 'amount_cents' => 'cents', 'proof' => 'text:200', 'note' => 'multi:1000'],
    'immo' => ['label' => 'text:200', 'nature' => 'enum:maison,appartement,terrain,bois,agricole,autre', 'commune' => 'text:120', 'cp' => 'text:10', 'section' => 'text:3', 'numero' => 'text:5',
        'value_cents' => 'cents', 'to' => 'parts', 'note' => 'multi:1000'],
    'don' => ['day' => 'date', 'person_id' => 'int', 'donee' => 'text:200', 'kind' => 'enum:don_manuel,donation_notariee,donation_partage,present_usage,autre', 'value_then' => 'cents', 'value_now' => 'cents',
        'rapportable' => 'enum:a_verifier,oui,non', 'note' => 'multi:1000'],
    'option' => ['person_id' => 'int', 'name' => 'text:200', 'choice' => 'enum:attente,pure_simple,actif_net,renonciation', 'day' => 'date', 'sommation' => 'date', 'note' => 'multi:1000'],
    'protect' => ['person_id' => 'int', 'name' => 'text:200', 'mesure' => 'enum:minorite,tutelle,curatelle,habilitation,mandat,autre', 'rep' => 'text:200', 'juge' => 'text:200',
        'done' => 'list:' . 'jugement,pouvoir,juge_option,juge_partage,assistance,compte,notaire', 'note' => 'multi:1000'],
];
const SUCC_P4_NEED = ['av' => ['assureur'], 'actif' => ['label'], 'immo' => ['label'], 'don' => [], 'option' => [], 'protect' => []];
/** 📋 les modèles de dossier : des étapes datées (succ_deadlines) à partir de l'ouverture */
const SUCC_P4_TEMPLATES = [
    'simple' => [['+7', 'Obtenir l’acte de décès'], ['+30', 'Établir l’arbre de dévolution'], ['+45', 'Retrouver et contacter les héritiers'], ['+75', 'Contrats de révélation signés'], ['+90', 'Remise du dossier au notaire', 'remise']],
    'etranger' => [['+7', 'Obtenir l’acte de décès'], ['+21', 'Demander les actes au Service central d’état civil (Nantes)'], ['+30', 'Écrire au consulat du pays de résidence'],
        ['+45', 'Apostille ou légalisation des actes étrangers'], ['+60', 'Traductions par un traducteur assermenté'], ['+90', 'Contrats de révélation signés'], ['+120', 'Remise du dossier au notaire', 'remise']],
    'vacante' => [['+7', 'Constater qu’aucun héritier n’est connu ou que tous renoncent'], ['+30', 'Requête au juge pour la curatelle (succession vacante)'], ['+60', 'Curateur nommé : transmettre le dossier'],
        ['+90', 'Inventaire et publicité'], ['+180', 'Suivi de la réalisation de l’actif']],
];

/* ═════════ Les tables (sans migration numérotée) ═════════ */
function succ_p4_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (!empty($done[$k])) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS succ_p4_items (id INTEGER PRIMARY KEY AUTOINCREMENT, case_id INTEGER NOT NULL, tool TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL DEFAULT '{}', deleted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_succ_p4_items ON succ_p4_items(case_id, tool, pos)');
    $done[$k] = true;
}

/* ═════════ Vérifier ═════════ */
function succ_p4_clean(string $tool, mixed $data): array
{
    if (!isset(SUCC_P4_TOOLS[$tool])) { throw new LcndaBadInput('Outil inconnu.'); }
    $out = succ_p3_clean_rules(SUCC_P4_TOOLS[$tool], SUCC_P4_NEED[$tool], $data);
    if (in_array($tool, ['option', 'protect'], true) && !$out['person_id'] && $out['name'] === '') { throw new LcndaBadInput('Choisis un héritier ou tape un nom.'); }
    if ($tool === 'don' && !$out['person_id'] && $out['donee'] === '') { throw new LcndaBadInput('Choisis le donataire ou tape son nom.'); }
    if ($tool === 'immo') { $out['section'] = strtoupper($out['section']); }
    foreach (['amount_cents', 'value_cents', 'capital', 'primes_avant', 'primes_apres', 'value_then', 'value_now'] as $f) {
        if (array_key_exists($f, $out) && $out[$f] !== null && $out[$f] < 0) { throw new LcndaBadInput('Un montant ne peut pas être négatif ici.'); }
    }
    return $out;
}

/* ═════════ Lire ═════════ */
function succ_p4_items(PDO $pdo, int $caseId): array
{
    $s = $pdo->prepare('SELECT id, tool, pos, data_json, updated_at FROM succ_p4_items WHERE case_id=? AND deleted_at IS NULL ORDER BY tool, pos, id'); $s->execute([$caseId]);
    $out = array_fill_keys(array_keys(SUCC_P4_TOOLS), []);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (!isset($out[$r['tool']])) { continue; }
        $d = json_decode((string) $r['data_json'], true);
        $out[$r['tool']][] = ['id' => (int) $r['id'], 'pos' => (int) $r['pos'], 'updated_at' => (string) $r['updated_at']] + (is_array($d) ? $d : []);
    }
    return $out;
}
/** 🏡 la parcelle du cadastre de l'app qui correspond (même section, même numéro, même commune) : son id, sinon rien */
function succ_p4_parcels(PDO $pdo, array $immo): array
{
    if (!$immo || !succ_p2_has($pdo, 'cadastre_parcels')) { return []; }
    $out = [];
    $s = $pdo->prepare("SELECT id FROM cadastre_parcels WHERE upper(section)=? AND ltrim(numero,'0')=ltrim(?,'0') AND (commune_name=? COLLATE NOCASE OR ?='') ORDER BY id LIMIT 1");
    foreach ($immo as $b) {
        if (($b['section'] ?? '') === '' || ($b['numero'] ?? '') === '') { continue; }
        $s->execute([strtoupper((string) $b['section']), (string) $b['numero'], (string) ($b['commune'] ?? ''), (string) ($b['commune'] ?? '')]);
        $id = (int) $s->fetchColumn(); if ($id) { $out[(string) $b['id']] = $id; }
    }
    return $out;
}
function succ_p4_case_extra(PDO $pdo, int $id, array $r): array
{
    succ_p4_ensure($pdo);
    $o = json_decode((string) $r['options_json'], true);
    $items = succ_p4_items($pdo, $id);
    return ['items' => $items, 'tpl' => is_array($o) ? (string) ($o['p4']['tpl'] ?? '') : '', 'parcels' => (object) succ_p4_parcels($pdo, $items['immo'])];
}

/* ═════════ Écrire ═════════ */
function succ_p4_item_save(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p3_case_open($pdo, $cid);
    $tool = (string) ($d['tool'] ?? '');
    $data = succ_p4_clean($tool, $d['data'] ?? []);
    $id = safe_int($d['id'] ?? 0);
    $json = json_encode($data, JSON_UNESCAPED_UNICODE);
    if ($id) {
        $s = $pdo->prepare('SELECT data_json FROM succ_p4_items WHERE id=? AND case_id=? AND tool=? AND deleted_at IS NULL'); $s->execute([$id, $cid, $tool]);
        $prev = $s->fetchColumn(); if ($prev === false) { throw new LcndaBadInput('Ligne introuvable.'); }
        $pdo->prepare('UPDATE succ_p4_items SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$json, $id]);
        return ['id' => $id, 'prev' => json_decode((string) $prev, true) ?: new stdClass()];
    }
    $n = (int) $pdo->query('SELECT COUNT(*) FROM succ_p4_items WHERE deleted_at IS NULL AND case_id=' . $cid)->fetchColumn();
    if ($n >= 2000) { throw new LcndaBadInput('Trop de lignes dans ce dossier.'); }
    $s = $pdo->prepare('SELECT COALESCE(MAX(pos), 0) FROM succ_p4_items WHERE case_id=? AND tool=?'); $s->execute([$cid, $tool]);
    $pdo->prepare('INSERT INTO succ_p4_items(case_id, tool, pos, data_json) VALUES(?,?,?,?)')->execute([$cid, $tool, (int) $s->fetchColumn() + 1, $json]);
    return ['id' => (int) $pdo->lastInsertId(), 'prev' => null];
}
function succ_p4_item_undo_edit(PDO $pdo, array $d): array
{
    return succ_p4_item_save($pdo, ['case_id' => $d['case_id'] ?? 0, 'tool' => $d['tool'] ?? '', 'id' => safe_int($d['id'] ?? 0) ?: -1, 'data' => $d['prev'] ?? []]);
}
function succ_p4_item_delete(PDO $pdo, array $d, bool $restore): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p3_case_open($pdo, $cid); $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('UPDATE succ_p4_items SET deleted_at=' . ($restore ? 'NULL' : 'CURRENT_TIMESTAMP') . ', updated_at=CURRENT_TIMESTAMP WHERE id=? AND case_id=? AND deleted_at IS ' . ($restore ? 'NOT NULL' : 'NULL'));
    $s->execute([$id, $cid]);
    if (!$s->rowCount()) { if ($restore) { return ['already' => true]; } throw new LcndaBadInput('Ligne introuvable.'); }
    return ['id' => $id];
}

/* ═════════ 📋 Modèles de dossier ═════════ */
function succ_p4_add_days(string $iso, int $days): string { return succ_date_ok($iso) ? date('Y-m-d', strtotime($iso . ' ' . ($days >= 0 ? '+' : '') . $days . ' days')) : date('Y-m-d', strtotime(($days >= 0 ? '+' : '') . $days . ' days')); }
function succ_p4_tpl_apply(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); $c = succ_p3_case_open($pdo, $cid);
    $tpl = (string) ($d['tpl'] ?? '');
    if (!isset(SUCC_P4_TEMPLATES[$tpl])) { throw new LcndaBadInput('Modèle inconnu.'); }
    $from = succ_date_ok((string) $c['opened_at']) ? (string) $c['opened_at'] : date_ici('Y-m-d');
    $ids = [];
    $ins = $pdo->prepare('INSERT INTO succ_deadlines(case_id, due, label, kind) VALUES(?,?,?,?)');
    foreach (SUCC_P4_TEMPLATES[$tpl] as $st) {
        $ins->execute([$cid, succ_p4_add_days($from, (int) $st[0]), '📋 ' . $st[1], $st[2] ?? 'autre']); $ids[] = (int) $pdo->lastInsertId();
    }
    $o = succ_p2_options($pdo, $cid); $prev = $o; $o['p4'] = ['tpl' => $tpl] + (is_array($o['p4'] ?? null) ? $o['p4'] : []); $o['p4']['tpl'] = $tpl;
    if ($tpl === 'vacante') { $p3 = is_array($o['p3'] ?? null) ? $o['p3'] : []; $vac = is_array($p3['vac'] ?? null) ? $p3['vac'] : ['steps' => [], 'note' => '']; $vac['on'] = 1; $p3['vac'] = $vac; $o['p3'] = $p3; }
    succ_p2_options_save($pdo, $cid, $o);
    $label = ['simple' => 'succession simple', 'etranger' => 'héritiers à l’étranger', 'vacante' => 'succession vacante'][$tpl];
    succ_journal($pdo, $cid, 'other', 'Modèle de dossier appliqué : ' . $label . ' (' . count($ids) . ' étape(s))');
    return ['ids' => $ids, 'prev_options' => $prev ?: new stdClass()];
}
function succ_p4_tpl_undo(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_row($pdo, $cid);
    $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? $d['ids'] : [])));
    if ($ids) { $pdo->prepare('UPDATE succ_deadlines SET deleted_at=CURRENT_TIMESTAMP WHERE case_id=? AND id IN (' . implode(',', $ids) . ')')->execute([$cid]); }
    if (is_array($d['prev_options'] ?? null)) {
        $o = succ_p2_options($pdo, $cid); $p = $d['prev_options'];
        $o['p4'] = is_array($p['p4'] ?? null) ? ['tpl' => (string) ($p['p4']['tpl'] ?? '')] : [];
        if (isset($p['p3']['vac']) && is_array($p['p3']['vac'])) { $o['p3']['vac']['on'] = !empty($p['p3']['vac']['on']) ? 1 : 0; } elseif (isset($o['p3']['vac'])) { $o['p3']['vac']['on'] = 0; }
        succ_p2_options_save($pdo, $cid, $o);
    }
    succ_journal($pdo, $cid, 'other', 'Modèle de dossier annulé');
    return ['ok' => true];
}

/* ═════════ 📅 Un rappel de l'app pour un échange (standalone_reminders, comme les autres outils) ═════════ */
function succ_p4_remind(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); $c = succ_p2_case_open($pdo, $cid);
    $due = (string) ($d['due'] ?? ''); if (!succ_date_ok($due)) { throw new LcndaBadInput('Date incorrecte.'); }
    $what = succ_txt($d['what'] ?? '', 200); if ($what === '') { $what = 'Prochaine étape'; }
    // jamais le nom d'un héritier : le n° du dossier et l'étape tapée
    $title = 'Succession ' . $c['number'] . ' : ' . $what;
    $hasCat = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('standalone_reminders') WHERE name='reminder_category'")->fetchColumn();
    if ($hasCat) { $pdo->prepare("INSERT INTO standalone_reminders(title, notes, reminder_mode, reminder_due_at, reminder_category) VALUES(?,?,'on',?,'Successions')")->execute([$title, 'Voir le dossier de succession ' . $c['number'] . ' (📅 Rendez-vous).', $due]); }
    else { $pdo->prepare("INSERT INTO standalone_reminders(title, notes, reminder_mode, reminder_due_at) VALUES(?,?,'on',?)")->execute([$title, 'Voir le dossier de succession ' . $c['number'] . ' (📅 Rendez-vous).', $due]); }
    return ['id' => (int) $pdo->lastInsertId(), 'title' => $title];
}
function succ_p4_remind_undo(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); $c = succ_row($pdo, $cid);
    $pdo->prepare('DELETE FROM standalone_reminders WHERE id=? AND title LIKE ?')->execute([safe_int($d['id'] ?? 0), 'Succession ' . $c['number'] . ' : %']);
    return ['ok' => true];
}

/* ═════════ 🗺 Pièces à obtenir : les communes placées d'après la base de l'app (rien n'est cherché en ligne) ═════════ */
function succ_p4_places(PDO $pdo, array $g): array
{
    succ_row($pdo, safe_int($g['case_id'] ?? 0));
    $names = array_slice(array_values(array_unique(array_filter(array_map(static fn($x) => trim((string) $x), explode('|', (string) ($g['cities'] ?? '')))))), 0, 60);
    $pts = []; $off = [];
    foreach ($names as $n) { $p = succ_p2_commune_point($pdo, mb_substr($n, 0, 120), ''); if ($p) { $pts[] = ['city' => $n, 'lat' => $p['lat'], 'lon' => $p['lon']]; } else { $off[] = $n; } }
    return ['points' => $pts, 'off' => $off];
}

/* ═════════ 📊 Rentabilité et 📅 rapport annuel : le temps (💶 Temps et frais), le facturé (🧾 factures) ═════════ */
function succ_p4_invoices(PDO $pdo): array
{
    $out = [];
    try {
        $b = succ_inv_pdo($pdo);
        if (!succ_p2_has($b, 'succ_invoices')) { return []; }
        [$vis, $vp] = succ_inv_visible_sql();
        $s = $b->prepare("SELECT day, total_ht, total_ttc, paid_on, case_number FROM succ_invoices WHERE number<>'' AND kind IN ('facture','avoir') AND $vis"); $s->execute($vp);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[] = ['day' => (string) $r['day'], 'ht' => (int) $r['total_ht'], 'ttc' => (int) $r['total_ttc'], 'paid' => (string) $r['paid_on'] !== '', 'case' => (string) $r['case_number']]; }
    } catch (Throwable $_) {}
    return $out;
}
function succ_p4_closed_on(PDO $pdo, int $cid): string
{
    $s = $pdo->prepare("SELECT MIN(at) FROM succ_journal WHERE case_id=? AND kind='state' AND (text LIKE '%→ Clos%' OR text LIKE '%→ Remis au notaire%')"); $s->execute([$cid]);
    return substr((string) $s->fetchColumn(), 0, 10);
}
function succ_p4_cases(PDO $pdo): array
{
    $rows = $pdo->query("SELECT id, number, title, state, opened_at, created_at, updated_at, snapshot_json FROM succ_cases WHERE deleted_at IS NULL" . (function_exists('succ_p6_real') ? succ_p6_real($pdo) : '') . " ORDER BY number")->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $c) {
        $snap = json_decode((string) $c['snapshot_json'], true);
        $closed = in_array($c['state'], ['clos', 'archive', 'remis'], true) ? (succ_p4_closed_on($pdo, (int) $c['id']) ?: jour_note((string) $c['updated_at'])) : '';
        $out[] = ['id' => (int) $c['id'], 'number' => (string) $c['number'], 'title' => (string) $c['title'], 'state' => (string) $c['state'], 'opened' => (string) ($c['opened_at'] ?: jour_note((string) $c['created_at'])),
            'closed' => $closed, 'heirs' => is_array($snap['shares'] ?? null) ? count($snap['shares']) : 0];
    }
    return $out;
}
function succ_p4_dashboard(PDO $pdo, array $g): array
{
    $year = preg_match('/^\d{4}$/', (string) ($g['year'] ?? '')) ? (string) $g['year'] : '';
    $in = static fn(string $d) => $d !== '' && ($year === '' || str_starts_with($d, $year));
    $cases = succ_p4_cases($pdo); $byNum = [];
    foreach ($cases as $i => $c) { $cases[$i] += ['minutes' => 0, 'costs' => 0, 'ht' => 0, 'ttc' => 0]; $byNum[$c['number']] = $i; }
    $months = [];
    $m = static function (string $d) use (&$months): string { $k = substr($d, 0, 7); $months[$k] ??= ['month' => $k, 'minutes' => 0, 'ht' => 0, 'ttc' => 0]; return $k; };
    $idx = array_flip(array_column($cases, 'id'));
    foreach ($pdo->query("SELECT case_id, kind, day, minutes, amount_cents, created_at FROM succ_fees WHERE deleted_at IS NULL AND kind IN ('time','cost')")->fetchAll(PDO::FETCH_ASSOC) as $f) {
        $i = $idx[(int) $f['case_id']] ?? null; if ($i === null) { continue; }
        $day = (string) ($f['day'] ?: jour_note((string) $f['created_at'])); if (!$in($day)) { continue; }
        if ($f['kind'] === 'time') { $cases[$i]['minutes'] += (int) $f['minutes']; $months[$m($day)]['minutes'] += (int) $f['minutes']; } else { $cases[$i]['costs'] += (int) $f['amount_cents']; }
    }
    foreach (succ_p4_invoices($pdo) as $v) {
        if (!$in($v['day'])) { continue; }
        $k = $m($v['day']); $months[$k]['ht'] += $v['ht']; $months[$k]['ttc'] += $v['ttc'];
        $i = $byNum[$v['case']] ?? null; if ($i !== null) { $cases[$i]['ht'] += $v['ht']; $cases[$i]['ttc'] += $v['ttc']; }
    }
    ksort($months);
    $cases = array_values(array_filter($cases, static fn($c) => $c['minutes'] || $c['ht'] || $c['costs']));
    usort($cases, static fn($a, $b) => [$b['ht'], $b['minutes']] <=> [$a['ht'], $a['minutes']]);
    $tot = ['minutes' => array_sum(array_column($cases, 'minutes')), 'ht' => array_sum(array_column($months, 'ht')), 'ttc' => array_sum(array_column($months, 'ttc')), 'costs' => array_sum(array_column($cases, 'costs'))];
    return ['year' => $year, 'cases' => array_map(static fn($c) => array_intersect_key($c, array_flip(['id', 'number', 'title', 'state', 'minutes', 'costs', 'ht', 'ttc'])), $cases), 'months' => array_values($months), 'total' => $tot,
        'years' => succ_p4_years($pdo)];
}
function succ_p4_years(PDO $pdo): array
{
    $ys = [date_ici('Y')];
    foreach ($pdo->query("SELECT DISTINCT substr(COALESCE(NULLIF(opened_at,''), created_at),1,4) FROM succ_cases WHERE deleted_at IS NULL" . (function_exists('succ_p6_real') ? succ_p6_real($pdo) : ''))->fetchAll(PDO::FETCH_COLUMN) as $y) { if (preg_match('/^\d{4}$/', (string) $y)) { $ys[] = (string) $y; } }
    $ys = array_values(array_unique($ys)); rsort($ys); return $ys;
}
function succ_p4_report(PDO $pdo, array $g): array
{
    $year = preg_match('/^\d{4}$/', (string) ($g['year'] ?? '')) ? (string) $g['year'] : date_ici('Y');
    $cases = succ_p4_cases($pdo);
    $opened = array_values(array_filter($cases, static fn($c) => str_starts_with($c['opened'], $year)));
    $closed = array_values(array_filter($cases, static fn($c) => $c['closed'] !== '' && str_starts_with($c['closed'], $year)));
    $active = array_values(array_filter($cases, static fn($c) => $c['opened'] <= $year . '-12-31' && ($c['closed'] === '' || $c['closed'] >= $year . '-01-01')));
    $durations = array_map(static fn($c) => max(0, (int) round((strtotime($c['closed']) - strtotime($c['opened'])) / 86400)), array_filter($closed, static fn($c) => succ_date_ok($c['opened'])));
    $dash = succ_p4_dashboard($pdo, ['year' => $year]);
    $months = [];
    for ($i = 1; $i <= 12; $i++) { $k = sprintf('%s-%02d', $year, $i); $months[$k] = ['month' => $k, 'opened' => 0, 'closed' => 0, 'minutes' => 0, 'ht' => 0]; }
    foreach ($opened as $c) { $k = substr($c['opened'], 0, 7); if (isset($months[$k])) { $months[$k]['opened']++; } }
    foreach ($closed as $c) { $k = substr($c['closed'], 0, 7); if (isset($months[$k])) { $months[$k]['closed']++; } }
    foreach ($dash['months'] as $m) { if (isset($months[$m['month']])) { $months[$m['month']]['minutes'] = $m['minutes']; $months[$m['month']]['ht'] = $m['ht']; } }
    return ['year' => $year, 'opened' => count($opened), 'closed' => count($closed), 'active' => count($active), 'heirs' => array_sum(array_column($active, 'heirs')),
        'ht' => $dash['total']['ht'], 'ttc' => $dash['total']['ttc'], 'minutes' => $dash['total']['minutes'], 'avg_days' => $durations ? (int) round(array_sum($durations) / count($durations)) : null,
        'months' => array_values($months), 'years' => $dash['years']];
}

/* ═════════ API ═════════ */
function succ_p4_get(PDO $pdo, string $op, array $g): ?array
{
    if (!str_starts_with($op, 'p4_')) { return null; }
    succ_p2_ensure($pdo); succ_p3_ensure($pdo); succ_p4_ensure($pdo);
    return match ($op) {
        'p4_case' => (static function () use ($pdo, $g) { $c = succ_row($pdo, safe_int($g['case_id'] ?? 0)); return succ_p4_case_extra($pdo, (int) $c['id'], $c); })(),
        'p4_places' => succ_p4_places($pdo, $g),
        'p4_dashboard' => succ_p4_dashboard($pdo, $g),
        'p4_report' => succ_p4_report($pdo, $g),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
function succ_p4_post(PDO $pdo, string $op, array $d): ?array
{
    if (!str_starts_with($op, 'p4_')) { return null; }
    succ_p2_ensure($pdo); succ_p3_ensure($pdo); succ_p4_ensure($pdo);
    return match ($op) {
        'p4_item_save' => succ_p4_item_save($pdo, $d),
        'p4_item_undo_edit' => succ_p4_item_undo_edit($pdo, $d),
        'p4_item_delete' => succ_p4_item_delete($pdo, $d, false),
        'p4_item_restore' => succ_p4_item_delete($pdo, $d, true),
        'p4_tpl_apply' => succ_p4_tpl_apply($pdo, $d),
        'p4_tpl_undo' => succ_p4_tpl_undo($pdo, $d),
        'p4_remind' => succ_p4_remind($pdo, $d),
        'p4_remind_undo' => succ_p4_remind_undo($pdo, $d),
        'p4_print' => (static function () use ($pdo, $d) { $cid = safe_int($d['case_id'] ?? 0); if ($cid) { succ_row($pdo, $cid); } if (function_exists('succ_p2_access')) { succ_p2_access($pdo, 'print', $cid, 'succ_p4_' . preg_replace('/[^a-z0-9]/', '', (string) ($d['what'] ?? ''))); } return ['ok' => true]; })(),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}

/** 🧾 l'actif net du dossier, comme l'inventaire de l'écran (heritage-successoral-plus4-core.js, inventory) : les lignes de
 *  l'inventaire, les biens immobiliers, et ce que la 🧰 Boîte à outils connaît déjà (biens en indivision, comptes trouvés hors
 *  assurance-vie, dettes non payées). En centimes ; null si rien n'est chiffré. */
function succ_p4_net(PDO $pdo, int $cid): ?int
{
    $actif = 0; $passif = 0; $any = false;
    $rows = static function (string $t, string $tool) use ($pdo, $cid): array { if (!succ_p2_has($pdo, $t)) { return []; } $s = $pdo->prepare("SELECT data_json FROM $t WHERE case_id=? AND tool=? AND deleted_at IS NULL"); $s->execute([$cid, $tool]); return array_map(static fn($j) => json_decode((string) $j, true) ?: [], $s->fetchAll(PDO::FETCH_COLUMN)); };
    foreach ($rows('succ_p4_items', 'actif') as $x) { if (!isset($x['amount_cents']) || $x['amount_cents'] === null) { continue; } $any = true; if (in_array($x['kind'] ?? '', ['dette', 'funeraire'], true)) { $passif += (int) $x['amount_cents']; } else { $actif += (int) $x['amount_cents']; } }
    foreach ($rows('succ_p4_items', 'immo') as $x) { if (($x['value_cents'] ?? null) !== null) { $any = true; $actif += (int) $x['value_cents']; } }
    foreach ($rows('succ_p3_items', 'bien') as $x) { if (($x['value_cents'] ?? null) !== null) { $any = true; $actif += (int) $x['value_cents']; } }
    foreach ($rows('succ_p3_items', 'compte') as $x) { if (($x['status'] ?? '') === 'trouve' && ($x['kind'] ?? '') !== 'assurance_vie' && ($x['amount_cents'] ?? null) !== null) { $any = true; $actif += (int) $x['amount_cents']; } }
    foreach ($rows('succ_p3_items', 'dette') as $x) { if (($x['status'] ?? '') !== 'payee' && ($x['amount_cents'] ?? null) !== null) { $any = true; $passif += (int) $x['amount_cents']; } }
    return $any ? $actif - $passif : null;
}

/* ═════════ Déplacer ou archiver dans un fichier : l'onglet suit le dossier ═════════ */
function succ_p4_bundle(PDO $pdo, int $caseId): array
{
    if (!succ_p2_has($pdo, 'succ_p4_items')) { return []; }
    $s = $pdo->prepare('SELECT * FROM succ_p4_items WHERE case_id=? AND deleted_at IS NULL'); $s->execute([$caseId]);
    return ['p4_items' => $s->fetchAll(PDO::FETCH_ASSOC)];
}
function succ_p4_bundle_import(PDO $to, array $b, int $caseId, array $pmap): void
{
    if (!$caseId || empty($b['p4_items'])) { return; }
    succ_p4_ensure($to);
    foreach ((array) $b['p4_items'] as $r) {
        if (!is_array($r) || !isset(SUCC_P4_TOOLS[(string) ($r['tool'] ?? '')])) { continue; }
        $j = json_decode((string) ($r['data_json'] ?? ''), true); if (!is_array($j)) { continue; }
        if (!empty($j['person_id'])) { $j['person_id'] = $pmap[(int) $j['person_id']] ?? null; }
        foreach (['benef', 'to'] as $k) { foreach ((array) ($j[$k] ?? []) as $i => $p) { if (is_array($p) && !empty($p['person_id'])) { $j[$k][$i]['person_id'] = $pmap[(int) $p['person_id']] ?? null; } } }
        try { $data = succ_p4_clean((string) $r['tool'], $j); } catch (Throwable $_) { continue; }
        $to->prepare('INSERT INTO succ_p4_items(case_id, tool, pos, data_json) VALUES(?,?,?,?)')->execute([$caseId, (string) $r['tool'], safe_int($r['pos'] ?? 0), json_encode($data, JSON_UNESCAPED_UNICODE)]);
    }
}
