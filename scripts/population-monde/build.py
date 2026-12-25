#!/usr/bin/env python3
"""🌍 Où vit l'humanité : fabriquer assets/data/geo/population-monde.json.gz (lu par assets/js/heritage-diagram-cartes-plus12.js).

  python3 scripts/population-monde/build.py [--sortie assets/data/geo/population-monde.json.gz] [--cache dossier] [--res 0.5]
                                            [--epoques 1975,1980,…,2030] [--garder]
  python3 scripts/population-monde/build.py demo --sortie fichier.json.gz     (un petit fichier inventé, pour les essais : jamais livré)

Lancé par .github/workflows/population-monde.yml (à la main, « Run workflow ») ; jamais depuis l'app.

Source : GHS-POP R2023A — GHS population grid multitemporal (1975-2030), Commission européenne, Centre commun de recherche (JRC),
Global Human Settlement Layer. Licence : Creative Commons Attribution 4.0 International (CC BY 4.0) — « The GHSL data are provided
under the Creative Commons Attribution 4.0 International (CC BY 4.0) license » (conditions d'utilisation de la GHSL, relues en
décembre 2026). Les fichiers viennent du serveur officiel de téléchargement du JRC (jeodpp.jrc.ec.europa.eu, dossier jrc-opendata/GHSL),
grille en degrés (EPSG:4326) de 30 secondes d'arc (≈ 1 km), une par époque (de 1975 à 2030, tous les 5 ans).
Ce que fait le script (« modifications » au sens de la licence, écrites dans le fichier) : les habitants de chaque case de 30″ sont
additionnés dans des cases de --res degrés (0,5° par défaut) ; seules les cases habitées à au moins une époque sont gardées ;
nombres arrondis à l'habitant.

Le fichier : gzip d'un JSON {format: 1, kind: 'population-monde', built, source, attr, licence, licence_url, url, citation, changes,
res, epochs: [1975, …], cells: [i0, j0, i1, j1, …] (case k : longitude −180 + i·res, latitude −90 + j·res, coin sud-ouest),
pop: {"1975": [habitants de chaque case], …}, total: {"1975": N, …}}. Rien sur les personnes de l'arbre.
"""
import argparse
import datetime
import gzip
import json
import math
import os
import random
import sys
import time
import urllib.request

BASE = 'https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/'
NAME = 'GHS_POP_E{y}_GLOBE_R2023A_4326_30ss'
EPOCHS = list(range(1975, 2031, 5))
UA = 'LCNDA-genealogie-build/1.0 (open-source genealogy app; data build script)'
ATTR = 'GHS-POP R2023A, Commission européenne, Centre commun de recherche (JRC) — Global Human Settlement Layer'
CITATION = ('Schiavina M., Freire S., Carioli A., MacManus K. (2023) : GHS-POP R2023A — GHS population grid multitemporal (1975-2030). '
            'European Commission, Joint Research Centre (JRC). doi:10.2905/2FF68A52-5B5B-4A22-8F40-C41DA8332CFE')
SRC_URL = 'https://human-settlement.emergency.copernicus.eu/ghs_pop2023.php'
LIC_URL = 'https://creativecommons.org/licenses/by/4.0/'


def url_of(y):
    n = NAME.format(y=y)
    return f'{BASE}{n}/V1-0/{n}_V1_0.zip', f'{n}_V1_0.zip', f'{n}_V1_0.tif'


def download(url, dest, tries=5):
    """télécharge (reprise si le fichier est déjà là, en entier) ; plusieurs essais"""
    if os.path.exists(dest) and os.path.getsize(dest) > 1_000_000:
        return dest
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=600) as r, open(dest + '.part', 'wb') as f:
                while True:
                    b = r.read(1 << 20)
                    if not b:
                        break
                    f.write(b)
            os.replace(dest + '.part', dest)
            return dest
        except Exception as e:  # noqa: BLE001 — on réessaie, puis on abandonne
            print(f'  essai {k + 1} raté : {e}', file=sys.stderr)
            time.sleep(20 * (k + 1))
    raise SystemExit(f'téléchargement impossible : {url}')


