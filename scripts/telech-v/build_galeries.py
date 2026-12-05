# LCNDA — 🖼 Les galeries d'images de l'Enquête photo (lot V) : un pack par famille, installé à la demande (📦 grands packs).
#
#   python3 -I scripts/telech-v/build_galeries.py [--grand] <dossier de sortie> [famille …]      (sans famille : toutes ; --grand : TV_TAILLE)
#
# Chaque famille est une petite configuration (FAMILIES, plus bas) : une ou plusieurs requêtes Wikidata (SPARQL) qui rendent
#   ?x (l'élément), ?img (le fichier Commons), et quand on les connaît ?from ?to (années : pas avant / pas après), ?place, ?cc (code pays).
# Puis, pour chaque fichier, l'API de Wikimedia Commons (imageinfo + extmetadata) donne SA licence : seuls restent
#   domaine public, CC0, CC BY et CC BY-SA (avec l'auteur et la page du fichier, pour l'attribution ↗). Le reste est laissé de côté.
# Les images sont réduites : un petit SVG d'origine (≤ 12 Ko) est gardé tel quel, sinon la vignette de Commons (120 px, une taille
# standard de Commons). Une image utilisée par plusieurs lignes n'est gardée qu'une fois (« imgs »).
# Sortie : <dossier>/tv-<famille>.json.gz = {"built", "licence", "source", "url", "family", "cols", "rows", "imgs", "cats", "skipped"}
#   rows : [q, nom, catégorie, pas avant, pas après, lieu, code pays, fichier, description, iso, périodes]
#     (les deux dernières colonnes sont nouvelles et facultatives — un ancien pack s'arrête à « description » et reste lisible :
#      iso = le code ISO 3166 du propriétaire quand c'est un pays (P297), sinon « » ; périodes = une [début, fin, rang] par
#      déclaration « drapeau » (P41) datée, rang « p » préféré, « n » normal, « d » déprécié — sinon [])
#   imgs : {fichier: [data:…, licence, auteur, adresse de la licence]}
# Requêtes polies (scripts/telech-l/wm.py) : une à la fois, une pause entre deux appels au même site, Retry-After respecté,
# un nom d'outil descriptif (User-Agent), réponses gardées dans le cache (TL_RAW). Seulement les API officielles : rien n'est « aspiré ».
#
# Le journal (sortie non tamponnée) : chaque requête (début, fin, durée, statut, nombre de réponses), chaque nouvel essai, les paquets
#   de l'API de Commons, l'avancée des images (toutes les 100 ou chaque minute : faites, ratées, débit, reste estimé), et le bilan.
# Le temps (variables d'environnement) :
#   TV_BUDGET_MIN  minutes en tout depuis le lancement (0 = sans limite) ; passé ce temps, plus aucun appel réseau : le pack est écrit
#                  avec ce qui est déjà là (« partial »: true) — le cache (TL_RAW) garde tout, la fois suivante reprend où on s'est arrêté ;
#   TV_TAILLE      « » ou « petit » (les vignettes de 120 px, comme toujours) ; « grand » (ou l'option --grand) : les grandes images
#                  (vignettes de 330 px, une taille standard de Commons ; ≈ 4 à 5 fois plus lourd) → <dossier>/tv-<famille>-grand.json.gz,
#                  même contenu et mêmes licences ; scripts/grands-packs.js v le range dans la ligne du pack (« variants »: {"grand": …}) ;
#   TV_IMAGES      « » (télécharger), « skip » (ne rien télécharger : seulement les images déjà dans le cache), « mock » (essai local :
#                  une image grise à la place de chaque vignette — un pack « mock » ne doit jamais être publié).
#   TV_FIXTURE     un fichier JSON d'essai (tests/test-plaques.js) : aucun appel réseau, les réponses viennent de ce fichier
#                  ({"codes": [...], "files": {"Category:…": ["File:…"]}, "info": {"fichier": {lic, author, licurl, page, mime, size, url, thumb}}}) ;
#                  force TV_IMAGES=mock : un tel pack porte « mock » et ne doit jamais être publié.
# 🚘 plates : des photos de plaques d'immatriculation, par les catégories de Commons « License plates of <pays> » (et leurs sous-catégories
#   directes) — la licence de CHAQUE fichier est lue (imageinfo), comme pour les autres familles ; et, en plus des lignes, « codes » : les codes de
#   plaque des pays et des subdivisions (Wikidata P395, CC0), [code, nom, pays, pas avant, pas après, QID, sorte] (sorte : « pays » pour l'ovale
#   international d'un pays, sinon « lieu ») — lus par « 🚘 Lire une plaque » (assets/js/heritage-enquete-photo-plaques.js).
# Chaque famille est écrite dès qu'elle est finie (tv-<famille>.json.gz) ; le workflow lance une famille par tâche.
import base64, gzip, json, os, re, sys, time, urllib.parse

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'telech-l'))
import wm  # noqa: E402

try:
    sys.stdout.reconfigure(line_buffering=True)
except Exception:  # noqa
    pass
wm.LOG = True
wm.QUIET.update({'upload.wikimedia.org', 'thumb.wikimedia.org'})   # les images : seulement les échecs au journal (et l'avancée)
wm.GAP.setdefault('commons.wikimedia.org', 1.5)
wm.GAP.setdefault('upload.wikimedia.org', 1.0)
wm.GAP.setdefault('thumb.wikimedia.org', 1.0)
os.environ.setdefault('TL_WDQS_GAP', '20')
wm.GAP['query.wikidata.org'] = float(os.environ.get('TL_WDQS_GAP') or 20)

LIC_WD = 'https://www.wikidata.org/wiki/Wikidata:Copyright'
COMMONS_API = 'https://commons.wikimedia.org/w/api.php'
TAILLE = 'grand' if (os.environ.get('TV_TAILLE') or '').strip().lower() in ('grand', 'grandes', 'large') or '--grand' in sys.argv else 'petit'
GRAND = TAILLE == 'grand'
# petites images : un SVG d'origine ≤ 12 Ko, un PNG/JPEG d'origine ≤ 24 Ko pris tels quels, sinon la vignette de 120 px (≤ 80 Ko) ;
# grandes images : les mêmes règles à l'échelle (≤ 48 Ko, ≤ 96 Ko, vignette de 330 px ≤ 240 Ko ; une vignette plus lourde : celle de 120 px)
SVG_MAX = (48 if GRAND else 12) * 1024
RASTER_MAX = (96 if GRAND else 24) * 1024   # un petit PNG/JPEG d'origine est pris tel quel (déjà en cache chez Commons : pas de vignette à fabriquer)
THUMB = 330 if GRAND else 120   # deux tailles standard des vignettes de Commons (déjà fabriquées chez Commons, rien de calculé pour nous)
THUMB_MAX = (240 if GRAND else 80) * 1024
SUFFIX = '-grand' if GRAND else ''
T0 = time.time()
BUDGET = float(os.environ.get('TV_BUDGET_MIN') or 0) * 60
FIXTURE = (os.environ.get('TV_FIXTURE') or '').strip()
FIX = json.load(open(FIXTURE, encoding='utf-8')) if FIXTURE else None   # essai hors ligne (tests) : rien n'est demandé à Internet
IMAGES = 'mock' if FIX is not None else (os.environ.get('TV_IMAGES') or '').strip().lower()
MOCK = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg=='
IMG_STOP = 60            # échecs d'affilée sur les images : le site refuse (429…) — on arrête les images de cette famille


def log(msg):
    wm.log(f'{(time.time() - T0) / 60:6.1f} min  {msg}')


def over_budget():
    return bool(wm.DEADLINE) and time.time() >= wm.DEADLINE
# licences gardées (LicenseShortName de Commons) : domaine public, CC0, CC BY, CC BY-SA — pas de NC, pas de ND, pas de « fair use »
LIC_OK = re.compile(r'^(public domain|pd(\b|-)|cc0|cc[ -]by([ -]sa)?[ -]\d(\.\d)?([ -][a-z]{2,8})?$|cc[ -]by([ -]sa)?$)', re.I)
LIC_NO = re.compile(r'\b(nc|nd|non-?commercial|no ?derivs?|fair ?use|non-free)\b', re.I)

LABELS = 'SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en,de,es,it". }'
# les modèles de véhicules : beaucoup ne sont nommés que dans la langue de leur pays (tracteurs Zetor, autobus Ikarus…) ou en « mul »
LABELS_WIDE = 'SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en,de,es,it,nl,pt,pl,cs,sk,hu,sv,da,fi,ru,ja,mul". }'


def q_simple(where, limit=3000, date_from='wdt:P571|wdt:P5204|wdt:P606|wdt:P729', date_to='wdt:P576|wdt:P2669|wdt:P730', place='wdt:P17', cc='wdt:P17/wdt:P297'):
    """une requête « ordinaire » : l'élément, son image, ses dates (création / première fabrication ; fin), son pays"""
    return f'''SELECT ?x ?xLabel ?xDescription ?img ?from ?to ?place ?placeLabel ?cc WHERE {{
  {where}
  OPTIONAL {{ ?x {date_from} ?from }} OPTIONAL {{ ?x {date_to} ?to }}
  OPTIONAL {{ ?x {place} ?place }} OPTIONAL {{ ?x {cc} ?cc }}
  {LABELS} }} LIMIT {limit}'''


def q_classes(classes, img='wdt:P18', depth='wdt:P279*', limit=2500, in_order=True, **kw):
    """les sortes de choses (sous-classes) : le lavoir, le képi, la lampe à pétrole…"""
    # l'arbre des sous-classes d'abord, puis l'image, dans l'ordre écrit (hint:optimizer "None") — sinon le service part de « tout ce
    #   qui a une image » (des millions) et dépasse ses 60 s (504) : lampes, casques, attelages, clochers, outils agricoles… (≈ 5 s ainsi)
    vals = ' '.join('wd:' + c for c in classes)
    link = '{ ?x wdt:P279+ ?root } UNION { ?x wdt:P31 ?root }' if depth == 'union' else f'?x {depth} ?root .'
    hint = 'hint:Query hint:optimizer "None" . ' if in_order else ''   # (les outils, deux niveaux seulement : plus rapide sans)
    return q_simple(f'{hint}VALUES ?root {{ {vals} }} {link} ?x {img} ?img .', limit, **kw)


class TwoStep:
    """une requête lourde en deux temps : d'abord le cœur (élément, image, dates — sans noms ni pays : rapide), puis, par paquets de
    ENRICH_CHUNK éléments (VALUES), les noms, descriptions et codes pays (le service des noms sur des milliers d'éléments et les
    chemins vers le pays faisaient passer la requête entière près des 60 s du service)"""
    def __init__(self, core, enrich, ccmap=None, drop_iso=False, chunk=0, keep=None, pre=None, plus=None):
        self.core, self.enrich = core, enrich   # enrich : avec « {values} » (les wd:Q… du paquet) ; ou une liste : les noms, puis des compléments
        #   (un complément ('multi', requête) : TOUTES ses réponses sont gardées pour l'élément, dans « _multi » — matériaux, régions, points)
        self.plus = plus          # plus(réponses « multi », réponse) → {…} : la colonne « plus » de la ligne (maisons : sorte, zones, matériaux, points)
        self.keep = keep          # keep(réponse) → garder ? (le tri fait ici plutôt que dans le cœur : FILTER sur des dates = 504)
        self.pre = pre            # pre(réponse du cœur) → garder ? (avant les noms : moins de paquets à demander)
        self.chunk = chunk or ENRICH_CHUNK      # éléments par paquet
        self.ccmap = ccmap        # {QID du pays : code} : le cœur rend ?c (le pays), le code pays en est tiré (?cc)
        self.drop_iso = drop_iso  # les éléments qui ont un code ISO (?iso, P297 : les pays eux-mêmes) sont laissés de côté


