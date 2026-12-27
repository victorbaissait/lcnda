<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/* LCNDA — 🔎 Enquête photo : le serveur des « 20 aides de plus » (assets/js/heritage-enquete-photo-plus9.js).
 * Chargé par lib/enquete_photo.php ; ops préfixées p9_ (GET ep&op=p9_… ; POST ep_write op=p9_…). Rien ne part sur Internet.
 *  👪 p9_people    : les personnes de la photo (repérées, reliées, ou proposées dans un indice) : naissance, décès, conjoints et
 *                    mariages, enfants (et leur année de naissance), parents — pour ⚠ les impossibilités, 💍 l'alliance, 👶 le bébé,
 *                    💒 la noce. En consultation : ni vivant ni fiche confidentielle (ni comme personne, ni comme proche).
 *  🌊 p9_extremes  : les crues et les hivers terribles déjà connus de l'app près du lieu (repères de crues Vigicrues livrés,
 *                    assets/data/reperes-crues.json.gz ; « Le monde autour », assets/data/monde-autour.json), chacun avec son lien ↗.
 *  🏠 p9_house     : qui habitait à ce numéro, d'après les résidences, annuaires (événements avec adresse) et recensements déjà
 *                    dans l'app. En consultation : seulement des personnes décédées.
 *  🎙 p9_voice_save / p9_voice_delete : un témoignage enregistré au micro, gardé comme fichier son dans les médias (sur cet
 *                    ordinateur), puis l'indice qui le porte ; ↶ retire l'indice et le fichier.
 * Essai : tests/test-enquete-photo-plus9.js.
 */

const EP9_VOICE_PREFIX = 'ep-temoignage-';

function ep9_dispatch_get(PDO $pdo, string $op): array
{
    return match ($op) {
        'p9_people' => ep9_people($pdo, $_GET),
        'p9_extremes' => ep9_extremes($pdo, $_GET),
        'p9_house' => ep9_house($pdo, $_GET),
        default => throw new LcndaBadInput('Opération inconnue.'),
    };
}

function ep9_dispatch_write(PDO $pdo, string $op, array $d): array
{
    return match ($op) {
        'p9_voice_save' => ep9_voice_save($pdo, $d),
        'p9_voice_delete' => ep9_voice_delete($pdo, $d),
        default => throw new LcndaBadInput('Opération inconnue.'),
    };
}

/** le visible d'une personne : en consultation, un vivant ou une fiche confidentielle n'apparaît pas (null) */
function ep9_visible(array $p): ?array
{
    if (ep_kiosk() && $p['private']) { return null; }
    return ['id' => $p['id'], 'name' => $p['name'], 'gender' => $p['gender'] ?? '', 'birth' => $p['birth'], 'death' => $p['death'], 'private' => (bool) $p['private']];
}

