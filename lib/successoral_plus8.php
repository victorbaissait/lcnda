<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ⚖️ Successoral, cinq outils de plus (plus8) — maquette docs/design/successoral-plus-8.html.
 * Écrans : assets/js/heritage-successoral-plus8.js ; calculs sans écran : heritage-successoral-plus8-core.js ;
 * essai : tests/test-successoral-plus-8.js.
 *
 * Ici, seulement ce qui se garde (clé « p8 » de succ_cases.options_json, sans migration numérotée ni table neuve) :
 *  🪪 le relevé d'une pièce (nom, prénoms, né le · à, père · mère), tapé à la main ou repris des réponses d'un 📋 questionnaire ;
 *     le choix par écart (« ✓ C'est bien la même personne » / « ⚠️ À vérifier », avec sa note) ; l'état « identité contrôlée » ;
 *     « ＋ Ajouter le prénom sur la fiche » (la fiche changée seulement sur ce clic, ↶) ou « Laisser »
 *  ⚱️ l'ordre des décès retenu (le Statut retenu existant, op « override ») avec sa source, obligatoire par défaut
 *  🕶 la ligne au 🕓 Journal et au 📜 Qui a vu quoi quand une copie anonymisée est faite (jamais son contenu)
 * ⏳ et 🚦 ne gardent rien : tout est lu. Mode consultation : rien (successoral_api_get / _post refusent tout).
 * Rien n'est envoyé en ligne. Données d'exemple : fictives.
 */

const SUCC_P8_FIELDS = ['last', 'first', 'birth', 'place', 'father', 'mother'];
const SUCC_P8_REL_KINDS = ['naissance', 'mariage', 'cni', 'passeport', 'livret', 'autre', 'questionnaire'];
const SUCC_P8_COMO = ['before' => 'dead_before', 'after' => 'dead_after', 'unknown' => 'dead_before', 'none' => ''];

function succ_p8_meta(PDO $pdo, int $cid): array { $o = succ_p2_options($pdo, $cid); return is_array($o['p8'] ?? null) ? $o['p8'] : []; }
function succ_p8_meta_put(PDO $pdo, int $cid, array $m): void { $o = succ_p2_options($pdo, $cid); $o['p8'] = $m; succ_p2_options_save($pdo, $cid, $o); }
function succ_p8_case_extra(PDO $pdo, int $id, array $r): array
{
    $o = json_decode((string) $r['options_json'], true);
    $m = is_array($o) && is_array($o['p8'] ?? null) ? $o['p8'] : [];
    return ['ids' => (object) (is_array($m['ids'] ?? null) ? $m['ids'] : []), 'como' => (object) (is_array($m['como'] ?? null) ? $m['como'] : [])];
}
function succ_p8_person(PDO $pdo, int $pid): int { if (!succ_person_ok($pdo, $pid)) { throw new LcndaBadInput('Choisis l’héritier.'); } return $pid; }
function succ_p8_locked(PDO $pdo, int $pid): bool
{
    if (function_exists('person_is_locked')) { return (bool) person_is_locked($pdo, $pid); }
    try { $s = $pdo->prepare('SELECT COALESCE(is_locked,0) FROM persons WHERE id=?'); $s->execute([$pid]); return (int) $s->fetchColumn() === 1; } catch (Throwable $_) { return false; }
}

/* ═════════ 🪪 Le relevé d'une pièce ═════════ */
function succ_p8_rel_clean(mixed $r, string $src = 'typed'): array
{
    if (!is_array($r)) { throw new LcndaBadInput('Relevé incorrect.'); }
    $kind = in_array($r['kind'] ?? '', SUCC_P8_REL_KINDS, true) ? (string) $r['kind'] : 'autre';
    $x = ['id' => bin2hex(random_bytes(6)), 'src' => $src === 'q' ? 'q' : 'typed', 'kind' => $kind, 'label' => succ_txt($r['label'] ?? '', 160), 'at' => date_ici('Y-m-d')];
    $n = 0;
    foreach (SUCC_P8_FIELDS as $f) { $x[$f] = succ_txt($r[$f] ?? '', $f === 'first' || $f === 'place' ? 160 : 120); if ($x[$f] !== '') { $n++; } }
    if (!$n) { throw new LcndaBadInput('Le relevé est vide : tape au moins une valeur.'); }
    if (isset($r['piece']) && preg_match('/^[NDMVR]:\d{1,10}$/', (string) $r['piece'])) { $x['piece'] = (string) $r['piece']; }
    if (isset($r['token']) && is_string($r['token'])) { $x['token'] = substr(preg_replace('/[^A-Za-z0-9_-]/', '', $r['token']) ?? '', 0, 80); }
    return $x;
}
function succ_p8_rel_save(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $pid = succ_p8_person($pdo, safe_int($d['person_id'] ?? 0));
    $rel = succ_p8_rel_clean($d['rel'] ?? null);
    $m = succ_p8_meta($pdo, $cid); $e = is_array($m['ids'][(string) $pid] ?? null) ? $m['ids'][(string) $pid] : [];
    $e['rel'] = array_slice(array_values(array_merge(is_array($e['rel'] ?? null) ? $e['rel'] : [], [$rel])), -12);
    $m['ids'][(string) $pid] = $e; succ_p8_meta_put($pdo, $cid, $m);
    succ_journal($pdo, $cid, 'note', '🪪 ' . succ_person_name($pdo, $pid) . ' : relevé noté (' . ($rel['label'] !== '' ? $rel['label'] : $rel['kind']) . ')');
    return ['id' => $rel['id'], 'entry' => $e];
}
function succ_p8_rel_del(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $pid = safe_int($d['person_id'] ?? 0); $id = (string) ($d['id'] ?? '');
    $m = succ_p8_meta($pdo, $cid); $e = is_array($m['ids'][(string) $pid] ?? null) ? $m['ids'][(string) $pid] : [];
    $prev = null; $i = null;
    foreach ((array) ($e['rel'] ?? []) as $k => $r) { if (is_array($r) && ($r['id'] ?? '') === $id) { $prev = $r; $i = $k; } }
    if ($prev === null) { throw new LcndaBadInput('Relevé introuvable.'); }
    array_splice($e['rel'], (int) $i, 1);
    $m['ids'][(string) $pid] = $e; succ_p8_meta_put($pdo, $cid, $m);
    succ_journal($pdo, $cid, 'note', '🪪 ' . succ_person_name($pdo, $pid) . ' : relevé retiré');
    return ['prev' => $prev, 'index' => (int) $i, 'entry' => $e];
}
/** ↶ d'un retrait : le relevé remis tel quel, à sa place */
function succ_p8_rel_restore(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $pid = succ_p8_person($pdo, safe_int($d['person_id'] ?? 0));
    $r = $d['rel'] ?? null; if (!is_array($r) || !preg_match('/^[0-9a-f]{12}$/', (string) ($r['id'] ?? ''))) { throw new LcndaBadInput('Relevé incorrect.'); }
    $x = succ_p8_rel_clean($r, (string) ($r['src'] ?? 'typed')); $x['id'] = (string) $r['id']; $x['at'] = succ_date_ok((string) ($r['at'] ?? '')) ? (string) $r['at'] : $x['at'];
    $m = succ_p8_meta($pdo, $cid); $e = is_array($m['ids'][(string) $pid] ?? null) ? $m['ids'][(string) $pid] : [];
    $list = array_values(array_filter((array) ($e['rel'] ?? []), static fn($y) => is_array($y) && ($y['id'] ?? '') !== $x['id']));
    array_splice($list, max(0, min(count($list), safe_int($d['index'] ?? count($list)))), 0, [$x]);
    $e['rel'] = $list; $m['ids'][(string) $pid] = $e; succ_p8_meta_put($pdo, $cid, $m);
    return ['ok' => true, 'entry' => $e];
}

/* ═════════ 🪪 Le choix par écart, « identité contrôlée », « Laisser » ═════════ */
function succ_p8_id_set(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $pid = succ_p8_person($pdo, safe_int($d['person_id'] ?? 0));
    $part = (string) ($d['part'] ?? '');
    $m = succ_p8_meta($pdo, $cid); $e = is_array($m['ids'][(string) $pid] ?? null) ? $m['ids'][(string) $pid] : [];
    $v = $d['value'] ?? null; $name = succ_person_name($pdo, $pid);
    if ($part === 'choices') {
        $f = (string) ($d['field'] ?? ''); if (!in_array($f, SUCC_P8_FIELDS, true)) { throw new LcndaBadInput('Champ inconnu.'); }
        $prev = $e['choices'][$f] ?? null;
        if (is_array($v) && in_array($v['v'] ?? '', ['same', 'check'], true)) { $e['choices'][$f] = ['v' => (string) $v['v'], 'note' => succ_txt($v['note'] ?? '', 500, true), 'sig' => succ_txt($v['sig'] ?? '', 600), 'at' => date_ici('Y-m-d')]; }
        else { unset($e['choices'][$f]); }
    } elseif ($part === 'done') {
        $prev = $e['done'] ?? null;
        if (is_array($v)) { $e['done'] = ['at' => date_ici('Y-m-d'), 'sig' => succ_txt($v['sig'] ?? '', 4000)]; } else { unset($e['done']); }
        if (empty($d['undo'])) { succ_journal($pdo, $cid, 'note', '🪪 ' . $name . (is_array($v) ? ' : identité contrôlée' : ' : identité à revoir')); }
    } elseif ($part === 'keep') {
        $prev = $e['keep'] ?? null;
        $e['keep'] = is_array($v) ? ['first' => array_slice(array_values(array_filter(array_map(static fn($x) => succ_txt($x, 60), (array) ($v['first'] ?? [])), 'strlen')), 0, 20)] : [];
        if (!$e['keep'] || !$e['keep']['first']) { unset($e['keep']); }
    } else { throw new LcndaBadInput('Demande inconnue.'); }
    $m['ids'][(string) $pid] = $e; succ_p8_meta_put($pdo, $cid, $m);
    return ['prev' => $prev, 'entry' => $e];
}
/** « ＋ Ajouter « Robert » sur la fiche » : le prénom ajouté à la fiche, seulement sur ce clic ; ↶ remet les prénoms d'avant */
function succ_p8_addfirst(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $pid = succ_p8_person($pdo, safe_int($d['person_id'] ?? 0));
    if (succ_p8_locked($pdo, $pid)) { throw new LcndaBadInput('Fiche verrouillée : rien n’est écrit. Déverrouille-la d’abord.'); }
    $s = $pdo->prepare('SELECT first_name FROM persons WHERE id=?'); $s->execute([$pid]); $prev = (string) $s->fetchColumn();
    if (isset($d['undo'])) { $new = succ_txt($d['first'] ?? '', 160); }
    else {
        $add = succ_txt($d['add'] ?? '', 60); if ($add === '' || preg_match('/[<>]/', $add)) { throw new LcndaBadInput('Prénom incorrect.'); }
        $new = trim($prev . ' ' . $add);
    }
    $pdo->prepare('UPDATE persons SET first_name=? WHERE id=?')->execute([$new, $pid]);
    succ_journal($pdo, $cid, 'edit', '🪪 ' . succ_name(['first' => $new, 'last' => (string) $pdo->query('SELECT last_name FROM persons WHERE id=' . $pid)->fetchColumn()]) . ' : prénoms « ' . $prev . ' » → « ' . $new . ' »');
    return ['prev' => $prev, 'first' => $new];
}
/** ⚠️ le choix déjà retenu par l'outil Homonyme (succ_homonym_no) pour cet héritier : rappelé, jamais refait */
function succ_p8_identity(PDO $pdo, array $g): array
{
    $c = succ_row($pdo, safe_int($g['case_id'] ?? 0)); $pid = safe_int($g['person_id'] ?? 0);
    $out = [];
    try {
        $s = $pdo->prepare('SELECT a, b, created_at FROM succ_homonym_no WHERE a=? OR b=? ORDER BY created_at DESC LIMIT 10'); $s->execute([$pid, $pid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $o = (int) $r['a'] === $pid ? (int) $r['b'] : (int) $r['a'];
            $p = succ_persons($pdo, [$o])[$o] ?? null; if (!$p) { continue; }
            $out[] = ['other_id' => $o, 'name' => !empty($p['private']) ? '' : succ_name($p), 'year' => $p['birth']['year'] ?? null, 'place' => !empty($p['private']) ? '' : (string) ($p['birth']['place'] ?? ''), 'at' => jour_note((string) $r['created_at'])];
        }
    } catch (Throwable $_) {}
    return ['case_id' => (int) $c['id'], 'homonyms' => $out];
}
/** 📋 les réponses « Son état civil » d'un questionnaire appliqué : un relevé « questionnaire » de plus (retiré avec ↶) */
function succ_p8_q_apply(PDO $pdo, array $d): array
{
    $res = succ_p2_q_apply($pdo, $d);
    try {
        $cid = safe_int($d['case_id'] ?? 0);
        $paper = !empty($d['paper']); $f = is_array($d['file'] ?? null) ? $d['file'] : [];
        $a = $paper ? (is_array($d['answers'] ?? null) ? $d['answers'] : []) : (is_array($f['answers'] ?? null) ? $f['answers'] : []);
        $pid = $paper ? safe_int($d['person_id'] ?? 0) : 0;
        $token = $paper ? '' : (string) ($f['token'] ?? '');
        if (!$paper && $token !== '') { $s = $pdo->prepare('SELECT person_id FROM succ_questionnaires WHERE token=? AND case_id=?'); $s->execute([$token, $cid]); $pid = (int) $s->fetchColumn(); }
        $rel = ['kind' => 'questionnaire', 'label' => 'Questionnaire', 'last' => $a['last'] ?? '', 'first' => $a['first'] ?? '', 'birth' => $a['birth'] ?? '', 'place' => $a['birth_place'] ?? '', 'father' => $a['father'] ?? '', 'mother' => $a['mother'] ?? '', 'token' => $token];
        if ($pid > 0 && trim(implode('', array_map(static fn($k) => is_scalar($rel[$k]) ? (string) $rel[$k] : '', SUCC_P8_FIELDS))) !== '') {
            $x = succ_p8_rel_clean($rel, 'q');
            $m = succ_p8_meta($pdo, $cid); $e = is_array($m['ids'][(string) $pid] ?? null) ? $m['ids'][(string) $pid] : [];
            $e['rel'] = array_slice(array_values(array_merge(is_array($e['rel'] ?? null) ? $e['rel'] : [], [$x])), -12);
            $m['ids'][(string) $pid] = $e; succ_p8_meta_put($pdo, $cid, $m);
            $res['p8_rel'] = $x['id'];
        }
    } catch (Throwable $_) {}
    return $res;
}
function succ_p8_q_undo(PDO $pdo, array $d): array
{
    $res = succ_p2_q_undo_apply($pdo, $d);
    $cid = safe_int($d['case_id'] ?? 0); $token = (string) ($d['token'] ?? '');
    if ($token !== '') {
        $m = succ_p8_meta($pdo, $cid); $ch = false;
        foreach ((array) ($m['ids'] ?? []) as $pid => $e) {
            if (!is_array($e) || !is_array($e['rel'] ?? null)) { continue; }
            $keep = array_values(array_filter($e['rel'], static fn($r) => !(is_array($r) && ($r['src'] ?? '') === 'q' && ($r['token'] ?? '') === $token)));
            if (count($keep) !== count($e['rel'])) { $m['ids'][$pid]['rel'] = $keep; $ch = true; }
        }
        if ($ch) { succ_p8_meta_put($pdo, $cid, $m); }
    }
    return $res;
}

/* ═════════ ⚱️ L'ordre des décès retenu, avec sa source ═════════ */
function succ_p8_como_set(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); $c = succ_p2_case_open($pdo, $cid);
    $pid = succ_p8_person($pdo, safe_int($d['person_id'] ?? 0));
    $choice = (string) ($d['choice'] ?? '');
    if (!array_key_exists($choice, SUCC_P8_COMO)) { throw new LcndaBadInput('Choix inconnu.'); }
    $src = succ_txt($d['source'] ?? '', 1000, true);
    $set = function_exists('succ_p2_set') ? succ_p2_set() : [];
    if ($choice !== 'none' && $src === '' && ($set['como_source'] ?? 'required') === 'required') { throw new LcndaBadInput('La source est obligatoire pour retenir un ordre (acte, rapport, certificat…).'); }
    if ($choice === 'unknown' && ($set['como_unknown'] ?? 'apart') === 'none') { throw new LcndaBadInput('Choix inconnu.'); }
    $m = succ_p8_meta($pdo, $cid);
    $ov = json_decode((string) $c['overrides_json'], true);
    $prev = ['status' => (string) ($ov[$pid]['status'] ?? ''), 'como' => $m['como'][(string) $pid] ?? null];
    succ_override($pdo, ['case_id' => $cid, 'person_id' => $pid, 'field' => 'status', 'value' => SUCC_P8_COMO[$choice]]);
    if ($choice === 'none') { unset($m['como'][(string) $pid]); }
    else { $m['como'][(string) $pid] = ['choice' => $choice, 'source' => $src, 'at' => date_ici('Y-m-d')]; }
    succ_p8_meta_put($pdo, $cid, $m);
    $label = ['before' => 'mort avant le défunt', 'after' => 'mort après le défunt', 'unknown' => 'ordre inconnu (chacun hérite sans l’autre, calculé comme « mort avant »)', 'none' => 'je ne sais pas encore'][$choice];
    succ_journal($pdo, $cid, 'calc', '⚱️ ' . succ_person_name($pdo, $pid) . ', mort le même jour que le défunt : ' . $label . ($src !== '' ? ' — source : ' . $src : ''));
    return ['prev' => $prev];
}
function succ_p8_como_undo(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_p2_case_open($pdo, $cid);
    $pid = succ_p8_person($pdo, safe_int($d['person_id'] ?? 0));
    $p = is_array($d['prev'] ?? null) ? $d['prev'] : [];
    $st = (string) ($p['status'] ?? ''); if (!in_array($st, SUCC_OV_STATUS, true)) { $st = ''; }
    succ_override($pdo, ['case_id' => $cid, 'person_id' => $pid, 'field' => 'status', 'value' => $st]);
    $m = succ_p8_meta($pdo, $cid); $cm = $p['como'] ?? null;
    if (is_array($cm) && isset(SUCC_P8_COMO[$cm['choice'] ?? ''])) { $m['como'][(string) $pid] = ['choice' => (string) $cm['choice'], 'source' => succ_txt($cm['source'] ?? '', 1000, true), 'at' => succ_date_ok((string) ($cm['at'] ?? '')) ? (string) $cm['at'] : date_ici('Y-m-d')]; }
    else { unset($m['como'][(string) $pid]); }
    succ_p8_meta_put($pdo, $cid, $m);
    return ['ok' => true];
}

/* ═════════ 🕶 Copie anonymisée : les départements des lieux ; la ligne au journal (jamais le contenu) ═════════ */
function succ_p8_places(PDO $pdo, array $g): array
{
    succ_row($pdo, safe_int($g['case_id'] ?? 0));
    $names = array_slice(array_values(array_unique(array_filter(array_map(static fn($x) => succ_txt($x, 200), is_array($g['names'] ?? null) ? $g['names'] : explode('|', (string) ($g['names'] ?? ''))), 'strlen'))), 0, 200);
    $out = [];
    $s = $pdo->prepare("SELECT county FROM places WHERE name=? AND COALESCE(county,'')<>'' LIMIT 1");
    foreach ($names as $n) { $s->execute([$n]); $c = $s->fetchColumn(); if ($c === false) { $s->execute([trim((string) preg_split('/[,(]/', $n)[0])]); $c = $s->fetchColumn(); } if ($c !== false && $c !== null) { $out[$n] = (string) $c; } }
    return ['depts' => (object) $out];
}
function succ_p8_anon_note(PDO $pdo, array $d): array
{
    $cid = safe_int($d['case_id'] ?? 0); succ_row($pdo, $cid);
    $fmt = in_array($d['format'] ?? '', ['html', 'pdf'], true) ? (string) $d['format'] : 'html';
    $n = max(0, min(9999, safe_int($d['terms'] ?? 0)));
    succ_journal($pdo, $cid, 'export', '🕶 Copie anonymisée faite (' . ($fmt === 'pdf' ? 'PDF' : 'page .html') . ', ' . $n . ' noms et lieux cherchés par la relecture anti-fuite)');
    if (function_exists('succ_p2_access')) { succ_p2_access($pdo, 'export', $cid, 'succ_anon|' . $fmt); }
    return ['ok' => true];
}

/* ═════════ API ═════════ */
function succ_p8_get(PDO $pdo, string $op, array $g): ?array
{
    if (!str_starts_with($op, 'p8_')) { return null; }
    succ_p2_ensure($pdo);
    return match ($op) {
        'p8_case' => (static function () use ($pdo, $g) { $c = succ_row($pdo, safe_int($g['case_id'] ?? 0)); return succ_p8_case_extra($pdo, (int) $c['id'], $c); })(),
        'p8_identity' => succ_p8_identity($pdo, $g),
        'p8_places' => succ_p8_places($pdo, $g),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
function succ_p8_post(PDO $pdo, string $op, array $d): ?array
{
    if ($op === 'p2_q_apply') { succ_p2_ensure($pdo); return succ_p8_q_apply($pdo, $d); } // 📋 les réponses « Son état civil » : un relevé de plus
    if ($op === 'p2_q_undo_apply') { succ_p2_ensure($pdo); return succ_p8_q_undo($pdo, $d); }
    if (!str_starts_with($op, 'p8_')) { return null; }
    succ_p2_ensure($pdo);
    return match ($op) {
        'p8_rel_save' => succ_p8_rel_save($pdo, $d),
        'p8_rel_del' => succ_p8_rel_del($pdo, $d),
        'p8_rel_restore' => succ_p8_rel_restore($pdo, $d),
        'p8_id_set' => succ_p8_id_set($pdo, $d),
        'p8_id_addfirst' => succ_p8_addfirst($pdo, $d),
        'p8_como_set' => succ_p8_como_set($pdo, $d),
        'p8_como_undo' => succ_p8_como_undo($pdo, $d),
        'p8_anon_note' => succ_p8_anon_note($pdo, $d),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
