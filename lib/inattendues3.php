<?php
declare(strict_types=1);

/**
 * 💡 Idées inattendues, 3e série (maquette validée docs/design/idees-inattendues-3.html) : ce que le serveur sait faire.
 *  ⏳ Urgence mémoire (les proches âgés vivants sans entretien, enregistrement, questionnaire ni visite notée) ·
 *  🖥️ Sauvegarde vers un autre ordinateur de la maison (envoi d'une copie CHIFFRÉE à une autre app LCNDA du réseau local ; réception
 *     coupée au départ ; sauvegarde-recue.php pour l'ordinateur qui reçoit) · 🗂️ le lieu de prise d'une photo (lieu connu le plus
 *     proche, sinon la commune, d'après les données de l'app, sans Internet) · 📝 Ma vie, racontée par moi (gardée ici, jamais montrée
 *     en consultation) · 📊 Mes chiffres de recherche et 🏅 médailles (comptes par mois et par jour) · 🎯 les fiches sans source pour
 *     le défi du jour · 🏆 le concours des cousins (fichier d'un cousin comparé dans une base TEMPORAIRE, lib/merge.php ; seuls les
 *     nombres sont gardés, jamais les noms reçus).
 * Écrans : assets/js/app-inattendues3.js, heritage-inattendues3.js ; calculs : app-inattendues3-core.js ; essai : tests/test-inattendues-3.js.
 *
 * GET  api.php?action=inat3&op=urgence|nearest|stats|defi|mavie|contest|lan    n'écrit jamais (sans table : des listes vides)
 * POST api.php?action=inat3_write {op}                                          les tables sont créées ici, à la demande
 *
 * 🔒 Rien en consultation ni pour un appareil invité du réseau (locked) ; aucune donnée ne part sur Internet : la seule connexion est
 *    l'envoi de la sauvegarde, et seulement vers une adresse IP du réseau de la maison (10/8, 172.16/12, 192.168/16, fc00::/7,
 *    fe80::/10) — jamais un nom d'hôte, jamais une adresse publique, jamais une redirection suivie.
 */

const I3_LAN_CHUNK = 4 * 1024 * 1024;          // un morceau envoyé
const I3_LAN_MAX = 2 * 1024 * 1024 * 1024;      // une copie reçue, au plus
const I3_CONTEST_MAX = 200 * 1024 * 1024;       // un fichier de cousin, au plus

function i3_ro(): bool
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { return true; }
    return function_exists('lan_device') && lan_device() !== null;
}
function i3_has(PDO $pdo, string $t): bool { return db_table_exists($pdo, $t); }
function i3_cols(PDO $pdo, string $t): array
{
    if (!i3_has($pdo, $t)) { return []; }
    return array_column($pdo->query('PRAGMA table_info(' . $t . ')')->fetchAll(PDO::FETCH_ASSOC), 'name');
}
function i3_fold(string $s): string { return trim((string) preg_replace('/[^a-z0-9]+/', ' ', strtolower(function_exists('ascii_fold') ? ascii_fold($s) : $s))); }

function i3_schema(PDO $pdo): void
{
    static $done = null;
    if ($done === $pdo) { return; }
    $done = $pdo;
    $pdo->exec("CREATE TABLE IF NOT EXISTS i3_docs (k TEXT PRIMARY KEY, data_json TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i3_contests (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', start_date TEXT NOT NULL DEFAULT '', end_date TEXT NOT NULL DEFAULT '',
        prize TEXT NOT NULL DEFAULT '', deleted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS i3_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, contest_id INTEGER NOT NULL, cousin TEXT NOT NULL DEFAULT '', file TEXT NOT NULL DEFAULT '',
        acts INTEGER NOT NULL DEFAULT 0, photos INTEGER NOT NULL DEFAULT 0, ancestors INTEGER NOT NULL DEFAULT 0, facts INTEGER NOT NULL DEFAULT 0,
        deleted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_i3_entries_contest ON i3_entries(contest_id, deleted)');
}

/* ═════════ ⏳ Urgence mémoire ═════════ */
/** les proches âgés (vivants, nés il y a au moins $min ans, sans décès noté) dont la mémoire n'a encore rien gardé */
function i3_urgence(PDO $pdo, int $min, string $today): array
{
    $min = max(60, min(100, $min));
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $today)) { $today = date('Y-m-d'); }
    $ty = (int) substr($today, 0, 4);
    $pc = i3_cols($pdo, 'persons');
    $kind = in_array('kind', $pc, true) ? "AND COALESCE(p.kind,'human')<>'animal'" : '';
    $rows = $pdo->query("SELECT p.id, p.first_name, p.last_name, p.gender, p.living_status,
            (SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year IS NOT NULL ORDER BY t.gedcom_tag='BIRT' DESC LIMIT 1) AS by,
            (SELECT e.sort_date FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag='BIRT' LIMIT 1) AS bd,
            (SELECT count(*) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI','CREM')) AS dead
        FROM persons p WHERE p.living_status<>'deceased' $kind")->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $r) {
        if ((int) $r['dead'] > 0 || $r['by'] === null) { continue; }
        $by = (int) $r['by']; $age = $ty - $by;
        if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $r['bd'], $m) && (int) $m[2] > 0 && (int) $m[3] > 0) { $age = $ty - (int) $m[1] - ((substr($today, 5) < $m[2] . '-' . $m[3]) ? 1 : 0); }
        // ni trop jeune, ni sans doute disparu sans que le décès soit noté (au-delà de 105 ans, il faut l'avoir marqué « vivant »)
        if ($age < $min || $age > 112 || ($age > 105 && $r['living_status'] !== 'living')) { continue; }
        $out[(int) $r['id']] = ['id' => (int) $r['id'], 'name' => trim($r['first_name'] . ' ' . $r['last_name']), 'first' => trim((string) $r['first_name']), 'gender' => (string) $r['gender'], 'age' => $age, 'by' => $by,
            'has' => ['interview' => 0, 'audio' => 0, 'questionnaire' => 0, 'visits' => 0], 'themes' => []];
    }
    if (!$out) { return ['min' => $min, 'people' => [], 'kept' => 0]; }
    $ids = implode(',', array_keys($out));
    if (i3_has($pdo, 'tresor_items')) {
        foreach ($pdo->query("SELECT person_id, data_json FROM tresor_items WHERE kind='interview' AND person_id IN ($ids)") as $r) {
            $p = (int) $r['person_id']; $out[$p]['has']['interview']++;
            $d = json_decode((string) $r['data_json'], true);
            foreach ((array) ($d['chapters'] ?? []) as $c) { if (is_array($c) && isset($c['q'])) { $out[$p]['themes'][] = mb_substr((string) $c['q'], 0, 200); } }
        }
    }
    if (i3_has($pdo, 'media_links') && i3_has($pdo, 'media')) {
        $mc = i3_cols($pdo, 'media'); $type = in_array('media_type', $mc, true) ? "m.media_type IN ('audio','video')" : "lower(m.filename) GLOB '*.[mwoa][pagv4][34vgac]*'";
        foreach ($pdo->query("SELECT l.entity_id AS pid, count(*) AS n FROM media_links l JOIN media m ON m.id=l.media_id WHERE l.entity_type='person' AND l.entity_id IN ($ids) AND $type GROUP BY l.entity_id") as $r) { $out[(int) $r['pid']]['has']['audio'] += (int) $r['n']; }
    }
    if (i3_has($pdo, 'family_questionnaires')) {
        $qc = i3_cols($pdo, 'family_questionnaires');
        foreach ($pdo->query("SELECT person_id, count(*) AS n FROM family_questionnaires WHERE person_id IN ($ids) GROUP BY person_id") as $r) { $out[(int) $r['person_id']]['has']['questionnaire'] += (int) $r['n']; }
        if (in_array('recipient_name', $qc, true)) {
            $names = []; foreach ($out as $id => $p) { $names[i3_fold($p['name'])] = $id; }
            foreach ($pdo->query("SELECT recipient_name FROM family_questionnaires WHERE recipient_name<>''") as $r) { $k = i3_fold((string) $r['recipient_name']); if (isset($names[$k])) { $out[$names[$k]]['has']['questionnaire']++; } }
        }
    }
    // 🃏 la carte à tampons des visites aux aînés (heritage-tresors-lot30.js) : le nom écrit sur la carte
    if (i3_has($pdo, 'tresor_brouillons')) {
        $st = $pdo->prepare("SELECT data_json FROM tresor_brouillons WHERE kind='tampons'"); $st->execute(); $raw = $st->fetchColumn(); $st->closeCursor();
        $d = json_decode((string) $raw, true);
        foreach ((array) ($d['cards'] ?? []) as $c) {
            $e = i3_fold((string) ($c['elder'] ?? '')); if ($e === '' || empty($c['stamps'])) { continue; }
            foreach ($out as $id => $p) { $f = i3_fold($p['name']); $fn = i3_fold($p['first']); if ($e === $f || ($fn !== '' && str_contains(' ' . $e . ' ', ' ' . $fn . ' ') && str_contains(' ' . $e . ' ', ' ' . i3_fold(explode(' ', $p['name'])[count(explode(' ', $p['name'])) - 1]) . ' '))) { $out[$id]['has']['visits'] += count((array) $c['stamps']); } }
        }
    }
    // d'abord ceux dont rien n'est gardé (ni entretien, ni son, ni questionnaire), les plus âgés en tête ; puis ceux dont une partie l'est
    foreach ($out as &$p) { $p['none'] = !$p['has']['interview'] && !$p['has']['audio'] && !$p['has']['questionnaire']; $p['themes'] = array_values(array_unique($p['themes'])); } unset($p);
    $people = array_values($out);
    usort($people, static fn($a, $b) => ($b['none'] <=> $a['none']) ?: ($b['age'] <=> $a['age']) ?: strcmp($a['name'], $b['name']));
    return ['min' => $min, 'people' => $people, 'kept' => count(array_filter($people, static fn($p) => !$p['none']))];
}