ENRICH_CHUNK = 400


def q_enrich(cc='wdt:P17/wdt:P297', iso=True):
    return ('SELECT ?x ?xLabel ?xDescription ?cc' + (' ?iso' if iso else '') + ' WHERE { VALUES ?x { {values} } OPTIONAL { ?x ' + cc + ' ?cc } '
            + ('OPTIONAL { ?x wdt:P297 ?iso } ' if iso else '') + LABELS + ' }')


def q_inst_tree(classes, limit=2000, place='wdt:P17|wdt:P495', cc='wdt:P17/wdt:P297', date_from='wdt:P571|wdt:P580', date_to='wdt:P576|wdt:P582'):
    """les choses elles-mêmes (instances d'une sorte ou d'une sous-sorte : « coiffe de Plougastel », un shako de musée, une batteuse),
    en deux temps (TwoStep) : l'arbre des sortes puis les instances avec une image (quelques secondes), puis les noms, le lieu, le pays et
    les dates par paquets — en une seule requête (chemin « P31/P279* » avec les noms et les dates), le service dépassait 60 s (504)"""
    vals = ' '.join('wd:' + c for c in classes)
    core = f'SELECT ?x ?img WHERE {{ hint:Query hint:optimizer "None" . VALUES ?root {{ {vals} }} ?k wdt:P279* ?root . ?x wdt:P31 ?k ; wdt:P18 ?img . }} LIMIT {limit}'
    enrich = ('SELECT ?x ?xLabel ?xDescription ?place ?placeLabel ?cc ?from ?to WHERE { VALUES ?x { {values} } OPTIONAL { ?x ' + place + ' ?place } '
              'OPTIONAL { ?x ' + cc + ' ?cc } OPTIONAL { ?x ' + date_from + ' ?from } OPTIONAL { ?x ' + date_to + ' ?to } ' + LABELS + ' }')
    return TwoStep(core, enrich, chunk=200)


def q_instances(classes, extra='', img='wdt:P18', limit=3000, **kw):
    vals = ' '.join('wd:' + c for c in classes)
    return q_simple(f'VALUES ?k {{ {vals} }} ?x wdt:P31 ?k ; {img} ?img . {extra}', limit, **kw)


# les drapeaux d'autrefois : la déclaration « drapeau » (P41) d'un pays, d'une région, d'une ville… avec ses dates (qualificatifs)
#   + ?iso (le code ISO du propriétaire quand c'est un pays, P297) et ?rank (le rang de la déclaration) : l'app regroupe les versions
#   d'un même propriétaire (?x) et les relie à son index livré (assets/vendor/flag-icons/versions.json) par le nom du fichier Commons.
#   En deux requêtes (≈ 40 s en une seule, trop près de la limite de 60 s du service) : les déclarations qui ont une date de début,
#   puis celles qui n'ont qu'une date de fin.
#   En deux temps (TwoStep) : en une seule requête avec les noms et les pays, ≈ 40–50 s, trop près de la limite de 60 s du service.
Q_FLAGS_DATED = TwoStep('''SELECT ?x ?img ?from ?to ?rank WHERE {
  ?x p:P41 ?st . ?st ps:P41 ?img ; wikibase:rank ?rank . { ?st pq:P580 ?from } UNION { ?st pq:P582 ?to }
  OPTIONAL { ?st pq:P580 ?from } OPTIONAL { ?st pq:P582 ?to } } LIMIT 8000''', q_enrich())
# les images de toutes les versions des drapeaux des pays d'aujourd'hui (assets/vendor/flag-icons/versions.json, même les versions
#   sans date) : l'app les montre dans « 🕘 Toutes les versions » quand le pack contient le même nom de fichier (« imgs », sans ligne)
VERSIONS_JSON = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'assets', 'vendor', 'flag-icons', 'versions.json')
# les États disparus : leur drapeau et leurs dates (fondation, dissolution)
Q_FLAGS_STATES = q_simple('?x wdt:P31 wd:Q3024240 ; wdt:P41 ?img .', 4000, date_from='wdt:P571', date_to='wdt:P576', place='wdt:P30', cc='wdt:P17/wdt:P297')
# les drapeaux décrits comme des objets (« drapeau de la Savoie », « drapeau blanc »…)
Q_FLAGS_ITEMS = q_simple('?x wdt:P31 wd:Q14660 ; wdt:P18 ?img .', 8000, date_from='wdt:P571|wdt:P580', date_to='wdt:P576|wdt:P582', place='wdt:P1001', cc='wdt:P1001/wdt:P17/wdt:P297')
# régions, provinces, départements (premier et deuxième niveau d'un pays ; régions et départements de France)
Q_FLAGS_REGIONS = q_simple('VALUES ?k { wd:Q10864048 wd:Q13220204 wd:Q36784 wd:Q6465 } ?x wdt:P31 ?k ; wdt:P41 ?img .', 8000, date_from='wdt:P571', date_to='wdt:P576')
# villes (les plus connues : au moins 8 pages Wikipédia) et communes de France
Q_FLAGS_CITIES = q_simple('VALUES ?k { wd:Q515 wd:Q1093829 wd:Q1549591 wd:Q484170 wd:Q262166 wd:Q747074 wd:Q2074737 wd:Q2039348 wd:Q493522 wd:Q70208 wd:Q667509 wd:Q3957 } '
                          '?x wdt:P31 ?k ; wdt:P41 ?img ; wikibase:sitelinks ?sl . FILTER(?sl >= 8 || ?k = wd:Q484170)', 6000, date_from='wdt:P571', date_to='wdt:P576')

# TOUS les drapeaux connus de Wikidata (États, provinces, comtés, villes, villages : Pocatello comme Chicago, une commune tchèque
#   comme Madrid), pays par pays : un pack par partie du monde (flags_<partie>, installé à part — l'app les réunit dans 🚩 Drapeaux).
#   Mesuré en novembre 2026 (éléments avec P41, hors pays eux-mêmes) : ≈ 59 000 en tout — Europe ≈ 41 000 (Russie 6 400, Tchéquie
#   5 800, Espagne 4 900, Ukraine 3 200, Slovaquie 2 700, Allemagne 2 300, Italie 2 000, Pologne 2 000, Suisse 1 900, Hongrie 1 600,
#   Pays-Bas 1 600…), Amériques ≈ 10 600 (Brésil 4 200, États-Unis 1 800, Colombie 1 200…), Asie ≈ 6 200 (Japon 2 600, Philippines
#   1 300…), Afrique ≈ 1 000, Océanie ≈ 300. ≈ 5,6 Ko par image dans le pack (tv-flags : 49 Mo pour 8 831 images) : l'Europe est
#   coupée en cinq, aucun pack au-delà de ≈ 70 Mo, chacun fini — ou presque — en une fabrication de 300 min (≈ 1 image par seconde ;
#   sinon le pack partiel est publié et la fabrication suivante reprend du cache). Éléments / fichiers distincts (novembre 2026) :
#   europe_west 9 300 / 8 400 (≈ 47 Mo), europe_north 6 000 / 5 700 (≈ 32 Mo), europe_central 12 200 / 12 100 (≈ 67 Mo),
#   europe_south 3 200 / 2 800 (≈ 16 Mo), europe_east 10 100 / 8 900 (≈ 50 Mo), americas 10 500 / 9 600 (≈ 54 Mo),
#   asia 6 100 / 5 400 (≈ 31 Mo), africa 1 000 / 620 (≈ 3,5 Mo), oceania 310 / 220 (≈ 1,2 Mo).
#   Les pays : code ISO 3166 (la colonne « pays » des lignes, toujours celui du pays demandé) et élément Wikidata (QID) ; les pays
#   d'Europe et du monde suivent les continents de assets/vendor/flag-icons/countries.json. Pays-Bas : Q29999 (royaume) et Q55 (le pays
#   européen, où sont les communes) ; Somaliland (Q34754) avec la Somalie.
#   Le lieu montré : la division où ils se trouvent (P131 : « Idaho », « comté de Cook », « Pelhřimov ») ; la sorte : « Régions » pour
#   les divisions de premier et deuxième niveau (P31/P279* Q10864048, Q13220204 : États, provinces, comtés…), « Villes » pour les
#   autres lieux (coordonnées P625), « Autres drapeaux » pour le reste (peuples, partis, équipes) ; « Historiques » quand Wikidata
#   donne une fin (P576). Dates : fondation (P571), dissolution (P576).
FLAG_PARTS = {
    'europe_west': ('Europe de l’Ouest (France, Espagne, Portugal, Benelux, îles Britanniques)',
                    'es:Q29 nl:Q55 fr:Q142 pt:Q45 be:Q31 gb:Q145 ie:Q27 ad:Q228 lu:Q32 je:Q785 gg:Q25230 nl:Q29999 mc:Q235 gi:Q1410 im:Q9676'),
    'europe_north': ('Europe du Nord (Allemagne, Pologne, pays nordiques et baltes)',
                     'de:Q183 pl:Q36 no:Q20 ee:Q191 lv:Q211 lt:Q37 se:Q34 fi:Q33 dk:Q35 is:Q189 fo:Q4628 ax:Q5689 sj:Q842829'),
    'europe_central': ('Europe centrale (Tchéquie, Slovaquie, Suisse, Hongrie, Autriche)', 'cz:Q213 sk:Q214 ch:Q39 hu:Q28 at:Q40 li:Q347'),
    'europe_south': ('Europe du Sud et Balkans (Italie, Grèce, Roumanie, Bulgarie…)',
                     'it:Q38 bg:Q219 hr:Q224 ro:Q218 mk:Q221 rs:Q403 mt:Q233 ba:Q225 gr:Q41 me:Q236 al:Q222 si:Q215 xk:Q1246 sm:Q238 cy:Q229 va:Q237'),
    'europe_east': ('Europe de l’Est (Russie, Ukraine, Biélorussie, Moldavie)', 'ru:Q159 ua:Q212 by:Q184 md:Q217'),
    'americas': ('Amériques', 'br:Q155 us:Q30 co:Q739 pe:Q419 ar:Q414 ve:Q717 ec:Q736 bo:Q750 ca:Q16 cl:Q298 cr:Q800 uy:Q77 mx:Q96 gt:Q774 py:Q733 ni:Q811 '
                 'sv:Q792 pa:Q804 hn:Q783 cu:Q241 ht:Q790 tt:Q754 do:Q786 jm:Q766 bs:Q778 bb:Q244 bz:Q242 gl:Q223 lc:Q760 gd:Q769 gy:Q734 sr:Q730 kn:Q763 '
                 'ag:Q781 bm:Q23635 aw:Q21203 vc:Q757 dm:Q784 tc:Q18221 fk:Q9648 ky:Q5785 ms:Q13353 pr:Q1183 mf:Q126125 sx:Q26273 vg:Q25305 vi:Q11703 '
                 'ai:Q25228 gp:Q17012 mq:Q17054 bl:Q25362 pm:Q34617 um:Q16645 bq:Q27561 cw:Q25279 gf:Q3769'),
    'asia': ('Asie', 'jp:Q17 ph:Q928 id:Q252 th:Q869 kr:Q884 in:Q668 ge:Q230 il:Q801 mm:Q836 my:Q833 pk:Q843 bd:Q902 ir:Q794 tw:Q865 tr:Q43 sy:Q858 '
             'iq:Q796 cn:Q148 kz:Q232 mn:Q711 az:Q227 af:Q889 vn:Q881 ye:Q805 kg:Q813 sa:Q851 lb:Q822 kp:Q423 lk:Q854 ae:Q878 am:Q399 kh:Q424 uz:Q265 '
             'np:Q837 ps:Q219060 jo:Q810 bh:Q398 la:Q819 qa:Q846 tj:Q863 om:Q842 tl:Q574 tm:Q874 bn:Q921 bt:Q917 mv:Q826 sg:Q334 kw:Q817 hk:Q8646 '
             'io:Q43448 cx:Q31063 cc:Q36004 mo:Q14773'),
    'africa': ('Afrique', 'eg:Q79 za:Q258 ma:Q1028 ng:Q1033 so:Q1045 so:Q34754 ke:Q114 et:Q115 sd:Q1049 ug:Q1036 dz:Q262 cv:Q1011 gh:Q117 lr:Q1014 '
               'tn:Q948 na:Q1030 ss:Q958 gn:Q1006 ao:Q916 ly:Q1016 ml:Q912 zw:Q954 cm:Q1009 mz:Q1029 tz:Q924 bw:Q963 cd:Q974 dj:Q977 gq:Q983 mg:Q1019 '
               'ne:Q1032 st:Q1039 bf:Q965 mu:Q1027 bj:Q962 ci:Q1008 er:Q986 ga:Q1000 gw:Q1007 td:Q657 gm:Q1005 rw:Q1037 sn:Q1041 tg:Q945 zm:Q953 '
               'sz:Q1050 km:Q970 ls:Q1013 mr:Q1025 sc:Q1042 sl:Q1044 bi:Q967 mw:Q1020 cg:Q971 cf:Q929 sh:Q192184 tf:Q129003 yt:Q17063 re:Q17070 eh:Q6250'),
    'oceania': ('Océanie (et les terres australes)', 'au:Q408 nz:Q664 pg:Q691 vu:Q686 pw:Q695 sb:Q685 to:Q678 fj:Q712 fm:Q702 ws:Q683 ck:Q26988 mh:Q709 '
                'tv:Q672 ki:Q710 nu:Q34020 tk:Q36823 as:Q16641 pf:Q30971 gu:Q16635 nr:Q697 nc:Q33788 nf:Q31057 mp:Q16644 pn:Q35672 wf:Q35555 '
                'aq:Q10372207 bv:Q23408 cp:Q161258 hm:Q131198 gs:Q35086'),
}
# la sorte : divisions de premier et deuxième niveau (États, provinces, régions, comtés, districts) → « region » ; un lieu (qui a des
#   coordonnées, P625 : villes, villages, communes, quartiers) → « ville » ; le reste (peuples, partis, équipes, sociétés…) → « autre »
#   (un « P31/P279* lieu habité ou entité territoriale » à la place de P625 : 35 s au lieu de 3 s par paquet de 400, pour le même tri)
ADMIN_CLASSES = 'wd:Q10864048 wd:Q13220204'


