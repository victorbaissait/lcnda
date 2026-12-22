<?php
declare(strict_types=1);

/**
 * 🧠 Chercher par le sens (maquette docs/design/ce-qui-manque.html, « Chercher et voir ») : trouver « mort à la guerre » dans les
 * notes et les transcriptions même si ces mots n'y sont pas écrits. Tout se passe sur cet ordinateur :
 *  - un petit modèle « de vecteurs » libre, servi par Ollama (le même que la lecture approfondie et l'assistant IA :
 *    lib/transcription_actes.php tx_deep_http, adresse 127.0.0.1 seulement), téléchargé SEULEMENT quand on le demande ;
 *  - un index dans la base (table sens_index, créée au premier POST), rempli par petits paquets quand on le demande
 *    (« ↻ Mettre à jour l'index ») ou en tâche de fond légère tant que la page est ouverte ;
 *  - la question est transformée en vecteur par le même modèle, puis comparée aux morceaux de texte (cosinus), en PHP.
 * Modèles proposés (licences ouvertes) : bge-m3 (MIT, BAAI ; multilingue, bon en français ; 1,2 Go) — conseillé ;
 * nomic-embed-text (Apache-2.0, Nomic ; 274 Mo, surtout l'anglais) — plus léger. Ollama seulement (pas un serveur « compatible OpenAI »).
 * Vie privée : en consultation (kiosque, invités) la recherche par le sens est éteinte ; rien ne sort de l'ordinateur.
 *
 *  GET  sens_status · sens_search&q=&limit= · sens_pull_job&id=
 *  POST sens_index_step {model, batch} · sens_index_clear {} · sens_pull_start {model} → {id} · sens_pull_run {id} (dure le temps du téléchargement)
 */

const SENS_MODELS = [
    ['tag' => 'bge-m3', 'label' => 'BGE-M3', 'license' => 'MIT', 'by' => 'BAAI', 'size' => '1,2 Go', 'langs' => 'multilingue (français compris)', 'recommended' => true],
    ['tag' => 'nomic-embed-text', 'label' => 'Nomic Embed Text', 'license' => 'Apache-2.0', 'by' => 'Nomic AI', 'size' => '274 Mo', 'langs' => 'surtout l’anglais', 'recommended' => false],
];
const SENS_CHUNK = 900;        // lettres au plus par morceau
const SENS_MAX_PARTS = 24;     // morceaux au plus par note ou transcription
const SENS_ACTIONS = ['sens_status', 'sens_search', 'sens_pull_job', 'sens_index_step', 'sens_index_clear', 'sens_pull_start', 'sens_pull_run'];

function sens_model(string $tag): array
{
    foreach (SENS_MODELS as $m) { if ($m['tag'] === $tag) { return $m; } }
    return SENS_MODELS[0];
}

function sens_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** Ollama et les modèles de vecteurs présents ; jamais d'écriture */
function sens_ollama(): array
{
    $out = ['running' => false, 'local_only' => true, 'openai' => false, 'present' => []];
    if (function_exists('ia_srv_is_openai') && ia_srv_is_openai()) { $out['openai'] = true; return $out; }
    try { tx_deep_base(); } catch (Throwable) { $out['local_only'] = false; return $out; }
    $v = tx_deep_http('GET', '/api/version', null, 3);
    if (!$v['ok']) { return $out; }
    $out['running'] = true;
    $tags = tx_deep_http('GET', '/api/tags', null, 5);
    foreach ((array) ($tags['json']['models'] ?? []) as $m) {
        $n = (string) (is_array($m) ? ($m['name'] ?? $m['model'] ?? '') : '');
        if ($n !== '') { $out['present'][preg_replace('/:latest$/', '', $n)] = true; }
    }
    return $out;
}

/** les textes à indexer : notes et transcriptions d'actes, découpés en morceaux */
function sens_chunks(string $text): array
{
    $text = trim(preg_replace('/[ \t]+/u', ' ', strip_tags(str_replace(["\r\n", "\r"], "\n", $text))) ?? '');
    if ($text === '') { return []; }
    $paras = preg_split('/\n{2,}|(?<=[.!?])\s+(?=[A-ZÉÈÀÂÎÔÛÇ«])/u', $text) ?: [$text];
    $out = []; $cur = '';
    foreach ($paras as $p) {
        $p = trim($p); if ($p === '') { continue; }
        while (mb_strlen($p) > SENS_CHUNK) { if ($cur !== '') { $out[] = $cur; $cur = ''; } $out[] = mb_substr($p, 0, SENS_CHUNK); $p = mb_substr($p, SENS_CHUNK); }
        if ($cur !== '' && mb_strlen($cur) + mb_strlen($p) + 1 > SENS_CHUNK) { $out[] = $cur; $cur = ''; }
        $cur = $cur === '' ? $p : $cur . "\n" . $p;
    }
    if ($cur !== '') { $out[] = $cur; }
    return array_slice($out, 0, SENS_MAX_PARTS);
}