/* ═════════ 🗂️ le lieu de prise d'une photo (sans Internet) ═════════ */
/** pts : « lat,lng;lat,lng » → [{name, km, base}|null] — d'abord un lieu de ta généalogie (moins de 10 km), sinon la commune */
function i3_nearest(PDO $pdo, string $pts): array
{
    require_once __DIR__ . '/picker.php';
    $out = [];
    foreach (array_slice(explode(';', $pts), 0, 300) as $one) {
        if (!preg_match('/^\s*(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)\s*$/', $one, $m) || abs((float) $m[1]) > 90 || abs((float) $m[2]) > 180) { $out[] = null; continue; }
        $best = null;
        try {
            foreach (picker_places_near($pdo, (float) $m[1], (float) $m[2], 1) as $g) {
                $it = $g['items'][0] ?? null; if (!$it) { continue; }
                $k = (float) ($it['distance_km'] ?? 999);
                if ($g['key'] === 'base' && $k <= 10) { $best = ['name' => (string) $it['name'], 'km' => round($k, 1), 'base' => true]; break; }
                if ($g['key'] === 'fr' && $k <= 25) { $best = ['name' => (string) $it['name'], 'km' => round($k, 1), 'base' => false]; break; }
            }
        } catch (Throwable $_) {}
        $out[] = $best;
    }
    return $out;
}

