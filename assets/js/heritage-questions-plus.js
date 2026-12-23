/**
 * 🔎 « Poser une question en français », suite (serveur : lib/question_plus.php) :
 *  - les boutons de renvoi d'une réponse (« Ouvrir la fiche », « 🔍 Que manque-t-il ? », « 🌍 Où chercher ? », dossier ⚖️, 🗓 Ma semaine,
 *    ✅ Contrôle de la base) : ext.qpOpen(o), appelé par heritage-links.js ;
 *  - ⌘K : une question tapée dans la recherche rapide est reconnue dans le navigateur (sans serveur, mots entiers, sans accents),
 *    une ligne « 🔎 Poser la question : « … » » s'affiche tout de suite ; 400 ms après la dernière frappe, la réponse courte vient
 *    dans la ligne (« Petrus MAZAUD : 2 enfants ») avec « J'ai compris : … » en petit. Réglages → 🔎 Recherche : « Répondre aux
 *    questions dans la recherche rapide » (oui par défaut ; non = seulement la ligne « Poser la question »).
 * Chargé après app.js et heritage-links.js (window.LCNDA_APP, window.LCNDA_EXT).
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const KEY = 'genealogie-questions-rapides';

    /* ── réglage (une préférence de l'écran : rangée dans le navigateur) ── */
    const answersOn = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (_) { return true; } };
    const setAnswers = on => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (_) {} };

    /* ── la détection d'une question (⌘K) ── */
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’‘`´]/g, '\'');
    const FIRST = new Set(['qui', 'quel', 'quels', 'quelle', 'quelles', 'quand', 'ou', 'combien', 'comment', 'est-ce', 'pourquoi', 'mes', 'mon', 'ma', 'les', 'liste']);
    const KIN = new Set(['enfant', 'enfants', 'fils', 'fille', 'filles', 'frere', 'freres', 'soeur', 'soeurs', 'parents', 'pere', 'peres', 'mere', 'meres', 'cousin', 'cousins', 'cousine', 'cousines',
        'oncle', 'oncles', 'tante', 'tantes', 'neveu', 'neveux', 'niece', 'nieces', 'ancetres', 'aieux', 'descendants', 'descendance', 'epoux', 'epouse', 'femme', 'mari', 'conjoint', 'conjoints',
        'grands-parents', 'grand-pere', 'grand-mere', 'petits-enfants', 'petit-fils', 'petite-fille', 'arriere-grands-parents', 'heritiers', 'parrain', 'marraine', 'filleul', 'filleuls', 'gendre',
        'gendres', 'bru', 'brus', 'beaux-parents', 'belle-mere', 'beau-pere', 'beaux-freres', 'belles-soeurs', 'demi-freres', 'demi-soeurs', 'lien']);
    const EVENT = new Set(['ne', 'nee', 'nes', 'nees', 'mort', 'morte', 'morts', 'mortes', 'maries', 'mariee', 'mariees', 'decede', 'decedee', 'decedes', 'decedees', 'baptise', 'baptises', 'baptisee',
        'baptisees', 'inhumes', 'inhumees', 'enterres']);
    const AFTER_EVENT = /^(a|en|au|aux|dans|vers|avant|apres|entre|le|la|pendant|durant|depuis|\d{3,4})$/;
    /** vrai si le texte est une question en français (et pas un nom : « Combes », « Frère », « Lenfant » seuls ne comptent jamais) */
    function isQuestion(text) {
        const raw = String(text || '').trim();
        const t = fold(raw);
        const words = t.replace(/[?!.,;:«»"()]/g, ' ').split(/\s+/).filter(Boolean);
        if (words.length < 2) return false;
        if (/\?\s*$/.test(raw)) return true;
        if (FIRST.has(words[0].replace(/^(.*?)'.*$/, '$1'))) return true;
        for (let i = 0; i < words.length - 1; i++) {
            const w = words[i], next = words[i + 1];
            if (KIN.has(w) && (next === 'de' || next === 'du' || next === 'des' || /^d'/.test(next))) return true;
            if (EVENT.has(w) && AFTER_EVENT.test(next.replace(/^(a|l)'.*$/, '$1'))) return true;
        }
        if (/(^|\s)(le|la|les) plus(\s|$)/.test(t.replace(/'/g, ' ')) || /(^|\s)en moyenne(\s|$)/.test(t)) return true;
        return isForeignQuestion(words) || isMoreQuestion(words);
    }
    /* 🌐 la même question dans les autres langues (le serveur la lit : lib/question_i18n.php) — de petits lexiques :
     *  un mot de question en tête, ou un mot de parenté suivi de « of / de / von / di / van / do / da / z », ou « born in 1850 » */
    const Q_FIRST = new Set(['who', 'which', 'what', 'when', 'where', 'how', 'whose', 'list', 'show', // en
        'quien', 'quienes', 'cual', 'cuales', 'cuando', 'donde', 'cuantos', 'cuantas', 'que', // es
        'wer', 'welche', 'welcher', 'welches', 'wann', 'wo', 'wie', 'wieviele', 'zeige', // de
        'chi', 'quale', 'quali', 'quando', 'dove', 'quanti', 'quante', 'mostra', // it
        'quem', 'qual', 'quais', 'onde', 'quantos', 'quantas', // pt
        'kto', 'ktory', 'ktora', 'ktore', 'ktorzy', 'kiedy', 'gdzie', 'ile', 'jak', 'pokaz', // pl
        'wie', 'welke', 'wanneer', 'waar', 'hoeveel', 'toon']); // nl
    const Q_KIN = new Set(['children', 'child', 'sons', 'daughters', 'parents', 'father', 'mother', 'brothers', 'sisters', 'siblings', 'cousins', 'uncles', 'aunts', 'nephews', 'nieces', 'ancestors', 'descendants', 'grandchildren', 'grandparents', 'wife', 'husband', 'spouse', 'godchildren',
        'hijos', 'hijas', 'padres', 'padre', 'madre', 'hermanos', 'hermanas', 'primos', 'tios', 'sobrinos', 'antepasados', 'descendientes', 'nietos', 'abuelos', 'esposa', 'marido',
        'kinder', 'sohne', 'tochter', 'eltern', 'vater', 'mutter', 'bruder', 'schwestern', 'geschwister', 'vettern', 'onkel', 'tanten', 'vorfahren', 'nachkommen', 'enkel', 'enkelkinder', 'grosseltern', 'ehefrau', 'ehemann',
        'figli', 'figlie', 'genitori', 'fratelli', 'sorelle', 'cugini', 'zii', 'nipoti', 'antenati', 'discendenti', 'nonni', 'moglie', 'marito',
        'filhos', 'filhas', 'pais', 'pai', 'mae', 'irmaos', 'irmas', 'primos', 'tios', 'sobrinhos', 'antepassados', 'descendentes', 'netos', 'avos', 'esposa',
        'dzieci', 'synowie', 'corki', 'rodzice', 'ojciec', 'matka', 'bracia', 'siostry', 'rodzenstwo', 'kuzyni', 'przodkowie', 'potomkowie', 'wnuki', 'dziadkowie', 'zona', 'maz',
        'kinderen', 'zonen', 'dochters', 'ouders', 'moeder', 'broers', 'zussen', 'neven', 'nichten', 'ooms', 'tantes', 'voorouders', 'nakomelingen', 'kleinkinderen', 'grootouders', 'vrouw', 'man']);
    const Q_OF = new Set(['of', 'de', 'del', 'von', 'vom', 'des', 'der', 'di', 'della', 'dello', 'van', 'do', 'da', 'dos', 'das']);
    const Q_EVENT = /^(born|died|married|baptized|buried|nacidos?|nacidas?|muertos?|casados?|geboren|gestorben|verheiratet|getauft|nati|nate|morti|sposati|nascidos?|nascidas?|mortos?|casados?|urodzeni|urodzone|urodzony|zmarli|zmarly|polubieni|geboren|overleden|getrouwd|gedoopt)$/;
    const Q_AFTER = /^(in|on|at|before|after|between|during|en|antes|despues|entre|im|in|vor|nach|zwischen|a|nel|nei|prima|dopo|tra|fra|em|no|na|depois|w|we|przed|po|miedzy|op|voor|na|tussen|\d{3,4})$/;
    function isForeignQuestion(words) {
        const w = words.map(x => x.replace(/^(.*?)'s$/, '$1').replace(/ł/g, 'l'));
        if (Q_FIRST.has(w[0]) && w.length >= 3) return true;
        for (let i = 0; i < w.length - 1; i++) {
            if (Q_KIN.has(w[i]) && Q_OF.has(w[i + 1])) return true;
            if (Q_EVENT.test(w[i]) && Q_AFTER.test(w[i + 1])) return true;
        }
        return /^(the|los|las|die|gli|le|os|as|de) (most|mas|meisten|piu|mais|meeste)\b/.test(w.join(' ')) || /\b(on average|en promedio|im durchschnitt|in media|em media|srednio|gemiddeld)\b/.test(w.join(' '));
    }

    /* 🌐 et dans dix langues de plus (lib/question_langues/) : f = mots de question en tête, k = parenté, o = le « de » qui suit (vide : la langue
     * n'en a pas, la parenté compte dès trois mots, ou deux si l'app est dans cette langue), e = né, mort, marié…, a = ce qui suit */
    const Q_MORE = Object.entries({
        ro: {f: 'cine cand unde cati cate cum arata arata-mi spune spune-mi', // roumain
            k: 'copiii copii copilul fiii fiul fiicele fiica fetele fata parintii tatal tata mama fratii frati fratele surorile sora verii varul verisorii verisoarele verisoara unchii unchiul matusile matusa nepotii nepotul nepoatele nepoata stranepotii stramosii stramosul ascendentii descendentii urmasii bunicii bunicul bunica bunicile strabunicii strabunicul strabunica sotia sotul nevasta sotii socrii socrul soacra cumnatii cumnatul cumnata ginerele nasul nasa nasii finii finul fina mostenitorii',
            o: 'lui mei mele meu mea din mamei tatalui bunicii bunicului', e: 'nascut nascuta nascuti nascute decedat decedata decedati decedate casatorit casatorita casatoriti casatorite botezat botezata botezati botezate inmormantat inmormantata inmormantati inmormantate ingropat ingropata ingropati ingropate morti', a: 'in la inainte dupa intre din prin pe spre'},
        cs: {f: 'kdo kdy kde kolik komu kteri ktere ktera ktery kolika jaky jaka jake jak', // tchèque
            k: 'deti syn syna synove dcera dcery rodice otec matka bratr bratri sestra sestry sourozenci manzel manzelka manzele zena muz prarodice dedecek babicka praprarodice pradedecek prababicka vnuk vnuci vnucka vnucky vnoucata pravnoucata stryc strycove teta tety synovec synovci neter netere bratranec bratranci sestrenice tchan tchyne svagr svagrova zet snacha kmotr kmotra kmotri kmotrenci predkove predci potomci',
            o: '', e: 'narozen narozena narozeni narozene narozeny narodil narodila narodili narodily zemrel zemrela zemreli zemrely zemrele ozenil ozenili vdala vdaly sezdani oddani pokrteni pohrbeni', a: 'v ve na pred po od do mezi kolem okolo behem za roku dne'},
        sl: {f: 'kdo kdaj kje koliko komu koga kateri katera katere katero kaksen kaksna kako ali', // slovène
            k: 'otroci otrok otroka sin sinovi hci hcere starsi starsa oce mati mama brat bratje sestra sestre moz zena soproga zakonci dedek babica pradedek prababica vnuk vnuki vnukinja vnukinje pravnuki stric strici teta tete necak necaki necakinja necakinje bratranec bratranci sestricna sestricne tast tasca svak svakinja zet snaha boter botra botri krscenci predniki potomci',
            o: '', e: 'rojen rojena rojeni rojene rodil rodila rodili rodile umrl umrla umrli umrle porocen porocena poroceni porocene porocil porocila porocili porocile pokopani krsceni', a: 'v na iz pred po od do med okoli okrog leta letu dne'},
        hu: {f: 'ki kik kiket kinek kiknek kivel mikor hol hany hanyan mennyi melyik melyek mely milyen miert hogyan meddig honnan kihez mutasd sorold meselj', // hongrois
            k: 'gyermekei gyermeke gyerekei gyereke fiai lanyai szulei apja anyja testverei testvere feltestverei nagyszulei nagyapja nagyanyja dedszulei unokai unokaja dedunokai unokatestverei nagybatyja nagybatyjai nagynenje nagynenjei unokaoccsei unokahugai felesege ferje hazastarsa keresztapja keresztanyja keresztszulei keresztgyermekei aposa anyosa sogora sogornoje felmenoi leszarmazottai gyermekeim unokaim szuleim nagyszuleim dedszuleim testvereim unokatestvereim oseim felmenoim szuletettek elhunytak szuletesenek halalanak foglalkozasa hazassagkotesenek hazassaganak',
            o: '', e: 'szuletett szulettek szuletettek meghalt meghaltak elhunyt elhunytak hazasodott hazasodtak megkereszteltek eltemettek', a: 'a az mint nok ferfiak szemelyek'},
        uk: {f: 'хто кого кому ким коли де скільки якии яка яке які яких якому якіи чи чиі звідки покажи знаиди розкажи', // ukrainien
            k: 'діти дітеи дитина син сини синів дочка дочки донька доньки онук онуки онуків онука онучка онучки внуки правнуки правнук правнучка батьки батько мати мама дідусь дідусі бабуся бабусі дід баба прадід прадідусь прабабуся брат брати сестра сестри чоловік дружина дядько дядьки тітка тітки племінник племінники племінниця племінниці кузен кузени кузина предки предків нащадки нащадків свекор свекруха тесть теща зять невістка хрещении хрещена хрещеник хрещеники',
            o: '', e: 'народився народилася народилась народилися народились народжении народжена народжені помер померла померли померлі одружився одружилася одружилися одружені поховании похована поховані загинув загинули жив жила жили', a: 'у в до після між близько з від на під'},
        sr: {f: 'ko tko koji koja koje kojeg kojem kojoj kog koliko kolika kada kad gde gdje sta sto ciji cija cije kome koga ima imam pokazi nađi nadji nadi ispricaj pricaj reci ко тко који која које којег којем којој ког колико колика када кад где гдје шта што чији чија чије коме кога има имам покажи нађи испричај причај реци', // serbe
            k: 'deca djeca dete dijete sin sinovi cerka cerke kcerka kcerke kci kceri roditelji otac majka mama tata brat braca sestra sestre polubraca polusestre suprug supruga supruznik supruznici muz zena zene deda dede djed djedovi dedovi baba babe baka bake pradeda pradedovi pradjed prabaka prabake prababa prababe unuk unuci unuka unuke unucad praunuci praunuke praunucad stric stricevi ujak ujaci tetka tetke bratanac bratanci bratanica bratanice sestric sestrici sestricina sestricine necak necaci necakinja necakinje rođak rodjak rodak rođaci rodjaci rodaci rođake rodjake rodake svekar svekrva tast tasta zet zetovi snaja snaje snaha dever surak zaova svastika kum kuma kumovi kumce kumcad predak preci predaka potomak potomci naslednici деца дјеца дете дијете син синови ћерка ћерке кћерка кћерке кћи кћери родитељи отац мајка мама тата брат браћа сестра сестре полубраћа полусестре супруг супруга супружник супружници муж жена жене деда деде дјед дједови дедови баба бабе бака баке прадеда прадедови прадјед прабака прабаке прабаба прабабе унук унуци унука унуке унучад праунуци праунуке праунучад стриц стричеви ујак ујаци тетка тетке братанац братанци братаница братанице сестрић сестрићи сестричина сестричине нећак нећаци нећакиња нећакиње рођак рођаци рођаке свекар свекрва таст ташта зет зетови снаја снаје снаха девер шурак заова свастика кум кума кумови кумче кумчад предак преци предака потомак потомци наследници',
            o: '', e: 'rođen rodjen roden rođena rodjena rodena rođeni rodjeni rodeni rođene rodjene rodene rodio rodila rodili umro umrla umrli umrle preminuo preminula preminuli vencan vencana vencani vencane vjencani vencali ozenjen ozenjeni udata udate krsten krstena krsteni krstene sahranjen sahranjena sahranjeni sahranjene poginuo poginula poginuli рођен рођена рођени рођене родио родила родили умро умрла умрли умрле преминуо преминула преминули венчан венчана венчани венчане вјенчани венчали ожењен ожењени удата удате крштен крштена крштени крштене сахрањен сахрањена сахрањени сахрањене погинуо погинула погинули', a: 'u na pre prije posle poslije nakon između izmedju izmedu od do oko tokom kod у на пре прије после послије након између од до око током код'},
        sv: {f: 'vem vilka vilken vilket vad hur nar varfor beratta', // suédois
            k: 'barn soner dotter dottrar foraldrar far mor bror broder syster systrar syskon halvsyskon kusin kusiner farbror morbror faster moster mostrar fastrar syskonbarn anfader forfader anor attlingar efterkommande barnbarn barnbarnsbarn farfar morfar farmor mormor farforaldrar morforaldrar make maka hustru fru gudfar gudmor gudbarn',
            o: 'till av', e: 'fodd fodda foddes dod doda gift gifta gifte dopt dopta doptes begravd begravda begravdes', a: 'i pa fore efter mellan omkring runt under den'},
        nb: {f: 'hvem hva hvilke hvilken hvilket hvor nar hvordan hvorfor fortell', // norvégien
            k: 'barn barna sonner sonnene datter dotre dotrene foreldre foreldrene far faren mor moren mora bror brodre brodrene soster sostre sostrene sosken sosknene halvsosken fetter fettere kusine kusiner soskenbarn soskenbarna onkel onkler onklene tante tanter tantene nevoer nieser aner anene forfedre forfedrene etterkommere etterkommerne barnebarn barnebarna oldebarn besteforeldre besteforeldrene farfar morfar farmor mormor bestefar bestemor oldeforeldre ektefelle ektefellen kone kona mann mannen svigerforeldre gudfar gudfaren gudmor gudbarn arvinger arvingene',
            o: 'til av mine min mi', e: 'fodt dod dode dopt begravd gravlagt', a: 'i pa for etter mellom rundt omkring under den'},
        da: {f: 'hvem hvad hvilke hvilken hvilket hvor hvornar hvordan hvorfor fortael', // danois
            k: 'born sonner datter dotre foraeldre far mor bror brodre soster sostre soskende halvsoskende faetter faetre kusine kusiner soskendeborn onkel onkler tante tanter farbror morbror faster fastre moster mostre nevoer niecer aner forfaedre efterkommere borneborn oldeborn bedsteforaeldre farfar morfar farmor mormor oldeforaeldre aegtefaelle kone mand hustru svigerforaeldre gudfar gudmor gudborn arvinger',
            o: 'af til', e: 'fodt fodte dod dode gifte dobt begravet', a: 'i pa for efter mellem omkring under den'},
        fi: {f: 'kuka ketka kenen kenella kenelta kenelle keta mitka minka mita missa mista mihin milloin koska montako kuinka miksi miten nayta luettele kerro', // finnois
            k: 'lapset lapsi pojat poika tyttaret vanhemmat aiti sisarukset veljet sisaret siskot puolisisarukset isovanhemmat isoisa isoaiti isoisovanhemmat lapsenlapset lapsenlapsi lapsenlapsenlapset serkut serkku pikkuserkut enot tadit puoliso puolisot aviomies vaimo appivanhemmat anoppi kummit kummiseta kummitati kummilapset perilliset esivanhemmat esi-isat jalkelaiset lapseni lapsenlapseni vanhempani isani aitini isovanhempani isoisani isoaitini isoisovanhempani sisarukseni serkkuni puolisoni esivanhempani esi-isani jalkelaiseni syntyneet kuolleet avioituneet syntymapaikka kuolinpaikka syntymaaika kuolinaika syntymapaiva kuolinpaiva ammatti',
            o: '', e: 'syntynyt syntyneet syntyi syntyivat kuollut kuolleet kuoli kuolivat avioitunut avioituneet avioitui avioituivat vihitty vihityt kastettu kastetut haudattu haudatut', a: 'ennen vuonna vuoden vuosien vuosina vuodesta noin samana alle yli naiset miehet henkilot'}
    }).map(([code, L]) => [code, Object.fromEntries(Object.entries(L).map(([k, s]) => [k, new Set(s.split(' ').filter(Boolean))]))]);
    /** ces mots sont aussi des noms ou des prénoms : comptés seulement si l'app est dans la langue du mot (« Ali Ben Durand », « Mati Kone ») */
    const Q_NAMES = new Set('ali baba brat bratri cand cine dede ima kada ki kone kuka kum kuma majka mann mannen mati mely minka mista mor mora sin sora sta tata teta tete zena zene'.split(' '));
    function isMoreQuestion(words) {
        const w = words.map(x => x.replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/æ/g, 'ae')), ui = String(window.LCNDA_I18N?.lang || 'fr').slice(0, 2);
        return Q_MORE.some(([code, L]) => {
            const own = ui === code, sure = x => own || !Q_NAMES.has(x);
            if (w.length >= 3 && L.f.has(w[0]) && (sure(w[0]) || /^(a|s-a|au|on|je|su|se|este|erau)$/.test(w[1]) || w.slice(1).some(x => L.e.has(x) || (L.k.has(x) && sure(x))))) return true;
            return w.some((x, i) => (L.k.has(x) && sure(x) && (L.o.size ? L.o.has(w[i + 1]) : w.length >= (own ? 2 : 3)))
                || (L.e.has(x) && i < w.length - 1 && (L.a.has(w[i + 1]) || /^\d{3,4}$/.test(w[i + 1]))));
        });
    }

    /* ── la réponse courte d'une question (pour la ligne ⌘K) ; le texte est échappé par la liste de app.js ── */
    function shortAnswer(r) {
        if (!r) return null;
        const facts = r.facts || [];
        if ((r.homonyms || []).length > 1 && !r.count && facts.length && /laquelle/i.test(r.answer || '')) {
            return {label: `🔎 ${i18n('Plusieurs “{w}” : choisir…', {w: String(facts[0][1] || '')})}`, ask: true};
        }
        let label = String(r.answer || '').split(/(?<=[.!?])\s+/)[0].replace(/[.]\s*$/, '').trim();
        if (!label) label = window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(Number(r.count) || 0, 'fiche trouvée', 'fiches trouvées') : `${Number(r.count) || 0} ${Number(r.count) > 1 ? 'fiches trouvées' : 'fiche trouvée'}`;
        if (label.length > 110) label = label.slice(0, 107).trimEnd() + '…';
        const u = (r.understood || []).filter(x => typeof x === 'string').join(' · ');
        return {label: `🔎 ${label}`, hint: u ? i18n('J’ai compris : {x}', {x: u.length > 120 ? u.slice(0, 117) + '…' : u}) : i18n('Question en français')};
    }
    function openQuestion(q) {
        const st = A().state;
        st.hQuestion = q; st.researchKind = 'question';
        if (st.module === 'recherche' && ext.question) { st.workspaceToken = (st.workspaceToken || 0) + 1; A().setModule('recherche'); return; }
        A().setModule('recherche');
    }
    let lastQ = '';
    // la vitesse : ask_question lit toute la base (≈ 60 à 160 ms pour 5 000 personnes, 230 à 510 ms pour 20 000, 1 à 2,2 s pour 100 000) ;
    // au-delà de 12 000 personnes, ou après deux réponses de plus de 300 ms, pas d'appel pendant la frappe : seulement « Poser la question »
    const BIG = 12000, SLOW_MS = 300;
    let slowCount = 0;
    const tooBig = () => Number(A()?.state?.bootstrap?.stats?.personnes || 0) > BIG || slowCount >= 2;
    const wait = ms => new Promise(res => setTimeout(res, ms));
    // app.js attend 150 ms avant d'appeler les fournisseurs : 250 ms de plus font les 400 ms sans frappe
    const PAUSE = 250;
    function provider(q) {
        const text = String(q || '').trim();
        lastQ = text;
        if (!isQuestion(text)) return [];
        const item = {label: `🔎 ${i18n('Poser la question : « {q} »', {q: text.length > 90 ? text.slice(0, 87) + '…' : text})}`, hint: i18n('Question en français'), question: true, go: () => openQuestion(text)};
        if (answersOn() && !tooBig()) {
            item.live = (async () => {
                await wait(PAUSE);
                if (lastQ !== text) return null; // une autre frappe entre-temps
                let r; const t0 = Date.now();
                try { r = await A().api('ask_question', {q: text}); } catch (_) { return null; } // pas comprise : la ligne reste « Poser la question »
                slowCount = Date.now() - t0 > SLOW_MS ? slowCount + 1 : 0;
                if (lastQ !== text) return null;
                return shortAnswer(r);
            })();
        }
        return [item];
    }
    ext.quickSearchProviders = ext.quickSearchProviders || [];
    if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);

    /* ── les boutons de renvoi d'une réponse ── */
    function qpOpen(o) {
        if (!o || typeof o !== 'object') return;
        const app = A(), st = app.state, id = Number(o.id) || 0;
        switch (o.kind) {
            case 'person': if (id) { st.currentPersonId = id; app.setModule('personnes'); } return;
            case 'gaps': st.researchKind = 'gaps'; app.setModule('recherche'); return;
            case 'ou_chercher': if (ext.ouChercher?.openPerson) ext.ouChercher.openPerson(id); else { st.researchKind = 'ou_chercher'; app.setModule('recherche'); } return;
            case 'succ_case': ext.successoral?.openCase?.(id); return;
            case 'succ_list': ext.successoral?.openCase?.(0); return;
            case 'succ_new': if (ext.successoral?.openFor) ext.successoral.openFor(id); return;
            case 'semaine': if (ext.semaine?.openBig) ext.semaine.openBig(); else { st.dashboardPage = st.dashboardPage || ''; app.setModule('accueil'); } return;
            case 'controle': if (ext.openControle) ext.openControle({}); else { st.maintenanceTab = 'controle'; app.setModule('maintenance'); } return;
            default:
        }
    }
    ext.qpOpen = qpOpen;
    /** les boutons sous une réponse (le texte de chaque bouton vient du serveur : échappé ici) */
    ext.qpOpenHtml = (list, esc) => {
        const kiosk = document.body.classList.contains('is-kiosk');
        const ok = (list || []).filter(o => o && typeof o === 'object' && !(kiosk && String(o.kind || '').startsWith('succ')));
        return ok.length ? `<p class="h-question-open">${ok.map((o, i) => `<button type="button" class="button small secondary" data-h-question-open="${i}">${esc(o.label || '')}</button>`).join(' ')}</p>` : '';
    };

    /* ── Réglages → 🔎 Recherche : la case « Répondre aux questions dans la recherche rapide » ── */
    const baseSettings = ext.maintenance?.recherche_fr;
    if (baseSettings && !baseSettings.qpWrapped) {
        const wrapped = async token => {
            await baseSettings(token);
            const page = document.querySelector('#workspace .rfr-page');
            if (!page || page.querySelector('[data-qp-quick]')) return;
            const kiosk = document.body.classList.contains('is-kiosk');
            const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
            const box = document.createElement('section');
            box.className = 'maintenance-panel';
            box.innerHTML = `<h3>${esc(i18n('Questions dans la recherche rapide (⌘K)'))}</h3>
                <label class="ui-toggle"><input type="checkbox" data-qp-quick ${answersOn() ? 'checked' : ''} ${kiosk ? 'disabled' : ''}><i></i><span>${esc(i18n('Répondre aux questions dans la recherche rapide'))}<small class="muted"> — ${esc(i18n('« les enfants de Pierre Mazaud » : la réponse courte s’affiche dans la liste ; sinon seulement « Poser la question »'))}</small></span></label>`;
            const panels = page.querySelectorAll('.maintenance-panel');
            (panels[0] || page).insertAdjacentElement(panels[0] ? 'afterend' : 'beforeend', box);
            box.querySelector('[data-qp-quick]').addEventListener('change', e => { setAnswers(e.target.checked); A().toast?.(i18n('Réglage enregistré.'), 'success'); });
        };
        wrapped.qpWrapped = true;
        ext.maintenance.recherche_fr = wrapped;
    }

    ext.questionsPlus = {isQuestion, shortAnswer, provider, answersOn, setAnswers, openQuestion, tooBig, BIG, forgetSlow: () => { slowCount = 0; }}; // pour les tests
})();
