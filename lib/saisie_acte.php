<?php
declare(strict_types=1);
/**
 * 🧾 « Saisir depuis l'acte » (maquette approuvée « Un acte, une source : tous les faits qu'on y lit », partie E) et la suite :
 *  - une grille : les gens de l'acte (époux, parents, témoins, foyer recensé ; « ＋ une personne ») × ce qu'on lit d'habitude
 *    sur un acte (Profession, Domicile, Âge, Signature, Naissance — lieu et date estimée —, Note libre). Un seul enregistrement :
 *    chaque fait est créé (ou, s'il existe déjà, cité), toujours avec la même citation (même source, même page, même référence
 *    détaillée) ; un domicile commun à plusieurs personnes devient un seul événement partagé (event_participants) ; un seul
 *    « ↶ Annuler » pour tout le lot (reçu d'import + les modifications notées à part) ;
 *  - 🖼 l'image de l'acte d'une citation (source_links.citation_json.media_id, gardée par store_citation) : choix et vignettes ;
 *  - « ↪ Transformer en recensement du foyer » : un événement Recensement individuel (ou de couple) devient un recensement
 *    🏠 avec son foyer, ses citations et ses médias ; « 👥 Partager avec… » : un domicile devient un événement partagé, et le
 *    même domicile déjà saisi sur la fiche d'un proche y est réuni (ses citations suivent). Chacun avec « ↶ Annuler ».
 *
 *  GET  api.php?action=sacte_get&op=grid&(link_id|event_id|census_id)=…   la grille
 *  GET  api.php?action=sacte_get&op=media&link_id=&source_id=&event_id=&census_id=   les images proposées pour une citation
 *  GET  api.php?action=sacte_get&op=share&event_id=…                         « 👥 Partager avec… » : le foyer et les mêmes domiciles
 *  POST api.php?action=sacte_post {op: save | undo | census_from_event | resi_share | undo_log | media_drop}
 *  🖼 « ⤒ Envoyer un fichier » (image de l'acte) : upload.php avec source_id (mêmes vérifications : CSRF, consultation, invité,
 *  formats et tailles) ; « ↶ Annuler » : media_drop supprime le média seulement s'il vient de cet envoi et n'est relié à rien d'autre.
 * Mode consultation et appareil invité : les écritures sont refusées avant d'arriver ici (kiosk_guard, lib/reseau_local.php) ;
 * le jeton CSRF est vérifié par api.php ; chaque fiche touchée passe par assert_person_unlocked / assert_event_unlocked.
 * Écran : assets/js/app-saisie-acte.js. Essai : tests/test-sources-partagees-e.js.
 */

require_once __DIR__ . '/sources_partagees.php';
require_once __DIR__ . '/evenements_partages.php';
require_once __DIR__ . '/recensements_foyer.php';

const SACTE_ACT_TAGS = ['MARR', 'MARB', 'MARC', 'MARL', 'MARS', 'ENGA', 'BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM', 'CENS'];
const SACTE_EVENT_ROLES = ['witness' => 'témoin', 'declarant' => 'déclarant', 'godfather' => 'parrain', 'godmother' => 'marraine'];
const SACTE_MAX_ROWS = 40;

function sacte_get(PDO $pdo, array $q): array
{
    $op = (string) ($q['op'] ?? 'grid');
    return match ($op) {
        'grid' => sacte_grid($pdo, $q),
        'media' => sacte_media_options($pdo, $q),
        'share' => sacte_share_suggest($pdo, safe_int($q['event_id'] ?? 0)),
        default => throw new LcndaBadInput('Action inconnue'),
    };
}

function sacte_post(PDO $pdo, array $d): array
{
    $op = (string) ($d['op'] ?? '');
    return match ($op) {
        'save' => sacte_save($pdo, $d),
        'undo' => sacte_undo($pdo, $d),
        'census_from_event' => sacte_census_from_event($pdo, safe_int($d['event_id'] ?? 0)),
        'resi_share' => sacte_resi_share($pdo, $d),
        'undo_log' => sacte_undo_log($pdo, safe_int($d['undo_id'] ?? 0)),
        'media_drop' => sacte_media_drop($pdo, safe_int($d['media_id'] ?? 0), safe_int($d['source_id'] ?? 0)),
        default => throw new LcndaBadInput('Action inconnue'),
    };
}

function sacte_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

function sacte_fold(string $s): string
{
    $s = mb_strtolower(trim((string) preg_replace('/\s+/u', ' ', $s)));
    $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', $t !== false && $t !== '' ? $t : $s));
}

function sacte_txt(mixed $v, int $max = 300): string
{
    return mb_substr(trim(safe_text(is_scalar($v) ? (string) $v : '')), 0, $max);
}

function sacte_person(PDO $pdo, int $pid): ?array
{
    $s = $pdo->prepare('SELECT id, first_name, last_name, gender, occupation, living_status, COALESCE(is_private,0) AS is_private, COALESCE(is_locked,0) AS is_locked FROM persons WHERE id=?');
    $s->execute([$pid]);
    return $s->fetch(PDO::FETCH_ASSOC) ?: null;
}

// ─── 1. le contexte : l'acte, sa citation, ses gens ─────────────────────────────────────────

/** l'acte (un événement, un recensement, une fiche ou un couple) et la citation qui sert de modèle (null : à choisir) */
function sacte_context(PDO $pdo, array $q): array
{
    $link = null; $event = null; $census = null; $person = 0; $family = 0;
    if ($lid = safe_int($q['link_id'] ?? 0)) {
        $link = spart_link($pdo, $lid);
        $t = (string) $link['entity_type']; $id = (int) $link['entity_id'];
        if ($t === 'event') { $event = spart_event($pdo, $id); }
        elseif ($t === 'census') { $census = rcf_record($pdo, $id); }
        elseif ($t === 'family') { $family = $id; }
        else { $person = $id; }
    } elseif ($eid = safe_int($q['event_id'] ?? 0)) {
        $event = spart_event($pdo, $eid);
        if (!$event) { throw new RuntimeException('Événement introuvable : il a peut-être été supprimé.'); }
        $s = $pdo->prepare("SELECT id FROM source_links WHERE entity_type='event' AND entity_id=? ORDER BY id LIMIT 1"); $s->execute([$eid]);
        if ($l = (int) $s->fetchColumn()) { $link = spart_link($pdo, $l); }
    } elseif ($cid = safe_int($q['census_id'] ?? 0)) {
        $census = rcf_record($pdo, $cid);
        $s = $pdo->prepare("SELECT id FROM source_links WHERE entity_type='census' AND entity_id=? ORDER BY id LIMIT 1"); $s->execute([$cid]);
        if ($l = (int) $s->fetchColumn()) { $link = spart_link($pdo, $l); }
    } elseif (!empty($q['tx'])) {
        return sacte_tx_context($pdo, $q);
    } else {
        throw new LcndaBadInput('Choisis l’acte (une citation, un événement ou un recensement).');
    }
    if ($event) {
        $act = ['kind' => 'event', 'id' => (int) $event['id'], 'tag' => (string) $event['gedcom_tag'], 'label' => (string) $event['type_label'], 'date' => (string) $event['date_text'],
            'year' => $event['year'] !== null ? (int) $event['year'] : null, 'place_id' => $event['place_id'] !== null ? (int) $event['place_id'] : null, 'place' => (string) ($event['place_name'] ?? '')];
    } elseif ($census) {
        $act = ['kind' => 'census', 'id' => (int) $census['id'], 'tag' => 'CENS', 'label' => 'Recensement', 'date' => (string) ($census['date_text'] ?: $census['year']),
            'year' => (int) $census['year'], 'place_id' => $census['place_id'] !== null ? (int) $census['place_id'] : null, 'place' => (string) ($census['place_name'] ?? ''), 'address' => (string) ($census['address'] ?? '')];
    } elseif ($family) {
        $act = ['kind' => 'family', 'id' => $family, 'tag' => '', 'label' => 'Couple', 'date' => '', 'year' => null, 'place_id' => null, 'place' => ''];
    } else {
        $act = ['kind' => 'person', 'id' => $person, 'tag' => '', 'label' => 'Fiche', 'date' => '', 'year' => null, 'place_id' => null, 'place' => ''];
    }
    return ['link' => $link, 'event' => $event, 'census' => $census, 'act' => $act];
}

/**
 * 📜 depuis l'Atelier de transcription (tx=1, transcription_id ou media_id) : l'acte se retrouve par l'image transcrite —
 * une citation dont c'est l'image de l'acte (citation_json.media_id), sinon l'événement ou le recensement qui a cette image,
 * sinon la source qui l'a (la grille cite alors cette source sur chaque fait, sans acte), sinon rien : la source est demandée.
 * Les personnes reliées dans la transcription sont ajoutées aux gens de l'acte.
 */
