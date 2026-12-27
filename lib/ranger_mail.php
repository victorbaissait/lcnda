<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📧 Ranger un mail reçu (maquette approuvée docs/design/ranger-un-mail.html ; écran : assets/js/app-ranger-mail.js, lecture du
 * mail : assets/js/app-ranger-mail-lire.js). PAS de boîte mail : rien ne se connecte, rien n'est envoyé ni téléchargé. La page lit
 * le mail qu'on lui donne (.eml, .msg, texte collé) et envoie ici seulement ce qu'il faut ranger.
 *
 * Rien n'est recréé :
 *  - le mail (en-têtes + texte) devient une NOTE (table notes) : sur la fiche choisie, sinon « 📧 Mail reçu » (entity_type 'mail') ;
 *  - ses pièces jointes cochées deviennent des MÉDIAS (table media, dossier media/, mêmes contrôles que les traitements par lot :
 *    lot_store_upload de lib/lots.php, liste blanche + premiers octets), reliées à la fiche choisie ;
 *  - « 🔒 Confidentiel » (d'office) passe par la visibilité commune (vis_set de lib/visibilite.php, sortes « note », « media » et
 *    « source » pour la source faite d'une pièce jointe) :
 *    rien ne part dans un partage, un export, la consultation ni chez un invité ;
 *  - la réponse d'un courrier suivi (Registre de courriers) : statut « Réponse reçue », date de réponse = date du mail, relance
 *    annulée — etude_courrier_recu (lib/etudes_notaire.php, le même geste que « ✓ Réponse reçue ») ; « 📮 En faire une nouvelle
 *    demande suivie » : save_courrier (api.php) ;
 *  - « 📜 En faire la source » d'une pièce jointe : add_web_source (api.php), le média relié à la source.
 * La seule table en plus, mails_recus, garde le lien entre tout ça (le fil du courrier, « ↶ Annuler ») ; créée à la première
 * écriture seulement (jamais par une lecture). Les lectures passent par la note (vue masquée en consultation : un mail
 * confidentiel n'y est jamais lu).
 *
 * GET  api.php?action=rm_courriers[&message_id=]   les courriers en cours (pour reconnaître la réponse) ; un mail déjà rangé
 * GET  api.php?action=rm_thread&courrier_id=        le fil d'un courrier : lettre envoyée → relance → réponse(s)
 * GET  api.php?action=rm_counts                     courrier → nombre de mails rangés (le Registre)
 * POST api.php?action=rm_write {op: save (multipart : data + files[]) | undo {id}}
 */

const RM_TABLE = 'mails_recus';
const RM_MAX_TEXT = 200000;
const RM_MAX_FILES = 40;

function rm_has_table(PDO $pdo): bool
{
    try { $s = $pdo->query("SELECT 1 FROM main.sqlite_master WHERE type='table' AND name='" . RM_TABLE . "'"); $v = (bool) $s->fetchColumn(); $s->closeCursor(); return $v; }
    catch (Throwable $_) { return false; }
}

/** Seulement pour une écriture (POST) */
function rm_ensure(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . RM_TABLE . " (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        note_id INTEGER,
        courrier_id INTEGER,
        person_id INTEGER,
        from_name TEXT NOT NULL DEFAULT '',
        from_addr TEXT NOT NULL DEFAULT '',
        to_text TEXT NOT NULL DEFAULT '',
        mail_date TEXT NOT NULL DEFAULT '',
        mail_time TEXT NOT NULL DEFAULT '',
        subject TEXT NOT NULL DEFAULT '',
        message_id TEXT NOT NULL DEFAULT '',
        origin TEXT NOT NULL DEFAULT '',
        file_name TEXT NOT NULL DEFAULT '',
        media_json TEXT NOT NULL DEFAULT '[]',
        undo_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_mails_recus_courrier ON ' . RM_TABLE . '(courrier_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_mails_recus_msgid ON ' . RM_TABLE . '(message_id)');
}

function rm_txt(mixed $v, int $max, bool $multi = false): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = $multi ? (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', '', str_replace("\r\n", "\n", $s)) : (string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s);
    if (!mb_check_encoding($s, 'UTF-8')) { $s = mb_convert_encoding($s, 'UTF-8', 'Windows-1252'); }
    return mb_substr(trim($s), 0, $max);
}
function rm_date_ok(string $d): bool { return (bool) preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) && checkdate((int) substr($d, 5, 2), (int) substr($d, 8, 2), (int) substr($d, 0, 4)); }
function rm_has_col(PDO $pdo, string $t, string $c): bool
{
    $s = $pdo->query("SELECT 1 FROM pragma_table_info('$t') WHERE name=" . $pdo->quote($c)); $v = (bool) $s->fetchColumn(); $s->closeCursor(); return $v;
}
function rm_row(PDO $pdo, string $sql, array $p): ?array { $s = $pdo->prepare($sql); $s->execute($p); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); return $r ?: null; }
function rm_rows(PDO $pdo, string $sql, array $p = []): array { $s = $pdo->prepare($sql); $s->execute($p); $r = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor(); return $r; }

/* ═════════ lectures ═════════ */

/** Les courriers en cours (et ceux déjà répondus depuis peu), avec ce qui sert à reconnaître la réponse : adresses, personne, acte. */
function rm_courriers(PDO $pdo, string $messageId = ''): array
{
    $out = ['courriers' => [], 'already' => null];
    if (!rm_row($pdo, "SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name='courriers'", [])) { return $out; }
    $cols = 'id, organisme, destinataire, objet, date_envoi, statut, relance_date, fait, notes, created_at'
        . (rm_has_col($pdo, 'courriers', 'recu_le') ? ', recu_le' : ", '' AS recu_le")
        . (rm_has_col($pdo, 'courriers', 'person_id') ? ', person_id, event_id, letter_json' : ', NULL AS person_id, NULL AS event_id, \'\' AS letter_json');
    $rows = rm_rows($pdo, "SELECT $cols FROM courriers WHERE COALESCE(fait,0)=0 OR (statut='reponse_recue' AND updated_at>=date('now','-60 days')) ORDER BY CASE WHEN date_envoi<>'' THEN date_envoi ELSE created_at END DESC, id DESC LIMIT 500");
    $counts = rm_counts($pdo);
    foreach ($rows as $r) {
        $emails = [];
        $j = json_decode((string) ($r['letter_json'] ?? ''), true);
        if (is_array($j) && !empty($j['recipient_email'])) { $emails[] = strtolower((string) $j['recipient_email']); }
        if (preg_match_all('/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i', (string) $r['notes'] . ' ' . (string) $r['destinataire'], $m)) { foreach ($m[0] as $e) { $emails[] = strtolower($e); } }
        $pid = (int) ($r['person_id'] ?? 0); $eid = (int) ($r['event_id'] ?? 0);
        $person = $pid && function_exists('person_label_by_id') && person_exists($pdo, $pid) ? person_label_by_id($pdo, $pid) : '';
        $event = $eid && function_exists('event_label_by_id') && rm_row($pdo, 'SELECT 1 AS x FROM events WHERE id=?', [$eid]) ? event_label_by_id($pdo, $eid) : '';
        $out['courriers'][] = ['id' => (int) $r['id'], 'organisme' => (string) $r['organisme'], 'destinataire' => (string) $r['destinataire'], 'objet' => (string) $r['objet'],
            'date_envoi' => (string) $r['date_envoi'], 'statut' => (string) $r['statut'], 'relance_date' => (string) $r['relance_date'], 'recu_le' => (string) $r['recu_le'], 'fait' => (int) $r['fait'],
            'emails' => array_values(array_unique($emails)), 'person_id' => $person !== '' ? $pid : 0, 'person' => $person, 'event_id' => $event !== '' ? $eid : 0, 'event' => $event,
            'mails' => $counts[(int) $r['id']] ?? 0];
    }
    $messageId = rm_txt($messageId, 300);
    if ($messageId !== '' && rm_has_table($pdo)) {
        // par la note : un mail confidentiel n'est pas lu en consultation (vue masquée)
        $a = rm_row($pdo, 'SELECT m.id, m.subject, m.created_at FROM ' . RM_TABLE . ' m JOIN notes n ON n.id=m.note_id WHERE m.message_id=? ORDER BY m.id DESC LIMIT 1', [$messageId]);
        if ($a) { $out['already'] = ['id' => (int) $a['id'], 'subject' => (string) $a['subject'], 'created_at' => (string) $a['created_at']]; }
    }
    return $out;
}

/** courrier → nombre de mails rangés (seulement ceux qu'on a le droit de lire) */
function rm_counts(PDO $pdo): array
{
    if (!rm_has_table($pdo)) { return []; }
    $out = [];
    foreach (rm_rows($pdo, 'SELECT m.courrier_id, count(*) AS n FROM ' . RM_TABLE . ' m JOIN notes n ON n.id=m.note_id WHERE m.courrier_id IS NOT NULL GROUP BY m.courrier_id') as $r) { $out[(int) $r['courrier_id']] = (int) $r['n']; }
    return $out;
}

/** Le fil d'un courrier : la lettre envoyée, la relance (annulée par la réponse), les mails reçus et leurs pièces jointes */
function rm_thread(PDO $pdo, int $courrierId): array
{
    $c = rm_row($pdo, 'SELECT * FROM courriers WHERE id=?', [$courrierId]);
    if (!$c) { throw new LcndaBadInput(i18n_t('Courrier introuvable.')); }
    $mails = [];
    if (rm_has_table($pdo)) {
        foreach (rm_rows($pdo, 'SELECT m.*, n.body AS note_body, n.title AS note_title FROM ' . RM_TABLE . ' m JOIN notes n ON n.id=m.note_id WHERE m.courrier_id=? ORDER BY m.mail_date, m.id', [$courrierId]) as $m) {
            $media = [];
            foreach ((array) json_decode((string) $m['media_json'], true) as $x) {
                $id = (int) ($x['id'] ?? 0); if (!$id) { continue; }
                $row = rm_row($pdo, 'SELECT id, title, filename, media_type FROM media WHERE id=?', [$id]); // vue masquée en consultation
                if ($row) { $media[] = ['id' => $id, 'title' => (string) $row['title'], 'name' => (string) ($x['name'] ?? $row['title']), 'filename' => (string) $row['filename'], 'media_type' => (string) $row['media_type']]; }
            }
            $u = json_decode((string) $m['undo_json'], true);
            $prev = is_array($u) && is_array($u['courrier_prev'] ?? null) ? $u['courrier_prev'] : null;
            $mails[] = ['id' => (int) $m['id'], 'note_id' => (int) $m['note_id'], 'date' => (string) $m['mail_date'], 'time' => (string) $m['mail_time'], 'from' => trim((string) $m['from_name'] . ((string) $m['from_addr'] !== '' ? ' <' . $m['from_addr'] . '>' : '')),
                'subject' => (string) $m['subject'], 'text' => (string) $m['note_body'], 'media' => $media, 'relance_cancelled' => $prev ? (string) ($prev['relance_date'] ?? '') : '', 'created_by_mail' => is_array($u) && !empty($u['new_courrier_id'])];
        }
    }
    return ['courrier' => ['id' => (int) $c['id'], 'objet' => (string) $c['objet'], 'destinataire' => (string) $c['destinataire'], 'organisme' => (string) $c['organisme'], 'date_envoi' => (string) $c['date_envoi'],
        'statut' => (string) $c['statut'], 'relance_date' => (string) $c['relance_date'], 'recu_le' => (string) ($c['recu_le'] ?? '')], 'mails' => $mails];
}

/* ═════════ écritures ═════════ */

/** les fichiers envoyés (files[]) en liste */
function rm_files(): array
{
    $f = $_FILES['files'] ?? null; if (!$f) { return []; }
    $out = [];
    if (is_array($f['name'])) { foreach ($f['name'] as $i => $n) { $out[] = ['name' => (string) $n, 'tmp_name' => (string) $f['tmp_name'][$i], 'error' => (int) $f['error'][$i], 'size' => (int) $f['size'][$i]]; } }
    else { $out[] = ['name' => (string) $f['name'], 'tmp_name' => (string) $f['tmp_name'], 'error' => (int) $f['error'], 'size' => (int) $f['size']]; }
    return $out;
}

function rm_save(PDO $pdo, array $d, array $files): array
{
    require_once __DIR__ . '/lots.php'; // lot_store_upload : liste blanche + premiers octets, nom tiré au hasard
    if (count($files) > RM_MAX_FILES) { throw new LcndaBadInput(i18n_t('Trop de pièces jointes (40 au plus).')); }
    $subject = rm_txt($d['subject'] ?? '', 500);
    $fromName = rm_txt($d['from_name'] ?? '', 200); $fromAddr = strtolower(rm_txt($d['from_addr'] ?? '', 200));
    if ($fromAddr !== '' && !filter_var($fromAddr, FILTER_VALIDATE_EMAIL)) { $fromAddr = ''; }
    $to = rm_txt($d['to'] ?? '', 1000);
    $date = rm_txt($d['date'] ?? '', 10); if ($date !== '' && !rm_date_ok($date)) { throw new LcndaBadInput(i18n_t('Date du mail incorrecte.')); }
    $time = rm_txt($d['time'] ?? '', 5); if (!preg_match('/^\d{2}:\d{2}$/', $time)) { $time = ''; }
    $text = rm_txt($d['text'] ?? '', RM_MAX_TEXT, true);
    $messageId = rm_txt($d['message_id'] ?? '', 300);
    $origin = in_array($d['origin'] ?? '', ['eml', 'msg', 'texte'], true) ? (string) $d['origin'] : 'texte';
    $fileName = rm_txt($d['file_name'] ?? '', 200);
    $conf = !array_key_exists('confidential', $d) || !empty($d['confidential']); // 🔒 d'office
    if ($subject === '' && $text === '' && $fromName === '' && $fromAddr === '') { throw new LcndaBadInput(i18n_t('Ce mail est vide : rien à ranger.')); }
    $personId = safe_int($d['person_id'] ?? 0);
    if ($personId) {
        if (!person_exists($pdo, $personId)) { throw new LcndaBadInput(i18n_t('Personne introuvable : la fiche a peut-être été supprimée.')); }
        assert_person_unlocked($pdo, $personId);
    }
    $courrierId = safe_int($d['courrier_id'] ?? 0);
    $newC = is_array($d['new_courrier'] ?? null) ? $d['new_courrier'] : null;
    if ($courrierId && $newC) { $newC = null; }
    $undo = ['media' => [], 'sources' => [], 'source_links' => [], 'courrier_prev' => null, 'new_courrier_id' => 0, 'files' => []];
    $stored = [];
    rm_ensure($pdo);
    $pdo->beginTransaction();
    try {
        $pdo->prepare('INSERT INTO ' . RM_TABLE . '(person_id, from_name, from_addr, to_text, mail_date, mail_time, subject, message_id, origin, file_name) VALUES(?,?,?,?,?,?,?,?,?,?)')
            ->execute([$personId ?: null, $fromName, $fromAddr, $to, $date, $time, $subject, $messageId, $origin, $fileName]);
        $mailId = (int) $pdo->lastInsertId();
        // 📮 le courrier suivi : la réponse (statut, date de réponse = date du mail, relance annulée), ou une nouvelle demande
        if ($courrierId) {
            $c = rm_row($pdo, 'SELECT * FROM courriers WHERE id=?', [$courrierId]);
            if (!$c) { throw new LcndaBadInput(i18n_t('Courrier introuvable.')); }
            $undo['courrier_prev'] = ['statut' => (string) $c['statut'], 'recu_le' => (string) ($c['recu_le'] ?? ''), 'relance_date' => (string) $c['relance_date']];
            $day = $date !== '' ? $date : date_ici('Y-m-d');
            if (function_exists('etude_courrier_recu') && rm_has_col($pdo, 'courriers', 'recu_le')) { etude_courrier_recu($pdo, ['id' => $courrierId, 'recu_le' => $day]); }
            else {
                $pdo->prepare("UPDATE courriers SET statut='reponse_recue', relance_date='', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$courrierId]);
                log_change($pdo, 'courrier', $courrierId, 'update', 'Courrier : réponse reçue le ' . $day, $c, null);
            }
        } elseif ($newC) {
            $suivi = ($newC['suivi'] ?? 'attente') === 'fini' ? 'fini' : 'attente';
            $orga = rm_txt($newC['organisme'] ?? 'autre', 20);
            $saved = save_courrier($pdo, ['organisme' => $orga, 'destinataire' => rm_txt($newC['destinataire'] ?? '', 200) ?: ($fromName ?: $fromAddr ?: i18n_t('Expéditeur inconnu')),
                'objet' => rm_txt($newC['objet'] ?? '', 300) ?: ($subject ?: i18n_t('Mail reçu')), 'date_envoi' => $date ?: date_ici('Y-m-d'),
                'statut' => $suivi === 'fini' ? 'reponse_recue' : 'en_attente', 'relance_delai_jours' => max(0, min(365, safe_int($newC['relance_jours'] ?? 30))),
                'notes' => i18n_t('Commencée par un mail reçu de {who}.', ['who' => $fromName ?: $fromAddr ?: '?']), 'recu_le' => $suivi === 'fini' ? ($date ?: date_ici('Y-m-d')) : '']);
            $courrierId = (int) $saved['id'];
            $undo['new_courrier_id'] = $courrierId;
        }
        // 📝 le mail lui-même : une note (sur la fiche choisie, sinon « 📧 Mail reçu »)
        $head = [];
        if ($fromName !== '' || $fromAddr !== '') { $head[] = i18n_t('De') . ' : ' . trim($fromName . ($fromAddr !== '' ? ' <' . $fromAddr . '>' : '')); }
        if ($date !== '') { $head[] = i18n_t('Date') . ' : ' . $date . ($time !== '' ? ' ' . $time : ''); }
        if ($to !== '') { $head[] = i18n_t('À') . ' : ' . $to; }
        if ($subject !== '') { $head[] = i18n_t('Objet') . ' : ' . $subject; }
        $body = implode("\n", $head) . ($head ? "\n\n" : '') . ($text !== '' ? $text : i18n_t('(mail sans texte)'));
        $title = mb_substr('📧 ' . ($subject !== '' ? $subject : i18n_t('Mail reçu')), 0, 480);
        $pdo->prepare('INSERT INTO notes(entity_type, entity_id, title, body, created_at, updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)')
            ->execute([$personId ? 'person' : 'mail', $personId ?: $mailId, $title, $body]);
        $noteId = (int) $pdo->lastInsertId();
        // 📎 les pièces jointes cochées : des médias (mêmes contrôles que les traitements par lot)
        $atts = is_array($d['attachments'] ?? null) ? array_values($d['attachments']) : [];
        $media = [];
        foreach ($files as $i => $f) {
            $name = function_exists('lot_clean_name') ? lot_clean_name((string) $f['name']) : basename((string) $f['name']);
            if ($name === '') { $name = 'piece-jointe-' . ($i + 1); }
            $st = lot_store_upload($f, $name);
            $stored[] = $st['name']; $undo['files'][] = $st['name'];
            $t = preg_replace('/\.[^.]+$/', '', $name) ?: $name;
            $pdo->prepare('INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?,?,?,?)')->execute([mb_substr($t, 0, 300), $st['media_type'], $st['name'], $st['family'] === 'image' ? $st['name'] : '']);
            $mid = (int) $pdo->lastInsertId();
            if ($personId) { $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?, 'person', ?, ?)")->execute([$mid, $personId, microtime(true)]); }
            $meta = is_array($atts[$i] ?? null) ? $atts[$i] : [];
            $entry = ['id' => $mid, 'name' => $name, 'size' => (int) $f['size']];
            // 📜 en faire la source (de l'acte du courrier, sinon de la fiche)
            if (!empty($meta['source']) && $personId) {
                $eventId = safe_int($meta['event_id'] ?? 0);
                if ($eventId && !rm_row($pdo, 'SELECT 1 AS x FROM events WHERE id=?', [$eventId])) { $eventId = 0; }
                $who = $fromName ?: $fromAddr;
                $src = add_web_source($pdo, ['person_id' => $personId, 'title' => mb_substr(($subject !== '' ? preg_replace('/^\s*((re|tr|fw|fwd|aw|wg)\s*:\s*)+/i', '', $subject) : $t) . ($who !== '' ? ' — ' . $who : ''), 0, 300),
                    'source_type' => 'archive', 'entity_type' => $eventId ? 'event' : 'person', 'event_id' => $eventId, 'url' => '',
                    'note' => i18n_t('Reçu par mail le {d} : {f}', ['d' => $date !== '' ? $date : date_ici('Y-m-d'), 'f' => $name])]);
                $sid = (int) ($src['id'] ?? 0);
                if ($sid) {
                    $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?, 'source', ?, ?)")->execute([$mid, $sid, microtime(true)]);
                    if (empty($src['reused'])) { $undo['sources'][] = $sid; } else { $undo['source_links'][] = (int) ($src['link_id'] ?? 0); }
                    $entry['source_id'] = $sid;
                }
            }
            $media[] = $entry; $undo['media'][] = $mid;
            log_change($pdo, 'media', $mid, 'create', i18n_t('📧 Pièce jointe d’un mail rangée : « {t} »', ['t' => $name]));
        }
        // 🔒 confidentiel d'office : la visibilité commune (note et médias)
        if ($conf) {
            vis_set($pdo, ['kind' => 'note', 'id' => $noteId, 'confidential' => 1]);
            foreach ($undo['media'] as $mid) { vis_set($pdo, ['kind' => 'media', 'id' => $mid, 'confidential' => 1]); }
            foreach ($undo['sources'] as $sid) { vis_set($pdo, ['kind' => 'source', 'id' => $sid, 'confidential' => 1]); } // la source faite d'une pièce jointe suit le mail
        }
        $pdo->prepare('UPDATE ' . RM_TABLE . ' SET note_id=?, courrier_id=?, media_json=?, undo_json=? WHERE id=?')
            ->execute([$noteId, $courrierId ?: null, json_encode($media, JSON_UNESCAPED_UNICODE), json_encode($undo, JSON_UNESCAPED_UNICODE), $mailId]);
        log_change($pdo, 'note', $noteId, 'create', i18n_t('📧 Mail rangé : « {s} »', ['s' => $subject !== '' ? $subject : i18n_t('sans objet')]));
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) { $pdo->rollBack(); }
        foreach ($stored as $n) { @unlink(MEDIA_DIR . '/' . $n); }
        throw $e;
    }
    return ['id' => $mailId, 'note_id' => $noteId, 'courrier_id' => $courrierId, 'new_courrier' => (bool) $undo['new_courrier_id'], 'media' => $media, 'confidential' => $conf];
}

