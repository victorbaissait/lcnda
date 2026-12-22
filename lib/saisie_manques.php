<?php
declare(strict_types=1);

/**
 * 👶 Enfant sans vie et 💧 ondoiement : deux sortes d'événements prêtes à l'emploi (idée « ce qui manque », maquette
 * docs/design/ce-qui-manque.html). Construit sur l'existant : les types d'événements (event_types), l'import GEDCOM
 * (gedcom_event_type_id, gramps_event_labels qui lisait déjà « Stillbirth »), l'export GEDCOM (writeEvent), le passage
 * automatique à « Décédée » (event_auto_deceased : balise DEAT), les arbres (tree_data) et le génogramme (lib/diagram_nouveaux1.php).
 *
 *  - Enfant sans vie : balise DEAT + « 2 TYPE Enfant sans vie » à l'export (lu comme un décès par les autres logiciels, et la fiche
 *    passe d'elle-même « Décédée » : jamais prise pour une personne vivante). À l'import : BIRT, DEAT ou EVEN avec un TYPE
 *    « Stillborn », « Stillbirth », « Mort-né »… ; la balise « _STILLBORN » (Legacy, RootsMagic) sous BIRT ou DEAT aussi.
 *  - Ondoiement : balise CHR + « 2 TYPE Ondoiement » (un baptême d'urgence : les autres logiciels le lisent comme un baptême).
 *    À l'import : CHR ou BAPM avec un TYPE « ondoyé », « ondoiement », « emergency baptism »…
 * Le type « Baptême » (CHR) d'origine garde toujours le plus petit numéro : les recherches « le type de balise CHR » le trouvent lui.
 *
 * Les deux types sont posés une fois par base, au premier enregistrement (POST seulement : un GET n'écrit jamais), avec un repère
 * dans app_migrations : un type supprimé à la main ne revient pas. Un type « Mort-né » déjà là (vieil import Gramps) est réutilisé.
 */

const MANQ_SEED_MARK = 'saisie_manques_types_1';
const MANQ_TYPES = [
    // [clé, slug, libellé, balise, icône, couleur]
    'stillbirth' => ['enfant-sans-vie', 'Enfant sans vie', 'DEAT', 'starOutline', '#6b7280'],
    'ondoiement' => ['ondoiement', 'Ondoiement', 'CHR', 'plus', '#00a6c8'],
];

function manq_fold(string $s): string
{
    $f = function_exists('ascii_fold') ? ascii_fold(mb_strtolower($s)) : mb_strtolower($s);
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', $f));
}

/** 'stillbirth' | 'ondoiement' | '' d'après le slug, le libellé ou un TYPE GEDCOM (toutes langues courantes) */
function manq_kind_of(string $text): string
{
    $f = ' ' . manq_fold($text) . ' ';
    if ($f === '  ') { return ''; }
    if (preg_match('/ (enfant sans vie|enfant mort ne|enfants? sans vie|mort nee?|nee? sans vie|still ?born|still ?birth|totgeburt|totgeboren|nato morto|nata morta|nacido muerto|nacida muerta|mortinato|nado morto|nascido morto|martwo urodzon[aey]?|doodgeboren|levenloos geboren) /', $f)) { return 'stillbirth'; }
    if (preg_match('/ (ondoiement|ondoyee?|ondoye|emergency baptism|private baptism|nottaufe|battesimo d urgenza|bautismo de socorro|bautismo de urgencia|batismo de emergencia|chrzest z wody|nooddoop) /', $f)) { return 'ondoiement'; }
    return '';
}

/** les identifiants des types de chaque sorte (slug, libellé) : ['stillbirth' => [id…], 'ondoiement' => [id…]] — lecture seule */
function manq_type_ids(PDO $pdo, bool $fresh = false): array
{
    static $memo = null;
    if ($memo !== null && !$fresh) { return $memo; }
    $out = ['stillbirth' => [], 'ondoiement' => []];
    foreach ($pdo->query("SELECT id, COALESCE(slug,'') AS slug, COALESCE(label,'') AS label FROM event_types WHERE scope='person'") as $t) {
        $k = manq_kind_of(str_replace('-', ' ', (string) $t['slug'])) ?: manq_kind_of((string) $t['label']);
        if ($k !== '') { $out[$k][] = (int) $t['id']; }
    }
    return $memo = $out;
}

