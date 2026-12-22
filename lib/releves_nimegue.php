<?php
declare(strict_types=1);

/*
 * 📤 Rendre ses relevés au cercle au format Nimègue v3 (maquette docs/design/ce-qui-manque.html, « Garder et transmettre »).
 * L'import existe (lib/imports_plus.php, assets/js/app-imports-plus-core.js : LAYOUT = les colonnes officielles par sorte d'acte) ;
 * ici, le chemin inverse : un dépouillement → ses actes (même forme que ceux de l'import), puis le navigateur écrit le fichier
 * avec les mêmes colonnes (IM.actsToNimegue) : « NIMEGUEV3;… », sans ligne de titres, point-virgule, Windows-1252, fins de ligne
 * CRLF — ce que lit ExpoActes (et ce que relit notre import : l'aller-retour est essayé dans tests/test-manques-lieux.js).
 *
 *  - Les actes : les personnes relevées (archive_digest_people) groupées par acte (household_key) ; leur rôle vient de leur place
 *    (« Enfant », « Père », « Témoin 2 »… écrite par l'import ou à la main). Ce que la ligne ne garde pas (code INSEE, date
 *    républicaine, observations, sexe de l'enfant) est gardé à l'import dans releve_act_meta (créée à la première écriture,
 *    POST seulement ; un GET ne la crée jamais).
 *  - 🔒 Jamais une fiche confidentielle ni une personne vivante (ou peut-être vivante : relevée il y a moins de 100 ans) — mêmes
 *    règles que le ⤓ CSV pour un cercle (rcdp2_private, rcdp2_living) ; si c'est la personne principale de l'acte, tout l'acte
 *    reste de côté. Mode consultation / invité : pas d'export.
 * API : GET releves_nimegue&id=N → {acts, skipped: {living, private, acts}, name, kinds}.
 */

/** écriture seulement (POST : import des relevés) */
function rn_meta_table(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS releve_act_meta (id INTEGER PRIMARY KEY AUTOINCREMENT, archive_digest_id INTEGER NOT NULL, act_key TEXT NOT NULL DEFAULT \'\',
        data TEXT NOT NULL DEFAULT \'{}\', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(archive_digest_id, act_key),
        FOREIGN KEY(archive_digest_id) REFERENCES archive_digest_entries(id) ON DELETE CASCADE)');
}

/** appelé par releves_import (POST) pour chaque acte entré */
function rn_meta_put(PDO $pdo, int $digest, string $actKey, array $act): void
{
    try {
        rn_meta_table($pdo);
        $keep = array_intersect_key($act, array_flip(['type', 'date', 'drepub', 'commune', 'insee', 'dept', 'cote', 'no', 'libre', 'label', 'note']));
        $keep['people'] = array_map(static fn($p) => array_intersect_key($p, array_flip(['role', 'label', 'sex', 'born'])), $act['people'] ?? []);
        $pdo->prepare('INSERT OR REPLACE INTO releve_act_meta(archive_digest_id, act_key, data) VALUES(?,?,?)')->execute([$digest, $actKey, json_encode($keep, JSON_UNESCAPED_UNICODE)]);
    } catch (Throwable) { /* le relevé entre quand même ; seul l'export Nimègue sera moins complet */ }
}

function rn_fold(string $s): string { return trim(preg_replace('/[^a-z0-9]+/', ' ', gedcom_fold(str_replace(['’', "'"], ' ', $s))) ?? ''); }

