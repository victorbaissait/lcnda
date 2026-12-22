<?php
declare(strict_types=1);

/**
 * 🎉 Cousinade, outils en plus (v4b) — onglet « 🗂 Organisation » (assets/js/heritage-cousinade-v4b.js) :
 *   💶 98 budget (recettes, dépenses, part par foyer) · 🕘 99 programme de la journée · ✅ 100 tâches (qui fait quoi) ·
 *   🗳 101 sondage de date (une voix par foyer) · 🚗 102 covoiturage et 🛏 hébergement · 🗺 103 carte des invités ·
 *   💭 104 questionnaire souvenirs (questions et réponses) · 📖 105 livret (fait dans le navigateur, à partir de tout cela).
 *   GET  api.php?action=cousinade_v4b&op=plan&id=…   → {items: [{id, kind, position, data}]}
 *   GET  api.php?action=cousinade_v4b&op=geo&id=…    → {points: [{guest_id, lat, lon, city}], venue}  (villes seulement, jamais la rue)
 *   POST api.php?action=cousinade_v4b_write {op: item_save | item_delete | items_order}
 * Une seule table (cousinade_plan, créée par cousinade_v4b_ensure, sans migration numérotée) : une ligne par élément, ses
 * champs dans data_json (clés connues seulement, textes bornés). Supprimer = ligne gardée un jour (project_undo_keep, ↶ Annuler).
 * Confidentialité : comme lib/cousinade.php — rien en mode consultation ni pour un appareil invité (adresses de vivants) ;
 * la carte est placée HORS LIGNE (lieux déjà placés de la base, puis villes livrées avec l'app) : rien n'est demandé à Internet.
 */

require_once __DIR__ . '/cousinade.php';

const COUS4B_KINDS = ['budget', 'prog', 'task', 'poll', 'ride', 'lodge', 'mq', 'memory'];
const COUS4B_MAX_ITEMS = 2000;

