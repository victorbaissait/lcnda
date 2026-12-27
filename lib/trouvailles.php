<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🧩 Ranger ce qu’on a trouvé → « Des trouvailles » : ce qu’une IA, un cousin, une association ou un forum a trouvé, vérifié ligne par
 * ligne à l’écran (assets/js/heritage-trouvailles.js, moteur assets/js/app-trouvailles-core.js), puis rangé ici. Préfixe trv_.
 *
 *   trouvailles        un arrivage : la personne, l’enquête, qui l’a trouvé, comment c’est arrivé (collé, fichier, 🔗 lien, 🔑 clé), quand
 *   trouvailles_items  ses lignes : telles qu’elles sont arrivées, où elles ont été rangées, le reçu exact pour les reprendre,
 *                      et « Vu sur l’acte »
 *
 * Rien n’entre dans une fiche sans avoir été coché à l’écran : chaque ligne porte sa source, la phrase exacte et la page. Le rangement et
 * la reprise passent par lib/ranger_dest.php (partagé avec « 📄 Un document »). Une lecture (GET) n’écrit rien et ne crée aucune table.
 * Consultation et appareil invité : rien de tout cela n’est rendu, pas même un nom. Le 🔗 lien avec une IA : lib/trouvailles_lien.php.
 */

require_once __DIR__ . '/ranger_dest.php';
require_once __DIR__ . '/assistant_ia.php';
require_once __DIR__ . '/envoi_prive.php';

const TRV_TYPES = ['naissance', 'bapteme', 'mariage', 'deces', 'sepulture', 'metier', 'residence', 'militaire', 'blessure', 'decoration', 'signalement', 'personne', 'lieu', 'transcription', 'note', 'image', 'autre'];
const TRV_WHO = ['ia', 'proche', 'asso', 'forum', 'moi'];
const TRV_VIA = ['coller', 'fichier', 'lien', 'cle'];
const TRV_DESTS = ['fiche', 'enq', 'deux', 'note', 'piste', 'panier', 'rien'];
const TRV_KEEP = ['ext', 'tout', 'non'];
const TRV_ROWS = 600;
const TRV_RAW = 3000000;

/* ═════════════ la base ═════════════ */

/** ce qui compte encore « à vérifier » : rangé sur une fiche, par quelqu’un d’autre que toi, et le fait existe toujours */
const TRV_ALIVE = "i.state='range' AND l.who<>'moi' AND i.dest IN ('fiche','deux') AND l.removed_at='' AND (COALESCE(i.event_id,0)=0 OR EXISTS(SELECT 1 FROM events ev WHERE ev.id=i.event_id))";
function trv_ready(PDO $pdo): bool { return db_table_exists($pdo, 'trouvailles') && db_table_exists($pdo, 'trouvailles_items'); }

function trv_schema(PDO $pdo): void
{
    if (trv_ready($pdo)) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS trouvailles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER,
        investigation_id INTEGER,
        who TEXT NOT NULL DEFAULT 'ia',
        who_name TEXT NOT NULL DEFAULT '',
        via TEXT NOT NULL DEFAULT 'coller',
        found_on TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        keep TEXT NOT NULL DEFAULT 'ext',
        raw_text TEXT NOT NULL DEFAULT '',
        media_json TEXT NOT NULL DEFAULT '[]',
        own_json TEXT NOT NULL DEFAULT '[]',
        removed_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE CASCADE,
        FOREIGN KEY(investigation_id) REFERENCES investigations(id) ON DELETE SET NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS trouvailles_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lot_id INTEGER NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL DEFAULT '{}',
        orig_json TEXT NOT NULL DEFAULT '',
        person_id INTEGER,
        state TEXT NOT NULL DEFAULT 'a_verifier',
        dest TEXT NOT NULL DEFAULT '',
        label TEXT NOT NULL DEFAULT '',
        receipt_json TEXT NOT NULL DEFAULT '',
        event_id INTEGER,
        seq INTEGER NOT NULL DEFAULT 0,
        seen INTEGER NOT NULL DEFAULT 0,
        seen_json TEXT NOT NULL DEFAULT '',
        filed_at TEXT NOT NULL DEFAULT '',
        FOREIGN KEY(lot_id) REFERENCES trouvailles(id) ON DELETE CASCADE,
        FOREIGN KEY(person_id) REFERENCES persons(id) ON DELETE SET NULL)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_trouvailles_items_lot ON trouvailles_items(lot_id, position)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_trouvailles_items_person ON trouvailles_items(person_id, state)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_trouvailles_items_event ON trouvailles_items(event_id)');
}

