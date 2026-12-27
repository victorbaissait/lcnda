<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🧱 La bibliothèque commune des blocs riches, lots 3 et 4 (assets/js/heritage-blocs-communs3.js, heritage-blocs-communs4.js) :
 * ce que le serveur vérifie et lit pour les 27 sortes de plus, pour les deux hôtes (enquête : perso.custom ; fiche : bloc « kit »).
 * Appelé par lib/enquetes_plus.php (enqp_custom_one, enqp_custom_kiosk, enqp_get, enqp_post). Rien n'est envoyé en ligne : on relit la base
 * et les données livrées avec l'app (monde-autour.json, les archives des départements, les voisines des communes, l'ADN, le journal).
 *  Lot 3 : 👥 cands (candidats côte à côte) · ⛪ parishes (paroisses voisines) · 📖 depouil (dépouillement d'un registre → la base, ↶)
 *          · 🧬 dnam (correspondances ADN) · 🌍 epoque (contexte époque + lieu) · 📰 press (revue de presse) · 🧮 datecalc (calcul de dates)
 *          · ✅ proof (grille de la preuve) · 🎯 next (prochaine étape) · 📤 share (version à partager, sans vivant) · 📎 files (fichiers joints)
 *          · 💬 thread (fil de discussion) · 🔐 priv (bloc privé : jamais en consultation, jamais imprimé, exporté ni partagé) · 🏷 tags (mots-clés).
 *  Lot 4 : 🛤 route (parcours d'une vie) · 🏠 addr (histoire d'une adresse) · 📐 cadas (plan cadastral annoté) · 🗣 oral (témoignage oral)
 *          · 📸 photod (photo à dater) · 🔤 illeg (mots illisibles) · 📚 biblio · 🌐 where2 (où chercher pour ce lieu) · 🧠 mind (carte mentale)
 *          · 🗂 toc (sommaire) · 📊 conf (niveau de confiance par fait) · 🔁 changes (ce qui a changé) · 📆 cal (calendrier de l'enquête).
 * En consultation (kiosque, appareil invité) : le bloc privé disparaît, les vivants et les fiches confidentielles sont remplacés, les noms
 * des correspondances ADN (des cousins vivants) aussi. Essais : tests/test-blocs-communs34.js
 */

const ENQP3_E = ['cands', 'parishes', 'depouil', 'dnam', 'epoque', 'press', 'proof', 'next', 'share', 'files', 'thread', 'priv', 'tags',
    'route', 'addr', 'cadas', 'oral', 'photod', 'illeg', 'biblio', 'where2', 'mind', 'toc', 'conf', 'changes', 'cal'];
const ENQP3_F = ['epoque', 'press', 'datecalc', 'share', 'files', 'thread', 'priv', 'tags', 'route', 'addr', 'cadas', 'oral', 'photod', 'biblio', 'where2', 'mind', 'toc', 'changes'];
const ENQP3_NOPART = ['priv', 'toc', 'tags', 'share']; // jamais dans un bloc composé
const ENQP3_FILE_RE = '~^enquetes-fichiers/(?:enq|fiche)\d{1,9}-[a-f0-9]{16}\.(?:pdf|xlsx|ods|docx|odt|csv|txt|eml)$~';
const ENQP3_FILE_MAX = 8_000_000; // 8 Mo
const ENQP3_DEP_TYPES = ['naissance' => 'BIRT', 'bapteme' => 'CHR', 'mariage' => 'MARR', 'deces' => 'DEAT', 'sepulture' => 'BURI'];
const ENQP3_PAR_ST = ['todo', 'seen', 'none', 'found'];
const ENQP3_WHERE_ST = ['todo', 'done', 'none', 'found'];

function enqp3_num($v, float $min, float $max): ?float
{
    if (!is_numeric($v)) { return null; }
    $x = (float) $v; return is_finite($x) ? max($min, min($max, $x)) : null;
}
function enqp3_list($v, int $max): array { return array_values(array_filter(array_slice(is_array($v) ? $v : [], 0, $max), 'is_array')); }
function enqp3_person($v): ?array
{
    if (!is_array($v) || (int) ($v['id'] ?? 0) <= 0) { return null; }
    return ['id' => (int) $v['id'], 'n' => enqp_str($v['n'] ?? '', 120)];
}
function enqp3_media(array &$refs, $mid): int { $m = max(0, (int) $mid); if ($m) { $refs['media'][] = $m; } return $m; }
function enqp3_crop($v): ?array
{
    if (!is_array($v) || count($v) !== 4) { return null; }
    $o = array_map(static fn($x) => round(max(0.0, min(1.0, (float) $x)), 4), array_values($v));
    return $o[2] > 0 && $o[3] > 0 ? $o : null;
}

/** 🔒 les noms des vivants et des fiches confidentielles, remplacés dans un texte (📤 Version à partager) */
function enqp3_mask(?PDO $pdo, string $text): string
{
    if ($text === '') { return ''; }
    if (!$pdo && function_exists('db')) { try { $pdo = db(); } catch (Throwable $_) { $pdo = null; } }
    if (!$pdo) { return $text; }
    try {
        $rows = $pdo->query("SELECT id, first_name, last_name, living_status, is_private FROM persons WHERE is_private=1 OR living_status IN ('living','unknown') LIMIT 20000")->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $_) { return $text; }
    if (!function_exists('enqb_person')) { require_once __DIR__ . '/enquete_blocs.php'; }
    $names = [];
    foreach ($rows as $r) {
        $full = trim($r['first_name'] . ' ' . $r['last_name']); if (mb_strlen($full) < 4 || !str_contains(mb_strtolower($text), mb_strtolower((string) $r['last_name']))) { continue; }
        $p = enqb_person($pdo, (int) $r['id']); if (!$p || (!$p['living'] && !$p['private'])) { continue; }
        $names[$full] = $p['private'] ? '[fiche confidentielle]' : '[personne vivante]';
        $rev = trim($r['last_name'] . ' ' . $r['first_name']); if ($rev !== $full) { $names[$rev] = $names[$full]; }
    }
    uksort($names, static fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));
    foreach ($names as $n => $w) { $text = (string) preg_replace('~(?<![\p{L}])' . preg_quote($n, '~') . '(?![\p{L}])~iu', $w, $text); }
    return $text;
}

/** un bloc des lots 3 et 4, revu (sortes connues, tailles bornées, adresses http(s), fichiers dans leur dossier) ; $out est déjà la base commune */
function enqp3_one(?PDO $pdo, array $c, array &$out, array &$refs, string $host): void
{
    $L = static fn($k, $max) => enqp3_list($c[$k] ?? null, $max);
    switch ($out['kind']) {
        case 'cands': {
            $out['pp'] = []; $seen = [];
            foreach ($L('pp', 3) as $x) { $p = enqp3_person($x); if ($p && !isset($seen[$p['id']])) { $seen[$p['id']] = true; $out['pp'][] = $p; } }
            $out['note'] = enqp_str($c['note'] ?? '', 2000);
            break;
        }
        case 'parishes': {
            $out['pl'] = max(0, (int) ($c['pl'] ?? 0)); $out['n'] = enqp_str($c['n'] ?? '', 120); $out['km'] = max(2, min(40, (int) ($c['km'] ?? 12)));
            $st = []; foreach (is_array($c['st'] ?? null) ? array_slice($c['st'], 0, 300, true) : [] as $k => $v) { if (preg_match('~^[A-Za-z0-9:_-]{1,40}$~', (string) $k) && in_array($v, ENQP3_PAR_ST, true) && $v !== 'todo') { $st[(string) $k] = $v; } }
            $out['st'] = (object) $st;
            break;
        }
        case 'depouil': {
            $out['reg'] = ['cote' => enqp_str($c['reg']['cote'] ?? '', 80), 'lieu' => enqp_str($c['reg']['lieu'] ?? '', 120), 'ans' => enqp_str($c['reg']['ans'] ?? '', 40)];
            $out['rows'] = [];
            foreach ($L('rows', 500) as $x) {
                $out['rows'][] = ['id' => enqp_sid($x['id'] ?? '', 'r'), 'ty' => array_key_exists($x['ty'] ?? '', ENQP3_DEP_TYPES) ? $x['ty'] : 'bapteme', 'd' => trim(enqp_str($x['d'] ?? '', 80)),
                    'nom' => trim(enqp_str($x['nom'] ?? '', 80)), 'pre' => trim(enqp_str($x['pre'] ?? '', 80)), 'sx' => in_array($x['sx'] ?? '', ['male', 'female'], true) ? $x['sx'] : 'unknown',
                    'par' => enqp_str($x['par'] ?? '', 200), 'vue' => enqp_str($x['vue'] ?? '', 40), 'note' => enqp_str($x['note'] ?? '', 400),
                    'pid' => max(0, (int) ($x['pid'] ?? 0)), 'eid' => max(0, (int) ($x['eid'] ?? 0))];
            }
            break;
        }
        case 'dnam': {
            $out['ms'] = [];
            foreach ($L('ms', 60) as $x) {
                $anc = enqp3_person($x['anc'] ?? null);
                $out['ms'][] = ['id' => enqp_sid($x['id'] ?? '', 'd'), 'mid' => max(0, (int) ($x['mid'] ?? 0)), 'n' => enqp_str($x['n'] ?? '', 120), 'cm' => enqp3_num($x['cm'] ?? null, 0, 4000) ?? 0.0,
                    'rel' => enqp_str($x['rel'] ?? '', 120), 'anc' => $anc ?: ['id' => 0, 'n' => enqp_str($x['anc']['n'] ?? '', 120)], 'note' => enqp_str($x['note'] ?? '', 600)];
            }
            break;
        }
        case 'epoque': {
            $out['pl'] = max(0, (int) ($c['pl'] ?? 0)); $out['n'] = enqp_str($c['n'] ?? '', 120);
            $out['from'] = max(0, min(2100, (int) ($c['from'] ?? 0))); $out['to'] = max(0, min(2100, (int) ($c['to'] ?? 0)));
            if ($out['from'] && $out['to'] && $out['to'] < $out['from']) { [$out['from'], $out['to']] = [$out['to'], $out['from']]; }
            $out['local'] = !empty($c['local']);
            break;
        }
        case 'press': {
            $out['arts'] = [];
            foreach ($L('arts', 200) as $x) {
                $out['arts'][] = ['id' => enqp_sid($x['id'] ?? '', 'a'), 't' => enqp_str($x['t'] ?? '', 200), 'x' => enqp_str($x['x'] ?? '', 3000), 'd' => trim(enqp_str($x['d'] ?? '', 80)),
                    'j' => enqp_str($x['j'] ?? '', 120), 'p' => enqp_str($x['p'] ?? '', 40), 'url' => enqp_url($x['url'] ?? '')];
            }
            break;
        }
        case 'datecalc': {
            $out['calcs'] = []; foreach ($L('calcs', 100) as $x) { $t = trim(enqp_str($x['t'] ?? '', 300)); if ($t !== '') { $out['calcs'][] = ['id' => enqp_sid($x['id'] ?? '', 'k'), 't' => $t]; } }
            break;
        }
        case 'proof': {
            $done = []; $notes = [];
            foreach (['search', 'cite', 'analyse', 'resolve', 'write'] as $k) { if (!empty($c['done'][$k])) { $done[$k] = true; } $n = enqp_str($c['notes'][$k] ?? '', 1000); if ($n !== '') { $notes[$k] = $n; } }
            $out['done'] = (object) $done; $out['notes'] = (object) $notes;
            break;
        }
        case 'next': {
            $out['off'] = []; foreach (array_slice(is_array($c['off'] ?? null) ? $c['off'] : [], 0, 100) as $k) { if (is_string($k) && preg_match('~^[a-z0-9_:-]{1,60}$~', $k)) { $out['off'][] = $k; } }
            $out['off'] = array_values(array_unique($out['off']));
            break;
        }
        case 'share': {
            $out['intro'] = enqp_str($c['intro'] ?? '', 2000);
            $out['out'] = enqp3_mask($pdo, enqp_str($c['out'] ?? '', 40000)); // 🔒 la version gardée : jamais un vivant ni une fiche confidentielle
            $out['at'] = enqp_ymd($c['at'] ?? '');
            break;
        }
        case 'files': {
            $out['files'] = [];
            foreach ($L('files', 40) as $x) {
                $f = (string) ($x['f'] ?? '');
                if (!preg_match(ENQP3_FILE_RE, $f) || (defined('MEDIA_DIR') && !is_file(MEDIA_DIR . '/' . $f))) { continue; }
                $out['files'][] = ['id' => enqp_sid($x['id'] ?? '', 'f'), 'f' => $f, 'n' => enqp_str($x['n'] ?? '', 200), 'size' => max(0, min(ENQP3_FILE_MAX, (int) ($x['size'] ?? 0))),
                    'ty' => pathinfo($f, PATHINFO_EXTENSION), 'at' => enqp_ymd($x['at'] ?? ''), 'note' => enqp_str($x['note'] ?? '', 300)];
                // 📧 un courriel (.eml) lu à l'envoi par la page (app-ranger-mail-lire.js) : sa date, son expéditeur, son objet
                $m = is_array($x['mail'] ?? null) ? $x['mail'] : [];
                $mail = ['le' => enqp_ymd($m['le'] ?? ''), 'de' => enqp_str($m['de'] ?? '', 200), 'objet' => enqp_str($m['objet'] ?? '', 300)];
                if (pathinfo($f, PATHINFO_EXTENSION) === 'eml' && implode('', $mail) !== '') { $out['files'][count($out['files']) - 1]['mail'] = $mail; }
            }
            break;
        }
        case 'thread': {
            $out['posts'] = [];
            foreach ($L('posts', 500) as $x) {
                $t = trim(enqp_str($x['t'] ?? '', 4000)); if ($t === '') { continue; }
                $at = trim(enqp_str($x['at'] ?? '', 40));
                $out['posts'][] = ['id' => enqp_sid($x['id'] ?? '', 'm'), 'at' => $at !== '' && strtotime($at) ? $at : '', 'who' => enqp_str($x['who'] ?? '', 80), 't' => $t];
            }
            break;
        }
        case 'priv': { $out['text'] = enqp_str($c['text'] ?? '', 60000); break; }
        case 'tags': {
            $tags = [];
            foreach (array_slice(is_array($c['tags'] ?? null) ? $c['tags'] : [], 0, 30) as $t) { $t = trim(preg_replace('~[\s,;#]+~u', ' ', enqp_str($t, 40))); if ($t !== '' && !in_array(mb_strtolower($t), array_map('mb_strtolower', $tags), true)) { $tags[] = $t; } }
            $out['tags'] = $tags;
            break;
        }
        case 'route': {
            $out['pid'] = max(0, (int) ($c['pid'] ?? 0)); $out['pn'] = enqp_str($c['pn'] ?? '', 120); $out['steps'] = [];
            foreach ($L('steps', 100) as $x) {
                $pl = max(0, (int) ($x['pl'] ?? 0)); if ($pl) { $refs['place'][] = $pl; }
                $lat = is_numeric($x['lat'] ?? null) && abs((float) $x['lat']) <= 90 ? (float) $x['lat'] : null; $lon = is_numeric($x['lon'] ?? null) && abs((float) $x['lon']) <= 180 ? (float) $x['lon'] : null; // des coordonnées impossibles : retirées
                $out['steps'][] = ['id' => enqp_sid($x['id'] ?? '', 's'), 'd' => trim(enqp_str($x['d'] ?? '', 80)), 'k' => is_numeric($x['k'] ?? null) ? (int) $x['k'] : null, 't' => enqp_str($x['t'] ?? '', 200),
                    'pl' => $pl, 'pn' => enqp_str($x['pn'] ?? '', 120), 'lat' => $lat !== null && $lon !== null ? $lat : null, 'lon' => $lat !== null && $lon !== null ? $lon : null];
            }
            break;
        }
        case 'addr': {
            $out['q'] = trim(enqp_str($c['q'] ?? '', 200)); $out['pl'] = max(0, (int) ($c['pl'] ?? 0)); $out['pn'] = enqp_str($c['pn'] ?? '', 120);
            $out['own'] = []; foreach ($L('own', 100) as $x) { $out['own'][] = ['id' => enqp_sid($x['id'] ?? '', 'o'), 'y' => enqp_str($x['y'] ?? '', 40), 'who' => enqp_str($x['who'] ?? '', 160), 'note' => enqp_str($x['note'] ?? '', 300)]; }
            break;
        }
        case 'cadas': {
            $out['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $out['f'] = ''; $out['iw'] = max(0, min(30000, (int) ($c['iw'] ?? 0))); $out['ih'] = max(0, min(30000, (int) ($c['ih'] ?? 0))); $out['marks'] = [];
            foreach ($L('marks', 100) as $x) { $r = enqp3_crop([$x['x'] ?? 0, $x['y'] ?? 0, $x['w'] ?? 0, $x['h'] ?? 0]); if (!$r) { continue; }
                $out['marks'][] = ['id' => enqp_sid($x['id'] ?? '', 'p'), 'x' => $r[0], 'y' => $r[1], 'w' => $r[2], 'h' => $r[3], 'n' => enqp_str($x['n'] ?? '', 40), 'note' => enqp_str($x['note'] ?? '', 400)]; }
            $out['src'] = enqp_str($c['src'] ?? '', 200);
            break;
        }
        case 'oral': {
            $out['who'] = enqp_str($c['who'] ?? '', 120); $out['d'] = enqp_ymd($c['d'] ?? '');
            $out['qs'] = []; foreach ($L('qs', 100) as $x) { $q = trim(enqp_str($x['q'] ?? '', 300)); if ($q !== '') { $out['qs'][] = ['id' => enqp_sid($x['id'] ?? '', 'q'), 'q' => $q, 'done' => !empty($x['done'])]; } }
            $out['notes'] = [];
            foreach ($L('notes', 20) as $x) { $f = (string) ($x['f'] ?? ''); if (!preg_match(ENQP_AUDIO_RE, $f) || (defined('MEDIA_DIR') && !is_file(MEDIA_DIR . '/' . $f))) { continue; }
                $out['notes'][] = ['id' => enqp_sid($x['id'] ?? '', 'a'), 'f' => $f, 'dur' => max(0, min(600, (int) ($x['dur'] ?? 0))), 'at' => enqp_ymd($x['at'] ?? ''), 'cap' => enqp_str($x['cap'] ?? '', 200)]; }
            $out['tx'] = enqp_str($c['tx'] ?? '', 60000);
            break;
        }
        case 'photod': {
            $out['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $out['f'] = ''; $out['iw'] = max(0, min(30000, (int) ($c['iw'] ?? 0))); $out['ih'] = max(0, min(30000, (int) ($c['ih'] ?? 0)));
            $out['clues'] = [];
            foreach ($L('clues', 30) as $x) {
                $n = trim(enqp_str($x['n'] ?? '', 160)); if ($n === '') { continue; }
                $from = (int) ($x['from'] ?? 0); $to = (int) ($x['to'] ?? 0);
                $out['clues'][] = ['id' => enqp_sid($x['id'] ?? '', 'c'), 'g' => preg_match('~^[a-z]{1,20}$~', (string) ($x['g'] ?? '')) ? (string) $x['g'] : 'own', 'n' => $n,
                    'from' => $from >= 1800 && $from <= 2100 ? $from : 0, 'to' => $to >= 1800 && $to <= 2100 ? $to : 0, 'url' => enqp_url($x['url'] ?? '')];
            }
            $out['note'] = enqp_str($c['note'] ?? '', 2000);
            break;
        }
        case 'illeg': {
            $out['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $out['f'] = ''; $out['iw'] = max(0, min(30000, (int) ($c['iw'] ?? 0))); $out['ih'] = max(0, min(30000, (int) ($c['ih'] ?? 0))); $out['words'] = [];
            foreach ($L('words', 60) as $x) {
                $rs = []; foreach (array_slice(is_array($x['r'] ?? null) ? $x['r'] : [], 0, 8) as $r) { $r = trim(enqp_str($r, 80)); if ($r !== '') { $rs[] = $r; } }
                $out['words'][] = ['id' => enqp_sid($x['id'] ?? '', 'w'), 'crop' => enqp3_crop($x['crop'] ?? null), 'r' => $rs, 'pick' => max(-1, min(count($rs) - 1, (int) ($x['pick'] ?? -1))), 'note' => enqp_str($x['note'] ?? '', 300)];
            }
            break;
        }
        case 'biblio': {
            $out['refs'] = [];
            foreach ($L('refs', 200) as $x) {
                $out['refs'][] = ['id' => enqp_sid($x['id'] ?? '', 'b'), 'ty' => in_array($x['ty'] ?? '', ['book', 'article', 'web'], true) ? $x['ty'] : 'book', 'a' => enqp_str($x['a'] ?? '', 200),
                    't' => enqp_str($x['t'] ?? '', 300), 'in' => enqp_str($x['in'] ?? '', 200), 'pub' => enqp_str($x['pub'] ?? '', 200), 'place' => enqp_str($x['place'] ?? '', 120),
                    'y' => enqp_str($x['y'] ?? '', 20), 'p' => enqp_str($x['p'] ?? '', 40), 'url' => enqp_url($x['url'] ?? ''), 'sid' => max(0, (int) ($x['sid'] ?? 0))];
            }
            break;
        }
        case 'where2': {
            $out['pl'] = max(0, (int) ($c['pl'] ?? 0)); $out['n'] = enqp_str($c['n'] ?? '', 120);
            $st = []; foreach (is_array($c['st'] ?? null) ? array_slice($c['st'], 0, 200, true) : [] as $k => $v) { if (preg_match('~^[A-Za-z0-9:_-]{1,40}$~', (string) $k) && in_array($v, ENQP3_WHERE_ST, true) && $v !== 'todo') { $st[(string) $k] = $v; } }
            $out['st'] = (object) $st;
            break;
        }
        case 'mind': {
            $nodes = [];
            foreach ($L('nodes', 80) as $x) { $nodes[] = ['id' => enqp_sid($x['id'] ?? '', 'n'), 't' => enqp_str($x['t'] ?? '', 120), 'x' => max(0, min(1000, (int) ($x['x'] ?? 0))), 'y' => max(0, min(600, (int) ($x['y'] ?? 0))),
                'c' => preg_match('~^#[0-9a-fA-F]{6}$~', (string) ($x['c'] ?? '')) ? (string) $x['c'] : '']; }
            $ids = array_column($nodes, 'id'); $arrows = [];
            foreach ($L('arrows', 160) as $x) { $a = (string) ($x['a'] ?? ''); $b = (string) ($x['b'] ?? ''); if ($a !== $b && in_array($a, $ids, true) && in_array($b, $ids, true)) { $arrows[] = ['id' => enqp_sid($x['id'] ?? '', 'f'), 'a' => $a, 'b' => $b, 't' => enqp_str($x['t'] ?? '', 60)]; } }
            $out['nodes'] = $nodes; $out['arrows'] = $arrows;
            break;
        }
        case 'toc': { $out['num'] = !empty($c['num']); break; }
        case 'conf': { $p = enqp3_person($c['p'] ?? null); $out['p'] = $p ?: ['id' => 0, 'n' => '']; break; }
        case 'changes': { $out['since'] = enqp_ymd($c['since'] ?? ''); break; }
        case 'cal': {
            $out['own'] = []; foreach ($L('own', 200) as $x) { $d = enqp_ymd($x['d'] ?? ''); $t = trim(enqp_str($x['t'] ?? '', 200)); if ($d !== '' && $t !== '') { $out['own'][] = ['id' => enqp_sid($x['id'] ?? '', 'e'), 'd' => $d, 't' => $t]; } }
            break;
        }
    }
}

/** 🔒 en consultation : une partie des lots 3 et 4 revue ; null = le bloc disparaît (bloc privé) */
function enqp3_kiosk(array $c, callable $mini, array $priv): ?array
{
    $kind = (string) ($c['kind'] ?? '');
    if ($kind === 'priv') { return null; }
    $person = static function ($v) use ($mini) { if (!is_array($v) || (int) ($v['id'] ?? 0) <= 0) { return $v; } $m = $mini((int) $v['id']); if (!$m) { return ['id' => 0, 'n' => '?']; } return (int) $m['id'] === 0 ? ['id' => 0, 'n' => $m['name']] : $v; };
    if ($kind === 'cands' && is_array($c['pp'] ?? null)) { $c['pp'] = array_map($person, $c['pp']); }
    if ($kind === 'conf' && is_array($c['p'] ?? null)) { $c['p'] = $person($c['p']); }
    if ($kind === 'route' && (int) ($c['pid'] ?? 0) > 0) { $m = $mini((int) $c['pid']); if (!$m || (int) $m['id'] === 0) { $c['pid'] = 0; $c['pn'] = $m['name'] ?? '?'; $c['steps'] = []; } }
    if ($kind === 'dnam' && is_array($c['ms'] ?? null)) { $c['ms'] = array_map(static function ($x) use ($person) { if (!is_array($x)) { return $x; } $x['n'] = 'Correspondance ADN'; $x['mid'] = 0; $x['anc'] = $person($x['anc'] ?? null); return $x; }, $c['ms']); }
    if ($kind === 'depouil' && is_array($c['rows'] ?? null)) { $c['rows'] = array_map(static function ($r) use ($mini) { if (is_array($r) && (int) ($r['pid'] ?? 0) > 0) { $m = $mini((int) $r['pid']); if (!$m || (int) $m['id'] === 0) { $r['nom'] = $m['name'] ?? '?'; $r['pre'] = ''; $r['par'] = ''; $r['pid'] = 0; } } return $r; }, $c['rows']); }
    if (in_array($kind, ['cadas', 'photod', 'illeg'], true) && !empty($priv[(int) ($c['mid'] ?? 0)])) { $c['mid'] = 0; $c['f'] = ''; }
    return $c;
}

/* ═════════ ce que les blocs lisent dans la base (GET enquetes_plus&op=…) ═════════ */
function enqp3_get(PDO $pdo, string $op, array $q): ?array
{
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
    return match ($op) {
        'kcand' => enqp3_cand($pdo, $q),
        'kpar' => enqp3_parishes($pdo, $q),
        'kdnal' => enqp3_dna_list($pdo, $q),
        'kepoque' => enqp3_epoque($pdo, $q),
        'kroute' => enqp3_route($pdo, $q),
        'kaddr' => enqp3_addr($pdo, $q),
        'kwhere' => enqp3_where($pdo, $q),
        'kconf' => enqp3_conf($pdo, $q),
        'kchg' => enqp3_changes($pdo, $q),
        'ktags' => enqp3_tags($pdo),
        default => null,
    };
}

/** une personne en bref pour comparer : années, naissance, lieux, métiers, parents, conjoint (rien d'un vivant en consultation) */
function enqp3_brief(PDO $pdo, int $pid): ?array
{
    $m = enqb_mini($pdo, $pid); if (!$m) { return null; }
    if ((int) $m['id'] === 0) { return ['id' => 0, 'name' => $m['name'], 'hidden' => 1]; }
    $p = enqb_person($pdo, $pid); $ev = enqb_events($pdo, $pid); $known = enqb_known($pdo, $p, $ev, []);
    [$f, $mo] = enqb_parents($pdo, $pid);
    $nm = static function (int $x) use ($pdo) { if (!$x) { return ''; } $y = enqb_mini($pdo, $x); return $y ? (string) $y['name'] : ''; };
    $sp = []; $s = $pdo->prepare('SELECT CASE WHEN partner1_id=? THEN partner2_id ELSE partner1_id END FROM families WHERE partner1_id=? OR partner2_id=?'); $s->execute([$pid, $pid, $pid]);
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $x) { if ((int) $x) { $sp[] = $nm((int) $x); } }
    $birth = null; foreach ($ev as $e) { if (in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true)) { $birth = $e; break; } }
    return ['id' => $pid, 'name' => $p['name'], 'years' => $p['years'], 'birth' => $p['birth'], 'death' => $p['death'], 'bplace' => (string) ($birth['place'] ?? ''), 'blat' => $birth['lat'] ?? null, 'blon' => $birth['lon'] ?? null,
        'places' => $known['places'], 'jobs' => array_slice($known['jobs'], 0, 4), 'father' => $nm($f), 'mother' => $nm($mo), 'spouses' => array_values(array_filter($sp)), 'first' => $p['first'], 'last' => $p['last']];
}
/** 👥 Candidats côte à côte : chaque candidat, et un score de ressemblance avec la personne de l'enquête (nom, âge, lieu, parents) */
function enqp3_cand(PDO $pdo, array $q): array
{
    $base = safe_int($q['base'] ?? 0);
    if (!$base && ($iid = safe_int($q['iid'] ?? 0))) { $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$iid]); $base = (int) $s->fetchColumn(); }
    $b = $base ? enqp3_brief($pdo, $base) : null;
    $fold = static fn($s) => function_exists('search_fold') ? search_fold((string) $s) : mb_strtolower((string) $s);
    $out = [];
    foreach (array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', (string) ($q['ids'] ?? '')))))), 0, 3) as $pid) {
        $c = enqp3_brief($pdo, $pid); if (!$c) { continue; }
        if (!empty($c['hidden']) || !$b || !empty($b['hidden'])) { $out[] = $c + ['score' => null, 'why' => []]; continue; }
        $score = 0; $why = [];
        if ($fold($c['last']) === $fold($b['last'])) { $score += 20; $why[] = 'même nom'; }
        if ($fold($c['first']) !== '' && $fold($c['first']) === $fold($b['first'])) { $score += 20; $why[] = 'même prénom'; }
        if ($c['birth'] && $b['birth']) { $d = abs($c['birth'] - $b['birth']); $score += max(0, 25 - $d * 3); $why[] = $d ? i18n_t('né à {n} an(s) d’écart', ['n' => $d]) : 'même année de naissance'; }
        $km = enqb_km($b['blat'], $b['blon'], $c['blat'], $c['blon']);
        if ($km !== null) { $score += $km < 10 ? 20 : ($km < 40 ? 10 : 0); $why[] = 'naissances à ' . (int) round($km) . ' km'; }
        elseif ($c['bplace'] !== '' && $fold($c['bplace']) === $fold($b['bplace'])) { $score += 20; $why[] = 'même lieu de naissance'; }
        if ($c['father'] !== '' && $fold($c['father']) === $fold($b['father'])) { $score += 15; $why[] = 'même père'; }
        $out[] = $c + ['score' => min(100, (int) round($score)), 'why' => $why];
    }
    $sugg = [];
    if ($b && empty($b['hidden'])) { $p = enqb_person($pdo, $base); foreach (enqb_homonyms($pdo, $p, enqb_events($pdo, $base))['list'] ?? [] as $h) { if (enqb_kiosk() && $h['living']) { continue; } $sugg[] = ['id' => $h['id'], 'name' => $h['name'], 'birth' => $h['birth']]; } }
    return ['base' => $b, 'list' => $out, 'sugg' => array_slice($sugg, 0, 8)];
}

