<?php
declare(strict_types=1);

/**
 * 📦 Ce qui est à toi et n'est ni dans la base ni dans les médias, mais suit quand même les copies (.zip, sauvegarde automatique,
 * copie hors de l'ordinateur, copie vers un autre ordinateur, dossier partagé) :
 *  - « factures….registre » : le registre des devis et factures du cabinet (SHARED_DATA_DIR/factures-cabinet.sqlite) ;
 *  - « polices/ » : les polices importées (index.json et leurs fichiers) ;
 *  - « reglages-proposes.json » : les réglages proposés aux autres appareils (site-defaults.json, propre à la généalogie) ;
 *  - « cabinet.json » : « Mon cabinet » et les réglages du successoral (successoral.json).
 * Dans un .zip ou une copie, tout cela est dans un dossier « communs ».
 *
 * La règle au retour : on AJOUTE ce qui manque ici, on ne remplace jamais quelque chose de plus récent, et jamais deux pièces
 * avec le même numéro (la pièce d'ici est gardée telle quelle, l'autre registre est rangé à part et c'est dit).
 */

require_once __DIR__ . '/polices_fichier.php';

const COMM_REGISTRE = 'factures-cabinet.registre';
const COMM_REGLAGES = 'reglages-proposes.json';
const COMM_CABINET = 'cabinet.json';

function comm_t(string $s, array $v = []): string
{
    if (function_exists('i18n_t')) { return i18n_t($s, $v); }
    foreach ($v as $k => $x) { $s = str_replace('{' . $k . '}', (string) $x, $s); }
    return $s;
}

function comm_register_db(): string { return SHARED_DATA_DIR . '/factures-cabinet.sqlite'; }
function comm_check_dir(): string { return SHARED_DATA_DIR . '/factures-a-verifier'; }
function comm_settings_path(string $data): string { return $data === DATA_DIR ? SITE_DEFAULTS_PATH : $data . '/site-defaults.json'; }

function comm_json(string $f): ?array
{
    $j = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    return is_array($j) ? $j : null;
}

/** Écrit à côté puis renomme : disque plein, l'ancien fichier reste. */
function comm_put(string $file, string $bytes): bool
{
    if (!is_dir(dirname($file)) && !@mkdir(dirname($file), 0775, true) && !is_dir(dirname($file))) { return false; }
    $part = $file . '.' . bin2hex(random_bytes(3)) . '.part';
    if (@file_put_contents($part, $bytes) !== strlen($bytes) || !@rename($part, $file)) { @unlink($part); return false; }
    return true;
}

