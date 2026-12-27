<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🩺 🐣 🏡 📢 Suivi des animaux, ce qui manquait (maquette validée docs/design/suivi-animaux-complet.html, 14 ajouts) :
 *  🩺 soins : rappels des vaccins dans ⏰ Rappels, vermifuges et antiparasitaires, traitement en cours (une case par prise),
 *     ordonnances et analyses (médias de l'app, petite courbe), nourriture et stock (« bientôt vide », prix dans les dépenses) ;
 *  🐣 reproduction : chaleurs et cycles, la portée jour après jour (adoptant privé), registre de ponte, la traite ;
 *  🏡 tous les jours : promenades (un trajet GPS importé compte tout seul), fiche pour celui qui garde, éducation, anniversaires
 *     (dans 🗓️ Mon agenda) ; 📢 l'affiche « Animal perdu » (faite dans la page, rien n'est envoyé).
 * Écran : assets/js/heritage-suivi-soins.js ; style : assets/css/suivi-soins.css ; essais : tests/test-suivi-soins.js.
 *
 * GET  api.php?action=suivi_soins&op=animal|links|courses|sitter   — n'écrit jamais : sans table, des listes vides.
 * POST api.php?action=suivi_soins_write {op: save|delete|restore}   — la table est créée ici, à la demande (pas de migration).
 * Les rappels passent par ceux du suivi (suivi_write remind_set / remind_clear, table suivi_plus_reminders, lib/suivi_plus.php).
 * 🔒 Le nom de l'adoptant d'un petit est rangé à part (colonne private_text) : jamais dans data_json, jamais exporté,
 *    jamais montré en consultation, aux invités, ni mis dans un colis.
 */

const SS_KINDS = ['worm', 'course', 'lab', 'doc', 'heat', 'pup', 'egg', 'brood', 'milk', 'walk', 'skill', 'session', 'food', 'sitter'];

function ss_schema(PDO $pdo): void
{
    static $done = null;
    if ($done === $pdo) { return; }
    $done = $pdo;
    $pdo->exec("CREATE TABLE IF NOT EXISTS animal_care_log (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER NOT NULL, kind TEXT NOT NULL,
        d_iso TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', private_text TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_animal_care_log_pet ON animal_care_log(pet_id, kind, d_iso)');
}

/** consultation (kiosque) et appareils invités : lecture seule, rien de privé */
function ss_ro(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function ss_iso(mixed $v): string
{
    $t = trim((string) (is_scalar($v) ? $v : ''));
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $t, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { return $t; }
    if (preg_match('/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/', $t, $m) && checkdate((int) $m[2], (int) $m[1], (int) $m[3])) { return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]); }
    return '';
}
/** les données d'une ligne : textes courts, nombres, listes et objets simples (profondeur 4), jamais de clé bizarre */
function ss_clean(mixed $v, int $depth = 0): mixed
{
    if ($depth > 4) { return null; }
    if (is_bool($v) || $v === null) { return $v; }
    if (is_int($v) || is_float($v)) { return is_finite((float) $v) ? $v : null; }
    if (is_string($v)) { return mb_substr(str_replace("\0", '', $v), 0, 2000); }
    if (!is_array($v)) { return null; }
    $out = []; $n = 0;
    foreach ($v as $k => $x) {
        if (++$n > 400) { break; }
        if (is_string($k) && !preg_match('/^[a-z][a-z0-9_]{0,30}$/', $k)) { continue; }
        if (is_string($k) && in_array($k, ['adopter', 'adoptant', 'private'], true)) { continue; } // 🔒 jamais dans data_json
        $out[$k] = ss_clean($x, $depth + 1);
    }
    return $out;
}
function ss_out(array $r, bool $ro): array
{
    $o = ['id' => (int) $r['id'], 'pet_id' => (int) $r['pet_id'], 'kind' => (string) $r['kind'], 'iso' => (string) $r['d_iso'], 'data' => json_decode((string) $r['data_json'], true) ?: (object) []];
    if ((string) $r['kind'] === 'pup') { $o['adopter'] = $ro ? '' : (string) $r['private_text']; $o['adopter_hidden'] = $ro && (string) $r['private_text'] !== ''; }
    return $o;
}
function ss_row(PDO $pdo, int $id): ?array
{
    if (!db_table_exists($pdo, 'animal_care_log')) { return null; }
    $s = $pdo->prepare('SELECT * FROM animal_care_log WHERE id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ?: null;
}
/** les médias cités par les lignes (ordonnances, analyses, soins) : titre et fichier pour la vignette */
function ss_media(PDO $pdo, array $rows): array
{
    $ids = [];
    foreach ($rows as $r) { $m0 = is_array($r['data'] ?? null) ? ($r['data']['media'] ?? []) : []; foreach (is_array($m0) ? $m0 : [] as $m) { $ids[] = (int) $m; } }
    $ids = array_values(array_unique(array_filter($ids)));
    if (!$ids) { return []; }
    $s = $pdo->prepare('SELECT id, title, filename, thumbnail, media_type FROM media WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')'); $s->execute($ids);
    $out = []; foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) { $out[(int) $m['id']] = ['id' => (int) $m['id'], 'title' => (string) $m['title'], 'filename' => (string) $m['filename'], 'thumbnail' => (string) $m['thumbnail'], 'media_type' => (string) $m['media_type']]; }
    return $out;
}
/** les rappels du suivi tenus par une clé (vac:, worm:, food:) : clé → {id, due, done} — sans table, rien */
function ss_reminders(PDO $pdo, array $prefixes): array
{
    if (!db_table_exists($pdo, 'suivi_plus_reminders') || !db_table_exists($pdo, 'standalone_reminders')) { return []; }
    $out = [];
    foreach ($prefixes as $p) {
        $s = $pdo->prepare('SELECT k.rkey, k.reminder_id, r.reminder_due_at, r.reminder_done, r.title FROM suivi_plus_reminders k JOIN standalone_reminders r ON r.id=k.reminder_id WHERE k.rkey LIKE ?');
        $s->execute([$p . '%']);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(string) $r['rkey']] = ['id' => (int) $r['reminder_id'], 'due' => (string) $r['reminder_due_at'], 'done' => (bool) $r['reminder_done'], 'title' => (string) $r['title']]; }
    }
    return $out;
}

