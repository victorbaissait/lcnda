<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🌐 « Poser une question » en norvégien bokmål (contrat : LISEZMOI.md à côté).
 *
 * Ce que la langue a de particulier :
 *  - presque la même chose qu'en danois : les mots qui les séparent (hva, når, av, ble, uten, etter, mellom, meg, seg…) sont dans
 *    `markers` ; quand rien ne les sépare (« Hvem er født i Lille? »), la réponse dit « danois / norvégien » ;
 *  - sans accents, « før » (avant) et « for » (pour) se confondent, « år » (an) s'écrit « ar » ; « mars » et « mai » s'écrivent comme
 *    en français : ils ne servent pas à reconnaître la langue ;
 *  - « hvor » veut dire « où », mais « hvor mange » combien, « hvor gammel » quel âge, « hvor lenge » combien de temps ;
 *  - le siècle se dit « 1700-tallet » (= XVIIIe), la décennie « 1850-tallet » ou « 1850-årene » ; une famille au pluriel : « Dupontene » ;
 *  - la parenté se dit surtout avec « til » (« barna til Petrus Mazaud »), le possessif vient souvent après (« besteforeldrene mine »),
 *    et le génitif est un -s collé (« Petrus Mazauds barn », « Jean Combes' gudfar ») : `prepare` remet l'ordre du français ;
 *  - « søskenbarn » = cousins germains, « tremenninger » = issus de germains, « firmenninger » = issus d'issus de germains.
 */

/** les mots qui peuvent suivre un génitif (avec leurs accents) : parenté, puis ce qu'on demande d'une fiche */
$kin = 'barnebarn|oldebarn|barn|sønnesønner|sønnesønn|sønner|sønn|døtre|datter|dattersønner|dattersønn|sønnedøtre|sønnedatter|datterdøtre|datterdatter'
    . '|oldeforeldre|besteforeldre|farforeldre|morforeldre|svigerforeldre|gudforeldre|foreldre|oldefar|oldemor|bestefar|bestemor|farfar|morfar|farmor|mormor|far|fader|pappa|mor|moder|mamma'
    . '|halvsøsken|søskenbarn|søsken|halvbrødre|halvbror|halvsøstre|halvsøster|brødre|bror|søstre|søster|farbrødre|farbror|morbrødre|morbror|onkler|onkel|tanter|tante'
    . '|nevøer|nevø|nieser|niese|fettere|fetter|kusiner|kusine|tremenninger|tremenning|firmenninger|firmenning'
    . '|ektefeller|ektefelle|ektemann|mann|koner|kone|hustru|partner|samboer|svigerfar|svigermor|svogere|svogre|svoger|svigerinner|svigerinne|svigersønner|svigersønn|svigerdøtre|svigerdatter|stefar|stemor'
    . '|gudfar|gudmor|gudbarn|faddere|fadder|arvinger|arving|etterkommere|etterkommer|forfedre|forfader|aner|ane|slektninger|slekt|familie|slektstre|stamtre|anetavle'
    . '|fødselsdato|fødselsdag|fødested|fødeby|fødselsår|fødsel|dødsdato|dødsdag|dødssted|dødsår|død|vielsesdato|vielse|bryllupsdato|bryllup|giftermål|ekteskap|dåp|begravelse|alder|yrke|arbeid|jobb|stilling';
/** la même parenté avec l'article collé, devant un possessif (« foreldrene mine », « moren min », « kona mi ») */
$def = 'barna|barnet|barnebarna|barnebarnet|oldebarna|oldebarnet|sønnene|sønnen|døtrene|datteren|dattera|oldeforeldrene|besteforeldrene|farforeldrene|morforeldrene|svigerforeldrene|gudforeldrene|foreldrene|oldefaren|oldemoren|oldemora|oldefedrene|bestefaren|bestemoren|bestemora'
    . '|farfaren|morfaren|farmoren|farmora|mormoren|mormora|faren|moren|mora|halvsøsknene|søskenbarna|søsknene|halvbrødrene|halvsøstrene|brødrene|broren|søstrene|søsteren|søstera|onklene|onkelen|tantene|tanten|tanta|nevøene|nevøen|niesene|niesen|niesa|fetterne|fetteren|kusinene|kusinen|kusina'
    . '|tremenningene|firmenningene|ektefellen|ektemannen|mannen|kona|konen|hustruen|svigerfaren|svigermoren|svigermora|svogeren|svogerne|svigerinnene|svigerinnen|svigerinna|svigersønnen|svigersønnene|svigerdatteren|svigerdøtrene|gudfaren|gudmoren|gudmora|gudbarna|fadderne|arvingene|etterkommerne|forfedrene|anene|slektningene|familien|slekta|slekten';

return [
    'name' => 'norvégien',
    'near' => ['da', 'sv'],
    'markers' => 'hva nar ble av etter mellom uten fikk hadde levde giftet seg meg barna foreldre foreldrene forfedre forfedrene sosken sosknene menn kvinner eldste eldst lengst yngst yngste vanligste vanligst yrke yrker slekt slekta slekten slektstre slektstreet noen noe fortsatt opplevde falt jobbet jobba tjue'
        . ' hvem hvilke hvilken hvilket hvor hvordan hvorfor og ikke jeg dode fodt lever mange verdenskrig etternavn etternavnet fornavn fornavnene navnet oftest flest gjennomsnitt gjennomsnittsalder gjennomsnittsalderen gjennomsnittlig gjennomsnittlige datoer umulige urimelige motstridende levealder tallet arene stamtreet databasen'
        . ' fetter fettere kusine kusiner kusinene soskenbarn soskenbarna tremenning tremenninger firmenninger onkler onklene tanter tantene farbror morbror farfar morfar farmor mormor besteforeldre besteforeldrene nevoer niese nieser svigerinner ugift ugifte barnlos barnlose arbeidet bodde heter fortell vis mangler dodsdato vet gikk mistet minst bursdag fylte lete mannen mennene gudforeldre gudforeldrene tremenningene firmenningene halvsosken farforeldre morforeldre farssiden morssiden yrkene gjengift utenfor utafor frankrike feil datoer datoene enn',
    'detect' => ['/(?<![\p{L}])(?:faren|moren|mora|broren|søstera|kona|mannen|barna|foreldrene)\s+til(?![\p{L}])/iu' => 1, '/(?<![\p{L}])i\s+(?:familie|slekt)\s+med(?![\p{L}])/iu' => 2, '/(?<![\p{L}])min\s+\p{L}+s\s+mann(?![\p{L}])/iu' => 1, '/(?<![\p{L}])(?:min|mitt|mine)\s+(?:\p{L}{0,12})(?:far|mor|bror|søster|moster|faster|sønn|datter|fetter|kusine|onkel|tante|kone|hustru|mann|foreldre|søsken|brødre|søstre|barn|sønner|døtre|fettere|kusiner)s\s+\p{L}/iu' => 2, '/(?<![\p{L}])før(?![\p{L}])/iu' => 1, '/\p{L}(?:en|et|a|ene)\s+(?:min|mi|mitt|mine|vår|våre|hennes)(?![\p{L}])/iu' => 1, '/(?<![\p{L}])på\s+\d+-tallet/iu' => 1], // « før » (sans accents, « for » est anglais), « moren min », « på 1800-tallet » (en danois : « min mor », « i 1800-tallet »)

    /* ═════ les tournures, des plus précises aux plus courtes ═════ */
    'rules' => static function (string $Y, string $N, string $months): array {
        $A = '(?:ane|anen|aner|anene|(?:for|stam)(?:fader|faderen|far|faren|fedre|fedrene|moder|moderen|mor|modre|modrene))'; // ane, forfedre…
        $M = '(?:gjennomsnittsalder|gjennomsnittsalderen|gjennomsnittlige? alder(?:en)?)'; // âge moyen
        $T = '(?:slekt|slekta|slekten|familie|familien|slektstre|slektstreet|stamtre|stamtreet|tre|treet|database|databasen|base|basen|register|registeret)';
        $X = '(\x{E000}.(?: \x{E000}.){0,4})'; // un nom de la base
        $W = '(?:som )?'; // « … som ble gift »
        $year = '(1\d{3}|20\d{2})'; // une année écrite seule
        $L = '(?= (?:i|pa|fra|ved) \x{E000})'; // « … i Lille »
        $R = [
            // un âge ou une date déjà lus juste après (« ble over 90 år »)
            [$W . '(?:ble|levde|nadde|har levd|er blitt)(?: (?:til|i))?(?=\s+\x{E001})', 'mort'],
            [$W . '(?:var|er)\s+(\x{E001}.)\s+(?:da (?:han|hun|de) (?:giftet seg|ble gift|ble viet)|ved (?:vielsen|bryllupet|giftermalet))', 'marié $1'], [$W . '(?:var|er)\s+(\x{E001}.)\s+(?:da (?:han|hun|de) dode|ved (?:sin )?dod(?:en)?)', 'mort $1'],
            [$W . '(?:dode|er dod) (?:for|innen) (?:han|hun|de) (?:fylte|ble|var) ' . $N . '(?: ar)?|' . $W . 'dode for fylte ' . $N . '(?: ar)?', 'mort avant $1 ans'], [$W . '(?:giftet seg|ble gift) (?:for|innen) (?:han|hun|de) (?:fylte|ble|var) ' . $N . '(?: ar)?|' . $W . '(?:giftet seg|ble gift) for fylte ' . $N . '(?: ar)?', 'marié avant $1 ans'],
            [$W . '(?:ble|er blitt) (?:over )?100 ar(?: gam(?:mel|le))?|hundrearing(?:er)?', 'centenaires'],
            ['(?:(?:i|under) )?ar (1[0-4]|[1-9])(?! ar(?![\p{L}]))', "en l'an $1"], // « år III » : le calendrier républicain (« prepare » a mis le chiffre)
            // « le même jour que moi », le lien
            ['(?:(?:hvem|hvilke) )?(?:(?:er|ble|har) )?(?:fodt |bursdag |fodselsdag )?(?:pa )?(?:(?:den|noyaktig|akkurat) )?samme (?:dag|dagen|fodselsdag|bursdag|dato)(?: og maned)? som (?:meg|jeg|min)(?: (?:er |ble )?fodt)?|(?:(?:hvem|hvilke) )?deler (?:min )?(?:fodselsdag|bursdag)(?: med meg)?', 'qui est né le même jour que moi'],
            ['(?:(?:hvordan|pa hvilken mate) )?er (?:jeg|vi) (?:i slekt|i familie|beslektede?t?|relatert) (?:med|til)', 'mon lien avec'],
            ['(?:(?:hvordan|pa hvilken mate) )?(?:er|var) (.{1,80}?) (?:i slekt|i familie|beslektede?t?|relatert) (?:med|til) (?:meg|oss)|(?:hvem|hva) (?:er|var) (.{1,80}?) for meg', 'mon lien avec $1'],
            ['(?:hva er )?(?:min |mitt |mine )?(?:slektskap|slektskapet|slektsforhold|slektsforholdet|relasjon|relasjonen|forbindelse|forbindelsen|forhold|forholdet) (?:min |mitt |mi )?(?:med|til)', 'mon lien avec'],
            ['(?:(?:hvordan|pa hvilken mate) )?(?:er|var) (.{1,80}?) og (.{1,80}?) (?:i slekt|i familie|beslektede?t?|relaterte?)(?: med hverandre)?', 'quel est le lien entre $1 et $2'],
            ['(?:(?:hvordan|pa hvilken mate) )?(?:er|var) (.{1,80}?) (?:i slekt|i familie|beslektede?t?|relatert) (?:med|til)', 'quel est le lien entre $1 et'],
            ['(?:hva er )?(?:slektskapet|slektskap|slektsforholdet|relasjonen|forbindelsen|forholdet) mellom (.{1,80}?) og', 'quel est le lien entre $1 et'],
            ['(?:den )?samme dag(?:en)?', 'le même jour'],
            // « Fortell om… », « Hva heter… », « Kan du vise… », « i slekta mi »
            ['fortell(?: meg| litt| mer)? (?:om|noe om|alt om)|hva vet (?:du|man|vi|jeg) om', 'parle-moi de'],
            ['(?:hva|hvilke|hvilket) (?:heter|het|kalles|kaltes|(?:er|var) navne(?:t|ne) pa)', 'quels sont'], ['(?:kan|kunne|vil) du (?:vise|liste|finne|gi|si|fortelle)(?: opp)?(?: meg| oss)?(?: en liste (?:over|med))?|(?:vis|gi|finn|si)(?: meg| oss)(?: en liste (?:over|med))?|vet du(?: om)?|jeg (?:vil(?: gjerne)?|skulle gjerne) (?:vite|se)|(?:en )?liste (?:over|med)', ''],
            ['(?:i|fra|innenfor) (?:(?:min|mi|mitt|mine|hele|var|vart|denne|dette) )?' . $T . '(?: (?:min|mi|mitt|var|vart))?', ''],
            // les moyennes (avant « ved død », « giftet seg »)
            ['(?:i hvilken alder|hvor gam(?:mel|le)) (?:giftet (?:man|folk|de) seg|ble (?:man|folk|de) gifte?|var (?:man|folk|de),? (?:da|nar) (?:man|de) (?:giftet seg|ble gifte?))|nar giftet (?:man|folk) seg', 'âge moyen au mariage'], ['i hvilken alder dode (?:man|folk|de)|hvor lenge levde (?:man|folk)', 'âge moyen au décès'],
            [$M . ' (?:ved|nar|da) (?:(?:fodselen (?:av|til) )?(?:det |sitt )?forste barnet?|(?:det )?forste barn(?:et)?s fodsel|(?:de|man|hun|han) fikk (?:sitt |det )?forste barnet?(?: sitt)?)|' . $M . ' for forstegangsforeldre', 'âge moyen au premier enfant'],
            [$M . ' (?:ved|for|nar|da) (?:det )?(?:forste )?(?:vielsen?|bryllupet|bryllup|giftermalet|giftermal|ekteskapet|ekteskap|inngaelse av ekteskap|(?:de|man|folk) (?:giftet seg|ble gift))', 'âge moyen au mariage'],
            [$M . ' (?:ved|for) (?:sin )?(?:doden|dod|dodsfallet|dodsfall)|(?:forventet |gjennomsnittlig )?(?:levealder(?:en)?|levetid(?:en)?|dodsalder(?:en)?)|hvor gamle ble (?:man|folk|de)(?: i gjennomsnitt| i snitt)?', 'âge moyen au décès'],
            [$M, 'âge moyen'], ['medianalder(?:en)?', 'âge médian'], ['i (?:gjennomsnitt|snitt)|gjennomsnittlig', 'en moyenne'], ['gjennomsnittlige|gjennomsnittet', 'moyen'],
            // les records
            [$W . '(?:har )?(?:levde|levd|ble|blitt) (?:aller )?(?:lengst|eldst)|(?:det )?lengste livet?|hoyest alder', 'a vécu le plus longtemps'],
            [$W . '(?:dode|er dod) (?:som )?(?:den |de )?(?:aller )?yngste?|yngste? (?:da (?:han|hun|de) dode|ved (?:sin )?dod(?:en)?)', 'mort le plus jeune'],
            [$W . '(?:giftet seg|ble gift|er gift|ble viet|gift) (?:som )?(?:den |de )?(?:aller )?(?:yngste?|tidligst)|yngste? (?:da (?:han|hun|de) (?:giftet seg|ble gift)|ved (?:sin |sitt |deres )?(?:vielsen?|bryllup(?:et)?|giftermal(?:et)?)|gift)', "s'est marié le plus jeune"],
            [$W . '(?:giftet seg|ble gift|er gift|ble viet|gift) (?:som )?(?:den |de )?(?:aller )?(?:eldste?|senest|sist)|eldste? (?:da (?:han|hun|de) (?:giftet seg|ble gift)|ved (?:sin |sitt |deres )?(?:vielsen?|bryllup(?:et)?|giftermal(?:et)?)|gift)', "s'est marié le plus tard"],
            ['(?:den )?storste? (?:alders)?forskjell(?:en)?(?: i alder)?(?: mellom (?:to )?(?:ektefellene|ektefeller|mann og kone))?', "plus grand écart d'âge entre époux"],
            ['hvor (?:er|ble) (?:det )?(?:de )?(?:aller )?fleste?(?: (?:personer|mennesker|barn|aner|personene))?(?: fodt)?|hvor (?:er|ble) (?:det )?fodt (?:aller )?flest(?: (?:personer|mennesker|barn|aner))?|vanligste fodested(?:er|et|ene)?', 'lieux de naissance les plus fréquents'],
            ['hvor dode (?:det )?(?:de )?(?:aller )?fleste?(?: (?:personer|mennesker|aner))?|vanligste dodssted(?:er|et|ene)?', 'lieux de décès les plus fréquents'],
            ['(?:ble|er) (?:det |man )?(?:fodt (?:aller )?(?:flest|mest|oftest)(?: (?:barn|personer|mennesker))?|(?:de )?(?:aller )?(?:fleste?|oftest)(?: (?:barn|barna|personer|mennesker))? fodt)|flest fodsler', 'né le plus'],
            ['dode (?:det |man |folk )?(?:de )?(?:aller )?(?:fleste?|mest|oftest)(?: (?:personer|mennesker))?|flest dodsfall', 'mort le plus'],
            ['giftet (?:man|folk|de fleste|flest|de) seg(?: (?:aller )?(?:mest|oftest|flest))?|(?:giftet seg|ble gift|gift) (?:aller )?(?:flest|mest|oftest)|ble (?:det |man |folk )?(?:de )?(?:aller )?(?:fleste?|mest|oftest)(?: (?:personer|mennesker))? (?:gift|viet)|(?:de )?(?:aller )?fleste? (?:vielser|vielsene|bryllup|bryllupene|giftermal)', 'marié le plus'],
            ['(?:de )?(?:aller )?fleste? barna?|(?:den )?storste (?:familien?|barneflokk(?:en)?|soskenflokk(?:en)?)', "le plus d'enfants"],
            ['(?:(?:hvem|hvilken|hvilke|hva) (?:er|var) )?(?:(?:den|de|min|mine|var|vare) )?(?:aller )?(?:eldste|tidligste|fjerneste) (?:kjente )?' . $A . '(?: (?:min|mi|mine|var))?', "quel est l'ancêtre le plus ancien"],
            ['(?:(?:den|de) )?(?:aller )?eldste (?:person(?:en|er|ene)?|mennesket?|slektning(?:en|er|ene)?)|(?:den )?(?:aller )?eldste?(?! i )', 'le plus vieux'],
            ['(?:de |den |det )?(?:(?:aller )?(?:hyppigste?|vanligste?|populaereste?)|(?:aller )?mest (?:vanlige?|utbredte?|brukte?|populaere?)|oftest forekommende)', 'les plus fréquents'],
            // l'âge d'une personne
            ['hvor gam(?:mel|le) (?:ville|er)', 'quel âge aurait'], ['hvor gam(?:mel|le) (?:var|ble|rakk)|i hvilken alder|hvilken alder (?:hadde|nadde|var|ble)|alder(?:en)? (?:av|for|pa|til)', 'quel âge avait'], ['hvor (?:lenge levde|mange ar (?:levde|ble))', 'combien de temps a vécu'],
            ['(?:da|nar) (?:han|hun|de) (?:giftet seg|ble gift|ble viet)|ved (?:sitt |sin |deres |hans |hennes )?(?:forste )?(?:bryllupet|bryllup|vielsen|vielse|giftermalet|giftermal|ekteskap)(?: (?:sitt|sin))?', 'à son mariage'],
            ['(?:da|nar) (?:han|hun|de) (?:dode|gikk bort)|ved (?:sin |deres |hans |hennes )?(?:doden|dod|dodsfallet|dodsfall)', 'à sa mort'],
            // les comptes
            ['hvor mange (?:personer|mennesker|individer)(?: (?:er det|finnes det|finnes|fins det|har jeg)(?!\s+\x{E000}))?', 'combien de personnes'],
            ['hvor mange(?= (?:er|var|ble|dode|giftet|levde|bodde|som|i|pa|for|etter|mellom|av)(?![\p{L}\p{N}]))', 'combien de personnes'],
            ['hvor mange|antallet|antall', 'combien de'],
            // les guerres, la Révolution, l'épidémie
            [$W . '(?:har |hadde )?(?:opplev(?:de|d|er)|gjennomlevde|deltok i|kjempet i|sloss i|var med i|var med pa)', 'a connu'],
            // « døde i første verdenskrig » : « en la Grande Guerre » ne veut rien dire en français ; « 1914-1918 » seul reste une période (« født 1914-1918 »)
            ['(?:levde|var i live) (?:under |mellom |i |arene )?1914(?: ?[-–] ?| og )(?:19)?18', 'vivants pendant la grande guerre'], ['(?:levde|var i live) (?:under |mellom |i |arene )?1939(?: ?[-–] ?| og )(?:19)?45', 'vivants pendant la seconde guerre mondiale'],
            ['(?:i|under) (?:den )?(?:forste verdenskrig(?:en)?|1\. ?verdenskrig(?:en)?|store krigen)', 'pendant la grande guerre'], ['(?:i|under) (?:den )?(?:andre verdenskrig(?:en)?|annen verdenskrig|2\. ?verdenskrig(?:en)?)', 'pendant la seconde guerre mondiale'],
            ['(?:i|under) (?:(?:den )?(?:fransk-tyske|fransk-proyssiske|tysk-franske) krig(?:en)?|krigen (?:i )?1870(?:-1871|-71)?)', 'pendant la guerre de 1870'],
            ['(?:den )?(?:forste verdenskrig(?:en)?|1\. ?verdenskrig(?:en)?|store krigen)', 'la grande guerre'], ['(?:den )?(?:andre verdenskrig(?:en)?|annen verdenskrig|2\. ?verdenskrig(?:en)?)', 'la seconde guerre mondiale'],
            ['(?:den )?(?:fransk-tyske|fransk-proyssiske|tysk-franske) krig(?:en)?|krigen (?:i )?1870(?:-1871|-71)?', 'la guerre de 1870'], ['algeriekrigen|algirkrigen|(?:den )?algeriske (?:krigen|frigjoringskrigen|uavhengighetskrigen)', "la guerre d'algérie"],
            ['(?:den )?franske revolusjon(?:en)?|revolusjonen', 'la révolution française'], ['(?:det )?forste keiserdommet?|napoleonskrigene|napoleonstiden|napoleonstida|napoleons tid', 'le premier empire'],
            ['pariserkommunen', 'la commune de paris'], ['spanskesyken|(?:den )?spanske syken?', 'la grippe espagnole'], ['(?:la )?belle epoque', 'la belle époque'],
            [$W . '(?:falt|falne|dode|dod) for \x{E000}.', 'mort pour la France'],
            [$W . '(?:(?:er|ble|har) )?(?:falt|falne)(?: i (?:krig|krigen|kamp|felten|strid))?|' . $W . '(?:dode|dod|omkom|(?:ble )?drept) i (?:en )?krig(?:en)?|krigsdode?|krigsfalne', 'mort à la guerre'],
            ['(?:dode|dod) under', 'mort pendant'], ['under(?=\s+(?:de[nt]?\s+)?\x{E001})|under(?= (?:de[nt]|krigen|revolusjonen))', 'pendant'],
            // ce qui manque
            [$W . '(?:(?:er|ble|var) )?fodt (?:utenfor|utafor)(?= \x{E000})', 'pas né à'], [$W . '(?:er )?dode? utenfor(?= \x{E000})', 'pas mort à'], [$W . '(?:(?:ble|er|var) )?(?:gifte?|viet|giftet seg) utenfor(?= \x{E000})', 'pas marié à'], // « født utenfor Frankrike »
            // « som ikke er født i Lille », « døde ikke i Verdun » : la négation devant le participe, comme en français
            [$W . '(?:ikke (?:(?:er|var|ble) )?fodt|(?:er|var|ble) ikke fodt)' . $L, 'pas né'], [$W . '(?:ikke (?:er )?dode?|er ikke dode?|dode ikke)' . $L, 'pas mort'],
            [$W . '(?:ikke (?:(?:er|var|ble) )?(?:gifte?|viet)|(?:er|var|ble) ikke (?:gifte?|viet)|ikke giftet seg|giftet seg ikke)' . $L, 'pas marié'],
            [$W . '(?:ikke (?:(?:er|ble) )?dopt|(?:er|ble) ikke dopt)' . $L, 'pas baptisé'], [$W . '(?:er ikke|ikke er) dode?', 'vivants'],
            [$W . '(?:hvilke )?(?:ikke er|ikke var|er ikke|var ikke|ikke horer til)(?: blant)? (?:mine |direkte |noen )?' . $A . '|ikke-' . $A, 'qui ne sont pas des ancêtres'],
            ['(?:uten|mangler|med ukjent) (?:kjent |noen |en )?(?:dodsdato|dodsdag|dodsar)|dodsdato(?:en)? (?:mangler|er ukjent)', 'sans date de décès'],
            ['(?:uten|mangler|med ukjent) (?:kjent |noen |en )?(?:fodselsdato|fodselsdag|fodselsar)|fodselsdato(?:en)? (?:mangler|er ukjent)', 'sans date de naissance'],
            ['(?:uten|mangler|med ukjent) (?:kjent |noen |en )?(?:vielsesdato|bryllupsdato|bryllupsdag|vielsesar|bryllupsar|giftedato)|(?:vielsesdato|bryllupsdato)(?:en)? mangler', 'sans date de mariage'],
            ['(?:uten (?:kjente )?|mangler (?:kjente )?|med ukjente )foreldre', 'sans parents connus'], ['(?:uten|mangler) (?:noen )?(?:kildehenvisninger|kildehenvisning|kildeangivelse|kilder|kilde)', 'sans source'],
            ['(?:uten|mangler) (?:kjent |angitt |noe |et )?(?:yrke|stilling|arbeid|jobb|beskjeftigelse|tittel)', 'sans profession'],
            [$W . '(?:uten|fikk ingen|har ingen|hadde ingen|fikk aldri(?: noen)?|ikke (?:fikk|har|hadde)(?: noen)?|(?:fikk|har|hadde) ikke(?: noen)?) barn|barnlose?', 'sans enfant'],
            [$W . '(?:(?:ble|var|er) aldri (?:blitt )?gifte?|har aldri vaert gifte?|aldri (?:har vaert |ble |er blitt |var |vaert )?gifte?t?(?: seg)?|giftet seg (?:aldri|ikke)|(?:er |var |ble )?ikke gifte?)|ugifte?|ungkar(?:er)?', 'jamais mariés'],
            ['gjengifte?t?|giftet seg (?:igjen|pa nytt|om igjen|(?:2|flere) ganger)|(?:ble )?gifte? (?:igjen|pa nytt|(?:2|flere) ganger)', 'remariés'],
            [$W . '(?:er )?(?:fortsatt|enna|fremdeles) (?:lever|levende|i live)|' . $W . 'lever (?:fortsatt|enna|fremdeles|i ?dag)?|(?:na)?levende|' . $W . '(?:er )?i live', 'vivants'],
            ['(?:er )?(?:dode|dod),? for (?:(?:sin |sin egen |deres )?fodsel(?:en)?|(?:han|hun|de) (?:ble|var|er) fodt)', 'mort avant sa naissance'], ['(?:giftet seg|(?:(?:ble|er|var) )?(?:gifte?|viet)),? for (?:(?:sin |deres )?fodsel(?:en)?|(?:han|hun|de) (?:ble|var|er) fodt)', 'mariés avant leur naissance'], ['(?:(?:er det|finnes det|hvilke) )?(?:noen )?(?:umulige|urimelige|motstridende|selvmotsigende|feilaktige|gale) dato(?:er|ene)|(?:hvilke )?dato(?:er|ene) (?:som )?er (?:umulige|urimelige|motstridende|selvmotsigende|feilaktige|gale)|(?:er det |finnes det )?(?:noen )?feil i dato(?:er|ene)', 'dates incohérentes'],
            // les années (« Hvem var 20 år i 1914? », « på 1850-tallet », « rundt 1850 », « i 1850 »)
            ['(?:(?:hvem|hvilke) )?' . $W . '(?:var|fylte|ble|er) ' . $N . ' ar(?: gam(?:mel|le))?(?: (?:i aret|i ar|i|under))? ' . $Y, 'qui avait $1 ans en $2'],
            ['(?:(?:hvem|hvilke) )?' . $W . '(?:var|fylte) i ' . $Y . ' ' . $N . ' ar(?: gam(?:mel|le))?', 'qui avait $2 ans en $1'],
            [$W . '(?:ble|er blitt|dode(?: som)?) ' . $N . ' ar(?: gam(?:mel|le))?', 'mort à $1 ans'],
            ['(?:(?:pa|i|fra|under) )?(\d{3})0-?(?:tallets?|arene|ara)', 'dans les années $10'], ['(?:(?:pa|i|fra|under) )?([2-9])0-?(?:tallets?|arene|ara)', 'dans les années 19$10'],
            ['(?:omkring|rundt|cirka|circa|ca\.?|arhundreskiftet)(?: (?:ar|aret))? ' . $Y, 'vers $1'],
            ['(?:mellom|fra) (?:(?:ar|arene) )?' . $Y . ' og ' . $Y . '|(?:i |under )?arene ' . $Y . ' ?(?:-|–|til) ?' . $Y, 'entre $1 et $2'], ['(?:fra (?:ar )?)?' . $Y . ' (?:frem |fram )?til ' . $Y . '|' . $Y . ' ?[-–] ?' . $Y, 'de $1 à $2'],
            ['(?:for|innen|inntil|frem til|fram til|til og med|til)(?: (?:ar|aret))? ' . $Y, 'avant $1'], ['etter(?: (?:ar|aret))? ' . $Y, 'après $1'], ['(?:siden|fra og med|fra)(?: (?:ar|aret))? ' . $Y, 'depuis $1'],
            ['(?:(?:i|under) )?(?:ar|aret) ' . $Y . '|(?:i|under) ' . $year, 'en $1'], ['(?<!mars )(?<!mai )(?<![\d.] )(?<![\/.-])' . $year, 'en $1'],
            ['(?:i )?(?:hvilken|hvilke) (?:maned|maneder)', 'en quel mois'], ['(?:i )?hvilket ar', 'en quelle année'], ['(?:i |pa )?hvilken arstid', 'en quelle saison'],
            ['i ?dag|na for tiden|akkurat na', 'aujourd’hui'], ['(\d{1,3}) ar(?: gam(?:mel|le))?', '$1 ans'], ['(?:per|pr\.?|i) aret', 'par année'],
            // les quantités
            ['minst (?:ett|en|et)', 'au moins 1'], ['(?:flere|mer) enn (?:ett|en|et)', 'plus de 1'], ['minst', 'au moins'], ['(?:flere|mer|over)(?: enn)?(?= \d)', 'plus de'], ['(?:faerre|mindre|under)(?: enn)?(?= \d)', 'moins de'], ['hoyst|maksimalt|opp til|opptil', 'au plus'],
            ['(?:bare|kun|noyaktig|akkurat) (?:ett|et|1) (?:eneste )?barn|ett eneste barn', 'exactement 1 enfant'], ['noyaktig|akkurat|presis|nettopp|kun', 'exactement'],
            ['(?:som (?:har|hadde|fikk)|med) barn', 'ayant eu des enfants'], ['(?:hadde|fikk|har) ' . $X . ' (?:noen )?barn', "\$1 a-t-il eu des enfants"],
            // les outils
            ['(?:hvilke|hva) (?:dokumenter|kilder|attester|opplysninger)? ?(?:mangler jeg|mangler det|mangler)|(?:dokumenter|attester) som mangler|manglende (?:dokumenter|attester)', 'quels actes me manquent'],
            ['hvor (?:skal|kan|bor) (?:jeg|man) (?:lete|soke|finne)(?: etter)?', 'où chercher'],
            // la personne elle-même : son conjoint, son métier, « Hvem var… », « Petrus Mazauds fødested »
            ['(?:hvem|hvilke) (?:er|var|ble) ' . $X . ' gift med|hvem giftet (?:seg )?' . $X . ' seg med|hvem giftet seg ' . $X . ' med|gift(?:et seg|e)? med(?=\s+\x{E000})', 'les conjoints de $1$2$3'],
            ['hva (?:arbeidet|jobbet|drev|levde|var) (.{1,80}?) (?:som|med|av|av yrke)|hva (?:gjorde|jobbet)(?=\s+\x{E000})', 'quel métier avait $1'], ['(?:yrket?|arbeidet?|jobben?|stillingen?) (?:av|til)', 'quel métier avait'],
            [$W . '(?:har |hadde )?(?:arbeidet|jobbet|jobba|arbeider|jobber|virket|var ansatt|levde) som', 'était'],
            ['(?:fodested|fodestedet|fodeby|fodebyen) (?:av|til)', 'où est né'], ['(?:dodssted|dodsstedet) (?:av|til)', 'où est mort'], ['fodselsar(?:et)? (?:av|til)', 'quand est né'], ['dodsar(?:et)? (?:av|til)', 'quand est mort'], ['(?:vielse|vielsen|bryllup|bryllupet|giftermal|giftermalet|vielsesdato(?:en)?|bryllupsdato(?:en)?) (?:av|til)', 'date de mariage de'],
            ['(?:hvem|hva) (?:er|var)(?=\s+\x{E000})|(?:familie|familien|slekt|slekta|slekten|slektninger|slektningene) (?:av|til)', 'parle-moi de'], ['(?:slektstre|slektstreet|stamtre|stamtreet|anetavle|anetavla|anetavlen) (?:av|til)', 'ancêtres de'],
            ['(?:per|pr\.?) (?:ekte)?par|(?:per|pr\.?) ekteskap|for hvert par', 'par couple'], ['(?:per|pr\.?) (?:familie|husstand)', 'par famille'],
            ['har jeg', 'ai-je'], ['jeg har', "j'ai"],
            // les noms
            [$W . '(?:med|ved|har|hadde) (?:etternavnet|slektsnavnet|familienavnet|etternavn)|' . $W . '(?:heter|het)(?=\s+\x{E000}. (?:til|i) etternavn)', 'nom de famille'], ['(?:til|i) etternavn', ''], ['(?:alle|samtlige|hvilke|noen)(?=\s+\x{E000})', 'les'],
            [$W . '(?:heter|het|kalles|kaltes)(?: til fornavn| i fornavn)?|' . $W . '(?:med|ved|har|hadde) (?:fornavnet|fornavn|navnet|navn)|kalt', 'prénommés'],
            ['(?:for|dope)navn(?:ene|et|a)?', 'prénoms'], ['(?:etter|slekts|familie|til)?navn(?:ene|et|a)?', 'noms'],
            // « min mor », « min farfar » (un seul), puis la parenté
            ['mi(?:n)? (?:mor|moren|mora|moder|mamma)', 'ma mère'], ['min (?:far|faren|fader|pappa)', 'mon père'], ['min farfar(?:en)?', 'mon grand-père paternel'], ['min morfar(?:en)?', 'mon grand-père maternel'], ['min farmor(?:en|a)?', 'ma grand-mère paternelle'], ['min mormor(?:en|a)?', 'ma grand-mère maternelle'], ['min bestefar(?:en)?', 'mon grand-père'], ['min bestemor(?:en|a)?', 'ma grand-mère'],
            ['min bror(?:en)?', 'mon frère'], ['min soster(?:en|a)?', 'ma sœur'], ['min sonn(?:en)?', 'mon fils'], ['min datter(?:en|a)?', 'ma fille'], ['min (?:mann|mannen|ektemann|ektemannen)', 'mon mari'], ['min (?:kone|kona|konen|hustru)', 'ma femme'], ['min gudfar(?:en)?', 'mon parrain'], ['min gudmor(?:en|a)?', 'ma marraine'], ['min onkel(?:en)?', 'mon oncle'], ['min tant(?:e|en|a)', 'ma tante'],
            ['besteforeldre(?:ne)?(?: (?:mine|hans|hennes))? pa (?:far(?:s)?siden|farsida|fars side)|farforeldre(?:ne)?|farmor og farfar|farfar og farmor', 'grands-parents paternels'],
            ['besteforeldre(?:ne)?(?: (?:mine|hans|hennes))? pa (?:mor(?:s)?siden|morssida|mors side)|morforeldre(?:ne)?|mormor og morfar|morfar og mormor', 'grands-parents maternels'],
            ['farfar og morfar|morfar og farfar', 'grands-pères'], ['farmor og mormor|mormor og farmor', 'grands-mères'],
            ['farfar(?:en)?|farfedre(?:ne)?|bestefar(?:en)? pa (?:farssiden|farsida|fars side)', 'grands-pères paternels'], ['morfar(?:en)?|morfedre(?:ne)?|bestefar(?:en)? pa (?:morssiden|morssida|mors side)', 'grands-pères maternels'],
            ['farmor(?:en|a)?|farmodre(?:ne)?|bestemor(?:en|a)? pa (?:farssiden|farsida|fars side)', 'grands-mères paternelles'], ['mormor(?:en|a)?|mormodre(?:ne)?|bestemor(?:en|a)? pa (?:morssiden|morssida|mors side)', 'grands-mères maternelles'],
            ['(?:onkler|onklene|onkel|onkelen) (?:og|eller) (?:tanter|tantene|tante|tanta)|(?:tanter|tantene|tante) (?:og|eller) (?:onkler|onklene|onkel)', 'oncles et tantes'],
            ['farbror(?:en)?|farbrodre(?:ne)?|onk(?:el|elen|ler|lene)(?: (?:mine|min))? pa (?:farssiden|farsida|fars side)', 'oncles paternels'], ['morbror(?:en)?|morbrodre(?:ne)?|onk(?:el|elen|ler|lene)(?: (?:mine|min))? pa (?:morssiden|morssida|mors side)', 'oncles maternels'],
            ['faster(?:en)?|fastre(?:ne)?|tant(?:e|er|ene)(?: (?:mine|min))? pa (?:farssiden|farsida|fars side)', 'tantes paternelles'], ['moster(?:en)?|mostre(?:ne)?|tant(?:e|er|ene)(?: (?:mine|min))? pa (?:morssiden|morssida|mors side)', 'tantes maternelles'], ['onkel(?:en)?', 'oncles'], ['tant(?:e|en|a)', 'tantes'],
            ['nevoe(?:r|ne) (?:og|eller) niese(?:r|ne)|niese(?:r|ne) (?:og|eller) nevoe(?:r|ne)', 'neveux et nièces'],
            ['(?:brodre|brodrene|bror) (?:og|eller) (?:sostre|sostrene|soster)|(?:sostre|sostrene|soster) (?:og|eller) (?:brodre|brodrene|bror)|sosken|sosknene', 'frères et sœurs'],
            ['halvbrodre(?:ne)? (?:og|eller) halvsostre(?:ne)?|halvsostre(?:ne)? (?:og|eller) halvbrodre(?:ne)?|halvsosken|halvsosknene', 'demi-frères et demi-sœurs'],
            ['tremenning(?:en|er|ene)?', 'cousins issus de germains'], ['firmenning(?:en|er|ene)?', "cousins issus d'issus de germains"], ['(?:fetters|kusines|soskenbarns) barn', 'petits-cousins'],
            ['fetter(?:e|ne)? (?:og|eller) kusine(?:r|ne)?|kusine(?:r|ne)? (?:og|eller) fetter(?:e|ne)?|fetter(?:e|en|ne)?|kusine(?:n|r|ne)?|kusina|soskenbarn(?:a|et)?', 'cousins germains'],
            ['gudforeldre(?:ne)?|fadder(?:e|en|ne)?|gudfar og gudmor|gudmor og gudfar', 'parrains et marraines'], ['svog(?:ere|erne|re|rene) (?:og|eller) svigerinne(?:r|ne)|svigerinne(?:r|ne) (?:og|eller) svog(?:ere|erne|re|rene)', 'beaux-frères et belles-sœurs'],
            ['mann(?:en)?(?= (?:av|til)(?![\p{L}]))|ektemann(?:en)?|ektemenn(?:ene)?', 'mari'],
            // les petits mots qui ont deux sens ou qui existent ailleurs (rien ici ne sert à reconnaître la langue)
            ['hvorfra|hvor (?=kom)', "d'où"], ['(?:kommer|kom|stammer|stammet)(?: opprinnelig)? fra', 'né à'], ['(?:har|hadde) (?:fodselsdag|bursdag)|fyller ar', 'né'],
            ['mann(?:en|ens)?', 'hommes'], ['samtlige|hver', 'tous'], ['men', 'mais'], ['for', 'avant'], ['mennesker?', 'personnes'], ['person(?:en|ens)?', 'personne'],
            ['familie(?:r|ne|s)?', 'famille'], ['(?:ekte)?par(?:et|ene|a)?', 'couples'], ['under', 'pendant'], ['dag(?:en)?', 'jour'], ['mer', 'plus'], ['ni', '9'], ['mitt|vart|vare', 'mes'], ['by', 'commune'], ['af', 'de'], ['efter', 'après'], ['mellem', 'entre'], ['uden', 'sans'], ['hvad', 'quels'], ['hvornar', 'quand'], ['blev', 'était'], ['fik', 'a'], ['havde', 'avait'], ['giftede', 'marié'], ['ett?|en|at|her|han|hun|ham|henne|du|a', ''],
        ];
        // « 1700-tallet », « på syttenhundretallet » : le XVIIIe siècle (avant les décennies)
        $S = [10 => '', 11 => 'elleve', 12 => 'tolv', 13 => 'tretten', 14 => 'fjorten', 15 => 'femten', 16 => 'seksten', 17 => 'sytten', 18 => 'atten', 19 => 'nitten', 20 => ''];
        $cent = [];
        foreach ($S as $n => $w) { $cent[] = ['(?:(?:pa|i|fra|under) )?(?:' . $n . '00-?(?:tall(?:et|ets)?|arene|ara)' . ($w !== '' ? '|' . $w . 'hundretallets?' : '') . ')', 'au ' . ($n + 1) . 'e siècle']; }
        return [...$cent, ...$R];
    },
    'century' => static fn(string $rom, string $ord): array => ['(?:(?:pa|i|fra|under) )?(?:det )?(?:(\d{1,2})\.?' . $ord . ') arhundre(?:de|det|t|ts)?'],
    'century_label' => '{c}-tallet',
    'century_ord' => '{c}-tallet',

    /* ═════ les mots seuls ═════ */
    'words' => [
        '' => 'den det de som seg vaere vaert blitt vise vis viser liste listen lista finnes fins finn ogsa jo nok noen noe ville slektsforskning ligger hviler vet', 'qui' => 'hvem hvis', 'quels' => 'hvilke hvilken hvilket hva', 'quand' => 'nar', 'où' => 'hvor', 'comment' => 'hvordan', 'pourquoi' => 'hvorfor',
        'est' => 'er', 'était' => 'var ble', 'a' => 'har fikk fatt', 'avait' => 'hadde', 'de' => 'av til fra', 'et' => 'og samt', 'ou' => 'eller', 'avec' => 'med', 'sans' => 'uten', 'pas' => 'ikke ei', 'jamais' => 'aldri', 'aucun' => 'ingen intet', 'sauf' => 'unntatt',
        'avant' => 'innen', 'après' => 'etter', 'entre' => 'mellom', 'vers' => 'omkring rundt cirka', 'depuis' => 'siden', '⟨IN⟩' => 'i pa ved', 'par' => 'pr per gjennom', 'chez' => 'blant hos', 'tous' => 'alle',
        'mes' => 'min mine mi', 'moi' => 'meg', 'je' => 'jeg', 'leurs' => 'hans hennes deres sin sitt sine',
        'femmes' => 'kvinner kvinnene kvinners kvinnenes kvinne kvinnen kvinna kvinnelig kvinnelige jenter jentene jente piker', 'hommes' => 'menn mennene mannlig mannlige gutter guttene gutt', 'personnes' => 'personer personene folk individer',
        'ancêtres' => 'ane anen aner anene aners anenes forfader forfaderen forfedre forfedrene formoder formodre stamfar', 'descendants' => 'etterkommer etterkommere etterkommerne', 'morts' => 'avdode',
        'né' => 'fodt fodte', 'baptisé' => 'dopt dopte', 'marié' => 'gift gifte giftet viet viede', 'mort' => 'dod dodt dode avdod omkom', 'inhumé' => 'begravd begravet gravlagt', 'vivaient' => 'levde levd', 'habitaient' => 'bodde bor bodd', 'connu' => 'kjente',
        'mariage' => 'vielse vielsen vielser vielsene bryllup bryllupet giftermal giftermalet ekteskap ekteskapet', 'naissance' => 'fodsel fodselen fodsler fodselsdag', 'décès' => 'dodsfall dodsfallet doden', 'baptême' => 'dap dapen', 'inhumation' => 'begravelse begravelsen begravelser', 'fois' => 'ganger gang',
        'date de naissance' => 'fodselsdato fodselsdatoen', 'date de décès' => 'dodsdato dodsdatoen dodsdag', 'date de mariage' => 'vielsesdato bryllupsdato', 'lieux de naissance' => 'fodested fodestedet fodesteder fodestedene', 'lieux de décès' => 'dodssted dodsstedet dodssteder dodsstedene',
        'date' => 'dato datoen', 'année' => 'aret', 'années' => 'arene', 'ans' => 'ar', 'âge' => 'alder alderen', 'mois' => 'maned maneden maneder', 'jours' => 'dager dagene', 'siècle' => 'arhundre arhundret arhundrede', 'aujourd’hui' => 'idag',
        'enfants' => 'barn barnet barna barnene barnas', 'fils' => 'sonn sonnen sonner sonnene', 'filles' => 'datter datteren dattera dotre dotrene', 'petits-enfants' => 'barnebarn barnebarna barnebarnet', 'petits-fils' => 'sonnesonn dattersonn sonnesonner dattersonner', 'petites-filles' => 'sonnedatter datterdatter sonnedotre datterdotre',
        'arrière-petits-enfants' => 'oldebarn oldebarna oldebarnet', 'parents' => 'foreldre foreldrene forelder', 'pères' => 'far faren fader fedre fedrene pappa', 'mères' => 'mor moren mora modre modrene mamma',
        'grands-parents' => 'besteforeldre besteforeldrene', 'grands-pères' => 'bestefar bestefaren bestefedre bestefedrene', 'grands-mères' => 'bestemor bestemoren bestemora bestemodre bestemodrene', 'arrière-grands-parents' => 'oldeforeldre oldeforeldrene', 'arrière-grands-pères' => 'oldefar oldefaren oldefedre oldefedrene', 'arrière-grands-mères' => 'oldemor oldemoren oldemora oldemodre oldemodrene',
        'frères' => 'bror broren brodre brodrene', 'sœurs' => 'soster sosteren sostera sostre sostrene', 'demi-frères' => 'halvbror halvbroren halvbrodre halvbrodrene', 'demi-sœurs' => 'halvsoster halvsosteren halvsostre halvsostrene',
        'conjoints' => 'ektefelle ektefellen ektefeller ektefellene samboer samboeren', 'épouse' => 'kone konen kona koner konene hustru hustruen hustruer', 'oncles' => 'onkler onklene', 'tantes' => 'tanter tantene', 'neveux' => 'nevo nevoen nevoer nevoene brorsonn sostersonn', 'nièces' => 'niese niesen niesa nieser niesene',
        'beaux-parents' => 'svigerforeldre svigerforeldrene', 'beaux-pères' => 'svigerfar svigerfaren svigerfedre stefar stefaren', 'belles-mères' => 'svigermor svigermoren svigermora svigermodre stemor stemoren', 'beaux-frères' => 'svoger svogeren svogere svogerne svogre svogrene', 'belles-sœurs' => 'svigerinne svigerinnen svigerinna svigerinner svigerinnene',
        'gendres' => 'svigersonn svigersonnen svigersonner svigersonnene', 'belles-filles' => 'svigerdatter svigerdatteren svigerdotre svigerdotrene', 'parrains' => 'gudfar gudfaren gudfedre', 'marraines' => 'gudmor gudmoren gudmora gudmodre', 'filleuls' => 'gudbarn gudbarna gudbarnet gudsonn guddatter',
        'héritiers' => 'arving arvingen arvinger arvingene', 'animaux' => 'dyr dyrene husdyr kjaeledyr', 'lien' => 'slektskap slektskapet', 'famille' => 'familien slekt slekta slekten slekter husstand', 'métiers' => 'yrke yrket yrker yrkene stilling stillinger', 'générations' => 'generasjon generasjoner generasjonene',
        'lieux' => 'sted stedet steder stedene', 'communes' => 'byen byer byene kommune kommuner sogn sognet landsby landsbyer', 'saisons' => 'arstid arstider arstidene', 'doublons' => 'dublett dubletter duplikat duplikater', 'adultes' => 'voksne voksnes voksen', 'héritage' => 'arv arven',
        'premier' => 'forste forst', 'plus' => 'flere', 'moins' => 'faerre mindre', 'jeune' => 'ung unge yngst yngste', 'vieux' => 'gammel gamle', 'le plus' => 'mest flest fleste oftest',
    ],

    /* ═════ les métiers ═════ */
    'occ' => [
        'boulanger' => 'baker|bakermester|bakermestre', 'meunier' => 'moller', 'tisserand' => 'vever|veverske', 'laboureur' => 'bonde|bonder|plogmann|plogmenn', 'cultivateur' => 'gardbruker|jordbruker|gardeier|smabruker|husmann|husmenn',
        'journalier' => 'dagarbeider|dagleier|losarbeider', 'forgeron' => 'smed|grovsmed|bygdesmed', 'menuisier' => 'snekker|mobelsnekker', 'charpentier' => 'tomrer|tommermann|tommermenn|skipstomrer', 'cordonnier' => 'skomaker', 'tailleur' => 'skredder',
        'notaire' => 'notar|notarius', 'cure' => 'sogneprest', 'pretre' => 'prest|kapellan', 'instituteur' => 'laerer|laererinne|skolelaerer|skolemester|skolemestre', 'marin' => 'sjomann|sjomenn|sjofolk', 'pecheur' => 'fisker',
        'mineur' => 'gruvearbeider|bergmann|bergmenn', 'soldat' => 'soldat', 'militaire' => 'militaer|militaerperson', 'gendarme' => 'gendarm|politibetjent|politimann|politimenn|betjent', 'couturière' => 'syerske|sypike|sydame', 'domestique' => 'tjener|tjenestefolk|tjenestegutt|gardsgutt|dreng|drenger',
        'servante' => 'tjenestepike|tjenestejente|hushjelp|stuepike|budeie', 'vigneron' => 'vinbonde|vinbonder|vindyrker', 'berger' => 'gjeter|sauegjeter|gjetergutt', 'marchand' => 'handelsmann|handelsmenn|kjopmann|kjopmenn|handlende', 'negociant' => 'grosserer|grossist',
        'aubergiste' => 'gjestgiver|vertshusholder|krovert', 'cabaretier' => 'skjenkevert|kroeier', 'boucher' => 'slakter', 'charcutier' => 'polsemaker', 'charron' => 'hjulmaker|vognmaker', 'maçon' => 'murer|murmester|murmestre',
        'sabotier' => 'treskomaker', 'tonnelier' => 'bokker|tonnemaker', 'fileuse' => 'spinnerske|spinnekone', 'dentellière' => 'kniplerske|kniplepike', 'brasseur' => 'brygger|olbrygger|bryggerimester', 'épicier' => 'kolonialhandler|krydderhandler|landhandler',
        'médecin' => 'lege|doktor', 'chirurgien' => 'kirurg|bartskjaer|feltskjaer', 'sage-femme' => 'jordmor|jordmodre', 'nourrice' => 'amme', 'cheminot' => 'jernbanemann|jernbanemenn|jernbanearbeider|rallar',
        'ouvrier' => 'arbeider|arbeiderske|fabrikkarbeider|arbeidsmann|arbeidsmenn', 'employé' => 'funksjonaer|kontorist|kontormann|kontormenn|ansatte', 'commerçant' => 'forretningsmann|forretningsmenn|butikkeier|detaljhandler', 'propriétaire' => 'eier|godseier|jordeier|grunneier|proprietaer',
        'rentier' => 'rentier|rentenist', 'fermier' => 'forpakter|leilending', 'métayer' => 'halvbonde|halvbonder', 'bûcheron' => 'tommerhogger|tommerhugger|skogsarbeider|skogsmann|skogsmenn', 'charbonnier' => 'kullbrenner|kolbrenner|kullsvier', 'serrurier' => 'lasesmed',
        'horloger' => 'urmaker', 'orfèvre' => 'gullsmed|solvsmed', 'peintre' => 'maler', 'potier' => 'pottemaker|keramiker', 'tanneur' => 'garver', 'cordier' => 'reperbaner|repslager|taumaker', 'bourrelier' => 'salmaker', 'tuilier' => 'teglbrenner|teglmaker|teglverksarbeider',
        'carrier' => 'steinhogger|steinbryter|steinhugger|steinbruddsarbeider', 'verrier' => 'glassblaser|glassmester|glassmestre|glassmaker', 'garde' => 'vakt|vaktmann|vaktmenn|vekter|skogvokter', 'facteur' => 'postbud|postmann|postmenn', 'douanier' => 'toller|tollbetjent', 'maire' => 'borgermester|borgermestre|ordforer',
        'chapelier' => 'hattemaker', 'drapier' => 'kledehandler|toyhandler|manufakturhandler', 'mercier' => 'kramkar|kramkarer|garnhandler|sytilbehorshandler', 'teinturier' => 'farger|fargermester', 'blanchisseuse' => 'vaskekone|vaskerske', 'lingère' => 'lintoysyerske|linsyerske', 'repasseuse' => 'strykerske|strykejente|strykekone',
        'cuisinier' => 'kokk|kokke|kokkepike', 'jardinier' => 'gartner', 'vacher' => 'fjosmann|fjosmenn|kugjeter|rokter', 'charretier' => 'kjorekar|kjorekarer|vognmann|vognmenn', 'voiturier' => 'kusk|vognkusk|fraktemann|fraktemenn', 'batelier' => 'skipper|fergemann|fergemenn|lekterskipper|batforer', 'matelot' => 'matros', 'capitaine' => 'kaptein|skipskaptein|skipsforer',
    ],
    'occ_end' => '(?:e|r|n|a|en|er|et|ne|ene|erne|rne)?s?',
    'occ_plural' => '/(?:ere|erne|ene|menn|bonder|mestre|modre|folk|smeder|bud|vende|kokker|lende|ansatte|(?:st|at|ot|os|ar|sk|nd|in|aer|rg|rm|ik|mm|nt|eg|kon|kt|ing|ei)er)s?$/',

    /* ═════ les nombres, les mois, les dates ═════ */
    'numbers' => (static function (): array {
        $u = ['en' => 1, 'ett' => 1, 'to' => 2, 'tre' => 3, 'fire' => 4, 'fem' => 5, 'seks' => 6, 'sju' => 7, 'syv' => 7, 'atte' => 8, 'ni' => 9];
        $o = ['to' => 2, 'tre' => 3, 'fire' => 4, 'fem' => 5, 'seks' => 6, 'sju' => 7, 'syv' => 7, 'atte' => 8, 'ti' => 10, 'elleve' => 11, 'tolv' => 12, 'tretten' => 13, 'fjorten' => 14, 'femten' => 15, 'seksten' => 16, 'sytten' => 17, 'atten' => 18, 'nitten' => 19];
        foreach (['tjue' => 20, 'tretti' => 30, 'forti' => 40, 'femti' => 50, 'seksti' => 60, 'sytti' => 70, 'atti' => 80, 'nitti' => 90] as $t => $v) { $o[$t] = $v; foreach ($u as $w => $n) { $o[$t . $w] = $v + $n; } }
        foreach (['tyve' => 20, 'tredve' => 30] as $t => $v) { $o[$t] = $v; foreach ($u as $w => $n) { $o[$w . 'og' . $t] = $v + $n; } } // l'ancienne façon : « enogtyve »
        return $o + ['hundre' => 100];
    })(),
    'ordinals' => ['ellevte' => 11, 'tolvte' => 12, 'trettende' => 13, 'fjortende' => 14, 'femtende' => 15, 'sekstende' => 16, 'syttende' => 17, 'attende' => 18, 'nittende' => 19, 'tjuende' => 20, 'tyvende' => 20, 'tjueforste' => 21],
    'months' => 'januar|jan februar|feb marsmaned april maimaned juni juli august|aug september|sept oktober|okt november|nov desember|des', // « mars » et « mai » s'écrivent pareil en français : rien à traduire
    'month_names' => 'januar februar mars april mai juni juli august september oktober november desember',
    'date' => '{d}. {m} {y}',
    'age' => ['pre' => ['for(?: fylte)?|innen|under|yngre enn' => 'avant', 'etter|over|eldre enn' => 'après', 'ved|som|i en alder av|i' => 'à'], 'word' => '(?:ars alderen|ars alder|ar(?: gam(?:mel|le))?)', 'of' => '(?:en alder av )?'],
    'participles' => ['aux' => 'er var ble har hadde', 'part' => 'fodt fodte dod dode gift gifte viet begravd begravet gravlagt dopt dopte bodd levd'],

    /* ═════ les noms, les lieux, l'ordre des mots ═════ */
    'article' => 'familien|slekten|slekta',
    'name_ends' => ['s', "'s"],
    'prepare' => static function (string $q, callable $isName) use ($kin, $def): string {
        foreach (['14\s*[-–\/]\s*(?:19)?18' => 'første verdenskrig', '39\s*[-–\/]\s*(?:19)?45' => 'andre verdenskrig'] as $y => $w) { // « krigen 14-18 », « 1914-18 »
            $q = (string) preg_replace(['/(?<![\p{L}])krig(?:et|en)?\s+(?:(?:i|från|fra|åren|årene)\s+)?(?:19)?' . $y . '(?!\d)/iu', '/(?<!\d)(?:19)?' . $y . '\s*-?\s*krig(?:et|en)(?![\p{L}])/iu'], $w, $q);
        }
        // « 21/2 1916 », « 21/2-1916 », « den 5/6 », « 21 feb. 1916 », « feb 1916 » ; « år III », « 12 brumaire år III » (calendrier républicain)
        $mois = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember']; $abr = ['jan' => 0, 'febr' => 1, 'feb' => 1, 'mar' => 2, 'apr' => 3, 'jun' => 5, 'jul' => 6, 'aug' => 7, 'sept' => 8, 'sep' => 8, 'okt' => 9, 'nov' => 10, 'des' => 11, 'dec' => 11];
        $q = (string) preg_replace('~(?<![\d/.-])(0?[1-9]|[12]\d|3[01])[/.](0?[1-9]|1[0-2])(?:[/.-]|\s+)(1\d{3}|20\d{2})(?!\d)~u', '$1/$2/$3', $q);
        $q = (string) preg_replace_callback('~(?<![\d/.-])(0?[1-9]|[12]\d|3[01])(?:/(0?[1-9]|1[0-2])(?![\d/]|[.-]\d)|\.(0?[1-9]|1[0-2])\.(?!\d))~u', static fn(array $m): string => $m[1] . ' ' . $mois[(int) ($m[3] ?? $m[2]) - 1], $q);
        $q = (string) preg_replace_callback('/(?<!\d)(\d{1,2})\.?\s+(febr|sept|jan|feb|mar|apr|jun|jul|aug|sep|okt|nov|des|dec)\.?(?![\p{L}])/iu', static fn(array $m): string => $m[1] . ' ' . $mois[$abr[mb_strtolower($m[2])]], $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(febr|sept|jan|feb|mar|apr|jun|jul|aug|sep|okt|nov|des|dec)\.?(?=\s+(?:1\d{3}|20\d{2})(?!\d))/u', static fn(array $m): string => $mois[$abr[$m[1]]], $q);
        $rep = '(?:vend[ée]miaire|brumaire|frimaire|niv[ôo]se|pluvi[ôo]se|vent[ôo]se|germinal|flor[ée]al|prairial|messidor|thermidor|fructidor)';
        $q = (string) preg_replace_callback('/(?<![\p{L}])(år|an)\s+(XIV|XI{0,3}|IX|IV|VI{0,3}|I{1,3}|xiv|xi{0,3}|ix|iv|vi{0,3}|i{2,3})(?![\p{L}\p{N}])/u', static fn(array $m): string => $m[1] . ' ' . array_search(strtoupper($m[2]), [1 => 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'], true), $q);
        $q = (string) preg_replace(['/(?<!\d)(\d{1,2})\.\s*(?=' . $rep . '(?![\p{L}]))/iu', '/(?<![\p{L}])(' . $rep . ')\s+(?:i\s+)?(?:år|an)\s+(?=\d)/iu'], ['$1 ', '$1 an '], $q);
        // « som 20-åring », « 12. mars 1960 », « krigen i Algerie »
        $q = (string) preg_replace(['/(?<![\p{L}\p{N}])(\d{1,3})-år(?:ing(?:er)?|ige?|salderen)(?![\p{L}])/iu', '/(?<!\d)(\d{1,2})\.\s*(?=(?:mars|mai)(?![\p{L}]))/iu', '/(?<![\d\/.-])(\d{1,2})[.\/](\d{1,2})[.\/-](1\d{3}|20\d{2})(?!\d)/', '/krigen\s+i\s+Algerie(?![\p{L}])/iu', '/(?<![\p{L}])vår(?:t|e)?(?=\s+\p{Ll}{3})/iu'], ['$1 år', '$1 ', '$1/$2/$3', 'algeriekrigen', 'mine'], $q);
        $q = (string) preg_replace(['/(?<![\p{L}])(?:gikk\s+bort|mistet\s+livet|avgikk\s+ved\s+døden)(?![\p{L}])/iu', '/(?<![\p{L}])(?:er|har)\s+gått\s+bort(?![\p{L}])/iu', '/(?<![\d\/.-])(1\d{3}|20\d{2})-(\d{1,2})-(\d{1,2})(?![\d-])/'], ['døde', 'er død', '$3/$2/$1'], $q); // « gikk bort » : mort ; « 1960-03-12 »
        $q = (string) preg_replace('/^(\s*(?:når|hvor|hvilket|i hvilk).{0,120}?(?<![\p{L}])gift(?:et\s+seg)?)\s+med\s+\p{Lu}.*$/iu', '$1', $q); // « Når giftet Jean Durand seg med Marie Le Gall? » : la date
        $q = (string) preg_replace('/^(\s*(?:når|hvor|hvilket år|i hvilket år)\s+giftet\s+.{1,80}?\s+seg)\s+med\s+\p{Lu}.*$/iu', '$1', $q);
        // « besteforeldrene mine », « moren min », « foreldrene våre » → « mine besteforeldrene » ; « foreldrene hans » reste
        $q = (string) preg_replace_callback('/(?<![\p{L}])((?:(?:eldste|yngste)\s+)?(?:' . $def . ')(?:\s+(?:og|eller)\s+(?:' . $def . '))?)\s+(min|mi|mitt|mine|vår|våre)(?![\p{L}])/iu', static fn(array $m): string => (in_array(mb_strtolower($m[2]), ['min', 'mi', 'mitt'], true) ? 'min ' : 'mine ') . $m[1], $q);
        $q = (string) preg_replace('/(?<![\p{L}])har\s+(?:jeg|vi)\s+(?:(?:noen|noe|mange)\s+)?(?!(?:aner|ane|forfedre|slekt|slektninger)(?![\p{L}]))(' . $kin . ')(?![\p{L}])/iu', 'mine $1', $q); // « Har jeg noen søskenbarn? »
        // « for 100 år siden », « for mer enn 50 år siden », « de siste 100 årene » : l'année (« mort il y a 100 ans » serait lu « mort à 100 ans »)
        $year = static function (string $w): int { // 0 : pas un nombre
            $w = str_replace(' ', '', qi_fold($w)); $t = ['et' => 1, 'ett' => 1] + qi_numbers('nb');
            $n = ctype_digit($w) ? (int) $w : ($t[$w] ?? (str_ends_with($w, 'hundre') ? ($t[substr($w, 0, -6)] ?? 0) * 100 : 0));
            return $n < 1 ? 0 : max(0, (int) date_ici('Y') - $n);
        };
        $q = (string) preg_replace_callback('/(?<![\p{L}])for\s+(?:(mer\s+enn|over|minst)\s+|(mindre\s+enn|under|høyst)\s+|(cirka|ca\.?|omtrent|omkring|rundt)\s+)?(\d{1,4}|(?:(?:et|ett|to|tre|fire|fem)\s+)?\p{L}{2,16})\s+år\s+siden(?![\p{L}])/iu', static function (array $m) use ($year): string {
            $y = $year($m[4]);
            return $y ? ($m[1] !== '' ? 'før ' : ($m[2] !== '' ? 'etter ' : ($m[3] !== '' ? 'rundt ' : 'i '))) . $y : $m[0];
        }, $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}])(?:(?:i\s+løpet\s+av|gjennom|på|i)\s+)?de\s+siste\s+(\d{1,4}|(?:(?:et|ett|to|tre|fire|fem)\s+)?\p{L}{2,16})\s+år(?:ene|a)?(?![\p{L}])/iu', static function (array $m) use ($year): string { $y = $year($m[1]); return $y ? 'etter ' . $y : $m[0]; }, $q);
        $q = (string) preg_replace('/(?<![\p{L}])(fyller\s+år|har\s+(?:fødselsdag|bursdag)|født)\s+i\s?dag(?![\p{L}])/iu', '$1 den ' . date_ici('j') . '. ' . $mois[(int) date_ici('n') - 1], $q); // « Hvem har bursdag i dag? »
        $q = (string) preg_replace(['/(?<![\p{L}])(?:på\s+)?hvilken\s+(?:dag|dato)(?=\s+(?:døde|giftet|ble|er|var)(?![\p{L}])(?!\s+flest))/iu', '/(?<![\p{L}])(?:(?:i|på)\s+)?hvilke[nt]\s+(?:by|bygd|sted|kommune|sogn|land)(?=\s+(?:døde|giftet|bodde|levde|ble|er|var|ligger)(?![\p{L}])(?!\s+flest))/iu'], ['når', 'hvor'], $q); // « Hvilken dag ble … født? », « I hvilken by … »
        $q = (string) preg_replace('/hvor\s+mange\s+(?!(?:aner|forfedre)(?![\p{L}]))(' . $kin . ')\s+har\s+(?:jeg|vi)(?![\p{L}])/iu', 'mine $1', $q); // « Hvor mange søskenbarn har jeg? »
        $q = (string) preg_replace('/(?<![\p{L}])((?:min|mitt|mine|hans|hennes)\s+)(far|mor)s\s+(far|mor)(s?)(?![\p{L}])/iu', '$1$2$3$4', $q); // « min mors far » = min morfar
        $q = (string) preg_replace_callback('/(?<![\p{L}])((?:min|mitt|mine|hans|hennes)\s+)(far|mor)s\s+(?:(bror)|søster)s(?=\s+\p{L})/iu', static fn(array $m): string => $m[1] . (isset($m[3]) ? $m[2] . 'brors' : (mb_strtolower($m[2]) === 'far' ? 'fasters' : 'mosters')), $q); // « min mors brors barn » = min morbrors barn
        // « min mors brødre », « pappas søsken » → « brødre av min mor »
        $q = (string) preg_replace('/(?<![\p{L}])((?:min|mitt|mine)\s+(?:far|mor|farfar|farmor|morfar|mormor|bestefar|bestemor|bror|søster|sønn|datter|farbror|morbror|onkel|tante|fetter|kusine|mann|kone|svigerfar|svigermor|gudfar|gudmor|pappa|mamma|moster|faster|foreldre|besteforeldre|farforeldre|morforeldre|svigerforeldre|oldeforeldre|oldefar|oldemor|søsken|brødre|søstre|barn|barnebarn|sønner|døtre|fettere|kusiner|farbrødre|morbrødre|onkler|tanter))s\s+((?:' . $kin . ')(?:\s+(?:og|eller)\s+(?:' . $kin . '))?)(?![\p{L}])/iu', '$2 av $1', $q);
        $q = (string) preg_replace('/(?<![\p{L}])(?<!hans )(?<!hennes )(?<!på )(farfar|farmor|morfar|mormor|bestefar|bestemor|far|mor|pappa|mamma)s\s+((?:' . $kin . ')(?:\s+(?:og|eller)\s+(?:' . $kin . '))?)(?![\p{L}])(?!\s+(?:til|av)(?![\p{L}]))/iu', '$2 av min $1', $q);
        // « Petrus Mazauds barn », « Jean Combes' gudfar » → « barn av Petrus Mazaud », « gudfar av Jean Combes »
        $voc = qi_words('nb') + array_flip(explode(' ', qi_pack('nb')['markers'])) + ['for' => 1, 'men' => 1, 'mann' => 1, 'mens' => 1];
        $word = '[\p{L}\p{M}]+(?:[-\'][\p{L}\p{M}]+)*';
        $noun = '(?:(?:første|andre|tredje|eldste|yngste|levende|egne|to|tre|fire|fem)\s+){0,2}(?:' . $kin . ')(?:\s+(?:og|eller|samt)\s+(?:' . $kin . '))?';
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
                if (!$name($x) && !(preg_match('/^(?:de|du|des|la|le|von|van|av|og)$/iu', $x) && $prev !== '' && ($name($prev) || preg_match('/^(?:de|von|van)$/iu', $prev)))) { break; }
                array_unshift($who, array_pop($w));
            }
            return ($w ? implode(' ', $w) . ' ' : '') . $m[2] . ' av ' . implode(' ', $who);
        }, $q);
        // « Dupontene » : une famille (mais « Anene », « Bakerne » sont des mots)
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{M}\'-])(\p{Lu}[\p{L}\p{M}\'-]*?)\'?ene(?![\p{L}])/u', static function (array $m) use ($isName, $voc): string {
            if ($isName($m[0]) || isset($voc[qi_fold($m[0])]) || preg_match(qi_occ_regex('nb'), qi_fold($m[0]))) { return $m[0]; } // « Hélène », « Irène » : des prénoms
            return $isName($m[1]) ? 'familien ' . $m[1] : ($isName($m[1] . 'e') ? 'familien ' . $m[1] . 'e' : 'familien ' . $m[1]); // « Lacombene » : Lacombe
        }, $q);
        return (string) preg_replace('/(?<![\p{L}])(?:familien|slekten|slekta)\s+(?=(?:Le|La|Les|De|Du|Des)\s+\p{Lu})/iu', 'les ', $q); // « slekten Le Gall »
    },
    // la dernière main sur une phrase de la réponse, l'app étant en norvégien : « 7 person(er) » → « 7 personer », « sønn til » → « sønn av »
    'polish' => static function (string $s): string {
        static $n = ['person(er)' => ['person', 'personer'], 'generasjon(er)' => ['generasjon', 'generasjoner'], 'plass(er)' => ['plass', 'plasser'], 'mann/menn' => ['mann', 'menn'], 'kjent(e) ane(r)' => ['kjent ane', 'kjente aner'], 'ganger' => ['gang', 'ganger']];
        static $ev = ['né' => 'født', 'mort' => 'død', 'marié' => 'gift', 'baptisé' => 'døpt', 'inhumé' => 'gravlagt', 'enterré' => 'gravlagt'];
        $s = (string) preg_replace_callback('/(?<![\d.,\/–-])(\d+) (' . implode('|', array_map(static fn(string $x): string => preg_quote($x, '/'), array_keys($n))) . ')(?![\p{L}])/u', static fn(array $m): string => $m[1] . ' ' . $n[$m[2]][$m[1] === '1' ? 0 : 1], $s);
        $s = (string) preg_replace('/(?<![\p{L}])((?i:barnebarn|oldebarn|barn|sønner|sønn|døtre|datter|etterkommere|etterkommer)(?: eller datter)?(?: \((?:gutter|gutt|jenter|jente)\))?(?: i \d+\. generasjon)?) til (?=[«\p{Lu}<])/u', '$1 av ', $s);
        $s = (string) preg_replace_callback('/(?<=^ikke )«([\p{L}]+)»(?= i )/u', static fn(array $m): string => $ev[(string) preg_replace(['/ée?s?$/u', '/^morte?s?$/u'], ['é', 'mort'], $m[1])] ?? $m[0], $s); // « ikke «né» i Lille »
        return (string) preg_replace('/(?<=\S) :(?=\s)/u', ':', $s);
    },
    'exonyms' => [
        'Bourgogne' => 'burgund', 'Picardie' => 'picardie', 'Flandre' => 'flandern', 'Alsace' => 'elsass', 'Lorraine' => 'lothringen', 'Savoie' => 'savoia', 'Corse' => 'korsika', 'Bruxelles' => 'brussel', 'Belgique' => 'belgia', 'Luxembourg' => 'luxembourg', 'Allemagne' => 'tyskland', 'Prusse' => 'preussen proyssen', 'Bavière' => 'bayern',
        'Espagne' => 'spania', 'Italie' => 'italia', 'Sicile' => 'sicilia', 'Sardaigne' => 'sardinia', 'Suisse' => 'sveits', 'Angleterre' => 'england', 'Écosse' => 'skottland', 'Irlande' => 'irland', 'Royaume-Uni' => 'storbritannia', 'Pologne' => 'polen', 'Autriche' => 'osterrike', 'Hongrie' => 'ungarn', 'Roumanie' => 'romania', 'Grèce' => 'hellas', 'Turquie' => 'tyrkia',
        'Russie' => 'russland', 'Tchéquie' => 'tsjekkia', 'Suède' => 'sverige', 'Danemark' => 'danmark', 'Norvège' => 'norge', 'Finlande' => 'finland', 'Algérie' => 'algerie', 'Maroc' => 'marokko', 'Tunisie' => 'tunisia', 'France' => 'frankrike frankrikes', 'Pays-Bas' => 'nederland nederlandene holland', 'États-Unis' => 'usa', 'Londres' => 'london', 'Genève' => 'geneve', 'Cologne' => 'koln', 'Anvers' => 'antwerpen', 'Gand' => 'gent', 'Rome' => 'roma', 'Venise' => 'venezia',
    ],
];