/** ⛪ Paroisses voisines : les communes qui touchent le lieu (contours livrés avec l'app), puis celles d'à côté, et les lieux de la base à moins de km */
function enqp3_parishes(PDO $pdo, array $q): array
{
    $pl = safe_int($q['pl'] ?? 0); $km = max(2, min(40, safe_int($q['km'] ?? 12)));
    if (!$pl && ($iid = safe_int($q['iid'] ?? 0))) {
        $s = $pdo->prepare("SELECT e.place_id FROM investigations i JOIN events e ON e.person_id=i.person_id WHERE i.id=? AND e.place_id IS NOT NULL ORDER BY e.year, e.id LIMIT 1"); $s->execute([$iid]); $pl = (int) $s->fetchColumn();
    }
    $s = $pdo->prepare('SELECT id, name, latitude, longitude, admin4_code FROM places WHERE id=?'); $s->execute([$pl]); $c = $s->fetch(PDO::FETCH_ASSOC);
    if (!$c) { return ['center' => null, 'list' => []]; }
    $lat = is_numeric($c['latitude']) ? (float) $c['latitude'] : null; $lon = is_numeric($c['longitude']) ? (float) $c['longitude'] : null;
    $list = []; $insee = (string) ($c['admin4_code'] ?? '');
    try {
        if ($insee !== '') {
            $n1 = $pdo->prepare('SELECT n.neighbor_insee_code AS k, c.name, c.centroid_lat AS lat, c.centroid_lon AS lon FROM commune_neighbors n JOIN commune_contours c ON c.insee_code=n.neighbor_insee_code WHERE n.insee_code=?');
            $n1->execute([$insee]); $first = $n1->fetchAll(PDO::FETCH_ASSOC);
            foreach ($first as $r) { $list['i:' . $r['k']] = ['k' => 'i:' . $r['k'], 'n' => (string) $r['name'], 'rank' => 1, 'km' => enqb_km($lat, $lon, $r['lat'] !== null ? (float) $r['lat'] : null, $r['lon'] !== null ? (float) $r['lon'] : null)]; }
            foreach ($first as $r) { $n1->execute([$r['k']]); foreach ($n1->fetchAll(PDO::FETCH_ASSOC) as $r2) { $k = 'i:' . $r2['k']; if ($r2['k'] === $insee || isset($list[$k])) { continue; }
                $list[$k] = ['k' => $k, 'n' => (string) $r2['name'], 'rank' => 2, 'km' => enqb_km($lat, $lon, $r2['lat'] !== null ? (float) $r2['lat'] : null, $r2['lon'] !== null ? (float) $r2['lon'] : null)]; } }
        }
    } catch (Throwable $_) {}
    if ($lat !== null && $lon !== null) {
        $dLat = $km / 111.0; $dLon = $km / max(1.0, 111.0 * cos(deg2rad($lat)));
        $s = $pdo->prepare('SELECT id, name, latitude, longitude, admin4_code FROM places WHERE id<>? AND latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ? LIMIT 400');
        $s->execute([$pl, $lat - $dLat, $lat + $dLat, $lon - $dLon, $lon + $dLon]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $d = enqb_km($lat, $lon, (float) $r['latitude'], (float) $r['longitude']); if ($d === null || $d > $km) { continue; }
            $k = (string) $r['admin4_code'] !== '' ? 'i:' . $r['admin4_code'] : 'p:' . $r['id'];
            if ($k === 'i:' . $insee) { continue; }
            if (isset($list[$k])) { $list[$k]['pl'] = (int) $r['id']; continue; }
            $list[$k] = ['k' => $k, 'n' => (string) $r['name'], 'rank' => 3, 'km' => $d, 'pl' => (int) $r['id']];
        }
    }
    $list = array_values(array_map(static fn($x) => $x + ['km' => null] + ['pl' => 0], $list));
    foreach ($list as &$x) { $x['km'] = $x['km'] !== null ? round($x['km'], 1) : null; } unset($x);
    usort($list, static fn($a, $b) => [$a['rank'] > 2 ? 2 : $a['rank'], $a['km'] ?? 999] <=> [$b['rank'] > 2 ? 2 : $b['rank'], $b['km'] ?? 999]);
    return ['center' => ['id' => (int) $c['id'], 'name' => (string) $c['name']], 'list' => array_slice($list, 0, 80), 'km' => $km];
}

