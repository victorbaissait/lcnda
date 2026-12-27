<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🌐 « Poser une question » en serbe (mode d'emploi : LISEZMOI.md). Le serbe n'est pas une langue de l'app : la réponse reste dans celle de l'app.
 * Ce que la langue a de particulier :
 *  - deux écritures, cyrillique et latine : « prepare » met tout en lettres latines (љ lj, њ nj, џ dž, ђ đ, ћ ć) ; la langue est reconnue
 *    avant, par des mots et des lettres qui ne sont qu'à elle, dans les deux écritures (« markers », « detect ») ;
 *  - écrit aussi sans accents (« rodjen », « cerka ») ; ékavien (deca, vek, gde) ou iékavien (djeca, vijek, gdje) : « prepare » ramène tout à
 *    l'ékavien ; les mots croates courants (tko, stoljeće, obitelj, siječanj) sont compris ;
 *  - de petits mots qui se promènent dans la phrase (« je », « su », « se », « li ») et qui sont aussi français : « prepare » les retire ;
 *  - sept cas, une voyelle qui tombe (« Petra » → Petar, « Čačku » → Čačak), l'accord du prénom et du nom (« Jovana Petrovića » = Jovan,
 *    « Jovane Petrović » = Jovana), l'adjectif possessif devant (« Petrova deca », « Marijin muž ») ;
 *  - « unuka » = la petite-fille, ou « des petits-enfants » après « koliko » ; « žene » = les femmes, ou l'épouse devant un nom ;
 *  - l'année est un ordinal (« 1916. godine ») ; « pre 20 godina » = il y a 20 ans, « pre 20. godine » = avant 20 ans.
 * Un nom garde l'écriture de la base (« Петра Петровића » trouve « Petar Petrović », et l'inverse) : translittération exacte, jamais une ressemblance.
 */

// ── morceaux de motifs réutilisés (sans accents, en minuscules, sans « je », « su », « se » : « prepare » les a retirés)
$born = '(?:roden(?:a|o|i|e|ih|im|ima|og|oj|u)?|rodi(?:o|la|lo|li|le)|dos(?:ao|la|li|le) na svet)';
$died = '(?:umr(?:o|la|lo|li|le|log|lih|lim)|preminu(?:o|la|lo|li|le|lih)|poginu(?:o|la|lo|li|le|lih)|strada(?:o|la|lo|li|le|lih)|umira(?:o|la|lo|li|le))';
$wed = '(?:venca(?:n(?:a|o|i|e|ih|im)?|o|la|lo|li|le)|ozenjen(?:a|i|e|ih)?|ozeni(?:o|la|li|le)|zeni(?:o|li)|uda(?:t(?:a|e|ih|im)|o|la|le|n(?:a|e|ih))|udava(?:la|le)|(?:stupi|stupa)(?:o|la|li|le) u brak|(?:sklopi|sklapa)(?:o|la|li|le) brak|us(?:ao|la|li|le) u brak)';
$rel = '(?:koj(?:i|a|e|ih|im|ima|eg|ega|em|oj|u)|sta)'; $who = "(?:ko|$rel)";      // « qui », « lesquels »
$bro = '(?:brat(?:a|u|om)?|brac(?:a|e|i|u|om))'; $sis = '(?:sest(?:ra|re|ri|ru|rom|ara|rama))';
$gpa = '(?:ded(?:a|e|i|u|om|ovi|ova|ove|ovima)?|dek(?:a|e|i|u|om|ama))'; $gma = '(?:ba[kb](?:a|e|i|u|om|ama))';
$unc = '(?:stric(?:a|u|em|evi|eva|eve|evima)?|ujak(?:a|u|om|e)?|ujac(?:i|ima)|tec(?:a|e|i|u)|tetak)'; $aunt = '(?:tetk(?:a|e|i|u|om|ama)|tetaka|strin(?:a|e|i|u|ama)|ujn(?:a|e|i|u|ama))';
$neph = '(?:bratan(?:ac|ca|cu|ci|ce|aca|cima)|sestric(?:a|u|i|e|ima)?|necak(?:a|u|e)?|necac(?:i|ima)|sinov(?:ac|ca|ci|aca))'; $niece = '(?:bratanic(?:a|e|i|u|ama)|sestricin(?:a|e|i|u|ama)|necakinj(?:a|e|i|u|ama)|sinovic(?:a|e|i|u|ama))';
$pat = '(?:(?:po|sa|s|od) (?:ocu|tati|ocevoj liniji|ocinskoj liniji|muskoj liniji|oceve strane|ocinske strane|tatine strane|oceve linije|strane oca))';   // « du côté du père »
$mat = '(?:(?:po|sa|s|od) (?:majci|mami|materi|majcinoj liniji|materinskoj liniji|zenskoj liniji|majcine strane|materine strane|mamine strane|majcine linije|strane majke))';
$war = 'rat(?:a|u|om|ovi|ova|ove|ovima)?';
$noDate = static fn(string $of): string => "(?:$who )?(?:bez|nema|nemaju|nemao|nedostaje|nedostaju|fali|ne zna|ne znaju|sa nepoznatim|s nepoznatim|nepoznat(?:og)?)(?: (?:poznat(?:og|i|im)?|tacn(?:og|i|im)|naveden(?:og|i)?|upisan(?:og|i)?|unet(?:og|i)?))? datum(?:a|om|i)? (?:$of)"
    . "|(?:$who )?datum(?:i)? (?:$of) (?:nije |nisu )?(?:ne)?(?:poznat|upisan|naveden|unet)(?:i)?";

// ── nombres en lettres (« petoro dece »)
$numbers = [];
foreach ([2 => 'dva dve dvoje dvojica dvojice', 3 => 'troje trojica trojice', 4 => 'cetiri cetvoro cetvorica', 5 => 'petoro petorica', 6 => 'sest sestoro', 7 => 'sedam sedmoro', 8 => 'osam osmoro', 9 => 'devet devetoro', 10 => 'deset desetoro',
    11 => 'jedanaest', 12 => 'dvanaest', 13 => 'trinaest', 14 => 'cetrnaest', 15 => 'petnaest', 16 => 'sesnaest', 17 => 'sedamnaest', 18 => 'osamnaest', 19 => 'devetnaest', 20 => 'dvadeset', 30 => 'trideset', 40 => 'cetrdeset',
    50 => 'pedeset', 60 => 'sezdeset', 70 => 'sedamdeset', 80 => 'osamdeset', 90 => 'devedeset', 100 => 'stotinu'] as $n => $forms) { foreach (explode(' ', $forms) as $w) { $numbers[$w] = $n; } }
$ordinals = [];
foreach ([11 => 'jedanaest', 12 => 'dvanaest', 13 => 'trinaest', 14 => 'cetrnaest', 15 => 'petnaest', 16 => 'sesnaest', 17 => 'sedamnaest', 18 => 'osamnaest', 19 => 'devetnaest', 20 => 'dvadeset', 21 => 'dvadeset prv'] as $n => $stem) {
    foreach (['i', 'og', 'oga', 'om', 'ome', 'im'] as $e) { $ordinals[$stem . $e] = $n; }
}

// ── les mots seuls (français => toutes les formes, sans accents ; seulement l'ékavien : « prepare » y ramène le reste)
$words = [
    '' => 'neko netko neki neka mi nam pokazi pokazite nadi nadite pronadi pronadite prikazi prikazite navedi navedite nabroj nabrojte izlistaj reci recite kazi kazite zelim hocu znati videti takode svoj svoja svoje svog svoga svojoj svom svojim svojih svoji svoju ukupno svega zajedno uopste jos vec samo zapravo postoji postoje tada onda negde',
    'qui' => 'ko koga kome kim', 'quels' => 'koji koja koje kojih kojeg kojega kojem kojemu kojoj kojim kojima koju kom kog kakav kakva kakvo kakvi kakve kakvih ciji cija cije cijih sta', 'quand' => 'kada kad', 'où' => 'gde odakle kuda', 'comment' => 'kako', 'pourquoi' => 'zasto',
    'a' => 'ima', 'ont' => 'imaju', 'avait' => 'imao imala imalo', 'avaient' => 'imali imale', 'aurait' => 'bi',
    'de' => 'od iz', 'et' => 'i', 'ou' => 'ili', 'avec' => 'sa s', 'sans' => 'bez', 'pas' => 'nije nisu ne nema nemaju', 'jamais' => 'nikad nikada', 'aucun' => 'nijedan nijedna nijedno nijednog nijedne niko nikoga', 'mais' => 'ali', 'sauf' => 'osim sem',
    'avant' => 'pre do', 'après' => 'posle nakon', 'entre' => 'izmedu', 'vers' => 'oko otprilike priblizno', '⟨IN⟩' => 'u na', 'pendant' => 'tokom', 'par' => 'po', 'pour' => 'za', 'chez' => 'kod medu',
    'mes' => 'moj moja moje moji mojih mojeg mojega mog moga mojoj mom mome mojem mojim mojima moju', 'moi' => 'mene meni mnom ja', 'leurs' => 'njegov njegova njegovo njegovi njegove njegovih njen njena njeno njeni njene njenih njihov njihova njihovi njihove njihovih',
    'tous' => 'svi sve svih svim svima sva svaki svaka svako svakog', 'liste' => 'spisak spiska popis popisa',
    'femmes' => 'zene zenama devojke devojaka devojcice devojka devojcica zenske zenskih zenska zenski zensko', 'hommes' => 'muskarci muskaraca muskarac muskarca muskarcu muskarce muskarcima muskarcem decaci decaka decak momci momaka momak mladici muski muskih muske muska musko',
    'personnes' => 'osobe osoba osobi osobu osobom osobama ljudi ljude ljudima covek coveka coveku', 'ancêtres' => 'preci predaka precima predak pretka pretku pretke pretkom predacima praroditelji', 'descendants' => 'potomci potomaka potomcima potomak potomka potomku potomke potomkom potomstvo potomstva',
    'morts' => 'pokojnici pokojnika pokojnik pokojni pokojna pokojnih mrtvi mrtvih mrtve mrtav mrtva umrlih preminulih', 'né' => 'roden rodena rodeno rodeni rodene rodenih rodenim rodenog rodio rodila rodilo rodili rodile radali radalo',
    'baptisé' => 'krsten krstena krsteno krsteni krstene krstenih krstio krstila krstili', 'marié' => 'vencan vencana vencani vencane vencanih vencao vencala vencali vencale ozenjen ozenjena ozenjeni ozenjenih ozenio ozenili zenio zenili udata udate udatih udao udala udale udavala udana udane',
    'mort' => 'umro umrla umrlo umrli umrle umrlog preminuo preminula preminuli preminule poginuo poginula poginuli poginule poginulih umirao umirala umirali umiralo stradao stradala stradali', 'inhumé' => 'sahranjen sahranjena sahranjeni sahranjene sahranjenih pokopan pokopana pokopani pokopane',
    'vivaient' => 'ziveo zivela zivelo ziveli zivele stanovao stanovala stanovali boravio boravila boravili prebivao prebivala prebivali', 'connu' => 'poznavao poznavala poznavali upoznao upoznala upoznali', 'vivants' => 'ziv ziva zivi zivih zivima zive',
    'mariage' => 'brak braka braku brakovi brakova brakom vencanje vencanja vencanju vencanjem svadba svadbe svadbi svadbu svadbom zenidba zenidbe zenidbi udaja udaje udaji', 'naissance' => 'rodenje rodenja rodenju rodenjem', 'décès' => 'smrt smrti smrcu', 'baptême' => 'krstenje krstenja krstenju',
    'inhumation' => 'sahrana sahrane sahrani sahranu pogreb pogreba', 'date' => 'datum datuma datumi datumu datumima', 'année' => 'godine godini godinu godinom', 'ans' => 'godina godinama', 'âge' => 'starost starosti uzrast uzrasta uzrastu dob dobi', 'mois' => 'mesec meseca mesecu meseci mesecima', 'jour' => 'dana danu dani danima',
    'siècle' => 'vek veka veku vekovi vekova vekom stolece stoleca stolecu', 'aujourd’hui' => 'danas sada trenutno',
    'enfants' => 'deca dece deci decu decom dete deteta detetu detetom', 'fils' => 'sin sina sinu sine sinom sinovi sinova sinovima sinove', 'filles' => 'cerka cerke cerki cerku cerkom cerkama kcerka kcerke kcerki kcerku kcerkom kcerkama kci kcer kceri kcerima',
    'petits-enfants' => 'unuci unucima unucad unucadi', 'petits-fils' => 'unuk unuku unuce unukom', 'petites-filles' => 'unuka unuke unukama', 'arrière-petits-enfants' => 'praunuci praunucima praunucad praunucadi', 'arrière-petits-fils' => 'praunuk praunuku praunuce', 'arrière-petites-filles' => 'praunuka praunuke praunukama',
    'parents' => 'roditelji roditelja roditeljima roditelje roditelj roditelju', 'pères' => 'otac oca ocu ocem oce ocevi oceva ocevima tata tate tati tatu tatom', 'mères' => 'majka majke majci majku majkom majkama mama mame mami mamu mamom mati matere materi',
    'grands-pères' => 'deda dede dedi dedu dedom dedovi dedova dedove dedovima ded deka deke deki deku dekom', 'grands-mères' => 'baka bake baki baku bakom bakama baba babe babi babu babom babama',
    'arrière-grands-pères' => 'pradeda pradede pradedi pradedu pradedom pradedovi pradedova pradedove pradedovima praded', 'arrière-grands-mères' => 'prabaka prabake prabaki prabaku prabakom prabakama prababa prababe prababi prababu prababom prababama',
    'frères' => 'brat brata bratu bratom braca brace braci bracu bracom', 'sœurs' => 'sestra sestre sestri sestru sestrom sestara sestrama', 'demi-frères' => 'polubrat polubrata polubraca polubrace polubraci polubracu', 'demi-sœurs' => 'polusestra polusestre polusestara polusestru polusestri',
    'conjoints' => 'supruznik supruznika supruznici supruzniku supruznicima partneri partnera', 'mari' => 'muz muza muzu muzem muzevi muzeva suprug', 'épouse' => 'zena zeni zenu zenom supruga suprugu supruge supruzi suprugom', 'couple' => 'parovi parova',
    'oncles' => 'tetak teca tece', 'oncles paternels' => 'stric strica stricu stricem stricevi striceva striceve stricevima', 'oncles maternels' => 'ujak ujaka ujaku ujakom ujaci ujake ujacima', 'tantes' => 'tetka tetke tetki tetku tetkom tetaka tetkama strina strine strini strinu ujna ujne ujni ujnu',
    'neveux' => 'bratanac bratanca bratancu bratanci bratance bratanaca bratancima sestric sestrica sestricu sestrici sestrice sestricima necak necaka necaku necaci necake necacima sinovac sinovca sinovci', 'nièces' => 'bratanica bratanice bratanici bratanicu sestricina sestricine sestricini sestricinu necakinja necakinje necakinju sinovica sinovice',
    'cousins' => 'rodak rodaka rodaku rodaci rodake rodacima rodakom rodakinja rodakinje rodakinju bratic bratica bratici bratice bratuced bratuceda bratucedi', 'cousines' => 'sestricna sestricne sestricnu sestricni bratuceda',
    'beaux-pères' => 'svekar svekra svekru svekrom tast tasta tastu tastom tastovi punac punca puncu ocuh ocuha ocuhu', 'belles-mères' => 'svekrva svekrve svekrvi svekrvu punica punice punici punicu maceha macehe macehi macehu',
    'beaux-frères' => 'dever devera deveru deveri surak suraka suraku suraci pasenog pasenoga pasenozi sogor sogora sogori', 'belles-sœurs' => 'zaova zaove zaovi zaovu svastika svastike svastici svastiku jetrva jetrve jetrvi jetrvu', 'gendres' => 'zet zeta zetu zetom zetovi zetova zetove', 'belles-filles' => 'snaja snaje snaji snaju snajom snajama snaha snahe snahi snahu',
    'parrains' => 'kum kumu kumom', 'marraines' => 'kuma kume kumi kumama', 'filleuls' => 'kumce kumceta kumcetu kumcad kumcadi kumcici', 'héritiers' => 'naslednici naslednika naslednik naslednicima', 'animaux' => 'zivotinje zivotinja zivotinju zivotinjama ljubimci ljubimaca',
    'lien' => 'srodstvo srodstva srodstvu veza veze vezi vezu', 'famille' => 'porodica porodice porodici porodicu porodicom porodicama familija familije familiji familiju rodbina rodbine rodbinu', 'métiers' => 'zanimanje zanimanja zanimanju zanimanjima profesija profesije profesiju zanat zanati zanata zvanje zvanja posao posla poslovi',
    'lieux' => 'mesto mesta mestu mestima selo sela selu selima', 'communes' => 'grad grada gradu gradovi gradova gradovima opstina opstine', 'générations' => 'generacija generacije generaciji pokolenja', 'saisons' => 'sezona sezone', 'doublons' => 'duplikati duplikata duplikat', 'adultes' => 'odrasli odraslih odrasle odrasla odraslima punoletni punoletnih',
    'premier' => 'prvi prva prvo prvog prvom prve prvu', 'dernier' => 'poslednji poslednja poslednje', 'plus' => 'vise', 'moins' => 'manje', 'jeune' => 'mlad mlada mlado mladi mlade mladih', 'vieux' => 'star stara staro stari stare starih stariji starija starije', 'France' => 'francusku',
];
// des mots serbes qui sont aussi des mots d'une autre langue (« brak » : manque, en polonais ; « s » : l'anglais « Jean's » ; « star » ; « datum ») : traduits
// à la fin des tournures, mais ils ne font pas reconnaître le serbe
$shared = array_flip(explode(' ', 'ne s sa za po pre do sta ko kom kim bi ali sem oko kod nam jos samo onda tada postoji postoje vec reci recite kazi navedi prikazi znati svoj svoja svoje svog svoga svojoj svom svojim svojih svoji svoju sva sve'
    . ' mene meni ja dana dani dob dobi star stara staro stari stare starih mlad mlada mlado mladi mlade mladih mladici vise oca moga prvi prva prvo prvog prvom prve prvu brak braku datum datumu datumi grad grada gradu gradovi selo sela veze vezi veza udaja udaje udaji udana udane osobe'
    . ' mama mame mami mamu mamom mati tata tate tati tatu tatom sine sina sinu sinom bratu bratom brace braci deci deteta dedi baki bake baba babe babi babu babom zeni zenili zenski teca tece tetak zet zeta zetu zetom tast tasta tastu tastom dever devera punca punac strina strica partnera potomka potomkom osobom popis popisa posao posla poslovi'
    . ' francusku duplikat mrtav mrtva mrtve ziv ziva zivi zive sezona sezone generacija generacije generaciji tokom sada trenutno stradao stradala stradali njegov njegova njegovo njegovi njegove njegovih njen njena njeno njeni njene njenih njihov njihova njihovi njihove njihovih'));
