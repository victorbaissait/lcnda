<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * Relier les informations (structure n°11, lib/migrations.php) :
 *  - poser une question en français (« Quels ancêtres étaient boulangers à Lille avant 1850 ? ») → recherche ;
 *  - langues parlées (par une personne et sa descendance) et langues des actes / documents, avec carte ;
 *  - liens « @[Jean Dupont|12] » dans les notes et transcriptions, et rubrique « Cité dans » ;
 *  - citations de sources détaillées et référence rédigée toujours de la même façon ;
 *  - demandes d'entraide prêtes à copier (forum, Geneanet, Facebook).
 */

/* ─── 🔎 Question en français → recherche ────────────────────────────── */

const QUESTION_OCCUPATIONS = ['boulanger', 'meunier', 'tisserand', 'laboureur', 'cultivateur', 'agriculteur', 'journalier', 'manouvrier', 'forgeron', 'marechal', 'menuisier', 'charpentier', 'cordonnier', 'tailleur', 'notaire', 'cure', 'pretre', 'instituteur', 'marin', 'pecheur', 'mineur', 'soldat', 'militaire', 'gendarme', 'couturiere', 'couturier', 'domestique', 'servante', 'vigneron', 'berger', 'marchand', 'negociant', 'aubergiste', 'cabaretier', 'boucher', 'charcutier', 'charron', 'macon', 'sabotier', 'tonnelier', 'fileur', 'fileuse', 'dentelliere', 'brasseur', 'meuniere', 'epicier', 'medecin', 'chirurgien', 'sage-femme', 'nourrice', 'cheminot', 'ouvrier', 'employe', 'commercant', 'proprietaire', 'rentier', 'fermier', 'metayer', 'bucheron', 'charbonnier', 'serrurier', 'horloger', 'orfevre', 'peintre', 'potier', 'tanneur', 'cordier', 'bourrelier', 'tuilier', 'carrier', 'verrier', 'garde', 'facteur', 'douanier', 'maire', 'chapelier', 'drapier', 'mercier', 'teinturier', 'tisserande', 'blanchisseuse', 'lingere', 'repasseuse', 'cuisiniere', 'cuisinier', 'jardinier', 'vacher', 'charretier', 'voiturier', 'roulier', 'batelier', 'matelot', 'capitaine'];

/** Mot au singulier et au masculin (« boulangères » → « boulanger »), pour comparer les métiers. */
function q_base(string $word): string
{
    $w = fold_lower($word);
    $w = preg_replace('/(s|x)$/', '', $w);
    foreach (['ieres' => 'ier', 'iere' => 'ier', 'eres' => 'er', 'ere' => 'er', 'euse' => 'eur', 'trice' => 'teur', 'ienne' => 'ien', 'onne' => 'on'] as $from => $to) {
        if (str_ends_with($w, $from) && strlen($w) > strlen($from) + 2) { return substr($w, 0, -strlen($from)) . $to; }
    }
    return $w;
}

/**
 * Comprend les formules courantes : métier, lieu (à, dans le, en…), avant / après / entre / siècle, prénom, nom,
 * naissance / mariage / décès, « ancêtres », hommes / femmes, « né le même jour que moi ».
 * Renvoie les critères de recherche (comme une recherche enregistrée) et ce qui a été compris.
 */
function question_to_criteria(PDO $pdo, string $question, int $personId = 0, array $extra = []): array
{
    $q = trim(preg_replace('/\s+/u', ' ', $question));
    // « qui ne sont pas » n'est pas « né » (sans accent, les deux s'écrivent pareil)
    $t = ' ' . strtolower(ascii_fold((string) preg_replace('/(?<![\p{L}\p{M}])ne\s+(?=(?:se\s+|s[\'’]\s*)?(?:sont|est|[ée]taient|[ée]tait|furent|fut|soient|vivaient|vivait|habitaient|habitait|savaient|savait|savent|portaient|portait|figurent)(?![\p{L}\p{M}]))/iu', '', $q))) . ' ';
    $c = ['event' => 'any'];
    $understood = [];
    $used = [];
    $consumed = []; // les mots lus (garde-fou « Je n'ai pas tenu compte de : … », lib/question_plus.php)

    if (preg_match('/\b(meme jour|meme date|jour de naissance) que (moi|[a-z\x80-\xFF].*?)(\?|$)/', $t, $m)) {
        $who = trim($m[2]);
        $pid = 0;
        if ($who === 'moi') { $pid = (int) $pdo->query('SELECT id FROM persons ORDER BY is_start DESC, id LIMIT 1')->fetchColumn(); }
        else { $pid = question_find_person($pdo, $who); }
        if ($pid) {
            $c['same_birthday'] = $pid;
            $understood[] = i18n_t('né le même jour (jour et mois) que {name}', ['name' => question_person_name($pdo, $pid)]);
            return ['criteria' => saved_search_criteria($c) + ['same_birthday' => $pid], 'understood' => $understood];
        }
        $understood[] = i18n_t('personne de référence introuvable (« moi » = la personne de départ de l’arbre)');
    }
    // Mariage et enfants (« qui se sont mariées après l'âge de 20 ans », « ayant eu au moins deux enfants », « jamais mariées ») :
    // lib/question_famille.php ; ces mots sont retirés de la question, le reste se lit comme avant
    $fam = function_exists('qf_extract') ? qf_extract($q) : ['q' => $q, 'crit' => [], 'mention' => false, 'young' => false];
    if ($fam['crit'] || $fam['mention']) { $q = $fam['q']; $t = ' ' . strtolower(ascii_fold($q)) . ' '; }
    // Parenté d'une personne nommée : « Petrus Paul Mazaud a-t-il eu des enfants ? », « les petites-filles de Marie Dupont »
    $rel = question_relation($pdo, $q, $t, $personId);
    if ($rel && !empty($rel['ask'])) { return ['ask' => $rel, 'criteria' => null, 'understood' => [i18n_t('{what} de « {name} »', ['what' => qi_rel_many($rel['labels'][1]), 'name' => $rel['word']]), i18n_t('plusieurs fiches')]]; }
    if ($rel) {
        $c['relation'] = $rel['relation']; $c['relation_of'] = $rel['person'];
        if ($rel['gender']) { $c['gender'] = $rel['gender']; }
        $understood[] = $rel['label'];
        if (!empty($rel['loose'])) { $understood[] = i18n_t('« {a} » compris comme {b}', ['a' => $rel['loose'], 'b' => $rel['name']]); }
        $q = $rel['rest']; $t = ' ' . strtolower(ascii_fold($q)) . ' ';
    }
    if (!$rel && preg_match('/\b(ancetres|aieux|aieules|ascendants|ancetre)\b/', $t)) { $c['ancestors'] = 1; $understood[] = i18n_t('parmi les ancêtres de la personne de départ'); }
    if ($rel) { /* le sexe vient du mot de parenté (« fils », « petites-filles ») */ }
    elseif (preg_match('/\b(femmes|filles|aieules|epouses|meres)\b/', $t)) { $c['gender'] = 'female'; $understood[] = i18n_t('femmes'); }
    elseif (preg_match('/\b(hommes|garcons|peres|fils)\b/', $t)) { $c['gender'] = 'male'; $understood[] = i18n_t('hommes'); }
    // vivants : notés vivants, ou probablement vivants (nés il y a moins de 100 ans, sans décès connu : la règle de l'export)
    if (preg_match('/\b(encore en vie|vivants|vivantes)\b/', $t)) { $c['probably_living'] = 1; $understood[] = function_exists('qp_labels') ? i18n_t('vivants ou probablement vivants') : 'vivants'; }

    // « qui s'appelle Marie-Thérèse », « prénommés Gaston » : le prénom, mis de côté (« Marie » n'est pas « mariée »)
    $calledName = '';
    if (preg_match('/(?:pr[ée]nomm[ée]e?s?|s[\'’]\s*appel(?:le|lent|ait|aient)|nomm[ée]e?s?)\s+(\p{L}[\p{L}\p{M}]*(?:-\p{L}[\p{L}\p{M}]*)*)/iu', $q, $m)) {
        $calledName = $m[1];
        // « ceux qui s'appellent Durand » : personne n'a ce prénom et c'est un nom de famille de la base : le nom (lu plus bas)
        if (function_exists('qp_last_names') && isset(qp_last_names($pdo)[qp_key($calledName)]) && !question_first_name_ids($pdo, $calledName, true)) { $calledName = ''; }
        else { $t = str_replace(' ' . strtolower(ascii_fold($calledName)) . ' ', '  ', $t); }
    }
    $events = ['birth' => '/\b(nee?s?|naissances?|naquit|naquirent|venus? au monde)\b/', 'CHR' => '/\b(baptise(e|s|es)?|baptemes?)\b/', 'MARR' => '/\b(marie(e|s|es)?|mariages?|epouse|ont epouse|se sont maries)\b/',
        'BURI' => '/\b(inhume(e|s|es)?|enterre(e|s|es)?|inhumations?)\b/', 'death' => '/\b(morte?s?|decede(e|s|es)?|deces|meurent|mourut|moururent)\b/', 'RESI' => '/\b(habitai(en)?t|vivai(en)?t|residai(en)?t|domicilie(e|s|es)?|demeurai(en)?t)\b/'];
    $eventChip = null;
    foreach ($events as $key => $re) { if (preg_match($re, $t)) { $c['event'] = $key; $eventChip = count($understood); $understood[] = i18n_t(['birth' => 'naissance ou baptême', 'CHR' => 'baptême', 'MARR' => 'mariage', 'BURI' => 'inhumation', 'death' => 'décès ou inhumation', 'RESI' => 'résidence'][$key]); break; } }
    // « mariées » dit sans autre événement : le lieu et les années sont ceux du mariage (comme avant) ; avec « nées… » : il faut un mariage, en plus
    $famC = $fam['crit'];
    if ($fam['mention'] && ($famC['married'] ?? '') !== 'no') {
        if ($c['event'] === 'any') {
            $c['event'] = 'MARR';
            if (!isset($famC['marr_age_min']) && !isset($famC['marr_age_max']) && !isset($famC['marriages_min'])) { $understood[] = ($c['gender'] ?? '') === 'female' ? i18n_t('mariées') : i18n_t('mariés'); }
        } elseif ($c['event'] !== 'MARR') { $famC['married'] = 'yes'; }
    }

    // Années et siècles
    $roman = ['xii' => 12, 'xiii' => 13, 'xiv' => 14, 'xv' => 15, 'xvi' => 16, 'xvii' => 17, 'xviii' => 18, 'xix' => 19, 'xx' => 20, 'xxi' => 21];
    $years = []; // [place dans « J'ai compris », sorte, valeurs] : pour écrire « nées avant 1800 » d'un seul morceau
    if (preg_match('/\bentre (\d{4}) et (\d{4})\b/', $t, $m)) { $c['year_from'] = (int) $m[1]; $c['year_to'] = (int) $m[2]; $years[] = [count($understood), 'between', [$m[1], $m[2]]]; $understood[] = i18n_t('entre {a} et {b}', ['a' => $m[1], 'b' => $m[2]]); }
    else {
        if (preg_match('/\bavant (?:l\'an )?(\d{4})\b/', $t, $m)) { $c['year_to'] = (int) $m[1] - 1; $years[] = [count($understood), 'before', [$m[1]]]; $understood[] = i18n_t('avant {y}', ['y' => $m[1]]); }
        if (preg_match('/\b(?:apres|depuis) (?:l\'an )?(\d{4})\b/', $t, $m)) { $c['year_from'] = (int) $m[1] + 1; $years[] = [count($understood), 'after', [$m[1]]]; $understood[] = i18n_t('après {y}', ['y' => $m[1]]); }
        if (!isset($c['year_from']) && !isset($c['year_to']) && preg_match('/\ben (\d{4})\b/', $t, $m)) { $c['year_from'] = $c['year_to'] = (int) $m[1]; $years[] = [count($understood), 'in', [$m[1]]]; $understood[] = i18n_t('en {y}', ['y' => $m[1]]); }
        if (preg_match('/\b(?:au|du) (xii|xiii|xiv|xv|xvi|xvii|xviii|xix|xx|xxi|\d{2})(?:e|eme|ieme)? siecle\b/', $t, $m)) {
            $n = $roman[$m[1]] ?? (int) $m[1];
            if ($n) { $c['year_from'] = ($n - 1) * 100 + 1; $c['year_to'] = $n * 100; $years[] = [count($understood), 'century', [$n]]; $understood[] = function_exists('qi_century_label') ? qi_century_label($n) : "au {$n}e siècle"; }
        }
    }

    // Lieu : « à Lille », « dans le Nord », « en Bretagne », « au Québec » (un siècle, « au XVIIIe », n'est pas un lieu)
    $qPlace = preg_replace('/\b(?:au|du|aux|des)\s+[XVIL]+\s*(?:e|è|ème|eme)?\s+si[eè]cles?/u', ' ', $q);
    if (preg_match('/(?:^|\s)(?:à|a|dans le|dans la|dans les|dans l[\'’]|en|au|aux|de|du)\s*((?:\p{Lu}[\p{L}\'’-]*)(?:[\s-](?:sur|sous|en|de|du|la|le|les|lès|lez|\p{Lu}[\p{L}\'’-]*))*)/u', $qPlace, $m)) {
        $place = trim(preg_replace('/\s+(sur|sous|en|de|du|la|le|les)$/u', '', $m[1]));
        $isName = $place !== '' && question_is_name($pdo, $place);
        if ($place !== '' && !$isName && !preg_match('/^(Quels?|Quelles?|Qui|Combien|Où)$/u', $place)) { $c['place'] = $place; $understood[] = i18n_t('lieu : {x}', ['x' => $place]); $used[fold_lower($place)] = true; $consumed[] = $place; }
    }

    // Métier
    $known = [];
    foreach (QUESTION_OCCUPATIONS as $o) { $known[q_base($o)] = $o; }
    try {
        foreach ($pdo->query("SELECT DISTINCT lower(trim(occupation)) FROM persons WHERE trim(COALESCE(occupation,''))<>'' LIMIT 3000")->fetchAll(PDO::FETCH_COLUMN) as $o) {
            $first = preg_split('/[\s,;\/]+/u', (string) $o)[0] ?? '';
            if (mb_strlen($first) >= 4) { $known[q_base($first)] = $first; }
        }
    } catch (Throwable $_) {}
    foreach (preg_split('/[^\p{L}-]+/u', $q) as $word) {
        if (mb_strlen($word) < 4) { continue; }
        $b = q_base($word);
        if (isset($known[$b])) {
            $stem = strlen($b) > 6 ? substr($b, 0, -2) : $b; $c['occupation'] = $stem; $understood[] = i18n_t('métier : {x}', ['x' => function_exists('qi_show') ? qi_show($known[$b]) : $known[$b]]); $consumed[] = $word;
            // un métier au féminin (« les meunières », « les ouvrières ») : des femmes
            $sing = (string) preg_replace('/(s|x)$/', '', strtolower(ascii_fold($word)));
            if (!isset($c['gender']) && !$rel && $sing !== $b && preg_match('/(iere|ere|euse|trice|ienne|onne)$/', $sing)) { $c['gender'] = 'female'; $understood[] = i18n_t('femmes'); }
            break;
        }
    }

    // Prénoms et noms de famille présents dans la base (« les Dupont », « prénommés Gaston »)
    if ($calledName !== '') { $nm = mb_strtoupper(mb_substr($calledName, 0, 1)) . mb_substr($calledName, 1); $c['first_name'] = $nm; $understood[] = i18n_t('prénom : {x}', ['x' => $nm]); $used[fold_lower($calledName)] = true; $consumed[] = $calledName; }
    // noms de famille de la base, comparés sans accents ni majuscules (« Lefevre » trouve « LEFÈVRE »)
    $lastNames = [];
    foreach ($pdo->query("SELECT DISTINCT last_name FROM persons WHERE trim(COALESCE(last_name,''))<>''")->fetchAll(PDO::FETCH_COLUMN) as $ln) { $lastNames[fold_lower((string) $ln)] ??= (string) $ln; }
    foreach (preg_split('/[^\p{L}\'’-]+/u', $q) as $i => $word) {
        if ($i === 0 || mb_strlen($word) < 3 || !preg_match('/^\p{Lu}/u', $word) || isset($used[fold_lower($word)])) { continue; }
        if (!isset($c['last_name']) && isset($lastNames[$lf = fold_lower(str_replace('’', "'", $word))])) { $c['last_name'] = $lastNames[$lf]; $c['name_mode'] = 'exact'; $understood[] = i18n_t('nom : {x}', ['x' => $lastNames[$lf]]); $consumed[] = $word; continue; }
        if (!isset($c['first_name']) && question_first_name_ids($pdo, $word, true)) { $c['first_name'] = $word; $understood[] = i18n_t('prénom : {x}', ['x' => $word]); $consumed[] = $word; }
    }
    // « nées avant 1800 » plutôt que « naissance ou baptême » + « avant 1800 » (une seule borne d'années)
    if ($c['event'] === 'birth' && $eventChip !== null && count($years) === 1 && function_exists('qf_birth_label')) {
        $understood[$eventChip] = qf_birth_label([$years[0][1], $years[0][2]], (string) ($c['gender'] ?? ''));
        unset($understood[$years[0][0]]); $understood = array_values($understood);
    }
    // mariage et enfants : à la fin de « J'ai compris » (« mariées après 20 ans », « au moins 2 enfants »)
    if ($famC && function_exists('qf_labels')) {
        foreach (qf_criteria($famC) as $k => $v) { if ($v !== null && $v !== '') { $c[$k] = $v; } }
        array_push($understood, ...qf_labels($famC, (string) ($c['gender'] ?? '')));
    }
    // seule la sorte d'événement a été comprise, mais la question donne une date, un âge… qu'on n'a pas su lire : on le dit plutôt que de tout lister
    // négations et absences (lib/question_plus.php, qp_negations) : ajoutées après coup, elles comptent comme comprises
    if (!empty($extra['crit'])) { foreach ($extra['crit'] as $k => $v) { $c[$k] = $v; } array_push($understood, ...($extra['labels'] ?? [])); }
    $onlyEvent = !$rel && $c['event'] !== 'any' && count(array_diff(array_keys($c), ['event'])) === 0;
    if ($onlyEvent && preg_match('/\d|\b(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|an [ivx]+|ans|vendemiaire|brumaire|frimaire|nivose|pluviose|ventose|germinal|floreal|prairial|messidor|thermidor|fructidor|naissance|jour|semaine|annee)\b/', preg_replace('/\b(nee?s?|naissances?)\b/', '', $t, 1))) {
        throw new RuntimeException('Je n’ai pas compris la date ou l’âge de la question, alors je ne liste pas tout. Exemples : « Qui est né le 7 mai 1950 ? », « nés en 1924 », « nés en l’an II », « nés un 15 brumaire », « morts à 70 ans », « morts avant leur naissance ».');
    }
    if (count($understood) === 0) { throw new RuntimeException('Je n’ai pas compris la question. Exemples : « Quels ancêtres étaient boulangers à Lille avant 1850 ? », « Qui est né le même jour que moi ? », « les Dupont mariés dans le Nord au XVIIIe siècle ».'); }
    $criteria = saved_search_criteria($c);
    if (!empty($c['ancestors'])) { $criteria['ancestors'] = 1; }
    return ['criteria' => $criteria, 'understood' => $understood, 'relation' => $rel, 'young' => $fam['young'] && !isset($c['marr_age_min']) && !isset($c['marr_age_max']), 'text' => $qPlace, 'consumed' => $consumed];
}

