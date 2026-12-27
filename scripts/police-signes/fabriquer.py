#!/usr/bin/env python3
"""Fabrique les deux petites polices de secours de l'app (assets/fonts/signes-lcnda/) à partir des polices libres Noto (SIL OFL 1.1).

  emojis-recents.woff2 : les emojis arrivés après Windows 10 (Unicode 13 et suivants). Sans elle, un Windows 10 montre des carrés vides.
  signes-rares.woff2   : les signes de l'app qu'un Linux sans grande police ne sait pas dessiner (＋ ⤓ ⧉ ⛶ 🖧…, pièces de shōgi et de xiangqi).

  Il faut : fonttools et brotli (pip), et les paquets npm @fontsource/<nom> 6.0.0 dépliés dans <dossier>/<nom>/ :
  noto-color-emoji noto-sans-symbols noto-sans-symbols-2 noto-sans-math noto-music noto-sans noto-sans-jp noto-sans-tc

  python3 scripts/police-signes/fabriquer.py <dossier>      → écrit les deux polices et affiche les plages « unicode-range » à copier
                                                              dans assets/css/app.css et assets/js/app-signes.js
"""
import collections, glob, os, sys, tempfile, unicodedata
from fontTools import subset
from fontTools.merge import Merger, Options as MergeOptions
from fontTools.ttLib import TTFont

RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SORTIE = os.path.join(RACINE, 'assets/fonts/signes-lcnda')
PAQUETS = sys.argv[1]
# ce qu'Unicode 12.1 (Windows 10) contient déjà entre U+1F000 et U+1FAFF, pour les blocs où il en est arrivé depuis
DEJA = [(0x1F6D0, 0x1F6D5), (0x1F6E0, 0x1F6EC), (0x1F6F0, 0x1F6FA), (0x1F7E0, 0x1F7EB), (0x1F90D, 0x1F971), (0x1F973, 0x1F976), (0x1F97A, 0x1F9A2),
        (0x1F9A5, 0x1F9AA), (0x1F9AE, 0x1F9CA), (0x1F9CD, 0x1FA6D), (0x1FA70, 0x1FA73), (0x1FA78, 0x1FA7A), (0x1FA80, 0x1FA82), (0x1FA90, 0x1FA95)]
# dessinés partout (DejaVu, Liberation), donc absents de la police des signes rares : voir COMMUNES
COMMUNES = ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf']

# absents des polices ci-dessus, dessinés comme leur voisin : « ～ » comme « 〜 », le cheval rouge du xiangqi comme le noir
COMME = {0xFF5E: 0x301C, 0x508C: 0x99AC}


def fichiers(nom):
    return sorted(glob.glob(f'{PAQUETS}/{nom}/**/files/*-400-normal.woff2', recursive=True))


def reduit(f, codes, garde_couleur=False):
    o = subset.Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = False; o.glyph_names = False; o.name_IDs = [0, 13, 14]
    if not garde_couleur: o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'STAT', 'vhea', 'vmtx', 'VORG', 'MATH', 'BASE', 'meta']
    s = subset.Subsetter(o); s.populate(unicodes=codes); s.subset(f)
    return f


def nomme(f, nom, droits):
    n = f['name']; n.names = []
    for i, v in {0: droits, 1: nom, 2: 'Regular', 3: nom, 4: nom, 5: 'Version 1.0', 6: nom.replace(' ', ''),
                 13: 'SIL Open Font License, Version 1.1', 14: 'https://openfontlicense.org'}.items(): n.setName(v, i, 3, 1, 0x409)


def plage(codes):
    r = []
    for c in sorted(codes):
        if r and c == r[-1][1] + 1: r[-1][1] = c
        else: r.append([c, c])
    return ', '.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in r)


def signes_de_l_app():
    c = collections.Counter()
    for g in ('assets/js/**/*.js', 'assets/css/*.css', 'lib/**/*.php', '*.php'):
        for p in glob.glob(os.path.join(RACINE, g), recursive=True):
            c.update(x for x in open(p, encoding='utf-8', errors='replace').read() if ord(x) > 0x2010 and unicodedata.category(x)[0] in 'SPNL')
    return c


def main():
    os.makedirs(SORTIE, exist_ok=True)
    e = TTFont(fichiers('noto-color-emoji')[0])
    recents = [c for c in e.getBestCmap() if 0x1F6D0 <= c <= 0x1FAFF and not any(a <= c <= b for a, b in DEJA) and not 0x1F700 <= c <= 0x1F7DF and not 0x1F800 <= c <= 0x1F8FF]
    reduit(e, recents, True); nomme(e, 'LCNDA Emojis', 'Copyright 2021 Google Inc. All Rights Reserved. (Noto Color Emoji, reduced)')
    e.flavor = 'woff2'; e.save(os.path.join(SORTIE, 'emojis-recents.woff2'))
    print(len(recents), 'emojis récents,', os.path.getsize(os.path.join(SORTIE, 'emojis-recents.woff2')) // 1024, 'Ko\n ', plage(recents))

    communs = set()
    for p in COMMUNES: communs |= set(TTFont(p).getBestCmap())
    communs |= set(TTFont(fichiers('noto-color-emoji')[0]).getBestCmap())
    reste = {ord(x) for x in signes_de_l_app() if ord(x) not in communs}
    voulu = set(reste); morceaux = []; tmp = tempfile.mkdtemp()
    for nom in ('noto-sans-symbols-2', 'noto-sans-symbols', 'noto-sans-math', 'noto-music', 'noto-sans', 'noto-sans-jp', 'noto-sans-tc'):
        for q in fichiers(nom):
            f = TTFont(q); ici = [c for c in reste if c in f.getBestCmap()]
            for c, comme in COMME.items() if nom == 'noto-sans-jp' else ():
                if c not in reste or comme not in f.getBestCmap(): continue
                for t in f['cmap'].tables:
                    if t.isUnicode() and comme in t.cmap: t.cmap[c] = t.cmap[comme]
                ici.append(c)
            if not ici: continue
            reste -= set(ici); reduit(f, ici); f.flavor = None
            for t in ('DSIG', 'gasp', 'hdmx', 'LTSH', 'VDMX', 'cvt ', 'fpgm', 'prep'):
                if t in f: del f[t]
            p = os.path.join(tmp, f'{len(morceaux)}.ttf'); f.save(p); morceaux.append(p)
    o = MergeOptions(); m = Merger(options=o).merge(morceaux)
    nomme(m, 'LCNDA Signes', 'Copyright 2022 The Noto Project Authors (https://github.com/notofonts); Copyright 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name \'Source\' (reduced and merged)')
    m.flavor = 'woff2'; m.save(os.path.join(SORTIE, 'signes-rares.woff2'))
    print(len(voulu - reste), 'signes rares,', os.path.getsize(os.path.join(SORTIE, 'signes-rares.woff2')) // 1024, 'Ko\n ', plage(voulu - reste))
    print('sans police :', ' '.join(f'{chr(c)} U+{c:X}' for c in sorted(reste)) or 'aucun')


main()