/** 👪 les personnes de la photo et leurs proches datés */
function ep9_people(PDO $pdo, array $g): array
{
    $id = safe_int($g['id'] ?? 0); $inq = ep_inquiry_row($pdo, $id);
    $s = $pdo->prepare('SELECT media_id FROM photo_inquiry_images WHERE inquiry_id=?'); $s->execute([$id]);
    $ids = ep_people_of($pdo, $s->fetchAll(PDO::FETCH_COLUMN), $id);
    $s = $pdo->prepare('SELECT data_json, certainty FROM photo_inquiry_clues WHERE inquiry_id=?'); $s->execute([$id]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if ($r['certainty'] === 'refuted') { continue; } $pid = safe_int(ep_dec((string) $r['data_json'])['person_id'] ?? 0); if ($pid) { $ids[] = $pid; } }
    foreach ((ep_dec((string) ($inq['settings_json'] ?? ''))['who'] ?? []) as $pid => $mark) { if ($mark === 'yes') { $ids[] = (int) $pid; } }
    foreach (explode(',', (string) ($g['ids'] ?? '')) as $x) { if (safe_int($x)) { $ids[] = safe_int($x); } }
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) { return ['people' => [], 'kiosk' => ep_kiosk()]; }
    $ids = array_slice($ids, 0, 60);
    $in = implode(',', $ids);
    $rel = []; $need = $ids; // [pid => ['spouses' => [[id, year]], 'children' => [id], 'parents' => [id]]]
    $marr = $pdo->prepare("SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id=? AND t.gedcom_tag IN ('MARR','MARB','MARC','MARL') AND e.year IS NOT NULL");
    foreach ($pdo->query("SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id IN ($in) OR partner2_id IN ($in)") as $f) {
        $marr->execute([(int) $f['id']]); $y = $marr->fetchColumn(); $y = $y !== false && $y !== null ? (int) $y : null;
        $kids = array_map('intval', $pdo->query('SELECT child_id FROM family_children WHERE family_id=' . (int) $f['id'])->fetchAll(PDO::FETCH_COLUMN));
        foreach ([[(int) $f['partner1_id'], (int) $f['partner2_id']], [(int) $f['partner2_id'], (int) $f['partner1_id']]] as [$a, $b]) {
            if (!$a || !in_array($a, $ids, true)) { continue; }
            $rel[$a]['spouses'][] = [$b, $y]; foreach ($kids as $k) { $rel[$a]['children'][] = $k; }
            if ($b) { $need[] = $b; } $need = array_merge($need, $kids);
        }
    }
    foreach ($pdo->query("SELECT c.child_id, f.partner1_id, f.partner2_id FROM family_children c JOIN families f ON f.id=c.family_id WHERE c.child_id IN ($in)") as $r) {
        foreach ([(int) $r['partner1_id'], (int) $r['partner2_id']] as $p) { if ($p) { $rel[(int) $r['child_id']]['parents'][] = $p; $need[] = $p; } }
    }
    $pp = ep_persons($pdo, $need);
    $mini = static function (int $pid, ?int $year = null) use ($pp): ?array { $p = $pp[$pid] ?? null; if (!$p) { return null; } $v = ep9_visible($p); if (!$v) { return null; } return ['id' => $v['id'], 'name' => $v['name'], 'birth' => $v['birth'], 'death' => $v['death']] + ($year !== null ? ['year' => $year] : []); };
    $out = [];
    foreach ($ids as $pid) {
        $p = isset($pp[$pid]) ? ep9_visible($pp[$pid]) : null; if (!$p) { continue; }
        $r = $rel[$pid] ?? [];
        $p['spouses'] = [];
        foreach ($r['spouses'] ?? [] as [$sid, $y]) { $m = $sid ? $mini($sid) : null; $p['spouses'][] = ($m ?? ['id' => 0, 'name' => '', 'birth' => null, 'death' => null]) + ['married' => $y]; } // un conjoint caché : l'année du mariage reste
        $p['children'] = array_values(array_filter(array_map(static fn($k) => ($c = $mini($k)) ? $c + ['year' => $c['birth']] : null, array_values(array_unique($r['children'] ?? [])))));
        usort($p['children'], static fn($a, $b) => ($a['year'] ?? 9999) <=> ($b['year'] ?? 9999));
        $p['parents'] = array_values(array_filter(array_map($mini, array_values(array_unique($r['parents'] ?? [])))));
        $out[] = $p;
    }
    usort($out, static fn($a, $b) => strcmp($a['name'], $b['name']));
    return ['people' => $out, 'kiosk' => ep_kiosk()];
}

