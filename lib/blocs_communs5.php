<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🧱 La bibliothèque commune des blocs riches, lots 5 et 6 (assets/js/heritage-blocs-communs5.js, heritage-blocs-communs6.js) :
 * ce que le serveur vérifie et lit pour les 31 sortes de plus (la 32e, 👥 Homonymes, est le bloc de toujours de l'enquête).
 * Appelé par lib/enquetes_plus.php (enqp_custom_one, enqp_custom_fix, enqp_custom_kiosk, enqp_get). Rien n'est envoyé en ligne
 * ici : on relit la base et les données installées (GOV, Insee COG, « Histoire » : populations et gares, prénoms par pays,
 * métiers anciens, moyennes de France). Les images de Wikimedia Commons et les noms de Wikidata sont lus par leurs propres
 * outils (lib/commune_plus.php, lib/lot9_monde_coutumes.php), à la demande, jamais en consultation, jamais avec une personne.
 *  Lot 5 : 🌦 meteo · 🌙 sky · 🏛 placeold · 💰 money · 🗺 oldmap · 🏡 house · ⏳ same · 🔢 sosa · 🧺 goods · 📖 gloss · ↔ ba
 *          · 🎞 tour · ❔ quiz · 🗳 vote · 📌 pin · 🔊 read
 *  Lot 6 : 🔨 trade · 🥖 cost · 👶 names · 📈 pop · 🐎 travel · ✍️ sign · 🗣 lang · 📅 thatday · 🖼 commons · 🕳 missing
 *          · 🗂 tabs · ➕ more · ␣ space · ✂ pbreak · 🎏 banner
 * En consultation (kiosque, appareil invité) : les vivants et les fiches confidentielles sont remplacés, les images privées
 * retirées, les votes ne montrent que les comptes. Essais : tests/test-blocs-communs56.js
 */

const ENQP5_BOTH = ['meteo', 'sky', 'placeold', 'money', 'oldmap', 'house', 'same', 'goods', 'gloss', 'pin', 'read',
    'trade', 'cost', 'names', 'pop', 'travel', 'sign', 'lang', 'thatday', 'commons', 'missing', 'tabs', 'more', 'space', 'pbreak', 'banner'];
const ENQP5_E = [...ENQP5_BOTH, 'vote'];
const ENQP5_F = [...ENQP5_BOTH, 'sosa', 'ba', 'tour', 'quiz'];
const ENQP5_NOPART = ['tabs', 'pin', 'pbreak', 'tour', 'vote', 'banner']; // jamais dans un bloc composé (ni dans des onglets)
const ENQP5_LAYERS = ['cassini', 'cassini_royal', 'etatmajor'];
const ENQP5_TONES = ['info', 'warn', 'ok', 'idea'];
const ENQP5_REL = ['father' => 'Père', 'mother' => 'Mère', 'spouse' => 'Conjoint', 'child' => 'Enfant', 'gp' => 'Grand-parent', 'ggp' => 'Arrière-grand-parent', 'gggp' => 'Ancêtre (4e génération)'];

function enqp5_year($v): int { $y = (int) $v; return $y >= 1 && $y <= 2100 ? $y : 0; }
function enqp5_media(array &$refs, $v): array
{
    $v = is_array($v) ? $v : [];
    return ['mid' => enqp3_media($refs, $v['mid'] ?? 0), 'f' => '', 'l' => enqp_str($v['l'] ?? '', 80)];
}
function enqp5_place($v): array
{
    $v = is_array($v) ? $v : [];
    return ['pl' => max(0, (int) ($v['pl'] ?? 0)), 'pn' => enqp_str($v['pn'] ?? '', 120)];
}

/** un bloc des lots 5 et 6, revu (sortes connues, tailles bornées, adresses http(s)) ; $out est déjà la base commune ; $pdo peut manquer (fiche) */
function enqp5_one(?PDO $pdo, array $c, array &$out, array &$refs, string $host): void
{
    $L = static fn($k, $max) => enqp3_list($c[$k] ?? null, $max);
    $pl = static function () use ($c, &$out): void { $out['pl'] = max(0, (int) ($c['pl'] ?? 0)); $out['pn'] = enqp_str($c['pn'] ?? '', 120); };
    $person = static function () use ($c, &$out): void { $p = enqp3_person($c['p'] ?? null); $out['p'] = $p ?: ['id' => 0, 'n' => '']; };
    switch ($out['kind']) {
        case 'meteo': case 'thatday': { $out['d'] = enqp_ymd($c['d'] ?? ''); $pl(); break; }
        case 'sky': { $out['d'] = enqp_ymd($c['d'] ?? ''); $pl(); $out['t'] = preg_match('~^\d{1,2}[:h]\d{2}$~', (string) ($c['t'] ?? '')) ? (string) $c['t'] : ''; break; }
        case 'placeold': {
            $pl(); $out['y'] = enqp5_year($c['y'] ?? 0); $out['own'] = [];
            foreach ($L('own', 30) as $x) { $n = trim(enqp_str($x['n'] ?? '', 80)); if ($n === '') { continue; } $out['own'][] = ['id' => enqp_sid($x['id'] ?? '', 'o'), 'n' => $n, 'v' => enqp_str($x['v'] ?? '', 400)]; }
            break;
        }
        case 'money': {
            $out['y'] = enqp5_year($c['y'] ?? 0); $out['reg'] = preg_match('~^[a-z0-9_-]{1,30}$~', (string) ($c['reg'] ?? '')) ? (string) $c['reg'] : 'paris'; $out['rows'] = [];
            foreach ($L('rows', 30) as $x) { $q = trim(enqp_str($x['q'] ?? '', 120)); if ($q !== '') { $out['rows'][] = ['id' => enqp_sid($x['id'] ?? '', 'r'), 'q' => $q]; } }
            break;
        }
        case 'oldmap': {
            $pl(); $out['lay'] = in_array($c['lay'] ?? '', ENQP5_LAYERS, true) ? (string) $c['lay'] : 'cassini';
            $out['op'] = max(0, min(100, (int) ($c['op'] ?? 70))); $out['z'] = max(6, min(15, (int) ($c['z'] ?? 13)));
            break;
        }
        case 'house': { $person(); $out['y'] = enqp5_year($c['y'] ?? 0); break; }
        case 'same': { $person(); $out['y'] = enqp5_year($c['y'] ?? 0); $out['gen'] = max(1, min(3, (int) ($c['gen'] ?? 2))); break; }
        case 'sosa': { $person(); $out['gen'] = max(1, min(8, (int) ($c['gen'] ?? 4))); break; }
        case 'goods': {
            $out['src'] = enqp_str($c['src'] ?? '', 200); $out['y'] = enqp_str($c['y'] ?? '', 40); $out['rows'] = [];
            foreach ($L('rows', 200) as $x) { $t = trim(enqp_str($x['t'] ?? '', 160)); if ($t === '') { continue; }
                $out['rows'][] = ['id' => enqp_sid($x['id'] ?? '', 'g'), 't' => $t, 'room' => enqp_str($x['room'] ?? '', 60), 'q' => enqp_str($x['q'] ?? '', 40), 'v' => enqp_str($x['v'] ?? '', 60), 'note' => enqp_str($x['note'] ?? '', 300)]; }
            break;
        }
        case 'gloss': {
            $out['terms'] = [];
            foreach ($L('terms', 200) as $x) { $t = trim(enqp_str($x['t'] ?? '', 80)); if ($t === '') { continue; } $out['terms'][] = ['id' => enqp_sid($x['id'] ?? '', 't'), 't' => $t, 'd' => enqp_str($x['d'] ?? '', 1000), 'url' => enqp_url($x['url'] ?? '')]; }
            break;
        }
        case 'ba': { $out['a'] = enqp5_media($refs, $c['a'] ?? null); $out['b'] = enqp5_media($refs, $c['b'] ?? null); $out['pos'] = max(0, min(100, (int) ($c['pos'] ?? 50))); break; }
        case 'tour': {
            $out['steps'] = [];
            foreach ($L('steps', 40) as $x) { $out['steps'][] = ['id' => enqp_sid($x['id'] ?? '', 's'), 'mid' => enqp3_media($refs, $x['mid'] ?? 0), 'f' => '', 't' => enqp_str($x['t'] ?? '', 120), 'x' => enqp_str($x['x'] ?? '', 1000)]; }
            break;
        }
        case 'quiz': {
            $out['qs'] = [];
            foreach ($L('qs', 50) as $x) {
                $q = trim(enqp_str($x['q'] ?? '', 300)); if ($q === '') { continue; }
                $o = array_values(array_filter(array_map(static fn($s) => trim(enqp_str($s, 160)), array_slice(is_array($x['o'] ?? null) ? $x['o'] : [], 0, 6)), static fn($s) => $s !== ''));
                if (count($o) < 2) { continue; }
                $out['qs'][] = ['id' => enqp_sid($x['id'] ?? '', 'q'), 'q' => $q, 'o' => $o, 'ok' => max(0, min(count($o) - 1, (int) ($x['ok'] ?? 0))), 'why' => enqp_str($x['why'] ?? '', 600)];
            }
            break;
        }
        case 'vote': {
            $out['q'] = enqp_str($c['q'] ?? '', 300); $out['closed'] = !empty($c['closed']); $out['opts'] = []; $ids = [];
            foreach ($L('opts', 12) as $x) { $t = trim(enqp_str($x['t'] ?? '', 120)); if ($t === '') { continue; } $id = enqp_sid($x['id'] ?? '', 'o'); $ids[$id] = true; $out['opts'][] = ['id' => $id, 't' => $t]; }
            $out['votes'] = []; $who = [];
            foreach ($L('votes', 200) as $x) { $o = (string) ($x['o'] ?? ''); $w = trim(enqp_str($x['who'] ?? '', 60)); if (!isset($ids[$o]) || $w === '') { continue; } $k = mb_strtolower($w);
                if (isset($who[$k])) { $out['votes'][$who[$k]]['o'] = $o; continue; } $who[$k] = count($out['votes']); $out['votes'][] = ['id' => enqp_sid($x['id'] ?? '', 'v'), 'who' => $w, 'o' => $o]; } // une voix par nom
            break;
        }
        case 'pin': { $out['text'] = enqp_str($c['text'] ?? '', 2000); $out['tone'] = in_array($c['tone'] ?? '', ENQP5_TONES, true) ? (string) $c['tone'] : 'info'; $out['lock'] = !empty($c['lock']); break; } // 🔒 texte verrouillé (heritage-blocs-communs7.js)
        case 'read': {
            $out['text'] = enqp_str($c['text'] ?? '', 20000); $out['src'] = ($c['src'] ?? '') === 'page' ? 'page' : 'own';
            $r = enqp3_num($c['rate'] ?? 1, 0.5, 1.5); $out['rate'] = $r === null ? 1.0 : round($r, 2);
            $out['lang'] = preg_match('~^[a-z]{2,3}(-[A-Z]{2})?$~', (string) ($c['lang'] ?? '')) ? (string) $c['lang'] : 'fr-FR';
            break;
        }
        case 'trade': { $out['q'] = enqp_str($c['q'] ?? '', 120); break; }
        case 'cost': { $out['y'] = enqp5_year($c['y'] ?? 0); $out['city'] = preg_match('~^[A-Za-z][A-Za-z .\'-]{0,39}$~', (string) ($c['city'] ?? '')) ? (string) $c['city'] : 'Paris'; break; }
        case 'names': { $out['y'] = enqp5_year($c['y'] ?? 0); $pl(); $out['sex'] = max(0, min(2, (int) ($c['sex'] ?? 0))); break; }
        case 'pop': { $pl(); $out['y'] = enqp5_year($c['y'] ?? 0); break; }
        case 'travel': { $out['a'] = enqp5_place($c['a'] ?? null); $out['b'] = enqp5_place($c['b'] ?? null); $out['y'] = enqp5_year($c['y'] ?? 0); break; }
        case 'sign': { $person(); break; }
        case 'lang': {
            $pl(); $out['loc'] = enqp_str($c['loc'] ?? '', 120); $out['names'] = [];
            foreach ($L('names', 40) as $x) { $n = trim(enqp_str($x['n'] ?? '', 120)); $l = (string) ($x['l'] ?? ''); if ($n !== '' && preg_match('~^[a-z]{2,3}(-[a-z0-9]{2,8})*$~i', $l)) { $out['names'][] = ['l' => $l, 'n' => $n]; } }
            break;
        }
        case 'commons': {
            $pl(); $out['items'] = [];
            foreach ($L('items', 24) as $x) {
                $th = (string) ($x['th'] ?? ''); $pg = (string) ($x['page'] ?? '');
                if (!preg_match('~^https://upload\.wikimedia\.org/[^\s"<>]+$~', $th) || !preg_match('~^https://commons\.wikimedia\.org/[^\s"<>]+$~', $pg)) { continue; }
                $out['items'][] = ['t' => enqp_str($x['t'] ?? '', 160), 'th' => $th, 'page' => $pg, 'lic' => enqp_str($x['lic'] ?? '', 80), 'lu' => enqp_url($x['lu'] ?? ''), 'au' => enqp_str(strip_tags((string) ($x['au'] ?? '')), 160), 'y' => enqp5_year($x['y'] ?? 0)];
            }
            break;
        }
        case 'missing': { $person(); $out['gen'] = max(1, min(5, (int) ($c['gen'] ?? 2))); break; }
        case 'tabs': {
            $out['parts'] = [];
            foreach (array_slice(is_array($c['parts'] ?? null) ? $c['parts'] : [], 0, 12) as $pp) { $x = enqp_custom_one($pdo, $pp, true, $refs, $host); if ($x) { $out['parts'][] = $x; } }
            $on = (string) ($c['on'] ?? ''); $out['on'] = in_array($on, array_column($out['parts'], 'id'), true) ? $on : '';
            break;
        }
        case 'more': { $out['sum'] = enqp_str($c['sum'] ?? '', 120); $out['text'] = enqp_str($c['text'] ?? '', 20000); $out['lock'] = !empty($c['lock']); break; } // 🔒 texte verrouillé
        case 'space': { $out['h'] = max(8, min(200, (int) ($c['h'] ?? 32))); $out['line'] = !empty($c['line']); break; }
        case 'pbreak': { $out['text'] = ''; break; }
        case 'banner': {
            $out['t'] = enqp_str($c['t'] ?? '', 120); $out['sub'] = enqp_str($c['sub'] ?? '', 200);
            $out['bg'] = preg_match('~^#[0-9a-fA-F]{6}$~', (string) ($c['bg'] ?? '')) ? (string) $c['bg'] : '#1f4e9c';
            $out['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $out['f'] = ''; $out['al'] = ($c['al'] ?? '') === 'center' ? 'center' : 'left';
            break;
        }
    }
}

/** 🖼 les images des lots 5 et 6 : leur fichier relu dans la base (jamais celui envoyé) ; $rows : enqp_media_rows */
function enqp5_fix(array &$c, array $rows): void
{
    $f = static function (int $mid) use ($rows): string { $r = $rows[$mid] ?? null; return $r ? (string) $r['filename'] : ''; };
    switch ($c['kind'] ?? '') {
        case 'ba': foreach (['a', 'b'] as $k) { if (is_array($c[$k] ?? null)) { $c[$k]['f'] = $f((int) $c[$k]['mid']); if ($c[$k]['f'] === '') { $c[$k]['mid'] = 0; } } } break;
        case 'tour': if (is_array($c['steps'] ?? null)) { foreach ($c['steps'] as &$s) { $s['f'] = $f((int) $s['mid']); if ($s['f'] === '') { $s['mid'] = 0; } } unset($s); } break;
        case 'banner': $c['f'] = $f((int) ($c['mid'] ?? 0)); if ($c['f'] === '') { $c['mid'] = 0; } break;
    }
}
/** les numéros d'images d'un bloc des lots 5 et 6 (pour savoir lesquelles sont privées en consultation) */
function enqp5_mids(array $c): array
{
    return match ($c['kind'] ?? '') {
        'ba' => [(int) ($c['a']['mid'] ?? 0), (int) ($c['b']['mid'] ?? 0)],
        'tour' => array_map(static fn($s) => is_array($s) ? (int) ($s['mid'] ?? 0) : 0, is_array($c['steps'] ?? null) ? $c['steps'] : []),
        'banner' => [(int) ($c['mid'] ?? 0)],
        default => [],
    };
}
/** 🔒 en consultation : pas de vivant ni de fiche confidentielle, pas d'image privée ; un vote ne montre que les comptes */
function enqp5_kiosk(array $c, callable $mini, array $priv): array
{
    $kind = (string) ($c['kind'] ?? '');
    if (in_array($kind, ['house', 'same', 'sosa', 'sign', 'missing'], true) && is_array($c['p'] ?? null) && (int) ($c['p']['id'] ?? 0) > 0) {
        $m = $mini((int) $c['p']['id']); if (!$m) { $c['p'] = ['id' => 0, 'n' => '?']; } elseif ((int) $m['id'] === 0) { $c['p'] = ['id' => 0, 'n' => $m['name']]; }
    }
    if ($kind === 'vote' && is_array($c['votes'] ?? null)) { $c['votes'] = array_map(static fn($v) => is_array($v) ? ['id' => $v['id'] ?? '', 'who' => '', 'o' => $v['o'] ?? ''] : $v, $c['votes']); }
    $hide = static fn($mid) => !empty($priv[(int) $mid]);
    if ($kind === 'ba') { foreach (['a', 'b'] as $k) { if (is_array($c[$k] ?? null) && $hide($c[$k]['mid'] ?? 0)) { $c[$k]['mid'] = 0; $c[$k]['f'] = ''; } } }
    if ($kind === 'tour' && is_array($c['steps'] ?? null)) { foreach ($c['steps'] as &$s) { if (is_array($s) && $hide($s['mid'] ?? 0)) { $s['mid'] = 0; $s['f'] = ''; } } unset($s); }
    if ($kind === 'banner' && $hide($c['mid'] ?? 0)) { $c['mid'] = 0; $c['f'] = ''; }
    return $c;
}

/* ═════════ ce qui est lu (GET enquetes_plus&op=k5…) ═════════ */
function enqp5_get(PDO $pdo, string $op, array $q): ?array
{
    if (!str_starts_with($op, 'k5')) { return null; }
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
    return match ($op) {
        'k5pl' => enqp5_pl($pdo, safe_int($q['pl'] ?? 0)),
        'k5placeold' => enqp5_placeold($pdo, $q),
        'k5house' => enqp5_house($pdo, $q),
        'k5same' => enqp5_same($pdo, $q),
        'k5sosa' => enqp5_sosa($pdo, $q),
        'k5trade' => enqp5_trade($pdo, $q),
        'k5names' => enqp5_names($pdo, $q),
        'k5hist' => enqp5_hist($pdo, $q),
        'k5trip' => enqp5_trip($pdo, $q),
        'k5sign' => enqp5_sign($pdo, $q),
        'k5gaps' => enqp5_gaps($pdo, $q),
        default => null,
    };
}

/** 📍 un lieu de la base : nom, pays, coordonnées, département, code Insee (s'il est connu) */
function enqp5_pl(PDO $pdo, int $id): array
{
    if ($id <= 0) { return ['place' => null]; }
    $s = $pdo->prepare('SELECT * FROM places WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return ['place' => null]; }
    if (!function_exists('world_place_dept')) { require_once __DIR__ . '/monde_autour.php'; }
    $insee = preg_match('~^(\d[\dAB]\d{3})$~', trim((string) ($r['admin4_code'] ?? '')), $m) ? $m[1] : '';
    return ['place' => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'county' => (string) ($r['county'] ?? ''), 'country' => (string) ($r['country'] ?? ''),
        'lat' => is_numeric($r['latitude'] ?? null) ? (float) $r['latitude'] : null, 'lon' => is_numeric($r['longitude'] ?? null) ? (float) $r['longitude'] : null,
        'dept' => function_exists('world_place_dept') ? world_place_dept($r) : '', 'insee' => $insee]];
}

/** 🏛 Le lieu à l'époque : GOV (paroisse, territoires, nom de l'époque) si installé, l'histoire Insee de la commune (fusions, noms) si installée */
function enqp5_placeold(PDO $pdo, array $q): array
{
    $id = safe_int($q['pl'] ?? 0); $y = enqp5_year($q['y'] ?? 0) ?: null;
    $P = enqp5_pl($pdo, $id); if (!$P['place']) { return ['place' => null]; }
    $gov = ['installed' => false];
    try { if (!function_exists('gov_place_data')) { require_once __DIR__ . '/gov.php'; } $g = gov_place_data($pdo, $id, $y);
        if (!empty($g['installed'])) { $o = $g['object'] ?? null; $gov = ['installed' => true, 'found' => (bool) $o, 'how' => $g['how'] ?? '', 'year' => $g['year'] ?? $y];
            if ($o) { $gov += ['url' => $o['url'], 'name' => $o['name'], 'name_today' => $o['name_today'], 'type' => $o['type'], 'sentence' => (string) ($o['at']['sentence'] ?? ''),
                'church' => array_map(static fn($x) => ['name' => $x['name'], 'type' => $x['type']], array_slice($o['at']['church'] ?? [], 0, 4)),
                'admin' => array_map(static fn($x) => ['name' => $x['name'], 'type' => $x['type']], array_slice($o['at']['admin'] ?? [], 0, 6)),
                'names' => array_slice(array_map(static fn($n) => ['name' => $n['name'], 'lang' => $n['lang_fr'], 'from' => $n['from'], 'to' => $n['to']], $o['names'] ?? []), 0, 12)]; } }
    } catch (Throwable $e) { $gov = ['installed' => true, 'found' => false, 'error' => $e->getMessage()]; }
    $cog = ['installed' => false];
    try { if (!function_exists('insee_cog_history')) { require_once __DIR__ . '/insee_donnees.php'; }
        $code = $P['place']['insee']; $h = insee_cog_history($code !== '' ? ['code' => $code] : ['name' => $P['place']['name']]);
        if (!empty($h['installed'])) { $cog = ['installed' => true, 'found' => !empty($h['found'])];
            if (!empty($h['found'])) { $cog += ['code' => $h['code'], 'names' => $h['names'], 'now' => $h['now'], 'source' => $h['source'],
                'events' => array_slice(array_map(static fn($e) => ['date' => $e['date'], 'label' => $e['label'], 'av' => $e['av']['name'], 'ap' => $e['ap']['name']], $h['events']), 0, 20)]; } }
    } catch (Throwable $_) {}
    return ['place' => $P['place'], 'gov' => $gov, 'cog' => $cog, 'y' => $y];
}

/** les années d'une personne : [naissance, décès] (0 quand inconnues) */
function enqp5_years(PDO $pdo, int $pid): array { $p = enqb_person($pdo, $pid); return [(int) ($p['birth'] ?? 0), (int) ($p['death'] ?? 0)]; }
/** une personne pour le bloc : {id, n, years} (masquée en consultation) */
function enqp5_who(PDO $pdo, int $pid): ?array { $m = enqb_mini($pdo, $pid); return $m ? ['id' => (int) $m['id'], 'n' => (string) $m['name'], 'years' => (string) $m['years']] : null; }
function enqp5_age(int $b, int $d, int $y): array
{
    if (!$b) { return ['st' => 'unknown', 'age' => null]; }
    if ($y < $b) { return ['st' => 'unborn', 'age' => null]; }
    if ($d && $y > $d) { return ['st' => 'dead', 'age' => null]; }
    return ['st' => 'alive', 'age' => $y - $b];
}
/** le dernier lieu connu d'une personne à une année (événement daté le plus proche avant) */
function enqp5_place_at(PDO $pdo, int $pid, int $y): string
{
    $best = ''; foreach (enqb_events($pdo, $pid) as $e) { if ($e['place'] !== '' && $e['year'] && $e['year'] <= $y) { $best = $e['place']; } }
    return $best;
}
/** les enfants et les conjoints d'une personne */
function enqp5_family(PDO $pdo, int $pid): array
{
    $sp = []; $ch = [];
    $s = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=?'); $s->execute([$pid, $pid]);
    $k = $pdo->prepare('SELECT child_id FROM family_children WHERE family_id=? ORDER BY id');
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $f) {
        $o = (int) $f['partner1_id'] === $pid ? (int) $f['partner2_id'] : (int) $f['partner1_id']; if ($o) { $sp[] = $o; }
        $k->execute([(int) $f['id']]); foreach ($k->fetchAll(PDO::FETCH_COLUMN) as $c) { $ch[] = (int) $c; }
    }
    return [array_values(array_unique($sp)), array_values(array_unique($ch))];
}

/** 🏡 Foyer à une date : le recensement le plus proche (10 ans au plus) où la personne figure, sinon le foyer reconstitué (conjoint, enfants nés et vivants) */
function enqp5_house(PDO $pdo, array $q): array
{
    $pid = safe_int($q['pid'] ?? 0); $y = enqp5_year($q['y'] ?? 0); $who = enqp5_who($pdo, $pid);
    if (!$who) { throw new RuntimeException('Fiche introuvable.'); }
    if (!$y) { return ['person' => $who, 'y' => 0, 'census' => null, 'family' => []]; }
    $census = null;
    try {
        $s = $pdo->prepare('SELECT r.id, r.year, r.address, pl.name AS place FROM census_members cm JOIN census_records r ON r.id=cm.census_id LEFT JOIN places pl ON pl.id=r.place_id
            WHERE cm.person_id=? AND ABS(r.year-?)<=10 ORDER BY ABS(r.year-?), r.year LIMIT 1');
        $s->execute([$pid, $y, $y]);
        if ($r = $s->fetch(PDO::FETCH_ASSOC)) {
            $m = $pdo->prepare('SELECT person_id, display_name, age_text, occupation, household_position FROM census_members WHERE census_id=? ORDER BY is_primary DESC, id LIMIT 60'); $m->execute([(int) $r['id']]);
            $rows = [];
            foreach ($m->fetchAll(PDO::FETCH_ASSOC) as $x) { $w = (int) $x['person_id'] > 0 ? enqp5_who($pdo, (int) $x['person_id']) : null; $hidden = $w && (int) $w['id'] === 0;
                $rows[] = ['who' => $w ?: ['id' => 0, 'n' => (string) $x['display_name'], 'years' => ''], 'age' => $hidden ? '' : (string) $x['age_text'], 'role' => (string) $x['household_position'], 'occ' => $hidden ? '' : (string) $x['occupation']]; }
            $census = ['year' => (int) $r['year'], 'address' => (string) $r['address'], 'place' => (string) ($r['place'] ?? ''), 'members' => $rows];
        }
    } catch (Throwable $_) {}
    $fam = [];
    [$b, $d] = enqp5_years($pdo, $pid); $fam[] = ['who' => $who, 'rel' => 'self'] + enqp5_age($b, $d, $y);
    [$sp, $ch] = enqp5_family($pdo, $pid);
    foreach ($sp as $o) { $w = enqp5_who($pdo, $o); if (!$w) { continue; } [$b, $d] = enqp5_years($pdo, $o); $a = enqp5_age($b, $d, $y); if ($a['st'] === 'alive' || $a['st'] === 'unknown') { $fam[] = ['who' => $w, 'rel' => 'spouse'] + $a; } }
    foreach ($ch as $o) { $w = enqp5_who($pdo, $o); if (!$w) { continue; } [$b, $d] = enqp5_years($pdo, $o); $a = enqp5_age($b, $d, $y); if ($a['st'] === 'alive') { $fam[] = ['who' => $w, 'rel' => 'child'] + $a; } }
    if ((int) $who['id'] === 0) { foreach ($fam as &$f) { $f['age'] = null; } unset($f); }
    return ['person' => $who, 'y' => $y, 'census' => $census, 'family' => $fam];
}

/** ⏳ Au même moment : à une année, l'âge (ou « pas encore né », « mort ») et le lieu de ses parents, grands-parents, conjoint, enfants */
function enqp5_same(PDO $pdo, array $q): array
{
    $pid = safe_int($q['pid'] ?? 0); $y = enqp5_year($q['y'] ?? 0); $gen = max(1, min(3, safe_int($q['gen'] ?? 2))); $who = enqp5_who($pdo, $pid);
    if (!$who) { throw new RuntimeException('Fiche introuvable.'); }
    if (!$y) { return ['person' => $who, 'y' => 0, 'rows' => []]; }
    $rows = []; $add = static function (int $id, string $rel) use ($pdo, $y, &$rows): void {
        $w = enqp5_who($pdo, $id); if (!$w) { return; } [$b, $d] = enqp5_years($pdo, $id); $a = enqp5_age($b, $d, $y);
        $hidden = (int) $w['id'] === 0;
        $rows[] = ['who' => $w, 'rel' => $rel, 'st' => $hidden ? 'unknown' : $a['st'], 'age' => $hidden ? null : $a['age'], 'where' => $hidden || $a['st'] !== 'alive' ? '' : enqp5_place_at($pdo, $id, $y)];
    };
    $add($pid, 'self');
    $lvl = [$pid]; $names = [1 => ['father', 'mother'], 2 => ['gp', 'gp'], 3 => ['ggp', 'ggp']];
    for ($g = 1; $g <= $gen; $g++) { $next = []; foreach ($lvl as $x) { [$f, $m] = enqb_parents($pdo, $x); foreach ([$f, $m] as $i => $p) { if ($p) { $add($p, $names[$g][$i]); $next[] = $p; } } } $lvl = $next; if (!$lvl) { break; } }
    [$sp, $ch] = enqp5_family($pdo, $pid);
    foreach (array_slice($sp, 0, 3) as $o) { $add($o, 'spouse'); }
    foreach (array_slice($ch, 0, 15) as $o) { $add($o, 'child'); }
    return ['person' => $who, 'y' => $y, 'rows' => $rows];
}

/** 🔢 Liste d'ascendance Sosa : 1 la personne, 2n son père, 2n + 1 sa mère, sur quelques générations */
function enqp5_sosa(PDO $pdo, array $q): array
{
    $pid = safe_int($q['pid'] ?? 0); $gen = max(1, min(8, safe_int($q['gen'] ?? 4))); $who = enqp5_who($pdo, $pid);
    if (!$who) { throw new RuntimeException('Fiche introuvable.'); }
    $rows = []; $lvl = [1 => $pid]; $seen = [];
    for ($g = 1; $g <= $gen && $lvl; $g++) {
        $next = [];
        foreach ($lvl as $n => $id) {
            $w = enqp5_who($pdo, $id); if (!$w) { continue; }
            $rows[] = ['sosa' => $n, 'gen' => $g, 'who' => $w, 'again' => isset($seen[$id]) ? $seen[$id] : 0]; // un implexe : la même personne à deux numéros
            if (isset($seen[$id])) { continue; } $seen[$id] = $n;
            [$f, $m] = enqb_parents($pdo, $id); if ($f) { $next[$n * 2] = $f; } if ($m) { $next[$n * 2 + 1] = $m; }
        }
        $lvl = $next;
    }
    return ['person' => $who, 'gen' => $gen, 'rows' => array_slice($rows, 0, 300), 'total' => count($rows)];
}

/** 🔨 Métier en détail : la définition du dictionnaire des métiers anciens (sources ↗), et combien de personnes de la base l'exerçaient */
function enqp5_trade(PDO $pdo, array $q): array
{
    $text = trim(mb_substr(safe_text($q['q'] ?? ''), 0, 120)); if ($text === '') { return ['found' => false]; }
    if (!function_exists('trade_sheet')) { require_once __DIR__ . '/metiers_anciens.php'; }
    try { $t = trade_sheet($pdo, ['text' => $text]); } catch (Throwable $_) { return ['found' => false, 'q' => $text]; }
    $people = []; foreach (array_slice($t['people'] ?? [], 0, 12) as $p) { $w = enqp5_who($pdo, (int) $p['id']); if ($w) { $people[] = $w + ['from' => $p['job_from'], 'to' => $p['job_to'], 'place' => (int) $w['id'] ? (string) $p['place'] : '']; } }
    return ['found' => (bool) ($t['trade'] ?? null), 'q' => $text, 'key' => $t['key'], 'name' => $t['name'], 'desc' => (string) ($t['trade']['desc'] ?? ''), 'fem' => (string) ($t['trade']['fem'] ?? ''),
        'domain' => is_array($t['domain'] ?? null) ? trim(((string) ($t['domain']['icon'] ?? '')) . ' ' . ((string) ($t['domain']['label'] ?? ($t['domain']['name'] ?? '')))) : (string) ($t['domain'] ?? ''), 'people' => $people, 'count' => count($t['people'] ?? []),
        'art' => $t['art'] ?? null, 'related' => array_slice($t['related'] ?? [], 0, 6), 'source' => $t['source'] ?? null];
}

/** 👶 Prénoms à la mode : les plus donnés une année, dans le département du lieu (ou le pays) — fichier des prénoms installé (Données) */
function enqp5_names(PDO $pdo, array $q): array
{
    if (!function_exists('pp_pdo')) { require_once __DIR__ . '/prenoms_pays.php'; }
    $e = pp_pdo(); if (!$e) { return ['installed' => false]; }
    $y = enqp5_year($q['y'] ?? 0); if (!$y) { return ['installed' => true, 'lists' => []]; }
    $cc = 'FR'; $dept = '';
    if (($pl = safe_int($q['pl'] ?? 0)) > 0) { $s = $pdo->prepare('SELECT * FROM places WHERE id=?'); $s->execute([$pl]); if ($r = $s->fetch(PDO::FETCH_ASSOC)) { $z = pp_place_zone($r); if ($z) { [$cc, $dept] = $z; } } }
    $zones = []; if ($dept !== '' && ($z = pp_zone_row($e, $cc, $dept))) { $zones[] = $z; } if ($z = pp_zone_row($e, $cc, '')) { $zones[] = $z; }
    $range = $e->prepare('SELECT MIN(annee), MAX(annee) FROM totals WHERE zone=?');
    foreach ($zones as $z) {
        $range->execute([$z['id']]); [$y1, $y2] = $range->fetch(PDO::FETCH_NUM) ?: [0, 0];
        if ($y < (int) $y1 || $y > (int) $y2) { continue; }
        $lists = [];
        foreach ([1, 2] as $sex) { if ((int) ($q['sex'] ?? 0) && (int) $q['sex'] !== $sex) { continue; }
            $s = $e->prepare('SELECT nm.prenom, c.n, c.rang FROM counts c JOIN names nm ON nm.id=c.name WHERE c.zone=? AND c.sexe=? AND c.annee=? ORDER BY c.rang, c.n DESC LIMIT 10'); $s->execute([$z['id'], $sex, $y]);
            $t = $e->prepare('SELECT n FROM totals WHERE zone=? AND sexe=? AND annee=?'); $t->execute([$z['id'], $sex, $y]); $tot = (int) $t->fetchColumn();
            $lists[] = ['sex' => $sex, 'total' => $tot, 'rows' => array_map(static fn($r) => ['n' => mb_convert_case(mb_strtolower((string) $r['prenom']), MB_CASE_TITLE), 'k' => (int) $r['n'], 'rank' => (int) $r['rang']], $s->fetchAll(PDO::FETCH_ASSOC))]; }
        $src = $e->prepare('SELECT nom, mention, url, licence FROM sources WHERE pays=?'); $src->execute([$z['country']]);
        return ['installed' => true, 'y' => $y, 'where' => pp_where($z), 'lists' => $lists, 'source' => $src->fetch(PDO::FETCH_ASSOC) ?: null];
    }
    $range->execute([$zones[0]['id'] ?? 0]); [$y1, $y2] = $range->fetch(PDO::FETCH_NUM) ?: [0, 0];
    return ['installed' => true, 'y' => $y, 'lists' => [], 'span' => [(int) $y1, (int) $y2]];
}

/** 📈 Population du village : les recensements de la commune (Insee, pack « Histoire » installé dans Données) */
function enqp5_hist(PDO $pdo, array $q): array
{
    if (!function_exists('hist_place_data')) { require_once __DIR__ . '/histoire.php'; }
    $id = safe_int($q['pl'] ?? 0); if ($id <= 0) { return ['installed' => (bool) hist_pdo(), 'series' => []]; }
    $d = hist_place_data($pdo, $id); if (empty($d['installed'])) { return ['installed' => false]; }
    $series = []; foreach (($d['commune']['series'] ?? []) as $y => $n) { $series[] = [(int) $y, (int) $n]; }
    $i = HIST_SOURCES_INFO['insee'];
    return ['installed' => true, 'place' => $d['place'], 'commune' => $d['commune'] ? ['code' => $d['commune']['code'], 'nom' => $d['commune']['nom']] : null, 'series' => $series,
        'source' => ['nom' => $i[0], 'licence' => $i[3], 'mention' => $i[4], 'url' => $i[5]]];
}

/** 🐎 Voyager à l'époque : la distance et le temps à pied, en diligence, en train (gares du pack « Histoire » si installé) */
function enqp5_trip(PDO $pdo, array $q): array
{
    if (!function_exists('hist_trip')) { require_once __DIR__ . '/histoire.php'; }
    $y = enqp5_year($q['y'] ?? 0) ?: (int) date_ici('Y');
    $one = static function (int $id) use ($pdo): ?array { if ($id <= 0) { return null; } $s = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
        return $r ? ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'lat' => is_numeric($r['latitude']) ? (float) $r['latitude'] : null, 'lon' => is_numeric($r['longitude']) ? (float) $r['longitude'] : null] : null; };
    $a = $one(safe_int($q['a'] ?? 0)); $b = $one(safe_int($q['b'] ?? 0));
    if (!$a || !$b) { return ['ok' => false, 'why' => 'place']; }
    if ($a['lat'] === null || $b['lat'] === null) { return ['ok' => false, 'why' => 'coords', 'a' => $a, 'b' => $b]; }
    $h = hist_pdo();
    if ($h) { $t = hist_trip($h, $a, $b, $y); }
    else { // sans le pack : à pied et en diligence seulement (mêmes vitesses), pas de gares
        $r = 6371.0; $p1 = deg2rad($a['lat']); $p2 = deg2rad($b['lat']); $dl = deg2rad($b['lon'] - $a['lon']); $dp = $p2 - $p1;
        $km = 2 * $r * asin(min(1, sqrt(sin($dp / 2) ** 2 + cos($p1) * cos($p2) * sin($dl / 2) ** 2))); $road = $km * HIST_SPEEDS['detour'];
        $modes = [['mode' => 'walk', 'hours' => round($road / HIST_SPEEDS['walk'], 1), 'per_day' => HIST_SPEEDS['walk_hours']]];
        if ($y >= HIST_SPEEDS['coach_from'] && $y < HIST_SPEEDS['coach_to']) { $modes[] = ['mode' => 'coach', 'hours' => round($road / HIST_SPEEDS['coach'], 1), 'per_day' => HIST_SPEEDS['coach_hours']]; }
        $t = $km < 5 ? null : ['km' => round($km), 'road_km' => round($road), 'year' => $y, 'modes' => $modes];
    }
    return ['ok' => true, 'installed' => (bool) $h, 'a' => $a, 'b' => $b, 'y' => $y, 'trip' => $t, 'speeds' => HIST_SPEEDS];
}

/** ✍️ Savoir signer : ses mariages (a signé ou non), la part des signatures dans la base autour du lieu et des années, la France (Maggiolo) */
function enqp5_sign(PDO $pdo, array $q): array
{
    $pid = safe_int($q['pid'] ?? 0); $who = enqp5_who($pdo, $pid);
    if (!$who) { throw new RuntimeException('Fiche introuvable.'); }
    $cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $has = in_array('signed1', $cols, true) && in_array('signed2', $cols, true);
    $mine = []; $around = null;
    if ($has && (int) $who['id'] > 0) {
        $s = $pdo->prepare("SELECT e.year, e.date_text, e.place_id, e.signed1, e.signed2, f.partner1_id, f.partner2_id, pl.name AS place FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id
            LEFT JOIN places pl ON pl.id=e.place_id WHERE t.gedcom_tag='MARR' AND (f.partner1_id=? OR f.partner2_id=?) ORDER BY e.year");
        $s->execute([$pid, $pid]); $p = enqb_person($pdo, $pid);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $v = (int) $r['partner1_id'] === $pid ? $r['signed1'] : $r['signed2'];
            $mine[] = ['y' => enqb_year($r['date_text'], $r['year']), 'date' => (string) $r['date_text'], 'place' => (string) ($r['place'] ?? ''), 'signed' => $v === null || $v === '' ? null : (int) $v === 1];
            if (!$around && $r['place_id']) { // la base autour : mariages du même lieu, à 25 ans près
                $yy = enqb_year($r['date_text'], $r['year']);
                $a = $pdo->prepare("SELECT e.signed1, e.signed2, p1.gender AS g1, p2.gender AS g2 FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id
                    LEFT JOIN persons p1 ON p1.id=f.partner1_id LEFT JOIN persons p2 ON p2.id=f.partner2_id WHERE t.gedcom_tag='MARR' AND e.place_id=? AND (? = 0 OR ABS(COALESCE(e.year, 0)-?)<=25)");
                $a->execute([(int) $r['place_id'], $yy, $yy]); $c = ['h' => [0, 0], 'f' => [0, 0]];
                foreach ($a->fetchAll(PDO::FETCH_ASSOC) as $m) { foreach ([['signed1', 'g1'], ['signed2', 'g2']] as [$k, $g]) { if ($m[$k] === null || $m[$k] === '') { continue; } $sx = $m[$g] === 'female' ? 'f' : 'h'; $c[$sx][1]++; if ((int) $m[$k] === 1) { $c[$sx][0]++; } } }
                $around = ['place' => (string) ($r['place'] ?? ''), 'y' => $yy, 'h' => $c['h'], 'f' => $c['f']];
            }
        }
        $g = (string) ($p['gender'] ?? '');
        $mine = array_map(static fn($x) => $x + ['sex' => $g === 'female' ? 'f' : 'h'], $mine);
    }
    $fr = null; $f = APP_ROOT . '/assets/data/moyennes-france.json';
    if (is_file($f)) { $j = json_decode((string) file_get_contents($f), true) ?: [];
        foreach ($j['indicators'] ?? [] as $i) { if (($i['key'] ?? '') === 'sign') { $fr = ['rows' => array_map(static fn($r) => ['label' => $r['label'], 'from' => $r['from'], 'to' => $r['to'], 'h' => $r['h'][0] ?? null, 'f' => $r['f'][0] ?? null], $i['rows'] ?? []),
            'source' => $j['sources']['maggiolo'] ?? null]; } } }
    return ['person' => $who, 'has' => $has, 'mine' => $mine, 'around' => $around, 'france' => $fr];
}

/** 🕳 Ce qui manque : les actes qui manquent pour une personne et ses ascendants proches (la même liste que « Ce qui manque » des recherches) */
function enqp5_gaps(PDO $pdo, array $q): array
{
    $pid = safe_int($q['pid'] ?? 0); $who = enqp5_who($pdo, $pid);
    if (!$who) { throw new RuntimeException('Fiche introuvable.'); }
    if (!function_exists('research_gaps_data')) { require_once __DIR__ . '/research_gaps.php'; }
    $gen = max(1, min(5, safe_int($q['gen'] ?? 2)));
    $d = research_gaps_data($pdo, ['person' => $pid, 'gen' => max(2, $gen)]);
    $out = []; $names = [];
    foreach ($d['items'] ?? [] as $it) {
        if ((int) ($it['generation'] ?? 0) > $gen) { continue; }
        $id = (int) ($it['person_id'] ?? 0); $names[$id] ??= enqp5_who($pdo, $id); $w = $names[$id]; if (!$w) { continue; }
        $out[] = ['who' => $w, 'sosa' => (int) ($it['sosa'] ?? 0), 'kind' => (string) ($it['kind'] ?? ''), 'what' => (string) ($it['what'] ?? ''), 'from' => $it['from'] ?? null, 'to' => $it['to'] ?? null,
            'place' => (int) $w['id'] ? (string) ($it['place'] ?? '') : '', 'why' => (int) $w['id'] ? (string) ($it['why'] ?? '') : ''];
        if (count($out) >= 80) { break; }
    }
    return ['person' => $who, 'gen' => $gen, 'items' => $out];
}
