<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🧾 « La mort vue par le fisc » : la ligne d'un mort dans la table des décès (avant 1825) ou des successions et absences
 * (à partir de 1825) du bureau de l'enregistrement. Au bout de la ligne : « néant » (certificat d'indigence), une déclaration
 * de succession, ou rien (la personne n'est pas dans la table). Écran : assets/js/heritage-blocs-fisc.js, maquette :
 * docs/design/la-mort-vue-par-le-fisc.html, essai : tests/test-fisc-deces.js.
 *
 *  - dans une enquête : un bloc riche (sorte « fisc ») gardé avec la page (investigation_extras.perso → custom), vérifié ici (fd_one) ;
 *  - sur la fiche d'une personne : les blocs d'enquête « sur la fiche » ou « aux deux endroits » (écrits une fois, montrés deux fois),
 *    et ceux qui ne tiennent à aucune enquête : table person_fisc, créée au premier enregistrement (jamais à la lecture) ;
 *  - 🗂 les pièces d'une enquête (ses images, ses blocs fisc) ont un numéro (perso.pieces) : P1, P2… Un numéro donné ne change plus
 *    (réglage), même si une pièce est retirée. Une lecture calcule les numéros sans rien écrire (fd_pieces) ;
 *  - 🚫 « Il n'est pas dans la table » : la recherche est notée toute seule dans « Recherches sans résultat » (fd_sync_neg) ;
 *  - 🧭 « néant » et la piste « Déclaration de succession » fermée : ni le plan de recherche ni « Où chercher » ne la proposent
 *    plus (fd_state_of, fd_closed_map). « Néant » ne vaut que pour ce bureau : un testament ou un acte de notaire peut exister.
 * Rien n'est envoyé en ligne. En consultation (kiosque, appareil invité) : lecture seule ; rien d'une personne vivante ou confidentielle.
 */

const FD_KINDS = ['fisc'];
const FD_ST = ['neant', 'decl', 'abs'];
const FD_CLOSE = ['succ', 'inv', 'test'];                          // les trois pistes que « néant » peut fermer
const FD_SHOW = ['img', 'ref', 'txt', 'nom', 'pis', 'sauf'];
const FD_TEXT = ['arch' => 120, 'tab' => 120, 'bureau' => 120, 'cote' => 120, 'img' => 60, 'yrs' => 40, 'lu' => 120, 'cert' => 80, 'par' => 120, 'ddecl' => 80, 'num' => 40, 'val' => 80,
    'mot' => 80, 'veuf' => 160, 'her' => 120, 'test' => 80, 'scel' => 80, 'tut' => 160, 'age' => 20, 'acte' => 120, 'liste' => 120, 'index' => 120, 'ptitre' => 160, 'dit' => 3000, 'concl' => 3000];
const FD_MAX_NUM = 999;

function fd_need(): void
{
    if (!function_exists('enqb_mini')) { require_once __DIR__ . '/enquete_blocs.php'; }
}
/** les champs du bloc, bornés ; $refs reçoit l'image (son fichier est relu dans la base) */
function fd_clean(array $c, array &$refs): array
{
    $o = ['st' => in_array($c['st'] ?? '', FD_ST, true) ? (string) $c['st'] : ''];
    foreach (FD_TEXT as $k => $max) { $o[$k] = trim(enqp_str($c[$k] ?? '', $max)); }
    $o['p'] = enqp3_person($c['p'] ?? null) ?: ['id' => 0, 'n' => ''];
    $o['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $o['f'] = '';
    foreach (['iw', 'ih'] as $k) { $o[$k] = max(0, min(30000, (int) ($c[$k] ?? 0))); }
    $o['crop'] = enqp3_crop($c['crop'] ?? null);
    $o['ou'] = in_array($c['ou'] ?? '', ['enq', 'fiche', 'deux'], true) ? (string) $c['ou'] : 'enq';
    $o['coul'] = preg_match('~^#[0-9a-fA-F]{6}$~', (string) (is_scalar($c['coul'] ?? '') ? $c['coul'] ?? '' : '')) ? (string) $c['coul'] : '';
    $o['fer'] = in_array($c['fer'] ?? '', ['seul', 'prop', 'non'], true) ? (string) $c['fer'] : 'seul';
    $o['typ'] = ($c['typ'] ?? '') === 'autre' ? 'autre' : 'lecture';
    $yes = static fn($v) => !($v === false || $v === 0 || $v === '0' || $v === 'false' || $v === '');
    $o['show'] = []; foreach (FD_SHOW as $k) { $o['show'][$k] = $yes($c['show'][$k] ?? true); }
    $o['cl'] = []; foreach (FD_CLOSE as $k) { $o['cl'][$k] = $yes($c['cl'][$k] ?? true); }
    $re = []; foreach (FD_CLOSE as $k) { $v = (int) (is_array($c['re'] ?? null) && is_scalar($c['re'][$k] ?? 0) ? $c['re'][$k] ?? 0 : 0); if ($v === 1 || $v === 2) { $re[$k] = $v; } }
    $o['re'] = (object) $re;                                      // 1 : rouverte ou gardée ouverte, 2 : fermée à la main
    foreach (['vid', 'nid', 'dig'] as $k) { $o[$k] = max(0, (int) (is_scalar($c[$k] ?? 0) ? $c[$k] ?? 0 : 0)); } // la variante rangée, la recherche sans résultat, le dépouillement d'où il vient
    $o['xv'] = [];                                                 // 🗓 après 1825 : les cases à toi (nom, piste, ce qui est écrit)
    foreach (array_slice(is_array($c['xv'] ?? null) ? $c['xv'] : [], 0, 20) as $x) { if (is_array($x) && trim(enqp_str($x['n'] ?? '', 60)) !== '') { $o['xv'][] = ['n' => trim(enqp_str($x['n'] ?? '', 60)), 'p' => trim(enqp_str($x['p'] ?? '', 300)), 'v' => trim(enqp_str($x['v'] ?? '', 160))]; } }
    $ind = [];                                                     // 🪙 « néant » : les indices cochés (la valeur : l'année, ou 1)
    foreach (array_slice(is_array($c['ind'] ?? null) ? $c['ind'] : [], 0, 30, true) as $k => $v) { if (preg_match('~^[a-z][a-z0-9_]{0,23}$~', (string) $k) && trim(enqp_str($v, 20)) !== '') { $ind[$k] = trim(enqp_str($v, 20)); } }
    $o['ind'] = (object) $ind;
    $o['bin'] = !empty($c['bin']);                                 // « 🗑 Ce que j'ai écarté » a déjà été ajouté pour lui (une seule fois)
    return $o;
}
/** le bloc d'une enquête, revu (lib/enquetes_plus.php, enqp_custom_one) */
function fd_one(array $c, array &$out, array &$refs): void
{
    $out = array_intersect_key($out, array_flip(['id', 'kind', 'title', 'icon', 'color', 'fold'])) + fd_clean($c, $refs);
}
/** le nom du fichier de l'image : celui de la base */
function fd_fix(array &$c, array $rows): void
{
    if (($c['kind'] ?? 'fisc') !== 'fisc' || !array_key_exists('mid', $c)) { return; }
    $r = $rows[(int) $c['mid']] ?? null;
    if ($r && (string) $r['filename'] !== '') { $c['f'] = (string) $r['filename']; } else { $c['mid'] = 0; $c['f'] = ''; $c['crop'] = null; }
}
function fd_mids(array $c): array
{
    return ($c['kind'] ?? '') === 'fisc' ? [(int) ($c['mid'] ?? 0)] : [];
}
/** 🔒 en consultation : rien d'une personne vivante ou confidentielle ; une image privée s'en va */
function fd_kiosk(array $c, callable $mini, array $priv): array
{
    if (($c['kind'] ?? '') !== 'fisc') { return $c; }
    $pid = (int) ($c['p']['id'] ?? 0);
    if ($pid) { $m = $mini($pid); if (!$m || (int) $m['id'] === 0) { return fd_blank($c); } }
    if (!empty($priv[(int) ($c['mid'] ?? 0)])) { $c['mid'] = 0; $c['f'] = ''; $c['crop'] = null; }
    return $c;
}
/** le bloc vidé : il reste « 🔒 masqué », sans un mot de la ligne */
function fd_blank(array $c): array
{
    $refs = [];
    return ['id' => (string) ($c['id'] ?? ''), 'kind' => 'fisc', 'title' => '', 'icon' => '🔒', 'hid' => 1] + fd_clean([], $refs);
}
/** 🗂 dans un modèle d'enquête : les réglages du bloc, pas la ligne (elle ne parle que d'une personne) */
function fd_model(array $c): array
{
    $refs = [];
    return array_intersect_key($c, array_flip(['id', 'kind', 'title', 'icon', 'color', 'fold', 'ou', 'coul', 'fer', 'typ', 'show', 'cl', 'mot'])) + fd_clean([], $refs);
}
/** 🔒 la page d'une enquête en consultation : si sa personne est vivante ou confidentielle, ses blocs aussi se taisent */
function fd_kiosk_inv(PDO $pdo, int $id, array $custom): array
{
    if (!array_filter($custom, static fn($c) => is_array($c) && ($c['kind'] ?? '') === 'fisc')) { return $custom; }
    fd_need();
    $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$id]); $pid = (int) $s->fetchColumn(); $s->closeCursor();
    $m = $pid ? enqb_mini($pdo, $pid) : null;
    if ($m && (int) $m['id'] !== 0) { return $custom; }
    return array_map(static fn($c) => is_array($c) && ($c['kind'] ?? '') === 'fisc' && !(int) ($c['p']['id'] ?? 0) ? fd_blank($c) : $c, $custom);
}