function cousinade_v4b_ensure(PDO $pdo): void
{
    if (!cous_ready($pdo)) { cousinade_schema($pdo); }
    $pdo->exec("CREATE TABLE IF NOT EXISTS cousinade_plan (id INTEGER PRIMARY KEY AUTOINCREMENT, cousinade_id INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0, data_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_cous_plan_c ON cousinade_plan(cousinade_id, kind)');
}

function cous4b_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** un texte court, sans caractères de contrôle (les retours à la ligne gardés si $lines) */
function cous4b_text(mixed $v, int $max, bool $lines = false): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = (string) preg_replace($lines ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u' : '/[\x00-\x1F\x7F]/u', $lines ? '' : ' ', $s);
    return mb_substr(trim($s), 0, $max);
}
function cous4b_num(mixed $v, float $min, float $max): float
{
    $f = is_numeric($v) ? (float) $v : (is_string($v) ? (float) str_replace([',', ' ', ' '], ['.', '', ''], $v) : 0.0);
    return is_finite($f) ? max($min, min($max, round($f, 2))) : 0.0;
}
/** des numéros d'invités de CE projet seulement */
function cous4b_guest_ids(mixed $v, array $valid, int $max = 60): array
{
    $out = [];
    foreach (is_array($v) ? array_slice($v, 0, 400) : [] as $x) { $id = safe_int($x); if ($id > 0 && isset($valid[$id]) && !in_array($id, $out, true)) { $out[] = $id; } if (count($out) >= $max) { break; } }
    return $out;
}

/** les champs gardés de chaque sorte d'élément (rien d'autre n'entre) */
function cous4b_clean(string $kind, array $d, array $guests): array
{
    $gid = static fn($v) => (($x = safe_int($v)) > 0 && isset($guests[$x])) ? $x : 0;
    switch ($kind) {
        case 'budget':
            return ['label' => cous4b_text($d['label'] ?? '', 160), 'dir' => ($d['dir'] ?? '') === 'in' ? 'in' : 'out', 'amount' => cous4b_num($d['amount'] ?? 0, 0, 1e7),
                'cat' => cous4b_text($d['cat'] ?? '', 60), 'who' => cous4b_text($d['who'] ?? '', 120), 'paid' => !empty($d['paid'])];
        case 'prog':
            $tm = static fn($v) => preg_match('/^([01]?\d|2[0-3])[:h]([0-5]\d)$/', trim((string) (is_scalar($v) ? $v : '')), $m) ? sprintf('%02d:%02d', (int) $m[1], (int) $m[2]) : '';
            return ['time' => $tm($d['time'] ?? ''), 'end' => $tm($d['end'] ?? ''), 'title' => cous4b_text($d['title'] ?? '', 160), 'place' => cous4b_text($d['place'] ?? '', 160), 'note' => cous4b_text($d['note'] ?? '', 600, true), 'day' => max(1, min(9, safe_int($d['day'] ?? 1) ?: 1))];
        case 'task':
            return ['title' => cous4b_text($d['title'] ?? '', 200), 'guest' => $gid($d['guest'] ?? 0), 'who' => cous4b_text($d['who'] ?? '', 120), 'due' => cous4b_text($d['due'] ?? '', 40), 'done' => !empty($d['done']), 'note' => cous4b_text($d['note'] ?? '', 600, true)];
        case 'poll':
            $votes = [];
            foreach (is_array($d['votes'] ?? null) ? array_slice($d['votes'], 0, 1500, true) : [] as $k => $v) {
                // la clé d'un foyer : « f12 », « h3 »… ou le nom tapé à la main (onglet Invités : accents et espaces compris, 60 caractères au plus)
                $k = (string) $k;
                if ($k !== '' && mb_check_encoding($k, 'UTF-8') && mb_strlen($k) <= 64 && !preg_match('/[\x00-\x1F\x7F]/', $k) && in_array($v, ['y', 'm', 'n'], true)) { $votes[$k] = $v; }
            }
            return ['label' => cous4b_text($d['label'] ?? '', 120), 'note' => cous4b_text($d['note'] ?? '', 300), 'votes' => (object) $votes];
        case 'ride':
            return ['driver' => $gid($d['driver'] ?? 0), 'from' => cous4b_text($d['from'] ?? '', 160), 'seats' => (int) cous4b_num($d['seats'] ?? 3, 0, 60), 'when' => cous4b_text($d['when'] ?? '', 80),
                'passengers' => cous4b_guest_ids($d['passengers'] ?? [], $guests), 'note' => cous4b_text($d['note'] ?? '', 600, true)];
        case 'lodge':
            return ['host' => $gid($d['host'] ?? 0), 'label' => cous4b_text($d['label'] ?? '', 160), 'beds' => (int) cous4b_num($d['beds'] ?? 2, 0, 500), 'nights' => cous4b_text($d['nights'] ?? '', 80),
                'guests' => cous4b_guest_ids($d['guests'] ?? [], $guests, 200), 'note' => cous4b_text($d['note'] ?? '', 600, true)];
        case 'mq':
            return ['text' => cous4b_text($d['text'] ?? '', 300)];
        case 'memory':
            return ['guest' => $gid($d['guest'] ?? 0), 'who' => cous4b_text($d['who'] ?? '', 120), 'q' => safe_int($d['q'] ?? 0), 'question' => cous4b_text($d['question'] ?? '', 300),
                'answer' => cous4b_text($d['answer'] ?? '', 6000, true), 'book' => !array_key_exists('book', $d) || !empty($d['book'])];
    }
    throw new LcndaBadInput('Sorte inconnue.');
}

/** les invités du projet (numéro → vrai) ; une fiche devenue confidentielle n'en fait plus partie */
function cous4b_guests(PDO $pdo, int $cid): array
{
    $s = $pdo->prepare('SELECT id, person_id FROM cousinade_guests WHERE cousinade_id=? AND deleted_at IS NULL'); $s->execute([$cid]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    $info = cous_people($pdo, array_filter(array_map(static fn($r) => (int) $r['person_id'], $rows)));
    $out = [];
    foreach ($rows as $r) { $pid = (int) $r['person_id']; if ($pid && (!isset($info[$pid]) || $info[$pid]['priv'])) { continue; } $out[(int) $r['id']] = true; }
    return $out;
}

function cous4b_items(PDO $pdo, int $cid): array
{
    cous_row($pdo, $cid);
    $s = $pdo->prepare('SELECT id, kind, position, data_json, updated_at FROM cousinade_plan WHERE cousinade_id=? ORDER BY kind, position, id'); $s->execute([$cid]);
    $valid = cous4b_guests($pdo, $cid);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $d = json_decode((string) $r['data_json'], true); if (!is_array($d)) { $d = []; }
        // un invité retiré (ou devenu confidentiel) n'apparaît plus nulle part
        foreach (['guest', 'driver', 'host'] as $k) { if (isset($d[$k]) && $d[$k] && !isset($valid[(int) $d[$k]])) { $d[$k] = 0; } }
        foreach (['passengers', 'guests'] as $k) { if (isset($d[$k]) && is_array($d[$k])) { $d[$k] = array_values(array_filter($d[$k], static fn($x) => isset($valid[(int) $x]))); } }
        if (isset($d['votes']) && is_array($d['votes']) && !$d['votes']) { $d['votes'] = new stdClass(); }
        $out[] = ['id' => (int) $r['id'], 'kind' => (string) $r['kind'], 'position' => (int) $r['position'], 'data' => $d, 'updated_at' => (string) $r['updated_at']];
    }
    return ['items' => $out];
}

function cous4b_item_save(PDO $pdo, array $p): array
{
    $cid = safe_int($p['cousinade_id'] ?? 0); cous_row($pdo, $cid);
    $kind = (string) ($p['kind'] ?? '');
    if (!in_array($kind, COUS4B_KINDS, true)) { throw new LcndaBadInput('Sorte inconnue.'); }
    $data = cous4b_clean($kind, is_array($p['data'] ?? null) ? $p['data'] : [], cous4b_guests($pdo, $cid));
    $json = json_encode($data, JSON_UNESCAPED_UNICODE);
    if ($json === false || strlen($json) > 40000) { throw new LcndaBadInput('Trop long.'); }
    $id = safe_int($p['id'] ?? 0);
    if ($id) {
        $s = $pdo->prepare('SELECT kind, data_json FROM cousinade_plan WHERE id=? AND cousinade_id=?'); $s->execute([$id, $cid]); $old = $s->fetch(PDO::FETCH_ASSOC);
        if (!$old || $old['kind'] !== $kind) { throw new LcndaBadInput('Élément introuvable.'); }
        $pdo->prepare('UPDATE cousinade_plan SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$json, $id]);
        cous_touch($pdo, $cid);
        return ['id' => $id, 'data' => $data, 'prev' => json_decode((string) $old['data_json'], true) ?: []];
    }
    $n = $pdo->prepare('SELECT count(*), COALESCE(MAX(position), 0) FROM cousinade_plan WHERE cousinade_id=?'); $n->execute([$cid]); [$count, $pos] = $n->fetch(PDO::FETCH_NUM);
    if ((int) $count >= COUS4B_MAX_ITEMS) { throw new LcndaBadInput('Trop d’éléments dans cette cousinade.'); }
    $pdo->prepare('INSERT INTO cousinade_plan(cousinade_id, kind, position, data_json) VALUES(?,?,?,?)')->execute([$cid, $kind, (int) $pos + 1, $json]);
    $id = (int) $pdo->lastInsertId();
    cous_touch($pdo, $cid);
    return ['id' => $id, 'data' => $data, 'created' => true];
}

/** supprimer : la ligne est gardée un jour (« ↶ Annuler » : POST restore_project {undo}) */
function cous4b_item_delete(PDO $pdo, array $p): array
{
    $cid = safe_int($p['cousinade_id'] ?? 0); cous_row($pdo, $cid);
    $ids = array_slice(array_values(array_unique(array_filter(array_map('safe_int', is_array($p['ids'] ?? null) ? $p['ids'] : [$p['id'] ?? 0])))), 0, 500);
    if (!$ids) { throw new LcndaBadInput('Rien à supprimer.'); }
    require_once __DIR__ . '/projets_annuler.php';
    $tokens = [];
    $chk = $pdo->prepare('SELECT 1 FROM cousinade_plan WHERE id=? AND cousinade_id=?');
    foreach ($ids as $id) {
        $chk->execute([$id, $cid]); if (!$chk->fetchColumn()) { continue; }
        $tokens[] = project_undo_keep($pdo, 'cousinade_plan', $id);
        $pdo->prepare('DELETE FROM cousinade_plan WHERE id=?')->execute([$id]);
    }
    cous_touch($pdo, $cid);
    return ['count' => count($tokens), 'undo' => array_values(array_filter($tokens))];
}

/** l'ordre des éléments d'une sorte (programme, tâches, questions) */
function cous4b_items_order(PDO $pdo, array $p): array
{
    $cid = safe_int($p['cousinade_id'] ?? 0); cous_row($pdo, $cid);
    $ids = array_slice(array_map('safe_int', is_array($p['ids'] ?? null) ? $p['ids'] : []), 0, COUS4B_MAX_ITEMS);
    $u = $pdo->prepare('UPDATE cousinade_plan SET position=? WHERE id=? AND cousinade_id=?');
    foreach ($ids as $i => $id) { $u->execute([$i + 1, $id, $cid]); }
    return ['count' => count($ids)];
}

/**
 * 🗺 la carte des invités : la VILLE de chaque invité (jamais la rue), placée hors ligne — d'abord un lieu déjà placé de la base
 * du même nom, puis les villes livrées avec l'app (lib/reference.php) ; le lieu de la cousinade aussi.
 */
function cous4b_geo(PDO $pdo, int $cid): array
{
    $c = cous_row($pdo, $cid);
    $s = $pdo->prepare('SELECT id, person_id, city, country, postal_code FROM cousinade_guests WHERE cousinade_id=? AND deleted_at IS NULL AND invited=1'); $s->execute([$cid]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC);
    $valid = cous4b_guests($pdo, $cid);
    $memo = [];
    $placeQ = $pdo->prepare("SELECT latitude, longitude FROM places WHERE lower(trim(name))=lower(trim(?)) AND latitude IS NOT NULL AND longitude IS NOT NULL ORDER BY (lower(COALESCE(country,''))=lower(?)) DESC, id LIMIT 1");
    $world = is_file(__DIR__ . '/reference.php');
    if ($world && !function_exists('world_place_exact')) { require_once __DIR__ . '/reference.php'; }
    $find = static function (string $city, string $country) use (&$memo, $placeQ, $world): ?array {
        $city = trim((string) preg_replace('/\s*\(.*\)$/u', '', $city)); if ($city === '') { return null; }
        $k = mb_strtolower($city . '|' . $country); if (array_key_exists($k, $memo)) { return $memo[$k]; }
        $placeQ->execute([$city, $country === '' ? 'france' : $country]); $r = $placeQ->fetch(PDO::FETCH_NUM);
        if ($r) { return $memo[$k] = ['lat' => round((float) $r[0], 4), 'lon' => round((float) $r[1], 4)]; }
        if ($world && function_exists('world_place_exact')) {
            try { $w = world_place_exact($city, $country !== '' ? $country : 'France'); } catch (Throwable $_) { $w = null; }
            if ($w && isset($w['latitude'])) { return $memo[$k] = ['lat' => round((float) $w['latitude'], 4), 'lon' => round((float) $w['longitude'], 4)]; }
        }
        return $memo[$k] = null;
    };
    $points = []; $missing = 0;
    foreach ($rows as $r) {
        if (!isset($valid[(int) $r['id']])) { continue; }
        $city = trim((string) $r['city']); if ($city === '') { $missing++; continue; }
        $g = $find($city, trim((string) $r['country']));
        if (!$g) { $missing++; continue; }
        $points[] = ['guest_id' => (int) $r['id'], 'lat' => $g['lat'], 'lon' => $g['lon'], 'city' => mb_strtoupper($city)];
    }
    $venue = null;
    if ((int) ($c['place_id'] ?? 0) > 0) {
        $v = $pdo->prepare('SELECT latitude, longitude, name FROM places WHERE id=? AND latitude IS NOT NULL'); $v->execute([(int) $c['place_id']]);
        if ($x = $v->fetch(PDO::FETCH_ASSOC)) { $venue = ['lat' => round((float) $x['latitude'], 4), 'lon' => round((float) $x['longitude'], 4), 'name' => (string) $x['name']]; }
    }
    if (!$venue && trim((string) $c['place_text']) !== '') {
        $first = trim(explode(',', (string) $c['place_text'])[0]);
        if ($g = $find($first, '')) { $venue = $g + ['name' => $first]; }
    }
    return ['points' => $points, 'missing' => $missing, 'venue' => $venue];
}

function cousinade_v4b_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (cous4b_kiosk()) { json_response(['error' => 'Mode consultation : les cousinades (adresses des vivants) ne se montrent pas.'], 403); }
        if ($isWrite) { cousinade_v4b_ensure($pdo); }
        elseif (cous_ready($pdo) && db_table_exists($pdo, 'cousinade_plan')) { cousinade_v4b_ensure($pdo); } // (rien à créer : déjà là)
        elseif ($action === 'cousinade_v4b') { // 🔒 une lecture ne crée rien : sans cousinade, rien à lire ; sans plan, un plan vide
            if (!cous_ready($pdo)) { throw new LcndaBadInput('Cousinade introuvable.'); }
            if ((string) ($_GET['op'] ?? '') === 'plan') { cous_row($pdo, safe_int($_GET['id'] ?? 0)); json_response(['items' => []]); }
        }
        if (!$isWrite && $action === 'cousinade_v4b') {
            $id = safe_int($_GET['id'] ?? 0);
            json_response(match ((string) ($_GET['op'] ?? '')) {
                'plan' => cous4b_items($pdo, $id),
                'geo' => cous4b_geo($pdo, $id),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        if ($isWrite && $action === 'cousinade_v4b_write') {
            json_response(['result' => match ((string) ($payload['op'] ?? '')) {
                'item_save' => cous4b_item_save($pdo, $payload),
                'item_delete' => cous4b_item_delete($pdo, $payload),
                'items_order' => cous4b_items_order($pdo, $payload),
                default => throw new LcndaBadInput('Demande inconnue.'),
            }]);
        }
        json_response(['error' => 'Demande inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 400);
    }
}