$soft = []; $strong = [];
foreach ($words as $fr => $forms) {
    $all = explode(' ', $forms); $w = array_filter($all, static fn($x) => isset($shared[$x]));
    if ($w) { $soft[] = ['(?:' . implode('|', $w) . ')', $fr]; }
    $strong[$fr] = implode(' ', array_diff($all, $w));
}
// tous les mots de parenté, à toutes les formes ; $dia : les mêmes, avec ou sans accents (« prepare » lit la question telle qu'elle est écrite)
$kin = '(?:' . implode('|', array_map(static fn($k) => str_replace(' ', '|', $words[$k]), ['enfants', 'fils', 'filles', 'petits-enfants', 'petits-fils', 'petites-filles', 'arrière-petits-enfants', 'arrière-petits-fils', 'arrière-petites-filles', 'parents', 'pères', 'mères',
    'grands-pères', 'grands-mères', 'arrière-grands-pères', 'arrière-grands-mères', 'frères', 'sœurs', 'demi-frères', 'demi-sœurs', 'conjoints', 'mari', 'épouse', 'oncles', 'oncles paternels', 'oncles maternels', 'tantes', 'neveux', 'nièces', 'cousins', 'cousines', 'beaux-pères', 'belles-mères', 'beaux-frères',
    'belles-sœurs', 'gendres', 'belles-filles', 'parrains', 'marraines', 'filleuls', 'ancêtres', 'descendants'])) . '|kumovi|kumova|zene)';
$dia = static fn(string $s): string => strtr($s, ['c' => '[cčć]', 's' => '[sš]', 'z' => '[zž]', 'd' => '[dđ]']);

// ── les deux écritures
$toLat = ['А' => 'A', 'Б' => 'B', 'В' => 'V', 'Г' => 'G', 'Д' => 'D', 'Ђ' => 'Đ', 'Е' => 'E', 'Ж' => 'Ž', 'З' => 'Z', 'И' => 'I', 'Ј' => 'J', 'К' => 'K', 'Л' => 'L', 'Љ' => 'Lj', 'М' => 'M', 'Н' => 'N', 'Њ' => 'Nj', 'О' => 'O', 'П' => 'P', 'Р' => 'R', 'С' => 'S', 'Т' => 'T', 'Ћ' => 'Ć', 'У' => 'U', 'Ф' => 'F', 'Х' => 'H', 'Ц' => 'C', 'Ч' => 'Č', 'Џ' => 'Dž', 'Ш' => 'Š'];
foreach ($toLat as $c => $l) { $toLat[mb_strtolower($c)] = mb_strtolower($l); }
/** un nom en lettres latines (avec ou sans accents), en minuscules → les graphies cyrilliques possibles (« s » sans accent : с ou ш), 48 au plus */
$toCyr = static function (string $w): array {
    static $one = ['a' => 'а', 'b' => 'б', 'v' => 'в', 'g' => 'г', 'đ' => 'ђ', 'e' => 'е', 'ž' => 'ж', 'i' => 'и', 'j' => 'ј', 'k' => 'к', 'l' => 'л', 'm' => 'м', 'n' => 'н', 'o' => 'о', 'p' => 'п', 'r' => 'р', 't' => 'т', 'ć' => 'ћ', 'u' => 'у', 'f' => 'ф', 'h' => 'х', 'č' => 'ч', 'š' => 'ш', '-' => '-', "'" => "'"],
        $many = ['lj' => ['љ'], 'nj' => ['њ'], 'dž' => ['џ'], 'dj' => ['ђ', 'дј'], 'dz' => ['џ', 'дз'], 'd' => ['д', 'ђ'], 'c' => ['ц', 'ч', 'ћ'], 's' => ['с', 'ш'], 'z' => ['з', 'ж']];
    $out = [''];
    if (!preg_match_all('/lj|nj|d[žjz]|./u', $w, $m)) { return []; }
    foreach ($m[0] as $x) {
        $to = isset($one[$x]) ? [$one[$x]] : ($many[$x] ?? null);
        if ($to === null) { return []; }
        if (count($out) * count($to) > 48) { $to = [$to[0]]; }
        $next = []; foreach ($to as $t) { foreach ($out as $o) { $next[] = $o . $t; } } $out = $next;
    }
    return $out;
};

/**
 * Les formes de base possibles d'un nom décliné, en lettres latines et en minuscules, la plus probable d'abord : [[forme, sorte], …]
 * (« m » : masculin ou neutre ; « f » : en -a ; « a » : adjectif, « Novi » ; « p » : une famille, « Petrovići »).
 */
$undo = static function (string $w): array {
    static $ends = [
        'ovima' => [['', 'p']], 'evima' => [['', 'p']], 'ovi' => [['', 'p'], ['o', 'p']], 'evi' => [['', 'p'], ['e', 'p']], 'ova' => [['', 'p']], 'eva' => [['', 'p']], 'ove' => [['', 'p']], 'eve' => [['', 'p']], 'aca' => [['ci', 'm']],
        'ama' => [['a', 'f'], ['e', 'm']], 'ima' => [['', 'p'], ['i', 'm'], ['a', 'm']], 'oga' => [['i', 'a'], ['o', 'a']], 'ome' => [['i', 'a'], ['o', 'a']], 'og' => [['i', 'a'], ['o', 'a'], ['', 'a']], 'oj' => [['a', 'a']], 'im' => [['i', 'a'], ['', 'a']], 'ih' => [['i', 'a'], ['', 'a']],
        'jem' => [['', 'm']], 'om' => [['', 'm'], ['a', 'f'], ['o', 'm'], ['i', 'a'], ['e', 'm']], 'em' => [['', 'm'], ['e', 'm']],
        'ci' => [['ka', 'f'], ['k', 'p'], ['ca', 'f'], ['c', 'p']], 'zi' => [['ga', 'f'], ['g', 'p'], ['za', 'f']], 'si' => [['ha', 'f'], ['sa', 'f']],
        'u' => [['', 'm'], ['o', 'm'], ['e', 'm'], ['a', 'f']], 'a' => [['', 'm'], ['o', 'm'], ['e', 'm']], 'e' => [['a', 'f'], ['', 'm'], ['e', 'm']], 'i' => [['a', 'f'], ['', 'p'], ['e', 'm']], 'o' => [['a', 'f'], ['', 'm']],
        'ja' => [['', 'm']], 'ju' => [['', 'm']], 'je' => [['', 'm']],
    ];
    $c = [];
    foreach ($ends as $e => $bases) {
        if (!str_ends_with($w, $e) || mb_strlen($w) - mb_strlen($e) < 2) { continue; }
        $stem = mb_substr($w, 0, mb_strlen($w) - mb_strlen($e));
        if ($e === 'u' && str_ends_with($stem, 'c')) { $bases = array_reverse($bases); } // « Milicu » : Milica, avant le nom de famille « Milić »
        foreach ($bases as [$b, $kind]) { if ($stem . $b !== $w) { $c[$stem . $b] ??= [$stem . $b, $kind]; } }
        // la voyelle qui tombe : « Petra » → Petar, « Čačku » → Čačak, « Leskovcu » → Leskovac, « Šapcu » → Šabac ; « Pavla » → Pavao
        if (in_array($e, ['a', 'u', 'om', 'em', 'e', 'i', 'ima', 'ov', 'ev'], true) && preg_match('/^(.*[^aeiou])([^aeiouj])$/u', $stem, $m)) {
            $c[$m[1] . 'a' . $m[2]] ??= [$m[1] . 'a' . $m[2], 'm'];
            if ($m[2] === 'c' && str_ends_with($m[1], 'p')) { $x = substr($m[1], 0, -1) . 'bac'; $c[$x] ??= [$x, 'm']; }
            if ($m[2] === 'l') { $c[$m[1] . 'ao'] ??= [$m[1] . 'ao', 'm']; }
        }
    }
    return array_values($c);
};
/** « Đorđe », « Djordje », « Dordje » : les deux façons d'écrire đ, sans accents, l'une pour l'autre */
$dj = static function (string $f): array {
    $o = [str_replace('dj', 'd', $f)];
    $parts = explode('d', $o[0]); $n = count($parts) - 1; if ($n < 1 || $n > 3) { return $o; }
    for ($i = 1; $i < (1 << $n); $i++) { $s = $parts[0]; for ($k = 0; $k < $n; $k++) { $s .= (($i >> $k) & 1 ? 'dj' : 'd') . $parts[$k + 1]; } $o[] = $s; }
    return $o;
};
$exact = false; // pendant « prepare » : $isName ne dit oui qu'à un mot écrit comme dans la base (name_forms se tait)
/** toutes les façons d'être un nom de la base : [[forme telle que la base l'écrit (à la casse près), sorte], …] ; « n » = déjà la forme de base */
$options = static function (string $w, callable $isName) use ($toLat, $toCyr, $undo, $dj): array {
    $low = mb_strtolower($w); $cyr = (bool) preg_match('/\p{Cyrillic}/u', $w); $lat = $cyr ? strtr($low, $toLat) : $low;
    if (mb_strlen($lat) < 2) { return []; }
    $title = static fn(string $s): string => mb_convert_case($s, MB_CASE_TITLE);
    $find = static function (string $l) use ($isName, $cyr, $toCyr, $dj, $title): ?string {
        $latin = array_unique([$l, ...(str_contains($l, 'd') || str_contains($l, 'đ') ? $dj(str_replace('đ', 'd', $l)) : [])]);
        $try = $cyr ? [...$toCyr($l), ...$latin] : [...$latin, ...$toCyr($l)];
        foreach ($try as $x) { if ($x !== '' && $isName($title($x))) { return $title($x); } }
        return null;
    };
    $o = [];
    if ($isName($w)) { $o[] = [$w, 'n']; } elseif (($x = $find($lat)) !== null) { $o[] = [$x, 'n']; }
    foreach ($undo($lat) as [$b, $kind]) { if (mb_strlen($b) >= 2 && ($x = $find($b)) !== null) { $o[] = [$x, $kind]; } }
    return $o;
};
/** les autres formes de base d'un nom (sans accents), pour le moteur : les mêmes tables, dans les deux écritures */
$nameForms = static function (string $f) use (&$exact, $undo, $toLat, $toCyr, $dj): array {
    if ($exact || mb_strlen($f) < 3) { return []; }
    $l = preg_match('/\p{Cyrillic}/u', $f) ? strtr($f, $toLat) : $f; $o = [];
    foreach ([[$l, 'n'], ...$undo(strtr($l, ['č' => 'c', 'ć' => 'c', 'š' => 's', 'ž' => 'z', 'đ' => 'd']))] as [$b]) {
        $b = strtr($b, ['č' => 'c', 'ć' => 'c', 'š' => 's', 'ž' => 'z', 'đ' => 'd']);
        if (strlen($b) < 2) { continue; }
        array_push($o, $b, ...(str_contains($b, 'd') ? $dj($b) : []), ...$toCyr($b));
    }
    return array_values(array_unique($o));
};

