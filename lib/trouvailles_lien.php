<?php
declare(strict_types=1);

/**
 * 🔗 Le lien avec une app d’IA de cet ordinateur (norme ouverte MCP) : ce qu’elle peut faire, et son réglage.
 *   api.php (l’écran) : GET trv_lien_etat, trv_lien_paquet ; POST trv_lien_ecrire {op: allumer | eteindre | ouvrir | fermer}.
 *   lien-ia.php (l’app d’IA, demandes signées : lib/trouvailles_porte.php) : trvl_main() → etat, fiche, deposer, avancement.
 * Tout est dans SHARED_DATA_DIR/trouvailles-lien/ (propre à cet ordinateur, jamais dans la base, une copie ou un export) : reglage.json
 * (l’empreinte du jeton, jamais le jeton ; la fiche ouverte ; les dernières visites) et adresse.json (le port de l’app).
 * L’IA ne range jamais rien : ses lignes arrivent dans « 📬 À vérifier ». Elle ne lit qu’UNE fiche, celle que tu ouvres pour elle
 * (24 heures), relue par trv_share à chaque demande : ni vivant, ni confidentiel, ni note.
 */
require_once __DIR__ . '/trouvailles_porte.php';
require_once __DIR__ . '/trouvailles.php';

const TRVL_ROWS = 400;        // lignes par dépôt
const TRVL_WAITING = 3000;    // lignes déposées qui attendent, au plus
const TRVL_RATE = 120;        // demandes en dix minutes
const TRVL_OPEN = 86400;      // la fiche ouverte se referme seule après un jour

function trvl_gen(): string { return GENEALOGY_ID === '' ? 'main' : GENEALOGY_ID; }

function trvl_save(array $c): void
{
    $d = trvl_dir(); if (!is_dir($d) && !@mkdir($d, 0700, true) && !is_dir($d)) { throw new RuntimeException(i18n_t('Le dossier du lien n’a pas pu être créé.')); }
    $tmp = $d . '/reglage.' . bin2hex(random_bytes(4)) . '.tmp';
    if (@file_put_contents($tmp, trv_json($c), LOCK_EX) === false) { throw new RuntimeException(i18n_t('Le réglage du lien n’a pas pu être écrit.')); }
    @chmod($tmp, 0600); if (!@rename($tmp, $d . '/reglage.json')) { @unlink($tmp); throw new RuntimeException(i18n_t('Le réglage du lien n’a pas pu être écrit.')); }
}

/** une demande à la fois : relire, changer, écrire */
function trvl_change(callable $f): mixed
{
    $d = trvl_dir(); if (!is_dir($d)) { @mkdir($d, 0700, true); }
    $h = @fopen($d . '/verrou', 'c'); if ($h) { flock($h, LOCK_EX); }
    try { $c = trvl_read(); $r = $f($c); trvl_save($c); return $r; } finally { if ($h) { flock($h, LOCK_UN); fclose($h); } }
}

function trvl_note(array &$c, string $what, array $more = []): void { $c['visites'] = array_slice([...array_values(array_filter(is_array($c['visites'] ?? null) ? $c['visites'] : [], 'is_array')), ['at' => date('c'), 'quoi' => $what] + $more], -30); }

/** la fiche ouverte pour l’IA, si elle l’est encore : [id, lire] */
function trvl_open(array $c): array
{
    $p = is_array($c['fiche'] ?? null) ? $c['fiche'] : []; if (!$p || ($p['g'] ?? '') !== trvl_gen() || (int) ($p['fin'] ?? 0) < time()) { return [0, false]; }
    return [(int) ($p['id'] ?? 0), !empty($p['lire'])];
}

/* ═════════════ l’écran (api.php) ═════════════ */

