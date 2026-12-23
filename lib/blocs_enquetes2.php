<?php
declare(strict_types=1);

/**
 * 🧱 Blocs d'enquête, 2e série (assets/js/heritage-blocs-enquetes-2.js, heritage-blocs-enquetes-2b.js) : ce que le serveur
 * vérifie et lit pour les 17 blocs nouveaux, les 20 blocs de la fiche d'une personne posés ailleurs (👤 pblock) et la liste
 * à cocher / le budget des Fiches (clist, cbudget). Appelé par lib/enquetes_plus.php (enqp_custom_one, enqp_custom_fix,
 * enqp_custom_kiosk, enqp_get, enqp_post) et par api.php (investigations_data : 💬 le résumé en une phrase dans la liste).
 * Rien n'est envoyé en ligne : on relit la base (événements, participants, témoins, recensements, lieux) et le relief installé.
 *  🧭 rplan · 🏠 census · 📅 decen · 🎖 matri · 📜 notar · 🌐 askweb · 🕰 cluetl · 🎂 agecalc · ✒️ scripts · 🤝 godw
 *  · 🔤 namevar · 🚶 dist · 📑 proofrep · 🗑 discard · 💬 oneline · 🤲 handover · 📒 tofiche · 👤 pblock · ☑️ clist · 💶 cbudget
 * En consultation (kiosque, appareil invité) : vivants et fiches confidentielles remplacés, images privées retirées.
 * Essais : tests/test-blocs-enquetes-2.js
 */

const ENQ7_BOTH = ['rplan', 'census', 'decen', 'matri', 'notar', 'askweb', 'cluetl', 'agecalc', 'scripts', 'godw', 'namevar', 'dist', 'proofrep', 'discard', 'pblock'];
const ENQ7_E = [...ENQ7_BOTH, 'oneline', 'handover', 'tofiche'];
const ENQ7_F = [...ENQ7_BOTH, 'clist', 'cbudget'];
// partagés d'un hôte à l'autre (les blocs qui n'allaient que dans un des deux)
const ENQ7_SHARE_E = ['sosa', 'ba', 'tour', 'quiz', 'datecalc'];
const ENQ7_SHARE_F = ['counter', 'sched', 'kanban', 'mail', 'cands', 'proof', 'dnam', 'illeg', 'conf', 'cal', 'vote'];
const ENQ7_PB = ['adresses', 'lieux', 'frise_contexte', 'loisirs', 'recettes', 'apparence', 'papiers', 'biens', 'ecrits', 'parrainages', 'fonctions', 'justice',
    'a_verifier', 'chiffres', 'dates', 'scolarite', 'animaux', 'prix_locaux', 'amis', 'sante'];
const ENQ7_ROLES = ['cure', 'vicaire', 'greffier', 'notaire', 'officier', 'temoin', 'autre'];

function enq7_year($v): int { $y = (int) $v; return $y >= 1000 && $y <= 2100 ? $y : 0; }
function enq7_bool($v): bool { return !empty($v) && $v !== 'false' && $v !== '0'; }
function enq7_pick($v, array $ok, string $def = ''): string { $v = is_scalar($v) ? (string) $v : ''; return in_array($v, $ok, true) ? $v : $def; }

