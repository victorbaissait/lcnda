<?php
declare(strict_types=1);

/*
 * 🧩 Champs des blocs, lot E (champs-plus-4 : « temps, personnes, lieux ») — le pendant de assets/js/heritage-champs-plus-e.js.
 * Presque tout est un RÉGLAGE d'une sorte qui existait déjà (rangé dans le champ seulement s'il sert, champs_plus_settings) :
 *   date       wday (41 jour de la semaine), season (42 saison et travaux des champs du mois)
 *   ageat      lifeexp (43 comparé à l'espérance de vie de l'époque : Clio-Infra, déjà livré), vsreal (59 âge déclaré / âge réel)
 *   number     unit (47 unité), outOf (48 « sur 20 », « sur N »)
 *   certainty  explain (50 échelle de vraisemblance expliquée)
 *   select     cascade (54 choix en cascade : « Corrèze > Tulle »), prio (140 priorité : la 1re réponse = la plus urgente)
 *   place      insee (125 code Insee), alt (65 altitude : la grille du relief si installée), bdist (66 distance au lieu de naissance),
 *              oldmap (64 le lieu sur une carte ancienne : Cassini, état-major, IGN 1950 — fonds déjà dans l'app)
 *   address    oldstreet (68 ancien nom de la rue : nomenclature de Paris déjà livrée) + l'année de l'adresse
 *   trip       multi (63 itinéraire en plusieurs étapes, temps de trajet d'époque de chaque étape)
 *   applink    kinds en plus : place (126 fiche d'un lieu), label, mylist (62), search (145 recherche enregistrée) ;
 *              live (62, 143, 144, 145 : à jour à chaque affichage — nombre, premières personnes, état de l'enquête)
 *   stamps     by (37 + 129 « saisi par », auteur), rev (38 + 130 « relu par », et quand)
 *   auto       calc en plus (CUSTOM_AUTO_CALCS) : siblings (56 fratrie + rang), parentsage (108 âge des parents), namevars (60 variantes du
 *              nom et leur source), signs (58 signatures retrouvées dans ses actes) — calculés dans la page d'après la fiche
 * Une seule sorte neuve : ranking (49 classement par préférence) [« a », « b »…] (les réponses écrites dans l'Éditeur).
 * Lecture (GET champs_e_place) : code Insee, altitude, lieu de naissance de la personne et distance — sans réseau ;
 * 🔒 en consultation, rien sur la naissance d'une personne vivante ou d'une fiche confidentielle.
 * Essais : tests/test-champs-plus-e.js
 */

require_once __DIR__ . '/champs_plus_liens.php'; // applink (reprise plus bas) ; require_once : chargés une seule fois
require_once __DIR__ . '/champs_plus_lieux.php'; // trip, address

const CPE_OLDMAPS = ['cassini', 'etatmajor', 'ign_scan50_1950', 'ign_ortho_1950'];
const CPE_APP_KINDS = ['place', 'label', 'mylist', 'search'];

function cpe_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
$cpe_on = static fn(array $f, array $keys): array => array_fill_keys(array_values(array_filter($keys, static fn($k) => !empty($f[$k]))), true);

/* ═════════ réglages des sortes qui existaient déjà ═════════ */
champs_plus_settings('date', static fn(array $f): array => $cpe_on($f, ['wday', 'season']));
champs_plus_settings('ageat', static fn(array $f): array => $cpe_on($f, ['lifeexp', 'vsreal']));
champs_plus_settings('certainty', static fn(array $f): array => $cpe_on($f, ['explain']));
champs_plus_settings('select', static fn(array $f): array => $cpe_on($f, ['cascade', 'prio']));
champs_plus_settings('address', static fn(array $f): array => $cpe_on($f, ['oldstreet']));
champs_plus_settings('trip', static fn(array $f): array => $cpe_on($f, ['multi']));
champs_plus_settings('stamps', static fn(array $f): array => $cpe_on($f, ['by', 'rev']));
champs_plus_settings('number', static function (array $f): array {
    $out = [];
    $u = champs_plus_txt($f['unit'] ?? '', 20); if ($u !== '') { $out['unit'] = $u; }
    $n = champs_plus_num($f['outOf'] ?? null); if ($n !== null && $n > 0 && $n <= 100000) { $out['outOf'] = $n == (int) $n ? (int) $n : $n; }
    return $out;
});
champs_plus_settings('place', static function (array $f) use ($cpe_on): array {
    $out = $cpe_on($f, ['insee', 'alt', 'bdist']);
    if (in_array($f['oldmap'] ?? '', CPE_OLDMAPS, true)) { $out['oldmap'] = $f['oldmap']; }
    return $out;
});
unset($cpe_on);

