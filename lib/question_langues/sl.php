<?php
declare(strict_types=1);

/**
 * 🇸🇮 Le slovène pour « Poser une question » (mode d'emploi : LISEZMOI.md). Tout se compare sans accents (« ženske » = zenske).
 * Ce que la langue a de particulier :
 *  - le duel (« dva otroka », « starša », « sta se poročila », « med letoma 1850 in 1860 ») à côté du singulier et du pluriel ;
 *  - les noms se déclinent (« otroci Petrusa Mazauda », « v Lillu », « v Quimperju ») : name_ends, puis name_forms quand le
 *    radical change (« Pierra » → Pierre) ;
 *  - l'adjectif possessif se met devant (« Petrusovi otroci », « Marijin mož ») : remis à l'endroit par « prepare » ;
 *    « Durandovi » tout seul = les Durand ;
 *  - l'année au génitif sans préposition (« leta 1916 »), les décennies « v petdesetih letih 19. stoletja » (« prepare » en fait 1850) ;
 *  - « babica » est la grand-mère (et aussi, autrefois, la sage-femme : « porodna babica », « porodničarka ») ;
 *  - une question très courte peut être aussi du tchèque (« Kdo je Jean Durand? ») : near.
 */
return (static function (): array {
    // ── nombres, à tous les cas (« dveh », « dvajsetih »), 21 à 99 en un mot (« petindvajset »)
    $units = ['enega' => 1, 'dva' => 2, 'dve' => 2, 'dveh' => 2, 'dvema' => 2, 'tri' => 3, 'treh' => 3, 'tremi' => 3, 'stiri' => 4, 'stirih' => 4, 'stirimi' => 4, 'pet' => 5, 'petih' => 5, 'petimi' => 5, 'sest' => 6, 'sestih' => 6, 'sestimi' => 6,
        'sedem' => 7, 'sedmih' => 7, 'osem' => 8, 'osmih' => 8, 'devet' => 9, 'devetih' => 9, 'deset' => 10, 'desetih' => 10];
    $tens = ['dvajset' => 20, 'trideset' => 30, 'stirideset' => 40, 'petdeset' => 50, 'sestdeset' => 60, 'sedemdeset' => 70, 'osemdeset' => 80, 'devetdeset' => 90];
    $numbers = $units;
    foreach (['enajst' => 11, 'dvanajst' => 12, 'trinajst' => 13, 'stirinajst' => 14, 'petnajst' => 15, 'sestnajst' => 16, 'sedemnajst' => 17, 'osemnajst' => 18, 'devetnajst' => 19] + $tens as $w => $n) { $numbers[$w] = $n; $numbers[$w . 'ih'] = $n; }
    foreach ($tens as $w => $t) { foreach (['ena' => 1, 'dva' => 2, 'tri' => 3, 'stiri' => 4, 'pet' => 5, 'sest' => 6, 'sedem' => 7, 'osem' => 8, 'devet' => 9] as $u => $n) { $numbers[$u . 'in' . $w] = $t + $n; $numbers[$u . 'in' . $w . 'ih'] = $t + $n; } }
    $numbers['sto'] = 100;
    // ── ordinaux des siècles, à tous les cas (« v osemnajstem stoletju »)
    $ordinals = [];
    foreach (['enaindvajset' => 21, 'enajst' => 11, 'dvanajst' => 12, 'trinajst' => 13, 'stirinajst' => 14, 'petnajst' => 15, 'sestnajst' => 16, 'sedemnajst' => 17, 'osemnajst' => 18, 'devetnajst' => 19, 'dvajset' => 20] as $w => $n) {
        foreach (['em', 'ega', 'emu', 'o', 'im'] as $e) { $ordinals[$w . $e] = $n; }
    }
    // ── la parenté : les mots qui suivent un possessif (« Jeanova žena »), et ceux qui prennent un complément (« otroci moje sestre »)
    $kin = '(?:zen[aeio]|soprog|zakon[ec]|moz|otrok|otroc|sin(?:a|u|ovi|ov|ova)?$|hc[ie]|vnuk|vnuc|pravnu|star[sieao]|oce|oct|matj?[ei]|mater|mam|ma[tj]|brat|sest|soroj|stric|tet[aeiou]?$|tast|tasc|svak|zet[aiuo]?$|snah|boter$|botr|bratran|ded|babic|prabab|praded|prastar|predni|potom|necak|dedic|sorodni|polbrat|polsest|ocim|maceh|pastork|krscen|druzin)';
    // ── se marier : « se je poročil », « so poročeni », « se je omožila »
    $sup = '(?:najvec|najpogosteje|najveckrat)';
    $w1 = '(?:(?:porocil|porocal|omozil|ozenil|vzel)[aieo]?|(?:porocen|omozen|ozenjen)(?:a|i|e|o|ih|im)?|porocn?ili)';
    $ax = '(?:se (?:je|so|sta)|(?:so|sta|je) se|(?:je|so|sta) (?:se )?(?:bil[aieo]?)|je|so|sta)';                       // « se je », « so se », « je bila »
    $wed = "(?:(?:{$ax} )?(?:se )?{$w1}(?: se)?|(?:{$ax} )?(?:sklenil|sklepal)[aieo]? (?:zakonsk[aoe] zvez[aoe]|zakon)|(?:{$ax} )?imel[aieo]? poroko)";
    $dead = "(?:(?:je|so|sta) )?(?:umrl|preminil|preminul)[aieo]?";
    $rel = '(?:ki|kateri|katere|katera)';
    $war = 'vojn(?:a|e|i|o|ah|ami)?';                                 // vojna, vojne, vojni, vojno
    $pat = '(?:(?:po|z|s) (?:ocetov[ie]|atov[ie]) (?:strani|liniji)|po (?:ocetu|atu))';
    $mat = '(?:(?:po|z|s) (?:materin[ie]|mamin[ie]) (?:strani|liniji)|po (?:materi|mami))';
    // « brez », « Kdo nima navedenega… », « Komu manjka… », « Pri kom ni znan… »
    $sans = "(?:brez|(?:{$rel} )?(?:nima|nimajo|nimata)|(?:(?:{$rel}|komu|kje|(?:pri|za) (?:kom|koga|kater(?:ih|e|em))) )?(?:(?:jim|mu|ji) )?(?:manjka(?:jo|ta)?|ni(?= (?:znan|naveden|zapisan|vpisan))|niso(?= (?:znan|naveden|zapisan|vpisan))))(?: (?:(?:znan|naveden|zapisan|vpisan)(?:ega|i|a|o|ih|e)?|noben(?:ega|e|ih)))?";
    $E = '\x{E000}.';                                               // un nom ou un lieu mis de côté par le moteur
    $gp = 'star(?:i|ih|a|e|im|ima|imi) stars(?:i|ih|ev|a|em|ema|e)';     // stari starši, stara starša (duel), starih staršev

    // ── deux liens qui se suivent : « oče mame X », « mamin oče », « žena sina X » → un seul lien (le moteur français n'en suit qu'un : « le père de la mère de X » donnerait le père de X)
    $a = '(?:a|o|i|e|ega|emu|em|im|ih|imi)?';
    $of = ['F' => ['(?:oceta|atija|ata|ocka)', "(?:ocet|at|atij|ock)[oe]v{$a}"], 'M' => ['(?:mame|matere|mamice)', "(?:mam|mater|mamic)in{$a}"], 'S' => ['(?:sina|sinov)', "sinov{$a}"], 'D' => ['(?:hcere|hcera|hcerke|hcerk)', "hcer(?:k)?in{$a}"],
        'W' => ['(?:zene|soproge|moza|soproga)', "(?:zenin|soprogin|mozev|soprogov){$a}"], 'B' => ['(?:brata|bratov|sestre|sester|bratov in sester)', "(?:bratov|sestrin){$a}"], 'b' => ['(?:brata|bratov)', "bratov{$a}"], 's' => ['(?:sestre|sester)', "sestrin{$a}"]];
    // « Koliko ima X otrok? » : le nom avant ce que l'on compte
    $many = [];
    foreach (['otrok' => "d'enfants", 'bratov in sester|sester in bratov|sorojencev' => 'de frères et sœurs', 'bratov' => 'de frères', 'sester' => 'de sœurs', 'sinov' => 'de fils', 'hcer|hcera|hcerk' => 'de filles', 'vnukov in vnukinj|vnukov' => 'de petits-enfants', 'vnukinj' => 'de petites-filles', 'pravnukov' => "d'arrière-petits-enfants",
        'potomcev' => 'de descendants', 'prednikov' => "d'ancêtres", 'zena?|soprog' => "d'épouses", 'moz' => 'de maris', 'stricev' => "d'oncles", 'tet' => 'de tantes', 'bratrancev in sestricen|bratrancev' => 'de cousins', 'sestricen' => 'de cousines', 'necakov in necakinj|necakov' => 'de neveux', 'necakinj' => 'de nièces', 'krscencev' => 'de filleuls'] as $k => $fr) {
        $many[] = ["koliko (?:(?:je|sta|so) )?(?:ima|imata|imajo|imel[aieo]?) ((?:{$E} ){1,5})(?:od )?(?:{$k})", "combien {$fr} a $1"];
    }
    $two = [];
    foreach ([['(?:oce|ocet(?:a|u|om)|ata)', ['F' => 'mon grand-père paternel', 'M' => 'mon grand-père maternel', 'W' => 'mon beau-père']],
        ['(?:mati|mama|matere|mater|materi|mamo|mami)', ['F' => 'ma grand-mère paternelle', 'M' => 'ma grand-mère maternelle', 'W' => 'ma belle-mère']],
        ['stars(?:i|a|ev|e|em|ema|ih)', ['F' => 'mes grands-parents paternels', 'M' => 'mes grands-parents maternels', 'W' => 'mes beaux-parents']],
        ['brat(?:je|a|ov|e|u|om|oma|i)?', ['F' => 'mes oncles paternels', 'M' => 'mes oncles maternels', 'W' => 'mes beaux-frères']],
        ['sest(?:ra|re|er|ri|ro)', ['F' => 'mes tantes paternelles', 'M' => 'mes tantes maternelles', 'W' => 'mes belles-sœurs']],
        ['(?:zen|soprog)(?:a|e|i|o)', ['S' => 'mes belles-filles', 'b' => 'mes belles-sœurs']], ['(?:moz(?:a|u|je)?|soprog)', ['D' => 'mes gendres', 's' => 'mes beaux-frères']],
        ['otro(?:ci|k|ke|kom)', ['B' => 'mes neveux et nièces']], ['sin(?:a|ovi|ova|ov|ove|u)?', ['B' => 'mes neveux']], ['hc(?:i|ere|era|er|eri|erka|erke)', ['B' => 'mes nièces']]] as [$k, $list]) {
        foreach ($list as $o => $fr) { [$gen, $adj] = $of[$o]; $two[] = ["(?:{$k} {$gen}|{$adj} {$k})(?= (?:od|{$E}))", preg_replace('/^m\p{L}+ /', '', $fr)]; $two[] = ["{$adj} {$k}(?= ?\\?? *$)", $fr]; }
    }

    return [
    'name' => 'slovène',
    'near' => ['cs'],
    'markers' => 'kdaj kje koliko kateri katera katere katero katerih katerem katerega kaksna kaksen kaksni kaksno rodil rodila rodili rodile rojen rojena rojeni rojene rojenih umrl umrla umrli umrle porocil porocila porocili'
        . ' porocile porocen porocena poroceni porocene poroki poroko poroka otroci otroka otrok starsi starsev starsa predniki prednikov prednik stari zenske zensk moski brez niso nista imel imela imeli najvec najdlje najstarejsi najmlajsi'
        . ' najpogostejsa najpogostejsi najpogosteje povprecna povprecje povprecju povprecno stoletju stoletje stoletja letih letu letom letoma starost smrti jaz istega isti dozivel dozivela doziveli prezivel vojna vojno vojni vojne padel padla'
        . ' zivel zivela ziveli zivele zivi zivece imena priimki priimek krstna poklic poklica poklici sorodu sorodstvu sorodnik povezava povezan povezana bratje bratov sestre sester hci hcere sinovi vnuki vnukinja okoli okrog priblizno vsaj starejsi starejsa starejse starejsih mlajsi mlajsa mlajse mlajsih'
        . ' svetovna svetovno svetovni svetovne ocetu ocetovi materini mamini materi kolenu pravi mrzli nikoli znova ponovno dvakrat veckrat datuma datum datumom povej kaj zapisi manjkajo manjka iskati iscem najdi pokazi seznam vseh vsi vse docakal docakala docakali stoletniki stoletnik koliksna porocali porocala domovino izmed vzela vzeli neporocene neporoceni samski samske najvecja najdaljse zivljenjska doba dozivetja delal delala delali rojstni rojstnega rojstvom kraj polbrat polsestra'
        . ' ' . implode(' ', array_keys($ordinals)),
    'words' => [
        '' => 'se si jih jim prosim pokazi najdi poisci isci zelim hocem videti obstaja obstajajo departmaju departmaja pokrajini pokrajine mestu obcini svoj svoje svoji svojih',
        'qui' => 'kdo koga komu', 'quels' => 'kateri katera katere katero katerega katerem katerih katerim katerimi kaksen kaksna kaksno kaksni kaksne kaj cigav cigava cigavi',
        'quand' => 'kdaj', 'où' => 'kje', 'comment' => 'kako', 'pourquoi' => 'zakaj',
        'est' => 'je', 'était' => 'bil bila bilo', 'étaient' => 'bili bile', 'a' => 'ima', 'ont' => 'imajo imata', 'avait' => 'imel imela imelo', 'avaient' => 'imeli imele',
        'de' => 'iz od o', 'et' => 'in', 'ou' => 'oziroma', 'avec' => 'z s', 'sans' => 'brez', 'pas' => 'niso nista nisem nima nimajo nimata', 'jamais' => 'nikoli nikdar', 'aucun' => 'noben nobena nobeni nobenega nihce',
        'mais' => 'ampak vendar', 'sauf' => 'razen', 'avant' => 'pred', 'après' => 'po', 'entre' => 'med', '⟨IN⟩' => 'v na', 'à' => 'k', 'pendant' => 'tekom', 'vers' => 'okoli okrog', 'depuis' => 'odkar',
        'mes' => 'moj moja moje moji mojih mojega mojemu mojem mojo mojima mojim mojimi', 'moi' => 'meni menoj', 'je' => 'jaz', 'leurs' => 'njegov njegova njegovi njegove njen njena njeni njihov njihovi njihova',
        'tous' => 'vsi vse vsa vseh vsem', 'liste' => 'seznam pregled',
        'femmes' => 'zenske zenska zensk zensko zenski zenskah deklice deklic dekleta', 'hommes' => 'moski moskih moskega moskim moska moske fantje fantov decki deckov',
        'personnes' => 'osebe oseb oseba osebi osebo osebam osebah ljudje ljudi ljudmi clovek cloveka', 'ancêtres' => 'predniki prednikov prednik prednika prednike prednikom prednikih prednica prednice prednic predniku prednico',
        'descendants' => 'potomci potomcev potomec potomca potomce potomka potomke potomstvo potomcu potomcem potomcih potomko', 'vivants' => 'ziv ziva zivi zive zivih zivec zivece zivecih ziveci', 'morts' => 'umrli umrle umrlih pokojni pokojnih mrtvi mrtvih preminuli',
        'né' => 'rodil rodila rodilo rojen rojena rojeno rojenega rojstnem', 'nés' => 'rodili rodile rojeni rojene rojenih', 'baptisé' => 'krscen krscena', 'baptisés' => 'krsceni krscene krscenih',
        'marié' => 'porocil porocila porocen porocena omozila omozena ozenil ozenjen', 'mariés' => 'porocili porocile poroceni porocene porocenih omozene', 'mort' => 'umrl umrla umrlo umrlega preminil preminila preminul preminula',
        'inhumé' => 'pokopan pokopana', 'inhumés' => 'pokopani pokopane pokopanih', 'vivaient' => 'zivel zivela zivelo ziveli zivele zivijo zivita stanoval stanovala stanovali prebival prebivala prebivali', 'connu' => 'poznal poznala poznali',
        'mariage' => 'poroka poroke poroko poroki porok porokah', 'naissance' => 'rojstvo rojstva rojstvu rojstev', 'décès' => 'smrt smrti smrtjo', 'baptême' => 'krst krsta krstu', 'inhumation' => 'pokop pokopa pogreb pogreba',
        'date' => 'datum datuma datumi datumov datumom', 'nombre' => 'stevilo', 'année' => 'leto letu letom', 'ans' => 'leta letih leti', 'âge' => 'starost starosti', 'mois' => 'mesec meseca mesecu meseci mesecih', 'jour' => 'dne dnevi dnevu',
        'siècle' => 'stoletje stoletja stoletju stoletij', 'aujourd’hui' => 'danes zdaj sedaj',
        'enfants' => 'otroci otrok otroke otroka otroku otrokom otrokoma otrocih otroki', 'fils' => 'sin sina sinovi sinov sinu sinova sinove sinom sinovoma sinovih sinovom', 'filles' => 'hci hcere hcer hcerka hcerke hcerko hcerk hceri hcerki hcerjo hcera hcerama hceram hcerah hcerami hcerkam hcerkah hcerkami',
        'petits-enfants' => 'vnuki vnukov vnuke vnukom vnukih vnukoma', 'petits-fils' => 'vnuk vnuka vnuku', 'petites-filles' => 'vnukinja vnukinje vnukinj vnukinjo vnukinji vnukinjam vnukinjah vnukinjami vnukinjama', 'arrière-petits-enfants' => 'pravnuki pravnukov pravnuke pravnukom pravnukih', 'arrière-petits-fils' => 'pravnuk pravnuka pravnuku',
        'arrière-petites-filles' => 'pravnukinja pravnukinje pravnukinj pravnukinji pravnukinjo pravnukinjam pravnukinjah pravnukinjami', 'parents' => 'starsi starsev starse starsa starsem starsema starsu starsih', 'pères' => 'oce oceta ocetu ocetje ocetov ocetom ocetoma ocete ocetih oceti', 'mères' => 'mati matere materi materjo mama materama materam materah materami',
        'grands-pères' => 'dedek dedka dedki dedkov dedku ded deda dedje dedov dedkom dedkoma dedke dedkih dedu dedom dedoma dedih', 'grands-mères' => 'babica babice babici babico babicam babicah babicami babicama', 'arrière-grands-pères' => 'pradedek pradedka pradedki pradedkov praded pradeda pradedje pradedov pradedku pradedkom pradedke pradedkih pradedu pradedom pradede pradedih',
        'arrière-grands-mères' => 'prababica prababice prababici prababico prababicam prababicah prababicami', 'frères' => 'brat brata bratje bratov brate bratu bratom bratoma bratih brati', 'sœurs' => 'sestra sestre sester sestri sestro sestrama sestram sestrah sestrami', 'frères et sœurs' => 'sorojenci sorojencev sorojenec sorojenca sorojence sorojencu sorojencem sorojencih',
        'demi-frères' => 'polbrat polbrata polbratje polbratov polbratu polbratom polbrate', 'demi-sœurs' => 'polsestra polsestre polsester polsestri polsestro polsestrami', 'conjoints' => 'zakonec zakonca zakonci zakoncev zakoncu partnerji partnerjev zakoncem zakoncema zakonce zakoncih', 'mari' => 'moz moza mozje mozu soprog soprogu soprogom', 'épouse' => 'zena zene zeni zeno soproga soproge soprogo soprogi zenami zenam zenah',
        'oncles' => 'stric strica strici stricev stricu stricem stricema stricih strice', 'tantes' => 'teta tete tet teti tetama tetam tetah tetami', 'neveux' => 'necak necaka necaki necakov necaku necakom necake necakih', 'nièces' => 'necakinja necakinje necakinj necakinjo necakinji necakinjam necakinjah necakinjami', 'cousins' => 'bratranec bratranca bratranci bratrancev bratrancu bratrance bratrancem bratrancih',
        'cousines' => 'sestricna sestricne sestricen sestricno sestricni sestricnam sestricnah sestricnami', 'beaux-pères' => 'tast tasta tastov ocim ocima tastu tastom', 'belles-mères' => 'tasca tasce tasc tasci tasco maceha macehe tascam tascah tascami', 'beaux-frères' => 'svak svaka svaki svakov svaku', 'belles-sœurs' => 'svakinja svakinje svakinj svakinjo svakinji svakinjam svakinjami',
        'gendres' => 'zet zeta zeti zetje zetov zetu zetom zetih', 'belles-filles' => 'snaha snahe snah snaho snahi pastorka pastorke pastorko snaham snahah snahami', 'beaux-fils' => 'pastorek pastorki pastorkov', 'parrains' => 'boter botru botrov botrom', 'marraines' => 'botra botre botro botrica', 'parrains et marraines' => 'botri',
        'filleuls' => 'krscenec krscenca krscenci krscencev krscenka krscenke krscencu krscencem krscence krscenko', 'héritiers' => 'dedic dedici dedicev dedinja dedinje dedicu dedice dedicem dedinjo', 'animaux' => 'zivali zival',
        'lien' => 'povezava povezavo povezave sorodstvo sorodstvu sorodstva sorodu sorodnik sorodnika sorodniki sorodnici sorodnice soroden sorodna sorodni', 'famille' => 'druzina druzine druzin druzini druzino rodbina rodbine', 'couple' => 'parov', 'générations' => 'generacij generacije generacija rodov',
        'métiers' => 'poklic poklica poklici poklicev poklicu poklice', 'lieux' => 'kraji krajev', 'communes' => 'obcine mesta mesto', 'doublons' => 'dvojniki dvojnikov dvojnik podvojeni podvojene', 'adultes' => 'odrasli odraslih odrasle',
        'premier' => 'prvi prva prvo prvem prvega', 'jeune' => 'mlad mlada mladi', 'héritage' => 'dediscina',
    ],
    // des tournures qui ne sont que slovènes, faites de mots communs avec le serbe : « Ali imam… ? », « so se rodili », « brate in sestre »
    'detect' => ['/(?<!\p{L})(?:bratje|oče|starši|učakal[aieo]?)(?!\p{L})/iu' => 1, '/(?<!\p{L})(?:o[cč]etov|materin|h[cč]erin|mo[zž]ev)(?:a|o|i|e|ega|emu|em|im|ih|imi)?(?!\p{L})/iu' => 2,
        '/(?<!\p{L})(?:je\s+padel|dedič\p{L}{0,3})(?!\p{L})/iu' => 1, '/(?<!\p{L})bi\s+(?:bil|imel)(?!\p{L})/iu' => 2, '/(?<!\p{L})\p{Lu}\p{Ll}{3,}ov(?:i|ih)(?!\p{L})/u' => 1, '/^\s*ali\s.{2,120}?\s(?:še|že|živ[iao]?|ima|imel[aio]?|bil[aio]?|poročen[aio]?|rojen[aio]?|umrl[aio]?)(?!\p{L})/iu' => 1, '/(?<!\p{L})(?:pri\s+kom|ni\s+znan[aoi]?|izhaja(?:jo|l[aio]?)?)(?!\p{L})/iu' => 2, '/(?<!\p{L})s\s+[cč]im\s+se\s+(?:je|sta|so)(?!\p{L})/iu' => 3,
        '/^\s*ali\s+(?:je|so|sta|sem|smo|ste|ima|imam|imamo|imajo|imata|ni|niso|nista)(?!\p{L})/iu' => 2,
        '/(?<!\p{L})(?:so|sta)\s+(?:se\s+)?(?:rodil|umrl|poro[cč]il|[zž]ivel|imel|bil|delal|padl)[aie](?!\p{L})/iu' => 1,
        '/(?<!\p{L})(?:brat(?:je|e|ov)|sest(?:re|er)|o[cč]e|mati|mo[zž]|[zž]ena|star[sš](?:i|ev)|otroci|dedki|babice|strici|tete|vnuki)\s+in\s+\p{Ll}/u' => 1],
    'rules' => static fn(string $Y, string $N, string $months): array => [
        ["(?:kdo )?(?:(?:se )?(?:je|so|ima|imajo|praznuje) )?(?:(?:se )?(?:rodil|rojen)[aieo]? |rojstni dan |rojstvo |bil[aio]? rojen[aio]? )?(?:na )?(?:isti dan|istega dne)(?: v letu)?,? (?:kot|ko|kakor) (?:sem )?(?:se )?(?:jaz|sem se rodila? ?(?:jaz)?)(?: (?:se )?(?:rodil[ao]?|rojen[ao]?))?", 'qui est né le même jour que moi'],
        ['(?:na )?(?:isti dan|istega dne) (?:kot|kakor)', 'le même jour que'],
        // « ob koncu 18. stoletja », « v prvi polovici… » : le moteur français ne garde que le siècle
        ['(?:(?:ob|na|proti|v|do|od|okoli) )?(?:(?:samem|samega|sam) )?(?:konec|koncu|konca)(?= {1,2}\x{E001})', 'fin'], ['(?:(?:ob|na|proti|v|do|od|okoli) )?(?:(?:samem|samega|sam) )?(?:zacetku|zacetek|zacetka)(?= {1,2}\x{E001})', 'début'], ['(?:(?:ob|na|proti|v|do|od|okoli) )?(?:(?:samem|samega|sam) )?(?:sredi|sredini|sredine|prelomu|prehodu)(?= {1,2}\x{E001})', 'milieu'], ['(?:(?:ob|na|proti|v|do|od|okoli) )?(?:(?:samem|samega|sam) )?(?:(?:prvi|prve|drugi|druge) )?polovic(?:i|e|o)(?= {1,2}\x{E001})', 'moitié'],
        // mon lien avec X : « V kakšnem sorodu sem z… », « Kakšna je moja povezava z… », « Kaj mi je… »
        ['(?:kaksn[aoe] (?:je |imam )?)?(?:moja |moje |nasa )?(?:sorodstven[aoe] |druzinsk[aoe] )?(?:povezav[aeo]|sorodstvo|vez) (?:med (?:menoj|mano) in|z|s)(?= ' . $E . ')|(?:kako|kaj) (?:sem|sva) (?:(?:si )?v sorodu|povezan[ai]?|sorod(?:en|na|nik|nica)) ?(?:z|s)?|v kaksn(?:em|i) (?:sem |sva )?(?:sorodstven(?:em|i) |druzinsk(?:em|i) )?(?:sorodu|sorodstvu|razmerju|odnosu|povezavi)(?: sem| sva)? (?:z|s)|(?:sem|ali sem) (?:v sorodu|sorod(?:en|na)|povezan[a]?) (?:z|s)|(?:kaj|kdo) (?:mi je|je meni|mi je bil[a]?|je bil[a]? meni)(?= ' . $E . ')', 'mon lien avec'],
        // « Kdo je živel v Lillu? » (sans date) : « a vécu à » garde toutes les fiches de ce lieu, « vivait à » seulement les résidences ; « Kdo je padel pri Verdunu? »
        ["(?:(?:je|so|sta) )?(?:zivel|stanoval|prebival)[aieo]?(?= (?:v|na|pri) {$E} ?\?? *$)", 'a vécu'], ["(?:(?:je|so|sta) )?pad(?:el|la|li|le)(?= (?:v|na|pri) {$E})", 'mort'], ["pri(?= {$E})", 'à'],
        // le lien entre deux personnes : « Kakšna je vez med X in Y? », « V kakšnem sorodu je X z Y? », « Kako sta povezana X in Y? »
        ['(?:kaks(?:en|na|no|ne) (?:je|sta|so) )?(?:sorodstven[aoei] |druzinsk[aoei] |krvn[aoei] )?(?:vez|zvez[aeo]|odnos|razmerje|povezav[aeo]|sorodstvo)(?= med )', 'quel est le lien'],
        ["(?:v )?kaks(?:en|na|no|nem|ni) (?:je |sta |ima )?(?:sorodstven(?:a|o|em|i) |druzinsk(?:a|o|em|i) )?(?:vezi?|odnosu?|razmerj[eu]|povezav[aio]|sorodstv[ou]|sorodu) (?:je |sta |ima )?((?:{$E} ){1,5})(?:z|s|do)(?= {$E})", 'quel est le lien entre $1et'],
        ["(?:(?:kako|ali) )?(?:je|sta) (?:bil[ao]? )?((?:{$E} ){1,5})(?:v sorodu|(?:sorodno |sorodstveno |druzinsko )?povezan[ao]?|sorod(?:en|na|nik|nica)) (?:z|s)(?= {$E})", 'quel est le lien entre $1et'],
        ["(?:kako|ali) (?:sta|so) (?:si )?(?:med seboj )?(?:v sorodu|(?:sorodno |sorodstveno |druzinsko )?povezan[aei]|sorodn(?:i|a|e|ik[ai]|ic[ie]))(?= {$E})", 'quel est le lien entre'],
        // « S kom je bil poročen Jean? », « Koga je vzela Marie? », « Čigav sin je Jean? » : le conjoint, les parents…
        ["s kom (?:(?:se|je|sta|so|bil[aieo]?) ){1,3}{$w1}(?= {$E})|(?:koga|kdo) (?:je|sta) (?:vzel|porocil)[aieo]?(?= {$E})|kdo se je porocil[ao]? (?:s|z)(?= {$E})", 'conjoint de'], ["(?:s kom|koga) (?:(?:se|je|sta|so|bil[aieo]?) ){1,3}((?:{$E} ){1,5})(?:bil[aieo]? )?{$w1}", 'conjoint de $1'],
        ["cigav[ao]? (?:sin|hc(?:i|erka)|otrok) je(?: bil[ao]?)?(?= {$E})", 'les parents de'], ["cigav[ao]? (?:brat|sestra) je(?: bil[ao]?)?(?= {$E})", 'les frères et sœurs de'], ["cigav[ao]? (?:oce|mati|mama) je(?: bil[ao]?)?(?= {$E})", 'les enfants de'],
        ["cigav[ao]? (?:moz|zena|soprog[a]?|zakonec) je(?: bil[ao]?)?(?= {$E})", 'conjoint de'], ["cigav[ao]? (?:vnuk|vnukinja) je(?: bil[ao]?)?(?= {$E})", 'les grands-parents de'],
        // le mois, la saison, le lieu où l'on naît / meurt le plus (« V katerem mesecu se je rodilo največ otrok? »)
        ["(?:v (?:katerem|kaksnem) mesecu|kateri mesec|katerega meseca) (?:(?:se je|so se|se|je bilo|je) )?(?:(?:ljudje|otroci|predniki) )?(?:{$sup} )?(?:rod(?:i|ijo|il[aieo]|ili)|rojeva(?:l[aieo]|jo)?|rojstev|rojenih)(?: {$sup})?(?: (?:ljudi|oseb|otrok))?", 'en quel mois naît-on le plus'],
        ["(?:v (?:katerem|kaksnem) mesecu|kateri mesec|katerega meseca) (?:(?:je bilo|je|so|se) )?(?:(?:ljudje|predniki) )?(?:{$sup} )?(?:umr(?:e|ejo|l[aieo])|umira(?:l[aieo]|jo)?|smrti)(?: {$sup})?(?: (?:ljudi|oseb))?", 'en quel mois y a-t-il le plus de décès'],
        ["(?:v (?:katerem|kaksnem) letnem casu|kateri letni cas) (?:(?:se je|so se|se|je bilo|je) )?(?:(?:ljudje|otroci|predniki) )?(?:{$sup} )?(?:rod(?:i|ijo|il[aieo]|ili)|rojeva(?:l[aieo]|jo)?|rojstev|rojenih)(?: {$sup})?(?: (?:ljudi|oseb|otrok))?", 'en quelle saison naît-on le plus'],
        ["(?:v (?:katerem|kaksnem) letnem casu|kateri letni cas) (?:(?:je bilo|je|so|se) )?(?:(?:ljudje|predniki) )?(?:{$sup} )?(?:umr(?:e|ejo|l[aieo])|umira(?:l[aieo]|jo)?|smrti)(?: {$sup})?(?: (?:ljudi|oseb))?", 'en quelle saison y a-t-il le plus de décès'],
        ["kje (?:se je|so se) (?:{$sup} (?:(?:ljudi|oseb|otrok) )?rodil[aieo]|rodil[aieo] {$sup})(?: (?:ljudi|oseb|otrok))?|kje je (?:(?:bilo )?rojenih {$sup}|{$sup} rojenih)(?: (?:ljudi|oseb))?", 'lieux de naissance les plus fréquents'],
        ["kje (?:je|so) (?:{$sup} (?:(?:ljudi|oseb) )?umrl[aieo]|umrl[aieo] {$sup})(?: (?:ljudi|oseb))?", 'lieux de décès les plus fréquents'],
        ['koliko (?:ima(?:m|mo) |poznam |je |ima moje drevo |ima drevo )?(?:znanih )?(?:rodov|generacij)(?: (?:ima(?:m|mo)|poznam|je|prednikov))?(?: v (?:(?:mojem|nasem|tem) )?(?:drevesu|rodovniku|bazi))?', 'combien de générations'],
        ['koliko (?:let )?bi (?:danes |zdaj |sedaj )?(?:imel[aieo]?|bil[aieo]? star[aieo]?|bil[aieo]?)(?: danes| zdaj| sedaj)?(?: star[aieo]?)?(?: let)?|kako star[aieo]? bi (?:danes |zdaj |sedaj )?bil[aieo]?', 'quel âge aurait'],
        // moyennes (avant « ob smrti » seul)
        ['povprecn(?:a|e|i|o) starost(?:i)? (?:starsev |mater |ocetov |zensk |moskih )?ob rojstvu prvega (?:otroka|potomca)', 'âge moyen au premier enfant'],
        ['povprecn(?:a|e|i|o) starost(?:i)? (?:ob (?:prvi |sklenitvi )?(?:porok[iae]|zakonske zveze|zakona)|pri (?:prvi )?poroki|zeninov(?: in nevest)?|nevest(?: in zeninov)?|mladoporoce\p{L}+)', 'âge moyen au mariage'],
        ['povprecn(?:a|e|i|o) starost(?:i)? (?:ob |pri |v trenutku |v casu )(?:smrti|umrl\p{L}+)|(?:povprecn(?:a|e|i|o) )?(?:pricakovan(?:a|e|i|o) )?zivljenjsk(?:a|e|i|o) dob(?:a|e|i|o)|(?:povprecn(?:a|e|i|o) |pricakovan(?:a|e|i|o) )+(?:trajanje|dolzin(?:a|e|i|o)|dolgost) zivljenja|povprecn(?:a|e|i|o) (?:dolzin(?:a|e|i|o)|dolgost) zivljenja|povprecno (?:so )?(?:ziveli|docakali)', 'âge moyen au décès'],
        ['koliko (?:let imam|sem star[a]?|let sem star[a]?)', 'quel âge a moi'], ['prisel (?:je )?na svet|(?:je |so |sta )?pris(?:el|la|li|le) na svet', 'né'],
        ...$many,
        ['koliko (?:let )?(?:ima|je star[aieo]?|imata|imajo)(?: let)?(?= ' . $E . ')', 'quel âge a'],
        ["(?:(?:pri|v) (?:kateri|kaksni) starosti|pri (?:koliko|katerih|kolikih) letih|(?:kako|koliko) star[aieo]?) {$dead}", 'à quel âge est mort'], ["(?:(?:pri|v) (?:kateri|kaksni) starosti|pri (?:koliko|katerih|kolikih) letih|(?:kako|koliko) star[aieo]?) {$wed}", "à quel âge s'est marié"],
        ['koliko let (?:je|sta|so) (?:zivel|docakal|dozivel|ucakal)[aieo]?|koliko let (?:je|sta|so) bilo|koliko (?:let )?(?:je |sta |so )?(?:bil[aieo]? star[aieo]?|imel[aieo]?|star[aieo]? bil[aieo]?)(?: let)?|(?:kako|koliko) star[aieo]? (?:je|sta|so) (?:bil[aieo]?)?|koliko (?:je|sta|so) (?:bil[aieo]? )?star[aieo]?(?: bil[aieo]?)?|(?:pri|v) (?:kateri|kaksni) starosti|pri (?:koliko|katerih|kolikih) letih|(?:koliko let|kaksno starost|katero starost) (?:je |sta |so )?(?:docakal|dosegel|dosegl)[aieo]?', 'quel âge avait'],
        ['ko (?:je|sta|so) (?:umrl|preminil|preminul)[aieo]?|(?:ob|v trenutku|v casu|na dan|v uri) (?:svoji |svoje |njegovi |njeni |njegove |njene )?smrti', 'à sa mort'],
        ["ko (?:se je|sta se|so se|je|sta|so) (?:bil[aieo]? )?{$w1}|(?:ob|na dan|v casu|na) (?:svoji |svoje |njegovi |njeni |prvi |sklenitvi )?(?:poroki|poroke|zakonske zveze)", 'à son mariage'],
        ['starost(?:i)? (?:ob |pri )?smrti', 'âge au décès'], ['median(?:a|e|o|i|sk[ai]) starost(?:i)?', 'âge médian'],
        // records (avant les propositions relatives)
        ["(?:kdo |kateri )?(?:(?:je|je bil) )?(?:moj |nas |mojega |nasega )?(?:najstarejs(?:i|ega|ih|a|e)|najbolj oddaljen(?:i|ega)?|najdavnejs(?:i|ega)|najzgodnejs(?:i|ega)|prvi znan[i]?) (?:znan(?:i|ega|ih) )?(?:prednik(?:a|i|ov)?|prednica)", "quel est l'ancêtre le plus ancien"],
        ["(?:(?:je|so|sta) )?(?:najdlje|najdalje) (?:(?:je|so|sta) )?(?:zivel[aieo]?|zivijo|zivi)|(?:(?:je|so|sta) )?(?:zivel[aieo]?|zivi|zivijo) (?:najdlje|najdalje)|(?:(?:je|so|sta) )?(?:docakal|dosegel|dosegl)[aieo]? (?:najvisjo|najvecjo) starost|najvisj[ao] starost|najdaljs(?:e|ega|i|a) (?:zivljenje|zivljenja)|{$dead} (?:najstarejs[iae]|v najvisji starosti)|(?:je|so|sta) (?:bil[aieo]? )?najstarejs[iae]", 'a vécu le plus longtemps'],
        ["{$dead} (?:kot )?(?:najmlajs[iae]|v najnizji starosti)|najmlajs[iae] (?:je|so|sta) umrl[aieo]?|najmlajs[iae] umrl[iae]", 'mort le plus jeune'],
        ["{$wed} (?:kot )?(?:najmlajs[iae]|najprej)|(?:najmlajs[iae]|najprej) {$wed}|najmlajs[iae] (?:nevest[ae]?|zenin[ia]?)", "s'est marié le plus jeune"],
        ["{$wed} (?:kot )?(?:najstarejs[iae]|najkasneje|najpozneje)|(?:najstarejs[iae]|najkasneje|najpozneje) {$wed}|najstarejs[iae] (?:nevest[ae]?|zenin[ia]?)", "s'est marié le plus tard"],
        ['najvecj(?:a|o|e|i) (?:starostn(?:a|o|e|i) razlik(?:a|o|e|i)|razlik(?:a|o|e|i) v (?:letih|starosti))(?: med (?:zakonc(?:i|ema|a)|mozem in zeno|zeno in mozem|partnerj(?:i|ema)))?', "plus grand écart d'âge entre époux"],
        ['kater(?:a|o) (?:zensk[ao]|mati|mama) (?:je )?(?:imela|ima|rodila) najvec otrok', "quelle femme a eu le plus d'enfants"], ['(?:z )?najvec otroki?|najstevilcnejs(?:a|e|o|ih) druzin(?:a|e|o)?|najvecj(?:a|e|o|ih) druzin(?:a|e|o)?', "le plus d'enfants"],
        ['(?:(?:je|so|sta) )?docakal[aieo]? (?:vsaj |vec kot )?(?:100|sto) let|stoletnik(?:i|ov|a)?|stoletnic(?:e|a)?|sto let star(?:i|e|ih)', 'centenaires'],
        // les propositions relatives : « ki so se rodile v… », « ki so umrli… »
        ["(?:{$rel} |kdo )?(?:(?:se )?(?:ni|niso|nista) (?:se )?(?:bil[aieo]? )?|niso se )(?:rodil|rojen)[aieo]?", 'pas nés'], ["(?:{$rel} |kdo )?(?:se )?(?:ni|niso|nista) (?:se )?umrl[aieo]?", 'pas morts'],
        ["{$rel} {$ax} (?:rodil|rojen)[aieo]?", 'nés'], ["{$rel} {$dead}", 'morts'], ["{$rel} {$wed}", 'mariés'], ["{$rel} {$ax} krscen[aieo]?", 'baptisés'], ["{$rel} {$ax} pokopan[aieo]?", 'inhumés'],
        ['sta se rodil[aie]|sta (?:bil[aie] )?rojen[aie]', 'sont nés'], ['sta umrl[aie]', 'sont morts'], // le duel : « Kje sta se rodila starša… »
        ['prihaja(?:jo|ta)? iz|izvira(?:jo|ta)? iz|izhaja(?:jo|ta)? iz', 'né à'],
        // comptes
        ['koliko (?:oseb|ljudi|imen)(?: je| imam| imamo)? v (?:(?:mojem|nasem|tem) )?(?:drevesu|bazi|rodovniku|druzinskem drevesu)|koliko (?:oseb|ljudi) (?:imam|imamo|je)|koliko je (?:oseb|ljudi)(?: v (?:(?:mojem|nasem|tem) )?(?:drevesu|bazi|rodovniku|druzinskem drevesu))?', 'combien de personnes'],
        ['koliko (?:je |imam |imamo )?zivali(?: je| imam| imamo)?(?: v (?:(?:mojem|nasem|tem) )?(?:drevesu|bazi|rodovniku|druzinskem drevesu))?', "combien d'animaux"],
        ['koliko (?:(?:imamo?|poznamo?) (?:znanih )?prednikov|(?:znanih )?prednikov (?:imamo?|poznamo?))', "combien d'ancêtres ai-je"],
        ['koliko ima(?:m|mo|va)|koliko(?= [^?.,]{1,60} ima(?:m|mo|va)(?: ?\?|$))', 'mes'], ['ima(?:m|mo|va)(?= ?\?|$)', ''], // « combien de X ai-je » n'est pas compris en français, « mes X » donne le compte
        ['(?:(?:je|so|sta) )?(?:delal|sluzil)[aieo]? kot', 'était'], ['koliko', 'combien de'], ['povprecno stevilo otrok|povprecnega stevila otrok', "nombre moyen d'enfants"],
        ['(?:kaj|kdo) (?:je|sta|so) bil[aieo]? po poklicu|kaj (?:je|so|sta) (?:bil[aieo]?|delal[aieo]?|pocel[aieo]?)(?= ' . $E . ')|(?:kaksen|kateri|kaj) (?:je bil |je |imel )?(?:poklic|delo)(?: (?:je|sta|so) (?:imel|opravljal)[aieo]?| ima| je bil)?(?= ' . $E . ')|s cim se (?:je|sta|so) (?:ukvarjal|prezivljal)[aieo]?|kako se (?:je|sta|so) prezivljal[aieo]?', 'quel métier avait'], ['od kod (?:je|sta|so|prihaja|izhaja|izvira)(?:jo|ta)?(?: (?:bil|prisel|prisl|izhajal|izviral|prihajal)[aieo]?)?(?: doma)?(?= ' . $E . ')', 'où est né'],
        ['najpogostejs(?:i|a|e|o|ih|im|imi|ega)|najbolj (?:pogost|razsirjen|priljubljen)(?:i|a|e|o|ih)|najobicajnejs(?:i|a|e|ih)|najbolj obicajn(?:i|a|e|ih)|najpriljubljenejs(?:i|a|e|ih)', 'les plus fréquents'],
        ["(?:(?:se je|so se|sta se|se) )?(?:ljudje |pari |predniki )?(?:najpogosteje|najvec|najveckrat) (?:(?:se je|so se|se) )?(?:porocalo|{$w1})|(?:(?:je )?bilo |je )?najvec (?:porok|zakonov)|(?:(?:se je|so se|se) )?{$w1} najpogosteje", 'marié le plus'],
        ['(?:(?:je )?bilo |je )?najvec rojstev|(?:(?:se je|so se) )?(?:najpogosteje|najvec) (?:rojevalo|rodilo|rojevali)|(?:se je|so se) (?:rojevalo|rodilo|rodili) najvec(?: otrok)?', 'né le plus'], ['(?:(?:je )?bilo |je )?najvec (?:smrti|umrlih)|(?:(?:je|so) )?najvec (?:umrlo|umiralo|umirali)|(?:(?:je|so) )?(?:umiralo|umirali|umrlo) najvec|(?:so )?najpogosteje umirali', 'mort le plus'],
        ['najvec(?= \d)', 'au plus'], ['najpogosteje|najvec|najveckrat', 'le plus'], ['najstarejs(?:i|a|e|ega|ih|o)', 'le plus vieux'], ['najmlajs(?:i|a|e|ega|ih|o)', 'le plus jeune'],
        ['kako (?:se )?(?:je|sta|so) (?:se )?(?:bilo )?(?:ime|imenoval[aieo]?)|kako se imenuje(?:jo|ta)?|kako je ime|kaksno je (?:bilo )?ime', 'qui est'],
        ["(?:{$rel} )?(?:jim |mu |ji )?(?:je |se )?(?:ime |imenuje(?:jo)?|imenoval[aieo]?)(?: je)?|(?:ima|imajo|nosi|nosijo) ime|po imenu|z imenom", 'prénommés'], ['(?:krstn(?:a|ih|o)|osebn(?:a|ih|o)|lastn(?:a|ih|o)) (?:imen(?:a|i)?|ime)|imen(?:a|i)?|ime', 'prénoms'], ['(?:s|z) priimkom|(?:ki )?se pise(?:jo)?', ''], ['priimk(?:i|ov|a|e)|priimek', 'noms'],
        // guerres et époques
        ['(?:(?:je|so|sta) )?(?:dozivel|prezivel|izkusil|poznal|pomnil)[aieo]?', 'a connu'],
        ["(?:med |v casu |v )(?:velik(?:o|e|i) {$war}|(?:prv(?:o|e|i)|1\\.?|i\\.?) (?:svetovn(?:o|e|i)|sv\\.?) {$war})", 'pendant la grande guerre'], ["velik(?:a|e|i|o) {$war}|(?:prv(?:a|e|i|o)|1\\.?|i\\.?) (?:svetovn(?:a|e|i|o)|sv\\.?) {$war}|1914 ?[-–] ?1918", 'la grande guerre'],
        ["(?:med |v casu |v )(?:drug(?:o|e|i)|2\\.?|ii\\.?) (?:svetovn(?:o|e|i)|sv\\.?) {$war}", 'pendant la seconde guerre mondiale'], ["(?:drug(?:a|e|i|o)|2\\.?|ii\\.?) (?:svetovn(?:a|e|i|o)|sv\\.?) {$war}|1939 ?[-–] ?1945", 'la seconde guerre mondiale'],
        ["(?:francosko-prusk|prusko-francosk)(?:a|e|i|o) {$war}|{$war} (?:v letu |iz leta |leta )?1870(?: ?[-–] ?1871)?", 'la guerre de 1870'], ["alzirsk(?:a|e|i|o) {$war}", "la guerre d'algérie"],
        ['francosk(?:a|e|i|o) revolucij(?:a|e|i|o)|revolucij(?:a|e|i|o)', 'la révolution française'], ["prv(?:o|ega|em) (?:francosk(?:o|ega|em) )?cesarstv(?:o|a|u)|napoleon(?:ov|sk)(?:a|e|i|o|ih|em) (?:dob(?:a|e|i|o)|vojn(?:e|ah|ami)?|cas(?:i|ih|u)?)|(?:v casu|za casa) napoleona|pod napoleonom", 'le premier empire'],
        ['parisk(?:a|e|i|o) komun(?:a|e|i|o)', 'la commune de paris'], ['spansk(?:a|e|i|o) grip(?:a|e|i|o)', 'la grippe espagnole'], ['belle epoque', 'la belle époque'],
        ["(?:(?:je|so|sta) )?(?:padel|padl|umrl|dal|zrtvoval)[aieo]? (?:zivljenje )?za domovino|padli za domovino", 'mort pour la France'],
        ["(?:{$rel} )?(?:(?:je|so|sta) )?(?:padel|padl[aieo]?)(?: (?:v |na |med )(?:{$war}|front[iao]|boju|bojih|bojiscu))?|(?:{$rel} )?{$dead} (?:v|na|med) (?:{$war}|front[iao]|boju|bojih|bojiscu)|(?:vojne )?zrtve(?: vojne)?", 'mort à la guerre'],
        ["med {$war}|v casu {$war}", 'pendant la guerre'], ['v casu|za casa|v obdobju|med trajanjem', 'pendant'], ["med(?= \\x{E001})", 'pendant'],
        // absences
        ["(?:{$rel} |jez )?(?:niso|ni|nista) (?:bil[aieo]? )?(?:med |izmed )?(?:mojimi |moji |moj |mojih |nasi |nasimi )?prednik(?:i|ov|a|om)?|neprednik(?:i|ov)?", 'qui ne sont pas des ancêtres'],
        ["{$sans} (?:datum(?:a|i)? )?smrti|(?:z (?:neznanim|manjkajocim) datumom|manjkajoc(?:i|e|ih) datum(?:i|e|ov)?) smrti", 'sans date de décès'],
        ["{$sans} (?:(?:datum(?:a|i)? )?rojstva|rojstn(?:ega|i) datum(?:a|i)?)|(?:z (?:neznanim|manjkajocim) datumom|manjkajoc(?:i|e|ih) datum(?:i|e|ov)?) rojstva", 'sans date de naissance'],
        ["{$sans} datum(?:a|i)? poroke|(?:z (?:neznanim|manjkajocim) datumom|manjkajoc(?:i|e|ih) datum(?:i|e|ov)?) poroke", 'sans date de mariage'],
        ['(?:datum(?:i|a)? rojstva|rojstni datum)(?= ' . $E . ')', 'quand est né'], ['datum(?:i|a)? smrti(?= ' . $E . ')', 'quand est mort'], ['datum(?:i|a)? poroke(?= ' . $E . ')', "quand s'est marié"], ['(?:rojstni kraj|kraj rojstva)(?= ' . $E . ')', 'où est né'], ['kraj smrti(?= ' . $E . ')', 'où est mort'],
        ['datum(?:i|a)? rojstva|rojstn(?:i|ega) datum(?:a|i)?', 'date de naissance'], ['datum(?:i|a)? smrti', 'date de décès'], ['datum(?:i|a)? poroke', 'date de mariage'], ['rojstn(?:i|ih) kraj(?:i|ev)?|kraj(?:i|ev)? rojstva', 'lieux de naissance'], ['kraj(?:i|ev)? smrti', 'lieux de décès'],
        ["{$sans} stars(?:ev|e|i)|z neznanimi starsi", 'sans parents connus'], ["{$sans} vir(?:a|ov|e|i)?", 'sans source'],
        ["{$sans} (?:poklica?|zaposlitve)", 'sans profession'],
        ["brez otrok|brez potomcev|(?:{$rel} |kdo )?(?:(?:nikoli )?(?:ni|niso|nista) (?:nikoli )?imel[aieo]? otrok|(?:nima|nimajo|nimata) otrok)", 'sans enfant'],
        ["(?:{$rel} |kdo )?(?:se )?(?:nikoli )?(?:se )?(?:ni|niso|nista) (?:se )?(?:nikoli )?(?:bil[aieo]? )?(?:nikoli )?{$w1}|(?:nikoli )?neporocen(?:i|a|e|ih)?|nikoli porocen(?:i|a|e|ih)?|samsk(?:i|a|e|ih)|star(?:a|e) device?|star(?:i|a) samc[ia]|(?:{$rel} |kdo )?(?:(?:ni|niso|nista) )(?:nikoli )?(?:sklenil|sklepal)[aieo]? (?:zakonske zveze|zakona)|(?:{$rel} |kdo )?(?:ni|niso|nista) (?:nikoli )?imel[aieo]? poroke", 'jamais mariés'],
        ["(?:{$rel} |kdo )?(?:{$ax} )?(?:znova|ponovno|vnovic|drugic|dvakrat|2x|veckrat) {$w1}|(?:{$rel} |kdo )?(?:{$ax} )?{$w1} (?:znova|ponovno|vnovic|drugic|dvakrat|veckrat)", 'remariés'],
        ["(?:se )?{$w1} (?:ali|in|oziroma) (?:se )?{$w1}|(?:sklenil|sklepal)[aieo]? (?:zakonsk[aoe] zvez[aoe]|zakon)|imel[aieo]? poroko|(?:sta|so) se vzel[aieo]", 'marié'],
        ["(?:{$rel} )?(?:se )?se (?:zivi(?:jo|ta)?|zivec(?:i|e|ih))|{$rel} (?:zivi(?:jo|ta)?|(?:je|so|sta) (?:se )?ziv[aieo]?)|(?:zivi(?:jo|ta)?|(?:je|so|sta) (?:se )?ziv[aieo]?) se vedno|zivec(?:i|e|ih)", 'vivants'],
        ['(?:(?:je|so|sta) )?docakal[aieo]? ' . $N . ' let', 'mort à $1 ans'], ['(?:(?:je|so|sta) )?docakal[aieo]?(?= {1,2}\x{E001})', 'mort'],
        // âge en telle année : « Kdo je bil star 20 let leta 1914? », « Kdo je imel leta 1914 dvajset let? »
        ["(?:kdo )?(?:(?:je|so|sta) )?(?:bil[aieo]? star[aieo]?|imel[aieo]?|star[aieo]? bil[aieo]?) {$N} let (?:v )?(?:leta |letu |l\\. )?{$Y}", 'qui avait $1 ans en $2'],
        ["(?:kdo )?(?:(?:je|so|sta) )?(?:bil[aieo]?|imel[aieo]?) (?:v )?(?:leta |letu |l\\. )?{$Y} (?:star[aieo]? )?{$N} let|(?:kdo )?(?:(?:je|so|sta) )?(?:v )?(?:leta |letu |l\\. )?{$Y} (?:bil[aieo]? star[aieo]?|imel[aieo]?|star[aieo]?) {$N} let", 'qui avait $2 ans en $1'],
        ['star(?:a|i|e|o|ih)? ' . $N . ' let', 'à $1 ans'],
        ["(?:v starosti )?(?:med|od) {$N} (?:in|do) {$N} let(?:i|om|oma|a)?", 'entre $1 et $2 ans'],
        // un âge avant le verbe (« pri 20 letih se je poročil ») : après, comme en français
        ['(\x{E001}.) +' . $wed, 'marié $1'], ['(\x{E001}.) +' . $dead, 'mort $1'],
        // années
        ["med (?:letom |letoma |leti |letih )?{$Y} (?:in|do) (?:letom )?{$Y}|(?:v )?(?:letih|obdobju) (?:od )?{$Y} ?(?:do|[-–—]) ?{$Y}|{$Y} ?[-–—] ?{$Y}", 'entre $1 et $2'],
        ["(?:v )?(?:letih|leta) {$Y} (?:in|ali) {$Y}", 'en $1 et $2'], ["od (?:leta |l\\. )?{$Y} (?:pa )?do (?:leta |l\\. )?{$Y}", 'de $1 à $2'],
        ['(?:v )?(?:leta|letu|leto) (i{1,3}|iv|v|vi{1,3}|ix|x|xi{1,3}|xiv)(?: (?:republike|revolucije|republikanskega koledarja))?', "en l'an $1"],
        ['(?:(?:v|iz|od|do|med) )?letih (\d{3})0', 'dans les années $10'],
        ["(?:nekje |nekako )?(?:okoli|okrog|priblizno|pribl\\.|cca\\.?|ca\\.?|circa|nekje|proti) (?:v )?(?:leta |letu |l\\. )?{$Y}", 'vers $1'],
        ["(?:pred|do|prej kot) (?:v )?(?:letom |leta |letu |l\\. )?{$Y}", 'avant $1'], ["(?:po|kasneje kot|pozneje kot) (?:letu |leta |l\\. )?{$Y}", 'après $1'], ["od (?:leta |l\\. )?{$Y}(?: (?:dalje|naprej))?", 'depuis $1'],
        ["(?:v )?(?:leta|letu|leto|l\\.) (?:gospodovega )?{$Y}|v {$Y}", 'en $1'], ['dne(?= [\x{E001}\d])', 'le'],
        ['v (?:katerem|kaksnem) mesecu|kateri mesec|katerega meseca', 'en quel mois'], ['v (?:katerem|kaksnem) letu|katerega leta|katero leto', 'en quelle année'], ['v (?:katerem|kaksnem) letnem casu|kateri letni cas', 'en quelle saison'], ['letn(?:i|ih|em) cas(?:i|ih|u|ov)?', 'saisons'],
        // quantités
        ['vsaj|najmanj', 'au moins'], ['vec kot|vec kakor', 'plus de'], ['manj kot|manj kakor', 'moins de'], ['najvec', 'au plus'], ['natanko|tocno|natancno', 'exactement'],
        ["(?:{$rel} )?(?:(?:je|so|sta) )?(?:imel[aieo]?|imajo|imata) otroke|z otroki", 'ayant eu des enfants'], ['povprecno|v povprecju', 'en moyenne'],
        ['(?<!\x{E001}.  )(?:(?:samo|le|zgolj) )?(?:1|enega|enim) (?:otrok(?:a|om)|potomc(?:a|em))', 'un seul enfant'], // mais « več kot 1 otrokom » : plus de 1
        // outils de l'app
        ['(?:kateri|kaksni|katere) (?:maticni )?(?:vpisi|zapisi|dokumenti|listine|akti) mi (?:se )?manjkajo|kaj mi (?:se )?manjka|manjkajoc[ie] (?:maticni )?(?:vpisi|zapisi|dokumenti|listine|akti)', 'quels actes me manquent'],
        ['kje (?:naj |lahko |moram )?(?:iscem|isces|iskati|poiscem|poiskati)', 'où chercher'], ['podvojen(?:i|e) (?:osebe|zapisi)', 'doublons'],
        ['umrl[aieo]? pred (?:svojim |lastnim )?rojstvom', 'mort avant sa naissance'], ['(?:nemogoc|napacn|neskladn|nesmiseln|cudn)(?:i|e|a|ih|imi) datum(?:i|ov|a|ih)?|napake v datumih', 'dates incohérentes'],
        ['(?:povej|povejte|pripoveduj) (?:mi )?(?:kaj |nekaj |vec )?o|kaj (?:ves|veste|vemo) o|(?:kdo) (?:je bil[a]?|je|bil[a]? je)(?= ' . $E . ')', 'parle-moi de'],
        ['na (?:en |vsak |posamezen )?(?:zakonski )?par|na zakon|(?:en|vsak) par', 'par couple'], ['na (?:eno |vsako )?druzino', 'par famille'], ['(?:med|izmed) (?:mojimi |mojih |nasimi |nasih )?predniki?(?:ov)?', 'parmi mes ancêtres'], ['izmed', 'de'],
        ['(?:ali )?ima(?:m|mo|va)', 'mes'],
        // parenté composée
        ...$two, ['moj(?:a|e|i|o) (?:mam(?:a|e|i|o)|mat(?:i|er|ere|eri|erjo))', 'ma mère'], ['moj(?:|ega|emu|em|im) (?:oc(?:e|eta|etu|etom)|at(?:a|i|ija|iju)|ock(?:a|u))', 'mon père'],
        ["{$gp} {$pat}|ocetovi stars[ie]", 'grands-parents paternels'], ["{$gp} {$mat}|(?:materini|mamini) stars[ie]", 'grands-parents maternels'],
        ["(?:pra{$gp}|pradedje in prababice)", 'arrière-grands-parents'], [$gp . '|dedki in babice|dedek in babica|babica in dedek|babice in dedki', 'grands-parents'],
        ["(?:ded(?:ek|ka|ki|kov|ku|a|je|ov)?|star(?:i|ega) oc(?:e|eta)) {$pat}", 'grands-pères paternels'], ["(?:ded(?:ek|ka|ki|kov|ku|a|je|ov)?|star(?:i|ega) oc(?:e|eta)) {$mat}", 'grands-pères maternels'],
        ["(?:babic(?:a|e|i|o)?|star(?:a|e) mam(?:a|e)) {$pat}", 'grands-mères paternelles'], ["(?:babic(?:a|e|i|o)?|star(?:a|e) mam(?:a|e)) {$mat}", 'grands-mères maternelles'],
        ['star(?:i|ega|emu|im|em|ih|e|ima|imi) oc(?:e|et\p{L}{1,3})', 'grands-pères'], ['star(?:a|e|i|o|ih|im|ima|imi) ma(?:m\p{L}{0,3}|ti|ter\p{L}{0,3})', 'grands-mères'],
        ["stric(?:a|i|ev|u)? {$pat}|ocetov(?:i)? brat(?:je)?", 'oncles paternels'], ["stric(?:a|i|ev|u)? {$mat}|(?:mamin|materin)(?:i)? brat(?:je)?|ujc(?:i|a|ev)|ujec", 'oncles maternels'],
        ["tet(?:a|e|i|o)? {$pat}|ocetov(?:a|e) sestr(?:a|e)", 'tantes paternelles'], ["tet(?:a|e|i|o)? {$mat}|(?:mamin|materin)(?:a|e) sestr(?:a|e)", 'tantes maternelles'],
        ['(?:stric|strici|stricev) in (?:teta|tete|tet)|(?:teta|tete|tet) in (?:stric|strici|stricev)', 'oncles et tantes'], ['(?:necak|necaki|necakov) in necakinj(?:a|e)?|necakinj(?:a|e)? in necak(?:i|ov)?', 'neveux et nièces'],
        ['polbrat(?:je|ov)? in polsest(?:ra|re|er)|polsest(?:ra|re|er) in polbrat(?:je|ov)?|polsorojenc(?:i|ev)', 'demi-frères et demi-sœurs'], ['brat(?:je|ov|a|e)? in sest(?:ra|re|er|ri)|sest(?:ra|re|er|ri) in brat(?:je|ov|a|e)?', 'frères et sœurs'],
        ['tast(?:a|i)? in tasc(?:a|e)|tasc(?:a|e) in tast(?:a|i)?', 'beaux-parents'], ['svak(?:i|ov|a)? in svakinj(?:a|e)?|svakinj(?:a|e)? in svak(?:i|ov|a)?', 'beaux-frères et belles-sœurs'],
        ['botri? in botr(?:a|e|ca|ce)|boter in botr(?:a|ca)|botr(?:a|e) in boter|botri', 'parrains et marraines'],
        ['(?:bratran(?:ec|ca|ci|cev))(?: in sestricn(?:a|e)| in sestricen)? v tretjem kolenu|tretj(?:i|a) bratranc(?:i|a)', "cousins issus d'issus de germains"],
        ['(?:bratran(?:ec|ca|ci|cev))(?: in sestricn(?:a|e)| in sestricen)? v drugem kolenu|(?:mrzl(?:i|a|ega|ih)|drug(?:i|a|ega|ih)) bratran(?:ec|ca|ci|cev)(?: in (?:mrzle )?sestricn(?:a|e))?', 'cousins issus de germains'], ['sestricn(?:a|e) v drugem kolenu|(?:mrzl|drug)(?:a|e) sestricn(?:a|e)', 'cousines issues de germains'],
        ['prav(?:i|a|ega|ih|e) bratran(?:ec|ca|ci|cev|ce)(?: in (?:prave )?sestricn(?:a|e))?|(?:bratran(?:ec|ca|ci|cev))(?: in sestricn(?:a|e)| in sestricen)? v prvem kolenu|prv(?:i|a|ih) bratran(?:ec|ca|ci|cev)(?: in (?:prve )?sestricn(?:a|e))?', 'cousins germains'],
        ['prav(?:a|e|ih) sestricn?(?:a|e|en)|sestricn(?:a|e) v prvem kolenu', 'cousines germaines'], ['bratranc(?:i|ev|e) in sestricn(?:e|a)|bratrancev in sestricen|sestricne in bratranci', 'cousins'],
        // les petits mots qui existent aussi en français, anglais, espagnol, allemand… : ici et pas dans « words », pour ne pas compter dans la langue lue
        // petits mots sans effet sur la réponse : sans eux, l'app dirait à tort « je n'ai pas tenu compte de… »
        ['(?:(?:je|so) )?v (?:(?:moji|nasi|tej) )?(?:podatkovni )?(?:bazi|zbirki)', ''], ['(?:koliksn|kaksn)(?:a|o|e|i|em)', 'quel'], ['kaksn(?:ega|emu|im|ih)|skupaj', ''], ['poznam(?:o)?(?= ?\?? *$)', ''],
        ['(?:je|so|sta)(?= (?:imel|bil|zivel|umrl|rodil|delal|sluzil|dozivel|prezivel)[aieo]?(?![\p{L}]))', ''], ['(?:samo|zgolj|ta|to|te|ti|tem|teh|tist[iae]|pa|bi|le|se|si|mi|mu|ga|jo|ji|en|eno|ena|gospod|gospa|gospoda)', ''], ['ni', 'pas'], ['so|sta', 'sont'], ['ki|kom', 'qui'], ['kam', 'où'], ['ter', 'et'], ['ali', 'ou'], ['h', 'à'], ['nas(?:|a|e|i|o|ih|ega|emu|em|im|imi)', 'mes'],
        ['mene|mano', 'moi'], ['zakon', 'mariage'], ['dan', 'jour'], ['mater', 'mères'], ['babic', 'grands-mères'], ['prababic', 'arrière-grands-mères'], ['kraj(?:a|u|ih)?', 'lieux'], ['mest|obcina|vas(?:i|eh)?', 'communes'], ['kaplan(?:a|i|ov)?', 'prêtres'], ['stars', 'parents'], ['zen', 'épouses'], ['tast(?:i|ov|e)', 'beaux-pères'], ['svak(?:e|om|ih)', 'beaux-frères'], ['zete', 'gendres'], ['teto', 'tantes'], ['dede', 'grands-pères'], ['mozem|moze', 'mari'], ['dedica', 'héritiers'], ['pari|paru', 'couples'], ['za', 'pour'], ['do', 'à'], ['pri', 'chez'], ['ob', 'à'], ['let|leti', 'ans'], ['mam(?:a|e|i|o|am|ah|ami|ama)', 'mères'], ['ata|ati|atov', 'pères'], ['partner(?:ja|ju|ka|ke)?', 'conjoints'], ['para?', 'couple'],
        ['vec', 'plus'], ['manj', 'moins'], ['star(?:a|e|i|ejsi)?', 'vieux'], ['(?:sorodno |sorodstveno )?povezan[aei]', 'en lien'],
    ],
    'century' => static fn(string $rom, string $ord): array => ['(?:(?:v|iz|od|do|med|tekom) )?(?:' . $rom . '\.?' . $ord . ') (?:stoletj(?:u|e|a|em)|stol\.?|st\.)'],
    'occ' => [
        'lingère' => 'sivilja perila|sivilje perila|perilar', 'boulanger' => 'pek|pekovk|pekaric', 'meunier' => 'mlinar', 'tisserand' => 'tkalec|tkalc|tkalk', 'laboureur' => 'orac', 'cultivateur' => 'kmet|poljedelec|poljedelc', 'journalier' => 'dninar',
        'forgeron' => 'kovac', 'menuisier' => 'mizar', 'charpentier' => 'tesar', 'cordonnier' => 'cevljar|sustar', 'tailleur' => 'krojac', 'notaire' => 'notar', 'cure' => 'zupnik', 'pretre' => 'duhovnik', 'instituteur' => 'ucitelj',
        'marin' => 'mornar', 'pecheur' => 'ribic', 'mineur' => 'rudar', 'soldat' => 'vojak', 'militaire' => 'castnik|podcastnik', 'gendarme' => 'zandar|oroznik|policist', 'couturière' => 'sivilj', 'servante' => 'dekla|dekle|dekli|deklo|deklam|deklah|deklami|dekel|sluzkinj|sluzabnic',
        'domestique' => 'hlapec|hlapc|sluzabnik', 'vigneron' => 'vinogradnik|vinogradnic|vinicar|vinar', 'berger' => 'pastir|ovcar', 'negociant' => 'veletrgovec|veletrgovc', 'marchand' => 'trgovec|trgovc|trgovk', 'aubergiste' => 'gostilnicar', 'cabaretier' => 'krcmar',
        'boucher' => 'mesar', 'charcutier' => 'klobasicar|prekajevalec|prekajevalc', 'charron' => 'kolar', 'maçon' => 'zidar', 'sabotier' => 'coklar', 'tonnelier' => 'sodar', 'fileuse' => 'predic', 'dentellière' => 'klekljar|cipkar', 'brasseur' => 'pivovar', 'épicier' => 'specerist|branjevec|branjevc|branjevk',
        'médecin' => 'zdravnik|zdravnic|doktor', 'chirurgien' => 'kirurg|ranocelnik|padar', 'sage-femme' => 'porodnicar|porodna babic|porodne babic', 'nourrice' => 'dojilj|varusk', 'cheminot' => 'zeleznicar', 'ouvrier' => 'delavec|delavc|delavk', 'employé' => 'usluzbenec|usluzbenc|usluzbenk|uradnik|uradnic|pisar|pisarn',
        'commerçant' => 'prodajalec|prodajalc|prodajalk|kramar', 'propriétaire' => 'lastnik|lastnic|posestnik|posestnic', 'rentier' => 'rentnik|rentnic', 'fermier' => 'zakupnik|najemnik|najemnic', 'métayer' => 'spolovinar', 'bûcheron' => 'drvar|sekac|gozdni delavec|gozdni delavc', 'charbonnier' => 'oglar',
        'serrurier' => 'kljucavnicar', 'horloger' => 'urar', 'orfèvre' => 'zlatar', 'peintre' => 'slikar|pleskar', 'potier' => 'loncar', 'tanneur' => 'strojar|usnjar', 'cordier' => 'vrvar', 'bourrelier' => 'sedlar|jermenar', 'tuilier' => 'opekar', 'carrier' => 'kamnosek|kamnolomec|kamnolomc',
        'verrier' => 'steklar', 'garde' => 'cuvaj|strazar|logar', 'facteur' => 'postar|pismonos', 'douanier' => 'carinik|carinic', 'maire' => 'zupan', 'chapelier' => 'klobucar', 'drapier' => 'suknar', 'mercier' => 'galanterist|pozamenter', 'teinturier' => 'barvar', 'blanchisseuse' => 'peric',
        'repasseuse' => 'likar', 'cuisinier' => 'kuhar', 'jardinier' => 'vrtnar', 'vacher' => 'kravar|govedar', 'charretier' => 'voznik|voznic|furman|prevoznik', 'voiturier' => 'kocijaz|izvoscek|izvosck', 'batelier' => 'colnar|brodar|splavar', 'matelot' => 'matroz', 'capitaine' => 'kapitan|stotnik',
    ],
    'occ_end' => '(?:jih|jem|jev|jicam|jicah|jicami|jica|jice|jico|jici|jic|ji|je|ja|ju|jo|jam|jah|jami|ov|ev|om|em|ih|im|am|ah|ami|ama|arji|arjev|arka|arke|kami|kama|kam|kah|ka|ke|ko|ki|k|icami|icam|icah|ica|ice|ico|ici|ic|inja|inje|inj|ca|ce|cev|ci|a|e|i|o|u)?', 'occ_plural' => '/(?:i|je|ov|ev|ih|ji|jev|ke|ice|inje|am|ah|ami|lje|sne|e)$/',
    'numbers' => $numbers, 'ordinals' => $ordinals,
    'months' => 'januar|januarja|januarju|januarjem februar|februarja|februarju|februarjem marec|marca|marcu|marcem april|aprila|aprilu|aprilom maj|maja|maju|majem junij|junija|juniju|junijem julij|julija|juliju|julijem avgust|avgusta|avgustu|avgustom'
        . ' september|septembra|septembru|septembrom oktober|oktobra|oktobru|oktobrom november|novembra|novembru|novembrom december|decembra|decembru|decembrom',
    'month_names' => 'januarja februarja marca aprila maja junija julija avgusta septembra oktobra novembra decembra',
    'month_alone' => 'januar februar marec april maj junij julij avgust september oktober november december',
    'month_in' => 'januarja|februarja|marca|aprila|maja|junija|julija|avgusta|septembra|oktobra|novembra|decembra',
    'date' => '{d}. {m} {y}', 'century_label' => '{n}. stoletje', 'century_ord' => '{n}.',
    'age' => ['pre' => [
        '(?:v starosti )?(?:pred dopolnjenim|pred|do|pod|manj kot|mlajs[iae] od|mlajs[iae] kot|prej kot pri)' => 'avant',
        '(?:v starosti )?(?:po dopolnjenem|po|nad|cez|vec kot|starejs[iae] od|starejs[iae] kot)' => 'après',
        'pri|v starosti|kot' => 'à'], 'word' => '(?:let|letih|letom|letu|leta)(?: starosti)?', 'of' => ''],
    'name_ends' => ['ovih', 'ovim', 'ovi', 'ova', 'ove', 'ovo', 'oma', 'jem', 'jev', 'jih', 'om', 'em', 'ov', 'ev', 'ja', 'ju', 'ji', 'jo', 'a', 'u', 'i', 'e', 'o', 's'],
    // le radical change : « Pierra » → pierre, « Lillu » → lille, « Ane » → ana, « Jeannino » → jeannine, « Toneta » → tone ;
    // les lieux : « na Jesenicah », « z Jesenic » → jesenice, « v Trbovljah » → trbovlje, « v Kopru » → koper, « v Krškem » → krsko
    'name_forms' => static function (string $f): array {
        $o = [];
        if (preg_match('/^(.{2,}e)t(?:a|u|om|ov[aeio]?)$/', $f, $m)) { $o[] = $m[1]; }
        if (preg_match('/.{3}ic$/', $f)) { $o[] = $f . 'e'; }
        foreach (['ovih', 'ovim', 'ovi', 'ova', 'ove', 'ovo', 'jem', 'ega', 'emu', 'ah', 'ih', 'om', 'em', 'ov', 'ev', 'ja', 'ju', 'ji', 'jo', 'a', 'u', 'e', 'i', 'o'] as $e) {
            if (strlen($f) <= strlen($e) + 1 || !str_ends_with($f, $e)) { continue; }
            $s = substr($f, 0, -strlen($e));
            array_push($o, $s . 'e', $s . 'a', $s . 'o', $s . 'ie');
            if (preg_match('/^(.+[^aeiou])([^aeiou])$/', $s, $m)) { $o[] = $m[1] . 'e' . $m[2]; } // « Pavla » → pavel
        }
        return $o;
    },
    'prepare' => static function (string $q, callable $isName) use ($numbers, $ordinals, $kin): string {
        $fold = static fn(string $s): string => qi_fold($s);
        $num = static fn(string $w): ?int => $numbers[$fold($w)] ?? null;
        // « pri dvajsetih letih » → 20 ; « pred dvajsetim letom » → 20
        $tenth = static function (string $w) use ($fold): ?int { foreach (['deset' => 10, 'dvajset' => 20, 'trideset' => 30, 'stirideset' => 40, 'petdeset' => 50, 'sestdeset' => 60, 'sedemdeset' => 70, 'osemdeset' => 80, 'devetdeset' => 90, 'osemnajst' => 18, 'petnajst' => 15, 'sestnajst' => 16, 'petindvajset' => 25, 'enaindvajset' => 21] as $s => $n) { if (preg_match('/^' . $s . '(?:im|em|ega|o|a|ih|i)$/', $fold($w))) { return $n; } } return null; };
        // décennies : « v petdesetih letih 19. stoletja », « 50. leta 19. stoletja » → « letih 1850 » ; sans siècle : le 20e
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(?:(\d)0\.|(\p{L}{5,14}))\s+(?:letih|leta|let)(?:\s+(?:(\d{1,2})\.?|(\p{L}{3,16}))\s+(?:stoletj[aue]|stol\.?|st\.))?(?![\p{L}\p{N}])(?!\s+\d{4})/iu', static function ($m) use ($tenth, $ordinals, $fold, $num) {
            $d = ($m[1] ?? '') !== '' ? 10 * (int) $m[1] : $tenth($m[2] ?? ''); $w = $fold($m[4] ?? '');
            if ($d === null || $d % 10 || !preg_match('/letih|leta/iu', $m[0])) { return $m[0]; }
            if (($m[2] ?? '') !== '' && $num($m[2]) !== null && ($m[3] ?? '') === '' && $w === '') { return $m[0]; } // « pri dvajsetih letih » : un âge
            $c = ($m[3] ?? '') !== '' ? (int) $m[3] : ($w === '' ? 20 : (['prejsnjega' => 20, 'minulega' => 20, 'xx' => 20, 'xix' => 19, 'xviii' => 18, 'xvii' => 17, 'xvi' => 16][$w] ?? $ordinals[$w] ?? 0));
            return $c >= 11 && $c <= 21 ? 'letih ' . (($c - 1) * 100 + $d) : $m[0];
        }, $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(\p{L}{3,20})(?=\s+(?:let|letih|leti)(?![\p{L}]))/iu', static fn($m) => ($a = $num($m[1])) !== null ? (string) $a : $m[0], $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(\p{L}{5,16})(?=\s+(?:letom|letu|leta)(?![\p{L}])(?!\s+\d{4}))/iu', static fn($m) => ($a = $tenth($m[1])) !== null ? (string) $a : $m[0], $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}])((?:dvajset|trideset|štirideset|petdeset|šestdeset|sedemdeset|osemdeset|devetdeset)(?:im|em))(?=\s*[?.!,]?\s*$)/iu', static fn($m) => $tenth($m[1]) . ' letom', $q); // « pred tridesetim »
        $q = (string) preg_replace('/(?<!\d)(\d{1,2})\.\s+(\d{1,2})\.\s+(\d{3,4})(?!\d)/u', '$1.$2.$3', $q); // « 7. 5. 1950 »
        $q = (string) preg_replace('/(?<!\d)(\d{1,3})\.(?=\s+(?:letom|letu|leta|letih|let)(?![\p{L}])(?!\s+\d{4}))/iu', '$1', $q); // « pred 20. letom »
        // « povprečna starost žensk ob poroki » → « povprečna starost ob poroki žensk »
        $q = (string) preg_replace('/(?<![\p{L}])(starost(?:i)?)\s+((?:\p{Ll}+\s+)?(?:[zž]ensk|mo[sš]kih|prednikov|oseb|ljudi|odraslih))\s+((?:ob|pri)\s+(?:prvi\s+)?\p{Ll}+)/iu', '$1 $3 $2', $q);
        // un nom de pays qui fait partie d'une tournure
        $q = (string) preg_replace('/(?<![\p{L}])za\s+Francijo(?![\p{L}])/iu', 'za domovino', $q);
        $q = (string) preg_replace('/(?<![\p{L}])vojn([aeio])\s+v\s+Al[zž]irij\p{L}*/iu', 'alžirsk$1 vojn$1', $q);
        // « Ali je imel Jean Durand otroke? », « Ima Jean Durand otroke? » : une question à laquelle on répond oui ou non
        $q = (string) preg_replace('/^\s*(?:ali\s+)?(?:je\s+(?=\p{Lu}[^?]*\s(?:imel|imela)\s)|(?:je|sta)\s+(?:imel|imela)\s+(?=\p{Lu})|ima\s+(?=\p{Lu})|ima(?:ta|jo)\s+(?=\p{Lu}))(?=[^?]*\?)/iu', 'a-t-il ', $q);
        $q = (string) preg_replace('/^(a-t-il .*?)\s(?:imel|imela)(?=\s)/iu', '$1', $q);
        $q = (string) preg_replace('/^\s*[Aa]li\s+(?=\p{L})(?!\p{Lu})/u', '', $q); $q = (string) preg_replace('/^\s*[Aa]li\s+(?=\p{Lu})/u', 'je ', $q); // « Ali Jean še živi? » : « est-ce que Jean… »
        // « Jeana-Baptista » : deux mots, chacun retrouve sa forme de base
        $q = (string) preg_replace_callback('/(?<![\p{L}-])\p{Lu}\p{L}+(?:-\p{Lu}\p{L}+)+(?![\p{L}-])/u', static function ($m) use ($isName) {
            $p = explode('-', $m[0]); $decl = false;
            foreach ($p as $x) { if (!$isName($x)) { return $m[0]; } $s = (string) preg_replace('/(?:om|em|a|u|i)$/u', '', $x); if ($s !== $x && ($isName($s) || $isName($s . 'e'))) { $decl = true; } }
            return $decl ? implode(' ', $p) : $m[0];
        }, $q);
        // adjectif possessif : « Petrusovi otroci » → « otroci Petrus », « Marijin mož » → « mož Marija »
        $q = (string) preg_replace_callback('/(?<![\p{L}-])(\p{Lu}\p{L}{1,24}?)(j?[oe]v(?:a|o|i|e|ega|emu|em|im|ih|imi)?|j?in(?:a|o|i|e|ega|emu|em|im|ih|imi)?)\s+((?:\p{Ll}+\s+)?)(\p{Ll}+)(?![\p{L}])/u', static function ($m) use ($isName, $fold, $kin, $q) {
            $all = $m[0][0]; [$stem, $adj, $noun] = [$m[1][0], $m[3][0], $m[4][0]];
            if (preg_match('/\p{Lu}[\p{L}\'-]*\s+$/u', substr($q, 0, $m[0][1]))) { return $all; }
            $tail = '';
            if ($adj !== '' && preg_match('/^' . $kin . '/', $fold(trim($adj)))) { $tail = ' ' . $noun; $noun = trim($adj); $adj = ''; }
            if (!preg_match('/^' . $kin . '/', $fold($noun))) { return $all; }
            foreach (['', 'e', 'a', 'ie', 'ja'] as $x) { if ($isName($stem . $x)) { return $adj . $noun . ' ' . $stem . $x . $tail; } }
            return $all;
        }, $q, -1, $_n, PREG_OFFSET_CAPTURE);
        // « otroci moje sestre » : deux liens qui se suivent → « otroci od moje sestre »
        $q = (string) preg_replace_callback('/(?<![\p{L}])(\p{L}+)(?=\s+(?:mojega|moje|mojih|našega|naše|naših|nasega|nase|nasih)\s+\p{Ll})/iu', static fn($m) => preg_match('/^(?:' . $kin . ')/', $fold($m[1])) ? $m[1] . ' od' : $m[0], $q);
        // une famille : « Durandovi, rojeni… », « pri Durandovih » → « les Durandovi » ; « Kdo od Durandov… », « Koliko Durandov… »
        $q = (string) preg_replace_callback('/(?<![\p{L}])((?:kdo|kateri|katere|koliko)\s+)(?:(?:od|izmed|iz)\s+)?(\p{Lu}\p{L}*(?:ov|ev))(?![\p{L}-])(?!\s+\p{Lu})/iu', static fn($m) => $isName($m[2]) && preg_match('/^\p{Lu}/u', $m[2]) ? $m[1] . 'les ' . $m[2] : $m[0], $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}-])((?:pri\s+)?)(\p{Lu}\p{L}*(?:ovi|ovih|ovim|ovimi|evi|evih))(?![\p{L}-])/u', static function ($m) use ($isName, $q) {
            $all = $m[0][0]; $before = substr($q, 0, $m[0][1]);
            if (preg_match('/\p{Lu}[\p{L}\'-]*\s+$/u', $before) || !$isName($m[2][0])) { return $all; }
            return ($m[1][0] !== '' ? 'chez ' : '') . 'les ' . $m[2][0];
        }, $q, -1, $_n, PREG_OFFSET_CAPTURE);
        $q = (string) preg_replace('/(?<![\p{L}])(druž?in[aeio]|druzin[aeio])\s+les\s+(?=\p{Lu})/u', 'les ', $q); // « družina Durandovih »
        // un métier au féminin (« pekovke v Lillu ») : des femmes
        $q = (string) preg_replace_callback('/(?<![\p{L}])(\p{L}{3,}(?:k|ic|inj)(?:a|e|o|i|))(?![\p{L}])/iu', static fn($m) => preg_match('/(?:ark|ovk|alk|avk|ark|ovk|enk|aric|jic|nic|dic|ric|ljic|kinj)(?:a|e|o|i)$/', $fold($m[1])) && preg_match(qi_occ_regex('sl'), $fold($m[1])) ? 'ženske ' . $m[1] : $m[0], $q);
        // « dedek Sophie Durand po očetovi strani » → « dedek po očetovi strani od Sophie Durand »
        $q = (string) preg_replace_callback('/(?<![\p{L}])(\p{L}\p{Ll}+)((?:\s+\p{Lu}[\p{L}\'’-]*){1,5})\s+((?:po|z|s)\s+(?:očetovi|ocetovi|atovi|materini|mamini)\s+(?:strani|liniji)|po\s+(?:očetu|ocetu|materi|mami))(?![\p{L}])/u',
            static fn($m) => !$isName($m[1]) && preg_match('/^' . $kin . '/', $fold($m[1])) ? $m[1] . ' ' . $m[3] . ' od' . $m[2] : $m[0], $q);
        // « živel več kot 70 let » → « umrl v starosti več kot 70 let » ; « doživel 90 let » → « dočakal 90 let »
        $n = '(?=(?:\d{1,3}|\p{L}{3,20})\s+let(?![\p{L}]))';
        $q = (string) preg_replace('/(?<![\p{L}])(?:živel|zivel|dočakal|docakal|doživel|dozivel|učakal|ucakal|dosegel|dosegl)[aieo]?\s+(?:starost\s+)?(?:(?:ve[cč]|dlje|dalj|starost\s+ve[cč])\s+(?:kot|kakor|od)|[cč]ez|nad|vsaj|najmanj)\s+' . $n . '/iu', 'umrl v starosti več kot ', $q);
        $q = (string) preg_replace('/(?<![\p{L}])(?:živel|zivel|dočakal|docakal|doživel|dozivel|učakal|ucakal|dosegel|dosegl)[aieo]?\s+(?:starost\s+)?(?:manj|krajši\s+čas|krajsi\s+cas)\s+(?:kot|kakor|od)\s+' . $n . '/iu', 'umrl v starosti manj kot ', $q);
        $q = (string) preg_replace('/(?<![\p{L}])(?:živel|zivel|doživel|dozivel|učakal|ucakal|dosegel|dosegl)([aieo]?)\s+(?:starost\s+)?' . $n . '/iu', 'dočakal$1 ', $q);
        // « oče Jeana Duranda » : le génitif, « de » en français (« quand est mort le père de Jean Durand ») → « oče od Jeana Duranda »
        $q = (string) preg_replace_callback('/(?<![\p{L}])(\p{L}\p{Ll}+)(?=\s+(\p{Lu}[\p{L}\'-]*))/u', static fn($m) => $isName($m[2]) && !$isName($m[1]) && !preg_match('/^druzin/', $fold($m[1])) && preg_match('/^' . $kin . '/', $fold($m[1])) ? $m[1] . ' od' : $m[0], $q);
        return $q;
    },
    'exonyms' => [
        'Bretagne' => 'bretanja bretanje bretanji bretanjo', 'Normandie' => 'normandija normandije normandiji normandijo', 'Bourgogne' => 'burgundija burgundije burgundiji burgundijo', 'Picardie' => 'pikardija pikardije pikardiji pikardijo',
        'Flandre' => 'flandrija flandrije flandriji flandrijo', 'Alsace' => 'alzacija alzacije alzaciji alzacijo', 'Lorraine' => 'lorena lorene loreni loreno', 'Savoie' => 'savoja savoje savoji savojo', 'Corse' => 'korzika korzike korziki korziko',
        'Provence' => 'provansa provanse provansi provanso', 'Auvergne' => 'overnja overnje overnji overnjo', 'Gascogne' => 'gaskonja gaskonje gaskonji gaskonjo', 'Aquitaine' => 'akvitanija akvitanije akvitaniji akvitanijo', 'Champagne' => 'sampanja sampanje sampanji sampanjo',
        'Lille' => 'lilla lillu lillom', 'Paris' => 'pariz pariza parizu parizom', 'Lyon' => 'lyona lyonu lyonom', 'Marseille' => 'marseilla marseillu marseillom', 'Strasbourg' => 'strasbourga strasbourgu strasbourgom', 'Dunkerque' => 'dunkerqua dunkerquu dunkerquom', 'Bruxelles' => 'bruselj bruslja bruslju brusljem',
        'Belgique' => 'belgija belgije belgiji belgijo', 'Allemagne' => 'nemcija nemcije nemciji nemcijo', 'Espagne' => 'spanija spanije spaniji spanijo', 'Italie' => 'italija italije italiji italijo', 'Suisse' => 'svica svice svici svico', 'Angleterre' => 'anglija anglije angliji anglijo',
        'Pologne' => 'poljska poljske poljski poljsko', 'Algérie' => 'alzirija alzirije alziriji alzirijo', 'France' => 'francija francije franciji francijo', 'Pays-Bas' => 'nizozemska nizozemske nizozemski nizozemsko holandija holandije holandiji holandijo',
        'Luxembourg' => 'luksemburg luksemburga luksemburgu luksemburgom', 'Autriche' => 'avstrija avstrije avstriji avstrijo', 'Portugal' => 'portugalska portugalske portugalski portugalsko', 'Hongrie' => 'madzarska madzarske madzarski ogrska ogrske ogrski madzarsko ogrsko', 'Slovénie' => 'slovenija slovenije sloveniji slovenijo',
        'Croatie' => 'hrvaska hrvaske hrvaski hrvasko', 'République tchèque' => 'ceska ceske ceski cesko', 'Slovaquie' => 'slovaska slovaske slovaski slovasko', 'Serbie' => 'srbija srbije srbiji srbijo', 'Canada' => 'kanada kanade kanadi kanado', 'Londres' => 'london londona londonu londonom', 'Genève' => 'zeneva zeneve zenevi zenevo',
        'Vienne' => 'dunaj dunaja dunaju dunajem', 'Prague' => 'praga prage pragi prago', 'Trieste' => 'trst trsta trstu trstom',
        'Anvers' => 'antwerpen antwerpna antwerpnu antwerpnom', 'Gand' => 'gent genta gentu gentom', 'Rome' => 'rim rima rimu rimom', 'Venise' => 'benetke benetk benetkah benetkam benetkami', 'Milan' => 'milano milana milanu milanom', 'Turin' => 'torino torina torinu torinom', 'Gênes' => 'genova genove genovi genovo',
        'Naples' => 'neapelj neaplja neaplju neapljem', 'Bâle' => 'basel basla baslu baslom', 'Berlin' => 'berlin berlina berlinu berlinom', 'Munich' => 'munchen munchna munchnu munchnom', 'Varsovie' => 'varsava varsave varsavi varsavo', 'Cracovie' => 'krakov krakova krakovu krakovom',
        'Moscou' => 'moskva moskve moskvi moskvo', 'Budapest' => 'budimpesta budimpeste budimpesti budimpesto', 'Zagreb' => 'zagreb zagreba zagrebu zagrebom', 'Belgrade' => 'beograd beograda beogradu beogradom', 'Klagenfurt' => 'celovec celovca celovcu celovcem', 'Villach' => 'beljak beljaka beljaku beljakom',
        'Royaume-Uni' => 'britanija britanije britaniji britanijo', 'Irlande' => 'irska irske irski irsko', 'Écosse' => 'skotska skotske skotski skotsko', 'Danemark' => 'danska danske danski dansko', 'Suède' => 'svedska svedske svedski svedsko', 'Norvège' => 'norveska norveske norveski norvesko',
        'Finlande' => 'finska finske finski finsko', 'Russie' => 'rusija rusije rusiji rusijo', 'Ukraine' => 'ukrajina ukrajine ukrajini ukrajino', 'Roumanie' => 'romunija romunije romuniji romunijo', 'Bulgarie' => 'bolgarija bolgarije bolgariji bolgarijo', 'Grèce' => 'grcija grcije grciji grcijo',
        'Turquie' => 'turcija turcije turciji turcijo', 'Bosnie' => 'bosna bosne bosni bosno', 'Istrie' => 'istra istre istri istro', 'Carinthie' => 'koroska koroske koroski korosko', 'Styrie' => 'stajerska stajerske stajerski stajersko', 'Prusse' => 'prusija prusije prusiji prusijo', 'Bavière' => 'bavarska bavarske bavarski bavarsko',
        'Sicile' => 'sicilija sicilije siciliji sicilijo', 'Sardaigne' => 'sardinija sardinije sardiniji sardinijo', 'Maroc' => 'maroko maroka maroku marokom', 'Tunisie' => 'tunizija tunizije tuniziji tunizijo', 'États-Unis' => 'zda', 'Amérique' => 'amerika amerike ameriki ameriko',
    ],
    ];
})();
