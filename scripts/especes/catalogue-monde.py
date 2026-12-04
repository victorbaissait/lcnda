# LCNDA — 🌍🐾🌱 Le catalogue des espèces DU MONDE (en plus du petit catalogue écrit à la main, lib/especes-catalogue.json) :
# faune sauvage (mammifères, oiseaux, reptiles, amphibiens, poissons, insectes, araignées, crustacés, mollusques, autres invertébrés),
# races domestiques de tous les pays (chiens, chats, chevaux, ânes, bovins, moutons, chèvres, porcs, poules, canards, oies, dindons,
# pigeons, lapins…), plantes (arbres, plantes cultivées, plantes à fleurs, fougères, mousses) et variétés (cultivars, cépages).
# Lu SANS Internet par lib/especes_monde.php (le sélecteur « 🐾 L'espèce » et celui des plantes).
#
#   python3 -I scripts/especes/catalogue-monde.py [--core FICHIER] [--full FICHIER] [--min-sl N]
#     --core : le cœur livré avec l'app (assets/data/especes-monde.json.gz) : les plus connues de chaque groupe (nombre d'articles
#              dans les Wikipédias), plafonnées par groupe (CORE_CAP), toutes les races et variétés ayant un nom français ;
#     --full : le pack facultatif « toutes les espèces » (tv-especes_monde.json.gz : 📦 grands packs, version telech-v-donnees) ;
#     --min-sl : ne pas chercher les espèces de moins de N articles (défaut 3 ; 12 pour un essai rapide du seul cœur).
#
# Source : le service de requêtes officiel de Wikidata (query.wikidata.org, SPARQL), données CC0 1.0
# (https://www.wikidata.org/wiki/Wikidata:Licensing). Rien d'autre. User-Agent descriptif, une requête à la fois, une pause entre deux,
# Retry-After respecté (scripts/telech-l/wm.py) ; les réponses sont gardées dans le cache (TL_RAW) : relancer ne redemande rien.
# Ce qui est gardé : un article dans Wikipédia en français, ou au moins un nom français (différent du nom scientifique).
# Une requête trop lourde (coupée à 60 s par le service) est refaite groupe par groupe (les taxons enfants), jamais forcée.
import gzip, json, os, re, sys, time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'telech-l'))
import wm  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
wm.UA = 'LCNDA-genealogie/1.0 (catalogue especes; https://github.com/victorbaissait/lcnda)' + (
    ('; ' + os.environ['TL_UA_CONTACT'].strip()) if (os.environ.get('TL_UA_CONTACT') or '').strip() else '')
wm.GAP['query.wikidata.org'] = float(os.environ.get('ESP_WDQS_GAP') or 2)
LANGS = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']
SOURCE_URL = 'https://www.wikidata.org/wiki/Wikidata:Licensing'

