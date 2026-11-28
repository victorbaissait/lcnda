# LCNDA — 🖼 Les galeries d'images de l'Enquête photo (lot V) : un pack par famille, installé à la demande (📦 grands packs).
#
#   python3 -I scripts/telech-v/build_galeries.py <dossier de sortie> [famille …]      (sans famille : toutes)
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
import base64, gzip, json, os, re, sys, time, urllib.parse

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'telech-l'))
import wm  # noqa: E402

wm.GAP.setdefault('commons.wikimedia.org', 1.5)
wm.GAP.setdefault('upload.wikimedia.org', 1.0)
wm.GAP.setdefault('thumb.wikimedia.org', 1.0)
os.environ.setdefault('TL_WDQS_GAP', '20')
wm.GAP['query.wikidata.org'] = float(os.environ.get('TL_WDQS_GAP') or 20)

LIC_WD = 'https://www.wikidata.org/wiki/Wikidata:Copyright'
COMMONS_API = 'https://commons.wikimedia.org/w/api.php'
SVG_MAX = 12 * 1024
THUMB = 120
# licences gardées (LicenseShortName de Commons) : domaine public, CC0, CC BY, CC BY-SA — pas de NC, pas de ND, pas de « fair use »
LIC_OK = re.compile(r'^(public domain|pd(\b|-)|cc0|cc[ -]by([ -]sa)?[ -]\d(\.\d)?([ -][a-z]{2,8})?$|cc[ -]by([ -]sa)?$)', re.I)
LIC_NO = re.compile(r'\b(nc|nd|non-?commercial|no ?derivs?|fair ?use|non-free)\b', re.I)

LABELS = 'SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en,de,es,it". }'


def q_simple(where, limit=3000, date_from='wdt:P571|wdt:P5204|wdt:P606|wdt:P729', date_to='wdt:P576|wdt:P2669|wdt:P730', place='wdt:P17', cc='wdt:P17/wdt:P297'):
    """une requête « ordinaire » : l'élément, son image, ses dates (création / première fabrication ; fin), son pays"""
    return f'''SELECT ?x ?xLabel ?xDescription ?img ?from ?to ?place ?placeLabel ?cc WHERE {{
  {where}
  OPTIONAL {{ ?x {date_from} ?from }} OPTIONAL {{ ?x {date_to} ?to }}
  OPTIONAL {{ ?x {place} ?place }} OPTIONAL {{ ?x {cc} ?cc }}
  {LABELS} }} LIMIT {limit}'''


def q_classes(classes, img='wdt:P18', depth='wdt:P279*', limit=2500, **kw):
    """les sortes de choses (sous-classes) : le lavoir, le képi, la lampe à pétrole…"""
    vals = ' '.join('wd:' + c for c in classes)
    link = '{ ?x wdt:P279+ ?root } UNION { ?x wdt:P31 ?root }' if depth == 'union' else f'?x {depth} ?root .'
    return q_simple(f'VALUES ?root {{ {vals} }} {link} ?x {img} ?img .', limit, **kw)


def q_instances(classes, extra='', img='wdt:P18', limit=3000, **kw):
    vals = ' '.join('wd:' + c for c in classes)
    return q_simple(f'VALUES ?k {{ {vals} }} ?x wdt:P31 ?k ; {img} ?img . {extra}', limit, **kw)


# les drapeaux d'autrefois : la déclaration « drapeau » (P41) d'un pays, d'une région, d'une ville… avec ses dates (qualificatifs)
#   + ?iso (le code ISO du propriétaire quand c'est un pays, P297) et ?rank (le rang de la déclaration) : l'app regroupe les versions
#   d'un même propriétaire (?x) et les relie à son index livré (assets/vendor/flag-icons/versions.json) par le nom du fichier Commons.
Q_FLAGS_DATED = f'''SELECT ?x ?xLabel ?xDescription ?img ?from ?to ?cc ?iso ?rank WHERE {{
  ?x p:P41 ?st . ?st ps:P41 ?img ; wikibase:rank ?rank . {{ ?st pq:P580 ?from }} UNION {{ ?st pq:P582 ?to }}
  OPTIONAL {{ ?st pq:P580 ?from }} OPTIONAL {{ ?st pq:P582 ?to }} OPTIONAL {{ ?x wdt:P17/wdt:P297 ?cc }} OPTIONAL {{ ?x wdt:P297 ?iso }}
  {LABELS} }} LIMIT 8000'''
