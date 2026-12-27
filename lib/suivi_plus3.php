<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🐾 Animaux, la suite (maquette validée docs/design/animaux-suite.html, 19 idées) :
 *  🩺 préparer la visite chez le vétérinaire · 🌡 journal des symptômes · 🎯 poids cible (donné par le vétérinaire, l'app ne propose rien) ·
 *  🧻 litière et propreté · 💊 pharmacie de la maison (rappel un mois avant la péremption) · 🧠 comportement ·
 *  🛡 contrat d'assurance santé et demandes de remboursement · 🗂 papiers à conserver · 💶 budget prévisionnel · 🧑‍⚕️ carnet des professionnels ·
 *  👨‍👩‍👧 qui fait quoi à la maison · 🏨 séjours en pension · 🏃 séances d'entraînement · 🏅 résultats détaillés des concours ·
 *  🐶 dossier du petit à remettre · 📖 sa vie racontée · 🗺 carte de sa vie · 📸 une photo par an · 🕊 sa dernière demeure.
 * Écran : assets/js/heritage-suivi-plus3.js (moteur : assets/js/app-suivi-plus3-core.js) ; style : assets/css/suivi-plus3.css ;
 * essais : tests/test-animaux-suite.js.
 *
 * GET  api.php?action=suivi_plus3&op=…        n'écrit jamais : sans table, des listes vides (db_table_exists).
 * POST api.php?action=suivi_plus3_write {op}   les tables sont créées ici, à la demande (pas de migration), dans une transaction.
 * Supprimer = « deleted=1 » (le journal ne garde pas le contenu) ; « ↶ Annuler » (op restore) remet deleted=0.
 * Les rappels passent par ceux du suivi (sp_remind_set / sp_remind_clear, lib/suivi_plus.php : ⏰ Rappels, catégorie Animaux).
 * 🔒 Ce qui touche des vivants ou la vie privée (professionnels, qui fait quoi, assurance, pension, papiers scannés, comportement,
 *    visite, dernière demeure, pharmacie, budget) reste sur cet ordinateur : jamais lu en consultation ni par un invité du réseau,
 *    jamais dans le partage du suivi (.lcsuivi), les colis ni les exports. Le dossier du petit ne lit jamais le nom de sa nouvelle famille.
 */

const SP3_LOG_KINDS = ['visit', 'symptom', 'litter', 'behavior', 'claim', 'stay', 'training', 'contest'];
const SP3_DOC_KINDS = ['target', 'insurance', 'papers', 'resting', 'story', 'yearphotos'];
/** ce qu'un invité (consultation, réseau) peut voir : ce que le suivi montrait déjà (santé, poids, sport) */
const SP3_RO_LOG = ['symptom', 'litter', 'training', 'contest'];
const SP3_RO_DOCS = ['target', 'yearphotos'];
const SP3_TABLES = ['log' => 'sp3_log', 'pharma' => 'sp3_pharmacy', 'pro' => 'sp3_pros', 'chore' => 'sp3_chores'];
const SP3_PRO_ROLES = ['vet', 'groomer', 'boarding', 'farrier', 'trainer', 'sitter', 'other'];

function sp3_schema(PDO $pdo): void
{
    static $done = null;
    if ($done === $pdo) { return; }
    $done = $pdo;
    $ts = "deleted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP";
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp3_log (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER NOT NULL, kind TEXT NOT NULL, d_iso TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}', $ts)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_sp3_log_pet ON sp3_log(pet_id, kind, d_iso)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp3_docs (pet_id INTEGER NOT NULL, kind TEXT NOT NULL, data_json TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(pet_id, kind))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp3_pharmacy (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', qty TEXT NOT NULL DEFAULT '', expiry_iso TEXT NOT NULL DEFAULT '',
        pet_ids TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp3_pros (id INTEGER PRIMARY KEY AUTOINCREMENT, role TEXT NOT NULL DEFAULT 'vet', name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec('CREATE TABLE IF NOT EXISTS sp3_pro_links (pro_id INTEGER NOT NULL, pet_id INTEGER NOT NULL, PRIMARY KEY(pro_id, pet_id))');
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp3_chores (id INTEGER PRIMARY KEY AUTOINCREMENT, task TEXT NOT NULL DEFAULT '', pet_ids TEXT NOT NULL DEFAULT '[]', mode TEXT NOT NULL DEFAULT 'same',
        people TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT '', $ts)");
}

/* ───────────── petites aides ───────────── */
function sp3_ro(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function sp3_has(PDO $pdo, string $t): bool { return db_table_exists($pdo, $t); }
function sp3_txt(mixed $v, int $max): string { return mb_substr(trim(str_replace("\0", '', (string) (is_scalar($v) ? $v : ''))), 0, $max); }
function sp3_iso(mixed $v, bool $need = false, string $msg = 'Donne une date complète (ex. 05/03/2026).'): string
{
    $t = trim((string) (is_scalar($v) ? $v : ''));
    $out = '';
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $t, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { $out = $t; }
    elseif (preg_match('/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/', $t, $m) && checkdate((int) $m[2], (int) $m[1], (int) $m[3])) { $out = sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]); }
    if ($out === '' && $need) { throw new RuntimeException($msg); }
    return $out;
}
/** un petit objet JSON propre : 4 niveaux, 300 clés, 4000 signes ; jamais de clé « adopter », « adoptant », « private » */
function sp3_clean(mixed $v, int $depth = 0): mixed
{
    if (is_bool($v) || $v === null) { return $v; }
    if (is_int($v) || is_float($v)) { return is_finite((float) $v) ? $v : null; }
    if (is_string($v)) { return mb_substr(str_replace("\0", '', $v), 0, 4000); }
    if (!is_array($v) || $depth > 4) { return null; }
    $out = []; $n = 0;
    foreach ($v as $k => $x) {
        if (++$n > 300) { break; }
        if (is_string($k)) { $k = mb_substr(preg_replace('/[^\w-]/u', '', $k), 0, 40); if ($k === '' || in_array(strtolower($k), ['adopter', 'adoptant', 'private', 'private_text'], true)) { continue; } }
        $out[$k] = sp3_clean($x, $depth + 1);
    }
    return $out;
}
function sp3_json(mixed $v): string { return json_encode(sp3_clean(is_array($v) ? $v : []), JSON_UNESCAPED_UNICODE) ?: '{}'; }
function sp3_ids(mixed $v): array { return array_values(array_unique(array_filter(array_map('intval', is_array($v) ? $v : explode(',', (string) (is_scalar($v) ? $v : '')))))); }
function sp3_pet_ok(PDO $pdo, mixed $v, bool $need = true): ?int
{
    $id = safe_int($v ?? 0);
    if ($id && suivi_pet_exists($pdo, $id)) { return $id; }
    if ($need) { throw new RuntimeException('Animal introuvable.'); }
    return null;
}
function sp3_titles(PDO $pdo, array $ids): array { return function_exists('sp_pet_titles') ? sp_pet_titles($pdo, $ids) : []; }
function sp3_add_days(string $iso, int $n): string
{
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $iso)) { return ''; }
    return (new DateTimeImmutable($iso . ' 12:00:00', new DateTimeZone('UTC')))->modify(($n >= 0 ? '+' : '') . $n . ' days')->format('Y-m-d');
}
/** ⏰ un rappel tenu par une clé (passe par ceux du suivi : lib/suivi_plus.php) ; une date passée ou vide l'enlève */
function sp3_remind(PDO $pdo, string $key, string $due, string $title, string $notes = ''): ?array
{
    if (!function_exists('sp_remind_set')) { return null; }
    suivi_plus_schema($pdo);
    if ($due === '' || $due < date_ici('Y-m-d')) { sp_remind_clear($pdo, ['key' => $key]); return null; }
    return sp_remind_set($pdo, ['key' => $key, 'due' => $due, 'title' => $title, 'notes' => $notes]);
}
function sp3_reminders(PDO $pdo, string $prefix): array
{
    if (!function_exists('sp_reminders') || !sp3_has($pdo, 'suivi_plus_reminders') || !sp3_has($pdo, 'standalone_reminders')) { return []; }
    return sp_reminders($pdo, $prefix);
}
function sp3_locked(): array { return ['locked' => true, 'items' => []]; }