function sacte_tx_context(PDO $pdo, array $q): array
{
    $tx = ['id' => 0, 'title' => '', 'media_id' => safe_int($q['media_id'] ?? 0), 'date' => sacte_txt($q['date_text'] ?? '', 120), 'place' => sacte_txt($q['place'] ?? '', 160), 'people' => []];
    if ($tid = safe_int($q['transcription_id'] ?? 0)) {
        require_once __DIR__ . '/transcriptions.php';
        act_transcriptions_ensure($pdo);
        $s = $pdo->prepare('SELECT id, title, media_id, date_text, place, data_json FROM act_transcriptions WHERE id=?'); $s->execute([$tid]);
        $r = $s->fetch(PDO::FETCH_ASSOC);
        if (!$r) { throw new RuntimeException('Transcription introuvable.'); }
        $data = json_decode((string) $r['data_json'], true) ?: [];
        $tx = ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'media_id' => (int) $r['media_id'], 'date' => (string) $r['date_text'], 'place' => (string) $r['place'], 'people' => []];
        foreach (array_slice(is_array($data['people'] ?? null) ? $data['people'] : [], 0, SACTE_MAX_ROWS) as $p) {
            if (is_array($p) && ($pid = safe_int($p['person_id'] ?? 0)) && person_exists($pdo, $pid)) { $tx['people'][$pid] ??= sacte_txt($p['role'] ?? '', 60); }
        }
    }
    if ($tx['media_id'] && !record_exists($pdo, 'media', $tx['media_id'])) { $tx['media_id'] = 0; }
    $mid = $tx['media_id']; $ctx = null; $sourceId = 0;
    if ($mid) {
        if (srcm_has_col($pdo, 'source_links', 'citation_json')) {
            $s = $pdo->prepare("SELECT id FROM source_links WHERE json_valid(citation_json) AND CAST(json_extract(citation_json,'$.media_id') AS INTEGER)=? AND entity_type IN ('event','census') ORDER BY id LIMIT 1");
            $s->execute([$mid]);
            if ($l = (int) $s->fetchColumn()) { $ctx = sacte_context($pdo, ['link_id' => $l]); }
        }
        foreach (['event' => 'event_id', 'census' => 'census_id'] as $type => $key) {
            if ($ctx) { break; }
            $s = $pdo->prepare('SELECT entity_id FROM media_links WHERE media_id=? AND entity_type=? ORDER BY position, id LIMIT 1'); $s->execute([$mid, $type]);
            if ($id = (int) $s->fetchColumn()) { try { $ctx = sacte_context($pdo, [$key => $id]); } catch (Throwable) { $ctx = null; } }
        }
        if (!$ctx) {
            $s = $pdo->prepare("SELECT ml.entity_id FROM media_links ml JOIN sources s ON s.id=ml.entity_id WHERE ml.media_id=? AND ml.entity_type='source' ORDER BY ml.position, ml.id LIMIT 1"); $s->execute([$mid]);
            $sourceId = (int) $s->fetchColumn();
        }
    }
    if (!$ctx) {
        $year = preg_match('/(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)/', $tx['date'], $m) ? (int) $m[1] : null;
        $ctx = ['link' => null, 'event' => null, 'census' => null,
            'act' => ['kind' => 'free', 'id' => 0, 'tag' => '', 'label' => 'Transcription', 'date' => $tx['date'], 'year' => $year, 'place_id' => null, 'place' => $tx['place']]];
        if ($sourceId) {
            $s = $pdo->prepare('SELECT id, title FROM sources WHERE id=?'); $s->execute([$sourceId]);
            $src = $s->fetch(PDO::FETCH_ASSOC);
            // la citation de chaque fait : cette source, et l'image transcrite comme image de l'acte
            $ctx['link'] = ['id' => 0, 'entity_type' => 'free', 'entity_id' => 0, 'source_record_id' => (int) $src['id'], 'title' => (string) $src['title'], 'page' => '', 'quality' => '', 'note' => '',
                'citation_json' => json_encode(['media_id' => $mid])];
        }
    }
    $ctx['tx'] = $tx;
    return $ctx;
}

/**
 * Les gens de l'acte : person_id → [role, role_label, of, sign (où se note sa signature), member (son relevé au recensement)].
 * Un mariage : les époux, leurs parents, les témoins ; une naissance : l'enfant et ses parents ; un décès : la personne et
 * son conjoint ; un recensement : les membres reliés à une fiche ; et toujours les participants d'un événement partagé.
 */
function sacte_people(PDO $pdo, array $ctx): array
{
    $act = $ctx['act']; $e = $ctx['event'];
    $out = [];
    $nameOf = static function (int $pid) use ($pdo): string { $p = sacte_person($pdo, $pid); return $p ? evp_name($p) : ''; };
    $add = static function (int $pid, string $role, string $label, string $of = '', ?array $sign = null, ?array $member = null) use (&$out): void {
        if ($pid && !isset($out[$pid])) { $out[$pid] = ['role' => $role, 'role_label' => $label, 'of' => $of, 'sign' => $sign, 'member' => $member]; }
    };
    $hasSigned = srcm_has_col($pdo, 'events', 'signed1');
    if ($e) {
        $tag = (string) $e['gedcom_tag'];
        if ($e['family_id']) {
            $f = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $f->execute([(int) $e['family_id']]); [$a, $b] = $f->fetch(PDO::FETCH_NUM) ?: [0, 0];
            foreach ([[(int) $a, 'signed1'], [(int) $b, 'signed2']] as [$x, $col]) { if ($x) { $add($x, 'spouse', 'époux', '', $hasSigned ? ['events', (int) $e['id'], $col] : null); } }
            if (in_array($tag, SPART_MARRIAGE_TAGS, true)) {
                foreach ([(int) $a, (int) $b] as $x) { if (!$x) { continue; } $n = $nameOf($x); foreach (child_parent_ids($pdo, $x) as $par) { $add($par, 'parent', 'parent', $n); } }
            }
        } elseif ($e['person_id']) {
            $pid = (int) $e['person_id'];
            $label = in_array($tag, ['DEAT', 'BURI', 'CREM'], true) ? 'défunt' : (in_array($tag, SPART_BIRTH_TAGS, true) ? 'enfant' : 'principal');
            $add($pid, 'principal', $label, '', $hasSigned && !in_array($tag, SPART_BIRTH_TAGS, true) ? ['events', (int) $e['id'], 'signed1'] : null);
            $n = $nameOf($pid);
            if (in_array($tag, SPART_BIRTH_TAGS, true)) { foreach (child_parent_ids($pdo, $pid) as $par) { $add($par, 'parent', 'parent', $n); } }
            if (in_array($tag, ['DEAT', 'BURI', 'CREM'], true)) {
                $s = $pdo->prepare('SELECT CASE WHEN partner1_id=? THEN partner2_id ELSE partner1_id END FROM families WHERE (partner1_id=? OR partner2_id=?) ORDER BY id');
                $s->execute([$pid, $pid, $pid]);
                foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $x) { if ($x) { $add((int) $x, 'spouse', 'conjoint', $n); } }
            }
        }
        foreach (evp_participants_of($pdo, [(int) $e['id']])[(int) $e['id']] ?? [] as $p) { $add((int) $p['person_id'], 'participant', (string) $p['role_label']); }
        if (srcm_table_exists($pdo, 'event_witnesses')) {
            $ws = srcm_has_col($pdo, 'event_witnesses', 'signed');
            $w = $pdo->prepare('SELECT id, person_id, note FROM event_witnesses WHERE event_id=? ORDER BY position, id'); $w->execute([(int) $e['id']]);
            foreach ($w->fetchAll(PDO::FETCH_ASSOC) as $r) { $add((int) $r['person_id'], 'witness', trim((string) $r['note']) !== '' ? trim((string) $r['note']) : 'témoin', '', $ws ? ['event_witnesses', (int) $r['id'], 'signed'] : null); }
        }
    } elseif ($act['kind'] === 'census') {
        foreach (rcf_members($pdo, (int) $act['id']) as $m) {
            if ($m['person_id']) { $add((int) $m['person_id'], 'member', $m['role_label'] !== '' ? $m['role_label'] : $m['household_position'], '', null, $m); }
        }
    } elseif ($act['kind'] === 'family') {
        $f = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $f->execute([(int) $act['id']]);
        foreach ($f->fetch(PDO::FETCH_NUM) ?: [] as $x) { if ($x) { $add((int) $x, 'spouse', 'époux'); } }
    } elseif ($act['kind'] !== 'free' && $act['id']) {
        $add((int) $act['id'], 'principal', 'principal');
    }
    // 📜 les personnes reliées dans la transcription
    foreach ($ctx['tx']['people'] ?? [] as $pid => $role) { $add((int) $pid, 'participant', (string) $role); }
    return array_slice($out, 0, SACTE_MAX_ROWS, true);
}