/* ═════════ les pistes fermées ═════════ */
/** celles que cette ligne ferme : « néant » seulement, selon le réglage et ce que l'utilisateur a rouvert ou fermé */
function fd_closed(array $c): array
{
    if (($c['st'] ?? '') !== 'neant' || ($c['fer'] ?? 'seul') === 'non') { return []; }
    $re = (array) ($c['re'] ?? []); $out = [];
    foreach (FD_CLOSE as $k) {
        $r = (int) ($re[$k] ?? 0);
        if ($r === 2 || ($r !== 1 && ($c['fer'] ?? 'seul') === 'seul' && ($c['cl'][$k] ?? true))) { $out[] = $k; }
    }
    return $out;
}
/** toutes les lignes du fisc de la base : [personne => [bloc, …]] ; $pid : une seule personne. Une lecture ne crée rien. */
function fd_all(PDO $pdo, int $pid = 0): array
{
    $out = [];
    if (db_table_exists($pdo, 'investigation_extras')) {
        try {
            $sql = "SELECT e.investigation_id, e.perso, i.person_id, i.title FROM investigation_extras e JOIN investigations i ON i.id=e.investigation_id WHERE instr(e.perso, '\"kind\":\"fisc\"') > 0";
            $s = $pdo->prepare($sql . ($pid ? " AND (i.person_id=? OR instr(e.perso, ?) > 0)" : '') . ' ORDER BY e.investigation_id');
            $s->execute($pid ? [$pid, '"p":{"id":' . $pid . ','] : []);
            $rows = $s->fetchAll(PDO::FETCH_ASSOC);
        } catch (Throwable $_) { $rows = []; }
        foreach ($rows as $r) {
            $perso = json_decode((string) $r['perso'], true);
            foreach (is_array($perso['custom'] ?? null) ? $perso['custom'] : [] as $c) {
                if (!is_array($c) || ($c['kind'] ?? '') !== 'fisc' || !in_array($c['st'] ?? '', FD_ST, true)) { continue; }
                $who = (int) ($c['p']['id'] ?? 0) ?: (int) $r['person_id'];
                if ($pid && $who !== $pid) { continue; }
                $out[$who][] = ['src' => 'inv', 'inv' => (int) $r['investigation_id'], 'title' => (string) $r['title'], 'id' => (string) ($c['id'] ?? ''), 'c' => $c, 'perso' => $perso];
            }
        }
    }
    if (db_table_exists($pdo, 'person_fisc')) {
        $s = $pdo->prepare('SELECT id, person_id, data_json FROM person_fisc' . ($pid ? ' WHERE person_id=?' : '') . ' ORDER BY id'); $s->execute($pid ? [$pid] : []);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $c = json_decode((string) $r['data_json'], true);
            if (is_array($c) && in_array($c['st'] ?? '', FD_ST, true)) { $out[(int) $r['person_id']][] = ['src' => 'row', 'inv' => 0, 'title' => '', 'id' => (int) $r['id'], 'c' => $c, 'perso' => null]; }
        }
    }
    return $out;
}
/** ce que le fisc dit de cette personne : 'decl' (une déclaration existe), 'neant', 'abs' ou '' ; et les pistes fermées */
function fd_state(array $list): array
{
    $st = ''; $closed = [];
    foreach ($list as $x) { $s = (string) $x['c']['st']; if ($s === 'decl') { return ['st' => 'decl', 'closed' => []]; } if ($s === 'neant' || $st === '') { $st = $s; } $closed = array_merge($closed, fd_closed($x['c'])); }
    return ['st' => $st, 'closed' => array_values(array_unique($closed))];
}
function fd_state_of(PDO $pdo, int $pid): array
{
    return $pid > 0 ? fd_state(fd_all($pdo, $pid)[$pid] ?? []) : ['st' => '', 'closed' => []];
}
/** [personne => [piste => true]] : les pistes que le fisc a fermées (« Où chercher », lib/research_gaps.php) */
function fd_closed_map(PDO $pdo): array
{
    $out = [];
    foreach (fd_all($pdo) as $pid => $list) { $s = fd_state($list); if ($s['closed']) { $out[(int) $pid] = array_fill_keys($s['closed'], true); } }
    return $out;
}

