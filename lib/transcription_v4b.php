<?php
declare(strict_types=1);

/**
 * 📜 Atelier de transcription, outils en plus (v4b) — le côté serveur de assets/js/heritage-transcribe-v4b.js :
 *   🧾 106 xml_parse : lire un fichier ALTO ou PAGE XML (lignes + rectangles) — parseur SÛR : pas de DOCTYPE ni d'entité
 *          (refusé avant de lire), libxml sans LIBXML_NOENT ni LIBXML_DTDLOAD, LIBXML_NONET, chargeur d'entités externes coupé,
 *          8 Mo et 20 000 lignes au plus ;
 *   💬 109 comments / comment_save / comment_delete : des commentaires sur un passage d'un acte (début, fin, le passage cité) ;
 *   👥 110 review / reviews / review_set : « à relire » (demandé par qui) et « relu » (par qui, quand) — sur cet ordinateur ou
 *          le réseau local ; un appareil invité voit, sans rien changer (kiosk_guard refuse ses écritures) ;
 *   📚 111 register : toutes les vues d'un registre (recueil ou manifeste IIIF), leurs actes et leur état, pour enchaîner.
 * Tables (créées par transcription_v4b_ensure, sans migration numérotée) : act_tx_comments, act_tx_reviews.
 * Supprimer un commentaire : gardé un jour (project_undo_keep, ↶ Annuler). Rien n'est envoyé sur Internet.
 * Consultation / invité : lecture seule ; le titre d'un acte qui touche une fiche vivante, confidentielle ou récente n'est pas
 * montré, et ses commentaires non plus (txp3_privacy, en échec = caché).
 */

require_once __DIR__ . '/atelier_idees.php';

const TX4B_XML_MAX = 8 * 1024 * 1024;
const TX4B_LINES_MAX = 20000;