/** la question remise au propre avant la lecture : noms à la forme de base, lettres latines, ékavien, petits mots retirés, années, ordre des mots */
$prepare = static function (string $q, callable $isName) use (&$exact, $options, $toLat, $numbers, $ordinals, $words, $kin, $dia): string {
    $numbers += ['tri' => 3, 'pet' => 5, 'sto' => 100]; // aussi des mots français, anglais, italiens : lus ici, sans faire reconnaître la langue
    $re = static fn(string $p, $r, string $s): string => (string) (is_string($r) ? preg_replace($p, $r, $s) : preg_replace_callback($p, $r, $s));
    static $vocab = null; $vocab ??= array_flip(explode(' ', implode(' ', $words)));
    $K = $dia($kin); $W = '(?<![\p{L}\p{N}])'; $Z = '(?![\p{L}\p{N}])';
    $q = strtr($q, ['ǆ' => 'dž', 'ǅ' => 'Dž', 'Ǆ' => 'Dž', 'ǉ' => 'lj', 'ǈ' => 'Lj', 'Ǉ' => 'Lj', 'ǌ' => 'nj', 'ǋ' => 'Nj', 'Ǌ' => 'Nj', "c\u{30C}" => 'č', "c\u{301}" => 'ć', "s\u{30C}" => 'š', "z\u{30C}" => 'ž', "C\u{30C}" => 'Č', "C\u{301}" => 'Ć', "S\u{30C}" => 'Š', "Z\u{30C}" => 'Ž']);
    // « ХIХ », « ХХ » tapés avec un Х cyrillique → XIX, XX
    $q = $re('/(?<![\p{L}\p{N}])(?=[XIVivxх]*[Хх])[ХхXxIiVv]{2,}(?![\p{L}\p{N}])/u', static fn($m) => strtoupper(strtr($m[0], ['Х' => 'X', 'х' => 'X'])), $q);
    $plain = static fn(string $w): string => qi_fold(strtr($w, $toLat));

    // « u Lille-u », « Jean-a Durand-a » : la fin du cas derrière un trait d'union (un nom étranger)
    $q = $re('/(?<![\p{L}\p{N}-])(\p{Lu}[\p{L}\']*(?:-\p{Lu}[\p{L}\']*)*)-(?:a|u|om|em|e|i|ovi|ova|ove|ovih|evi|eva|а|у|ом|ем|е|и|ови|ова|ове)(?![\p{L}-])/u', static fn($m) => $isName($m[1]) ? $m[1] : $m[0], $q);

    // ── les noms de la base, remis à la forme de base, dans l'écriture de la base (« Јована Петровића » → « Jovan Petrović »)
    $N = '\p{Lu}[\p{L}\']*(?:-\p{Lu}[\p{L}\']*)*';
    $exact = true;
    try {
        $all = static function (string $w) use ($options, $isName): array { // un nom composé : chaque morceau
            if (!str_contains($w, '-')) { return $options($w, $isName); }
            $out = [''];
            foreach (explode('-', $w) as $p) { $o = $options($p, $isName); if (!$o) { return []; } $out[] = $o[0]; }
            return [[implode('-', array_column(array_slice($out, 1), 0)), array_filter(array_slice($out, 1), static fn($x) => $x[1] !== 'n') ? 'm' : 'n']];
        };
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])' . $N . '(?: ' . $N . ')*(?![\p{L}\p{N}])/u', static function ($m) use ($all, $q, $vocab, $plain, $kin) {
            $ws = explode(' ', $m[0][0]); $at = $m[0][1]; $head = '';
            if (trim(substr($q, 0, $at)) === '' && isset($vocab[$plain($ws[0])]) && !isset($ws[2])) { $head = array_shift($ws) . ' '; if (!$ws) { return $m[0][0]; } } // « Deca Petra », « Sin Jovana »
            $opt = array_map($all, $ws); $last = count($ws) - 1; $end = $opt[$last];
            $undeclined = $end && $end[0][1] === 'n'; $kinds = array_column($end, 1);
            $masc = $last > 0 && $end && (!$undeclined ? (bool) array_intersect(['m', 'a'], $kinds) : false);
            // « deca Jovana » (un seul mot après un mot de parenté ou « od », « iz ») : le génitif de Jovan, avant le prénom Jovana
            $gen = (bool) preg_match('/(?<![\p{L}])(?:' . $kin . '|od|iz|kod|bez|posle|pre|smrti|rodenja|vencanja) \|$/u', $plain(rtrim(substr($q, 0, $at) . $head) . ' |'));
            $pick = static function (array $o, string $w, bool $isLast) use ($masc, $undeclined, $last, $gen): string {
                if (!$o) { return $w; }
                $by = static function (string $kinds) use ($o): ?string { foreach (str_split($kinds) as $k) { foreach ($o as [$f, $kind]) { if ($kind === $k) { return $f; } } } return null; };
                if ($isLast) { return ($last === 0 && $gen && preg_match('/[aа]$/u', $w) ? $by('m') : null) ?? $by('n') ?? $o[0][0]; }
                if ($masc) { return $by('m') ?? $by('n') ?? $o[0][0]; }
                return $by('n') ?? ($undeclined ? $by('f') : null) ?? $o[0][0];
            };
            $out = []; foreach ($ws as $i => $w) { $out[] = $pick($opt[$i], $w, $i === $last); }
            // « Petrovići », « Durandovi » : la famille
            $fam = $last === 0 && $end && !$undeclined && $end[0][1] === 'p' && preg_match('/(?:[иi]|[оo][вv][иiаa])$/u', $ws[0]);
            return $head . ($fam ? 'les ' : '') . implode(' ', $out);
        }, $q, -1, $n, PREG_OFFSET_CAPTURE);
        // « Petrova deca », « Marijin muž », « Lukini roditelji » → « deca Petar », « muž Marija »
        $q = (string) preg_replace_callback('/(?<![\p{L}-])(\p{Lu}\p{L}+?)([oеeо][vв]|[iи][nн])(?:a|o|i|e|u|og|oga|om|oj|im|ih|а|о|и|е|у|ог|ој|их)?\s+(\p{Ll}+)(?![\p{L}])/u', static function ($m) use ($options, $isName, $plain, $kin) {
            if (!preg_match('/^' . $kin . '$/', $plain($m[3])) || $isName(explode(' ', $m[0])[0])) { return $m[0]; }
            $in = (bool) preg_match('/[iи]/u', $m[2]); $stem = (string) preg_replace(['/č$/u', '/ч$/u'], ['c', 'ц'], $m[1]); $cyr = (bool) preg_match('/\p{Cyrillic}/u', $stem);
            foreach ($in ? [$stem . ($cyr ? 'а' : 'a')] : [$stem, $stem . ($cyr ? 'о' : 'o'), $stem . ($cyr ? 'е' : 'e'), $stem . ($cyr ? 'а' : 'a')] as $x) { foreach ($options($x, $isName) as [$f, $kind]) { if ($kind === 'n' || !$in && str_ends_with($plain($x), 'a') && $kind === 'm') { return $m[3] . ' ' . $f; } } }
            return $m[0];
        }, $q);
    } finally { $exact = false; }

    // ── le reste en lettres latines (un nom de la base garde son écriture)
    $q = $re('/\p{L}*\p{Cyrillic}[\p{L}\']*/u', static function ($m) use ($isName, $toLat, $vocab, $plain) {
        if (preg_match('/^\p{Lu}/u', $m[0]) && !isset($vocab[$plain($m[0])]) && $isName($m[0])) { return $m[0]; }
        return strtr($m[0], $toLat);
    }, $q);
    // sans accents : « rodjen », « izmedju » ; « što » = šta (sans accents, « sto » est aussi 100)
    $q = $re('/(?<=[Rr]o|[Mm]e|[Nn]a|[Ll]a|[Ll]e|[Gg]ra|[Tt]u|[Vv]o|[Gg]o|(?<!\p{L})[Rr]a)dj(?=\p{Ll})(?!\p{L}*\p{Lu})/u', static fn() => 'đ', $q);
    $q = $re("/$W(?:što|sto(?=\\s+(?:je|su|se|mi|ti|zna|znaš|znas)$Z))$Z/iu", 'šta', $q);
    // iékavien et croate → ékavien et serbe
    foreach (['netko' => 'neko', 'nitko' => 'niko', 'tko' => 'ko', 'gdje' => 'gde', 'dvije' => 'dve', 'prije' => 'pre', 'poslije' => 'posle', 'tijekom' => 'tokom', 'nakon' => 'posle', 'tijeku' => 'toku', 'ovdje' => 'ovde', 'točno' => 'tačno', 'najdulje' => 'najduže', 'dulje' => 'duže', 'obitelj' => 'porodica', 'obitelji' => 'porodice', 'obiteljima' => 'porodicama', 'otprije' => 'pre',
        'tašta' => 'punica', 'tašte' => 'punice', 'tašti' => 'punici', 'taštu' => 'punicu', 'taštom' => 'punicom', 'otadžbinu' => 'domovinu'] as $a => $b) { $q = $re("/$W" . $a . "$Z/iu", $b, $q); }
    foreach (['djec' => 'dec', 'dječ' => 'deč', 'dijete' => 'dete', 'djetet' => 'detet', 'vjenča' => 'venča', 'vjenca' => 'venca', 'vijek' => 'vek', 'stoljeć' => 'stoleć', 'stoljec' => 'stolec', 'mjesec' => 'mesec', 'mjest' => 'mest', 'vrijem' => 'vrem', 'živje' => 'žive', 'zivje' => 'zive', 'djedov' => 'dedov', 'djed' => 'ded',
        'djevoj' => 'devoj', 'djever' => 'dever', 'nasljedn' => 'nasledn', 'posljednj' => 'poslednj', 'prosječ' => 'proseč', 'prosjec' => 'prosec', 'prosjek' => 'prosek', 'svjetsk' => 'svetsk', 'čovjek' => 'čovek', 'covjek' => 'covek', 'ljekar' => 'lekar', 'liječni' => 'lekar', 'htje' => 'hte', 'vidje' => 'vide', 'općin' => 'opštin',
        'obiteljsk' => 'porodičn', 'porijekl' => 'porekl', 'slijede' => 'slede', 'umrije' => 'umre', 'španjolsk' => 'špansk'] as $a => $b) { $q = $re("/(?<![\\p{L}])((?:pra|pro|do|pre|po|ra|na|od|naj|bez)?)" . $a . '/iu', static fn($m) => $m[1] . $b, $q); }
    $q = $re("/$W((?:do|pre|po|pro|na)?)živio$Z/iu", '$1živeo', $q); $q = $re("/$W((?:do|pre|po|pro|na)?)zivio$Z/iu", '$1ziveo', $q);
    $q = $re("/{$W}naš(a|e|i|ih|eg|em|oj|u|im|ima)?$Z/iu", static fn($m) => 'moj' . ($m[1] ?? ''), $q);

    // « Ko mi je otac? », « Kad mi je umro deda? » : « mi » veut dire « mon, ma, mes »
    $q = $re("/^(\\W*(?:ko|gde|kad|kada|koliko|koji|koja|koje|šta|kako)$Z(?:\\s+\\p{L}+){0,3}?)\\s+mi$Z((?:\\s+\\p{L}+){0,4}?)\\s+(?=$K(?:\\s+(?:i|ili)\\s+$K)?\\s*[?.!]*\\s*\$)/iu", '$1$2 moji ', $q);

    // ── les petits mots de la phrase (« je », « su », « se »…), et la politesse
    $q = $re('/,?\s*' . $W . '(?:molim(?:\s+(?:te|vas))?)' . $Z . ',?/iu', ' ', $q);
    $q = $re('/^\s*(?:a\s+)?(?:da\s+li|je\s+li|jel|jesu\s+li|jeste?\s+li)\s+/iu', '', $q);
    $q = $re('/^\s*(?:možeš|mozes|možete|mozete|hoću|hocu|želim|zelim|voleo\s+bih|volela\s+bih)\s+(?:li\s+)?(?:mi\s+)?(?:da\s+)?/iu', '', $q);
    $q = $re("/$W(?:je|jesu|su|se|sam|smo|ste|si|li|beše|bese|biti|bude|budu|to|ta|on|ona|oni|one|ono)$Z/iu", static fn($m) => preg_match('/^\p{Lu}/u', $m[0]) && mb_strtoupper($m[0]) !== $m[0] && $isName($m[0]) ? $m[0] : (preg_match('/^(?:on|ona|oni|one|ono|to|ta)$/iu', $m[0]) ? ' ' : ' '), $q);
    $q = $re("/$W(?:bio|bila|bilo|bili|bile)$Z(?!\\s+(?:\\d|dvadeset|trideset|osamnaest|petnaest|šesnaest|dvanaest|deset|sto|pedeset|četrdeset))/iu", ' ', $q);
    $q = trim($re('/\s+/u', ' ', $q));

    // ── les années, les décennies, les âges
    $q = $re('/(?<!\d)(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})\.?(?!\d)(?:\s*(?:godine|god\.|g\.))?/iu', '$1/$2/$3', $q); // « 7. 5. 1950. »
    $num = static function (string $w) use ($numbers): ?int { return $numbers[qi_fold($w)] ?? null; };
    $tens = $dia('dvadeset|trideset|cetrdeset|pedeset|sezdeset|sedamdeset|osamdeset|devedeset'); $ones = $dia('dva|dve|tri|cetiri|pet|sest|sedam|osam|devet');
    $q = $re("/$W($tens)\\s*(?:i\\s+)?($ones|jedan|jedna|jednu|jedno|jedne)$Z/iu", static fn($m) => (string) ($num($m[1]) + ($num($m[2]) ?? 1)), $q);
    $roman = ['XVI' => 16, 'XVII' => 17, 'XVIII' => 18, 'XIX' => 19, 'XX' => 20, 'XXI' => 21];
    $ten = static function (string $w): int { foreach (['dvadeset' => 20, 'trideset' => 30, 'cetrdeset' => 40, 'pedeset' => 50, 'sezdeset' => 60, 'sedamdeset' => 70, 'osamdeset' => 80, 'devedeset' => 90, 'deset' => 10] as $s => $n) { if (str_starts_with(qi_fold($w), $s)) { return $n; } } return 0; };
    // « pedesetih godina 19. veka », « 50-ih godina XIX veka », « u devetnaestom veku » → « 1850-ih » ; sans siècle : le 20e
    $q = $re("/$W(?:($tens|deset)(?:ih|im|ima|e(?=\\s+godine\\s+\\S+\\s+(?:vek|stole)))|(\\d)0-?(?:ih|tih|im|tim|e|te))\\s*(?:godin(?:a|ama|e)(?:\\s+(?:(XVIII|XVII|XVI|XIX|XXI|XX)|(\\d{1,2})|(\\p{L}{6,12}(?:og|oga)|pro[sš]log))\\.?\\s*(?:vek(?:a)?|stole[cć]a))|(?=\\s*[?.!,]?\\s*\$)|(?=godin(?:a|ama))(?!\\S+\\s+(?:starosti|života)))(?:\\s*godin(?:a|ama))?/iu", static function ($m) use ($ten, $roman, $ordinals) {
        $d = ($m[2] ?? '') !== '' ? 10 * (int) $m[2] : $ten($m[1] ?? ''); $o = qi_fold($m[5] ?? '');
        $c = ($m[3] ?? '') !== '' ? $roman[strtoupper($m[3])] : (($m[4] ?? '') !== '' ? (int) $m[4] : ($o === '' || $o === 'proslog' ? 20 : ($ordinals[$o] ?? 0)));
        return $c >= 11 && $c <= 21 && $d ? (($c - 1) * 100 + $d) . '-ih' : $m[0];
    }, $q);
    $q = $re('/(?<!\d)(\d{3}0)\s?-?\s?(?:ih|tih|im|tim|te|e)(?:\s+godin(?:a|ama|e))?(?![\p{L}])/iu', '$1-ih', $q);
    $q = $re('/(?<!\d)(\d{4})\.?\s*(?:godi[sš]te|godi[sš]ta)(?![\p{L}])/iu', 'rođeni $1', $q);
    $q = $re('/(?<!\d)(\d{4})(?:\.|-(?:e|te|ta|toj|oj|u|tu))?\s*(?:godin(?:a|e|i|u|om)|god\.?|g\.)(?![\p{L}\p{N}])/iu', '$1', $q);
    $q = $re('/(?<!\d)(\d{4})\.(?!\d)/u', '$1', $q);
    $q = $re('/(?<![\p{L}])(?:godine|godini|godinu)\s+(?=\d{4}(?!\d))/iu', '', $q);
    $q = $re("/$W(?:tri|pet|sto)$Z/u", static fn($m) => (string) $numbers[$m[0]], $q);
    // « pre 100 godina » : il y a 100 ans ; « pre 20. godine (života) », « u 20. godini » : un âge ; « pre dvadesete »
    $ordTen = static fn(string $w): string => $re("/^($tens)(?:e|te|oj|toj|u|tu)$/iu", static fn($m) => $ten($m[1]) . '.', $w);
    $q = $re("/$W(?:$tens)(?:e|oj|u)$Z/iu", static fn($m) => $ordTen($m[0]), $q);
    $q = $re("/$W(\\p{L}{3,12})(?=\\s+godin(?:a|e)$Z)/iu", static fn($m) => ($a = $num($m[1])) !== null ? (string) $a : $m[0], $q);
    $q = $re("/{$W}pre\\s+koliko\\s+godina$Z/iu", 'kada', $q);
    $q = $re("/{$W}pre\\s+(?:(više\\s+od|vise\\s+od|preko|najmanje|bar)|(manje\\s+od)|(?:oko|skoro|gotovo|otprilike|približno|priblizno|nekih))\\s+(\\d{1,3})\\s+godin(?:a|e)$Z/iu", static fn($m) => ($m[1] !== '' ? 'pre ' : ($m[2] !== '' ? 'posle ' : 'oko ')) . ((int) date_ici('Y') - (int) $m[3]), $q);
    $q = $re("/{$W}(?:(?:u|za|tokom)\\s+)?(?:pos?lj?ednj|zadnj|protekl)(?:ih|e)\\s+(\\d{1,3})\\s+godin(?:a|e)$Z/iu", static fn($m) => 'posle ' . ((int) date_ici('Y') - (int) $m[1]), $q);
    $q = $re("/{$W}pre\\s+(\\d{1,3})\\s+godin(?:a|e)$Z(?!\\s+(?:starosti|života|zivota))/iu", static fn($m) => 'u ' . ((int) date_ici('Y') - (int) $m[1]), $q);
    $q = $re("/{$W}pre\\s+(?:svoj(?:e|ih|oj)\\s+)?(?:navršen\\p{L}*\\s+|navrsen\\p{L}*\\s+)?(\\d{1,3})\\.(?:\\s*godin(?:e|a))?(?:\\s+(?:života|zivota|starosti))?(?!\\s*\\p{L}*\\s*(?:vek|stole))/iu", 'mlađi od $1 godina', $q);
    $q = $re("/{$W}posle\\s+(?:svoj(?:e|ih|oj)\\s+)?(?:navršen\\p{L}*\\s+|navrsen\\p{L}*\\s+)?(\\d{1,3})\\.(?:\\s*godin(?:e|a))?(?:\\s+(?:života|zivota|starosti))?(?!\\s*\\p{L}*\\s*(?:vek|stole))/iu", 'stariji od $1 godina', $q);
    $q = $re("/{$W}(?:u|sa|s)\\s+(?:svojoj\\s+)?(\\d{1,3})\\.\\s*godini(?:\\s+(?:života|zivota))?$Z/iu", 'sa $1 godina', $q);
    // « doživeo 90 godina », « živeo preko 60 godina » → « umro stariji od 90 godina »
    $q = $re("/{$W}(?:do|po|na|pro)?[žz]iv(?:eo|ela|eli|ele)\\s+(?:(?:više|vise|duže|duze|preko)\\s*(?:od|do)?\\s+)?(\\d{1,3})\\s+godina?$Z/iu", 'umro stariji od $1 godina', $q);

    // ── l'ordre des mots
    $q = $re('/(?<![\p{L}])rat(u|a|om)?\s+u\s+Al[žz]iru(?![\p{L}])/iu', static fn($m) => 'alžirski rat', $q);
    $q = $re('/(?<![\p{L}])Francusk(\p{L}{1,3})(?=\s+(?:revolucij|carstv|rat))/u', 'francusk$1', $q);
    // « u gradu Lille », « u departmanu Nord » → « u Lille »
    $q = $re('/(?<=[uU]\s)(?:gradu|mestu|selu|opštini|opstini|departmanu|okrugu|oblasti|pokrajini|regiji|regionu|parohiji)\s+(?=\p{Lu})/u', '', $q);
    // « prosečna starost žena pri venčanju » → « prosečna starost pri venčanju žena »
    $q = $re('/(prose[čc]n\p{L}{1,2}\s+(?:starost|dob)\p{L}?)\s+((?:odraslih\s+)?(?:žena|zena|mu[šs]karaca|predaka|odraslih|ljudi|potomaka))\s+((?:pri|prilikom|u\s+trenutku|na|u\s+vreme)\s+(?:(?:prvom|sklapanju|stupanju\s+u|ro[đd]enju\s+prvog)\s+)?\p{L}+)/iu', static fn($m) => $m[1] . ' ' . $m[3] . ' ' . preg_replace('/(?<![\p{L}])[žz]ena$/iu', 'žene', $m[2]), $q);
    $q = $re('/(?<=\svek|\svijek|života|zivota|starost|\sdob|smrti|\sbroj)\s+[žz]ena(?=\s*(?:[?.!]|$|u\s|rođen|roden|pri\s|pre\s|posle\s))/iu', ' žene', $q);
    $my = '(?:moj|moja|moje|moji|mojih|mog|moga|mojeg|mojoj|moju|mom|mome|mojim|mojima)';
    // « koliko dece ima moja sestra », « deca moje sestre » → « deca od moje sestre » ; « imam li braće », « koliko imam unuka » → « moja braća »
    $q = $re("/$W($K)\\s+(?:ima(?:o|la|li|le|ju)?\\s+)?($my)\\s+(?=(?:\\p{L}+\\s+)?$K$Z)/iu", '$1 od $2 ', $q);
    // « koliko dece ima moja sestra » → « deca od moja sestra » : la réponse donne le nombre ; avec « combien », le moteur lirait « mes enfants »
    $q = $re("/{$W}koliko\\s+($my\\s+$K)\\s+ima(?:o|la|li|le|ju)?\\s+($K)$Z/iu", '$2 od $1', $q);
    $q = $re("/{$W}koliko\\s+(?=$K\\s+od\\s+$my\\s)/iu", '', $q);
    $q = $re("/$W(koliko\\s+)?(?:imam|imamo)\\s+(?:ukupno\\s+)?(?=(?:\\p{L}+\\s+)?$K$Z)/iu", static fn($m) => ($m[1] ?? '') . 'moji ', $q);
    $q = $re("/$W(koliko\\s+)((?:\\p{L}+\\s+)?$K(?:\\s+i\\s+$K)?)\\s+(?:imam|imamo)$Z/iu", '$1moji $2', $q);
    // « Petrus Mazaud imao decu? » → « deca Petrus Mazaud »
    $q = $re("/^($N(?: $N)*)\\s+(?:ima(?:o|la|li|le|ju)?)\\s+(?:nek\\p{L}+\\s+)?($K(?:\\s+(?:i|ili)\\s+$K)?)(?=\\s*[?.!]*\\s*\$)/u", '$2 $1', $q);
    // « Kako je Paul Mazaud povezan sa mnom? » → « moja veza sa Paul Mazaud »
    $q = $re("/^(?:kako\\s+)?($N(?: $N)*)\\s+(?:povezan\\p{L}?|u\\s+srodstvu|u\\s+rodu|rod)\\s+(?:sa|s)\\s+mnom$Z/iu", 'moja veza sa $1', $q);
    return trim($re('/\s+/u', ' ', $q));
};

