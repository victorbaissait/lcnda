<?php
declare(strict_types=1);

/**
 * 🧱 Blocs d'enquête, 3e série (assets/js/heritage-blocs-enquetes-3.js) : ce que le serveur vérifie et lit.
 *  Six sortes nouvelles (enquête ET fiches) : 🧶 ariane (fil d'Ariane : étapes faites, date, résultat) · 🗂 cotes (tableau des cotes vues)
 *  · 🪪 samename (personnes du même nom au même endroit, lues dans la base) · 🪙 spend (budget et temps passé, avec les totaux)
 *  · 📓 rlog (journal de recherche, une entrée par séance) · 🔄 falsify (ce qui ferait changer d'avis).
 *  Et ce qui s'ajoute à des blocs qui existaient déjà (enq8_extra) : 🎯 next (« ma prochaine action » + son rappel, rangée comme une tâche :
 *  tasks[0], donc dans Rappels par enqp_reminders_sync) · ✉️ mail (réponse reçue le, relance le ; la relance devient le rappel)
 *  · 🗺 map (chaque lieu : candidat, cherché sans résultat, trouvé) · 🧬 dnam (ce que ces correspondances suggèrent).
 * Appelé par lib/enquetes_plus.php (enqp_custom_one, enqp_custom_kiosk, enqp_get). Rien n'est lu en ligne.
 * En consultation (kiosque, appareil invité) : vivants et fiches confidentielles remplacés (enqb_mini).
 * Essais : tests/test-blocs-enquetes-3.js
 */

const ENQ8_KINDS = ['ariane', 'cotes', 'samename', 'spend', 'rlog', 'falsify'];
const ENQ8_PART = ['ariane', 'cotes', 'spend', 'rlog', 'falsify']; // 🧩 aussi dans un bloc composé et les modèles de l'Éditeur de blocs
const ENQ8_SPEND = ['time', 'act', 'travel', 'other'];

function enq8_dec($v, float $max): float
{
    $x = is_numeric($v) ? (float) $v : (float) str_replace([',', ' ', "\u{a0}", "\u{202f}"], ['.', '', '', ''], (string) (is_scalar($v) ? $v : 0));
    return is_finite($x) ? round(max(0.0, min($max, $x)), 2) : 0.0;
}

