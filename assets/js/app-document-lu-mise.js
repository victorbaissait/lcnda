/* LCNDA — 📄 « Un document » : la mise en page (moteur, sans écran ; il complète app-document-lu-core.js, qui le demande au moment de lire un PDF).
 *
 *   zones(p, I, o)   une page écrite en deux colonnes ou plus (un journal, un article, un index, des fiches côte à côte) → ses morceaux, dans
 *                    l'ordre où on les lit : une colonne jusqu'en bas, puis la suivante. null : elle se lit d'un bord à l'autre. Un tableau
 *                    n'est pas une page en colonnes : il reste un tableau.
 *   entrees(L, p)    dans une colonne, une liste où chaque ligne est un nom (un index, une liste d'hommes) → une ligne du tableau par nom.
 *   titres(…)        les titres du sommaire enregistré dans le PDF, retrouvés à leur place dans les pages.
 *
 * Rien n'est changé dans le texte : seul l'ordre de lecture change. À l'écran, la personne peut dire « une seule colonne » ou « deux colonnes », page par page. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make; else root.LCNDA_DOC_MISE = make; })(typeof globalThis !== 'undefined' ? globalThis : this, M => {
    'use strict';
    const {fold} = M, med = l => { const a = [...l].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }, BLANC = 7; // BLANC : le plus petit blanc entre deux colonnes, en points

    /** le même mot écrit deux fois au même endroit (un contour, un faux gras, une ombre) : une seule fois. Les morceaux gardent leur ordre. */
    function uniques(items) {
        const vu = new Map(); let n = 0; const out = items.filter(i => { if (!i.s.trim()) return true; const k = i.s + '|' + (i.r || 0), l = vu.get(k); if (!l) { vu.set(k, [i]); return true; } const t = Math.max(.6, i.h * .09); if ((z => { if (z) z.m = 1; return z; })(l.find(z => Math.abs(z.x - i.x) < t && Math.abs(z.y - i.y) < t && Math.abs(z.h - i.h) < 1))) { n++; return false; } l.push(i); return true; });
        return n ? out : items;
    }

    /* ═════════ 1. les colonnes ═════════ */
    /** des morceaux → des lignes : [{y, h, I : de gauche à droite}] */
    function rangs(I) {
        const R = []; for (const i of [...I].sort((a, b) => a.y - b.y || a.x - b.x)) { const r = R[R.length - 1]; if (r && Math.abs(i.y - r.y) < Math.max(i.h, r.h) * .4) { r.I.push(i); r.h = Math.max(r.h, i.h); } else R.push({y: i.y, h: i.h, I: [i]}); }
        for (const r of R) { r.I.sort((a, b) => a.x - b.x); r.x0 = r.I[0].x; r.x1 = r.I.reduce((m, i) => Math.max(m, i.x + i.w), 0); } return R;
    }
    /** les endroits où une colonne peut commencer : plusieurs lignes y commencent, après un blanc ; les plus suivis d'abord */
    function gouttieres(R, g, d) {
        const n = new Map(); for (const r of R) { let fin = null; for (const i of r.I) { if (i.x > g + 40 && i.x < d - 30 && (fin === null || i.x - fin >= BLANC)) { const k = Math.round(i.x); n.set(k, (n.get(k) || 0) + 1); } fin = Math.max(fin ?? -Infinity, i.x + i.w); } }
        const pres = x => (n.get(x - 1) || 0) + (n.get(x) || 0) + (n.get(x + 1) || 0), out = [];
        for (const [x] of [...n].sort((a, b) => pres(b[0]) - pres(a[0]) || a[0] - b[0])) { if (pres(x) < 3 || out.length > 7) break; if (!out.some(y => Math.abs(y - x) < 4)) out.push(x); } return out;
    }
    /** les lignes d'une page, de part et d'autre d'une gouttière : [{plein: true, R}] ce qui prend toute la largeur ; [{G, D}] ce qui est à gauche, ce qui est à droite */
    function coupe(R, c, H) {
        for (const r of R) { r.p = r.I.some(i => i.x < c - 4 && i.x + i.w > c - 3); r.dr = r.I.some(i => i.x >= c - 3); if (!r.p && r.dr && r.x0 < c - 4) { let a = -1e9, b = 1e9; for (const i of r.I) if (i.x >= c - 3) b = Math.min(b, i.x); else a = Math.max(a, i.x + i.w); r.p = b - a < 5; } } // deux mots voisins, sans blanc entre eux : la ligne traverse
        const libre = (k, haut, bas) => { for (const pas of [-1, 1]) for (let j = k + pas; R[j] && (pas < 0 ? R[k].y - R[j].y < haut : R[j].y - R[k].y < bas); j += pas) if (R[j].dr) return false; return !R[k].dr; }; // rien à droite, à cette hauteur
        const plein = R.map((r, k) => { if (r.p) return true; if (r.h < H * 1.24 || !libre(k, r.h * 1.7, r.h * 1.1)) return false; for (let j = k + 1; R[j] && R[j].y - r.y < H * 7; j++) if (R[j].p || R[j].dr) return true;
            const g = R.slice(0, k).findLast(q => q.I[0].x < c - 3), dd = R.slice(0, k).findLast(q => q.dr); return !!g && !!dd && !R.slice(k + 1).some(q => q.dr) && r.y - Math.max(g.y, dd.y) > Math.max(r.h * 1.9, H * 3) && Math.abs(g.y - dd.y) < H * 5; }); // un grand titre au-dessus des deux colonnes, ou sous elles, en bas de page
        // la fin d'un paragraphe large, plus courte que la première colonne ; la petite ligne posée juste au-dessus d'un texte large
        for (let k = 1; k < R.length; k++) { const r = R[k], a = R[k - 1]; if (!plein[k] && plein[k - 1] && Math.abs(r.h - a.h) < 1.2 && r.y - a.y < Math.max(r.h, a.h) * 1.85 && Math.abs(r.x0 - a.x0) < 6 && (a.p || plein[k - 2]) && !/[.:!?]\s*$/.test(a.I[a.I.length - 1].s) && libre(k, 0, r.h * .9)) plein[k] = true; }
        for (let k = R.length - 2; k >= 0; k--) { const r = R[k], s = R[k + 1], a = R[k - 1]; if (!plein[k] && plein[k + 1] && s.y - r.y < H * 4 && libre(k, r.h * .9, 0) && (!a || r.y - a.y > (s.y - r.y) * 1.15)) plein[k] = true; }
        const Z = []; R.forEach((r, k) => { let z = Z[Z.length - 1]; if (!z || z.plein !== plein[k]) Z.push(z = plein[k] ? {plein: true, R: []} : {plein: false, G: [], D: [], R: []}); z.R.push(r); if (!plein[k]) for (const i of r.I) (i.x >= c - 3 ? z.D : z.G).push(i); }); return Z;
    }
    /** les lignes qui commencent quelque chose : la première, celle qui suit un blanc, celle qui suit une ligne courte */
    function debuts(L, larg) { const p = med(L.slice(1).map((r, k) => r.y - L[k].y)); return L.filter((r, k) => !k || r.y - L[k - 1].y > p * 1.22 || L[k - 1].x1 - L[k - 1].x0 < larg * .72); }
    /** Deux colonnes, ou deux cases d'un tableau ? Un tableau est écrit case après case, ligne après ligne ; des colonnes sont écrites l'une après l'autre (ou fiche par fiche) : on compte ce qui commence, entre deux
     *  passages d'un côté à l'autre. Quand le fichier a été rangé ligne par ligne, seule la place des mots peut le dire : il faut alors un vrai texte, dont les paragraphes ne commencent pas aux mêmes hauteurs. */
    function colonnes(z, c, g, d, rang, connu) {
        if (!connu) { let a = 0, b = 0; for (const r of z.R) { if (r.dr) b++; if (r.I[0].x < c - 3) a++; } if (a < 4 || b < 4 || a + b < 13) return false; }
        const G = rangs(z.G), D = rangs(z.D), a = G.length, b = D.length; if (!a || !b || !connu && (a < 4 || b < 4 || a + b < 13)) return false;
        const cote = [...z.G.map(i => [rang.get(i), 0]), ...z.D.map(i => [rang.get(i), 1])].sort((x, y) => x[0] - y[0]); let t = 1; for (let k = 1; k < cote.length; k++) if (cote[k][1] !== cote[k - 1][1]) t++;
        const range = L => { const n = new Map(); for (const r of L) { const k = Math.round(r.x0); n.set(k, (n.get(k) || 0) + 1); } const s = [...n].sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]); return L.filter(r => s.some(x => Math.abs(x - r.x0) < 2.5)).length / L.length; }; // (une carte, un schéma : ses mots commencent n'importe où)
        const lettres = L => L.reduce((s, r) => s + r.I.reduce((m, i) => m + i.s.trim().length, 0), 0), dessin = L => L.length > 3 && (range(L) < .6 || L.slice(1).filter((r, k) => r.y - L[k].y < Math.max(r.h, L[k].h) * 1.9).length < (L.length - 1) * .6);
        if (dessin(G) || dessin(D) || !connu && Math.min(a, b) < 14 && lettres(G) + lettres(D) < (a + b) * 24) return false; const dg = debuts(G, c - g - 12), dd = debuts(D, d - c), S = (dg.length + dd.length) / t;
        if (connu) return a + b > (connu > 1 ? 1 : 9) && (t < 3 || S >= (connu > 1 ? 1.2 : 1.6)); if (S >= 3) return true; if (t < Math.min(a, b) * 1.4 || Math.min(a, b) < 8) return false;
        const large = (L, w) => L.filter(r => r.x1 - r.x0 > w * .82).length / L.length, va = (X, Y) => X.filter(r => Y.some(q => Math.abs(q.y - r.y) < 1.7)).length / X.length, wg = Math.max(...G.map(r => r.x1)) - g, wd = Math.max(...D.map(r => r.x1)) - c;
        return large(G, wg) > .55 && large(D, wd) > .55 && wg / wd > .6 && wg / wd < 1.7 && dg.length > 1 && dd.length > 1 && Math.max(va(dg, dd), va(dd, dg)) < .5 || alphabet(G, D);
    }
    /** un index : l'ordre alphabétique descend la première colonne, puis reprend en haut de la suivante */
    function alphabet(G, D) {
        const cle = L => { const x = Math.min(...L.map(r => r.x0)); return L.filter(r => r.x0 < x + 3).map(r => fold(r.I.map(i => i.s).join(' ')).slice(0, 3)).filter(t => /^[a-z]{2}/.test(t)); }, a = cle(G), b = cle(D); if (a.length < 12 || b.length < 12) return false;
        const suit = l => l.slice(1).filter((t, k) => t >= l[k]).length / (l.length - 1); return suit(a) > .85 && suit(b) > .85 && b[0] >= a[a.length - 1] && new Set([...a, ...b]).size > 6;
    }
    /** I : les morceaux de la page, sans l'en-tête ni le pied, dans l'ordre du fichier ; o.connus : des gouttières déjà sûres (sur cette page ou la voisine), o.ici : celles de cette page ; o.force : le nombre de colonnes que la personne demande (1, 2, 3, 4)
     *  → {Z: [{I, g, d, col: dans une colonne}] dans l'ordre de lecture, c: les gouttières trouvées, n: le nombre de colonnes} ou null */
    function zones(I, o = {}) {
        I = I.filter(i => i.s.trim()); if (o.force === 1 || I.length < (o.force ? 2 : o.connus?.length ? 6 : 20)) return null; const R = rangs(I), out = [], C = new Set(), sur = o.connus || []; let ordre = null, H = 0;
        const rang = {get: i => (ordre ??= new Map(I.map((i, k) => [i, k]))).get(i)};
        const bord = R.map(r => r.x1).sort((a, b) => a - b), g0 = Math.min(...R.map(r => r.x0)), d0 = bord[Math.floor((bord.length - 1) * .985)];
        const va = (R, g, d, prof, col) => { // les lignes R, entre g et d ; rend le nombre de colonnes côte à côte
            const tout = () => { out.push({I: R.flatMap(r => r.I), g, d, col}); return 1; }; if (prof > 7 || R.length < (o.force || col && sur.length ? 1 : 4) || d - g < 90) return tout();
            const cand = !prof && seuls || gouttieres(R, g, d), K = [...sur.filter(c => c > g + 30 && c < d - 30), ...cand.filter(c => !sur.some(s => Math.abs(s - c) < 4))]; let best = null;
            for (const c of K) { if (best && best.n * 1.05 >= R.length) break; const connu = !sur.some(s => Math.abs(s - c) < 4) ? 0 : o.force || col || o.ici?.some(s => Math.abs(s - c) < 4) ? 2 : 1, Z = coupe(R, c, H); let n = 0, m = 0; for (const z of Z) if (!z.plein) { m += z.R.length; z.bon = colonnes(z, c, g, d, rang, connu); if (z.bon) n += z.R.length; } if (n > (connu && !o.force ? m * .6 : 0) && (!best || n > best.n * 1.05)) best = {c, Z, n}; }
            if (!best) return tout(); C.add(best.c); let pl = [], nb = 1; const fin = () => { if (pl.length) { const l = pl; pl = []; nb = Math.max(nb, va(l, g, d, prof + 1, col)); } };
            for (const z of best.Z) { if (!z.bon) { pl.push(...z.R); continue; } fin(); nb = Math.max(nb, va(rangs(z.G), g, Math.max(...z.G.map(i => i.x + i.w), g + 60), prof + 1, 1) + va(rangs(z.D), best.c, d, prof + 1, 1)); } fin(); return nb;
        };
        const seuls = o.force || sur.length ? null : gouttieres(R, g0, d0); if (seuls && !seuls.length) return null; H = med(I.map(i => i.h));
        if (o.force > 1) { const w = (d0 - g0) / o.force, cand = gouttieres(R, g0, d0); for (let k = 1; k < o.force; k++) { const x = g0 + w * k; sur.push([...cand].sort((a, b) => Math.abs(a - x) - Math.abs(b - x)).find(c => Math.abs(c - x) < w * .3) ?? Math.round(x)); } }
        const n = va(R, g0, d0, 0, 0); return C.size ? {Z: out, n, c: [...C].sort((a, b) => a - b)} : null;
    }

    /* ═════════ 2. les listes écrites en colonnes ═════════ */
    const FIN = /\S\s+\d[\dA-Za-z°'*.,;\s–-]{0,60}$/, DEBUT = /^(?:[[(«“"'’]*(?:[\p{Lu}\d?…]|[—–-]\s?\p{Lu})|[[(])/u, mode = l => { const n = new Map(); let m = null; for (const x of l) { n.set(x, (n.get(x) || 0) + 1); if (m === null || n.get(x) > n.get(m)) m = x; } return m; };
    /** une colonne dont chaque ligne est une entrée (un index, une liste d'hommes) → [{t: 'h' | 'e', L: [ses lignes]}] : une entrée trop longue continue, un peu en retrait ; {t: 's'} la suite de la dernière entrée de la
     *  colonne d'avant. null : c'est un texte. g : le bord de la colonne ; avant : la liste que cette colonne continue ({H : sa taille d'écriture}). */
    function entrees(L, g, avant) {
        if (L.length < (avant ? 1 : 6)) return null; const H = avant?.H ?? mode(L.map(l => Math.round(l.h * 4) / 4)), meme = l => Math.abs(l.h - H) < .35, E = L.filter(l => meme(l) && Math.abs(l.x0 - g) < 3.5), S = L.filter(l => meme(l) && l.x0 >= g + 3.5 && l.x0 < g + 40);
        if (E.length + S.length < L.length * (avant ? .5 : .7) || !avant && E.length < 5 || L.reduce((s, l) => s + l.text.split(' ').length, 0) > Math.max(1, E.length) * 14 + 20) return null;
        // une liste a une règle : un signe ou un numéro qui sépare, l'ordre alphabétique, ou des lignes toutes courtes ; un texte n'en a pas
        const T = []; for (const l of L) if (S.includes(l)) { if (T.length) T[T.length - 1] += ' ' + l.text; } else if (E.includes(l)) T.push(l.text); const part = f => T.filter(f).length / Math.max(1, T.length), maj = part(t => DEBUT.test(t)), sep = Math.max(part(t => /\s[·|•](?:\s|$)|\t|\s{3}/.test(t)), part(t => FIN.test(t))), cle = T.map(t => fold(t).slice(0, 2)).filter(t => /^[a-z]/.test(t)), d = Math.max(...L.map(l => l.x1)) - g;
        if (avant ? T.length && (maj < .6 || T.length > 3 && sep < .5) : maj < .92 || sep < .6 && !(cle.length > 9 && cle.slice(1).filter((t, k) => t >= cle[k]).length > (cle.length - 1) * .85) && !(maj > .95 && T.length > 9 && L.filter(l => l.x1 - g < d * .75).length > L.length * .7)) return null;
        const out = []; for (const l of L) { const a = out[out.length - 1]; if (!meme(l) && (l.h > H || l.text.length < 40)) out.push({t: 'h', L: [l]}); else if (S.includes(l) && (!a || a.t !== 'h')) { if (a) a.L.push(l); else out.push({t: 's', L: [l]}); } else out.push({t: 'e', L: [l]}); }
        return Object.assign(out, {H});
    }
    /** un bout d'un texte placé : ses caractères de i à j, et la place de chacun sur la page */
    function bout(J, i, j) {
        while (i < j && /\s/.test(J.text[i])) i++; while (j > i && /[\s,;]/.test(J.text[j - 1])) j--;
        return {text: J.text.slice(i, j), segs: J.segs.filter(s => s.o < j && s.o + s.s.length > i).map(s => { const a = Math.max(0, i - s.o), b = Math.min(s.s.length, j - s.o), n = s.s.length || 1; return {...s, o: s.o + a - i, s: s.s.slice(a, b), x: s.x + s.w * a / n, w: s.w * (b - a) / n}; })};
    }
    /** deux textes placés, mis bout à bout (une entrée, une phrase coupée par la fin d'une colonne ou d'une page) */
    function colle(A, B) {
        let t = A.text, S = A.segs; if (/[\u2010\u00ad]$/.test(t)) { t = t.slice(0, -1); S = S.map((s, k) => (k === S.length - 1 ? {...s, s: s.s.slice(0, -1)} : s)); } else if (!/[a-zà-ÿ]-$/i.test(t)) t += ' ';
        return {text: t + B.text, segs: [...S, ...B.segs.map(s => ({...s, o: s.o + t.length}))]};
    }
    const NUM = /^\d{1,5}(?:\s?[-–]\s?\d{1,5})?(?:\s?[,;]\s?\d{1,5}(?:\s?[-–]\s?\d{1,5})?)*$/, NOM = /^[[(]?\p{Lu}[\p{L}?…'’()[\]-]*,?\s+(?:(?:de|du|des|von|van|v\.)\s+)?(?:\p{Lu}[\p{L}?….'’-]*|[?…—–-])/u;
    /** les entrées d'une même liste reçoivent les mêmes colonnes : ce qui les sépare (« · », un blanc, le numéro à la fin) est le même partout. Un titre de colonne n'est donné que si le contenu le montre : « Nom » pour des
     *  noms de personnes, « Photo » pour des numéros que le document range lui-même sous « Photo » ailleurs ; sinon il reste vide. */
    function listes(blocks) {
        const K = []; let k = null; for (const b of blocks) if (b.lst) { if (!k || b.page - k.p > 1 || Math.abs(b.h - k.h) > .35) K.push(k = {h: b.h, B: []}); k.p = b.page; k.B.push(b); } if (!K.length) return;
        const photos = new Set(); for (const b of blocks) if (b.t === 'tr' && !b.lst) b.head.forEach((h, c) => { if (/^(photos?|images?)$/.test(fold(h))) for (const m of (b.cells[c]?.text || '').matchAll(/\d{2,5}/g)) photos.add(m[0]); });
        for (const {B} of K) {
            const T = B.map(b => b.J.text), part = re => T.filter(t => re.test(t)).length / T.length, sep = part(/\s[·|•]\s|\s[·|•]$|\t/) > .55 ? /\s*(?:[·|•]|\t)\s*/g : null, fin = !sep && part(FIN) > .6;
            const coupe = B.map(b => { const t = b.J.text, P = []; if (sep) { let i = 0; for (const m of t.matchAll(sep)) { P.push([i, m.index]); i = m.index + m[0].length; } P.push([i, t.length]); } else { const m = fin ? /^(.*?\D)\s+(\d.*)$/.exec(t) : null; if (m) P.push([0, m[1].length], [t.length - m[2].length, t.length]); else P.push([0, t.length]); } return P.map(([i, j]) => bout(b.J, i, j)); });
            const nb = new Map(); for (const P of coupe) { const n = P.filter(c => c.text).length; nb.set(n, (nb.get(n) || 0) + 1); } const n = Math.max(1, ...[...nb].filter(z => z[1] > B.length * .12).map(z => z[0])); if (n < 2) { B.forEach(b => { b.t = 'li'; Object.assign(b, b.J); delete b.J; delete b.lst; }); continue; } // rien ne sépare : des lignes, pas un tableau
            const nums = Array.from({length: n}, (_, c) => { const V = coupe.filter(P => P.length === n).map(P => P[c].text).filter(Boolean); return V.length && V.filter(v => NUM.test(v)).length > V.length * .8; });
            const R = coupe.map(P => { P = P.filter((c, q) => c.text || q); while (P.length > n && !P[P.length - 1].text) P.pop(); if (P.length > n) { const q = P.slice(n - 1).filter(c => c.text); P = [...P.slice(0, n - 1), q.reduce((a, c) => colle(a, c))]; } if (P.length < n && P.length > 1 && nums[n - 1] && NUM.test(P[P.length - 1].text) && !nums[P.length - 1]) P = [...P.slice(0, -1), ...Array.from({length: n - P.length}, () => ({text: '', segs: []})), P[P.length - 1]]; while (P.length < n) P.push({text: '', segs: []}); return P; });
            const head = Array.from({length: n}, (_, c) => { const V = R.map(P => P[c].text).filter(Boolean); if (!c && V.filter(v => NOM.test(v)).length > V.length * .7) return 'Nom'; const m = nums[c] && photos.size ? V.map(v => /\d+/.exec(v)?.[0]) : []; return m.length && m.filter(v => photos.has(v)).length > m.length * .6 ? 'Photo' : ''; });
            B.forEach((b, i) => { b.head = head; b.cells = R[i]; b.text = R[i].map(c => c.text).join(' · '); delete b.J; });
        }
    }
    /* ── 5. les titres : le sommaire enregistré dans le PDF dit lesquels, et leur niveau ; chacun est retrouvé dans sa page ── */
    const MOT = '(nouv(?:eau|elle)|compl[ée]t[ée]|ajout[ée]|corrig[ée]|modifi[ée]|revu|mise? à jour|new|updated|added|revised)(?:e|s|x|es)?', ETIQ = new RegExp('\\s*(?:' + MOT + '(?:\\s+(?:en|dans|in))?(?:\\s+la)?\\s+(?:version|v)\\s?\\.?\\s?(\\d+(?:\\.\\d+)?)|\\bv\\s?(\\d+(?:\\.\\d+)?))\\s*$', 'i');
    /** « Les moulins complété V7 » → {nom: 'Les moulins', tags: [{m: 'complété', v: '7'}]} : la mention d'une version à la fin d'un titre n'est pas le titre (« V5 » seul ne compte que devant une autre mention) */
    function etiquettes(t, seule) {
        let nom = String(t || ''); const tags = []; for (let m; (m = ETIQ.exec(nom)) && (m[1] || tags.length) && (m.index || tags.length || seule); nom = nom.slice(0, m.index)) tags.unshift({m: !m[1] || /^(nouv|ajout|new|added)/i.test(m[1]) ? 'nouveau' : 'complété', v: m[2] || m[3]});
        return {nom: nom.trim(), tags};
    }
    const cle = t => fold(t).replace(/[^\p{L}\p{N}]/gu, ''), sansNo = t => t.replace(/^(?:(?:chapitre|partie|annexe|chapter|part)\s+)?(?:\d+(?:\.\d+)*|[A-Z]|[IVXLC]+)\s*(?:[.):–—-]\s*|\s(?=\S))/i, '');
    /** S : [{titre, niv, page, y}] (y compté du bas de la page, ou null). Le niveau 1 est gardé pour le titre du document. → vrai si le sommaire correspond au texte (6 titres sur 10 retrouvés) ; sinon rien n'est touché. */
    function titres(blocks, S, pages) {
        const H = new Map(pages.map(p => [p.n, p.h])), P = new Map(), pris = new Set(), K = new Map(), de = b => K.get(b) ?? K.set(b, cle(etiquettes(b.text).nom)).get(b), op = []; let dits = 0;
        for (const b of blocks) if (!b.lst && b.t !== 'som') (P.get(b.page) || P.set(b.page, []).get(b.page)).push(b);
        for (const s of S) {
            const nu = etiquettes(s.titre), k = cle(nu.nom), k2 = cle(sansNo(nu.nom)), L = P.get(s.page); if (!s.page || k.length < 3 && !/^\p{L}$/u.test(k) || /^\d+$/.test(k)) continue; dits++; if (!L) continue;
            const y = Number.isFinite(s.y) ? H.get(s.page) - s.y : null, loin = b => y === null ? 0 : Math.abs((b.y || 0) - (b.h || 0) - y), pres = L.filter(b => !pris.has(b)).sort((a, b) => loin(a) - loin(b)); let z = null;
            const juste = pres.find(b => de(b) === k && (k.length > 2 || loin(b) < 40)) || k2.length > 2 && pres.find(b => de(b) === k2) || null; if (juste) z = {b: juste};
            // écrit en tête d'un paragraphe : ce qui suit reste un paragraphe
            for (const b of z || k.length < 4 ? [] : pres) { if (b.t === 'tr' || !(de(b).startsWith(k) || k2.length > 3 && de(b).startsWith(k2)) || y !== null && loin(b) > 60) continue; const q = b.segs?.find(g => g.o > 0 && [k, k2].includes(cle(etiquettes(b.text.slice(0, g.o)).nom))); if (q) { z = {b, a: q.o}; break; } }
            // écrit en deux paragraphes
            if (!z && k.length > 5) for (const b of pres) { const d = de(b); if (d.length < 3 || b.t === 'tr' || !(k.startsWith(d) || k2.startsWith(d)) || y !== null && loin(b) > 60) continue; const i = L.indexOf(b), n = L[i + 1], e = n && !pris.has(n) && n.t !== 'tr' ? d + de(n) : ''; if (e && (e === k || e === k2)) { z = {b, n}; break; } }
            if (!z) continue; pris.add(z.b); if (z.n) pris.add(z.n);
            /* le sommaire a parfois collé deux lignes (« Chapitre 1Les moulins ») : les mêmes lettres, espacées comme sur la page */
            const la = [z.b.cells ? z.b.cells.map(c => c.text).filter(Boolean).join(' ') : z.a ? z.b.text.slice(0, z.a) : z.b.text, z.n?.text].filter(Boolean).map(t => etiquettes(t).nom).filter(t => cle(t)).join(' · '), esp = t => t.split(/\s+/).length; op.push({...z, s, nom: cle(la) === k && esp(la) > esp(nu.nom) ? la : nu.nom});
        }
        if (op.length < 2 || op.length < dits * .6) return false;
        const T = new Map(), apres = new Map(), ote = new Set(); for (const {b, a, n, s, nom} of op) {
            if (a) { apres.set(b, {...b, text: b.text.slice(a), segs: b.segs.filter(g => g.o >= a).map(g => ({...g, o: g.o - a})), h: b.segs.find(g => g.o >= a).h, y: b.segs.find(g => g.o >= a).y, f: ''}); b.segs = b.segs.filter(g => g.o < a); b.text = b.text.slice(0, a).trimEnd(); b.y1 = b.segs.at(-1).y; }
            if (n) { Object.assign(b, colle(b, n), {y1: n.y1}); ote.add(n); }
            if (b.t === 'tr') { Object.assign(b, b.cells.filter(c => c.text).reduce((x, c) => colle(x, c), {text: '', segs: []})); delete b.head; delete b.cells; }
            b.t = 'h'; b.lvl = s.niv + 2; b.nom = nom; b.dit = 1; (T.get(b.lvl) || T.set(b.lvl, []).get(b.lvl)).push(b.h);
        }
        // les titres que le sommaire ne cite pas prennent leur niveau à leur taille
        const N = [...T].sort((a, b) => a[0] - b[0]).map(([l, h]) => [l, med(h)]), bas = N.at(-1), petits = [...new Set(blocks.filter(b => b.t === 'h' && !b.dit && !N.some(([, h]) => h <= b.h * 1.07)).map(b => Math.round(b.h)))].sort((a, b) => b - a), d0 = op[0].b, i0 = blocks.indexOf(d0);
        blocks.forEach((b, i) => { if (b.t !== 'h' || b.dit) return; b.lvl = i < i0 && b.h > N[0][1] * 1.1 ? 1 : N.find(([, h]) => h <= b.h * 1.07)?.[0] || bas[0] + 1 + petits.indexOf(Math.round(b.h)); });
        if (apres.size || ote.size) { const L = blocks.splice(0); for (const b of L) { if (ote.has(b)) continue; blocks.push(b); if (apres.has(b)) blocks.push(apres.get(b)); } }
        return true;
    }
    /** chaque titre sans ses mentions de version (nom, tags) ; une mention écrite seule sur sa ligne va au titre d'à côté */
    function nommer(blocks) {
        let h = null; for (const b of blocks) {
            if (b.t === 'h') { const e = etiquettes(b.text); b.tags = e.tags; b.nom = b.nom || e.nom || b.text; h = b; }
            else if (h && b.t !== 'tr' && b.page === h.page && b.text.length < 60 && b.i !== 0) { const e = etiquettes(b.text, 1); if (e.tags.length && !e.nom) { h.tags = h.tags.concat(e.tags); b.t = 'som'; } else h = b.text.trim() ? null : h; } else h = null;
        }
        return blocks;
    }
    return {titres, nommer, etiquettes, uniques, rangs, gouttieres, zones, entrees, listes, colle, bout};
});
