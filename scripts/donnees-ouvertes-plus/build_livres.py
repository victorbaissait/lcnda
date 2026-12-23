#!/usr/bin/env python3
"""📚 Livres libres pour la liseuse — assets/data/dop-livres.json.gz : un CATALOGUE (titres, auteurs, dates, liens), jamais les livres.

Deux sources, chacune avec sa licence relue à chaque fabrication :
  - Wikisource en français : les éditions (Q3331189) en français (P407 = Q150) qui ont une page sur fr.wikisource.org, d'auteur
    (P50) mort depuis plus de 70 ans (P570) — Wikidata (CC0 1.0). Le livre se télécharge, sur un clic dans l'app, par l'export
    EPUB officiel de Wikisource (ws-export.wmcloud.org ; textes du domaine public, mise en forme des contributeurs de Wikisource
    sous CC BY-SA 4.0 : les crédits sont dans le fichier EPUB).
  - Standard Ebooks : la liste des dépôts de l'organisation « standardebooks » (API REST de GitHub), le fichier src/epub/content.opf
    de chacun (titre, auteur, langue, sujets) et son LICENSE.md, qui doit dire « CC0 1.0 Universal » (sinon le livre est écarté) ;
    l'année de mort de l'auteur vient de Wikidata (par l'article de Wikipédia nommé dans content.opf) : seuls les auteurs morts
    depuis plus de 70 ans restent (les textes sont libres aux États-Unis, mais l'app est utilisée en France).
  DOP_GITHUB_TOKEN (facultatif) : le jeton de l'atelier GitHub, pour ne pas buter sur la limite de 60 appels par heure.
  python3 -I scripts/donnees-ouvertes-plus/build_livres.py [dossier de sortie] [ws|se …]
"""
import json, os, re, sys, time, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dop  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1] in ('ws', 'se') else dop.OUT
ONLY = {a for a in sys.argv[1:] if a in ('ws', 'se')} or {'ws', 'se'}
CUTOFF = int(time.strftime('%Y')) - 71   # mort au plus tard cette année-là : libre en France au 1er janvier
TOKEN = os.environ.get('DOP_GITHUB_TOKEN', '').strip()
SE_SKIP = re.compile(r'^(tools|web|manual|sublime|standard-blackletter|\.github|ebook-template|pdf)', re.I)
THEMES = [('roman', r'roman|novel|fiction'), ('memoires', r'm[ée]moire|souvenir|autobiograph|journal|memoir|diar'), ('metiers', r'm[ée]tier|ouvrier|artisan|paysan|labour|work'),
          ('village', r'village|campagne|paroisse|monograph|commune|rural|country life'), ('guerre', r'guerre|war|soldat|bataille'), ('voyage', r'voyage|travel|journey'),
          ('enfance', r'enfan|child|[ée]cole|school'), ('histoire', r'histoire|history|chronique')]


def themes(*txt):
    t = ' '.join(x for x in txt if x).lower()
    return ' '.join(k for k, rx in THEMES if re.search(rx, t))


def wikisource():
    # seulement les pages principales (pas de « / » après /wiki/ : un chapitre est une sous-page) ; le genre par l'œuvre (P629 → P136)
    rows = dop.sparql(f'''SELECT ?e ?art ?eLabel ?aLabel ?ad ?pub ?gLabel WHERE {{
      ?art schema:isPartOf <https://fr.wikisource.org/> ; schema:about ?e .
      FILTER(!CONTAINS(SUBSTR(STR(?art), 32), "/"))
      ?e wdt:P31 wd:Q3331189 ; wdt:P407 wd:Q150 ; wdt:P50 ?a .
      ?a wdt:P570 ?ad . FILTER(YEAR(?ad) <= {CUTOFF})
      OPTIONAL {{ ?e wdt:P577 ?pub }}
      OPTIONAL {{ ?e wdt:P629 ?w . ?w wdt:P136 ?g }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "fr". ?e rdfs:label ?eLabel . ?a rdfs:label ?aLabel . ?g rdfs:label ?gLabel . }}
    }} LIMIT 40000''')
    out = {}
    for b in rows:
        art = dop.val(b, 'art')
        page = urllib.parse.unquote(art.rsplit('/wiki/', 1)[-1]).replace('_', ' ')
        if not page or '/' in page:
            continue  # une sous-page (un chapitre) : le livre entier est sa page principale
        q = dop.qid(dop.val(b, 'e'))
        y = dop.day(dop.val(b, 'pub'))[:4]
        g = dop.val(b, 'gLabel')
        if q in out:
            if g and g not in out[q]['genre']:
                out[q]['genre'] = ', '.join(x for x in (out[q]['genre'], g) if x)[:120]; out[q]['theme'] = themes(page, out[q]['genre'])
            continue
        out.setdefault(q, {'id': q, 'src': 'ws', 'lang': 'fr', 'title': (lambda l: l if l and not re.fullmatch(r'Q\d+', l) else page)(dop.val(b, 'eLabel')), 'author': dop.val(b, 'aLabel'), 'ad': int(dop.day(dop.val(b, 'ad'))[:4] or 0),
                           'year': int(y) if y.isdigit() else None, 'genre': g[:120], 'page': page,
                           'theme': themes(page, g)})
    dop.log(f'Wikisource : {len(out)} livres')
    return list(out.values())


