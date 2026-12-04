# LCNDA — 🐾🌱 Le catalogue des espèces livré avec l'app (lib/especes-catalogue.json) : animaux et plantes qui comptent dans une famille
# (compagnie, ferme, basse-cour, travail, faune et flore communes, potager, verger, céréales et cultures d'autrefois, arbres, fleurs,
# plantes d'intérieur, races et variétés anciennes de France). Lu par lib/especes_animales.php (recherche sans Internet) et par
# scripts/especes/build_pack.py (le pack « photos et aire de répartition », .github/workflows/especes-packs.yml).
#
#   python3 -I scripts/especes/catalogue.py [--check]
#
# Les listes ci-dessous sont écrites à la main (nom latin, nom français, catégorie) ; le numéro Wikidata (Q…) de chacune est
# retrouvé par le service de requêtes de Wikidata (CC0 1.0) : le nom scientifique exact (P225), ou, pour une race ou une variété,
# le nom français exact d'un élément « race » (Q38829) ou « cultivar » (Q4886) / « cépage » (Q10978). Ce qui n'est pas retrouvé
# (ou l'est deux fois) est laissé de côté et dit dans le journal : rien n'est deviné.
# --check : n'écrit rien, dit seulement ce qui serait changé. Requêtes polies (scripts/telech-l/wm.py) : User-Agent descriptif, pause.
import json, os, re, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'telech-l'))
import wm  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'lib', 'especes-catalogue.json')
wm.GAP['query.wikidata.org'] = float(os.environ.get('TL_WDQS_GAP') or 3)

CATS = {
    'animal': [['compagnie', '🏠', 'Animaux de compagnie'], ['ferme', '🐄', 'Animaux de la ferme'], ['basse-cour', '🐓', 'Basse-cour'],
               ['travail', '🐎', 'Races (ferme, chevaux, chiens, chats)'], ['utiles', '🐝', 'Insectes et petites bêtes'], ['sauvage', '🦊', 'Faune sauvage'],
               ['oiseaux', '🐦', 'Oiseaux'], ['eau', '🐟', 'Rivière, mer et mare']],
    'plante': [['potager', '🥕', 'Potager'], ['aromatiques', '🌿', 'Aromatiques'], ['verger', '🍎', 'Verger et vigne'], ['champs', '🌾', 'Champs et cultures d’autrefois'],
               ['arbres', '🌳', 'Arbres et haies'], ['fleurs', '🌸', 'Fleurs du jardin et des champs'], ['interieur', '🪴', 'Plantes d’intérieur'],
               ['varietes', '🏺', 'Variétés anciennes et cépages']],
}