function trvl_state(PDO $pdo): array
{
    $c = trvl_read(); [$pid, $lire] = trvl_open($c); $w = $pid ? trv_who($pdo, $pid) : [];
    $v = array_reverse(array_values(array_filter(is_array($c['visites'] ?? null) ? $c['visites'] : [], 'is_array')));
    return ['on' => !empty($c['on']), 'depuis' => (string) ($c['depuis'] ?? ''), 'autre' => !empty($c['on']) && ($c['g'] ?? '') !== trvl_gen(), 'motdepasse' => glock_info()['locked'],
        'fiche' => $w ? ['id' => $w['id'], 'name' => $w['name'], 'years' => $w['years'], 'lire' => $lire, 'fin' => date('c', (int) $c['fiche']['fin'])] : null,
        'visites' => array_slice(array_map(static fn($x) => ['at' => rgd_str($x['at'] ?? '', 40), 'quoi' => rgd_str($x['quoi'] ?? '', 20), 'n' => (int) ($x['n'] ?? 0), 'nom' => rgd_str($x['nom'] ?? '', 160), 'lot' => (int) ($x['lot'] ?? 0)], $v), 0, 12)];
}

/** le port de l’app, vu par la fenêtre (le relais d’electron/php-server.js garde l’hôte demandé) */
function trvl_port(): int { return preg_match('/:(\d{2,5})$/', (string) ($_SERVER['HTTP_HOST'] ?? ''), $m) ? (int) $m[1] : 80; }

/** comment lancer le programme sans installer Node : le moteur de l’app installée, s’il est à sa place */
function trvl_command(): array
{
    $root = realpath(APP_ROOT) ?: APP_ROOT; $js = $root . DIRECTORY_SEPARATOR . 'electron' . DIRECTORY_SEPARATOR . 'lien-ia.js'; $env = ['LCNDA_JETON' => 'COLLE-ICI-LE-JETON', 'LCNDA_DOSSIER' => trvl_dir()];
    foreach ([dirname($root, 2) . '/MacOS/LCNDA', dirname($root, 2) . DIRECTORY_SEPARATOR . 'LCNDA.exe', dirname($root, 2) . '/lcnda'] as $exe) { if (basename($root) === 'php-app' && is_file($exe)) { return ['command' => $exe, 'args' => [$js], 'env' => ['ELECTRON_RUN_AS_NODE' => '1'] + $env]; } }
    return ['command' => 'node', 'args' => [$js], 'env' => $env];
}

/** de quoi faire le fichier .mcpb (un zip) : le programme et sa carte d’identité. Le jeton n’y est pas : Claude le demande à l’installation. */
function trvl_package(): array
{
    $js = @file_get_contents(APP_ROOT . '/electron/lien-ia.js'); if (!is_string($js) || $js === '') { throw new RuntimeException(i18n_t('Le programme du lien n’est pas dans cette copie de l’app.')); }
    return ['nom' => 'lcnda-lien.mcpb', 'index' => $js, 'commande' => trvl_command(), 'manifest' => [
        'manifest_version' => '0.2', 'name' => 'lcnda-lien', 'display_name' => 'LCNDA', 'version' => '1.0.0',
        'description' => i18n_t('Déposer dans LCNDA, à vérifier, ce qui a été trouvé sur un ancêtre.'),
        'long_description' => i18n_t('Trois gestes seulement : lire la fiche que tu as ouverte dans LCNDA, y déposer des trouvailles à vérifier, savoir où en est la recherche. Rien n’est rangé sans toi. LCNDA doit être ouverte.'),
        'author' => ['name' => 'LCNDA'],
        'server' => ['type' => 'node', 'entry_point' => 'server/index.js', 'mcp_config' => ['command' => 'node', 'args' => ['${__dirname}/server/index.js'], 'env' => ['LCNDA_JETON' => '${user_config.jeton}', 'LCNDA_DOSSIER' => trvl_dir()]]],
        'tools' => [['name' => 'fiche_ouverte', 'description' => i18n_t('Lire la fiche que tu as ouverte dans LCNDA.')], ['name' => 'deposer_trouvailles', 'description' => i18n_t('Déposer des trouvailles, à vérifier dans LCNDA.')], ['name' => 'avancement', 'description' => i18n_t('Dire où en est la recherche.')]],
        'compatibility' => ['platforms' => ['darwin', 'win32', 'linux'], 'runtimes' => ['node' => '>=18.0.0']],
        'user_config' => ['jeton' => ['type' => 'string', 'title' => i18n_t('Jeton de LCNDA'), 'description' => i18n_t('Celui que LCNDA t’a montré une seule fois.'), 'sensitive' => true, 'required' => true]],
    ]];
}