/* ═════════ 49 ⇅ Classement par préférence : la liste des réponses, dans l'ordre choisi ═════════ */
champs_plus_register('ranking', [
    'value' => static function (array $f, mixed $v): array {
        $out = [];
        foreach (array_slice(is_array($v) ? array_values($v) : [], 0, 60) as $x) {
            $t = champs_plus_txt($x, 80);
            if ($t !== '' && !in_array($t, $out, true)) { $out[] = $t; }
        }
        return $out;
    },
    'text' => static fn(array $f, mixed $v): string => implode(', ', array_map(static fn($x, $i) => ($i + 1) . '. ' . $x, is_array($v) ? array_values($v) : [], array_keys(is_array($v) ? array_values($v) : []))),
]);

/* ═════════ 63 🧭 Trajet : des étapes entre le départ et l'arrivée ═════════ */
if (isset($GLOBALS['LCNDA_CHAMPS_PLUS']['trip']) && empty($GLOBALS['LCNDA_CHAMPS_PLUS']['trip']['cpe'])) {
    $o = $GLOBALS['LCNDA_CHAMPS_PLUS']['trip'];
    $GLOBALS['LCNDA_CHAMPS_PLUS']['trip'] = ['cpe' => 1,
        'value' => static function (array $f, mixed $v, PDO $pdo) use ($o): array {
            $m = ($o['value'])($f, $v, $pdo);
            if (empty($f['multi'])) { return $m; }
            $vias = [];
            foreach (is_array($v) && is_array($v['vias'] ?? null) ? array_slice(array_values($v['vias']), 0, 10) : [] as $s) {
                if (!is_array($s)) { continue; }
                $p = cpx_place($pdo, $s['text'] ?? '', $s['lat'] ?? null, $s['lon'] ?? null);
                if ($p['text'] !== '') { $vias[] = $p; }
            }
            return $m + ['vias' => $vias];
        },
        'text' => static function (array $f, mixed $v) use ($o): string {
            if (!is_array($v) || empty($v['vias']) || !is_array($v['vias'])) { return (string) ($o['text'])($f, $v); }
            $pts = array_merge([$v['a'] ?? []], array_values($v['vias']), [$v['b'] ?? []]);
            $km = 0.0; $all = true;
            for ($i = 1; $i < count($pts); $i++) { $d = cpx_km($pts[$i - 1]['lat'] ?? null, $pts[$i - 1]['lon'] ?? null, $pts[$i]['lat'] ?? null, $pts[$i]['lon'] ?? null); if ($d === null) { $all = false; } else { $km += $d; } }
            return implode(' → ', array_map(static fn($p) => (string) ($p['text'] ?? '?'), $pts)) . ($all ? ' : ' . number_format($km, $km < 10 ? 1 : 0, ',', ' ') . ' km' : '');
        },
    ] + $o;
    unset($o);
}

/* ═════════ 68 🏠 Adresse : l'année (pour retrouver l'ancien nom de la rue) ═════════ */
if (isset($GLOBALS['LCNDA_CHAMPS_PLUS']['address']) && empty($GLOBALS['LCNDA_CHAMPS_PLUS']['address']['cpe'])) {
    $o = $GLOBALS['LCNDA_CHAMPS_PLUS']['address'];
    $GLOBALS['LCNDA_CHAMPS_PLUS']['address'] = ['cpe' => 1,
        'value' => static function (array $f, mixed $v, PDO $pdo) use ($o): array {
            $m = ($o['value'])($f, $v, $pdo);
            if (empty($f['oldstreet'])) { return $m; }
            $y = champs_plus_num(is_array($v) ? ($v['year'] ?? '') : ''); $y = $y === null || $y < 1000 || $y > 2100 ? '' : (int) $y;
            return $m + ['year' => $y];
        },
    ] + $o;
    unset($o);
}