/** 🧬 les correspondances ADN rangées dans l'onglet ADN (pour en choisir) ; en consultation, sans leur nom */
function enqp3_dna_list(PDO $pdo, array $q): array
{
    if (!function_exists('dna_ensure') || !dna_ready($pdo)) { return ['list' => []]; } // 🔒 une lecture ne crée rien
    dna_ensure($pdo);
    $k = enqb_kiosk();
    $rows = $pdo->query("SELECT m.id, m.name, m.shared_cm, m.relationship, m.side, k.label AS kit FROM dna_matches m LEFT JOIN dna_kits k ON k.id=m.kit_id ORDER BY m.shared_cm DESC LIMIT 400")->fetchAll(PDO::FETCH_ASSOC);
    return ['list' => array_map(static fn($r) => ['id' => (int) $r['id'], 'n' => $k ? 'Correspondance ADN' : (string) $r['name'], 'cm' => round((float) $r['shared_cm'], 1), 'rel' => (string) $r['relationship'], 'side' => (string) $r['side'], 'kit' => $k ? '' : (string) $r['kit']], $rows)];
}

/** 🌍 Contexte époque + lieu : les guerres, épidémies, famines, lois… de monde-autour.json (et les miens) pour un lieu et des années, chacun avec sa source */
function enqp3_epoque(PDO $pdo, array $q): array
{
    $from = safe_int($q['from'] ?? 0); $to = safe_int($q['to'] ?? 0); if ($from && $to && $to < $from) { [$from, $to] = [$to, $from]; }
    if (!$from || !$to) { return ['list' => [], 'reason' => 'Choisis les années (de … à …).']; }
    $pl = safe_int($q['pl'] ?? 0);
    $where = ['places' => [], 'depts' => [], 'texts' => [], 'france' => true, 'abroad' => false, 'any' => false];
    if ($pl) {
        $s = $pdo->prepare('SELECT * FROM places WHERE id=?'); $s->execute([$pl]); $r = $s->fetch(PDO::FETCH_ASSOC);
        if ($r) {
            $where['places'][$pl] = (string) $r['name']; $where['any'] = true;
            $c = world_fold((string) ($r['country'] ?? '')); if ($c !== '' && $c !== 'france' && $c !== 'fr') { $where['france'] = false; $where['abroad'] = true; }
            if (($d = world_place_dept($r)) !== '') { $where['depts'][$d] = true; }
            $where['texts'][] = world_fold(implode(' ', [(string) ($r['county'] ?? ''), (string) ($r['state'] ?? ''), (string) ($r['subdivision'] ?? ''), (string) $r['name']]));
        }
    }
    $local = !empty($q['local']) && (string) $q['local'] !== '0';
    $out = [];
    foreach (array_merge(world_events_bundled()['events'], world_own_as_events($pdo)) as $e) {
        if ((int) $e['to'] < $from || (int) $e['from'] > $to) { continue; }
        if (!empty($e['own']) && ($e['reach'] ?? '') === 'commune') { $hit = !empty($e['place_id']) && isset($where['places'][$e['place_id']]) ? 'local' : ''; }
        else { $hit = world_scope_hit((string) ($e['scope'] ?? ''), $where); }
        if ($hit === '' || ($local && $hit !== 'local')) { continue; }
        if ($hit !== 'local' && empty($e['own']) && (int) ($e['level'] ?? 1) > 1) { continue; }
        $out[] = ['from' => (int) $e['from'], 'to' => (int) $e['to'], 'title' => (string) $e['title'], 'cat' => (string) ($e['cat'] ?? ''), 'desc' => mb_substr((string) ($e['desc'] ?? ''), 0, 400),
            'local' => $hit === 'local', 'src' => (string) ($e['src'] ?? ''), 'url' => preg_match('~^https?://~i', (string) ($e['url'] ?? '')) ? (string) $e['url'] : ''];
    }
    usort($out, static fn($a, $b) => [$a['from'], $a['to'], $a['title']] <=> [$b['from'], $b['to'], $b['title']]);
    return ['list' => array_slice($out, 0, 60), 'total' => count($out), 'place' => $where['places'][$pl] ?? ''];
}

