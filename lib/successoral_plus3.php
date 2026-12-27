<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ⚖️ Successoral, dix outils de plus : 🧰 l'onglet « Boîte à outils » d'un dossier de succession.
 * Écrans : assets/js/heritage-successoral-plus3.js ; calculs sans écran : heritage-successoral-plus3-core.js ;
 * essai : tests/test-successoral-plus3.js.
 *
 *  1 🏦 comptes et contrats oubliés (liste de contrôle, demandes ; liens ↗ Ciclade et Agira, rien n'est envoyé)
 *  2 🌍 héritiers à l'étranger (pays, pièces : apostille, traduction assermentée, consulat ; état)
 *  3 🏠 biens en indivision (quotes-parts : la somme doit faire 1, sinon un avertissement — jamais un refus)
 *  4 🏚 succession vacante (étapes : curateur, Domaine / DNID ; liens ↗ service-public.fr)
 *  5 💼 rentabilité du dossier (temps, frais, honoraires attendus : un repère)
 *  6 🗄 conservation des pièces après la clôture (RGPD) : date de fin, liste des dossiers à purger, purge avec ↶ Annuler
 *  7 ⚱️ concessions funéraires · 8 🧾 dettes et créanciers (total et actif) · 9 🤝 désaccords entre héritiers (journal daté)
 *  10 🧭 tournée de visites (ordre, impression, plan à la commune tiré de la base : aucune adresse envoyée en ligne)
 *
 * Rangement : une table succ_p3_items (une ligne par élément, data_json vérifié champ par champ) et la clé « p3 » de
 * succ_cases.options_json (liste de contrôle, étapes, honoraires attendus, conservation). Pas de migration numérotée :
 * succ_p3_ensure() crée ce qui manque. La purge garde une copie 15 minutes (↶ Annuler), puis l'efface pour de bon.
 * Mode consultation : rien (successoral_api_get / _post refusent tout). Données d'exemple : fictives.
 */

const SUCC_P3_TOOLS = [
    'compte' => ['kind' => 'enum:banque,assurance_vie,livret,epargne_salariale,retraite,coffre,titres,autre', 'org' => 'text:200', 'ref' => 'text:120',
        'status' => 'enum:a_chercher,demande,attente,trouve,rien', 'asked_on' => 'date', 'answer_on' => 'date', 'amount_cents' => 'cents', 'note' => 'multi:1000'],
    'etranger' => ['person_id' => 'int', 'name' => 'text:200', 'country' => 'text:100', 'needs' => 'list:apostille,traduction,consulat,legalisation,procuration,acte_local',
        'done' => 'list:apostille,traduction,consulat,legalisation,procuration,acte_local', 'status' => 'enum:a_faire,en_cours,recu,termine', 'note' => 'multi:1000'],
    'bien' => ['label' => 'text:200', 'kind' => 'enum:immeuble,terrain,compte,meubles,parts_sociales,vehicule,autre', 'value_cents' => 'cents', 'parts' => 'parts', 'note' => 'multi:1000'],
    'conc' => ['cimetiere' => 'text:200', 'emplacement' => 'text:120', 'titulaire' => 'text:200', 'ayants' => 'multi:1000', 'duree' => 'enum:inconnue,15,30,50,temporaire,perpetuelle',
        'debut' => 'date', 'echeance' => 'date', 'note' => 'multi:1000'],
    'dette' => ['creancier' => 'text:200', 'nature' => 'text:200', 'amount_cents' => 'cents', 'status' => 'enum:a_verifier,declaree,contestee,payee', 'due' => 'date', 'note' => 'multi:1000'],
    'desac' => ['day' => 'date', 'subject' => 'text:300', 'parties' => 'text:300', 'step' => 'enum:note,amiable,courrier,mediation_proposee,mediation,accord,juge',
        'status' => 'enum:ouvert,apaise,resolu', 'note' => 'multi:1000'],
    'visite' => ['who' => 'text:200', 'address' => 'multi:300', 'cp' => 'text:10', 'city' => 'text:120', 'when' => 'date', 'purpose' => 'text:300', 'done' => 'bool'],
];
/** ce qui doit être tapé pour qu'une ligne ait un sens */
const SUCC_P3_NEED = ['compte' => ['org', 'kind'], 'etranger' => ['country'], 'bien' => ['label'], 'conc' => ['cimetiere'], 'dette' => ['creancier'], 'desac' => ['subject'], 'visite' => ['who']];
const SUCC_P3_ACCOUNTS = ['ciclade', 'agira', 'ficoba', 'ficovie', 'banques', 'epargne_salariale', 'retraite', 'coffre'];
const SUCC_P3_VAC_STEPS = ['constat', 'requete', 'curateur', 'inventaire', 'publicite', 'realisation', 'reddition'];
const SUCC_P3_UNDO_MINUTES = 15;

/* ═════════ Les tables (sans migration numérotée) ═════════ */
function succ_p3_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (empty($done[$k])) {
        $pdo->exec("CREATE TABLE IF NOT EXISTS succ_p3_items (id INTEGER PRIMARY KEY AUTOINCREMENT, case_id INTEGER NOT NULL, tool TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0,
            data_json TEXT NOT NULL DEFAULT '{}', deleted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_succ_p3_items ON succ_p3_items(case_id, tool, pos)');
        $pdo->exec("CREATE TABLE IF NOT EXISTS succ_p3_undo (token TEXT PRIMARY KEY, case_id INTEGER NOT NULL, bundle_json TEXT NOT NULL DEFAULT '', expires_at TEXT NOT NULL)");
        $done[$k] = true;
    }
    // ↶ passé le délai, la copie de la purge s'efface pour de bon
    $pdo->prepare('DELETE FROM succ_p3_undo WHERE expires_at < ?')->execute([gmdate('Y-m-d H:i:s')]);
}

/* ═════════ Vérifier ce que la page envoie ═════════ */
function succ_p3_cents(mixed $v): ?int
{
    if ($v === null || $v === '') { return null; }
    if (!is_numeric($v)) { throw new LcndaBadInput('Montant incorrect.'); }
    $n = (int) round((float) $v);
    if (abs($n) > 99_999_999_999) { throw new LcndaBadInput('Montant incorrect.'); }
    return $n;
}
function succ_p3_frac_ok(string $s): bool { return (bool) preg_match('/^\s*\d{1,9}(\s*\/\s*[1-9]\d{0,8}|[.,]\d{1,6})?\s*%?\s*$/', $s); }
function succ_p3_clean(string $tool, mixed $data): array
{
    if (!isset(SUCC_P3_TOOLS[$tool])) { throw new LcndaBadInput('Outil inconnu.'); }
    return succ_p3_clean_rules(SUCC_P3_TOOLS[$tool], SUCC_P3_NEED[$tool], $data);
}
/** une ligne vérifiée champ par champ d'après ses règles (aussi pour les outils de lib/successoral_plus4.php) */
function succ_p3_clean_rules(array $rules, array $need, mixed $data): array
{
    $d = is_array($data) ? $data : [];
    $out = [];
    foreach ($rules as $f => $rule) {
        $v = $d[$f] ?? null;
        [$type, $arg] = array_pad(explode(':', $rule, 2), 2, '');
        switch ($type) {
            case 'text': $out[$f] = succ_txt($v ?? '', (int) $arg); break;
            case 'multi': $out[$f] = succ_txt($v ?? '', (int) $arg, true); break;
            case 'enum': { $ok = explode(',', $arg); $s = is_scalar($v) ? (string) $v : ''; $out[$f] = in_array($s, $ok, true) ? $s : $ok[0]; break; }
            case 'date': { $s = is_scalar($v) ? trim((string) $v) : ''; if ($s !== '' && !succ_date_ok($s)) { throw new LcndaBadInput('Date incorrecte.'); } $out[$f] = $s; break; }
            case 'cents': $out[$f] = succ_p3_cents($v); break;
            case 'int': $out[$f] = max(0, safe_int($v)) ?: null; break;
            case 'bool': $out[$f] = !empty($v) && $v !== '0' ? 1 : 0; break;
            case 'list': { $ok = explode(',', $arg); $out[$f] = array_values(array_unique(array_filter(is_array($v) ? array_map(static fn($x) => is_scalar($x) ? (string) $x : '', $v) : [], static fn($x) => in_array($x, $ok, true)))); break; }
            case 'parts': {
                $rows = [];
                foreach (array_slice(is_array($v) ? array_values($v) : [], 0, 40) as $p) {
                    if (!is_array($p)) { continue; }
                    $name = succ_txt($p['name'] ?? '', 200); $frac = succ_txt($p['frac'] ?? '', 30); $pid = max(0, safe_int($p['person_id'] ?? 0)) ?: null;
                    if ($name === '' && $frac === '') { continue; }
                    if ($frac !== '' && !succ_p3_frac_ok($frac)) { throw new LcndaBadInput('Quote-part incorrecte : écris 1/3, 50 % ou 0,25.'); }
                    $rows[] = ['name' => $name, 'person_id' => $pid, 'frac' => $frac];
                }
                $out[$f] = $rows; break;
            }
        }
    }
    foreach ($need as $f) { if (($out[$f] ?? '') === '' || $out[$f] === null) { throw new LcndaBadInput('Il manque l’essentiel : remplis au moins le premier champ.'); } }
    return $out;
}

/* ═════════ Lire ═════════ */
function succ_p3_meta(PDO $pdo, int $caseId): array { $o = succ_p2_options($pdo, $caseId); return is_array($o['p3'] ?? null) ? $o['p3'] : []; }
function succ_p3_meta_put(PDO $pdo, int $caseId, array $p3): void { $o = succ_p2_options($pdo, $caseId); $o['p3'] = $p3; succ_p2_options_save($pdo, $caseId, $o); }
function succ_p3_items(PDO $pdo, int $caseId): array
{
    $s = $pdo->prepare('SELECT id, tool, pos, data_json, updated_at FROM succ_p3_items WHERE case_id=? AND deleted_at IS NULL ORDER BY tool, pos, id'); $s->execute([$caseId]);
    $out = array_fill_keys(array_keys(SUCC_P3_TOOLS), []);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (!isset($out[$r['tool']])) { continue; }
        $d = json_decode((string) $r['data_json'], true);
        $out[$r['tool']][] = ['id' => (int) $r['id'], 'pos' => (int) $r['pos'], 'updated_at' => (string) $r['updated_at']] + (is_array($d) ? $d : []);
    }
    return $out;
}
/** la date de clôture : celle tapée, sinon le dernier passage à « Clos » noté au journal ; '' tant que le dossier n'est pas clos */
function succ_p3_closed_on(PDO $pdo, array $c, array $meta): string
{
    if (!in_array((string) $c['state'], ['clos', 'archive'], true)) { return ''; }
    $typed = (string) ($meta['keep']['closed_on'] ?? '');
    if ($typed !== '' && succ_date_ok($typed)) { return $typed; }
    $s = $pdo->prepare("SELECT at FROM succ_journal WHERE case_id=? AND kind='state' AND text LIKE '%→ Clos%' ORDER BY at DESC, id DESC LIMIT 1"); $s->execute([(int) $c['id']]);
    $at = (string) $s->fetchColumn();
    if ($at === '') { $at = (string) ($c['archived_at'] ?? '') ?: (string) $c['updated_at']; }
    return jour_note($at);
}
function succ_p3_add_years(string $iso, int $years): string
{
    if (!succ_date_ok($iso)) { return ''; }
    [$y, $m, $d] = array_map('intval', explode('-', $iso));
    $y += $years; if ($m === 2 && $d === 29 && !checkdate(2, 29, $y)) { $d = 28; }
    return sprintf('%04d-%02d-%02d', $y, $m, $d);
}
function succ_p3_keep(PDO $pdo, array $c, ?array $meta = null): array
{
    $meta ??= succ_p3_meta($pdo, (int) $c['id']);
    $years = (int) ($meta['keep']['years'] ?? 0) ?: (int) succ_p2_set()['keep_years'];
    $closed = succ_p3_closed_on($pdo, $c, $meta);
    $until = $closed !== '' ? succ_p3_add_years($closed, $years) : '';
    return ['years' => $years, 'years_own' => (int) ($meta['keep']['years'] ?? 0) > 0, 'closed_on' => $closed, 'closed_typed' => (string) ($meta['keep']['closed_on'] ?? ''),
        'until' => $until, 'due' => $until !== '' && $until <= date_ici('Y-m-d') && empty($meta['purged_at']), 'purged_at' => (string) ($meta['purged_at'] ?? '')];
}
function succ_p3_case_extra(PDO $pdo, int $id, array $r): array
{
    succ_p3_ensure($pdo);
    $o = json_decode((string) $r['options_json'], true);
    $meta = is_array($o) && is_array($o['p3'] ?? null) ? $o['p3'] : [];
    return ['items' => succ_p3_items($pdo, $id), 'accounts' => (object) ($meta['accounts'] ?? []), 'vac' => (object) ($meta['vac'] ?? []), 'rent' => (object) ($meta['rent'] ?? []),
        'actif' => $meta['actif'] ?? null, 'keep' => succ_p3_keep($pdo, $r, $meta)];
}