/* ═════════ 37 + 129, 38 + 130 🕓 Dates de saisie : « saisi par », « relu par » (et quand) ═════════ */
if (isset($GLOBALS['LCNDA_CHAMPS_PLUS']['stamps']) && empty($GLOBALS['LCNDA_CHAMPS_PLUS']['stamps']['cpe'])) {
    $GLOBALS['LCNDA_CHAMPS_PLUS']['stamps'] = ['cpe' => 1, 'fillable' => true, // « saisi par », « relu par » se remplissent (les dates restent notées par l'app)
        'value' => static function (array $f, mixed $v): ?array {
            if (empty($f['by']) && empty($f['rev'])) { return null; }
            $o = is_array($v) ? $v : [];
            $out = array_filter(['by' => !empty($f['by']) ? champs_plus_txt($o['by'] ?? '', 80) : '', 'rev' => !empty($f['rev']) ? champs_plus_txt($o['rev'] ?? '', 80) : '',
                'revAt' => !empty($f['rev']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($o['revAt'] ?? '')) ? (string) $o['revAt'] : ''], static fn($x) => $x !== '');
            return $out ?: null;
        },
        'text' => static fn(array $f, mixed $v): string => is_array($v) ? implode(', ', array_filter([($v['by'] ?? '') !== '' ? 'saisi par ' . $v['by'] : '', ($v['rev'] ?? '') !== '' ? 'relu par ' . $v['rev'] . (($v['revAt'] ?? '') !== '' ? ' le ' . $v['revAt'] : '') : ''])) : '',
    ] + $GLOBALS['LCNDA_CHAMPS_PLUS']['stamps'];
}