# [nom latin (P225 exact), nom français, catégorie]
ANIMAUX = [
    ['Q144=Canis lupus familiaris', 'chien', 'compagnie'], ['Q146=Felis catus', 'chat', 'compagnie'], ['Q149017=Oryctolagus cuniculus domesticus', 'lapin domestique', 'compagnie'], ['Oryctolagus cuniculus', 'lapin de garenne', 'sauvage'],
    ['Cavia porcellus', 'cochon d’Inde', 'compagnie'], ['Mesocricetus auratus', 'hamster doré', 'compagnie'], ['Meriones unguiculatus', 'gerbille de Mongolie', 'compagnie'],
    ['Chinchilla lanigera', 'chinchilla', 'compagnie'], ['Mustela furo', 'furet', 'compagnie'], ['Melopsittacus undulatus', 'perruche ondulée', 'compagnie'],
    ['Nymphicus hollandicus', 'calopsitte', 'compagnie'], ['Psittacus erithacus', 'perroquet gris du Gabon', 'compagnie'], ['Q253941=Serinus canaria domestica', 'canari', 'compagnie'],
    ['Taeniopygia guttata', 'diamant mandarin', 'compagnie'], ['Carassius auratus', 'poisson rouge', 'compagnie'], ['Testudo hermanni', 'tortue d’Hermann', 'compagnie'],
    ['Rattus norvegicus', 'rat brun', 'compagnie'], ['Mus musculus', 'souris grise', 'compagnie'],
    ['Q830=Bos taurus', 'vache', 'ferme'], ['Q7368=Ovis aries', 'mouton', 'ferme'], ['Q2934=Capra hircus', 'chèvre', 'ferme'], ['Q787=Sus scrofa domesticus', 'porc', 'ferme'],
    ['Q726=Equus ferus caballus', 'cheval', 'ferme'], ['Q19707=Equus africanus asinus', 'âne', 'ferme'], ['Q41692=', 'mulet', 'ferme'],
    ['Bubalus bubalis', 'buffle domestique', 'ferme'], ['Lama glama', 'lama', 'ferme'], ['Vicugna pacos', 'alpaga', 'ferme'],
    ['Q780=Gallus gallus domesticus', 'poule', 'basse-cour'], ['Q742292=Anas platyrhynchos domesticus', 'canard domestique', 'basse-cour'], ['Q255503=Anser anser domesticus', 'oie domestique', 'basse-cour'],
    ['Q848706=Meleagris gallopavo domesticus', 'dindon', 'basse-cour'], ['Numida meleagris', 'pintade', 'basse-cour'], ['Q204179=Columba livia domestica', 'pigeon domestique', 'basse-cour'],
    ['Coturnix coturnix', 'caille des blés', 'basse-cour'], ['Cairina moschata', 'canard de Barbarie', 'basse-cour'], ['Pavo cristatus', 'paon bleu', 'basse-cour'],
    ['Apis mellifera', 'abeille domestique', 'utiles'], ['Bombyx mori', 'ver à soie', 'utiles'], ['Bombus terrestris', 'bourdon terrestre', 'utiles'],
    ['Coccinella septempunctata', 'coccinelle à sept points', 'utiles'], ['Lumbricus terrestris', 'lombric', 'utiles'], ['Vespa crabro', 'frelon européen', 'utiles'],
    ['Lucanus cervus', 'lucane cerf-volant', 'utiles'], ['Papilio machaon', 'machaon', 'utiles'], ['Helix pomatia', 'escargot de Bourgogne', 'utiles'],
    ['Melolontha melolontha', 'hanneton commun', 'utiles'], ['Leptinotarsa decemlineata', 'doryphore', 'utiles'], ['Daktulosphaira vitifoliae', 'phylloxéra', 'utiles'],
    ['Vulpes vulpes', 'renard roux', 'sauvage'], ['Capreolus capreolus', 'chevreuil', 'sauvage'], ['Cervus elaphus', 'cerf élaphe', 'sauvage'], ['Sus scrofa', 'sanglier', 'sauvage'],
    ['Lepus europaeus', 'lièvre d’Europe', 'sauvage'], ['Meles meles', 'blaireau européen', 'sauvage'], ['Erinaceus europaeus', 'hérisson d’Europe', 'sauvage'],
    ['Sciurus vulgaris', 'écureuil roux', 'sauvage'], ['Canis lupus', 'loup gris', 'sauvage'], ['Lynx lynx', 'lynx boréal', 'sauvage'], ['Ursus arctos', 'ours brun', 'sauvage'],
    ['Lutra lutra', 'loutre d’Europe', 'sauvage'], ['Castor fiber', 'castor d’Europe', 'sauvage'], ['Martes foina', 'fouine', 'sauvage'], ['Mustela erminea', 'hermine', 'sauvage'],
    ['Talpa europaea', 'taupe d’Europe', 'sauvage'], ['Rupicapra rupicapra', 'chamois', 'sauvage'], ['Capra ibex', 'bouquetin des Alpes', 'sauvage'], ['Marmota marmota', 'marmotte des Alpes', 'sauvage'],
    ['Pipistrellus pipistrellus', 'pipistrelle commune', 'sauvage'], ['Genetta genetta', 'genette commune', 'sauvage'], ['Felis silvestris', 'chat sauvage', 'sauvage'],
    ['Rattus rattus', 'rat noir', 'sauvage'], ['Vipera aspis', 'vipère aspic', 'sauvage'], ['Natrix helvetica', 'couleuvre helvétique', 'sauvage'],
    ['Lacerta bilineata', 'lézard vert occidental', 'sauvage'], ['Podarcis muralis', 'lézard des murailles', 'sauvage'], ['Emys orbicularis|Emys orbicularis orbicularis', 'cistude d’Europe', 'sauvage'],
    ['Erithacus rubecula', 'rouge-gorge familier', 'oiseaux'], ['Parus major', 'mésange charbonnière', 'oiseaux'], ['Cyanistes caeruleus', 'mésange bleue', 'oiseaux'],
    ['Passer domesticus', 'moineau domestique', 'oiseaux'], ['Turdus merula', 'merle noir', 'oiseaux'], ['Hirundo rustica', 'hirondelle rustique', 'oiseaux'],
    ['Ciconia ciconia', 'cigogne blanche', 'oiseaux'], ['Pica pica', 'pie bavarde', 'oiseaux'], ['Corvus corone', 'corneille noire', 'oiseaux'], ['Sturnus vulgaris', 'étourneau sansonnet', 'oiseaux'],
    ['Columba palumbus', 'pigeon ramier', 'oiseaux'], ['Streptopelia decaocto', 'tourterelle turque', 'oiseaux'], ['Tyto alba', 'effraie des clochers', 'oiseaux'],
    ['Strix aluco', 'chouette hulotte', 'oiseaux'], ['Buteo buteo', 'buse variable', 'oiseaux'], ['Falco tinnunculus', 'faucon crécerelle', 'oiseaux'], ['Ardea cinerea', 'héron cendré', 'oiseaux'],
    ['Cygnus olor', 'cygne tuberculé', 'oiseaux'], ['Phasianus colchicus', 'faisan de Colchide', 'oiseaux'], ['Perdix perdix', 'perdrix grise', 'oiseaux'], ['Alauda arvensis', 'alouette des champs', 'oiseaux'],
    ['Cuculus canorus', 'coucou gris', 'oiseaux'], ['Fringilla coelebs', 'pinson des arbres', 'oiseaux'], ['Carduelis carduelis', 'chardonneret élégant', 'oiseaux'], ['Apus apus', 'martinet noir', 'oiseaux'],
    ['Dendrocopos major', 'pic épeiche', 'oiseaux'], ['Upupa epops', 'huppe fasciée', 'oiseaux'], ['Alcedo atthis', 'martin-pêcheur d’Europe', 'oiseaux'], ['Anas platyrhynchos', 'canard colvert', 'oiseaux'],
    ['Garrulus glandarius', 'geai des chênes', 'oiseaux'], ['Luscinia megarhynchos', 'rossignol philomèle', 'oiseaux'],
    ['Salmo trutta', 'truite commune', 'eau'], ['Salmo salar', 'saumon atlantique', 'eau'], ['Cyprinus carpio', 'carpe commune', 'eau'], ['Esox lucius', 'brochet', 'eau'],
    ['Anguilla anguilla', 'anguille d’Europe', 'eau'], ['Perca fluviatilis', 'perche commune', 'eau'], ['Rutilus rutilus', 'gardon', 'eau'], ['Sander lucioperca', 'sandre', 'eau'],
    ['Silurus glanis', 'silure glane', 'eau'], ['Astacus astacus', 'écrevisse à pattes rouges', 'eau'], ['Rana temporaria', 'grenouille rousse', 'eau'], ['Bufo bufo', 'crapaud commun', 'eau'],
    ['Salamandra salamandra', 'salamandre tachetée', 'eau'], ['Sardina pilchardus', 'sardine', 'eau'], ['Gadus morhua', 'morue de l’Atlantique', 'eau'], ['Clupea harengus', 'hareng', 'eau'],
    ['Thunnus thynnus', 'thon rouge', 'eau'], ['Engraulis encrasicolus', 'anchois commun', 'eau'], ['Mytilus edulis', 'moule commune', 'eau'], ['Ostrea edulis', 'huître plate', 'eau'],
    ['Magallana gigas', 'huître creuse', 'eau'], ['Homarus gammarus', 'homard européen', 'eau'], ['Pecten maximus', 'coquille Saint-Jacques', 'eau'], ['Scomber scombrus', 'maquereau', 'eau'],
]
# [nom français exact (étiquette Wikidata), catégorie, autres étiquettes possibles…] : races (« race », Q38829)
RACES = [
    ['Limousine', 'travail', '@bovin'], ['Charolaise', 'travail'], ['Normande', 'travail'], ['Montbéliarde', 'travail'], ['Salers', 'travail'], ['Aubrac', 'travail'],
    ['Blonde d’Aquitaine', 'travail', "Blonde d'Aquitaine"], ['Bretonne pie noir', 'travail'], ['Gasconne des Pyrénées', 'travail'], ['Vosgienne', 'travail'],
    ['Percheron', 'travail'], ['Boulonnais', 'travail'], ['Comtois', 'travail'], ['Ardennais', 'travail'], ['Trait breton', 'travail', 'Breton'], ['Poitevin mulassier', 'travail'],
    ['Camargue', 'travail'], ['Mérens', 'travail'], ['Pottok', 'travail'], ['Baudet du Poitou', 'travail'], ['Âne du Cotentin', 'travail'], ['Âne de Provence', 'travail'],
    ['Berger des Pyrénées', 'travail'], ['Beauceron', 'travail', 'Berger de Beauce'], ['Briard', 'travail', 'Berger de Brie'], ['Épagneul breton', 'travail'],
    ['Chien de montagne des Pyrénées', 'travail', 'Montagne des Pyrénées'], ['Braque français', 'travail'], ['Dogue de Bordeaux', 'travail'], ['Basset artésien normand', 'travail'],
    ['Griffon vendéen', 'travail'], ['Caniche', 'travail'], ['Berger allemand', 'travail'], ['Labrador retriever', 'travail', 'Labrador'], ['Chartreux', 'travail', '@chat'],
    ['Lacaune', 'travail'], ['Mérinos d’Arles', 'travail', "Mérinos d'Arles"], ['Manech tête rousse', 'travail'], ['Ouessant', 'travail', 'Mouton d’Ouessant'],
    ['Porc gascon', 'travail', 'Noir de Bigorre'], ['Porc de Bayeux', 'travail'], ['Porc blanc de l’Ouest', 'travail', "Porc blanc de l'Ouest"], ['Cul noir limousin', 'travail', 'Porc cul noir limousin'],
    ['Alpine', 'travail', 'Chèvre alpine'], ['Saanen', 'travail', 'Chèvre de Saanen'], ['Poitevine', 'travail', 'Chèvre poitevine'],
    ['Bresse gauloise', 'travail', 'Poule de Bresse'], ['Marans', 'travail'], ['Houdan', 'travail'], ['Faverolles', 'travail'], ['Gauloise dorée', 'travail'], ['La Flèche', 'travail'],
    ['Géant des Flandres', 'travail'], ['Fauve de Bourgogne', 'travail'], ['Oie de Toulouse', 'travail'], ['Canard de Rouen', 'travail'],
]
PLANTES = [
    ['Solanum lycopersicum', 'tomate', 'potager'], ['Solanum tuberosum', 'pomme de terre', 'potager'], ['Daucus carota subsp. sativus', 'carotte', 'potager'],
    ['Allium cepa', 'oignon', 'potager'], ['Allium sativum', 'ail', 'potager'], ['Allium porrum|Allium ampeloprasum', 'poireau', 'potager'],
    ['Phaseolus vulgaris', 'haricot', 'potager'], ['Pisum sativum', 'petit pois', 'potager'], ['Lactuca sativa', 'laitue', 'potager'], ['Brassica oleracea', 'chou', 'potager'],
    ['Cucurbita pepo', 'courgette, citrouille', 'potager'], ['Cucurbita maxima', 'potiron', 'potager'], ['Cucumis sativus', 'concombre', 'potager'], ['Cucumis melo', 'melon', 'potager'],
    ['Beta vulgaris', 'betterave', 'potager'], ['Spinacia oleracea', 'épinard', 'potager'], ['Raphanus sativus', 'radis', 'potager'], ['Capsicum annuum', 'piment, poivron', 'potager'],
    ['Solanum melongena', 'aubergine', 'potager'], ['Cynara cardunculus', 'artichaut, cardon', 'potager'], ['Asparagus officinalis', 'asperge', 'potager'], ['Vicia faba', 'fève', 'potager'],
    ['Lens culinaris', 'lentille', 'potager'], ['Brassica rapa', 'navet', 'potager'], ['Helianthus tuberosus', 'topinambour', 'potager'], ['Fragaria × ananassa|Fragaria ×ananassa', 'fraisier', 'potager'],
    ['Rheum rhabarbarum', 'rhubarbe', 'potager'], ['Cichorium intybus', 'chicorée', 'potager'], ['Pastinaca sativa', 'panais', 'potager'], ['Cicer arietinum', 'pois chiche', 'potager'],
    ['Petroselinum crispum', 'persil', 'aromatiques'], ['Thymus vulgaris', 'thym', 'aromatiques'], ['Salvia rosmarinus', 'romarin', 'aromatiques'], ['Salvia officinalis', 'sauge officinale', 'aromatiques'],
    ['Mentha spicata', 'menthe verte', 'aromatiques'], ['Ocimum basilicum', 'basilic', 'aromatiques'], ['Allium schoenoprasum', 'ciboulette', 'aromatiques'], ['Laurus nobilis', 'laurier-sauce', 'aromatiques'],
    ['Lavandula angustifolia', 'lavande vraie', 'aromatiques'], ['Origanum vulgare', 'origan', 'aromatiques'], ['Anethum graveolens', 'aneth', 'aromatiques'], ['Coriandrum sativum', 'coriandre', 'aromatiques'],
    ['Artemisia dracunculus', 'estragon', 'aromatiques'], ['Melissa officinalis', 'mélisse', 'aromatiques'], ['Levisticum officinale', 'livèche', 'aromatiques'],
    ['Malus domestica', 'pommier', 'verger'], ['Pyrus communis', 'poirier', 'verger'], ['Prunus avium', 'cerisier', 'verger'], ['Prunus cerasus', 'griottier', 'verger'],
    ['Prunus domestica', 'prunier', 'verger'], ['Prunus persica', 'pêcher', 'verger'], ['Prunus armeniaca', 'abricotier', 'verger'], ['Prunus dulcis', 'amandier', 'verger'],
    ['Ficus carica', 'figuier', 'verger'], ['Juglans regia', 'noyer commun', 'verger'], ['Corylus avellana', 'noisetier', 'verger'], ['Castanea sativa', 'châtaignier', 'verger'],
    ['Cydonia oblonga', 'cognassier', 'verger'], ['Mespilus germanica', 'néflier', 'verger'], ['Vitis vinifera', 'vigne', 'verger'], ['Ribes rubrum', 'groseillier rouge', 'verger'],
    ['Ribes nigrum', 'cassissier', 'verger'], ['Ribes uva-crispa', 'groseillier à maquereau', 'verger'], ['Rubus idaeus', 'framboisier', 'verger'], ['Olea europaea', 'olivier', 'verger'],
    ['Q500=Citrus × limon', 'citronnier', 'verger'], ['Q3355098=Citrus × sinensis', 'oranger', 'verger'], ['Diospyros kaki', 'plaqueminier kaki', 'verger'], ['Sambucus nigra', 'sureau noir', 'verger'],
    ['Actinidia deliciosa', 'kiwi', 'verger'], ['Prunus spinosa', 'prunellier', 'verger'],
    ['Triticum aestivum', 'blé tendre', 'champs'], ['Triticum durum', 'blé dur', 'champs'], ['Hordeum vulgare', 'orge', 'champs'], ['Secale cereale', 'seigle', 'champs'], ['Avena sativa', 'avoine', 'champs'],
    ['Zea mays', 'maïs', 'champs'], ['Fagopyrum esculentum', 'sarrasin', 'champs'], ['Oryza sativa', 'riz', 'champs'], ['Brassica napus', 'colza', 'champs'], ['Helianthus annuus', 'tournesol', 'champs'],
    ['Linum usitatissimum', 'lin', 'champs'], ['Cannabis sativa', 'chanvre', 'champs'], ['Medicago sativa', 'luzerne', 'champs'], ['Trifolium pratense', 'trèfle des prés', 'champs'],
    ['Onobrychis viciifolia', 'sainfoin', 'champs'], ['Nicotiana tabacum', 'tabac', 'champs'], ['Humulus lupulus', 'houblon', 'champs'], ['Isatis tinctoria', 'pastel des teinturiers', 'champs'],
    ['Rubia tinctorum', 'garance des teinturiers', 'champs'], ['Crocus sativus', 'safran', 'champs'], ['Morus alba', 'mûrier blanc', 'champs'], ['Panicum miliaceum', 'millet commun', 'champs'],
    ['Quercus robur', 'chêne pédonculé', 'arbres'], ['Quercus petraea', 'chêne sessile', 'arbres'], ['Quercus ilex', 'chêne vert', 'arbres'], ['Quercus suber', 'chêne-liège', 'arbres'],
    ['Fagus sylvatica', 'hêtre', 'arbres'], ['Fraxinus excelsior', 'frêne élevé', 'arbres'], ['Tilia cordata', 'tilleul à petites feuilles', 'arbres'], ['Tilia platyphyllos', 'tilleul à grandes feuilles', 'arbres'],
    ['Platanus × hispanica|Platanus ×hispanica|Platanus × acerifolia', 'platane commun', 'arbres'], ['Ulmus minor', 'orme champêtre', 'arbres'], ['Populus nigra', 'peuplier noir', 'arbres'], ['Salix alba', 'saule blanc', 'arbres'],
    ['Betula pendula', 'bouleau verruqueux', 'arbres'], ['Pinus sylvestris', 'pin sylvestre', 'arbres'], ['Pinus pinaster', 'pin maritime', 'arbres'], ['Abies alba', 'sapin pectiné', 'arbres'],
    ['Picea abies', 'épicéa commun', 'arbres'], ['Larix decidua', 'mélèze d’Europe', 'arbres'], ['Taxus baccata', 'if commun', 'arbres'], ['Acer pseudoplatanus', 'érable sycomore', 'arbres'],
    ['Carpinus betulus', 'charme', 'arbres'], ['Alnus glutinosa', 'aulne glutineux', 'arbres'], ['Robinia pseudoacacia', 'robinier faux-acacia', 'arbres'], ['Aesculus hippocastanum', 'marronnier d’Inde', 'arbres'],
    ['Cedrus libani', 'cèdre du Liban', 'arbres'], ['Sorbus aucuparia', 'sorbier des oiseleurs', 'arbres'], ['Ilex aquifolium', 'houx', 'arbres'], ['Buxus sempervirens', 'buis', 'arbres'],
    ['Ginkgo biloba', 'ginkgo', 'arbres'], ['Magnolia grandiflora', 'magnolia à grandes fleurs', 'arbres'], ['Crataegus monogyna', 'aubépine', 'arbres'], ['Cupressus sempervirens', 'cyprès de Provence', 'arbres'],
    ['Rosa gallica', 'rosier de France', 'fleurs'], ['Rosa canina', 'églantier', 'fleurs'], ['Syringa vulgaris', 'lilas', 'fleurs'], ['Hydrangea macrophylla', 'hortensia', 'fleurs'],
    ['Paeonia lactiflora', 'pivoine', 'fleurs'], ['Lilium candidum', 'lis blanc', 'fleurs'], ['Iris germanica|Iris × germanica|Iris ×germanica', 'iris d’Allemagne', 'fleurs'], ['Narcissus pseudonarcissus', 'jonquille', 'fleurs'],
    ['Tulipa gesneriana', 'tulipe', 'fleurs'], ['Convallaria majalis', 'muguet', 'fleurs'], ['Dianthus caryophyllus', 'œillet', 'fleurs'], ['Q15530181=Chrysanthemum × morifolium', 'chrysanthème', 'fleurs'],
    ['Viola odorata', 'violette odorante', 'fleurs'], ['Calendula officinalis', 'souci officinal', 'fleurs'], ['Tagetes patula', 'œillet d’Inde', 'fleurs'], ['Lathyrus odoratus', 'pois de senteur', 'fleurs'],
    ['Dahlia pinnata', 'dahlia', 'fleurs'], ['Hedera helix', 'lierre', 'fleurs'], ['Wisteria sinensis', 'glycine de Chine', 'fleurs'], ['Jasminum officinale', 'jasmin officinal', 'fleurs'],
    ['Camellia japonica', 'camélia du Japon', 'fleurs'], ['Helleborus niger', 'rose de Noël', 'fleurs'], ['Bellis perennis', 'pâquerette', 'fleurs'], ['Papaver rhoeas', 'coquelicot', 'fleurs'],
    ['Centaurea cyanus', 'bleuet', 'fleurs'], ['Matricaria chamomilla', 'camomille', 'fleurs'], ['Viscum album', 'gui', 'fleurs'], ['Sempervivum tectorum', 'joubarbe des toits', 'fleurs'],
    ['Digitalis purpurea', 'digitale pourpre', 'fleurs'], ['Galanthus nivalis', 'perce-neige', 'fleurs'], ['Taraxacum officinale', 'pissenlit', 'fleurs'], ['Urtica dioica', 'ortie', 'fleurs'],
    ['Pelargonium zonale', 'géranium des fenêtres', 'interieur'], ['Streptocarpus ionanthus', 'violette africaine', 'interieur'], ['Aspidistra elatior', 'aspidistra', 'interieur'],
    ['Chlorophytum comosum', 'plante araignée', 'interieur'], ['Ficus elastica', 'caoutchouc', 'interieur'], ['Ficus benjamina', 'figuier pleureur', 'interieur'], ['Monstera deliciosa', 'monstera', 'interieur'],
    ['Dracaena trifasciata', 'langue de belle-mère', 'interieur'], ['Epipremnum aureum', 'pothos', 'interieur'], ['Clivia miniata', 'clivia', 'interieur'], ['Aloe vera', 'aloès', 'interieur'],
    ['Schlumbergera truncata', 'cactus de Noël', 'interieur'], ['Cyclamen persicum', 'cyclamen de Perse', 'interieur'], ['Spathiphyllum wallisii', 'spathiphyllum', 'interieur'],
    ['Dieffenbachia seguine', 'dieffenbachia', 'interieur'], ['Crassula ovata', 'arbre de jade', 'interieur'], ['Kalanchoe blossfeldiana', 'kalanchoé', 'interieur'],
    ['Euphorbia pulcherrima', 'poinsettia', 'interieur'], ['Nephrolepis exaltata', 'fougère de Boston', 'interieur'], ['Zamioculcas zamiifolia', 'zamioculcas', 'interieur'],
]
# variétés anciennes et cépages : [nom français exact, catégorie, autres étiquettes…] (« cultivar » Q4886 ou « cépage » Q10978 et leurs sous-classes)
VARIETES = [
    ['Reinette clochard', 'varietes'], ['Reine des reinettes', 'varietes'], ['Calville blanc d’hiver', 'varietes', "Calville blanc d'hiver"], ['Belle de Boskoop', 'varietes'],
    ['Api étoilé', 'varietes'], ['Doyenné du comice', 'varietes', 'Doyenné du Comice'], ['Conférence', 'varietes'], ['Louise-Bonne d’Avranches', 'varietes', "Louise-Bonne d'Avranches"],
    ['Williams', 'varietes', 'Williams Bon Chrétien', 'Bon-chrétien Williams'], ['Bigarreau Napoléon', 'varietes'], ['Mirabelle de Nancy', 'varietes'], ['Reine-claude', 'varietes', 'Reine-claude dorée'],
    ['Cœur de bœuf', 'varietes', '@tomate', 'Coeur de boeuf'], ['Noire de Crimée', 'varietes'], ['Marmande', 'varietes'], ['Bintje', 'varietes'], ['Ratte', 'varietes', 'Ratte du Touquet'],
    ['Belle de Fontenay', 'varietes'], ['Charlotte', 'varietes'], ['Pinot noir', 'varietes'], ['Chardonnay', 'varietes'], ['Gamay', 'varietes'], ['Cabernet sauvignon', 'varietes'],
    ['Merlot', 'varietes'], ['Syrah', 'varietes'], ['Grenache', 'varietes'], ['Sauvignon', 'varietes', 'Sauvignon blanc'], ['Chenin', 'varietes', '@cépage', 'Chenin blanc'], ['Riesling', 'varietes'],
    ['Muscadet', 'varietes', 'Melon de Bourgogne'], ['Ugni blanc', 'varietes'], ['Folle blanche', 'varietes'], ['Mourvèdre', 'varietes'], ['Carignan', 'varietes'],
]