/** une fois par base, au premier enregistrement (POST) : les deux types prêts à l'emploi */
function manq_seed_types(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    $done = true;
    try {
        $s = $pdo->prepare('SELECT 1 FROM app_migrations WHERE name=?'); $s->execute([MANQ_SEED_MARK]);
        $seen = (bool) $s->fetchColumn(); $s->closeCursor();
        if ($seen) { return; }
        $have = ['stillbirth' => false, 'ondoiement' => false];
        $rows = $pdo->query("SELECT COALESCE(slug,'') AS slug, COALESCE(label,'') AS label FROM event_types WHERE scope='person'")->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $t) { $k = manq_kind_of(str_replace('-', ' ', (string) $t['slug'])) ?: manq_kind_of((string) $t['label']); if ($k !== '') { $have[$k] = true; } }
        $ins = $pdo->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag,icon,color,is_custom,is_active,is_artistic,custom_fields) VALUES('person',?,?,?,?,?,0,1,0,'')");
        $slugUsed = $pdo->prepare('SELECT 1 FROM event_types WHERE slug=?');
        foreach (MANQ_TYPES as $k => [$slug, $label, $tag, $icon, $color]) {
            if ($have[$k]) { continue; }
            $slugUsed->execute([$slug]); $used = (bool) $slugUsed->fetchColumn(); $slugUsed->closeCursor();
            $ins->execute([$used ? $slug . '-' . bin2hex(random_bytes(2)) : $slug, $label, $tag, $icon, $color]);
        }
        $pdo->prepare('INSERT OR REPLACE INTO app_migrations(name) VALUES(?)')->execute([MANQ_SEED_MARK]);
    } catch (Throwable $_) { /* table absente (base en cours de création) : ce sera fait au prochain enregistrement */ }
}

/**
 * Import GEDCOM : le libellé du type à chercher pour une balise standard qui porte un TYPE (ou _STILLBORN) parlant
 * d'enfant sans vie ou d'ondoiement ; '' sinon (la balise garde son type habituel).
 */
function manq_import_label(string $tag, string $typeText, bool $stillFlag = false): string
{
    $tag = strtoupper($tag);
    $k = manq_kind_of($typeText);
    if ($stillFlag && in_array($tag, ['BIRT', 'DEAT'], true)) { $k = 'stillbirth'; }
    if ($k === 'stillbirth' && in_array($tag, ['BIRT', 'DEAT', 'EVEN'], true)) { return MANQ_TYPES['stillbirth'][1]; }
    if ($k === 'ondoiement' && in_array($tag, ['CHR', 'BAPM', 'EVEN'], true)) { return MANQ_TYPES['ondoiement'][1]; }
    return '';
}

/** l'identifiant du type d'une sorte (le premier trouvé), 0 s'il n'existe pas */
function manq_type_id(PDO $pdo, string $kind): int
{
    return (int) (manq_type_ids($pdo)[$kind][0] ?? 0);
}

/** Import (chemin d'écriture seulement) : le type de la sorte, créé avec sa balise s'il manque (même si on l'avait supprimé : le fichier en a besoin). */
function manq_ensure_type(PDO $pdo, string $kind): int
{
    $id = manq_type_id($pdo, $kind);
    if ($id || !isset(MANQ_TYPES[$kind])) { return $id; }
    [$slug, $label, $tag, $icon, $color] = MANQ_TYPES[$kind];
    $u = $pdo->prepare('SELECT 1 FROM event_types WHERE slug=?'); $u->execute([$slug]); $used = (bool) $u->fetchColumn(); $u->closeCursor();
    $pdo->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag,icon,color,is_custom,is_active,is_artistic,custom_fields) VALUES('person',?,?,?,?,?,0,1,0,'')")
        ->execute([$used ? $slug . '-' . bin2hex(random_bytes(2)) : $slug, $label, $tag, $icon, $color]);
    $id = (int) $pdo->lastInsertId();
    manq_type_ids($pdo, true);
    return $id;
}

/** Arbres : « stillborn » => 1 sur les personnes qui ont un événement « Enfant sans vie » (lecture seule) */
function manq_mark_stillborn(PDO $pdo, array &$people): void
{
    $ids = manq_type_ids($pdo)['stillbirth'] ?? [];
    if (!$ids || !$people) { return; }
    $types = implode(',', array_map('intval', $ids));
    foreach (array_chunk(array_keys($people), 900) as $chunk) {
        $in = implode(',', array_map('intval', $chunk));
        foreach ($pdo->query("SELECT DISTINCT person_id FROM events WHERE event_type_id IN ($types) AND person_id IN ($in)") as $r) {
            $pid = (int) $r['person_id'];
            if (isset($people[$pid]) && is_array($people[$pid]) && empty($people[$pid]['is_private'])) { $people[$pid]['stillborn'] = 1; }
        }
    }
}
