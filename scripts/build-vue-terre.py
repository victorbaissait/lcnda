#!/usr/bin/env python3
"""Les images légères de la Terre des diagrammes « vus d'en haut » : assets/data/vue-terre/*.webp
   python3 scripts/build-vue-terre.py <dossier de travail>
Source : NASA GIBS (domaine public), tuiles Mercator du Web ; monde au zoom 4 (lignes 0 à 11), Europe au zoom 6 (colonnes 29 à 38, lignes 17 à 25).
Les mêmes limites sont écrites dans assets/js/app-vue-haut-terre.js (IMAGES)."""
import io, sys, pathlib, urllib.request, concurrent.futures as cf
from PIL import Image

BASE = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/'
SRC = {'nuit': BASE + 'VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png',
       'jour': BASE + 'BlueMarble_ShadedRelief_Bathymetry/default//GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg'}
OUT = {'monde': (4, 0, 15, 0, 11), 'europe': (6, 29, 38, 17, 25)}
QUAL = {('nuit', 'monde'): 70, ('jour', 'monde'): 45, ('nuit', 'europe'): 75, ('jour', 'europe'): 62}

def tuile(work, genre, z, x, y):
    f = work / f'{genre}-{z}-{x}-{y}'
    if not f.exists():
        r = urllib.request.Request(SRC[genre].format(z=z, x=x, y=y), headers={'User-Agent': 'LCNDA-build/1.0'})
        f.write_bytes(urllib.request.urlopen(r, timeout=60).read())
    return x, y, Image.open(io.BytesIO(f.read_bytes())).convert('RGB')

def main():
    work = pathlib.Path(sys.argv[1]); work.mkdir(parents=True, exist_ok=True)
    out = pathlib.Path(__file__).resolve().parent.parent / 'assets/data/vue-terre'; out.mkdir(parents=True, exist_ok=True)
    for genre in SRC:
        for zone, (z, x0, x1, y0, y1) in OUT.items():
            im = Image.new('RGB', ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256))
            with cf.ThreadPoolExecutor(6) as ex:
                for x, y, t in ex.map(lambda c: tuile(work, genre, z, *c), [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]):
                    im.paste(t, ((x - x0) * 256, (y - y0) * 256))
            f = out / f'{genre}-{zone}.webp'; im.save(f, quality=QUAL[genre, zone], method=6); print(f.name, im.size, f.stat().st_size // 1024, 'Ko')

if __name__ == '__main__':
    main()