/** un bloc de la 3e série, revu ; $out est déjà la base commune */
function enq8_one(?PDO $pdo, array $c, array &$out, array &$refs, string $host): void
{
    $L = static fn($k, $max) => enqp3_list($c[$k] ?? null, $max);
    $S = static fn($x, $k, $max) => trim(enqp_str($x[$k] ?? '', $max));
    $pick = static fn($v, array $ok, string $def = '') => is_scalar($v) && in_array((string) $v, $ok, true) ? (string) $v : $def;
    $rows = static function (string $k, int $max, callable $one) use ($L, &$out): void { $out[$k] = []; foreach ($L($k, $max) as $x) { $r = $one($x); if ($r) { $out[$k][] = ['id' => enqp_sid($x['id'] ?? '', 'r')] + $r; } } };
    $year = static fn($v) => ($y = (int) $v) >= 1000 && $y <= 2100 ? $y : 0;
    unset($out['items']);
    switch ($out['kind']) {
        case 'ariane':
            $rows('rows', 120, static fn($x) => ($w = $S($x, 'what', 200)) === '' ? null : ['d' => enqp_ymd($x['d'] ?? ''), 'what' => $w, 'res' => $pick($x['res'] ?? '', ['found', 'part', 'none'], ''), 'note' => $S($x, 'note', 400), 'iid' => max(0, (int) ($x['iid'] ?? 0))]);
            break;
        case 'cotes':
            $rows('rows', 200, static function ($x) use ($S, $pick, $year) {
                $cote = $S($x, 'cote', 80); $what = $S($x, 'what', 160); if ($cote === '' && $what === '') { return null; }
                $a = $year($x['y1'] ?? 0); $b = $year($x['y2'] ?? 0); if ($a && $b && $b < $a) { [$a, $b] = [$b, $a]; }
                return ['cote' => $cote, 'what' => $what, 'y1' => $a, 'y2' => $b, 'seen' => $pick($x['seen'] ?? '', ['seen', 'part', 'todo'], 'todo'), 'found' => $S($x, 'found', 600), 'url' => enqp_url($x['url'] ?? '')];
            });
            break;
        case 'samename':
            $out['nm'] = trim(enqp_str($c['nm'] ?? '', 80)); $out['pl'] = max(0, (int) ($c['pl'] ?? 0)); $out['pn'] = enqp_str($c['pn'] ?? '', 120);
            $p = enqp3_person($c['p'] ?? null); $out['p'] = $p ?: ['id' => 0, 'n' => ''];
            $out['marks'] = []; $seen = [];
            foreach ($L('marks', 200) as $x) { $id = (int) ($x['id'] ?? 0); $m = $pick($x['m'] ?? '', ['me', 'no', 'maybe']); if ($id > 0 && $m !== '' && !isset($seen[$id])) { $seen[$id] = true; $out['marks'][] = ['id' => $id, 'm' => $m, 'note' => $S($x, 'note', 200)]; } }
            break;
        case 'spend':
            $rows('rows', 300, static function ($x) use ($S, $pick) {
                $t = $S($x, 't', 200); $h = enq8_dec($x['h'] ?? 0, 1000); $amt = enq8_dec($x['amt'] ?? 0, 1000000);
                if ($t === '' && !$h && !$amt) { return null; }
                return ['d' => enqp_ymd($x['d'] ?? ''), 'cat' => $pick($x['cat'] ?? '', ENQ8_SPEND, 'other'), 't' => $t, 'h' => $h, 'amt' => $amt];
            });
            break;
        case 'rlog':
            $rows('rows', 300, static function ($x) use ($S) {
                $did = $S($x, 'did', 2000); $got = $S($x, 'got', 2000); $where = $S($x, 'where', 200); if ($did === '' && $got === '' && $where === '') { return null; }
                return ['d' => enqp_ymd($x['d'] ?? ''), 'where' => $where, 'did' => $did, 'got' => $got, 'next' => $S($x, 'next', 600), 'min' => max(0, min(1440, (int) ($x['min'] ?? 0)))];
            });
            break;
        case 'falsify':
            $out['hyp'] = trim(enqp_str($c['hyp'] ?? '', 300));
            $rows('rows', 60, static fn($x) => ($t = $S($x, 't', 400)) === '' ? null : ['t' => $t, 'where' => $S($x, 'where', 200), 'st' => $pick($x['st'] ?? '', ['todo', 'none', 'found'], 'todo'), 'note' => $S($x, 'note', 400)]);
            break;
    }
}

/** 🔧 ce qui s'ajoute à des sortes qui existaient déjà (appelé après leur propre vérification) */
function enq8_extra(array $c, array &$out): void
{
    switch ($out['kind'] ?? '') {
        case 'next': { // 🎯 une seule « prochaine action », avec son rappel (tasks : même forme que l'échéancier → Rappels)
            $t = is_array($c['tasks'][0] ?? null) ? $c['tasks'][0] : null; $tx = $t ? trim(enqp_str($t['t'] ?? '', 200)) : '';
            $out['tasks'] = $tx === '' ? [] : [['id' => enqp_sid($t['id'] ?? '', 't'), 't' => $tx, 'd' => enqp_ymd($t['d'] ?? ''), 'done' => !empty($t['done']), 'rid' => max(0, (int) ($t['rid'] ?? 0))]];
            break;
        }
        case 'mail': { // ✉️ réponse reçue le, relance le (par courrier, retrouvé par son id)
            $by = []; foreach (is_array($c['mails'] ?? null) ? $c['mails'] : [] as $x) { if (is_array($x) && is_scalar($x['id'] ?? null)) { $by[(string) $x['id']] = $x; } }
            $out['mails'] = is_array($out['mails'] ?? null) ? $out['mails'] : []; foreach ($out['mails'] as &$m) { $x = $by[$m['id']] ?? []; $m['gotd'] = enqp_ymd($x['gotd'] ?? ''); $m['rel'] = enqp_ymd($x['rel'] ?? ''); if ($m['gotd'] !== '') { $m['got'] = true; } } unset($m);
            $tpl = is_array($c['tpl'] ?? null) ? $c['tpl'] : []; $t = (array) ($out['tpl'] ?? []); // un objet (même vide) : gardé tel
            if (in_array($tpl['kind'] ?? '', ['ad', 'mairie'], true)) { $t['kind'] = $tpl['kind']; }
            $txt = trim(enqp_str($tpl['txt'] ?? '', 6000)); if ($txt !== '') { $t['txt'] = $txt; }
            $out['tpl'] = (object) $t;
            break;
        }
        case 'map': { // 🗺 candidat / cherché sans résultat / trouvé
            $by = []; foreach (is_array($c['pts'] ?? null) ? $c['pts'] : [] as $x) { if (is_array($x) && is_scalar($x['id'] ?? null)) { $by[(string) $x['id']] = $x; } }
            $out['pts'] = is_array($out['pts'] ?? null) ? $out['pts'] : []; foreach ($out['pts'] as &$p) { $st = (string) ($by[$p['id']]['st'] ?? ''); $p['st'] = in_array($st, ['cand', 'none', 'found'], true) ? $st : ''; } unset($p);
            break;
        }
        case 'dnam': $out['sug'] = trim(enqp_str($c['sug'] ?? '', 2000)); break; // 🧬 ce que ces correspondances suggèrent
    }
}

