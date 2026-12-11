<?php
declare(strict_types=1);

/*
 * 🔎 Tout chercher — les critères du lot « fam » (lib/tout_chercher.php les appelle par quelques crochets function_exists) :
 *  📍 Où       : zone:"lat,lon;lat,lon;…" (✏ dessinée au lasso de la Carte), altitude:500..1000 (m : places.altitude saisie,
 *                sinon la carte du relief installée, lib/meteo.php), avec:commune-disparue (INSEE, historique des communes,
 *                lib/commune_histoire.php : une commune qui n'existe plus aujourd'hui, fusionnée ou supprimée).
 *  👪 Famille  : avec:veuf (un conjoint mort avant lui ou elle, « veuf / veuve » noté), avec:enfant-naturel (reconnaissance,
 *                « naturel », « illégitime » dans l'acte de naissance ou de baptême), avec:placement (placements d'enfants,
 *                adoption, accueil, mis en nourrice), avec:jumeau (même jour de naissance, même couple ; ou « jumeau » noté),
 *                avec:mariage-cousins (époux avec un ancêtre commun, comme le trésor « Les mariages entre cousins »),
 *                avec:famille-recomposee (des enfants de deux unions, ou des demi-frères et sœurs), avec:implexe (ancêtre qui
 *                revient plusieurs fois chez la personne de départ, comme Listes → Implexe), rang:aine|cadet|benjamin|unique.
 *  📜 Actes    : acte:mariage… (Atelier de transcription, ou un événement sourcé de cette sorte), registre:paroissial…
 *                (la fiche de la cote, 🏷 Cotes d'archives), cité:parrain|temoin|declarant|tout (témoins des actes, parrains),
 *                avec:contradiction (un même événement noté plusieurs fois, années ou lieux différents, comme ⚖️ Qui dit quoi),
 *                preuve:prouvee|probable|possible|refutee|a-verifier (dossiers de preuve), signé:oui|non (signatures notées),
 *                avec:mention-marginale (« Mention en marge » dans la transcription), langue:latin (langue de l'acte).
 *  ⚒ Métiers  : famille-métier:agriculture… (le dictionnaire des métiers anciens, rangé en grands secteurs comme l'Arbre des
 *                métiers), avec:changement-metier, avec:metier-disparu (même règle que le trésor « Les métiers disparus »),
 *                avec:proprietaire, avec:noble, avec:clerge, avec:elu, avec:sait-lire (degré d'instruction de la fiche
 *                matricule), diplôme:… (événement « Diplôme », ou degré d'instruction 4-5).
 *  Rien n'est inventé : chaque critère lit une donnée rangée dans l'app ; sans elle, rien n'est trouvé.
 *  Les calculs lourds (métiers, cousins, implexe, communes, altitudes) sont gardés tant que la base ne change pas (calc_cached).
 *  Essai : tests/test-tout-chercher-bientot-fam.js
 */

const TC_FAM_FLAGS = ['veuf', 'naturel', 'placement', 'jumeau', 'mariagecousins', 'recompose', 'implexe', 'communedisparue', 'contradiction', 'marge',
    'chgmetier', 'metierdisparu', 'proprietaire', 'noble', 'clerge', 'elu', 'saitlire'];
const TC_FAM_ENUM = [
    'rang' => ['aine', 'cadet', 'benjamin', 'unique'],
    'acte' => ['naissance', 'bapteme', 'mariage', 'deces', 'sepulture', 'notarial', 'notoriete', 'recensement', 'militaire', 'lettre', 'autre'],
    'registre' => ['etat_civil', 'paroissial', 'notarial', 'recensement', 'militaire', 'cadastre', 'judiciaire', 'hospitalier', 'presse', 'correspondance', 'plan', 'photo', 'autre'],
    'cite' => ['parrain', 'temoin', 'declarant', 'tout'],
    'preuve' => ['proved', 'probable', 'possible', 'refuted', 'tocheck'],
    'signe' => ['oui', 'non'],
    'famillemetier' => ['agri', 'arti', 'indu', 'comm', 'tran', 'serv', 'armee', 'clerge', 'lib', 'rang', 'foyer'],
];
const TC_FAM_TEXT = ['langue', 'diplome'];
/** « avec:… » → le critère */
const TC_FAM_WITH = ['veuf' => 'veuf', 'veuve' => 'veuf', 'veuvage' => 'veuf', 'enfant-naturel' => 'naturel', 'naturel' => 'naturel', 'placement' => 'placement', 'adopte' => 'placement',
    'adoption' => 'placement', 'jumeau' => 'jumeau', 'jumeaux' => 'jumeau', 'jumelle' => 'jumeau', 'mariage-cousins' => 'mariagecousins', 'mariagecousins' => 'mariagecousins',
    'famille-recomposee' => 'recompose', 'recomposee' => 'recompose', 'implexe' => 'implexe', 'commune-disparue' => 'communedisparue',
    'contradiction' => 'contradiction', 'contradictions' => 'contradiction', 'sources-contradictoires' => 'contradiction', 'mention-marginale' => 'marge', 'marge' => 'marge',
    'changement-metier' => 'chgmetier', 'metier-disparu' => 'metierdisparu', 'proprietaire' => 'proprietaire', 'noble' => 'noble', 'noblesse' => 'noble',
    'clerge' => 'clerge', 'elu' => 'elu', 'sait-lire' => 'saitlire'];
/** les mots écrits dans la barre → la valeur rangée */
const TC_FAM_VALUES = [
    'rang' => ['aine' => 'aine', 'ainee' => 'aine', 'premier' => 'aine', 'cadet' => 'cadet', 'cadette' => 'cadet', 'benjamin' => 'benjamin', 'benjamine' => 'benjamin', 'dernier' => 'benjamin', 'unique' => 'unique', 'enfant-unique' => 'unique'],
    'acte' => ['naissance' => 'naissance', 'bapteme' => 'bapteme', 'mariage' => 'mariage', 'deces' => 'deces', 'sepulture' => 'sepulture', 'inhumation' => 'sepulture', 'notarial' => 'notarial', 'notarie' => 'notarial',
        'notoriete' => 'notoriete', 'recensement' => 'recensement', 'militaire' => 'militaire', 'lettre' => 'lettre', 'autre' => 'autre'],
    'registre' => ['etat-civil' => 'etat_civil', 'etat_civil' => 'etat_civil', 'etatcivil' => 'etat_civil', 'paroissial' => 'paroissial', 'paroisse' => 'paroissial', 'notarial' => 'notarial', 'notarie' => 'notarial',
        'recensement' => 'recensement', 'militaire' => 'militaire', 'cadastre' => 'cadastre', 'judiciaire' => 'judiciaire', 'hospitalier' => 'hospitalier', 'presse' => 'presse',
        'correspondance' => 'correspondance', 'plan' => 'plan', 'photo' => 'photo', 'autre' => 'autre'],
    'cite' => ['parrain' => 'parrain', 'marraine' => 'parrain', 'parrainage' => 'parrain', 'temoin' => 'temoin', 'temoins' => 'temoin', 'declarant' => 'declarant', 'tout' => 'tout', 'oui' => 'tout'],
    'preuve' => ['prouvee' => 'proved', 'prouve' => 'proved', 'probable' => 'probable', 'possible' => 'possible', 'refutee' => 'refuted', 'refute' => 'refuted', 'a-verifier' => 'tocheck', 'averifier' => 'tocheck'],
    'signe' => ['oui' => 'oui', 'non' => 'non', 'ne-sait-signer' => 'non'],
    'famillemetier' => ['agriculture' => 'agri', 'agri' => 'agri', 'artisanat' => 'arti', 'arti' => 'arti', 'industrie' => 'indu', 'indu' => 'indu', 'commerce' => 'comm', 'comm' => 'comm',
        'transports' => 'tran', 'transport' => 'tran', 'tran' => 'tran', 'services' => 'serv', 'serv' => 'serv', 'armee' => 'armee', 'clerge' => 'clerge', 'liberales' => 'lib', 'administration' => 'lib', 'lib' => 'lib',
        'rentiers' => 'rang', 'rangs' => 'rang', 'rang' => 'rang', 'foyer' => 'foyer', 'sans-profession' => 'foyer'],
];
/** acte:… → les sortes d'événements (un événement sourcé de cette sorte compte comme un acte) */
const TC_FAM_ACT_TAGS = ['naissance' => "'BIRT'", 'bapteme' => "'CHR','BAPM'", 'mariage' => "'MARR','MRCI','MRRE'", 'deces' => "'DEAT'", 'sepulture' => "'BURI'",
    'recensement' => "'CENS'", 'notarial' => "'DEED','WILL','MARC','LATR'"];
