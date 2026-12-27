<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🗃 « Les archives qui parlent » : une ligne d'archive recopiée, ce qu'elle prouve, ce qu'elle ferme, où aller ensuite.
 * Le cœur est dans le navigateur (assets/js/app-archives-parlent-core.js + les lectures) ; ici : la revue de toute la base et les questions des
 * lectures (lecture seule), les lectures gardées, ce qui entre dans l'arbre (toujours par lib/ranger_dest.php, avec un reçu : « ↶ Annuler »).
 */
require_once __DIR__ . '/i18n.php';
const APA_FICHIERS = ['feu', 'fisc', 'famille', 'terre']; // un fichier par équipe de lectures ; un absent ne gêne pas les autres
foreach (APA_FICHIERS as $f) { if (is_file(__DIR__ . "/archives_$f.php")) { require_once __DIR__ . "/archives_$f.php"; } }
unset($f);

const APA_LIGNES = 500; // une revue rend 500 lignes au plus

/** un texte venu de l'écran : une ligne, borné */
function apa_str(mixed $v, int $max = 200): string { return mb_substr(trim((string) preg_replace('/\s+/u', ' ', str_replace("\0", '', is_scalar($v) ? (string) $v : ''))), 0, $max); }
/** une phrase dans la langue de la page : apa_t('Mort entre {a} et {b}', ['a' => 1814, 'b' => 1829]) */
function apa_t(string $s, array $v = []): string { return i18n_t($s, $v); }

/**
 * Toute la base en mémoire, lue une fois par demande : ni vivants (ou peut-être vivants), ni fiches confidentielles.
 * p[id] = {f, l, g, by, dy, bd, dd, bp, dp} · parents[id] = [ids] · enfants[id] = [ids] · unions[] = {a, b, y, d, lieu, fam} · parU[id] = [index] · lieux[id] = nom
 */
function apa_arbre(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    require_once __DIR__ . '/diagram_genea.php';
    if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; } // (hors de l'app : un essai en PHP)
    $hid = dgn_hidden($pdo); $p = []; $lieux = []; $veut = [];
    foreach ($pdo->query('SELECT id, first_name, last_name, gender FROM persons ORDER BY id LIMIT 200000') as $r) {
        $id = (int) $r['id'];
        if (isset($hid[$id])) { continue; }
        $p[$id] = ['f' => (string) $r['first_name'], 'l' => (string) $r['last_name'], 'g' => (string) $r['gender'], 'by' => 0, 'dy' => 0, 'bd' => '', 'dd' => '', 'bp' => 0, 'dp' => 0];
    }
    // naissance (sinon baptême), décès (sinon inhumation) : le premier événement daté
    $sql = "SELECT e.person_id, t.gedcom_tag AS tag, e.date_text, e.year, e.place_id FROM events e JOIN event_types t ON t.id = e.event_type_id
        WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI','CREM')
        ORDER BY CASE t.gedcom_tag WHEN 'BIRT' THEN 0 WHEN 'DEAT' THEN 0 WHEN 'CREM' THEN 2 ELSE 1 END, COALESCE(e.year, 99999), e.id";
    foreach ($pdo->query($sql) as $e) {
        $id = (int) $e['person_id']; if (!isset($p[$id])) { continue; }
        [$y, $d, $l] = in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true) ? ['by', 'bd', 'bp'] : ['dy', 'dd', 'dp'];
        if (!$p[$id][$y] && $e['year']) { $p[$id][$y] = (int) $e['year']; $p[$id][$d] = trim((string) $e['date_text']) ?: (string) $e['year']; }
        if (!$p[$id][$l] && $e['place_id']) { $p[$id][$l] = (int) $e['place_id']; $veut[(int) $e['place_id']] = true; }
    }
    $parents = []; $enfants = [];
    $L = dgn_links($pdo); // le même père et la même mère que partout (adoption, beau-parent…)
    foreach ($L['parents'] as $c => $pp) { if (isset($p[$c])) { foreach ($pp as $x) { if (isset($p[$x])) { $parents[$c][] = (int) $x; } } } }
    foreach ($L['children'] as $x => $cc) { if (isset($p[$x])) { foreach ($cc as $c) { if (isset($p[$c])) { $enfants[$x][] = (int) $c; } } } }
    $unions = []; $parU = []; $mar = [];
    foreach ($pdo->query("SELECT e.family_id, e.date_text, e.year, e.place_id FROM events e JOIN event_types t ON t.id = e.event_type_id WHERE e.family_id IS NOT NULL AND t.gedcom_tag = 'MARR' ORDER BY COALESCE(e.year, 99999), e.id") as $e) { $mar[(int) $e['family_id']] ??= $e; }
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families ORDER BY id') as $r) {
        $a = (int) $r['partner1_id']; $b = (int) $r['partner2_id']; $m = $mar[(int) $r['id']] ?? null;
        if (!isset($p[$a]) && !isset($p[$b])) { continue; }
        // un conjoint masqué : son numéro n'est pas donné, et la date non plus
        $deux = (!$a || isset($p[$a])) && (!$b || isset($p[$b])); $i = count($unions);
        $unions[] = ['a' => isset($p[$a]) ? $a : 0, 'b' => isset($p[$b]) ? $b : 0, 'y' => $deux ? (int) ($m['year'] ?? 0) : 0, 'd' => $deux ? trim((string) ($m['date_text'] ?? '')) : '', 'lieu' => $deux ? (int) ($m['place_id'] ?? 0) : 0, 'fam' => (int) $r['id']];
        if ($deux && !empty($m['place_id'])) { $veut[(int) $m['place_id']] = true; }
        foreach ([$a, $b] as $x) { if (isset($p[$x])) { $parU[$x][] = $i; } }
    }
    foreach ($pdo->query('SELECT id, name FROM places') as $r) { if (isset($veut[(int) $r['id']])) { $lieux[(int) $r['id']] = (string) $r['name']; } }
    return $memo = ['p' => $p, 'parents' => $parents, 'enfants' => $enfants, 'unions' => $unions, 'parU' => $parU, 'lieux' => $lieux];
}
/** le nom à écrire : « Pierre MAZAUD » */
function apa_nom(array $p): string { return trim($p['f'] . ' ' . mb_strtoupper($p['l'])) ?: apa_t('Sans nom'); }

/** les fonctions des lectures : 'revues' ou 'questions' (un fichier absent ne gêne pas les autres) */
function apa_fonctions(string $quoi): array
{
    $o = [];
    foreach (APA_FICHIERS as $f) { $g = "apa_{$f}_{$quoi}"; if (function_exists($g)) { $o += $g(); } }
    return array_filter($o, static fn ($x) => is_string($x) && function_exists($x));
}