def q_country_flags(pairs):
    """TOUS les éléments avec un drapeau (P41) de ces pays [(code, QID)], en deux temps (TwoStep) :
    le cœur — seulement élément, image, pays (FILTER IN : ≈ 3 s pour 12 000 éléments ; avec l'exclusion des pays, les dates ou VALUES
    sur les pays, le service partait de « tout ce qui est dans ce pays » : 50 s à plus de 60 s, 504) — puis, par paquets de
    ENRICH_CHUNK éléments, les noms, la description, la division (P131), les dates, la sorte et le code ISO (les pays eux-mêmes,
    P297, sont alors laissés de côté : drop_iso)"""
    core = ('SELECT ?x ?img ?c WHERE { ?x wdt:P41 ?img ; wdt:P17 ?c . FILTER(?c IN (' + ', '.join(f'wd:{q}' for _, q in pairs) + ')) } LIMIT 20000')
    enrich = ('SELECT ?x ?xLabel ?xDescription ?place ?placeLabel ?from ?to ?iso ?cat WHERE { VALUES ?x { {values} } OPTIONAL { ?x wdt:P131 ?place } '
              'OPTIONAL { ?x wdt:P571 ?from } OPTIONAL { ?x wdt:P576 ?to } OPTIONAL { ?x wdt:P297 ?iso } '
              'BIND(IF(EXISTS { VALUES ?adm { ' + ADMIN_CLASSES + ' } ?x wdt:P31/wdt:P279* ?adm }, "region", IF(EXISTS { ?x wdt:P625 [] }, "ville", "autre")) AS ?cat) '
              + LABELS + ' }')
    # paquets de 200 : un paquet de 400 (sortes, dates, divisions, noms) a pris jusqu'à 46 s un jour chargé — trop près des 60 s
    return TwoStep(core, enrich, ccmap={q: cc for cc, q in pairs}, drop_iso=True, chunk=200)


def flag_part_queries(part):
    """les requêtes d'une partie du monde (une seule pour le cœur : rapide, voir q_country_flags)"""
    return [q_country_flags([tuple(p.split(':')) for p in FLAG_PARTS[part][1].split()])]


# 🚲 les modèles de véhicules (automobiles, motos, camions, autobus, tracteurs, tramways, vélos, locomotives, avions, classes de navires)
#   jusqu'en 1990 : Wikidata date mal ses modèles — en décembre 2026, sur 10 383 modèles d'automobile avec une image, 933 seulement ont une
#   date (création P571, commercialisation P5204, mise en service P729, début P580, production P2754, publication P577, premier vol P606).
#   Gardés : ceux dont la première date va jusqu'à 1990, et ceux sans date (sauf quand leur constructeur, P176, est né après 1990 : un
#   modèle ne peut pas être plus vieux que sa marque) ; « pas avant » = la plus ancienne de ces dates (rien quand il n'y en a pas : rien
#   d'inventé), « pas après » = fin (P576, P2669 arrêt, P730 retrait, P582). Le lieu montré : le constructeur ; le pays : le sien.
#   En deux temps (TwoStep) : le cœur (élément, image, première date : 10 à 20 s pour les automobiles) puis, par paquets de 200, les noms,
#   et en petites requêtes à part le constructeur, le pays, la fin et la naissance du constructeur (ensemble : parfois plus de 60 s).
#   Mesuré (décembre 2026, éléments avec image ; avant le tri des licences) : automobiles 8 705 (8 856 fichiers), motos 1 910,
#   camions 686 (+ 554 sortes), autobus 912 (+ 1 090 sortes), tracteurs 609 (+ 159 sortes), tramways 598 (+ 570 sortes), vélos 12 (+ 99
#   sortes), locomotives datées jusqu'à 1990 2 693, avions 1 769, classes de navires 1 454 (+ 2 072 sortes de bateaux et navires).
#   ≈ 6 Ko par image dans un pack : trois packs (≈ 40 à 55 Mo chacun, sous les 80 Mo) — vehicles (la route : motos, camions, autobus,
#   tracteurs, tramways, vélos, attelages), vehicles_cars (les automobiles), vehicles_other (locomotives, avions, bateaux) ; l'app les
#   réunit dans la même galerie 🚲 (heritage-enquete-photo-galeries.js, VEHICLE_PACKS).
VEH_FROM = 'wdt:P571|wdt:P5204|wdt:P729|wdt:P580|wdt:P2754|wdt:P577|wdt:P606'
VEH_TO = 'wdt:P576|wdt:P2669|wdt:P730|wdt:P582'
VEH_YEAR = 1990


def veh_keep(dated, maker_after):
    """le tri des modèles (TwoStep.keep) : première date jusqu'à VEH_YEAR (ou pas de date, sauf si dated) ; un modèle sans date dont le
    constructeur est né après VEH_YEAR est écarté (il ne peut pas être plus vieux que sa marque)"""
    def keep(b):
        y = wm.year(val(b, 'from'))
        if y is not None:
            return y <= VEH_YEAR
        if dated:
            return False
        m = wm.year(val(b, 'mf'))
        return not (maker_after and m is not None and m > VEH_YEAR)
    return keep


def q_models(cls, dated=False, maker_after=True, limit=40000, cc='wdt:P176/wdt:P17/wdt:P297', chunk=200):
    """les modèles (instances de cls, « modèle d'automobile »…) avec une image, jusqu'en VEH_YEAR, en deux temps (TwoStep, voir plus haut) ;
    dated : seulement ceux qui ont une date (locomotives, avions, navires : sans date, trop de modèles récents).
    Le cœur ne filtre rien (élément, image, dates : quelques secondes) — avec les FILTER sur les dates et le constructeur, le service
    dépassait souvent 60 s (504) ; le tri est fait ensuite (veh_keep), la fin et la date de naissance du constructeur lues avec les noms."""
    # une classe par requête (« VALUES ?k { deux classes } » : plus de 60 s, contre 10 à 20 s pour une seule)
    core = f'SELECT ?x ?img ?from WHERE {{ ?x wdt:P31 wd:{cls} ; wdt:P18 ?img . OPTIONAL {{ ?x {VEH_FROM} ?from }} }} LIMIT {limit}'
    # en petites requêtes (TwoStep : la première, les noms, est indispensable ; les autres sont des compléments) — ensemble, elles
    #   dépassaient parfois 60 s sur un paquet (modèles de tramway : le chemin vers le pays, les quatre dates de fin)
    enrich = ['SELECT ?x ?xLabel ?xDescription WHERE { VALUES ?x { {values} } ' + LABELS_WIDE + ' }',
              'SELECT ?x ?place ?placeLabel WHERE { VALUES ?x { {values} } ?x wdt:P176 ?place . ' + LABELS_WIDE + ' }',
              'SELECT ?x ?cc WHERE { VALUES ?x { {values} } ?x ' + cc + ' ?cc . }',
              'SELECT ?x ?to WHERE { VALUES ?x { {values} } ?x ' + VEH_TO + ' ?to . }']
    if maker_after:
        enrich.append('SELECT ?x ?mf WHERE { VALUES ?x { {values} } ?x wdt:P176/wdt:P571 ?mf . }')
    pre = (lambda b: (lambda y: y is not None and y <= VEH_YEAR if dated else y is None or y <= VEH_YEAR)(wm.year(val(b, 'from'))))
    return TwoStep(core, enrich, chunk=chunk, keep=veh_keep(dated, maker_after), pre=pre)


# 🏡 Maisons et habitations traditionnelles (famille « houses ») : il n'y en avait pas (buildings = lavoirs, halles, kiosques, phares,
#   moulins, gares). Deux sortes de lignes :
#   « sorte » : les SORTES de maisons — sous-classes (P279*) de maison (Q3947), de corps de ferme (Q489357) et de quelques types
#     d'habitat traditionnel qui ne sont pas rangés sous « maison » dans Wikidata (borie, isba, rorbu, hórreo, trullo, cortijo, bastide,
#     buron, mazet, ferme comtoise, cabane en rondins, tulou, maison à étage de Lusace…), plus celles dites « architecture vernaculaire »
#     (P149 Q930314) qui sont des habitations ; mesuré en décembre 2026 : ≈ 410 sortes avec une image ;
#   « exemple » : des maisons elles-mêmes (instances, P31) de ces sortes traditionnelles, avec une image ET des coordonnées (P625) :
#     une requête par sorte (EXAMPLE_ROOTS), au plus EXAMPLE_MAX chacune (sinon les maisons à colombages et les corps de ferme prendraient
#     toute la place).
#   La colonne « plus » (12ᵉ, facultative) : {k, kl : la sorte d'un exemple (QID, nom) ; z : les régions et pays où on la trouve
#     [[QID, nom, propriété, code, lat, lon]] — propriété P2341 (endémique de), P276 (lieu), P131 (division), P17 (pays), P495 (pays
#     d'origine) ; code « dep:25 » (département, P2586), « reg:93 » (région, P2585), « nuts:FR431 » (P605), « cc:fr » (P297) ou « » ;
#     lat/lon : les coordonnées de la zone (P625) quand elle n'a pas de code ; mat : matériaux [[QID, nom]] (P186 : pierre, bois, brique,
#     torchis, pisé…) ; ep : époques [[QID, nom]] (P2348) ; pts : où sont les maisons de cette sorte décrites dans Wikidata (P625), en
#     cases d'un demi-degré [[lat, lon, nombre]] (les 300 cases les plus remplies) ; np : le nombre de maisons localisées ; pt : [lat, lon]
#     d'un exemple}. L'app (heritage-enquete-photo-maisons.js) en tire la carte « 📍 Où on la trouve » et les critères de « 👁 Ce que je vois ».
#   Mesuré (décembre 2026) : les points en cases (≈ 1 à 50 s par paquet de 100 sortes, « maison » elle-même exclue : des dizaines de
#   milliers de maisons sans intérêt pour la carte) ; les régions et les matériaux sont rares sur les sortes (Wikidata les décrit peu :
#   rien n'est inventé, un critère vide n'est pas montré). Pas de « maison alsacienne » ni de « maison rouge de Falun » dans Wikidata
#   (seulement la couleur, Q498423) : elles viennent avec les maisons à colombages et les sortes de Suède quand Wikidata les a.
HOUSE_ROOTS = ['Q3947', 'Q489357']
HOUSE_TYPES = ['Q280209', 'Q2887690', 'Q3303123', 'Q893590', 'Q3259190', 'Q13360578', 'Q12020836', 'Q2735929', 'Q136689', 'Q3068858',
               'Q575858', 'Q2254483', 'Q1249686', 'Q323069', 'Q12161100', 'Q265764', 'Q2928590', 'Q585956', 'Q695207', 'Q11910414',
               'Q15094777', 'Q1362233', 'Q504106', 'Q16837108']
