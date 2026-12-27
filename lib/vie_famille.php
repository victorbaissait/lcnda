<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🏡 Vie de famille (maquette validée docs/design/grandes-idees.html, idées 8 à 15) : ce qui se garde.
 *  🎉 fêtes de famille (invités tirés de l'arbre, réponses, tâches, budget ; une cousinade renvoie au module 🎉 Cousinades, rien
 *     n'est doublé) · 🕯️ carnet de deuil (souvenirs, messages reçus ; jamais proposé tout seul) · 🤰 journal de grossesse
 *     (semaines, échographies, prénoms ; « Le bébé est né » crée la fiche par la saisie rapide d'une famille, pa_quick_family) ·
 *     📏 la toise (les mesures restent dans tresor_items, sorte « height », celle du trésor 📏 La toise : rien n'est doublé) ·
 *     🌱 semences et plantes transmises (qui l'a donnée à qui : l'arbre des boutures ; avec les 🌳 arbres plantés des Trésors).
 *  🏫 le mode classe, 📊 la famille en chiffres et 🎧 l'audio-guide n'ont rien à garder ici (calculés dans le navigateur).
 * Écrans : assets/js/heritage-vie-famille.js et heritage-vie-famille-b.js (calculs : app-vie-famille-core.js) ; style : assets/css/vie-famille.css ;
 * essai : tests/test-grandes-idees-b.js.
 *
 * GET  api.php?action=vie_famille&op=…        n'écrit jamais : sans table, des listes vides (db_table_exists).
 * POST api.php?action=vie_famille_write {op}   la table vf_items est créée ici, à la demande (pas de migration numérotée), dans une transaction.
 * Supprimer = « deleted=1 » ; « ↶ Annuler » (op restore) remet deleted=0. Le journal ne garde jamais le contenu (ni nom, ni texte).
 * 🔒 Tout parle de vivants ou de santé : rien en consultation ni pour un invité du réseau (kiosk_state), sauf les plantes (sans les
 *    vivants ni les noms tapés à la main) ; jamais dans les exports, le site, les colis (aucun d'eux ne lit vf_items) ; rien n'est
 *    envoyé sur Internet.
 */

const VF_KINDS = ['fete', 'fete_guest', 'fete_task', 'fete_budget', 'deuil', 'deuil_mem', 'deuil_msg', 'grossesse', 'gro_week', 'gro_echo', 'plante', 'plante_gift'];
const VF_TOP = ['fete' => ['fete_guest', 'fete_task', 'fete_budget'], 'deuil' => ['deuil_mem', 'deuil_msg'], 'grossesse' => ['gro_week', 'gro_echo'], 'plante' => ['plante_gift']];
const VF_FETE_TYPES = ['mariage', 'bapteme', 'anniversaire', 'cousinade', 'autre'];
const VF_REPLIES = ['', 'yes', 'maybe', 'no'];
const VF_PLANT_HOW = ['graines', 'bouture', 'plant', 'greffe', 'division', 'autre'];

function vf_schema(PDO $pdo): void
{
    static $done = null;
    if ($done === $pdo) { return; }
    $done = $pdo;
    $pdo->exec("CREATE TABLE IF NOT EXISTS vf_items (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, parent_id INTEGER NOT NULL DEFAULT 0, person_id INTEGER,
        d_iso TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_vf_items_kind ON vf_items(kind, parent_id, deleted)');
}

/* ───────────── petites aides ───────────── */
function vf_ro(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function vf_has(PDO $pdo, string $t): bool { return db_table_exists($pdo, $t); }
function vf_txt(mixed $v, int $max): string { return mb_substr(trim(str_replace("\0", '', (string) (is_scalar($v) ? $v : ''))), 0, $max); }
function vf_iso(mixed $v): string
{
    $t = trim((string) (is_scalar($v) ? $v : ''));
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $t, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { return $t; }
    if (preg_match('/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/', $t, $m) && checkdate((int) $m[2], (int) $m[1], (int) $m[3])) { return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]); }
    return '';
}
function vf_num(mixed $v, float $min, float $max): ?float
{
    if ($v === null || $v === '') { return null; }
    if (is_string($v)) { // « 1 200 », « 1.200,50 », « 200 € », « 18 kg » : comme num() de app-carnets-vie-core.js
        $v = preg_replace('/[\s\x{00A0}\x{202F}\x{2009}\'’]/u', '', $v) ?? ''; $c = strrpos($v, ','); $p = strrpos($v, '.');
        $v = $c !== false && $p !== false ? ($c > $p ? str_replace(['.', ','], ['', '.'], $v) : str_replace(',', '', $v)) : str_replace(',', '.', $v);
        $v = preg_match('/^([-+]?(?:\d+(?:\.\d*)?|\.\d+))\D*$/u', $v, $m) ? $m[1] : null;
    }
    $n = is_numeric($v) ? (float) $v : null;
    return $n !== null && is_finite($n) && $n >= $min && $n <= $max ? round($n, 2) : null;
}
/** un montant tapé : vide = 0 ; ce qui n'est pas un nombre permis est refusé, jamais changé en zéro */
function vf_amount(mixed $v): float
{
    $n = vf_num($v, 0, 10000000);
    if ($n === null && is_scalar($v) && trim((string) $v) !== '') { throw new RuntimeException('Écris un nombre (par exemple 12 ou 3,5).'); }
    return $n ?? 0.0;
}
function vf_ids(mixed $v, int $max = 50): array { return array_slice(array_values(array_unique(array_filter(array_map('intval', is_array($v) ? $v : [])))), 0, $max); }
function vf_person_ok(PDO $pdo, int $id): bool { if ($id <= 0) { return false; } $s = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $s->execute([$id]); $ok = (bool) $s->fetchColumn(); $s->closeCursor(); return $ok; }
function vf_place_ok(PDO $pdo, int $id): bool { if ($id <= 0) { return false; } $s = $pdo->prepare('SELECT 1 FROM places WHERE id=?'); $s->execute([$id]); $ok = (bool) $s->fetchColumn(); $s->closeCursor(); return $ok; }
function vf_months(mixed $v): array { return array_values(array_unique(array_filter(array_map('intval', is_array($v) ? array_slice($v, 0, 12) : []), static fn($m) => $m >= 1 && $m <= 12))); }
function vf_locked(): array { return ['locked' => true, 'items' => []]; }
function vf_out(array $r): array
{
    return ['id' => (int) $r['id'], 'kind' => (string) $r['kind'], 'parent_id' => (int) $r['parent_id'], 'person_id' => $r['person_id'] !== null ? (int) $r['person_id'] : null,
        'date' => (string) $r['d_iso'], 'title' => (string) $r['title'], 'data' => json_decode((string) $r['data_json'], true) ?: (object) [], 'updated_at' => (string) $r['updated_at']];
}
/** les personnes : nom, sexe, vivant, confidentiel, dates de naissance et de décès, premier mariage (aaaa-mm-jj ou année) */
function vf_people(PDO $pdo, array $ids): array
{
    $ids = vf_ids($ids, 2000); if (!$ids) { return []; }
    $in = implode(',', $ids); $out = [];
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    foreach ($pdo->query("SELECT id, first_name, last_name, gender, living_status" . ($hasPriv ? ', COALESCE(is_private,0) AS priv' : ', 0 AS priv') . " FROM persons WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $out[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => trim(preg_replace('/\s+/', ' ', $r['first_name'] . ' ' . $r['last_name'])), 'first' => trim((string) $r['first_name']), 'last' => trim((string) $r['last_name']),
            'gender' => (string) $r['gender'], 'living' => $r['living_status'] === 'living', 'priv' => (int) $r['priv'] === 1, 'birth' => '', 'death' => '', 'wedding' => ''];
    }
    $iso = static function (array $e): string { if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $e['sort_date'], $m) && (int) $m[2] > 0 && (int) $m[3] > 0) { return "$m[1]-$m[2]-$m[3]"; } return $e['year'] !== null ? (string) (int) $e['year'] : ''; };
    foreach ($pdo->query("SELECT e.person_id, e.sort_date, e.year, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ($in) AND t.gedcom_tag IN ('BIRT','DEAT') ORDER BY e.id")->fetchAll(PDO::FETCH_ASSOC) as $e) {
        $k = $e['gedcom_tag'] === 'BIRT' ? 'birth' : 'death'; $p = (int) $e['person_id']; if (isset($out[$p]) && $out[$p][$k] === '') { $out[$p][$k] = $iso($e); }
    }
    foreach ($pdo->query("SELECT f.partner1_id, f.partner2_id, e.sort_date, e.year FROM families f JOIN events e ON e.family_id=f.id JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='MARR' AND (f.partner1_id IN ($in) OR f.partner2_id IN ($in)) ORDER BY COALESCE(e.sort_date,''), e.id")->fetchAll(PDO::FETCH_ASSOC) as $e) {
        foreach ([(int) $e['partner1_id'], (int) $e['partner2_id']] as $p) { if (isset($out[$p]) && $out[$p]['wedding'] === '') { $out[$p]['wedding'] = $iso($e); } }
    }
    return $out;
}

/* ───────────── lecture (GET : n'écrit jamais) ───────────── */
function vf_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($action === 'vie_famille' && !$isWrite) { json_response(vf_get($pdo, $_GET)); }
        if ($action === 'vie_famille_write' && $isWrite) {
            $pdo->beginTransaction();
            try { $r = vf_write($pdo, $payload); $pdo->commit(); }
            catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
            json_response(['ok' => true, 'result' => $r]);
        }
        json_response(['error' => 'Demande inconnue.'], 400);
    } catch (Throwable $e) { json_response(['error' => $e->getMessage()], 422); }
}