/** en consultation : la personne de départ (🪪) masquée si vivante ou confidentielle */
function enq8_kiosk(array $c, callable $mini): array
{
    if (($c['kind'] ?? '') === 'samename' && is_array($c['p'] ?? null) && (int) ($c['p']['id'] ?? 0) > 0) {
        $m = $mini((int) $c['p']['id']); if (!$m) { $c['p'] = ['id' => 0, 'n' => '?']; } elseif ((int) $m['id'] === 0) { $c['p'] = ['id' => 0, 'n' => $m['name']]; }
    }
    if (($c['kind'] ?? '') === 'samename') { $c['marks'] = array_values(array_filter($c['marks'] ?? [], static fn($x) => is_array($x) && ($m = $mini((int) ($x['id'] ?? 0))) && (int) $m['id'] > 0)); }
    return $c;
}

/* ═════════ ce qui est lu (GET enquetes_plus&op=k8…) ═════════ */
function enq8_get(PDO $pdo, string $op, array $q): ?array
{
    if (!str_starts_with($op, 'k8')) { return null; }
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
    $pid = safe_int($q['pid'] ?? 0);
    if (!$pid && ($iid = safe_int($q['iid'] ?? 0))) { $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$iid]); $pid = (int) $s->fetchColumn(); }
    return match ($op) {
        'k8who' => enq8_who($pdo, $pid),
        'k8same' => enq8_same($pdo, $pid, (string) ($q['nm'] ?? ''), safe_int($q['pl'] ?? 0)),
        default => null,
    };
}

/** ✉️ la personne pour la lettre : nom, naissance (date comme écrite, lieu), décès ; rien pour un vivant en consultation */
function enq8_who(PDO $pdo, int $pid): array
{
    $m = $pid ? enqb_mini($pdo, $pid) : null;
    if (!$m || !(int) $m['id']) { return ['who' => $m ? ['id' => 0, 'n' => (string) $m['name']] : null]; }
    $ev = static function (array $tags) use ($pdo, $pid): array {
        $in = implode(',', array_fill(0, count($tags), '?'));
        $s = $pdo->prepare("SELECT e.date_text, e.year, p.name AS pn, p.id AS pl FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE e.person_id=? AND t.gedcom_tag IN ($in) ORDER BY e.id LIMIT 1");
        $s->execute([$pid, ...$tags]); $r = $s->fetch(PDO::FETCH_ASSOC) ?: [];
        $d = trim((string) ($r['date_text'] ?? '')); if ($d === '' && (int) ($r['year'] ?? 0)) { $d = (string) (int) $r['year']; }
        return ['d' => $d, 'pl' => (int) ($r['pl'] ?? 0), 'pn' => (string) ($r['pn'] ?? '')];
    };
    return ['who' => ['id' => (int) $m['id'], 'n' => (string) $m['name'], 'years' => (string) $m['years'], 'gender' => (string) $m['gender']], 'birth' => $ev(['BIRT', 'CHR', 'BAPM']), 'death' => $ev(['DEAT', 'BURI'])];
}

