#!/usr/bin/env python3
"""LCNDA — données ouvertes de l'Insee livrées avec l'app (assets/data), lues par lib/insee_donnees.php.

  insee-etat-civil.json.gz   naissances et décès domiciliés par commune, 2008 → 2025, géographie au 1er janvier 2026
                             https://www.insee.fr/fr/statistiques/1893255 (naissances) et /1893253 (décès)
  insee-esperance-vie.json.gz  DEP4 — décès, mortalité et espérance de vie par département, séries depuis 1975
                             https://www.insee.fr/fr/statistiques/8999023

Licence : Licence Ouverte / Open Licence 2.0 (Etalab) — mentions légales de l'Insee (https://www.insee.fr/fr/information/2008466) :
« Source : Insee », avec la date de mise à jour. Seulement les fichiers à télécharger proposés par l'Insee (pas de pages
lues une à une), un User-Agent qui dit qui demande, une pause entre deux fichiers.

L'historique des communes (COG, « communes depuis 1943 » et « événements sur les communes ») est déjà livré avec l'app :
data/reference/frontieres/com.csv et mvt.csv (lib/cartes_plus.php, lib/commune_histoire.php) — il n'est pas recopié ici.

  python3 scripts/insee/build-insee.py [--cache DOSSIER] [--dossier assets/data] [--seulement etat,ev]
"""
import argparse, csv, datetime, gzip, io, json, os, re, sys, time, urllib.request, zipfile

UA = 'LCNDA-genealogie/1.0 (fabrication des donnees de l app ; https://github.com/victorbaissait/lcnda)'
BASE = 'https://www.insee.fr/fr/statistiques/fichier/'
LICENCE = 'Licence Ouverte / Open Licence 2.0 (Etalab)'
LICENCE_URL = 'https://www.insee.fr/fr/information/2008466'


def fetch(url, cache):
    os.makedirs(cache, exist_ok=True)
    path = os.path.join(cache, re.sub(r'[^A-Za-z0-9._-]+', '_', url.split('/fichier/')[-1]))
    if not os.path.exists(path) or os.path.getsize(path) < 100:
        print('↓', url, file=sys.stderr)
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=180) as r, open(path + '.part', 'wb') as f:
            f.write(r.read())
        os.replace(path + '.part', path)
        time.sleep(2)
    return path


def write(out, name, data):
    f = os.path.join(out, name)
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    with open(f, 'wb') as h:
        h.write(gzip.compress(raw, 9, mtime=0))
    print(f'{f} : {os.path.getsize(f)} octets', file=sys.stderr)


def xlsx_rows(zpath, sheet):
    import openpyxl
    data = zipfile.ZipFile(zpath).read([n for n in zipfile.ZipFile(zpath).namelist() if n.endswith('.xlsx')][0]) if zpath.endswith('.zip') else open(zpath, 'rb').read()
    wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    return wb, (wb[sheet] if sheet else None)


def etat_civil(args):
    out = {}
    years = None
    for kind, page, name in [('n', '1893255', 'base_naissances_2008-2025_geo2026_xlsx.zip'), ('d', '1893253', 'base_deces_2008-2025_geo2026_xlsx.zip')]:
        wb, _ = xlsx_rows(fetch(f'{BASE}{page}/{name}', args.cache), None)
        for sh in ('COM', 'ARM'):
            it = wb[sh].iter_rows(values_only=True)
            head = [str(h) for h in next(it)]
            ys = [int(h) for h in head[2:] if h and h.isdigit()]
            years = years or ys
            if ys != years:
                raise SystemExit(f'années différentes : {ys} / {years}')
            for r in it:
                if not r or not r[0]:
                    continue
                code = str(r[0]).strip()
                e = out.setdefault(code, {'nom': str(r[1] or '').strip(), 'n': None, 'd': None, 'arm': sh == 'ARM'})
                e[kind] = [v if isinstance(v, int) else None for v in r[2:2 + len(years)]]  # vm / so → null
    communes = [[c, e['nom'], e['n'], e['d']] + ([1] if e['arm'] else []) for c, e in sorted(out.items())]
    write(args.dossier, 'insee-etat-civil.json.gz', {
        'v': 1, 'built': datetime.date.today().isoformat(), 'years': years,
        'title': 'Naissances et décès domiciliés par commune, 2008 → 2025 (géographie au 1er janvier 2026)',
        'source': 'Insee, statistiques de l’état civil', 'url': 'https://www.insee.fr/fr/statistiques/1893255', 'url_deces': 'https://www.insee.fr/fr/statistiques/1893253',
        'licence': LICENCE, 'licence_url': LICENCE_URL, 'maj': '2026-07-09',
        'note': 'Naissances : au domicile de la mère ; décès : au domicile de la personne décédée. Arrondissements de Paris, Lyon et Marseille à part. Valeur manquante (commune rétablie) : vide.',
        'fields': ['code', 'nom', 'naissances', 'deces', 'arrondissement'], 'communes': communes})


def esperance(args):
    wb, _ = xlsx_rows(fetch(f'{BASE}8999023/4_Deces_mortalite_espvie_depreg.xlsx', args.cache), None)
    deps, regs, fr = {}, {}, {}
    num = lambda v: v if isinstance(v, (int, float)) else None
    for sh in wb.worksheets:
        if not sh.title.isdigit():
            continue
        y = int(sh.title)
        for r in sh.iter_rows(min_row=7, values_only=True):
            if not r or not r[0]:
                continue
            label, code = str(r[0]).strip(), (str(r[1]).strip() if r[1] is not None else '')
            vals = [num(r[2]), num(r[3]), num(r[4]), num(r[5])]  # décès, taux brut ‰, EV femmes, EV hommes
            if code and len(code) > 2:
                deps.setdefault(code[2:], {'nom': label, 'reg': code[:2], 'y': {}})['y'][y] = vals
                deps[code[2:]]['nom'] = label
            elif code:
                regs.setdefault(code, {'nom': label, 'y': {}})['y'][y] = vals
                regs[code]['nom'] = label
            elif label.startswith('France'):
                fr.setdefault(label.split(' (')[0], {})[y] = vals
    years = sorted({y for d in deps.values() for y in d['y']})
    pack = lambda d: [d.get(y) for y in years]
    write(args.dossier, 'insee-esperance-vie.json.gz', {
        'v': 1, 'built': datetime.date.today().isoformat(), 'years': years,
        'title': 'Décès, mortalité et espérance de vie à la naissance par département (DEP4), depuis 1975',
        'source': 'Insee, statistiques de l’état civil, recensements et estimations de population', 'url': 'https://www.insee.fr/fr/statistiques/8999023',
        'licence': LICENCE, 'licence_url': LICENCE_URL, 'maj': 'juin 2026 (dernière année provisoire)',
        'fields': ['deces', 'taux_mortalite', 'ev_femmes', 'ev_hommes'],
        'deps': {c: {'nom': d['nom'], 'reg': d['reg'], 'v': pack(d['y'])} for c, d in sorted(deps.items())},
        'regions': {c: {'nom': d['nom'], 'v': pack(d['y'])} for c, d in sorted(regs.items())},
        'france': {k: pack(v) for k, v in fr.items()}})


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('--cache', default='insee-cache')
    a.add_argument('--dossier', default=os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'data'))
    a.add_argument('--seulement', default='etat,ev')
    args = a.parse_args()
    only = set(args.seulement.split(','))
    if 'etat' in only: etat_civil(args)
    if 'ev' in only: esperance(args)