HOUSE_KINDS = 'wd:Q699405 wd:Q11755880 wd:Q3947 wd:Q131596'   # logement, bâtiment d'habitation, maison, ferme : « est une habitation »
EXAMPLE_ROOTS = ['Q280209', 'Q2887690', 'Q3303123', 'Q893590', 'Q3259190', 'Q13360578', 'Q12020836', 'Q2735929', 'Q136689', 'Q3068858',
                 'Q489357', 'Q575858', 'Q2254483', 'Q1249686', 'Q323069', 'Q12161100', 'Q265764', 'Q2928590', 'Q585956', 'Q695207', 'Q1362233']
EXAMPLE_MAX = 150
ZONE_PROPS = ('P2341', 'P131', 'P276', 'P495', 'P17')   # dans cet ordre de préférence pour le « lieu » montré
PTS_MAX = 300


def zone_code(b):
    """le code d'une zone pour les fonds de carte de l'app : département > région de France > NUTS > pays"""
    if val(b, 'dep'):
        return 'dep:' + val(b, 'dep')
    if val(b, 'reg'):
        return 'reg:' + val(b, 'reg')
    if val(b, 'nuts') and len(val(b, 'nuts')) > 2:
        return 'nuts:' + val(b, 'nuts')
    if val(b, 'iso'):
        return 'cc:' + val(b, 'iso').lower()[:2]
    return ''


def _named(v):
    return v and not re.match(r'^Q\d+$', v)


def house_plus(multi, b):
    """la colonne « plus » d'une ligne de maison (voir plus haut), à partir des réponses « multi » ; remplit aussi le lieu et le pays
    montrés quand la requête n'en donnait pas (la première zone, dans l'ordre ZONE_PROPS)"""
    z, mat, ep, cells, np_, ks = {}, {}, {}, {}, 0, {}
    for m in multi:
        if 'z' in m:
            q, pr = wm.qid(val(m, 'z')), val(m, 'p').rsplit('/', 1)[-1]
            old = z.get(q)
            code = zone_code(m)
            if old is None or (not old[3] and code) or (code.startswith('dep') and not old[3].startswith('dep')):
                lat, lon = wm.point(val(m, 'zc'))
                z[q] = [q, val(m, 'zLabel')[:80], pr if old is None else old[2], code, lat, lon]
        if 'm' in m and _named(val(m, 'mLabel')):
            mat[wm.qid(val(m, 'm'))] = [wm.qid(val(m, 'm')), val(m, 'mLabel')[:60]]
        if 'e' in m and _named(val(m, 'eLabel')):
            ep[wm.qid(val(m, 'e'))] = [wm.qid(val(m, 'e')), val(m, 'eLabel')[:60]]
        if 'la' in m and 'lo' in m:
            try:
                k = (round(float(val(m, 'la')), 1), round(float(val(m, 'lo')), 1))
                n = int(float(val(m, 'n') or 1))
            except ValueError:
                continue
            cells[k] = cells.get(k, 0) + n
            np_ += n
        if 'k' in m and _named(val(m, 'kLabel')):
            ks[wm.qid(val(m, 'k'))] = val(m, 'kLabel')[:80]
    zs = sorted((v for v in z.values() if _named(v[1])), key=lambda v: (ZONE_PROPS.index(v[2]) if v[2] in ZONE_PROPS else 9, v[1]))
    out = {}
    if zs:
        out['z'] = zs[:40]
    if mat:
        out['mat'] = list(mat.values())[:12]
    if ep:
        out['ep'] = list(ep.values())[:6]
    if cells:
        out['pts'] = [[la, lo, n] for (la, lo), n in sorted(cells.items(), key=lambda kv: -kv[1])[:PTS_MAX]]
        out['np'] = np_
    k = wm.qid(val(b, 'k'))
    if re.match(r'^Q\d+$', k):   # un exemple : sa sorte (celle du cœur), son point
        out['k'] = k
        if ks.get(k):
            out['kl'] = ks[k]
        lat, lon = wm.point(val(b, 'c'))
        if lat is not None:
            out['pt'] = [round(lat, 4), round(lon, 4)]
    if not val(b, 'placeLabel') and zs:
        b['placeLabel'] = {'type': 'literal', 'value': zs[0][1]}
    if not val(b, 'cc'):
        cc = next((v[3][3:] for v in zs if v[3].startswith('cc:')), '')
        if cc:
            b['cc'] = {'type': 'literal', 'value': cc}
    return out


Q_ZONES = ('SELECT ?x ?p ?z ?zLabel ?iso ?reg ?dep ?nuts ?zc WHERE { VALUES ?x { {values} } VALUES ?p { ' + ' '.join('wdt:' + p for p in ZONE_PROPS) + ' } ?x ?p ?z . '
           'OPTIONAL { ?z wdt:P297 ?iso } OPTIONAL { ?z wdt:P2585 ?reg } OPTIONAL { ?z wdt:P2586 ?dep } OPTIONAL { ?z wdt:P605 ?nuts } OPTIONAL { ?z wdt:P625 ?zc } ' + LABELS + ' }')
Q_MATS = 'SELECT ?x ?m ?mLabel WHERE { VALUES ?x { {values} } ?x wdt:P186 ?m . ' + LABELS + ' }'
Q_ERAS = 'SELECT ?x ?e ?eLabel WHERE { VALUES ?x { {values} } ?x wdt:P2348 ?e . ' + LABELS + ' }'
# où sont les maisons de chaque sorte : en cases d'un demi-degré (sinon des dizaines de milliers de points) ; « maison » elle-même exclue
Q_CELLS = ('SELECT ?x ?la ?lo (COUNT(?i) AS ?n) WHERE { VALUES ?x { {values} } FILTER(?x != wd:Q3947) ?i wdt:P31 ?x ; wdt:P625 ?c . '
           'BIND(ROUND(geof:latitude(?c) * 2) / 2 AS ?la) BIND(ROUND(geof:longitude(?c) * 2) / 2 AS ?lo) } GROUP BY ?x ?la ?lo')


def q_house_sorts(vernacular=False):
    """les sortes de maisons (voir plus haut) : le cœur (élément, image), puis les noms, les dates, les zones, les matériaux, les époques
    et les points, par paquets de 100 (les points : jusqu'à 50 s pour un paquet de 200 en décembre 2026)"""
    if vernacular:   # « architecture vernaculaire » (P149) : seulement les habitations (pas les croix de chemin)
        core = ('SELECT ?x ?img WHERE { ?x wdt:P149 wd:Q930314 ; wdt:P279 [] ; wdt:P18 ?img . '
                'BIND(EXISTS { VALUES ?h { ' + HOUSE_KINDS + ' } ?x wdt:P279+ ?h } AS ?b) FILTER(?b) } LIMIT 500')
    else:
        core = ('SELECT ?x ?img WHERE { hint:Query hint:optimizer "None" . VALUES ?root { ' + ' '.join('wd:' + q for q in HOUSE_ROOTS + HOUSE_TYPES)
                + ' } ?x wdt:P279* ?root . ?x wdt:P18 ?img . } LIMIT 3000')
    enrich = ['SELECT ?x ?xLabel ?xDescription WHERE { VALUES ?x { {values} } ' + LABELS + ' }',
              'SELECT ?x ?from ?to WHERE { VALUES ?x { {values} } OPTIONAL { ?x wdt:P571|wdt:P580|wdt:P1319 ?from } OPTIONAL { ?x wdt:P576|wdt:P582|wdt:P1326 ?to } }',
              ('multi', Q_ZONES), ('multi', Q_MATS), ('multi', Q_ERAS), ('multi', Q_CELLS)]
    return TwoStep(core, enrich, chunk=100, plus=house_plus)


def q_house_examples(root, limit=EXAMPLE_MAX):
    """des maisons elles-mêmes (instances d'une sorte de root, avec image et coordonnées) : leur sorte, leur commune ou région (P131),
    leur département / région / NUTS (en remontant P131), leur pays, leurs matériaux, leurs dates"""
    core = (f'SELECT ?x ?img ?k WHERE {{ hint:Query hint:optimizer "None" . ?k wdt:P279* wd:{root} . ?x wdt:P31 ?k ; wdt:P18 ?img ; wdt:P625 [] . }} LIMIT {limit}')
    enrich = ['SELECT ?x ?xLabel ?xDescription WHERE { VALUES ?x { {values} } ' + LABELS + ' }',
              'SELECT ?x ?place ?placeLabel ?cc ?from ?to ?c WHERE { VALUES ?x { {values} } OPTIONAL { ?x wdt:P131 ?place } OPTIONAL { ?x wdt:P17/wdt:P297 ?cc } '
              'OPTIONAL { ?x wdt:P571 ?from } OPTIONAL { ?x wdt:P576 ?to } OPTIONAL { ?x wdt:P625 ?c } ' + LABELS + ' }',
              # la division et celles qui la contiennent (P131, sur quatre niveaux au plus) : département, région, NUTS — les zones de l'exemple
              ('multi', 'SELECT ?x ?p ?z ?zLabel ?iso ?reg ?dep ?nuts WHERE { VALUES ?x { {values} } BIND(wdt:P131 AS ?p) ?x wdt:P131/wdt:P131?/wdt:P131?/wdt:P131? ?z . '
                        'OPTIONAL { ?z wdt:P297 ?iso } OPTIONAL { ?z wdt:P2585 ?reg } OPTIONAL { ?z wdt:P2586 ?dep } OPTIONAL { ?z wdt:P605 ?nuts } '
                        'FILTER(BOUND(?reg) || BOUND(?dep) || BOUND(?nuts)) ' + LABELS + ' }'),
              ('multi', Q_MATS),
              ('multi', f'SELECT ?x ?k ?kLabel WHERE {{ VALUES ?x {{ {{values}} }} ?x wdt:P31 ?k . ?k wdt:P279* wd:{root} . {LABELS} }}')]
    return TwoStep(core, enrich, chunk=150, plus=house_plus)


class CommonsCat:
    """une partie faite d'une catégorie de Wikimedia Commons (pas de Wikidata) : ses fichiers, et ceux de ses sous-catégories directes
    (au plus SUB_MAX sous-catégories, FILES_MAX fichiers chacune) ; la sorte d'une sous-catégorie se devine à son nom (moto, ancienne)"""
    def __init__(self, cat, cc, place=''):
        self.cat, self.cc, self.place = cat, cc, place   # place « » : l'app montre le nom du pays (cc) dans la langue choisie


