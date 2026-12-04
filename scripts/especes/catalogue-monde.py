# LCNDA — 🌍🐾🌱 Le catalogue des espèces DU MONDE (en plus du petit catalogue écrit à la main, lib/especes-catalogue.json) :
# faune sauvage (mammifères, oiseaux, reptiles, amphibiens, poissons, insectes, araignées, crustacés, mollusques, autres invertébrés),
# races domestiques de tous les pays (chiens, chats, chevaux, ânes, bovins, moutons, chèvres, porcs, poules, canards, oies, dindons,
# pigeons, lapins…), plantes (arbres, plantes cultivées, plantes à fleurs, fougères, mousses) et variétés (cultivars, cépages).
# Lu SANS Internet par lib/especes_monde.php (le sélecteur « 🐾 L'espèce » et celui des plantes).
#
#   python3 -I scripts/especes/catalogue-monde.py [--core FICHIER] [--full FICHIER] [--min-sl N]
#     --core : le cœur livré avec l'app (assets/data/especes-monde.json.gz, ≈ 2,5 Mo) : les plus connues de chaque groupe (nombre
#              d'articles dans les Wikipédias), plafonnées par groupe (dernier nombre de GROUPS), toutes les races ayant un nom français ;
#     --full : le pack facultatif « toutes les espèces » (tv-especes_monde.json.gz : 📦 grands packs, version telech-v-donnees) ;
#     --min-sl : ne pas chercher les espèces de moins de N articles dans les Wikipédias (défaut 9 ; 15 pour un essai rapide du seul cœur).
#
# Source : le service de requêtes officiel de Wikidata (query.wikidata.org, SPARQL), données CC0 1.0
# (https://www.wikidata.org/wiki/Wikidata:Licensing). Rien d'autre. User-Agent descriptif, une requête à la fois, une pause entre deux,
# Retry-After respecté (scripts/telech-l/wm.py) ; les réponses sont gardées dans le cache (TL_RAW) : relancer ne redemande rien.
# Ce qui est gardé : un article dans Wikipédia en français, ou au moins un nom français (différent du nom scientifique).
# Les espèces : celles qui ont un article dans Wikipédia en français, demandées par nombre d'articles (index direct du service), puis
# rangées dans leur groupe en remontant leurs taxons parents (P171) niveau par niveau — pas de longue descente d'arbre (trop lourde).
# Une requête trop lourde (coupée à 60 s par le service) est refaite page par page, jamais forcée.
import gzip, json, os, re, sys, time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'telech-l'))
import wm  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
wm.UA = 'LCNDA-genealogie/1.0 (catalogue especes; https://github.com/victorbaissait/lcnda)' + (
    ('; ' + os.environ['TL_UA_CONTACT'].strip()) if (os.environ.get('TL_UA_CONTACT') or '').strip() else '')
wm.GAP['query.wikidata.org'] = float(os.environ.get('ESP_WDQS_GAP') or 5)
LANGS = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']
SOURCE_URL = 'https://www.wikidata.org/wiki/Wikidata:Licensing'