/* ═════════ 📊 Mes chiffres de recherche (et 🏅 les faits des médailles) ═════════ */
function i3_stats(PDO $pdo): array
{
    $months = []; $days = [];
    $add = static function (string $kind, string $sql) use ($pdo, &$months, &$days): void {
        foreach ($pdo->query($sql) as $r) {
            $d = (string) $r['d']; if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d)) { continue; }
            $n = (int) $r['n']; $m = substr($d, 0, 7);
            $months[$m][$kind] = ($months[$m][$kind] ?? 0) + $n;
            if ($d >= date('Y-m-d', strtotime('-400 days'))) { $days[$d][$kind] = ($days[$d][$kind] ?? 0) + $n; }
        }
    };
    $pk = in_array('kind', i3_cols($pdo, 'persons'), true) ? "WHERE COALESCE(kind,'human')<>'animal'" : '';
    $add('persons', "SELECT substr(created_at,1,10) AS d, count(*) AS n FROM persons $pk GROUP BY d");
    if (in_array('created_at', i3_cols($pdo, 'events'), true)) { $add('events', 'SELECT substr(created_at,1,10) AS d, count(*) AS n FROM events GROUP BY d'); }
    if (in_array('created_at', i3_cols($pdo, 'sources'), true)) { $add('sources', 'SELECT substr(created_at,1,10) AS d, count(*) AS n FROM sources GROUP BY d'); }
    if (in_array('created_at', i3_cols($pdo, 'media'), true)) { $add('media', 'SELECT substr(created_at,1,10) AS d, count(*) AS n FROM media GROUP BY d'); }
    if (i3_has($pdo, 'act_transcriptions')) { $add('acts', "SELECT substr(created_at,1,10) AS d, count(*) AS n FROM act_transcriptions WHERE trim(body)<>'' GROUP BY d"); }
    if (i3_has($pdo, 'archive_digest_entries') && in_array('created_at', i3_cols($pdo, 'archive_digest_entries'), true)) { $add('acts', 'SELECT substr(created_at,1,10) AS d, count(*) AS n FROM archive_digest_entries GROUP BY d'); }
    $visits = 0;
    if (i3_has($pdo, 'archive_visit_plans')) {
        $vc = i3_cols($pdo, 'archive_visit_plans');
        $doneCol = in_array('done_at', $vc, true) ? "COALESCE(done_at,'')<>''" : '0';
        $dateCol = in_array('visit_date', $vc, true) ? 'visit_date' : 'created_at';
        $add('visits', "SELECT substr($dateCol,1,10) AS d, count(*) AS n FROM archive_visit_plans WHERE $doneCol OR (substr($dateCol,1,10)<>'' AND substr($dateCol,1,10)<=date('now')) GROUP BY d");
        $visits = (int) $pdo->query("SELECT count(*) FROM archive_visit_plans WHERE $doneCol OR (substr($dateCol,1,10)<>'' AND substr($dateCol,1,10)<=date('now'))")->fetchColumn();
    }
    ksort($months); ksort($days);
    // 🏅 les faits des médailles
    $latin = 0;
    if (i3_has($pdo, 'act_transcriptions')) {
        $q = $pdo->query("SELECT body, data_json FROM act_transcriptions WHERE trim(body)<>'' ORDER BY id LIMIT 3000");
        foreach ($q as $r) {
            $b = mb_strtolower((string) $r['body']);
            if (preg_match('/"(?:lang|langue|language)"\s*:\s*"(?:la|lat|latin)"/i', (string) $r['data_json']) || preg_match_all('/\b(?:anno domini|baptizavi|baptizatus|baptizata|natum|natam|filium|filiam|legitimum|legitimam|uxoris|patrinus|matrina|parochiae|sepultus|sepulta|matrimonio|coniunxi|die mensis|eodem die)\b/u', $b) >= 2) { $latin++; break; }
        }
        $q = null;
    }
    $count = static fn(string $sql): int => (int) $pdo->query($sql)->fetchColumn();
    $interviews = i3_has($pdo, 'tresor_items') ? $count("SELECT count(*) FROM tresor_items WHERE kind='interview'") : 0;
    $facts = ['persons' => $count("SELECT count(*) FROM persons $pk"), 'sources' => i3_has($pdo, 'sources') ? $count('SELECT count(*) FROM sources') : 0,
        'acts' => i3_has($pdo, 'act_transcriptions') ? $count("SELECT count(*) FROM act_transcriptions WHERE trim(body)<>''") : 0, 'latin' => $latin, 'visits' => $visits,
        'census' => i3_has($pdo, 'census_records') ? $count('SELECT count(*) FROM census_records') : 0, 'media' => i3_has($pdo, 'media') ? $count('SELECT count(*) FROM media') : 0,
        'interviews' => $interviews];
    return ['months' => $months, 'days' => $days, 'facts' => $facts];
}