/** [clé => [kind, ref, part, hash, text, title]] de tout ce qui doit être dans l'index */
function sens_wanted(PDO $pdo): array
{
    $all = [];
    $add = static function (string $kind, int $id, string $title, string $body) use (&$all): void {
        foreach (sens_chunks(($title !== '' ? $title . "\n" : '') . $body) as $i => $c) {
            $all["$kind:$id:$i"] = ['kind' => $kind, 'ref' => $id, 'part' => $i, 'hash' => substr(sha1($c), 0, 16), 'text' => $c, 'title' => $title];
        }
    };
    if (db_table_exists($pdo, 'notes')) {
        $st = $pdo->query("SELECT id, COALESCE(title,'') AS title, COALESCE(body,'') AS body FROM notes WHERE trim(COALESCE(body,''))<>''");
        foreach ($st as $r) { $add('note', (int) $r['id'], (string) $r['title'], (string) $r['body']); }
        $st->closeCursor();
    }
    if (db_table_exists($pdo, 'act_transcriptions')) {
        $st = $pdo->query("SELECT id, COALESCE(title,'') AS title, COALESCE(body,'') AS body FROM act_transcriptions WHERE trim(COALESCE(body,''))<>''");
        foreach ($st as $r) { $add('transcription', (int) $r['id'], (string) $r['title'], (string) $r['body']); }
        $st->closeCursor();
    }
    return $all;
}

/** [clé => hash] déjà dans l'index pour ce modèle */
function sens_have(PDO $pdo, string $model): array
{
    if (!db_table_exists($pdo, 'sens_index')) { return []; }
    $s = $pdo->prepare('SELECT kind, ref_id, part, hash FROM sens_index WHERE model=?'); $s->execute([$model]);
    $out = []; foreach ($s->fetchAll() as $r) { $out[$r['kind'] . ':' . $r['ref_id'] . ':' . $r['part']] = (string) $r['hash']; }
    $s->closeCursor();
    return $out;
}

function sens_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS sens_index (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, ref_id INTEGER NOT NULL, part INTEGER NOT NULL DEFAULT 0,
        model TEXT NOT NULL, hash TEXT NOT NULL DEFAULT '', dims INTEGER NOT NULL DEFAULT 0, vec BLOB, snippet TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(kind, ref_id, part, model))");
}

function sens_status(PDO $pdo, string $want = ''): array
{
    $o = sens_ollama();
    $model = '';
    foreach (SENS_MODELS as $m) { if (isset($o['present'][$m['tag']]) && ($model === '' || $m['tag'] === $want)) { $model = $m['tag']; } }
    $wanted = sens_wanted($pdo);
    $have = $model !== '' ? sens_have($pdo, $model) : [];
    $ok = 0; foreach ($wanted as $k => $w) { if (($have[$k] ?? '') === $w['hash']) { $ok++; } }
    $models = array_map(static fn($m) => $m + ['present' => isset($o['present'][$m['tag']])], SENS_MODELS);
    $reason = '';
    if (sens_kiosk()) { $reason = i18n_t('En mode consultation, la recherche par le sens est éteinte.'); }
    elseif ($o['openai']) { $reason = i18n_t('La recherche par le sens a besoin d’Ollama : le serveur d’IA choisi (Réglages → 🤖 IA) n’en est pas un.'); }
    elseif (!$o['local_only']) { $reason = i18n_t('L’adresse d’Ollama n’est pas sur cet ordinateur : la recherche par le sens est éteinte.'); }
    elseif (!$o['running']) { $reason = i18n_t('Ollama ne tourne pas sur cet ordinateur : installe-le ou lance-le (Réglages → 🤖 IA), puis réessaie.'); }
    elseif ($model === '') { $reason = i18n_t('Le petit modèle de la recherche par le sens n’est pas encore téléchargé : « ⤓ Le télécharger ».'); }
    return ['ready' => $reason === '', 'reason' => $reason, 'running' => $o['running'], 'kiosk' => sens_kiosk(), 'model' => $model, 'models' => $models,
        'total' => count($wanted), 'indexed' => $ok, 'left' => count($wanted) - $ok];
}

