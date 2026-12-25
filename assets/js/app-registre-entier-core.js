/* LCNDA — 📚 « Tout un registre » : le moteur (sans écran ni base ; essayé tel quel sous Node, tests/test-registre-entier.js).
 * On lui donne un tableau déjà lu (relevé par un auteur, un cousin, une association, une IA, ou soi-même), les noms des photos et,
 * si elles existent, les positions des lignes. Il reconnaît les feuilles et les colonnes, relie chaque ligne à ses photos, réunit les
 * prises d'une même page, signale ce qui paraît faux, choisit un échantillon, estime la part de lignes justes, et compare une nouvelle
 * version du tableau à l'ancienne sans jamais perdre une correction.
 * Rien ne part sur Internet ; aucun code reçu n'est exécuté (un fichier .js de données est seulement lu comme du texte).
 * L'écran : heritage-registre-entier.js ; le serveur : lib/registre_entier.php. Même moteur que la maquette validée. */
(function (root, make) {
    const M = make();
    if (typeof module === 'object' && module.exports) module.exports = M; else root.LCNDA_REGISTRE = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
    const txt = v => v == null ? '' : typeof v === 'object' ? String(v.v ?? v.text ?? '') : String(v).trim();

    /* ═════════ les colonnes : [nom affiché, titres qui la font reconnaître] ═════════ */
    const FIELDS = {
        nom: [SENS('Nom', 'surname'), /^(nom|noms|nom lu|nom de famille|patronyme|surname|last ?name|nachname|familienname)$|^nom (dans|sur)/],
        prenom: ['Prénom', /^(prenoms?|first ?names?|given ?names?|vornamen?)\b/],
        photos: ['Photo(s)', /^(photos?|images?|vues?|fichiers?|files?)(\(s\))?( ou .*en entier)?( ou il est)?$/],
        coupe: ['Photos où la ligne est coupée', /coupe|au bord/],
        rang: ['Rang ou numéro', /^(n°|(rang|no|num|numero|ordre|nr|rank)\b)/],
        lecture: ['Sûreté de la lecture', /^(lecture|surete|confiance|certitude|fiabilite|reading)\b/],
        grade: ['Grade ou fonction', /^(grade|fonction|qualite)\b/],
        metier: ['Métier', /^(metier|profession|occupation|beruf)\b/],
        age: ['Âge', /^(age|alter)\b/],
        naissance: ['Naissance', /^(naissance|ne(e)? (le|en)|birth|geburt)/],
        lieu: ['Lieu', /^(lieu|commune|origine|village|domicile|place|ort|ne(e)? a)\b/],
        date: ['Date', /^(date|jour|datum)\b/],
        role: ['Rôle dans l’acte', /^(role|lien|parente)\b/],
        note: ['Note', /^(note|notes|a noter|remarques?|observations?|commentaires?)\b/],
    };
    const PHOTO_FIELDS = {
        fichier: ['Fichier', /^(photo|fichier|image|nom du fichier|file)\b/], dossier: ['Dossier', /dossier|folder/], nature: ['Ce que c’est', /^(nature|type|genre|ce que c'est)\b/],
        texte: ['Ce que montre la photo', /montre|description|contenu/], meme: ['Autres photos de la même page', /meme page|autres photos/], nettete: ['Netteté', /nettete|qualite/],
    };
    const SURE = {nette: 'sure', sure: 'sure', sur: 'sure', ok: 'sure', oui: 'sure', claire: 'sure', douteuse: 'doute', douteux: 'doute', probable: 'doute', incertaine: 'doute', '?': 'doute', incomplete: 'doute', partielle: 'doute', illisible: 'illisible', non: 'illisible'};
    const IMG = /\.(jpe?g|png|webp|tiff?|heic|heif|gif|bmp|avif)$/i;

    /* ═════════ les photos ═════════ */
    const base = n => String(n ?? '').split(/[\\/]/).pop().replace(IMG, '');
    const RARE = {œ: 'oe', æ: 'ae', ß: 'ss', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th'}; // comme ascii_fold() du serveur
    /** « IMG_3196.JPG » et « 3196 » → la même clé ; ce qui sépare une liste (, ; |) n'est jamais dans une clé : « Registre de Tulle, vue 14.jpg » → « registre de tulle vue 14 » */
    const photoKey = n => { const b = fold(base(n).replace(/[,;|!]+/g, ' ')).replace(/[œæßøłđðþ]/g, c => RARE[c]).replace(/^(photo|image|vue|img|dsc[nf]?|p)[ _-]*(?=\d)/, ''); return /^\d{1,15}$/.test(b) ? String(Number(b)) : b.slice(-150).trim(); };
    /** « 3196, 3197 et 3202 », « 3230 à 3232 », « IMG_12-IMG_14 » → la liste des clés. have : les photos qu'on a ; elles disent si « Tulle, vue 14 » ou « 1851-1856 » est le nom d'une seule photo, et si « Cahier/IMG_12.jpg » commence par un dossier */
    function splitPhotos(v, have) {
        const out = [], P = txt(v).split(/(\s*[,;/|\n]\s*|\s+et\s+|\s+&\s+)/i), nb = (P.length + 1) / 2;
        for (let i = 0; i < nb; i++) {
            const s = P[i * 2].trim(); if (!s) continue;
            if (have?.size) {
                const seule = photoKey(s); let k = have.has(seule) ? seule : '', fin = i, e = i;
                if (!k) for (let mot = P[i * 2]; ++e < Math.min(nb, i + 9);) { mot += P[e * 2 - 1].replace('/', ' ') + P[e * 2]; const c = photoKey(mot); if (have.has(c)) { k = c; fin = e; } }
                if (k) { out.push(k); i = fin; continue; }
                for (e = i; e < nb - 1 && P[e * 2 + 1].trim() === '/';) e++; // un dossier devant le nom du fichier : « Cahier/IMG_12.jpg »
                if (e > i && !/^\d+$/.test(seule) && (IMG.test(P[e * 2].trim()) || have.has(photoKey(P[e * 2])))) continue;
            }
            const m = /^(.*?\d+)\s*(?:à|a|-|–|—|→|\.\.)\s*(\D*\d+)$/i.exec(s.replace(IMG, ''));
            if (m) { const a = Number(photoKey(m[1])), b = Number(photoKey(m[2])); if (b > a && b - a <= 80) { for (let i = a; i <= b; i++) out.push(String(i)); continue; } }
            const k = photoKey(s); if (k) out.push(k);
        }
        return [...new Set(out)];
    }

    const parNom = (a, b) => a.replace(IMG, '').localeCompare(b.replace(IMG, ''), 'fr', {numeric: true, sensitivity: 'base'}); // « Vue 14 » avant « Vue 14 (2) »
    /** aucune photo perdue quand deux noms donnent la même clé : « Cahier 2/IMG_1.jpg », à côté de « Cahier 1/IMG_1.jpg », devient « Cahier 2, IMG_1 » ; deux photos de l'app au même titre :
     *  « titre » et « titre (2) ». La même photo en deux formats (IMG_1.HEIC et IMG_1.JPG) compte une fois. Des grandes et des petites (photos/ et vignettes/) : les grandes gardent leur numéro.
     *  l : [{name, size, media}] → Map(nom → la photo) ; .chemin garde le nom reçu */
    function distinctes(l) {
        const dir = n => n.includes('/') ? n.slice(0, n.lastIndexOf('/')) : '', D = new Map(), out = new Map(), pris = new Set(), vus = new Set(), num = new Map(), voir = n => !/\.(tiff?|heic|heif|bmp)$/i.test(n);
        for (const f of l) { const chemin = f.chemin || f.name, d = dir(chemin), e = D.get(d) || {n: 0, s: 0, l: []}; e.n++; e.s += f.size || 0; e.l.push({...f, chemin}); D.set(d, e); }
        const taille = e => Math.round(Math.log(Math.max(1, e.s / e.n)) / Math.log(4)), L = [...D].sort((a, b) => taille(b[1]) - taille(a[1]) || parNom(a[0], b[0]));
        for (const [d, e] of L) for (const f of e.l.sort((a, b) => parNom(a.chemin, b.chemin) || voir(b.chemin) - voir(a.chemin))) {
            const b = base(f.chemin), o = pris.has(photoKey(f.chemin)), pareil = d + '/' + fold(b); let name = f.chemin;
            if (!f.media) { if (vus.has(pareil)) continue; vus.add(pareil); }
            if (o || !photoKey(name)) { const nom = [d.split('/').pop(), b].filter(x => photoKey(x)).join(', ') || 'photo'; let j = num.get(nom) || (o && !d ? 1 : 0); do name = nom + (++j > 1 ? ` (${j})` : ''); while (pris.has(photoKey(name))); num.set(nom, j); name = (d ? d + '/' : '') + name + '.jpg'; }
            pris.add(photoKey(name)); out.set(name, {...f, name});
        }
        return out;
    }

    /* ═════════ les feuilles du tableau ═════════ */
    const filled = r => r.filter(c => txt(c) !== '').length;
    /** la ligne des titres : la première qui a au moins deux cases, sans nombre, suivie d'une ligne aussi remplie */
    function headerRow(rows) {
        for (let i = 0; i < Math.min(rows.length, 12); i++) { const r = rows[i] || [], n = filled(r); if (n >= 2 && !r.some(c => typeof c === 'number') && filled(rows[i + 1] || []) >= Math.min(n, 2)) return i; }
        return 0;
    }
    function columns(rows, h, table, keys) {
        const head = rows[h] || [], body = rows.slice(h + 1, h + 401), used = new Set(), out = [];
        head.forEach((t, c) => {
            const name = txt(t), f = fold(name), vals = body.map(r => txt((r || [])[c])).filter(Boolean);
            let k = Object.keys(table).find(k => !used.has(k) && table[k][1].test(f)) || '';
            if (/\(lcnda\)$/.test(f)) k = '-'; // une colonne ajoutée par notre propre « tableau corrigé » : elle ne revient pas
            if (!k && table === FIELDS && !used.has('lecture') && vals.length > 5 && vals.every(v => SURE[fold(v)])) k = 'lecture';
            if (!k && table === FIELDS && keys && !used.has('photos') && vals.length > 5 && vals.filter(v => splitPhotos(v, keys).every(x => keys.has(x))).length > vals.length * .7) k = 'photos';
            if (k === 'photos' && keys && keys.size && vals.length > 5 && vals.filter(v => splitPhotos(v, keys).some(x => keys.has(x))).length < vals.length * .2) k = '';
            if (k && k !== '-') used.add(k);
            if (name || vals.length) out.push({c, name: name || 'Colonne ' + (c + 1), field: k, ex: [...new Set(vals)].slice(0, 3), n: vals.length});
        });
        return out;
    }
    /** chaque feuille : la liste des noms, la liste des photos, ou autre chose */
    function sheets(list, files = []) {
        const keys = new Set(files.map(photoKey));
        const out = list.map((s, i) => {
            const rows = s.rows || [], h = headerRow(rows), n = Math.max(0, rows.slice(h + 1).filter(r => filled(r || [])).length);
            const cols = columns(rows, h, FIELDS, keys), has = k => cols.some(c => c.field === k);
            const first = rows.slice(h + 1, h + 200).map(r => txt((r || [])[0])).filter(Boolean), imgs = first.length ? first.filter(v => IMG.test(v)).length / first.length : 0;
            let kind = 'autre';
            if (imgs > .6) kind = 'photos'; else if ((has('nom') || has('prenom')) && has('photos') && n >= 3) kind = 'lignes'; else if (cols.length <= 2) kind = 'notes'; else if ((has('nom') || has('prenom')) && n >= 3) kind = 'lignes';
            return {i, name: s.name, n, h, kind, cols: kind === 'photos' ? columns(rows, h, PHOTO_FIELDS, null) : cols};
        });
        const tri = l => l.sort((a, b) => (b.cols.some(c => c.field === 'photos') - a.cols.some(c => c.field === 'photos')) || b.n - a.n); let L = tri(out.filter(s => s.kind === 'lignes'));
        if (!L[0]) { L = tri(out.filter(s => s.kind !== 'photos' && s.n && s.cols.some(c => c.field === 'nom' || c.field === 'prenom'))).slice(0, 1); if (L[0]) L[0].kind = 'lignes'; } // un ou deux noms seulement : c'est quand même la liste
        const P = out.filter(s => s.kind === 'photos').sort((a, b) => b.n - a.n);
        if (L[0]) {
            L[0].main = true;
            const seen = new Set(lines(list[L[0].i], L[0], keys).lines.map(x => fold(x.nom) + '|' + (x.photos[0] || '')));
            for (const s of L.slice(1)) { const l = lines(list[s.i], s, keys).lines.slice(0, 600), d = l.filter(x => seen.has(fold(x.nom) + '|' + (x.photos[0] || ''))).length; s.kind = l.length && d / l.length > .6 ? 'extrait' : 'autre'; s.dans = l.length ? d / l.length : 0; }
        }
        if (P[0]) P[0].main = true;
        return out;
    }

    /* ═════════ les lignes ═════════ */
    const sureOf = (v, name) => { const s = SURE[fold(v)]; return s || (/\?/.test(name) ? 'doute' : v ? 'doute' : 'sure'); };
    /** → {lines: [{i, nom, prenom, photos, coupe, rang, sure, plus: {colonne libre: valeur}, …}], free: [colonnes gardées telles quelles]} */
    function lines(sheet, info, have) {
        const cols = info.cols.filter(c => c.field !== '-'), free = cols.filter(c => !c.field).map(c => c.name), out = [];
        const L = info.cols.some(c => c.field === 'lecture');
        (sheet.rows || []).slice(info.h + 1).forEach((r, k) => {
            if (!r || !filled(r)) return;
            const x = {i: out.length + 1, src: info.h + 2 + k, nom: '', prenom: '', photos: [], coupe: [], rang: '', sure: 'sure', plus: {}};
            for (const c of cols) {
                const v = txt(r[c.c]);
                if (c.field === 'photos' || c.field === 'coupe') x[c.field] = splitPhotos(v, have); else if (c.field) x[c.field] = v; else if (v) x.plus[c.name] = v;
            }
            x.sure = L ? sureOf(x.lecture, x.nom + x.prenom) : /\?/.test(x.nom + x.prenom) ? 'doute' : 'sure';
            out.push(x);
        });
        return {lines: out, free};
    }
    function photosOf(sheet, info, have) {
        const cols = info.cols, m = new Map();
        for (const r of (sheet.rows || []).slice(info.h + 1)) {
            if (!r || !filled(r)) continue;
            const x = {fichier: '', dossier: '', nature: '', texte: '', meme: [], nettete: '', plus: {}};
            for (const c of cols) { const v = txt(r[c.c]); if (c.field === 'meme') x.meme = splitPhotos(v, have); else if (c.field) x[c.field] = v; else if (v) x.plus[c.name] = v; }
            const k = photoKey(x.fichier); if (k) m.set(k, x);
        }
        return m;
    }
    /** relier : quelles photos du tableau existent vraiment, lesquelles manquent, lesquelles ne servent à aucun nom */
    function link(L, files) {
        const have = new Map(); files.forEach((f, i) => { const k = photoKey(f); if (!have.has(k)) have.set(k, i); });
        const by = new Map(), missing = new Map(); let sans = 0;
        for (const x of L) {
            const all = [...x.photos, ...x.coupe]; if (!all.length) sans++;
            for (const p of all) { if (have.has(p)) by.set(p, [...(by.get(p) || []), x.i]); else missing.set(p, (missing.get(p) || 0) + 1); }
        }
        return {have, by, missing, sans, libres: [...have.keys()].filter(k => !by.has(k))};
    }
    /** les photos d'une même page (des prises du même jour) : d'après la liste des photos, sinon d'après les lignes citées ensemble.
     *  Une photo ne rejoint une page que si elle montre la même page que TOUTES ses prises : deux pages qui se touchent ne se mélangent pas. */
    function leaves(keys, photos, L) {
        const rel = new Map(keys.map(k => [k, new Map()])), add = (a, b, n) => { if (a !== b && rel.has(a) && rel.has(b)) for (const [x, y] of [[a, b], [b, a]]) rel.get(x).set(y, (rel.get(x).get(y) || 0) + n); };
        let ok = false; for (const [k, p] of photos || []) for (const o of p.meme || []) { add(k, o, .5); ok = true; }
        for (const x of L) { const P = x.photos; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (!ok || rel.get(P[i])?.has(P[j])) add(P[i], P[j], 1); }
        const out = [], of = new Map();
        for (const k of keys) {
            const m = rel.get(k); let best = null, top = 0;
            for (const g of new Set([...m.keys()].map(o => of.get(o)).filter(Boolean))) { if (!g.every(o => m.has(o))) continue; const s = g.reduce((s, o) => s + m.get(o), 0) / g.length; if (s > top) { top = s; best = g; } }
            if (!best) out.push(best = []); best.push(k); of.set(k, best);
        }
        return out;
    }

    /* ═════════ les positions des lignes sur les photos ═════════ */
    /** un fichier de données (.json, ou .js « nom = [ … ] ») : lu comme du texte, jamais exécuté → [[nom, valeur]] */
    function data(text) {
        const t = String(text).trim(); try { return [['', JSON.parse(t)]]; } catch (_) { /* pas du JSON pur */ }
        const out = [], re = /([A-Za-z_$][\w$]*)\s*=\s*(?=[[{])/g; let m;
        while ((m = re.exec(t))) {
            const a = m.index + m[0].length; let d = 0, q = false, b = -1;
            for (let i = a; i < t.length; i++) { const c = t[i]; if (q) { if (c === '\\') i++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '[' || c === '{') d++; else if ((c === ']' || c === '}') && !--d) { b = i + 1; break; } }
            if (b < 0) break;
            try { out.push([m[1], JSON.parse(t.slice(a, b))]); re.lastIndex = b; } catch (_) { /* pas des données : on passe */ }
        }
        return out;
    }
    const num = v => typeof v === 'number' && isFinite(v);
    /** toutes les écritures connues → {photo: [{l, h, q: [x,y ×4]}]} en points de l'image ; pct : en pourcentages */
    function positions(v) {
        if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
        const out = {}; let n = 0, pct = true;
        for (const [k, l] of Object.entries(v)) {
            if (!Array.isArray(l)) return null;
            const p = [];
            for (const e of l) {
                if (Array.isArray(e) && e.length === 10 && e.every(num)) p.push({l: e[0], h: e[1], q: e.slice(2)});
                else if (Array.isArray(e) && e.length === 5 && e.every(num)) { const [i, x, y, w, h] = e; p.push({l: i, h: h / 2, q: [x, y + h / 2, x + w / 3, y + h / 2, x + w * 2 / 3, y + h / 2, x + w, y + h / 2]}); }
                else if (e && typeof e === 'object' && num(e.x) && num(e.y) && num(e.w ?? e.largeur) && num(e.h ?? e.hauteur)) { const w = e.w ?? e.largeur, h = e.h ?? e.hauteur; p.push({l: e.ligne ?? e.l ?? e.n, h: h / 2, q: [e.x, e.y + h / 2, e.x + w / 3, e.y + h / 2, e.x + w * 2 / 3, e.y + h / 2, e.x + w, e.y + h / 2]}); }
                else return null;
            }
            for (const e of p) if (e.q.some(x => x > 100)) pct = false;
            if (p.length) { out[photoKey(k)] = p; n += p.length; }
        }
        return n ? {pos: out, n, pct} : null;
    }

    /** les zones données dans un tableau (une ligne par nom : photo, ligne, x, y, largeur, hauteur) → comme positions(), ou null */
    function zonesTable(rows) {
        const h = headerRow(rows || []), t = ((rows || [])[h] || []).map(fold), col = re => t.findIndex(x => re.test(x));
        const C = {k: col(/^(photo|fichier|image|vue|file)/), l: col(/^(ligne|n°|num|no$|line|row)/), x: col(/^(x|gauche|left)$/), y: col(/^(y|haut|top)$/), w: col(/^(largeur|w|width|l)$/), h: col(/^(hauteur|h|height)$/)}; if (Object.values(C).some(c => c < 0)) return null;
        const o = {}, n = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : null; };
        for (const r of rows.slice(h + 1)) { const v = ['l', 'x', 'y', 'w', 'h'].map(k => n((r || [])[C[k]])), k = photoKey((r || [])[C.k]); if (!k || v.some(x => x == null) || v[3] <= 0 || v[4] <= 0) continue; (o[k] = o[k] || []).push(v); }
        return positions(o);
    }
    /** les zones vont-elles avec ce tableau ? la part des zones posées sur une photo que leur ligne cite bien (0 à 1) */
    function fit(pos, L) { let n = 0, ok = 0; for (const [k, l] of Object.entries(pos)) for (const e of l) { n++; const x = L[e.l - 1]; if (x && (x.photos.includes(k) || x.coupe.includes(k))) ok++; } return n ? ok / n : 0; }
    /** une ligne ajoutée à la main est rangée entre deux autres : on retrouve toujours une ligne par son numéro, jamais par sa place */
    const parNumero = L => new Map(L.map(x => [x.i, x]));
    /** les colonnes qui font de bons chapitres : peu de valeurs, presque toujours une seule par page → [[colonne, valeurs, part des pages d'un seul tenant]] */
    function groups(L, F, lk) {
        const out = [], at = parNumero(L);
        for (const c of new Set(L.flatMap(x => Object.keys(x.plus)))) {
            const v = new Set(L.map(x => x.plus[c]).filter(Boolean)), n = L.filter(x => x.plus[c]).length; if (v.size < 2 || v.size > 400 || n < L.length * .5) continue;
            let one = 0, tot = 0; for (const f of F) { const s = new Set(f.flatMap(k => (lk.by.get(k) || []).map(i => at.get(i)?.plus[c])).filter(Boolean)); if (s.size) { tot++; if (s.size === 1) one++; } }
            if (tot) out.push([c, v.size, one / tot, chapters(L, F, lk, c).length]);
        }
        return out.filter(g => g[2] > .5).sort((a, b) => a[3] / a[1] - b[3] / b[1] || a[1] - b[1]);
    }
    /** les pages dans l'ordre, rangées en chapitres (la valeur la plus fréquente de la page) ; une page sans nom reste dans le chapitre en cours */
    function chapters(L, F, lk, col) {
        const out = [], at = parNumero(L); let cur = null;
        F.forEach((f, i) => {
            const m = new Map(); for (const k of f) for (const j of lk.by.get(k) || []) { const v = col ? at.get(j)?.plus[col] : ''; if (v) m.set(v, (m.get(v) || 0) + 1); }
            const v = [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
            if (!cur || (v && v !== cur.name && cur.name)) out.push(cur = {name: v, pages: []}); else if (v && !cur.name) cur.name = v;
            cur.pages.push(i);
        });
        return out;
    }

    /* ═════════ la taille d'une photo, lue dans ses premiers octets (sans l'ouvrir) ═════════ */
    /** → [largeur, hauteur] telles qu'on la voit (la rotation notée par l'appareil est suivie), ou null */
    function imageSize(u) {
        if (!u || u.length < 32) return null; const d = new DataView(u.buffer, u.byteOffset, u.byteLength), s = (a, n) => String.fromCharCode(...u.subarray(a, a + n)), ok = (w, h) => (w > 0 && h > 0 ? [w, h] : null);
        if (u[0] === 0x89 && s(1, 3) === 'PNG') return ok(d.getUint32(16), d.getUint32(20));
        if (s(0, 3) === 'GIF') return ok(d.getUint16(6, true), d.getUint16(8, true));
        if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') { const k = s(12, 4); if (k === 'VP8X') return ok(1 + (u[24] | u[25] << 8 | u[26] << 16), 1 + (u[27] | u[28] << 8 | u[29] << 16)); if (k === 'VP8 ') return ok(d.getUint16(26, true) & 0x3fff, d.getUint16(28, true) & 0x3fff); if (k === 'VP8L') { const b = d.getUint32(21, true); return ok((b & 0x3fff) + 1, (b >> 14 & 0x3fff) + 1); } return null; }
        if (u[0] !== 0xff || u[1] !== 0xd8) return null; let p = 2, tourne = false;
        while (p + 9 < u.length) {
            if (u[p] !== 0xff) { p++; continue; } const m = u[p + 1]; if (m === 0xff) { p++; continue; } if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 1) { p += 2; continue; } const n = d.getUint16(p + 2);
            if (m === 0xe1 && s(p + 4, 4) === 'Exif') { try { const t = p + 10, le = s(t, 2) === 'II', a = t + d.getUint32(t + 4, le), c = d.getUint16(a, le); for (let i = 0; i < c && i < 80; i++) if (d.getUint16(a + 2 + i * 12, le) === 0x112) tourne = d.getUint16(a + 10 + i * 12, le) >= 5; } catch (_) { /* note abîmée : la photo est prise telle quelle */ } }
            if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { const h = d.getUint16(p + 5), w = d.getUint16(p + 7); return tourne ? ok(h, w) : ok(w, h); }
            if (m === 0xda || n < 2) return null; p += 2 + n;
        }
        return null;
    }

    /* ═════════ ce qui paraît faux ═════════ */
    function near(a, b) { // au plus deux lettres d'écart
        if (a === b) return 0; if (Math.abs(a.length - b.length) > 2) return 9;
        let p = Array.from({length: b.length + 1}, (_, i) => i);
        for (let i = 1; i <= a.length; i++) { const c = [i]; let m = i; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); m = Math.min(m, c[j]); } if (m > 2) return 9; p = c; }
        return p[b.length];
    }
    function checks(L, lk, photos) {
        const out = [], add = (key, rows, more) => { if (rows.length) out.push({key, rows, n: rows.length, ...more}); };
        add('sansphoto', L.filter(x => !x.photos.length && !x.coupe.length).map(x => x.i));
        if (lk) { add('absente', L.filter(x => [...x.photos, ...x.coupe].some(p => !lk.have.has(p))).map(x => x.i), {photos: [...lk.missing.keys()]});
            if (photos) add('vide', [], {}); const v = photos ? lk.libres.filter(k => /liste|registre|noms|table/i.test(photos.get(k)?.nature || '')) : []; if (v.length) out.push({key: 'pagevide', rows: [], n: v.length, photos: v}); }
        // les numéros qui se suivent : un numéro qui repart en arrière commence une nouvelle liste
        const saut = [], deux = []; let p = null;
        for (const x of L) { const r = Number(x.rang); if (!x.rang || !Number.isInteger(r)) { p = null; continue; } if (p != null) { if (r === p.r) deux.push(x.i); else if (r > p.r + 1 && r - p.r < 60) saut.push([x.i, p.r + 1, r - 1]); } p = {r}; }
        if (saut.length) out.push({key: 'saut', rows: saut.map(s => s[0]), n: saut.length, trous: saut}); add('memerang', deux);
        add('doute', L.filter(x => x.sure !== 'sure').map(x => x.i));
        const by = new Map(); for (const x of L) { if (!x.nom || !x.prenom) continue; const k = fold(x.nom + '|' + x.prenom + '|' + x.photos.join()); by.set(k, [...(by.get(k) || []), x.i]); } add('double', [...by.values()].filter(v => v.length > 1).flatMap(v => v.slice(1)));
        // un prénom presque pareil qu'un prénom très courant dans ce registre
        const c = new Map(); for (const x of L) { const k = x.prenom.replace(/\?/g, '').trim(); if (k) c.set(k, (c.get(k) || 0) + 1); }
        const freq = [...c].filter(e => e[1] >= Math.max(5, Math.min(12, L.length / 40), L.length / 400)).map(e => e[0]), prop = new Map();
        for (const [k, n] of c) { if (n > 2 || k.length < 4) continue; const f = freq.find(q => q !== k && fold(q) !== fold(k) && near(fold(k), fold(q)) === 1); if (f) prop.set(k, f); }
        const pr = L.filter(x => prop.has(x.prenom.replace(/\?/g, '').trim())); if (pr.length) out.push({key: 'prenom', rows: pr.map(x => x.i), n: pr.length, prop});
        return out;
    }

    /* ═════════ vérifier : quoi, et combien de lignes justes ═════════ */
    const rnd = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    /** n lignes au hasard, toujours les mêmes pour la même graine, réparties sur tout le registre */
    function sample(L, n, seed = 7) { const r = rnd(seed), k = Math.min(n, L.length), step = L.length / k, out = []; for (let i = 0; i < k; i++) out.push(L[Math.min(L.length - 1, Math.floor(i * step + r() * step))].i); return [...new Set(out)]; }
    /** sur « n » lignes vérifiées, « ok » justes → entre combien et combien, sur 100 (intervalle de Wilson, 95 %) */
    function justes(ok, n) { if (!n) return null; const z = 1.96, p = ok / n, d = 1 + z * z / n, c = p + z * z / (2 * n), e = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return {p: p * 100, a: Math.max(0, (c - e) / d * 100), b: Math.min(100, (c + e) / d * 100)}; }

    /* ═════════ une nouvelle version du tableau ═════════ */
    const VUS = ['nom', 'prenom', 'rang', 'grade', 'metier', 'age', 'naissance', 'lieu', 'date', 'role', 'lecture', 'note'];
    const same = (a, b) => txt(a) === txt(b);
    /** fixes : Map(i → {champ: valeur corrigée par l'utilisateur}) ; le choix par défaut garde toujours sa correction */
    function compare(A, B, fixes = new Map()) {
        const place = x => [x.photos.join('+'), x.rang, ...Object.values(x.plus)].map(fold).join('|'), qui = x => fold(x.nom + '|' + x.prenom) + '|' + (x.photos[0] || '');
        const m = new Map(), pairs = [], used = new Set(); B.forEach(x => { for (const k of ['p' + place(x), 'q' + qui(x)]) m.set(k, [...(m.get(k) || []), x]); });
        const take = k => (m.get(k) || []).find(y => !used.has(y.i));
        const left = []; for (const x of A) { const y = (m.get('p' + place(x)) || []).find(y => !used.has(y.i) && (same(y.nom, x.nom) || near(fold(y.nom), fold(x.nom)) < 9 || x.rang)); if (y) { used.add(y.i); pairs.push([x, y]); } else left.push(x); }
        const gone = []; for (const x of left) { const y = take('q' + qui(x)); if (y) { used.add(y.i); pairs.push([x, y]); } else gone.push(x); }
        const out = {neuves: B.filter(y => !used.has(y.i)), retirees: gone, changees: [], conflits: [], pareilles: 0, paires: pairs};
        for (const [x, y] of pairs) {
            const fx = fixes.get(x.i) || {}, d = [];
            for (const k of VUS) if (!same(x[k], y[k])) d.push([k, txt(x[k]), txt(y[k])]);
            for (const k of new Set([...Object.keys(x.plus), ...Object.keys(y.plus)])) if (!same(x.plus[k], y.plus[k])) d.push([k, txt(x.plus[k]), txt(y.plus[k])]);
            if (x.photos.join() !== y.photos.join()) d.push(['photos', x.photos.join(', '), y.photos.join(', ')]);
            if (!d.length) { out.pareilles++; continue; }
            const c = d.filter(([k, , n]) => fx[k] != null && fx[k] !== n);
            (c.length ? out.conflits : out.changees).push({x, y, d, c, fix: fx});
        }
        return out;
    }
    /* ═════════ un .zip, même énorme ═════════ */
    /** la table est à la fin du fichier : on la lit, puis chaque fichier seulement quand il le faut (un dossier de 8 Go ne remplit pas la mémoire).
     *  Au-delà de 4 Go, les vraies tailles sont dans un second en-tête (zip64). → [{name, size, blob()}] ; null : abîmé ou coupé */
    async function unzip(f) {
        const u64 = (d, p) => d.getUint32(p, true) + d.getUint32(p + 4, true) * 4294967296, view = async (a, b) => new DataView(await f.slice(a, b).arrayBuffer()), MAX = 0xffffffff;
        const from = Math.max(0, f.size - 66000), end = await view(from, f.size); let e = end.byteLength - 22; while (e >= 0 && end.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return null;
        let n = end.getUint16(e + 10, true), size = end.getUint32(e + 12, true), off = end.getUint32(e + 16, true);
        if ((n === 0xffff || size === MAX || off === MAX) && e >= 20 && end.getUint32(e - 20, true) === 0x07064b50) { const at = u64(end, e - 12), z = await view(at, at + 56); if (z.byteLength < 56 || z.getUint32(0, true) !== 0x06064b50) return null; n = u64(z, 32); size = u64(z, 40); off = u64(z, 48); }
        if (size > 64e6 || off + size > f.size) return null;
        const d = await view(off, off + size), out = []; let p = 0;
        for (let i = 0; i < n && i < 20000 && p + 46 <= d.byteLength && d.getUint32(p, true) === 0x02014b50; i++) {
            const flags = d.getUint16(p + 8, true), how = d.getUint16(p + 10, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), fin = Math.min(d.byteLength, p + 46 + nl + xl), name = new TextDecoder().decode(new Uint8Array(d.buffer, d.byteOffset + p + 46, Math.min(nl, d.byteLength - p - 46)));
            let cs = d.getUint32(p + 20, true), us = d.getUint32(p + 24, true), at = d.getUint32(p + 42, true);
            if (cs === MAX || us === MAX || at === MAX) for (let x = p + 46 + nl; x + 4 <= fin; x += 4 + d.getUint16(x + 2, true)) { if (d.getUint16(x, true) !== 1) continue; let y = x + 4; const lis = v => { if (v !== MAX || y + 8 > fin) return v; y += 8; return u64(d, y - 8); }; us = lis(us); cs = lis(cs); at = lis(at); break; }
            p += 46 + nl + xl + cl; if (name.endsWith('/') || /(^|\/)(__MACOSX|\.)/.test(name) || us > 150e6 || us > cs * 400 + 1e6 || flags & 1) continue; // un dossier, un fichier caché, trop gros, gonflé, ou sous mot de passe
            out.push({name, size: us, blob: async () => { const h = await view(at, at + 30), a = at + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = f.slice(a, a + cs); if (how === 0) return b; if (how !== 8) throw new Error('compression'); return new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob(); }});
        }
        return out;
    }

    /** un dossier déposé : on le parcourt (les fichiers cachés sont laissés) */
    async function depose(dt) {
        const roots = [...(dt.items || [])].map(i => i.webkitGetAsEntry?.()).filter(Boolean); if (!roots.some(e => e.isDirectory)) return [...dt.files];
        const out = [], walk = async e => {
            if (e.name.startsWith('.') || out.length > 20000) return;
            if (e.isFile) { const f = await new Promise((ok, ko) => e.file(ok, ko)); f.chemin = e.fullPath.replace(/^\//, ''); out.push(f); return; }
            const r = e.createReader(); for (;;) { const l = await new Promise((ok, ko) => r.readEntries(ok, ko)); if (!l.length) break; for (const x of l) await walk(x); }
        };
        for (const e of roots) await walk(e); return out;
    }
    return {FIELDS, PHOTO_FIELDS, IMG, unzip, depose, fold, photoKey, splitPhotos, parNom, distinctes, headerRow, columns, sheets, lines, photosOf, link, leaves, data, positions, fit, groups, chapters, zonesTable, imageSize, near, checks, sample, justes, compare};
});
