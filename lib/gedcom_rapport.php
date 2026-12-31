<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🔎 Rapports GEDCOM : ce qui est perdu, ce qui s'est bien passé (export et import, 5.5.1 et 7).
 *
 *  - Import (import_gedcom_into_db, lib/gedcom.php) : « Ce qui n'a pas été repris » — chaque balise du fichier que l'import ne
 *    lit pas, groupée par chemin (« INDI › BIRT › AGE »), avec ses numéros de ligne ; les enregistrements inconnus
 *    (« 0 @X1@ _PLAC ») ; et « Ce qui s'est bien passé » — par sorte (personnes, familles, événements…), le nombre dans le
 *    fichier et le nombre repris, les écarts signalés.
 *  - Export (GET action=gedcom_rapport_export, mêmes réglages que export_gedcom) : le fichier est fabriqué à côté, relu par
 *    l'import pour de faux (base vide en mémoire, rien n'est écrit dans la vraie base), puis comparé : dans LCNDA → écrit →
 *    dans le fichier → relu. « Ce qui est perdu » liste ce que la version choisie ne peut pas porter (par code, avec
 *    exemples), ce que les réglages de confidentialité ont masqué, et les outils de LCNDA qui n'ont pas d'équivalent GEDCOM.
 *  - Le rapport se télécharge en .txt (texte calculé ici, dans la langue de l'app).
 */

/** Sortes comparées, dans l'ordre d'affichage. */
const GEDCOM_REPORT_KINDS = ['persons', 'families', 'children', 'events', 'places', 'notes', 'sources', 'citations', 'repositories', 'media', 'name_variants', 'associations'];

function gedcom_report_kind_label(string $kind): string
{
    return match ($kind) {
        'persons' => i18n_t('Personnes'),
        'families' => i18n_t('Familles'),
        'children' => i18n_t('Liens parent-enfant'),
        'events' => i18n_t('Événements et faits'),
        'places' => i18n_t('Lieux'),
        'notes' => i18n_t('Notes (et descriptions d’événements)'),
        'sources' => i18n_t('Sources'),
        'citations' => i18n_t('Citations de sources'),
        'repositories' => i18n_t('Dépôts d’archives'),
        'media' => i18n_t('Médias'),
        'name_variants' => i18n_t('Autres noms (variantes, surnoms)'),
        'associations' => i18n_t('Témoins, parrains et relations'),
        default => $kind,
    };
}

/** Code d'une perte (export) → [sorte, phrase]. Sortes : lost (perdu), privacy (masqué exprès), choice (tes réglages), info (gardé autrement). */
function gedcom_report_loss_label(string $code): array
{
    return match ($code) {
        'masked_living' => ['privacy', i18n_t('Personnes vivantes rendues anonymes (« Personne vivante » : sexe et liens familiaux seulement)')],
        'masked_private' => ['privacy', i18n_t('Fiches confidentielles rendues anonymes')],
        'dropped_hidden' => ['privacy', i18n_t('Personnes vivantes ou confidentielles retirées du fichier')],
        'excluded_living' => ['privacy', i18n_t('Personnes vivantes laissées de côté (« Inclure les personnes vivantes » décoché, ou mode confidentialité)')],
        'events_private' => ['privacy', i18n_t('Événements confidentiels : jamais exportés (avec leurs notes, sources et médias)')],
        'media_private' => ['privacy', i18n_t('Médias où figure une personne cachée')],
        'witness_hidden' => ['privacy', i18n_t('Témoins, parrains ou marraines non écrits : leur fiche n’est pas dans le fichier')],
        'outside_branch' => ['choice', i18n_t('Personnes hors de la branche choisie')],
        'rel_skip' => ['choice', i18n_t('Fiches à revoir laissées de côté')],
        'notes_off' => ['choice', i18n_t('Notes non exportées (case « Inclure les notes » décochée)')],
        'sources_off' => ['choice', i18n_t('Sources et citations non exportées (case « Inclure les sources » décochée)')],
        'media_off' => ['choice', i18n_t('Médias non exportés (case « Inclure les médias » décochée)')],
        'transcriptions_off' => ['choice', i18n_t('Transcriptions non exportées (case décochée)')],
        'health_off' => ['choice', i18n_t('Santé de la famille non exportée (privée : seulement avec sa case)')],
        'misread' => ['info', i18n_t('Mauvaises lectures d’un nom : elles servent à chercher dans LCNDA, jamais à nommer quelqu’un')],
        'notes_other' => ['lost', i18n_t('Notes posées ailleurs que sur une fiche, une famille, un événement, une source ou un média (lieu, enquête…)')],
        'citations_other' => ['lost', i18n_t('Citations de sources posées ailleurs que sur une fiche, une famille, un événement ou une relation')],
        'labels_other' => ['lost', i18n_t('Étiquettes posées ailleurs que sur une fiche, une famille ou un événement')],
        'media_unlinked' => ['lost', i18n_t('Médias rattachés à rien qu’un GEDCOM connaisse (lieu, enquête…) ou à rien du tout')],
        'media_missing_file' => ['lost', i18n_t('Médias dont le fichier manque dans le dossier des médias')],
        'media_target' => ['lost', i18n_t('Médias : Geneanet ne reçoit que les liens en ligne, Ancestry aucun média')],
        'ext_dropped' => ['lost', i18n_t('Données propres à LCNDA retirées (fichier pour Geneanet ou Ancestry, sans balises « _ »)')],
        'ext_off' => ['choice', i18n_t('Données propres à LCNDA retirées (fichier demandé sans elles)')],
        'relation_note551' => ['info', i18n_t('Relations avec un nom sans fiche : écrites en note (GEDCOM 5.5.1 n’a pas @VOID@)')],
        'date_text' => ['info', i18n_t('Dates écrites en clair, que les autres logiciels ne savent pas lire')],
        'date_phrase7' => ['info', i18n_t('Dates simplifiées pour GEDCOM 7 (le texte exact suit dans PHRASE)')],
        'calendar_ext' => ['info', i18n_t('Dates d’un autre calendrier (hébreu, musulman…) : gardées pour LCNDA (_CAL), en clair pour les autres')],
        'media_files_outside' => ['info', i18n_t('Fichiers des médias : le .ged ne contient que leur nom (le paquet GedZip, lui, les contient)')],
        'vendor_raw_off' => ['choice', i18n_t('Données propres aux autres logiciels non rendues (case « Rendre les données propres aux autres logiciels » décochée)')],
        'vendor_raw_geneanet' => ['choice', i18n_t('Données propres aux autres logiciels non rendues (fichier pour Geneanet ou Ancestry)')],
        'lcnda_ext' => ['info', i18n_t('Blocs de données propres à LCNDA (_LCNDA) : relus par LCNDA, ignorés par les autres logiciels')],
        default => ['lost', $code],
    };
}

/** Tables de LCNDA sans équivalent dans un GEDCOM (comptées si elles ont des lignes). */
function gedcom_report_modules(): array
{
    return [
        'census_records' => i18n_t('Relevés de recensement'),
        'person_biographies' => i18n_t('Biographies rédigées'),
        'person_voyages' => i18n_t('Voyages'),
        'graves' => i18n_t('Tombes et sépultures'),
        'hypotheses' => i18n_t('Hypothèses de recherche'),
        'research_journal' => i18n_t('Journal de recherche'),
        'investigations' => i18n_t('Enquêtes'),
        'living_contacts' => i18n_t('Contacts de personnes vivantes'),
        'family_objects' => i18n_t('Objets de famille'),
        'family_memories' => i18n_t('Souvenirs de famille'),
        'coats_of_arms' => i18n_t('Armoiries'),
        'cited_names' => i18n_t('Noms cités dans les transcriptions'),
        'person_languages' => i18n_t('Langues parlées'),
        'person_fisc' => i18n_t('La mort vue par le fisc'),
    ];
}

// ─── Comptes dans un fichier lu (arbre de gedimport_parse) ────────────────────────────────────

/** Vrai si $c (enfant d'un INDI ou d'un FAM) sera lu comme un événement par l'import. */
function gedcom_report_is_event(stdClass $c, string $scope): bool
{
    static $person = null, $family = null;
    $person ??= array_fill_keys(array_merge(GEDCOM_PERSON_EVENT_TAGS, GEDCOM_PERSON_ATTRIBUTE_TAGS, ['EVEN']), true);
    $family ??= array_fill_keys(array_merge(GEDCOM_FAMILY_EVENT_TAGS, ['EVEN']), true);
    if ($c->tag === 'NOTE' || $c->tag === 'SNOTE') { return false; }
    if ($scope === 'person' && ($c->tag === 'DSCR' || $c->tag === 'NATI') && !gedimport_child($c, 'DATE') && !gedimport_child($c, 'PLAC')) { return false; } // champs de la fiche
    $known = $scope === 'person' ? $person : $family;
    return isset($known[$c->tag]) || in_array($c->tag, GEDCOM_VENDOR_EVENT_TAGS, true)
        || (!in_array($c->tag, GEDCOM_STRUCTURAL_TAGS, true) && (gedimport_child($c, 'DATE') || gedimport_child($c, 'PLAC') || gedimport_child($c, 'TYPE')));
}

/** Nombre de choses de chaque sorte dans le fichier, comptées comme l'import les lit. */
function gedcom_file_counts(array $records): array
{
    $n = array_fill_keys(GEDCOM_REPORT_KINDS, 0);
    $byXref = [];
    foreach ($records as $r) { if ($r->xref) { $byXref[$r->xref] ??= $r; } }
    $isTag = static fn(?string $x, string $tag): bool => $x !== null && isset($byXref[$x]) && $byXref[$x]->tag === $tag;
    $ptr = static fn(stdClass $c): ?string => preg_match('/^\s*@([^@]+)@\s*$/', (string) $c->value, $m) ? $m[1] : null;
    $hasText = static function (stdClass $c) use ($ptr, $byXref): bool {
        $x = $ptr($c);
        if ($x !== null) { $c = $byXref[$x] ?? null; if (!$c) { return false; } }
        return trim(gedimport_text($c)) !== '' || gedimport_child($c, '_TITL') !== null;
    };
    $places = [];
    $cites = static function (stdClass $node) use (&$n, $ptr, $isTag): void {
        foreach ($node->children as $s) {
            if ($s->tag !== 'SOUR') { continue; }
            $x = $ptr($s);
            if ($x !== null ? $isTag($x, 'SOUR') : trim((string) $s->value) !== '') { $n['citations']++; if ($x === null) { $n['sources']++; } }
        }
    };
    $urls = [];
    $media = static function (stdClass $node) use (&$n, &$urls, $ptr): void {
        foreach ($node->children as $o) {
            if ($o->tag !== 'OBJE' || $ptr($o) !== null || !($f = gedimport_child($o, 'FILE'))) { continue; }
            $u = trim((string) $f->value);
            if (preg_match('#^https?://\S+$#i', $u)) { if (isset($urls[$u])) { continue; } $urls[$u] = true; } // en ligne : gardé une fois comme lien
            $n['media']++;
        }
    };
    $event = static function (stdClass $c, ?string $self) use (&$n, &$places, $cites, $media, $hasText, $ptr, $isTag): void {
        $n['events']++;
        if (($p = gedimport_child($c, 'PLAC')) && trim(gedimport_text($p)) !== '') {
            $places[gedcom_fold(trim(gedimport_text($p)))] = true;
        }
        foreach ($c->children as $cc) {
            if (($cc->tag === 'NOTE' || $cc->tag === 'SNOTE') && $hasText($cc)) { $n['notes']++; }
            if ($cc->tag === 'ASSO' && ($x = $ptr($cc)) !== null && $x !== $self && $isTag($x, 'INDI')) { $n['associations']++; }
        }
        $cites($c); $media($c);
    };
    foreach ($records as $r) {
        switch ($r->tag) {
            case 'INDI':
                $n['persons']++;
                $names = gedimport_children($r, 'NAME');
                foreach ($names as $i => $nm) {
                    if ($i > 0) { $n['name_variants']++; }
                    foreach ($nm->children as $c) {
                        if ($c->tag === '_MARNM' && trim((string) $c->value, " /") !== '') { $n['name_variants']++; }
                        if ($i === 0 && ($c->tag === 'NICK' || $c->tag === '_AKA') && trim((string) $c->value) !== '') { $n['name_variants']++; }
                    }
                }
                foreach ($r->children as $c) {
                    if (($c->tag === 'NOTE' || $c->tag === 'SNOTE') && $hasText($c)) { $n['notes']++; }
                    elseif ($c->tag === 'ASSO') {
                        $x = $ptr($c);
                        if (($x !== null && $x !== $r->xref && $isTag($x, 'INDI')) || (strtoupper((string) $x) === 'VOID' && ($ph = gedimport_child($c, 'PHRASE')) && trim($ph->value) !== '')) { $n['associations']++; $cites($c); }
                    } elseif (gedcom_report_is_event($c, 'person')) { $event($c, $r->xref); }
                }
                $cites($r); $media($r);
                break;
            case 'FAM':
                $n['families']++;
                $seen = [];
                foreach ($r->children as $c) {
                    if ($c->tag === 'CHIL') { $x = $ptr($c); if ($x !== null && $isTag($x, 'INDI') && !isset($seen[$x])) { $seen[$x] = true; $n['children']++; } }
                    elseif (($c->tag === 'NOTE' || $c->tag === 'SNOTE') && $hasText($c)) { $n['notes']++; }
                    elseif (gedcom_report_is_event($c, 'family')) { $event($c, null); }
                }
                $cites($r); $media($r);
                break;
            case 'SOUR': if ($r->xref) { $n['sources']++; $media($r); } break;
            case 'REPO': $n['repositories']++; break;
            case 'OBJE': if ($r->xref) { $n['media']++; } break;
        }
    }
    // enfant relié seulement par son FAMC (sans CHIL dans la famille) : l'import le relie aussi
    $chil = [];
    foreach ($records as $r) { if ($r->tag === 'FAM') { foreach (gedimport_children($r, 'CHIL') as $c) { $chil[$r->xref][(string) $ptr($c)] = true; } } }
    foreach ($records as $r) {
        if ($r->tag !== 'INDI') { continue; }
        foreach (gedimport_children($r, 'FAMC') as $c) { $f = $ptr($c); if ($f !== null && $isTag($f, 'FAM') && !isset($chil[$f][(string) $r->xref])) { $chil[$f][(string) $r->xref] = true; $n['children']++; } }
    }
    $n['places'] = count($places);
    return $n;
}

/** Les mêmes sortes, d'après ce que l'import dit avoir repris ($stats de import_gedcom_into_db). */
function gedcom_imported_counts(array $st): array
{
    $g = static fn(string $k): int => (int) ($st[$k] ?? 0);
    return [
        'persons' => $g('persons'), 'families' => $g('families'), 'children' => $g('children_links'), 'events' => $g('events'),
        'places' => $g('places'), 'notes' => $g('notes') - $g('notes_extra') + $g('event_descriptions'), 'sources' => $g('sources'),
        'citations' => $g('citations'), 'repositories' => $g('repositories'), 'media' => $g('media') + $g('media_missing') + $g('media_remote'),
        'name_variants' => $g('name_variants'), 'associations' => $g('witnesses') + $g('relations'),
    ];
}

// ─── Balises que l'import ne lit pas ──────────────────────────────────────────────────────────

/**
 * Ce que l'import fait d'un nœud, d'après son chemin : 'ok' (lu, on regarde ses enfants), 'all' (lu avec tout ce qu'il
 * contient), 'lost' (pas repris), 'info' (pas repris, sans importance : date de modification, numéro interne…),
 * 'record' (enregistrement inconnu).
 */
function gedcom_report_classify(array $path, stdClass $node, string $producer): string
{
    $tag = $node->tag;
    if ($tag === 'CONC' || $tag === 'CONT') { return 'all'; }
    $depth = count($path);
    $meta = ['CHAN', 'CREA', 'RIN', 'AFN', 'RFN', '_UPD', '_TIME', '_UID', 'UID', '_CREA', '_GUID', '_STAT'];
    if ($depth === 0) {
        if (in_array($tag, ['HEAD', 'TRLR', '_MTTAG'], true)) { return 'all'; }
        if (in_array($tag, ['INDI', 'FAM', 'SOUR', 'REPO', 'OBJE', 'NOTE', 'SNOTE'], true)) { return 'ok'; }
        if (in_array($tag, ['SUBM', 'SUBN'], true)) { return 'info'; }
        return 'record';
    }
    $rec = $path[0];
    $parent = $path[$depth - 1];
    // sous une citation de source (SOUR sous une fiche, une famille, un événement, une relation)
    $inCitation = $rec !== 'SOUR' && in_array('SOUR', array_slice($path, 1), true);
    if ($inCitation) {
        $i = array_search('SOUR', array_slice($path, 1), true) + 1;
        $rel = array_slice($path, $i + 1);
        if (!$rel) { return in_array($tag, ['PAGE', 'QUAY', '_QUAL', 'NOTE', 'SNOTE', '_APID', '_LINK', 'WWW', '_URL', '_LCNDA'], true) ? 'all' : ($tag === 'DATA' ? 'ok' : 'lost'); }
        if ($rel === ['DATA']) { return in_array($tag, ['TEXT', 'DATE', '_LINK', 'WWW', '_URL'], true) ? 'all' : 'lost'; }
        return 'lost';
    }
    if ($rec === 'NOTE' || $rec === 'SNOTE') { return in_array($tag, ['_TITL', 'MIME', 'LANG', 'TRAN'], true) ? 'all' : (in_array($tag, $meta, true) ? 'info' : 'lost'); }
    if ($rec === 'REPO') { return $depth === 1 && in_array($tag, ['NAME', 'NOTE', 'SNOTE'], true) ? 'all' : (in_array($tag, $meta, true) || $tag === 'REFN' ? 'info' : 'lost'); }
    if ($rec === 'OBJE') {
        if ($depth === 1) { return $tag === 'FILE' ? 'ok' : (in_array($tag, ['TITL', 'NOTE', 'SNOTE', 'DATE', '_DATE', '_PRIM', '_LCNDA', 'FORM'], true) ? 'all' : (in_array($tag, $meta, true) || $tag === 'REFN' ? 'info' : 'lost')); }
        if ($parent === 'FILE') { return in_array($tag, ['FORM', 'TITL'], true) ? 'all' : 'lost'; }
        return 'lost';
    }
    if ($rec === 'SOUR') {
        if ($depth === 1) {
            if ($tag === 'REPO') { return 'ok'; }
            if (in_array($tag, ['TITL', 'ABBR', 'AUTH', 'PUBL', 'TEXT', 'NOTE', 'SNOTE', 'WWW', '_WWW', '_URL', 'URL', '_TYPE', '_LCNDA', 'OBJE'], true)) { return 'all'; }
            return in_array($tag, $meta, true) || $tag === 'REFN' ? 'info' : 'lost';
        }
        if ($parent === 'REPO') { return in_array($tag, ['CALN', 'NOTE', 'SNOTE'], true) ? 'all' : 'lost'; }
        return 'lost';
    }
    // fiche, famille, et ce qu'elles contiennent (noms, filiations, relations, événements)
    if ($rec === 'INDI' || $rec === 'FAM') {
        if ($depth === 1) {
            if (in_array($tag, ['NOTE', 'SNOTE', 'OBJE', 'SOUR', '_LABEL', '_LCNDA'], true)) { return $tag === 'SOUR' ? 'ok' : 'all'; }
            if ($rec === 'INDI') {
                if (in_array($tag, ['NAME', 'FAMC', 'ASSO'], true)) { return 'ok'; }
                if (in_array($tag, ['SEX', 'RESN', '_FSFTID', '_KIND', '_MTTAG', '_PHOTO', '_FIL', 'EMAIL', '_EMAIL', 'PHON', 'WWW', '_URL', '_PRIV', '_PRIVATE', '_FLGS', '_TODO',
                    '_NOTE', '_NOTES', '_SOSA', 'SOSA', '_SOSAN', '_SOSADABOVILLE', 'REFN', '_WIKIDATA', 'EXID', 'FAMS'], true) || preg_match('/^_TAG\d?$/', $tag)) { return 'all'; }
                if (in_array($tag, ['DSCR', 'NATI'], true) && !gedimport_child($node, 'DATE') && !gedimport_child($node, 'PLAC')) { return 'all'; }
                if (in_array($tag, $meta, true)) { return 'info'; }
                if (gedcom_report_is_event($node, 'person')) { return 'ok'; }
                $vendors = ['family_historian', 'ancestral_quest', 'reunion', 'legacy', 'genopro', 'wikitree', 'geni', 'ancestris', 'webtrees', 'brothers_keeper', 'paf', 'geneweb'];
                if ($tag[0] === '_' && in_array($producer, $vendors, true) && trim((string) $node->value) !== '') { return 'all'; } // gardé dans une note « Données propres à … »
                return 'lost';
            }
            if (in_array($tag, ['HUSB', 'WIFE'], true)) { return 'all'; }
            if ($tag === 'CHIL') { return 'ok'; }
            if (in_array($tag, $meta, true)) { return 'info'; }
            return gedcom_report_is_event($node, 'family') ? 'ok' : 'lost';
        }
        $l1 = $path[1];
        // sous un NAME, un FAMC, un CHIL, un ASSO de la fiche
        if ($depth === 2 && $l1 === 'NAME') { return in_array($tag, ['GIVN', 'SURN', 'NSFX', 'NPFX', 'SPFX', 'NICK', '_MARNM', '_AKA', 'TYPE', '_TYPE', '_DATE', 'DATE', 'NOTE', 'SNOTE', '_MIDN', '_LCNDA'], true) ? 'all' : 'lost'; }
        if ($depth === 2 && $l1 === 'FAMC') { return in_array($tag, ['PEDI', '_FREL', '_MREL', 'NOTE', 'SNOTE'], true) ? 'all' : 'lost'; }
        if ($depth === 2 && $l1 === 'CHIL') { return in_array($tag, ['_FREL', '_MREL', 'PEDI', '_PEDI', 'NOTE', 'SNOTE'], true) ? 'all' : 'lost'; }
        if ($depth === 2 && $l1 === 'ASSO' && $rec === 'INDI') { return in_array($tag, ['RELA', 'ROLE', 'PHRASE', 'NOTE', 'SNOTE', '_SIGN'], true) ? 'all' : ($tag === 'SOUR' ? 'ok' : 'lost'); }
        if (in_array($l1, ['NAME', 'FAMC', 'CHIL', 'ASSO'], true)) { return 'lost'; }
        // dans un événement
        if ($depth === 2) {
            if (in_array($tag, ['TYPE', '_TITL', 'AGNC', 'CAUS', 'NOTE', 'SNOTE', 'OBJE', '_LABEL', 'RESN', '_LCNDA'], true)) { return 'all'; }
            if (in_array($tag, ['DATE', 'PLAC', 'ADDR', 'ASSO', 'SOUR'], true)) { return 'ok'; }
            if ($tag === '_SHARED' && $rec === 'INDI') { return 'all'; } // 👥🏠 événement partagé, recensement du foyer (evp_gedcom_import)
            return in_array($tag, $meta, true) ? 'info' : 'lost';
        }
        if ($depth === 3) {
            return match ($parent) {
                'DATE' => in_array($tag, ['PHRASE', 'TIME', '_CAL'], true) ? 'all' : 'lost',
                'PLAC' => in_array($tag, ['MAP', '_ALTN', 'NOTE', '_LCNDA'], true) ? 'all' : ($tag === 'FORM' ? 'info' : 'lost'),
                'ADDR' => 'lost', // ADR1, CITY, POST… : seule l'adresse en une ligne est reprise
                'ASSO' => in_array($tag, ['RELA', 'ROLE', 'PHRASE', '_SIGN'], true) ? 'all' : 'lost',
                default => 'lost',
            };
        }
        return 'lost';
    }
    return 'lost';
}

/**
 * Balises non reprises par l'import, groupées par chemin : [['path' => 'INDI › BIRT › AGE', 'category' => 'lost', 'count' => 3,
 * 'lines' => [12, 40, 88], 'example' => '32y'], …]. $content : le texte lu (pour les numéros de ligne).
 */
function gedcom_unhandled(array $records, string $content, string $producer): array
{
    $groups = []; $want = []; $idx = 0;
    $size = static function (array $nodes) use (&$size): int { $s = 0; foreach ($nodes as $c) { $s += 1 + $size($c->children); } return $s; };
    $walk = static function (array $nodes, array $path) use (&$walk, &$idx, &$groups, &$want, $size, $producer): void {
        foreach ($nodes as $node) {
            $my = $idx++;
            $what = gedcom_report_classify($path, $node, $producer);
            // l'âge d'un recensement du foyer est aussi dans « _SHARED › _LCNDA », que l'import relit
            if ($what === 'lost' && $node->tag === 'AGE' && count($path) === 2 && array_filter($nodes, static fn($n) => $n->tag === '_SHARED')) { $what = 'all'; }
            // 🔁 gardé entier par l'import (lib/gedcom_brut.php) et rendu à l'export : ni perdu, ni à signaler comme tel
            if (function_exists('gedraw_collect') && !in_array($node->tag, GEDRAW_SKIP, true) && ($what === 'record' && $node->xref || (in_array($what, ['lost', 'info'], true) && count($path) === 1 && in_array($path[0], ['INDI', 'FAM', 'SOUR'], true))
                || ($what === 'all' && count($path) === 1 && $path[0] === 'INDI' && ($node->tag[0] ?? '') === '_' && gedcom_report_classify($path, $node, '') === 'lost'))) { $what = 'kept'; }
            if ($what === 'ok') { $walk($node->children, [...$path, $node->tag]); continue; }
            $idx += $size($node->children);
            if ($what === 'all') { continue; }
            $key = implode(' › ', [...$path, $node->tag]);
            if (!isset($groups[$key])) {
                if (count($groups) >= 300) { continue; }
                $groups[$key] = ['path' => $key, 'category' => $what, 'count' => 0, 'lines' => [], 'example' => mb_substr(trim((string) $node->value), 0, 80)];
            }
            $groups[$key]['count']++;
            if (count($groups[$key]['lines']) < 8) { $want[$my] = $key; }
        }
    };
    $walk($records, []);
    if ($want) { // numéro de ligne de chaque nœud gardé : on recompte les lignes comme gedimport_parse()
        $node = 0; $line = 0; $pos = 0; $len = strlen($content); $started = false; $left = count($want);
        while ($pos < $len && $left > 0) {
            $end = $pos + strcspn($content, "\r\n", $pos);
            $raw = substr($content, $pos, $end - $pos);
            $line++;
            $pos = $end + (($content[$end] ?? '') === "\r" && ($content[$end + 1] ?? '') === "\n" ? 2 : 1);
            if (trim($raw) === '' || !preg_match('/^\s*(\d{1,3})\s+(@[^@\s][^@]*@\s+)?([A-Za-z0-9_]+)(?:\s(.*))?$/s', $raw, $m)) { continue; }
            if ((int) $m[1] > 0 && !$started) { continue; }
            $started = true;
            if (isset($want[$node])) { $groups[$want[$node]]['lines'][] = $line; $left--; }
            $node++;
        }
    }
    $order = ['record' => 0, 'lost' => 1, 'info' => 2, 'kept' => 3];
    $out = array_values($groups);
    usort($out, static fn($a, $b) => [$order[$a['category']] ?? 9, -$a['count'], $a['path']] <=> [$order[$b['category']] ?? 9, -$b['count'], $b['path']]);
    return $out;
}

/** Rapport d'un import : à mettre dans $stats['report'] (appelé à la fin de import_gedcom_into_db). */
function gedcom_import_report(string $content, array $records, array $stats): array
{
    $version = 'inconnue';
    foreach ($records as $r) { if ($r->tag === 'HEAD' && ($g = gedimport_child($r, 'GEDC')) && ($v = gedimport_child($g, 'VERS'))) { $version = trim((string) $v->value); } }
    $file = gedcom_file_counts($records);
    $imported = gedcom_imported_counts($stats);
    $rows = []; $diffs = 0;
    foreach (GEDCOM_REPORT_KINDS as $k) {
        $same = $file[$k] === $imported[$k];
        $why = '';
        if (!$same && $k === 'children' && (int) ($stats['loops_skipped'] ?? 0) > 0) { $why = i18n_t('liens impossibles ignorés (boucles)'); }
        if (!$same && $k === 'media' && (int) ($stats['media_missing'] ?? 0) > 0) { $why = i18n_t('fichiers introuvables : fiches créées sans le fichier'); }
        if (!$same) { $diffs++; }
        $rows[] = ['kind' => $k, 'label' => gedcom_report_kind_label($k), 'file' => $file[$k], 'imported' => $imported[$k], 'ok' => $same, 'why' => $why];
    }
    $ignored = gedcom_unhandled($records, $content, (string) ($stats['producer'] ?? ''));
    $lostTags = 0; foreach ($ignored as $g) { if (!in_array($g['category'], ['info', 'kept'], true)) { $lostTags += $g['count']; } }
    if ((int) ($stats['media_missing'] ?? 0) > 0) { $ignored[] = ['path' => 'OBJE › FILE', 'category' => 'lost', 'count' => (int) $stats['media_missing'], 'lines' => [], 'example' => i18n_t('fichier du média introuvable')]; }
    $out = ['kind' => 'import', 'version' => $version, 'rows' => $rows, 'differences' => $diffs, 'ignored' => $ignored, 'ignored_count' => $lostTags];
    $out['text'] = gedcom_report_text($out);
    return $out;
}

// ─── Essai d'import sans rien écrire ──────────────────────────────────────────────────────────

/** Une base vide en mémoire, avec la même structure que $live (tables et index ; types d'événements recopiés). */
function gedcom_clone_empty_db(PDO $live): PDO
{
    $mem = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    if (function_exists('search_fold')) { $mem->sqliteCreateFunction('lc_fold', static fn($v): string => search_fold($v === null ? '' : (string) $v), 1); }
    $rows = $live->query("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND type IN ('table','index') AND name NOT LIKE 'sqlite_%'")->fetchAll(PDO::FETCH_ASSOC);
    $virtual = [];
    foreach ($rows as $r) { if ($r['type'] === 'table' && stripos((string) $r['sql'], 'CREATE VIRTUAL TABLE') === 0) { $virtual[] = (string) $r['name']; try { $mem->exec((string) $r['sql']); } catch (Throwable) {} } }
    foreach ($rows as $r) {
        if ($r['type'] !== 'table' || in_array($r['name'], $virtual, true)) { continue; }
        foreach ($virtual as $v) { if (str_starts_with((string) $r['name'], $v . '_')) { continue 2; } } // tables de la recherche plein texte
        try { $mem->exec((string) $r['sql']); } catch (Throwable) {}
    }
    foreach ($rows as $r) { if ($r['type'] === 'index') { try { $mem->exec((string) $r['sql']); } catch (Throwable) {} } }
    // les types d'événements de la base (libellés, balises) : l'essai les retrouve comme un vrai import
    try {
        $types = $live->query('SELECT * FROM event_types')->fetchAll(PDO::FETCH_ASSOC);
        if ($types) {
            $cols = array_keys($types[0]);
            $ins = $mem->prepare('INSERT INTO event_types(' . implode(',', $cols) . ') VALUES(' . implode(',', array_fill(0, count($cols), '?')) . ')');
            foreach ($types as $t) { $ins->execute(array_values($t)); }
        }
    } catch (Throwable) {}
    return $mem;
}

/** Relit un GEDCOM avec le vrai import, dans une base vide en mémoire (rien n'est écrit, aucun fichier copié). */
function gedcom_dry_run(PDO $live, string $path): array
{
    $mem = gedcom_clone_empty_db($live);
    $mem->beginTransaction();
    try { $stats = import_gedcom_into_db($mem, $path, null, false); }
    finally { if ($mem->inTransaction()) { $mem->rollBack(); } }
    return $stats;
}

// ─── Rapport d'export ─────────────────────────────────────────────────────────────────────────

/** Ce que contient la base (tout, avant les réglages de l'export ; « main. » : même les événements confidentiels, que l'export cache). */
function gedcom_base_counts(PDO $pdo): array
{
    $c = static function (string $sql) use ($pdo): int { try { return (int) $pdo->query($sql)->fetchColumn(); } catch (Throwable) { return 0; } };
    return [
        'persons' => $c('SELECT count(*) FROM main.persons'),
        'families' => $c('SELECT count(*) FROM main.families'),
        'children' => $c('SELECT count(*) FROM main.family_children'),
        'events' => $c('SELECT count(*) FROM main.events') + $c("SELECT count(*) FROM main.persons p WHERE trim(COALESCE(p.occupation,''))<>'' AND NOT EXISTS(SELECT 1 FROM main.events e JOIN main.event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag='OCCU')"),
        'places' => $c('SELECT count(DISTINCT place_id) FROM main.events WHERE place_id IS NOT NULL'),
        'notes' => $c("SELECT count(*) FROM main.notes WHERE entity_type IN ('person','family','event') AND (trim(COALESCE(body,''))<>'' OR trim(COALESCE(title,''))<>'')") + $c("SELECT count(*) FROM main.events WHERE trim(COALESCE(description,''))<>''"),
        'sources' => $c('SELECT count(*) FROM main.sources'),
        'citations' => $c('SELECT count(*) FROM main.source_links WHERE source_record_id IS NOT NULL'),
        'repositories' => $c("SELECT count(DISTINCT lower(trim(agency))) FROM main.sources WHERE trim(COALESCE(agency,''))<>''"),
        'media' => $c('SELECT count(*) FROM main.media'),
        'name_variants' => $c("SELECT count(*) FROM main.name_variants WHERE COALESCE(type,'')<>'misread'"),
        'associations' => $c('SELECT count(*) FROM main.event_witnesses') + $c('SELECT count(*) FROM main.person_relations'),
    ];
}

/** Le rapport d'export complet (sans l'envoyer) : fabrique le fichier dans $path si donné. */
function gedcom_export_report(PDO $pdo, ?string $keepPath = null): array
{
    $version = (($_GET['gedcom_version'] ?? '5.5.1') === '7') ? '7' : '5.5.1';
    $tmp = $keepPath ?? (string) tempnam(sys_get_temp_dir(), 'lcrap');
    $fh = fopen($tmp, 'wb');
    $sink = ['stream' => $fh, 'version' => $version, 'media_prefix' => '', 'report' => true, 'transcriptions' => export_option_enabled('include_transcriptions', true)];
    try {
        export_gedcom($pdo, $sink);
        fclose($fh);
        $version = (string) ($sink['version'] ?? $version);
        $tally = $sink['tally'] ?? [];
        $lost = $sink['lost'] ?? [];
        $size = (int) filesize($tmp);
        $raw = (string) file_get_contents($tmp);
        // la fin manque (disque plein) : comparer annoncerait des écarts qui n'existent pas
        if (!str_ends_with(rtrim($raw), '0 TRLR')) { throw new RuntimeException(i18n_t('Il n’y a plus assez de place sur ton disque.')); }
        // structure du fichier : UTF-8, lignes (255 caractères au plus en 5.5.1), niveaux qui ne sautent pas
        $structure = gedcom_report_structure($raw, $version);
        // 🐘 relu pour de faux seulement jusqu'à 150 Mo (au-delà, l'essai demanderait plusieurs Go de mémoire)
        $stats = $size <= 150 * 1048576 ? gedcom_dry_run($pdo, $tmp) : null;
    } finally {
        if ($keepPath === null) { @unlink($tmp); }
    }
    // réglages de l'export qui laissent des choses de côté (comptées dans la base)
    $c = static function (string $sql) use ($pdo): int { try { return (int) $pdo->query($sql)->fetchColumn(); } catch (Throwable) { return 0; } };
    if (!export_option_enabled('include_notes', true)) { $lost['notes_off'] = ['n' => $c("SELECT count(*) FROM notes") + $c("SELECT count(*) FROM events WHERE trim(COALESCE(description,''))<>''"), 'examples' => []]; }
    if (!export_option_enabled('include_sources', true)) { $lost['sources_off'] = ['n' => $c('SELECT count(*) FROM sources') + $c('SELECT count(*) FROM source_links'), 'examples' => []]; }
    if (!export_option_enabled('include_media', true)) { $lost['media_off'] = ['n' => $c('SELECT count(*) FROM media'), 'examples' => []]; }
    if (!export_option_enabled('include_transcriptions', true)) { $lost['transcriptions_off'] = ['n' => $c("SELECT count(*) FROM media WHERE trim(COALESCE(transcription,''))<>''"), 'examples' => []]; }
    if (!export_option_enabled('health', false) || !empty($sink['geneanet'])) { $lost['health_off'] = ['n' => $c('SELECT count(*) FROM health_records'), 'examples' => []]; }
    if (!empty($sink['geneanet']) && export_option_enabled('include_media', true)) { $lost['media_target'] = ['n' => $c("SELECT count(*) FROM media"), 'examples' => []]; }
    $lost['events_private'] = ['n' => $c('SELECT count(*) FROM main.events WHERE COALESCE(is_private,0)=1'), 'examples' => []];
    if (($tally['lcnda_ext'] ?? 0) > 0) { $lost['lcnda_ext'] = ['n' => (int) $tally['lcnda_ext'], 'examples' => []]; }
    $items = [];
    foreach ($lost as $code => $l) {
        if ((int) $l['n'] <= 0) { continue; }
        [$kind, $label] = gedcom_report_loss_label((string) $code);
        $items[] = ['code' => (string) $code, 'kind' => $kind, 'label' => $label, 'count' => (int) $l['n'], 'examples' => $l['examples'] ?? []];
    }
    foreach (gedcom_report_modules() as $table => $label) {
        $n = $c("SELECT count(*) FROM {$table}");
        if ($n > 0) { $items[] = ['code' => 'module:' . $table, 'kind' => 'lost', 'label' => i18n_t('Pas dans un GEDCOM : {what}', ['what' => $label]), 'count' => $n, 'examples' => []]; }
    }
    $order = ['lost' => 0, 'privacy' => 1, 'choice' => 2, 'info' => 3];
    usort($items, static fn($a, $b) => [$order[$a['kind']] ?? 9, -$a['count']] <=> [$order[$b['kind']] ?? 9, -$b['count']]);

    $base = gedcom_base_counts($pdo);
    $report = $stats['report'] ?? ['rows' => [], 'ignored' => []];
    if ($stats === null) { $structure[] = i18n_t('Fichier trop gros pour être relu ici : les nombres du fichier n’ont pas été vérifiés.'); }
    $file = []; $reread = [];
    foreach ($report['rows'] as $r) { $file[$r['kind']] = (int) $r['file']; $reread[$r['kind']] = (int) $r['imported']; }
    $rows = []; $problems = 0;
    foreach (GEDCOM_REPORT_KINDS as $k) {
        $w = (int) ($tally[$k] ?? 0); // (« urls » : seulement pour compter les liens en ligne une fois)
        $ok = $w === ($file[$k] ?? 0) && ($file[$k] ?? 0) === ($reread[$k] ?? 0);
        // les lieux : deux lieux de LCNDA écrits pareil n'en font qu'un dans le fichier ; ce n'est pas une perte
        if (!$ok) { $problems++; }
        $rows[] = ['kind' => $k, 'label' => gedcom_report_kind_label($k), 'base' => (int) ($base[$k] ?? 0) + (int) ($sink['ailleurs'][$k] ?? 0), 'written' => $w, 'file' => $file[$k] ?? 0, 'reread' => $reread[$k] ?? 0, 'ok' => $ok];
    }
    // ce que LCNDA a écrit et que LCNDA ne relit pas : ne devrait jamais arriver (contrôle de l'aller-retour)
    $unread = array_values(array_filter($report['ignored'] ?? [], static fn($g) => !in_array($g['category'], ['info', 'kept'], true) && $g['path'] !== 'INDI › CENS › AGE')); // (l'âge d'un recensement : écrit pour les autres logiciels)
    $problems += count($unread) + count($structure);
    return [
        'ok' => true, 'kind' => 'export', 'version' => $version === '7' ? '7.0' : '5.5.1', 'size' => $size,
        'persons_masked' => (int) ($tally['persons_masked'] ?? 0), 'share' => !empty($sink['share']),
        'rows' => $rows, 'lost' => $items, 'unread' => $unread, 'info_tags' => array_values(array_filter($report['ignored'] ?? [], static fn($g) => $g['category'] === 'info')),
        'structure' => $structure, 'problems' => $problems,
    ];
}

/** Contrôles de forme du texte produit : UTF-8, niveaux, longueur des lignes (5.5.1), en-tête et fin. */
function gedcom_report_structure(string $raw, string $version): array
{
    $err = [];
    if (!mb_check_encoding($raw, 'UTF-8')) { $err[] = i18n_t('Le fichier n’est pas en UTF-8 valable.'); }
    $prev = -1; $n = 0;
    foreach (explode("\n", rtrim($raw, "\n")) as $i => $l) {
        $n++;
        if (!preg_match('/^(0|[1-9]\d*) (?:@[^@ ]+@ )?[A-Za-z0-9_]+(?: .*)?$/', $l, $m)) { $err[] = i18n_t('Ligne {n} : forme inattendue.', ['n' => $i + 1]); }
        else { $lv = (int) $m[1]; if ($lv > $prev + 1) { $err[] = i18n_t('Ligne {n} : le niveau saute.', ['n' => $i + 1]); } $prev = $lv; }
        if ($version !== '7' && mb_strlen($l) > 255) { $err[] = i18n_t('Ligne {n} : plus de 255 caractères (GEDCOM 5.5.1).', ['n' => $i + 1]); }
        if (count($err) >= 20) { break; }
    }
    if (!str_starts_with($raw, "0 HEAD\n")) { $err[] = i18n_t('L’en-tête HEAD manque au début.'); }
    if (!str_ends_with($raw, "0 TRLR\n")) { $err[] = i18n_t('La fin TRLR manque.'); }
    return $err;
}

/** Le rapport en texte simple (.txt), dans la langue de l'app. */
function gedcom_report_text(array $r): string
{
    $o = [];
    $isExport = ($r['kind'] ?? '') === 'export';
    $o[] = $isExport ? i18n_t('Rapport d’export GEDCOM {v} — LCNDA', ['v' => $r['version'] ?? '']) : i18n_t('Rapport d’import GEDCOM {v} — LCNDA', ['v' => $r['version'] ?? '']);
    $o[] = date_ici('Y-m-d H:i');
    $o[] = '';
    $o[] = '== ' . i18n_t('Ce qui s’est bien passé') . ' ==';
    foreach ($r['rows'] ?? [] as $row) {
        $nums = $isExport
            ? i18n_t('dans LCNDA {a} · exportés {b} · dans le fichier {c} · relus {d}', ['a' => $row['base'], 'b' => $row['written'], 'c' => $row['file'], 'd' => $row['reread']])
            : i18n_t('dans le fichier {a} · repris {b}', ['a' => $row['file'], 'b' => $row['imported']]);
        $o[] = ($row['ok'] ? '[ok] ' : '[!!] ') . $row['label'] . ' : ' . $nums . (($row['why'] ?? '') !== '' ? ' (' . $row['why'] . ')' : '');
    }
    foreach ($r['structure'] ?? [] as $e) { $o[] = '[!!] ' . $e; }
    $o[] = '';
    if ($isExport) {
        $o[] = '== ' . i18n_t('Ce qui est perdu ou laissé de côté') . ' ==';
        if (!($r['lost'] ?? [])) { $o[] = i18n_t('Rien.'); }
        $kinds = ['lost' => i18n_t('Perdu'), 'privacy' => i18n_t('Masqué (confidentialité)'), 'choice' => i18n_t('Laissé de côté (tes réglages)'), 'info' => i18n_t('À savoir')];
        foreach ($r['lost'] ?? [] as $l) {
            $o[] = '- [' . ($kinds[$l['kind']] ?? $l['kind']) . '] ' . $l['label'] . ' : ' . $l['count'] . ($l['examples'] ? ' — ' . i18n_t('exemples') . ' : ' . implode(' ; ', $l['examples']) : '');
        }
        if ($r['unread'] ?? []) {
            $o[] = '';
            $o[] = '== ' . i18n_t('Écrit dans le fichier mais pas relu par LCNDA') . ' ==';
            foreach ($r['unread'] as $g) { $o[] = '- ' . $g['path'] . ' : ' . $g['count'] . ($g['lines'] ? ' (' . (count($g['lines']) > 1 ? i18n_t('lignes {list}', ['list' => implode(', ', $g['lines'])]) : i18n_t('ligne {n}', ['n' => $g['lines'][0]])) . ')' : ''); }
        }
    } else {
        $o[] = '== ' . i18n_t('Ce qui n’a pas été repris') . ' ==';
        if (!($r['ignored'] ?? [])) { $o[] = i18n_t('Rien : toutes les balises du fichier ont été lues.'); }
        $cat = ['record' => i18n_t('Enregistrement non repris'), 'lost' => i18n_t('Non repris'), 'info' => i18n_t('Information technique, non reprise'), 'kept' => i18n_t('Gardé tel quel, rendu à l’export GEDCOM')];
        foreach ($r['ignored'] ?? [] as $g) {
            $o[] = '- [' . ($cat[$g['category']] ?? $g['category']) . '] ' . $g['path'] . ' : ' . $g['count']
                . ($g['lines'] ? ' — ' . (count($g['lines']) > 1 ? i18n_t('lignes {list}', ['list' => implode(', ', $g['lines'])]) : i18n_t('ligne {n}', ['n' => $g['lines'][0]])) . ($g['count'] > count($g['lines']) ? '…' : '') : '')
                . (($g['example'] ?? '') !== '' ? ' — « ' . $g['example'] . ' »' : '');
        }
    }
    return implode("\n", $o) . "\n";
}

/** GET action=gedcom_rapport_export (mêmes réglages que export_gedcom) ; &format=txt : le rapport en .txt. */
function gedcom_rapport_export(PDO $pdo): never
{
    @set_time_limit(600);
    if (function_exists('memory_at_least')) { memory_at_least(1024); }
    try { $r = gedcom_export_report($pdo); }
    catch (Throwable $e) { json_response(['error' => i18n_t('Le rapport n’a pas pu être fait : {why}', ['why' => $e->getMessage()])], 500); }
    $r['text'] = gedcom_report_text($r);
    if (($_GET['format'] ?? '') === 'txt') {
        header('Content-Type: text/plain; charset=utf-8');
        header('Content-Disposition: attachment; filename="rapport-export-gedcom-' . date_ici('Ymd-His') . '.txt"');
        echo $r['text'];
        exit;
    }
    json_response($r);
}
