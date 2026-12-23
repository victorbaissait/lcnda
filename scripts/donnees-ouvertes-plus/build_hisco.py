#!/usr/bin/env python3
"""🧑‍🏭 Les métiers classés pour toute l'Europe (HISCO) — assets/data/dop-hisco.json.gz.

HISCO (Historical International Standard Classification of Occupations, Van Leeuwen, Maas et Miles) range les intitulés de métiers
anciens de nombreux pays sous un même code : « laboureur », « Bauer », « boer » → le même métier. Les fichiers viennent des dépôts
OFFICIELS Dataverse (API native : /api/datasets/:persistentId/ puis /api/access/datafile/<id>) :
  - Institut international d'histoire sociale (IISH) : « Files from HISCO database » (hdl:10622/JA9B8O) ;
  - DataverseNL : HSN « Standardized, HISCO-coded and classified occupational titles » (doi:10.34894/TCFH8N).
La LICENCE de chaque jeu est lue dans sa notice Dataverse à chaque fabrication : seulement CC0, CC BY ou CC BY-SA ; sinon le jeu est
SAUTÉ (et si aucun n'est ouvert, rien n'est écrit : l'app garde alors seulement le lien vers le site History of Work). Lu le 2026-12-23 :
le jeu HSN (DataverseNL) est sous CC BY-SA 4.0 ; le dépôt de l'IISH refuse la lecture automatique (403) : sauté.
Colonnes reconnues par leur nom (intitulé / code HISCO / langue / pays / HISCLASS) ; codes négatifs (inconnu) écartés.
🇫🇷 La liste HSN est en néerlandais. hisco-fr.tsv (écrit pour LCNDA) dit, pour les métiers courants des actes français, le même métier en
néerlandais ; chaque intitulé français reçoit ainsi le code que HSN donne à ce métier. Le paquet dit cette modification (CC BY-SA le demande)
et reste sous la même licence.
  python3 -I scripts/donnees-ouvertes-plus/build_hisco.py [dossier de sortie]
  python3 -I scripts/donnees-ouvertes-plus/build_hisco.py --parse fichier.tsv     (essai : imprime les lignes lues)
"""
import csv, io, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dop  # noqa: E402

FR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hisco-fr.tsv')
SKIP = re.compile(r'^HSN_DOUBLE_', re.I)   # les intitulés doubles : leur « code » n'est qu'un numéro d'ordre
SOURCES = [{'api': 'https://datasets.iisg.amsterdam', 'pid': 'hdl:10622/JA9B8O', 'name': 'IISH — Files from HISCO database'},
           {'api': 'https://dataverse.nl', 'pid': 'doi:10.34894/TCFH8N', 'name': 'HSN — Standardized, HISCO-coded and classified occupational titles', 'lang': 'nl'}]   # (un fichier sans colonne de langue : celle du jeu)
OPEN = re.compile(r'^(cc0|cc[- ]?by(?:[- ]sa)?)\b|creativecommons\.org/(publicdomain/zero|licenses/by(-sa)?/)', re.I)
CLOSED = re.compile(r'\b(nc|nd|non[- ]?commercial|no[- ]?deriv)', re.I)
LANG = {'dutch': 'nl', 'nederlands': 'nl', 'english': 'en', 'french': 'fr', 'francais': 'fr', 'german': 'de', 'deutsch': 'de', 'swedish': 'sv', 'norwegian': 'no', 'danish': 'da',
        'spanish': 'es', 'portuguese': 'pt', 'italian': 'it', 'catalan': 'ca', 'finnish': 'fi', 'greek': 'el'}


def licence_of(meta):
    v = (meta.get('data') or {}).get('latestVersion') or {}
    lic = v.get('license')
    if isinstance(lic, dict):
        return str(lic.get('name') or ''), re.sub(r'^http://(?=(www\.)?creativecommons\.org/)', 'https://', str(lic.get('uri') or ''))
    if isinstance(lic, str):
        return lic, ''
    return str(v.get('termsOfUse') or '')[:200], ''


def is_open(name, uri):
    t = f'{name} {uri}'
    return bool(OPEN.search(name) or OPEN.search(uri)) and not CLOSED.search(t)


def parse(text):
    """un fichier délimité → [[intitulé, langue, pays, code, hisclass]]"""
    sample = text[:5000]
    delim = '\t' if sample.count('\t') > sample.count(';') and sample.count('\t') > sample.count(',') else (';' if sample.count(';') > sample.count(',') else ',')
    rd = csv.reader(io.StringIO(text), delimiter=delim)
    head = [h.strip().strip('"').lower() for h in next(rd, [])]

    def col(*rx):
        for r in rx:
            for i, h in enumerate(head):
                if re.search(r, h):
                    return i
        return -1
    ih = col(r'^hisco$', r'hisco[_ ]?(code)?$', r'^hisco')
    it = col(r'^(occ|occupation|occupational)[_ ]?(title|titel)?$', r'standard', r'original', r'title|titel|beroep|occup')
    il, ic, ik = col(r'^lang', r'taal'), col(r'^country', r'^land$'), col(r'hisclass')
    if ih < 0 or it < 0 or ih == it:
        return []
    out = []
    for r in rd:
        if len(r) <= max(ih, it):
            continue
        code = r[ih].strip().strip('"')
        t = r[it].strip().strip('"')
        if not t or not re.fullmatch(r'\d{1,5}', code):
            continue
        lang = r[il].strip().lower() if il >= 0 and il < len(r) else ''
        lang = LANG.get(lang, lang[:2] if re.fullmatch(r'[a-z]{2,3}', lang) else '')
        cc = r[ic].strip()[:3].upper() if ic >= 0 and ic < len(r) else ''
        hc = r[ik].strip() if ik >= 0 and ik < len(r) else ''
        out.append([t[:120], lang, cc, code.zfill(5), int(hc) if hc.isdigit() else None])
    return out