/** les métiers d'aujourd'hui (comme le trésor « Les métiers disparus de la famille », heritage-tresors-lot21ter-c.js : STILL) */
const TC_FAM_STILL = ['boulanger', 'boucher', 'charcutier', 'cuisinier', 'menuisier', 'macon', 'charpentier', 'couvreur', 'plombier', 'peintre', 'cordonnier', 'coiffeur', 'jardinier',
    'agriculteur', 'cultivateur', 'eleveur', 'pecheur', 'marin', 'facteur', 'instituteur', 'institutrice', 'medecin', 'notaire', 'avocat', 'pharmacien', 'infirmier', 'infirmiere',
    'boulangere', 'epicier', 'commercant', 'negociant', 'gendarme', 'militaire', 'soldat', 'cheminot', 'mecanicien', 'electricien', 'chauffeur', 'serrurier', 'couturier', 'couturiere',
    'vigneron', 'meunier', 'patissier', 'aubergiste', 'cafetier', 'tailleur', 'horloger', 'bijoutier', 'imprimeur', 'libraire', 'cure', 'pretre', 'maire'];

/** les clés de la barre en plus (sans accents) */
function tc_fam_bar_keys(): array
{
    return ['zone' => 'zone', 'altitude' => 'altitude', 'rang' => 'rang', 'acte' => 'acte', 'type-acte' => 'acte', 'registre' => 'registre', 'cite' => 'cite', 'cite-comme' => 'cite',
        'preuve' => 'preuve', 'signe' => 'signe', 'famille-metier' => 'famillemetier', 'famillemetier' => 'famillemetier', 'langue' => 'langue', 'diplome' => 'diplome'];
}

/** une zone écrite « lat,lon;lat,lon;… » → [[lat, lon], …] (3 à 80 points), sinon null */
function tc_fam_zone_parse(string $v): ?array
{
    $pts = [];
    foreach (preg_split('/[;|]/', $v) ?: [] as $p) {
        if (!preg_match('/^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/', $p, $m)) { continue; }
        $la = (float) $m[1]; $lo = (float) $m[2];
        if ($la < -90 || $la > 90 || $lo < -180 || $lo > 180) { continue; }
        $pts[] = [round($la, 5), round($lo, 5)];
        if (count($pts) >= 80) { break; }
    }
    return count($pts) >= 3 ? $pts : null;
}

/** un « clé:valeur » de la barre pour ce lot (true : pris ici) — appelé par tc_apply_fields */
function tc_fam_apply(array &$o, string $k, string $v, string $fv): bool
{
    if ($k === 'avec' && isset(TC_FAM_WITH[$fv])) { $o['f'][TC_FAM_WITH[$fv]] = 1; return true; }
    if ($k === 'avec' && $fv === 'signature') { $o['f']['signe'] = 'oui'; return true; }
    if ($k === 'sans' && in_array($fv, ['signature', 'signe'], true)) { $o['f']['signe'] = 'non'; return true; }
    if (isset(TC_FAM_VALUES[$k])) { if (isset(TC_FAM_VALUES[$k][$fv])) { $o['f'][$k] = TC_FAM_VALUES[$k][$fv]; } return true; }
    if (in_array($k, TC_FAM_TEXT, true)) { if ($v !== '') { $o['f'][$k] = mb_substr($v, 0, $k === 'langue' ? 40 : 80); } return true; }
    if ($k === 'altitude') {
        $r = function_exists('tc_range') ? tc_range((string) preg_replace('/\s*m$/u', '', $v)) : null;
        if ($r !== null) { $o['f']['altitude'] = $r; }
        return true;
    }
    if ($k === 'zone') { $z = tc_fam_zone_parse($v); if ($z) { $o['f']['zone'] = $z; } return true; }
    return false;
}

/** les critères de ce lot, nettoyés (tc_clean_f) */
function tc_fam_clean_f(array $f): array
{
    $out = [];
    foreach (TC_FAM_FLAGS as $k) { if (!empty($f[$k])) { $out[$k] = 1; } }
    foreach (TC_FAM_ENUM as $k => $ok) { if (in_array($f[$k] ?? '', $ok, true)) { $out[$k] = $f[$k]; } }
    foreach (TC_FAM_TEXT as $k) { $v = mb_substr(trim((string) (is_scalar($f[$k] ?? null) ? $f[$k] : '')), 0, 80); if ($v !== '') { $out[$k] = $v; } }
    if (is_array($f['altitude'] ?? null)) {
        $a = is_numeric($f['altitude'][0] ?? null) ? max(-500, min(9000, (int) $f['altitude'][0])) : null; $b = is_numeric($f['altitude'][1] ?? null) ? max(-500, min(9000, (int) $f['altitude'][1])) : null;
        if ($a !== null && $b !== null && $a > $b) { [$a, $b] = [$b, $a]; }
        if ($a !== null || $b !== null) { $out['altitude'] = [$a, $b]; }
    }
    if (is_array($f['zone'] ?? null)) {
        $z = tc_fam_zone_parse(implode(';', array_map(static fn($p) => is_array($p) && count($p) === 2 ? (float) $p[0] . ',' . (float) $p[1] : '', array_slice($f['zone'], 0, 80))));
        if ($z) { $out['zone'] = $z; }
    }
    return $out;
}