/** ↶ Annuler : tout revient comme avant (note, médias et leurs fichiers, sources, courrier, visibilité) */
function rm_undo(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    if (!rm_has_table($pdo)) { return ['already' => true]; }
    $m = rm_row($pdo, 'SELECT * FROM ' . RM_TABLE . ' WHERE id=?', [$id]);
    if (!$m) { return ['already' => true]; }
    $u = json_decode((string) $m['undo_json'], true); if (!is_array($u)) { $u = []; }
    $files = [];
    $keep = rm_used_since($pdo, $m, $u); // une pièce jointe qui a servi depuis (autre fiche, portrait, album, texte lu…) reste, avec sa source
    $pdo->beginTransaction();
    try {
        $vis = vis_has_table($pdo);
        foreach (array_map('intval', (array) ($u['source_links'] ?? [])) as $lid) { if ($lid) { $pdo->prepare('DELETE FROM source_links WHERE id=?')->execute([$lid]); } }
        foreach (array_map('intval', (array) ($u['sources'] ?? [])) as $sid) {
            if (!$sid || isset($keep['sources'][$sid])) { continue; }
            $pdo->prepare('DELETE FROM source_links WHERE source_record_id=?')->execute([$sid]);
            $pdo->prepare("DELETE FROM media_links WHERE entity_type='source' AND entity_id=?")->execute([$sid]);
            if (rm_row($pdo, "SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name='source_citations'", [])) { try { $pdo->prepare('DELETE FROM source_citations WHERE source_id=?')->execute([$sid]); } catch (Throwable $_) {} }
            $pdo->prepare('DELETE FROM sources WHERE id=?')->execute([$sid]);
            if ($vis) { $pdo->prepare("DELETE FROM " . VIS_TABLE . " WHERE entity_type='source' AND entity_id=?")->execute([$sid]); }
        }
        foreach (array_map('intval', (array) ($u['media'] ?? [])) as $mid) {
            if (!$mid || isset($keep['media'][$mid])) { continue; }
            $f = rm_row($pdo, 'SELECT filename FROM media WHERE id=?', [$mid]);
            if ($f) { $files[] = basename((string) $f['filename']); }
            $pdo->prepare('DELETE FROM media_links WHERE media_id=?')->execute([$mid]);
            $pdo->prepare("DELETE FROM label_links WHERE entity_type='media' AND entity_id=?")->execute([$mid]);
            $pdo->prepare('DELETE FROM media WHERE id=?')->execute([$mid]);
            if ($vis) { $pdo->prepare("DELETE FROM " . VIS_TABLE . " WHERE entity_type='media' AND entity_id=?")->execute([$mid]); }
        }
        $noteId = (int) $m['note_id']; $note = null;
        if ($noteId) {
            $note = rm_row($pdo, 'SELECT * FROM notes WHERE id=?', [$noteId]);
            if ($note) { // gardée dans le journal, dans la forme que « Restaurer » sait remettre (restore_deleted_note)
                $l = $pdo->prepare("SELECT * FROM label_links WHERE entity_type='note' AND entity_id=?"); $l->execute([$noteId]);
                $note = ['_restore_kind' => 'note_delete', 'note' => $note, 'label_links' => $l->fetchAll(PDO::FETCH_ASSOC)];
                if ($vis) { $l = $pdo->prepare('SELECT * FROM ' . VIS_TABLE . " WHERE entity_type='note' AND entity_id=?"); $l->execute([$noteId]); $note['visibility'] = $l->fetchAll(PDO::FETCH_ASSOC); }
            }
            $pdo->prepare("DELETE FROM label_links WHERE entity_type='note' AND entity_id=?")->execute([$noteId]);
            $pdo->prepare('DELETE FROM notes WHERE id=?')->execute([$noteId]);
            if ($vis) { $pdo->prepare("DELETE FROM " . VIS_TABLE . " WHERE entity_type='note' AND entity_id=?")->execute([$noteId]); }
        }
        $cid = (int) $m['courrier_id'];
        if (!empty($u['new_courrier_id'])) {
            if (rm_row($pdo, 'SELECT 1 AS x FROM courriers WHERE id=?', [(int) $u['new_courrier_id']])) { delete_courrier($pdo, ['id' => (int) $u['new_courrier_id']]); }
        } elseif ($cid && is_array($u['courrier_prev'] ?? null)) {
            $p = $u['courrier_prev'];
            $st = in_array($p['statut'] ?? '', ['envoye', 'en_attente', 'reponse_recue'], true) ? $p['statut'] : 'en_attente';
            $set = 'statut=?, relance_date=?, updated_at=CURRENT_TIMESTAMP'; $args = [$st, rm_txt($p['relance_date'] ?? '', 10)];
            if (rm_has_col($pdo, 'courriers', 'recu_le')) { $set .= ', recu_le=?'; $args[] = rm_date_ok((string) ($p['recu_le'] ?? '')) ? (string) $p['recu_le'] : ''; }
            $args[] = $cid;
            $pdo->prepare("UPDATE courriers SET $set WHERE id=?")->execute($args);
            log_change($pdo, 'courrier', $cid, 'update', i18n_t('↶ Mail retiré : le courrier revient comme avant'), null, $p);
        }
        $pdo->prepare('DELETE FROM ' . RM_TABLE . ' WHERE id=?')->execute([$id]);
        log_change($pdo, 'note', $noteId, 'delete', i18n_t('↶ Mail rangé annulé : « {s} »', ['s' => (string) $m['subject'] ?: i18n_t('sans objet')]), $note);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) { $pdo->rollBack(); }
        throw $e;
    }
    if (function_exists('vis_masked')) { vis_masked($pdo, true); }
    if (function_exists('vis_marker_write')) { vis_marker_write($pdo); }
    foreach ($files as $f) { if ($f !== '' && !rm_row($pdo, 'SELECT 1 AS x FROM media WHERE filename=?', [$f])) { @unlink(MEDIA_DIR . '/' . $f); } }
    return ['ok' => true, 'id' => $id, 'kept' => count($keep['media'])];
}

