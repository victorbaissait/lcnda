<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📒 Fiches, 10 blocs de plus (assets/js/heritage-fiches-plus.js) et la mise en page d'une fiche (assets/js/heritage-fiches-plus2.js) :
 * ce que le serveur vérifie et ce qu'il lit dans la base. Appelé par lib/enquetes_plus.php (enqp_custom_one, enqp_custom_fix,
 * enqp_custom_kiosk, enqp_get) et par lib/topic_sheets.php (🖨 réglages d'impression, 📕 page de garde de chaque fiche).
 *  🍲 recipe · 🏺 heirloom · ✉️ letter · 🔢 keyfig · 🌳 ftree · 🌍 worldtl · 🗺 fmap · ¹ fnote · 💡 didyk · 🎧 avmedia
 *  (🍲 et 💡 : dans les Fiches seulement ; les 8 autres aussi dans une enquête.)
 * Rien n'est lu en ligne : un média d'Internet n'est qu'un lien (↗), jamais téléchargé.
 * En consultation (kiosque, appareil invité du réseau local) : vivants et fiches confidentielles remplacés par « Personne vivante »
 * / « Fiche confidentielle », images privées retirées, et les chiffres, l'arbre, la frise et la carte d'un vivant ne sont pas montrés.
 * Pas de migration numérotée : rien de neuf dans la base (tout est rangé dans la fiche, topic_sheets.data_json).
 * Essais : tests/test-fiches-plus.js
 */

const FP_BOTH = ['heirloom', 'letter', 'keyfig', 'ftree', 'worldtl', 'fmap', 'fnote', 'avmedia'];
const FP_E = FP_BOTH;
const FP_F = [...FP_BOTH, 'recipe', 'didyk'];
const FP_NOPART = ['ftree', 'fmap', 'fnote'];
const FP_PAPERS = ['A4', 'A5', 'Lettre'];
const FP_STYLES = ['classique', 'moderne', 'ancien', 'sobre'];

function fp_bool($v): bool { return !empty($v) && $v !== 'false' && $v !== '0'; }
function fp_pick($v, array $ok, string $def = ''): string { $v = is_scalar($v) ? (string) $v : ''; return in_array($v, $ok, true) ? $v : $def; }
function fp_s($x, string $k, int $max): string { return trim(enqp_str(is_array($x) ? ($x[$k] ?? '') : '', $max)); }

/** un bloc de la série, revu ; $out arrive avec la base commune (id, sorte, titre, icône, couleur) : on ne garde que nos clés */
function fp_one(?PDO $pdo, array $c, array &$out, array &$refs, string $host): void
{
    $base = array_intersect_key($out, array_flip(['id', 'kind', 'title', 'icon', 'color', 'fold']));
    $o = [];
    $L = static fn($k, $max) => enqp3_list($c[$k] ?? null, $max);
    $person = static fn($v) => enqp3_person($v) ?: ['id' => 0, 'n' => ''];
    $who = static fn($v) => ['n' => fp_s($v, 'n', 120), 'pid' => max(0, (int) (is_array($v) ? ($v['pid'] ?? 0) : 0))];
    switch ($out['kind']) {
        case 'recipe':
            $o['from'] = enqp_str($c['from'] ?? '', 200); $o['who'] = $person($c['who'] ?? null); $o['whot'] = enqp_str($c['whot'] ?? '', 120);
            $o['serves'] = enqp_str($c['serves'] ?? '', 40); $o['time'] = enqp_str($c['time'] ?? '', 60); $o['story'] = enqp_str($c['story'] ?? '', 4000); $o['url'] = enqp_url($c['url'] ?? '');
            $o['ings'] = []; foreach ($L('ings', 80) as $x) { $t = fp_s($x, 't', 200); if ($t !== '') { $o['ings'][] = ['id' => enqp_sid($x['id'] ?? '', 'i'), 't' => $t]; } }
            $o['steps'] = []; foreach ($L('steps', 60) as $x) { $t = fp_s($x, 't', 1000); if ($t !== '') { $o['steps'][] = ['id' => enqp_sid($x['id'] ?? '', 's'), 't' => $t]; } }
            $o['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $o['f'] = '';
            break;
        case 'heirloom':
            $o['desc'] = enqp_str($c['desc'] ?? '', 2000); $o['now'] = enqp_str($c['now'] ?? '', 300); $o['story'] = enqp_str($c['story'] ?? '', 6000);
            $o['owners'] = []; foreach ($L('owners', 40) as $x) { $n = fp_s($x, 'n', 120); if ($n === '') { continue; } $o['owners'][] = ['id' => enqp_sid($x['id'] ?? '', 'o'), 'n' => $n, 'pid' => max(0, (int) ($x['pid'] ?? 0)), 'from' => fp_s($x, 'from', 40), 'to' => fp_s($x, 'to', 40), 'note' => fp_s($x, 'note', 300)]; }
            $o['imgs'] = []; foreach ($L('imgs', 12) as $x) { $m = enqp3_media($refs, $x['mid'] ?? 0); if ($m) { $o['imgs'][] = ['mid' => $m, 'cap' => fp_s($x, 'cap', 200)]; } }
            break;
        case 'letter':
            $o['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $o['f'] = ''; $o['tx'] = enqp_str($c['tx'] ?? '', 20000);
            $o['from'] = $who($c['from'] ?? null); $o['to'] = $who($c['to'] ?? null); $o['d'] = enqp_str($c['d'] ?? '', 80); $o['pn'] = enqp_str($c['pn'] ?? '', 120); $o['pl'] = max(0, (int) ($c['pl'] ?? 0));
            $doc = is_array($c['doc'] ?? null) ? $c['doc'] : []; $dk = fp_pick($doc['k'] ?? '', ['source', 'media'], ''); $did = max(0, (int) ($doc['id'] ?? 0));
            $o['doc'] = $dk && $did ? ['k' => $dk, 'id' => $did, 'n' => fp_s($doc, 'n', 160)] : null;
            $o['note'] = enqp_str($c['note'] ?? '', 1000);
            break;
        case 'keyfig':
            $o['mode'] = fp_pick($c['mode'] ?? '', ['person', 'place'], 'person'); $o['p'] = $person($c['p'] ?? null); $o['pl'] = max(0, (int) ($c['pl'] ?? 0)); $o['pn'] = enqp_str($c['pn'] ?? '', 120);
            $o['hide'] = array_values(array_unique(array_filter(array_map(static fn($k) => preg_match('~^[a-z_]{2,20}$~', (string) $k) ? (string) $k : '', array_slice(is_array($c['hide'] ?? null) ? $c['hide'] : [], 0, 30)))));
            $o['own'] = []; foreach ($L('own', 12) as $x) { $n = fp_s($x, 'n', 80); $v = fp_s($x, 'v', 40); if ($n === '' || $v === '') { continue; } $o['own'][] = ['id' => enqp_sid($x['id'] ?? '', 'k'), 'n' => $n, 'v' => $v, 'url' => enqp_url($x['url'] ?? ''), 'note' => fp_s($x, 'note', 200)]; }
            break;
        case 'ftree': $o['p'] = $person($c['p'] ?? null); $o['up'] = max(0, min(4, (int) ($c['up'] ?? 2))); $o['down'] = max(0, min(3, (int) ($c['down'] ?? 1))); break;
        case 'worldtl': $o['p'] = $person($c['p'] ?? null); $o['local'] = fp_bool($c['local'] ?? false); $o['life'] = !array_key_exists('life', $c) || fp_bool($c['life']); break;
        case 'fmap': $o['p'] = $person($c['p'] ?? null); $o['all'] = !array_key_exists('all', $c) || fp_bool($c['all']); $o['line'] = fp_bool($c['line'] ?? false); break;
        case 'fnote': $o['notes'] = []; foreach ($L('notes', 99) as $x) { $t = fp_s($x, 't', 1000); if ($t !== '') { $o['notes'][] = ['id' => enqp_sid($x['id'] ?? '', 'n'), 't' => $t, 'url' => enqp_url($x['url'] ?? '')]; } } break;
        case 'didyk': $o['t'] = enqp_str($c['t'] ?? '', 2000); $o['src'] = enqp_str($c['src'] ?? '', 300); $o['url'] = enqp_url($c['url'] ?? ''); $o['ico'] = enqp_str($c['ico'] ?? '', 8) ?: '💡'; break;
        case 'avmedia':
            $o['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $o['f'] = ''; $o['mt'] = fp_pick($c['mt'] ?? '', ['audio', 'video'], 'audio');
            $o['url'] = enqp_url($c['url'] ?? ''); $o['tx'] = enqp_str($c['tx'] ?? '', 20000); $o['cap'] = enqp_str($c['cap'] ?? '', 300);
            break;
    }
    $out = $base + $o;
}
/** les noms de fichier : ceux de la base (un média supprimé est oublié) */
function fp_fix(array &$c, array $rows): void
{
    if (!in_array($c['kind'] ?? '', ['recipe', 'letter', 'avmedia'], true) || !(int) ($c['mid'] ?? 0)) { return; }
    $r = $rows[(int) $c['mid']] ?? null; $c['f'] = $r ? (string) $r['filename'] : ''; if ($c['f'] === '') { $c['mid'] = 0; }
}
function fp_mids(array $c): array
{
    if (!in_array($c['kind'] ?? '', ['recipe', 'letter', 'avmedia'], true)) { return []; }
    $doc = is_array($c['doc'] ?? null) && ($c['doc']['k'] ?? '') === 'media' ? [(int) ($c['doc']['id'] ?? 0)] : [];
    return [(int) ($c['mid'] ?? 0), ...$doc];
}
/** 🔒 en consultation : les personnes nommées (vivantes ou confidentielles remplacées), les images privées */
function fp_kiosk(array $c, callable $mini, array $priv): array
{
    $kind = $c['kind'] ?? '';
    if (!in_array($kind, FP_F, true)) { return $c; }
    $pers = static function ($v) use ($mini) { if (!is_array($v) || (int) ($v['id'] ?? 0) <= 0) { return $v; } $m = $mini((int) $v['id']); if (!$m) { return ['id' => 0, 'n' => '?']; } return (int) $m['id'] === 0 ? ['id' => 0, 'n' => $m['name']] : $v; };
    foreach (['p', 'who'] as $k) { if (isset($c[$k])) { $c[$k] = $pers($c[$k]); } }
    $who = static function ($v) use ($mini) { if (!is_array($v) || (int) ($v['pid'] ?? 0) <= 0) { return $v; } $m = $mini((int) $v['pid']); if (!$m || (int) $m['id'] === 0) { return ['n' => $m ? $m['name'] : '?', 'pid' => 0]; } return $v; };
    if ($kind === 'letter') { $c['from'] = $who($c['from'] ?? null); $c['to'] = $who($c['to'] ?? null); }
    if ($kind === 'heirloom' && is_array($c['owners'] ?? null)) { $c['owners'] = array_map(static function ($o) use ($who) { if (!is_array($o)) { return $o; } $w = $who(['n' => $o['n'] ?? '', 'pid' => $o['pid'] ?? 0]); $o['n'] = $w['n']; $o['pid'] = $w['pid']; return $o; }, $c['owners']); }
    if (in_array($kind, ['recipe', 'letter', 'avmedia'], true) && !empty($priv[(int) ($c['mid'] ?? 0)])) { $c['mid'] = 0; $c['f'] = ''; }
    if ($kind === 'letter' && is_array($c['doc'] ?? null) && ($c['doc']['k'] ?? '') === 'media' && !empty($priv[(int) ($c['doc']['id'] ?? 0)])) { $c['doc'] = null; }
    return $c;
}

/* ═════════ ce qui est lu (GET enquetes_plus&op=kf…) ═════════ */
function fp_get(PDO $pdo, string $op, array $q): ?array
{
    if (!in_array($op, ['kfnums', 'kftree', 'kfworld', 'kfmap'], true)) { return null; }
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
    return match ($op) {
        'kfnums' => fp_nums($pdo, safe_int($q['pid'] ?? 0), safe_int($q['pl'] ?? 0)),
        'kftree' => fp_tree($pdo, safe_int($q['pid'] ?? 0), max(0, min(4, (int) ($q['up'] ?? 2))), max(0, min(3, (int) ($q['down'] ?? 1)))),
        'kfworld' => fp_world($pdo, safe_int($q['pid'] ?? 0), !empty($q['local']) && (string) $q['local'] !== '0'),
        'kfmap' => fp_map($pdo, (string) ($q['pids'] ?? '')),
    };
}
/** la personne telle qu'on peut la montrer : null si introuvable ; hidden si vivante ou confidentielle en consultation */
function fp_who(PDO $pdo, int $pid): ?array
{
    $m = $pid ? enqb_mini($pdo, $pid) : null; if (!$m) { return null; }
    return ['id' => (int) $m['id'], 'n' => (string) $m['name'], 'years' => (string) $m['years'], 'hidden' => (int) $m['id'] === 0];
}
/** ses unions (familles où elle est conjoint) et leurs enfants */
function fp_unions(PDO $pdo, int $pid): array
{
    $s = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=? ORDER BY id'); $s->execute([$pid, $pid]);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $f) {
        $k = $pdo->prepare('SELECT child_id FROM family_children WHERE family_id=? ORDER BY id'); $k->execute([(int) $f['id']]);
        $out[] = ['fam' => (int) $f['id'], 'partner' => (int) $f['partner1_id'] === $pid ? (int) $f['partner2_id'] : (int) $f['partner1_id'], 'kids' => array_map('intval', $k->fetchAll(PDO::FETCH_COLUMN))];
    }
    return $out;
}
/** 🔢 Chiffres clés : quelques grands nombres, chacun avec d'où il vient (src : la fiche ou le lieu à ouvrir, how : le calcul) */
function fp_nums(PDO $pdo, int $pid, int $pl): array
{
    $figs = [];
    $add = static function (string $k, $v, string $label, string $how, array $src) use (&$figs): void { if ($v === null || $v === '' || $v === 0 && !in_array($k, ['children', 'unions', 'moves'], true)) { return; } $figs[] = ['k' => $k, 'v' => $v, 'label' => $label, 'how' => $how, 'src' => $src]; };
    if ($pl > 0) {
        $s = $pdo->prepare('SELECT id, name FROM places WHERE id=?'); $s->execute([$pl]); $place = $s->fetch(PDO::FETCH_ASSOC);
        if (!$place) { return ['who' => null, 'place' => null, 'figs' => []]; }
        $src = ['k' => 'place', 'id' => $pl];
        $cnt = static function (string $sql, array $a) use ($pdo): int { try { $s = $pdo->prepare($sql); $s->execute($a); return (int) $s->fetchColumn(); } catch (Throwable $_) { return 0; } };
        $births = $cnt("SELECT count(DISTINCT e.person_id) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.place_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM')", [$pl]);
        $deaths = $cnt("SELECT count(DISTINCT e.person_id) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.place_id=? AND t.gedcom_tag IN ('DEAT','BURI')", [$pl]);
        $marr = $cnt("SELECT count(*) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.place_id=? AND t.gedcom_tag='MARR'", [$pl]);
        $evs = $cnt('SELECT count(*) FROM events WHERE place_id=?', [$pl]);
        $names = $cnt("SELECT count(DISTINCT upper(trim(p.last_name))) FROM events e JOIN persons p ON p.id=e.person_id WHERE e.place_id=? AND trim(p.last_name)<>''", [$pl]);
        $span = []; try { $s = $pdo->prepare('SELECT min(year), max(year) FROM events WHERE place_id=? AND year>0'); $s->execute([$pl]); $span = $s->fetch(PDO::FETCH_NUM) ?: []; } catch (Throwable $_) {}
        $add('births', $births, 'naissances ou baptêmes', 'Les personnes de la base nées ou baptisées dans ce lieu', $src);
        $add('marriages', $marr, 'mariages', 'Les mariages de la base célébrés dans ce lieu', $src);
        $add('deaths', $deaths, 'décès ou sépultures', 'Les personnes de la base mortes ou enterrées dans ce lieu', $src);
        $add('names', $names, 'noms de famille', 'Les noms de famille différents des personnes qui ont un événement dans ce lieu', $src);
        $add('events', $evs, 'événements', 'Tous les événements de la base placés dans ce lieu', $src);
        if (!empty($span[0]) && !empty($span[1])) { $add('span', (int) $span[1] - (int) $span[0], 'ans de présence', sprintf('Du premier événement (%d) au dernier (%d)', (int) $span[0], (int) $span[1]), $src); }
        return ['who' => null, 'place' => ['id' => $pl, 'n' => (string) $place['name']], 'figs' => $figs];
    }
    $who = fp_who($pdo, $pid);
    if (!$who) { return ['who' => null, 'place' => null, 'figs' => []]; }
    if ($who['hidden']) { return ['who' => $who, 'place' => null, 'figs' => [], 'hidden' => 1]; }
    $p = enqb_person($pdo, $pid); $src = ['k' => 'person', 'id' => $pid];
    $evs = enqb_events($pdo, $pid);
    $b = (int) ($p['birth'] ?? 0); $d = (int) ($p['death'] ?? 0);
    if ($b && $d && $d >= $b) { $add('age', $d - $b, 'ans à sa mort', sprintf('Décès (%d) moins naissance (%d), d’après sa fiche', $d, $b), $src); }
    $un = fp_unions($pdo, $pid); $kids = array_values(array_unique(array_merge(...array_map(static fn($u) => $u['kids'], $un ?: [['kids' => []]]))));
    $add('children', count($kids), count($kids) > 1 ? 'enfants' : 'enfant', 'Les enfants de ses couples dans la base', $src);
    $add('unions', count($un), count($un) > 1 ? 'unions' : 'union', 'Ses couples dans la base (mariés ou non)', $src);
    $gk = 0; foreach ($kids as $k) { foreach (fp_unions($pdo, $k) as $u) { $gk += count($u['kids']); } }
    if ($gk) { $add('grandkids', $gk, 'petits-enfants', 'Les enfants de ses enfants dans la base', $src); }
    $sib = 0; try { $s = $pdo->prepare('SELECT count(DISTINCT c2.child_id) FROM family_children c1 JOIN family_children c2 ON c2.family_id=c1.family_id WHERE c1.child_id=? AND c2.child_id<>?'); $s->execute([$pid, $pid]); $sib = (int) $s->fetchColumn(); } catch (Throwable $_) {}
    if ($sib) { $add('siblings', $sib, $sib > 1 ? 'frères et sœurs' : 'frère ou sœur', 'Les autres enfants de ses parents dans la base', $src); }
    $places = []; $moves = 0; $last = 0;
    foreach ($evs as $e) { if (!$e['place_id']) { continue; } $places[$e['place_id']] = true; if ($last && $e['place_id'] !== $last) { $moves++; } $last = $e['place_id']; }
    $add('places', count($places), count($places) > 1 ? 'lieux de vie' : 'lieu de vie', 'Les lieux différents de ses événements', $src);
    if ($places) { $add('moves', $moves, $moves > 1 ? 'déménagements' : 'déménagement', 'Les changements de lieu d’un événement daté au suivant', $src); }
    $first = null; foreach ($evs as $e) { if ($e['tag'] === 'MARR' && $e['year']) { $first = $first === null ? $e['year'] : min($first, $e['year']); } }
    if ($first && $b && $first > $b) { $add('agemarr', $first - $b, 'ans à son premier mariage', sprintf('Premier mariage (%d) moins naissance (%d)', $first, $b), $src); }
    $kb = []; foreach ($kids as $k) { $kp = enqb_person($pdo, $k); if ($kp && (int) ($kp['birth'] ?? 0)) { $kb[] = (int) $kp['birth']; } }
    if ($kb && $b && min($kb) > $b) { $add('agekid', min($kb) - $b, 'ans à son premier enfant', sprintf('Naissance du premier enfant (%d) moins sa naissance (%d)', min($kb), $b), $src); }
    $add('events', count($evs), count($evs) > 1 ? 'événements notés' : 'événement noté', 'Ses événements et ceux de ses couples dans la base', $src);
    return ['who' => $who, 'place' => null, 'figs' => $figs];
}
/** 🌳 l'arbre autour d'une personne : ses ancêtres (numéros Sosa, up générations) et ses descendants (down générations) */
function fp_tree(PDO $pdo, int $pid, int $up, int $down): array
{
    $who = fp_who($pdo, $pid); if (!$who) { return ['root' => null, 'anc' => [], 'desc' => []]; }
    if ($who['hidden']) { return ['root' => ['id' => 0, 'n' => $who['n'], 'years' => ''], 'anc' => (object) [], 'desc' => [], 'hidden' => 1]; }
    $mini = static function (int $id) use ($pdo): ?array { $m = fp_who($pdo, $id); return $m ? ['id' => $m['id'], 'n' => $m['n'], 'years' => $m['hidden'] ? '' : $m['years']] : null; };
    $anc = [];
    $walk = static function (int $id, int $sosa, int $gen) use (&$walk, &$anc, $pdo, $up, $mini): void {
        if ($gen > $up || $id <= 0) { return; }
        [$f, $m] = enqb_parents($pdo, $id);
        if ($f) { $anc[(string) (2 * $sosa)] = $mini($f); $walk($f, 2 * $sosa, $gen + 1); }
        if ($m) { $anc[(string) (2 * $sosa + 1)] = $mini($m); $walk($m, 2 * $sosa + 1, $gen + 1); }
    };
    $walk($pid, 1, 1);
    $count = 0;
    $kids = static function (int $id, int $gen) use (&$kids, $pdo, $down, $mini, &$count): array {
        if ($gen > $down || $count > 200) { return []; }
        $out = [];
        foreach (fp_unions($pdo, $id) as $u) { foreach ($u['kids'] as $k) { $m = $mini($k); if (!$m) { continue; } $count++; $out[] = $m + ['kids' => $kids($k, $gen + 1)]; } }
        return $out;
    };
    return ['root' => $mini($pid), 'anc' => (object) $anc, 'desc' => $kids($pid, 1), 'up' => $up, 'down' => $down];
}
/** 🌍 sa vie à côté de l'Histoire : ses événements datés et ceux du monde et du lieu (monde-autour.json et les miens, chacun avec sa source ↗) */
function fp_world(PDO $pdo, int $pid, bool $local): array
{
    $who = fp_who($pdo, $pid); if (!$who) { return ['who' => null, 'life' => [], 'world' => []]; }
    if ($who['hidden']) { return ['who' => $who, 'life' => [], 'world' => [], 'hidden' => 1]; }
    $p = enqb_person($pdo, $pid); $b = (int) ($p['birth'] ?? 0); $d = (int) ($p['death'] ?? 0);
    $life = []; $pl = 0;
    foreach (enqb_events($pdo, $pid) as $e) { if (!$e['year']) { continue; } if (!$pl && $e['place_id'] && in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true)) { $pl = $e['place_id']; } $life[] = ['y' => $e['year'], 'd' => $e['date'] !== '' ? $e['date'] : (string) $e['year'], 't' => $e['label'], 'pn' => $e['place']]; }
    if (!$b && $life) { $b = $life[0]['y']; }
    if (!$d) { $d = $life ? max(array_column($life, 'y')) : 0; }
    if (!$b) { return ['who' => $who, 'life' => $life, 'world' => [], 'from' => 0, 'to' => 0, 'reason' => 'Aucune date connue : impossible de la placer dans l’Histoire.']; }
    if (!$d || $d < $b) { $d = min((int) date_ici('Y'), $b + 80); }
    if (!function_exists('world_events_bundled')) { require_once __DIR__ . '/monde_autour.php'; }
    $w = ['list' => []];
    try { $w = enqp3_epoque($pdo, ['from' => $b, 'to' => $d, 'pl' => $pl, 'local' => $local ? 1 : 0]); } catch (Throwable $_) {}
    $world = array_map(static fn($x) => ['from' => (int) $x['from'], 'to' => (int) $x['to'], 'title' => (string) $x['title'], 'cat' => (string) $x['cat'], 'local' => !empty($x['local']), 'src' => (string) $x['src'], 'url' => (string) $x['url']], $w['list'] ?? []);
    return ['who' => $who, 'life' => $life, 'world' => $world, 'from' => $b, 'to' => $d, 'place' => (string) ($w['place'] ?? '')];
}
/** 🗺 les lieux d'une ou plusieurs personnes (ceux de la fiche) : coordonnées relues dans la base ; un vivant en consultation n'est pas montré */
function fp_map(PDO $pdo, string $pids): array
{
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', $pids))))), 0, 30);
    $pts = []; $hidden = 0; $people = [];
    foreach ($ids as $id) {
        $who = fp_who($pdo, $id); if (!$who) { continue; }
        if ($who['hidden']) { $hidden++; continue; }
        $people[] = ['id' => $who['id'], 'n' => $who['n']];
        foreach (enqb_events($pdo, $id) as $e) {
            if (!$e['place_id']) { continue; }
            $pts[] = ['pid' => $who['id'], 'who' => $who['n'], 'd' => $e['date'] !== '' ? $e['date'] : ($e['year'] ? (string) $e['year'] : ''), 'y' => $e['year'], 't' => $e['label'], 'pl' => $e['place_id'], 'pn' => $e['place'], 'lat' => $e['lat'], 'lon' => $e['lon']];
        }
    }
    usort($pts, static fn($a, $b) => ($a['y'] ?: PHP_INT_MAX) <=> ($b['y'] ?: PHP_INT_MAX));
    return ['pts' => array_slice($pts, 0, 300), 'people' => $people, 'hidden' => $hidden];
}

/* ═════════ 🖨 réglages d'impression et 📕 page de garde d'une fiche (topic_sheets.data_json : print, garde) ═════════ */
function fp_print_clean($v): array
{
    if (!is_array($v) || !$v) { return []; }
    $out = ['paper' => fp_pick($v['paper'] ?? '', FP_PAPERS, 'A4'), 'orientation' => fp_pick($v['orientation'] ?? '', ['portrait', 'landscape'], 'portrait'),
        'margin' => max(5, min(40, (int) ($v['margin'] ?? 12))), 'head' => trim(enqp_str($v['head'] ?? '', 120)), 'foot' => trim(enqp_str($v['foot'] ?? '', 120)), 'nums' => !array_key_exists('nums', $v) || fp_bool($v['nums'])];
    return $out;
}
function fp_garde_clean($v): array
{
    if (!is_array($v) || !$v) { return []; }
    $out = ['on' => fp_bool($v['on'] ?? false), 'title' => trim(enqp_str($v['title'] ?? '', 200)), 'sub' => trim(enqp_str($v['sub'] ?? '', 300)), 'author' => trim(enqp_str($v['author'] ?? '', 120)),
        'date' => trim(enqp_str($v['date'] ?? '', 60)), 'style' => fp_pick($v['style'] ?? '', FP_STYLES, 'classique'), 'mid' => max(0, (int) ($v['mid'] ?? 0)), 'f' => ''];
    if (isset($v['color']) && preg_match('~^#[0-9a-fA-F]{6}$~', (string) $v['color'])) { $out['color'] = (string) $v['color']; }
    return $out;
}
/** la photo de la page de garde : le nom de fichier relu dans la base ; en consultation, une image privée n'est pas montrée */
function fp_garde_fix(PDO $pdo, array $g): array
{
    if (!$g || !(int) ($g['mid'] ?? 0)) { return $g; }
    $rows = enqp_media_rows($pdo, [(int) $g['mid']]); $r = $rows[(int) $g['mid']] ?? null;
    $g['f'] = $r ? (string) $r['filename'] : ''; if ($g['f'] === '') { $g['mid'] = 0; return $g; }
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) {
        if (!function_exists('ep_media_private')) { require_once __DIR__ . '/enquete_photo.php'; }
        $priv = function_exists('ep_media_private') ? ep_media_private($pdo, [(int) $g['mid']]) : [];
        if (!empty($priv[(int) $g['mid']])) { $g['mid'] = 0; $g['f'] = ''; }
    }
    return $g;
}