/** les mots d'un critère de ce lot (étiquette, phrase) ; '' : pas à moi */
function tc_fam_label(string $k, $v): string
{
    $rng = static function ($r, string $u) { [$a, $b] = $r;
        if ($a !== null && $b !== null) { return ($a === $b ? (string) $a : tc_t('de {a} à {b}', ['a' => $a, 'b' => $b])) . ' ' . $u; }
        return ($a !== null ? tc_t('au moins {n}', ['n' => $a]) : tc_t('au plus {n}', ['n' => $b])) . ' ' . $u; };
    $acts = ['naissance' => 'naissance', 'bapteme' => 'baptême', 'mariage' => 'mariage', 'deces' => 'décès', 'sepulture' => 'sépulture', 'notarial' => 'acte notarié', 'notoriete' => 'acte de notoriété',
        'recensement' => 'recensement', 'militaire' => 'registre militaire', 'lettre' => 'lettre', 'autre' => 'autre'];
    $regs = ['etat_civil' => 'état civil', 'paroissial' => 'paroissial', 'notarial' => 'notarié', 'recensement' => 'recensement', 'militaire' => 'militaire', 'cadastre' => 'cadastre', 'judiciaire' => 'judiciaire',
        'hospitalier' => 'hospitalier', 'presse' => 'presse', 'correspondance' => 'correspondance', 'plan' => 'plan', 'photo' => 'photo', 'autre' => 'autre'];
    $secs = ['agri' => 'agriculture et forêt', 'arti' => 'artisanat', 'indu' => 'industrie, mines', 'comm' => 'commerce', 'tran' => 'transports et mer', 'serv' => 'services, domestiques',
        'armee' => 'armée et police', 'clerge' => 'clergé', 'lib' => 'professions libérales, école, administration', 'rang' => 'rentiers, rangs et statuts', 'foyer' => 'au foyer, sans profession'];
    return match ($k) {
        'zone' => tc_t('dans la zone dessinée'),
        'altitude' => tc_t('altitude : {x}', ['x' => $rng($v, 'm')]),
        'communedisparue' => tc_t('commune disparue'),
        'veuf' => tc_t('veuf ou veuve'), 'naturel' => tc_t('enfant naturel'), 'placement' => tc_t('placé ou adopté'), 'jumeau' => tc_t('jumeau ou jumelle'),
        'mariagecousins' => tc_t('mariage entre cousins'), 'recompose' => tc_t('famille recomposée'), 'implexe' => tc_t('implexe (ancêtre présent plusieurs fois)'),
        'rang' => ['aine' => tc_t('rang : aîné(e)'), 'cadet' => tc_t('rang : ni l’aîné ni le dernier'), 'benjamin' => tc_t('rang : benjamin(e)'), 'unique' => tc_t('rang : enfant unique')][$v] ?? '',
        'acte' => tc_t('type d’acte : {x}', ['x' => tc_t($acts[$v] ?? $v)]),
        'registre' => tc_t('registre : {x}', ['x' => tc_t($regs[$v] ?? $v)]),
        'cite' => ['parrain' => tc_t('cité comme parrain ou marraine'), 'temoin' => tc_t('cité comme témoin'), 'declarant' => tc_t('cité comme déclarant'), 'tout' => tc_t('cité dans un acte (parrain, témoin…)')][$v] ?? '',
        'contradiction' => tc_t('sources contradictoires'),
        'preuve' => ['proved' => tc_t('preuve : prouvé'), 'probable' => tc_t('preuve : probable'), 'possible' => tc_t('preuve : possible'), 'refuted' => tc_t('preuve : réfuté'), 'tocheck' => tc_t('preuve : à vérifier')][$v] ?? '',
        'signe' => $v === 'oui' ? tc_t('a signé') : tc_t('ne sait signer'),
        'marge' => tc_t('mention marginale'),
        'langue' => tc_t('langue de l’acte : {x}', ['x' => $v]),
        'famillemetier' => tc_t('famille de métier : {x}', ['x' => tc_t($secs[$v] ?? $v)]),
        'chgmetier' => tc_t('a changé de métier'), 'metierdisparu' => tc_t('métier disparu'), 'proprietaire' => tc_t('propriétaire'), 'noble' => tc_t('noble'),
        'clerge' => tc_t('clergé'), 'elu' => tc_t('élu'), 'saitlire' => tc_t('sait lire'),
        'diplome' => in_array(tc_fold_key((string) $v), ['oui', '*', 'tout'], true) ? tc_t('avec un diplôme') : tc_t('diplôme : {x}', ['x' => $v]),
        default => '',
    };
}

/** les paramètres liés des critères de ce lot */
function tc_fam_params(array $o): array
{
    $p = []; $f = $o['f'] ?? [];
    foreach (TC_FAM_TEXT as $k) { if (isset($f[$k])) { [$p[":xf{$k}_r"], $p[":xf{$k}_f"], $p[":xf{$k}_l"]] = fold_like_params((string) $f[$k]); } }
    foreach (['acte', 'registre', 'preuve'] as $k) { if (isset($f[$k])) { $p[":xf{$k}"] = $f[$k]; } }
    if (!empty($f['marge'])) { foreach (tc_fam_margin_titles() as $i => $t) { $p[":xfmg{$i}"] = '%' . $t . '%'; } }
    return $p;
}

/** les titres d'une mention en marge (« Mention en marge : » et ses traductions, comme lib/htr_setup.php l'écrit) */
function tc_fam_margin_titles(): array
{
    // (les traductions de « Mention en marge : » de assets/i18n/*.json, recopiées : ces fichiers sont trop gros pour être lus à chaque recherche)
    return ['Mention en marge', 'Mention marginale', 'Бележка в полето', 'Poznámka na okraji', 'Randbemærkning', 'Randvermerk', 'Περιθωριακή σημείωση', 'Margin note', 'Nota al margen',
        'Ääremärge', 'Reunamerkintä', 'Bilješka na rubu', 'Széljegyzet', 'Catatan di pinggir', 'Spássíuathugasemd', 'Annotazione a margine', 'Randvermierk', 'Paraštės įrašas', 'Piezīme malā',
        'Nota fil-marġni', 'Randmerknad', 'Kantmelding', 'Wzmianka na marginesie', 'Averbamento à margem', 'Mențiune pe margine', 'Пометка на полях', 'Opomba ob robu', 'Shënim në anë',
        'Marginalanteckning', 'Kenar notu', 'Позначка на полях', 'Ghi chú bên lề'];
}

/* ═════════════════════════════ les ensembles (tables temporaires temp.tc_fz_…) ═════════════════════════════ */

function tc_fam_fill(PDO $pdo, string $name, array $ids): void { tc_temp_fill($pdo, 'tc_fz_' . $name, $ids); }
function tc_fam_fill_sql(PDO $pdo, string $name, string $sql, array $args = []): void
{
    tc_temp($pdo, 'tc_fz_' . $name);
    try { $s = $pdo->prepare("INSERT OR IGNORE INTO temp.tc_fz_{$name}(id) SELECT id FROM ($sql) WHERE id IS NOT NULL"); $s->execute($args); } catch (Throwable $e) { error_log('[tout chercher fam] ' . $name . ' : ' . $e->getMessage()); }
}
/** un calcul gardé tant que ces tables ne changent pas */
function tc_fam_cached(PDO $pdo, string $name, array $tables, array $extra, callable $fn): array
{
    try { if (function_exists('calc_cached')) { $v = calc_cached($pdo, 'tc-fam-' . $name, $tables, $extra, $fn); return is_array($v) ? $v : []; } } catch (Throwable $_) {}
    return $fn();
}

/** les parents biologiques : enfant → [père, mère] (comme Listes → Implexe : research.php implexe_data) */
function tc_fam_parents(PDO $pdo): array
{
    $gender = [];
    foreach ($pdo->query('SELECT id, gender FROM persons') as $r) { $gender[(int) $r['id']] = (string) $r['gender']; }
    $par = [];
    foreach ($pdo->query("SELECT fc.child_id, f.partner1_id, f.partner2_id, COALESCE(fc.relation_to_partner1,'biological') AS r1, COALESCE(fc.relation_to_partner2,'biological') AS r2 FROM family_children fc JOIN families f ON f.id=fc.family_id ORDER BY fc.id") as $l) {
        $c = (int) $l['child_id'];
        foreach ([['partner1_id', 'r1', 0], ['partner2_id', 'r2', 1]] as [$col, $rel, $def]) {
            $pid = (int) ($l[$col] ?? 0);
            if (!$pid || !in_array($l[$rel], ['biological', ''], true)) { continue; }
            $role = ($gender[$pid] ?? '') === 'male' ? 0 : (($gender[$pid] ?? '') === 'female' ? 1 : $def);
            if (!isset($par[$c][$role])) { $par[$c][$role] = $pid; }
        }
    }
    return $par;
}