/** Mots de parenté (sans accents, en minuscules) → lien, sexe éventuel, [singulier, pluriel] à afficher. Les plus longs d'abord. */
const QUESTION_RELATIONS = [
    // parenté élargie, mots composés (lib/question_plus.php) : avant les mots simples qu'ils contiennent (« grands-parents paternels »)
    'arriere[- ]grands?[- ]parents?' => ['great_grandparents', '', ['arrière-grand-parent', 'arrière-grands-parents']],
    'arriere[- ]grands?[- ]peres?' => ['great_grandparents', 'male', ['arrière-grand-père', 'arrière-grands-pères']],
    'arriere[- ]grands?[- ]meres?' => ['great_grandparents', 'female', ['arrière-grand-mère', 'arrière-grands-mères']],
    'grands?[- ]parents? paternels?' => ['grandparents_p', '', ['grand-parent paternel', 'grands-parents paternels']],
    'grands?[- ]parents? maternels?' => ['grandparents_m', '', ['grand-parent maternel', 'grands-parents maternels']],
    'grands?[- ]peres? paternels?' => ['grandparents_p', 'male', ['grand-père paternel', 'grands-pères paternels']],
    'grands?[- ]peres? maternels?' => ['grandparents_m', 'male', ['grand-père maternel', 'grands-pères maternels']],
    'grands?[- ]meres? paternelles?' => ['grandparents_p', 'female', ['grand-mère paternelle', 'grands-mères paternelles']],
    'grands?[- ]meres? maternelles?' => ['grandparents_m', 'female', ['grand-mère maternelle', 'grands-mères maternelles']],
    'oncles? paternels?' => ['uncles_p', 'male', ['oncle paternel', 'oncles paternels']],
    'oncles? maternels?' => ['uncles_m', 'male', ['oncle maternel', 'oncles maternels']],
    'tantes? paternelles?' => ['uncles_p', 'female', ['tante paternelle', 'tantes paternelles']],
    'tantes? maternelles?' => ['uncles_m', 'female', ['tante maternelle', 'tantes maternelles']],
    'oncles? et tantes?' => ['uncles', '', ['oncle ou tante', 'oncles et tantes']],
    'neveux? et nieces?' => ['nephews', '', ['neveu ou nièce', 'neveux et nièces']],
    'beaux[- ]parents' => ['parents_in_law', '', ['beau-parent', 'beaux-parents']],
    'beaux?[- ]peres?' => ['parents_in_law', 'male', ['beau-père', 'beaux-pères']],
    'belles?[- ]meres?' => ['parents_in_law', 'female', ['belle-mère', 'belles-mères']],
    'beaux?[- ]freres? et belles?[- ]soeurs?' => ['siblings_in_law', '', ['beau-frère ou belle-sœur', 'beaux-frères et belles-sœurs']],
    'beaux?[- ]freres?' => ['siblings_in_law', 'male', ['beau-frère', 'beaux-frères']],
    'belles?[- ]soeurs?' => ['siblings_in_law', 'female', ['belle-sœur', 'belles-sœurs']],
    'belles?[- ]filles?' => ['children_in_law', 'female', ['belle-fille', 'belles-filles']],
    'beaux?[- ]fils' => ['children_in_law', 'male', ['beau-fils', 'beaux-fils']],
    'parrains? et marraines?' => ['godparents', '', ['parrain ou marraine', 'parrains et marraines']],
    'arriere[- ]petits?[- ]enfants?' => ['great_grandchildren', '', ['arrière-petit-enfant', 'arrière-petits-enfants']],
    'arriere[- ]petits?[- ]fils' => ['great_grandchildren', 'male', ['arrière-petit-fils', 'arrière-petits-fils']],
    'arriere[- ]petites?[- ]filles?' => ['great_grandchildren', 'female', ['arrière-petite-fille', 'arrière-petites-filles']],
    'petits?[- ]enfants?' => ['grandchildren', '', ['petit-enfant', 'petits-enfants']],
    'petits?[- ]fils' => ['grandchildren', 'male', ['petit-fils', 'petits-fils']],
    'petites?[- ]filles?' => ['grandchildren', 'female', ['petite-fille', 'petites-filles']],
    'grands?[- ]parents?' => ['grandparents', '', ['grand-parent', 'grands-parents']],
    'grands?[- ]peres?|pap[iy]s?' => ['grandparents', 'male', ['grand-père', 'grands-pères']],
    'grands?[- ]meres?|mamies?' => ['grandparents', 'female', ['grand-mère', 'grands-mères']],
    'descendants?|descendance|posterite' => ['descendants', '', ['descendant', 'descendants']],
    'ancetres?|ascendants?|ascendance|aieux' => ['ancestors_of', '', ['ancêtre', 'ancêtres']],
    'enfants?|progeniture' => ['children', '', ['enfant', 'enfants']],
    'fils' => ['children', 'male', ['fils', 'fils']],
    'filles?' => ['children', 'female', ['fille', 'filles']],
    'parents' => ['parents', '', ['parent', 'parents']],
    'peres?|papas?' => ['parents', 'male', ['père', 'pères']],
    'meres?|mamans?' => ['parents', 'female', ['mère', 'mères']],
    'demi[- ]freres? et (?:demi[- ])?soeurs?' => ['siblings', '', ['demi-frère ou demi-sœur', 'demi-frères et demi-sœurs'], true],
    'freres? et soeurs?|fratrie' => ['siblings', '', ['frère ou sœur', 'frères et sœurs']],
    'demi[- ]freres?' => ['siblings', 'male', ['demi-frère', 'demi-frères'], true],
    'demi[- ]soeurs?' => ['siblings', 'female', ['demi-sœur', 'demi-sœurs'], true],
    'freres?' => ['siblings', 'male', ['frère', 'frères']],
    'soeurs?' => ['siblings', 'female', ['sœur', 'sœurs']],
    'conjoints?|epoux|maris?|epouses?|femme' => ['spouses', '', ['conjoint', 'conjoints']],
    // parenté élargie, mots simples (après les mots déjà connus : « les enfants de Jean Bru » reste « enfants »)
    'oncles?|tontons?' => ['uncles', 'male', ['oncle', 'oncles']],
    'tantes?|tatas?|taties?' => ['uncles', 'female', ['tante', 'tantes']],
    'neveux?' => ['nephews', 'male', ['neveu', 'neveux']],
    'nieces?' => ['nephews', 'female', ['nièce', 'nièces']],
    'gendres?' => ['children_in_law', 'male', ['gendre', 'gendres']],
    'brus?(?= de | d )' => ['children_in_law', 'female', ['bru', 'brus']],
    'parrains?' => ['godfathers', '', ['parrain', 'parrains']],
    'marraines?' => ['godmothers', '', ['marraine', 'marraines']],
    'filleul(?:e|s|es)?' => ['godchildren', '', ['filleul', 'filleuls']],
];

/**
 * Une question sur les proches d'une personne nommée ? On cherche d'abord la personne (les mots en majuscule qui
 * forment un prénom + un nom de la base), puis un mot de parenté. Rend null si ce n'est pas ce genre de question.
 */