# les États disparus : leur drapeau et leurs dates (fondation, dissolution)
Q_FLAGS_STATES = q_simple('?x wdt:P31 wd:Q3024240 ; wdt:P41 ?img .', 4000, date_from='wdt:P571', date_to='wdt:P576', place='wdt:P30', cc='wdt:P17/wdt:P297')
# les drapeaux décrits comme des objets (« drapeau de la Savoie », « drapeau blanc »…)
Q_FLAGS_ITEMS = q_simple('?x wdt:P31 wd:Q14660 ; wdt:P18 ?img .', 8000, date_from='wdt:P571|wdt:P580', date_to='wdt:P576|wdt:P582', place='wdt:P1001', cc='wdt:P1001/wdt:P17/wdt:P297')
# régions, provinces, départements (premier et deuxième niveau d'un pays ; régions et départements de France)
Q_FLAGS_REGIONS = q_simple('VALUES ?k { wd:Q10864048 wd:Q13220204 wd:Q36784 wd:Q6465 } ?x wdt:P31 ?k ; wdt:P41 ?img .', 8000, date_from='wdt:P571', date_to='wdt:P576')
# villes (les plus connues : au moins 8 pages Wikipédia) et communes de France
Q_FLAGS_CITIES = q_simple('VALUES ?k { wd:Q515 wd:Q1549591 wd:Q484170 wd:Q262166 wd:Q747074 wd:Q2074737 wd:Q2039348 wd:Q493522 wd:Q70208 wd:Q667509 wd:Q3957 } '
                          '?x wdt:P31 ?k ; wdt:P41 ?img ; wikibase:sitelinks ?sl . FILTER(?sl >= 8 || ?k = wd:Q484170)', 6000, date_from='wdt:P571', date_to='wdt:P576')

