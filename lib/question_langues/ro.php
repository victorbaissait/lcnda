<?php
declare(strict_types=1);

/**
 * 🇷🇴 Le roumain pour « Poser une question » (contrat : LISEZMOI.md à côté).
 *  - l'article est collé au nom : « copil, copilul, copiii, copiilor », « brutar, brutarii » : toutes les formes sont données ;
 *  - le génitif : « copiii lui Petrus Mazaud », « mătușile Sophiei Durand », « un fiu al lui… » : « lui » et « al / a / ai / ale lui » = « de » ;
 *  - « meu, mea, mei, mele » suit le nom (« bunicii mei materni ») : remis devant (« mes grands-parents maternels ») par « prepare »,
 *    comme les liens enchaînés (« fratele tatălui meu » → « frères de mes pères ») ;
 *  - « mai » = le mois de mai, mais surtout « plus » (« cel mai vechi ») : « prepare » écrit « maiu » quand c'est le mois ;
 *  - ș et ț avec virgule ou avec cédille (anciens claviers), ou sans signe : lus pareil ; l'écriture d'avant 1993 (« cînd », « vîrsta »)
 *    et le trait d'union oublié (« sa născut », « sau născut ») : remis par « prepare » ;
 *  - le roumain partage beaucoup de mots avec l'italien, l'espagnol, le portugais, le français et l'anglais (« mama », « data », « luna »,
 *    « care », « este », « fin »…) : ceux-là sont dans les dernières lignes de « rules », qui ne comptent pas pour reconnaître la
 *    langue ; « words » et « markers » ne gardent que des mots bien roumains, ou déjà connus de la langue qui les partage.
 */