function vf_get(PDO $pdo, array $get): array
{
    $op = (string) ($get['op'] ?? ''); $id = safe_int($get['id'] ?? 0);
    if ($op === 'plantes') { return vf_plants($pdo); }
    if (!in_array($op, ['list', 'item', 'toise', 'widget'], true)) { throw new RuntimeException('Demande inconnue.'); }
    if (vf_ro()) { return vf_locked(); } // 🔒 consultation, invité du réseau : rien de ces pages (vivants, santé, deuil)
    return match ($op) {
        'list' => vf_list($pdo, (string) ($get['kind'] ?? '')),
        'item' => vf_item($pdo, $id),
        'toise' => vf_toise($pdo),
        'widget' => vf_widget($pdo),
    };
}

function vf_rows(PDO $pdo, string $where, array $args): array
{
    if (!vf_has($pdo, 'vf_items')) { return []; }
    $s = $pdo->prepare("SELECT * FROM vf_items WHERE deleted=0 AND $where ORDER BY d_iso, id LIMIT 5000"); $s->execute($args);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return array_map('vf_out', $rows);
}

/** la liste d'une sorte (fête, deuil, grossesse), avec de quoi faire la carte de chacune */
function vf_list(PDO $pdo, string $kind): array
{
    if (!in_array($kind, ['fete', 'deuil', 'grossesse'], true)) { throw new RuntimeException('Sorte inconnue.'); }
    $items = vf_rows($pdo, 'kind=? AND parent_id=0', [$kind]);
    $kids = [];
    if ($items) { $in = implode(',', array_map(static fn($x) => (int) $x['id'], $items)); foreach (vf_rows($pdo, "parent_id IN ($in)", []) as $c) { $kids[$c['parent_id']][] = $c; } }
    $people = vf_people($pdo, array_values(array_filter(array_merge(array_map(static fn($x) => (int) $x['person_id'], $items), ...array_map(static fn($x) => vf_ids(((array) $x['data'])['honorees'] ?? (((array) $x['data'])['parents'] ?? [])), $items)))));
    foreach ($items as &$x) {
        $c = $kids[$x['id']] ?? [];
        if ($kind === 'fete') { $g = array_values(array_filter($c, static fn($k) => $k['kind'] === 'fete_guest')); $x['counts'] = ['guests' => count($g), 'yes' => count(array_filter($g, static fn($k) => (((array) $k['data'])['reply'] ?? '') === 'yes')), 'none' => count(array_filter($g, static fn($k) => (((array) $k['data'])['reply'] ?? '') === '')), 'tasks' => count(array_filter($c, static fn($k) => $k['kind'] === 'fete_task' && empty(((array) $k['data'])['done'])))]; }
        if ($kind === 'deuil') { $x['counts'] = ['mem' => count(array_filter($c, static fn($k) => $k['kind'] === 'deuil_mem')), 'msg' => count(array_filter($c, static fn($k) => $k['kind'] === 'deuil_msg'))]; }
        if ($kind === 'grossesse') { $x['counts'] = ['weeks' => count(array_filter($c, static fn($k) => $k['kind'] === 'gro_week')), 'echo' => count(array_filter($c, static fn($k) => $k['kind'] === 'gro_echo'))]; }
    }
    unset($x);
    return ['items' => $items, 'people' => (object) $people];
}

