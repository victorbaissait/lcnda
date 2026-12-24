"""🌦️ Dictons et ✝️ saints du jour — fabrique assets/data/l10-jours.json.gz depuis les 366 pages « jour » de Wikipédia en français
(CC BY-SA 4.0, lues le 2026-11-25 par fetch_days.py) : parties « Dictons » et « Saints des Églises catholiques (et orthodoxes) ».
Chaque jour garde le numéro de version de la page (lien permanent possible).
Avec --propre : relit le fichier déjà fait et n'y refait que le nettoyage des restes de code wiki (sans réseau)."""
import gzip, json, os, re, glob, sys
RAW = '/tmp/claude-0/-home-user-lcnda/ad8201b5-1353-5614-bebe-2d8bd96b57cd/scratchpad/l10/raw/days'

def section(wt, title_re, level):
    m = re.search(r'^' + '=' * level + r'\s*' + title_re + r'.*?$', wt, re.M)
    if not m: return ''
    rest = wt[m.end():]
    end = re.search(r'^={2,%d}[^=]' % level, rest, re.M)
    return rest[:end.start()] if end else rest

def clean(s):
    s = re.sub(r'<ref[^>]*/>', '', s); s = re.sub(r'<ref[^>]*>.*?</ref>', '', s, flags=re.S); s = re.sub(r'<[^>]+>', '', s)
    for _ in range(3): s = re.sub(r'\{\{(?:date\+?|date-)\|([^{}|]*)[^{}]*\}\}', r'\1', s)
    s = re.sub(r'\{\{s-\|([IVXL]+)\}\}', r'\1e siècle', s); s = re.sub(r'\{\{([IVXL]+)e siècle\}\}', r'\1e siècle', s)
    s = re.sub(r'\{\{(1er|\d+e|Ier|\d+re)\}\}', r'\1', s)
    for _ in range(3): s = re.sub(r'\{\{[^{}]*\}\}', '', s)
    s = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', s); s = re.sub(r'\[https?://\S+ ([^\]]*)\]', r'\1', s)
    s = re.sub(r"'{2,}", '', s)
    return re.sub(r'\s+', ' ', s).strip()

# les noms que le code wiki coupait en deux : écrits à la main d'après la phrase de la page
NOMS = {'Fête de l’invention des reliques de [[Étienne': 'Fête de l’invention des reliques de saint Étienne'}
def reste(s):
    """ce qui reste du code wiki quand un modèle ou une image était écrit sur plusieurs morceaux"""
    s = re.sub(r'\[\[[^\[\]|]*\|((?:[^\[\]]|\[[^\[\]]*\])*)\]\]', r'\1', s)
    s = re.sub(r'(?:\[\[[^\[\]]*\|)?vignette\|.*$', '', s); s = re.sub(r'\|date=[^}]*\}\}.*$', '', s); s = re.sub(r'\{\{.*$', '', s); s = s.replace('}}', '').replace('[[', '').replace(']]', '')
    s = re.sub(r'\s*\(\s*†?\s*\)', '', s); s = re.sub(r'\s*\[\s*\]', '', s); s = re.sub(r'\b(\d+) pape\b', r'\1e pape', s)
    return re.sub(r'\s+', ' ', re.sub(r'\s+([,.])', r'\1', s)).strip()
def nom(s):
    if s in NOMS: return NOMS[s]
    m = re.match(r'^\{\{(lien|souverain2|noble)\|(.*)$', s, re.I)
    if not m: return re.sub(r'\s*[\[(]$', '', reste(s))
    if m[1].lower() != 'lien': return m[2].split('|')[0].strip()
    v = dict(x.split('=', 1) for x in m[2].split('|') if '=' in x)
    return (v.get('fr') or v.get('trad') or '').strip()
def propre(days):
    for d in days.values():
        d['d'] = [[t, n if re.search(r'\w{3}', n) else ''] for t, n in ([reste(t), reste(n).lstrip(' ,;')] for t, n in d['d']) if not re.search(r'\b(?:à|de) la,', t)]  # « S'il gèle à la, … » : le nom du saint manque dans la page
        out = []
        for n, desc in d['s']:
            coupe = n.startswith('{{'); n = nom(n); desc = reste(desc)
            if n in ('', 'et', 'ou') or any(n == x[0] for x in out): continue
            out.append([n, f'{n} {desc}' if coupe and desc and not desc.startswith(',') else n + desc if coupe else desc])
        d['s'] = out
    return days
def ecrit(data):
    with open(dst, 'wb') as f: f.write(gzip.compress(json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), 9, mtime=0))
    days = data['days']; print(len(days), 'jours ;', sum(len(v['d']) for v in days.values()), 'dictons ;', sum(len(v['s']) for v in days.values()), 'saints ;', os.path.getsize(dst), 'octets')
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/data/l10-jours.json.gz')
if '--propre' in sys.argv:
    with gzip.open(dst, 'rt', encoding='utf-8') as f: data = json.load(f)
    propre(data['days']); ecrit(data); sys.exit()

days, saints = {}, []
for f in sorted(glob.glob(RAW + '/*.json')):
    md = os.path.basename(f)[:5]; d = json.load(open(f)); wt = d['wt']
    dic = []
    for line in section(wt, r'Dictons', 3).splitlines():
        if not line.startswith('* '): continue
        t = clean(line[2:])
        m = re.match(r'^«\s*(.+?)\s*»\s*(.*)$', t)
        if not m: continue
        txt, note = m.group(1), m.group(2).strip(' .')
        if len(txt) > 260: continue
        dic.append([txt, note[:120]])
    sts = []
    blocks = []
    for m in re.finditer(r'^(={3,4})\s*([^=\n]*?[Ss]aints?[^=\n]*?)\s*=+\s*$', wt, re.M):
        head = m.group(2)
        if 'catholique' not in head.lower(): continue
        rest = wt[m.end():]; end = re.search(r'^={2,4}[^=]', rest, re.M)
        blocks.append(rest[:end.start()] if end else rest)
    for body in blocks:
        for line in body.splitlines():
            if not line.startswith('* '): continue
            raw = line[2:]
            m = re.match(r'^\s*(?:[^\[\(]{0,30}?)\[\[([^\]|]+)(?:\|([^\]]+))?\]\]', raw)
            name = clean(m.group(2) or m.group(1)) if m else clean(re.split(r'\s[\(—–-]\s?', raw)[0])
            desc = clean(raw)
            name = re.sub(r'\s*\(.*$', '', name).strip()
            if not name or len(name) > 60 or name.lower().startswith(('notre-dame', 'saint ', 'sainte ')) and ' de ' not in name.lower() and False: continue
            if any(name == x[0] for x in sts): continue
            sts.append([name, desc[:160]])
    days[md] = {'t': d['title'], 'rev': d['rev'], 'd': dic[:12], 's': sts[:40]}
data = {'v': 1, 'built': '2026-11-25', 'licence': 'CC BY-SA 4.0', 'src': 'Wikipédia en français, pages des jours (parties « Dictons » et « Saints »)', 'days': days}
propre(days); ecrit(data)
