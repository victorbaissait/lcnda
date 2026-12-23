#!/usr/bin/env python3
"""La population de chaque commune de France, recensement après recensement, en un seul petit fichier :
   assets/data/vue-terre/population-communes.json.gz  (diagramme « La France de nuit, à l'époque », assets/js/heritage-diagram-haut-b.js)

   python3 scripts/build-vue-terre-population.py <base-pop-historiques-1876-….xlsx> <communes.json>

Sources :
 - Insee, séries historiques de population par commune, 1876 à aujourd'hui (Licence Ouverte 2.0) :
   https://www.insee.fr/fr/statistiques/3698339  (le classeur « Communes », colonnes CODGEO, REG, DEP, LIBGEO, PMUN…, PSDC…, PTOT…) ;
 - communes.json : https://geo.api.gouv.fr/communes?fields=code,nom,centre (Licence Ouverte 2.0), seulement pour les communes absentes de la liste de l'app ;
 - déjà dans l'app : assets/data/cc-communes.json.gz (nom et centre des communes : ils ne sont pas répétés ici),
   assets/data/geo/fr-arrondissements-plm.json (Paris : l'Insee compte chaque arrondissement),
   assets/data/tn2-sgf-recensements.json.gz (population de chaque département, 1801 à 1921 : Statistique générale de la France, tableau REC_T234).

Ce que le fichier contient (tout est vérifié à la fin : le fichier relu redonne exactement les nombres de l'Insee) :
 - ans    : les recensements gardés ; codes : les communes, département par département (écarts entre deux numéros) ;
 - k0, q, r, x, m : les nombres. Une commune de p habitants est de la classe k = partie entière de log2(p + 1). Au premier recensement : la classe (k0),
   puis k chiffres binaires. Ensuite, à chaque recensement, l'écart avec le précédent : sa partie haute est un signe de la chaîne q[k], ses m[k] derniers
   chiffres binaires sont dans r (6 par signe) ; un écart trop grand est écrit en clair dans x ;
 - depuis : le premier recensement connu d'un département (la Corse : 1936 ; l'outre-mer : 1954 ou 1962) ;
 - dep    : avant 1876, la population du département en millièmes de celle de 1876 ; corse : la même chose par rapport à 1936 ;
 - plus   : le nom et le centre des communes que la liste de l'app n'a pas.
"""
import datetime, gzip, json, pathlib, sys, zlib

RACINE = pathlib.Path(__file__).resolve().parent.parent
SORTIE = RACINE / 'assets/data/vue-terre/population-communes.json.gz'
ANS = [1876, 1881, 1886, 1891, 1896, 1901, 1906, 1911, 1921, 1926, 1931, 1936, 1954, 1962, 1968, 1975, 1982, 1990, 1999, 2006, 2015, 2025]
SIGNES = ''.join(chr(c) for c in range(35, 127) if c != 92)  # 91 signes sans guillemet ni barre oblique inverse
SIX = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
N, MI = len(SIGNES), (len(SIGNES) - 1) // 2
AVANT = [1801, 1821, 1831, 1841, 1851, 1856, 1861, 1866, 1872]
CORSE = AVANT + [1876, 1881, 1886, 1891, 1896, 1901, 1906, 1911, 1921]
# deux chiffres mal recopiés dans le tableau REC_T234 : les autres tableaux de la même source (TERR_T86 et TERR_T117 ; REC_T01, REC_T08 et REC_T24) donnent ceux-ci
CORRIGE = {('Eure-et-Loir', 1801): 257793, ('Meuse', 1861): 305540}