/* ═════════ la personne : ce qu'il faut pour écrire les phrases ═════════ */
function fd_first(string $s): string
{
    return trim((string) (preg_split('~[\s,]+~u', trim($s))[0] ?? ''));
}
/** son prénom, son sexe, sa mort ; sa femme ou son mari ; les écritures de son nom déjà rangées. Vivant ou confidentiel en consultation : rien */
function fd_who(PDO $pdo, int $pid): ?array
{
    fd_need();
    $p = enqb_person($pdo, $pid); if (!$p) { return null; }
    if (enqb_kiosk() && ($p['living'] || $p['private'])) { return ['id' => 0, 'hid' => 1]; }
    $s = $pdo->prepare("SELECT e.date_text, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=? AND t.gedcom_tag IN ('DEAT','BURI','CREM') ORDER BY CASE t.gedcom_tag WHEN 'DEAT' THEN 0 ELSE 1 END, e.id");
    $s->execute([$pid]); $dt = ''; $dy = 0;
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $y = enqb_year($r['date_text'], $r['year']); if ($y || trim((string) $r['date_text']) !== '') { $dt = trim((string) $r['date_text']); $dy = $y; break; } }
    $sp = [];
    $s = $pdo->prepare('SELECT CASE WHEN partner1_id=? THEN partner2_id ELSE partner1_id END AS o FROM families WHERE partner1_id=? OR partner2_id=? ORDER BY id'); $s->execute([$pid, $pid, $pid]);
    foreach (array_unique(array_filter(array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)))) as $o) {
        $m = enqb_mini($pdo, $o); $q = $m && (int) $m['id'] ? enqb_person($pdo, $o) : null;
        if ($q && $q['name'] !== '') { $sp[] = ['id' => $o, 'n' => $q['name'], 'gender' => $q['gender'], 'dy' => (int) $q['death']]; }
    }
    $v = $pdo->prepare('SELECT id, type, first_name, last_name, date_text, source_note FROM name_variants WHERE person_id=? ORDER BY position, id'); $v->execute([$pid]); $kiosk = enqb_kiosk();
    if (!function_exists('enqb2_spellings')) { require_once __DIR__ . '/enquete_blocs2.php'; } if (!function_exists('rfr_phon')) { require_once __DIR__ . '/recherche_fr.php'; }
    $k = $pdo->prepare('SELECT DISTINCT c.child_id FROM family_children c JOIN families f ON f.id=c.family_id WHERE f.partner1_id=? OR f.partner2_id=? LIMIT 30'); $k->execute([$pid, $pid]); $kids = [];
    foreach (array_map('intval', $k->fetchAll(PDO::FETCH_COLUMN)) as $o) { $q = enqb_person($pdo, $o); if (!$q || (enqb_kiosk() && ($q['living'] || $q['private']))) { continue; } $kids[] = ['id' => $o, 'by' => (int) $q['birth'], 'dy' => (int) $q['death']]; }
    return ['kids' => $kids, 'id' => $p['id'], 'first' => fd_first($p['first']), 'given' => trim((string) $p['first']), 'last' => $p['last'], 'same' => array_slice(enqb2_spellings((string) $p['last']), 0, 3) /* au même son : la recherche les essaie déjà */, 'n' => $p['name'], 'gender' => $p['gender'], 'dt' => $dt, 'dy' => $dy, 'by' => (int) $p['birth'], 'living' => $p['living'] ? 1 : 0, 'private' => $p['private'] ? 1 : 0, 'sp' => $sp,
        'vars' => array_map(static fn($r) => ['id' => (int) $r['id'], 'type' => (string) $r['type'], 'last' => trim((string) $r['last_name']), 'first' => trim((string) $r['first_name'])] + ($kiosk ? [] : ['d' => (string) $r['date_text'], 's' => (string) $r['source_note']]), $v->fetchAll(PDO::FETCH_ASSOC))];
}

