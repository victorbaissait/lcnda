<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/**
 * 🌐 « Poser une question » en finnois (contrat : LISEZMOI.md à côté).
 *
 * Ce que la langue a de particulier :
 *  - ni article ni genre, presque pas de prépositions : des fins collées au mot (« Lillessä » : à Lille, « Mazaudilla » : chez, à Mazaud), avec un
 *    « i » de liaison après une consonne (« Durand|i|n ») ; un nom étranger prend parfois une apostrophe (« Bordeaux'ssa ») ;
 *  - les consonnes alternent (« Turku » : « Turussa », « Mäki » : « Mäen », « Virtanen » : « Virtasen ») : `prepare` essaie les formes de base
 *    possibles et ne garde que celle que la base connaît ; la forme exacte de la base gagne toujours (« Martin », « Valentin ») ;
 *  - le possesseur vient avant, au génitif, et la chose possédée ne change pas : « Petrus Mazaudin lapset » ; « lapseni » : mes enfants
 *    (le singulier et le pluriel s'écrivent pareil) ; avoir se dit « chez X est » : « Petrus Mazaudilla on kaksi lasta » ;
 *  - « 1700-luvulla » (les années 1700) : le XVIIIe siècle ; « 1850-luvulla » : une décennie ; après un nombre, le singulier (au partitif) ;
 *  - des petits mots s'écrivent comme ceux d'autres langues (« on », « ei », « alle », « kun ») : ils sont lus dans `rules` ou `prepare`, jamais
 *    dans `words` ni `markers`, et ne changent donc pas la langue reconnue ; « ja » (et) est aussi un mot polonais : il compte pour les deux.
 *
 * `prepare` défait tout cela : chaque nom retrouve sa forme de base, précédée d'un mot repère inventé qui dit sa fin (zzin : dans, zzde : de,
 * zzavec : avec, zzles : la famille…), et « X:n lapset » devient « lapset zzde X ». `words` traduit ces repères.
 */