/** un bloc de la 2e série, revu ; $out est déjà la base commune */
function enq7_one(?PDO $pdo, array $c, array &$out, array &$refs, string $host): void
{
    $L = static fn($k, $max) => enqp3_list($c[$k] ?? null, $max);
    $S = static fn($x, $k, $max) => trim(enqp_str($x[$k] ?? '', $max));
    $person = static function () use ($c, &$out): void { $p = enqp3_person($c['p'] ?? null); $out['p'] = $p ?: ['id' => 0, 'n' => '']; };
    $place = static function () use ($c, &$out): void { $out['pl'] = max(0, (int) ($c['pl'] ?? 0)); $out['pn'] = enqp_str($c['pn'] ?? '', 120); };
    $rows = static function (string $k, int $max, callable $one) use ($L, &$out): void { $out[$k] = []; foreach ($L($k, $max) as $x) { $r = $one($x); if ($r) { $out[$k][] = ['id' => enqp_sid($x['id'] ?? '', 'r')] + $r; } } };
    switch ($out['kind']) {
        case 'rplan': $person(); $rows('rows', 60, static fn($x) => ($s = $S($x, 'src', 200)) === '' ? null : ['src' => $s, 'proves' => $S($x, 'proves', 300), 'tag' => preg_match('~^[A-Z_]{2,8}$~', (string) ($x['tag'] ?? '')) ? (string) $x['tag'] : '', 'done' => enq7_bool($x['done'] ?? false)]); break;
        case 'census':
            $place(); $out['y'] = enq7_year($c['y'] ?? 0); $out['addr'] = enqp_str($c['addr'] ?? '', 200); $out['cote'] = enqp_str($c['cote'] ?? '', 120);
            $rows('rows', 200, static function ($x) use ($S) {
                if ($S($x, 'nom', 80) === '' && $S($x, 'pre', 80) === '') { return null; }
                $sent = is_array($x['sent'] ?? null) && (int) ($x['sent']['mid'] ?? 0) > 0 ? ['rec' => (int) ($x['sent']['rec'] ?? 0), 'mid' => (int) $x['sent']['mid']] : null;
                return ['house' => $S($x, 'house', 20), 'fam' => $S($x, 'fam', 20), 'nom' => $S($x, 'nom', 80), 'pre' => $S($x, 'pre', 80), 'age' => $S($x, 'age', 20), 'job' => $S($x, 'job', 120), 'role' => $S($x, 'role', 80), 'note' => $S($x, 'note', 300)] + ($sent ? ['sent' => $sent] : []);
            });
            break;
        case 'decen':
            $place(); $from = enq7_year($c['from'] ?? 0); $to = enq7_year($c['to'] ?? 0); if ($from && $to && $to < $from) { [$from, $to] = [$to, $from]; } if ($from && $to - $from > 150) { $to = $from + 150; }
            $out['from'] = $from; $out['to'] = $to; $out['ys'] = [];
            foreach ($L('ys', 160) as $x) { $y = enq7_year($x['y'] ?? 0); if (!$y || ($from && ($y < $from || $y > $to))) { continue; } $out['ys'][] = ['y' => $y, 's' => enq7_pick($x['s'] ?? '', ['seen', 'missing', 'none'], ''), 'cote' => $S($x, 'cote', 80)]; }
            break;
        case 'matri': $person(); $rows('rows', 20, static fn($x) => ['classe' => enq7_year($x['classe'] ?? 0), 'bureau' => $S($x, 'bureau', 120), 'mat' => $S($x, 'mat', 40), 'url' => enqp_url($x['url'] ?? ''), 'note' => $S($x, 'note', 400)]); break;
        case 'notar': $rows('rows', 80, static fn($x) => ($w = $S($x, 'who', 120)) === '' && $S($x, 'cote', 120) === '' ? null : ['who' => $w, 'per' => $S($x, 'per', 80), 'cote' => $S($x, 'cote', 120), 'exp' => $S($x, 'exp', 300), 'st' => enq7_pick($x['st'] ?? '', ['todo', 'asked', 'seen', 'none'], 'todo')]); break;
        case 'askweb': $rows('rows', 80, static fn($x) => ($q = $S($x, 'q', 300)) === '' ? null : ['where' => $S($x, 'where', 120), 'url' => enqp_url($x['url'] ?? ''), 'd' => enqp_ymd($x['d'] ?? ''), 'q' => $q, 'ans' => $S($x, 'ans', 1000), 'st' => enq7_pick($x['st'] ?? '', ['open', 'answered', 'closed'], 'open')]); break;
        case 'cluetl': $out['hyp'] = enqp_str($c['hyp'] ?? '', 200); $rows('rows', 120, static fn($x) => ($t = $S($x, 't', 300)) === '' ? null : ['d' => $S($x, 'd', 80), 'k' => is_numeric($x['k'] ?? null) ? (int) $x['k'] : null, 't' => $t, 'side' => enq7_pick($x['side'] ?? '', ['pro', 'contra'], '')]); break;
        case 'agecalc': $person(); $out['base'] = enq7_bool($c['base'] ?? true); $rows('rows', 60, static fn($x) => !enq7_year($x['y'] ?? 0) || !is_numeric($x['age'] ?? null) ? null : ['y' => enq7_year($x['y']), 'age' => max(0, min(130, (int) $x['age'])), 'src' => $S($x, 'src', 200)]); break;
        case 'scripts':
            $out['items'] = [];
            foreach ($L('items', 24) as $x) { $out['items'][] = ['id' => enqp_sid($x['id'] ?? '', 'i'), 'mid' => enqp3_media($refs, $x['mid'] ?? 0), 'f' => '', 'iw' => max(0, min(30000, (int) ($x['iw'] ?? 0))), 'ih' => max(0, min(30000, (int) ($x['ih'] ?? 0))),
                'crop' => enqp3_crop($x['crop'] ?? null), 'who' => $S($x, 'who', 120), 'role' => enq7_pick($x['role'] ?? '', ENQ7_ROLES, 'autre'), 'act' => $S($x, 'act', 120), 'note' => $S($x, 'note', 300)]; }
            break;
        case 'godw': $person(); $out['min'] = max(1, min(9, (int) ($c['min'] ?? 1))); break;
        case 'namevar': $rows('rows', 60, static fn($x) => ($n = $S($x, 'n', 80)) === '' ? null : ['n' => $n, 'lvl' => max(1, min(5, (int) ($x['lvl'] ?? 3))), 'note' => $S($x, 'note', 200)]); break;
        case 'dist':
            $out['auto'] = enq7_bool($c['auto'] ?? true); $out['pls'] = [];
            foreach ($L('pls', 20) as $x) { $pl = max(0, (int) ($x['pl'] ?? 0)); if ($pl) { $out['pls'][] = ['pl' => $pl, 'pn' => $S($x, 'pn', 120)]; } }
            break;
        case 'proofrep': $out['text'] = enqp_str($c['text'] ?? '', 20000); $rows('notes', 60, static fn($x) => ($t = $S($x, 't', 500)) === '' ? null : ['t' => $t]); break;
        case 'discard': $rows('rows', 80, static fn($x) => ($w = $S($x, 'what', 200)) === '' ? null : ['what' => $w, 'why' => $S($x, 'why', 600), 'd' => enqp_ymd($x['d'] ?? '')]); break;
        case 'oneline': $out['text'] = trim(preg_replace('~\s+~u', ' ', enqp_str($c['text'] ?? '', 240))); break;
        case 'handover': $out['text'] = enqp_str($c['text'] ?? '', 8000); $out['to'] = enqp_str($c['to'] ?? '', 120); $out['d'] = enqp_ymd($c['d'] ?? ''); break;
        case 'tofiche': $out['sid'] = max(0, (int) ($c['sid'] ?? 0)); $out['sn'] = enqp_str($c['sn'] ?? '', 120); $out['at'] = enqp_ymd($c['at'] ?? ''); break;
        case 'pblock': $person(); $out['key'] = enq7_pick($c['key'] ?? '', ENQ7_PB, 'adresses'); break;
        case 'clist': case 'cbudget': {
            $out['items'] = [];
            foreach ($L('items', 300) as $x) { $t = $S($x, 't', 300); if ($t === '') { continue; } $out['items'][] = $out['kind'] === 'clist' ? ['t' => $t, 'done' => enq7_bool($x['done'] ?? false)] : ['t' => $t, 'amount' => (string) enqp_numv($x['amount'] ?? 0)]; }
            unset($out['text']); break;
        }
    }
}
/** les noms de fichier des écritures : ceux de la base */
function enq7_fix(array &$c, array $rows): void
{
    if (($c['kind'] ?? '') !== 'scripts' || !is_array($c['items'] ?? null)) { return; }
    foreach ($c['items'] as &$it) { $r = $rows[(int) $it['mid']] ?? null; $it['f'] = $r ? (string) $r['filename'] : ''; if ($it['f'] === '') { $it['mid'] = 0; } }
    unset($it);
}
function enq7_mids(array $c): array
{
    return ($c['kind'] ?? '') === 'scripts' ? array_map(static fn($i) => is_array($i) ? (int) ($i['mid'] ?? 0) : 0, is_array($c['items'] ?? null) ? $c['items'] : []) : [];
}
/** 🔒 en consultation : la personne choisie, les images privées */
function enq7_kiosk(array $c, callable $mini, array $priv): array
{
    if (in_array($c['kind'] ?? '', ['rplan', 'matri', 'agecalc', 'godw', 'pblock'], true) && is_array($c['p'] ?? null) && (int) ($c['p']['id'] ?? 0) > 0) {
        $m = $mini((int) $c['p']['id']); if (!$m) { $c['p'] = ['id' => 0, 'n' => '?']; } elseif ((int) $m['id'] === 0) { $c['p'] = ['id' => 0, 'n' => $m['name']]; }
    }
    if (($c['kind'] ?? '') === 'scripts' && is_array($c['items'] ?? null)) { foreach ($c['items'] as &$it) { if (is_array($it) && !empty($priv[(int) ($it['mid'] ?? 0)])) { $it['mid'] = 0; $it['f'] = ''; } } unset($it); }
    return $c;
}