/** « Toute ma base passée en revue » : bornée, sans vivants ni confidentiels, avec le nom et la phrase */
function apa_revue(PDO $pdo, string $cle, array $r): array
{
    $f = apa_fonctions('revues')[$cle] ?? null;
    if (!$f) { return ['cle' => $cle, 'pret' => false, 'lignes' => [], 'lus' => 0]; }
    $x = $f($pdo, ['r' => $r, 'max' => APA_LIGNES]); $B = apa_arbre($pdo); $out = []; $tot = 0;
    foreach (is_array($x['lignes'] ?? null) ? $x['lignes'] : [] as $l) {
        $id = (int) ($l['person_id'] ?? 0); if ($id && !isset($B['p'][$id])) { continue; }
        $tot++; if (count($out) >= APA_LIGNES) { continue; }
        $av = (int) (is_array($l['ouvrir'] ?? null) ? ($l['ouvrir']['avec'] ?? 0) : 0);
        $out[] = ['person_id' => $id, 'nom' => $id ? apa_nom($B['p'][$id]) : apa_str($l['nom'] ?? '', 160), 'annee' => max(0, min(2100, (int) ($l['annee'] ?? 0))), 'phrase' => mb_substr(trim((string) ($l['phrase'] ?? '')), 0, 600),
            'degre' => in_array($l['degre'] ?? '', ['sur', 'prob', 'voir', 'att'], true) ? $l['degre'] : 'att', 'ouvrir' => is_array($l['ouvrir'] ?? null) ? ['v' => (object) (is_array($l['ouvrir']['v'] ?? null) ? $l['ouvrir']['v'] : []), 'avec' => isset($B['p'][$av]) ? $av : 0] : null];
    }
    return ['cle' => $cle, 'pret' => true, 'lignes' => $out, 'total' => $tot, 'lus' => (int) ($x['lus'] ?? 0)];
}

/** les réglages d'une lecture envoyés par l'écran : une clé, une valeur simple ou une petite liste ; tout est borné */
function apa_reglages(mixed $v, int $n = 0): mixed
{
    if (is_bool($v) || is_int($v) || is_float($v)) { return $v; }
    if (is_string($v)) { return apa_str($v, 400); }
    if (!is_array($v) || $n > 4) { return null; }
    $o = [];
    foreach (array_slice($v, 0, 200, true) as $k => $x) { if (is_int($k) || preg_match('/^[a-z][a-z0-9_]{0,23}$/i', (string) $k)) { $o[$k] = apa_reglages($x, $n + 1); } }
    return $o;
}
/** ?p= ou ?r= : du JSON borné, sinon [] */
function apa_json(mixed $s, int $max = 60000): array { $s = is_string($s) ? $s : ''; if ($s === '' || strlen($s) > $max) { return []; } $j = json_decode($s, true, 12); return is_array($j) ? $j : []; }

/* ═════════ les lectures gardées ═════════ */
const APA_OU = ['auto', 'deux', 'enquete', 'fiche']; // auto : comme dans les réglages communs
/** ce qu'une action peut demander de ranger (lib/ranger_dest.php) */
const APA_DESTS = ['evt', 'nom', 'personne', 'lien', 'note', 'piste', 'question', 'hypothese', 'rien', 'courrier', 'image'];
const APA_FLAGS = ['non', 'ferme', 'ouvert', 'vu'];

function apa_ready(PDO $pdo): bool { return db_table_exists($pdo, 'archive_readings'); }
/** écrite une seule fois, montrée dans l'enquête, sur la fiche, ou aux deux ; receipt_json et data_json : les noms que suit la fusion de deux fiches (rgd_before_merge) */
function apa_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS archive_readings (id INTEGER PRIMARY KEY AUTOINCREMENT, cle TEXT NOT NULL, person_id INTEGER REFERENCES persons(id) ON DELETE CASCADE, mate_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
        place_id INTEGER REFERENCES places(id) ON DELETE SET NULL, investigation_id INTEGER REFERENCES investigations(id) ON DELETE SET NULL, digest_id INTEGER NOT NULL DEFAULT 0, aussi TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}', src_json TEXT NOT NULL DEFAULT '{}', sets_json TEXT NOT NULL DEFAULT '{}', receipt_json TEXT NOT NULL DEFAULT '{}', resume_json TEXT NOT NULL DEFAULT '{}', ou TEXT NOT NULL DEFAULT 'auto',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    foreach (['person_id', 'mate_id', 'investigation_id'] as $c) { $pdo->exec("CREATE INDEX IF NOT EXISTS idx_archive_readings_{$c} ON archive_readings({$c})"); }
}
/** consultation, ou appareil invité du réseau */
function apa_guest(): bool { return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null); }

