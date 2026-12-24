<?php
declare(strict_types=1);

/**
 * 🗂 Les modèles d'enquête (assets/js/heritage-enquete-modeles.js) et les 12 blocs du lot 7 (assets/js/heritage-blocs-communs7.js).
 *
 *  1. Ce que le serveur vérifie des blocs du lot 7 (appelé par lib/enquetes_plus.php : enqp_custom_one, enqp_custom_fix, enqp_custom_kiosk) :
 *     🏛 demarch · 🗄 srcser · 👥 involved · ⛔ limits · 🪪 fmatri · ⚓ crew · 🎖 services · 🏅 medals · 💶 pension · ✍ sigcmp · 🧰 worklife · 🏘 censuss.
 *     Les démarches envoyées et pas encore répondues donnent leurs « tasks » (relancer le … ) : enqp_reminders_sync en fait des Rappels.
 *  2. « Mes modèles » et les modèles fournis modifiés ou cachés, rangés dans la généalogie (ils suivent la sauvegarde) : table enquete_modeles,
 *     créée au premier besoin (pas de migration numérotée). Les modèles du navigateur (localStorage genealogie-enquete-modeles) y passent
 *     une fois (op migrate : chaque numéro n'est repris qu'une fois). Supprimer = mis de côté (↶ restore).
 *  3. ⤓ Exporter / ⤒ Importer un modèle (.lcnda-modele) : liste blanche, rien de privé (ni contenu, ni personne, ni image, ni bloc privé),
 *     ni script, 200 Ko au plus.
 *  4. 🔐 Enquête confidentielle (modèle 🧭 et 🤝) : jamais en consultation (borne, invité du réseau local), même pas son titre ;
 *     verrou facultatif : un mot de passe pour ce dossier, sur le modèle du mot de passe de la généalogie (lib/verrou.php : glock_hash,
 *     glock_verify, glock_check_new) ; « 📜 Qui a vu quoi » note chaque ouverture (case_open). Table investigation_conf.
 * Essais : tests/test-enquete-modeles.js
 */

const ENQM_KINDS = ['demarch', 'srcser', 'involved', 'limits', 'fmatri', 'crew', 'services', 'medals', 'pension', 'sigcmp', 'worklife', 'censuss'];
const ENQM_PART = ['srcser', 'involved', 'fmatri', 'crew', 'services', 'medals', 'pension', 'sigcmp', 'worklife', 'censuss']; // ⛔ et 🏛 jamais dans un bloc composé
const ENQM_MAX_IMPORT = 200000;
/** les champs de chaque sorte : [clé => [type, taille]] ; types : s (texte), d (date AAAA-MM-JJ), n (nombre), b (oui/non), e (liste), p (personne), m (image) */
const ENQM_ROWS = [
    'srcser' => ['s' => ['s', 120], 'what' => ['s', 300], 'y' => ['s', 60], 'st' => ['e', ['todo', 'done']], 'res' => ['s', 300], 'd' => ['d', 0]],
    'involved' => ['p' => ['p', 0], 'n' => ['s', 120], 'role' => ['s', 80], 'nb' => ['n', 9999], 'note' => ['s', 300]],
    'crew' => ['n' => ['s', 120], 'age' => ['s', 20], 'fn' => ['s', 80], 'orig' => ['s', 120], 'me' => ['b', 0]],
    'services' => ['d' => ['s', 40], 'u' => ['s', 200], 'g' => ['s', 80], 'pl' => ['s', 120], 'note' => ['s', 300]],
    'medals' => ['n' => ['s', 120], 'd' => ['s', 40], 'why' => ['s', 2000], 'src' => ['s', 300], 'mid' => ['m', 0]],
    'pension' => ['t' => ['s', 200], 'done' => ['b', 0]],
    'sigcmp' => ['mid' => ['m', 0], 'act' => ['s', 200], 'd' => ['s', 40], 'who' => ['s', 120], 'note' => ['s', 300]],
    'worklife' => ['d' => ['s', 40], 'k' => ['e', ['app', 'livret', 'patente', 'corpo', 'lieu', 'accident', 'retraite', 'autre']], 't' => ['s', 300], 'src' => ['s', 300]],
    'censuss' => ['n' => ['s', 120]],
];
const ENQM_HEAD = [
    'srcser' => ['dep' => 120],
    'fmatri' => ['classe' => 20, 'num' => 40, 'bureau' => 120, 'nais' => 200, 'parents' => 200, 'metier' => 120, 'sig' => 2000, 'instr' => 40, 'aff' => 4000, 'bles' => 2000, 'camp' => 2000, 'deco' => 2000, 'adr' => 2000, 'cote' => 120],
    'crew' => ['ship' => 120, 'port' => 120, 'from' => 40, 'to' => 40, 'cote' => 120],
    'pension' => ['pk' => 10, 'who' => 120, 'rate' => 40, 'amount' => 60, 'since' => 40, 'cote' => 120, 'note' => 2000],
    'sigcmp' => ['verdict' => 10],
    'censuss' => ['years' => 200],
];

/* ═════════ 1. les blocs du lot 7 ═════════ */