/** un appel à /api/embed ; rend une liste de vecteurs (float[]) */
function sens_embed(string $model, array $inputs): array
{
    $r = tx_deep_http('POST', '/api/embed', ['model' => $model, 'input' => array_values($inputs), 'keep_alive' => '5m'], 120);
    if (($r['error'] ?? '') === 'unreachable') { throw new RuntimeException(i18n_t('Ollama ne répond pas : est-il lancé ?')); }
    $e = $r['json']['embeddings'] ?? null;
    if (!$r['ok'] || !is_array($e) || count($e) !== count($inputs)) { throw new RuntimeException((string) ($r['json']['error'] ?? i18n_t('Ollama n’a pas rendu les vecteurs attendus.'))); }
    return array_map(static fn($v) => array_map('floatval', (array) $v), $e);
}

function sens_pack(array $v): string
{
    $n = sqrt(array_sum(array_map(static fn($x) => $x * $x, $v))) ?: 1.0;
    return pack('g*', ...array_map(static fn($x) => $x / $n, $v)); // normalisé : le cosinus devient un simple produit
}

/** ↻ un paquet de morceaux de plus dans l'index (et ce qui n'existe plus en est retiré) */
function sens_index_step(PDO $pdo, array $d): array
{
    if (sens_kiosk()) { throw new LcndaBadInput(i18n_t('En mode consultation, la recherche par le sens est éteinte.')); }
    $st = sens_status($pdo, safe_text($d['model'] ?? ''));
    if (!$st['ready']) { throw new LcndaBadInput($st['reason']); }
    $model = $st['model'];
    $batch = max(1, min(64, (int) ($d['batch'] ?? 16)));
    sens_ensure($pdo);
    $wanted = sens_wanted($pdo); $have = sens_have($pdo, $model);
    $gone = array_diff_key($have, $wanted);
    if ($gone) {
        $del = $pdo->prepare('DELETE FROM sens_index WHERE model=? AND kind=? AND ref_id=? AND part=?');
        foreach (array_keys($gone) as $k) { [$kind, $ref, $part] = explode(':', $k); $del->execute([$model, $kind, (int) $ref, (int) $part]); }
    }
    $todo = array_slice(array_filter($wanted, static fn($w, $k) => ($have[$k] ?? '') !== $w['hash'], ARRAY_FILTER_USE_BOTH), 0, $batch, true);
    if ($todo) {
        $vecs = sens_embed($model, array_map(static fn($w) => $w['text'], $todo));
        $up = $pdo->prepare('INSERT INTO sens_index(kind, ref_id, part, model, hash, dims, vec, snippet, updated_at) VALUES(?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(kind, ref_id, part, model) DO UPDATE SET hash=excluded.hash, dims=excluded.dims, vec=excluded.vec, snippet=excluded.snippet, updated_at=CURRENT_TIMESTAMP');
        $i = 0;
        foreach ($todo as $w) {
            $v = $vecs[$i++];
            $up->bindValue(1, $w['kind']); $up->bindValue(2, $w['ref'], PDO::PARAM_INT); $up->bindValue(3, $w['part'], PDO::PARAM_INT); $up->bindValue(4, $model);
            $up->bindValue(5, $w['hash']); $up->bindValue(6, count($v), PDO::PARAM_INT); $up->bindValue(7, sens_pack($v), PDO::PARAM_LOB); $up->bindValue(8, mb_substr($w['text'], 0, 400));
            $up->execute();
        }
    }
    $left = 0; $have = sens_have($pdo, $model);
    foreach ($wanted as $k => $w) { if (($have[$k] ?? '') !== $w['hash']) { $left++; } }
    return ['ok' => true, 'model' => $model, 'done' => count($todo), 'removed' => count($gone), 'total' => count($wanted), 'left' => $left];
}

function sens_index_clear(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'sens_index')) { return ['ok' => true, 'removed' => 0]; }
    $n = (int) $pdo->exec('DELETE FROM sens_index');
    return ['ok' => true, 'removed' => $n];
}