/** sorte de fait d'un événement existant (job, residence, age, signature) d'après sa balise et son libellé */
function sacte_kind_of(string $tag, string $label, string $slug = ''): string
{
    $l = sacte_fold($label);
    return match (true) {
        $tag === 'OCCU' => 'job',
        $tag === 'RESI' => 'residence',
        $tag === 'FACT' && ($slug === 'age-acte' || $l === 'age') => 'age',
        $tag === 'FACT' && ($slug === 'signature-acte' || $l === 'signature') => 'signature',
        default => '',
    };
}

/** les faits déjà là, autour de l'année de l'acte (un an de plus ou de moins), et la naissance */
function sacte_existing(PDO $pdo, int $pid, ?int $year, string $date, int $srcId): array
{
    $s = $pdo->prepare("SELECT e.id, e.date_text, e.year, e.description, e.title, t.gedcom_tag, t.label, t.slug, pl.name AS place,
            EXISTS(SELECT 1 FROM source_links x WHERE x.entity_type='event' AND x.entity_id=e.id AND x.source_record_id=?) AS cited
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE (e.person_id=?" . evp_or_participant($pdo, $pid) . ") AND t.gedcom_tag IN ('OCCU','RESI','FACT','BIRT','CHR','BAPM') ORDER BY e.year IS NULL, e.year, e.id");
    $s->execute([$srcId, $pid]);
    $out = ['birth' => null];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $tag = (string) $r['gedcom_tag'];
        if (in_array($tag, SPART_BIRTH_TAGS, true)) {
            if (!$out['birth'] || ($tag === 'BIRT' && $out['birth']['tag'] !== 'BIRT')) { $out['birth'] = ['event_id' => (int) $r['id'], 'tag' => $tag, 'date' => (string) $r['date_text'], 'year' => $r['year'] !== null ? (int) $r['year'] : null, 'place' => (string) ($r['place'] ?? ''), 'cited' => (bool) $r['cited']]; }
            continue;
        }
        $k = sacte_kind_of($tag, (string) $r['label'], (string) ($r['slug'] ?? ''));
        if ($k === '' || isset($out[$k])) { continue; }
        $near = $year !== null ? ($r['year'] !== null && abs((int) $r['year'] - $year) <= 1) : ($date !== '' && trim((string) $r['date_text']) === $date);
        if (!$near) { continue; }
        $value = $k === 'residence' ? trim((string) ($r['place'] ?: $r['description'] ?: $r['title'])) : trim((string) ($r['description'] ?: $r['title']));
        $out[$k] = ['event_id' => (int) $r['id'], 'value' => $value, 'date' => (string) $r['date_text'], 'cited' => (bool) $r['cited']];
    }
    return $out;
}

function sacte_signed_now(PDO $pdo, ?array $sign): ?int
{
    if (!$sign) { return null; }
    [$table, $id, $col] = $sign;
    if (!in_array($table, ['events', 'event_witnesses'], true) || !in_array($col, ['signed1', 'signed2', 'signed'], true)) { return null; }
    $s = $pdo->prepare("SELECT {$col} FROM {$table} WHERE id=?"); $s->execute([$id]);
    $v = $s->fetchColumn();
    return $v === false || $v === null ? null : (int) $v;
}

/** 🧾 la grille : les gens de l'acte et ce qu'on sait déjà de chacun */
function sacte_grid(PDO $pdo, array $q): array
{
    $ctx = sacte_context($pdo, $q);
    $act = $ctx['act']; $link = $ctx['link'];
    $srcId = $link ? (int) $link['source_record_id'] : 0;
    $kiosk = sacte_kiosk();
    $birth = $pdo->prepare("SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year IS NOT NULL ORDER BY CASE t.gedcom_tag WHEN 'BIRT' THEN 0 ELSE 1 END LIMIT 1");
    $rows = [];
    foreach (sacte_people($pdo, $ctx) as $pid => $info) {
        $p = sacte_person($pdo, (int) $pid);
        if (!$p || ($kiosk && (int) $p['is_private'] === 1)) { continue; } // 🔒 une fiche confidentielle ne paraît pas en consultation
        $ex = sacte_existing($pdo, (int) $pid, $act['year'], (string) $act['date'], $srcId);
        $birth->execute([$pid]); $by = $birth->fetchColumn();
        $age = ($act['year'] && $by) ? $act['year'] - (int) $by : null;
        $m = $info['member'];
        $rows[] = ['person_id' => (int) $pid, 'name' => evp_name($p), 'gender' => (string) $p['gender'], 'role' => $info['role'], 'role_label' => $info['role_label'], 'of' => $info['of'],
            'locked' => (int) $p['is_locked'] === 1, 'living' => ($p['living_status'] ?? '') === 'living',
            'existing' => array_filter(['job' => $ex['job'] ?? null, 'residence' => $ex['residence'] ?? null, 'age' => $ex['age'] ?? null, 'signature' => $ex['signature'] ?? null]),
            'birth' => $ex['birth'], 'signed' => sacte_signed_now($pdo, $info['sign']), 'can_sign_flag' => $info['sign'] !== null,
            'hint' => ['job' => trim((string) ($m['occupation'] ?? '')) ?: trim((string) $p['occupation']), 'age' => trim((string) ($m['age_text'] ?? '')) ?: ($age !== null && $age >= 0 && $age < 130 ? $age . ' ans' : ''),
                'residence' => $act['kind'] === 'census' ? trim(implode(', ', array_filter([(string) ($act['address'] ?? ''), (string) $act['place']]))) : ''],
            'prefill' => ['job' => trim((string) ($m['occupation'] ?? '')), 'age' => trim((string) ($m['age_text'] ?? ''))]];
    }
    $source = null;
    if ($link) {
        $c = json_decode((string) ($link['citation_json'] ?? ''), true);
        $source = ['link_id' => (int) $link['id'], 'source_id' => $srcId, 'title' => (string) $link['title'], 'page' => (string) $link['page'], 'reference' => is_array($c) ? citation_reference($c) : ''];
    }
    $tx = isset($ctx['tx']) ? ['id' => (int) $ctx['tx']['id'], 'title' => (string) $ctx['tx']['title'], 'media_id' => (int) $ctx['tx']['media_id']] : null;
    return ['act' => $act, 'source' => $source, 'people' => $rows, 'roles' => $act['kind'] === 'census' ? evp_roles() : ($act['kind'] === 'free' ? new stdClass() : SACTE_EVENT_ROLES), 'read_only' => $kiosk] + ($tx ? ['tx' => $tx] : []);
}

// ─── 2. enregistrer la grille ────────────────────────────────────────────────────────────

/** une citation de plus, recopiée de la citation modèle (page, qualité, note, référence détaillée, image de l'acte) */
function sacte_cite(PDO $pdo, array $l, string $type, int $id, array &$count): void
{
    $hasJson = srcm_has_col($pdo, 'source_links', 'citation_json');
    $pdo->prepare('INSERT INTO source_links(entity_type,entity_id,source_record_id,page,quality,note' . ($hasJson ? ',citation_json' : '') . ') VALUES(?,?,?,?,?,?' . ($hasJson ? ',?' : '') . ')')
        ->execute(array_merge([$type, $id, (int) $l['source_record_id'], (string) ($l['page'] ?? ''), (string) ($l['quality'] ?? ''), (string) ($l['note'] ?? '')], $hasJson ? [(string) ($l['citation_json'] ?? '')] : []));
    $count['citations']++;
}

function sacte_is_cited(PDO $pdo, string $type, int $id, int $src): bool
{
    $s = $pdo->prepare('SELECT 1 FROM source_links WHERE entity_type=? AND entity_id=? AND source_record_id=? LIMIT 1'); $s->execute([$type, $id, $src]);
    return (bool) $s->fetchColumn();
}

/** le rôle de $other par rapport à $principal (domicile partagé) : époux, fils, fille, père, mère… sinon « autre » */
function sacte_relation_role(PDO $pdo, int $principal, int $other): string
{
    $g = (string) (sacte_person($pdo, $other)['gender'] ?? '');
    if (couple_family_id($pdo, $principal, $other)) { return 'spouse'; }
    if (in_array($principal, child_parent_ids($pdo, $other), true)) { return $g === 'female' ? 'daughter' : 'son'; }
    if (in_array($other, child_parent_ids($pdo, $principal), true)) { return $g === 'female' ? 'mother' : 'father'; }
    $a = child_parent_ids($pdo, $principal);
    if ($a && array_intersect($a, child_parent_ids($pdo, $other))) { return $g === 'female' ? 'sister' : 'brother'; }
    return 'other';
}

/**
 * ✓ Enregistrer la grille : tout est vérifié d'abord (fiches verrouillées, personnes disparues), puis écrit d'un coup dans la
 * transaction d'api.php. Renvoie les nombres et le jeton de « ↶ Annuler ».
 */