/* ───────────── lecture ───────────── */
function suivi_soins_get(PDO $pdo, array $get): array
{
    $op = (string) ($get['op'] ?? 'animal');
    return match ($op) {
        'animal' => ss_animal($pdo, safe_int($get['id'] ?? 0)),
        'links' => ss_links($pdo),
        'courses' => ss_courses($pdo),
        'overview' => ss_overview($pdo),
        'sitter' => ss_sitter($pdo, safe_int($get['id'] ?? 0), !empty($get['colis'])),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}

function ss_animal(PDO $pdo, int $id): array
{
    $pet = function_exists('pet_row') ? pet_row($pdo, $id) : null;
    if (!$pet) { throw new RuntimeException('Animal introuvable.'); }
    $ro = ss_ro();
    $rows = [];
    if (db_table_exists($pdo, 'animal_care_log')) {
        $s = $pdo->prepare('SELECT * FROM animal_care_log WHERE pet_id=? ORDER BY d_iso, id'); $s->execute([$id]);
        $rows = array_map(static fn($r) => ss_out($r, $ro), $s->fetchAll(PDO::FETCH_ASSOC));
    }
    // 🚶 un trajet GPS importé compte comme une promenade (le suivi le garde : animal_gps_imports)
    $gps = [];
    if (db_table_exists($pdo, 'animal_gps_imports')) {
        $s = $pdo->prepare('SELECT id, filename, first_t, last_t, km FROM animal_gps_imports WHERE pet_id=? ORDER BY first_t'); $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $g) {
            $t0 = (int) $g['first_t']; $t1 = (int) $g['last_t']; if ($t0 <= 0) { continue; }
            $gps[] = ['id' => (int) $g['id'], 'iso' => date_ici('Y-m-d', $t0), 'minutes' => $t1 > $t0 ? (int) round(($t1 - $t0) / 60) : 0, 'km' => $g['km'] !== null ? round((float) $g['km'], 2) : null, 'name' => (string) $g['filename']];
        }
    }
    $d = $pet['d'] ?? [];
    return ['id' => $id, 'ro' => $ro, 'rows' => $rows, 'gps' => $gps, 'media' => (object) ss_media($pdo, $rows),
        'reminders' => (object) ss_reminders($pdo, ["vac:$id:", "worm:$id:", "food:$id:", "heat:$id:"]),
        'pet' => ['title' => function_exists('pet_title') ? pet_title($d) : '', 'species' => (string) ($d['species'] ?? ''), 'sex' => (string) ($d['sex'] ?? ''), 'breed' => (string) ($d['breed'] ?? '')]];
}

/** ⏰ Rappels : les rappels faits par les soins (« Fait » ouvre le soin pré-rempli) — n° du rappel → clé et animal */
function ss_links(PDO $pdo): array
{
    $out = [];
    foreach (ss_reminders($pdo, ['vac:', 'worm:', 'food:', 'heat:']) as $key => $r) {
        $p = explode(':', $key); $out[(string) $r['id']] = ['key' => $key, 'kind' => $p[0], 'pet_id' => (int) ($p[1] ?? 0), 'done' => $r['done'], 'title' => $r['title']];
    }
    return ['links' => (object) $out];
}