/* ═════════ la fiche d'une personne ═════════ */
/** pour person_detail : les lignes du fisc de cette personne (on : montrée sur la fiche) ; [] s'il n'y en a pas */
function fd_of_person(PDO $pdo, int $pid): array
{
    try {
        $list = fd_all($pdo, $pid)[$pid] ?? []; if (!$list) { return []; }
        fd_need();
        $who = fd_who($pdo, $pid); if (!$who || !$who['id']) { return []; }
        $sealed = function_exists('enqm_sealed_ids') ? enqm_sealed_ids($pdo) : []; $kiosk = enqb_kiosk();
        $rows = enqp_media_rows($pdo, array_map(static fn($x) => (int) ($x['c']['mid'] ?? 0), $list)); $priv = [];
        if ($kiosk) { if (!function_exists('ep_media_private')) { require_once __DIR__ . '/enquete_photo.php'; } $priv = ep_media_private($pdo, array_keys($rows)); }
        $out = [];
        foreach ($list as $x) {
            if ($x['src'] === 'inv' && isset($sealed[$x['inv']])) { continue; } // 🔐 une enquête protégée ou confidentielle ne se montre pas ailleurs
            $refs = []; $c = ['id' => (string) $x['id'], 'kind' => 'fisc', 'title' => enqp_str($x['c']['title'] ?? '', 80), 'icon' => enqp_str($x['c']['icon'] ?? '', 8)] + fd_clean($x['c'], $refs);
            fd_fix($c, $rows); if ($kiosk) { $c = fd_kiosk($c, static fn(int $id) => enqb_mini($pdo, $id), $priv); }
            $P = $x['src'] === 'inv' ? fd_pieces($pdo, $x['inv'], $x['perso']) : null; $n = 0;
            foreach ($P['list'] ?? [] as $pc) { if ($pc['k'] === 'c:' . $x['id']) { $n = $pc['n']; } }
            $out[] = ['src' => $x['src'], 'inv' => $x['inv'], 'title' => $x['title'], 'id' => $x['id'], 'c' => $c, 'n' => $n, 'st' => $P['st'] ?? 'P', 'on' => $x['src'] === 'row' || $c['ou'] !== 'enq' ? 1 : 0];
        }
        return $out ? ['who' => $who, 'list' => $out] : [];
    } catch (Throwable $_) { return []; }
}