FAMILIES = {
    'flags': {'title': 'Drapeaux (régions, villes, d’autrefois)', 'parts': [
        ('historique', Q_FLAGS_DATED), ('historique', Q_FLAGS_STATES), ('autre', Q_FLAGS_ITEMS), ('region', Q_FLAGS_REGIONS), ('ville', Q_FLAGS_CITIES)]},
    'decorations': {'title': 'Décorations, ordres et médailles', 'parts': [
        ('ordre', q_instances(['Q193622'], limit=4000, place='wdt:P1027|wdt:P17', cc='wdt:P17/wdt:P297')),
        ('militaire', q_instances(['Q1788716'], limit=4000, place='wdt:P1027|wdt:P17', cc='wdt:P17/wdt:P297')),
        ('medaille', q_instances(['Q131647'], limit=4000, place='wdt:P1027|wdt:P17', cc='wdt:P17/wdt:P297')),
        ('ruban', q_instances(['Q193622', 'Q1788716', 'Q131647'], img='wdt:P2425', limit=4000, cc='wdt:P17/wdt:P297'))]},
    'processes': {'title': 'Procédés et formats photographiques', 'parts': [
        ('procede', q_classes(['Q172839', 'Q47179108'], depth='union', limit=800)),
        ('format', q_simple('VALUES ?x { wd:Q1757923 wd:Q361825 wd:Q913381 wd:Q35158 wd:Q64028676 wd:Q97572753 } ?x wdt:P18 ?img .', 50))]},
    'vehicles': {'title': 'Véhicules d’autrefois', 'parts': [
        ('auto', q_instances(['Q3231690'], 'OPTIONAL { ?x wdt:P571|wdt:P5204 ?d0 } FILTER(!BOUND(?d0) || YEAR(?d0) < 1980)', limit=4000, place='wdt:P176', cc='wdt:P176/wdt:P17/wdt:P297')),
        ('moto', q_instances(['Q23866334'], 'OPTIONAL { ?x wdt:P571|wdt:P5204 ?d0 } FILTER(!BOUND(?d0) || YEAR(?d0) < 1980)', limit=2000, place='wdt:P176', cc='wdt:P176/wdt:P17/wdt:P297')),
        ('avion', q_instances(['Q15056995'], '?x wdt:P606|wdt:P571|wdt:P729 ?d0 FILTER(YEAR(?d0) < 1970)', limit=2000, place='wdt:P176', cc='wdt:P176/wdt:P17/wdt:P297')),
        ('train', q_instances(['Q19832486'], '?x wdt:P571|wdt:P729|wdt:P606 ?d0 FILTER(YEAR(?d0) < 1960)', limit=3000, place='wdt:P176', cc='wdt:P17/wdt:P297')),
        ('tram', q_classes(['Q3407658'], limit=400)),
        ('velo', q_classes(['Q11442'], limit=400)),
        ('attelage', q_classes(['Q1112950', 'Q235356'], limit=600))]},
    'coiffes': {'title': 'Coiffes, chapeaux et costumes', 'parts': [
        ('coiffe', q_classes(['Q14952'], limit=2000)),
        ('costume', q_instances(['Q3172759'], limit=1000, place='wdt:P276|wdt:P17'))]},
    'uniforms': {'title': 'Uniformes et grades', 'parts': [
        ('uniforme', q_classes(['Q1196123'], depth='union', limit=800)),
        ('grade', q_instances(['Q56019'], img='wdt:P8766|wdt:P18', limit=3000, place='wdt:P17', date_from='wdt:P571|wdt:P580', date_to='wdt:P576|wdt:P582')),
        ('casque', q_classes(['Q153389', 'Q173603'], limit=400))]},
    'churches': {'title': 'Églises, clochers et calvaires', 'parts': [
        ('type', q_simple('VALUES ?x { wd:Q371752 wd:Q2309609 wd:Q200334 wd:Q16970 wd:Q3664270 } ?x wdt:P18 ?img .', 20)),
        ('eglise', q_instances(['Q16970'], '?x wdt:P17 wd:Q142 ; wikibase:sitelinks ?sl . FILTER(?sl >= 3)', limit=3000)),
        ('clocher', q_classes(['Q200334', 'Q3664270'], limit=300)),
        ('calvaire', q_instances(['Q371752', 'Q2309609'], '?x wdt:P17 wd:Q142 .', limit=800))]},
    'buildings': {'title': 'Bâtiments de nos villages', 'parts': [
        ('type', q_simple('VALUES ?x { wd:Q1690211 wd:Q2080521 wd:Q3126170 wd:Q39715 wd:Q38720 wd:Q185187 wd:Q55488 } ?x wdt:P18 ?img .', 20)),
        ('lavoir', q_instances(['Q1690211'], '?x wdt:P17 wd:Q142 .', limit=800)),
        ('halle', q_instances(['Q2080521'], '?x wdt:P17 wd:Q142 .', limit=800)),
        ('kiosque', q_instances(['Q3126170'], '?x wdt:P17 wd:Q142 .', limit=500)),
        ('phare', q_instances(['Q39715'], '?x wdt:P17 wd:Q142 .', limit=500)),
        ('moulin', q_instances(['Q38720', 'Q185187'], '?x wdt:P17 wd:Q142 .', limit=1500)),
        ('gare', q_instances(['Q55488'], '?x wdt:P17 wd:Q142 ; wdt:P571 ?d0 . FILTER(YEAR(?d0) < 1950)', limit=1500))]},
    'tools': {'title': 'Outils et machines agricoles', 'parts': [
        ('outil', q_classes(['Q39546'], depth='wdt:P279/wdt:P279?', limit=2000)),
        ('agricole', q_classes(['Q16000047', 'Q3629395'], limit=1000))]},
    'household': {'title': 'Objets de la maison', 'parts': [
        ('lampe', q_classes(['Q1138737', 'Q215628'], limit=600)),
        ('poele', q_classes(['Q203789'], limit=300)),
        ('telephone', q_instances(['Q41622600'], limit=600)), ('telephone', q_classes(['Q11035'], limit=300)),
        ('radio', q_classes(['Q159391'], limit=400)),
        ('couture', q_classes(['Q49013'], limit=200)),
        ('appareil', q_instances(['Q20888659'], 'OPTIONAL { ?x wdt:P571|wdt:P5204 ?d0 } FILTER(!BOUND(?d0) || YEAR(?d0) < 1970)', limit=1500, place='wdt:P176', cc='wdt:P176/wdt:P17/wdt:P297')),
        ('cuisine', q_classes(['Q154038'], limit=600))]},
    'signs': {'title': 'Plaques émaillées et enseignes', 'parts': [
        ('plaque', q_simple('{ ?x wdt:P31/wdt:P279* wd:Q3391697 } UNION { ?x wdt:P279+ wd:Q3391697 } ?x wdt:P18 ?img .', 800))]},
    'stamps': {'title': 'Timbres-poste', 'parts': [
        ('timbre', q_simple('{ ?x wdt:P31/wdt:P279* wd:Q37930 } UNION { ?x wdt:P279+ wd:Q37930 } ?x wdt:P18 ?img .', 1500, date_from='wdt:P571|wdt:P577', place='wdt:P17|wdt:P495', cc='(wdt:P17|wdt:P495)/wdt:P297'))]},
    'arms': {'title': 'Blasons des communes, départements et provinces', 'parts': [
        ('region', q_simple('VALUES ?k { wd:Q36784 wd:Q6465 wd:Q3024240 } ?x wdt:P31 ?k ; wdt:P17|wdt:P30 ?c ; wdt:P94 ?img . FILTER(?c IN (wd:Q142, wd:Q46))', 3000, date_from='wdt:P571', date_to='wdt:P576')),
        ('commune', q_simple('?x wdt:P31 wd:Q484170 ; wdt:P94 ?img ; wdt:P1082 ?pop . FILTER(?pop >= 3000)', 6000, date_from='wdt:P571', date_to='wdt:P576'))]},
}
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
    out = {}
    files = list(dict.fromkeys(f for f in files if f))
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        try:
            r = json.loads(wm.get(COMMONS_API + '?' + urllib.parse.urlencode({
                'action': 'query', 'titles': '|'.join('File:' + f for f in chunk), 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size|mime',
                'iiurlwidth': str(THUMB), 'iiextmetadatafilter': 'LicenseShortName|Artist|LicenseUrl|Credit', 'format': 'json', 'formatversion': '2', 'maxlag': '5'})))
        except Exception as e:  # noqa
            print('  Commons : paquet laissé de côté :', e)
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
    return out


