<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🌐 « Poser une question » en hongrois (contrat : LISEZMOI.md à côté).
 *
 * Ce que la langue a de particulier :
 *  - pas de prépositions : des fins collées au mot, avec ou sans trait d'union (« Lille-ben », « Mazaudnak », « 1850-ben »), et des mots
 *    placés après (« 1850 előtt », « 1850 és 1860 között ») ;
 *  - le possesseur vient avant et c'est la chose possédée qui porte la marque : « Petrus Mazaud gyermekei » (les enfants de Petrus Mazaud),
 *    « nagyszüleim » (mes grands-parents) ;
 *  - « -ék » : la famille (« Durandék ») ; pas de pluriel après un nombre ; l'année avant le mois et le jour ; le nom avant le prénom ;
 *  - « az 1800-as évek » : le XIXe siècle ; « az 1850-es évek » : une décennie ;
 *  - des mots courants s'écrivent, sans accents, comme ceux d'autres langues (« ős » : os, « nő » : no, « hat », « hét », « mit ») : ils sont lus
 *    dans `rules` ou `prepare`, jamais dans `words`, et ne changent donc pas la langue reconnue (« és » et « él » : voir les mots repères) ;
 *  - « a » est l'article, et une question qui commence par « a » donne un point au portugais (« a mãe… ») : `detect` le rend au hongrois
 *    quand le mot suivant n'a rien de portugais (« a katonák », « a dédapáim »).
 *
 * `prepare` défait tout cela : chaque mot retrouve sa forme de base, précédée d'un mot repère inventé qui dit sa fin (zzin : dans, zzde : de,
 * zzavec : avec, zzles : la famille…), et « X gyermekei » devient « gyermekei zzde X ». `words` traduit ces repères.
 */
