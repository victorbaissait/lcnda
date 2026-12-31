<?php
declare(strict_types=1);

/**
 * LCNDA — ranger ce qu'un tableau dit : une personne avec tout ce que sa ligne raconte (née, mariée, un métier, un enfant…), un ménage recensé,
 * des noms à essayer, ou le tableau tel quel. La suite de lib/ranger_dest.php : mêmes règles (rien d'inventé, la source et la page partout,
 * un seul reçu par info, donc un seul « ↶ Annuler »), mêmes gardes (« ce que tu as changé toi-même depuis reste »).
 */

/* ─────────── 👤 une personne et tout ce qu'on en dit ─────────── */

/** « Naissance, Profession : couturière, épicière, Décès » : le même mot n'est écrit qu'une fois */
function rgd_ensemble(array $noms): string
{
    $out = []; $avant = '';
    foreach ($noms as $n) { $p = explode(' : ', (string) $n, 2); $out[] = isset($p[1]) && $p[0] === $avant ? $p[1] : (string) $n; $avant = $p[0]; }
    return implode(', ', $out);
}

/** ses faits, un par un, sur sa fiche : {dest: evt|info|note|lien|nom, …} chacun avec sa page et sa phrase. Rend leurs noms ; $neuf dit si l'un d'eux est vraiment nouveau */
function rgd_plus(PDO $pdo, array $it, int $pid, int $sid, array $src, array &$R, bool &$neuf): array
{
    $noms = []; $seen = []; $deux = static function (array $d) use (&$seen): bool { if (isset($d['was']) || !in_array($d['table'] ?? '', ['sources', 'places', 'persons', 'event_types'], true)) { return false; } $k = $d['table'] . '|' . ($d['id'] ?? 0); $has = isset($seen[$k]); $seen[$k] = 1; return $has; }; // la source, le lieu, la fiche : une fois suffit dans le reçu
    foreach ($R['done'] as $d) { $deux($d); }
    foreach (array_slice(array_values(array_filter(is_array($it['plus'] ?? null) ? $it['plus'] : [], 'is_array')), 0, 40) as $p) {
        if (!in_array($p['dest'] ?? '', ['evt', 'info', 'note', 'lien', 'nom'], true)) { continue; }
        unset($p['plus'], $p['receipt'], $p['again'], $p['folders'], $p['photos'], $p['person'], $p['investigation_id'], $p['menage']);
        foreach (['page', 'file_page', 'quote', 'degree', 'comment', 'ref', 'seen', 'doc'] as $k) { if (!isset($p[$k]) && isset($it[$k])) { $p[$k] = $it[$k]; } }
        $r = rgd_apply_in($pdo, ['person_id' => $pid] + $p, ['source_id' => $sid] + $src); $noms[] = explode(' → ', (string) $r['label'])[0]; if (!empty($r['already'])) { continue; } $neuf = true;
        foreach ($r['done'] as $d) { if (!$deux($d)) { $R['done'][] = $d; } }
    }
    return $noms;
}

/* ─────────── 🏠 un ménage recensé ─────────── */

/** ce qu'une ligne du recensement dit d'une personne, comme dans « Recensements » */
function rgd_member(array $g): array
{
    return ['age_text' => rgd_str($g['age'] ?? '', 80), 'birth_place' => rgd_str($g['birth_place'] ?? '', 200), 'occupation' => rgd_str($g['occupation'] ?? '', 200), 'employer' => rgd_str($g['employer'] ?? '', 200),
        'nationality' => rgd_str($g['nationality'] ?? '', 80), 'household_position' => rgd_str($g['position'] ?? '', 120), 'personal_status' => rgd_str($g['status'] ?? '', 120), 'extra_info' => rgd_long($g['extra'] ?? '', 1000)];
}

