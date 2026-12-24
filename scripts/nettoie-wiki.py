"""🧹 Enlève des données livrées ce qui reste du code des pages de Wikipédia et du Wiktionnaire ([[lien|texte]], {{modèle}}, <ref>, légendes d'image).
À lancer après une refabrication de l8b-regiments, tf-potager, tq-arbres ou tr-prenoms (sans réseau) :  python3 scripts/nettoie-wiki.py [--essai]
Les dictons et saints du jour ont leur propre nettoyage : scripts/lot10-regles-actes/build_jours.py --propre.  Garde-fou : tests/test-donnees-sans-code-wiki.js"""
import gzip, json, os, re, sys
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/data/')
RESTE = re.compile(r"\[\[|\]\]|\{\{|\}\}|\bvignette\||</?ref\b|\|date=|Erreur de référence")

def propre(s):
    s = re.sub(r'\{\{corr\|[^|{}]*\|([^|{}]*)\}\}', r'\1', s)                                            # {{corr|faute|juste}}
    s = re.sub(r'\s*(?:→\s*)?\[\[https?:[^\]]*\]\]', '', s)                                               # une adresse web prise pour un lien
    s = re.sub(r'↑[^↑]*Erreur de référence[^↑]*', '', s).rstrip()                                          # un message d'erreur du site
    s = re.sub(r'\s*\**\s*<ref\b[^>]*/>', '', s); s = re.sub(r'\s*\**\s*<ref\b.*?(?:</ref>|$)', '', s, flags=re.S)
    if re.search(r'vignette|\]\]|</ref>', s) and ' ; ' in s:                                              # une légende d'image au milieu d'une liste « a ; b ; c »
        s = ' ; '.join(x for x in s.split(' ; ') if not re.search(r'vignette|</ref>|\]\]', x) or re.search(r'\[\[[^\[\]]*\]\]', x) and 'vignette' not in x)
    if s.startswith('vignette|'): return ''
    s = re.sub(r'\[\[(?:[^|\[\]]*\|)?([^\[\]]*)\]\]', r'\1', s); s = re.sub(r"'{2,}", '', s) if "''" in s else s
    return re.sub(r'[ \t]{2,}', ' ', s).strip()

def visite(x, faits, ou=()):
    if isinstance(x, str):
        if not RESTE.search(x): return x
        y = propre(x); faits.append((ou, x, y)); return y
    if isinstance(x, list): return [visite(v, faits, ou + (i,)) for i, v in enumerate(x)]
    if isinstance(x, dict): return {k: w for k, w in ((k, visite(v, faits, ou + (k,))) for k, v in x.items()) if w != '' or x[k] == ''}
    return x

for nom in ('l8b-regiments', 'tf-potager', 'tq-arbres', 'tr-prenoms'):
    f = f'{DATA}{nom}.json.gz'; raw = open(f, 'rb').read(); faits = []
    data = visite(json.loads(gzip.decompress(raw)), faits)
    for ou, a, b in faits: print(nom, *ou, '→', repr(b[:150]))
    if any(RESTE.search(b) for _, _, b in faits): sys.exit('il reste du code wiki')
    if faits and '--essai' not in sys.argv:
        with open(f, 'wb') as g: g.write(gzip.compress(json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), 9, mtime=0))
    print(nom, len(faits), 'textes nettoyés')