/** 🧩 Pour les widgets (heritage-suivi-nature.js) : rappels de soins à venir, œufs et promenades des 7 derniers jours. Lecture seule. */
function ss_overview(PDO $pdo): array
{
    $from = date_ici('Y-m-d', strtotime('-6 days')); $pets = []; $pet = static function (int $pid) use ($pdo, &$pets): void {
        if ($pid && !isset($pets[$pid]) && function_exists('pet_row')) { $r = pet_row($pdo, $pid); if ($r) { $pets[$pid] = ['id' => $pid, 'title' => pet_title($r['d']), 'species' => (string) ($r['d']['species'] ?? ''), 'deceased' => !empty($r['d']['deceased']) || !empty($r['d']['death_date'])]; } }
    };
    $rem = [];
    foreach (ss_reminders($pdo, ['vac:', 'worm:', 'food:']) as $key => $r) {
        if ($r['done']) { continue; }
        $p = explode(':', $key); $pid = (int) ($p[1] ?? 0); $pet($pid);
        $rem[] = ['key' => $key, 'kind' => $p[0], 'pet_id' => $pid, 'due' => $r['due'], 'title' => $r['title'], 'id' => $r['id']];
    }
    usort($rem, static fn($a, $b) => strcmp($a['due'], $b['due']));
    $eggs = []; $walks = [];
    if (db_table_exists($pdo, 'animal_care_log')) {
        $s = $pdo->prepare("SELECT pet_id, kind, d_iso, data_json FROM animal_care_log WHERE kind IN ('egg','walk') AND d_iso>=? ORDER BY d_iso"); $s->execute([$from]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $d = json_decode((string) $r['data_json'], true) ?: []; $pid = (int) $r['pet_id']; $pet($pid);
            if ($r['kind'] === 'egg') { $eggs[] = ['pet_id' => $pid, 'iso' => $r['d_iso'], 'n' => (int) ($d['n'] ?? 0)]; }
            else { $walks[] = ['pet_id' => $pid, 'iso' => $r['d_iso'], 'minutes' => (float) ($d['minutes'] ?? 0), 'km' => (float) ($d['km'] ?? 0), 'gps' => false]; }
        }
    }
    if (db_table_exists($pdo, 'animal_gps_imports')) {
        $s = $pdo->prepare('SELECT pet_id, first_t, last_t, km FROM animal_gps_imports WHERE first_t>=?'); $s->execute([strtotime($from . ' 00:00:00')]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $g) {
            $t0 = (int) $g['first_t']; $t1 = (int) $g['last_t']; $pid = (int) $g['pet_id']; $pet($pid);
            $walks[] = ['pet_id' => $pid, 'iso' => date_ici('Y-m-d', $t0), 'minutes' => $t1 > $t0 ? (int) round(($t1 - $t0) / 60) : 0, 'km' => $g['km'] !== null ? round((float) $g['km'], 2) : 0, 'gps' => true];
        }
    }
    $c = ss_courses($pdo);
    foreach ($c['courses'] as $r) { $pet((int) $r['pet_id']); }
    return ['from' => $from, 'reminders' => array_slice($rem, 0, 60), 'eggs' => $eggs, 'walks' => $walks, 'courses' => $c['courses'], 'pets' => (object) $pets];
}

/** 💊 Les traitements en cours de tous les animaux (pour le widget santé) */
function ss_courses(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'animal_care_log')) { return ['courses' => [], 'pets' => (object) []]; }
    $from = date_ici('Y-m-d', strtotime('-400 days'));
    $s = $pdo->prepare("SELECT * FROM animal_care_log WHERE kind='course' AND d_iso>=? ORDER BY d_iso DESC, id DESC LIMIT 300"); $s->execute([$from]);
    $rows = array_map(static fn($r) => ss_out($r, true), $s->fetchAll(PDO::FETCH_ASSOC));
    $pets = [];
    foreach (array_unique(array_column($rows, 'pet_id')) as $pid) { $r = function_exists('pet_row') ? pet_row($pdo, (int) $pid) : null; if ($r) { $pets[(int) $pid] = ['id' => (int) $pid, 'title' => pet_title($r['d']), 'species' => (string) ($r['d']['species'] ?? '')]; } }
    return ['courses' => $rows, 'pets' => (object) $pets];
}