# groupe → (sorte, icône, nom, racines (taxons), découper d'emblée (trop gros pour une seule requête), plafond du cœur)
GROUPS = {
    'animal': [
        ['mammiferes', '🦊', 'Mammifères', ['Q7377'], False, 3000],
        ['oiseaux', '🐦', 'Oiseaux', ['Q5113'], False, 5000],
        ['reptiles', '🦎', 'Reptiles', ['Q10811'], False, 1800],
        ['amphibiens', '🐸', 'Amphibiens', ['Q10908'], False, 1400],
        ['poissons', '🐟', 'Poissons', ['Q127282', 'Q25371', 'Q168422', 'Q59166', 'Q261485', 'Q15100334'], False, 3500],
        ['insectes', '🐝', 'Insectes', ['Q1390'], True, 3500],
        ['araignees', '🕷', 'Araignées, scorpions, acariens', ['Q1358'], False, 700],
        ['crustaces', '🦀', 'Crustacés', ['Q25364'], False, 700],
        ['mollusques', '🐌', 'Mollusques', ['Q25326'], False, 1300],
        ['invertebres', '🪱', 'Vers, oursins, méduses, éponges…', ['Q25522', 'Q25823', 'Q44631', 'Q25441', 'Q18960'], False, 700],
        ['races', '🐕', 'Races domestiques', [], False, 0],
    ],
    'plante': [
        ['arbres', '🌳', 'Arbres et conifères', ['Q133712'], False, 2500],
        ['cultivees', '🥕', 'Plantes cultivées et utiles', [], False, 2500],
        ['fleurs', '🌸', 'Plantes à fleurs et herbes', ['Q25314'], True, 9000],
        ['fougeres', '🌿', 'Fougères', ['Q373615'], False, 500],
        ['mousses', '🍀', 'Mousses', ['Q25347'], False, 250],
        ['varietes', '🍎', 'Variétés et cépages', [], False, 0],
    ],
}
# races : la classe Wikidata (« race de chien »…) → l'espèce (nom français court, mot de recherche)
BREED_SP = {'Q39367': 'chien', 'Q43577': 'chat', 'Q1160573': 'cheval', 'Q61901018': 'âne', 'Q12045585': 'bovin', 'Q21521438': 'bovin',
            'Q15622363': 'mouton', 'Q15622387': 'chèvre', 'Q18786396': 'porc', 'Q15304943': 'poule', 'Q110536225': 'canard',
            'Q59453852': 'oie', 'Q110529992': 'dindon', 'Q15623573': 'pigeon', 'Q12045584': 'lapin', 'Q244190': 'lapin',
            'Q20011823': 'canari', 'Q110529959': 'cochon d’Inde'}
# genres d'arbres (les plantes à fleurs de ces genres vont dans « Arbres ») : les plus courants des forêts, haies, parcs et vergers du monde
TREE_GENERA = set('''Abies Acacia Acer Adansonia Aesculus Ailanthus Albizia Alnus Araucaria Arbutus Betula Bombax Carpinus Carya Castanea Casuarina
Catalpa Cedrus Ceiba Celtis Cercis Chamaecyparis Cinnamomum Citrus Cornus Corylus Crataegus Cryptomeria Cupressus Dalbergia Diospyros Dipterocarpus
Elaeis Eucalyptus Fagus Ficus Fraxinus Ginkgo Gleditsia Ilex Jacaranda Juglans Juniperus Khaya Laburnum Larix Laurus Liquidambar Liriodendron
Magnolia Malus Mangifera Metasequoia Morus Nothofagus Olea Ostrya Paulownia Persea Phoenix Picea Pinus Pistacia Platanus Populus Prunus Pseudotsuga
Pterocarpus Pyrus Quercus Robinia Salix Sambucus Sequoia Sequoiadendron Shorea Sophora Sorbus Swietenia Taxodium Taxus Tectona Terminalia Thuja
Tilia Tsuga Ulmus Washingtonia Zelkova'''.split())


def log(m):
    wm.log(m)


def sparql(q, tries=2):
    body = wm.get('https://query.wikidata.org/sparql', 'application/sparql-results+json', __import__('urllib.parse').parse.urlencode({'query': q}),
                  check=json.loads, tries=tries, timeout=int(os.environ.get('TL_WDQS_TIMEOUT') or 120), backoff_cap=90)
    return json.loads(body)['results']['bindings']


def v(b, k):
    return (b.get(k) or {}).get('value', '')


def qn(u):
    q = wm.qid(u)
    return q if re.match(r'^Q\d+$', q) else ''