/* ═════════ Écrire ═════════ */
/** un dossier où la boîte à outils s'écrit : ni archivé, ni purgé (après une purge, seul ↶ remet les lignes) */
function succ_p3_case_open(PDO $pdo, int $id): array
{
    $c = succ_p2_case_open($pdo, $id);
    if (!empty(succ_p3_meta($pdo, $id)['purged_at'])) { throw new LcndaBadInput('Ce dossier est purgé : sa boîte à outils ne se remplit plus.'); }
    return $c;
}
function succ_p3_item_save(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p3_case_open($pdo, $cid);
    $tool = (string) ($d['tool'] ?? '');
    $data = succ_p3_clean($tool, $d['data'] ?? []);
    $id = safe_int($d['id'] ?? 0);
    $json = json_encode($data, JSON_UNESCAPED_UNICODE);
    if ($id) {
        $s = $pdo->prepare('SELECT data_json FROM succ_p3_items WHERE id=? AND case_id=? AND tool=? AND deleted_at IS NULL'); $s->execute([$id, $cid, $tool]);
        $prev = $s->fetchColumn(); if ($prev === false) { throw new LcndaBadInput('Ligne introuvable.'); }
        $pdo->prepare('UPDATE succ_p3_items SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$json, $id]);
        return ['id' => $id, 'prev' => json_decode((string) $prev, true) ?: new stdClass()];
    }
    $s = $pdo->prepare('SELECT COALESCE(MAX(pos), 0) FROM succ_p3_items WHERE case_id=? AND tool=?'); $s->execute([$cid, $tool]);
    $n = (int) $pdo->query('SELECT COUNT(*) FROM succ_p3_items WHERE deleted_at IS NULL AND case_id=' . $cid)->fetchColumn();
    if ($n >= 2000) { throw new LcndaBadInput('Trop de lignes dans ce dossier.'); }
    $pdo->prepare('INSERT INTO succ_p3_items(case_id, tool, pos, data_json) VALUES(?,?,?,?)')->execute([$cid, $tool, (int) $s->fetchColumn() + 1, $json]);
    return ['id' => (int) $pdo->lastInsertId(), 'prev' => null];
}
/** ↶ d'une modification : les valeurs d'avant, vérifiées comme une saisie */
function succ_p3_item_undo_edit(PDO $pdo, array $d): array
{
    return succ_p3_item_save($pdo, ['case_id' => $d['case_id'] ?? 0, 'tool' => $d['tool'] ?? '', 'id' => safe_int($d['id'] ?? 0) ?: -1, 'data' => $d['prev'] ?? []]);
}
function succ_p3_item_delete(PDO $pdo, array $d, bool $restore): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p3_case_open($pdo, $cid); $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('UPDATE succ_p3_items SET deleted_at=' . ($restore ? 'NULL' : 'CURRENT_TIMESTAMP') . ', updated_at=CURRENT_TIMESTAMP WHERE id=? AND case_id=? AND deleted_at IS ' . ($restore ? 'NOT NULL' : 'NULL'));
    $s->execute([$id, $cid]);
    if (!$s->rowCount()) { if ($restore) { return ['already' => true]; } throw new LcndaBadInput('Ligne introuvable.'); }
    return ['id' => $id];
}
/** 🧭 l'ordre de la tournée : ↑ ou ↓ (échange avec la voisine) */
function succ_p3_item_move(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p3_case_open($pdo, $cid); $id = safe_int($d['id'] ?? 0); $dir = safe_int($d['dir'] ?? 0) < 0 ? -1 : 1;
    $s = $pdo->prepare('SELECT tool FROM succ_p3_items WHERE id=? AND case_id=? AND deleted_at IS NULL'); $s->execute([$id, $cid]); $tool = $s->fetchColumn();
    if ($tool === false) { throw new LcndaBadInput('Ligne introuvable.'); }
    $s = $pdo->prepare('SELECT id FROM succ_p3_items WHERE case_id=? AND tool=? AND deleted_at IS NULL ORDER BY pos, id'); $s->execute([$cid, $tool]);
    $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    $i = array_search($id, $ids, true); $j = $i + $dir;
    if ($j >= 0 && $j < count($ids)) { [$ids[$i], $ids[$j]] = [$ids[$j], $ids[$i]]; }
    $u = $pdo->prepare('UPDATE succ_p3_items SET pos=? WHERE id=?');
    foreach ($ids as $k => $x) { $u->execute([$k + 1, $x]); }
    return ['order' => $ids];
}
/** les réglages d'un dossier (clé « p3 » de options_json) : liste de contrôle, étapes, honoraires attendus, actif, conservation */
function succ_p3_meta_save(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0);
    $key = (string) ($d['key'] ?? '');
    $c = $key === 'keep' ? succ_row($pdo, $cid) : succ_p3_case_open($pdo, $cid); // 🗄 la conservation se règle aussi sur un dossier archivé
    $meta = succ_p3_meta($pdo, $cid);
    $v = $d['value'] ?? null;
    $date = static function (mixed $x): string { $s = is_scalar($x) ? trim((string) $x) : ''; if ($s !== '' && !succ_date_ok($s)) { throw new LcndaBadInput('Date incorrecte.'); } return $s; };
    $clean = match ($key) {
        'accounts' => (static function () use ($v, $date) { $o = []; foreach (SUCC_P3_ACCOUNTS as $k) { $x = is_array($v) ? ($v[$k] ?? '') : ''; if ($x !== '' && $x !== null) { $o[$k] = $date($x); } } return array_filter($o); })(),
        'vac' => (static function () use ($v, $date) { $st = []; foreach (SUCC_P3_VAC_STEPS as $k) { $x = is_array($v['steps'] ?? null) ? ($v['steps'][$k] ?? '') : ''; if ($x !== '' && $x !== null) { $st[$k] = $date($x); } }
            return ['steps' => array_filter($st), 'note' => succ_txt(is_array($v) ? ($v['note'] ?? '') : '', 2000, true), 'on' => is_array($v) && !empty($v['on']) ? 1 : 0]; })(),
        'rent' => ['expected_cents' => succ_p3_cents(is_array($v) ? ($v['expected_cents'] ?? null) : null), 'received_cents' => succ_p3_cents(is_array($v) ? ($v['received_cents'] ?? null) : null), 'note' => succ_txt(is_array($v) ? ($v['note'] ?? '') : '', 1000, true)],
        'actif' => succ_p3_cents(is_scalar($v) ? $v : null),
        'keep' => (static function () use ($v, $date) { $y = is_array($v) ? safe_int($v['years'] ?? 0) : 0; if ($y < 0 || $y > 50) { throw new LcndaBadInput('Durée incorrecte (de 1 à 50 ans).'); } return ['years' => $y ?: null, 'closed_on' => $date(is_array($v) ? ($v['closed_on'] ?? '') : '')]; })(),
        default => throw new LcndaBadInput('Réglage inconnu.'),
    };
    $prev = $meta[$key] ?? null;
    $meta[$key] = $clean;
    succ_p3_meta_put($pdo, $cid, $meta);
    return ['ok' => true, 'prev' => $prev, 'keep' => $key === 'keep' ? succ_p3_keep($pdo, succ_row($pdo, $cid), $meta) : null];
}