/** 🔎 la question, transformée en vecteur, comparée à tout l'index (lecture seule) */
function sens_search(PDO $pdo, string $q, int $limit = 20): array
{
    if (sens_kiosk()) { throw new LcndaBadInput(i18n_t('En mode consultation, la recherche par le sens est éteinte.')); }
    $q = trim(mb_substr($q, 0, 400));
    if ($q === '') { return ['results' => []]; }
    if (!db_table_exists($pdo, 'sens_index')) { throw new LcndaBadInput(i18n_t('L’index de la recherche par le sens est vide : « ↻ Mettre à jour l’index » d’abord.')); }
    $o = sens_ollama(); $model = '';
    foreach (SENS_MODELS as $m) { if (isset($o['present'][$m['tag']]) && $model === '') { $model = $m['tag']; } }
    if (!$o['running'] || $model === '') { throw new LcndaBadInput(i18n_t('Ollama ou le modèle de la recherche par le sens manque : « 🧠 Régler » dans Tout chercher.')); }
    $qv = unpack('g*', sens_pack(sens_embed($model, [$q])[0])); $qv = array_values($qv); $dims = count($qv);
    $s = $pdo->prepare('SELECT kind, ref_id, part, vec, snippet FROM sens_index WHERE model=? AND dims=?'); $s->execute([$model, $dims]);
    $best = [];
    while ($r = $s->fetch()) {
        $v = array_values(unpack('g*', (string) $r['vec']));
        $dot = 0.0; for ($i = 0; $i < $dims; $i++) { $dot += $qv[$i] * $v[$i]; }
        $k = $r['kind'] . ':' . $r['ref_id'];
        if (!isset($best[$k]) || $best[$k]['score'] < $dot) { $best[$k] = ['kind' => $r['kind'], 'id' => (int) $r['ref_id'], 'score' => round($dot, 4), 'snippet' => (string) $r['snippet']]; }
    }
    $s->closeCursor();
    usort($best, static fn($a, $b) => $b['score'] <=> $a['score']);
    $best = array_slice($best, 0, max(1, min(60, $limit)));
    // le titre et à qui c'est rattaché (une note de fiche : la personne)
    $nt = $pdo->prepare('SELECT title, entity_type, entity_id FROM notes WHERE id=?');
    $tr = db_table_exists($pdo, 'act_transcriptions') ? $pdo->prepare('SELECT title, date_text, place FROM act_transcriptions WHERE id=?') : null;
    foreach ($best as &$b) {
        if ($b['kind'] === 'note') { $nt->execute([$b['id']]); $x = $nt->fetch() ?: []; $nt->closeCursor(); $b['title'] = (string) ($x['title'] ?? ''); $b['entity_type'] = (string) ($x['entity_type'] ?? ''); $b['entity_id'] = (int) ($x['entity_id'] ?? 0); }
        elseif ($tr) { $tr->execute([$b['id']]); $x = $tr->fetch() ?: []; $tr->closeCursor(); $b['title'] = trim(implode(' · ', array_filter([(string) ($x['title'] ?? ''), (string) ($x['date_text'] ?? ''), (string) ($x['place'] ?? '')]))); }
    }
    unset($b);
    return ['model' => $model, 'results' => array_values(array_filter($best, static fn($b) => $b['score'] > 0.2))];
}

/* ⤓ télécharger le modèle (Ollama /api/pull), en arrière-plan : DATA_DIR/cache/sens-pull/<id>/result.json */
function sens_pull_dir(string $id = ''): string
{
    $d = DATA_DIR . '/cache/sens-pull';
    if (!is_dir($d)) { @mkdir($d, 0700, true); }
    if ($id === '') { return $d; }
    if (!preg_match('/^[a-f0-9]{24}$/', $id) || !is_dir($d . '/' . $id)) { throw new LcndaBadInput(i18n_t('Téléchargement inconnu.')); }
    return $d . '/' . $id;
}

function sens_pull_start(array $d): array
{
    if (sens_kiosk()) { throw new LcndaBadInput(i18n_t('En mode consultation, la recherche par le sens est éteinte.')); }
    $tag = safe_text($d['model'] ?? '');
    $ok = false; foreach (SENS_MODELS as $m) { if ($m['tag'] === $tag) { $ok = true; } }
    if (!$ok) { throw new LcndaBadInput(i18n_t('Modèle inconnu.')); }
    $o = sens_ollama();
    if (!$o['running']) { throw new LcndaBadInput(i18n_t('Ollama ne tourne pas sur cet ordinateur : installe-le ou lance-le (Réglages → 🤖 IA), puis réessaie.')); }
    $id = bin2hex(random_bytes(12)); $dir = sens_pull_dir() . '/' . $id;
    if (!@mkdir($dir, 0700)) { throw new RuntimeException(i18n_t('Écriture impossible dans le dossier des données.')); }
    file_put_contents($dir . '/job.json', json_encode(['model' => $tag, 'base' => tx_deep_base(), 'created' => time()]));
    file_put_contents($dir . '/result.json', json_encode(['state' => 'running', 'updated' => time(), 'completed' => 0, 'total' => 0]));
    return ['id' => $id, 'model' => $tag]; // la page lance ensuite « sens_pull_run » (sans l'attendre) et lit l'avancement (sens_pull_job)
}