/** le foyer dans « Recensements » : la personne qui a sa fiche, puis tous les autres, reliés à leur fiche quand tu l'as choisie. Déjà là cette année-là : seulement ceux qui manquent, et la source */
function rgd_household(PDO $pdo, int $pid, array $it, array $s, int $sid, array &$R): string
{
    $m = is_array($it['menage'] ?? null) ? $it['menage'] : []; $when = rgd_str($m['year'] ?? '', 80); $year = preg_match('/\b(1[789]\d{2}|20\d{2})\b/', $when, $y) ? (int) $y[1] : 0;
    if (!$year) { throw new LcndaBadInput(rgd_t('Écris l’année du recensement.')); }
    $L = array_slice(array_values(array_filter(is_array($m['members'] ?? null) ? $m['members'] : [], 'is_array')), 0, 100);
    $nom = static fn(array $g): string => trim(rgd_fold(rgd_str($g['first'] ?? '', 160)) . ' ' . rgd_fold(rgd_str($g['last'] ?? '', 160)));
    $L = array_values(array_filter($L, static fn($g) => $nom($g) !== '' || safe_int($g['person_id'] ?? 0))); if (!$L) { throw new LcndaBadInput(rgd_t('Ce ménage est vide.')); }
    $main = null; foreach ($L as $i => $g) { if (safe_int($g['person_id'] ?? 0) === $pid || (!empty($g['main']) && !safe_int($g['person_id'] ?? 0))) { $main = $i; break; } }
    $q = $pdo->prepare('SELECT r.id, r.status FROM census_records r JOIN census_members m ON m.census_id=r.id WHERE m.person_id=? AND r.year=? ORDER BY m.is_primary DESC, r.id LIMIT 1'); $q->execute([$pid, $year]); $cur = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); $n = 0;
    try {
        if ($cur) {
            $cid = (int) $cur['id'];
            if ($cur['status'] !== 'found') { $pdo->prepare("UPDATE census_records SET status='found', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$cid]); $R['done'][] = ['table' => 'census_records', 'id' => $cid, 'was' => ['status' => $cur['status']], 'now' => ['status' => 'found']]; $n++; }
        } else {
            $g = $main !== null ? $L[$main] : [];
            $cid = (int) save_census_record($pdo, ['person_id' => $pid, 'year' => $year, 'date_text' => trim($when) === (string) $year ? '' : $when, 'status' => 'found', 'address' => rgd_str($m['address'] ?? '', 300), 'place_id' => rgd_place($pdo, ['place' => $m['place'] ?? ''], $R) ?: '', 'notes' => rgd_long($m['notes'] ?? '', 4000),
                'census_first_name' => rgd_str($g['first'] ?? '', 160), 'display_name' => rgd_str($g['last'] ?? '', 160)] + rgd_member($g))['id'];
            $R['done'][] = ['table' => 'census_records', 'id' => $cid];
        }
        $q = $pdo->prepare('SELECT person_id, first_name, display_name FROM census_members WHERE census_id=?'); $q->execute([$cid]); $by = []; foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { $by['n' . trim(rgd_fold((string) $r['first_name']) . ' ' . rgd_fold((string) $r['display_name']))] = 1; if ($r['person_id']) { $by['p' . $r['person_id']] = 1; } }
        foreach ($L as $i => $g) {
            $p = safe_int($g['person_id'] ?? 0); if ($i === $main || isset($by['n' . $nom($g)]) || ($p && isset($by['p' . $p]))) { continue; }
            if ($p && !person_exists($pdo, $p)) { throw new LcndaBadInput(rgd_t('Cette fiche n’existe plus : choisis-en une autre.')); }
            $r = add_census_member($pdo, ['census_id' => $cid, 'person_id' => $p ?: '', 'member_first_name' => rgd_str($g['first'] ?? '', 160), 'display_name' => rgd_str($g['last'] ?? '', 160)] + rgd_member($g)); if ($cur) { $R['done'][] = ['table' => 'census_members', 'id' => (int) $r['id']]; } $n++;
        }
    } catch (LcndaBadInput $e) { throw $e; } catch (PDOException $e) { throw $e; } catch (RuntimeException $e) { throw new LcndaBadInput($e->getMessage()); }
    if (!rgd_cite($pdo, 'census', $cid, $sid, $s, $it, $R) && $cur && !$n) { $R['already'] = true; }
    return rgd_t('Recensement de {an}', ['an' => (string) $year]);
}

/** ↶ : le foyer s'en va (ou seulement ceux qu'on y avait ajoutés, et son état d'avant) */
function rgd_household_off(PDO $pdo, array $done): void
{
    $of = static fn(string $t, bool $was): array => array_values(array_filter($done, static fn($d) => ($d['table'] ?? '') === $t && isset($d['was']) === $was));
    $row = static function (string $t, int $id) use ($pdo): ?array { $q = $pdo->prepare("SELECT * FROM {$t} WHERE id=?"); $q->execute([$id]); $r = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor(); return $r ?: null; };
    foreach ($of('census_members', false) as $d) { $r = $row('census_members', safe_int($d['id'] ?? 0)); if ($r && !(int) $r['is_primary']) { delete_census_member($pdo, ['id' => (int) $r['id']]); } }
    foreach ($of('census_records', false) as $d) { if ($row('census_records', safe_int($d['id'] ?? 0))) { delete_census_record($pdo, ['id' => safe_int($d['id'])]); } }
    foreach ($of('census_records', true) as $d) { $pdo->prepare('UPDATE census_records SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?')->execute([(string) ($d['was']['status'] ?? 'todo'), safe_int($d['id'] ?? 0), (string) ($d['now']['status'] ?? '')]); }
}

/* ─────────── 🔤 ▦ un tableau dans la page de l'enquête ─────────── */

const RGD_ESSAIS = 'c_essais';

/** [la page de l'enquête, la place du tableau dedans] ; -1 : il n'y est pas */
function rgd_board_page(PDO $pdo, int $inv, string $id): array
{
    require_once __DIR__ . '/enquetes_plus.php'; if (!enqp_inv_exists($pdo, $inv) || !db_table_exists($pdo, 'investigation_extras')) { return [[], -1]; } $p = enqp_perso($pdo, $inv); $p['custom'] = is_array($p['custom'] ?? null) ? array_values($p['custom']) : [];
    foreach ($p['custom'] as $i => $c) { if (is_array($c) && ($c['id'] ?? '') === $id && ($c['kind'] ?? '') === 'table') { return [$p, (int) $i]; } }
    return [$p, -1];
}
function rgd_board(PDO $pdo, int $inv, string $id): ?array { [$p, $at] = rgd_board_page($pdo, $inv, $id); return $at < 0 ? null : $p['custom'][$at]; }
/** ce qu'il y a d'écrit : la même chose donne la même marque (une case vide, l'ordre et le tri ne comptent pas) */
function rgd_board_sig(array $c): string
{
    $row = static function ($v): array { $o = array_filter((array) $v, static fn($x) => $x !== '' && $x !== null && $x !== false); ksort($o); return $o; };
    return md5((string) json_encode(isset($c['v']) ? $row($c['v']) : [$c['title'] ?? '', array_map(static fn($k) => [$k['id'] ?? '', $k['n'] ?? ''], is_array($c['cols'] ?? null) ? $c['cols'] : []), array_map(static fn($r) => $row($r['v'] ?? []), is_array($c['rows'] ?? null) ? $c['rows'] : [])], JSON_UNESCAPED_UNICODE));
}
function rgd_board_line(?array $c, string $line): ?array { foreach (is_array($c['rows'] ?? null) ? $c['rows'] : [] as $r) { if (is_array($r) && (string) ($r['id'] ?? '') === $line) { return ['id' => $line, 'v' => (array) ($r['v'] ?? [])]; } } return null; }
/** ajouter un cadre à la page, sans rien toucher d'autre */
function rgd_board_put(PDO $pdo, int $inv, array $p, int $at, array $c): void
{
    if ($at < 0) { if (count($p['custom']) >= 160) { throw new LcndaBadInput(rgd_t('Cette enquête a déjà trop de cadres : retire-en un, ou choisis une autre enquête.')); } $p['custom'][] = $c; } else { $p['custom'][$at] = $c; }
    try { enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => $inv, 'perso' => $p]); } catch (PDOException $e) { throw $e; } catch (RuntimeException $e) { throw new LcndaBadInput($e->getMessage()); }
}

