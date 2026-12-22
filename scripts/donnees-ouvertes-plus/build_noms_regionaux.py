#!/usr/bin/env python3
"""🗣️ Les noms des communes dans les langues régionales — assets/data/dop-noms-regionaux.json.gz, depuis Wikidata (CC0 1.0,
licence relue à chaque fabrication).

Pour chaque élément Wikidata qui a un code INSEE de commune (P374) : son nom en français (libellé « fr ») et ses noms dans les
langues régionales de France et des pays voisins — libellés (rdfs:label) en breton, occitan, basque, catalan, corse, alsacien
(alémanique, code gsw), francoprovençal, picard, wallon, normand, flamand occidental, ligure, piémontais, allemand, italien,
romanche ; plus les noms officiels (P1448) et noms dans la langue d'origine (P1705) écrits dans ces langues.
Une requête par langue (la question d'un coup dépasse le temps permis du service).
La base officielle des noms bretons (KerOfis, Office public de la langue bretonne) : licence non trouvée → lien seulement.
  python3 -I scripts/donnees-ouvertes-plus/build_noms_regionaux.py [dossier de sortie]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dop  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else dop.OUT
LANGS = ['br', 'oc', 'eu', 'ca', 'co', 'gsw', 'frp', 'pcd', 'wa', 'nrm', 'vls', 'lij', 'pms', 'de', 'it', 'rm']


def chunked(q):
    """une grosse question, coupée par le premier chiffre du code INSEE (la réponse entière, ≈ 35 000 lignes, arrive parfois coupée)"""
    for d in '0123456789':
        yield from dop.sparql(q.replace('#FILTRE#', f'FILTER(STRSTARTS(?insee, "{d}"))'))


def main():
    lic = dop.licence(dop.WIKIDATA_LICENCE)
    fr, qs, names = {}, {}, {}
    for b in chunked('SELECT ?c ?insee ?l WHERE { ?c wdt:P374 ?insee . #FILTRE# ?c rdfs:label ?l . FILTER(LANG(?l) = "fr") }'):
        i = dop.val(b, 'insee').upper()
        fr.setdefault(i, dop.val(b, 'l')); qs.setdefault(i, dop.qid(dop.val(b, 'c')))
    dop.log(f'communes (nom français) : {len(fr)}')
    for lang in LANGS:
        n = 0
        for b in chunked(f'SELECT ?insee ?l WHERE {{ ?c wdt:P374 ?insee . #FILTRE# ?c rdfs:label ?l . FILTER(LANG(?l) = "{lang}") }}'):
            i = dop.val(b, 'insee').upper(); l = dop.val(b, 'l')
            if i in fr and l and l != fr[i]:
                names.setdefault(i, {}).setdefault(lang, l); n += 1
        dop.log(f'  {lang} : {n}')
    vals = ' '.join(f'"{x}"' for x in LANGS)
    for prop in ('P1448', 'P1705'):
        for b in dop.sparql(f'SELECT ?insee ?l (LANG(?l) AS ?lg) WHERE {{ ?c wdt:P374 ?insee ; wdt:{prop} ?l . FILTER(LANG(?l) IN ({vals.replace(" ", ", ")})) }}'):
            i = dop.val(b, 'insee').upper(); l = dop.val(b, 'l'); lg = dop.val(b, 'lg')
            if i in fr and l and l != fr[i]:
                names.setdefault(i, {}).setdefault(lg, l)
    rows = [[i, qs[i], fr[i], names[i]] for i in sorted(names)]
    meta = dop.base_meta('Noms des communes dans les langues régionales (breton, occitan, basque, catalan, corse, alsacien…)', 'Wikidata',
                         'https://www.wikidata.org/wiki/Property:P374', lic, fields=['insee', 'q', 'fr', 'names'], rows=rows, langs=LANGS,
                         credit='Données : Wikidata (CC0 1.0) — libellés, noms officiels (P1448) et noms dans la langue d’origine (P1705).')
    dop.write_gz('dop-noms-regionaux.json.gz', meta, OUT)


if __name__ == '__main__':
    main()