function comm_put_json(string $file, array $data): bool
{
    return comm_put($file, (string) json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
}

/** Les polices d'une liste (index.json), vérifiées comme à l'import ; les supprimées sont rendues à part (« deleted »). */
function comm_fonts(string $indexFile): array
{
    $out = [];
    foreach ((array) (comm_json($indexFile)['fonts'] ?? []) as $x) {
        if (!is_array($x) || !pf_id_ok((string) ($x['id'] ?? '')) || !isset(PF_TYPES[(string) ($x['ext'] ?? '')])) { continue; }
        $name = pf_clean_name($x['name'] ?? '');
        if ($name === '') { continue; }
        $out[(string) $x['id']] = ['id' => (string) $x['id'], 'name' => $name, 'ext' => (string) $x['ext'], 'size' => (int) ($x['size'] ?? 0),
            'added' => (string) ($x['added'] ?? ''), 'aliases' => array_values(array_filter(array_map('pf_clean_name', (array) ($x['aliases'] ?? [])))), 'deleted' => (int) ($x['deleted'] ?? 0)];
    }
    return $out;
}

/** Ajoute dans le dossier $to les polices de $from qu'il n'a pas. $skip : identifiants à ne pas reprendre. Rend les identifiants ajoutés. */
function comm_fonts_add(string $from, string $to, array $skip = []): array
{
    $src = comm_fonts($from . '/index.json');
    if (!$src) { return []; }
    $dst = comm_fonts($to . '/index.json');
    $added = [];
    foreach ($src as $id => $f) {
        if ($f['deleted'] || isset($skip[$id])) { continue; }
        $target = $to . '/' . $id . '.' . $f['ext'];
        if (isset($dst[$id]) && is_file($target)) { continue; } // déjà là (même supprimée ici depuis peu : ton choix d'ici est gardé)
        $file = $from . '/' . $id . '.' . $f['ext'];
        if (!is_file($file) || filesize($file) > PF_MAX_BYTES || pf_sniff((string) @file_get_contents($file, false, null, 0, 12)) === '') { continue; }
        if (!comm_put($target, (string) file_get_contents($file))) { continue; }
        $f['name'] = pf_unique_name(array_values($dst), $f['name'], $id);
        $dst[$id] = $f; $added[] = $id;
    }
    if ($added) { comm_put_json($to . '/index.json', ['version' => 1, 'fonts' => array_values($dst)]); }
    return $added;
}

/**
 * Les réglages proposés : ce qui manque à $to est ajouté ; pour un réglage des deux côtés, le plus récent des deux fichiers
 * gagne. L'ancien fichier est gardé à côté (« .avant »). Vrai si quelque chose a changé.
 */
function comm_settings_merge(string $from, string $to): bool
{
    $in = comm_json($from);
    if (!is_array($in['settings'] ?? null) || !$in['settings']) { return false; }
    $here = comm_json($to);
    if (!is_file($to)) { return comm_put($to, (string) file_get_contents($from)); }
    if (!is_array($here['settings'] ?? null)) { return false; } // illisible ici : on n'y touche pas
    $newer = strtotime((string) ($in['updated_at'] ?? '')) > strtotime((string) ($here['updated_at'] ?? ''));
    $merged = $newer ? array_merge($here['settings'], $in['settings']) : array_merge($in['settings'], $here['settings']);
    if ($merged == $here['settings']) { return false; }
    @copy($to, $to . '.avant');
    return comm_put_json($to, ['updated_at' => $newer ? $in['updated_at'] : ($here['updated_at'] ?? date('c')), 'settings' => $merged]);
}

/* ═════════ 🧾 Le registre ═════════ */

function comm_pdo(string $file): PDO
{
    $p = new PDO('sqlite:' . $file, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $p->exec('PRAGMA busy_timeout = 30000');
    return $p;
}

/** Nombre de pièces d'un registre ; -1 s'il n'existe pas encore de registre lisible dans ce fichier. */
function comm_register_count(string $file): int
{
    if (!is_file($file) || !filesize($file)) { return -1; }
    $p = comm_pdo($file);
    if (!$p->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='succ_invoices'")->fetchColumn()) { return -1; }
    return (int) $p->query('SELECT count(*) FROM succ_invoices')->fetchColumn();
}

/** Une photo cohérente du registre d'ici dans $to ; faux s'il n'y a aucune pièce. */
function comm_register_snapshot(string $to): bool
{
    if (comm_register_count(comm_register_db()) < 1) { return false; }
    $p = comm_pdo(comm_register_db());
    @unlink($to);
    $p->exec('VACUUM main INTO ' . $p->quote($to));
    return is_file($to);
}

function comm_lines(PDO $p, int $id): array
{
    $s = $p->prepare('SELECT pos, label, qty_milli, unit_cents, total_cents FROM succ_invoice_lines WHERE invoice_id=? ORDER BY pos, id');
    $s->execute([$id]);
    return $s->fetchAll();
}

/**
 * Fusionne le registre $incoming dans celui d'ici. Les pièces qui manquent ici sont ajoutées ; un brouillon devenu facture là-bas
 * devient facture ici ; « payée » suit la modification la plus récente. Un même numéro avec un autre contenu : la pièce d'ici reste,
 * l'autre n'est pas ajoutée (liste « conflicts »). Les compteurs prennent le plus grand : un numéro n'est jamais redonné.
 * $seen (dossier partagé) : les brouillons déjà vus ne reviennent pas s'ils ont été effacés ici.
 */
function comm_register_merge(string $incoming, ?array &$seen = null): array
{
    $out = ['added' => 0, 'updated' => 0, 'conflicts' => [], 'error' => ''];
    try {
        $src = comm_pdo($incoming);
        if ((string) $src->query('PRAGMA quick_check')->fetchColumn() !== 'ok') { throw new RuntimeException('abîmé'); }
        foreach ($src->query("SELECT name FROM sqlite_master WHERE type IN ('trigger','view')")->fetchAll() as $o) { throw new RuntimeException('objets inattendus'); }
        $rows = $src->query('SELECT * FROM succ_invoices ORDER BY id')->fetchAll();
    } catch (Throwable) {
        $out['error'] = comm_t('🧾 Le registre des factures de cette copie est illisible : celui d’ici n’a pas été touché.');
        return $out;
    }
    if (!$rows) { return $out; }
    $key = static fn(array $r) => $r['kind'] . '|' . $r['created_at'];
    $db = comm_register_db();
    try { $count = comm_register_count($db); }
    catch (Throwable) { // le registre d'ici est abîmé : il n'est pas touché, l'autre est rangé à part
        comm_keep_aside($incoming);
        $out['error'] = comm_t('🧾 Le registre des factures d’ici est illisible : il n’a pas été touché.');
        return $out;
    }
    require_once __DIR__ . '/successoral_factures.php';
    if (!is_dir(dirname($db))) { @mkdir(dirname($db), 0775, true); }
    $b = comm_pdo($db);
    $b->exec('PRAGMA journal_mode = WAL');
    succ_inv_schema($b);
    $before = '';
    if ($count > 0) { // rien n'est perdu : le registre d'avant la fusion est gardé
        if (!is_dir(comm_check_dir())) { @mkdir(comm_check_dir(), 0775, true); }
        $before = comm_check_dir() . '/avant-fusion-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '.sqlite';
        $b->exec('VACUUM main INTO ' . $b->quote($before));
    }
    $cols = array_column($b->query('PRAGMA table_info(succ_invoices)')->fetchAll(), 'name');
    $take = static fn(array $r) => array_diff_key(array_intersect_key($r, array_flip($cols)), ['id' => 1]);
    $write = static function (int $id, array $r, array $lines) use ($b, $take): int {
        $v = $take($r);
        if ($id) {
            $b->prepare('UPDATE succ_invoices SET ' . implode(', ', array_map(static fn($c) => $c . '=?', array_keys($v))) . ' WHERE id=?')->execute([...array_values($v), $id]);
            $b->prepare('DELETE FROM succ_invoice_lines WHERE invoice_id=?')->execute([$id]);
        } else {
            $b->prepare('INSERT INTO succ_invoices(' . implode(',', array_keys($v)) . ') VALUES(' . implode(',', array_fill(0, count($v), '?')) . ')')->execute(array_values($v));
            $id = (int) $b->lastInsertId();
        }
        foreach ($lines as $l) { $b->prepare('INSERT INTO succ_invoice_lines(invoice_id, pos, label, qty_milli, unit_cents, total_cents) VALUES(?,?,?,?,?,?)')->execute([$id, $l['pos'], $l['label'], $l['qty_milli'], $l['unit_cents'], $l['total_cents']]); }
        return $id;
    };
    $b->exec('BEGIN IMMEDIATE');
    try {
        $local = $b->query('SELECT * FROM succ_invoices')->fetchAll();
        $byNumber = []; $twins = [];
        foreach ($local as $r) { if ($r['number'] !== '') { $byNumber[$r['number']] = $r; } $twins[$key($r)][] = $r; }
        $map = []; $used = [];
        foreach ($rows as $r) {
            $srcId = (int) $r['id']; $lines = comm_lines($src, $srcId); $number = (string) $r['number'];
            if ($r['ref_id'] !== null) { $r['ref_id'] = $map[(int) $r['ref_id']] ?? null; }
            if ($number !== '' && isset($byNumber[$number])) {
                $h = $byNumber[$number];
                $same = true;
                foreach (['kind', 'day', 'client_name', 'client_address', 'total_ht', 'total_vat', 'total_ttc', 'rate_text', 'case_number', 'created_at', 'emitted_at'] as $c) { if ((string) $h[$c] !== (string) $r[$c]) { $same = false; } }
                if ($same && json_encode(comm_lines($b, (int) $h['id'])) !== json_encode($lines)) { $same = false; }
                if (!$same) { $out['conflicts'][] = $number; continue; }
                $map[$srcId] = (int) $h['id']; $used[(int) $h['id']] = true;
                if ((string) $r['updated_at'] > (string) $h['updated_at'] && ($r['paid_on'] !== $h['paid_on'] || $r['paid_how'] !== $h['paid_how'] || $r['status'] !== $h['status'])) {
                    $b->prepare('UPDATE succ_invoices SET paid_on=?, paid_how=?, status=?, updated_at=? WHERE id=?')->execute([$r['paid_on'], $r['paid_how'], $r['status'], $r['updated_at'], (int) $h['id']]);
                    $out['updated']++;
                }
                continue;
            }
            // la même pièce sous une autre forme (brouillon d'un côté, émise de l'autre) : même sorte, créée au même instant
            $twin = null;
            foreach ($twins[$key($r)] ?? [] as $t) {
                if (isset($used[(int) $t['id']])) { continue; }
                if ($t['client_name'] === $r['client_name']) { $twin = $t; break; }
                if ($t['number'] === '' || $number === '') { $twin ??= $t; }
            }
            if ($twin) {
                $map[$srcId] = (int) $twin['id']; $used[(int) $twin['id']] = true;
                if ($number === '') { // le brouillon d'ici est gardé, sauf si celui d'ailleurs est plus récent ; une pièce émise ici ne redevient jamais brouillon
                    if ($twin['number'] === '' && (string) $r['updated_at'] > (string) $twin['updated_at']) { $write((int) $twin['id'], $r, $lines); $out['updated']++; }
                } elseif ($twin['number'] === '') { $write((int) $twin['id'], $r, $lines); $byNumber[$number] = $r + ['id' => $twin['id']]; $byNumber[$number]['id'] = (int) $twin['id']; $out['updated']++; }
                else { $out['conflicts'][] = $number . ' / ' . $twin['number']; }
                continue;
            }
            if ($number === '' && $seen !== null && isset($seen['drafts'][$key($r)])) { continue; }
            // un seul avoir par facture, une seule facture par devis
            if ($r['ref_id'] !== null && in_array($r['kind'], ['avoir', 'facture'], true)) {
                $s = $b->prepare('SELECT number FROM succ_invoices WHERE kind=? AND ref_id=?'); $s->execute([$r['kind'], $r['ref_id']]);
                if (($other = $s->fetchColumn()) !== false) { $out['conflicts'][] = ($number ?: '…') . ' / ' . ($other ?: '…'); continue; }
            }
            $map[$srcId] = $id = $write(0, $r, $lines); $used[$id] = true; $out['added']++;
            if ($number !== '') { $byNumber[$number] = ['id' => $id] + $r; }
        }
        foreach ($src->query('SELECT kind, period, last FROM succ_invoice_counters')->fetchAll() as $c) {
            $b->prepare('INSERT INTO succ_invoice_counters(kind, period, last) VALUES(?,?,?) ON CONFLICT(kind, period) DO UPDATE SET last=MAX(last, excluded.last)')->execute([$c['kind'], $c['period'], (int) $c['last']]);
        }
        $b->exec('COMMIT');
    } catch (Throwable $e) {
        try { $b->exec('ROLLBACK'); } catch (Throwable) {}
        if ($before !== '') { @unlink($before); }
        comm_keep_aside($incoming);
        $out = ['added' => 0, 'updated' => 0, 'conflicts' => [], 'error' => comm_t('🧾 Le registre des factures n’a pas pu être fusionné : celui d’ici n’a pas été touché.')];
        return $out;
    }
    if ($seen !== null) { foreach ($rows as $r) { $seen['drafts'][$key($r)] = 1; } }
    if ($before !== '' && !$out['added'] && !$out['updated']) { @unlink($before); }
    if ($out['conflicts']) {
        $out['conflicts'] = array_values(array_unique($out['conflicts']));
        $out['kept'] = comm_keep_aside($incoming, $out['conflicts']);
    }
    return $out;
}

/** Un registre reçu qu'on ne peut pas fusionner en entier : rangé à part (une fois) et noté dans la liste « à vérifier ». */
function comm_keep_aside(string $file, array $numbers = []): string
{
    $dir = comm_check_dir();
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) { return ''; }
    $p = comm_pdo($file);
    try { $sum = sha1((string) json_encode($p->query('SELECT number, day, client_name, total_ttc, emitted_at FROM succ_invoices ORDER BY id')->fetchAll())); }
    catch (Throwable) { $sum = (string) sha1_file($file); }
    $p = null;
    $to = $dir . '/autre-registre-' . substr($sum, 0, 12) . '.sqlite';
    if (!is_file($to) && !@copy($file, $to)) { return ''; }
    $list = comm_json($dir . '/liste.json') ?? [];
    if (!isset($list[basename($to)])) { $list[basename($to)] = ['at' => date('c'), 'numbers' => $numbers]; comm_put_json($dir . '/liste.json', $list); }
    return $to;
}

/** Les registres rangés à part, à vérifier par toi. */
function comm_to_check(): array
{
    $out = [];
    foreach (comm_json(comm_check_dir() . '/liste.json') ?? [] as $n => $x) {
        if (is_file(comm_check_dir() . '/' . basename((string) $n))) { $out[] = ['path' => comm_check_dir() . '/' . basename((string) $n), 'at' => (string) ($x['at'] ?? ''), 'numbers' => array_slice((array) ($x['numbers'] ?? []), 0, 20)]; }
    }
    return $out;
}

/** Les phrases à montrer après une fusion du registre. */
function comm_register_messages(array $r): array
{
    $m = [];
    if ($r['error'] !== '') { $m[] = $r['error']; }
    if ($r['added'] + $r['updated'] > 0) { $m[] = comm_t('🧾 Registre des devis et factures : pièces remises ou mises à jour : {n}.', ['n' => $r['added'] + $r['updated']]); }
    if ($r['conflicts']) {
        $m[] = comm_t('🧾 Des numéros de factures existent des deux côtés avec un contenu différent : {numbers}. Celles d’ici sont gardées telles quelles. L’autre registre est rangé à part, à vérifier : {path}',
            ['numbers' => implode(', ', array_slice($r['conflicts'], 0, 12)), 'path' => (string) ($r['kept'] ?? '')]);
    }
    return $m;
}

/* ═════════ Écrire et reprendre le dossier « communs » ═════════ */

/**
 * Écrit dans $to ce qui est commun (en ajoutant à ce qui s'y trouve déjà). $register : le registre aussi (jamais en clair hors
 * de l'ordinateur quand une généalogie est protégée : au choix de l'appelant). $data : la généalogie des réglages proposés.
 */
function comm_write(string $to, bool $register, string $data = DATA_DIR, string $registerName = COMM_REGISTRE): void
{
    if (is_file(pf_dir() . '/index.json')) { comm_fonts_add(pf_dir(), $to . '/polices'); }
    if (is_file($set = comm_settings_path($data))) { comm_settings_merge($set, $to . '/' . COMM_REGLAGES); }
    $cab = SHARED_DATA_DIR . '/successoral.json';
    if ($register && is_file($cab) && (!is_file($to . '/' . COMM_CABINET) || filemtime($cab) >= filemtime($to . '/' . COMM_CABINET))) { comm_put($to . '/' . COMM_CABINET, (string) file_get_contents($cab)); }
    $count = 0;
    if ($register) {
        try { $count = comm_register_count(comm_register_db()); }
        catch (Throwable $e) { // registre illisible : joint tel quel (jamais repris tout seul), la sauvegarde ne s'arrête pas pour lui
            if ($registerName !== COMM_REGISTRE) { throw new RuntimeException(comm_t('🧾 Le registre des factures n’a pas pu être copié (place insuffisante ?).')); }
            comm_put($to . '/factures-cabinet-illisible.registre', (string) file_get_contents(comm_register_db()));
        }
    }
    if ($count > 0) {
        if (!is_dir($to)) { @mkdir($to, 0775, true); }
        $part = $to . '/.' . $registerName . '.' . bin2hex(random_bytes(3)) . '.part';
        $ok = comm_register_snapshot($part);
        if ($ok && @sha1_file($part) === @sha1_file($to . '/' . $registerName)) { @unlink($part); return; } // rien n'a changé
        if (!$ok || !@rename($part, $to . '/' . $registerName)) { @unlink($part); throw new RuntimeException(comm_t('🧾 Le registre des factures n’a pas pu être copié (place insuffisante ?).')); }
    }
}

/**
 * Reprend le dossier « communs » $from. Rend les phrases à dire. $data : la généalogie qui reçoit les réglages proposés.
 * $seen (dossier partagé) : ce qui a déjà été vu ne revient pas s'il a été retiré ici.
 */
function comm_restore(string $from, string $data = DATA_DIR, ?array &$seen = null, string $mine = ''): array
{
    $messages = [];
    if (!is_dir($from)) { return $messages; }
    $skip = $seen['fonts'] ?? [];
    $added = comm_fonts_add($from . '/polices', pf_dir(), $skip);
    if ($seen !== null) { foreach (comm_fonts($from . '/polices/index.json') as $id => $_) { $seen['fonts'][$id] = 1; } }
    if ($added) { $messages[] = comm_t('Polices importées remises : {n}.', ['n' => count($added)]); }
    if (is_file($from . '/' . COMM_REGLAGES) && comm_settings_merge($from . '/' . COMM_REGLAGES, comm_settings_path($data))) { $messages[] = comm_t('Les réglages proposés aux autres appareils ont été remis.'); }
    if (is_file($from . '/' . COMM_CABINET) && !is_file(SHARED_DATA_DIR . '/successoral.json') && comm_json($from . '/' . COMM_CABINET) !== null) {
        comm_put(SHARED_DATA_DIR . '/successoral.json', (string) file_get_contents($from . '/' . COMM_CABINET));
    }
    foreach (glob($from . '/*.registre') ?: [] as $reg) {
        if (basename($reg) === $mine) { continue; } // le nôtre, écrit au dernier passage
        // on travaille sur une copie : le fichier de la sauvegarde n'est jamais modifié
        $tmp = tempnam(sys_get_temp_dir(), 'lcnda-reg');
        if (!$tmp || !@copy($reg, $tmp)) { if ($tmp) { @unlink($tmp); } continue; }
        $r = comm_register_merge($tmp, $seen);
        if ($seen !== null && $r['conflicts']) { // dossier partagé : un même désaccord n'est pas redit à chaque passage (il reste dans la liste « à vérifier »)
            $k = sha1(implode('|', $r['conflicts']));
            if (isset($seen['conflicts'][$k])) { $r['conflicts'] = []; }
            $seen['conflicts'][$k] = 1;
        }
        $messages = array_merge($messages, comm_register_messages($r));
        foreach (['', '-wal', '-shm'] as $x) { @unlink($tmp . $x); }
    }
    return $messages;
}

/**
 * 🔄 Deux ordinateurs : ce qui est commun passe aussi par le dossier partagé (« communs ») : on prend ce que l'autre y a mis,
 * puis on y ajoute le nôtre. Chaque ordinateur écrit SON registre (un fichier par ordinateur). Rend les phrases à dire.
 */
function comm_sync(string $root, string $machine, string $base, bool $register): array
{
    $stateFile = SHARED_DATA_DIR . '/communs-recus.json';
    $state = comm_json($stateFile) ?? [];
    $seen = (array) ($state[$base] ?? []) + ['fonts' => [], 'drafts' => [], 'conflicts' => []];
    $mine = 'factures-cabinet-' . $machine . '.registre';
    $messages = $register ? comm_restore($root . '/communs', DATA_DIR, $seen, $mine) : [];
    if (!$register) { // une généalogie protégée : le registre et « Mon cabinet » ne passent pas par un dossier
        if (comm_fonts_add($root . '/communs/polices', pf_dir(), $seen['fonts'])) { $messages[] = comm_t('Des polices importées sont arrivées de l’autre ordinateur.'); }
        if (is_file($root . '/communs/' . COMM_REGLAGES)) { comm_settings_merge($root . '/communs/' . COMM_REGLAGES, comm_settings_path(DATA_DIR)); }
    }
    comm_write($root . '/communs', $register, DATA_DIR, $mine);
    foreach (comm_fonts(pf_dir() . '/index.json') as $id => $_) { $seen['fonts'][$id] = 1; }
    $state[$base] = $seen;
    comm_put_json($stateFile, $state);
    return $messages;
}

/** Un dossier temporaire à soi, effacé par comm_tmp_drop. */
function comm_tmp(): string
{
    $d = sys_get_temp_dir() . '/lcnda-communs-' . bin2hex(random_bytes(6));
    if (!@mkdir($d, 0700, true)) { throw new RuntimeException('Impossible de créer le dossier temporaire de la sauvegarde.'); }
    return $d;
}

/** Les fichiers d'un dossier « communs » (nom relatif ⇒ chemin). */
function comm_list(string $dir): array
{
    $out = [];
    foreach (array_merge(glob($dir . '/*') ?: [], glob($dir . '/polices/*') ?: []) as $f) {
        if (is_file($f) && !str_ends_with($f, '.part') && !str_ends_with($f, '.avant')) { $out[substr($f, strlen($dir) + 1)] = $f; }
    }
    return $out;
}

/** Un nom accepté dans un dossier « communs » (rien d'autre n'est écrit depuis une copie reçue). */
function comm_name_ok(string $name): bool
{
    return (bool) preg_match('#^(factures-cabinet[A-Za-z0-9-]*\.registre|reglages-proposes\.json|cabinet\.json|polices/(index\.json|[a-f0-9]{24}\.(ttf|otf|woff2?)))$#D', $name);
}

function comm_tmp_drop(string $dir): void
{
    foreach ([$dir . '/polices', $dir] as $d) {
        foreach (is_dir($d) ? scandir($d) : [] as $n) { if (is_file($d . '/' . $n)) { @unlink($d . '/' . $n); } }
        @rmdir($d);
    }
}