function trvl_write(PDO $pdo, array $d): array
{
    $op = (string) ($d['op'] ?? '');
    if (in_array($op, ['allumer', 'ouvrir'], true) && glock_info()['locked']) { throw new LcndaBadInput(i18n_t('Cette généalogie a un mot de passe : le lien reste éteint avec elle.')); }
    if ($op === 'allumer') { // un jeton neuf : l’ancien ne marche plus
        $token = bin2hex(random_bytes(32)); $port = trvl_port();
        trvl_change(static function (array &$c) use ($token): void { $c['on'] = true; $c['cle'] = hash('sha256', $token); $c['g'] = trvl_gen(); $c['depuis'] = date('c'); $c['vus'] = []; trvl_note($c, 'allume'); });
        @file_put_contents(trvl_dir() . '/adresse.json', trv_json(['port' => $port]), LOCK_EX);
        return ['jeton' => $token, 'etat' => trvl_state($pdo)];
    }
    if ($op === 'eteindre') { trvl_change(static function (array &$c): void { $c['on'] = false; unset($c['cle'], $c['fiche'], $c['vus']); trvl_note($c, 'eteint'); }); return ['etat' => trvl_state($pdo)]; }
    if ($op === 'ouvrir') {
        $id = safe_int($d['person_id'] ?? 0); $lire = !empty($d['lire']); if (!$id || !person_exists($pdo, $id)) { throw new LcndaBadInput(i18n_t('Cette fiche n’existe plus : choisis-en une autre.')); }
        $why = trv_out($pdo, $id); if ($why !== '') { throw new LcndaBadInput($why === 'private' ? i18n_t('Cette fiche est confidentielle : elle ne s’ouvre pas à une IA.') : i18n_t('Cette personne est peut-être vivante : sa fiche ne s’ouvre pas à une IA. Si elle est morte, écris son décès.')); }
        trvl_change(static function (array &$c) use ($id, $lire): void { $c['g'] = trvl_gen(); $c['fiche'] = ['id' => $id, 'lire' => $lire, 'g' => trvl_gen(), 'fin' => time() + TRVL_OPEN]; });
        @file_put_contents(trvl_dir() . '/adresse.json', trv_json(['port' => trvl_port()]), LOCK_EX);
        return ['etat' => trvl_state($pdo)];
    }
    if ($op === 'fermer') { trvl_change(static function (array &$c): void { unset($c['fiche']); }); return ['etat' => trvl_state($pdo)]; }
    throw new LcndaBadInput('Demande inconnue.');
}