/** une fête, un deuil, une grossesse ou une plante, avec tout ce qui lui appartient */
function vf_item(PDO $pdo, int $id): array
{
    $top = vf_rows($pdo, 'id=? AND parent_id=0', [$id])[0] ?? null;
    if (!$top) { throw new RuntimeException('Introuvable (supprimé ?).'); }
    $kids = vf_rows($pdo, 'parent_id=?', [$id]);
    $d = (array) $top['data'];
    $ids = array_merge([(int) $top['person_id']], vf_ids($d['honorees'] ?? []), vf_ids($d['parents'] ?? []), [(int) ($d['born_id'] ?? 0)], array_map(static fn($k) => (int) $k['person_id'], $kids));
    foreach ($kids as $k) { $kd = (array) $k['data']; $ids[] = (int) ($kd['from_id'] ?? 0); $ids[] = (int) ($kd['to_id'] ?? 0); }
    $out = ['item' => $top, 'children' => $kids, 'people' => (object) vf_people($pdo, $ids)];
    if ($top['kind'] === 'fete' && !empty($d['cousinade_id']) && vf_has($pdo, 'cousinades')) { // 🎉 la cousinade reliée : son nom seulement (tout se fait dans 🎉 Cousinades)
        $s = $pdo->prepare('SELECT id, title FROM cousinades WHERE id=?'); $s->execute([(int) $d['cousinade_id']]); $c = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        $out['cousinade'] = $c ? ['id' => (int) $c['id'], 'title' => (string) $c['title']] : null;
    }
    return $out;
}