def lire_insee(fichier):
    import openpyxl
    ws = openpyxl.load_workbook(fichier, read_only=True, data_only=True).worksheets[0]; ws.reset_dimensions()
    head, rows = None, []
    for r in ws.iter_rows(values_only=True):
        if head is None:
            if r and r[0] == 'CODGEO': head = [str(h) for h in r]
            elif r and r[0]: print('  ', r[0])
        elif r and r[0]: rows.append(r)
    if not head or head[:4] != ['CODGEO', 'REG', 'DEP', 'LIBGEO']: sys.exit('Insee : en-tête des colonnes introuvable (le fichier a changé ?)')
    col = {int(h[-4:]): i for i, h in enumerate(head) if h[:4] in ('PMUN', 'PSDC', 'PTOT')}
    if any(a not in col for a in ANS): sys.exit(f'Insee : recensement absent {[a for a in ANS if a not in col]}')
    rows.sort(key=lambda r: r[0])
    return [(str(r[0]), str(r[2]), str(r[3]), [r[col[a]] for a in ANS]) for r in rows]


def signes_cout(vals, m):
    """la place que prendraient ces écarts avec m chiffres binaires à part (entropie)"""
    import collections, math
    c = collections.Counter(); loin = 0
    for d in vals:
        z = d >> m
        if -MI <= z < MI: c[z] += 1
        else: loin += 1
    if loin: c['x'] = loin
    n = len(vals)
    return -sum(v * math.log2(v / n) for v in c.values()) + m * (n - loin) + loin * 24


def coder(P):
    """P : [recensement][commune] → k0, q, m, r, x"""
    classe = lambda p: (p + 1).bit_length() - 1
    par = {}
    for a, b in zip(P, P[1:]):
        for p, v in zip(a, b): par.setdefault(classe(p), []).append(v - p)
    K = max(par) + 1; m = [min(range(13), key=lambda e: signes_cout(par[k], e)) if k in par else 0 for k in range(K)]
    q = [[] for _ in range(K)]; bits = []; x = []; k0 = []
    for p in P[0]:
        k = classe(p); k0.append(SIGNES[k]); bits += [(p + 1 >> i) & 1 for i in range(k)]
    for a, b in zip(P, P[1:]):
        for p, v in zip(a, b):
            k = classe(p); d = v - p; z = d >> m[k]
            if -MI <= z < MI: q[k].append(SIGNES[z + MI]); bits += [(d >> i) & 1 for i in range(m[k])]
            else: q[k].append(SIGNES[N - 1]); x.append(d)
    r = ''.join(SIX[sum(b << j for j, b in enumerate(bits[i:i + 6]))] for i in range(0, len(bits), 6))
    return {'k0': ''.join(k0), 'm': m, 'q': [''.join(s) for s in q], 'x': x, 'r': r}