/** 🪪 les personnes de la base qui portent ce nom et ont un acte à ce lieu (par défaut : le nom et le lieu de naissance de la personne) */
function enq8_same(PDO $pdo, int $pid, string $nm, int $pl): array
{
    $nm = trim(mb_substr($nm, 0, 80)); $auto = false;
    if ($pid && ($nm === '' || !$pl)) {
        if ($nm === '') { $s = $pdo->prepare('SELECT last_name FROM persons WHERE id=?'); $s->execute([$pid]); $nm = trim((string) $s->fetchColumn()); $auto = true; }
        if (!$pl) { $w = enq8_who($pdo, $pid); $pl = (int) ($w['birth']['pl'] ?? 0) ?: (int) ($w['death']['pl'] ?? 0); $auto = true; }
        if (enqb_kiosk() && ($m = enqb_mini($pdo, $pid)) && !(int) $m['id']) { return ['nm' => '', 'pl' => 0, 'pn' => '', 'rows' => [], 'auto' => $auto]; }
    }
    $pn = ''; if ($pl) { $s = $pdo->prepare('SELECT name FROM places WHERE id=?'); $s->execute([$pl]); $pn = (string) $s->fetchColumn(); }
    if ($nm === '' || !$pl) { return ['nm' => $nm, 'pl' => $pl, 'pn' => $pn, 'rows' => [], 'auto' => $auto]; }
    // les actes au lieu : ceux de la personne, et ceux de ses couples (mariage…)
    $s = $pdo->prepare("SELECT p.id, count(DISTINCT e.id) AS n, min(e.year) AS y FROM persons p
        JOIN events e ON (e.person_id=p.id OR e.family_id IN (SELECT id FROM families WHERE partner1_id=p.id OR partner2_id=p.id))
        WHERE lower(p.last_name)=lower(?) AND e.place_id=? GROUP BY p.id ORDER BY min(e.year), p.first_name LIMIT 80");
    $s->execute([$nm, $pl]);
    $rows = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $m = enqb_mini($pdo, (int) $r['id']); if (!$m) { continue; }
        if (!(int) $m['id']) { $rows[] = ['id' => 0, 'n' => (string) $m['name'], 'years' => '', 'hint' => null, 'acts' => (int) $r['n'], 'me' => false]; continue; }
        [$f, $mo] = enqb_parents($pdo, (int) $r['id']); $par = array_values(array_filter([$f ? enqb_mini($pdo, $f) : null, $mo ? enqb_mini($pdo, $mo) : null]));
        $hint = null; // 👪 pour départager : ses parents, sinon son conjoint (le texte se fait à l'écran, dans la langue choisie)
        if ($par) { $hint = ['k' => $m['gender'] === 'female' ? 'daughter' : ($m['gender'] === 'male' ? 'son' : 'child'), 'of' => array_map(static fn($x) => (string) $x['name'], $par)]; }
        else {
            $sp = $pdo->prepare('SELECT CASE WHEN partner1_id=? THEN partner2_id ELSE partner1_id END FROM families WHERE (partner1_id=? OR partner2_id=?) LIMIT 1'); $sp->execute([$r['id'], $r['id'], $r['id']]);
            $x = (int) $sp->fetchColumn(); $xm = $x ? enqb_mini($pdo, $x) : null; if ($xm) { $hint = ['k' => $m['gender'] === 'female' ? 'wife' : 'husband', 'of' => [(string) $xm['name']]]; }
        }
        $rows[] = ['id' => (int) $m['id'], 'n' => (string) $m['name'], 'years' => (string) $m['years'], 'hint' => $hint, 'acts' => (int) $r['n'], 'me' => (int) $m['id'] === $pid];
    }
    return ['nm' => $nm, 'pl' => $pl, 'pn' => $pn, 'rows' => $rows, 'auto' => $auto];
}