/** 📏 toutes les mesures (celles du trésor 📏 La toise comprises), les enfants mesurés et leurs parents */
function vf_toise(PDO $pdo): array
{
    $rows = [];
    if (vf_has($pdo, 'tresor_items')) {
        $s = $pdo->query("SELECT id, person_id, title, body, data_json, created_at FROM tresor_items WHERE kind='height' ORDER BY id LIMIT 5000");
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $d = json_decode((string) $r['data_json'], true) ?: []; $rows[] = ['id' => (int) $r['id'], 'person_id' => $r['person_id'] !== null ? (int) $r['person_id'] : null, 'child' => (string) ($d['child'] ?? $r['title']), 'date' => vf_iso($d['date'] ?? ''), 'cm' => vf_num($d['cm'] ?? null, 20, 250), 'kg' => vf_num($d['kg'] ?? null, 0.5, 250), 'note' => (string) $r['body']]; }
        $s->closeCursor();
    }
    $ids = array_values(array_unique(array_filter(array_map(static fn($r) => (int) $r['person_id'], $rows))));
    $parents = [];
    if ($ids) {
        $in = implode(',', $ids);
        foreach ($pdo->query("SELECT fc.child_id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $r) {
            foreach ([(int) $r['partner1_id'], (int) $r['partner2_id']] as $p) { if ($p) { $parents[(int) $r['child_id']][] = $p; } }
        }
    }
    $all = $ids; foreach ($parents as $l) { $all = array_merge($all, $l); }
    return ['items' => $rows, 'parents' => (object) array_map('array_values', array_map('array_unique', $parents)), 'people' => (object) vf_people($pdo, $all)];
}

/** 🌱 les plantes et leurs dons ; et les 🌳 arbres plantés pour les naissances (Trésors), relus sans rien changer */
function vf_plants(PDO $pdo): array
{
    $ro = vf_ro();
    $plants = vf_rows($pdo, "kind='plante' AND parent_id=0", []);
    $gifts = $plants ? vf_rows($pdo, "kind='plante_gift'", []) : [];
    $ids = []; foreach ($gifts as $g) { $d = (array) $g['data']; $ids[] = (int) ($d['from_id'] ?? 0); $ids[] = (int) ($d['to_id'] ?? 0); }
    foreach ($plants as $p) { $ids[] = (int) $p['person_id']; }
    $people = vf_people($pdo, $ids);
    if ($ro) { // en consultation : ni vivants, ni fiches confidentielles, ni noms tapés à la main
        $hide = static fn($id) => !$id || !isset($people[$id]) || $people[$id]['living'] || $people[$id]['priv'];
        foreach ($gifts as &$g) { $d = (array) $g['data']; foreach (['from', 'to'] as $k) { if ($hide((int) ($d[$k . '_id'] ?? 0))) { $d[$k . '_id'] = 0; } $d[$k . '_name'] = ''; } unset($d['note']); $g['data'] = $d; } unset($g);
        foreach ($plants as &$p) { if ($hide((int) $p['person_id'])) { $p['person_id'] = null; } } unset($p);
        $people = array_filter($people, static fn($x) => !$x['living'] && !$x['priv']);
    }
    $planted = [];
    if (!$ro && vf_has($pdo, 'tresor_items')) {
        foreach ($pdo->query("SELECT id, person_id, title, data_json FROM tresor_items WHERE kind='planted' ORDER BY id LIMIT 500")->fetchAll(PDO::FETCH_ASSOC) as $r) { $d = json_decode((string) $r['data_json'], true) ?: []; $planted[] = ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'species' => (string) ($d['species'] ?? $d['tree'] ?? ''), 'year' => (string) ($d['year'] ?? $d['date'] ?? '')]; }
    }
    return ['items' => $plants, 'gifts' => $gifts, 'people' => (object) $people, 'planted' => $planted, 'locked' => $ro];
}

/** 🏡 le widget du tableau de bord : la prochaine fête, la grossesse en cours, ce qu'on sème ce mois-ci, et (seulement si on l'a voulu,
 *  réglage du carnet) le nombre de jours avant une date difficile — sans nom. */