/* ═════════ ce qui est lu (GET enquetes_plus&op=k7…) ═════════ */
function enq7_get(PDO $pdo, string $op, array $q): ?array
{
    if (!str_starts_with($op, 'k7')) { return null; }
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
    $pid = safe_int($q['pid'] ?? 0);
    if (!$pid && ($iid = safe_int($q['iid'] ?? 0))) { $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$iid]); $pid = (int) $s->fetchColumn(); }
    return match ($op) {
        'k7who' => ['who' => enq7_who($pdo, $pid)],
        'k7plan' => enq7_plan($pdo, $pid),
        'k7ages' => enq7_ages($pdo, $pid),
        'k7wit' => enq7_wit($pdo, $pid),
        'k7dist' => enq7_dist($pdo, $pid, (string) ($q['pls'] ?? ''), !empty($q['auto'])),
        default => null,
    };
}
function enq7_who(PDO $pdo, int $pid): ?array { $m = $pid ? enqb_mini($pdo, $pid) : null; return $m ? ['id' => (int) $m['id'], 'n' => (string) $m['name'], 'years' => (string) $m['years'], 'gender' => (string) ($m['gender'] ?? '')] : null; }
/** 🧭 ce que la base sait déjà : les sortes d'actes présentes, le sexe, la naissance (pour le plan de recherche) */
function enq7_plan(PDO $pdo, int $pid): array
{
    $who = enq7_who($pdo, $pid); if (!$who || !$who['id']) { return ['who' => $who, 'have' => [], 'birth' => 0, 'death' => 0]; }
    $s = $pdo->prepare("SELECT DISTINCT t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? OR e.family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?)");
    $s->execute([$pid, $pid, $pid]); $have = array_values(array_filter(array_map('strval', $s->fetchAll(PDO::FETCH_COLUMN))));
    try { $c = $pdo->prepare('SELECT count(*) FROM census_members WHERE person_id=?'); $c->execute([$pid]); if ((int) $c->fetchColumn() && !in_array('CENS', $have, true)) { $have[] = 'CENS'; } } catch (Throwable $_) {}
    $p = enqb_person($pdo, $pid);
    return ['who' => $who, 'have' => $have, 'birth' => (int) ($p['birth'] ?? 0), 'death' => (int) ($p['death'] ?? 0), 'gender' => (string) ($p['gender'] ?? ''),
        'fisc' => function_exists('fd_state_of') ? fd_state_of($pdo, $pid) : ['st' => '', 'closed' => []]]; // 🧾 ce que dit la table des décès : « néant » → plus de succession ; une déclaration → elle passe en tête (lib/fisc_deces.php)
}
/** 🎂 les âges écrits dans les actes : recensements (âge relevé), événements (« âgé de 34 ans ») */
function enq7_ages(PDO $pdo, int $pid): array
{
    $who = enq7_who($pdo, $pid); $out = [];
    if (!$who || !$who['id']) { return ['who' => $who, 'rows' => []]; }
    try {
        $s = $pdo->prepare('SELECT m.age_text, r.year, r.date_text FROM census_members m JOIN census_records r ON r.id=m.census_id WHERE m.person_id=? ORDER BY r.year');
        $s->execute([$pid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if (preg_match('~(\d{1,3})~', (string) $r['age_text'], $m) && enq7_year($r['year'])) { $out[] = ['y' => (int) $r['year'], 'age' => (int) $m[1], 'src' => 'Recensement ' . (int) $r['year']]; } }
    } catch (Throwable $_) {}
    $s = $pdo->prepare("SELECT e.year, e.date_text, e.description, e.title, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND (e.description LIKE '%ans%' OR e.title LIKE '%ans%' OR e.description LIKE '%age%')");
    $s->execute([$pid]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $y = enq7_year($r['year']) ?: (preg_match('~\b(1[0-9]{3}|20[0-9]{2})\b~', (string) $r['date_text'], $m) ? (int) $m[1] : 0); if (!$y) { continue; }
        if (preg_match('~(?:âgée?|age[d]?|âge)\s*(?:de|:)?\s*(\d{1,3})\s*ans~iu', (string) $r['description'] . ' ' . (string) $r['title'], $m)) { $out[] = ['y' => $y, 'age' => (int) $m[1], 'src' => trim((string) $r['label']) . ' ' . $y]; }
    }
    usort($out, static fn($a, $b) => $a['y'] <=> $b['y']);
    return ['who' => $who, 'rows' => $out];
}
/** 🤝 qui revient dans les actes de la personne : participants (parrain, marraine, témoin…) et témoins, comptés par acte */
function enq7_wit(PDO $pdo, int $pid): array
{
    $who = enq7_who($pdo, $pid); if (!$who || !$who['id']) { return ['who' => $who, 'rows' => [], 'acts' => 0]; }
    $s = $pdo->prepare("SELECT e.id, e.year, e.date_text, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? OR e.family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?)");
    $s->execute([$pid, $pid, $pid]); $acts = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $acts[(int) $r['id']] = trim((string) $r['label'] . ' ' . ($r['year'] ?: $r['date_text'])); }
    $seen = [];
    $add = static function (int $eid, int $who, string $role) use (&$seen, $pid): void { if ($who <= 0 || $who === $pid) { return; } $seen[$who]['acts'][$eid] = true; if ($role !== '') { $seen[$who]['roles'][$role] = true; } };
    $ids = array_keys($acts);
    foreach (array_chunk($ids, 400) as $ch) {
        $in = implode(',', array_map('intval', $ch));
        try { foreach ($pdo->query("SELECT event_id, person_id, role, role_label FROM event_participants WHERE event_id IN ($in)") as $r) { $add((int) $r['event_id'], (int) $r['person_id'], trim((string) ($r['role_label'] ?: $r['role']))); } } catch (Throwable $_) {}
        try { foreach ($pdo->query("SELECT event_id, person_id, note FROM event_witnesses WHERE event_id IN ($in)") as $r) { $add((int) $r['event_id'], (int) $r['person_id'], trim((string) $r['note']) ?: 'témoin'); } } catch (Throwable $_) {}
    }
    $rows = [];
    foreach ($seen as $p => $x) { $m = enq7_who($pdo, (int) $p); if (!$m) { continue; } $rows[] = ['who' => $m, 'n' => count($x['acts']), 'roles' => array_keys($x['roles'] ?? []), 'acts' => array_values(array_map(static fn($e) => $acts[$e] ?? '', array_keys($x['acts'])))]; }
    usort($rows, static fn($a, $b) => $b['n'] <=> $a['n'] ?: strcmp($a['who']['n'], $b['who']['n']));
    return ['who' => $who, 'rows' => array_slice($rows, 0, 80), 'acts' => count($acts)];
}
/** 🚶 les lieux (ceux de la personne et ceux choisis) et la marche entre eux : ligne droite × 1,3 à 5 km/h ; Tobler si le relief est installé */
function enq7_dist(PDO $pdo, int $pid, string $pls, bool $auto): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', explode(',', $pls)))));
    if ($auto && $pid) { $s = $pdo->prepare('SELECT DISTINCT e.place_id FROM events e WHERE e.place_id IS NOT NULL AND (e.person_id=? OR e.family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?))'); $s->execute([$pid, $pid, $pid]); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $x) { if (!in_array((int) $x, $ids, true)) { $ids[] = (int) $x; } } }
    $ids = array_slice($ids, 0, 12); $places = [];
    foreach ($ids as $id) { $s = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); if ($r && is_numeric($r['latitude']) && is_numeric($r['longitude']) && ((float) $r['latitude'] || (float) $r['longitude'])) { $places[] = ['pl' => (int) $r['id'], 'n' => (string) $r['name'], 'lat' => (float) $r['latitude'], 'lon' => (float) $r['longitude']]; } }
    if (!function_exists('l10t_walk')) { require_once __DIR__ . '/lot10_terre_gens.php'; }
    $alt = null;
    try { if (!function_exists('meteo_altitude')) { require_once __DIR__ . '/meteo.php'; } $alt = static fn($la, $lo) => meteo_altitude((float) $la, (float) $lo); } catch (Throwable $_) { $alt = null; }
    $relief = false; $pairs = [];
    for ($i = 0, $n = count($places); $i < $n; $i++) {
        for ($j = $i + 1; $j < $n; $j++) {
            $a = $places[$i]; $b = $places[$j];
            $km = l10t_km($a['lat'], $a['lon'], $b['lat'], $b['lon']); $path = $km * L10T_DETOUR;
            $row = ['a' => $i, 'b' => $j, 'km' => round($km, 1), 'path' => round($path, 1), 'hours' => round($path / 5, 2), 'tobler' => null];
            if ($alt && $km > 0.2 && $km <= 80) {
                $pts = []; $steps = (int) max(4, min(60, round($km * 2)));
                for ($k = 0; $k <= $steps; $k++) { $la = $a['lat'] + ($b['lat'] - $a['lat']) * $k / $steps; $lo = $a['lon'] + ($b['lon'] - $a['lon']) * $k / $steps; $z = null; try { $z = $alt($la, $lo); } catch (Throwable $_) {} if ($z === null) { $pts = []; break; } $pts[] = [$la, $lo, (float) $z]; }
                if (count($pts) > 1) { $w = l10t_walk($pts); $row['tobler'] = ['hours' => $w['hours'], 'up' => $w['up'], 'down' => $w['down']]; $relief = true; }
            }
            $pairs[] = $row;
        }
    }
    return ['places' => $places, 'pairs' => $pairs, 'relief' => $relief, 'detour' => L10T_DETOUR];
}