def french(rows, path=FR):
    """les intitulés français de hisco-fr.tsv, avec le code (et la classe HISCLASS) de leur équivalent néerlandais dans rows"""
    by = {}
    for t, lang, _, code, hc in rows:
        if lang == 'nl' and (t.lower() not in by or (hc is not None and by[t.lower()][1] is None)):
            by[t.lower()] = (code, hc)
    out, absent = [], []
    for line in open(path, encoding='utf-8'):
        if not line.strip() or line.startswith('#'):
            continue
        fr, nl = line.rstrip('\n').split('\t')
        if nl.lower() not in by:
            absent.append(nl); continue
        out += [[t.strip(), 'fr', '', *by[nl.lower()]] for t in fr.split('|') if t.strip()]
    if absent:
        dop.log(f"⚠️ hisco-fr.tsv : {len(absent)} intitulés néerlandais absents de la liste HSN : {', '.join(absent[:20])}")
    return out, absent


def main():
    if len(sys.argv) > 2 and sys.argv[1] == '--parse':
        for r in parse(open(sys.argv[2], encoding='utf-8', errors='replace').read()):
            print('\t'.join('' if x is None else str(x) for x in r))
        return
    OUT = sys.argv[1] if len(sys.argv) > 1 else dop.OUT
    rows, used = [], []
    for s in SOURCES:
        try:
            meta = dop.get_json(f"{s['api']}/api/datasets/:persistentId/?persistentId={s['pid']}", cache=False)
        except Exception as e:  # noqa
            dop.log(f"⚠️ {s['name']} : notice illisible ({e}) — sauté"); continue
        name, uri = licence_of(meta)
        if not is_open(name, uri):
            dop.log(f"⛔ {s['name']} : licence « {name} » {uri} — pas ouverte (ou pas claire) : sauté"); continue
        dop.log(f"✓ {s['name']} : licence « {name} » {uri}")
        n0 = len(rows)
        for f in (meta['data']['latestVersion'].get('files') or []):
            df = f.get('dataFile') or {}
            fn = str(df.get('filename') or '')
            if not re.search(r'\.(tab|tsv|csv|txt)$', fn, re.I) or SKIP.search(fn) or int(df.get('filesize') or 0) > 200_000_000:
                continue
            try:
                body = dop.get(f"{s['api']}/api/access/datafile/{int(df['id'])}", 'text/plain,text/tab-separated-values,text/csv,*/*', cache=True, max_bytes=200_000_000)
            except Exception as e:  # noqa
                dop.log(f'  {fn} : {e}'); continue
            got = parse(body.decode('utf-8', 'replace'))
            for r in got:
                r[1] = r[1] or s.get('lang', '')
            dop.log(f'  {fn} : {len(got)} intitulés')
            rows += got
        if len(rows) > n0:
            used.append({'name': s['name'], 'pid': s['pid'], 'licence': name, 'licence_uri': uri, 'url': f"{s['api']}/dataset.xhtml?persistentId={s['pid']}"})
    if not rows:
        dop.log('⛔ aucun jeu HISCO sous licence ouverte : rien n’est écrit (l’app garde le lien vers History of Work)'); sys.exit(3)
    fr, absent = french(rows)
    if len(absent) > 25:
        dop.log('⛔ la liste HSN a changé : trop d’équivalents introuvables, rien n’est écrit (le fichier précédent reste)'); sys.exit(4)
    dop.log(f'  {len(fr)} intitulés français ajoutés (hisco-fr.tsv)')
    seen, uniq = set(), []
    for r in rows + fr:
        k = (r[0].lower(), r[1], r[3])
        if k not in seen:
            seen.add(k); uniq.append(r)
    uniq.sort(key=lambda r: (r[0].lower(), r[1]))
    lic = used[0]
    meta = {'v': 1, 'built': dop.TODAY, 'what': 'Intitulés de métiers historiques et leur code HISCO (plusieurs pays et langues)', 'source': ' ; '.join(u['name'] for u in used),
            'url': used[0]['url'], 'licence': ' ; '.join(sorted({u['licence'] for u in used})), 'licence_url': lic['licence_uri'] or lic['url'],
            'licence_read': {'name': lic['licence'], 'url': lic['url'], 'read': dop.TODAY, 'quote': f"license: {lic['licence']}"}, 'datasets': used,
            'fields': ['t', 'lang', 'cc', 'h', 'hc'], 'rows': uniq, 'changed': f'{len(fr)} intitulés français ajoutés par LCNDA, avec le code de leur équivalent néerlandais',
            'credit': f'Liste modifiée par LCNDA : {len(fr)} intitulés français ajoutés. HISCO : Van Leeuwen, M.H.D., Maas, I. et Miles, A., HISCO. Historical International Standard Classification of Occupations, Leuven University Press, 2002.'}
    dop.write_gz('dop-hisco.json.gz', meta, OUT)


if __name__ == '__main__':
    main()