return [
    'name' => 'roumain',
    'near' => [],
    'markers' => 'cand unde cati cate nascut nascuta nascuti nascute murit decedat decedata decedati decedate casatorit casatorita casatoriti casatorite botezat botezata botezati ingropat inmormantat'
        . ' stramos stramosul stramosi stramosii stramosilor copii copiii copil copilul copiilor fiul fiii fiica fiice fiicele parinti parintii parintilor fratii fratele surori surorile bunici bunicii bunicul bunicile'
        . ' strabunici strabunicii strabunicul nepoti nepotii nepotul nepoata unchi unchiul unchii matusi matusile matusa verii verisori verisorii verisoarele sotia sotul nevasta nasul nasii cumnatii finii'
        . ' femei femeile barbati barbatii persoane persoanele oameni sunt erau avea aveau avut pentru intre inainte dupa si-a varsta secolul secolului anul anului viata razboi razboiul meseria meserie meserii'
        . ' ocupatie niciodata frecvent frecvente frecventa frecventi prenume prenumele numele casatorie nastere nasterii decesului',

    // des tournures qui ne sont que roumaines, avec des mots qui existent ailleurs (« ciné », « care », « fara », « lui », « trait », « frate »…)
    // et qui, seuls, ne comptent donc pas : motif → points
    'detect' => [
        '/(?<![\p{L}])(?i:mam[aă]|mamei|tat[aă]|tatei|na[sșş][aăe]?i?|fat[aă]|fete|fetei|nor[aă]|v[aă]r|veri|fin[aă]?|frate|sor[aă]|so[tțţ]) lui \p{Lu}/u' => 2,
        '/(?<![\p{L}])f[aă]r[aă] (?:dat[aăe] |deces|p[aă]rin|surs|copi|meseri|ocupa|profesi|c[aă]s[aă]tor|urma[sșş]|na[sșş]ter|nume|nici)/iu' => 2,
        '/(?:^|[ "])cine (?:(?:a|au) \p{L}+t(?![\p{L}])|e |este |era|sunt |s-au? |are |ave|nu |mai |din|locui|tr[aă]|lucr|purt|poart|se |[iî]|mi-)/iu' => 2,
        '/(?<![\p{L}])care (?:nu |este |e |sunt |era|au |a |s-au? |are |ave|dintre |mai |locui|tr[aă]i|se |[iî]mi )/iu' => 1,
        '/(?<![\p{L}\'’-])(?:fără|[șş]i|să|că|dacă|până|to[țţ]i|toată|ace[șş]ti|câ[țţ]i|câtă)(?![\p{L}])/iu' => 1, // jamais « tout mot avec ă, ș, ț » : « nés à timișoara », « enfants de mureșanu » restent français
        '/(?<![\p{L}])(?:str[aă]mo[sșş]|ce v[aâ]rst[aă]|mor[țţ]i|adul[țţ]i|po[șş]ta[șş]|pe la (?=1\d{3}|sf[aâ]r|[iî]nceput|jum[aă]t|mijloc))/iu' => 2, // « morți » : pas l'italien « morti »
        '/(?<![\p{L}])s[ -]?au? (?:nu )?(?:n[aă]scut|(?:re)?c[aă]s[aă]torit|m[aă]ritat|[iî]nsurat|cununat|botezat)(?![\p{L}])/iu' => 2, // « s-a născut », « sa nascut »
        '/(?<![\p{L}])(?:cî(?:nd|te|t[aă]?|[tțţ]i)|cind|v[iî]rst\p{L}*|sînt|b[aă]trîn\p{L}*)(?![\p{L}])/iu' => 1, // l'écriture d'avant 1993
        '/(?<![\p{L}])c[aâ](?:te|[tțţ]i|t[aă]) (?=\p{L})/iu' => 1,
        '/(?:^|[ "])(?:are|avea|au) (?:[\p{L}\'’-]+ ){1,5}(?:un |o )?(?:copii|copil|fra[tțţ]i|frate|surori|sor[aă]|p[aă]rin[tțţ]i|bunici|nepo[tțţ]i|veri|unchi|m[aă]tu[sșş]i|so[tțţ]ie|so[tțţ]|nevast[aă])(?![\p{L}])/iu' => 2,
        '/(?:^|[ "])(?:era|erau|a fost|au fost) (?:[\p{L}\'’-]+ ){0,5}(?:plugar|morar|rotar|pitar|pescar|selar|funar|vacar|marinar|gardian|proprietar|primar|comerciant|agricultor|b[aă]can|po[sșş]ta[sșş])i?(?![\p{L}])/iu' => 2,
        '/(?<![\p{L}])mea(?![\p{L}])(?! culpa)/iu' => 1,
        '/(?<![\p{L}])din (?=\p{Lu}\p{Ll}|familia|arbore|partea|sec|anii|anul|\d)/u' => 1,
        '/(?<![\p{L}])(?:a|au) tr[aă]it(?![\p{L}])(?! (?:[aà]|aux?) )/iu' => 1, // pas « a trait à »
        '/(?<![\p{L}])(?:v[aâ]rst[aă] medi(?:e|an[aă])|v[aâ]rstei medii|[iî]n medie)(?![\p{L}])/iu' => 1,
        '/(?<![\p{L}])(?:al|ai|ale) lui (?=\p{Lu})/u' => 1,
        '/(?<![\p{L}])\p{L}{2,}(?:ii|ile|ele|ul|a) lui (?=\p{Lu})/u' => 1, // un nom avec son article : « verii lui Jean »
        '/(?<![\p{L}])(?:rud[aă]|rude|[iî]nrudi[tțţ][aăie]?) cu /iu' => 2,
        '/(?<![\p{L}])nu (?:are|au|avea|aveau) (?:o )?dat[aă](?![\p{L}])/iu' => 1,
        '/(?<![\p{L}])al [ivx]{1,5}-?lea(?![\p{L}])/iu' => 2,
        '/(?<![\p{L}])(?:str[aă])?bunic\p{L}* (?:me[aui] |mele )?(?:matern|patern)/iu' => 1,
    ],

    /* ═════ les tournures, les plus longues d'abord (sans accents ; « meu / mea / mei / mele » déjà remis devant le nom) ═════ */
    'rules' => static function (string $Y, string $N, string $months): array {
        $an = '(?:anul(?:ui)? |anii |lui )?' . $Y; // « 1850 », « anul 1850 », « în jurul anului 1850 »
        $my = '(?:meu |mea |mei |mele )?';
        $end = '(?=\s*[?!.]*\s*$)';
        $moarte = '(?:deces(?:ul|ului)?|mort(?:ii|ea)|moarte[a]?)';
        $nunta = '(?:(?:prim[ae] )?casatori(?:e|a|ei|i)|nunt(?:a|ii|i)|cununi(?:e|a|ei)|mariaj(?:ul|ului)?)';
        $nastere = '(?:naster(?:e|ea|ii))';
        $nu = '(?:care )?(?:fara|nu (?:are|au|avea|aveau)|n-(?:are|au)|nu li se cunoaste|nu se cunoaste)';
        $o = '(?: o| vreo| nicio)?';
        // « bunicii din partea tatălui », « dinspre mamă », « pe linie maternă », « bunica maternă »
        $tata = '(?:patern(?:i|a|e|ul|ei|ilor|elor)?|(?:din|de) partea (?:lui )?' . $my . 'tat(?:alui|ei|a)|(?:din|dinspre|dupa|despre|de pe) tata|(?:pe|din|de pe) linie paterna)';
        $mama = '(?:matern(?:i|a|e|ul|ei|ilor|elor)?|(?:din|de) partea (?:lui )?' . $my . 'mam(?:ei|a)|(?:din|dinspre|dupa|despre|de pe) mama|(?:pe|din|de pe) linie materna)';
        $razboi = 'razboi(?:ul(?:ui)?)?';
        // « a patra generație », « generația a 4-a », « generația 4 » : la 4e génération
        $gen = [];
        foreach (['doua', 'treia', 'patra', 'cincea', 'sasea', 'saptea', 'opta', 'noua', 'zecea'] as $i => $w) { $gen[] = ['(?:a ' . $w . '|a ' . ($i + 2) . '-?a) generatie|generati(?:a|ei) (?:a ' . $w . '|a ' . ($i + 2) . '-?a|' . ($i + 2) . ')', 'la ' . ($i + 2) . 'e génération']; }
        return [
            ...$gen, ['zzavut', 'a-t-il eu des'], // oui ou non (l'ordre des mots vient de « prepare »)
            // ── le même jour que moi, mon lien avec, les âges
            ['(?:(?:cine|care) )?(?:(?:s-a|s-au|este|e|sunt|a fost|au fost) )?(?:nascut(?:a|i|e)? )?(?:(?:in|la|pe) )?(?:exact )?aceeasi (?:zi|data)(?: de nastere)? (?:cu|ca|ca si) (?:mine|eu)|(?:(?:cine|care) )?(?:are|au|isi serbeaza|isi sarbatoreste|isi serba) (?:ziua(?: de nastere)?|aniversarea) (?:(?:in|pe) aceeasi zi |odata )?(?:cu|ca|ca si) mine', 'qui est né le même jour que moi'],
            ['(?:(?:in|la|pe) )?aceeasi (?:zi|data) (?:cu|ca|ca si)', 'le même jour que'], ['(?:(?:in|la|pe) )?aceeasi zi', 'le même jour'],
            ['(?:care (?:este|e) )?' . $my . '(?:legatura|relatia|inrudirea|rudenia|gradul)(?: de (?:rudenie|inrudire|familie))? ' . $my . '(?:cu|intre mine si|dintre mine si)'
                . '|ce (?:legatura|relatie|grad|fel)(?: de (?:rudenie|inrudire|familie|ruda|rude))? (?:am|avem|exista|este|e|sunt)(?: eu)?(?: cu| intre mine si)|cum (?:sunt|sint|ma)(?: eu)? (?:inrudita?|ruda|inrudesc)(?: eu)? cu|(?:sunt|sint) (?:inrudita?|ruda) cu'
                . '|ce(?:-mi| imi) (?:este|e|vine)|ce ruda imi (?:este|e|vine)', 'mon lien avec'],
            ['(?:care (?:este|e|a fost|era) )?(?:legatura|relatia|inrudirea|rudenia|gradul)(?: de (?:rudenie|inrudire|familie))? (?:dintre|intre)|ce (?:legatura|relatie|grad)(?: de (?:rudenie|inrudire|familie))? (?:este|e|exista|era|au) (?:dintre|intre)|(?:cum|in ce fel) (?:sunt|sint|erau|se) (?:inruditi|inrudite|rude|inrudesc)', 'quel est le lien entre'],
            ['(?:cati ani|ce varsta) (?:ar (?:avea|fi avut|fi implinit|implini)|ar fi)(?: (?:azi|astazi|acum))?', 'quel âge aurait'],
            ['cat(?: timp)? (?:a|au) trait(?! cel)|cati ani (?:a|au) trait', 'combien de temps a vécu'],
            ['la ce varsta (?:a|au) (?:murit|decedat|raposat)', 'à quel âge est mort'], ['la ce varsta s-(?:a|au) (?:casatorit|insurat|maritat|cununat)', "à quel âge s'est marié"],
            ['(?:la ce varsta|ce varsta|cati ani) (?:avea|aveau|are|au|a avut|implinise)|la ce varsta|cat de (?:batran|tanar|in varsta)a? era|varsta(?= (?:lui )?\x{E000})', 'quel âge avait'],


            // ── les moyennes (avant « la moarte », « la căsătorie » tout seuls)
            ['(?:varsta|varstei) medi[ei]?a? (?:la|a) (?:nasterea |nasterii |aparitia )?(?:primul(?:ui)?|celui dintai) copil', 'âge moyen au premier enfant'],
            ['(?:varsta|varstei) medi[ei]?a? (?:la|de|a|in momentul|in ziua) ' . $nunta . '|la ce varsta se (?:casatoreau|casatorea|insurau|maritau) in medie', 'âge moyen au mariage'],
            ['(?:varsta|varstei) medi[ei]?a? (?:la|de|a|in momentul) ' . $moarte . '|(?:speranta|durata medie) (?:de viata|a vietii)', 'âge moyen au décès'],
            ['varsta medie', 'âge moyen'], ['varsta mediana', 'âge médian'], ['in medie', 'en moyenne'], ['medi[iea]|mediu(?:l)?', 'moyen'],

            // ── les records
            ['(?:a|au) trait (?:cel mai mult(?: timp)?|cei mai multi ani|cel mai indelung)|cel mai mult (?:timp )?(?:a|au) trait|(?:a avut )?cea mai lunga viata|(?:cel|cea|cei|cele) mai longeviv(?:a|i|e)?', 'a vécu le plus longtemps'],
            ['s-(?:a|au) stins(?: din viata)?|(?:a|au) incetat din viata', 'est mort'], ['(?:a|au) venit pe lume|(?:a|au) vazut lumina zilei', 'est né'],
            ['(?:a murit|au murit|mort|moarta|morti|decedat|decedata) (?:cel|cea|cei) mai (?:tanar|tanara|tineri|devreme)|(?:cel|cea) mai (?:tanar|tanara) (?:mort|moarta|decedat|decedata|a murit)', 'mort le plus jeune'],
            ['(?:s-a|s-au) (?:casatorit|insurat|maritat|cununat) (?:cel|cea|cei) mai (?:tanar|tanara|tineri|devreme|repede)|(?:cel|cea) mai (?:tanar|tanara) (?:s-a )?(?:casatorit|casatorita|insurat|maritata|mire|mireasa)|(?:cel|cea) mai (?:tanar|tanara) la (?:casatorie|nunta)', "s'est marié le plus jeune"],
            ['(?:s-a|s-au) (?:casatorit|insurat|maritat|cununat) (?:cel|cea|cei) mai (?:tarziu|batran|batrana|batrani|in varsta)|(?:cel|cea) mai (?:batran|batrana) (?:s-a )?(?:casatorit|casatorita|insurat|maritata|mire|mireasa)|(?:cel|cea) mai (?:batran|batrana) la (?:casatorie|nunta)', "s'est marié le plus tard"],
            ['(?:cea )?mai mare diferenta de (?:varsta|ani) (?:intre|dintre) soti|diferenta (?:cea mai mare )?de varsta (?:cea mai mare )?(?:intre|dintre) soti', "plus grand écart d'âge entre époux"],
            ['cei mai multi copii|(?:cea|cele) mai (?:numeroas[ae]|mar[ei]) famili(?:e|i)|famili(?:a|ile) (?:cea|cele) mai (?:numeroas[ae]|mar[ei])', "le plus d'enfants"],
            ['(?:(?:care|cine) (?:este|e|era|a fost|sunt|au fost) )?' . $my . '(?:(?:cel|cei) mai (?:vechi|indepartat|indepartati|batran|batrani) ' . $my . '(?:stramos|stramosi|ascendent|ascendenti|inaintas|inaintasi|antecesor)|(?:stramos|stramosul|stramosii|ascendentul|inaintasul) (?:cunoscut )?(?:cel|cei) mai (?:vechi|indepartat|indepartati|batran|batrani)|primul stramos(?: cunoscut)?)', "quel est l'ancêtre le plus ancien"],
            ['(?:(?:cel|cea|cei|cele) )?mai (?:frecvent|raspandit|comun|intalnit|folosit|popular|obisnuit)(?:a|i|e)?|(?:(?:cel|cea|cei|cele) )?mai des (?:intalnit|folosit)(?:a|i|e)?|(?:cele )?mai des intalnite', 'les plus fréquents'],
            ['se (?:casatoreau|casatorea|casatoresc|faceau nunti|faceau casatorii|insurau|maritau)(?: \p{L}+)? cel mai (?:mult|des)|(?:s-au facut|au fost|au avut loc) cele mai multe (?:casatorii|nunti)|cele mai multe (?:casatorii|nunti)', 'marié le plus'],
            ['(?:cel|cea|cei|cele) mai in varsta', 'le plus âgé'], ['(?:cel|cea|cei|cele) mai (?:mult(?:i|e|a)?|des|adesea)', 'le plus'],

            // ── les noms, « prénommés »
            ['cum (?:se (?:numea|numeau|numeste|numesc)|(?:o|il|ii|le) (?:chema|cheama)|(?:a|au) fost numi(?:t|ta|ti|te))(?: pe)?', 'qui est'],
            ['(?:care (?:este|e|era|a fost) )?nume(?:le)? (?:de fata|de domnisoara|dinainte de casatorie)(?: al| a| ale)?(?: lui)?', 'qui est'],
            ['(?:as (?:vrea|dori)|vreau|doresc|(?:imi |mi-)?(?:poti|puteti|ai putea))(?: (?:sa|te rog))?(?: (?:stiu|aflu|vad|gasesc|vedem|stim|imi (?:spui|arati|spuneti|aratati)))?|(?:sa-mi|sa ne) (?:spui|arati|spuneti|aratati)|(?:mi|ne) (?:spui|arati)', ''],
            ['(?:cu |avand )?nume(?:le|lor|lui)? de familie', 'noms'], ['nume(?:le|lor|lui)? (?:de botez|mic(?:i)?)|prenume(?:le|lor|lui)?(?! \x{E000})', 'prénoms'],
            ['(?:(?:care|ce) )?(?:se|s-a|s-au) (?:numesc|numeste|numeau|numea|cheama|chemau|chema|numit)|(?:pe )?care (?:ii|il|o|le) (?:cheama|chema)|(?:cu|avand|purtand) (?:prenumele|numele)(?: de)?|(?:pe )?prenumele(?= \x{E000})|pe nume|numit(?:i|a|e)?', 'prénommés'],

            // ── les guerres et les époques (« a murit în Primul Război… » : pendant, pas « à la guerre »)
            ['(?:(?:a|au) )?(?:murit|mort(?:ii|i|a|e)?|cazut(?:ii|i|a|e)?|decedat(?:ii|i|a|e)?|ucis(?:ii|i|a|e)?) (?:in timpul|pe timpul|in vremea|pe vremea|in|din)(?= (?:celui |cel |al |de-al )*(?:primul|doilea|marele|marelui|' . $razboi . ' (?:cel|din|franco|algerian|de)|razboaiel|revolut|grip|comun|epoc|belle|epidemi))', 'mort pendant'],
            ['(?:(?:a|au) )?trait (?:in timpul|pe timpul|in vremea|pe vremea|in)(?= (?:celui |cel |al |de-al )*(?:primul|doilea|marele|marelui|' . $razboi . '|razboaiel|revolut|grip|comun|epoc|belle))', 'a vécu pendant'],
            ['primul(?:ui)? ' . $razboi . ' mondial|marele(?:ui)? razboi|marelui razboi|' . $razboi . ' cel mare|(?:' . $razboi . ' din )?1914 ?- ?1918|' . $razboi . ' din (?:19)?14(?: ?- ?(?:19)?18)?|(?:prima|intaia) conflagratie mondiala', 'la grande guerre'],
            ['(?:(?:celui|cel) )?(?:de-?al |al )?doilea ' . $razboi . ' mondial|(?:' . $razboi . ' din )?1939 ?- ?1945|' . $razboi . ' din (?:19)?39(?: ?- ?(?:19)?45)?', 'la seconde guerre mondiale'],
            [$razboi . ' (?:franco-?(?:prusac|prusian|german)|(?:din|de la) 1870(?: ?- ?(?:18)?71)?)', 'la guerre de 1870'], [$razboi . ' (?:algerian|din algeria)', "la guerre d'algérie"],
            ['revoluti(?:a|ei|e)(?: frances?z[aei]+| din 1789)?', 'la révolution française'],
            ['primul(?:ui)? imperiu(?: francez)?|epoc(?:a|ii) (?:napoleonian(?:a|e)|lui napoleon)|razboaiel(?:e|or) napoleoniene|(?:(?:pe|in) )?(?:vremea|timpul) lui napoleon', 'le premier empire'],
            ['comun(?:a|ei) (?:pariziana|pariziene|din paris)', 'la commune de paris'], ['(?:epidemi(?:a|ei) de )?grip(?:a|ei) spaniol(?:a|e)', 'la grippe espagnole'], ['(?:la )?belle epoque', 'la belle époque'],
            ['(?:(?:a|au) )?(?:murit|mort(?:i|a|e)?|cazut(?:i|a|e)?|ucis(?:i|a|e)?) pentru (?:patrie|tara|franta)', 'mort pour la France'],
            ['(?:(?:a|au) )?(?:(?:murit|mort(?:i|a|e)?|cazut(?:i|a|e)?|decedat(?:i|a|e)?|ucis(?:i|a|e)?|pierit) (?:in|la|pe) (?:razboi|front|lupta|lupte|batalie|campul de (?:lupta|batalie|onoare))|cazut(?:i|a|e)? la datorie)', 'mort à la guerre'],
            ['(?:in|pe) (?:timpul|vremea|perioada|durata)|in cursul', 'pendant'],

            // ── ce qui manque
            ['(?:care )?nu (?:sunt|sint|erau|este|e|era|fac parte)(?: (?:dintre|din|printre|intre))? ' . $my . '(?:stramos(?:i|ii|ilor|ul)?|ascendenti(?:i|lor)?|inaintasi(?:i|lor)?)(?: directi)?', 'qui ne sont pas des ancêtres'],
            [$nu . $o . ' (?:data|date|datele|anul)(?: de| a| al)? ' . $moarte . '(?: cunoscuta?)?|(?:care )?(?:cu )?data (?:de |a )?' . $moarte . ' (?:e |este )?necunoscuta|fara ' . $moarte . '(?: cunoscut)?', 'sans date de décès'],
            [$nu . $o . ' (?:data|date|datele|anul)(?: de| a| al)? ' . $nastere . '(?: cunoscuta?)?|(?:cu )?data (?:de |a )?' . $nastere . ' (?:e |este )?necunoscuta', 'sans date de naissance'],
            [$nu . $o . ' (?:data|date|datele|anul)(?: de| a| al)? ' . $nunta . '(?: cunoscuta?)?|(?:cu )?data (?:de |a )?' . $nunta . ' (?:e |este )?necunoscuta', 'sans date de mariage'],
            [$nu . ' parinti(?:i)?(?: cunoscuti)?|cu parinti necunoscuti', 'sans parents connus'], [$nu . $o . ' (?:nicio )?surs[ae]', 'sans source'],
            [$nu . $o . ' (?:meserie|ocupatie|profesie|meserii|ocupatii)(?: cunoscuta| trecuta| notata)?', 'sans profession'],
            [$nu . '(?: avut)?(?: niciun| nici un)? copi(?:i|l)|(?:care )?(?:nu|n-)(?: ?a| ?au) avut (?:niciodata )?(?:niciun |nici un )?copi(?:i|l)|fara (?:urmasi|descendenti|mostenitori directi)', 'sans enfant'],
            ['(?:care )?(?:nu|n-au|n-a) (?:(?:s-a|s-au|a fost|au fost|sunt|erau|este|era) )?(?:casatorit|insurat|maritat|cununat)(?:a|i|e)?(?: niciodata)?|(?:care )?niciodata (?:(?:nu )?(?:s-a|s-au) )?(?:casatorit|insurat|maritat)(?:a|i|e)?|necasatorit(?:a|i|e|ii)?|nemaritat(?:a|e)|neinsurat(?:i)?|celibatar(?:i|ii|a|e)?|burlac(?:i|ii)?|fete batrane', 'jamais mariés'],
            ['(?:(?:s-a|s-au) )?recasatorit(?:a|i|e)?|(?:(?:s-a|s-au) )?casatorit(?:a|i|e)? (?:de (?:2|mai multe|cateva) ori|din nou|a doua oara|iar)|(?:care )?(?:a|au) avut mai multe (?:casatorii|sotii|neveste)', 'remariés'],
            ['(?:(?:care|ce) )?(?:inca |tot )?(?:mai )?(?:sunt |este |e )?(?:inca )?in viata|(?:(?:care|ce) )?(?:inca |mai )?(?:traiesc|traieste)(?: inca| azi| astazi)?|cei vii|vii|viu', 'vivants'],

            ['(?:(?:care|ce) )?(?:(?:s-a|s-au|a fost|au fost) )?(?:casatorit|insurat|maritat)(?:a|i|e)? de ' . $N . ' ori', 'marié $1 fois'], ['un singur copil', 'un seul enfant'], ['date (?:imposibile|incoerente|gresite|eronate)', 'dates impossibles'],
            ['fise(?:le)? (?:duble|in dublu)|in dublu|duplicate(?:le)?', 'doublons'], ['clasament(?:ul)?|top', 'palmarès'],

            // ── les années
            ['intre ' . $N . '(?: de ani)? si ' . $N . '(?: de)? ani', 'entre $1 et $2 ans'], ['la (?:peste|mai mult de) ' . $N . '(?: de)? ani', 'à plus de $1 ans'], ['la (?:sub|mai putin de) ' . $N . '(?: de)? ani', 'à moins de $1 ans'],
            ['(?:(?:cine|care) )?(?:avea|aveau|implinea|implineau|implinise|implinisera)(?: implinit[ai]?)? ' . $N . '(?: de)? ani(?: impliniti)? in (?:anul )?' . $Y, 'qui avait $1 ans en $2'],
            ['(?:(?:cine|care) )?(?:avea|aveau|implinea|implineau) in (?:anul )?' . $Y . ' ' . $N . '(?: de)? ani|in (?:anul )?' . $Y . ' (?:avea|aveau|implinea|implineau) ' . $N . '(?: de)? ani', 'qui avait $2 ans en $1'],
            ['(?:intre )?(?:(?:in|din) )?(?:anii|perioada) ' . $Y . ' ?- ?' . $Y, 'entre $1 et $2'],
            ['(?:intre|dintre) ' . $an . ' (?:si|-) ' . $an, 'entre $1 et $2'], ['(?:din|de la|de prin|incepand (?:cu|din)) ' . $an . ' (?:pana )?(?:in|la|spre) ' . $an, 'de $1 à $2'],
            ['(?:(?:in|din|prin|pe la) )?(?:anii|anilor) (\d{3})0', 'dans les années $10'],
            ['(?:cam |undeva )?(?:(?:in|din) jurul|(?:pe|de) la|(?:de )?prin|catre|spre|aproximativ(?: in)?|circa|cca\.?|aprox\.?(?: in)?|in preajma|cam (?:in|din)) ' . $an, 'vers $1'],
            ['(?:inainte de|inaintea|pana (?:in|la|prin)|pana) ' . $an, 'avant $1'], ['(?:dupa|ulterior) ' . $an, 'après $1'],
            ['(?:din|de la|de prin|incepand (?:cu|din)) ' . $an . ' (?:incoace|pana (?:azi|astazi|acum|in prezent|in zilele noastre))|incepand (?:cu|din) ' . $an, 'depuis $1'],
            ['(?:(?:in|din|la) )?anul(?:ui)? ' . $Y . '|(?:in|din|la) ' . $Y, 'en $1'],
            ['(?:(?:pe|la|in) )?(?:data|ziua) de(?= \x{E001}| \d)', ''], ['pe (\d{1,2})', 'le $1'], ['intr-un (\d{1,2})', 'un $1'],
            ['(?:in |din )?(?:ce|care) luna', 'en quel mois'], ['(?:in |din )?(?:ce|care) an(?:ul)?', 'en quelle année'], ['(?:la|in|pe) ce data|cand anume|in ce zi', 'quand'],
            ['(?:in|din|la) (?:ce|care) (?:oras|sat|localitate|loc|comuna|tara|judet|regiune|departament)', 'où'],
            ['(?:care (?:este|e|a fost|era) )?data (?:de |a )?' . $nastere, 'quelle est la date de naissance'], ['(?:care (?:este|e|a fost|era) )?data (?:de |a )?' . $moarte, 'quelle est la date de décès'], ['(?:care (?:este|e|a fost|era) )?data (?:de |a )?' . $nunta, 'quelle est la date de mariage'],
            ['(?:care (?:este|e|a fost|era) )?locul (?:de |a )?' . $nastere, 'où est né'], ['(?:care (?:este|e|a fost|era) )?locul (?:de |a )?' . $moarte, 'où est mort'],
            // « în satul Lille », « în regiunea Bretania » : à Lille
            ['(?:in|din|la) (?:satul|orasul|comuna|localitatea|targul|municipiul|judetul|departamentul|regiunea|provincia|parohia|tinutul)(?= \x{E000})', 'à'],

            // ── « à sa mort », « à son mariage » (« când a murit » d'une question d'âge : récrit par « prepare »)
            ['la ' . $moarte . '(?: (?:lui|ei|lor|sa)' . $end . ')?|in momentul (?:mortii|decesului)(?: (?:lui|ei|lor|sale)' . $end . ')?', 'à sa mort'],
            ['la ' . $nunta . '(?: (?:lui|ei|lor|sa)' . $end . ')?|in (?:momentul|ziua) (?:casatoriei|nuntii|cununiei)(?: (?:lui|ei|lor|sale)' . $end . ')?', 'à son mariage'],

            // ── combien, au moins, renvois
            ['cat(?:e|i) (?:persoane|oameni|fise|indivizi)(?: (?:sunt|exista|am|avem|se afla|apar))?(?: in total)?(?: in ' . $my . '(?:arbore(?:le)?(?: genealogic)?|baza(?: de date)?|genealogi[ea]))?', 'combien de personnes'],
            ['cat(?:e|i) animale(?: (?:sunt|exista|am|avem|se afla|apar))?(?: in total)?(?: in ' . $my . '(?:arbore(?:le)?(?: genealogic)?|baza(?: de date)?|genealogi[ea]))?', 'combien d\'animaux'],
            ['cat timp', 'combien de temps'], ['cat(?:i|e|a)?(?: dintre)?', 'combien de'], ['(?:care|ce) dintre', 'quels'], ['cine dintre', 'qui parmi'],
            ['cel putin|macar|minim(?:um)?', 'au moins'], ['cel mult|maxim(?:um)?', 'au plus'], ['mai mult(?:i|e|a)? de(?:cat)?|peste', 'plus de'], ['mai putin(?:i|e|a)? de(?:cat)?|sub', 'moins de'], ['exact|fix', 'exactement'],
            ['(?:care|cine) (?:a|au) avut copii', 'qui ont eu des enfants'], ['cu copii', 'ayant eu des enfants'],
            ['ce (?:acte|documente|certificate|inregistrari) (?:(?:imi|ne|mai) )*lipsesc|ce(?:-mi| imi| ne)(?: mai)? lipseste|(?:acte|documente|certificate)(?:le)? (?:lipsa|care (?:imi )?lipsesc)', 'quels actes me manquent'],
            ['unde (?:(?:sa|pot|as putea|ar trebui sa|trebuie sa|e bine sa|se poate)(?: (?:il|o|ii|le|sa|sa-l|sa-i|sa-o))? )?(?:caut(?:a|am|i)?|cauta|gasesc)(?: pe)?', 'où chercher'],
            ['(?:povesteste-mi|spune-mi|vorbeste-mi|zi-mi)(?: ceva| mai multe| totul)? despre|ce (?:stii|se stie|stim) despre|(?:informatii|detalii|date) despre|despre|cine (?:este|e|a fost|era)(?= \x{E000})', 'parle-moi de'],
            ['(?:pe|per|de|la un|la fiecare|intr-un) cuplu|(?:pe|per|la o) pereche', 'par couple'], ['(?:pe|per|la o|la fiecare|intr-o) familie', 'par famille'], ['in randul|in cazul', 'chez'],
            ['pe (?:cine|care) (?:a|au) avut (?:ca|drept)', 'qui est'],
            ['(?:cu|din) ce (?:se (?:ocupa|ocupau|indeletnicea|indeletniceau)|traia|traiau)|ce (?:lucra|lucrau|muncea|munceau|facea|faceau)(?: ca meserie)?|ce (?:meserie|ocupatie|profesie) (?:avea|aveau|a avut|au avut|facea|a facut|a exercitat|exercita)', 'quel métier avait'],
            ['de unde|din ce loc(?:uri)?', "d'où"], ['vin|vine|provin|provine|veneau|venea|proveneau|se trag|se tragea', 'viennent'], ['cu cine (?:s-a|a fost|era|este|e|s-au|erau) (?:casatorit|insurat|maritat|cununat)(?:a|i|e)?', 'conjoints de'],
            ['(?:eu )?am(?: eu)?', 'ai-je'],
            ['in afar[ae] de|cu exceptia', 'sauf'], ['de ce', 'pourquoi'],

            // ── la parenté : plusieurs mots
            ['femeia(?= (?:lui )?\x{E000}| lui)', 'épouse'], ['barbatul(?= (?:lui )?\x{E000}| lui)', 'mari'],
            ['frat(?:e|ele) vitreg(?:ul)?', 'demi-frères'], ['sor(?:a|i) vitreg[ae]|suror(?:i|ile) vitreg[ae]', 'demi-sœurs'],
            ['frat(?:i|ii|ilor) (?:si suror(?:i|ile|ilor) )?(?:vitregi|vitrege|numai dupa (?:mama|tata)|dupa (?:mama|tata))', 'demi-frères et demi-sœurs'],
            ['frat(?:i|ii|ilor) (?:si|sau|ori) suror(?:i|ile|ilor)|suror(?:i|ile|ilor) (?:si|sau|ori) frat(?:i|ii|ilor)|frat(?:e|i|ii|ilor) sau sora|frat(?:i|ii|ilor)', 'frères et sœurs'],
            ['unchi(?:i|ii|ul|lor|ilor)? si ' . $my . 'matus(?:a|i|ile|ilor)|matus(?:a|i|ile|ilor) si ' . $my . 'unchi(?:i|ii|ul|lor|ilor)?', 'oncles et tantes'],
            // « nepot » = petit-enfant ou neveu : seul, le petit-enfant ; « nepot de frate / de soră / de unchi » : le neveu
            ['nepot(?:i|ii|ilor) de (?:frat(?:e|i)|sora|surori|unchi|matusa)', 'neveux et nièces'], ['nepot(?:ul|ului)? de (?:frate|sora|unchi|matusa)', 'neveux'], ['nepoat(?:a|e|ele|ei) de (?:frate|sora|unchi|matusa)', 'nièces'],
            ['(nepot(?:i|ii|ilor) si nepoate(?:le|lor)?)', 'petits-enfants'],
            ['cumnat(?:i|ii|ilor)(?: si cumnat(?:e|ele|elor))?', 'beaux-frères et belles-sœurs'],
            ['nas(?:i|ii|ilor)(?: de (?:botez|cununie))?|nas(?:ul)? si nas(?:a)', 'parrains et marraines'],
            ['(?:stra-?){2,3}bunic(?:i|ii|ilor)', 'arrière-grands-parents'], ['(?:stra-?){2,3}bunic(?:ul|ului)?', 'arrière-grands-pères'], ['(?:stra-?){2,3}bunic(?:a|ile|ilelor|elor|e)', 'arrière-grands-mères'],
            ['(?:stra-?){2,3}nepot(?:i|ii|ilor)?', 'arrière-petits-enfants'],
            ['bunic(?:i|ii|ilor) ' . $tata, 'grands-parents paternels'], ['bunic(?:i|ii|ilor) ' . $mama, 'grands-parents maternels'],
            ['bunic(?:ul|ului)? ' . $tata, 'grands-pères paternels'], ['bunic(?:ul|ului)? ' . $mama, 'grands-pères maternels'],
            ['bunic(?:a|ile|elor|e) ' . $tata, 'grands-mères paternelles'], ['bunic(?:a|ile|elor|e) ' . $mama, 'grands-mères maternelles'],
            ['(stramosi(?:i|lor)?|ascendenti(?:i|lor)?|rude(?:le)?|familia) ' . $tata, 'ancêtres paternels'], ['(stramosi(?:i|lor)?|ascendenti(?:i|lor)?|rude(?:le)?|familia) ' . $mama, 'ancêtres maternels'],
            ['unchi(?:ul|ului|i|ii|lor|ilor)? ' . $tata, 'oncles paternels'], ['unchi(?:ul|ului|i|ii|lor|ilor)? ' . $mama, 'oncles maternels'],
            ['matus(?:a|i|ile|ilor|ii) ' . $tata, 'tantes paternelles'], ['matus(?:a|i|ile|ilor|ii) ' . $mama, 'tantes maternelles'],
            ['(?:ver(?:i|ii|ilor|e|ele)|var(?:ul|a)?|verisor(?:i|ii|ilor|ul)?|verisoar(?:a|e|ele)) (?:primar(?:i|a|e)?|bun(?:i|a|e)?|drept(?:i)?|de gradul (?:i|1|unu|intai))', 'cousins germains'],
            ['(?:ver(?:i|ii|ilor|e|ele)|var(?:ul|a)?|verisor(?:i|ii|ilor|ul)?|verisoar(?:a|e|ele)) (?:de-?al doilea|de-?a doua|de gradul (?:ii|2|al doilea|al ii-lea))', 'cousins issus de germains'],
            ['(?:ver(?:i|ii|ilor|e|ele)|var(?:ul|a)?|verisor(?:i|ii|ilor|ul)?|verisoar(?:a|e|ele)) (?:de-?al treilea|de-?a treia|de gradul (?:iii|3|al treilea|al iii-lea))', "cousins issus d'issus de germains"],
            ['tat(?:al|a|alui) vitreg', 'beaux-pères'], ['mam(?:a|ei) vitreg[ae]', 'belles-mères'], ['parinti(?:i|lor)? vitregi', 'beaux-parents'],
            // une seule personne : « frații mamei mele » → « frères et sœurs de ma mère » (l'ordre « lui mele mamei » vient de « prepare »)
            ['lui (?:mea|mele) mamei', 'de ma mère'], ['mea (?:mama|maica|mamica)', 'ma mère'], ['lui meu tatalui', 'de mon père'], ['meu (?:tata|tatal|taica|taticul)', 'mon père'],
            ['lui (?:mea|mele) bunica', 'de ma grand-mère'], ['mea bunica', 'ma grand-mère'], ['lui meu bunicului', 'de mon grand-père'], ['meu bunic(?:ul)?', 'mon grand-père'],
            ['lui (?:mea|mele) sotiei', 'de ma femme'], ['mea (?:sotia|nevasta)', 'ma femme'], ['lui meu sotului', 'de mon mari'], ['meu sot(?:ul)?', 'mon mari'],
            ['lui meu fratelui', 'de mon frère'], ['meu frat(?:e|ele)', 'mon frère'], ['lui (?:mea|mele) surorii', 'de ma sœur'], ['mea sora', 'ma sœur'], ['lui meu fiului', 'de mon fils'], ['lui (?:mea|mele) fiicei', 'de ma fille'],
            ['var[ao](?= (?:lui )?\x{E000}| lui| primara)|veri|vere(?:le)?', 'cousins'],
            ['pastor(?:i|ii|ul|ului|ilor)?|pastorit(?:a|e|ele)', 'berger'], ['pop(?:a|ii|i|ilor)', 'prêtre'], ['doctor(?:i|ii|ul|ului|ilor)?', 'médecin'],

            // ── le verbe composé : « a murit » → est mort, « a avut » → a eu, « nu s-au născut » → pas né
            ['(?:care )?nu (?:s-a|s-au|este|e|sunt|sint|era|erau|a fost|au fost|a|au)(?= (?:nascut|murit|decedat|casatorit|botezat|inmormantat|ingropat))', 'pas'],
            ['a (?:murit|decedat|raposat)', 'est mort'], ['au (?:murit|decedat|raposat)', 'sont morts'], ['a avut', 'a eu'], ['au avut', 'ont eu'], ['(?:a|au) fost', 'étaient'],
            ['(?:a|au) (?:trait|locuit|stat|domiciliat)|(?:traia|traiau|locuia|locuiau|statea|stateau)', 'vivaient'], ['(?:a|au) (?:prins|apucat|cunoscut|trecut prin|vazut)', 'a connu'],
            ['s-au', 'sont'], ['s-a', 'est'], ['(?<!-)(?:a|au)(?= \p{L}{2,}(?:at|ut|it)(?![\p{L}]))', ''], ['(?:l|i|le|mi|si|ne)-(?:a|au)', ''], // un autre verbe : « a emigrat », « l-a avut »
            ['(?:al|a|ai|ale) lui', 'de'],

            // ── les mots partagés avec d'autres langues (ils ne comptent pas pour reconnaître le roumain)
            ['cine|care', 'qui'], ['fara', 'sans'], ['sau', 'ou'], ['insa', 'mais'], ['din', 'de'], ['trait', 'vivaient'], ['zi', 'jour'], ['frate', 'frères'], ['sot', 'mari'], ['sotie', 'épouse'], ['familii', 'familles'], ['materni', 'maternels'], ['paterni', 'paternels'],
            ['generatie', 'générations'], ['centenari', 'centenaires'], ['feminine?', 'féminin'], ['masculine?', 'masculin'], ['maritat(?:a|e|i)', 'marié'], ['defunct', 'mort'], ['vad|poti|arat(?:a|i)?|lucra|cauta|spui', ''],
            ['este|e', 'est'], ['are', 'a'], ['sint', 'sont'], ['ani', 'ans'], ['pe', ''], ['nici', 'ni'], ['cui', 'qui'], ['ce', 'quels'], ['cum', 'comment'], ['mine|mie', 'moi'], ['ar', 'aurait'], ['ori', 'ou'], ['dar', 'mais'], ['mai(?= (?:mult|putin))', ''],
            ['al|ai|ale|cel|cea|cei|cele|unor|o|sa|isi|imi|ma|va|ca|acest|acesta', ''], ['ei|lor|sai|sale', 'leurs'], ['lista|listele', 'liste'],
            ['mama|maica|mamica|mami|mame', 'mères'], ['tata|taica|tati', 'pères'], ['fata|fete|fetei', 'filles'], ['baiat', 'fils'], ['sora', 'sœurs'], ['nas(?:ul)?', 'parrains'], ['nasa', 'marraines'], ['fin|fini|fina|fine|finele', 'filleuls'], ['nora', 'belles-filles'],
            ['data|datele', 'date'], ['luna|luni|lunii|lunile', 'mois'], ['prim(?:a|ul|ii|ele)', 'premier'], ['animale?', 'animaux'], ['comune(?:le)?', 'communes'], ['adulti', 'adultes'], ['tanti', 'tantes'],
            ['epidemi(?:e|a|i|ei)', 'épidémie'], ['ascendenti', 'ancêtres'], ['descendent', 'descendants'], ['nase', 'marraines'], ['rude|ruda|rudele', 'famille'], ['loc', 'lieu'], ['(?-i:var)', 'cousins'],
            ['lui', 'de'], ['mea|mele|nostri', 'mes'], ['familie', 'famille'], ['legatur(?:a|i|ile)', 'lien'], ['sate', 'villages'],
            ['primar', 'maire'], ['primari', 'maires'], ['morar', 'meunier'], ['marinar', 'marin'], ['rotar', 'charron'], ['plugar', 'laboureur'], ['gardian', 'garde'], ['vacar', 'vacher'], ['bacan', 'épicier'], ['pitar', 'boulanger'], ['funar', 'cordier'], ['proprietar', 'propriétaire'], ['selar', 'bourrelier'], ['pescar', 'pêcheur'], ['postas', 'facteur'], ['agricultor', 'cultivateur'], ['comerciant', 'commerçant'],
        ];
    },

    'century' => static fn(string $rom, string $ord): array => ['(?:(?:in|din|prin) )?(?:secol(?:ul|ului)?|veac(?:ul|ului)?|sec\.?) (?:al )?(?:' . $rom . '(?:[ -]?lea)?' . $ord . ')'],

    /* ═════ les mots seuls ═════ */
    'words' => [
        '' => 'acei acele aceste acestia cineva vreun vreo oare anume spune-mi spune arata-mi zi-mi da-mi afiseaza listeaza gaseste povesteste povesteste-mi despre vreau stiu stii sa-mi lucrat lucrau chema cheama imi raspandit raspandita raspanditi raspandite intalnit intalnite',
        'qui' => 'carui carei caror', 'quand' => 'cand', 'où' => 'unde',
        'sont' => 'sunt', 'était' => 'era', 'étaient' => 'erau', 'a' => 'a', 'ont' => 'au', 'avait' => 'avea', 'avaient' => 'aveau', 'eu' => 'avut',
        'de' => 'de dintre dinspre', 'et' => 'si iar', 'avec' => 'cu', 'pas' => 'nu', 'plus' => 'mai', 'jamais' => 'niciodata', 'aucun' => 'niciun nicio niciunul', 
        'avant' => 'inainte inaintea', 'après' => 'dupa', 'entre' => 'intre', 'vers' => 'spre catre', 'depuis' => 'incepand', '⟨IN⟩' => 'in la prin intr-un intr-o dintr-un dintr-o', 'pour' => 'pentru', 'chez' => 'printre',
        'mes' => 'meu mei nostru noastra noastre', 'je' => 'eu', 'tous' => 'toti toate tuturor fiecare oricine',
        'femmes' => 'femei femeile femeie femeia femeilor femeii doamne doamnele', 'hommes' => 'barbati barbatii barbat barbatul barbatilor barbatului', 'personnes' => 'persoane persoanele persoana persoanelor oameni oamenii oamenilor indivizi',
        'ancêtres' => 'stramosi stramosii stramos stramosul stramosilor stramosului stramoasa stramoase stramoasele ascendentii ascendentilor inaintasi inaintasii inaintasilor strabuni strabunii strabunilor',
        'descendants' => 'descendenti descendentii descendentul descendentilor urmasi urmasii urmasilor urmas urmasul',
        'morts' => 'raposati raposatii defuncti defunctii mortii cazuti cazut cazuta cazute', 'vivants' => 'traieste traiesc',
        'né' => 'nascut nascuta nascuti nascute nascutii', 'baptisé' => 'botezat botezata botezati botezate', 'marié' => 'casatorit casatorita casatoriti casatorite casatorea casatoreau casatoresc cununat cununata cununati insurat insurati insurau maritat maritau',
        'mort' => 'murit moarta morti moarte decedat decedata decedati decedate raposat raposata', 'inhumé' => 'inmormantat inmormantata inmormantati inmormantate ingropat ingropata ingropati ingropate', 'vivaient' => 'locuit', 'connu' => 'cunoscut cunoscuta cunoscuti cunoscute',
        'mariage' => 'casatorie casatoria casatoriei casatorii casatoriile casatoriilor nunta nuntii nunti nuntile cununie cununia cununii mariaj mariajul mariaje', 'naissance' => 'nastere nasterea nasterii nasteri nasterile nasterilor',
        'décès' => 'moartea decese decesele decesul decesului deceselor', 'baptême' => 'botez botezul botezului botezuri', 'inhumation' => 'inmormantare inmormantarea inmormantarii inmormantari',
        'année' => 'anul anului', 'ans' => 'anii anilor', 'âge' => 'varsta varstei varste', 'jour' => 'zile ziua zilei zilele', 'siècle' => 'secol secole secolul secolului secolele veac veacul', 'aujourd’hui' => 'azi astazi acum',
        'enfants' => 'copii copiii copil copilul copiilor copilului', 'fils' => 'fiu fiul fiului fii fiii fiilor baieti baietii baiatul baiatului baietilor feciori feciorii fecior feciorul', 'filles' => 'fiica fiicei fiice fiicele fiicelor fetele fetelor',
        'petits-enfants' => 'nepoti nepotii nepotilor', 'petits-fils' => 'nepot nepotul nepotului', 'petites-filles' => 'nepoata nepoatei nepoate nepoatele nepoatelor',
        'arrière-petits-enfants' => 'stranepoti stranepotii stranepotilor', 'arrière-petits-fils' => 'stranepot stranepotul stranepotului', 'arrière-petites-filles' => 'stranepoata stranepoate stranepoatele',
        'parents' => 'parinti parintii parintilor', 'pères' => 'tatal tatalui tatii parintele', 'mères' => 'mamei mamele mamelor',
        'grands-parents' => 'bunici bunicii bunicilor', 'grands-pères' => 'bunic bunicul bunicului tataie', 'grands-mères' => 'bunica bunicile bunice bunicelor mamaie',
        'arrière-grands-parents' => 'strabunici strabunicii strabunicilor', 'arrière-grands-pères' => 'strabunic strabunicul strabunicului', 'arrière-grands-mères' => 'strabunica strabunicile strabunice strabunicelor',
        'frères' => 'fratele fratelui', 'sœurs' => 'sorei surori surorile surorilor surorii', 'conjoints' => 'soti sotii sotilor partener partenerul partenera parteneri partenerii', 'mari' => 'sotul sotului', 'épouse' => 'sotia sotiei sotiile sotiilor nevasta nevestei neveste nevestele',
        'oncles' => 'unchi unchiul unchii unchiului unchilor', 'tantes' => 'matusa matusi matusile matusii matusilor', 'cousins' => 'verii verilor varul varului verisori verisorii verisorilor verisor verisorul verisoara verisoare verisoarele verisoarei',
        'beaux-parents' => 'socri socrii socrilor', 'beaux-pères' => 'socru socrul socrului', 'belles-mères' => 'soacra soacrei soacre soacrele', 'beaux-frères' => 'cumnat cumnatul cumnatului cumnati cumnatilor', 'belles-sœurs' => 'cumnata cumnatei cumnate cumnatele cumnatelor',
        'gendres' => 'ginere ginerele ginerelui gineri ginerii ginerilor', 'belles-filles' => 'nurori nurorile nurorii nurorilor norei', 'parrains' => 'nasul nasului', 'marraines' => 'nasele nasei', 'filleuls' => 'finul finului finii finilor finei',
        'héritiers' => 'mostenitor mostenitorul mostenitori mostenitorii mostenitorilor mostenitoare mostenitoarea', 'animaux' => 'animalele animalelor',
        'lien' => 'rudenie inrudire inrudit inrudita inruditi', 'famille' => 'familia familiei familiile familiilor', 'couple' => 'cuplu cuplul cupluri cuplurile pereche perechi',
        'métiers' => 'meserie meserii meseria meseriile meseriei ocupatie ocupatii ocupatia ocupatiile profesie profesii profesia profesiile', 'lieux' => 'locuri locurile locul', 'villages' => 'satele satul satului satelor', 'communes' => 'orase orasele orasul localitati localitatile localitate localitatea',
        'saisons' => 'anotimp anotimpuri anotimpurile anotimpul', 'doublons' => 'dubluri dublurile duplicatele', 'adultes' => 'adultii adultilor', 'noms' => 'nume numele numelor',
        // les métiers au féminin gardent « des femmes »
        'boulangères' => 'brutareasa brutaresei brutarese brutaresele brutareselor', 'meunières' => 'morarita moraritei morarite moraritele moraritelor', 'cuisinières' => 'bucatareasa bucataresei bucatarese bucataresele bucatareselor', 'ouvrières' => 'muncitoare muncitoarea muncitoarei muncitoarele muncitoarelor',
        'institutrices' => 'invatatoare invatatoarea invatatoarei invatatoarele invatatoarelor', 'cultivatrices' => 'taranca tarancei tarance tarancile tarancilor', 'jardinières' => 'gradinareasa gradinarese gradinaresele', 'bûcherons' => 'taietor taietorul taietori taietorii',
        'jeune' => 'tanar tanara tineri tinere', 'vieux' => 'batran batrana batrani batrane vechi veche', 'choléra' => 'holera holerei', 'maternels' => 'maternii', 'paternels' => 'paternii', 'demi-frères' => 'vitreg vitregi vitrega vitrege', 'générations' => 'generatii generatiile generatia', 'centenaires' => 'centenarii', 'moyen' => 'mediu', 'nombre' => 'numar numarul', 'manquent' => 'lipsesc lipseste', 'chercher' => 'caut gasesc', 'actes' => 'actele documentele', 'napoléonienne' => 'napoleoniana napoleoniene', 'fréquent' => 'frecvent frecventa frecventi frecvente',
    ],

    /* ═════ les métiers (le radical ; la fin : article collé, pluriel, génitif) ═════ */
    'occ' => [
        'boulanger' => 'brutar|pitari|pitarul', 'meunier' => 'morari|morarul|morarului', 'tisserand' => 'tesator|tesatoare|tesatoarea', 'laboureur' => 'plugari|plugarul|plugarului', 'cultivateur' => 'agricultori|agricultorul|agricultorului|agricultoare|cultivator|taran', 'journalier' => 'zilier|ziler|muncitor cu ziua|muncitori cu ziua',
        'forgeron' => 'fierar|potcovar', 'menuisier' => 'tamplar', 'charpentier' => 'dulgher|lemnar', 'cordonnier' => 'cizmar|pantofar|ciubotar', 'tailleur' => 'croitor', 'notaire' => 'notar', 'cure' => 'paroh|preot paroh', 'pretre' => 'preot',
        'instituteur' => 'invatator|dascal|institutor', 'marin' => 'marinari|marinarul|marinarului', 'pecheur' => 'pescari|pescarul|pescarului', 'mineur' => 'miner', 'soldat' => 'soldat', 'militaire' => 'militar', 'gendarme' => 'jandarm', 'couturière' => 'croitoreasa|croitorese|croitoresei|cusatoreasa|cusatorese|cusatoresei',
        'domestique' => 'servitor|slujitor|argat|sluga|slugi', 'servante' => 'servitoare|servitoarea|slujnica|slujnice|slujnicei', 'vigneron' => 'viticultor|podgorean|podgoreni', 'berger' => 'cioban|oier', 'marchand' => 'negustor|negutator|negustoreasa|negustorese', 'negociant' => 'negocianti|negociantul|angrosist|toptangiu|toptangii',
        'aubergiste' => 'hangiu|hangii|hangita|hangite', 'cabaretier' => 'carciumar|carciumareasa|carciumarese|crasmar|crasmarita|crasmarite|birtas', 'boucher' => 'macelar|casap', 'charcutier' => 'mezelar|carnatar', 'charron' => 'rotari|rotarul|rotarului', 'maçon' => 'zidar',
        'sabotier' => 'sabotar|fabricant de saboti|cioplitor de saboti', 'tonnelier' => 'dogar|butnar', 'fileuse' => 'torcatoare|torcatoarea|filatoare|filatoarea', 'dentellière' => 'dantelareasa|dantelarese|dantelaresei|horbotareasa|horbotarese', 'brasseur' => 'berar', 'épicier' => 'bacani|bacanul|bacanului',
        'médecin' => 'medic|doctorita|doctorite', 'chirurgien' => 'chirurg', 'sage-femme' => 'moasa|moase|moasei', 'nourrice' => 'doica|doici|doicile|doicei', 'cheminot' => 'feroviar|ceferist', 'ouvrier' => 'muncitor|lucrator|lucratoare|lucratoarea', 'employé' => 'angajat|angajata|angajate|functionar|functionara|functionare|slujbas', 'commerçant' => 'comercianti|comerciantul|comerciantului|vanzator|vanzatoare|vanzatoarea',
        'propriétaire' => 'proprietari|proprietarul|proprietarului|proprietareasa|proprietarese|mosier|mosiereasa', 'rentier' => 'rentier', 'fermier' => 'fermier|arendas', 'métayer' => 'dijmas', 'bûcheron' => 'taietor de lemne|taietorul de lemne|taietori de lemne|taietorii de lemne|tapinar', 'charbonnier' => 'carbunar',
        'serrurier' => 'lacatus', 'horloger' => 'ceasornicar', 'orfèvre' => 'aurar|argintar|bijutier|giuvaergiu|giuvaergii', 'peintre' => 'pictor|pictorita|pictorite|zugrav', 'potier' => 'olar', 'tanneur' => 'tabacar|argasitor', 'cordier' => 'franghier|funari|funarul',
        'bourrelier' => 'selari|selarul|selarului|curelar|hamurar', 'tuilier' => 'tiglar|caramidar', 'carrier' => 'pietrar|cioplitor in piatra|cioplitori in piatra', 'verrier' => 'sticlar|geamgiu|geamgii', 'garde' => 'paznic|padurar|gardieni|gardianul|gardianului|strajer', 'facteur' => 'postasi|postasul|postasului|factor postal|factori postali|factorul postal|factorii postali',
        'douanier' => 'vames', 'maire' => 'primarii|primarul|primarului|primarilor|primarita', 'chapelier' => 'palarier', 'drapier' => 'postavar', 'mercier' => 'marchitan', 'teinturier' => 'boiangiu|boiangii|vopsitor', 'blanchisseuse' => 'spalatoreasa|spalatorese|spalatoresei', 'lingère' => 'lenjereasa|lenjerese|lenjeresei',
        'repasseuse' => 'calcatoreasa|calcatorese|calcatoresei', 'cuisinier' => 'bucatar', 'jardinier' => 'gradinar', 'vacher' => 'vacari|vacarul|vacarului', 'charretier' => 'carutas', 'voiturier' => 'caraus|birjar|vizitiu|vizitii', 'batelier' => 'luntras|barcagiu|barcagii|corabier', 'matelot' => 'matroz|matrozi|mateloti|matelotul', 'capitaine' => 'capitan',
    ],
    'occ_end' => '(?:ului|ul|ilor|ii|i|lui|lor|le|l)?', // sans « -e », « -a », « -ile » : « pescare », « marinara », « notarile » sont italiens
    'occ_plural' => '/(?:i|ii|ilor|ile|ese|esele|eselor|toare|toarele|toarelor|moase|moasele|moaselor|ite|itele|itelor|nice|nicele|nicelor)$/',

    'numbers' => ['doua' => 2, 'trei' => 3, 'patru' => 4, 'cinci' => 5, 'sase' => 6, 'sapte' => 7, 'zece' => 10, 'unsprezece' => 11, 'doisprezece' => 12, 'douasprezece' => 12, 'treisprezece' => 13, 'paisprezece' => 14, 'patrusprezece' => 14,
        'cincisprezece' => 15, 'saisprezece' => 16, 'sasesprezece' => 16, 'saptesprezece' => 17, 'optsprezece' => 18, 'nouasprezece' => 19, 'douazeci' => 20, 'treizeci' => 30, 'patruzeci' => 40, 'cincizeci' => 50, 'saizeci' => 60, 'saptezeci' => 70, 'optzeci' => 80, 'nouazeci' => 90],
    'ordinals' => ['unsprezecelea' => 11, 'doisprezecelea' => 12, 'treisprezecelea' => 13, 'paisprezecelea' => 14, 'patrusprezecelea' => 14, 'cincisprezecelea' => 15, 'saisprezecelea' => 16, 'sasesprezecelea' => 16, 'saptesprezecelea' => 17, 'optsprezecelea' => 18, 'nouasprezecelea' => 19, 'douazecilea' => 20],
    'months' => 'ianuarie februarie martie aprilie maiu iunie iulie august septembrie octombrie noiembrie decembrie',
    'month_names' => 'ianuarie februarie martie aprilie mai iunie iulie august septembrie octombrie noiembrie decembrie',
    'date' => '{d} {m} {y}',
    'century_label' => 'secolul al {rom}-lea',
    'century_ord' => '{rom}',
    'age' => [
        'pre' => ['inainte de(?: a implini)?|inaintea|sub|mai devreme de|pana la|mai tineri de|mai tinere de' => 'avant', 'dupa|peste|trecuti de|trecute de|mai batrani de' => 'après', 'la|in(?= varsta)|cu(?= varsta)' => 'à'],
        'word' => '(?:(?:de )?ani(?: impliniti)?|an(?=(?: implinit)?(?![\p{L}\p{N}])))', 'of' => '(?:implinirea )?(?:varst(?:a|ei) de )?',
    ],
    'article' => 'familia|familiei|neamul|neamului',
    'name_ends' => ['-ului', '-ilor', '-ul', '-ii', '-ei', '-i', 'ului', 'ilor', 'lui', 'ul', 'ii', 'i'],
    'name_forms' => static function (string $f): array {
        $o = [];
        // « Mariei » → Maria, « Anei » → Ana, « Ancăi » → Anca, « Smarandei » → Smaranda ; « Popeștii », « Popeștilor » → Popescu ; « Muntenii » → Munteanu
        foreach (['ei' => ['a', 'e'], 'ii' => ['ia', 'a'], 'ai' => ['a'], 'zii' => ['da', 'd'], 'estii' => ['escu'], 'estilor' => ['escu'], 'esti' => ['escu'], 'enii' => ['eanu'], 'enilor' => ['eanu'], 'eni' => ['eanu']] as $end => $bases) {
            if (strlen($f) > strlen($end) + 2 && str_ends_with($f, $end)) { foreach ($bases as $b) { $o[] = substr($f, 0, -strlen($end)) . $b; } }
        }
        return $o;
    },

    /* ═════ l'ordre des mots remis comme en français (sur la question telle qu'écrite, accents compris) ═════ */
    'prepare' => static function (string $q, callable $isName): string {
        // ş et ţ à cédille, lettres en deux morceaux (lettre + signe) : une seule écriture
        $q = strtr($q, ['ş' => 'ș', 'Ş' => 'Ș', 'ţ' => 'ț', 'Ţ' => 'Ț', 'ã' => 'ă', "s\u{0326}" => 'ș', "S\u{0326}" => 'Ș', "t\u{0326}" => 'ț', "T\u{0326}" => 'Ț', "s\u{0327}" => 'ș', "S\u{0327}" => 'Ș', "t\u{0327}" => 'ț', "T\u{0327}" => 'Ț',
            "a\u{0306}" => 'ă', "A\u{0306}" => 'Ă', "a\u{0302}" => 'â', "A\u{0302}" => 'Â', "i\u{0302}" => 'î', "I\u{0302}" => 'Î']);
        // un motif écrit sans accents, lu avec ou sans ; des mots entiers (dans le motif : pas de classe de caractères ni de « \s »)
        $re = static fn(string $p): string => '/(?<![\p{L}\p{N}-])(?:' . strtr($p, ['a' => '[aăâ]', 'i' => '[iîâ]', 's' => '[sș]', 't' => '[tț]']) . ')(?![\p{L}\p{N}])/iu';
        $sub = static function (string $p, string $by) use (&$q, $re): void { $q = (string) preg_replace($re($p), $by, $q); };

        // l'écriture d'avant 1993 (« cînd », « cîți », « vîrsta », « bătrîn », « înmormîntat ») et le trait d'union oublié (« sa născut », « s a născut », « sau născut »)
        // (une liste de mots, jamais « tout î » : « Nîmes » et les noms de famille restent tels quels)
        $sub('sînt', 'sunt'); $sub('cînd|cind', 'când');
        $q = (string) preg_replace(['/(?<![\p{L}])cî(?=(?:t|te|t[aă]|[tț]i|teva|[tț]iva)(?![\p{L}]))/iu', '/(?<![\p{L}])ci(?=(?:te|t[aă]|[tț]i) (?:copii|fra[tț]i|surori|ani|persoane|femei|b[aă]rba[tț]i|nepo[tț]i))/iu', '/(?<![\p{L}])v[iî]rst/iu', '/(?<![\p{L}])b[aă]tr[iî]n/iu', '/(?<![\p{L}])tîn[aă]r/iu',
            '/(?<![\p{L}])[iî]nmorm[iî]nt/iu', '/(?<![\p{L}])morm[iî]nt/iu', '/(?<![\p{L}])(?:pîn[aă]|pina)(?![\p{L}])/iu', '/(?<![\p{L}])(c|br|f|h|v|p)[iî](?=(?:rciumar|nzar|nt[iî]nar|nt[aă]re[tț]|n[aă]tor|nz[aă]tor|rn[aă][tț]ar|rtier|ndar|slar)\p{L}{0,4}(?![\p{L}]))/u'],
            ['câ', 'câ', 'vârst', 'bătrân', 'tânăr', 'înmormânt', 'mormânt', 'până', '$1â'], $q);
        $part = '(?=(?: nu)? (?:n[aă]scut|(?:re)?c[aă]s[aă]torit|m[aă]ritat|[iî]nsurat|cununat|botezat|mutat|stabilit|recunoscut)(?![\p{L}]))';
        $q = (string) preg_replace(['/(?<![\p{L}])s(?: a|a)' . $part . '/iu', '/(?<![\p{L}])(?<![tțv] )s(?: au|au)' . $part . '/iu'], ['s-a', 's-au'], $q);

        // « 7 mai », « în mai 1950 », « luna mai » : le mois ; « mai mult », « cel mai » : plus
        $q = (string) preg_replace('/(?<=\d) mai(?![\p{L}\p{N}])(?! (?:mul[tț]|pu[tț]in|t[aâ]n|b[aă]tr|vech|des |mar[ei] ))/iu', ' maiu', $q);
        $q = (string) preg_replace('/(?<![\p{L}])([iî]n|din|prin|luna|lunii|de|spre) mai(?![\p{L}\p{N}])(?! (?:mul[tț]|pu[tț]in|t[aâ]n|b[aă]tr|vech|mar[ei] ))/iu', '$1 maiu', $q);
        $q = (string) preg_replace('/(?<![\p{L}\p{N}])mai(?= \d{3,4}(?!\d)| *[?!.]* *$)/iu', 'maiu', $q);
        // « la sfârșitul secolului al XVIII-lea » : tout le siècle, comme en français
        $sub('(?:pe )?(?:(?:de )?la|spre|catre|in) (?:sfarsitul|finele|inceputul|mijlocul|jumatatea|(?:prima|a doua) (?:jumatate|parte) a)(?= (?:secolului|veacului|anilor) )', 'în');
        // « anii '50 » → « anii 1950 »
        $q = (string) preg_replace('/(?<![\p{L}])(anii|anilor) \'?([1-9])0(?!\d)/iu', '$1 19${2}0', $q);
        // « al douăzeci și unulea » ; « douăzeci și cinci » → 25 ; un nombre en lettres devant « ani » → en chiffres
        $sub('al douazeci si unulea', 'al XXI-lea');
        $tens = ['douazeci' => 20, 'treizeci' => 30, 'patruzeci' => 40, 'cincizeci' => 50, 'saizeci' => 60, 'saptezeci' => 70, 'optzeci' => 80, 'nouazeci' => 90];
        $unit = ['unu' => 1, 'una' => 1, 'doi' => 2, 'doua' => 2, 'trei' => 3, 'patru' => 4, 'cinci' => 5, 'sase' => 6, 'sapte' => 7, 'opt' => 8, 'noua' => 9];
        $teen = ['zece' => 10, 'unsprezece' => 11, 'doisprezece' => 12, 'douasprezece' => 12, 'treisprezece' => 13, 'paisprezece' => 14, 'patrusprezece' => 14, 'cincisprezece' => 15, 'saisprezece' => 16, 'saptesprezece' => 17, 'optsprezece' => 18, 'nouasprezece' => 19];
        $q = (string) preg_replace_callback($re('(' . implode('|', array_keys($tens)) . ') si (' . implode('|', array_keys($unit)) . ')'), static fn($m) => (string) ($tens[qi_fold($m[1])] + $unit[qi_fold($m[2])]), $q);
        $q = (string) preg_replace_callback($re('(' . implode('|', array_keys($tens + $teen + $unit)) . ')(?= (?:de )?ani)'), static fn($m) => (string) (($tens + $teen + $unit)[qi_fold($m[1])]), $q);
        $sub('o suta(?= de ani)', '100'); $sub('doi', '2'); $sub('opt', '8'); $sub('noua(?= (?:copii|frati|persoane|ori|generatii|casatorii))', '9'); // « DOI », « opt », « noua » : des mots d'ailleurs, ils ne comptent pas pour reconnaître le roumain
        // les lieux en plusieurs mots (le lieu seul serait mis de côté) ; « mort pentru Franța »
        $sub('(?:tarile|tarilor) de jos', 'Olanda'); $sub('(?:marea|marii) britani(?:e|a|ei)|regatul unit', 'Anglia'); $sub('statele unite(?: ale americii)?|statelor unite(?: ale americii)?', 'America');
        $sub('(comuna|comunei) din paris', 'comuna pariziana'); $sub('(razboi|razboiul|razboiului)(?: de (?:independenta|eliberare))? (?:din|al) algeri(?:a|ei)', '$1 algerian');
        $sub('pentru (?:franta|patria sa|patria lor)', 'pentru patrie');
        $sub('(a|au) trait (?:peste|mai mult de|dupa)(?= \d{1,3}(?: de)? ani)', '$1 murit dupa'); $sub('(a|au) trait (?:sub|mai putin de)(?= \d{1,3}(?: de)? ani)', '$1 murit inainte de'); $sub('(a|au) trait(?: pana la(?: varsta de)?)?(?= \d{1,3}(?: de)? ani)', '$1 murit la'); // « a trăit peste 75 de ani »
        // une question d'âge : « Câți ani avea Pierre Durand când a murit? » → « … la moarte » (sinon « când a murit » = quand)
        if (preg_match($re('cati ani|varsta|cat de (?:batran|tanar)a?'), $q)) {
            $sub('(?:atunci )?(?:cand|in ziua in care|in momentul in care|in anul in care) (?:a|au) (?:murit|decedat|raposat)', 'la moarte');
            $sub('(?:atunci )?(?:cand|in ziua in care|in momentul in care|in anul in care) s-(?:a|au) (?:casatorit|insurat|maritat|cununat)', 'la casatorie');
        }

        // oui ou non : « Are Petrus Mazaud frați? », « Petrus Mazaud a avut copii? » → « Petrus Mazaud zzavut copii » (« a-t-il eu des ») ;
        // « A murit Pierre Durand în război? » : le nom d'abord ; « Este Paul Mazaud rudă cu mine? » : le lien avec Paul Mazaud
        $names = static function (string $s) use ($isName): bool { foreach (preg_split('/[ -]+/u', trim($s)) ?: [] as $x) { if ($x !== '' && !in_array(qi_fold($x), ['le', 'la', 'de', 'du', 'des', 'saint', 'sainte'], true) && !$isName($x)) { return false; } } return true; };
        $who = '((?:[\p{L}\'’-]+ ){1,5}?)'; $has = '(?:a avut|au avut|are|avea|aveau)';
        $what = '((?:un |o |vreun |vreo |și )?' . strtr('(?:copii|copil|fii|fiice|baieti|fete|frati|frate|surori|sora|parinti|bunici|strabunici|nepoti|nepoate|veri|unchi|matusi|sotie|sot|nevasta|cumnati|nasi|nas|fini|stramosi|urmasi|descendenti)', ['a' => '[aăâ]', 'i' => '[iîâ]', 's' => '[sș]', 't' => '[tț]']) . ')(?![\p{L}])';
        foreach (['/^([^\p{L}]*(?:oare )?)' . $has . ' ' . $who . $what . '/iu', '/^([^\p{L}]*(?:oare )?)' . $who . $has . ' ' . $what . '/iu'] as $yes) {
            if (preg_match($yes, $q, $m) && $names($m[2])) { $q = $m[1] . $m[2] . 'zzavut ' . preg_replace('/^(?:un|o|vreun|vreo|și) /iu', '', $m[3]) . substr($q, strlen($m[0])); break; }
        }
        if (preg_match('/^([^\p{L}]*(?:oare )?)(a murit|a c[aă]zut) ' . $who . '((?:[iî]n|la|pe) (?:r[aă]zboi|front|lupt[aă]).*)$/iu', $q, $m) && $names($m[3])) { $q = $m[1] . $m[3] . $m[2] . ' ' . $m[4]; }
        if (preg_match('/^([^\p{L}]*(?:oare )?)(?:este|e|era) ' . $who . '(?:o |vreo )?(?:rud[aă]|[iî]nrudit[aă]?) (?:cu mine|cu noi|de-a mea|de-ale mele)/iu', $q, $m) && $names($m[2])) { $q = $m[1] . 'ce legătură am cu ' . trim($m[2]) . substr($q, strlen($m[0])); }

        // « meu / mea / mei / mele » devant le nom ; après un génitif (« fratele tatălui meu ») : « fratele de mes pères »
        $my = 'meu|mea|mei|mele|nostru|noastra|nostri|noastre'; $w = '(\p{L}+)';
        $sub('((?:cel|cea|cei|cele) mai \p{L}+ \p{L}+) (?:al|a|ai|ale) (?:' . $my . ')', '$1'); // « cel mai vechi strămoș al meu »
        $sub($w . ' ((?:din|de) partea (?:tatalui|mamei)|din partea (?:tatei|mamei)|dinspre (?:tata|mama)) (' . $my . ')', '$3 $1 $2'); // « bunicii din partea mamei mele »
        $sub($w . ' (?:al|a|ai|ale) (' . $my . ')', '$1 $2'); // « un strămoș al meu »
        $kin = '(?:unchi|matus|frat|suror|sora|fii|fiu|fiic|parinti|bunic|strabunic|nepo|stranepo|cumnat|ver|vru|nas|fin|socr|soacr|mama|tata|stramos)';
        $sub('(' . $kin . '(?:\p{L}*)) si (\p{L}+) (' . $my . ')', '$3 $1 și $2'); // « unchiul și mătușa mea » : le possessif vaut pour les deux
        $sub('lui ' . $w . '-(' . $my . ')', 'lui $2 $1'); $sub($w . '-(' . $my . ')', '$2 $1'); // « frate-meu »
        $skip = array_flip(['al', 'a', 'ai', 'ale', 'cel', 'cea', 'cei', 'cele', 'si', 'sau', 'cu', 'de', 'la', 'in', 'pe', 'nu', 'sunt', 'este', 'e', 'era', 'erau', 'care', 'lui', 'mai', 'vechi']);
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}-])(\p{L}+(?:-\p{L}+)*) (meu|mea|mei|mele|nostru|noastr[aă]|no[sș]tri|noastre)(?![\p{L}\p{N}-])/iu', static function ($m) use ($isName, $skip) {
            $f = qi_fold($m[1]); $p = qi_fold($m[2]);
            if (isset($skip[$f]) || $isName($m[1])) { return $m[0]; }
            $word = mb_strtolower($m[1]);
            $of = preg_match('/l(?:ui|or)$/', $f) || (in_array($p, ['mele', 'noastre'], true) && preg_match('/(?:ei|ii)$/', $f));
            if ($of && $p === 'mele') { $word = ['bunicii' => 'bunica', 'strabunicii' => 'străbunica'][$f] ?? $word; } // « sora bunicii mele » : la grand-mère
            return ($of ? 'lui ' : '') . $m[2] . ' ' . $word;
        }, $q);

        // « Durandii », « copiii Mazauzilor » : la famille
        return (string) preg_replace_callback('/(?<![\p{L}\p{N}-])(\p{Lu}\p{L}{2,}?)-?(ii|ilor)(?![\p{L}\p{N}-])/u', static fn($m) => $isName($m[1]) ? 'familia ' . $m[1] : $m[0], $q);
    },

    'exonyms' => [
        'France' => 'franta frantei', 'Bretagne' => 'bretaniei bretagnei', 'Normandie' => 'normandiei', 'Bourgogne' => 'burgundia burgundiei', 'Picardie' => 'picardiei', 'Flandre' => 'flandra flandrei', 'Alsace' => 'alsacia alsaciei', 'Lorraine' => 'lorenei', 'Savoie' => 'savoiei',
        'Corse' => 'corsicii corsicai', 'Provence' => 'proventa proventei', 'Auvergne' => 'auvergnei', 'Gascogne' => 'gasconia gasconiei', 'Aquitaine' => 'acvitania acvitaniei', 'Champagne' => 'champagnei',
        'Paris' => 'parisul parisului', 'Lyon' => 'lyonul lyonului', 'Marseille' => 'marsilia marsiliei', 'Nice' => 'nisa nisei', 'Strasbourg' => 'strasburg strasburgul strasburgului strasbourgul strasbourgului', 'Bordeaux' => 'bordeauxului', 'Dunkerque' => 'dunkerqueului',
        'Bruxelles' => 'bruxellesul bruxellesului', 'Anvers' => 'antwerpen', 'Genève' => 'geneva genevei', 'Rome' => 'romei', 'Milan' => 'milano', 'Turin' => 'torino', 'Vienne' => 'viena vienei', 'Londres' => 'londra londrei', 'Varsovie' => 'varsovia varsoviei', 'Bucarest' => 'bucuresti bucurestiul bucurestiului',
        'Belgique' => 'belgiei', 'Allemagne' => 'germaniei', 'Espagne' => 'spania spaniei', 'Italie' => 'italiei', 'Suisse' => 'elvetia elvetiei', 'Angleterre' => 'angliei', 'Pologne' => 'polonia poloniei', 'Algérie' => 'algeriei', 'Pays-Bas' => 'olanda olandei',
        'Luxembourg' => 'luxemburg luxemburgul luxemburgului', 'Autriche' => 'austria austriei', 'Hongrie' => 'ungaria ungariei', 'Roumanie' => 'romania romaniei', 'Russie' => 'rusia rusiei', 'Portugal' => 'portugalia portugaliei', 'Grèce' => 'grecia greciei', 'Turquie' => 'turcia turciei',
        'Ukraine' => 'ucraina ucrainei', 'Moldavie' => 'moldova moldovei', 'Bulgarie' => 'bulgaria bulgariei', 'Serbie' => 'serbia serbiei', 'Irlande' => 'irlanda irlandei', 'Écosse' => 'scotia scotiei', 'Suède' => 'suedia suediei', 'Maroc' => 'marocul marocului', 'Tunisie' => 'tunisia tunisiei', 'États-Unis' => 'america americii',
    ],
];