SUB_MAX, FILES_MAX = 40, 120
PLATE_COUNTRIES = [('France', 'fr'), ('Germany', 'de'), ('the United Kingdom', 'gb'), ('Belgium', 'be'), ('Italy', 'it'), ('Switzerland', 'ch'), ('Spain', 'es'),
                   ('the Netherlands', 'nl'), ('Luxembourg', 'lu'), ('Austria', 'at'), ('Portugal', 'pt'), ('Poland', 'pl'), ('Denmark', 'dk'), ('Sweden', 'se'),
                   ('the United States', 'us'), ('Canada', 'ca'), ('Mexico', 'mx'), ('Brazil', 'br'), ('Australia', 'au')]


def plate_cat_of(name, default='plaque'):
    n = name.lower()
    if re.search(r'motorcycle|moped|scooter', n):
        return 'moto'
    if re.search(r'\b(old|historic|historical|former|vintage|antique)\b|\b(18|19)\d\d', n):
        return 'ancienne'
    return default


def commons_members(title, kind):
    """les membres d'une catégorie de Commons (API officielle, list=categorymembers) : kind « file » ou « subcat »"""
    if FIX is not None:
        return [t for t in (FIX.get('files' if kind == 'file' else 'subcats') or {}).get(title, [])]
    out, cont = [], {}
    while True:
        r = json.loads(wm.get(COMMONS_API + '?' + urllib.parse.urlencode({
            'action': 'query', 'list': 'categorymembers', 'cmtitle': title, 'cmtype': kind, 'cmlimit': '200', 'format': 'json', 'formatversion': '2', 'maxlag': '5', **cont})))
        out += [m['title'] for m in r.get('query', {}).get('categorymembers', [])]
        cont = r.get('continue') or {}
        if not cont or len(out) >= (FILES_MAX if kind == 'file' else SUB_MAX):
            break
    return out[:FILES_MAX if kind == 'file' else SUB_MAX]


def run_commons(key, part, cat):
    """les lignes d'une catégorie de Commons : [« », nom tiré du fichier, sorte, —, —, pays (nom), code pays, fichier, catégorie, « », []]"""
    rows, titles = [], [(part.cat, cat)]
    try:
        titles += [(t, plate_cat_of(t, cat)) for t in commons_members(part.cat, 'subcat')]
    except wm.Budget:
        raise
    except Exception as e:  # noqa
        log(f'  {key} : sous-catégories de {part.cat} pas lues ({str(e)[-120:]})')
    for t, c in titles:
        if over_budget():
            LOST['budget'] += 1
            break
        try:
            files = commons_members(t, 'file')
        except wm.Budget:
            LOST['budget'] += 1
            break
        except Exception as e:  # noqa
            log(f'  {key} : {t} pas lue ({str(e)[-120:]})')
            LOST['requete'] += 1
            continue
        for f in files:
            name = f.split(':', 1)[-1]
            label = re.sub(r'[_]+', ' ', re.sub(r'\.(jpe?g|png|gif|svg|webp|tiff?)$', '', name, flags=re.I)).strip()
            rows.append(['', label[:120], plate_cat_of(name, c), None, None, part.place, part.cc, name, t.split(':', 1)[-1][:160], '', []])
    log(f'  {key} : {part.cat} → {len(titles)} catégories, {len(rows)} fichiers')
    return rows


# les codes de plaque (Wikidata P395) : le cœur (≈ 98 000 déclarations, ≈ 20 s), les « parents » qui ont le même code (une commune sous son
#   district : le code est celui du district, gardé une fois), puis par paquets les noms, le pays, et les dates de chaque déclaration (P580 / P582)
Q_P395 = 'SELECT ?x ?code WHERE { ?x p:P395/ps:P395 ?code . }'
Q_P395_PARENT = 'SELECT ?x ?p WHERE { ?x wdt:P395 [] ; wdt:P131 ?p . ?p wdt:P395 [] }'
Q_P395_NAMES = 'SELECT ?x ?xLabel ?cc ?iso WHERE { VALUES ?x { {values} } OPTIONAL { ?x wdt:P17/wdt:P297 ?cc } OPTIONAL { ?x wdt:P297 ?iso } ' + LABELS_WIDE + ' }'
Q_P395_DATES = 'SELECT ?x ?code ?from ?to WHERE { VALUES ?x { {values} } ?x p:P395 ?s . ?s ps:P395 ?code . OPTIONAL { ?s pq:P580 ?from } OPTIONAL { ?s pq:P582 ?to } }'
CODES_CHUNK = 1500


def plate_codes(key):
    """[[code, nom, pays, de, à, QID, sorte]] ; une partie ratée ou le temps écoulé : ce qui est là (le pack est « partiel »)"""
    if FIX is not None:
        return [list(c) for c in FIX.get('codes') or []]
    res = wm.sparql(Q_P395)
    codes = {}
    for b in res:
        q, c = wm.qid(val(b, 'x')), val(b, 'code').strip()
        if re.match(r'^Q\d+$', q) and c and len(c) <= 8:
            codes.setdefault(q, set()).add(c)
    try:
        par = wm.sparql(Q_P395_PARENT)
    except Exception as e:  # noqa
        par = []
        log(f'  {key} : parents pas lus ({str(e)[-120:]}) — tous les éléments gardés')
    drop = set()
    for b in par:
        q, p = wm.qid(val(b, 'x')), wm.qid(val(b, 'p'))
        if q in codes and p in codes and codes[q] <= codes[p]:
            drop.add(q)
    xs = sorted((q for q in codes if q not in drop), key=lambda q: int(q[1:]))
    log(f'  {key} : codes P395 : {len(codes)} éléments, {len(drop)} avec le même code que leur parent, {len(xs)} gardés — {(len(xs) + CODES_CHUNK - 1) // CODES_CHUNK} paquets')
    out = []
    for i in range(0, len(xs), CODES_CHUNK):
        if over_budget():
            LOST['budget'] += len(xs) - i
            log(f'  {key} : temps écoulé — {len(xs) - i} éléments sans nom (laissés de côté)')
            break
        vals = ' '.join('wd:' + x for x in xs[i:i + CODES_CHUNK])
        try:
            names = {wm.qid(val(b, 'x')): b for b in wm.sparql(Q_P395_NAMES.replace('{values}', vals))}
            dates = wm.sparql(Q_P395_DATES.replace('{values}', vals))
        except Exception as e:  # noqa
            LOST['requete'] += 1
            log(f'  {key} : codes, paquet {i // CODES_CHUNK + 1} raté ({str(e)[-120:]})')
            continue
        seen = set()
        for b in dates:
            q, c = wm.qid(val(b, 'x')), val(b, 'code').strip()
            n = names.get(q) or {}
            name, iso, cc = val(n, 'xLabel'), val(n, 'iso').lower()[:2], (val(n, 'iso') or val(n, 'cc')).lower()[:2]
            if not c or not name or re.match(r'^Q\d+$', name) or (q, c) in seen:
                continue
            seen.add((q, c))
            out.append([c, name[:80], cc, wm.year(val(b, 'from')), wm.year(val(b, 'to')), q, 'pays' if iso else 'lieu'])
    return out