/** les noms à essayer dans les recherches : une ligne chacun, une case « Essayé » et la place d'écrire ce que ça a donné */
function rgd_try_names(PDO $pdo, int $inv, array $L, string $from, array &$R): string
{
    require_once __DIR__ . '/enquetes_plus.php'; enqp_ensure($pdo); [$p, $at] = rgd_board_page($pdo, $inv, RGD_ESSAIS); if (!$p) { $p = ['custom' => []]; }
    $c = $at >= 0 ? $p['custom'][$at] : ['id' => RGD_ESSAIS, 'kind' => 'table', 'title' => rgd_t('Noms à essayer'), 'icon' => '🔤', 'cols' => array_map(static fn($k) => ['id' => $k[0], 'n' => rgd_t($k[1]), 't' => $k[2]], [['nom', 'Nom à essayer', 'text'], ['note', 'Pourquoi, où', 'text'], ['fait', 'Essayé', 'check'], ['res', 'Ce que ça a donné', 'text'], ['src', 'D’après', 'text']]), 'rows' => []];
    $has = []; foreach ($c['rows'] as $r) { $has[rgd_fold((string) (((array) ($r['v'] ?? []))['nom'] ?? ''))] = 1; } $new = [];
    foreach (array_slice(array_filter($L, 'is_array'), 0, 300) as $e) { $n = rgd_str($e['nom'] ?? '', 200); if ($n === '' || isset($has[rgd_fold($n)])) { continue; } $has[rgd_fold($n)] = 1; $r = ['id' => 'r' . bin2hex(random_bytes(6)), 'v' => ['nom' => $n, 'note' => rgd_long($e['note'] ?? '', 900), 'fait' => false, 'res' => '', 'src' => rgd_short($from, 280)]]; $c['rows'][] = $r; $new[] = $r['id']; }
    if (!$new) { $R['already'] = true; return rgd_t('Noms à essayer'); } if (count($c['rows']) > 5000) { throw new LcndaBadInput(rgd_t('Ce tableau est plein : choisis une autre enquête.')); }
    rgd_board_put($pdo, $inv, $p, $at, $c); $now = rgd_board($pdo, $inv, RGD_ESSAIS);
    foreach ($new as $id) { $r = rgd_board_line($now, $id); if (!$r) { throw new LcndaBadInput(rgd_t('Ces noms n’ont pas pu être gardés dans l’enquête.')); } $R['done'][] = ['table' => 'inv_ligne', 'id' => $inv, 'bloc' => RGD_ESSAIS, 'ligne' => $id, 'sig' => rgd_board_sig($r)]; }
    return rgd_t('Noms à essayer') . ' : ' . rgd_short(implode(', ', array_map(static fn($id) => (string) (rgd_board_line($now, $id)['v']['nom'] ?? ''), $new)), 80);
}