/* ═════════ 22 🧭 Lien vers un élément de l'app : 4 sortes en plus et « à jour » (nombre, personnes, état) ═════════ */
/** le titre d'un élément d'une des sortes en plus ; null = introuvable */
function cpe_app_title(PDO $pdo, string $k, int $id): ?array
{
    $one = static function (string $sql) use ($pdo, $id): ?array { try { $s = $pdo->prepare($sql); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); return $r ?: null; } catch (Throwable $_) { return null; } };
    return match ($k) {
        'place' => ($r = $one('SELECT name FROM places WHERE id=?')) ? ['t' => cpl_title((string) $r['name'], 'Lieu sans nom'), 'ic' => '📍'] : null,
        'label' => ($r = $one('SELECT name FROM labels WHERE id=?')) ? ['t' => cpl_title((string) $r['name'], 'Étiquette sans nom'), 'ic' => '🏷'] : null,
        'mylist' => ($r = $one('SELECT name, icon FROM custom_lists WHERE id=?')) ? ['t' => cpl_title((string) $r['name'], 'Ma liste'), 'ic' => mb_substr(trim((string) $r['icon']), 0, 4) ?: '📋'] : null,
        'search' => ($r = $one('SELECT name FROM saved_searches WHERE id=?')) ? ['t' => cpl_title((string) $r['name'], 'Recherche sans nom'), 'ic' => '🔎'] : null,
        default => null,
    };
}
/** les personnes d'un élément (ids), pour le nombre et les premiers noms ; null = cette sorte n'en a pas */
function cpe_app_people(PDO $pdo, string $k, int $id): ?array
{
    $ids = static function (string $sql, array $p) use ($pdo): array { try { $s = $pdo->prepare($sql); $s->execute($p); return array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); } catch (Throwable $_) { return []; } };
    switch ($k) {
        case 'basket': return $ids("SELECT DISTINCT ref_id FROM cx_basket_items WHERE basket_id=? AND kind='person' AND ref_id>0 ORDER BY position, id", [$id]);
        case 'label': return $ids("SELECT entity_id FROM label_links WHERE label_id=? AND entity_type='person' ORDER BY id", [$id]);
        case 'mylist': return array_map(static fn($x) => (int) $x, $ids("SELECT CAST(substr(row_key, 3) AS INTEGER) FROM custom_list_rows WHERE list_id=? AND included=1 AND row_key LIKE 'p:%' ORDER BY rowid", [$id]));
        case 'search':
            try {
                $s = $pdo->prepare('SELECT criteria FROM saved_searches WHERE id=?'); $s->execute([$id]); $c = json_decode((string) $s->fetchColumn(), true);
                return function_exists('run_saved_search') && is_array($c) ? array_map('intval', run_saved_search($pdo, $c)) : [];
            } catch (Throwable $_) { return []; }
        case 'place': return $ids('SELECT DISTINCT e.person_id FROM events e WHERE e.place_id=? AND e.person_id IS NOT NULL ORDER BY e.year, e.id', [$id]);
    }
    return null;
}
/** « à jour » : nombre, premiers noms (🔒 jamais un vivant ni une fiche confidentielle en consultation), état d'une enquête */
function cpe_app_live(PDO $pdo, string $k, int $id): array
{
    $out = [];
    if ($k === 'investigation') {
        try {
            $s = $pdo->prepare('SELECT status FROM investigations WHERE id=?'); $s->execute([$id]); $st = (string) $s->fetchColumn();
            $out['st'] = ['open' => 'en cours', 'closed' => 'terminée', 'paused' => 'en pause', 'resolved' => 'résolue'][$st] ?? ($st !== '' ? $st : '');
            $c = $pdo->prepare("SELECT count(*), SUM(CASE WHEN status='todo' THEN 1 ELSE 0 END) FROM investigation_items WHERE investigation_id=?"); $c->execute([$id]);
            [$n, $todo] = $c->fetch(PDO::FETCH_NUM) ?: [0, 0]; $out['leads'] = (int) $n; $out['todo'] = (int) $todo;
        } catch (Throwable $_) {}
        return $out;
    }
    $ids = cpe_app_people($pdo, $k, $id);
    if ($ids === null) { return $out; }
    $ids = array_values(array_unique(array_filter($ids, static fn($x) => $x > 0)));
    $out['cnt'] = count($ids);
    $names = [];
    foreach (array_slice($ids, 0, 8) as $pid) { $p = cpl_person($pdo, $pid); if (!empty($p['gone'])) { continue; } $names[] = !empty($p['hid']) ? ['id' => 0, 'n' => $p['n'], 'hid' => 1] : ['id' => $p['id'], 'n' => $p['n'], 'y' => $p['y'] ?? '']; }
    $out['who'] = $names;
    return $out;
}
if (isset($GLOBALS['LCNDA_CHAMPS_PLUS']['applink']) && empty($GLOBALS['LCNDA_CHAMPS_PLUS']['applink']['cpe'])) {
    $o = $GLOBALS['LCNDA_CHAMPS_PLUS']['applink'];
    $GLOBALS['LCNDA_CHAMPS_PLUS']['applink'] = ['cpe' => 1,
        'field' => static fn(array $f): array => ['kinds' => in_array($f['kinds'] ?? '', array_merge(CPL_APP_KINDS, CPE_APP_KINDS), true) ? $f['kinds'] : 'all'] + (!empty($f['live']) ? ['live' => true] : []),
        'value' => static function (array $f, mixed $v, PDO $pdo) use ($o): array {
            $k = is_array($v) ? (string) ($v['k'] ?? '') : ''; $id = (int) (is_array($v) ? ($v['id'] ?? 0) : 0);
            if (!in_array($k, CPE_APP_KINDS, true)) { return ($o['value'])(['kinds' => in_array($f['kinds'] ?? '', CPE_APP_KINDS, true) ? '-' : ($f['kinds'] ?? 'all')] + $f, $v, $pdo); }
            $only = (string) ($f['kinds'] ?? 'all');
            return $id > 0 && ($only === 'all' || $only === '' || $only === $k) && cpe_app_title($pdo, $k, $id) ? ['k' => $k, 'id' => $id] : ['k' => '', 'id' => ''];
        },
        'load' => static function (array $f, mixed $v, PDO $pdo) use ($o): ?array {
            $k = is_array($v) ? (string) ($v['k'] ?? '') : ''; $id = (int) (is_array($v) ? ($v['id'] ?? 0) : 0);
            if (in_array($k, CPE_APP_KINDS, true)) {
                if ($id <= 0) { return null; }
                $t = cpe_app_title($pdo, $k, $id);
                $r = $t ? ['k' => $k, 'id' => $id] + $t : ['k' => $k, 'id' => 0, 'n' => cpe_kiosk() ? 'Élément caché' : 'Élément supprimé'] + (cpe_kiosk() ? ['hid' => 1] : ['gone' => 1]);
            } else {
                $r = ($o['load'])($f, $v, $pdo);
            }
            if (is_array($r) && !empty($f['live']) && (int) ($r['id'] ?? 0) > 0) { $r += cpe_app_live($pdo, (string) $r['k'], (int) $r['id']); }
            return $r;
        },
        'text' => static function (array $f, mixed $v) use ($o): string {
            $t = (string) ($o['text'])($f, $v);
            if (!is_array($v) || $t === '') { return $t; }
            $more = array_filter([isset($v['st']) && $v['st'] !== '' ? $v['st'] : '', isset($v['cnt']) ? $v['cnt'] . ' ' . ((int) $v['cnt'] > 1 ? 'personnes' : 'personne') : '']);
            return $t . ($more ? ' (' . implode(', ', $more) . ')' : '');
        },
    ] + $o;
    unset($o);
}