/** ce qui vient de l'écran, remis au propre : textes bornés, tableaux bornés, clés simples */
function apa_net(mixed $v, int $n = 0): mixed
{
    if ($v === null || is_bool($v) || is_int($v) || is_float($v)) { return is_float($v) && !is_finite($v) ? null : $v; }
    if (is_string($v)) { $v = mb_check_encoding($v, 'UTF-8') ? $v : (string) mb_convert_encoding($v, 'UTF-8', 'UTF-8'); return mb_substr((string) preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/u', '', str_replace("\r\n", "\n", $v)), 0, 6000); }
    if (!is_array($v) || $n > 7) { return null; }
    $o = []; foreach (array_slice($v, 0, 400, true) as $k => $x) { if (is_int($k) || preg_match('/^[\p{L}0-9_:.-]{1,60}$/u', (string) $k)) { $o[$k] = apa_net($x, $n + 1); } }
    return $o;
}
function apa_enc(mixed $v, int $max = 300000): string
{
    $j = (string) json_encode((object) (is_array($v) ? $v : []), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    if (strlen($j) > $max) { throw new LcndaBadInput('Cette lecture est trop longue : enlève des lignes.'); }
    return $j;
}
function apa_dec(mixed $s): array { $j = json_decode((string) $s, true); return is_array($j) ? $j : []; }
/** « ,12,15, » ↔ [12, 15] */
function apa_ids(mixed $v, int $max = 60): array
{
    $l = is_array($v) ? $v : explode(',', is_scalar($v) ? (string) $v : ''); $o = [];
    foreach ($l as $x) { $n = is_scalar($x) ? safe_int($x) : 0; if ($n > 0) { $o[$n] = $n; } if (count($o) >= $max) { break; } }
    return array_values($o);
}
/** les fiches citées dans les valeurs : {id, n, kind: 'person'} */
function apa_cites(array $a): array
{
    $o = []; if (($a['kind'] ?? '') === 'person' && safe_int($a['id'] ?? 0)) { $o[] = safe_int($a['id']); }
    foreach ($a as $x) { if (is_array($x)) { array_push($o, ...apa_cites($x)); } }
    return array_values(array_unique($o));
}
function apa_get(PDO $pdo, int $id): array
{
    $r = null; if ($id > 0 && apa_ready($pdo)) { $s = $pdo->prepare('SELECT * FROM archive_readings WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); }
    if (!$r) { throw new LcndaBadInput('Cette lecture n’existe plus.'); }
    return $r;
}

/** ce qu'un invité lit du résumé : quand la lecture garde un motif pour celui qui l'a faite (conclusion « prive »), il n'a que la phrase, qui ne dit rien du motif */
function apa_resume_public(array $r): array
{
    $l = is_array($r['l'] ?? null) ? $r['l'] : [];
    return in_array('prive', array_column(array_filter($l, 'is_array'), 'id'), true) ? ['l' => [], 'f' => [], 'o' => []] + $r : $r;
}
/** des lignes pour l'écran, avec les noms ; un invité ne reçoit rien qui touche une personne vivante ou une fiche confidentielle */
function apa_rows(PDO $pdo, array $rows): array
{
    if (!$rows) { return []; }
    require_once __DIR__ . '/diagram_genea.php';
    $guest = apa_guest(); $hid = $guest ? dgn_hidden($pdo) : []; $sealed = function_exists('enqm_sealed_ids') ? enqm_sealed_ids($pdo) : [];
    $ids = []; $places = []; $invs = []; $mids = [];
    foreach ($rows as $r) { array_push($ids, (int) $r['person_id'], (int) $r['mate_id'], ...apa_ids($r['aussi'])); $places[] = (int) $r['place_id']; $invs[] = (int) $r['investigation_id']; $mids[] = safe_int(apa_dec($r['src_json'])['mid'] ?? 0); }
    $map = static function (string $sql, array $l) use ($pdo): array { $o = []; foreach (array_chunk(array_values(array_unique(array_filter($l))), 400) as $p) { foreach ($pdo->query(str_replace('$in', implode(',', array_map('intval', $p)), $sql))->fetchAll(PDO::FETCH_ASSOC) as $x) { $o[(int) $x['id']] = $x; } } return $o; };
    $P = $map('SELECT id, first_name, last_name, gender, living_status, is_locked FROM persons WHERE id IN ($in)', $ids); $L = $map('SELECT id, name FROM places WHERE id IN ($in)', $places);
    $E = $map('SELECT id, title FROM investigations WHERE id IN ($in)', $invs); $M = $map('SELECT id, filename, mime_type, title FROM media WHERE id IN ($in)', $mids);
    $nom = static fn (int $id): string => isset($P[$id]) ? trim($P[$id]['first_name'] . ' ' . mb_strtoupper((string) $P[$id]['last_name'])) : '';
    $out = [];
    foreach ($rows as $r) {
        $v = apa_dec($r['data_json']); $src = apa_dec($r['src_json']); $inv = (int) $r['investigation_id']; $aussi = apa_ids($r['aussi']); $pid = (int) $r['person_id'];
        if ($guest && array_filter([$pid, (int) $r['mate_id'], ...$aussi, ...apa_cites($v)], static fn ($x) => isset($hid[$x]))) { continue; }
        if ($guest && $inv && isset($sealed[$inv])) { continue; }
        $m = $M[safe_int($src['mid'] ?? 0)] ?? null; if ($guest) { $m = null; }
        $etat = []; foreach (apa_dec($r['receipt_json']) as $c => $x) { if (!is_array($x)) { continue; } $f = []; foreach (is_array($x['f'] ?? null) ? $x['f'] : [] as $k => $y) { $f[$k] = ['label' => (string) ($y['r']['label'] ?? ''), 'person_id' => (int) ($y['r']['person_id'] ?? 0), 'open' => $y['r']['open'] ?? null, 'at' => (string) ($y['at'] ?? '')]; } $etat[$c] = array_intersect_key($x, array_flip([...APA_FLAGS, 'note'])) + ($f ? ['f' => $f] : []); }
        $out[] = ['id' => (int) $r['id'], 'cle' => (string) $r['cle'], 'person_id' => $pid, 'nom' => $nom($pid), 'genre' => (string) ($P[$pid]['gender'] ?? ''), 'verrou' => (int) ($P[$pid]['is_locked'] ?? 0), 'mate_id' => (int) $r['mate_id'], 'mate' => $nom((int) $r['mate_id']),
            'place_id' => (int) $r['place_id'], 'lieu' => (string) ($L[(int) $r['place_id']]['name'] ?? ''), 'inv' => $guest && !isset($E[$inv]) ? 0 : $inv, 'inv_titre' => isset($sealed[$inv]) ? '' : (string) ($E[$inv]['title'] ?? ''), 'digest_id' => (int) $r['digest_id'],
            'aussi' => array_map(static fn ($x) => ['id' => $x, 'n' => $nom($x)], $aussi), 'title' => (string) $r['title'], 'v' => (object) ($guest ? [] : $v), 'src' => (object) ($guest ? array_intersect_key($src, array_flip(['arch', 'cote', 'reg', 'page', 'img'])) : $src), 'sets' => (object) apa_dec($r['sets_json']),
            'etat' => (object) ($guest ? [] : $etat), 'resume' => (object) ($guest ? apa_resume_public(apa_dec($r['resume_json'])) : apa_dec($r['resume_json'])), 'ou' => (string) $r['ou'], 'f' => (string) ($m['filename'] ?? ''), 'mime' => (string) ($m['mime_type'] ?? ''), 'mt' => (string) ($m['title'] ?? ''), 'cree' => (string) $r['created_at'], 'maj' => (string) $r['updated_at']];
    }
    return $out;
}
/** ?person= (la sienne, celle de son conjoint, celles où elle est montrée aussi) · ?inv= · ?ids= · ?cle= ; sans rien : les 2 000 dernières */
function apa_list(PDO $pdo, array $q): array
{
    if (!apa_ready($pdo)) { return ['rows' => [], 'total' => 0]; }
    $w = []; $a = []; $pid = safe_int($q['person'] ?? 0); $inv = safe_int($q['inv'] ?? 0); $ids = apa_ids($q['ids'] ?? '', 400);
    if ($pid) { $w[] = "(person_id=CAST(? AS INTEGER) OR mate_id=CAST(? AS INTEGER) OR aussi LIKE ?)"; array_push($a, $pid, $pid, "%,$pid,%"); }
    if ($inv) { $w[] = 'investigation_id=CAST(? AS INTEGER)'; $a[] = $inv; }
    if ($ids) { $w[] = 'id IN (' . implode(',', $ids) . ')'; }
    if (($c = apa_str($q['cle'] ?? '', 24)) !== '') { $w[] = 'cle=?'; $a[] = $c; }
    $s = $pdo->prepare('SELECT * FROM archive_readings' . ($w ? ' WHERE ' . implode(' AND ', $w) : '') . ' ORDER BY updated_at DESC, id DESC LIMIT 2000'); $s->execute($a); $r = apa_rows($pdo, $s->fetchAll(PDO::FETCH_ASSOC)); $s->closeCursor();
    return ['rows' => $r, 'total' => count($r)];
}
/** pour la fiche (person_detail, api.php) : ses lectures montrées là ; [] pour une personne vivante ou une fiche confidentielle vue par un invité */
function apa_of_person(PDO $pdo, int $id): array
{
    try { return apa_ready($pdo) ? array_values(array_filter(apa_list($pdo, ['person' => $id])['rows'], static fn ($r) => $r['ou'] !== 'enquete' || !$r['inv'])) : []; } catch (Throwable $_) { return []; }
}

/* ── le contexte d'une lecture : la personne, ses parents, conjoints, enfants, frères et sœurs, grands-parents, le lieu ── */
/** des personnes en petit : nom, naissance, décès, métier ; une personne masquée n'a ni nom, ni date, ni lieu */
function apa_minis(PDO $pdo, array $ids): array
{
    $ids = apa_ids($ids, 600); if (!$ids) { return []; }
    require_once __DIR__ . '/diagram_genea.php';
    $hid = dgn_hidden($pdo); $in = implode(',', $ids); $o = []; $vide = ['y' => 0, 'date' => '', 'lieu' => '', 'lieu_id' => 0];
    foreach ($pdo->query("SELECT id, first_name, last_name, gender, COALESCE(occupation,'') AS job FROM persons WHERE id IN ($in)") as $r) {
        $id = (int) $r['id']; $h = isset($hid[$id]);
        $o[$id] = ['id' => $id, 'first' => $h ? '' : (string) $r['first_name'], 'last' => $h ? '' : (string) $r['last_name'], 'n' => $h ? i18n_t(dgn_mask_label((string) $hid[$id])) : (trim($r['first_name'] . ' ' . mb_strtoupper((string) $r['last_name'])) ?: i18n_t('Sans nom')), 'gender' => (string) $r['gender'], 'metier' => $h ? '' : (string) $r['job'],
            'naissance' => $vide, 'deces' => $vide] + ($h ? ['cachee' => true] : []);
    }
    $sql = "SELECT e.person_id, t.gedcom_tag AS tag, e.date_text, e.year, e.place_id, COALESCE(pl.name,'') AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE e.person_id IN ($in) AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI','CREM') ORDER BY CASE t.gedcom_tag WHEN 'BIRT' THEN 0 WHEN 'DEAT' THEN 0 WHEN 'CREM' THEN 2 ELSE 1 END, COALESCE(e.year,99999), e.id";
    foreach ($pdo->query($sql) as $e) {
        $id = (int) $e['person_id']; if (!isset($o[$id]) || !empty($o[$id]['cachee'])) { continue; } $k = in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true) ? 'naissance' : 'deces'; $c = &$o[$id][$k];
        if (!$c['y'] && $e['year']) { $c['y'] = (int) $e['year']; $c['date'] = trim((string) $e['date_text']) ?: (string) $e['year']; } if (!$c['lieu_id'] && $e['place_id']) { $c['lieu_id'] = (int) $e['place_id']; $c['lieu'] = (string) $e['place']; } unset($c);
    }
    return $o;
}
function apa_ctx(PDO $pdo, array $q): array
{
    require_once __DIR__ . '/diagram_genea.php';
    $pid = safe_int($q['person'] ?? 0); $mate = safe_int($q['mate'] ?? 0); $L = $pid ? dgn_links($pdo) : ['parents' => [], 'children' => []]; $fams = []; $ids = [$pid, $mate, ...apa_ids($q['ids'] ?? '', 200)];
    $par = $L['parents'][$pid] ?? []; $kids = $L['children'][$pid] ?? []; $sib = []; $grands = [];
    foreach ($par as $side => $p) { foreach ($L['children'][$p] ?? [] as $c) { if ($c !== $pid) { $sib[$c] = $c; } } foreach ($L['parents'][$p] ?? [] as $g) { $grands[(int) $g] = $side === 1 ? 'mere' : 'pere'; } }
    $union = static function (array $who) use ($pdo): array { // les couples de ces personnes, avec leur mariage
        if (!$who) { return []; } $in = implode(',', array_map('intval', $who)); $o = [];
        foreach ($pdo->query("SELECT f.id, f.partner1_id AS a, f.partner2_id AS b, e.year, e.date_text, e.place_id, COALESCE(pl.name,'') AS place FROM families f LEFT JOIN events e ON e.family_id=f.id AND e.event_type_id IN (SELECT id FROM event_types WHERE gedcom_tag='MARR') LEFT JOIN places pl ON pl.id=e.place_id
            WHERE f.partner1_id IN ($in) OR f.partner2_id IN ($in) ORDER BY COALESCE(e.year,99999), f.id LIMIT 2000") as $r) { $o[(int) $r['id']] ??= ['a' => (int) $r['a'], 'b' => (int) $r['b'], 'union' => ['y' => (int) $r['year'], 'date' => trim((string) $r['date_text']) ?: ($r['year'] ? (string) $r['year'] : ''), 'lieu' => (string) $r['place'], 'lieu_id' => (int) $r['place_id']]]; }
        return array_values($o);
    };
    $mine = $pid ? $union([$pid]) : []; $theirs = $union(array_slice($kids, 0, 60)); $mates = [];
    foreach ($mine as $u) { $x = $u['a'] === $pid ? $u['b'] : $u['a']; if ($x) { $mates[$x] = $u['union']; } }
    foreach ($theirs as $u) { array_push($ids, $u['a'], $u['b']); }
    $M = apa_minis($pdo, [...$ids, ...$par, ...$kids, ...$sib, ...array_keys($grands), ...array_keys($mates)]); $flou = static fn (array $u, array ...$m) => array_filter($m, static fn ($x) => !empty($x['cachee'])) ? ['y' => 0, 'date' => '', 'lieu' => '', 'lieu_id' => 0] : $u;
    $P = $M[$pid] ?? null;
    if ($P && empty($P['cachee'])) {
        $P['conjoints'] = []; foreach ($mates as $x => $u) { if (isset($M[$x])) { $P['conjoints'][] = $M[$x] + ['union' => $flou($u, $M[$x])]; } }
        $P['enfants'] = []; foreach ($kids as $c) { if (!isset($M[$c])) { continue; } $pp = $L['parents'][$c] ?? []; $un = []; foreach ($theirs as $u) { if ($u['a'] !== $c && $u['b'] !== $c) { continue; } $x = $u['a'] === $c ? $u['b'] : $u['a']; $un[] = $flou($u['union'], $M[$c], $M[$x] ?? []) + ['avec' => ['id' => $x, 'n' => $M[$x]['n'] ?? '']]; } $P['enfants'][] = $M[$c] + ['pere' => (int) ($pp[0] ?? 0), 'mere' => (int) ($pp[1] ?? 0), 'unions' => $un]; }
        usort($P['enfants'], static fn ($a, $b) => ($a['naissance']['y'] ?: 9999) <=> ($b['naissance']['y'] ?: 9999));
        $P['fratrie'] = array_values(array_filter(array_map(static fn ($c) => $M[$c] ?? null, $sib))); $P['grands'] = []; foreach ($grands as $g => $side) { if (isset($M[$g])) { $P['grands'][] = $M[$g] + ['cote' => $side]; } }
        $P['evts'] = []; $s = $pdo->prepare("SELECT t.gedcom_tag AS tag, t.label AS t, e.title, e.year, e.date_text, COALESCE(pl.name,'') AS place, e.description, e.id FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id=CAST(? AS INTEGER) ORDER BY COALESCE(e.year,99999), e.id LIMIT 200"); $s->execute([$pid]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $e) { $P['evts'][] = ['id' => (int) $e['id'], 'tag' => (string) $e['tag'], 't' => (string) ($e['title'] ?: i18n_t((string) $e['t'])), 'y' => (int) $e['year'], 'date' => (string) $e['date_text'], 'lieu' => (string) $e['place'], 'texte' => mb_substr((string) $e['description'], 0, 600)]; }
    }
    $lieu = null; $pl = safe_int($q['place'] ?? 0) ?: (int) ($P['deces']['lieu_id'] ?? 0) ?: (int) ($P['naissance']['lieu_id'] ?? 0);
    if ($pl) { $s = $pdo->prepare('SELECT * FROM places WHERE id=CAST(? AS INTEGER)'); $s->execute([$pl]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); if ($r) { $lieu = ['id' => (int) $r['id'], 'n' => (string) $r['name'], 'dep' => (string) ($r['admin2_code'] ?? ''), 'dep_nom' => (string) $r['county'], 'pays' => (string) $r['country'], 'insee' => (string) ($r['admin4_code'] ?? ''), 'lat' => $r['latitude'] !== null ? (float) $r['latitude'] : null, 'lon' => $r['longitude'] !== null ? (float) $r['longitude'] : null, 'propre' => safe_int($q['place'] ?? 0) ? 1 : 0]; } }
    $gens = []; foreach (apa_ids($q['ids'] ?? '', 200) as $x) { if (isset($M[$x])) { $gens[$x] = $M[$x]; } }
    $vit = 0; if ($pid) { $s = $pdo->prepare('SELECT living_status FROM persons WHERE id=CAST(? AS INTEGER)'); $s->execute([$pid]); $vit = $s->fetchColumn() === 'living' ? 1 : 0; $s->closeCursor(); }
    return ['personne' => $P, 'conjoint' => $M[$mate] ?? null, 'pere' => $P && empty($P['cachee']) && isset($par[0]) ? ($M[$par[0]] ?? null) : null, 'mere' => $P && empty($P['cachee']) && isset($par[1]) ? ($M[$par[1]] ?? null) : null, 'lieu' => $lieu, 'gens' => (object) $gens, 'vivante' => $vit];
}

/* ── écrire ── */
function apa_personne(PDO $pdo, mixed $id): int
{
    $id = safe_int(is_scalar($id) ? $id : 0); if ($id <= 0) { return 0; }
    $s = $pdo->prepare('SELECT living_status FROM persons WHERE id=CAST(? AS INTEGER)'); $s->execute([$id]); $v = $s->fetchColumn(); $s->closeCursor();
    if ($v === false) { throw new LcndaBadInput('Cette fiche n’existe plus : choisis-en une autre.'); } if ($v === 'living') { throw new LcndaBadInput('Cette personne est vivante : une lecture d’archive ne se garde que pour une personne décédée.'); }
    return $id;
}
function apa_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $old = $id ? apa_get($pdo, $id) : null; $f = [];
    if (!$old || isset($d['cle'])) { $f['cle'] = apa_str($d['cle'] ?? '', 24); if (!preg_match('/^[a-z][a-z0-9]{1,23}$/', $f['cle'])) { throw new LcndaBadInput('Choisis d’abord l’archive à lire.'); } }
    foreach (['person_id', 'mate_id'] as $k) { if (array_key_exists($k, $d)) { $x = safe_int(is_scalar($d[$k]) ? $d[$k] : 0); $f[$k] = $old && $x === (int) $old[$k] ? ($x ?: null) : (apa_personne($pdo, $x) ?: null); } }
    foreach (['place_id' => 'places', 'investigation_id' => 'investigations'] as $k => $t) { if (array_key_exists($k, $d)) { $x = safe_int(is_scalar($d[$k]) ? $d[$k] : 0); $f[$k] = $x && record_exists($pdo, $t, $x) ? $x : null; } }
    if (array_key_exists('digest_id', $d)) { $f['digest_id'] = max(0, safe_int($d['digest_id'])); }
    if (array_key_exists('aussi', $d)) { $l = array_values(array_filter(apa_ids(is_array($d['aussi']) ? array_map(static fn ($x) => is_array($x) ? ($x['id'] ?? 0) : $x, $d['aussi']) : $d['aussi'], 12), static fn ($x) => (bool) apa_personne($pdo, $x))); $f['aussi'] = $l ? ',' . implode(',', $l) . ',' : ''; }
    if (array_key_exists('title', $d)) { $f['title'] = apa_str($d['title'], 200); } if (array_key_exists('ou', $d)) { $f['ou'] = in_array($d['ou'], APA_OU, true) ? $d['ou'] : 'auto'; }
    foreach (['v' => 'data_json', 'src' => 'src_json', 'sets' => 'sets_json', 'resume' => 'resume_json'] as $k => $c) { if (array_key_exists($k, $d)) { $f[$c] = apa_enc(apa_net(is_array($d[$k]) ? $d[$k] : [])); } }
    if (!$f) { return ['row' => apa_rows($pdo, [$old])[0] ?? null]; }
    if ($old) { $pdo->prepare('UPDATE archive_readings SET ' . implode(', ', array_map(static fn ($k) => "$k=?", array_keys($f))) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...array_values($f), $id]); }
    else { $pdo->prepare('INSERT INTO archive_readings(' . implode(',', array_keys($f)) . ') VALUES(' . implode(',', array_fill(0, count($f), '?')) . ')')->execute(array_values($f)); $id = (int) $pdo->lastInsertId(); }
    log_change($pdo, 'archive_reading', $id, $old ? 'update' : 'create', 'Lecture d’archive ' . ($old ? 'modifiée' : 'ajoutée') . ' : ' . (($f['title'] ?? '') ?: (string) ($old['title'] ?? $f['cle'] ?? '')));
    $was = $old ? array_intersect_key($old, $f) : null;
    return ['row' => apa_rows($pdo, [apa_get($pdo, $id)])[0] ?? null, 'before' => $was];
}
/** ↶ d'une modification : les colonnes d'avant, telles que apa_save les a rendues */
function apa_revert(PDO $pdo, array $d): array
{
    $r = apa_get($pdo, safe_int($d['id'] ?? 0)); $w = is_array($d['before'] ?? null) ? array_intersect_key($d['before'], $r) : []; unset($w['id'], $w['receipt_json'], $w['created_at'], $w['updated_at']); $now = array_intersect_key($r, $w);
    foreach ($w as $k => $v) { $w[$k] = str_ends_with($k, '_id') ? (safe_int($v) ?: null) : (str_ends_with($k, '_json') ? apa_enc(apa_dec($v)) : mb_substr((string) $v, 0, 400)); } if (array_key_exists('digest_id', $w)) { $w['digest_id'] = (int) $w['digest_id']; }
    if ($w) { $pdo->prepare('UPDATE archive_readings SET ' . implode(', ', array_map(static fn ($k) => "$k=?", array_keys($w))) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...array_values($w), (int) $r['id']]); }
    return ['row' => apa_rows($pdo, [apa_get($pdo, (int) $r['id'])])[0] ?? null, 'before' => $now];
}
/** supprimée : elle reste dans le journal (« ↶ Annuler », « Restaurer ») ; ce qu'elle a écrit dans l'arbre y reste, avec sa source */
function apa_delete(PDO $pdo, array $d): array
{
    $n = 0; foreach (apa_ids($d['ids'] ?? [$d['id'] ?? 0], 200) as $id) { $r = apa_get($pdo, $id); undo_keep($pdo, 'archive_reading', $id, 'Lecture d’archive supprimée : ' . ($r['title'] !== '' ? $r['title'] : $r['cle']), [['archive_readings', 'id=?', [$id]]]); $pdo->prepare('DELETE FROM archive_readings WHERE id=?')->execute([$id]); $n++; }
    return ['deleted' => $n];
}
/** une copie, pour l'autre enquête ou pour repartir d'une ligne qui ressemble : sans ce qui a été rangé */
function apa_copy(PDO $pdo, int $id, int $inv = 0): int
{
    $r = apa_get($pdo, $id); unset($r['id'], $r['created_at'], $r['updated_at']); $r['receipt_json'] = '{}'; if ($inv) { $r['investigation_id'] = $inv; }
    $pdo->prepare('INSERT INTO archive_readings(' . implode(',', array_keys($r)) . ') VALUES(' . implode(',', array_fill(0, count($r), '?')) . ')')->execute(array_values($r));
    return (int) $pdo->lastInsertId();
}

/** la source de ce qui entre dans l'arbre : le registre et sa cote, l'archive, l'image ; ou une source de l'app choisie par l'utilisateur */
function apa_src(array $r): array
{
    $s = apa_dec($r['src_json']); $reg = apa_str($s['reg'] ?? '', 300); $cote = apa_str($s['cote'] ?? '', 200); $t = trim($reg . ($cote !== '' ? ($reg !== '' ? ', ' : '') . $cote : ''));
    return ['source_id' => safe_int($s['sid'] ?? 0), 'title' => $t !== '' ? $t : ((string) $r['title'] !== '' ? (string) $r['title'] : (string) $r['cle']), 'author' => '', 'agency' => apa_str($s['arch'] ?? '', 300), 'year' => '', 'kind' => '', 'media_id' => safe_int($s['mid'] ?? 0), 'url' => apa_str($s['url'] ?? '', 1500)];
}
function apa_page(array $r): string { $s = apa_dec($r['src_json']); return implode(', ', array_filter([apa_str($s['page'] ?? '', 60), ($i = apa_str($s['img'] ?? '', 60)) !== '' ? (preg_match('/^\d/', $i) ? apa_t('image {n}', ['n' => $i]) : $i) : ''])); }
/** ce qui est demandé, remis au propre pour rgd_apply */
function apa_item(array $r, mixed $it): array
{
    $it = is_array($it) ? $it : []; $dest = (string) ($it['dest'] ?? ''); if (!in_array($dest, APA_DESTS, true)) { throw new LcndaBadInput('Dis où ranger cette info.'); }
    $keep = array_intersect_key($it, array_flip(['person_id', 'person', 'event', 'title', 'text', 'quote', 'degree', 'investigation_id', 'ref', 'where', 'conflict', 'related_id', 'related', 'relation', 'to', 'priority', 'variant', 'media_id']));
    return ['dest' => $dest, 'page' => apa_page($r), 'seen' => 1] + $keep;
}
/** ranger une ou plusieurs choses d'un coup (toutes, ou aucune) ; le reçu reste sur la lecture, sous sa conclusion */
function apa_do(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/ranger_dest.php';
    $r = apa_get($pdo, safe_int($d['id'] ?? 0)); $R = apa_dec($r['receipt_json']); $src = apa_src($r); $out = [];
    foreach (array_slice(is_array($d['list'] ?? null) ? $d['list'] : [], 0, 40) as $x) {
        if (!is_array($x)) { continue; } $c = apa_cid($x['c'] ?? ''); $k = apa_cid($x['k'] ?? '');
        if (!empty($R[$c]['f'][$k]['r']) && rgd_alive($pdo, $R[$c]['f'][$k]['r'])) { $out[] = ['c' => $c, 'k' => $k, 'already' => true, 'label' => (string) ($R[$c]['f'][$k]['r']['label'] ?? '')]; continue; }
        $it = apa_item($r, $x['it'] ?? null); foreach (['person_id', 'related_id'] as $p) { if (!empty($it[$p])) { $it[$p] = apa_personne($pdo, $it[$p]); } }
        $got = rgd_apply($pdo, $it, $src); $R[$c]['f'][$k] = ['r' => $got, 'at' => date_ici('Y-m-d H:i'), 'd' => $it['dest']]; unset($R[$c]['non']);
        $out[] = ['c' => $c, 'k' => $k, 'already' => !empty($got['already']), 'label' => (string) $got['label'], 'person_id' => (int) $got['person_id'], 'open' => $got['open']];
    }
    $pdo->prepare('UPDATE archive_readings SET receipt_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([apa_enc($R, 4000000), (int) $r['id']]);
    return ['done' => $out, 'row' => apa_rows($pdo, [apa_get($pdo, (int) $r['id'])])[0] ?? null];
}
function apa_cid(mixed $v): string { $s = is_scalar($v) ? (string) $v : ''; if (!preg_match('/^[a-z][a-z0-9_-]{0,59}$/i', $s)) { throw new LcndaBadInput('Demande inconnue.'); } return $s; }
/** ↶ exactement ce que disent ces reçus ; ce que tu as changé toi-même depuis reste (kept) */
function apa_undo(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/ranger_dest.php';
    $r = apa_get($pdo, safe_int($d['id'] ?? 0)); $R = apa_dec($r['receipt_json']); $kept = []; $n = 0;
    foreach (array_reverse(array_slice(is_array($d['list'] ?? null) ? $d['list'] : [], 0, 40)) as $x) {
        $c = apa_cid(is_array($x) ? ($x['c'] ?? '') : ''); $k = apa_cid($x['k'] ?? ''); $f = $R[$c]['f'][$k] ?? null; if (!$f) { continue; }
        if (!empty($f['r']['neg'])) { require_once __DIR__ . '/enquetes_plus.php'; $q = $pdo->prepare('SELECT 1 FROM investigation_negatives WHERE id=?'); $q->execute([(int) $f['r']['neg']]); if ($q->fetchColumn()) { enqp_post($pdo, ['op' => 'delete_negative', 'id' => (int) $f['r']['neg']]); } unset($R[$c]['f'][$k], $R[$c]['vu']); if (empty($R[$c]['f'])) { unset($R[$c]['f']); } if (empty($R[$c])) { unset($R[$c]); } $n++; continue; }
        $g = rgd_undo($pdo, is_array($f['r'] ?? null) ? $f['r'] : []); if ($g) { array_push($kept, ...$g); continue; } unset($R[$c]['f'][$k]); if (empty($R[$c]['f'])) { unset($R[$c]['f']); } if (empty($R[$c])) { unset($R[$c]); } $n++;
    }
    $pdo->prepare('UPDATE archive_readings SET receipt_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([apa_enc($R, 4000000), (int) $r['id']]);
    return ['undone' => $n, 'kept' => $kept, 'row' => apa_rows($pdo, [apa_get($pdo, (int) $r['id'])])[0] ?? null];
}
/** deux fiches n'en font plus qu'une (merge_people) : « montrée aussi sur » suit ; person_id et mate_id suivent tout seuls, les reçus et les valeurs dans rgd_before_merge */
function apa_before_merge(PDO $pdo, int $to, int $from): void
{
    if (!apa_ready($pdo)) { return; } $s = $pdo->prepare('SELECT id, aussi FROM archive_readings WHERE aussi LIKE ?'); $s->execute(["%,$from,%"]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    foreach ($rows as $r) { $l = array_values(array_unique(array_map(static fn ($x) => $x === $from ? $to : $x, apa_ids($r['aussi'])))); $pdo->prepare('UPDATE archive_readings SET aussi=? WHERE id=?')->execute([$l ? ',' . implode(',', $l) . ',' : '', (int) $r['id']]); }
}
/** « cherché, rien trouvé » : une ligne dans « 🚫 Recherches sans résultat » de l'enquête ; le reçu garde son numéro, ↶ l'enlève */
function apa_vu(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/enquetes_plus.php';
    $r = apa_get($pdo, safe_int($d['id'] ?? 0)); $R = apa_dec($r['receipt_json']); $s = apa_dec($r['src_json']); $c = apa_cid($d['c'] ?? ''); $k = apa_cid($d['k'] ?? ''); $inv = safe_int($d['investigation_id'] ?? 0);
    if (!$inv || !enqp_inv_exists($pdo, $inv)) { throw new LcndaBadInput('Cette enquête n’existe plus : choisis-en une autre.'); }
    if (!empty($R[$c]['f'][$k]['r']['neg'])) { return ['already' => true, 'row' => apa_rows($pdo, [$r])[0] ?? null]; }
    $or = static fn (string $a, string $b): string => ($x = apa_str($d[$a] ?? '', 300)) !== '' ? $x : apa_str($s[$b] ?? '', 300);
    $cote = $or('cote', 'cote'); $repo = $or('repository', 'arch'); if ($cote === '' && $repo === '') { $repo = $or('title', 'reg'); } if ($cote === '' && $repo === '') { throw new LcndaBadInput('Écris d’abord la cote ou le dépôt que tu as parcouru.'); }
    enqp_ensure($pdo); $n = (int) enqp_post($pdo, ['op' => 'save_negative', 'investigation_id' => $inv, 'repository' => $repo, 'cote' => $cote, 'year_from' => safe_int($d['year_from'] ?? 0), 'year_to' => safe_int($d['year_to'] ?? 0), 'note' => apa_str($d['note'] ?? '', 4000)])['id'];
    $R[$c]['vu'] = 1; $R[$c]['f'][$k] = ['r' => ['label' => apa_t('Noté : cherché, rien trouvé'), 'person_id' => 0, 'neg' => $n], 'at' => date_ici('Y-m-d H:i'), 'd' => 'vu'];
    $pdo->prepare('UPDATE archive_readings SET receipt_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([apa_enc($R, 4000000), (int) $r['id']]);
    return ['negative' => $n, 'row' => apa_rows($pdo, [apa_get($pdo, (int) $r['id'])])[0] ?? null];
}
/** « non merci », piste fermée ou rouverte, note : l'état d'une conclusion */
function apa_etat(PDO $pdo, array $d): array
{
    $r = apa_get($pdo, safe_int($d['id'] ?? 0)); $R = apa_dec($r['receipt_json']); $c = apa_cid($d['c'] ?? ''); $was = array_intersect_key($R[$c] ?? [], array_flip([...APA_FLAGS, 'note']));
    foreach (APA_FLAGS as $k) { if (array_key_exists($k, $d)) { if (empty($d[$k])) { unset($R[$c][$k]); } else { $R[$c][$k] = 1; } } } if (array_key_exists('note', $d)) { $R[$c]['note'] = apa_str($d['note'], 1000); if ($R[$c]['note'] === '') { unset($R[$c]['note']); } }
    if (empty($R[$c])) { unset($R[$c]); }
    $pdo->prepare('UPDATE archive_readings SET receipt_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([apa_enc($R, 4000000), (int) $r['id']]);
    return ['row' => apa_rows($pdo, [apa_get($pdo, (int) $r['id'])])[0] ?? null, 'was' => (object) $was];
}
/** avant de proposer : ce que la fiche dit déjà d'une naissance, d'un décès, d'un mariage → [{state: new|same|fill|other, says}] */
function apa_deja(PDO $pdo, array $l): array
{
    require_once __DIR__ . '/ranger_dest.php'; $o = []; $t = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY is_custom, id LIMIT 1');
    foreach (array_slice($l, 0, 60) as $x) { $x = is_array($x) ? $x : []; $t->execute([apa_str($x['tag'] ?? '', 10)]); $ty = (int) $t->fetchColumn(); $t->closeCursor(); $o[] = $ty && safe_int($x['qui'] ?? 0) ? rgd_unique_now($pdo, safe_int($x['qui']), $ty, apa_str($x['date'] ?? '', 120), apa_str($x['lieu'] ?? '', 200), safe_int($x['avec'] ?? 0)) : ['state' => 'new', 'says' => '', 'doc' => '']; }
    return ['list' => $o];
}

/* ── dans une enquête : un bloc { kind: 'archive', rid } ; la lecture n'est écrite qu'une fois ── */
/** le bloc, remis au propre (lib/enquetes_plus.php) */
function apa_one(array $c, array &$out): void { $out['rid'] = max(0, safe_int($c['rid'] ?? 0)); if (!empty($c['cle']) && preg_match('/^[a-z][a-z0-9]{1,23}$/', (string) $c['cle'])) { $out['cle'] = (string) $c['cle']; } foreach (['ferme', 'bin'] as $k) { if (!empty($c[$k])) { $out[$k] = true; } } } // ferme : une piste y est fermée → « 🗑 Ce que j'ai écarté » (fd_bin_block)
/** 🗂 dans un modèle d'enquête : quelle archive lire, jamais la ligne de quelqu'un */
function apa_model(PDO $pdo, array $c): array
{
    if (empty($c['cle']) && !empty($c['rid']) && apa_ready($pdo)) { $s = $pdo->prepare('SELECT cle FROM archive_readings WHERE id=CAST(? AS INTEGER)'); $s->execute([(int) $c['rid']]); $k = (string) $s->fetchColumn(); $s->closeCursor(); if ($k !== '') { $c['cle'] = $k; } }
    return array_intersect_key($c, array_flip(['id', 'kind', 'title', 'icon', 'color', 'fold', 'cle'])) + ['rid' => 0];
}
/** 🔒 l'enquête en consultation : un bloc dont la lecture est cachée aux invités se tait, son titre aussi */
function apa_kiosk_inv(PDO $pdo, array $custom): array
{
    $de = static fn ($c): int => is_array($c) && ($c['kind'] ?? '') === 'archive' ? (int) ($c['rid'] ?? 0) : 0; $ids = array_values(array_filter(array_map($de, $custom))); if (!$ids) { return $custom; }
    $vus = array_flip(array_map('intval', array_column(apa_list($pdo, ['ids' => implode(',', $ids)])['rows'], 'id')));
    return array_map(static fn ($c) => $de($c) && !isset($vus[$de($c)]) ? ['id' => (string) ($c['id'] ?? ''), 'kind' => 'archive', 'title' => '', 'icon' => '🔒', 'rid' => 0, 'hid' => 1] : $c, $custom);
}
/** mettre une lecture dans une enquête (0 : une nouvelle, avec ce titre) */
function apa_into(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/enquetes_plus.php';
    $r = apa_get($pdo, safe_int($d['id'] ?? 0)); $inv = safe_int($d['investigation_id'] ?? 0); $new = 0;
    if (!$inv) { $t = apa_str($d['title'] ?? '', 200); if ($t === '') { throw new LcndaBadInput('Donne un titre à l’enquête.'); } if (!(int) $r['person_id']) { throw new LcndaBadInput('Choisis d’abord la personne de cette lecture.'); } $inv = $new = (int) save_investigation($pdo, ['person_id' => (int) $r['person_id'], 'title' => $t, 'question' => ''])['id']; }
    if (!enqp_inv_exists($pdo, $inv)) { throw new LcndaBadInput('Cette enquête n’existe plus : choisis-en une autre.'); }
    enqp_ensure($pdo); $p = enqp_perso($pdo, $inv); $p['custom'] = is_array($p['custom'] ?? null) ? $p['custom'] : [];
    foreach ($p['custom'] as $c) { if (is_array($c) && ($c['kind'] ?? '') === 'archive' && (int) ($c['rid'] ?? 0) === (int) $r['id']) { return ['investigation_id' => $inv, 'block' => (string) $c['id'], 'created' => 0, 'already' => true]; } }
    $bid = 'c_' . bin2hex(random_bytes(6)); $p['custom'][] = ['id' => $bid, 'kind' => 'archive', 'title' => apa_str($d['bloc'] ?? $r['title'], 80), 'icon' => apa_str($d['icon'] ?? '🗃', 8), 'rid' => (int) $r['id']];
    enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => $inv, 'perso' => $p]); $was = (int) $r['investigation_id'];
    if (!$was) { $pdo->prepare('UPDATE archive_readings SET investigation_id=? WHERE id=?')->execute([$inv, (int) $r['id']]); }
    return ['investigation_id' => $inv, 'block' => $bid, 'created' => $new ? 1 : 0, 'was' => $was];
}
/** ↶ de apa_into : le bloc s'en va, l'enquête faite exprès aussi si elle est restée vide */
function apa_out(PDO $pdo, array $d): array
{
    require_once __DIR__ . '/enquetes_plus.php'; $inv = safe_int($d['investigation_id'] ?? 0); $bid = apa_str($d['block'] ?? '', 40);
    if ($inv && enqp_inv_exists($pdo, $inv)) {
        $p = enqp_perso($pdo, $inv); $rest = array_values(array_filter(is_array($p['custom'] ?? null) ? $p['custom'] : [], static fn ($c) => !(is_array($c) && ($c['kind'] ?? '') === 'archive' && (string) ($c['id'] ?? '') === $bid)));
        if (count($rest) !== count($p['custom'] ?? [])) { $p['custom'] = $rest; if (is_array($p['pieces']['nums'] ?? null)) { unset($p['pieces']['nums']['c:' . $bid]); } enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => $inv, 'perso' => $p]); }
        if (!empty($d['id'])) { $pdo->prepare('UPDATE archive_readings SET investigation_id=? WHERE id=? AND investigation_id=?')->execute([safe_int($d['was'] ?? 0) ?: null, safe_int($d['id']), $inv]); }
        if (!empty($d['created']) && !$rest) { $s = $pdo->prepare('SELECT (SELECT count(*) FROM investigation_items WHERE investigation_id=:i) + (SELECT count(*) FROM investigation_media WHERE investigation_id=:i)'); $s->execute([':i' => $inv]); if (!(int) $s->fetchColumn() && function_exists('delete_investigation')) { delete_investigation($pdo, ['id' => $inv]); } }
    }
    return ['ok' => true];
}

function apa_write(PDO $pdo, array $d): array
{
    apa_ensure($pdo);
    $own = !$pdo->inTransaction(); if ($own) { if (function_exists('begin_write_transaction')) { begin_write_transaction($pdo); } else { $pdo->beginTransaction(); } }
    try {
        $r = match ((string) ($d['op'] ?? '')) {
            'save' => apa_save($pdo, $d), 'revert' => apa_revert($pdo, $d), 'delete' => apa_delete($pdo, $d), 'copy' => ['row' => apa_rows($pdo, [apa_get($pdo, apa_copy($pdo, safe_int($d['id'] ?? 0)))])[0] ?? null],
            'do' => apa_do($pdo, $d), 'undo' => apa_undo($pdo, $d), 'etat' => apa_etat($pdo, $d), 'vu' => apa_vu($pdo, $d), 'into' => apa_into($pdo, $d), 'out' => apa_out($pdo, $d), default => throw new LcndaBadInput('Demande inconnue.'),
        };
        if ($own) { $pdo->commit(); }
        return $r;
    } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
}

function apa_dispatch(PDO $pdo, string $action, bool $isWrite, array $d): never
{
    try {
        if ($action !== 'apa_list' && apa_guest()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
        $r = match (true) {
            $isWrite && $action === 'apa_write' => apa_write($pdo, $d),
            !$isWrite && $action === 'apa_list' => apa_list($pdo, $_GET),
            !$isWrite && $action === 'apa_ctx' => apa_ctx($pdo, $_GET),
            !$isWrite && $action === 'apa_deja' => apa_deja($pdo, apa_json($_GET['p'] ?? '')),
            !$isWrite && $action === 'apa_revue' => apa_revue($pdo, apa_str($_GET['cle'] ?? '', 24), (array) (apa_reglages(apa_json($_GET['r'] ?? '')) ?? [])),
            !$isWrite && $action === 'apa_question' => apa_question($pdo, apa_str($_GET['q'] ?? '', 40), (array) (apa_reglages(apa_json($_GET['p'] ?? '')) ?? [])),
            default => throw new LcndaBadInput('Demande inconnue.'),
        };
        json_response($r);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 400); }
}
/** une question d'une lecture (lecture seule) */
function apa_question(PDO $pdo, string $q, array $p): array
{
    $f = apa_fonctions('questions')[$q] ?? null; if (!$f) { throw new LcndaBadInput('Cette question n’existe pas.'); }
    return $f($pdo, $p);
}
