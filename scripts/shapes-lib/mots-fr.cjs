// Dictionnaire anglais → français des mots des noms d'icônes (Material Design Icons, Phosphor), pour nommer en français
// les formes ajoutées par build.cjs. Les noms anglais restent cherchables (la clé de la forme les garde).
// « mot=traduction » séparés par « | » ; une traduction vide retire le mot du nom (articles, « to », « or »…).
// Les EXPRESSIONS (plusieurs mots anglais reliés par « - ») passent avant les mots seuls.
'use strict';
const EXPR = `
credit-card=carte bancaire|point-of-sale=terminal de paiement|cash-register=caisse enregistreuse|smoke-detector=détecteur de fumée|wall-sconce=applique murale
boom-gate=barrière levante|home-automation=domotique|ceiling-light=plafonnier|ceiling-fan=ventilateur de plafond|floor-lamp=lampadaire|washing-machine=lave-linge|tumble-dryer=sèche-linge
ice-cream=glace|soy-sauce=sauce soja|trash-can=poubelle|treasure-chest=coffre au trésor|martial-arts=arts martiaux|room-service=service en chambre
virtual-reality=réalité virtuelle|augmented-reality=réalité augmentée|question-mark=point d’interrogation|exclamation-mark=point d’exclamation|flying-saucer=soucoupe volante
ping-pong=ping-pong|fire-hydrant=bouche d’incendie|hard-hat=casque de chantier|pine-tree=sapin|cotton-swab=coton-tige|piggy-bank=tirelire|light-switch=interrupteur
ab-testing=test A/B|lava-lamp=lampe à lave|frequently-asked-questions=foire aux questions|mark-as-unread=marquer non lu|two-factor-authentication=double authentification
paper-roll=rouleau de papier|wheel-barrow=brouette|fast-forward=avance rapide|play-pause=lecture pause|skip-next=piste suivante|skip-previous=piste précédente|dock-left=ancré à gauche
dock-right=ancré à droite|dock-bottom=ancré en bas|dock-top=ancré en haut|text-box=zone de texte|check-box=case cochée|map-marker=repère|picture-in-picture=image dans l’image
smart-card=carte à puce|power-plug=prise électrique|power-socket=prise murale|power-standby=veille|sim-card=carte SIM|water-pump=pompe à eau|gas-station=station-service
ev-station=borne de recharge|ev-plug=prise de voiture électrique|car-brake=frein de voiture|seat-belt=ceinture de sécurité|air-conditioner=climatiseur|air-filter=filtre à air
air-purifier=purificateur d’air|air-horn=klaxon|hot-tub=bain à remous|solar-panel=panneau solaire|solar-power=énergie solaire|wind-turbine=éolienne|weight-lifter=haltérophile
weather-sunny=soleil|weather-night=nuit|weather-cloudy=nuageux|weather-rainy=pluie|weather-snowy=neige|weather-windy=vent|weather-lightning=orage|weather-fog=brouillard
weather-hail=grêle|weather-hurricane=ouragan|weather-sunset=coucher de soleil|weather-tornado=tornade|weather-partly=en partie|human-male=homme|human-female=femme
face-man=visage d’homme|face-woman=visage de femme|account-tie=personne en cravate|account-child=enfant|account-group=groupe de personnes|account-multiple=plusieurs personnes
account-supervisor=responsable|hand-back=dos de la main|hand-front=paume|thumbs-up=pouce levé|thumbs-down=pouce baissé|gift-open=cadeau ouvert|gift-card=carte cadeau
sort-ascending=tri croissant|sort-descending=tri décroissant|zip-box=archive zip|file-document=document|file-image=fichier image|file-music=fichier musique|file-video=fichier vidéo
music-note=note de musique|music-box=boîte à musique|music-clef=clé de musique|treble-clef=clé de sol|bass-clef=clé de fa|video-input=entrée vidéo|movie-open=clap ouvert
movie-roll=bobine de film|dots-vertical=trois points debout|dots-horizontal=trois points couchés|dots-grid=grille de points|dots-hexagon=hexagone de points|dots-circle=cercle de points
dots-square=carré de points|dots-triangle=triangle de points|dots-six=six points|dots-nine=neuf points|chevron-double=double chevron|chevron-triple=triple chevron
arrow-u=flèche en U|arrow-collapse=flèches qui se rejoignent|arrow-expand=flèches qui s’écartent|arrow-all=flèches dans tous les sens|car-door=portière|car-key=clé de voiture
car-wash=lavage auto|car-seat=siège auto|bus-school=car scolaire|bus-double-decker=bus à étage|train-car=wagon|subway-variant=métro|ferris-wheel=grande roue
roller-skate=patin à roulettes|ski-water=ski nautique|human-handsup=personne bras levés|human-greeting=personne qui salue|human-wheelchair=personne en fauteuil roulant
food-apple=pomme|food-drumstick=pilon de poulet|food-fork-drink=couverts et boisson|food-turkey=dinde|food-steak=steak|food-croissant=croissant|food-hot-dog=hot-dog
hot-dog=hot-dog|fire-truck=camion de pompiers|fire-extinguisher=extincteur|fire-alert=alerte incendie|fire-circle=feu de camp|smoke-detector=détecteur de fumée
blood-bag=poche de sang|tooth-outline=dent|baby-carriage=landau|baby-bottle=biberon|baby-face=visage de bébé|hair-dryer=sèche-cheveux|razor-double=rasoir double
ring-buoy=bouée|life-buoy=bouée|shopping-cart=caddie|tea-bag=sachet de thé|wine-glass=verre de vin|beer-bottle=bouteille de bière|test-tube=éprouvette|bunk-bed=lits superposés
bed-double=lit double|bed-single=lit simple|bed-king=grand lit|bed-queen=lit double|bed-empty=lit vide|sofa-single=fauteuil|table-furniture=table (meuble)|chair-rolling=chaise à roulettes
chair-school=chaise d’école|door-open=porte ouverte|door-closed=porte fermée|window-open=fenêtre ouverte|window-closed=fenêtre fermée|window-shutter=volet|garage-door=porte de garage
table-picnic=table de pique-nique|picnic-table=table de pique-nique|silverware-fork=fourchette|silverware-spoon=cuillère|silverware-fork-knife=couverts|knife-military=couteau militaire
coffee-maker=cafetière|coffee-to-go=café à emporter|kettle-steam=bouilloire fumante|pot-steam=marmite fumante|pot-mix=marmite et cuillère|cup-water=verre d’eau|glass-cocktail=cocktail
glass-mug=chope|glass-wine=verre de vin|glass-flute=flûte|glass-stange=verre à bière|glass-tulip=verre tulipe|bottle-wine=bouteille de vin|bottle-tonic=flacon|bottle-soda=bouteille de soda
white-balance=balance des blancs|one-up=vie en plus|sign-out=déconnexion|sign-in=connexion|letter-case=casse|lock-open=cadenas ouvert|lock-laminated=cadenas plastifié
`;
const MOTS = `
outline=|off=barré|arrow=flèche|plus=plus|box=carré|variant=variante|minus=moins|remove=retirer|file=fichier|circle=rond|alert=alerte|lock=cadenas|multiple=plusieurs|check=coche|text=texte
account=personne|right=droite|left=gauche|battery=batterie|clock=horloge|format=mise en forme|folder=dossier|open=ouvert|down=bas|up=haut|edit=modifier|card=carte|car=voiture|cog=roue dentée
phone=téléphone|marker=repère|vertical=vertical|image=image|star=étoile|search=recherche|calendar=calendrier|network=réseau|cloud=nuage|table=tableau|settings=réglages|horizontal=horizontal
message=message|printer=imprimante|one=un|square=carré|invoice=facture|book=livre|home=maison|clipboard=presse-papiers|play=lecture|database=base de données|wifi=wifi|simple=simple|eye=œil
timer=minuteur|to=|sync=synchroniser|chart=graphique|movie=film|numeric=chiffre|view=vue|credit=crédit|or=ou|filter=filtre|archive=archive|refresh=actualiser|video=vidéo|camera=appareil photo
vector=vecteur|shield=bouclier|lightbulb=ampoule|align=aligner|pos=de caisse|bottom=bas|comment=commentaire|slash=barre oblique|many=plusieurs|top=haut|map=carte|strength=force|relation=relation
music=musique|keyboard=clavier|bold=épais|charging=en charge|tag=étiquette|wireless=sans fil|heart=cœur|currency=monnaie|email=courriel|sort=tri|bell=cloche|note=note|bluetooth=bluetooth
cellphone=téléphone portable|number=nombre|key=clé|briefcase=mallette|code=code|power=marche|cancel=annuler|question=question|send=envoyer|percent=pour cent|zero=zéro|content=contenu|water=eau
receipt=ticket de caisse|light=lumière|list=liste|robot=robot|download=télécharger|upload=envoyer en ligne|link=lien|cookie=biscuit|head=tête|store=magasin|fast=rapide|checkbox=case à cocher
monitor=écran|speaker=haut-parleur|select=sélection|save=enregistrer|pencil=crayon|hand=main|center=centre|auto=auto|bookmark=marque-page|chevron=chevron|flask=fiole|gamepad=manette
signal=signal|switch=interrupteur|application=application|in=dans|empty=vide|gate=portail|border=bordure|pause=pause|tooltip=infobulle|train=train|rotate=tourner|information=information
close=fermer|gesture=geste|emoticon=émoticône|fridge=réfrigérateur|mouse=souris|selection=sélection|badge=badge|all=tout|axis=axe|x=x|on=allumé|document=document|cards=cartes|line=trait
chat=discussion|time=heure|flash=flash|delete=supprimer|flag=drapeau|page=page|thermometer=thermomètre|cursor=curseur|dice=dé|dots=points|cash=argent liquide|equal=égal|forward=avant
thin=fin|closed=fermé|four=quatre|timeline=frise|floor=étage|source=source|sticker=autocollant|high=haut|medium=moyen|three=trois|round=rond|ascending=croissant|descending=décroissant
3d=3D|truck=camion|point=point|wrench=clé à molette|airplane=avion|alarm=alarme|stop=arrêt|slice=part|swap=échanger|size=taille|hexagon=hexagone|split=partagé|beaker=bécher|blank=vierge
seat=siège|cart=chariot|fan=ventilateur|sound=son|move=déplacer|earth=Terre|plug=prise|progress=progression|puzzle=puzzle|export=exporter|import=importer|u=U|transfer=transfert|scan=scanner
basket=panier|low=bas|points=points|playing=à jouer|screen=écran|header=en-tête|inbox=boîte de réception|layers=calques|notebook=carnet|panorama=panorama|only=seul|web=web|server=serveur
set=ensemble|television=télévision|expand=agrandir|bag=sac|bank=banque|bug=insecte|bus=bus|electric=électrique|bulleted=à puces|lamp=lampe|wave=vague|window=fenêtre|menu=menu|letter=lettre
magnify=loupe|microphone=micro|package=colis|skip=sauter|volume=volume|alphabetical=alphabétique|angle=angle|out=dehors|none=aucun|marked=marqué|two=deux|than=que|click=clic|focus=mise au point
group=groupe|cell=cellule|full=plein|share=partager|pail=seau|pan=déplacer|picture=image|of=|socket=prise|sun=soleil|storefront=devanture|toy=jouet|brick=brique|tray=plateau|octagram=étoile à huit branches
collapse=réduire|drop=goutte|boom=bras|brightness=luminosité|end=fin|sign=panneau|brake=frein|less=moins|not=pas|triangle=triangle|food=nourriture|rotation=rotation|tap=toucher|swipe=balayer
led=LED|math=maths|office=bureau|building=immeuble|projector=projecteur|shape=forme|smoke=fumée|detector=détecteur|wall=mur|sconce=applique|access=accès|distribute=répartir|brackets=crochets
front=devant|audio=audio|input=entrée|start=début|flip=retourner|matrix=matrice|door=porte|chili=piment|comma=virgule|tower=tour|drag=glisser|passenger=passager|industrial=industriel|gas=gaz
definition=définition|tab=onglet|dashboard=tableau de bord|motion=mouvement|flat=plat|order=ordre|bool=booléen|pin=épingle|playlist=liste de lecture|nozzle=buse|toggle=bascule|h=h|back=arrière
data=données|cast=diffusion|dock=ancrer|underline=souligné|six=six|crop=recadrer|cube=cube|wrap=retour à la ligne|glass=verre|grid=grille|snowflake=flocon|help=aide|human=personne|label=étiquette
smart=intelligent|reply=répondre|layout=disposition|next=suivant|rewind=retour rapide|vacuum=aspirateur|sim=carte SIM|branch=branche|commit=validation|surround=surround|column=colonne|device=appareil
user=utilisateur|air=air|rhombus=losange|braces=accolades|arrange=disposer|attachment=pièce jointe|z=z|backspace=effacement arrière|restore=restaurer|bed=lit|sleep=sommeil|blinds=store|color=couleur
classic=classique|temperature=température|nfc=NFC|shimmer=éclat|processing=en cours|half=moitié|eight=huit|five=cinq|coffee=café|compare=comparer|controller=manette|default=par défaut|decimal=décimale
decrease=diminuer|increase=augmenter|tank=réservoir|eject=éjecter|elevator=ascenseur|ev=électrique|eyedropper=pipette|fire=feu|pound=livre|form=formulaire|forum=forum|garage=garage|station=station
kettle=bouilloire|newspaper=journal|paperclip=trombone|passport=passeport|pen=stylo|pipe=tuyau|qrcode=code QR|ray=rayon|router=routeur|machine=machine|usb=USB|vibrate=vibreur|watch=montre|weather=météo
git=git|apple=pomme|control=contrôle|array=tableau|parentheses=parenthèses|clockwise=sens horaire|counterclockwise=sens antihoraire|y=y|personal=personnel|diamond=diamant|week=semaine|speed=vitesse
scatter=nuage de points|triple=triple|nine=neuf|seven=sept|block=bloc|greater=plus grand|step=pas|diving=plongée|ellipse=ellipse|zip=zip|textbox=zone de texte|columns=colonnes|mobile=mobile
large=grand|hamburger=hamburger|port=port|pump=pompe|lightning=éclair|small=petit|slab=dalle|lan=réseau local|mailbox=boîte aux lettres|more=plus|resize=redimensionner|mower=tondeuse|dotted=pointillé
previous=précédent|incoming=entrant|outgoing=sortant|remote=télécommande|rounded=arrondi|rss=RSS|row=rangée|tablet=tablette|thermostat=thermostat|polyline=ligne brisée|details=détails|voice=voix
decagram=étoile à dix branches|animation=animation|variable=variable|backward=arrière|reality=réalité|reverse=inverse|bike=vélo|blur=flou|radius=rayon|bottle=bouteille|bullhorn=porte-voix|button=bouton
metering=mesure|level=niveau|connected=connecté|club=trèfle|spade=pique|case=boîtier|curve=courbe|plot=tracé|chip=puce|opacity=opacité|octagon=octogone|tags=étiquettes|helper=aide|console=console
contactless=sans contact|payment=paiement|desktop=ordinateur de bureau|track=piste|ethernet=ethernet|face=visage|excel=tableur|hidden=caché|powerpoint=présentation|word=mot|fit=ajuster|float=flottant
spacing=espacement|weight=poids|fuse=fusible|gauge=jauge|double=double|globe=globe|headphones=casque audio|heat=chaleur|oil=huile|white=blanc|ip=IP|return=retour|rows=rangées|cfl=fluocompacte
tube=tube|log=journal|meter=compteur|sidebar=barre latérale|paper=papier|valve=vanne|radioactive=radioactif|rename=renommer|repeat=répéter|security=sécurité|shopping=courses|cellular=cellulaire
smoking=fumeur|solar=solaire|local=local|subtitles=sous-titres|syllabary=syllabaire|drive=disque|ticket=billet|tune=réglage|unfold=déplier|wallet=portefeuille|webcam=webcam|wind=vent|shutter=obturateur
dashed=tirets|funnel=entonnoir|stack=pile|tie=cravate|alphabet=alphabet|caps=majuscules|shift=majuscule|ballot=bulletin de vote|barcode=code-barres|negative=négatif|unknown=inconnu|ring=anneau
pedal=pédale|soda=soda|broadcast=diffusion|brush=pinceau|cable=câble|missed=manqué|spot=spot|rear=arrière|lights=lumières|refund=remboursement|ceiling=plafond|bar=barre|donut=anneau|pie=camembert
checkerboard=damier|maker=machine|go=aller|compass=boussole|contain=contenir|contrast=contraste|cpu=processeur|debug=débogage|diameter=diamètre|scuba=plongée|domain=domaine|earbuds=écouteurs
confused=perplexe|dead=mort|engine=moteur|equalizer=égaliseur|escalator=escalator|exit=sortie|app=application|find=chercher|replace=remplacer|filmstrip=pellicule|torchiere=lampadaire|field=champ
font=police|indent=retrait|height=hauteur|break=saut|pilcrow=pied-de-mouche|strikethrough=barré|wrapping=habillage|function=fonction|generator=générateur|ghost=fantôme|gift=cadeau|gradient=dégradé
harddisk=disque dur|headset=casque micro|a=A|bolt=boulon|area=aire|broken=cassé|incognito=incognito|symbol=symbole|laptop=ordinateur portable|leaf=feuille|leak=fuite|strip=bande|memory=mémoire|sd=SD
moped=mobylette|sphere=sphère|perspective=perspective|paused=en pause|quality=qualité|disabled=désactivé|radio=radio|radiobox=bouton radio|record=enregistrer|restart=redémarrer|roller=rouleau|sack=sac
screw=vis|script=script|legroom=place pour les jambes|seed=graine|merge=fusionner|polygon=polygone|rectangle=rectangle|shuffle=lecture aléatoire|direction=direction|distance=distance|standard=standard
ball=balle|tilde=tilde|flatbed=à plat|hopper=trémie|transit=transport|transmission=transmission|c=C|difference=différence|compact=compact|boiler=chaudière|cloudy=nuageux|balance=balance|wiper=essuie-glace
equals=égal|warning=avertissement|gps=GPS|intersect=intersection|smiley=smiley|magnifying=grossissant|subset=sous-ensemble|superset=sur-ensemble|seal=sceau|spinner=chargement|ab=AB|abugida=abugida
convert=convertir|reactivate=réactiver|supervisor=responsable|adjust=ajuster|advertisements=publicités|humidifier=humidificateur|purifier=purificateur|panel=panneau|alien=extraterrestre|inclusive=compris
antenna=antenne|api=API|command=commande|option=option|approximately=environ|apps=applications|bring=amener|decision=décision|asterisk=astérisque|fix=fixer|mode=mode|info=info|baby=bébé|carry=porter
suitcase=valise|recount=recompter|baseball=baseball|positive=positif|connect=connecter|bomb=bombe|inside=dedans|style=style|bowl=bol|mix=mélanger|shadow=ombre|articulated=articulé|covered=couvert
pointer=pointeur|calculator=calculatrice|multiselect=sélection multiple|begin=début|enhance=améliorer|retake=reprendre|candy=bonbon|hold=attente|parking=parking|coolant=liquide de refroidissement
defrost=dégivrage|heater=chauffage|pattern=motif|windshield=pare-brise|mail=courrier|cctv=vidéosurveillance|screenshot=capture d’écran|charity=don|areaspline=aires courbes|stacked=empilé|sankey=Sankey
checkbook=chéquier|intermediate=intermédiaire|cigar=cigare|flow=flux|eleven=onze|ten=dix|caption=légende|print=imprimer|string=chaîne|connection=connexion|cut=couper|copyleft=copyleft|bit=bit
landscape=paysage|portrait=portrait|crosshairs=viseur|cup=tasse|btc=bitcoin|cny=yuan|eth=ether|krw=won|kzt=tenge|ngn=naira|current=courant|curtains=rideaux|cylinder=cylindre|death=mort|over=sur
forever=pour toujours|sweep=balayage|desk=bureau|devices=appareils|d10=d10|d12=d12|d4=d4|d6=d6|d8=d8|dishwasher=lave-vaisselle|dns=DNS|drawing=dessin|egg=œuf|frown=moue|poop=crotte|tongue=langue
expansion=extension|exponent=exposant|man=homme|recognition=reconnaissance|feature=fonction|cad=DAO|delimited=délimité|gif=GIF|jpg=JPG|png=PNG|presentation=présentation|undo=annuler|xml=XML
hydrant=borne d’incendie|flashlight=lampe torche|dual=double|drumstick=pilon|password=mot de passe|justify=justifier|middle=milieu|annotation=annotation|clear=effacer|italic=italique|lower=bas
with=avec|checks=coches|paragraph=paragraphe|subscript=indice|superscript=exposant|fruit=fruit|furigana=furigana|use=utiliser|mug=mug|kart=kart|golf=golf|cycle=cycle|pointing=qui montre
hdmi=HDMI|hdr=HDR|b=B|l=L|hook=crochet|hours=heures|hub=concentrateur|capacity=capacité|hvac=climatisation|hydraulic=hydraulique|strong=fort|drama=théâtre|circuit=circuit|space=espace
disconnect=déconnecter|land=terre|lasso=lasso|flood=inondation|spiral=spirale|fluorescent=fluorescent|night=nuit|location=lieu|lotion=lotion|magazine=magazine|integral=intégrale|norm=norme
middleware=intergiciel|mixed=mixte|molecule=molécule|sensor=capteur|motorbike=moto|scroll=parchemin|mushroom=champignon|accidental=altération|sharp=dièse|quarter=noire|sixteenth=double croche
navigation=navigation|new=nouveau|game=jeu|notification=notification|octahedron=octaèdre|orbit=orbite|first=premier|last=dernier|footer=pied de page|palette=palette|wide=large|roll=rouleau|paw=patte
peanut=cacahuète|dial=cadran|hangup=raccrocher|talk=parler|pi=pi|sale=soldes|pot=marmite|priority=priorité|propane=propane|publish=publier|queue=file d’attente|radiator=radiateur|raw=brut|vertex=sommet
reflect=refléter|scale=balance|tv=télé|reorder=réordonner|once=une fois|resistor=résistance|angry=en colère|excited=excité|happy=heureux|love=amour|shade=ombre|skate=patin|room=pièce|service=service
satellite=satellite|sawtooth=dents de scie|scent=parfum|extra=extra|normal=normal|recline=incliner|segment=segment|inverse=inversé|moon=lune|hspa=HSPA|silverware=couverts|skew=incliner|skull=crâne
reader=lecteur|social=social|pull=tirer|repository=dépôt|speedometer=compteur de vitesse|spotlight=projecteur|sprinkler=arroseur|root=racine|stretch=étirer|katakana=katakana|after=après|before=avant
headers=en-têtes|target=cible|test=test|texture=texture|probe=sonde|toaster=grille-pain|trackpad=pavé tactile|centerbeam=lumière centrale|container=conteneur|gondola=télécabine|transcribe=transcrire
transition=transition|translate=traduire|road=route|tumble=tambour|dryer=sèche-linge|umbrella=parapluie|vanish=disparaître|bezier=Bézier|intersection=intersection|union=union|agenda=agenda
carousel=carrousel|comfy=confortable|day=jour|gallery=galerie|module=module|parallel=parallèle|quilt=mosaïque|sequential=séquentiel|stream=flux|virtual=virtuel|virus=virus|voicemail=messagerie vocale
washing=lavage|waveform=forme d’onde|waves=vagues|moonset=coucher de lune|widgets=widgets|turbine=turbine|wash=laver|arrows=flèches|teardrop=larme|chats=discussions|cigarette=cigarette|copy=copier
corners=coins|dollar=dollar|dot=point|exclude=exclure|faders=curseurs|hard=dur|hash=dièse|straight=droit|lego=briques|laminated=plastifié|member=membre|push=pousser|scribble=gribouillis|sliders=réglettes
proper=propre|subtract=soustraire|terminal=terminal|t=T|unite=unir|gear=engrenage|testing=test|devanagari=dévanagari|thai=thaï|child=enfant|injury=blessure|school=école|horn=klaxon|airbag=airbag
snooze=répéter l’alarme|alpha=lettre|aurebesh=aurebesh|piqad=piqad|tengwar=tengwar|altimeter=altimètre|amplifier=amplificateur|acute=aigu|obtuse=obtus|arm=bras|flex=fléchi|oscillating=oscillant
projectile=projectile|artboard=plan de travail|aspect=proportions|ratio=rapport|assistant=assistant|atm=distributeur de billets|atom=atome|rca=RCA|stereo=stéréo|minijack=mini-jack|xlr=XLR
augmented=augmentée|autorenew=renouvellement auto|av=AV|buggy=buggy|carriage=landau|backburger=menu retour|backup=sauvegarde|barley=orge|barrel=tonneau|bash=bash|fill=remplir|unfill=vider
basketball=basket-ball|hoop=panier|bathtub=baignoire|king=roi|queen=reine|single=simple|beehive=ruche|beta=bêta|betamax=bétamax|biathlon=biathlon|clipless=automatique|mountain=montagne|bio=bio
blender=mixeur|linear=linéaire|radial=radial|outside=dehors|tonic=tonique|cutter=cutter|buffet=buffet|bulkhead=cloison|bullet=puce|bunk=superposé|uncovered=découvert|month=mois|range=plage|today=aujourd’hui
weekend=week-end|call=appel|camcorder=caméscope|burst=rafale|gopro=caméra sport|partial=partiel|party=fête|cannabis=chanvre|abs=ABS|fluid=liquide|pressure=pression|retarder=ralentisseur|worn=usé
linings=garnitures|clutch=embrayage|cruise=régulateur|emergency=urgence|esp=ESP|lifted=relevé|pickup=pick-up|dimmed=atténué|fog=brouillard|cooler=glacière|limiter=limiteur|tire=pneu|traction=adhérence
turbocharger=turbo|carabiner=mousqueton|sensitive=sensible|alt=alt|education=éducation|basic=simple|arc=arc|cumulative=cumulé|bubble=bulle|gantt=Gantt|histogram=histogramme|multiline=multiligne
ppf=PPF|hexbin=hexagones|waterfall=cascade|cheese=fromage|chemical=chimique|weapon=arme|hot=chaud|mild=doux|pulse=pouls|clippy=trombone|digital=numérique|twelve=douze|coach=autocar|json=JSON|cogs=engrenages
collage=collage|quote=citation|cone=cône|consolidate=consolider|contacts=contacts|duplicate=dupliquer|paste=coller|corn=maïs|cosine=cosinus|counter=compteur|countertop=plan de travail|cow=vache
cradle=berceau|creation=création|free=libre|unfolded=déplié|cupboard=placard|bdt=taka|brl=réal|eur=euro|ils=shekel|mnt=tugrik|php=peso|rial=rial|rupee=roupie|thb=baht|try=livre turque|twd=dollar de Taïwan
uah=hryvnia|usd=dollar|ac=alternatif|dc=continu|dance=danse|pole=poteau|deathly=reliques|hallows=de la mort|into=dans|delta=delta|developer=développeur|board=carte|dialpad=clavier téléphonique|d20=d20
dip=interrupteur DIP|disc=disque|diversify=diversifier|flippers=palmes|helmet=casque|division=division|dome=dôme|sliding=coulissant|doorbell=sonnette|dresser=commode|elevation=élévation|decline=descente
mark=marque|as=comme|unread=non lu|cool=cool|devil=diable|lol=mort de rire|sick=malade|epsilon=epsilon|eraser=gomme|et=et|ccs1=CCS1|ccs2=CCS2|chademo=CHAdeMO|tesla=Tesla|type1=type 1|type2=type 2
exclamation=exclamation|thick=épais|agent=agent|woman=femme|faucet=robinet|pdf=PDF|finance=finance|fingerprint=empreinte digitale|firewire=FireWire|firework=feu d’artifice|fish=poisson|flare=fusée éclairante
red=rouge|plan=plan|floppy=disquette|steak=steak|takeout=à emporter|football=football|australian=australien|dropdown=liste déroulante|textarea=zone de texte|highlight=surligner|upper=haut|ends=finit
matches=correspond|starts=commence|type=type|numbered=numéroté|rtl=droite à gauche|overline=surligné|section=section|clip=pince|overflow=débordement|title=titre|wavy=ondulé|inline=en ligne|tight=serré
forwardburger=menu avant|fraction=fraction|frequently=souvent|asked=posées|questions=questions|cherries=cerises|citrus=agrume|fuel=carburant|fullscreen=plein écran|blade=lame|gamma=gamma|burner=brûleur
and=et|buffer=tampon|nand=NON-ET|nor=NON-OU|xnor=NON-OU exclusif|xor=OU exclusif|gender=genre|transgender=transgenre|portable=portable|stationary=fixe|pinch=pincer|spread=écarter|cocktail=cocktail
stange=chope|tee=tee|grain=grain|grease=graisse|grill=gril|guitar=guitare|pick=médiator|hail=grêle|clap=applaudir|coin=pièce|extended=étendu|peace=paix|hazard=danger|heating=chauffage|coil=bobine
hexadecimal=hexadécimal|hockey=hockey|puck=palet|hololens=casque de réalité mixte|analytics=statistiques|automation=automatisme|g=G|silo=silo|hubspot=hubspot|dolly=diable|greeting=salut|proximity=proximité
male=homme|hydrogen=hydrogène|ice=glace|cream=crème|identifier=identifiant|ideogram=idéogramme|cjk=CJK|black=noir|weak=faible|frames=cadres|tilt=inclinaison|actual=réel|induction=induction|integrated=intégré
invert=inverser|colors=couleurs|ipod=baladeur|kabaddi=kabaddi|pour=verser|steam=vapeur|kettlebell=kettlebell|chain=chaîne|change=changer|esc=Échap|f1=F1|f10=F10|f11=F11|f12=F12|f2=F2|f3=F3|f4=F4|f5=F5
f6=F6|f7=F7|f8=F8|f9=F9|kitesurfing=kitesurf|klingon=klingon|knob=bouton rotatif|lambda=lambda|lamps=lampes|pending=en attente|plots=parcelles|landslide=glissement de terrain|laser=laser|launch=lancer
lava=lave|maple=érable|recessed=encastré|status=état|loading=chargement|enter=entrer|reset=réinitialiser|locker=casier|login=connexion|logout=déconnexion|loupe=loupe|pistol=pistolet|rifle=fusil|magnet=aimant
margin=marge|cos=cos|sin=sin|tan=tan|medical=médical|cotton=coton|swab=tige|draw=dessiner|metronome=métronome|tick=coche|caret=chevron|fat=gros|bend=courbé|elbow=équerre|cardinal=cardinal|micro=micro|microsoft=microsoft|xbox=xbox|microwave=micro-ondes|midi=MIDI|mini=mini
minidisc=minidisque|mirror=miroir|martial=martial|arts=arts|co=CO|co2=CO2|wheel=roue|multicast=multidiffusion|multimedia=multimédia|multiplication=multiplication|eighth=croche|whole=ronde|rest=silence|nas=NAS
nature=nature|people=personnes|needle=aiguille|nintendo=nintendo|boy=garçon|null=nul|ocr=reconnaissance de texte|offer=offre|outdoor=extérieur|overscan=surbalayage|pac=pac|body=corps|advanced=avancé
swatch=nuancier|fisheye=fisheye|parachute=parachute|patio=terrasse|pentagon=pentagone|ph=pH|voip=téléphonie internet|piano=piano|pill=pilule|pine=pin|tree=arbre|pinwheel=moulinet|disconnected=déconnecté
piston=piston|protected=protégé|pocket=poche|podcast=podcast|pokeball=balle|poll=sondage|pool=piscine|au=AU|ch=CH|de=DE|eu=UE|fr=FR|it=IT|jp=JP|uk=UK|us=US|standby=veille|powershell=powershell
professional=professionnel|protocol=protocole|pyramid=pyramide|quadcopter=drone|racquetball=racquetball|radar=radar|am=AM|indeterminate=indéterminé|radiology=radiologie|railroad=chemin de fer|raspberry=framboise
read=lire|rec=enr|regex=expression régulière|reiterate=réitérer|relative=relatif|reload=recharger|reminder=rappel|nodes=nœuds|responsive=adaptatif|rickshaw=pousse-pousse|rollerblade=roller|rolodex=fichier rotatif
corner=coin|routes=itinéraires|safe=coffre-fort|uplink=liaison montante|sausage=saucisse|scanner=scanner|scoreboard=tableau des scores|lag=retard|angled=en biais|individual=individuel|suite=suite|reduced=réduit
place=place|serial=série|shaker=salière|oval=ovale|shark=requin|shipping=expédition|pallet=palette|shovel=pelle|shower=douche|shredder=destructeur de documents|sigma=sigma|language=langue|2g=2G|3g=3G|4g=4G|5g=5G
signature=signature|clean=propre|sine=sinus|m=M|s=S|xl=XL|xs=XS|xxl=XXL|xxs=XXS|xxxl=XXXL|crossbones=tibias croisés|slope=pente|downhill=descente|slot=fente|smog=smog|meters=mètres|feet=pieds|solid=plein
soundbar=barre de son|soy=soja|sauce=sauce|spa=spa|invaders=envahisseurs|slow=lent|spellcheck=orthographe|beam=faisceau|squeegee=raclette|ssh=SSH|stairs=escalier|state=état|steering=direction|emoji=émoji
stool=tabouret|strategy=stratégie|subway=métro|hangul=hangeul|hiragana=hiragana|halfwidth=demi-chasse|unselected=non sélectionné|chair=chaise|width=largeur|cells=cellules|contents=sommaire|picnic=pique-nique
pivot=pivot|faces=visages|tape=ruban|ambient=ambiant|guide=guide|fahrenheit=Fahrenheit|kelvin=Kelvin|tennis=tennis|short=court|lines=lignes|thumbs=pouces|confirmation=confirmation|timelapse=accéléré
sand=sable|timetable=horaires|oven=four|toothbrush=brosse à dents|toslink=optique|touch=toucher|autorack=porte-voitures|intermodal=conteneur|masked=masqué|trash=poubelle|can=boîte|treasure=trésor|chest=coffre
triforce=triangles|trophy=trophée|cargo=cargo|delivery=livraison|tunnel=tunnel|turnstile=tourniquet|factor=facteur|authentication=authentification|ufo=ovni|ultra=ultra|beach=plage|ungroup=dissocier|update=mise à jour
vanity=coiffeuse|above=au-dessus|below=en dessous|combine=combiner|ba=BA|2d=2D|4k=4K|component=composante|scart=péritel|svideo=S-vidéo|stabilization=stabilisation|headline=gros titre|mute=muet|vote=vote
vpn=VPN|giftcard=carte cadeau|membership=adhésion|wallpaper=fond d’écran|wan=réseau étendu|polo=polo|well=puits|watermark=filigrane|undercurrent=sous-courant|sunny=ensoleillé|webhook=webhook|gram=gramme
kilogram=kilogramme|wheelchair=fauteuil roulant|whistle=sifflet|incandescent=à incandescence|iridescent=irisé|maximize=agrandir|minimize=réduire|yeast=levure|disk=disque|airplay=diffusion|approximate=approximatif
article=article|ny=NY|times=fois|at=à|binary=binaire|biohazard=risque biologique|bounding=englobant|curly=bouclé|browser=navigateur|browsers=navigateurs|droid=robot|polar=polaire|centered=centré|circuitry=circuits
captioning=sous-titrage|computer=ordinateur|copyright=droit d’auteur|transparent=transparent|inr=roupie|jpy=yen|rub=rouble|detective=détective|disco=disco|divide=diviser|drone=drone|ear=oreille|sample=échantillon
fallout=retombées|shelter=abri|cpp=C++|css=CSS|csv=CSV|doc=DOC|html=HTML|ini=INI|js=JS|jsx=JSX|md=MD|ppt=PPT|py=PY|rs=RS|sql=SQL|svg=SVG|ts=TS|tsx=TSX|txt=TXT|vue=VUE|xls=XLS|finn=finn|the=|flying=volant
saucer=soucoupe|k=K|diff=différences|fork=fourchette|request=demande|gitlab=gitlab|logo=logo|grains=grains|graphics=graphisme|deposit=dépôt|withdraw=retrait|drives=disques|highlighter=surligneur|images=images
joystick=manette de jeu|kanban=kanban|p=P|v=V|segments=segments|bullets=puces|dashes=tirets|numbers=nombres|operations=opérations|notches=encoches|nuclear=nucléaire|plant=plante|numpad=pavé numérique
paint=peinture|broad=large|parallelogram=parallélogramme|nib=plume|ping=ping|pong=pong|placeholder=emplacement|plugs=prises|prohibit=interdit|inset=incrusté|qr=QR|radical=racine|screencast=enregistrement d’écran
loop=boucle|background=arrière-plan|foreground=premier plan|angular=angulaire|roof=toit|gap=écart|swatches=nuanciers|tabs=onglets|aa=Aa|outdent=retrait négatif|d=D|toilet=toilettes|trademark=marque déposée
conference=conférence|vignette=vignette|visor=visière
`;
const parse = s => Object.fromEntries(s.trim().split(/[|\n]/).map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }));
module.exports = {EXPR: parse(EXPR), MOTS: parse(MOTS)};