return (static function (): array {
    // ── la parenté : français => [le mot seul, « à lui, à elle » (il suit un nom), « à moi, à nous »]
    $kin = [
        'enfants' => ['gyermek gyermekek gyerek gyerekek', 'gyermeke gyermekei gyermekuk gyermekeik gyereke gyerekei gyerekuk gyerekeik', 'gyermekem gyermekeim gyermekunk gyermekeink gyerekem gyerekeim gyerekunk gyerekeink'],
        'fils' => ['fiu fiuk fiugyermek fiugyermekek', 'fia fiai fiuk fiaik fiugyermeke fiugyermekei', 'fiam fiaim fiunk fiaink'],
        'filles' => ['lany lanyok leany leanyok lanygyermek lanygyermekek', 'lanya lanyai lanyuk lanyaik leanya leanyai lanygyermeke lanygyermekei', 'lanyom lanyaim lanyunk lanyaink leanyom leanyaim'],
        'petits-enfants' => ['unoka unokak', 'unokaja unokai unokajuk unokaik', 'unokam unokaim unokank unokaink'],
        'petits-fils' => ['fiuunoka fiuunokak', 'fiuunokaja fiuunokai', 'fiuunokam fiuunokaim'],
        'petites-filles' => ['lanyunoka lanyunokak leanyunoka leanyunokak', 'lanyunokaja lanyunokai leanyunokaja leanyunokai', 'lanyunokam lanyunokaim leanyunokam leanyunokaim'],
        'arrière-petits-enfants' => ['dedunoka dedunokak', 'dedunokaja dedunokai dedunokaik', 'dedunokam dedunokaim dedunokaink'],
        'parents' => ['szulo szulok', 'szuloje szulei szuleik', 'szulom szuleim szuleink'],
        'pères' => ['apa apak edesapa edesapak', 'apja apjuk edesapja edesapjuk', 'apam apank apukam edesapam edesapank'],
        'mères' => ['anya anyak edesanya edesanyak', 'anyja anyjuk edesanyja edesanyjuk', 'anyam anyank anyukam edesanyam edesanyank'],
        'grands-parents' => ['nagyszulo nagyszulok', 'nagyszuloje nagyszulei nagyszuleik', 'nagyszulom nagyszuleim nagyszuleink'],
        'grands-pères' => ['nagyapa nagyapak nagypapa nagypapak', 'nagyapja nagyapjai nagyapai nagyapjuk nagypapaja', 'nagyapam nagyapaim nagyapank nagyapaink nagypapam'],
        'grands-mères' => ['nagyanya nagyanyak nagymama nagymamak', 'nagyanyja nagyanyjai nagyanyai nagyanyjuk nagymamaja', 'nagyanyam nagyanyaim nagyanyank nagyanyaink nagymamam'],
        'arrière-grands-parents' => ['dedszulo dedszulok', 'dedszuloje dedszulei dedszuleik', 'dedszulom dedszuleim dedszuleink'],
        'arrière-grands-pères' => ['dedapa dedapak dednagyapa dednagyapak', 'dedapja dedapjai dedapai dednagyapja dednagyapai', 'dedapam dedapaim dedapank dednagyapam dednagyapaim'],
        'arrière-grands-mères' => ['dedanya dedanyak dednagyanya dednagyanyak dedmama dedmamak', 'dedanyja dedanyjai dedanyai dednagyanyja dednagyanyai dedmamaja', 'dedanyam dedanyaim dedanyank dednagyanyam dednagyanyaim dedmamam'],
        'frères et sœurs' => ['testver testverek', 'testvere testverei testvereik', 'testverem testvereim testverunk testvereink'],
        'frères' => ['fiutestver fiutestverek fiver fiverek baty batyak', 'fiutestvere fiutestverei fivere fiverei batyja batyjai occse occsei', 'fiutestverem fiutestvereim fiverem fivereim batyam batyaim ocsem ocseim'],
        'sœurs' => ['lanytestver lanytestverek leanytestver leanytestverek nover noverek hugok', 'lanytestvere lanytestverei leanytestvere leanytestverei novere noverei huga hugai', 'lanytestverem lanytestvereim leanytestverem leanytestvereim noverem novereim hugom hugaim'],
        'demi-frères et demi-sœurs' => ['feltestver feltestverek', 'feltestvere feltestverei', 'feltestverem feltestvereim'],
        'conjoints' => ['hazastars hazastarsak elettars elettarsak ozvegy ozvegyek', 'hazastarsa hazastarsai elettarsa elettarsai ozvegye', 'hazastarsam hazastarsaim elettarsam'],
        'mari' => ['ferj ferjek', 'ferje ferjei', 'ferjem ferjeim'],
        'épouse' => ['feleseg felesegek', 'felesege felesegei neje', 'felesegem felesegeim nejem'],
        'oncles' => ['nagybacsi nagybacsik', 'nagybatyja nagybatyjai nagybacsija nagybacsijai', 'nagybatyam nagybatyaim nagybacsim nagybacsijaim'],
        'tantes' => ['nagyneni nagynenik', 'nagynenje nagynenjei', 'nagynenem nagyneneim nagynenim nagynenjeim'],
        'neveux' => ['unokaocs unokaocsok', 'unokaoccse unokaoccsei', 'unokaocsem unokaocseim'],
        'nièces' => ['unokahug unokahugok', 'unokahuga unokahugai', 'unokahugom unokahugaim'],
        'cousins' => ['unokatestver unokatestverek kuzin kuzinok unokabaty unokanover', 'unokatestvere unokatestverei kuzinja kuzinjai unokabatyja unokanovere', 'unokatestverem unokatestvereim unokatestvereink kuzinom kuzinjaim unokabatyam unokanoverem'],
        'cousins issus de germains' => ['masodunokatestver masodunokatestverek masod-unokatestver masod-unokatestverek', 'masodunokatestvere masodunokatestverei masod-unokatestvere masod-unokatestverei', 'masodunokatestverem masodunokatestvereim masod-unokatestverem masod-unokatestvereim'],
        "cousins issus d'issus de germains" => ['harmadunokatestver harmadunokatestverek harmad-unokatestver harmad-unokatestverek', 'harmadunokatestvere harmadunokatestverei harmad-unokatestvere harmad-unokatestverei', 'harmadunokatestverem harmadunokatestvereim harmad-unokatestverem harmad-unokatestvereim'],
        'beaux-pères' => ['aposok mostohaapa mostohaapak', 'aposa mostohaapja', 'aposom mostohaapam'],
        'belles-mères' => ['anyos anyosok mostohaanya mostohaanyak', 'anyosa mostohaanyja', 'anyosom mostohaanyam'],
        'beaux-frères' => ['sogor sogorok', 'sogora sogorai', 'sogorom sogoraim'],
        'belles-sœurs' => ['sogorno sogornok', 'sogornoje sogornoi', 'sogornom sogornoim'],
        'gendres' => ['vok', 'veje vejei', 'vejem vejeim'],
        'belles-filles' => ['meny menyek', 'menye menyei', 'menyem menyeim'],
        'parrains' => ['keresztapa keresztapak', 'keresztapja keresztapjai keresztapai', 'keresztapam keresztapaim'],
        'marraines' => ['keresztanya keresztanyak', 'keresztanyja keresztanyjai keresztanyai', 'keresztanyam keresztanyaim'],
        'parrains et marraines' => ['keresztszulo keresztszulok', 'keresztszuloje keresztszulei', 'keresztszulom keresztszuleim'],
        'filleuls' => ['keresztgyermek keresztgyermekek keresztgyerek keresztgyerekek keresztfiu keresztfiuk keresztlany keresztlanyok', 'keresztgyermeke keresztgyermekei keresztgyereke keresztgyerekei keresztfia keresztfiai keresztlanya keresztlanyai', 'keresztgyermekem keresztgyermekeim keresztgyerekem keresztgyerekeim keresztfiam keresztfiaim keresztlanyom keresztlanyaim'],
        'descendants' => ['leszarmazott leszarmazottak utod utodok ivadek ivadekok', 'leszarmazottja leszarmazottai utoda utodai ivadeka ivadekai', 'leszarmazottam leszarmazottaim utodom utodaim'],
        'ancêtres' => ['felmeno felmenok elod elodok osok', 'felmenoje felmenoi elode elodei ose osei', 'felmenom felmenoim felmenoink elodom elodeim osom oseim oseink'],
        'héritiers' => ['orokos orokosok', 'orokose orokosei', 'orokosom orokoseim'],
    ];
    $whose = ['os' => 0, 'apos' => 0]; // mot => 0 : seul, 1 : à lui, 2 : à moi (« ős », ancêtre, et « após », beau-père, s'écrivent comme deux mots portugais : lus à part)
    foreach ($kin as $forms) { foreach ([1, 2, 0] as $k) { foreach (explode(' ', $forms[$k]) as $f) { $whose[$f] ??= $k; } } }

    // ── les lieux : français => nom hongrois (leurs fins sont retirées par `prepare`)
    $places = [
        'France' => 'franciaorszag', 'Bretagne' => 'bretagne breton-felsziget', 'Normandie' => 'normandia', 'Bourgogne' => 'burgundia', 'Picardie' => 'pikardia', 'Flandre' => 'flandria', 'Alsace' => 'elzasz', 'Lorraine' => 'lotaringia',
        'Savoie' => 'savoja', 'Corse' => 'korzika', 'Provence' => 'provence', 'Auvergne' => 'auvergne', 'Gascogne' => 'gascogne', 'Champagne' => 'champagne',
        'Paris' => 'parizs', 'Lille' => 'lille', 'Lyon' => 'lyon', 'Marseille' => 'marseille', 'Strasbourg' => 'strasbourg strassburg', 'Dunkerque' => 'dunkerque', 'Nice' => 'nizza', 'Bruxelles' => 'brusszel', 'Anvers' => 'antwerpen',
        'Belgique' => 'belgium', 'Allemagne' => 'nemetorszag', 'Espagne' => 'spanyolorszag', 'Italie' => 'olaszorszag', 'Suisse' => 'svajc', 'Angleterre' => 'anglia', 'Pologne' => 'lengyelorszag', 'Algérie' => 'algeria',
        'Pays-Bas' => 'hollandia nemetalfold', 'Luxembourg' => 'luxemburg', 'Portugal' => 'portugalia', 'Hongrie' => 'magyarorszag', 'Autriche' => 'ausztria', 'Vienne' => 'becs', 'Slovaquie' => 'szlovakia', 'Roumanie' => 'romania',
        'Transylvanie' => 'erdely', 'Serbie' => 'szerbia', 'Croatie' => 'horvatorszag', 'Slovénie' => 'szlovenia', 'Ukraine' => 'ukrajna', 'Russie' => 'oroszorszag', 'République tchèque' => 'csehorszag', 'États-Unis' => 'amerika', 'Canada' => 'kanada',
        'Rome' => 'roma', 'Londres' => 'london', 'Varsovie' => 'varso', 'Prague' => 'praga',
    ];
    $abroad = array_flip(explode(' ', implode(' ', $places)));

    // ── les fins d'un nom propre => mot repère ('' : la fin n'apprend rien) ; les longues d'abord
    $ends = [];
    foreach (['ek', 'ok', 'ak', 'k'] as $pl) { foreach (['', 'nak', 'nek', 'at', 'et', 'ot', 't', 'rol', 'tol', 'bol', 'hoz', 'hez', 'nal', 'nel', 'kal', 'kel', 'ban', 'ben', 'ert'] as $e) { $ends[$pl . $e] = 'zzles'; } } // « Durandék », « Durandoknak »
    foreach (['zzde' => 'nak nek tol rol bol', 'zzin' => 'ban ben ba be on en n ott ett ra re nal nel', 'zzavec' => 'val vel hoz hez', '' => 'ert kent ig ot et at t'] as $mark => $list) { foreach (explode(' ', $list) as $e) { $ends[$e] = $mark; } }
    uksort($ends, static fn($a, $b) => strlen((string) $b) <=> strlen((string) $a) ?: strcmp((string) $a, (string) $b));
    // « avec » : la consonne finale se double (« Mazauddal », « Kováccsal ») → le mot de base, sinon ''
    $with = static fn(string $f): string => preg_match('/^(.+?)(ccs|ssz|zzs|ggy|tty|nny|lly|([bcdfghjklmnpqrstvwxz])\3)[ae]l$/', $f, $m) ? $m[1] . substr($m[2], 1) : '';

    // ── les nombres en lettres, de 2 à 100 (« hat » et « hét » dans `prepare` : ils existent aussi en allemand et en néerlandais)
    $numbers = ['ket' => 2, 'ketto' => 2, 'harom' => 3, 'negy' => 4, 'ot' => 5, 'nyolc' => 8, 'kilenc' => 9, 'tiz' => 10, 'husz' => 20, 'harminc' => 30, 'negyven' => 40, 'otven' => 50, 'hatvan' => 60, 'hetven' => 70, 'nyolcvan' => 80, 'kilencven' => 90, 'szaz' => 100];
    foreach (['tizen' => 10, 'huszon' => 20, 'harminc' => 30, 'negyven' => 40, 'otven' => 50, 'hatvan' => 60, 'hetven' => 70, 'nyolcvan' => 80, 'kilencven' => 90] as $tens => $n) {
        foreach (['egy', 'ketto', 'harom', 'negy', 'ot', 'hat', 'het', 'nyolc', 'kilenc'] as $k => $u) { $numbers[$tens . $u] = $n + $k + 1; $numbers[$tens . 'ket'] = $n + 2; }
    }

    // ── les époques, lues par `prepare` avant les noms (« a Nagy Háborút » : « Nagy » est aussi un nom de famille) : repère => [français, motif]
    $eras = [
        'zzgrandeguerre' => ['la grande guerre', 'nagy haboru|(?:az )?(?:elso|i\.?|1\.?) vilaghaboru'], 'zzsecondeguerre' => ['la seconde guerre mondiale', '(?:masodik|ii\.?|2\.?) vilaghaboru'],
        'zzguerrede' => ['la guerre de 1870', '(?:porosz[- ]francia|francia[- ]porosz|1870-(?:es|71-es)) haboru'], 'zzguerrealgerie' => ["la guerre d'algérie", 'algeriai haboru'],
        'zzrevolution' => ['la révolution française', '(?<!1848-as )(?<!1956-os )(?:(?:nagy )?francia |1789-es (?:francia )?)?forradal(?:om|mat|mak|mi)'], 'zzempire' => ['le premier empire', '(?:elso )?francia csaszarsag|elso csaszarsag|napoleoni (?:haboruk|haboru|kor|idok)'],
        'zzcommune' => ['la commune de paris', 'parizsi kommun'], 'zzgrippe' => ['la grippe espagnole', 'spanyolnatha|spanyol natha|spanyolinfluenza'], 'zzepoque' => ['la belle époque', 'belle epoque|boldog bekeidok'],
    ];
    $months = 'januar februar marcius aprilis majus junius julius augusztus szeptember oktober november december';

    // ── les métiers (clés de QI_OCC) ; « bába », « órás », « vámos » sont dans `rules` (mots d'autres langues)
    $occ = [
        'boulanger' => 'pek|sutomester', 'meunier' => 'molnar|molnarmester', 'tisserand' => 'takacs|takacsmester|szovo|szovomester', 'laboureur' => 'szantoveto|szanto-veto', 'cultivateur' => 'foldmuves|foldmuvelo|gazdalkodo|gazda|paraszt', 'journalier' => 'napszamos|foldmunkas',
        'forgeron' => 'kovacs|kovacsmester', 'menuisier' => 'asztalos|asztalosmester|mubutorasztalos', 'charpentier' => 'acs|acsmester', 'cordonnier' => 'cipesz|suszter|csizmadia', 'tailleur' => 'szabo|szabomester', 'notaire' => 'kozjegyzo', 'cure' => 'plebanos', 'pretre' => 'pap|lelkesz',
        'instituteur' => 'tanito|tanitono|iskolamester', 'marin' => 'tengeresz', 'pecheur' => 'halasz', 'mineur' => 'banyasz', 'soldat' => 'katona|kozkatona|kozlegeny', 'militaire' => 'katonatiszt|hivatasos katona|honved', 'gendarme' => 'csendor|zsandar',
        'couturière' => 'varrono', 'domestique' => 'cseled|hazicseled|szolga|beres', 'servante' => 'szolgalo|szolgalolany|cseledlany', 'vigneron' => 'szolomuves|szolosgazda|vinceller|borasz', 'berger' => 'juhasz|pasztor', 'marchand' => 'kereskedo|kalmar',
        'negociant' => 'nagykereskedo', 'aubergiste' => 'fogados|vendeglos', 'cabaretier' => 'kocsmaros|korcsmaros|csaplaros', 'boucher' => 'meszaros', 'charcutier' => 'hentes', 'charron' => 'bognar|kerekgyarto', 'maçon' => 'komuves|komuvesmester',
        'sabotier' => 'facipokeszito|fapapucskeszito', 'tonnelier' => 'kadar|kadarmester', 'fileuse' => 'fonono|fonoasszony', 'dentellière' => 'csipkevero|csipkeverono', 'brasseur' => 'sorfozo|serfozo', 'épicier' => 'fuszeres|szatocs', 'médecin' => 'orvos',
        'chirurgien' => 'sebesz|seborvos', 'sage-femme' => 'szuleszno|babaasszony', 'nourrice' => 'dajka|szoptatos dajka', 'cheminot' => 'vasutas', 'ouvrier' => 'munkas|gyari munkas|gyarimunkas', 'employé' => 'alkalmazott|tisztviselo|hivatalnok',
        'commerçant' => 'boltos|kiskereskedo', 'propriétaire' => 'tulajdonos|foldtulajdonos|foldbirtokos|birtokos', 'rentier' => 'jaradekos', 'fermier' => 'berlo|foldberlo', 'métayer' => 'reszesberlo|reszes berlo|felesberlo|feles berlo', 'bûcheron' => 'favago',
        'charbonnier' => 'szenegeto', 'serrurier' => 'lakatos|lakatosmester', 'horloger' => 'orasmester', 'orfèvre' => 'otvos|otvosmester|aranymuves|ezustmuves', 'peintre' => 'festo|festomuvesz|szobafesto', 'potier' => 'fazekas|fazekasmester|gerencser',
        'tanneur' => 'timar|timarmester|cserzovarga', 'cordier' => 'kotelvero|kotelgyarto', 'bourrelier' => 'szijgyarto|nyerges|nyergesmester', 'tuilier' => 'cserepegeto|cserepveto|teglaegeto|teglaveto', 'carrier' => 'kofejto|kobanyasz', 'verrier' => 'uveges|uvegfuvo|uvegmuves',
        'garde' => 'erdoor|erdokerulo|mezoor|vadoor|csosz', 'facteur' => 'postas|levelhordo|postakezbesito', 'douanier' => 'vamtiszt|vamor|vamhivatalnok', 'maire' => 'polgarmester|falubiro|kozsegi biro', 'chapelier' => 'kalapos|kalaposmester',
        'drapier' => 'posztokereskedo|posztos', 'mercier' => 'rofos|rovidarus|rovidaru-kereskedo', 'teinturier' => 'kelmefesto|kekfesto', 'blanchisseuse' => 'mosono|mosoasszony', 'lingère' => 'fehernemuvarrono|fehernemus', 'repasseuse' => 'vasalono',
        'cuisinier' => 'szakacs|szakacsno', 'jardinier' => 'kertesz', 'vacher' => 'tehenpasztor|csordas|gulyas', 'charretier' => 'fuvaros|szekeres', 'voiturier' => 'kocsis', 'batelier' => 'hajos|revesz', 'matelot' => 'matroz', 'capitaine' => 'kapitany|szazados',
    ];
    $occEnd = '(?:[oea]?k)?(?:nak|nek|kent|[oea]?t|[bcdfghjklmnpqrstvz]?[ae]l)?';
    $occRe = '/^(?:' . implode('|', array_map(static fn($x) => preg_quote($x, '/'), explode('|', implode('|', $occ)))) . ')' . $occEnd . '$/';

    // ── les mots seuls
    $words = [
        '' => 'a az azok azt ezek ez egy en ott itt meg lett lettek sajat nekem ismert neve nevu nevuek nev kozul kozt kozott korabol jelenleg osszesen tagja tagjai szarmazo szarmazok dolgozott dolgoztak agi agon ismerek tartalmaz hogy hivnak hivtak hivjak tudnal tudna adni adnal',
        'qui' => 'ki kik kit kiket kinek kiknek aki akik akit akiket akinek akiknek', 'quels' => 'melyik melyek mely milyen miket melyiket', 'quand' => 'mikor', 'où' => 'hol honnan hova', 'comment' => 'hogyan', 'pourquoi' => 'miert',
        'est' => 'van', 'sont' => 'vannak', 'était' => 'volt', 'étaient' => 'voltak', 'aurait' => 'lenne volna',
        'et' => 'valamint', 'ou' => 'vagy', 'pas' => 'nem nincs nincsenek', 'jamais' => 'soha sosem sohasem', 'aucun' => 'egyetlen', 'mais' => 'viszont', 'sauf' => 'kiveve', 'sans' => 'nelkul',
        'avant' => 'elott', 'après' => 'utan', 'vers' => 'korul', 'depuis' => 'ota', 'pendant' => 'alatt idejen soran zzpendant', 'pour' => 'szamara reszere',
        'entre' => 'zzentre', '⟨IN⟩' => 'zzin', 'de' => 'zzde', 'les' => 'zzles', 'avec' => 'zzavec egyutt', 'est-ce que' => 'zzestce', 'mon lien avec' => 'zzmonlien', 'lien entre' => 'zzlien', 'prénommés' => 'zzprenom', 'mort pour la France' => 'zzmpf',
        'moi' => 'velem hozzam tolem', 'tous' => 'osszes minden mindenki valamennyi',
        'femmes' => 'nok noket nonek noknek nokrol nokbol nokkel asszonyok asszony asszonyokrol holgyek holgyekrol', 'hommes' => 'ferfiak ferfi ferfiakat ferfiakrol', 'personnes' => 'szemelyek szemely szemelyt szemelyeket emberek ember embert embereket',
        'morts' => 'halottak halott', 'né' => 'szuletett szulettek szuletettek szuletik szulottek szuletesu szuletesuek', 'baptisé' => 'megkeresztelt megkereszteltek megkeresztelve kereszteltek keresztelt',
        'marié' => 'hazasodott hazasodtak meghazasodott meghazasodtak osszehazasodott osszehazasodtak megnosult megnosultak hazas hazasok hazasodottak nosult nosultak', 'mort' => 'meghalt meghaltak elhunyt elhunytak elhalalozott elhalaloztak elhalalozottak',
        'inhumé' => 'eltemetett eltemettek eltemetve eltemetettek temettek', 'vivaient' => 'elt eltek lakott laktak',
        'mariage' => 'hazassag hazassaga hazassagok eskuvo eskuvoje eskuvok hazassagkotes hazassagkotese hazassagkotesek', 'naissance' => 'szuletes szuletese szuletesek', 'décès' => 'halal halala halalozas halalozasok elhalalozas elhalalozasok halaleset halalesetek',
        'baptême' => 'keresztelo keresztelese keresztelesek keresztseg', 'inhumation' => 'temetes temetese temetesek', 'date' => 'datuma datumok idopont idopontja', 'année' => 'ev evben evek', 'âge' => 'eletkor eletkora eletkoruk', 'mois' => 'honap honapban honapok', 'jour' => 'nap napon napok napja',
        'siècle' => 'szazad szazadban', 'aujourd’hui' => 'manapsag', 'animaux' => 'allat allatok allatai allataim haziallat haziallatok haziallatai haziallataim', 'lien' => 'rokonsag rokona rokonai rokonsagi kapcsolat', 'famille' => 'csalad csaladok csaladja csaladban csaladtagok', 'couple' => 'hazaspar hazasparok parok',
        'métiers' => 'foglalkozas foglalkozasok foglalkozasa foglalkozast szakma szakmak mesterseg mestersegek', 'lieux' => 'hely helyek helyseg helysegek telepules telepulesek helyszinek', 'communes' => 'varosok varos falvak kozsegek', 'saisons' => 'evszak evszakok',
        'doublons' => 'duplikatumok duplikatum duplikalt ismetlodo', 'adultes' => 'felnott felnottek', 'premier' => 'elso', 'plus' => 'tobb', 'moins' => 'kevesebb', 'jeune' => 'fiatal fiatalok fiatalon', 'vieux' => 'idos idosek oreg', 'paternels' => 'apai', 'maternels' => 'anyai',
    ];
    foreach ($kin as $fr => [$alone, $his, $mine]) { $words[$fr] = "{$alone} {$his}"; $words["mes {$fr}"] = $mine; }
    $words = ['ma mère' => 'anyam anyank anyukam edesanyam edesanyank', 'mon père' => 'apam apank apukam edesapam edesapank', 'mon grand-père' => 'nagyapam nagyapank nagypapam', 'ma grand-mère' => 'nagyanyam nagyanyank nagymamam', 'ma femme' => 'felesegem nejem', 'mon mari' => 'ferjem'] + $words; // un seul : au singulier
    foreach ($eras as $mark => [$fr]) { $words[$fr] = $mark; }

    // ── les mots repères (ceux de `words` comptent déjà) : les mots des tournures de `rules` que seul le hongrois écrit ainsi ; « es » (és) et
    //    « el » (él, el) sont aussi des mots espagnols ou allemands : ils comptent alors pour les deux langues, qui restent à égalité
    $markers = 'ki kik kinek kiknek kit kiket melyik melyek mely milyen mikor hol hany hanyan hanyban hogyan hogy mennyi meddig merre volt voltak vannak az nem vagy mint es el oseim osok szuletett szulettek szuletettek szuletesu szuletesuek halt haltak meghalt meghaltak hunyt hunytak elhunytak'
        . ' hazasodott hazasodtak kotott kotottek nosultek eskudott eskudtek ment mentek lepett leptek kivel kihez vett ferjhez felesegul frigyre hazassagot hazassagra hazassagkotest hazassagkotesi hazassagi hazasodasi hazasparra hazasparban hazasparnal hazasparnak menyasszony volegeny'
        . ' elott elotti utan utani elottrol utanrol kozott kozotti korul ota eves evesek evesen evesnel evben evekben evekbol evekig evektol even evet szazadban szazad tajan kornyeken korulbelul nagyjabol kezdve koveto kovetoen megelozo megelozoen kora koraban korban felett folott fiatalabb fiatalabban idosebb idosebben idosen'
        . ' ugyanazon ugyanaz ugyanaznap ugyanakkor amikor szulettem szuletesnapom szuletesnapomon rokonsagban rokonsagi rokonom kapcsolatban kapcsolatom allok allnak vagyok vagyunk legtobb legtobbet legtobben legtobbszor legtovabb leghosszabb legrovidebb legfiatalabb legfiatalabban legfiatalabbkent'
        . ' legkesobb legkesobben legidosebb legidosebben legidosebbkent legnagyobb legnepesebb legregebbi legkorabbi legtavolabbi legosibb legmagasabb leggyakoribb leggyakoribbak leggyakrabban legelterjedtebb legnepszerubb atlagos atlagosan atlagban atlageletkor atlageletkora halalkor halalukkor halalakor halalaig halalt halalozasi elhalalozasi halalanak halalozasanak elhalalozasanak'
        . ' hazassagkoteskor hazassagkotesekor hazassagkotesukkor eskuvojen elettartam elettartama eletu korkulonbseg gyermekszam gyerekszam gyermekkel gyerekkel szuletesekor szuletesi szuletesenek szuletesnapja hazassaganak hazassagkotesenek eskuvojenek eskuvoje helye foglalkozasa foglalkozasat foglalkozott mivel honnan szarmazik szarmazott keresztnev keresztnevek keresztneve utonev utonevek csaladnev csaladnevek vezeteknev vezeteknevek ferfinevek'
        . ' elte eltek atelte ateltek megelte megeltek megerte haboru haborut haboruban haboruk vilaghaboru vilaghaborut vilaghaboruban forradalom forradalmat csaszarsag spanyolnatha spanyolnathat harcban fronton csataban harcolt harcoltak hosi elesett elesettek elestek aldozatai halottai napoleoni'
        . ' nelkul nelkuli nelkuliek nincsen ismeretlen ismeretlenek ismertek hianyzik hianyoznak hianyzo gyermektelen gyermektelenek gyerektelen gyerektelenek hajadon hajadonok notlen notlenek egyedulallo egyedulallok ujra ujrahazasodott ujrahazasodtak ketszer haromszor tobbszor masodszor eletben elok elnek lennenek'
        . ' legalabb legfeljebb pontosan kevesebb tobb tobbet honapban evszakban szuloktol iratok okmanyok okiratok dokumentumok anyakonyvek anyakonyvi kivonatok keressem keressek kereshetek kutassak meselj beszelj mondj mutasd mutass sorold tudsz tudunk paronkent hazasparonkent parra csaladonkent csaladra jut jutott'
        . ' legkesobb csaladtagok kozos datumhiba datumhibak csecsemokent csecsemokorban csecsemokorukban gyermekkent gyerekkent gyermekkorban gyerekkorban fiatalon legkorabban legregebben kivul ukszulok ukszulei ukszuleim ukapa ukapam ukapja ukanya ukanyam ukanyja uknagyszulei uknagyszuleim uknagyapam uknagyanyam forras forrasok akik akiknek hivnak hivtak hivjak masodik masodfoku elsofoku pekek acsok papok';
    $spoken = array_flip(explode(' ', $markers)); $spoken += array_flip(explode(' ', implode(' ', $words)));

    /* ═════ les tournures, des plus précises aux plus courtes (« a », « az », l'article, partout facultatif) ═════ */
    $rules = static function (string $Y, string $N, string $months) use ($kin): array {
        $who = '(?:(?:ki|kik|aki|akik) )?'; $hasNo = '(?:akiknek|akinek|kiknek|kinek) (?:nincs|nincsen|nincsenek|nem ismert|nem ismertek|ismeretlen|ismeretlenek|hianyzik) (?:a |az )?(?:ismert )?'; $in = '-(?:ban|ben)';
        $died = '(?:halt meg|haltak meg|meghalt|meghaltak|elhunyt|elhunytak|hunyt el|hunytak el|elesett|elestek|esett el|estek el|veszett oda|vesztek oda)'; $wed = '(?:hazasodott|hazasodtak|nosult|nosultak|eskudott|eskudtek|ment ferjhez|mentek ferjhez|kotott hazassagot|kotottek hazassagot)';
        $front = '(?:a )?(?:haboruban|harcban|fronton|harcteren|csataban|csatateren)'; $young = '(?:a )?legfiatalabb(?:an|on|kent| koraban| korban)?'; $late = '(?:a )?(?:legkesobb(?:en)?|legidosebb(?:en|on|kent| koraban| korban))';
        $child = '(?:gyermek|gyerek)'; $age = '(?:atlageletkor|atlagos eletkor|atlagos kor)(?:a|uk)?'; $forms = static fn(string $s): string => '(?:' . str_replace(' ', '|', $s) . ')';
        $R = [
            // les dates qui se contredisent : « ellentmondó dátumok », « Kik haltak meg a születésük előtt? »
            ['(?:ellentmondo|ellentmondasos|kovetkezetlen|lehetetlen|hibas|teves|rossz|valoszinutlen) (?:datum(?:ok|u|uak)?|eletkor(?:ok)?)|(?:datum(?:ok)?beli |datum)(?:ellentmondas|hiba|hibak)(?:ok)?|(?:hibak|ellentmondasok) a datumokban', 'dates incohérentes'],
            ["{$died} (?:a |az )?(?:sajat )?szuletes(?:e|uk) elott|(?:a |az )?(?:sajat )?szuletes(?:e|uk) elott {$who}{$died}", 'mort avant sa naissance'], ["{$wed} (?:meg |ossze )?(?:a |az )?(?:sajat )?szuletes(?:e|uk) elott|(?:a |az )?(?:sajat )?szuletes(?:e|uk) elott {$who}{$wed}", 'marié avant sa naissance'],
            // « Hol születtek a legtöbben? », « Melyik ősöm született a legkorábban? », avant « a legtöbben »
            ['(?:hol|(?:melyik|mely) (?:varosban|faluban|helyen|helysegben|telepulesen|kozsegben)) (?:szuletett|szulettek) (?:a )?legtobb(?:en| ember| szemely| gyermek| gyerek)?', 'les lieux de naissance les plus fréquents'], ['(?:hol|(?:melyik|mely) (?:varosban|faluban|helyen|helysegben|telepulesen|kozsegben)) (?:(?:halt|haltak) meg|(?:hunyt|hunytak) el) (?:a )?legtobb(?:en| ember| szemely)?', 'les lieux de décès les plus fréquents'],
            ['(?:melyik|mely|ki|kik) (?:volt |voltak )?(?:az )?(?:os|osom|oseim|felmeno|felmenom|felmenoim|elodom) (?:szuletett|szulettek|elt|eltek) (?:a )?(?:legkorabban|legregebben|legelobb|legeloszor|elsokent)', "quel est l'ancêtre le plus ancien"],
            ['mikor(?= (?:haltak|halt|hunytak|szulettek|szuletett|hazasodtak|kotottek|volt|voltak) (?:meg |el |ossze )?(?:a )?legtobb)', 'en quel mois'], // « Mikor haltak meg a legtöbben? »
            [$who . '(?:szuletett |szulettek )?(?:ugyanazon (?:a )?napon|ugyanaznap|egyazon napon|ugyanakkor)(?: szuletett| szulettek| szuletettek)?,? (?:mint|amikor|amelyiken|ahogy) en(?: szulettem| is)?', 'qui est né le même jour que moi'],
            [$who . '(?:szuletett |szulettek )?(?:velem (?:egy|azonos|ugyanazon a) napon|(?:egy|azonos) napon velem|(?:a |az en )?szuletesnapomon)(?: szuletett| szulettek| szuletettek)?|(?:kivel|kinek) van (?:velem )?(?:egy|azonos|ugyanazon a) napon (?:a )?szuletesnap(?:om|ja)', 'qui est né le même jour que moi'],
            [$who . '(?:szuletett |szulettek )?zzavec ((?:\x{E000}. ?)+)(?<= )(?:egy|azonos|ugyanazon a|ugyanazon) napon(?: szuletett| szulettek| szuletettek)?', 'qui est né le même jour que $1'],
            ['hany eves(?:ek)? (?:lenne|volna|lennenek)|milyen idos lenne|mennyi idos lenne', 'quel âge aurait'], ['mennyi ideig elt(?:ek)?|meddig elt(?:ek)?|hany evet elt(?:ek)?', 'combien de temps a vécu'],
            // les moyennes, avant « hány évesen » et « a házasságkötéskor »
            ["(?:{$age}|atlagosan hany eves(?:en|ek)?(?: voltak| volt)?) (?:a |az )?(?:elso {$child}(?:uk|e|ek)? szuletese(?:kor| idejen)|elso szuleskor)|atlagosan hany evesen (?:szuletett|lett) (?:meg )?(?:az )?elso {$child}(?:uk|e)?", 'âge moyen au premier enfant'],
            ["{$age} (?:a |az )?(?:elso )?(?:hazassagkoteskor|hazassagkotesukkor|hazassagkotes(?:uk)? idejen|eskuvokor|eskuvojukkor|hazasodaskor)|atlagos (?:hazasodasi|hazassagkotesi|hazassagi) (?:eletkor|kor)(?:a|uk)?|atlagosan hany evesen {$wed}(?: meg| ossze)?", 'âge moyen au mariage'],
            ["{$age} (?:a |az )?(?:halalkor|halalukkor|halalozaskor|elhalalozaskor|halal(?:uk)? idejen|halaluk pillanataban)|atlagos (?:el)?halalozasi (?:eletkor|kor)(?:a|uk)?|(?:atlagos |varhato )?elettartam(?:a|uk)?|atlagosan hany evesen {$died}", 'âge moyen au décès'],
            ["atlagos (?:gyermek|gyerek)szam(?:a)?|atlagosan (?:hany|mennyi) {$child}(?:e|uk|uk van|e van|uk volt|e volt)?(?: van| volt| szuletett| jut| jutott)?", "nombre moyen d'enfants"], ['median (?:eletkor|kor)|eletkor medianja', 'âge médian'], [$age, 'âge moyen'],
            // morts bébés, enfants, jeunes : des âges que le moteur connaît
            ['(?:csecsemo|ujszulott)(?:kent|korban|korukban|koraban)', 'avant 1 ans'], ['kis(?:gyermek|gyerek)(?:kent|korban|korukban|koraban)', 'avant 7 ans'], ['(?:gyermek|gyerek)(?:kent|korban|korukban|koraban)|kiskoru(?:kent|ak)?', 'avant 18 ans'],
            ["{$died} (?:nagyon )?fiatalon|(?:nagyon )?fiatalon {$died}", 'mort le plus jeune'], ["{$wed} (?:meg |ossze )?(?:nagyon )?fiatalon|(?:nagyon )?fiatalon (?:{$wed}|(?:meg|ossze)hazasod(?:ott|tak|ottak))", "s'est marié le plus jeune"],
            // « Ki volt a legfiatalabb, amikor meghalt? », avant « amikor meghalt »
            [$who . "(?:(?:volt|voltak) )?(?:a )?legfiatalabb(?:ak)?(?: (?:volt|voltak))?,? (?:amikor (?:meghalt|meghaltak|elhunyt|elhunytak)|(?:a )?halalakor)", 'qui est mort le plus jeune'], [$who . "(?:(?:volt|voltak) )?(?:a )?legidosebb(?:ek)?(?: (?:volt|voltak))?,? (?:amikor (?:meghalt|meghaltak|elhunyt|elhunytak)|(?:a )?halalakor)", 'qui a vécu le plus longtemps'],
            [$who . "(?:(?:volt|voltak) )?(?:a )?legfiatalabb(?:ak)?(?: (?:volt|voltak))?,? (?:amikor (?:megnosult|meghazasodott|meghazasodtak|megeskudott|ferjhez ment)|(?:a )?(?:hazassagkotesekor|eskuvojen))", "qui s'est marié le plus jeune"],
            [$who . "(?:(?:volt|voltak) )?(?:a )?legidosebb(?:ek)?(?: (?:volt|voltak))?,? (?:amikor (?:megnosult|meghazasodott|meghazasodtak|megeskudott|ferjhez ment)|(?:a )?(?:hazassagkotesekor|eskuvojen))", "qui s'est marié le plus tard"],
            ['(?:a |az )?(?:hazassagkotesekor|hazassagkoteskor|hazassagakor|eskuvojen|eskuvojekor|eskuvoje napjan|hazassaga (?:idejen|napjan)|hazassagkotese (?:idejen|napjan))|amikor (?:megnosult|meghazasodott|osszehazasodott|megeskudott|ferjhez ment|hazassagot kotott)', 'à son mariage'],
            ['(?:a )?(?:halalakor|halala (?:idejen|napjan|pillanataban)|elhunytakor|elhalalozasakor|halalaig)|amikor (?:meghalt|elhunyt|elesett)', 'à sa mort'],
            ['hany evesen|hany eves(?: koraban| korban)|hany eves(?:ek)?(?: volt| voltak| lett)?|milyen idos(?:en)?(?: volt| koraban)?|mennyi idos(?:en)?(?: volt| koraban)?|milyen koru(?: volt)?', 'quel âge avait'],
            ['(?:hany|mennyi) (?:szemely|ember|fo)(?: van| volt| szerepel| talalhato)?(?: (?:a |az )?(?:csaladfa|csaladfam|csaladfank|adatbazis|fa)(?:ban|n)?)?|hanyan(?: vannak| vagyunk| szerepelnek)?(?: (?:a |az )?(?:csaladfa|csaladfam|csaladfank|adatbazis|fa)(?:ban|n)?)?', 'combien de personnes'],
            ['(?:hany|mennyi) hazassagot? (?:kotottek|volt|tortent)|(?:kotottek|volt|tortent) (?:hany|mennyi) hazassagot?', 'combien de mariages'], ["(?:hany|mennyi) (?:generaciot?|generacio(?:ja|m)|nemzedek(?:et)?)(?: (?:ismerek|ismerunk|ismert|van|szerepel|tudok|tudunk|talaltam|talaltunk))?(?: (?:a |az )?(?:csaladfa|csaladfam|csaladfank|fa)(?:ban|n)?)?|meddig (?:jutottunk|jutottam|nyulik|er|megy|nyulnak|mennek|vezet)(?: (?:vissza|visszafele))?(?: (?:a |az )?(?:csaladfa|csaladfam|csaladfank|csaladom|kutatas|kutatasom|kutatasunk|kutatasban|kutatassal|felmenoim|oseim))?", 'combien de générations'], ["(?:hany|mennyi) {$child}(?:et|ek|e|uk|ei|eik|em|unk)?", "combien d'enfants"], ['(?:hany|mennyi) (?:ost?|ose|felmenot?|felmenoje|elodot?|elodje)', "combien d'ancêtres"], ['hany|mennyi|szama', 'combien de'],
            ["(?:elt|eltek) (?:meg )?(?:a )?(?:legtovabb|leghosszabb ideig|legtobb ideig)|(?:a )?legtovabb (?:elt|eltek|elo)|(?:a )?leghosszabb(?: ideig)? (?:elt|eltek|eletu(?:ek)?|eletet elte|elet)|(?:elte|erte|ertek) meg (?:a )?(?:legmagasabb|legidosebb) (?:eletkort|kort)|{$died} (?:a )?legidosebb(?:en|kent| koraban| korban)|(?:a )?legidosebb(?:en|kent| koraban| korban) {$died}", 'a vécu le plus longtemps'],
            ["(?:halt meg|haltak meg|hunyt el|hunytak el) {$young}|{$young} (?:halt meg|haltak meg|hunyt el|hunytak el|elhunyt|meghalt)|legfiatalabb elhunyt|legrovidebb eletu", 'mort le plus jeune'],
            ["{$wed} (?:meg |ossze )?{$young}|{$young} {$wed}(?: meg| ossze)?|legfiatalabb (?:hazas|menyasszony|volegeny)", "s'est marié le plus jeune"], ["{$wed} (?:meg |ossze )?{$late}|{$late} {$wed}(?: meg| ossze)?", "s'est marié le plus tard"],
            ['(?:(?:melyik|mely) (?:hazas)?par(?:nal|nak|ban|ok kozott|ok eseteben)? (?:van |volt )?)?(?:a )?legnagyobb (?:a )?korkulonbseg(?: (?:a )?(?:hazastarsak|hazasparok|hazasfelek|hazasok|ferj es feleseg) kozott)?|(?:a )?(?:hazastarsak|hazasfelek) kozotti legnagyobb korkulonbseg', "plus grand écart d'âge entre époux"],
            ["(?:a )?legtobb {$child}(?:e|uk|ek|kel)?|(?:a )?(?:legnagyobb|legnepesebb|legtobbgyermekes|leggyermekgazdagabb) csalad(?:ok|ja)?", "le plus d'enfants"],
            ['(?:(?:ki|kik) )?(?:volt |voltak )?(?:a |az )?(?:legregebbi|legosibb|legtavolabbi|legidosebb|legkorabbi|legkorabban szuletett|elso ismert) (?:ismert )?(?:felmenom?|felmenok|felmenoim?|felmenonk|osok|os|osom|osunk|oseim|elod|elodom)', "quel est l'ancêtre le plus ancien"],
            ['atlagosan|atlagban', 'en moyenne'], ['atlagos|atlag', 'moyen'], ['(?:a )?(?:leggyakoribb|legelterjedtebb|legnepszerubb|legaltalanosabb|legismertebb)(?:ak|ek)?|leggyakrabban (?:elofordulo|hasznalt|adott)', 'les plus fréquents'],
            ['(?:hazasodtak|nosultek|eskudtek) (?:meg |ossze )?(?:a )?leg(?:tobben|tobbet|tobbszor|gyakrabban)|(?:a )?leg(?:tobben|tobbet|tobbszor|gyakrabban) (?:hazasodtak|eskudtek)(?: meg| ossze)?|(?:a )?legtobb (?:hazassagkotest?|hazassagot?|eskuvot?)(?: kotottek| koteseket| volt| tartottak| tortent)?', 'marié le plus'],
            ['(?:a )?legtobb(?:en|et|szor)?|leggyakrabban', 'le plus'], ['ferfinev(?:ek|ei|et)?|ferfi (?:uto|kereszt)?nev(?:ek|ei|et)?', 'prénoms hommes'], ['noi (?:uto|kereszt)?nev(?:ek|ei|et)?', 'prénoms femmes'], ['(?:uto|kereszt)nev(?:ek|e|ei|uk|et)?', 'prénoms'], ['(?:csalad|vezetek)nev(?:ek|e|ei|uk|et)?', 'noms'],
            // « Kik éltek 80 évnél tovább? », « akik megérték a 80 éves kort » : l'âge au décès, avant « megélte a háborút »
            ["(?:elt|eltek) (?:meg )?{$N} ev(?:nel|en) (?:tovabb|hosszabb ideig|hosszabban|tul)|{$N} ev(?:nel|en) (?:tovabb|hosszabb ideig|hosszabban|tul) (?:elt|eltek|elo|elok)|(?:elt|eltek) (?:tobb,? mint|legalabb) {$N} evet|(?:tobb,? mint|legalabb) {$N} evet (?:elt|eltek|elo|elok)", 'mort après $1$2$3$4 ans'],
            ["(?:megerte|megertek|megelte|megeltek|(?:erte|ertek|elte|eltek) meg) (?:a )?{$N}\\.? (?:evet|eves (?:kort|korat|korukat)|eletev(?:et|uket))|(?:a )?{$N}\\.? (?:evet|eves (?:kort|korat|korukat)|eletev(?:et|uket)) (?:megerte|megertek|megert|megelte|megeltek|megelt)", 'mort après $1$2 ans'],
            ["(?:elt|eltek) (?:kevesebb,? mint {$N} evet|{$N} evnel (?:kevesebb|rovidebb) ideig)|(?:kevesebb,? mint {$N} evet|{$N} evnel (?:kevesebb|rovidebb) ideig) (?:elt|eltek|elo|elok)", 'mort avant $1$2$3$4 ans'],
            ['(?:elte|eltek|vecsinalta|vecsinaltak) at|atelte|ateltek|(?:elte|eltek|erte|ertek) meg|megelte|megeltek|megerte|megertek|atveszelte|harcolt(?:ak)?', 'a connu'],
            ["{$died} {$front}|{$front} {$who}(?:{$died}|elesettek|elhunytak|odaveszettek)|(?:a )?haboru (?:halottai|aldozatai|hosi halottai)|hosi halalt halt(?:ak)?|hosi halott(?:ak)?|elesett(?:ek)?|elestek|esett el|estek el", 'mort à la guerre'],
            [$who . 'nem (?:voltak |volt |az |a )?(?:osok|oseim|os|osom|felmenok|felmenoim|felmeno|felmenom|kozvetlen felmenok)|(?:(?:akik|aki) )?nem (?:tartoznak|tartozik) (?:az )?(?:oseim|osok|felmenoim|felmenok) koze', 'qui ne sont pas des ancêtres'],
            ["(?:ismert )?(?:(?:el)?halalozasi|halal) (?:datum|ido|idopont|ev)(?:a|ja|e)? nelkul(?:i|iek)?|{$hasNo}(?:(?:el)?halalozasi|halal(?:uk|a)?) ?(?:datumuk|datuma|idejuk|ideje|idopontja|evuk|eve)?|ismeretlen (?:el)?halalozasi (?:datumu|ideju|idopontu)(?:ak|ek)?|hianyzo (?:el)?halalozasi (?:datum|ido)", 'sans date de décès'],
            ["(?:ismert )?(?:szuletesi|szuletes) (?:datum|ido|idopont|ev)(?:a|ja|e)? nelkul(?:i|iek)?|{$hasNo}(?:szuletesi|szuletes) (?:datumuk|datuma|idejuk|ideje|idopontja|evuk|eve)|ismeretlen szuletesi (?:datumu|ideju|idopontu)(?:ak|ek)?|hianyzo szuletesi (?:datum|ido)", 'sans date de naissance'],
            ["(?:ismert )?(?:hazassagkotesi|hazassagi|hazassag|eskuvo) (?:datum|ido|idopont)(?:a|ja)? nelkul(?:i|iek)?|{$hasNo}(?:hazassagkotesi|hazassagi) (?:datumuk|datuma|idejuk|ideje|idopontja)|hianyzo hazassagkotesi datum", 'sans date de mariage'],
            ["(?:ismert )?szulok nelkul(?:i|iek)?|ismeretlen szulok(?:tol szarmazok|kel)?|{$hasNo}szulei(?:k)?", 'sans parents connus'], ["(?:forras|forrasok|forrasmegjeloles|hivatkozas) nelkul(?:i|iek)?|{$hasNo}forras(?:uk|a|aik|ai|megjelolesuk)?|forrastalan", 'sans source'],
            ["(?:ismert )?(?:foglalkozas|szakma|mesterseg) nelkul(?:i|iek)?|(?:{$hasNo}|(?:akiknek|akinek) nem volt (?:ismert )?)(?:foglalkozas|szakma|mesterseg)(?:uk|a|aja|ajuk)|ismeretlen foglalkozasu(?:ak)?", 'sans profession'],
            ["{$child}(?:ek)? nelkul(?:i|iek)?|{$child}telen(?:ek|ul)?|(?:(?:akiknek|akinek|kinek|kiknek) )?(?:nem volt|nem voltak|nem szuletett|nincs|nincsenek|sosem volt|soha nem volt) {$child}(?:uk|e|eik|ei|ek)?", 'sans enfant'],
            ['hajadon(?:ok)?', 'femmes jamais mariées'], ['notlen(?:ek)?', 'hommes jamais mariés'],
            ["{$who}nem {$wed}(?: meg| ossze)? zzin(?= \x{E000})", 'pas mariés à'], // « nem Lille-ben házasodtak » : ailleurs, et non jamais
            [$who . "(?:soha |sosem |sohasem )(?:nem )?(?:voltak hazasok|volt hazas|{$wed})(?: meg| ossze)?|{$who}nem {$wed}(?: meg)?(?: soha)?|{$who}nem (?:voltak hazasok|volt hazas)|nem hazas(?:ok)?|egyedulallo(?:k|ak)?|soha meg nem hazasodott(?:ak)?", 'jamais mariés'],
            ["ujrahazasod(?:ott|tak|ottak|ok)|ujra {$wed}(?: meg)?|ujra meg(?:hazasodott|hazasodtak|nosult|nosultak)|(?:ketszer|tobbszor|masodszor|haromszor)(?: is)? (?:{$wed}|meghazasodott|megnosult|meghazasodtak|voltak hazasok|volt hazas)(?: meg)?|{$wed} (?:meg )?(?:ketszer|tobbszor|masodszor|haromszor|ujra)(?: is)?|tobb hazassagot kotott(?:ek)?", 'remariés'],
            [$Y . $in . ' ' . $who . '(?:elt|eltek|elo|elok|eletben (?:volt|voltak|levok|levo))|' . $who . '(?:(?:volt|voltak) eletben|elt|eltek|elo|elok) ' . $Y . $in, 'vivants en $1'],
            ['(?:volt|voltak|van|vannak) (?:meg )?eletben|(?:meg )?eletben (?:volt|voltak|van|vannak|levok|levo)|(?:meg|jelenleg) (?:mindig )?(?:elnek|el|elok|elo)|(?:elnek|el) meg|elok|elo|elnek', 'vivants'],
            [$who . '(?:(?:volt|voltak) )?' . $N . ' eves(?:ek)? (?:(?:volt|voltak) )?' . $Y . $in . '(?: (?:volt|voltak))?', 'qui avait $1 ans en $2'], [$who . '(?:(?:volt|voltak) )?' . $Y . $in . ' ' . $who . '(?:(?:volt|voltak) )?' . $N . ' eves(?:ek)?(?: (?:volt|voltak))?', 'qui avait $2 ans en $1'],
            // les dates : la fin suit le nombre
            ['(?:az? )?(\d{3})0-(?:as|es|os) evek(?:ben|bol|tol|ig|beli|bel)?', 'dans les années $10'], [$Y . ' (?:korul|tajan|tajekan|kornyeken|tajarol)(?:i|iek)?|(?:kb\.?|korulbelul|nagyjabol|ugy) ' . $Y . '(?:' . $in . ')?', 'vers $1'],
            [$Y . ' ?(?:es|valamint|[-–—]) ?' . $Y . ' (?:kozott|kozt|kozotti|kozottiek)', 'entre $1 et $2'], [$Y . '-(?:tol|tel) ' . $Y . '-ig|' . $Y . ' ?[-–—] ?' . $Y, 'de $1 à $2'],
            [$Y . ' elott(?:i|iek|rol)?|' . $Y . '-(?:ig|[eoa]?t megelozo(?:en)?)', 'avant $1'], [$Y . ' utan(?:i|iak|rol)?|' . $Y . '-(?:[eoa]?t koveto(?:en)?)', 'après $1'], [$Y . ' ota|' . $Y . '-(?:tol|tel)(?: kezdve| fogva)?', 'depuis $1'],
            [$Y . $in . '|' . $Y . '-(?:as|es|os|i|iek|bol)(?: ev(?:ben|bol|i)?)?|' . $Y . '\.? ev(?:ben|bol|i)', 'en $1'],
            // les âges : « 20 éves kora előtt », « 90 éves kor felett », « 20 évesen »
            [$N . ' eves(?:nel)? (?:kor(?:a|uk)? )?(?:elott|alatt|fiatalabb(?:an|on|ak)?)|' . $N . ' even aluli(?:ak)?', 'avant $1 ans'], [$N . ' eves(?:nel)? (?:kor(?:a|uk)? )?(?:utan|felett|folott|idosebb(?:en|ek)?)|' . $N . ' even (?:tul|feluli(?:ek)?)', 'après $1 ans'],
            [$N . ' eves(?:en| koraban| korban| korukban)', 'à $1 ans'], [$N . '[ -]?(?:nal|nel) tobb', 'plus de $1'], [$N . '[ -]?(?:nal|nel) kevesebb', 'moins de $1'],
            ['(?:melyik|mely|milyen) honap(?:ban)?', 'en quel mois'], ['(?:melyik|mely|milyen) evszak(?:ban)?', 'en quelle saison'], ['(?:melyik|mely|milyen) ev(?:ben)?|hanyban', 'en quelle année'],
            ['legalabb egy', 'au moins 1'], ['tobb,? mint egy', 'plus de 1'], ['(?:pontosan|csak|egyetlen) egy|egyetlen', 'exactement 1'], ['legalabb|minimum', 'au moins'], ['tobb,? mint', 'plus de'], ['kevesebb,? mint', 'moins de'], ['legfeljebb|legfoljebb|maximum', 'au plus'], ['pontosan|eppen', 'exactement'],
            ["(?:akiknek|akinek) (?:volt|voltak|van|vannak|szuletett|szulettek) {$child}(?:uk|e|eik|ei|ek)|{$child}es(?:ek)?", 'ayant eu des enfants'],
            ['(?:kinek|kiknek|akinek|akiknek) (?:van|volt|vannak|voltak)(?: meg)?', 'qui a eu'],
            ['(?:milyen|mely|melyik) (?:iratok|okmanyok|okiratok|dokumentumok|anyakonyvek|kivonatok|anyakonyvi (?:bejegyzesek|kivonatok|adatok|iratok)) hianyoz(?:nak|ik)(?: meg)?(?: nekem)?|mi hianyzik(?: meg)?(?: nekem)?|hianyzo (?:iratok|okmanyok|okiratok|dokumentumok|anyakonyvek|anyakonyvi kivonatok)', 'quels actes me manquent'],
            ['(?:hol|merre) (?:keressem|keressek|keresselek|keresgeljek|kereshetem|kereshetek|kutassak|kutassam|kutathatok|kell keresn(?:em|i)|erdemes (?:keresni|kutatni))(?: tovabb)?', 'où chercher'],
            ['(?:meselj|beszelj|mondj valamit|mondj tobbet|irj)(?: nekem)?|mit (?:tudsz|tudunk|lehet tudni)', 'parle-moi'], ['mutasd(?: meg)?|mutass(?: meg)?|sorold fel|listazd(?: ki)?|listaja|lista|keresd(?: meg)?', 'liste'],
            ['(?:hazas)?paronkent(?:i)?|(?:jut |jutott )?(?:egy )?(?:hazas)?parra(?: jut(?:oan| ott)?)?', 'par couple'], ['csaladonkent(?:i)?|(?:jut |jutott )?(?:egy )?csaladra(?: jut(?:oan| ott)?)?|egy csaladban', 'par famille'], ['csalad(?:om|unk)ban', ''],
            ['(?:kinek|kit) vett (?:felesegul|el)|kihez ment (?:ferjhez|hozza|felesegul)|ki vette (?:felesegul|el)|kivel (?:hazasodott(?: meg| ossze)?|kotott hazassagot|volt hazas)|kinek a (?:ferje|felesege|hazastarsa)(?: volt)?', 'qui conjoints de'], ['kinek (?:volt )?(?:a |az )?(?:gyermeke|gyereke|fia|lanya)(?: volt)?(?= [\x{E000}])', 'qui parents de'],
            ['(?:kotott|kotottek) hazassagot|hazassagot (?:kotott|kotottek|kotok)|(?:hazasodott|hazasodtak|eskudott|eskudtek|nosult|nosultak) (?:meg|ossze)|megeskud(?:ott|tek)|(?:lepett|leptek) (?:frigyre|hazassagra)|(?:ment|mentek) ferjhez|ferjhez (?:ment|mentek|menok)', 'marié'],
            ['halt meg|haltak meg|hunyt el|hunytak el|vesztette? eletet', 'mort'], ['temettek el|(?:van|vannak) eltemetve|(?:helyeztek )?orok nyugalomra(?: helyeztek)?|nyugszik|nyugszanak', 'inhumé'], ['kereszteltek(?: meg)?', 'baptisé'],
            ['szuletesi (?:datum|ido|idopont)(?:a|ja|e)?', 'date de naissance'], ['(?:el)?halalozasi (?:datum|ido|idopont)(?:a|ja|e)?', 'date de décès'], ['szuletesi hely(?:ek|e|ei)?', 'lieux de naissance'], ['(?:el)?halalozasi hely(?:ek|e|ei)?', 'lieux de décès'],
            // la parenté en deux mots (« nagybácsik és nagynénik ») et ses côtés (« anyai nagyszüleim »)
            ['(?:aposa|apos|aposok) es (?:az? )?(?:anyosa|anyos|anyosok)|(?:anyosa|anyos|anyosok) es (?:az? )?(?:aposa|apos|aposok)|hazastarsa szulei|(?:felesege|ferje) szulei', 'beaux-parents'], ['aposom es (?:az? )?anyosom|anyosom es (?:az? )?aposom', 'mes beaux-parents'],
        ];
        foreach ([['oncles et tantes', 'oncles', 'tantes'], ['neveux et nièces', 'neveux', 'nièces'], ['beaux-frères et belles-sœurs', 'beaux-frères', 'belles-sœurs'], ['parrains et marraines', 'parrains', 'marraines'], ['frères et sœurs', 'frères', 'sœurs'], ['enfants', 'fils', 'filles'], ['parents', 'pères', 'mères'], ['grands-parents', 'grands-pères', 'grands-mères']] as [$both, $m, $f]) {
            foreach (['', 'mes '] as $k => $my) { $a = $forms($k ? $kin[$m][2] : "{$kin[$m][0]} {$kin[$m][1]}"); $b = $forms($k ? $kin[$f][2] : "{$kin[$f][0]} {$kin[$f][1]}"); $R[] = ["{$a} es (?:az? )?{$b}|{$b} es (?:az? )?{$a}", $my . $both]; }
        }
        foreach (['grands-parents' => 'ls', 'grands-pères' => 'ls', 'grands-mères' => 'lles', 'oncles' => 'ls', 'tantes' => 'lles'] as $fr => $s) {
            foreach (['apai' => "paterne{$s}", 'anyai' => "materne{$s}"] as $adj => $side) { $R[] = ["{$adj} (?:agi |agon )?" . $forms("{$kin[$fr][0]} {$kin[$fr][1]}"), "{$fr} {$side}"]; $R[] = ["{$adj} (?:agi |agon )?" . $forms($kin[$fr][2]), "mes {$fr} {$side}"]; }
        }
        foreach (['cousins germains' => '(?:elso(?:foku| foku)?|edes)', 'cousins issus de germains' => 'masod(?:ik|foku|ik foku| foku)', "cousins issus d'issus de germains" => 'harmad(?:ik|foku|ik foku| foku)'] as $fr => $adj) {
            $R[] = ["{$adj}[ -]?" . $forms("{$kin['cousins'][0]} {$kin['cousins'][1]}"), $fr]; $R[] = ["{$adj}[ -]?" . $forms($kin['cousins'][2]), "mes {$fr}"];
        }
        $half = $forms("{$kin['demi-frères et demi-sœurs'][0]} {$kin['demi-frères et demi-sœurs'][1]}"); array_push($R, ["(?:fiu|ferfi) {$half}", 'demi-frères'], ["(?:lany|leany|no|noi) {$half}", 'demi-sœurs']);
        // les mots écrits comme ceux d'une autre langue : lus ici, ils ne comptent pas pour reconnaître le hongrois
        return array_merge($R, [['es', 'et'], ['mit|mi|mik', 'quels'], ['is|meg|mar|el|ossze|fel|datummal|e', ''], ['most|ma|mai|napjainkban', 'aujourd’hui'], ['noi|no|not', 'femmes'], ['datum', 'date'], ['fiuk', 'fils'], ['par', 'couple'], ['babak?', 'sage-femme'], ['orasok', 'horlogers'], ['oras', 'horloger'], ['apos', 'beaux-pères'], ['vamosok', 'douaniers'], ['vamos', 'douanier']]);
    };

    /* ═════ l'ordre des mots remis comme en français, les fins changées en mots repères ═════ */
    $prepare = static function (string $q, callable $isName) use ($whose, $abroad, $ends, $with, $numbers, $eras, $months, $spoken, $occRe): string {
        $acc = static fn(string $re): string => strtr($re, ['a' => '[aá]', 'e' => '[eé]', 'i' => '[ií]', 'o' => '[oóöő]', 'u' => '[uúüű]']); // écrit avec ou sans accents
        // « ükszüleim », « ükapám » : la génération que le moteur ne connaît pas, dite comme en français « les parents de mes arrière-grands-parents » (la réponse dit alors ce qui a été cherché)
        $q = (string) preg_replace_callback('/(?<!\p{L})[üu]k(?:nagy)?(sz[üu]l|ap|any)(\p{L}*)/iu', static fn($m) => ['dédszülők ', 'dédszüleinek a ', 'dédszüleim '][preg_match('/(?:m|nk)(?:[ae]t)?$/iu', $m[2]) ? 2 : (int) preg_match('/(?:j[aeáé]|i|ik|juk)t?$/iu', $m[2])]
            . ['szul' => 'szülei', 'ap' => 'apja', 'any' => 'anyja'][qi_fold($m[1])], $q);
        // « legkésőbb 1800-ban » : avant 1801 ; « legkorábban 1800-ban » : après 1799
        $q = (string) preg_replace_callback('/(?<!\p{L})legk(?:[eé]s[oöő]bb|or[aá]bban) (\d{4})(?:-[bi]\p{L}+)?(?![\p{L}\d])/iu', static fn($m) => preg_match('/^legke/', qi_fold($m[0])) ? ($m[1] + 1) . ' előtt' : ($m[1] - 1) . ' után', $q);
        // « Kinek van ma születésnapja? », « ma született » : le jour et le mois d'aujourd'hui ; « külföldön » : hors de France
        $today = date_ici('j') . ' ' . explode(' ', $months)[(int) date_ici('n') - 1]; $was = '(sz[üu]let(?:ett|tek|ettek))';
        $q = (string) preg_replace(['/(?<!\p{L})(?:ma )?(?:kinek|kiknek|akinek|akiknek) (?:van|lesz|volt) (?:ma )?(?:a )?sz[üu]let[ée]snap\p{L}*(?: ma)?(?!\p{L}| )/iu', "/(?<!\\p{L})(?:ma|a mai napon) {$was}(?!\\p{L})/iu", "/(?<!\\p{L}){$was} (?:ma|a mai napon)(?!\\p{L})/iu", '/(?<!\p{L})k[üu]lf[öo]ld[öo]n(?!\p{L})/iu'], ["születettek {$today}", "\$1 {$today}", "\$1 {$today}", 'Franciaországon kívül'], $q);
        // « 100 évvel ezelőtt », « több mint kétszáz évvel ezelőtt », « 100 éve született » : l'année ; « az 1914-18-as háború » : la première guerre mondiale
        $q = (string) preg_replace_callback('/(?<![\p{L}\d-])(?:(t[öo]bb,? mint|legal[áa]bb) |(kevesebb,? mint) |(k[öo]r[üu]lbel[üu]l|kb\.?|nagyj[áa]b[óo]l|majdnem|[úu]gy|k[öo]zel) )?(\d{1,4}|\p{L}{2,12}) (?:(?:[ée]vvel|esztend[őo]vel) ezel[őo]tt|[ée]ve(?= (?:sz[üu]let|halt |h[áa]zas)|[?.!]*$))(?!\p{L})/iu', static function ($m) use ($numbers): string {
            $n = ctype_digit($m[4]) ? (int) $m[4] : (int) ((['egy' => 1, 'szazotven' => 150, 'masfelszaz' => 150, 'ketszaz' => 200, 'haromszaz' => 300, 'negyszaz' => 400, 'otszaz' => 500] + $numbers)[qi_fold($m[4])] ?? 0); $y = (int) date_ici('Y') - $n;
            return $n < 1 || $y < 1 ? $m[0] : ($m[1] !== '' ? "{$y} előtt" : ($m[2] !== '' ? "{$y} után" : ($m[3] !== '' ? "{$y} körül" : "{$y}-ban")));
        }, $q);
        $q = (string) preg_replace(['/(?<![\p{L}\d])1914 ?[-–] ?(?:19)?18(?:-?[aá]s)? (?=h[áa]bor[úu])/iu', '/(?<![\p{L}\d])1939 ?[-–] ?(?:19)?45(?:-?[öo]s)? (?=h[áa]bor[úu])/iu'], ['első világ', 'második világ'], $q);
        // « 1960. március 12. előtt », « … után », « … óta », « … és … között », « 1900. január 1-től 1950. december 31-ig » : la limite se dit avant la date, comme en français
        $D = '(\d{4}\.? ?(?:' . $acc(str_replace(' ', '|', $months)) . ')\p{L}*(?: \d{1,2}(?!\d)\.?)?|\d{4}(?:\. ?|-)\d{1,2}(?:\. ?|-)\d{1,2}(?!\d)\.?)'; $end = '(?:-\p{L}+)?';
        $read = static function (string $d, bool $next = false) use ($months): string { // « 12 március 1960 », « március 1960 » ; $next : le lendemain (« -ig » : ce jour compris)
            if (preg_match('/^(\d{4})\D+(\d{1,2})\D+(\d{1,2})/', $d, $m)) { [$y, $mo, $j] = [(int) $m[1], (int) $m[2], (int) $m[3]]; }
            else { $mo = 0; foreach (explode(' ', $months) as $i => $w) { if (str_contains(qi_fold($d), $w)) { $mo = $i + 1; } } $y = (int) $d; $j = preg_match('/\p{L} (\d{1,2})/u', $d, $m) ? (int) $m[1] : 0; }
            if ($next && checkdate($mo, max(1, $j), $y)) { [$y, $mo, $j] = array_map('intval', explode('-', date('Y-n-j', (int) gmmktime(12, 0, 0, $j ? $mo : $mo + 1, $j ? $j + 1 : 1, $y)))); }
            $w = explode(' ', $months)[$mo - 1] ?? ''; return $w === '' ? $d : ($j ? "{$j} " : '') . "{$w} {$y}";
        };
        $q = (string) preg_replace_callback("/(?<![\\d-])(?:az? )?{$D}{$end} (?:[ée]s|meg) (?:az? )?{$D}{$end} k[öo]z[öo]tt(?:i(?:ek)?)?(?!\\p{L})/iu", static fn($m) => 'zzentre ' . $read($m[1]) . ' és ' . $read($m[2]), $q);
        $q = (string) preg_replace_callback("/(?<![\\d-])(?:az? )?{$D}(?:-?(?:j?[eé]t[őo]l|t[óoőö]l|t[őo]l))(?: kezdve)?,? (?:eg[ée]szen )?(?:az? )?{$D}(?:-?(?:j?[eé]ig|ig))(?!\\p{L})/iu", static fn($m) => 'zzentre ' . $read($m[1]) . ' és ' . $read($m[2]), $q);
        $q = (string) preg_replace_callback("/(?<![\\d-])(?:az? )?{$D}(?:{$end} (el[őo]tt|ut[áa]n|[óo]ta|k[öo]vet[őo]en|megel[őo]z[őo]en)(?:i(?:ek)?)?|-?(?:j?[eé])?(ig|t[őoóö]l)(?: kezdve)?)(?!\\p{L})/iu", static function ($m) use ($read): string {
            $w = qi_fold($m[2] !== '' ? $m[2] : $m[3]); $w = ['utan' => 'után', 'kovetoen' => 'után', 'ota' => 'óta', 'tol' => 'óta'][$w] ?? 'előtt';
            return "{$w} " . $read($m[1], $m[2] === '' && $w === 'előtt');
        }, $q);
        // les dates : « 1990. június 5-én » → « 5 június 1990 », « december 25-én » → « 25 december », « 1990 júniusában » → « zzin június 1990 »
        $mo = '(' . $acc(str_replace(' ', '|', $months)) . ')'; $day = '(\d{1,2})(?:-\p{L}+|\.)?(?![\d\p{L}])';
        $q = (string) preg_replace('/(?<!\d)(\d{4})(?:\. ?|-)(\d{1,2})(?:\. ?|-)(\d{1,2})(?!\d)\.?(?:-\p{L}+)?/u', '$3/$2/$1', $q);
        $q = (string) preg_replace("/(?<!\\d)(\\d{3,4})\\.? {$mo}\\p{L}* {$day}/iu", '$3 $2 $1', $q);
        $q = (string) preg_replace("/(?<!\\p{L}){$mo}\\p{L}* {$day}/iu", '$2 $1', $q);
        $q = (string) preg_replace("/(?<!\\d)(\\d{3,4})\\.? {$mo}\\p{L}*/iu", 'zzin $2 $1', $q);
        $q = (string) preg_replace("/(?<![\\p{L}\\d])(?<!\\d )(?<!zzin ){$mo}(?:[aá]?ban|ben|i)(?!\\p{L})/iu", 'zzin $1', $q);
        // « az 1800-as években » : le XIXe siècle ; « Egyesült Államok »
        $q = (string) preg_replace_callback('/(?<!\d)(1[0-9]|20)00-[aáeéoö]s [eé]v\p{L}+/iu', static fn($m) => ((int) $m[1] + 1) . '. század', $q);
        $q = (string) preg_replace(['/egyes[uü]lt [aá]llamok/iu', '/egyes[uü]lt kir[aá]lys[aá]g/iu', '/cseh k[oö]zt[aá]rsas[aá]g/iu'], ['Amerika', 'Anglia', 'Csehország'], $q);
        // les époques ; « alatt », « idején », « -ban » : pendant ; « Franciaországért halt meg » : mort pour la France
        foreach ($eras as $mark => [, $re]) {
            $q = (string) preg_replace_callback('/(?<![\p{L}\d])(?:' . $acc($re) . ')(\p{L}*)( (?:' . $acc('alatt|idejen|soran|koraban|idejeben') . '))?(?!\p{L})/iu', static fn($m) => (isset($m[2]) || preg_match('/b[ae]n$/', $m[1]) ? 'zzpendant ' : '') . $mark, $q);
        }
        $died = $acc('(?:halt meg|haltak meg|meghalt|meghaltak|elesett|elestek|elesettek|esett el|estek el|halt hosi halalt|elhunytak)');
        $q = (string) preg_replace('/(?:' . $died . ' )?(?:a )?(?<!\p{L})(?:' . $acc('franciaorszagert|hazajaert|hazajukert|hazaert') . ')(?: ' . $died . ')?(?!\p{L})/iu', 'zzmpf', $q);
        // « húszévesen » → « 20 évesen », « kettőnél több » → « 2 nél több » ; « hat », « hét »
        $num = $numbers + ['hat' => 6, 'het' => 7]; uksort($num, static fn($a, $b) => strlen($b) <=> strlen($a));
        $q = (string) preg_replace_callback('/(?<!\p{L})(' . $acc(implode('|', array_keys($num))) . ')-?(?=[eé]ves|n[aeáé]l (?:t[oö]bb|kevesebb))/iu', static fn($m) => $num[qi_fold($m[1])] . ' ', $q);
        $q = (string) preg_replace(['/(?<=\d)-?(?=[eé]ves)/iu', '/(?<![\p{L}-])hat(?![\p{L}-])/iu', '/(?<![\p{L}-])h[eé]t(?![\p{L}-])/iu'], [' ', '6', '7'], $q);

        $q = (string) preg_replace('/(?<![\p{L}-])él(?![\p{L}-])/iu', 'élnek', $q); // « él » (vit), sans accent, serait la particule « el »

        // ── chaque mot : un nom ('N'), un mot de parenté ('K') ou autre chose ('W') ; sa forme de base ('w') et le repère de sa fin ('c')
        $exact = static function (string $w) use ($isName): bool { // le nom tel quel est dans la base (« Martin », « Valentin ») : la fin inventée « qq » de name_ends ne se retire que d'un nom exact
            foreach (preg_split('/[-\']/', $w, -1, PREG_SPLIT_NO_EMPTY) as $p) { if (!$isName(strlen(qi_fold($p)) > 2 ? $p . 'qq' : $p)) { return false; } }
            return true;
        };
        $known = static fn(string $w): bool => isset($abroad[qi_fold($w)]) || $exact($w);
        $split = static function (string $w) use ($known, $ends, $with): ?array {
            if (preg_match('/^(.+)-(\p{Ll}+)$/u', $w, $m) && $known($m[1])) { // « Lille-ben », « Saint-Pierre-des-Corps-ban », « Mazaud-dal », « lille-i »
                $e = qi_fold($m[2]); $c = $ends[$e] ?? (preg_match('/^(?:i|iek|megy\p{L}+)$/', $e) ? 'zzin' : (str_starts_with($e, 'csalad') ? 'zzles' : (preg_match('/^[bcdfghjklmnpqrstvwxyz]{1,3}[ae]l$/', $e) ? 'zzavec' : null)));
                if ($c !== null) { return [$m[1], $c]; }
            }
            if ($known($w)) { return [$w, '']; } // la forme exacte gagne sur une fin
            $f = qi_fold($w);
            foreach ($ends as $e => $c) { $e = (string) $e; if (str_ends_with($f, $e) && strlen($f) > strlen($e) + 1 && $known($b = mb_substr($w, 0, -strlen($e)))) { return [$b, $c]; } }
            $cut = strrpos($w, '-'); $head = $cut === false ? '' : substr($w, 0, $cut + 1); // « Kováccsal » → « Kovacs »
            if (($b = $with($f = qi_fold(substr($w, strlen($head))))) === '' || !$known($head . $b)) { return null; }
            for ($n = 0; $n < strlen($b) && $b[$n] === $f[$n]; $n++) {} // le début tel qu'il est écrit, avec ses accents
            return [$head . mb_substr($w, mb_strlen($head), $n) . substr($b, $n), 'zzavec'];
        };
        $stem = static function (string $w, string $f, array $list) use ($ends, $with): ?array { // un mot de la langue sans sa fin (« gyermekeinek », « személyeknek »)
            if (isset($list[$f])) { return [$w, '', $f]; }
            foreach ($ends as $e => $c) { $e = (string) $e; if ($c !== 'zzles' && strlen($e) > 1 && str_ends_with($f, $e) && isset($list[$b = substr($f, 0, -strlen($e))]) && strlen($b) > 2) { return [mb_substr($w, 0, -strlen($e)), $c, $b]; } }
            if (str_ends_with($f, 't') && isset($list[$b = substr($f, 0, -1)]) && strlen($b) > 1) { return [mb_substr($w, 0, -1), '', $b]; }
            return isset($list[$b = $with($f)]) ? [$b, 'zzavec', $b] : null;
        };
        preg_match_all('/[\p{L}\p{M}\p{N}]+(?:[-\'][\p{L}\p{M}\p{N}]+)*/u', $q, $mm, PREG_OFFSET_CAPTURE);
        $toks = $mm[0]; $T = []; $at = 0; $low = !preg_match('/(?<!^)\p{Lu}/u', $q); // une question tout en minuscules : les noms aussi
        foreach ($toks as $i => [$w, $off]) {
            $x = ['b' => substr($q, $at, $off - $at), 'w' => $w, 'f' => qi_fold($w), 't' => 'W', 'c' => '', 'p' => 0, 'n' => 1]; $at = $off + strlen($w);
            if (preg_match('/^(\p{L}{2,})-e$/u', $w, $m)) { $x['w'] = $w = $m[1]; $x['f'] = qi_fold($w); } // « van-e »
            $f = $x['f']; $up = (bool) preg_match('/^\p{Lu}/u', $w); $k = isset($whose[$f]) || !isset($spoken[$f]) ? $stem($w, $f, $whose) : null; $name = null;
            $word = $k !== null || isset($spoken[$f]) || str_starts_with($f, 'zz') || preg_match($occRe, $f); $first = $i === 0 && !preg_match('/^\p{Lu}/u', $toks[1][0] ?? '');
            if ($word && $k === null && ($up ? preg_match('/ék\p{Ll}{0,3}$/u', $w) && ($split($w)[1] ?? '') === 'zzles' : $low && $exact($w) && (($i > 0 && $exact($toks[$i - 1][0])) || (isset($toks[$i + 1]) && $exact($toks[$i + 1][0]))))) { $word = false; } // « Kovácsék », « kovács jános » : le nom, pas le métier
            if ($up && !($word && $first)) {
                $name = $split($w);
                if ($name === null && !$word && $i === 0 && preg_match('/^(.{3,}?)i(?:ek|ak)?$/u', $w, $m) && $known($m[1])) { $name = [$m[1], 'zzin']; } // « Budapesti születésűek »
                elseif ($name === null && !$word && ($i > 0 || str_contains($w, '-'))) { // un nom que la base n'a pas : les fins les plus sûres seulement
                    $name = preg_match('/^(.{3,}?)-?(nak|nek|ban|ben|b[oóő]l|r[oóő]l|val|vel|[eé]k|ok)$/u', $w, $m) ? [$m[1], $ends[qi_fold($m[2])]] : [$w, ''];
                }
            } elseif (!$up && !$word) {
                if (preg_match('/^(?:(\p{L}{4,})|(.+)-)i(?:ek|ak)?$/u', $w, $m) && $known(($m[2] ?? '') ?: $m[1])) { $name = [($m[2] ?? '') ?: $m[1], 'zzin']; } // « párizsi », « lille-i »
                elseif (($low || str_contains($w, '-')) && strlen($f) > 3) { $name = $split($w); }
                if ($name !== null) { $name[0] = mb_convert_case($name[0], MB_CASE_TITLE); }
            }
            if ($name !== null) { $x['t'] = 'N'; [$x['w'], $x['c']] = $name; }
            elseif ($k !== null) { $x['t'] = 'K'; [$x['w'], $x['c'], $b] = $k; $x['p'] = $whose[$b]; if ($b === 'os') { $x['w'] = 'felmenő'; } }
            elseif (!$word && ($s = $stem($w, $f, $spoken)) !== null && strlen($s[2]) > 3) { [$x['w'], $x['c']] = $s; } // « személyeknek », « városban »
            if ($x['t'] !== 'N' && $i === 0) { $x['w'] = mb_strtolower($x['w']); } // le premier mot n'est pas un nom : sans majuscule, le moteur ne le prend pas pour un
            $T[] = $x;
        }
        $end = substr($q, $at); $n = count($T);

        // ── les noms qui se suivent : une personne (« Petrus Mazaudnak ») ; un lieu ne prend que son mot (« Petrus Mazaud Lille-ben »)
        $C = []; $lead = '/^(?:le|la|les|saint|sainte|st|ste|san|santa|new)$/'; $part = '/^(?:de|du|des|la|le|les|d|von|van|der|den|di|da)$/';
        for ($i = 0; $i < $n; $i++) {
            $x = $T[$i];
            if ($x['t'] === 'K' || ($x['t'] === 'W' && preg_match('/^(?:apai|anyai|agi|elso|elsofoku|masodfoku|harmadfoku|masodik|harmadik|edes|fiu|ferfi|lany|leany|no|noi)$/', $x['f']))) { // « anyai nagyapám », « nagybátyjai és nagynénjei » : un seul mot de parenté
                for ($j = $i, $w = ''; isset($T[$j + 1]) && $T[$j]['t'] === 'W' && $T[$j + 1]['b'] === ' '; $j++) { $w .= $T[$j]['w'] . ' '; if ($T[$j + 1]['t'] === 'W' && !preg_match('/^(?:agi|agon|foku)$/', $T[$j + 1]['f'])) { break; } }
                if ($T[$j]['t'] === 'K') {
                    $x = ['b' => $x['b'], 'w' => $w . $T[$j]['w']] + $T[$j]; $i = $j;
                    $j = $i + 2; if (in_array($T[$j]['f'] ?? '', ['a', 'az'], true)) { $j++; }
                    if (($T[$i + 1]['f'] ?? '') === 'es' && ($T[$j]['t'] ?? '') === 'K' && $T[$j]['p'] === $x['p']) { $x['w'] .= ' es ' . $T[$j]['w']; $x['c'] = $T[$j]['c']; $i = $j; }
                }
                $C[] = $x; continue;
            }
            if ($x['t'] !== 'N') { $C[] = $x; continue; }
            $run = [$x];
            while (end($run)['c'] === '') {
                for ($j = $i + 1; $j < $n && $j < $i + 3 && $T[$j]['b'] === ' ' && $T[$j]['t'] !== 'N' && preg_match($part, $T[$j]['f']); $j++) {}
                if (!isset($T[$j]) || $T[$j]['t'] !== 'N' || $T[$j]['b'] !== ' ') { break; }
                while ($i < $j) { $run[] = $T[++$i]; }
            }
            $c = end($run)['c'];
            if ($c === 'zzin' && count($run) > 1) {
                $s = count($run) - 1; while ($s > 0 && preg_match($lead, qi_fold($run[$s - 1]['w']))) { $s--; }
                if ($s > 0) { $C[] = ['w' => implode(' ', array_column(array_slice($run, 0, $s), 'w')), 'c' => '', 'n' => $s] + $run[0]; $run = array_slice($run, $s); }
            }
            $x = ['w' => implode(' ', array_column($run, 'w')), 'c' => $c, 'n' => count($run)] + $run[0]; $next = ($T[$i + 1]['b'] ?? '') === ' ' ? $T[$i + 1]['f'] : '';
            if ($c === '' && $x['n'] < 3 && preg_match('/^(?:csalad(?:ban|bol|nak|ot|rol|okban|tag(?:ok|jai|okat|jait))?|(?:csalad|vezetek)nevu(?:ek|t|eket)?)$/', $next)) { $x['c'] = 'zzles'; $i++; } // « a Durand család »
            elseif ($x['n'] === 1 && (($c === '' && preg_match('/^(?:kereszt|uto)?nevu(?:ek|t|eket)?$/', $next)) || ($c === 'zzde' && preg_match('/^(?:hiv|nevez)/', $next)))) { $x['c'] = 'zzprenom'; $i++; } // « Jean nevűek », « akiket Jeannak hívnak »
            elseif ($c === '' && preg_match('/^(?:(?:megye|varos|falu|kozseg|regio|tartomany|telepules|kornyek|videk|kerulet|jaras)(?:a|e|ja|je)?(?:ban|ben|bol|on|en|n|i|iek)|mellett|mellol|kozeleben)$/', $next)) { $x['c'] = 'zzin'; $i++; } // « Nord megyében », « Lille mellett »
            $C[] = $x;
        }

        // ── « Milyen rokonságban állok Paul Mazauddal? » : mon lien avec ; « Milyen rokonságban áll X és Y? » : lien entre
        $people = array_values(array_filter($C, static fn($x) => $x['t'] === 'N' && !in_array($x['c'], ['zzin', 'zzles', 'zzprenom'], true))); $said = implode(' ', array_column($T, 'f'));
        if ($people && preg_match('/\b(?:rokon\p{L}*|kapcsolat\p{L}*|kapcsolodi?\p{L}*|viszony\p{L}*|kim|mim|kije|kozos (?:os\p{L}*|felmeno\p{L}*))\b/u', $said) && !preg_match('/\b(?:hany|hanyan)\b/', $said)) {
            if (count($people) === 1 && preg_match('/\b(?:allok|vagyok|vagyunk|allunk|rokonom|kapcsolatom|kapcsolodom|koztem|velem|nekem|hozzam|en|viszonyom|kim|mim|osunk|oseink|felmenonk|felmenoink)\b/', $said)) { return "zzmonlien {$people[0]['w']} ?"; }
            if (count($people) === 1 && $people[0]['n'] > 3) { // « Jean Durand Paul Mazauddal » : les deux derniers mots (et « Le » de « Paul Le Gall ») sont la seconde personne
                $w = explode(' ', $people[0]['w']); $s = count($w) - 1; while ($s > 1 && preg_match($part, qi_fold($w[$s - 1]))) { $s--; }
                $people = [['w' => implode(' ', array_slice($w, 0, $s - 1))], ['w' => implode(' ', array_slice($w, $s - 1))]];
            }
            if (count($people) === 2) { return "zzlien {$people[0]['w']} valamint {$people[1]['w']} ?"; }
        }

        // ── une personne et un fait (« Petrus Mazaud születési helye », « Mi volt Jean Durand foglalkozása? ») : la question que le moteur français connaît ; le métier est dans la réponse à « qui est X »
        $rest = implode(' ', array_column(array_filter($C, static fn($x) => $x['t'] === 'W'), 'f')); $when = '(?:datum|ido|ev|nap|idopont)(?:a|ja|e|je)?t?'; $spot = '(?:hely|helyszin)(?:e|et)?';
        if (count($people) === 1 && $people[0]['n'] > 1 && !array_filter($C, static fn($x) => $x['t'] === 'K' || ($x['t'] === 'N' && $x['w'] !== $people[0]['w']))) {
            foreach (['hol született' => "(?:szuletesi|szuletesenek(?: a)?) {$spot}|szulo(?:helye|varosa|faluja)|(?:szarmazott|szarmazik|jott|valo)", 'hol halt meg' => "(?:(?:el)?halalozasi|(?:halala|elhalalozasa|elhunyta)nak(?: a)?|halala) {$spot}", 'mikor született' => "(?:szuletesi|szuletesenek(?: az?)?) {$when}|szuletesnapja",
                'mikor halt meg' => "(?:(?:el)?halalozasi|(?:halala|elhalalozasa|elhunyta)nak(?: az?)?|halala) {$when}", 'mikor házasodott' => "(?:(?:hazassagkotesi|hazassagi|eskuvoi)|(?:hazassaga|hazassagkotese|eskuvoje)n[ae]k(?: az?)?) (?:{$when}|{$spot})|eskuvoje|hazassagkotese",
                'ki volt' => 'mikor (?:is )?elt|(?:foglalkozas|mesterseg|szakma|munka|hivatas)(?:a|e|ja)t?|foglalkozott|dolgozott'] as $ask => $re) {
                if (preg_match('/^(?:(?:a|az|mi|mik|mit|mivel|hol|hova|honnan|mikor|mely|melyik|milyen|volt|van|voltak|mondd|el|meg|nekem|ismert|pontos|tudod|' . $re . ')(?: |$))+$/', $rest) && preg_match("/(?:^| )(?:{$re})(?: |$)/", $rest)) { return "{$ask} {$people[0]['w']} ?"; }
            }
        }

        // ── « Franciaországon kívül született », « nem Lille-ben született » : comme « nem született Lille-ben »
        $ev = '/^(?:szulet(?:ett|tek|ettek|esu|esuek)|halt|haltak|meghalt|meghaltak|elhunyt|elhunytak|hunyt|hunytak|(?:meg|ossze)?hazasod(?:ott|tak|ottak)|eskudott|eskudtek|elt|eltek)$/';
        foreach ($C as $i => $x) {
            $out = ($C[$i + 1]['f'] ?? '') === 'kivul'; $no = ($C[$i - 1]['f'] ?? '') === 'nem'; if ($x['t'] !== 'N' || $x['c'] !== 'zzin' || !($out || $no)) { continue; }
            $a = $i - (int) $no; $z = $i + (int) $out; $two = static fn(int $j): int => (int) in_array($C[$j]['f'] ?? '', ['meg', 'el', 'ossze'], true); // « haltak meg »
            if (preg_match($ev, $C[$z + 1]['f'] ?? '')) { $e = array_slice($C, $z + 1, 1 + $two($z + 2)); $z += count($e); }
            elseif (preg_match($ev, $C[$a - 1 - $two($a - 1)]['f'] ?? '')) { $e = array_slice($C, $a - 1 - $two($a - 1), 1 + $two($a - 1)); $a -= count($e); } else { continue; }
            array_splice($C, $a, $z - $a + 1, array_merge([['b' => $C[$a]['b'], 'w' => 'nem', 'f' => 'nem', 't' => 'W', 'c' => '', 'p' => 0, 'n' => 1]], array_map(static fn($t) => ['b' => ' '] + $t, $e), [['b' => ' '] + $x])); break;
        }
        // « Hány gyermeke született Jean Durandnak? » : le verbe ne dit rien de plus
        if (preg_match('/\b(?:hany|mennyi) (?:gyermek|gyerek|fi|lany)\p{L}* (?:szuletett|szulettek)\b/', $said) && $people) { $C = array_values(array_filter($C, static fn($x) => !preg_match('/^szulett?(?:ett|ek|tek)$/', $x['f']))); }

        // ── « Voltak gyermekei Petrus Mazaudnak? », « Van-e unokája …? » : la réponse est oui ou non
        if (str_contains($end, '?') && array_filter($C, static fn($x) => $x['t'] === 'K' && $x['p'] > 0) && !preg_match('/\b(?:ki|kik|kinek|kiknek|kit|kiket|mi|mik|mely|melyik|melyek|hany|hanyan|mennyi|mikor|hol|milyen|hogy|hogyan)\b/', $said)) {
            foreach ($C as $i => $x) { if ($x['t'] === 'W' && preg_match('/^(?:van|vannak|volt|voltak)$/', $x['f'])) { $C[$i]['w'] = 'zzestce'; break; } }
        }

        // ── le possesseur vient avant : « Petrus Mazaud gyermekei » → « gyermekei zzde Petrus Mazaud », « anyám testvérei » → « testvérei zzde anyám »
        $between = '/^(?:a|az|hany|mennyi|elo|osszes|minden|ismert|legidosebb|legfiatalabb|idosebb|fiatalabb|volt|voltak|van|vannak|nem|egyetlen)$/'; $out = ''; $n = count($C);
        for ($i = 0; $i < $n; $i++) {
            $x = $C[$i];
            if ($x['t'] === 'N' && $x['c'] === '' && ($C[$i + 1]['f'] ?? '') === 'es' && ($C[$i + 2]['t'] ?? '') === 'N' && in_array($C[$i + 2]['c'], ['', 'zzde'], true)) { // « Jean Durand és Marie Le Gall gyermekei »
                for ($j = $i + 3; $j < $n && $C[$j]['t'] === 'W' && preg_match($between, $C[$j]['f']); $j++) {}
                if (isset($C[$j]) && $C[$j]['t'] === 'K' && $C[$j]['p'] === 1) { $x['w'] .= ' valamint ' . $C[$i + 2]['w']; $i += 2; }
            }
            while (($x['t'] === 'N' || $x['p'] > 0) && ($x['c'] === '' || $x['c'] === 'zzde')) {
                for ($j = $i + 1, $mid = ''; $j < $n && $C[$j]['t'] === 'W' && $C[$j]['b'] === ' ' && preg_match($between, $C[$j]['f']); $j++) { $mid .= $C[$j]['w'] . ' '; }
                if (!isset($C[$j]) || $C[$j]['t'] !== 'K' || $C[$j]['p'] !== 1 || $C[$j]['b'] !== ' ') { break; }
                $x = ['b' => $x['b'], 'w' => $mid . $C[$j]['w'] . ' zzde ' . $x['w']] + $C[$j]; $i = $j;
            }
            if ($x['c'] === 'zzde' && $x['t'] === 'K' && preg_match('/^(?:a |az )?(?:neve|nevei|nevet|szama)\b/', implode(' ', array_column(array_slice($C, $i + 1, 2), 'f')))) { $x['c'] = ''; } // « … apjának a neve »
            $out .= $x['b'] . ($x['c'] === '' ? '' : $x['c'] . ' ') . $x['w'];
        }
        return $out . $end;
    };

    return [
        'name' => 'hongrois', 'markers' => $markers, 'rules' => $rules, 'words' => $words, 'occ' => $occ, 'occ_end' => $occEnd,
        'occ_plural' => '/(?<!^p)(?<!hivataln)[oeau]k(?:nak|nek|[oea]t|k[ae]l)?$/', // « pékek », pas « pék » ni « hivatalnok »
        'century' => static fn(string $rom, string $ord): array => ['(?:az? )?(?:' . $rom . '\.?' . $ord . ') szazad(?:ban|i|bol|ra|ot|nak|tol|ig)?'],
        'numbers' => $numbers,
        'ordinals' => ['tizenegyedik' => 11, 'tizenkettedik' => 12, 'tizenharmadik' => 13, 'tizennegyedik' => 14, 'tizenotodik' => 15, 'tizenhatodik' => 16, 'tizenhetedik' => 17, 'tizennyolcadik' => 18, 'tizenkilencedik' => 19, 'huszadik' => 20, 'huszonegyedik' => 21],
        'months' => implode(' ', array_map(static fn($m) => "{$m}|{$m}ban|{$m}ben", explode(' ', $months))),
        'month_names' => 'január február március április május június július augusztus szeptember október november december',
        'date' => '{y}. {m} {d}.', 'century_label' => 'a {rom}. században', 'century_ord' => '{rom}.',
        'month_in' => 'januárban|februárban|márciusban|áprilisban|májusban|júniusban|júliusban|augusztusban|szeptemberben|októberben|novemberben|decemberben', // « júniusban » : en juin
        'month_in_y' => '{y} januárjában|{y} februárjában|{y} márciusában|{y} áprilisában|{y} májusában|{y} júniusában|{y} júliusában|{y} augusztusában|{y} szeptemberében|{y} októberében|{y} novemberében|{y} decemberében', // « 1990 júniusában » : en juin 1990
        'kin_many' => [ // au pluriel sans nombre devant : « gyermekek: Petrus MAZAUD »
            'arrière-grands-parents' => 'dédszülők', 'arrière-grands-pères' => 'dédapák', 'arrière-grands-mères' => 'dédanyák', 'grands-parents paternels' => 'apai nagyszülők', 'grands-parents maternels' => 'anyai nagyszülők',
            'grands-pères paternels' => 'apai nagyapák', 'grands-pères maternels' => 'anyai nagyapák', 'grands-mères paternelles' => 'apai nagyanyák', 'grands-mères maternelles' => 'anyai nagyanyák', 'oncles paternels' => 'apai nagybácsik',
            'oncles maternels' => 'anyai nagybácsik', 'tantes paternelles' => 'apai nagynénik', 'tantes maternelles' => 'anyai nagynénik', 'oncles et tantes' => 'nagybácsik és nagynénik', 'neveux et nièces' => 'unokaöcsök és unokahúgok',
            'beaux-parents' => 'apósok és anyósok', 'beaux-pères' => 'apósok', 'belles-mères' => 'anyósok', 'beaux-frères et belles-sœurs' => 'sógorok és sógornők', 'beaux-frères' => 'sógorok', 'belles-sœurs' => 'sógornők', 'belles-filles' => 'menyek',
            'beaux-fils' => 'vők', 'parrains et marraines' => 'keresztszülők', 'arrière-petits-enfants' => 'dédunokák', 'arrière-petits-fils' => 'fiú dédunokák', 'arrière-petites-filles' => 'lány dédunokák', 'petits-enfants' => 'unokák',
            'petits-fils' => 'fiúunokák', 'petites-filles' => 'lányunokák', 'grands-parents' => 'nagyszülők', 'grands-pères' => 'nagyapák', 'grands-mères' => 'nagyanyák', 'descendants' => 'leszármazottak', 'ancêtres' => 'felmenők',
            'enfants' => 'gyermekek', 'fils' => 'fiúk', 'filles' => 'lányok', 'parents' => 'szülők', 'pères' => 'apák', 'mères' => 'anyák', 'demi-frères et demi-sœurs' => 'féltestvérek', 'frères et sœurs' => 'testvérek',
            'demi-frères' => 'fiú féltestvérek', 'demi-sœurs' => 'lány féltestvérek', 'frères' => 'fiútestvérek', 'sœurs' => 'lánytestvérek', 'conjoints' => 'házastársak', 'oncles' => 'nagybácsik', 'tantes' => 'nagynénik', 'neveux' => 'unokaöcsök',
            'nièces' => 'unokahúgok', 'gendres' => 'vők', 'brus' => 'menyek', 'parrains' => 'keresztapák', 'marraines' => 'keresztanyák', 'filleuls' => 'keresztgyermekek',
        ],
        'name_ends' => ['qq'], // les vraies fins sont retirées par `prepare`, qui en a besoin pour l'ordre des mots ; « qq » : voir $exact
        'exonyms' => $places, 'prepare' => $prepare,
        // la dernière main sur la réponse : « az 1850-es években » mais « az 1860-as években », « a 2000-es években » ; « pas né à Lille », dont le verbe reste en français : « a születés helye nem Lille »
        'polish' => static function (string $s): string {
            $s = preg_replace_callback('/(?<!\p{L})(a)z (\d{4})-as (?=évek)/iu', static fn($m) => $m[1] . ($m[2][0] === '1' ? 'z' : '') . " {$m[2]}-" . ((int) $m[2] % 1000 === 0 || in_array($m[2][2], ['1', '4', '5', '7', '9'], true) ? 'es ' : 'as '), $s) ?? $s;
            return preg_replace_callback('/^nem „(n|m|d|b)([aéeo]?)\p{L}*” itt: (.+)$/u', static fn($m) => 'a ' . ($m[1] === 'n' ? 'születés' : ($m[1] === 'b' ? 'keresztelés' : ($m[1] . $m[2] === 'ma' ? 'házasságkötés' : 'halálozás'))) . " helye nem {$m[3]}", $s) ?? $s;
        },
        'detect' => ['/(?<=\p{L})-(?:ban|ben|b[oó]l|b[oőö]l|nak|nek|t[oó]l|t[oőö]l|n[aá]l|n[eé]l)(?!\p{L})/u' => 1, // « Durandék Lille-ben »
            '/^a\s+(?:\p{Ll}*(?:k|gy|sz|zs|cs|ny|ty|ly|[őűöü]|[áé]im)|f[eé]rj|d[eé]d|testv|h[uú]g|s[oó]gor|vejem|ap[aá]m|fi(?:am|aim|ú)|meg|leg|t[aá]rs)/u' => 1,
            '/^(?:az? )?\p{Lu}[\p{L}-]{2,}ék\s*[?.!]?$|^az? \p{Lu}[\p{L}-]{2,}(?:ok|ek|ök|ák)\s*[?.!]?$/u' => 1], // « Durandék », « a Durandok » : rien d'autre dans la question
    ];
})();