/** 🌊 crues (repères, à moins de km du lieu) et hivers terribles (« Le monde autour ») */
function ep9_extremes(PDO $pdo, array $g): array
{
    require_once __DIR__ . '/monde_autour.php';
    require_once __DIR__ . '/metiers_rivieres.php';
    $lat = is_numeric($g['lat'] ?? null) ? (float) $g['lat'] : null; $lon = is_numeric($g['lon'] ?? null) ? (float) $g['lon'] : null;
    $pid = safe_int($g['place_id'] ?? 0); $pl = null;
    if ($pid) { $s = $pdo->prepare('SELECT * FROM places WHERE id=?'); $s->execute([$pid]); $pl = $s->fetch(PDO::FETCH_ASSOC) ?: null;
        if ($pl && ($lat === null || $lon === null) && $pl['latitude'] !== null && $pl['longitude'] !== null) { $lat = (float) $pl['latitude']; $lon = (float) $pl['longitude']; } }
    $km = max(1.0, min(40.0, (float) ($g['km'] ?? 15)));
    $floods = [];
    if ($lat !== null && $lon !== null) {
        $seen = [];
        foreach (mr_load('reperes-crues.json.gz')['rows'] ?? [] as $r) {
            if (abs((float) $r[0] - $lat) > 0.5 || abs((float) $r[1] - $lon) > 0.7) { continue; }
            $it = mr_repere_item($r, ['lat' => $lat, 'lon' => $lon]);
            if ($it['km'] > $km || !$it['year']) { continue; }
            $k = $it['year'] . '-' . $it['month'] . '-' . $it['day'] . '-' . mb_strtolower($it['river']);
            if (isset($seen[$k]) && $seen[$k]['km'] <= $it['km']) { continue; }
            $seen[$k] = ['year' => $it['year'], 'month' => $it['month'] ?: null, 'day' => $it['day'] ?: null, 'river' => $it['river'], 'commune' => $it['commune'], 'km' => $it['km'], 'url' => $it['url']];
        }
        $floods = array_values($seen); usort($floods, static fn($a, $b) => [$a['year'], $a['month'] ?? 0] <=> [$b['year'], $b['month'] ?? 0]);
        $floods = array_slice($floods, 0, 80);
    }
    $where = ['places' => [], 'depts' => [], 'texts' => [], 'france' => true, 'abroad' => false, 'any' => (bool) $pl];
    if ($pl) { if (($d = world_place_dept($pl)) !== '') { $where['depts'][$d] = true; }
        $where['texts'][] = world_fold(implode(' ', [(string) ($pl['county'] ?? ''), (string) ($pl['state'] ?? ''), (string) ($pl['subdivision'] ?? '')]));
        $c = world_fold((string) ($pl['country'] ?? '')); $where['france'] = $c === '' || $c === 'france' || $c === 'fr'; }
    $winters = []; $big = [];
    foreach (world_events_bundled()['events'] as $e) {
        $txt = world_fold((string) $e['title'] . ' ' . (string) ($e['desc'] ?? ''));
        $isWinter = ($e['cat'] ?? '') === 'hiver' && preg_match('/hiver|froid|gel|neige/', $txt); $isFlood = (bool) preg_match('/\b(crues?|inondations?)\b/', $txt);
        if (!$isWinter && !$isFlood) { continue; }
        $hit = world_scope_hit((string) ($e['scope'] ?? ''), $where); if ($hit === '') { continue; }
        if ($hit === 'monde' && world_fold((string) ($e['scope'] ?? '')) !== 'europe') { continue; }
        $row = ['title' => (string) $e['title'], 'from' => (int) $e['from'], 'to' => (int) ($e['to'] ?? $e['from']), 'desc' => mb_substr((string) ($e['desc'] ?? ''), 0, 240), 'url' => (string) ($e['url'] ?? ''), 'scope' => $hit];
        if ($isWinter) { $winters[] = $row; } else { $big[] = $row; }
    }
    return ['floods' => $floods, 'winters' => $winters, 'big_floods' => $big, 'has_place' => $lat !== null && $lon !== null, 'km' => $km, 'place' => $pl ? (string) $pl['name'] : ''];
}

