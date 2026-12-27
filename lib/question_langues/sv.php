<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🌐 « Poser une question » en suédois (contrat : LISEZMOI.md à côté).
 *
 * Ce que la langue a de particulier :
 *  - sans accents, « är » (est) et « år » (an) s'écrivent tous les deux « ar » : le sens vient de ce qui est autour
 *    (« 20 år », « år 1850 », « vilket år ») ; « var » veut dire « où » devant un verbe (« Var dog… ? »), sinon « était » ;
 *    « män » (hommes) et « man » (on, mari) s'écrivent « man » ;
 *  - l'année n'a pas de préposition (« gifte sig 1955 ») : « en » est ajouté ;
 *  - le siècle se dit « 1700-talet » (= XVIIIe), la décennie « 1850-talet » ;
 *  - le génitif est un -s collé, sans apostrophe (« Petrus Mazauds barn », « min mors bröder »), et rien après un nom en -s
 *    (« Jean Combes gudfar ») : `prepare` remet l'ordre du français ;
 *  - la parenté dit le côté : farfar / morfar, faster / moster, farbror / morbror.
 */

/** les mots qui peuvent suivre un génitif (avec leurs accents) : parenté, puis ce qu'on demande d'une fiche */
$kin = 'barnbarnsbarn|barnbarn|barn|söner|son|döttrar|dotter|sonsöner|sonson|dottersöner|dotterson|sondöttrar|sondotter|dotterdöttrar|dotterdotter'
    . '|gammelföräldrar|farföräldrar|morföräldrar|svärföräldrar|föräldrar|far|fader|pappa|mor|moder|mamma|farfar|morfar|farmor|mormor|gammelfarfar|gammelmorfar|gammelfarmor|gammelmormor'
    . '|halvsyskon|syskonbarn|syskon|halvbröder|halvbror|halvsystrar|halvsyster|bröder|bror|systrar|syster|farbröder|farbror|morbröder|morbror|fastrar|faster|mostrar|moster|onklar|onkel|tanter'
    . '|brorsöner|brorson|systersöner|systerson|brorsdöttrar|brorsdotter|systerdöttrar|systerdotter|kusiner|kusin|sysslingar|syssling|tremänningar|bryllingar'
    . '|makar|make|maka|man|hustrur|hustru|fruar|fru|partner|sambo|svärfar|svärmor|svågrar|svåger|svägerskor|svägerska|svärsöner|svärson|svärdöttrar|svärdotter|mågar|måg|styvfar|styvmor|styvbarn'
    . '|gudföräldrar|gudfar|gudfader|gudmor|gudmoder|gudbarn|faddrar|fadder|arvingar|arvinge|ättlingar|efterkommande|avkomlingar|avkomma|anfäder|förfäder|förfader|anfader|anor|ana|släktingar|släkt|familj'
    . '|födelsedatum|födelsedag|födelseort|födelseår|födelse|dödsdatum|dödsdag|dödsort|dödsår|död|vigsel|bröllop|giftermål|vigseldatum|bröllopsdatum|äktenskap|dop|begravning|ålder|yrken|yrke';