function sacte_save(PDO $pdo, array $d): array
{
    $ctx = sacte_context($pdo, is_array($d['act'] ?? null) ? $d['act'] : []);
    $act = $ctx['act'];
    $rowsIn = array_values(array_filter(is_array($d['rows'] ?? null) ? $d['rows'] : [], 'is_array'));
    if (!$rowsIn) { throw new LcndaBadInput('Remplis au moins une case.'); }
    if (count($rowsIn) > SACTE_MAX_ROWS) { throw new LcndaBadInput('Trop de personnes à la fois.'); }
    $people = sacte_people($pdo, $ctx);
    // la source de l'acte : sa citation, sinon celle qu'on choisit ici (créée sur l'acte lui-même)
    $newCite = null;
    if (!$ctx['link']) {
        $nc = is_array($d['citation'] ?? null) ? $d['citation'] : [];
        $sid = safe_int($nc['source_id'] ?? 0); $title = sacte_txt($nc['title'] ?? '', 500);
        if ($sid && !record_exists($pdo, 'sources', $sid)) { throw new RuntimeException('Source introuvable : elle a peut-être été supprimée ou fusionnée.'); }
        if (!$sid && $title === '') { throw new LcndaBadInput('Choisis d’abord la source de l’acte (ou donne son titre).'); }
        if (!in_array($act['kind'], ['event', 'census', 'free'], true)) { throw new LcndaBadInput('Choisis d’abord la source de l’acte.'); }
        $newCite = ['source_id' => $sid, 'title' => $title, 'page' => sacte_txt($nc['page'] ?? '', 500), 'note' => sacte_txt($nc['note'] ?? '', 5000)];
    }
    if ($act['kind'] === 'event') { assert_event_unlocked($pdo, (int) $act['id']); }
    if ($act['kind'] === 'census') { census_assert_unlocked($pdo, (int) $act['id']); }
    // les lignes, vérifiées
    $plan = [];
    foreach ($rowsIn as $i => $r) {
        $pid = safe_int($r['person_id'] ?? 0); $new = null;
        if (!$pid) {
            $n = is_array($r['new'] ?? null) ? $r['new'] : [];
            $first = sacte_txt($n['first_name'] ?? '', 120); $last = sacte_txt($n['last_name'] ?? '', 120);
            if ($first === '' && $last === '') { throw new LcndaBadInput('Indique au moins un prénom ou un nom pour la nouvelle personne.'); }
            $new = ['first_name' => $first, 'last_name' => $last, 'gender' => in_array($n['gender'] ?? '', ['male', 'female'], true) ? $n['gender'] : 'unknown'];
        } else {
            if (!person_exists($pdo, $pid)) { throw new RuntimeException('Personne introuvable : la fiche a peut-être été supprimée.'); }
        }
        $c = is_array($r['cells'] ?? null) ? $r['cells'] : [];
        $cells = ['job' => sacte_txt($c['job'] ?? ''), 'residence' => sacte_txt($c['residence'] ?? ''), 'age' => sacte_txt($c['age'] ?? '', 40),
            'signature' => in_array($c['signature'] ?? '', ['yes', 'no'], true) ? (string) $c['signature'] : '',
            'birth_place' => sacte_txt($c['birth_place'] ?? '', 200), 'birth_date' => sacte_txt($c['birth_date'] ?? '', 120), 'note' => sacte_txt($c['note'] ?? '', 4000)];
        if (preg_match('/^\d{1,3}$/', $cells['age'])) { $cells['age'] .= ' ans'; }
        $role = (string) ($r['role'] ?? '');
        $role = $act['kind'] === 'census' ? evp_clean_role($role) : (isset(SACTE_EVENT_ROLES[$role]) ? $role : 'other');
        if (!array_filter($cells) && (($pid && isset($people[$pid])) || $role === 'other')) { continue; } // rien à écrire pour elle
        if ($pid && (array_filter($cells) || !isset($people[$pid]))) { assert_person_unlocked($pdo, $pid); }
        $plan[$i] = ['pid' => $pid, 'new' => $new, 'cells' => $cells, 'role' => $role, 'in_act' => $pid && isset($people[$pid])];
    }
    if (!$plan) { throw new LcndaBadInput('Remplis au moins une case.'); }
    // domiciles partagés : [{rows: [index…]}] (même adresse, même foyer : un seul événement)
    $groups = [];
    foreach (is_array($d['shared'] ?? null) ? $d['shared'] : [] as $g) {
        $idx = array_values(array_unique(array_filter(array_map('intval', is_array($g['rows'] ?? null) ? $g['rows'] : []), static fn($i) => isset($plan[$i]) && $plan[$i]['cells']['residence'] !== '')));
        if (count($idx) >= 2) { $groups[] = $idx; }
    }

    $before = import_receipt_begin($pdo);
    $count = ['created' => 0, 'cited' => 0, 'updated' => 0, 'shared' => 0, 'people' => 0, 'citations' => 0, 'notes' => 0];
    $undo = ['updates' => [], 'occupations' => [], 'participants' => [], 'members' => []];
    $l = $ctx['link'];
    if ($newCite) {
        $sid = $newCite['source_id'];
        if (!$sid) {
            $pdo->prepare("INSERT INTO sources(source_type,title,author,agency,publication,url,text) VALUES('archive',?,'','','','','')")->execute([$newCite['title']]);
            $sid = (int) $pdo->lastInsertId();
        }
        if ($act['kind'] === 'free') {
            // 📜 depuis une transcription sans acte : pas de citation sur un acte, seulement sur chaque fait (avec l'image transcrite)
            $t = $pdo->prepare('SELECT title FROM sources WHERE id=?'); $t->execute([$sid]);
            $mid = (int) ($ctx['tx']['media_id'] ?? 0);
            $l = ['id' => 0, 'source_record_id' => $sid, 'title' => (string) $t->fetchColumn(), 'page' => $newCite['page'], 'quality' => '', 'note' => $newCite['note'], 'citation_json' => $mid ? json_encode(['media_id' => $mid]) : ''];
        } else {
            $pdo->prepare('INSERT INTO source_links(entity_type,entity_id,source_record_id,page,quality,note) VALUES(?,?,?,?,?,?)')->execute([$act['kind'], (int) $act['id'], $sid, $newCite['page'], '', $newCite['note']]);
            $l = spart_link($pdo, (int) $pdo->lastInsertId());
            $count['citations']++;
        }
    }
    $src = (int) $l['source_record_id'];
    $date = (string) $act['date']; $placeId = $act['place_id'];
    $update = static function (string $table, int $id, string $col, mixed $value) use ($pdo, &$undo, &$count): void {
        $s = $pdo->prepare("SELECT {$col} FROM {$table} WHERE id=?"); $s->execute([$id]); $old = $s->fetchColumn();
        if ($old === false || (string) $old === (string) $value) { return; }
        $pdo->prepare("UPDATE {$table} SET {$col}=? WHERE id=?")->execute([$value, $id]);
        $undo['updates'][] = [$table, $id, $col, $old, $value];
        $count['updated']++;
    };
    $cite = static function (int $eid) use ($pdo, $l, $src, &$count): void {
        if (sacte_is_cited($pdo, 'event', $eid, $src)) { return; }
        sacte_cite($pdo, $l, 'event', $eid, $count); $count['cited']++;
    };
    $create = static function (int $pid, string $kind, string $value, array $extra = []) use ($pdo, $l, $date, $placeId, &$count): int {
        $data = ['event_scope' => 'person', 'person_id' => $pid, 'event_type_id' => spart_type_id($pdo, $kind), 'date_text' => $date, 'fact_confidence' => 'unknown'];
        if ($kind === 'residence') { $data['place_name'] = $value; } else { $data['description'] = $value; if ($placeId) { $data['place_id'] = $placeId; } }
        $row = add_event($pdo, $extra + $data);
        $eid = (int) ($row['id'] ?? 0);
        if (!$eid) { return 0; }
        if ($kind === 'residence') { $pdo->prepare("UPDATE events SET description=? WHERE id=? AND COALESCE(description,'')=''")->execute([$value, $eid]); }
        sacte_cite($pdo, $l, 'event', $eid, $count); $count['created']++;
        return $eid;
    };
    $wpos = (int) ($act['kind'] === 'event' ? $pdo->query('SELECT COALESCE(MAX(position),0) FROM event_witnesses WHERE event_id=' . (int) $act['id'])->fetchColumn() : 0);
    // a. les nouvelles personnes, et celles qu'on ajoute à l'acte (témoin, membre du foyer)
    foreach ($plan as $i => &$p) {
        if ($p['new']) {
            $row = save_person($pdo, $p['new'] + ['living_status' => 'unknown']);
            $p['pid'] = (int) $row['id']; $count['people']++;
        }
        if ($p['in_act']) { continue; }
        if ($act['kind'] === 'event' && $p['role'] !== 'other') {
            $pdo->prepare('INSERT INTO event_witnesses(event_id, person_id, note, position) VALUES(?,?,?,?)')->execute([(int) $act['id'], $p['pid'], SACTE_EVENT_ROLES[$p['role']], ++$wpos]);
        } elseif ($act['kind'] === 'census') {
            census_ensure($pdo);
            $pp = sacte_person($pdo, $p['pid']) ?? [];
            $pdo->prepare('INSERT INTO census_members(census_id,person_id,first_name,display_name,age_text,occupation,household_position,role,is_primary) VALUES(?,?,?,?,?,?,?,?,0)')
                ->execute([(int) $act['id'], $p['pid'], (string) ($pp['first_name'] ?? ''), (string) ($pp['last_name'] ?? ''), $p['cells']['age'], $p['cells']['job'], evp_role_label($p['role'], (string) ($pp['gender'] ?? '')), $p['role']]);
            $undo['members'][] = (int) $pdo->lastInsertId();
        }
    }
    unset($p);
    // b. les domiciles partagés : un seul événement, cité une fois, les autres en participants
    $sharedRow = [];
    if ($groups) { evp_ensure($pdo); }
    foreach ($groups as $idx) {
        $first = $plan[$idx[0]]; $value = $first['cells']['residence'];
        $ex = sacte_existing($pdo, $first['pid'], $act['year'], $date, $src)['residence'] ?? null;
        if ($ex && sacte_fold($ex['value']) === sacte_fold($value)) { $eid = (int) $ex['event_id']; assert_event_unlocked($pdo, $eid); $cite($eid); }
        else { $eid = $create($first['pid'], 'residence', $value); }
        if (!$eid) { continue; }
        $have = $pdo->prepare('SELECT 1 FROM event_participants WHERE event_id=? AND person_id=?');
        $pos = (int) $pdo->query('SELECT COALESCE(MAX(position),0) FROM event_participants WHERE event_id=' . $eid)->fetchColumn();
        foreach ($idx as $k => $i) {
            $sharedRow[$i] = true;
            if ($k === 0) { continue; }
            $pid = $plan[$i]['pid'];
            $have->execute([$eid, $pid]);
            if ($have->fetchColumn() || $pid === $first['pid']) { continue; }
            $pdo->prepare('INSERT INTO event_participants(event_id,person_id,role,position) VALUES(?,?,?,?)')->execute([$eid, $pid, sacte_relation_role($pdo, $first['pid'], $pid), ++$pos]);
            $undo['participants'][] = (int) $pdo->lastInsertId();
            $count['shared']++;
        }
        evp_touch($pdo, $eid);
    }
    // c. chaque case
    $hasSigned = srcm_has_col($pdo, 'events', 'signed1');
    foreach ($plan as $i => $p) {
        $pid = $p['pid']; $c = $p['cells'];
        $ex = sacte_existing($pdo, $pid, $act['year'], $date, $src);
        foreach (['job', 'residence', 'age'] as $k) {
            if ($c[$k] === '' || ($k === 'residence' && isset($sharedRow[$i]))) { continue; }
            $e = $ex[$k] ?? null;
            if ($e && sacte_fold($e['value']) === sacte_fold($c[$k])) { assert_event_unlocked($pdo, (int) $e['event_id']); $cite((int) $e['event_id']); continue; }
            $create($pid, $k, $c[$k]);
            if ($k === 'job') {
                $o = $pdo->prepare('SELECT occupation FROM persons WHERE id=?'); $o->execute([$pid]); $old = (string) $o->fetchColumn();
                if (trim($old) === '' && !isset($undo['occupations'][$pid])) { $undo['occupations'][$pid] = [$old, $c['job']]; $pdo->prepare('UPDATE persons SET occupation=? WHERE id=?')->execute([$c['job'], $pid]); }
            }
        }
        if ($c['signature'] !== '') {
            $flag = $c['signature'] === 'yes' ? 1 : 0;
            $sign = isset($people[$pid]) ? $people[$pid]['sign'] : null;
            if (!$sign && $act['kind'] === 'event' && !$p['in_act'] && $p['role'] !== 'other' && srcm_has_col($pdo, 'event_witnesses', 'signed')) {
                $w = $pdo->prepare('SELECT id FROM event_witnesses WHERE event_id=? AND person_id=? ORDER BY id DESC LIMIT 1'); $w->execute([(int) $act['id'], $pid]);
                if ($wid = (int) $w->fetchColumn()) { $sign = ['event_witnesses', $wid, 'signed']; }
            }
            if ($sign && ($sign[0] !== 'events' || $hasSigned)) { $update($sign[0], (int) $sign[1], $sign[2], $flag); }
            else {
                $value = $flag ? 'a signé' : 'ne signe pas';
                $e = $ex['signature'] ?? null;
                if ($e && sacte_fold($e['value']) === sacte_fold($value)) { $cite((int) $e['event_id']); } else { $create($pid, 'signature', $value); }
            }
        }
        if ($c['birth_place'] !== '' || $c['birth_date'] !== '') {
            $bdate = $c['birth_date'];
            if ($bdate === '' && $act['year'] && preg_match('/^(\d{1,3})/', $c['age'], $m)) { $bdate = 'vers ' . ((int) $act['year'] - (int) $m[1]); }
            $b = $ex['birth'];
            if ($b) {
                assert_event_unlocked($pdo, (int) $b['event_id']);
                $cur = $pdo->prepare('SELECT date_text, place_id FROM events WHERE id=?'); $cur->execute([(int) $b['event_id']]); $row = $cur->fetch(PDO::FETCH_ASSOC);
                if (trim((string) $row['date_text']) === '' && $bdate !== '') { $update('events', (int) $b['event_id'], 'date_text', $bdate); [$y] = event_year_and_converted($bdate, '', 'gregorian'); $update('events', (int) $b['event_id'], 'year', $y); }
                if (!$row['place_id'] && $c['birth_place'] !== '' && ($pl = find_or_create_place($pdo, $c['birth_place']))) { $update('events', (int) $b['event_id'], 'place_id', $pl); }
                $cite((int) $b['event_id']);
            } else {
                $data = ['event_scope' => 'person', 'person_id' => $pid, 'event_type_id' => (int) sacte_birth_type($pdo), 'date_text' => $bdate, 'place_name' => $c['birth_place'], 'fact_confidence' => $c['birth_date'] !== '' ? 'unknown' : 'estimated',
                    'description' => $c['age'] !== '' ? $c['age'] . ' dans l’acte' : ''];
                $row = add_event($pdo, $data); $eid = (int) ($row['id'] ?? 0);
                if ($eid) { if ($data['description'] !== '') { $pdo->prepare("UPDATE events SET description=? WHERE id=? AND COALESCE(description,'')=''")->execute([$data['description'], $eid]); } sacte_cite($pdo, $l, 'event', $eid, $count); $count['created']++; }
            }
        }
        if ($c['note'] !== '') {
            $pdo->prepare("INSERT INTO notes(entity_type, entity_id, title, body, created_at, updated_at) VALUES('person', ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")->execute([$pid, mb_substr('Dans l’acte : ' . $l['title'], 0, 200), $c['note']]);
            sacte_cite($pdo, $l, 'note', (int) $pdo->lastInsertId(), $count); $count['notes']++;
        }
    }
    if (function_exists('gedimport_rebuild_search')) { gedimport_rebuild_search($pdo); }
    $label = mb_substr((string) $l['title'], 0, 80);
    $token = import_receipt_save($pdo, 'tree', $before, ['label' => $label, 'saisie_acte' => $undo]);
    log_change($pdo, 'source', $src, 'update', 'Saisie depuis l’acte « ' . $label . ' » : ' . ($count['created'] + $count['cited'] + $count['updated']) . ' fait(s)');
    return $count + ['undo' => $token, 'source_id' => $src];
}