/* ═════════ ce qui est écrit (POST enquetes_plus {op: k7census | k7census_undo}) ═════════ */
function enq7_post(PDO $pdo, string $op, array $d): ?array
{
    if (!in_array($op, ['k7census', 'k7census_undo'], true)) { return null; }
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { throw new RuntimeException('Mode consultation : rien ne peut être modifié.'); }
    require_once __DIR__ . '/recensements_foyer.php';
    census_ensure($pdo);
    if ($op === 'k7census') {
        $y = enq7_year($d['y'] ?? 0); if (!$y) { throw new RuntimeException('Écris l’année du recensement.'); }
        $rec = max(0, (int) ($d['rec'] ?? 0)); $new = false;
        if ($rec) { $s = $pdo->prepare('SELECT id FROM census_records WHERE id=?'); $s->execute([$rec]); $rec = (int) $s->fetchColumn(); }
        if (!$rec) {
            $pl = max(0, (int) ($d['pl'] ?? 0)); if ($pl) { $s = $pdo->prepare('SELECT id FROM places WHERE id=?'); $s->execute([$pl]); $pl = (int) $s->fetchColumn(); }
            $pdo->prepare("INSERT INTO census_records(year, date_text, status, address, place_id, notes) VALUES(?,?, 'done', ?, ?, ?)")->execute([$y, (string) $y, enqp_str($d['addr'] ?? '', 200), $pl ?: null, enqp_str($d['cote'] ?? '', 200)]);
            $rec = (int) $pdo->lastInsertId(); $new = true;
        }
        $made = [];
        foreach (array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, 60) as $r) {
            if (!is_array($r)) { continue; }
            $name = trim(enqp_str($r['pre'] ?? '', 80) . ' ' . enqp_str($r['nom'] ?? '', 80)); if ($name === '') { continue; }
            $note = trim(implode(' · ', array_filter([enqp_str($r['house'] ?? '', 20) !== '' ? 'Maison ' . enqp_str($r['house'], 20) : '', enqp_str($r['fam'] ?? '', 20) !== '' ? 'Ménage ' . enqp_str($r['fam'], 20) : '', enqp_str($r['note'] ?? '', 300)])));
            $pdo->prepare('INSERT INTO census_members(census_id, display_name, age_text, occupation, household_position, extra_info) VALUES(?,?,?,?,?,?)')->execute([$rec, $name, enqp_str($r['age'] ?? '', 20), enqp_str($r['job'] ?? '', 120), enqp_str($r['role'] ?? '', 80), $note]);
            $made[] = ['row' => enqp_sid($r['id'] ?? '', 'r'), 'mid' => (int) $pdo->lastInsertId()];
        }
        if (!$made) { if ($new) { $pdo->prepare('DELETE FROM census_records WHERE id=?')->execute([$rec]); } throw new RuntimeException('Rien à envoyer.'); }
        return ['rec' => $rec, 'new' => $new, 'made' => $made, 'tok' => enq7_tok($rec, $new, array_column($made, 'mid'))];
    }
    // ↶ seulement ce qui vient d'être envoyé (le jeton rendu par k7census)
    $rec = (int) ($d['rec'] ?? 0); $new = !empty($d['new']); $mids = array_slice(array_map('intval', is_array($d['mids'] ?? null) ? $d['mids'] : []), 0, 60);
    if (!$mids || !hash_equals(enq7_tok($rec, $new, $mids), (string) ($d['tok'] ?? ''))) { throw new RuntimeException('Rien à annuler.'); }
    $pdo->prepare('DELETE FROM census_members WHERE census_id=? AND id IN (' . implode(',', $mids) . ')')->execute([$rec]);
    $left = $pdo->prepare('SELECT count(*) FROM census_members WHERE census_id=?'); $left->execute([$rec]);
    $gone = $new && !(int) $left->fetchColumn();
    if ($gone) { $pdo->prepare('DELETE FROM census_records WHERE id=?')->execute([$rec]); }
    return ['gone' => $mids, 'rec_gone' => $gone];
}
function enq7_tok(int $rec, bool $new, array $mids): string
{
    $m = array_values(array_unique(array_map('intval', $mids))); sort($m);
    $key = (string) ($_SESSION['csrf'] ?? '') !== '' ? (string) $_SESSION['csrf'] : (string) (getenv('GENEALOGY_DATA_DIR') ?: __DIR__);
    return hash_hmac('sha256', 'k7census:' . $rec . ':' . ($new ? 1 : 0) . ':' . implode(',', $m), $key);
}