/* ───────────── sorties ───────────── */
function sp3_log_out(array $r): array
{
    return ['id' => (int) $r['id'], 'pet_id' => (int) $r['pet_id'], 'kind' => (string) $r['kind'], 'iso' => (string) $r['d_iso'], 'data' => json_decode((string) $r['data_json'], true) ?: (object) []];
}
function sp3_pharma_out(array $r): array
{
    return ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'qty' => (string) $r['qty'], 'expiry' => (string) $r['expiry_iso'], 'pet_ids' => sp3_ids(json_decode((string) $r['pet_ids'], true) ?: []), 'note' => (string) $r['note']];
}
function sp3_pro_out(array $r, array $links): array
{
    $id = (int) $r['id'];
    return ['id' => $id, 'role' => (string) $r['role'], 'name' => (string) $r['name'], 'phone' => (string) $r['phone'], 'email' => (string) $r['email'], 'address' => (string) $r['address'], 'note' => (string) $r['note'], 'pet_ids' => $links[$id] ?? []];
}
function sp3_chore_out(array $r): array
{
    return ['id' => (int) $r['id'], 'task' => (string) $r['task'], 'pet_ids' => sp3_ids(json_decode((string) $r['pet_ids'], true) ?: []), 'mode' => (string) $r['mode'],
        'people' => array_values(array_filter(array_map('strval', json_decode((string) $r['people'], true) ?: []))), 'note' => (string) $r['note']];
}

/* ───────────── lecture (GET : n'écrit jamais) ───────────── */
function sp3_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($action === 'suivi_plus3' && !$isWrite) { json_response(sp3_get($pdo, $_GET)); }
        if ($action === 'suivi_plus3_write' && $isWrite) {
            $pdo->beginTransaction();
            try { $r = sp3_write($pdo, $payload); $pdo->commit(); }
            catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
            json_response(['ok' => true, 'result' => $r]);
        }
        json_response(['error' => 'Demande inconnue.'], 400);
    } catch (Throwable $e) { json_response(['error' => $e->getMessage()], 422); }
}

function sp3_get(PDO $pdo, array $get): array
{
    $op = (string) ($get['op'] ?? '');
    $id = safe_int($get['id'] ?? 0);
    return match ($op) {
        'animal' => sp3_animal($pdo, $id),
        'pharmacy' => sp3_ro() ? sp3_locked() : sp3_pharmacy($pdo),
        'pros' => sp3_ro() ? sp3_locked() + ['candidates' => []] : sp3_pros($pdo),
        'chores' => sp3_ro() ? sp3_locked() : sp3_chores($pdo),
        'budget' => sp3_ro() ? sp3_locked() : sp3_budget($pdo),
        'visit_sheet' => sp3_ro() ? sp3_locked() : sp3_visit_sheet($pdo, $id),
        'life' => sp3_life($pdo, $id),
        'photos' => sp3_photos($pdo, $id),
        'pupkit' => sp3_ro() ? sp3_locked() : sp3_pupkit($pdo, $id, safe_int($get['care_id'] ?? 0), safe_int($get['kid_id'] ?? 0)),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}

/** la fiche d'un animal : ses lignes (visites, symptômes, litière, comportement, remboursements, pension, séances, concours), ses pages, ses professionnels */
function sp3_animal(PDO $pdo, int $id): array
{
    if ($id <= 0 || !suivi_pet_exists($pdo, $id)) { throw new RuntimeException('Animal introuvable.'); }
    $ro = sp3_ro();
    $log = []; $docs = []; $pros = []; $pharma = [];
    if (sp3_has($pdo, 'sp3_log')) {
        $s = $pdo->prepare('SELECT * FROM sp3_log WHERE pet_id=? AND deleted=0 ORDER BY d_iso DESC, id DESC LIMIT 5000'); $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if (!$ro || in_array((string) $r['kind'], SP3_RO_LOG, true)) { $log[] = sp3_log_out($r); } }
    }
    if (sp3_has($pdo, 'sp3_docs')) {
        $s = $pdo->prepare('SELECT kind, data_json FROM sp3_docs WHERE pet_id=?'); $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $k = (string) $r['kind']; if (!$ro || in_array($k, SP3_RO_DOCS, true)) { $docs[$k] = json_decode((string) $r['data_json'], true) ?: (object) []; if ($ro && is_array($docs[$k])) { unset($docs[$k]['by']); } } } // en consultation : jamais qui l'a donné (un professionnel reste sur l'ordinateur)
    }
    if (!$ro && sp3_has($pdo, 'sp3_pros') && sp3_has($pdo, 'sp3_pro_links')) {
        $s = $pdo->prepare('SELECT p.* FROM sp3_pros p JOIN sp3_pro_links l ON l.pro_id=p.id WHERE l.pet_id=? AND p.deleted=0 ORDER BY p.role, p.name'); $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $pros[] = sp3_pro_out($r, [(int) $r['id'] => [$id]]); }
    }
    if (!$ro && sp3_has($pdo, 'sp3_pharmacy')) {
        foreach ($pdo->query('SELECT * FROM sp3_pharmacy WHERE deleted=0 ORDER BY expiry_iso, id') as $r) { $o = sp3_pharma_out($r); if (in_array($id, $o['pet_ids'], true) || !$o['pet_ids']) { $pharma[] = $o; } }
    }
    $rem = $ro ? [] : sp3_reminders($pdo, 'vetvisit:' . $id);
    $weights = [];
    if (sp3_has($pdo, 'animal_health')) { $s = $pdo->prepare('SELECT ev_iso, weight_g FROM animal_health WHERE pet_id=? AND weight_g IS NOT NULL ORDER BY ev_iso'); $s->execute([$id]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $weights[] = ['iso' => substr((string) $r['ev_iso'], 0, 10), 'g' => (float) $r['weight_g']]; } }
    return ['id' => $id, 'weights' => $weights, 'log' => $log, 'docs' => (object) $docs, 'pros' => $pros, 'pharmacy' => $pharma, 'reminders' => (object) $rem, 'locked' => $ro];
}