/** 🛤 Parcours d'une vie : ses événements datés et placés (coordonnées relues dans la base) ; rien d'un vivant en consultation */
function enqp3_route(PDO $pdo, array $q): array
{
    $pid = safe_int($q['pid'] ?? 0); $m = enqb_mini($pdo, $pid);
    if (!$m) { throw new RuntimeException('Fiche introuvable.'); }
    if ((int) $m['id'] === 0) { return ['hidden' => 1, 'name' => $m['name'], 'steps' => []]; }
    $steps = [];
    foreach (enqb_events($pdo, $pid) as $e) {
        if ($e['place'] === '' && !$e['year']) { continue; }
        $steps[] = ['d' => $e['date'] !== '' ? $e['date'] : ($e['year'] ? (string) $e['year'] : ''), 'k' => $e['year'] ? $e['year'] * 10000 : null, 't' => $e['label'], 'pl' => $e['place_id'], 'pn' => $e['place'], 'lat' => $e['lat'], 'lon' => $e['lon']];
    }
    try { $s = $pdo->prepare('SELECT r.year, r.address, pl.id AS pl, pl.name, pl.latitude, pl.longitude FROM census_members cm JOIN census_records r ON r.id=cm.census_id LEFT JOIN places pl ON pl.id=r.place_id WHERE cm.person_id=? ORDER BY r.year');
        $s->execute([$pid]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $steps[] = ['d' => (string) $r['year'], 'k' => (int) $r['year'] * 10000, 't' => 'Recensement' . ((string) $r['address'] !== '' ? ' — ' . $r['address'] : ''), 'pl' => (int) $r['pl'], 'pn' => (string) ($r['name'] ?? ''), 'lat' => is_numeric($r['latitude']) ? (float) $r['latitude'] : null, 'lon' => is_numeric($r['longitude']) ? (float) $r['longitude'] : null]; } } catch (Throwable $_) {}
    usort($steps, static fn($a, $b) => ($a['k'] ?? PHP_INT_MAX) <=> ($b['k'] ?? PHP_INT_MAX));
    return ['hidden' => 0, 'name' => $m['name'], 'steps' => array_slice($steps, 0, 100)];
}