/** naissance de chaque personne : [année, jour exact AAAA-MM-JJ ou ''] (la naissance d'abord, sinon le baptême) */
function tc_fam_births(PDO $pdo): array
{
    $b = [];
    foreach ($pdo->query("SELECT e.person_id AS p, t.gedcom_tag AS tag, e.year AS y, COALESCE(e.sort_date,'') AS d FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.person_id IS NOT NULL AND e.year>0") as $r) {
        $p = (int) $r['p']; $rank = $r['tag'] === 'BIRT' ? 0 : 1; $d = strlen((string) $r['d']) === 10 ? (string) $r['d'] : '';
        $cur = $b[$p] ?? null;
        if ($cur === null || $rank < $cur[2] || ($rank === $cur[2] && ($d !== '' && $cur[1] === ''))) { $b[$p] = [(int) $r['y'], $d, $rank]; }
    }
    return $b;
}

/** les familles : id → [partenaire 1, partenaire 2, [enfants]] */
function tc_fam_families(PDO $pdo): array
{
    $f = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $r) { $f[(int) $r['id']] = [(int) $r['partner1_id'], (int) $r['partner2_id'], []]; }
    foreach ($pdo->query('SELECT family_id, child_id FROM family_children ORDER BY position, id') as $r) { if (isset($f[(int) $r['family_id']])) { $f[(int) $r['family_id']][2][] = (int) $r['child_id']; } }
    return $f;
}

/** rang dans la fratrie (même couple) : aîné, cadet, benjamin (tous les enfants ont une naissance connue), enfant unique */
function tc_fam_rank_sets(PDO $pdo): array
{
    return tc_fam_cached($pdo, 'rang', ['persons', 'events', 'families', 'family_children'], [], static function () use ($pdo) {
        $B = tc_fam_births($pdo); $out = ['aine' => [], 'cadet' => [], 'benjamin' => [], 'unique' => []];
        // comparer deux naissances : -1, 1, ou 0 si on ne peut pas dire (même année sans jour exact, même jour)
        $cmp = static fn($a, $b) => $a[0] !== $b[0] ? ($a[0] <=> $b[0]) : ($a[1] !== '' && $b[1] !== '' ? strcmp($a[1], $b[1]) <=> 0 : 0);
        foreach (tc_fam_families($pdo) as [, , $kids]) {
            $kids = array_values(array_unique($kids));
            if (count($kids) === 1) { $out['unique'][] = $kids[0]; continue; }
            if (count($kids) < 2) { continue; }
            $ks = []; foreach ($kids as $c) { if (!isset($B[$c])) { continue 2; } $ks[$c] = $B[$c]; }
            foreach ($ks as $c => $k) {
                $before = 0; $after = 0; $tie = false;
                foreach ($ks as $d => $l) { if ($d === $c) { continue; } $x = $cmp($k, $l); if ($x < 0) { $after++; } elseif ($x > 0) { $before++; } else { $tie = true; } }
                if ($tie && ($before === 0 || $after === 0)) { continue; } // ex æquo (jumeaux, même année) : cadet seulement s'il y a un plus grand et un plus petit
                if ($before === 0) { $out['aine'][] = $c; } elseif ($after === 0) { $out['benjamin'][] = $c; } else { $out['cadet'][] = $c; }
            }
        }
        return $out;
    });
}

