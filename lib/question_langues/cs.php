<?php
declare(strict_types=1);

/**
 * 🇨🇿 Le tchèque pour « Poser une question » (mode d'emploi : LISEZMOI.md). Tout se compare sans accents (« ženy » = zeny).
 * Ce que la langue a de particulier :
 *  - les noms se déclinent (« děti Petruse Mazauda », « Kolik let bylo Pierru Durandovi », « v Quimperu ») et les femmes prennent
 *    -ová (« tety Sophie Durandové ») : name_ends, puis name_forms quand le radical change (« Lucii » → Lucie, « Karla » → Karel) ;
 *  - l'adjectif possessif se met devant (« Petrusovy děti », « Sophiin muž ») : remis à l'endroit par « prepare » ;
 *  - « žena » veut dire femme et épouse : devant un nom, c'est l'épouse ; « Durandovi » = les Durand ;
 *  - les décennies se disent « v 50. letech 19. století » (« prepare » en fait 1850) ; l'âge au datif : « Komu bylo 20 let » ;
 *  - une question très courte peut être aussi du slovène (« Kdo je Jean Durand? ») : near.
 */
return (static function (): array {
    // ── nombres, à tous les cas (« dvou », « dvaceti ») ; « pětadvacet » = 25
    $units = ['jednoho' => 1, 'jednim' => 1, 'dva' => 2, 'dve' => 2, 'dvou' => 2, 'dvema' => 2, 'tri' => 3, 'trech' => 3, 'tremi' => 3, 'ctyri' => 4, 'ctyr' => 4,
        'ctyrech' => 4, 'ctyrem' => 4, 'ctyrmi' => 4, 'pet' => 5, 'peti' => 5, 'sest' => 6, 'sesti' => 6, 'sedm' => 7, 'sedmi' => 7, 'osm' => 8, 'osmi' => 8, 'devet' => 9, 'deviti' => 9];
    $tens = ['dvacet' => 20, 'tricet' => 30, 'ctyricet' => 40, 'padesat' => 50, 'sedesat' => 60, 'sedmdesat' => 70, 'osmdesat' => 80, 'devadesat' => 90];
    $numbers = $units + ['deset' => 10, 'deseti' => 10, 'desiti' => 10];
    foreach (['jedenact' => 11, 'dvanact' => 12, 'trinact' => 13, 'ctrnact' => 14, 'patnact' => 15, 'sestnact' => 16, 'sedmnact' => 17, 'osmnact' => 18, 'devatenact' => 19] + $tens + ['sto' => 100] as $w => $n) {
        $numbers[$w] = $n; if ($n < 100) { $numbers[$w . 'i'] = $n; }
    }
    foreach ($tens as $w => $t) { foreach (['jedn' => 1, 'dva' => 2, 'tri' => 3, 'ctyri' => 4, 'pet' => 5, 'sest' => 6, 'sedm' => 7, 'osm' => 8, 'devet' => 9] as $u => $n) { $numbers[$u . 'a' . $w] = $t + $n; $numbers[$u . 'a' . $w . 'i'] = $t + $n; } }
    // ── ordinaux des siècles, à tous les cas (21 avant 20 : « dvacátém prvním »)
    $ordinals = [];
    foreach (['jednadvacat' => 21, 'jedenact' => 11, 'dvanact' => 12, 'trinact' => 13, 'ctrnact' => 14, 'patnact' => 15, 'sestnact' => 16, 'sedmnact' => 17, 'osmnact' => 18, 'devatenact' => 19, 'dvacat' => 20] as $w => $n) {
        if ($n === 20) { foreach (['em prvnim', 'eho prvniho', 'e prvni'] as $e) { $ordinals[$w . $e] = 21; } }
        foreach (['em', 'eho', 'e', 'emu', 'ym'] as $e) { $ordinals[$w . $e] = $n; }
    }
    $fold = static fn(string $s): string => qi_fold($s);
    // ── la parenté : les mots qui suivent un possessif (« Jeanova žena »), et ceux qui prennent un complément (« děti mé sestry »)
    $kin = '(?:zen|manzel|chot|muz|deti|dite|det|syn|dcer|vnu[kc]|vnou|pravnu|pravnou|rodic|rodin|otec|otc|matk|matc|mat[ek]|bratr|sestr|sester|sourozen|stryc|stryk|tet[auy]?$|tchan|tchyn|svagr|zet|snach|kmotr|bratran|prarod|praprarod|ded|babic|prababic|praded|pred[ek]|predc|predko|potom|synov[ec]|neter|dedic|pribuzn|nevlastn)';
    // ── se marier : « oženil se », « vdala se », « ženil či vdal », « uzavřeli sňatek », « měli svatbu »
    $w1 = '(?:(?:ozenil|zenil|vdal|vdaval|provdal|vzal|bral)[aiyo]?|(?:sezdan|oddan|provdan|vdan)[aeiy]?|zenat[iy])';
    $wed = "(?:{$w1}(?: (?:ci|nebo|anebo|a) (?:se )?{$w1})?|(?:uzavrel|uzaviral)[aiyo]? (?:snatek|snatky|manzelstvi)|vstoupil[aiyo]? do (?:stavu manzelskeho|manzelstvi)|(?:mel|slavil)[aiyo]? svatbu)";
    $dead = '(?:zemrel|umrel|skonal)[aiyo]?';
    $rel = '(?:kteri|ktere|ktery|ktera)';
    $who = '(?:kdo |komu )?'; $sup = '(?:nejvice?|nejcasteji)';
    $war = 'val(?:k(?:a|y|u|ou)|ce)';                              // válka, války, válce, válku, válkou
    $pat = '(?:z (?:otcovy|tatovy) strany|ze strany (?:otce|taty)|po (?:otci|tatovi)|od otce)';
    $mat = '(?:z (?:matciny|maminciny|maminy) strany|ze strany (?:matky|mamy|maminky)|po (?:matce|mame|mamince)|od matky)';
    // « bez », « Kdo nemá uvedené… », « Komu chybí… », « U koho není známo… »
    $sans = "(?:bez|(?:{$rel} )?nema(?:ji)?|(?:(?:u (?:kterych|koho)|ve kterych|komu|kterym|kde) )?(?:chybi|schazi|neni(?= (?:znam|uveden|zapsan))|nejsou(?= (?:znam|uveden|zapsan))))(?: (?:(?:znam|uveden|zapsan|vyplnen)(?:eho|e|y|a|o|ych|i)?|zadn(?:eho|e|y|ych)))?";
    $E = '\x{E000}.';                                              // un nom ou un lieu mis de côté par le moteur

    // ── deux liens qui se suivent : « otec matky X », « matčin otec », « žena syna X » → un seul lien (le moteur français n'en suit qu'un : « le père de la mère de X » donnerait le père de X)
    $uv = '(?:uv|ov(?:a|o|i|y|e|u|ou|ych|ym|ymi|em))'; $in = 'in(?:a|o|i|y|e|u|ou|ych|ym|ymi|em)?';
    $of = ['F' => ['(?:otce|taty|tatinka)', "(?:otc|tat|tatink){$uv}"], 'M' => ['(?:matky|mamy|maminky)', "(?:matc|mam|maminc){$in}"], 'S' => ['(?:syna|synu)', "syn{$uv}"], 'D' => ['(?:dcery|dcer)', "dcer{$in}"],
        'W' => ['(?:manzelky|zeny|manzela|muze)', "(?:(?:manzelc|zen){$in}|(?:manzel|muz){$uv})"], 'B' => ['(?:bratra|bratru|sestry|sester|sourozencu)', "(?:bratr{$uv}|sestr{$in})"], 'b' => ['(?:bratra|bratru)', "bratr{$uv}"], 's' => ['(?:sestry|sester)', "sestr{$in}"]];
    // « Kolik má X sourozenců? » : le nom avant ce que l'on compte
    $many = [];
    foreach (['deti' => "d'enfants", 'sourozencu' => 'de frères et sœurs', 'bratru' => 'de frères', 'sester' => 'de sœurs', 'synu' => 'de fils', 'dcer' => 'de filles', 'vnoucat|vnuku' => 'de petits-enfants', 'vnucek' => 'de petites-filles', 'pravnoucat|pravnuku' => "d'arrière-petits-enfants",
        'potomku' => 'de descendants', 'predku' => "d'ancêtres", 'manzelek|zen' => "d'épouses", 'manzelu|muzu' => 'de maris', 'stry(?:cu|cku)' => "d'oncles", 'tet' => 'de tantes', 'bratrancu a sestrenic|bratrancu' => 'de cousins', 'sestrenic' => 'de cousines', 'synovcu a neteri|synovcu' => 'de neveux', 'neteri' => 'de nièces', 'kmotrencu' => 'de filleuls'] as $k => $fr) {
        $many[] = ["kolik (?:mel[aiyo]?|ma|maji) ((?:{$E} ){1,5})(?:od )?(?:{$k})", "combien {$fr} a $1"];
    }
    $two = [];
    foreach ([['(?:otec|otce|otci|otcem|tata|tatinek)', ['F' => 'mon grand-père paternel', 'M' => 'mon grand-père maternel', 'W' => 'mon beau-père']],
        ['(?:matk(?:a|u|ou)|matce|mama|maminka)', ['F' => 'ma grand-mère paternelle', 'M' => 'ma grand-mère maternelle', 'W' => 'ma belle-mère']],
        ['rodic(?:e|u|um|i)', ['F' => 'mes grands-parents paternels', 'M' => 'mes grands-parents maternels', 'W' => 'mes beaux-parents']],
        ['bratr(?:i|a|u|y|em|um)?', ['F' => 'mes oncles paternels', 'M' => 'mes oncles maternels', 'W' => 'mes beaux-frères']],
        ['sest(?:ra|ry|er|ru|re|rou)', ['F' => 'mes tantes paternelles', 'M' => 'mes tantes maternelles', 'W' => 'mes belles-sœurs']],
        ['(?:manzelk|zen)(?:a|y|u|ou)', ['S' => 'mes belles-filles', 'b' => 'mes belles-sœurs']], ['(?:manzel|muz)(?:e|a|em)?', ['D' => 'mes gendres', 's' => 'mes beaux-frères']],
        ['det(?:i|em|mi)', ['B' => 'mes neveux et nièces']], ['syn(?:a|ove|u|em)?', ['B' => 'mes neveux']], ['dcer(?:a|y|u|ou)?', ['B' => 'mes nièces']]] as [$k, $list]) {
        foreach ($list as $o => $fr) { [$gen, $adj] = $of[$o]; $two[] = ["(?:{$k} {$gen}|{$adj} {$k})(?= (?:od|{$E}))", preg_replace('/^m\p{L}+ /', '', $fr)]; $two[] = ["{$adj} {$k}(?= ?\\?? *$)", $fr]; }
    }

    return [
    'name' => 'tchèque',
    'near' => ['sl'],
    'markers' => 'kdy kde kolik kteri ktere ktera ktery kterych kterem jaky jaci jakem jakych narodil narodila narodili narodily narozeni narozeny narozene narozena narozen zemrel zemrela zemreli zemrely umrel umrti'
        . ' ozenil ozenili vdala vdaly snatek snatku svatbe svatbu predkove predci predku predek deti manzel manzelka manzele prarodice stoleti roce rokem letech lety mezi nebo jsou jsem nejsou neni meli mely mela'
        . ' zena zeny muzi osoby zil zila zili nejdele nejvic nejvice nejstarsi nejmladsi nejcastejsi nejcasteji prumerny prumerne veku veku behem krome stejny stejne stejneho zazil prozil valka valky valku valce'
        . ' zahynul bezdetni zijici nazivu pribuzny pribuzna pribuzni vztah kmotr kmotra jmena prijmeni krestni povolani uzavreli uzavrel svobodni znovu alespon kterou jakou jejich vsichni vsechny chybi hledat mam sourozenci sourozence sourozencu sourozenec rekni povez neco dozil dozila dozili dnes nikdy dvakrat podruhe'
        . ' prumerne prumeru zemrele nenarodil nenarodila nenarodili nezemrel nemel nemela nemeli nemaji kolika jakeho ktereho stejnem tehoz jmenem jmenuje jmenuji delka doziti nevlastni polorodi pribuzenskem priblizne zhruba prumernou pramen pramenu prameny pramene zdroje zdroju cim nejdelsi nejvyssi nejvyssiho nejvetsi nejpocetnejsi nejbeznejsi nejdrive nejpozdeji nejstarsiho strany matciny otcovy'
        . ' svetove svetovou kolena druheho tretiho prvniho strome stromu uzaviraly uzavirali prumerna databazi revoluce cisarstvi dovrsenim chripku cetnik jmenoval jmenovala jmenovali zaznamy zaznam znamych neznamym nenarodily bezdetne neozenil nevdala nevdaly pracoval pracovala pochazi pochazeji pochazel pochazejici nesmyslnymi druhou zivot manzeli narozenim rocnim ' . implode(' ', array_keys($ordinals)),
    'words' => [
        '' => 'se si tento toto toho tech tehdy uz jiz jeste pouze prosim ukaz ukazte zobraz zobrazte vypis vypiste najdi najdete vyhledej vyhledejte hledam hledej chci videt existuji existuje zivota svuj svoje svych sveho svym svymi'
            . ' departementu kraji okrese obci meste vesnici prijmenim',
        'qui' => 'kdo koho komu kym', 'quels' => 'ktery ktera ktere kteri kterou ktereho kterem kteremu kterych kterym kterymi jaky jaka jake jaci jakou jakeho jakem jakych jakym co ceho',
        'quand' => 'kdy kdyz', 'où' => 'kde odkud', 'comment' => 'jak', 'pourquoi' => 'proc',
        'est' => 'je', 'sont' => 'jsou', 'était' => 'byl byla', 'étaient' => 'byli byly', 'a' => 'ma', 'ont' => 'maji', 'avait' => 'mel mela melo', 'avaient' => 'meli mely',
        'de' => 'z od o', 'et' => 'a i', 'ou' => 'nebo anebo', 'avec' => 's', 'sans' => 'bez', 'pas' => 'neni nejsou nebyl nebyla nebylo nebyli nebyly nema nemaji nemel nemela nemeli nemely', 'jamais' => 'nikdy',
        'mais' => 'ale', 'sauf' => 'krome', 'avant' => 'pred', 'après' => 'po', 'entre' => 'mezi', 'vers' => 'kolem okolo',
        '⟨IN⟩' => 'v ve na u', 'à' => 'k ke do', 'pendant' => 'behem', 'par' => 'podle',
        'mes' => 'moji moje muj mojeho mojich mojim mojimi moje me meho memu mych mym mymi nasi nase nasich naseho nasim nasimi', 'moi' => 'mne mnou', 'leurs' => 'jeho jeji jejich jejim',
        'tous' => 'vsichni vsechny vsechna vsech vsem vse', 'liste' => 'seznam prehled',
        'femmes' => 'zeny zen zena zenu zene zenami zenach zenam zenska zenske zenskych divky divek devcata', 'hommes' => 'muzi muzu muz muze muzum muzich muzska muzske muzskych chlapci chlapcu',
        'personnes' => 'osoby osob osoba osobu osobam lide lidi lidmi lidem clovek cloveka jedinci',
        'ancêtres' => 'predkove predci predku predek predka predkem predky predkum predcich predkovi', 'descendants' => 'potomci potomkove potomku potomek potomka potomkem potomky potomstvo potomkovi potomkum potomcich',
        'vivants' => 'zijici zijicich zivi zive zivych nazivu', 'morts' => 'zesnuli zesnulych mrtvi mrtvych zemreli zemrely zemrele zemrelych umreli umrely skonali zesnuly',
        'né' => 'narodil narodila narodilo narozen narozena narozeno narozeneho rozena rozeny rodak rodacka', 'nés' => 'narodili narodily narozeni narozeny narozene narozenych rodaci rodaku', 'baptisé' => 'pokrten pokrtena', 'baptisés' => 'pokrteni pokrteny pokrtene pokrtenych',
        'marié' => 'ozenil ozenila zenil vdal vdala vdavala provdal provdala vzal vzala zenaty vdana provdana oddan oddana sezdan', 'mariés' => 'ozenili zenili vdali vdaly vdavaly provdaly vzali vzaly brali zenati vdane provdane oddani sezdani sezdane sezdanych',
        'mort' => 'zemrel zemrela zemrelo zemreleho zemrelou umrel umrela skonal skonala zesnul zesnula', 'inhumé' => 'pohrben pohrbena pochovan pochovana', 'inhumés' => 'pohrbeni pohrbeny pohrbene pohrbenych pochovani',
        'vivaient' => 'zil zila zilo zili zily zije ziji bydlel bydlela bydleli bydlely bydlici bydli', 'connu' => 'poznal poznala poznali',
        'mariage' => 'svatba svatby svatbu svatbe svatbou svateb snatek snatku snatky snatkem manzelstvi', 'décès' => 'umrti smrt smrti skon skonu', 'baptême' => 'krest krtu krtem krtiny', 'inhumation' => 'pohreb pohrbu',
        'date' => 'datum data datem', 'nombre' => 'pocet poctu', 'année' => 'rok roku roce rokem', 'ans' => 'leta lety letech roky', 'âge' => 'vek veku vekem', 'mois' => 'mesic mesice mesici mesicu mesicich', 'jour' => 'den dne dni dny',
        'siècle' => 'stoleti', 'aujourd’hui' => 'dnes dneska nyni ted',
        'enfants' => 'deti ditete ditetem detmi detem detech diteti', 'fils' => 'syn syna synove synu syny synem synovi synum synech synkovi synkem', 'filles' => 'dcera dcery dcer dceru dceri dcerou dcerami dceram dcerach dcerka dcerky dcerce dcerku dcerkou',
        'petits-enfants' => 'vnoucata vnoucat vnouce vnoucete vnouceti vnoucetem vnoucatum vnoucatech vnoucaty', 'petits-fils' => 'vnuk vnuka vnuci vnukove vnuku vnuky vnukem vnukovi vnukum vnucich', 'petites-filles' => 'vnucka vnucky vnucek vnucku vnuckou vnucce vnuckam vnuckach vnuckami',
        'arrière-petits-enfants' => 'pravnoucata pravnoucat pravnouce pravnoucete pravnouceti pravnoucetem pravnoucatum pravnoucatech pravnoucaty', 'arrière-petits-fils' => 'pravnuk pravnuka pravnuci pravnukove pravnuku pravnuky pravnukovi pravnukem pravnukum pravnucich', 'arrière-petites-filles' => 'pravnucka pravnucky pravnucek pravnucku pravnucce pravnuckou pravnuckam pravnuckach pravnuckami',
        'parents' => 'rodice rodicu rodic rodicum rodici rodicem rodicich', 'pères' => 'otec otce otcove otcu otcem otci tatinek tatinka tatove otcovi otcum otcich tatovi tatinkovi tatinkem tatinci tatinkove tatinku tatinkum tatinky', 'mères' => 'matka matky matek matku matce matkou maminka maminky maminku mama matkam mamince maminkou maminek maminkam maminkach maminkami',
        'grands-parents' => 'prarodice prarodicu prarodic prarodicum prarodici prarodicem prarodicich', 'grands-pères' => 'dedecek dedecka dedeckove dedecku dedecky dedeckem deda dedy dedove dedeckovi dedecci dedeckum dedeccich dedovi dedu dedou dedum ded dedem', 'grands-mères' => 'babicka babicky babicek babicku babicce babickou babickam babickach babickami',
        'arrière-grands-parents' => 'praprarodice praprarodicu praprarodic praprarodici praprarodicem praprarodicum praprarodicich', 'arrière-grands-pères' => 'pradedecek pradedecka pradedeckove pradedecku pradeda pradedy pradedove pradedeckovi pradedeckem pradedeckum pradedecky pradedovi pradedu pradedou praded pradedem', 'arrière-grands-mères' => 'prababicka prababicky prababicek prababicku prababa prababy prababicce prababickou prababickam prababickach prababickami prababou',
        'frères' => 'bratr bratra bratri bratru bratry bratrem bratrove bratrovi bratrum bratrech', 'sœurs' => 'sestra sestry sester sestru sestre sestrou sestram sestrach sestrami', 'conjoints' => 'manzele manzelu manzely manzelum chot chote chotove partneri partneru manzelech',
        'mari' => 'manzel manzela manzelem manzelovi', 'épouse' => 'manzelka manzelky manzelek manzelku manzelce manzelkou manzelkam manzelkach manzelkami', 'oncles' => 'stryc stryce strycove stryci strycu strycem strycek strycka strycovi strycum strycich stryckovi stryckem stryckove strycku strycky strejda strejdy strejdove strejdu', 'tantes' => 'teta tety tet tetu tetou tetam tetach tetami teticka teticky teticce teticku teticek',
        'neveux' => 'synovec synovce synovci synovcu synovcem synovcovi synovcum synovcich', 'nièces' => 'neter netere neteri neterim neterich neteremi', 'cousins' => 'bratranec bratrance bratranci bratrancu bratrancem bratrancovi bratrancum bratrancich', 'cousines' => 'sestrenice sestrenic sestrenici sestrenicemi sestrenicim sestrenicich',
        'beaux-pères' => 'tchan tchana tchani tchanove tchanem tchanu otcim otcima tchanovi tchanum tchany tchanech', 'belles-mères' => 'tchyne tchyni tchyn macecha macechy macechu tchynim tchynich tchynemi', 'beaux-frères' => 'svagr svagra svagri svagru svagrem svagrovi svagrum svagry svagrech', 'belles-sœurs' => 'svagrova svagrove svagrovou svagrovych svagrovym svagrovymi',
        'gendres' => 'zet zete zetove zetu zetem zeti zetovi zetum zetich', 'belles-filles' => 'snacha snachy snach snachu snase snachou snacham snachach snachami', 'parrains' => 'kmotr kmotrem kmotrovi', 'marraines' => 'kmotra kmotry kmotru kmotrou kmotricka kmotre kmoter kmotram kmotrami kmotrach', 'parrains et marraines' => 'kmotri kmotrove kmotrum kmotrech',
        'filleuls' => 'kmotrenec kmotrence kmotrenci kmotrencu kmotrenka kmotrenky kmotrenku kmotrencem kmotrencum kmotrenek', 'héritiers' => 'dedici dedicove dedic dedice dedicu dedicka dedicky dedicem dedicum dedicku dedicich', 'animaux' => 'zvirata zvirat zvire zvirete',
        'lien' => 'vztah vztahu pribuzenstvi pribuzni pribuzny pribuzna pribuzne pribuznych spriznen spriznena sprizneni sprizneny spriznenost', 'famille' => 'rodina rodiny rodinu rodine rodin rodinou', 'couple' => 'dvojice', 'générations' => 'generace generaci',
        'métiers' => 'povolani zamestnani remeslo remesla remesel profese profesi', 'communes' => 'obce obec mesta mesto vesnice vesnic', 'saisons' => 'obdobi', 'doublons' => 'duplicity duplicit duplikaty zdvojene',
        'adultes' => 'dospeli dospelych dospely dospele', 'premier' => 'prvni', 'jeune' => 'mlady mlada mladi', 'paternels' => 'otcovsti otcovske', 'maternels' => 'materske matersti',
    ],
    // des mots très tchèques, mais français, italiens, polonais ou espagnols une fois sans accents (dite, mama, tata, vis, vite) : l'accent fait foi
    'detect' => ['/(?<!\p{L})(?:dítě|dítěte|dítěti|máma|mámy|mámu|mámou|táta|táty|tátu|tátou|víš|víte)(?!\p{L})/iu' => 2, '/^\s*(?:kdo|co|čím|cim|kým|kym)\s+(?:je|byl[ao]?)\s.{1,80}\spro\s/iu' => 2,
        '/(?<!\p{L})kolik\s+(?:let\s+by|by\s+let)(?!\p{L})/iu' => 2, '/(?<!\p{L})jak\s+star(?:ý|á|é|ší)(?!\p{L})/iu' => 3,
        '/(?<!\p{L})(?:máme|(?:otc|bratr|syn)(?:ov(?:a|o|i|y|ě|u|ou|ých|ým)|ův)|(?:matč|sestř|dceř|manželč|maminč)in(?:a|o|i|y|ě|u|ou|ých|ým)?|často|jméno|jména|příjmení|děl[aá](?:l[aiyo]?|jí)?|než|při|(?:nej)?starší(?:ch|m|ho|mu|mi)?|mladší(?:ch|m|ho|mu|mi)?)(?!\p{L})/iu' => 1, '/(?<!\p{L})kdo\s+(?:padl[aiyo]?|zahynul[aiyo]?)(?!\p{L})/iu' => 1, '/(?<!\p{L})mrtv[íýé](?!\p{L})/iu' => 2, '/(?<!\p{L})\p{Lu}\p{Ll}{3,}ov(?:i|ých|ým|ými)(?!\p{L})/u' => 1], // « Durandovi z Lille »
    'rules' => static fn(string $Y, string $N, string $months): array => [
        ["{$who}(?:se )?(?:(?:narodil[aiyo]?|narozen[aeiy]?|ma|maji|slavi|mel[aiy]?) )?(?:se )?(?:narozeniny )?(?:ve? )?(?:stejny den|stejneho dne|stejnem dni|tentyz den|tyz den|tehoz dne)(?:,? (?:jako|co) ja|,? kdy jsem se narodila?(?: ja)?)(?: (?:se )?narodil[aiy]?)?|{$who}(?:ma|maji) stejne (?:datum narozeni|narozeniny) jako ja", 'qui est né le même jour que moi'],
        ['(?:ve? )?(?:stejny den|stejneho dne|tentyz den|tyz den|tehoz dne) jako', 'le même jour que'],
        // « na začátku 18. století », « v první polovině… » : le moteur français ne garde que le siècle
        ['(?:(?:ke?|na|od|do|ve?|kolem) )?(?:(?:samem|samotnem|samy|samotny) )?(?:konci|konce|koncem|sklonku|zaveru|zaverem)(?= {1,2}\x{E001})', 'fin'], ['(?:(?:ke?|na|od|do|ve?|kolem) )?(?:(?:samem|samotnem|samy|samotny) )?(?:zacatku|zacatkem|pocatku|pocatkem)(?= {1,2}\x{E001})', 'début'], ['(?:(?:ke?|na|od|do|ve?|kolem) )?(?:(?:samem|samotnem|samy|samotny) )?(?:uprostred|prostred|prostredku|prelomu)(?= {1,2}\x{E001})', 'milieu'], ['(?:(?:ke?|na|od|do|ve?|kolem) )?(?:(?:samem|samotnem|samy|samotny) )?(?:(?:prvni|druhe|druhou) )?(?:polovin(?:e|y|a|u|ou)|pulce|pulky)(?= {1,2}\x{E001})', 'moitié'],
        // mon lien avec X : « Jak jsem příbuzný s… », « Jaký je můj vztah k… », « Co je mi… »
        ['(?:jaky je |jaky mam |jake je |jaka je )?(?:muj |moje |ma |nas |nase )?(?:pribuzensky |rodinny |pokrevni )?(?:vztah|pomer|pribuzenstvi|pribuznost|pouto|spojitost|souvislost|vazba) (?:mezi mnou a|ke?|se?)(?= ' . $E . ')|(?:jak|cim) jsem (?:pribuzn[yai]|spriznen[ay]?|spojen[ay]?) (?:se?|ke?)|v jakem (?:jsem )?(?:pribuzenskem |rodinnem )?(?:vztahu|pomeru|pribuzenstvi)(?: jsem)? (?:se?|ke?)|jsem (?:nejak )?pribuzn[yai] (?:se?|ke?)|(?:co|kdo|cim|kym) (?:je mi|mi je|mi byl[a]?|byl[a]? mi)(?= ' . $E . ')', 'mon lien avec'],
        // « Kdo žil v Lille? » (sans date) : « a vécu à » garde toutes les fiches de ce lieu, « vivait à » seulement les résidences ; « Kdo padl u Verdunu? »
        ["(?:zil|bydlel|pobyval)[aiyo]?(?= (?:ve?|na|u) {$E} ?\?? *$)", 'a vécu'], ["^ ?(?:zil|bydlel|pobyval)[aiyo]?(?= [^?\d]{2,60} (?:ve?|na) {$E} ?\?? *$)", 'a vécu'], ["padl[aiyo]?(?= (?:ve?|na|u) {$E})", 'mort'],
        // le lien entre deux personnes : « Jaké je pouto mezi X a Y? », « Jaký je vztah X k Y? », « Jak je X příbuzný s Y? », « Kým je X pro Y? »
        ['(?:jak[yae] (?:je|jsou|byl[ao]?) )?(?:pribuzensk[yae] |rodinn[yae] |pokrevni )?(?:pouto|spojitost|souvislost|pomer|svazek|vazba|vztah|pribuzenstvi|pribuznost)(?= mezi (?!mnou))', 'quel est le lien'],
        ["(?:v )?jak(?:y|e|em) (?:je |byl |ma |mel[ao]? )?(?:pribuzensk(?:y|em) |rodinn(?:y|em) |pokrevni(?:m)? )?(?:vztahu?|pomeru?|pribuzenstvi) (?:je |byl[ao]? |ma |mel[ao]? )?((?:{$E} ){1,5})(?:ke?|se?|vuci)(?= {$E})", 'quel est le lien entre $1et'],
        ["(?:jak )?(?:je|byl[ao]?) ((?:{$E} ){1,5})(?:nejak )?(?:pribuzn[yai]|v pribuzenstvi|spriznen[ay]?|spojen[ay]?) (?:se?|ke?)(?= {$E})|(?:kym|cim|kdo|co) (?:je|byl[ao]?) ((?:{$E} ){1,5})pro(?= {$E})", 'quel est le lien entre $1$2et'],
        ["(?:jak )?jsou (?:si )?(?:spolu |navzajem )?(?:pribuzn[iye]|spriznen[iya]|spojen[iya]|propojen[iya])(?= {$E})", 'quel est le lien entre'],
        // « S kým byl ženatý Jean? », « Za koho se vdala Marie? », « Koho si vzal Jean? », « Čí syn je Jean? » : le conjoint, les parents…
        ["(?:s kym|za koho) (?:(?:se|byl[aiy]?|je|jsou) ){1,2}{$w1}(?: se)?(?= {$E})|(?:koho|kdo) si (?:vzal|bral)[aiy]?(?= {$E})", 'conjoint de'], ["(?:s kym|za koho|koho) (?:(?:se|si|byl[aiy]?|je|jsou) ){1,2}((?:{$E} ){1,5}){$w1}", 'conjoint de $1'],
        ["ci (?:syn(?:em)?|dcer(?:a|ou)|dite(?:tem)?) (?:je|byl[ao]?)(?= {$E})", 'les parents de'], ["ci (?:bratr(?:em)?|sestr(?:a|ou)|sourozen(?:ec|cem)) (?:je|byl[ao]?)(?= {$E})", 'les frères et sœurs de'], ["ci (?:otec|otcem|matk(?:a|ou)|rodic(?:em)?) (?:je|byl[ao]?)(?= {$E})", 'les enfants de'],
        ["ci (?:manzel(?:em|k(?:a|ou))?|zen(?:a|ou)|muz(?:em)?) (?:je|byl[ao]?)(?= {$E})", 'conjoint de'], ["ci (?:vnuk(?:em)?|vnuck(?:a|ou)) (?:je|byl[ao]?)(?= {$E})", 'les grands-parents de'],
        // le mois, la saison, le lieu où l'on naît / meurt le plus (« V jakém měsíci se rodilo nejvíc dětí? »)
        ["(?:(?:ve? )?(?:kterem|jakem) mesici|(?:ktery|jaky) mesic) (?:se )?(?:{$sup} )?(?:se )?(?:(?:lide|lidi|osob|osoby|deti) )?(?:bylo )?(?:{$sup} )?(?:(?:na)?rod(?:i|ilo|ili|ily)(?: se)?|narozeni)(?: {$sup})?(?: (?:lide|lidi|osob|osoby|deti))?", 'en quel mois naît-on le plus'],
        ["(?:(?:ve? )?(?:kterem|jakem) mesici|(?:ktery|jaky) mesic) (?:se )?(?:{$sup} )?(?:se )?(?:(?:lide|lidi|osob|osoby) )?(?:bylo )?(?:{$sup} )?(?:umir(?:a|alo|ali|aly|aji)(?: se)?|(?:zemr|umr|zahynu)(?:el[oiy]|l[oiy])|umrti)(?: {$sup})?(?: (?:lide|lidi|osob|osoby))?", 'en quel mois y a-t-il le plus de décès'],
        ["(?:(?:ve? )?(?:kterem|jakem) rocnim obdobi|(?:ve? )?(?:ktere|jake) rocni (?:dob[eu]|obdobi)) (?:se )?(?:{$sup} )?(?:se )?(?:(?:lide|lidi|osob|osoby|deti) )?(?:bylo )?(?:{$sup} )?(?:(?:na)?rod(?:i|ilo|ili|ily)(?: se)?|narozeni)(?: {$sup})?(?: (?:lide|lidi|osob|osoby|deti))?", 'en quelle saison naît-on le plus'],
        ["(?:(?:ve? )?(?:kterem|jakem) rocnim obdobi|(?:ve? )?(?:ktere|jake) rocni (?:dob[eu]|obdobi)) (?:se )?(?:{$sup} )?(?:se )?(?:(?:lide|lidi|osob|osoby) )?(?:bylo )?(?:{$sup} )?(?:umir(?:a|alo|ali|aly|aji)(?: se)?|(?:zemr|umr|zahynu)(?:el[oiy]|l[oiy])|umrti)(?: {$sup})?(?: (?:lide|lidi|osob|osoby))?", 'en quelle saison y a-t-il le plus de décès'],
        ["kde se (?:{$sup} (?:(?:lide|lidi|osob|osoby|deti) )?(?:na)?rod(?:i|ilo|ili|ily)|(?:na)?rod(?:i|ilo|ili|ily) {$sup})(?: (?:lide|lidi|osob|osoby|deti))?", 'lieux de naissance les plus fréquents'],
        ["kde (?:se )?(?:{$sup} (?:(?:lide|lidi|osob|osoby) )?(?:umir(?:alo|ali|aly)|(?:zemr|umr)el[oiy])|(?:umir(?:alo|ali|aly)|(?:zemr|umr)el[oiy]) {$sup})(?: (?:lide|lidi|osob|osoby))?", 'lieux de décès les plus fréquents'],
        ['kolik (?:mame? |znam |zname |je |ma muj strom |ma strom )?(?:znamych )?generaci(?: (?:mame?|znam|zname|je|predku))?(?: (?:v|ve) (?:(?:mem|nasem|tomto) )?(?:strom[eu]|rodokmenu|databazi))?', 'combien de générations'],
        ['kolik (?:let )?by (?:dnes |dneska |ted |nyni )?(?:bylo|mel[aiyo]?)(?: let)?|jak (?:stary|stara|stari) by (?:dnes |dneska )?(?:byl[aiy]?)', 'quel âge aurait'],
        // moyennes (avant « při úmrtí » seul)
        ['prumern(?:y|eho|em) vek(?:u|em)? (?:rodicu |matek |otcu |zen |muzu )?(?:pri|v dobe) narozeni prvniho (?:ditete|potomka)|prumern(?:y|eho|em) vek(?:u|em)? prvnich rodicu', 'âge moyen au premier enfant'],
        ['prumern(?:y|eho|em) (?:snatkovy vek|vek(?:u|em)? (?:pri |v dobe )?(?:prvni(?:ho|m)? )?(?:snatku|svatby|svatbe|uzavreni snatku|uzavreni manzelstvi|vstupu do manzelstvi|novomanzelu))', 'âge moyen au mariage'],
        ['prumern(?:y|eho|em) vek(?:u|em)? (?:pri |v dobe |v okamziku )?(?:umrti|smrti|skonu|doziti)|(?:prumern(?:a|e|ou)|stredni) delk(?:a|y|u|ou) zivota|nadej(?:e|i) (?:na )?doziti|prumerne (?:se )?(?:dozivali|dozil[aiy]?)', 'âge moyen au décès'],
        ['kolik (?:je |bylo )?mi (?:je |bylo )?let', 'quel âge a moi'], ['pris(?:el|la|li|ly) na svet', 'né'],
        ["(?:ve? kolika(?: letech| rocich)?|ve? (?:jakem|kterem) veku|jak star[yaie]) {$dead}", 'à quel âge est mort'], ["(?:ve? kolika(?: letech| rocich)?|ve? (?:jakem|kterem) veku|jak star[yaie]) (?:se )?{$wed}(?: se)?", "à quel âge s'est marié"],
        ...$many,
        ['kolik (?:let )?(?:bylo|mel[aiyo]?|je|ma|maji)(?: let)?(?= ' . $E . ')|kolik let (?:bylo|mel[aiyo]?|je|ma|maji)|(?:v|ve) kolika(?: letech| rocich)?|(?:v|ve) (?:jakem|kterem) veku|jak (?:stary|stara|stari|stare) (?:je|byl[aiyo]?|jsou)|(?:jakeho|ktereho) veku se dozil[aiyo]?|kolika? let (?:se dozil|zil)[aiyo]?|jakeho veku', 'quel âge avait'],
        ["(?:kdyz|v dobe,? kdy) {$dead}|(?:pri|v dobe|v okamziku|v den|ve chvili) (?:sve |jeho |jeji |jejich )?(?:smrti|umrti|skonu)", 'à sa mort'],
        ["(?:kdyz|v dobe,? kdy) (?:se )?{$wed}(?: se)?|(?:pri|v dobe|v den|v okamziku|ve chvili) (?:sve |svem |jeho |jejim |jeji |jejich |prvni |prvnim |prvniho )?(?:svatby|svatbe|snatku|uzavreni snatku|uzavreni manzelstvi)", 'à son mariage'],
        ['vek(?:u|em)? (?:umrti|smrti)', 'âge au décès'], ['median(?:u|ovy)? (?:vek|veku)', 'âge médian'],
        // records (avant les propositions relatives : « které zemřely nejmladší »)
        ["(?:kdo (?:je|byl[a]?) |ktery (?:je|byl) |jaky (?:je|byl) )?(?:(?:muj|nas|meho|naseho) )?(?:nejstarsi(?:ho|m|ch)?|nejvzdalenejsi(?:ho|m|ch)?|nejdavnejsi(?:ho|m|ch)?|uplne prvni|prvni znamy) (?:znam(?:y|eho|ych|i) )?pred(?:ek|k(?:a|u|em|y|ove)|ci)", "quel est l'ancêtre le plus ancien"],
        ["(?:zil|zije|ziji)[aiyo]? nejdele|nejdele (?:zil[aiyo]?|zijici(?:ch|ho|m)?|zije|ziji)|nejdelsi(?:ho|m)? zivot(?:a|em)?|(?:se )?dozil[aiyo]? (?:se )?(?:nejvyssiho|nejvetsiho) (?:veku|stari)|(?:nejvyssiho|nejvetsiho) (?:veku|stari) (?:se )?dozil[aiyo]?|{$dead} (?:jako )?(?:nejstarsi|v nejvyssim veku)|nejstarsi {$dead}|nejvyssi vek|(?:byl[aiyo]?|je) nejstarsi", 'a vécu le plus longtemps'],
        ["{$dead} (?:jako )?(?:nejmladsi|nejdrive|v nejnizsim veku|v nejmladsim veku)|nejmladsi {$dead}", 'mort le plus jeune'],
        ["(?:se )?{$wed} (?:se )?(?:jako )?(?:nejmladsi|nejdrive|nejdriv|v nejnizsim veku|v nejmladsim veku)|(?:nejmladsi|nejdrive|nejdriv) (?:se )?{$wed}|nejmladsi (?:nevest(?:a|y)|zenich(?:ove)?|novomanzel(?:e|ka)?)", "s'est marié le plus jeune"],
        ["(?:se )?{$wed} (?:se )?(?:jako )?(?:nejstarsi|nejpozdeji|v nejvyssim veku)|(?:nejstarsi|nejpozdeji) (?:se )?{$wed}|nejstarsi (?:nevest(?:a|y)|zenich(?:ove)?|novomanzel(?:e|ka)?)", "s'est marié le plus tard"],
        ['nejvetsi(?:m|ho)? (?:vekov(?:y|ym|eho) rozdil(?:em|u)?|rozdil(?:em|u)? (?:ve )?veku)(?: (?:mezi|u|v) (?:manzel(?:i|y|u)|manzelstvi|partnery|paru))?', "plus grand écart d'âge entre époux"],
        ['(?:ktera|jaka) (?:zena|matka) (?:mela|ma) nejvic(?:e)? deti', "quelle femme a eu le plus d'enfants"], ['(?:s )?nejvice? det(?:i|mi)|nejpocetnejsi(?:ch)? rodin(?:a|y|u)?|nejvetsi(?:ch)? rodin(?:a|y|u)?', "le plus d'enfants"],
        ['(?:(?:se )?dozil|zil)[aiyo]? (?:se )?(?:alespon |aspon |vice nez |pres )?100 let|stolet[iy](?:ch)? (?:lide|lidi|osob[ya]?|predkove|predci|predku)|stoletnici|stoletniku', 'centenaires'],
        // les propositions relatives : « které se narodily v… », « kteří zemřeli… »
        ["(?:{$rel} |kdo )?(?:se )?nenarodil[aiyo]?(?: se)?", 'pas nés'], ["(?:{$rel} |kdo )?(?:nezemrel|neumrel)[aiyo]?", 'pas morts'],
        ["{$rel} (?:se )?(?:byl[aiy]? |jsou )?(?:narodil|narozen)[aeiyo]?(?: se)?", 'nés'], ["{$rel} {$dead}", 'morts'], ["{$rel} (?:se )?(?:byl[aiy]? |jsou )?{$wed}(?: se)?", 'mariés'],
        ["{$rel} (?:byl[aiy]? |jsou )?pokrten[aeiy]?", 'baptisés'], ["{$rel} (?:byl[aiy]? |jsou )?(?:pohrben|pochovan)[aeiy]?", 'inhumés'],
        ["{$dead} (?:za|behem) {$war}", 'mort à la guerre'],
        // comptes
        ['kolik (?:je |mam |znam |mame )?(?:tu |tam |celkem )?(?:osob|lidi|jmen)(?: je| mam| mame| celkem)?(?: (?:ve?|na) (?:(?:mem|tomto|nasem) )?(?:strom[eu]|databazi|rodokmenu))?|kolik (?:je |mam )?ve? (?:(?:mem|me) )?(?:strom[eu]|databazi|rodokmenu) (?:osob|lidi)', 'combien de personnes'],
        ['kolik (?:je |mam |mame )?(?:tu |tam |celkem )?zvirat(?: je| mam| mame| celkem)?(?: (?:ve?|na) (?:(?:mem|me|tomto|nasem) )?(?:strom[eu]|databazi|rodokmenu))?|kolik (?:je |mam )?ve? (?:(?:mem|me) )?(?:strom[eu]|databazi|rodokmenu) zvirat', "combien d'animaux"],
        ['kolik (?:(?:mame?|zname?) (?:znamych )?predku|(?:znamych )?predku (?:mame?|zname?))', "combien d'ancêtres ai-je"],
        ['kolik mame?|kolik(?= [^?.,]{1,60} mame?(?: ?\?|$))', 'mes'], ['mame?(?= ?\?|$)', ''], // « combien de X ai-je » n'est pas compris en français, « mes X » donne le compte
        ['jak casto se (?:vyskytuje|objevuje|opakuje)(?: (?:krestni jmeno|jmeno|prijmeni))?|kolikrat se (?:vyskytuje|objevuje|opakuje)(?: (?:krestni jmeno|jmeno|prijmeni))?', 'combien de'], ['kolik', 'combien de'], ['prumern(?:y|eho|em) pocet (?:deti|potomku)', "nombre moyen d'enfants"], ['cim se (?:zivil[aiy]?|zivi)|co (?:delal[aiy]?|dela|delaji)(?= ' . $E . ')|jak si vydelaval[aiy]?|(?:jake|ktere) (?:bylo|je) (?:povolani|zamestnani|remeslo)(?= ' . $E . ')|(?:cim|kym) (?:byl[aiy]?|je|jsou)(?= ' . $E . ')|(?:jake|ktere) (?:povolani|zamestnani|remeslo) (?:mel[aiy]?|ma|mela)(?= ' . $E . ')', 'quel métier avait'],
        ['nejcastejsi(?:ch|m|mi|ho|mu)?|nejbeznejsi(?:ch|m|mi|ho)?|nejrozsirenejsi(?:ch|m|mi|ho)?|nejoblibenejsi(?:ch|m|mi|ho)?|nejpopularnejsi(?:ch|m|mi|ho)?|nejhojnejsi(?:ch|m|mi|ho)?', 'les plus fréquents'],
        ["(?:se )?(?:nejcasteji|nejvice|nejvic) (?:se )?(?:{$wed}|(?:uzaviral[aiyo]?|konal[aiyo]?|slavil[aiyo]?) (?:se )?(?:snatky|svatby)|svateb|snatku)|(?:uzaviral[aiyo]?|konal[aiyo]?) (?:se )?(?:nejcasteji|nejvice|nejvic) (?:svateb|snatku|svatby|snatky)|nejvic(?:e)? (?:svateb|snatku)", 'marié le plus'],
        ['nejcasteji|nejvice|nejvic', 'le plus'], ['nejstarsi(?:ho|ch|m)?', 'le plus vieux'], ['nejmladsi(?:ho|ch|m)?', 'le plus jeune'],
        ['jak se (?:jmenuj[ei]|jmenoval[aiyo]?)|jak(?:e|a) (?:je |bylo |jsou |byla )?jmen[oa]', 'qui est'], ['(?:s )?(?:krestni(?:m|ho)? )?jmenem|(?:' . $rel . ' )?(?:se )?jmen(?:uji|uje|oval[aiyo]?)(?: se)?|zvan(?:y|a|i|e)', 'prénommés'], ['krestni(?:ch|m|mi|ho)? jm(?:ena|en|eno|enech)|jm(?:ena|en|eno)', 'prénoms'], ['prijmeni(?:ch|mi)?', 'noms'],
        // guerres et époques
        ['(?:zazil|prozil|prezil|poznal|pamatoval|pametoval)[aiyo]?', 'a connu'],
        ["(?:za |behem |v dobe )(?:velk(?:e|ou) {$war}|(?:prvni|1\\.?|i\\.?) (?:svetov(?:e|ou)|sv\\.?) {$war})", 'pendant la grande guerre'], ["velk(?:a|e|ou) {$war}|(?:prvni|1\\.?|i\\.?) (?:svetov(?:a|e|ou)|sv\\.?) {$war}|1914 ?[-–] ?1918", 'la grande guerre'],
        ["(?:za |behem |v dobe )(?:druh(?:e|ou)|2\\.?|ii\\.?) (?:svetov(?:e|ou)|sv\\.?) {$war}", 'pendant la seconde guerre mondiale'], ["(?:druh(?:a|e|ou)|2\\.?|ii\\.?) (?:svetov(?:a|e|ou)|sv\\.?) {$war}|1939 ?[-–] ?1945", 'la seconde guerre mondiale'],
        ["(?:prusko-francouzsk|francouzsko-prusk)(?:a|e|ou) {$war}|{$war} (?:v roce |z roku |roku )?1870(?: ?[-–] ?1871)?", 'la guerre de 1870'], ["alzirsk(?:a|e|ou) {$war}", "la guerre d'algérie"],
        ['(?:velk(?:a|e|ou) )?francouzsk(?:a|e|ou) revoluc(?:e|i)|revoluc(?:e|i)', 'la révolution française'], ["prvni(?:ho|m)? (?:francouzsk(?:e|eho|em) )?cisarstvi|napoleon(?:sk(?:a|e|ou|ych|ymi)|ov(?:a|y|e|ych)) (?:dob(?:a|y|e|u)|er(?:a|y|e|u)|val(?:ky|ek|kach|kami))|(?:za |za casu |v dobe )napoleona", 'le premier empire'],
        ['parizsk(?:a|e|ou) komun(?:a|y|e|u|ou)', 'la commune de paris'], ['spanelsk(?:a|e|ou) chripk(?:a|y|u|ou)|spanelske chripce', 'la grippe espagnole'], ['belle epoque', 'la belle époque'],
        ["(?:padl|zahynul|zemrel|umrel|polozil)[aiyo]? (?:zivot )?za vlast|padli za vlast", 'mort pour la France'],
        ["(?:padl|zahynul)[aiyo]?(?: (?:ve? |za |na |behem )(?:{$war}|front[eu]|boji|bojich|valkach))?|{$dead} (?:ve?|za|na|behem) (?:{$war}|front[eu]|boji)|obet[ie] valky|valecne obeti", 'mort à la guerre'],
        ["(?:behem|v prubehu|v dobe|po dobu|za) {$war}", 'pendant la guerre'], ['behem|v prubehu|v dobe|po dobu', 'pendant'],
        // absences
        ["(?:{$rel} |jez )?(?:nejsou|nebyl[aiyo]?|neni) (?:mezi )?(?:mymi |moji |moje |mi |nasimi |zadni |zadnym )?predk(?:y|ove|em|u)|(?:{$rel} )?nepatri mezi (?:me |moje |nase )?predky|nepredkove", 'qui ne sont pas des ancêtres'],
        ["{$sans} (?:dat(?:a|um) )?(?:umrti|smrti)|(?:s (?:neznamym|chybejicim|neuvedenym) datem|chybejici dat(?:a|um)) (?:umrti|smrti)", 'sans date de décès'],
        ["{$sans} (?:dat(?:a|um) )?narozeni|(?:s (?:neznamym|chybejicim|neuvedenym) datem|chybejici dat(?:a|um)) narozeni", 'sans date de naissance'],
        ["{$sans} dat(?:a|um) (?:snatku|svatby)|(?:s (?:neznamym|chybejicim|neuvedenym) datem|chybejici dat(?:a|um)) (?:snatku|svatby)", 'sans date de mariage'],
        ['dat(?:um|a) narozeni(?= ' . $E . ')', 'quand est né'], ['dat(?:um|a) (?:umrti|smrti)(?= ' . $E . ')', 'quand est mort'], ['dat(?:um|a) (?:snatku|svatby)(?= ' . $E . ')', "quand s'est marié"], ['(?:rodiste|misto narozeni)(?= ' . $E . ')', 'où est né'], ['misto (?:umrti|smrti)(?= ' . $E . ')', 'où est mort'],
        ['datum narozeni|dat(?:a|u|em) narozeni', 'date de naissance'], ['datum (?:umrti|smrti)', 'date de décès'], ['datum (?:snatku|svatby)', 'date de mariage'], ['rodiste|mist(?:o|a|e) narozeni', 'lieux de naissance'], ['(?:' . $rel . ' )?pochaz(?:i|eji|el[aiy]?|ejici(?:ch|ho|m)?)|puvodem', 'né'], ['mist(?:o|a|e) (?:umrti|smrti)', 'lieux de décès'],
        ["{$sans} rodic(?:u|e)|s neznamymi rodici", 'sans parents connus'], ["{$sans} (?:zdroj(?:e|u)?|pramen(?:e|u)?)", 'sans source'],
        ["{$sans} (?:povolani|zamestnani|remesla|profese)", 'sans profession'],
        ["bez deti|bez potomku|bezdetn(?:i|a|e|y|ych)|(?:{$rel} |kdo )?(?:nemel[aiyo]?|nemaji|nema) (?:zadne )?deti", 'sans enfant'],
        ["(?:{$rel} |kdo )?(?:se )?nikdy (?:se )?(?:neozenil|nezenil|nevdal|neprovdal|nevzal)[aiyo]?|(?:{$rel} |kdo )?(?:se )?(?:neozenil|nevdal|neprovdal)[aiyo]?(?: se)?|nezenat(?:y|i|ych)|neprovdan(?:a|e|ych)|nevdan(?:a|e|ych)|svobodn(?:i|y|a|e|ych)|star(?:a|e) pann(?:a|y)|star(?:y|i) mladen(?:ec|ci)|nesezdan(?:i|e|ych)|(?:{$rel} |kdo )?(?:nikdy )?(?:nevstoupil[aiyo]? do (?:stavu manzelskeho|manzelstvi)|neuzavrel[aiyo]? (?:snatek|manzelstvi)|nemel[aiyo]? svatbu)", 'jamais mariés'],
        ["(?:{$rel} |kdo )?(?:se )?(?:znovu|opet|podruhe|opakovane|dvakrat|2x|vicekrat|nekolikrat) (?:se )?{$wed}|(?:se )?{$wed} (?:se )?(?:znovu|opet|podruhe|opakovane|dvakrat|vicekrat|nekolikrat)", 'remariés'],
        ["(?:se )?{$w1} (?:ci|nebo|anebo|a) (?:se )?{$w1}(?: se)?|(?:uzavrel|uzaviral)[aiyo]? (?:snatek|snatky|manzelstvi)|vstoupil[aiyo]? do (?:stavu manzelskeho|manzelstvi)|(?:mel|slavil)[aiyo]? svatbu", 'marié'],
        ["(?:{$rel} )?(?:jeste|stale|dosud|doposud) (?:ziji|zije|zijici(?:ch)?|nazivu|zivi)|(?:{$rel} )(?:ziji|jsou nazivu)|(?:ziji|zije|jsou|je) (?:jeste|stale|dosud)(?: nazivu)?|zijici(?:ch|m)?|nazivu", 'vivants'],
        ['(?:se )?dozil[aiyo]? (?:se )?(?:veku )?' . $N . ' let', 'mort à $1 ans'], ['(?:se )?dozil[aiyo]? (?:se )?(?:veku )? ?(?=\x{E001})', 'mort'], ['zil[aiyo]? ' . $N . ' let', 'mort à $1 ans'],
        // âge en telle année : « Komu bylo 20 let v roce 1914? », « Kdo měl v roce 1914 dvacet let? »
        ["{$who}(?:bylo|mel[aiyo]?) {$N} (?:let|roku|roky) (?:ve? )?(?:roce |roku |r\\. )?{$Y}", 'qui avait $1 ans en $2'],
        ["{$who}(?:bylo|mel[aiyo]?) (?:ve? )?(?:roce |roku |r\\. )?{$Y} {$N} (?:let|roku|roky)|{$who}(?:ve? )?(?:roce |roku |r\\. )?{$Y} (?:bylo|mel[aiyo]?) {$N} (?:let|roku|roky)", 'qui avait $2 ans en $1'],
        ["(?:ve? veku )?(?:mezi )?{$N} (?:a|az) {$N} (?:let|lety|letech|rokem|roky)", 'entre $1 et $2 ans'],
        // un âge avant le verbe (« ve 20 letech se oženil ») : après, comme en français
        ['(\x{E001}.) +(?:se )?' . $wed . '(?: se)?', 'marié $1'], ['(\x{E001}.) +' . $dead, 'mort $1'],
        // années
        ["(?:mezi|v obdobi|v obdobi od) (?:lety |roky |rokem |roku )?{$Y} (?:a|az|do) (?:rokem |roku )?{$Y}|(?:ve? )?(?:letech|rocich) {$Y} ?(?:az|do|[-–—]) ?{$Y}|{$Y} ?[-–—] ?{$Y}", 'entre $1 et $2'],
        ["(?:ve? )?(?:letech|rocich) {$Y} (?:a|nebo) {$Y}", 'en $1 et $2'], ["od (?:roku |r\\. )?{$Y} (?:az )?do (?:roku |r\\. )?{$Y}", 'de $1 à $2'],
        ['(?:(?:ve?|z|za) )?(?:roce|roku|rok) (i{1,3}|iv|v|vi{1,3}|ix|x|xi{1,3}|xiv)(?: (?:republiky|revoluce|republikanskeho kalendare))?', "en l'an $1"],
        ['(?:(?:ve?|ze?|behem|od|do) )?letech (\d{3})0', 'dans les années $10'],
        ["(?:nekdy |asi |snad )?(?:kolem|okolo|cca\\.?|circa|ca\\.?|asi|priblizne|zhruba|nekdy|pribl\\.) (?:ve? )?(?:roku |roce |r\\. )?{$Y}", 'vers $1'],
        ["(?:pred|do|drive nez|driv nez) (?:ve? )?(?:rokem |roku |roce |r\\. )?{$Y}", 'avant $1'], ["(?:po|pozdeji nez) (?:ve? )?(?:roce |roku |r\\. )?{$Y}", 'après $1'], ["od (?:roku |r\\. )?{$Y}", 'depuis $1'],
        ["(?:(?:ve?|z|za) )?(?:roce|roku|rok|r\\.|leta pane|l\\. ?p\\.) {$Y}|ve? {$Y}", 'en $1'], ['dne(?= [\x{E001}\d])', 'le'],
        ['(?:ve? )?(?:kterem|jakem) mesici|(?:ktery|jaky) mesic', 'en quel mois'], ['(?:ve? )?(?:kterem|jakem) roce|(?:ktereho|jakeho) roku|(?:ktery|jaky) rok', 'en quelle année'], ['(?:ve? )?(?:kterem|jakem) rocnim obdobi|(?:ve? )?(?:ktere|jake) rocni dob[eu]', 'en quelle saison'], ['rocni(?:ch|m)? (?:obdobi|dob[aeuy]?)', 'saisons'],
        // quantités
        ['alespon|aspon|nejmene|minimalne|prinejmensim', 'au moins'], ['vice nez|vic nez|pres(?= \d)', 'plus de'], ['mene nez|min nez', 'moins de'], ['nejvyse|maximalne|nanejvys', 'au plus'], ['presne|prave', 'exactement'],
        ["(?:{$rel} )?(?:mel[aiyo]?|maji|meli) deti|s detmi|majici deti", 'ayant eu des enfants'],
        ['(?<!\x{E001}.  )(?:(?:jen|jenom|pouze) )?jed(?:no dite|noho potomka)', 'un seul enfant'], ['jedno(?= dite)', '1'], // mais « víc než jedno dítě » : plus de 1
        // outils de l'app
        ['(?:ktere|jake) (?:matricni )?(?:zaznamy|zapisy|doklady|dokumenty|listiny|matriky) mi (?:jeste )?chybi|co mi (?:jeste )?chybi|chybejici (?:matricni )?(?:zaznamy|zapisy|doklady|dokumenty|listiny|matriky)', 'quels actes me manquent'],
        ['kde (?:mam |muzu |mohu |bych mel[a]? |mame )?(?:hledat|patrat)', 'où chercher'], ['duplicitni (?:osoby|zaznamy|karty)|zdvojene (?:osoby|zaznamy|karty)', 'doublons'],
        ['zemrel[aiyo]? pred (?:svym |vlastnim |jejich )?narozenim', 'mort avant sa naissance'], ['(?:nesmysln|chybn|nemozn|nesouhlasic|spatn)(?:a|i|y|ych|ymi|imi|ich) dat(?:a|y|ech)?|chyby v datech|nesrovnalosti(?: v datech)?', 'dates incohérentes'],
        ['(?:rekni|povez|vypravej|povidej|napis) (?:mi )?(?:neco )?o|co (?:vis|vime|vite) o|(?:kdo|kdoze) (?:to )?(?:je|byl[a]?)(?: to)?(?= ' . $E . ')', 'parle-moi de'],
        ['prumerne|v prumeru', 'en moyenne'], ['na (?:jeden |kazdy )?(?:manzelsky )?par|na (?:jedno |kazde )?manzelstvi|(?:jeden|kazdy) (?:manzelsky )?par|manzelsky par', 'par couple'], ['na (?:jednu |kazdou )?rodinu', 'par famille'], ['mezi (?:mymi |nasimi |mych )?(?:predky|predku)', 'parmi mes ancêtres'],
        ['(?:m[ae]|moj[ei]|mou) (?:matk(?:a|y|u|ou)|matce|mam(?:a|y|u|e|ou)|mamink(?:a|y|u|ou)|mamince)', 'ma mère'], ['(?:muj|meho|mojeho|memu|mojemu|mem|mojem|mym) (?:ot(?:ec|ce|ci|cem|covi)|tat(?:a|y|u|ovi|ou)|tatin(?:ek|ka|ku|kem|kovi))', 'mon père'],
        ['mame?', 'mes'], ['ma(?= (?:babick|matk|mam|sestr|tet|dcer|vnuck|pravnuck|manzelk|zena|rodina|neter|kmotra|tchyn|svagrov|snach|prababick))', 'mes'],
        // parenté composée
        ...$two,
        ['(?:nevlastni|polorodi) (?:sourozenci|sourozencu|sourozence|sourozenec|bratri a sestry)', 'demi-frères et demi-sœurs'], ['(?:nevlastni|polorod(?:y|i|eho)) brat(?:r|ra|ri|ru|ry|rem)', 'demi-frères'], ['(?:nevlastni|polorod(?:a|e)) sest(?:ra|ry|er|ru|re|rou)', 'demi-sœurs'],
        ['nevlastni (?:otec|otce|otcove)', 'beaux-pères'], ['nevlastni mat(?:ka|ky|ku|ek)', 'belles-mères'], ['nevlastni (?:syn|syna|synove|synu)|pastor(?:ek|ka|ci|ku)', 'beaux-fils'], ['nevlastni dcer(?:a|y|u)?|pastorkyn(?:e|i)', 'belles-filles'],
        ['bratr\p{L}{0,3} a sest(?:er|r\p{L}{1,3})|sest(?:er|r\p{L}{1,3}) a bratr\p{L}{0,3}|sourozen(?:ec|c(?:e|i|u|ovi|em|um|ich))', 'frères et sœurs'],
        ['(?:strycove|stryci|stryckove|strycu) a (?:tety|tet)|(?:tety|tet) a (?:strycove|stryci|stryckove|strycu)', 'oncles et tantes'], ['(?:synovci|synovcu) a neteri?e?|netere a synovci', 'neveux et nièces'],
        ['(?:tchan|tchana) a tchyn(?:e|i)|tchyne a tchan|tchanovci', 'beaux-parents'], ['(?:svagri|svagrove|svagru) a svagrov(?:e|ych)|svagrove a svagri', 'beaux-frères et belles-sœurs'],
        ['kmotr(?:i|ove|u)? a kmotr(?:y|a|icky)?|kmotr(?:a|y) a kmotr(?:i|ove)?|kmotri|kmotrove', 'parrains et marraines'],
        ["prarodic(?:e|u|um|i)? {$pat}|otcovi rodice", 'grands-parents paternels'], ["prarodic(?:e|u|um|i)? {$mat}|matcini rodice", 'grands-parents maternels'],
        ["(?:dede[ck]\\p{L}*|ded[aouy]\\p{L}{0,2}) {$pat}", 'grands-pères paternels'], ["(?:dede[ck]\\p{L}*|ded[aouy]\\p{L}{0,2}) {$mat}", 'grands-pères maternels'],
        ['otcovsk\p{L}{1,3} ded\p{L}*', 'grands-pères paternels'], ['matersk\p{L}{1,3} ded\p{L}*', 'grands-pères maternels'], ['otcovsk\p{L}{1,3} babic\p{L}*', 'grands-mères paternelles'], ['matersk\p{L}{1,3} babic\p{L}*', 'grands-mères maternelles'],
        ["babic(?:ka|ky|ek|ku|kou|ce) {$pat}", 'grands-mères paternelles'], ["babic(?:ka|ky|ek|ku|kou|ce) {$mat}", 'grands-mères maternelles'],
        ["(?:stryc(?:e|ove|i|u|em|ek)?|otcovi bratri) {$pat}|otcuv bratr|otcovi bratri", 'oncles paternels'], ["stryc(?:e|ove|i|u|em|ek)? {$mat}|matcin bratr|matcini bratri", 'oncles maternels'],
        ["tet(?:a|y|u|e|ou)? {$pat}|otcov(?:a|y) sestr(?:a|y)", 'tantes paternelles'], ["tet(?:a|y|u|e|ou)? {$mat}|matcin(?:a|y) sestr(?:a|y)", 'tantes maternelles'],
        ['(?:vlastni(?:ch|mi)? )?(?:bratranci|bratranec|bratrancu)(?: a sestrenic(?:e|i)?)? (?:z|ve?|ze) (?:tretiho|3\.?) (?:kolena|kolene|stupne)', "cousins issus d'issus de germains"],
        ['(?:bratranci|bratranec|bratrancu)(?: a sestrenic(?:e|i)?)? (?:z|ve?|ze) (?:druheho|2\.?) (?:kolena|kolene|stupne)|(?:druzi|druhostupnovi) bratranci(?: a sestrenice)?', 'cousins issus de germains'], ['sestrenic(?:e|i)? (?:z|ve?|ze) (?:druheho|2\.?) (?:kolena|kolene|stupne)', 'cousines issues de germains'],
        ['vlastni(?:ch|m|mi)? (?:bratranci|bratranec|bratrancu)(?: a (?:vlastni )?sestrenic(?:e|i)?)?|(?:bratranci|bratranec|bratrancu)(?: a sestrenic(?:e|i)?)? (?:z|ve?|ze) (?:prvniho|1\.?) (?:kolena|kolene|stupne)', 'cousins germains'],
        ['vlastni(?:ch|m|mi)? sestrenic(?:e|i)? a bratranci', 'cousins germains'], ['vlastni(?:ch|m|mi)? sestrenic(?:e|i)?|sestrenic(?:e|i)? (?:z|ve?|ze) (?:prvniho|1\.?) (?:kolena|kolene|stupne)', 'cousines germaines'],
        ['bratranci a sestrenice|sestrenice a bratranci|bratrancu a sestrenic', 'cousins'],
        // les petits mots qui existent aussi en français, anglais, polonais… : ici et pas dans « words », pour ne pas compter dans la langue lue
        // petits mots sans effet sur la réponse : sans eux, l'app dirait à tort « je n'ai pas tenu compte de… »
        ['(?:(?:je|jsou) )?ve? (?:(?:me|nasi|teto) )?(?:databazi|evidenci)', ''], ['obc(?:e|i|ich)', 'communes'], ['nejak(?:y|a|e|eho|emu|ou|ych|ym)|nekdo|spolu|pripada|pribuzensk(?:y|a|e|em|ych|ou)', ''],
        ['pracoval[aiyo]?(?: jako)?|konal[aiyo]?', 'était'], ['zname?(?= ?\?? *$)', ''],
        ['(?:ten|ta|to|ti|ty|te|tato|by|take|jen|asi|pan|pana|pani|departement|regionu?|mi|sve)', ''], ['bylo', 'était'], ['ze', 'de'], ['ci', 'ou'], ['let', 'ans'], ['nas|nasemu?|mem|mou', 'mes'], ['se(?= \d{1,2} \p{L})', 'avec'], ['zadn(?:y|a|e|i|eho|ych|ou)', 'aucun'], ['postaci', 'facteurs'], ['za(?= [\x{E000}\x{E001}])', 'pendant'], ['pro', 'pour'], ['ja', 'je'], ['dite', 'enfants'], ['synek|synka', 'fils'], ['tete', 'tantes'], ['tata|tatu|taty|tatou', 'pères'], ['mam(?:a|y|u|e|ou)|matkach|matkami', 'mères'],
        ['partner(?:a|em|ka|ky|ku|kou)?', 'conjoints'], ['mist(?:a|o|e|ech)?', 'lieux'], ['paru?|pary', 'couple'], ['vice|vic', 'plus'], ['mene', 'moins'], ['star(?:y|a|i|e|si)', 'vieux'],
    ],
    'century' => static fn(string $rom, string $ord): array => ['(?:(?:ve?|ze?|za|behem) )?(?:' . $rom . '\.?' . $ord . ') (?:stoleti|stol\.?)'],
    'occ' => [
        'boulanger' => 'pekar', 'meunier' => 'mlynar', 'tisserand' => 'tkadlec|tkadlc|tkalc|tkadlen', 'laboureur' => 'orac', 'cultivateur' => 'rolnik|rolnic|sedlak|sedlac|zemedelec|zemedelc', 'journalier' => 'nadenik|nadenic',
        'forgeron' => 'kovar', 'menuisier' => 'truhlar|stolar', 'charpentier' => 'tesar', 'cordonnier' => 'svec|sevc|obuvnik|obuvnic', 'tailleur' => 'krejci|krejciho|krejcim|krejcich|krejcimi|krejcov', 'notaire' => 'notar',
        'cure' => 'farar', 'pretre' => 'knez', 'instituteur' => 'ucitel|kantor', 'marin' => 'namornik|namornic', 'pecheur' => 'rybar', 'mineur' => 'hornik|hornic|havir', 'soldat' => 'vojak|vojac', 'militaire' => 'dustojnik|dustojnic|vojensk',
        'gendarme' => 'cetnik|cetnic|zandarm', 'couturière' => 'svadlen', 'servante' => 'sluzk|sluzce|sluzek|sluzebna|sluzebne|sluzebnou|sluzebnice|deveck|devecce|devecek', 'domestique' => 'sluh|sluzebnik|sluzebnicich|sluzebnici|celedin|celed|pacholek|pacholk|pacholc',
        'vigneron' => 'vinar|vinohradnik|vinohradnic', 'berger' => 'pastyr|ovcak|ovcac', 'negociant' => 'velkoobchodnik|velkoobchodnic', 'marchand' => 'obchodnik|obchodnic|kupec|kupc', 'aubergiste' => 'hostinsk|hostinsti', 'cabaretier' => 'krcmar|senkyr|vycepni',
        'boucher' => 'reznik|reznic', 'charcutier' => 'uzenar', 'charron' => 'kolar', 'maçon' => 'zednik|zednic', 'sabotier' => 'drevakar|vyrobce drevaku|vyrobci drevaku', 'tonnelier' => 'bednar', 'fileuse' => 'predlen',
        'dentellière' => 'krajkar|palickar', 'brasseur' => 'sladek|sladk|sladc|pivovarnik|pivovarnic', 'épicier' => 'hokynar', 'médecin' => 'lekar|doktor', 'chirurgien' => 'chirurg|ranhojic',
        'sage-femme' => 'porodni bab|porodnich bab|porodni asistent|porodnich asistent', 'nourrice' => 'kojn|chuv', 'cheminot' => 'zeleznicar', 'ouvrier' => 'delnik|delnic', 'employé' => 'zamestnanec|zamestnanc|urednik|urednic|pisar',
        'commerçant' => 'kramar|zivnostnik|zivnostnic|prodavac', 'propriétaire' => 'majitel|vlastnik|vlastnic|statkar', 'rentier' => 'rentier', 'fermier' => 'pachtyr|najemc|farmar', 'métayer' => 'podilnik|podilnic',
        'bûcheron' => 'drevorubec|drevorubc|drvostep', 'charbonnier' => 'uhlir', 'serrurier' => 'zamecnik|zamecnic', 'horloger' => 'hodinar', 'orfèvre' => 'zlatnik|zlatnic|stribrnik|stribrnic', 'peintre' => 'malir', 'potier' => 'hrncir',
        'tanneur' => 'kozeluh|kozeluz|jirchar', 'cordier' => 'provaznik|provaznic', 'bourrelier' => 'sedlar|remenar', 'tuilier' => 'cihlar|taskar', 'carrier' => 'lamac kamene|lamaci kamene|kamenik|kamenic', 'verrier' => 'sklar|sklenar',
        'garde' => 'hajn|strazc|hlidac', 'facteur' => 'listonos|postak|postac|postack', 'douanier' => 'celnik|celnic', 'maire' => 'starosta|starosty|starostu|starostov|starostou|purkmistr|rychtar', 'chapelier' => 'kloboucnik|kloboucnic',
        'drapier' => 'soukenik|soukenic', 'mercier' => 'galanternik|galanternic', 'teinturier' => 'barvir', 'blanchisseuse' => 'pradlen', 'lingère' => 'belic', 'repasseuse' => 'zehlir', 'cuisinier' => 'kuchar', 'jardinier' => 'zahradnik|zahradnic',
        'vacher' => 'kravak|kravac|skotak|skotac|pasak krav|pasaci krav|pasacka krav|pasacky krav', 'charretier' => 'vozk|vozce|vozek|forman|povoznik|povoznic', 'voiturier' => 'koci|kociho|kocim|kocich|drozkar', 'batelier' => 'lodnik|lodnic|prevoznik|prevoznic|vorar', 'matelot' => 'plavcik|plavcic|matros',
        'capitaine' => 'kapitan',
    ],
    'occ_end' => '(?:ovi|ove|kami|kach|kam|emi|ami|ach|am|ich|im|ech|ych|ymi|ym|eho|emu|em|um|ka|ky|ku|kou|ek|ce|ou|a|e|i|y|u)?', 'occ_plural' => '/(?:i|y|ove|ich|im|ech|um|ych|emi|ami|ach|am|ek)$/',
    'numbers' => $numbers, 'ordinals' => $ordinals,
    'months' => 'leden|ledna|lednu|lednem unor|unora|unoru|unorem brezen|brezna|breznu|breznem duben|dubna|dubnu|dubnem kveten|kvetna|kvetnu|kvetnem cerven|cervna|cervnu|cervnem'
        . ' cervenec|cervence|cervenci|cervencem srpen|srpna|srpnu|srpnem zari|zarim rijen|rijna|rijnu|rijnem listopad|listopadu|listopadem prosinec|prosince|prosinci|prosincem',
    'month_names' => 'ledna února března dubna května června července srpna září října listopadu prosince',
    'month_alone' => 'leden únor březen duben květen červen červenec srpen září říjen listopad prosinec',
    'month_in' => 'v lednu|v únoru|v březnu|v dubnu|v květnu|v červnu|v červenci|v srpnu|v září|v říjnu|v listopadu|v prosinci',
    'date' => '{d}. {m} {y}', 'century_label' => '{n}. století', 'century_ord' => '{n}.',
    'age' => ['pre' => [
        '(?:ve veku )?(?:do|pod|mene nez|mladsi nez|drive nez ve?|driv nez ve?|pred dovrsenim|pred dosazenim|pred(?= \d{1,3} rokem))' => 'avant',
        '(?:ve veku )?(?:nad|pres|vice nez|vic nez|starsi nez|po dovrseni|po dosazeni|po(?= \d{1,3} roce))' => 'après',
        've?|ve veku|ve stari|jako' => 'à'], 'word' => '(?:let|letech|lety|roku|roce|rokem|rocich)', 'of' => ''],
    'name_ends' => ['ovych', 'ovym', 'ovi', 'ova', 'ovy', 'ovo', 'em', 'ho', 'mu', 'ou', 'um', 'a', 'e', 'u', 'y', 'i', 'm'],
    // le radical change : « Lillu » → lille, « Lucii » → lucie, « Karla » → karel, « Veselého » → vesely, « Durandové » → durandova ou durand ;
    // les lieux : « v Praze » → praha, « v Lipce » → lipka, « v Brně » → brno, « v Pardubicích », « z Pardubic » → pardubice, « ve Varech » → vary
    'name_forms' => static function (string $f): array {
        $o = [];
        if (preg_match('/^(.{3,})ov(?:e|ou)$/', $f, $m)) { array_push($o, $m[1] . 'ova', $m[1]); }
        if (preg_match('/^(.{2,})([zcs])e$/', $f, $m)) { $o[] = $m[1] . ['z' => 'ha', 'c' => 'ka', 's' => 'cha'][$m[2]]; }
        if (preg_match('/.{3}(?:ic|an|in|ov)$/', $f)) { array_push($o, $f . 'e', $f . 'y'); }
        foreach (['ovych', 'ovym', 'ovou', 'ova', 'ove', 'ovi', 'eho', 'emu', 'ych', 'ich', 'ech', 'ach', 'em', 'ym', 'ou', 'um', 'ii', 'a', 'e', 'u', 'y', 'i'] as $e) {
            if (strlen($f) <= strlen($e) + 1 || !str_ends_with($f, $e)) { continue; }
            $s = substr($f, 0, -strlen($e));
            array_push($o, $s . 'e', $s . 'a', $s . 'y', $s . 'ie', $s . 'o');
            if (preg_match('/^(.+[^aeiouy])([^aeiouy])$/', $s, $m)) { $o[] = $m[1] . 'e' . $m[2]; }
        }
        return $o;
    },
    'prepare' => static function (string $q, callable $isName) use ($numbers, $ordinals, $fold, $kin): string {
        $num = static fn(string $w): ?int => $numbers[$fold($w)] ?? null;
        // « dvacet pět let » → 25 ; « ve dvaceti letech » → 20
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(\p{L}{5,10}cet(?:i)?|\p{L}{3,7}(?:des[aá]t)i?)\s+(\p{L}{2,8})(?![\p{L}\p{N}])/iu', static fn($m) => ($a = $num($m[1])) !== null && ($b = $num($m[2])) !== null && $a >= 20 && $b < 10 ? (string) ($a + $b) : $m[0], $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(\p{L}{2,20})(?=\s+(?:let|letech|lety|rok[uyů]?|rokem|roce)(?![\p{L}]))/iu', static fn($m) => ($a = $num($m[1])) !== null ? (string) $a : $m[0], $q);
        // les dizaines ordinales : « v padesátých letech », « před dvacátým rokem »
        $tenth = static function (string $w) use ($fold): ?int { foreach (['desat' => 10, 'dvacat' => 20, 'tricat' => 30, 'ctyricat' => 40, 'padesat' => 50, 'sedesat' => 60, 'sedmdesat' => 70, 'osmdesat' => 80, 'devadesat' => 90] as $s => $n) { if (preg_match('/^' . $s . '(?:ych|ym|ymi|a|e|em|eho|y)$/', $fold($w))) { return $n; } } return null; };
        // décennies : « v 50. letech 19. století », « 50. léta 19. století » → « letech 1850 » ; sans siècle : le 20e
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(?:(\d)0\.|(\p{L}{4,12}))\s+(?:letech|l[eé]ta|let)(?:\s+(?:(\d{1,2})\.?|(\p{L}{3,14}))\s+(?:stolet[ií]|stol\.?))?(?![\p{L}\p{N}])/iu', static function ($m) use ($tenth, $ordinals, $fold) {
            $d = ($m[1] ?? '') !== '' ? 10 * (int) $m[1] : $tenth($m[2] ?? '');
            if ($d === null) { return $m[0]; }
            $c = 20; $w = $fold($m[4] ?? '');
            if (($m[3] ?? '') !== '') { $c = (int) $m[3]; } elseif ($w !== '') { $c = ['minuleho' => 20, 'tohoto' => 21, 'xix' => 19, 'xviii' => 18, 'xvii' => 17, 'xvi' => 16, 'xx' => 20][$w] ?? $ordinals[$w] ?? 0; }
            return $c >= 11 && $c <= 21 ? 'letech ' . (($c - 1) * 100 + $d) : $m[0];
        }, $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(\p{L}{5,14})(?=\s+(?:rokem|roce|rokem|roku)(?![\p{L}])(?!\s+\d{4}))/iu', static fn($m) => ($a = $tenth($m[1])) !== null ? (string) $a : $m[0], $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}])(dvac[ií]|t[rř]ic[ií]|[cč]ty[rř]ic[ií]|padesá|šedesá|sedmdesá|osmdesá|devadesá)t(k(?:ou|u|y)|ce)(?![\p{L}])/iu', static fn($m) => ($num($m[1] . 't') ?? $num((string) preg_replace('/[ií]$/u', 'et', $m[1])) ?? 0) . ($m[2] === 'ce' ? ' roce' : ' rokem'), $q); // « po třicítce », « před padesátkou »
        $q = (string) preg_replace('/(?<!\d)(\d{1,2})\.\s+(\d{1,2})\.\s+(\d{3,4})(?!\d)/u', '$1.$2.$3', $q); // « 7. 5. 1950 »
        $q = (string) preg_replace('/(?<!\d)(\d{1,3})\.(?=\s+(?:a\s+\d{1,3}\.?\s+)?(?:rokem|roce|rok|roku)(?![\p{L}])(?!\s+\d{4}))/iu', '$1', $q); // « před 20. rokem »
        $q = (string) preg_replace('/(?<![\p{L}])od\s+(\d{1,3})\s+do\s+(\d{1,3})\s+let(?![\p{L}])/iu', 'mezi $1 a $2 lety', $q);
        $q = (string) preg_replace('/(\p{L}{4,10})\s+roku\s+(?=\d{3,4}(?!\d))/iu', '$1 ', (string) preg_replace('/(?<![\p{L}])(do|od|z|kolem|okolo|v[eě]?|p[rř]ed|po|a)\s+roku\s+(?=\d)/iu', '$1 r. ', $q)); // « v květnu roku 1950 »
        // « průměrný věk žen při sňatku » → « průměrný věk při sňatku žen »
        $q = (string) preg_replace('/(?<![\p{L}])(v[eě]k(?:u|em)?)\s+((?:\p{Ll}+\s+)?(?:[zž]en|mu[zž][uů]|p[rř]edk[uů]|osob|lid[ií]|dosp[eě]l[yý]ch))\s+((?:p[rř]i|v\s+dob[eě])\s+(?:prvn[ií]\p{L}*\s+)?\p{Ll}+)/iu', '$1 $3 $2', $q);
        // « dědeček Sophie Durand z otcovy strany » → « dědeček z otcovy strany od Sophie Durand »
        $q = (string) preg_replace_callback('/(?<![\p{L}])(\p{L}\p{Ll}+)((?:\s+\p{Lu}[\p{L}\'’-]*){1,5})\s+(z\s+(?:otcovy|matčiny|matciny|tátovy|tatovy|maminčiny|mamincin[y]|máminy|maminy)\s+strany|ze\s+strany\s+(?:otce|matky|táty|mámy)|po\s+(?:otci|matce))(?![\p{L}])/u',
            static fn($m) => !$isName($m[1]) && preg_match('/^' . $kin . '/', $fold($m[1])) ? $m[1] . ' ' . $m[3] . ' od' . $m[2] : $m[0], $q);
        // « žil déle než 70 let » → « zemřel ve věku více než 70 let »
        $q = (string) preg_replace('/(?<![\p{L}])[zž]il[aiyo]?\s+(?:(?:d[eé]le|v[ií]ce?)\s+ne[zž]|p[rř]es|nad|alespo[nň]|aspo[nň]|nejm[eé]n[eě])\s+(?=(?:\d{1,3}|\p{L}{3,14}(?:\s+\p{L}{3,8})?)\s+(?:let|rok[uů])(?![\p{L}]))/iu', 'zemřel ve věku více než ', $q);
        $q = (string) preg_replace('/(?<![\p{L}])[zž]il[aiyo]?\s+(?:m[eé]n[eě]|m[ií][nň]|krat[sš][ií]\s+dobu)\s+ne[zž]\s+(?=(?:\d{1,3}|\p{L}{3,14}(?:\s+\p{L}{3,8})?)\s+(?:let|rok[uů])(?![\p{L}]))/iu', 'zemřel ve věku méně než ', $q);
        // l'accent fait foi : « mámě » (datif) et « máme » (nous avons), « kmotrů » (des parrains) et « kmotru » (la marraine)
        $q = (string) preg_replace(['/(?<![\p{L}])m[aá]mě(?![\p{L}])/iu', '/(?<![\p{L}])kmotrů(?![\p{L}])/iu'], ['matce', 'kmotrove'], $q);
        // un nom de pays qui fait partie d'une tournure
        $q = (string) preg_replace('/(?<![\p{L}])za\s+Franci[ií](?![\p{L}])/iu', 'za vlast', $q);
        $q = (string) preg_replace('/(?<![\p{L}])v[aá]l(k[aouy]+|ce)\s+v(?:e)?\s+Al[zž][ií]r\p{L}*/iu', 'alžírské války', $q);
        $q = (string) preg_replace_callback('/(?<![\p{L}])přadlen\p{L}*/iu', static fn($m) => preg_match('/(?:a|u|ou|ě)$/u', $m[0]) ? 'fileuse' : 'fileuses', $q); // přadlena (fileuse) et pradlena (blanchisseuse) s'écrivent pareil sans accents
        // « Měl Jean Dupont děti? » : une question à laquelle on répond oui ou non
        $q = (string) preg_replace('/^\s*(?:má|měl|měla|mají|měli|ma|mel|mela|meli)\s+(?=\p{Lu})(?=[^?]*\?)/iu', 'a-t-il ', $q);
        // « Jeana-Baptista » : deux mots, chacun retrouve sa forme de base
        $q = (string) preg_replace_callback('/(?<![\p{L}-])\p{Lu}\p{L}+(?:-\p{Lu}\p{L}+)+(?![\p{L}-])/u', static function ($m) use ($isName) {
            $p = explode('-', $m[0]); $decl = false;
            foreach ($p as $x) { if (!$isName($x)) { return $m[0]; } $s = (string) preg_replace('/(?:ovi|em|a|e|y|u|i)$/u', '', $x); if ($s !== $x && ($isName($s) || (!str_ends_with($x, 'e') && $isName($s . 'e')))) { $decl = true; } }
            return $decl ? implode(' ', $p) : $m[0];
        }, $q);
        // adjectif possessif : « Petrusovy děti » → « děti Petrus », « Sophiin muž » → « muž Sophie »
        $q = (string) preg_replace_callback('/(?<![\p{L}-])(\p{Lu}\p{L}{1,24}?)(ův|ov(?:a|o|i|y|ě|u|ou|ých|ým|ými|ém)|in(?:a|o|i|y|ě|u|ou|ých|ým|ými|ém)?)\s+((?:\p{Ll}+\s+)?)(\p{Ll}+)(?![\p{L}])/u', static function ($m) use ($isName, $fold, $kin, $q) {
            $all = $m[0][0]; [$stem, $adj, $noun] = [$m[1][0], $m[3][0], $m[4][0]];
            if (preg_match('/\p{Lu}[\p{L}\'-]*\s+$/u', substr($q, 0, $m[0][1]))) { return $all; } // « Sophie Durandova » : un nom de famille
            $tail = '';
            if ($adj !== '' && preg_match('/^' . $kin . '/', $fold(trim($adj)))) { $tail = ' ' . $noun; $noun = trim($adj); $adj = ''; }
            if (!preg_match('/^' . $kin . '/', $fold($noun))) { return $all; }
            foreach (['', 'e', 'a', 'ie'] as $x) { if ($isName($stem . $x)) { return $adj . $noun . ' ' . $stem . $x . $tail; } }
            return $all;
        }, $q, -1, $_n, PREG_OFFSET_CAPTURE);
        // « žena Jeana Duranda », « žena mého bratra » : l'épouse ; « muž Sophie Durandové » : le mari
        $poss = '(?=\s+(?:mého|mojeho|mé|mojí|mých|mojich|našeho|naší|našich|meho|moji|mych|naseho|nasi|nasich)\s+\p{Ll})';
        $q = (string) preg_replace_callback('/(?<![\p{L}])([zž]en(?:a|u|ou|y|[eě])|mu[zž](?:e|em)?)(' . $poss . '|(?=\s+\p{Lu}))((?:\s+\p{Lu}[\p{L}\'-]*)*)/iu', static function ($m) use ($isName, $fold) {
            $f = $fold($m[1]); $names = preg_split('/\s+/u', trim($m[3] ?? ''), -1, PREG_SPLIT_NO_EMPTY);
            if ($names && !$isName($names[0])) { return $m[0]; }
            if ($names && $f === 'zeny' && (count($names) < 2 || !preg_match('/(?:a|e|é|y|i|ho)$/u', (string) end($names)))) { return $m[0]; } // « ženy Durand » : les femmes de ce nom
            $to = ['zena' => 'manželka', 'zenu' => 'manželku', 'zenou' => 'manželkou', 'zene' => 'manželce', 'zeny' => 'manželky', 'muz' => 'manžel', 'muze' => 'manžela', 'muzem' => 'manželem'][$f] ?? $m[1];
            return $to . ($m[3] ?? '');
        }, $q);
        // « děti mé sestry » : deux liens qui se suivent → « děti od mé sestry »
        $q = (string) preg_replace_callback('/(?<![\p{L}])(\p{L}+)(?=\s+(?:mého|mojeho|mé|mojí|mých|mojich|našeho|naší|našich|meho|moji|mych|naseho|nasi|nasich)\s+\p{Ll})/iu', static fn($m) => preg_match('/^(?:' . $kin . ')/', $fold($m[1])) ? $m[1] . ' od' : $m[0], $q);
        // une famille : « Durandovi narození… », « u Durandových », « Dupontové sezdaní… » → « les Durandovi »
        $q = (string) preg_replace_callback('/(?<![\p{L}-])((?:u\s+)?)(\p{Lu}\p{L}*(ovi|ovy|ových|ovým|ovými|ové|ů))(?![\p{L}-])/u', static function ($m) use ($isName, $fold, $q) {
            $all = $m[0][0]; $w = $m[2][0]; $end = $m[3][0]; $before = substr($q, 0, $m[0][1]); $after = substr($q, $m[0][1] + strlen($all));
            if (preg_match('/\p{Lu}[\p{L}\'-]*\s+$/u', $before) || !$isName($w)) { return $all; }
            if ($end === 'ovi' && preg_match('/(?<![\p{L}])(?:bylo|by|je|bude|ke?|kv[uů]li|d[ií]ky|proti|v[uů][cč]i|o|po|p[rř]i|mi)\s*$/iu', $before)) { return $all; } // datif : « Kolik let bylo Durandovi »
            if ($end === 'ové' && !(trim($before) === '' && preg_match('/^,?\s+(?:kte[rř][ií]|\p{Ll}+[ií]|v|ve|z|ze)(?![\p{L}])/u', $after))) { return $all; }
            return ($m[1][0] !== '' ? 'chez ' : '') . 'les ' . $w;
        }, $q, -1, $_n, PREG_OFFSET_CAPTURE);
        // un métier au féminin (« pekařky v Lille ») : des femmes
        $q = (string) preg_replace_callback('/(?<![\p{L}])(\p{L}+(?:[aáeií]řk|elk|n[ií]c|yřk)(?:a|y|u|ou|e))(?![\p{L}])/iu', static fn($m) => preg_match(qi_occ_regex('cs'), $fold($m[1])) && preg_match('/(?:rk|elk|nic)(?:a|y|u|ou|e)$/', $fold($m[1])) && !preg_match('/nici$/', $fold($m[1])) ? 'ženy ' . $m[1] : $m[0], $q);
        // « otec Jeana Duranda » : le génitif, « de » en français (« quand est mort le père de Jean Durand ») → « otec od Jeana Duranda »
        $q = (string) preg_replace_callback('/(?<![\p{L}])(\p{L}\p{Ll}+)(?=\s+(\p{Lu}[\p{L}\'-]*))/u', static fn($m) => $isName($m[2]) && !$isName($m[1]) && !preg_match('/^(?:zen|muz|rodin)/', $fold($m[1])) && preg_match('/^' . $kin . '/', $fold($m[1])) ? $m[1] . ' od' : $m[0], $q);
        return $q;
    },
    'exonyms' => [
        'Bretagne' => 'bretan bretane bretani', 'Normandie' => 'normandie normandii', 'Bourgogne' => 'burgundsko burgundska burgundsku burgundskem', 'Picardie' => 'pikardii pikardie', 'Flandre' => 'flandry flander flandrach flandrech flandram flandrami', 'Alsace' => 'alsasko alsaska alsasku alsaskem',
        'Lorraine' => 'lotrinsko lotrinska lotrinsku lotrinskem', 'Savoie' => 'savojsko savojska savojsku savojskem', 'Corse' => 'korsiky korsice korsiku korsika korsikou', 'Provence' => 'provence provenci', 'Auvergne' => 'auvergni auvergne', 'Gascogne' => 'gaskonsko gaskonska gaskonsku gaskonskem',
        'Aquitaine' => 'akvitanie akvitanii', 'Champagne' => 'champagni champagne', 'Lille' => 'lillu', 'Paris' => 'pariz parize parizi', 'Lyon' => 'lyonu lyonem', 'Marseille' => 'marseilli', 'Strasbourg' => 'strasburk strasburku strasburkem', 'Dunkerque' => 'dunkerk dunkerku dunkerkem', 'Reims' => 'remes remese remesi', 'Metz' => 'mety metach',
        'Bruxelles' => 'brusel bruselu bruselem', 'Belgique' => 'belgii belgie', 'Allemagne' => 'nemecko nemecka nemecku', 'Espagne' => 'spanelsko spanelska spanelsku spanelskem', 'Italie' => 'italii italie', 'Suisse' => 'svycarsko svycarska svycarsku svycarskem', 'Angleterre' => 'anglie anglii',
        'Pologne' => 'polsko polska polsku polskem', 'Algérie' => 'alzirsko alzirska alzirsku alzirskem', 'France' => 'francie francii', 'Pays-Bas' => 'nizozemsko nizozemska nizozemsku nizozemi holandsko holandska holandsku nizozemskem holandskem',
        'Luxembourg' => 'lucembursko lucemburska lucembursku lucemburk lucemburku lucemburskem lucemburkem', 'Autriche' => 'rakousko rakouska rakousku rakouskem', 'Portugal' => 'portugalsko portugalska portugalsku portugalskem', 'Hongrie' => 'madarsko madarska madarsku uhry uher uhrach madarskem uhram uhrami',
        'République tchèque' => 'cesko cesku ceskem ceska', 'Bohême' => 'cechy cechach cech cecham cechami', 'Moravie' => 'morava moravy morave moravu moravou', 'Slovaquie' => 'slovensko slovenska slovensku slovenskem', 'Slovénie' => 'slovinsko slovinska slovinsku slovinskem', 'Canada' => 'kanada kanady kanade kanadu kanadou',
        'Londres' => 'londyn londyna londyne londynu londynem', 'Genève' => 'zeneva zenevy zeneve zenevu zenevou', 'Vienne' => 'viden vidne vidni', 'Prague' => 'praha prahy praze prahu prahou',
        'Anvers' => 'antverpy antverp antverpach antverpam antverpami', 'Gand' => 'gent gentu gentem', 'Liège' => 'lutych lutychu lutychem', 'Rome' => 'rim rima rime rimu rimem', 'Venise' => 'benatky benatek benatkach benatkam benatkami', 'Milan' => 'milan milana milane milanu milanem', 'Turin' => 'turin turina turine turinu turinem',
        'Naples' => 'neapol neapole neapoli', 'Bâle' => 'basilej basileje basileji', 'Zurich' => 'curych curychu curychem', 'Berlin' => 'berlin berlina berline berlinu berlinem', 'Munich' => 'mnichov mnichova mnichove mnichovu mnichovem', 'Dresde' => 'drazdany drazdan drazdanech drazdanum drazdanami',
        'Leipzig' => 'lipsko lipska lipsku lipskem', 'Varsovie' => 'varsava varsavy varsave varsavu varsavou', 'Cracovie' => 'krakov krakova krakove krakovu krakovem', 'Moscou' => 'moskva moskvy moskve moskvu moskvou', 'Budapest' => 'budapest budapesti budapeste', 'Ljubljana' => 'lublan lublane lublani',
        'Royaume-Uni' => 'britanie britanii', 'Irlande' => 'irsko irska irsku irskem', 'Écosse' => 'skotsko skotska skotsku skotskem', 'Danemark' => 'dansko danska dansku danskem', 'Suède' => 'svedsko svedska svedsku svedskem', 'Norvège' => 'norsko norska norsku norskem', 'Finlande' => 'finsko finska finsku finskem',
        'Russie' => 'rusko ruska rusku ruskem', 'Ukraine' => 'ukrajina ukrajiny ukrajine ukrajinu ukrajinou', 'Roumanie' => 'rumunsko rumunska rumunsku rumunskem', 'Bulgarie' => 'bulharsko bulharska bulharsku bulharskem', 'Grèce' => 'recko recka recku', 'Turquie' => 'turecko turecka turecku',
        'Croatie' => 'chorvatsko chorvatska chorvatsku chorvatskem', 'Serbie' => 'srbsko srbska srbsku srbskem', 'Prusse' => 'prusko pruska prusku pruskem', 'Bavière' => 'bavorsko bavorska bavorsku bavorskem', 'Saxe' => 'sasko saska sasku saskem', 'Silésie' => 'slezsko slezska slezsku slezskem',
        'Sicile' => 'sicilie sicilii', 'Sardaigne' => 'sardinie sardinii', 'Maroc' => 'maroko maroka maroku marokem', 'Tunisie' => 'tunisko tuniska tunisku tuniskem', 'États-Unis' => 'usa', 'Amérique' => 'amerika ameriky americe ameriku amerikou',
    ],
    ];
})();