function vf_widget(PDO $pdo): array
{
    $today = date_ici('Y-m-d');
    $fetes = array_values(array_filter(vf_rows($pdo, "kind='fete' AND parent_id=0", []), static fn($x) => $x['date'] === '' || $x['date'] >= $today));
    $gro = array_values(array_filter(vf_rows($pdo, "kind='grossesse' AND parent_id=0", []), static fn($x) => empty(((array) $x['data'])['born_id'])));
    $plants = vf_rows($pdo, "kind='plante' AND parent_id=0", []);
    $deuils = array_values(array_filter(vf_rows($pdo, "kind='deuil' AND parent_id=0", []), static fn($x) => !empty(((array) $x['data'])['dash'])));
    $people = vf_people($pdo, array_map(static fn($x) => (int) $x['person_id'], $deuils));
    $mourn = array_map(static fn($x) => ['id' => $x['id'], 'death' => $people[(int) $x['person_id']]['death'] ?? '', 'birth' => $people[(int) $x['person_id']]['birth'] ?? '', 'wedding' => $people[(int) $x['person_id']]['wedding'] ?? ''], $deuils);
    return ['fetes' => array_slice($fetes, 0, 3), 'grossesses' => array_slice($gro, 0, 2), 'plants' => array_map(static fn($p) => ['id' => $p['id'], 'title' => $p['title'], 'sow' => ((array) $p['data'])['sow'] ?? []], $plants), 'mourn' => $mourn];
}