/** 🏠 qui habitait à ce numéro (résidences, annuaires, recensements de l'app) */
function ep9_house(PDO $pdo, array $g): array
{
    $num = trim((string) ($g['num'] ?? '')); $street = ep_text($g['street'] ?? '', 160);
    if (!preg_match('/^\d{1,4}/', $num) || mb_strlen($street) < 3) { throw new LcndaBadInput(i18n_t('Écris le numéro et le nom de la rue.')); }
    $n0 = (int) $num; $key = ep9_street_key($street);
    if ($key === '') { throw new LcndaBadInput(i18n_t('Écris le numéro et le nom de la rue.')); }
    $kiosk = ep_kiosk(); $now = (int) date_ici('Y'); $rows = [];
    $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], explode(' ', $key)[0]) . '%';
    // les résidences, annuaires… : des événements avec une adresse
    $s = $pdo->prepare("SELECT e.person_id, e.year, e.address, e.title, e.description, t.gedcom_tag, pl.name AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE e.person_id IS NOT NULL AND e.address<>'' AND e.address LIKE ? ESCAPE '\\' LIMIT 2000");
    $s->execute([$like]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (!ep9_addr_hit((string) $r['address'], $n0, $key)) { continue; }
        $src = preg_match('/annuaire/i', $r['title'] . ' ' . $r['description']) ? 'annuaire' : ($r['gedcom_tag'] === 'CENS' ? 'recensement' : 'residence');
        $rows[] = ['person_id' => (int) $r['person_id'], 'name' => '', 'year' => $r['year'] !== null ? (int) $r['year'] : null, 'address' => (string) $r['address'], 'place' => (string) ($r['place'] ?? ''), 'source' => $src];
    }
    // les recensements : la maison (census_records.address) et ses habitants
    $s = $pdo->prepare("SELECT c.id, c.year, c.address, pl.name AS place FROM census_records c LEFT JOIN places pl ON pl.id=c.place_id WHERE c.address LIKE ? ESCAPE '\\' LIMIT 500");
    $s->execute([$like]);
    $mem = $pdo->prepare('SELECT person_id, display_name FROM census_members WHERE census_id=? ORDER BY is_primary DESC, id LIMIT 40');
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $c) {
        if (!ep9_addr_hit((string) $c['address'], $n0, $key)) { continue; }
        $mem->execute([(int) $c['id']]);
        foreach ($mem->fetchAll(PDO::FETCH_ASSOC) as $m) {
            $rows[] = ['person_id' => (int) $m['person_id'], 'name' => (string) $m['display_name'], 'year' => (int) $c['year'], 'address' => (string) $c['address'], 'place' => (string) ($c['place'] ?? ''), 'source' => 'recensement'];
        }
    }
    $pp = ep_persons($pdo, array_column($rows, 'person_id'));
    $out = []; $seen = []; $hidden = 0;
    foreach ($rows as $r) {
        $p = $r['person_id'] ? ($pp[$r['person_id']] ?? null) : null;
        if ($p) {
            if ($kiosk && ($p['private'] || $p['death'] === null)) { $hidden++; continue; } // en consultation : les décédés seulement
            $r['name'] = $p['name']; $r['birth'] = $p['birth']; $r['death'] = $p['death'];
        } else {
            if ($kiosk && ($r['year'] === null || $now - $r['year'] < 100)) { $hidden++; continue; } // un nom sans fiche : seulement s'il y a plus de cent ans
            $r['person_id'] = 0; $r['name'] = ep_text($r['name'], 120); if ($r['name'] === '') { continue; }
        }
        $k = $r['person_id'] . ':' . $r['name'] . ':' . $r['year'] . ':' . $r['source'];
        if (isset($seen[$k])) { continue; } $seen[$k] = true; $out[] = $r;
    }
    usort($out, static fn($a, $b) => [$a['year'] ?? 9999, $a['name']] <=> [$b['year'] ?? 9999, $b['name']]);
    return ['people' => array_slice($out, 0, 200), 'hidden' => $hidden, 'kiosk' => $kiosk];
}
function ep9_street_key(string $s): string
{
    $w = preg_split('/\s+/', trim(preg_replace('/[^a-z0-9]+/', ' ', ep_fold(preg_replace('/^\s*\d{1,4}\s*(bis|ter|quater|[a-d])?\b[\s,]*/iu', '', $s)))) ?: '');
    $stop = ['rue', 'avenue', 'boulevard', 'place', 'chemin', 'route', 'impasse', 'quai', 'allee', 'des', 'les', 'del', 'aux', 'sur', 'faubourg', 'grande', 'grand', 'bd', 'av'];
    return implode(' ', array_values(array_filter($w, static fn($x) => strlen($x) > 2 && !in_array($x, $stop, true))));
}
function ep9_addr_hit(string $addr, int $n0, string $key): bool
{
    if (!preg_match('/(?:^|[^\d])(\d{1,4})\s*(?:bis|ter|quater|[a-d])?\b/i', $addr, $m) || (int) $m[1] !== $n0) { return false; }
    $k2 = ep9_street_key($addr);
    return $k2 !== '' && (str_contains($k2, $key) || str_contains($key, $k2));
}