# groupe → (sorte, icône, nom, racines (taxons), découper d'emblée (trop gros pour une seule requête), plafond du cœur)
GROUPS = {
    'animal': [
        ['mammiferes', '🦊', 'Mammifères', ['Q7377'], False, 4000],
        ['oiseaux', '🐦', 'Oiseaux', ['Q5113'], False, 10500],
        ['reptiles', '🦎', 'Reptiles', ['Q10811'], False, 8500],
        ['amphibiens', '🐸', 'Amphibiens', ['Q10908'], False, 7000],
        ['poissons', '🐟', 'Poissons', ['Q127282', 'Q25371', 'Q168422', 'Q59166', 'Q261485', 'Q15100334'], False, 5000],
        ['insectes', '🐝', 'Insectes', ['Q1390'], True, 5500],
        ['araignees', '🕷', 'Araignées, scorpions, acariens', ['Q1358'], False, 3000],
        ['crustaces', '🦀', 'Crustacés', ['Q25364'], False, 800],
        ['mollusques', '🐌', 'Mollusques', ['Q25326'], False, 1500],
        ['invertebres', '🪱', 'Vers, oursins, méduses, éponges…', ['Q25522', 'Q25823', 'Q44631', 'Q25441', 'Q18960'], False, 900],
        ['races', '🐕', 'Races domestiques', [], False, 0],
    ],
    'plante': [
        ['arbres', '🌳', 'Arbres et conifères', ['Q133712'], False, 2500],
        ['cultivees', '🥕', 'Plantes cultivées et utiles', [], False, 1500],
        ['fleurs', '🌸', 'Plantes à fleurs et herbes', ['Q25314'], True, 13000],
        ['fougeres', '🌿', 'Fougères', ['Q373615'], False, 500],
        ['mousses', '🍀', 'Mousses', ['Q25347'], False, 250],
        ['varietes', '🍎', 'Variétés et cépages', [], False, 5500],
    ],
}
# races : la classe Wikidata (« race de chien »…) → l'espèce (nom français court, mot de recherche)
BREED_SP = {'Q39367': 'chien', 'Q43577': 'chat', 'Q1160573': 'cheval', 'Q61901018': 'âne', 'Q12045585': 'bovin', 'Q21521438': 'bovin',
            'Q15622363': 'mouton', 'Q15622387': 'chèvre', 'Q18786396': 'porc', 'Q15304943': 'poule', 'Q110536225': 'canard',
            'Q59453852': 'oie', 'Q110529992': 'dindon', 'Q15623573': 'pigeon', 'Q12045584': 'lapin', 'Q244190': 'lapin',
            'Q20011823': 'canari', 'Q110529959': 'cochon d’Inde', 'Q38547': 'chien'}
# genres d'arbres (les plantes à fleurs de ces genres vont dans « Arbres ») : les plus courants des forêts, haies, parcs et vergers du monde
TREE_GENERA = set('''Abies Acacia Acer Adansonia Aesculus Ailanthus Albizia Alnus Araucaria Arbutus Betula Bombax Carpinus Carya Castanea Casuarina
Catalpa Cedrus Ceiba Celtis Cercis Chamaecyparis Cinnamomum Citrus Cornus Corylus Crataegus Cryptomeria Cupressus Dalbergia Diospyros Dipterocarpus
Elaeis Eucalyptus Fagus Ficus Fraxinus Ginkgo Gleditsia Ilex Jacaranda Juglans Juniperus Khaya Laburnum Larix Laurus Liquidambar Liriodendron
Magnolia Malus Mangifera Metasequoia Morus Nothofagus Olea Ostrya Paulownia Persea Phoenix Picea Pinus Pistacia Platanus Populus Prunus Pseudotsuga
Pterocarpus Pyrus Quercus Robinia Salix Sambucus Sequoia Sequoiadendron Shorea Sophora Sorbus Swietenia Taxodium Taxus Tectona Terminalia Thuja
Tilia Tsuga Ulmus Washingtonia Zelkova'''.split())


def log(m):
    wm.log(m)


def sparql(q, tries=4):
    body = wm.get('https://query.wikidata.org/sparql', 'application/sparql-results+json', __import__('urllib.parse').parse.urlencode({'query': q}),
                  check=json.loads, tries=tries, timeout=int(os.environ.get('TL_WDQS_TIMEOUT') or 120), backoff_cap=90)
    return json.loads(body)['results']['bindings']


def v(b, k):
    return (b.get(k) or {}).get('value', '')


def qn(u):
    q = wm.qid(u)
    return q if re.match(r'^Q\d+$', q) else ''