return [
    'name' => 'serbe',
    // ce que lisent « prepare » et les tournures et qui n'est pas dans « words » : iékavien, croate, sans accents (« rodjen »), puis les mots cyrilliques qui ne sont que serbes
    'markers' => 'tko gdje koliko nesto dugo stablu stabla stablo kakvom kakvoj umro umrla umrli umrle rodjen rodjena rodjeni rodjene rodjeno rodjenih rodjenja rodjenje rodjenju rodjaci rodjaka rodjak izmedju takodje nadji pronadji djeca djece djeci djecu djetetom dijete djeteta djetetu vijek vijeka vijeku stoljece'
        . ' stoljeca stoljecu mjesec mjeseca mjesecu prije poslije nakon tijekom obitelj obitelji djed djeda djedovi djedova djedu pradjed pradjeda pradjedovi nasljednici vjencan vjencana vjencani vjencane vjencao vjencala vjencali vjencanje vjencanja vjencanju zivio zivjela zivjeli zivjele prosjecna prosjecne'
        . ' prosjecan covjek covjeka ljekar lijecnik muskarci muskaraca najstariji najstarija najstarije najstarijeg najmladi najmlada najmlade najmladji najmladja najduze najvise najcesca najcesce najcesci najcescih najbrojnija najbrojnije najveca najvece najranije najkasnije najdugovecniji najdugovecnija'
        . ' prosecna prosecne prosecnu prosecan prosecno proseku prilikom doziveo dozivela doziveli zove zovu zvao zvala zvali prezime prezimena prezimenom imena svetski svetskog svetskom svetsku ratu ratom groznice groznica otadzbinu poginuo poginuli nedostaje nedostaju nisam mnom istog rodendan rodjendan'
        . ' datuma neozenjen neozenjeni neudata neudate neudatih nevencani dvaput ponovo pricaj ispricaj trazim traziti godinama polubraca kumovi kumova kumove krsni krsna poreklom potice poticu bavio bavila radila kojem kojim kojoj majcinoj oceve ocevoj cukundeda cukunbaba cukundede cukunbabe cukundedovi cukundedova cukunbake sukundeda sukunbaba sukundedovi navrsio napunio'
        . ' veljaci sijecnju ozujku travnju svibnju lipnju srpnju kolovozu rujnu studenom prosincu samci samaca stogodisnjaci stogodisnjak stogodisnjakinje'
        . ' укупно ко кога коме ког какав каква какво какви какве каквих како има имао имала имало имали имале или нико никога али пре након отприлике мога мом моме мени мном момака момак претка претку претке претком потомака потомак потомку потомке потомком мртви мртвих мртве мртав мртва умрлих преминулих умро умрла умрло умрли умрле'
        . ' умрлог преминуо преминула преминули преминуле погинуо погинула погинули погинуле погинулих умирао умирала умирали умирало покопан покопана покопани покопане боравио боравила боравили пребивао пребивала пребивали брак браку бракови бракова погреба век века веку векови векова веком тренутно унук унуку унуком унука унуке унукама'
        . ' праунук праунуку праунука праунуке праунукама тате тати тату маме мамом матере матери бака баке баку баком бакама бабе бабом бабама прабака прабаке прабаки прабаку прабаком прабакама прабабе прабабом прабабама полубрат полубрата парови тетак тетка тетке тетки тетку тетком тетака теткама кумама пунолетни пунолетних први прва прво'
        . ' првог првом прве прву покажите прикажи прикажите наведите реци реците кажите желим видети свог свога свом свега уопште заправо тада онда негде шта када кад где одакле куда зашто из са нису никад никада осим сем после приближно сви све свих свим свима сва сваки свака свако сваког списак списка пописа жене женама женске женских'
        . ' женска женски женско мушкарци мушкараца мушкарац мушкарца мушкарцу мушкарце мушкарцима мушкарцем дечаци дечака дечак момци мушки мушких мушке мушко особе особом особама човек човека човеку преци предака прецима предак предацима потомци потомцима потомства родио родиле крштен крштена крштено крштени крштене крштених крстио'
        . ' крстила крстили венчан венчана венчани венчане венчаних венчао венчала венчали венчале оженио оженили женио удата удате удатих удао удала удале удавала удана удане страдао страдала страдали живео живела живело живели живеле становао становала становали познавао познавала познавали упознао упознала упознали живи живима свадба'
        . ' свадбе свадби свадбу свадбом женидба женидбе женидби смрт смрти сахрана сахране сахрани сахрану датум датума датуми датуму датумима године годином годинама старост старости узраст узраста узрасту доб месец месеца месецу месеци месецима дану данима данас сада деца деце деци децу децом дете детета детету дететом синови синова'
        . ' синовима синове унуци унуцима унучад унучади унуче праунуци праунуцима праунучад праунучади праунуче отац оца оцу оцем оче очеви очева очевима деда деде деди деду дедом дедови дедова дедове дедовима дед деке деку деком прадеда прадеде прадеди прадеду прадедом прадедови прадедова прадедове прадедовима прадед сестре сестром'
        . ' сестара сестрама полусестра полусестре полусестара полусестру полусестри супружник супружника супружници супружнику супружницима муж мужа мужу мужем мужеви мужева супруг жена жени жену женом супруга супругу супруге супрузи супругом теча тече стриц стрица стрицу стрицем стричеви стричева стричеве стричевима стрина стрине стрини'
        . ' стрину братанац братанца братанцу братанци братанце братанаца братанцима синовац синовца синовци братаница братанице братаници братаницу сестричина сестричине сестричини сестричину синовица синовице братучед братучеда братучеди сестрична сестричне сестричну сестрични свекар свекру таст таста тасту тастом тастови пунац пунца'
        . ' пунцу очух очуха очуху свекрва свекрве свекрви свекрву пуница пунице пуници пуницу девер девера деверу девери шурак шурака шураку шураци пашеног пашенога пашенози шогор шогора шогори заова заове заови заову свастици зет зета зету зетом зетови зетова зетове снаха снахе снахи снаху кумче кумчета кумчету кумчад кумчади наследници'
        . ' наследника наследник наследницима сродство сродства сродству веза везе вези везу породица породице породици породицу породицом породицама родбина родбине родбину занат занати заната посао посла послови место места месту местима селима града граду градови градова градовима општина општине сезона сезоне дупликати дупликата'
        . ' дупликат одрасли одраслих одрасле одрасла одраслима више млад млада младо млади младе младих француску моји моја моје мој мојих мојој његов његова његови његове њихов њихова њихови њихове родитељи родитељ рођени рођена рођен рођене рођено рођаци рођак рођака рођакиња рођакиње мајка мајке мајку ћерка ћерке ћерку кћерка кћерке кћи'
        . ' кћери људи који која које којег којој којем којих ујак ујаци ујака ујна браћа браћу браће јесу јел између међу наброј набројте нађи пронађи снаја снаје маћеха животиње занимање занимања сестрић сестрићи нећак нећаци нећакиња нећакиње братић братићи сахрањен сахрањени венчање венчања рођење рођења младићи старији најстарији'
        . ' најстарија најстарије најмлађи најмлађа најчешћа најчешће најчешћи највише највећа највеће најмање најраније најкасније најдуже ожењени ожењен родослову стаблу стабло стабла података презиме презимена презивају презива зове зову звао звала повезани повезан повезана причај испричај просечна просечан просечно просек доживео'
        . ' доживела доживели преживео преживели рату рата рат светски светског светском светска револуцију револуција револуцији домовину грознице грозница истог недостаје недостају фали извора извод тражим тражити разлика колена кумови кумова крсни крсна пореклом бавио бавила радио радила коју стране страни поново пута двапут исти гдје'
        . ' вијек вијека вијеку вијекова дјеца дјеце дјеци дјецу дијете мјесец мјесецу мјесто мјеста прије послије ђед ђеда дјед дједа тко обитељ стољеће стољећу стољећа вјенчан вјенчани вјенчање цара вријеме време животни најчешћих имена имену су колико',
    // des lettres et des débuts de phrase qui ne sont que serbes : « rođen », « Ко је… » ; en cyrillique, jamais avec une lettre ukrainienne, russe, bulgare ou macédonienne
    'detect' => [
        '/(?<![\p{L}])\p{Ll}*đ\p{Ll}*(?![\p{L}])|^\W*(?:Ro|Me|Izme|Na|Prona|Najmla)đ/u' => 1, '/(?<![\p{L}])[uU]\s+\p{Lu}\p{Ll}+(?:u|oj|iji|nji)(?![\p{L}])/u' => 2,
        '/^\W*[ŽžZz]ene\s+\p{Ll}/u' => 1, '/(?<![\p{L}])koliko\s+(?:je\s+|ima(?:m|mo)?\s+)?(?:[žz]ena|sinova|unuka|sestara|bra[ćc]e|osoba|dece|djece)(?![\p{L}])/iu' => 1, '/(?<![\p{L}])od\s+(?:strica|ujaka|tetke)(?![\p{L}])/iu' => 1, '/(?<![\p{L}])mo(?:g|ga|jeg)\s+(?:oca|tate|brata|dede|strica|ujaka|sina|mu[žz]a|supruga|pradede|kuma|tasta|svekra|zeta)(?![\p{L}])/iu' => 2, '/(?<![\p{L}])u\s+(?:stablu|bazi)(?![\p{L}])/iu' => 2, '/\d{3,4}\.?\s+godin[aeu](?![\p{L}])/iu' => 2, '/(?<![\p{L}])koliko\s+dana(?![\p{L}])/iu' => 1, '/(?<![\p{L}])(?:preci|dedovi|pradedovi|zetovi)(?![\p{L}])/iu' => 1, '/^\W*ljudi(?![\p{L}])/iu' => 1, '/^\W*[čc]ij(?:i|a|e|eg)\s/iu' => 1, '/(?<![\p{L}])su\s+(?:povezan[ie]|u\s+(?:srodstvu|rodu))(?![\p{L}])/iu' => 2, '/^\W*ko\s+(?:ima|nema|nije|nisu|živi|zivi|sve|od|još|jos)(?![\p{L}])/iu' => 2, '/(?<![\p{L}])osobe(?![\p{L}])/iu' => 1, // « osobę » : polonais
        '/(?<![\p{L}])u\s+ko(?:m|me|jem|joj)\s+(?:su|je|sam|smo)(?![\p{L}])/iu' => 2, '/^\W*koj(?:i|a|e)\s+(?:je|su)(?![\p{L}])/iu' => 1, '/(?<![\p{L}])moj(?:i|a|e|ih|oj|u)?\s+(?:bake|zet|zetovi|tast|dever|deda|punac)(?![\p{L}])/iu' => 1, '/(?<![\p{L}])po\s+(?:ocu|majci|tati)(?![\p{L}])/iu' => 1,
        '/(?<![\p{L}])(?:još|jos\s+(?:uvek|živ|ziv))/iu' => 1, '/(?<![\p{L}])pre\s+\d{3,4}(?!\d)/iu' => 1, '/(?<![\p{L}])(?:sa\s+imenom|po\s+imenu|sv(?:etsk|jetsk)\p{L}+\s+rat)(?![\p{L}])/iu' => 1, '/(?<![\p{L}])sa?\s+kim(?![\p{L}])/iu' => 2, '/(?<![\p{L}])št[ao](?![\p{L}])/iu' => 1,
        '/^\W*(?:ko|tko|gde|gdje|kada|kad|sta|šta|što)\s+(?:je|su|se|bi|mi|sam|zna[šs]|znate|znamo)(?![\p{L}])/iu' => 2, '/(?:(?<![\p{L}])(?:na|po|iz)?(?:rodj|radj|medj)|mladj)[aeiu]|(?<![\p{L}])prosj?e[čc](?:n|an)|^\W*datum\s+(?:ro(?:đ|d)enja|vj?en[čc]anja|smrti|kr[šs]tenja|sahrane)/iu' => 1, '/^\W*(?:da\s+li|je\s+li|ima\s+li|imaju\s+li|imam\s+li)(?![\p{L}])/iu' => 2,
        '/(?<![\p{L}])\p{Lu}\p{Ll}+(?:ić(?:a|u|em|i|ima)|ић(?:а|у|ем|и|има))(?![\p{L}])/u' => 1, // « Petrovića »
        '/(?<![\p{L}])u\s+\p{Lu}\p{Ll}+[^i\W]i(?![\p{L}])/u' => 1, // « u Kovačici »
        '/^(?!.*[іїєґщюяьйыэёъѓќѕ]).*(?<![\p{L}])\p{Ll}*[јљњђћџ]\p{Ll}*(?![\p{L}])/su' => 2, '/^(?!.*[іїєґщюяьйыэёъѓќѕ]).*(?<![\p{L}])и\p{Ll}*(?![\p{L}])/su' => 1, '/^(?!.*[іїєґщюяьйыэёъѓќѕ]).*\sи\s/su' => 2, // un mot en minuscules : un nom ne dit pas la langue
        '/^(?!.*[іїєґщюяьйыэёъѓќѕ])\P{L}*\p{Lu}\p{Ll}*[јљњђћџ]\p{Ll}*\s+(?:[а-ш]|\d)/su' => 1, '/^(?!.*[іїєґщюяьйыэёъѓќѕ]).*(?<![\p{L}])(?:[Уу]|[Оо]д)\s+\p{Lu}/su' => 1, '/^\W*(?:да|је|јесу|има|имају|имам|имамо)\s+ли\s/iu' => 2, '/\d{3,4}\.\s*годин[аеиу](?!\p{L})/iu' => 2,
        '/^(?!.*(?:[іїєґщюяьйыэёъѓќѕ]|[Чч]отири))(?:\P{L}*\p{Lu}|.*(?<![\p{L}])\p{Ll})(?:\p{Ll}{2,}(?:[аи]ри|[аи]чи|ци)|\p{Ll}ачи)(?![\p{L}])/su' => 1, // « пекари », « војници »
        '/^(?!.*[іїєґщюяьйыэёъѓќѕ])\P{L}*[Кк]ум(?:а|е|у|ом)?\s+(?=\p{Lu}).*[јљњђћџЈЉЊЂЋЏ]/su' => 1, '/(?<![\p{L}])\p{Lu}\p{Ll}+jin\s+mu[žz](?![\p{L}])/u' => 1, // « Кум Јована », « Marijin muž »
    ],
    'rules' => static function (string $Y, string $N, string $months) use ($born, $died, $wed, $rel, $who, $kin, $bro, $sis, $gpa, $gma, $unc, $aunt, $neph, $niece, $pat, $mat, $war, $noDate, $soft): array {
        $E = '\x{E000}.';                                       // un nom ou un lieu mis de côté par le moteur
        $end = '(?=[\s?.!]*$)';
        $sameDay = '(?:na )?(?:istog(?:a)? dana|isti dan|istog(?:a)? datuma|isti datum)';
        $my = '(?:moj(?:a|e|i|ih|eg|oj|u|im|ima)?|mog(?:a)?|mom(?:e)?)';
        $era = '(?= (?:(?:prv|drug)\p{L}{1,3} (?:svetsk|sv)|velik\p{L}{1,3} rat|svetsk\p{L}{1,3} rat|(?:i|ii|1\.?|2\.?) svetsk|francusk|prusk|alzirsk|spansk|revolucij|parisk|napoleon|prv\p{L}{1,3} (?:francusk\p{L}{1,3} )?carstv))';
        $br2 = "(?:$bro i $sis|$sis i $bro)";
        $ofM = 'od (?:mog(?:a)?|mojeg|moj)'; $ofF = 'od moj(?:e|a)';
        $od = "od (?:stric|ujak|ujac|tetk|tetak|tec)\\p{L}*(?:(?:,| i|, i| ili) (?:od )?(?:stric|ujak|ujac|tetk|tetak|tec)\\p{L}*)*"; // « brat od strica, ujaka i tetke »
        return [
            ["(?:$who )?(?:$born )?(?:(?:ima|imaju|slavi|slave) )?(?:rodendan )?$sameDay,? (?:kad(?:a)?|kao|ko)(?: i)? ja(?: $born)?", 'qui est né le même jour que moi'],
            ["(?:$who )?(?:(?:ima|imaju|deli|dele|slavi|slave) )?(?:isti )?rodendan (?:kad(?:a)? i ja|kao (?:i )?ja|sa mnom|kad i moj|kao (?:i )?moj)", 'qui est né le même jour que moi'],
            ["$sameDay (?:kad(?:a)?|kao)(?: i)?(?= $E)", 'le même jour que'], [$sameDay, 'le même jour'],
            // un lien de parenté
            ["(?:koja |kakva |koje |kakvo )?(?:(?:rodbinska|srodnicka|porodicna|krvna|rodbinsko) )?(?:veza|povezanost|srodstvo) izmedu mene (?:i|a)", 'mon lien avec'],
            ["(?:koja |kakva |koje |kakvo )?(?:(?:rodbinska|srodnicka|porodicna|krvna|rodbinsko) )?(?:veza|povezanost|srodstvo) izmedu", 'quel est le lien entre'],
            ["(?:koja |kakva |koje |kakvo )?(?:moj(?:a|e) )?(?:(?:rodbinska|srodnicka|porodicna|krvna|rodbinsko) )?(?:veza|povezanost|srodstvo) (?:sa|s)(?= $E)", 'mon lien avec'],
            ["(?:kako )?(?:povezan(?:i|e)|u srodstvu|u rodu|rod|rodaci)(?= $E(?: $E){0,5} (?:i|sa|s) $E)", 'quel est le lien entre'],
            ["u kakv(?:om|oj) (?:(?:rodbinskom|srodnickom|rodbinskoj|krvnom) )?(?:srodstvu|odnosu|vezi) (?:sa|s)|(?:kako )?(?:povezan(?:a)?|u srodstvu|u rodu|rod|srodnik|srodn(?:a|i)) (?:sa|s)(?= $E)|(?:sta|ko|kakav rod|koji rod|kakav rodak) (?:mi|meni)(?= $E)", 'mon lien avec'],
            ["u kakv(?:om|oj) (?:(?:rodbinskom|srodnickom|rodbinskoj|krvnom) )?(?:srodstvu|odnosu|vezi)(?= $E)", 'quel est le lien entre'],
            // un nom, un prénom (avant « imena », « prezimena »)
            ["(?:kako (?:zove|zovu|zva(?:o|la|lo|li|le))|(?:koje )?(?:ime(?:na)?|prezime(?:na)?))(?= (?:$my )?$kin(?![\\p{L}]))", 'qui est'],
            ["ko (?:zove|zovu|zva(?:o|la|li|le)|(?:ima|nosi|nosi(?:o|la)) ime)(?= $E)", 'personnes prénommées'], ["(?:$who )?(?:zove|zovu|zva(?:o|la|li|le))(?= $E)|po imenu|(?:sa|s|pod) imenom|(?:$who )?(?:ima|imaju|nosi|nose|nosi(?:o|la|li)) ime(?= $E)", 'prénommés'], ["(?:sa|s|pod) prezimenom|po prezimenu|(?:$who )?preziva(?:ju)?|(?:$who )?(?:ima|imaju|nosi|nose|nosi(?:o|la|li)) prezime(?= $E)|prezimena(?= $E)", 'nom'],
            // les moyennes (avant les âges)
            ['prosecn(?:a|e|i|u|o) (?:starost(?:i)?|dob(?:i)?) (?:(?:majki|majke|oceva|roditelja) )?(?:pri|na|u trenutku|prilikom|u vreme|kod) (?:rodenj(?:u|a|e) )?prvo(?:g|ga|m) dete(?:ta|tu)', 'âge moyen au premier enfant'],
            ['prosecn(?:a|e|i|u|o) (?:starost(?:i)?|dob(?:i)?) (?:pri|na|u trenutku|prilikom|u vreme|kod|na dan) (?:(?:prvom|prvog|sklapanju|sklapanja|stupanju u|stupanja u|ulasku u) ){0,2}(?:vencanj(?:u|a)|brak(?:u|a)?|svadb(?:i|e)|zenidb(?:i|e)|udaj(?:i|e))|prosecn(?:a|e|u) (?:starost|dob) (?:mladenaca|mladozenja|mladozenje|nevesta|neveste|supruznika)', 'âge moyen au mariage'],
            ['prosecn(?:a|e|i|u|o) (?:starost(?:i)?|dob(?:i)?) (?:(?:pri|u trenutku|prilikom|u vreme|u casu|kod|na dan) )?(?:smrti|umiranja|umrlih|preminulih)|(?:prosec(?:an|ni|na|no|nog|nu|ne)|ocekivan(?:i|a|o|og|u|e)?) (?:zivotn(?:i|og) vek(?:a|u)?|trajanj(?:e|a) zivota|duzin(?:a|e|u) zivota|vek(?:a|u)?(?: zivota)?)|(?:sa|s) koliko godina (?:(?:u proseku|prosecno) umira(?:li|lo)|umira(?:li|lo) (?:u proseku|prosecno))', 'âge moyen au décès'],
            ["prosec(?:an|ni|nog) broj(?:a)? dece", "combien d'enfants en moyenne"], ['u proseku|prosek|prosecno', 'en moyenne'], ['(?:medijan(?:a|e|u)|srednj(?:a|e|u)) starost(?:i)?|medijaln(?:a|e|u) starost(?:i)?', 'âge médian'], ['prosecn(?:a|e|i|u|o) (?:starost(?:i)?|dob(?:i)?)|prosecan uzrast', 'âge moyen'], ['prosec(?:an|n(?:i|a|o|e|og|oj|om|u|ih))', 'moyen'],
            // les âges
            ['koliko (?:(?:danas|sada|sad) )?bi (?:(?:danas|sada|sad) )?(?:godina )?(?:(?:danas|sada|sad) )?(?:ima(?:o|la|li|le|lo)|bi(?:o|la|lo|li)|star(?:a|i)?)(?: godina)?(?: star(?:a|i)?)?(?: (?:danas|sada|sad))?', 'quel âge aurait'], ['koliko bi(?=[^?]* (?:godina|star))', 'quel âge aurait'],
            ['koliko (?:(?:godina|dugo|vremena|ukupno|dana|meseci) )?(?:do|po|na|pro)?ziv(?:eo|ela|eli|ele)(?: godina)?', 'combien de temps a vécu'],
            ['koliko (?:(?:tada|onda) )?(?:godina|star(?:a|i|o|e)?)(?: (?:ima(?:o|la|lo|li|le|ju)?|bi(?:o|la|lo|li)|star(?:a|i|o)?))?|koliko (?:ima(?:o|la|lo|li|le)?|bilo) godina|(?:sa|s) koliko (?:navrsenih )?godina|u kojoj (?:dobi|starosti|godini zivota)|u kom(?:e)? uzrastu|u kojem uzrastu|koju (?:starost|dob) (?:doziveo|dozivela|dozive)|koje (?:starosti|dobi)', 'quel âge avait'],
            ["(?:pri|na|u trenutku|prilikom|u vreme|na dan|u casu|kod) (?:(?:svom|svog|svoje|svoga|svojoj|njegovom|njenom|njihovom|prvom|prvog|sklapanja|sklapanju|stupanja u|stupanju u) ){0,2}(?:vencanj(?:u|a)|brak(?:u|a)?|svadb(?:i|e)|zenidb(?:i|e)|udaj(?:i|e))|kad(?:a)? $wed$end", 'à son mariage'],
            ["(?:pri|u trenutku|prilikom|u vreme|na dan|u casu|pred|na) (?:(?:svoje|svojoj|njegove|njene) )?smrti|kad(?:a)? $died$end", 'à sa mort'],
            // comptes : après « koliko », le génitif pluriel (« žena », « unuka »)
            ['koliko (?:(?:ukupno|svega) )?(?:(?:ima|imamo|imam|postoji) )?(?:(?:ukupno|svega) )?(?:osoba|ljudi|lica)(?: (?:ima|imam|imamo|postoji))?(?: u (?:(?:mom|mojoj|mojem|ovom|ovoj) )?(?:(?:porodicnom|rodoslovnom|genealoskom) )?(?:stablu|bazi podataka|bazi|rodoslovu|porodici|drvetu))?', 'combien de personnes'],
            ['koliko (?:ima )?zena', 'combien de femmes'], ['koliko (?:ima(?:o|la|li|ju)? )?unuka(?: i unuka)?', 'combien de petits-enfants'], ['koliko (?:ima(?:o|la|li|ju)? )?praunuka', "combien d'arrière-petits-enfants"], ['ima(?:o|la|li|ju)? (?:unuke|unuka)', 'petits-enfants'],
            ['(?:koji |ukupan |ukupni )?broj|koliko (?:(?:ukupno|svega) )?ima(?:mo|m)?(?= [a-z])|koliko (?:ukupno|svega)|koliko', 'combien de'],
            // records
            ["$wed (?:kao )?(?:najstarij(?:i|a|e)|najkasnije)|(?:najstarij(?:i|a|e)|najkasnije) $wed|najstarij(?:i|a) (?:mladozenja|mlada|nevesta)", "s'est marié le plus tard"],
            ["$wed (?:kao )?(?:najmlad(?:i|a|e)|najranije)|(?:najmlad(?:i|a|e)|najranije) $wed|najmlad(?:i|a) (?:mladozenja|mlada|nevesta)", "s'est marié le plus jeune"],
            ["(?:do|po|pro)?ziv(?:eo|ela|eli|ele) najduze|najduze (?:do|po|pro)?ziv(?:eo|ela|eli|ele)|(?:doziv(?:eo|ela|eli|ele) )?(?:najduzi|najvec(?:i|u|a)|najdublj(?:u|a)|najvis(?:u|a)) (?:zivot|starost)|najdugovecnij(?:i|a|e)(?: osob(?:a|e)| clan)?|najstarij(?:a|e|u) osob(?:a|e|u)|$died najstarij(?:i|a|e)|najstarij(?:i|a|e) $died|$who najstarij(?:i|a|e)$end", 'a vécu le plus longtemps'],
            ["$died (?:kao )?najmlad(?:i|a|e)|najmlad(?:i|a|e) $died|ziv(?:eo|ela|eli|ele) najkrace|najkrace (?:po)?ziv(?:eo|ela|eli|ele)", 'mort le plus jeune'],
            ['najvec(?:a|e|u) (?:starosn(?:a|e|u) )?razlik(?:a|e|u)(?: u (?:godinama|starosti|letima))?(?: izmedu (?:supruznika|muza i zene|zene i muza|partnera|mladenaca))?', "plus grand écart d'âge entre époux"],
            // les mois et les saisons où l'on naît, se marie, meurt le plus
            ["(?:$born|radal(?:o|i)) najvise (?:dece|ljudi|osoba)|najvise (?:dece|ljudi|osoba) (?:$born|radal(?:o|i))|(?:najcesce|najvise) (?:$born|radal(?:o|i)|rodenja|beba)|(?:$born|radal(?:o|i)) (?:najcesce|najvise)|rodenja najvise", 'né le plus'],
            ["(?:najcesce|najvise) (?:(?:ljudi|parova) )?(?:$wed|vencaval(?:i|o)|zenil(?:i|o)|sklapal(?:i|o) brak(?:ovi|ove)?|sklapan(?:i|o) (?:brakovi|brakova)|vencanja|brakova|svadb(?:i|a))|(?:$wed|vencaval(?:i|o)|sklapal(?:i|o) brak(?:ovi|ove)) (?:najcesce|najvise)|(?:vencanja|brakova|svadbi) najvise", 'marié le plus'],
            ["(?:najcesce|najvise) (?:(?:ljudi|osoba) )?(?:umira(?:li|lo)|umr(?:lo|li)|smrti|umrlih)|(?:umira(?:li|lo)|umr(?:lo|li)) (?:najcesce|najvise)(?: (?:ljudi|osoba))?|smrti najvise", 'mort le plus'],
            ['(?:(?:ima(?:o|la|li|le|ju)?|rodi(?:o|la|li)) )?najvise (?:ima(?:o|la|li|le) )?dece|dece najvise|(?:najbrojnij|najmnogobrojnij|najvec)(?:a|e|u|ih|om) porodic(?:a|e|u|om)', "le plus d'enfants"],
            ["(?:$who )?(?:$my )?(?:najstarij|najdalj|najranij|najdavnij|najudaljenij)(?:i|eg|ih|a|e) (?:(?:poznat(?:i|og|ih)?|$my) ){0,2}(?:predak|pretka|preci|predaka|pretku|pretke)|prv(?:i|og) poznat(?:i|og) (?:predak|pretka)", "quel est l'ancêtre le plus ancien"],
            ["$born (?:najranije|pre svih|prv(?:i|a))|(?:najranije|prv(?:i|a)) $born", 'qui est né le plus tôt'],
            // les plus fréquents
            ['najcesc(?:a|i|e|ih|im|u)(?= (?:(?:zensk|musk)\p{L}{1,2} )?(?:ime|prezime|zanima|profesij|zanat|mest|mesec))|najcesc(?:a|i|ih|im)|(?:najrasprostranjenij|najpopularnij|najuobicajenij|najzastupljenij)(?:i|a|e|ih)', 'les plus fréquents'], ['najcesce|najvise(?! \d)', 'le plus'],
            ['zensk(?:a|ih|o|im) ime(?:na|nima)?|imena zena', 'prénoms des femmes'], ['musk(?:a|ih|o|im) ime(?:na|nima)?|imena muskaraca', 'prénoms des hommes'], ['(?:licn(?:a|o|ih) )?ime(?:na|nima|nu|nom)?', 'prénoms'], ['prezime(?:na|nima|nu|nom)?', 'noms'],
            ["(?:,? ?$rel |ko )?(?:$wed|u braku) (?:dvaput|triput|[2-9] puta|vise puta|vise od jednom|nekoliko puta|(?:po )?drugi put)", ' remariés'],
            ['stogodisnj(?:ak|aci|aka|akinj(?:a|e))|(?:ko )?(?:doziv(?:eo|ela|eli)|napuni(?:o|la|li)|navrsi(?:o|la|li)) stotu(?: godinu)?', 'centenaires'], ["(?:ko )?nasled(?:uje|uju|io|ila|ili)(?= $E)", 'héritiers de'], ['bracn(?:i|og|ih) par(?:ovi|ova|a|u)?', 'couple'],
            ["(?:van|izvan)(?: granica)?(?= $E)", 'hors de'], ['(?:van|izvan) braka', 'hors mariage'], ['u (?:inostranstvu|inozemstvu)|van zemlje', "à l'étranger"],
            // les personnes qui… (« ljudi koji su rođeni… ») ; « rođeni brat » = un frère, pas « né »
            ["roden(?:i|a|e|og|u|oj|ih|om)(?= (?:brat|brac|sest))", ''],
            ["(?:(?:s|sa) )?(?:kim|kime|kojom|kojim) (?:$wed|u braku)|za (?:koga|kog) $wed|ko (?:ozeni(?:o|la)|uze(?:o|la)|ozenjen(?:a)?|udat(?:a)?|vencan(?:a)?)(?: (?:s|sa|za))?(?= $E)", 'conjoints'], ["cij(?:i|a|e) (?:sin|k?cerka|kci|dete|potomak)(?= $E)", 'parents'],
            [",? ?$rel $wed", ' mariés'], [",? ?$rel $born", ' nés'], [",? ?$rel $died(?! (?:u ratu|u borbi|u borbama|na frontu|za francusku|za domovinu|tokom|za vreme|u toku|u vreme|u (?:prv|drug|velik|svetsk|i svet|ii svet)))", ' morts'],
            ["(?:$who )?(?:nije|nisu) $born", 'qui ne sont pas nés'], ["(?:$who )?(?:nije|nisu) (?:ziv(?:eo|ela|eli|ele)|stanova(?:o|la|li))|(?:$who )?ne ziv(?:i|e)", 'qui ne vivaient pas'],
            // époques, guerres, épidémies
            ["(?:do|pre)ziv(?:eo|ela|eli|ele)|zapamti(?:o|la|li)|(?:ucestvova|ratova)(?:o|la|li)(?: (?:u|tokom))?(?= (?:prv|drug|velik|svetsk|francusk|alzir))|bori(?:o|la|li) (?:u|tokom)(?= (?:prv|drug|velik|svetsk|francusk|alzir))", 'a connu'],
            ['(?:(?:u|za|tokom) )?(?:vreme|vremena|doba|vladavine) (?:cara )?napoleona', 'pendant le premier empire'], ["(?:$rel )?$died (?:u|tokom|za vreme|u toku|u vreme|od)$era", 'mort pendant'], ["(?:u|tokom|za vreme|u toku|u vreme|u doba)$era", 'pendant'],
            ["(?:prv\p{L}{1,3}|i|1\\.?) (?:svetsk\p{L}{1,3}|sv\\.?) $war|velik(?:i|og|oga|om|ome|im) $war|svetsk(?:i|og|om|im) $war 1914(?: ?[-–—] ?1918)?|1914 ?[-–—] ?1918", 'la grande guerre'], ["(?:drug\p{L}{1,3}|ii|2\\.?) (?:svetsk\p{L}{1,3}|sv\\.?) $war|1939 ?[-–—] ?1945", 'la seconde guerre mondiale'],
            ["(?:francusko|prusko)[- ]?(?:prusk|francusk|nemack)\p{L}{1,3} $war|$war 1870(?: ?[-–—] ?(?:18)?71)?", 'la guerre de 1870'], ["alzirsk\p{L}{1,3} $war", "la guerre d'algérie"],
            ['(?:velik\p{L}{1,2} )?francusk\p{L}{1,2} revolucij\p{L}{1,2}|revolucij\p{L}{1,2}', 'la révolution française'], ["prv(?:o|og|om) (?:francusk(?:o|og|om) )?carstv(?:o|a|u|om)|napoleonov(?:o|og|om|i|ih|im|ima) (?:doba|vreme|vremena|carstvo|$war)|(?:u |za )?(?:vreme|doba) napoleona", 'le premier empire'], ['parisk\p{L}{1,2} komun\p{L}{1,2}', 'la commune de paris'],
            ['(?:epidemij\p{L}{1,2} )?spansk\p{L}{1,2} (?:groznic|grip|influenc)\p{L}{0,2}', 'la grippe espagnole'], ['lep(?:a|e|oj|u) epoh(?:a|e|i|u)|bel epok|belle epoque', 'la belle époque'],
            ["(?:$rel )?(?:$died|pa(?:o|la|li|le)|d(?:ao|ala|ali) zivot) za (?:francusku|domovinu)", 'mort pour la France'],
            ["(?:$rel )?(?:$died|pa(?:o|la|li|le)|ubijen(?:a|i|e)?) (?:u|na) (?:$war|frontu|borbi|borbama|boju|bojnom polju|bojistu)|pali (?:borci|vojnici)|(?:ratne )?zrtve rata|poginuli (?:borci|vojnici)", 'mort à la guerre'],
            ["(?:$rel )?$died (?:tokom|za vreme|u toku|u vreme)", 'mort pendant'], ['tokom|za vreme|u toku|u vreme|u doba', 'pendant'],
            // négations, ce qui manque
            ["(?:$who )?(?:nije|nisu) (?:(?:$my|direktni|medu) ){0,2}(?:preci|predak|precima|pretci)|(?:osim|sem) (?:$my )?predaka", 'qui ne sont pas des ancêtres'],
            [$noDate('smrti'), 'sans date de décès'], [$noDate('rodenja'), 'sans date de naissance'], [$noDate('vencanja|braka|svadbe'), 'sans date de mariage'],
            ["bez (?:poznatih |navedenih |upisanih )?roditelja|(?:ciji|kojima) roditelji (?:nisu poznati|nepoznati)|nepoznatih roditelja|(?:$who )?(?:nema|nemaju) (?:poznate |upisane )?roditelje", 'sans parents connus'],
            ["bez (?:ikakv(?:og|ih) |naveden(?:og|ih) |ijednog )?izvora|(?:$who )?(?:nema|nemaju) izvor(?:a|e)?", 'sans source'],
            ["bez (?:poznatog |navedenog |upisanog |ikakvog )?(?:zanimanja|profesije|zanata|posla|zvanja)|(?:$who )?(?:nema|nemaju) (?:(?:poznato|navedeno|upisano|upisanog|navedenog) )?(?:zanimanj(?:e|a)|profesij(?:u|e)|zanat(?:a)?)", 'sans profession'],
            ["bez dece|(?:,? ?$who )?(?:nije|nisu) ima(?:o|la|li|le) dec(?:e|u)|(?:$who )?(?:nema|nemaju) dec(?:e|u)|bezdetn(?:i|a|e|ih)|bez potomstva", 'sans enfant'],
            ["(?:$who )?(?:nikad(?:a)? )?(?:nije|nisu) (?:nikad(?:a)? )?(?:$wed|u braku)|neozenjen(?:i|ih)?|neudat(?:a|e|ih)|nevencan(?:i|a|e|ih)?|nezenj(?:a|e)|samci|usedelic(?:a|e)", 'jamais mariés'],
            ["(?:dvaput|triput|[2-9] puta|vise puta|nekoliko puta|ponovo|opet|(?:po )?drugi put) $wed|$wed (?:dvaput|triput|[2-9] puta|vise puta|vise od jednom|nekoliko puta|ponovo|opet|(?:po )?drugi put)|drug(?:i|og|om) brak(?:a|u|om)?|ponovn(?:i|o|og) (?:brak(?:a)?|vencan(?:i|je|ja))", 'remariés'],
            ["(?:$who )?(?:jos uvek|jos|i dalje|danas|sada|trenutno) ziv(?:i|a|e|ih)?|(?:$who )?ziv(?:i|e|a|ih)? (?:i dalje|jos uvek|jos|danas|sada)|ziv(?:i|e|a|ih) (?:ljudi|osobe|osoba)|(?:$who )ziv(?:i|e|a)?$end", 'vivants'], ["$who ziv(?:i|e)(?= (?:u|na) )", 'qui vit'],
            // années
            ["(?:(?:kome|$who) )?(?:ima(?:o|la|li|le)|bi(?:o|la|lo|li)|napuni(?:o|la|li)|navrsi(?:o|la|li)) $N godina (?:u )?$Y", 'qui avait $1 ans en $2'], ["(?:(?:kome|$who) )?(?:u )?$Y (?:ima(?:o|la|li|le)|bi(?:o|la|lo|li)|napuni(?:o|la|li)|navrsi(?:o|la|li)) $N godina", 'qui avait $2 ans en $1'],
            ['(?:(?:u|tokom|iz|od|sa) )?(\d{3})0-ih', 'dans les années $10'], ["(?:negde |otprilike |priblizno )?(?:oko|otprilike|priblizno|cirka|ca\\.?)(?: u)? $Y", 'vers $1'],
            ['u (?:periodu|razdoblju)(?= (?:od|izmedu) \d)', ''], ["izmedu $Y (?:i|do) $Y", 'entre $1 et $2'], ["od $Y (?:pa )?do $Y", 'de $1 à $2'], ["(?:u |tokom )?(?:periodu |razdoblju )?$Y ?[-–—] ?$Y", 'entre $1 et $2'],
            ["(?:pre|do|ranije od|najkasnije(?: do)?) $Y", 'avant $1'], ["(?:posle|kasnije od|iza) $Y", 'après $1'], ["(?:pocev(?:si)? )?od $Y(?: (?:nadalje|na ovamo|naovamo|pa nadalje))?", 'depuis $1'], ["(?:u|tokom|na) $Y", 'en $1'],
            ["u (?:kojem|kom|kome|kojim) mesec(?:u|ima)|koj(?:eg|ega|i) mesec(?:a)?|kog(?:a)? meseca", 'en quel mois'], ["(?:u )?koj(?:e|oj) godin(?:e|i)|koja godina", 'en quelle année'], ['(?:u )?(?:koj(?:e|em|im) )?godisnj(?:e|em|a|ih|im) dob(?:a|u|ima)', 'saisons'],
            // quantités
            ['(?:bar|barem|najmanje) jedno dete', 'ayant eu des enfants'], ['najmanje|bar|barem|minimum|minimalno|ne manje od', 'au moins'], ['najvise(?= \d)|maksimum|maksimalno|ne vise od', 'au plus'], ['vise od|preko(?= \d)|iznad(?= \d)', 'plus de'], ['manje od|ispod(?= \d)', 'moins de'], ['tacno|ravno', 'exactement'],
            ["sa decom|$who (?:ima|ima(?:o|la|li|le|ju)) dec(?:u|e)", 'ayant eu des enfants'],
            ["(?:koj(?:i|a|e) )?(?:mi )?(?:akt|dokument|zapis|izvod)\p{L}{0,4} (?:mi )?(?:nedostaj(?:u|e)|fal(?:e|i))|sta (?:mi )?(?:nedostaje|fali)|nedostajuc(?:i|a) (?:akti|dokumenti|izvodi|zapisi|dokumenta)", 'quels actes me manquent'],
            ['gde (?:da |mogu da |treba da |mogu |treba |moze )?(?:traz(?:im|iti|imo)|potraz(?:im|iti)|nadem|naci)', 'où chercher'],
            ["(?:prica(?:j|jte)|isprica(?:j|jte)|reci|recite|kazi|kazite|podaci|informacije|nesto|sta zna(?:s|te|mo)?)(?: (?:mi|nam))?(?: (?:nesto|sve|vise))? o|ko(?= (?:$E ?){1,6}[\\s?.!]*$)", 'parle-moi de'],
            // le métier d'une personne : la réponse la plus simple est sa présentation (« Jean Durand (1960-), boulanger »)
            ["(?:cime (?:bavi(?:o|la|li)?)|sta (?:radi(?:o|la|li)?|po zanimanju)|koj(?:e|a|i|im) (?:zanimanje|profesija|posao|zanat|poslom)(?: (?:ima(?:o|la)?|radi(?:o|la)?|bavi(?:o|la)?))?|zanimanje|profesija|posao)(?= $E)", 'parle-moi de'], ['radi(?:o|la|li|le) kao', 'était'],
            ['(?:ima |imaju )?u (?:(?:mom|mojoj|mojem|ovom|ovoj|celom|celoj) )?(?:(?:porodicnom|rodoslovnom|genealoskom) )?(?:stablu|bazi podataka|bazi|rodoslovu)', 'dans la base'],
            ['po (?:bracnom )?(?:paru|braku)', 'par couple'], ['po (?:porodici|familiji)', 'par famille'], ["(?:kod|pored|blizu|pokraj|kraj|nedaleko od|u blizini)(?= $E)", 'à'], ['medu|izmedu(?! \d)', 'chez'],
            // la parenté : plusieurs mots, côtés du père et de la mère, degrés
            ["(?:polubrac(?:a|e|u|i)|polubrat(?:a|u)?) i polusest(?:re|ara|rama|ru|ra)|polusest(?:re|ara|ra) i polubrac(?:a|e|u)|$br2 (?:samo )?po (?:ocu|majci|tati|mami)", 'demi-frères et demi-sœurs'], ["$bro (?:samo )?po (?:ocu|majci|tati|mami)", 'demi-frères'], ["$sis (?:samo )?po (?:ocu|majci|tati|mami)", 'demi-sœurs'],
            ["(?:$br2|$bro) $od|bratic\\p{L}{0,3} i sestricn\\p{L}{1,3}|bratuced(?:i|a|e)?(?: i bratucede)?", 'cousins germains'], ["$sis $od", 'cousines germaines'],
            ['prv(?:i|a|e|ih|og|im) (?:rodac(?:i|ima)|rodak(?:a|e|u)?|rodakinj(?:e|a)|bratic\p{L}{0,3}|sestricn\p{L}{1,3})(?: i (?:rodakinje|sestricne))?', 'cousins germains'], ['drug(?:i|a|e|ih|og|im) (?:rodac(?:i|ima)|rodak(?:a|e|u)?|rodakinj(?:e|a)|bratic\p{L}{0,3}|sestricn\p{L}{1,3})(?: i (?:rodakinje|sestricne))?', 'cousins issus de germains'],
            ["majcin(?:i|og|a|e|om)? $bro", 'oncles maternels'], ["ocev(?:i|og|a|e|om)? $bro", 'oncles paternels'], ["majcin(?:a|e|u|oj)? $sis", 'tantes maternelles'], ["ocev(?:a|e|u|oj)? $sis", 'tantes paternelles'], ["(?:bratov|sestrin)(?:i|og|a)? sin(?:a|ovi|ova)?", 'neveux'], ["(?:bratov|sestrin)(?:a|e|u)? k?cer(?:k?(?:a|e|u)|i)?", 'nièces'],
            ["$bro (?:i|ili) $sis|$sis (?:i|ili) $bro", 'frères et sœurs'], ["$unc(?:,? $unc){0,2} i $aunt(?: i $aunt)?|$aunt(?: i $aunt)? i $unc(?: i $unc)?", 'oncles et tantes'], ["$unc i $unc", 'oncles'], ["$aunt i $aunt", 'tantes'], ["$neph(?:,? $neph){0,2} i $niece(?: i $niece)?|$niece(?: i $niece)? i $neph(?: i $neph)?", 'neveux et nièces'], ["$neph i $neph", 'neveux'], ["$niece i $niece", 'nièces'],
            // « deca moje sestre », « koliko dece ima moja sestra » (« prepare » a mis « od ») : une seule personne
            ["$ofM (?:dede|deda|deke|deka) $pat", 'de mon grand-père paternel'], ["$ofM (?:dede|deda|deke|deka) $mat", 'de mon grand-père maternel'], ["$ofF (?:bake|baka|babe|baba) $pat", 'de ma grand-mère paternelle'], ["$ofF (?:bake|baka|babe|baba) $mat", 'de ma grand-mère maternelle'],
            ["$ofM (?:oca|otac|tate|tata)", 'de mon père'], ["$ofF (?:majke|majka|mame|mama)", 'de ma mère'], ["$ofM brata?", 'de mon frère'], ["$ofF sestr[ea]", 'de ma sœur'], ["$ofM (?:dede|deda|deke|deka)", 'de mon grand-père'], ["$ofF (?:bake|baka|babe|baba)", 'de ma grand-mère'],
            ["$ofM pra(?:dede|deda)", 'de mon arrière-grand-père'], ["$ofF pra(?:bake|baka|babe|baba)", 'de mon arrière-grand-mère'], ["$ofM strica?(?! (?:$pat|$mat))", 'de mon oncle paternel'], ["$ofM ujaka?", 'de mon oncle maternel'], ["$ofF (?:tetk|strin|ujn)[ea](?! (?:$pat|$mat))", 'de ma tante'],
            ["$ofM sina?", 'de mon fils'], ["$ofF k?cer(?:ke|ka|i)|$ofF kci", 'de ma fille'], ["$ofM (?:muza?|supruga?)", 'de mon mari'], ["$ofF (?:zen|suprug)[ea]", 'de ma femme'], ["$ofM kuma?", 'de mon parrain'], ["$ofF kum[ea]", 'de ma marraine'],
            ["tetk(?:a|e|i|u|om|ama) $mat|tetaka $mat", 'tantes maternelles'], ["tetk(?:a|e|i|u|om|ama) $pat|tetaka $pat", 'tantes paternelles'],
            ["(?:$gpa i $gma|$gma i $gpa) $mat|(?:majcin|mamin)(?:i|ih|e|im) roditelj(?:i|a|e|ima)", 'grands-parents maternels'], ["(?:$gpa i $gma|$gma i $gpa) $pat|(?:ocev|tatin)(?:i|ih|e|im) roditelj(?:i|a|e|ima)", 'grands-parents paternels'], ["$gpa i $gma|$gma i $gpa", 'grands-parents'],
            ["$gpa $mat|majcin(?:og)? (?:otac|oca)", 'grands-pères maternels'], ["$gpa $pat|ocev(?:og)? (?:otac|oca)", 'grands-pères paternels'], ["$gma $mat|majcin(?:a|e|u) majk(?:a|e|u)", 'grands-mères maternelles'], ["$gma $pat|ocev(?:a|e|u) majk(?:a|e|u)", 'grands-mères paternelles'],
            ["pra$gpa i pra$gma|pra$gma i pra$gpa", 'arrière-grands-parents'], ["pra$gpa", 'arrière-grands-pères'], ["pra$gma", 'arrière-grands-mères'], // « čukundeda » : le moteur ne va pas si loin, il le dit
            ['unuc(?:i|ima) i unuk(?:e|a|ama)', 'petits-enfants'], ['praunuc(?:i|ima) i praunuk(?:e|a|ama)', 'arrière-petits-enfants'], ['sin(?:a|ovi|ova|ove)? (?:i|ili) k?cer(?:k?(?:a|e|u|ama)|i)?|k?cer(?:k?(?:a|e|u)|i)? (?:i|ili) sin(?:a|ovi|ova|ove)?', 'enfants'],
            ['(?:ot?ac?|tat)(?:a|e|u)? i (?:majk|mam)(?:a|e|u)|(?:majk|mam)(?:a|e|u) i (?:otac|oca|tata|tate|tatu)', 'parents'],
            ['kum(?:ovi|ova|ove|ovima)(?: i kum(?:e|a|ama))?|kum i kuma|kuma i kum', 'parrains et marraines'], ['(?:krsten(?:i|og)|krsn(?:i|og|om)) kum(?:a|u|om)?|kum(?:a|u|om)? na krstenju', 'parrains'], ['(?:krsten(?:a|e|u)|krsn(?:a|e|u|oj)) kum(?:a|e|u|i)', 'marraines'],
            ["svekar i svekrva|svekrva i svekar|svekrovi|(?:tast|punac) i punica|punica i (?:tast|punac)|roditelj(?:i|a|e) (?:zene|supruge|muza|supruga|supruznika)|(?:zenin|suprugin|muzevljev|muzev)(?:i|ih) roditelj(?:i|a)", 'beaux-parents'], ['(?:sura[kc]|dever|pasenog)\p{L}{0,2} i (?:svastik|zaov|jetrv)\p{L}{1,2}|(?:svastik|zaov|jetrv)\p{L}{1,2} i (?:sura[kc]|dever|pasenog)\p{L}{0,2}', 'beaux-frères et belles-sœurs'],
            ['(?:muz|muza|suprug) (?:ili|i) (?:zena|zene|zenu|supruga|suprugu)|(?:zena|zene|supruga) (?:ili|i) (?:muz|muza|suprug)|bracn(?:i|og|a|ih) (?:drug(?:a|ovi)?|partner(?:i|a)?)', 'conjoints'], ["zene(?= $E)", 'épouse'],
            // dates et lieux d'une personne
            ["(?:koji )?datum rodenja|rodendan|(?:kog|kojeg|koga) datuma $born", 'date de naissance'], ["(?:koji )?datum smrti|(?:kog|kojeg|koga) datuma $died", 'date de décès'], ["(?:koji )?datum (?:vencanja|braka|svadbe)|(?:kog|kojeg|koga) datuma $wed", 'date de mariage'], ['(?:kog|kojeg|koga|koji) dan(?:a)?|(?:u )?koje vreme', 'quand'], ['(?:koje )?mesto rodenja', 'où est né'], ['(?:koje )?mesto smrti', 'où est mort'],
            ['(?:poreklom|rodom|potice|poticu|potekl(?:a|i)|dolazi|dolaze) (?:iz|sa|s|od)', 'né à'], [$wed, 'marié'],
            ['(?<![.\/-])(1\d{3}|20\d\d)(?![.\/-]\d)', 'en $1'], // une année restée seule (« venčani 1955 »)
            ['(?:lugar|sumar)(?:i|a|e|u|ima)?', 'gardes'], ['moler(?:i|a|e|u|ima)?', 'peintres'],
            ...$soft,
        ];
    },
    'century' => static fn(string $rom, string $ord): array => ["(?:(?:u|tokom|iz|od|s|sa|kroz) )?(?:{$rom}\\.?(?:-?(?:og|om|i|tog|tom))?{$ord}) (?:vek(?:a|u|om|ovi)?|stolec(?:e|a|u|em))"],
    'words' => $strong,
    'occ' => [
        'couturière' => 'svalj|krojacic|modistkinj', 'boulanger' => 'pekar|hlebar', 'meunier' => 'mlinar|vodenicar', 'tisserand' => 'tkac|tkalj', 'laboureur' => 'orac|ratar', 'cultivateur' => 'zemljoradnik|zemljoradnic|poljoprivrednik|poljoprivrednic|seljak|seljac|seljank|seljanak|paor',
        'journalier' => 'nadnicar|najamnik|najamnic|argatin|argat', 'forgeron' => 'kovac', 'menuisier' => 'stolar', 'charpentier' => 'tesar|dunder', 'cordonnier' => 'obucar|cipelar|cizmar|postolar', 'tailleur' => 'krojac|sabac terzija|terzij',
        'notaire' => 'beleznik|beleznici|biljeznik|biljeznici|notar', 'cure' => 'paroh|zupnik|zupnic', 'pretre' => 'svestenik|svestenic|svecenik|svecenic|pop|popov', 'instituteur' => 'ucitelj', 'marin' => 'mornar|pomorac|pomorc', 'pecheur' => 'ribar|ribolovac|ribolovc', 'mineur' => 'rudar',
        'soldat' => 'vojnik|vojnic|redov', 'militaire' => 'vojno lice|vojna lica|vojnih lica|oficir|podoficir', 'gendarme' => 'zandar|zandarm|policajac|policajc', 'domestique' => 'sluga|sluge|slugu|posluga|poslug|sluzincad', 'servante' => 'sluskinj|sluzavk|sluzavki|soberic', 'vigneron' => 'vinogradar|vinar',
        'berger' => 'pastir|coban|ovcar', 'marchand' => 'trgovac|trgovc|trgovkinj|trgovac', 'negociant' => 'veletrgovac|veletrgovc', 'aubergiste' => 'gostionicar|krcmar|mehandzij', 'cabaretier' => 'kafandzij|kafedzij|birtas', 'boucher' => 'mesar|kasap', 'charcutier' => 'kobasicar', 'charron' => 'kolar',
        'maçon' => 'zidar', 'sabotier' => 'klompar|nanular', 'tonnelier' => 'bacvar|pinter|kacar', 'fileuse' => 'prelj|predilj|prelac', 'dentellière' => 'cipkar', 'brasseur' => 'pivar', 'épicier' => 'bakalin|bakalk', 'médecin' => 'lekar|doktori|doktora|doktork', 'chirurgien' => 'hirurg|kirurg',
        'sage-femme' => 'babic|primalj|akuserk', 'nourrice' => 'dojilj|dadilj', 'cheminot' => 'zeleznicar|zeljeznicar', 'ouvrier' => 'radnik|radnici|radnicima', 'employé' => 'sluzbenik|sluzbenic|cinovnik|cinovnic|namestenik|namestenic', 'commerçant' => 'prodavac|prodavc|prodavacic|ducandzij|bakal',
        'propriétaire' => 'vlasnik|vlasnic|posednik|posednic|zemljoposednik|zemljoposednic|gazd', 'rentier' => 'rentijer', 'fermier' => 'zakupac|zakupc|zakupnik|zakupnic', 'métayer' => 'napolicar', 'bûcheron' => 'drvosec|drvar', 'charbonnier' => 'cumurdzij|ugljar', 'serrurier' => 'bravar',
        'horloger' => 'casovnicar|sajdzij|urar', 'orfèvre' => 'zlatar|kujundzij|juvelir', 'peintre' => 'slikar|ikonopisac|ikonopisc', 'potier' => 'grncar|loncar', 'tanneur' => 'kozar|stavljac', 'cordier' => 'uzar', 'bourrelier' => 'sedlar|sarac|remenar', 'tuilier' => 'crepar|ciglar',
        'carrier' => 'kamenorezac|kamenoresc|kamenar', 'verrier' => 'staklar', 'garde' => 'cuvar|strazar|poljar', 'facteur' => 'postar|pismonos|listonos', 'douanier' => 'carinik|carinic', 'maire' => 'gradonacelnik|gradonacelnic|predsednik opstine|predsednici opstine|kmet|kmetov',
        'chapelier' => 'sesirdzij|kapadzij', 'drapier' => 'suknar|abadzij', 'mercier' => 'galanterist|sitnicar', 'teinturier' => 'farbar|bojadzij', 'blanchisseuse' => 'pralj|veserk', 'lingère' => 'belosvejk|belosvalj', 'repasseuse' => 'peglerk|pegler', 'cuisinier' => 'kuvar|kuhar',
        'jardinier' => 'bastovan|vrtlar', 'vacher' => 'govedar|kravar', 'charretier' => 'kirijas|rabadzij', 'voiturier' => 'kocijas|furman', 'batelier' => 'ladar|brodar|skeledzij|splavar', 'matelot' => 'matroz', 'capitaine' => 'kapetan',
    ],
    'occ_end' => '(?:a|u|e|o|i|om|em|ima|ama|og|ih|im|ka|ke|ki|ku|kom|kama|ica|ice|ici|icu|icom|icama|aca)?', 'occ_plural' => '/(?:i|e|ima|ama|aca|vojna lica|vojnih lica)$/u',
    'numbers' => $numbers, 'ordinals' => $ordinals,
    // les noms croates des mois aussi (« listopad » = octobre)
    'months' => 'januar|januara|januaru|januarom|sijecanj|sijecnja|sijecnju februar|februara|februaru|februarom|veljaca|veljace|veljaci|veljacu mart|marta|martu|martom|ozujak|ozujka|ozujku april|aprila|aprilu|aprilom|travanj|travnja|travnju maj|maja|maju|majem|svibanj|svibnja|svibnju'
        . ' jun|juna|junu|juni|junom|lipanj|lipnja|lipnju jul|jula|julu|juli|julom|srpanj|srpnja|srpnju avgust|avgusta|avgustu|avgustom|kolovoz|kolovoza|kolovozu septembar|septembra|septembru|septembrom|rujan|rujna|rujnu oktobar|oktobra|oktobru|oktobrom|listopad|listopada|listopadu'
        . ' novembar|novembra|novembru|novembrom|studeni|studenog|studenoga|studenom decembar|decembra|decembru|decembrom|prosinac|prosinca|prosincu',
    'month_names' => 'januara februara marta aprila maja juna jula avgusta septembra oktobra novembra decembra',
    'date' => '{d}. {m} {y}.', 'century_label' => '{n}. vek', 'century_ord' => '{n}.',
    'age' => ['pre' => ['(?:pre navrsen\p{L}+|do|ispod|(?:sa|s) manje od|mlad[aei] od|manje od)' => 'avant', '(?:posle|iznad|preko|(?:sa|s) (?:vise od|preko)|starij[aei] od|vise od|nakon)' => 'après', '(?:sa|s|u dobi od|u starosti od|u uzrastu od|(?:sa|s) navrsenih|(?:sa|s) punih)' => 'à'], 'word' => 'godin(?:a|e|u|i)(?: (?:starosti|zivota))?', 'of' => ''],
    'name_ends' => [], // tout est dans name_forms : pendant « prepare », un nom n'est reconnu que tel que la base l'écrit
    'name_forms' => $nameForms,
    'prepare' => $prepare,
    'exonyms' => [
        'France' => 'francuska francuske francuskoj francuskom', 'Bretagne' => 'bretanja bretanje bretanji bretanju bretanjom', 'Normandie' => 'normandija normandije normandiji normandiju', 'Bourgogne' => 'burgundija burgundije burgundiji burgundiju', 'Picardie' => 'pikardija pikardije pikardiji pikardiju', 'Flandre' => 'flandrija flandrije flandriji flandriju',
        'Alsace' => 'alzas alzasa alzasu alzasom', 'Lorraine' => 'lorena lorene loreni lorenu', 'Savoie' => 'savoja savoje savoji savoju', 'Corse' => 'korzika korzike korzici korziku', 'Provence' => 'provansa provanse provansi provansu', 'Auvergne' => 'overnja overnje overnji overnju', 'Gascogne' => 'gaskonja gaskonje gaskonji',
        'Champagne' => 'sampanja sampanje sampanji sampanju', 'Aquitaine' => 'akvitanija akvitanije akvitaniji', 'Occitanie' => 'oksitanija oksitanije oksitaniji', 'Vendée' => 'vandeja vandeje vandeji', 'Ardennes' => 'ardeni ardena ardenima', 'Nord' => 'nor nora noru', 'Pas-de-Calais' => 'pa-de-kale', 'Finistère' => 'finister finistera finisteru',
        'Lille' => 'lil lila lilu lilom', 'Paris' => 'pariz pariza parizu parizom', 'Lyon' => 'lion liona lionu lionom', 'Marseille' => 'marsej marseja marseju marselj marselja marselju', 'Bordeaux' => 'bordo bordoa bordou', 'Toulouse' => 'tuluz tuluza tuluzu tuluzi', 'Nice' => 'nica nice nici nicu', 'Nantes' => 'nant nanta nantu',
        'Strasbourg' => 'strazbur strazbura strazburu', 'Montpellier' => 'monpelje monpeljea monpeljeu', 'Rennes' => 'ren rena renu', 'Reims' => 'rems remsa remsu', 'Le Havre' => 'avr avra avru', 'Toulon' => 'tulon tulona tulonu', 'Grenoble' => 'grenobl grenobla grenoblu', 'Dijon' => 'dizon dizona dizonu', 'Angers' => 'anze anzea anzeu',
        'Brest' => 'brest bresta brestu', 'Limoges' => 'limoz limoza limozu', 'Tours' => 'tur tura turu', 'Amiens' => 'amijen amijena amijenu', 'Metz' => 'mec meca mecu', 'Nancy' => 'nansi nansija nansiju', 'Rouen' => 'ruan ruana ruanu', 'Quimper' => 'kemper kempera kemperu', 'Verdun' => 'verden verdena verdenu', 'Dunkerque' => 'denkerk denkerka denkerku',
        'Calais' => 'kale kalea kaleu', 'Versailles' => 'versaj versaja versaju', 'Orléans' => 'orlean orleana orleanu', 'Avignon' => 'avinjon avinjona avinjonu', 'Perpignan' => 'perpinjan perpinjana perpinjanu', 'Poitiers' => 'poatje poatjea poatjeu', 'Bruxelles' => 'brisel brisela briselu',
        'Serbie' => 'srbija srbije srbiji srbiju srbijom', 'Belgrade' => 'beograd beograda beogradu beogradom', 'Croatie' => 'hrvatska hrvatske hrvatskoj hrvatsku', 'Bosnie' => 'bosna bosne bosni bosnu', 'Slovénie' => 'slovenija slovenije sloveniji sloveniju', 'Macédoine' => 'makedonija makedonije makedoniji makedoniju', 'Yougoslavie' => 'jugoslavija jugoslavije jugoslaviji',
        'Kosovo' => 'kosovu kosova', 'Hongrie' => 'madarska madarske madarskoj madarsku', 'Roumanie' => 'rumunija rumunije rumuniji rumuniju', 'Bulgarie' => 'bugarska bugarske bugarskoj bugarsku', 'Albanie' => 'albanija albanije albaniji', 'Grèce' => 'grcka grcke grckoj grcku', 'Turquie' => 'turska turske turskoj tursku', 'Autriche' => 'austrija austrije austriji austriju',
        'Allemagne' => 'nemacka nemacke nemackoj nemacku njemacka njemacke njemackoj', 'Italie' => 'italija italije italiji italiju', 'Espagne' => 'spanija spanije spaniji spaniju spanjolska spanjolskoj', 'Portugal' => 'portugalija portugalije portugaliji portugalu portugala', 'Belgique' => 'belgija belgije belgiji belgiju', 'Pays-Bas' => 'holandija holandije holandiji nizozemska nizozemskoj',
        'Suisse' => 'svajcarska svajcarske svajcarskoj svajcarsku svicarska svicarskoj', 'Luxembourg' => 'luksemburg luksemburga luksemburgu', 'Angleterre' => 'engleska engleske engleskoj englesku', 'Irlande' => 'irska irske irskoj', 'Pologne' => 'poljska poljske poljskoj poljsku', 'Russie' => 'rusija rusije rusiji rusiju', 'Ukraine' => 'ukrajina ukrajine ukrajini ukrajinu',
        'Slovaquie' => 'slovacka slovacke slovackoj', 'Algérie' => 'alzir alzira alziru', 'Maroc' => 'maroko maroka maroku', 'Tunisie' => 'tunis tunisa tunisu', 'Canada' => 'kanada kanade kanadi kanadu', 'Amérique' => 'amerika amerike americi ameriku', 'États-Unis' => 'sad', 'Vienne' => 'bec beca becu',
    ],
];