return (static function (): array {
    // ── la parenté. Un mot : « nominatif ; radical fort ; radical faible ; partitif ; génitifs pluriel ; partitif pluriel ; radical du pluriel » (sans accents)
    $base = [
        'lapsi' => 'lapse lapse lasta lasten,lapsien lapsia lapsi', 'poika' => 'poika poja poikaa poikien poikia poji', 'tytar' => 'tyttare tyttare tytarta tyttarien,tytarten tyttaria tyttari',
        'tytto' => 'tytto tyto tyttoa tyttojen tyttoja tytoi', 'vanhempi' => 'vanhempa vanhemma vanhempaa vanhempien,vanhempain vanhempia vanhemmi', 'isa' => 'isa isa isaa isien isia isi', 'aiti' => 'aiti aidi aitia aitien aiteja aidei',
        'ukki' => 'ukki uki ukkia ukkien ukkeja ukei', 'vaari' => 'vaari vaari vaaria vaarien vaareja vaarei', 'mummo' => 'mummo mummo mummoa mummojen mummoja mummoi', 'mummi' => 'mummi mummi mummia mummien mummeja mummei', 'mummu' => 'mummu mummu mummua mummujen mummuja mummui',
        'veli' => 'velje velje veljea veljien,veljesten veljia velji', 'sisko' => 'sisko sisko siskoa siskojen siskoja siskoi', 'sisar' => 'sisare sisare sisarta sisarien,sisarten sisaria sisari', 'sisarus' => 'sisarukse sisarukse sisarusta sisarusten,sisaruksien sisaruksia sisaruksi',
        'puoli' => 'puole puole puolta puolien,puolten puolia puoli', 'puoliso' => 'puoliso puoliso puolisoa puolisoiden,puolisojen puolisoita,puolisoja puolisoi', 'vaimo' => 'vaimo vaimo vaimoa vaimojen vaimoja vaimoi', 'mies' => 'miehe miehe miesta miesten,miehien miehia miehi', 'leski' => 'leske leske leskea leskien leskia leski',
        'seta' => 'seta seda setaa setien setia sedi', 'eno' => 'eno eno enoa enojen enoja enoi', 'tati' => 'tati tadi tatia tatien tateja tadei', 'serkku' => 'serkku serku serkkua serkkujen serkkuja serkui',
        'vavy' => 'vavy vavy vavya vavyjen vavyja vavyi', 'minia' => 'minia minia miniaa minioiden,miniojen minioita minioi', 'appi' => 'appe ape appea appien appia api', 'ukko' => 'ukko uko ukkoa ukkojen ukkoja ukoi', 'anoppi' => 'anoppi anopi anoppia anoppien anoppeja anopei', 'lanko' => 'lanko lango lankoa lankojen lankoja langoi', 'kaly' => 'kaly kaly kalya kalyjen kalyja kalyi',
        'kummi' => 'kummi kummi kummia kummien kummeja kummei', 'jalkelainen' => 'jalkelaise jalkelaise jalkelaista jalkelaisten,jalkelaisien jalkelaisia jalkelaisi', 'perillinen' => 'perillise perillise perillista perillisten,perillisien perillisia perillisi',
    ];
    // français => mots finnois : « début + mot » (« iso+isa » : isoisä) ; le premier sert de forme de base dans la question récrite
    $kin = [
        'enfants' => 'lapsi', 'fils' => 'poika', 'filles' => 'tytar tytto', 'petits-enfants' => 'lapsen+lapsi lasten+lapsi', 'petits-fils' => 'pojan+poika tyttaren+poika lapsen+poika', 'petites-filles' => 'pojan+tytar tyttaren+tytar lapsen+tytar pojan+tytto tyttaren+tytto lapsen+tytto',
        'arrière-petits-enfants' => 'lapsenlapsen+lapsi lastenlasten+lapsi lapsenlasten+lapsi', 'parents' => 'vanhempi', 'pères' => 'isa', 'mères' => 'aiti', 'grands-parents' => 'iso+vanhempi', 'grands-pères' => 'iso+isa ukki vaari', 'grands-mères' => 'iso+aiti mummo mummi mummu',
        'grands-pères paternels' => 'isan+isa', 'grands-pères maternels' => 'aidin+isa', 'grands-mères paternelles' => 'isan+aiti', 'grands-mères maternelles' => 'aidin+aiti',
        'arrière-grands-parents' => 'isoiso+vanhempi', 'arrière-grands-pères' => 'isoiso+isa', 'arrière-grands-mères' => 'isoiso+aiti', 'frères et sœurs' => 'sisarus', 'frères' => 'veli iso+veli pikku+veli', 'sœurs' => 'sisar sisko iso+sisko pikku+sisko', 'demi-frères et demi-sœurs' => 'puoli+sisarus',
        'demi-frères' => 'veli+puoli puoli+veli', 'demi-sœurs' => 'sisar+puoli sisko+puoli puoli+sisar puoli+sisko', 'conjoints' => 'puoliso avio+puoliso leski', 'mari' => 'avio+mies', 'épouse' => 'vaimo avio+vaimo',
        'oncles paternels' => 'seta', 'oncles maternels' => 'eno', 'tantes' => 'tati', 'neveux' => 'veljen+poika sisaren+poika siskon+poika sisarusten+poika sisaruksen+poika', 'nièces' => 'veljen+tytar sisaren+tytar siskon+tytar veljen+tytto sisaren+tytto siskon+tytto sisarusten+tytar sisaruksen+tytar',
        'neveux et nièces' => 'sisarusten+lapsi sisaruksen+lapsi veljen+lapsi sisaren+lapsi siskon+lapsi veljien+lapsi sisarten+lapsi siskojen+lapsi',
        'cousins germains' => 'serkku', 'cousins issus de germains' => 'pikku+serkku', "cousins issus d'issus de germains" => 'pikkupikku+serkku', 'beaux-parents' => 'appi+vanhempi', 'beaux-pères' => 'appi appi+ukko', 'belles-mères' => 'anoppi', 'beaux-frères' => 'lanko', 'belles-sœurs' => 'kaly', 'gendres' => 'vavy', 'belles-filles' => 'minia',
        'parrains et marraines' => 'kummi', 'parrains' => 'kummi+seta', 'marraines' => 'kummi+tati', 'filleuls' => 'kummi+lapsi kummi+poika kummi+tytto kummi+tytar', 'descendants' => 'jalkelainen', 'ancêtres' => 'esi+vanhempi esi-+isa esi+isa esi+aiti', 'héritiers' => 'perillinen',
    ];
    // toutes les formes : mot => [français, 0 seul ou 2 « à moi, à nous », fin : '' | 'n' génitif | 'l' chez | 's' de | 'k' vers | 'm' « -ni » (sujet ou possesseur)]
    $K = []; $mine = $alone = $words = [];
    foreach ($kin as $fr => $list) {
        foreach (explode(' ', $list) as $item) {
            [$pre, $w] = str_contains($item, '+') ? explode('+', $item) : ['', $item];
            [$S, $W, $part, $genpl, $partpl, $P] = explode(' ', $base[$w]); $F = [];
            foreach (["$w" => '', "{$W}n" => 'n', $part => '', "{$W}ssa" => '', "{$W}sta" => 's', "{$W}lla" => 'l', "{$W}lta" => 's', "{$W}lle" => 'k', "{$S}na" => '', "{$W}t" => '', "{$P}ssa" => '', "{$P}sta" => 's', "{$P}lla" => 'l', "{$P}lta" => 's', "{$P}lle" => 'k'] as $f => $c) { $F[] = [$f, 0, $c]; }
            foreach (explode(',', $partpl) as $f) { $F[] = [$f, 0, '']; $F[] = ["{$f}ni", 2, '']; $F[] = ["{$f}mme", 2, '']; }
            foreach (explode(',', $genpl) as $f) { $F[] = [$f, 0, 'n']; $F[] = [substr($f, 0, -1) . 'ni', 2, 'n']; $F[] = [substr($f, 0, -1) . 'mme', 2, 'n']; }
            foreach (['ni', 'mme'] as $my) { array_push($F, ["{$S}{$my}", 2, 'm'], ["{$part}{$my}", 2, '']); foreach ([$W, $P] as $s) { array_push($F, ["{$s}ssa{$my}", 2, ''], ["{$s}sta{$my}", 2, 's'], ["{$s}lla{$my}", 2, 'l'], ["{$s}lta{$my}", 2, 's'], ["{$s}lle{$my}", 2, 'k']); } }
            foreach ($F as [$f, $p, $c]) { $K[$pre . $f] ??= [$fr, $p, $c]; $words[$p ? "mes {$fr}" : $fr][$pre . $f] = true; }
            $mine[$fr] ??= "{$pre}{$S}ni"; $alone[$fr] ??= "{$pre}{$W}t";
        }
    }
    $K['mieheni'] = $K['miehemme'] = ['mari', 2, 'm']; // « mieheni vanhemmat » : mon mari
    $words = array_map(static fn($x) => implode(' ', array_keys($x)), $words);
    foreach (['ma mère' => 'aitini', 'mon père' => 'isani', 'ma femme' => 'vaimoni', 'mon mari' => 'aviomieheni mieheni'] as $fr => $x) { $words = [$fr => $x] + $words; } // un seul : au singulier

    // ── les lieux : français => nom finnois (leurs fins sont retirées par `prepare`)
    $places = [
        'France' => 'ranska', 'Bretagne' => 'bretagne', 'Normandie' => 'normandia', 'Bourgogne' => 'burgundi bourgogne', 'Picardie' => 'picardie pikardia', 'Flandre' => 'flanderi', 'Alsace' => 'elsass alsace', 'Lorraine' => 'lothringen lorraine', 'Savoie' => 'savoiji savoie',
        'Corse' => 'korsika', 'Provence' => 'provence', 'Champagne' => 'champagne', 'Auvergne' => 'auvergne', 'Gascogne' => 'gascogne', 'Paris' => 'pariisi', 'Lille' => 'lille', 'Lyon' => 'lyon', 'Marseille' => 'marseille', 'Strasbourg' => 'strasbourg', 'Dunkerque' => 'dunkerque', 'Nice' => 'nizza',
        'Bruxelles' => 'bryssel', 'Anvers' => 'antwerpen', 'Belgique' => 'belgia', 'Allemagne' => 'saksa', 'Espagne' => 'espanja', 'Italie' => 'italia', 'Suisse' => 'sveitsi', 'Angleterre' => 'englanti', 'Écosse' => 'skotlanti', 'Irlande' => 'irlanti', 'Pologne' => 'puola', 'Algérie' => 'algeria',
        'Pays-Bas' => 'hollanti alankomaat alankomai', 'Luxembourg' => 'luxemburg', 'Portugal' => 'portugali', 'Hongrie' => 'unkari', 'Autriche' => 'itavalta', 'Vienne' => 'wien', 'Finlande' => 'suomi', 'Suède' => 'ruotsi', 'Norvège' => 'norja', 'Danemark' => 'tanska', 'Estonie' => 'viro',
        'Russie' => 'venaja', 'Carélie' => 'karjala', 'Ukraine' => 'ukraina', 'République tchèque' => 'tsekki', 'Slovaquie' => 'slovakia', 'Roumanie' => 'romania', 'Serbie' => 'serbia', 'Croatie' => 'kroatia', 'États-Unis' => 'yhdysvallat yhdysvalloi amerikka', 'Canada' => 'kanada',
        'Rome' => 'rooma', 'Londres' => 'lontoo', 'Berlin' => 'berliini', 'Varsovie' => 'varsova', 'Prague' => 'praha', 'Stockholm' => 'tukholma', 'Copenhague' => 'koopenhamina',
    ];
    $abroad = array_flip(explode(' ', implode(' ', $places)));

    // ── les fins d'un nom propre => mot repère ('' : la fin n'apprend rien) : au singulier, puis au pluriel (la famille)
    $single = ['ssa' => 'zzin', 'sta' => 'zzde', 'lla' => 'zzla', 'lta' => 'zzde', 'lle' => 'zzlle', 'ksi' => '', 'tta' => '', 'na' => '', 'n' => 'zzn', 't' => 'zzles', 'ta' => '', 'a' => ''];
    $many = ['eissa', 'eista', 'eilla', 'eilta', 'eille', 'eina', 'eita', 'eiden', 'eja', 'oissa', 'oista', 'oilla', 'oita', 'oiden', 'oja', 'issa', 'ista', 'illa', 'ilta', 'ille', 'iden', 'ien', 'jen', 'ten', 'ina', 'ia', 'ja', 'i'];
    // les formes de base possibles d'un radical : « durandi » → durand, « virtase » → virtanen, « turu » → turku, « mae » → maki, « lahde » → lahti
    $bases = static function (string $s): array {
        $o = [$s]; $v = [$s];
        if (str_ends_with($s, 'i')) { $o[] = substr($s, 0, -1); }
        if (preg_match('/([aeiouy])\1$/', $s)) { $o[] = substr($s, 0, -1); }
        if (str_ends_with($s, 'kse')) { $o[] = substr($s, 0, -3) . 's'; }
        if (preg_match('/^(.+)se?$/', $s, $m)) { $o[] = $m[1] . 'nen'; }
        if (str_ends_with($s, 'e')) { $o[] = $v[] = substr($s, 0, -1) . 'i'; }
        foreach ($v as $x) {
            $c = substr($x, 0, -1); $e = substr($x, -1);
            foreach (['ng' => 'nk', 'nn' => 'nt', 'll' => 'lt', 'rr' => 'rt', 'mm' => 'mp', 'd' => 't', 'v' => 'p', 'k' => 'kk', 'p' => 'pp', 't' => 'tt', 'r' => 'rk', 'l' => 'lk', 'h' => 'hk'] as $weak => $strong) { if (str_ends_with($c, $weak)) { $o[] = substr($c, 0, -strlen($weak)) . $strong . $e; } }
            if (preg_match('/[aeiouy]{2}$/', $x)) { $o[] = "{$c}k{$e}"; }
        }
        return array_unique($o);
    };

    // ── les nombres en lettres
    $numbers = ['kaksi' => 2, 'kolme' => 3, 'nelja' => 4, 'viisi' => 5, 'kuusi' => 6, 'seitseman' => 7, 'kahdeksan' => 8, 'yhdeksan' => 9]; $units = ['yksi' => 1] + $numbers;
    foreach ($units as $w => $n) { $numbers["{$w}toista"] = 10 + $n; if ($n > 1) { $numbers["{$w}kymmenta"] = 10 * $n; foreach ($units as $u => $k) { $numbers["{$w}kymmenta{$u}"] = 10 * $n + $k; } } }
    $numbers += ['kymmenen' => 10, 'sata' => 100, 'kahden' => 2, 'kahta' => 2, 'kolmen' => 3, 'kolmea' => 3, 'neljan' => 4, 'viiden' => 5, 'kuuden' => 6, 'kymmenta' => 10];

    // ── les époques, lues par `prepare` avant les noms : repère => [français, motif]
    $eras = [
        'zzgrandeguerre' => ['la grande guerre', '(?:ensimmai(?:nen|sen|sessa|sesta|sta)|1\.?|i) maailmanso(?:ta|taa|dan|dassa|dasta)'], 'zzsecondeguerre' => ['la seconde guerre mondiale', '(?:toi(?:nen|sen|sessa|sesta|sta)|2\.?|ii) maailmanso(?:ta|taa|dan|dassa|dasta)|(?:talvi|jatko)so(?:ta|taa|dan|dassa|dasta)'],
        'zzguerrede' => ['la guerre de 1870', '(?:vuoden 1870(?:[-–]1871|[-–]71)?|ranskan[- –]+preussin|preussin[- –]+ranskan|ranskan[- –]+saksan|saksan[- –]+ranskan) so(?:ta|taa|dan|dassa|dasta)'], 'zzguerrealgerie' => ["la guerre d'algérie", 'algerian so(?:ta|taa|dan|dassa|dasta)'],
        'zzrevolution' => ['la révolution française', '(?<!venajan )(?:ranskan (?:suur(?:i|en|essa|ta) )?|suur(?:i|en) ranskan |vuoden 1789 )?vallankumou(?:s|sta|ksen|ksessa|ksesta)'], 'zzempire' => ['le premier empire', '(?:ranskan )?ensimmai(?:nen|sen|sessa|sta) keisarikun(?:ta|taa|nan|nassa)|napoleonin (?:sodat|sotien|sodissa|sotia|aika|ajan|aikana|aikakausi|aikakauden)'],
        'zzcommune' => ['la commune de paris', 'pariisin kommuuni(?:n|ssa|a)?'], 'zzgrippe' => ['la grippe espagnole', 'espanjantau(?:ti|din|tia|tiin|dissa|dista)'], 'zzepoque' => ['la belle époque', 'belle epoque(?:n|a)?'],
    ];
    $months = 'tammi helmi maalis huhti touko kesa heina elo syys loka marras joulu';

    // ── les métiers (clés de QI_OCC), au nominatif : le reste est fabriqué ([singulier, pluriel] selon la fin du mot)
    $decl = [
        'mies' => ['mies miehen miehena miesta', 'miehet miehia miesten miehien miehina miehista'], 'poika' => ['poika pojan poikana poikaa', 'pojat poikia poikien poikina pojista'], 'tytto' => ['tytto tyton tyttona tyttoa', 'tytot tyttoja tyttojen tyttoina tytoista'],
        'seppa' => ['seppa sepan seppana seppaa', 'sepat seppia seppien seppina sepista'], 'piika' => ['piika piian piikana piikaa', 'piiat piikoja piikojen piikoina piioista'], 'renki' => ['renki rengin renkina renkia', 'rengit renkeja renkien renkeina rengeista'], 'pappi' => ['pappi papin pappina pappia', 'papit pappeja pappien pappeina papeista'],
        'kokki' => ['kokki kokin kokkina kokkia', 'kokit kokkeja kokkien kokkeina kokeista'], 'herra' => ['herra herran herrana herraa', 'herrat herroja herrojen herroina herroista'], 'paimen' => ['paimen paimenen paimenena paimenta', 'paimenet paimenia paimenten paimenien paimenina paimenista'],
        'nen' => ['nen sen sena sta', 'set sia sten sien sina sista'], 'as' => ['as aan aana asta', 'aat aita aiden aina aista'], 'ja' => ['ja jan jana jaa', 'jat jia joita jien joiden jina joina jista joista'], 'lo' => ['lo lon lona loa', 'lot loita loiden loina loista'], 'i' => ['i in ina ia', 'it eita eja ien eiden eina eista'],
    ];
    $occ = [
        'boulanger' => 'leipuri leipurimestari', 'meunier' => 'myllari', 'tisserand' => 'kankuri kutoja', 'laboureur' => 'talonpoika kyntomies kyntaja talollinen', 'cultivateur' => 'maanviljelija viljelija', 'journalier' => 'paivatyolainen paivalainen paivamies',
        'forgeron' => 'seppa seppamestari', 'menuisier' => 'puuseppa nikkari', 'charpentier' => 'kirvesmies timpuri', 'cordonnier' => 'suutari', 'tailleur' => 'raatali', 'notaire' => 'notaari', 'cure' => 'kirkkoherra', 'pretre' => 'pappi', 'instituteur' => 'opettaja kansakoulunopettaja koulumestari',
        'marin' => 'merimies', 'pecheur' => 'kalastaja', 'mineur' => 'kaivosmies kaivostyolainen', 'soldat' => 'sotilas sotamies', 'militaire' => 'ammattisotilas upseeri', 'gendarme' => 'santarmi', 'couturière' => 'ompelija', 'domestique' => 'palvelija renki', 'servante' => 'piika palvelustytto',
        'vigneron' => 'viininviljelija viinitarhuri', 'berger' => 'paimen lammaspaimen', 'marchand' => 'kauppias', 'negociant' => 'tukkukauppias', 'aubergiste' => 'majatalonpitaja', 'cabaretier' => 'kapakoitsija', 'boucher' => 'teurastaja lihakauppias', 'charcutier' => 'makkarantekija', 'charron' => 'vaununtekija pyorantekija',
        'maçon' => 'muurari', 'sabotier' => 'puukengantekija', 'tonnelier' => 'tynnyrintekija', 'fileuse' => 'kehraaja', 'dentellière' => 'pitsinnyplaaja', 'brasseur' => 'oluenpanija panimomestari', 'épicier' => 'sekatavarakauppias rohdoskauppias', 'médecin' => 'laakari', 'chirurgien' => 'kirurgi valskari',
        'sage-femme' => 'katilo', 'nourrice' => 'imettaja', 'cheminot' => 'rautatielainen', 'ouvrier' => 'tyolainen tyomies tehdastyolainen', 'employé' => 'toimihenkilo virkailija konttoristi', 'commerçant' => 'puotinpitaja pikkukauppias', 'propriétaire' => 'maanomistaja tilanomistaja omistaja', 'rentier' => 'koroillaelaja',
        'fermier' => 'vuokraviljelija', 'métayer' => 'torppari osaviljelija', 'bûcheron' => 'metsuri hakkuumies', 'charbonnier' => 'hiilenpolttaja', 'serrurier' => 'lukkoseppa', 'horloger' => 'kelloseppa', 'orfèvre' => 'kultaseppa hopeaseppa', 'peintre' => 'maalari taidemaalari', 'potier' => 'savenvalaja',
        'tanneur' => 'nahkuri', 'cordier' => 'koydenpunoja', 'bourrelier' => 'satulaseppa valjasseppa', 'tuilier' => 'tiilentekija tiilenlyoja', 'carrier' => 'kivenhakkaaja louhosmies', 'verrier' => 'lasinpuhaltaja', 'garde' => 'metsanvartija vartija', 'facteur' => 'postinkantaja kirjeenkantaja',
        'douanier' => 'tullimies tullivirkailija', 'maire' => 'pormestari kunnanjohtaja', 'chapelier' => 'hatuntekija hattumaakari', 'drapier' => 'verkakauppias', 'mercier' => 'lyhyttavarakauppias', 'teinturier' => 'varjari', 'blanchisseuse' => 'pyykkari pesijatar', 'lingère' => 'liinaompelija', 'repasseuse' => 'silittaja',
        'cuisinier' => 'kokki keittaja', 'jardinier' => 'puutarhuri', 'vacher' => 'karjapaimen lehmipaimen karjakko', 'charretier' => 'kuormakuski', 'voiturier' => 'ajuri', 'batelier' => 'lautturi proomumies', 'matelot' => 'matruusi', 'capitaine' => 'kapteeni',
    ];
    $occMany = [];
    foreach ($occ as $fr => $list) {
        $forms = [];
        foreach (explode(' ', $list) as $w) {
            $x = [[$w], []];
            if (preg_match('/(?:jatar|karjakko)$/', $w)) { $x = $w === 'karjakko' ? [['karjakko', 'karjakon', 'karjakkona'], ['karjakot', 'karjakkoja', 'karjakoita', 'karjakkojen', 'karjakkoina']] : [['pesijatar', 'pesijattaren', 'pesijattarena'], ['pesijattaret', 'pesijattaria', 'pesijattarien', 'pesijattarina']]; }
            else { foreach ($decl as $end => $two) { if (str_ends_with($w, (string) $end)) { $h = substr($w, 0, -strlen((string) $end)); foreach ([0, 1] as $k) { $x[$k] = array_map(static fn($e) => $h . $e, explode(' ', $two[$k])); } break; } } }
            array_push($forms, ...$x[0], ...$x[1]); array_push($occMany, ...$x[1]);
        }
        $occ[$fr] = implode('|', $forms);
    }
    $occRe = '/^(?:' . implode('|', $occ) . ')$/';

    // ── les mots seuls
    $words += [
        '' => 'minun meidan nimi nimen nimeltaan asti saakka tiedossa tunnettu tunnetut tunnettuja olevat olevia oleva ole olisivat olla ollut olleet kotoisin peraisin nimisia sukupuussa sukupuussani sukupuun tietokannassa tietokannan alussa lopussa puolivalissa siita niista tyoskenteli tyoskentelivat toimi toimivat muutti muuttivat muuttanut muuttaneet jasenet jasenia',
        'qui' => 'kuka ketka keita kenen keta kenelle kenelta keiden kenella keilla joka jotka jonka joiden jota joita joilla jolla joilta jolta', 'quels' => 'mika mitka mita minka mitkaan millainen millaisia kummat', 'quand' => 'milloin koska', 'où' => 'missa mista mihin minne', 'comment' => 'miten kuinka', 'pourquoi' => 'miksi',
        'était' => 'oli', 'étaient' => 'olivat', 'aurait' => 'olisi', 'est-ce que' => 'onko ovatko oliko olivatko', 'et' => 'seka', 'ou' => 'tai', 'pas' => 'eivat', 'jamais' => 'koskaan ikina', 'mais' => 'mutta', 'sauf' => 'paitsi', 'sans' => 'ilman vailla',
        'avant' => 'ennen', 'après' => 'jalkeen', 'depuis' => 'lahtien alkaen', 'pendant' => 'aikana aikoina zzpendant', 'pour' => 'varten',
        'entre' => 'zzentre', '⟨IN⟩' => 'zzin', 'de' => 'zzde', 'les' => 'zzles', 'avec' => 'zzavec kanssa', 'mon lien avec' => 'zzmonlien', 'lien entre' => 'zzlien', 'prénommés' => 'zzprenom', 'mort pour la France' => 'zzmpf',
        'moi' => 'mina minua minut minulle minulla minulta minusta', 'tous' => 'kaikki kaikkien kaikkia jokainen',
        'femmes' => 'nainen naiset naisia naisten naisen naista naisilla naisista', 'hommes' => 'mies miehet miehia miesten miehen miesta miehilla miehista', 'personnes' => 'henkilo henkilot henkiloita henkiloiden henkiloa henkilon henkiloista ihminen ihmiset ihmisia ihmisten ihmista ihmisista',
        'né' => 'syntynyt syntyneet syntyneita syntyneiden syntyneen syntyneista syntyi syntyivat syntynytta', 'baptisé' => 'kastettu kastetut kastettuja kastettujen kastettiin', 'marié' => 'avioitunut avioituneet avioituneita avioituneiden avioitui avioituivat avioiduttiin naimisissa naimisiin vihitty vihityt vihittyja vihittiin',
        'mort' => 'kuollut kuolleet kuolleita kuolleiden kuolleen kuolleista kuoli kuolivat menehtynyt menehtyneet menehtyi menehtyivat vainaja vainajat vainajia', 'inhumé' => 'haudattu haudatut haudattuja haudattujen haudattiin',
        'vivaient' => 'asui asuivat asunut asuneet asuneita asuneiden asuva asuvat', 'vivait' => 'eli elivat elanyt elaneet elaneita',
        'mariage' => 'avioliitto avioliitot avioliittoja avioliiton haat haita vihkiminen vihkimiset', 'naissance' => 'syntyma syntymat syntymia', 'décès' => 'kuolema kuolemat kuolemia kuoleman kuolemantapaukset kuolemantapauksia', 'baptême' => 'kaste kasteet', 'inhumation' => 'hautaus hautajaiset hautauksia',
        'date' => 'paivamaara paivamaarat', 'année' => 'vuosi vuodet vuosia', 'âge' => 'ika ian ikaa', 'mois' => 'kuukausi kuukaudet kuukausina', 'jour' => 'paiva paivana paivat', 'siècle' => 'vuosisata vuosisadan vuosisadalla', 'aujourd’hui' => 'tanaan nykyaan', 'maintenant' => 'nyt',
        'animaux' => 'elain elainta elaimen elainten elaimet elaimia elaimista lemmikki lemmikit lemmikkeja elaimeni lemmikkini', 'lien' => 'sukulaisuus sukulaisuussuhde sukua sukulainen sukulaiset sukulaisia sukulaiseni', 'famille' => 'perhe perheet perheen perheita suku suvut suvun', 'couple' => 'pariskunta pariskunnat pariskuntia',
        'métiers' => 'ammatti ammatit ammatteja ammattien ammatin', 'lieux' => 'paikka paikat paikkoja paikkakunta paikkakunnat', 'communes' => 'kunta kunnat kaupunki kaupungit kaupungissa kyla kylat pitaja pitajat', 'saisons' => 'vuodenaika vuodenajat',
        'doublons' => 'kaksoiskappale kaksoiskappaleet kaksoiskappaleita duplikaatti duplikaatit duplikaatteja', 'adultes' => 'aikuinen aikuiset aikuisten aikuisia aikuisena', 'premier' => 'ensimmainen ensimmaisen ensimmaisena', 'plus' => 'enemman', 'moins' => 'vahemman', 'jeune' => 'nuori nuoret nuorena', 'vieux' => 'vanha vanhat vanhana',
        'paternels' => 'isanpuoleinen isanpuoleiset', 'maternels' => 'aidinpuoleinen aidinpuoleiset',
    ];
    foreach ($eras as $mark => [$fr]) { $words[$fr] = $mark; }

    // ── les mots repères (ceux de `words` comptent déjà) : les mots des tournures de `rules` que seul le finnois écrit ainsi
    $markers = 'viimeistaan aikaisintaan yhteiset paivamaaravirheet paivamaaravirheita vauvoina vauvana imevaisina imevaisena lapsina nuorina ulkopuolella ulkomailla muualla isoisoisovanhemmat isoisoisovanhempani isoisoisovanhempien isoisoisoisa isoisoisoisani isoisoisoaiti isoisoisoaitini perheenjasen perheenjasenet perheenjasenia kuka ketka kenen keta kenella kenelle keilla mika mitka mita minka missa mista mihin minne milloin miten kuinka miksi monta montako paljonko keita moniko moni monetko onko ovatko oliko olivatko ovat oli olivat olisi olen olenko olemme eivat minun minulla minulle minua meidan samana kuin sukulaisuuteni ja'
        . ' syntynyt syntyneet syntyneita syntyi syntyivat syntynytko kuollut kuolleet kuolleita kuoli kuolivat kuollessaan kuollessa kuolinhetkella kuolinhetkellaan kuolemansa menehtyi menehtyneet kaatui kaatuivat kaatunut kaatuneet kaatuneita kaatuneiden kaatuessaan sodassa sodissa rintamalla taistelussa taisteluissa sankarivainajat sankarivainajia sotavainajat uhrit menetti henkensa surmansa'
        . ' avioitui avioituivat avioitunut avioituneet avioituessaan avioituessa avioiduttiin naimisissa naimisiin mennyt menneet menivat mennessaan mennessa mentiin vihittiin vihitty vihittaessa vihkimishetkella haissaan haapaivanaan avioliiton avioliittoa avioliittoja solmi solmivat solmiessaan solmittiin puolisoiden aviopuolisoiden valilla valiset morsian sulhanen'
        . ' vuonna vuoden vuotta vuosien vuosina vuodesta vuoteen vuotena vuotias vuotiaat vuotiaana vuotiaina vuotiaita vuotiaaksi vuotiaiden luvulla luvun luvulta luvut luku vuosisadalla vuosisadan ennen jalkeen lahtien alkaen mennessa valissa valisena noin suunnilleen tienoilla paikkeilla aikoihin vaiheilla'
        . ' ikainen ikaiset ikaisena ikaisina ikaisia iassa ikavuotta vanha vanhana vanhoina vanhaksi vanhimpana vanhimmaksi vanhin vanhimmat varhaisin varhaisimmat kaukaisin nuorin nuorimpana nuorimmat pisimpaan pitkaikaisin pitkaikaisimmat pisin pisimman kauimmin lyhyin myohimmin kauan pitkaan ikaero suurin suurimmat eniten enimmat useimmin'
        . ' keskimaarin keskimaarainen keskimaaraisen keskiarvo keskiika mediaani mediaani-ika kuolinika elinika avioitumisika vihkimisika naimaika lapsiluku lapsimaara syntyessa saatiin yleisimmat yleisimpia yleisin tavallisimmat tavallisimpia tavallisin suosituimmat suosituimpia suosituin kaytetyimmat'
        . ' etunimi etunimet etunimia etunimien sukunimi sukunimet sukunimia sukunimien nimet miehennimet naisennimet nimiset niminen nimisia koki kokivat kokenut kokeneet selvisi selvisivat muut paitsi ilman puuttuu puuttuvat puuttuva puuttuvia tuntematon tuntemattomat tuntemattomia tunneta tiedeta merkitty'
        . ' kuolinpaivaa kuolinpaiva kuolinpaivat kuolinaika kuolinaikaa kuolinvuosi kuolinvuotta kuolintiedot kuolintietoja kuolinpaikka kuolinpaikat syntymapaiva syntymapaivaa syntymapaivat syntymapaivana syntymapaivanani syntymaaika syntymaaikaa syntymavuosi syntymavuotta syntymapaikka syntymapaikat syntymatiedot vihkipaiva vihkipaivaa vihkiaika vihkiaikaa haapaiva haapaivaa'
        . ' lahde lahteet lahdetta lahteita lahdeviitetta lahdeviitteita lahteettomat lahteeton ammattia ammattiaan ammatiton ammatittomat ammatittomia lapseton lapsettomat lapsettomia naimaton naimattomat naimattomia vanhapiika vanhatpiiat vanhapoika vanhatpojat poikamies poikamiehet uudelleen uudestaan uusiin kahdesti useasti kertaa kerran'
        . ' elossa hengissa elavat elavia elossaolevat viela edelleen taytti tayttivat tayttaneet vahintaan ainakin enintaan korkeintaan tasan tarkalleen tasmalleen enemman vahemman useampi useampia yli sai saivat saanut saaneet lapsia kuukautena kuussa kuukaudessa kuukausina vuodenaikana vuodenaikaan'
        . ' asiakirjat asiakirjoja asiakirja todistukset todistuksia merkinnat merkintoja dokumentit etsia etsisin etsin hakea haen kannattaa pitaisi kerro kertokaa tiedat tiedetaan tiedamme nayta luettele luettelo listaa etsi hae pariskunnalla pariskuntaa pariskunnilla kohti kohden perhetta perheessa perheissa perheella lapsirikkain'
        . ' puolelta puoleiset puolisukua sukulaisuussuhde sukua suoria tietokannassa sukupuussa sukupuussani puussa';
    $spoken = array_flip(explode(' ', $markers)); $spoken += array_flip(explode(' ', implode(' ', $words)));

    /* ═════ les tournures, des plus précises aux plus courtes ═════ */
    $rules = static function (string $Y, string $N, string $months) use ($K): array {
        $who = '(?:(?:kuka|ketka|joka|jotka) )?'; $on = '(?:(?:on|ovat|oli|olivat) )?'; $y = '(?:vuonna |vuotena |v\.? ?)?'; $h = '(?: (?:on|oli|olivat|ovat))?';
        $born = "(?:{$on}(?:syntynyt|syntyneet)|syntyi|syntyivat|syntyneita)"; $died = "(?:{$on}(?:kuollut|kuolleet|menehtynyt|menehtyneet)|kuoli|kuolivat|kuolleita|menehtyi|menehtyivat)"; $fell = "(?:{$on}(?:kaatunut|kaatuneet)|kaatui|kaatuivat|kaatuneita|kaatuneiden)";
        $wed = "(?:{$on}(?:avioitunut|avioituneet|(?:mennyt|menneet) naimisiin|naimisiin (?:mennyt|menneet))|avioitui|avioituivat|(?:meni|menivat) naimisiin|naimisiin (?:meni|menivat)|(?:solmi|solmivat) avioliiton)"; $front = '(?:sodassa|sodissa|rintamalla|taistelussa|taisteluissa|sotatoimissa)';
        $most = '(?:kaikista |kaikkein )?'; $how = '(?:montako|kuinka monta|miten monta|monta|paljonko|kuinka paljon)'; $x = "(?:minka ?ikai(?:nen|set|sena|sina|sia)|(?:kuinka|miten) vanh(?:a|at|ana|oina|oja))"; $when1 = '(?:ensimmaisen lapsen(?:sa)? (?:syntyessa|syntyman aikaan|syntymahetkella|saadessa(?:an)?|syntyman hetkella))';
        // « sans … » : « ilman kuolinpäivää », « joilta puuttuu kuolinpäivä », « joiden kuolinpäivää ei tunneta », « kuolinpäivä tuntematon » ($n : nominatif, $p : partitif)
        $none = static fn(string $n, string $p): string => "(?:ilman|vailla) (?:tunnettu(?:a|ja) |tarkkaa |mitaan |merkittya )?(?:{$p})|(?:(?:joilta|jolta|kenelta|keilta|joilla|jolla|kenella|keilla) )?(?:puuttuu|puuttuvat|ei ole|ei ollut|ei ole ollut|eivat ole) (?:tunnettu(?:a|ja) |lainkaan |mitaan )?(?:{$n}|{$p})"
            . "|(?:(?:joiden|jonka|kenen|keiden) )?(?:{$n}|{$p}) (?:puuttuu|puuttuvat|(?:on|ovat) (?:tuntematon|tuntemattomat|tuntemattomia)|tuntematon|tuntemattomat|ei tunneta|ei ole tiedossa|eivat ole tiedossa|ei tiedeta|ei ole merkitty)|(?:puuttuva|puuttuvat|tuntematon|tuntemattomat) (?:{$n})";
        $R = [
            // les dates qui se contredisent : « ristiriitaiset päivämäärät », « Ketkä kuolivat ennen syntymäänsä? »
            ['(?:ristiriitai(?:nen|set|sia)|mahdoton|mahdotto(?:mat|mia)|virheelli(?:nen|set|sia)|epajohdonmukai(?:set|sia)|epauskottav(?:at|ia)|vaar(?:at|ia)) (?:paivamaara(?:t)?|paivamaaria|ajat|aikoja|syntymaajat|kuolinajat)|paivamaaravirhe(?:et|ita)|virhe(?:et|ita) paivamaarissa|ristiriitaisuu(?:det|ksia)(?: paivamaarissa)?', 'dates incohérentes'],
            ["{$died} ennen (?:omaa )?syntymaansa|ennen (?:omaa )?syntymaansa {$who}{$died}", 'mort avant sa naissance'], ["{$wed} ennen (?:omaa )?syntymaansa|ennen (?:omaa )?syntymaansa {$who}{$wed}", 'marié avant sa naissance'],
            // « Missä syntyi eniten ihmisiä? », « Kuka esivanhemmistani syntyi ensimmäisenä? », avant « eniten »
            ['(?:missa|milla paikkakunnalla)(?: (?:kaupungissa|kunnassa|pitajassa|kylassa|paikassa))? (?:(?:syntyi|syntyivat|synnyttiin|on syntynyt) (?:kaikkein )?(?:eniten|useimmin)(?: (?:ihmisia|lapsia|henkiloita))?|(?:kaikkein )?(?:eniten|useimmin)(?: (?:ihmisia|lapsia|henkiloita))? (?:syntyi|synnyttiin|on syntynyt))', 'les lieux de naissance les plus fréquents'],
            ['(?:missa|milla paikkakunnalla)(?: (?:kaupungissa|kunnassa|pitajassa|kylassa|paikassa))? (?:(?:kuoli|kuolivat|kuoltiin|on kuollut) (?:kaikkein )?(?:eniten|useimmin)(?: (?:ihmisia|henkiloita))?|(?:kaikkein )?(?:eniten|useimmin)(?: (?:ihmisia|henkiloita))? (?:kuoli|kuoltiin|on kuollut))', 'les lieux de décès les plus fréquents'],
            ['(?:kuka|ketka|mika) (?:zzde )?(?:minun )?esi(?:vanhe|-?isi|-?isa)[a-z]* (?:on |ovat )?(?:syntyi|syntyivat|syntynyt|syntyneet|eli|elivat) (?:kaikkein )?(?:ensimmaisena|ensin|varhaisimmin|aikaisimmin)', "quel est l'ancêtre le plus ancien"],
            ['(?:milloin|koska)(?= (?:(?:eniten|useimmin) )?(?:kuoltiin|kuoli|kuolivat|synnyttiin|syntyi|syntyivat|avioiduttiin|mentiin|vihittiin|solmittiin) (?:naimisiin )?(?:eniten|useimmin|yleisimmin))', 'en quel mois'], // « Milloin kuoltiin eniten? »
            ["{$who}(?:{$born} )?samana (?:paivana|syntymapaivana) kuin mina(?:kin)?(?: {$born})?|{$who}(?:{$born} )?(?:minun )?kanssani samana paivana(?: {$born})?|{$who}(?:{$born} )?samana paivana (?:minun )?kanssani(?: {$born})?|{$who}(?:{$born} )?(?:minun )?syntymapaivanani(?: {$born})?|(?:kenella|keilla|joilla|jolla)(?: on)? sama syntymapaiva kuin minulla", 'qui est né le même jour que moi'],
            ['samana (?:paivana|syntymapaivana) (?:kuin|zzavec)', 'le même jour que'], ['zzavec ((?:\x{E000}. ?)+)(?<= )samana paivana', 'le même jour que $1'],
            // les moyennes, avant « minkä ikäinen »
            ["(?:keskimaarainen ika|keski-?ika) {$when1}|ensisynnyttajien (?:keski-?ika|keskimaarainen ika)|keskimaarainen (?:ensi)?synnytysika|{$x} (?:keskimaarin )?(?:saatiin|saivat|saatiin keskimaarin) ensimmainen lapsi(?:nsa)?", 'âge moyen au premier enfant'],
            ["(?:keskimaarainen|tavallinen) (?:avioitumis|vihkimis|naima|avioliitto|haa)ika|(?:keskimaarainen ika|keski-?ika) (?:avioituessa|naimisiin mennessa|vihittaessa|vihkimishetkella|haissa|avioliiton solmimishetkella|avioliittoa solmittaessa)|(?:avioitumis|vihkimis)ian keskiarvo|{$x} (?:keskimaarin )?(?:avioiduttiin|mentiin naimisiin|mentiin keskimaarin naimisiin)(?: keskimaarin)?", 'âge moyen au mariage'],
            ["(?:keskimaarainen|tavallinen) (?:kuolin|elin)ika|(?:kuolin|elin)ian keskiarvo|(?:keskimaarainen ika|keski-?ika) (?:kuollessa|kuolinhetkella|kuoleman hetkella)|(?:odotettavissa oleva |odotettu )?elinika|{$x} (?:keskimaarin )?kuoltiin(?: keskimaarin)?", 'âge moyen au décès'],
            ['keskimaarainen (?:lapsiluku|lapsimaara|lasten (?:maara|lukumaara))|lasten keskimaarainen (?:maara|lukumaara)|lapsiluvun keskiarvo', "nombre moyen d'enfants"], ['mediaani-?ika|ian mediaani', 'âge médian'], ['keskimaarainen ika|keski-?ika|ian keskiarvo', 'âge moyen'],
            // morts bébés, enfants, jeunes : des âges que le moteur connaît
            ['vauvoina|vauvana|vauva-?iassa|imevai(?:sina|sena|sikaisina|sikaisena|siassa)|vastasyntyne(?:ina|ena)', 'avant 1 ans'], ['pikkulaps(?:ina|ena)', 'avant 7 ans'], ['lapsina|lapsena|lapsuudessa(?:an)?|lapsi-?iassa|alaikais(?:ina|ena)', 'avant 18 ans'],
            ["{$died} (?:hyvin )?(?:nuorena|nuorina)|(?:hyvin )?(?:nuorena|nuorina) {$died}", 'mort le plus jeune'], ["{$wed} (?:hyvin )?(?:nuorena|nuorina)|(?:hyvin )?(?:nuorena|nuorina) {$wed}|(?:meni|menivat) (?:hyvin )?(?:nuorena|nuorina) naimisiin", "s'est marié le plus jeune"],
            // « Kuka oli nuorin kuollessaan? », avant « kuollessaan »
            ["(?:(?:kuka|ketka) )?{$on}{$most}(?:nuorin|nuorimmat) (?:kuollessaan|kuolinhetkella(?:an)?)", 'qui est mort le plus jeune'], ["(?:(?:kuka|ketka) )?{$on}{$most}(?:vanhin|iakkain|vanhimmat) (?:kuollessaan|kuolinhetkella(?:an)?)", 'qui a vécu le plus longtemps'],
            ["(?:(?:kuka|ketka) )?{$on}{$most}(?:nuorin|nuorimmat) (?:avioituessaan|(?:naimisiin )?mennessaan(?: naimisiin)?)", "qui s'est marié le plus jeune"], ["(?:(?:kuka|ketka) )?{$on}{$most}(?:vanhin|iakkain|vanhimmat) (?:avioituessaan|(?:naimisiin )?mennessaan(?: naimisiin)?)", "qui s'est marié le plus tard"],
            // une personne : quel âge, à son mariage, à sa mort
            ['(?:mennessaan|menness[ae]nsa) naimisiin|naimisiin (?:mennessaan|menness[ae]nsa)|avioituessaan|vihittaessa|vihkimishetkella|haissaan|haapaivanaan|haidensa aikaan|solmiessaan avioliiton|avioliiton solmiessaan|(?:silloin )?kun (?:han )?(?:meni naimisiin|avioitui|vihittiin)', 'à son mariage'],
            ['kuollessaan|kuolinhetkella(?:an)?|kuolemansa (?:hetkella|aikaan)|kuolinpaivana(?:an)?|menehtyessaan|kaatuessaan|(?:silloin )?kun (?:han )?(?:kuoli|menehtyi|kaatui)', 'à sa mort'],
            ["{$x}{$h}|(?:montako|kuinka monta|miten monta) vuotta vanha(?:na)?{$h}|minka iassa", 'quel âge avait'], ['(?:(?:kuinka|miten) (?:kauan|pitkaan|vanhaksi)|(?:montako|kuinka monta) vuotta) (?:eli|elivat)', 'combien de temps a vécu'], ['(?:kuinka|miten) (?:kauan|pitkaan)', 'combien de temps'],
            // combien
            ["{$how} (?:henkiloa|ihmista|henkea|henkilokorttia)(?: on)?(?: (?:tieto|suku)?(?:kannassa|puussa|puussani))?(?: on)?|(?:kuinka|miten) mon(?:i|et|elta)(?: on| ovat)?|moniko(?: on)?|monetko(?: ovat)?", 'combien de personnes'],
            ["{$how} (?:suku)?polvea(?: (?:tunnen|tunnemme|tunnetaan|tiedetaan|on|loytyy|loysin|sukupuussa|sukupuussani|suvussani))*|(?:kuinka|miten) (?:kauas|pitkalle|kauaksi)(?: (?:taaksepain|sukupuu|sukupuuni|sukupuumme|suku|sukuni|sukututkimus|sukututkimukseni|ulottuu|yltaa|menee|paasee|paastaan|olen paassyt))+", 'combien de générations'],
            ["{$how} (?:avioliittoa|vihkimista|haita|haat)(?: (?:solmittiin|vietettiin|pidettiin|on|oli))?", 'combien de mariages'], ["{$how} (?:lasta|lapsia)", "combien d'enfants"], ["{$how} (?:esivanhempaa|esi-isaa|esivanhempia|esi-isia)", "combien d'ancêtres"], ["{$how}|(?:luku)?maara", 'combien de'],
            // les records
            ["(?:eli|elivat|{$on}(?:elanyt|elaneet)) {$most}(?:pisimpaan|kauimmin|kauiten|vanhimmaksi|pisimman (?:elaman|ian))|{$most}(?:pisimpaan|kauimmin|vanhimmaksi) (?:eli|elivat|elanyt|elaneet)|{$most}pitkaikaisi(?:n|mmat|mpia)|pisin (?:elama|ika|elinika)|eli {$most}pisimmaksi|{$died} {$most}(?:vanhimpana|iakkaimpana)|{$most}(?:vanhimpana|iakkaimpana) {$died}", 'a vécu le plus longtemps'],
            ["{$died} {$most}nuorimpana|{$most}nuorimpana {$died}|nuorin vainaja|lyhyin elama", 'mort le plus jeune'],
            ["{$wed} {$most}nuorimpana|{$most}nuorimpana {$wed}|(?:meni|menivat|mennyt|menneet) {$most}nuorimpana naimisiin|nuorin (?:morsian|sulhanen)", "s'est marié le plus jeune"],
            ["{$wed} {$most}(?:vanhimpana|myohimmin|iakkaimpana)|{$most}(?:vanhimpana|myohimmin|iakkaimpana) {$wed}|(?:meni|menivat|mennyt|menneet) {$most}(?:vanhimpana|myohimmin|iakkaimpana) naimisiin|vanhin (?:morsian|sulhanen)", "s'est marié le plus tard"],
            ["(?:(?:kenella|keilla|milla (?:pariskunnalla|parilla)) (?:on|oli) )?{$most}suurin (?:puolisoiden valinen |aviopuolisoiden valinen )?ikaero(?: (?:aviopuolisoiden|puolisoiden|pariskunnalla|aviopuolisoilla|puolisoilla)(?: valilla| kesken)?)?|(?:aviopuolisoiden|puolisoiden) (?:valinen )?suurin ikaero", "plus grand écart d'âge entre époux"],
            ['(?:syntyi|syntyivat|synnyttiin|on syntynyt|syntyneet) (?:eniten|useimmin|yleisimmin)(?: (?:lapsia|ihmisia|henkiloita))?|(?:eniten|useimmin|yleisimmin) (?:lapsia |ihmisia )?(?:syntyi|syntyivat|synnyttiin)', 'naissait-on le plus'], ['(?:kuoli|kuolivat|kuoltiin|on kuollut) (?:eniten|useimmin|yleisimmin)(?: (?:ihmisia|henkiloita))?|(?:eniten|useimmin|yleisimmin) (?:ihmisia )?(?:kuoli|kuolivat|kuoltiin)', 'est-on mort le plus'],
            ["{$most}(?:eniten|enimmat|useimmat) (?:lapsia|lapset)|(?:lapsia|lapset) {$most}eniten|{$most}(?:suurin|suurimmat|lapsirikkain|lapsirikkaimmat) (?:perhe|perheet)|suurimpia perheita|{$most}lapsirikka(?:in|immat)", "le plus d'enfants"], ['missa perheessa|milla perheella|mika perhe', 'quelle famille'],
            ["(?:(?:kuka|ketka|mika|mitka) )?{$on}(?:minun )?{$most}(?:vanhin|varhaisin|kaukaisin|ensimmainen|vanhimmat|varhaisimmat|kaukaisimmat|vanhimpia) (?:tunnettu |tunnetut |tiedossa oleva )?(?:esivanhempi|esivanhempani|esivanhempamme|esivanhemmat|esi-isa|esi-isani|esi-isat|esivanhemmista(?:ni)?)", "quel est l'ancêtre le plus ancien"],
            // les moyennes et les comptes sur tout l'arbre
            ["(?:naisten|tyttojen) {$most}(?:yleisi(?:n|mmat|mpia)|tavallisi(?:n|mmat|mpia)|suosituimmat|suosituimpia|suosituin|kaytetyimmat) (?:etu)?nim(?:et|ia|i)", 'les plus fréquents prénoms femmes'], ["(?:miesten|poikien) {$most}(?:yleisi(?:n|mmat|mpia)|tavallisi(?:n|mmat|mpia)|suosituimmat|suosituimpia|suosituin|kaytetyimmat) (?:etu)?nim(?:et|ia|i)", 'les plus fréquents prénoms hommes'], // « naisten yleisimmät nimet »
            ['keskimaarin|keskiarvo', 'en moyenne'], ['keskimaarainen', 'moyen'], ["{$most}(?:yleisi(?:n|mmat|mpia)|tavallisi(?:n|mmat|mpia)|suosituimmat|suosituimpia|suosituin|kaytetyimmat|kaytetyimpia)|(?:eniten|useimmin) (?:kaytetyt|kaytettyja|esiintyvat|esiintyvia|annetut)", 'les plus fréquents'],
            ['mentiin (?:useimmin|eniten|yleisimmin|mieluiten) naimisiin|mentiin naimisiin (?:useimmin|eniten|yleisimmin|mieluiten)|(?:useimmin|eniten|yleisimmin) (?:mentiin naimisiin|avioiduttiin|vihittiin(?: pareja)?|avioliittoja(?: solmittiin)?|solmittiin avioliittoja|haita|vihkimisia)|(?:avioiduttiin|vihittiin(?: pareja)?|solmittiin(?: avioliittoja)?|pidettiin haita) (?:useimmin|eniten|yleisimmin)(?: avioliittoja| pareja| haita)?|solmittiin (?:useimmin|eniten) avioliittoja', 'marié le plus'],
            ["{$most}(?:eniten|useimmin|enimmat)", 'le plus'], ['(?:miesten|poikien) (?:etu)?nim(?:et|ia|i)|miehennim(?:et|ia|i)|miehen nim(?:et|ia)', 'prénoms hommes'], ['(?:naisten|tyttojen) (?:etu)?nim(?:et|ia|i)|naisennim(?:et|ia|i)|naisen nim(?:et|ia)', 'prénoms femmes'],
            ['etunim(?:et|ia|i|ien|en|ista)|ristimanim(?:et|ia|i)', 'prénoms'], ['sukunim(?:et|ia|i|ien|en|ista)|nimet|nimia', 'noms'],
            // guerres et épreuves
            ['koki|kokivat|(?:on |ovat )?(?:kokenut|kokeneet)|selvi(?:si|sivat|ytyi|ytyivat)(?: hengissa)?|(?:on |ovat )?(?:selvinnyt|selvinneet)(?: hengissa)?|(?:eli|elivat) lapi|naki|nakivat', 'a connu'],
            ["{$front} {$who}(?:{$fell}|{$died})|(?:{$fell}|{$died}) {$front}|{$fell}|sodan uhri(?:t|a|en)|(?:sankari|sota)vainaja(?:t|ia|ien)|sankarivainaja|kaatuneet sotilaat", 'mort à la guerre'],
            ["{$who}(?:(?:ei|eivat) (?:ole |ollut |olleet )?)(?:minun |suoria |suoraan )?(?:esivanhempi(?:a|ani|amme)?|esivanhempani|esivanhemmat|esi-isi(?:a|ani)|esi-isa(?:ni)?)|muut kuin esivanhemma(?:t|ni)|muut kuin esivanhempani", 'qui ne sont pas des ancêtres'],
            // sans…
            [$none('kuolin(?:paiva|aika|vuosi|paivamaara|tiedot|tieto|pvm)', 'kuolin(?:paivaa|aikaa|vuotta|paivamaaraa|tietoja|tietoa)|kuoleman paivamaaraa'), 'sans date de décès'], [$none('syntyma(?:paiva|aika|vuosi|paivamaara|tiedot|tieto)', 'syntyma(?:paivaa|aikaa|vuotta|paivamaaraa|tietoja|tietoa)|syntyman paivamaaraa'), 'sans date de naissance'],
            [$none('(?:vihki|haa|vihkimis|avioitumis)(?:paiva|aika|paivamaara|vuosi)', '(?:vihki|haa|vihkimis|avioitumis)(?:paivaa|aikaa|paivamaaraa|vuotta)|avioliiton paivamaaraa'), 'sans date de mariage'], [$none('vanhemmat|vanhempi', 'vanhempia'), 'sans parents connus'],
            [$none('lahde|lahteet|lahdeviite|lahdeviitteet', 'lahdetta|lahteita|lahdeviitetta|lahdeviitteita') . '|lahteetto(?:mat|mia)|lahteeton', 'sans source'], [$none('ammatti', 'ammattia|ammattiaan') . '|ammatitto(?:mat|mia)|ammatiton', 'sans profession'],
            [$none('lapset', 'lapsia|lasta|jalkelaisia') . "|lapsetto(?:mat|mia|mana|mina)|lapseton|{$who}(?:ei|eivat) (?:koskaan )?(?:saanut|saaneet) (?:koskaan )?(?:lapsia|lasta)", 'sans enfant'],
            ['naimattomat naiset|naimattomia naisia|vanhapiika|vanhatpiiat|vanhojapiikoja', 'femmes jamais mariées'], ['naimattomat miehet|naimattomia miehia|vanhapoika|vanhatpojat|poikamies|poikamiehet|poikamiehia', 'hommes jamais mariés'],
            ["{$who}(?:ei|eivat) (?:ole |olleet )?(?:avioitunut|avioituneet|avioitunu|vihitty|vihityt|(?:mennyt|menneet) naimisiin) zzin(?= \x{E000})", 'pas mariés à'], // « ei Lillessä avioituneet » : ailleurs, et non jamais
            ["{$who}(?:ei|eivat) (?:koskaan |ikina )?(?:ole |olleet |ollut )?(?:koskaan |ikina )?(?:avioitunut|avioituneet|(?:mennyt|menneet) (?:koskaan |ikina )?naimisiin|naimisissa)(?: koskaan)?|naimatto(?:mat|mia|mana|mina)|naimaton|sinkku|sinkut", 'jamais mariés'],
            ["(?:uudelleen|uudestaan|kahdesti|kahteen kertaan|kaksi kertaa|2 kertaa|useasti|monta kertaa|useita kertoja|useamman kerran|useaan kertaan|useammin kuin kerran) (?:{$wed}|naimisissa(?: ollut| olleet)?|avioituneita)|{$wed} (?:uudelleen|uudestaan|kahdesti|kaksi kertaa|2 kertaa|useasti|monta kertaa|useamman kerran|useaan kertaan|useammin kuin kerran)|(?:meni|menivat|mennyt|menneet) (?:uudelleen|uudestaan|uusiin|kahdesti|kaksi kertaa|2 kertaa|useasti|monta kertaa) naimisiin|uusiin naimisiin (?:mennyt|menneet|meni|menivat)|{$on}(?:ollut |olleet )?naimisissa (?:kahdesti|kaksi kertaa|2 kertaa|useasti|monta kertaa|useamman kerran|useammin kuin kerran)", 'remariés'],
            // en vie
            ["{$who}{$on}(?:elossa|hengissa) {$y}{$Y}|{$y}{$Y} {$who}{$on}(?:elossa|hengissa)(?: olleet| olevat| ollut| oli| olivat)?|{$who}(?:eli|elivat|elaneet) {$y}{$Y}|{$y}{$Y} {$who}(?:eli|elivat|elaneet)|elossa olleet {$y}{$Y}", 'vivants en $1'],
            ['(?:(?:on|ovat) )?(?:viela |yha |edelleen )?(?:elossa|hengissa)(?: viela| yha| edelleen)?(?: olevat| olevia| olevien)?|elossaolev(?:at|ia|ien)|elav(?:at|ia|ien)|elava', 'vivants'],
            // les âges d'une année donnée : « 20-vuotias vuonna 1914 »
            ["{$who}(?:(?:oli|olivat|taytti|tayttivat) )?{$N}[- ]?(?:vuoti(?:as|aat|aita|aana|aina)|vuotta vanh(?:a|at)|vuotta)(?: (?:oli|olivat|olleet))? {$y}{$Y}(?: (?:oli|olivat|olleet))?", 'qui avait $1 ans en $2'], ["{$who}(?:(?:oli|olivat) )?{$y}{$Y} {$who}(?:(?:oli|olivat|taytti|tayttivat) )?{$N}[- ]?(?:vuoti(?:as|aat|aita|aana|aina)|vuotta vanh(?:a|at)|vuotta)(?: (?:oli|olivat|olleet))?", 'qui avait $2 ans en $1'],
            // les dates
            ['(\d{3})0[- ]?lu(?:vulla|vun|vulta|ku|kua|vuilla)', 'dans les années $10'], ["(?:noin|suunnilleen|arviolta|suurin piirtein|n\\.?) (?:vuonna |vuoden |v\\.? ?)?{$Y}|(?:vuoden |vuotta )?{$Y} (?:tienoilla|tienoissa|paikkeilla|vaiheilla|aikoihin|maissa|korvilla)", 'vers $1'],
            ["(?:vuosien |vuosina )?{$Y} ?(?:ja|seka|[-–—]) ?{$Y} (?:valilla|valissa|valisena aikana|valis(?:et|ia|en))", 'entre $1 et $2'], ["(?:vuosina |vv\\.? ?)?{$Y} ?[-–—] ?{$Y}|vuodesta {$Y} (?:vuoteen )?{$Y}(?: asti| saakka)?", 'de $1 à $2'],
            ["ennen (?:vuotta |v\\.? ?|vuoden )?{$Y}(?: alkua)?|(?:vuoteen )?{$Y} (?:asti|saakka|mennessa)|(?:vuotta )?{$Y} edelta(?:va|vat|neet)", 'avant $1'], ["(?:vuoden |v\\.? ?)?{$Y} jalkeen(?:iset)?|(?:vuoden )?{$Y} jalkei(?:nen|set)", 'après $1'], ["(?:vuodesta )?{$Y} (?:lahtien|alkaen)|(?:alkaen )?vuodesta {$Y}", 'depuis $1'],
            ["(?:vuonna|vuoden|vuodelta|vuotena|vuosi|v\\.?) ?{$Y}", 'en $1'],
            // les âges
            ["(?:eli|elivat|elanyt|elaneet) (?:reilusti yli|yli|vahintaan|enemman kuin) {$N}[- ]?(?:vuoti(?:aaksi|aiksi)|vuotta|vuoden (?:ikaan|ikaisiksi|ikaiseksi))|(?:reilusti yli|yli|vahintaan|enemman kuin) {$N}[- ]?(?:vuoti(?:aaksi|aiksi)|vuotta|vuoden (?:ikaan|ikaisiksi|ikaiseksi)) (?:eli|elivat|elanyt|elaneet)", 'mort après $1$2 ans'], // « Ketkä elivät yli 80-vuotiaiksi? »
            ["(?:eli|elivat|elanyt|elaneet) (?:alle|vain alle) {$N}[- ]?(?:vuoti(?:aaksi|aiksi)|vuotta)|alle {$N}[- ]?(?:vuoti(?:aaksi|aiksi)|vuotta) (?:eli|elivat|elanyt|elaneet)", 'mort avant $1$2 ans'], ["(?:eli|elivat|elanyt|elaneet) {$N}[- ]?vuoti(?:aaksi|aiksi)|{$N}[- ]?vuoti(?:aaksi|aiksi) (?:eli|elivat|elanyt|elaneet)", 'mort à $1$2 ans'],
            ["(?:alle|ennen) {$N}[- ]?(?:vuoti(?:aana|aina|as|aat|aita|aiden)|vuoden (?:ikaa|iassa|ikaisena|ikaisina)|vuotta|ikavuotta)", 'avant $1 ans'], ["(?:yli|reilusti yli) {$N}[- ]?(?:vuoti(?:aana|aina|as|aat|aita|aiden|aaksi)|vuoden (?:ikaan|iassa|ikaisena|ikaisina|ian))|{$N} vuotta tayttaneet", 'après $1 ans'],
            ["{$N}[- ]?(?:vuoti(?:aana|aina)|vuoden (?:iassa|ikaisena|ikaisina))", 'à $1 ans'], ["{$N}[- ]?(?:vuoti(?:as|aat|aita|aaksi)|vuotta)", '$1 ans'],
            ['(?:mina|missa|milla|mitka) (?:kuukautena|kuussa|kuukaudessa|kuukausina)', 'en quel mois'], ['(?:mina|mihin|milla|mika) (?:vuodenaikana|vuodenaikaan|vuodenaika)', 'en quelle saison'], ['(?:mina|milla) (?:vuonna|vuotena)', 'en quelle année'],
            ['(?:vahintaan|ainakin) (?:yksi|yhden|yhta)', 'au moins 1'], ['(?:enemman|useampi|useampia) kuin (?:yksi|yhden)|yli yhden', 'plus de 1'], ['(?:tasan|tarkalleen|tasmalleen|vain) (?:yksi|yhden)', 'exactement 1'], ['vahintaan|ainakin', 'au moins'], ['(?:enemman|useampi|useampia) kuin|yli', 'plus de'], ['vahemman kuin|alle', 'moins de'], ['enintaan|korkeintaan', 'au plus'], ['tasan|tarkalleen|tasmalleen', 'exactement'],
            ['(?:joilla|jolla) (?:on|oli|on ollut) (?:lapsia|jalkelaisia)|lapsia (?:saaneet|saanut)|lapselli(?:set|sia|nen)', 'ayant eu des enfants'], ['(?:kenella|keilla|joilla|jolla|kenelle|keille) (?:on ollut|on|oli|syntyi)|(?:kuka|ketka|joka|jotka) (?:sai|saivat|on saanut|ovat saaneet)', 'qui a eu'],
            // les outils de l'arbre
            ['(?:mitka|mita|minka) (?:asiakirja|asiakirjat|asiakirjoja|todistukset|todistuksia|merkinnat|merkintoja|dokumentit|dokumentteja|paperit|papereita) (?:minulta |viela |multa )*(?:puuttuu|puuttuvat)(?: minulta| viela)*|(?:mita|mitka) (?:minulta |viela )*(?:puuttuu|puuttuvat)(?: minulta| viela)*|puuttuvat (?:asiakirjat|todistukset|merkinnat|dokumentit)', 'quels actes me manquent'],
            ['(?:mista|missa) (?:minun |viela )?(?:etsia|hakea|etsin|haen|etsisin|hakisin|jatkan|jatkaisin|(?:kannattaa|kannattaisi|pitaa|pitaisi|taytyy|voi|voin|voisin|voisi|kuuluu) (?:minun )?(?:etsia|hakea|jatkaa|tutkia))', 'où chercher'],
            ['(?:kerro|kertokaa|kertoisitko)(?: minulle| meille)?|mita (?:tiedat|tiedetaan|tiedamme)', 'parle-moi'], ['(?:nayta|luettele|listaa|etsi|hae)(?: minulle)?|luettelo', 'liste'],
            ['(?:pariskuntaa|avioparia|paria) (?:kohti|kohden)|per (?:pariskunta|aviopari|pari)|pariskunn(?:alla|illa|ittain)|aviopar(?:illa|eilla)', 'par couple'], ['perhetta (?:kohti|kohden)|per perhe|perhe(?:essa|issa|ella|illa|ittain)', 'par famille'],
            ['kenen kanssa|kenen (?:vaimo|aviomies|mies|puoliso|leski)' . $h, 'qui conjoints de'], ['kenen (?:lapsi|poika|tytar|tytto)' . $h, 'qui parents de'],
            ['(?:meni|menivat|(?:on |ovat )?(?:mennyt|menneet)|mentiin) naimisiin|naimisiin (?:meni|menivat|mennyt|menneet|mentiin)|(?:solmi|solmivat|solmineet) avioliiton|avioliiton (?:solmi|solmivat|solmineet)', 'marié'], ['menett(?:i|ivat) henkensa|s(?:ai|aivat) surmansa', 'mort'], ['lepaa|lepaavat', 'inhumé'],
            ['syntyma(?:paiva|aika|vuosi|paivamaara|paivat|ajat)', 'date de naissance'], ['kuolin(?:paiva|aika|vuosi|paivamaara|paivat|ajat)', 'date de décès'], ['syntyma(?:paik(?:ka|at)|kun(?:ta|nat)|paikkakun(?:ta|nat)|pitaja|pitajat)', 'lieux de naissance'], ['kuolin(?:paik(?:ka|at)|kun(?:ta|nat)|paikkakun(?:ta|nat))', 'lieux de décès'],
        ];
        // la parenté en plusieurs mots (« sedät, enot ja tädit ») et ses côtés (« äidinpuoleiset isovanhempani »)
        $of = static function (string ...$fr) use ($K): array { $o = [[], []]; foreach ($K as $f => [$n, $p]) { if (in_array($n, $fr, true)) { $o[$p ? 1 : 0][] = $f; } } return array_map(static fn($x) => '(?:' . implode('|', $x) . ')', $o); };
        $and = '(?:,? (?:ja|seka) |, )';
        $uncle = $of('oncles paternels', 'oncles maternels'); $aunt = $of('tantes');
        foreach (['', 'mes '] as $k => $my) {
            $R[] = ["{$uncle[$k]}{$and}(?:{$uncle[$k]}{$and})?{$aunt[$k]}|{$aunt[$k]}{$and}{$uncle[$k]}(?:{$and}{$uncle[$k]})?", "{$my}oncles et tantes"]; $R[] = ["{$uncle[$k]}{$and}{$uncle[$k]}", "{$my}oncles"];
            foreach ([['beaux-parents', 'beaux-pères', 'belles-mères'], ['beaux-frères et belles-sœurs', 'beaux-frères', 'belles-sœurs'], ['parrains et marraines', 'parrains', 'marraines'], ['frères et sœurs', 'frères', 'sœurs'], ['neveux et nièces', 'neveux', 'nièces'], ['enfants', 'fils', 'filles'], ['parents', 'pères', 'mères'], ['grands-parents', 'grands-pères', 'grands-mères']] as [$both, $m, $f]) { $a = $of($m)[$k]; $b = $of($f)[$k]; $R[] = ["{$a}{$and}{$b}|{$b}{$and}{$a}", $my . $both]; }
            foreach (['grands-parents' => 'ls', 'grands-pères' => 'ls', 'grands-mères' => 'lles', 'tantes' => 'lles'] as $fr => $s) { $w = $of($fr)[$k]; foreach (['isan' => "paterne{$s}", 'aidin' => "materne{$s}"] as $side => $adj) { $R[] = ["{$side}puoleinen {$w}|{$w} {$side}puoleinen", "{$my}{$fr} {$adj}"]; } }
        }
        // les mots écrits comme ceux d'une autre langue : lus ici, ils ne comptent pas pour reconnaître le finnois
        return array_merge($R, [['ja', 'et'], ['on', 'est'], ['ovat', 'sont'], ['ei|eika', 'pas'], ['sodassa|sodissa', 'guerre'], ['han|he|se|ne|niin|myos|nain|tuo|tama|nama|kun|siis|kin', ''], ['pappa|papat|papan', 'grands-pères'], ['pappani', 'mes grands-pères'], ['pari|parit', 'couple']]);
    };

    /* ═════ l'ordre des mots remis comme en français, les fins changées en mots repères ═════ */
    $prepare = static function (string $q, callable $isName) use ($K, $mine, $alone, $abroad, $single, $many, $bases, $numbers, $eras, $months, $spoken, $occRe): string {
        $acc = static fn(string $re): string => strtr($re, ['a' => '[aä]', 'o' => '[oö]', 'e' => '[eé]']); // écrit avec ou sans accents
        $q = (string) preg_replace('/(?<=\p{L}):(?=(?:i?n|s?s[aä]|st[aä]|ll[aä]|lt[aä]|lle|t[aä]?|[aä]|iin)(?!\p{L}))/iu', "'", $q); // « Lille:ssä »
        // « isoisoisovanhempani » : la génération que le moteur ne connaît pas, dite comme en français « les parents de mes arrière-grands-parents » (la réponse dit alors ce qui a été cherché)
        $q = (string) preg_replace_callback('/(?<!\p{L})isoisoiso(vanhem|is[aä]|[aä]i[td]i)(\p{L}*)/iu', static fn($m) => 'isoisovanhempie' . (preg_match('/(?:ni|mme)$/u', $m[2]) ? 'ni ' : 'n ') . ['v' => 'vanhemmat', 'i' => 'isä', 'a' => 'äiti'][qi_fold($m[1])[0]], $q);
        // « viimeistään vuonna 1800 » : avant 1801 ; « aikaisintaan vuonna 1800 » : après 1799
        $q = (string) preg_replace_callback('/(?<!\p{L})(viimeist[aä][aä]n|aikaisintaan) (?:vuonna |vuoteen |v\. ?)?(\d{4})(?: menness[aä])?(?![\p{L}\d])/iu', static fn($m) => qi_fold($m[1])[0] === 'v' ? 'ennen vuotta ' . ($m[2] + 1) : 'vuoden ' . ($m[2] - 1) . ' jälkeen', $q);
        // « Kenellä on tänään syntymäpäivä? », « tänään syntyneet » : le jour et le mois d'aujourd'hui ; « ulkomailla » : hors de France
        $today = date_ici('j') . '. ' . explode(' ', $months)[(int) date_ici('n') - 1] . 'kuuta'; $now = 't[aä]n[aä][aä]n'; $was = '(syntyn(?:yt|eet|eit[aä])|(?:ovat |on )?syntyneet|syntyi(?:v[aä]t)?|on syntynyt)';
        $q = (string) preg_replace(["/(?<!\\p{L})(?:{$now} )?(?:kenell[aä]|keill[aä]|joilla|jolla)(?: on)?(?: {$now})?(?: on)? syntym[aä]p[aä]iv[aä](?: {$now})?(?!\\p{L}| )/iu", "/(?<!\\p{L}){$now} t[aä]ytt[aä]\\p{L}* vuosia|(?<!\\p{L})t[aä]ytt[aä]\\p{L}* (?:{$now} vuosia|vuosia {$now})(?!\\p{L})/iu", "/(?<!\\p{L}){$now} {$was}(?!\\p{L})/iu", "/(?<!\\p{L}){$was} {$now}(?!\\p{L})/iu", '/(?<!\p{L})ulkomailla(?!\p{L})/iu'], ["syntyneet {$today}", "syntyneet {$today}", "\$1 {$today}", "\$1 {$today}", 'Ranskan ulkopuolella'], $q);
        // « 100 vuotta sitten », « yli kaksisataa vuotta sitten » : l'année ; « sodassa 1914–1918 » : la première guerre mondiale
        $q = (string) preg_replace_callback('/(?<![\p{L}\d-])(?:(yli|v[äa]hint[äa][äa]n|enemm[äa]n kuin) |(alle|v[äa]hemm[äa]n kuin) |(noin|suunnilleen|l[äa]hes|melkein) )?(\d{1,4}|\p{L}{3,18}) vuotta (?:sitten|takaperin)(?!\p{L})/iu', static function ($m) use ($numbers): string {
            $n = ctype_digit($m[4]) ? (int) $m[4] : (int) ((['kymmenen' => 10, 'kaksikymmenta' => 20, 'kolmekymmenta' => 30, 'neljakymmenta' => 40, 'viisikymmenta' => 50, 'sata' => 100, 'sataviisikymmenta' => 150, 'kaksisataa' => 200, 'kolmesataa' => 300, 'neljasataa' => 400, 'viisisataa' => 500] + $numbers)[qi_fold($m[4])] ?? 0); $y = (int) date_ici('Y') - $n;
            return $n < 1 || $y < 1 ? $m[0] : ($m[1] !== '' ? "ennen vuotta {$y}" : ($m[2] !== '' ? "vuoden {$y} jälkeen" : ($m[3] !== '' ? "noin vuonna {$y}" : "vuonna {$y}")));
        }, $q);
        $q = (string) preg_replace(['/(?<!\p{L})(?:(?:vuosi(?:en|na) )?1914 ?[-–] ?(?:19)?18 sodassa|sodassa (?:vuosina )?1914 ?[-–] ?(?:19)?18)(?!\d)/iu', '/(?<!\p{L})(?:(?:vuosi(?:en|na) )?1939 ?[-–] ?(?:19)?45 sodassa|sodassa (?:vuosina )?1939 ?[-–] ?(?:19)?45)(?!\d)/iu'], ['ensimmäisessä maailmansodassa', 'toisessa maailmansodassa'], $q);
        // « 12. maaliskuuta 1960 jälkeen », « … lähtien », « … ja … välillä », « 31.12.1950 mennessä » : la limite se dit avant la date, comme en français
        $D = '((?:\d{1,2}\. ?)?(?:' . $acc(str_replace(' ', '|', $months)) . ')kuu(?:ta|n|ssa|sta|hun)? (?:vuo(?:nna|den|desta|teen) )?\d{4}|\d{1,2}\. ?\d{1,2}\. ?\d{4})(?!\d)';
        $read = static function (string $d, bool $next = false) use ($months): string { // « 12/3/1960 », « maaliskuu 1960 » ; $next : le lendemain (« mennessä » : ce jour compris)
            preg_match('/(\d{4})$/', $d, $m); $y = (int) $m[1]; $mo = 0; $j = 0;
            if (preg_match('/^(\d{1,2})\. ?(\d{1,2})\. ?\d{4}$/', $d, $m)) { [$j, $mo] = [(int) $m[1], (int) $m[2]]; }
            else { foreach (explode(' ', $months) as $i => $w) { if (preg_match('/(?:^| )' . $w . 'kuu/', qi_fold($d))) { $mo = $i + 1; } } $j = preg_match('/^(\d{1,2})\./', $d, $m) ? (int) $m[1] : 0; }
            if ($next && checkdate($mo, max(1, $j), $y)) { [$y, $mo, $j] = array_map('intval', explode('-', date('Y-n-j', (int) gmmktime(12, 0, 0, $j ? $mo : $mo + 1, $j ? $j + 1 : 1, $y)))); }
            return $j ? "{$j}/{$mo}/{$y}" : (explode(' ', $months)[$mo - 1] ?? '') . "kuu {$y}";
        };
        $q = (string) preg_replace_callback("/(?<![\\d-]){$D} ?(?:ja|[-–]) ?{$D} v[äa]li(?:ll[äa]|sen[äa] aikana|set|nen)(?!\\p{L})|(?<![\\d-]){$D} ?[-–] ?{$D}/iu", static fn($m) => 'zzentre ' . $read($m[1] !== '' ? $m[1] : $m[3]) . ' ja ' . $read($m[1] !== '' ? $m[2] : $m[4]), $q);
        $q = (string) preg_replace_callback("/(?<!\\p{L})ennen {$D}|(?<![\\d-]){$D} (j[äa]lkeen|l[äa]htien|alkaen|menness[äa]|asti|saakka)(?!\\p{L})/iu", static function ($m) use ($read): string {
            if ($m[1] !== '') { return 'ennen ' . $read($m[1]); }
            $w = qi_fold($m[3]); return $w === 'jalkeen' ? 'jälkeen ' . $read($m[2]) : (in_array($w, ['lahtien', 'alkaen'], true) ? 'lähtien ' . $read($m[2]) : 'ennen ' . $read($m[2], true));
        }, $q);
        // les dates : « 25.12.1950 », « joulukuun 25. päivänä », « joulukuussa 1950 »
        $mo = '(' . $acc(str_replace(' ', '|', $months)) . ')kuu';
        $q = (string) preg_replace('/(?<!\d)(\d{1,2})\. ?(\d{1,2})\. ?(\d{4})(?!\d)/u', '$1/$2/$3', $q);
        $q = (string) preg_replace("/(?<!\\p{L}){$mo}n (\\d{1,2})\\.?(?: p(?:[aä]iv[aä]n[aä]?|:n[aä]|n[aä]|\\.))?(?![\\d\\p{L}])/iu", '$2. $1kuuta', $q);
        $q = (string) preg_replace("/(?<!\\p{L}){$mo}(ta|n|ssa) (?:vuonna |v\\. ?)(?=\\d{4})/iu", '$1kuu$2 ', $q);
        $q = (string) preg_replace("/(?<![\\p{L}\\d])(?<!\\d )(?<!\\d\\. ){$mo}ssa(?!\\p{L})/iu", 'zzin $1kuu', $q);
        // « 1700-luvulla » : le XVIIIe siècle
        $q = (string) preg_replace_callback('/(?<!\d)(1[0-9]|20)00[- –]?lu(?:vulla|vun|vulta|ku|kua|vut|vuilla|vussa)(?!\p{L})/iu', static fn($m) => ((int) $m[1] + 1) . '. vuosisadalla', $q);
        // les époques ; « aikana », « -ssa », « -tiin » : pendant ; « Ranskan puolesta kaatunut » : mort pour la France
        foreach ($eras as $mark => [, $re]) {
            $q = (string) preg_replace_callback('/(?<![\p{L}\d])(' . $acc($re) . ')( (?:aikana|aikaan|aikoina|aikoihin|ajalla|vuosina|aikaiset|aikana eläneet))?(?!\p{L})/iu', static fn($m) => (isset($m[2]) || preg_match('/(?:ss[aä]|tiin)$/u', $m[1]) ? 'zzpendant ' : '') . $mark, $q);
        }
        $died = $acc('(?:(?:on |ovat )?(?:kaatunut|kaatuneet|kuollut|kuolleet)|kaatui|kaatuivat|kuoli|kuolivat|kaatuneita|kuolleita|menehtyneet)');
        $q = (string) preg_replace('/(?<!\p{L})(?:' . $died . ' )?(?:' . $acc('ranskan|isanmaan|isanmaansa|kotimaansa') . ') puolesta(?: ' . $died . ')?(?!\p{L})/iu', 'zzmpf', $q);
        // « kaksikymmentävuotias », « 20 -vuotias » → « 20-vuotias »
        $num = $numbers; uksort($num, static fn($a, $b) => strlen($b) <=> strlen($a));
        $q = (string) preg_replace_callback('/(?<!\p{L})(' . $acc(implode('|', array_keys($num))) . ')[- ]?(?=vuoti[aä])/iu', static fn($m) => $num[qi_fold($m[1])] . '-', $q);
        $q = (string) preg_replace('/(?<=\d)[ –]?-?(?=vuoti[aä])/iu', '-', $q);
        // « Kenen kanssa X meni naimisiin? » : les conjoints de X ; « Kuinka kauan X eli? » : combien de temps a vécu X
        $q = (string) preg_replace('/(?<!\p{L})kuka (?:on|oli|meni|on ollut) naimisi\p{L}+ (.{2,60}?) kanssa(?!\p{L})/iu', '$1 puolisot', $q); // « Kuka on naimisissa X:n kanssa? »
        $q = (string) preg_replace(['/(?<!\p{L})(kenen kanssa) (?:(?:meni|oli|on|on ollut) naimisi\p{L}+|avioitui) /iu', '/(?<!\p{L})(kenen kanssa .{2,60}?) (?:(?:meni|oli|on|on ollut|on mennyt) naimisi\p{L}+|avioitui|on avioitunut|solmi avioliiton)(?!\p{L})/iu', '/(?<!\p{L})((?:kuinka|miten) (?:kauan|pitk[aä][aä]n|vanhaksi)|(?:montako|kuinka monta) vuotta) (.{2,60}?) (eli|on el[aä]nyt)(?!\p{L})/iu'], ['$1 ', '$1', '$1 eli $2'], $q);
        // « sisarusten lapset », « lapsen lapset », « isän isä » : un seul mot
        $q = (string) preg_replace(['/(?<!\p{L})(sisarusten|sisaruksen|veljen|veljien|sisaren|sisarten|siskon|siskojen|lapsen|lasten) (?=(?:laps|last|poik|poja|poji|tyt[aä]r|tytt|tyt[oö])\p{L}*)/iu', '/(?<!\p{L})(pojan|tytt[aä]ren) (?=(?:poik|poja|poji|tyt[aä]r|tytt|tyt[oö])\p{L}*)/iu', '/(?<!\p{L})(is[aä]n|[aä]idin) (?=(?:is[aä]|[aä]iti|[aä]idi)(?:n|t|[aä]|ni|lle|ll[aä]|st[aä])?(?!\p{L}))/iu'], '$1', $q);
        // « äidin puolelta », « isän puoleiset » : un seul mot, invariable
        $q = (string) preg_replace_callback('/(?<!\p{L})(is|[aä]id)([aä]n|in)[- ]?puol(?:en|elta|elt[aä]|ei(?:nen|sen|set|sten|sia|si[aä]|sta|st[aä]|sista|sist[aä]|siin|silla|sill[aä]))(?!\p{L})/iu', static fn($m) => (mb_strtolower($m[1]) === 'is' ? 'isan' : 'aidin') . 'puoleinen', $q);

        // ── chaque mot : un nom ('N'), un mot de parenté ('K') ou autre chose ('W') ; sa forme de base ('w') et le repère de sa fin ('c')
        $exact = static function (string $w) use ($isName): bool { // le nom tel quel est dans la base (« Martin », « Valentin ») : la fin inventée « qq » de name_ends ne se retire que d'un nom exact
            foreach (preg_split('/[-\']/', $w, -1, PREG_SPLIT_NO_EMPTY) as $p) { if (!$isName(strlen(qi_fold($p)) > 2 ? $p . 'qq' : $p)) { return false; } }
            return $w !== '';
        };
        $known = static fn(string $w): bool => isset($abroad[qi_fold($w)]) || $exact($w);
        $like = static function (string $w, string $f, string $b): string { for ($n = 0; $n < strlen($b) && ($f[$n] ?? '') === $b[$n]; $n++) {} return mb_substr($w, 0, $n) . substr($b, $n); }; // la base $b, avec les lettres et les accents de la question
        $split = static function (string $w) use ($known, $single, $many, $bases, $like): ?array {
            if (preg_match('/^(.+?)[-\']i?(n|ss[aä]|st[aä]|ll[aä]|lt[aä]|lle|t|t?[aä]|in)$/u', $w, $m) && $known($m[1])) { return [$m[1], $m[2] === 'in' ? 'zzin' : $single[qi_fold($m[2])] ?? '']; } // « Bordeaux'ssa »
            if ($known($w)) { return [$w, '']; } // la forme exacte gagne sur une fin
            $f = qi_fold($w); if (strlen($f) !== mb_strlen($w)) { return null; }
            $try = static function (string $s) use ($known, $bases, $like, $w, $f): ?string { if (strlen($s) > 1) { foreach ($bases($s) as $b) { if (strlen($b) > 1 && $known($b)) { return $like($w, $f, $b); } } } return null; };
            if (preg_match('/^(.*([aeiouy]))\2n$/', $f, $m) && ($b = $try($m[1])) !== null) { return [$b, 'zzin']; } // « Lilleen », « Quimperiin »
            if (preg_match('/^(.+?)(?:seen|hun|hin|hon|han)$/', $f, $m) && ($b = $try($m[1])) !== null) { return [$b, 'zzin']; } // « Espooseen », « Tampereeseen »
            foreach ($single as $e => $c) { if (str_ends_with($f, $e) && ($b = $try(substr($f, 0, -strlen($e)))) !== null) { return [$b, $c]; } }
            foreach ($many as $e) { if (str_ends_with($f, $e) && ($b = $try(substr($f, 0, -strlen($e)))) !== null) { return [$b, 'zzles']; } } // « Durandeja », « Virtasten »
            return null;
        };
        preg_match_all('/[\p{L}\p{M}\p{N}]+(?:[-\'][\p{L}\p{M}\p{N}]+)*/u', $q, $mm, PREG_OFFSET_CAPTURE);
        $toks = $mm[0]; $T = []; $at = 0; $low = !preg_match('/(?<!^)\p{Lu}/u', $q); // une question tout en minuscules : les noms aussi
        foreach ($toks as $i => [$w, $off]) {
            $x = ['b' => substr($q, $at, $off - $at), 'w' => $w, 'f' => qi_fold($w), 't' => 'W', 'c' => '', 'p' => 0, 'n' => 1]; $at = $off + strlen($w);
            $f = $x['f']; $up = (bool) preg_match('/^\p{Lu}/u', $w); $k = $K[$f] ?? null; $name = null; $after = $toks[$i + 1][0] ?? '';
            $word = $k !== null || isset($spoken[$f]) || str_starts_with($f, 'zz') || preg_match($occRe, $f); $first = $i === 0 && !preg_match('/^\p{Lu}/u', $after);
            if (!$up && $word && $low && $k === null && $exact($w) && (($i > 0 && $exact($toks[$i - 1][0])) || ($after !== '' && ($split($after)[1] ?? null) !== null && !isset($spoken[qi_fold($after)])))) { $word = false; } // « seppä matti » : le nom, pas le métier
            if (preg_match('/^(.+?)i?-(?:etu|suku)?nimi(?:nen|set|si[aä]|sen|sten|st[aä]|sill[aä])$/u', $w, $m)) { $name = [$split($m[1])[0] ?? $m[1], preg_match('/-suku/u', $w) ? 'zzles' : 'zzprenom']; } // « Jean-nimiset »
            elseif ($up && !($word && $first)) {
                $name = $split($w);
                if ($name === null && !$word && ($i > 0 || preg_match('/[-\']/', $w) || preg_match('/^(?:syntyne|kuolle|asune|haudat|vihity|kastet|avioitune)/u', qi_fold($after)))) { // un nom que la base n'a pas : les fins les plus sûres seulement
                    if (preg_match('/^(.+[bcdfghjklmnpqrstvwxz])i(n|ss[aä]|st[aä]|ll[aä]|lt[aä]|lle|t)$/u', $w, $m) || preg_match('/^(.{2,}[aeiouyäö])(ss[aä]|st[aä]|ll[aä]|lt[aä]|lle)$/u', $w, $m) || preg_match('/^(.+)\'(n|ss[aä]|st[aä]|ll[aä]|lt[aä]|lle|t)$/u', $w, $m)) { $name = [$m[1], $single[qi_fold($m[2])]]; }
                    elseif (preg_match('/^(.{2,}[aeiouyäö])n$/u', $w, $m) && isset($K[qi_fold($after)])) { $name = [$m[1], 'zzn']; }
                    else { $name = [$w, '']; }
                }
            } elseif (!$up && !$word && $low && strlen($f) > 2) { $name = $split($w); if ($name !== null) { $name[0] = mb_convert_case($name[0], MB_CASE_TITLE); } }
            if ($name !== null) { $x['t'] = 'N'; [$x['w'], $x['c']] = $name; }
            elseif ($k !== null) { $x['t'] = 'K'; $x['p'] = $k[1]; $x['k'] = $k[2]; $x['fr'] = $k[0]; $x['w'] = $k[1] ? $mine[$k[0]] : mb_strtolower($w); } // « äidilläni » : « äitini » ; les autres gardent leur fin (toutes sont dans `words`)
            elseif ($i === 0) { $x['w'] = mb_strtolower($w); } // le premier mot n'est pas un nom : sans majuscule, le moteur ne le prend pas pour un
            $T[] = $x;
        }
        $end = substr($q, $at); $n = count($T); $said = ' ' . implode(' ', array_column($T, 'f')) . ' ';
        $event = '/^(?:synty|kuol|avioi|vihi|kaste|haud|asu|muut|kaatu|menehty|naimis|tyosk|toimi|ela|eli$|elos)/'; $has = (bool) preg_match('/ (?:on|oli|onko|oliko|ollut|olisi|sai) /', $said); $kinship = (bool) preg_match('/ (?:sukua|sukulaisuu\p{L}*) /u', $said);

        // ── les noms qui se suivent : une personne (« Petrus Mazaudin ») ; un lieu ne prend que son mot (« Petrus Mazaud Lillessä »)
        $C = []; $lead = '/^(?:le|la|les|saint|sainte|st|ste|san|santa|new)$/'; $part = '/^(?:de|du|des|la|le|les|d|von|van|der|den|di|da|af)$/';
        for ($i = 0; $i < $n; $i++) {
            $x = $T[$i];
            if ($x['t'] === 'K') { // « sedät, enot ja tädit », « appi ja anoppi » : un seul mot de parenté
                for (;;) {
                    $j = ($T[$i + 1]['f'] ?? '') === 'ja' ? $i + 2 : $i + 1; if (!isset($T[$j]) || $T[$j]['t'] !== 'K' || $T[$j]['p'] !== $x['p'] || ($j === $i + 1 && $T[$j]['b'] !== ', ')) { break; }
                    $x['w'] .= ($j === $i + 1 ? ', ' : ' ja ') . $T[$j]['w']; $x['k'] = $T[$j]['k']; $i = $j;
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
            $c = end($run)['c']; $far = false; $next = ($T[$i + 1]['b'] ?? '') === ' ' ? $T[$i + 1]['f'] : ''; $prev = $C ? end($C)['f'] : ''; $last = qi_fold(end($run)['w']);
            if ($c === 'zzla') { $c = !isset($abroad[$last]) && $has && !preg_match($event, $next) && !preg_match($event, $prev) && (array_filter($T, static fn($t) => $t['t'] === 'K') || count($run) > 1) ? 'zzn' : 'zzin'; } // « Mazaudilla on » : chez, à lui ; « Tampereella » : à Tampere
            if ($c === 'zzn' && preg_match('/^(?:(?:departementi|laani|maakunna|kunna|kaupungi|kyla|pitaja|seurakunna|provinssi|osavaltio|piirikunna)(?:ssa|n)|(?:seudu|aluee)(?:lla|ssa)|lahella|lahistolla|ymparistossa|ulkopuolella)$/', $next)) { $c = 'zzin'; $far = $next === 'ulkopuolella'; $T[$i + 1]['f'] = $T[$i + 1]['w'] = ''; } // « Nordin departementissa »
            if ($c === '' && in_array($prev, ['lahella', 'pitkin'], true)) { $c = 'zzin'; } // « lähellä Lilleä »
            if ($c === 'zzin' && count($run) > 1 && $kinship) { $c = 'zzlle'; } // « sukulaisuussuhteeni Paul Mazaudiin »
            if ($c === 'zzin' && count($run) > 1) {
                $s = count($run) - 1; while ($s > 0 && preg_match($lead, qi_fold($run[$s - 1]['w']))) { $s--; }
                if ($s > 0) { $C[] = ['w' => implode(' ', array_column(array_slice($run, 0, $s), 'w')), 'c' => '', 'n' => $s] + $run[0]; $run = array_slice($run, $s); }
            }
            $x = ['w' => implode(' ', array_column($run, 'w')), 'c' => $c, 'n' => count($run), 'far' => $far] + $run[0];
            if (($c === 'zzn' || $c === '') && $x['n'] === 1 && preg_match('/^(?:per(?:he|heen|heessa|heesta|heenjasenet)|suku|suvun|suvussa|suvusta|sukuun|sukunimiset)$/', $next)) { $x['c'] = 'zzles'; $T[$i + 1]['f'] = $T[$i + 1]['w'] = ''; } // « Durandin perhe »
            elseif ($c === '' && $x['n'] === 1 && (preg_match('/^(?:etu)?nimi(?:nen|set|sia|sen|sten|sta)$/', $next) || preg_match('/ (?:joiden|jonka|kenen) (?:etu)?nimi on $/', substr($said, 0, (int) strpos($said . ' ', ' ' . $x['f'] . ' ') + 1)) || $prev === 'nimeltaan')) { $x['c'] = 'zzprenom'; if (preg_match('/^(?:etu)?nimi/', $next)) { $T[$i + 1]['f'] = $T[$i + 1]['w'] = ''; } } // « Jean nimiset », « joiden nimi on Jean »
            elseif ($c === 'zzn' && $next === 'kanssa') { $x['c'] = 'zzavec'; $T[$i + 1]['f'] = $T[$i + 1]['w'] = ''; } // « Jean Durandin kanssa »
            $C[] = $x;
        }
        $C = array_values(array_filter($C, static fn($x) => $x['w'] !== '')); $n = count($C);

        // ── « Mitä sukua olen Paul Mazaudille? » : mon lien avec ; « Jean Durandin ja Paul Mazaudin sukulaisuussuhde » : lien entre
        $people = array_values(array_filter($C, static fn($x) => $x['t'] === 'N' && !in_array($x['c'], ['zzin', 'zzles', 'zzprenom'], true)));
        if ($people && preg_match('/ (?:yhtei(?:set|sia|nen|set lahimmat) esi\p{L}*|sukua|sukulais\p{L}*|yhteys|suhde|yhteydessa|sukulaisuuteni|sukulaiseni|sukulainen) /u', $said) && !preg_match('/ (?:montako|monta|sukulaiset|sukulaisia) /', $said)) {
            if (count($people) === 1 && preg_match('/ (?:olen|olemme|olenko|minun|minulle|minulla|mina|minuun|sukulaisuuteni|sukulaisuussuhteeni|suhteeni|yhteyteni|esivanhempamme|esi-isamme) /', $said)) { return "zzmonlien {$people[0]['w']} ?"; }
            if (count($people) === 1 && $people[0]['n'] > 3) { // « Jean Durand Paul Mazaudille » : les deux derniers mots (et « Le » de « Paul Le Gall ») sont la seconde personne
                $w = explode(' ', $people[0]['w']); $s = count($w) - 1; while ($s > 1 && preg_match($part, qi_fold($w[$s - 1]))) { $s--; }
                $people = [['w' => implode(' ', array_slice($w, 0, $s - 1))], ['w' => implode(' ', array_slice($w, $s - 1))]];
            }
            if (count($people) === 2) { return "zzlien {$people[0]['w']} seka {$people[1]['w']} ?"; }
        }

        // ── une personne et un fait (« Petrus Mazaudin syntymäpaikka », « Mikä oli Jean Durandin ammatti? ») : la question que le moteur français connaît ; le métier est dans la réponse à « qui est X »
        $rest = implode(' ', array_column(array_filter($C, static fn($x) => $x['t'] === 'W'), 'f')); $day = '(?:paiva|aika|vuosi|paivamaara|paivaa|aikaa|vuotta|paivamaaraa)'; $spot = '(?:paikka|paikkaa|kunta|kaupunki|kyla|pitaja|paikkakunta|seutu)';
        if (count($people) === 1 && $people[0]['n'] > 1 && in_array($people[0]['c'], ['zzn', 'zzlla', ''], true) && !array_filter($C, static fn($x) => $x['t'] === 'K' || ($x['t'] === 'N' && $x['w'] !== $people[0]['w']))) {
            foreach (['missä syntyi' => "(?:syntyma|synnyin){$spot}|kotoisin|lahtoisin|peraisin", 'missä kuoli' => "kuolin{$spot}", 'milloin syntyi' => "syntyma{$day}", 'milloin kuoli' => "kuolin{$day}", 'milloin avioitui' => "(?:vihki|haa|vihkimis|avioitumis)(?:{$day}|{$spot})",
                'kuka on' => '(?:milloin|koska|mihin aikaan) (?:on )?(?:eli|elanyt)|ammatti|ammattia|ammattina|ammatiltaan|elinkeino|elinkeinonaan|tyokseen|toikseen'] as $ask => $re) {
                if (preg_match("/^(?:(?:mika|mitka|mita|missa|mista|milla|minka|mina|milloin|koska|on|oli|ovat|ollut|olla|eli|elanyt|teki|tehnyt|tekee|toimi|kerro|minulle|tiedatko|sitten|oikein|tarkka|" . $re . ')(?: |$))+$/', $rest) && preg_match("/(?:^| )(?:{$re})(?: |$)/", $rest)) { return "{$ask} {$people[0]['w']} ?"; }
            }
        }

        // ── « Ranskan ulkopuolella syntyneet », « muualla kuin Lillessä syntyneet », « ei Lillessä syntyneet » : comme « eivät syntyneet Lillessä »
        $ev = '/^(?:syntyn(?:yt|eet|eita)|syntyi|syntyivat|kuollut|kuolleet|kuolleita|kuoli|kuolivat|avioitunut|avioituneet|avioitui|avioituivat|vihityt)$/';
        foreach ($C as $i => $x) {
            $a = $i; $z = $i; if ($x['t'] !== 'N' || $x['c'] !== 'zzin') { continue; }
            if (($C[$i - 1]['f'] ?? '') === 'kuin' && ($C[$i - 2]['f'] ?? '') === 'muualla') { $a = $i - 2; } elseif (in_array($C[$i - 1]['f'] ?? '', ['ei', 'eivat'], true)) { $a = $i - 1; } elseif (empty($x['far'])) { continue; }
            if (preg_match($ev, $C[$z + 1]['f'] ?? '')) { $e = $C[++$z]; } elseif (preg_match($ev, $C[$a - 1]['f'] ?? '')) { $e = $C[--$a]; } else { continue; }
            array_splice($C, $a, $z - $a + 1, [['b' => $C[$a]['b'], 'w' => 'eivät', 'f' => 'eivat', 't' => 'W', 'c' => '', 'p' => 0, 'n' => 1], ['b' => ' '] + $e, ['b' => ' '] + $x]); $n = count($C); break;
        }
        // « Montako lasta Jean Durandille syntyi? » : le verbe ne dit rien de plus
        if (preg_match('/ (?:montako|kuinka monta|miten monta) (?:lasta|lapsia|poikaa|tytarta|tyttoa) /', $said) && $people && $people[0]['c'] === 'zzlle') {
            foreach ($C as $i => $x) { if (preg_match('/^(?:syntyi|syntynyt|on)$/', $x['f'])) { $C[$i]['w'] = ''; } elseif ($x['t'] === 'N' && $x['c'] === 'zzlle') { $C[$i]['c'] = 'zzn'; } }
            $C = array_values(array_filter($C, static fn($x) => $x['w'] !== '')); $n = count($C);
        }

        // ── « minun lapset », « Montako serkkua minulla on? » : à moi
        $me = (bool) preg_match('/ (?:minun|mun|meidan|minulla|meilla|mulla) /', $said);
        if ($me) {
            $own = array_keys(array_filter($C, static fn($x) => $x['t'] === 'K' && $x['p'] === 2)); $free = array_keys(array_filter($C, static fn($x) => $x['t'] === 'K' && $x['p'] === 0));
            if (!$own && $free && !array_filter($C, static fn($x) => $x['t'] === 'N' && $x['c'] === 'zzn')) { $x = &$C[$free[0]]; $x['p'] = 2; $x['k'] = $x['k'] === 'n' ? 'n' : ($x['k'] ?: 'm'); $x['w'] = $mine[$x['fr']]; unset($x); }
            if ($own || $free) { foreach ($C as $i => $x) { if ($x['t'] === 'W' && preg_match('/^(?:minun|mun|meidan|minulla|meilla|mulla)$/', $x['f'])) { $C[$i]['w'] = ''; $C[$i]['f'] = ''; } } $C = array_values(array_filter($C, static fn($x) => $x['w'] !== '')); $n = count($C); }
        }

        // ── le possesseur vient avant, au génitif : « Petrus Mazaudin lapset » → « lapset zzde Petrus Mazaud », « äitini sisarukset » → « sisarukset zzde äitini »
        $between = '/^(?:kaikki|kaikkien|elossa|olevat|olleet|olevien|vanhin|nuorin|vanhimmat|nuorimmat|ensimmainen|toinen|entinen|on|oli|olivat|ovat|ollut|ei|ole|sai|montako|kuinka|monta|yhteensa|viela|koskaan|naimattomat|aikuiset|kuolleet|syntyneet|vihityt|avioituneet|haudatut|kastetut|asuneet|kaatuneet|syntyi|tunnetut|vahintaan|\d+|' . implode('|', array_keys($numbers)) . '|yksi|yhden|yhta)$/';
        $owner = static fn(array $x): bool => ($x['t'] === 'N' && $x['c'] === 'zzn') || ($x['t'] === 'K' && in_array($x['k'], $x['p'] ? ['m', 'n', 'l'] : ['n', 'l'], true));
        $label = static fn(array $x): string => $x['w']; $skip = []; $out = '';
        for ($i = 0; $i < $n; $i++) {
            if (isset($skip[$i])) { $out .= $skip[$i]; continue; }
            $x = $C[$i];
            if ($x['t'] === 'N' && $x['c'] === 'zzn' && ($C[$i + 1]['f'] ?? '') === 'ja' && ($C[$i + 2]['t'] ?? '') === 'N' && $C[$i + 2]['c'] === 'zzn') { $x['w'] .= ' seka ' . $C[$i + 2]['w']; $i += 2; } // « Jean Durandin ja Marie Le Gallin lapset »
            while ($owner($x)) {
                for ($j = $i + 1; $j < $n && $j < $i + 7 && (($C[$j]['t'] === 'W' && preg_match($between, $C[$j]['f'])) || ($C[$j]['t'] === 'N' && in_array($C[$j]['c'], ['zzin', ''], true) && $j > $i + 1) || ($C[$j]['t'] === 'N' && $C[$j]['c'] === 'zzin') || preg_match('/^(?:vuonna|ennen|jalkeen|vuoden|vuotta|aikana|vuosisadalla|\d+[- ]luvulla|zzpendant|zz\p{L}+guerre)$/', $C[$j]['f'])) && preg_match('/^ $/', $C[$j]['b']); $j++) {}
                if (!isset($C[$j]) || $C[$j]['t'] !== 'K' || $C[$j]['p'] !== 0 || $C[$j]['b'] !== ' ' || ($x['t'] === 'K' && $x['k'] === 'l' && $j > $i + 3)) { break; }
                $mid = ''; for ($m = $i + 1; $m < $j; $m++) { $mid .= ' ' . ($C[$m]['c'] === '' ? '' : $C[$m]['c'] . ' ') . $C[$m]['w']; }
                if ($C[$j]['fr'] === 'fils' && preg_match('/^mie/', $C[$j]['f'])) { $C[$j]['fr'] = 'mari'; }
                $x = ['b' => $x['b'], 'w' => ($mid === '' ? '' : ltrim($mid) . ' ') . $C[$j]['w'] . ' zzde ' . $x['w'], 'c' => ''] + $C[$j]; $i = $j;
            }
            if ($x['t'] === 'N' && $x['c'] === 'zzn' && preg_match('/^mie(?:s|hen|sta)$/', $C[$i + 1]['f'] ?? '') && ($C[$i + 1]['b'] ?? '') === ' ') { $x = ['w' => $alone['mari'] . ' zzde ' . $x['w'], 'c' => ''] + $x; $i++; } // « Rose Mazaudin mies » : son mari
            if ($x['t'] === 'K' && $x['c'] === '' && ($x['k'] === 's' || ($owner($x) && !($x['p'] && $x['k'] === 'm') && !preg_match('/^(?:nimi|nimet|ammatti|syntym\p{L}*|kuolin\p{L}*|$)/u', $C[$i + 1]['f'] ?? '') && $x['k'] === 'l'))) { $x['c'] = 'zzde'; } // « äidilläni », « isästäni »
            $c = $x['c'] === 'zzn' ? 'zzde' : ($x['c'] === 'zzlle' ? ($kinship ? 'zzavec' : 'zzin') : $x['c']);
            $out .= $x['b'] . ($c === '' ? '' : $c . ' ') . $x['w'];
        }
        return $out . $end;
    };

    return [
        'name' => 'finnois', 'markers' => $markers, 'rules' => $rules, 'words' => $words, 'occ' => $occ, 'occ_end' => '',
        'occ_plural' => '/^(?:' . implode('|', $occMany) . ')$/',
        'century' => static fn(string $rom, string $ord): array => ['(?:' . $rom . '\.?' . $ord . ') vuosisa(?:dalla|dan|dalta|ta|taa)'],
        'numbers' => $numbers,
        'ordinals' => ['yhdennellatoista' => 11, 'kahdennellatoista' => 12, 'kolmannellatoista' => 13, 'neljannellatoista' => 14, 'viidennellatoista' => 15, 'kuudennellatoista' => 16, 'seitsemannellatoista' => 17, 'kahdeksannellatoista' => 18, 'yhdeksannellatoista' => 19, 'kahdennellakymmenennella' => 20,
            'yhdestoista' => 11, 'kahdestoista' => 12, 'kolmastoista' => 13, 'neljastoista' => 14, 'viidestoista' => 15, 'kuudestoista' => 16, 'seitsemastoista' => 17, 'kahdeksastoista' => 18, 'yhdeksastoista' => 19, 'kahdeskymmenes' => 20],
        'months' => implode(' ', array_map(static fn($m) => "{$m}kuu|{$m}kuuta|{$m}kuun|{$m}kuussa", explode(' ', $months))),
        'month_names' => 'tammikuuta helmikuuta maaliskuuta huhtikuuta toukokuuta kesäkuuta heinäkuuta elokuuta syyskuuta lokakuuta marraskuuta joulukuuta',
        'month_alone' => 'tammikuu helmikuu maaliskuu huhtikuu toukokuu kesäkuu heinäkuu elokuu syyskuu lokakuu marraskuu joulukuu',
        'month_in' => 'tammikuussa|helmikuussa|maaliskuussa|huhtikuussa|toukokuussa|kesäkuussa|heinäkuussa|elokuussa|syyskuussa|lokakuussa|marraskuussa|joulukuussa',
        'date' => '{d}. {m} {y}', 'century_label' => '{c}-luvulla', 'century_ord' => '{c}-luvulla',
        'kin_many' => [ // au pluriel sans nombre devant : « lapset: Petrus MAZAUD »
            'arrière-grands-parents' => 'isoisovanhemmat', 'arrière-grands-pères' => 'isoisoisät', 'arrière-grands-mères' => 'isoisoäidit', 'grands-parents paternels' => 'isänpuoleiset isovanhemmat',
            'grands-parents maternels' => 'äidinpuoleiset isovanhemmat', 'grands-pères paternels' => 'isänpuoleiset isoisät', 'grands-pères maternels' => 'äidinpuoleiset isoisät', 'grands-mères paternelles' => 'isänpuoleiset isoäidit',
            'grands-mères maternelles' => 'äidinpuoleiset isoäidit', 'oncles paternels' => 'sedät', 'oncles maternels' => 'enot', 'tantes paternelles' => 'isänpuoleiset tädit', 'tantes maternelles' => 'äidinpuoleiset tädit',
            'oncles et tantes' => 'sedät, enot ja tädit', 'neveux et nièces' => 'sisarusten lapset', 'beaux-parents' => 'appivanhemmat', 'beaux-pères' => 'apet', 'belles-mères' => 'anopit', 'beaux-frères et belles-sœurs' => 'langot ja kälyt',
            'beaux-frères' => 'langot', 'belles-sœurs' => 'kälyt', 'belles-filles' => 'miniät', 'beaux-fils' => 'vävyt', 'parrains et marraines' => 'kummit', 'arrière-petits-enfants' => 'lapsenlapsenlapset', 'arrière-petits-fils' => 'lapsenlapsenpojat',
            'arrière-petites-filles' => 'lapsenlapsentyttäret', 'petits-enfants' => 'lapsenlapset', 'petits-fils' => 'pojanpojat ja tyttärenpojat', 'petites-filles' => 'pojantyttäret ja tyttärentyttäret', 'grands-parents' => 'isovanhemmat',
            'grands-pères' => 'isoisät', 'grands-mères' => 'isoäidit', 'descendants' => 'jälkeläiset', 'ancêtres' => 'esivanhemmat', 'enfants' => 'lapset', 'fils' => 'pojat', 'filles' => 'tyttäret', 'parents' => 'vanhemmat', 'pères' => 'isät',
            'mères' => 'äidit', 'demi-frères et demi-sœurs' => 'puolisisarukset', 'frères et sœurs' => 'sisarukset', 'demi-frères' => 'velipuolet', 'demi-sœurs' => 'sisarpuolet', 'frères' => 'veljet', 'sœurs' => 'sisaret', 'conjoints' => 'puolisot',
            'oncles' => 'sedät ja enot', 'tantes' => 'tädit', 'neveux' => 'veljenpojat ja sisarenpojat', 'nièces' => 'veljentyttäret ja sisarentyttäret', 'gendres' => 'vävyt', 'brus' => 'miniät', 'parrains' => 'kummisedät', 'marraines' => 'kummitädit',
            'filleuls' => 'kummilapset',
        ],
        'name_ends' => ['qq'], // les vraies fins sont retirées par `prepare`, qui en a besoin pour l'ordre des mots ; « qq » : voir $exact
        'exonyms' => $places, 'prepare' => $prepare,
        // la dernière main sur la réponse : « pas né à Lille », dont le verbe reste en français : « syntymäpaikka ei ole Lille »
        'polish' => static fn(string $s): string => preg_replace_callback('/^ei ”(n|m|d|b)([aéeo]?)\p{L}*” paikassa (.+)$/u', static fn($m) => ($m[1] === 'n' ? 'syntymä' : ($m[1] === 'b' ? 'kaste' : ($m[1] . $m[2] === 'ma' ? 'vihki' : 'kuolin'))) . "paikka ei ole {$m[3]}", $s) ?? $s,
        'detect' => ['/\p{L}{2,}(?:ss|st|ll|lt)ä(?!\p{L})|^\p{Lu}[\p{L}-]{2,}t \p{Lu}\p{L}{4,}issa\s*[?.!]?$/u' => 1, // « Durandit Lillessä » : « ä » après « ss, st, ll, lt », en fin de mot
            '/\p{L}{4,}vuoti(?:as|aa|ai)\p{L}*/u' => 1, // « kaksikymmentävuotiaana » : un seul mot, que rien d'autre ne connaît
            '/(?<!\p{L})(?:lapset|lapsia|lasta|vanhemmat|(?:iso|isoiso|esi)vanhemmat|sisarukset|vaimo|aviomies|puoliso|lapsenlapset|jälkeläiset|serkut)(?!\p{L})/iu' => 1], // « Matin lapset » (les enfants de Matti) : « matin » est aussi un mot français
    ];
})();