/**
 * 🐕 La fiche pour celui qui garde. Pour un colis (colis=1) : rien sur les personnes (maîtres, vétérinaire, contacts) sans la
 * case « elles sont d'accord » cochée dans la fiche, jamais rien sur les petits ni leurs adoptants.
 */
function ss_sitter(PDO $pdo, int $id, bool $colis): array
{
    if ($colis && ss_ro()) { throw new RuntimeException('Mode consultation : pas de colis.'); }
    $pet = function_exists('pet_row') ? pet_row($pdo, $id) : null;
    if (!$pet) { throw new RuntimeException('Animal introuvable.'); }
    $d = $pet['d'] ?? [];
    $sheet = [];
    if (db_table_exists($pdo, 'animal_care_log')) {
        $s = $pdo->prepare("SELECT data_json FROM animal_care_log WHERE pet_id=? AND kind='sitter' ORDER BY id DESC LIMIT 1"); $s->execute([$id]);
        $sheet = json_decode((string) $s->fetchColumn(), true) ?: []; $s->closeCursor();
    }
    $people = !$colis || !empty($sheet['consent']);
    $keep = ['meals', 'habits', 'care', 'dont', 'walks', 'other'];
    $out = ['format' => 'lcnda-garde', 'version' => 1, 'title' => pet_title($d), 'species' => (string) ($d['species'] ?? ''), 'breed' => (string) ($d['breed'] ?? ''), 'sex' => (string) ($d['sex'] ?? ''),
        'birth_date' => (string) ($d['birth_date'] ?? ''), 'microchip' => (string) ($d['microchip'] ?? ''), 'allergies' => (string) ($d['allergies'] ?? ''), 'food' => (string) ($d['food'] ?? '')];
    foreach ($keep as $k) { $out[$k] = mb_substr((string) ($sheet[$k] ?? ''), 0, 2000); }
    $out['people'] = $people;
    if ($people) {
        $out['vet'] = mb_substr((string) (($sheet['vet'] ?? '') ?: ($d['vet'] ?? '')), 0, 400);
        $out['contacts'] = mb_substr((string) ($sheet['contacts'] ?? ''), 0, 1000);
        $out['owners'] = array_values(array_filter(array_map(static fn($o) => (string) ($o['name'] ?? ''), $d['owners'] ?? [])));
    }
    return ['sheet' => $out, 'consent' => !empty($sheet['consent'])];
}

/** 🎂 Les anniversaires des animaux en vie pour 🗓️ Mon agenda (lib/calendars.php) : cette année et la suivante */
function ss_agenda_items(PDO $pdo): array
{
    $out = [];
    if (!db_table_exists($pdo, 'pets')) { return $out; }
    $y = (int) date_ici('Y');
    foreach ($pdo->query('SELECT id, data_json FROM pets')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $d = json_decode((string) $r['data_json'], true) ?: [];
        if (!empty($d['deceased']) || trim((string) ($d['death_date'] ?? '')) !== '') { continue; }
        $b = ss_iso($d['birth_date'] ?? ''); if ($b === '') { continue; }
        [$by, $bm, $bd] = array_map('intval', explode('-', $b));
        foreach ([$y, $y + 1] as $yy) {
            if ($yy <= $by) { continue; }
            $dd = ($bm === 2 && $bd === 29 && !checkdate(2, 29, $yy)) ? 28 : $bd;
            $name = function_exists('pet_title') ? pet_title($d) : 'Animal';
            $out[] = ['src' => 'pet_bday', 'id' => (int) $r['id'], 'title' => '🎂 ' . $name . ' (' . ($yy - $by) . ')', 'start' => sprintf('%04d-%02d-%02d', $yy, $bm, $dd), 'end' => '', 'sub' => (string) ($d['breed'] ?? ''), 'done' => false];
        }
    }
    return $out;
}

/* ───────────── écriture ───────────── */
function suivi_soins_write(PDO $pdo, array $data): array
{
    ss_schema($pdo);
    $op = (string) ($data['op'] ?? '');
    return match ($op) {
        'save' => ss_save($pdo, $data),
        'delete' => ss_delete($pdo, $data),
        'restore' => ss_restore($pdo, $data),
        default => throw new RuntimeException('Action inconnue.'),
    };
}