/** 🏠 Histoire d'une adresse : qui a vécu là, d'après les recensements et les actes de la base (adresse écrite, et le lieu s'il est choisi) */
function enqp3_addr(PDO $pdo, array $q): array
{
    $txt = trim(mb_substr(safe_text($q['q'] ?? ''), 0, 200)); $pl = safe_int($q['pl'] ?? 0);
    if ($txt === '' && !$pl) { return ['list' => []]; }
    $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $txt) . '%';
    $rows = [];
    $who = static function (int $pid, string $fallback) use ($pdo): array { if ($pid > 0) { $m = enqb_mini($pdo, $pid); if ($m) { return ['id' => (int) $m['id'], 'n' => (string) $m['name']]; } } return ['id' => 0, 'n' => $fallback]; };
    try {
        $s = $pdo->prepare("SELECT r.year, r.address, cm.person_id, cm.display_name, cm.household_position, cm.occupation FROM census_records r JOIN census_members cm ON cm.census_id=r.id
            WHERE (? = '' OR r.address LIKE ? ESCAPE '\\') AND (? = 0 OR r.place_id = ?) ORDER BY r.year, r.id, cm.id LIMIT 400");
        $s->execute([$txt, $like, $pl, $pl]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $w = $who((int) $r['person_id'], (string) $r['display_name']); $rows[] = ['y' => (int) $r['year'], 'src' => 'Recensement ' . $r['year'], 'addr' => (string) $r['address'], 'who' => $w, 'role' => trim($r['household_position'] . ' ' . $r['occupation'])]; }
    } catch (Throwable $_) {}
    try {
        $s = $pdo->prepare("SELECT e.year, e.date_text, e.address, e.person_id, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND COALESCE(e.address,'')<>''
            AND (? = '' OR e.address LIKE ? ESCAPE '\\') AND (? = 0 OR e.place_id = ?) ORDER BY e.year, e.id LIMIT 300");
        $s->execute([$txt, $like, $pl, $pl]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $rows[] = ['y' => (int) $r['year'], 'src' => (string) $r['label'] . ((string) $r['date_text'] !== '' ? ' (' . $r['date_text'] . ')' : ''), 'addr' => (string) $r['address'], 'who' => $who((int) $r['person_id'], '?'), 'role' => '']; }
    } catch (Throwable $_) {}
    usort($rows, static fn($a, $b) => $a['y'] <=> $b['y']);
    return ['list' => array_slice($rows, 0, 300)];
}

/** 🌐 Où chercher pour ce lieu : les Archives du département (site officiel), les périodes en ligne de ses registres (sourcées), et les ressources de toujours */
function enqp3_where(PDO $pdo, array $q): array
{
    $pl = safe_int($q['pl'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM places WHERE id=?'); $s->execute([$pl]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return ['place' => null, 'list' => []]; }
    $dept = world_place_dept($r); $list = [];
    $ad = function_exists('so_department') ? so_department((string) ($r['county'] ?? '') ?: $dept, (string) $r['name']) : null;
    if (!$ad && $dept !== '' && function_exists('departmental_archives_seed')) { foreach (departmental_archives_seed() as $a) { if (strtolower((string) $a['code']) === strtolower($dept)) { $ad = ['code' => (string) $a['code'], 'name' => (string) $a['department'], 'service' => (string) $a['service'], 'url' => (string) ($a['search_url'] ?? '')]; break; } } }
    if ($ad) { $list[] = ['k' => 'ad', 'ico' => '🏛', 'n' => 'Archives départementales : ' . $ad['name'] . ' (' . $ad['code'] . ')', 'what' => 'Registres paroissiaux et d’état civil, recensements, notaires, cadastre', 'url' => (string) ($ad['url'] ?? ''), 'src' => (string) ($ad['service'] ?? '')]; }
    if ($dept !== '' && function_exists('ouc_dept_acts')) {
        $acts = ouc_dept_acts($dept);
        foreach ($acts['items'] ?? [] as $a) { $list[] = ['k' => 'act:' . preg_replace('~[^a-z0-9_-]~i', '', (string) $a['act']), 'ico' => '📜', 'n' => (string) $a['label'], 'what' => trim(($a['from'] ? 'en ligne de ' . $a['from'] : '') . ($a['until'] ? ' à ' . $a['until'] : '')), 'url' => preg_match('~^https?://~', (string) ($a['source'] ?? '')) ? (string) $a['source'] : ($acts['site'] ?? ''), 'src' => 'Archives en ligne (vérifié ' . ($a['checked'] ?? '') . ')']; }
    }
    $france = $dept !== '' || in_array(world_fold((string) ($r['country'] ?? '')), ['', 'france', 'fr'], true);
    if ($france) {
        $list[] = ['k' => 'mairie', 'ico' => '🏤', 'n' => 'La mairie ' . i18n_fr_de($r['name']), 'what' => 'Actes de moins de 100 ans, livrets de famille, tables décennales', 'url' => 'https://www.service-public.fr/particuliers/vosdroits/F1427', 'src' => 'Service-public.fr'];
        $list[] = ['k' => 'mdh', 'ico' => '🎖', 'n' => 'Mémoire des hommes', 'what' => 'Morts pour la France, registres militaires', 'url' => 'https://www.memoiredeshommes.defense.gouv.fr/', 'src' => 'Ministère des Armées'];
        $list[] = ['k' => 'fa', 'ico' => '🗂', 'n' => 'FranceArchives', 'what' => 'Tous les fonds d’archives de France, par lieu', 'url' => 'https://francearchives.gouv.fr/fr/search?q=' . rawurlencode((string) $r['name']), 'src' => 'FranceArchives'];
        $list[] = ['k' => 'insee', 'ico' => '✝️', 'n' => 'Fichier des décès de l’INSEE', 'what' => 'Les décès depuis 1970', 'url' => 'https://www.insee.fr/fr/information/4190491', 'src' => 'INSEE'];
    }
    return ['place' => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'dept' => $dept], 'list' => $list];
}

/** 📊 Niveau de confiance par fait : chaque fait de la personne et le nombre de ses sources (rouge : une seule) */
function enqp3_conf(PDO $pdo, array $q): array
{
    $pid = safe_int($q['pid'] ?? 0);
    if (!$pid && ($iid = safe_int($q['iid'] ?? 0))) { $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$iid]); $pid = (int) $s->fetchColumn(); }
    $m = enqb_mini($pdo, $pid); if (!$m) { return ['person' => null, 'facts' => []]; }
    if ((int) $m['id'] === 0) { return ['person' => ['id' => 0, 'name' => $m['name']], 'facts' => []]; }
    $src = $pdo->prepare("SELECT s.id, s.title FROM source_links l JOIN sources s ON s.id=l.source_record_id WHERE l.entity_type=? AND l.entity_id=?");
    $facts = [];
    foreach (enqb_events($pdo, $pid) as $e) {
        $src->execute(['event', $e['id']]); $ss = $src->fetchAll(PDO::FETCH_ASSOC);
        $facts[] = ['label' => $e['label'], 'date' => $e['date'], 'place' => $e['place'], 'n' => count($ss), 'srcs' => array_map(static fn($x) => ['id' => (int) $x['id'], 'title' => (string) $x['title']], array_slice($ss, 0, 8))];
    }
    $src->execute(['person', $pid]); $ps = $src->fetchAll(PDO::FETCH_ASSOC);
    return ['person' => ['id' => $pid, 'name' => $m['name']], 'facts' => $facts, 'person_sources' => count($ps)];
}