/* ═════════ 🗄 Conservation et purge (RGPD) ═════════ */
function succ_p3_purge_list(PDO $pdo): array
{
    $out = [];
    foreach ($pdo->query("SELECT * FROM succ_cases WHERE deleted_at IS NULL AND state IN ('clos','archive') ORDER BY number")->fetchAll(PDO::FETCH_ASSOC) as $c) {
        $k = succ_p3_keep($pdo, $c);
        if ($k['purged_at'] !== '') { continue; }
        $out[] = ['id' => (int) $c['id'], 'number' => (string) $c['number'], 'title' => (string) $c['title'], 'state' => (string) $c['state']] + $k;
    }
    usort($out, static fn($a, $b) => [$a['due'] ? 0 : 1, $a['until']] <=> [$b['due'] ? 0 : 1, $b['until']]);
    return $out;
}
/** ce que la purge efface : les données de travail du dossier ; ce qui reste : son numéro, son titre, son journal, et les fiches de la généalogie */
const SUCC_P3_PURGE_TABLES = ['succ_p3_items', 'succ_p4_items', 'succ_calls', 'succ_questionnaires', 'succ_pieces', 'succ_insee_checks'];
function succ_p3_purge(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); $c = succ_row($pdo, $cid);
    if (!in_array((string) $c['state'], ['clos', 'archive'], true)) { throw new LcndaBadInput('Seul un dossier clos ou archivé peut être purgé.'); }
    $meta = succ_p3_meta($pdo, $cid);
    if (!empty($meta['purged_at'])) { throw new LcndaBadInput('Ce dossier est déjà purgé.'); }
    $bundle = ['rows' => [], 'courriers' => [], 'case' => ['last_address' => (string) $c['last_address'], 'options_json' => (string) $c['options_json']]];
    $count = 0;
    foreach (SUCC_P3_PURGE_TABLES as $t) {
        if (!succ_p2_has($pdo, $t)) { continue; }
        $s = $pdo->prepare("SELECT * FROM $t WHERE case_id=?"); $s->execute([$cid]); $rows = $s->fetchAll(PDO::FETCH_ASSOC);
        $bundle['rows'][$t] = $rows; $count += count($rows);
        $pdo->prepare("DELETE FROM $t WHERE case_id=?")->execute([$cid]);
    }
    try {
        $s = $pdo->prepare('SELECT id, letter_json FROM courriers WHERE succ_case_id=?'); $s->execute([$cid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $k) {
            $j = json_decode((string) $k['letter_json'], true);
            if (is_array($j) && (($j['recipient_address'] ?? '') !== '' || ($j['recipient_email'] ?? '') !== '')) {
                $bundle['courriers'][(int) $k['id']] = (string) $k['letter_json'];
                $j['recipient_address'] = ''; $j['recipient_email'] = '';
                $pdo->prepare('UPDATE courriers SET letter_json=? WHERE id=?')->execute([json_encode($j, JSON_UNESCAPED_UNICODE), (int) $k['id']]);
            }
        }
    } catch (Throwable $_) {}
    $o = json_decode((string) $c['options_json'], true) ?: [];
    $o['p3'] = ['purged_at' => date_ici('Y-m-d'), 'keep' => $meta['keep'] ?? null];
    $pdo->prepare("UPDATE succ_cases SET last_address='', options_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([json_encode($o, JSON_UNESCAPED_UNICODE), $cid]);
    $token = bin2hex(random_bytes(16));
    $pdo->prepare('INSERT INTO succ_p3_undo(token, case_id, bundle_json, expires_at) VALUES(?,?,?,?)')->execute([$token, $cid, json_encode($bundle, JSON_UNESCAPED_UNICODE), gmdate('Y-m-d H:i:s', time() + SUCC_P3_UNDO_MINUTES * 60)]);
    succ_journal($pdo, $cid, 'archive', 'Données de travail purgées (fin de la durée de conservation) : ' . $count . ' ligne(s) effacée(s) ; numéro, titre et journal gardés');
    return ['token' => $token, 'count' => $count, 'minutes' => SUCC_P3_UNDO_MINUTES];
}
function succ_p3_purge_undo(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_row($pdo, $cid);
    $s = $pdo->prepare('SELECT bundle_json FROM succ_p3_undo WHERE token=? AND case_id=? AND expires_at >= ?'); $s->execute([(string) ($d['token'] ?? ''), $cid, gmdate('Y-m-d H:i:s')]);
    $b = json_decode((string) $s->fetchColumn(), true);
    if (!is_array($b)) { throw new LcndaBadInput('Rien à annuler : le délai est passé, la purge est définitive.'); }
    foreach ((array) ($b['rows'] ?? []) as $t => $rows) {
        if (!in_array($t, SUCC_P3_PURGE_TABLES, true) || !succ_p2_has($pdo, $t)) { continue; }
        foreach ((array) $rows as $r) { if (is_array($r)) { succ_insert($pdo, $t, $r, [], true); } }
    }
    foreach ((array) ($b['courriers'] ?? []) as $kid => $json) { $pdo->prepare('UPDATE courriers SET letter_json=? WHERE id=? AND succ_case_id=?')->execute([(string) $json, (int) $kid, $cid]); }
    $pdo->prepare('UPDATE succ_cases SET last_address=?, options_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([(string) ($b['case']['last_address'] ?? ''), (string) ($b['case']['options_json'] ?? '{}'), $cid]);
    $pdo->prepare('DELETE FROM succ_p3_undo WHERE token=?')->execute([(string) $d['token']]);
    succ_journal($pdo, $cid, 'archive', 'Purge annulée : les données de travail sont remises');
    return ['ok' => true];
}
/** 🗄 au moment d'archiver : les adresses tapées dans la tournée partent avec les autres */
function succ_p3_strip_addresses(PDO $pdo, int $cid): void
{
    if (!succ_p2_has($pdo, 'succ_p3_items')) { return; }
    $s = $pdo->prepare("SELECT id, data_json FROM succ_p3_items WHERE case_id=? AND tool='visite'"); $s->execute([$cid]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $j = json_decode((string) $r['data_json'], true) ?: []; $j['address'] = ''; $pdo->prepare('UPDATE succ_p3_items SET data_json=? WHERE id=?')->execute([json_encode($j, JSON_UNESCAPED_UNICODE), (int) $r['id']]); }
}

/* ═════════ 🧭 Plan de la tournée : la commune, d'après la base de l'app (rien n'est envoyé en ligne) ═════════ */
function succ_p3_tour_map(PDO $pdo, int $cid): array
{
    succ_row($pdo, $cid);
    $pts = []; $off = [];
    foreach (succ_p3_items($pdo, $cid)['visite'] as $i => $v) {
        $city = (string) ($v['city'] ?? '');
        $pt = $city !== '' ? succ_p2_commune_point($pdo, $city, (string) ($v['cp'] ?? '')) : null;
        $row = ['id' => $v['id'], 'n' => $i + 1, 'city' => $city];
        if ($pt) { $pts[] = $row + ['lat' => $pt['lat'], 'lon' => $pt['lon']]; } else { $off[] = $row; }
    }
    return ['points' => $pts, 'off' => $off];
}

/* ═════════ Déplacer ou archiver dans un fichier : la boîte à outils suit le dossier ═════════ */
function succ_p3_bundle(PDO $pdo, int $caseId): array
{
    if (!succ_p2_has($pdo, 'succ_p3_items')) { return []; }
    $s = $pdo->prepare('SELECT * FROM succ_p3_items WHERE case_id=? AND deleted_at IS NULL'); $s->execute([$caseId]);
    return ['p3_items' => $s->fetchAll(PDO::FETCH_ASSOC)];
}
function succ_p3_bundle_import(PDO $to, array $b, int $caseId, array $pmap): void
{
    if (!$caseId || empty($b['p3_items'])) { return; }
    succ_p3_ensure($to);
    foreach ((array) $b['p3_items'] as $r) {
        if (!is_array($r) || !isset(SUCC_P3_TOOLS[(string) ($r['tool'] ?? '')])) { continue; }
        $j = json_decode((string) ($r['data_json'] ?? ''), true); if (!is_array($j)) { continue; }
        if (!empty($j['person_id'])) { $j['person_id'] = $pmap[(int) $j['person_id']] ?? null; }
        foreach ((array) ($j['parts'] ?? []) as $k => $p) { if (is_array($p) && !empty($p['person_id'])) { $j['parts'][$k]['person_id'] = $pmap[(int) $p['person_id']] ?? null; } }
        try { $data = succ_p3_clean((string) $r['tool'], $j); } catch (Throwable $_) { continue; }
        $to->prepare('INSERT INTO succ_p3_items(case_id, tool, pos, data_json) VALUES(?,?,?,?)')->execute([$caseId, (string) $r['tool'], safe_int($r['pos'] ?? 0), json_encode($data, JSON_UNESCAPED_UNICODE)]);
    }
}

/* ═════════ API ═════════ */
function succ_p3_get(PDO $pdo, string $op, array $g): ?array
{
    if (!str_starts_with($op, 'p3_')) { return null; }
    succ_p2_ensure($pdo); succ_p3_ensure($pdo);
    return match ($op) {
        'p3_purge_list' => ['items' => succ_p3_purge_list($pdo)],
        'p3_tour_map' => succ_p3_tour_map($pdo, safe_int($g['case_id'] ?? 0)),
        'p3_case' => (static function () use ($pdo, $g) { $c = succ_row($pdo, safe_int($g['case_id'] ?? 0)); return succ_p3_case_extra($pdo, (int) $c['id'], $c); })(),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
function succ_p3_post(PDO $pdo, string $op, array $d): ?array
{
    if (!str_starts_with($op, 'p3_')) { return null; }
    succ_p2_ensure($pdo); succ_p3_ensure($pdo);
    return match ($op) {
        'p3_item_save' => succ_p3_item_save($pdo, $d),
        'p3_item_undo_edit' => succ_p3_item_undo_edit($pdo, $d),
        'p3_item_delete' => succ_p3_item_delete($pdo, $d, false),
        'p3_item_restore' => succ_p3_item_delete($pdo, $d, true),
        'p3_item_move' => succ_p3_item_move($pdo, $d),
        'p3_meta_save' => succ_p3_meta_save($pdo, $d),
        'p3_purge' => succ_p3_purge($pdo, $d),
        'p3_purge_undo' => succ_p3_purge_undo($pdo, $d),
        'p3_print' => (static function () use ($pdo, $d) { $cid = safe_int($d['case_id'] ?? 0); if ($cid) { succ_row($pdo, $cid); } if (function_exists('succ_p2_access') && ($d['what'] ?? '') === 'tour') { succ_p2_access($pdo, 'print', $cid, 'succ_tour'); } return ['ok' => true]; })(),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