/** la place écrite d'une personne relevée → son rôle (les mêmes que l'import) */
function rn_role(string $label): string
{
    $f = rn_fold($label);
    return match (true) {
        $f === '' => '',
        (bool) preg_match('/^ancien(ne)? conjoint/', $f) => 'ex',
        (bool) preg_match('/^pere (de l )?epoux|^pere du marie/', $f) => 'pere_epoux',
        (bool) preg_match('/^mere (de l )?epoux|^mere du marie/', $f) => 'mere_epoux',
        (bool) preg_match('/^pere (de l )?epouse|^pere de la mariee/', $f) => 'pere_epouse',
        (bool) preg_match('/^mere (de l )?epouse|^mere de la mariee/', $f) => 'mere_epouse',
        (bool) preg_match('/^pere\b/', $f) => 'pere',
        (bool) preg_match('/^mere\b/', $f) => 'mere',
        (bool) preg_match('/^(epoux|mari|marie|futur epoux)$/', $f) => 'epoux',
        (bool) preg_match('/^(epouse|mariee|femme|future epouse)$/', $f) => 'epouse',
        (bool) preg_match('/^parrain/', $f) => 'parrain',
        (bool) preg_match('/^marraine/', $f) => 'marraine',
        (bool) preg_match('/^temoin/', $f) => 'temoin',
        $f === 'autre partie' => 'conjointV',
        (bool) preg_match('/^(conjoint|veuf|veuve)/', $f) => 'conjoint',
        (bool) preg_match('/^(enfant|baptise|baptisee|ne|nee|nouveau ne|nouveau nee|defunt|defunte|decede|decedee|personne|sujet)$/', $f) => 'sujet',
        default => '',
    };
}

/** « Baptême du 12/03/1745 · Naves » (extra_info écrit par l'import) → [sorte N/M/D/V, date] */
function rn_from_extra(string $extra): array
{
    $type = ''; $date = '';
    if (preg_match('/^(Baptême|Naissance|Mariage|Décès|Sépulture)\b/u', $extra, $m)) { $type = match ($m[1]) { 'Mariage' => 'M', 'Décès', 'Sépulture' => 'D', default => 'N' }; }
    if (preg_match('/\bdu (.+?)(?: · |$)/u', $extra, $m)) { $date = trim($m[1]); }
    return [$type, $date];
}