def q_taxa(names):
    vals = ' '.join(json.dumps(n) for n in names)
    return (f'SELECT ?x ?n ?fr ?sl WHERE {{ VALUES ?n {{ {vals} }} ?x wdt:P225 ?n . OPTIONAL {{ ?x rdfs:label ?fr FILTER(LANG(?fr) = "fr") }} '
            f'OPTIONAL {{ ?x wikibase:sitelinks ?sl }} }}')


def q_labels(labels, roots):
    vals = ' '.join(json.dumps(n) + '@fr' for n in labels)
    rts = ' '.join('wd:' + r for r in roots)
    return (f'SELECT ?x ?n ?la ?d ?sl WHERE {{ VALUES ?n {{ {vals} }} VALUES ?root {{ {rts} }} ?x rdfs:label ?n . ?x wdt:P31/wdt:P279* ?root . '
            f'OPTIONAL {{ ?x wdt:P171/wdt:P225 ?la }} OPTIONAL {{ ?x schema:description ?d FILTER(LANG(?d) = "fr") }} OPTIONAL {{ ?x wikibase:sitelinks ?sl }} }}')


def fold(t):
    import unicodedata
    t = unicodedata.normalize('NFD', (t or '').lower().replace('’', "'"))
    return ''.join(c for c in t if unicodedata.category(c) != 'Mn')