def clean_url(u):
    return re.sub(r'\?utm_[^#]*$', '', u or '')


def svg_safe(b):
    t = b.decode('utf-8', 'replace')
    if re.search(r'<script|<foreignObject|\bon[a-z]+\s*=|javascript:', t, re.I):
        return None
    return t


def image_data(info):
    """le petit SVG d'origine, sinon la vignette PNG/JPEG de 120 px : en data: (rien n'est redemandé ensuite)"""
    try:
        if info['mime'] == 'image/svg+xml' and 0 < info['size'] <= SVG_MAX and info['url']:
            t = svg_safe(wm.get(clean_url(info['url']), 'image/svg+xml'))
            if t:
                return 'data:image/svg+xml;base64,' + base64.b64encode(t.encode()).decode()
        if info['thumb']:
            u = clean_url(info['thumb'])
            try:
                b = wm.get(u, 'image/*')
            except Exception:  # noqa — la même vignette à l'adresse historique de Commons
                b = wm.get(u.replace('https://thumb.wikimedia.org/wikipedia/commons/thumb/', 'https://upload.wikimedia.org/wikipedia/commons/thumb/'), 'image/*')
            mime = 'image/png' if b[:4] == b'\x89PNG' else 'image/jpeg' if b[:2] == b'\xff\xd8' else 'image/webp' if b[8:12] == b'WEBP' else 'image/gif' if b[:3] == b'GIF' else ''
            if mime and len(b) < 80 * 1024:
                return f'data:{mime};base64,' + base64.b64encode(b).decode()
    except Exception as e:  # noqa
        print('  image laissée de côté :', e)
    return None


def val(b, k):
    return (b.get(k) or {}).get('value', '')


RANK = {'PreferredRank': 'p', 'NormalRank': 'n', 'DeprecatedRank': 'd'}


