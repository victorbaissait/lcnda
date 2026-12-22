#!/usr/bin/env python3
"""👑 Qui gouvernait ? — assets/data/dop-regnes.json.gz, depuis Wikidata (CC0 1.0, licence relue à chaque fabrication).

Complète ce que l'app a déjà (assets/data/dp-pouvoir.json.gz, scripts/droit-pouvoir : chefs de l'État de la France, chefs d'État
des pays d'aujourd'hui par P35, préfets, évêques, maires) par :
  - regimes_fr : les régimes politiques de la France (royaume, monarchie constitutionnelle, Ire République, Convention, Directoire,
    Consulat, Premier Empire, Restauration, Cent-Jours, monarchie de Juillet, IIe République, Second Empire, IIIe République,
    régime de Vichy, Gouvernement provisoire, IVe et Ve République) — dates de début (P571) et de fin (P576) LUES dans Wikidata ;
  - states : les États anciens (sous-classes de « pays historique », Q3024240) qui ont une fonction de chef d'État (P1906) et une
    capitale (P36) ; le pays d'aujourd'hui = celui de leur capitale (P17 → code ISO P297) ; leurs dates ;
  - holders : les titulaires de ces fonctions (P39 avec date de début P580, fin P582), depuis 1500.
Faits seulement : nom, fonction, dates. Aucun texte, aucune opinion.
  python3 -I scripts/donnees-ouvertes-plus/build_regnes.py [dossier de sortie]
"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dop  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else dop.OUT
# les régimes de la France : éléments vérifiés le 2026-12-22 (libellé et dates relus à chaque fabrication)
REGIMES_FR = ['Q70972', 'Q69323', 'Q58296', 'Q219825', 'Q219817', 'Q877619', 'Q71084', 'Q207162', 'Q199955', 'Q58202', 'Q58326', 'Q71092', 'Q70802', 'Q69808',
              'Q783684', 'Q69829', 'Q200686']
# les pays d'aujourd'hui dont on cherche les États anciens (par paquets : une grosse requête d'un coup dépasse le temps permis)
PAYS = ['DE', 'IT', 'ES', 'PT', 'BE', 'NL', 'LU', 'CH', 'AT', 'CZ', 'SK', 'HU', 'PL', 'GB', 'IE', 'DK', 'NO', 'SE', 'FI', 'RU', 'HR', 'SI', 'RS', 'RO', 'GR',
        'DZ', 'MA', 'TN', 'FR']
SINCE = '1500-01-01'


def label_fix(qs):
    out = {}
    qs = sorted(set(qs))
    for i in range(0, len(qs), 200):
        vals = ' '.join('wd:' + x for x in qs[i:i + 200])
        for b in dop.sparql(f'SELECT ?x ?l WHERE {{ VALUES ?x {{ {vals} }} ?x rdfs:label ?l . FILTER(LANG(?l) IN ("fr","en","mul")) }}'):
            out.setdefault(dop.qid(dop.val(b, 'x')), dop.val(b, 'l'))
    return out


def regimes():
    vals = ' '.join('wd:' + q for q in REGIMES_FR)
    rows = dop.sparql(f'''SELECT ?x ?xLabel ?s ?e WHERE {{ VALUES ?x {{ {vals} }} OPTIONAL {{ ?x wdt:P571 ?s }} OPTIONAL {{ ?x wdt:P576 ?e }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "fr,en". }} }}''')
    by = {}
    for b in rows:
        q = dop.qid(dop.val(b, 'x'))
        r = by.setdefault(q, {'q': q, 'n': dop.val(b, 'xLabel'), 's': '', 'e': ''})
        s, e = dop.day(dop.val(b, 's')), dop.day(dop.val(b, 'e'))
        r['s'] = min(filter(None, [r['s'], s]), default='')   # deux dates de début : la plus ancienne
        r['e'] = max(filter(None, [r['e'], e]), default='')
    # les Cent-Jours n'ont pas toujours de dates : sans date, on ne garde pas (rien d'inventé)
    out = [r for r in by.values() if r['s']]
    return sorted(out, key=lambda r: r['s'])


def states():
    out = {}
    for i in range(0, len(PAYS), 5):
        part = PAYS[i:i + 5]
        cc = ', '.join(f'"{c}"' for c in part)
        rows = dop.sparql(f'''SELECT ?st ?stLabel ?off ?offLabel ?cc ?s ?e WHERE {{
          ?st wdt:P31/wdt:P279* wd:Q3024240 ; wdt:P1906 ?off ; wdt:P36 ?cap . ?cap wdt:P17 ?c . ?c wdt:P297 ?cc . FILTER(?cc IN ({cc}))
          OPTIONAL {{ ?st wdt:P571 ?s }} OPTIONAL {{ ?st wdt:P576 ?e }}
          SERVICE wikibase:label {{ bd:serviceParam wikibase:language "fr,en". }} }}''')
        for b in rows:
            q = dop.qid(dop.val(b, 'st'))
            e = dop.day(dop.val(b, 'e'))
            if e and e < SINCE:
                continue
            st = out.setdefault(q, {'q': q, 'n': dop.val(b, 'stLabel'), 'cc': [], 's': '', 'e': '', 'off': {}})
            c = dop.val(b, 'cc')
            if c and c not in st['cc']:
                st['cc'].append(c)
            st['s'] = min(filter(None, [st['s'], dop.day(dop.val(b, 's'))]), default='')
            st['e'] = max(filter(None, [st['e'], e]), default='')
            st['off'][dop.qid(dop.val(b, 'off'))] = dop.val(b, 'offLabel')
        dop.log(f'  États anciens {part} : {len(out)} en tout')
    return out


def holders(st):
    offices = {}
    for s in st.values():
        for o, lab in s['off'].items():
            offices.setdefault(o, {'lab': lab, 'states': []})['states'].append(s['q'])
    keys = sorted(offices)
    out, seen = [], set()
    for i in range(0, len(keys), 40):
        vals = ' '.join('wd:' + x for x in keys[i:i + 40])
        rows = dop.sparql(f'''SELECT ?off ?p ?pLabel ?s ?e WHERE {{ VALUES ?off {{ {vals} }}
          ?p p:P39 ?x . ?x ps:P39 ?off ; pq:P580 ?s . OPTIONAL {{ ?x pq:P582 ?e }}
          FILTER NOT EXISTS {{ ?x wikibase:rank wikibase:DeprecatedRank }}
          SERVICE wikibase:label {{ bd:serviceParam wikibase:language "fr,en". }} }}''')
        miss = [dop.qid(dop.val(b, 'p')) for b in rows if re.fullmatch(r'Q\d+', dop.val(b, 'pLabel'))]
        fix = label_fix(miss) if miss else {}
        for b in rows:
            p, o = dop.qid(dop.val(b, 'p')), dop.qid(dop.val(b, 'off'))
            s, e = dop.day(dop.val(b, 's')), dop.day(dop.val(b, 'e'))
            if not s or (e and e < SINCE):
                continue
            n = dop.val(b, 'pLabel'); n = fix.get(p, n) if re.fullmatch(r'Q\d+', n) else n
            for stq in offices[o]['states']:
                S = st[stq]
                # le titulaire pendant la vie de l'État seulement (une même fonction a pu servir à plusieurs États successifs)
                if (S['e'] and s > S['e']) or (S['s'] and e and e < S['s']):
                    continue
                k = (p, stq, s)
                if k in seen:
                    continue
                seen.add(k)
                out.append({'q': p, 'n': n, 'off': o, 'offn': offices[o]['lab'], 'st': stq, 's': s, 'e': e})
        dop.log(f'  titulaires : {len(out)}')
    return sorted(out, key=lambda h: (h['st'], h['s']))


def main():
    lic = dop.licence(dop.WIKIDATA_LICENCE)
    reg = regimes()
    st = states()
    hol = holders(st)
    used = {h['st'] for h in hol}
    st_list = [{'q': s['q'], 'n': s['n'], 'cc': s['cc'], 's': s['s'], 'e': s['e'], 'off': sorted(s['off'])} for s in st.values() if s['q'] in used]
    meta = dop.base_meta('Régimes de la France ; États anciens et leurs souverains depuis 1500 (pour « Qui gouvernait ? »)', 'Wikidata',
                         'https://www.wikidata.org/', lic, regimes_fr=reg, states=sorted(st_list, key=lambda s: (s['cc'][0] if s['cc'] else '', s['s'])), holders=hol,
                         rows=len(hol), credit='Données : Wikidata (CC0 1.0), service de requêtes query.wikidata.org. Faits seulement (noms, fonctions, dates).')
    dop.write_gz('dop-regnes.json.gz', meta, OUT)


if __name__ == '__main__':
    main()