def variants(lab):
    """« Épagneul breton » : aussi « épagneul breton » (les noms communs sont en minuscules sur Wikidata) et l'apostrophe droite"""
    out = []
    for v in (lab, lab[:1].lower() + lab[1:], lab.lower()):
        for w in (v, v.replace('’', "'")):
            if w not in out:
                out.append(w)
    return out


def best(cands, fr, hint=''):
    """plusieurs éléments pour un même nom : celui dont le nom français (ou la description) dit ce qu'on cherche, sinon le plus connu
    (le plus d'articles dans les Wikipédias) ; à égalité parfaite : rien (pas deviné)"""
    if len(cands) == 1:
        return next(iter(cands))
    f, h = fold(fr), fold(hint)
    if h:
        hit = [q for q, c in cands.items() if h in fold(c.get('d', '')) or h in fold(c.get('fr', ''))]
        if len(hit) == 1:
            return hit[0]
    same = [q for q, c in cands.items() if f and fold(c.get('fr', '')) == f]
    if len(same) == 1:
        return same[0]
    ranked = sorted(cands.items(), key=lambda kv: -kv[1].get('sl', 0))
    if ranked[0][1].get('sl', 0) > ranked[1][1].get('sl', 0):
        return ranked[0][0]
    return None


def check_explicit(rows, kind):
    """les numéros écrits à la main (« Q144=Canis lupus familiaris ») : relus sur Wikidata (nom, description, nombre d'articles) ;
    un numéro inconnu ou peu connu (moins de 10 articles) est laissé de côté"""
    qs = [r[0].split('=', 1)[0] for r in rows if re.match(r'^Q\d+=', r[0])]
    ok = {}
    if qs:
        vals = ' '.join('wd:' + q for q in qs)
        for b in wm.sparql(f'SELECT ?x ?l ?d ?sl WHERE {{ VALUES ?x {{ {vals} }} OPTIONAL {{ ?x rdfs:label ?l FILTER(LANG(?l) = "fr") }} '
                           f'OPTIONAL {{ ?x schema:description ?d FILTER(LANG(?d) = "fr") }} ?x wikibase:sitelinks ?sl }}'):
            q, sl = wm.qid(b['x']['value']), int(b['sl']['value'])
            wm.log(f'  {kind} : {q} = « {(b.get("l") or {}).get("value", "")} » ({(b.get("d") or {}).get("value", "")}, {sl} articles)')
            if sl >= 10:
                ok[q] = True
    for q in qs:
        if q not in ok:
            wm.log(f'  {kind} : {q} inconnu ou peu connu sur Wikidata : laissé de côté')
    return ok