function sp3_pharmacy(PDO $pdo): array
{
    if (!sp3_has($pdo, 'sp3_pharmacy')) { return ['items' => [], 'pets' => (object) [], 'reminders' => (object) []]; }
    $items = array_map('sp3_pharma_out', $pdo->query('SELECT * FROM sp3_pharmacy WHERE deleted=0 ORDER BY expiry_iso, id LIMIT 2000')->fetchAll(PDO::FETCH_ASSOC));
    return ['items' => $items, 'pets' => (object) sp3_titles($pdo, array_merge(...array_map(static fn($x) => $x['pet_ids'], $items ?: [['pet_ids' => []]]))), 'reminders' => (object) sp3_reminders($pdo, 'pharma:')];
}

/** 🧑‍⚕️ le carnet ; « candidates » : les animaux dont la fiche a un vétérinaire écrit à la main, pas encore relié */
function sp3_pros(PDO $pdo): array
{
    $items = []; $links = [];
    if (sp3_has($pdo, 'sp3_pro_links')) { foreach ($pdo->query('SELECT pro_id, pet_id FROM sp3_pro_links ORDER BY pet_id') as $l) { $links[(int) $l['pro_id']][] = (int) $l['pet_id']; } }
    if (sp3_has($pdo, 'sp3_pros')) { $items = array_map(static fn($r) => sp3_pro_out($r, $links), $pdo->query('SELECT * FROM sp3_pros WHERE deleted=0 ORDER BY role, name, id')->fetchAll(PDO::FETCH_ASSOC)); }
    $vetLinked = [];
    foreach ($items as $p) { if ($p['role'] === 'vet') { foreach ($p['pet_ids'] as $pid) { $vetLinked[$pid] = true; } } }
    $cand = [];
    foreach ($pdo->query('SELECT id, data_json FROM pets ORDER BY id') as $r) {
        $d = json_decode((string) $r['data_json'], true) ?: [];
        $v = trim((string) ($d['vet'] ?? ''));
        if ($v !== '' && empty($vetLinked[(int) $r['id']])) { $cand[] = ['pet_id' => (int) $r['id'], 'vet' => mb_substr($v, 0, 200)]; }
    }
    $ids = array_merge(array_column($cand, 'pet_id'), ...array_map(static fn($x) => $x['pet_ids'], $items ?: [['pet_ids' => []]]));
    return ['items' => $items, 'candidates' => $cand, 'pets' => (object) sp3_titles($pdo, $ids)];
}

function sp3_chores(PDO $pdo): array
{
    if (!sp3_has($pdo, 'sp3_chores')) { return ['items' => [], 'pets' => (object) []]; }
    $items = array_map('sp3_chore_out', $pdo->query('SELECT * FROM sp3_chores WHERE deleted=0 ORDER BY id LIMIT 500')->fetchAll(PDO::FETCH_ASSOC));
    return ['items' => $items, 'pets' => (object) sp3_titles($pdo, array_merge(...array_map(static fn($x) => $x['pet_ids'], $items ?: [['pet_ids' => []]])))];
}

/** 💶 de quoi estimer l'année qui vient : les dépenses des 12 derniers mois, les soins prévus (⏰ Rappels des animaux), les cotisations d'assurance */
function sp3_budget(PDO $pdo): array
{
    $from = jour_ici()->modify('-12 months')->format('Y-m-d');
    $to = jour_ici()->modify('+12 months')->format('Y-m-d');
    $exp = [];
    if (sp3_has($pdo, 'animal_expenses')) {
        $s = $pdo->prepare('SELECT pet_id, ex_iso, category, amount_cents, note FROM animal_expenses WHERE ex_iso>=? ORDER BY ex_iso'); $s->execute([$from]);
        $exp = array_map(static fn($r) => ['pet_id' => (int) $r['pet_id'], 'iso' => (string) $r['ex_iso'], 'category' => (string) $r['category'], 'amount_cents' => (int) $r['amount_cents'], 'note' => (string) $r['note']], $s->fetchAll(PDO::FETCH_ASSOC));
    }
    $planned = [];
    if (sp3_has($pdo, 'suivi_plus_reminders') && sp3_has($pdo, 'standalone_reminders')) {
        $s = $pdo->prepare("SELECT k.rkey, r.reminder_due_at, r.title FROM suivi_plus_reminders k JOIN standalone_reminders r ON r.id=k.reminder_id WHERE r.reminder_done=0 AND r.reminder_due_at>=? AND r.reminder_due_at<=? ORDER BY r.reminder_due_at");
        $s->execute([date_ici('Y-m-d'), $to]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $parts = explode(':', (string) $r['rkey']);
            $kind = $parts[0] ?? '';
            if (!in_array($kind, ['vac', 'worm', 'hoof', 'groom', 'shear', 'ident', 'vetvisit'], true)) { continue; }
            $planned[] = ['kind' => $kind, 'pet_id' => (int) ($parts[1] ?? 0), 'iso' => substr((string) $r['reminder_due_at'], 0, 10), 'title' => (string) $r['title']];
        }
    }
    $ins = [];
    if (sp3_has($pdo, 'sp3_docs')) {
        foreach ($pdo->query("SELECT pet_id, data_json FROM sp3_docs WHERE kind='insurance'") as $r) { $d = json_decode((string) $r['data_json'], true) ?: []; $c = (int) ($d['premium_cents'] ?? 0); if ($c > 0) { $ins[] = ['pet_id' => (int) $r['pet_id'], 'premium_cents' => $c, 'insurer' => (string) ($d['insurer'] ?? '')]; } }
    }
    $ids = array_merge(array_column($exp, 'pet_id'), array_column($planned, 'pet_id'), array_column($ins, 'pet_id'));
    return ['from' => $from, 'expenses' => $exp, 'planned' => $planned, 'insurance' => $ins, 'pets' => (object) sp3_titles($pdo, $ids)];
}