/* ═════════ GET champs_e_place : ce que l'app sait d'un lieu (sans réseau) ═════════ */
/** le code Insee d'une commune : un lieu de la base du même nom (le plus proche), sinon les contours des communes (si installés) */
function cpe_insee(PDO $pdo, string $name, ?float $lat, ?float $lon): string
{
    $name = trim((string) preg_split('/\s*[,(;]\s*/u', $name)[0]);
    if ($name === '') { return ''; }
    $near = static function (array $rows) use ($lat, $lon): ?array {
        if (!$rows) { return null; }
        $d = static fn(array $r): float => $lat === null || !is_numeric($r['la']) ? 0.0 : (((float) $r['la'] - $lat) ** 2 + ((float) $r['lo'] - $lon) ** 2);
        usort($rows, static fn($a, $b) => $d($a) <=> $d($b));
        return $rows[0];
    };
    try {
        $s = $pdo->prepare("SELECT admin4_code AS code, latitude AS la, longitude AS lo FROM places WHERE name=? COLLATE NOCASE AND admin4_code GLOB '[0-9][0-9AB][0-9][0-9][0-9]' LIMIT 20");
        $s->execute([$name]); $r = $near($s->fetchAll(PDO::FETCH_ASSOC)); if ($r) { return (string) $r['code']; }
    } catch (Throwable $_) {}
    try {
        $s = $pdo->prepare('SELECT insee_code AS code, centroid_lat AS la, centroid_lon AS lo FROM commune_contours WHERE name=? COLLATE NOCASE LIMIT 20');
        $s->execute([$name]); $r = $near($s->fetchAll(PDO::FETCH_ASSOC)); if ($r) { return (string) $r['code']; }
    } catch (Throwable $_) {}
    return '';
}
/** GET champs_e_place&text=&lat=&lon=&pid= → {insee, alt, birth: {text, lat, lon, km}} */
function champs_e_place(PDO $pdo, array $q): array
{
    $c = static fn($v, float $max) => is_numeric($v) && abs((float) $v) <= $max ? (float) $v : null;
    $lat = $c($q['lat'] ?? null, 90); $lon = $c($q['lon'] ?? null, 180); if ($lat === null || $lon === null) { $lat = $lon = null; }
    $text = champs_plus_txt($q['text'] ?? '', 200);
    $out = ['insee' => '', 'alt' => null, 'birth' => null];
    if (!empty($q['insee'])) { $out['insee'] = cpe_insee($pdo, $text, $lat, $lon); }
    if (!empty($q['alt']) && $lat !== null) {
        try { if (!function_exists('meteo_altitude')) { require_once __DIR__ . '/meteo.php'; } $a = meteo_altitude($lat, $lon); $out['alt'] = $a === null ? null : (int) round($a); }
        catch (Throwable $_) { $out['alt'] = null; }
    }
    $pid = safe_int($q['pid'] ?? 0);
    if (!empty($q['bdist']) && $pid > 0) {
        if (!function_exists('enqb_person')) { require_once __DIR__ . '/enquete_blocs.php'; }
        $p = enqb_person($pdo, $pid);
        if ($p && !(cpe_kiosk() && ($p['private'] || $p['living']))) {
            $s = $pdo->prepare("SELECT pl.name, pl.latitude, pl.longitude FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
                WHERE e.person_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM') ORDER BY CASE t.gedcom_tag WHEN 'BIRT' THEN 0 ELSE 1 END, e.id LIMIT 1");
            $s->execute([$pid]); $b = $s->fetch(PDO::FETCH_ASSOC);
            if ($b && trim((string) $b['name']) !== '') {
                $bl = is_numeric($b['latitude']) ? (float) $b['latitude'] : null; $bo = is_numeric($b['longitude']) ? (float) $b['longitude'] : null;
                $km = cpx_km($lat, $lon, $bl, $bo);
                $out['birth'] = ['text' => (string) $b['name'], 'km' => $km === null ? null : round($km, 1)];
            }
        }
    }
    return $out;
}