def resolve_taxa(rows, kind):
    """rows : [noms latins (« A|B » : le premier trouvé ; « Q144=Canis lupus familiaris » : numéro écrit à la main, relu), nom français, catégorie]"""
    explicit = check_explicit(rows, kind)
    out, names = [], [n for r in rows if not re.match(r'^Q\d+=', r[0]) for n in r[0].split('|')]
    found = {}
    for i in range(0, len(names), 80):
        for b in wm.sparql(q_taxa(names[i:i + 80])):
            n, q = b['n']['value'], wm.qid(b['x']['value'])
            if re.match(r'^Q\d+$', q):   # (pas un lexème ni une forme)
                c = found.setdefault(n, {}).setdefault(q, {})
                if b.get('fr'):
                    c['fr'] = b['fr']['value']
                c['sl'] = int((b.get('sl') or {}).get('value') or 0)
    seen = set()
    for la_all, fr, cat in rows:
        m = re.match(r'^(Q\d+)=(.*)$', la_all)
        if m:
            if m.group(1) in explicit and m.group(1) not in seen:
                seen.add(m.group(1))
                out.append({'q': m.group(1), 'fr': fr, 'la': m.group(2), 'cat': cat})
            continue
        q, la = None, ''
        for la in la_all.split('|'):
            cands = found.get(la) or {}
            if cands:
                q = best(cands, fr)
                if len(cands) > 1:
                    wm.log(f'  {kind} : {la} → plusieurs éléments {sorted(cands)} : ' + (f'gardé {q} ({cands[q].get("fr", "")}, {cands[q].get("sl", 0)} articles)' if q else 'laissé de côté (pas deviné)'))
                break
        if not q:
            if not any(found.get(x) for x in la_all.split('|')):
                wm.log(f'  {kind} : pas trouvé sur Wikidata : {la_all} ({fr})')
            continue
        if q in seen:
            continue   # deux noms pour le même élément : un seul
        seen.add(q)
        out.append({'q': q, 'fr': fr, 'la': la, 'cat': cat})
    return out