/** 🎙 un témoignage enregistré : {id, audio: "data:audio/…;base64,…", seconds, title} → {media_id, filename} */
function ep9_voice_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $inq = ep_inquiry_row($pdo, $id);
    if (!preg_match('#^data:audio/(webm|ogg|mp4|mpeg|wav)(?:;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$#', (string) ($d['audio'] ?? ''), $m)) { throw new LcndaBadInput(i18n_t('Enregistrement illisible.')); }
    $bin = base64_decode(preg_replace('/\s+/', '', $m[2]), true);
    if ($bin === false || strlen($bin) < 64) { throw new LcndaBadInput(i18n_t('Enregistrement illisible.')); }
    if (strlen($bin) > 15 * 1024 * 1024) { throw new LcndaBadInput(i18n_t('Enregistrement trop long (15 Mo au plus).')); }
    $ext = ['webm' => 'webm', 'ogg' => 'ogg', 'mp4' => 'm4a', 'mpeg' => 'mp3', 'wav' => 'wav'][$m[1]];
    if (!is_dir(MEDIA_DIR)) { @mkdir(MEDIA_DIR, 0775, true); }
    $file = EP9_VOICE_PREFIX . date('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
    if (file_put_contents(MEDIA_DIR . '/' . $file, $bin) === false) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); }
    $title = ep_text($d['title'] ?? '', 200) ?: i18n_t('Témoignage sur « {t} »', ['t' => (string) $inq['title']]);
    $pdo->prepare("INSERT INTO media(title, media_type, filename, description, date_text, source_type) VALUES(?, 'audio', ?, ?, ?, 'local')")
        ->execute([$title, $file, i18n_t('Enregistré au micro dans l’enquête photo'), date_ici('Y-m-d')]);
    $mid = (int) $pdo->lastInsertId();
    try { $pdo->prepare('UPDATE media SET duration_seconds=? WHERE id=?')->execute([max(0, min(36000, safe_int($d['seconds'] ?? 0))), $mid]); } catch (Throwable $_) {}
    ep_journal_add($pdo, $id, i18n_t('🎙 Témoignage enregistré'), $title);
    return ['ok' => true, 'media_id' => $mid, 'filename' => $file, 'title' => $title];
}
/** ↶ le fichier son d'un témoignage retiré (seulement un fichier fait ici, et plus utilisé ailleurs) */
function ep9_voice_delete(PDO $pdo, array $d): array
{
    $mid = safe_int($d['media_id'] ?? 0);
    $s = $pdo->prepare("SELECT filename FROM media WHERE id=? AND media_type='audio'"); $s->execute([$mid]); $f = (string) $s->fetchColumn();
    if ($f === '' || !str_starts_with($f, EP9_VOICE_PREFIX) || basename($f) !== $f) { throw new LcndaBadInput(i18n_t('Rien à annuler.')); }
    $u = $pdo->prepare('SELECT COUNT(*) FROM media_links WHERE media_id=?'); $u->execute([$mid]);
    if ((int) $u->fetchColumn() > 0) { return ['ok' => true, 'removed' => 0]; }
    $pdo->prepare('DELETE FROM media WHERE id=?')->execute([$mid]);
    if (is_file(MEDIA_DIR . '/' . $f)) { @unlink(MEDIA_DIR . '/' . $f); }
    return ['ok' => true, 'removed' => 1];
}