/** 🩺 la page de la visite : ce qui a changé depuis la dernière (poids, symptômes, traitements, vaccins à faire) et les questions */
function sp3_visit_sheet(PDO $pdo, int $id): array
{
    $d = pet_detail($pdo, $id);
    $visits = [];
    if (sp3_has($pdo, 'sp3_log')) { $s = $pdo->prepare("SELECT * FROM sp3_log WHERE pet_id=? AND kind='visit' AND deleted=0 ORDER BY d_iso DESC, id DESC"); $s->execute([$id]); $visits = array_map('sp3_log_out', $s->fetchAll(PDO::FETCH_ASSOC)); }
    $lastDone = '';
    foreach ($visits as $v) { if (!empty(((array) $v['data'])['done'])) { $lastDone = $v['iso']; break; } }
    $since = $lastDone ?: jour_ici()->modify('-6 months')->format('Y-m-d');
    $weights = [];
    if (sp3_has($pdo, 'animal_health')) { $s = $pdo->prepare('SELECT ev_iso, weight_g FROM animal_health WHERE pet_id=? AND weight_g IS NOT NULL ORDER BY ev_iso'); $s->execute([$id]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $weights[] = ['iso' => substr((string) $r['ev_iso'], 0, 10), 'g' => (float) $r['weight_g']]; } }
    $symptoms = [];
    if (sp3_has($pdo, 'sp3_log')) { $s = $pdo->prepare("SELECT * FROM sp3_log WHERE pet_id=? AND kind IN ('symptom','litter','behavior') AND deleted=0 AND d_iso>=? ORDER BY d_iso"); $s->execute([$id, $since]); $symptoms = array_map('sp3_log_out', $s->fetchAll(PDO::FETCH_ASSOC)); }
    $courses = [];
    if (sp3_has($pdo, 'animal_care_log')) { $s = $pdo->prepare("SELECT d_iso, data_json FROM animal_care_log WHERE pet_id=? AND kind IN ('course','worm') AND d_iso>=? ORDER BY d_iso"); $s->execute([$id, $since]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $x = json_decode((string) $r['data_json'], true) ?: []; $courses[] = ['iso' => (string) $r['d_iso'], 'name' => (string) ($x['name'] ?? $x['product'] ?? ''), 'per' => $x['per'] ?? null, 'days' => $x['days'] ?? null]; } }
    $target = null;
    if (sp3_has($pdo, 'sp3_docs')) { $s = $pdo->prepare("SELECT data_json FROM sp3_docs WHERE pet_id=? AND kind='target'"); $s->execute([$id]); $t = $s->fetchColumn(); $s->closeCursor(); if ($t !== false) { $target = json_decode((string) $t, true) ?: null; } }
    $data = $d['data'];
    return ['id' => $id, 'title' => $d['title'], 'since' => $since, 'last_visit' => $lastDone, 'visits' => $visits, 'weights' => $weights, 'symptoms' => $symptoms, 'courses' => $courses, 'target' => $target,
        'vaccines' => array_values(array_map(static fn($v) => ['vaccine' => (string) ($v['vaccine'] ?? ''), 'date' => (string) ($v['date'] ?? ''), 'next' => (string) ($v['next'] ?? '')], $data['vaccines'] ?? [])),
        'allergies' => (string) ($data['allergies'] ?? ''), 'species' => (string) ($data['species'] ?? ''), 'birth_date' => (string) ($data['birth_date'] ?? '')];
}