/** le type « Naissance » (ou créé, comme l'import d'actes) */
function sacte_birth_type(PDO $pdo): int
{
    $s = $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' AND scope IN ('person','') ORDER BY is_custom, id LIMIT 1");
    if ($id = (int) $s->fetchColumn()) { return $id; }
    $pdo->exec("INSERT INTO event_types(scope,slug,label,gedcom_tag,icon,color,is_custom,is_active) VALUES('person','naissance-acte','Naissance','BIRT','diamond','#0066cc',1,1)");
    return (int) $pdo->lastInsertId();
}

/** ↶ Annuler la grille : les cases modifiées reviennent, les participants et membres ajoutés partent, puis le reçu d'import */
function sacte_undo(PDO $pdo, array $d): array
{
    $token = (string) ($d['token'] ?? '');
    $r = import_receipt_load($token, 'tree');
    $u = $r['saisie_acte'] ?? null;
    if (!is_array($u)) { throw new LcndaBadInput('Annulation impossible : ce n’est pas une saisie depuis un acte.'); }
    $ok = ['events' => ['date_text', 'year', 'place_id', 'signed1', 'signed2'], 'event_witnesses' => ['signed']];
    foreach (array_reverse((array) ($u['updates'] ?? [])) as [$table, $id, $col, $old, $new]) {
        if (!in_array($col, $ok[$table] ?? [], true)) { continue; }
        $pdo->prepare("UPDATE {$table} SET {$col}=? WHERE id=? AND {$col} IS ?")->execute([$old, (int) $id, $new]);
    }
    if (($u['participants'] ?? []) && evp_ready($pdo)) {
        $ids = implode(',', array_map('intval', $u['participants']));
        foreach ($pdo->query("SELECT DISTINCT event_id FROM event_participants WHERE id IN ($ids)")->fetchAll(PDO::FETCH_COLUMN) as $eid) { evp_touch($pdo, (int) $eid); }
        $pdo->exec("DELETE FROM event_participants WHERE id IN ($ids)");
    }
    if ($u['members'] ?? []) { $pdo->exec('DELETE FROM census_members WHERE id IN (' . implode(',', array_map('intval', $u['members'])) . ')'); }
    foreach ((array) ($u['occupations'] ?? []) as $pid => [$old, $set]) { $pdo->prepare('UPDATE persons SET occupation=? WHERE id=? AND occupation=?')->execute([(string) $old, (int) $pid, (string) $set]); }
    // un événement créé ici et devenu partagé depuis : ses participants ne bloquent pas
    $rg = $r['ranges']['events'] ?? null;
    if ($rg && evp_ready($pdo)) { $pdo->exec('DELETE FROM event_participants WHERE event_id > ' . (int) $rg[0] . ' AND event_id <= ' . (int) $rg[1]); }
    $res = import_undo($pdo, ['token' => $token]);
    return ['removed' => (int) ($res['removed'] ?? 0) + count($u['updates'] ?? [])];
}