/** consultation, ou appareil invité : ces listes restent à leur propriétaire */
function trv_closed(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

function trv_json(mixed $v): string { return (string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); }
function trv_arr(mixed $s): array { $j = is_string($s) && $s !== '' ? json_decode($s, true) : null; return is_array($j) ? $j : []; }
function trv_one(PDO $pdo, string $sql, array $a = []): mixed { $s = $pdo->prepare($sql); $s->execute($a); $v = $s->fetchColumn(); $s->closeCursor(); return $v; }
function trv_all(PDO $pdo, string $sql, array $a = []): array { $s = $pdo->prepare($sql); $s->execute($a); $r = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor(); return $r; }
function trv_ids(mixed $v, int $max = 200): array { return array_slice(array_values(array_unique(array_filter(array_map(static fn($x) => is_scalar($x) ? safe_int($x) : 0, is_array($v) ? $v : []), static fn($n) => $n > 0))), 0, $max); }

/** une ligne, bornée et remise à la forme de l’app, d’où qu’elle vienne */
function trv_row(mixed $t): array
{
    $t = is_array($t) ? $t : []; $s = is_array($t['source'] ?? null) ? $t['source'] : []; $url = rgd_str($s['adresse'] ?? '', 2000);
    $out = ['k' => in_array($t['k'] ?? '', ['fait', 'rien', 'piste'], true) ? (string) $t['k'] : 'fait', 'type' => in_array($t['type'] ?? '', TRV_TYPES, true) ? (string) $t['type'] : 'autre',
        'qui' => rgd_str($t['qui'] ?? '', 200), 'lien' => rgd_str($t['lien'] ?? '', 80), 'date' => rgd_str($t['date'] ?? '', 120), 'lieu' => rgd_str($t['lieu'] ?? '', 200), 'texte' => rgd_long($t['texte'] ?? '', 8000), 'ou' => rgd_str($t['ou'] ?? '', 400),
        'vu' => in_array($t['vu'] ?? '', ['image', 'site', 'livre', 'cite', 'deduit'], true) ? (string) $t['vu'] : '', 'citation' => rgd_long($t['citation'] ?? '', 2000),
        'source' => ['titre' => rgd_str($s['titre'] ?? '', 400), 'auteur' => rgd_str($s['auteur'] ?? '', 300), 'depot' => rgd_str($s['depot'] ?? '', 300), 'cote' => rgd_str($s['cote'] ?? '', 200), 'page' => rgd_str($s['page'] ?? '', 120), 'adresse' => preg_match('#^https?://#i', $url) ? $url : ''],
        'image' => rgd_str($t['image'] ?? '', 200), 'vivant' => !empty($t['vivant']), 'mort' => !empty($t['mort']), 'reste' => rgd_str($t['reste'] ?? '', 1200), 'quoi' => rgd_str($t['quoi'] ?? '', 60)];
    foreach (['avis', 'par', 'autre', 'sujet', 'flou'] as $k) { $v = rgd_str($t[$k] ?? '', 400); if ($v !== '') { $out[$k] = $v; } } // ⚖️ comparer deux réponses ; sujet : la personne dont parle la phrase ; flou : l’autre personne possible
    foreach (['acte', 'bas'] as $k) { if (!empty($t[$k])) { $out[$k] = true; } } // à redire quand on rouvre l’arrivage : la date de l’acte, la source écrite plus bas
    return $out;
}

/* ═════════════ ce que l’app sait d’une personne ═════════════ */

function trv_years(PDO $pdo, int $id): string
{
    $r = trv_all($pdo, "SELECT MIN(CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') THEN e.year END) AS b, MAX(CASE WHEN t.gedcom_tag IN ('DEAT','BURI','CREM') THEN e.year END) AS d FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=?", [$id])[0] ?? [];
    $b = (int) ($r['b'] ?? 0); $d = (int) ($r['d'] ?? 0);
    return $b || $d ? ($b ?: '?') . '–' . ($d ?: '') : '';
}

function trv_who(PDO $pdo, int $id): array
{
    $p = $id ? (trv_all($pdo, 'SELECT id, first_name, last_name, gender, living_status, COALESCE(is_private,0) AS is_private FROM persons WHERE id=?', [$id])[0] ?? null) : null;
    if (!$p) { return []; }
    return ['id' => (int) $p['id'], 'name' => person_label_by_id($pdo, $id), 'first' => (string) $p['first_name'], 'last' => (string) $p['last_name'], 'gender' => (string) $p['gender'], 'years' => trv_years($pdo, $id), 'locked' => person_is_locked($pdo, $id)];
}

/** ses faits, ceux du couple compris : [{id, tag, slug, label, date, place, text, with}] */
function trv_events(PDO $pdo, int $pid, array $hidden = []): array
{
    $rows = trv_all($pdo, "SELECT e.id, e.person_id, e.family_id, COALESCE(e.date_text,'') AS d, COALESCE(e.title,'') AS title, COALESCE(e.description,'') AS txt, COALESCE(t.gedcom_tag,'') AS tag, COALESCE(t.slug,'') AS slug, COALESCE(t.label,'') AS label, COALESCE(pl.name,'') AS place,
            f.partner1_id AS a, f.partner2_id AS b FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id LEFT JOIN families f ON f.id=e.family_id
        WHERE e.person_id=? OR (e.family_id IS NOT NULL AND (f.partner1_id=? OR f.partner2_id=?)) ORDER BY COALESCE(e.year,9999), e.id LIMIT 400", [$pid, $pid, $pid]);
    $out = [];
    foreach ($rows as $r) {
        $o = $r['family_id'] ? ((int) $r['a'] === $pid ? (int) $r['b'] : (int) $r['a']) : 0;
        if ($o && isset($hidden[$o])) { $o = 0; }
        $out[] = ['id' => (int) $r['id'], 'tag' => strtoupper((string) $r['tag']), 'slug' => (string) $r['slug'], 'label' => (string) $r['label'], 'date' => (string) $r['d'], 'place' => (string) $r['place'], 'text' => trim(($r['title'] !== '' ? $r['title'] . ' ' : '') . $r['txt']), 'with' => $o ? person_label_by_id($pdo, $o) : ''];
    }
    return $out;
}

/** sa famille proche : [{rel, role, id, name, years, gender}] */
function trv_links(PDO $pdo, int $pid, array $hidden = []): array
{
    $out = []; $seen = [$pid => 1]; $g = static fn(int $id): string => (string) trv_one($pdo, 'SELECT gender FROM persons WHERE id=?', [$id]);
    $add = static function (array $ids, string $role, array $w) use (&$out, &$seen, $pdo, $hidden, $g): void {
        foreach ($ids as $id) { $id = (int) $id; if ($id <= 0 || isset($seen[$id]) || isset($hidden[$id])) { continue; } $seen[$id] = 1; $x = $g($id);
            $out[] = ['rel' => i18n_t($x === 'male' ? $w[0] : ($x === 'female' ? $w[1] : $w[2])), 'role' => $role, 'id' => $id, 'name' => person_label_by_id($pdo, $id), 'years' => trv_years($pdo, $id), 'gender' => $x]; }
    };
    $par = aia_parents($pdo, $pid); [$sp, $ch] = aia_spouses_children($pdo, $pid);
    $add($par, 'parent', ['père', 'mère', 'parent']); $add($sp, 'conjoint', ['époux', 'épouse', 'conjoint']); $add($ch, 'enfant', ['fils', 'fille', 'enfant']);
    $sib = $par ? array_map('intval', array_column(trv_all($pdo, 'SELECT DISTINCT fc.child_id AS id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id IN (' . implode(',', array_map('intval', $par)) . ') OR f.partner2_id IN (' . implode(',', array_map('intval', $par)) . ')'), 'id')) : [];
    $add($sib, 'fratrie', ['frère', 'sœur', 'frère ou sœur']);
    return array_slice($out, 0, 200);
}

/** ses recherches sans résultat et ses pistes ouvertes, dans ses enquêtes et son journal */
function trv_search(PDO $pdo, int $pid): array
{
    $neg = []; $lead = []; $inv = array_map('intval', array_column(trv_all($pdo, 'SELECT id FROM investigations WHERE person_id=? UNION SELECT investigation_id FROM investigation_persons WHERE person_id=?', [$pid, $pid]), 'id'));
    if ($inv) {
        $in = implode(',', $inv);
        if (db_table_exists($pdo, 'investigation_negatives')) {
            foreach (trv_all($pdo, "SELECT COALESCE(repository,'') AS r, COALESCE(cote,'') AS c, COALESCE(note,'') AS n, COALESCE(year_from,0) AS a, COALESCE(year_to,0) AS b FROM investigation_negatives WHERE investigation_id IN ({$in}) ORDER BY id DESC LIMIT 60") as $r) {
                $neg[] = ['where' => trim($r['r'] . ($r['r'] !== '' && $r['c'] !== '' ? ', ' : '') . $r['c']), 'what' => rgd_short((string) preg_replace('/\n— .*$/us', '', (string) $r['n']), 160), 'period' => $r['a'] ? ($r['b'] && $r['b'] !== $r['a'] ? $r['a'] . '–' . $r['b'] : (string) $r['a']) : ''];
            }
        }
        foreach (trv_all($pdo, "SELECT title FROM investigation_items WHERE investigation_id IN ({$in}) AND kind='lead' AND COALESCE(status,'') IN ('to_explore','to_explore_priority','promising') ORDER BY id DESC LIMIT 40") as $r) { $lead[] = rgd_short((string) $r['title'], 200); }
    }
    foreach (trv_all($pdo, "SELECT COALESCE(title,'') AS t, COALESCE(body,'') AS b, COALESCE(result,'') AS r, COALESCE(next_step,'') AS n FROM research_journal WHERE person_id=? ORDER BY id DESC LIMIT 60", [$pid]) as $r) {
        if ($r['n'] !== '') { $lead[] = rgd_short((string) $r['n'], 200); }
        elseif (preg_match('/^(Recherche sans résultat|No result|Search without result)/iu', (string) $r['t']) || preg_match('/^Rien trouvé/iu', (string) $r['r'])) { $neg[] = ['where' => trim((string) preg_replace('/^[^:]*:\s*/u', '', (string) $r['t'])), 'what' => rgd_short((string) preg_replace('/\n— .*$/us', '', (string) $r['b']), 160), 'period' => '']; }
    }
    return [$neg, array_values(array_unique($lead))];
}

function trv_physical(PDO $pdo, int $pid): string
{
    $p = trv_all($pdo, "SELECT COALESCE(height_text,'') AS h, COALESCE(physical_description,'') AS d, COALESCE(eye_color,'') AS e, COALESCE(skin_color,'') AS s FROM persons WHERE id=?", [$pid])[0] ?? [];
    return trim(implode('. ', array_filter([(string) ($p['h'] ?? ''), ($p['e'] ?? '') !== '' ? 'yeux ' . $p['e'] : '', (string) ($p['d'] ?? ''), (string) ($p['s'] ?? '')], static fn($x) => $x !== '')));
}

/** tout ce que l’app sait de cette personne ; $hidden : les gens à taire (pour ce qui sort de l’app) */
function trv_known(PDO $pdo, int $pid, array $hidden = []): array
{
    [$neg, $lead] = trv_search($pdo, $pid); $w = trv_who($pdo, $pid);
    return ['id' => $pid, 'name' => $w['name'] ?? '', 'years' => $w['years'] ?? '', 'events' => trv_events($pdo, $pid, $hidden), 'links' => trv_links($pdo, $pid, $hidden),
        'notes' => array_map(static fn($r) => ['text' => mb_substr((string) $r['b'], 0, 6000)], trv_all($pdo, "SELECT COALESCE(title,'') || ' ' || COALESCE(body,'') AS b FROM notes WHERE entity_type='person' AND entity_id=? ORDER BY id DESC LIMIT 100", [$pid])),
        'physical' => trv_physical($pdo, $pid), 'negatives' => $neg, 'leads' => $lead,
        'gaps' => array_map(static fn($g) => trim($g['manque'] . ($g['from'] ? ' (' . ($g['to'] && $g['to'] !== $g['from'] ? $g['from'] . '–' . $g['to'] : $g['from']) . ')' : '')), aia_gaps($pdo, $pid))];
}

/** peut-elle sortir de l’app ? '' oui · 'living' · 'private' ; la règle la plus stricte des deux gagne */
function trv_out(PDO $pdo, int $pid): string
{
    $a = envoi_fiche($pdo, $pid); if ($a !== '') { return $a; }
    $h = aia_hidden($pdo); return isset($h[$pid]) ? (string) ($h[$pid] === 'private' ? 'private' : 'living') : '';
}

/** ce qui part chez une IA, quand on le demande : jamais une personne vivante, peut-être vivante ou confidentielle, ni son nom, ni un fait confidentiel, ni une note */
function trv_share(PDO $pdo, int $pid): array
{
    if (!$pid || !person_exists($pdo, $pid)) { throw new LcndaBadInput(i18n_t('Cette fiche n’existe plus : choisis-en une autre.')); }
    $why = trv_out($pdo, $pid); if ($why !== '') { return ['ok' => false, 'why' => $why]; }
    $hidden = aia_hidden($pdo) + (envoi_regle($pdo)['hidden'] ?? []); envoi_sans_confidentiel($pdo);
    $k = trv_known($pdo, $pid, $hidden); unset($k['notes'], $k['physical'], $k['id']); $own = $k['name'];
    $clean = static fn(string $s): string => aia_scrub($pdo, $s);
    foreach ($k['events'] as &$e) { unset($e['id']); foreach (['text', 'place', 'with'] as $f) { $e[$f] = $clean($e[$f]); } $e['text'] = rgd_short($e['text'], 300); } unset($e);
    foreach ($k['links'] as &$l) { unset($l['id']); } unset($l);
    foreach ($k['negatives'] as &$n) { $n = array_map($clean, $n); } unset($n);
    $k['leads'] = array_map($clean, $k['leads']); $k['gaps'] = array_map($clean, $k['gaps']); $k['name'] = $own;
    return ['ok' => true, 'why' => '', 'known' => $k];
}

/** les fiches qui portent ce nom : proposées, jamais affirmées (trois au plus par nom) */
function trv_match(PDO $pdo, array $d): array
{
    $people = []; foreach (array_slice(is_array($d['people'] ?? null) ? $d['people'] : [], 0, 60) as $p) { if (!is_array($p)) { continue; } $k = rgd_str($p['key'] ?? '', 40); $f = rgd_str($p['first'] ?? '', 120); $l = rgd_str($p['last'] ?? '', 120); if ($k !== '' && $l !== '') { $people[] = ['key' => $k, 'first' => $f, 'last' => $l]; } }
    if (!$people) { return ['people' => (object) []]; }
    $m = act_trouve_match($pdo, ['people' => $people, 'places' => []]); $out = [];
    foreach (is_array($m['people'] ?? null) ? $m['people'] : [] as $k => $L) {
        $out[(string) $k] = array_slice(array_values(array_filter(array_map(static function ($r) use ($pdo): ?array { $id = (int) ($r['id'] ?? 0); $w = $id ? trv_who($pdo, $id) : []; return $w ? ['id' => $id, 'name' => $w['name'], 'years' => $w['years'], 'same' => !empty($r['same'])] : null; }, is_array($L) ? $L : []))), 0, 3);
    }
    return ['people' => (object) $out];
}

/* ═════════════ la source d’une ligne ═════════════ */

function trv_day(string $iso): string
{
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $iso, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { return ''; }
    $M = ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    return ((int) $m[3] === 1 ? '1er' : (int) $m[3]) . ' ' . $M[(int) $m[2]] . ' ' . $m[1];
}

/** qui l’a trouvé, en clair : « Claude (une IA) », « Paul DURAND », « Une association » */
function trv_who_text(array $lot): string
{
    $n = (string) ($lot['who_name'] ?? '');
    return match ((string) ($lot['who'] ?? 'ia')) {
        'proche' => $n !== '' ? $n : i18n_t('un proche'), 'asso' => $n !== '' ? $n : i18n_t('une association'), 'forum' => $n !== '' ? $n : i18n_t('un forum'),
        'moi' => i18n_t('moi'), default => $n !== '' ? i18n_t('{nom} (une IA)', ['nom' => $n]) : i18n_t('une IA'),
    };
}

/** [titre, sorte pour rgd, type de source] ; le titre dit toujours la cote : deux registres du même nom ne sont pas confondus */
function trv_source_title(array $row, array $lot): array
{
    $s = $row['source']; $t = $s['titre']; $has = static fn(string $in, string $x): bool => $x === '' || str_contains(' ' . rgd_fold($in) . ' ', ' ' . rgd_fold($x) . ' ');
    foreach (['depot', 'cote'] as $k) { if ($s[$k] !== '' && !$has($t, $s[$k])) { $t = $t === '' ? $s[$k] : $t . ', ' . $s[$k]; } }
    $arch = $s['depot'] !== '' || $s['cote'] !== '';
    if ($t === '' && $s['adresse'] !== '') { $t = i18n_t('Page du site {site}', ['site' => preg_replace('/^www\./i', '', (string) parse_url($s['adresse'], PHP_URL_HOST))]); }
    if ($t !== '') { return [rgd_str($t, 480), $row['vu'] === 'livre' ? 'livre' : '', $row['vu'] === 'livre' ? 'book' : ($arch ? 'archive' : ($s['adresse'] !== '' ? 'internet' : 'other'))]; }
    $d = trv_day((string) ($lot['found_on'] ?? '')); $n = (string) ($lot['who_name'] ?? ''); $w = (string) ($lot['who'] ?? 'ia'); $x = ['nom' => $n !== '' ? $n : trv_who_text($lot), 'date' => $d];
    $t = match ($w) { 'moi' => $d !== '' ? i18n_t('Mes recherches, {date}', $x) : i18n_t('Mes recherches'), 'ia' => $d !== '' ? i18n_t('Réponse de {nom}, {date}', $x) : i18n_t('Réponse de {nom}', $x), default => $d !== '' ? i18n_t('Message de {nom}, {date}', $x) : i18n_t('Message de {nom}', $x) };
    return [rgd_str($t, 480), ['ia' => 'ia', 'proche' => 'gens', 'asso' => 'asso', 'moi' => 'moi'][$w] ?? '', $w === 'proche' ? 'testimony' : 'other'];
}

/** la source de la ligne : la même déjà dans l’app, sinon une nouvelle (reprise avec la ligne si plus rien ne s’en sert) */
function trv_source(PDO $pdo, array $row, array $lot): int
{
    [$title, $kind, $type] = trv_source_title($row, $lot); $s = $row['source']; $author = $s['auteur'];
    $id = (int) trv_one($pdo, "SELECT id FROM sources WHERE title=? COLLATE NOCASE AND (?='' OR COALESCE(author,'')=? COLLATE NOCASE) ORDER BY id LIMIT 1", [$title, $author, $author]);
    if ($id) { return $id; }
    $d = trv_day((string) ($lot['found_on'] ?? '')); $n = trv_who_text($lot);
    $say = ($lot['who'] ?? 'ia') === 'moi' ? '' : (in_array($lot['who'] ?? 'ia', ['ia', 'forum'], true) ? ($d !== '' ? i18n_t('Trouvé avec {nom}, le {date} : à vérifier sur le document.', ['nom' => $n, 'date' => $d]) : i18n_t('Trouvé avec {nom} : à vérifier sur le document.', ['nom' => $n])) : ($d !== '' ? i18n_t('Donné par {nom}, le {date} : à vérifier sur le document.', ['nom' => $n, 'date' => $d]) : i18n_t('Donné par {nom} : à vérifier sur le document.', ['nom' => $n])));
    $pdo->prepare('INSERT INTO sources(source_type,title,author,agency,publication,url,text) VALUES(?,?,?,?,?,?,?)')->execute([$type, $title, $author, $s['depot'], '', $s['adresse'], $say]);
    $id = (int) $pdo->lastInsertId(); rgd_made($pdo, 'source', $id);
    if ($s['cote'] !== '' && function_exists('archive_service_store_source')) { archive_service_store_source($pdo, $id, ['archive_cote' => $s['cote']]); }
    if (function_exists('log_change')) { log_change($pdo, 'source', $id, 'create', 'Source ajoutée : ' . $title); }
    return $id;
}

/* ═════════════ ranger une ligne ═════════════ */

/** la fiche créée par ce rangement (celle qui n’est pas la personne de départ) */
function trv_new_person(array $R, int $not = 0): int
{
    foreach ($R['done'] ?? [] as $d) { if (($d['table'] ?? '') === 'persons' && !isset($d['was']) && (int) $d['id'] !== $not) { return (int) $d['id']; } }
    return 0;
}

/** prénom, nom, sexe, dates : ce que l’écran a compris et montré */
function trv_person_of(mixed $p, bool $living): array
{
    $p = is_array($p) ? $p : []; $o = ['first' => rgd_str($p['first'] ?? '', 120), 'last' => rgd_str($p['last'] ?? '', 120), 'gender' => in_array($p['gender'] ?? '', ['male', 'female'], true) ? (string) $p['gender'] : ''];
    foreach (['birth' => 120, 'death' => 120, 'birth_place' => 200, 'death_place' => 200, 'occupation' => 200] as $k => $n) { $o[$k] = rgd_str($p[$k] ?? '', $n); }
    return $o + ['living' => $living, 'outside' => !empty($p['outside'])];
}

/** le nom d’une ligne, pour la dire en peu de mots */
function trv_title(array $row, array $ask): string
{
    $t = rgd_str($ask['titre'] ?? '', 160);
    return $t !== '' ? $t : i18n_t(['naissance' => 'Naissance', 'bapteme' => 'Baptême', 'mariage' => 'Mariage', 'deces' => 'Décès', 'sepulture' => 'Sépulture', 'metier' => 'Métier', 'residence' => 'Adresse', 'militaire' => 'Armée', 'blessure' => 'Blessure', 'decoration' => 'Décoration',
        'signalement' => 'Signalement', 'personne' => 'Personne', 'lieu' => 'Lieu', 'transcription' => 'Transcription', 'note' => 'Note', 'image' => 'Image', 'autre' => 'Autre fait'][$row['type']] ?? 'Note');
}

/**
 * Ranger une ligne cochée. $ask, décidé à l’écran : dest (fiche|enq|deux|note|piste|panier|rien) · pid (la fiche concernée, 0 = celle de l’arrivage)
 * · neuf (créer la fiche de « qui ») · choix (mine|both|new, quand la fiche dit autre chose) · rel (la fiche de l’autre personne) · relation
 * (parent|child|spouse|fratrie|autre) · event {tag, slug, titre, texte} · person {…} · medias [ids] · seen.
 * $ctx : lot, inv, folders, made (les fiches déjà créées par cet arrivage : nom => n°). Rend {r: les reçus, own: les nôtres, label, …}.
 */
function trv_file(PDO $pdo, array $row, array $ask, array &$ctx): array
{
    $lot = $ctx['lot']; $inv = (int) $ctx['inv']; $dest = in_array($ask['dest'] ?? '', TRV_DESTS, true) ? (string) $ask['dest'] : 'piste'; $O = ['r' => [], 'own' => [], 'label' => '', 'person_id' => 0, 'event_id' => 0, 'open' => null, 'already' => true];
    $quote = $lot['keep'] === 'non' ? '' : $row['citation']; $media = trv_ids($ask['medias'] ?? [], 20); foreach ($media as $m) { if (!record_exists($pdo, 'media', $m)) { throw new LcndaBadInput(i18n_t('Une image n’est plus dans l’app : dépose-la à nouveau.')); } }
    $title = trv_title($row, $ask); $text = trim($row['texte']) !== '' ? $row['texte'] : $title; $P = trv_person_of($ask['person'] ?? null, $row['vivant']);
    $key = static fn(array $p): string => rgd_fold(trim($p['first'] . ' ' . $p['last']));
    $src = null; $it = ['page' => $row['source']['page'], 'quote' => $quote, 'seen' => !empty($ask['seen'])];
    $source = static function () use ($pdo, $row, $lot, $media, &$src): array { return $src ??= ['source_id' => trv_source($pdo, $row, $lot), 'media_id' => $media[0] ?? 0, 'url' => $row['source']['adresse']]; };
    $do = static function (array $x) use ($pdo, $row, $lot, $it, $source, &$O): array { // une piste, une recherche sans résultat, une ligne d’enquête : le nom de la source dans le texte, sans la créer
        $R = rgd_apply($pdo, $x + $it, in_array($x['dest'], ['piste', 'rien', 'lieu'], true) || empty($x['person_id']) && !empty($x['investigation_id']) ? ['title' => trv_source_title($row, $lot)[0], 'url' => $row['source']['adresse']] : $source()); $O['r'][] = $R; if (empty($R['already'])) { $O['already'] = false; }
        $O['label'] = $O['label'] !== '' ? $O['label'] : (string) $R['label']; $O['open'] ??= $R['open']; if (!empty($R['event_id'])) { $O['event_id'] = (int) $R['event_id']; }
        return $R;
    };
    $plain = static fn(string $t): array => ['title' => rgd_short(trim(($row['date'] !== '' ? $row['date'] . ' : ' : '') . $t), 160)]; // ailleurs que sur la fiche : la date avec les mots
    $body = trim($text . ($row['lieu'] !== '' && !str_contains(rgd_fold($text), rgd_fold($row['lieu'])) ? "\n" . i18n_t('Lieu : {x}', ['x' => $row['lieu']]) : '') . ($row['source']['adresse'] !== '' ? "\n" . $row['source']['adresse'] : ''));

    /* 🧺 le panier : ni source, ni fiche */
    if ($dest === 'panier') {
        require_once __DIR__ . '/connexions.php';
        $a = cx_basket_add($pdo, ['basket_id' => 0, 'items' => [['kind' => 'datum', 'title' => rgd_short(trim($title . ' : ' . $text), 300), 'value' => trim(($row['date'] !== '' ? $row['date'] . ' · ' : '') . $body . ($quote !== '' ? "\n" . rgd_quote($quote) : '')),
            'origin' => ['kind' => 'trouvaille', 'label' => trv_source_title($row, $lot)[0], 'url' => $row['source']['adresse']]]]]);
        $O['already'] = !$a['ids']; if ($a['ids']) { $O['own'][] = ['op' => 'panier', 'ids' => $a['ids'], 'sum' => array_map(static fn($i) => trv_print($pdo, 'cx_basket_items', (int) $i), $a['ids'])]; }
        $O['label'] = rgd_short($text, 90) . ' → ' . i18n_t('Panier'); $O['open'] = ['kind' => 'basket', 'id' => (int) ($a['basket_id'] ?? 0)];
        return $O;
    }

    /* la fiche concernée : celle de l’arrivage, une autre, ou celle de « qui », créée une seule fois */
    $pid = safe_int($ask['pid'] ?? 0) ?: (int) $lot['person_id'];
    if (!empty($ask['neuf']) && ($P['first'] !== '' || $P['last'] !== '')) {
        $pid = $ctx['made'][$key($P)] ?? 0;
        if (!$pid || !person_exists($pdo, $pid)) {
            if (!empty($ask['relation']) && (int) $lot['person_id']) { trv_relative($pdo, $row, $ask, $ctx, $O, $do, $source, ['pid' => (int) $lot['person_id'], 'P' => $P, 'key' => $key, 'title' => $title, 'body' => $body, 'quote' => $quote, 'media' => []], 0); $pid = (int) ($ctx['made'][$key($P)] ?? 0); } // « son frère » : créée et reliée
            else { $R = $do(['dest' => 'personne', 'person' => $P]); $pid = trv_new_person($R) ?: (int) $R['person_id']; $ctx['made'][$key($P)] = $pid; }
        }
        $O['open'] = ['kind' => 'person', 'id' => $pid]; $O['label'] = '';
    }
    if ($pid && !person_exists($pdo, $pid)) { throw new LcndaBadInput(i18n_t('Cette fiche n’existe plus : choisis-en une autre.')); }
    $O['person_id'] = $pid; $onFile = in_array($dest, ['fiche', 'deux'], true); $inInv = in_array($dest, ['enq', 'deux'], true);
    if ($onFile && !$pid) { throw new LcndaBadInput(i18n_t('Choisis d’abord la personne.')); }
    if ($inInv && !$inv) { throw new LcndaBadInput(i18n_t('Choisis d’abord l’enquête.')); }

    if ($dest === 'rien') { $do(['dest' => 'rien', 'investigation_id' => $inv, 'person_id' => $pid, 'where' => $row['ou'], 'title' => $row['ou'] !== '' ? $row['ou'] : rgd_short($text, 120), 'text' => $text, 'ref' => ['cote' => $row['source']['cote'], 'years' => $row['date']]]); return $O; }
    if ($dest === 'piste') { $do(['dest' => 'piste', 'investigation_id' => $inv, 'person_id' => $pid, 'text' => trim($body . ($row['ou'] !== '' ? "\n" . i18n_t('Où : {x}', ['x' => $row['ou']]) : ''))] + $plain($text)); return $O; }
    if ($dest === 'note') { $do(['dest' => 'note', 'person_id' => $pid, 'investigation_id' => $pid ? 0 : $inv, 'title' => $title, 'text' => trim(($row['date'] !== '' ? $row['date'] . "\n" : '') . $body)]); return $O; }

    if ($onFile) { trv_on_file($pdo, $row, $ask, $ctx, $O, $do, $source, ['pid' => $pid, 'title' => $title, 'text' => $text, 'body' => $body, 'P' => $P, 'key' => $key, 'media' => $media, 'quote' => $quote]); }
    if ($inInv) {
        if ($row['type'] === 'image' && $media) { foreach ($media as $m) { $do(['dest' => 'image', 'investigation_id' => $inv, 'media_id' => $m, 'title' => rgd_short($text, 120)]); } }
        else {
            $do(['dest' => 'note', 'investigation_id' => $inv, 'text' => $body] + $plain($row['type'] === 'personne' ? trim(($row['qui'] ?: $text) . ($row['lien'] !== '' ? ', ' . $row['lien'] : '')) : $title . ' : ' . $text));
            foreach ($media as $m) { $R = ['done' => []]; if (rgd_inv_media($pdo, $inv, $m, $R)) { $O['r'][] = $R; } }
        }
    }
    return $O;
}

/** sur la fiche : la bonne case selon la sorte de fait */
function trv_on_file(PDO $pdo, array $row, array $ask, array &$ctx, array &$O, callable $do, callable $source, array $x): void
{
    $pid = $x['pid']; $type = $row['type']; $media = $x['media']; $E = is_array($ask['event'] ?? null) ? $ask['event'] : []; $rel = safe_int($ask['rel'] ?? 0);
    $link = static function (string $kind, int $id) use ($pdo, $media, &$O): void { foreach ($media as $m) { $R = ['done' => []]; if (rgd_media_link($pdo, $m, $kind, $id, $R)) { $O['r'][] = $R; $O['already'] = false; } } };
    if ($type === 'image') {
        if ($media) { foreach ($media as $m) { $do(['dest' => 'image', 'person_id' => $pid, 'media_id' => $m, 'title' => rgd_short($x['text'], 120)]); } return; }
        $do(['dest' => 'note', 'person_id' => $pid, 'title' => i18n_t('Image à retrouver'), 'text' => $x['body']]); return;
    }
    if (in_array($type, ['note', 'transcription'], true)) { $R = $do(['dest' => 'note', 'person_id' => $pid, 'title' => $x['title'], 'text' => trim(($row['date'] !== '' ? $row['date'] . "\n" : '') . $x['body'])]); foreach ($R['done'] as $d) { if ($d['table'] === 'notes') { $link('note', (int) $d['id']); } } return; }
    if ($type === 'lieu') {
        if ($row['lieu'] !== '') { $do(['dest' => 'lieu', 'event' => ['place' => $row['lieu'], 'date' => $row['date']], 'text' => $x['text'], 'title' => rgd_short($x['text'], 120)]); return; }
        $do(['dest' => 'note', 'person_id' => $pid, 'title' => $x['title'], 'text' => $x['body']]); return;
    }
    if ($type === 'personne') { trv_relative($pdo, $row, $ask, $ctx, $O, $do, $source, $x, $rel); return; }
    if ($type === 'signalement' && trv_look($pdo, $pid, $x['text'], $O)) { $do(['dest' => 'personne', 'person_id' => $pid]); $O['label'] = i18n_t('Signalement') . ' → ' . person_label_by_id($pdo, $pid); return; }

    $ev = ['date' => $row['date'], 'place' => $row['lieu'], 'text' => rgd_long($E['texte'] ?? $x['text'], 4000)]; $slug = (string) preg_replace('/[^a-z0-9-]/', '', rgd_str($E['slug'] ?? '', 60)); $tag = (string) preg_replace('/[^A-Z0-9_]/', '', strtoupper(rgd_str($E['tag'] ?? '', 20)));
    if ($slug !== '') { $ev['slug'] = $slug; } if ($tag !== '') { $ev['tag'] = $tag; } if ($slug === '' && $tag === '') { $ev['tag'] = $type === 'signalement' ? 'FACT' : 'EVEN'; }
    $it = ['dest' => $type === 'signalement' ? 'info' : 'evt', 'person_id' => $pid, 'event' => $ev, 'title' => rgd_str($E['titre'] ?? ($type === 'signalement' ? $x['title'] : ''), 200), 'conflict' => ['mine' => 'fiche', 'both' => 'deux', 'new' => 'doc'][$ask['choix'] ?? ''] ?? ''];
    if ($type === 'mariage') { // avec qui ? la fiche choisie, une nouvelle, ou rien : jamais le conjoint d’un autre mariage
        if ($rel) { $it['related_id'] = $rel; }
        elseif (!empty($ask['relneuf']) && ($x['P']['first'] !== '' || $x['P']['last'] !== '')) { $k = $x['key']($x['P']); if (!empty($ctx['made'][$k]) && person_exists($pdo, $ctx['made'][$k])) { $it['related_id'] = $ctx['made'][$k]; } else { $it['related'] = $x['P']; } }
        elseif (!empty($ask['seul'])) { $it['event']['tag'] = 'EVEN'; unset($it['event']['slug']); $it['title'] = i18n_t('Mariage'); $it['conflict'] = ''; }
    }
    $R = $do($it); if (!empty($it['related'])) { $new = trv_new_person($R, $pid); if ($new) { $ctx['made'][$x['key']($x['P'])] = $new; } }
    if (!empty($R['event_id'])) { $link('event', (int) $R['event_id']); }
}

/** 👤 quelqu’un de sa famille, un témoin, un voisin… : relié comme il est dit, ou créé, jamais confondu tout seul avec un homonyme */
function trv_relative(PDO $pdo, array $row, array $ask, array &$ctx, array &$O, callable $do, callable $source, array $x, int $rel): void
{
    $pid = $x['pid']; $P = $x['P']; $k = $x['key']($P); $how = in_array($ask['relation'] ?? '', ['parent', 'child', 'spouse', 'fratrie', 'autre'], true) ? (string) $ask['relation'] : 'autre'; $role = rgd_str($row['lien'], 80);
    if (!$rel && !empty($ctx['made'][$k]) && person_exists($pdo, $ctx['made'][$k])) { $rel = $ctx['made'][$k]; }
    if (!$rel && $P['first'] === '' && $P['last'] === '') { $do(['dest' => 'note', 'person_id' => $pid, 'title' => $x['title'], 'text' => $x['body']]); return; }
    if ($rel && !person_exists($pdo, $rel)) { throw new LcndaBadInput(i18n_t('Cette fiche n’existe plus : choisis-en une autre.')); }
    if ($rel === $pid) { throw new LcndaBadInput(i18n_t('C’est la même personne : choisis une autre fiche.')); }
    $id = $rel;
    if (in_array($how, ['parent', 'child', 'spouse'], true)) {
        $R = $do(['dest' => 'lien', 'person_id' => $pid, 'relation' => $how] + ($rel ? ['related_id' => $rel] : ['related' => $P])); $id = $rel ?: trv_new_person($R, $pid);
    } elseif ($how === 'fratrie' && ($par = array_values(array_unique(array_map('intval', child_parent_ids($pdo, $pid)))))) { // un frère, une sœur : enfant des mêmes parents (dit à l’écran avant de cocher)
        if ($id && in_array($id, $par, true)) { throw new LcndaBadInput(i18n_t('{nom} est déjà son père ou sa mère : choisis une autre fiche.', ['nom' => person_label_by_id($pdo, $id)])); }
        foreach (array_slice($par, 0, 2) as $i => $a) { $R = $do(['dest' => 'lien', 'person_id' => $a, 'relation' => 'child'] + ($id ? ['related_id' => $id] : ['related' => $P])); $id = $id ?: trv_new_person($R, $a); }
        $O['label'] = rgd_short(person_label_by_id($pdo, $id), 90) . ' (' . ($role !== '' ? $role : i18n_t('frère ou sœur')) . ') → ' . person_label_by_id($pdo, $pid);
    } else {
        if (!$id) { $R = $do(['dest' => 'personne', 'person' => $P]); $id = trv_new_person($R) ?: (int) $R['person_id']; }
        if ($id && $id !== $pid) {
            require_once __DIR__ . '/relations_reseau.php'; [$t, $free] = rs_type_from_role($role); $free = $t === 'autre' ? ($free !== '' ? $free : $role) : '';
            $has = db_table_exists($pdo, 'person_relations') ? (int) trv_one($pdo, 'SELECT id FROM person_relations WHERE ((person_id=? AND other_id=?) OR (person_id=? AND other_id=?)) LIMIT 1', [$pid, $id, $id, $pid]) : 0;
            if (!$has) { $s = rs_save($pdo, ['person_id' => $pid, 'other_id' => $id, 'rel_type' => $t, 'rel_label' => $free, 'date_from' => $row['date'], 'note' => $x['quote'] !== '' ? rgd_quote($x['quote']) : '', 'source_id' => $source()['source_id'], 'source_page' => $row['source']['page']]); rgd_sign($pdo, 'person_relations', (int) $s['id']); $O['own'][] = ['op' => 'relation', 'id' => (int) $s['id'], 'sum' => trv_print($pdo, 'person_relations', (int) $s['id']), 'source' => (int) $source()['source_id']]; $O['already'] = false; }
        }
        $O['label'] = rgd_short(person_label_by_id($pdo, $id), 90) . ($role !== '' ? ' (' . $role . ')' : '') . ' → ' . person_label_by_id($pdo, $pid);
    }
    if ($id) { $ctx['made'][$k] = $id; $O['person_id'] = $id; $O['open'] = ['kind' => 'person', 'id' => $id]; if (!empty($ctx['folders'])) { $do(['dest' => 'dossier', 'person_id' => $id, 'folders' => $ctx['folders']]); } }
    foreach ($x['media'] as $m) { $R = ['done' => []]; if ($id && rgd_media_link($pdo, $m, 'person', $id, $R)) { $O['r'][] = $R; } }
}

/** 📏 le signalement : dans les cases de la fiche encore vides (taille, yeux, description) ; faux si elle en a déjà un autre */
function trv_look(PDO $pdo, int $pid, string $text, array &$O): bool
{
    assert_person_unlocked($pdo, $pid);
    $p = trv_all($pdo, "SELECT COALESCE(height_text,'') AS height_text, COALESCE(eye_color,'') AS eye_color, COALESCE(physical_description,'') AS physical_description FROM persons WHERE id=?", [$pid])[0] ?? [];
    if (rgd_fold((string) ($p['physical_description'] ?? '')) === rgd_fold($text)) { return true; } // déjà écrit : la source en plus, rien d’autre
    if (trim((string) ($p['physical_description'] ?? '')) !== '') { return false; }
    $set = ['physical_description' => rgd_long($text, 2000)];
    if ($p['height_text'] === '' && preg_match('/\b1\s?(?:m|,|\.)\s?\d{2}(?:\s?(?:cm|m))?\b(?:\s?\d\s?mm)?/iu', $text, $m)) { $set['height_text'] = trim($m[0]); }
    if ($p['eye_color'] === '' && preg_match('/\byeux\s+([\p{L}-]+(?:\s+(?:clairs?|foncés?|verts?|bleus?|gris|bruns?|roux))?)/iu', $text, $m)) { $set['eye_color'] = mb_strtolower(trim($m[1])); }
    $was = array_intersect_key($p, $set); $cols = implode(', ', array_map(static fn($c) => $c . '=?', array_keys($set)));
    $pdo->prepare("UPDATE persons SET {$cols}, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([...array_values($set), $pid]);
    if (function_exists('log_change')) { log_change($pdo, 'person', $pid, 'update', 'Signalement ajouté : ' . person_label_by_id($pdo, $pid), $was, $set); }
    $O['own'][] = ['op' => 'cases', 'id' => $pid, 'was' => $was, 'now' => $set]; $O['already'] = false;
    return true;
}

/* ═════════════ reprendre ═════════════ */

/** ce que tu peux changer toi-même dans ce qu’une trouvaille a créé : son empreinte change avec, et « ↶ » garde alors la tienne */
const TRV_PRINT = ['cx_basket_items' => ['basket_id', 'title', 'value', 'note', 'used'], 'person_relations' => ['person_id', 'other_id', 'other_name', 'rel_type', 'rel_label', 'date_from', 'date_to', 'place_id', 'note'],
    'research_journal' => ['title', 'body', 'result', 'next_step'], 'investigations' => ['title', 'question', 'known_facts', 'documents', 'status']];
function trv_print(PDO $pdo, string $t, int $id): string
{
    if (!isset(TRV_PRINT[$t]) || !db_table_exists($pdo, $t)) { return ''; } $r = trv_all($pdo, "SELECT * FROM {$t} WHERE id=?", [$id])[0] ?? null;
    return $r ? substr(hash('sha256', trv_json(array_map(static fn($c) => (string) ($r[$c] ?? ''), TRV_PRINT[$t]))), 0, 16) : '';
}

/** @return array[] ce qui reste, parce que tu l’as changé toi-même depuis : [{label, person_id, on: 'fiche'|'ailleurs', hold: les fiches dont ça a besoin}] */
function trv_undo_own(PDO $pdo, array $own): array
{
    $kept = []; $mine = static fn(string $t, int $id, mixed $sum): bool => is_string($sum) && $sum !== '' && ($p = trv_print($pdo, $t, $id)) !== '' && $p !== $sum;
    foreach (array_reverse($own) as $o) {
        if (!is_array($o)) { continue; } $id = safe_int($o['id'] ?? 0);
        switch ($o['op'] ?? '') {
            case 'panier': require_once __DIR__ . '/connexions.php'; if (!db_table_exists($pdo, 'cx_basket_items')) { break; }
                foreach (trv_ids($o['ids'] ?? []) as $k => $i) { if ($mine('cx_basket_items', $i, $o['sum'][$k] ?? '')) { $kept[] = ['label' => i18n_t('Panier') . ' : ' . (string) trv_one($pdo, 'SELECT title FROM cx_basket_items WHERE id=?', [$i]), 'person_id' => 0, 'on' => 'ailleurs']; continue; } $pdo->prepare('DELETE FROM cx_basket_items WHERE id=?')->execute([$i]); } break;
            case 'relation': require_once __DIR__ . '/relations_reseau.php'; $r = db_table_exists($pdo, 'person_relations') ? (trv_all($pdo, 'SELECT person_id, other_id FROM person_relations WHERE id=?', [$id])[0] ?? null) : null; if (!$r) { break; }
                if ($mine('person_relations', $id, $o['sum'] ?? '')) { $kept[] = ['label' => person_label_by_id($pdo, (int) $r['person_id']) . ((int) $r['other_id'] ? ' ↔ ' . person_label_by_id($pdo, (int) $r['other_id']) : ''), 'person_id' => (int) $r['person_id'], 'on' => 'fiche', 'hold' => [(int) $r['person_id'], (int) $r['other_id']]]; break; } rs_delete($pdo, ['id' => $id]); rgd_forget($pdo, [['person_relations', $id]]); if (!empty($o['source'])) { rgd_free_made($pdo, ['done' => [['table' => 'sources', 'id' => safe_int($o['source'])]]]); } break; // sa source, si plus rien ne s’en sert
            case 'cases': // la valeur d’avant, case par case, si personne n’y a retouché depuis
                if (!person_exists($pdo, $id)) { break; } assert_person_unlocked($pdo, $id); $cur = trv_all($pdo, 'SELECT * FROM persons WHERE id=?', [$id])[0] ?? []; $left = [];
                foreach (['physical_description' => 'Signalement', 'height_text' => i18n_t('Taille', [], 'height'), 'eye_color' => 'Yeux'] as $c => $w) { if (!isset($o['now'][$c])) { continue; } $v = (string) ($cur[$c] ?? '');
                    if ($v === (string) $o['now'][$c]) { $pdo->prepare("UPDATE persons SET {$c}=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([(string) ($o['was'][$c] ?? ''), $id]); } elseif ($v !== '' && $v !== (string) ($o['was'][$c] ?? '')) { $left[] = i18n_t($w); } }
                if ($left) { $kept[] = ['label' => implode(', ', $left) . ' → ' . person_label_by_id($pdo, $id), 'person_id' => $id, 'on' => 'fiche', 'hold' => [0]]; } break;
            case 'journal': if (!trv_one($pdo, 'SELECT 1 FROM research_journal WHERE id=?', [$id])) { break; }
                if ($mine('research_journal', $id, $o['sum'] ?? '')) { $kept[] = ['label' => (string) trv_one($pdo, 'SELECT title FROM research_journal WHERE id=?', [$id]), 'person_id' => 0, 'on' => 'ailleurs']; break; } delete_research_note($pdo, ['id' => $id]); break;
            case 'enquete': // créée pour cet arrivage : elle s’en va si rien d’autre n’y a été mis, et si tu ne l’as pas changée
                if (!record_exists($pdo, 'investigations', $id)) { break; } $busy = $mine('investigations', $id, $o['sum'] ?? '');
                foreach (rgd_tables_with($pdo, 'investigation_id') as $t) { if (in_array($t, ['trouvailles', 'investigation_persons'], true)) { continue; } if (trv_one($pdo, 'SELECT 1 FROM "' . str_replace('"', '', $t) . '" WHERE investigation_id=? LIMIT 1', [$id])) { $busy = true; } }
                if ($busy) { $kept[] = ['label' => i18n_t('Enquête') . ' : ' . (string) trv_one($pdo, 'SELECT title FROM investigations WHERE id=?', [$id]), 'person_id' => 0, 'on' => 'ailleurs']; } else { delete_investigation($pdo, ['id' => $id]); } break;
        }
    }
    return $kept;
}

/** ce que lib/ranger_dest.php dit avoir gardé ([{label, person_id, table, id}]), dit avec les mots de la ligne */
function trv_kept(array $L, string $label, int $pid): array
{
    $out = []; foreach ($L as $k) { if (is_array($k)) { $out[] = ['label' => rgd_str($label !== '' ? $label : ($k['label'] ?? ''), 300), 'person_id' => safe_int($k['person_id'] ?? 0) ?: $pid, 'on' => in_array($k['table'] ?? '', ['investigation_items', 'investigation_negatives', 'investigation_media', 'research_journal', 'atelier_items', 'history_events', 'village_memo', 'cited_names', 'courriers', 'person_folder_items'], true) ? 'ailleurs' : 'fiche']; } }
    return $out;
}

/** une ligne rangée redevient « à vérifier », et tout ce qu’elle avait écrit s’en va ; ce que tu as changé toi-même reste, et la ligne avec : [ce qui est gardé, la ligne est encore rangée] */
function trv_undo_item(PDO $pdo, array $r): array
{
    foreach (trv_arr($r['seen_json']) as $w) { if (is_array($w)) { $pdo->prepare("UPDATE source_links SET quality=? WHERE id=? AND quality='3'")->execute([rgd_str($w[1] ?? '', 20), safe_int($w[0] ?? 0)]); } } // « vu sur l’acte » n’est pas une correction
    $c = trv_arr($r['receipt_json']); $L = array_values(array_filter(is_array($c['r'] ?? null) ? $c['r'] : [], 'is_array')); $label = (string) $r['label']; $pid = (int) $r['person_id']; $kept = [];
    foreach ($L as $R) { array_push($kept, ...trv_kept(rgd_touched($pdo, $R), $label, $pid)); } // un fait corrigé, une fiche complétée à la main : toute la ligne reste, avec son image et son lien
    if (!$kept) {
        $kept = trv_undo_own($pdo, is_array($c['own'] ?? null) ? $c['own'] : []); $hold = array_merge([], ...array_column($kept, 'hold')); $kept = array_map(static fn($k) => array_diff_key($k, ['hold' => 1]), $kept);
        foreach (in_array(0, $hold, true) ? [] : array_reverse($L) as $R) { // (0 : le signalement est gardé, sa source aussi)
            $new = array_map(static fn($d) => safe_int($d['id'] ?? 0), array_filter(is_array($R['done'] ?? null) ? $R['done'] : [], static fn($d) => is_array($d) && ($d['table'] ?? '') === 'persons' && !isset($d['was'])));
            if (!array_intersect($new, $hold)) { array_push($kept, ...trv_kept(rgd_undo($pdo, $R), $label, $pid)); } // la fiche créée pour un lien que tu as changé reste avec lui
        }
    }
    if ($kept && (!(int) $r['event_id'] || trv_one($pdo, 'SELECT 1 FROM events WHERE id=?', [(int) $r['event_id']]))) { foreach (trv_arr($r['seen_json']) as $w) { if (is_array($w)) { $pdo->prepare("UPDATE source_links SET quality='3' WHERE id=?")->execute([safe_int($w[0] ?? 0)]); } } return [$kept, true]; }
    $pdo->prepare("UPDATE trouvailles_items SET state='a_verifier', receipt_json='', event_id=NULL, seq=0, seen=0, seen_json='', filed_at='', label='' WHERE id=?")->execute([(int) $r['id']]);
    return [$kept, false];
}

/** les images entrées avec l’arrivage, quand plus rien ne s’en sert */
function trv_drop_media(PDO $pdo, array $lot): array
{
    $left = []; foreach (trv_ids(trv_arr($lot['media_json'])) as $m) {
        if (!record_exists($pdo, 'media', $m)) { continue; }
        $used = trv_one($pdo, 'SELECT 1 FROM media_links WHERE media_id=? LIMIT 1', [$m]) || trv_one($pdo, 'SELECT 1 FROM investigation_media WHERE media_id=? LIMIT 1', [$m]) || trv_one($pdo, 'SELECT 1 FROM persons WHERE portrait_media_id=? LIMIT 1', [$m]);
        if ($used) { $left[] = $m; } else { delete_media($pdo, ['media_id' => $m]); }
    }
    $pdo->prepare('UPDATE trouvailles SET media_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([trv_json($left), (int) $lot['id']]);
    return $left;
}

/* ═════════════ les arrivages ═════════════ */

function trv_lot_row(PDO $pdo, int $id): array
{
    $l = trv_ready($pdo) ? (trv_all($pdo, 'SELECT * FROM trouvailles WHERE id=?', [$id])[0] ?? null) : null;
    if (!$l) { throw new LcndaBadInput(i18n_t('Cet arrivage n’existe plus.')); }
    return $l;
}

function trv_lot_out(PDO $pdo, array $l): array
{
    $n = ['a_verifier' => 0, 'range' => 0, 'ecarte' => 0, 'deja' => 0, 'vu' => 0];
    foreach (trv_all($pdo, 'SELECT state, count(*) AS n, sum(seen) AS v FROM trouvailles_items WHERE lot_id=? GROUP BY state', [(int) $l['id']]) as $r) { $n[(string) $r['state']] = (int) $r['n']; if ($r['state'] === 'range') { $n['vu'] = (int) $r['v']; } }
    $inv = (int) $l['investigation_id'];
    return ['id' => (int) $l['id'], 'person' => trv_who($pdo, (int) $l['person_id']) ?: null, 'investigation' => $inv ? ['id' => $inv, 'title' => (string) trv_one($pdo, 'SELECT title FROM investigations WHERE id=?', [$inv])] : null, 'who' => (string) $l['who'], 'who_name' => (string) $l['who_name'], 'via' => (string) $l['via'],
        'date' => (string) $l['found_on'], 'title' => (string) $l['title'], 'keep' => (string) $l['keep'], 'raw' => $l['raw_text'] !== '', 'medias' => count(trv_arr($l['media_json'])), 'at' => (string) $l['created_at'], 'n' => $n];
}

function trv_item_out(PDO $pdo, array $r): array
{
    $c = trv_arr($r['receipt_json']);
    return ['id' => (int) $r['id'], 'lot' => (int) $r['lot_id'], 'row' => trv_row(trv_arr($r['data_json'])), 'changed' => $r['orig_json'] !== '', 'person_id' => (int) $r['person_id'], 'state' => (string) $r['state'], 'dest' => (string) $r['dest'], 'label' => (string) $r['label'], 'event_id' => (int) $r['event_id'],
        'open' => $c['open'] ?? null, 'seen' => (int) $r['seen'], 'at' => (string) $r['filed_at']];
}

function trv_state(PDO $pdo): array
{
    $out = ['closed' => trv_closed(), 'lots' => [], 'pending' => 0, 'todo' => 0];
    if ($out['closed'] || !trv_ready($pdo)) { return $out; }
    $out['pending'] = (int) trv_one($pdo, "SELECT count(*) FROM trouvailles_items i JOIN trouvailles l ON l.id=i.lot_id WHERE i.state='a_verifier' AND l.removed_at=''");
    $out['todo'] = (int) trv_one($pdo, "SELECT count(*) FROM trouvailles_items i JOIN trouvailles l ON l.id=i.lot_id WHERE i.seen=0 AND " . TRV_ALIVE);
    foreach (trv_all($pdo, "SELECT * FROM trouvailles WHERE removed_at='' ORDER BY id DESC LIMIT 300") as $l) { $out['lots'][] = trv_lot_out($pdo, $l); }
    return $out;
}

function trv_lot(PDO $pdo, array $q): array
{
    $l = trv_lot_row($pdo, safe_int($q['id'] ?? 0));
    $o = ['lot' => trv_lot_out($pdo, $l), 'items' => array_map(static fn($r) => trv_item_out($pdo, $r), trv_all($pdo, 'SELECT * FROM trouvailles_items WHERE lot_id=? ORDER BY position, id LIMIT 700', [(int) $l['id']]))];
    if (!empty($q['raw'])) { $o['raw'] = (string) $l['raw_text']; }
    return $o;
}

/** 🗂 ce qui est sur une fiche et n’a pas encore été vu sur l’acte, fiche par fiche */
function trv_todo(PDO $pdo): array
{
    if (!trv_ready($pdo)) { return ['people' => []]; }
    $by = [];
    foreach (trv_all($pdo, "SELECT i.*, l.who, l.who_name, l.found_on FROM trouvailles_items i JOIN trouvailles l ON l.id=i.lot_id WHERE i.seen=0 AND " . TRV_ALIVE . " ORDER BY i.filed_at DESC, i.id LIMIT 600") as $r) {
        $pid = (int) $r['person_id']; $by[$pid] ??= ['person' => trv_who($pdo, $pid) ?: null, 'items' => []];
        $by[$pid]['items'][] = trv_item_out($pdo, $r) + ['who' => (string) $r['who'], 'who_name' => (string) $r['who_name'], 'date' => (string) $r['found_on']];
    }
    return ['people' => array_values($by)];
}

/** les marques d’une fiche (« 🤖 à vérifier ») : pour la fiche elle-même (api.php, person_detail) ; [] en consultation, ou si rien n’est arrivé */
function trv_marks(PDO $pdo, int $pid): array
{
    if (trv_closed() || !trv_ready($pdo)) { return []; }
    $L = trv_all($pdo, "SELECT i.*, l.who, l.who_name, l.found_on FROM trouvailles_items i JOIN trouvailles l ON l.id=i.lot_id WHERE " . TRV_ALIVE . "
        AND (i.person_id=? OR (l.person_id=? AND i.data_json LIKE ?) OR i.event_id IN (SELECT e.id FROM events e JOIN families f ON f.id=e.family_id WHERE f.partner1_id=? OR f.partner2_id=?)) ORDER BY i.id LIMIT 200", [$pid, $pid, '%"type":"personne"%', $pid, $pid]);
    return array_map(static fn($r) => trv_item_out($pdo, $r) + ['who' => (string) $r['who'], 'who_name' => (string) $r['who_name'], 'date' => (string) $r['found_on']], $L);
}

/* ═════════════ écrire ═════════════ */

/** les renseignements d’un arrivage, vérifiés : [colonne => valeur] */
function trv_lot_clean(PDO $pdo, array $d): array
{
    $pid = safe_int($d['person_id'] ?? 0); if ($pid && !person_exists($pdo, $pid)) { throw new LcndaBadInput(i18n_t('Cette fiche n’existe plus : choisis-en une autre.')); }
    $inv = safe_int($d['investigation_id'] ?? 0); if ($inv && !record_exists($pdo, 'investigations', $inv)) { throw new LcndaBadInput(i18n_t('Cette enquête n’existe plus : choisis-en une autre.')); }
    $day = rgd_str($d['date'] ?? '', 10); $keep = in_array($d['keep'] ?? '', TRV_KEEP, true) ? (string) $d['keep'] : 'ext';
    return ['person_id' => $pid ?: null, 'investigation_id' => $inv ?: null, 'who' => in_array($d['who'] ?? '', TRV_WHO, true) ? (string) $d['who'] : 'ia', 'who_name' => rgd_str($d['who_name'] ?? '', 120), 'via' => in_array($d['via'] ?? '', TRV_VIA, true) ? (string) $d['via'] : 'coller',
        'found_on' => trv_day($day) !== '' ? $day : date_ici('Y-m-d'), 'title' => rgd_str($d['title'] ?? '', 200), 'keep' => $keep, 'raw_text' => $keep === 'tout' ? rgd_long($d['raw'] ?? '', TRV_RAW) : ''];
}

function trv_lot_new(PDO $pdo, array $v): int
{
    $pdo->prepare('INSERT INTO trouvailles(' . implode(',', array_keys($v)) . ') VALUES(' . implode(',', array_fill(0, count($v), '?')) . ')')->execute(array_values($v));
    return (int) $pdo->lastInsertId();
}

/** garder ou mettre à jour les lignes : [place dans la liste => n° de la ligne] */
function trv_rows_store(PDO $pdo, int $lot, array $rows): array
{
    if (count($rows) > TRV_ROWS) { throw new LcndaBadInput(i18n_t('Trop de lignes d’un coup : {n} au plus.', ['n' => TRV_ROWS])); }
    $ids = []; $ins = $pdo->prepare('INSERT INTO trouvailles_items(lot_id, position, data_json, state, person_id) VALUES(?,?,?,?,?)'); $pos = (int) trv_one($pdo, 'SELECT COALESCE(max(position),0) FROM trouvailles_items WHERE lot_id=?', [$lot]);
    foreach (array_values($rows) as $i => $x) {
        if (!is_array($x)) { throw new LcndaBadInput(i18n_t('Une ligne n’a pas pu être lue.')); }
        $row = trv_row($x['row'] ?? null); $st = in_array($x['state'] ?? '', ['a_verifier', 'ecarte', 'deja'], true) ? (string) $x['state'] : 'a_verifier'; $id = safe_int($x['id'] ?? 0); $pid = safe_int(is_array($x['ask'] ?? null) ? ($x['ask']['pid'] ?? 0) : 0); $pid = $pid && person_exists($pdo, $pid) ? $pid : null;
        if ($id) {
            $old = trv_all($pdo, 'SELECT * FROM trouvailles_items WHERE id=? AND lot_id=?', [$id, $lot])[0] ?? null; if (!$old) { throw new LcndaBadInput(i18n_t('Une ligne de cet arrivage n’existe plus : rouvre-le.')); }
            if ($old['state'] === 'range') { $ids[$i] = $id; continue; }
            $j = trv_json($row); $was = trv_json(trv_row(trv_arr($old['data_json']))); $orig = $old['orig_json'] !== '' ? (string) $old['orig_json'] : ($was !== $j ? (string) $old['data_json'] : '');
            $pdo->prepare('UPDATE trouvailles_items SET data_json=?, orig_json=?, state=?, person_id=? WHERE id=?')->execute([$j, $orig, $st, $pid, $id]); $ids[$i] = $id; continue;
        }
        $ins->execute([$lot, ++$pos, trv_json($row), $st, $pid]); $ids[$i] = (int) $pdo->lastInsertId();
    }
    return $ids;
}

/** ⏸ garder pour plus tard, ou 📬 déposé par une IA : rien n’est rangé */
function trv_keep(PDO $pdo, array $d): array
{
    $rows = is_array($d['rows'] ?? null) ? $d['rows'] : []; if (!$rows) { throw new LcndaBadInput(i18n_t('Aucune ligne à garder.')); }
    $id = safe_int($d['lot_id'] ?? 0); $v = trv_lot_clean($pdo, is_array($d['lot'] ?? null) ? $d['lot'] : []);
    if ($id) { trv_lot_row($pdo, $id); $pdo->prepare('UPDATE trouvailles SET person_id=?, investigation_id=?, who=?, who_name=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$v['person_id'], $v['investigation_id'], $v['who'], $v['who_name'], $id]); }
    else { $id = trv_lot_new($pdo, $v); }
    return ['lot_id' => $id, 'ids' => trv_rows_store($pdo, $id, $rows)];
}

/** ＋ ajouter les lignes cochées : chacune à sa place, avec son reçu ; une ligne refusée n’empêche pas les autres */
function trv_place(PDO $pdo, array $d): array
{
    $rows = array_values(is_array($d['rows'] ?? null) ? $d['rows'] : []); $ask = array_filter($rows, static fn($x) => is_array($x) && is_array($x['ask'] ?? null) && !empty($x['ask']['go'])); if (!$ask) { throw new LcndaBadInput(i18n_t('Coche au moins une ligne.')); }
    $kept = trv_keep($pdo, $d); $lid = $kept['lot_id']; $lot = trv_lot_row($pdo, $lid); $own = trv_arr($lot['own_json']); $new = safe_int($d['lot_id'] ?? 0) === 0;
    $media = array_values(array_unique([...trv_ids(trv_arr($lot['media_json'])), ...array_values(array_filter(trv_ids($d['medias'] ?? []), static fn($m) => record_exists($pdo, 'media', $m)))]));
    $title = rgd_str($d['enquete'] ?? '', 200);
    if (!(int) $lot['investigation_id'] && $title !== '') { // 🕵️ une enquête neuve, pour ces trouvailles
        if (!(int) $lot['person_id']) { throw new LcndaBadInput(i18n_t('Choisis d’abord la personne.')); }
        $inv = (int) save_investigation($pdo, ['person_id' => (int) $lot['person_id'], 'title' => $title, 'status' => 'open'])['id']; $own[] = ['op' => 'enquete', 'id' => $inv, 'sum' => trv_print($pdo, 'investigations', $inv)]; $lot['investigation_id'] = $inv;
        $pdo->prepare('UPDATE trouvailles SET investigation_id=? WHERE id=?')->execute([$inv, $lid]);
    }
    $ids = $kept['ids']; $made = []; // les fiches déjà créées par cet arrivage : jamais deux fois la même
    foreach (db_table_exists($pdo, 'rgd_made') ? trv_all($pdo, "SELECT p.id, p.first_name, p.last_name FROM persons p JOIN rgd_made m ON m.kind='person' AND m.id=p.id JOIN trouvailles_items i ON i.person_id=p.id AND i.lot_id=? AND i.state='range'", [$lid]) : [] as $p) { $made[rgd_fold(trim($p['first_name'] . ' ' . $p['last_name']))] = (int) $p['id']; }
    $ctx = ['lot' => $lot, 'inv' => (int) $lot['investigation_id'], 'folders' => trv_ids($d['folders'] ?? [], 20), 'made' => $made];
    $order = array_keys($ask); usort($order, static fn($a, $b) => (int) (trv_row($rows[$b]['row'] ?? null)['type'] === 'personne') <=> (int) (trv_row($rows[$a]['row'] ?? null)['type'] === 'personne') ?: $a <=> $b); // les personnes d’abord : leurs faits les retrouvent
    $seq = (int) trv_one($pdo, 'SELECT COALESCE(max(seq),0) FROM trouvailles_items'); $done = []; $bad = []; $n = 0; $already = 0;
    foreach ($order as $i) {
        $x = $rows[$i]; $id = (int) ($ids[$i] ?? 0); $row = trv_row($x['row'] ?? null); if (!$id || trv_one($pdo, 'SELECT state FROM trouvailles_items WHERE id=?', [$id]) === 'range') { continue; }
        $pdo->exec('SAVEPOINT trv_ligne'); $save = $ctx['made'];
        try {
            $R = trv_file($pdo, $row, $x['ask'], $ctx); $pdo->exec('RELEASE trv_ligne');
            if ($lot['keep'] === 'non') { $row['citation'] = ''; }
            $dest = in_array($x['ask']['dest'] ?? '', TRV_DESTS, true) ? (string) $x['ask']['dest'] : 'piste'; if ($R['already']) { $already++; }
            $pdo->prepare("UPDATE trouvailles_items SET data_json=?, state=?, dest=?, label=?, receipt_json=?, event_id=?, person_id=?, seq=?, seen=?, filed_at=CURRENT_TIMESTAMP WHERE id=?")
                ->execute([trv_json($row), $R['already'] ? 'deja' : 'range', $dest, rgd_str($R['label'], 300), trv_json(['r' => $R['r'], 'own' => $R['own'], 'open' => $R['open']]), $R['event_id'] ?: null, $R['person_id'] && person_exists($pdo, $R['person_id']) ? $R['person_id'] : null, ++$seq, !empty($x['ask']['seen']) ? 1 : 0, $id]);
            if (!$R['already']) { $n++; } $done[] = ['i' => $i, 'id' => $id, 'label' => $R['label'], 'open' => $R['open'], 'already' => $R['already'], 'event_id' => $R['event_id']];
        } catch (LcndaBadInput | RuntimeException $e) {
            if ($e instanceof PDOException) { throw $e; } // la base : tout s’arrête, rien n’est écrit
            $pdo->exec('ROLLBACK TO trv_ligne'); $pdo->exec('RELEASE trv_ligne'); $ctx['made'] = $save; $bad[] = ['i' => $i, 'id' => $id, 'error' => $e->getMessage()];
        }
    }
    if (!$done) { throw new LcndaBadInput(($bad[0]['error'] ?? '') !== '' ? $bad[0]['error'] : i18n_t('Rien n’a pu être rangé.')); }
    if (!empty($d['journal']) && (int) $lot['person_id'] && $n) { // 📓 une ligne dans le journal des recherches
        $day = trv_day((string) $lot['found_on']); $cnt = static fn(string $k): int => count(array_filter($done, static fn($x) => !$x['already'] && ($rows[$x['i']]['ask']['dest'] ?? '') === $k)); $facts = $n - $cnt('piste') - $cnt('rien'); $say = [];
        if ($facts) { $say[] = $facts > 1 ? i18n_t('{n} infos rangées', ['n' => $facts]) : i18n_t('1 info rangée'); } if ($cnt('piste')) { $say[] = $cnt('piste') > 1 ? i18n_t('{n} pistes', ['n' => $cnt('piste')]) : i18n_t('1 piste'); } if ($cnt('rien')) { $say[] = $cnt('rien') > 1 ? i18n_t('{n} recherches sans résultat', ['n' => $cnt('rien')]) : i18n_t('1 recherche sans résultat'); }
        $j = save_research_note($pdo, ['person_id' => (int) $lot['person_id'], 'title' => i18n_t('Trouvailles : {nom}, {date}', ['nom' => trv_who_text($lot), 'date' => $day]), 'body' => ($lot['via'] === 'cle' && $lot['title'] !== '' ? i18n_t('Question : {q}', ['q' => $lot['title']]) . "\n" : '') . implode("\n", array_slice(array_map(static fn($x) => '- ' . $x['label'], array_filter($done, static fn($x) => !$x['already'])), 0, 60)), 'result' => implode(', ', $say), 'next_step' => '']);
        $own[] = ['op' => 'journal', 'id' => (int) $j['id'], 'sum' => trv_print($pdo, 'research_journal', (int) $j['id'])];
    }
    $pdo->prepare('UPDATE trouvailles SET media_json=?, own_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([trv_json($media), trv_json($own), $lid]);
    if (function_exists('log_change')) { log_change($pdo, (int) $lot['person_id'] ? 'person' : 'trouvailles', (int) $lot['person_id'] ?: $lid, 'update', 'Trouvailles rangées : ' . $n . ($n > 1 ? ' lignes' : ' ligne')); }
    return ['lot_id' => $lid, 'filed' => $n, 'already' => $already, 'problems' => $bad, 'done' => $done, 'new_lot' => $new];
}

/** ↶ tout reprendre (l’arrivage entier, ou quelques lignes) : images comprises ; ce que tu as changé toi-même reste, et c’est dit (kept ; still = les lignes encore rangées) */
function trv_back(PDO $pdo, array $d): array
{
    $lot = trv_lot_row($pdo, safe_int($d['lot_id'] ?? 0)); $only = trv_ids($d['ids'] ?? [], TRV_ROWS); $n = 0; $kept = []; $still = [];
    foreach (trv_all($pdo, "SELECT * FROM trouvailles_items WHERE lot_id=? AND state IN ('range','deja') AND receipt_json<>'' ORDER BY seq DESC, id DESC", [(int) $lot['id']]) as $r) {
        if ($only && !in_array((int) $r['id'], $only, true)) { continue; }
        [$k, $in] = trv_undo_item($pdo, $r); array_push($kept, ...$k); if ($in) { $still[] = (int) $r['id']; } elseif ($r['state'] === 'range') { $n++; } // « déjà là » : rien à enlever, la ligne redevient seulement à vérifier
    }
    if (!trv_one($pdo, "SELECT 1 FROM trouvailles_items WHERE lot_id=? AND state='range' LIMIT 1", [(int) $lot['id']])) { array_push($kept, ...trv_undo_own($pdo, trv_arr($lot['own_json']))); $pdo->prepare("UPDATE trouvailles SET own_json='[]' WHERE id=?")->execute([(int) $lot['id']]); }
    trv_drop_media($pdo, $lot);
    return ['lot_id' => (int) $lot['id'], 'undone' => $n, 'kept' => array_values(array_unique($kept, SORT_REGULAR)), 'still' => $still];
}

/** ✓ Vu sur l’acte : la marque s’en va, et la citation devient une preuve directe (reprenable) */
function trv_seen(PDO $pdo, array $d): array
{
    $on = !empty($d['on']); $n = 0;
    foreach (trv_ids($d['ids'] ?? [], TRV_ROWS) as $id) {
        $r = trv_ready($pdo) ? (trv_all($pdo, "SELECT * FROM trouvailles_items WHERE id=? AND state='range'", [$id])[0] ?? null) : null; if (!$r || (bool) $r['seen'] === $on) { continue; }
        if ($on) {
            $was = []; foreach (trv_arr($r['receipt_json'])['r'] ?? [] as $R) { foreach ($R['done'] ?? [] as $x) { if (($x['table'] ?? '') !== 'source_links') { continue; } $q = trv_one($pdo, "SELECT COALESCE(quality,'') FROM source_links WHERE id=?", [safe_int($x['id'])]); if ($q === false || $q === '3') { continue; } $was[] = [safe_int($x['id']), (string) $q]; $pdo->prepare("UPDATE source_links SET quality='3' WHERE id=?")->execute([safe_int($x['id'])]); } }
            $pdo->prepare('UPDATE trouvailles_items SET seen=1, seen_json=? WHERE id=?')->execute([trv_json($was), $id]);
        } else {
            foreach (trv_arr($r['seen_json']) as $w) { if (is_array($w)) { $pdo->prepare("UPDATE source_links SET quality=? WHERE id=? AND quality='3'")->execute([rgd_str($w[1] ?? '', 20), safe_int($w[0] ?? 0)]); } }
            $pdo->prepare("UPDATE trouvailles_items SET seen=0, seen_json='' WHERE id=?")->execute([$id]);
        }
        $n++;
    }
    return ['n' => $n];
}

function trv_write(PDO $pdo, array $d): array
{
    $op = rgd_str($d['op'] ?? '', 40);
    $go = match ($op) {
        'garder' => static fn() => trv_keep($pdo, $d),
        'ranger' => static fn() => trv_place($pdo, $d),
        'annuler' => static fn() => trv_back($pdo, $d),
        'vu' => static fn() => trv_seen($pdo, $d),
        'ecarter' => static function () use ($pdo, $d): array { // 🙈 ne plus la voir dans « À vérifier », ou l’y remettre
            $n = 0; $to = !empty($d['on']) ? 'ecarte' : 'a_verifier'; $q = $pdo->prepare("UPDATE trouvailles_items SET state=? WHERE id=? AND state=?"); foreach (trv_ids($d['ids'] ?? [], TRV_ROWS) as $id) { $q->execute([$to, $id, $to === 'ecarte' ? 'a_verifier' : 'ecarte']); $n += $q->rowCount(); } return ['n' => $n];
        },
        'retirer' => static function () use ($pdo, $d): array { // de la liste ; ce qui est rangé reste, sauf si on demande tout
            $l = trv_lot_row($pdo, safe_int($d['lot_id'] ?? 0)); $n = 0; if (!empty($d['tout'])) { $n = trv_back($pdo, ['lot_id' => (int) $l['id']])['undone']; }
            $pdo->prepare('UPDATE trouvailles SET removed_at=CURRENT_TIMESTAMP WHERE id=?')->execute([(int) $l['id']]);
            $pdo->exec("DELETE FROM trouvailles WHERE removed_at<>'' AND removed_at < datetime('now','-60 days')");
            return ['lot_id' => (int) $l['id'], 'undone' => $n];
        },
        'remettre' => static function () use ($pdo, $d): array { $l = trv_lot_row($pdo, safe_int($d['lot_id'] ?? 0)); $pdo->prepare("UPDATE trouvailles SET removed_at='' WHERE id=?")->execute([(int) $l['id']]); return ['lot_id' => (int) $l['id']]; },
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
    if (!trv_ready($pdo) && !in_array($op, ['garder', 'ranger'], true)) { throw new LcndaBadInput(i18n_t('Cet arrivage n’existe plus.')); }
    begin_write_transaction($pdo);
    try { trv_schema($pdo); $r = $go(); $pdo->commit(); }
    catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    return $r + ['ok' => true];
}

/* ═════════════ les demandes ═════════════ */

/* ═════════════ « ⤓ Prendre l’image sur le site » (POST trv_image {url}) ═════════════
 * Seulement Gallica et Wikimedia / Wikipédia : une image, sur ton clic ; https, une adresse publique revérifiée à chaque redirection
 * (link_safe_resolve), 25 Mo au plus. L’image est rendue à l’écran : rien n’est rangé ici.
 * Essai sans réseau : GENEALOGY_TEST=1 + LCNDA_TEST_TRV_IMG (un fichier image de cet ordinateur). */
const TRV_IMG_MAX = 25 * 1024 * 1024;

/** ce site est-il permis ? (l’adresse donnée, et chaque redirection) */
function trv_image_host(string $url): bool
{
    $p = parse_url($url); $h = strtolower((string) ($p['host'] ?? ''));
    return strtolower((string) ($p['scheme'] ?? '')) === 'https' && !isset($p['user']) && !isset($p['pass']) && !isset($p['port']) && ($h === 'gallica.bnf.fr' || preg_match('/^(?:[a-z0-9-]+\.)*(?:wikimedia|wikipedia)\.org$/', $h) === 1);
}

/** la page montrée → l’adresse de son image : [adresse, nom du fichier, de qui elle vient] ; null : ce n’est pas une page d’image */
function trv_image_address(string $url): ?array
{
    $url = (string) preg_replace('#^http://#i', 'https://', trim($url)); if (!trv_image_host($url)) { return null; }
    $path = rawurldecode((string) parse_url($url, PHP_URL_PATH));
    if (preg_match('#/ark:/12148/([a-z0-9]{4,40})#i', $path, $m) && str_contains(strtolower($url), 'gallica.')) { // une vue de Gallica (f1 si la vue n’est pas dite)
        $n = preg_match('#/f(\d{1,5})(?:[./]|$)#', $path, $v) ? (int) $v[1] : 1;
        return ['https://gallica.bnf.fr/iiif/ark:/12148/' . $m[1] . '/f' . $n . '/full/full/0/native.jpg', 'gallica-' . $m[1] . '-f' . $n . '.jpg', 'Source gallica.bnf.fr / BnF'];
    }
    $img = '/\.(?:jpe?g|png|gif|tiff?|webp)$/i';
    if (preg_match('#^/wiki/[^/:]{2,30}:(.+)$#u', $path, $m) && preg_match($img, $m[1])) { return ['https://commons.wikimedia.org/wiki/Special:FilePath/' . rawurlencode(str_replace(' ', '_', $m[1])) . '?width=2400', $m[1], i18n_t('Wikimedia Commons, auteur et licence à lire sur sa page')]; }
    if (preg_match($img, $path) && str_starts_with($url, 'https://upload.wikimedia.org/')) { return [$url, basename($path), i18n_t('Wikimedia Commons, auteur et licence à lire sur sa page')]; }
    return null;
}

function trv_image(array $d): array
{
    $to = trv_image_address(rgd_str($d['url'] ?? '', 2000)); if (!$to) { throw new LcndaBadInput(i18n_t('L’app ne prend une image que sur Gallica ou Wikimedia. Ailleurs, enregistre-la puis dépose-la ici.')); }
    [$url, $name, $credit] = $to; $test = (string) getenv('LCNDA_TEST_TRV_IMG');
    if (getenv('GENEALOGY_TEST') === '1' && $test !== '') { $body = (string) @file_get_contents($test); }
    else {
        if (!function_exists('link_safe_resolve')) { require_once __DIR__ . '/collections.php'; } if (!function_exists('curl_init')) { throw new RuntimeException(i18n_t('Téléchargement impossible : PHP n’a pas l’extension curl.')); }
        for ($hop = 0; ; $hop++) {
            if ($hop > 5) { throw new RuntimeException(i18n_t('Trop de redirections.')); } if (!trv_image_host($url)) { throw new LcndaBadInput(i18n_t('Cette adresse mène à un autre site : l’image n’a pas été prise.')); }
            $ok = link_safe_resolve($url); if ($ok === null) { throw new LcndaBadInput(link_refused_text()); }
            $body = ''; $too = false; $ch = curl_init($url);
            curl_setopt_array($ch, ($ok !== '' ? [CURLOPT_RESOLVE => [$ok]] : []) + [CURLOPT_RETURNTRANSFER => false, CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_TIMEOUT => 60, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_USERAGENT => 'Mozilla/5.0 (LCNDA, image choisie par la personne)', CURLOPT_HTTPHEADER => ['Accept: image/*'],
                CURLOPT_PROXY => '', CURLOPT_NOPROXY => '*', CURLOPT_MAXFILESIZE => TRV_IMG_MAX, // jamais par un proxy : l’adresse vérifiée est bien celle qu’on joint
                CURLOPT_WRITEFUNCTION => static function ($c, string $part) use (&$body, &$too): int { $body .= $part; if (strlen($body) > TRV_IMG_MAX) { $too = true; return 0; } return strlen($part); }] + (function_exists('lcnda_curl_tls') ? lcnda_curl_tls() : []));
            curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $loc = (string) (curl_getinfo($ch, CURLINFO_REDIRECT_URL) ?: ''); $err = curl_errno($ch); unset($ch);
            if ($too || $err === CURLE_FILESIZE_EXCEEDED) { throw new LcndaBadInput(i18n_t('Image trop lourde (25 Mo au plus).')); }
            if (in_array($code, [301, 302, 303, 307, 308], true) && $loc !== '') { $url = link_absolute_url($url, $loc); continue; }
            if ($err || $code < 200 || $code >= 300) { throw new RuntimeException($code >= 400 ? i18n_t('Le site n’a pas donné l’image (réponse {n}). Ouvre la page et enregistre-la.', ['n' => $code]) : i18n_t('Le site ne répond pas : vérifie la connexion à Internet.')); }
            break;
        }
    }
    $i = @getimagesizefromstring($body); $types = [IMAGETYPE_JPEG => ['image/jpeg', 'jpg'], IMAGETYPE_PNG => ['image/png', 'png'], IMAGETYPE_GIF => ['image/gif', 'gif'], IMAGETYPE_WEBP => ['image/webp', 'webp']];
    if (!$i || !isset($types[$i[2] ?? 0])) { throw new LcndaBadInput(i18n_t('Cette adresse n’a pas donné une image. Ouvre la page, enregistre l’image, puis dépose-la ici.')); }
    [$mime, $ext] = $types[$i[2]]; $name = trim((string) preg_replace('/[^\p{L}\p{N}._ -]+/u', '_', (string) preg_replace('/\.[a-z0-9]{2,5}$/i', '', $name)), '._ ') ?: 'image';
    return ['base64' => base64_encode($body), 'name' => mb_substr($name, 0, 120) . '.' . $ext, 'type' => $mime, 'credit' => $credit];
}

function trv_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (trv_closed()) { if ($isWrite || $action !== 'trv_state') { throw new LcndaBadInput(i18n_t('Pas en mode consultation.')); } json_response(['closed' => true, 'lots' => [], 'pending' => 0, 'todo' => 0]); }
        if (str_starts_with($action, 'trv_lien')) { require_once __DIR__ . '/trouvailles_lien.php'; json_response(trvl_api($pdo, $action, $isWrite, $payload)); }
        $r = match (true) {
            !$isWrite && $action === 'trv_state' => trv_state($pdo),
            !$isWrite && $action === 'trv_lot' => trv_lot($pdo, $_GET),
            !$isWrite && $action === 'trv_todo' => trv_todo($pdo),
            !$isWrite && $action === 'trv_person' => (static function () use ($pdo): array { $id = safe_int($_GET['id'] ?? 0); $w = trv_who($pdo, $id); if (!$w) { throw new LcndaBadInput(i18n_t('Cette fiche n’existe plus : choisis-en une autre.')); } return ['person' => $w, 'known' => trv_known($pdo, $id), 'out' => trv_out($pdo, $id)]; })(),
            !$isWrite && $action === 'trv_share' => trv_share($pdo, safe_int($_GET['id'] ?? 0)),
            !$isWrite && $action === 'trv_marks' => ['marks' => trv_marks($pdo, safe_int($_GET['id'] ?? 0))],
            $isWrite && $action === 'trv_match' => trv_match($pdo, $payload),
            $isWrite && $action === 'trv_write' => trv_write($pdo, $payload),
            $isWrite && $action === 'trv_image' => trv_image($payload),
            default => throw new LcndaBadInput('Demande inconnue.'),
        };
        json_response($r);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (PDOException $e) { json_response(['error' => function_exists('readable_error_message') ? readable_error_message($e) : i18n_t('La base est occupée : réessaie dans un instant.')], 503); }
    catch (RuntimeException $e) { json_response(['error' => $e->getMessage()], 400); }
}
