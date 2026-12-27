<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✍️ Phrases du récit à choisir, et 🌐 la biographie dans d'autres langues (idée « ce qui manque », docs/design/ce-qui-manque.html).
 * Construit sur lib/biographie.php (bio_facts, bio_date, bio_age, bio_write en français), sans rien changer au texte français
 * tant qu'on n'a pas écrit de phrase à soi.
 *
 *  - Une phrase par sorte d'événement (naissance, baptême, mariage, décès, inhumation, domicile, et chaque type d'événement de la
 *    base, y compris les types à toi), par langue, avec des champs : {prénom} {nom} {date} {lieu} {âge} {parents} {conjoint}
 *    {témoins} {description} {type} {il} {e}. Un champ en majuscule ({Date}, {Il}) commence par une majuscule. Entre crochets,
 *    un morceau qui disparaît si un de ses champs est vide : « [, à {âge} ans] ». Masculin, féminin, inconnu : {baptisé|baptisée|baptisé(e)}.
 *    Gardées dans bio_phrases (créée au premier enregistrement, POST seulement) ; une phrase vide = la phrase de l'app.
 *  - La langue du récit (option « lang » de la biographie, gardée avec la fiche) : fr en es de it pt pl nl. Hors français, ce
 *    générateur écrit tout (mêmes règles : il n'invente rien, l'âge seulement quand les deux dates sont sûres). Ce qui reste en
 *    français : ce que tu as tapé (métiers, noms des types à toi, descriptions, causes, adresses) et les noms de lieux ; le ton
 *    « 🧒 pour un enfant » et les chapitres d'une vie restent en français (le ton neutre est pris à leur place).
 *
 *  GET  bio_phrases&lang=xx → {lang, langs, keys: [{key, label, default, own}], fields}
 *  POST bio_phrases_save {lang, key, template} → {prev}  (template '' : revenir à la phrase de l'app ; ↶ Annuler renvoie prev)
 */

const BIOL_LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
const BIOL_LANG_NAMES = ['fr' => 'Français', 'en' => 'English', 'es' => 'Español', 'de' => 'Deutsch', 'it' => 'Italiano', 'pt' => 'Português', 'pl' => 'Polski', 'nl' => 'Nederlands'];
const BIOL_KEYS = ['birth', 'bapt', 'marr', 'resi', 'death', 'buri'];

/** Les mots de chaque langue (dates, liaisons, phrases fixes) */
function biol_words(string $lang): array
{
    static $W = null;
    $W ??= [
        'fr' => ['months' => BIO_MONTHS, 'and' => 'et', 'unnamed' => 'une personne sans nom'],
        'en' => [
            'months' => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
            'day' => 'on {d} {M} {y}', 'month' => 'in {M} {y}', 'year' => 'in {y}', 'about' => 'around {y}', 'before' => 'before {y}', 'after' => 'after {y}', 'between' => 'between {a} and {b}',
            'in' => 'in {p}', 'and' => 'and', 'he' => ['he', 'she', 'this person'], 'child' => ['son', 'daughter', 'child'], 'of' => 'of', 'unnamed' => 'an unnamed person',
            'is_child' => '{name} is the {kind} of {parents}.', 'no_birth' => 'The birth of {name} is not yet recorded.', 'no_birth_warm' => 'Here is what we know about {name}.',
            'sib1' => '{He} has one brother or sister in the tree.', 'sibn' => '{He} has {n} brothers and sisters in the tree.',
            'jobs' => '{He} worked as {jobs}.', 'jobs_warm' => 'Throughout {his} life, {first} worked as {jobs}.', 'his' => ['his', 'her', 'their'],
            'then' => 'Then, ', 'later' => 'Later, ', 'partner' => '{first} has {spouse} as a partner.',
            'kid1' => ['a son', 'a daughter', 'a child'], 'they1' => 'They have {kind}, {name}.', 'theyn' => 'They have {n} children: {names}.', 'has1' => '{He} has {kind}, {name}.', 'hasn' => '{He} has {n} children: {names}.',
            'warm1' => 'From this union is born {kind}, {name}.', 'warmn' => 'From this union are born {n} children: {names}.', 'known1' => '{He} has one known child.', 'knownn' => '{He} has {n} known children.',
            'census' => '{He} appears in the censuses of {list}.', 'census_y' => 'In the {y} census, {first} lives {where}', 'census_job' => ', listed as “{job}”', 'census_hh' => ', in a household of {n} people', 'in_town' => 'in the village',
            'today' => 'Today, {he} is {n} years old.', 'today_about' => 'Today, {he} is about {n} years old.', 'about_age' => ', at about {n}', 'cause' => ' (recorded cause: {c})',
            'present' => '; present: {w}', 'witnesses' => '; the witnesses are {w}', 'sources' => 'Sources for this person', 'event' => 'event', 'notes' => 'Notes'],
        'es' => [
            'months' => ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
            'day' => 'el {d} de {M} de {y}', 'month' => 'en {M} de {y}', 'year' => 'en {y}', 'about' => 'hacia {y}', 'before' => 'antes de {y}', 'after' => 'después de {y}', 'between' => 'entre {a} y {b}',
            'in' => 'en {p}', 'and' => 'y', 'he' => ['él', 'ella', 'esta persona'], 'child' => ['hijo', 'hija', 'hijo/a'], 'of' => 'de', 'unnamed' => 'una persona sin nombre',
            'is_child' => '{name} es {kind} de {parents}.', 'no_birth' => 'El nacimiento de {name} todavía no está anotado.', 'no_birth_warm' => 'Esto es lo que sabemos de {name}.',
            'sib1' => '{He} tiene un hermano o una hermana en el árbol.', 'sibn' => '{He} tiene {n} hermanos y hermanas en el árbol.',
            'jobs' => '{He} trabajó como {jobs}.', 'jobs_warm' => 'A lo largo de su vida, {first} trabajó como {jobs}.', 'his' => ['su', 'su', 'su'],
            'then' => 'Después, ', 'later' => 'Más tarde, ', 'partner' => '{first} tiene como pareja a {spouse}.',
            'kid1' => ['un hijo', 'una hija', 'un hijo o una hija'], 'they1' => 'Tienen {kind}, {name}.', 'theyn' => 'Tienen {n} hijos: {names}.', 'has1' => '{He} tiene {kind}, {name}.', 'hasn' => '{He} tiene {n} hijos: {names}.',
            'warm1' => 'De esta unión nace {kind}, {name}.', 'warmn' => 'De esta unión nacen {n} hijos: {names}.', 'known1' => '{He} tiene un hijo conocido.', 'knownn' => '{He} tiene {n} hijos conocidos.',
            'census' => 'Aparece en los censos de {list}.', 'census_y' => 'En el censo de {y}, {first} vive {where}', 'census_job' => ', anotado como «{job}»', 'census_hh' => ', en un hogar de {n} personas', 'in_town' => 'en el pueblo',
            'today' => 'Hoy, {he} tiene {n} años.', 'today_about' => 'Hoy, {he} tiene unos {n} años.', 'about_age' => ', hacia los {n} años', 'cause' => ' (causa anotada: {c})',
            'present' => '; están presentes {w}', 'witnesses' => '; los testigos son {w}', 'sources' => 'Fuentes de la ficha', 'event' => 'acontecimiento', 'notes' => 'Notas'],
        'de' => [
            'months' => ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
            'day' => 'am {d}. {M} {y}', 'month' => 'im {M} {y}', 'year' => 'im Jahr {y}', 'about' => 'um {y}', 'before' => 'vor {y}', 'after' => 'nach {y}', 'between' => 'zwischen {a} und {b}',
            'in' => 'in {p}', 'and' => 'und', 'he' => ['er', 'sie', 'diese Person'], 'child' => ['Sohn', 'Tochter', 'Kind'], 'of' => 'von', 'unnamed' => 'eine Person ohne Namen',
            'is_child' => '{name} ist {art} {kind} von {parents}.', 'no_birth' => 'Die Geburt von {name} ist noch nicht eingetragen.', 'no_birth_warm' => 'Das wissen wir über {name}.',
            'sib1' => '{He} hat einen Bruder oder eine Schwester im Stammbaum.', 'sibn' => '{He} hat {n} Geschwister im Stammbaum.',
            'jobs' => '{He} war {jobs}.', 'jobs_warm' => 'Im Lauf {his} Lebens war {first} {jobs}.', 'his' => ['seines', 'ihres', 'ihres'],
            'then' => 'Danach ', 'later' => 'Später ', 'partner' => '{first} lebt mit {spouse}.',
            'kid1' => ['einen Sohn', 'eine Tochter', 'ein Kind'], 'they1' => 'Sie haben {kind}, {name}.', 'theyn' => 'Sie haben {n} Kinder: {names}.', 'has1' => '{He} hat {kind}, {name}.', 'hasn' => '{He} hat {n} Kinder: {names}.',
            'warm1' => 'Aus dieser Verbindung geht {kind} hervor, {name}.', 'warmn' => 'Aus dieser Verbindung gehen {n} Kinder hervor: {names}.', 'known1' => '{He} hat ein bekanntes Kind.', 'knownn' => '{He} hat {n} bekannte Kinder.',
            'census' => 'Man findet {him} in den Volkszählungen von {list}.', 'him' => ['ihn', 'sie', 'diese Person'], 'census_y' => 'Bei der Volkszählung von {y} lebt {first} {where}', 'census_job' => ', eingetragen als „{job}“', 'census_hh' => ', in einem Haushalt von {n} Personen', 'in_town' => 'im Ort',
            'today' => 'Heute ist {he} {n} Jahre alt.', 'today_about' => 'Heute ist {he} etwa {n} Jahre alt.', 'about_age' => ', mit etwa {n} Jahren', 'cause' => ' (eingetragene Ursache: {c})',
            'present' => '; anwesend sind {w}', 'witnesses' => '; die Zeugen sind {w}', 'sources' => 'Quellen der Person', 'event' => 'Ereignis', 'notes' => 'Anmerkungen'],
        'it' => [
            'months' => ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'],
            'day' => 'il {d} {M} {y}', 'month' => 'nel {M} {y}', 'year' => 'nel {y}', 'about' => 'verso il {y}', 'before' => 'prima del {y}', 'after' => 'dopo il {y}', 'between' => 'tra il {a} e il {b}',
            'in' => 'a {p}', 'and' => 'e', 'he' => ['lui', 'lei', 'questa persona'], 'child' => ['figlio', 'figlia', 'figlio/a'], 'of' => 'di', 'unnamed' => 'una persona senza nome',
            'is_child' => '{name} è {kind} di {parents}.', 'no_birth' => 'La nascita di {name} non è ancora annotata.', 'no_birth_warm' => 'Ecco ciò che sappiamo di {name}.',
            'sib1' => '{He} ha un fratello o una sorella nell’albero.', 'sibn' => '{He} ha {n} fratelli e sorelle nell’albero.',
            'jobs' => '{He} fu {jobs}.', 'jobs_warm' => 'Nel corso della sua vita, {first} fu {jobs}.', 'his' => ['sua', 'sua', 'sua'],
            'then' => 'Poi, ', 'later' => 'Più tardi, ', 'partner' => '{first} ha come compagno/a {spouse}.',
            'kid1' => ['un figlio', 'una figlia', 'un figlio o una figlia'], 'they1' => 'Hanno {kind}, {name}.', 'theyn' => 'Hanno {n} figli: {names}.', 'has1' => '{He} ha {kind}, {name}.', 'hasn' => '{He} ha {n} figli: {names}.',
            'warm1' => 'Da questa unione nasce {kind}, {name}.', 'warmn' => 'Da questa unione nascono {n} figli: {names}.', 'known1' => '{He} ha un figlio conosciuto.', 'knownn' => '{He} ha {n} figli conosciuti.',
            'census' => 'Si ritrova nei censimenti del {list}.', 'census_y' => 'Al censimento del {y}, {first} vive {where}', 'census_job' => ', annotato come «{job}»', 'census_hh' => ', in un nucleo di {n} persone', 'in_town' => 'nel paese',
            'today' => 'Oggi {he} ha {n} anni.', 'today_about' => 'Oggi {he} ha circa {n} anni.', 'about_age' => ', verso i {n} anni', 'cause' => ' (causa annotata: {c})',
            'present' => '; sono presenti {w}', 'witnesses' => '; i testimoni sono {w}', 'sources' => 'Fonti della scheda', 'event' => 'evento', 'notes' => 'Note'],
        'pt' => [
            'months' => ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
            'day' => 'a {d} de {M} de {y}', 'month' => 'em {M} de {y}', 'year' => 'em {y}', 'about' => 'por volta de {y}', 'before' => 'antes de {y}', 'after' => 'depois de {y}', 'between' => 'entre {a} e {b}',
            'in' => 'em {p}', 'and' => 'e', 'he' => ['ele', 'ela', 'esta pessoa'], 'child' => ['filho', 'filha', 'filho/a'], 'of' => 'de', 'unnamed' => 'uma pessoa sem nome',
            'is_child' => '{name} é {kind} de {parents}.', 'no_birth' => 'O nascimento de {name} ainda não está anotado.', 'no_birth_warm' => 'Eis o que sabemos de {name}.',
            'sib1' => '{He} tem um irmão ou uma irmã na árvore.', 'sibn' => '{He} tem {n} irmãos e irmãs na árvore.',
            'jobs' => '{He} foi {jobs}.', 'jobs_warm' => 'Ao longo da sua vida, {first} foi {jobs}.', 'his' => ['sua', 'sua', 'sua'],
            'then' => 'Depois, ', 'later' => 'Mais tarde, ', 'partner' => '{first} tem como companheiro/a {spouse}.',
            'kid1' => ['um filho', 'uma filha', 'um filho ou uma filha'], 'they1' => 'Têm {kind}, {name}.', 'theyn' => 'Têm {n} filhos: {names}.', 'has1' => '{He} tem {kind}, {name}.', 'hasn' => '{He} tem {n} filhos: {names}.',
            'warm1' => 'Desta união nasce {kind}, {name}.', 'warmn' => 'Desta união nascem {n} filhos: {names}.', 'known1' => '{He} tem um filho conhecido.', 'knownn' => '{He} tem {n} filhos conhecidos.',
            'census' => 'Aparece nos recenseamentos de {list}.', 'census_y' => 'No recenseamento de {y}, {first} vive {where}', 'census_job' => ', anotado como «{job}»', 'census_hh' => ', num agregado de {n} pessoas', 'in_town' => 'na aldeia',
            'today' => 'Hoje, {he} tem {n} anos.', 'today_about' => 'Hoje, {he} tem cerca de {n} anos.', 'about_age' => ', por volta dos {n} anos', 'cause' => ' (causa anotada: {c})',
            'present' => '; estão presentes {w}', 'witnesses' => '; as testemunhas são {w}', 'sources' => 'Fontes da ficha', 'event' => 'acontecimento', 'notes' => 'Notas'],
        'pl' => [
            'months' => ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'],
            'months_in' => ['styczniu', 'lutym', 'marcu', 'kwietniu', 'maju', 'czerwcu', 'lipcu', 'sierpniu', 'wrześniu', 'październiku', 'listopadzie', 'grudniu'],
            'day' => '{d} {M} {y} r.', 'month' => 'w {Mi} {y} r.', 'year' => 'w {y} r.', 'about' => 'około {y} r.', 'before' => 'przed {y} r.', 'after' => 'po {y} r.', 'between' => 'między {a} a {b} r.',
            'in' => 'w miejscowości {p}', 'and' => 'i', 'he' => ['on', 'ona', 'ta osoba'], 'child' => ['syn', 'córka', 'dziecko'], 'of' => '', 'unnamed' => 'osoba bez imienia',
            'is_child' => '{name} jest {kindI}: {parents}.', 'kindI' => ['synem', 'córką', 'dzieckiem'], 'no_birth' => 'Narodziny osoby {name} nie są jeszcze zapisane.', 'no_birth_warm' => 'Oto, co wiemy o osobie {name}.',
            'sib1' => '{He} ma w drzewie jedno rodzeństwo.', 'sibn' => '{He} ma w drzewie rodzeństwo: {n} os.',
            'jobs' => 'Zawód: {jobs}.', 'jobs_warm' => 'W ciągu życia {first} był(a): {jobs}.', 'his' => ['jego', 'jej', 'tej osoby'],
            'then' => 'Następnie ', 'later' => 'Później ', 'partner' => 'Partner(ka) osoby {first}: {spouse}.',
            'kid1' => ['syna', 'córkę', 'dziecko'], 'they1' => 'Mają {kind}: {name}.', 'theyn' => 'Mają dzieci ({n}): {names}.', 'has1' => '{He} ma {kind}: {name}.', 'hasn' => '{He} ma dzieci ({n}): {names}.',
            'warm1' => 'Z tego związku rodzi się {kindN}: {name}.', 'kindN' => ['syn', 'córka', 'dziecko'], 'warmn' => 'Z tego związku rodzą się dzieci ({n}): {names}.', 'known1' => '{He} ma jedno znane dziecko.', 'knownn' => '{He} ma znane dzieci: {n}.',
            'census' => 'Występuje w spisach ludności z lat: {list}.', 'census_y' => 'W spisie z {y} r. {first} mieszka {where}', 'census_job' => ', zapisany(a) jako „{job}”', 'census_hh' => ', w gospodarstwie liczącym {n} osób', 'in_town' => 'w tej miejscowości',
            'today' => 'Dziś {he} ma {n} lat.', 'today_about' => 'Dziś {he} ma około {n} lat.', 'about_age' => ', w wieku około {n} lat', 'cause' => ' (zapisana przyczyna: {c})',
            'present' => '; obecni są: {w}', 'witnesses' => '; świadkami są: {w}', 'sources' => 'Źródła osoby', 'event' => 'wydarzenie', 'notes' => 'Przypisy'],
        'nl' => [
            'months' => ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'],
            'day' => 'op {d} {M} {y}', 'month' => 'in {M} {y}', 'year' => 'in {y}', 'about' => 'omstreeks {y}', 'before' => 'vóór {y}', 'after' => 'na {y}', 'between' => 'tussen {a} en {b}',
            'in' => 'in {p}', 'and' => 'en', 'he' => ['hij', 'zij', 'deze persoon'], 'child' => ['zoon', 'dochter', 'kind'], 'of' => 'van', 'unnamed' => 'een persoon zonder naam',
            'is_child' => '{name} is {art} {kind} van {parents}.', 'no_birth' => 'De geboorte van {name} is nog niet genoteerd.', 'no_birth_warm' => 'Dit is wat we weten over {name}.',
            'sib1' => '{He} heeft één broer of zus in de stamboom.', 'sibn' => '{He} heeft {n} broers en zussen in de stamboom.',
            'jobs' => '{He} was {jobs}.', 'jobs_warm' => 'In de loop van {his} leven was {first} {jobs}.', 'his' => ['zijn', 'haar', 'diens'],
            'then' => 'Daarna ', 'later' => 'Later ', 'partner' => '{first} heeft {spouse} als partner.',
            'kid1' => ['een zoon', 'een dochter', 'een kind'], 'they1' => 'Zij hebben {kind}, {name}.', 'theyn' => 'Zij hebben {n} kinderen: {names}.', 'has1' => '{He} heeft {kind}, {name}.', 'hasn' => '{He} heeft {n} kinderen: {names}.',
            'warm1' => 'Uit deze verbintenis wordt {kind} geboren, {name}.', 'warmn' => 'Uit deze verbintenis worden {n} kinderen geboren: {names}.', 'known1' => '{He} heeft één bekend kind.', 'knownn' => '{He} heeft {n} bekende kinderen.',
            'census' => 'We vinden {him} terug in de volkstellingen van {list}.', 'him' => ['hem', 'haar', 'deze persoon'], 'census_y' => 'Bij de volkstelling van {y} woont {first} {where}', 'census_job' => ', genoteerd als ‘{job}’', 'census_hh' => ', in een huishouden van {n} personen', 'in_town' => 'in het dorp',
            'today' => 'Vandaag is {he} {n} jaar oud.', 'today_about' => 'Vandaag is {he} ongeveer {n} jaar oud.', 'about_age' => ', op ongeveer {n}-jarige leeftijd', 'cause' => ' (genoteerde oorzaak: {c})',
            'present' => '; aanwezig zijn {w}', 'witnesses' => '; de getuigen zijn {w}', 'sources' => 'Bronnen van de persoon', 'event' => 'gebeurtenis', 'notes' => 'Noten'],
    ];
    return $W[$lang] ?? $W['fr'];
}

/** Les phrases de l'app, par langue et par sorte (masculin|féminin|inconnu entre accolades) */
function biol_defaults(string $lang): array
{
    $D = [
        'fr' => ['birth' => '{nom} naît[ {date}][ {lieu}][, {parents}].', 'birth.warm' => '{nom} voit le jour[ {date}][ {lieu}][, {parents}].',
            'bapt' => '{Il} est baptisé{e}[ {date}][ {lieu}][ ; sont présents {témoins}].', 'marr' => '{prénom} épouse {conjoint}[ {date}][ {lieu}][, à {âge} ans][ ; les témoins sont {témoins}].',
            'marr.warm' => '{prénom} unit sa vie à {conjoint}[ {date}][ {lieu}][, à {âge} ans][ ; les témoins sont {témoins}].', 'resi' => '[{Date}, ]{prénom} habite {lieu}.',
            'death' => '{prénom} meurt[ {date}][ {lieu}][, à {âge} ans].', 'death.warm' => '{prénom} s’éteint[ {date}][ {lieu}][, à {âge} ans].', 'buri' => '{Il} est inhumé{e}[ {date}][ {lieu}].',
            'other' => '{Type}[ {date}][ {lieu}][ : {description}].'],
        'en' => ['birth' => '{name} is born[ {date}][ {place}][, {parents}].', 'birth.warm' => '{name} comes into the world[ {date}][ {place}][, {parents}].',
            'bapt' => '{He} is baptised[ {date}][ {place}][; present: {witnesses}].', 'marr' => '{first} marries {spouse}[ {date}][ {place}][, at the age of {age}][; the witnesses are {witnesses}].',
            'marr.warm' => '{first} joins {his|her|their} life with {spouse}[ {date}][ {place}][, at the age of {age}][; the witnesses are {witnesses}].', 'resi' => '[{Date}, ]{first} lives {place}.',
            'death' => '{first} dies[ {date}][ {place}][, at the age of {age}].', 'death.warm' => '{first} passes away[ {date}][ {place}][, at the age of {age}].', 'buri' => '{He} is buried[ {date}][ {place}].',
            'other' => '{Type}[ {date}][ {place}][: {description}].'],
        'es' => ['birth' => '{name} nace[ {date}][ {place}][, {parents}].', 'birth.warm' => '{name} ve la luz[ {date}][ {place}][, {parents}].',
            'bapt' => '{He} es {bautizado|bautizada|bautizado/a}[ {date}][ {place}][; están presentes {witnesses}].', 'marr' => '{first} se casa con {spouse}[ {date}][ {place}][, a los {age} años][; los testigos son {witnesses}].',
            'marr.warm' => '{first} une su vida a la de {spouse}[ {date}][ {place}][, a los {age} años][; los testigos son {witnesses}].', 'resi' => '[{Date}, ]{first} vive {place}.',
            'death' => '{first} muere[ {date}][ {place}][, a los {age} años].', 'death.warm' => '{first} se apaga[ {date}][ {place}][, a los {age} años].', 'buri' => '{He} es {enterrado|enterrada|enterrado/a}[ {date}][ {place}].',
            'other' => '{Type}[ {date}][ {place}][: {description}].'],
        'de' => ['birth' => '{name} wird[ {date}][ {place}] geboren[, {parents}].', 'birth.warm' => '{name} erblickt[ {date}][ {place}] das Licht der Welt[, {parents}].',
            'bapt' => '{He} wird[ {date}][ {place}] getauft[; anwesend sind {witnesses}].', 'marr' => '{first} heiratet[ {date}][ {place}] {spouse}[, mit {age} Jahren][; die Zeugen sind {witnesses}].',
            'marr.warm' => '{first} verbindet {sein|ihr|sein} Leben[ {date}][ {place}] mit {spouse}[, mit {age} Jahren][; die Zeugen sind {witnesses}].', 'resi' => '[{Date} ]wohnt {first} {place}.',
            'death' => '{first} stirbt[ {date}][ {place}][, mit {age} Jahren].', 'death.warm' => '{first} schläft[ {date}][ {place}] für immer ein[, mit {age} Jahren].', 'buri' => '{He} wird[ {date}][ {place}] beigesetzt.',
            'other' => '{Type}[ {date}][ {place}][: {description}].'],
        'it' => ['birth' => '{name} nasce[ {date}][ {place}][, {parents}].', 'birth.warm' => '{name} vede la luce[ {date}][ {place}][, {parents}].',
            'bapt' => '{He} è {battezzato|battezzata|battezzato/a}[ {date}][ {place}][; sono presenti {witnesses}].', 'marr' => '{first} sposa {spouse}[ {date}][ {place}][, a {age} anni][; i testimoni sono {witnesses}].',
            'marr.warm' => '{first} unisce la sua vita a quella di {spouse}[ {date}][ {place}][, a {age} anni][; i testimoni sono {witnesses}].', 'resi' => '[{Date}, ]{first} abita {place}.',
            'death' => '{first} muore[ {date}][ {place}][, a {age} anni].', 'death.warm' => '{first} si spegne[ {date}][ {place}][, a {age} anni].', 'buri' => '{He} è {sepolto|sepolta|sepolto/a}[ {date}][ {place}].',
            'other' => '{Type}[ {date}][ {place}][: {description}].'],
        'pt' => ['birth' => '{name} nasce[ {date}][ {place}][, {parents}].', 'birth.warm' => '{name} vem ao mundo[ {date}][ {place}][, {parents}].',
            'bapt' => '{He} é {batizado|batizada|batizado/a}[ {date}][ {place}][; estão presentes {witnesses}].', 'marr' => '{first} casa com {spouse}[ {date}][ {place}][, aos {age} anos][; as testemunhas são {witnesses}].',
            'marr.warm' => '{first} une a sua vida à de {spouse}[ {date}][ {place}][, aos {age} anos][; as testemunhas são {witnesses}].', 'resi' => '[{Date}, ]{first} vive {place}.',
            'death' => '{first} morre[ {date}][ {place}][, aos {age} anos].', 'death.warm' => '{first} apaga-se[ {date}][ {place}][, aos {age} anos].', 'buri' => '{He} é {sepultado|sepultada|sepultado/a}[ {date}][ {place}].',
            'other' => '{Type}[ {date}][ {place}][: {description}].'],
        'pl' => ['birth' => '{name} {urodził się|urodziła się|urodził(a) się}[ {date}][ {place}][, {parents}].', 'birth.warm' => '{name} {przyszedł|przyszła|przyszedł(a)} na świat[ {date}][ {place}][, {parents}].',
            'bapt' => '{He} {został ochrzczony|została ochrzczona|został(a) ochrzczony(a)}[ {date}][ {place}][; obecni są: {witnesses}].', 'marr' => '{first} {poślubił|poślubiła|poślubił(a)} {spouse}[ {date}][ {place}][, w wieku {age} lat][; świadkami są: {witnesses}].',
            'marr.warm' => '{first} {połączył|połączyła|połączył(a)} swoje życie z {spouse}[ {date}][ {place}][, w wieku {age} lat][; świadkami są: {witnesses}].', 'resi' => '[{Date} ]{first} mieszka {place}.',
            'death' => '{first} {zmarł|zmarła|zmarł(a)}[ {date}][ {place}][, w wieku {age} lat].', 'death.warm' => '{first} {odszedł|odeszła|odszedł(a)}[ {date}][ {place}][, w wieku {age} lat].', 'buri' => '{He} {został pochowany|została pochowana|został(a) pochowany(a)}[ {date}][ {place}].',
            'other' => '{Type}[ {date}][ {place}][: {description}].'],
        'nl' => ['birth' => '{name} wordt[ {date}][ {place}] geboren[, {parents}].', 'birth.warm' => '{name} ziet[ {date}][ {place}] het levenslicht[, {parents}].',
            'bapt' => '{He} wordt[ {date}][ {place}] gedoopt[; aanwezig zijn {witnesses}].', 'marr' => '{first} trouwt[ {date}][ {place}] met {spouse}[, op {age}-jarige leeftijd][; de getuigen zijn {witnesses}].',
            'marr.warm' => '{first} verbindt {zijn|haar|diens} leven[ {date}][ {place}] met {spouse}[, op {age}-jarige leeftijd][; de getuigen zijn {witnesses}].', 'resi' => '[{Date} ]woont {first} {place}.',
            'death' => '{first} overlijdt[ {date}][ {place}][, op {age}-jarige leeftijd].', 'death.warm' => '{first} sluit[ {date}][ {place}] voorgoed de ogen[, op {age}-jarige leeftijd].', 'buri' => '{He} wordt[ {date}][ {place}] begraven.',
            'other' => '{Type}[ {date}][ {place}][: {description}].'],
    ];
    return $D[$lang] ?? $D['fr'];
}

function biol_lang(mixed $v): string
{
    $l = strtolower(substr(trim(is_scalar($v) ? (string) $v : ''), 0, 2));
    return in_array($l, BIOL_LANGS, true) ? $l : 'fr';
}

/** Les phrases à toi d'une langue : [clé => modèle] (lecture seule ; rien si la table n'existe pas encore) */
function biol_own(PDO $pdo, string $lang): array
{
    static $memo = [];
    $k = spl_object_id($pdo) . '|' . $lang;
    if (isset($memo[$k])) { return $memo[$k]; }
    $out = [];
    if (db_table_exists($pdo, 'bio_phrases')) {
        $s = $pdo->prepare('SELECT key, template FROM bio_phrases WHERE lang=?'); $s->execute([$lang]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { if (trim((string) $r['template']) !== '') { $out[(string) $r['key']] = (string) $r['template']; } }
    }
    return $memo[$k] = $out;
}

/** La date dans la langue : mêmes lectures que bio_when (vers, avant, après, entre, calendrier républicain tel quel) */
function biol_when(string $lang, ?string $text, $year = null): string
{
    if ($lang === 'fr') { return bio_when($text, $year); }
    $W = biol_words($lang);
    $fill = static fn(string $k, array $v) => strtr($W[$k], $v);
    $t = trim(preg_replace('/\s+/u', ' ', (string) $text));
    if ($t === '') { return $year ? $fill('year', ['{y}' => (string) (int) $year]) : ''; }
    $low = mb_strtolower($t);
    if (preg_match('/^(entre|bet|btw|between)\s+(.+?)\s+(et|and|y|und|e|en|a)\s+(.+)$/u', $low, $m)) {
        $a = cal_parse_date($m[2]); $b = cal_parse_date($m[4]);
        if ($a && $b) { return $fill('between', ['{a}' => (string) $a[0], '{b}' => (string) $b[0]]); }
    }
    if (preg_match('/\ban\s+[ivxlc0-9]+\b/u', $low)) { return $t; } // calendrier républicain : tel quel
    $d = function_exists('cal_parse_date') ? cal_parse_date($t) : null;
    if (!$d) { return $year ? $fill('year', ['{y}' => (string) (int) $year]) : $t; }
    [$y, $mo, $day] = [(int) $d[0], (int) ($d[1] ?? 0), (int) ($d[2] ?? 0)];
    if (preg_match('/^(avant|avt|bef|before)\b/u', $low)) { return $fill('before', ['{y}' => (string) $y]); }
    if (preg_match('/^(après|apres|apr|aft|after)\b/u', $low)) { return $fill('after', ['{y}' => (string) $y]); }
    if (!empty($d[3])) { return $fill('about', ['{y}' => (string) $y]); }
    if ($mo && $day) { return $fill('day', ['{d}' => (string) $day, '{M}' => $W['months'][$mo - 1], '{y}' => (string) $y]); }
    if ($mo) { return $fill('month', ['{M}' => $W['months'][$mo - 1], '{Mi}' => ($W['months_in'] ?? $W['months'])[$mo - 1], '{y}' => (string) $y]); }
    return $fill('year', ['{y}' => (string) $y]);
}

function biol_place(string $lang, array $e): string
{
    if ($lang === 'fr') { return bio_place($e); }
    $n = trim((string) ($e['place_name'] ?? '')); $c = trim((string) ($e['country'] ?? ''));
    if ($n === '' && $c === '') { return ''; }
    $co = trim((string) ($e['county'] ?? ''));
    $extra = $n !== '' && $c !== '' && !preg_match('/^(france|fr)$/iu', $c) && mb_strtolower($c) !== mb_strtolower($n) ? $c : ($n !== '' && $co !== '' && mb_strtolower($co) !== mb_strtolower($n) ? $co : '');
    return strtr(biol_words($lang)['in'], ['{p}' => ($n !== '' ? $n : $c) . ($extra !== '' ? ' (' . $extra . ')' : '')]);
}

function biol_join(string $lang, array $items): string
{
    $items = array_values(array_filter(array_map('trim', $items), static fn($x) => $x !== ''));
    $n = count($items);
    if ($n < 2) { return $items[0] ?? ''; }
    return implode(', ', array_slice($items, 0, -1)) . ' ' . biol_words($lang)['and'] . ' ' . $items[$n - 1];
}

/**
 * Remplit un modèle : [morceaux facultatifs], {masculin|féminin|inconnu}, {champ} (et {Champ} avec une majuscule).
 * $v : valeurs par nom de champ (noms français et anglais acceptés) ; $g : 0 masculin, 1 féminin, 2 inconnu.
 */
function biol_fill(string $tpl, array $v, int $g): string
{
    $alias = ['prénom' => 'first', 'prenom' => 'first', 'first' => 'first', 'nom' => 'name', 'name' => 'name', 'date' => 'date', 'when' => 'date', 'lieu' => 'place', 'place' => 'place', 'where' => 'place',
        'âge' => 'age', 'age' => 'age', 'parents' => 'parents', 'conjoint' => 'spouse', 'conjointe' => 'spouse', 'spouse' => 'spouse', 'témoins' => 'witnesses', 'temoins' => 'witnesses', 'witnesses' => 'witnesses',
        'description' => 'description', 'type' => 'type', 'il' => 'he', 'elle' => 'he', 'he' => 'he', 'e' => 'e', 'métier' => 'job', 'metier' => 'job', 'job' => 'job'];
    $val = static function (string $name) use ($alias, $v): ?string {
        $k = $alias[mb_strtolower($name)] ?? null;
        if ($k === null) { return null; }
        $x = (string) ($v[$k] ?? '');
        $first = mb_substr($name, 0, 1);
        return $first !== mb_strtolower($first) ? bio_cap($x) : $x;
    };
    $tpl = mb_substr(str_replace(["\r", "\n"], ' ', $tpl), 0, 600);
    // [morceau] : disparaît si un de ses champs est vide
    $tpl = (string) preg_replace_callback('/\[([^\[\]]*)\]/u', static function ($m) use ($val) {
        preg_match_all('/\{([^{}|]+)\}/u', $m[1], $f);
        foreach ($f[1] as $name) { $x = $val($name); if ($x !== null && trim($x) === '') { return ''; } } // un champ inconnu reste écrit tel quel
        return $m[1];
    }, $tpl);
    // {masculin|féminin|inconnu}
    $tpl = (string) preg_replace_callback('/\{([^{}]*\|[^{}]*)\}/u', static function ($m) use ($g) { $o = explode('|', $m[1]); return $o[min($g, count($o) - 1)] ?? $o[0]; }, $tpl);
    $tpl = (string) preg_replace_callback('/\{([^{}]+)\}/u', static fn($m) => $val($m[1]) ?? $m[0], $tpl);
    $tpl = trim((string) preg_replace(['/\s{2,}/u', '/\s+([.,;:])/u', '/([,;])\1+/u'], [' ', '$1', '$1'], $tpl));
    return bio_cap($tpl);
}

/** Le modèle d'une sorte pour une langue : la phrase à toi, sinon celle de l'app (ton chaleureux : sa variante) */
function biol_template(array $own, string $lang, string $key, bool $warm): string
{
    if (isset($own[$key])) { return $own[$key]; }
    $D = biol_defaults($lang);
    if (str_starts_with($key, 'type:')) { return $D['other']; }
    return ($warm && isset($D[$key . '.warm'])) ? $D[$key . '.warm'] : ($D[$key] ?? $D['other']);
}

/** Écrit la biographie dans une autre langue que le français (mêmes faits, mêmes options que bio_write) */
function biol_write(array $F, array $o, string $lang, array $own = []): array
{
    $o = bio_options($o);
    $W = biol_words($lang);
    $p = $F['person']; $gs = (string) ($p['gender'] ?? 'unknown');
    $g = $gs === 'male' ? 0 : ($gs === 'female' ? 1 : 2);
    $he = $W['he'][$g]; $He = bio_cap($he);
    $nm = static fn(array $q) => trim(implode(' ', array_filter([trim((string) ($q['first_name'] ?? '')), trim((string) ($q['last_name'] ?? ''))]))) ?: $W['unnamed'];
    $full = $nm($p); $first = trim((string) ($p['first_name'] ?? '')) ?: $full;
    $warm = $o['tone'] === 'warm'; $short = $o['length'] === 'short'; $long = $o['length'] === 'long';
    $fx = static fn(string $s, array $v = []) => strtr($s, $v + ['{He}' => $He, '{he}' => $he, '{first}' => $first, '{name}' => $full, '{his}' => $W['his'][$g] ?? '', '{him}' => $W['him'][$g] ?? $he]);
    $notes = []; $noteIx = [];
    $cite = static function (array $labels) use (&$notes, &$noteIx, $o): string {
        $labels = array_values(array_unique(array_filter($labels)));
        if (!$labels || $o['sources'] === 'none') { return ''; }
        if ($o['sources'] === 'inline') { return ' (' . implode(' ; ', $labels) . ')'; }
        $marks = [];
        foreach ($labels as $l) { if (!isset($noteIx[$l])) { $notes[] = $l; $noteIx[$l] = count($notes); } $marks[] = $noteIx[$l]; }
        return '[' . implode(',', $marks) . ']';
    };
    $withCite = static fn(string $sentence, string $c) => $c === '' ? $sentence : (preg_match('/[.!?]$/u', $sentence) ? mb_substr($sentence, 0, -1) . $c . mb_substr($sentence, -1) : $sentence . $c);
    $srcOf = static fn(array $ev) => $F['sources']['event'][(int) ($ev['id'] ?? 0)] ?? [];
    $find = static function (array $tags) use ($F): ?array { foreach ($F['events'] as $ev) { if (in_array(strtoupper((string) $ev['tag']), $tags, true)) { return $ev; } } return null; };
    $lk = static fn(?array $ev): string => $ev && !empty($ev['is_private']) ? BIO_PRIVATE_MARK : '';
    $wit = static function (array $ev) use ($F, $nm, $lang): string { return biol_join($lang, array_map(static fn($w) => $nm($w) . (trim((string) $w['note']) !== '' ? ' (' . mb_strtolower(trim((string) $w['note'])) . ')' : ''), $F['witnesses'][(int) ($ev['id'] ?? 0)] ?? [])); };
    $jobOf = static fn(?array $q) => $q && $o['jobs'] && trim((string) ($q['occupation'] ?? '')) !== '' ? ', ' . bio_job((string) $q['occupation']) : '';
    $vars = static fn(?array $ev, array $more = []) => $more + ['first' => $first, 'name' => $full, 'he' => $he, 'e' => $g === 1 ? 'e' : '',
        'date' => $ev ? biol_when($lang, $ev['date_text'] ?? '', $ev['year'] ?? null) : '', 'place' => $ev ? biol_place($lang, $ev) : '',
        'description' => $ev ? trim((string) (($ev['description'] ?? '') ?: ($ev['title'] ?? ''))) : '', 'type' => $ev ? trim((string) ($ev['type_label'] ?? '')) : '', 'job' => bio_job((string) ($p['occupation'] ?? ''))];
    $say = static fn(string $key, ?array $ev, array $more = []) => biol_fill(biol_template($own, $lang, $key, $warm), $vars($ev, $more), $g);
    $P1 = []; $P2 = []; $P3 = []; $P4 = []; $P5 = [];

    // ── 1. naissance et parents ──
    $birth = $find(['BIRT']); $bapt = $find(['CHR', 'BAPM']);
    $bD = bio_date($birth['date_text'] ?? '', $birth['year'] ?? null) ?? bio_date($bapt['date_text'] ?? '', $bapt['year'] ?? null);
    $parents = '';
    if ($F['parents']) {
        $ps = array_map(static fn($q) => $nm($q) . $jobOf($q), $F['parents']);
        $parents = trim($W['child'][$g] . ' ' . $W['of']) . ' ' . biol_join($lang, $ps);
    }
    if ($birth && (trim((string) $birth['date_text']) !== '' || $birth['year'] || $birth['place_name'])) {
        $P1[] = $lk($birth) . $withCite($say('birth', $birth, ['parents' => $parents]), $cite($srcOf($birth)));
    } elseif ($parents !== '') {
        $kind = isset($W['kindI']) ? $W['kindI'][$g] : $W['child'][$g];
        $art = $lang === 'de' ? ['der', 'die', 'das'][$g] : ($lang === 'nl' ? 'de' : '');
        $P1[] = trim($fx($W['is_child'], ['{kind}' => $kind, '{kindI}' => $kind, '{art}' => $art, '{parents}' => biol_join($lang, array_map(static fn($q) => $nm($q) . $jobOf($q), $F['parents']))]));
    }
    if ($bapt && (!$short || !$P1) && (trim((string) $bapt['date_text']) !== '' || $bapt['place_name'] || !$P1)) {
        $P1[] = $lk($bapt) . $withCite($say('bapt', $bapt, ['witnesses' => $o['witnesses'] ? $wit($bapt) : '', 'he' => $P1 ? $he : $full]), $cite($srcOf($bapt)));
    }
    if (!$P1) { $P1[] = $fx($warm ? $W['no_birth_warm'] : $W['no_birth']); }
    if ($long && $F['siblings'] > 0) { $P1[] = $fx($F['siblings'] === 1 ? $W['sib1'] : $W['sibn'], ['{n}' => (string) $F['siblings']]); }

    // ── 2. métiers (tels qu'ils sont écrits dans la fiche) ──
    if ($o['jobs']) {
        $jobs = []; $seen = [];
        foreach ($F['events'] as $ev) {
            $lab = mb_strtolower((string) $ev['type_label']);
            if (strtoupper((string) $ev['tag']) !== 'OCCU' && !preg_match('/^(profession|métier|metier)/u', $lab)) { continue; }
            $j = trim((string) ($ev['description'] ?: $ev['title'])); if ($j === '' || isset($seen[(int) $ev['id']])) { continue; }
            $seen[(int) $ev['id']] = true;
            $jobs[] = trim(bio_job($j) . ' ' . trim(biol_when($lang, $ev['date_text'], $ev['year']) . ' ' . biol_place($lang, $ev)));
        }
        $main = trim((string) ($p['occupation'] ?? ''));
        if (!$jobs && $main !== '') { $jobs[] = bio_job($main); }
        if ($jobs && (!$short || count($jobs) === 1)) { $P2[] = $fx($warm ? $W['jobs_warm'] : $W['jobs'], ['{jobs}' => biol_join($lang, array_values(array_unique($short ? [$jobs[0]] : $jobs)))]); }
    }

    // ── 3. unions et enfants ──
    $kidsAll = 0;
    foreach ($F['unions'] as $i => $u) {
        $sp = $u['spouse'];
        $marr = null; foreach ($u['events'] as $ev) { if (in_array(strtoupper((string) $ev['tag']), ['MARR', 'MRCI', 'MRRE'], true) || str_starts_with(mb_strtolower((string) $ev['type_label']), 'mariage')) { $marr = $ev; break; } }
        $spName = $sp ? $nm($sp) . ($long ? $jobOf($sp) : '') : '';
        $again = $i > 0 ? ($warm ? $W['later'] : $W['then']) : '';
        if ($marr && $spName !== '' && (trim((string) $marr['date_text']) !== '' || $marr['year'] || $marr['place_name'])) {
            $age = $long ? bio_age($bD, bio_date($marr['date_text'], $marr['year'])) : null;
            $s = $say('marr', $marr, ['spouse' => $spName, 'age' => $age && $age[1] ? (string) $age[0] : '', 'witnesses' => $o['witnesses'] && !$short ? $wit($marr) : '']);
            // « Ensuite, » devant la phrase (pas en allemand, néerlandais, polonais : l'ordre des mots changerait)
            $P3[] = $lk($marr) . $withCite((in_array($lang, ['de', 'nl', 'pl'], true) ? '' : $again) . $s, $cite($srcOf($marr)));
        } elseif ($spName !== '') {
            $P3[] = (in_array($lang, ['de', 'nl', 'pl'], true) ? '' : $again) . $fx($W['partner'], ['{spouse}' => $spName]);
        }
        $kids = $u['children']; $n = count($kids); $kidsAll += $n;
        if ($n && !$short) {
            $names = array_map(static fn($k) => trim((string) $k['first_name']) . ($k['birth_year'] ? ' (' . (int) $k['birth_year'] . ')' : ''), $kids);
            if ($n === 1) {
                $kg = ($kids[0]['gender'] ?? '') === 'male' ? 0 : (($kids[0]['gender'] ?? '') === 'female' ? 1 : 2);
                $kind = $warm && isset($W['kindN']) ? $W['kindN'][$kg] : $W['kid1'][$kg];
                $P3[] = $fx($warm ? $W['warm1'] : ($spName ? $W['they1'] : $W['has1']), ['{kind}' => $kind, '{kindN}' => $kind, '{name}' => $names[0]]);
            } else {
                $P3[] = $fx($warm ? $W['warmn'] : ($spName ? $W['theyn'] : $W['hasn']), ['{n}' => (string) $n, '{names}' => biol_join($lang, $names)]);
            }
        }
    }
    if ($short && $kidsAll) { $P3[] = $fx($kidsAll === 1 ? $W['known1'] : $W['knownn'], ['{n}' => (string) $kidsAll]); }

    // ── 4. domiciles, recensements, autres événements (et les types à toi qui ont une phrase) ──
    if (!$short) {
        $last = '';
        $homes = array_values(array_filter($F['events'], static fn($ev) => strtoupper((string) $ev['tag']) === 'RESI' || preg_match('/^(domicile|résidence|residence)/u', mb_strtolower((string) $ev['type_label']))));
        foreach (array_slice($homes, 0, $long ? 12 : 4) as $ev) {
            $where = biol_place($lang, $ev); if ($where === '' || $where === $last) { continue; }
            $P4[] = $lk($ev) . $withCite($say('resi', $ev), $cite($srcOf($ev)));
            $last = $where;
        }
        if ($o['census'] && $F['census']) {
            if ($long) {
                foreach ($F['census'] as $c) {
                    $s = $fx($W['census_y'], ['{y}' => (string) $c['year'], '{where}' => biol_place($lang, $c) ?: $W['in_town']]) . (trim((string) $c['address']) !== '' ? ' (' . trim((string) $c['address']) . ')' : '');
                    if ($o['jobs'] && trim((string) $c['occupation']) !== '') { $s .= strtr($W['census_job'], ['{job}' => bio_job((string) $c['occupation'])]); }
                    if ((int) $c['members'] > 1) { $s .= strtr($W['census_hh'], ['{n}' => (string) (int) $c['members']]); }
                    $P4[] = $s . '.';
                }
            } else {
                $P4[] = $fx($W['census'], ['{list}' => biol_join($lang, array_map(static fn($c) => (string) $c['year'] . (biol_place($lang, $c) ? ' ' . biol_place($lang, $c) : ''), array_slice($F['census'], 0, 3)))]);
            }
        }
    }
    $skip = ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM', 'OCCU', 'RESI', 'CENS'];
    foreach ($F['events'] as $ev) {
        $tag = strtoupper((string) $ev['tag']); $lab = mb_strtolower(trim((string) $ev['type_label']));
        if (in_array($tag, $skip, true) || preg_match('/^(profession|métier|metier|domicile|résidence|residence|recensement)/u', $lab)) { continue; }
        $tk = 'type:' . (int) ($ev['event_type_id'] ?? 0);
        if (!$long && !isset($own[$tk])) { continue; } // une phrase à toi : l'événement entre aussi dans le récit normal
        if ($short) { continue; }
        $v = $vars($ev); if ($v['date'] === '' && $v['place'] === '' && $v['description'] === '' && !isset($own[$tk])) { continue; }
        if ($v['type'] === '') { $v['type'] = $W['event']; }
        $P4[] = $lk($ev) . $withCite(biol_fill(biol_template($own, $lang, $tk, $warm), $v, $g), $cite($srcOf($ev)));
    }

    // ── 5. décès et sépulture ──
    $death = $find(['DEAT']); $buri = $find(['BURI', 'CREM']);
    if ($death && (trim((string) $death['date_text']) !== '' || $death['year'] || $death['place_name'])) {
        $age = bio_age($bD, bio_date($death['date_text'], $death['year']));
        $s = $say('death', $death, ['age' => $age && $age[1] ? (string) $age[0] : '']);
        if ($age && !$age[1] && !$short) { $s = rtrim($s, '.') . strtr($W['about_age'], ['{n}' => (string) $age[0]]) . '.'; }
        if ($long && trim((string) $death['cause']) !== '') { $s = rtrim($s, '.') . strtr($W['cause'], ['{c}' => mb_strtolower(trim((string) $death['cause']))]) . '.'; }
        $P5[] = $lk($death) . $withCite($s, $cite($srcOf($death)));
    } elseif (($p['living_status'] ?? '') === 'living' && $bD && !$short) {
        $age = bio_age($bD, [(int) date_ici('Y'), (int) date_ici('n'), (int) date_ici('j'), false]);
        if ($age) { $P5[] = $fx($age[1] ? $W['today'] : $W['today_about'], ['{n}' => (string) $age[0]]); }
    }
    if ($buri && !$short && ($buri['place_name'] || trim((string) $buri['date_text']) !== '')) {
        $P5[] = $lk($buri) . $withCite($say('buri', $buri, ['he' => $P5 ? $he : $first]), $cite($srcOf($buri)));
    }
    if ($o['sources'] !== 'none' && $F['sources']['person'] && !$short) { $c = $cite($F['sources']['person']); if ($c !== '') { $P5[] = $W['sources'] . $c . '.'; } }

    $paras = [];
    foreach ($short ? [array_merge($P1, $P2, $P3, $P5)] : [$P1, array_merge($P2, $P3), $P4, $P5] as $block) {
        $txt = trim(implode(' ', $block));
        if ($txt !== '') { $paras[] = preg_replace('/\s+([.,;])/u', '$1', preg_replace('/\s{2,}/u', ' ', $txt)); }
    }
    $text = implode("\n\n", $paras);
    if ($notes) { $text .= "\n\n" . $W['notes'] . " :\n" . implode("\n", array_map(static fn($n, $i) => '[' . ($i + 1) . '] ' . $n, $notes, array_keys($notes))); }
    return ['paragraphs' => $paras, 'notes' => $notes, 'text' => $text, 'options' => $o + ['lang' => $lang]];
}

/** GET bio_phrases : les sortes, la phrase de l'app, la tienne (lecture seule) */
function biol_get(PDO $pdo, array $q): array
{
    $lang = biol_lang($q['lang'] ?? 'fr');
    $own = biol_own($pdo, $lang);
    $D = biol_defaults($lang);
    $labels = ['birth' => '👶 Naissance', 'bapt' => '💧 Baptême', 'marr' => '💍 Mariage', 'resi' => '🏠 Domicile', 'death' => '✝ Décès', 'buri' => '⚰ Inhumation'];
    $keys = [];
    foreach (BIOL_KEYS as $k) { $keys[] = ['key' => $k, 'label' => function_exists('i18n_t') ? i18n_t($labels[$k], [], 'phrase-recit') : $labels[$k], 'default' => $D[$k], 'own' => $own[$k] ?? '', 'group' => 'main']; }
    $skipTags = ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM', 'OCCU', 'RESI', 'CENS', 'MARR'];
    foreach ($pdo->query("SELECT id, label, UPPER(COALESCE(gedcom_tag,'')) AS tag, COALESCE(is_custom,0) AS c FROM event_types WHERE scope='person' AND COALESCE(is_active,1)=1 ORDER BY is_custom DESC, label COLLATE NOCASE")->fetchAll(PDO::FETCH_ASSOC) as $t) {
        if (in_array((string) $t['tag'], $skipTags, true) && !function_exists('manq_kind_of')) { continue; }
        if (in_array((string) $t['tag'], $skipTags, true) && manq_kind_of((string) $t['label']) === '') { continue; }
        $k = 'type:' . (int) $t['id'];
        $keys[] = ['key' => $k, 'label' => (string) $t['label'], 'default' => $D['other'], 'own' => $own[$k] ?? '', 'group' => (int) $t['c'] ? 'mine' : 'other'];
    }
    $langs = []; foreach (BIOL_LANGS as $l) { $langs[] = ['code' => $l, 'name' => BIOL_LANG_NAMES[$l]]; }
    return ['lang' => $lang, 'langs' => $langs, 'keys' => $keys,
        'fields' => $lang === 'fr' ? ['{prénom}', '{nom}', '{date}', '{lieu}', '{âge}', '{parents}', '{conjoint}', '{témoins}', '{description}', '{type}', '{il}', '{e}']
            : ['{first}', '{name}', '{date}', '{place}', '{age}', '{parents}', '{spouse}', '{witnesses}', '{description}', '{type}', '{he}']];
}

/** POST bio_phrases_save : garde (ou efface) une phrase ; rend l'ancienne pour « ↶ Annuler » */
function biol_save(PDO $pdo, array $d): array
{
    $lang = biol_lang($d['lang'] ?? 'fr');
    $key = trim((string) ($d['key'] ?? ''));
    if (!in_array($key, BIOL_KEYS, true) && !preg_match('/^type:\d{1,9}$/', $key)) { throw new LcndaBadInput('Sorte de phrase inconnue.'); }
    $tpl = trim(str_replace(["\r", "\n", "\0"], ' ', is_scalar($d['template'] ?? '') ? (string) ($d['template'] ?? '') : ''));
    if (mb_strlen($tpl) > 600) { throw new LcndaBadInput('La phrase est trop longue (600 caractères au plus).'); }
    $pdo->exec("CREATE TABLE IF NOT EXISTS bio_phrases (lang TEXT NOT NULL, key TEXT NOT NULL, template TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(lang, key))");
    $s = $pdo->prepare('SELECT template FROM bio_phrases WHERE lang=? AND key=?'); $s->execute([$lang, $key]);
    $prev = (string) ($s->fetchColumn() ?: ''); $s->closeCursor();
    if ($tpl === '') { $pdo->prepare('DELETE FROM bio_phrases WHERE lang=? AND key=?')->execute([$lang, $key]); }
    else { $pdo->prepare('INSERT INTO bio_phrases(lang, key, template) VALUES(?,?,?) ON CONFLICT(lang, key) DO UPDATE SET template=excluded.template, updated_at=CURRENT_TIMESTAMP')->execute([$lang, $key, $tpl]); }
    return ['ok' => true, 'lang' => $lang, 'key' => $key, 'template' => $tpl, 'prev' => $prev];
}