FAMILIES = {
    'flags': {'title': 'Drapeaux (régions, villes, d’autrefois)', 'parts': [
        ('historique', Q_FLAGS_DATED), ('historique', Q_FLAGS_STATES), ('autre', Q_FLAGS_ITEMS), ('region', Q_FLAGS_REGIONS), ('ville', Q_FLAGS_CITIES)]},
    'decorations': {'title': 'Décorations, ordres et médailles', 'parts': [
        ('ordre', q_instances(['Q193622'], limit=4000, place='wdt:P1027|wdt:P17', cc='wdt:P17/wdt:P297')),
        ('militaire', q_instances(['Q1788716'], limit=4000, place='wdt:P1027|wdt:P17', cc='wdt:P17/wdt:P297')),
        ('medaille', q_instances(['Q131647'], limit=4000, place='wdt:P1027|wdt:P17', cc='wdt:P17/wdt:P297')),
        # les rubans : une requête par sorte (≈ 40 s pour les trois ensemble)
        ('ruban', q_instances(['Q193622'], img='wdt:P2425', limit=4000, cc='wdt:P17/wdt:P297')),
        ('ruban', q_instances(['Q1788716'], img='wdt:P2425', limit=4000, cc='wdt:P17/wdt:P297')),
        ('ruban', q_instances(['Q131647'], img='wdt:P2425', limit=4000, cc='wdt:P17/wdt:P297'))]},
    'processes': {'title': 'Procédés et formats photographiques', 'parts': [
        ('procede', q_classes(['Q172839', 'Q47179108'], depth='union', limit=800)),
        ('format', q_simple('VALUES ?x { wd:Q1757923 wd:Q361825 wd:Q913381 wd:Q35158 wd:Q64028676 wd:Q97572753 } ?x wdt:P18 ?img .', 50))]},
    # 🚲 la route (le pack d'avant, sans les automobiles, les locomotives ni les avions : partis dans vehicles_cars et vehicles_other)
    'vehicles': {'title': 'Véhicules d’autrefois : motos, camions, autobus, tracteurs, tramways, vélos, attelages', 'parts': [
        ('moto', q_models('Q23866334')), ('moto', q_models('Q71310524')),     # modèle de moto, série de modèles de moto
        ('camion', q_models('Q21546143')), ('camion', q_classes(['Q43193'], limit=1500)),        # modèle de camion ; les sortes de camions
        ('bus', q_models('Q23039057')), ('bus', q_classes(['Q5638'], limit=2000)),               # modèle d'autobus ; les sortes d'autobus
        ('tracteur', q_models('Q55725952')), ('tracteur', q_models('Q55901595')), ('tracteur', q_classes(['Q39495'], limit=500)),   # modèle (série) de tracteur ; les sortes
        ('tram', q_models('Q76154857')), ('tram', q_classes(['Q3407658'], limit=1000)),          # modèle de tramway ; les sortes
        ('velo', q_models('Q102234498')), ('velo', q_classes(['Q11442'], limit=400)),            # modèle de vélo ; les sortes
        ('attelage', q_classes(['Q1112950', 'Q235356'], limit=600))]},
    # 🚗 tous les modèles d'automobile (et séries de modèles) jusqu'en 1990, datés ou non (voir q_models)
    'vehicles_cars': {'title': 'Véhicules d’autrefois : automobiles (modèles jusqu’en 1990)', 'parts': [
        ('auto', q_models('Q3231690')), ('auto', q_models('Q59773381'))]},   # modèle d'automobile, série de modèles
    # 🚂 ✈️ ⛴ locomotives, avions, navires : seulement les modèles datés jusqu'en 1990 ; les sortes de bateaux et de navires (pas les classes)
    'vehicles_other': {'title': 'Véhicules d’autrefois : locomotives, avions et bateaux', 'parts': [
        ('train', q_models('Q19832486', dated=True, maker_after=False)),
        ('avion', q_models('Q15056995', dated=True, maker_after=False)),
        # le pays d'une classe de navires : celui de la marine (P17), sinon celui du chantier (P176) — avant : P17 seul, 54 sur 3 549 avaient un pays
        ('bateau', q_models('Q559026', dated=True, maker_after=False, cc='(wdt:P17|wdt:P176/wdt:P17)/wdt:P297')),
        ('bateau', q_simple(f'hint:Query hint:optimizer "None" . VALUES ?root {{ wd:Q35872 wd:Q11446 }} ?x wdt:P279* ?root . ?x wdt:P18 ?img . '
                            f'FILTER NOT EXISTS {{ ?x wdt:P31 wd:Q559026 }} OPTIONAL {{ ?x {VEH_FROM} ?d0 }} FILTER(!BOUND(?d0) || YEAR(?d0) <= {VEH_YEAR})', 3000))]},
    # 👒 + les coiffes et chapeaux eux-mêmes (instances : « coiffe de Plougastel », un bicorne de musée : 715 avec image en décembre 2026)
    #   et les sortes de costumes traditionnels (207)
    'coiffes': {'title': 'Coiffes, chapeaux et costumes', 'parts': [
        ('coiffe', q_classes(['Q14952'], limit=2000)),
        ('coiffe', q_inst_tree(['Q14952'], limit=2000, place='wdt:P276|wdt:P17|wdt:P495')),
        ('costume', q_instances(['Q3172759'], limit=1000, place='wdt:P276|wdt:P17')),
        ('costume', q_classes(['Q3172759'], limit=600, place='wdt:P276|wdt:P17|wdt:P495'))]},
    # 🎩 + les casques et shakos eux-mêmes (instances : 278) et les uniformes décrits un à un (39)
    'uniforms': {'title': 'Uniformes et grades', 'parts': [
        ('uniforme', q_classes(['Q1196123'], depth='union', limit=800)),
        ('uniforme', q_inst_tree(['Q1196123'], limit=400)),
        ('grade', q_instances(['Q56019'], img='wdt:P8766|wdt:P18', limit=3000, place='wdt:P17', date_from='wdt:P571|wdt:P580', date_to='wdt:P576|wdt:P582')),
        ('casque', q_classes(['Q153389', 'Q173603'], limit=400)),
        ('casque', q_inst_tree(['Q153389', 'Q173603'], limit=800))]},
    # ⛪ 🏛 le lieu montré : la commune (P131) — avant : le pays (P17), « France » sur toutes les lignes ; le pays reste dans « pays »
    'churches': {'title': 'Églises, clochers et calvaires', 'parts': [
        ('type', q_simple('VALUES ?x { wd:Q371752 wd:Q2309609 wd:Q200334 wd:Q16970 wd:Q3664270 } ?x wdt:P18 ?img .', 20)),
        ('eglise', q_instances(['Q16970'], '?x wdt:P17 wd:Q142 ; wikibase:sitelinks ?sl . FILTER(?sl >= 3)', limit=3000, place='wdt:P131')),
        ('clocher', q_classes(['Q200334', 'Q3664270'], limit=300)),
        ('calvaire', q_instances(['Q371752', 'Q2309609'], '?x wdt:P17 wd:Q142 .', limit=800, place='wdt:P131'))]},
    'buildings': {'title': 'Bâtiments de nos villages', 'parts': [
        ('type', q_simple('VALUES ?x { wd:Q1690211 wd:Q2080521 wd:Q3126170 wd:Q39715 wd:Q38720 wd:Q185187 wd:Q55488 } ?x wdt:P18 ?img .', 20)),
        ('lavoir', q_instances(['Q1690211'], '?x wdt:P17 wd:Q142 .', limit=800, place='wdt:P131')),
        ('halle', q_instances(['Q2080521'], '?x wdt:P17 wd:Q142 .', limit=800, place='wdt:P131')),
        ('kiosque', q_instances(['Q3126170'], '?x wdt:P17 wd:Q142 .', limit=500, place='wdt:P131')),
        ('phare', q_instances(['Q39715'], '?x wdt:P17 wd:Q142 .', limit=500, place='wdt:P131')),
        ('moulin', q_instances(['Q38720', 'Q185187'], '?x wdt:P17 wd:Q142 .', limit=1500, place='wdt:P131')),
        ('gare', q_instances(['Q55488'], '?x wdt:P17 wd:Q142 ; wdt:P571 ?d0 . FILTER(YEAR(?d0) < 1950)', limit=1500, place='wdt:P131'))]},
    'tools': {'title': 'Outils et machines agricoles', 'parts': [
        # tous les outils à deux niveaux (2 459 avec une image en décembre 2026 : la limite de 2 000 lignes en coupait)
        ('outil', q_classes(['Q39546'], depth='wdt:P279/wdt:P279?', limit=4000, in_order=False)),
        ('agricole', q_classes(['Q16000047', 'Q3629395'], limit=1000)),
        # + les machines et outils agricoles décrits un à un (instances : batteuses, faucheuses de musée… 445 en décembre 2026)
        ('agricole', q_inst_tree(['Q16000047', 'Q3629395'], limit=1200, place='wdt:P176|wdt:P17', cc='wdt:P17/wdt:P297'))]},
    'household': {'title': 'Objets de la maison', 'parts': [
        ('lampe', q_classes(['Q1138737', 'Q215628'], limit=600)),
        ('poele', q_classes(['Q203789'], limit=300)),
        ('telephone', q_instances(['Q41622600'], limit=600)), ('telephone', q_classes(['Q11035'], limit=300)),
        ('radio', q_classes(['Q159391'], limit=400)),
        ('couture', q_classes(['Q49013'], limit=200)),
        # appareils photo : jusqu'en 1990 (avant : 1970), datés ou non — 525 modèles avec image en décembre 2026
        ('appareil', q_instances(['Q20888659'], 'OPTIONAL { ?x wdt:P571|wdt:P5204|wdt:P577 ?d0 } FILTER(!BOUND(?d0) || YEAR(?d0) <= 1990)', limit=1500, place='wdt:P176', cc='wdt:P176/wdt:P17/wdt:P297',
                                 date_from='wdt:P571|wdt:P5204|wdt:P577')),
        ('cuisine', q_classes(['Q154038'], limit=600)),
        # + machines à écrire (sortes et modèles : 58 + 136), horloges et pendules (sortes : 168), radios et machines à coudre décrites une à une
        ('ecrire', q_classes(['Q46335'], limit=300)),
        ('ecrire', q_inst_tree(['Q46335'], limit=600, place='wdt:P176', cc='wdt:P176/wdt:P17/wdt:P297', date_from='wdt:P571|wdt:P5204|wdt:P577', date_to='wdt:P576|wdt:P2669')),
        ('horloge', q_classes(['Q376'], limit=600)),
        ('radio', q_inst_tree(['Q159391'], limit=300, place='wdt:P176', cc='wdt:P176/wdt:P17/wdt:P297', date_from='wdt:P571|wdt:P5204|wdt:P577', date_to='wdt:P576|wdt:P2669')),
        ('couture', q_inst_tree(['Q49013'], limit=200, place='wdt:P176', cc='wdt:P176/wdt:P17/wdt:P297', date_from='wdt:P571|wdt:P5204|wdt:P577', date_to='wdt:P576|wdt:P2669'))]},
    'signs': {'title': 'Plaques émaillées et enseignes', 'parts': [
        ('plaque', q_simple('{ ?x wdt:P31/wdt:P279* wd:Q3391697 } UNION { ?x wdt:P279+ wd:Q3391697 } ?x wdt:P18 ?img .', 800))]},
    'stamps': {'title': 'Timbres-poste', 'parts': [
        ('timbre', q_simple('{ ?x wdt:P31/wdt:P279* wd:Q37930 } UNION { ?x wdt:P279+ wd:Q37930 } ?x wdt:P18 ?img .', 1500, date_from='wdt:P571|wdt:P577', place='wdt:P17|wdt:P495', cc='(wdt:P17|wdt:P495)/wdt:P297'))]},
    # 🏡 maisons et habitations traditionnelles : les sortes, puis des exemples localisés de chaque sorte traditionnelle (voir plus haut)
    'houses': {'title': 'Maisons et habitations traditionnelles', 'parts': [
        ('sorte', q_house_sorts()), ('sorte', q_house_sorts(vernacular=True))] + [('exemple', q_house_examples(r)) for r in EXAMPLE_ROOTS]},
    # 🚘 photos de plaques (Commons, catégorie par pays) + codes de lieu (Wikidata P395) : voir plus haut (CommonsCat, plate_codes)
    'plates': {'title': 'Plaques d’immatriculation du monde', 'codes': True, 'parts': [
        ('plaque', CommonsCat(f'Category:License plates of {n}', cc, '')) for n, cc in PLATE_COUNTRIES]},
    'arms': {'title': 'Blasons des communes, départements et provinces', 'parts': [
        ('region', q_simple('VALUES ?k { wd:Q36784 wd:Q6465 wd:Q3024240 } ?x wdt:P31 ?k ; wdt:P17|wdt:P30 ?c ; wdt:P94 ?img . FILTER(?c IN (wd:Q142, wd:Q46))', 3000, date_from='wdt:P571', date_to='wdt:P576')),
        # les communes : en deux temps (≈ 45 s en une seule requête avec les noms, trop près de la limite de 60 s)
        ('commune', TwoStep('''SELECT ?x ?img ?from ?to WHERE { ?x wdt:P31 wd:Q484170 ; wdt:P94 ?img ; wdt:P1082 ?pop . FILTER(?pop >= 3000)
  OPTIONAL { ?x wdt:P571 ?from } OPTIONAL { ?x wdt:P576 ?to } } LIMIT 6000''', q_enrich(iso=False)))]},
}
# 🚩 tous les drapeaux, une famille par partie du monde (flags_europe_west…) : la sorte de chaque ligne vient de la requête (« auto »)
for _part, (_title, _) in FLAG_PARTS.items():
    FAMILIES['flags_' + _part] = {'title': f'Drapeaux : {_title}', 'parts': [('auto', q) for q in flag_part_queries(_part)]}
# timbres-poste : Wikidata en décrit très peu avec une image (≈ 80 dans le monde, 3 de France en novembre 2026), et leurs images
# sont souvent sous droits (le filtre des licences les écarte) — la galerie est petite, à enrichir quand il y en aura plus.


def text(html, n=120):
    t = re.sub(r'<[^>]+>', ' ', html or '')
    t = re.sub(r'&nbsp;|&#160;', ' ', t)
    t = re.sub(r'&amp;', '&', t)
    return re.sub(r'\s+', ' ', t).strip()[:n]


def file_of(url):
    """http://commons.wikimedia.org/wiki/Special:FilePath/Flag%20of%20France.svg → Flag of France.svg"""
    return urllib.parse.unquote((url or '').rsplit('/', 1)[-1]).replace('_', ' ').strip()


def lic_ok(name):
    n = (name or '').strip()
    return bool(n) and not LIC_NO.search(n) and bool(LIC_OK.match(n))