# ───────── 1. les espèces qui ont un article dans Wikipédia en français, par nombre d'articles (index du service : rapide) ─────────
def candidates(min_sl):
    """{Q: articles} : espèces (P105 = Q7432) avec un article frwiki, de min_sl articles ou plus. Une valeur à la fois (l'index « nombre
    d'articles » est direct) ; les grandes valeurs ensemble. Une plage qui échoue : valeur par valeur ; une valeur trop lourde (réponse
    coupée) : page par page, sans frwiki (l'article est revu avec les détails)."""
    out = {}

    def one(lo, hi):
        vals = ' '.join(str(n) for n in range(lo, hi + 1))
        try:
            return sparql(f'SELECT ?x ?sl WHERE {{ VALUES ?sl {{ {vals} }} ?x wikibase:sitelinks ?sl ; wdt:P105 wd:Q7432 . '
                          f'?a schema:about ?x ; schema:isPartOf <https://fr.wikipedia.org/> . }}', tries=2 if lo == hi else 1)
        except Exception as e:  # noqa
            time.sleep(10)
            if lo < hi:
                log(f'  {lo}–{hi} articles : échec ({str(e)[-40:]}) → valeur par valeur')
                return [b for n in range(hi, lo - 1, -1) for b in one(n, n)]
            log(f'  {lo} articles : trop lourd ({str(e)[-40:]}) → page par page')
            rows, off = [], 0
            while True:
                try:
                    page = sparql(f'SELECT ?x ?sl WHERE {{ BIND({lo} AS ?sl) ?x wikibase:sitelinks {lo} ; wdt:P105 wd:Q7432 . }} LIMIT 15000 OFFSET {off}')
                except Exception as e2:  # noqa — tant pis pour la suite de cette valeur : dit dans le journal, pas forcé
                    log(f'  {lo} articles : page {off // 15000 + 1} impossible ({str(e2)[-40:]}) : la suite de cette valeur est laissée de côté')
                    return rows
                rows += page
                off += 15000
                if len(page) < 15000:
                    return rows

    steps = [(200, 2000), (100, 199), (60, 99), (40, 59), (30, 39), (25, 29), (20, 24)] + [(n, n) for n in range(19, min_sl - 1, -1)]
    for lo, hi in steps:
        if hi < min_sl:
            continue
        lo = max(lo, min_sl)
        rows = one(lo, hi)
        for b in rows:
            q = qn(v(b, 'x'))
            if q:
                out[q] = int(v(b, 'sl') or 0)
        log(f'  {lo}–{hi} articles : {len(rows)} espèces (en tout {len(out)})')
    return out


PARENTS = {}


def parents(qids):
    """le taxon parent (P171) de chacun, par paquets (rapide : rien que des recherches directes)"""
    todo = sorted(q for q in set(qids) if q not in PARENTS)   # (trié : les mêmes paquets à chaque fois, donc le cache sert)
    for i in range(0, len(todo), 1500):
        ch = todo[i:i + 1500]
        for q in ch:
            PARENTS[q] = []
        for b in sparql(f'SELECT ?x ?p WHERE {{ VALUES ?x {{ {" ".join("wd:" + q for q in ch)} }} ?x wdt:P171 ?p }}'):
            x, p = qn(v(b, 'x')), qn(v(b, 'p'))
            if x and p and p not in PARENTS[x]:
                PARENTS[x].append(p)


def classify(qids, roots):
    """{Q: racine} : on remonte les taxons parents, niveau par niveau, jusqu'à une des racines (40 niveaux au plus)"""
    rootset = set(roots)
    front = set(qids)
    seen = set()
    for _ in range(40):
        front = {q for q in front if q not in seen and q not in rootset}
        if not front:
            break
        parents(front)
        seen |= front
        front = {p for q in front for p in PARENTS.get(q, [])}
    memo = {}

    def up(q, depth=0):
        if q in rootset:
            return q
        if q in memo or depth > 60:
            return memo.get(q, '')
        memo[q] = ''
        for p in PARENTS.get(q, []):
            r = up(p, depth + 1)
            if r:
                memo[q] = r
                break
        return memo[q]
    return {q: up(q) for q in qids if up(q)}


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
    # pas d'espèce connue (« race de poisson rouge »…) : le nom français de la classe, sans « race de »
    rest = [q for q, x in sp.items() if not x]
    for i in range(0, len(rest), 400):
        for b in sparql('SELECT ?x ?l WHERE { VALUES ?x { ' + ' '.join('wd:' + q for q in rest[i:i + 400]) + ' } ?x wdt:P31 ?c . '
                        '?c rdfs:label ?l FILTER(LANG(?l) = "fr") }'):
            q, l = qn(v(b, 'x')), re.sub(r"^(race|races|variété)( de | d['’])", '', v(b, 'l')).strip()
            if q and not sp.get(q) and l and l not in ('race', 'race rare', 'race naturelle', 'croisement', 'croisé', 'hybride F1'):
                sp[q] = l
    log(f'races : {len(sp)} éléments')
    return sp