// ─── 3. 🖼 l'image de l'acte d'une citation ─────────────────────────────────────────────────

/** la vignette d'un média (chemin sous media/), '' sinon */
function sacte_thumb(array $m): string
{
    $type = (string) ($m['media_type'] ?? '');
    $f = $type === 'image' ? (trim((string) ($m['thumbnail'] ?? '')) ?: trim((string) ($m['filename'] ?? ''))) : trim((string) ($m['thumbnail'] ?? ''));
    return $f !== '' ? 'media/' . rawurlencode($f) : '';
}

/** les images proposées : celles de la source, de l'acte (événement, recensement), des autres citations de la même source */
function sacte_media_options(PDO $pdo, array $q): array
{
    $linkId = safe_int($q['link_id'] ?? 0); $sourceId = safe_int($q['source_id'] ?? 0); $eventId = safe_int($q['event_id'] ?? 0); $censusId = safe_int($q['census_id'] ?? 0);
    $current = 0;
    if ($linkId) {
        $l = spart_link($pdo, $linkId);
        $sourceId = $sourceId ?: (int) $l['source_record_id'];
        $c = json_decode((string) ($l['citation_json'] ?? ''), true);
        $current = is_array($c) ? (int) ($c['media_id'] ?? 0) : 0;
        if ($l['entity_type'] === 'event') { $eventId = $eventId ?: (int) $l['entity_id']; }
        if ($l['entity_type'] === 'census') { $censusId = $censusId ?: (int) $l['entity_id']; }
    }
    $ids = []; // media_id => pourquoi
    $take = static function (string $sql, array $p, string $why) use ($pdo, &$ids): void { $s = $pdo->prepare($sql); $s->execute($p); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $m) { $ids[(int) $m] ??= $why; } };
    if ($current) { $ids[$current] = 'current'; }
    if ($sourceId) {
        $take("SELECT media_id FROM media_links WHERE entity_type='source' AND entity_id=? ORDER BY position, id LIMIT 30", [$sourceId], 'source');
        if (srcm_has_col($pdo, 'source_links', 'citation_json')) {
            $take("SELECT DISTINCT CAST(json_extract(citation_json,'$.media_id') AS INTEGER) FROM source_links WHERE source_record_id=? AND json_valid(citation_json) AND json_extract(citation_json,'$.media_id') IS NOT NULL LIMIT 30", [$sourceId], 'citation');
        }
    }
    if ($eventId) { $take("SELECT media_id FROM media_links WHERE entity_type='event' AND entity_id=? ORDER BY position, id LIMIT 30", [$eventId], 'event'); }
    if ($censusId) { $take("SELECT media_id FROM media_links WHERE entity_type='census' AND entity_id=? ORDER BY position, id LIMIT 30", [$censusId], 'census'); }
    $items = [];
    if ($ids) {
        $rows = $pdo->query('SELECT id, title, filename, thumbnail, media_type FROM media WHERE id IN (' . implode(',', array_keys($ids)) . ')')->fetchAll(PDO::FETCH_ASSOC);
        $byId = []; foreach ($rows as $m) { $byId[(int) $m['id']] = $m; }
        foreach ($ids as $id => $why) {
            $m = $byId[$id] ?? null; if (!$m) { continue; }
            $items[] = ['id' => $id, 'title' => trim((string) $m['title']) ?: (string) $m['filename'], 'thumb' => sacte_thumb($m), 'why' => $why];
        }
    }
    return ['current' => $current && isset($ids[$current]) ? $current : 0, 'items' => $items];
}

/**
 * ↶ Annuler un « ⤒ Envoyer un fichier » de la fenêtre de source : le média part (dans le journal, restaurable) seulement s'il a
 * été envoyé pour cette source (upload.php, journal) et n'est relié à rien d'autre ; sinon il est gardé. La citation de cette
 * source qui l'aurait déjà pris comme image de l'acte le perd.
 */
function sacte_media_drop(PDO $pdo, int $mediaId, int $sourceId): array
{
    if (!$mediaId || !$sourceId) { throw new LcndaBadInput('Image ou source manquante.'); }
    if (!record_exists($pdo, 'media', $mediaId)) { return ['deleted' => false, 'kept' => false]; }
    $s = $pdo->prepare("SELECT 1 FROM change_log WHERE entity_type='media' AND entity_id=? AND action='upload' AND json_valid(after_json) AND CAST(json_extract(after_json,'$.source_id') AS INTEGER)=? LIMIT 1");
    $s->execute([$mediaId, $sourceId]);
    $mine = (bool) $s->fetchColumn();
    $o = $pdo->prepare("SELECT count(*) FROM media_links WHERE media_id=? AND NOT (entity_type='source' AND entity_id=?)"); $o->execute([$mediaId, $sourceId]);
    $elsewhere = (int) $o->fetchColumn() > 0;
    $hasJson = srcm_has_col($pdo, 'source_links', 'citation_json');
    if ($hasJson) {
        $c = $pdo->prepare("SELECT count(*) FROM source_links WHERE source_record_id<>? AND json_valid(citation_json) AND CAST(json_extract(citation_json,'$.media_id') AS INTEGER)=?"); $c->execute([$sourceId, $mediaId]);
        $elsewhere = $elsewhere || (int) $c->fetchColumn() > 0;
    }
    if (!$mine || $elsewhere || (function_exists('media_dependent_rows') && ($dep = media_dependent_rows($pdo, $mediaId)) && (!empty($dep['rows']) || !empty($dep['nulls'])))) { return ['deleted' => false, 'kept' => true]; }
    if ($hasJson) { $pdo->prepare("UPDATE source_links SET citation_json=json_remove(citation_json,'$.media_id') WHERE source_record_id=? AND json_valid(citation_json) AND CAST(json_extract(citation_json,'$.media_id') AS INTEGER)=?")->execute([$sourceId, $mediaId]); }
    delete_media($pdo, ['media_id' => $mediaId]);
    return ['deleted' => true, 'kept' => false];
}

/** la fiche : chaque citation reçoit son image de l'acte {id, title, thumb} (une requête pour toutes) */
function sacte_citation_media_rows(PDO $pdo, array $rows): array
{
    $want = [];
    foreach ($rows as $i => $r) {
        $c = json_decode((string) ($r['citation_json'] ?? ''), true);
        if (is_array($c) && (int) ($c['media_id'] ?? 0) > 0) { $want[$i] = (int) $c['media_id']; }
    }
    if (!$want) { return $rows; }
    $byId = [];
    foreach ($pdo->query('SELECT id, title, filename, thumbnail, media_type FROM media WHERE id IN (' . implode(',', array_unique($want)) . ')')->fetchAll(PDO::FETCH_ASSOC) as $m) { $byId[(int) $m['id']] = $m; }
    foreach ($want as $i => $mid) {
        if (!isset($byId[$mid])) { continue; }
        $m = $byId[$mid];
        $rows[$i]['citation_media'] = ['id' => $mid, 'title' => trim((string) $m['title']) ?: (string) $m['filename'], 'thumb' => sacte_thumb($m), 'filename' => (string) $m['filename'], 'thumbnail' => (string) $m['thumbnail'], 'media_type' => (string) $m['media_type']];
    }
    return $rows;
}