/* ───────────── écriture (POST) ───────────── */
function vf_write(PDO $pdo, array $d): array
{
    $op = (string) ($d['op'] ?? '');
    if (str_starts_with($op, 'toise_')) { return vf_toise_write($pdo, $op, $d); }
    vf_schema($pdo);
    return match ($op) {
        'save' => vf_save($pdo, $d),
        'delete' => vf_delete($pdo, $d, true),
        'restore' => vf_delete($pdo, $d, false),
        'born' => vf_born($pdo, $d),
        'born_undo' => vf_born_undo($pdo, $d),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}

/** une ligne propre selon sa sorte → [person_id, d_iso, title, data] */
function vf_clean(PDO $pdo, string $kind, array $d, ?array $old): array
{
    $in = is_array($d['data'] ?? null) ? $d['data'] : [];
    $pid = safe_int($d['person_id'] ?? 0); $pid = vf_person_ok($pdo, $pid) ? $pid : null;
    $date = vf_iso($d['date'] ?? ''); $title = vf_txt($d['title'] ?? '', 200);
    $txt = static fn($k, $n = 2000) => vf_txt($in[$k] ?? '', $n);
    $o = [];
    switch ($kind) {
        case 'fete':
            if ($title === '') { throw new RuntimeException('Donne un nom à la fête (ex. Les 80 ans de Jeanne).'); }
            $o = ['type' => in_array($in['type'] ?? '', VF_FETE_TYPES, true) ? $in['type'] : 'autre', 'place' => $txt('place', 300), 'honorees' => array_values(array_filter(vf_ids($in['honorees'] ?? [], 4), static fn($x) => vf_person_ok($pdo, $x))),
                'programme' => $txt('programme', 6000), 'accent' => preg_match('/^#[0-9a-f]{6}$/i', (string) ($in['accent'] ?? '')) ? (string) $in['accent'] : '#055dff', 'cousinade_id' => safe_int($in['cousinade_id'] ?? 0) ?: null, 'note' => $txt('note')];
            break;
        case 'fete_guest':
            $name = $txt('name', 160); if (!$pid && $name === '') { throw new RuntimeException('Choisis une personne de l’arbre ou écris un nom.'); }
            $o = ['name' => $pid ? '' : $name, 'reply' => in_array($in['reply'] ?? '', VF_REPLIES, true) ? $in['reply'] : '', 'count' => max(0, min(20, safe_int($in['count'] ?? 1, 1))), 'rel' => $txt('rel', 80), 'diet' => $txt('diet', 200), 'note' => $txt('note', 500)];
            break;
        case 'fete_task':
            if ($title === '') { throw new RuntimeException('Dis quelle tâche (ex. réserver la salle).'); }
            $o = ['who' => $txt('who', 80), 'done' => !empty($in['done'])];
            break;
        case 'fete_budget':
            if ($title === '') { throw new RuntimeException('Dis à quoi sert cette dépense (ex. traiteur).'); }
            $o = ['planned' => vf_amount($in['planned'] ?? null), 'spent' => vf_amount($in['spent'] ?? null), 'who' => $txt('who', 80)];
            break;
        case 'deuil':
            if (!$pid) { throw new RuntimeException('Choisis la personne disparue.'); }
            $o = ['dash' => !empty($in['dash']), 'holidays' => array_values(array_intersect(is_array($in['holidays'] ?? null) ? $in['holidays'] : ['newyear', 'mothers', 'fathers', 'yearend'], ['newyear', 'mothers', 'fathers', 'yearend'])),
                'extra' => array_values(array_filter(array_map(static fn($x) => is_array($x) && vf_iso($x['iso'] ?? '') !== '' ? ['iso' => vf_iso($x['iso']), 'label' => vf_txt($x['label'] ?? '', 120)] : null, is_array($in['extra'] ?? null) ? array_slice($in['extra'], 0, 30) : []))), 'note' => $txt('note')];
            break;
        case 'deuil_mem':
            if ($txt('text', 8000) === '') { throw new RuntimeException('Écris le souvenir.'); }
            $o = ['text' => $txt('text', 8000), 'by' => $txt('by', 120)];
            break;
        case 'deuil_msg':
            if ($txt('from', 160) === '' && $txt('text', 8000) === '') { throw new RuntimeException('Dis de qui vient le message.'); }
            $o = ['from' => $txt('from', 160), 'text' => $txt('text', 8000), 'how' => in_array($in['how'] ?? '', ['lettre', 'carte', 'message', 'fleurs', 'visite'], true) ? $in['how'] : 'message', 'answered' => !empty($in['answered'])];
            break;
        case 'grossesse':
            if ($title === '') { $title = 'Bébé à venir'; }
            $names = [];
            foreach (is_array($in['names'] ?? null) ? array_slice($in['names'], 0, 60) : [] as $n) { if (!is_array($n)) { continue; } $nn = vf_txt($n['n'] ?? '', 60); if ($nn !== '') { $names[] = ['n' => $nn, 'sex' => in_array($n['sex'] ?? '', ['f', 'm', ''], true) ? $n['sex'] : '', 'fav' => !empty($n['fav']), 'note' => vf_txt($n['note'] ?? '', 300)]; } }
            $o = ['lmp' => vf_iso($in['lmp'] ?? ''), 'due' => vf_iso($in['due'] ?? ''), 'parents' => array_values(array_filter(vf_ids($in['parents'] ?? [], 2), static fn($x) => vf_person_ok($pdo, $x))), 'names' => $names, 'note' => $txt('note'),
                'born_id' => $old ? (((array) $old['data'])['born_id'] ?? null) : null, 'born_undo' => $old ? (((array) $old['data'])['born_undo'] ?? null) : null];
            break;
        case 'gro_week':
            $o = ['sa' => max(0, min(45, safe_int($in['sa'] ?? 0))), 'note' => $txt('note', 6000)];
            break;
        case 'gro_echo':
            $img = (string) ($in['img'] ?? ($old ? (((array) $old['data'])['img'] ?? '') : ''));
            if ($img !== '' && (!preg_match('#^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$#', $img) || strlen($img) > 900000)) { throw new RuntimeException('Image refusée (JPEG, PNG ou WebP de moins de 600 Ko).'); }
            $o = ['img' => $img, 'sa' => max(0, min(45, safe_int($in['sa'] ?? 0))), 'note' => $txt('note', 3000)];
            break;
        case 'plante':
            if ($title === '') { throw new RuntimeException('Donne le nom de la plante (ex. Haricot de grand-mère).'); }
            $pl = safe_int($in['place_id'] ?? 0);
            $o = ['variety' => $txt('variety', 160), 'origin' => $txt('origin', 1000), 'place_id' => vf_place_ok($pdo, $pl) ? $pl : null, 'how' => in_array($in['how'] ?? '', VF_PLANT_HOW, true) ? $in['how'] : 'graines', 'sow' => vf_months($in['sow'] ?? []), 'harvest' => vf_months($in['harvest'] ?? []), 'note' => $txt('note', 4000)];
            break;
        case 'plante_gift':
            $f = safe_int($in['from_id'] ?? 0); $t = safe_int($in['to_id'] ?? 0);
            $o = ['from_id' => vf_person_ok($pdo, $f) ? $f : 0, 'from_name' => $txt('from_name', 160), 'to_id' => vf_person_ok($pdo, $t) ? $t : 0, 'to_name' => $txt('to_name', 160), 'how' => in_array($in['how'] ?? '', VF_PLANT_HOW, true) ? $in['how'] : 'bouture', 'parent' => safe_int($in['parent'] ?? 0) ?: null, 'note' => $txt('note', 1000)];
            if (!$o['to_id'] && $o['to_name'] === '') { throw new RuntimeException('Dis à qui la plante a été donnée.'); }
            break;
        default: throw new RuntimeException('Sorte inconnue.');
    }
    return [$pid, $date, $title, $o];
}

function vf_save(PDO $pdo, array $d): array
{
    $kind = (string) ($d['kind'] ?? ''); if (!in_array($kind, VF_KINDS, true)) { throw new RuntimeException('Sorte inconnue.'); }
    $id = safe_int($d['id'] ?? 0); $old = null;
    if ($id) { $old = vf_rows($pdo, 'id=? AND kind=?', [$id, $kind])[0] ?? null; if (!$old) { throw new RuntimeException('Introuvable (supprimé ?).'); } }
    $parent = 0;
    if (!isset(VF_TOP[$kind])) {
        $parent = $old ? (int) $old['parent_id'] : safe_int($d['parent_id'] ?? 0);
        $top = vf_rows($pdo, 'id=? AND parent_id=0', [$parent])[0] ?? null;
        $want = array_key_first(array_filter(VF_TOP, static fn($l) => in_array($kind, $l, true)));
        if (!$top || $top['kind'] !== $want) { throw new RuntimeException('Introuvable (supprimé ?).'); }
    }
    [$pid, $date, $title, $o] = vf_clean($pdo, $kind, $d, $old);
    $json = json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
    if ($id) { $pdo->prepare('UPDATE vf_items SET person_id=?, d_iso=?, title=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$pid, $date, $title, $json, $id]); }
    else { $pdo->prepare('INSERT INTO vf_items(kind, parent_id, person_id, d_iso, title, data_json) VALUES(?,?,?,?,?,?)')->execute([$kind, $parent, $pid, $date, $title, $json]); $id = (int) $pdo->lastInsertId(); }
    log_change($pdo, 'vf_' . $kind, $id, 'update', 'Vie de famille : une ligne enregistrée'); // ni nom ni texte au journal
    return ['id' => $id, 'kind' => $kind, 'before' => $old];
}

/** 🗑 supprimer (deleted=1) ou ↶ remettre (deleted=0) */
function vf_delete(PDO $pdo, array $d, bool $del): array
{
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('UPDATE vf_items SET deleted=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=?'); $s->execute([$del ? 1 : 0, $id, $del ? 0 : 1]);
    if (!$s->rowCount()) { throw new RuntimeException($del ? 'Déjà supprimé.' : 'Déjà remis.'); }
    log_change($pdo, 'vf_items', $id, 'update', $del ? 'Vie de famille : supprimé' : 'Vie de famille : remis');
    return ['id' => $id];
}

/** 👶 « Le bébé est né » : la fiche du bébé en un clic, reliée à ses parents (saisie rapide d'une famille, lib/people_audit.php) */
function vf_born(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $g = vf_rows($pdo, "id=? AND kind='grossesse'", [$id])[0] ?? null; if (!$g) { throw new RuntimeException('Introuvable (supprimé ?).'); }
    $data = (array) $g['data']; if (!empty($data['born_id']) && vf_person_ok($pdo, (int) $data['born_id'])) { throw new RuntimeException('La fiche du bébé existe déjà.'); }
    $first = vf_txt($d['first_name'] ?? '', 120); if ($first === '') { throw new RuntimeException('Donne le prénom du bébé.'); }
    require_once __DIR__ . '/people_audit.php';
    $parents = vf_people($pdo, vf_ids($data['parents'] ?? [], 2));
    $father = null; $mother = null;
    foreach ($parents as $p) { if ($p['gender'] === 'female' && !$mother) { $mother = ['id' => $p['id']]; } elseif (!$father) { $father = ['id' => $p['id']]; } elseif (!$mother) { $mother = ['id' => $p['id']]; } }
    if (!$father && !$mother) { throw new RuntimeException('Choisis d’abord au moins un parent dans le journal.'); }
    $last = vf_txt($d['last_name'] ?? '', 120); if ($last === '') { $last = (string) (($father ? $parents[$father['id']]['last'] : $parents[$mother['id']]['last']) ?? ''); }
    $gender = in_array($d['gender'] ?? '', ['male', 'female', 'unknown'], true) ? (string) $d['gender'] : 'unknown';
    $r = pa_quick_family($pdo, ['father' => $father, 'mother' => $mother, 'children' => [['first_name' => $first, 'last_name' => $last, 'gender' => $gender, 'living_status' => 'living', 'birth_date' => vf_txt($d['birth_date'] ?? '', 60), 'birth_place' => vf_txt($d['birth_place'] ?? '', 200)]]]);
    $child = (int) ($r['children'][0] ?? 0); if (!$child) { throw new RuntimeException('La fiche n’a pas pu être créée.'); }
    $data['born_id'] = $child; $data['born_undo'] = ['created' => $r['created'], 'events' => $r['events'], 'links' => $r['links']];
    $pdo->prepare('UPDATE vf_items SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id]);
    return ['person_id' => $child, 'undo' => $data['born_undo']];
}
function vf_born_undo(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $g = vf_rows($pdo, "id=? AND kind='grossesse'", [$id])[0] ?? null; if (!$g) { throw new RuntimeException('Introuvable (supprimé ?).'); }
    $data = (array) $g['data']; $u = is_array($data['born_undo'] ?? null) ? $data['born_undo'] : null; if (!$u) { throw new RuntimeException('Rien à annuler.'); }
    require_once __DIR__ . '/people_audit.php';
    pa_quick_family_undo($pdo, $u);
    $data['born_id'] = null; $data['born_undo'] = null;
    $pdo->prepare('UPDATE vf_items SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id]);
    return ['id' => $id];
}

/** 📏 une mesure de la toise : dans tresor_items (sorte « height »), comme le trésor 📏 La toise ; supprimer rend la ligne pour ↶ */
function vf_toise_write(PDO $pdo, string $op, array $d): array
{
    require_once __DIR__ . '/tresors.php';
    if ($op === 'toise_save') {
        $pid = safe_int($d['person_id'] ?? 0); $pid = vf_person_ok($pdo, $pid) ? $pid : 0;
        $child = vf_txt($d['child'] ?? '', 60);
        if ($pid && $child === '') { $p = vf_people($pdo, [$pid])[$pid] ?? null; $child = $p ? ($p['first'] !== '' ? $p['first'] : $p['name']) : ''; }
        if (!$pid && $child === '') { throw new RuntimeException('Choisis l’enfant (ou écris son prénom).'); }
        $date = vf_iso($d['date'] ?? ''); if ($date === '') { throw new RuntimeException('Donne la date de la mesure.'); }
        $cm = vf_num($d['cm'] ?? null, 20, 250); $kg = vf_num($d['kg'] ?? null, 0.5, 250);
        $odd = static fn($x, ?float $n): bool => $n === null && is_scalar($x) && trim((string) $x) !== ''; // « 1,12 » (des mètres), « grande » : on le dit, on ne le perd pas
        if (($cm === null && $kg === null) || $odd($d['cm'] ?? null, $cm) || $odd($d['kg'] ?? null, $kg)) { throw new RuntimeException('Donne la taille (en cm) ou le poids (en kg).'); }
        $id = safe_int($d['id'] ?? 0);
        if ($id) { $s = $pdo->prepare("SELECT 1 FROM tresor_items WHERE id=? AND kind='height'"); $s->execute([$id]); $ok = $s->fetchColumn(); $s->closeCursor(); if (!$ok) { throw new RuntimeException('Mesure introuvable.'); } }
        $r = tresor_save($pdo, ['id' => $id, 'kind' => 'height', 'person_id' => $pid, 'title' => $child, 'body' => vf_txt($d['note'] ?? '', 80), 'data' => array_filter(['child' => $child, 'date' => $date, 'cm' => $cm, 'kg' => $kg], static fn($v) => $v !== null)]);
        log_change($pdo, 'tresor', (int) $r['id'], 'update', 'La toise : une mesure'); // ni prénom ni taille au journal
        return ['id' => (int) $r['id']];
    }
    if ($op === 'toise_delete') {
        $id = safe_int($d['id'] ?? 0); if (!vf_has($pdo, 'tresor_items')) { throw new RuntimeException('Mesure introuvable.'); }
        $s = $pdo->prepare("SELECT kind, person_id, title, body, data_json FROM tresor_items WHERE id=? AND kind='height'"); $s->execute([$id]); $row = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if (!$row) { throw new RuntimeException('Mesure introuvable.'); }
        $pdo->prepare('DELETE FROM tresor_items WHERE id=?')->execute([$id]);
        log_change($pdo, 'tresor', $id, 'delete', 'La toise : une mesure supprimée');
        return ['id' => $id, 'row' => ['person_id' => $row['person_id'] !== null ? (int) $row['person_id'] : 0, 'title' => (string) $row['title'], 'body' => (string) $row['body'], 'data' => json_decode((string) $row['data_json'], true) ?: []]];
    }
    if ($op === 'toise_restore') {
        $row = is_array($d['row'] ?? null) ? $d['row'] : []; $dd = is_array($row['data'] ?? null) ? $row['data'] : [];
        return vf_toise_write($pdo, 'toise_save', ['person_id' => $row['person_id'] ?? 0, 'child' => $dd['child'] ?? ($row['title'] ?? ''), 'date' => $dd['date'] ?? '', 'cm' => $dd['cm'] ?? null, 'kg' => $dd['kg'] ?? null, 'note' => $row['body'] ?? '']);
    }
    throw new RuntimeException('Demande inconnue.');
}