function enqm_date_add(string $d, int $n): string
{
    $t = strtotime($d . ' 12:00:00'); if ($t === false) { return ''; }
    return date('Y-m-d', $t + $n * 86400);
}
/** les rappels d'un bloc 🏛 : une démarche envoyée, pas faite ni répondue, relancée N jours après (90 j le CNAOP, 30 j un service, 45 j un greffe) */
function enqm_tasks(array $steps): array
{
    $out = [];
    foreach ($steps as $s) {
        if ($s['sent'] === '' || $s['days'] <= 0) { continue; }
        $out[] = ['id' => 't' . $s['id'], 't' => 'Relancer : ' . $s['t'], 'd' => enqm_date_add($s['sent'], $s['days']), 'done' => $s['done'] || $s['recv'] !== '', 'rid' => $s['rid']];
    }
    return $out;
}
/** un bloc du lot 7, revu ; $out arrive avec la base commune (id, sorte, titre, icône, couleur) : on ne garde que nos clés */
function enqm_one(array $c, array &$out, array &$refs): void
{
    $kind = (string) $out['kind'];
    $o = array_intersect_key($out, array_flip(['id', 'kind', 'title', 'icon', 'color', 'fold']));
    if ($kind === 'limits') { $o['keep'] = !empty($c['keep']); $out = $o; return; }
    if ($kind === 'demarch') {
        $o['steps'] = []; $oldRid = [];
        foreach (enqp3_list($c['tasks'] ?? null, 60) as $t) { $oldRid[(string) ($t['id'] ?? '')] = max(0, (int) ($t['rid'] ?? 0)); }
        foreach (enqp3_list($c['steps'] ?? null, 40) as $s) {
            $t = trim(enqp_str($s['t'] ?? '', 200)); if ($t === '') { continue; }
            $id = enqp_sid($s['id'] ?? '', 's');
            $checks = [];
            foreach (enqp3_list($s['checks'] ?? null, 20) as $x) { $ct = trim(enqp_str($x['t'] ?? '', 200)); if ($ct !== '') { $checks[] = ['t' => $ct, 'done' => !empty($x['done'])]; } }
            $o['steps'][] = ['id' => $id, 'pre' => preg_match('~^[a-z]{1,12}$~', (string) ($s['pre'] ?? '')) ? (string) $s['pre'] : '', 't' => $t, 'who' => enqp_str($s['who'] ?? '', 300),
                'join' => enqp_str($s['join'] ?? '', 300), 'wait' => enqp_str($s['wait'] ?? '', 120), 'days' => max(0, min(999, (int) ($s['days'] ?? 0))),
                'sent' => enqp_ymd($s['sent'] ?? ''), 'recv' => enqp_ymd($s['recv'] ?? ''), 'done' => !empty($s['done']), 'note' => enqp_str($s['note'] ?? '', 2000),
                'ltr' => in_array($s['ltr'] ?? '', ['cnaop', 'ase', 'mat', 'mairie', 'greffe'], true) ? (string) $s['ltr'] : '', 'checks' => $checks, 'rid' => $oldRid['t' . $id] ?? 0];
        }
        $o['tasks'] = enqm_tasks($o['steps']);
        foreach ($o['steps'] as &$s) { unset($s['rid']); } unset($s);
        $out = $o; return;
    }
    $v = is_array($c['v'] ?? null) ? $c['v'] : [];
    if (isset(ENQM_HEAD[$kind])) {
        $o['v'] = [];
        foreach (ENQM_HEAD[$kind] as $k => $max) { $x = trim(enqp_str($v[$k] ?? '', $max)); if ($x !== '') { $o['v'][$k] = $x; } }
        $o['v'] = (object) $o['v'];
    }
    if ($kind === 'fmatri') { $o['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $o['f'] = ''; }
    $o['rows'] = [];
    $spec = ENQM_ROWS[$kind] ?? [];
    $years = $kind === 'censuss' ? array_slice(array_values(array_filter(array_map('intval', preg_split('~[,;\s]+~', (string) ($v['years'] ?? '')) ?: []), static fn($y) => $y > 1000 && $y < 2100)), 0, 20) : [];
    foreach (enqp3_list($c['rows'] ?? null, 300) as $r) {
        $row = ['id' => enqp_sid($r['id'] ?? '', 'r')];
        foreach ($spec as $k => [$ty, $opt]) {
            switch ($ty) {
                case 's': $row[$k] = trim(enqp_str($r[$k] ?? '', (int) $opt)); break;
                case 'd': $row[$k] = enqp_ymd($r[$k] ?? ''); break;
                case 'n': $row[$k] = max(0, min((int) $opt, (int) ($r[$k] ?? 0))); break;
                case 'b': $row[$k] = !empty($r[$k]); break;
                case 'e': $row[$k] = in_array($r[$k] ?? '', $opt, true) ? (string) $r[$k] : $opt[0]; break;
                case 'p': $p = enqp3_person($r[$k] ?? null); $row[$k] = $p ?: ['id' => 0, 'n' => '']; break;
                case 'm': $row['mid'] = enqp3_media($refs, $r['mid'] ?? 0); $row['f'] = ''; break;
            }
        }
        if ($kind === 'censuss') { $cells = []; $rv = is_array($r['v'] ?? null) ? $r['v'] : []; foreach ($years as $y) { $x = trim(enqp_str($rv[(string) $y] ?? '', 120)); if ($x !== '') { $cells[(string) $y] = $x; } } $row['v'] = (object) $cells; }
        $o['rows'][] = $row;
    }
    $out = $o;
}
/** 🖼 les images du lot 7 : leur fichier relu dans la base (jamais celui envoyé) */
function enqm_fix(array &$c, array $rows): void
{
    if (!in_array($c['kind'] ?? '', ENQM_KINDS, true)) { return; }
    $f = static function (int $mid) use ($rows): string { $r = $rows[$mid] ?? null; return $r ? (string) $r['filename'] : ''; };
    if (isset($c['mid'])) { $c['f'] = $f((int) $c['mid']); if ($c['f'] === '') { $c['mid'] = 0; } }
    if (is_array($c['rows'] ?? null)) { foreach ($c['rows'] as &$r) { if (is_array($r) && isset($r['mid'])) { $r['f'] = $f((int) $r['mid']); if ($r['f'] === '') { $r['mid'] = 0; } } } unset($r); }
}
function enqm_mids(array $c): array
{
    if (!in_array($c['kind'] ?? '', ENQM_KINDS, true)) { return []; }
    $m = [(int) ($c['mid'] ?? 0)];
    foreach (is_array($c['rows'] ?? null) ? $c['rows'] : [] as $r) { if (is_array($r)) { $m[] = (int) ($r['mid'] ?? 0); } }
    return array_filter($m);
}
/** 🔒 en consultation : 👥 un vivant ou une fiche confidentielle sans son nom, images privées retirées, 🏛 dates et rappels gardés à l'écran mais sans numéro */
function enqm_kiosk(array $c, callable $mini, array $priv): array
{
    if (!in_array($c['kind'] ?? '', ENQM_KINDS, true)) { return $c; }
    if (isset($c['mid']) && !empty($priv[(int) $c['mid']])) { $c['mid'] = 0; $c['f'] = ''; }
    if (is_array($c['rows'] ?? null)) {
        foreach ($c['rows'] as &$r) {
            if (!is_array($r)) { continue; }
            if (isset($r['mid']) && !empty($priv[(int) $r['mid']])) { $r['mid'] = 0; $r['f'] = ''; }
            if (is_array($r['p'] ?? null) && (int) ($r['p']['id'] ?? 0) > 0) { $m = $mini((int) $r['p']['id']); if (!$m) { $r['p'] = ['id' => 0, 'n' => '?']; $r['n'] = ''; } elseif ((int) $m['id'] === 0) { $r['p'] = ['id' => 0, 'n' => $m['name']]; $r['n'] = ''; } }
        }
        unset($r);
    }
    if (is_array($c['tasks'] ?? null)) { $c['tasks'] = array_map(static fn($t) => is_array($t) ? array_merge($t, ['rid' => 0]) : $t, $c['tasks']); }
    return $c;
}

/* ═════════ 2. les modèles rangés dans la généalogie ═════════ */

function enqm_ensure(PDO $pdo): void
{
    static $done = [];
    $k = spl_object_id($pdo); if (isset($done[$k])) { return; } $done[$k] = true;
    if (enqm_ready($pdo)) { return; } // une simple lecture d'abord : « CREATE TABLE IF NOT EXISTS » prend le verrou d'écriture, même quand la table est déjà là
    $pdo->exec("CREATE TABLE IF NOT EXISTS enquete_modeles (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, mkey TEXT NOT NULL, data TEXT NOT NULL DEFAULT '{}',
        deleted INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(kind, mkey))");
    $pdo->exec('CREATE TABLE IF NOT EXISTS investigation_conf (investigation_id INTEGER PRIMARY KEY, conf INTEGER NOT NULL DEFAULT 1, lock_hash TEXT NOT NULL DEFAULT \'\', tpl TEXT NOT NULL DEFAULT \'\',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE)');
}
/** les deux tables sont-elles là ? (une lecture seulement) — les lectures (GET) n'écrivent jamais : sans table, rien n'est confidentiel ni rangé */
function enqm_ready(PDO $pdo): bool
{
    static $ok = [];
    $k = spl_object_id($pdo); if (!empty($ok[$k])) { return true; }
    $have = (int) $pdo->query("SELECT count(*) FROM sqlite_master WHERE type='table' AND name IN ('enquete_modeles','investigation_conf')")->fetchColumn();
    return $ok[$k] = $have === 2;
}
function enqm_kiosk_on(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function enqm_ro(): void { if (enqm_kiosk_on()) { throw new RuntimeException('Mode consultation : rien ne peut être modifié.'); } }

/** retire toute personne, image ou contenu privé d'une page de modèle (export, import) ; $deep : aussi les textes écrits */
function enqm_strip(mixed $v, string $key = ''): mixed
{
    if (!is_array($v)) { return $v; }
    if (in_array($key, ['p', 'person', 'who_p'], true) && array_key_exists('id', $v)) { return ['id' => 0, 'n' => '']; }
    $out = [];
    foreach ($v as $k => $x) {
        if (in_array((string) $k, ['mid', 'media_id', 'iid', 'rid', 'def', 'pl', 'ref'], true) && is_numeric($x)) { $out[$k] = 0; continue; }
        if ((string) $k === 'f' && is_string($x)) { $out[$k] = ''; continue; }
        $out[$k] = enqm_strip($x, (string) $k);
    }
    return $out;
}
/** une page de modèle (le format de la page à la carte d'une enquête), revue ; $import : sans aucun contenu */
function enqm_perso_clean(PDO $pdo, $p, bool $import = false): array
{
    if (is_string($p)) { $p = json_decode($p, true); }
    if (!is_array($p)) { return []; }
    $out = [];
    $keyOk = static fn($k) => is_string($k) && preg_match('~^[A-Za-z0-9_:-]{1,60}$~', $k);
    $L = is_array($p['layout'] ?? null) ? $p['layout'] : null;
    if ($L) {
        $list = static fn($x) => array_values(array_filter(array_slice(is_array($x) ? $x : [], 0, 400), $keyOk));
        $map = static function ($x) use ($keyOk) { $o = []; foreach (is_array($x) ? $x : [] as $k => $v) { if ($keyOk($k) && is_scalar($v) && mb_strlen((string) $v) <= 60) { $o[$k] = (string) $v; } } return (object) $o; };
        $out['layout'] = ['order' => $list($L['order'] ?? []), 'hidden' => $list($L['hidden'] ?? []), 'widths' => $map($L['widths'] ?? []), 'folded' => $list($L['folded'] ?? []),
            'parent' => $map($L['parent'] ?? []), 'added' => $list($L['added'] ?? []), 'v' => max(0, min(99, (int) ($L['v'] ?? 0)))];
    }
    if (is_array($p['custom'] ?? null)) {
        $cu = array_slice($p['custom'], 0, 160);
        if ($import) { $cu = array_values(array_filter($cu, static fn($c) => is_array($c) && ($c['kind'] ?? '') !== 'priv')); $cu = enqm_strip($cu); }
        $cu = function_exists('enqp_custom_clean') ? enqp_custom_clean($pdo, $cu) : [];
        foreach ($cu as &$c) { if (($c['kind'] ?? '') === 'priv') { $c['text'] = ''; } elseif (($c['kind'] ?? '') === 'fisc' && function_exists('fd_model')) { $c = fd_model($c); } elseif (($c['kind'] ?? '') === 'archive' && function_exists('apa_model')) { $c = apa_model($pdo, $c); } } unset($c); // 🔐 un bloc privé : jamais son contenu dans un modèle ; 🧾 une ligne du fisc : ses réglages, pas la ligne ; 🗃 une archive qui parle : laquelle, pas la lecture
        if ($cu) { $out['custom'] = $cu; }
    }
    if (array_key_exists('cadres', $p) && function_exists('cadre_clean_any')) { $c = cadre_clean_any($p['cadres']); if ($c) { $out['cadres'] = $c; } }
    foreach (['groups' => 40, 'statuses' => 20, 'fields' => 40, 'fb' => 40] as $k => $max) {
        if (is_array($p[$k] ?? null)) { $x = array_values(array_filter(array_slice($p[$k], 0, $max), 'is_array')); if ($import) { $x = enqm_strip($x); } $out[$k] = $x; }
    }
    foreach (['buttonsOff', 'head', 'look', 'print'] as $k) { if (is_array($p[$k] ?? null)) { $out[$k] = $import ? enqm_strip($p[$k]) : $p[$k]; } }
    if (!$import && is_array($p['bx'] ?? null)) { $out['bx'] = $p['bx']; if (is_array($out['bx']['links'] ?? null)) { $out['bx']['links'] = array_values(array_filter($out['bx']['links'], static fn($x) => is_array($x) && preg_match('~^https?://[^\s"<>]+$~i', trim((string) ($x['url'] ?? ''))))); } }
    $json = json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false || strlen($json) > 400000) { throw new RuntimeException('Trop de contenu dans la page de ce modèle.'); }
    return $out;
}
/** un modèle (le mien, ou un modèle fourni que j'ai changé), revu : liste blanche des clés */
function enqm_tpl_clean(PDO $pdo, $t, bool $import = false): array
{
    if (!is_array($t)) { throw new RuntimeException('Modèle illisible.'); }
    $name = trim(enqp_str($t['name'] ?? '', 80));
    if ($name === '') { throw new RuntimeException('Donne un nom au modèle.'); }
    $items = [];
    foreach (enqp3_list($t['items'] ?? null, 60) as $it) {
        $it = array_values($it);
        $title = trim(enqp_str($it[1] ?? '', 300)); if ($title === '') { continue; }
        $url = $import ? '' : trim((string) ($it[3] ?? ''));
        $items[] = [in_array($it[0] ?? '', ['lead', 'link', 'source', 'document', 'note', 'event'], true) ? (string) $it[0] : 'lead', $title,
            in_array($it[2] ?? '', ['to_explore_priority', 'to_explore', 'promising', 'explored', 'closed'], true) ? (string) $it[2] : 'to_explore', preg_match('~^https?://[^\s"<>]{1,500}$~i', $url) ? $url : ''];
    }
    $icon = trim(enqp_str($t['icon'] ?? '', 16));
    return ['name' => $name, 'icon' => $icon !== '' ? $icon : '🧩', 'use' => trim(enqp_str($t['use'] ?? '', 300)), 'question' => trim(enqp_str($t['question'] ?? '', 1000)),
        'title' => trim(enqp_str($t['title'] ?? '', 200)), 'fam' => preg_match('~^[a-z0-9_]{1,20}$~', (string) ($t['fam'] ?? '')) ? (string) $t['fam'] : '',
        'items' => $items, 'conf' => !empty($t['conf']), 'sobre' => !empty($t['sobre']), 'perso' => (object) enqm_perso_clean($pdo, $t['perso'] ?? [], $import),
        'base' => preg_match('~^[a-z0-9]{1,40}$~', (string) ($t['base'] ?? '')) ? (string) $t['base'] : '', 'from' => preg_match('~^[a-z0-9:_-]{1,60}$~', (string) ($t['from'] ?? '')) ? (string) $t['from'] : ''];
}
function enqm_rows(PDO $pdo, string $kind, bool $withDeleted = false): array
{
    $s = $pdo->prepare('SELECT id, mkey, data, deleted, updated_at FROM enquete_modeles WHERE kind=?' . ($withDeleted ? '' : ' AND deleted=0') . ' ORDER BY position, id');
    $s->execute([$kind]);
    return $s->fetchAll(PDO::FETCH_ASSOC);
}
function enqm_list(PDO $pdo): array
{
    if (!enqm_ready($pdo)) { return ['mine' => [], 'edits' => new stdClass(), 'hidden' => [], 'migrated' => []]; } // rien encore rangé (les tables naissent au premier enregistrement)
    $dec = static fn($r) => json_decode((string) $r['data'], true) ?: [];
    $mine = array_map(static fn($r) => ['id' => (string) $r['mkey']] + $dec($r) + ['updated_at' => (string) $r['updated_at']], enqm_rows($pdo, 'mine'));
    $edits = []; foreach (enqm_rows($pdo, 'edit') as $r) { $edits[(string) $r['mkey']] = $dec($r) + ['updated_at' => (string) $r['updated_at']]; }
    $hidden = array_map(static fn($r) => (string) $r['mkey'], enqm_rows($pdo, 'hide'));
    $meta = enqm_rows($pdo, 'meta'); $migrated = [];
    foreach ($meta as $r) { if ($r['mkey'] === 'migrated') { $migrated = $dec($r); } }
    return ['mine' => $mine, 'edits' => (object) $edits, 'hidden' => $hidden, 'migrated' => array_values(array_filter((array) $migrated, 'is_string'))];
}
function enqm_put(PDO $pdo, string $kind, string $key, array $data): void
{
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) { throw new RuntimeException('Modèle illisible.'); }
    $pdo->prepare("INSERT INTO enquete_modeles(kind, mkey, data, deleted) VALUES(?,?,?,0) ON CONFLICT(kind, mkey) DO UPDATE SET data=excluded.data, deleted=0, updated_at=CURRENT_TIMESTAMP")->execute([$kind, $key, $json]);
}
function enqm_new_id(): string { return 'm_' . bin2hex(random_bytes(5)); }
function enqm_one_row(PDO $pdo, string $kind, string $key): ?array
{
    $s = $pdo->prepare('SELECT data, deleted FROM enquete_modeles WHERE kind=? AND mkey=?'); $s->execute([$kind, $key]); $r = $s->fetch(PDO::FETCH_ASSOC);
    return $r ? ['data' => json_decode((string) $r['data'], true) ?: [], 'deleted' => (int) $r['deleted']] : null;
}

/* ═════════ 4. 🔐 l'enquête confidentielle ═════════ */

/** les enquêtes confidentielles : [id => ['conf' => bool, 'lock' => bool]] */
function enqm_conf_map(PDO $pdo): array
{
    $out = []; if (!enqm_ready($pdo)) { return $out; }
    foreach ($pdo->query('SELECT investigation_id, conf, lock_hash FROM investigation_conf') as $r) { $out[(int) $r['investigation_id']] = ['conf' => (bool) $r['conf'], 'lock' => (string) $r['lock_hash'] !== '']; }
    return $out;
}
function enqm_unlocked(int $id): bool
{
    $ok = false;
    if (function_exists('glock_session_write')) { glock_session_write(static function () use ($id, &$ok): void { $ok = !empty($_SESSION['lcnda_enq_unlocked'][$id]); }); }
    return $ok;
}
function enqm_unlock_mark(int $id): void
{
    if (function_exists('glock_session_write')) { glock_session_write(static function () use ($id): void { $_SESSION['lcnda_enq_unlocked'][$id] = true; }); }
}
/** 🔐 les enquêtes dont rien ne doit sortir ici : les confidentielles en consultation (borne, invité du réseau local) ;
 *  $locked : aussi les dossiers protégés par un mot de passe pas encore donné pendant cette séance. Renvoie [id => true].
 *  Sert à tout ce qui montre le contenu d'une enquête ailleurs que sa page : recherche, panier, pistes, tableaux, lien vers une autre enquête. */
function enqm_sealed_ids(PDO $pdo, bool $locked = true): array
{
    try { $map = enqm_conf_map($pdo); } catch (Throwable $_) { return []; }
    if (!$map) { return []; }
    $k = enqm_kiosk_on(); $out = [];
    foreach ($map as $id => $c) { if (($c['conf'] && $k) || ($locked && $c['lock'] && !enqm_unlocked((int) $id))) { $out[(int) $id] = true; } }
    return $out;
}
/** un tableau rangé dans une telle enquête ? */
function enqm_board_sealed(PDO $pdo, string $ownerType, int $ownerId, bool $locked = true): bool
{
    return $ownerType === 'investigation' && $ownerId > 0 && isset(enqm_sealed_ids($pdo, $locked)[$ownerId]);
}
/** une liste d'enquêtes : en consultation, les confidentielles disparaissent (même le titre) ; ailleurs, elles portent 🔐 */
function enqm_filter_rows(PDO $pdo, array $rows): array
{
    try { $map = enqm_conf_map($pdo); } catch (Throwable $_) { return $rows; }
    if (!$map) { return $rows; }
    $k = enqm_kiosk_on(); $out = [];
    foreach ($rows as $r) {
        $id = (int) ($r['id'] ?? 0); $c = $map[$id] ?? null;
        if ($c && $c['conf'] && $k) { continue; }
        if ($c) { $r['enq_conf'] = $c['conf'] ? 1 : 0; $r['enq_lock'] = $c['lock'] ? 1 : 0; }
        $out[] = $r;
    }
    return $out;
}
/** ouvrir une enquête : refusée en consultation si confidentielle ; avec un verrou, il faut le mot de passe une fois par séance */
function enqm_guard(PDO $pdo, int $id): void
{
    if ($id <= 0) { return; }
    try { $map = enqm_conf_map($pdo); } catch (Throwable $_) { return; }
    $c = $map[$id] ?? null; if (!$c) { return; }
    if ($c['conf'] && enqm_kiosk_on()) { json_response(['error' => 'Enquête introuvable'], 404); }
    if ($c['lock'] && !enqm_unlocked($id)) { json_response(['error' => '🔐 Dossier protégé : son mot de passe est demandé.', 'enq_locked' => true, 'investigation_id' => $id], 423); }
}
/** GET enquetes_plus : le détail d'une enquête confidentielle suit la même règle ; les pistes de toutes les enquêtes, sans les confidentielles en consultation */
function enqm_get_guard(PDO $pdo, array $q, callable $fn): array
{
    $op = (string) ($q['op'] ?? '');
    if (in_array($op, ['detail', 'blocks'], true)) {
        $id = safe_int($q['id'] ?? ($q['investigation_id'] ?? 0)); enqm_guard($pdo, $id);
        // en consultation, l'enquête confidentielle est déjà masquée dans la base (vues vis_hid_…) : elle n'y existe pas → même refus que sa page, jamais une page vide
        if ($id > 0 && enqm_kiosk_on()) { $s = $pdo->prepare('SELECT 1 FROM investigations WHERE id=?'); $s->execute([$id]); $there = $s->fetchColumn(); $s->closeCursor(); if (!$there) { json_response(['error' => 'Enquête introuvable'], 404); } }
    }
    $r = $fn();
    if ($op === 'pistes' && enqm_kiosk_on() && is_array($r)) {
        $map = enqm_conf_map($pdo);
        foreach ($r as $k => $list) { if (is_array($list) && array_is_list($list)) { $r[$k] = array_values(array_filter($list, static fn($x) => !is_array($x) || empty($map[(int) ($x['investigation_id'] ?? 0)]['conf']))); } }
    }
    return $r;
}

/* ═════════ les demandes ═════════ */

function enqm_get(PDO $pdo, array $q): array
{
    $op = (string) ($q['op'] ?? 'list');
    if ($op === 'list') { return enqm_kiosk_on() ? ['mine' => [], 'edits' => new stdClass(), 'hidden' => [], 'migrated' => []] : enqm_list($pdo); }
    if ($op === 'conf') {
        $id = safe_int($q['investigation_id'] ?? 0); $c = enqm_conf_map($pdo)[$id] ?? null;
        return ['conf' => (bool) ($c['conf'] ?? false), 'lock' => (bool) ($c['lock'] ?? false), 'unlocked' => $c && $c['lock'] ? enqm_unlocked($id) : true];
    }
    throw new RuntimeException('Demande inconnue.');
}
function enqm_post(PDO $pdo, array $d): array
{
    enqm_ensure($pdo);
    $op = (string) ($d['op'] ?? '');
    $key = (string) ($d['key'] ?? '');
    $keyOk = static fn(string $k) => (bool) preg_match('~^[a-z0-9][a-z0-9-]{0,59}$~', $k);
    $idOk = static fn(string $k) => (bool) preg_match('~^m_[A-Za-z0-9]{1,40}$~', $k);
    if ($op === 'unlock') { // 🔐 ouvrir un dossier protégé (aussi en consultation : rien n'y est modifié)
        $id = safe_int($d['investigation_id'] ?? 0);
        $s = $pdo->prepare('SELECT lock_hash FROM investigation_conf WHERE investigation_id=?'); $s->execute([$id]); $h = (string) $s->fetchColumn();
        if ($h === '') { return ['ok' => true]; }
        if (!function_exists('glock_verify') || !glock_verify(is_string($d['password'] ?? null) ? $d['password'] : '', $h)) { usleep(300000); throw new RuntimeException('Mot de passe incorrect.'); }
        enqm_unlock_mark($id);
        if (function_exists('access_log_add')) { $t = $pdo->prepare('SELECT title FROM investigations WHERE id=?'); $t->execute([$id]); access_log_add($pdo, 'case_open', 'investigation', $id, function_exists('access_log_label') ? access_log_label((string) $t->fetchColumn(), 80) : '', 'enquete_verrou'); }
        return ['ok' => true];
    }
    enqm_ro();
    switch ($op) {
        case 'save_mine': { // ＋ un modèle à moi (nouveau ou modifié) ; ne crée aucune enquête
            $id = (string) ($d['id'] ?? ''); if ($id !== '' && !$idOk($id)) { throw new RuntimeException('Modèle introuvable.'); }
            $t = enqm_tpl_clean($pdo, $d['tpl'] ?? null);
            $id = $id !== '' ? $id : enqm_new_id();
            $before = enqm_one_row($pdo, 'mine', $id);
            enqm_put($pdo, 'mine', $id, $t);
            return ['id' => $id, 'before' => $before ? $before['data'] : null, 'list' => enqm_list($pdo)];
        }
        case 'save_edit': { // ✎ un modèle fourni, modifié : ma version est gardée (les mises à jour de l'app ne l'écrasent jamais)
            if (!$keyOk($key)) { throw new RuntimeException('Modèle introuvable.'); }
            $t = enqm_tpl_clean($pdo, $d['tpl'] ?? null);
            enqm_put($pdo, 'edit', $key, $t);
            return ['key' => $key, 'list' => enqm_list($pdo)];
        }
        case 'reset': { // ↺ remettre comme à l'origine (↶ : restore_edit avec la version d'avant)
            if (!$keyOk($key)) { throw new RuntimeException('Modèle introuvable.'); }
            $before = enqm_one_row($pdo, 'edit', $key);
            $pdo->prepare("DELETE FROM enquete_modeles WHERE kind='edit' AND mkey=?")->execute([$key]);
            return ['before' => $before ? $before['data'] : null, 'list' => enqm_list($pdo)];
        }
        case 'hide': { // 🙈 cacher un modèle fourni (ou le remontrer)
            if (!$keyOk($key)) { throw new RuntimeException('Modèle introuvable.'); }
            if (!empty($d['on'])) { enqm_put($pdo, 'hide', $key, []); } else { $pdo->prepare("DELETE FROM enquete_modeles WHERE kind='hide' AND mkey=?")->execute([$key]); }
            return ['list' => enqm_list($pdo)];
        }
        case 'delete': case 'restore': { // 🗑 un modèle à moi, mis de côté (↶ le remet)
            $id = (string) ($d['id'] ?? ''); if (!$idOk($id)) { throw new RuntimeException('Modèle introuvable.'); }
            $pdo->prepare("UPDATE enquete_modeles SET deleted=?, updated_at=CURRENT_TIMESTAMP WHERE kind='mine' AND mkey=?")->execute([$op === 'delete' ? 1 : 0, $id]);
            return ['list' => enqm_list($pdo)];
        }
        case 'order': { // ↑ ↓ l'ordre de mes modèles
            $ids = array_values(array_filter(is_array($d['ids'] ?? null) ? $d['ids'] : [], static fn($x) => is_string($x) && $idOk($x)));
            $u = $pdo->prepare("UPDATE enquete_modeles SET position=? WHERE kind='mine' AND mkey=?");
            foreach ($ids as $i => $id) { $u->execute([$i, $id]); }
            return ['list' => enqm_list($pdo)];
        }
        case 'import': { // ⤒ un fichier .lcnda-modele : liste blanche, sans contenu, sans script, 200 Ko au plus
            $raw = $d['file'] ?? '';
            if (!is_string($raw)) { $raw = json_encode($raw, JSON_UNESCAPED_UNICODE); }
            if (!is_string($raw) || $raw === '' || strlen($raw) > ENQM_MAX_IMPORT) { throw new RuntimeException('Fichier refusé : trop gros (200 Ko au plus) ou vide.'); }
            if (preg_match('~<\s*/?\s*(script|iframe|object|embed|style|svg)|javascript\s*:|data\s*:\s*text/html|\bon[a-z]{3,20}\s*=~i', $raw)) { throw new RuntimeException('Fichier refusé : il contient du code.'); }
            $j = json_decode($raw, true);
            if (!is_array($j) || ($j['format'] ?? '') !== 'lcnda-modele-enquete' || !is_array($j['modele'] ?? null)) { throw new RuntimeException('Ce fichier n’est pas un modèle d’enquête LCNDA.'); }
            $t = enqm_tpl_clean($pdo, $j['modele'], true);
            $t['base'] = ''; $t['from'] = '';
            $id = enqm_new_id(); enqm_put($pdo, 'mine', $id, $t);
            return ['id' => $id, 'name' => $t['name'], 'list' => enqm_list($pdo)];
        }
        case 'migrate': { // 🚚 une fois : les modèles du navigateur passent dans la généalogie (un numéro n'est jamais repris deux fois)
            $list = enqm_list($pdo); $done = array_flip($list['migrated']); $n = 0;
            foreach (array_slice(is_array($d['models'] ?? null) ? $d['models'] : [], 0, 200) as $m) {
                if (!is_array($m)) { continue; }
                $id = (string) ($m['id'] ?? ''); if (!$idOk($id) || isset($done[$id])) { continue; }
                try { $t = enqm_tpl_clean($pdo, $m); } catch (Throwable $_) { continue; }
                if (!enqm_one_row($pdo, 'mine', $id)) { enqm_put($pdo, 'mine', $id, $t); $n++; }
                $done[$id] = true;
            }
            enqm_put($pdo, 'meta', 'migrated', array_keys($done));
            return ['migrated' => $n, 'list' => enqm_list($pdo)];
        }
        case 'conf_set': { // 🔐 confidentielle ou non (le modèle 🧭 / 🤝 la pose à la création)
            $id = safe_int($d['investigation_id'] ?? 0);
            $s = $pdo->prepare('SELECT 1 FROM investigations WHERE id=?'); $s->execute([$id]); if (!$s->fetchColumn()) { throw new RuntimeException('Enquête introuvable.'); }
            $before = enqm_conf_map($pdo)[$id] ?? null;
            $on = !empty($d['conf']);
            if ($before && $before['lock'] && !$on) { throw new RuntimeException('Retire d’abord le mot de passe de ce dossier.'); }
            $pdo->prepare('INSERT INTO investigation_conf(investigation_id, conf, tpl) VALUES(?,?,?) ON CONFLICT(investigation_id) DO UPDATE SET conf=excluded.conf, updated_at=CURRENT_TIMESTAMP')->execute([$id, $on ? 1 : 0, preg_match('~^[a-z0-9:_-]{1,60}$~', (string) ($d['tpl'] ?? '')) ? (string) $d['tpl'] : '']);
            return ['conf' => $on, 'before' => $before ? $before['conf'] : false];
        }
        case 'lock_set': case 'lock_remove': { // 🔐 le verrou en plus (facultatif) : un mot de passe pour ce dossier
            $id = safe_int($d['investigation_id'] ?? 0);
            $s = $pdo->prepare('SELECT 1 FROM investigations WHERE id=?'); $s->execute([$id]); if (!$s->fetchColumn()) { throw new RuntimeException('Enquête introuvable.'); }
            $h = $pdo->prepare('SELECT lock_hash FROM investigation_conf WHERE investigation_id=?'); $h->execute([$id]); $old = (string) $h->fetchColumn();
            if ($op === 'lock_remove') {
                if ($old !== '' && !glock_verify(is_string($d['password'] ?? null) ? $d['password'] : '', $old)) { usleep(300000); throw new RuntimeException('Mot de passe incorrect.'); }
                $pdo->prepare("UPDATE investigation_conf SET lock_hash='', updated_at=CURRENT_TIMESTAMP WHERE investigation_id=?")->execute([$id]);
                if (function_exists('access_log_add')) { access_log_add($pdo, 'lock_remove', 'investigation', $id, '', 'enquete_verrou'); }
                return ['lock' => false];
            }
            if ($old !== '' && !glock_verify(is_string($d['old'] ?? null) ? $d['old'] : '', $old)) { usleep(300000); throw new RuntimeException('Mot de passe actuel incorrect.'); }
            $pw = is_string($d['password'] ?? null) ? $d['password'] : ''; $again = is_string($d['password2'] ?? null) ? $d['password2'] : '';
            try { glock_check_new($pw, $again); } catch (Throwable $e) { throw new RuntimeException($e->getMessage()); }
            $hash = glock_hash($pw);
            $pdo->prepare("INSERT INTO investigation_conf(investigation_id, conf, lock_hash) VALUES(?,1,?) ON CONFLICT(investigation_id) DO UPDATE SET conf=1, lock_hash=excluded.lock_hash, updated_at=CURRENT_TIMESTAMP")->execute([$id, $hash]);
            enqm_unlock_mark($id); // celui qui pose le mot de passe garde le dossier ouvert pendant cette séance
            if (function_exists('access_log_add')) { access_log_add($pdo, $old !== '' ? 'lock_change' : 'lock_set', 'investigation', $id, '', 'enquete_verrou'); }
            return ['lock' => true];
        }
    }
    throw new RuntimeException('Demande inconnue.');
}