function trvl_api(PDO $pdo, string $action, bool $isWrite, array $payload): array
{
    return match (true) {
        !$isWrite && $action === 'trv_lien_etat' => trvl_state($pdo),
        !$isWrite && $action === 'trv_lien_paquet' => trvl_package(),
        $isWrite && $action === 'trv_lien_ecrire' => trvl_write($pdo, $payload),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}

/* ═════════════ l’app d’IA (lien-ia.php) ═════════════ */

/** la réponse, signée elle aussi : le programme sait que c’est bien LCNDA qui répond, pas un autre logiciel sur ce port */
function trvl_answer(array $o, int $status = 200): never
{
    $body = trv_json($o); $nonce = trvl_signed(); $key = (string) (trvl_read()['cle'] ?? '');
    http_response_code($status); header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
    if ($nonce !== '' && $key !== '') { header('X-LCNDA-Lien: ' . hash_hmac('sha256', 'reponse.' . $nonce . '.' . hash('sha256', $body), $key)); }
    echo $body; exit;
}

/** ce que l’app sait de la fiche ouverte, en phrases (le même contenu que « 🔁 Préparer le résumé ») */
function trvl_sheet(PDO $pdo, array $c): array
{
    [$pid, $lire] = trvl_open($c); if (!$pid) { return ['ok' => false, 'texte' => 'Aucune fiche n’est ouverte pour toi dans LCNDA. Demande à la personne d’en ouvrir une : Listes, « Ranger ce qu’on a trouvé », « Des trouvailles », « Sans rien copier ».']; }
    if (!$lire) { return ['ok' => false, 'texte' => 'Une fiche est choisie dans LCNDA, mais la personne n’a pas permis de la lire. Tu peux quand même y déposer des trouvailles.']; }
    $r = trv_share($pdo, $pid); if (!$r['ok']) { return ['ok' => false, 'texte' => 'Cette fiche ne peut pas être lue : personne peut-être vivante, ou fiche confidentielle.']; }
    return ['ok' => true, 'known' => $r['known'], 'nom' => $r['known']['name'] ?? ''];
}

function trvl_deposit(PDO $pdo, array $c, array $in): array
{
    $L = []; $list = static fn($k) => array_values(array_filter(is_array($in[$k] ?? null) ? $in[$k] : [], 'is_array')); $s = static fn($v): string => is_scalar($v) ? (string) $v : '';
    foreach ($list('trouvailles') as $t) { if ($s($t['texte'] ?? '') . $s($t['citation'] ?? '') . $s($t['qui'] ?? '') === '') { continue; } unset($t['mort'], $t['avis'], $t['par'], $t['autre'], $t['sujet']); /* ces marques-là se posent à l’écran, jamais par le lien */ $t['k'] = 'fait'; $t['type'] = strtolower($s($t['type'] ?? '')); if ($s($t['texte'] ?? '') === '') { $t['texte'] = $s($t['citation'] ?? '') ?: $s($t['qui'] ?? ''); } $L[] = ['row' => $t]; }
    foreach ($list('sans_resultat') as $t) { $L[] = ['row' => ['k' => 'rien', 'ou' => $s($t['ou'] ?? ''), 'texte' => $s($t['cherche'] ?? ''), 'date' => $s($t['periode'] ?? '')]]; }
    foreach ($list('pistes') as $t) { if ($s($t['texte'] ?? '') === '') { continue; } $L[] = ['row' => ['k' => 'piste', 'texte' => $s($t['texte']), 'ou' => $s($t['ou'] ?? '')]]; }
    if (!$L) { return ['ok' => false, 'texte' => 'Rien à déposer : la liste « trouvailles » est vide.']; }
    if (count($L) > TRVL_ROWS) { return ['ok' => false, 'texte' => 'Trop de lignes d’un coup : ' . TRVL_ROWS . ' au plus. Dépose-les en plusieurs fois.']; }
    if (trv_ready($pdo) && (int) trv_one($pdo, "SELECT count(*) FROM trouvailles_items i JOIN trouvailles l ON l.id=i.lot_id WHERE l.via='lien' AND l.removed_at='' AND i.state='a_verifier'") + count($L) > TRVL_WAITING) { return ['ok' => false, 'texte' => 'Trop de lignes attendent déjà dans LCNDA : la personne doit d’abord en vérifier.']; }
    trv_schema($pdo); [$pid] = trvl_open($c); $name = $s($in['ia'] ?? '');
    $p = is_array($in['personne'] ?? null) ? $in['personne'] : []; $said = trim(rgd_str($p['prenom'] ?? '', 120) . ' ' . rgd_str($p['nom'] ?? '', 120));
    $pdo->beginTransaction();
    try { $r = trv_keep($pdo, ['lot' => ['person_id' => $pid, 'who' => 'ia', 'who_name' => $name !== '' ? $name : 'IA', 'via' => 'lien', 'date' => $s($in['date'] ?? ''), 'title' => $said, 'keep' => 'ext'], 'rows' => $L]); $pdo->commit(); }
    catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return ['ok' => true, 'n' => count($L), 'lot' => $r['lot_id'], 'texte' => count($L) . (count($L) > 1 ? ' lignes déposées' : ' ligne déposée') . ' dans LCNDA, « 📬 À vérifier ». Rien n’est rangé : la personne relit chaque ligne et choisit.' . ($pid ? '' : ' Aucune fiche n’est ouverte : elle choisira de qui ça parle.')];
}

function trvl_progress(PDO $pdo, array $c): array
{
    [$pid, $lire] = trvl_open($c); $n = ['a_verifier' => 0, 'range' => 0, 'ecarte' => 0, 'deja' => 0];
    if (trv_ready($pdo)) { foreach (trv_all($pdo, "SELECT i.state, count(*) AS n FROM trouvailles_items i JOIN trouvailles l ON l.id=i.lot_id WHERE l.removed_at='' AND " . ($pid ? 'l.person_id=?' : "l.via='lien' AND ?=0") . ' GROUP BY i.state', [$pid]) as $r) { $n[$r['state']] = (int) $r['n']; } }
    $o = ['ok' => true, 'a_verifier' => $n['a_verifier'], 'rangees' => $n['range'], 'deja_connues' => $n['deja'], 'ecartees' => $n['ecarte'], 'fiche' => ''];
    if ($pid && $lire) { $r = trv_share($pdo, $pid); if ($r['ok']) { $o['fiche'] = $r['known']['name']; $o['sans_resultat'] = $r['known']['negatives']; $o['pistes'] = $r['known']['leads']; $o['manque'] = $r['known']['gaps']; } }
    return $o;
}

function trvl_main(): never
{
    $nonce = trvl_signed();
    if ($nonce === '' || (function_exists('lan_device') && lan_device())) { http_response_code(403); header('Content-Type: text/plain; charset=utf-8'); echo 'Refusé'; exit; }
    // une demande ne sert qu’une fois, et pas plus de TRVL_RATE en dix minutes
    $why = trvl_change(static function (array &$c) use ($nonce): string {
        $now = time(); $seen = array_filter(is_array($c['vus'] ?? null) ? $c['vus'] : [], static fn($t) => is_int($t) && $t > $now - 600); if (isset($seen[$nonce])) { return 'rejouee'; }
        if (count($seen) >= TRVL_RATE) { $c['vus'] = $seen; return 'trop'; }
        $seen[$nonce] = $now; $c['vus'] = $seen; return '';
    });
    if ($why !== '') { trvl_answer(['ok' => false, 'texte' => $why === 'trop' ? 'Trop de demandes en peu de temps : attends quelques minutes.' : 'Demande déjà faite.'], $why === 'trop' ? 429 : 409); }
    $c = trvl_read(); $in = json_decode((string) file_get_contents('php://input', false, null, 0, TRVL_MAX + 1), true); $in = is_array($in) ? $in : []; $what = (string) (is_string($in['quoi'] ?? null) ? $in['quoi'] : '');
    if (kiosk_state()['on']) { trvl_answer(['ok' => false, 'texte' => 'LCNDA est en mode consultation : rien ne peut être lu ni déposé par le lien.']); }
    if (glock_info()['locked']) { trvl_answer(['ok' => false, 'texte' => 'La généalogie ouverte dans LCNDA est protégée par un mot de passe : le lien ne marche pas avec elle.']); }
    if (($c['g'] ?? '') !== trvl_gen()) { trvl_answer(['ok' => false, 'texte' => 'Une autre généalogie est ouverte dans LCNDA. La personne doit rouvrir la bonne, ou rouvrir une fiche pour toi dans celle-ci.']); }
    try {
        $pdo = db(); $arg = is_array($in['donnees'] ?? null) ? $in['donnees'] : [];
        $o = match ($what) { 'etat' => ['ok' => true, 'texte' => 'LCNDA répond.', 'fiche' => trvl_open($c)[0] > 0], 'fiche' => trvl_sheet($pdo, $c), 'deposer' => trvl_deposit($pdo, $c, $arg), 'avancement' => trvl_progress($pdo, $c), default => ['ok' => false, 'texte' => 'Demande inconnue.'] };
    } catch (LcndaBadInput $e) { $o = ['ok' => false, 'texte' => $e->getMessage()]; }
    catch (Throwable $e) { error_log('lien-ia : ' . get_class($e) . ' ' . basename($e->getFile()) . ':' . $e->getLine()); $o = ['ok' => false, 'texte' => 'LCNDA n’a pas pu répondre : réessaie dans un instant.']; }
    if ($what === 'deposer' && $o['ok']) { trvl_change(static function (array &$c) use ($o): void { trvl_note($c, 'depose', ['n' => $o['n'], 'lot' => $o['lot']]); }); }
    elseif ($what === 'fiche' && $o['ok']) { trvl_change(static function (array &$c) use ($o): void { trvl_note($c, 'lit', ['nom' => $o['nom']]); }); access_log_add($pdo, 'export', 'person', trvl_open($c)[0], (string) $o['nom'], 'lien-ia'); }
    unset($o['lot']); trvl_answer($o);
}