/** 👯 jumeaux : deux enfants du même couple nés le même jour (date exacte) ; ou « jumeau, jumelle » noté dans l'acte de naissance ou de baptême */
function tc_fam_twins(PDO $pdo): array
{
    return tc_fam_cached($pdo, 'jumeaux', ['persons', 'events', 'families', 'family_children'], [], static function () use ($pdo) {
        $B = tc_fam_births($pdo); $out = [];
        foreach (tc_fam_families($pdo) as [, , $kids]) {
            $by = [];
            foreach (array_unique($kids) as $c) { if (($B[$c][1] ?? '') !== '') { $by[$B[$c][1]][] = $c; } }
            foreach ($by as $l) { if (count($l) > 1) { array_push($out, ...$l); } }
        }
        foreach ($pdo->query("SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.person_id IS NOT NULL
            AND (COALESCE(e.title,'')||' '||COALESCE(e.description,'')) GLOB '*[Jj][Uu][Mm][EeÉé][AaLl]*'")->fetchAll(PDO::FETCH_COLUMN) as $p) { $out[] = (int) $p; }
        return array_values(array_unique($out));
    });
}

/** 🖤 veufs et veuves : un conjoint mort avant (sa propre mort plus tard, ou un remariage après) ; ou « veuf, veuve » noté (métier, recensement) */
function tc_fam_widows(PDO $pdo): array
{
    return tc_fam_cached($pdo, 'veufs', ['persons', 'events', 'families', 'family_children', 'census_members'], [], static function () use ($pdo) {
        $death = []; $marr = []; $out = [];
        foreach ($pdo->query("SELECT e.person_id AS p, max(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.year>0 AND e.person_id IS NOT NULL GROUP BY e.person_id") as $r) { $death[(int) $r['p']] = (int) $r['y']; }
        foreach ($pdo->query("SELECT e.family_id AS f, min(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('MARR','MRCI','MRRE') AND e.year>0 AND e.family_id IS NOT NULL GROUP BY e.family_id") as $r) { $marr[(int) $r['f']] = (int) $r['y']; }
        $F = tc_fam_families($pdo); $byP = [];
        foreach ($F as $fid => [$a, $b]) { if ($a) { $byP[$a][] = $fid; } if ($b) { $byP[$b][] = $fid; } }
        foreach ($F as $fid => [$a, $b]) {
            if (!$a || !$b) { continue; }
            foreach ([[$a, $b], [$b, $a]] as [$me, $sp]) {
                if (!isset($death[$sp])) { continue; }
                $dy = $death[$sp];
                if (isset($death[$me]) && $death[$me] > $dy) { $out[] = $me; continue; }
                foreach ($byP[$me] ?? [] as $f2) { if ($f2 !== $fid && isset($marr[$f2]) && $marr[$f2] >= $dy && (!isset($marr[$fid]) || $marr[$f2] > $marr[$fid])) { $out[] = $me; break; } }
            }
        }
        foreach ($pdo->query("SELECT id, occupation FROM persons WHERE trim(COALESCE(occupation,''))<>''") as $r) { if (preg_match('/^\s*veu(f|ve)\b/u', mb_strtolower(ascii_fold((string) $r['occupation'])))) { $out[] = (int) $r['id']; } }
        if (tc_has_table($pdo, 'census_members')) {
            try { foreach ($pdo->query("SELECT person_id, personal_status FROM census_members WHERE person_id IS NOT NULL AND trim(COALESCE(personal_status,''))<>''") as $r) { if (preg_match('/\bveu(f|ve)\b/u', mb_strtolower(ascii_fold((string) $r['personal_status'])))) { $out[] = (int) $r['person_id']; } } } catch (Throwable $_) {}
        }
        return array_values(array_unique($out));
    });
}

/** 🔗 mariages entre cousins : les deux époux ont un ancêtre commun (14 générations, comme le trésor : Y.common de heritage-tresors-lot27c.js) */
function tc_fam_cousins(PDO $pdo): array
{
    return tc_fam_cached($pdo, 'cousins', ['persons', 'families', 'family_children'], [], static function () use ($pdo) {
        $par = tc_fam_parents($pdo); $memo = []; $out = [];
        $up = static function (int $id) use ($par, &$memo): array {
            if (isset($memo[$id])) { return $memo[$id]; }
            $m = [$id => 0]; $cur = [$id];
            for ($g = 1; $g <= 14 && $cur && count($m) < 20000; $g++) { $nx = []; foreach ($cur as $c) { foreach ($par[$c] ?? [] as $a) { if (!isset($m[$a])) { $m[$a] = $g; $nx[] = $a; } } } $cur = $nx; }
            if (count($memo) > 4000) { $memo = []; }
            return $memo[$id] = $m;
        };
        foreach (tc_fam_families($pdo) as [$a, $b]) {
            if (!$a || !$b || $a === $b || (!isset($par[$a]) && !isset($par[$b]))) { continue; }
            $A = $up($a); $B = $up($b); if (count($A) > count($B)) { [$A, $B] = [$B, $A]; }
            $best = PHP_INT_MAX; $ga = 0; $gb = 0;
            foreach ($A as $id => $g) { if (isset($B[$id]) && $g + $B[$id] < $best) { $best = $g + $B[$id]; $ga = $g; $gb = $B[$id]; } }
            if ($best !== PHP_INT_MAX && $ga > 0 && $gb > 0) { $out[] = $a; $out[] = $b; }
        }
        return array_values(array_unique($out));
    });
}

/** 🔁 implexe : les ancêtres qui occupent plusieurs numéros Sosa chez la personne de départ (Listes → Implexe) */
function tc_fam_implexe(PDO $pdo): array
{
    $root = function_exists('tc_sosa_root') ? tc_sosa_root($pdo) : 0;
    if (!$root) { return []; }
    return tc_fam_cached($pdo, 'implexe', ['persons', 'families', 'family_children', 'app_settings'], [$root], static function () use ($pdo, $root) {
        $par = tc_fam_parents($pdo); $n = []; $q = [$root]; $slots = 0;
        for ($g = 0; $g < 40 && $q && $slots < 300000; $g++) { $nx = []; foreach ($q as $p) { $n[$p] = ($n[$p] ?? 0) + 1; $slots++; foreach ($par[$p] ?? [] as $a) { $nx[] = $a; } } $q = $nx; }
        return array_keys(array_filter($n, static fn($c) => $c > 1));
    });
}

/** ⚒ les métiers de chaque personne (fiche, événements « Profession », recensements), rangés par le dictionnaire des métiers anciens
 *  (lib/metiers_carte.php : metiers_jobs_of) → [id => [clés, secteurs, élu ?]] */
function tc_fam_jobs(PDO $pdo): array
{
    return tc_fam_cached($pdo, 'metiers', ['persons', 'events', 'census_members', 'census_records'], [], static function () use ($pdo) {
        if (!function_exists('metiers_jobs_of')) { require_once __DIR__ . '/metiers_carte.php'; }
        $ids = $pdo->query("SELECT id FROM persons WHERE trim(COALESCE(occupation,''))<>'' UNION SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id
            WHERE e.person_id IS NOT NULL AND (t.gedcom_tag='OCCU' OR LOWER(t.label) LIKE '%profes%' OR LOWER(t.label) LIKE '%m%tier%' OR LOWER(t.label) LIKE '%activit%')"
            . (tc_has_table($pdo, 'census_members') ? " UNION SELECT person_id FROM census_members WHERE person_id IS NOT NULL AND trim(COALESCE(occupation,''))<>''" : ''))->fetchAll(PDO::FETCH_COLUMN);
        $jobs = [];
        try { $jobs = metiers_jobs_of($pdo, $ids); }
        catch (Throwable $_) { // sans les recensements
            foreach ($pdo->query("SELECT id, occupation FROM persons WHERE trim(COALESCE(occupation,''))<>''") as $r) { [$k, , , $s] = metiers_classify((string) $r['occupation']); if ($k !== '') { $jobs[(int) $r['id']][] = ['key' => $k, 'sector' => $s, 'text' => (string) $r['occupation']]; } }
        }
        $elu = '/\b(maire|adjoint au maire|conseiller municipal|conseiller general|conseiller d arrondissement|depute|senateur|consul|echevin|syndic)\b/';
        $out = [];
        foreach ($jobs as $pid => $list) {
            $k = []; $s = []; $e = false;
            foreach ($list as $j) { $k[] = (string) $j['key']; $s[] = (string) $j['sector']; if (preg_match($elu, trade_fold((string) ($j['text'] ?? '')))) { $e = true; } }
            $out[(int) $pid] = [array_values(array_unique($k)), array_values(array_unique($s)), $e];
        }
        return $out;
    });
}

/** les métiers disparus : connus du dictionnaire, ni exercés aujourd'hui (STILL), ni métiers d'art (même règle que le trésor) */
function tc_fam_gone_trade(string $key): bool
{
    static $art = null;
    if (str_starts_with($key, 'perso-') || $key === '') { return false; }
    if (in_array(preg_replace('/[^a-z]/', '', $key), TC_FAM_STILL, true)) { return false; }
    if ($art === null) {
        $art = [];
        $j = json_decode((string) @file_get_contents(dirname(__DIR__) . '/assets/data/metiers-art.json'), true);
        foreach (($j['domaines'] ?? []) as $d) { foreach (($d['metiers'] ?? []) as $m) { foreach (array_merge([(string) ($m['nom'] ?? '')], (array) ($m['specialites'] ?? [])) as $n) { $art[trade_fold((string) $n)] = true; } } }
    }
    $D = trades_dict(); $t = $D['by'][$key] ?? null;
    if (!$t) { return false; }
    return !isset($art[trade_fold((string) $t['name'])]) && !isset($art[trade_fold((string) ($t['fem'] ?? ''))]);
}

/** 🏚 les lieux de la base qui sont des communes disparues (fusionnées ou supprimées) — INSEE, historique des communes depuis 1943 */
function tc_fam_gone_places(PDO $pdo): array
{
    return tc_fam_cached($pdo, 'communes-disparues', ['places', 'events', 'media'], [], static function () use ($pdo) {
        if (!function_exists('ch_index')) { require_once __DIR__ . '/commune_histoire.php'; }
        $idx = ch_index(); if (!$idx) { return []; }
        $cols = implode(',', array_filter(['id', 'name', 'country', tc_has_col($pdo, 'places', 'admin2_code') ? 'admin2_code' : '', tc_has_col($pdo, 'places', 'admin4_code') ? 'admin4_code' : '']));
        $out = [];
        foreach ($pdo->query("SELECT $cols FROM places WHERE id IN (SELECT place_id FROM events WHERE place_id IS NOT NULL" . (tc_has_col($pdo, 'media', 'place_id') ? ' UNION SELECT place_id FROM media WHERE place_id IS NOT NULL' : '') . ')') as $p) {
            $code = ch_place_code($idx, $p); if ($code === null) { continue; }
            if (ch_now($idx, $code)[0] !== $code) { $out[] = (int) $p['id']; }
        }
        return $out;
    });
}

/** ⛰ l'altitude des lieux cités (saisie sur le lieu, sinon la carte du relief installée) : [id => m] */
function tc_fam_altitudes(PDO $pdo): array
{
    return tc_fam_cached($pdo, 'altitudes', ['places', 'events', 'media'], [], static function () use ($pdo) {
        $hasAlt = tc_has_col($pdo, 'places', 'altitude');
        $relief = false;
        try { if (!function_exists('meteo_altitude') && is_file(__DIR__ . '/meteo.php')) { require_once __DIR__ . '/meteo.php'; } $relief = function_exists('meteo_altitude') && function_exists('meteo_files') && (bool) meteo_files(); } catch (Throwable $_) {}
        $out = [];
        foreach ($pdo->query('SELECT id, latitude, longitude' . ($hasAlt ? ', altitude' : ', NULL AS altitude') . ' FROM places WHERE id IN (SELECT place_id FROM events WHERE place_id IS NOT NULL'
            . (tc_has_col($pdo, 'media', 'place_id') ? ' UNION SELECT place_id FROM media WHERE place_id IS NOT NULL' : '') . ')') as $r) {
            $a = $r['altitude'];
            if ($a !== null && $a !== '' && is_numeric($a) && (float) $a > -500 && (float) $a < 9000) { $out[(int) $r['id']] = (float) $a; continue; }
            if ($relief && is_numeric($r['latitude']) && is_numeric($r['longitude']) && !((float) $r['latitude'] == 0.0 && (float) $r['longitude'] == 0.0)) {
                try { $z = meteo_altitude((float) $r['latitude'], (float) $r['longitude']); if ($z !== null) { $out[(int) $r['id']] = (float) $z; } } catch (Throwable $_) {}
            }
        }
        return $out;
    });
}

/** ✏ les lieux dans la zone dessinée (lasso de la Carte) */
function tc_fam_zone_places(PDO $pdo, array $poly): array
{
    $las = array_column($poly, 0); $los = array_column($poly, 1);
    $s = $pdo->prepare('SELECT id, latitude AS la, longitude AS lo FROM places WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?');
    $s->execute([min($las), max($las), min($los), max($los)]);
    $out = []; $n = count($poly);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $x = (float) $r['lo']; $y = (float) $r['la']; $in = false;
        for ($i = 0, $j = $n - 1; $i < $n; $j = $i++) {
            [$yi, $xi] = $poly[$i]; [$yj, $xj] = $poly[$j];
            if ((($yi > $y) !== ($yj > $y)) && ($x < ($xj - $xi) * ($y - $yi) / (($yj - $yi) ?: 1e-12) + $xi)) { $in = !$in; }
        }
        if ($in) { $out[] = (int) $r['id']; }
    }
    return $out;
}

/** 🏷 la clé d'une cote (comme lib/cotes.php : cote_key) */
function tc_fam_cote_key(?string $s): string
{
    $s = mb_strtolower(trim((string) $s));
    if (function_exists('iconv')) { $t = @iconv('UTF-8', 'ASCII//TRANSLIT', $s); if ($t !== false) { $s = $t; } }
    return mb_substr(preg_replace('/[^a-z0-9]+/', '', $s) ?? '', 0, 60);
}

/** avant de chercher : les ensembles des critères de ce lot qui sont en service (appelé par tc_search_data) */
function tc_fam_prepare(PDO $pdo, array $o, array $active): void
{
    $f = $o['f'] ?? []; $on = static fn(string $k) => in_array('x_' . $k, $active, true);
    if ($on('zone')) { tc_fam_fill($pdo, 'zone', tc_fam_zone_places($pdo, $f['zone'])); }
    if ($on('altitude')) { [$a, $b] = $f['altitude']; tc_fam_fill($pdo, 'alt', array_keys(array_filter(tc_fam_altitudes($pdo), static fn($z) => ($a === null || $z >= $a) && ($b === null || $z <= $b)))); }
    if ($on('communedisparue')) { tc_fam_fill($pdo, 'gone', tc_fam_gone_places($pdo)); }
    if ($on('rang')) { tc_fam_fill($pdo, 'rang', tc_fam_rank_sets($pdo)[$f['rang']] ?? []); }
    if ($on('jumeau')) { tc_fam_fill($pdo, 'jumeau', tc_fam_twins($pdo)); }
    if ($on('veuf')) { tc_fam_fill($pdo, 'veuf', tc_fam_widows($pdo)); }
    if ($on('mariagecousins')) { tc_fam_fill($pdo, 'mariagecousins', tc_fam_cousins($pdo)); }
    if ($on('implexe')) { tc_fam_fill($pdo, 'implexe', tc_fam_implexe($pdo)); }
    if ($on('naturel')) {
        tc_fam_fill_sql($pdo, 'naturel', "SELECT e.person_id AS id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND (t.slug='reconnaissance'
            OR (t.gedcom_tag IN ('BIRT','CHR','BAPM') AND (lower(COALESCE(e.title,'')||' '||COALESCE(e.description,'')) LIKE '%naturel%' OR lower(COALESCE(e.title,'')||' '||COALESCE(e.description,'')) LIKE '%ill_gitime%')))");
    }
    if ($on('placement')) {
        $u = ["SELECT e.person_id AS id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='ADOP' AND e.person_id IS NOT NULL",
            "SELECT child_id FROM family_children WHERE COALESCE(relation_to_partner1,'') IN ('adopted','adoptive','foster') OR COALESCE(relation_to_partner2,'') IN ('adopted','adoptive','foster')"];
        if (tc_has_table($pdo, 'child_placements')) { $u[] = 'SELECT person_id FROM child_placements'; }
        if (tc_has_table($pdo, 'person_relations')) { $u[] = "SELECT person_id FROM person_relations WHERE rel_type='nourrice' UNION SELECT other_id FROM person_relations WHERE rel_type='nourrisson'"; }
        tc_fam_fill_sql($pdo, 'placement', implode(' UNION ', $u));
    }
    if ($on('recompose')) {
        $multi = "SELECT pid FROM (SELECT f.partner1_id AS pid, f.id AS fid FROM families f WHERE f.partner1_id IS NOT NULL AND EXISTS (SELECT 1 FROM family_children c WHERE c.family_id=f.id)
            UNION SELECT f.partner2_id, f.id FROM families f WHERE f.partner2_id IS NOT NULL AND EXISTS (SELECT 1 FROM family_children c WHERE c.family_id=f.id)) GROUP BY pid HAVING count(DISTINCT fid) >= 2";
        tc_temp($pdo, 'tc_fz_multi'); $pdo->exec("INSERT OR IGNORE INTO temp.tc_fz_multi(id) $multi");
        tc_fam_fill_sql($pdo, 'recompose', "SELECT id FROM temp.tc_fz_multi UNION SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id
            WHERE f.partner1_id IN (SELECT id FROM temp.tc_fz_multi) OR f.partner2_id IN (SELECT id FROM temp.tc_fz_multi)
            UNION SELECT child_id FROM family_children WHERE COALESCE(relation_to_partner1,'')='step' OR COALESCE(relation_to_partner2,'')='step'");
    }
    if ($on('contradiction')) {
        $ev = "SELECT {p} AS pid, CASE t.gedcom_tag WHEN 'BAPM' THEN 'CHR' WHEN 'MARR' THEN 'MARR' || COALESCE(e.family_id, '') ELSE t.gedcom_tag END AS w, CASE WHEN e.year>0 THEN e.year END AS y, NULLIF(lower(trim(COALESCE(pl.name,''))),'') AS n
            FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id {j} WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM','MARR','DEAT','BURI') AND {p} IS NOT NULL";
        $all = str_replace(['{p}', '{j}'], ['e.person_id', ''], $ev) . ' UNION ALL ' . str_replace(['{p}', '{j}'], ['f.partner1_id', 'JOIN families f ON f.id=e.family_id'], $ev)
            . ' UNION ALL ' . str_replace(['{p}', '{j}'], ['f.partner2_id', 'JOIN families f ON f.id=e.family_id'], $ev);
        tc_fam_fill_sql($pdo, 'contradiction', "SELECT pid AS id FROM ($all) GROUP BY pid, w HAVING count(*) >= 2 AND (count(DISTINCT y) > 1 OR count(DISTINCT n) > 1)");
    }
    $jobKeys = ['famillemetier', 'chgmetier', 'metierdisparu', 'proprietaire', 'noble', 'clerge', 'elu'];
    if (array_filter($jobKeys, $on)) {
        $J = tc_fam_jobs($pdo); $pick = static fn(callable $t) => array_keys(array_filter($J, $t));
        if ($on('famillemetier')) { $sec = (string) $f['famillemetier']; tc_fam_fill($pdo, 'famillemetier', $pick(static fn($j) => in_array($sec, $j[1], true))); }
        if ($on('chgmetier')) { tc_fam_fill($pdo, 'chgmetier', $pick(static fn($j) => count(array_diff($j[0], ['proprietaire', 'rentier', 'sans-profession', 'bourgeois', 'honnete-homme', 'indigent'])) >= 2)); }
        if ($on('metierdisparu')) { tc_fam_fill($pdo, 'metierdisparu', $pick(static fn($j) => (bool) array_filter($j[0], 'tc_fam_gone_trade'))); }
        if ($on('proprietaire')) {
            tc_fam_fill($pdo, 'proprietaire', $pick(static fn($j) => in_array('proprietaire', $j[0], true)));
            $u = ["SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='LATR' AND e.person_id IS NOT NULL"];
            if (tc_has_table($pdo, 'cadastre_parcel_links')) { $u[] = "SELECT target_id FROM cadastre_parcel_links WHERE kind='person' AND target_id IS NOT NULL AND (is_primary=1 OR lower(role) LIKE '%propri%' OR lower(role) LIKE '%usufr%')"; }
            $pdo->exec('INSERT OR IGNORE INTO temp.tc_fz_proprietaire(id) SELECT * FROM (' . implode(' UNION ', $u) . ') WHERE 1');
        }
        if ($on('noble')) {
            tc_fam_fill($pdo, 'noble', $pick(static fn($j) => (bool) array_intersect(['noble', 'ecuyer', 'seigneur'], $j[0])));
            $pdo->exec("INSERT OR IGNORE INTO temp.tc_fz_noble(id) SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='NOBI' AND e.person_id IS NOT NULL");
        }
        if ($on('clerge')) {
            tc_fam_fill($pdo, 'clerge', $pick(static fn($j) => in_array('clerge', $j[1], true)));
            $pdo->exec("INSERT OR IGNORE INTO temp.tc_fz_clerge(id) SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='ORDN' AND e.person_id IS NOT NULL");
        }
        if ($on('elu')) {
            tc_fam_fill($pdo, 'elu', $pick(static fn($j) => $j[2] || (bool) array_intersect(['maire', 'syndic'], $j[0])));
            if (tc_has_table($pdo, 'person_profiles')) { $pdo->exec("INSERT OR IGNORE INTO temp.tc_fz_elu(id) SELECT person_id FROM person_profiles WHERE profile_key IN ('politic','elu_local')"); }
        }
    }
    if ($on('registre') && tc_has_table($pdo, 'archive_cotes')) {
        $pdo->exec('CREATE TEMP TABLE IF NOT EXISTS tc_fz_regk (k TEXT PRIMARY KEY) WITHOUT ROWID'); $pdo->exec('DELETE FROM temp.tc_fz_regk');
        tc_temp($pdo, 'tc_fz_regsrc');
        $s = $pdo->prepare('SELECT cote, cote_key, aliases, source_id FROM archive_cotes WHERE doc_type=?'); $s->execute([$f['registre']]);
        $ik = $pdo->prepare('INSERT OR IGNORE INTO temp.tc_fz_regk(k) VALUES(?)'); $is = $pdo->prepare('INSERT OR IGNORE INTO temp.tc_fz_regsrc(id) VALUES(?)');
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            foreach (array_merge([(string) $r['cote_key'], tc_fam_cote_key((string) $r['cote'])], array_map(static fn($a) => tc_fam_cote_key(is_scalar($a) ? (string) $a : ''), (array) (json_decode((string) $r['aliases'], true) ?: []))) as $k) { if ($k !== '') { $ik->execute([$k]); } }
            if ((int) $r['source_id'] > 0) { $is->execute([(int) $r['source_id']]); }
        }
        $pdo->sqliteCreateFunction('tc_cotekey', static fn($v): string => tc_fam_cote_key($v === null ? '' : (string) $v), 1, defined('PDO::SQLITE_DETERMINISTIC') ? PDO::SQLITE_DETERMINISTIC : 0);
        if (tc_has_col($pdo, 'sources', 'archive_cote')) { $pdo->exec("INSERT OR IGNORE INTO temp.tc_fz_regsrc(id) SELECT id FROM sources WHERE trim(COALESCE(archive_cote,''))<>'' AND tc_cotekey(archive_cote) IN (SELECT k FROM temp.tc_fz_regk)"); }
    }
}