def commons_info(files):
    """{fichier: {lic, author, licurl, page, mime, size, url, thumb}} par paquets de 50 (API officielle de Commons)"""
    if FIX is not None:   # essai hors ligne : les licences viennent du fichier d'essai (celles qui manquent : pas de ligne)
        return {f: {'lic': '', 'author': '', 'licurl': '', 'page': '', 'mime': '', 'size': 0, 'url': '', 'thumb': '', **v} for f, v in (FIX.get('info') or {}).items() if f in set(files)}
    out = {}
    files = sorted(set(f for f in files if f))   # toujours dans le même ordre : les mêmes paquets, donc le cache sert
    nb, t0 = (len(files) + 49) // 50, time.time()
    log(f'  Commons : licences de {len(files)} fichiers, {nb} paquets de 50')
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        if i and (i // 50) % 20 == 0:
            log(f'  Commons : paquet {i // 50 + 1}/{nb}, {len({id(v) for v in out.values()})} fichiers lus, {time.time() - t0:.0f} s')
        try:
            r = json.loads(wm.get(COMMONS_API + '?' + urllib.parse.urlencode({
                'action': 'query', 'titles': '|'.join('File:' + f for f in chunk), 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size|mime',
                'iiurlwidth': str(THUMB), 'iiextmetadatafilter': 'LicenseShortName|Artist|LicenseUrl|Credit', 'format': 'json', 'formatversion': '2', 'maxlag': '5'})))
        except wm.Budget:
            log(f'  Commons : temps écoulé — {len(files) - i} fichiers sans licence lue (laissés de côté)')
            break
        except Exception as e:  # noqa
            log(f'  Commons : paquet {i // 50 + 1} laissé de côté : {e}')
            continue
        norm = {n['to']: n['from'] for n in r.get('query', {}).get('normalized', [])}
        for p in r.get('query', {}).get('pages', []):
            ii = (p.get('imageinfo') or [None])[0]
            if not ii:
                continue
            em = ii.get('extmetadata') or {}
            name = p['title'].split(':', 1)[1]
            key = norm.get(p['title'], p['title']).split(':', 1)[1].replace('_', ' ')
            out[key] = out[name] = {'lic': text((em.get('LicenseShortName') or {}).get('value'), 60), 'author': text((em.get('Artist') or {}).get('value') or (em.get('Credit') or {}).get('value')),
                                    'licurl': text((em.get('LicenseUrl') or {}).get('value'), 200), 'page': ii.get('descriptionurl', ''), 'mime': ii.get('mime', ''),
                                    'size': ii.get('size', 0), 'url': ii.get('url', ''), 'thumb': ii.get('thumburl', '')}
    log(f'  Commons : {len({id(v) for v in out.values()})} fichiers décrits en {time.time() - t0:.0f} s')
    return out


def clean_url(u):
    return re.sub(r'\?utm_[^#]*$', '', u or '')


def svg_safe(b):
    t = b.decode('utf-8', 'replace')
    if re.search(r'<script|<foreignObject|\bon[a-z]+\s*=|javascript:', t, re.I):
        return None
    return t


IMG_HOSTS = ('upload.wikimedia.org', 'thumb.wikimedia.org')
IMG_GAP = {h: wm.GAP[h] for h in IMG_HOSTS}


def _slow_down(e):
    """429 (trop de demandes) : la pause entre deux images s'allonge (jusqu'à 10 s) ; elle revient peu à peu après un succès"""
    if '429' in str(e) or 'too many' in str(e).lower():
        for h in IMG_HOSTS:
            wm.GAP[h] = min(10.0, wm.GAP[h] * 1.5)


def _speed_up():
    for h in IMG_HOSTS:
        wm.GAP[h] = max(IMG_GAP[h], wm.GAP[h] * 0.9)


def _img(u, accept):
    # un essai, 30 s au plus : une image ratée coûte quelques secondes (avant : 6 essais × 2 sites, ≈ 9 min par image refusée) ;
    #   un 429 allonge la pause entre deux images (_slow_down), et les ratées sont reprises une fois à la fin (fetch_images)
    return wm.get(u, accept, tries=1, timeout=30)


def image_data(info):
    """le petit SVG (ou PNG/JPEG) d'origine, sinon la vignette PNG/JPEG de THUMB px (120, ou 330 en grand) : en data: (rien n'est redemandé ensuite).
    None si l'image n'a pas pu être lue ; wm.Budget passe à l'appelant (temps écoulé)."""
    if IMAGES == 'mock':
        return MOCK
    try:
        if info['mime'] == 'image/svg+xml' and 0 < info['size'] <= SVG_MAX and info['url']:
            t = svg_safe(_img(clean_url(info['url']), 'image/svg+xml'))
            if t:
                _speed_up()
                return 'data:image/svg+xml;base64,' + base64.b64encode(t.encode()).decode()
        b = None
        if info['mime'] in ('image/png', 'image/jpeg', 'image/gif') and 0 < info['size'] <= RASTER_MAX and info['url']:
            b = _img(clean_url(info['url']), 'image/*')
        elif info['thumb']:
            u = clean_url(info['thumb'])
            alt = u.replace('https://thumb.wikimedia.org/wikipedia/commons/thumb/', 'https://upload.wikimedia.org/wikipedia/commons/thumb/')
            try:
                b = _img(u, 'image/*')
            except wm.Budget:
                raise
            except Exception:  # noqa — la même vignette à l'adresse historique de Commons
                if alt == u:
                    raise
                b = _img(alt, 'image/*')
        if b and GRAND and len(b) >= THUMB_MAX and info['thumb']:   # trop lourde en grand : la vignette standard de 120 px (comme en petit)
            small = re.sub(r'/%dpx-' % THUMB, '/120px-', clean_url(info['thumb']), count=1)
            b = _img(small, 'image/*') if small != clean_url(info['thumb']) else None
        if b:
            mime = 'image/png' if b[:4] == b'\x89PNG' else 'image/jpeg' if b[:2] == b'\xff\xd8' else 'image/webp' if b[8:12] == b'WEBP' else 'image/gif' if b[:3] == b'GIF' else ''
            if mime and len(b) < THUMB_MAX:
                _speed_up()
                return f'data:{mime};base64,' + base64.b64encode(b).decode()
    except wm.Budget:
        raise
    except Exception as e:  # noqa
        _slow_down(e)
    return None


def cached_only(info):
    """TV_IMAGES=skip : seulement ce qui est déjà dans le cache (aucun appel réseau)"""
    saved = wm.DEADLINE
    wm.DEADLINE = 1.0   # « déjà passé » : wm.get ne lit que le cache
    try:
        return image_data(info)
    except wm.Budget:
        return None
    finally:
        wm.DEADLINE = saved


def fetch_images(key, files, info, imgs):
    """remplit imgs[fichier] = [data:…, licence, auteur, adresse] (None : pas d'image) ; journal de l'avancée.
    Un second passage reprend les images ratées (souvent un 429 passager), s'il reste du temps.
    Rend {fichier: raison} des fichiers pas même essayés (« budget » : temps écoulé ; « image » : le site refusait tout)."""
    todo, notread = [f for f in dict.fromkeys(files) if f not in imgs], {}
    for rnd in (1, 2):
        if rnd == 2:
            todo = [f for f in todo if not imgs.get(f) and f not in notread]
            if not todo or IMAGES in ('skip', 'mock') or over_budget() or notread:
                break
            log(f'  images : second passage pour {len(todo)} fichiers ratés')
        n, t0, last, ok, bad, streak, stopped = len(todo), time.time(), time.time(), 0, 0, 0, ''
        log(f'  images : {n} fichiers à lire (pause {wm.GAP["upload.wikimedia.org"]:.1f} s entre deux ; mode « {IMAGES or "télécharger"} »)')
        for j, f in enumerate(todo):
            i = info[f]
            if stopped:
                notread[f] = stopped
                continue
            try:
                d = cached_only(i) if IMAGES == 'skip' else image_data(i)
            except wm.Budget:
                stopped = 'budget'
                log(f'  images : temps écoulé — {n - j} fichiers pas lus (repris la prochaine fois : le cache garde les autres)')
                notread[f] = stopped
                continue
            if d:
                ok, streak = ok + 1, 0
                imgs[f] = [d, i['lic'], i['author'], i['licurl'] if i['licurl'].startswith('http') else '']
            else:
                bad, streak = bad + 1, streak + 1
                imgs[f] = None
                if streak >= IMG_STOP and IMAGES not in ('skip', 'mock'):
                    stopped = 'image'
                    log(f'  images : {streak} échecs d’affilée (le site refuse ?) — arrêt des images de « {key} », {n - j - 1} fichiers pas lus')
            if (j + 1) % 100 == 0 and time.time() - last >= 10 or time.time() - last >= 60 or j + 1 == n:
                last, dt = time.time(), time.time() - t0
                rate = (j + 1) / dt if dt > 0 else 0
                eta = (n - j - 1) / rate / 60 if rate else 0
                hs = ' ; '.join(f'{h} {v["ok"]} lues, {v["cache"]} du cache, {v["fail"]} ratées' for h, v in wm.STATS.items() if h in IMG_HOSTS)
                log(f'  images {key} : {j + 1}/{n} (gardées {ok}, ratées {bad}) — {rate:.2f}/s, reste ≈ {eta:.0f} min, pause {wm.GAP["upload.wikimedia.org"]:.1f} s ; {hs}')
    return notread


def val(b, k):
    return (b.get(k) or {}).get('value', '')


RANK = {'PreferredRank': 'p', 'NormalRank': 'n', 'DeprecatedRank': 'd'}


def rank_of(b):
    """http://wikiba.se/ontology#PreferredRank → « p » ; pas de rang dans la requête → « »"""
    return RANK.get(val(b, 'rank').rsplit('#', 1)[-1], '')


LOST = {'requete': 0, 'budget': 0}   # paquets de noms ratés, éléments pas nommés faute de temps (run_part) : le pack est « partiel »


def run_part(key, cat, q):
    """les réponses d'une partie : une requête, ou (TwoStep) le cœur puis les noms et pays par paquets"""
    if not isinstance(q, TwoStep):
        return wm.sparql(q)
    res = wm.sparql(q.core)
    if q.pre:
        n0 = len(res)
        res = [b for b in res if q.pre(b)]
        log(f'  {key}/{cat} : cœur {n0} réponses, {n0 - len(res)} écartées avant les noms (dates)')
    if q.ccmap:
        for b in res:
            cc = q.ccmap.get(wm.qid(val(b, 'c')))
            if cc and 'cc' not in b:
                b['cc'] = {'type': 'literal', 'value': cc}
    xs = list(dict.fromkeys(val(b, 'x').rsplit('/', 1)[-1] for b in res))
    xs = [x for x in xs if re.match(r'^Q\d+$', x)]
    n = q.chunk
    log(f'  {key}/{cat} : cœur {len(res)} réponses, {len(xs)} éléments — noms et pays en {(len(xs) + n - 1) // n} paquets')
    more, lost = {}, set()
    for i in range(0, len(xs), n):
        t0 = time.time()
        if over_budget():
            lost.update(xs[i:])
            LOST['budget'] += len(xs) - i
            log(f'  {key}/{cat} : temps écoulé — {len(xs) - i} éléments sans nom (laissés de côté)')
            break
        vals = ' '.join('wd:' + x for x in xs[i:i + n])
        enrich = q.enrich if isinstance(q.enrich, (list, tuple)) else [q.enrich]
        try:
            part = wm.sparql(enrich[0].replace('{values}', vals))
        except Exception as e:  # noqa — un paquet raté : ses éléments seulement sont laissés de côté (le pack est « partiel »)
            lost.update(xs[i:i + n])
            LOST['requete'] += 1
            log(f'  {key}/{cat} : noms {i // n + 1} ratés en {time.time() - t0:.0f} s ({str(e)[-160:]}) — {len(xs[i:i + n])} éléments laissés de côté')
            continue
        # les compléments (constructeur, pays, fin…) : chacun sa petite requête ; un raté ne coûte que ce complément (rien d'inventé à la place)
        for extra in enrich[1:]:
            multi = isinstance(extra, tuple)
            try:
                got = wm.sparql((extra[1] if multi else extra).replace('{values}', vals))
            except Exception as e:  # noqa
                log(f'  {key}/{cat} : complément du paquet {i // n + 1} raté ({str(e)[-120:]}) — gardé sans lui')
                continue
            if not multi:
                part += got
                continue
            for b in got:   # toutes les réponses gardées (plusieurs matériaux, régions, points pour un même élément)
                if 'x' in b:
                    more.setdefault(b['x']['value'], {}).setdefault('_multi', []).append(b)
        for b in part:
            m = more.setdefault(b['x']['value'], {})
            for k, v in b.items():
                if k == '_multi':
                    continue
                # un seul code pays (le premier) quand il y en a plusieurs ; une division (P131) qui a un nom passe avant une sans nom (« Q… »)
                if k not in m or (k == 'placeLabel' and re.match(r'^Q\d+$', m[k].get('value', '')) and not re.match(r'^Q\d+$', v.get('value', ''))):
                    m[k] = v
                elif k in ('from', 'to') and wm.year(v.get('value')) is not None:   # plusieurs dates : la plus ancienne (début), la plus récente (fin)
                    y0, y1 = wm.year(m[k].get('value')), wm.year(v.get('value'))
                    if y0 is None or (y1 < y0 if k == 'from' else y1 > y0):
                        m[k] = v
        log(f'  {key}/{cat} : noms {i // n + 1} : {len(part)} réponses en {time.time() - t0:.0f} s')
    out = [{**more.get(b['x']['value'], {}), **b} for b in res if wm.qid(val(b, 'x')) not in lost]
    if q.drop_iso:
        out = [b for b in out if not val(b, 'iso')]
    if q.plus:
        for b in out:
            b['plus'] = {'type': 'json', 'value': q.plus(b.get('_multi') or [], b)}
    if q.keep:
        n0 = len(out)
        out = [b for b in out if q.keep(b)]
        log(f'  {key}/{cat} : {n0 - len(out)} réponses écartées (dates, constructeur)')
    return out


def versions_files():
    """les noms de fichiers Commons de toutes les versions des drapeaux des pays (versions.json livré avec l'app)"""
    try:
        vx = json.load(open(VERSIONS_JSON, encoding='utf-8'))
    except Exception as e:  # noqa
        log(f'  versions.json illisible ({e}) : pas d’images des anciennes versions en plus')
        return []
    return list(dict.fromkeys(str(v[2]).replace('_', ' ').strip() for o in vx.values() if isinstance(o, dict)
                              for v in (o.get('v') or []) if isinstance(v, list) and len(v) > 2 and v[2]))


def build(key, out_dir):
    fam = FAMILIES[key]
    t_fam = time.time()
    rows, seen, skipped = [], {}, {'licence': 0, 'image': 0, 'requete': 0, 'budget': 0}
    LOST.update(requete=0, budget=0)
    nparts = len(fam['parts'])
    for j, (cat, q) in enumerate(fam['parts'], 1):
        if over_budget():
            log(f'  {key}/{cat} ({j}/{nparts}) : temps écoulé — requête pas faite')
            skipped['requete'] += 1
            continue
        t0 = time.time()
        if isinstance(q, CommonsCat):   # 🚘 une catégorie de Commons : des lignes sans élément Wikidata
            try:
                got = run_commons(key, q, cat)
            except Exception as e:  # noqa
                log(f'  {key}/{cat} : {q.cat} ratée ({str(e)[-200:]}) — partie laissée de côté')
                skipped['requete'] += 1
                continue
            for r in got:
                if (r[0], r[7]) not in seen:
                    seen[(r[0], r[7])] = len(rows)
                    rows.append(r)
            continue
        log(f'  {key}/{cat} ({j}/{nparts}) : requête Wikidata…')
        try:
            res = run_part(key, cat, q)
        except Exception as e:  # noqa
            log(f'  {key}/{cat} : requête ratée en {time.time() - t0:.0f} s ({str(e)[-200:]}) — partie laissée de côté')
            skipped['requete'] += 1
            continue
        n0 = len(rows)
        for b in res:
            qid, img = wm.qid(val(b, 'x')), file_of(val(b, 'img'))
            if not re.match(r'^Q\d+$', qid) or not img:
                continue
            name = val(b, 'xLabel')
            if not name or re.match(r'^Q\d+$', name):
                continue
            k = (qid, img)
            fr, to = wm.year(val(b, 'from')), wm.year(val(b, 'to'))
            iso, rk = val(b, 'iso').lower()[:2], rank_of(b)
            per = [fr, to, rk] if rk and (fr is not None or to is not None) else None  # une version datée (déclaration P41)
            if k in seen:
                r = rows[seen[k]]
                if fr is not None and (r[3] is None or fr < r[3]):
                    r[3] = fr
                if to is not None and (r[4] is None or to > r[4]):
                    r[4] = to
                if not r[6] and val(b, 'cc'):
                    r[6] = val(b, 'cc').lower()[:2]
                if not r[9] and iso:
                    r[9] = iso
                if per and per not in r[10]:
                    r[10].append(per)
                continue
            place = val(b, 'placeLabel')
            seen[k] = len(rows)
            # « auto » : la sorte vient de la requête — seulement pour les drapeaux (les automobiles s'appellent aussi « auto » : avant,
            #   tv-vehicles_cars sortait en « ville », la galerie le corrige pour les packs déjà publiés)
            auto = cat == 'auto' and (key == 'flags' or key.startswith('flags_'))
            rows.append([qid, name[:120], (val(b, 'cat') if val(b, 'cat') in ('region', 'ville', 'autre') else 'ville') if auto else cat, fr, to, '' if re.match(r'^Q\d+$', place) else place[:80], val(b, 'cc').lower()[:2], img, val(b, 'xDescription')[:160],
                         iso, [per] if per else []])
            if isinstance((b.get('plus') or {}).get('value'), dict):   # la colonne « plus » (maisons) : seulement quand la famille en a une
                rows[-1].append(b['plus']['value'])
        log(f'  {key}/{cat} : {len(res)} réponses en {time.time() - t0:.0f} s, {len(rows) - n0} lignes nouvelles (en tout {len(rows)})')
    skipped['requete'] += LOST['requete']
    skipped['budget'] += LOST['budget']
    # les versions d'un même fichier, de la plus ancienne à la plus récente
    for r in rows:
        r[10].sort(key=lambda p: (p[0] if p[0] is not None else p[1], p[1] if p[1] is not None else 99999))
    # un drapeau « en usage jusqu'à … » est un drapeau d'autrefois, d'où qu'il vienne
    if key == 'flags' or key.startswith('flags_'):
        for r in rows:
            if r[4] is not None and r[2] != 'historique':
                r[2] = 'historique'
    extra = [f for f in versions_files() if f not in {r[7] for r in rows}] if key == 'flags' else []
    if extra:
        log(f'  {key} : + {len(extra)} fichiers des versions des drapeaux des pays (versions.json), images sans ligne')
    info = commons_info([r[7] for r in rows] + extra)
    ok_rows = [r for r in rows if info.get(r[7]) and lic_ok(info[r[7]]['lic'])]
    no_info = sum(1 for r in rows if not info.get(r[7]))
    late = over_budget()   # l'API de Commons arrêtée faute de temps : les lignes sans réponse ne sont pas « sous droits »
    skipped['licence'] = len(rows) - len(ok_rows) - (no_info if late else 0)
    skipped['budget'] += no_info if late else 0
    ok_extra = [f for f in extra if info.get(f) and lic_ok(info[f]['lic'])]
    log(f'  {key} : {len(ok_rows)}/{len(rows)} lignes de licence libre ({no_info} sans réponse de Commons)' + (f' ; versions : {len(ok_extra)}/{len(extra)}' if extra else ''))
    if any(len(r) > 11 for r in rows):
        for r in rows:
            if len(r) == 11:
                r.append({})
    imgs = {}
    notread = fetch_images(key, [r[7] for r in ok_rows] + ok_extra, info, imgs)
    keep = []
    for r in ok_rows:
        if imgs.get(r[7]):
            keep.append(r)
        else:
            skipped['budget' if notread.get(r[7]) == 'budget' else 'image'] += 1
    used = {r[7] for r in keep} | set(ok_extra)
    imgs = {k: v for k, v in imgs.items() if v and k in used}
    cats = {}
    for r in keep:
        cats[r[2]] = cats.get(r[2], 0) + 1
    meta = {'source': 'Wikidata (données, CC0) ; Wikimedia Commons (images : licence et auteur pour chacune)', 'licence': 'Données CC0 1.0 (Wikidata) ; images domaine public, CC0, CC BY ou CC BY-SA (Wikimedia Commons, voir chaque image)',
            'url': LIC_WD, 'built': wm.today(), 'family': key, 'title': fam['title'],
            'cols': ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'] + (['plus'] if any(len(r) > 11 for r in keep) else []), 'rows': keep, 'imgs': imgs, 'cats': cats, 'skipped': skipped}
    if skipped['budget'] or skipped['requete'] or any(v == 'budget' for v in notread.values()):
        meta['partial'] = True   # pas tout : le temps manquait ou une requête a raté — la prochaine fabrication complète (cache)
    if fam.get('codes'):   # 🚘 les codes de plaque des pays et des subdivisions (Wikidata P395, CC0)
        try:
            meta['codes'] = plate_codes(key) if not over_budget() else []
        except Exception as e:  # noqa
            meta['codes'] = []
            skipped['requete'] += 1
            log(f'  {key} : codes P395 ratés ({str(e)[-200:]})')
        if skipped['requete'] or LOST['budget'] or LOST['requete']:
            meta['partial'] = True
        meta['codes_cols'] = ['code', 'nom', 'pays', 'de', 'a', 'q', 'sorte']
        log(f'  {key} : {len(meta["codes"])} codes de plaque')
    if IMAGES == 'mock':
        meta['mock'] = True
    meta['taille'], meta['thumb'] = TAILLE, THUMB   # petit (120 px) | grand (330 px) : l'app le lit dans le sommaire de la version
    size = wm.write_gz(out_dir, f'tv-{key}{SUFFIX}.json.gz', meta)
    log(f'tv-{key}{SUFFIX} : {len(keep)} images gardées ({len(imgs)} fichiers' + (f', dont {len([f for f in ok_extra if f in imgs])} des versions' if extra else '')
        + f'), {size / 1e6:.1f} Mo, en {(time.time() - t_fam) / 60:.1f} min ; laissées de côté : {skipped}' + (' — PARTIEL' if meta.get('partial') else ''))
    return {'rows': len(keep), 'files': len(imgs), 'mo': round(size / 1e6, 2), 'min': round((time.time() - t_fam) / 60, 1), 'partial': bool(meta.get('partial'))}


def main():
    args = [a for a in sys.argv[1:] if a != '--grand']
    if not args:
        sys.exit('usage : build_galeries.py [--grand] <dossier de sortie> [famille …]  — familles : ' + ', '.join(FAMILIES))
    out, wanted = args[0], [a for a in args[1:] if a != 'tout'] or list(FAMILIES)
    bad = [w for w in wanted if w not in FAMILIES]
    if bad:
        sys.exit('famille inconnue : ' + ', '.join(bad))
    if BUDGET > 0:
        wm.DEADLINE = T0 + BUDGET
    log(f'familles : {" ".join(wanted)} ; temps donné : {f"{BUDGET / 60:.0f} min" if BUDGET else "sans limite"} ; cache : {wm.CACHE} ; '
        f'pause Wikidata {wm.GAP["query.wikidata.org"]:.0f} s, Commons {wm.GAP["commons.wikimedia.org"]:.1f} s, images {wm.GAP["upload.wikimedia.org"]:.1f} s'
        + (f' ; images : {IMAGES}' if IMAGES else '') + f' ; taille : {TAILLE} ({THUMB} px)')
    # la licence de Wikidata, relue au moment de fabriquer (pas en essai hors ligne : TV_FIXTURE)
    if FIX is None:
        wm.licence_check('https://www.wikidata.org/w/index.php?title=Wikidata:Copyright&action=raw', 'Creative Commons CC0 License', '*/*')
    else:
        log(f'essai hors ligne (TV_FIXTURE={FIXTURE}) : aucun appel réseau, images « mock »')
    counts = {}
    for k in wanted:
        log(f'— {k} —')
        try:
            counts[k] = build(k, out)
        except Exception as e:  # noqa
            log(f'raté : {k} ({e})')
    log('Résumé : ' + json.dumps(counts, ensure_ascii=False))
    log('Appels : ' + json.dumps({h: {**v, 'secs': round(v['secs'])} for h, v in wm.STATS.items()}, ensure_ascii=False))
    if not counts:
        sys.exit(1)


if __name__ == '__main__':
    main()