/** 📍 un lieu écrit (« Haras de VALOMBRE, Lozère ») → ses coordonnées dans les lieux de l'app, sinon null */
function sp3_place_coords(PDO $pdo, string $text): ?array
{
    $text = trim($text); if ($text === '' || !sp3_has($pdo, 'places')) { return null; }
    $tries = array_values(array_unique(array_filter([$text, trim(explode(',', $text)[0]), trim((string) preg_replace('/^(à|a|au|en|chez)\s+/iu', '', trim(explode(',', $text)[0])))])));
    $s = $pdo->prepare('SELECT latitude, longitude FROM places WHERE name=? COLLATE NOCASE AND latitude IS NOT NULL AND longitude IS NOT NULL LIMIT 1');
    foreach ($tries as $t) { $s->execute([$t]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); if ($r) { return ['lat' => (float) $r['latitude'], 'lon' => (float) $r['longitude']]; } }
    return null;
}
/** 📖 🗺 sa vie : les moments de sa fiche (naissance, maisons, concours, portées, décès), dans l'ordre, avec leur lieu si l'app le connaît */
function sp3_life(PDO $pdo, int $id): array
{
    $det = pet_detail($pdo, $id); $d = $det['data'];
    $ev = [];
    $add = static function (string $kind, string $date, string $text, string $place) use (&$ev, $pdo): void {
        $c = $place !== '' ? sp3_place_coords($pdo, $place) : null;
        $ev[] = ['kind' => $kind, 'date' => $date, 'text' => $text, 'place' => $place, 'lat' => $c['lat'] ?? null, 'lon' => $c['lon'] ?? null];
    };
    if (($d['birth_date'] ?? '') !== '' || ($d['birth_place'] ?? '') !== '') { $add('naissance', (string) ($d['birth_date'] ?? ''), '', (string) ($d['birth_place'] ?? '')); }
    foreach ($d['owners'] ?? [] as $o) { if (($o['from'] ?? '') !== '') { $add('arrivee', (string) $o['from'], '', ''); break; } }
    foreach ($d['events'] ?? [] as $e) { $add((string) ($e['kind'] ?? 'autre'), (string) ($e['date'] ?? ''), (string) ($e['text'] ?? ''), (string) ($e['place'] ?? '')); }
    foreach ($d['titles'] ?? [] as $t) { $add('concours', (string) ($t['date'] ?? ''), trim((string) ($t['title'] ?? '') . ' ' . (string) ($t['event'] ?? '') . ' ' . (string) ($t['result'] ?? '')), (string) ($t['place'] ?? '')); }
    $kids = []; foreach ($det['offspring'] ?? [] as $k) { $b = (string) ($k['birth_date'] ?? ''); if ($b !== '') { $kids[$b] = ($kids[$b] ?? 0) + 1; } }
    foreach ($kids as $b => $n) { $add('portee', $b, (string) $n, ''); }
    if (!empty($d['deceased']) || ($d['death_date'] ?? '') !== '') { $add('deces', (string) ($d['death_date'] ?? ''), (string) ($d['death_cause'] ?? ''), (string) ($d['death_place'] ?? '')); }
    // les événements de sa fiche complète qui ont un lieu placé
    $pid = (int) ($det['person_id'] ?? 0);
    if ($pid && sp3_has($pdo, 'events')) {
        try { $s = $pdo->prepare("SELECT e.date_text, e.year, t.label, pl.name, pl.latitude, pl.longitude FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id=? AND COALESCE(e.is_private,0)=0 AND pl.latitude IS NOT NULL ORDER BY e.year, e.id");
            $s->execute([$pid]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $ev[] = ['kind' => 'fiche', 'date' => (string) ($r['date_text'] ?: $r['year']), 'text' => (string) $r['label'], 'place' => (string) $r['name'], 'lat' => (float) $r['latitude'], 'lon' => (float) $r['longitude']]; } } catch (Throwable) { /* une ancienne base sans is_private : sans ces lieux */ }
    }
    return ['id' => $id, 'title' => $det['title'], 'species' => (string) ($d['species'] ?? ''), 'sex' => (string) ($d['sex'] ?? ''), 'breed' => (string) ($d['breed'] ?? ''), 'deceased' => !empty($d['deceased']), 'events' => $ev];
}