function sens_pull_job(string $id): array
{
    $r = json_decode((string) @file_get_contents(sens_pull_dir($id) . '/result.json'), true) ?: ['state' => 'error'];
    if (($r['state'] ?? '') === 'running' && time() - (int) ($r['updated'] ?? 0) > 600) { $r = ['state' => 'error', 'error' => i18n_t('Le téléchargement s’est arrêté.')]; }
    return $r;
}

/** le travail lui-même : une demande POST qui dure le temps du téléchargement (le serveur de l'app a plusieurs PHP : le reste répond) ;
 *  l'avancement est écrit dans result.json, lu par sens_pull_job. Pas de programme à part (rien à ajouter au paquet de l'app). */
function sens_pull_run(string $id): array
{
    $dir = sens_pull_dir($id);
    $cur = json_decode((string) @file_get_contents($dir . '/result.json'), true) ?: [];
    if (!empty($cur['started'])) { return ['ok' => true, 'already' => true]; }
    @file_put_contents($dir . '/result.json', json_encode(['state' => 'running', 'started' => time(), 'updated' => time(), 'completed' => 0, 'total' => 0]));
    @set_time_limit(0); @ignore_user_abort(true);
    $job = json_decode((string) @file_get_contents($dir . '/job.json'), true) ?: [];
    $put = static function (array $r) use ($dir): void { $r['updated'] = time(); @file_put_contents($dir . '/result.json.tmp', json_encode($r)); @rename($dir . '/result.json.tmp', $dir . '/result.json'); };
    $tag = (string) ($job['model'] ?? ''); $ok = false; foreach (SENS_MODELS as $m) { if ($m['tag'] === $tag) { $ok = true; } }
    $base = (string) ($job['base'] ?? '');
    if (!$ok || !tx_deep_url_ok($base)) { $put(['state' => 'error', 'error' => 'refusé', 'started' => 1]); return ['ok' => false]; }
    $state = ['state' => 'running', 'started' => 1, 'completed' => 0, 'total' => 0]; $err = ''; $last = 0;
    $r = tx_deep_http('POST', '/api/pull', ['model' => $tag, 'stream' => true], 6 * 3600, static function (array $j) use (&$state, &$err, &$last, $put) {
        if (!empty($j['error'])) { $err = mb_substr((string) $j['error'], 0, 300); return false; }
        if (isset($j['total'])) { $state['total'] = (int) $j['total']; $state['completed'] = (int) ($j['completed'] ?? 0); }
        if (microtime(true) - $last > .5) { $last = microtime(true); $put($state); }
        return true;
    }, $base);
    if ($err !== '' || !$r['ok']) { $put(['state' => 'error', 'started' => 1, 'error' => $err !== '' ? $err : i18n_t('Le téléchargement du modèle n’a pas abouti.')]); return ['ok' => false]; }
    $state['state'] = 'done'; $put($state);
    return ['ok' => true, 'state' => 'done'];
}

function sens_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite) {
            json_response(match ($action) {
                'sens_index_step' => sens_index_step($pdo, $payload),
                'sens_index_clear' => sens_index_clear($pdo),
                'sens_pull_start' => sens_pull_start($payload),
                'sens_pull_run' => sens_pull_run(safe_text($payload['id'] ?? '')),
                default => throw new LcndaBadInput('Action inconnue.'),
            });
        }
        json_response(match ($action) {
            'sens_status' => sens_status($pdo, safe_text($_GET['model'] ?? '')),
            'sens_search' => sens_search($pdo, (string) ($_GET['q'] ?? ''), (int) ($_GET['limit'] ?? 20)),
            'sens_pull_job' => sens_pull_job(safe_text($_GET['id'] ?? '')),
            default => throw new LcndaBadInput('Action inconnue.'),
        });
    } catch (Throwable $e) { json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : $e->getMessage()], $e instanceof LcndaBadInput ? 422 : 502); }
}