/* ═════════ 🗂 les pièces d'une enquête et leur numéro ═════════ */
/** les pièces, dans l'ordre où elles sont arrivées : ses images et documents, puis ses blocs fisc (sans ceux « pas dans la table ») */
function fd_piece_keys(PDO $pdo, int $id, array $perso): array
{
    $s = $pdo->prepare('SELECT media_id FROM investigation_media WHERE investigation_id=? ORDER BY id'); $s->execute([$id]);
    $keys = array_map(static fn($m) => 'm:' . (int) $m, $s->fetchAll(PDO::FETCH_COLUMN));
    foreach (is_array($perso['custom'] ?? null) ? $perso['custom'] : [] as $c) { if (is_array($c) && (($c['kind'] ?? '') === 'fisc' && in_array($c['st'] ?? '', ['neant', 'decl'], true) || ($c['kind'] ?? '') === 'archive' && !empty($c['rid']))) { $keys[] = 'c:' . $c['id']; } } // 🗃 et ses lectures d'archives (lib/archives_parlent.php)
    return array_values(array_unique($keys));
}
/** {st : P|L|N (P9, Pièce 9, n° 9), fix : un numéro donné ne change plus, nums : [pièce => n°]} */
function fd_pieces_clean($p): array
{
    $p = is_array($p) ? $p : []; $nums = [];
    foreach (is_array($p['nums'] ?? null) ? array_slice($p['nums'], 0, 2000, true) : [] as $k => $n) { if (preg_match('~^(?:m:\d{1,9}|c:c_[A-Za-z0-9]{1,40})$~', (string) $k) && is_numeric($n) && (int) $n >= 1 && (int) $n <= FD_MAX_NUM) { $nums[(string) $k] = (int) $n; } }
    return ['st' => in_array($p['st'] ?? '', ['P', 'L', 'N'], true) ? (string) $p['st'] : 'P', 'fix' => array_key_exists('fix', $p) ? (empty($p['fix']) ? 0 : 1) : 1, 'nums' => $nums];
}
/** cette enquête se sert-elle des numéros ? un bloc fisc rempli, ou des numéros déjà gardés ; sinon rien ne change pour elle */
function fd_used(array $perso): bool
{
    if (is_array($perso['pieces'] ?? null)) { return true; }
    return (bool) array_filter(is_array($perso['custom'] ?? null) ? $perso['custom'] : [], static fn($c) => is_array($c) && (($c['kind'] ?? '') === 'fisc' && ($c['st'] ?? '') !== '' || ($c['kind'] ?? '') === 'archive' && !empty($c['rid'])));
}
/** les numéros de ces pièces : ceux déjà donnés, puis la suite ; ou 1, 2, 3 sans trou */
function fd_numbers(array $keys, array $P): array
{
    $nums = $P['nums']; $out = []; $used = []; $rest = [];
    if ($P['fix']) {
        foreach ($keys as $k) { $n = $nums[$k] ?? 0; if ($n && !isset($used[$n])) { $used[$n] = true; $out[$k] = $n; } else { $rest[] = $k; } }
        $max = max([0, ...array_values($nums), ...array_keys($used)]);
        foreach ($rest as $k) { $out[$k] = ++$max; }
    } else {
        $pos = array_flip($keys); usort($keys, static fn($a, $b) => ($nums[$a] ?? PHP_INT_MAX) <=> ($nums[$b] ?? PHP_INT_MAX) ?: $pos[$a] <=> $pos[$b]);
        foreach ($keys as $i => $k) { $out[$k] = $i + 1; }
    }
    asort($out);
    return $out;
}
/** pour l'écran et le rapport : {st, fix, on : les numéros servent, list : [{k, n}…]} dans l'ordre des numéros ; rien n'est écrit */
function fd_pieces(PDO $pdo, int $id, ?array $perso = null): array
{
    $perso ??= enqp_perso($pdo, $id); $P = fd_pieces_clean($perso['pieces'] ?? null); $list = [];
    foreach (fd_numbers(fd_piece_keys($pdo, $id, $perso), $P) as $k => $n) { $list[] = ['k' => $k, 'n' => $n]; }
    return ['st' => $P['st'], 'fix' => $P['fix'], 'on' => fd_used($perso) ? 1 : 0, 'list' => $list];
}
/** à l'enregistrement : les numéros donnés sont gardés. $before : ce que la base avait (un écran en retard ne peut pas en perdre) */
function fd_pieces_sync(PDO $pdo, int $id, array $perso, array $before): ?array
{
    if (!fd_used($perso) && !is_array($before['pieces'] ?? null)) { return null; } // une enquête qui n'a jamais eu de numéro : rien à garder
    $P = fd_pieces_clean($perso['pieces'] ?? null); $old = fd_pieces_clean($before['pieces'] ?? null); $keys = fd_piece_keys($pdo, $id, $perso);
    foreach ($old['nums'] as $k => $n) { if (!isset($P['nums'][$k]) && in_array($k, $keys, true)) { $P['nums'][$k] = $n; } }
    foreach (is_array($perso['custom'] ?? null) ? $perso['custom'] : [] as $c) { if (is_array($c) && ($c['kind'] ?? '') === 'fisc' && !in_array($c['st'] ?? '', ['neant', 'decl'], true)) { unset($P['nums']['c:' . $c['id']]); } } // pas dans la table : son numéro attend la prochaine pièce
    $now = fd_numbers($keys, $P);
    $P['nums'] = (object) ($P['fix'] ? $now + $P['nums'] : $now);
    return $P;
}
/** les numéros en cours sont gardés pour de bon : avant de retirer une pièce, ou quand le rapport est imprimé */
function fd_freeze(PDO $pdo, int $id): array
{
    enqp_ensure($pdo);
    $perso = enqp_perso($pdo, $id); if (!fd_used($perso) || !fd_piece_keys($pdo, $id, $perso)) { return fd_pieces($pdo, $id, $perso); }
    $was = json_encode($perso['pieces'] ?? null); $perso['pieces'] = (array) ($perso['pieces'] ?? []) + ['fix' => 1];
    $perso['pieces'] = fd_pieces_sync($pdo, $id, $perso, $perso);
    if (json_encode($perso['pieces']) !== $was) { enqp_perso_store($pdo, $id, $perso); $perso = enqp_perso($pdo, $id); }
    return fd_pieces($pdo, $id, $perso);
}
/** ✂ une pièce va être retirée d'une enquête (ou son image supprimée de l'app) : les autres gardent leur numéro */
function fd_before_unlink(PDO $pdo, array $invIds): void
{
    foreach (array_unique(array_filter(array_map('intval', $invIds))) as $id) { try { fd_freeze($pdo, $id); } catch (Throwable $_) {} }
}