// ─── 4. ↪ un Recensement individuel → 🏠 recensement du foyer ; 👥 un domicile partagé ────────

/** l'état d'avant, gardé dans le journal (change_log) pour « ↶ Annuler » ; renvoie son numéro */
function sacte_undo_keep(PDO $pdo, string $summary, array $payload, int $entityId): int
{
    log_change($pdo, 'saisie_undo', $entityId, 'snapshot', $summary, $payload);
    return (int) $pdo->lastInsertId();
}

/** les lignes rattachées à un événement (pour le supprimer et le remettre) */
function sacte_event_snapshot(PDO $pdo, int $id): array
{
    $one = static function (string $sql) use ($pdo, $id): array { try { $s = $pdo->prepare($sql); $s->execute([$id]); return $s->fetchAll(PDO::FETCH_ASSOC); } catch (Throwable) { return []; } };
    $e = $pdo->prepare('SELECT * FROM events WHERE id=?'); $e->execute([$id]);
    return ['event' => $e->fetch(PDO::FETCH_ASSOC) ?: null, 'notes' => $one("SELECT * FROM notes WHERE entity_type='event' AND entity_id=?"),
        'label_links' => $one("SELECT * FROM label_links WHERE entity_type='event' AND entity_id=?"), 'witnesses' => $one('SELECT * FROM event_witnesses WHERE event_id=?'),
        'participants' => evp_rows_for_event($pdo, $id)];
}

function sacte_event_drop(PDO $pdo, int $id): void
{
    foreach (["DELETE FROM notes WHERE entity_type='event' AND entity_id=?", "DELETE FROM label_links WHERE entity_type='event' AND entity_id=?", 'DELETE FROM event_witnesses WHERE event_id=?'] as $sql) {
        try { $pdo->prepare($sql)->execute([$id]); } catch (Throwable) { /* table absente */ }
    }
    if (evp_ready($pdo)) { $pdo->prepare('DELETE FROM event_participants WHERE event_id=?')->execute([$id]); }
    $pdo->prepare('DELETE FROM events WHERE id=?')->execute([$id]);
}

function sacte_event_restore(PDO $pdo, array $snap): void
{
    if (!$snap['event']) { return; }
    insert_snapshot_row($pdo, 'events', $snap['event'], true);
    foreach (['notes' => 'notes', 'label_links' => 'label_links', 'witnesses' => 'event_witnesses'] as $k => $t) { foreach ($snap[$k] ?? [] as $r) { try { insert_snapshot_row($pdo, $t, $r, true); } catch (Throwable) {} } }
    evp_restore_rows($pdo, $snap['participants'] ?? []);
}

/** ↪ « Transformer en recensement du foyer » : date, lieu, citations, médias et personnes passent au recensement 🏠 */
function sacte_census_from_event(PDO $pdo, int $eventId): array
{
    $e = spart_event($pdo, $eventId);
    if (!$e) { throw new RuntimeException('Événement introuvable : il a peut-être été supprimé.'); }
    if (strtoupper((string) $e['gedcom_tag']) !== 'CENS') { throw new LcndaBadInput('Seul un événement Recensement se transforme en recensement du foyer.'); }
    assert_event_unlocked($pdo, $eventId);
    [$year] = event_year_and_converted((string) $e['date_text'], '', 'gregorian');
    $year = $year ?: ($e['year'] !== null ? (int) $e['year'] : null);
    if (!$year || $year < 1700 || $year > 2100) { throw new LcndaBadInput('Indique d’abord l’année du recensement (dans la date de l’événement).'); }
    // les membres : la personne (ou le couple), puis les participants
    $members = [];
    if ($e['person_id']) { $members[(int) $e['person_id']] = 'head'; }
    elseif ($e['family_id']) {
        $f = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $f->execute([(int) $e['family_id']]); [$a, $b] = $f->fetch(PDO::FETCH_NUM) ?: [0, 0];
        if ($a) { $members[(int) $a] = 'head'; } if ($b) { $members[(int) $b] = $a ? 'spouse' : 'head'; }
    }
    foreach (evp_participants_of($pdo, [$eventId])[$eventId] ?? [] as $p) { $members[(int) $p['person_id']] ??= (string) $p['role']; }
    if (!$members) { throw new RuntimeException('Personne n’est relié à cet événement.'); }
    foreach (array_keys($members) as $pid) { assert_person_unlocked($pdo, $pid); }
    census_ensure($pdo);
    $snap = sacte_event_snapshot($pdo, $eventId);
    $links = $pdo->prepare("SELECT id FROM source_links WHERE entity_type='event' AND entity_id=?"); $links->execute([$eventId]); $linkIds = array_map('intval', $links->fetchAll(PDO::FETCH_COLUMN));
    $media = $pdo->prepare("SELECT id FROM media_links WHERE entity_type='event' AND entity_id=?"); $media->execute([$eventId]); $mediaIds = array_map('intval', $media->fetchAll(PDO::FETCH_COLUMN));
    $notes = trim(implode("\n", array_filter([trim((string) ($e['title'] ?? '')), trim((string) ($e['description'] ?? '')), ...array_map(static fn($n) => trim((string) $n['title'] . ' ' . (string) $n['body']), $snap['notes'])])));
    $pdo->prepare("INSERT INTO census_records(year,date_text,is_special,status,address,place_id,notes) VALUES(?,?,0,'found',?,?,?)")
        ->execute([$year, (string) $e['date_text'], (string) ($e['address'] ?? ''), $e['place_id'] !== null ? (int) $e['place_id'] : null, $notes]);
    $cid = (int) $pdo->lastInsertId();
    $ins = $pdo->prepare('INSERT INTO census_members(census_id,person_id,first_name,display_name,household_position,role,is_primary) VALUES(?,?,?,?,?,?,?)');
    $first = true;
    foreach ($members as $pid => $role) {
        $p = sacte_person($pdo, $pid) ?? [];
        $ins->execute([$cid, $pid, (string) ($p['first_name'] ?? ''), (string) ($p['last_name'] ?? ''), evp_role_label($role, (string) ($p['gender'] ?? '')), $role, $first ? 1 : 0]);
        $first = false;
    }
    if ($linkIds) { $pdo->exec("UPDATE source_links SET entity_type='census', entity_id={$cid} WHERE id IN (" . implode(',', $linkIds) . ')'); }
    if ($mediaIds) { $pdo->exec("UPDATE media_links SET entity_type='census', entity_id={$cid} WHERE id IN (" . implode(',', $mediaIds) . ')'); }
    sacte_event_drop($pdo, $eventId);
    $undo = sacte_undo_keep($pdo, 'Recensement ' . $year . ' : événement transformé en recensement du foyer', ['kind' => 'census_from_event', 'census_id' => $cid, 'event' => $snap, 'links' => $linkIds, 'media' => $mediaIds], $cid);
    log_change($pdo, 'census', $cid, 'create', 'Recensement ' . $year . ' : l’événement Recensement devient un recensement du foyer (' . count($members) . ' membre(s), ' . count($linkIds) . ' citation(s))');
    return ['census_id' => $cid, 'year' => $year, 'members' => count($members), 'citations' => count($linkIds), 'undo_id' => $undo];
}