def relire(F):
    """le même calcul que dans l'app (assets/js/heritage-diagram-haut-b.js, lirePop)"""
    n = len(F['k0']); pos = 0; qp = [0] * len(F['q']); xp = 0; val = {c: i for i, c in enumerate(SIX)}; sig = {c: i for i, c in enumerate(SIGNES)}
    def bits(k):
        nonlocal pos
        v = 0
        for i in range(k): v |= (val[F['r'][pos // 6]] >> (pos % 6) & 1) << i; pos += 1
        return v
    P = [[(1 << sig[c]) + bits(sig[c]) - 1 for c in F['k0']]]
    for _ in F['ans'][1:]:
        L = []
        for p in P[-1]:
            k = (p + 1).bit_length() - 1; z = sig[F['q'][k][qp[k]]]; qp[k] += 1
            if z == N - 1: d = F['x'][xp]; xp += 1
            else: d = (z - MI << F['m'][k]) | bits(F['m'][k])
            L.append(p + d)
        P.append(L)
    codes = []
    for dep, s in F['codes'].items():
        c, i = 0, 0
        while i < len(s):
            g = sig[s[i]]; i += 1
            if g == N - 1: g = sig[s[i]] * N + sig[s[i + 1]]; i += 2
            c += g + 1; codes.append(dep + str(c).zfill(5 - len(dep)))
    return codes, P


def departements():
    """la population des départements avant 1876, en millièmes de celle de 1876 (Corse : de celle de 1936, faite ailleurs)"""
    D = json.load(gzip.open(RACINE / 'assets/data/tn2-sgf-recensements.json.gz')); t = next(t for t in D['tables'] if t['id'] == 'REC_T234')
    col = {}
    for j, c in enumerate(t['cols']):
        if c.startswith('Population légale par département aux divers recensements, '): col[int(c.split(', ')[1][:4])] = j + 1
    U = {}
    for r in D['data']['REC_T234']:
        u = D['units'][r[0]]
        if u[1] == 'D': U.setdefault(u[0], []).append((u[2], u[3], {a: CORRIGE.get((u[0], a), r[j]) for a, j in col.items() if isinstance(r[j], (int, float)) and r[j] > 1000}))
    un = lambda nom, i=0: U[nom][i][2]
    out = {}
    for nom, L in U.items():
        for deps, sgf, v in L:
            if nom in ('Corse', 'Meurthe', 'Meurthe-et-Moselle', 'Moselle', 'Belfort', 'Haut-Rhin', 'Var', 'Alpes-Maritimes', 'Savoie', 'Haute-Savoie') or 1876 not in v: continue
            # deux lignes « Basses-Pyrénées » dans la table : la seconde est celle des Hautes-Pyrénées (code SGF 65)
            if nom == 'Basses-Pyrénées' and v[1876] < 300000: deps = ['65']
            for d in deps: out[d] = [round(1000 * v[a] / v[1876]) for a in AVANT]
    # 1871 : la Meurthe et la Moselle changent de limites (Meurthe-et-Moselle, Lorraine annexée) : comptées ensemble
    M, MM, ME = un('Moselle'), un('Meurthe-et-Moselle'), un('Meurthe'); fin = M[1876] + MM[1876]
    out['54'] = out['57'] = [round(1000 * (M[a] + (ME[a] if a < 1870 else MM[a])) / fin) for a in AVANT]
    # avant 1872, la ligne « Belfort » donne tout le Haut-Rhin
    B, HR = un('Belfort'), un('Haut-Rhin'); fin = HR[1876] + B[1876]
    out['68'] = out['90'] = [round(1000 * (B[a] if a < 1870 else HR[a] + B[a]) / fin) for a in AVANT]
    # 1860 : le Var perd l'arrondissement de Grasse, les Alpes-Maritimes et la Savoie arrivent : on suit le Var d'avant, à partir de 1861
    V, AM = un('Var'), un('Alpes-Maritimes')
    out['83'] = [round(1000 * (V[a] / V[1876] if a >= 1861 else V[1861] / V[1876] * V[a] / V[1856])) for a in AVANT]
    out['06'] = [round(1000 * (AM[a] / AM[1876] if a >= 1861 else AM[1861] / AM[1876] * V[a] / V[1856])) for a in AVANT]
    for d, nom in (('73', 'Savoie'), ('74', 'Haute-Savoie')): S = un(nom); out[d] = [round(1000 * S[max(a, 1861)] / S[1876]) for a in AVANT]
    return dict(sorted(out.items())), un('Corse')


def main():
    if len(sys.argv) < 3: sys.exit(__doc__)
    R = lire_insee(sys.argv[1]); print(f'  {len(R)} communes, {len(ANS)} recensements, {ANS[0]} à {ANS[-1]}')
    P = [[int(r[3][j] or 0) for r in R] for j in range(len(ANS))]
    # le premier recensement connu de chaque département, et les rares trous d'une commune
    depuis, trous = {}, {}
    for d in sorted({r[1] for r in R}):
        L = [r for r in R if r[1] == d]; j0 = next(j for j in range(len(ANS)) if sum(r[3][j] is not None for r in L) > len(L) / 2)
        if j0: depuis[d] = ANS[j0]
        for r in L:
            manque = [ANS[j] for j in range(j0, len(ANS)) if r[3][j] is None]
            if manque: trous[r[0]] = max(manque)
    print('  premiers chiffres plus tard :', depuis, '; communes sans chiffre jusqu’en :', trous)
    codes, prec = {}, {}
    for r in R:
        d = r[1]; c = int(r[0][len(d):]); g = c - prec.get(d, 0) - 1; prec[d] = c
        codes[d] = codes.get(d, '') + (SIGNES[g] if g < N - 1 else SIGNES[N - 1] + SIGNES[g // N] + SIGNES[g % N])
    # les communes que la liste de l'app n'a pas : leur nom et leur centre
    app = json.load(gzip.open(RACINE / 'assets/data/cc-communes.json.gz'))['c']; geo = {c['code']: c for c in json.load(open(sys.argv[2], encoding='utf8'))}
    plm = {z['properties']['i']: z['properties'] for z in json.load(open(RACINE / 'assets/data/geo/fr-arrondissements-plm.json', encoding='utf8'))['topo']['objects']['z']['geometries']}
    plus = {}
    for code, d, nom, _ in R:
        if code in app: continue
        if code in plm: plus[code] = [plm[code]['n'], round(plm[code]['l'][1], 4), round(plm[code]['l'][0], 4)]
        elif geo.get(code, {}).get('centre'): lo, la = geo[code]['centre']['coordinates']; plus[code] = [geo[code]['nom'], round(la, 4), round(lo, 4)]
        else: sys.exit(f'position introuvable : {code} {nom}')
    print(f'  {len(plus)} communes placées ici, les autres par assets/data/cc-communes.json.gz')
    dep, co = departements(); j36 = ANS.index(1936); c36 = sum(p for p, r in zip(P[j36], R) if r[1] in ('2A', '2B'))
    F = {'v': 1, 'titre': 'Population des communes de France, 1876 à 2025', 'source': '©Insee – Source(s) : Insee, recensements de la population (séries historiques par commune, 1876 à 2025, mise en ligne décembre 2026)',
         'url': 'https://www.insee.fr/fr/statistiques/3698339', 'licence': 'Licence Ouverte / Open Licence 2.0 (Etalab)', 'geo': 'communes au 1er janvier 2026', 'built': datetime.date.today().isoformat(),
         'ans': ANS, 'codes': codes, 'depuis': depuis, 'trous': trous, 'plus': plus,
         'dep': {'ans': AVANT, 'v': dep}, 'corse': {'ans': CORSE, 'v': [round(1000 * co[a] / c36) for a in CORSE]}, **coder(P)}
    relu, P2 = relire(F)
    if relu != [r[0] for r in R] or P2 != P: sys.exit('Le fichier relu ne redonne pas les nombres de l’Insee.')
    txt = json.dumps(F, ensure_ascii=False, separators=(',', ':')).encode(); best = None
    for s in (zlib.Z_DEFAULT_STRATEGY, zlib.Z_FILTERED, zlib.Z_HUFFMAN_ONLY):
        z = zlib.compressobj(9, zlib.DEFLATED, -15, 9, s); b = z.compress(txt) + z.flush(); best = b if best is None or len(b) < len(best) else best
    out = b'\x1f\x8b\x08\x00\x00\x00\x00\x00\x02\xff' + best + zlib.crc32(txt).to_bytes(4, 'little') + (len(txt) & 0xffffffff).to_bytes(4, 'little')
    if gzip.decompress(out) != txt: sys.exit('Fichier compressé illisible.')
    SORTIE.write_bytes(out); print(f'  {SORTIE.relative_to(RACINE)} : {len(out) / 1024:.0f} Ko ({len(txt) / 1024:.0f} Ko ouvert), relu et vérifié ; France {ANS[0]} : {sum(P[0]):,} ; {ANS[-1]} : {sum(P[-1]):,}'.replace(',', ' '))


if __name__ == '__main__':
    main()
