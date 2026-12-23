"""Fabrique les Shapefile et TIFF d'essai avec le vrai GDAL (fichiers déjà faits, gardés dans le dépôt) :
    /usr/bin/python3 -I tests/fixtures/carte-shp/fabriquer.py
Formes fictives (VALOMBRE, MAZAUD, LACOMBE, DURAND). « retourne » : le même .shp avec le sens des anneaux inversé à la main (GDAL le corrige toujours)."""
import json, os, struct, zipfile, tempfile
from osgeo import ogr, osr, gdal
ogr.UseExceptions(); gdal.UseExceptions()
ICI = os.path.dirname(os.path.abspath(__file__)); TIF = os.path.join(ICI, '..', 'carte-tiff')
def sq(x, y, w, h=None): h = h or w; return [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]
FORMES = {
    'un-trou': [('VALOMBRE', [[sq(1, 45, 1), sq(1.3, 45.3, .2)]])],
    'parties-trous': [('MAZAUD', [[sq(1, 45, 1), sq(1.1, 45.1, .2), sq(1.6, 45.6, .1)], [sq(3, 45, .5), sq(3.1, 45.1, .3)], [sq(5, 45, .2)]]), ('Sans trou', [[sq(7, 45, .3)]])],
    'ile-dans-trou': [('LACOMBE', [[sq(1, 45, 1), sq(1.2, 45.2, .6)], [sq(1.4, 45.4, .2), sq(1.45, 45.45, .1)], [sq(1.25, 45.25, .05)]])],
    'ile-remplit-trou': [('DURAND', [[sq(1, 45, 1), sq(1.2, 45.2, .2)], [sq(1.2, 45.2, .2)]])],
    'partie-superposee': [('DURAND', [[sq(1, 45, 1), sq(1.2, 45.2, .2)], [sq(1.7, 45.7, .1)]])],
}
att = {}
def shp(nom, crs):
    d = tempfile.mkdtemp(); p = os.path.join(d, nom + '.shp'); ds = ogr.GetDriverByName('ESRI Shapefile').CreateDataSource(p)
    s4 = osr.SpatialReference(); s4.ImportFromEPSG(4326); s4.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER); s = osr.SpatialReference(); s.ImportFromEPSG(crs); s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER); tr = osr.CoordinateTransformation(s4, s)
    ly = ds.CreateLayer(nom, s, ogr.wkbPolygon, ['ENCODING=UTF-8']); ly.CreateField(ogr.FieldDefn('nom', ogr.OFTString)); att[nom] = []
    for n, polys in FORMES[nom]:
        g = ogr.CreateGeometryFromJson(json.dumps({'type': 'MultiPolygon', 'coordinates': polys})); aire = g.GetArea(); g.Transform(tr); f = ogr.Feature(ly.GetLayerDefn()); f['nom'] = n; f.SetGeometry(g); ly.CreateFeature(f)
        att[nom].append({'nom': n, 'aire': aire, 'parties': sorted([len(q) for q in polys], reverse=True)})
    ds = None; return d