/** « 👥 Partager avec… » : le foyer d'après l'arbre, et pour chacun un même domicile déjà saisi sur sa fiche (à réunir) */
function sacte_share_suggest(PDO $pdo, int $eventId): array
{
    $e = evp_event_row($pdo, $eventId);
    if (!$e) { throw new LcndaBadInput('Événement introuvable'); }
    if (($why = evp_shareable($e)) !== '') { return ['event' => ['id' => $eventId], 'not_shareable' => $why, 'people' => []]; }
    $owner = (int) $e['person_id'];
    $year = $e['year'] !== null && $e['year'] !== '' ? (int) $e['year'] : null;
    $already = array_map(static fn($p) => (int) $p['person_id'], evp_participants_of($pdo, [$eventId])[$eventId] ?? []);
    $list = evp_household_of($pdo, $owner, $year, $already);
    $kiosk = sacte_kiosk();
    $value = sacte_fold((string) ($e['place_name'] ?: $e['title']));
    $dup = $pdo->prepare("SELECT e.id, e.date_text, e.year, COALESCE(pl.name, NULLIF(e.description,''), e.title) AS v,
            (SELECT count(*) FROM source_links sl WHERE sl.entity_type='event' AND sl.entity_id=e.id) AS cites
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id=? AND t.gedcom_tag=? AND e.id<>?");
    $out = [];
    foreach ($list as $p) {
        if ($kiosk && (int) $p['is_private']) { continue; }
        $dup->execute([(int) $p['person_id'], (string) $e['gedcom_tag'], $eventId]);
        $same = null;
        foreach ($dup->fetchAll(PDO::FETCH_ASSOC) as $d) {
            $near = $year === null || $d['year'] === null || abs((int) $d['year'] - $year) <= 1;
            if ($near && $value !== '' && sacte_fold((string) $d['v']) === $value) { $same = ['event_id' => (int) $d['id'], 'date' => (string) $d['date_text'], 'citations' => (int) $d['cites']]; break; }
        }
        $out[] = $p + ['same' => $same, 'checked' => $p['checked'] || $same !== null];
    }
    return ['event' => ['id' => $eventId, 'type_label' => (string) $e['type_label'], 'date' => (string) $e['date_text'], 'place' => (string) ($e['place_name'] ?: $e['title']), 'owner' => evp_name($e)], 'people' => $out, 'roles' => evp_roles()];
}

/** 👥 partager : les personnes cochées deviennent participantes ; leur même domicile est réuni (citations et médias suivent) */
function sacte_resi_share(PDO $pdo, array $d): array
{
    $eventId = safe_int($d['event_id'] ?? 0);
    $e = $eventId ? evp_event_row($pdo, $eventId) : null;
    if (!$e) { throw new RuntimeException('Événement introuvable'); }
    if (($why = evp_shareable($e)) !== '') { throw new RuntimeException($why); }
    assert_event_unlocked($pdo, $eventId);
    $rows = array_values(array_filter(is_array($d['people'] ?? null) ? $d['people'] : [], 'is_array'));
    if (!$rows) { throw new LcndaBadInput('Coche au moins une personne.'); }
    if (count($rows) > 60) { throw new LcndaBadInput('Trop de personnes à la fois.'); }
    evp_ensure($pdo);
    $owner = (int) $e['person_id'];
    $todo = [];
    foreach ($rows as $r) {
        $pid = safe_int($r['person_id'] ?? 0);
        if (!$pid || $pid === $owner || isset($todo[$pid])) { continue; }
        if (!person_exists($pdo, $pid)) { throw new RuntimeException('Personne introuvable : la fiche a peut-être été supprimée.'); }
        assert_person_unlocked($pdo, $pid);
        $merge = safe_int($r['merge_event_id'] ?? 0);
        if ($merge) {
            $m = evp_event_row($pdo, $merge);
            if (!$m || (int) $m['person_id'] !== $pid || $m['gedcom_tag'] !== $e['gedcom_tag']) { $merge = 0; } else { assert_event_unlocked($pdo, $merge); }
        }
        $todo[$pid] = ['role' => evp_clean_role($r['role'] ?? 'other'), 'merge' => $merge];
    }
    $payload = ['kind' => 'resi_share', 'event_id' => $eventId, 'participants_before' => evp_rows_for_event($pdo, $eventId), 'merged' => []];
    $pos = (int) $pdo->query('SELECT COALESCE(MAX(position),0) FROM event_participants WHERE event_id=' . $eventId)->fetchColumn();
    $added = 0; $merged = 0;
    foreach ($todo as $pid => $t) {
        $pdo->prepare('INSERT OR IGNORE INTO event_participants(event_id,person_id,role,position) VALUES(?,?,?,?)')->execute([$eventId, $pid, $t['role'], ++$pos]);
        $added++;
        if (!$t['merge']) { continue; }
        $mid = $t['merge'];
        $snap = sacte_event_snapshot($pdo, $mid);
        // les citations du doublon passent sur l'événement partagé (sauf la même source à la même page : déjà là)
        $sl = $pdo->prepare("SELECT * FROM source_links WHERE entity_type='event' AND entity_id=?"); $sl->execute([$mid]);
        $moved = []; $dropped = [];
        foreach ($sl->fetchAll(PDO::FETCH_ASSOC) as $l) {
            $same = $pdo->prepare("SELECT 1 FROM source_links WHERE entity_type='event' AND entity_id=? AND source_record_id=? AND COALESCE(page,'')=?"); $same->execute([$eventId, (int) $l['source_record_id'], (string) $l['page']]);
            if ($same->fetchColumn()) { $dropped[] = $l; $pdo->prepare('DELETE FROM source_links WHERE id=?')->execute([(int) $l['id']]); }
            else { $moved[] = (int) $l['id']; $pdo->prepare('UPDATE source_links SET entity_id=? WHERE id=?')->execute([$eventId, (int) $l['id']]); }
        }
        $ml = $pdo->prepare("SELECT id FROM media_links WHERE entity_type='event' AND entity_id=?"); $ml->execute([$mid]); $media = array_map('intval', $ml->fetchAll(PDO::FETCH_COLUMN));
        if ($media) { $pdo->exec("UPDATE media_links SET entity_id={$eventId} WHERE id IN (" . implode(',', $media) . ')'); }
        sacte_event_drop($pdo, $mid);
        $payload['merged'][] = ['snap' => $snap, 'moved' => $moved, 'dropped' => $dropped, 'media' => $media];
        $merged++;
    }
    evp_touch($pdo, $eventId);
    $undo = sacte_undo_keep($pdo, 'Domicile partagé avec ' . $added . ' personne(s)', $payload, $eventId);
    log_change($pdo, 'event', $eventId, 'participants', 'Événement « ' . $e['type_label'] . ' » partagé avec ' . $added . ' personne(s)' . ($merged ? ', ' . $merged . ' doublon(s) réuni(s)' : ''));
    return ['event_id' => $eventId, 'added' => $added, 'merged' => $merged, 'undo_id' => $undo];
}

/** ↶ Annuler une transformation (recensement du foyer, domicile partagé) */
function sacte_undo_log(PDO $pdo, int $undoId): array
{
    $s = $pdo->prepare("SELECT * FROM change_log WHERE id=? AND entity_type='saisie_undo' AND action='snapshot'"); $s->execute([$undoId]);
    $row = $s->fetch(PDO::FETCH_ASSOC);
    if (!$row) { throw new RuntimeException('Rien à annuler.'); }
    $done = $pdo->prepare("SELECT 1 FROM change_log WHERE entity_type='saisie_undo' AND action='restore' AND entity_id=? LIMIT 1"); $done->execute([$undoId]);
    if ($done->fetchColumn()) { return ['already' => true]; }
    $p = json_decode((string) $row['before_json'], true) ?: [];
    if (($p['kind'] ?? '') === 'census_from_event') {
        $cid = (int) $p['census_id'];
        if (record_exists($pdo, 'census_records', $cid)) { census_assert_unlocked($pdo, $cid); }
        sacte_event_restore($pdo, $p['event']);
        $eid = (int) ($p['event']['event']['id'] ?? 0);
        if ($p['links'] ?? []) { $pdo->exec("UPDATE source_links SET entity_type='event', entity_id={$eid} WHERE entity_type='census' AND id IN (" . implode(',', array_map('intval', $p['links'])) . ')'); }
        if ($p['media'] ?? []) { $pdo->exec("UPDATE media_links SET entity_type='event', entity_id={$eid} WHERE entity_type='census' AND id IN (" . implode(',', array_map('intval', $p['media'])) . ')'); }
        $pdo->prepare('DELETE FROM census_members WHERE census_id=?')->execute([$cid]);
        $pdo->prepare("DELETE FROM source_links WHERE entity_type='census' AND entity_id=?")->execute([$cid]); // citées ensuite sur le foyer : parties avec lui
        $pdo->prepare('DELETE FROM census_records WHERE id=?')->execute([$cid]);
    } elseif (($p['kind'] ?? '') === 'resi_share') {
        $eid = (int) $p['event_id'];
        assert_event_unlocked($pdo, $eid);
        foreach (array_reverse($p['merged'] ?? []) as $m) {
            sacte_event_restore($pdo, $m['snap']);
            $mid = (int) ($m['snap']['event']['id'] ?? 0);
            if ($m['moved'] ?? []) { $pdo->exec("UPDATE source_links SET entity_id={$mid} WHERE entity_type='event' AND entity_id={$eid} AND id IN (" . implode(',', array_map('intval', $m['moved'])) . ')'); }
            foreach ($m['dropped'] ?? [] as $l) { insert_snapshot_row($pdo, 'source_links', $l, true); }
            if ($m['media'] ?? []) { $pdo->exec("UPDATE media_links SET entity_id={$mid} WHERE entity_type='event' AND entity_id={$eid} AND id IN (" . implode(',', array_map('intval', $m['media'])) . ')'); }
        }
        $pdo->prepare('DELETE FROM event_participants WHERE event_id=?')->execute([$eid]);
        evp_restore_rows($pdo, $p['participants_before'] ?? []);
        evp_touch($pdo, $eid);
    } else {
        throw new RuntimeException('Rien à annuler.');
    }
    log_change($pdo, 'saisie_undo', $undoId, 'restore', '↶ Annulé : ' . (string) $row['summary']);
    return ['undone' => true];
}