# ───────── 1. les espèces sous une racine (découpée en taxons enfants quand la requête est trop lourde) ─────────
def species_under(root, min_sl, split=False, depth=0, seen=None):
    seen = seen if seen is not None else set()
    if root in seen:
        return {}
    seen.add(root)
    if not split:
        try:
            rows = sparql(f'SELECT ?x ?sl WHERE {{ ?x wdt:P171+ wd:{root} ; wdt:P105 wd:Q7432 ; wikibase:sitelinks ?sl . FILTER(?sl >= {min_sl}) }}', tries=1)
            log(f'{"  " * depth}{root} : {len(rows)} espèces')
            return {qn(v(b, 'x')): int(v(b, 'sl') or 0) for b in rows if qn(v(b, 'x'))}
        except Exception as e:  # noqa — trop lourd : par enfants
            log(f'{"  " * depth}{root} : trop lourd ({str(e)[:60]}) → par taxons enfants')
            time.sleep(8)
    kids = sparql(f'SELECT ?c ?r ?sl WHERE {{ ?c wdt:P171 wd:{root} . OPTIONAL {{ ?c wdt:P105 ?r }} OPTIONAL {{ ?c wikibase:sitelinks ?sl }} }}')
    out = {}
    for b in kids:
        c = qn(v(b, 'c'))
        if not c:
            continue
        if qn(v(b, 'r')) == 'Q7432':
            if int(v(b, 'sl') or 0) >= min_sl:
                out[c] = int(v(b, 'sl') or 0)
            continue
        if int(v(b, 'sl') or 0) < 2 and qn(v(b, 'r')) in ('Q34740', 'Q68947'):   # un genre ou une sous-espèce presque inconnus : rien d'utile dessous
            continue
        out.update(species_under(c, min_sl, False, depth + 1, seen))
    return out