def resolve_labels(rows, kind, roots):
    """rows : [nom français, catégorie, « @indice » (facultatif : un mot de la description, pour départager), autres noms…]"""
    out, want = [], []
    for r in rows:
        for lab in [r[0]] + [x for x in r[2:] if not x.startswith('@')]:
            want += [v for v in variants(lab) if v not in want]
    found = {}
    for i in range(0, len(want), 15):
        for b in wm.sparql(q_labels(want[i:i + 15], roots)):
            n, q = b['n']['value'], wm.qid(b['x']['value'])
            if re.match(r'^Q\d+$', q):
                c = found.setdefault(fold(n), {}).setdefault(q, {'fr': n})
                if b.get('la'):
                    c['la'] = b['la']['value']
                if b.get('d'):
                    c['d'] = b['d']['value']
                c['sl'] = int((b.get('sl') or {}).get('value') or 0)
    seen = set()
    for r in rows:
        hint = next((x[1:] for x in r[2:] if x.startswith('@')), '')
        q = None
        for lab in [r[0]] + [x for x in r[2:] if not x.startswith('@')]:
            cands = found.get(fold(lab)) or {}
            if not cands:
                continue
            q = best(cands, lab, hint)
            if len(cands) > 1:
                wm.log(f'  {kind} : « {lab} » → plusieurs éléments {sorted(cands)} : ' + (f'gardé {q} ({cands[q].get("d", "")})' if q else 'laissé de côté (pas deviné)'))
            if q:
                la = cands[q].get('la', '')
                break
        if not q:
            wm.log(f'  {kind} : pas trouvé (ou ambigu) : {r[0]}')
            continue
        if q in seen:
            continue
        seen.add(q)
        out.append({'q': q, 'fr': r[0], 'la': la, 'cat': r[1], 'sorte': 'race' if kind == 'race' else 'variete'})
    return out