def cultivars():
    """{Q: espèce} : cultivars et cépages (instances d'une sous-classe de « cultivar », Q4886) qui ont un nom français ; classe par
    classe (une seule requête pour toutes serait trop lourde)"""
    cls = sparql('SELECT ?c (COUNT(?x) AS ?n) WHERE { ?c wdt:P279* wd:Q4886 . ?x wdt:P31 ?c } GROUP BY ?c')
    cls = sorted([(qn(v(b, 'c')), int(v(b, 'n') or 0)) for b in cls if qn(v(b, 'c'))], key=lambda x: -x[1])
    labs = {qn(v(b, 'c')): v(b, 'l') for b in sparql('SELECT ?c ?l WHERE { VALUES ?c { ' + ' '.join('wd:' + c for c, n in cls)
                                                      + ' } ?c rdfs:label ?l FILTER(LANG(?l) = "fr") }')}
    out = {}
    batch, size = [], 0
    for i, (c, n) in enumerate(cls + [('', 0)]):
        if c and (size + n <= 3000 or not batch):
            batch.append(c)
            size += n
            continue
        for b in sparql('SELECT DISTINCT ?x ?c WHERE { VALUES ?c { ' + ' '.join('wd:' + x for x in batch) + ' } ?x wdt:P31 ?c . '
                        '?x rdfs:label ?fl FILTER(LANG(?fl) = "fr") }'):
            q, cc = qn(v(b, 'x')), qn(v(b, 'c'))
            lab = 'vigne (cépage)' if cc == 'Q958314' else ('' if cc == 'Q4886' else labs.get(cc, ''))
            if q and (q not in out or (lab and not out[q])):
                out[q] = lab
        batch, size = ([c], n) if c else ([], 0)
    log(f'variétés : {len(out)} éléments avec un nom français')
    return out


def build(min_sl):
    data = {'animal': [], 'plante': []}
    used = set()
    # plantes cultivées : un taxon « source de » (P1672) un produit (fruit, légume, bois, fibre…)
    crop = {qn(v(b, 'x')) for b in sparql('SELECT DISTINCT ?x WHERE { ?x wdt:P1672 [] ; wdt:P105 wd:Q7432 }')}
    log(f'taxons « source de » quelque chose (P1672) : {len(crop)}')
    cands = candidates(min_sl)
    root_group = {}
    for kind in ('animal', 'plante'):
        for g, ic, lab, roots, split, cap in GROUPS[kind]:
            for r in roots:
                root_group[r] = (kind, g)
    where = classify(list(cands), list(root_group))
    log(f'espèces classées : {len(where)} sur {len(cands)} (les autres : champignons, bactéries, fossiles hors des groupes…)')
    det = details(sorted(where, key=lambda q: -cands[q]))
    for q, d in det.items():
        kind, g = root_group[where[q]]
        gg = g
        if kind == 'plante':
            gen = d['gen'] or (d['la'].split(' ')[0] if d['la'] else '')
            if g == 'arbres' or (g == 'fleurs' and gen in TREE_GENERA):
                gg = 'arbres'
            elif q in crop and g == 'fleurs':
                gg = 'cultivees'
        r = row(kind, q, d, gg)
        if r:
            data[kind].append(r)
            used.add(q)
    for kind in ('animal', 'plante'):
        log(kind + ' : ' + stats(data[kind]))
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
    min_sl = int(opt('--min-sl', os.environ.get('ESP_MIN_SL') or 9))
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