/** le tableau du document, tel quel : ses colonnes, ses lignes, et d'où il vient en dessous */
function rgd_table(PDO $pdo, int $inv, string $title, array $T, string $from, array &$R): string
{
    $rows = array_slice(array_values(array_filter(is_array($T['rows'] ?? null) ? $T['rows'] : [], 'is_array')), 0, 5000); $n = max(0, ...array_map('count', $rows ?: [[]])); $head = array_map(static fn($h) => rgd_str($h, 80), array_slice(is_array($T['head'] ?? null) ? array_values($T['head']) : [], 0, 30)); $n = max($n, count($head));
    if (!$rows || !$n) { throw new LcndaBadInput(rgd_t('Ce tableau est vide.')); } if ($n > 30) { throw new LcndaBadInput(rgd_t('Ce tableau a trop de colonnes pour une enquête (30 au plus).')); }
    require_once __DIR__ . '/enquetes_plus.php'; enqp_ensure($pdo); $title = rgd_short($title !== '' ? $title : rgd_t('Un tableau'), 80);
    $cols = []; for ($i = 0; $i < $n; $i++) { $cols[] = ['id' => 'k' . $i, 'n' => ($head[$i] ?? '') !== '' ? $head[$i] : rgd_t('Colonne {n}', ['n' => (string) ($i + 1)]), 't' => 'text']; }
    $lines = []; foreach ($rows as $j => $r) { $v = []; foreach (array_values($r) as $i => $x) { $x = rgd_long($x, 1000); if ($i < $n && $x !== '') { $v['k' . $i] = $x; } } $lines[] = ['id' => 'r' . $j, 'v' => $v]; }
    $c = ['id' => 'c_tab' . substr(sha1((string) json_encode([$from, $title, $cols, $lines], JSON_UNESCAPED_UNICODE)), 0, 12), 'kind' => 'table', 'title' => $title, 'icon' => '▦', 'cols' => $cols, 'rows' => $lines, 'note' => rgd_short($from, 500)];
    [$p, $at] = rgd_board_page($pdo, $inv, $c['id']); if ($at >= 0) { $R['already'] = true; return $title; } if (!$p) { $p = ['custom' => []]; }
    rgd_board_put($pdo, $inv, $p, -1, $c); $now = rgd_board($pdo, $inv, $c['id']); if (!$now) { throw new LcndaBadInput(rgd_t('Ce tableau n’a pas pu être gardé dans l’enquête.')); }
    $R['done'][] = ['table' => 'inv_bloc', 'id' => $inv, 'bloc' => $c['id'], 'sig' => rgd_board_sig($now)];
    return $title;
}