def gh(url):
    return dop.get_json(url, headers={'Authorization': f'Bearer {TOKEN}'} if TOKEN else None, cache=False)


def standard_ebooks():
    repos, page = [], 1
    while True:
        part = gh(f'https://api.github.com/orgs/standardebooks/repos?per_page=100&page={page}&type=public')
        if not part:
            break
        repos += [r for r in part if not r.get('archived') and '_' in r['name'] and not SE_SKIP.match(r['name'])]
        page += 1
        if page > 40:
            break
    dop.log(f'Standard Ebooks : {len(repos)} dépôts')
    books, wp = [], {}
    for r in repos:
        name, br = r['name'], r.get('default_branch') or 'master'
        base = f'https://raw.githubusercontent.com/standardebooks/{name}/{br}'
        try:
            lic = dop.get(f'{base}/LICENSE.md', 'text/plain').decode('utf-8', 'replace')
            if 'CC0 1.0 Universal' not in lic[:400]:
                dop.log(f'  {name} : LICENSE.md ne dit pas CC0 1.0 — écarté'); continue
            opf = dop.get(f'{base}/src/epub/content.opf', 'application/xml').decode('utf-8', 'replace')
        except Exception as e:  # noqa
            dop.log(f'  {name} : {e}'); continue
        title = re.search(r'<dc:title id="title">([^<]+)</dc:title>', opf) or re.search(r'<dc:title[^>]*>([^<]+)</dc:title>', opf)
        author = re.search(r'<dc:creator id="author">([^<]+)</dc:creator>', opf) or re.search(r'<dc:creator[^>]*>([^<]+)</dc:creator>', opf)
        lang = re.search(r'<dc:language>([^<]+)</dc:language>', opf)
        subj = re.findall(r'<dc:subject[^>]*>([^<]+)</dc:subject>', opf) + re.findall(r'property="se:subject">([^<]+)<', opf)
        awp = re.search(r'<meta property="se:url.encyclopedia.wikipedia" refines="#author">([^<]+)</meta>', opf)
        if not title or not author:
            continue
        b = {'id': name, 'src': 'se', 'lang': (lang.group(1) if lang else 'en')[:2], 'title': title.group(1).strip(), 'author': author.group(1).strip(), 'ad': None,
             'year': None, 'genre': ', '.join(subj)[:120], 'page': '', 'theme': themes(title.group(1), ' '.join(subj))}
        if awp:
            wp.setdefault(awp.group(1).strip(), []).append(b)
        books.append(b)
    keys = list(wp)
    for i in range(0, len(keys), 150):
        vals = ' '.join(f'<{k}>' for k in keys[i:i + 150] if re.match(r'^https://en\.wikipedia\.org/wiki/[^\s<>"]+$', k))
        if not vals:
            continue
        for x in dop.sparql(f'SELECT ?art ?d WHERE {{ VALUES ?art {{ {vals} }} ?art schema:about ?a . ?a wdt:P570 ?d }}'):
            for b in wp.get(dop.val(x, 'art'), []):
                y = dop.day(dop.val(x, 'd'))[:4]
                if y.isdigit():
                    b['ad'] = max(b['ad'] or 0, int(y))
    kept = [b for b in books if b['ad'] and b['ad'] <= CUTOFF]
    dop.log(f'Standard Ebooks : {len(kept)} livres d’auteurs morts au plus tard en {CUTOFF} (sur {len(books)})')
    return kept


def main():
    lic = dop.licence(dop.WIKIDATA_LICENCE)
    old = {}
    try:
        import gzip
        prev = json.load(gzip.open(os.path.join(OUT, 'dop-livres.json.gz')))
        for r in prev.get('rows', []):
            old.setdefault(r[1], []).append(r)
    except Exception:  # noqa
        pass
    F = ['id', 'src', 'lang', 'title', 'author', 'ad', 'year', 'genre', 'page', 'theme']
    rows = []
    for src, fn in (('ws', wikisource), ('se', standard_ebooks)):
        if src in ONLY:
            rows += [[b[k] for k in F] for b in fn()]
        else:
            rows += old.get(src, [])   # la partie non refaite garde ses lignes
    rows.sort(key=lambda r: (r[1], r[4] or '', r[3]))
    meta = dop.base_meta('Livres libres : catalogue de Wikisource (français) et de Standard Ebooks (CC0) — auteurs morts depuis plus de 70 ans',
                         'Wikidata ; Wikisource ; Standard Ebooks', 'https://fr.wikisource.org/', lic, fields=F, rows=rows, cutoff=CUTOFF,
                         sources=[['Wikisource (textes du domaine public ; mise en forme CC BY-SA 4.0)', 'https://fr.wikisource.org/wiki/Wikisource:Droit_d%E2%80%99auteur'],
                                  ['Standard Ebooks (CC0 1.0, LICENSE.md de chaque livre)', 'https://standardebooks.org/'], ['Wikidata (CC0 1.0)', 'https://www.wikidata.org/wiki/Wikidata:Copyright']],
                         credit='Catalogue seulement : chaque livre se télécharge sur un clic depuis sa source (export EPUB officiel de Wikisource, page du livre sur Standard Ebooks).')
    dop.write_gz('dop-livres.json.gz', meta, OUT)


if __name__ == '__main__':
    main()
