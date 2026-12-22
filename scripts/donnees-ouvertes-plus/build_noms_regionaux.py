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
import re
import unicodedata

import dop  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else dop.OUT
LANGS = ['br', 'oc', 'eu', 'ca', 'co', 'gsw', 'frp', 'pcd', 'wa', 'nrm', 'vls', 'lij', 'pms', 'de', 'it', 'rm']


OC = {'04', '05', '06', '07', '09', '11', '12', '13', '15', '16', '19', '23', '24', '26', '30', '31', '32', '33', '34', '40', '43', '46', '47', '48', '63', '64', '65', '81', '82', '83', '84', '87', '03', '17', '66'}
# chaque langue là où on la parle (sinon les Wikipédias en catalan, occitan… donnent un nom à toutes les communes de France : des exonymes)
WHERE = {'de': {'57', '67', '68'}, 'it': {'2A', '2B', '06', '73', '74'}, 'ca': {'66'}, 'eu': {'64'}, 'co': {'2A', '2B'}, 'br': {'22', '29', '35', '44', '56'},
         'gsw': {'57', '67', '68', '90'}, 'vls': {'59'}, 'pcd': {'02', '59', '60', '62', '80', '76'}, 'wa': {'08'}, 'nrm': {'14', '27', '50', '61', '76'},
         'frp': {'01', '38', '39', '42', '69', '71', '73', '74', '25', '70'}, 'lij': {'06'}, 'pms': {'04', '05', '06', '73'}, 'oc': OC, 'rm': set()}


def fold(s):
    s = unicodedata.normalize('NFD', (s or '').lower())
    return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in s if unicodedata.category(c) != 'Mn')).strip()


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
    vals = ' '.join(f'"{x}"' for x in LANGS)
    # toutes les langues d'un coup, sans les libellés identiques au français (l'allemand et l'italien le sont presque partout) : 10 questions
    n = {}
    for b in chunked(f'SELECT ?insee ?l (LANG(?l) AS ?lg) WHERE {{ ?c wdt:P374 ?insee . #FILTRE# ?c rdfs:label ?fr . FILTER(LANG(?fr) = "fr") '
                     f'?c rdfs:label ?l . FILTER(LANG(?l) IN ({vals.replace(" ", ", ")})) FILTER(STR(?l) != STR(?fr)) }}'):
        i = dop.val(b, 'insee').upper(); l = dop.val(b, 'l'); lg = dop.val(b, 'lg')
        if i in fr and l and fold(l) != fold(fr[i]) and (lg not in WHERE or i[:2] in WHERE[lg]):
            names.setdefault(i, {}).setdefault(lg, l); n[lg] = n.get(lg, 0) + 1
    dop.log('  ' + ', '.join(f'{k} : {v}' for k, v in sorted(n.items(), key=lambda x: -x[1])))
    for prop in ('P1448', 'P1705'):
        for b in dop.sparql(f'SELECT ?insee ?l (LANG(?l) AS ?lg) WHERE {{ ?c wdt:P374 ?insee ; wdt:{prop} ?l . FILTER(LANG(?l) IN ({vals.replace(" ", ", ")})) }}'):
            i = dop.val(b, 'insee').upper(); l = dop.val(b, 'l'); lg = dop.val(b, 'lg')
            if i in fr and l and fold(l) != fold(fr[i]) and (lg not in WHERE or i[:2] in WHERE[lg]):
                names.setdefault(i, {}).setdefault(lg, l)
    rows = [[i, qs[i], fr[i], names[i]] for i in sorted(names)]
    meta = dop.base_meta('Noms des communes dans les langues régionales (breton, occitan, basque, catalan, corse, alsacien…)', 'Wikidata',
                         'https://www.wikidata.org/wiki/Property:P374', lic, fields=['insee', 'q', 'fr', 'names'], rows=rows, langs=LANGS,
                         credit='Données : Wikidata (CC0 1.0) — libellés, noms officiels (P1448) et noms dans la langue d’origine (P1705).')
    dop.write_gz('dop-noms-regionaux.json.gz', meta, OUT)


if __name__ == '__main__':
    main()