/** les filtres SQL des critères de ce lot, pour chaque sorte de résultats (appelé par tc_kinds) ; une sorte sans le critère est laissée de côté */
function tc_fam_filters(PDO $pdo, array $o, string $kk): array
{
    $f = $o['f'] ?? []; $mine = array_intersect(array_keys($f), array_merge(TC_FAM_FLAGS, array_keys(TC_FAM_ENUM), TC_FAM_TEXT, ['zone', 'altitude']));
    if (!$mine) { return []; }
    $set = static fn(string $n) => "(SELECT id FROM temp.tc_fz_{$n})";
    $lieude = function_exists('tc_lieude_sql') ? tc_lieude_sql($o) : '';
    $hasMP = tc_has_col($pdo, 'media', 'place_id');
    $placeSets = ['zone' => 'zone', 'altitude' => 'alt', 'communedisparue' => 'gone'];
    $fl = static fn(string $col, string $k) => fold_like_sql("COALESCE($col,'')", ":xf{$k}_r", ":xf{$k}_f", ":xf{$k}_l");
    $marge = static function (string $col): string { $c = []; foreach (array_keys(tc_fam_margin_titles()) as $i) { $c[] = "COALESCE($col,'') LIKE :xfmg{$i}"; } return '(' . implode(' OR ', $c) . ')'; };
    $actPeople = static fn(string $cond) => "SELECT CAST(json_extract(j.value, '$.person_id') AS INTEGER) FROM act_transcriptions a, json_each(CASE WHEN json_valid(a.data_json) THEN a.data_json ELSE '{}' END, '$.people') j WHERE $cond";
    $hasAct = tc_has_table($pdo, 'act_transcriptions');
    $out = [];
    switch ($kk) {
        case 'person':
            foreach ($placeSets as $k => $n) { $out['x_' . $k] = 'p.id IN (' . tc_people_with_event_sql('e.place_id IN ' . $set($n) . $lieude) . ')'; }
            foreach (['veuf', 'naturel', 'placement', 'jumeau', 'mariagecousins', 'recompose', 'implexe', 'contradiction', 'famillemetier', 'chgmetier', 'metierdisparu', 'proprietaire', 'noble', 'clerge', 'elu'] as $k) { $out['x_' . $k] = 'p.id IN ' . $set($k); }
            $out['x_rang'] = 'p.id IN ' . $set('rang');
            // 📜 type d'acte : dans une transcription de cette sorte, ou un événement sourcé de cette sorte
            $tags = TC_FAM_ACT_TAGS[$f['acte'] ?? ''] ?? '';
            $u = [];
            if ($hasAct) { $u[] = $actPeople('a.kind = :xfacte'); }
            if ($tags !== '') { $u[] = tc_people_with_event_sql("e.event_type_id IN (SELECT id FROM event_types WHERE gedcom_tag IN ($tags)) AND e.id IN (SELECT entity_id FROM source_links WHERE entity_type='event')"); }
            if (($f['acte'] ?? '') === 'notoriete') { $u[] = tc_people_with_event_sql("e.event_type_id IN (SELECT id FROM event_types WHERE slug='acte-notoriete')"); }
            if ($u) { $out['x_acte'] = 'p.id IN (' . implode(' UNION ', $u) . ')'; }
            if (tc_has_table($pdo, 'archive_cotes')) {
                $rs = '(SELECT id FROM temp.tc_fz_regsrc)';
                $out['x_registre'] = "p.id IN (SELECT sl.entity_id FROM source_links sl WHERE sl.entity_type='person' AND sl.source_record_id IN $rs UNION "
                    . tc_people_with_event_sql("e.id IN (SELECT sl.entity_id FROM source_links sl WHERE sl.entity_type='event' AND sl.source_record_id IN $rs)") . ')';
            }
            // 🕊 cité comme… : témoins des actes (le rôle est dans la note du lien, comme Diagrammes → témoins), parrains notés dans les relations
            $w = tc_has_table($pdo, 'event_witnesses'); $rel = tc_has_table($pdo, 'person_relations'); $wn = "lower(COALESCE(w.note,''))";
            $cond = ['parrain' => "($wn LIKE '%parrain%' OR $wn LIKE '%marraine%')", 'temoin' => "(trim($wn)='' OR $wn LIKE '%témoin%' OR $wn LIKE '%temoin%')", 'declarant' => "($wn LIKE '%clarant%')", 'tout' => '1'][$f['cite'] ?? ''] ?? '';
            if ($cond !== '' && ($w || $rel)) {
                $u = [];
                if ($w) { $u[] = "SELECT w.person_id FROM event_witnesses w WHERE w.person_id IS NOT NULL AND $cond"; }
                if ($rel && in_array($f['cite'], ['parrain', 'tout'], true)) { $u[] = "SELECT other_id FROM person_relations WHERE rel_type='parrain' AND other_id IS NOT NULL UNION SELECT person_id FROM person_relations WHERE rel_type='filleul'"; }
                $out['x_cite'] = 'p.id IN (' . implode(' UNION ', $u) . ')';
            }
            if (tc_has_table($pdo, 'proof_cases')) { $out['x_preuve'] = "p.id IN (SELECT person_id FROM proof_cases WHERE COALESCE(deleted_at,'')='' AND certainty=:xfpreuve UNION SELECT related_id FROM proof_cases WHERE COALESCE(deleted_at,'')='' AND certainty=:xfpreuve AND related_id IS NOT NULL)"; }
            // ✍️ signé : les époux d'un mariage (events.signed1/2), les témoins (event_witnesses.signed), un acte d'une personne seule (signed1)
            if (tc_has_col($pdo, 'events', 'signed1')) {
                $v = ($f['signe'] ?? '') === 'non' ? "'0'" : "'1'";
                $out['x_signe'] = "p.id IN (SELECT f.partner1_id FROM events e JOIN families f ON f.id=e.family_id WHERE CAST(e.signed1 AS TEXT)=$v UNION SELECT f.partner2_id FROM events e JOIN families f ON f.id=e.family_id WHERE CAST(e.signed2 AS TEXT)=$v
                    UNION SELECT person_id FROM events WHERE person_id IS NOT NULL AND CAST(signed1 AS TEXT)=$v" . (tc_has_col($pdo, 'event_witnesses', 'signed') ? " UNION SELECT person_id FROM event_witnesses WHERE CAST(signed AS TEXT)=$v" : '') . ')';
            }
            $u = [];
            if ($hasAct) { $u[] = $actPeople($marge('a.body')); }
            $u[] = "SELECT ml.entity_id FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type='person' AND " . $marge('m.transcription');
            $u[] = tc_people_with_event_sql('e.id IN (SELECT ml.entity_id FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type=\'event\' AND ' . $marge('m.transcription') . ')');
            $out['x_marge'] = 'p.id IN (' . implode(' UNION ', $u) . ')';
            if (tc_has_table($pdo, 'record_languages')) { $out['x_langue'] = 'p.id IN (' . tc_people_with_event_sql("e.id IN (SELECT rl.entity_id FROM record_languages rl WHERE rl.entity_type='event' AND " . $fl('rl.language', 'langue') . ')') . ')'; }
            // 🎓 lire, diplôme : le degré d'instruction de la fiche matricule (0 : ni lire ni écrire ; 1 : lire ; 2 : lire et écrire ; 3 : primaire ; 4 : brevet ; 5 : bachelier, licencié)
            $deg = tc_has_col($pdo, 'persons', 'military_data') ? "substr(trim(CAST(CASE WHEN json_valid(p.military_data) THEN json_extract(p.military_data, '$.degre_instruction_gen') END AS TEXT)), 1, 1)" : "''";
            $out['x_saitlire'] = "$deg IN ('1','2','3','4','5')";
            $dv = tc_fold_key((string) ($f['diplome'] ?? ''));
            $grad = "p.id IN (SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='GRAD' AND e.person_id IS NOT NULL" . (in_array($dv, ['oui', '*', 'tout'], true) ? '' : ' AND ' . $fl("e.title||' '||e.description", 'diplome')) . ')';
            $degSql = in_array($dv, ['oui', '*', 'tout'], true) ? "$deg IN ('4','5')" : (str_starts_with($dv, 'brevet') ? "$deg='4'" : (preg_match('/^(bac|bachel|licen)/', $dv) ? "$deg='5'" : ''));
            $out['x_diplome'] = '(' . $grad . ($degSql !== '' ? " OR $degSql" : '') . ')';
            return array_intersect_key($out, array_flip(array_map(static fn($k) => 'x_' . $k, $mine)));
        case 'place':
            foreach ($placeSets as $k => $n) { $out['x_' . $k] = 'pl.id IN ' . $set($n); }
            break;
        case 'media':
            foreach ($placeSets as $k => $n) { $out['x_' . $k] = '(' . ($hasMP ? 'm.place_id IN ' . $set($n) . ' OR ' : '') . "m.id IN (SELECT ml.media_id FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE e.place_id IN " . $set($n) . '))'; }
            if ($hasAct) { $out['x_acte'] = 'm.id IN (SELECT media_id FROM act_transcriptions WHERE media_id IS NOT NULL AND kind = :xfacte)'; }
            if (tc_has_table($pdo, 'archive_cotes') && tc_has_col($pdo, 'media', 'document_reference')) { $out['x_registre'] = "trim(COALESCE(m.document_reference,''))<>'' AND tc_cotekey(m.document_reference) IN (SELECT k FROM temp.tc_fz_regk)"; }
            $out['x_marge'] = '(' . $marge('m.transcription') . ($hasAct ? ' OR m.id IN (SELECT media_id FROM act_transcriptions a WHERE a.media_id IS NOT NULL AND ' . $marge('a.body') . ')' : '') . ')';
            if (tc_has_table($pdo, 'record_languages')) { $out['x_langue'] = "m.id IN (SELECT rl.entity_id FROM record_languages rl WHERE rl.entity_type='media' AND " . $fl('rl.language', 'langue') . ')'; }
            break;
        case 'source':
            foreach ($placeSets as $k => $n) { $out['x_' . $k] = "s.id IN (SELECT sl.source_record_id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE e.place_id IN " . $set($n) . ')'; }
            if (($tags = TC_FAM_ACT_TAGS[$f['acte'] ?? ''] ?? '') !== '') { $out['x_acte'] = "s.id IN (SELECT sl.source_record_id FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE e.event_type_id IN (SELECT id FROM event_types WHERE gedcom_tag IN ($tags)))"; }
            if (tc_has_table($pdo, 'archive_cotes')) { $out['x_registre'] = 's.id IN (SELECT id FROM temp.tc_fz_regsrc)'; }
            $out['x_marge'] = $marge('s.text');
            if (tc_has_table($pdo, 'record_languages')) { $out['x_langue'] = "s.id IN (SELECT sl.source_record_id FROM source_links sl WHERE sl.entity_type='event' AND sl.entity_id IN (SELECT rl.entity_id FROM record_languages rl WHERE rl.entity_type='event' AND " . $fl('rl.language', 'langue') . '))'; }
            break;
        case 'act':
            $out['x_acte'] = 'a.kind = :xfacte';
            if (tc_has_table($pdo, 'archive_cotes')) { $out['x_registre'] = "trim(COALESCE(a.source,''))<>'' AND tc_cotekey(a.source) IN (SELECT k FROM temp.tc_fz_regk)"; }
            $out['x_marge'] = $marge('a.body');
            break;
    }
    return array_intersect_key($out, array_flip(array_map(static fn($k) => 'x_' . $k, $mine)));
}
