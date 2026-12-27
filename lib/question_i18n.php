<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🔎🌐 « Poser une question » dans d'autres langues : anglais, espagnol, allemand, italien, portugais, polonais, néerlandais ;
 * et une langue de plus par fichier de lib/question_langues/ (mode d'emploi : lib/question_langues/LISEZMOI.md).
 * Sans Internet ni IA : la question est récrite en français (tables de mots et de tournures, les plus longues d'abord), puis lue
 * par le moteur français d'avant (lib/heritage_links.php, ask_question). La réponse est écrite dans la langue de l'app (i18n_t).
 *
 *  - la langue se devine d'après les mots de la question (des mots qui ne servent que dans une langue, jamais les noms ni les
 *    lieux de la base) ; une question qui a l'air française reste telle quelle (rien ne change pour le français) ; en cas
 *    d'égalité entre deux langues, celle de l'app l'emporte ;
 *  - les noms et les lieux de la base ne sont jamais traduits ; un nom décliné (« Jeana Duponta », « Duponts ») retrouve sa forme
 *    de la base ; les noms de lieux étrangers connus (« Rijsel », « Bretaña », « Brittany ») deviennent le nom français ;
 *  - l'ordre des mots ne compte presque pas pour le moteur français (mots-clés) ; les quelques tournures où il compte
 *    (« avait 20 ans en 1914 », « le même jour que moi », le participe allemand ou néerlandais en fin de phrase) sont récrites ;
 *  - question_to_french() rend aussi une table « mot français → mots de la question », pour citer les mots de la personne
 *    (« Je n'ai pas tenu compte de : … », « métier : … »).
 */

const QI_LANGS = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
/** le nom de chaque langue, en français (clé i18n_t) */
const QI_LANG_NAMES = ['fr' => 'français', 'en' => 'anglais', 'es' => 'espagnol', 'de' => 'allemand', 'it' => 'italien', 'pt' => 'portugais', 'pl' => 'polonais', 'nl' => 'néerlandais'];

/* ═════ les langues ajoutées ensuite : lib/question_langues/<code>.php, un tableau par langue (LISEZMOI.md à côté) ═════ */

/** toutes les langues lues : les 7 d'ici, puis une par fichier */
function qi_langs(): array
{
    static $l = null;
    return $l ??= [...QI_LANGS, ...array_values(array_diff(array_map(static fn($f) => basename($f, '.php'), glob(__DIR__ . '/question_langues/[a-z][a-z].php') ?: []), QI_LANGS))];
}
/** le tableau d'une langue ajoutée (vide pour les 7 premières et pour un code inconnu) */
function qi_pack(string $lang): array
{
    static $p = [];
    if (!isset($p[$lang])) { $f = __DIR__ . "/question_langues/{$lang}.php"; $p[$lang] = preg_match('/^[a-z]{2}$/', $lang) && !in_array($lang, QI_LANGS, true) && is_file($f) ? (array) require $f : []; }
    return $p[$lang];
}
/** le nom français d'une langue (clé i18n_t) */
function qi_lang_name(string $lang): string { return QI_LANG_NAMES[$lang] ?? (string) (qi_pack($lang)['name'] ?? $lang); }
/** les mots repères de toutes les langues, le français d'abord */
function qi_markers(): array { static $m = null; if ($m === null) { $m = QI_MARKERS; foreach (qi_langs() as $l) { $m[$l] ??= (string) (qi_pack($l)['markers'] ?? ''); } } return $m; }
/** les métiers d'une langue : [métier français => formes séparées par « | »] */
function qi_occ(string $lang): array
{
    static $memo = [];
    if (isset($memo[$lang])) { return $memo[$lang]; }
    $col = array_search($lang, QI_LANGS, true);
    return $memo[$lang] = $col === false ? (qi_pack($lang)['occ'] ?? []) : array_filter(array_map(static fn($c) => (string) ($c[$col] ?? ''), QI_OCC));
}
/** les noms de lieux étrangers connus, avec ceux de la langue */
function qi_exonyms(string $lang): array
{
    static $memo = [];
    if (isset($memo[$lang])) { return $memo[$lang]; }
    $e = QI_EXONYMS; foreach (qi_pack($lang)['exonyms'] ?? [] as $fr => $forms) { $e[$fr] = trim(($e[$fr] ?? '') . ' ' . $forms); }
    return $memo[$lang] = $e;
}

/** des mots qui ne servent (presque) que dans une langue, sans accents ni majuscules : pour deviner la langue de la question */
const QI_MARKERS = [
    'fr' => 'qui quel quels quelle quelles quand combien les des du aux au est sont etaient etait ont avait avaient ne nes nee nees morts mortes mort marie maries mariee mariees decedes enfants freres soeurs ancetres avant apres siecle femmes hommes personnes mes mon ma moi lien sans pas leurs leur parmi annees fiches petits grands ou chez dans ayant eu plus vivants ascendants aieux dont celles ceux toutes tous metier metiers prenom prenoms',
    'en' => 'who whom whose which what when where how many much the of were was is are wife husband father mother aunt aunts uncle uncles godfather godmother born died dead married baptised baptized buried children child ancestors ancestor women men people and or before after between with without not my me have has had did do does old years average most common lived alive living grandchildren grandparents brothers sisters sons daughters there their his her named called oldest youngest longest century month same day as',
    'es' => 'quien quienes cual cuales cuando donde cuantos cuantas cuanto los las del el nacio nacieron nacidos nacidas nacido nacida murio murieron muertos muerto muerta casados casadas casado casada caso casaron hijos hijas hijo hija antepasados antepasado mujeres hombres despues siglo y con sin mis mi tengo tiene tenia edad vivio vivieron mas hermanos hermanas nietos abuelos padres personas yo media familia hay llamado llamada antes oficio oficios nombres',
    'de' => 'wer welche welcher welches wann wo wie viele die der das den dem des und oder vor nach zwischen im am geboren gestorben verstorben verheiratet geheiratet getauft begraben kinder kind vorfahren vorfahr frauen manner jahrhundert ist sind war waren wurde wurden hat haben hatte hatten ich mein meine meiner meinen von mit ohne nicht kein keine leute personen alt jahre lebte gelebt eltern bruder schwestern enkel familie heirat beruf berufe vornamen heute einem durchschnittlich durchschnittliche durchschnittliches durchschnittlichen sterbealter heiratsalter ehefrau ehemann grossvater grossmutter grosseltern',
    'it' => 'chi quali quale quando dove quanti quante quanto gli il della dei degli delle nel nella negli nato nata nati nate morto morta morti morte sposati sposato sposata sposate figli figlie figlio figlia antenati antenato donne uomini prima dopo tra fra secolo sono era erano ha hanno ho mio miei mia mie senza anni eta vissuto nipoti fratelli sorelle genitori nonni persone famiglia piu media legame vivo vivi mestieri mestiere nomi oggi avrebbe aveva',
    'pt' => 'quem quais qual quando onde quantos quantas os as dos das nasceu nasceram nascidos nascidas nascido nascida morreu morreram mortos morto casados casadas casado casou filhos filhas filho filha antepassados antepassado mulheres homens depois seculo com sem meu meus minha minhas tenho tem tinha idade viveu mais irmaos irmas netos avos pais pessoas familia ligacao hoje teria profissoes nomes casal vivo em casava casavam media medio morte',
    'pl' => 'kto ktory ktora ktore ktorzy kiedy gdzie ilu ile we lub albo przed po miedzy urodzil urodzila urodzili urodzily urodzony zmarl zmarla zmarli slub dzieci przodkowie przodkow przodek kobiety kobiet mezczyzni wieku wiek jest sa byl byla byli byly mam moi moje moich bez nie lat wnuki rodzice rodzenstwo bracia siostry osoby sie jaki jakie jaka sredni srednio rodzina najwiecej najdluzej zyl dzis mial miala najczestsze najczestszy najczestsza najpopularniejsze imiona nazwiska zyjacy zyjace zyjacych urodzilo',
    'nl' => 'wie welke welk wanneer waar hoeveel hoe het een van of voor na tussen geboren gestorven overleden getrouwd trouwde gedoopt begraven kinderen kind voorouders voorouder vrouwen mannen eeuw zijn waren werd werden heeft hebben ik mijn met zonder niet geen mensen personen oud jaar leefde geleefd ouders broers zussen kleinkinderen gezin gemiddeld gemiddelde vandaag zou huwelijk beroepen voornamen dezelfde levenden levende',
];

/** des petits mots qui s'écrivent pareil dans plusieurs langues : ils ne disent rien de la langue */
const QI_AMBIGUOUS = 'a o e i y u la le lo de di da do du en in im no na nos me mi te se si un una uno van von die das ist son sale date dates data jour age meme moyen nom noms an qu ma mes mon pas plus ou per con sin tra fra hoe was had al dal del della dei des der den dem met over mais entre que mai mars';

/** noms de lieux étrangers (sans accents ni majuscules) → nom français */
const QI_EXONYMS = [
    'Bretagne' => 'brittany bretana bretanha bretagna bretanii bretania bretanie bretanje',
    'Normandie' => 'normandy normandia normandii',
    'Bourgogne' => 'burgundy borgona borgogna borgonha burgund bourgondie burgundia burgundii',
    'Picardie' => 'picardy picardia piccardia pikardie pikardia pikardii',
    'Flandre' => 'flanders flandes fiandre flandern vlaanderen flandria flandrii',
    'Alsace' => 'alsazia elsass alsacja alzacja elzas alzacji',
    'Lorraine' => 'lorena lothringen lotaryngia lotharingen lotaryngii',
    'Savoie' => 'savoy saboya savoia savoyen sabaudia sabaudii',
    'Corse' => 'corsica corcega korsika korsyka corsega korsyce',
    'Provence' => 'provenza provenca prowansja prowansji',
    'Auvergne' => 'auvernia alvernia owernia',
    'Gascogne' => 'gascony gascuna guascogna gasconha gaskonia',
    'Lille' => 'rijsel lilla',
    'Nord' => 'noorderdepartement',
    'Paris' => 'parigi paryz parijs paryzu',
    'Lyon' => 'lione lyons lugdunum',
    'Marseille' => 'marsella marsiglia marselha marsylia marseilles',
    'Strasbourg' => 'strassburg strasburgo estrasburgo strasburg straatsburg strasburgu',
    'Dunkerque' => 'dunkirk duinkerke dunkierka dunquerque',
    'Bruxelles' => 'brussels bruselas bruxelas brussel bruksela brukseli',
    'Belgique' => 'belgium belgica belgio belgien belgie belgia belgii',
    'Allemagne' => 'germany alemania germania deutschland duitsland niemcy niemczech alemanha',
    'Espagne' => 'spain espana spagna spanien spanje hiszpania hiszpanii espanha',
    'Italie' => 'italy italia italien italie wlochy wloszech',
    'Suisse' => 'switzerland suiza svizzera schweiz zwitserland szwajcaria szwajcarii suica',
    'Angleterre' => 'england inglaterra inghilterra engeland anglia anglii',
    'Pologne' => 'poland polonia polen polska polsce',
    'Algérie' => 'algeria argelia algerien algerije algieria algierii',
    'France' => 'francia frankreich frankrijk francja francji franca',
    'Pays-Bas' => 'netherlands holland paises bajos niederlande nederland holandia',
];

/**
 * Les métiers (QUESTION_OCCUPATIONS) : métier français → [en, es, de, it, pt, pl, nl], chaque case = des formes (« | ») sans accents ;
 * la fin du mot propre à chaque langue (pluriel, féminin) est ajoutée par QI_OCC_END. Un métier de femme garde sa forme féminine.
 */
const QI_OCC_END = ['en' => '(?:s|es)?', 'es' => '(?:o|a|os|as|es|e)?', 'de' => '(?:in|innen|n|en|e|s)?', 'it' => '(?:o|a|i|e)?', 'pt' => '(?:o|a|os|as|es|s)?',
    'pl' => '(?:a|e|y|i|ow|ami|em|om|ach|ka|ki|ek|ce|u)?', 'nl' => '(?:s|en|e|ster|sters)?'];
const QI_OCC = [
    'boulanger' => ['baker', 'panader', 'backer', 'fornai|panettier', 'padeir', 'piekarz', 'bakker'],
    'meunier' => ['miller', 'moliner', 'muller|mueller', 'mugnai', 'moleir', 'mlynarz|mlynarz', 'molenaar'],
    'tisserand' => ['weaver', 'tejedor', 'weber', 'tessitor', 'tecelo|tecela', 'tkacz|tkaczk', 'wever'],
    'laboureur' => ['ploughman|plowman|ploughmen|plowmen|husbandman|husbandmen', 'labrador|labriego', 'ackermann|ackermanner|ackerleute|ackersmann', 'arator|bifolc', 'lavrador', 'oracz', 'landbouwer'],
    'cultivateur' => ['farmer|cultivator', 'agricultor|campesin|cultivador', 'bauer|landwirt|bauerin', 'contadin|coltivator', 'cultivador|camponês|campones', 'rolnik|rolnicy|rolnikow|rolnikami|chlop|chlopi', 'boer|boerin|boeren'],
    'journalier' => ['day labourer|day labourers|day laborer|day laborers|labourer|laborer', 'jornaler', 'tagelohner|taglohner', 'bracciant|giornalier', 'jornaleir|diarist', 'robotnik dniowk|parobek|parobk', 'dagloner|dagloon'],
    'forgeron' => ['blacksmith|smith', 'herrer', 'schmied|schmid', 'fabbr|maniscalc', 'ferreir', 'kowal|kowale|kowali', 'smid|smeden'],
    'menuisier' => ['joiner|cabinetmaker|cabinet maker', 'ebanist', 'schreiner|tischler', 'falegnam', 'marceneir', 'stolarz', 'schrijnwerker|meubelmaker'],
    'charpentier' => ['carpenter', 'carpinter', 'zimmermann|zimmerleute|zimmerer', 'carpentier', 'carpinteir', 'ciesla|cieslow|ciesle|ciesli', 'timmerman|timmerlieden|timmerlui'],
    'cordonnier' => ['shoemaker|cobbler', 'zapater', 'schuster|schuhmacher', 'calzolai', 'sapateir', 'szewc|szewcy|szewcow', 'schoenmaker'],
    'tailleur' => ['tailor', 'sastr', 'schneider', 'sart', 'alfaiat', 'krawiec|krawcy|krawcow|krawcowa', 'kleermaker'],
    'notaire' => ['notary|notaries', 'notari|escriban', 'notar', 'notai', 'notari|tabelia', 'notariusz', 'notaris|notarissen'],
    'cure' => ['parish priest|vicar|curate|parson', 'parroc|cura|curas', 'pfarrer', 'parroc', 'paroc|vigari', 'proboszcz', 'pastoor'],
    'pretre' => ['priest', 'sacerdot', 'priester', 'sacerdot|pret', 'padre|sacerdot', 'ksiadz|ksieza|ksiezy', 'priester'],
    'instituteur' => ['schoolteacher|schoolmaster|teacher', 'maestr', 'lehrer', 'maestr', 'professor', 'nauczyciel', 'onderwijzer|leraar|leraren'],
    'marin' => ['sailor|seaman|seamen|mariner', 'marin|marinero', 'seemann|seeleute', 'marinai', 'marinheir', 'marynarz', 'zeeman|zeelieden|zeelui'],
    'pecheur' => ['fisherman|fishermen|fisher', 'pescador', 'fischer', 'pescator', 'pescador', 'rybak|rybacy|rybakow', 'visser'],
    'mineur' => ['miner|collier', 'miner', 'bergmann|bergleute|bergarbeiter', 'minator', 'mineir', 'gornik|gornicy|gornikow', 'mijnwerker'],
    'soldat' => ['soldier', 'soldad', 'soldat', 'soldat', 'soldad', 'zolnierz|zolnierze|zolnierzy', 'soldaat|soldaten'],
    'militaire' => ['serviceman|servicemen', 'militar', 'militar|militars', 'militar', 'militar', 'wojskow', 'militair'],
    'gendarme' => ['gendarme|policeman|policemen', 'gendarm|guardia civil', 'gendarm|polizist', 'gendarm|carabinier', 'gendarm', 'zandarm|policjant', 'gendarme|marechaussee'],
    'couturière' => ['seamstress|seamstresses|dressmaker', 'costurer|modist', 'naherin|naherinnen|schneiderin', 'sart|cucitric|sartin', 'costureir|modist', 'szwaczk|krawcow', 'naaister|naaisters'],
    'domestique' => ['servant|domestic', 'criad|sirvient', 'dienstbot|knecht|magd|bedienstet', 'domestic|servitor|serv', 'criad|empregad', 'sluzac|sluga|sluzba', 'dienstbod|knecht|meid'],
    'servante' => ['maid|maidservant|housemaid', 'sirvienta', 'dienstmagd|dienstmadchen', 'servetta|domestica', 'serva|criada', 'sluzaca|sluzace', 'dienstmeid'],
    'vigneron' => ['winegrower|wine grower|vinegrower|vintner', 'viticultor|vinador', 'winzer', 'viticoltor|vignaiol', 'vinicultor|viticultor|vinhateir', 'winiarz|winogrodnik', 'wijnboer|wijnbouwer'],
    'berger' => ['shepherd', 'pastor', 'schafer|hirt|hirte', 'pastor|pecorai', 'pastor', 'pasterz|pasterze|pasterzy', 'herder|schaapherder'],
    'marchand' => ['merchant|trader|dealer', 'mercader|comerciant', 'kaufmann|kaufleute|handler', 'mercant|commerciant', 'mercador|comerciant', 'kupiec|kupcy|kupcow', 'koopman|kooplieden|koopmannen|handelaar'],
    'negociant' => ['wholesaler|wholesale merchant', 'negociant|mayorista', 'grosshandler', 'negoziant|grossista', 'negociant|grossista', 'hurtownik', 'groothandelaar'],
    'aubergiste' => ['innkeeper', 'posader|mesoner', 'gastwirt|wirt', 'oste|locandier', 'estalajadeir', 'karczmarz|oberzysta', 'herbergier|waard'],
    'cabaretier' => ['tavern keeper|tavernkeeper|publican', 'taberner', 'schankwirt', 'taverniere|bettolier', 'taberneir', 'szynkarz', 'tapper|kroegbaas'],
    'boucher' => ['butcher', 'carnicer', 'metzger|fleischer|schlachter', 'macellai', 'açougueir|acougueir|carniceir', 'rzeznik|rzeznicy|rzeznikow', 'slager|slagers'],
    'charcutier' => ['pork butcher|delicatessen', 'charcuter|choricer', 'wurstmacher', 'salumier|norcin', 'salsicheir', 'wedliniarz', 'spekslager'],
    'charron' => ['wheelwright|cartwright', 'carreter', 'wagner|stellmacher', 'carradore|carpentiere di carri', 'carpinteiro de carros|segeir', 'kolodziej', 'wagenmaker'],
    'maçon' => ['mason|bricklayer|stonemason', 'albanil|alban', 'maurer', 'murator|muratore', 'pedreir', 'murarz|murarze|murarzy', 'metselaar|metselaars'],
    'sabotier' => ['clogmaker|clog maker', 'almadrenero|zuequer', 'holzschuhmacher', 'zoccolai', 'tamanqueir', 'chodakarz', 'klompenmaker'],
    'tonnelier' => ['cooper', 'tonel', 'bottcher|kufer|fassbinder', 'bottai', 'tanoeir', 'bednarz', 'kuiper'],
    'fileuse' => ['spinner', 'hilander', 'spinnerin|spinner', 'filatric|filator', 'fiandeir', 'przadk|przadka', 'spinster'],
    'dentellière' => ['lacemaker|lace maker', 'encajer', 'kloppelerin|spitzenmacherin', 'merlettai', 'rendeir', 'koronczark', 'kantwerkster'],
    'brasseur' => ['brewer', 'cervecer', 'brauer', 'birrai', 'cervejeir', 'piwowar', 'brouwer'],
    'épicier' => ['grocer', 'tender|abacer', 'kramer|krämer|gemischtwarenhandler', 'droghier|bottegai', 'merceeir', 'sklepikarz|kupiec korzenny', 'kruidenier'],
    'médecin' => ['doctor|physician', 'medic', 'arzt|arzte|arztin', 'medic|dottor', 'medic', 'lekarz|lekarze|lekarzy', 'arts|artsen|dokter'],
    'chirurgien' => ['surgeon', 'cirujan', 'chirurg|wundarzt', 'chirurg', 'cirurgia', 'chirurg', 'chirurgijn|chirurg'],
    'sage-femme' => ['midwife|midwives', 'comadron|partera', 'hebamme|hebammen', 'levatric|ostetric', 'parteira', 'akuszerk|polozn', 'vroedvrouw|vroedvrouwen'],
    'nourrice' => ['wet nurse|wetnurse|nurse', 'nodriz|nodrizas', 'amme|ammen', 'balia|balie', 'ama de leite|amas de leite', 'mamka|mamki', 'min|minnen'],
    'cheminot' => ['railwayman|railwaymen|railroad worker', 'ferroviari', 'eisenbahner', 'ferrovier', 'ferroviari', 'kolejarz', 'spoorwegman|spoorwegarbeider'],
    'ouvrier' => ['worker|workman|workmen', 'obrer', 'arbeiter', 'operai', 'operari', 'robotnik|robotnicy|robotnikow', 'arbeider'],
    'employé' => ['employee|clerk', 'emplead', 'angestellt', 'impiegat', 'empregad', 'urzednik|pracownik', 'bediende|beambte'],
    'commerçant' => ['shopkeeper|tradesman|tradesmen', 'tender', 'handler|geschaftsmann', 'negoziant|bottegai', 'lojist', 'handlarz|handlarze', 'winkelier'],
    'propriétaire' => ['landowner|owner|proprietor', 'propietari|terratenient', 'grundbesitzer|eigentumer|gutsbesitzer', 'proprietari|possident', 'proprietari', 'wlasciciel|posiadacz', 'eigenaar|grondbezitter'],
    'rentier' => ['annuitant|rentier|gentleman of independent means', 'rentist', 'rentier', 'redditier|benestant', 'rentist', 'rentier', 'rentenier'],
    'fermier' => ['tenant farmer|tenant farmers|leaseholder', 'arrendatari|granjer', 'pachter', 'fittavol|fattor', 'rendeir|arrendatari', 'dzierzawca|dzierzawcy', 'pachter'],
    'métayer' => ['sharecropper', 'aparcer', 'halbpachter', 'mezzadr', 'meeir', 'polownik', 'deelpachter'],
    'bûcheron' => ['woodcutter|lumberjack|woodsman', 'lenador', 'holzfaller', 'boscaiol|taglialegn', 'lenhador', 'drwal|drwale|drwali', 'houthakker'],
    'charbonnier' => ['charcoal burner|charcoal burners|collier', 'carboner', 'kohler', 'carbonai', 'carvoeir', 'weglarz', 'kolenbrander'],
    'serrurier' => ['locksmith', 'cerrajer', 'schlosser', 'fabbro ferraio|serraturier', 'serralheir', 'slusarz', 'slotenmaker'],
    'horloger' => ['watchmaker|clockmaker', 'relojer', 'uhrmacher', 'orologiai', 'relojoeir', 'zegarmistrz', 'horlogemaker|uurwerkmaker'],
    'orfèvre' => ['goldsmith|silversmith', 'orfebre', 'goldschmied', 'orafo|orafi', 'ourives', 'zlotnik', 'goudsmid|zilversmid'],
    'peintre' => ['painter', 'pintor', 'maler', 'pittor', 'pintor', 'malarz|malarze|malarzy', 'schilder'],
    'potier' => ['potter', 'alfarer', 'topfer', 'vasai', 'oleir', 'garncarz', 'pottenbakker'],
    'tanneur' => ['tanner', 'curtidor', 'gerber', 'conciator', 'curtidor', 'garbarz', 'looier|leerlooier'],
    'cordier' => ['ropemaker|rope maker', 'corder|soguer', 'seiler', 'cordai', 'cordoeir', 'powroznik', 'touwslager'],
    'bourrelier' => ['saddler|harness maker', 'guarnicioner|talabarter', 'sattler', 'sellai', 'seleir', 'rymarz', 'zadelmaker'],
    'tuilier' => ['tilemaker|tile maker', 'tejer', 'ziegler', 'fornaciai', 'telheir', 'dachowkarz', 'pannenbakker'],
    'carrier' => ['quarryman|quarrymen|quarrier', 'canter', 'steinbrecher', 'cavator', 'canteir', 'kamieniarz', 'steenhouwer'],
    'verrier' => ['glassmaker|glassblower|glazier', 'vidrier', 'glaser|glasmacher', 'vetrai', 'vidreir', 'szklarz', 'glazenmaker|glasblazer'],
    'garde' => ['guard|gamekeeper|warden', 'guarda|guardabosques', 'wachter|forster', 'guardia|guardiacaccia', 'guarda', 'straznik|gajowy', 'wachter|boswachter'],
    'facteur' => ['postman|postmen|mailman', 'carter', 'brieftrager|postbote', 'postin', 'carteir', 'listonosz', 'postbode'],
    'douanier' => ['customs officer|customs officers|exciseman', 'aduaner', 'zollner|zollbeamt', 'doganier|finanzier', 'aduaneir', 'celnik', 'douanier|douaniers'],
    'maire' => ['mayor', 'alcald', 'burgermeister', 'sindac', 'prefeit|presidente da camara', 'burmistrz|wojt', 'burgemeester'],
    'chapelier' => ['hatter', 'sombrerer', 'hutmacher', 'cappellai', 'chapeleir', 'kapelusznik', 'hoedenmaker'],
    'drapier' => ['draper|clothier', 'pañer|paner', 'tuchmacher|tuchhandler', 'drappier|lanaiol', 'fanqueir', 'sukiennik', 'lakenkoopman|lakenhandelaar'],
    'mercier' => ['haberdasher|mercer', 'mercer', 'kramer', 'merciai', 'retroseir', 'pasamonik', 'kramer|garenkramer'],
    'teinturier' => ['dyer', 'tintorer', 'farber', 'tintor', 'tintureir', 'farbiarz', 'verver'],
    'blanchisseuse' => ['washerwoman|washerwomen|laundress', 'lavander', 'wascherin|wascherinnen', 'lavandai', 'lavadeir', 'praczk', 'wasvrouw|wasvrouwen|waster'],
    'lingère' => ['linen maid|seamstress of linen', 'lencer', 'weissnaherin', 'guardarobier', 'roupeir', 'bieliźniarka|bielizniark', 'linnenjuffrouw'],
    'repasseuse' => ['ironer|ironing woman', 'planchador', 'buglerin', 'stirator', 'engomadeir', 'prasowaczk', 'strijkster'],
    'cuisinier' => ['cook|chef', 'cociner', 'koch|koche|kochin', 'cuoc|cuochi|cuoche', 'cozinheir', 'kucharz|kucharze|kucharzy|kucharka', 'kok|koks|kokkin'],
    'jardinier' => ['gardener', 'jardiner|hortelan', 'gartner', 'giardinier|ortolan', 'jardineir', 'ogrodnik|ogrodnicy', 'tuinman|tuinlieden|hovenier'],
    'vacher' => ['cowherd|cowman|cowmen', 'vaquer', 'kuhhirt|kuhhirte', 'vaccai|mandriano', 'vaqueir', 'pastuch|krowiarz', 'koeherder'],
    'charretier' => ['carter|wagoner|waggoner|teamster', 'carreter', 'fuhrmann|fuhrleute', 'carrettier', 'carroceir', 'furman|woznica', 'voerman|voerlieden'],
    'voiturier' => ['coachman|coachmen|carrier', 'cocher', 'kutscher', 'vetturin|cocchier', 'cocheir', 'stangret|wozak', 'koetsier'],
    'batelier' => ['boatman|boatmen|bargeman|bargemen|waterman|watermen', 'barquer|batelero', 'schiffer', 'barcaiol', 'barqueir', 'flisak|przewoznik', 'schipper|binnenschipper'],
    'matelot' => ['deckhand', 'grumete', 'matrose|matrosen', 'mozzo', 'grumete', 'majtek', 'matroos|matrozen'],
    'capitaine' => ['captain|skipper', 'capitan', 'kapitan|kapitane', 'capitan', 'capita', 'kapitan|kapitanowie', 'kapitein|kapiteins'],
];

/** la langue de l'app, et la façon d'écrire chaque mot : sans accents (ß → ss, ł → l…), en minuscules */
function qi_fold(string $s): string { return mb_strtolower(ascii_fold(str_replace(['ẞ', 'ĳ', 'Ĳ', '’', '‘', '´', '`', 'ʼ'], ['ss', 'ij', 'IJ', "'", "'", "'", "'", "'"], $s))); }

/** les mots de la question (lettres, chiffres, traits d'union intérieurs, apostrophes intérieures) avec leur place */
function qi_tokens(string $q): array
{
    preg_match_all('/[\p{L}\p{M}\p{N}]+(?:[-\'’][\p{L}\p{M}\p{N}]+)*/u', $q, $m, PREG_OFFSET_CAPTURE);
    return $m[0];
}

/**
 * La langue de la question : 'fr' si elle a l'air française (ou si rien ne permet de le dire), sinon la langue qui a le plus
 * de mots à elle ; égalité entre langues étrangères : celle de l'app ($ui) si elle en est, sinon la première.
 * Les mots qui sont des noms ou des lieux de la base, et les mots en majuscule au milieu de la phrase, ne comptent pas.
 */
function qi_detect(string $q, string $ui = 'fr', array $nameWords = []): string { return qi_detect_all($q, $ui, $nameWords)[0]; }

/** la langue retenue, puis les langues voisines à égalité (« Hvem er født i Lille? » : danois et norvégien ; clé « near » du fichier) */
function qi_detect_all(string $q, string $ui = 'fr', array $nameWords = []): array
{
    static $sets = null, $fr = null, $ambig = null;
    if ($sets === null) {
        $sets = []; foreach (qi_markers() as $l => $s) { $sets[$l] = array_flip(array_filter(explode(' ', (string) preg_replace('/\s+/', ' ', $s)))); }
        // les mots français (les repères, le vocabulaire du moteur, les métiers, les petits mots) : un mot d'une autre langue qui
        // s'écrit aussi en français ne compte pas pour elle
        $fr = $sets['fr'] + array_flip(explode(' ', 'une il elle son ses pour par sur avec sous dans cette ces nos notre vos votre nous vous'
            . ' on lui sait sais faisait faisaient janvier fevrier avril juin juillet aout septembre octobre novembre decembre'
            . ' papa papas maman mamans papi papy mamie tonton tata tatie nee nees grand grande mere pere fille fils femme mari epouse parrain marraine moyenne ages frequents nombreuses meme lieu ans'));
        $ambig = array_flip(explode(' ', QI_AMBIGUOUS));
        foreach ($sets as $l => $set) { $sets[$l] = array_diff_key($set, $ambig); }
        $fr = array_diff_key($fr, $ambig);
        if (defined('QP_VOCAB_BASE')) { $fr += array_flip(QP_VOCAB_BASE); }
        if (defined('QP_COMMON')) { $fr += array_flip(QP_COMMON); }
        if (defined('QUESTION_OCCUPATIONS')) { foreach (QUESTION_OCCUPATIONS as $o) { $fr[ascii_fold($o)] = true; $fr[ascii_fold($o) . 's'] = true; } }
    }
    $score = array_fill_keys(array_keys(qi_markers()), 0);
    foreach (qi_tokens($q) as $i => [$w]) {
        $f = qi_fold($w);
        $upper = (bool) preg_match('/^\p{Lu}/u', $w);
        if ($upper && isset($nameWords[$f])) { continue; } // un nom, un lieu de la base
        foreach (preg_split('/[-\']/', $f) as $part) {
            if ($part === '') { continue; }
            if (isset($ambig[$part])) { continue; }
            if (isset($fr[$part])) { $score['fr'] += in_array($part, ['papa', 'papas', 'mama', 'tata'], true) ? 0.5 : 1; } // « mein Papa », « mój tata » : le même mot ailleurs
            foreach (qi_langs() as $l) {
                if (isset($sets[$l][$part])) { $score[$l]++; }
                elseif (!isset($fr[$part]) && (array_key_exists($part, qi_words($l)) || (strlen($part) > 3 && preg_match(qi_occ_regex($l), $part)))) { $score[$l]++; }
            }
        }
        // un mot en majuscule au milieu de la phrase qui n'est pas un mot connu : un nom (rien ne compte), sauf les noms communs allemands
    }
    // les apostrophes du français (« d’Antoine », « l’an », « qu’il »)
    if (preg_match('/(?<![\p{L}])(?:[dj]|qu|n|s)[\'’]\p{L}/iu', $q)) { $score['fr'] += 2; }
    if (preg_match('/\p{L}[\'’]s(?![\p{L}])/u', $q)) { $score['en'] += 2; }
    // « a esposa de… », « o pai de… » : l'article du portugais (l'espagnol dit « la », « el ») ; « de tantes van… » : le néerlandais
    if (preg_match('/^(?:a|o|as|os)\s+\p{Ll}{3,}/u', $q) && !preg_match('/^(?:a|o)\s+(?:la|el|los|las|lo|l\'|le|les)\b/iu', $q)) { $score['pt']++; }
    if (preg_match('/(?<![\p{L}])(?:de|het)\s+\p{Ll}+\s+van(?![\p{L}])/u', $q)) { $score['nl'] += 2; }
    // « papa » se dit aussi en français : l'accent (papá, papà) ou l'article (el papa, il papà) dit la langue
    if (preg_match('/(?<![\p{L}])(?:papás?|(?:el|los)\s+papas?)(?![\p{L}])/iu', $q)) { $score['es'] += 2; }
    if (preg_match('/(?<![\p{L}])(?:papà|il\s+papa|papa\s+di|parenti\s+d(?:i|el|ella|ei|egli|elle))(?![\p{L}])/iu', $q)) { $score['it'] += 2; }
    if (preg_match('/(?<![\p{L}])(?:do|did)\s+(?:i|we)\s+have(?![\p{L}])/iu', $q)) { $score['en'] += 2; }
    if (preg_match('/(?<![\p{L}])habe?\s+ich(?![\p{L}])/iu', $q)) { $score['de'] += 2; }
    if (preg_match('/[¿¡]|(?<![\p{L}])[qQ]ué(?![\p{L}])/u', $q)) { $score['es']++; }
    // « mój tata », « żony » : des lettres qui ne sont qu'au polonais ; « mama Jana Duranda » : un nom de la base au génitif polonais
    if (preg_match('/(?<![\p{L}])(?:[Mm]ój|\p{Ll}*[łąężśź]\p{Ll}*)(?![\p{L}])/u', $q)) { $score['pl']++; }
    if (preg_match('/^\W*(?:mama|tata)\s+(?:\p{Lu}\p{L}+\s+)*(\p{Lu}\p{L}{2,})a\W*$/u', $q, $m) && isset($nameWords[qi_fold($m[1])]) && !isset($nameWords[qi_fold($m[1] . 'a')])) { $score['pl'] += 2; }
    // une langue ajoutée : des tournures qui ne sont qu'à elle (« mama lui Jean Durand » : roumain) ; clé facultative « detect » : motif → points
    foreach (qi_langs() as $l) { foreach (qi_pack($l)['detect'] ?? [] as $re => $n) { if (preg_match($re, $q)) { $score[$l] = ($score[$l] ?? 0) + $n; } } }
    $frScore = $score['fr']; unset($score['fr']);
    $best = max($score);
    if ($best <= $frScore || $best < 1) { return ['fr']; }
    $top = array_keys(array_filter($score, static fn($v) => $v === $best));
    $one = in_array($ui, $top, true) ? $ui : $top[0];
    return $one === $ui ? [$one] : [$one, ...array_values(array_intersect($top, qi_pack($one)['near'] ?? []))];
}

/** le métier au pluriel quand le mot de la question l'est (« bakers » → « boulangers ») */
function qi_occ_plural(string $fr, string $said, string $lang): string
{
    $f = qi_fold($said);
    if (preg_match('/[sxz]$/', $fr) || str_contains($fr, '-') || str_contains($f, ' ')) { return $fr; }
    $plural = match ($lang) {
        'en' => (bool) preg_match('/(?<!s)s$|men$/', $f), 'es', 'pt' => str_ends_with($f, 's'), 'it' => (bool) preg_match('/i$/', $f),
        'de' => (bool) preg_match('/(innen|leute|manner)$/', $f), 'nl' => (bool) preg_match('/(s|en)$/', $f), 'pl' => (bool) preg_match('/(owie|cy|rze|ow|ami|ach|i|y)$/', $f), default => ($x = qi_pack($lang)['occ_plural'] ?? '') !== '' && preg_match($x, $f) === 1,
    };
    return $plural ? $fr . 's' : $fr;
}

/** les métiers d'une langue (formes de QI_OCC et leurs fins), pour reconnaître la langue : une expression rationnelle */
function qi_occ_regex(string $lang): string
{
    static $memo = [];
    if (isset($memo[$lang])) { return $memo[$lang]; }
    $w = [];
    foreach (qi_occ($lang) as $forms) { foreach (explode('|', $forms) as $x) { if ($x !== '' && !str_contains($x, ' ') && strlen($x) > 3) { $w[] = preg_quote(qi_fold($x), '/'); } } }
    return $memo[$lang] = $w ? '/^(?:' . implode('|', $w) . ')' . (QI_OCC_END[$lang] ?? qi_pack($lang)['occ_end'] ?? '') . '$/u' : '/(?!)/';
}

/** ordinaux et nombres écrits en lettres (sans accents), par langue */
const QI_NUMBERS = [
    'en' => ['two' => 2, 'three' => 3, 'four' => 4, 'five' => 5, 'six' => 6, 'seven' => 7, 'eight' => 8, 'nine' => 9, 'ten' => 10, 'eleven' => 11, 'twelve' => 12, 'thirteen' => 13, 'fourteen' => 14, 'fifteen' => 15, 'sixteen' => 16, 'seventeen' => 17, 'eighteen' => 18, 'nineteen' => 19, 'twenty' => 20, 'thirty' => 30, 'forty' => 40, 'fifty' => 50, 'sixty' => 60, 'seventy' => 70, 'eighty' => 80, 'ninety' => 90, 'hundred' => 100],
    'es' => ['dos' => 2, 'tres' => 3, 'cuatro' => 4, 'cinco' => 5, 'seis' => 6, 'siete' => 7, 'ocho' => 8, 'nueve' => 9, 'diez' => 10, 'once' => 11, 'doce' => 12, 'trece' => 13, 'catorce' => 14, 'quince' => 15, 'dieciseis' => 16, 'diecisiete' => 17, 'dieciocho' => 18, 'diecinueve' => 19, 'veinte' => 20, 'treinta' => 30, 'cuarenta' => 40, 'cincuenta' => 50, 'sesenta' => 60, 'setenta' => 70, 'ochenta' => 80, 'noventa' => 90, 'cien' => 100],
    'de' => ['zwei' => 2, 'drei' => 3, 'vier' => 4, 'funf' => 5, 'sechs' => 6, 'sieben' => 7, 'acht' => 8, 'neun' => 9, 'zehn' => 10, 'elf' => 11, 'zwolf' => 12, 'dreizehn' => 13, 'vierzehn' => 14, 'funfzehn' => 15, 'sechzehn' => 16, 'siebzehn' => 17, 'achtzehn' => 18, 'neunzehn' => 19, 'zwanzig' => 20, 'dreissig' => 30, 'vierzig' => 40, 'funfzig' => 50, 'sechzig' => 60, 'siebzig' => 70, 'achtzig' => 80, 'neunzig' => 90, 'hundert' => 100],
    'it' => ['due' => 2, 'tre' => 3, 'quattro' => 4, 'cinque' => 5, 'sei' => 6, 'sette' => 7, 'otto' => 8, 'nove' => 9, 'dieci' => 10, 'undici' => 11, 'dodici' => 12, 'tredici' => 13, 'quattordici' => 14, 'quindici' => 15, 'sedici' => 16, 'diciassette' => 17, 'diciotto' => 18, 'diciannove' => 19, 'venti' => 20, 'trenta' => 30, 'quaranta' => 40, 'cinquanta' => 50, 'sessanta' => 60, 'settanta' => 70, 'ottanta' => 80, 'novanta' => 90, 'cento' => 100],
    'pt' => ['dois' => 2, 'duas' => 2, 'tres' => 3, 'quatro' => 4, 'cinco' => 5, 'seis' => 6, 'sete' => 7, 'oito' => 8, 'nove' => 9, 'dez' => 10, 'onze' => 11, 'doze' => 12, 'treze' => 13, 'catorze' => 14, 'quinze' => 15, 'dezasseis' => 16, 'dezesseis' => 16, 'dezassete' => 17, 'dezessete' => 17, 'dezoito' => 18, 'dezanove' => 19, 'dezenove' => 19, 'vinte' => 20, 'trinta' => 30, 'quarenta' => 40, 'cinquenta' => 50, 'sessenta' => 60, 'setenta' => 70, 'oitenta' => 80, 'noventa' => 90, 'cem' => 100],
    'pl' => ['dwa' => 2, 'dwie' => 2, 'dwoch' => 2, 'dwoje' => 2, 'dwojga' => 2, 'trzy' => 3, 'trzech' => 3, 'troje' => 3, 'cztery' => 4, 'czterech' => 4, 'piec' => 5, 'pieciu' => 5, 'piecioro' => 5, 'szesc' => 6, 'siedem' => 7, 'osiem' => 8, 'dziewiec' => 9, 'dziesiec' => 10, 'jedenascie' => 11, 'dwanascie' => 12, 'trzynascie' => 13, 'czternascie' => 14, 'pietnascie' => 15, 'szesnascie' => 16, 'siedemnascie' => 17, 'osiemnascie' => 18, 'dziewietnascie' => 19, 'dwadziescia' => 20, 'trzydziesci' => 30, 'czterdziesci' => 40, 'piecdziesiat' => 50, 'szescdziesiat' => 60, 'siedemdziesiat' => 70, 'osiemdziesiat' => 80, 'dziewiecdziesiat' => 90, 'sto' => 100],
    'nl' => ['twee' => 2, 'drie' => 3, 'vier' => 4, 'vijf' => 5, 'zes' => 6, 'zeven' => 7, 'acht' => 8, 'negen' => 9, 'tien' => 10, 'elf' => 11, 'twaalf' => 12, 'dertien' => 13, 'veertien' => 14, 'vijftien' => 15, 'zestien' => 16, 'zeventien' => 17, 'achttien' => 18, 'negentien' => 19, 'twintig' => 20, 'dertig' => 30, 'veertig' => 40, 'vijftig' => 50, 'zestig' => 60, 'zeventig' => 70, 'tachtig' => 80, 'negentig' => 90, 'honderd' => 100],
];
/** les ordinaux des siècles (onzième à vingt et unième), sans accents */
const QI_ORDINALS = [
    'en' => ['eleventh' => 11, 'twelfth' => 12, 'thirteenth' => 13, 'fourteenth' => 14, 'fifteenth' => 15, 'sixteenth' => 16, 'seventeenth' => 17, 'eighteenth' => 18, 'nineteenth' => 19, 'twentieth' => 20, 'twenty-first' => 21, 'twenty first' => 21],
    'de' => ['elften' => 11, 'zwolften' => 12, 'dreizehnten' => 13, 'vierzehnten' => 14, 'funfzehnten' => 15, 'sechzehnten' => 16, 'siebzehnten' => 17, 'achtzehnten' => 18, 'neunzehnten' => 19, 'zwanzigsten' => 20, 'einundzwanzigsten' => 21],
    'nl' => ['elfde' => 11, 'twaalfde' => 12, 'dertiende' => 13, 'veertiende' => 14, 'vijftiende' => 15, 'zestiende' => 16, 'zeventiende' => 17, 'achttiende' => 18, 'negentiende' => 19, 'twintigste' => 20, 'eenentwintigste' => 21],
    'it' => ['duecento' => 13, 'trecento' => 14, 'quattrocento' => 15, 'cinquecento' => 16, 'seicento' => 17, 'settecento' => 18, 'ottocento' => 19, 'novecento' => 20, 'duemila' => 21],
];
/** les mois (formes sans accents ; le polonais au nominatif, au génitif et au locatif) */
const QI_MONTHS = [
    'en' => 'january february march april may june july august september october november december',
    'es' => 'enero febrero marzo abril mayo junio julio agosto septiembre|setiembre octubre noviembre diciembre',
    'de' => 'januar|jänner|janner februar|feber marz april mai juni juli august september oktober november dezember',
    'it' => 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre',
    'pt' => 'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro',
    'pl' => 'styczen|stycznia|styczniu luty|lutego|lutym marzec|marca|marcu kwiecien|kwietnia|kwietniu maj|maja|maju czerwiec|czerwca|czerwcu lipiec|lipca|lipcu sierpien|sierpnia|sierpniu wrzesien|wrzesnia|wrzesniu pazdziernik|pazdziernika|pazdzierniku listopad|listopada|listopadzie grudzien|grudnia|grudniu',
    'nl' => 'januari februari maart april mei juni juli augustus september oktober november december',
];
const QI_FR_MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/**
 * Les tournures de chaque langue → français, dans l'ordre (les plus longues et les plus précises d'abord). Chaque ligne :
 * [motif (sans accents, en minuscules ; les bords de mots sont ajoutés), français ($1, $2… = ce que le motif a pris)].
 * Mots repères : ⟨IN⟩ (« in », « en », « im », « w »…) devient « à » devant un lieu, « en » ailleurs ; ⟨Y⟩ = une année.
 */
function qi_rules(string $lang): array
{
    static $memo = [];
    if (isset($memo[$lang])) { return $memo[$lang]; }
    $Y = '(\d{3,4})'; $N = '(\d{1,3})';
    $R = []; $pack = qi_pack($lang);
    if (isset($pack['rules'])) { $R = $pack['rules']($Y, $N, (string) ($pack['months'] ?? '')); }
    switch ($lang) {
        case 'en':
            $R = [
                ["(?:who )?(?:was |were |is )?born on the same day as (?:me|myself|i was)|(?:who )?(?:has|have|shares?|share) (?:the same|my) birthday(?: as me)?", 'qui est né le même jour que moi'],
                ['(?:on )?the same (?:day|date) as (?:me|myself|i)', 'le même jour que moi'],
                ['how am i related to|my (?:relationship|link|connection|kinship) (?:with|to)|what is my relationship (?:with|to)', 'mon lien avec'],
                ['how old would', 'quel âge aurait'],
                ['how old (?:was|were|is|are|did)|how old|what age (?:was|were|did)|at what age', 'quel âge avait'],
                ['when (?:he|she|they) (?:got )?married|at (?:his|her|their) (?:marriage|wedding)', 'à son mariage'],
                ['when (?:he|she|they) died|at (?:his|her|their) death', 'à sa mort'],
                ['how many people (?:are there )?(?:in (?:the|my) (?:tree|database|family tree))?', 'combien de personnes'],
                ['how many', 'combien de'], ['how much', 'combien'],
                ['(?:who )?lived (?:the )?longest|longest[- ]lived|longest life|(?:who )?lived the longest life', 'qui a vécu le plus longtemps'],
                ['died (?:the )?youngest', 'mort le plus jeune'],
                ['(?:got )?married (?:the )?(?:youngest|earliest)|youngest (?:to (?:get )?marr(?:y|ied)|at marriage|when married)', "s'est marié le plus jeune"],
                ['(?:got )?married (?:the )?(?:oldest|latest)|oldest (?:to (?:get )?marr(?:y|ied)|at marriage)', "s'est marié le plus tard"],
                ['(?:the )?(?:biggest|largest|greatest) (?:age )?(?:gap|difference) (?:in age )?between (?:spouses|husband and wife|partners)|(?:biggest|largest) age gap', "plus grand écart d'âge entre époux"],
                ['(?:the )?most children|(?:the )?largest famil(?:y|ies)|(?:the )?biggest famil(?:y|ies)', "le plus d'enfants"],
                ['(?:who|which|what) (?:is|was|are|were) (?:the |my )?(?:oldest|earliest|most distant|furthest) ancestors?|(?:the |my )?(?:oldest|earliest|most distant|furthest) ancestors?', "quel est l'ancêtre le plus ancien"],
                ['average age at (?:the )?(?:birth of (?:the |their )?first child|first child|first birth)', "âge moyen au premier enfant"],
                ['average age at (?:first )?(?:marriage|wedding)', 'âge moyen au mariage'],
                ['average age at death|average age of death|average lifespan|life expectancy', 'âge moyen au décès'],
                ['on average|in average|averaged', 'en moyenne'], ['average|mean', 'moyen'], ['median age', 'âge médian'],
                ['(?:the )?(?:most|more) (?:common|frequent|popular|widespread|usual)', 'les plus fréquents'],
                ['(?:marry|married|get married|got married|marriages?|weddings?|wed) (?:the )?most', 'marié le plus'],
                ['(?:the )?most', 'le plus'],
                ['first names?|given names?|forenames?|christian names?', 'prénoms'], ['(?:sur|last |family )names?', 'noms'],
                ['lived through|experienced|went through|witnessed|knew', 'a connu'],
                ['(?:the )?great war|(?:the )?first world war|world war (?:one|1|i)|wwi|ww1|ww i|1914-18|14-18', 'la grande guerre'],
                ['(?:the )?second world war|world war (?:two|2|ii)|wwii|ww2|ww ii|1939-45|39-45', 'la seconde guerre mondiale'],
                ['(?:the )?franco-prussian war|(?:the )?war of 1870', 'la guerre de 1870'], ['(?:the )?algerian war', "la guerre d'algérie"],
                ['(?:the )?french revolution|the revolution', 'la révolution française'], ['(?:the )?first empire|(?:the )?napoleonic (?:era|wars|period)', 'le premier empire'],
                ['(?:the )?paris commune', 'la commune de paris'], ['(?:the )?spanish flu', 'la grippe espagnole'], ['(?:the )?belle epoque', 'la belle époque'],
                ['(?:killed|died|fallen|fell) (?:in|at|during) (?:the )?(?:war|combat|battle|action)|killed in action', 'mort à la guerre'],
                ['died for france|dead for france', 'mort pour la France'], ['(?:died|killed) during', 'mort pendant'],
                ['(?:were|was|are|is) not (?:(?:my|the) )?ancestors?|(?:are|were|is|was)n\'t (?:(?:my|the) )?ancestors?|not (?:among )?(?:my )?ancestors|non-ancestors', 'qui ne sont pas des ancêtres'],
                ['(?:without|with no|no|missing) (?:a |known )?(?:death date|date of death)|(?:without|with no) (?:known )?death', 'sans date de décès'],
                ['(?:without|with no|no|missing) (?:a |known )?(?:birth date|date of birth)|(?:without|with no) (?:known )?birth', 'sans date de naissance'],
                ['(?:without|with no|no|missing) (?:a |known )?(?:marriage date|date of marriage)', 'sans date de mariage'],
                ['(?:without|with no|no) (?:known )?parents', 'sans parents connus'], ['(?:without|with no|no) (?:any )?sources?|unsourced', 'sans source'],
                ['(?:without|with no|no) (?:known )?(?:occupation|profession|job|trade)s?', 'sans profession'],
                ['(?:with no|without|without any|no) children|childless|(?:who )?(?:had|have|has) no children', 'sans enfant'],
                ['(?:who )?(?:were |was |are |is )?never married|(?:who )?(?:were |was )?not married|unmarried|single', 'jamais mariés'],
                ['remarried|married (?:twice|several times|more than once)', 'remariés'],
                ['still alive|still living|alive|living', 'vivants'],
                ['is (?:still )?alive', 'vivants'],
                ['(?:who )?(?:was|were) ' . $N . '(?: years old| years)? in ' . $Y, 'qui avait $1 ans en $2'],
                ['in (?:the )?(\d{3})0s|(?:the )?(\d{3})0s', 'dans les années $1$20'],
                ['(?:circa|ca\.?|c\.|around|about|approximately|approx\.?|roughly) ' . $Y, 'vers $1'],
                ['between ' . $Y . ' and ' . $Y, 'entre $1 et $2'], ['from ' . $Y . ' (?:to|until|till) ' . $Y, 'de $1 à $2'],
                ['(?:before|until|till|prior to|up to) ' . $Y, 'avant $1'], ['(?:after|later than) ' . $Y, 'après $1'], ['since ' . $Y, 'depuis $1'],
                ['in (?:the )?year ' . $Y . '|in ' . $Y, 'en $1'],
                ['on the (\d{1,2})(?:st|nd|rd|th)? of', 'le $1'], ['on (?:the )?(\d{1,2})(?:st|nd|rd|th)?', 'le $1'], ['on an? (\d{1,2})(?:st|nd|rd|th)?', 'un $1'],
                ['in which month|which month|what month|in what month', 'en quel mois'], ['in which year|which year|what year', 'en quelle année'],
                ['at least', 'au moins'], ['more than|over', 'plus de'], ['less than|fewer than|under', 'moins de'], ['at most|no more than', 'au plus'], ['exactly', 'exactement'],
                ['(?:who )?had (?:some )?children|with children', 'ayant eu des enfants'],
                ['what (?:records|documents|certificates|acts) (?:am i|are) missing|which (?:records|documents|certificates|acts) (?:am i|are) missing|what am i missing|missing (?:records|documents|certificates)', 'quels actes me manquent'],
                ['where (?:to|should i|can i|could i|do i) (?:search|look|find|research)(?: for)?', 'où chercher'],
                ['tell me about|show me|who (?:is|was) this', 'parle-moi de'],
                ['in the case of|among', 'chez'], ['per couple', 'par couple'], ['per family', 'par famille'],
                ['(?:do|did) i have|have i', 'ai-je'], ['i have', "j'ai"],
                ['(?:named|called|whose first name is|with the first name|first-named)', 'prénommés'],
                ['(?:the )?same day', 'le même jour'],
                ['brothers and sisters|siblings', 'frères et sœurs'], ['half-brothers and (?:half-)?sisters|half-siblings|half siblings', 'demi-frères et demi-sœurs'],
                ['uncles and aunts|aunts and uncles', 'oncles et tantes'], ['nephews and nieces|nieces and nephews', 'neveux et nièces'],
                ['godparents|godfathers and godmothers', 'parrains et marraines'], ['brothers-in-law and sisters-in-law', 'beaux-frères et belles-sœurs'],
                ['(?:great-){2,}grand(\w+)', 'arrière-grand$1'], // le moteur ne va pas plus loin
                ['paternal grandparents', 'grands-parents paternels'], ['maternal grandparents', 'grands-parents maternels'],
                ['paternal grandfathers?', 'grands-pères paternels'], ['maternal grandfathers?', 'grands-pères maternels'],
                ['paternal grandmothers?', 'grands-mères paternelles'], ['maternal grandmothers?', 'grands-mères maternelles'],
                ['paternal uncles?', 'oncles paternels'], ['maternal uncles?', 'oncles maternels'], ['paternal aunts?', 'tantes paternelles'], ['maternal aunts?', 'tantes maternelles'],
                ['first cousins?|cousins german|full cousins?', 'cousins germains'], ['second cousins?', 'cousins issus de germains'], ['third cousins?', "cousins issus d'issus de germains"],
            ];
            break;
        case 'es':
            $R = [
                ['(?:(?:quien|quienes) )?(?:nacio|nacieron|ha nacido|han nacido|nacido|nacida|nacidos|nacidas)? ?el mismo dia que yo|en el mismo dia que yo|el mismo dia que (?:yo|mi)', 'qui est né le même jour que moi'],
                ['(?:cual es )?mi (?:relacion|parentesco|vinculo) con|como estoy emparentad[oa] con', 'mon lien avec'],
                ['que edad tendria|cuantos anos tendria', 'quel âge aurait'],
                ['que edad (?:tenia|tenian|tiene)|cuantos anos (?:tenia|tenian|tiene)|a que edad', 'quel âge avait'],
                ['al casarse|cuando se caso|en su boda|en su matrimonio|al contraer matrimonio', 'à son mariage'],
                ['al morir|cuando murio|a su muerte|en su muerte', 'à sa mort'],
                ['cuantas personas(?: hay)?(?: en (?:el arbol|la base|mi arbol))?', 'combien de personnes'],
                ['cuantos|cuantas', 'combien de'], ['cuanto', 'combien'],
                ['vivio (?:el |la )?mas (?:tiempo|anos)|vivio mas|ha vivido mas(?: tiempo)?|la vida mas larga|mas longev[oa]s?', 'a vécu le plus longtemps'],
                ['murio (?:el |la )?mas joven|murieron mas jovenes', 'mort le plus jeune'],
                ['se caso (?:el |la )?mas joven|se casaron mas jovenes|se caso (?:el |la )?mas pronto|se caso antes', "s'est marié le plus jeune"],
                ['se caso (?:el |la )?mas (?:tarde|mayor|viej[oa])|se casaron mas tarde', "s'est marié le plus tard"],
                ['(?:la )?mayor diferencia de edad entre (?:los )?(?:esposos|conyuges)', "plus grand écart d'âge entre époux"],
                ['(?:tiene |tuvo )?mas hijos|(?:la )?familia mas numerosa|(?:las )?familias mas numerosas', "le plus d'enfants"],
                ['(?:cual es |quien es )?(?:el |mi )?antepasado mas (?:antiguo|lejano|viejo)|(?:los )?antepasados mas (?:antiguos|lejanos)|(?:el )?ancestro mas antiguo', "quel est l'ancêtre le plus ancien"],
                ['edad media al (?:tener|nacer) (?:el |su )?primer hijo|edad media en el primer hijo', 'âge moyen au premier enfant'],
                ['edad media (?:al casarse|al matrimonio|en el matrimonio|de matrimonio|al primer matrimonio)', 'âge moyen au mariage'],
                ['edad media (?:al morir|a la muerte|de muerte|de defuncion|al fallecer)|esperanza de vida', 'âge moyen au décès'],
                ['de media|en promedio|de promedio|por termino medio|como media', 'en moyenne'], ['edad media|edad promedio', 'âge moyen'], ['medi[oa]|promedio', 'moyen'],
                ['(?:los |las )?mas (?:frecuentes|comunes|corrientes|habituales|populares|extendid[oa]s)', 'les plus fréquents'],
                ['se casaba(?:n)? mas|se casaron mas|hubo mas (?:bodas|matrimonios)|mas (?:bodas|matrimonios)', 'marié le plus'],
                ['(?:el |la |los |las )?mas', 'le plus'],
                ['nombres de pila|nombres', 'prénoms'], ['apellidos?', 'noms'],
                ['vivio|vivieron|vivio durante|conocio|conocieron|paso por|atraveso', 'a connu'],
                ['(?:la )?gran guerra|(?:la )?primera guerra mundial|(?:la )?guerra del 14|1914-1918', 'la grande guerre'],
                ['(?:la )?segunda guerra mundial|1939-1945', 'la seconde guerre mondiale'], ['(?:la )?guerra franco-prusiana|(?:la )?guerra de 1870', 'la guerre de 1870'],
                ['(?:la )?guerra de argelia', "la guerre d'algérie"], ['(?:la )?revolucion francesa|la revolucion', 'la révolution française'],
                ['(?:el )?primer imperio|(?:la )?epoca napoleonica|(?:las )?guerras napoleonicas', 'le premier empire'], ['(?:la )?comuna de paris', 'la commune de paris'],
                ['(?:la )?gripe espanola', 'la grippe espagnole'], ['(?:la )?belle epoque', 'la belle époque'],
                ['murio en (?:la )?guerra|muertos en (?:la )?guerra|murieron en (?:la )?guerra|caidos en (?:la )?guerra|muert[oa]s? en combate', 'mort à la guerre'],
                ['muertos por francia|murio por francia', 'mort pour la France'], ['murio durante|murieron durante|muertos durante', 'mort pendant'],
                ['no (?:son|eran|es|era) (?:mis |sus )?antepasados', 'qui ne sont pas des ancêtres'],
                ['sin fecha de (?:muerte|defuncion|fallecimiento)', 'sans date de décès'], ['sin fecha de nacimiento', 'sans date de naissance'], ['sin fecha de (?:boda|matrimonio)', 'sans date de mariage'],
                ['sin padres(?: conocidos)?', 'sans parents connus'], ['sin fuentes?', 'sans source'], ['sin (?:oficio|profesion|ocupacion)(?: conocida)?', 'sans profession'],
                ['sin hijos|que no tuvieron hijos|que no tuvo hijos|ningun hijo', 'sans enfant'],
                ['(?:que )?nunca se casaron|(?:que )?nunca se caso|nunca casad[oa]s?|solter[oa]s?|no casad[oa]s?', 'jamais mariés'],
                ['se volvieron a casar|se volvio a casar|casad[oa]s? (?:dos|varias) veces|vuelt[oa]s? a casar', 'remariés'],
                ['todavia viv[oa]s?|aun viv[oa]s?|viv[oa]s?|con vida', 'vivants'],
                ['(?:quien |quienes )?(?:tenia|tenian) ' . $N . ' anos en ' . $Y, 'qui avait $1 ans en $2'],
                ['(?:en )?(?:los |la )?(?:anos|decada de(?: los)?) (\d{3})0', 'dans les années $10'],
                ['(?:hacia|alrededor de|cerca de|sobre|aproximadamente en|aprox\.?|circa|ca\.) (?:el )?' . $Y, 'vers $1'],
                ['entre ' . $Y . ' y ' . $Y, 'entre $1 et $2'], ['de ' . $Y . ' a ' . $Y . '|desde ' . $Y . ' hasta ' . $Y, 'de $1 à $2'],
                ['antes (?:de|del) (?:ano )?' . $Y . '|hasta ' . $Y, 'avant $1'], ['despues (?:de|del) (?:ano )?' . $Y, 'après $1'], ['desde ' . $Y, 'depuis $1'],
                ['en (?:el ano )?' . $Y, 'en $1'],
                ['(\d{1,2}) de (' . QI_MONTHS['es'] . ') de ' . $Y, '$1 $2 $3'], ['(\d{1,2}) de (' . QI_MONTHS['es'] . ')', '$1 $2'], ['(' . QI_MONTHS['es'] . ') de ' . $Y, '$1 $2'],
                ['el (\d{1,2})', 'le $1'],
                ['en que mes|en cual mes|que mes', 'en quel mois'], ['en que ano|que ano', 'en quelle année'],
                ['al menos|por lo menos', 'au moins'], ['mas de', 'plus de'], ['menos de', 'moins de'], ['como mucho|como maximo|a lo sumo', 'au plus'], ['exactamente', 'exactement'],
                ['que (?:tuvieron|tuvo) hijos|con hijos', 'ayant eu des enfants'],
                ['que actas me faltan|que documentos me faltan|que me falta|actas que faltan|documentos que faltan', 'quels actes me manquent'],
                ['donde buscar|donde (?:puedo|debo) buscar', 'où chercher'],
                ['hablame de|hableme de|dime quien es|quien era', 'parle-moi de'],
                ['entre (?:los|las)|en (?:los|las) casos? de', 'chez'], ['por pareja|por matrimonio', 'par couple'], ['por familia', 'par famille'],
                ['tengo', 'ai-je'], ['tengo yo', 'ai-je'],
                ['(?:que se llama(?:n|ba|ban)?|llamad[oa]s?|de nombre|con el nombre de)', 'prénommés'],
                ['primos? hermanos?|primas? hermanas?', 'cousins germains'], ['primos? segundos?|primas? segundas?', 'cousins issus de germains'], // avant « hermanos »
                ['medio hermanos|medios hermanos|hermanastros', 'demi-frères et demi-sœurs'], ['hermanos y hermanas|hermanos', 'frères et sœurs'],
                ['tios y tias|tios', 'oncles et tantes'], ['sobrinos y sobrinas|sobrinos', 'neveux et nièces'], ['padrinos', 'parrains et marraines'], ['cunados', 'beaux-frères et belles-sœurs'],
                ['abuelos paternos', 'grands-parents paternels'], ['abuelos maternos', 'grands-parents maternels'],
                ['abuelos? paternos?', 'grands-pères paternels'], ['abuelos? maternos?', 'grands-pères maternels'],
                ['abuelas? paternas?', 'grands-mères paternelles'], ['abuelas? maternas?', 'grands-mères maternelles'],
                ['tios? paternos?', 'oncles paternels'], ['tios? maternos?', 'oncles maternels'], ['tias? paternas?', 'tantes paternelles'], ['tias? maternas?', 'tantes maternelles'],
                ['bisabuelos|tatarabuelos', 'arrière-grands-parents'], ['bisabuelo|tatarabuelo', 'arrière-grands-pères'], ['bisabuelas?|tatarabuelas?', 'arrière-grands-mères'],
                ['bisnietos|tataranietos', 'arrière-petits-enfants'], ['bisnieto', 'arrière-petits-fils'], ['bisnietas?', 'arrière-petites-filles'],
                ['hijos e hijas', 'enfants'],
            ];
            break;
        case 'de':
            $R = [
                ['(?:wer (?:ist|wurde|hat) )?am (?:selben|gleichen) tag(?: (?:wie ich )?(?:geboren|zur welt gekommen))?(?: wie ich)?(?: geboren)?|den(?:selben| gleichen) geburtstag (?:wie ich|hat wie ich)', 'qui est né le même jour que moi'],
                ['wie bin ich (?:mit )?(.+?) verwandt', 'mon lien avec $1'], ['meine verwandtschaft mit|mein verwandtschaftsverhaltnis (?:zu|mit)', 'mon lien avec'],
                ['wie alt ware|wie alt waren', 'quel âge aurait'], // « wäre » / « wären » (Konjunktiv) : plus bas, « wie alt war » sans e
                ['wie alt (?:war|wurde|ist)|wie alt|in welchem alter|mit wie viel(?:en)? jahren', 'quel âge avait'],
                ['bei (?:seiner|ihrer) (?:heirat|hochzeit|eheschliessung|trauung)|als (?:er|sie) heiratete', 'à son mariage'],
                ['bei (?:seinem|ihrem) tod|als (?:er|sie) starb', 'à sa mort'],
                ['wie viele (?:personen|menschen|leute)(?: gibt es)?(?: im stammbaum| in der datenbank| in meinem stammbaum)?', 'combien de personnes'],
                ['wie viele|wieviele|wie viel|wieviel', 'combien de'],
                ['(?:hat )?am langsten gelebt|lebte am langsten|das langste leben|am altesten geworden', 'a vécu le plus longtemps'],
                ['(?:ist )?am jungsten gestorben|starb am jungsten', 'mort le plus jeune'],
                ['(?:hat )?am jungsten geheiratet|heiratete am jungsten|am fruhesten geheiratet|bei der heirat am jungsten', "s'est marié le plus jeune"],
                ['(?:hat )?am (?:spatesten|altesten) geheiratet|heiratete am spatesten', "s'est marié le plus tard"],
                ['(?:der )?grosste altersunterschied zwischen (?:den )?(?:ehepartnern|eheleuten|ehegatten)', "plus grand écart d'âge entre époux"],
                ['die meisten kinder|(?:die )?(?:grosste|kinderreichste) familie|(?:die )?kinderreichsten familien', "le plus d'enfants"],
                ['(?:wer ist |welcher ist )?(?:der |mein )?(?:alteste|fruheste|entfernteste)n? (?:vorfahr|vorfahre|ahn|urahn)(?:en|e|n)?', "quel est l'ancêtre le plus ancien"],
                ['durchschnittliche[snmr]? (?:alter )?(?:bei|zur) geburt des ersten kindes|alter beim ersten kind', 'âge moyen au premier enfant'],
                ['durchschnittliche[snmr]? heiratsalter|durchschnittliche[snmr]? alter bei der (?:heirat|hochzeit|ersten heirat)|heiratsalter im (?:durchschnitt|schnitt)', 'âge moyen au mariage'],
                ['durchschnittliche[snmr]? sterbealter|durchschnittliche[snmr]? alter (?:beim|bei) tod|lebenserwartung', 'âge moyen au décès'],
                ['sterbealter', 'âge au décès'], ['heiratsalter', 'âge au mariage'],
                ['im (?:durch)?schnitt|durchschnittlich|im mittel', 'en moyenne'], ['durchschnittliche[snmr]?|mittlere[snmr]?', 'moyen'],
                ['am (?:haufigsten|gebrauchlichsten|verbreitetsten|beliebtesten)|die (?:haufigsten|gebrauchlichsten|beliebtesten)', 'les plus fréquents'],
                ['(?:wurde|wird)? ?am meisten geheiratet|am meisten (?:hochzeiten|heiraten)|heirateten am meisten', 'marié le plus'],
                ['am meisten|die meisten', 'le plus'],
                ['vornamen?|rufnamen?', 'prénoms'], ['nachnamen?|familiennamen?|zunamen?', 'noms'],
                ['erlebt|miterlebt|durchlebt|gekannt', 'connu'],
                ['(?:den |der |dem )?ersten weltkrieg|(?:der |den |dem )?erste weltkrieg|(?:der |den |dem )?grosse[n]? krieg|1914-1918', 'la grande guerre'],
                ['(?:den |der |dem )?zweiten weltkrieg|(?:der )?zweite weltkrieg|1939-1945', 'la seconde guerre mondiale'],
                ['(?:den |der |dem )?deutsch-franzosischen krieg|(?:der )?deutsch-franzosische krieg|(?:der |den |dem )?krieg von 1870', 'la guerre de 1870'],
                ['(?:den |der |dem )?algerienkrieg', "la guerre d'algérie"], ['(?:die |der )?franzosische revolution|die revolution', 'la révolution française'],
                ['(?:das |dem )?erste[n]? kaiserreich|(?:die )?napoleonische[n]? (?:zeit|kriege)', 'le premier empire'], ['(?:die |der )?pariser kommune', 'la commune de paris'],
                ['(?:die |der )?spanische[n]? grippe', 'la grippe espagnole'], ['(?:die |der )?belle epoque', 'la belle époque'],
                ['im krieg gefallen|gefallen|im krieg gestorben|im krieg (?:ums leben gekommen|getotet)', 'mort à la guerre'],
                ['fur frankreich gestorben|fur frankreich gefallen', 'mort pour la France'], ['wahrend (?:des|der)', 'pendant'],
                ['(?:die )?(?:sind|waren|ist|war) (?:keine|nicht) (?:meine |die )?(?:vorfahren|ahnen|vorfahr)|keine vorfahren|nicht unter (?:meinen )?vorfahren', 'qui ne sont pas des ancêtres'],
                ['ohne (?:sterbedatum|todesdatum|todestag)|ohne bekannte[sn]? (?:sterbedatum|todesdatum)', 'sans date de décès'], ['ohne (?:bekannte[sn]? )?geburtsdatum', 'sans date de naissance'],
                ['ohne (?:bekannte[sn]? )?(?:heiratsdatum|hochzeitsdatum)', 'sans date de mariage'],
                ['ohne (?:bekannte )?eltern', 'sans parents connus'], ['ohne quellen?|ohne beleg(?:e)?', 'sans source'], ['ohne (?:bekannten )?beruf', 'sans profession'],
                ['ohne kinder|kinderlos|keine kinder', 'sans enfant'],
                ['nie verheiratet|nie geheiratet|niemals verheiratet|unverheiratet|ledig|nicht verheiratet', 'jamais mariés'],
                ['wieder verheiratet|wiederverheiratet|zweimal verheiratet|mehrmals verheiratet|erneut geheiratet', 'remariés'],
                ['noch am leben|noch lebend|am leben|lebend(?:e|en)?', 'vivants'],
                ['(?:wer )?(?:war|waren|wurde) ' . $Y . ' ' . $N . '(?: jahre(?: alt)?)?', 'qui avait $2 ans en $1'], ['wie (?:war|was) ' . $N . ' (?:in |im jahr )' . $Y, 'qui avait $1 ans en $2'],
                ['(?:wer )?(?:war|waren|wurde) ' . $N . '(?: jahre(?: alt)?)? (?:im jahr(?:e)? |in )?' . $Y, 'qui avait $1 ans en $2'],
                ['(?:in den )?(\d{3})0er(?: jahren| jahre)?', 'dans les années $10'],
                ['(?:um|ca\.?|circa|etwa|ungefahr|gegen) ' . $Y, 'vers $1'],
                ['zwischen ' . $Y . ' und ' . $Y, 'entre $1 et $2'], ['von ' . $Y . ' bis ' . $Y, 'de $1 à $2'],
                ['vor (?:dem jahr(?:e)? )?' . $Y . '|bis ' . $Y, 'avant $1'], ['nach (?:dem jahr(?:e)? )?' . $Y, 'après $1'], ['seit ' . $Y, 'depuis $1'],
                ['im jahr(?:e)? ' . $Y . '|in ' . $Y, 'en $1'],
                ['(\d{1,2})\.? (' . QI_MONTHS['de'] . ')', '$1 $2'], ['am (\d{1,2})', 'le $1'], ['an einem (\d{1,2})', 'un $1'],
                ['in welchem monat|welcher monat|welchen monat', 'en quel mois'], ['in welchem jahr|welches jahr', 'en quelle année'],
                ['mindestens|wenigstens', 'au moins'], ['mehr als|uber', 'plus de'], ['weniger als|unter', 'moins de'], ['hochstens|nicht mehr als', 'au plus'], ['genau', 'exactement'],
                ['die kinder hatten|mit kindern', 'ayant eu des enfants'],
                ['welche (?:urkunden|akten|dokumente) fehlen(?: mir)?|was fehlt mir|fehlende (?:urkunden|akten|dokumente)', 'quels actes me manquent'],
                ['wo (?:soll ich |kann ich )?(?:suchen|finden|nachsehen|forschen)', 'où chercher'],
                ['erzahl mir von|erzahle mir von|erzahl mir uber|wer ist das', 'parle-moi de'],
                ['pro paar|pro ehepaar|je paar', 'par couple'], ['pro familie|je familie', 'par famille'], ['bei den|unter den', 'chez'],
                ['habe ich|hab ich', 'ai-je'],
                ['namens|mit (?:dem )?vornamen|genannt', 'prénommés'],
                ['geschwister|bruder und schwestern', 'frères et sœurs'], ['halbgeschwister', 'demi-frères et demi-sœurs'],
                ['onkel und tanten|tanten und onkel', 'oncles et tantes'], ['neffen und nichten|nichten und neffen', 'neveux et nièces'],
                ['paten|taufpaten|patenonkel und patentanten', 'parrains et marraines'], ['schwager und schwagerinnen', 'beaux-frères et belles-sœurs'],
                ['grosseltern vaterlicherseits', 'grands-parents paternels'], ['grosseltern mutterlicherseits', 'grands-parents maternels'],
                ['grossvater vaterlicherseits|grossvater vaterlicherseits', 'grands-pères paternels'], ['grossvater mutterlicherseits', 'grands-pères maternels'],
                ['grossmutter vaterlicherseits', 'grands-mères paternelles'], ['grossmutter mutterlicherseits', 'grands-mères maternelles'],
                ['onkel vaterlicherseits', 'oncles paternels'], ['onkel mutterlicherseits', 'oncles maternels'], ['tanten? vaterlicherseits', 'tantes paternelles'], ['tanten? mutterlicherseits', 'tantes maternelles'],
                ['cousins? ersten grades|cousinen ersten grades|vettern ersten grades', 'cousins germains'], ['cousins? zweiten grades|cousinen zweiten grades', 'cousins issus de germains'],
            ];
            break;
        case 'it':
            $R = [
                ['(?:chi )?(?:e |sono )?(?:nat[oaie] )?(?:lo stesso giorno|nello stesso giorno|il mio stesso giorno) (?:di me|mio|in cui sono nato|in cui sono nata)|(?:chi )?(?:e |sono )?nat[oaie] lo stesso giorno di me', 'qui est né le même jour que moi'],
                ['(?:qual e )?(?:il )?mio (?:legame|rapporto|grado di parentela) con|come sono imparentat[oa] con', 'mon lien avec'],
                ['quanti anni avrebbe|quanti anni avrebbero|che eta avrebbe', 'quel âge aurait'],
                ['quanti anni (?:aveva|avevano|ha)|che eta (?:aveva|avevano|ha)|a che eta|a quale eta', 'quel âge avait'],
                ['al (?:suo )?matrimonio|quando si e sposat[oa]|alle (?:sue )?nozze', 'à son mariage'],
                ['alla (?:sua )?morte|quando e mort[oa]', 'à sa mort'],
                ['quante persone(?: ci sono)?(?: nell.albero| nel database| nel mio albero)?', 'combien de personnes'],
                ['quanti|quante', 'combien de'], ['quanto', 'combien'],
                ['(?:e |ha )?vissut[oa] (?:piu a lungo|di piu|piu anni)|la vita piu lunga|piu longev[oaie]', 'a vécu le plus longtemps'],
                ['(?:e )?mort[oa] (?:piu giovane|per primo)', 'mort le plus jeune'],
                ['(?:si e |si sono )?sposat[oaie] (?:piu giovani?|prima|piu presto)', "s'est marié le plus jeune"],
                ['(?:si e |si sono )?sposat[oaie] (?:piu tardi|piu vecchi[oa]?|piu anzian[oa])', "s'est marié le plus tard"],
                ['(?:la )?maggiore differenza di eta (?:tra|fra) (?:i )?(?:coniugi|sposi)', "plus grand écart d'âge entre époux"],
                ['(?:ha )?piu figli|(?:la )?famiglia piu numerosa|(?:le )?famiglie piu numerose', "le plus d'enfants"],
                ['(?:qual e |chi e )?(?:l\'|il |mio )?antenat[oi] piu (?:antic[oh]i?|lontan[oi]|vecchi[oa]?)', "quel est l'ancêtre le plus ancien"],
                ['eta media (?:alla nascita del primo figlio|al primo figlio)', 'âge moyen au premier enfant'],
                ['eta media (?:al matrimonio|al primo matrimonio|alle nozze|di matrimonio)', 'âge moyen au mariage'],
                ['eta media (?:alla morte|di morte|al decesso)|speranza di vita|aspettativa di vita', 'âge moyen au décès'],
                ['in media|mediamente|di media', 'en moyenne'], ['eta media', 'âge moyen'], ['medi[oa]', 'moyen'],
                ['(?:i |le )?piu (?:frequenti|comuni|diffus[ie]|popolari|usat[ie])', 'les plus fréquents'],
                ['(?:ci )?si sposava(?:no)? di piu|ci si sposava di piu|si sono sposati di piu|piu matrimoni', 'marié le plus'],
                ['(?:il |la |i |le )?piu|di piu', 'le plus'],
                ['nomi di battesimo|nomi propri|nomi', 'prénoms'], ['cognomi?', 'noms'],
                ['ha vissuto|hanno vissuto|ha conosciuto|hanno conosciuto|ha attraversato|ha passato', 'a connu'],
                ['(?:la )?grande guerra|(?:la )?prima guerra mondiale|(?:la )?guerra del 15-18|1915-1918|1914-1918', 'la grande guerre'],
                ['(?:la )?seconda guerra mondiale|1939-1945|1940-1945', 'la seconde guerre mondiale'], ['(?:la )?guerra franco-prussiana|(?:la )?guerra del 1870', 'la guerre de 1870'],
                ['(?:la )?guerra d\'algeria', "la guerre d'algérie"], ['(?:la )?rivoluzione francese|la rivoluzione', 'la révolution française'],
                ['(?:il )?primo impero|(?:l\'|la )?eta napoleonica|(?:le )?guerre napoleoniche', 'le premier empire'], ['(?:la )?comune di parigi', 'la commune de paris'],
                ['(?:la )?(?:febbre|influenza) spagnola|la spagnola', 'la grippe espagnole'], ['(?:la )?belle epoque', 'la belle époque'],
                ['mort[oaie] in guerra|cadut[oaie] in guerra|cadut[oaie]|mort[oaie] al fronte|mort[oaie] in combattimento', 'mort à la guerre'],
                ['mort[oaie] per la francia', 'mort pour la France'], ['mort[oaie] durante', 'mort pendant'],
                ['(?:che )?non (?:sono|erano|e|era) (?:dei |degli |miei |i miei )?antenati', 'qui ne sont pas des ancêtres'],
                ['senza data di (?:morte|decesso)', 'sans date de décès'], ['senza data di nascita', 'sans date de naissance'], ['senza data di matrimonio', 'sans date de mariage'],
                ['senza genitori(?: noti| conosciuti)?', 'sans parents connus'], ['senza fonti?', 'sans source'], ['senza (?:mestiere|professione|lavoro)', 'sans profession'],
                ['senza figli|che non hanno avuto figli|nessun figlio', 'sans enfant'],
                ['mai sposat[oaie]|non sposat[oaie]|celib[ei]|nubil[ei]|scapol[oi]', 'jamais mariés'],
                ['risposat[oaie]|sposat[oaie] (?:due|piu) volte', 'remariés'],
                ['ancora viv[oaie]|ancora in vita|in vita|viv[oaie]|viventi', 'vivants'],
                ['(?:chi )?(?:aveva|avevano) ' . $N . ' anni (?:nel|in) ' . $Y, 'qui avait $1 ans en $2'],
                ['(?:negli |gli )?anni (\d{3})0', 'dans les années $10'],
                ['(?:verso il|verso|intorno al|circa nel|circa il|circa|attorno al|ca\.) ' . $Y, 'vers $1'],
                ['(?:tra|fra) (?:il )?' . $Y . ' e (?:il )?' . $Y, 'entre $1 et $2'], ['dal ' . $Y . ' al ' . $Y, 'de $1 à $2'],
                ['prima del ' . $Y . '|prima di ' . $Y . '|fino al ' . $Y, 'avant $1'], ['dopo il ' . $Y . '|dopo ' . $Y, 'après $1'], ['dal ' . $Y, 'depuis $1'],
                ['nel(?:l\'anno)? ' . $Y . '|in ' . $Y, 'en $1'],
                ['il (\d{1,2})', 'le $1'],
                ['in quale mese|in che mese|quale mese', 'en quel mois'], ['in quale anno|in che anno', 'en quelle année'],
                ['almeno', 'au moins'], ['piu di', 'plus de'], ['meno di', 'moins de'], ['al massimo|non piu di', 'au plus'], ['esattamente', 'exactement'],
                ['che hanno avuto figli|con figli', 'ayant eu des enfants'],
                ['quali atti mi mancano|cosa mi manca|atti mancanti|documenti mancanti', 'quels actes me manquent'],
                ['dove cercare|dove posso cercare|dove devo cercare', 'où chercher'],
                ['parlami di|chi e questo', 'parle-moi de'],
                ['per coppia', 'par couple'], ['per famiglia', 'par famille'], ['(?:tra|fra) (?:le|i|gli)', 'chez'],
                ['ha avuto|ha avut[oa]|ebbe', 'a eu'], ['hanno avuto|ebbero', 'ont eu'], ['(?:ne )?ho', 'ai-je'],
                ['(?:chiamat[oaie]|di nome|che si chiama(?:no|va|vano)?)', 'prénommés'],
                ['fratelli e sorelle|fratelli', 'frères et sœurs'], ['fratellastri|sorellastre|mezzi fratelli', 'demi-frères et demi-sœurs'],
                ['zii e zie|zii', 'oncles et tantes'], ['padrini e madrine', 'parrains et marraines'], ['cognati e cognate|cognati', 'beaux-frères et belles-sœurs'],
                ['nonni paterni', 'grands-parents paternels'], ['nonni materni', 'grands-parents maternels'],
                ['nonno paterno', 'grands-pères paternels'], ['nonno materno', 'grands-pères maternels'], ['nonn[ae] patern[ae]', 'grands-mères paternelles'], ['nonn[ae] matern[ae]', 'grands-mères maternelles'],
                ['zii? patern[oi]', 'oncles paternels'], ['zii? matern[oi]', 'oncles maternels'], ['zi[ae] patern[ae]', 'tantes paternelles'], ['zi[ae] matern[ae]', 'tantes maternelles'],
                ['cugin[oi] (?:primi|di primo grado)|cugin[ae] (?:prime|di primo grado)', 'cousins germains'], ['cugin[oiae] di secondo grado', 'cousins issus de germains'],
                ['bisnonni|trisnonni', 'arrière-grands-parents'], ['bisnonno|trisnonno', 'arrière-grands-pères'], ['bisnonn[ae]|trisnonn[ae]', 'arrière-grands-mères'],
                ['pronipoti', 'arrière-petits-enfants'],
            ];
            break;
        case 'pt':
            $R = [
                ['(?:quem )?(?:nasceu|nasceram|nascid[oa]s?)? ?(?:no|o) mesmo dia (?:que|do que) eu|no mesmo dia que eu', 'qui est né le même jour que moi'],
                ['(?:qual e )?(?:a )?minha (?:ligacao|relacao|parentesco) com|como estou relacionad[oa] com', 'mon lien avec'],
                ['que idade teria|quantos anos teria', 'quel âge aurait'],
                ['que idade (?:tinha|tinham|tem)|quantos anos (?:tinha|tinham|tem)|com que idade|a que idade', 'quel âge avait'],
                ['quando (?:se )?casou|no (?:seu )?casamento|ao casar', 'à son mariage'],
                ['quando morreu|a (?:sua )?morte|ao morrer', 'à sa mort'],
                ['quantas pessoas(?: ha)?(?: na arvore| na base| na minha arvore)?', 'combien de personnes'],
                ['quantos|quantas', 'combien de'], ['quanto', 'combien'],
                ['viveu (?:o |a )?mais(?: tempo| anos)?|a vida mais longa|mais longev[oa]s?', 'a vécu le plus longtemps'],
                ['morreu (?:o |a )?mais nov[oa]|morreu mais jovem', 'mort le plus jeune'],
                ['(?:se )?casou (?:o |a )?mais (?:nov[oa]|jovem|cedo)|casaram mais novos', "s'est marié le plus jeune"],
                ['(?:se )?casou (?:o |a )?mais (?:tarde|velh[oa])', "s'est marié le plus tard"],
                ['(?:a )?maior diferenca de idade entre (?:os )?(?:conjuges|esposos)', "plus grand écart d'âge entre époux"],
                ['(?:tem |teve )?mais filhos|(?:a )?familia mais numerosa|(?:as )?familias mais numerosas', "le plus d'enfants"],
                ['(?:qual e |quem e )?(?:o |meu )?antepassado mais (?:antigo|remoto|velho)|(?:os )?antepassados mais antigos|(?:o )?ancestral mais antigo', "quel est l'ancêtre le plus ancien"],
                ['idade media (?:ao primeiro filho|ao nascimento do primeiro filho)', 'âge moyen au premier enfant'],
                ['idade media (?:ao casar|ao casamento|no casamento|de casamento|ao primeiro casamento)', 'âge moyen au mariage'],
                ['idade media (?:a|na|de) morte|idade media ao morrer|esperanca de vida', 'âge moyen au décès'],
                ['em media|na media|de media', 'en moyenne'], ['idade media', 'âge moyen'], ['medi[oa]', 'moyen'],
                ['(?:os |as )?mais (?:frequentes|comuns|correntes|populares|habituais)', 'les plus fréquents'],
                ['(?:se )?casava(?:m)? mais|(?:se )?casaram mais|mais casamentos', 'marié le plus'],
                ['(?:o |a |os |as )?mais', 'le plus'],
                ['nomes proprios|primeiros nomes|nomes de batismo|nomes', 'prénoms'], ['apelidos?|sobrenomes?', 'noms'],
                ['viveu|viveram|conheceu|conheceram|atravessou|passou por', 'a connu'],
                ['(?:a )?grande guerra|(?:a )?primeira guerra mundial|1914-1918', 'la grande guerre'],
                ['(?:a )?segunda guerra mundial|1939-1945', 'la seconde guerre mondiale'], ['(?:a )?guerra franco-prussiana|(?:a )?guerra de 1870', 'la guerre de 1870'],
                ['(?:a )?guerra da argelia', "la guerre d'algérie"], ['(?:a )?revolucao francesa|a revolucao', 'la révolution française'],
                ['(?:o )?primeiro imperio|(?:a )?era napoleonica|(?:as )?guerras napoleonicas', 'le premier empire'], ['(?:a )?comuna de paris', 'la commune de paris'],
                ['(?:a )?gripe espanhola|(?:a )?pneumonica', 'la grippe espagnole'], ['(?:a )?belle epoque', 'la belle époque'],
                ['morreu na guerra|mortos na guerra|morreram na guerra|caidos na guerra|mort[oa]s? em combate', 'mort à la guerre'],
                ['mortos pela franca|morreu pela franca', 'mort pour la France'], ['morreu durante|morreram durante|mortos durante', 'mort pendant'],
                ['(?:que )?nao (?:sao|eram|e|era) (?:meus |os meus )?antepassados', 'qui ne sont pas des ancêtres'],
                ['sem data de (?:morte|obito|falecimento)', 'sans date de décès'], ['sem data de nascimento', 'sans date de naissance'], ['sem data de casamento', 'sans date de mariage'],
                ['sem pais(?: conhecidos)?', 'sans parents connus'], ['sem fontes?', 'sans source'], ['sem (?:profissao|oficio|ocupacao)', 'sans profession'],
                ['sem filhos|que nao tiveram filhos|nenhum filho', 'sans enfant'],
                ['nunca (?:se )?casaram|nunca casad[oa]s?|solteir[oa]s?|nao casad[oa]s?', 'jamais mariés'],
                ['voltaram a casar|voltou a casar|casad[oa]s? (?:duas|varias) vezes|recasad[oa]s?', 'remariés'],
                ['ainda viv[oa]s?|viv[oa]s?|com vida', 'vivants'],
                ['(?:quem )?(?:tinha|tinham) ' . $N . ' anos em ' . $Y, 'qui avait $1 ans en $2'],
                ['(?:nos |na )?(?:anos|decada de) (\d{3})0', 'dans les années $10'],
                ['(?:por volta de|cerca de|perto de|aproximadamente em|aprox\.?|circa|ca\.) ' . $Y, 'vers $1'],
                ['entre ' . $Y . ' e ' . $Y, 'entre $1 et $2'], ['de ' . $Y . ' a ' . $Y, 'de $1 à $2'],
                ['antes de ' . $Y . '|ate ' . $Y, 'avant $1'], ['depois de ' . $Y . '|apos ' . $Y, 'après $1'], ['desde ' . $Y, 'depuis $1'],
                ['em ' . $Y . '|no ano de ' . $Y, 'en $1$2'],
                ['(\d{1,2}) de (' . QI_MONTHS['pt'] . ') de ' . $Y, '$1 $2 $3'], ['(\d{1,2}) de (' . QI_MONTHS['pt'] . ')', '$1 $2'], ['(' . QI_MONTHS['pt'] . ') de ' . $Y, '$1 $2'],
                ['num (\d{1,2})|nalgum (\d{1,2})', 'un $1$2'], ['a (\d{1,2})|em (\d{1,2})', 'le $1$2'],
                ['em que mes|em qual mes|que mes', 'en quel mois'], ['em que ano|que ano', 'en quelle année'],
                ['pelo menos|ao menos', 'au moins'], ['mais de', 'plus de'], ['menos de', 'moins de'], ['no maximo|nao mais de', 'au plus'], ['exatamente|exactamente', 'exactement'],
                ['que tiveram filhos|com filhos', 'ayant eu des enfants'],
                ['que (?:atos|actos|registos|registros|documentos) me faltam|o que me falta|(?:atos|actos|documentos) em falta', 'quels actes me manquent'],
                ['onde procurar|onde posso procurar|onde devo procurar', 'où chercher'],
                ['fala-me de|fale-me de|fala-me sobre|quem e este', 'parle-moi de'],
                ['por casal', 'par couple'], ['por familia', 'par famille'], ['nas|nos casos de', 'chez'],
                ['tenho', 'ai-je'],
                ['(?:chamad[oa]s?|de nome|que se chama(?:m|va|vam)?|com o nome)', 'prénommés'],
                ['irmaos e irmas|irmaos', 'frères et sœurs'], ['meios-irmaos|meio-irmaos|meias-irmas', 'demi-frères et demi-sœurs'],
                ['tios e tias|tios', 'oncles et tantes'], ['sobrinhos e sobrinhas|sobrinhos', 'neveux et nièces'], ['padrinhos', 'parrains et marraines'], ['cunhados', 'beaux-frères et belles-sœurs'],
                ['avos paternos', 'grands-parents paternels'], ['avos maternos', 'grands-parents maternels'],
                ['avo paterno|avos paternos', 'grands-pères paternels'], ['avo materno', 'grands-pères maternels'], ['avo paterna|avos paternas', 'grands-mères paternelles'], ['avo materna|avos maternas', 'grands-mères maternelles'],
                ['tios? paternos?', 'oncles paternels'], ['tios? maternos?', 'oncles maternels'], ['tias? paternas?', 'tantes paternelles'], ['tias? maternas?', 'tantes maternelles'],
                ['primos? direitos?|primos? em primeiro grau|primas? direitas?', 'cousins germains'], ['primos? em segundo grau', 'cousins issus de germains'],
                ['bisavos|trisavos', 'arrière-grands-parents'], ['bisavo|trisavo', 'arrière-grands-pères'], ['bisnetos|trinetos', 'arrière-petits-enfants'], ['bisneto', 'arrière-petits-fils'], ['bisnetas?', 'arrière-petites-filles'],
            ];
            break;
        case 'pl':
            $R = [
                ['(?:kto )?(?:urodzil(?:a|i|y)? sie )?(?:tego samego dnia|w tym samym dniu|w ten sam dzien) co ja(?: urodzil(?:a|i|y)? sie)?|ma (?:te same|takie same) urodziny co ja', 'qui est né le même jour que moi'],
                ['(?:jakie jest |jak jestem )?(?:moje )?pokrewienstwo z|jak jestem spokrewnion[ya] z|moj zwiazek z', 'mon lien avec'],
                ['ile lat mialby|ile lat mialaby|ile lat mieliby', 'quel âge aurait'],
                ['ile lat (?:mial|miala|mieli|ma)|w jakim wieku|w ktorym wieku', 'quel âge avait'],
                ['(?:w dniu|przy|podczas) (?:swojego )?slubu|gdy (?:sie )?(?:ozenil|wyszla za maz|pobrali)|w chwili slubu', 'à son mariage'],
                [',? (?:ktorzy|ktore|ktory|ktora) (?:wzieli|wzial|wziela|wziely) slub', ' mariés'], [',? (?:ktorzy|ktore|ktory|ktora) (?:sie )?urodzil(?:i|y|a)?(?: sie)?', ' nés'], [',? (?:ktorzy|ktore|ktory|ktora) zmarl(?:i|y|a)?', ' morts'],
                ['(?<!najmlodsi )(?<!najstarsi )(?:wzieli|wziely) slub', 'mariés'],
                ['w chwili smierci|w chwili zgonu|gdy zmarl|gdy zmarla|przy smierci', 'à sa mort'],
                ['ile (?:jest )?osob(?: jest)?(?: w drzewie| w bazie| w moim drzewie)?', 'combien de personnes'],
                ['ilu|ile', 'combien de'],
                ['zyl(?:a|i)? najdluzej|najdluzej zyl(?:a|i)?|najdluzsze zycie|najdluzej zyjac[ya]', 'a vécu le plus longtemps'],
                ['zmarl(?:a|i)? najmlodsz[aey]|najmlodsz[aey] zmarl(?:a|i)?', 'mort le plus jeune'],
                ['(?:kto )?najmlodsz[aey]i? (?:wzial|wziela|wzieli) slub|(?:wzial|wziela|wzieli) slub (?:jako )?najmlodsz[aey]i?|najmlodsz[aey]i? (?:sie )?(?:ozenil|wyszla za maz|pobral[ai]?)|najwczesniej (?:wzial|wziela) slub', "s'est marié le plus jeune"],
                ['najpozniej (?:wzial|wziela|wzieli) slub|najstarsz[aey]i? (?:wzial|wziela) slub', "s'est marié le plus tard"],
                ['najwieksza roznica wieku (?:miedzy|pomiedzy) malzonkami', "plus grand écart d'âge entre époux"],
                ['najwiecej dzieci|najliczniejsz[aey] rodzin[aey]|najwieksz[aey] rodzin[aey]', "le plus d'enfants"],
                ['(?:kto jest |kto byl |ktory jest )?(?:najdawniejsz|najstarsz|najodleglejsz)(?:ym|y|e|ego|ych|i) (?:przod(?:kiem|ek|kowie|kow|ka)|antenat(?:em|ow)?)', "quel est l'ancêtre le plus ancien"],
                ['sredni wiek (?:przy|w chwili) (?:narodzin(?:ach)? )?pierwszego dziecka', 'âge moyen au premier enfant'],
                ['sredni wiek (?:przy slubie|w chwili slubu|zawarcia malzenstwa|w dniu slubu)', 'âge moyen au mariage'],
                ['sredni wiek (?:zgonu|smierci|w chwili smierci|w chwili zgonu)|srednia dlugosc zycia', 'âge moyen au décès'],
                ['srednio|przecietnie|sredni[ao]', 'en moyenne'], ['sredni wiek', 'âge moyen'], ['sredni[aey]?', 'moyen'],
                ['najczestsz[aey]|najpopularniejsz[aey]|najbardziej popularne|najczesciej spotykane', 'les plus fréquents'],
                ['najczesciej (?:brano slub|zawierano (?:slub|malzenstwa)|pobierano sie|wychodzono za maz)', 'marié le plus'],
                ['najczesciej|najwiecej', 'le plus'],
                ['imiona|imion|imie', 'prénoms'], ['nazwiska|nazwisk|nazwisko', 'noms'],
                ['przezyl(?:a|i|y)?|przezywal(?:a|i)?', 'a connu'],
                ['(?:wielk(?:a|iej|ą|e) wojn(?:a|e|y|ie))|(?:pierwsz(?:a|ej|e) wojn(?:a|e|y|ie) swiatow(?:a|ej|e))|i wojn(?:a|e|y|ie) swiatow(?:a|ej|e)|1914-1918', 'la grande guerre'],
                ['(?:drug(?:a|iej|e) wojn(?:a|e|y|ie) swiatow(?:a|ej|e))|ii wojn(?:a|e|y|ie) swiatow(?:a|ej|e)|1939-1945', 'la seconde guerre mondiale'],
                ['wojn(?:a|e|y|ie) francusko-prusk(?:a|iej|e)|wojn(?:a|e|y|ie) 1870', 'la guerre de 1870'], ['wojn(?:a|e|y|ie) (?:w|o) algierii', "la guerre d'algérie"],
                ['rewolucj(?:a|e|i) francusk(?:a|iej|e)|rewolucj(?:a|e|i)', 'la révolution française'], ['pierwsz(?:e|ego) cesarstw(?:o|a)|epok(?:a|e|i) napoleonsk(?:a|iej|e)|wojn(?:y|ach) napoleonskich', 'le premier empire'],
                ['komun(?:a|e|y) paryzk(?:a|iej|e)', 'la commune de paris'], ['grypy hiszpanki|grypa hiszpanka|hiszpank(?:a|e|i)', 'la grippe espagnole'], ['belle epoque', 'la belle époque'],
                ['zgin(?:al|ela|eli)(?: na wojnie| na froncie| w walce)?|polegl(?:a|i)?|zmarl(?:a|i)? na wojnie', 'mort à la guerre'],
                ['zmarl(?:a|i)? za francje|polegl(?:a|i)? za francje', 'mort pour la France'], ['zmarl(?:a|i)? (?:w czasie|podczas)', 'mort pendant'], ['w czasie|podczas', 'pendant'],
                ['(?:ktorzy |ktore )?nie (?:sa|byli|byly|jest) (?:moimi )?przodkami|nie-przodkowie', 'qui ne sont pas des ancêtres'],
                ['bez daty (?:smierci|zgonu)', 'sans date de décès'], ['bez daty urodzenia', 'sans date de naissance'], ['bez daty slubu', 'sans date de mariage'],
                ['bez (?:znanych )?rodzicow', 'sans parents connus'], ['bez zrodel|bez zrodla', 'sans source'], ['bez zawodu', 'sans profession'],
                ['bez dzieci|bezdzietn(?:i|e|y|a)', 'sans enfant'],
                ['nigdy nie (?:wzial(?:a|i)? slubu|wyszla za maz|ozenil(?:i)? sie|zawarl(?:a|i)? malzenstwa)|niezameżn[ae]|niezamezn[ae]|nieozenien[iy]|kawaler(?:owie)?|panny|stanu wolnego', 'jamais mariés'],
                ['ponownie (?:wzial(?:a|i)? slub|ozenil(?:a|i)? sie)|(?:dwukrotnie|kilkakrotnie) (?:zonat|zamezn[ae])', 'remariés'],
                ['wciaz zyj[aą]c[yaei]|nadal zyj[aą]c[yaei]|zyj[aą]c[yaei]|zyj[aą]|przy zyciu', 'vivants'],
                ['(?:kto )?(?:mial|miala|mieli|mialy) ' . $N . ' lat (?:w|we) (?:roku )?' . $Y . '(?: r\.| roku)?', 'qui avait $1 ans en $2'],
                ['(?:w )?latach (\d{3})0(?:\.|-tych|tych)?', 'dans les années $10'],
                ['(?:okolo|ok\.|mniej wiecej|circa|ca\.) (?:roku )?' . $Y, 'vers $1'],
                ['(?:miedzy|pomiedzy) ' . $Y . ' (?:a|i) ' . $Y, 'entre $1 et $2'], ['od ' . $Y . ' do ' . $Y, 'de $1 à $2'],
                ['przed (?:rokiem )?' . $Y . '(?: r\.| rokiem)?|do ' . $Y . '(?: r\.| roku)?', 'avant $1'], ['po (?:roku )?' . $Y . '(?: r\.| roku)?', 'après $1'], ['od (?:roku )?' . $Y, 'depuis $1'],
                ['(?:w|we) (?:roku )?' . $Y . '(?: r\.| roku)?', 'en $1'],
                ['(\d{1,2})\.? (' . QI_MONTHS['pl'] . ')', '$1 $2'],
                ['w (?:ktorym|jakim) miesiacu|ktory miesiac', 'en quel mois'], ['w (?:ktorym|jakim) roku|ktory rok', 'en quelle année'],
                ['co najmniej|przynajmniej|conajmniej', 'au moins'], ['wiecej niz|ponad', 'plus de'], ['mniej niz', 'moins de'], ['co najwyzej|najwyzej', 'au plus'], ['dokladnie', 'exactement'],
                ['(?:ktorzy |ktore |ktory |ktora )?mieli dzieci|z dziecmi', 'ayant eu des enfants'],
                ['jakich aktow mi brakuje|czego mi brakuje|brakujace akty|brakujace dokumenty', 'quels actes me manquent'],
                ['gdzie szukac|gdzie moge szukac|gdzie powinienem szukac', 'où chercher'],
                ['opowiedz mi o|powiedz mi o|kim jest|kim byl|kim byla', 'parle-moi de'],
                ['na pare|na malzenstwo|na jedna pare', 'par couple'], ['na rodzine', 'par famille'], ['u|wsrod|posrod', 'chez'],
                ['mam|ja mam', 'ai-je'],
                ['o imieniu|nazywan[aiey]|imieniem', 'prénommés'],
                ['bracia i siostry|rodzenstwo|rodzenstwa', 'frères et sœurs'], ['przyrodnie rodzenstwo|przyrodni bracia', 'demi-frères et demi-sœurs'],
                ['wujkowie i ciotki|wujowie i ciotki|wujostwo', 'oncles et tantes'], ['bratankowie i bratanice|siostrzency i siostrzenice', 'neveux et nièces'],
                ['rodzice chrzestni|chrzestni', 'parrains et marraines'], ['szwagrowie i szwagierki', 'beaux-frères et belles-sœurs'],
                ['dziadkowie (?:ze strony ojca|ojczysci)|dziadkow (?:ze strony ojca)', 'grands-parents paternels'], ['dziadkowie (?:ze strony matki|macierzysci)|dziadkow ze strony matki', 'grands-parents maternels'],
                ['dziad(?:ek|ka|kowie) ze strony ojca', 'grands-pères paternels'], ['dziad(?:ek|ka|kowie) ze strony matki', 'grands-pères maternels'],
                ['bab(?:cia|ka|ki|cie|ci) ze strony ojca', 'grands-mères paternelles'], ['bab(?:cia|ka|ki|cie|ci) ze strony matki', 'grands-mères maternelles'],
                ['stryj(?:ek|kowie|owie|ow|a)?|wuj(?:ek|kowie|owie|ow|a)? ze strony ojca', 'oncles paternels'], ['wuj(?:ek|kowie|owie|ow|a)? ze strony matki', 'oncles maternels'],
                ['ciotk(?:a|i|ow)? ze strony ojca|stryjenk(?:a|i)', 'tantes paternelles'], ['ciotk(?:a|i|ow)? ze strony matki|wujenk(?:a|i)', 'tantes maternelles'],
                ['kuzyn(?:i|ow|em|a)? w pierwszej linii|kuzyn(?:i|ow)? pierwszego stopnia|brat(?:a|ow)? cioteczn(?:y|i|ych)|brat(?:a|ow)? stryjeczn(?:y|i|ych)', 'cousins germains'],
                ['kuzyn(?:i|ow)? drugiego stopnia', 'cousins issus de germains'],
                ['ojciec chrzestny|ojcowie chrzestni|ojca chrzestnego', 'parrains'], ['matka chrzestna|matki chrzestne|matke chrzestna', 'marraines'],
            ];
            break;
        case 'nl':
            $R = [
                ['(?:wie (?:is|werd) )?op (?:dezelfde|de zelfde|zelfde) dag(?: (?:als ik )?geboren)?(?: als ik)?(?: geboren)?|(?:heeft )?(?:dezelfde|zelfde) verjaardag als ik', 'qui est né le même jour que moi'],
                ['hoe ben ik (?:verwant )?(?:met|aan) (.+?) verwant', 'mon lien avec $1'], ['mijn (?:verwantschap|band|relatie) met|hoe ben ik verwant (?:met|aan)', 'mon lien avec'],
                ['hoe oud zou|hoe oud zouden', 'quel âge aurait'],
                ['hoe oud (?:was|waren|is|werd)|hoe oud|op welke leeftijd|op wat voor leeftijd', 'quel âge avait'],
                ['bij (?:zijn|haar|hun) (?:huwelijk|trouwen|bruiloft)|toen (?:hij|zij|ze) trouwde', 'à son mariage'],
                ['bij (?:zijn|haar|hun) (?:dood|overlijden)|toen (?:hij|zij|ze) stierf', 'à sa mort'],
                ['hoeveel (?:personen|mensen)(?: zijn er)?(?: in (?:de|mijn) (?:stamboom|database|boom))?', 'combien de personnes'],
                ['hoeveel', 'combien de'],
                ['(?:heeft )?het langst(?:e)? (?:geleefd|geleeft)|leefde het langst|het langste leven|het oudst geworden', 'a vécu le plus longtemps'],
                ['(?:is )?het jongst(?:e)? (?:gestorven|overleden)|stierf het jongst', 'mort le plus jeune'],
                ['trouwde het jongst(?:e)?|(?:is )?het jongst(?:e)? getrouwd|het vroegst getrouwd|trouwde het vroegst', "s'est marié le plus jeune"],
                ['trouwde het (?:laatst|oudst)(?:e)?|(?:is )?het (?:laatst|oudst)(?:e)? getrouwd', "s'est marié le plus tard"],
                ['(?:het )?grootste leeftijdsverschil tussen (?:de )?(?:echtgenoten|partners|huwelijkspartners)', "plus grand écart d'âge entre époux"],
                ['de meeste kinderen|het grootste gezin|het kinderrijkste gezin|de grootste gezinnen|de grootste familie', "le plus d'enfants"],
                ['(?:wie is |welke is )?(?:de |mijn )?(?:oudste|vroegste|verste) (?:voorouder|stamvader|voorvader)s?', "quel est l'ancêtre le plus ancien"],
                ['gemiddelde leeftijd bij (?:de geboorte van )?(?:het )?eerste kind', 'âge moyen au premier enfant'],
                ['gemiddelde leeftijd bij (?:het )?(?:huwelijk|trouwen|eerste huwelijk)|gemiddelde huwelijksleeftijd', 'âge moyen au mariage'],
                ['gemiddelde leeftijd bij (?:het )?(?:overlijden|dood|sterven)|gemiddelde sterfleeftijd|levensverwachting', 'âge moyen au décès'],
                ['gemiddeld|doorgaans|in doorsnee', 'en moyenne'], ['gemiddelde leeftijd', 'âge moyen'], ['gemiddelde', 'moyen'],
                ['komen het (?:meest|vaakst) voor|het (?:meest|vaakst) voorkomende?|(?:de |het )?(?:meest )?(?:voorkomende|gangbaarste|populairste|gewoonste|vaakste)', 'les plus fréquents'],
                ['werd (?:er )?het (?:meest|vaakst) getrouwd|trouwde men het (?:meest|vaakst)|(?:de )?meeste huwelijken', 'marié le plus'],
                ['het (?:meest|vaakst)|de meeste', 'le plus'],
                ['voornamen|voornaam|doopnamen', 'prénoms'], ['achternamen|achternaam|familienamen|familienaam', 'noms'],
                ['meegemaakt|beleefd|gekend|doorgemaakt', 'connu'],
                ['(?:de )?(?:groote|grote) oorlog|(?:de )?eerste wereldoorlog|1914-1918', 'la grande guerre'],
                ['(?:de )?tweede wereldoorlog|1939-1945|1940-1945', 'la seconde guerre mondiale'], ['(?:de )?frans-duitse oorlog|(?:de )?oorlog van 1870', 'la guerre de 1870'],
                ['(?:de )?algerijnse oorlog', "la guerre d'algérie"], ['(?:de )?franse revolutie|de revolutie', 'la révolution française'],
                ['(?:het )?eerste keizerrijk|(?:de )?napoleontische (?:tijd|oorlogen)|(?:de )?franse tijd', 'le premier empire'], ['(?:de )?commune van parijs|(?:de )?parijse commune', 'la commune de paris'],
                ['(?:de )?spaanse griep', 'la grippe espagnole'], ['(?:de )?belle epoque', 'la belle époque'],
                ['gesneuveld|in de oorlog gestorven|in de oorlog omgekomen|omgekomen in de oorlog|gevallen in de oorlog', 'mort à la guerre'],
                ['gestorven voor frankrijk|gesneuveld voor frankrijk', 'mort pour la France'], ['tijdens', 'pendant'],
                ['(?:die )?geen (?:voorouders|voorvaderen)(?: zijn| waren)?|(?:die )?niet (?:tot )?(?:mijn |de )?voorouders (?:zijn|waren|behoren)', 'qui ne sont pas des ancêtres'],
                ['zonder (?:bekende )?(?:sterfdatum|overlijdensdatum)', 'sans date de décès'], ['zonder (?:bekende )?geboortedatum', 'sans date de naissance'], ['zonder (?:bekende )?(?:huwelijksdatum|trouwdatum)', 'sans date de mariage'],
                ['zonder (?:bekende )?ouders', 'sans parents connus'], ['zonder bronn?en?|zonder bron', 'sans source'], ['zonder (?:bekend )?beroep', 'sans profession'],
                ['zonder kinderen|kinderloos|kinderloze|geen kinderen', 'sans enfant'],
                ['nooit getrouwd|nooit gehuwd|ongehuwd|ongetrouwd|vrijgezel(?:len)?|niet getrouwd', 'jamais mariés'],
                ['hertrouwd|opnieuw getrouwd|twee keer getrouwd|meermaals getrouwd', 'remariés'],
                ['nog in leven|nog levend(?:e|en)?|in leven|levend(?:e|en)?', 'vivants'],
                ['(?:wie )?(?:was|waren|werd) ' . $N . '(?: jaar(?: oud)?)? in ' . $Y, 'qui avait $1 ans en $2'],
                ['(?:wie )?(?:was|waren) in ' . $Y . ' ' . $N . '(?: jaar(?: oud)?)?', 'qui avait $2 ans en $1'],
                ['(?:in )?de jaren (\d{3})0', 'dans les années $10'],
                ['(?:rond|omstreeks|ca\.?|circa|ongeveer|rondom) ' . $Y, 'vers $1'],
                ['tussen ' . $Y . ' en ' . $Y, 'entre $1 et $2'], ['van ' . $Y . ' tot ' . $Y, 'de $1 à $2'],
                ['voor ' . $Y . '|tot ' . $Y, 'avant $1'], ['na ' . $Y, 'après $1'], ['sinds ' . $Y, 'depuis $1'],
                ['in (?:het jaar )?' . $Y, 'en $1'],
                ['op (\d{1,2})', 'le $1'], ['op een (\d{1,2})', 'un $1'],
                ['in welke maand|welke maand', 'en quel mois'], ['in welk jaar|welk jaar', 'en quelle année'],
                ['minstens|ten minste|tenminste', 'au moins'], ['meer dan|ruim', 'plus de'], ['minder dan', 'moins de'], ['hoogstens|ten hoogste|maximaal', 'au plus'], ['precies|exact', 'exactement'],
                ['die kinderen hadden|met kinderen', 'ayant eu des enfants'],
                ['welke akten mis ik|welke akten ontbreken|wat mis ik|ontbrekende akten|ontbrekende documenten', 'quels actes me manquent'],
                ['waar (?:moet ik |kan ik )?zoeken', 'où chercher'],
                ['vertel me over|vertel over|wie is dit', 'parle-moi de'],
                ['per paar|per echtpaar|per stel', 'par couple'], ['per gezin|per familie', 'par famille'], ['bij de|onder de', 'chez'],
                ['heb ik', 'ai-je'],
                ['genaamd|met de voornaam|met als voornaam|die heet|die heten', 'prénommés'],
                ['broers en zussen|broers en zusters|broers|zussen en broers', 'frères et sœurs'], ['halfbroers en halfzussen|halfbroers', 'demi-frères et demi-sœurs'],
                ['ooms en tantes|tantes en ooms', 'oncles et tantes'], ['neven en nichten', 'cousins'], ['peetouders|peten en meters|peter en meter', 'parrains et marraines'], ['zwagers en schoonzussen', 'beaux-frères et belles-sœurs'],
                ['grootouders (?:van )?vaderszijde', 'grands-parents paternels'], ['grootouders (?:van )?moederszijde', 'grands-parents maternels'],
                ['grootvader (?:van )?vaderszijde|opa (?:van )?vaderszijde', 'grands-pères paternels'], ['grootvader (?:van )?moederszijde|opa (?:van )?moederszijde', 'grands-pères maternels'],
                ['grootmoeder (?:van )?vaderszijde|oma (?:van )?vaderszijde', 'grands-mères paternelles'], ['grootmoeder (?:van )?moederszijde|oma (?:van )?moederszijde', 'grands-mères maternelles'],
                ['ooms? (?:van )?vaderszijde', 'oncles paternels'], ['ooms? (?:van )?moederszijde', 'oncles maternels'], ['tantes? (?:van )?vaderszijde', 'tantes paternelles'], ['tantes? (?:van )?moederszijde', 'tantes maternelles'],
                ['volle neven|volle nichten|eerste neven|neven in de eerste graad', 'cousins germains'], ['achterneven|achternichten|tweede neven', 'cousins issus de germains'],
            ];
            break;
    }
    // le siècle (« 18th century », « siglo XVIII », « 18. Jahrhundert », « XVIII secolo », « século XVIII », « XVIII wieku », « 18e eeuw »)
    $rom = '(xxi|xx|xix|xviii|xvii|xvi|xv|xiv|xiii|xii|xi|\d{1,2})';
    $ords = qi_ordinals($lang); $ord = $ords ? '|' . implode('|', array_map(static fn($k) => str_replace(' ', '[ -]', $k), array_keys($ords))) : '';
    $cent = match ($lang) {
        'en' => ['(?:in |during )?(?:the )?(?:(\d{1,2})(?:st|nd|rd|th)?' . $ord . ') century'],
        'es' => ['(?:en |durante )?(?:el )?siglo ' . $rom],
        'de' => ['(?:im |dem |das |des )?(?:(\d{1,2})\.?' . $ord . ') (?:jahrhundert|jahrhunderts|jh\.?)'],
        'it' => ['(?:nel |durante il |il )?(?:secolo )?' . $rom . '(?:°|esimo)? secolo|(?:nel |durante il |il )?secolo ' . $rom, '(?:nel |durante il |il )?(?:' . substr($ord, 1) . ')'],
        'pt' => ['(?:no |durante o |o )?seculo ' . $rom],
        'pl' => ['(?:w |we )?' . $rom . '\.? (?:wieku|wiek|w\.)'],
        'nl' => ['(?:in |tijdens )?(?:de |het )?(?:(\d{1,2})(?:e|de|ste)?' . $ord . ') eeuw'],
        default => isset($pack['century']) ? $pack['century']($rom, $ord) : [],
    };
    array_unshift($R, ...array_map(static fn($re) => [$re, '⟨C⟩'], $cent));
    // « died before their birth », « vor seiner Geburt » : une date impossible, pas une liste de naissances ; « parenti di … » : la famille proche
    $extra = ['en' => [['before (?:(?:their|his|her|his or her) (?:own )?births?|(?:they|he|she) (?:was|were) born|being born)(?! of)', 'avant sa naissance']], 'es' => [['antes de (?:nacer|haber nacido|su (?:propio )?nacimiento)(?! de)', 'avant sa naissance']],
        'de' => [['vor (?:seiner|ihrer|seiner eigenen|ihrer eigenen|der eigenen) geburt', 'avant sa naissance']], 'it' => [['prima (?:di (?:essere nat[oaie]|nascere)|della (?:sua|propria|loro) nascita)', 'avant sa naissance'], ['(?:chi sono i |i )?parenti(?= (?:di|del|della|dei|degli|delle) )', 'les parents et les frères et sœurs et les conjoints et les enfants']],
        'pt' => [['antes de (?:nascer|nascerem|ter nascido)|antes do (?:seu|proprio) nascimento', 'avant sa naissance']], 'pl' => [['przed (?:swoim|wlasnym) (?:urodzeniem|narodzeniem)|przed (?:swoimi )?narodzinami(?! [a-z])', 'avant sa naissance']],
        'nl' => [['voor (?:zijn|haar|hun|de) (?:eigen )?geboorte(?! van)', 'avant sa naissance']]][$lang] ?? [];
    // « maiden name », « at what age did people marry », « do I have cousins » : les mêmes tournures que le français
    $more = ['en' => [['maiden name(?: of)?|birth name of|name at birth of', 'nom de jeune fille de'], ['at what age (?:did|do|does|would) (?:people|they|men and women|one|folks|our ancestors) (?:usually |generally )?(?:marry|get married|wed)', 'âge moyen au mariage'], ['(?:do|did) (?:i|we) have(?: any| some)?', 'mes']],
        'es' => [['apellidos? de (?:soltera|nacimiento)(?: de)?|nombre de soltera(?: de)?', 'nom de jeune fille de'], ['a que edad se (?:casaban|casaba|casan|casa)(?: la gente)?', 'âge moyen au mariage']],
        'de' => [['(?:madchenname|geburtsname)(?: von)?', 'nom de jeune fille de'], ['(?:in welchem|mit welchem) alter (?:heiratete|heiratet) man|(?:in welchem|mit welchem) alter (?:heirateten|heiraten) (?:die )?(?:leute|menschen)', 'âge moyen au mariage'], ['habe? ich', 'mes']],
        'it' => [['cognome da (?:nubile|ragazza|signorina)(?: di)?', 'nom de jeune fille de'], ['a (?:che|quale) eta (?:ci si sposava|si sposavano|si sposava)', 'âge moyen au mariage'], ['nat([oaie]) e mort[oaie]', 'né et mort']],
        'pt' => [['(?:nome|apelido) de solteira(?: de)?', 'nom de jeune fille de'], ['(?:com que|em que) idade se (?:casavam|casava|casa)', 'âge moyen au mariage'], ['nascid[oa]s? e (?:mort|falecid)[oa]s?|nasceu e morreu|nasceram e morreram', 'né et mort']],
        'pl' => [['nazwisko (?:panienskie|rodowe)', 'nom de jeune fille de'], ['w jakim wieku (?:brano slub|zawierano malzenstwa|sie zeniono|zeniono sie)', 'âge moyen au mariage']],
        'nl' => [['meisjesnaam(?: van)?', 'nom de jeune fille de'], ['op welke leeftijd (?:trouwde men|trouwden (?:de )?mensen)', 'âge moyen au mariage']]][$lang] ?? [];
    if ($extra || $more) { $R = array_merge($extra, $more, $R); }
    return $memo[$lang] = $R;
}

/** les nombres, les ordinaux des siècles et les mois d'une langue */
function qi_numbers(string $lang): array { return QI_NUMBERS[$lang] ?? qi_pack($lang)['numbers'] ?? []; }
function qi_ordinals(string $lang): array { return QI_ORDINALS[$lang] ?? qi_pack($lang)['ordinals'] ?? []; }
function qi_months(string $lang): string { return (string) (QI_MONTHS[$lang] ?? qi_pack($lang)['months'] ?? ''); }

/** « 18 », « xviii », « eighteenth », « ottocento » → 18 */
function qi_century_num(string $lang, array $m): int
{
    $romans = ['xi' => 11, 'xii' => 12, 'xiii' => 13, 'xiv' => 14, 'xv' => 15, 'xvi' => 16, 'xvii' => 17, 'xviii' => 18, 'xix' => 19, 'xx' => 20, 'xxi' => 21];
    $txt = mb_strtolower(trim($m[0]));
    foreach (array_slice($m, 1) as $g) {
        $g = strtolower(trim((string) $g)); if ($g === '') { continue; }
        if (ctype_digit($g)) { return (int) $g; }
        if (isset($romans[$g])) { return $romans[$g]; }
    }
    foreach (qi_ordinals($lang) as $w => $n) { if (preg_match('/(?<![\p{L}])' . str_replace(' ', '[ -]', $w) . '(?![\p{L}])/u', $txt)) { return $n; } }
    return 0;
}

/**
 * Les mots seuls → français (après les tournures). Chaque ligne : français => formes (sans accents, séparées par des espaces).
 * '' = mot à laisser tomber (articles, verbes d'aide). Les mots de parenté donnent la forme que lisent QUESTION_RELATIONS.
 */
function qi_words(string $lang): array
{
    static $memo = [];
    if (isset($memo[$lang])) { return $memo[$lang]; }
    $W = match ($lang) {
        'en' => [
            '' => 'the a an do does did been be being got get there any some very also just ever', 'qui' => 'who whom', 'quels' => 'which what', 'quand' => 'when', 'où' => 'where', 'comment' => 'how', 'pourquoi' => 'why',
            'est' => 'is', 'sont' => 'are', 'était' => 'was', 'étaient' => 'were', 'a' => 'has', 'ont' => 'have', 'avait' => 'had', 'aurait' => 'would',
            'de' => 'of from', 'et' => 'and', 'ou' => 'or', 'avec' => 'with', 'sans' => 'without', 'pas' => 'not', 'jamais' => 'never', 'aucun' => 'no none', 'mais' => 'but', 'sauf' => 'except',
            'avant' => 'before', 'après' => 'after', 'entre' => 'between', 'vers' => 'around about circa', 'depuis' => 'since', '⟨IN⟩' => 'in at near', 'pendant' => 'during', 'par' => 'by per', 'pour' => 'for', 'chez' => 'among',
            'mes' => 'my our', 'moi' => 'me myself us', 'je' => 'i we', 'leurs' => 'their his her its', 'tous' => 'all every everyone everybody', 'qui ont' => 'who have', 'liste' => 'list',
            'femmes' => 'women woman female females girls girl ladies wives', 'hommes' => 'men man male males boys boy', 'personnes' => 'people persons person individuals individual folks relatives',
            'ancêtres' => 'ancestors ancestor forebears forefathers forbears', 'descendants' => 'descendants descendant offspring progeny', 'vivants' => 'living alive', 'morts' => 'deceased',
            'né' => 'born birth-place', 'baptisé' => 'baptised baptized christened', 'marié' => 'married wed wedded marry', 'mort' => 'died dead die perished', 'inhumé' => 'buried interred', 'vivaient' => 'lived resided dwelt',
            'mariage' => 'marriage marriages wedding weddings', 'naissance' => 'birth births', 'décès' => 'death deaths', 'baptême' => 'baptism baptisms christening', 'inhumation' => 'burial burials',
            'date' => 'date dates', 'année' => 'year', 'ans' => 'years', 'âge' => 'age', 'mois' => 'month months', 'jour' => 'day days', 'siècle' => 'century centuries', 'aujourd’hui' => 'today now nowadays',
            'enfants' => 'children child kids kid', 'fils' => 'sons son', 'filles' => 'daughters daughter', 'petits-enfants' => 'grandchildren grandchild grandkids', 'petits-fils' => 'grandsons grandson',
            'petites-filles' => 'granddaughters granddaughter', 'arrière-petits-enfants' => 'great-grandchildren great-grandchild greatgrandchildren', 'arrière-petits-fils' => 'great-grandsons great-grandson',
            'arrière-petites-filles' => 'great-granddaughters great-granddaughter', 'parents' => 'parents', 'pères' => 'fathers father dad', 'mères' => 'mothers mother mum mom',
            'grands-parents' => 'grandparents grandparent', 'grands-pères' => 'grandfathers grandfather grandpa', 'grands-mères' => 'grandmothers grandmother grandma',
            'arrière-grands-parents' => 'great-grandparents great-grandparent greatgrandparents', 'arrière-grands-pères' => 'great-grandfathers great-grandfather', 'arrière-grands-mères' => 'great-grandmothers great-grandmother',
            'frères' => 'brothers brother', 'sœurs' => 'sisters sister', 'demi-frères' => 'half-brothers half-brother', 'demi-sœurs' => 'half-sisters half-sister',
            'conjoints' => 'spouses spouse partners partner', 'mari' => 'husband husbands', 'épouse' => 'wife', 'oncles' => 'uncles uncle', 'tantes' => 'aunts aunt', 'neveux' => 'nephews nephew', 'nièces' => 'nieces niece',
            'cousins' => 'cousins cousin', 'beaux-parents' => 'parents-in-law in-laws', 'beaux-pères' => 'fathers-in-law father-in-law stepfather stepfathers', 'belles-mères' => 'mothers-in-law mother-in-law stepmother stepmothers',
            'beaux-frères' => 'brothers-in-law brother-in-law', 'belles-sœurs' => 'sisters-in-law sister-in-law', 'gendres' => 'sons-in-law son-in-law', 'belles-filles' => 'daughters-in-law daughter-in-law',
            'parrains' => 'godfathers godfather', 'marraines' => 'godmothers godmother', 'filleuls' => 'godchildren godchild godson godsons goddaughter goddaughters', 'héritiers' => 'heirs heir', 'animaux' => 'animals pets',
            'lien' => 'related relationship relation kinship link connection connected', 'famille' => 'family families', 'couple' => 'couple couples', 'métiers' => 'occupations occupation professions profession jobs trades',
            'lieux' => 'places towns villages', 'communes' => 'cities municipalities', 'saisons' => 'seasons season', 'doublons' => 'duplicates duplicate', 'adultes' => 'adults adult', 'premier' => 'first',
            'plus' => 'more', 'moins' => 'less', 'jeune' => 'young youngest', 'vieux' => 'old oldest', 'paternels' => 'paternal', 'maternels' => 'maternal', 'germains' => 'german',
        ],
        'es' => [
            '' => 'el la los las lo un una unos unas se hay ha han fue fueron', 'qui' => 'quien quienes', 'quels' => 'que cual cuales', 'quand' => 'cuando', 'où' => 'donde', 'comment' => 'como',
            'est' => 'es esta', 'sont' => 'son estan', 'était' => 'era estaba', 'étaient' => 'eran estaban', 'a' => 'tiene', 'ont' => 'tienen', 'avait' => 'tenia tuvo', 'avaient' => 'tenian tuvieron', 'aurait' => 'tendria',
            'de' => 'de del', 'et' => 'y e', 'ou' => 'o u', 'avec' => 'con', 'sans' => 'sin', 'pas' => 'no', 'jamais' => 'nunca jamas', 'aucun' => 'ningun ninguno ninguna', 'mais' => 'pero', 'sauf' => 'excepto salvo',
            'avant' => 'antes', 'après' => 'despues', 'entre' => 'entre', 'vers' => 'hacia', 'depuis' => 'desde', '⟨IN⟩' => 'en', 'à' => 'a al', 'pendant' => 'durante', 'par' => 'por', 'pour' => 'para',
            'mes' => 'mi mis nuestro nuestra nuestros nuestras', 'moi' => 'mi yo me', 'leurs' => 'su sus', 'tous' => 'todos todas',
            'femmes' => 'mujeres mujer femeninas chicas esposas', 'hommes' => 'hombres hombre varones masculinos chicos', 'personnes' => 'personas persona gente individuos',
            'ancêtres' => 'antepasados antepasado ancestros ancestro', 'descendants' => 'descendientes descendiente descendencia', 'morts' => 'difuntos fallecidos',
            'né' => 'nacio nacieron nacido nacida nacidos nacidas', 'baptisé' => 'bautizado bautizada bautizados bautizadas', 'marié' => 'casado casada casados casadas caso casaron casarse', 'mort' => 'murio murieron muerto muerta muertos muertas fallecio fallecieron fallecido fallecida',
            'inhumé' => 'enterrado enterrada enterrados enterradas sepultado sepultados', 'vivaient' => 'vivian vivia residian residia',
            'mariage' => 'boda bodas matrimonio matrimonios casamiento', 'naissance' => 'nacimiento nacimientos', 'décès' => 'muerte muertes defuncion defunciones fallecimiento', 'baptême' => 'bautismo bautizo', 'inhumation' => 'entierro sepultura',
            'date' => 'fecha fechas', 'année' => 'ano', 'ans' => 'anos', 'âge' => 'edad', 'mois' => 'mes meses', 'jour' => 'dia dias', 'siècle' => 'siglo siglos', 'aujourd’hui' => 'hoy',
            'enfants' => 'hijos hijo ninos', 'filles' => 'hijas hija', 'petits-enfants' => 'nietos nieto', 'petites-filles' => 'nietas nieta', 'parents' => 'padres', 'pères' => 'padre papa papas', 'mères' => 'madres madre mama mamas',
            'grands-parents' => 'abuelos', 'grands-pères' => 'abuelo', 'grands-mères' => 'abuelas abuela', 'frères' => 'hermano', 'sœurs' => 'hermanas hermana', 'demi-frères' => 'medio hermano hermanastro', 'demi-sœurs' => 'hermanastras hermanastra',
            'conjoints' => 'conyuges conyuge esposos', 'mari' => 'marido maridos esposo', 'épouse' => 'esposa', 'oncles' => 'tio', 'tantes' => 'tias tia', 'neveux' => 'sobrino', 'nièces' => 'sobrinas sobrina', 'cousins' => 'primos primo primas prima',
            'beaux-parents' => 'suegros', 'beaux-pères' => 'suegro padrastro', 'belles-mères' => 'suegras suegra madrastra', 'beaux-frères' => 'cunado', 'belles-sœurs' => 'cunadas cunada', 'gendres' => 'yernos yerno', 'belles-filles' => 'nueras nuera',
            'parrains' => 'padrino', 'marraines' => 'madrinas madrina', 'filleuls' => 'ahijados ahijado ahijadas ahijada', 'héritiers' => 'herederos heredero', 'animaux' => 'animales mascotas',
            'lien' => 'relacion parentesco vinculo emparentados emparentado', 'famille' => 'familia familias', 'couple' => 'pareja parejas', 'métiers' => 'oficios oficio profesiones profesion ocupaciones',
            'lieux' => 'lugares pueblos', 'communes' => 'ciudades municipios', 'saisons' => 'estaciones', 'doublons' => 'duplicados', 'adultes' => 'adultos', 'premier' => 'primer primero',
            'plus' => 'mas', 'moins' => 'menos', 'jeune' => 'joven', 'vieux' => 'viejo mayor', 'paternels' => 'paternos paterno', 'maternels' => 'maternos materno', 'vivants' => 'vivo viva',
        ],
        'de' => [
            '' => 'der die das den dem des ein eine einen einem einer eines es denn gibt sich er sie', 'qui' => 'wer wen wem', 'quels' => 'welche welcher welches welchen welchem was', 'quand' => 'wann', 'où' => 'wo', 'comment' => 'wie',
            'est' => 'ist', 'sont' => 'sind', 'était' => 'war wurde', 'étaient' => 'waren wurden', 'a' => 'hat', 'ont' => 'haben', 'avait' => 'hatte', 'avaient' => 'hatten', 'aurait' => 'ware hatte',
            'de' => 'von vom aus', 'et' => 'und sowie', 'ou' => 'oder', 'avec' => 'mit', 'sans' => 'ohne', 'pas' => 'nicht', 'jamais' => 'nie niemals', 'aucun' => 'kein keine keinen', 'mais' => 'aber', 'sauf' => 'ausser',
            'avant' => 'vor', 'après' => 'nach', 'entre' => 'zwischen', 'vers' => 'um', 'depuis' => 'seit', '⟨IN⟩' => 'in im', 'à' => 'zu zum zur bei', 'pendant' => 'wahrend', 'par' => 'pro je', 'pour' => 'fur', 'chez' => 'unter',
            'mes' => 'mein meine meinen meiner meines meinem unsere unser unserer unseres unserem unseren', 'moi' => 'mich mir', 'je' => 'ich', 'leurs' => 'sein seine seiner seines seinem seinen ihre ihr ihrer ihres ihrem ihren', 'tous' => 'alle',
            'femmes' => 'frauen frau weiblich weibliche madchen tochter', 'hommes' => 'manner mann mannlich mannliche jungen', 'personnes' => 'personen person menschen leute',
            'ancêtres' => 'vorfahren vorfahr vorfahre ahnen ahn urahnen', 'descendants' => 'nachkommen nachkomme nachfahren', 'morts' => 'verstorbene verstorbenen', 'vivants' => 'lebenden lebende',
            'né' => 'geboren gebor', 'baptisé' => 'getauft getaufte getauften', 'marié' => 'verheiratet verheiratete verheirateten geheiratet heirateten heiratete', 'mort' => 'gestorben verstorben starb starben tot tote toten',
            'inhumé' => 'begraben beerdigt bestattet', 'vivaient' => 'lebte lebten wohnte wohnten', 'connu' => 'gekannt',
            'mariage' => 'heirat heiraten hochzeit hochzeiten ehe trauung', 'naissance' => 'geburt geburten', 'décès' => 'tod todesfall sterben', 'baptême' => 'taufe', 'inhumation' => 'beerdigung begrabnis',
            'date' => 'datum', 'année' => 'jahr', 'ans' => 'jahre jahren', 'âge' => 'alter', 'mois' => 'monat monate', 'jour' => 'tag tage', 'siècle' => 'jahrhundert', 'aujourd’hui' => 'heute',
            'enfants' => 'kinder kind', 'fils' => 'sohne sohn sohnes sohns', 'filles' => 'tochter', 'petits-enfants' => 'enkel enkelkinder enkelkind', 'petits-fils' => 'enkelsohn enkelsohne', 'petites-filles' => 'enkelin enkelinnen enkeltochter',
            'arrière-petits-enfants' => 'urenkel urenkelkinder', 'arrière-petites-filles' => 'urenkelin urenkelinnen', 'parents' => 'eltern', 'pères' => 'vater vaters papa papas vati', 'mères' => 'mutter mama mamas mutti',
            'grands-parents' => 'grosseltern', 'grands-pères' => 'grossvater grossvaters opa opas', 'grands-mères' => 'grossmutter oma', 'arrière-grands-parents' => 'urgrosseltern ururgrosseltern', 'arrière-grands-pères' => 'urgrossvater', 'arrière-grands-mères' => 'urgrossmutter',
            'frères' => 'bruder bruders', 'sœurs' => 'schwestern schwester', 'demi-frères' => 'halbbruder', 'demi-sœurs' => 'halbschwestern halbschwester',
            'conjoints' => 'ehepartner ehepartnerin ehegatten ehegatte gatten partner', 'mari' => 'ehemann ehemanner ehemannes ehemanns gatte mannes', 'épouse' => 'ehefrau ehefrauen gattin', 'oncles' => 'onkel onkels', 'tantes' => 'tanten tante', 'neveux' => 'neffen neffe', 'nièces' => 'nichten nichte',
            'cousins' => 'cousins cousin cousinen cousine vettern vetter basen', 'beaux-parents' => 'schwiegereltern', 'beaux-pères' => 'schwiegervater stiefvater', 'belles-mères' => 'schwiegermutter stiefmutter',
            'beaux-frères' => 'schwager', 'belles-sœurs' => 'schwagerin schwagerinnen', 'gendres' => 'schwiegersohn schwiegersohne', 'belles-filles' => 'schwiegertochter schwiegertochtern',
            'parrains' => 'pate paten taufpate patenonkel', 'marraines' => 'patin patinnen taufpatin patentante', 'filleuls' => 'patenkind patenkinder taufling', 'héritiers' => 'erben erbe', 'animaux' => 'tiere haustiere',
            'lien' => 'verwandt verwandtschaft verbindung beziehung', 'famille' => 'familie familien', 'couple' => 'paar paare ehepaar', 'métiers' => 'berufe beruf', 'lieux' => 'orte ort', 'communes' => 'stadte gemeinden', 'saisons' => 'jahreszeiten',
            'doublons' => 'duplikate doppelte dubletten', 'adultes' => 'erwachsenen erwachsene', 'premier' => 'erste ersten', 'plus' => 'mehr', 'moins' => 'weniger', 'jeune' => 'jung jungste', 'vieux' => 'alt alteste',
        ],
        'it' => [
            '' => 'il lo la i gli le l un uno una si ci ne c', 'qui' => 'chi', 'quels' => 'quali quale che cosa', 'quand' => 'quando', 'où' => 'dove', 'comment' => 'come',
            'est' => 'e', 'sont' => 'sono', 'était' => 'era fu', 'étaient' => 'erano furono', 'a' => 'ha', 'ont' => 'hanno', 'avait' => 'aveva ebbe', 'avaient' => 'avevano ebbero', 'aurait' => 'avrebbe',
            'de' => 'di del della dei degli delle dello dell da dal dalla', 'et' => 'ed', 'ou' => 'o oppure', 'avec' => 'con', 'sans' => 'senza', 'pas' => 'non', 'jamais' => 'mai', 'aucun' => 'nessun nessuno nessuna', 'mais' => 'ma', 'sauf' => 'tranne eccetto',
            'avant' => 'prima', 'après' => 'dopo', 'entre' => 'tra fra', 'vers' => 'verso circa', 'depuis' => 'dal', '⟨IN⟩' => 'in nel nella nei negli nelle', 'à' => 'a al alla ai', 'pendant' => 'durante', 'par' => 'per',
            'mes' => 'mio mia miei mie nostro nostri', 'moi' => 'me', 'je' => 'io', 'leurs' => 'suo sua suoi sue loro', 'tous' => 'tutti tutte',
            'femmes' => 'donne donna femmine ragazze mogli', 'hommes' => 'uomini uomo maschi ragazzi', 'personnes' => 'persone persona gente individui',
            'ancêtres' => 'antenati antenato avi', 'descendants' => 'discendenti discendente discendenza', 'morts' => 'defunti',
            'né' => 'nato nata nati nate', 'baptisé' => 'battezzato battezzata battezzati battezzate', 'marié' => 'sposato sposata sposati sposate sposo sposarsi', 'mort' => 'morto morta morti morte deceduto deceduta deceduti',
            'inhumé' => 'sepolto sepolta sepolti sepolte', 'vivaient' => 'viveva vivevano abitava abitavano',
            'mariage' => 'matrimonio matrimoni nozze', 'naissance' => 'nascita nascite', 'décès' => 'morte decesso decessi', 'baptême' => 'battesimo', 'inhumation' => 'sepoltura',
            'date' => 'data date', 'année' => 'anno', 'ans' => 'anni', 'âge' => 'eta', 'mois' => 'mese mesi', 'jour' => 'giorno giorni', 'siècle' => 'secolo secoli', 'aujourd’hui' => 'oggi',
            'enfants' => 'figli figlio bambini', 'filles' => 'figlie figlia', 'petits-enfants' => 'nipoti nipote', 'parents' => 'genitori', 'pères' => 'padre padri papa babbo', 'mères' => 'madre madri mamma mamme',
            'grands-parents' => 'nonni', 'grands-pères' => 'nonno', 'grands-mères' => 'nonne nonna', 'frères' => 'fratello', 'sœurs' => 'sorelle sorella', 'demi-frères' => 'fratellastro', 'demi-sœurs' => 'sorellastra',
            'conjoints' => 'coniugi coniuge sposi', 'mari' => 'marito mariti', 'épouse' => 'moglie', 'oncles' => 'zio', 'tantes' => 'zie zia', 'cousins' => 'cugini cugino cugine cugina',
            'beaux-parents' => 'suoceri', 'beaux-pères' => 'suocero patrigno', 'belles-mères' => 'suocere suocera matrigna', 'beaux-frères' => 'cognato', 'belles-sœurs' => 'cognate cognata', 'gendres' => 'generi genero', 'belles-filles' => 'nuore nuora',
            'parrains' => 'padrini padrino', 'marraines' => 'madrine madrina', 'filleuls' => 'figliocci figlioccio figlioccia', 'héritiers' => 'eredi erede', 'animaux' => 'animali',
            'lien' => 'legame parentela rapporto imparentati imparentato', 'famille' => 'famiglia famiglie', 'couple' => 'coppia coppie', 'métiers' => 'mestieri mestiere professioni professione lavori',
            'lieux' => 'luoghi paesi', 'communes' => 'citta comuni', 'saisons' => 'stagioni', 'doublons' => 'doppioni duplicati', 'adultes' => 'adulti', 'premier' => 'primo prima', 'plus' => 'piu', 'moins' => 'meno',
            'jeune' => 'giovane', 'vieux' => 'vecchio anziano', 'paternels' => 'paterni paterno', 'maternels' => 'materni materno',
        ],
        'pt' => [
            '' => 'o os a as um uma uns umas se ha foi foram', 'qui' => 'quem', 'quels' => 'que qual quais', 'quand' => 'quando', 'où' => 'onde', 'comment' => 'como',
            'est' => 'e esta', 'sont' => 'sao estao', 'était' => 'era estava', 'étaient' => 'eram estavam', 'a' => 'tem', 'ont' => 'tem', 'avait' => 'tinha teve', 'avaient' => 'tinham tiveram', 'aurait' => 'teria',
            'de' => 'de do da dos das', 'et' => 'e', 'ou' => 'ou', 'avec' => 'com', 'sans' => 'sem', 'pas' => 'nao', 'jamais' => 'nunca jamais', 'aucun' => 'nenhum nenhuma', 'mais' => 'mas', 'sauf' => 'exceto salvo',
            'avant' => 'antes', 'après' => 'depois apos', 'entre' => 'entre', 'vers' => 'cerca', 'depuis' => 'desde', '⟨IN⟩' => 'em no na nos nas num numa', 'à' => 'ao aos', 'pendant' => 'durante', 'par' => 'por pelo pela', 'pour' => 'para',
            'mes' => 'meu minha meus minhas nosso nossa', 'moi' => 'mim', 'je' => 'eu', 'leurs' => 'seu sua seus suas', 'tous' => 'todos todas',
            'femmes' => 'mulheres mulher femininas raparigas meninas esposas', 'hommes' => 'homens homem masculinos rapazes meninos', 'personnes' => 'pessoas pessoa gente individuos',
            'ancêtres' => 'antepassados antepassado ancestrais ancestral', 'descendants' => 'descendentes descendente descendencia', 'morts' => 'falecidos defuntos',
            'né' => 'nasceu nasceram nascido nascida nascidos nascidas', 'baptisé' => 'batizado batizada batizados batizadas baptizado baptizados', 'marié' => 'casado casada casados casadas casou casaram casar casava casavam', 'mort' => 'morreu morreram morto morta mortos mortas faleceu faleceram falecido falecida',
            'inhumé' => 'enterrado enterrada enterrados sepultado sepultados', 'vivaient' => 'vivia viviam morava moravam residia',
            'mariage' => 'casamento casamentos boda matrimonio', 'naissance' => 'nascimento nascimentos', 'décès' => 'morte mortes obito obitos falecimento', 'baptême' => 'batismo baptismo batizado', 'inhumation' => 'enterro sepultura',
            'date' => 'data datas', 'année' => 'ano', 'ans' => 'anos', 'âge' => 'idade', 'mois' => 'mes meses', 'jour' => 'dia dias', 'siècle' => 'seculo seculos', 'aujourd’hui' => 'hoje',
            'enfants' => 'filhos filho criancas', 'filles' => 'filhas filha', 'petits-enfants' => 'netos neto', 'petites-filles' => 'netas neta', 'parents' => 'pais', 'pères' => 'pai', 'mères' => 'maes mae',
            'grands-parents' => 'avos', 'grands-pères' => 'avo', 'frères' => 'irmao', 'sœurs' => 'irmas irma', 'demi-frères' => 'meio-irmao', 'demi-sœurs' => 'meia-irma meias-irmas',
            'conjoints' => 'conjuges conjuge esposos', 'mari' => 'marido maridos esposo', 'épouse' => 'esposa mulher', 'oncles' => 'tio', 'tantes' => 'tias tia', 'neveux' => 'sobrinho', 'nièces' => 'sobrinhas sobrinha', 'cousins' => 'primos primo primas prima',
            'beaux-parents' => 'sogros', 'beaux-pères' => 'sogro padrasto', 'belles-mères' => 'sogras sogra madrasta', 'beaux-frères' => 'cunhado', 'belles-sœurs' => 'cunhadas cunhada', 'gendres' => 'genros genro', 'belles-filles' => 'noras nora',
            'parrains' => 'padrinho', 'marraines' => 'madrinhas madrinha', 'filleuls' => 'afilhados afilhado afilhadas afilhada', 'héritiers' => 'herdeiros herdeiro', 'animaux' => 'animais',
            'lien' => 'ligacao relacao parentesco aparentados aparentado', 'famille' => 'familia familias', 'couple' => 'casal casais', 'métiers' => 'profissoes profissao oficios oficio ocupacoes',
            'lieux' => 'lugares aldeias', 'communes' => 'cidades concelhos municipios', 'saisons' => 'estacoes', 'doublons' => 'duplicados', 'adultes' => 'adultos', 'premier' => 'primeiro primeira',
            'plus' => 'mais', 'moins' => 'menos', 'jeune' => 'novo nova jovem', 'vieux' => 'velho velha', 'paternels' => 'paternos paterno', 'maternels' => 'maternos materno',
        ],
        'pl' => [
            '' => 'sie to czy jest sa byl byla byli byly zostal zostala wzial wziela wzieli wziely', 'qui' => 'kto', 'quels' => 'ktorzy ktore ktory ktora jakie jaki jaka jacy co', 'quand' => 'kiedy', 'où' => 'gdzie', 'comment' => 'jak',
            'a' => 'ma', 'ont' => 'maja', 'avait' => 'mial miala', 'avaient' => 'mieli mialy', 'aurait' => 'mialby mialaby',
            'de' => 'z ze od', 'et' => 'i oraz a', 'ou' => 'lub albo czy', 'avec' => 'z', 'sans' => 'bez', 'pas' => 'nie', 'jamais' => 'nigdy', 'aucun' => 'zaden zadna zadnych', 'mais' => 'ale', 'sauf' => 'oprocz poza',
            'avant' => 'przed', 'après' => 'po', 'entre' => 'miedzy pomiedzy', 'vers' => 'okolo', 'depuis' => 'od', '⟨IN⟩' => 'w we', 'à' => 'do na', 'pendant' => 'podczas', 'par' => 'na',
            'mes' => 'moi moje moja moj mojego mojej moich moim moimi nasi nasze nasz nasza naszego naszej', 'moi' => 'mnie mna', 'je' => 'ja', 'leurs' => 'jego jej ich',
            'femmes' => 'kobiety kobiet kobieta kobiecie kobietami zony', 'hommes' => 'mezczyzni mezczyzn mezczyzna', 'personnes' => 'osoby osob osoba ludzie ludzi',
            'ancêtres' => 'przodkowie przodkow przodek przodka przodkami przodkiem antenaci', 'descendants' => 'potomkowie potomkow potomek potomstwo', 'morts' => 'zmarli zmarlych',
            'né' => 'urodzilo urodzil urodzila urodzili urodzily urodzony urodzona urodzeni urodzone urodzonych urodzenia', 'baptisé' => 'ochrzczony ochrzczona ochrzczeni ochrzczonych', 'marié' => 'slub slubu slubie zonaty zamezna zamezne zonaci pobrali malzenstwo ozenil',
            'mort' => 'zmarl zmarla zmarly zmarla umarl umarla umarli zmarlych', 'inhumé' => 'pochowany pochowana pochowani', 'vivaient' => 'zyl zyla zyli zyly mieszkal mieszkala mieszkali',
            'mariage' => 'malzenstwa malzenstwo wesele', 'naissance' => 'urodzin narodziny', 'décès' => 'smierci smierc zgonu zgon', 'baptême' => 'chrztu chrzest', 'inhumation' => 'pogrzebu pogrzeb',
            'date' => 'data daty', 'année' => 'rok roku', 'ans' => 'lat lata', 'âge' => 'wiek wieku', 'mois' => 'miesiac miesiace miesiacu', 'jour' => 'dzien dnia dni', 'aujourd’hui' => 'dzis dzisiaj',
            'enfants' => 'dzieci dziecko dzieciach dziecmi', 'fils' => 'synowie synow syn syna synami', 'filles' => 'corki corek corka corke', 'petits-enfants' => 'wnuki wnukow wnuk wnuka wnuczeta wnukami',
            'petites-filles' => 'wnuczki wnuczek wnuczka', 'arrière-petits-enfants' => 'prawnuki prawnukow prawnuk', 'parents' => 'rodzice rodzicow', 'pères' => 'ojciec ojca ojcowie ojcow tata taty tato', 'mères' => 'matka matki matke matek mama mamy',
            'grands-parents' => 'dziadkowie dziadkow', 'grands-pères' => 'dziadek dziadka', 'grands-mères' => 'babcia babci babka babki babcie', 'arrière-grands-parents' => 'pradziadkowie pradziadkow', 'arrière-grands-pères' => 'pradziadek pradziadka', 'arrière-grands-mères' => 'prababcia prababka prababki',
            'frères' => 'bracia braci brat brata', 'sœurs' => 'siostry siostr siostra siostre', 'demi-frères' => 'przyrodni', 'conjoints' => 'malzonkowie malzonek malzonkowie malzonka',
            'mari' => 'maz meza mezowie', 'épouse' => 'zona zony zone', 'oncles' => 'wujkowie wujek wuja wujowie wujow', 'tantes' => 'ciotki ciotka ciocia ciocie ciotek', 'neveux' => 'bratankowie bratanek siostrzency siostrzeniec',
            'nièces' => 'bratanice bratanica siostrzenice siostrzenica', 'cousins' => 'kuzyni kuzynow kuzyn kuzyna kuzynki kuzynka', 'beaux-parents' => 'tesciowie tesciow', 'beaux-pères' => 'tesc tescia ojczym', 'belles-mères' => 'tesciowa tesciowej macocha',
            'beaux-frères' => 'szwagrowie szwagier szwagra', 'belles-sœurs' => 'szwagierki szwagierka', 'gendres' => 'ziec ziecia ziecowie ziecie', 'belles-filles' => 'synowe synowa synowej',
            'filleuls' => 'chrzesniacy chrzesniak chrzesnica', 'héritiers' => 'spadkobiercy spadkobierca', 'animaux' => 'zwierzeta',
            'lien' => 'pokrewienstwo spokrewnieni spokrewniony zwiazek powiazani', 'famille' => 'rodzina rodziny rodzin', 'couple' => 'para pary pare', 'métiers' => 'zawody zawod zawodow profesje',
            'lieux' => 'miejsca miejscowosci', 'communes' => 'miasta gminy', 'saisons' => 'pory', 'doublons' => 'duplikaty', 'adultes' => 'doroslych dorosli doroslymi', 'premier' => 'pierwszy pierwszego',
            'plus' => 'wiecej', 'moins' => 'mniej', 'paternels' => 'ojczysci', 'maternels' => 'macierzysci',
        ],
        'nl' => [
            '' => 'de het een er zich men', 'qui' => 'wie', 'quels' => 'welke welk wat', 'quand' => 'wanneer', 'où' => 'waar', 'comment' => 'hoe',
            'est' => 'is', 'sont' => 'zijn', 'était' => 'was werd', 'étaient' => 'waren werden', 'a' => 'heeft', 'ont' => 'hebben', 'avait' => 'had', 'avaient' => 'hadden', 'aurait' => 'zou',
            'de' => 'van uit', 'et' => 'en', 'ou' => 'of', 'avec' => 'met', 'sans' => 'zonder', 'pas' => 'niet', 'jamais' => 'nooit', 'aucun' => 'geen', 'mais' => 'maar', 'sauf' => 'behalve',
            'avant' => 'voor', 'après' => 'na', 'entre' => 'tussen', 'vers' => 'rond omstreeks', 'depuis' => 'sinds', '⟨IN⟩' => 'in', 'à' => 'te bij naar', 'pendant' => 'gedurende', 'par' => 'per door', 'chez' => 'onder',
            'mes' => 'mijn onze ons', 'moi' => 'mij me', 'je' => 'ik', 'leurs' => 'zijn haar hun', 'tous' => 'alle allemaal iedereen',
            'femmes' => 'vrouwen vrouw vrouwelijke meisjes echtgenotes', 'hommes' => 'mannen man mannelijke jongens', 'personnes' => 'personen persoon mensen',
            'ancêtres' => 'voorouders voorouder voorvaderen voorvader', 'descendants' => 'nakomelingen nakomeling afstammelingen nageslacht', 'morts' => 'overledenen',
            'né' => 'geboren', 'baptisé' => 'gedoopt', 'marié' => 'getrouwd gehuwd trouwde trouwden', 'mort' => 'gestorven overleden stierf stierven dood', 'inhumé' => 'begraven', 'vivaient' => 'leefde leefden woonde woonden',
            'mariage' => 'huwelijk huwelijken bruiloft trouwen', 'naissance' => 'geboorte geboorten', 'décès' => 'overlijden dood sterfgeval', 'baptême' => 'doop', 'inhumation' => 'begrafenis',
            'date' => 'datum', 'année' => 'jaar', 'ans' => 'jaar jaren', 'âge' => 'leeftijd', 'mois' => 'maand maanden', 'jour' => 'dag dagen', 'siècle' => 'eeuw', 'aujourd’hui' => 'vandaag nu',
            'enfants' => 'kinderen kind', 'fils' => 'zonen zoon zoons', 'filles' => 'dochters dochter', 'petits-enfants' => 'kleinkinderen kleinkind', 'petits-fils' => 'kleinzonen kleinzoon', 'petites-filles' => 'kleindochters kleindochter',
            'arrière-petits-enfants' => 'achterkleinkinderen achterkleinkind', 'parents' => 'ouders', 'pères' => 'vaders vader', 'mères' => 'moeders moeder',
            'grands-parents' => 'grootouders', 'grands-pères' => 'grootvaders grootvader opa', 'grands-mères' => 'grootmoeders grootmoeder oma', 'arrière-grands-parents' => 'overgrootouders', 'arrière-grands-pères' => 'overgrootvader overgrootvaders', 'arrière-grands-mères' => 'overgrootmoeder overgrootmoeders',
            'frères' => 'broer', 'sœurs' => 'zussen zus zusters zuster', 'demi-frères' => 'halfbroer', 'demi-sœurs' => 'halfzussen halfzus',
            'conjoints' => 'echtgenoten echtgenoot partners partner', 'mari' => 'man', 'épouse' => 'echtgenote', 'oncles' => 'ooms oom', 'tantes' => 'tantes tante', 'neveux' => 'neven neef', 'nièces' => 'nichten nicht',
            'beaux-parents' => 'schoonouders', 'beaux-pères' => 'schoonvader stiefvader', 'belles-mères' => 'schoonmoeder stiefmoeder', 'beaux-frères' => 'zwagers zwager', 'belles-sœurs' => 'schoonzussen schoonzus',
            'gendres' => 'schoonzonen schoonzoon', 'belles-filles' => 'schoondochters schoondochter', 'parrains' => 'peter peters', 'marraines' => 'meter meters', 'filleuls' => 'petekinderen petekind', 'héritiers' => 'erfgenamen erfgenaam', 'animaux' => 'dieren huisdieren',
            'lien' => 'verwant verwantschap band', 'famille' => 'familie gezin gezinnen families', 'couple' => 'paar paren echtpaar', 'métiers' => 'beroepen beroep', 'lieux' => 'plaatsen plaats', 'communes' => 'steden gemeenten', 'saisons' => 'seizoenen',
            'doublons' => 'dubbelen dubbele duplicaten', 'adultes' => 'volwassenen volwassene', 'premier' => 'eerste', 'plus' => 'meer', 'moins' => 'minder', 'jeune' => 'jong jongste', 'vieux' => 'oud oudste',
        ],
        default => qi_pack($lang)['words'] ?? [],
    };
    $map = [];
    foreach ($W as $fr => $forms) { foreach (preg_split('/\s+/', $forms) as $f) { if ($f !== '') { $map[$f] ??= $fr; } } }
    // les nombres et les mois
    foreach (qi_numbers($lang) as $w => $n) { $map[$w] ??= (string) $n; }
    foreach (array_filter(explode(' ', qi_months($lang))) as $i => $forms) { foreach (explode('|', $forms) as $f) { $map[qi_fold($f)] ??= QI_FR_MONTHS[$i]; } }
    return $memo[$lang] = $map;
}

/** les participes allemands et néerlandais qui finissent la phrase (« … geboren ? ») : remis juste après le verbe conjugué */
const QI_PARTICIPLES = [
    'de' => ['aux' => 'ist sind war waren wurde wurden hat haben hatte hatten', 'part' => 'geboren gestorben verstorben getauft begraben beerdigt verheiratet geheiratet gelebt gewohnt'],
    'nl' => ['aux' => 'is zijn was waren werd werden heeft hebben had hadden', 'part' => 'geboren gestorven overleden gedoopt begraven getrouwd gehuwd geleefd gewoond'],
];

/** un nom décliné (« Jeana », « Duponta », « Dupontem », « Duponts ») → sa forme de la base, sinon null */
function qi_name_base(string $w, string $lang, array $nameWords): ?string
{
    $f = qi_fold($w);
    if (isset($nameWords[$f])) { return null; }
    $ends = match ($lang) { 'pl' => ['owie', 'owi', 'ego', 'emu', 'ami', 'em', 'ie', 'ow', 'a', 'u', 'y', 'e', 'i', 'o'], 'en', 'nl', 'de' => ['s', 'es'], 'it', 'es', 'pt' => [], default => qi_pack($lang)['name_ends'] ?? [] };
    foreach ($ends as $e) {
        if (strlen($f) > strlen($e) + 2 && str_ends_with($f, $e)) {
            $stem = substr($f, 0, -strlen($e));
            if (isset($nameWords[$stem])) { return mb_substr($w, 0, mb_strlen($w) - mb_strlen($e)); }
        }
    }
    // une langue ajoutée peut proposer d'autres formes de base (radical changé : « Lacombén » → « lacombe »)
    if (isset(qi_pack($lang)['name_forms'])) { foreach (qi_pack($lang)['name_forms']($f) as $x) { if (isset($nameWords[$x])) { return mb_convert_case($x, MB_CASE_TITLE); } } }
    // un nom composé (« Івана-Павла », « Дем'янюка ») dans une langue ajoutée : chaque morceau, décliné ou non
    if (preg_match('/[-\']/', $f) && qi_pack($lang)) {
        $ok = true;
        $out = (string) preg_replace_callback('/[^\-\'’]+/u', static function ($m) use ($lang, $nameWords, &$ok) { $b = isset($nameWords[qi_fold($m[0])]) ? $m[0] : qi_name_base($m[0], $lang, $nameWords); if ($b === null) { $ok = false; } return $b ?? $m[0]; }, $w);
        if ($ok) { return $out; }
    }
    return null;
}

/**
 * « 100 years ago », « vor 100 Jahren », « hace 100 años » : l'année, dite dans la même langue (« in 1926 »). Sans cela, « vor 100 Jahren »
 * serait lu « avant 100 ans ». Dans l'expression : 1 = plus de, 2 = moins de, 3 = environ, 4 = le nombre ; puis avant, après, vers, en, fin, cent.
 */
const QI_AGO = [
    'en' => ['(?:(more than|over|at least) |(less than|under) |(about|around|roughly|some|nearly|almost) )?(\d{1,4}|(?:a |one |two |three )?\p{L}{3,12}) years? ago', 'before ', 'after ', 'around ', 'in ', '', 'hundred'],
    'es' => ['hace (?:(más de|al menos) |(menos de) |(unos|cerca de|aproximadamente|casi) )?(\d{1,4}|\p{L}{2,16}) años?', 'antes de ', 'después de ', 'hacia ', 'en ', '', 'cien'],
    'de' => ['vor (?:(mehr als|über|mindestens) |(weniger als) |(etwa|ungefähr|rund|circa|ca\.?|fast|gut) )?(\d{1,4}|\p{L}{2,20}) Jahr(?:en)?', 'vor ', 'nach ', 'um ', '', '', 'hundert'],
    'it' => ['(?:(più di|oltre|almeno) |(meno di) |(circa|quasi) )?(\d{1,4}|\p{L}{2,16}) ann[oi] fa', 'prima del ', 'dopo il ', 'verso il ', 'nel ', '', 'cento'],
    'pt' => ['há (?:(mais de) |(menos de) |(cerca de|quase|uns) )?(\d{1,4}|\p{L}{2,16}) anos?(?: atrás)?', 'antes de ', 'depois de ', 'por volta de ', 'em ', '', 'cem'],
    'pl' => ['(?:(ponad|więcej niż) |(mniej niż) |(około|prawie) )?(\d{1,4}|\p{L}{2,16}) lata? temu', 'przed ', 'po ', 'około ', 'w ', ' roku', 'sto'],
    'nl' => ['(?:(meer dan|ruim) |(minder dan) |(ongeveer|bijna|zo\'n) )?(\d{1,4}|\p{L}{2,20}) jaar geleden', 'voor ', 'na ', 'rond ', 'in ', '', 'honderd'],
];
function qi_ago(string $q, string $lang): string
{
    if (!isset(QI_AGO[$lang])) { return $q; }
    [$re, $before, $after, $about, $in, $end, $hundred] = QI_AGO[$lang];
    return (string) preg_replace_callback('/(?<![\p{L}])' . $re . '(?![\p{L}])/iu', static function (array $m) use ($lang, $before, $after, $about, $in, $end, $hundred): string {
        $w = qi_fold($m[4]); $w = (string) preg_replace('/^(?:a|one) /', '', $w); // « a hundred years ago »
        $n = ctype_digit($w) ? (int) $w : ($w === $hundred ? 100 : (int) (qi_numbers($lang)[$w] ?? 0)); $y = (int) date_ici('Y') - $n;
        return $n < 1 || $y < 1 ? $m[0] : ($m[1] !== '' ? $before : ($m[2] !== '' ? $after : ($m[3] !== '' ? $about : $in))) . $y . $end;
    }, $q);
}

/**
 * La question récrite en français : ['lang' => langue lue ('fr' = rien n'a changé), 'text' => la question en français,
 * 'map' => [mots français => mots de la question], 'original' => la question telle qu'écrite].
 */
function question_to_french(PDO $pdo, string $q, string $ui = 'fr'): array
{
    $orig = $q;
    $nameWords = function_exists('qp_name_words') ? qp_name_words($pdo) : [];
    $q = trim((string) preg_replace('/\s+/u', ' ', str_replace(['’', '‘', '´', '`', 'ʼ', '¿', '¡', '„', '“', '”'], ["'", "'", "'", "'", "'", ' ', ' ', '"', '"', '"'], $q)));
    [$lang] = $tied = qi_detect_all($q, $ui, $nameWords); $pack = qi_pack($lang);
    if ($lang === 'fr' || !in_array($lang, qi_langs(), true)) { return ['lang' => 'fr', 'text' => $orig, 'map' => [], 'original' => $orig]; }

    // ── 1. les mots : noms et lieux de la base mis de côté (jamais traduits), le reste sans accents et en minuscules
    $store = []; $back = []; // $store : ce qui est mis de côté (noms, lieux, et le français déjà écrit) ; $back : mot sans accents → mot de la question
    $ph = static function (string $fr, bool $name = false) use (&$store): string { $store[] = $fr; return ($name ? "\u{E000}" : "\u{E001}") . mb_chr(0xE100 + count($store) - 1); };
    if ($lang === 'en') {
        // « my mother's brother's children » → « children of brother of my mother » ; « my mother's maiden name »
        $q = (string) preg_replace_callback('/((?:(?<![\p{L}])my\s+[\p{L}-]+)|(?:\p{Lu}[\p{L}-]*\s+){0,3}\p{Lu}[\p{L}-]*)((?:\'s\s+(?:maiden\s+name|[\p{L}-]+)){2,}|\'s\s+maiden\s+name)(?![\p{L}\'])/u', static fn(array $m): string => implode(' of ', array_reverse(array_merge([$m[1]], preg_split('/\'s\s+/u', $m[2], -1, PREG_SPLIT_NO_EMPTY)))), $q);
        // « Jean Durand's wife », « my father's brothers » → « wife of Jean Durand », « brothers of my father »
        $q = (string) preg_replace('/((?:(?<![\p{L}])my\s+[\p{L}-]+)|(?:\p{Lu}[\p{L}-]*\s+){0,3}\p{Lu}[\p{L}-]*)\'s?\s+([\p{L}]+(?:-in-law)?)(?![\p{L}])/u', '$2 of $1', $q);
        $q = (string) preg_replace('/(\p{L})\'s(?![\p{L}])|(\p{L}s)\'(?![\p{L}])/u', '$1$2', $q); // « women's », « Duponts' »
    }
    if ($lang === 'it') {
        $q = (string) preg_replace('/(?<![\p{L}])vent\'(?=\p{L})/iu', 'venti ', $q); // « vent'anni »
        $q = (string) preg_replace('/(?<![\p{L}])(trent|quarant|cinquant|sessant|settant|ottant|novant)\'(?=\p{L})/iu', '$1a ', $q);
        $q = (string) preg_replace('/(?<![\p{L}])(l|dell|all|nell|sull|dall|quest|un|c|qual|com|cos|dov|quand)\'(?=\p{L})/iu', '$1 ', $q);
    }
    $q = qi_ago($q, $lang); // « 100 years ago », « vor 100 Jahren » : l'année
    // une langue ajoutée : l'ordre des mots remis comme en français (« Petrus Mazauds barn » → « barn av Petrus Mazaud »)
    if (isset($pack['prepare'])) {
        $isName = static fn(string $w): bool => isset($nameWords[qi_fold($w)]) || qi_name_base($w, $lang, $nameWords) !== null;
        $q = (string) $pack['prepare']($q, $isName);
    }
    // « the Duponts », « los Dupont », « die Duponts » : une famille (« les Dupont »), pas un lieu ni un mot de la langue
    $art = ['en' => 'the', 'es' => 'los|las', 'de' => 'die|den', 'it' => 'i|gli', 'pt' => 'os|as', 'nl' => 'de', 'pl' => ''][$lang] ?? (string) ($pack['article'] ?? '');
    if ($art !== '') {
        $places = function_exists('qp_places') ? qp_places($pdo) : [];
        $last = function_exists('qp_last_names') ? qp_last_names($pdo) : [];
        $q = (string) preg_replace_callback('/(?<![\p{L}])(?i:' . $art . ')\s+(\p{Lu}[\p{L}\'-]*)(?![\p{L}])/u', static function ($m) use ($lang, $places, $last, $nameWords) {
            $f = qi_fold($m[1]); $k = function_exists('qp_key') ? qp_key($m[1]) : $f;
            $known = isset($last[$k]) || isset($last[preg_replace('/s$/', '', $k)]);
            if (isset($places[$k]) || array_key_exists($f, qi_words($lang)) || preg_match(qi_occ_regex($lang), $f)) { return $m[0]; }
            foreach (qi_exonyms($lang) as $forms) { if (in_array($f, explode(' ', $forms), true)) { return $m[0]; } }
            if (!$known && (isset($nameWords[$f]) || ($lang === 'de' && !str_ends_with($f, 's')))) { return $m[0]; } // un prénom, un nom commun allemand
            return 'les ' . $m[1];
        }, $q);
        // « die im Nord verheirateten Duponts » : l'article loin du nom ; un nom de famille connu au pluriel, après un adjectif
        if ($lang === 'de' || $lang === 'nl') {
            $q = (string) preg_replace_callback('/(?<=\p{Ll}en |\p{Ll}de )(\p{Lu}[\p{L}\'-]*?)s(?![\p{L}])/u', static function ($m) use ($last, $places) {
                $k = function_exists('qp_key') ? qp_key($m[1]) : qi_fold($m[1]);
                return isset($last[$k]) && !isset($places[$k]) ? 'les ' . $m[1] : $m[0];
            }, $q);
        }
    }
    $toks = qi_tokens($q); $out = ''; $last = 0;
    foreach ($toks as $i => [$w, $off]) {
        $out .= substr($q, $last, $off - $last); $last = $off + strlen($w);
        $f = qi_fold($w);
        $upper = (bool) preg_match('/^\p{Lu}/u', $w);
        $parts = preg_split('/[-\']/', $f, -1, PREG_SPLIT_NO_EMPTY);
        $isName = $upper && $parts && !array_filter($parts, static fn($p) => !isset($nameWords[$p]));
        if (!$isName && $upper && ($base = qi_name_base($w, $lang, $nameWords)) !== null) { $back[qi_fold($base)] = $w; $w = ($lang === 'pl' && str_ends_with($f, 'owie') && !preg_match('/\bles\s*$/u', $out) ? 'les ' : '') . $base; $isName = true; } // « Dupontowie » : les Dupont
        if ($isName) {
            // un mot de la langue qui est aussi un prénom ou un lieu (« Wer », « Die »…) en tête de phrase : un mot, pas un nom
            $common = $i === 0 && isset(qi_words($lang)[$f]) && !(isset($toks[1]) && preg_match('/^\p{Lu}/u', $toks[1][0]));
            if (!$common) { $out .= $ph($w, true); continue; }
        }
        $ex = null; foreach (qi_exonyms($lang) as $fr => $forms) { if (in_array($f, explode(' ', $forms), true)) { $ex = $fr; break; } }
        if ($ex !== null) { $back[qi_fold($ex)] = $w; $out .= $ph($ex, true); continue; }
        $back[$f] ??= $w;
        $out .= ($upper && $i > 0 && $lang !== 'de') ? ascii_fold($w) : $f;
    }
    $out .= substr($q, $last);
    $t = ' ' . $out . ' ';
    $map = [];
    $restore = static function (string $s) use (&$store): string {
        for ($k = 0; $k < 5 && preg_match('/[\x{E000}\x{E001}]/u', $s); $k++) { $s = (string) preg_replace_callback('/[\x{E000}\x{E001}](.)/u', static fn($m) => $store[mb_ord($m[1]) - 0xE100] ?? '', $s); }
        return $s;
    };
    $origOf = static function (string $s) use ($back, $restore): string {
        return trim((string) preg_replace_callback('/[\p{L}\p{N}]+(?:[-\'][\p{L}\p{N}]+)*/u', static fn($m) => $back[mb_strtolower($m[0])] ?? $m[0], $restore($s)));
    };
    $note = static function (string $fr, string $matched) use (&$map, $origOf, $restore) { $fr = trim($restore($fr)); $o = $origOf($matched); if ($fr !== '' && $o !== '' && qi_fold($fr) !== qi_fold($o)) { $map[$fr] ??= $o; } };
    $B = static fn(string $re) => '/(?<![\p{L}\p{N}])(?:' . $re . ')(?![\p{L}\p{N}])/iu';
    $put = static function (string $o, string $matched) use ($note, $ph) { $note($o, $matched); return ' ' . $ph($o) . ' '; };

    // ── 2. les dates avec un mois (« December 25, 1950 », « 25 de diciembre », « 25. Dezember », « 25 grudnia ») : écrites en français
    $mo = []; foreach (array_filter(explode(' ', qi_months($lang))) as $k => $forms) { foreach (explode('|', $forms) as $x) { $mo[qi_fold($x)] = QI_FR_MONTHS[$k]; } }
    $mre = '(' . implode('|', array_map(static fn($x) => preg_quote($x, '/'), array_keys($mo))) . ')';
    $mfr = static fn(string $x) => $mo[mb_strtolower($x)] ?? $x;
    $t = (string) preg_replace_callback($B('(\d{1,2})(?:st|nd|rd|th|\.|º|°|e)?(?: de| of| di)? ' . $mre . '(?:,? (?:de |of )?(\d{3,4}))?'), static fn($m) => $put(trim($m[1] . ' ' . $mfr($m[2]) . ' ' . ($m[3] ?? '')), $m[0]), $t);
    if ($lang === 'en') { $t = (string) preg_replace_callback($B($mre . ' (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{3,4}))?'), static fn($m) => $put(trim($m[2] . ' ' . $mfr($m[1]) . ' ' . ($m[3] ?? '')), $m[0]), $t); }
    $t = (string) preg_replace_callback($B($mre . '(?: de| of| del?)? (\d{3,4})'), static fn($m) => $put($mfr($m[1]) . ' ' . $m[2], $m[0]), $t);
    if ($lang !== 'en') { $t = (string) preg_replace_callback($B($mre), static fn($m) => $put($mfr($m[1]), $m[0]), $t); }
    else { $t = (string) preg_replace_callback($B('(?:in|during) ' . $mre), static fn($m) => $put('en ' . $mfr($m[1]), $m[0]), $t); }

    // ── 3. les âges (« at the age of 20 », « mit 20 Jahren », « a los 20 años »…) : « à 20 ans », « avant 20 ans », « après 20 ans »
    $agePre = ['en' => ['before|under|younger than' => 'avant', 'after|over|older than|past' => 'après', 'at|aged' => 'à'], 'es' => ['antes de' => 'avant', 'despues de|mas de' => 'après', 'a|con' => 'à'],
        'de' => ['vor|unter' => 'avant', 'nach|uber|mit uber' => 'après', 'mit|im alter von' => 'à'], 'it' => ['prima de(?:i|gli)' => 'avant', 'dopo (?:i|gli)|oltre (?:i|gli)' => 'après', 'a|all\'eta di|ad' => 'à'],
        'pt' => ['antes dos' => 'avant', 'depois dos|apos os' => 'après', 'aos|com' => 'à'], 'pl' => ['przed ukonczeniem|przed' => 'avant', 'po ukonczeniu|po|powyzej' => 'après', 'w wieku|majac' => 'à'],
        'nl' => ['voor|onder' => 'avant', 'na|boven|ouder dan' => 'après', 'op|met' => 'à']][$lang] ?? $pack['age']['pre'] ?? [];
    $ageWord = ['en' => '(?:years?(?: old)?|yrs?)', 'es' => 'anos(?: de edad)?', 'de' => '(?:jahren?|lebensjahr)', 'it' => 'anni', 'pt' => 'anos(?: de idade)?', 'pl' => '(?:lat|roku zycia|lata)', 'nl' => 'jaar(?: oud)?'][$lang] ?? $pack['age']['word'] ?? '(?!)';
    $ageOf = ['en' => '(?:(?:the )?age (?:of )?)?', 'es' => '(?:la edad de |los )?', 'de' => '(?:dem alter von |dem )?', 'it' => '(?:l\'eta di |eta di )?', 'pt' => '(?:a idade de |idade de )?', 'pl' => '(?:wieku )?', 'nl' => '(?:de leeftijd van |leeftijd van )?'][$lang] ?? $pack['age']['of'] ?? '';
    foreach ($agePre as $re => $fr) {
        $t = (string) preg_replace_callback($B('(?:' . $re . ') ' . $ageOf . '(\d{1,3})(?: ' . $ageWord . ')' . ($lang === 'en' ? '?' : '')), static fn($m) => $put("{$fr} {$m[1]} ans", $m[0]), $t);
    }
    // les nombres écrits en lettres (« twenty », « zwanzig ») avant les tournures qui attendent un chiffre
    $nums = qi_numbers($lang);
    if ($nums) $t = (string) preg_replace_callback('/(?<![\p{L}\p{N}])(' . implode('|', array_keys($nums)) . ')(?![\p{L}\p{N}])/iu', static fn($m) => (string) $nums[mb_strtolower($m[1])], $t);

    // ── 4. les tournures, dans l'ordre
    foreach (qi_rules($lang) as [$re, $fr]) {
        $t = (string) preg_replace_callback($B($re), static function ($m) use ($fr, $lang, $put) {
            if ($fr === '⟨C⟩') { $n = qi_century_num($lang, $m); if ($n < 11 || $n > 21) { return $m[0]; } return $put("au {$n}e siècle", $m[0]); }
            $g = array_values(array_filter(array_slice($m, 1), static fn($x) => $x !== '')); // les groupes pris (une seule des variantes « | » a servi)
            return $put((string) preg_replace_callback('/\$(\d)/', static fn($k) => $g[(int) $k[1] - 1] ?? '', $fr), $m[0]);
        }, $t);
    }
    // ── 5. le participe en fin de phrase (allemand, néerlandais) : juste après le verbe conjugué
    if ($pp = QI_PARTICIPLES[$lang] ?? $pack['participles'] ?? null) {
        $aux = str_replace(' ', '|', $pp['aux']); $part = str_replace(' ', '|', $pp['part']);
        $t = (string) preg_replace('/(?<![\p{L}])(' . $aux . ')(?![\p{L}])(.*?)\s+(' . $part . ')\s*([?!.]?)\s*$/iu', '$1 $3 $2 $4', $t);
    }
    // ── 6. les métiers
    $end = QI_OCC_END[$lang] ?? $pack['occ_end'] ?? '';
    foreach (qi_occ($lang) as $fr => $forms) {
        if ($forms === '') { continue; }
        $re = '(?:' . implode('|', array_map(static fn($x) => str_replace('\\ ', '\s+', preg_quote(qi_fold($x), '/')), explode('|', $forms))) . ')' . $end;
        $t = (string) preg_replace_callback($B($re), static fn($m) => $put(qi_occ_plural($fr, $m[0], $lang), $m[0]), $t);
    }
    // ── 7. les mots seuls (les noms et le français déjà écrit sont mis de côté)
    $words = qi_words($lang);
    $t = (string) preg_replace_callback('/(?<![\p{L}\p{N}\'-])\p{L}+(?:[-\']\p{L}+)*(?![\p{L}\p{N}])/u', static function ($m) use ($words, $note) {
        $f = mb_strtolower($m[0]);
        if (!array_key_exists($f, $words)) { return $m[0]; }
        $o = $words[$f];
        if ($o !== '' && !str_starts_with($o, '⟨')) { $note($o, $m[0]); }
        return $o;
    }, $t);
    // ── 8. « ⟨IN⟩ » : « à » devant un lieu (un nom mis de côté, une majuscule), « en » ailleurs ; une année seule : « en 1900 »
    $t = (string) preg_replace('/⟨IN⟩\s+(?=\x{E000}|\p{Lu})/u', 'à ', $t);
    $t = str_replace('⟨IN⟩', 'en', $t);
    $keepBefore = array_flip(['entre', 'et', 'avant', 'après', 'en', 'vers', 'de', 'à', 'depuis', 'ou', 'années', 'an', 'l\'an', ...QI_FR_MONTHS]);
    if (preg_match_all('/(?<![\p{L}\p{N}])(1[0-9]\d\d|20\d\d)(?![\p{L}\p{N}])/u', $t, $ym, PREG_OFFSET_CAPTURE)) {
        foreach (array_reverse($ym[0]) as [$y, $at]) {
            $before = rtrim(substr($t, 0, $at));
            $prev = preg_match('/(\S+)$/u', $before, $pm) ? mb_strtolower($pm[1]) : '';
            if ($prev === '' && trim($before) === '') { continue; }
            if (isset($keepBefore[$prev]) || preg_match('/^\d|[\x{E000}\x{E001}]/u', $prev) || preg_match('/^\s+ans\b/u', substr($t, $at + strlen($y)))) { continue; }
            $t = substr_replace($t, 'en ' . $y, $at, strlen($y));
        }
    }
    // ── 9. ce qui a été mis de côté remis, les espaces
    $t = $restore($t);
    $t = trim((string) preg_replace('/\s+([?!.,])/u', '$1', (string) preg_replace('/\s+/u', ' ', $t)));
    $t = (string) preg_replace('/^[^\p{L}\p{N}]+(?=\p{L})/u', '', $t);
    $t = (string) preg_replace('/(?<![\p{L}])(d|qu)e (?=[aeiouhâéèêœ]\p{Ll})/u', "$1'", $t); // « de enfants » → « d'enfants »
    return ['lang' => $lang, 'langs' => $tied, 'text' => $t, 'map' => $map, 'original' => $orig];
}

/** les mots français de la réponse remis dans les mots de la question (« boulanger » → « bakers »), sinon tels quels */
function qi_back(string $s, array $map): string
{
    if (!$map || $s === '') { return $s; }
    if (isset($map[$s])) { return $map[$s]; }
    $keys = array_keys($map); usort($keys, static fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));
    foreach ($keys as $k) {
        if (mb_strlen($k) < 2) { continue; }
        $s = (string) preg_replace('/(?<![\p{L}\p{N}])' . preg_quote($k, '/') . '(?![\p{L}\p{N}])/u', $map[$k], $s, 1);
    }
    return $s;
}

/** la table de la question en cours (posée par ask_question) */
function qi_current_map(?array $set = null): array
{
    static $map = [];
    if ($set !== null) { $map = $set; }
    return $map;
}

/** un mot français du moteur, montré avec les mots de la question quand elle a été traduite : « bakers (boulanger) » */
function qi_show(string $fr): string
{
    $map = qi_current_map();
    foreach ([$fr, $fr . 's'] as $k) { if (isset($map[$k]) && qi_fold($map[$k]) !== qi_fold($fr)) { return $map[$k] . ' (' . $fr . ')'; } }
    return $fr;
}

/** « au 18e siècle » dans la langue de l'app (le numéro s'écrit autrement selon la langue : 18th, XVIII, 18.) */
function qi_century_label(int $n): string
{
    $lang = function_exists('i18n_lang') ? i18n_lang() : 'fr';
    $rom = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'][$n] ?? (string) $n;
    return match ($lang) {
        'en' => $n . (in_array($n % 100, [11, 12, 13], true) ? 'th' : ([1 => 'st', 2 => 'nd', 3 => 'rd'][$n % 10] ?? 'th')) . ' century',
        'es' => 'siglo ' . $rom, 'de' => $n . '. Jahrhundert', 'it' => $rom . ' secolo', 'pt' => 'século ' . $rom, 'pl' => $rom . ' wiek', 'nl' => $n . 'e eeuw',
        default => isset(qi_pack($lang)['century_label']) ? strtr(qi_pack($lang)['century_label'], ['{n}' => (string) $n, '{rom}' => $rom, '{c}' => (string) (($n - 1) * 100)]) : (function_exists('i18n_t') ? i18n_t('au {n}e siècle', ['n' => $n]) : "au {$n}e siècle"),
    };
}

/** le numéro du siècle seul, écrit comme dans la langue de l'app (18th, XVIII, 18., 18e) — pour « nés au {x} siècle » */
function qi_century_ord(int $n): string
{
    $lang = function_exists('i18n_lang') ? i18n_lang() : 'fr';
    $rom = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'][$n] ?? (string) $n;
    return match ($lang) {
        'en' => $n . (in_array($n % 100, [11, 12, 13], true) ? 'th' : ([1 => 'st', 2 => 'nd', 3 => 'rd'][$n % 10] ?? 'th')),
        'es', 'it', 'pt', 'pl' => $rom, 'de' => $n . '.', default => strtr(qi_pack($lang)['century_ord'] ?? '{n}e', ['{n}' => (string) $n, '{rom}' => $rom, '{c}' => (string) (($n - 1) * 100)]),
    };
}

/* ═════ les réponses dans la langue de l'app (lib/question_more.php, lib/heritage_links.php) ═════ */

/** l'app est-elle en français ? (les réponses françaises restent exactement celles d'avant) */
function qi_fr(): bool { return !function_exists('i18n_lang') || i18n_lang() === 'fr'; }
/** les questions sont-elles lues dans la langue de l'écran ? (le croate passe par le serbe) */
function qi_ui_lue(): bool { return qi_fr() || i18n_lang() === 'hr' || in_array(i18n_lang(), qi_langs(), true); }

/** « 1 an », « 78 ans » dans la langue de l'app */
function qi_years(int $y): string { return $y === 1 ? i18n_t('1 an') : i18n_t('{n} ans', ['n' => $y], i18n_lang() === 'hu' ? '' : 'age'); } // « 78 de ani », « 22 роки », « 78 років », « 22 lata » (en hongrois, « age| » donne « 78 éves », un adjectif)

/** un mot de parenté au pluriel, sans nombre devant : « діти », « djeca » (pas la forme d'après 2 à 4 : « 3 дитини », « 3 djeteta ») */
function qi_rel_many(string $many): string { $own = qi_pack(i18n_lang())['kin_many'][$many] ?? null; if (is_string($own)) { return $own; } return $many === 'enfants' && is_string(i18n_dict()['enfants'] ?? null) ? i18n_t('enfants') : i18n_t($many, ['n' => 3], 'parenté'); }

/** le nom d'un mois (1 à 12) dans la langue de l'app */
function qi_month(int $m): string
{
    $lang = function_exists('i18n_lang') ? i18n_lang() : 'fr';
    if ($lang !== 'fr' && isset(qi_pack($lang)['month_names'])) { return explode(' ', qi_pack($lang)['month_names'])[$m - 1] ?? ''; }
    if ($lang === 'fr' || !isset(QI_MONTH_NAMES[$lang])) { return function_exists('i18n_t') ? i18n_t(QI_FR_MONTHS[$m - 1] ?? '') : (QI_FR_MONTHS[$m - 1] ?? ''); }
    return explode(' ', QI_MONTH_NAMES[$lang])[$m - 1] ?? '';
}
/** un mois seul dans une liste (« травень », « maj ») : une langue à cas donne la forme de base (clé facultative « month_alone » de son fichier, 12 mots) */
function qi_month_alone(int $m): string
{
    $x = explode(' ', (string) (qi_pack(i18n_lang())['month_alone'] ?? QI_MONTH_ALONE[i18n_lang()] ?? ''))[$m - 1] ?? '';
    return $x !== '' ? $x : qi_month($m);
}
/** « en mai », « en mai 1950 » (« у травні 1950 », « w maju 1950 ») : clé facultative « month_in » (12 tournures séparées par « | ») */
function qi_month_in(int $m, ?int $y = null): string
{
    if ($y && ($z = explode('|', (string) (qi_pack(i18n_lang())['month_in_y'] ?? ''))[$m - 1] ?? '') !== '') { return strtr($z, ['{y}' => (string) $y]); } // hongrois : « 1950 májusában »
    $x = explode('|', (string) (qi_pack(i18n_lang())['month_in'] ?? QI_MONTH_IN[i18n_lang()] ?? ''))[$m - 1] ?? ''; $y = $y ? ' ' . $y : '';
    return $x !== '' ? $x . $y : i18n_t('en {y}', ['y' => qi_month($m) . $y]);
}
const QI_MONTH_ALONE = ['pl' => 'styczeń luty marzec kwiecień maj czerwiec lipiec sierpień wrzesień październik listopad grudzień'];
const QI_MONTH_IN = ['pl' => 'w styczniu|w lutym|w marcu|w kwietniu|w maju|w czerwcu|w lipcu|w sierpniu|we wrześniu|w październiku|w listopadzie|w grudniu'];
const QI_MONTH_NAMES = [
    'en' => 'January February March April May June July August September October November December',
    'es' => 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre',
    'de' => 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember',
    'it' => 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre',
    'pt' => 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro',
    'pl' => 'stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia',
    'nl' => 'januari februari maart april mei juni juli augustus september oktober november december',
];

/** une date (« 7 May 1950 », « 7. Mai 1950 », « 7 de mayo de 1950 ») ou une année seule, sans préposition */
function qi_date(?string $iso, ?int $y = null): string
{
    if (!$iso) { return $y ? (string) $y : ''; }
    $d = (int) substr($iso, 8, 2); $m = (int) substr($iso, 5, 2); $yy = substr($iso, 0, 4);
    $mn = qi_month($m);
    $lang = function_exists('i18n_lang') ? i18n_lang() : 'fr';
    if (isset(qi_pack($lang)['date'])) { return strtr(qi_pack($lang)['date'], ['{d}' => (string) $d, '{m}' => $mn, '{y}' => $yy]); }
    return match ($lang) {
        'en' => "{$d} {$mn} {$yy}", 'de' => "{$d}. {$mn} {$yy}", 'es', 'pt' => "{$d} de {$mn} de {$yy}", default => "{$d} {$mn} {$yy}",
    };
}

/** « le 7 mai 1950 » / « en 1950 », dans la langue de l'app */
function qi_on(?string $iso, ?int $y = null): string
{
    if (!$iso) { return $y ? i18n_t('en {y}', ['y' => $y]) : ''; }
    return i18n_t('le {date}', ['date' => qi_date($iso, $y)]);
}

/** un lien de sang dans la langue de l'app (sans article) : a = générations de X à l'ancêtre commun, b = de Y à l'ancêtre commun */
function qi_kin_label(int $a, int $b, string $g, bool $half): string
{
    $k = static fn(string $male, string $female, array $v = []) => i18n_t($g === 'female' ? $female : ($g === 'male' ? $male : $male . ' ou ' . $female), $v, 'lien');
    $half = $half ? str_replace('_', ' ', i18n_t('demi-', [], 'lien')) : ''; // « przyrodni_ » : un mot à part (l'espace finale d'une cellule est retirée à la fabrication)
    if ($a === 0 && $b === 0) { return i18n_t('la même personne', [], 'lien'); }
    if ($a === 0) { return match ($b) { 1 => $k('père', 'mère'), 2 => $k('grand-père', 'grand-mère'), 3 => $k('arrière-grand-père', 'arrière-grand-mère'), default => i18n_t('ancêtre à la {n}e génération', ['n' => $b], 'lien') }; }
    if ($b === 0) { return match ($a) { 1 => $k('fils', 'fille'), 2 => $k('petit-fils', 'petite-fille'), 3 => $k('arrière-petit-fils', 'arrière-petite-fille'), default => i18n_t('descendant à la {n}e génération', ['n' => $a], 'lien') }; }
    if ($a === 1 && $b === 1) { return $half . $k('frère', 'sœur'); }
    if ($a === 1) { return $b === 2 ? $half . $k('oncle', 'tante') : $k('grand-oncle', 'grand-tante') . ($b > 3 ? ' (' . i18n_t('{n} générations', ['n' => $b - 1]) . ')' : ''); }
    if ($b === 1) { return $a === 2 ? $half . $k('neveu', 'nièce') : $k('petit-neveu', 'petite-nièce') . ($a > 3 ? ' (' . i18n_t('{n} générations', ['n' => $a - 1]) . ')' : ''); }
    $deg = min($a, $b) - 1;
    $c = $deg === 1 ? $k('cousin germain', 'cousine germaine') : ($g === 'male' || $g === 'female' ? $k('cousin au {n}e degré', 'cousine au {n}e degré', ['n' => $deg]) : i18n_t('cousin ou cousine au {n}e degré', ['n' => $deg], 'lien'));
    return $half . $c . ($a !== $b ? ' ' . i18n_t('avec {n} génération(s) d’écart', ['n' => abs($a - $b)]) : '');
}

/** quand / où est né, mort, marié ; quel âge… (lib/question_more.php) : la réponse dans la langue de l'app */
function qi_person_facts(PDO $pdo, array $p, array $marr, array $all, string $t, string $tk): array
{
    $id = (int) $p['id']; $n = qm_name($p); $facts = [];
    $at = static fn(string $pl) => $pl !== '' ? ' ' . i18n_t('à {place}', ['place' => $pl]) : '';
    if ($p['by']) { $facts[] = ['Naissance', trim(qi_date($p['bd'], $p['by']) . $at((string) $p['bplace']))]; }
    if ($p['dy']) { $facts[] = ['Décès', trim(qi_date($p['dd'], $p['dy']) . $at((string) $p['dplace']))]; }
    foreach ($marr as $c) {
        $sp = $c['a'] === $id ? $c['b'] : $c['a'];
        if ($c['my']) { $age = qm_age($p['bd'], $p['by'], $c['md'], $c['my']); $facts[] = ['Mariage', trim(qi_date($c['md'], $c['my']) . ($sp && isset($all[$sp]) ? ' ' . i18n_t('avec {name}', ['name' => qm_name($all[$sp])]) : '') . ($age !== null ? ' — ' . qm_years($age) : ''))]; }
    }
    $deathAge = $p['by'] && $p['dy'] ? (float) qm_age($p['bd'], $p['by'], $p['dd'], $p['dy']) : null;
    $bad = $deathAge !== null && $deathAge < 0 ? i18n_t('Attention, dates incohérentes : le décès ({d}) est daté avant la naissance ({b}). Vérifie la fiche de {name}.', ['d' => $p['dy'], 'b' => $p['by'], 'name' => $n]) : '';
    if ($deathAge !== null) { $facts[] = ['Âge au décès', $bad ? '⚠️ ' . i18n_t('décès avant la naissance') : qm_years($deathAge)]; }
    $ans = static fn(array $u, string $a) => qm_answer($u, $a, ['facts' => $facts, 'ids' => [$id]]);
    if (preg_match('/\b(aurait|aujourd.hui)\b/', $t) && $p['by']) {
        $age = qm_age($p['bd'], $p['by'], date_ici('Y-m-d'), (int) date_ici('Y'));
        return $ans(['âge aujourd’hui', $n], $p['dy'] ? i18n_t('{name} aurait {age} aujourd’hui (décès en {y}).', ['name' => $n, 'age' => qm_years((float) $age), 'y' => $p['dy']]) : i18n_t('{name} aurait {age} aujourd’hui.', ['name' => $n, 'age' => qm_years((float) $age)]));
    }
    if (preg_match('/\bage\b/', $t) && preg_match('/\b(mariage|marie|mariee)\b/', $tk) && $marr && $marr[0]['my'] && $p['by']) {
        return $ans(['âge au mariage', $n], i18n_t('{name} avait {age} à son mariage ({y}).', ['name' => $n, 'age' => qm_years((float) qm_age($p['bd'], $p['by'], $marr[0]['md'], $marr[0]['my'])), 'y' => $marr[0]['my']]));
    }
    if (preg_match('/\bage\b/', $t) && preg_match('/\ben (?:l an )?(1\d{3}|20\d{2})\b/', $tk, $m) && $p['by'] && (int) $m[1] > $p['by'] && (!$p['dy'] || (int) $m[1] < $p['dy'])) { return $ans([$n], $n . ' — ' . i18n_t('{a} ans en {y}', ['a' => (int) $m[1] - $p['by'], 'y' => $m[1]]) . '.'); } // « quel âge avait Louis en 1940 ? »
    if (preg_match('/\b(age|vecu|combien de temps)\b/', $t) && $bad) { return $ans(['âge au décès', $n], $bad); }
    if (preg_match('/\b(age|vecu|combien de temps)\b/', $t) && $p['by'] && $p['dy']) { return $ans(['âge au décès', $n], i18n_t('{name} est mort(e) à {age}.', ['name' => $n, 'age' => qm_years((float) qm_age($p['bd'], $p['by'], $p['dd'], $p['dy']))])); }
    $kind = preg_match('/\b(mort|morte|decede|decedee|deces)\b/', $tk) ? 'd' : (preg_match('/\b(marie|mariee|mariage)\b/', $tk) ? 'm' : 'b');
    if ($kind === 'm') { $c = $marr[0] ?? null; return $ans([$n], $c && $c['my'] ? i18n_t('{name} s’est marié(e) {when}.', ['name' => $n, 'when' => qi_on($c['md'], $c['my'])]) : i18n_t('Pas de mariage daté pour {name}.', ['name' => $n])); }
    $y = $p[$kind . 'y']; $pl = (string) $p[$kind . 'place'];
    if (preg_match('/\bou\b/', $t)) {
        $a = $pl !== '' ? i18n_t($kind === 'b' ? '{name} est né(e) à {place}{when}.' : '{name} est mort(e) à {place}{when}.', ['name' => $n, 'place' => $pl, 'when' => $y ? ' (' . qi_date($p[$kind . 'd'], $y) . ')' : '']) : i18n_t('Le lieu n’est pas connu pour {name}.', ['name' => $n]);
    } else {
        $a = $y ? i18n_t($kind === 'b' ? '{name} est né(e) {when}{place}.' : '{name} est mort(e) {when}{place}.', ['name' => $n, 'when' => qi_on($p[$kind . 'd'], $y), 'place' => $at($pl)]) : i18n_t('La date n’est pas connue pour {name}.', ['name' => $n]);
    }
    return $ans([$n], $a);
}