def main():
    check = '--check' in sys.argv
    wm.log('Catalogue des espèces : noms scientifiques et races / variétés → numéros Wikidata (service de requêtes, CC0)')
    animaux = resolve_taxa(ANIMAUX, 'animal') + resolve_labels(RACES, 'race', ['Q38829'])
    plantes = resolve_taxa(PLANTES, 'plante') + resolve_labels(VARIETES, 'variete', ['Q4886', 'Q10978'])
    data = {'about': 'Catalogue des espèces livré avec LCNDA (scripts/especes/catalogue.py) : noms écrits à la main, numéros retrouvés sur Wikidata',
            'built': wm.today(), 'source': 'Wikidata', 'licence': 'CC0 1.0', 'url': 'https://www.wikidata.org/wiki/Wikidata:Licensing',
            'cats': CATS, 'animal': animaux, 'plante': plantes}
    wm.log(f'{len(animaux)} animaux (dont {sum(1 for a in animaux if a.get("sorte"))} races), {len(plantes)} plantes (dont {sum(1 for a in plantes if a.get("sorte"))} variétés)')
    # une espèce par ligne (lisible dans un diff), le reste compact
    head = {k: v for k, v in data.items() if k not in ('animal', 'plante')}
    j = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))  # noqa: E731
    txt = j(head)[:-1] + ',\n' + ',\n'.join(f'"{k}":[\n' + ',\n'.join(j(x) for x in data[k]) + '\n]' for k in ('animal', 'plante')) + '}\n'
    if check:
        try:
            old = json.load(open(OUT, encoding='utf-8'))
        except Exception:  # noqa
            old = {}
        for k in ('animal', 'plante'):
            a = {x['q'] for x in old.get(k, [])}
            b = {x['q'] for x in data[k]}
            wm.log(f'{k} : {len(b - a)} nouveaux, {len(a - b)} disparus')
        return
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(txt)
    wm.log(f'écrit : {os.path.relpath(OUT, ROOT)}')


if __name__ == '__main__':
    main()