return [
    'name' => 'suédois',
    'near' => ['da', 'nb'],
    'markers' => 'vem vilka vilken vilket hur nar och jag inte fran fodd fodda foddes gifte gifta mellan nagon nagra varfor finns skulle upplevde upplevt stupade stupat forsta varldskriget vanligaste vanligast langst yngst aldst'
        . ' manga lever slakt slakten slakttrad slakttradet databasen fornamn fornamnen efternamn talet genomsnitt minst hogst sig jobbade arbetade heter hette aldrig fler beratta'
        . ' medelalder medelaldern medellivslangd kusin kusiner kusinerna syssling sysslingar tremanningar bryllingar syskon syskonen syskonbarn halvsyskon mostrar fastrar morbroder farbroder farbror morbror moster farfar morfar farmor mormor farforaldrar morforaldrar gudforaldrar faddrar'
        . ' pappas mammas ogift ogifta barnlosa omgifta dodsar fodelsear stupad handlingar saknar saknas doptes begravdes namnet namnen vet gick miste barnen foraldrar foraldrarna broderna systrarna anfader anfaderna forfader forfaderna svarforaldrar genomsnittlig genomsnittliga genomsnittligt genomsnittet omojliga orimliga motstridiga utanfor frankrike',

    // « Jean Durands son » : « son » (fils) est aussi un mot français ; « Alla Durand i Lille » : « alla » (tous) est aussi un mot italien
    'detect' => ['/^\s*var\s+(?:bodde|bor|dog|ligger|kommer|kom)(?![\p{L}])/iu' => 1, '/(?<![\p{L}])är(?![\p{L}])/iu' => 1, '/(?<![\p{L}])min\s+\p{L}+s\s+man(?![\p{L}])/iu' => 1, '/(?<![\p{L}])(?:min|mitt|mina)\s+(?:\p{L}{0,12})(?:far|mor|bror|syster|moster|faster|son|dotter|kusin|fru|hustru|make|maka|föräldrar|syskon|bröder|systrar|barn|söner|döttrar|kusiner)s\s+\p{L}/iu' => 2, '/(?<![\p{L}])\p{Lu}[\p{L}-]*s\s+son\s*[?.!]?\s*$/u' => 2, '/(?<![\p{L}])[Aa]lla\s+(?:\p{Lu}[\p{L}\'-]*\s+){1,3}(?:i|från|på|som|födda)(?![\p{L}])/u' => 2, '/(?<![\p{L}])(?:omöjliga|orimliga|motstridiga)\s+datum(?![\p{L}])/iu' => 1],

    /* ═════ les tournures, des plus précises aux plus courtes ═════ */
    'rules' => static function (string $Y, string $N, string $months): array {
        $A = '(?:an(?:a|an|or|orna|fader|fadern|faderna|moder|modern|modrar)|(?:for|stam)(?:fader|fadern|faderna|moder|modern|modrar|modrarna))'; // ana, anfäder, förfäder…
        $M = '(?:medelalder|medelaldern|genomsnittsalder|genomsnittsaldern|genomsnittliga? aldern?)'; // âge moyen
        $T = '(?:slakt|slakten|slakttrad|slakttradet|trad|tradet|databas|databasen|basen|register|registret)';
        $X = '(\x{E000}.(?: \x{E000}.){0,4})'; // un nom de la base
        $year = '(1\d{3}|20\d{2})'; // une année écrite seule
        $L = '(?= (?:i|pa|fran|vid) \x{E000})'; // « … i Lille »
        $R = [
            // un âge ou une date déjà lus juste après (« blev över 90 år »)
            ['(?:som )?(?:blev|levde|uppnadde|nadde|(?:har )?blivit|levt)(?: (?:till|i))?(?=\s+\x{E001})', 'mort'],
            ['(?:som )?(?:var|ar)\s+(\x{E001}.)\s+(?:nar (?:han|hon|de) (?:gifte sig|vigdes)|vid (?:vigseln|giftermalet|brollopet))', 'marié $1'], ['(?:som )?(?:var|ar)\s+(\x{E001}.)\s+(?:nar (?:han|hon|de) (?:dog|avled)|vid (?:sin )?dod(?:en)?)', 'mort $1'],
            ['(?:som )?(?:dog|avled|dott) (?:innan|fore) (?:han|hon|de) (?:fyllde|blev|var) ' . $N . '(?: ar)?', 'mort avant $1 ans'], ['(?:som )?gifte sig (?:innan|fore) (?:han|hon|de) (?:fyllde|blev|var) ' . $N . '(?: ar)?', 'marié avant $1 ans'],
            ['(?:som )?(?:blev|har blivit) (?:over )?100 ar(?: gam(?:mal|la))?|hundraaring(?:ar)?', 'centenaires'],
            ['(?:(?:i|under) )?ar (1[0-4]|[1-9])(?! ar(?![\p{L}]))', "en l'an $1"], // « år III » : le calendrier républicain (« prepare » a mis le chiffre)
            // « le même jour que moi », le lien
            ['(?:(?:vem|vilka) )?(?:(?:ar|blev|foddes|fyller|har) )?(?:(?:fodda?|ar) )?(?:pa )?(?:exakt )?samma (?:dag|fodelsedag|datum)(?: och manad)? som (?:jag|mig|min)(?: ar)?(?: fodda?)?|(?:(?:vem|vilka) )?delar (?:min )?fodelsedag(?: med mig)?', 'qui est né le même jour que moi'],
            ['(?:(?:hur|pa vilket satt) )?(?:ar|blev) (?:jag|vi) (?:slakt|beslaktade?|slakting|relaterade?) (?:med|till)', 'mon lien avec'],
            ['(?:(?:hur|pa vilket satt) )?(?:ar|var) (.{1,80}?) (?:slakt|beslaktade?|relaterade?) (?:med|till) (?:mig|oss)|(?:vem|vad) (?:ar|var) (.{1,80}?) (?:for|till) mig', 'mon lien avec $1'],
            ['(?:(?:vad|vilket|vilken) ar )?(?:min|mitt|mina) (?:slaktskap|slaktband|slaktskapsband|relation|forbindelse|koppling|band)(?:en|et)? (?:med|till)', 'mon lien avec'],
            ['(?:(?:hur|pa vilket satt) )?(?:ar|var) (.{1,80}?) och (.{1,80}?) (?:slakt|beslaktade|relaterade)(?: med varandra)?', 'quel est le lien entre $1 et $2'],
            ['(?:(?:hur|pa vilket satt) )?(?:ar|var) (.{1,80}?) (?:slakt|beslaktad|relaterad) (?:med|till)', 'quel est le lien entre $1 et'],
            ['(?:(?:vad|vilket|vilken) ar )?(?:slaktskapet|slaktskap|slaktbandet|relationen|forbindelsen|kopplingen|sambandet) mellan (.{1,80}?) och', 'quel est le lien entre $1 et'],
            ['samma dag', 'le même jour'],
            // « Berätta om… », « Vad heter… », « Kan du visa… », « i min släkt »
            ['(?:beratta|sag)(?: for mig| lite| mer)? (?:om|nagot om|allt om)|vad vet (?:du|man|vi|jag) om', 'parle-moi de'],
            ['(?:vad|vilka|vilket) (?:heter|hette|kallas|kallades|(?:ar|var) namnen? pa)', 'quels sont'], ['(?:kan|skulle|vill) du (?:kunna )?(?:visa|lista|saga|hitta|ge)(?: for)?(?: mig| oss)?(?: en lista (?:pa|over))?|(?:visa|lista|ge|sag|hitta)(?: mig| oss)(?: en lista (?:pa|over))?|vet du|jag (?:vill|skulle vilja) (?:veta|se)|(?:en )?lista (?:pa|over)', ''],
            ['(?:i|fran|ur|inom) (?:(?:min|mitt|mina|hela|den har|det har) )?' . $T, ''],
            // les moyennes (avant « vid döden », « gifte sig »)
            ['(?:(?:i|vid) vilken alder|hur gam(?:mal|la)) (?:gifte (?:man|folk|de) sig|blev (?:man|folk|de) gift[a]?|var (?:man|folk|de),? nar (?:man|de) (?:gifte sig|blev gift[a]?))|nar gifte (?:man|folk) sig', 'âge moyen au mariage'], ['(?:i|vid) vilken alder dog (?:man|folk|de)|hur lange levde (?:man|folk)', 'âge moyen au décès'],
            [$M . ' (?:vid|nar) (?:(?:fodelsen av )?(?:det |sitt )?forsta barnet|(?:det )?forsta barnets fodelse|(?:de|han|hon|man) fick (?:sitt )?forsta barnet)|' . $M . ' for forstagangsforaldrar', 'âge moyen au premier enfant'],
            [$M . ' (?:vid|for|nar) (?:det )?(?:forsta )?(?:vigseln?|giftermalet|giftermal|brollopet|brollop|aktenskapet|aktenskap|(?:de|man|folk) gifte sig)|(?:genomsnittliga? )?giftasaldern?', 'âge moyen au mariage'],
            [$M . ' (?:vid|for) (?:sin )?(?:doden|dod|dodsfallet|dodsfall|bortgangen|bortgang|franfallet)|medellivslangden?|(?:genomsnittliga? )?(?:livslangden?|dodsaldern?)|hur gamla blev (?:man|folk|de)(?: i (?:genomsnitt|snitt|medeltal))?', 'âge moyen au décès'],
            [$M, 'âge moyen'], ['medianaldern?', 'âge médian'], ['i (?:genomsnitt|medeltal|snitt|medel)|genomsnittligt', 'en moyenne'], ['genomsnittliga?|genomsnittet', 'moyen'],
            // les records
            ['(?:som )?(?:har |hade )?(?:levde|levt|levat|blev|blivit) (?:allra )?(?:langst|aldst)|(?:det )?langsta livet|hogst alder', 'a vécu le plus longtemps'],
            ['(?:som )?(?:dog|avled|har dott) (?:allra )?(?:som )?yngst|yngst (?:nar (?:han|hon|de) dog|vid (?:sin )?dod)', 'mort le plus jeune'],
            ['(?:som )?(?:gifte sig|ar gift|blev gift|gift) (?:allra )?(?:som )?(?:yngst|tidigast)|yngst (?:nar (?:han|hon|de) gifte sig|vid (?:sin |sitt |sina )?(?:vigseln?|giftermal(?:et)?|brollop(?:et)?)|gift)', "s'est marié le plus jeune"],
            ['(?:som )?(?:gifte sig|ar gift|blev gift|gift) (?:allra )?(?:som )?(?:aldst|senast)|aldst (?:nar (?:han|hon|de) gifte sig|vid (?:sin |sitt |sina )?(?:vigseln?|giftermal(?:et)?|brollop(?:et)?)|gift)', "s'est marié le plus tard"],
            ['(?:den )?storsta? (?:alders)?skillnaden?(?: i alder)?(?: mellan (?:tva )?(?:makarna|makar|akta makar|man och hustru))?', "plus grand écart d'âge entre époux"],
            ['var (?:foddes|ar|har) (?:det )?(?:de )?(?:allra )?(?:flest|mest)(?: (?:personer|manniskor|barn|anfader))?(?: fodda| fotts)?|vanligaste fodelse(?:orten|orterna|platsen|platserna)', 'lieux de naissance les plus fréquents'],
            ['var (?:dog|avled) (?:det )?(?:de )?(?:allra )?(?:flest|mest)(?: (?:personer|manniskor|anfader))?|vanligaste dods(?:orten|orterna|platsen|platserna)', 'lieux de décès les plus fréquents'],
            ['foddes (?:det )?(?:man )?(?:de )?(?:allra )?(?:flest|mest|oftast)(?: barn| personer| manniskor)?|flest (?:fodslar|fodda|fodelser)', 'né le plus'],
            ['dog (?:det )?(?:man |folk )?(?:de )?(?:allra )?(?:flest|mest|oftast)(?: personer| manniskor)?|flest dodsfall', 'mort le plus'],
            ['gifte (?:man|folk|de flesta|de) sig (?:allra )?(?:mest|oftast|flest)|gifte sig (?:allra )?(?:flest|mest|oftast)|(?:flest|de flesta) (?:vigslarna|vigslar|brollopen|brollop|giftermalen|giftermal)', 'marié le plus'],
            ['(?:de )?flest(?:a)? barn(?:en)?|(?:den )?storsta (?:familjen|barnaskaran|syskonskaran)|(?:de )?storsta familjerna|storst familj', "le plus d'enfants"],
            ['(?:(?:vem|vilken|vilka|vad) (?:ar|var) )?(?:(?:den|de|min|mina|var) )?(?:allra )?(?:aldsta|tidigaste|avlagsnaste) (?:kanda )?' . $A, "quel est l'ancêtre le plus ancien"],
            ['(?:(?:den|de) )?(?:allra )?aldsta (?:person(?:en|er|erna)?|manniskan?|slakting(?:en|ar|arna)?)|(?:den |allra )?aldst(?! i )', 'le plus vieux'],
            ['(?:de |den |det )?(?:allra )?(?:vanligaste|vanligast|popularaste|popularast|mest (?:vanliga|forekommande|anvanda|populara)|oftast forekommande)', 'les plus fréquents'],
            // l'âge d'une personne
            ['hur gam(?:mal|la) (?:skulle|ar)', 'quel âge aurait'], ['hur gam(?:mal|la) (?:var|blev|hann)|(?:vid|i) vilken alder|vilken alder (?:hade|nadde|uppnadde|var|blev)|alder(?:n)? av', 'quel âge avait'], ['hur (?:lange|manga ar) (?:levde|blev)', 'combien de temps a vécu'],
            ['(?:nar|da) (?:han|hon|de) (?:gifte sig|vigdes|blev gift|gifter sig)|vid (?:sitt |sin |sina |deras |hans |hennes )?(?:forsta )?(?:giftermalet|giftermal|brollopet|brollop|vigseln|vigsel|aktenskapet)', 'à son mariage'],
            ['(?:nar|da) (?:han|hon|de) (?:dog|avled|gick bort)|vid (?:sin |deras |hans |hennes )?(?:doden|dod|bortgang|dodsfallet|dodsfall|franfalle)', 'à sa mort'],
            // les comptes
            ['hur manga (?:personer|manniskor|individer)(?: (?:finns(?: det)?|ar det|har jag)(?! \x{E000}))?', 'combien de personnes'],
            ['hur manga(?= (?:ar|var|blev|foddes|dog|avled|gifte|doptes|begravdes|bodde|levde|som|i|pa|fore|efter|mellan|av)(?![\p{L}\p{N}]))', 'combien de personnes'],
            ['hur manga|antalet|antal', 'combien de'],
            // les guerres, la Révolution, l'épidémie
            ['(?:har |hade )?(?:upplev(?:de|t|er)|genomlev(?:de|t)|(?:var|varit) med om|deltog i|slogs i|stred i|kampade i|var med i)', 'a connu'],
            // « dog i första världskriget » : « en la Grande Guerre » ne veut rien dire en français ; « 1914-1918 » seul reste une période (« född 1914-1918 »)
            ['(?:levde|var i livet|fanns i livet) (?:under |mellan |i |aren )?1914(?: ?[-–] ?| och )(?:19)?18', 'vivants pendant la grande guerre'], ['(?:levde|var i livet|fanns i livet) (?:under |mellan |i |aren )?1939(?: ?[-–] ?| och )(?:19)?45', 'vivants pendant la seconde guerre mondiale'],
            ['(?:i|under|pa) (?:det )?(?:forsta varldskriget|stora kriget)', 'pendant la grande guerre'], ['(?:i|under|pa) (?:det )?andra varldskriget', 'pendant la seconde guerre mondiale'],
            ['(?:i|under|pa) (?:(?:det )?(?:fransk-tyska|fransk-preussiska|tysk-franska) kriget|kriget (?:i )?1870(?:-1871|-71)?)', 'pendant la guerre de 1870'],
            ['(?:det )?(?:forsta varldskriget|stora kriget)', 'la grande guerre'], ['(?:det )?andra varldskriget', 'la seconde guerre mondiale'],
            ['(?:det )?(?:fransk-tyska|fransk-preussiska|tysk-franska) kriget|kriget (?:i )?1870(?:-1871|-71)?', 'la guerre de 1870'], ['algerietkriget|(?:det )?algeriska (?:kriget|frihetskriget)', "la guerre d'algérie"],
            ['(?:den )?franska revolutionen|revolutionen', 'la révolution française'], ['(?:det )?forsta kejsardomet|napoleonkrigen|napoleontiden|napoleons tid', 'le premier empire'],
            ['pariskommunen', 'la commune de paris'], ['spanska sjukan', 'la grippe espagnole'], ['(?:la )?belle epoque', 'la belle époque'],
            ['(?:som )?(?:stupade|stupat|stupad|dog|dott|foll) for \x{E000}.', 'mort pour la France'],
            ['(?:som )?(?:har |blev )?(?:stupade|stupat|stupad|(?:dog|dott|foll|omkom|dodades|dodats) i (?:ett |nagot )?krig(?:et|en)?)(?: i (?:krig|kriget|strid|falt))?', 'mort à la guerre'],
            ['(?:dog|dott|avled) under', 'mort pendant'], ['under(?=\s+(?:de[nt]? )?\x{E001})|under(?= (?:de[nt]|kriget|revolutionen))', 'pendant'],
            // ce qui manque
            ['(?:som )?(?:(?:ar|var|blev) )?(?:fodda?|foddes) utanfor(?= \x{E000})', 'pas né à'], ['(?:som )?(?:dog|dott|doda?|avled) utanfor(?= \x{E000})', 'pas mort à'], ['(?:som )?(?:(?:ar|var|blev) )?(?:gifte sig|gifta?|vigda?|vigdes) utanfor(?= \x{E000})', 'pas marié à'], // « födda utanför Frankrike »
            // « som inte är födda i Lille », « dog inte i Verdun » : la négation devant le participe, comme en français
            ['(?:som )?(?:(?:inte|ej) (?:(?:ar|var|blev) )?(?:fodda?|foddes)|(?:ar|var|blev) (?:inte|ej) fodda?|foddes (?:inte|ej))' . $L, 'pas né'], ['(?:som )?(?:(?:inte|ej) (?:(?:ar|har) )?(?:dog|dott|doda?|avled|avlidna?|avlidit)|(?:ar|har) (?:inte|ej) (?:dott|doda?|avlidna?|avlidit)|(?:dog|avled) (?:inte|ej))' . $L, 'pas mort'],
            ['(?:som )?(?:(?:inte|ej) (?:gifte sig|vigdes|(?:(?:ar|var|blev) )?(?:gifta?|vigda?))|(?:ar|var|blev) (?:inte|ej) (?:gifta?|vigda?)|(?:gifte sig|vigdes) (?:inte|ej))' . $L, 'pas marié'],
            ['(?:som )?(?:(?:inte|ej) (?:(?:ar|blev) )?(?:dopta?|doptes)|(?:ar|blev) (?:inte|ej) dopta?|doptes (?:inte|ej))' . $L, 'pas baptisé'], ['(?:som )?(?:(?:ar|har) (?:inte|ej) (?:dott|doda?|avlidna?|avlidit)|(?:inte|ej) (?:ar |har )?(?:dott|doda?|avlidna?|avlidit))', 'vivants'],
            ['(?:(?:som|vilka) )?(?:inte|ej) (?:ar|var|raknas som|tillhor) (?:nagra |mina |vara |direkta )?' . $A . '|(?:som|vilka) (?:ar|var) (?:inte|ej) (?:mina )?' . $A . '|icke-' . $A, 'qui ne sont pas des ancêtres'],
            ['(?:utan|saknar|med okant) (?:kant |nagot |ett )?(?:dodsdatum|dodsdag|dodsar)|(?:dodsdatum|dodsdatumet) (?:saknas|ar okant)', 'sans date de décès'],
            ['(?:utan|saknar|med okant) (?:kant |nagot |ett )?(?:fodelsedatum|fodelsedag|fodelsear)|(?:fodelsedatum|fodelsedatumet) (?:saknas|ar okant)', 'sans date de naissance'],
            ['(?:utan|saknar|med okant) (?:kant |nagot |ett )?(?:vigseldatum|vigseldag|vigselar|brollopsdatum|giftermalsdatum)|vigseldatum saknas', 'sans date de mariage'],
            ['(?:utan (?:kanda )?|saknar (?:kanda )?|med okanda )foraldrar', 'sans parents connus'], ['(?:utan|saknar) (?:nagon |nagra )?(?:kallhanvisning|kallor|kalla)', 'sans source'],
            ['(?:utan|saknar) (?:kant |angivet |nagot )?(?:yrke|sysselsattning|titel)', 'sans profession'],
            ['(?:som )?(?:utan|fick inga|har inga|hade inga|fick aldrig(?: nagra)?|inte (?:fick|har|hade)(?: nagra)?|(?:fick|har|hade) inte (?:nagra )?) ?barn|barnlosa?', 'sans enfant'],
            ['(?:som )?(?:aldrig (?:har varit |varit |var |blev )?(?:gifta?|gifte sig)|gifte sig (?:aldrig|inte|ej)|(?:har|var) aldrig (?:varit )?gifta?|inte (?:ar |var )?gifta?)|ogifta?|ungkarlar|ungkarl', 'jamais mariés'],
            ['omgifta?|gifte om sig|gifte sig (?:igen|pa nytt|(?:2|tva|flera) ganger)|gifta? (?:2|tva|flera) ganger', 'remariés'],
            ['(?:som )?(?:fortfarande|annu) (?:lever|levande|i livet)|(?:som )?lever (?:fortfarande|annu|an|kvar|idag|i dag)?|(?:nu)?levande|(?:som )?(?:ar )?(?:i livet|vid liv)', 'vivants'],
            ['(?:dog|avled|dott|dod|doda) (?:fore|innan) (?:(?:sin |sin egen |sina )?fodelsen?|(?:han|hon|de) (?:foddes|(?:var|blev) fodda?))', 'mort avant sa naissance'], ['(?:gifte sig|gifta?|vigda?|vigdes) (?:fore|innan) (?:(?:sin |sina )?fodelsen?|(?:han|hon|de) (?:foddes|(?:var|blev) fodda?))', 'mariés avant leur naissance'], ['(?:finns det |vilka )?(?:nagra )?(?:omojliga|orimliga|motstridiga|motsagelsefulla|felaktiga|konstiga) datum(?:en)?|(?:vilka )?datum(?:en)? (?:som )?ar (?:omojliga|orimliga|motstridiga|motsagelsefulla|felaktiga|konstiga)|(?:finns det |ar det )?(?:nagra )?fel i datum(?:en)?', 'dates incohérentes'],
            // les années (« Vem var 20 år 1914? », « på 1850-talet », « runt 1850 », « 1850 »)
            ['(?:(?:vem|vilka) )?(?:som )?(?:var|fyllde|blev|ar) ' . $N . ' ar(?: gam(?:mal|la))?(?: (?:ar|i|under))? ' . $Y, 'qui avait $1 ans en $2'],
            ['(?:(?:vem|vilka) )?(?:som )?(?:var|fyllde) (?:ar )?' . $Y . ' ' . $N . ' ar(?: gam(?:mal|la))?', 'qui avait $2 ans en $1'],
            ['(?:som )?(?:blev|har blivit|dog(?: som)?) ' . $N . ' ar(?: gam(?:mal|la))?', 'mort à $1 ans'],
            ['(?:(?:i|pa|under) )?(?:det )?(\d{3})0-?tal(?:ets?|let)', 'dans les années $10'],
            ['(?:(?:pa|under|i) )?([2-9])0-?talets?', 'dans les années 19$10'],
            ['(?:omkring|runt|kring|cirka|ca\.?|c:a|ungefar|circa|sekelskiftet)(?: (?:ar|aret))? ' . $Y, 'vers $1'],
            ['(?:mellan|fran) (?:(?:ar|aren) )?' . $Y . ' och ' . $Y . '|(?:under |i )?aren ' . $Y . ' ?(?:-|–|till) ?' . $Y, 'entre $1 et $2'], ['(?:fran (?:ar )?)?' . $Y . ' (?:fram )?till ' . $Y . '|' . $Y . ' ?[-–] ?' . $Y, 'de $1 à $2'],
            ['(?:fore|innan|fram till|till och med|till)(?: (?:ar|aret))? ' . $Y, 'avant $1'], ['efter(?: (?:ar|aret))? ' . $Y, 'après $1'], ['(?:sedan|sen|fran och med|fran)(?: (?:ar|aret))? ' . $Y, 'depuis $1'],
            ['(?:(?:i|under) )?(?:ar|aret) ' . $Y . '|(?:i|under) ' . $year, 'en $1'], ['(?<!mars )(?<![\d.] )(?<![\/.-])' . $year, 'en $1'],
            ['(?:i |pa )?(?:vilken|vilka) (?:manad|manader)', 'en quel mois'], ['(?:i |under )?vilket ar', 'en quelle année'], ['(?:pa |under )?vilken arstid', 'en quelle saison'],
            ['i ?dag|numera|just nu', 'aujourd’hui'], ['(\d{1,3}) ar(?: gam(?:mal|la))?', '$1 ans'], ['per ar', 'par année'],
            // les quantités
            ['(?:atminstone|minst) (?:ett|en)', 'au moins 1'], ['(?:fler|mer) an (?:ett|en)', 'plus de 1'], ['(?:atminstone|minst)', 'au moins'], ['(?:fler|flera|mer|over)(?: an)?(?= \d)', 'plus de'], ['(?:farre|mindre|under)(?: an)?(?= \d)', 'moins de'], ['hogst|som mest|maximalt', 'au plus'],
            ['(?:bara|endast|exakt|ett) (?:ett|1) (?:enda )?barn|ett enda barn', 'exactement 1 enfant'], ['exakt|precis', 'exactement'],
            ['(?:som (?:har|hade|fick)|med) barn', 'ayant eu des enfants'], ['(?:hade|fick|har) ' . $X . ' (?:nagra )?barn', "\$1 a-t-il eu des enfants"],
            // les outils
            ['(?:vilka|vad) (?:handlingar|dokument|akter|uppgifter|kallor)? ?(?:saknar jag|saknas(?: mig)?|fattas(?: mig)?)|(?:handlingar|dokument|akter) som saknas|saknade (?:handlingar|dokument|akter)', 'quels actes me manquent'],
            ['var (?:ska|skall|kan|bor) (?:jag|man) (?:leta|soka|hitta)(?: efter)?|var hittar jag', 'où chercher'],
            // la personne elle-même : son conjoint, son métier, « Vem var… », « Petrus Mazauds födelseort »
            ['(?:vem|vilka) (?:ar|var|blev) ' . $X . ' gift med|vem gifte (?:sig )?' . $X . ' sig med|vem gifte sig ' . $X . ' med|gift(?:e sig|a)? med(?= \x{E000})', 'les conjoints de $1$2$3'],
            ['vad (?:jobbade|arbetade|sysslade|livnarde) (.{1,80}?) (?:med|som|sig pa|sig av)', 'quel métier avait $1'], ['vad (?:hade|har) (.{1,80}?) for (?:yrke|jobb|arbete)|vad (?:var|ar) (.{1,80}?) (?:till yrket|av yrke)|vad gjorde (.{1,80}?) (?:for att forsorja sig|som jobb)', 'quel métier avait $1'], ['yrken?t? av', 'quel métier avait'],
            ['(?:har |hade )?(?:jobbade|arbetade|jobbat|arbetat|jobbar|arbetar|var verksam|verksam|livnarde sig) som', 'était'],
            ['fodelse(?:ort|orten|plats|platsen) av', 'où est né'], ['dods(?:ort|orten|plats|platsen) av', 'où est mort'], ['fodelsear(?:et)? av', 'quand est né'], ['dodsar(?:et)? av', 'quand est mort'], ['(?:vigsel|vigseln|brollop|brollopet|giftermal|giftermalet|brollopsar|vigselar) av', 'date de mariage de'],
            ['vem (?:ar|var)(?= \x{E000})|(?:familj|familjen|slakt|slakten|slaktingar) av', 'parle-moi de'],
            ['(?:slakttrad|slakttradet|stamtavla|antavla) av', 'ancêtres de'],
            ['per (?:akta )?par|per aktenskap|for varje par', 'par couple'], ['per (?:familj|hushall)', 'par famille'],
            ['har jag', 'ai-je'], ['jag har', "j'ai"],
            // les noms
            ['(?:med|vid|har) (?:efternamnet|slaktnamnet|efternamn)|(?:som )?har efternamnet|(?:som )?heter(?= \x{E000}.? i efternamn)', 'nom de famille'], ['i efternamn', ''], ['(?:alla|samtliga|vilka|nagra)(?= \x{E000})', 'les'],
            ['(?:som )?(?:heter|hette|hetat|kallas|kallades)(?: i fornamn)?|(?:med|vid|har|hade) (?:fornamnet|fornamn|namnet|namn)|(?:som )?har (?:fornamnet|namnet)|vid namn|kallade?', 'prénommés'],
            ['fornamn(?:en|et)?|dopnamn(?:en|et)?|tilltalsnamn(?:en|et)?', 'prénoms'], ['(?:efter|slakt|familje|till)?namn(?:en|et)?', 'noms'],
            // « min mor », « min farfar » (un seul), puis la parenté
            ['min (?:mor|moder|mamma)', 'ma mère'], ['min (?:far|fader|pappa)', 'mon père'], ['min farfar', 'mon grand-père paternel'], ['min morfar', 'mon grand-père maternel'], ['min farmor', 'ma grand-mère paternelle'], ['min mormor', 'ma grand-mère maternelle'],
            ['min (?:bror|broder)', 'mon frère'], ['min syster', 'ma sœur'], ['min son', 'mon fils'], ['min dotter', 'ma fille'], ['min (?:man|make)', 'mon mari'], ['min (?:fru|hustru|maka)', 'ma femme'], ['min gudfar', 'mon parrain'], ['min gudmor', 'ma marraine'],
            ['(?:mor|far)- och (?:far|mor)foraldrar(?:na)?|(?:farmor|farfar|mormor|morfar) och (?:farmor|farfar) och (?:farmor|farfar|mormor|morfar) och (?:mormor|morfar)', 'grands-parents'],
            ['farforaldrar(?:na)?|farmor och farfar|farfar och farmor', 'grands-parents paternels'], ['morforaldrar(?:na)?|mormor och morfar|morfar och mormor', 'grands-parents maternels'],
            ['farfar och morfar|morfar och farfar', 'grands-pères'], ['farmor och mormor|mormor och farmor', 'grands-mères'],
            ['farfar|farfadern|farfader|farfaderna', 'grands-pères paternels'], ['morfar|morfadern|morfader|morfaderna', 'grands-pères maternels'],
            ['farmor|farmodern|farmodrar', 'grands-mères paternelles'], ['mormor|mormodern|mormodrar', 'grands-mères maternelles'],
            ['(?:farbroder|farbror|onklar|onkel)(?:na)?(?:,| och) (?:morbroder|morbror|fastrar|faster|mostrar|tanter)(?:na)?(?:,| och) (?:fastrar|mostrar|tanter)(?:na)?(?: och (?:mostrar|fastrar)(?:na)?)?|(?:onklar|onkel) och (?:tanter|tant)|(?:tanter|tant) och (?:onklar|onkel)', 'oncles et tantes'],
            ['(?:farbroder|farbror)(?:na)? (?:och|eller) (?:morbroder|morbror)(?:na)?|(?:morbroder|morbror)(?:na)? (?:och|eller) (?:farbroder|farbror)(?:na)?', 'oncles'],
            ['(?:fastrar|faster)(?:na)? (?:och|eller) (?:mostrar|moster)(?:na)?|(?:mostrar|moster)(?:na)? (?:och|eller) (?:fastrar|faster)(?:na)?', 'tantes'],
            ['farbror|farbroder(?:na)?|farbrodern|farbrorn', 'oncles paternels'], ['morbror|morbroder(?:na)?|morbrodern|morbrorn', 'oncles maternels'],
            ['faster|fastern|fastrar(?:na)?', 'tantes paternelles'], ['moster|mostern|mostrar(?:na)?', 'tantes maternelles'], ['onkeln?', 'oncles'], ['tant(?:en)?', 'tantes'],
            ['(?:bror|broder|syster)s(?:barn|barnen)|syskonbarn(?:en)?|brorsoner och brorsdottrar|systersoner och systerdottrar', 'neveux et nièces'],
            ['(?:broder|bror)(?:na)? (?:och|eller) (?:systrar|syster)(?:na)?|(?:systrar|syster)(?:na)? (?:och|eller) (?:broder|bror)(?:na)?|syskon(?:en)?', 'frères et sœurs'],
            ['halvbroder(?:na)? och halvsystrar(?:na)?|halvsystrar(?:na)? och halvbroder(?:na)?|halvsyskon(?:en)?', 'demi-frères et demi-sœurs'],
            ['kusinbarn|kusiners barn', 'petits-cousins'], ['kusin(?:en|er|erna)?', 'cousins germains'],
            ['syssling(?:en|ar|arna)?|tremanning(?:en|ar|arna)?|smakusiner', 'cousins issus de germains'], ['brylling(?:en|ar|arna)?|fyrmanning(?:en|ar|arna)?', "cousins issus d'issus de germains"],
            ['gudforaldrar(?:na)?|fadd(?:er|ern|rar|rarna)|gudfar och gudmor|gudmor och gudfar', 'parrains et marraines'], ['svagrar(?:na)? och svagerskor(?:na)?|svagerskor(?:na)? och svagrar(?:na)?', 'beaux-frères et belles-sœurs'],
            ['(?:akta )?man(?:nen)?(?= (?:av|till)(?![\p{L}]))|akta man(?:nen)?|akta maken?', 'mari'],
            // les petits mots qui ont deux sens
            ['var(?= (?:ar|blev|foddes|dog|avled|doptes|begravdes|jordfastes|gifte|vigdes|bodde|levde|bor|ligger|vilar|finns|kommer|kom|har|jobbade|arbetade|och nar|nagonstans)(?![\p{L}]))', 'où'], ['varifran', "d'où"], ['(?:kommer|kom|harstammar|harstammade)(?: ursprungligen)? (?:ifran|fran)', 'né à'],
            ['(?:fyller|fyllde) ar|(?:har|hade) fodelsedag', 'né'], ['man(?:nen|nens)?', 'hommes'], ['samtliga|varje', 'tous'], ['men', 'mais'], ['for', 'pour'], ['personens?|en person', 'personne'], ['datum', 'date'], ['par', 'couples'], ['paren', 'couples'], ['under', 'pendant'], ['dag(?:en)?', 'jour'], ['ort', 'lieu'],
        ];
        // « 1700-talet », « på sjuttonhundratalet » : le XVIIIe siècle (avant les décennies)
        $S = [10 => '', 11 => 'elva', 12 => 'tolv', 13 => 'tretton', 14 => 'fjorton', 15 => 'femton', 16 => 'sexton', 17 => 'sjutton', 18 => 'arton', 19 => 'nitton', 20 => 'tjugo'];
        $cent = [];
        foreach ($S as $n => $w) { $cent[] = ['(?:(?:pa|under|i) )?(?:det )?(?:' . $n . '00-?tal(?:ets?|let)?' . ($w !== '' ? '|' . $w . 'hundratalets?' : '') . ')', 'au ' . ($n + 1) . 'e siècle']; }
        return [...$cent, ...$R];
    },
    'century' => static fn(string $rom, string $ord): array => ['(?:(?:pa|under|i) )?(?:det )?(?:(\d{1,2})(?::?e|\.)?' . $ord . ') (?:arhundradet|arhundrade|seklet|sekel)'],
    'century_label' => '{c}-talet',
    'century_ord' => '{c}-talet',

    /* ═════ les mots seuls ═════ */
    'words' => [
        '' => 'den det de dem en ett som sig vara varit blivit visa visar lista listan finns finnas ju nog ocksa bara nagon nagot nagra skulle ligger vilar du kan', 'qui' => 'vem vems', 'quels' => 'vilka vilken vilket vad', 'quand' => 'nar', 'comment' => 'hur', 'pourquoi' => 'varfor',
        'est' => 'ar', 'était' => 'var blev', 'a' => 'har fick fatt', 'avait' => 'hade', 'de' => 'av till fran', 'et' => 'och samt', 'ou' => 'eller', 'avec' => 'med', 'sans' => 'utan', 'pas' => 'inte ej icke', 'jamais' => 'aldrig', 'aucun' => 'ingen inget inga', 'sauf' => 'utom forutom',
        'avant' => 'fore innan', 'après' => 'efter', 'entre' => 'mellan', 'vers' => 'omkring runt kring cirka ungefar', 'depuis' => 'sedan', '⟨IN⟩' => 'i pa vid inom', 'par' => 'per genom', 'chez' => 'bland hos',
        'mes' => 'min mitt mina', 'moi' => 'mig', 'je' => 'jag', 'leurs' => 'hans hennes deras sin sitt sina',
        'tous' => 'alla', 'femmes' => 'kvinnor kvinnorna kvinnors kvinnornas kvinna kvinnan kvinnlig kvinnliga flickor flickorna flicka damer', 'hommes' => 'manlig manliga pojkar pojkarna pojke herrar', 'personnes' => 'personer personerna manniskor manniskorna folk individer',
        'ancêtres' => 'ana anan anor anorna anfader anfadern anfaderna anmoder anmodern anmodrar forfader forfadern forfaderna formoder formodrar stamfader', 'descendants' => 'attling attlingar attlingarna efterkommande avkomlingar avkomling avkomma', 'morts' => 'doda dodas avlidna',
        'né' => 'fodd fodda fott foddes fods', 'baptisé' => 'dopt dopta doptes', 'marié' => 'gift gifta gifte vigd vigda vigdes', 'mort' => 'dog dott dod avled avliden avlidit omkom', 'inhumé' => 'begravd begravda begravdes jordfast jordfasta jordfastes jordad', 'vivaient' => 'levde levt', 'habitaient' => 'bodde bor bott', 'connu' => 'kande',
        'mariage' => 'vigsel vigseln vigslar brollop brollopet giftermal giftermalet aktenskap aktenskapet', 'naissance' => 'fodelse fodelsen fodslar fodelser fodelsedag', 'décès' => 'dodsfall dodsfallet doden', 'baptême' => 'dop dopet', 'inhumation' => 'begravning begravningen begravningar jordfastning', 'fois' => 'ganger gang',
        'date de naissance' => 'fodelsedatum fodelsedatumet', 'date de décès' => 'dodsdatum dodsdatumet', 'date de mariage' => 'vigseldatum brollopsdatum', 'lieux de naissance' => 'fodelseort fodelseorten fodelseorter fodelseorterna', 'lieux de décès' => 'dodsort dodsorten dodsorter dodsorterna',
        'date' => 'datumet', 'année' => 'aret', 'années' => 'aren', 'âge' => 'alder aldern', 'mois' => 'manad manaden manader', 'jours' => 'dagar', 'siècle' => 'arhundrade arhundradet sekel seklet', 'aujourd’hui' => 'idag',
        'enfants' => 'barn barnen barnet barnens', 'fils' => 'son sonen soner sonerna', 'filles' => 'dotter dottern dottrar dottrarna', 'petits-enfants' => 'barnbarn barnbarnen barnbarnet', 'petits-fils' => 'sonson dotterson sonsoner dottersoner sonsonerna', 'petites-filles' => 'sondotter dotterdotter sondottrar dotterdottrar',
        'arrière-petits-enfants' => 'barnbarnsbarn barnbarnsbarnen', 'parents' => 'foraldrar foraldrarna foralder foraldern', 'pères' => 'far fadern fader faderna pappa', 'mères' => 'mor modern moder modrar modrarna mamma',
        'arrière-grands-parents' => 'gammelforaldrar gammelforaldrarna', 'arrière-grands-pères' => 'gammelfarfar gammelmorfar', 'arrière-grands-mères' => 'gammelfarmor gammelmormor',
        'frères' => 'bror brodern broder broderna', 'sœurs' => 'syster systern systrar systrarna', 'demi-frères' => 'halvbror halvbroder', 'demi-sœurs' => 'halvsyster halvsystrar',
        'conjoints' => 'makar makarna sambo', 'mari' => 'make maken', 'épouse' => 'maka makan hustru hustrun hustrur fru frun fruar', 'oncles' => 'onklar', 'tantes' => 'tanter', 'neveux' => 'brorson brorsoner systerson systersoner', 'nièces' => 'brorsdotter brorsdottrar systerdotter systerdottrar',
        'beaux-parents' => 'svarforaldrar svarforaldrarna', 'beaux-pères' => 'svarfar svarfader styvfar', 'belles-mères' => 'svarmor svarmoder svarmodrar styvmor', 'beaux-frères' => 'svager svagern svagrar svagrarna', 'belles-sœurs' => 'svagerska svagerskan svagerskor svagerskorna',
        'gendres' => 'svarson svarsonen svarsoner svarsonerna mag magar', 'belles-filles' => 'svardotter svardottern svardottrar svardottrarna sonhustru', 'parrains' => 'gudfar gudfader gudfadern', 'marraines' => 'gudmor gudmoder gudmodern gudmodrar', 'filleuls' => 'gudbarn gudbarnen gudson guddotter gudsoner guddottrar',
        'héritiers' => 'arvinge arvingar arvingarna', 'animaux' => 'djur djuren husdjur', 'lien' => 'slaktskap slaktskapet slaktband', 'famille' => 'familj familjen familjer familjerna slakt slakten hushall', 'couples' => 'paret', 'métiers' => 'yrke yrken yrket yrkena syssla sysslor sysselsattning', 'générations' => 'generation generationer generationerna',
        'lieux' => 'plats platsen platser platserna orter orten orterna', 'communes' => 'stad staden stader staderna kommun kommuner byar socken socknar', 'saisons' => 'arstid arstider arstiderna', 'doublons' => 'dubblett dubbletter dubletter', 'adultes' => 'vuxna vuxnas vuxen', 'centenaires' => 'hundraaringar', 'héritage' => 'arv',
        'premier' => 'forsta forst', 'plus' => 'fler flera mer', 'moins' => 'farre mindre', 'jeune' => 'ung unga yngst yngsta', 'vieux' => 'gammal gamla aldst aldsta', 'le plus' => 'mest flest oftast',
    ],

    /* ═════ les métiers ═════ */
    'occ' => [
        'boulanger' => 'bagare|bagar|bagerska|bagerskor', 'meunier' => 'mjolnare|mjolnar', 'tisserand' => 'vavare|vavar|vaverska|vaverskor', 'laboureur' => 'bonde|bonder|akerbrukare|akerbrukar|akerman|plojare', 'cultivateur' => 'lantbrukare|lantbrukar|jordbrukare|jordbrukar|odlare|hemmansagare|hemmansagar',
        'journalier' => 'daglonare|daglonar|dagsverkare|dagsverkar|dagakarl|dagakarlar', 'forgeron' => 'smed|smeder|grovsmed|bysmed', 'menuisier' => 'snickare|snickar', 'charpentier' => 'timmerman|timmermannen|byggnadssnickare', 'cordonnier' => 'skomakare|skomakar', 'tailleur' => 'skraddare|skraddar',
        'notaire' => 'notarie|notarier|notarius', 'cure' => 'kyrkoherde|kyrkoherdar|sockenprast', 'pretre' => 'prast|praster|prastman', 'instituteur' => 'larare|larar|skollarare|skollarar|folkskollarare|folkskollarar|lararinna|lararinnor|skolmastare', 'marin' => 'sjoman|sjomannen|sjofarare', 'pecheur' => 'fiskare|fiskar',
        'mineur' => 'gruvarbetare|gruvarbetar|gruvdrang|gruvdrangar', 'soldat' => 'soldat|soldater', 'militaire' => 'militar|militarer', 'gendarme' => 'gendarm|gendarmer|polis|poliser|polisman', 'couturière' => 'sommerska|sommerskor', 'domestique' => 'tjanare|tjanarna|betjant|betjanter|drang|drangar|tjanstefolk|tjanstehjon',
        'servante' => 'piga|pigor|tjansteflicka|tjansteflickor|tjanarinna|tjanarinnor|hembitrade|husa|husor', 'vigneron' => 'vinodlare|vinodlar|vinbonde|vinbonder', 'berger' => 'herde|herdar|faraherde|faraherdar', 'marchand' => 'handlare|handlar|handelsman|handelsmannen|kopman|kopmannen', 'negociant' => 'grosshandlare|grosshandlar|grossist|grossister|grosserare',
        'aubergiste' => 'vardshusvard|vardshusvardar|gastgivare|gastgivar', 'cabaretier' => 'krogare|krogar|krogvard', 'boucher' => 'slaktare|slaktar', 'charcutier' => 'charkuterist|charkuterister|korvmakare|korvmakar', 'charron' => 'vagnmakare|vagnmakar|hjulmakare|hjulmakar', 'maçon' => 'murare|murar',
        'sabotier' => 'traskomakare|traskomakar', 'tonnelier' => 'tunnbindare|tunnbindar', 'fileuse' => 'spinnerska|spinnerskor', 'dentellière' => 'spetsknypplerska|spetsknypplerskor|knypplerska|knypplerskor', 'brasseur' => 'bryggare|bryggar|olbryggare', 'épicier' => 'specerihandlare|specerihandlar|kryddkramare|diversehandlare',
        'médecin' => 'lakare|lakar|doktor|doktorer', 'chirurgien' => 'kirurg|kirurger|faltskar|faltskarer', 'sage-femme' => 'barnmorska|barnmorskor|jordemor|jordemoder|jordgumma', 'nourrice' => 'amma|ammor', 'cheminot' => 'jarnvagsman|jarnvagsmannen|jarnvagsarbetare|jarnvagsarbetar|rallare',
        'ouvrier' => 'arbetare|arbetarna|arbeterska|arbeterskor|fabriksarbetare|fabriksarbetar', 'employé' => 'tjansteman|tjanstemannen|anstalld|anstallda|kontorist|kontorister', 'commerçant' => 'affarsman|affarsmannen|butiksagare|butiksinnehavare|affarsinnehavare', 'propriétaire' => 'agare|agarna|godsagare|godsagar|markagare|jordagare|fastighetsagare',
        'rentier' => 'rentier|rentierer', 'fermier' => 'arrendator|arrendatorer', 'métayer' => 'halftenbrukare|halftenbrukar|landbo|landbor', 'bûcheron' => 'skogshuggare|skogshuggar|timmerhuggare|timmerhuggar|skogsarbetare|skogsarbetar', 'charbonnier' => 'kolare|kolar', 'serrurier' => 'lassmed|lassmeder|klensmed|klensmeder',
        'horloger' => 'urmakare|urmakar', 'orfèvre' => 'guldsmed|guldsmeder|silversmed|silversmeder', 'peintre' => 'malare|malar', 'potier' => 'krukmakare|krukmakar', 'tanneur' => 'garvare|garvar', 'cordier' => 'repslagare|repslagar', 'bourrelier' => 'sadelmakare|sadelmakar', 'tuilier' => 'tegelslagare|tegelslagar|tegelbrukare',
        'carrier' => 'stenbrytare|stenbrytar|stenhuggare|stenhuggar', 'verrier' => 'glasblasare|glasblasar|glasmastare|glasmastar', 'garde' => 'vakt|vakter|vaktare|vaktar|skogvaktare|skogvaktar', 'facteur' => 'brevbarare|brevbarar|postiljon|postiljoner', 'douanier' => 'tulltjansteman|tulltjanstemannen|tullare|tullar', 'maire' => 'borgmastare|borgmastar',
        'chapelier' => 'hattmakare|hattmakar', 'drapier' => 'kladeshandlare|kladeshandlar|tyghandlare|tyghandlar', 'mercier' => 'kramhandlare|kramhandlar|sybehorshandlare|garnhandlare', 'teinturier' => 'fargare|fargar', 'blanchisseuse' => 'tvatterska|tvatterskor', 'lingère' => 'linnesommerska|linnesommerskor', 'repasseuse' => 'strykerska|strykerskor',
        'cuisinier' => 'kock|kockar|kokerska|kokerskor', 'jardinier' => 'tradgardsmastare|tradgardsmastar', 'vacher' => 'koherde|koherdar|boskapsherde', 'charretier' => 'akare|akarna|korkarl|korkarlar|korsven', 'voiturier' => 'kusk|kuskar', 'batelier' => 'skeppare|skeppar|batkarl|batkarlar|farjkarl|farjkarlar|pramskeppare', 'matelot' => 'matros|matroser', 'capitaine' => 'kapten|kaptener|sjokapten',
    ],
    'occ_end' => '(?:n|en|na|erna|arna)?s?',
    'occ_plural' => '/(?:er|or|ar|are|na|bonder)s?$/',

    /* ═════ les nombres, les mois, les dates ═════ */
    'numbers' => (static function (): array {
        $u = ['en' => 1, 'ett' => 1, 'tva' => 2, 'tre' => 3, 'fyra' => 4, 'fem' => 5, 'sex' => 6, 'sju' => 7, 'atta' => 8, 'nio' => 9];
        $o = array_slice($u, 2) + ['tio' => 10, 'elva' => 11, 'tolv' => 12, 'tretton' => 13, 'fjorton' => 14, 'femton' => 15, 'sexton' => 16, 'sjutton' => 17, 'arton' => 18, 'nitton' => 19];
        foreach (['tjugo' => 20, 'trettio' => 30, 'fyrtio' => 40, 'femtio' => 50, 'sextio' => 60, 'sjuttio' => 70, 'attio' => 80, 'nittio' => 90] as $t => $v) { $o[$t] = $v; foreach ($u as $w => $n) { $o[$t . $w] = $v + $n; } }
        return $o + ['hundra' => 100];
    })(),
    'ordinals' => ['elfte' => 11, 'tolfte' => 12, 'trettonde' => 13, 'fjortonde' => 14, 'femtonde' => 15, 'sextonde' => 16, 'sjuttonde' => 17, 'artonde' => 18, 'adertonde' => 18, 'nittonde' => 19, 'tjugonde' => 20, 'tjugoforsta' => 21],
    'months' => 'januari|jan februari|febr marsmanad april maj juni juli augusti|aug september|sept oktober|okt november|nov december|dec', // « mars » s'écrit pareil en français : rien à traduire, et le mot ne doit pas faire croire à du suédois
    'month_names' => 'januari februari mars april maj juni juli augusti september oktober november december',
    'date' => '{d} {m} {y}',
    'month_in' => 'i januari|i februari|i mars|i april|i maj|i juni|i juli|i augusti|i september|i oktober|i november|i december', // l'année se dit sans « i » (« född 1850 »), le mois avec (« född i maj 1850 »)
    'age' => ['pre' => ['fore|innan|under|yngre an|(?:som )?(?:inte )?annu inte' => 'avant', 'efter|over|aldre an' => 'après', 'vid|som|(?:i|vid) en alder av' => 'à'], 'word' => '(?:ars alder|ar(?: gam(?:mal|la))?)', 'of' => '(?:en alder av )?'],
    'participles' => ['aux' => 'ar var blev har hade', 'part' => 'fodd fodda fott dod doda dott gift gifta begravd begravda dopt dopta bott levt'],

    /* ═════ les noms, les lieux, l'ordre des mots ═════ */
    'article' => 'familjen|släkten|slakten|ätten',
    'name_ends' => ['s', "'s"],
    'prepare' => static function (string $q, callable $isName) use ($kin): string {
        foreach (['14\s*[-–\/]\s*(?:19)?18' => 'första världskriget', '39\s*[-–\/]\s*(?:19)?45' => 'andra världskriget'] as $y => $w) { // « kriget 14-18 », « 1914-18 »
            $q = (string) preg_replace(['/(?<![\p{L}])krig(?:et|en)?\s+(?:(?:i|från|fra|åren|årene)\s+)?(?:19)?' . $y . '(?!\d)/iu', '/(?<!\d)(?:19)?' . $y . '\s*-?\s*krig(?:et|en)(?![\p{L}])/iu'], $w, $q);
        }
        // « 21/2 1916 », « 21/2-1916 », « den 5/6 », « 21 feb. 1916 », « feb 1916 » ; « år III », « 12 brumaire år III » (calendrier républicain)
        $mois = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']; $abr = ['jan' => 0, 'febr' => 1, 'feb' => 1, 'mar' => 2, 'apr' => 3, 'jun' => 5, 'jul' => 6, 'aug' => 7, 'sept' => 8, 'sep' => 8, 'okt' => 9, 'nov' => 10, 'dec' => 11];
        $q = (string) preg_replace('~(?<![\d/.-])(0?[1-9]|[12]\d|3[01])[/.](0?[1-9]|1[0-2])(?:[/.-]|\s+)(1\d{3}|20\d{2})(?!\d)~u', '$1/$2/$3', $q);
        $q = (string) preg_replace_callback('~(?<![\d/.-])(0?[1-9]|[12]\d|3[01])(?:/(0?[1-9]|1[0-2])(?![\d/]|[.-]\d)|\.(0?[1-9]|1[0-2])\.(?!\d))~u', static fn(array $m): string => $m[1] . ' ' . $mois[(int) ($m[3] ?? $m[2]) - 1], $q);
        $q = (string) preg_replace_callback('/(?<!\d)(\d{1,2})\.?\s+(febr|sept|jan|feb|mar|apr|jun|jul|aug|sep|okt|nov|dec)\.?(?![\p{L}])/iu', static fn(array $m): string => $m[1] . ' ' . $mois[$abr[mb_strtolower($m[2])]], $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(febr|sept|jan|feb|mar|apr|jun|jul|aug|sep|okt|nov|dec)\.?(?=\s+(?:1\d{3}|20\d{2})(?!\d))/u', static fn(array $m): string => $mois[$abr[$m[1]]], $q);
        $rep = '(?:vend[ée]miaire|brumaire|frimaire|niv[ôo]se|pluvi[ôo]se|vent[ôo]se|germinal|flor[ée]al|prairial|messidor|thermidor|fructidor)';
        $q = (string) preg_replace_callback('/(?<![\p{L}])(år|an)\s+(XIV|XI{0,3}|IX|IV|VI{0,3}|I{1,3}|xiv|xi{0,3}|ix|iv|vi{0,3}|i{2,3})(?![\p{L}\p{N}])/u', static fn(array $m): string => $m[1] . ' ' . array_search(strtoupper($m[2]), [1 => 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'], true), $q);
        $q = (string) preg_replace(['/(?<!\d)(\d{1,2})\.\s*(?=' . $rep . '(?![\p{L}]))/iu', '/(?<![\p{L}])(' . $rep . ')\s+(?:i\s+)?(?:år|an)\s+(?=\d)/iu'], ['$1 ', '$1 an '], $q);
        $q = (string) preg_replace(['/(?<![\p{L}\p{N}])(\d{1,3})-år(?:ing(?:ar)?|iga?)(?![\p{L}])/iu', '/(?<![\p{L}])vår(?:t|a)?(?=\s+\p{Ll}{3})/iu', '/kriget\s+i\s+Algeriet/iu'], ['$1 år', 'mina', 'algerietkriget'], $q); // « som 20-åring », « våra anfäder »
        $q = (string) preg_replace(['/(?<![\p{L}])(?:gick\s+bort|miste\s+livet|avled)(?![\p{L}])/iu', '/(?<![\p{L}])(?:gått\s+bort|mist\s+livet)(?![\p{L}])/iu'], ['dog', 'dött'], $q); // « gick bort » : mort
        $q = (string) preg_replace('/^(\s*(?:när|var|vilket|i vilken|hur).{0,120}?(?<![\p{L}])gift(?:e\s+sig)?)\s+med\s+\p{Lu}.*$/iu', '$1', $q); // « När gifte sig Jean Durand med Marie Le Gall? » : la date
        $q = (string) preg_replace_callback('/(?<!\d)(1\d{3}|20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?!\d)/', static fn(array $m): string => (int) $m[3] . '/' . (int) $m[2] . '/' . $m[1], $q); // « 1960-03-12 »
        $q = (string) preg_replace('/(?<![\p{L}])har\s+(?:jag|vi)\s+(?:(?:några|någon|något|många)\s+)?(?!(?:anor|ana|anfäder|förfäder|släkt|släktingar)(?![\p{L}]))(' . $kin . ')(?![\p{L}])/iu', 'mina $1', $q); // « Har jag några kusiner? »
        // « för 100 år sedan », « för mer än 50 år sedan », « de senaste 100 åren » : l'année (« mort il y a 100 ans » serait lu « mort à 100 ans »)
        $year = static function (string $w): int { // 0 : pas un nombre
            $w = str_replace(' ', '', qi_fold($w)); $t = ['ett' => 1] + qi_numbers('sv');
            $n = ctype_digit($w) ? (int) $w : ($t[$w] ?? (str_ends_with($w, 'hundra') ? ($t[substr($w, 0, -6)] ?? 0) * 100 : 0));
            return $n < 1 ? 0 : max(0, (int) date_ici('Y') - $n);
        };
        $q = (string) preg_replace_callback('/(?<![\p{L}])för\s+(?:(mer\s+än|över|drygt|minst)\s+|(mindre\s+än|under|knappt|högst)\s+|(ungefär|omkring|cirka|ca\.?|runt)\s+)?(\d{1,4}|(?:(?:ett|två|tre|fyra|fem)\s+)?\p{L}{2,16})\s+år\s+sedan(?![\p{L}])/iu', static function (array $m) use ($year): string {
            $y = $year($m[4]);
            return $y ? ($m[1] !== '' ? 'före ' : ($m[2] !== '' ? 'efter ' : ($m[3] !== '' ? 'omkring ' : ''))) . $y : $m[0];
        }, $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}])(?:(?:under|på|i)\s+)?de\s+senaste\s+(\d{1,4}|(?:(?:ett|två|tre|fyra|fem)\s+)?\p{L}{2,16})\s+åren(?![\p{L}])/iu', static function (array $m) use ($year): string { $y = $year($m[1]); return $y ? 'efter ' . $y : $m[0]; }, $q);
        $q = (string) preg_replace('/(?<![\p{L}])(fyller\s+år|har\s+födelsedag|födda?|föddes)\s+i\s?dag(?![\p{L}])/iu', '$1 den ' . date_ici('j') . ' ' . $mois[(int) date_ici('n') - 1], $q); // « Vem fyller år i dag? »
        $q = (string) preg_replace(['/(?<![\p{L}])(?:(?:på\s+)?vilken\s+dag|(?:på\s+)?vilket\s+datum)(?=\s+(?:föddes|dog|avled|gifte|vigdes|döptes|begravdes|blev|är|var)(?![\p{L}])(?!\s+flest))/iu', '/(?<![\p{L}])(?:i|på)\s+vilke[nt]\s+(?:stad|by|ort|plats|kommun|socken|församling|land)(?=\s+(?:föddes|dog|avled|gifte|vigdes|döptes|begravdes|bodde|levde|blev|är|var|ligger)(?![\p{L}])(?!\s+flest))/iu'], ['när', 'var'], $q); // « Vilken dag föddes… », « I vilken stad föddes… »
        $q = (string) preg_replace('/hur\s+många\s+(' . $kin . ')\s+har\s+(?:jag|vi)(?![\p{L}])(?<!anfäder har jag|förfäder har jag|anor har jag)/iu', 'mina $1', $q); // « Hur många kusiner har jag? »
        $q = (string) preg_replace('/(?<![\p{L}])((?:min|mitt|mina|hans|hennes)\s+)(far|mor)s\s+(far|mor)(s?)(?![\p{L}])/iu', '$1$2$3$4', $q); // « min mors far » = min morfar
        $q = (string) preg_replace_callback('/(?<![\p{L}])((?:min|mitt|mina|hans|hennes)\s+)(far|mor)s\s+(?:(bror)|syster)s(?=\s+\p{L})/iu', static fn(array $m): string => $m[1] . (isset($m[3]) ? $m[2] . 'brors' : (mb_strtolower($m[2]) === 'far' ? 'fasters' : 'mosters')), $q); // « min mors brors barn » = min morbrors barn
        // « min mors bröder », « pappas kusiner » → « bröder av min mor »
        $q = (string) preg_replace('/(?<![\p{L}])((?:min|mitt|mina)\s+(?:far|mor|farfar|farmor|morfar|mormor|bror|syster|son|dotter|farbror|morbror|faster|moster|kusin|make|maka|man|fru|hustru|svärfar|svärmor|pappa|mamma|gudfar|gudmor|föräldrar|farföräldrar|morföräldrar|svärföräldrar|syskon|bröder|systrar|barn|barnbarn|söner|döttrar|kusiner|farbröder|morbröder|fastrar|mostrar|onkel|tant|farfarsfar|morfarsfar))s\s+((?:' . $kin . ')(?:\s+(?:och|eller)\s+(?:' . $kin . '))?)(?![\p{L}])/iu', '$2 av $1', $q);
        $q = (string) preg_replace('/(?<![\p{L}])(?<!hans )(?<!hennes )(farfar|farmor|morfar|mormor|far|mor|pappa|mamma)s\s+((?:' . $kin . ')(?:\s+(?:och|eller)\s+(?:' . $kin . '))?)(?![\p{L}])(?!\s+(?:till|av)(?![\p{L}]))/iu', '$2 av min $1', $q);
        // « Petrus Mazauds barn », « Jean Combes gudfar » → « barn av Petrus Mazaud », « gudfar av Jean Combes »
        $voc = qi_words('sv') + array_flip(preg_split('/\s+/', qi_pack('sv')['markers'])) + ['var' => 1, 'for' => 1, 'men' => 1, 'heter' => 1, 'hette' => 1, 'man' => 1];
        $word = '[\p{L}\p{M}]+(?:[-\'][\p{L}\p{M}]+)*';
        $noun = '(?!släkt\s+(?:med|till)(?![\p{L}]))(?:(?:första|andra|tredje|äldsta|yngsta|levande|egna|två|tre|fyra|fem)\s+){0,2}(?:' . $kin . ')(?:\s+(?:och|eller|samt)\s+(?:' . $kin . '))?';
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
                if (!$name($x) && !(preg_match('/^(?:de|du|des|la|le|von|van|av|och)$/iu', $x) && $prev !== '' && ($name($prev) || preg_match('/^(?:de|von|van)$/iu', $prev)))) { break; }
                array_unshift($who, array_pop($w));
            }
            return ($w ? implode(' ', $w) . ' ' : '') . $m[2] . ' av ' . implode(' ', $who);
        }, $q);
        $q = (string) preg_replace('/(?<![\p{L}])(?:familjen|släkten|ätten)\s+(?=(?:Le|La|Les|De|Du|Des)\s+\p{Lu})/iu', 'les ', $q); // « släkten Le Gall »
        // « Durands som är födda i Lille » : une famille
        return (string) preg_replace_callback('/^(\s*)(\p{Lu}[\p{L}\p{M}]*(?:[-\'][\p{L}\p{M}]+)*)s(?=\s+(?:som|födda|gifta|döda|avlidna|begravda|i|från|på|före|efter|mellan)(?![\p{L}]))/u', static fn(array $m): string => isset($voc[qi_fold($m[2] . 's')]) || (!$isName($m[2]) && $isName($m[2] . 's')) ? $m[0] : $m[1] . 'familjen ' . $m[2], $q);
    },
    // la dernière main sur une phrase de la réponse, l'app étant en suédois : « 7 person(er) » → « 7 personer », « 1 gånger » → « 1 gång »
    'polish' => static function (string $s): string {
        static $n = ['person(er)' => ['person', 'personer'], 'kusin(er)' => ['kusin', 'kusiner'], 'generation(er)' => ['generation', 'generationer'], 'plats(er)' => ['plats', 'platser'], 'man/män' => ['man', 'män'],
            'känd(a) ana/anor' => ['känd ana', 'kända anor'], 'gånger' => ['gång', 'gånger'], 'djur inte medräknade' => ['djur inte medräknat', 'djur inte medräknade']];
        static $ev = ['né' => 'född', 'nés' => 'födda', 'mort' => 'död', 'morts' => 'döda', 'marié' => 'gift', 'mariés' => 'gifta', 'baptisé' => 'döpt', 'baptisés' => 'döpta', 'inhumé' => 'begravd', 'inhumés' => 'begravda', 'enterré' => 'begravd', 'enterrés' => 'begravda'];
        $s = (string) preg_replace_callback('/(?<![\d.,\/–-])(\d+) (' . implode('|', array_map(static fn(string $x): string => preg_quote($x, '/'), array_keys($n))) . ')(?![\p{L}])/u', static fn(array $m): string => $m[1] . ' ' . $n[$m[2]][$m[1] === '1' ? 0 : 1], $s);
        $s = (string) preg_replace_callback('/(?<=^inte )”([\p{L}]+)”(?= i )/u', static fn(array $m): string => $ev[(string) preg_replace('/ée(s?)$/u', 'é$1', str_replace('morte', 'mort', $m[1]))] ?? $m[0], $s); // « inte ”né” i Lille »
        return (string) preg_replace('/(?<=\S) :(?=\s)/u', ':', $s);
    },
    'exonyms' => [
        'Bourgogne' => 'burgund', 'Picardie' => 'pikardien pikardiet', 'Flandre' => 'flandern', 'Alsace' => 'elsass', 'Lorraine' => 'lothringen', 'Savoie' => 'savojen', 'Corse' => 'korsika', 'Bruxelles' => 'bryssel', 'Belgique' => 'belgien', 'Luxembourg' => 'luxemburg', 'Allemagne' => 'tyskland', 'Prusse' => 'preussen', 'Bavière' => 'bayern',
        'Espagne' => 'spanien', 'Italie' => 'italien', 'Sicile' => 'sicilien', 'Sardaigne' => 'sardinien', 'Suisse' => 'schweiz', 'Angleterre' => 'england', 'Écosse' => 'skottland', 'Irlande' => 'irland', 'Royaume-Uni' => 'storbritannien', 'Pologne' => 'polen', 'Autriche' => 'osterrike', 'Hongrie' => 'ungern', 'Roumanie' => 'rumanien', 'Grèce' => 'grekland', 'Turquie' => 'turkiet',
        'Russie' => 'ryssland', 'Ukraine' => 'ukraina', 'Tchéquie' => 'tjeckien', 'Suède' => 'sverige', 'Danemark' => 'danmark', 'Norvège' => 'norge', 'Finlande' => 'finland', 'Algérie' => 'algeriet', 'Maroc' => 'marocko', 'Tunisie' => 'tunisien', 'France' => 'frankrike frankrikes', 'Pays-Bas' => 'nederlanderna holland', 'Canada' => 'kanada', 'États-Unis' => 'usa', 'Londres' => 'london', 'Genève' => 'geneve', 'Nice' => 'nizza', 'Cologne' => 'koln',
    ],
];
