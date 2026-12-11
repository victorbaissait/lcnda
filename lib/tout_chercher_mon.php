<?php
declare(strict_types=1);

/*
 * 🔎 Tout chercher : « ＋ Créer mon critère » (lot « mon », inclus par lib/tout_chercher.php ; la page : assets/js/app-tout-chercher-mon.js).
 *
 *  Un critère à moi = un nom, une icône et ce qu'il veut dire : des groupes « OU », chacun un morceau de barre (« métier:cultivateur mariages:2+ »)
 *  où TOUS les termes de la barre servent (ceux des autres lots aussi : rien n'est écrit en dur ici, chaque groupe est cherché par
 *  tc_search_data lui-même, en « numéros seulement »).
 *  Dans la barre :  mon:fermiers-remaries        → ce qui répond à l'un de ses groupes (et tout le reste de la barre)
 *                   pas-mon:fermiers-remaries    → ce qui n'y répond pas
 *                   mon:"artisans=meunier;Treignac" → un critère « à trous » : chaque « clé:? » de sa définition reçoit une valeur, dans l'ordre
 *                                                  (une case laissée vide : la condition n'est pas posée)
 *  Un critère peut en utiliser un autre (mon: dans sa définition), jusqu'à TCM_DEPTH niveaux ; une boucle ne trouve rien.
 *  Les définitions : envoyées par la page (o.f.mondefs, celles de genealogie-tout-chercher-criteres) ; sinon (Listes, Carte, Graphiques,
 *  Panier : le critère commun « 🔎 Tout chercher », lib/my_lists.php) la copie de ce réglage gardée dans la base (app_settings).
 *  Une sorte de résultats où l'un des groupes ne s'applique pas est laissée de côté (et c'est dit), comme pour tout critère.
 *  Consultation (kiosque) : chaque groupe est cherché avec les mêmes règles (ni vivants, ni confidentiels).
 *  Rien de ce qui est tapé n'entre dans le SQL : les numéros trouvés vont dans des tables temporaires.
 */

const TCM_DEPTH = 4;        // un critère dans un critère dans un critère…
const TCM_GROUPS = 12;      // groupes « OU » au plus
const TCM_DEFS = 300;       // critères au plus
const TCM_SETTING = 'genealogie-tout-chercher-criteres';

/** les clés de la barre (repliées) → la clé */
function tcm_bar_keys(): array
{
    return ['mon' => 'mon', 'mes' => 'mon', 'mien' => 'mon', 'pas-mon' => 'pasmon', 'pasmon' => 'pasmon', 'sauf-mon' => 'pasmon'];
}

/** « Mes fermiers remariés » → « mes-fermiers-remaries » */
function tcm_slug(string $s): string
{
    $s = preg_replace('/[^a-z0-9]+/', '-', tc_fold_key($s)) ?? '';
    return trim(substr($s, 0, 48), '-');
}

/** la valeur de « mon: » : « slug » ou « slug=valeur;valeur » (les trous), nettoyée ; '' si illisible */
function tcm_ref(string $v): string
{
    $v = trim($v);
    $at = strpos($v, '=');
    $slug = tcm_slug($at === false ? $v : substr($v, 0, $at));
    if ($slug === '') { return ''; }
    if ($at === false) { return $slug; }
    $fill = mb_substr(trim((string) preg_replace('/[\x00-\x1f\x7f"]/u', '', substr($v, $at + 1))), 0, 160);
    return $fill === '' ? $slug : $slug . '=' . $fill;
}

/** une définition reçue (page ou réglage), nettoyée : {slug, name, icon, groups: [barre…]} */
function tcm_clean_def($d): ?array
{
    if (!is_array($d)) { return null; }
    $slug = tcm_slug((string) (is_scalar($d['slug'] ?? null) ? $d['slug'] : ''));
    if ($slug === '') { return null; }
    $groups = [];
    foreach (is_array($d['groups'] ?? null) ? array_slice($d['groups'], 0, TCM_GROUPS) : [] as $g) {
        if (!is_scalar($g)) { continue; }
        $g = trim((string) preg_replace('/[\x00-\x1f\x7f]/u', ' ', (string) $g));
        if ($g !== '') { $groups[] = mb_substr($g, 0, 600); }
    }
    return ['slug' => $slug, 'name' => mb_substr(trim((string) (is_scalar($d['name'] ?? null) ? $d['name'] : $slug)), 0, 80) ?: $slug,
        'icon' => mb_substr(trim((string) (is_scalar($d['icon'] ?? null) ? $d['icon'] : '')), 0, 8), 'groups' => $groups];
}

