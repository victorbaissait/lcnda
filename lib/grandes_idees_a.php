<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 💡 Grandes idées en plus, 1 à 7 (maquette validée docs/design/grandes-idees.html) :
 *  🗝️ Mon héritage numérique (les comptes en ligne et ce qu'on souhaite pour chacun — JAMAIS un mot de passe) ·
 *  🕊️ Mes volontés funéraires · 📋 Directives anticipées (mes mots + la personne de confiance, à imprimer et signer) ·
 *  🗂️ Le coffre des papiers importants, avec échéances (widget du Tableau de bord) ·
 *  🛡️ Arnaques à l'héritage (guide seul : rien n'est gardé ici) ·
 *  💾 Plan de sauvegarde 3-2-1 (ce que l'app sait + ce qu'on coche) et santé des fichiers (empreintes SHA-256 des médias) ·
 *  💍 Objets de valeur pour l'assurance (l'inventaire des objets de famille, prolongé).
 * Écrans : assets/js/heritage-grandes-idees-a.js ; calculs sans écran : assets/js/app-grandes-idees-a-core.js ;
 * style : assets/css/grandes-idees-a.css ; essai : tests/test-grandes-idees-a.js.
 *
 * GET  api.php?action=gia&op=items|page|due|values|fp      n'écrit jamais (db_table_exists : sans table, des listes vides)
 * POST api.php?action=gia_write {op}                        les tables sont créées ici, à la demande (pas de migration numérotée)
 *
 * 🔒 Confidentiel : le contenu (comptes, volontés, directives, papiers, valeurs) est CHIFFRÉ dans la base avec la clé locale de
 *    🔑 Mes clés (mes_cles_seal : XChaCha20-Poly1305, clé hors de la base) — une sauvegarde, un colis, un export ou une base copiée
 *    n'en emportent qu'un texte illisible ; la feuille imprimée est la copie qui voyage. Jamais lu en mode consultation ni par un
 *    appareil invité du réseau (kiosk_state), jamais dans un export (aucun export ne lit les tables gia_), jamais dans le journal
 *    des modifications. Aucun appel réseau. Un texte qui ressemble à un mot de passe est refusé (422).
 */

const GIA_ITEM_KINDS = ['account', 'paper'];
const GIA_PAGE_KINDS = ['funeral', 'directives', 'plan321'];
/** les champs gardés, par sorte : nom => longueur maximale (0 = case à cocher, 'd' = date AAAA-MM-JJ, [liste] = un choix) */
const GIA_FIELDS = [
    'account' => ['service' => 160, 'category' => ['mail', 'photos', 'social', 'bank', 'shop', 'admin', 'cloud', 'other'], 'wish' => ['close', 'memorial', 'transmit', 'keep'],
        'to' => 160, 'access' => 600, 'notify' => 600, 'note' => 1200],
    'paper' => ['type' => ['cni', 'passeport', 'permis', 'sejour', 'carte_grise', 'vitale', 'assurance', 'contrat', 'garantie', 'propriete', 'livret', 'autre'], 'label' => 160,
        'holder' => 160, 'where' => 600, 'expiry' => 'd', 'note' => 1200],
    'funeral' => ['mode' => ['inhumation', 'cremation', 'undecided'], 'place' => 600, 'ashes' => 600, 'ceremony' => ['civile', 'religieuse', 'none', 'undecided'],
        'music' => 1200, 'text' => 4000, 'notify' => 1200, 'contract' => ['none', 'yes', 'unknown'], 'contract_who' => 300, 'contract_where' => 600, 'note' => 4000],
    'directives' => ['situation' => ['healthy', 'ill', 'unsaid'], 'wishes_life' => 4000, 'wishes_pain' => 4000, 'wishes_other' => 4000, 'place' => 600,
        'trusted_name' => 160, 'trusted_link' => 160, 'trusted_contact' => 600, 'kept_where' => 600, 'doctor' => 0, 'trusted_told' => 0],
    'plan321' => ['usb' => 0, 'disk' => 0, 'cloud' => 0, 'family' => 0, 'offsite' => 0, 'note' => 1200],
    'value' => ['value' => 'n', 'date' => 'd', 'by' => 300, 'ref' => 300, 'detail_media' => 'i', 'years' => 'i', 'note' => 1200],
];