/** ce qui est né du mail et qui a servi depuis : {media: {n° => true}, sources: {n° => true}} */
function rm_used_since(PDO $pdo, array $m, array $u): array
{
    require_once __DIR__ . '/media_sert_ailleurs.php';
    $media = array_values(array_filter(array_map('intval', (array) ($u['media'] ?? [])))); $own = [];
    foreach (json_decode((string) $m['media_json'], true) ?: [] as $e) { $own[(int) ($e['id'] ?? 0)] = (int) ($e['source_id'] ?? 0); }
    $keep = ['media' => media_sert_ailleurs($pdo, $media, ['media_links', RM_TABLE, VIS_TABLE]), 'sources' => []];
    foreach ($media as $mid) {
        if (rm_row($pdo, "SELECT 1 AS x FROM media_links WHERE media_id=? AND NOT (entity_type='person' AND entity_id=?) AND NOT (entity_type='source' AND entity_id=?)", [$mid, (int) $m['person_id'], $own[$mid] ?? 0])
            || rm_row($pdo, "SELECT 1 AS x FROM media WHERE id=? AND TRIM(COALESCE(transcription,'')||COALESCE(description,''))<>''", [$mid])) { $keep['media'][$mid] = true; }
    }
    foreach (array_filter(array_map('intval', (array) ($u['sources'] ?? []))) as $sid) {
        $n = rm_row($pdo, 'SELECT COUNT(*) AS n FROM source_links WHERE source_record_id=?', [$sid]);
        if ((int) ($n['n'] ?? 0) > 1 || array_filter(array_keys($keep['media']), static fn($x) => ($own[$x] ?? 0) === $sid)) { $keep['sources'][$sid] = true; }
    }
    return $keep;
}

function rm_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite) {
            if ($action === 'rm_courriers') { json_response(['ok' => true] + rm_courriers($pdo, (string) ($_GET['message_id'] ?? ''))); }
            if ($action === 'rm_thread') { json_response(['ok' => true] + rm_thread($pdo, safe_int($_GET['courrier_id'] ?? 0))); }
            if ($action === 'rm_counts') { json_response(['ok' => true, 'counts' => (object) rm_counts($pdo)]); }
            json_response(['error' => 'Cette action s’envoie en POST.'], 405);
        }
        if ($action === 'rm_write') {
            $op = scalar_text($payload['op'] ?? '', 'op');
            if ($op === 'save') {
                $data = $payload['data'] ?? [];
                if (is_string($data)) { $data = json_decode($data, true); }
                if (!is_array($data)) { throw new LcndaBadInput(i18n_t('Données du mail illisibles.')); }
                json_response(['ok' => true] + rm_save($pdo, $data, rm_files()));
            }
            if ($op === 'undo') { json_response(['ok' => true] + rm_undo($pdo, $payload)); }
            throw new LcndaBadInput('Opération inconnue.');
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 422);
    }
}