/* ═════════ 🚫 « Il n'est pas dans la table » : noté dans « Recherches sans résultat » ═════════ */
function fd_years(array $c, int $dy): array
{
    if (preg_match_all('~\b(1[0-9]{3}|20[0-9]{2})\b~', (string) $c['yrs'], $m)) { $y = array_map('intval', $m[1]); return [min($y), max($y)]; }
    return [$dy, $dy];
}
function fd_table_name(array $c, int $year): string
{
    return $c['tab'] !== '' ? (string) $c['tab'] : ($year >= 1825 ? i18n_t('table des successions et absences') : i18n_t('table des décès'));
}
/** la recherche à noter : fonds, cote, années, note */
function fd_neg_vals(PDO $pdo, int $invId, array $c): array
{
    fd_need();
    $pid = (int) $c['p']['id']; if (!$pid) { $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$invId]); $pid = (int) $s->fetchColumn(); $s->closeCursor(); }
    $p = enqb_person($pdo, $pid); [$a, $b] = fd_years($c, (int) ($p['death'] ?? 0)); $t = fd_table_name($c, $a);
    $repo = implode(', ', array_filter([$c['arch'] !== '' ? $c['arch'] : i18n_t('Archives départementales'), $c['bureau'] !== '' ? i18n_t('bureau de {b}', ['b' => $c['bureau']]) : '']));
    return [mb_substr($repo, 0, 300), $c['cote'], $a, $b, i18n_t('{t} : {n} n’y est pas.', ['t' => mb_strtoupper(mb_substr($t, 0, 1)) . mb_substr($t, 1), 'n' => $p ? trim(fd_first($p['first']) . ' ' . $p['last']) : '?'])];
}
/** garde la recherche sans résultat en accord avec le bloc ; ce que l'utilisateur a changé ou effacé à la main n'est pas touché */
function fd_sync_neg(PDO $pdo, int $invId, array &$custom, array $before): void
{
    $old = [];
    foreach (is_array($before['custom'] ?? null) ? $before['custom'] : [] as $c) { if (is_array($c) && ($c['kind'] ?? '') === 'fisc') { $refs = []; $old[(string) ($c['id'] ?? '')] = fd_clean($c, $refs); } }
    $row = static function (int $nid) use ($pdo, $invId): ?array { if (!$nid) { return null; } $s = $pdo->prepare('SELECT * FROM investigation_negatives WHERE id=? AND investigation_id=?'); $s->execute([$nid, $invId]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); return $r ?: null; };
    foreach ($custom as &$c) {
        if (!is_array($c) || ($c['kind'] ?? '') !== 'fisc') { continue; }
        $o = $old[$c['id']] ?? null; $nid = (int) ($o['nid'] ?? 0) ?: (int) $c['nid']; $have = $row($nid); $was = $o && $o['st'] === 'abs';
        if ($c['st'] === 'abs' && ($c['cote'] !== '' || $c['bureau'] !== '')) {
            $v = fd_neg_vals($pdo, $invId, $c);
            if ($have) {
                $x = $was ? fd_neg_vals($pdo, $invId, $o) : null; // seulement ce qui a changé dans le bloc
                if ($x && $x !== $v) {
                    $set = []; foreach (['repository', 'cote', 'year_from', 'year_to', 'note'] as $i => $k) { if ($x[$i] !== $v[$i] && (string) $have[$k] === (string) $x[$i]) { $set[$k] = $v[$i]; } }
                    if ($set) { $pdo->prepare('UPDATE investigation_negatives SET ' . implode(',', array_map(static fn($k) => "$k=?", array_keys($set))) . ' WHERE id=?')->execute([...array_values($set), $nid]); }
                }
                $c['nid'] = $nid;
            } elseif (!$was || !$nid) {
                $pdo->prepare('INSERT INTO investigation_negatives(repository, cote, year_from, year_to, note, searched_on, investigation_id) VALUES(?,?,?,?,?,?,?)')->execute([...$v, date_ici('Y-m-d'), $invId]);
                $c['nid'] = (int) $pdo->lastInsertId();
            } else { $c['nid'] = $nid; } // effacée à la main : on ne la remet pas
        } else {
            if ($have && $was) { fd_drop_neg($pdo, $invId, $o, $have); }
            $c['nid'] = 0;
        }
    }
    unset($c);
}
/** retire la recherche notée toute seule, sauf si l'utilisateur y a ajouté quelque chose */
function fd_drop_neg(PDO $pdo, int $invId, array $c, array $have): void
{
    $m = $pdo->prepare('SELECT count(*) FROM investigation_negative_media WHERE negative_id=?'); $m->execute([(int) $have['id']]);
    $n = (int) $m->fetchColumn(); $m->closeCursor();
    if ($n || (string) ($have['folder_path'] ?? '') !== '' || (string) ($have['why'] ?? '') !== '' || (string) $have['note'] !== fd_neg_vals($pdo, $invId, $c)[4]) { return; }
    $pdo->prepare('DELETE FROM investigation_negatives WHERE id=?')->execute([(int) $have['id']]);
}
/** 🗑 la première fois qu'une piste se ferme : « Ce que j'ai écarté et pourquoi » est posé juste après le bloc, dans la même section (une seule fois : s'il
 *  est retiré, il ne revient pas). Les pistes fermées s'y lisent avec leur raison (heritage-blocs-enquetes-2b.js) ; rien n'y est recopié. */
function fd_bin_block(array &$p): void
{
    $cu = array_values($p['custom']); $have = (bool) array_filter($cu, static fn($c) => is_array($c) && ($c['kind'] ?? '') === 'discard');
    foreach ($cu as $i => $c) {
        if (!is_array($c) || !empty($c['bin']) || !(($c['kind'] ?? '') === 'archive' ? !empty($c['ferme']) : ($c['kind'] ?? '') === 'fisc' && fd_closed($c))) { continue; } // 🗃 aussi une lecture d'archive (lib/archives_parlent.php)
        $cu[$i]['bin'] = true;
        if ($have || count($cu) >= 160) { continue; }
        $bid = 'c_' . bin2hex(random_bytes(6)); $have = true;
        array_splice($cu, $i + 1, 0, [['id' => $bid, 'kind' => 'discard', 'title' => i18n_t('Ce que j’ai écarté et pourquoi'), 'icon' => '🗑', 'rows' => []]]);
        $L = is_array($p['layout'] ?? null) ? $p['layout'] : null; if (!$L) { break; }
        if (is_array($L['order'] ?? null) && ($at = array_search($c['id'], $L['order'], true)) !== false) { array_splice($L['order'], (int) $at + 1, 0, [$bid]); }
        foreach (['parent', 'widths'] as $k) { if (is_array($L[$k] ?? null) && isset($L[$k][$c['id']])) { $L[$k][$bid] = $L[$k][$c['id']]; } }
        $p['layout'] = $L; break; // les suivants seront marqués au prochain enregistrement
    }
    $p['custom'] = $cu;
}
/** le bloc 🗑 posé par cet enregistrement ('' : aucun) ; ↶ Annuler le retire s'il est resté vide (fd_bin_drop) */
function fd_bin_new(PDO $pdo, int $id, array $had): string
{
    foreach (enqp_perso($pdo, $id)['custom'] ?? [] as $c) { if (is_array($c) && ($c['kind'] ?? '') === 'discard' && !in_array((string) $c['id'], $had, true)) { return (string) $c['id']; } }
    return '';
}
function fd_bin_drop(array $custom, string $bin): array
{
    return $bin === '' ? $custom : array_values(array_filter($custom, static fn($c) => !(is_array($c) && ($c['kind'] ?? '') === 'discard' && (string) ($c['id'] ?? '') === $bin && empty($c['rows']))));
}
/** appelé par « perso_save » (lib/enquetes_plus.php) : la recherche sans résultat, le bloc 🗑, puis les numéros des pièces */
function fd_perso_save(PDO $pdo, int $id, array &$p, array $before): void
{
    if (is_array($p['custom'] ?? null) && array_filter($p['custom'], static fn($c) => is_array($c) && in_array($c['kind'] ?? '', ['fisc', 'archive'], true))) { fd_sync_neg($pdo, $id, $p['custom'], $before); fd_bin_block($p); }
    $P = fd_pieces_sync($pdo, $id, $p, $before);
    if ($P) { $p['pieces'] = $P; } else { unset($p['pieces']); }
}