/** 🔁 Ce qui a changé : le journal des modifications de l'app (change_log) pour les fiches reliées, depuis une date */
function enqp3_changes(PDO $pdo, array $q): array
{
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', (string) ($q['ids'] ?? '')))))), 0, 200);
    $since = enqp_ymd($q['since'] ?? '');
    if (($iid = safe_int($q['iid'] ?? 0))) {
        $s = $pdo->prepare('SELECT person_id, created_at FROM investigations WHERE id=?'); $s->execute([$iid]); $r = $s->fetch(PDO::FETCH_ASSOC);
        if ($r) { $ids[] = (int) $r['person_id']; if ($since === '') { $since = jour_note((string) $r['created_at']); } }
        try { $l = $pdo->prepare('SELECT person_id FROM investigation_persons WHERE investigation_id=?'); $l->execute([$iid]); foreach ($l->fetchAll(PDO::FETCH_COLUMN) as $x) { $ids[] = (int) $x; } } catch (Throwable $_) {}
    }
    if (($sid = safe_int($q['sheet'] ?? 0)) && $since === '') { try { $s = $pdo->prepare('SELECT created_at FROM topic_sheets WHERE id=?'); $s->execute([$sid]); $since = substr((string) $s->fetchColumn(), 0, 10); } catch (Throwable $_) {} }
    $ids = array_values(array_unique(array_filter($ids)));
    if (!$ids) { return ['since' => $since, 'list' => [], 'people' => 0]; }
    $in = implode(',', $ids);
    $evIds = []; try { foreach ($pdo->query("SELECT id FROM events WHERE person_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN) as $x) { $evIds[] = (int) $x; } } catch (Throwable $_) {}
    $sql = "SELECT entity_type, entity_id, action, summary, created_at FROM change_log WHERE ((entity_type='person' AND entity_id IN ($in))" . ($evIds ? " OR (entity_type='event' AND entity_id IN (" . implode(',', array_slice($evIds, 0, 2000)) . '))' : '') . ')' . ($since !== '' ? ' AND created_at >= ?' : '') . ' ORDER BY id DESC LIMIT 120';
    $s = $pdo->prepare($sql); $s->execute($since !== '' ? [$since] : []);
    $hide = [];
    foreach ($ids as $pid) { $m = enqb_mini($pdo, $pid); if ($m && (int) $m['id'] === 0) { $p = enqb_person($pdo, $pid); if ($p) { $hide[] = $p['name']; } } }
    $list = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $sum = (string) $r['summary'];
        if ($hide) { foreach ($hide as $n) { if ($n !== '' && mb_stripos($sum, $n) !== false) { $sum = str_ireplace($n, '[personne masquée]', $sum); } } }
        $list[] = ['at' => (string) $r['created_at'], 'what' => (string) $r['entity_type'], 'action' => (string) $r['action'], 'summary' => mb_substr($sum, 0, 300)];
    }
    return ['since' => $since, 'list' => $list, 'people' => count($ids)];
}

/** 🏷 les mots-clés de chaque enquête et de chaque fiche (pour filtrer les deux listes) */
function enqp3_tags(PDO $pdo): array
{
    $walk = static function ($list) use (&$walk): array { $t = []; foreach (is_array($list) ? $list : [] as $c) { if (!is_array($c)) { continue; } if (($c['kind'] ?? '') === 'tags') { foreach ($c['tags'] ?? [] as $x) { if (is_string($x) && $x !== '') { $t[] = $x; } } } if (isset($c['parts'])) { $t = array_merge($t, $walk($c['parts'])); } } return $t; };
    $inv = [];
    try { foreach ($pdo->query("SELECT investigation_id, perso FROM investigation_extras WHERE perso LIKE '%\"tags\"%'")->fetchAll(PDO::FETCH_ASSOC) as $r) { $p = json_decode((string) $r['perso'], true); $t = $walk($p['custom'] ?? []); if ($t) { $inv[(int) $r['investigation_id']] = array_values(array_unique($t)); } } } catch (Throwable $_) {}
    $sheets = [];
    try { foreach ($pdo->query("SELECT id, data_json FROM topic_sheets WHERE data_json LIKE '%\"tags\"%'")->fetchAll(PDO::FETCH_ASSOC) as $r) { $d = json_decode((string) $r['data_json'], true); $t = $walk(array_map(static fn($b) => is_array($b) ? ($b['kit'] ?? null) : null, $d['blocks'] ?? [])); if ($t) { $sheets[(int) $r['id']] = array_values(array_unique($t)); } } } catch (Throwable $_) {}
    return ['inv' => (object) $inv, 'sheets' => (object) $sheets];
}

/* ═════════ ce que les blocs écrivent (POST enquetes_plus {op, …}) ═════════ */
function enqp3_post(PDO $pdo, string $op, array $d, int $id): ?array
{
    if (!in_array($op, ['perso_file', 'kdep_add', 'kdep_undo', 'kmask'], true)) { return null; }
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { throw new RuntimeException('Mode consultation : rien ne peut être modifié.'); }
    if ($op === 'kmask') { return ['out' => enqp3_mask($pdo, enqp_str($d['text'] ?? '', 40000))]; } // 📤 le texte à partager, sans vivant ni fiche confidentielle
    if ($op === 'perso_file') { return enqp3_file($pdo, $d, $id); }
    if (!function_exists('save_person') || !function_exists('add_event')) { throw new RuntimeException('Création de fiches indisponible ici.'); }
    if ($op === 'kdep_add') {
        $type = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1');
        $made = [];
        try { // (save_person et add_event ouvrent leur propre transaction : en cas d'erreur, on retire ce qui a été fait)
            foreach (array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, 50) as $r) {
                if (!is_array($r)) { continue; }
                $nom = trim(enqp_str($r['nom'] ?? '', 80)); $pre = trim(enqp_str($r['pre'] ?? '', 80)); if ($nom === '' && $pre === '') { continue; }
                $tag = ENQP3_DEP_TYPES[$r['ty'] ?? ''] ?? 'CHR';
                $p = save_person($pdo, ['first_name' => $pre, 'last_name' => $nom, 'gender' => in_array($r['sx'] ?? '', ['male', 'female'], true) ? $r['sx'] : 'unknown', 'living_status' => 'deceased']);
                $pid = (int) ($p['id'] ?? 0); if (!$pid) { continue; }
                $type->execute([$tag]); $tid = (int) $type->fetchColumn(); $eid = 0;
                if ($tid) { $note = trim(implode(' — ', array_filter([enqp_str($r['par'] ?? '', 200), enqp_str($r['note'] ?? '', 400), enqp_str($d['src'] ?? '', 200)]))); $e = add_event($pdo, ['person_id' => $pid, 'event_type_id' => $tid, 'date_text' => trim(enqp_str($r['d'] ?? '', 80)), 'place_name' => trim(enqp_str($d['lieu'] ?? '', 120)), 'description' => $note]); $eid = (int) ($e['id'] ?? 0); }
                $made[] = ['row' => enqp_sid($r['id'] ?? '', 'r'), 'pid' => $pid, 'eid' => $eid];
            }
        } catch (Throwable $e) { foreach ($made as $m) { try { delete_person($pdo, ['id' => $m['pid']]); } catch (Throwable $_) {} } throw $e; }
        return ['made' => $made, 'tok' => enqp3_dep_tok(array_column($made, 'pid'))];
    }
    // kdep_undo : ↶ les fiches faites depuis le dépouillement (seulement celles-là, et seulement si rien d'autre ne s'y rattache)
    $pids = array_slice(array_map('intval', is_array($d['pids'] ?? null) ? $d['pids'] : []), 0, 50);
    // 🔒 seulement les fiches que ce dépouillement vient de faire : le jeton rendu par kdep_add (rien d'autre ne peut être retiré par ici)
    if (!$pids || !hash_equals(enqp3_dep_tok($pids), (string) ($d['tok'] ?? ''))) { throw new RuntimeException('Rien à annuler.'); }
    $gone = [];
    foreach ($pids as $pid) {
        if ($pid <= 0) { continue; }
        $s = $pdo->prepare('SELECT count(*) FROM families WHERE partner1_id=? OR partner2_id=?'); $s->execute([$pid, $pid]); if ((int) $s->fetchColumn()) { continue; }
        $s = $pdo->prepare('SELECT count(*) FROM family_children WHERE child_id=?'); $s->execute([$pid]); if ((int) $s->fetchColumn()) { continue; }
        try { delete_person($pdo, ['id' => $pid]); $gone[] = $pid; } catch (Throwable $_) {}
    }
    return ['gone' => $gone];
}

/** 📖 le jeton d'un ajout du dépouillement (les numéros des fiches faites, signés avec le secret de la session) */
function enqp3_dep_tok(array $pids): string
{
    $p = array_values(array_unique(array_filter(array_map('intval', $pids)))); sort($p);
    $key = (string) ($_SESSION['csrf'] ?? '') !== '' ? (string) $_SESSION['csrf'] : (string) (getenv('GENEALOGY_DATA_DIR') ?: __DIR__);
    return hash_hmac('sha256', 'kdep:' . implode(',', $p), $key);
}

/** 📎 un fichier joint (PDF, tableur, texte, courriel .eml) : le contenu dit ce qu'il est ; 8 Mo au plus ; rangé dans media/enquetes-fichiers/ */
function enqp3_file(PDO $pdo, array $d, int $id): array
{
    $sheet = safe_int($d['sheet_id'] ?? 0);
    if ($id) { if (!enqp_inv_exists($pdo, $id)) { throw new RuntimeException('Enquête introuvable.'); } }
    elseif ($sheet) { $s = $pdo->prepare('SELECT 1 FROM topic_sheets WHERE id=?'); $s->execute([$sheet]); if (!$s->fetchColumn()) { throw new RuntimeException('Fiche introuvable.'); } }
    else { throw new RuntimeException('Enquête introuvable.'); }
    $raw = (string) ($d['data'] ?? '');
    if ($raw === '' || strlen($raw) > (int) ceil(ENQP3_FILE_MAX * 4 / 3) + 8) { throw new RuntimeException('Fichier trop gros (8 Mo au plus).'); }
    $bin = base64_decode($raw, true);
    if ($bin === false || $bin === '') { throw new RuntimeException('Fichier illisible.'); }
    if (strlen($bin) > ENQP3_FILE_MAX) { throw new RuntimeException('Fichier trop gros (8 Mo au plus).'); }
    $name = trim(preg_replace('~[\x00-\x1f/\\\\]+~u', ' ', enqp_str($d['name'] ?? '', 200)) ?? '');
    $want = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    $ext = ''; $head = substr($bin, 0, 8192);
    if (str_starts_with($bin, '%PDF-')) { $ext = 'pdf'; }
    elseif (str_starts_with($bin, "PK\x03\x04")) {
        // un tableur ou un texte de bureau : une archive zip qui contient ce qu'il faut
        if (in_array($want, ['xlsx', 'docx'], true) && str_contains($bin, '[Content_Types].xml')) { $ext = $want; }
        elseif (in_array($want, ['ods', 'odt'], true) && str_contains(substr($bin, 0, 200), 'mimetypeapplication/vnd.oasis.opendocument.' . ($want === 'ods' ? 'spreadsheet' : 'text'))) { $ext = $want; }
    } elseif (!str_contains($bin, "\0") && in_array($want, ['csv', 'txt', 'eml'], true) && !preg_match('~^\s*<(?:\?php|!doctype|html|script)~i', $head)
        && (mb_check_encoding($bin, 'UTF-8') || preg_match('~^[\x09\x0A\x0D\x20-\xFF]*$~s', $head))) {
        if ($want === 'eml') { if (!preg_match('~^(?:From|Date|Subject|To):~mi', $head)) { throw new RuntimeException('Ce n’est pas un courriel (.eml) reconnu.'); } }
        $ext = $want;
    }
    if ($ext === '') { throw new RuntimeException('Type de fichier refusé : PDF, tableur (xlsx, ods, csv), texte (docx, odt, txt) ou courriel (.eml).'); }
    if (!defined('MEDIA_DIR')) { throw new RuntimeException('Dossier des médias introuvable.'); }
    $dir = MEDIA_DIR . '/enquetes-fichiers';
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) { throw new RuntimeException('Impossible de créer le dossier des fichiers joints.'); }
    $f = 'enquetes-fichiers/' . ($id ? 'enq' . $id : 'fiche' . $sheet) . '-' . bin2hex(random_bytes(8)) . '.' . $ext;
    if (@file_put_contents(MEDIA_DIR . '/' . $f, $bin) === false) { throw new RuntimeException('Impossible d’enregistrer le fichier.'); }
    return ['f' => $f, 'size' => strlen($bin), 'ty' => $ext, 'n' => $name !== '' ? $name : basename($f)];
}