function ss_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $kind = (string) ($d['kind'] ?? '');
    if (!in_array($kind, SS_KINDS, true)) { throw new RuntimeException('Sorte de ligne inconnue.'); }
    $pet = safe_int($d['pet_id'] ?? 0); suivi_need_pet($pdo, $pet);
    $iso = ss_iso($d['date'] ?? '');
    if ($iso === '' && $kind !== 'sitter' && $kind !== 'skill') { throw new RuntimeException('Donne la date.'); }
    $clean = ss_clean(is_array($d['data'] ?? null) ? $d['data'] : []);
    $json = json_encode($clean ?: (object) [], JSON_UNESCAPED_UNICODE);
    if (strlen((string) $json) > 60000) { throw new RuntimeException('Trop de choses dans une seule ligne.'); }
    $priv = $kind === 'pup' ? suivi_txt($d['adopter'] ?? '', 300) : '';
    if ($kind === 'sitter' && !$id) { // une seule fiche de garde par animal
        $s = $pdo->prepare("SELECT id FROM animal_care_log WHERE pet_id=? AND kind='sitter' ORDER BY id DESC LIMIT 1"); $s->execute([$pet]); $id = (int) $s->fetchColumn(); $s->closeCursor();
    }
    if ($id) {
        $before = ss_row($pdo, $id); if (!$before || (int) $before['pet_id'] !== $pet) { throw new RuntimeException('Ligne introuvable.'); }
        $keepPriv = $kind === 'pup' && !array_key_exists('adopter', $d) ? (string) $before['private_text'] : $priv;
        $pdo->prepare('UPDATE animal_care_log SET kind=?, d_iso=?, data_json=?, private_text=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$kind, $iso, $json, $keepPriv, $id]);
        unset($before['private_text']);
        log_change($pdo, 'animal_care', $id, 'update', 'Suivi des animaux : ligne modifiée (' . $kind . ')', $before);
    } else {
        $pdo->prepare('INSERT INTO animal_care_log(pet_id, kind, d_iso, data_json, private_text) VALUES(?,?,?,?,?)')->execute([$pet, $kind, $iso, $json, $priv]);
        $id = (int) $pdo->lastInsertId();
        log_change($pdo, 'animal_care', $id, 'create', 'Suivi des animaux : ' . $kind . ($iso ? ' (' . $iso . ')' : ''));
    }
    return ['id' => $id, 'kind' => $kind, 'iso' => $iso];
}

/** supprimer : la ligne gardée au journal (sans le nom de l'adoptant, gardé à part pour « ↶ Annuler ») */
function ss_delete(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $row = ss_row($pdo, $id); if (!$row) { throw new RuntimeException('Déjà supprimé.'); }
    $priv = (string) $row['private_text'];
    $pdo->prepare('DELETE FROM animal_care_log WHERE id=?')->execute([$id]);
    $logged = $row; $logged['private_text'] = '';
    log_change($pdo, 'animal_care', $id, 'delete', 'Suppression dans le suivi des animaux', $logged);
    if ($priv !== '') { // 🔒 le nom de l'adoptant n'entre pas dans le journal : il attend « ↶ Annuler » dans une petite table à part
        $pdo->exec("CREATE TABLE IF NOT EXISTS animal_care_private (care_id INTEGER PRIMARY KEY, private_text TEXT NOT NULL DEFAULT '')");
        $pdo->prepare('INSERT OR REPLACE INTO animal_care_private(care_id, private_text) VALUES(?,?)')->execute([$id, $priv]);
    }
    return ['id' => $id, 'kind' => (string) $row['kind']];
}
function ss_restore(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    if (ss_row($pdo, $id)) { return ['id' => $id, 'already' => true]; }
    $s = $pdo->prepare("SELECT before_json FROM change_log WHERE action='delete' AND entity_type='animal_care' AND entity_id=? ORDER BY id DESC LIMIT 1"); $s->execute([$id]);
    $row = json_decode((string) $s->fetchColumn(), true); $s->closeCursor();
    if (!is_array($row) || (int) ($row['id'] ?? 0) !== $id) { throw new RuntimeException('Cette suppression n’a pas été trouvée dans le journal.'); }
    $priv = '';
    if (db_table_exists($pdo, 'animal_care_private')) { $p = $pdo->prepare('SELECT private_text FROM animal_care_private WHERE care_id=?'); $p->execute([$id]); $priv = (string) $p->fetchColumn(); $p->closeCursor(); $pdo->prepare('DELETE FROM animal_care_private WHERE care_id=?')->execute([$id]); }
    $pdo->prepare('INSERT INTO animal_care_log(id, pet_id, kind, d_iso, data_json, private_text, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?)')
        ->execute([$id, (int) $row['pet_id'], (string) $row['kind'], (string) $row['d_iso'], (string) $row['data_json'], $priv, (string) ($row['created_at'] ?? date('Y-m-d H:i:s')), date('Y-m-d H:i:s')]);
    log_change($pdo, 'animal_care', $id, 'restore', 'Suppression annulée (suivi des animaux)');
    return ['id' => $id];
}