function gia_ro(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function gia_has(PDO $pdo, string $t): bool { return db_table_exists($pdo, $t); }

function gia_schema(PDO $pdo): void
{
    static $done = null;
    if ($done === $pdo) { return; }
    $done = $pdo;
    $pdo->exec("CREATE TABLE IF NOT EXISTS gia_items (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, sealed TEXT NOT NULL DEFAULT '',
        deleted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_gia_items_kind ON gia_items(kind, deleted)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS gia_pages (kind TEXT PRIMARY KEY, sealed TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS gia_values (object_id INTEGER PRIMARY KEY, sealed TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS gia_fp (path TEXT PRIMARY KEY, media_id INTEGER, size INTEGER NOT NULL DEFAULT 0, sha TEXT NOT NULL DEFAULT '', cur_sha TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT 'ok', run TEXT NOT NULL DEFAULT '', first_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS gia_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL DEFAULT '')");
}

/* ═════════ le chiffrement (la clé du carnet, sinon celle de l'ordinateur : lib/carnets_secours.php ; jamais dans la base) ═════════ */
require_once __DIR__ . '/carnets_secours.php';
function gia_seal(string $ad, array $data): string
{
    return csec_seal('gia:' . $ad, json_encode($data, JSON_UNESCAPED_UNICODE) ?: '{}');
}
/** null : illisible ici (la base vient d'un autre ordinateur, ou la clé locale a disparu) */
function gia_open(string $ad, string $sealed): ?array
{
    if ($sealed === '') { return []; }
    $p = csec_open('gia:' . $ad, $sealed);
    if ($p === null) { return null; }
    $d = json_decode($p, true);
    return is_array($d) ? $d : [];
}

/* ═════════ jamais un mot de passe ═════════ */
/** le même test que secretLike() de app-grandes-idees-a-core.js : « mot de passe : … », ou un mot de 8 signes qui mêle
 *  minuscules, majuscules et chiffres, ou lettres, chiffres et symboles (sauf une adresse internet ou de courriel) */
function gia_secret(string $s): bool
{
    if (preg_match('/(mot\s*de\s*passe|password|passwort|contrase(?:ñ|n)a|\bmdp\b|\bpwd\b|passwd|code\s*(?:secret|pin|confidentiel)|\bpin\b)\s*[:=]\s*\S{3,}/iu', $s)) { return true; }
    foreach (preg_split('/\s+/u', $s) ?: [] as $w) {
        $w = trim($w, '.,;:!?()[]«»"\'');
        if (mb_strlen($w) < 8 || preg_match('#^(https?://|www\.)|@#i', $w)) { continue; }
        $lo = preg_match('/\p{Ll}/u', $w); $up = preg_match('/\p{Lu}/u', $w); $dg = preg_match('/\d/', $w); $sy = preg_match('/[^\p{L}\p{N}\-’\'\/.]/u', $w);
        if (($lo && $up && $dg) || (($lo || $up) && $dg && $sy)) { return true; }
    }
    return false;
}

/** une sorte de données relue champ par champ (bornée), avec le refus d'un mot de passe */
function gia_clean(string $kind, mixed $v): array
{
    if (!is_array($v)) { throw new LcndaBadInput('Données incorrectes.'); }
    $out = [];
    foreach (GIA_FIELDS[$kind] as $k => $rule) {
        $x = $v[$k] ?? null;
        if (is_array($rule)) { $x = is_scalar($x) ? (string) $x : ''; $out[$k] = in_array($x, $rule, true) ? $x : $rule[0]; continue; }
        if ($rule === 0) { $out[$k] = !empty($x) && $x !== '0' && $x !== 'false'; continue; }
        if ($rule === 'd') { $x = is_scalar($x) ? trim((string) $x) : ''; $out[$k] = gia_iso($x); continue; }
        if ($rule === 'n') { $x = is_scalar($x) ? str_replace([' ', ' ', ' ', '€', ','], ['', '', '', '', '.'], trim((string) $x)) : ''; $out[$k] = $x === '' || !is_numeric($x) ? null : max(0, min(1e12, round((float) $x, 2))); continue; }
        if ($rule === 'i') { $out[$k] = max(0, min(1000000000, safe_int($x))); continue; }
        $t = mb_substr(trim(str_replace("\0", '', is_scalar($x) ? (string) $x : '')), 0, (int) $rule);
        if ($t !== '' && gia_secret($t)) { throw new LcndaBadInput('Cela ressemble à un mot de passe : rien n’est enregistré. Écris plutôt où le trouver.'); }
        $out[$k] = $t;
    }
    return $out;
}
function gia_iso(string $t): string
{
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $t, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { return $t; }
    if (preg_match('/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/', $t, $m) && checkdate((int) $m[2], (int) $m[1], (int) $m[3])) { return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]); }
    return '';
}

/* ═════════ lire ═════════ */
function gia_items(PDO $pdo, string $kind): array
{
    if (!in_array($kind, GIA_ITEM_KINDS, true)) { throw new LcndaBadInput('Sorte de liste manquante ou inconnue.'); }
    if (!gia_has($pdo, 'gia_items')) { return ['items' => []]; }
    $s = $pdo->prepare('SELECT id, sealed, updated_at FROM gia_items WHERE kind=? AND deleted=0 ORDER BY id'); $s->execute([$kind]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $out = [];
    foreach ($rows as $r) { $d = gia_open($kind, (string) $r['sealed']); $out[] = ['id' => (int) $r['id'], 'data' => $d, 'unreadable' => $d === null, 'updated_at' => (string) $r['updated_at']]; }
    return ['items' => $out];
}
function gia_page(PDO $pdo, string $kind): array
{
    if (!in_array($kind, GIA_PAGE_KINDS, true)) { throw new LcndaBadInput('Sorte de page manquante ou inconnue.'); }
    if (!gia_has($pdo, 'gia_pages')) { return ['data' => null, 'updated_at' => '']; }
    $s = $pdo->prepare('SELECT sealed, updated_at FROM gia_pages WHERE kind=?'); $s->execute([$kind]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { return ['data' => null, 'updated_at' => '']; }
    $d = gia_open('page:' . $kind, (string) $r['sealed']);
    return ['data' => $d, 'unreadable' => $d === null, 'updated_at' => (string) $r['updated_at']];
}
function gia_values(PDO $pdo): array
{
    if (!gia_has($pdo, 'gia_values')) { return ['values' => (object) []]; }
    $rows = $pdo->query('SELECT object_id, sealed, updated_at FROM gia_values ORDER BY object_id')->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $r) { $d = gia_open('value', (string) $r['sealed']); $out[(string) $r['object_id']] = $d === null ? ['unreadable' => true] : $d; }
    return ['values' => (object) $out];
}
/** ce qui arrive à échéance : les papiers (expirés ou dans « warn » jours) et les estimations à refaire (au bout de « years » ans) */
function gia_due(PDO $pdo, array $g): array
{
    $warn = max(1, min(365, safe_int($g['warn'] ?? 60, 60))); $today = gia_iso((string) ($g['today'] ?? '')) ?: date_ici('Y-m-d');
    $years = max(1, min(30, safe_int($g['years'] ?? 5, 5)));
    $t0 = new DateTimeImmutable($today);
    $papers = [];
    foreach (gia_items($pdo, 'paper')['items'] as $it) {
        $d = $it['data']; if (!is_array($d) || ($d['expiry'] ?? '') === '') { continue; }
        $days = (int) $t0->diff(new DateTimeImmutable($d['expiry']))->format('%r%a');
        if ($days > $warn) { continue; }
        $papers[] = ['id' => $it['id'], 'type' => (string) ($d['type'] ?? 'autre'), 'label' => (string) ($d['label'] ?? ''), 'holder' => (string) ($d['holder'] ?? ''), 'expiry' => $d['expiry'], 'days' => $days, 'state' => $days < 0 ? 'expired' : 'soon'];
    }
    usort($papers, static fn($a, $b) => $a['days'] <=> $b['days']);
    $values = [];
    foreach ((array) gia_values($pdo)['values'] as $oid => $v) {
        if (!is_array($v) || ($v['date'] ?? '') === '') { continue; }
        $y = (int) (($v['years'] ?? 0) ?: $years);
        $due = (new DateTimeImmutable($v['date']))->modify("+$y years")->format('Y-m-d');
        if ($due <= $today) { $values[] = ['object_id' => (int) $oid, 'date' => $v['date'], 'due' => $due]; }
    }
    return ['papers' => $papers, 'values' => $values, 'warn' => $warn];
}

/* ═════════ écrire ═════════ */
/**
 * 🔒 ce qu'il y avait avant (pour « ↶ Annuler »). Un texte chiffré sur un autre ordinateur, illisible ici, n'est jamais perdu par un
 * enregistrement : il est rendu tel quel ({_sealed}, que ↶ remet), et gardé à part dans gia_pages (« garde:… ») pour l'ordinateur d'origine.
 */
function gia_prev(PDO $pdo, string $ad, string $what, mixed $old): ?array
{
    if ($old === false || $old === null) { return null; }
    $d = gia_open($ad, (string) $old);
    if ($d !== null) { return $d; }
    $pdo->prepare('INSERT INTO gia_pages(kind, sealed) VALUES(?, ?)')->execute(['garde:' . $what . ':' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)), (string) $old]);
    return ['_sealed' => (string) $old];
}
/** le texte chiffré à remettre tel quel (↶ Annuler), '' si ce sont des données ordinaires */
function gia_put_back(PDO $pdo, string $ad, mixed $data): string
{
    if (!is_array($data) || !is_string($data['_sealed'] ?? null)) { return ''; }
    $back = csec_remettre('gia:' . $ad, $data['_sealed'], $pdo);
    if ($back === null) { throw new LcndaBadInput(i18n_t('Cette version ne peut plus être remise : rien n’est changé.')); }
    $pdo->prepare("DELETE FROM gia_pages WHERE kind LIKE 'garde:%' AND sealed=?")->execute([$data['_sealed']]); // remis à sa place : plus besoin de la copie gardée à part
    return $back;
}
function gia_item_save(PDO $pdo, array $d): array
{
    $kind = (string) ($d['kind'] ?? ''); if (!in_array($kind, GIA_ITEM_KINDS, true)) { throw new LcndaBadInput('Sorte de liste manquante ou inconnue.'); }
    $back = safe_int($d['id'] ?? 0) > 0 ? gia_put_back($pdo, $kind, $d['data'] ?? null) : '';
    $data = $back !== '' ? [] : gia_clean($kind, $d['data'] ?? null);
    if ($back !== '') { $pdo->prepare('UPDATE gia_items SET sealed=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind=?')->execute([$back, safe_int($d['id']), $kind]); return ['id' => safe_int($d['id']), 'prev' => null, 'data' => null]; }
    if ($kind === 'account' && $data['service'] === '') { throw new LcndaBadInput('Donne le nom du service (ex. la messagerie).'); }
    if ($kind === 'paper' && $data['holder'] === '' && $data['label'] === '') { throw new LcndaBadInput('Dis à qui est ce papier.'); }
    $id = safe_int($d['id'] ?? 0); $prev = null;
    if ($id > 0) {
        $s = $pdo->prepare('SELECT sealed, deleted FROM gia_items WHERE id=? AND kind=?'); $s->execute([$id, $kind]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if (!$r) { throw new LcndaBadInput('Élément introuvable.'); }
        $prev = gia_prev($pdo, $kind, $kind . ':' . $id, $r['sealed']);
        $pdo->prepare('UPDATE gia_items SET sealed=?, deleted=0, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([gia_seal($kind, $data), $id]);
    } else {
        $pdo->prepare('INSERT INTO gia_items(kind, sealed) VALUES(?, ?)')->execute([$kind, gia_seal($kind, $data)]);
        $id = (int) $pdo->lastInsertId();
    }
    return ['id' => $id, 'prev' => $prev, 'data' => $data];
}
function gia_item_flag(PDO $pdo, array $d, int $deleted): array
{
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('UPDATE gia_items SET deleted=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$deleted, $id]);
    if (!$s->rowCount()) { throw new LcndaBadInput('Élément introuvable.'); }
    return ['ok' => true, 'id' => $id];
}
function gia_page_save(PDO $pdo, array $d): array
{
    $kind = (string) ($d['kind'] ?? ''); if (!in_array($kind, GIA_PAGE_KINDS, true)) { throw new LcndaBadInput('Sorte de page manquante ou inconnue.'); }
    $s = $pdo->prepare('SELECT sealed FROM gia_pages WHERE kind=?'); $s->execute([$kind]); $old = $s->fetchColumn(); $s->closeCursor();
    $prev = gia_prev($pdo, 'page:' . $kind, $kind, $old);
    if (($d['data'] ?? null) === null) { $pdo->prepare('DELETE FROM gia_pages WHERE kind=?')->execute([$kind]); return ['prev' => $prev, 'data' => null]; }
    $back = gia_put_back($pdo, 'page:' . $kind, $d['data']);
    $data = $back !== '' ? null : gia_clean($kind, $d['data']);
    $pdo->prepare('INSERT INTO gia_pages(kind, sealed, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP) ON CONFLICT(kind) DO UPDATE SET sealed=excluded.sealed, updated_at=CURRENT_TIMESTAMP')->execute([$kind, $back !== '' ? $back : gia_seal('page:' . $kind, $data)]);
    return ['prev' => $prev, 'data' => $data];
}
function gia_value_save(PDO $pdo, array $d): array
{
    $oid = safe_int($d['object_id'] ?? 0);
    if ($oid <= 0 || !gia_has($pdo, 'family_objects')) { throw new LcndaBadInput('Objet introuvable.'); }
    $s = $pdo->prepare('SELECT 1 FROM family_objects WHERE id=?'); $s->execute([$oid]); $ok = $s->fetchColumn(); $s->closeCursor();
    if (!$ok) { throw new LcndaBadInput('Objet introuvable.'); }
    $s = $pdo->prepare('SELECT sealed FROM gia_values WHERE object_id=?'); $s->execute([$oid]); $old = $s->fetchColumn(); $s->closeCursor();
    $prev = gia_prev($pdo, 'value', 'value:' . $oid, $old);
    if (($d['data'] ?? null) === null) { $pdo->prepare('DELETE FROM gia_values WHERE object_id=?')->execute([$oid]); return ['prev' => $prev, 'data' => null]; }
    $back = gia_put_back($pdo, 'value', $d['data']);
    $data = $back !== '' ? null : gia_clean('value', $d['data']);
    if ($data && $data['years'] > 30) { $data['years'] = 30; }
    $pdo->prepare('INSERT INTO gia_values(object_id, sealed, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP) ON CONFLICT(object_id) DO UPDATE SET sealed=excluded.sealed, updated_at=CURRENT_TIMESTAMP')->execute([$oid, $back !== '' ? $back : gia_seal('value', $data)]);
    return ['prev' => $prev, 'data' => $data];
}

/* ═════════ 💾 santé des fichiers : une empreinte SHA-256 par média, calculée par petits paquets, reprise où elle s'était arrêtée ═════════ */
/** les fichiers des médias de la base (chemin relatif => id), sans adresse internet ni « .. » */
function gia_fp_files(PDO $pdo): array
{
    $out = [];
    if (!gia_has($pdo, 'media')) { return $out; }
    $s = $pdo->query("SELECT id, filename FROM media WHERE filename IS NOT NULL AND filename<>'' ORDER BY filename");
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $f = str_replace('\\', '/', (string) $r['filename']);
        if (str_contains($f, '://') || str_contains($f, '..') || str_starts_with($f, '/')) { continue; }
        $out[$f] = (int) $r['id'];
    }
    $s->closeCursor();
    ksort($out, SORT_STRING);
    return $out;
}
function gia_meta(PDO $pdo, string $k): string
{
    if (!gia_has($pdo, 'gia_meta')) { return ''; }
    $s = $pdo->prepare('SELECT v FROM gia_meta WHERE k=?'); $s->execute([$k]); $v = $s->fetchColumn(); $s->closeCursor();
    return $v === false ? '' : (string) $v;
}
function gia_meta_put(PDO $pdo, string $k, string $v): void { $pdo->prepare('INSERT INTO gia_meta(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v')->execute([$k, $v]); }
function gia_fp_status(PDO $pdo): array
{
    $files = gia_fp_files($pdo); $total = count($files);
    if (!gia_has($pdo, 'gia_fp')) { return ['total' => $total, 'known' => 0, 'ok' => 0, 'changed' => [], 'missing' => [], 'last' => '', 'cursor' => '', 'running' => false, 'done' => 0]; }
    $cnt = $pdo->query("SELECT state, COUNT(*) FROM gia_fp GROUP BY state")->fetchAll(PDO::FETCH_KEY_PAIR);
    $bad = $pdo->query("SELECT path, media_id, state, size, checked_at FROM gia_fp WHERE state IN ('changed','missing') ORDER BY state, path LIMIT 300")->fetchAll(PDO::FETCH_ASSOC);
    $titles = [];
    $ids = array_values(array_filter(array_map(static fn($r) => (int) $r['media_id'], $bad)));
    if ($ids) { $s = $pdo->prepare('SELECT id, title FROM media WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')'); $s->execute($ids); $titles = $s->fetchAll(PDO::FETCH_KEY_PAIR); $s->closeCursor(); }
    $row = static fn($r) => ['path' => (string) $r['path'], 'media_id' => (int) $r['media_id'], 'title' => (string) ($titles[(int) $r['media_id']] ?? ''), 'checked_at' => (string) $r['checked_at']];
    $cursor = gia_meta($pdo, 'fp_cursor');
    $done = 0; if ($cursor !== '') { foreach (array_keys($files) as $p) { if (strcmp((string) $p, $cursor) <= 0) { $done++; } } }
    return ['total' => $total, 'known' => array_sum(array_map('intval', $cnt)), 'ok' => (int) ($cnt['ok'] ?? 0),
        'changed' => array_map($row, array_values(array_filter($bad, static fn($r) => $r['state'] === 'changed'))),
        'missing' => array_map($row, array_values(array_filter($bad, static fn($r) => $r['state'] === 'missing'))),
        'last' => gia_meta($pdo, 'fp_last'), 'cursor' => $cursor, 'running' => $cursor !== '', 'done' => $done];
}
/** un paquet : au plus « max » fichiers et à peu près « budget » secondes ; à la fin du tour, ce qui n'a pas été vu est « disparu » */
function gia_fp_run(PDO $pdo, array $d): array
{
    @set_time_limit(120);
    $files = gia_fp_files($pdo);
    if (!empty($d['restart'])) { gia_meta_put($pdo, 'fp_cursor', ''); gia_meta_put($pdo, 'fp_run', ''); }
    $run = gia_meta($pdo, 'fp_run'); if ($run === '') { $run = bin2hex(random_bytes(6)); gia_meta_put($pdo, 'fp_run', $run); }
    $cursor = gia_meta($pdo, 'fp_cursor');
    $max = max(1, min(500, safe_int($d['max'] ?? 200, 200))); $budget = max(0.2, min(5.0, (float) ($d['budget'] ?? 1.5)));
    $t0 = microtime(true); $n = 0; $base = rtrim(str_replace('\\', '/', MEDIA_DIR), '/') . '/';
    $get = $pdo->prepare('SELECT sha, state FROM gia_fp WHERE path=?');
    $ins = $pdo->prepare("INSERT INTO gia_fp(path, media_id, size, sha, cur_sha, state, run) VALUES(?, ?, ?, ?, ?, 'ok', ?)");
    $upd = $pdo->prepare('UPDATE gia_fp SET media_id=?, size=?, cur_sha=?, state=?, run=?, checked_at=CURRENT_TIMESTAMP WHERE path=?');
    $last = $cursor;
    foreach ($files as $rel => $mid) {
        $rel = (string) $rel;
        if ($cursor !== '' && strcmp($rel, $cursor) <= 0) { continue; }
        if ($n >= $max || ($n > 0 && microtime(true) - $t0 > $budget)) { break; }
        $abs = $base . $rel;
        $get->execute([$rel]); $r = $get->fetch(PDO::FETCH_ASSOC); $get->closeCursor();
        if (!is_file($abs)) {
            if ($r) { $upd->execute([$mid, 0, '', 'missing', $run, $rel]); } else { $pdo->prepare("INSERT INTO gia_fp(path, media_id, state, run) VALUES(?, ?, 'missing', ?)")->execute([$rel, $mid, $run]); }
        } else {
            $sha = (string) hash_file('sha256', $abs); $size = (int) filesize($abs);
            if (!$r) { $ins->execute([$rel, $mid, $size, $sha, $sha, $run]); }
            elseif ((string) $r['sha'] === '') { $pdo->prepare("UPDATE gia_fp SET sha=?, cur_sha=?, size=?, state='ok', run=?, checked_at=CURRENT_TIMESTAMP WHERE path=?")->execute([$sha, $sha, $size, $run, $rel]); }
            else { $upd->execute([$mid, $size, $sha, $sha === (string) $r['sha'] ? 'ok' : 'changed', $run, $rel]); }
        }
        $last = $rel; $n++;
    }
    $finished = true;
    foreach (array_keys($files) as $p) { if (strcmp((string) $p, $last) > 0) { $finished = false; break; } }
    if ($finished) {
        // ce que le tour n'a pas vu : un média retiré de la base (on l'oublie) ; un fichier connu mais absent : « disparu »
        $pdo->prepare("DELETE FROM gia_fp WHERE run<>? AND media_id IS NOT NULL AND media_id NOT IN (SELECT id FROM media)")->execute([$run]);
        $pdo->prepare("UPDATE gia_fp SET state='missing' WHERE run<>? AND state<>'missing'")->execute([$run]);
        gia_meta_put($pdo, 'fp_cursor', ''); gia_meta_put($pdo, 'fp_run', ''); gia_meta_put($pdo, 'fp_last', date('c'));
    } else {
        gia_meta_put($pdo, 'fp_cursor', $last);
    }
    $done = 0; foreach (array_keys($files) as $p) { if (strcmp((string) $p, $last) <= 0) { $done++; } }
    return ['processed' => $n, 'done' => $finished ? count($files) : $done, 'total' => count($files), 'finished' => $finished];
}
/** « ✓ C'est voulu » : la nouvelle empreinte devient la référence (une photo retouchée) ; « ✕ Oublier » un fichier disparu ; ↶ remet la ligne */
function gia_fp_fix(PDO $pdo, array $d, string $how): array
{
    $paths = array_slice(array_values(array_filter(array_map('strval', (array) ($d['paths'] ?? [])), static fn($p) => $p !== '' && mb_strlen($p) < 1000)), 0, 1000);
    if (!$paths) { throw new LcndaBadInput('Aucun fichier choisi.'); }
    $get = $pdo->prepare('SELECT * FROM gia_fp WHERE path=?'); $prev = [];
    foreach ($paths as $p) {
        $get->execute([$p]); $r = $get->fetch(PDO::FETCH_ASSOC); $get->closeCursor(); if (!$r) { continue; }
        $prev[] = $r;
        if ($how === 'accept' && $r['state'] === 'changed') { $pdo->prepare("UPDATE gia_fp SET sha=cur_sha, state='ok' WHERE path=?")->execute([$p]); }
        elseif ($how === 'forget' && $r['state'] === 'missing') { $pdo->prepare('DELETE FROM gia_fp WHERE path=?')->execute([$p]); }
    }
    return ['prev' => $prev];
}
function gia_fp_undo(PDO $pdo, array $d): array
{
    $cols = ['path', 'media_id', 'size', 'sha', 'cur_sha', 'state', 'run', 'first_at', 'checked_at'];
    foreach (array_slice((array) ($d['prev'] ?? []), 0, 1000) as $r) {
        if (!is_array($r) || !is_string($r['path'] ?? null) || !in_array($r['state'] ?? '', ['ok', 'changed', 'missing'], true)) { continue; }
        if (!preg_match('/^[0-9a-f]{0,64}$/', (string) ($r['sha'] ?? '')) || !preg_match('/^[0-9a-f]{0,64}$/', (string) ($r['cur_sha'] ?? ''))) { continue; }
        $pdo->prepare('INSERT OR REPLACE INTO gia_fp(' . implode(',', $cols) . ') VALUES(' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_map(static fn($c) => match ($c) {
            'media_id' => ($r[$c] ?? null) === null ? null : safe_int($r[$c]), 'size' => safe_int($r[$c] ?? 0), default => mb_substr((string) ($r[$c] ?? ''), 0, 1000) }, $cols));
    }
    return ['ok' => true];
}

/* ═════════ API ═════════ */
function gia_get(PDO $pdo, array $g): array
{
    if (gia_ro()) { return ['locked' => true]; } // consultation, appareil invité : rien de tout ceci
    $op = (string) ($g['op'] ?? '');
    return match ($op) {
        'items' => gia_items($pdo, (string) ($g['kind'] ?? '')),
        'page' => gia_page($pdo, (string) ($g['kind'] ?? '')),
        'values' => gia_values($pdo),
        'due' => gia_due($pdo, $g),
        'fp' => gia_fp_status($pdo),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
function gia_write(PDO $pdo, array $d): array
{
    if (gia_ro()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
    gia_schema($pdo);
    return match ((string) ($d['op'] ?? '')) {
        'item_save' => gia_item_save($pdo, $d),
        'item_delete' => gia_item_flag($pdo, $d, 1),
        'item_restore' => gia_item_flag($pdo, $d, 0),
        'page_save' => gia_page_save($pdo, $d),
        'value_save' => gia_value_save($pdo, $d),
        'fp_run' => gia_fp_run($pdo, $d),
        'fp_accept' => gia_fp_fix($pdo, $d, 'accept'),
        'fp_forget' => gia_fp_fix($pdo, $d, 'forget'),
        'fp_undo' => gia_fp_undo($pdo, $d),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
function gia_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($action === 'gia' && !$isWrite) { json_response(gia_get($pdo, $_GET)); }
        if ($action === 'gia_write' && $isWrite) {
            $pdo->beginTransaction();
            try { $r = gia_write($pdo, $payload); $pdo->commit(); }
            catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
            json_response(['ok' => true, 'result' => $r]);
        }
        json_response(['error' => 'Demande inconnue.'], 400);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (Throwable $e) { json_response(['error' => 'Impossible pour le moment : ' . preg_replace('/[^\p{L}\p{N} .,’\'():-]/u', '', mb_substr($e->getMessage(), 0, 200))], 500); }
}