/* ═════════ lire et écrire (enquetes_plus : op=fisc…) ═════════ */
function fd_get(PDO $pdo, string $op, array $q): ?array
{
    if ($op !== 'fisc') { return null; }
    $pid = safe_int($q['pid'] ?? 0); $iid = safe_int($q['iid'] ?? 0);
    if (!$pid && $iid) { $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$iid]); $pid = (int) $s->fetchColumn(); $s->closeCursor(); }
    return ['who' => $pid ? fd_who($pdo, $pid) : null];
}
function fd_ensure(PDO $pdo): void
{
    if (db_table_exists($pdo, 'person_fisc')) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS person_fisc (id INTEGER PRIMARY KEY AUTOINCREMENT, person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE, data_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_person_fisc_person ON person_fisc(person_id)');
}
/** les données d'une ligne gardée sur la fiche (ni enquête, ni numéro de pièce) */
function fd_row_data(PDO $pdo, $d): array
{
    $refs = []; $d = is_array($d) ? $d : [];
    $c = ['title' => enqp_str($d['title'] ?? '', 80), 'icon' => enqp_str($d['icon'] ?? '', 8)] + fd_clean($d, $refs);
    if ($c['st'] === '') { throw new RuntimeException('Dis ce qu’il y a au bout de la ligne.'); }
    fd_fix($c, enqp_media_rows($pdo, $refs['media'] ?? []));
    $c['p'] = ['id' => 0, 'n' => '']; $c['nid'] = 0; $c['ou'] = 'fiche';
    return $c;
}
/** la fiche existe ; $lock : on va écrire dessus (une fiche verrouillée le refuse) */
function fd_person_check(PDO $pdo, int $pid, bool $lock = true): void
{
    fd_need();
    if (!enqb_person($pdo, $pid)) { throw new RuntimeException('Personne introuvable : la fiche a peut-être été supprimée.'); }
    if ($lock && function_exists('assert_person_unlocked')) { assert_person_unlocked($pdo, $pid); }
}
function fd_name(PDO $pdo, int $pid): string
{
    fd_need(); $p = enqb_person($pdo, $pid);
    return $p ? mb_substr((string) $p['name'], 0, 120) : '';
}
function fd_post(PDO $pdo, string $op, array $d, int $id): ?array
{
    if (!str_starts_with($op, 'fisc_')) { return null; }
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { throw new RuntimeException('Mode consultation : rien ne peut être modifié.'); }
    $needInv = static function (int $i) use ($pdo): void { if (!$i || !enqp_inv_exists($pdo, $i)) { throw new RuntimeException('Enquête introuvable.'); } };
    $rowOf = static function (int $rid) use ($pdo): array { fd_ensure($pdo); $s = $pdo->prepare('SELECT * FROM person_fisc WHERE id=?'); $s->execute([$rid]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); if (!$r) { throw new RuntimeException('Cette ligne n’existe plus.'); } return $r; };
    $log = static function (int $pid, string $what) use ($pdo): void { if (function_exists('log_change')) { log_change($pdo, 'person', $pid, 'update', $what); } };
    switch ($op) {
        case 'fisc_freeze': $needInv($id); return ['pieces' => fd_freeze($pdo, $id)];
        case 'fisc_save': { // 👤 la ligne gardée sur la fiche ; « before » pour ↶ Annuler
            $rid = safe_int($d['id'] ?? 0); $row = $rid ? $rowOf($rid) : null; $pid = $row ? (int) $row['person_id'] : safe_int($d['person_id'] ?? 0);
            fd_person_check($pdo, $pid); fd_ensure($pdo);
            $json = json_encode(fd_row_data($pdo, $d['data'] ?? null), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            if ($row) { $pdo->prepare('UPDATE person_fisc SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$json, $rid]); }
            else { $pdo->prepare('INSERT INTO person_fisc(person_id, data_json) VALUES(?,?)')->execute([$pid, $json]); $rid = (int) $pdo->lastInsertId(); }
            $log($pid, 'La mort vue par le fisc');
            return ['id' => $rid, 'person_id' => $pid, 'before' => $row ? json_decode((string) $row['data_json'], true) : null];
        }
        case 'fisc_delete': {
            $row = $rowOf(safe_int($d['id'] ?? 0)); fd_person_check($pdo, (int) $row['person_id']);
            $pdo->prepare('DELETE FROM person_fisc WHERE id=?')->execute([(int) $row['id']]); $log((int) $row['person_id'], 'La mort vue par le fisc : retirée de la fiche');
            return ['row' => $row];
        }
        case 'fisc_restore': { // ↶ une ligne retirée : la même, avec son numéro
            $r = is_array($d['row'] ?? null) ? $d['row'] : []; $rid = safe_int($r['id'] ?? 0); $pid = safe_int($r['person_id'] ?? 0);
            fd_person_check($pdo, $pid); fd_ensure($pdo); if (!$rid) { throw new RuntimeException('Cette ligne n’existe plus.'); }
            $data = is_array($r['data_json'] ?? null) ? $r['data_json'] : json_decode((string) ($r['data_json'] ?? ''), true);
            $pdo->prepare('INSERT OR IGNORE INTO person_fisc(id, person_id, data_json) VALUES(?,?,?)')->execute([$rid, $pid, json_encode(fd_row_data($pdo, $data), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
            return ['id' => $rid];
        }
        case 'fisc_block': { // ✎ le bloc d'une enquête, changé depuis la fiche : le même enregistrement que sur la page de l'enquête
            $needInv($id); $perso = enqp_perso($pdo, $id); $bid = (string) ($d['block'] ?? ''); $was = null;
            foreach (is_array($perso['custom'] ?? null) ? $perso['custom'] : [] as $i => $c) { if (is_array($c) && ($c['kind'] ?? '') === 'fisc' && (string) $c['id'] === $bid) { $was = $c; $perso['custom'][$i] = ['id' => $bid, 'kind' => 'fisc'] + (is_array($d['data'] ?? null) ? $d['data'] : []) + $c; } }
            if (!$was) { throw new RuntimeException('Ce bloc n’est plus dans l’enquête.'); }
            $had = array_column($perso['custom'], 'id'); $perso['custom'] = fd_bin_drop($perso['custom'], (string) ($d['bin'] ?? ''));
            enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => $id, 'perso' => $perso]);
            return ['before' => $was, 'bin' => fd_bin_new($pdo, $id, $had)];
        }
        case 'fisc_add': { // 🧾 une pièce ajoutée à une enquête (depuis un dépouillement, ou depuis la fiche : row = la ligne qui s'en va) ; investigation_id = 0 : une nouvelle enquête
            $pid = safe_int($d['person_id'] ?? 0); $new = 0; $row = safe_int($d['row'] ?? 0) ? $rowOf(safe_int($d['row'])) : null; if ($row) { $pid = (int) $row['person_id']; fd_person_check($pdo, $pid); }
            $data = $row ? json_decode((string) $row['data_json'], true) : ($d['data'] ?? null); $refs = []; $c = fd_clean(is_array($data) ? $data : [], $refs);
            if (!$id) {
                fd_person_check($pdo, $pid, false); $title = mb_substr(trim(safe_text($d['title'] ?? '')), 0, 300); if ($title === '') { throw new RuntimeException('Donne un titre à l’enquête.'); }
                $id = $new = (int) save_investigation($pdo, ['person_id' => $pid, 'title' => $title, 'question' => mb_substr(safe_text($d['question'] ?? ''), 0, 2000)])['id'];
            }
            $needInv($id); $s = $pdo->prepare('SELECT person_id FROM investigations WHERE id=?'); $s->execute([$id]); $owner = (int) $s->fetchColumn(); $s->closeCursor();
            if ($pid && $pid !== $owner) { fd_person_check($pdo, $pid, false); $c['p'] = ['id' => $pid, 'n' => fd_name($pdo, $pid)]; } else { $c['p'] = ['id' => 0, 'n' => '']; }
            if ($row) { $c['ou'] = 'deux'; }
            $bid = 'c_' . bin2hex(random_bytes(6)); $perso = enqp_perso($pdo, $id); $perso['custom'] = is_array($perso['custom'] ?? null) ? $perso['custom'] : []; $had = array_column($perso['custom'], 'id');
            $perso['custom'][] = ['id' => $bid, 'kind' => 'fisc', 'title' => enqp_str($data['title'] ?? '', 80) ?: i18n_t('La mort vue par le fisc'), 'icon' => enqp_str($data['icon'] ?? '', 8) ?: '🧾'] + $c;
            enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => $id, 'perso' => $perso]);
            if ($row) { $pdo->prepare('DELETE FROM person_fisc WHERE id=?')->execute([(int) $row['id']]); }
            return ['investigation_id' => $id, 'block' => $bid, 'created' => $new ? 1 : 0, 'row' => $row, 'bin' => fd_bin_new($pdo, $id, $had)];
        }
        case 'fisc_drop': { // ↶ de fisc_add : le bloc et sa recherche sans résultat s'en vont ; la ligne de la fiche revient ; l'enquête faite exprès part si elle est restée vide
            $bid = (string) ($d['block'] ?? '');
            if ($id && enqp_inv_exists($pdo, $id)) {
                $perso = enqp_perso($pdo, $id); $gone = null; $rest = [];
                foreach (is_array($perso['custom'] ?? null) ? $perso['custom'] : [] as $c) { if (is_array($c) && ($c['kind'] ?? '') === 'fisc' && (string) $c['id'] === $bid) { $gone = $c; } else { $rest[] = $c; } }
                if ($gone) {
                    if ((int) ($gone['nid'] ?? 0)) { $refs = []; $s = $pdo->prepare('SELECT * FROM investigation_negatives WHERE id=? AND investigation_id=?'); $s->execute([(int) $gone['nid'], $id]); $have = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); if ($have) { fd_drop_neg($pdo, $id, fd_clean($gone, $refs), $have); } }
                    $perso['custom'] = $rest = fd_bin_drop($rest, (string) ($d['bin'] ?? '')); if (is_array($perso['pieces']['nums'] ?? null)) { unset($perso['pieces']['nums']['c:' . $bid]); }
                    enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => $id, 'perso' => $perso]);
                }
                if (!empty($d['created'])) {
                    $s = $pdo->prepare('SELECT (SELECT count(*) FROM investigation_items WHERE investigation_id=:i) + (SELECT count(*) FROM investigation_media WHERE investigation_id=:i) + (SELECT count(*) FROM investigation_negatives WHERE investigation_id=:i)'); $s->execute([':i' => $id]); $left = (int) $s->fetchColumn(); $s->closeCursor();
                    if (!$left && !$rest && function_exists('delete_investigation')) { delete_investigation($pdo, ['id' => $id]); }
                }
            }
            if (is_array($d['row'] ?? null)) { fd_post($pdo, 'fisc_restore', ['row' => $d['row']], 0); }
            return ['ok' => true];
        }
    }
    throw new RuntimeException('Demande inconnue.');
}