/** une liste de définitions (un tableau, ou {items: […]}) → slug → définition */
function tcm_clean_defs($list): array
{
    if (is_array($list) && isset($list['items']) && is_array($list['items'])) { $list = $list['items']; }
    $out = [];
    foreach (is_array($list) ? array_slice(array_values($list), 0, TCM_DEFS) : [] as $d) { if (($c = tcm_clean_def($d)) !== null) { $out[$c['slug']] = $c; } }
    return $out;
}

/** les définitions envoyées par la page avec la recherche (o.f.mondefs) */
function tcm_page_defs(?array $set = null): array
{
    static $defs = [];
    if ($set !== null) { $defs = $set; }
    return $defs;
}

/** toutes les définitions : la copie du réglage dans la base, puis celles de la page (plus fraîches) */
function tcm_defs(): array
{
    static $stored = null;
    if ($stored === null) {
        $stored = [];
        try {
            $s = db()->prepare('SELECT value FROM app_settings WHERE key=?');
            $s->execute([TCM_SETTING]);
            $v = $s->fetchColumn();
            if (is_string($v) && $v !== '') { $stored = tcm_clean_defs(json_decode($v, true)); }
        } catch (Throwable $_) { $stored = []; }
    }
    return tcm_page_defs() + $stored;
}

/** un « clé:valeur » de la barre → $o['f'] ; true : c'était l'un des miens */
function tcm_apply_field(array &$o, string $k, string $v, string $fv): bool
{
    if ($k !== 'mon' && $k !== 'pasmon') { return false; }
    if (($r = tcm_ref($v)) !== '') { $o['f'][$k] = array_values(array_unique(array_merge(is_array($o['f'][$k] ?? null) ? $o['f'][$k] : [], [$r]))); }
    return true;
}

/** les miens, nettoyés (ajoutés à tc_clean_f) ; « mondefs » : les définitions envoyées par la page (jamais un critère à elles seules) */
function tcm_clean_f(array $f): array
{
    if (isset($f['mondefs']) && is_array($f['mondefs'])) { tcm_page_defs(tcm_clean_defs($f['mondefs'])); }
    $out = [];
    foreach (['mon', 'pasmon'] as $k) {
        if (!is_array($f[$k] ?? null)) { continue; }
        $l = [];
        foreach (array_slice($f[$k], 0, 20) as $x) { if (is_string($x) && ($r = tcm_ref($x)) !== '') { $l[] = $r; } }
        if ($l) { $out[$k] = array_values(array_unique($l)); }
    }
    return $out;
}

/** « 🌾 Mes fermiers remariés (meunier) » */
function tcm_name(string $ref): string
{
    [$slug, $fill] = array_pad(explode('=', $ref, 2), 2, '');
    $d = tcm_defs()[$slug] ?? null;
    if (!$d) { return tc_t('« {x} » (critère introuvable)', ['x' => $slug]); }
    return trim($d['icon'] . ' ' . $d['name']) . ($fill !== '' ? ' (' . str_replace(';', ', ', $fill) . ')' : '');
}

/** les mots de l'étiquette ; null : pas l'un des miens */
function tcm_f_label(string $k, $v): ?string
{
    if ($k !== 'mon' && $k !== 'pasmon') { return null; }
    $names = implode(', ', array_map('tcm_name', is_array($v) ? $v : []));
    return $k === 'mon' ? tc_t('mon critère : {x}', ['x' => $names]) : tc_t('sauf mon critère : {x}', ['x' => $names]);
}

/** une définition et ses trous remplis → les morceaux de barre (« clé:? » reçoit la valeur suivante ; sans valeur, la condition tombe) */
function tcm_groups(array $def, string $fill): array
{
    $vals = $fill === '' ? [] : array_map('trim', explode(';', $fill));
    $out = [];
    foreach ($def['groups'] as $g) {
        $i = 0;
        $g = preg_replace_callback('/(?<![^\s(])([\p{L}][\p{L}\-]*):\?(?=$|[\s)])/u', static function ($m) use ($vals, &$i) {
            $v = $vals[$i++] ?? '';
            return $v === '' ? ' ' : $m[1] . ':"' . str_replace('"', '', $v) . '"';
        }, $g) ?? $g;
        $g = trim((string) preg_replace('/\s+/u', ' ', $g));
        if ($g !== '') { $out[] = $g; }
    }
    return $out;
}

/**
 * Ce qui répond à un critère à moi : sorte → [numéros] (une sorte absente : un groupe au moins ne s'y applique pas) ;
 * ['*' => []] : rien (critère introuvable, boucle, définition vide).
 */