function transcription_v4b_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    txi_ensure($pdo);
    $pdo->exec("CREATE TABLE IF NOT EXISTS act_tx_comments (id INTEGER PRIMARY KEY AUTOINCREMENT, act_id INTEGER NOT NULL, s INTEGER NOT NULL DEFAULT 0, e INTEGER NOT NULL DEFAULT 0,
        quote TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '', resolved INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_act_tx_comments ON act_tx_comments(act_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS act_tx_reviews (act_id INTEGER PRIMARY KEY, state TEXT NOT NULL DEFAULT '', asked_by TEXT NOT NULL DEFAULT '', reviewer TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '', asked_at TEXT, reviewed_at TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $done = true;
}

function tx4b_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

function tx4b_text(mixed $v, int $max, bool $lines = false): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = (string) preg_replace($lines ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u' : '/[\x00-\x1F\x7F]/u', $lines ? '' : ' ', $s);
    return mb_substr(trim($s), 0, $max);
}

/** l'acte peut-il être montré (titre, commentaires) ici ? Hors consultation : oui. En consultation : seulement sans fiche vivante, confidentielle, ni acte récent. */
function tx4b_shown(PDO $pdo, int $actId): bool
{
    if (!tx4b_kiosk()) { return true; }
    try {
        require_once __DIR__ . '/atelier_plus3.php';
        $p = txp3_privacy($pdo, $actId);
        return empty($p['living']) && empty($p['confidential']) && empty($p['recent']);
    } catch (Throwable $_) { return false; } // en cas de doute : caché
}

function tx4b_act(PDO $pdo, int $id): array
{
    $a = txi_act_row($pdo, $id);
    if (!$a) { throw new LcndaBadInput('Transcription introuvable.'); }
    return $a;
}

/* ═════════ 🧾 106. ALTO et PAGE XML : un parseur sûr ═════════ */

/**
 * xml → {format: alto|page, pages: [{w, h, lines: [{text, box: {x, y, w, h} | null}]}]}
 * Refusé : plus de 8 Mo, un DOCTYPE ou une entité (XXE, « milliard de rires »), un XML mal formé, une autre sorte de fichier.
 */
function tx4b_parse_xml(string $xml): array
{
    if ($xml === '' || strlen($xml) > TX4B_XML_MAX) { throw new LcndaBadInput('Fichier vide ou trop gros (8 Mo au plus).'); }
    if (str_starts_with($xml, "\xEF\xBB\xBF")) { $xml = substr($xml, 3); }
    // UTF-16 / UTF-32 (avec ou sans BOM : octets nuls), UTF-7, EBCDIC… : libxml les décoderait et un DOCTYPE échapperait à la recherche ci-dessous
    if (str_contains($xml, "\0") || str_starts_with($xml, "\xFE\xFF") || str_starts_with($xml, "\xFF\xFE")) { throw new LcndaBadInput('Fichier refusé : ce n’est pas un texte UTF-8.'); }
    if (preg_match('/^\s*<\?xml[^>]*?\bencoding\s*=\s*["\']([^"\']*)["\']/i', $xml, $enc) && !preg_match('/^(utf-?8|us-ascii|iso-8859-15?|latin-?1|windows-1252|cp1252)$/i', trim($enc[1]))) { throw new LcndaBadInput('Fichier refusé : ce n’est pas un texte UTF-8.'); }
    if (preg_match('/<!\s*(DOCTYPE|ENTITY|ELEMENT|ATTLIST)/i', $xml)) { throw new LcndaBadInput('Fichier refusé : il contient une déclaration DOCTYPE ou ENTITY (risque de sécurité).'); }
    if (!mb_check_encoding($xml, 'UTF-8') && !preg_match('/^<\?xml[^>]*encoding=["\'](iso-8859-1|latin1|windows-1252)["\']/i', $xml)) { throw new LcndaBadInput('Fichier refusé : ce n’est pas un texte UTF-8.'); }
    $prevErr = libxml_use_internal_errors(true);
    $prevLoader = function_exists('libxml_get_external_entity_loader') ? libxml_get_external_entity_loader() : null; // rétabli après la lecture
    if (function_exists('libxml_set_external_entity_loader')) { libxml_set_external_entity_loader(static fn() => null); }
    try {
        $doc = new DOMDocument();
        $doc->resolveExternals = false; $doc->substituteEntities = false; $doc->validateOnParse = false;
        // pas de LIBXML_NOENT, pas de LIBXML_DTDLOAD / DTDATTR, pas de PARSEHUGE ; LIBXML_NONET : jamais de réseau
        $ok = $doc->loadXML($xml, LIBXML_NONET | LIBXML_NOCDATA);
        libxml_clear_errors();
        if (!$ok || !$doc->documentElement) { throw new LcndaBadInput('Fichier XML mal formé.'); }
        if ($doc->doctype) { throw new LcndaBadInput('Fichier refusé : il contient une déclaration DOCTYPE ou ENTITY (risque de sécurité).'); }
        $root = $doc->documentElement->localName;
        $xp = new DOMXPath($doc);
        $num = static fn($v) => is_numeric($v) && is_finite((float) $v) ? max(0.0, min(1e6, (float) $v)) : 0.0;
        $clean = static fn(string $s) => mb_substr(trim((string) preg_replace('/\s+/u', ' ', (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s))), 0, 2000);
        $pages = []; $count = 0;
        if (strcasecmp($root, 'alto') === 0) {
            foreach ($xp->query('//*[local-name()="Page"]') ?: [] as $pg) {
                $lines = [];
                foreach ($xp->query('.//*[local-name()="TextLine"]', $pg) ?: [] as $tl) {
                    $text = ''; $lastWord = false; // deux mots sans <SP/> entre eux : séparés quand même
                    foreach ($tl->childNodes as $c) {
                        if (!$c instanceof DOMElement) { continue; }
                        if ($c->localName === 'String') { $text .= ($lastWord ? ' ' : '') . $c->getAttribute('CONTENT'); $lastWord = true; }
                        elseif ($c->localName === 'SP') { $text .= ' '; $lastWord = false; }
                        elseif ($c->localName === 'HYP') { $text .= $c->getAttribute('CONTENT') ?: '-'; $lastWord = false; }
                    }
                    $text = $clean($text);
                    if ($text === '') { continue; }
                    $w = $num($tl->getAttribute('WIDTH')); $h = $num($tl->getAttribute('HEIGHT'));
                    $box = $w > 0 && $h > 0 ? ['x' => $num($tl->getAttribute('HPOS')), 'y' => $num($tl->getAttribute('VPOS')), 'w' => $w, 'h' => $h] : null;
                    $lines[] = ['text' => $text, 'box' => $box];
                    if (++$count >= TX4B_LINES_MAX) { break 2; }
                }
                $pages[] = ['w' => $num($pg->getAttribute('WIDTH')), 'h' => $num($pg->getAttribute('HEIGHT')), 'lines' => $lines];
            }
            $format = 'alto';
        } elseif (strcasecmp($root, 'PcGts') === 0) {
            foreach ($xp->query('//*[local-name()="Page"]') ?: [] as $pg) {
                $lines = [];
                foreach ($xp->query('.//*[local-name()="TextLine"]', $pg) ?: [] as $tl) {
                    $u = $xp->query('./*[local-name()="TextEquiv"]/*[local-name()="Unicode"]', $tl);
                    $text = $u && $u->length ? $u->item(0)->textContent : implode(' ', array_map(static fn($n) => $n->textContent, iterator_to_array($xp->query('./*[local-name()="Word"]/*[local-name()="TextEquiv"]/*[local-name()="Unicode"]', $tl) ?: [])));
                    $text = $clean((string) $text);
                    if ($text === '') { continue; }
                    $box = null; $co = $xp->query('./*[local-name()="Coords"]', $tl);
                    if ($co && $co->length) {
                        $pts = $co->item(0) instanceof DOMElement ? $co->item(0)->getAttribute('points') : '';
                        $xs = []; $ys = [];
                        foreach (array_slice(preg_split('/\s+/', trim($pts)) ?: [], 0, 2000) as $pp) { if (preg_match('/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/', $pp, $m)) { $xs[] = $num($m[1]); $ys[] = $num($m[2]); } }
                        if (count($xs) >= 2) { $box = ['x' => min($xs), 'y' => min($ys), 'w' => max($xs) - min($xs), 'h' => max($ys) - min($ys)]; if ($box['w'] <= 0 || $box['h'] <= 0) { $box = null; } }
                    }
                    $lines[] = ['text' => $text, 'box' => $box];
                    if (++$count >= TX4B_LINES_MAX) { break 2; }
                }
                $pages[] = ['w' => $num($pg->getAttribute('imageWidth')), 'h' => $num($pg->getAttribute('imageHeight')), 'lines' => $lines];
            }
            $format = 'page';
        } else {
            throw new LcndaBadInput('Ce n’est ni un fichier ALTO ni un fichier PAGE XML.');
        }
        return ['format' => $format, 'pages' => $pages, 'lines' => $count];
    } finally {
        if (function_exists('libxml_set_external_entity_loader')) { libxml_set_external_entity_loader($prevLoader); }
        libxml_clear_errors();
        libxml_use_internal_errors($prevErr);
    }
}

/* ═════════ 💬 109. Commentaires sur un passage ═════════ */

function tx4b_comments(PDO $pdo, int $actId): array
{
    tx4b_act($pdo, $actId);
    if (!tx4b_shown($pdo, $actId)) { return ['items' => [], 'hidden' => true]; }
    $s = $pdo->prepare('SELECT id, s, e, quote, body, author, resolved, created_at, updated_at FROM act_tx_comments WHERE act_id=? ORDER BY s, id'); $s->execute([$actId]);
    return ['items' => array_map(static fn($r) => ['id' => (int) $r['id'], 's' => (int) $r['s'], 'e' => (int) $r['e'], 'quote' => (string) $r['quote'], 'body' => (string) $r['body'],
        'author' => (string) $r['author'], 'resolved' => (int) $r['resolved'] === 1, 'created_at' => (string) $r['created_at'], 'updated_at' => (string) $r['updated_at']], $s->fetchAll(PDO::FETCH_ASSOC))];
}

function tx4b_comment_save(PDO $pdo, array $p): array
{
    $actId = safe_int($p['act_id'] ?? 0); tx4b_act($pdo, $actId);
    $body = tx4b_text($p['body'] ?? '', 4000, true);
    $id = safe_int($p['id'] ?? 0);
    $row = ['s' => max(0, min(10000000, safe_int($p['s'] ?? 0))), 'e' => max(0, min(10000000, safe_int($p['e'] ?? 0))), 'quote' => tx4b_text($p['quote'] ?? '', 400), 'body' => $body,
        'author' => tx4b_text($p['author'] ?? '', 60), 'resolved' => !empty($p['resolved']) ? 1 : 0];
    if ($row['e'] < $row['s']) { $row['e'] = $row['s']; }
    if ($id) {
        $s = $pdo->prepare('SELECT * FROM act_tx_comments WHERE id=? AND act_id=?'); $s->execute([$id, $actId]); $old = $s->fetch(PDO::FETCH_ASSOC);
        if (!$old) { throw new LcndaBadInput('Commentaire introuvable.'); }
        if ($body === '') { $row['body'] = (string) $old['body']; }
        $pdo->prepare('UPDATE act_tx_comments SET s=?, e=?, quote=?, body=?, author=?, resolved=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$row['s'], $row['e'], $row['quote'], $row['body'], $row['author'], $row['resolved'], $id]);
        return ['id' => $id, 'prev' => ['s' => (int) $old['s'], 'e' => (int) $old['e'], 'quote' => (string) $old['quote'], 'body' => (string) $old['body'], 'author' => (string) $old['author'], 'resolved' => (int) $old['resolved'] === 1]];
    }
    if ($body === '') { throw new LcndaBadInput('Écris le commentaire.'); }
    $n = $pdo->prepare('SELECT count(*) FROM act_tx_comments WHERE act_id=?'); $n->execute([$actId]);
    if ((int) $n->fetchColumn() >= 1000) { throw new LcndaBadInput('Trop de commentaires sur cet acte.'); }
    $pdo->prepare('INSERT INTO act_tx_comments(act_id, s, e, quote, body, author, resolved) VALUES(?,?,?,?,?,?,?)')->execute([$actId, $row['s'], $row['e'], $row['quote'], $row['body'], $row['author'], $row['resolved']]);
    return ['id' => (int) $pdo->lastInsertId(), 'created' => true];
}

function tx4b_comment_delete(PDO $pdo, array $p): array
{
    $id = safe_int($p['id'] ?? 0);
    $s = $pdo->prepare('SELECT id FROM act_tx_comments WHERE id=?'); $s->execute([$id]);
    if (!$s->fetchColumn()) { throw new LcndaBadInput('Commentaire introuvable.'); }
    require_once __DIR__ . '/projets_annuler.php';
    $token = project_undo_keep($pdo, 'act_tx_comments', $id);
    $pdo->prepare('DELETE FROM act_tx_comments WHERE id=?')->execute([$id]);
    return ['id' => $id, 'undo' => $token];
}

/* ═════════ 👥 110. Relecture à plusieurs ═════════ */

const TX4B_STATES = ['', 'ask', 'done'];

function tx4b_review_row(PDO $pdo, int $actId): array
{
    $s = $pdo->prepare('SELECT state, asked_by, reviewer, note, asked_at, reviewed_at, updated_at FROM act_tx_reviews WHERE act_id=?'); $s->execute([$actId]);
    $r = $s->fetch(PDO::FETCH_ASSOC) ?: ['state' => '', 'asked_by' => '', 'reviewer' => '', 'note' => '', 'asked_at' => null, 'reviewed_at' => null, 'updated_at' => null];
    return ['act_id' => $actId, 'state' => (string) $r['state'], 'asked_by' => (string) $r['asked_by'], 'reviewer' => (string) $r['reviewer'], 'note' => (string) $r['note'],
        'asked_at' => (string) ($r['asked_at'] ?? ''), 'reviewed_at' => (string) ($r['reviewed_at'] ?? '')];
}

function tx4b_review(PDO $pdo, int $actId): array
{
    tx4b_act($pdo, $actId);
    $r = tx4b_review_row($pdo, $actId);
    $shown = tx4b_shown($pdo, $actId);
    if (!$shown) { $r['note'] = ''; }
    $c = $pdo->prepare('SELECT count(*) FROM act_tx_comments WHERE act_id=? AND resolved=0'); $c->execute([$actId]);
    return $r + ['open_comments' => $shown ? (int) $c->fetchColumn() : 0, 'readonly' => tx4b_kiosk()];
}

/** les actes à relire ou relus (les plus récents d'abord), 500 au plus */
function tx4b_reviews(PDO $pdo, string $state): array
{
    $where = in_array($state, ['ask', 'done'], true) ? 'r.state=?' : "r.state IN ('ask','done')";
    $s = $pdo->prepare("SELECT r.*, t.title, t.media_id, (SELECT count(*) FROM act_tx_comments c WHERE c.act_id=r.act_id AND c.resolved=0) AS open_c
        FROM act_tx_reviews r JOIN act_transcriptions t ON t.id=r.act_id WHERE $where ORDER BY r.updated_at DESC LIMIT 500");
    $s->execute(in_array($state, ['ask', 'done'], true) ? [$state] : []);
    $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $shown = tx4b_shown($pdo, (int) $r['act_id']);
        $out[] = ['act_id' => (int) $r['act_id'], 'title' => $shown ? ((string) $r['title'] ?: 'Acte sans titre') : 'Acte confidentiel', 'hidden' => !$shown, 'state' => (string) $r['state'],
            'asked_by' => (string) $r['asked_by'], 'reviewer' => (string) $r['reviewer'], 'note' => $shown ? (string) $r['note'] : '', 'asked_at' => (string) ($r['asked_at'] ?? ''),
            'reviewed_at' => (string) ($r['reviewed_at'] ?? ''), 'open_comments' => $shown ? (int) $r['open_c'] : 0];
    }
    return ['items' => $out, 'readonly' => tx4b_kiosk()];
}

function tx4b_review_set(PDO $pdo, array $p): array
{
    $actId = safe_int($p['act_id'] ?? 0); tx4b_act($pdo, $actId);
    $state = (string) ($p['state'] ?? '');
    if (!in_array($state, TX4B_STATES, true)) { throw new LcndaBadInput('État inconnu.'); }
    $prev = tx4b_review_row($pdo, $actId);
    if (!empty($p['restore']) && is_array($p['restore'])) { // ↶ : l'état d'avant, tel quel
        $r = $p['restore'];
        $pdo->prepare('INSERT INTO act_tx_reviews(act_id, state, asked_by, reviewer, note, asked_at, reviewed_at, updated_at) VALUES(?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(act_id) DO UPDATE SET state=excluded.state, asked_by=excluded.asked_by, reviewer=excluded.reviewer, note=excluded.note, asked_at=excluded.asked_at, reviewed_at=excluded.reviewed_at, updated_at=CURRENT_TIMESTAMP')
            ->execute([$actId, in_array($r['state'] ?? '', TX4B_STATES, true) ? $r['state'] : '', tx4b_text($r['asked_by'] ?? '', 60), tx4b_text($r['reviewer'] ?? '', 60), tx4b_text($r['note'] ?? '', 600, true),
                preg_match('/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d)?$/', (string) ($r['asked_at'] ?? '')) ? $r['asked_at'] : null, preg_match('/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d)?$/', (string) ($r['reviewed_at'] ?? '')) ? $r['reviewed_at'] : null]);
        return ['review' => tx4b_review_row($pdo, $actId), 'prev' => $prev];
    }
    $name = tx4b_text($p['name'] ?? '', 60); $note = tx4b_text($p['note'] ?? '', 600, true);
    if ($state === 'ask') {
        $pdo->prepare("INSERT INTO act_tx_reviews(act_id, state, asked_by, reviewer, note, asked_at, reviewed_at, updated_at) VALUES(?, 'ask', ?, '', ?, datetime('now','localtime'), NULL, CURRENT_TIMESTAMP)
            ON CONFLICT(act_id) DO UPDATE SET state='ask', asked_by=excluded.asked_by, reviewer='', note=excluded.note, asked_at=excluded.asked_at, reviewed_at=NULL, updated_at=CURRENT_TIMESTAMP")->execute([$actId, $name, $note]);
    } elseif ($state === 'done') {
        if ($name === '') { throw new LcndaBadInput('Écris ton prénom : il dit qui a relu.'); }
        $pdo->prepare("INSERT INTO act_tx_reviews(act_id, state, asked_by, reviewer, note, asked_at, reviewed_at, updated_at) VALUES(?, 'done', '', ?, ?, NULL, datetime('now','localtime'), CURRENT_TIMESTAMP)
            ON CONFLICT(act_id) DO UPDATE SET state='done', reviewer=excluded.reviewer, note=CASE WHEN excluded.note<>'' THEN excluded.note ELSE act_tx_reviews.note END, reviewed_at=excluded.reviewed_at, updated_at=CURRENT_TIMESTAMP")->execute([$actId, $name, $note]);
    } else {
        $pdo->prepare('DELETE FROM act_tx_reviews WHERE act_id=?')->execute([$actId]);
    }
    log_change($pdo, 'act_transcription', $actId, 'update', $state === 'ask' ? 'Relecture demandée' : ($state === 'done' ? 'Relu par ' . $name : 'Relecture retirée'));
    return ['review' => tx4b_review_row($pdo, $actId), 'prev' => $prev];
}

/* ═════════ 📚 111. Le registre entier ═════════ */

/** toutes les vues du registre d'un acte (ou d'une image) : {kind, title, total, current, views: [{view, media_id, acts: [{id, status, review}]}], done, reviewed} */
function tx4b_register(PDO $pdo, int $actId, int $mediaId): array
{
    $info = txi_reg_info($pdo, $actId, $mediaId);
    if ($actId && ($a = txi_act_row($pdo, $actId))) { $mediaId = (int) $a['media_id']; }
    $out = ['register' => (bool) $info['register'], 'kind' => (string) $info['kind'], 'title' => tx4b_kiosk() ? '' : (string) $info['title'], 'total' => (int) $info['total'], 'current' => (int) $info['view'], 'views' => []];
    if (!$info['register']) { return $out; }
    $views = [];
    if ($info['kind'] === 'recueil') {
        $rec = txi_recueil_of($pdo, $mediaId);
        foreach (array_slice($rec['pages'] ?? [], 0, 5000) as $j => $pageId) { $views[] = ['view' => $j + 1, 'media_id' => txi_page_media($pdo, (int) $pageId)]; }
    } else {
        $act = $actId ? txi_act_row($pdo, $actId) : null; $man = (string) ($act['data']['reg']['manifest'] ?? '');
        $have = [];
        if ($man !== '') { $s = $pdo->prepare('SELECT n, media_id FROM atelier_iiif_views WHERE manifest=? ORDER BY n'); $s->execute([$man]); foreach ($s->fetchAll(PDO::FETCH_NUM) as [$n, $m]) { $have[(int) $n] = (int) $m; } }
        $total = max((int) $info['total'], $have ? max(array_keys($have)) : 0);
        for ($n = 1; $n <= min($total, 5000); $n++) { $views[] = ['view' => $n, 'media_id' => $have[$n] ?? 0]; }
        $out['total'] = $total;
    }
    $mids = array_values(array_filter(array_column($views, 'media_id')));
    $acts = [];
    foreach (array_chunk($mids, 400) as $chunk) {
        $in = implode(',', array_fill(0, count($chunk), '?'));
        $s = $pdo->prepare("SELECT t.id, t.media_id, COALESCE(NULLIF(json_extract(t.data_json, '$.status'), ''), CASE WHEN trim(t.body)='' THEN 'todo' ELSE 'doing' END) AS st, COALESCE(r.state, '') AS rv
            FROM act_transcriptions t LEFT JOIN act_tx_reviews r ON r.act_id=t.id WHERE t.media_id IN ($in) ORDER BY t.id");
        $s->execute($chunk);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $acts[(int) $r['media_id']][] = ['id' => (int) $r['id'], 'status' => (string) $r['st'], 'review' => (string) $r['rv']]; }
    }
    $files = [];
    foreach (array_chunk($mids, 400) as $chunk) {
        $s = $pdo->prepare('SELECT id, filename FROM media WHERE id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')'); $s->execute($chunk);
        foreach ($s->fetchAll(PDO::FETCH_NUM) as [$mid, $fn]) { $files[(int) $mid] = (string) $fn; }
    }
    $done = 0; $reviewed = 0; $withActs = 0;
    foreach ($views as &$v) {
        $v['acts'] = $v['media_id'] ? ($acts[$v['media_id']] ?? []) : [];
        $v['filename'] = $v['media_id'] ? ($files[$v['media_id']] ?? '') : '';
        if ($v['acts']) { $withActs++; }
        if ($v['acts'] && !array_filter($v['acts'], static fn($a) => $a['status'] === 'todo')) { $done++; }
        if ($v['acts'] && !array_filter($v['acts'], static fn($a) => $a['review'] !== 'done' && !in_array($a['status'], ['checked', 'done'], true))) { $reviewed++; }
    }
    unset($v);
    $out['views'] = $views; $out['with_acts'] = $withActs; $out['done'] = $done; $out['reviewed'] = $reviewed;
    return $out;
}

function transcription_v4b_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite || db_tables_exist($pdo, ['act_transcriptions', 'act_transcription_versions', 'act_transcription_deleted', 'act_tx_comments', 'act_tx_reviews', 'atelier_fts', 'atelier_fts_state', 'atelier_iiif_views', 'atelier_reg_models'])) { transcription_v4b_ensure($pdo); }
        else { db_read_shadow($pdo, 'transcription_v4b_ensure'); } // 🔒 une lecture ne crée rien : sans ses tables, des tables temporaires vides (db_read_shadow), la base n’est pas touchée
        if (!$isWrite && $action === 'tx_v4b') {
            $op = (string) ($_GET['op'] ?? '');
            json_response(match ($op) {
                'comments' => tx4b_comments($pdo, safe_int($_GET['act_id'] ?? 0)),
                'review' => tx4b_review($pdo, safe_int($_GET['act_id'] ?? 0)),
                'reviews' => tx4b_reviews($pdo, (string) ($_GET['state'] ?? '')),
                'register' => tx4b_register($pdo, safe_int($_GET['act_id'] ?? 0), safe_int($_GET['media_id'] ?? 0)),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        if ($isWrite && $action === 'tx_v4b_write') {
            if (tx4b_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
            json_response(['result' => match ((string) ($payload['op'] ?? '')) {
                'xml_parse' => tx4b_parse_xml(is_string($payload['xml'] ?? null) ? $payload['xml'] : ''),
                'comment_save' => tx4b_comment_save($pdo, $payload),
                'comment_delete' => tx4b_comment_delete($pdo, $payload),
                'review_set' => tx4b_review_set($pdo, $payload),
                default => throw new LcndaBadInput('Demande inconnue.'),
            }]);
        }
        json_response(['error' => 'Demande inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 400);
    }
}