def aggregate(path_zip, tif, res):
    """la grille de 30″ additionnée en cases de res degrés → {(i, j): habitants}"""
    import numpy as np
    import rasterio
    from rasterio.windows import Window
    out = {}
    NI = int(round(360 / res))
    with rasterio.open(f'zip://{os.path.abspath(path_zip)}!{tif}') as ds:
        t = ds.transform
        x0, dx, y0, dy = t.c, t.a, t.f, t.e  # dy < 0 (du nord vers le sud)
        W, H = ds.width, ds.height
        nod = ds.nodata
        cols = np.arange(W)
        ib = np.floor((x0 + (cols + .5) * dx + 180) / res).astype(np.int64)
        ib = np.clip(ib, 0, NI - 1)
        step = 1200
        for r0 in range(0, H, step):
            h = min(step, H - r0)
            a = ds.read(1, window=Window(0, r0, W, h)).astype(np.float64)
            if nod is not None:
                a[a == nod] = 0
            a[~np.isfinite(a)] = 0
            a[a < 0] = 0
            rows = np.arange(r0, r0 + h)
            jb = np.floor((y0 + (rows + .5) * dy + 90) / res).astype(np.int64)
            key = (jb[:, None] * NI + ib[None, :]).ravel()
            s = np.bincount(key - key.min(), weights=a.ravel())
            nz = np.nonzero(s)[0]
            k0 = key.min()
            for k in nz:
                kk = int(k + k0)
                out[(kk % NI, kk // NI)] = out.get((kk % NI, kk // NI), 0.0) + float(s[k])
            if (r0 // step) % 6 == 0:
                print(f'    lignes {r0}–{r0 + h} / {H}', flush=True)
    return out


def write(path, res, per_epoch, demo=False):
    keys = sorted({k for d in per_epoch.values() for k, v in d.items() if v >= .5}, key=lambda k: (k[1], k[0]))
    cells = [x for k in keys for x in k]
    eps = sorted(per_epoch)
    pop = {str(y): [int(round(per_epoch[y].get(k, 0))) for k in keys] for y in eps}
    doc = {
        'format': 1, 'kind': 'population-monde', 'built': datetime.date.today().isoformat(),
        'source': 'GHS-POP R2023A (4326, 30″)' if not demo else 'démonstration (chiffres inventés)', 'attr': ATTR if not demo else 'Fichier de démonstration — chiffres inventés',
        'licence': 'CC BY 4.0' if not demo else '—', 'licence_url': LIC_URL, 'url': SRC_URL, 'citation': CITATION if not demo else '',
        'changes': f'Habitants additionnés en cases de {res}° ; cases vides retirées ; arrondis à l’habitant (scripts/population-monde/build.py).',
        'res': res, 'epochs': eps, 'cells': cells, 'pop': pop, 'total': {str(y): int(sum(pop[str(y)])) for y in eps},
    }
    if demo:
        doc['demo'] = True
    os.makedirs(os.path.dirname(os.path.abspath(path)) or '.', exist_ok=True)
    raw = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    with open(path + '.tmp', 'wb') as f:
        f.write(gzip.compress(raw, 9, mtime=0))
    os.replace(path + '.tmp', path)
    print(f'{path} : {len(keys)} cases, {os.path.getsize(path) / 1e6:.2f} Mo ; habitants : ' + ', '.join(f'{y} {doc["total"][str(y)] / 1e9:.2f} Md' for y in eps))


def demo(path, res=2.0):
    """quelques foyers de population inventés (Asie du Sud et de l'Est, Europe, Afrique, Amériques) qui grandissent vers le sud"""
    rnd = random.Random(7)
    hubs = [(78, 22, 9e8, 5), (115, 30, 8e8, 6), (10, 48, 3e8, 7), (8, 8, 2e8, 8), (-90, 38, 2e8, 9), (-55, -15, 1.5e8, 8), (105, 0, 1.5e8, 5)]
    per = {}
    for y in EPOCHS:
        d = {}
        g = (y - 1975) / 55
        for lon, lat, n, sd in hubs:
            n2 = n * (1 + g * (1.2 if lat < 25 else .2))
            for _ in range(400):
                a = lon + rnd.gauss(0, sd)
                b = max(-60, min(75, lat + rnd.gauss(0, sd * .7)))
                k = (int(math.floor((a + 180) / res)) % int(360 / res), int(math.floor((b + 90) / res)))
                d[k] = d.get(k, 0) + n2 / 400
        per[y] = d
    write(path, res, per, demo=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('quoi', nargs='?', default='ghs', choices=['ghs', 'demo'])
    ap.add_argument('--sortie', default='assets/data/geo/population-monde.json.gz')
    ap.add_argument('--cache', default=os.environ.get('RUNNER_TEMP', '/tmp') + '/ghs-pop')
    ap.add_argument('--res', type=float, default=.5)
    ap.add_argument('--epoques', default=','.join(map(str, EPOCHS)))
    ap.add_argument('--garder', action='store_true', help='garder les fichiers téléchargés (sinon effacés après chaque époque : disque)')
    a = ap.parse_args()
    if a.quoi == 'demo':
        return demo(a.sortie)
    if not (0.1 <= a.res <= 5) or abs(360 / a.res - round(360 / a.res)) > 1e-9:
        raise SystemExit('--res : un diviseur de 360 entre 0,1 et 5')
    eps = sorted({int(x) for x in a.epoques.split(',') if x.strip().isdigit() and int(x) in EPOCHS})
    if not eps:
        raise SystemExit('aucune époque connue')
    os.makedirs(a.cache, exist_ok=True)
    per = {}
    for y in eps:
        url, zname, tif = url_of(y)
        print(f'{y} : {url}', flush=True)
        z = download(url, os.path.join(a.cache, zname))
        per[y] = aggregate(z, tif, a.res)
        print(f'  {y} : {sum(per[y].values()) / 1e9:.3f} milliard d’habitants, {len(per[y])} cases', flush=True)
        if not a.garder:
            os.remove(z)
    write(a.sortie, a.res, per)


if __name__ == '__main__':
    main()