function tcm_ids(PDO $pdo, string $ref, array $o): array
{
    static $depth = 0, $memo = [], $stack = [];
    [$slug, $fill] = array_pad(explode('=', $ref, 2), 2, '');
    $def = tcm_defs()[$slug] ?? null;
    if (!$def || $depth >= TCM_DEPTH || in_array($slug, $stack, true)) { return ['*' => []]; }
    $groups = tcm_groups($def, $fill);
    if (!$groups) { return ['*' => []]; }
    $parts = array_values(array_diff($o['parts'], ['sheets', 'data'])) ?: ['persons'];
    $key = md5(json_encode([$ref, $def, $parts, $o['accents'], $o['phon'], $o['word'], $o['casse'] ?? false, tc_kiosk()]));
    if (isset($memo[$key])) { return $memo[$key]; }
    $opts = json_encode(['parts' => $parts, 'accents' => $o['accents'] ? 1 : 0, 'phon' => $o['phon'] ? 1 : 0, 'word' => $o['word'] ? 1 : 0, 'casse' => !empty($o['casse']) ? 1 : 0]);
    $out = [];
    $depth++; $stack[] = $slug;
    try {
        foreach ($groups as $gq) {
            $r = tc_search_data($pdo, ['q' => $gq . ' max:500', 'o' => $opts, '_ids' => 1]); // (max : seulement pour la taille des documents, lue dans les fichiers)
            if (($r['ok'] ?? false) !== true) { continue; }
            foreach ($r['ids'] ?? [] as $kk => $ids) { $out[$kk] = array_merge($out[$kk] ?? [], $ids); }
        }
    } finally { $depth--; array_pop($stack); }
    foreach ($out as $kk => $ids) { $out[$kk] = array_values(array_unique($ids)); }
    if (count($memo) > 40) { $memo = []; }
    return $memo[$key] = $out;
}

/** les ensembles de mes critères, calculés AVANT les tables temporaires de la recherche (chaque groupe est une recherche à lui) */
function tcm_prepare(PDO $pdo, array $o): void
{
    $st = ['mon' => null, 'pasmon' => null];
    foreach (['mon', 'pasmon'] as $k) {
        $refs = $o['f'][$k] ?? [];
        if (!$refs) { continue; }
        $sets = array_map(static fn($r) => tcm_ids($pdo, $r, $o), $refs);
        $nothing = array_filter($sets, static fn($s) => isset($s['*']));
        if ($nothing && $k === 'mon') { $st[$k] = ['*' => []]; continue; } // un critère introuvable (ou une boucle) : rien ne répond
        $sets = array_values(array_filter($sets, static fn($s) => !isset($s['*']))); // « sauf » un critère introuvable : rien n'est retiré
        if (!$sets) { $st[$k] = ['*' => []]; continue; }
        $kinds = array_keys($sets[0]); // les sortes où TOUS les critères s'appliquent
        foreach ($sets as $s) { $kinds = array_values(array_intersect($kinds, array_keys($s))); }
        $by = [];
        foreach ($kinds as $kk) {
            $acc = null;
            foreach ($sets as $s) { $acc = $acc === null ? $s[$kk] : ($k === 'mon' ? array_values(array_intersect($acc, $s[$kk])) : array_merge($acc, $s[$kk])); }
            $by[$kk] = array_values(array_unique($acc ?? []));
        }
        $st[$k] = $by;
    }
    tcm_state($st);
}

function tcm_state(?array $set = null): array
{
    static $st = ['mon' => null, 'pasmon' => null];
    if ($set !== null) { $st = $set; }
    return $st;
}

/** les filtres de chaque sorte (une sorte que l'un de mes critères ne vise pas n'en a pas : elle est laissée de côté) */
function tcm_kinds(PDO $pdo, array $o, array &$kinds): void
{
    $st = tcm_state();
    foreach (['mon' => 'IN', 'pasmon' => 'NOT IN'] as $k => $op) {
        if (empty($o['f'][$k]) || $st[$k] === null) { continue; }
        $all = $st[$k]['*'] ?? null; // un critère introuvable : rien, partout
        foreach ($kinds as $kk => &$kind) {
            $ids = $all ?? ($st[$k][$kk] ?? null);
            if ($ids === null || !preg_match('/^[a-z_]+$/', (string) $kk)) { continue; }
            $t = 'tcm_' . $k . '_' . $kk;
            tc_temp_fill($pdo, $t, $ids);
            $kind['f']['x_' . $k] = "{$kind['id']} {$op} (SELECT id FROM temp.{$t})";
        }
        unset($kind);
    }
}

/** les personnes qui répondent à un texte de barre (« mon:fermiers », « métier:meunier avec:veuf »…) : pour le critère commun « 🔎 Tout chercher » */
function tcm_person_ids(PDO $pdo, string $q): array
{
    $q = trim(mb_substr($q, 0, 600));
    if ($q === '') { return []; }
    $r = tc_search_data($pdo, ['q' => $q, 'o' => json_encode(['parts' => ['persons']]), '_ids' => 1]);
    return array_values(array_map('intval', ($r['ok'] ?? false) === true ? ($r['ids']['person'] ?? []) : []));
}