function question_relation(PDO $pdo, string $q, string $t, int $chosenId = 0): ?array
{
    // Les mots de la question, avec leur place (« d'Émile » → « d », « Émile » ; « L'épouse » → « L », « épouse »)
    preg_match_all('/[\p{L}\p{M}-]+/u', $q, $mm, PREG_OFFSET_CAPTURE);
    $tokens = array_map(static fn($m) => ['text' => $m[0], 'at' => $m[1], 'fold' => fold_lower($m[0])], $mm[0]);
    if (!$tokens) { return null; }
    // Le mot de parenté, cherché dans les mots mis bout à bout (« petits enfants » et « petits-enfants »)
    $joined = ''; $starts = [];
    foreach ($tokens as $i => $tk) { $starts[$i] = strlen($joined) + ($i ? 1 : 0); $joined .= ($i ? ' ' : '') . $tk['fold']; }
    $found = null; $relTokens = [];
    foreach (QUESTION_RELATIONS as $re => $def) {
        if (preg_match('/(?<![a-z-])(' . $re . ')(?![a-z-])/', $joined, $m, PREG_OFFSET_CAPTURE)) {
            $found = [$def[0], $def[1], $def[2], !empty($def[3])];
            $from = $m[1][1]; $to = $from + strlen($m[1][0]);
            foreach ($starts as $i => $st) { if ($st >= $from && $st < $to) { $relTokens[$i] = true; } }
            break;
        }
    }
    if (!$found) { return null; }
    // La personne : la plus longue suite de mots qui forme un prénom et un nom de la base (accents et majuscules sans importance)
    $particles = ['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'van', 'von', 'der', 'di', 'da', 'y', 'et'];
    // 🐘 les mots des noms de toutes les fiches, et pour chaque mot les fiches qui le portent : lus une fois par requête ;
    // pour chaque suite de mots, seules les fiches qui portent le plus rare sont essayées (une fiche qui répond les porte tous)
    static $memo = null;
    // gardé pour la durée de la requête, mais refait si les fiches ont changé entre-temps (jeton de calc_cache, sinon nombre et plus grand numéro)
    $sig = spl_object_id($pdo) . ':' . ((function_exists('calc_gen_sig') ? calc_gen_sig($pdo, ['persons']) : null) ?? implode(',', (array) $pdo->query('SELECT COUNT(*), MAX(id), TOTAL(LENGTH(first_name) + LENGTH(last_name)) FROM persons')->fetch(PDO::FETCH_NUM)));
    if ($memo === null || $memo[0] !== $sig) {
        $people = []; $idx = []; $wf = []; $wl = [];
        foreach ($pdo->query("SELECT id, COALESCE(first_name,'') AS f, COALESCE(last_name,'') AS l FROM persons") as $r) {
            // mêmes coupures que pour la question : espaces, traits d'union, apostrophes (« Marie-Thérèse », « D'ARTOIS »)
            $first = $wf[(string) $r['f']] ??= question_name_words((string) $r['f']);
            $last = $wl[(string) $r['l']] ??= question_name_words((string) $r['l']);
            if ($first && $last) { $k = count($people); $people[] = ['id' => (int) $r['id'], 'first' => $first, 'last' => $last]; foreach (array_unique(array_merge($first, $last)) as $w) { $idx[$w][] = $k; } }
        }
        $memo = [$sig, $people, $idx];
    }
    [, $people, $idx] = $memo;
    $best = null;
    $n = count($tokens);
    for ($i = 0; $i < $n; $i++) {
        for ($j = min($n - 1, $i + 7); $j > $i; $j--) {
            if (isset($relTokens[$i]) || isset($relTokens[$j]) || in_array($tokens[$i]['fold'], $particles, true) || in_array($tokens[$j]['fold'], $particles, true)) { continue; }
            $words = [];
            for ($k = $i; $k <= $j; $k++) { if (isset($relTokens[$k])) { continue 2; } foreach (preg_split('/-/', $tokens[$k]['fold'], -1, PREG_SPLIT_NO_EMPTY) as $w) { if (!in_array($w, $particles, true)) { $words[] = $w; } } }
            if (count($words) < 2) { continue; }
            $matches = []; $cand = null;
            foreach (array_unique($words) as $w) { $l = $idx[$w] ?? []; if ($cand === null || count($l) < count($cand)) { $cand = $l; } }
            foreach ($cand ?? [] as $ck) {
                $p = $people[$ck];
                $all = array_merge($p['first'], $p['last']);
                if (array_diff($words, $all) || !array_intersect($words, $p['first']) || !array_intersect($words, array_diff($p['last'], $particles))) { continue; }
                $matches[] = ['id' => $p['id'], 'extra' => count(array_diff(array_diff($all, $particles), $words))];
            }
            if (!$matches) { continue; }
            usort($matches, static fn($a, $b) => $a['extra'] <=> $b['extra'] ?: $a['id'] <=> $b['id']);
            $score = count($words) * 10 - $matches[0]['extra'];
            if (!$best || $score > $best['score']) {
                $same = array_values(array_map(static fn($m) => $m['id'], array_filter($matches, static fn($m) => $m['extra'] === $matches[0]['extra'])));
                // une fiche choisie parmi les homonymes (« Répondre pour celle-ci »)
                $pick = $chosenId && in_array($chosenId, array_column($matches, 'id'), true) ? $chosenId : $matches[0]['id'];
                if ($pick !== $matches[0]['id'] && !in_array($pick, $same, true)) { $same[] = $pick; }
                $best = ['score' => $score, 'id' => $pick, 'homonyms' => $same, 'from' => $i, 'to' => $j];
            }
        }
    }
    [$relation, $gender, $labels, $half] = $found;
    // un nom écrit autrement que dans la fiche (« Pierre Mazaud » pour Petrus MAZAUD, « Petrus Mazeau », « Jn Bte Mazaud ») : lib/question_plus.php
    $loose = '';
    if (!$best && function_exists('qp_loose_person') && ($lp = qp_loose_person($pdo, $q, array_map(static fn($i) => $tokens[$i]['fold'], array_keys($relTokens))))) {
        $words = preg_split('/\s+/u', $lp['text']); $from = null; $to = null;
        foreach ($tokens as $i => $tk) { if ($from === null && $tk['fold'] === fold_lower(rtrim($words[0], '.'))) { $from = $i; } }
        if ($from !== null) {
            $count = count(preg_split('/[^\p{L}\p{M}-]+/u', $lp['text'], -1, PREG_SPLIT_NO_EMPTY));
            $to = min($n - 1, $from + $count - 1);
            $best = ['id' => $chosenId && in_array($chosenId, $lp['homonyms'], true) ? $chosenId : $lp['id'], 'homonyms' => $lp['homonyms'], 'from' => $from, 'to' => $to];
            $loose = $lp['text'];
        }
    }
    if (!$best) { // un prénom seul (« les frères et sœurs de Louis ») : s'il n'y en a qu'un, c'est lui ; sinon on demande lequel
        $m = question_first_name_scan($pdo, $q, array_keys($relTokens));
        if (!$m) { return null; }
        if (count($m['ids']) > 1 && !($chosenId && in_array($chosenId, $m['ids'], true))) { return ['ask' => $m['ids'], 'word' => $m['word'], 'labels' => $labels, 'relation' => $relation]; }
        $best = ['id' => count($m['ids']) > 1 ? $chosenId : $m['ids'][0], 'homonyms' => count($m['ids']) > 1 ? $m['ids'] : [], 'from' => $m['index'], 'to' => $m['index']];
    }
    $id = $best['id'];
    $name = question_person_name($pdo, $id);
    $life = person_life_years($pdo, $id);
    // Ce qui reste de la question, sans le nom ni le mot de parenté (ils ne doivent pas devenir un lieu, un prénom ou « mariage »)
    $rest = $q;
    for ($k = $n - 1; $k >= 0; $k--) {
        if (($k >= $best['from'] && $k <= $best['to']) || isset($relTokens[$k])) { $rest = substr_replace($rest, str_repeat(' ', strlen($tokens[$k]['text'])), $tokens[$k]['at'], strlen($tokens[$k]['text'])); }
    }
    $low = mb_strtolower($q);
    return ['relation' => $relation, 'person' => $id, 'gender' => $gender, 'labels' => $labels, 'half' => $half, 'loose' => $loose,
        'label' => (function_exists('qi_fr') && !qi_fr() ? i18n_t('{what} de {name}', ['what' => qi_rel_many($labels[1]), 'name' => $name]) : $labels[1] . ' ' . question_de($name)) . ($life !== '' ? " ({$life})" : '') . (count($best['homonyms']) > 1 ? ' — ' . i18n_t('{n} fiches portent ce nom : réponse pour celle-ci', ['n' => count($best['homonyms'])]) : '') /* (la fiche par son nom et ses dates juste avant, jamais « fiche n° N ») */, 'name' => $name,
        'homonyms' => count($best['homonyms']) > 1 ? $best['homonyms'] : [],
        'yesno' => (bool) preg_match('/\b(a-t-(il|elle)|ont-(ils|elles)|avai(t|ent)-(il|elle|ils|elles)|est-ce qu|y a-t-il|a t il|a t elle)/u', $low) && !preg_match('/\b(qui|quels?|quelles?|combien|liste|donne|montre)\b/u', $low),
        'rest' => trim(preg_replace('/\s+/u', ' ', $rest))];
}

/** les mots d'un nom, sans accents ni majuscules, coupés aux espaces, traits d'union et apostrophes (« D'ARTOIS » → d, artois) */
function question_name_words(string $s): array { return fold_words($s); }
/** « de Louis », « d’Antoine » */
function question_de(string $name): string { return function_exists('qm_de') ? qm_de($name) : 'de ' . $name; }
/** les fiches (personnes, pas les animaux) dont le prénom contient ce mot entier (« Louis » ne donne pas « Louise » ; accents sans importance) */
function question_first_name_ids(PDO $pdo, string $word, bool $withAnimals = false): array
{
    static $index = null;
    if ($index === null) {
        $index = []; $fw = []; // $fw : les mots d'un même prénom, découpés une seule fois (🐘 200 000 fiches)
        $hasKind = (bool) array_filter($pdo->query('PRAGMA table_info(persons)')->fetchAll(), static fn($c) => $c['name'] === 'kind');
        foreach ($pdo->query("SELECT id, COALESCE(first_name,'') || ' ' || COALESCE(middle_name,'') AS f, " . ($hasKind ? "COALESCE(kind,'human')='animal'" : '0') . " AS animal FROM persons") as $r) { foreach ($fw[(string) $r['f']] ??= question_name_words((string) $r['f']) as $w) { $index[$w][(int) $r['id']] = (bool) $r['animal']; } }
    }
    $words = question_name_words($word);
    if (!$words) { return []; }
    $ids = null;
    foreach ($words as $w) { $hit = $index[$w] ?? []; $ids = $ids === null ? $hit : array_intersect_key($ids, $hit); }
    $ids = array_map('intval', array_keys(array_filter($ids ?? [], static fn($animal) => $withAnimals || !$animal))); sort($ids);
    return $ids;
}
/**
 * Un prénom seul dans la question (« les frères de Louis », « les enfants de Marie-Thérèse ») : le premier mot en majuscule
 * (ou juste après « de », « d' », « à ») qui est le prénom d'au moins une fiche. Rend [word, ids, index du mot] ou null.
 */
function question_first_name_scan(PDO $pdo, string $q, array $skip = []): ?array
{
    preg_match_all('/[\p{L}\p{M}-]+/u', $q, $mm);
    $stop = ['qui', 'que', 'quel', 'quels', 'quelle', 'quelles', 'combien', 'est', 'sont', 'les', 'des', 'ses', 'son', 'sa', 'mes', 'mon', 'ma', 'moi', 'tous', 'toutes', 'liste', 'donne', 'montre', 'ont', 'avait', 'avaient'];
    $prev = '';
    foreach ($mm[0] as $i => $w) {
        $fold = strtolower(ascii_fold($w));
        $ok = !in_array($i, $skip, true) && mb_strlen($w) >= 3 && !in_array($fold, $stop, true) && (preg_match('/^\p{Lu}/u', $w) || in_array($prev, ['de', 'd', 'a', 'pour', 'chez'], true));
        $prev = $fold;
        if (!$ok) { continue; }
        $ids = question_first_name_ids($pdo, $w);
        if ($ids) { return ['word' => $w, 'ids' => $ids, 'index' => $i]; }
    }
    return null;
}

/** parmi ces fiches, celles qui sont des animaux */
function question_animal_ids(PDO $pdo, array $ids): array
{
    $ids = array_values(array_filter(array_map('intval', $ids)));
    if (!$ids) { return []; }
    try { return array_map('intval', $pdo->query("SELECT id FROM persons WHERE kind='animal' AND id IN (" . implode(',', $ids) . ')')->fetchAll(PDO::FETCH_COLUMN)); }
    catch (Throwable $_) { return []; }
}

/** « 1850-1921 » à partir des événements de naissance et de décès (ou vide). */
function person_life_years(PDO $pdo, int $id): string
{
    $s = $pdo->prepare("SELECT (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM')),
        (SELECT min(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI')) FROM persons p WHERE p.id=?");
    $s->execute([$id]);
    [$b, $d] = $s->fetch(PDO::FETCH_NUM) ?: [null, null];
    return ($b || $d) ? ($b ?: '?') . '-' . ($d ?: '') : '';
}

function question_find_person(PDO $pdo, string $text): int
{
    $parts = preg_split('/\s+/', trim($text));
    $s = $pdo->prepare("SELECT id FROM persons WHERE lower(first_name||' '||last_name) LIKE ? ORDER BY id LIMIT 1");
    $s->execute(['%' . implode('%', $parts) . '%']);
    $id = (int) $s->fetchColumn();
    return $id ?: (preg_match('/[\x80-\xFF]/', $text) && function_exists('qm_find_people') ? (int) (qm_find_people($pdo, $text)[0] ?? 0) : 0);
}

function question_person_name(PDO $pdo, int $id): string
{
    $s = $pdo->prepare("SELECT trim(first_name||' '||last_name) FROM persons WHERE id=?"); $s->execute([$id]);
    return nd_name_of($pdo, $id, (string) $s->fetchColumn()) ?: 'Personne sans nom'; // (jamais « #N » pour une personne) ; ✍️ Noms et dates
}

function question_is_name(PDO $pdo, string $word): bool
{
    $s = $pdo->prepare("SELECT 1 FROM persons WHERE last_name=? COLLATE NOCASE OR (' '||first_name||' ') LIKE ? COLLATE NOCASE LIMIT 1");
    $s->execute([$word, '% ' . $word . ' %']);
    $other = preg_match('/[\x80-\xFF]/', fold_lower($word)) && function_exists('qp_last_names'); // une autre écriture : SQLite n'en connaît pas les majuscules
    if (!$s->fetchColumn() && !($other && (isset(qp_last_names($pdo)[qp_key($word)]) || question_first_name_ids($pdo, $word)))) { return false; }
    if ($other && isset(qp_places($pdo)[qp_key($word)])) { return false; }
    $p = $pdo->prepare('SELECT 1 FROM places WHERE name=? COLLATE NOCASE OR county=? COLLATE NOCASE OR state=? COLLATE NOCASE LIMIT 1');
    $p->execute([$word, $word, $word]);
    return !$p->fetchColumn();
}

/** Personnes nées le même jour et le même mois qu'une autre (toutes années confondues). */
function same_birthday_ids(PDO $pdo, int $personId): array
{
    $rows = $pdo->query("SELECT e.person_id, e.date_text, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.person_id IS NOT NULL ORDER BY t.gedcom_tag='BIRT' DESC")->fetchAll();
    $md = [];
    foreach ($rows as $r) { $d = exact_date((string) $r['date_text']); if ($d && !isset($md[(int) $r['person_id']])) { $md[(int) $r['person_id']] = substr($d, 5); } }
    $target = $md[$personId] ?? null;
    if (!$target) { throw new RuntimeException(i18n_t('La date de naissance exacte de {name} n’est pas connue.', ['name' => question_person_name($pdo, $personId)])); }
    return array_values(array_keys(array_filter($md, static fn($v, $id) => $v === $target && $id !== $personId, ARRAY_FILTER_USE_BOTH)));
}

/**
 * Les majuscules d'une question écrite en capitales (« QUELLES SONT LES FEMMES NÉES EN INDRE-ET-LOIRE… ») ou d'un lieu en capitales
 * (« nées EN INDRE-ET-LOIRE ») : le reste de l'analyse lit les lieux et les noms à leurs majuscules, alors on les remet comme dans la base.
 *  - un mot (ou 2 à 4 mots) en capitales juste après « à, en, au, dans le, de… » qui est un lieu de la base (commune, département,
 *    région, pays ; sans tenir compte des accents ni des majuscules) → écrit comme dans la base, et la préposition en minuscules ;
 *  - si la question est surtout en capitales (au moins 60 % des lettres) : les autres mots en capitales passent en minuscules, sauf
 *    les noms de famille de la base (« les DUPONT » reste « DUPONT ») et les prénoms de la base (« JEAN » → « Jean » ; pas « MARIE »,
 *    qui peut être « marié »). Une question en minuscules ou normale ne change pas.
 */
function question_normalize_case(PDO $pdo, string $q): string
{
    $letters = preg_match_all('/\p{L}/u', $q); $upper = preg_match_all('/\p{Lu}/u', $q);
    if ($upper < 2) { return $q; }
    $most = $letters >= 8 && $upper / max(1, $letters) >= 0.6;
    $key = static fn(string $s) => implode(' ', fold_words($s));
    $places = [];
    try {
        foreach ($pdo->query("SELECT name FROM places UNION SELECT county FROM places UNION SELECT state FROM places UNION SELECT subdivision FROM places UNION SELECT country FROM places")->fetchAll(PDO::FETCH_COLUMN) as $r) {
            $v = trim((string) $r); if (mb_strlen($v) >= 2) { $places[$key($v)] ??= $v; }
        }
    } catch (Throwable $_) {}
    $lastNames = []; $firstNames = [];
    if ($most) {
        foreach ($pdo->query("SELECT DISTINCT last_name FROM persons WHERE trim(COALESCE(last_name,''))<>''")->fetchAll(PDO::FETCH_COLUMN) as $ln) { foreach (question_name_words((string) $ln) as $w) { $lastNames[$w] = true; } }
        foreach ($pdo->query("SELECT DISTINCT first_name FROM persons WHERE trim(COALESCE(first_name,''))<>''")->fetchAll(PDO::FETCH_COLUMN) as $fn) { foreach (question_name_words((string) $fn) as $w) { $firstNames[$w] = true; } }
    }
    preg_match_all('/[\p{L}\p{M}\d]+(?:[\'’-][\p{L}\p{M}\d]+)*/u', $q, $mm, PREG_OFFSET_CAPTURE);
    $tok = $mm[0]; $n = count($tok); $out = []; // index => texte remplacé
    $isCaps = static fn(string $w) => preg_match('/\p{L}/u', $w) && mb_strtoupper($w) === $w;
    $preps = ['a', 'en', 'au', 'aux', 'dans', 'le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'pres', 'sur', 'vers'];
    for ($i = 1; $i < $n; $i++) {
        if (!$isCaps($tok[$i][0]) || !in_array($key($tok[$i - 1][0]), $preps, true)) { continue; }
        for ($j = min($n - 1, $i + 3); $j >= $i; $j--) { // le lieu le plus long (« SAINT PIERRE DES CORPS »)
            $words = array_slice($tok, $i, $j - $i + 1);
            if (array_filter($words, static fn($w) => !$isCaps($w[0]))) { continue; }
            $k = $key(implode(' ', array_column($words, 0)));
            if (strlen($k) < 2 || !isset($places[$k])) { continue; }
            $out[$i] = [$tok[$i][1], (int) ($tok[$j][1] + strlen($tok[$j][0]) - $tok[$i][1]), $places[$k]];
            for ($x = $i + 1; $x <= $j; $x++) { $out[$x] = null; }
            for ($b = $i - 1; $b >= 0 && in_array($key($tok[$b][0]), $preps, true) && $isCaps($tok[$b][0]); $b--) { $out[$b] = [$tok[$b][1], strlen($tok[$b][0]), mb_strtolower($tok[$b][0])]; }
            $i = $j; break;
        }
    }
    if ($most) {
        foreach ($tok as $i => [$w, $off]) {
            if (array_key_exists($i, $out) || !$isCaps($w)) { continue; }
            $f = $key($w);
            if (isset($lastNames[$f]) && mb_strlen($w) >= 3) { continue; }  // « les DUPONT »
            $low = mb_strtolower($w);
            $out[$i] = [$off, strlen($w), isset($firstNames[$f]) && $f !== 'marie' && mb_strlen($w) >= 3 ? mb_strtoupper(mb_substr($low, 0, 1)) . mb_substr($low, 1) : $low];
        }
    }
    krsort($out);
    foreach ($out as $r) { if ($r) { $q = substr_replace($q, $r[2], $r[0], $r[1]); } }
    return $q;
}

/**
 * Poser une question : les réécritures et les réponses directes de lib/question_plus.php, puis les règles d'avant (ask_question_base),
 * les questions en OU, le second essai par le moteur « à la française » et le garde-fou « Je n'ai pas tenu compte de : … ».
 */
function ask_question(PDO $pdo, string $question, int $personId = 0, string $placeKey = ''): array
{
    // 🌐 une question en anglais, espagnol, allemand, italien, portugais, polonais ou néerlandais : récrite en français
    // (lib/question_i18n.php), lue par le même moteur ; « J'ai compris » le dit, et cite les mots de la personne
    if (mb_strlen($question) > 300) { $question = mb_substr($question, 0, 300); }
    if (function_exists('qm_turn')) { qm_turn($pdo); }
    $tr = function_exists('question_to_french') ? question_to_french($pdo, $question, function_exists('i18n_lang') ? i18n_lang() : 'fr') : ['lang' => 'fr', 'map' => []];
    // rien de compris, l'app dans une autre langue : des exemples dans cette langue (on peut poser la question en 18 langues)
    $notUnderstood = static function (RuntimeException $e): RuntimeException {
        if (!function_exists('qi_fr') || qi_fr() || !str_starts_with($e->getMessage(), 'Je n’ai pas compris la question.')) { return $e; }
        if (!qi_ui_lue()) { return new RuntimeException(i18n_t($e->getMessage())); } // une langue que l'app ne lit pas : la phrase traduite, les exemples en français
        return new RuntimeException(i18n_t('Je n’ai pas compris la question. Exemples : « {a} », « {b} », « {c} ».', ['a' => i18n_t('Quels ancêtres étaient boulangers à Lille avant 1850 ?'), 'b' => i18n_t('Qui est né le même jour que moi ?'), 'c' => i18n_t('Les Dupont mariés dans le Nord au XVIIIe siècle')]));
    };
    if ($tr['lang'] === 'fr') { try { return ask_question_fr($pdo, $question, $personId, $placeKey); } catch (RuntimeException $e) { throw $notUnderstood($e); } }
    $prev = $GLOBALS['QP_NO_TYPO'] ?? null; $GLOBALS['QP_NO_TYPO'] = true; qi_current_map($tr['map']);
    try { $r = ask_question_fr($pdo, $tr['text'], $personId, $placeKey); }
    catch (RuntimeException $e) { throw $notUnderstood($e); }
    finally { $GLOBALS['QP_NO_TYPO'] = $prev; if ($prev === null) { unset($GLOBALS['QP_NO_TYPO']); } qi_current_map([]); }
    $chip = i18n_t('question lue en {lang}', ['lang' => implode(' / ', array_map(static fn($l) => i18n_t(qi_lang_name($l)), $tr['langs'] ?? [$tr['lang']]))]);
    $r['understood'] = array_merge([$chip], $r['understood'] ?? []);
    if (!empty($r['ignored'])) {
        $back = array_map(static fn($x) => is_string($x) ? qi_back($x, $tr['map']) : $x, $r['ignored']);
        // la phrase entière, dans la langue de l'app : ses guillemets ne sont pas toujours « »
        foreach (['Je n’ai pas tenu compte de : « {x} ».', 'Je n’ai pas compris cette partie : « {x} ». Je ne réponds donc pas par une liste qui serait fausse.'] as $say) {
            $r['answer'] = str_replace(i18n_t($say, ['x' => implode(', ', $r['ignored'])]), i18n_t($say, ['x' => implode(', ', $back)]), (string) ($r['answer'] ?? ''));
        }
        $r['ignored'] = $back;
    }
    $r['question_lang'] = $tr['lang'];
    return $r;
}

/** Poser une question (en français) */
function ask_question_fr(PDO $pdo, string $question, int $personId = 0, string $placeKey = ''): array
{
    // 🐘 une très grosse base (500 000 fiches) : toutes les fiches et leurs repères sont lus en mémoire (≈ 1 Go) ; de la marge
    // au-delà du réglage habituel de 1 Go, comme pour l'export et le contrôle
    if (function_exists('memory_for_persons')) { memory_for_persons($pdo, 4); } elseif (function_exists('memory_at_least')) { memory_at_least(2048); }
    if (mb_strlen($question) > 300) { $question = mb_substr($question, 0, 300); }
    // « mort il y a 100 ans », « nés il y a plus de 50 ans », « ces 100 dernières années » : l'année, pas un âge (« mort à 100 ans »)
    $nb = ['un' => 1, 'deux' => 2, 'trois' => 3, 'quatre' => 4, 'cinq' => 5, 'dix' => 10, 'quinze' => 15, 'vingt' => 20, 'trente' => 30, 'quarante' => 40, 'cinquante' => 50, 'soixante' => 60, 'cent' => 100, 'deux cents' => 200, 'trois cents' => 300, 'deux cent' => 200];
    $ago = static function (string $w) use ($nb): int { $w = strtolower((string) preg_replace('/\s+/', ' ', $w)); $n = ctype_digit($w) ? (int) $w : ($nb[$w] ?? 0); return $n ? max(0, (int) date_ici('Y') - $n) : 0; };
    $nbRe = '(\d{1,4}|(?:deux|trois)\s+cents?|cent|un|deux|trois|quatre|cinq|dix|quinze|vingt|trente|quarante|cinquante|soixante)\s+';
    $question = (string) preg_replace_callback('/(?<![\p{L}])il\s+y\s+a\s+(?:(plus\s+d(?:e\s+|[\'’])|au\s+moins\s+)|(moins\s+d(?:e\s+|[\'’]))|((?:environ|presque|à\s+peu\s+près)\s+))?' . $nbRe . 'ans?(?![\p{L}])/iu', static fn(array $m): string => ($y = $ago($m[4])) ? ($m[1] !== '' ? 'avant ' : ($m[2] !== '' ? 'après ' : ($m[3] !== '' ? 'vers ' : 'en '))) . $y : $m[0], $question);
    $question = (string) preg_replace_callback('/(?<![\p{L}])(?:(?:dans|pendant|durant|depuis|au\s+cours\s+d)\s*(?:e\s+)?)?(?:[lcd]es)\s+' . $nbRe . 'derni[èe]res\s+ann[ée]es(?![\p{L}])/iu', static fn(array $m): string => ($y = $ago($m[1])) ? 'après ' . $y : $m[0], $question);
    // l'apostrophe courbe (« d’enfants », celle des exemples et des téléphones) lue comme la droite
    $question = strtr($question, ['’' => "'", '‘' => "'", 'ʼ' => "'"]);
    // « né pendant la Grande Guerre », « mariés sous la Révolution » : la date de l'événement (« entre 1914 et 1918 »), pas « vivants pendant… »
    if (defined('QM_ERAS') && preg_match('/\b(nee?s?|naissances?|naquit|naquirent|baptis\w+|baptemes?|mariee?s?|mariages?)\b/', $qf = strtolower(ascii_fold($question))) && !preg_match('/\b(connue?s?|vecue?s?|vivante?s?|vivai\w+|en vie|survec\w+|ans|morte?s?|deced\w+|deces|tue\w*|tombe\w*)\b/', $qf)) {
        foreach (QM_ERAS as $re => $v) {
            $question = (string) preg_replace('/(?<![\p{L}\p{N}])(?:(?:pendant|durant|lors de|sous|au cours de)\s+|(?:n[ée]e?s?|naissances?|baptis[ée]e?s?|mari[ée]e?s?|mariages?)\s+\K(?:en\s+|de\s+)?)(?:la\s+|le\s+|l\')?(?:' . strtr($re, ['a' => '[aàâ]', 'c' => '[cç]', 'e' => '[eéèê]', 'o' => '[oô]']) . ')(?:\s*-\s*\d{2,4})?(?![\p{L}\p{N}])/iu', "entre {$v[0]} et {$v[1]}", $question, 1, $n);
            if ($n) { break; }
        }
    }
    $question = question_normalize_case($pdo, $question); // une question en capitales : lieux et noms remis comme dans la base
    if (!function_exists('qp_rewrite')) { return ask_question_base($pdo, $question, $personId, $placeKey); }
    $suite = function_exists('qs_compound') && function_exists('qf_fold_map'); // les questions à plusieurs morceaux (lib/question_more.php)
    $pre = $suite ? qs_prepare($pdo, $question) : ['q' => $question, 'notes' => []]; $question = $pre['q'];
    $rw = ['notes' => $pre['notes'], 'replace' => []]; $q = $question;
    $finish = static function (array $r) use (&$rw, &$q, $pdo, $suite): array {
        if (isset($r['understood']) && is_array($r['understood'])) {
            $u = array_map(static fn($x) => is_string($x) && isset($rw['replace']) ? strtr($x, $rw['replace']) : $x, $r['understood']);
            $r['understood'] = array_values(array_unique(array_merge($rw['notes'], $u), SORT_REGULAR));
        }
        if ($suite) { $r = qs_finish($pdo, $q, $r); if (qs_depth()) { $r['open'] ??= []; return $r; } } // les mots importants qui n'ont servi à rien sont dits
        if (function_exists('qi_fr') && !qi_fr() && is_callable($polish = qi_pack(i18n_lang())['polish'] ?? null)) { // la dernière main dans la langue de l'app (« 7 person(er) » → « 7 personer », « søn … » → « søn af »)
            foreach (['understood', 'answer', 'facts', 'rows'] as $k) { if (!empty($r[$k])) { $v = [$r[$k]]; array_walk_recursive($v, static function (&$x) use ($polish): void { if (is_string($x)) { $x = $polish($x); } }); $r[$k] = $v[0]; } }
        }
        $r['open'] ??= [];
        return $r;
    };
    $people = static function (array $sp) use ($pdo, $suite): array {
        if ($suite) { $sp['_ids'] = isset($sp['ids']) ? array_values(array_unique(array_map('intval', $sp['ids']))) : null; $sp['_via'] ??= 'direct'; if (qs_depth()) { $sp['count'] ??= count($sp['_ids'] ?? []); unset($sp['ids']); return $sp; } }
        $ids = array_slice(array_values(array_unique($sp['ids'] ?? [])), 0, 1000);
        if ($ids) { $pp = collection_people($pdo, $ids); $sp['people'] = array_values(array_filter(array_map(static fn($id) => $pp[$id] ?? null, $ids))); $sp['count'] ??= count(array_unique($sp['ids'])); if (($sp['count'] ?? 0) < count($sp['people'])) { $sp['count'] = count($sp['people']); } }
        unset($sp['ids']);
        return $sp;
    };
    // « les enfants du frère de ma mère », « né et mort à Lille », « laboureurs mais pas tisserands » : chaque morceau, dans l'ordre, puis réunis
    if ($suite && ($c = qs_compound($pdo, $question, $personId, $placeKey))) {
        if (!isset($c['_ask'])) { return $finish($people($c)); }
        $question = $c['_ask']; $personId = $c['_person']; $pre['notes'] = array_merge($pre['notes'], $c['_notes']); // « quand est né le père de la mère de … »
    }
    $rw = qp_rewrite($pdo, $question);
    $q = $rw['q']; if ($rw['person'] && !$personId) { $personId = $rw['person']; }
    $rw['notes'] = array_merge($pre['notes'], $rw['notes']);
    // « les enfants de ma sœur » : d'abord « ma sœur » (sur la personne de départ), puis le premier lien sur la personne trouvée
    if (!empty($rw['chain'])) {
        $c = $rw['chain'];
        if (function_exists('qi_fr') && !qi_fr() && ($rl = question_relation($pdo, $c['inner'], ' ' . strtolower(ascii_fold($c['inner'])) . ' ', (int) $c['root'])) && isset($rl['labels'][1])) { $c['said'] = i18n_t('{what} de {name}', ['what' => i18n_t($rl['labels'][1], ['n' => 1], 'parenté'), 'name' => (string) ($rl['name'] ?? '')]); }
        $in = ask_question_base($pdo, $c['inner'], (int) $c['root'], $placeKey);
        $ids = array_values(array_unique(array_map('intval', array_merge(array_column($in['people'] ?? [], 'id'), $in['_ids'] ?? []))));
        $one = count($ids) === 1 ? (qm_people($pdo)[$ids[0]] ?? null) : null;
        $name = $one ? qm_name($one) : '';
        if (!$one || qm_find_people($pdo, $name) !== [$ids[0]]) {
            // personne, ou plusieurs personnes (ou un homonyme) : la réponse sur « ma sœur » seulement, jamais une réponse sur « moi »
            if ($ids) { $in['answer'] = trim(($in['answer'] ?? '') . ' ' . i18n_t('Pour aller plus loin, pose la question avec le nom de la personne voulue.')); }
            $in['understood'] = array_merge([i18n_t('« {a} » cherché d’abord', ['a' => $c['said']])], $in['understood'] ?? []);
            $in['_via'] = 'suite'; // la réponse dit déjà où elle s'arrête
            return $finish($in);
        }
        $q = substr_replace($q, $name, (int) $c['start'], (int) $c['len']); $personId = $ids[0];
        $rw['notes'][] = i18n_t('« {a} » = {name}', ['a' => $c['said'], 'name' => $name]);
    }
    // « quand est né le père de Sophie Durand », « où est née ma mère » : d'abord cette personne, puis la question sur elle (pas sur Sophie, ni sur « moi »)
    if (preg_match('/^\W*(?:dis[- ]moi\s+|sais[- ]tu\s+)?(?:quand|o[uù]|en quelle ann[ée]e|(?:[àa] )?quel [âa]ge|combien de temps|(?:quelle est )?la date|date)(?![\p{L}])/iu', $q)
        && ($rel = question_relation($pdo, $q, ' ' . strtolower(ascii_fold($q)) . ' ', $personId)) && !empty($rel['person']) && !in_array($rel['relation'], ['ancestors_of', 'descendants'], true)
        && preg_match($spot = '/(?<![\p{L}])(?:(?:l[ea]s?|l[\'’]|une?)\s*(?:de|d[\'’]|du)(?![\p{L}])|(?:de|du|d[\'’])(?=\s*(?:$|[?.!,;]|(?:à|a|était|est|a été|n[ée]e?|morte?|mari[ée]e?)(?![\p{L}]))))/iu', $rel['rest'])) {
        $in = ask_question_base($pdo, 'les ' . $rel['labels'][1] . ' ' . question_de($rel['name']), (int) $rel['person'], $placeKey);
        $ids = array_values(array_unique(array_map('intval', array_merge(array_column($in['people'] ?? [], 'id'), $in['_ids'] ?? []))));
        $name = count($ids) === 1 && isset(qm_people($pdo)[$ids[0]]) ? qm_name(qm_people($pdo)[$ids[0]]) : '';
        if ($name === '' || qm_find_people($pdo, $name) !== [$ids[0]]) { $in['_via'] = 'suite'; return $finish($in); } // personne, plusieurs, ou un homonyme : la liste des proches, jamais une date fausse
        $rw['notes'][] = i18n_t('« {a} » = {name}', ['a' => function_exists('qi_fr') && !qi_fr() ? i18n_t('{what} de {name}', ['what' => i18n_t($rel['labels'][1], ['n' => 1], 'parenté'), 'name' => $rel['name']]) : $rel['labels'][0] . ' ' . question_de($rel['name']), 'name' => $name]);
        $q = (string) preg_replace($spot, addcslashes($name, '\\$'), $rel['rest'], 1); $personId = $ids[0];
    }
    // « les enfants de Petrus nés après le 1er janvier 1870 » : la parenté et le filtre des calculs, croisés
    if ($suite && ($c = qs_chain($pdo, $q, $personId, $placeKey, true))) { return $finish($people($c)); }
    if ($d = qp_direct($pdo, $q, $personId)) { return $finish($people($d)); }
    $neg = qp_negations($q);
    if ($neg['crit']) { $q = $neg['q']; }
    // OU / ET entre deux lieux, deux métiers ou deux années : une recherche par terme, réunies
    if ($or = qp_or_variants($pdo, $q)) {
        $parts = []; $err = null;
        foreach ($or['variants'] as $v) { try { $parts[] = ask_question_base($pdo, $v, $personId, $placeKey, $neg); } catch (RuntimeException $e) { $err = $e; } }
        if ($parts) {
            $ids = []; foreach ($parts as $p) { foreach ($p['people'] ?? [] as $x) { $ids[(int) $x['id']] = $x; } }
            if ($suite && qs_depth()) { $ids = array_flip(array_merge(...array_map(static fn($p) => $p['_ids'] ?? [], $parts))); }
            $u0 = $parts[0]['understood']; $u1 = $parts[1]['understood'] ?? $u0; $u = [];
            foreach ($u0 as $i => $x) { $u[] = is_string($x) && isset($u1[$i]) && $u1[$i] !== $x && is_string($u1[$i]) ? qp_join_labels($x, $u1[$i], $or['conn']) : $x; }
            $answer = preg_match('/\bcombien\b/', strtolower(ascii_fold($question))) ? (count($ids) === 1 ? i18n_t('1 fiche répond à la question.') : i18n_t('{n} fiches répondent à la question.', ['n' => count($ids)])) : '';
            $answer = trim($answer . ' ' . i18n_t('Réponse réunie : {a} {c} {b}.', ['a' => function_exists('qi_fr') && !qi_fr() ? qi_show($or['terms'][0]) : $or['terms'][0], 'b' => function_exists('qi_fr') && !qi_fr() ? qi_show($or['terms'][1]) : $or['terms'][1], 'c' => i18n_t($or['conn'] === 'ou' ? 'ou' : 'et')]));
            return $finish(['understood' => $u, 'answer' => $answer, 'criteria' => null, 'homonyms' => [], 'count' => count($ids), 'people' => array_values($ids), '_ids' => array_keys($ids), '_via' => 'or']);
        }
        if ($err) { throw $err; }
    }
    try { $r = ask_question_base($pdo, $q, $personId, $placeKey, $neg); }
    catch (RuntimeException $e) {
        // rien n'a été compris : second essai par le moteur de la recherche « à la française » (noms, particules, son)
        if (str_starts_with($e->getMessage(), 'Je n’ai pas compris la question') && !$neg['crit'] && ($s = qp_second($pdo, $q))) { return $finish($people($s)); }
        throw $e;
    }
    // garde-fou : un mot qui compte n'a pas été lu (une année, le mot après « à », « pas », « sans », « ou », un nom inconnu)
    if (!empty($r['_qtc']) && ($ign = qp_ignored($pdo, $q, $r['_qtc']))) {
        if (!$suite) { $r['answer'] = trim(($r['answer'] ?? '') . ' ' . i18n_t('Je n’ai pas tenu compte de : « {x} ».', ['x' => implode(', ', $ign)])); } // sinon dit par qs_finish, une seule fois
        $r['ignored'] = $ign;
    }
    unset($r['_qtc']);
    return $finish($r);
}

function ask_question_base(PDO $pdo, string $question, int $personId = 0, string $placeKey = '', array $extra = []): array
{
    // les questions qui demandent un calcul (lien de parenté, records, moyennes, fréquences, époques…) : lib/question_more.php
    if (function_exists('question_special') && ($sp = question_special($pdo, $question, $personId, $placeKey))) {
        $sp['_ids'] = isset($sp['ids']) ? array_values(array_unique(array_map('intval', $sp['ids']))) : null; $sp['_via'] = 'special'; // pour croiser les morceaux d'une question
        $ids = array_slice(array_values(array_unique($sp['ids'] ?? [])), 0, 1000);
        if ($ids) { $pp = function_exists('qs_depth') && qs_depth() ? [] : collection_people($pdo, $ids); $sp['people'] = array_values(array_filter(array_map(static fn($id) => $pp[$id] ?? null, $ids))); $sp['count'] = count(array_unique($sp['ids'])); }
        unset($sp['ids']);
        return $sp;
    }
    $extra = !empty($extra['crit']) ? $extra : [];
    $r = question_to_criteria($pdo, $question, $personId, $extra);
    if (!empty($r['ask'])) { // un prénom seul porté par plusieurs fiches : on demande laquelle
        $a = $r['ask'];
        $hom = array_map(static fn($id) => ['id' => (int) $id, 'name' => question_person_name($pdo, (int) $id), 'life' => person_life_years($pdo, (int) $id), 'chosen' => false], $a['ask']);
        return ['understood' => $r['understood'], 'answer' => i18n_t('Plusieurs fiches ont le prénom « {word} » : laquelle ? Choisis-la ci-dessus (« Répondre pour celle-ci »), ou écris aussi le nom de famille.', ['word' => $a['word']]),
            'criteria' => null, 'homonyms' => $hom, 'count' => 0, 'people' => [], 'rows' => [], 'facts' => [[i18n_t('Prénom'), $a['word']], [i18n_t('Fiches', [], 'records'), (string) count($hom)]]];
    }
    $crit = $r['criteria'];
    if (!empty($crit['same_birthday'])) { $ids = same_birthday_ids($pdo, (int) $crit['same_birthday']); }
    elseif (($fn = (string) ($crit['first_name'] ?? '')) !== '') {
        // le prénom : un mot entier, sans tenir compte des accents (« Louis » ne donne pas « Louise », « Therese » trouve « Thérèse »)
        $wanted = array_flip(question_first_name_ids($pdo, $fn, true));
        try { $ids = run_saved_search($pdo, ['first_name' => ''] + $crit); }
        catch (RuntimeException $_) { $ids = array_map('intval', $pdo->query('SELECT id FROM persons ORDER BY last_name COLLATE NOCASE, first_name COLLATE NOCASE')->fetchAll(PDO::FETCH_COLUMN)); }
        $ids = array_values(array_filter($ids, static fn($id) => isset($wanted[(int) $id])));
    } else { $ids = run_saved_search($pdo, $crit); }
    // les animaux ne comptent pas parmi les personnes (sauf si la question parle d'animaux, ou ne trouve qu'eux par leur nom : « qui est Rex »)
    $fold = ' ' . strtolower(ascii_fold($question)) . ' ';
    if ($ids && !(function_exists('qm_about_animals') && qm_about_animals($fold))) {
        $an = question_animal_ids($pdo, $ids);
        $named = ($crit['first_name'] ?? '') !== '' || ($crit['last_name'] ?? '') !== '';
        if ($an && !($named && count($an) === count($ids))) { $ids = array_values(array_diff($ids, $an)); }
    }
    // frères et sœurs : les pleins (mêmes parents) et les demi (un seul parent en commun) ; « demi-frères » ne garde que les demi
    $rel = $r['relation'] ?? null;
    $sibKind = []; $sibNote = '';
    if ($rel && $rel['relation'] === 'siblings') {
        $mine = h_parents($pdo, (int) $rel['person'], true);
        $kindOf = static function (int $sid) use ($pdo, $mine) {
            $theirs = h_parents($pdo, $sid, true); $common = array_values(array_intersect($mine, $theirs));
            if (count($mine) >= 2 && count($theirs) >= 2) { return count($common) >= 2 ? ['full'] : ['half', $common[0] ?? 0]; }
            return ['unknown', $common[0] ?? 0];
        };
        foreach ($ids as $sid) { $sibKind[$sid] = $kindOf((int) $sid); }
        if (!empty($rel['half'])) { $ids = array_values(array_filter($ids, static fn($sid) => $sibKind[$sid][0] === 'half')); }
        $nameOf = static fn(int $id) => question_person_name($pdo, $id);
        $gOf = static function (array $ids) use ($pdo) { if (!$ids) { return []; } return array_map('strval', $pdo->query('SELECT gender FROM persons WHERE id IN (' . implode(',', array_map('intval', $ids)) . ')')->fetchAll(PDO::FETCH_COLUMN)); };
        $by = static function (int $par) use ($pdo, $nameOf) { $g = $pdo->prepare('SELECT gender FROM persons WHERE id=?'); $g->execute([$par]); $x = (string) $g->fetchColumn(); return i18n_t($x === 'female' ? 'même mère : {name}' : ($x === 'male' ? 'même père : {name}' : 'parent en commun : {name}'), ['name' => $nameOf($par)]); };
        $half = array_values(array_filter($ids, static fn($sid) => $sibKind[$sid][0] === 'half'));
        $full = array_values(array_filter($ids, static fn($sid) => $sibKind[$sid][0] === 'full'));
        $unk = array_values(array_filter($ids, static fn($sid) => $sibKind[$sid][0] === 'unknown'));
        $halfList = implode(', ', array_map(static fn($sid) => $nameOf((int) $sid) . ' (' . $by((int) $sibKind[$sid][1]) . ')', $half));
        if (!empty($rel['half'])) { $sibNote = $half ? ' ' . $halfList . '.' : ''; }
        elseif ($half || ($unk && $full)) {
            $gw = static function (array $g, bool $plural) { $m = in_array('male', $g, true) || array_diff($g, ['male', 'female']); $f = in_array('female', $g, true); return $m && !$f ? ($plural ? 'demi-frères' : 'demi-frère') : (!$m && $f ? ($plural ? 'demi-sœurs' : 'demi-sœur') : ($plural ? 'demi-frères et demi-sœurs' : 'demi-frère ou demi-sœur')); };
            $parts = [];
            if ($full) { $parts[] = i18n_t('Mêmes parents : {list}.', ['list' => implode(', ', array_map($nameOf, $full))]); }
            if ($half) { $parts[] = (function_exists('qi_fr') && !qi_fr() ? i18n_t('{n} demi-frère(s) ou demi-sœur(s)', ['n' => count($half)]) : count($half) . ' ' . $gw($gOf($half), count($half) > 1)) . ' : ' . $halfList . '.'; }
            if ($unk) { $parts[] = i18n_t('Un seul parent connu, frère ou demi-frère ? {list}.', ['list' => implode(', ', array_map($nameOf, $unk))]); }
            $sibNote = ' ' . implode(' ', $parts);
        }
    }
    $people = function_exists('qs_depth') && qs_depth() ? [] : collection_people($pdo, array_slice($ids, 0, 1000)); // un morceau de question : les numéros suffisent
    $answer = '';
    if ($rel) { // une phrase de réponse : « Oui, 2 enfants. »
        [$one, $many] = $rel['labels'];
        $n = count($ids);
        $what = $n === 1 ? "1 {$one}" : "{$n} {$many}";
        $none = $rel['gender'] === 'female' || $rel['relation'] === 'godmothers' ? 'aucune' : 'aucun';
        $relIds = search_relatives($pdo, $rel['relation'], (int) $rel['person']);
        if ($relIds) { $relIds = array_values(array_diff($relIds, question_animal_ids($pdo, $relIds))); }
        if (!empty($rel['half'])) { $relIds = array_values(array_filter($relIds, static fn($sid) => (($sibKind[$sid] ?? null) ?: $kindOf((int) $sid))[0] === 'half')); }
        if ($rel['gender'] && $relIds) { $g = $pdo->prepare('SELECT count(*) FROM persons WHERE gender=? AND id IN (' . implode(',', array_map('intval', $relIds)) . ')'); $g->execute([$rel['gender']]); $all = (int) $g->fetchColumn(); }
        else { $all = count($relIds); }
        if (!$n && $all) { // il y en a, mais aucun ne répond aux autres critères de la question
            $answer = ($rel['yesno'] ? 'Non : ' : '') . "{$rel['name']} a " . ($all === 1 ? "1 {$rel['labels'][0]}" : "{$all} {$rel['labels'][1]}") . " dans l’arbre, mais {$none} ne répond aux autres critères de la question.";
        } else {
        if ($rel['yesno']) { $answer = $n ? "Oui, {$what}." : "Non : {$none} {$one} n’est connu" . ($none === 'aucune' ? 'e' : '') . " dans l’arbre pour {$rel['name']}."; }
        else { $answer = $n ? "{$rel['name']} : {$what}." : ucfirst($none) . " {$one} n’est connu" . ($none === 'aucune' ? 'e' : '') . " dans l’arbre pour {$rel['name']}."; }
        }
        if (function_exists('qi_fr') && !qi_fr()) { // 🌐 la réponse dans la langue de l'app (le mot de parenté au singulier ou au pluriel)
            $kin = static fn(int $k) => i18n_t($rel['labels'][1], ['n' => $k], 'parenté');
            $what = $n . ' ' . $kin($n);
            if (!$n && $all) { $answer = ($rel['yesno'] ? i18n_t('Non :') . ' ' : '') . i18n_t('{name} a {what} dans l’arbre, mais aucun ne répond aux autres critères de la question.', ['name' => $rel['name'], 'what' => $all . ' ' . $kin($all)]); }
            elseif ($rel['yesno']) { $answer = $n ? i18n_t('Oui, {what}.', ['what' => $what]) : i18n_t('Non : aucun {kin} connu dans l’arbre pour {name}.', ['kin' => $kin(1), 'name' => $rel['name']]); }
            else { $answer = $n ? i18n_t('{name} : {what}.', ['name' => $rel['name'], 'what' => $what]) : i18n_t('Aucun {kin} connu dans l’arbre pour {name}.', ['kin' => $kin(1), 'name' => $rel['name']]); }
        }
        if ($n) { $answer .= $sibNote; }
    }
    // Plusieurs fiches portent le nom cité : on les montre toutes, pour pouvoir répondre pour une autre
    $homonyms = [];
    foreach ($r['relation']['homonyms'] ?? [] as $hid) {
        $homonyms[] = ['id' => (int) $hid, 'name' => question_person_name($pdo, (int) $hid), 'life' => person_life_years($pdo, (int) $hid), 'chosen' => (int) $hid === (int) $r['relation']['person']];
    }
    if ($answer === '' && preg_match('/\bcombien\b/', strtolower(ascii_fold($question)))) { $answer = count($ids) === 1 ? i18n_t('1 fiche répond à la question.') : i18n_t('{n} fiches répondent à la question.', ['n' => count($ids)]); }
    // âge au mariage : les fiches mariées sans année de naissance ou de mariage n'ont pas pu être vérifiées (on le dit)
    $notes = [];
    if (function_exists('qf_age_unknown') && (($crit['marr_age_min'] ?? null) !== null || ($crit['marr_age_max'] ?? null) !== null)) {
        try {
            $wide = run_saved_search($pdo, ['marr_age_min' => null, 'marr_age_max' => null, 'married' => 'yes', 'first_name' => ''] + $crit);
            if (($crit['first_name'] ?? '') !== '') { $wanted ??= array_flip(question_first_name_ids($pdo, (string) $crit['first_name'], true)); $wide = array_values(array_filter($wide, static fn($id) => isset($wanted[(int) $id]))); }
            $unk = qf_age_unknown($pdo, $wide);
            if ($unk > 0) { $notes[] = $unk === 1 ? i18n_t('1 fiche sans date n’a pas pu être vérifiée pour l’âge au mariage (année de naissance ou de mariage inconnue).') : i18n_t('{n} fiches sans date n’ont pas pu être vérifiées pour l’âge au mariage (année de naissance ou de mariage inconnue).', ['n' => $unk]); }
        } catch (Throwable $_) {}
    }
    if (!empty($r['young'])) { $notes[] = i18n_t('« Jeunes » n’est pas assez précis pour un âge : écris par exemple « mariées avant 20 ans ».'); }
    if ($notes) { $answer = trim($answer . ' ' . implode(' ', $notes)); }
    return ['understood' => $r['understood'], 'answer' => $answer, 'criteria' => $r['criteria'], 'homonyms' => $homonyms, 'count' => count($ids), 'people' => array_values(array_filter(array_map(static fn($id) => $people[$id] ?? null, $ids))),
        '_ids' => array_values(array_map('intval', $ids)), '_via' => 'criteria', '_qtc' => ['criteria' => $r['criteria'], 'text' => $r['text'] ?? '', 'consumed' => $r['consumed'] ?? []]];
}

/* ─── 🗣️ Langues ─────────────────────────────────────────────────────── */

const LANGUAGES = ['français', 'latin', 'flamand', 'néerlandais', 'picard', 'wallon', 'breton', 'gallo', 'normand', 'occitan', 'gascon', 'provençal', 'limousin', 'auvergnat', 'languedocien', 'franco-provençal', 'savoyard', 'basque', 'catalan', 'corse', 'alsacien', 'francique lorrain', 'allemand', 'luxembourgeois', 'italien', 'piémontais', 'espagnol', 'portugais', 'anglais', 'irlandais', 'yiddish', 'hébreu', 'polonais', 'russe', 'arménien', 'grec', 'arabe', 'kabyle', 'turc', 'créole', 'vietnamien'];
const LANGUAGE_CERTAINTY = ['certain' => 'certain', 'probable' => 'probable', 'doute' => 'à vérifier (doute)'];

function lang_clean(string $l): string { return mb_strtolower(trim(preg_replace('/\s+/u', ' ', $l))); }

/** Langues propres à une personne, et celles qu'elle tient d'un ancêtre (sauf si elle le refuse explicitement). */
function person_languages_resolved(PDO $pdo, int $personId): array
{
    $own = $pdo->prepare('SELECT * FROM person_languages WHERE person_id=? ORDER BY id'); $own->execute([$personId]);
    $ownRows = $own->fetchAll();
    $flag = $pdo->prepare('SELECT no_inherited_language FROM persons WHERE id=?'); $flag->execute([$personId]);
    $noInherit = (int) $flag->fetchColumn();
    $inherited = [];
    if (!$noInherit) {
        $level = [$personId]; $seen = [$personId => true]; $depth = 0;
        while ($level && $depth < 15) {
            $next = [];
            foreach ($level as $pid) {
                foreach (h_parents($pdo, $pid) as $parent) {
                    if (isset($seen[$parent])) { continue; }
                    $seen[$parent] = true;
                    $s = $pdo->prepare("SELECT l.*, trim(p.first_name||' '||p.last_name) AS from_name FROM person_languages l JOIN persons p ON p.id=l.person_id WHERE l.person_id=? AND l.to_descendants=1");
                    $s->execute([$parent]);
                    $found = $s->fetchAll();
                    foreach ($found as $f) { $inherited[lang_clean($f['language'])] ??= $f + ['generations' => $depth + 1]; }
                    $blocked = (int) $pdo->query('SELECT no_inherited_language FROM persons WHERE id=' . (int) $parent)->fetchColumn();
                    if (!$found && !$blocked) { $next[] = $parent; }
                }
            }
            $level = $next; $depth++;
        }
    }
    foreach ($ownRows as $o) { unset($inherited[lang_clean($o['language'])]); }
    return ['own' => $ownRows, 'inherited' => array_values($inherited), 'no_inherited' => $noInherit];
}

function save_person_language(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $personId = safe_int($data['person_id'] ?? 0);
    h_person_exists($pdo, $personId);
    $lang = lang_clean(safe_text($data['language'] ?? ''));
    if ($lang === '') { throw new RuntimeException('Indique la langue.'); }
    $certainty = array_key_exists((string) ($data['certainty'] ?? ''), LANGUAGE_CERTAINTY) ? (string) $data['certainty'] : 'certain';
    $fields = [$personId, $lang, $certainty, !isset($data['to_descendants']) || !empty($data['to_descendants']) ? 1 : 0, h_long($data, 'note', 2000)];
    if ($id) { $pdo->prepare('UPDATE person_languages SET person_id=?, language=?, certainty=?, to_descendants=?, note=? WHERE id=?')->execute([...$fields, $id]); }
    else { $pdo->prepare('INSERT INTO person_languages(person_id, language, certainty, to_descendants, note) VALUES(?,?,?,?,?)')->execute($fields); $id = (int) $pdo->lastInsertId(); }
    log_change($pdo, 'person', $personId, 'update', 'Langue parlée : ' . $lang);
    return ['id' => $id];
}

function delete_person_language(PDO $pdo, array $data): array
{
    $pdo->prepare('DELETE FROM person_languages WHERE id=?')->execute([safe_int($data['id'] ?? 0)]);
    return ['ok' => true];
}

function set_no_inherited_language(PDO $pdo, array $data): array
{
    $pdo->prepare('UPDATE persons SET no_inherited_language=? WHERE id=?')->execute([!empty($data['value']) ? 1 : 0, safe_int($data['person_id'] ?? 0)]);
    return ['ok' => true];
}

/** Langues d'un acte (événement) ou d'un document (média) : la liste envoyée remplace l'ancienne. */
function save_record_languages(PDO $pdo, array $data): array
{
    $type = ($data['entity_type'] ?? '') === 'media' ? 'media' : 'event';
    $id = safe_int($data['entity_id'] ?? 0);
    if (!$id) { throw new RuntimeException('Acte ou document manquant'); }
    $pdo->prepare('DELETE FROM record_languages WHERE entity_type=? AND entity_id=?')->execute([$type, $id]);
    $ins = $pdo->prepare('INSERT OR IGNORE INTO record_languages(entity_type, entity_id, language, certainty) VALUES(?,?,?,?)');
    foreach (is_array($data['languages'] ?? null) ? $data['languages'] : [] as $l) {
        $lang = lang_clean(safe_text(is_array($l) ? ($l['language'] ?? '') : $l));
        if ($lang === '') { continue; }
        $cert = is_array($l) && array_key_exists((string) ($l['certainty'] ?? ''), LANGUAGE_CERTAINTY) ? (string) $l['certainty'] : 'certain';
        $ins->execute([$type, $id, $lang, $cert]);
    }
    return ['ok' => true, 'languages' => record_languages_for($pdo, $type, [$id])[$id] ?? []];
}

function record_languages_for(PDO $pdo, string $type, array $ids): array
{
    $ids = array_values(array_filter(array_map('intval', $ids)));
    if (!$ids) { return []; }
    $s = $pdo->prepare('SELECT entity_id, language, certainty FROM record_languages WHERE entity_type=? AND entity_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ') ORDER BY id');
    $s->execute([$type, ...$ids]);
    $out = [];
    foreach ($s->fetchAll() as $r) { $out[(int) $r['entity_id']][] = ['language' => $r['language'], 'certainty' => $r['certainty']]; }
    return $out;
}

/**
 * Vue d'ensemble : chaque langue, les personnes qui la parlaient (déclarées ou par héritage) et leur lieu de naissance
 * (pour la carte), puis les actes et documents par langue.
 */
function languages_overview(PDO $pdo): array
{
    $declared = nd_names_rows($pdo, $pdo->query("SELECT l.*, trim(p.first_name||' '||p.last_name) AS person_name FROM person_languages l JOIN persons p ON p.id=l.person_id ORDER BY l.language")->fetchAll(), ['person_name' => 'person_id']); // ✍️ Noms et dates
    $speakers = [];
    $blocked = array_fill_keys(array_map('intval', $pdo->query('SELECT id FROM persons WHERE no_inherited_language=1')->fetchAll(PDO::FETCH_COLUMN)), true);
    $own = [];
    foreach ($declared as $d) { if ((int) $d['to_descendants']) { $own[(int) $d['person_id']][lang_clean($d['language'])] = true; } }
    foreach ($declared as $d) {
        $lang = lang_clean($d['language']);
        $speakers[$lang][(int) $d['person_id']] = ['how' => 'déclaré', 'certainty' => $d['certainty']];
        if (!(int) $d['to_descendants']) { continue; }
        $level = [(int) $d['person_id']]; $depth = 0;
        while ($level && $depth < 15) {
            $next = [];
            foreach (h_children($pdo, $level) as $child) {
                if (isset($speakers[$lang][$child]) || isset($blocked[$child])) { continue; }
                $speakers[$lang][$child] = ['how' => 'hérité ' . i18n_fr_de($d['person_name']), 'certainty' => $d['certainty']];
                if (empty($own[$child])) { $next[] = $child; }
            }
            $level = $next; $depth++;
        }
    }
    $allIds = [];
    foreach ($speakers as $list) { $allIds = [...$allIds, ...array_keys($list)]; }
    $allIds = array_values(array_unique($allIds));
    $places = [];
    foreach (array_chunk($allIds, 400) as $chunk) {
        $marks = implode(',', array_fill(0, count($chunk), '?'));
        $s = $pdo->prepare("SELECT e.person_id, pl.name, pl.latitude, pl.longitude FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id
            WHERE e.person_id IN ($marks) AND t.gedcom_tag IN ('BIRT','CHR','BAPM','RESI') AND pl.latitude IS NOT NULL ORDER BY t.gedcom_tag='BIRT' DESC, t.gedcom_tag='CHR' DESC");
        $s->execute($chunk);
        foreach ($s->fetchAll() as $r) { $places[(int) $r['person_id']] ??= ['place' => $r['name'], 'lat' => (float) $r['latitude'], 'lon' => (float) $r['longitude']]; }
    }
    $people = collection_people($pdo, $allIds);
    $langs = [];
    foreach ($speakers as $lang => $list) {
        $rows = [];
        foreach ($list as $pid => $info) { if (isset($people[$pid])) { $rows[] = ['person' => $people[$pid]] + $info + ['place' => $places[$pid] ?? null]; } }
        $langs[] = ['language' => $lang, 'people' => $rows, 'declared' => count(array_filter($rows, static fn($r) => $r['how'] === 'déclaré'))];
    }
    usort($langs, static fn($a, $b) => count($b['people']) <=> count($a['people']));
    $records = $pdo->query("SELECT rl.*, CASE WHEN rl.entity_type='event' THEN (SELECT t.label||' — '||COALESCE(e.date_text,'')||' — '||COALESCE((SELECT trim(p.first_name||' '||p.last_name) FROM persons p WHERE p.id=e.person_id),'') FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.id=rl.entity_id)
        ELSE (SELECT title FROM media WHERE id=rl.entity_id) END AS label,
        CASE WHEN rl.entity_type='event' THEN (SELECT person_id FROM events WHERE id=rl.entity_id) END AS person_id FROM record_languages rl ORDER BY rl.language, rl.entity_type")->fetchAll();
    return ['languages' => $langs, 'records' => $records, 'catalog' => LANGUAGES, 'certainties' => LANGUAGE_CERTAINTY];
}

/* ─── 🔗 Liens « @Jean Dupont » et rubrique « Cité dans » ─────────────── */

/** Tous les textes qui citent cette fiche par un lien « @[Nom|id] ». */
function person_mentions(PDO $pdo, int $personId): array
{
    $needle = '%@[%|' . $personId . ']%'; // un vrai lien « @[Nom|id] », pas n'importe quel « |12] »
    $out = [];
    $snip = static function (string $text) use ($personId): string {
        $pos = strpos($text, '|' . $personId . ']');
        $start = max(0, (int) $pos - 90);
        return ($start ? '… ' : '') . trim(mb_strcut($text, $start, 220)) . ' …';
    };
    $s = $pdo->prepare("SELECT n.id, n.entity_type, n.entity_id, n.title, n.body FROM notes n WHERE n.body LIKE ? OR n.title LIKE ?"); $s->execute([$needle, $needle]);
    foreach ($s->fetchAll() as $r) {
        $owner = $r['entity_type'] === 'person' ? (int) $r['entity_id'] : ($r['entity_type'] === 'event' ? (int) $pdo->query('SELECT person_id FROM events WHERE id=' . (int) $r['entity_id'])->fetchColumn() : 0);
        if ($owner === $personId) { continue; }
        $out[] = ['kind' => 'note', 'label' => 'Note' . ($r['title'] ? ' « ' . $r['title'] . ' »' : '') . ($owner ? ' ' . i18n_fr_de(question_person_name($pdo, $owner)) : ''), 'person_id' => $owner ?: null, 'snippet' => $snip((string) $r['body'])];
    }
    $s = $pdo->prepare('SELECT id, title, transcription FROM media WHERE transcription LIKE ?'); $s->execute([$needle]);
    foreach ($s->fetchAll() as $r) { $out[] = ['kind' => 'transcription', 'label' => 'Transcription « ' . ($r['title'] ?: 'sans titre') . ' »', 'media_id' => (int) $r['id'], 'snippet' => $snip((string) $r['transcription'])]; }
    $s = $pdo->prepare("SELECT e.id, e.person_id, e.description, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.description LIKE ? AND COALESCE(e.person_id,0)<>?"); $s->execute([$needle, $personId]);
    foreach ($s->fetchAll() as $r) { $out[] = ['kind' => 'event', 'label' => $r['label'] . ($r['person_id'] ? ' ' . i18n_fr_de(question_person_name($pdo, (int) $r['person_id'])) : ''), 'person_id' => $r['person_id'] ? (int) $r['person_id'] : null, 'snippet' => $snip((string) $r['description'])]; }
    $s = $pdo->prepare("SELECT id, title, person_id, question, known_facts, documents FROM investigations WHERE question LIKE ? OR known_facts LIKE ? OR documents LIKE ?"); $s->execute([$needle, $needle, $needle]);
    foreach ($s->fetchAll() as $r) { $out[] = ['kind' => 'investigation', 'label' => 'Enquête « ' . $r['title'] . ' »', 'investigation_id' => (int) $r['id'], 'snippet' => $snip($r['question'] . ' ' . $r['known_facts'] . ' ' . $r['documents'])]; }
    $s = $pdo->prepare("SELECT id, title, notes FROM investigation_items WHERE notes LIKE ?"); $s->execute([$needle]);
    foreach ($s->fetchAll() as $r) { $out[] = ['kind' => 'investigation', 'label' => 'Piste d’enquête « ' . $r['title'] . ' »', 'snippet' => $snip((string) $r['notes'])]; }
    if (db_table_exists($pdo, 'i2a_wiki')) { require_once __DIR__ . '/inattendues_2a.php'; array_push($out, ...i2a_wiki_mentions($pdo, $personId)); } // 📚 les pages du wiki de la famille (lib/inattendues_2a.php)
    return $out;
}

/* ─── 📚 Citations de sources détaillées ─────────────────────────────── */

const CITATION_FIELDS = ['archive', 'commune', 'register', 'years', 'cote', 'view', 'view_total', 'act', 'view_url'];

function citation_from(array $data): array
{
    $c = [];
    foreach (CITATION_FIELDS as $f) { $v = safe_text($data['citation_' . $f] ?? ''); if ($v !== '') { $c[$f] = $v; } }
    if (isset($c['view_url']) && !preg_match('#^https?://#i', $c['view_url'])) { unset($c['view_url']); }
    return $c;
}

/** « AD Nord, Halluin, naissances 1802-1812, 3 E 12345, vue 87/240, acte n° 45 » : toujours le même ordre. */
function citation_reference(array $c): string
{
    $parts = [];
    foreach (['archive', 'commune'] as $f) { if (!empty($c[$f])) { $parts[] = $c[$f]; } }
    $reg = trim(($c['register'] ?? '') . ' ' . ($c['years'] ?? ''));
    if ($reg !== '') { $parts[] = $reg; }
    if (!empty($c['cote'])) { $parts[] = $c['cote']; }
    if (!empty($c['view'])) { $parts[] = 'vue ' . $c['view'] . (!empty($c['view_total']) ? '/' . $c['view_total'] : ''); }
    if (!empty($c['act'])) { $parts[] = 'acte n° ' . preg_replace('/^(n°|no|n)\s*/i', '', $c['act']); }
    return implode(', ', $parts);
}

/** Après l'ajout ou la modification d'une citation : référence rédigée dans « page », détail gardé à part. */
function store_citation(PDO $pdo, int $linkId, array $data): void
{
    $c = citation_from($data);
    if (!$linkId) { return; }
    $prev = $pdo->prepare('SELECT citation_json FROM source_links WHERE id=?'); $prev->execute([$linkId]);
    $old = json_decode((string) $prev->fetchColumn(), true);
    // 🖼 l'image de l'acte (lib/saisie_acte.php) : choisie dans la fenêtre (citation_media_id), sinon gardée telle quelle
    $media = array_key_exists('citation_media_id', $data) ? safe_int($data['citation_media_id']) : (is_array($old) ? (int) ($old['media_id'] ?? 0) : 0);
    if ($media > 0 && record_exists($pdo, 'media', $media)) { $c['media_id'] = $media; }
    if (is_array($old) && !empty($old['doc_page'])) { $c['doc_page'] = (int) $old['doc_page']; } // 📄 « Voir la page » d’un document lu (lib/ranger_dest.php) : gardé quand on corrige la source
    if (!$c) { $pdo->prepare("UPDATE source_links SET citation_json='' WHERE id=?")->execute([$linkId]); return; }
    $ref = citation_reference($c);
    $page = safe_text($data['page'] ?? '');
    $oldRef = is_array($old) ? citation_reference($old) : '';
    $pdo->prepare('UPDATE source_links SET citation_json=?, page=? WHERE id=?')->execute([json_encode($c, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ($page === '' || $page === $oldRef) ? $ref : $page, $linkId]);
}

/* ─── 🤝 Demandes d'entraide ──────────────────────────────────────────── */

const HELP_TARGETS = ['parents' => 'ses parents', 'birth' => 'sa naissance (date et lieu)', 'baptism' => 'son baptême', 'marriage' => 'son mariage', 'death' => 'son décès (date et lieu)', 'origin' => 'son origine (d’où venait la famille)', 'place_photo' => 'où a été prise une image (📍 Images de lieux)', 'other' => 'autre chose'];
/** Même chose, dans une phrase : « Je cherche les parents de Jean Dupont ». */
const HELP_TARGETS_SENTENCE = ['parents' => 'les parents', 'birth' => 'la naissance (date et lieu)', 'baptism' => 'le baptême', 'marriage' => 'le mariage', 'death' => 'le décès (date et lieu)', 'origin' => 'l’origine de la famille', 'place_photo' => 'le lieu d’une image', 'other' => 'des informations sur'];
const HELP_STATUSES = ['draft' => 'Brouillon', 'posted' => 'Publiée', 'answered' => 'Réponse reçue', 'solved' => 'Résolue', 'abandoned' => 'Abandonnée'];

/** Ce qu'on sait (avec les sources), ce qu'on cherche, ce qui a été essayé : de quoi rédiger le message. */
function help_request_facts(PDO $pdo, int $personId): array
{
    $p = collection_people($pdo, [$personId])[$personId] ?? null;
    if (!$p) { throw new RuntimeException('Personne introuvable'); }
    $ev = $pdo->prepare("SELECT e.id, e.date_text, e.year, t.label, t.gedcom_tag, pl.name AS place, pl.county, pl.country,
            (SELECT group_concat(s.title || CASE WHEN COALESCE(sl.page,'')<>'' THEN ' (' || sl.page || ')' ELSE '' END, ' ; ') FROM source_links sl JOIN sources s ON s.id=sl.source_record_id WHERE sl.entity_type='event' AND sl.entity_id=e.id) AS sources
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE e.person_id=? OR e.family_id IN (SELECT id FROM families WHERE partner1_id=? OR partner2_id=?) ORDER BY COALESCE(e.year, 9999), e.id");
    $ev->execute([$personId, $personId, $personId]);
    $events = $ev->fetchAll();
    $rel = static function (array $ids) use ($pdo): array { return array_values(collection_people($pdo, $ids)); };
    $parents = $rel(h_parents($pdo, $personId));
    $sp = $pdo->prepare('SELECT CASE WHEN partner1_id=? THEN partner2_id ELSE partner1_id END FROM families WHERE (partner1_id=? OR partner2_id=?)'); $sp->execute([$personId, $personId, $personId]);
    $spouses = $rel(array_filter(array_map('intval', $sp->fetchAll(PDO::FETCH_COLUMN))));
    $children = $rel(h_children($pdo, [$personId]));
    $inv = $pdo->prepare("SELECT i.*, (SELECT group_concat(it.title || CASE WHEN COALESCE(it.notes,'')<>'' THEN ' : ' || it.notes ELSE '' END, '\n') FROM investigation_items it WHERE it.investigation_id=i.id) AS items
        FROM investigations i WHERE i.person_id=? OR i.id IN (SELECT investigation_id FROM investigation_persons WHERE person_id=?) ORDER BY i.updated_at DESC");
    try { $inv->execute([$personId, $personId]); $investigations = $inv->fetchAll(); }
    catch (Throwable $_) { $inv = $pdo->prepare('SELECT i.*, NULL AS items FROM investigations i WHERE i.person_id=?'); $inv->execute([$personId]); $investigations = $inv->fetchAll(); }
    $ps = $pdo->prepare("SELECT s.title, sl.page FROM source_links sl JOIN sources s ON s.id=sl.source_record_id WHERE sl.entity_type='person' AND sl.entity_id=?"); $ps->execute([$personId]);
    return ['person' => $p, 'events' => $events, 'parents' => $parents, 'spouses' => $spouses, 'children' => $children, 'investigations' => $investigations, 'person_sources' => $ps->fetchAll()];
}

/** Message prêt à copier : forum (long), Geneanet (moyen), Facebook (court). */
function help_request_message(PDO $pdo, int $personId, string $target, string $question, string $format): string
{
    $f = help_request_facts($pdo, $personId);
    $name = static fn(array $p): string => trim(($p['first_name'] ?? '') . ' ' . ($p['last_name'] ?? ''));
    $years = static fn(array $p): string => ($p['birth_year'] || $p['death_year']) ? ' (' . ($p['birth_year'] ?: '?') . '-' . ($p['death_year'] ?: '?') . ')' : '';
    $who = $name($f['person']) . $years($f['person']);
    $places = array_values(array_unique(array_filter(array_map(static fn($e) => $e['place'] ? $e['place'] . ($e['county'] ? ' (' . $e['county'] . ')' : '') : '', $f['events']))));
    $what = HELP_TARGETS_SENTENCE[$target] ?? 'des informations sur';
    $want = $question !== '' ? $question : 'Je cherche ' . $what . (str_ends_with($what, ' sur') ? ' ' : ' de ') . $name($f['person']) . '.';
    $known = [];
    foreach ($f['events'] as $e) {
        $line = $e['label'] . ' : ' . trim(($e['date_text'] ?: ($e['year'] ?: 'date inconnue')) . ($e['place'] ? ' à ' . $e['place'] . ($e['county'] ? ' (' . $e['county'] . ')' : '') : ''));
        if ($format !== 'facebook' && $e['sources']) { $line .= ' — source : ' . $e['sources']; }
        $known[] = $line;
    }
    // message destiné à être publié (forum, réseaux) : jamais de vivants ni de fiches confidentielles
    $shown = static fn(array $p): bool => ($p['living_status'] ?? '') !== 'living' && empty($p['is_private']);
    foreach ([['Parents', $f['parents']], ['Conjoint(s)', $f['spouses']], ['Enfants', $f['children']]] as [$label, $list]) {
        $list = array_values(array_filter($list, $shown));
        if ($list) { $known[] = $label . ' : ' . implode(', ', array_map(static fn($p) => $name($p) . $years($p), array_slice($list, 0, 8))); }
    }
    if ($format !== 'facebook') { foreach ($f['person_sources'] as $s) { $known[] = 'Source : ' . $s['title'] . ($s['page'] ? ' (' . $s['page'] . ')' : ''); } }
    $tried = [];
    foreach ($f['investigations'] as $i) {
        if ($i['documents']) { $tried[] = trim((string) $i['documents']); }
        foreach (array_filter(explode("\n", (string) $i['items'])) as $it) { $tried[] = $it; }
    }
    $tried = array_values(array_unique(array_filter(array_map('trim', $tried))));
    $title = ($format === 'facebook' ? '🔎 ' : '') . 'Recherche : ' . rtrim(str_replace(' sur', '', $what)) . ' — ' . $who . ($places ? ' — ' . $places[0] : '');
    $bullet = $format === 'facebook' ? '• ' : '- ';
    $out = [$title, ''];
    $out[] = 'Bonjour à toutes et à tous,';
    $out[] = '';
    $out[] = $want;
    $out[] = '';
    $out[] = $format === 'facebook' ? '📌 Ce que je sais :' : 'Ce que je sais :';
    foreach (array_slice($known, 0, $format === 'facebook' ? 8 : 40) as $k) { $out[] = $bullet . $k; }
    if ($tried) {
        $out[] = '';
        $out[] = $format === 'facebook' ? '✅ Déjà consulté :' : 'Ce que j’ai déjà consulté ou essayé :';
        foreach (array_slice($tried, 0, $format === 'facebook' ? 6 : 30) as $t) { $out[] = $bullet . preg_replace('/\s+/u', ' ', $t); }
    }
    $out[] = '';
    $out[] = $format === 'facebook' ? '🙏 Merci d’avance pour vos pistes !' : 'Toute piste (registre, cote, commune voisine, relevé) sera la bienvenue. Merci d’avance pour votre aide !';
    return implode("\n", $out);
}

function help_requests_data(PDO $pdo, string $status = 'open'): array
{
    $where = match ($status) { 'closed' => "WHERE h.status IN ('solved','abandoned')", 'all' => '', default => "WHERE h.status NOT IN ('solved','abandoned')" };
    $rows = nd_names_rows($pdo, $pdo->query("SELECT h.*, trim(p.first_name||' '||p.last_name) AS person_name FROM help_requests h LEFT JOIN persons p ON p.id=h.person_id {$where} ORDER BY h.updated_at DESC")->fetchAll(), ['person_name' => 'person_id']); // ✍️ Noms et dates
    $counts = $pdo->query("SELECT sum(CASE WHEN status IN ('solved','abandoned') THEN 0 ELSE 1 END) AS open, sum(CASE WHEN status IN ('solved','abandoned') THEN 1 ELSE 0 END) AS closed FROM help_requests")->fetch();
    $rows = with_labels($pdo, 'help_request', $rows);
    $media = heritage_media($pdo, 'help_request', array_column($rows, 'id')); // 📍 la photo d'une demande « où a été prise cette image ? » (lib/place_photos.php)
    foreach ($rows as &$r) { $r['media'] = $media[(int) $r['id']] ?? []; }
    unset($r);
    return ['requests' => $rows, 'counts' => ['open' => (int) ($counts['open'] ?? 0), 'closed' => (int) ($counts['closed'] ?? 0)], 'targets' => HELP_TARGETS, 'statuses' => i18n_sens(HELP_STATUSES, ['posted' => 'posted'])];
}

function save_help_request(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $personId = safe_int($data['person_id'] ?? 0) ?: null;
    $target = array_key_exists((string) ($data['target'] ?? ''), HELP_TARGETS) ? (string) $data['target'] : 'other';
    $status = array_key_exists((string) ($data['status'] ?? ''), HELP_STATUSES) ? (string) $data['status'] : 'draft';
    $url = safe_text($data['posted_url'] ?? '');
    if ($url !== '' && !preg_match('#^https?://#i', $url)) { $url = ''; }
    $fields = [$personId, $target, h_long($data, 'question', 4000), h_long($data, 'message', 40000), $status, safe_text($data['posted_where'] ?? ''), $url, h_long($data, 'answer', 20000)];
    if ($id) { $pdo->prepare('UPDATE help_requests SET person_id=?, target=?, question=?, message=?, status=?, posted_where=?, posted_url=?, answer=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$fields, $id]); }
    else { $pdo->prepare('INSERT INTO help_requests(person_id, target, question, message, status, posted_where, posted_url, answer) VALUES(?,?,?,?,?,?,?,?)')->execute($fields); $id = (int) $pdo->lastInsertId(); }
    return ['id' => $id];
}

function delete_help_request(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    undo_keep($pdo, 'help_request', $id, 'Demande d’entraide supprimée', [['help_requests', 'id=?', [$id]]]); // ↶ Annuler (H7) ; ses étiquettes restent rattachées au même numéro
    $pdo->prepare('DELETE FROM help_requests WHERE id=?')->execute([$id]);
    return ['ok' => true];
}