/** 📸 les images de l'animal, avec une année devinée (date du média) */
function sp3_photos(PDO $pdo, int $id): array
{
    $det = pet_detail($pdo, $id);
    $imgs = array_values(array_filter($det['media'] ?? [], static fn($m) => (string) ($m['media_type'] ?? '') === 'image'));
    $dates = [];
    $ids = array_values(array_filter(array_map(static fn($m) => (int) $m['id'], $imgs)));
    if ($ids) { $s = $pdo->prepare('SELECT id, date_text, created_at FROM media WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')'); $s->execute($ids); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $dates[(int) $r['id']] = [(string) $r['date_text'], (string) $r['created_at']]; } }
    $out = array_map(static function ($m) use ($dates) {
        [$dt, $cr] = $dates[(int) $m['id']] ?? ['', ''];
        $y = preg_match('/(1[89]\d{2}|20\d{2})/', $dt, $x) ? (int) $x[1] : null;
        return ['id' => (int) $m['id'], 'title' => (string) ($m['title'] ?? ''), 'filename' => (string) ($m['filename'] ?? ''), 'thumbnail' => (string) ($m['thumbnail'] ?? ''), 'year' => $y, 'date_text' => $dt];
    }, $imgs);
    $doc = [];
    if (sp3_has($pdo, 'sp3_docs')) { $s = $pdo->prepare("SELECT data_json FROM sp3_docs WHERE pet_id=? AND kind='yearphotos'"); $s->execute([$id]); $t = $s->fetchColumn(); $s->closeCursor(); if ($t !== false) { $doc = json_decode((string) $t, true) ?: []; } }
    return ['id' => $id, 'title' => $det['title'], 'birth_date' => (string) ($det['data']['birth_date'] ?? ''), 'death_date' => (string) ($det['data']['death_date'] ?? ''), 'photos' => $out, 'chosen' => (object) ($doc['years'] ?? [])];
}

/** 🐶 le dossier d'un petit : ses lignes de portée (SANS le nom de la nouvelle famille), sa fiche s'il en a une, sa mère, son père */
function sp3_pupkit(PDO $pdo, int $motherId, int $careId, int $kidId): array
{
    $mother = pet_detail($pdo, $motherId); $md = $mother['data'];
    $pup = null;
    if ($careId && sp3_has($pdo, 'animal_care_log')) {
        $s = $pdo->prepare("SELECT id, d_iso, data_json FROM animal_care_log WHERE id=? AND pet_id=? AND kind='pup'"); $s->execute([$careId, $motherId]); // 🔒 private_text n'est jamais lu ici
        $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if ($r) { $pup = ['id' => (int) $r['id'], 'litter' => (string) $r['d_iso'], 'data' => json_decode((string) $r['data_json'], true) ?: []]; $kidId = $kidId ?: (int) ($pup['data']['kid_id'] ?? 0); }
    }
    $kid = null;
    if ($kidId) {
        try { $k = pet_detail($pdo, $kidId); $kd = $k['data']; $kid = ['id' => $kidId, 'title' => $k['title'], 'data' => ['species' => $kd['species'] ?? '', 'breed' => $kd['breed'] ?? '', 'sex' => $kd['sex'] ?? '', 'color' => $kd['color'] ?? '', 'birth_date' => $kd['birth_date'] ?? '',
            'microchip' => $kd['microchip'] ?? '', 'tattoo' => $kd['tattoo'] ?? '', 'passport' => $kd['passport'] ?? '', 'registry' => $kd['registry'] ?? '', 'registration' => $kd['registration'] ?? '', 'pedigree_number' => $kd['pedigree_number'] ?? '',
            'vaccines' => $kd['vaccines'] ?? [], 'food' => $kd['food'] ?? '', 'sire_name' => $kd['sire_name'] ?? '', 'dam_name' => $kd['dam_name'] ?? ''], 'ancestors' => $k['ancestors'] ?? []]; } catch (Throwable) { $kid = null; }
    }
    if (!$pup && !$kid) { throw new RuntimeException('Petit introuvable.'); }
    // le père : celui de la fiche du petit, sinon le mâle de la saillie la plus proche avant la portée
    $sire = '';
    if ($kid) { $sid = (int) ($kid['ancestors'][$kidId]['sire_id'] ?? 0); if ($sid && isset($kid['ancestors'][$sid])) { $sire = (string) ($kid['ancestors'][$sid]['title'] ?? ''); } }
    if ($sire === '' && $kid) { $sire = (string) ($kid['data']['sire_name'] ?? ''); }
    if ($sire === '' && $pup) { foreach (array_reverse($md['events'] ?? []) as $e) { if (($e['kind'] ?? '') === 'saillie' && trim((string) ($e['mate'] ?? '')) !== '') { $sire = (string) $e['mate']; break; } } }
    $kit = null;
    $key = 'pupkit_' . ($careId ?: 'k' . $kidId);
    if (sp3_has($pdo, 'sp3_docs')) { $s = $pdo->prepare('SELECT data_json FROM sp3_docs WHERE pet_id=? AND kind=?'); $s->execute([$motherId, $key]); $t = $s->fetchColumn(); $s->closeCursor(); if ($t !== false) { $kit = json_decode((string) $t, true) ?: null; } }
    if ($kid) { unset($kid['ancestors']); }
    return ['mother' => ['id' => $motherId, 'title' => $mother['title'], 'species' => (string) ($md['species'] ?? ''), 'breed' => (string) ($md['breed'] ?? ''), 'food' => (string) ($md['food'] ?? ''), 'affix' => (string) ($md['affix'] ?? ''), 'registration' => (string) ($md['registration'] ?? '')],
        'sire' => $sire, 'pup' => $pup, 'kid' => $kid, 'kit' => $kit, 'key' => $key];
}

/* ───────────── écriture (POST) ───────────── */
function sp3_write(PDO $pdo, array $d): array
{
    sp3_schema($pdo);
    $op = (string) ($d['op'] ?? '');
    return match ($op) {
        'log_save' => sp3_log_save($pdo, $d),
        'doc_save' => sp3_doc_save($pdo, $d),
        'pharma_save' => sp3_pharma_save($pdo, $d),
        'pro_save' => sp3_pro_save($pdo, $d),
        'pro_link' => sp3_pro_link($pdo, $d, true),
        'pro_unlink' => sp3_pro_link($pdo, $d, false),
        'pros_import' => sp3_pros_import($pdo, $d),
        'pros_import_undo' => sp3_pros_import_undo($pdo, $d),
        'chore_save' => sp3_chore_save($pdo, $d),
        'visit_remind' => sp3_visit_remind($pdo, $d),
        'delete' => sp3_delete($pdo, $d, true),
        'restore' => sp3_delete($pdo, $d, false),
        default => throw new RuntimeException('Action inconnue.'),
    };
}

/** une ligne datée d'un animal (visite, symptômes, litière, comportement, remboursement, pension, séance, concours) */
function sp3_log_save(PDO $pdo, array $d): array
{
    $pet = sp3_pet_ok($pdo, $d['pet_id'] ?? 0);
    $kind = (string) ($d['kind'] ?? ''); if (!in_array($kind, SP3_LOG_KINDS, true)) { throw new RuntimeException('Sorte de ligne inconnue.'); }
    $iso = sp3_iso($d['date'] ?? '', true);
    $data = is_array($d['data'] ?? null) ? $d['data'] : [];
    if ($kind === 'claim' && !isset($data['amount_cents'])) { throw new RuntimeException('Donne le montant des frais.'); }
    if ($kind === 'training' && (int) ($data['minutes'] ?? 0) <= 0) { throw new RuntimeException('Donne la durée de la séance (en minutes).'); }
    if ($kind === 'stay') { $end = sp3_iso($data['end'] ?? ''); if ($end !== '' && $end < $iso) { throw new RuntimeException('Le départ de la pension est avant l’arrivée.'); } $data['end'] = $end; }
    $id = safe_int($d['id'] ?? 0);
    if ($id) {
        $s = $pdo->prepare('UPDATE sp3_log SET d_iso=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND pet_id=? AND kind=? AND deleted=0'); $s->execute([$iso, sp3_json($data), $id, $pet, $kind]);
        if (!$s->rowCount()) { throw new RuntimeException('Ligne introuvable.'); }
    } else {
        $pdo->prepare('INSERT INTO sp3_log(pet_id, kind, d_iso, data_json) VALUES(?,?,?,?)')->execute([$pet, $kind, $iso, sp3_json($data)]);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'sp3_log', $id, 'update', 'Suivi des animaux : ' . $kind . ' le ' . $iso); // le contenu ne part pas au journal
    $rem = null;
    if ($kind === 'visit' && array_key_exists('remind', $d)) { $rem = sp3_remind($pdo, 'vetvisit:' . $pet, empty($data['done']) ? $iso : '', sp3_txt($d['remind'] ?? 'Visite chez le vétérinaire', 300)); }
    return ['id' => $id, 'reminder' => $rem];
}

/** ⏰ le rappel de la prochaine visite (ou l'enlever) */
function sp3_visit_remind(PDO $pdo, array $d): array
{
    $pet = sp3_pet_ok($pdo, $d['pet_id'] ?? 0);
    return ['reminder' => sp3_remind($pdo, 'vetvisit:' . $pet, sp3_iso($d['due'] ?? ''), sp3_txt($d['title'] ?? 'Visite chez le vétérinaire', 300))];
}

/** une page d'un animal (poids cible, assurance, papiers, dernière demeure, récit, une photo par an, dossier d'un petit) ; renvoie l'ancienne pour ↶ */
function sp3_doc_save(PDO $pdo, array $d): array
{
    $pet = sp3_pet_ok($pdo, $d['pet_id'] ?? 0);
    $kind = (string) ($d['kind'] ?? '');
    if (!in_array($kind, SP3_DOC_KINDS, true) && !preg_match('/^pupkit_k?\d{1,10}$/', $kind)) { throw new RuntimeException('Page inconnue.'); }
    $data = is_array($d['data'] ?? null) ? $d['data'] : [];
    if ($kind === 'target') {
        $g = $data['g'] ?? null;
        if ($g !== null && $g !== '' && (!is_numeric($g) || (float) $g <= 0)) { throw new RuntimeException('Donne le poids visé (celui du vétérinaire).'); }
    }
    if ($kind === 'resting' && !empty($data['place']) && (!isset($data['lat']) || $data['lat'] === null || $data['lat'] === '')) { $c = sp3_place_coords($pdo, (string) $data['place']); if ($c) { $data['lat'] = $c['lat']; $data['lon'] = $c['lon']; $data['auto_place'] = true; } }
    $s = $pdo->prepare('SELECT data_json FROM sp3_docs WHERE pet_id=? AND kind=?'); $s->execute([$pet, $kind]); $before = $s->fetchColumn(); $s->closeCursor();
    if (!empty($d['clear'])) { $pdo->prepare('DELETE FROM sp3_docs WHERE pet_id=? AND kind=?')->execute([$pet, $kind]); }
    else { $pdo->prepare('INSERT INTO sp3_docs(pet_id, kind, data_json) VALUES(?,?,?) ON CONFLICT(pet_id, kind) DO UPDATE SET data_json=excluded.data_json, updated_at=CURRENT_TIMESTAMP')->execute([$pet, $kind, sp3_json($data)]); }
    log_change($pdo, 'sp3_docs', $pet, 'update', 'Suivi des animaux : page « ' . $kind . ' »');
    return ['pet_id' => $pet, 'kind' => $kind, 'data' => sp3_clean($data), 'before' => $before !== false ? (json_decode((string) $before, true) ?: (object) []) : null];
}

/** 💊 un médicament en réserve ; rappel un mois avant la péremption */
function sp3_pharma_save(PDO $pdo, array $d): array
{
    $name = sp3_txt($d['name'] ?? '', 200); if ($name === '') { throw new RuntimeException('Donne le nom du médicament.'); }
    $exp = sp3_iso($d['expiry'] ?? '');
    $pets = array_values(array_filter(sp3_ids($d['pet_ids'] ?? []), static fn($p) => suivi_pet_exists($pdo, $p)));
    $vals = [$name, sp3_txt($d['qty'] ?? '', 80), $exp, json_encode($pets), sp3_txt($d['note'] ?? '', 100000)];
    $id = safe_int($d['id'] ?? 0);
    if ($id) { $s = $pdo->prepare('UPDATE sp3_pharmacy SET name=?, qty=?, expiry_iso=?, pet_ids=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=0'); $s->execute([...$vals, $id]); if (!$s->rowCount()) { throw new RuntimeException('Médicament introuvable.'); } }
    else { $pdo->prepare('INSERT INTO sp3_pharmacy(name, qty, expiry_iso, pet_ids, note) VALUES(?,?,?,?,?)')->execute($vals); $id = (int) $pdo->lastInsertId(); }
    log_change($pdo, 'sp3_pharmacy', $id, 'update', 'Pharmacie des animaux : un médicament');
    $days = max(0, min(365, (int) ($d['remind_days'] ?? 30)));
    $rem = sp3_remind($pdo, 'pharma:' . $id, $exp !== '' ? sp3_add_days($exp, -$days) : '', sp3_txt($d['remind_title'] ?? ('Médicament bientôt périmé : ' . $name), 300));
    return ['id' => $id, 'reminder' => $rem];
}

/** 🧑‍⚕️ un professionnel (gardé seulement sur l'ordinateur) et les animaux qu'il suit */
function sp3_pro_save(PDO $pdo, array $d): array
{
    $name = sp3_txt($d['name'] ?? '', 200); if ($name === '') { throw new RuntimeException('Donne le nom (ou celui du cabinet).'); }
    $role = in_array((string) ($d['role'] ?? ''), SP3_PRO_ROLES, true) ? (string) $d['role'] : 'other';
    $vals = [$role, $name, sp3_txt($d['phone'] ?? '', 60), sp3_txt($d['email'] ?? '', 200), sp3_txt($d['address'] ?? '', 400), sp3_txt($d['note'] ?? '', 100000)];
    $id = safe_int($d['id'] ?? 0);
    if ($id) { $s = $pdo->prepare('UPDATE sp3_pros SET role=?, name=?, phone=?, email=?, address=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=0'); $s->execute([...$vals, $id]); if (!$s->rowCount()) { throw new RuntimeException('Professionnel introuvable.'); } }
    else { $pdo->prepare('INSERT INTO sp3_pros(role, name, phone, email, address, note) VALUES(?,?,?,?,?,?)')->execute($vals); $id = (int) $pdo->lastInsertId(); }
    if (array_key_exists('pet_ids', $d)) {
        $pdo->prepare('DELETE FROM sp3_pro_links WHERE pro_id=?')->execute([$id]);
        $ins = $pdo->prepare('INSERT OR IGNORE INTO sp3_pro_links(pro_id, pet_id) VALUES(?,?)');
        foreach (sp3_ids($d['pet_ids']) as $p) { if (suivi_pet_exists($pdo, $p)) { $ins->execute([$id, $p]); } }
    }
    log_change($pdo, 'sp3_pros', $id, 'update', 'Carnet des professionnels des animaux');
    return ['id' => $id];
}
function sp3_pro_link(PDO $pdo, array $d, bool $on): array
{
    $pro = safe_int($d['pro_id'] ?? 0); $pet = sp3_pet_ok($pdo, $d['pet_id'] ?? 0);
    $s = $pdo->prepare('SELECT 1 FROM sp3_pros WHERE id=? AND deleted=0'); $s->execute([$pro]); $ok = $s->fetchColumn(); $s->closeCursor(); if (!$ok) { throw new RuntimeException('Professionnel introuvable.'); }
    if ($on) { $pdo->prepare('INSERT OR IGNORE INTO sp3_pro_links(pro_id, pet_id) VALUES(?,?)')->execute([$pro, $pet]); }
    else { $pdo->prepare('DELETE FROM sp3_pro_links WHERE pro_id=? AND pet_id=?')->execute([$pro, $pet]); }
    return ['pro_id' => $pro, 'pet_id' => $pet, 'on' => $on];
}
/** ⤵ reprendre les vétérinaires écrits à la main dans les fiches : une fiche par nom (sans doublon), reliée aux animaux. L'ancien champ reste. */
function sp3_pros_import(PDO $pdo, array $d): array
{
    $only = sp3_ids($d['pet_ids'] ?? []);
    $byName = [];
    foreach ($pdo->query("SELECT id, name FROM sp3_pros WHERE deleted=0 AND role='vet'") as $p) { $byName[mb_strtolower(trim((string) $p['name']))] = (int) $p['id']; }
    $rows = $pdo->query('SELECT id, data_json FROM pets ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
    $created = []; $links = [];
    $ins = $pdo->prepare("INSERT INTO sp3_pros(role, name, note) VALUES('vet', ?, ?)");
    $lnk = $pdo->prepare('INSERT OR IGNORE INTO sp3_pro_links(pro_id, pet_id) VALUES(?,?)');
    foreach ($rows as $r) {
        $pid = (int) $r['id']; if ($only && !in_array($pid, $only, true)) { continue; }
        $dd = json_decode((string) $r['data_json'], true) ?: []; $v = mb_substr(trim((string) ($dd['vet'] ?? '')), 0, 200); if ($v === '') { continue; }
        $k = mb_strtolower($v);
        if (!isset($byName[$k])) { $ins->execute([$v, 'Repris du champ « Vétérinaire » de la fiche']); $byName[$k] = (int) $pdo->lastInsertId(); $created[] = $byName[$k]; }
        $lnk->execute([$byName[$k], $pid]); if ($lnk->rowCount()) { $links[] = [$byName[$k], $pid]; }
    }
    log_change($pdo, 'sp3_pros', null, 'update', 'Carnet des professionnels : vétérinaires repris des fiches (' . count($created) . ')');
    return ['created' => $created, 'links' => $links];
}
function sp3_pros_import_undo(PDO $pdo, array $d): array
{
    $del = $pdo->prepare('DELETE FROM sp3_pro_links WHERE pro_id=? AND pet_id=?');
    foreach (is_array($d['links'] ?? null) ? $d['links'] : [] as $l) { if (is_array($l) && count($l) === 2) { $del->execute([(int) $l[0], (int) $l[1]]); } }
    $ids = sp3_ids($d['created'] ?? []);
    if ($ids) { $in = implode(',', $ids); $pdo->exec("DELETE FROM sp3_pro_links WHERE pro_id IN ($in)"); $pdo->exec("DELETE FROM sp3_pros WHERE id IN ($in)"); }
    return ['undone' => count($ids)];
}

/** 👨‍👩‍👧 une tâche de la maison (qui la fait : toujours la même personne, chacun son tour, ou un jour chacun) */
function sp3_chore_save(PDO $pdo, array $d): array
{
    $task = sp3_txt($d['task'] ?? '', 200); if ($task === '') { throw new RuntimeException('Dis quelle tâche (ex. sortir le chien).'); }
    $mode = in_array((string) ($d['mode'] ?? ''), ['same', 'week', 'day'], true) ? (string) $d['mode'] : 'same';
    $people = array_values(array_filter(array_map(static fn($p) => sp3_txt($p, 60), is_array($d['people'] ?? null) ? array_slice($d['people'], 0, 7) : [])));
    if (!$people) { throw new RuntimeException('Donne au moins un prénom.'); }
    $pets = array_values(array_filter(sp3_ids($d['pet_ids'] ?? []), static fn($p) => suivi_pet_exists($pdo, $p)));
    $vals = [$task, json_encode($pets), $mode, json_encode($people, JSON_UNESCAPED_UNICODE), sp3_txt($d['note'] ?? '', 100000)];
    $id = safe_int($d['id'] ?? 0);
    if ($id) { $s = $pdo->prepare('UPDATE sp3_chores SET task=?, pet_ids=?, mode=?, people=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=0'); $s->execute([...$vals, $id]); if (!$s->rowCount()) { throw new RuntimeException('Tâche introuvable.'); } }
    else { $pdo->prepare('INSERT INTO sp3_chores(task, pet_ids, mode, people, note) VALUES(?,?,?,?,?)')->execute($vals); $id = (int) $pdo->lastInsertId(); }
    log_change($pdo, 'sp3_chores', $id, 'update', 'Qui fait quoi : une tâche'); // les prénoms ne partent pas au journal
    return ['id' => $id];
}

/** 🗑 supprimer (deleted=1, le journal ne garde pas le contenu) ou ↶ remettre (deleted=0) */
function sp3_delete(PDO $pdo, array $d, bool $del): array
{
    $type = (string) ($d['type'] ?? ''); $id = safe_int($d['id'] ?? 0);
    if (!isset(SP3_TABLES[$type])) { throw new RuntimeException($del ? 'Rien à supprimer.' : 'Rien à remettre.'); }
    $t = SP3_TABLES[$type];
    $s = $pdo->prepare("UPDATE {$t} SET deleted=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=?"); $s->execute([$del ? 1 : 0, $id, $del ? 0 : 1]);
    if (!$s->rowCount()) { throw new RuntimeException($del ? 'Déjà supprimé.' : 'Déjà remis.'); }
    if ($type === 'pharma' && function_exists('sp_remind_clear') && $del) { suivi_plus_schema($pdo); sp_remind_clear($pdo, ['key' => 'pharma:' . $id]); }
    if ($type === 'pharma' && !$del) { $r = $pdo->prepare('SELECT name, expiry_iso FROM sp3_pharmacy WHERE id=?'); $r->execute([$id]); $row = $r->fetch(PDO::FETCH_ASSOC); $r->closeCursor(); if ($row && $row['expiry_iso'] !== '') { sp3_remind($pdo, 'pharma:' . $id, sp3_add_days((string) $row['expiry_iso'], -30), 'Médicament bientôt périmé : ' . $row['name']); } }
    log_change($pdo, 'sp3_' . $type, $id, 'update', ($del ? 'Supprimé' : 'Remis') . ' (suivi des animaux)');
    return ['type' => $type, 'id' => $id];
}