/* ═════════ 🎯 les fiches sans source (pour le défi du jour) ═════════ */
function i3_unsourced(PDO $pdo): array
{
    if (!i3_has($pdo, 'source_links')) { return []; }
    $priv = in_array('is_private', i3_cols($pdo, 'persons'), true) ? 'AND COALESCE(p.is_private,0)=0' : '';
    $ids = $pdo->query("SELECT p.id FROM persons p WHERE p.living_status<>'living' $priv
        AND NOT EXISTS (SELECT 1 FROM source_links s WHERE s.entity_type='person' AND s.entity_id=p.id)
        AND NOT EXISTS (SELECT 1 FROM source_links s JOIN events e ON e.id=s.entity_id WHERE s.entity_type='event' AND e.person_id=p.id)
        AND EXISTS (SELECT 1 FROM events e WHERE e.person_id=p.id) LIMIT 3000")->fetchAll(PDO::FETCH_COLUMN);
    return array_map('intval', $ids);
}

/* ═════════ 📝 Ma vie, racontée par moi ═════════ */
function i3_doc_get(PDO $pdo, string $k): array
{
    if (!i3_has($pdo, 'i3_docs')) { return []; }
    $s = $pdo->prepare('SELECT data_json FROM i3_docs WHERE k=?'); $s->execute([$k]); $raw = $s->fetchColumn(); $s->closeCursor();
    $d = json_decode((string) $raw, true);
    return is_array($d) ? $d : [];
}
/** Ma vie : {answers: {clé: texte}, photos: {période: [media ids]}, title, author} — bornée, texte seulement */
function i3_mavie_clean(array $d): array
{
    $ans = [];
    foreach ((array) ($d['answers'] ?? []) as $k => $v) { if (preg_match('/^[a-z]{2,12}\.\d{1,2}$|^[a-z]{2,12}\.x\d{1,2}$/', (string) $k) && is_string($v) && trim($v) !== '') { $ans[(string) $k] = mb_substr($v, 0, 12000); } if (count($ans) >= 400) { break; } }
    $ph = [];
    foreach ((array) ($d['photos'] ?? []) as $k => $list) { if (preg_match('/^[a-z]{2,12}$/', (string) $k)) { $ph[(string) $k] = array_slice(array_values(array_unique(array_filter(array_map('intval', (array) $list), static fn($x) => $x > 0))), 0, 24); } }
    $own = [];
    foreach ((array) ($d['own'] ?? []) as $k => $list) { if (preg_match('/^[a-z]{2,12}$/', (string) $k)) { $own[(string) $k] = array_slice(array_values(array_filter(array_map(static fn($q) => mb_substr(trim((string) $q), 0, 300), (array) $list))), 0, 20); } }
    return ['answers' => $ans, 'photos' => $ph, 'own' => $own, 'title' => mb_substr(trim((string) ($d['title'] ?? '')), 0, 160), 'author' => mb_substr(trim((string) ($d['author'] ?? '')), 0, 160)];
}

/* ═════════ 🏆 le concours des cousins ═════════ */
function i3_contest_get(PDO $pdo): array
{
    if (!i3_has($pdo, 'i3_contests')) { return ['contests' => [], 'entries' => []]; }
    $c = $pdo->query('SELECT id, name, start_date AS start, end_date AS "end", prize, created_at FROM i3_contests WHERE deleted=0 ORDER BY id DESC LIMIT 50')->fetchAll(PDO::FETCH_ASSOC);
    $e = $pdo->query('SELECT id, contest_id, cousin, file, acts, photos, ancestors, facts, created_at FROM i3_entries WHERE deleted=0 ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
    foreach ($c as &$x) { $x['id'] = (int) $x['id']; } unset($x);
    foreach ($e as &$x) { foreach (['id', 'contest_id', 'acts', 'photos', 'ancestors', 'facts'] as $k) { $x[$k] = (int) $x[$k]; } } unset($x);
    return ['contests' => $c, 'entries' => $e];
}
/** le fichier d'un cousin → {acts, photos, ancestors, facts} : comparé à la base dans une base temporaire (lib/merge.php), puis effacé */
function i3_contest_count(PDO $main, string $file, string $name): array
{
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    $photos = 0; $acts = 0; $gedFile = ''; $tmpGed = ''; $colisPersons = [];
    $isImg = static fn(string $n): bool => (bool) preg_match('/\.(jpe?g|png|gif|webp|tiff?|heic|avif)$/i', $n);
    if (in_array($ext, ['zip', 'lcnda-colis'], true)) {
        $zip = new ZipArchive();
        if ($zip->open($file) !== true) { throw new LcndaBadInput(i18n_t('Fichier illisible : ce n’est pas une archive.')); }
        $mine = [];
        if (i3_has($main, 'media')) { foreach ($main->query('SELECT filename FROM media') as $r) { $mine[strtolower(basename((string) $r['filename']))] = true; } }
        for ($i = 0; $i < min($zip->numFiles, 5000); $i++) {
            $st = $zip->statIndex($i); $n = (string) ($st['name'] ?? '');
            if ($n === '' || str_contains($n, '..') || str_starts_with($n, '/') || str_ends_with($n, '/')) { continue; }
            $b = strtolower(basename($n));
            if (str_starts_with($n, 'v/')) { continue; } // vignettes du colis
            if ($isImg($b)) { if (!isset($mine[$b])) { $photos++; } continue; }
            if (preg_match('/\.pdf(\.p\d+)?$/', $b)) { $acts++; continue; }
            if ($gedFile === '' && preg_match('/\.(ged|gedcom)$/', $b) && (int) ($st['size'] ?? 0) < 80 * 1024 * 1024) {
                $tmpGed = merge_dir() . '/' . bin2hex(random_bytes(8)) . '.ged';
                if (@file_put_contents($tmpGed, (string) $zip->getFromIndex($i)) !== false) { $gedFile = $tmpGed; }
            }
            if ($b === 'colis-global.json' && (int) ($st['size'] ?? 0) < 20 * 1024 * 1024) {
                $g = json_decode((string) $zip->getFromIndex($i), true);
                foreach ((array) ($g['persons'] ?? []) as $p) { if (is_array($p) && empty($p['living'])) { $colisPersons[] = (string) ($p['name'] ?? trim(($p['first_name'] ?? '') . ' ' . ($p['last_name'] ?? ''))); } }
            }
        }
        $zip->close();
    } elseif (in_array($ext, ['ged', 'gedcom'], true)) { $gedFile = $file; }
    else { throw new LcndaBadInput(i18n_t('Choisis un fichier GEDCOM (.ged), une branche partagée ou un colis (.zip, .lcnda-colis).')); }
    $ancestors = 0; $facts = 0;
    $minePeople = merge_person_profiles($main);
    if ($gedFile !== '') {
        try {
            [$token, $tmp] = merge_temp_import($gedFile, 'ged');
            try {
                $rows = merge_candidates(merge_person_profiles($tmp), $minePeople);
                foreach ($rows as $r) {
                    $p = $r['person'];
                    $old = ($p['death'] ?? '') !== '' || (preg_match('/(\d{4})/', (string) ($p['birth'] ?? ''), $m) && (int) $m[1] < (int) date('Y') - 100);
                    if ($r['proposal'] === 'new') { if ($old) { $ancestors++; } }
                    else { $facts += count($r['missing']); }
                }
                $mineSrc = [];
                if (i3_has($main, 'sources')) { foreach ($main->query('SELECT title FROM sources') as $s) { $mineSrc[i3_fold((string) $s['title'])] = true; } }
                foreach ($tmp->query('SELECT title FROM sources') as $s) { $k = i3_fold((string) $s['title']); if ($k !== '' && !isset($mineSrc[$k])) { $acts++; $mineSrc[$k] = true; } }
                if (i3_has($tmp, 'media')) { foreach ($tmp->query('SELECT filename FROM media') as $mm) { if ($isImg((string) $mm['filename'])) { $photos++; } } }
            } finally { $tmp = null; @unlink(merge_dir() . '/' . $token . '.sqlite'); foreach (glob(merge_dir() . '/' . $token . '.sqlite-*') ?: [] as $f) { @unlink($f); } }
        } finally { if ($tmpGed !== '') { @unlink($tmpGed); } }
    }
    if ($colisPersons) {
        $known = []; foreach ($minePeople as $p) { $known[i3_fold($p['first_name'] . ' ' . $p['last_name'])] = true; }
        foreach (array_unique(array_map('i3_fold', $colisPersons)) as $k) { if ($k !== '' && !isset($known[$k])) { $ancestors++; } }
    }
    return ['acts' => $acts, 'photos' => $photos, 'ancestors' => $ancestors, 'facts' => $facts];
}

/* ═════════ 🖥️ Sauvegarde vers un autre ordinateur de la maison ═════════ */
/** une adresse IP du réseau de la maison (jamais un nom : pas de DNS, pas de « rebinding ») — même règle que lanHost() côté page */
function i3_lan_host_ok(string $h): bool
{
    $h = strtolower(trim($h, " []\t\n"));
    if (filter_var($h, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
        [$a, $b, $c] = array_map('intval', explode('.', $h));
        return $a === 10 || ($a === 172 && $b >= 16 && $b <= 31) || ($a === 192 && $b === 168) || ($a === 169 && $b === 254 && $c > 0);
    }
    if (filter_var($h, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6)) { return (bool) preg_match('/^(f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/', $h); }
    return false;
}
function i3_lan_path(): string { return SHARED_DATA_DIR . '/sauvegarde-reseau.json'; }
function i3_lan_dir(): string { return SHARED_DATA_DIR . '/sauvegarde-reseau'; }
function i3_rx_path(): string { return SHARED_DATA_DIR . '/sauvegarde-recue.json'; }
function i3_rx_dir(): string { return SHARED_DATA_DIR . '/sauvegardes-recues'; }
function i3_json_read(string $f): array { $j = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null; return is_array($j) ? $j : []; }
function i3_json_write(string $f, array $d): void
{
    if (!is_dir(dirname($f))) { @mkdir(dirname($f), 0775, true); }
    $tmp = $f . '.' . bin2hex(random_bytes(3)) . '.part';
    if (@file_put_contents($tmp, json_encode($d, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) === false || !@rename($tmp, $f)) { @unlink($tmp); throw new RuntimeException('Impossible d’enregistrer les réglages.'); }
    @chmod($f, 0600);
}
/** l'état de l'envoi : la cible appariée (une seule), la clé de secours (mot de passe du ZIP chiffré), les réglages */
function i3_lan_state(): array
{
    $s = i3_json_read(i3_lan_path()) + ['target' => null, 'pending' => null, 'key' => '', 'keep' => 5, 'auto' => 'off', 'upload' => null, 'last_ok' => '', 'last_error' => '', 'history' => []];
    $s['keep'] = max(1, min(30, (int) $s['keep'])); $s['auto'] = in_array($s['auto'], ['off', 'day', 'week'], true) ? $s['auto'] : 'off';
    return $s;
}
/** la clé de secours : 6 groupes de 4 signes faciles à recopier (sans 0/O, 1/I/L) */
function i3_lan_newkey(): string
{
    $al = 'ACDEFGHJKMNPQRTUVWXY34679'; $g = [];
    for ($i = 0; $i < 6; $i++) { $w = ''; for ($k = 0; $k < 4; $k++) { $w .= $al[random_int(0, strlen($al) - 1)]; } $g[] = $w; }
    return implode('-', $g);
}
function i3_lan_public(array $s): array
{
    $t = $s['target'];
    return ['target' => $t ? ['host' => $t['host'], 'port' => $t['port'], 'name' => $t['name'], 'paired_at' => $t['paired_at']] : null,
        'pending' => $s['pending'] ? ['code' => $s['pending']['code'], 'host' => $s['pending']['host'], 'port' => $s['pending']['port'], 'at' => $s['pending']['at']] : null,
        'has_key' => $s['key'] !== '', 'keep' => $s['keep'], 'auto' => $s['auto'], 'last_ok' => $s['last_ok'], 'last_error' => $s['last_error'], 'history' => array_slice((array) $s['history'], 0, 10),
        'upload' => $s['upload'] ? ['name' => $s['upload']['name'], 'size' => $s['upload']['size'], 'sent' => $s['upload']['sent']] : null];
}
/** une requête HTTP vers l'autre ordinateur (adresse vérifiée, aucune redirection suivie, délai court) → [statut, en-têtes, corps] */
function i3_http(string $host, int $port, string $method, string $path, array $headers = [], string $body = '', int $timeout = 20): array
{
    if (!i3_lan_host_ok($host) || $port < 1 || $port > 65535) { throw new LcndaBadInput(i18n_t('Seulement une adresse du réseau de la maison (192.168…, 10…, 172.16…).')); }
    $h6 = str_contains($host, ':'); $hostHdr = ($h6 ? '[' . trim($host, '[]') . ']' : $host) . ':' . $port;
    $err = 0; $msg = '';
    $dial = $hostHdr;
    // essais seulement (tests/test-inattendues-3.js : la porte du wifi y écoute sur 127.0.0.1) ; GENEALOGY_TEST n'atteint jamais le PHP de l'app installée (electron/php-server.js)
    if (getenv('GENEALOGY_TEST') === '1' && preg_match('/^127\.0\.0\.1:\d{2,5}$/', (string) getenv('LCNDA_I3_TEST_DIAL'))) { $dial = (string) getenv('LCNDA_I3_TEST_DIAL'); }
    $fp = @stream_socket_client('tcp://' . $dial, $err, $msg, 5);
    if (!$fp) { throw new RuntimeException('L’autre ordinateur ne répond pas (allumé ? 🖧 Plusieurs ordinateurs ouvert ?).'); }
    stream_set_timeout($fp, $timeout);
    $lines = ["$method $path HTTP/1.1", "Host: $hostHdr", 'Connection: close', 'User-Agent: LCNDA-sauvegarde', 'Content-Length: ' . strlen($body)];
    foreach ($headers as $k => $v) { $lines[] = $k . ': ' . preg_replace('/[\r\n]+/', ' ', (string) $v); }
    fwrite($fp, implode("\r\n", $lines) . "\r\n\r\n");
    for ($o = 0, $n = strlen($body); $o < $n; $o += 65536) { if (@fwrite($fp, substr($body, $o, 65536)) === false) { break; } }
    $raw = ''; while (!feof($fp)) { $c = fread($fp, 65536); if ($c === false || $c === '') { $meta = stream_get_meta_data($fp); if ($meta['timed_out']) { break; } if ($c === false) { break; } } $raw .= (string) $c; if (strlen($raw) > 4 * 1024 * 1024) { break; } }
    fclose($fp);
    $pos = strpos($raw, "\r\n\r\n"); if ($pos === false) { throw new RuntimeException('Réponse illisible de l’autre ordinateur.'); }
    $head = explode("\r\n", substr($raw, 0, $pos)); $bodyOut = substr($raw, $pos + 4);
    preg_match('/^HTTP\/1\.[01] (\d{3})/', (string) $head[0], $m); $status = (int) ($m[1] ?? 0);
    $hd = []; foreach (array_slice($head, 1) as $l) { $p = strpos($l, ':'); if ($p) { $hd[strtolower(trim(substr($l, 0, $p)))][] = trim(substr($l, $p + 1)); } }
    if (isset($hd['transfer-encoding']) && stripos(implode(',', $hd['transfer-encoding']), 'chunked') !== false) { $dec = ''; $b = $bodyOut; while (($p = strpos($b, "\r\n")) !== false) { $len = hexdec(trim(explode(';', substr($b, 0, $p))[0])); if ($len <= 0) { break; } $dec .= substr($b, $p + 2, $len); $b = substr($b, $p + 2 + $len + 2); } $bodyOut = $dec; }
    return [$status, $hd, $bodyOut];
}
function i3_lan_auth(array $t): array { return ['Cookie' => 'lcnda_appareil=' . $t['token'], 'Accept' => 'application/json']; }
/** ① la demande d'accès à l'autre ordinateur (comme un appareil du réseau) : un code à 6 chiffres sur les deux écrans */
function i3_lan_pair_start(array $d): array
{
    $host = trim((string) ($d['host'] ?? '')); $port = (int) ($d['port'] ?? 0);
    if (preg_match('/^\[?([0-9a-f:.]+)\]?:(\d{2,5})$/i', $host, $m)) { $host = $m[1]; $port = (int) $m[2]; }
    if (!i3_lan_host_ok($host)) { throw new LcndaBadInput(i18n_t('Seulement une adresse du réseau de la maison (192.168…, 10…, 172.16…) : jamais Internet.')); }
    if ($port < 1 || $port > 65535) { throw new LcndaBadInput(i18n_t('Le numéro après les deux-points (le port) manque.')); }
    $name = mb_substr(trim((string) ($d['name'] ?? '')) ?: 'Sauvegarde de ' . (gethostname() ?: 'mon ordinateur'), 0, 40);
    [$st, , $body] = i3_http($host, $port, 'POST', '/__lan/demande', ['Content-Type' => 'application/json'], json_encode(['name' => $name, 'invite' => (string) ($d['invite'] ?? ''), 'kind' => 'sauvegarde']) ?: '{}');
    $j = json_decode($body, true) ?: [];
    if ($st === 403) { throw new LcndaBadInput(i18n_t('Code d’invitation refusé : recopie celui affiché sur l’autre ordinateur (🖧 Plusieurs ordinateurs).')); }
    if ($st === 429) { throw new LcndaBadInput(i18n_t('L’autre ordinateur fait une pause après trop d’essais : réessaie dans quelques minutes.')); }
    if ($st !== 200 || empty($j['id'])) { throw new LcndaBadInput(i18n_t('L’autre ordinateur n’accepte pas la demande ({code}).', ['code' => (string) $st])); }
    $s = i3_lan_state();
    $s['pending'] = ['host' => $host, 'port' => $port, 'name' => $name, 'id' => (string) $j['id'], 'poll' => (string) $j['poll'], 'code' => (string) $j['code'], 'at' => date('c')];
    i3_json_write(i3_lan_path(), $s);
    return i3_lan_public($s);
}
/** ② où en est la demande ? accepté → le jeton est gardé (fichier de cet ordinateur, jamais dans la généalogie) */
function i3_lan_pair_poll(): array
{
    $s = i3_lan_state(); $p = $s['pending'];
    if (!$p) { return ['state' => 'none'] + i3_lan_public($s); }
    [$st, $hd, $body] = i3_http($p['host'], (int) $p['port'], 'GET', '/__lan/etat?' . http_build_query(['id' => $p['id'], 'k' => $p['poll']]));
    $j = json_decode($body, true) ?: [];
    $state = (string) ($j['state'] ?? ($st === 404 ? 'inconnu' : 'attente'));
    if ($state === 'accepte') {
        $tok = '';
        foreach ($hd['set-cookie'] ?? [] as $c) { if (preg_match('/^lcnda_appareil=([A-Za-z0-9_-]{20,100})/', $c, $m)) { $tok = $m[1]; } }
        if ($tok === '') { $state = 'refuse'; }
        else { $s['target'] = ['host' => $p['host'], 'port' => (int) $p['port'], 'name' => $p['name'], 'token' => $tok, 'paired_at' => date('c')]; if ($s['key'] === '') { $s['key'] = i3_lan_newkey(); } }
    }
    if (in_array($state, ['accepte', 'refuse', 'inconnu'], true)) { $s['pending'] = null; }
    i3_json_write(i3_lan_path(), $s);
    return ['state' => $state] + i3_lan_public($s) + ($state === 'accepte' ? ['key' => $s['key']] : []);
}
/** ③ un pas d'envoi (≈ 15 s au plus) : fabrique la copie chiffrée si besoin, demande où l'autre en est, envoie la suite — on rappelle jusqu'à done */
function i3_lan_push(bool $fresh): array
{
    @set_time_limit(120);
    $s = i3_lan_state(); $t = $s['target'];
    if (!$t) { throw new LcndaBadInput(i18n_t('Aucun ordinateur apparié : commence par « Relier un ordinateur ».')); }
    if ($s['key'] === '') { $s['key'] = i3_lan_newkey(); }
    $dir = i3_lan_dir(); if (!is_dir($dir)) { @mkdir($dir, 0700, true); }
    $u = $s['upload'];
    if ($fresh || !$u || !is_file($dir . '/' . $u['name'])) {
        if ($u && is_file($dir . '/' . $u['name'])) { @unlink($dir . '/' . $u['name']); }
        if (!function_exists('backup_protected_db_zip')) { require_once __DIR__ . '/backup.php'; }
        $name = 'lcnda-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '.zip';
        backup_protected_db_zip(DB_PATH, $dir . '/' . $name, $s['key']); // 🔒 AES-256 avec la clé de secours : l'autre ordinateur ne peut pas la lire
        $u = ['name' => $name, 'size' => (int) filesize($dir . '/' . $name), 'sha' => hash_file('sha256', $dir . '/' . $name), 'sent' => 0, 'at' => date('c')];
        $s['upload'] = $u; i3_json_write(i3_lan_path(), $s);
    }
    $file = $dir . '/' . $u['name']; $q = static fn(array $x): string => '/sauvegarde-recue.php?' . http_build_query($x);
    $fail = static function (string $msg) use (&$s): never { $s['last_error'] = $msg; i3_json_write(i3_lan_path(), $s); throw new LcndaBadInput($msg); };
    try {
        [$st, , $body] = i3_http($t['host'], (int) $t['port'], 'GET', $q(['action' => 'state', 'name' => $u['name']]), i3_lan_auth($t));
        $j = json_decode($body, true) ?: [];
        if ($st === 401 || $st === 403) { $fail($st === 403 && !empty($j['off']) ? i18n_t('L’autre ordinateur ne reçoit pas les sauvegardes : coche « Recevoir les sauvegardes » sur lui.') : i18n_t('L’autre ordinateur ne reconnaît plus celui-ci : relie-les de nouveau.')); }
        if ($st !== 200) { $fail(i18n_t('L’autre ordinateur refuse ({code}).', ['code' => (string) $st])); }
        $off = (int) ($j['size'] ?? 0); if ($off > $u['size']) { $off = 0; }
        $t0 = microtime(true); $fh = fopen($file, 'rb');
        try {
            while ($off < $u['size'] && microtime(true) - $t0 < 15) {
                fseek($fh, $off); $chunk = (string) fread($fh, I3_LAN_CHUNK);
                [$st, , $body] = i3_http($t['host'], (int) $t['port'], 'POST', $q(['action' => 'put', 'name' => $u['name'], 'offset' => $off]), i3_lan_auth($t) + ['Content-Type' => 'application/octet-stream'], $chunk, 60);
                $j = json_decode($body, true) ?: [];
                if ($st === 409 && isset($j['size'])) { $off = (int) $j['size']; continue; } // reprise : l'autre a déjà ce morceau
                if ($st !== 200) { $fail(i18n_t('Envoi interrompu ({code}) : il reprendra là où il s’est arrêté.', ['code' => (string) $st])); }
                $off = (int) ($j['size'] ?? ($off + strlen($chunk)));
            }
        } finally { fclose($fh); }
        $s['upload']['sent'] = $off; $done = false;
        if ($off >= $u['size']) {
            [$st, , $body] = i3_http($t['host'], (int) $t['port'], 'POST', $q(['action' => 'done', 'name' => $u['name'], 'sha' => $u['sha'], 'keep' => $s['keep']]), i3_lan_auth($t), '', 120);
            $j = json_decode($body, true) ?: [];
            if ($st !== 200) { $s['upload'] = null; @unlink($file); $fail(i18n_t('L’autre ordinateur a refusé la copie (vérification) : elle sera refaite.')); }
            $done = true; $s['last_ok'] = date('c'); $s['last_error'] = '';
            array_unshift($s['history'], ['name' => $u['name'], 'size' => $u['size'], 'at' => date('c'), 'kept' => (int) ($j['kept'] ?? 0)]); $s['history'] = array_slice($s['history'], 0, 20);
            @unlink($file); $s['upload'] = null;
        }
        i3_json_write(i3_lan_path(), $s);
        return ['done' => $done, 'sent' => $done ? $u['size'] : $off, 'size' => $u['size']] + i3_lan_public($s);
    } catch (LcndaBadInput $e) { throw $e; }
    catch (Throwable $e) { $s['last_error'] = $e->getMessage(); i3_json_write(i3_lan_path(), $s); throw new LcndaBadInput(i18n_t($e->getMessage()) . ' ' . i18n_t('L’envoi reprendra là où il s’est arrêté.')); }
}
/** l'ordinateur qui reçoit : coupé au départ ; ce qu'il garde */
function i3_rx_state(): array
{
    $s = i3_json_read(i3_rx_path()) + ['on' => false, 'keep' => 5];
    $s['on'] = (bool) $s['on']; $s['keep'] = max(1, min(30, (int) $s['keep']));
    return $s;
}
function i3_rx_list(): array
{
    $out = [];
    foreach (glob(i3_rx_dir() . '/*/lcnda-*.zip') ?: [] as $f) { $out[] = ['device' => basename(dirname($f)), 'name' => basename($f), 'size' => (int) filesize($f), 'at' => date('c', (int) filemtime($f))]; }
    usort($out, static fn($a, $b) => strcmp($b['name'], $a['name']));
    return $out;
}
/** la page « sauvegarde-recue.php » : seulement un appareil de la sorte « sauvegarde », accepté sur CET ordinateur, et réception cochée */
function i3_rx_main(): never
{
    $d = function_exists('lan_device') ? lan_device() : null;
    $rx = i3_rx_state();
    if (!$d || !empty($d['forged']) || ($d['kind'] ?? '') !== 'sauvegarde') { json_response(['error' => 'Refusé.'], 403); }
    if (!$rx['on']) { json_response(['error' => 'Réception des sauvegardes coupée sur cet ordinateur.', 'off' => true], 403); }
    $dev = preg_replace('/[^a-f0-9]/', '', (string) $d['id']); $dir = i3_rx_dir() . '/' . $dev;
    $name = (string) ($_GET['name'] ?? ''); $action = (string) ($_GET['action'] ?? ''); $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    if (!preg_match('/^lcnda-\d{8}-\d{6}-[a-f0-9]{4}\.zip$/', $name)) { json_response(['error' => 'Nom refusé.'], 422); }
    $part = $dir . '/.' . $name . '.part';
    if ($action === 'state' && $method === 'GET') { json_response(['size' => is_file($dir . '/' . $name) ? -1 : (is_file($part) ? (int) filesize($part) : 0)]); }
    if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) { json_response(['error' => 'Dossier impossible à créer.'], 500); }
    if ($action === 'put' && $method === 'POST') {
        $have = is_file($part) ? (int) filesize($part) : 0; $off = (int) ($_GET['offset'] ?? -1);
        if ($off !== $have) { json_response(['size' => $have], 409); }
        $in = fopen('php://input', 'rb'); $out = fopen($part, 'ab'); $n = 0;
        while (!feof($in)) { $c = fread($in, 65536); if ($c === false || $c === '') { break; } $n += strlen($c); if ($have + $n > I3_LAN_MAX || $n > I3_LAN_CHUNK + 1024) { fclose($out); fclose($in); json_response(['error' => 'Trop gros.'], 413); } fwrite($out, $c); }
        fclose($out); fclose($in); clearstatcache(true, $part);
        json_response(['size' => (int) filesize($part)]);
    }
    if ($action === 'done' && $method === 'POST') {
        if (!is_file($part) || !hash_equals((string) ($_GET['sha'] ?? ''), (string) hash_file('sha256', $part))) { @unlink($part); json_response(['error' => 'Copie abîmée : elle sera renvoyée.'], 422); }
        $zip = new ZipArchive(); $okZip = $zip->open($part) === true; if ($okZip) { $zip->close(); }
        if (!$okZip) { @unlink($part); json_response(['error' => 'Ce n’est pas une sauvegarde.'], 422); }
        rename($part, $dir . '/' . $name);
        $keep = max(1, min($rx['keep'], (int) ($_GET['keep'] ?? $rx['keep'])));
        $mine = glob($dir . '/lcnda-*.zip') ?: []; rsort($mine);
        foreach (array_slice($mine, $keep) as $old) { @unlink($old); }
        if (function_exists('access_log_add')) { try { access_log_add(null, 'backup', '', null, $name, i18n_t('Sauvegarde reçue de {name}', ['name' => (string) ($d['name'] ?? '?')])); } catch (Throwable $_) {} }
        json_response(['ok' => true, 'kept' => min(count($mine), $keep)]);
    }
    json_response(['error' => 'Demande inconnue.'], 400);
}

/* ═════════ les routes ═════════ */
function i3_get(PDO $pdo, array $q): array
{
    $op = (string) ($q['op'] ?? '');
    if (i3_ro()) { return ['locked' => true]; } // 🔒 rien en consultation ni pour un appareil invité
    return match ($op) {
        'urgence' => i3_urgence($pdo, (int) ($q['age'] ?? 80), (string) ($q['today'] ?? date('Y-m-d'))),
        'nearest' => ['places' => i3_nearest($pdo, (string) ($q['pts'] ?? ''))],
        'stats' => i3_stats($pdo),
        'defi' => ['unsourced' => i3_unsourced($pdo)],
        'mavie' => ['doc' => i3_doc_get($pdo, 'mavie')],
        'contest' => i3_contest_get($pdo),
        'lan' => ['send' => i3_lan_public(i3_lan_state()), 'receive' => i3_rx_state(), 'received' => i3_rx_list()],
        default => throw new LcndaBadInput(i18n_t('Demande inconnue.')),
    };
}
function i3_write(PDO $pdo, array $d): array
{
    $op = (string) ($d['op'] ?? '');
    switch ($op) {
        case 'mavie_save':
            i3_schema($pdo); $prev = i3_doc_get($pdo, 'mavie'); $doc = i3_mavie_clean((array) ($d['doc'] ?? []));
            $pdo->prepare("INSERT INTO i3_docs(k, data_json, updated_at) VALUES('mavie', ?, CURRENT_TIMESTAMP) ON CONFLICT(k) DO UPDATE SET data_json=excluded.data_json, updated_at=CURRENT_TIMESTAMP")->execute([json_encode($doc, JSON_UNESCAPED_UNICODE)]);
            return ['doc' => $doc, 'prev' => $prev];
        case 'contest_save':
            i3_schema($pdo);
            $name = mb_substr(trim((string) ($d['name'] ?? '')), 0, 120) ?: 'Concours des cousins';
            $dt = static fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
            $prize = mb_substr(trim((string) ($d['prize'] ?? '')), 0, 300); $id = (int) ($d['id'] ?? 0);
            if ($id) { $pdo->prepare('UPDATE i3_contests SET name=?, start_date=?, end_date=?, prize=? WHERE id=?')->execute([$name, $dt($d['start'] ?? ''), $dt($d['end'] ?? ''), $prize, $id]); }
            else { $pdo->prepare('INSERT INTO i3_contests(name, start_date, end_date, prize) VALUES(?,?,?,?)')->execute([$name, $dt($d['start'] ?? ''), $dt($d['end'] ?? ''), $prize]); $id = (int) $pdo->lastInsertId(); }
            return ['id' => $id];
        case 'contest_delete': case 'contest_restore':
            i3_schema($pdo); $pdo->prepare('UPDATE i3_contests SET deleted=? WHERE id=?')->execute([$op === 'contest_delete' ? 1 : 0, (int) ($d['id'] ?? 0)]); return ['ok' => true];
        case 'entry_delete': case 'entry_restore':
            i3_schema($pdo); $pdo->prepare('UPDATE i3_entries SET deleted=? WHERE id=?')->execute([$op === 'entry_delete' ? 1 : 0, (int) ($d['id'] ?? 0)]); return ['ok' => true];
        case 'entry_add': // les nombres seulement, tapés à la main (un cousin qui apporte ses trouvailles sur papier)
            i3_schema($pdo);
            $c = (int) ($d['contest_id'] ?? 0); if (!$c) { throw new LcndaBadInput(i18n_t('Choisis le concours.')); }
            $cousin = mb_substr(trim((string) ($d['cousin'] ?? '')), 0, 80); if ($cousin === '') { throw new LcndaBadInput(i18n_t('Le nom du cousin manque.')); }
            $n = static fn($k) => max(0, min(100000, (int) ($d[$k] ?? 0)));
            $pdo->prepare('INSERT INTO i3_entries(contest_id, cousin, file, acts, photos, ancestors, facts) VALUES(?,?,?,?,?,?,?)')->execute([$c, $cousin, '', $n('acts'), $n('photos'), $n('ancestors'), $n('facts')]);
            return ['id' => (int) $pdo->lastInsertId()];
        case 'entry_file':
            i3_schema($pdo);
            $c = (int) ($d['contest_id'] ?? 0); $cousin = mb_substr(trim((string) ($d['cousin'] ?? '')), 0, 80);
            if (!$c) { throw new LcndaBadInput(i18n_t('Choisis le concours.')); }
            if ($cousin === '') { throw new LcndaBadInput(i18n_t('Le nom du cousin manque.')); }
            $f = $_FILES['file'] ?? null;
            if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) { throw new LcndaBadInput(i18n_t('Fichier non reçu.')); }
            if ((int) $f['size'] > I3_CONTEST_MAX) { throw new LcndaBadInput(i18n_t('Fichier trop gros.')); }
            require_once __DIR__ . '/merge.php';
            $pdo->commit(); // la base temporaire s'importe hors de la transaction (rien n'est écrit dans la base avant le compte)
            try { $counts = i3_contest_count($pdo, (string) $f['tmp_name'], (string) $f['name']); } finally { $pdo->beginTransaction(); }
            $pdo->prepare('INSERT INTO i3_entries(contest_id, cousin, file, acts, photos, ancestors, facts) VALUES(?,?,?,?,?,?,?)')->execute([$c, $cousin, mb_substr(basename((string) $f['name']), 0, 160), $counts['acts'], $counts['photos'], $counts['ancestors'], $counts['facts']]);
            return ['id' => (int) $pdo->lastInsertId()] + $counts;
        case 'lan_pair_start': return i3_lan_pair_start($d);
        case 'lan_pair_poll': return i3_lan_pair_poll();
        case 'lan_push': return i3_lan_push(!empty($d['fresh']));
        case 'lan_key': // la clé de secours, montrée seulement sur cet ordinateur, à la demande (pour l'imprimer)
            $s = i3_lan_state(); if ($s['key'] === '') { $s['key'] = i3_lan_newkey(); i3_json_write(i3_lan_path(), $s); } return ['key' => $s['key']];
        case 'lan_settings':
            $s = i3_lan_state(); if (isset($d['keep'])) { $s['keep'] = max(1, min(30, (int) $d['keep'])); } if (isset($d['auto'])) { $s['auto'] = in_array($d['auto'], ['off', 'day', 'week'], true) ? $d['auto'] : 'off'; }
            i3_json_write(i3_lan_path(), $s); return i3_lan_public($s);
        case 'lan_forget':
            $s = i3_lan_state(); $prev = $s['target']; $s['forgotten'] = $prev; $s['target'] = null; $s['pending'] = null; i3_json_write(i3_lan_path(), $s); return ['prev' => $prev ? true : false] + i3_lan_public($s);
        case 'lan_unforget': // ↶ Annuler « Oublier cet ordinateur »
            $s = i3_lan_state(); if (!empty($s['forgotten']) && !$s['target']) { $s['target'] = $s['forgotten']; } $s['forgotten'] = null; i3_json_write(i3_lan_path(), $s); return i3_lan_public($s);
        case 'lan_receiver':
            $r = i3_rx_state(); $prev = $r; if (array_key_exists('on', $d)) { $r['on'] = (bool) $d['on']; } if (isset($d['keep'])) { $r['keep'] = max(1, min(30, (int) $d['keep'])); }
            i3_json_write(i3_rx_path(), $r); return ['receive' => $r, 'prev' => $prev];
        default: throw new LcndaBadInput(i18n_t('Demande inconnue.'));
    }
}

function i3_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($action === 'inat3' && !$isWrite) { json_response(i3_get($pdo, $_GET)); }
        if ($action === 'inat3_write' && $isWrite) {
            if (i3_ro()) { json_response(['error' => i18n_t('Mode consultation : rien ne peut être modifié.'), 'kiosk' => true], 423); }
            if (str_starts_with((string) ($payload['op'] ?? ''), 'lan_')) { json_response(['ok' => true, 'result' => i3_write($pdo, $payload)]); } // rien dans la base : pas de transaction pendant l'envoi
            $pdo->beginTransaction();
            try { $r = i3_write($pdo, $payload); if ($pdo->inTransaction()) { $pdo->commit(); } }
            catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
            json_response(['ok' => true, 'result' => $r]);
        }
        json_response(['error' => 'Demande inconnue.'], 400);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (Throwable $e) { json_response(['error' => i18n_t('Impossible pour le moment :') . ' ' . preg_replace('/[^\p{L}\p{N} .,’\'():-]/u', '', mb_substr($e->getMessage(), 0, 200))], 500); }
}