# ───────── 2. les détails, par paquets (VALUES) ─────────
def details(qids, extra=''):
    out = {}
    qids = list(dict.fromkeys(qids))
    langs = ', '.join(f'"{l}"' for l in ['fr'] + LANGS)
    for i in range(0, len(qids), 250):
        vals = ' '.join('wd:' + q for q in qids[i:i + 250])
        for b in sparql(f'SELECT ?x ?sl ?la ?w ?l ?gen ?alt WHERE {{ VALUES ?x {{ {vals} }} ?x wikibase:sitelinks ?sl . '
                        f'OPTIONAL {{ ?x wdt:P225 ?la }} OPTIONAL {{ ?a schema:about ?x ; schema:isPartOf <https://fr.wikipedia.org/> ; schema:name ?w }} '
                        f'OPTIONAL {{ ?x rdfs:label ?l FILTER(LANG(?l) IN ({langs})) }} OPTIONAL {{ ?x skos:altLabel ?alt FILTER(LANG(?alt) = "fr") }} '
                        f'OPTIONAL {{ ?x wdt:P171 ?p . ?p wdt:P225 ?gen }} {extra} }}'):
            q = qn(v(b, 'x'))
            d = out.setdefault(q, {'sl': int(v(b, 'sl') or 0), 'la': '', 'w': '', 'l': {}, 'gen': '', 'alt': []})
            if v(b, 'la') and not d['la']:
                d['la'] = v(b, 'la')
            if v(b, 'w'):
                d['w'] = v(b, 'w')
            if b.get('l'):
                d['l'][b['l'].get('xml:lang')] = v(b, 'l')
            if v(b, 'gen') and not d['gen']:
                d['gen'] = v(b, 'gen')
            a = v(b, 'alt')
            if a and a not in d['alt'] and len(d['alt']) < 4:
                d['alt'].append(a)
        if (i // 250) % 20 == 19:
            log(f'  détails : {i + 250}/{len(qids)}')
    return out


def countries(qids):
    """{Q: ['FR', …]} : le pays d'origine (P495), son code ISO (P297)"""
    out = {}
    for i in range(0, len(qids), 400):
        vals = ' '.join('wd:' + q for q in qids[i:i + 400])
        for b in sparql(f'SELECT ?x ?cc WHERE {{ VALUES ?x {{ {vals} }} ?x wdt:P495 ?c . ?c wdt:P297 ?cc }}'):
            lst = out.setdefault(qn(v(b, 'x')), [])
            if v(b, 'cc') not in lst:
                lst.append(v(b, 'cc'))
    return out


def norm(s):
    return (s or '').strip()


def row(kind, q, d, g, esp='', pays=None):
    """[sorte, n°, fr, latin, groupe, articles, titre frwiki ('=' : comme le nom français), espèce (races, variétés), pays, autres langues, autres noms]"""
    fr = norm(d['l'].get('fr'))
    la = norm(d['la'])
    w = norm(d['w'])
    if not fr and w:
        fr = re.sub(r'\s*\([^)]*\)$', '', w)
    if not fr or (not w and la and fr.lower() == la.lower()):
        return None   # pas de nom français (ou seulement le nom scientifique) et pas d'article : laissé de côté
    names = []
    for l in LANGS:
        x = norm(d['l'].get(l))
        names.append('' if x.lower() in (fr.lower(), la.lower()) else x)
    alt = [a for a in d['alt'] if a.lower() not in (fr.lower(), la.lower())][:3]
    return ['a' if kind == 'animal' else 'p', int(q[1:]), fr, la, g, d['sl'], '=' if w and w == fr[:1].upper() + fr[1:] else w, esp,
            ','.join(pays or []), names, '|'.join(alt)]


# ───────── 3. les groupes ─────────
def wild(kind, g, roots, split, min_sl):
    sp = {}
    for r in roots:
        log(f'{g} : {r}')
        sp.update(species_under(r, min_sl, split))
    log(f'{g} : {len(sp)} espèces de {min_sl} articles ou plus')
    return sp


def breeds():
    rows = sparql('SELECT DISTINCT ?x ?cls WHERE { ?x wdt:P31 ?c . ?c wdt:P279* ?cls . ?cls wdt:P279* wd:Q38829 . VALUES ?cls { '
                  + ' '.join('wd:' + c for c in BREED_SP) + ' wd:Q38829 } }')
    sp = {}
    for b in rows:
        q, c = qn(v(b, 'x')), qn(v(b, 'cls'))
        if not q:
            continue
        if c in BREED_SP:
            sp[q] = BREED_SP[c]
        else:
            sp.setdefault(q, '')
    log(f'races : {len(sp)} éléments')
    return sp


def cultivars():
    rows = sparql('SELECT DISTINCT ?x ?c ?cl WHERE { ?x wdt:P31 ?c . ?c wdt:P279* wd:Q4886 . OPTIONAL { ?c rdfs:label ?cl FILTER(LANG(?cl) = "fr") } '
                  'FILTER EXISTS { { ?x rdfs:label ?fl FILTER(LANG(?fl) = "fr") } UNION { ?a schema:about ?x ; schema:isPartOf <https://fr.wikipedia.org/> } } }')
    rows += sparql('SELECT DISTINCT ?x ?c ?cl WHERE { VALUES ?c { wd:Q958314 } ?x wdt:P31 ?c . OPTIONAL { ?c rdfs:label ?cl FILTER(LANG(?cl) = "fr") } }')
    out = {}
    for b in rows:
        q = qn(v(b, 'x'))
        c = qn(v(b, 'c'))
        lab = 'vigne (cépage)' if c == 'Q958314' else ('' if c == 'Q4886' else v(b, 'cl'))
        if q and (q not in out or (lab and not out[q])):
            out[q] = lab
    log(f'variétés : {len(out)} éléments avec un nom français ou un article')
    return out


def build(min_sl):
    data = {'animal': [], 'plante': []}
    used = set()
    tree_qs = {}
    # plantes cultivées : un taxon « source de » (P1672) un produit (fruit, légume, bois, fibre…)
    crop = {qn(v(b, 'x')) for b in sparql('SELECT DISTINCT ?x WHERE { ?x wdt:P1672 [] ; wdt:P105 wd:Q7432 }')}
    log(f'taxons « source de » quelque chose (P1672) : {len(crop)}')
    for kind in ('animal', 'plante'):
        for g, ic, lab, roots, split, cap in GROUPS[kind]:
            if not roots:
                continue
            sp = wild(kind, g, roots, split, min_sl)
            sp = {q: s for q, s in sp.items() if q not in used}
            det = details(sorted(sp, key=lambda q: -sp[q]))
            for q, d in det.items():
                gg = g
                if kind == 'plante':
                    gen = (d['gen'] or d['la'].split(' ')[0]) if (d['gen'] or d['la']) else ''
                    if g in ('fleurs', 'arbres') and gen in TREE_GENERA or g == 'arbres':
                        gg = 'arbres'
                    elif q in crop and g == 'fleurs':
                        gg = 'cultivees'
                r = row(kind, q, d, gg)
                if r:
                    data[kind].append(r)
                    used.add(q)
            log(f'{g} : {sum(1 for r in data[kind] if r[4] == g)} gardées')
    # plantes cultivées hors des racines (rares) : déjà dans « fleurs » si elles en sont
    # races
    br = breeds()
    br = {q: s for q, s in br.items() if q not in used}
    det = details(list(br))
    pays = countries(list(br))
    for q, d in det.items():
        r = row('animal', q, d, 'races', br.get(q, ''), pays.get(q))
        if r:
            data['animal'].append(r)
            used.add(q)
    # variétés et cépages
    cv = cultivars()
    cv = {q: s for q, s in cv.items() if q not in used}
    det = details(list(cv))
    pays = countries(list(cv))
    for q, d in det.items():
        r = row('plante', q, d, 'varietes', cv.get(q, '') or (d['gen'] or ''), pays.get(q))
        if r:
            data['plante'].append(r)
            used.add(q)
    return data


def pack(rows, kind_rows_note):
    return {'v': 1, 'about': 'Catalogue des espèces du monde (LCNDA, scripts/especes/catalogue-monde.py) : ' + kind_rows_note,
            'built': wm.today(), 'source': 'Wikidata (query.wikidata.org)', 'licence': 'CC0 1.0', 'url': SOURCE_URL, 'langs': LANGS,
            'groups': {k: [[g[0], g[1], g[2]] for g in GROUPS[k]] for k in GROUPS},
            'cols': ['sorte', 'q', 'fr', 'la', 'groupe', 'articles', 'frwiki', 'espece', 'pays', 'noms', 'autres'], 'rows': rows}


def core(data):
    caps = {g[0]: g[5] for k in GROUPS for g in GROUPS[k]}
    out = []
    for k in ('animal', 'plante'):
        by = {}
        for r in data[k]:
            by.setdefault(r[4], []).append(r)
        for g, rs in by.items():
            rs.sort(key=lambda r: (-r[5], r[2]))
            cap = caps.get(g, 0)
            if g == 'cultivees':
                cap = caps['cultivees']
            out += rs[:cap] if cap else rs
    return out


def write(path, obj):
    """un objet JSON ordinaire, mais une espèce par ligne : lib/especes_monde.php le lit ligne à ligne (sans tout garder en mémoire)"""
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))  # noqa: E731
    head = {k: x for k, x in obj.items() if k != 'rows'}
    raw = (j(head)[:-1] + ',"rows":[\n' + ',\n'.join(j(r) for r in obj['rows']) + '\n]}\n').encode()
    with gzip.GzipFile(path, 'wb', mtime=0, compresslevel=9) as f:
        f.write(raw)
    log(f'écrit : {path} ({len(obj["rows"])} espèces, {os.path.getsize(path) / 1e6:.2f} Mo)')


def stats(rows):
    c = {}
    for r in rows:
        c[r[0] + ':' + r[4]] = c.get(r[0] + ':' + r[4], 0) + 1
    return ', '.join(f'{k} {n}' for k, n in sorted(c.items()))


def main():
    a = sys.argv[1:]
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else d  # noqa: E731
    core_out, full_out = opt('--core'), opt('--full')
    min_sl = int(opt('--min-sl', os.environ.get('ESP_MIN_SL') or 3))
    if not core_out and not full_out:
        core_out = os.path.join(ROOT, 'assets', 'data', 'especes-monde.json.gz')
    log(f'Catalogue des espèces du monde : Wikidata (CC0), espèces de {min_sl} articles ou plus')
    data = build(min_sl)
    full = data['animal'] + data['plante']
    log('tout : ' + stats(full))
    if full_out:
        write(full_out, pack(full, 'toutes les espèces trouvées (pack facultatif tv-especes_monde)'))
    if core_out:
        c = core(data)
        log('cœur : ' + stats(c))
        write(core_out, pack(c, 'les plus connues de chaque groupe, toutes les races et variétés (livré avec l’app)'))


if __name__ == '__main__':
    main()