function releves_nimegue(PDO $pdo, int $did): array
{
    require_once __DIR__ . '/recueil_depouillement.php';
    require_once __DIR__ . '/recueil_depouillement2.php';
    if (rcdp_kiosk()) { throw new LcndaBadInput('Mode consultation : pas d’export.'); }
    $d = rcdp2_digest($pdo, $did); $year = rcdp2_year($d);
    $rtype = (string) ($d['record_type'] ?? '');
    $dtype = match ($rtype) { 'naissance', 'bapteme' => 'N', 'mariage' => 'M', 'deces' => 'D', 'autre', 'table_decennale' => '', default => 'X' };
    $meta = [];
    if (db_table_exists($pdo, 'releve_act_meta')) {
        $s = $pdo->prepare('SELECT act_key, data FROM releve_act_meta WHERE archive_digest_id=?'); $s->execute([$did]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $j = json_decode((string) $r['data'], true); if (is_array($j)) { $meta[(string) $r['act_key']] = $j; } }
        $s->closeCursor();
    }
    // les personnes, groupées par acte (dans l'ordre où elles ont été relevées)
    $groups = [];
    foreach (rcdp2_people($pdo, $did) as $x) {
        $key = trim((string) $x['household_key']);
        $key = $key !== '' ? 'k:' . $key : 'p:' . trim((string) $x['page_number']) . ':' . (int) $x['id'];
        $groups[$key][] = $x;
    }
    if ($dtype === 'X' && !$meta) { throw new LcndaBadInput('Le format Nimègue ne connaît que les baptêmes, mariages, sépultures et actes divers : ce dépouillement est un « ' . (archive_digest_record_types()[$rtype] ?? $rtype) . ' ».'); }
    $acts = []; $skipped = ['living' => 0, 'private' => 0, 'acts' => 0];
    $city = trim((string) ($d['city_name'] ?? '')) ?: trim((string) ($d['city_alias'] ?? ''));
    foreach ($groups as $gk => $rows) {
        $key = str_starts_with($gk, 'k:') ? substr($gk, 2) : '';
        $m = $meta[$key] ?? null;
        [$xt, $xd] = rn_from_extra((string) ($rows[0]['extra_info'] ?? ''));
        $type = (string) ($m['type'] ?? '') ?: ($xt ?: ($dtype !== '' && $dtype !== 'X' ? $dtype : 'V'));
        $people = []; $hideAct = false; $hidden = 0; $hiddenKinds = [];
        $metaPeople = is_array($m['people'] ?? null) ? $m['people'] : [];
        foreach ($rows as $i => $x) {
            $label = trim((string) $x['household_position']);
            $role = rn_role($label);
            if ($role === 'sujet' && $type === 'M') { $role = 'epoux'; }
            if ($role === '') { $role = $i === 0 ? ($type === 'M' ? 'epoux' : ($type === 'V' ? 'sujet' : 'sujet')) : 'temoin'; }
            if (rcdp2_private($x)) { $hidden++; $hiddenKinds['private'] = ($hiddenKinds['private'] ?? 0) + 1; if (in_array($role, ['sujet', 'epoux', 'epouse'], true)) { $hideAct = true; } continue; }
            if (rcdp2_living($x, $year)) { $hidden++; $hiddenKinds['living'] = ($hiddenKinds['living'] ?? 0) + 1; if (in_array($role, ['sujet', 'epoux', 'epouse'], true)) { $hideAct = true; } continue; }
            $mp = null; foreach ($metaPeople as $q) { if (($q['label'] ?? '') === $label && ($q['role'] ?? '') === $role) { $mp = $q; break; } }
            $born = (string) ($mp['born'] ?? ''); if ($born === '' && preg_match('/· né\(e\) (.+)$/u', (string) $x['extra_info'], $bm)) { $born = trim($bm[1]); }
            $sex = (string) ($mp['sex'] ?? '');
            if ($sex === '') { $g = (string) ($x['p_gender'] ?? ''); $sex = in_array($g, ['male', 'female'], true) ? $g : (in_array($role, ['pere', 'pere_epoux', 'pere_epouse', 'epoux', 'parrain'], true) ? 'male' : (in_array($role, ['mere', 'mere_epoux', 'mere_epouse', 'epouse', 'marraine'], true) ? 'female' : '')); }
            $people[] = ['role' => $role, 'label' => $label, 'first' => (string) $x['first_name'], 'last' => (string) $x['last_name'], 'sex' => $sex, 'age' => (string) $x['age_text'],
                'born' => $born, 'origin' => (string) $x['birth_place'], 'job' => (string) $x['occupation'], 'note' => (string) $x['notes']];
        }
        foreach ($hiddenKinds as $k => $n) { $skipped[$k] += $n; }
        if ($hideAct || !$people) { if ($hideAct || $hidden) { $skipped['acts']++; } continue; }
        $no = (string) ($m['no'] ?? '');
        if ($no === '' && preg_match('/^Acte (\d+[a-z]?)$/u', $key, $nm)) { $no = $nm[1]; }
        $acts[] = ['type' => $type, 'date' => (string) ($m['date'] ?? '') ?: $xd, 'drepub' => (string) ($m['drepub'] ?? ''), 'commune' => (string) ($m['commune'] ?? '') ?: $city,
            'insee' => (string) ($m['insee'] ?? ''), 'dept' => (string) ($m['dept'] ?? '') ?: (string) ($d['department'] ?? ''), 'cote' => (string) ($m['cote'] ?? '') ?: trim((string) ($d['archive_reference'] ?? '')),
            'page' => trim((string) ($rows[0]['page_number'] ?? '')), 'no' => $no, 'libre' => (string) ($m['libre'] ?? ''), 'label' => (string) ($m['label'] ?? ''), 'note' => (string) ($m['note'] ?? ''), 'people' => $people];
    }
    $kinds = array_count_values(array_column($acts, 'type'));
    $name = trim('nimegue ' . $city . ' ' . (string) ($d['year_text'] ?? ''));
    return ['acts' => $acts, 'skipped' => $skipped, 'name' => $name, 'kinds' => $kinds];
}