/** 💬 le résumé en une phrase de chaque enquête (bloc « Résumé en une phrase ») : pour la liste des enquêtes ; rien pour un vivant en consultation */
function enq7_onelines(PDO $pdo, array $rows): array
{
    if (!$rows) { return $rows; }
    $ids = array_values(array_filter(array_map(static fn($r) => (int) ($r['id'] ?? 0), $rows)));
    $map = [];
    try { foreach (array_chunk($ids, 400) as $ch) { foreach ($pdo->query("SELECT investigation_id, perso FROM investigation_extras WHERE perso LIKE '%oneline%' AND investigation_id IN (" . implode(',', $ch) . ')') as $r) {
        $p = json_decode((string) $r['perso'], true); foreach (is_array($p['custom'] ?? null) ? $p['custom'] : [] as $c) { if (is_array($c) && ($c['kind'] ?? '') === 'oneline' && trim((string) ($c['text'] ?? '')) !== '') { $map[(int) $r['investigation_id']] = mb_substr(trim((string) $c['text']), 0, 240); break; } } } } } catch (Throwable $_) { return $rows; }
    if (!$map) { return $rows; }
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    if ($kiosk && !function_exists('enqb_person')) { require_once __DIR__ . '/enquete_blocs.php'; }
    foreach ($rows as &$r) {
        $t = $map[(int) ($r['id'] ?? 0)] ?? ''; if ($t === '') { continue; }
        if ($kiosk) { $p = enqb_person($pdo, (int) ($r['person_id'] ?? 0)); if (!$p || $p['living'] || $p['private']) { continue; } }
        $r['oneline'] = $t;
    }
    unset($r);
    return $rows;
}
