<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🌐 « Poser une question » en danois (contrat : LISEZMOI.md à côté).
 *
 * Ce que la langue a de particulier :
 *  - sans accents, « børn » (enfants) s'écrit « born », comme le mot anglais : il ne sert jamais à reconnaître la langue, il est
 *    traduit à la fin des tournures ; « før » (avant) et « for » (pour) se confondent, « år » (an) s'écrit « ar » ;
 *  - presque la même chose qu'en norvégien : les mots qui les séparent (hvornår, af, blev, hvad, uden, efter…) sont dans `markers` ;
 *  - « hvor » veut dire « où », mais « hvor mange » combien, « hvor gammel » quel âge, « hvor længe » combien de temps ;
 *  - le siècle se dit « 1700-tallet » (= XVIIIe), la décennie « 1850'erne » ; une famille au pluriel : « Duponterne » ;
 *  - le génitif est un -s collé, sans apostrophe (« Petrus Mazauds børn »), une apostrophe seule après un -s (« Jean Combes' gudfar ») :
 *    `prepare` remet l'ordre du français ; le participe finit souvent la phrase (« Hvornår blev Petrus Mazaud født? ») ;
 *  - la parenté dit le côté : farfar / morfar, faster / moster, farbror / morbror.
 */

/** les mots qui peuvent suivre un génitif (avec leurs accents) : parenté, puis ce qu'on demande d'une fiche */
$kin = 'børnebørn|barnebarn|oldebørn|oldebarn|børn|barn|sønnesønner|sønnesøn|sønner|søn|døtre|datter|dattersønner|dattersøn|sønnedøtre|sønnedatter|datterdøtre|datterdatter'
    . '|oldeforældre|bedsteforældre|farforældre|morforældre|svigerforældre|gudforældre|forældre|oldefar|oldemor|bedstefar|bedstemor|farfar|morfar|farmor|mormor|far|fader|mor|moder'
    . '|halvsøskende|søskendebørn|søskende|halvbrødre|halvbror|halvsøstre|halvsøster|brødre|bror|broder|søstre|søster|farbrødre|farbror|morbrødre|morbror|fastre|faster|mostre|moster|onkler|onkel|tanter|tante'
    . '|nevøer|nevø|niecer|niece|halvfætre|halvfætter|halvkusiner|halvkusine|fætre|fætter|kusiner|kusine|næstsøskendebørn|næstsøskendebarn|tremenninge'
    . '|ægtefæller|ægtefælle|ægtemand|mand|koner|kone|hustruer|hustru|partner|svigerfar|svigermor|svogre|svoger|svigerinder|svigerinde|svigersønner|svigersøn|svigerdøtre|svigerdatter|stedfar|stedmor'
    . '|gudfar|gudmor|gudbørn|gudbarn|faddere|fadder|arvinger|arving|efterkommere|efterkommer|forfædre|forfader|aner|ane|slægtninge|slægt|familie|slægtstræ|stamtræ|anetavle'
    . '|fødselsdato|fødselsdag|fødested|fødeby|fødselsår|fødsel|dødsdato|dødsdag|dødssted|dødsår|død|vielsesdato|vielse|bryllupsdato|bryllup|giftermål|ægteskab|dåb|begravelse|alder|erhverv|arbejde|job|stilling|fag';

return [
    'name' => 'danois',
    'near' => ['nb', 'sv'],
    'markers' => 'hvornar hvem hvad hvilke hvilken hvilket hvor hvordan hvorfor af og ikke uden mellem efter blev havde fik jeg mig sig fodt giftede levede dode oplevede faldt faldne foraeldre forfaedre soskende bornene maend kvinder'
        . ' aeldste laengst yngst yngste hyppigste almindelige verdenskrig erhverv slaegt slaegten slaegtstrae slaegtstraeet stamtrae stamtraeet databasen efternavn efternavnet fornavn fornavne navnet stadig oftest flest mange nogen nogle noget gennemsnit gennemsnitsalder gennemsnitsalderen gennemsnitlig gennemsnitlige gennemsnitligt middellevetid tallet datoer umulige urimelige modstridende'
        . ' faetter faetre kusine kusiner onkler tanter farbror morbror faster fastre moster mostre farfar morfar farmor mormor bedsteforaeldre nevoer niecer svogre svigerinder ugift ugifte bornlos bornlose barnlos barnlose arbejdede lavede boede hedder hed ved fortael vis mangler dodsdato mistede udenfor frankrig fejl datoer datoerne',

    'detect' => ['/(?<![\p{L}])i\s+familie\s+med(?![\p{L}])/iu' => 2, '/(?<![\p{L}])min\s+\p{L}+s\s+mand(?![\p{L}])/iu' => 1, '/(?<![\p{L}])(?:min|mit|mine)\s+(?:\p{L}{0,12})(?:far|mor|bror|søster|moster|faster|søn|datter|fætter|kusine|onkel|tante|kone|hustru|mand|forældre|søskende|brødre|søstre|børn|sønner|døtre|fætre|kusiner)s\s+\p{L}/iu' => 2, '/(?<![\p{L}])børn(?![\p{L}])/iu' => 2, '/(?<![\p{L}])før(?![\p{L}])/iu' => 1], // avec leur ø : sans accents, « born » et « for » sont anglais

    /* ═════ les tournures, des plus précises aux plus courtes ═════ */
    'rules' => static function (string $Y, string $N, string $months): array {
        $A = '(?:ane|anen|aner|anerne|(?:for|stam)(?:fader|faderen|faedre|faedrene|moder|moderen|modre|modrene))'; // ane, forfædre…
        $M = '(?:gennemsnitsalder|gennemsnitsalderen|gennemsnitlige? alder)'; // âge moyen
        $T = '(?:slaegt|slaegten|familie|familien|slaegtstrae|slaegtstraeet|stamtrae|stamtraeet|trae|traeet|database|databasen|base|basen|register|registret)';
        $X = '(\x{E000}.(?: \x{E000}.){0,4})'; // un nom de la base
        $W = '(?:der |som )?'; // « … der blev gift »
        $year = '(1\d{3}|20\d{2})'; // une année écrite seule
        $L = '(?= (?:i|pa|fra|ved) \x{E000})'; // « … i Lille »
        $B = 'b(?:orn|arn)'; // børn, et « barn » (au pluriel, en norvégien : à égalité, la question est lue en danois)
        $R = [
            // un âge ou une date déjà lus juste après (« blev over 90 år »)
            [$W . '(?:blev|levede|naede|har levet|er blevet)(?: (?:til|i))?(?=\s+\x{E001})', 'mort'],
            [$W . '(?:var|er)\s+(\x{E001}.)\s+(?:da (?:han|hun|de) (?:blev gift|giftede sig|blev viet)|ved (?:vielsen|brylluppet|giftermalet))', 'marié $1'], [$W . '(?:var|er)\s+(\x{E001}.)\s+(?:da (?:han|hun|de) dode|ved (?:sin )?dod(?:en)?)', 'mort $1'],
            [$W . '(?:dode|er dod),? (?:inden|for) (?:han|hun|de) (?:fyldte|blev|var) ' . $N . '(?: ar)?', 'mort avant $1 ans'], [$W . '(?:blev gift|giftede sig),? (?:inden|for) (?:han|hun|de) (?:fyldte|blev|var) ' . $N . '(?: ar)?', 'marié avant $1 ans'],
            [$W . '(?:blev|er blevet) (?:over )?100 ar(?: gam(?:mel|le))?|hundredarige?', 'centenaires'],
            ['(?:(?:i|under) )?ar (1[0-4]|[1-9])(?! ar(?![\p{L}]))', "en l'an $1"], // « år III » : le calendrier républicain (« prepare » a mis le chiffre)
            // « le même jour que moi », le lien
            ['(?:(?:hvem|hvilke) )?(?:(?:er|blev|har) )?(?:fodt |fodselsdag )?(?:pa )?(?:(?:den|praecis|nojagtig) )?samme (?:dag|fodselsdag|dato)(?: og maned)? som (?:mig|jeg|min)(?: (?:er )?fodt)?|(?:(?:hvem|hvilke) )?deler (?:min )?fodselsdag(?: med mig)?', 'qui est né le même jour que moi'],
            ['(?:(?:hvordan|pa hvilken made) )?er (?:jeg|vi) (?:i familie|i slaegt|beslaegtede?t?|relateret|forbundet) (?:med|til)', 'mon lien avec'],
            ['(?:(?:hvordan|pa hvilken made) )?(?:er|var) (.{1,80}?) (?:i familie|i slaegt|beslaegtede?t?|relateret) (?:med|til) (?:mig|os)|(?:hvem|hvad) (?:er|var) (.{1,80}?) for mig', 'mon lien avec $1'],
            ['(?:hvad er )?(?:min|mit|mine) (?:slaegtskab|slaegtskabsforhold|relation|forbindelse|forhold|slaegtsforbindelse) (?:med|til)', 'mon lien avec'],
            ['(?:(?:hvordan|pa hvilken made) )?(?:er|var) (.{1,80}?) og (.{1,80}?) (?:i familie|i slaegt|beslaegtede?t?|relaterede?t?)(?: med hinanden)?', 'quel est le lien entre $1 et $2'],
            ['(?:(?:hvordan|pa hvilken made) )?(?:er|var) (.{1,80}?) (?:i familie|i slaegt|beslaegtede?t?|relateret) (?:med|til)', 'quel est le lien entre $1 et'],
            ['(?:hvad er )?(?:slaegtskabet|slaegtskab|slaegtskabsforholdet|relationen|forbindelsen|forholdet) mellem (.{1,80}?) og', 'quel est le lien entre $1 et'],
            ['(?:den )?samme dag', 'le même jour'],
            // « Fortæl om… », « Hvad hedder… », « Kan du vise… », « i min slægt »
            ['fortael(?: mig| lidt| mere)? (?:om|noget om|alt om)|hvad ved (?:du|man|vi|jeg) om', 'parle-moi de'],
            ['(?:hvad|hvilke|hvilket) (?:hedder|hed|kaldes|kaldtes|(?:er|var) navne(?:t|ne) pa)', 'quels sont'], ['(?:kan|kunne|vil) du (?:vise|liste|finde|give|sige|fortaelle)(?: mig| os)?(?: en liste (?:over|med))?|(?:vis|giv|find|sig)(?: mig| os)(?: en liste (?:over|med))?|ved du(?: om)?|jeg (?:vil(?: gerne)?|vil godt) (?:vide|se)|(?:en )?liste (?:over|med)', ''],
            ['(?:i|fra|inden for) (?:(?:min|mit|mine|hele|vores|denne|dette) )?' . $T, ''],
            // les moyennes (avant « ved døden », « blev gift »)
            ['(?:i hvilken alder|hvor gam(?:mel|le)) (?:giftede (?:man|folk|de) sig|blev (?:man|folk|de) gifte?|var (?:man|folk|de),? (?:da|nar) (?:man|de) (?:giftede sig|blev gifte?))|hvornar giftede (?:man|folk) sig', 'âge moyen au mariage'], ['i hvilken alder dode (?:man|folk|de)|hvor laenge levede (?:man|folk)', 'âge moyen au décès'],
            [$M . ' (?:ved|nar|da) (?:(?:fodslen af )?(?:det |deres |sit )?forste barn|(?:det )?forste barn(?:et)?s fodsel|(?:de|man|hun|han) fik (?:deres |sit |det )?forste barn)|' . $M . ' for forstegangsforaeldre', 'âge moyen au premier enfant'],
            [$M . ' (?:ved|for|nar|da) (?:det )?(?:forste )?(?:vielsen?|brylluppet|bryllup|giftermalet|giftermal|aegteskabet|aegteskab|(?:de|man|folk) (?:blev gift|giftede sig))', 'âge moyen au mariage'],
            [$M . ' (?:ved|for) (?:deres |sin )?(?:doden|dod|dodsfaldet|dodsfald)|middellevetiden?|(?:gennemsnitlige? )?(?:levealderen?|dodsalderen?|levetiden?)|hvor gamle blev (?:man|folk|de)(?: i gennemsnit)?', 'âge moyen au décès'],
            [$M, 'âge moyen'], ['medianalderen?', 'âge médian'], ['i gennemsnit|gennemsnitligt', 'en moyenne'], ['gennemsnitlige?|gennemsnittet', 'moyen'],
            // les records
            [$W . '(?:har )?(?:levede|levet|blev|blevet) (?:aller)?(?:laengst|aeldst)|(?:det )?laengste liv|hojeste alder', 'a vécu le plus longtemps'],
            [$W . '(?:dode|er dod) (?:som )?(?:den |de )?(?:aller)?yngste?|yngste? (?:da (?:han|hun|de) dode|ved (?:sin )?dod(?:en)?)', 'mort le plus jeune'],
            [$W . '(?:blev gift|giftede sig|er gift|blev viet|gift) (?:som )?(?:den |de )?(?:aller)?(?:yngste?|tidligst)|yngste? (?:da (?:han|hun|de) (?:blev gift|giftede sig)|ved (?:sin |sit |deres )?(?:vielsen?|bryllup(?:pet)?|giftermal(?:et)?)|gift)', "s'est marié le plus jeune"],
            [$W . '(?:blev gift|giftede sig|er gift|blev viet|gift) (?:som )?(?:den |de )?(?:aller)?(?:aeldste?|senest)|aeldste? (?:da (?:han|hun|de) (?:blev gift|giftede sig)|ved (?:sin |sit |deres )?(?:vielsen?|bryllup(?:pet)?|giftermal(?:et)?)|gift)', "s'est marié le plus tard"],
            ['(?:den )?storste? (?:alders)?forskel(?:len)?(?: i alder)?(?: mellem (?:to )?(?:aegtefaellerne|aegtefaeller|aegtefolk|mand og kone))?', "plus grand écart d'âge entre époux"],
            ['hvor (?:er|blev) (?:der )?(?:de )?(?:aller)?fleste?(?: (?:personer|mennesker|born|aner))?(?: fodt)?|hvor (?:er|blev) (?:der )?fodt (?:aller)?flest(?: (?:personer|mennesker|born|aner))?|hyppigste fodested(?:er)?', 'lieux de naissance les plus fréquents'],
            ['hvor dode (?:der )?(?:de )?(?:aller)?fleste?(?: (?:personer|mennesker|aner))?|hyppigste dodssted(?:er)?', 'lieux de décès les plus fréquents'],
            ['(?:blev|er) (?:der |man )?(?:fodt (?:aller)?(?:flest|mest|oftest)(?: (?:born|personer|mennesker))?|(?:de )?(?:aller)?(?:fleste?|oftest)(?: (?:born|personer|mennesker))? fodt)|flest fodsler', 'né le plus'],
            ['dode (?:der |man |folk )?(?:de )?(?:aller)?(?:fleste?|mest|oftest)(?: (?:personer|mennesker))?|flest dodsfald', 'mort le plus'],
            ['blev (?:der |man |folk )?(?:(?:de )?(?:aller)?(?:fleste?|mest|oftest)(?: (?:personer|mennesker))? (?:gift|viet)|(?:gift|viet) (?:aller)?(?:flest|mest|oftest))|giftede (?:man|folk|de fleste|flest|de) sig(?: (?:aller)?(?:mest|oftest|flest))?|(?:de )?(?:aller)?fleste? (?:vielser|bryllupper|giftermal)', 'marié le plus'],
            ['(?:de )?(?:aller)?fleste? (?:' . $B . '|bornene|barna)|(?:den )?storste (?:familie|borneflok|soskendeflok)', "le plus d'enfants"],
            ['(?:(?:hvem|hvilken|hvilke|hvad) (?:er|var) )?(?:(?:den|de|min|mine|vores) )?(?:aller)?(?:aeldste|tidligste|fjerneste) (?:kendte )?' . $A, "quel est l'ancêtre le plus ancien"],
            ['(?:(?:den|de) )?(?:aller)?aeldste (?:person|personer|menneske|mennesker|slaegtning|slaegtninge)|(?:den )?(?:aller)?aeldste?(?! i )', 'le plus vieux'],
            ['(?:de |den |det )?(?:(?:aller)?(?:hyppigste?|almindeligste?|populaereste?)|(?:aller)?mest (?:almindelige?|udbredte?|brugte?|anvendte?|populaere?)|oftest forekommende)', 'les plus fréquents'],
            // l'âge d'une personne
            ['hvor gam(?:mel|le) (?:ville|er)', 'quel âge aurait'], ['hvor gam(?:mel|le) (?:var|blev|naede)|i hvilken alder|hvilken alder (?:havde|naede|var|blev)|alder(?:en)? (?:af|for|pa)', 'quel âge avait'], ['hvor (?:laenge levede|mange ar (?:levede|blev))', 'combien de temps a vécu'],
            ['(?:da|nar) (?:han|hun|de) (?:blev gift|giftede sig|blev viet)|ved (?:sit |sin |deres |hans |hendes )?(?:forste )?(?:brylluppet|bryllup|vielsen|vielse|giftermalet|giftermal|aegteskab)', 'à son mariage'],
            ['(?:da|nar) (?:han|hun|de) (?:dode|gik bort)|ved (?:sin |deres |hans |hendes )?(?:doden|dod|dodsfaldet|dodsfald)', 'à sa mort'],
            // les comptes
            ['hvor mange (?:personer|mennesker|individer)(?: (?:er der|er det|findes der|findes|har jeg)(?!\s+\x{E000}))?', 'combien de personnes'],
            ['hvor mange(?= (?:er|var|blev|dode|giftede|levede|boede|der|som|i|pa|for|efter|mellem|af)(?![\p{L}\p{N}]))', 'combien de personnes'],
            ['hvor mange|antallet af|antal', 'combien de'],
            // les guerres, la Révolution, l'épidémie
            [$W . '(?:har |havde )?(?:oplev(?:ede|et|er)|gennemlev(?:ede|et)|deltog i|kaempede i|var med i)', 'a connu'],
            // « døde i første verdenskrig » : « en la Grande Guerre » ne veut rien dire en français ; « 1914-1918 » seul reste une période (« født 1914-1918 »)
            ['(?:levede|var i live) (?:under |mellem |i |arene )?1914(?: ?[-–] ?| og )(?:19)?18', 'vivants pendant la grande guerre'], ['(?:levede|var i live) (?:under |mellem |i |arene )?1939(?: ?[-–] ?| og )(?:19)?45', 'vivants pendant la seconde guerre mondiale'],
            ['(?:i|under) (?:den )?(?:forste verdenskrig|1\. ?verdenskrig|store krig)', 'pendant la grande guerre'], ['(?:i|under) (?:den )?(?:anden verdenskrig|2\. ?verdenskrig)', 'pendant la seconde guerre mondiale'],
            ['(?:i|under) (?:(?:den )?(?:fransk-tyske|fransk-preussiske|tysk-franske) krig|krigen (?:i )?1870(?:-1871|-71)?)', 'pendant la guerre de 1870'],
            ['(?:den )?(?:forste verdenskrig|1\. ?verdenskrig|store krig)', 'la grande guerre'], ['(?:den )?(?:anden verdenskrig|2\. ?verdenskrig)', 'la seconde guerre mondiale'],
            ['(?:den )?(?:fransk-tyske|fransk-preussiske|tysk-franske) krig|krigen (?:i )?1870(?:-1871|-71)?', 'la guerre de 1870'], ['algeriekrigen|algierkrigen|(?:den )?algeriske (?:krig|frihedskrig|uafhaengighedskrig)', "la guerre d'algérie"],
            ['(?:den )?franske revolution|revolutionen', 'la révolution française'], ['(?:det )?forste kejserdomme|napoleonskrigene|napoleonstiden|napoleons tid', 'le premier empire'],
            ['pariserkommunen', 'la commune de paris'], ['(?:den )?spanske syge', 'la grippe espagnole'], ['(?:la )?belle epoque', 'la belle époque'],
            [$W . '(?:faldt|faldet|faldne|dode|dod) for \x{E000}.', 'mort pour la France'],
            [$W . '(?:(?:er|blev|har) )?(?:faldt|falden|faldne|faldet)(?: i (?:krig|krigen|kamp|felten|strid))?|' . $W . '(?:dode|dod|omkom|draebt|blev draebt) i (?:en )?krig(?:en)?|krigsdode?|krigsfaldne', 'mort à la guerre'],
            ['(?:dode|dod) under', 'mort pendant'], ['under(?=\s+(?:de[nt]?\s+)?\x{E001})|under(?= (?:de[nt]|krigen|revolutionen))', 'pendant'],
            // ce qui manque
            [$W . '(?:(?:er|blev|var) )?fodt uden ?for(?= \x{E000})', 'pas né à'], [$W . '(?:er )?dode? uden ?for(?= \x{E000})', 'pas mort à'], [$W . '(?:(?:blev|er|var) )?(?:gifte?|viet|giftede sig) uden ?for(?= \x{E000})', 'pas marié à'], // « født uden for Frankrig »
            // « der ikke er født i Lille », « døde ikke i Verdun » : la négation devant le participe, comme en français
            [$W . '(?:ikke (?:(?:er|var|blev|ble) )?fodt|(?:er|var|blev|ble) ikke fodt)' . $L, 'pas né'], [$W . '(?:ikke (?:er )?dode?|er ikke dode?|dode ikke)' . $L, 'pas mort'],
            [$W . '(?:ikke (?:(?:er|var|blev|ble) )?(?:gifte?|viet)|(?:er|var|blev|ble) ikke (?:gifte?|viet)|ikke giftede sig|giftede sig ikke)' . $L, 'pas marié'],
            [$W . '(?:ikke (?:(?:er|blev|ble) )?dobt|(?:er|blev|ble) ikke dobt)' . $L, 'pas baptisé'], [$W . '(?:er ikke|ikke er) dode?', 'vivants'],
            [$W . '(?:hvilke )?(?:ikke er|ikke var|er ikke|var ikke|ikke horer til)(?: blandt)? (?:mine |direkte |nogen |nogle )?' . $A . '|ikke-' . $A, 'qui ne sont pas des ancêtres'],
            ['(?:uden|mangler|med ukendt) (?:kendt |nogen |en )?(?:dodsdato|dodsdag|dodsar)|dodsdato(?:en)? (?:mangler|er ukendt)', 'sans date de décès'],
            ['(?:uden|mangler|med ukendt) (?:kendt |nogen |en )?(?:fodselsdato|fodselsdag|fodselsar)|fodselsdato(?:en)? (?:mangler|er ukendt)', 'sans date de naissance'],
            ['(?:uden|mangler|med ukendt) (?:kendt |nogen |en )?(?:vielsesdato|bryllupsdato|bryllupsdag|vielsesar|bryllupsar)|(?:vielsesdato|bryllupsdato)(?:en)? mangler', 'sans date de mariage'],
            ['(?:uden (?:kendte )?|mangler (?:kendte )?|med ukendte )foraeldre', 'sans parents connus'], ['(?:uden|mangler) (?:nogen )?(?:kildehenvisninger|kildehenvisning|kildeangivelse|kilder|kilde)', 'sans source'],
            ['(?:uden|mangler) (?:kendt |angivet |noget |et )?(?:erhverv|beskaeftigelse|stilling|fag|arbejde|job|titel)', 'sans profession'],
            [$W . '(?:uden|fik ingen|har ingen|havde ingen|fik aldrig(?: nogen)?|ikke (?:fik|har|havde)(?: nogen)?|(?:fik|har|havde) ikke(?: nogen)?) ' . $B . '|b(?:orn|arn)lose?', 'sans enfant'],
            [$W . '(?:(?:blev|var|er) aldrig (?:blevet )?gifte?|har aldrig vaeret gifte?|aldrig (?:har vaeret |blev |er blevet |var )?gifte?|giftede sig (?:aldrig|ikke)|(?:er |var |blev )?ikke gifte?)|ugifte?|ungkarle?|pebersvende?', 'jamais mariés'],
            ['gengifte?|giftede sig (?:igen|pa ny|(?:2|flere) gange)|(?:blev )?gifte? (?:igen|pa ny|(?:2|flere) gange)', 'remariés'],
            [$W . '(?:er )?(?:stadig|endnu|fortsat) (?:lever|levende|i live)|' . $W . 'lever (?:stadig|endnu|fortsat|i ?dag)?|(?:nu)?levende|' . $W . '(?:er )?i live', 'vivants'],
            ['(?:er )?(?:dode|dod),? (?:for|inden) (?:(?:sin |sin egen |deres )?fodsel(?:en)?|(?:han|hun|de) (?:blev|var|er) fodt)', 'mort avant sa naissance'], ['(?:giftede sig|(?:(?:blev|er|var) )?(?:gifte?|viet)),? (?:for|inden) (?:(?:sin |deres )?fodsel(?:en)?|(?:han|hun|de) (?:blev|var|er) fodt)', 'mariés avant leur naissance'], ['(?:er der |hvilke )?(?:nogen |nogle )?(?:umulige|urimelige|modstridende|selvmodsigende|fejlagtige|forkerte) datoer(?:ne)?|(?:hvilke )?datoer(?:ne)? (?:der )?er (?:umulige|urimelige|modstridende|selvmodsigende|fejlagtige|forkerte)|(?:er der )?(?:nogen |nogle )?fejl i datoer(?:ne)?', 'dates incohérentes'],
            // les années (« Hvem var 20 år i 1914? », « i 1850'erne », « omkring 1850 », « i 1850 »)
            ['(?:(?:hvem|hvilke) )?' . $W . '(?:var|fyldte|blev|er) ' . $N . ' ar(?: gam(?:mel|le))?(?: (?:i aret|i ar|i|under))? ' . $Y, 'qui avait $1 ans en $2'],
            ['(?:(?:hvem|hvilke) )?' . $W . '(?:var|fyldte) i ' . $Y . ' ' . $N . ' ar(?: gam(?:mel|le))?', 'qui avait $2 ans en $1'],
            [$W . '(?:blev|er blevet|dode(?: som)?) ' . $N . ' ar(?: gam(?:mel|le))?', 'mort à $1 ans'],
            ["(?:(?:i|pa|fra|under) )?(?:arene )?(\\d{3})0(?:'?-?erne|-?tallet|-?arene)", 'dans les années $10'], ["(?:(?:i|pa|fra|under) )?([2-9])0(?:'?-?erne|-?tallet|-?arene)", 'dans les années 19$10'],
            ['(?:omkring|rundt om|cirka|circa|ca\.?|arhundredeskiftet)(?: (?:ar|aret))? ' . $Y, 'vers $1'],
            ['(?:mellem|fra) (?:(?:ar|arene) )?' . $Y . ' og ' . $Y . '|(?:i |under )?arene ' . $Y . ' ?(?:-|–|til) ?' . $Y, 'entre $1 et $2'], ['(?:fra (?:ar )?)?' . $Y . ' (?:frem )?til ' . $Y . '|' . $Y . ' ?[-–] ?' . $Y, 'de $1 à $2'],
            ['(?:for|inden|indtil|frem til|til og med|til)(?: (?:ar|aret))? ' . $Y, 'avant $1'], ['efter(?: (?:ar|aret))? ' . $Y, 'après $1'], ['(?:siden|fra og med|fra)(?: (?:ar|aret))? ' . $Y, 'depuis $1'],
            ['(?:(?:i|under) )?(?:ar|aret) ' . $Y . '|(?:i|under) ' . $year, 'en $1'], ['(?<!mars )(?<!mai )(?<![\d.] )(?<![\/.-])' . $year, 'en $1'],
            ['(?:i )?(?:hvilken|hvilke) (?:maned|maneder)', 'en quel mois'], ['(?:i )?hvilket ar', 'en quelle année'], ['(?:i |pa )?hvilken arstid', 'en quelle saison'],
            ['i ?dag|nu til dags|lige nu', 'aujourd’hui'], ['(\d{1,3}) ar(?: gam(?:mel|le))?', '$1 ans'], ['(?:pr\.?|om) (?:ar|aret)', 'par année'],
            // les quantités
            ['mindst (?:et|en)', 'au moins 1'], ['(?:flere|mere) end (?:et|en)', 'plus de 1'], ['mindst|i det mindste', 'au moins'], ['(?:flere|mere|over)(?: end)?(?= \d)', 'plus de'], ['(?:faerre|mindre|under)(?: end)?(?= \d)', 'moins de'], ['hojst|maksimalt|op til', 'au plus'],
            ['(?:kun|praecis|bare) (?:et|1) (?:enkelt )?barn|et enkelt barn', 'exactement 1 enfant'], ['kun|praecis|nojagtigt?', 'exactement'],
            ['(?:(?:der|som) (?:har|havde|fik)|med) ' . $B, 'ayant eu des enfants'], ['(?:havde|fik|har) ' . $X . ' (?:nogen |nogle )?' . $B, "\$1 a-t-il eu des enfants"],
            // les outils
            ['(?:hvilke|hvad) (?:dokumenter|kilder|akter|attester|oplysninger)? ?(?:mangler jeg|mangler der|mangler)|(?:dokumenter|akter|attester) (?:der|som) mangler|manglende (?:dokumenter|akter|attester)', 'quels actes me manquent'],
            ['hvor (?:skal|kan|bor) (?:jeg|man) (?:lede|soge|finde|kigge)(?: efter)?', 'où chercher'],
            // la personne elle-même : son conjoint, son métier, « Hvem var… », « Petrus Mazauds fødested »
            ['(?:hvem|hvilke) (?:er|var|blev) ' . $X . ' gift med|hvem giftede (?:sig )?' . $X . ' sig med|hvem giftede sig ' . $X . ' med|gift(?:ede sig|e)? med(?=\s+\x{E000})', 'les conjoints de $1$2$3'],
            ['hvad (?:arbejdede|lavede|levede|beskaeftigede|var) (.{1,80}?) (?:som|med|af|sig med|af erhverv)|hvad (?:arbejdede|lavede)(?=\s+\x{E000})', 'quel métier avait $1'], ['(?:erhverv|arbejde|job|stilling|fag)(?:et|en)? (?:af|for)', 'quel métier avait'],
            [$W . '(?:har |havde )?(?:arbejdede|arbejdet|arbejder|virkede|var ansat|ernaerede sig) som', 'était'],
            ['(?:fodested|fodestedet|fodeby|fodebyen) (?:af|for|til)', 'où est né'], ['(?:dodssted|dodsstedet) (?:af|for|til)', 'où est mort'], ['fodselsar(?:et)? (?:af|for|til)', 'quand est né'], ['dodsar(?:et)? (?:af|for|til)', 'quand est mort'], ['(?:vielse|vielsen|bryllup|brylluppet|giftermal|giftermalet|vielsesdato|bryllupsdato) (?:af|for)', 'date de mariage de'],
            ['(?:hvem|hvad) (?:er|var)(?=\s+\x{E000})|(?:familie|familien|slaegt|slaegten|slaegtninge) af', 'parle-moi de'], ['(?:slaegtstrae|slaegtstraeet|stamtrae|stamtraeet|anetavle|anetavlen) (?:af|for)', 'ancêtres de'],
            ['(?:pr\.?|per) (?:aegte)?par|(?:pr\.?|per) aegteskab|for hvert par', 'par couple'], ['(?:pr\.?|per) (?:familie|husstand)', 'par famille'],
            ['har jeg', 'ai-je'], ['jeg har', "j'ai"],
            // les noms
            [$W . '(?:med|ved|har|havde) (?:efternavnet|slaegtsnavnet|familienavnet|efternavn)|' . $W . '(?:hedder|hed)(?=\s+\x{E000}. (?:til|i) efternavn)', 'nom de famille'], ['(?:til|i) efternavn', ''], ['(?:alle|samtlige|hvilke|nogle)(?=\s+\x{E000})', 'les'],
            [$W . '(?:hedder|hed|kaldes|kaldtes)(?: til fornavn)?|' . $W . '(?:med|ved|har|havde) (?:fornavnet|fornavn|navnet|navn)|kaldet', 'prénommés'],
            ['(?:for|dobe)navn(?:ene|et|e)?', 'prénoms'], ['(?:efter|slaegts|familie|til)?navn(?:ene|et|e)?', 'noms'],
            // « min mor », « min farfar » (un seul), puis la parenté
            ['min (?:mor|moder)', 'ma mère'], ['min (?:far|fader)', 'mon père'], ['min farfar', 'mon grand-père paternel'], ['min morfar', 'mon grand-père maternel'], ['min farmor', 'ma grand-mère paternelle'], ['min mormor', 'ma grand-mère maternelle'], ['min bedstefar', 'mon grand-père'], ['min bedstemor', 'ma grand-mère'],
            ['min (?:bror|broder)', 'mon frère'], ['min soster', 'ma sœur'], ['min son', 'mon fils'], ['min datter', 'ma fille'], ['min (?:mand|aegtemand)', 'mon mari'], ['min (?:kone|hustru)', 'ma femme'], ['min gudfar', 'mon parrain'], ['min gudmor', 'ma marraine'], ['min onkel', 'mon oncle'], ['min tante', 'ma tante'],
            ['bedsteforaeldre(?:ne)? pa (?:min |hans |hendes )?(?:fars|faedrene|den faedrene) side|(?:faedrene|paternelle) bedsteforaeldre|farforaeldre(?:ne)?|farmor og farfar|farfar og farmor', 'grands-parents paternels'],
            ['bedsteforaeldre(?:ne)? pa (?:min |hans |hendes )?(?:mors|modrene|den modrene) side|(?:modrene|maternelle) bedsteforaeldre|morforaeldre(?:ne)?|mormor og morfar|morfar og mormor', 'grands-parents maternels'],
            ['farfar og morfar|morfar og farfar', 'grands-pères'], ['farmor og mormor|mormor og farmor', 'grands-mères'],
            ['farfar(?:en)?|farfaedre(?:ne)?|bedstefar pa (?:fars|faedrene) side', 'grands-pères paternels'], ['morfar(?:en)?|morfaedre(?:ne)?|bedstefar pa (?:mors|modrene) side', 'grands-pères maternels'],
            ['farmor(?:en)?|farmodre(?:ne)?|bedstemor pa (?:fars|faedrene) side', 'grands-mères paternelles'], ['mormor(?:en)?|mormodre(?:ne)?|bedstemor pa (?:mors|modrene) side', 'grands-mères maternelles'],
            ['(?:onkler|onkel)(?:ne)? (?:og|eller) (?:tanter|tante)(?:ne)?|(?:tanter|tante)(?:ne)? (?:og|eller) (?:onkler|onkel)(?:ne)?', 'oncles et tantes'],
            ['(?:farbrodre|farbror)(?:ne)? (?:og|eller) (?:morbrodre|morbror)(?:ne)?|(?:morbrodre|morbror)(?:ne)? (?:og|eller) (?:farbrodre|farbror)(?:ne)?', 'oncles'],
            ['(?:fastre|faster)(?:ne)? (?:og|eller) (?:mostre|moster)(?:ne)?|(?:mostre|moster)(?:ne)? (?:og|eller) (?:fastre|faster)(?:ne)?', 'tantes'],
            ['farbror(?:en)?|farbroder(?:en)?|farbrodre(?:ne)?|onk(?:el|ler) pa (?:fars|faedrene) side', 'oncles paternels'], ['morbror(?:en)?|morbroder(?:en)?|morbrodre(?:ne)?|onk(?:el|ler) pa (?:mors|modrene) side', 'oncles maternels'],
            ['faster(?:en)?|fastre(?:ne)?|tanter? pa (?:fars|faedrene) side', 'tantes paternelles'], ['moster(?:en)?|mostre(?:ne)?|tanter? pa (?:mors|modrene) side', 'tantes maternelles'], ['onkel|onklen', 'oncles'], ['tanten?', 'tantes'],
            ['nevoer(?:ne)? (?:og|eller) niecer(?:ne)?|niecer(?:ne)? (?:og|eller) nevoer(?:ne)?', 'neveux et nièces'], ['niece(?:n|r|rne)?', 'nièces'],
            ['(?:brodre|bror)(?:ne)? (?:og|eller) (?:sostre|soster)(?:ne)?|(?:sostre|soster)(?:ne)? (?:og|eller) (?:brodre|bror)(?:ne)?|soskende(?:ne)?', 'frères et sœurs'],
            ['halvbrodre(?:ne)? (?:og|eller) halvsostre(?:ne)?|halvsostre(?:ne)? (?:og|eller) halvbrodre(?:ne)?|halvsoskende(?:ne)?', 'demi-frères et demi-sœurs'],
            ['halvfaetre(?:ne)? (?:og|eller) halvkusiner(?:ne)?|halvkusiner(?:ne)? (?:og|eller) halvfaetre(?:ne)?|halvfaet(?:ter|re|rene)|halvkusine(?:n|r|rne)?|naestsoskendeb(?:arn|orn)(?:ene)?|grandfaet(?:ter|re)(?: (?:og|eller) grandkusiner?)?|grandkusiner?', 'cousins issus de germains'],
            ['tremenning(?:en|e|er|ene|erne)?', "cousins issus d'issus de germains"], ['(?:faetters|kusines) b(?:arn|orn)', 'petits-cousins'],
            ['faet(?:re|ter)(?:ne)? (?:og|eller) kusine(?:r|rne)?|kusine(?:r|rne)? (?:og|eller) faet(?:re|ter)(?:ne)?|faet(?:teren|ter|re|rene)|kusine(?:n|r|rne)?|soskendeb(?:arn|orn)(?:ene)?', 'cousins germains'],
            ['gudforaeldre(?:ne)?|fadder(?:en|e|ne)?|gudfar og gudmor|gudmor og gudfar', 'parrains et marraines'], ['svogre(?:ne)? (?:og|eller) svigerinder(?:ne)?|svigerinder(?:ne)? (?:og|eller) svogre(?:ne)?', 'beaux-frères et belles-sœurs'],
            ['mand(?:en)?(?= (?:af|til)(?![\p{L}]))|aegtemand(?:en)?|aegtemaend(?:ene)?', 'mari'],
            // les petits mots qui ont deux sens ou qui existent ailleurs (rien ici ne sert à reconnaître la langue)
            ['hvorfra', "d'où"], ['(?:kommer|kom|stammer|stammede)(?: oprindeligt)? fra', 'né à'], ['(?:har|havde) fodselsdag|fylder ar', 'né'],
            ['mand(?:en|ens)?|maend(?:ene|enes|s)?', 'hommes'], ['b(?:orn|arn)s?|barnets?', 'enfants'], ['son(?:s)?', 'fils'], ['samtlige|hver', 'tous'], ['men', 'mais'], ['for', 'avant'], ['person(?:er|erne|ers|ernes)?|mennesker?', 'personnes'], ['person(?:en|ens)', 'personne'],
            ['familie(?:r|rne|s)?', 'famille'], ['(?:aegte)?par(?:ret|rene)?', 'couples'], ['under', 'pendant'], ['dag(?:en)?', 'jour'], ['mere', 'plus'], ['ni', '9'], ['mit|vort?|vore', 'mes'], ['by', 'commune'], ['av', 'de'], ['etter', 'après'], ['mellom', 'entre'], ['uten', 'sans'], ['hva', 'quels'], ['nar', 'quand'], ['ble', 'était'], ['fikk', 'a'], ['hadde', 'avait'], ['giftet', 'marié'], ['et|en|ett|at|her|han|hun|ham|hende|du|jer', ''],
        ];
        // « 1700-tallet », « i syttenhundredetallet » : le XVIIIe siècle (avant les décennies)
        $S = [10 => '', 11 => 'elleve', 12 => 'tolv', 13 => 'tretten', 14 => 'fjorten', 15 => 'femten', 16 => 'seksten', 17 => 'sytten', 18 => 'atten', 19 => 'nitten', 20 => ''];
        $cent = [];
        foreach ($S as $n => $w) { $cent[] = ['(?:(?:i|pa|fra|under) )?(?:' . $n . "00(?:-?tal(?:let|lets)?|'?-?erne|-?arene)" . ($w !== '' ? '|' . $w . 'hundredetallets?|' . $w . 'hundredtallets?' : '') . ')', 'au ' . ($n + 1) . 'e siècle']; }
        return [...$cent, ...$R];
    },
    'century' => static fn(string $rom, string $ord): array => ['(?:(?:i|fra|under) )?(?:det )?(?:(\d{1,2})\.?' . $ord . ') arhundrede(?:t|ts)?'],
    'century_label' => '{c}-tallet',
    'century_ord' => '{c}-tallet',

    /* ═════ les mots seuls ═════ */
    'words' => [
        '' => 'den det de som der sig vaere vaeret blevet vise vis viser liste listen findes find ogsa jo nok nogen nogle noget ville slaegtsforskning ligger hviler', 'qui' => 'hvem hvis', 'quels' => 'hvilke hvilken hvilket hvad', 'quand' => 'hvornar', 'où' => 'hvor', 'comment' => 'hvordan', 'pourquoi' => 'hvorfor',
        'est' => 'er', 'était' => 'var blev', 'a' => 'har fik faet', 'avait' => 'havde', 'de' => 'af til fra', 'et' => 'og samt', 'ou' => 'eller', 'avec' => 'med', 'sans' => 'uden', 'pas' => 'ikke ej', 'jamais' => 'aldrig', 'aucun' => 'ingen intet', 'sauf' => 'undtagen',
        'avant' => 'inden', 'après' => 'efter', 'entre' => 'mellem', 'vers' => 'omkring cirka', 'depuis' => 'siden', '⟨IN⟩' => 'i pa ved', 'par' => 'pr per gennem', 'chez' => 'blandt hos', 'tous' => 'alle',
        'mes' => 'min mine vores', 'moi' => 'mig', 'je' => 'jeg', 'leurs' => 'hans hendes deres sin sit sine',
        'femmes' => 'kvinder kvinderne kvinders kvindernes kvinde kvinden kvindelig kvindelige piger pigerne pige', 'hommes' => 'mandlig mandlige drenge drengene dreng', 'personnes' => 'personer personerne folk individer',
        'ancêtres' => 'ane anen aner anerne aners anernes forfader forfaderen forfaedre forfaedrene formoder formodre stamfader', 'descendants' => 'efterkommer efterkommere efterkommerne', 'morts' => 'afdode',
        'né' => 'fodt fodte', 'baptisé' => 'dobt dobte', 'marié' => 'gift gifte giftede viet viede', 'mort' => 'dod dodt dode afdod omkom', 'inhumé' => 'begravet begravede begravne', 'vivaient' => 'levede levet', 'habitaient' => 'boede bor boet', 'connu' => 'kendte',
        'mariage' => 'vielse vielsen vielser bryllup brylluppet bryllupper giftermal giftermalet aegteskab aegteskabet aegteskaber', 'naissance' => 'fodsel fodslen fodsler fodselsdag', 'décès' => 'dodsfald dodsfaldet doden', 'baptême' => 'dab daben', 'inhumation' => 'begravelse begravelsen begravelser', 'fois' => 'gange gang',
        'date de naissance' => 'fodselsdato fodselsdatoen', 'date de décès' => 'dodsdato dodsdatoen dodsdag', 'date de mariage' => 'vielsesdato bryllupsdato', 'lieux de naissance' => 'fodested fodestedet fodesteder fodestederne', 'lieux de décès' => 'dodssted dodsstedet dodssteder',
        'date' => 'dato datoen', 'année' => 'aret', 'années' => 'arene', 'ans' => 'ar', 'âge' => 'alder alderen', 'mois' => 'maned maneden maneder', 'jours' => 'dage dagene', 'siècle' => 'arhundrede arhundredet', 'aujourd’hui' => 'idag',
        'enfants' => 'bornene bornenes', 'fils' => 'sonnen sonner sonnerne', 'filles' => 'datter datteren dotre dotrene', 'petits-enfants' => 'borneborn bornebornene barnebarn barnebarnet', 'petits-fils' => 'sonneson datterson sonnesonner dattersonner', 'petites-filles' => 'sonnedatter datterdatter sonnedotre datterdotre',
        'arrière-petits-enfants' => 'oldeborn oldebornene oldebarn oldebarnet', 'parents' => 'foraeldre foraeldrene foraelder', 'pères' => 'far faren fader faderen faedre faedrene', 'mères' => 'mor moren moder moderen modre modrene',
        'grands-parents' => 'bedsteforaeldre bedsteforaeldrene', 'grands-pères' => 'bedstefar bedstefaren bedstefaedre bedstefaedrene', 'grands-mères' => 'bedstemor bedstemoren bedstemodre bedstemodrene', 'arrière-grands-parents' => 'oldeforaeldre oldeforaeldrene', 'arrière-grands-pères' => 'oldefar oldefaren oldefaedre oldefaedrene', 'arrière-grands-mères' => 'oldemor oldemoren oldemodre oldemodrene',
        'frères' => 'bror broren broder broderen brodre brodrene', 'sœurs' => 'soster sosteren sostre sostrene', 'demi-frères' => 'halvbror halvbrodre halvbrodrene', 'demi-sœurs' => 'halvsoster halvsostre halvsostrene',
        'conjoints' => 'aegtefaelle aegtefaellen aegtefaeller aegtefaellerne samlever', 'épouse' => 'kone konen koner konerne hustru hustruen hustruer', 'oncles' => 'onkler onklerne', 'tantes' => 'tanter tanterne', 'neveux' => 'nevo nevoen nevoer nevoerne broderson sosterson',
        'beaux-parents' => 'svigerforaeldre svigerforaeldrene', 'beaux-pères' => 'svigerfar svigerfader svigerfaedre stedfar stedfader papfar', 'belles-mères' => 'svigermor svigermoder svigermodre stedmor papmor', 'beaux-frères' => 'svoger svogeren svogre svogrene', 'belles-sœurs' => 'svigerinde svigerinden svigerinder svigerinderne',
        'gendres' => 'svigerson svigersonnen svigersonner svigersonnerne', 'belles-filles' => 'svigerdatter svigerdatteren svigerdotre svigerdotrene', 'parrains' => 'gudfar gudfader gudfaren gudfaedre', 'marraines' => 'gudmor gudmoder gudmoren gudmodre', 'filleuls' => 'gudbarn gudborn gudbarnet gudbornene gudson guddatter',
        'héritiers' => 'arving arvingen arvinger arvingerne', 'animaux' => 'dyr dyrene husdyr kaeledyr', 'lien' => 'slaegtskab slaegtskabet', 'famille' => 'familien slaegt slaegten slaegter husstand', 'métiers' => 'erhverv erhvervet erhvervene beskaeftigelse beskaeftigelser stilling stillinger', 'générations' => 'generation generationer generationerne',
        'lieux' => 'sted stedet steder stederne', 'communes' => 'byen byer byerne kommune kommuner sogn sognet sogne landsby landsbyer', 'saisons' => 'arstid arstider arstiderne', 'doublons' => 'dublet dubletter', 'adultes' => 'voksne voksnes voksen', 'héritage' => 'arv arven',
        'premier' => 'forste forst', 'plus' => 'flere', 'moins' => 'faerre mindre', 'jeune' => 'ung unge yngst yngste', 'vieux' => 'gammel gamle', 'le plus' => 'mest flest fleste oftest',
    ],

    /* ═════ les métiers ═════ */
    'occ' => [
        'boulanger' => 'bager|bagerske|bagermester|bagermestre', 'meunier' => 'moller|mollerske', 'tisserand' => 'vaever|vaeverske', 'laboureur' => 'bonde|bonder|faestebonde|faestebonder|plovmand|plovmaend', 'cultivateur' => 'landmand|landmaend|gardejer|gardmand|gardmaend|husmand|husmaend|jordbruger|avlsbruger',
        'journalier' => 'daglejer|dagarbejder', 'forgeron' => 'smed|grovsmed|landsbysmed', 'menuisier' => 'snedker|mobelsnedker', 'charpentier' => 'tomrer|tommermand|tommermaend|skibstomrer', 'cordonnier' => 'skomager', 'tailleur' => 'skraedder',
        'notaire' => 'notar', 'cure' => 'sognepraest', 'pretre' => 'praest|kapellan', 'instituteur' => 'laerer|laererinde|skolelaerer|skolelaererinde|skolemester|skolemestre', 'marin' => 'somand|somaend|sofolk', 'pecheur' => 'fisker',
        'mineur' => 'minearbejder|bjergmand|bjergmaend', 'soldat' => 'soldat', 'militaire' => 'militaermand|militaermaend|militaerperson|militaer', 'gendarme' => 'gendarm|politibetjent|betjent', 'couturière' => 'syerske|sypige', 'domestique' => 'tjener|tjenestefolk|tjenestedreng|tjenestekarl|avlskarl|staldkarl|karl',
        'servante' => 'tjenestepige|stuepige|malkepige', 'vigneron' => 'vinbonde|vinbonder|vinavler|vindyrker', 'berger' => 'hyrde|farehyrde|hyrdedreng', 'marchand' => 'handelsmand|handelsmaend|kobmand|kobmaend|handlende', 'negociant' => 'grosserer|grossist|storkobmand|storkobmaend',
        'aubergiste' => 'kroejer|krovaert|kromand|kromaend|gaestgiver', 'cabaretier' => 'vaertshusholder|vaertshusejer|bevaerter', 'boucher' => 'slagter', 'charcutier' => 'polsemager|viktualiehandler', 'charron' => 'hjulmager|hjulmand|hjulmaend|karetmager', 'maçon' => 'murer|murermester|murermestre',
        'sabotier' => 'traeskomager|traeskomand|traeskomaend', 'tonnelier' => 'bodker', 'fileuse' => 'spinderske|spindekone', 'dentellière' => 'kniplerske|kniplepige|kniplingspige', 'brasseur' => 'brygger|olbrygger', 'épicier' => 'urtekraemmer|kolonialhandler',
        'médecin' => 'laege|doktor', 'chirurgien' => 'kirurg|bartskaer|feltskaer', 'sage-femme' => 'jordemoder|jordemor|jordemodre', 'nourrice' => 'amme', 'cheminot' => 'jernbanemand|jernbanemaend|jernbanearbejder|banearbejder',
        'ouvrier' => 'arbejder|arbejderske|fabriksarbejder|arbejdsmand|arbejdsmaend', 'employé' => 'funktionaer|kontorist|kontormand|kontormaend|ansatte', 'commerçant' => 'forretningsmand|forretningsmaend|butiksejer|handelsdrivende|detailhandler', 'propriétaire' => 'ejer|godsejer|jordejer|grundejer|proprietaer',
        'rentier' => 'rentier', 'fermier' => 'forpagter|faester', 'métayer' => 'halvbonde|halvbonder', 'bûcheron' => 'skovhugger|braendehugger|skovarbejder', 'charbonnier' => 'kulsvier|kulbraender', 'serrurier' => 'lasesmed|klejnsmed',
        'horloger' => 'urmager', 'orfèvre' => 'guldsmed|solvsmed', 'peintre' => 'maler', 'potier' => 'pottemager', 'tanneur' => 'garver', 'cordier' => 'rebslager', 'bourrelier' => 'sadelmager', 'tuilier' => 'teglbraender|teglmager|teglvaerksarbejder',
        'carrier' => 'stenhugger|stenbryder|stenbrudsarbejder', 'verrier' => 'glaspuster|glarmester|glarmestre|glasmager', 'garde' => 'vagt|vagtmand|vagtmaend|vaegter|skovfoged|skovlober', 'facteur' => 'postbud|landpostbud', 'douanier' => 'tolder|toldbetjent|toldassistent', 'maire' => 'borgmester|borgmestre',
        'chapelier' => 'hattemager', 'drapier' => 'klaedehandler|klaedekraemmer|manufakturhandler', 'mercier' => 'kraemmer|garnhandler|bissekraemmer', 'teinturier' => 'farver', 'blanchisseuse' => 'vaskekone|vaskerske', 'lingère' => 'linnedsyerske|linnedpige', 'repasseuse' => 'strygerske|strygejomfru|strygekone',
        'cuisinier' => 'kok|kokke|kokkepige|kogekone', 'jardinier' => 'gartner', 'vacher' => 'rogter|kohyrde|kvaegpasser|fodermester|fodermestre', 'charretier' => 'vognmand|vognmaend|korekarl', 'voiturier' => 'kusk|fragtmand|fragtmaend|hyrekusk', 'batelier' => 'skipper|pramskipper|faergemand|faergemaend', 'matelot' => 'matros', 'capitaine' => 'kaptajn|skibskaptajn|skibsforer',
    ],
    'occ_end' => '(?:e|r|n|en|er|et|ne|ene|erne|rne)?s?',
    'occ_plural' => '/(?:ere|erne|ene|rne|maend|bonder|mestre|modre|folk|smede|kuske|karle|bude|vende|kokke|gede|jente|ansatte|lende|vende|(?:st|at|ot|os|ar|sk|nd|jn|aer|rg|rm|rt|ig|mm|rd|laeg|kon|kt|fru)er)s?$/',

    /* ═════ les nombres, les mois, les dates ═════ */
    'numbers' => (static function (): array {
        $u = ['en' => 1, 'to' => 2, 'tre' => 3, 'fire' => 4, 'fem' => 5, 'seks' => 6, 'syv' => 7, 'otte' => 8, 'ni' => 9];
        $o = ['to' => 2, 'tre' => 3, 'fire' => 4, 'fem' => 5, 'seks' => 6, 'syv' => 7, 'otte' => 8, 'ti' => 10, 'elleve' => 11, 'tolv' => 12, 'tretten' => 13, 'fjorten' => 14, 'femten' => 15, 'seksten' => 16, 'sytten' => 17, 'atten' => 18, 'nitten' => 19];
        foreach (['tyve' => 20, 'tredive' => 30, 'fyrre' => 40, 'halvtreds' => 50, 'tres' => 60, 'halvfjerds' => 70, 'firs' => 80, 'halvfems' => 90] as $t => $v) { if ($t !== 'tres') { $o[$t] = $v; } foreach ($u as $w => $n) { $o[$w . 'og' . $t] = $v + $n; } } // « tres » (60) est aussi l'espagnol « trois » : voir prepare
        return $o + ['hundrede' => 100];
    })(),
    'ordinals' => ['ellevte' => 11, 'elvte' => 11, 'tolvte' => 12, 'trettende' => 13, 'fjortende' => 14, 'femtende' => 15, 'sekstende' => 16, 'syttende' => 17, 'attende' => 18, 'nittende' => 19, 'tyvende' => 20, 'enogtyvende' => 21],
    'months' => 'januar|jan februar|feb marts april maj juni juli august|aug september|sept oktober|okt november|nov december|dec',
    'month_names' => 'januar februar marts april maj juni juli august september oktober november december',
    'date' => '{d}. {m} {y}',
    'age' => ['pre' => ['for|inden|under|yngre end' => 'avant', 'efter|over|aeldre end' => 'après', 'ved|som|i en alder af|i' => 'à'], 'word' => '(?:ars alderen|ars alder|ar(?: gam(?:mel|le))?)', 'of' => '(?:en alder af )?'],
    'participles' => ['aux' => 'er var blev har havde', 'part' => 'fodt fodte dod dode gift gifte viet begravet begravede dobt dobte boet levet'],

    /* ═════ les noms, les lieux, l'ordre des mots ═════ */
    'article' => 'familien|slægten|slaegten',
    'name_ends' => ['s', "'s"],
    'prepare' => static function (string $q, callable $isName) use ($kin): string {
        foreach (['14\s*[-–\/]\s*(?:19)?18' => 'første verdenskrig', '39\s*[-–\/]\s*(?:19)?45' => 'anden verdenskrig'] as $y => $w) { // « krigen 14-18 », « 1914-18 »
            $q = (string) preg_replace(['/(?<![\p{L}])krig(?:et|en)?\s+(?:(?:i|från|fra|åren|årene)\s+)?(?:19)?' . $y . '(?!\d)/iu', '/(?<!\d)(?:19)?' . $y . '\s*-?\s*krig(?:et|en)(?![\p{L}])/iu'], $w, $q);
        }
        // « 21/2 1916 », « 21/2-1916 », « den 5/6 », « 21 feb. 1916 », « feb 1916 » ; « år III », « 12 brumaire år III » (calendrier républicain)
        $mois = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december']; $abr = ['jan' => 0, 'febr' => 1, 'feb' => 1, 'mar' => 2, 'apr' => 3, 'jun' => 5, 'jul' => 6, 'aug' => 7, 'sept' => 8, 'sep' => 8, 'okt' => 9, 'nov' => 10, 'dec' => 11];
        $q = (string) preg_replace('~(?<![\d/.-])(0?[1-9]|[12]\d|3[01])[/.](0?[1-9]|1[0-2])(?:[/.-]|\s+)(1\d{3}|20\d{2})(?!\d)~u', '$1/$2/$3', $q);
        $q = (string) preg_replace_callback('~(?<![\d/.-])(0?[1-9]|[12]\d|3[01])(?:/(0?[1-9]|1[0-2])(?![\d/]|[.-]\d)|\.(0?[1-9]|1[0-2])\.(?!\d))~u', static fn(array $m): string => $m[1] . ' ' . $mois[(int) ($m[3] ?? $m[2]) - 1], $q);
        $q = (string) preg_replace_callback('/(?<!\d)(\d{1,2})\.?\s+(febr|sept|jan|feb|mar|apr|jun|jul|aug|sep|okt|nov|dec)\.?(?![\p{L}])/iu', static fn(array $m): string => $m[1] . ' ' . $mois[$abr[mb_strtolower($m[2])]], $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(febr|sept|jan|feb|mar|apr|jun|jul|aug|sep|okt|nov|dec)\.?(?=\s+(?:1\d{3}|20\d{2})(?!\d))/u', static fn(array $m): string => $mois[$abr[$m[1]]], $q);
        $rep = '(?:vend[ée]miaire|brumaire|frimaire|niv[ôo]se|pluvi[ôo]se|vent[ôo]se|germinal|flor[ée]al|prairial|messidor|thermidor|fructidor)';
        $q = (string) preg_replace_callback('/(?<![\p{L}])(år|an)\s+(XIV|XI{0,3}|IX|IV|VI{0,3}|I{1,3}|xiv|xi{0,3}|ix|iv|vi{0,3}|i{2,3})(?![\p{L}\p{N}])/u', static fn(array $m): string => $m[1] . ' ' . array_search(strtoupper($m[2]), [1 => 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'], true), $q);
        $q = (string) preg_replace(['/(?<!\d)(\d{1,2})\.\s*(?=' . $rep . '(?![\p{L}]))/iu', '/(?<![\p{L}])(' . $rep . ')\s+(?:i\s+)?(?:år|an)\s+(?=\d)/iu'], ['$1 ', '$1 an '], $q);
        // « som 20-årig », « før 20-årsalderen », « tres år », « 12/3-1960 », « krigen i Algeriet », « vores aner »
        $q = (string) preg_replace(['/(?<![\p{L}\p{N}])(\d{1,3})-år(?:ige?|salderen)(?![\p{L}])/iu', '/(?<![\p{L}])tres(?=\s+år)/iu', '/(?<![\d\/.-])(\d{1,2})(?:[.\/]|-)(\d{1,2})(?:[.\/]|-)(1\d{3}|20\d{2})(?!\d)/', '/krigen\s+i\s+Algeriet/iu', '/(?<!\d)(\d{1,2})\.\s*(?=(?:mars|mai)(?![\p{L}]))/iu'], ['$1 år', '60', '$1/$2/$3', 'algeriekrigen', '$1 '], $q);
        $q = (string) preg_replace(['/(?<![\p{L}])(?:gik\s+bort|mistede\s+livet|afgik\s+ved\s+døden)(?![\p{L}])/iu', '/(?<![\p{L}])(?:er|har)\s+(?:gået\s+bort|mistet\s+livet)(?![\p{L}])/iu', '/(?<![\d\/.-])(1\d{3}|20\d{2})-(\d{1,2})-(\d{1,2})(?![\d-])/'], ['døde', 'er død', '$3/$2/$1'], $q); // « gik bort » : mort ; « 1960-03-12 »
        $q = (string) preg_replace('/^(\s*(?:hvornår|hvor|hvilket|i hvilk).{0,120}?(?<![\p{L}])gift(?:ede\s+sig)?)\s+med\s+\p{Lu}.*$/iu', '$1', $q); // « Hvornår blev Jean Durand gift med Marie Le Gall? » : la date
        $q = (string) preg_replace('/(?<![\p{L}])har\s+(?:jeg|vi)\s+(?:(?:nogen|nogle|noget|mange)\s+)?(?!(?:aner|ane|forfædre|slægt|slægtninge)(?![\p{L}]))(' . $kin . ')(?![\p{L}])/iu', 'mine $1', $q); // « Har jeg nogen fætre? »
        // « for 100 år siden », « for mere end 50 år siden », « de sidste 100 år » : l'année (« mort il y a 100 ans » serait lu « mort à 100 ans »)
        $year = static function (string $w): int { // 0 : pas un nombre
            $w = str_replace(' ', '', qi_fold($w)); $t = ['et' => 1] + qi_numbers('da');
            $n = ctype_digit($w) ? (int) $w : ($t[$w] ?? (str_ends_with($w, 'hundrede') ? ($t[substr($w, 0, -8)] ?? 0) * 100 : 0));
            return $n < 1 ? 0 : max(0, (int) date_ici('Y') - $n);
        };
        $q = (string) preg_replace_callback('/(?<![\p{L}])for\s+(?:(mere\s+end|længere\s+end|over|mindst)\s+|(mindre\s+end|under|højst)\s+|(cirka|ca\.?|omkring|omtrent)\s+)?(\d{1,4}|(?:(?:et|to|tre|fire|fem)\s+)?\p{L}{2,16})\s+år\s+siden(?![\p{L}])/iu', static function (array $m) use ($year): string {
            $y = $year($m[4]);
            return $y ? ($m[1] !== '' ? 'før ' : ($m[2] !== '' ? 'efter ' : ($m[3] !== '' ? 'omkring ' : 'i '))) . $y : $m[0];
        }, $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}])(?:(?:i\s+løbet\s+af|inden\s*for|gennem|i)\s+)?de\s+(?:sidste|seneste)\s+(\d{1,4}|(?:(?:et|to|tre|fire|fem)\s+)?\p{L}{2,16})\s+år(?:ene)?(?![\p{L}])/iu', static function (array $m) use ($year): string { $y = $year($m[1]); return $y ? 'efter ' . $y : $m[0]; }, $q);
        $q = (string) preg_replace('/(?<![\p{L}])(fylder\s+år|har\s+fødselsdag|født)\s+i\s?dag(?![\p{L}])/iu', '$1 den ' . date_ici('j') . '. ' . $mois[(int) date_ici('n') - 1], $q); // « Hvem har fødselsdag i dag? »
        $q = (string) preg_replace(['/(?<![\p{L}])(?:på\s+)?hvilken\s+(?:dag|dato)(?=\s+(?:døde|giftede|blev|er|var)(?![\p{L}])(?!\s+flest))/iu', '/(?<![\p{L}])(?:(?:i|på)\s+)?hvilke[nt]\s+(?:by|landsby|sted|kommune|sogn|land)(?=\s+(?:døde|giftede|boede|levede|blev|er|var|ligger)(?![\p{L}])(?!\s+flest))/iu'], ['hvornår', 'hvor'], $q); // « Hvilken dag blev … født? », « I hvilken by … »
        $q = (string) preg_replace('/hvor\s+mange\s+(?!(?:aner|forfædre)(?![\p{L}]))(' . $kin . ')\s+har\s+(?:jeg|vi)(?![\p{L}])/iu', 'mine $1', $q); // « Hvor mange fætre har jeg? »
        $q = (string) preg_replace('/(?<![\p{L}])((?:min|mit|mine|hans|hendes)\s+)(far|mor)s\s+(far|mor)(s?)(?![\p{L}])/iu', '$1$2$3$4', $q); // « min mors far » = min morfar
        $q = (string) preg_replace_callback('/(?<![\p{L}])((?:min|mit|mine|hans|hendes)\s+)(far|mor)s\s+(?:(bror)|søster)s(?=\s+\p{L})/iu', static fn(array $m): string => $m[1] . (isset($m[3]) ? $m[2] . 'brors' : (mb_strtolower($m[2]) === 'far' ? 'fasters' : 'mosters')), $q); // « min mors brors børn » = min morbrors børn
        // « min mors brødre », « fars fætre » → « brødre af min mor »
        $q = (string) preg_replace('/(?<![\p{L}])((?:min|mit|mine)\s+(?:far|mor|farfar|farmor|morfar|mormor|bedstefar|bedstemor|bror|søster|søn|datter|farbror|morbror|faster|moster|onkel|tante|fætter|kusine|mand|kone|hustru|svigerfar|svigermor|gudfar|gudmor|forældre|bedsteforældre|farforældre|morforældre|svigerforældre|oldeforældre|oldefar|oldemor|søskende|brødre|søstre|børn|børnebørn|sønner|døtre|fætre|kusiner|farbrødre|morbrødre|onkler|tanter))s\s+((?:' . $kin . ')(?:\s+(?:og|eller)\s+(?:' . $kin . '))?)(?![\p{L}])(?!\s+side(?![\p{L}]))/iu', '$2 af $1', $q);
        $q = (string) preg_replace('/(?<![\p{L}])(?<!hans )(?<!hendes )(?<!på )(farfar|farmor|morfar|mormor|far|mor)s\s+((?:' . $kin . ')(?:\s+(?:og|eller)\s+(?:' . $kin . '))?)(?![\p{L}])(?!\s+(?:til|af|side)(?![\p{L}]))/iu', '$2 af min $1', $q);
        // « Petrus Mazauds børn », « Jean Combes' gudfar » → « børn af Petrus Mazaud », « gudfar af Jean Combes »
        $voc = qi_words('da') + array_flip(explode(' ', qi_pack('da')['markers'])) + ['for' => 1, 'men' => 1, 'mand' => 1, 'kun' => 1, 'mens' => 1];
        $word = '[\p{L}\p{M}]+(?:[-\'][\p{L}\p{M}]+)*';
        $noun = '(?:(?:første|anden|andet|tredje|ældste|yngste|levende|egne|to|tre|fire|fem)\s+){0,2}(?:' . $kin . ')(?:\s+(?:og|eller|samt)\s+(?:' . $kin . '))?';
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{M}\'-])((?:' . $word . '\'?\s+){1,8}?)(' . $noun . ')(?![\p{L}\p{M}])/iu', static function (array $m) use ($isName, $voc): string {
            $w = preg_split('/\s+/u', trim($m[1]));
            $name = static fn(string $x): bool => (preg_match('/^\p{Lu}/u', $x) || $isName($x)) && !isset($voc[qi_fold($x)]);
            $last = array_pop($w);
            if (!$name($last)) { return $m[0]; }
            $stem = (string) preg_replace('/(?:\'s|s|\')$/u', '', $last);
            if ($stem !== $last && ($isName($stem) || !$isName($last))) { $last = $stem; } // « Mazauds » → « Mazaud », mais « Combes » reste
            elseif (!preg_match('/[sxz]$/iu', $last)) { return $m[0]; } // pas un génitif
            $who = [$last];
            while ($w !== []) { // le nom entier, vers la gauche : « Marie Le Gall », « Jean de la Tour »
                $x = end($w); $prev = count($w) > 1 ? $w[count($w) - 2] : '';
                if (!$name($x) && !(preg_match('/^(?:de|du|des|la|le|von|van|af|og)$/iu', $x) && $prev !== '' && ($name($prev) || preg_match('/^(?:de|von|van)$/iu', $prev)))) { break; }
                array_unshift($who, array_pop($w));
            }
            return ($w ? implode(' ', $w) . ' ' : '') . $m[2] . ' af ' . implode(' ', $who);
        }, $q);
        // « Duponterne » : une famille (mais « Anerne », « Bagerne » sont des mots)
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{M}\'-])(\p{Lu}[\p{L}\p{M}\'-]*?)\'?erne(?![\p{L}])/u', static function (array $m) use ($isName, $voc): string {
            if (isset($voc[qi_fold($m[0])]) || preg_match(qi_occ_regex('da'), qi_fold($m[0]))) { return $m[0]; }
            return 'familien ' . (!$isName($m[1]) && $isName($m[1] . 'e') ? $m[1] . 'e' : $m[1]); // « Lacomberne » : Lacombe
        }, $q);
        return (string) preg_replace('/(?<![\p{L}])(?:familien|slægten)\s+(?=(?:Le|La|Les|De|Du|Des)\s+\p{Lu})/iu', 'les ', $q); // « slægten Le Gall »
    },
    // la dernière main sur une phrase de la réponse, l'app étant en danois : « 7 person(er) » → « 7 personer » ; « søn … » → « søn af »,
    // « fætter … » → « fætter til » (la traduction, elle, dit « i forhold til » ou « børn: », justes pour tous les mots)
    'polish' => static function (string $s): string {
        static $n = ['person(er)' => ['person', 'personer'], 'generation(er)' => ['generation', 'generationer'], 'plads(er)' => ['plads', 'pladser'], 'mand/mænd' => ['mand', 'mænd'], 'barn/børn' => ['barn', 'børn'],
            'kendt(e) ane(r)' => ['kendt ane', 'kendte aner'], 'gange' => ['gang', 'gange']];
        static $ev = ['né' => 'født', 'mort' => 'død', 'marié' => 'gift', 'baptisé' => 'døbt', 'inhumé' => 'begravet', 'enterré' => 'begravet'];
        $s = (string) preg_replace_callback('/(?<![\d.,\/–-])(\d+) (' . implode('|', array_map(static fn(string $x): string => preg_quote($x, '/'), array_keys($n))) . ')(?![\p{L}])/u', static fn(array $m): string => $m[1] . ' ' . $n[$m[2]][$m[1] === '1' ? 0 : 1], $s);
        $af = '(?:børnebørn|barnebarn|oldebørn|oldebarn|børn|barn|sønner|søn|døtre|datter|efterkommere|efterkommer)';
        $til = '(?:(?:olde|bedste|far|mor|sviger|gud)?(?:forældre|forælder|fædre|mødre|far|mor)|(?:far|mor|halv)?(?:brødre|bror)|(?:halv)?(?:søstre|søster|søskende|fætre|fætter|kusiner|kusine)|fastre|faster|mostre|moster|(?:grand)?(?:onkler|onkel|tanter|tante|nevøer|nevø|niecer|niece)|svogre|svoger|svigerinder|svigerinde|svigersønner|svigersøn|svigerdøtre|svigerdatter|ægtefæller|ægtefælle|aner|ane|gudbørn|gudbarn)';
        $kin = "(?:{$af}|{$til})(?: (?:eller|og) (?:{$af}|{$til}))?";
        $word = static fn(string $w): string => preg_match('/^' . $af . '(?![\p{L}])/iu', $w) ? ' af ' : ' til ';
        $s = (string) preg_replace_callback('/(?<![\p{L}])((?i:' . $kin . '))((?: i \d+\. (?:generation|led))?(?: \(\d+ generation[^()]{0,20}\))?) i forhold til (?=\S)/u', static fn(array $m): string => $m[1] . $m[2] . $word($m[1]), $s); // « søn i forhold til Rose »
        $s = (string) preg_replace('/^«([^«»]+)«(?= )/u', '»$1«', $s); // un premier guillemet à l'envers dans une traduction
        $s = (string) preg_replace_callback('/^(»?)(' . $kin . ')((?: \((?:drenge?|piger?)\))?): (?=[»\p{Lu}<])/u', static fn(array $m): string => $m[1] . $m[2] . $m[3] . $word($m[2]), $s); // « børn: Petrus Mazaud »
        $s = (string) preg_replace_callback('/(?<=^ikke )»([\p{L}]+)«(?= i )/u', static fn(array $m): string => $ev[(string) preg_replace(['/ée?s?$/u', '/^morte?s?$/u'], ['é', 'mort'], $m[1])] ?? $m[0], $s); // « ikke »né« i Lille »
        return (string) preg_replace('/(?<=\S) :(?=\s)/u', ':', $s);
    },
    'exonyms' => [
        'Normandie' => 'normandiet', 'Bourgogne' => 'burgund', 'Picardie' => 'picardiet', 'Flandre' => 'flandern', 'Alsace' => 'elsass', 'Lorraine' => 'lothringen', 'Savoie' => 'savoyen', 'Corse' => 'korsika', 'Belgique' => 'belgien', 'Luxembourg' => 'luxemborg', 'Allemagne' => 'tyskland', 'Prusse' => 'preussen', 'Bavière' => 'bayern',
        'Espagne' => 'spanien', 'Italie' => 'italien', 'Sicile' => 'sicilien', 'Sardaigne' => 'sardinien', 'Suisse' => 'schweiz', 'Angleterre' => 'england', 'Écosse' => 'skotland', 'Irlande' => 'irland', 'Royaume-Uni' => 'storbritannien', 'Pologne' => 'polen', 'Autriche' => 'ostrig', 'Hongrie' => 'ungarn', 'Roumanie' => 'rumaenien', 'Grèce' => 'graekenland', 'Turquie' => 'tyrkiet',
        'Russie' => 'rusland', 'Tchéquie' => 'tjekkiet', 'Suède' => 'sverige', 'Danemark' => 'danmark', 'Norvège' => 'norge', 'Finlande' => 'finland', 'Algérie' => 'algeriet', 'Maroc' => 'marokko', 'Tunisie' => 'tunesien', 'France' => 'frankrig frankrigs', 'Pays-Bas' => 'holland nederlandene', 'États-Unis' => 'usa', 'Londres' => 'london', 'Genève' => 'geneve', 'Cologne' => 'koln', 'Anvers' => 'antwerpen', 'Gand' => 'gent', 'Rome' => 'rom', 'Venise' => 'venedig',
    ],
];
