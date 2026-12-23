#!/usr/bin/env python3
"""🌪️ Les grandes tempêtes — assets/data/dop-tempetes.json.gz, depuis Wikidata (CC0 1.0, licence relue à chaque fabrication).

Ce qu'on prend : les éléments dont la nature (P31) est une sous-classe de « tempête » (Q81054) — tempêtes de vent européennes,
cyclones extratropicaux, derechos, tempêtes de neige… —, SAUF les cyclones tropicaux (Q8092 et ses sous-classes : déjà dans l'app,
lot J, assets/data/tj-cyclones.json.gz, NOAA IBTrACS) ; avec une date (P585, ou début P580 / fin P582) depuis 1500 ; les pays touchés
(P17, ou celui des lieux touchés ; sinon une « tempête hivernale en Europe », Q148942), les lieux touchés (P276) avec leur position (P625), la position propre (P625), le nombre de morts (P1120), les articles de
Wikipédia (lien seulement). Europe et Afrique du Nord (pays listés ci-dessous).
Les catalogues scientifiques (XWS, catalogue des tempêtes de Météo-France) : leur licence n'a pas pu être lue — en lien seulement
dans l'app (Réglages → 🧭 Données ouvertes en plus → « En lien seulement »).
  python3 -I scripts/donnees-ouvertes-plus/build_tempetes.py [dossier de sortie]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dop  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else dop.OUT
PAYS = ['FR', 'BE', 'LU', 'CH', 'DE', 'NL', 'GB', 'IE', 'ES', 'PT', 'IT', 'AT', 'DK', 'NO', 'SE', 'FI', 'PL', 'CZ', 'MC', 'AD', 'DZ', 'MA', 'TN']


def main():
    lic = dop.licence(dop.WIKIDATA_LICENCE)
    # beaucoup de tempêtes européennes (Lothar, Martin, Xynthia…) n'ont pas de pays (P17) : on garde aussi celles dont un lieu touché
    # (P276) est dans un de ces pays, et toutes les « tempêtes hivernales en Europe » (Q148942)
    rows = dop.sparql('''SELECT ?s ?sLabel ?d ?d1 ?d2 ?cc ?coord ?pl ?plLabel ?plc ?plcc ?dead ?fr ?en ?eu WHERE {
      { ?s wdt:P31 ?t . ?t wdt:P279* wd:Q81054 . } UNION { ?s wdt:P31 ?t . ?t wdt:P279* wd:Q1063457 . }
      FILTER NOT EXISTS { ?s wdt:P31/wdt:P279* wd:Q8092 }
      OPTIONAL { ?s wdt:P585 ?d } OPTIONAL { ?s wdt:P580 ?d1 } OPTIONAL { ?s wdt:P582 ?d2 }
      OPTIONAL { ?s wdt:P17 ?c . ?c wdt:P297 ?cc }
      OPTIONAL { ?s wdt:P625 ?coord }
      OPTIONAL { ?s wdt:P276 ?pl . OPTIONAL { ?pl wdt:P625 ?plc } OPTIONAL { ?pl wdt:P17 ?pc . ?pc wdt:P297 ?plcc } }
      OPTIONAL { ?s wdt:P1120 ?dead }
      BIND(EXISTS { ?s wdt:P31/wdt:P279* wd:Q148942 } AS ?eu)
      OPTIONAL { ?fr schema:about ?s ; schema:isPartOf <https://fr.wikipedia.org/> }
      OPTIONAL { ?en schema:about ?s ; schema:isPartOf <https://en.wikipedia.org/> }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". } }''')
    by = {}

    def pt(wkt):
        import re
        m = re.match(r'Point\(([-\d.]+) ([-\d.]+)\)', wkt or '')
        return (round(float(m.group(2)), 4), round(float(m.group(1)), 4)) if m else None
    for b in rows:
        q = dop.qid(dop.val(b, 's'))
        d = dop.day(dop.val(b, 'd')) or dop.day(dop.val(b, 'd1'))
        if not d or d < '1500-01-01':
            continue
        s = by.setdefault(q, {'q': q, 'n': dop.val(b, 'sLabel'), 'd': d, 'd2': dop.day(dop.val(b, 'd2')), 'cc': set(), 'lat': None, 'lon': None, 'pl': {}, 'dead': None, 'w': ''})
        s['d'] = min(s['d'], d)
        for k in ('cc', 'plcc'):
            if dop.val(b, k) in PAYS:
                s['cc'].add(dop.val(b, k))
        s['eu'] = s.get('eu') or dop.val(b, 'eu') == 'true'
        p = pt(dop.val(b, 'coord'))
        if p and s['lat'] is None:
            s['lat'], s['lon'] = p
        pp = pt(dop.val(b, 'plc'))
        if pp:
            s['pl'][dop.qid(dop.val(b, 'pl'))] = [dop.val(b, 'plLabel'), pp[0], pp[1]]
        if dop.val(b, 'dead').lstrip('+').isdigit():
            s['dead'] = max(s['dead'] or 0, int(dop.val(b, 'dead').lstrip('+')))
        s['w'] = s['w'] or dop.val(b, 'fr') or dop.val(b, 'en')
    out = []
    for s in by.values():
        if s['n'] == s['q']:
            continue  # sans nom en français ni en anglais
        if not s['cc'] and not s.get('eu'):
            continue  # hors d'Europe et d'Afrique du Nord
        out.append([s['q'], s['n'], s['d'], s['d2'], ' '.join(sorted(s['cc'])), s['lat'], s['lon'], s['dead'], list(s['pl'].values())[:40], s['w']])
    out.sort(key=lambda r: r[2])
    meta = dop.base_meta('Grandes tempêtes en Europe et en Afrique du Nord depuis 1500 (hors cyclones tropicaux, déjà dans l’app)', 'Wikidata',
                         'https://www.wikidata.org/wiki/Q81054', lic, fields=['q', 'n', 'd', 'd2', 'cc', 'lat', 'lon', 'dead', 'pl', 'w'], rows=out,
                         credit='Données : Wikidata (CC0 1.0). Les articles de Wikipédia sont des liens (non recopiés).')
    dop.write_gz('dop-tempetes.json.gz', meta, OUT)


if __name__ == '__main__':
    main()