def zipd(d, nom, out):
    with zipfile.ZipFile(os.path.join(ICI, out + '.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(os.listdir(d)):
            i = zipfile.ZipInfo(f, (2026, 1, 1, 0, 0, 0)); z.writestr(i, open(os.path.join(d, f), 'rb').read(), zipfile.ZIP_DEFLATED)
def retourne(d, nom, lesquels):
    p = os.path.join(d, nom + '.shp'); b = bytearray(open(p, 'rb').read()); o = 100
    while o < len(b):
        n = struct.unpack('>i', b[o + 4:o + 8])[0] * 2; s = o + 8; np, nt = struct.unpack('<ii', b[s + 36:s + 44]); parts = list(struct.unpack('<%di' % np, b[s + 44:s + 44 + 4 * np])) + [nt]; q = s + 44 + 4 * np
        for i in range(np):
            pts = [bytes(b[q + 16 * k:q + 16 * k + 16]) for k in range(parts[i], parts[i + 1])]; x = [struct.unpack('<dd', c) for c in pts]; aig = sum((x[k + 1][0] - x[k][0]) * (x[k + 1][1] + x[k][1]) for k in range(len(x) - 1)) > 0
            if lesquels(aig): b[q + 16 * parts[i]:q + 16 * parts[i + 1]] = b''.join(reversed(pts))
        o = s + n
    open(p, 'wb').write(b)
for nom in FORMES:
    d = shp(nom, 2154 if nom == 'parties-trous' else 4326); zipd(d, nom, nom)
    if nom not in ('ile-remplit-trou', 'partie-superposee'):
        retourne(d, nom, lambda a: True); zipd(d, nom, nom + '-retourne')       # tout à l'envers
        retourne(d, nom, lambda a: not a); zipd(d, nom, nom + '-meme-sens')      # tous les anneaux dans le même sens
json.dump(att, open(os.path.join(ICI, 'attendu.json'), 'w'), ensure_ascii=False, indent=1)

# 🖼 TIFF que notre lecteur confie à UTIF : JPEG (RVB, YCbCr, gris, par tuiles), noir et blanc 1 bit LZW ; et un LZW ordinaire
mem = gdal.GetDriverByName('MEM'); W, H = 96, 64
def img(n, f, col=None):
    m = mem.Create('', W, H, n, gdal.GDT_Byte); m.SetGeoTransform((1, .01, 0, 46, 0, -.01)); s = osr.SpatialReference(); s.ImportFromEPSG(4326); m.SetProjection(s.ExportToWkt())
    for b in range(n): m.GetRasterBand(b + 1).WriteRaster(0, 0, W, H, bytes(f(x, y, b) for y in range(H) for x in range(W)))
    return m
doux = img(3, lambda x, y, b: [x * 2 + 20, y * 3 + 20, 200 - x - y][b]); gris = img(1, lambda x, y, b: x + y * 2 + 10); nb = img(1, lambda x, y, b: int((x // 8 + y // 8) % 2))
gt = gdal.GetDriverByName('GTiff'); at2 = {}
for nom, src, opt in [('jpeg-rvb', doux, ['COMPRESS=JPEG', 'JPEG_QUALITY=95', 'PHOTOMETRIC=RGB']), ('jpeg-ycbcr', doux, ['COMPRESS=JPEG', 'JPEG_QUALITY=95', 'PHOTOMETRIC=YCBCR']), ('jpeg-tuiles', doux, ['COMPRESS=JPEG', 'JPEG_QUALITY=95', 'PHOTOMETRIC=YCBCR', 'TILED=YES', 'BLOCKXSIZE=32', 'BLOCKYSIZE=32']),
                      ('jpeg-gris', gris, ['COMPRESS=JPEG', 'JPEG_QUALITY=95']), ('lzw-1bit', nb, ['COMPRESS=LZW', 'NBITS=1']), ('ccitt-g4', nb, ['COMPRESS=CCITTFAX4', 'NBITS=1']), ('lzw-rvb-bandes', doux, ['COMPRESS=LZW', 'PREDICTOR=2'])]:
    p = os.path.join(TIF, 'utif-' + nom + '.tif'); gt.CreateCopy(p, src, 0, opt); d = gdal.Open(p); n = d.RasterCount; k = 255 if 'NBITS=1' in opt else 1; px = {}
    for x, y in [(0, 0), (5, 3), (40, 20), (33, 33), (95, 63), (70, 50), (12, 60)]: px['%d,%d' % (x, y)] = [d.GetRasterBand(b + 1).ReadRaster(x, y, 1, 1)[0] * k for b in range(n)]
    at2[nom] = {'w': W, 'h': H, 'px': px}
json.dump(at2, open(os.path.join(TIF, 'attendu-utif.json'), 'w'), indent=1)