/** true : encore là, tel qu'on l'a laissé · false : changé depuis · null : il n'y est plus */
function rgd_board_mine(PDO $pdo, array $d): ?bool
{
    $c = rgd_board($pdo, safe_int($d['id'] ?? 0), (string) ($d['bloc'] ?? '')); if (!$c) { return null; } $x = ($d['table'] ?? '') === 'inv_ligne' ? rgd_board_line($c, (string) ($d['ligne'] ?? '')) : $c;
    return $x === null ? null : rgd_board_sig($x) === (string) ($d['sig'] ?? '');
}

/** ↶ : ces lignes (ou ce tableau) s'en vont ; le cadre aussi quand il n'a plus rien */
function rgd_board_off(PDO $pdo, array $done): void
{
    $by = []; foreach ($done as $d) { if (in_array($d['table'] ?? '', ['inv_ligne', 'inv_bloc'], true)) { $by[safe_int($d['id'] ?? 0) . '|' . ($d['bloc'] ?? '')][] = $d['table'] === 'inv_bloc' ? null : (string) ($d['ligne'] ?? ''); } }
    foreach ($by as $k => $L) {
        [$inv, $id] = explode('|', (string) $k, 2); $inv = (int) $inv; [$p, $at] = rgd_board_page($pdo, $inv, $id); if ($at < 0) { continue; }
        $p['custom'][$at]['rows'] = in_array(null, $L, true) ? [] : array_values(array_filter($p['custom'][$at]['rows'], static fn($r) => !in_array((string) ($r['id'] ?? ''), $L, true)));
        if (!$p['custom'][$at]['rows']) { array_splice($p['custom'], $at, 1); if (is_array($p['pieces']['nums'] ?? null)) { unset($p['pieces']['nums']['c:' . $id]); } }
        enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => $inv, 'perso' => $p]); rgd_extras_free($pdo, $inv);
    }
}