def rank_of(b):
    """http://wikiba.se/ontology#PreferredRank → « p » ; pas de rang dans la requête → « »"""
    return RANK.get(val(b, 'rank').rsplit('#', 1)[-1], '')


def build(key, out_dir):
    fam = FAMILIES[key]
    rows, seen, skipped = [], {}, {'licence': 0, 'image': 0, 'requete': 0}
    for cat, q in fam['parts']:
        try:
            res = wm.sparql(q)
        except Exception as e:  # noqa
            print(f'  {key}/{cat} : requête ratée ({e}) — partie laissée de côté')
            skipped['requete'] += 1
            continue
        n0 = len(rows)
        for b in res:
            qid, img = wm.qid(val(b, 'x')), file_of(val(b, 'img'))
            if not re.match(r'^Q\d+$', qid) or not img:
                continue
            name = val(b, 'xLabel')
            if re.match(r'^Q\d+$', name or ''):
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
            rows.append([qid, name[:120], cat, fr, to, '' if re.match(r'^Q\d+$', place) else place[:80], val(b, 'cc').lower()[:2], img, val(b, 'xDescription')[:160],
                         iso, [per] if per else []])
        print(f'  {key}/{cat} : {len(res)} réponses, {len(rows) - n0} lignes nouvelles')
    # les versions d'un même fichier, de la plus ancienne à la plus récente
    for r in rows:
        r[10].sort(key=lambda p: (p[0] if p[0] is not None else p[1], p[1] if p[1] is not None else 99999))
    # un drapeau « en usage jusqu'à … » est un drapeau d'autrefois, d'où qu'il vienne
    if key == 'flags':
        for r in rows:
            if r[4] is not None and r[2] != 'historique':
                r[2] = 'historique'
    info = commons_info([r[7] for r in rows])
    imgs, keep = {}, []
    for r in rows:
        f = r[7]
        i = info.get(f)
        if not i or not lic_ok(i['lic']):
            skipped['licence'] += 1
            continue
        if f not in imgs:
            d = image_data(i)
            if not d:
                skipped['image'] += 1
                imgs[f] = None
                continue
            imgs[f] = [d, i['lic'], i['author'], i['licurl'] if i['licurl'].startswith('http') else '']
        if imgs[f] is None:
            skipped['image'] += 1
            continue
        keep.append(r)
    imgs = {k: v for k, v in imgs.items() if v}
    cats = {}
    for r in keep:
        cats[r[2]] = cats.get(r[2], 0) + 1
    meta = {'source': 'Wikidata (données, CC0) ; Wikimedia Commons (images : licence et auteur pour chacune)', 'licence': 'Données CC0 1.0 (Wikidata) ; images domaine public, CC0, CC BY ou CC BY-SA (Wikimedia Commons, voir chaque image)',
            'url': LIC_WD, 'built': wm.today(), 'family': key, 'title': fam['title'],
            'cols': ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'], 'rows': keep, 'imgs': imgs, 'cats': cats, 'skipped': skipped}
    size = wm.write_gz(out_dir, f'tv-{key}.json.gz', meta)
    print(f'tv-{key} : {len(keep)} images gardées ({len(imgs)} fichiers), {size / 1e6:.1f} Mo ; laissées de côté : {skipped}')
    return len(keep)


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit('usage : build_galeries.py <dossier de sortie> [famille …]  — familles : ' + ', '.join(FAMILIES))
    out, wanted = args[0], [a for a in args[1:] if a != 'tout'] or list(FAMILIES)
    bad = [w for w in wanted if w not in FAMILIES]
    if bad:
        sys.exit('famille inconnue : ' + ', '.join(bad))
    # la licence de Wikidata, relue au moment de fabriquer
    wm.licence_check('https://www.wikidata.org/w/index.php?title=Wikidata:Copyright&action=raw', 'Creative Commons CC0 License', '*/*')
    counts = {}
    for k in wanted:
        print(f'— {k} —')
        try:
            counts[k] = build(k, out)
        except Exception as e:  # noqa
            print(f'raté : {k} ({e})')
    print('Résumé :', json.dumps(counts, ensure_ascii=False))


if __name__ == '__main__':
    main()
