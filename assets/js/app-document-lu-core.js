/* LCNDA — 📄 « Un document » : le moteur (sans écran, essayé par tests/test-document-lu.js ; l'écran : heritage-document-lu.js).
 * Il lit un document (PDF, Word, page web, texte) et propose SEULEMENT ce qui y est écrit : chaque valeur proposée est un morceau
 * du texte, avec sa page, sa ligne et sa place sur la page. Aucune IA, rien de deviné : ce que le document dit « hypothèse »
 * reste une hypothèse, ce qu'il dit « inconnu » devient une question. Une liste rendue par une IA passe par verify() :
 * une citation qui n'est pas dans le document est refusée. Rien ne part sur Internet. */
(function (root, make) {
    const M = make();
    if (typeof module === 'object' && module.exports) module.exports = M; else root.LCNDA_DOC_LU = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const plie = s => s.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    /** un texte replié (sans accents, sans majuscules, sans ponctuation) ; les textes courts sont retenus : les titres des colonnes reviennent à chaque ligne */
    const PLIS = new Map(), fold = s => { s = String(s ?? ''); if (s.length > 240) return plie(s); let r = PLIS.get(s); if (r === undefined) { if (PLIS.size > 20000) PLIS.clear(); PLIS.set(s, r = plie(s)); } return r; };
    const med = l => { const a = [...l].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };

    /* ═════════ 1. du PDF aux blocs ═════════ */
    /** pages = [{n, w, h, items: [{s, x, y (ligne de base, depuis le haut), w, h (corps), f, r}], souci}] → [{t, lvl, text, segs, page, cells, head}] ; soucis : [{p, k}] les pages
     *  qui n'ont pas pu être lues comme les autres : 'illisible', 'long' (le lecteur ne les a pas rendues), 'simple' (lue comme un texte simple), 'lettres' (son texte n'a pas de sens).
     *  o.colonnes : 'auto' (les pages écrites en colonnes sont reconnues), 'toujours' (les autres pages en ont deux aussi), 'jamais' ; o.pages : {n: 1 | 2 | 3 | 4} ce que la personne dit d'une page. → cols : Map(n → nombre de colonnes lues) */
    const fromPdf = (pages, o) => courir(lecture(pages, o)), fromPdfDoux = (pages, o, pause) => doucement(lecture(pages, o), pause);
    /** un travail fait d'un trait, ou par petits bouts : pause() rend la main toutes les 25 ms, l'écran ne se fige pas */
    const courir = g => { for (;;) { const r = g.next(); if (r.done) return r.value; } }, doucement = async (g, pause) => { let t = Date.now(); for (;;) { const r = g.next(); if (r.done) return r.value; if (Date.now() - t > 24) { await pause(); t = Date.now(); } } };
    function* lecture(pages, o = {}) {
        const Mi = mise(), cols = new Map(), soucis = new Map(pages.filter(p => p.souci).map(p => [p.n, p.souci])), mal = (p, k) => { if (!soucis.has(p.n)) soucis.set(p.n, k); };
        const nette = p => { const items = p.items.filter(i => i && typeof i.s === 'string' && Number.isFinite(i.x + i.y + i.w + i.h) && i.h > 0), q = {...p, items: Mi.uniques(items)}; if (sansAlphabet(items)) mal(p, 'lettres'); try { return notes(droit(q)); } catch (_) { return q; } }, Pp = []; for (const p of pages) { Pp.push(nette(p)); yield; } pages = Pp;
        const size = new Map(); for (const p of pages) for (const it of p.items) if (it.s.trim()) { const k = Math.round(it.h * 2) / 2; size.set(k, (size.get(k) || 0) + it.s.length); }
        const body = [...size].sort((a, b) => b[1] - a[1])[0]?.[0] || 11;
        // le texte courant peut être plus petit que le corps dominant (longues annexes en petit) : le corps est celui des lignes pleine largeur
        const wide = new Map(); for (const p of pages) for (const it of p.items) if (it.w > p.w * .55) { const k = Math.round(it.h * 2) / 2; wide.set(k, (wide.get(k) || 0) + 1); }
        const B = [...wide].sort((a, b) => b[1] - a[1])[0]?.[0] || body;
        const all = []; for (const p of pages) { try { if (p.items.length > MORCEAUX) throw new Error('trop de morceaux'); all.push({p, lines: linesOf(p)}); } catch (_) { mal(p, 'simple'); all.push({p, lines: [], simple: 1}); } yield; }
        // en-têtes et pieds de page : la même place, le même texte (au numéro près), sur plusieurs pages
        const seen = new Map(), cle = l => Math.round(l.y / 6) + '|' + fold(l.text).replace(/\d+/g, '').trim(); for (const {p, lines} of all) for (const l of lines) if (l.y > p.h * .93 || l.y < p.h * .055) { const k = cle(l); seen.set(k, (seen.get(k) || 0) + 1); }
        const hors = (l, p) => (l.y > p.h * .93 || l.y < p.h * .055) && (/^\s*\d{1,4}\s*$/.test(l.text) || (seen.get(cle(l)) || 0) > 2 || /\s\d{1,4}$/.test(l.text) && l.y > p.h * .93);
        // les pages écrites en colonnes : celles qui le montrent, puis leurs voisines, qui gardent souvent les mêmes
        const force = n => +o.pages?.[n] || 0, Z = [], cherche = ({p, lines, simple}) => { if (simple || force(p.n) === 1 || o.colonnes === 'jamais' && !force(p.n)) return null; if (!force(p.n)) { const g = lines.reduce((m, l) => Math.min(m, l.x0), p.w) + 40; let n = 0; for (const l of lines) if (l.segs.some(s => s.x0 > g) && ++n > 3) break; if (n < 4) return null; } try { const X = lines.filter(l => hors(l, p)), I = X.length ? p.items.filter(i => !X.some(l => Math.abs(i.y - l.y) < Math.max(i.h, l.h) * .42)) : p.items; return {I, z: Mi.zones(I, {force: force(p.n)})}; } catch (_) { return null; } }; for (const x of all) { Z.push(cherche(x)); yield; }
        if (o.colonnes === 'toujours') for (const [k, q] of Z.entries()) { if (q?.z || all[k].simple || force(all[k].p.n)) continue; const X = all[k].lines.filter(l => hors(l, all[k].p)), I = all[k].p.items.filter(i => !X.some(l => Math.abs(i.y - l.y) < Math.max(i.h, l.h) * .42)); try { Z[k] = {I, z: Mi.zones(I, {force: 2})}; } catch (_) { /* elle se lit d'un bord à l'autre */ } }
        const sures = Z.map(q => q?.z?.c || []); for (const [k, q] of Z.entries()) { yield; if (!q || force(all[k].p.n)) continue; const c = [...new Set([...(sures[k - 1] || []), ...sures[k], ...(sures[k + 1] || [])])]; if (c.length && !(c.length === sures[k].length && q.z.Z.every(x => x.col))) try { q.z = Mi.zones(q.I, {connus: c, ici: sures[k]}) || q.z; } catch (_) { /* elle se lit d'un bord à l'autre */ } }
        const blocks = []; let table = null, liste = null;
        for (const [nz, {p, lines, simple}] of all.entries()) {
            yield; const n0 = blocks.length, police = corps(lines, l => l.f); // une page qui résiste ne bloque rien : elle est lue comme un texte simple, et dite
            try {
                if (simple) throw new Error('simple');
                const lit = (p, L, B0 = B) => {
                    const g = p.g || 0, B = p.g === undefined ? B0 : Math.min(B0, corps(L, l => l.h)); if (p.g !== undefined && L.length > 6) p.F = corps(L, l => l.f); p.FT = police; // une colonne a sa propre taille de texte
                    const left = med(L.filter(l => l.x1 - l.x0 > (p.w - g) * .5).map(l => l.x0)) || L.reduce((m, l) => Math.min(m, l.x0), p.w);
                    p.D = L.reduce((m, l) => (l.segs.length < 2 ? Math.max(m, l.x1) : m), 0); let i = 0, dern = null; const contin = blocks[blocks.length - 1]?.t === 'tr' && !blocks[blocks.length - 1].lst ? table : null; table = null;
                    while (i < L.length) {
                        const T = tableAt(L, i, p, B, i === 0 ? contin : null, dern);
                        if (T) { table = dern = T; T.rows.forEach(r => blocks.push(r)); i = T.next; continue; }
                        table = null;
                        i = textAt(L, i, p, B, left, blocks);
                    }
                };
                const z = Z[nz]?.z; if (!z) lit(p, lines.filter(l => !hors(l, p)));
                else { // une colonne jusqu'en bas, puis la suivante ; les espaces du fichier restent avec le mot qu'ils suivent
                    const ou = new Map(); z.Z.forEach((q, k) => q.I.forEach(i => ou.set(i, k))); const I = z.Z.map(() => []); let k = -1; for (const i of p.items) { if (i.s.trim()) k = ou.has(i) ? ou.get(i) : -1; if (k >= 0) I[k].push(i); }
                    const Pq = z.Z.map((q, k) => (q.col ? {...p, items: I[k], g: q.g, w: q.d + 2} : {...p, items: I[k], suit: k + 1 < z.Z.length})), Lq = Pq.map(linesOf), suit = liste && p.n - liste.n < 2 ? liste : null, Eq = z.Z.map((q, k) => (q.col ? Mi.entrees(Lq[k], q.g, suit) : null)), une = Eq.find(Boolean);
                    for (const [k, q] of z.Z.entries()) {
                        const P = Pq[k], L = Lq[k], E = Eq[k] || (q.col && une ? Mi.entrees(L, q.g, une) : null); if (!E) { lit(P, L); continue; } liste = {H: E.H, n: p.n}; table = null;
                        for (const e of E) { const J = e.L.map(l => join(l.segs, P)).reduce((a, b) => Mi.colle(a, b)), d = blocks[blocks.length - 1]; if (!J.text.trim()) continue; if (e.t === 's' && d?.lst) d.J = Mi.colle(d.J, J); else blocks.push({t: e.t === 'h' ? 'h' : 'tr', page: p.n, ...(e.t === 'h' ? J : {lst: 1, head: [], cells: [], text: '', J}), x0: e.L[0].x0, h: e.L[0].h, f: e.L[0].f, y: e.L[0].y, y1: e.L[e.L.length - 1].y}); }
                    }
                    cols.set(p.n, z.n);
                }
            } catch (_) { blocks.length = n0; table = null; mal(p, 'simple'); try { blocks.push(...simples(p)); } catch (e) { blocks.length = n0; soucis.set(p.n, 'illisible'); } }
        }
        const AL = blocks.filter(b => b.al); if (AL.length > 2) { const m = med(AL.map(b => b.ind)); for (const b of blocks) if (b.t === 'q' && Math.abs(b.ind - m) < 1.6 && !/^[«"“]/.test(b.text)) b.t = 'p'; }
        Mi.listes(blocks); yield; try { aPart(pages, blocks); } catch (_) { /* ce qui est écrit de travers : tant pis */ }
        let dits = false; if (o.signets?.length > 1 && o.titres !== 'lettres') try { dits = Mi.titres(blocks, o.signets, pages); } catch (_) { /* les titres se reconnaissent à leur taille */ } Mi.nommer(blocks);
        return Object.assign(finish(blocks, B), {cols, titres: dits ? 'sommaire' : 'lettres', soucis: [...soucis].map(([p, k]) => ({p, k})).sort((a, b) => a.p - b.p), tours: new Map(pages.filter(p => p.tour).map(p => [p.n, p.tour]))});
    }
    /** ce qui revient le plus dans des lignes (leur taille, leur écriture), compté en lettres */
    const corps = (L, de) => { const n = new Map(); let m = null; for (const l of L) { const k = de(l); n.set(k, (n.get(k) || 0) + l.text.length); if (m === null || n.get(k) > n.get(m)) m = k; } return m; };
    const MORCEAUX = 60000; // au-delà, ce n'est plus une page de texte (un plan, une carte dessinée lettre à lettre)
    /** le fichier ne dit pas quelle lettre est dessinée : le texte copié est fait de signes sans alphabet, ou de suites de consonnes */
    function sansAlphabet(items) {
        let n = 0, bad = 0, lat = 0, voy = 0; for (const it of items) for (let i = 0; i < it.s.length; i++) {
            const k = it.s.charCodeAt(i); if (k < 128) { const l = k | 32; if (l > 96 && l < 123) { n++; lat++; if (l === 97 || l === 101 || l === 105 || l === 111 || l === 117 || l === 121) voy++; } else if (k > 32 && k < 127) n++; else if (k !== 32 && (k < 9 || k > 13)) { n++; bad++; } continue; } // les lettres sans accent : sans attendre
            const c = String.fromCodePoint(it.s.codePointAt(i)); if (c.length > 1) i++; if (/\s/.test(c)) continue; n++; if (/[\u0000-\u001f\u007f-\u009f\ue000-\uf8ff\ufffd]/.test(c)) bad++; else if (/\p{Script=Latin}/u.test(c)) { lat++; if (/[aeiouyàâäáãåæéèêëęíîïìóòôöõøœúùûüýÿąıůőű]/i.test(c)) voy++; }
        }
        return n > 60 && bad > n * .08 || lat > 240 && lat > n * .5 && voy < lat * .15;
    }
    /** une page dont le texte est écrit tourné (un grand tableau couché) : elle est remise droite, à l'écran aussi (tour : les degrés). Ce qui y est écrit dans un autre sens est mis à part (r, W, H : pour le surligner à sa place). */
    const tourne = (p, r, i) => (r === 1 ? {x: i.y, y: p.w - i.x} : r === 2 ? {x: p.w - i.x, y: p.h - i.y} : r === 3 ? {x: p.h - i.y, y: i.x} : {});
    function droit(p) {
        const n = new Map(); let tot = 0; for (const i of p.items) { const k = i.s.trim().length; if (k) { tot += k; const z = n.get(i.r || 0) || n.set(i.r || 0, {k: 0, l: new Set()}).get(i.r || 0); z.k += k; z.l.add(Math.round((i.r === 1 || i.r === 3 ? i.x : i.y) / 5)); } }
        if (!n.size || n.size === 1 && n.has(0)) return p; const [r0, z] = [...n].filter(q => q[0] > 0).sort((a, b) => b[1].k - a[1].k)[0] || [0, null]; let q = p;
        if (r0 && z.k > 80 && z.l.size > 2 && z.k > tot * .6) q = {...p, tour: [0, 270, 180, 90][r0], ...(r0 % 2 ? {w: p.h, h: p.w} : {}), items: p.items.map(i => ({...i, ...tourne(p, r0, i), r: i.r < 0 ? -1 : ((i.r || 0) - r0 + 4) % 4}))};
        const S = new Set(q.items.map(i => i.r || 0)); S.delete(0); if (!S.size) return q;
        return {...q, items: q.items.filter(i => !i.r), autres: [...S].map(r => ({...q, r: Math.max(0, r), W: q.w, H: q.h, ...(r === 1 || r === 3 ? {w: q.h, h: q.w} : {}), items: q.items.filter(i => i.r === r).map(i => ({...i, ...tourne(q, r, i)}))}))};
    }
    /** ce que quelqu'un a tapé par-dessus la page : à part, jamais mêlé à ses lignes ni à ses tableaux */
    const notes = p => { const A = []; for (const z of [p, ...(p.autres || [])]) { const N = z.items.filter(i => i.plus === 2); if (N.length) { z.items = z.items.filter(i => i.plus !== 2); A.push({...z, items: N, autres: undefined, note: 1}); } } return A.length ? {...p, autres: [...(p.autres || []), ...A]} : p; };
    /** ce qui est écrit dans un autre sens que la page (un titre dans la marge, un tampon), les notes ajoutées : à la fin de sa page, sauf ce qui se répète partout (« copie », « reproduction interdite ») */
    function aPart(pages, blocks) {
        const L = pages.filter(p => p.autres).flatMap(p => p.autres.flatMap(q => simples(q).map(b => (q.note ? {...b, note: 1} : {...b, t: 'cap'})))), n = new Map(), trop = Math.max(2, pages.length * .4); if (!L.length) return; for (const b of L) { n.set(fold(b.text), (n.get(fold(b.text)) || 0) + 1); }
        const par = new Map(); for (const b of L) if (n.get(fold(b.text)) < 3 || b.note && n.get(fold(b.text)) <= trop) (par.get(b.page) || par.set(b.page, []).get(b.page)).push(b); if (!par.size) return; const out = []; blocks.forEach((b, i) => { out.push(b); if (par.has(b.page) && blocks[i + 1]?.page !== b.page) { out.push(...par.get(b.page)); par.delete(b.page); } });
        for (const l of par.values()) { const k = out.findIndex(b => b.page > l[0].page); out.splice(k < 0 ? out.length : k, 0, ...l); } blocks.length = 0; for (const b of out) blocks.push(b);
    }
    /** une page lue comme un texte simple : ses lignes de haut en bas, regroupées en paragraphes. Rien n'est perdu, mais deux colonnes peuvent se mélanger. */
    function simples(p) {
        const I = p.items.filter(i => i.s.trim()).sort((a, b) => a.y - b.y || a.x - b.x), L = []; let l = null; for (const i of I) if (l && Math.abs(i.y - l.y) < Math.max(i.h, l.h) * .45) l.I.push(i); else L.push(l = {y: i.y, h: i.h, I: [i]});
        for (const l of L) { l.I.sort((a, b) => a.x - b.x); const s = {text: '', parts: [], y: l.y, h: l.h, x0: l.I[0].x, x1: l.I[0].x, f: l.I[0].f}; for (const i of l.I) { const sp = s.text && i.x - s.x1 > i.h * .17 && !/\s$/.test(s.text) && !/^\s/.test(i.s) ? ' ' : ''; s.parts.push({o: s.text.length + sp.length, s: i.s, x: i.x, w: i.w}); s.text += sp + i.s; s.x1 = Math.max(s.x1, i.x + i.w); } l.s = s; }
        const out = []; let G = []; const fin = () => { if (!G.length) return; const j = join(G, p); if (j.text.trim()) out.push({t: 'p', page: p.n, ...j, x0: G[0].x0, h: G[0].h, f: G[0].f, y: G[0].y, y1: G[G.length - 1].y, ind: 0, simple: 1}); G = []; };
        for (const {s} of L) { const a = G[G.length - 1]; if (a && (s.y - a.y > Math.max(s.h, a.h) * 1.75 || Math.abs(s.h - a.h) > 1.3 || G.length > 11 || /[.:!?]\s*$/.test(a.text))) fin(); G.push(s); } fin(); return out;
    }
    /** les lignes d'une page : des morceaux séparés par de grands blancs */
    function linesOf(p) {
        const segs = []; let cur = null;
        for (const it of p.items) {
            if (!it.s.trim()) { if (cur && it.w > it.h * 1.6) cur = null; else if (cur && Math.abs(it.y - cur.y) < it.h * .4 && it.s) { cur.gap = true; } continue; }
            const same = cur && Math.abs(it.y - cur.y) < Math.max(it.h, cur.h) * .45, g = same ? it.x - cur.x1 : 0;
            if (same && g > -it.h * 1.2 && g < Math.max(it.h, cur.h) * 1.15) {
                const sp = (cur.gap || g > it.h * .17) && !/\s$/.test(cur.text) && !/^\s/.test(it.s) ? ' ' : ''; cur.parts.push({o: cur.text.length + sp.length, s: it.s, x: it.x, w: it.w}); cur.text += sp + it.s; cur.x1 = Math.max(cur.x1, it.x + it.w); if (it.s.length > (cur.big || 0)) { cur.big = it.s.length; cur.f = it.f; } cur.h = Math.max(cur.h, it.h); cur.gap = false; if (it.m) cur.m = 1;
            } else { cur = {text: it.s, parts: [{o: 0, s: it.s, x: it.x, w: it.w}], x0: it.x, x1: it.x + it.w, y: it.y, h: it.h, f: it.f, big: it.s.length, ...(it.m ? {m: 1} : {})}; segs.push(cur); }
        }
        segs.sort((a, b) => a.y - b.y || a.x0 - b.x0);
        const out = []; for (const s of segs) { const l = out[out.length - 1]; if (l && Math.abs(s.y - l.y) < Math.max(s.h, l.h) * .42) { l.segs.push(s); l.segs.sort((a, b) => a.x0 - b.x0); l.x0 = Math.min(l.x0, s.x0); l.x1 = Math.max(l.x1, s.x1); l.h = Math.max(l.h, s.h); } else out.push({segs: [s], x0: s.x0, x1: s.x1, y: s.y, h: s.h}); }
        for (const l of out) l.f = l.segs[0].f; colonnesSerrees(out);
        for (const l of out) l.text = l.segs.map(s => s.text).join('   ');
        return out;
    }
    /** ce qui commence au même endroit sur plusieurs lignes, après un vrai blanc, est une colonne : on y coupe, même si les cases se touchent presque (« Familles Départ », « 12, 40 9 juin 1822 ») */
    /** couper un morceau d'une ligne en plusieurs, là où commencent les parties I */
    function trancher(l, s, I) {
        const bouts = [0, ...I, s.parts.length], n = [];
        for (let q = 0; q < bouts.length - 1; q++) { const P = s.parts.slice(bouts[q], bouts[q + 1]), o = P[0].o, f = P[P.length - 1]; n.push({...s, text: s.text.slice(o, s.parts[bouts[q + 1]]?.o).trimEnd(), parts: P.map(z => ({...z, o: z.o - o})), x0: P[0].x, x1: f.x + f.w}); }
        l.segs.splice(l.segs.indexOf(s), 1, ...n);
    }
    function colonnesSerrees(L) {
        const debuts = l => (l.debuts ??= l.segs.flatMap(s => s.parts.map((q, i) => ({x: q.x, s, i, blanc: i ? q.x - s.parts[i - 1].x - s.parts[i - 1].w : 99})).filter(d => d.blanc > Math.max(2.4, s.h * .38)))), coupes = [];
        for (let k = 0; k < L.length; k++) for (const d of debuts(L[k])) {
            if (!d.i || PUCE.test(d.s.text.slice(0, d.s.parts[d.i].o).trim())) continue; let oui = 1, non = 0;
            for (const pas of [-1, 1]) { let suite = 0; for (let j = k + pas, n = 0; n < 14 && L[j]; j += pas, n++) {
                if (Math.abs(L[j].y - L[j - pas].y) > L[k].h * 3.4 || Math.abs(L[j].h - L[k].h) > 1.3) break;
                if (debuts(L[j]).some(e => Math.abs(e.x - d.x) < 1.3)) { oui++; suite = 0; } else if (L[j].segs.some(s => s.x0 < d.x - 2 && s.parts.some(q => q.x < d.x - 2 && q.x + q.w > d.x + 2))) { non++; if (++suite > 1) break; }
            } }
            if (oui > 2 && non * 2 < oui) coupes.push([L[k], d.s, d.i]);
        }
        for (const l of L) delete l.debuts;
        for (const [l, s] of coupes) if (l.segs.includes(s)) trancher(l, s, coupes.filter(c => c[1] === s).map(c => c[2]).sort((a, b) => a - b));
    }
    const HEAD = /^(question|date|dates|annee|année|quand|evenement|événement|evenements|événements|source|sources|preuve|preuves|degre|degré|certitude|cote|cotes|intitule|intitulé|nom|noms|prenom|prénom|acte|document|graphie|forme|qui|lieu|action|demarche|démarche|priorite|priorité|age|âge|ce qu|ce que|affirmation|la version|c.est|resultat|résultat|temps|cout|coût|fait|reponse|réponse|photo|image|page|conclusion|nature|objet|type|metier|métier|domicile|personne|role|rôle|champ|valeur|info|information)/i;
    /** une case d'en-tête ne dit pas ça : un numéro, « P12 », une date avec son jour, un texte entre guillemets */
    const LIGNE = /^\s*(?:\d{1,3}[.)]?|\p{Lu}{1,3}\d{1,3}[a-z]?|[?—–-])\s*$|^\s*[«“"]|(?:^|\D)\d{1,2}(?:er)?\s+\p{L}{3,}\.?\s+1[4-9]\d\d(?!\d)|^\s*(?:vers\s+|avant\s+|après\s+)?1[4-9]\d\d\s*$/iu;
    const PUCE = /^(\d{1,3}[.)]|\p{L}[.)]|[•◦▪■☐☑✓–—-])$/u;
    /** la colonne d'un morceau : celle où il commence ; ou celle d'à côté, s'il est centré sous son titre, ou serré à droite comme lui (« 7 » sous « Lot ») */
    const colonne = (s, cols, hs) => { let k = 0; for (let j = 0; j < cols.length; j++) if (cols[j] <= s.x0 + 7) k = j; const h = hs?.[k + 1]; return h && h[1] - h[0] < 170 && s.x1 > h[0] && s.x0 < h[0] && (Math.abs(s.x0 + s.x1 - h[0] - h[1]) < 6 || Math.abs(s.x1 - h[1]) < 2.5) ? k + 1 : k; };
    /** des titres de colonnes écrits sur plusieurs lignes, dont la première n'en remplit que quelques-unes (« Nom du / moulin ») : {n: le nombre de lignes, cols, hs: où commence et finit chaque titre} ;
     *  ce qui suit doit être d'une autre écriture, ou plus loin : sinon ce sont des lignes comme les autres */
    function entete(L, i) {
        const l = L[i], net = l.segs.every(s => s.f === l.f), suit = k => L[k + 1] && (!net || L[k + 1].segs.every(s => s.f === l.f)) && L[k + 1].y - L[k].y < L[k].h * 1.62 && Math.abs(L[k + 1].h - l.h) < .6 && L[k + 1].f === l.f; let k = i, m = i; while (k < i + 4 && suit(k)) { k++; if (L[k].segs.length > L[m].segs.length) m = k; }
        if (m === i || k === i + 4 || !L[k + 1] || L[m].segs.length < 2 || L.slice(i, k + 1).some(z => PUCE.test(z.segs[0].text.trim()))) return null; const cols = L[m].segs.map(s => s.x0), hs = L[m].segs.map(s => [s.x0, s.x1]), pose = [];
        for (let j = i; j <= k; j++) { if (j === m) continue; const vu = new Set(); for (const s of L[j].segs) { const c = cols.findIndex((x, q) => Math.abs(x - s.x0) < 2.5 || Math.abs(hs[q][0] + hs[q][1] - s.x0 - s.x1) < 6 || Math.abs(hs[q][1] - s.x1) < 2.5); if (c < 0 || vu.has(c) || s.x1 > (cols[c + 1] ?? Infinity) - 2) return null; vu.add(c); pose.push([c, s]); } }
        for (const [c, s] of pose) { cols[c] = Math.min(cols[c], s.x0); hs[c] = [Math.min(hs[c][0], s.x0), Math.max(hs[c][1], s.x1)]; } return {n: k - i + 1, cols, hs};
    }
    /** prev : le tableau que la page d'avant n'a pas fini ; dern : le dernier de cette page (un tableau coupé par une ligne plus large que ses colonnes garde ses titres) */
    /** les cases d'un tableau sont alignées (à gauche, à droite ou au milieu) ; les noms d'une carte ou d'un dessin ne le sont pas */
    function alignees(lines, colOf, n) {
        const C = Array.from({length: n}, () => []); for (const x of lines) { const vu = new Set(); for (const s of x.segs) { const k = colOf(s); if (!vu.has(k)) { vu.add(k); C[k].push(s); } } }
        const part = (l, de, e) => { const v = l.map(de); return Math.max(...v.map(a => v.filter(b => Math.abs(a - b) < e).length)) / v.length; }, D = C.filter(l => l.length > 1); if (!D.length) return false;
        return D.filter(l => part(l, s => s.x0, 2) > .59 || part(l, s => s.x1, 2) > .59 || part(l, s => (s.x0 + s.x1) / 2, 3) > .59).length * 2 > D.length;
    }
    function tableAt(L, i, p, B, prev, dern = null, sur = false) {
        const l = L[i], enTitre = q => !!q && q.tf !== q.f && l.f === q.tf; let cols = null, start = i, by = null, hs = null, head = null, E = entete(L, i); if (E && prev && !enTitre(prev)) E = null;
        if (E && prev) { const t = E.cols.map(() => []); for (let j = i; j < i + E.n; j++) for (const s of L[j].segs) t[colonne(s, E.cols, E.hs)].push(s.text); if (t.length === prev.head.length && t.every((z, k) => fold(z.join(' ')) === fold(prev.head[k]))) return tableAt(L, i + E.n, p, B, prev, null, true); prev = null; } // le même en-tête, répété en haut de page
        if (E) { ({cols, hs} = E); head = l; }
        else if (l.segs.length >= 2 && !/^[•–-]$/.test(l.segs[0].text.trim())) { cols = l.segs.map(s => s.x0); hs = l.segs.map(s => [s.x0, s.x1]); head = l; }
        else if (prev && l.h < B * 1.16 && Math.abs(l.h - prev.h) < 1.4 && L[i + 1] && [l, L[i + 1], L[i + 2]].some(x => x && x.segs.length >= 2)) { cols = prev.cols; by = prev; }
        if (!cols) return null; if (sur) by = prev;
        // des points de conduite (table des matières) : ce n'est pas un tableau
        if (POINTS.test(l.text)) return null;
        if (!by && prev && !(enTitre(prev) && !l.segs.every((s, k) => fold(s.text) === fold(prev.head[k]))) && prev.cols.length === cols.length && !l.segs.every(s => HEAD.test(s.text.trim())) && cols.every((c, k) => Math.abs(c - prev.cols[k]) < 14)) by = prev;
        const suite = q => { const K = l.segs.map(s => colonne(s, q.cols, q.hs)); return new Set(K).size === K.length && l.segs.every((s, k) => s.x0 > q.cols[0] - 7 && s.x1 <= (q.cols[K[k] + 1] ?? p.w) + 5); };
        if (!by && !E && dern && l.segs.length >= 2 && l.f === dern.f && l.y - dern.y1 < B * 6 && (dern.tf !== dern.f || l.segs.some(s => LIGNE.test(s.text)) && !l.segs.some(s => HEAD.test(s.text.trim()))) && suite(dern)) by = dern;
        if (!by && !E && prev && prev.cols && l.segs.length >= 2 && l.f === prev.f && !l.segs.some(s => HEAD.test(s.text.trim())) && Math.abs(l.h - prev.h) < 1.4 && l.segs.length < prev.cols.length && suite(prev)) by = prev;
        if (by) { cols = by.cols; hs = by.hs; }
        const nx = c => { const k = cols.findIndex(z => z > c + 1); return k < 0 ? p.w : cols[k]; }, colOf = s => colonne(s, cols, hs), n0 = E ? E.n : 1; let net = !by && l.segs.every(s => s.f === l.f) && !!L[i + n0] && L[i + n0].segs.some(s => s.f !== l.f); // (net : l'en-tête a sa propre écriture)
        if (net) { // une colonne que l'en-tête ne montre pas (vide, ou collée à sa voisine) et que les lignes du tableau montrent toujours à la même place
            const N = []; let u = 0;
            for (let k = i + n0; k < L.length && k < i + 60; k++) {
                const x = L[k], S = x.segs, g = x.y - L[k - 1].y; if (g > Math.max(46, B * 4.2) || S[0].x0 < cols[0] - 7 || x.h > l.h * 1.22 || S.length < 2 && g > B * 2.3 || !S.every(s => s.x1 <= nx(cols[colOf(s)]) + 5)) break;
                if (S.length > 1) { if (S.every(s => s.f === l.f)) { if (!u) net = false; break; } u++; }
                let c0 = -1; for (const s of S) { const c = colOf(s); if (c === c0) { const z = N.find(z => Math.abs(z.x - s.x0) < 3); if (z) z.n++; else N.push({x: s.x0, n: 1}); } c0 = c; }
            }
            if (net) for (const z of N) {
                const D = L.slice(i, i + n0).flatMap(q => q.segs.map(s => [q, s, s.parts.findIndex((w, m) => m && Math.abs(w.x - z.x) < 2)])).filter(d => d[2] > 0); if (!D.length && (z.n < 3 || z.n * 4 < u)) continue;
                for (const [q, s, m] of D) trancher(q, s, [m]); let k = cols.findIndex(c => c > z.x); if (k < 0) k = cols.length; const h = hs[k - 1], fin = Math.max(z.x, ...D.map(d => d[1].x1));
                cols = [...cols.slice(0, k), z.x, ...cols.slice(k)]; hs = [...hs.slice(0, k - 1), [h[0], Math.min(h[1], z.x - 2)], [z.x, fin], ...hs.slice(k)];
            }
        }
        const rows = []; let j = i, last = null, pitch = [];
        const lines = [];
        for (; j < L.length; j++) {
            let x = L[j]; if (POINTS.test(x.text)) break; if (j > start || by) x = serrees(x, cols, colOf);
            const un = x.segs[0]; if (hs && un.x0 < cols[0] - 7 && un.x1 > hs[0][0] && (Math.abs(un.x1 - hs[0][1]) < 3 || Math.abs(un.x0 + un.x1 - hs[0][0] - hs[0][1]) < 6)) cols = [un.x0, ...cols.slice(1)]; // la première colonne, centrée ou serrée à droite sous son titre
            // une colonne de plus, qui commence plus loin que l'en-tête ne le disait (en-tête vide au début) : à gauche seulement
            if (x.segs.some(s => s.x0 < cols[0] - 7)) { if (lines.length <= (E ? E.n : 1) && x.segs.length >= 2 && x.segs[0].x1 < cols[0]) { cols = [x.segs[0].x0, ...cols]; hs = hs && [[x.segs[0].x0, x.segs[0].x1], ...hs]; } else break; }
            const ok = x.segs.every(s => s.x1 <= nx(cols[colOf(s)]) + 5); if (!ok) break;
            if (!net && new Set(x.segs.map(colOf)).size < x.segs.length) break;
            const gap = last ? x.y - last.y : 0; if (last && gap > Math.max(46, B * 4.2)) break;
            if (last && x.segs.length === 1 && gap > B * 2.3 && !lines.slice(-3).some(z => z.segs.length === 1)) break;
            if (last && x.h > last.h * 1.22 && x.segs.length === 1) break; // un titre
            if (last) pitch.push(gap); lines.push(x); last = x;
        }
        if (!lines.length || lines.length < 2 && !by) return null;
        if (p.g !== undefined && lines.filter(x => x.segs.length > 1).length * 2 < lines.length) return null; // dans une colonne : un titre et sa mention à droite, pas un tableau
        if (!by && !E && cols.length === 2 && lines.filter(x => x.segs.length > 1).every(x => PUCE.test(x.segs[0].text.trim()) && !/^[A-Z]\.$/.test(x.segs[0].text.trim())) && lines.every(x => x.segs.length > 1 || x.x0 > cols[0] + 6)) return null; // une liste numérotée
        const small = Math.min(...pitch), rowGap = pitch.some(g => g > small * 1.24) && pitch.some(g => g < small * 1.12), H = by && !head ? null : by ? null : lines[0];
        let row = null; const put = (r, x) => x.segs.forEach(s => (r[colOf(s)] ??= []).push(s));
        lines.forEach((x, k) => { const g = k ? x.y - lines[k - 1].y : 99, first = x.segs.some(s => colOf(s) === 0); if (!row || net && k === n0 || !(E && k < E.n) && (rowGap ? g > small * 1.24 || first && x.segs.length > 1 && g > small * 1.17 : first || x.segs.length === cols.length)) rows.push(row = []); put(row, x); });
        // les en-têtes : la première ligne du tableau (sauf suite de la page d'avant)
        let headTxt = by ? by.head : null, tete = null; if (!by) { tete = rows.shift(); headTxt = cols.map((_, k) => join(tete[k] || [], p).text.trim()); }
        else if (rows.length && by.head.length === cols.length) { let acc = cols.map(() => []); for (let n = 0; n < Math.min(4, rows.length); n++) { rows[n].forEach((c, k) => c && acc[k].push(...c)); if (cols.every((_, k) => fold(acc[k].map(s => s.text).join(' ')) === fold(by.head[k]))) { rows.splice(0, n + 1); break; } } }
        if (!by && rows.length < 1) return null;
        if (!by && !headTxt.some(h => HEAD.test(h)) && !alignees(lines, colOf, cols.length)) return null; // une carte, un dessin
        if (!by && !headTxt.some(h => HEAD.test(h)) && rows.length < 2) return null;
        const fiche = tete && cols.length < 4 && [headTxt[0], ...rows.map(r => (r[0] || []).map(s => s.text).join(' '))].filter(z => /[:：]\s*$/.test(z)).length > (rows.length + 1) * .6;
        if (tete && (fiche || !net && !headTxt.some(h => HEAD.test(h)) && headTxt.some(h => LIGNE.test(h)))) { rows.unshift(tete); headTxt = cols.map(() => ''); } // pas d'en-tête : la première ligne est une ligne comme les autres
        const vrai = by ? by.vrai : headTxt.some(Boolean) && lines.filter(x => x.segs.some(s => s.m)).length * 2 <= lines.length && (net || !!E || headTxt.some(h => HEAD.test(h))), out = rows.map(r => { const cells = cols.map((_, k) => join((r[k] || []), p)); return {t: 'tr', page: p.n, head: headTxt, ...(vrai ? {tt: 1} : {}), cells, text: cells.map(c => c.text).join(' · ')}; }).filter(r => r.text.replace(/[ ·]/g, ''));
        return {rows: out, next: j, cols, hs, head: headTxt, vrai, h: lines[0].h, y1: last.y, f: last.f, tf: by ? by.tf : tete && !headTxt.some(Boolean) ? last.f : l.f};
    }
    /** deux cases serrées, lues d'un seul tenant (« Pierre Durand » remplit sa colonne) : on recoupe là où une colonne commence, si le blanc y est plus large qu'entre deux mots */
    function serrees(l, cols, colOf) {
        const nx = s => cols[colOf(s) + 1] ?? Infinity; if (l.segs.every(s => s.x1 <= nx(s) + 5)) return l; const out = [];
        for (const s of l.segs) {
            const P = s.parts, vide = i => P[i].x - P[i - 1].x - P[i - 1].w, coupe = P.map((q, i) => i > 0 && vide(i) > s.h * .38 && cols.some(c => Math.abs(c - q.x) < 2)), mots = P.map((_, i) => (i && !coupe[i] ? vide(i) : 0)), large = Math.max(0, ...mots);
            if (s.x1 <= nx(s) + 5 || !coupe.some((c, i) => c && vide(i) > large * 1.3)) { out.push(s); continue; }
            let a = 0; for (let i = 1; i <= P.length; i++) if (i === P.length || coupe[i]) { const p = P.slice(a, i), o = p[0].o, f = p[p.length - 1]; out.push({...s, text: s.text.slice(o, i < P.length ? P[i].o : undefined).trimEnd(), parts: p.map(q => ({...q, o: q.o - o})), x0: p[0].x, x1: f.x + f.w}); a = i; }
        }
        return out.length > l.segs.length && out.every(s => s.x1 <= nx(s) + 5) && new Set(out.map(colOf)).size === out.length ? {...l, segs: out, text: out.map(s => s.text).join('   ')} : l;
    }
    /** des morceaux de ligne → un texte, et la place de chaque caractère */
    function join(segs, p) {
        let text = ''; const S = [], ici = p.r ? {page: p.n, r: p.r, W: p.W, H: p.H} : {page: p.n};
        for (const s of segs) {
            if (text) { if (/\u2010$/.test(text)) { text = text.slice(0, -1); const q = S[S.length - 1]; if (q) q.s = q.s.slice(0, -1); } else if (/[a-zà-ÿ]-$/i.test(text)) { /* « Saint-Martin » coupé : le trait reste */ } else text += ' '; }
            const o = text.length; for (const q of s.parts) S.push({o: o + q.o, s: q.s, x: q.x, w: q.w, y: s.y, h: s.h, ...ici}); text += s.text;
        }
        return {text: text.replace(/\s+$/, ''), segs: S};
    }
    /** le début d'une ligne numérotée comme ses voisines : « 1.2 Rose… », « a) Marie… », « 12 – Pierre… », « [3] … » */
    const NUM_RE = /^(?:\d+(?:\.\d+)+\.?|\d{1,4}\s?[–—-]|[a-z]\s?\)|[IVXLC]{1,6}\s?[.)–—-]|\[\d+\]|\(\d+\))\s+(?=[\p{Lu}«"“(])/u;
    function textAt(L, i, p, B, left, blocks) {
        const l = L[i], txt = l.text.trim();
        const push = (t, segs, x = {}) => { const j = join(segs, p); if (j.text.trim()) blocks.push({t, page: p.n, ...j, x0: segs[0].x0, h: segs[0].h, f: segs[0].f, y: segs[0].y, y1: segs[segs.length - 1].y, ...x}); };
        if (POINTS.test(txt)) { push('som', l.segs); return i + 1; }
        /* un petit titre, à peine plus grand que le texte : d'une autre police (du gras), court, sans point au bout, et le texte reprend dessous */
        const F = p.F ?? p.FT, big = l.h > B * 1.16 || F !== undefined && l.f !== F && l.h > B * 1.08 && (L[i + 1] ? L[i + 1].h < l.h - .4 : p.suit) && (p.F !== undefined || txt.length < 110 && /^[\p{Lu}\d«"“(]/u.test(txt) && !/[.,;:]$/.test(txt));
        if (big) { const segs = [...l.segs]; let j = i + 1; while (j < L.length && Math.abs(L[j].h - l.h) < .6 && L[j].y - L[j - 1].y < l.h * 1.6) segs.push(...L[j++].segs); push('h', segs); return j; }
        const bullet = /^([•◦▪■☐☑✓–—-]|\d{1,2}[.)])\s+/.exec(txt) || (/^[•◦▪■☐☑–-]$/.test(l.segs[0].text.trim()) ? ['•'] : null);
        const plein = (a, b) => { const s = b.segs[0], w = s.text.trimStart().split(/\s/)[0].length / Math.max(1, s.text.length) * (s.x1 - s.x0); return a.x1 + w + a.h * .2 > (p.D || p.w) - a.h * .9; }; // le premier mot de la ligne suivante n'y tenait pas
        const nx = L[i + 1], al = !bullet && !!nx && nx.segs.length < 2 && l.segs.length < 2 && l.x0 - nx.x0 > 5 && l.x0 - nx.x0 < l.h * 4.5 && nx.x0 < left + 3 && Math.abs(nx.h - l.h) < .8 && nx.y - l.y < l.h * 2 && plein(l, nx) && !NUM_RE.test(nx.text.trim());
        const segs = [...l.segs]; let j = i + 1; const x0 = al ? nx.x0 : l.x0, small = l.h < B * .9, num = !bullet && NUM_RE.exec(txt)?.[0].replace(/\d+/g, '0').replace(/\p{L}/gu, 'a').trim();
        while (j < L.length) {
            const n = L[j], g = n.y - L[j - 1].y, t = n.text.trim(); if (g > Math.max(n.h, l.h) * 1.72 || n.h > B * 1.16 || Math.abs(n.h - l.h) > 1.3) break;
            if (/^([•◦▪■☐☑✓–—]|\d{1,2}[.)])\s+/.test(t) && (bullet || n.x0 > x0 + 3 || /[.:;!?»…]$/.test(L[j - 1].text.trim()))) break;
            if (n.segs.length > 1 && !bullet) break; if (num && NUM_RE.exec(t)?.[0].replace(/\d+/g, '0').replace(/\p{L}/gu, 'a').trim() === num) break;
            if (j - i > 1 && g > (L[j - 1].y - L[j - 2].y) * 1.2 + .6 && !/[a-zà-ÿ,-]$/.test(L[j - 1].text.trim())) break; // un blanc un peu plus grand, après une phrase finie
            if (bullet ? n.x0 < x0 + 2 && !(n.x0 > x0 - 3 && plein(L[j - 1], n)) : Math.abs(n.x0 - x0) > 5) break;
            if (POINTS.test(t)) break;
            // la ligne d'avant finit loin du bord droit et finit une phrase : un nouveau paragraphe
            if (!bullet && n.f !== L[j - 1].f && L[j - 1].x1 < (p.g || 0) + (p.w - (p.g || 0)) * .62 && /[.:!?»]$/.test(L[j - 1].text.trim())) break;
            segs.push(...n.segs); j++;
        }
        push(bullet || num ? 'li' : small && segs.length < 4 ? 'cap' : !al && l.x0 > left + 4 ? 'q' : 'p', segs, bullet || num ? {} : {ind: l.x0 - left, ...(al ? {al: 1} : {})});
        return j;
    }
    /** les titres prennent leur niveau, chaque bloc sait sous quels titres il est */
    function finish(blocks, B) {
        const hs = [...new Set(blocks.filter(b => b.t === 'h').map(b => Math.round(b.h)))].sort((a, b) => b - a), path = [];
        blocks.forEach((b, i) => { b.i = i; if (b.t === 'h') { b.lvl = b.lvl || hs.indexOf(Math.round(b.h)) + 1; b.text = b.text.trim(); b.nom ||= b.text; while (path.length && path[path.length - 1].lvl >= b.lvl) path.pop(); path.push(b); } b.sect = path.filter(h => h !== b).map(h => h.i); });
        return {blocks, body: B};
    }

    /** les chapitres : les titres du plus haut niveau qui en a plusieurs, celui du document mis à part → [{i, fin (blocs), nom, page, lvl, tags}] */
    function chapitres(model) {
        const B = model.blocks, H = B.filter(b => b.t === 'h'), n = new Map(), tete = H[0]; for (const h of H) if (h !== tete || !model.titres || h.dit) n.set(h.lvl, (n.get(h.lvl) || 0) + 1);
        const L = [...n].sort((a, b) => a[0] - b[0]), lvl = (L.find(([, k]) => k > 2) || L.find(([, k]) => k > 1))?.[0]; if (!lvl) return [];
        const C = H.filter(h => h.lvl <= lvl && !(h === tete && h.lvl < lvl)); return C.map((h, k) => ({i: h.i, fin: C[k + 1]?.i ?? B.length, nom: h.nom || h.text, page: h.page, lvl: h.lvl, tags: h.tags || []})).filter(c => B.slice(c.i + 1, c.fin).some(b => b.t !== 'som'));
    }
    /** ce qu'un titre dit de la version : la mention du titre juste au-dessus, sinon celle d'une partie entièrement nouvelle (« complété » sur un chapitre ne dit pas quel passage) → {m: 'nouveau' | 'complété', v: '7'} ou null */
    function mention(model, b) {
        const S = [...(b.t === 'h' ? [b] : []), ...b.sect.map(i => model.blocks[i]).reverse()], v = l => l.reduce((a, z) => (!a || +z.v > +a.v ? z : a), null); if (!S.length) return null;
        if (S[0].tags?.length) return v(S[0].tags); for (const h of S.slice(1)) { const z = v((h.tags || []).filter(t => t.m === 'nouveau')); if (z) return z; } return null;
    }
    /** toutes les lignes d'une longue liste proposée d'un bloc (x.L), même coupée par des titres */
    const lignes = (model, x) => (x.L ? model.blocks.slice(x.L.de, x.L.a + 1).filter(b => b.t === 'tr' && !b.lst === !x.L.lst && b.cells.length === x.L.c && b.head.map(fold).join('|') === x.L.k) : []);
    const SOURCES = /^(?:(?:\d+|[a-z]) )?(?:(?:les|mes|nos) )?(?:sources?|bibliographie|livres|references|ouvrages cites)\b/;
    /** « Cherche donc un acte de 1843 », « Pour l'acte de 1851, regarde… » : une chose à faire, pas un fait */
    const CONSIGNE = /^(?:(?:pour|dans|avec|au|aux|a|en|sur|apres|avant|ensuite|puis|d abord|si)\b(?: [^ ]+){0,16} )?(?:cherche|regarde|note|garde|demande|lis|relis|ouvre|compare|verifie|ecris|commence|continue|releve|retrouve|essaie|prends|recopie|photographie|envoie|clique)(?:z|s)?(?: (?:le|la|les|l|y|en|toi|vous|moi|lui))? (?:donc|d abord|aussi|si|ce|ces|cet|cette|le|la|les|l|un|une|des|du|de|chaque|tous|toutes|bien|comment|dans|par|encore|seulement|parmi|au|aux|avec|surtout)\b/;
    const LETTRE = /^(?:.{0,2}|(?:initiale|lettre)\b.*|\p{L}\s*(?:à|-|–|—)\s*\p{L})$/iu;
    /** les titres entre la liste et une de ses lignes, sans les lettres de l'alphabet (« Hommes du moulin › Les apprentis ») */
    const sousTitre = (model, x, b) => b.sect.filter(i => i > (x.L?.sous ?? -1)).map(i => model.blocks[i].nom || model.blocks[i].text).filter(t => !LETTRE.test(t)).join(' › ');

    /* ═════════ 1 bis. d'une page web, d'un Word lu en HTML, d'un texte ═════════ */
    /** nodes = [{t: 'h'|'p'|'li'|'q'|'cap'|'table', lvl, text, rows: [[…]]}] → le même modèle, sans page : la place est le numéro du paragraphe */
    function fromNodes(nodes) {
        const out = []; let n = 0;
        const cell = t => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return {text: s, segs: []}; };
        for (const x of nodes) {
            if (x.t === 'table') { const R = x.rows.filter(r => r.some(c => String(c || '').trim())); if (R.length < 2) { R.forEach(r => out.push({t: 'p', page: x.page || 0, n: ++n, ...cell(r.join(' · '))})); continue; } const head = R[0].map(c => cell(c).text); for (const r of R.slice(1)) { const cells = head.map((_, k) => cell(r[k])); out.push({t: 'tr', page: x.page || 0, n: ++n, head, tt: 1, cells, text: cells.map(c => c.text).join(' · '), node: x.node}); } continue; }
            const c = cell(x.text); if (c.text) out.push({t: x.t, lvl: x.lvl, page: x.page || 0, n: ++n, ...c, node: x.node});
        }
        return finish(mise().nommer(out), 11); // « La boutique nouveau V2 » : la mention n'est pas le titre, dans une page web ou un texte comme dans un PDF
    }
    /** un texte simple ou du Markdown → des nœuds */
    function nodesOfText(txt) {
        const N = [], L = String(txt || '').replace(/\r\n?/g, '\n').split('\n'); let p = [];
        const end = () => { if (p.length) { N.push({t: 'p', text: p.join(' ')}); p = []; } };
        for (let i = 0; i < L.length; i++) {
            const l = L[i], m = /^(#{1,6})\s+(.*)$/.exec(l);
            if (m) { end(); N.push({t: 'h', lvl: m[1].length, text: m[2].replace(/[*_`]/g, '')}); continue; }
            if (/^\s*\|.*\|\s*$/.test(l)) { end(); const rows = []; while (i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) { const c = L[i].trim().replace(/^\||\|$/g, '').split('|').map(x => x.replace(/\*\*|`/g, '').trim()); if (!c.every(x => /^:?-{2,}:?$/.test(x))) rows.push(c); i++; } i--; N.push({t: 'table', rows}); continue; }
            if (/^\s*([-*•–]|\d{1,2}[.)])\s+/.test(l)) { end(); let t = l.replace(/^\s*([-*•–])\s+/, ''); while (L[i + 1] && /^\s{2,}\S/.test(L[i + 1]) && !/^\s*([-*•–]|\d{1,2}[.)])\s+/.test(L[i + 1])) t += ' ' + L[++i].trim(); N.push({t: 'li', text: t.replace(/\*\*|`/g, '')}); continue; }
            if (/^\s*>/.test(l)) { end(); let t = l.replace(/^\s*>\s?/, ''); while (/^\s*>/.test(L[i + 1] || '')) t += ' ' + L[++i].replace(/^\s*>\s?/, ''); N.push({t: 'q', text: t}); continue; }
            if (!l.trim()) { end(); continue; }
            if (i + 1 < L.length && /^(=|-){4,}\s*$/.test(L[i + 1])) { end(); N.push({t: 'h', lvl: L[i + 1][0] === '=' ? 1 : 2, text: l.trim()}); i++; continue; }
            p.push(l.trim().replace(/\*\*|`/g, ''));
        }
        end(); return N;
    }

    /** le document du traitement de texte de l'app (Word, LibreOffice, RTF, Markdown) → des nœuds */
    function nodesOfDoc(doc) {
        const N = [], txt = b => (b.runs || []).map(r => r.x || '').join(''), inn = c => (c.blocks || []).map(b => b.t === 'table' ? b.rows.flat().map(inn).join(' ') : txt(b)).join(' ');
        for (const s of doc.sections || []) for (const b of s.blocks || []) {
            if (b.t === 'table') { N.push({t: 'table', rows: b.rows.map(r => r.map(inn))}); continue; } if (b.t !== 'p') continue; const h = /^h([1-6])$/.exec(b.st || ''), x = txt(b);
            N.push(h || b.st === 'title' ? {t: 'h', lvl: h ? +h[1] : 1, text: x} : {t: b.list ? 'li' : b.st === 'quote' ? 'q' : b.st === 'caption' ? 'cap' : 'p', text: x});
        }
        return N;
    }

    /* ═════════ 2. les dates, les noms, les renvois ═════════ */
    const MOIS = {jan: 1, janv: 1, janvier: 1, fev: 2, fevr: 2, fevrier: 2, mars: 3, avr: 4, avril: 4, mai: 5, juin: 6, juil: 7, juillet: 7, aout: 8, sept: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, dec: 12, decembre: 12};
    const M_RE = 'janv(?:ier|\\.)?|jan\\.|f[ée]v(?:rier|r\\.?|\\.)|mars|avr(?:il|\\.)?|mai|juin|juil(?:let|l\\.?|\\.)?|ao[ûu]t|sept(?:embre|\\.)?|oct(?:obre|\\.)?|nov(?:embre|\\.)?|d[ée]c(?:embre|\\.)?';
    const D_RE = new RegExp(`(?:(vers|environ|env\\.|avant|après|apres|depuis|jusqu[’']en|fin|début|debut|été|printemps|automne|hiver)\\s+(?:l[’'](?:automne|été|hiver)\\s+|le printemps\\s+|le\\s+|l[’']an\\s+|de\\s+)?)?(?:\\b(\\d{1,2})\\s?(?:er|ᵉʳ|e)?\\s*(?:(?:-|–|et|au)\\s*(\\d{1,2})\\s+)?)?(?:\\b(${M_RE})\\s+)?\\b(1[4-9]\\d\\d|20[0-4]\\d)\\b(?!\\s*(?:hommes|noms|soldats|lignes|photos|pages|francs|habitants))`, 'gi');
    const pad = n => String(n).padStart(2, '0');
    /** « 08/02/1919 », « 8.2.1919 », « 1919-02-08 » (jour et mois possibles, sinon seule l'année est lue), et « 12 frimaire an XII » : gardées comme elles sont écrites */
    const AVANT = "(?:(vers|environ|avant|après|apres|depuis)\\s+(?:le\\s+)?)?", RMOIS = ['vend', 'brum', 'frim', 'niv', 'pluv', 'vent', 'germ', 'flor', 'prai', 'mess', 'ther', 'fruc'];
    const N_RE = new RegExp(`${AVANT}(?<![\\d/.,-])(?:(\\d{1,2})([/.-])(\\d{1,2})\\3(1[4-9]\\d\\d|20[0-4]\\d)|(1[4-9]\\d\\d|20[0-4]\\d)-(\\d\\d)-(\\d\\d))(?![\\d/-])`, 'gi');
    const R_RE = new RegExp(`${AVANT}(?<![\\d\\p{L}])(\\d{1,2})\\s?(?:er|ᵉʳ|e)?\\s+(vend[ée]miaire|brumaire|frimaire|niv[ôo]se|pluvi[ôo]se|vent[ôo]se|germinal|flor[ée]al|prairial|messidor|thermidor|fructidor)\\s*,?\\s*(?:de\\s+l[’'])?an\\s+(X?(?:IX|IV|V?I{1,3}|V)|X|\\d{1,2})(?![\\p{L}\\d])`, 'giu');
    const ROM = {I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14}, AN1 = [22, 22, 22, 23, 22, 22, 22, 23, 23, 23, 23, 24, 23, 23]; // le 1er vendémiaire des ans I à XIV : 22, 23 ou 24 septembre
    function autres(t) {
        const out = [], jours = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(), put = (m, y, mo, d) => out.push({i: m.index, j: m.index + m[0].length, raw: m[0], y, m: mo, d, d2: 0, pre: m[1] ? fold(m[1]) : '', iso: `${y}-${pad(mo)}-${pad(d)}`}); let m;
        N_RE.lastIndex = R_RE.lastIndex = 0;
        while ((m = N_RE.exec(t))) { const [y, mo, d] = m[5] ? [+m[5], +m[4], +m[2]] : [+m[6], +m[7], +m[8]]; if (mo >= 1 && mo <= 12 && d >= 1 && d <= jours(y, mo)) put(m, y, mo, d); }
        while ((m = R_RE.exec(t))) { const an = ROM[m[4].toUpperCase()] || +m[4], mo = RMOIS.findIndex(z => fold(m[3]).startsWith(z)), d = +m[2]; if (!(an >= 1 && an <= 14) || d < 1 || d > 30 || mo < 0) continue; const g = new Date(Date.UTC(1791 + an, 8, AN1[an - 1] + mo * 30 + d - 1)); put(m, g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate()); }
        return out;
    }
    /** les dates écrites en toutes lettres : [{i, j, raw, y, m, d, d2, pre, txt}] ; txt = la forme de l'app */
    function dates(t) {
        t = String(t); const out = autres(t), pris = (i, j) => out.some(o => i < o.j && j > o.i); let m; D_RE.lastIndex = 0;
        while ((m = D_RE.exec(t))) {
            if (out.length && pris(m.index + m[0].length - 4, m.index + m[0].length)) continue; // l'année d'une date déjà lue
            let [raw, pre, d, d2, mo, y] = m; let i = m.index; if (d && !mo) { const k = raw.search(/\b(1[4-9]\d\d|20[0-4]\d)\b/); if (/^\d/.test(raw)) { i += k; raw = raw.slice(k); } d = d2 = undefined; }
            const M = mo ? MOIS[fold(mo).replace(/ /g, '')] || MOIS[fold(mo).slice(0, 4)] || MOIS[fold(mo).slice(0, 3)] : 0; if (d && +d > 31) d = undefined;
            const lead = raw.length - raw.trimStart().length; out.push({i: i + lead, j: i + raw.trimEnd().length, raw: raw.trim(), y: +y, m: M || 0, d: d && M ? +d : 0, d2: d2 && M ? +d2 : 0, pre: pre ? fold(pre) : '', iso: `${y}${M ? '-' + pad(M) : ''}${d && M ? '-' + pad(d) : ''}`});
        }
        out.sort((a, b) => a.i - b.i);
        // « 12 frimaire an XII (4 décembre 1803) » : une seule date, écrite deux fois
        for (let k = out.length - 1; k > 0; k--) if (out[k].iso === out[k - 1].iso && /^[\s,]*(?:\(|=|soit|ou|c[’']est[- ]à[- ]dire)\s*(?:le\s+|soit\s+(?:le\s+)?)?$/i.test(t.slice(out[k - 1].j, out[k].i))) out.splice(k, 1);
        return plages(t, out);
    }
    /** « entre 1809 et 1811 », « de la fin de 1847 au printemps de 1848 », « 1847-1848 » : une seule date, gardée entière comme elle est écrite */
    function plages(t, L) {
        for (let k = 0; k + 1 < L.length; k++) {
            const a = L[k], b = L[k + 1], mid = t.slice(a.j, b.i), av = t.slice(Math.max(0, a.i - 24), a.i); if (b.y < a.y) continue; let from = -1;
            if (/^\s?[-–]\s?$/.test(mid) && b.y - a.y < 60) from = a.i;
            else { const E = /^\s+et\s+(?:le |la |l[’'])?$/i.test(mid) && /(?<!\p{L})entre\s+(?:le |la |l[’']|les années )?$/iu.exec(av), R = !E && /^\s+(?:à|au|aux|jusqu[’'](?:en|à|au))\s+(?:la |l[’'])?$/i.test(mid) && /(?<!\p{L})(?:depuis|des années|dès|du|de)\s+(?:la |le |l[’'])?$/iu.exec(av), z = E || R; if (z) from = a.i - av.length + z.index; }
            if (from < 0) continue; L.splice(k, 2, {i: from, j: b.j, raw: t.slice(from, b.j), y: a.y, m: a.m && b.m ? a.m : 0, d: 0, d2: 0, pre: a.pre, y2: b.y, iso: a.iso + '/' + b.iso});
        }
        // « entre le 4 mars et le 9 mai 1767 » : l'année n'est écrite qu'une fois
        for (const b of L) { if (!b.d || b.y2) continue; const z = new RegExp(`(?<!\\p{L})(?:entre|du)\\s+(?:le\\s+)?\\d{1,2}(?:er|ᵉʳ)?\\s+(?:${M_RE})\\s+(?:et|au)\\s+(?:le\\s+)?$`, 'iu').exec(t.slice(0, b.i)); if (z) Object.assign(b, {i: z.index, raw: t.slice(z.index, b.j), d: 0, d2: 0, y2: b.y, iso: b.iso + '/1'}); }
        return L;
    }
    /** points de conduite d'un sommaire (« Le dépôt . .. .. .. 72 ») : ni un tableau, ni une phrase */
    const POINTS = /(?:\.\s{0,4}){6,}|(?:…\s?){3,}/;
    const PRENOMS = new Set('abel achille adam adele adelaide adolphe adrien agathe agnes albert alexandre alexis alfred alice alphonse amelie ambroise anastasie andre angele angelique anne annette antoine antoinette apolline armand arthur auguste augustin augustine aurelie barbe barthelemy baptiste basile bastien baptistine benoit bernard berthe bertrand blaise brigitte camille caroline casimir catherine cecile celestin celestine cesar charles charlotte christian christine christophe claire claude claudine clement clementine constance constant cyprien damien daniel david denis denise desire didier dominique edmond edouard eleonore elie elisabeth elise eloi emile emilie emma emmanuel ernest etienne eugene eugenie eulalie euphrasie eustache felicite felix ferdinand fernand firmin flavie florent florentin florentine francois francoise frederic gabriel gabrielle genevieve georges gerard germain germaine gertrude gervais gilbert gilles guillaume gustave guy helene henri henriette hilaire hippolyte honore honorine hubert hugues ignace irene isaac isabelle isidore jacob jacqueline jacques jan jean jeanne jerome joachim johann joseph josephe josephine jozef jules julie julien julienne juliette justin justine laurent laure lazare leon leonard leonie leopold louis louise luc lucie lucien madeleine magdeleine marc marcel marcelin margot marguerite marianne marie marthe martin martine mathieu mathilde mathurin mathurine maurice maximilien medard melanie michel mireille modeste nathalie nicolas nicole noel octave odile olivier pascal paul paule pauline perrine philibert philippe philomene pierre pierrette prosper raymond regine rene renee robert roch rodolphe romain rosalie rose sabine sebastien silvain simon simone sophie stanislas suzanne sylvain sylvie theodore therese thomas toussaint urbain ursule valentin valentine valerie veronique victoire victor vincent vital vivien xavier yves zoe franz friedrich georg heinrich josef karl wenzel adalbert albertine alix alphonsine anselme archange aristide arsene athanase athenais aubin aurore balthazar benjamin benigne bonaventure bruno calixte catin colette corentin crepin delphine denyse edme edmee emerence ernestine esther fabien faustine fiacre fidele flore fortune gaston gregoire hortense jacob jacquette jeannette joanny josse jude juste landry leger leocadie leontine liboire lievin lise loup lubin madelon magloire marcelle marin marion martial matthieu melchior nazaire nestor octavie onesime oscar pantaleon parfait perpetue petronille placide quentin radegonde raphael remi remy reine sidonie sixte solange stephane suzon symphorien tiburce ulysse valery venant vivant wilhelm'.split(' '));
    /** les noms de personnes : [{i, j, raw, prenom, nom}] ; un prénom connu suivi d'un nom à majuscule (ou un nom seul au même prénom) */
    /* le même prénom dans d'autres langues : un groupe par ligne. Ils servent à reconnaître un nom, et à voir que deux écritures se ressemblent (jamais à dire que c'est la même personne) */
    const PAREILS = ('jean johann johannes jan hans hannes janos giovanni gianni juan joao john ivan yann johan ioan|joseph josef jozef jozsef giuseppe jose josep josip|francois franz frantz frantisek francesco francisco franciszek francis ferenc|jacques jacob jakob jakub giacomo jaime jacopo james jaume|pierre peter petr piotr pietro pedro pieter petrus|paul pavel pawel paolo pablo paulus|antoine anton antonin antonius antoni antonio anthony|etienne stephane stephan stefan stefano esteban stephen istvan szczepan stepan estevao|guillaume wilhelm willem vilem william guglielmo guillermo guilherme vilmos|georges georg george jorg jiri jerzy giorgio jorge gyorgy|henri henry heinrich hendrik jindrich henryk enrico enrique henrique henrik|charles karl carl karel karol carlo carlos karoly|louis ludwig ludvik ludwik luigi luis lajos lodewijk alois aloys aloysius|michel michael michal miguel michele mihaly mikael michiel|andre andreas andrea andres andrzej andrew ondrej andras andries|laurent lorenz lorenzo laurenz lawrence vavrinec wawrzyniec lourenco laurentius|mathieu matthieu mathias matthias matteo mateo mateusz maciej matej matyas matthew mateus|nicolas nikolaus nicolaus niklaus klaus mikulas mikolaj niccolo nicola nicolo miklos nicholas|philippe philipp filip filippo felipe philip filipe|thomas tomas tomasz tommaso tamas|simon simeon szymon simone simao|martin marcin martino martinho marton maarten|vincent vinzenz vincenzo vicente wincenty|venceslas wenzel wenceslas vaclav waclaw|gaspard kaspar caspar gaspar gaspare kacper|balthazar balthasar baltasar baldassare|adalbert wojciech vojtech adelbert|albert alberto albrecht|ignace ignaz ignac ignacy ignazio ignacio|gregoire gregor gregorio grzegorz gregory|christophe christoph christopher cristoforo cristobal krzysztof|christian kristian cristiano krystian|frederic friedrich fritz federico frederick fryderyk frederik frederico|luc lukas lucas luca lukasz luke|marc markus marcus marco marek marcos mark|barthelemy bartholomaus bartolomeo bartolome bartlomiej bartholomeus bartholomew|blaise blasius biagio blas blazej|benoit benedikt benedetto benito benedict|bernard bernhard bernardo bernardino|edouard eduard eduardo edoardo edward|ferdinand fernando ferdinando fernand|gerard gerhard gerardo|jerome hieronymus girolamo jeronimo geronimo|leonard leonhard leonardo|leopold leopoldo|maurice moritz maurizio mauricio|raymond raimund raimondo ramon raimundo|robert roberto|rodolphe rudolf rudolph rodolfo|sebastien sebastian sebastiano|theodore theodor teodoro teodor|urbain urban urbano|valentin valentino walenty|xavier xaver saverio javier|ernest ernst ernesto|eugene eugen eugenio|emile emil emilio|jules julius giulio julio|auguste august augusto|augustin agostino agustin augustyn|alexandre alexander alessandro alejandro aleksander sandor|alphonse alfons alfonso|adolphe adolf adolfo|dominique dominik domenico domingo|daniel daniele|david davide|gabriel gabriele|raphael rafael raffaele rafal|stanislas stanislaw stanislav stanislaus|catherine katharina katarina catharina katerina katarzyna caterina catalina katherine catarina|marie maria mary marya marija|anne anna ana hanna ann hannah annie|elisabeth elizabeth elzbieta elisabetta alzbeta isabel isabella erzsebet|barbe barbara borbala|marguerite margarethe margaretha margareta margherita margarita margaret marketa malgorzata margarida|madeleine magdeleine magdalena magdalene maddalena|jeanne johanna jana joanna giovanna juana jane joana|therese theresia teresa terezie theresa|eve eva ewa|louise luise luisa ludwika|caroline karoline carolina karolina|veronique veronika veronica weronika|dorothee dorothea dorota dorotea|ursule ursula orsola urszula|christine christina kristina krystyna cristina|francoise franziska franciszka francesca francisca frances|helene helena elena helen ilona|sophie sophia sofia sofie zofia|rose rosa rosina|rosalie rosalia rozalia|julie julia giulia|claire clara klara chiara|suzanne susanne susanna zuzana zuzanna susana susan|agnes agnieszka anezka agnese ines|agathe agatha agata|apolline apollonia apolonia|brigitte brigitta brigida birgit|gertrude gertrud|lucie lucia luzia lucy|cecile cecilia cecylia|emilie emilia emily|amelie amalia amalie|josephine josefa josephina giuseppina josefina jozefa|antoinette antonia antonina antonietta|charlotte carlotta carlota|genevieve genoveva genowefa|marthe martha marta|baptiste battista bautista').split('|').map(l => l.split(' ')), AILLEURS = new Set(PAREILS.flat().concat('otto gustav hermann werner walter kurt erich erwin oskar siegfried gottlieb gottfried konrad conrad ulrich bertha hedwig frieda hilda olga ida irma alma elsa minna adele aldo mario dino gino guido nello silvio remo ugo umberto vittorio carmela concetta assunta rosaria angela angelo pasquale gennaro gaetano rocco salvatore salvador alvaro ramiro diego emiliano manuel manuela pilar dolores concepcion encarnacion joaquim joaquin joaquina armando agostinho adelino albano amelia conceicao fatima deolinda kazimierz boleslaw bronislaw czeslaw jadwiga stefania wanda zygmunt marian feliks ryszard tadeusz witold jaroslav bohumil ladislav ladislas ladislaus bozena ludmila edmund edwin harry harold herbert oliver samuel sidney ellen fanny jenny nancy nelly sarah sara dirk geert gerrit cornelis cornelia adriaan adriana anders erik eric gunnar ingrid lars magnus nils olaf sven astrid karin laszlo zoltan imre bela margit mohamed mohammed ahmed ali omar said hassan youssef ibrahim mustapha abdallah abdelkader brahim slimane larbi aicha khadija zohra yamina abraham moise moses salomon solomon rebecca ruth miriam myriam nathan aron aaron mendel chaim haim golda rivka dimitri vladimir boris nikolai sergio sergei igor tatiana natacha nikita'.split(' ')));
    for (const p of [...AILLEURS, ...'abdon aimable aime aimee aline alain amable amandine anais anatole ange angeline anicet annick antonine apollinaire ariane armandine armel armelle arnaud arnold aubert augusta baudouin beatrice benedicte berenice bernadette bernardin bertille blanche blandine boniface candide carole celeste celina celine cesarine chantal christiane claudette clotilde clothilde clovis constantin corinne cyprienne cyrille danielle delphin desiree diane donatien edgar edith eleuthere eliane elodie eloise elvire emeline emilienne emmanuelle estelle euphemie evariste evelyne fabrice faustin felicie felicien felicienne fernande fleury flora florence florian fortunee francine frederique fulgence gael gatien gauthier gautier georgette germinal ghislain ghislaine gilberte gisele gontran gratien gratienne guilhem gwenael hector heloise hermance hermine herve honorat hugo huguette hyacinthe irenee isabeau jacquemine jacquette jeanine jeannine jehan jehanne jocelyn jocelyne joel joelle josette josiane josselin judith judicael juvenal karine lambert laurence laurette lea leandre leonce leontin lia lidie lilian liliane lionel loic lucette lucienne lucile ludivine ludovic lydie macaire magali maixent manon marceline marcellin marianna mariette marius martinien maryse maud mauricette maxime mederic michele micheline monique narcisse noe noelie noelle noemie norbert octavien odette odilon odon olympe ovide patrice patricia patrick paterne paulette paulin pelagie perrette petronelle philippine placidie pol polycarpe pons privat prudence prudent quitterie rachel raoul raymonde regis rejane renaud richard rigobert rita rolande roland roger romaine romuald ronan rosette rosine roseline sabin salome samson sandrine saturnin saturnine seraphin seraphine serge servais severe severin severine silvestre sigismond simonne solene sosthene stephanie suzette sylvestre sylvette tancrede thaddee theodule theophile thibault thibaut thierry tiphaine toinette tristan ulrich valerien venance victorien victorine virgile virginie viviane yannick yvan yvette yvon yvonne yolande ysabeau zacharie zelie zenobie zephirin erwan soizic gaelle alma ema alban aurelien bastienne claudius colombe damase dorothee edwige eudes eudoxie florimond gaetan gustavie isaie jeremie leonide lucrece marguerin mathias melaine modestine nestorine palmyre philemon philiberte sebastienne stephen theodorine theophilie timothee vitaline zulma'.split(' ')]) PRENOMS.add(p);
    /* des noms de famille qui sont aussi des prénoms : « Pierre Martin », « Marguerite Michel » ; « Jean Bernard », « Marie Pierre », « Johann Georg » restent deux prénoms */
    const AUSSINOM = new Set('martin bernard thomas robert richard simon laurent vincent bertrand david gilbert hubert benoit clement arnaud arnold lambert gautier gauthier roger roland adam leger remy lucas henry mathieu olivier albert aubert renaud raymond valentin barthelemy jacob aubin boniface constant constantin leonard lazare marin marion martial pascal quentin romain salomon samson sylvestre silvestre toussaint vital vivien hugo hilaire gervais firmin guy humbert lucien pons privat landry josse loup marcellin gaspard gaspar abraham isaac moise walter werner georg jakob hermann konrad conrad ulrich ernst fritz peter stephan lorenz friedrich franz karl urban herbert harold james edward george marian mendel'.split(' ')), COMPOSE = new Set('jean:pierre paul jacques louis francois baptiste marie claude charles michel luc marc noel yves philippe andre joseph etienne antoine georges henri denis nicolas edouard christophe guy rene bernard gabriel daniel robert guillaume victor emile eugene auguste alexis xavier felix roger gilbert hugues david lucien albert hubert olivier pascal sylvestre valentin leonard|marie:joseph pierre paul louis claude ange dominique noel jean|pierre:jean albert|louis:jean albert|charles:jean albert|paul:jean|claude:jean|joseph:jean|antoine:jean|francois:jean|henri:jean|jacques:jean|anne:jean|michel:jean|andre:jean|philippe:jean|guy:jean|marc:jean'.split('|').flatMap(l => { const [a, b] = l.split(':'); return b.split(' ').map(z => a + ' ' + z); })), FEMME = new Set('catherine jeanne marguerite madeleine magdeleine francoise elisabeth suzanne therese barbe louise julie sophie rosalie josephine genevieve antoinette charlotte claudine henriette victoire veronique agathe agnes angelique denise gabrielle germaine helene jacqueline lucie marthe mathilde pauline perrine simone solange ursule yvonne rose renee anna maria caroline adele amelie emilie eugenie celestine clementine leontine'.split(' ')), HOMME = new Set('michel nicolas andre charles francois pierre jacques denis antoine georges gabriel daniel philippe julien paul louis marc guillaume claude noel etienne joseph alexandre maurice'.split(' ')), CAPITALES = /^\p{Lu}[\p{Lu}’'-]+$/u, DOUBLE = /^(?:johann|johannes|hans|georg|franz|karl|carl|anna|maria|giovanni|juan|jan|jose|joao)$/;
    const PASUNNOM = /^(?:actes?|registres?|pages?|photos?|images?|mairie|ville|village|commune|paroisse|canton|departement|saint|sainte|rue|place|temoins?|parrains?|marraines?|peres?|meres?|fils|filles?|epoux|epouse|epouses|veuve|veuf|mariages?|naissances?|deces|baptemes?|sepultures?|inhumations?|enfants?|parents?|freres?|soeurs?|monsieur|madame|mademoiselle|maitre|docteur|famille|chapitre|annexe|lettre|archives|notaire|notes?|sources?|voir|avec|pour|dans|sur|les|des|une|dit|dite|feu|feue|mme|mlle|abbe|general|capitaine|comte|baron|marquis|sire|dame|sieur|tome|volume|folio|table|liste|index|generation|branche|souche)$/;
    let APPRIS = new Set(), DE = null; const appris = m => { if (DE === m) return; for (const p of APPRIS) PRENOMS.delete(p); APPRIS = new Set(); DE = m; }, apprend = p => { if (p && !PRENOMS.has(p)) { PRENOMS.add(p); APPRIS.add(p); } }; // les prénoms rares qu'un document apprend ne servent qu'à lui
    const ROMAIN = /^(?=[IVX])X{0,3}(?:IX|IV|V?I{0,3})$/, PARTICULE = /^(?:le|la|les|de|du|des|van|von|den|der|di|da|del|della|dos|ter|ten|mac)$/; /* « Marie de Limoges » reste une Marie, et un lieu */
    function names(t) {
        const out = [], re = /\p{Lu}[\p{L}’']+(?:-\p{Lu}[\p{L}’']+)*/gu; let m, prev = null, passe = -1;
        while ((m = re.exec(t))) {
            const w = m[0], first = PRENOMS.has(fold(w).split(' ')[0]); if (passe >= 0 && m.index === passe + 1 && t[passe] === ' ') { passe += 1 + w.length; prev = null; continue; } passe = -1; // « rue Pierre Martin » : une rue, jusqu'au bout
            const trou = prev ? t.slice(prev.j, m.index) : '', suite = () => { prev.j = m.index + w.length; prev.raw = t.slice(prev.i, prev.j); };
            if (prev && trou === ' ' && !prev.nom && ROMAIN.test(w) && /^ \p{Lu}[\p{L}’'-]/u.test(t.slice(m.index + w.length, m.index + w.length + 3))) { prev.prenom += ' ' + w; suite(); continue; } // « Jean III Mazaud » : un numéro, pas son nom
            if (prev && prev.nom && trou === ' ' && PARTICULE.test(fold(prev.nom).split(' ').at(-1))) { prev.nom += ' ' + w; suite(); continue; } // « Yves Le Goff »
            if (prev && !prev.nom && !first && (/^ [IVX] $/.test(trou) || /^ (?:le|van|von|den|der|di|della|del|dos|van den|van der|von der) $/.test(trou))) { if (/[IVX]/.test(trou)) { prev.prenom += trou.trimEnd(); prev.nom = w; } else prev.nom = trou.trim() + ' ' + w; suite(); continue; } // « Jan van den Berg », « Jean V Mazaud »
            if (prev && trou === ' ' && !(/[.!?]$/.test(prev.raw))) { if (first && !prev.nom) { prev.prenom += ' ' + w; prev.j = m.index + w.length; prev.raw = t.slice(prev.i, prev.j); continue; } if (!first && !prev.nom) { prev.nom = w; prev.j = m.index + w.length; prev.raw = t.slice(prev.i, prev.j); continue; } }
            if (first && !/^(rue|saint|sainte|place|avenue|puits|chapelle|eglise)$/i.test(fold(t.slice(Math.max(0, m.index - 40), m.index)).split(' ').pop() || '') && !/(Saint|Sainte|St|Ste|San|Santa|Santo|São|Sankt|Sveti)[- ]$/.test(t.slice(Math.max(0, m.index - 8), m.index))) { prev = {i: m.index, j: m.index + w.length, raw: w, prenom: w, nom: ''}; out.push(prev); } else { prev = null; if (first) passe = m.index + w.length; }
        }
        for (const n of out) if (PARTICULE.test(fold(n.nom))) { n.raw = n.prenom; n.j = n.i + n.prenom.length; n.nom = ''; }
        for (const n of out) if (!n.nom) {
            const W = n.raw.split(' ');
            if (W.length > 1) { const a = W[0], d = W.at(-1), x = fold(a), y = fold(d), A = CAPITALES.test(a), Z = CAPITALES.test(d); if (A && !Z) { n.nom = a; n.prenom = W.slice(1).join(' '); continue; } if (Z && !A || !DOUBLE.test(x) && (AUSSINOM.has(y) && (W.length > 2 || !COMPOSE.has(x + ' ' + y)) || FEMME.has(x) && HOMME.has(y) && W.length < 3)) { n.nom = d; n.prenom = W.slice(0, -1).join(' '); continue; } }
            if (t[n.i - 1] === ' ' && /\p{Lu}/u.test(t[n.i - 2] || '')) { const c = /(?:^|[^\p{L}’'-])((?:(?:DE|DU|DES|LA|LE) )*\p{Lu}[\p{Lu}’'-]{2,}) $/u.exec(t.slice(Math.max(0, n.i - 40), n.i)); if (c && !PASUNNOM.test(fold(c[1]).split(' ').at(-1)) && !out.some(z => z !== n && z.j >= n.i - 1 && z.i < n.i)) { n.nom = c[1]; n.i -= c[1].length + 1; n.raw = t.slice(n.i, n.j); } }
        }
        return out;
    }
    const cleNom = n => { const p = String(n.prenom || '').split(' '), r = p.find((w, i) => i && ROMAIN.test(w)); return fold(p.join(' ')).split(' ')[0] + (r ? ' ' + r.toLowerCase() : '') + ' ' + fold(n.nom); };
    /** « P3 à P7, P41 ; chapitre 12 » → les renvois : [{i, j, raw, ids}] */
    function refs(t) {
        const out = []; let m; const re = /\b([A-Z]{1,2})\s?(\d{1,3})(?:\s*(?:à|a|-|–)\s*\1?\s?(\d{1,3}))?\b(?!\s*\d)/g;
        while ((m = re.exec(t))) { if (/\bim(age)?s?\.?\s*$|\d\s*$/i.test(t.slice(0, m.index))) continue; const a = +m[2], b = m[3] ? +m[3] : a, ids = []; if (b >= a && b - a < 60) for (let k = a; k <= b; k++) ids.push(m[1] + k); out.push({i: m.index, j: m.index + m[0].length, raw: m[0], ids}); }
        return out;
    }
    const COTE_RE = /\b(?:GR\s+)?\d{0,4}\s?(?:E[- ]?d[ée]p[ôo]t|[A-Z]{1,3}[a-z]?)\s?\/?\s?\d{1,5}(?:\s?[/_-]\s?\d{1,5})*(?:\s?[A-Z]\s?\d{1,4}|[a-z])?\b/g;
    /** « Archives municipales, 3 F 12 », « liasse 3 F 12 » → la même clé ; '' quand ce n'est pas une cote */
    const cleCote = t => { const s = fold(String(t || '').replace(/\([^)]*\)/g, ' ')).replace(/\b(?:archives?|municipales?|departementales?|communales?|nationales?|diocesaines?|(?:sous )?serie|cotes?|liasse|dossier|carton|registre|et (?:voisines?|suivante?s?|autres)|gr|ad|am|et)\b/g, ' ').replace(/\s+/g, ' ').trim(); return s.length > 2 && s.length < 70 && /\d/.test(s) && /[a-z]/.test(s) ? s.replace(/(\d) (?=[a-z])/g, '$1').replace(/([a-z]) (?=\d)/g, '$1') : ''; };
    const cote = t => { const l = (t.match(COTE_RE) || []).map(x => x.trim()).filter(x => !/^(P|V|N|LE|DU|AN|ET|LA)\s?\d/i.test(x) && (/^\d/.test(x) || /^GR/.test(x) || /\//.test(x) || /[A-Z] ?\d{2,}/.test(x))); return l[0] || ''; };

    /* ═════════ 3. ce qu'une phrase raconte ═════════ */
    const W = s => new RegExp(`(?<!\\p{L})(?:${s})(?!\\p{L})`, 'iu');
    const TYPES = [
        ['mort', '⚰️', 'Décès', W('(?<!(?:puni\\p{L}*|peine|danger|menac\\p{L}*|condamn\\p{L}*|risque|lit)\\s(?:de|à)\\s)mort|morte|décès|deces|décédée?s?|décède(?:nt)?|décéda|meurt|meurent|mourut|moururent|inhum\\p{L}+|sépulture|enterrée?'), 'DEAT'],
        ['mariage', '💍', 'Mariage', W('mariages?|mariée?s?|épouse(?:nt)?|épousa|épousèrent|se mari(?:e|ent|a|èrent)|noces|remari\\p{L}*'), 'MARR'],
        ['naissance', '👶', 'Naissance', W('naissances?|naît|nait|naissent|naquit|naquirent|née?s?|baptêmes?|baptisée?s?|bapteme'), 'BIRT'],
        ['recensement', '🏠', 'Recensement', W('recensements?|dénombrement|liste nominative'), 'CENS'],
        ['notoriete', '📜', 'Acte de notoriété', W('notoriétés?'), 'EVEN'],
        ['succession', '⚖️', 'Succession', W('succession|testament|indigence|inventaire après|mutation|néant'), 'PROB'],
        ['armee', '🎖️', 'Armée', W('régiment|soldat|prisonnier|bataille|conscrit|tirage au sort|matricule|engagé|s.engage|dépôt|campagne|caserne'), 'MILI'],
        ['domicile', '🏡', 'Domicile', W('domicile|demeur\\p{L}+|habite\\p{L}*|vit (?:à|aux?|rue|chez)|réside\\p{L}*|logée?|s.installe|arrive|arrivée'), 'RESI'],
        ['metier', '🛠', 'Métier', W('métier|profession|maçons?|journali\\p{L}+|laboureurs?|tisserands?|cordonniers?|charpentiers?|vigneron\\p{L}*|meuniers?|forgerons?|tailleurs?|boulang\\p{L}+|domestique|menuisiers?|tonnelier\\p{L}*'), 'OCCU'],
        ['temoin', '✍️', 'Témoin', W('témoins?|témoigne\\p{L}*|parrain|marraine|déclarant|déclare'), 'EVEN'],
        ['achat', '🤝', 'Achat, vente, bail', W('achète(?:nt)?|acheta|achats?|vend(?:ent|it|irent)?|ventes?|acquiert|acquisition|afferme|bail|loue'), 'LATR'],
        ['depart', '🧳', 'Départ, voyage', W('émigr\\p{L}*|immigr\\p{L}*|embarqu\\p{L}*|déménag\\p{L}*|quitt(?:e|ent|a|èrent)|part(?:ent|it|irent)? (?:pour|s.installer|vers)|s.exile\\p{L}*'), 'EMIG'],
        ['ecole', '🎓', 'École, apprentissage', W('apprentissage|apprentie?|écoles?|élèves?|diplôm\\p{L}*|certificat d.études|baccalauréat|collège|lycée'), 'EDUC'],
        ['honneur', '🏅', 'Distinction', W('médailles?|légion d.honneur|croix de guerre|cité à l.ordre|décoré'), 'EVEN'],
        ['bati', '🏗', 'Construction, incendie', W('bâtie?s?|construi(?:t|te|ts|tes|sent)|construction|reconstrui\\p{L}+|incendie\\p{L}*|brûle(?:nt)?|démoli\\p{L}*|inaugur\\p{L}*'), 'EVEN'],
    ];
    const typeOf = t => { let best = null, at = 1e9; for (const T of TYPES) { const m = T[3].exec(t); if (m && (m.index < at - (T[0] === 'mort' || T[0] === 'mariage' || T[0] === 'naissance' ? 14 : 0))) { best = T; at = m.index; } } return best; };
    const VERBE = /(?<!\p{L})(?:déclar\p{L}+|dit|disent|donn\p{L}+|écri\p{L}+|signe\p{L}*|a|ont|est|sont|était|étaient|avait|avaient|montre\p{L}*|trouve\p{L}*|lit|permet\p{L}*|cite\p{L}*)(?!\p{L})/u; // en minuscules : « Montredon » n'est pas « montre »
    const PROCHE = /(?<!\p{L})(?:(?:petits?|petites?|beaux?|belles?|arrière)[- ])*(?:fils|filles?|père|mère|frère|sœur|soeur|veuf|veuve|femme|mari|époux|épouse|neveu|nièce|oncle|tante|cousine?|gendre|bru|amie?|voisine?|associée?|parrain|marraine|élève|fiancée?)\s+(?:de\s+|d[’']|du\s+)$/iu;
    const VIE = /^(mort|mariage|naissance)$/, PLUSIEURS = /^(mariages|noces|naissances|baptêmes|sépultures)$/i;
    /**
     * l'événement d'une phrase et SA date : la plus proche, dans le même morceau de phrase, sans rien d'autre entre les deux. « ne s'est pas marié », « les baptêmes de
     * 1783 à 1840 », « la mort de l'un, les mariages des autres » : rien de sûr → {T: null, flou: true}, c'est à la personne qui lit de choisir
     */
    function couple(s, D, sauf = null) {
        const T0 = typeOf(s); if (!T0) return null; const vie = VIE.test(T0[0]), H = [];
        for (const T of vie ? TYPES.filter(z => VIE.test(z[0])) : [T0]) for (const m of s.matchAll(new RegExp(T[3].source, T[3].flags.includes('u') ? 'giu' : 'gi'))) H.push({T, i: m.index, j: m.index + m[0].length, w: m[0]});
        const coupe = z => /[;:.!?•]/.test(z.replace(/\(P?\d+\)/g, '')) || /«/.test(z) && /(?<!\p{L})et(?!\p{L})/iu.test(z) || (z.match(/«/g) || []).length !== (z.match(/»/g) || []).length || /[()]/.test(z.replace(/\([^()]*\)/g, '').replace(/\(\s*$/, ''));
        let best = null;
        for (const h of H) {
            const av = s.slice(0, h.i); if (sauf?.some(z => z.h.T === h.T || h.i < z.h.j && h.j > z.h.i)) continue; if (vie && (PLUSIEURS.test(h.w) || /(?<!\p{L})(?:les|des|aux|ces|leurs|ses|(?<![\d\/.-])\d{1,3})\s+$/iu.test(av) && /^(décès|deces|mariages?|morts?|née?s)$/i.test(h.w) || /(?<!\p{L})(?:ne |n[’'])[^,;:.]{0,40}$/iu.test(av) || /(?<!\p{L})(?:lieux?|tables?|registres?|index|recherche|preuve)\s+(?:de |d[’']|des |du )$/iu.test(av))) continue;
            for (const d of D) {
                if (sauf?.some(z => z.d === d)) continue; const ap = d.i >= h.j, mid = ap ? s.slice(h.j, d.i) : s.slice(d.j, h.i); if (d.i < h.j && d.j > h.i || coupe(mid) || VERBE.test(mid) || H.some(z => z !== h && z.T !== h.T && z.i >= Math.min(h.j, d.j) && z.j <= Math.max(h.i, d.i))) continue;
                if (ap ? mid.length > 75 : mid.length > (/^\W*(?:(?:le|la|en|vers|au|à|dès|dans|depuis)\s+)*$/i.test(s.slice(0, d.i)) ? 34 : 14) || /,/.test(mid) && !/^\s*,\s*(?:à la|lors d[eu](?: la)?|pour l[ea]|au|le jour d[eu](?: la)?|à l[’']occasion d[eu](?: la)?)\s+$/i.test(mid) && !/^\W*(?:(?:le|la|en|vers|au|à|dès|dans|depuis)\s+)*$/i.test(s.slice(0, d.i))) continue;
                const n = mid.length + (ap ? 0 : 8) - (h.i < 4 ? 60 : 0); if (!best || n < best.n) best = {T: h.T, d, n, h};
            }
        }
        if (best) return {T: best.T, d: best.d, h: best.h, flou: false}; if (sauf) return null; return vie ? {T: null, d: D[0], flou: true} : {T: T0, d: D[0], flou: false};
    }
    const DEGRES = [['etabli', /^(établi|etabli|prouvé|prouve|certain|sûr|sur|attesté|confirmé)\b/i], ['probable', /^(probable|très probable|vraisemblable)\b/i], ['hypothese', /^(hypothèse|hypothese|possible|supposé|à confirmer|incertain)\b/i], ['inconnu', /^(inconnu|inconnue|non trouvé|pas trouvé|absent|\?)/i]];
    const degre = t => DEGRES.find(d => d[1].test(String(t || '').trim()))?.[0] || '';
    /** les mots de prudence du document : ils restent collés à l'info */
    const PRUDENCE = /\b(vers|environ|peut-être|sans doute|probablement|semble|il se peut|je crois|à confirmer|à vérifier|autant qu.on sache|d.après|selon|supposé\w*|si l.hypothèse|\[\?\])/i;

    /* ═════════ de qui parle une info ; « né », « mort » d'une personne citée ═════════ */
    /** le même nom, dans un ordre ou dans l'autre, en entier ou en partie (deux mots au moins) */
    const memeNom = (a, b) => { a = fold(a); b = fold(b); return !!a && !!b && (a === b || a.split(' ').every(z => b.split(' ').includes(z)) && a.split(' ').length > 1 || b.split(' ').every(z => a.split(' ').includes(z)) && b.split(' ').length > 1); };
    const LIEN = '(?:(?:beaux?|belles?|demi|petite?s?|arrière|grande?s?)[- ])*(?:mère|père|fils|filles?|frères?|s(?:œ|oe)urs?|enfants?|femme|épouse|mari|époux|oncle|tante|neveux?|nièces?|cousine?s?|parents|parrain|marraine|gendre|bru|jumeaux|jumelles?)', DELUI = `(?:sa|son|ses|leurs?)\\s+(?:\\p{L}+\\s+){0,2}?${LIEN}(?!\\p{L})`;
    const PAR1 = new RegExp(`(?<!\\p{L})(?:morts?|décès|naissances?|baptêmes?|mariages?|noces|inhumations?|sépultures?|enterrements?|obsèques)\\s+(?:de\\s+|d[’'])(?:[\\p{L}’']+\\s+(?:de\\s+|d[’']))?${DELUI}`, 'iu');
    const PAR2 = new RegExp(`(?<!\\p{L})(${DELUI})(?:(?:\\s+|\\s*,\\s*)[\\p{L}’'-]{1,40}){0,3}?(?:\\s*,)?\\s+(?:naît|nait|naissent|naquit|naquirent|(?:est|sont|serait|était)\\s+(?:née?s?|morte?s?|décédée?s?|mariée?s?|baptisée?s?|inhumée?s?)|meurt|meurent|mourut|moururent|décède(?:nt)?|décéda|épouse(?:nt)?|épousa|se\\s+mari(?:e|ent|a|èrent)|s[’']est\\s+mariée?|se\\s+sont\\s+mariée?s)(?!\\p{L})`, 'iu');
    /** « la mort de sa belle-mère », « sa fille Rose épouse… » : l'événement est celui d'un parent → {nom : écrit juste après, ou ''} ; sinon null */
    function parente(t) {
        t = String(t || ''); const a = PAR1.exec(t), b = a ? null : PAR2.exec(t); if (!a && !b) return null; const j = a ? a.index + a[0].length : b.index + b[1].length, n = names(t).find(n => n.i >= j && /^[\s,]{1,2}$/.test(t.slice(j, n.i))); return {nom: n ? n.raw : ''};
    }
    const NOMLIEU = "\\p{Lu}[\\p{L}’'-]*(?: (?:(?:sur|sous|en|lès|les|le|la|de|du|des)[ -]|d[’']|l[’'])*\\p{Lu}[\\p{L}’'-]*)*", NOMDIT = /\p{Lu}[\p{L}’'-]+(?:\s+(?:(?:de|du|des|la|le)\s+|d[’'])?\p{Lu}[\p{L}’'-]+)*/u;
    const DEQUI = new RegExp(`(?<!\\p{L})([Mm]orts?|[Dd]écès|[Nn]aissances?|[Bb]aptêmes?|[Mm]ariages?|[Nn]oces|[Ii]nhumations?|[Ss]épultures?|[Ee]nterrements?|[Oo]bsèques)(\\s*,?\\s+à\\s+${NOMLIEU}\\s*,?)?(?:\\s*,?\\s+(?:le|en|vers)\\s+\\d[^.;:()]{0,22}?\\d{4}\\s*,?)?\\s+(?:de\\s+(?:la\\s+|l[’']\\s*)?|du\\s+|des\\s+|d[’']\\s*)(?!\\d|an\\s|année)([^.;:,()«»]+)`, 'u');
    const PARENT = new RegExp(`^(?:\\p{Ll}[\\p{L}’'-]*\\s+){0,3}?${LIEN}(?!\\p{L})`, 'u'), PARDE = new RegExp(`(?<!\\p{L})(?:(?:la|le|une?|sa|son)\\s+|l[’'])?(?:${LIEN}|veuve|veuf|fiancée?)\\s+(?:de\\s+|d[’'])(?:(?:feue?|défunte?|M\\.|Monsieur)\\s+)?$`, 'iu');
    /** l'événement dit de qui il est : « Mariage de Jean Durand à Tulle », « Naissance à Tulle d'un fils, Michel », « Rose, fille d'Étienne Mazaud, est née » → {nom} (ou {nom: ''} : un parent, sans son nom) ; null : il ne le dit pas, ou c'est bien lui */
    function pourQui(t, qui) {
        t = String(t || ''); const p = parente(t); if (p) return p; const moi = fold(qui || '').split(' ').filter(Boolean), lui = z => memeNom(z, qui) || fold(z).split(' ').every(w => moi.includes(w)), apres = j => { const n = names(t).find(n => n.i >= j && /^[\s,]{1,2}$/.test(t.slice(j, n.i))), m = n ? null : new RegExp('^[\\s,]{1,2}(' + NOMDIT.source + ')', 'u').exec(t.slice(j)); return n ? n.raw : m ? m[1] : ''; };
        const m = DEQUI.exec(t); if (m) {
            const c = m[3], k = PARENT.exec(c); if (k) return {nom: apres(m.index + m[0].length - c.length + k[0].length)}; const N = names(c), dit = m[2] ? null : NOMDIT.exec(c.replace(/\s+(?:à|en|le|vers|avant|après|avec|par|dans|chez|aux?)\s.*$/u, '')), nom = N[0]?.raw || (/(?<!\p{L})(?:les|des|ces|ses|aux|tous|toutes|registres?|tables?|listes?|actes?)\s+(?:de\s+|d[’'])?$/iu.test(t.slice(0, m.index)) || /^(?:naissance|bapt[eê]me|mariage|inhumation|s[eé]pulture|enterrement|mort)s$/iu.test(m[1]) ? '' : dit?.[0]) || ''; if (!nom && !dit && !N.length) return null;
            if (nom) return lui(nom) || /^(?:mariage|noces)/i.test(m[1]) && N[1] && lui(N[1].raw) && !PARDE.test(c.slice(0, N[1].i)) ? null : {nom}; if (/^[nbm]a/i.test(m[1]) && !m[2]) return {nom: ''}; // « Mariage de l’aînée » (« mort de la fièvre » : c'est bien lui)
        }
        if (!moi.length) return null; const A = [...t.matchAll(new RegExp(`(?<!\\p{L})${String(qui).trim().split(/\s+/).map(z => z.replace(/[^\p{L}\p{N}]/gu, '\\$&')).join('\\s+')}(?!\\p{L})`, 'giu'))]; if (!A.length || !A.every(a => PARDE.test(t.slice(0, a.index)))) return null;
        const i = PARDE.exec(t.slice(0, A[0].index)).index, av = names(t).find(n => n.j <= i && /^[\s,]*$/.test(t.slice(n.j, i))); return {nom: av ? av.raw : apres(A[0].index + A[0][0].length)}; // il n'est là que comme père, mari, fils…
    }
    /** « jean Durand », dans un document sur Étienne Mazaud : un prénom est écrit, et ce n'est pas le sien */
    const autrePrenom = (n, qui) => { const w = fold(n).split(' ').filter(Boolean), moi = fold(qui).split(' '), p = w.filter(z => PRENOMS.has(z)); return w.length > 1 && p.length > 0 && !p.some(z => moi.includes(z)); };
    const FAITS = /^(date|fait|acte|libre)$/, SEUL_IL = /^(ils?|elles?|on)(?!\p{L})/iu;
    /**
     * de qui parle une info : {lead: true} la personne du document, parce qu'elle est nommée · {nom} quelqu'un d'autre · {nom, pas: 1} un homonyme, à ne pas confondre ·
     * {nom: '', il: 1} « il », « sa mort » : le document ne dit pas qui · {nom: '', repere: 1} personne n'est nommé : un fait d'histoire, ou bien c'est à toi de le dire.
     * d'après le titre au-dessus : {…, titre : ce titre}. Une règle automatique se trompait une fois sur deux : ici, dans le doute, l'app demande
     */
    function quiDe(x, qui, formes = []) {
        const Q = x.F.filter(F => F.k === 'qui').map(F => F.v), vie = VIE.test(x.ty || '') || !!x.flou, il = SEUL_IL.test(x.titre || ''), Z = sens(), L = Z.lui(qui || '', formes);
        if (x.s === 'gens' && x.lien) return x.de?.length ? {nom: x.de[0]} : {lead: true}; // « Enfant » : ses parents sont nommés au-dessus, ou c'est la personne du document
        if (x.pas) return {nom: x.pas.nom || '', pas: 1, ...(x.pas.titre ? {titre: x.pas.titre} : {})}; if (x.deux) return {nom: '', il: 1, deux: 1};
        if (x.homme) return qui && (memeNom(x.homme, qui) || Z.nomme(x.homme, L)) ? {lead: true} : {nom: x.homme}; // la colonne « Homme », « Nom » de la ligne
        if (x.s === 'nom') return qui && autrePrenom(String(x.titre).replace(/\s(?:pour|chez|dans|selon|d[’']après)\s.*$/iu, ''), qui) ? {nom: x.titre} : {lead: true}; /* « Mazeau pour Marie » : c'est encore son nom à lui */ if (FAITS.test(x.s)) { const p = vie || x.s === 'libre' && VIE.test(typeOf(x.titre || '')?.[0] || '') ? pourQui(x.titre, qui) : parente(x.titre); if (p) return p; }
        const T = x.sur ? (qui && Z.nomme(x.sur.nom, L) ? (x.s === 'fait' ? {lead: true, titre: x.sur.titre} : {nom: '', il: 1, titre: x.sur.titre}) : {nom: x.sur.nom, titre: x.sur.titre}) : null; // un titre ne suffit pas : l'app le montre, et demande
        if (/^(fait|corr)$/.test(x.s)) return T || {lead: true}; if (x.s === 'fam') return {nom: Q[0] || ''};
        if (!FAITS.test(x.s) || x.s === 'libre') { if (qui && (Q.some(q => memeNom(q, qui)) || Z.nomme(x.titre, L))) return {lead: true}; if (x.phrase && vie && (x.flou || il || !Q.length)) return {nom: ''}; if (!Q.length) return qui ? {lead: true} : {nom: ''}; return !qui || vie && !il ? {nom: Q[0]} : {lead: true}; }
        const i1 = Q.length > 1 ? x.titre.indexOf(Q[0]) : -1, noces = i1 >= 0 && x.ty === 'mariage' && /^\s*,?\s*(?:et|avec|épouse|épousa|se marie (?:avec|à))\s+(?:de\s+|d[’'])?$/iu.test(x.titre.slice(i1 + Q[0].length, Math.max(0, x.titre.indexOf(Q[1], i1 + Q[0].length)))) && qui && (memeNom(Q[1], qui) || Z.nomme(Q[1], L)); // « Mariage de Rose et d'Étienne » : c'est aussi le sien
        if (noces) return {lead: true}; if (qui && !x.flou && (Q.some(q => memeNom(q, qui)) && !Z.tenu(x.titre, L) || Z.nomme(x.titre, L)) && !(vie && Q.length && !memeNom(Q[0], qui) && !Z.nomme(Q[0], L) && !Z.nomme(x.titre.slice(0, x.titre.indexOf(Q[0])), L))) return {lead: true, ...(Z.role(x.titre, L) ? {role: 1} : {})};
        if (Q.length && !il && !(x.phrase && x.flou) && (vie || x.ty === 'age')) return {nom: Q[0]};
        if (T && (il || !Q.length)) return T;
        return il || vie || x.ty === 'age' || Q.length || Z.ILS.test(x.titre || '') || Z.tenu(x.titre || '', L) || x.s === 'acte' ? {nom: '', il: 1, ...(Q.length ? {autres: Q} : {})} : {nom: '', repere: 1};
    }
    const NUMACTE = /^\s*(?:[A-Z]{0,2}\d+(?:\s*(?:à|et|,|-|–)\s*[A-Z]{0,2}\d+)*\s*[.:)–-]\s*)?/, UNROLE = /(?<!\p{L})(?:témoins?|parrain|marraine|oncle|tante|déclarante?|voisine?|père|mère|beau|belle|veu(?:f|ve)|amie?|mari|femme|frère|sœur)(?!\p{L})/iu; // « P4. », « P6 à P8. »
    /** naissance, mariage, décès : est-ce bien le sien ? Pas celui où il est témoin, parrain ou oncle, ni un acte dont le titre ne dit pas la sorte */
    function sien(x, nom, formes = []) {
        const Z = sens(), t = x.titre || '', L = Z.lui(nom || '', formes); if (nom && (Z.role(t, L) || Z.tenu(t, L))) return false; if (x.s !== 'acte') return true;
        const lui = r => memeNom(r, nom) || fold(r) === fold(nom) || Z.nomme(r, L), ty = typeOf(t)?.[0]; if (ty !== x.ty) return !ty && !!nom && !!x.pour?.some(lui); // « P4. Rose Mazaud. » : la sorte est dite plus loin, avec son nom (« P4. Mort de Rose Mazaud »)
        const N = names(t).slice(0, x.ty === 'mariage' ? 2 : 1); return !nom || !N.length || N.some(n => lui(n.raw));
    }
    const RIEN = /^(?:[\s?—–\-./…*]*|(?:date\s+|lieu\s+)?(?:inconnue?s?|incertaine?s?|non\s+(?:trouvé|connu|renseigné|indiqué|précisé|retrouvé|su|donné|dit)e?s?|pas\s+(?:trouvé|connu|retrouvé|su|dit)e?s?|(?:on|je)\s+ne\s+sai[ts]\s+pas|n\.?\s?c\.?|néant|aucune?|sans\s+date|à\s+(?:chercher|trouver|vérifier))[\s.?!]*)$/iu;
    const REPUB = /(?:(?<!\d)\d{1,2}(?:er)?\s+)?(?:vendémiaire|brumaire|frimaire|niv[ôo]se|pluvi[ôo]se|vent[ôo]se|germinal|floréal|prairial|messidor|thermidor|fructidor)\s+an\s+(?:[IVX]+|\d{1,2})(?!\p{L})/iu, CHIFFRES = /(?<!\d)\d{1,2}[/.-]\d{1,2}[/.-]\d{4}(?!\d)/;
    /** écrit après une date, avec une majuscule, mais ce n'est pas un lieu : un degré, un jour, un état, une cause de décès */
    const PASLIEU = /^(?:(?:tres |peu )?(?:etabli|probable|possible|certain|sur|prouve|verifie|confirme|hypothese|suppose|incertain|inconnu|douteux|vraisemblable)e?s?|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|matin|midi|soir|minuit|celibataire|veufs?|veuves?|mariee?s?|divorcee?s?|separee?s?|remariee?s?|jumeaux?|jumelles?|legitime|naturel(?:le)?|posthume|vivante?|decedee?|mort ne|mort nee|jeune|agee?|enfant|sans|avec|chez|voir|selon|d apres|acte|registre|source|tuberculose|phtisie|cholera|grippe|typhoide|typhus|variole|rougeole|scarlatine|dysenterie|diphterie|croup|fievres?|cancer|tumeur|pneumonie|bronchite|pleuresie|congestion|apoplexie|hemorragie|hydropisie|infection|septicemie|gangrene|epilepsie|syncope|convulsions?|couches|vieillesse|senilite|maladie|accident|noyade|noyee?s?|suicide|suicidee?|assassinat|assassinee?|meurtre|tuee?|crise|arret|insuffisance|embolie|mort|naissance|bapteme|deces|inhumation|mariage|contrat|bans)(?: |$)/, pasLieu = s => PASLIEU.test(fold(s)) && (!/^\p{Lu}[\p{L}’']*-\p{L}/u.test(s) || /^mort-n/i.test(s)); // (« Sans-Souci » en est un)
    const ESTLIEU = new RegExp(`^${NOMLIEU}(?:\\s*\\(\\s*(?:${NOMLIEU}|\\d{2,5})\\s*\\)|(?:\\s*,\\s*|\\s+[-–]\\s+)(?:${NOMLIEU}|\\d{2,5})){0,4}$`, 'u');
    /** « Né », « Mort » d'une personne citée : « Valombre, 14 juin 1847 » → {date, place} ; ce qu'on ne sait pas découper reste entier dans text ; « Inconnu », « ? », « vivant en 1840 » → {} ; « baptisé le… » n'est pas « né le… » : la date, et le texte entier avec elle */
    function vie(t) {
        t = String(t || '').replace(/(?<![\p{L}\d])(?:[†‡×°*+]|[xXoO](?=\s))\s*(?=\p{Lu}|\d|(?:vers|le|en|avant|après|ca|à)\s)/gu, '').replace(/\(\s*(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s*\)/giu, ' ').replace(/(?<!\p{L})(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+(?=\d)/giu, '').replace(/\s+/g, ' ').trim(); if (RIEN.test(t) || /(?<!\p{L})(?:vivante?|en vie|vit encore)(?!\p{L})/iu.test(t)) return {}; const net = s => s.replace(/^[\s,;:.(–—-]+|(?<![\s,;:(–—-])[\s,;:(–—-]+$/g, '').trim();
        const D = dates(t), z = CHIFFRES.exec(t) || REPUB.exec(t); let i = -1, j = -1;
        if (z) { i = z.index; j = i + z[0].length; } else if (D.length) { i = D[0].i; j = D[0].j; if (D.length > 1) { if (/^\s*(?:ou|\/)\s*(?:en\s+|le\s+|vers\s+)?$/i.test(t.slice(j, D[1].i)) && D.length === 2) j = D[1].j; else return {date: D[0].raw, text: t}; } }
        const av = net((i < 0 ? t : t.slice(0, i)).replace(/(?:^|[\s,(])(?:le|en|l[’']an)\s*$/iu, '')), ap = i < 0 ? '' : net(t.slice(j)), R = [av, ap].map(s => net(s.replace(/^(?:(?:il|elle)\s+)?(?:est\s+)?(?:née?|naît|naquit|baptisée?|bapt\.|ondoyée?|morte?|décédée?|décède|déc\.|meurt|mourut|inhumée?|inh\.|enterrée?|nati(?:f|ve)|originaire)(?!\p{L})/iu, '')).replace(/^(?:à|aux?|en|de|du|d[’'])\s*(?=[«"“\s]*\p{Lu})/iu, '').replace(/\s*[«»"“”]\s*/g, ' ').replace(/ (?=[,)])/g, '').trim().replace(/\)$/, z => (s.includes('(') && !/^\(/.test(s) ? z : ''))).filter(s => s && !RIEN.test(s));
        const o = i < 0 ? {} : {date: t.slice(i, j).trim()}, dit = /(?<!\p{L})(?:baptis|bapt\.|ondoy|inhum|inh\.|enterr)/iu.test(t) ? {text: t} : {}; if (!R.length) return i < 0 ? {} : {...o, ...dit}; if (R.length === 1 && R[0].length <= 60 && ESTLIEU.test(R[0]) && !pasLieu(R[0])) return {...o, place: R[0], ...dit}; return {...o, text: t};
    }

    /* ═════════ 4. le tri : ce que le document propose ═════════ */
    const LAB = {fait: ['👤', 'Ce qu’il dit de la personne'], gens: ['👥', 'Les gens cités'], fam: ['👪', 'Tes noms de famille'], date: ['📅', 'Dates et événements'], acte: ['📜', 'Actes cités, avec leur cote'], nom: ['✍️', 'Façons d’écrire le nom'], piste: ['🧭', 'À faire, à chercher'], question: ['❓', 'Ce qu’il ne sait pas'], vide: ['🚫', 'Cherché, pas trouvé'], lu: ['📓', 'Déjà lu, à relire'], pas: ['⛔', 'À ne pas confondre'], corr: ['🩹', 'Erreurs corrigées'], lettre: ['✉️', 'Lettres prêtes'], livre: ['📚', 'Livres et sites cités'], releve: ['🗂', 'Grandes listes'], menage: ['🏠', 'Ménages recensés'], essai: ['🔤', 'Noms à essayer'], tableau: ['▦', 'Autres tableaux']};
    const hd = (h, re) => h.findIndex(x => re.test(fold(x)));
    let M0 = null; const mise = () => (M0 ||= (typeof module === 'object' && module.exports ? require('./app-document-lu-mise.js') : (typeof window === 'undefined' ? globalThis : window).LCNDA_DOC_MISE)({fold}));
    let S0 = null; const sens = () => (S0 ||= (typeof module === 'object' && module.exports ? require('./app-document-lu-sens.js') : (typeof window === 'undefined' ? globalThis : window).LCNDA_DOC_SENS)({fold, names, dates, refs, cote, typeOf, memeNom, cleNom, TYPES}));
    let T0 = null; const tabs = () => (T0 ||= (typeof module === 'object' && module.exports ? require('./app-document-lu-tableaux.js') : (typeof window === 'undefined' ? globalThis : window).LCNDA_DOC_TABLEAUX)({fold, names, dates, typeOf, pasLieu, prenoms: (a, b) => quiEst().prenoms(a, b), METIER: sens().METIER, HOMO: sens().HOMO, QUIC: sens().QUIC}));
    const extract = (model, o) => courir(tri(model, o)), extractDoux = (model, o, pause) => doucement(tri(model, o), pause);
    /** une règle qui casse ne ferme jamais le document : ce qui est déjà trouvé reste, et c'est dit (k: 'arret'). o.casse(e) : pour qui cherche la cause (les essais) */
    function* tri(model, o = {}) {
        const out = []; try { return yield* trier(model, o, out); } catch (e) {
            o.casse?.(e); if (typeof console !== 'undefined') console.warn('LCNDA, tri du document :', e?.stack || e); const G = out.filter(x => x.ou?.[0] && model.blocks[x.ou[0].b] && Array.isArray(x.F)); let C = [], ch = () => null; try { C = chapitres(model); ch = i => { let r = null; C.forEach((c, k) => { if (c.i <= i) r = k; }); return r; }; } catch (_) { C = []; }
            for (const x of G) { delete x.dans; delete x.groupe; delete x.lie; x.ch = ch(x.ou[0].b); } return keys(Object.assign(G, {chap: C, acts: new Map(), pas: [], formes: [], memes: [], soucis: [{p: G.at(-1)?.page || model.blocks[0]?.page || 1, k: 'arret'}]}));
        }
    }
    function* trier(model, o, out) {
        const p0 = fold(o.qui || '').split(' ')[0]; appris(model); if (p0.length > 2) apprend(p0);
        for (const b of model.blocks) { if (!(b.i & 255)) yield; if (b.t === 'tr') { const k = b.head.findIndex(h => /^(prenoms?|enfants?)( |$)/.test(fold(h))), v = k >= 0 && b.cells[k]?.text.trim(); if (v && /^\p{Lu}\p{Ll}{2,}$/u.test(v)) apprend(fold(v)); } else { if (/née?\s|[°†]/.test(b.text)) for (const m of b.text.matchAll(/(?<!\p{L}|[.’'-])(\p{Lu}\p{Ll}{2,})(?:-\p{Lu}\p{Ll}+)?\s+(?:(?:de|du|des|la|le)\s+|d[’'])?(\p{Lu}[\p{L}’'-]+)\s*(?:,\s*|\(\s*)?(?:née?\s+(?:le|en|vers|à|au)\s|°\s*\d|†\s*\d)/gu)) if (!PRENOMS.has(fold(m[2]).split(' ')[0]) && !/^(?:monsieur|madame|mademoiselle|veuve|maitre|docteur|famille|les|saint|sainte|une|son|sire|dame|sieur|citoyen|general|capitaine|abbe|comte|baron|marquis)$/.test(fold(m[1]))) apprend(fold(m[1])); for (const m of b.text.matchAll(/(?<!\p{L}|(?<!\p{L})(?:du|de|des|la|le|les|au|aux|à|en|rue|place)\s|d[’']|\p{Lu}[\p{L}’'-]*\.?\s)(\p{Lu}\p{Ll}{2,}),\s+(?:fille|fils)\s+(?:de\s|d[’'])/gu)) apprend(fold(m[1])); } }
        const {blocks: Bk} = model, acts = new Map(), use = new Set(), under = (b, re) => b.sect.some(i => re.test(fold(Bk[i].text)));
        const at = (b, i, j, c) => ({b: b.i, c: c ?? -1, i, j});                                   // une place : bloc, cellule, du caractère i au caractère j
        const whole = (b, c) => c >= 0 ? at(b, 0, b.cells[c].text.length, c) : at(b, 0, b.text.length);
        const add = x => { x.id = out.length; const pl = x.ou.filter(a => a.j > a.i); if (pl.length) x.ou = pl; if (x.s === 'fait' && x.pers) x.s = 'gens'; x.page = Bk[x.ou[0].b].page; x.n = Bk[x.ou[0].b].n; out.push(x); return x; };
        const f = (k, nom, b, i, j, c, v) => { const t = c >= 0 ? b.cells[c].text : b.text; const raw = t.slice(i, j); return {k, nom, raw, v: v ?? raw, a: at(b, i, j, c)}; };
        const ref = (t, b, c) => refs(t).flatMap(r => r.ids).filter((x, i, a) => a.indexOf(x) === i);
        /** un morceau qui résiste ne bloque pas le reste du tri : il est dit (« page 12 : un passage n'a pas pu être trié ») */
        const mal = new Set(), sur = (b, fn) => { try { return fn(); } catch (e) { o.casse?.(e, b); mal.add(b?.page || 1); return null; } };
        const Z = sens(), formes = new Set((o.moi || []).map(String)), MOI = new Set([...formes].map(t => names(t).find(n => n.nom)).filter(Boolean).map(cleNom)), moiN = names(o.qui || '')[0], pre0 = fold(moiN?.prenom || String(o.qui || '').trim().split(' ')[0]);
        // les façons d'écrire son nom que le document donne (« Nom écrit »), sauf les lignes qu'il dit être d'un autre
        sur(null, () => { const L0 = Z.lui(o.qui || ''); for (const b of Bk) if (b.t === 'tr') { const g = hd(b.head, /graphie|^formes?$|orthographe|nom ecrit|ecrit ainsi/), k = hd(b.head, Z.QUIC); if (g < 0 || !b.cells[g]) continue; if (k >= 0 && !Z.mots(b.cells[k]?.text).some(w => L0.noms.has(w))) continue; const w = Z.mots(b.cells[g].text); if (pre0 && w[0] === pre0 && w[1]?.length > 2 && !PRENOMS.has(w[1])) formes.add(pre0 + ' ' + w[1]); } });
        const L1 = Z.lui(o.qui || '', [...formes]), pas = (sur(null, () => Z.homonymes(model, L1)) || []).filter(p => !MOI.has(p.cle)), estPas = t => { const n = names(t).filter(n => n.nom); return pas.find(p => n.some(z => cleNom(z) === p.cle)); };
        /** la personne que le titre au-dessus nomme, s'il n'en nomme qu'une (le titre du document lui-même ne compte pas) */
        const surDe = b => { for (const i of b.sect.slice(-2).reverse()) { const h = Bk[i]; if (i === H0) continue; const N = Z.dansTitre(h.text); if (N.length === 1) return Z.HOMO.test(fold(h.text)) || !N[0].nom && N[0].i > 3 && !L1.pre.includes(fold(N[0].prenom)) ? null : {nom: N[0].raw, titre: h.nom}; if (N.length > 1) return null; } return null; }, H0 = Bk.find(b => b.t === 'h')?.i ?? -1;
        const homoSec = b => b.sect.some(i => Z.HOMO.test(fold(Bk[i].text))), CASE = /^[\s☐□▢☑✓✔☒✗✘·•.–—-]*$/;
        /** la personne d'une ligne ou d'une phrase : le titre au-dessus, un homonyme, ou « les deux » (dans une partie sur les homonymes, un prénom seul ne suffit pas) */
        const situe = (x, b, t) => { const n = estPas(t); if (n) { if (Z.nomme(t, L1, 1)) x.deux = 1; else x.pas = n; } else if (homoSec(b) && !Z.nomme(t, L1, 1) && !names(t).some(z => z.nom && !L1.pre.includes(fold(z.prenom).split(' ')[0]))) x.deux = 1; else { const h = surDe(b); if (h) { const q = pas.find(p => fold(p.nom) === fold(h.nom)); if (q) x.pas = {...q, titre: h.titre}; else x.sur = h; } } return x; };
        /* ── les actes : un numéro (« P3 ») = un acte, avec tout ce que le document en dit ; puis les titres sans numéro (« Acte de mariage, 12 mai 1860 ») et leur ligne de source ── */
        const H = Bk.filter(b => b.t === 'h'), NOMF = {type: 'Quel acte', date: 'Date', source: 'Source', cote: 'Cote', image: 'Image', texte: 'Transcription'}, champ = (k, z) => { const b = Bk[z.b], t = z.c >= 0 ? b.cells[z.c].text : b.text, F = f(k, NOMF[k], b, z.i, z.j, z.c); if (z.loin) F.loin = b.page; if (k === 'texte') { if (!z.copie) F.nom = 'Ce que dit le document'; F.raw = F.v = [t.slice(z.i, z.j), ...(z.plus || []).map(i => Bk[i].text)].join('\n'); F.long = 1; F.plus = (z.plus || []).map(i => whole(Bk[i])); } return F; };
        /** de qui la sorte est dite, quand elle est lue ailleurs que dans le titre de l'acte : « Mort de Rose Mazaud, 3 mai 1851 », « Rose Mazaud meurt au Mas », le titre « Mariages de Rose et de Paul », la ligne « 3 mars 1843 · Mariage · Rose Mazaud · P4 » (mais pas quand une case dit « témoin ») */
        const sortePour = z => {
            const b = Bk[z.b]; if (z.T) return b.cells.flatMap((c, k) => (k === z.c ? [] : names(c.text).filter(n => n.nom).slice(0, 1))).slice(0, 1).map(n => n.raw);
            const t = z.c >= 0 ? b.cells[z.c].text : b.text, av = t.slice(0, z.i).replace(/^.*(?:\p{L}{3}\.|[;:!?])\s+(?=\p{Lu})/su, ''), ap = t.slice(z.j, z.j + 200), o = [];
            if (b.t === 'tr' && z.c >= 0 && !av.trim() && !ap.trim()) { const L = b.cells.filter((c, k) => k !== z.c).map(c => c.text.trim()); if (L.some(c => UNROLE.test(c))) return []; const n = L.map(c => [c, names(c)[0]]).find(([c, n]) => n?.nom && n.raw.length >= c.length - 2); return n ? [n[1].raw] : []; }
            if (/^(?:meurt|mourut|décèd|décéd|naît|naquit|épous|se\s)/iu.test(t.slice(z.i))) { const n = names(av)[0]; return n && !av.slice(0, n.i).replace(NUMACTE, '').trim() && !/témoin|parrain|marraine/iu.test(av) ? [n.raw] : []; }
            if (!/^(?:l[ae]s?|l[’']|une?|son|sa|leurs?)?\s*$/iu.test(av.replace(NUMACTE, ''))) return [];
            let j = 0; for (const n of names(ap)) { if (!(o.length ? /^\s*(?:,|et|,\s*et)\s*(?:de\s+|d[’'])?$/iu : /^\s*(?:de\s+|d[’']|du\s+)(?:la\s+|le\s+)?(?:petite?\s+|jeune\s+|veuve\s+)?$/iu).test(ap.slice(j, n.i))) break; o.push(n.raw); j = n.j; } return o;
        };
        let fini = null; for (const A of sur(null, () => Z.actes(model)) || []) sur(A.def.b, () => {
            if (A.groupe && A.ids.length > 1) { if (fini === A.def.b.i) return; fini = A.def.b.i; } const F = [], b = Bk[A.titre.b], t = A.titre.c >= 0 ? b.cells[A.titre.c].text : b.text, titre = t.slice(A.titre.i, A.titre.j).trim(), T = A.F.type && (A.F.type.T ? TYPES.find(z => z[0] === A.F.type.T) : typeOf((z => (z.c >= 0 ? Bk[z.b].cells[z.c].text : Bk[z.b].text).slice(z.i, z.j))(A.F.type)));
            if (T) F.push({...champ('type', A.F.type), v: T[2]}); if (A.F.date) F.push(champ('date', A.F.date)); const debut = A.titre.i; names(titre).slice(0, 2).forEach(n => F.push(f('qui', 'Qui', b, debut + n.i, debut + n.j, A.titre.c)));
            for (const k of ['source', 'cote', 'image']) if (A.F[k]) F.push(champ(k, A.F[k])); const src = A.F.source, st = src ? (src.c >= 0 ? Bk[src.b].cells[src.c].text : Bk[src.b].text).slice(src.i, src.j) : '', no = /(?<!\p{L})acte\s*(?:n°?\s*)?\d+/iu.exec(st); if (no) F.push(f('num', 'Acte n°', Bk[src.b], src.i + no.index, src.i + no.index + no[0].length, src.c)); if (A.F.texte) F.push(champ('texte', A.F.texte));
            const x = add({s: 'acte', ty: T?.[0] || '', ico: T?.[1] || '📜', titre: A.def.b.t === 'h' && A.titre.c < 0 ? A.def.b.nom : (A.id + '. ' + titre).slice(0, 300), F, ou: [A.titre.c >= 0 ? A.titre : whole(b), ...(src && src.b !== b.i ? [{b: src.b, c: src.c, i: src.i, j: src.j}] : [])], refs: [], ids: A.ids, sec: A.sec, cites: A.cites, nommes: A.qui, doute: PRUDENCE.exec(st)?.[0] || ''}); const pour = T ? sortePour(A.F.type) : []; if (pour.length) x.pour = pour;
            situe(x, A.def.b, titre); if (x.deux && !Z.ILS.test(titre) && !names(titre).length) delete x.deux; A.ids.forEach(id => acts.set(id, x.id)); if (A.def.rang < 2) for (let i = A.sec[0] + 1; i < A.sec[1]; i++) Bk[i].act = x.id; for (const d of A.defs) if (d.rang !== 2 && d.b.t !== 'h' && Bk[d.b.i].act === undefined) { Bk[d.b.i].act = x.id; for (let i = d.b.i + 1; d.rang < 2 && i < (d.sec?.[1] || 0); i++) if (Bk[i].act === undefined) Bk[i].act = x.id; }
        });
        H.forEach((h, k) => sur(h, () => {
            if (h.act !== undefined || [...acts.values()].some(i => out[i].sec[0] === h.i)) return; const dits = refs(h.text.slice(0, 40))[0]; if (dits && dits.i < 9 && dits.ids.every(id => acts.has(id))) return; const m = /^(?:(?:Pièce|Piece|Acte|Document|Doc\.?|N°|Annexe)\s+)?([A-Z]{1,2})?\s?(\d{1,3})((?:\s*(?:à|et|-|–)\s*[A-Z]?\d{1,3})*)\s*[.:)–-]\s*(.+)$/.exec(h.text) || null, next = H.slice(k + 1).find(x => x.lvl <= h.lvl), end = next ? next.i : Bk.length, sec = Bk.slice(h.i + 1, end), src = sec.slice(0, 3).find(b => b.sect.at(-1) === h.i /* pas la source du premier acte d'un chapitre « Les actes » */ && (b.t === 'cap' || b.t === 'p' && b.text.length < 260) && /\b(AD|AN|SHD|AM|Archives|archives|registre|image|folio|f°|cote|Mairie|minutes?|Juge de paix)\b/.test(b.text) && (cote(b.text) || /image|acte n|Juge|minute/i.test(b.text)));
            const T = typeOf(m ? m[4] : h.text), D = dates(h.text)[0]; if (!m && !(src && D && T && (D.d || /^(recensement|succession|notoriete)$/.test(T[0])))) return; if (m && !m[1] && !src) return; if (!src && !D) return;
            const ids = m && m[1] ? [m[1] + m[2], ...refs(m[1] + m[2] + m[3]).flatMap(r => r.ids), ...(m[3].match(/[A-Z]\d{1,3}/g) || [])] : [], q = Z.copies(Bk, h, sec);
            const F = []; const ti = m ? h.text.indexOf(m[4]) : 0; if (T) { const z = T[3].exec(h.text.slice(ti)); F.push({...f('type', 'Quel acte', h, ti + z.index, ti + z.index + z[0].length, -1), v: T[2]}); }
            if (D) F.push(f('date', 'Date', h, D.i, D.j, -1)); names(h.text.slice(ti)).slice(0, 2).forEach(n => F.push(f('qui', 'Qui', h, ti + n.i, ti + n.j, -1)));
            if (src) { const c = cote(src.text), i = c ? src.text.indexOf(c) : -1; F.push(f('source', 'Source', src, 0, src.text.length, -1)); if (i >= 0) F.push(f('cote', 'Cote', src, i, i + c.length, -1)); const im = /\b(?:image|images|im\.|vue|photo|folio|f°)\s*n?°?\s*(\d+[a-z]*(?:\s?(?:dr\.|g\.|droite|gauche|recto|verso))?)/i.exec(src.text); if (im) F.push(f('image', 'Image', src, im.index, im.index + im[0].length, -1)); const ac = /\bacte\s*n?°?\s*(\d+)/i.exec(src.text); if (ac) F.push(f('num', 'Acte n°', src, ac.index, ac.index + ac[0].length, -1)); }
            if (q.length) F.push({k: 'texte', nom: 'Transcription', raw: q.map(b => b.text).join('\n'), v: q.map(b => b.text).join('\n'), a: whole(q[0]), long: 1, plus: q.slice(1).map(b => whole(b))}); else { const z = Z.legende(h, sec); if (z) F.push({...f('texte', 'Transcription', Bk[z.b], z.i, z.j, -1), long: 1}); }
            const x = add({s: 'acte', ty: T?.[0] || '', ico: T?.[1] || '📜', titre: h.nom, F, ou: [whole(h), ...(src ? [whole(src)] : [])], refs: [], ids: [...new Set(ids)], sec: [h.i, end], doute: src && PRUDENCE.test(src.text) ? PRUDENCE.exec(src.text)[0] : ''}); situe(x, h, h.text);
            ids.forEach(id => acts.set(id, x.id)); sec.forEach(b => b.act = x.id);
        }));
        /* ── quelqu'un, et ce que le document en dit au même endroit (la ligne d'un tableau, une fiche) : un seul nom = une seule proposition, avec ses faits et la page de chacun ── */
        const Tb = tabs(), GL = new Map(), ICOF = {pere: '👤', mere: '👤', enfant: '👶', note: '📝'}, ENV = [], estLui = n => !!n.nom && L1.pre.length > 0 && L1.pre.includes(fold(n.prenom).split(' ')[0]) && Z.mots(n.nom).length > 0 && Z.mots(n.nom).every(w => L1.noms.has(w)), an4 = v => dates(v || '')[0]?.y || 0;
        const quelquun = (p, tb = null) => {
            const v = k => p[k]?.v || '', n = {prenom: v('prenom'), nom: v('nom')}, cle = n.prenom && n.nom ? cleNom(n) : fold(p.dit), ty = z => TYPES.find(t => t[0] === z.ty), rf = p.refs || [];
            if (!p.lien && (estLui(n) || L1.pre.includes(fold(p.dit)))) { for (const z of p.faits) if (z.ty !== 'note' && z.v && !/voir (?:plus|ci|page|chapitre)/i.test(z.v)) { const D = dates(z.v)[0], b = Bk[z.a.b], vit = !z.nom && VIE.test(z.ty) ? z.ty === 'mariage' ? Tb.noces(z.v) : vie(z.v) : null; if (vit) { const pl = (w, k, nom) => { const i = w ? z.v.indexOf(w) : -1; return i < 0 ? [] : [f(k, nom, b, z.a.i + i, z.a.i + i + w.length, z.a.c)]; }; add({s: 'fait', ico: ty(z)[1], ty: z.ty, titre: ty(z)[2], pers: '', deg: '', degTxt: '', F: [{k: 'valeur', nom: ty(z)[2], raw: z.v, v: z.v.replace(/^\s*(?:[°†‡×*+]|[xXoO](?=\s))\s*/, ''), a: z.a}, ...pl(vit.date, 'date', 'Date'), ...pl(vit.place, 'lieu', 'Lieu'), ...pl(vit.nom, 'qui', 'Qui')], ou: [z.a, p.ou[0]], refs: rf, sous: ''}); continue; } add({s: 'fait', ico: ty(z)?.[1] || '👤', ty: ty(z)?.[0] || '', titre: z.nom || ty(z)?.[2] || 'Une info', pers: '', deg: p.deg || '', degTxt: p.degTxt || '', F: [{k: 'valeur', nom: z.nom || ty(z)?.[2] || 'Une info', raw: z.v, v: z.v, a: z.a}, ...(D && ty(z) && VIE.test(z.ty) ? [f('date', 'Date', b, z.a.i + D.i, z.a.i + D.j, z.a.c)] : []), ...(z.lieu ? [{k: 'lieu', nom: 'Lieu', raw: z.lieu.v, v: z.lieu.v, a: z.lieu.a}] : [])], ou: [z.a, ...(z.lieu ? [z.lieu.a] : []), p.ou[0]], refs: rf, sous: ''}); } return null; }
            const F = p.qui ? [p.qui] : [p.prenom || {k: 'prenom', nom: 'Prénom', raw: '', v: '', a: {...p.ou[0], j: p.ou[0].i}}, p.nom || {k: 'nom', nom: SENS('Nom', 'surname'), raw: '', v: '', a: {...p.ou[0], j: p.ou[0].i}}], faits = p.faits.filter(z => z.v || z.lieu?.v).map(z => ({ico: ty(z)?.[1] || ICOF[z.ty] || '📝', ...z, ...(p.deg ? {deg: p.deg} : {}), ...(rf.length ? {refs: rf} : {})}));
            const an = (L, k) => an4(L.find(z => z.ty === k)?.v), autre = y => (tb && y.tbs.has(tb)) || ['naissance', 'mort'].some(k => { const a = an(y.faits, k), b = an(faits, k); return a && b && Math.abs(a - b) > 3; }), L = GL.get(cle) || GL.set(cle, []).get(cle), old = L.find(y => !autre(y)), mets = v => (sens().listeDe(v) || [{i: 0, j: v.length}]).map(g => fold(v.slice(g.i, g.j))), pareil = (a, b) => { if (a.ty !== b.ty) return false; if (fold(a.v) === fold(b.v) && fold(a.lieu?.v || '') === fold(b.lieu?.v || '')) return true; if (a.ty === 'metier' && !a.lieu && !b.lieu) { const A = mets(a.v), B = mets(b.v); return A.every(w => B.includes(w)) || B.every(w => A.includes(w)); } if (!VIE.test(a.ty) || a.lieu || b.lieu) return false; const p = a.ty === 'mariage' ? Tb.noces(a.v) : vie(a.v), q = a.ty === 'mariage' ? Tb.noces(b.v) : vie(b.v), d = dates(p.date || '')[0], e = dates(q.date || '')[0]; return !!d && !!e && d.iso === e.iso && !p.text && !q.text && (!p.place || !q.place || fold(p.place) === fold(q.place)) && (!p.nom || !q.nom || memeNom(p.nom, q.nom)) && /bapt|ondoy/i.test(a.v) === /bapt|ondoy/i.test(b.v) && /inhum|enterr/i.test(a.v) === /inhum|enterr/i.test(b.v); };
            if (old) { for (const z of faits) { const y = old.faits.find(y => pareil(y, z)); if (y) { (y.aussi ||= []).push(z.a); if ((VIE.test(y.ty) || y.ty === 'metier') && z.v.length > y.v.length + 3) { y.aussi.push(y.a); y.aussi.splice(y.aussi.indexOf(z.a), 1); Object.assign(y, {v: z.v, a: z.a}); } } else old.faits.push(z); } if (old.ou.length < 40) old.ou.push(p.ou[0]); old.refs.push(...rf.filter(r => !old.refs.includes(r))); for (const a of p.aussi || []) if (!old.aussi.some(z => fold(z.nom) === fold(a.nom))) old.aussi.push(a); if (p.lien && !old.lien) { old.lien = p.lien; old.de = p.de; } if (tb) old.tbs.add(tb); old.fois++; return old; }
            const x = add({s: 'gens', cle, ico: '👤', titre: p.dit, pers: p.dit, ...(p.deg ? {deg: p.deg, degTxt: p.degTxt} : {}), F: [...F, ...(p.preuve ? [p.preuve] : [])], faits, aussi: [...(p.aussi || [])], ou: [p.ou[0]], refs: [...rf], fois: 1, tbs: new Set(tb ? [tb] : []), ...(p.lien ? {lien: p.lien, de: p.de || []} : {})}), h = estPas(p.dit); if (h && !p.lien) x.pas = h; L.push(x); return x;
        };
        /** les noms que le titre au-dessus donne (« Les enfants de Rose Durand ») ; [] : la personne du document */
        const deQui = b => { for (const i of b.sect.slice(-2).reverse()) { if (i === H0) continue; const N = Z.dansTitre(Bk[i].text).filter(n => n.nom); if (N.length) return N.some(estLui) ? [] : N.slice(0, 2).map(n => n.raw); } return []; };
        /** la ligne b d'un tableau « gens » (g : ses colonnes) → quelquun() */
        const ligneGens = (b, g, h, tb, o = {}) => {
            const p = Tb.personne(b, g, h, o.sauf); if (!p) return; use.add(b.i); const pl = z => at(b, z.i, z.j, z.c), t = z => b.cells[z.c].text.slice(z.i, z.j), kq = g.nom >= 0 ? g.nom : g.prenom, fx = (z, k, nom) => z && f(k, nom, b, z.i, z.j, z.c);
            return quelquun({dit: p.dit, prenom: fx(p.prenom, 'prenom', 'Prénom'), nom: fx(p.nom, 'nom', SENS('Nom', 'surname')), qui: fx(p.qui, 'qui', SENS('Nom', 'surname')), ou: [p.prenom && p.nom && p.prenom.c === p.nom.c ? at(b, Math.min(p.prenom.i, p.nom.i), Math.max(p.prenom.j, p.nom.j), kq) : whole(b, kq)], refs: ref(b.text), lien: g.lien, ...(g.lien ? {de: deQui(b)} : {}), aussi: p.aussi.map(z => ({nom: z.nom, a: pl(z)})), ...o,
                faits: p.faits.map(z => ({ty: z.ty, nom: z.nom, v: [t(z), ...(z.plus || []).map(q => b.cells[z.c].text.slice(...q))].join(' ; '), a: z.i < z.j ? pl(z) : pl(z.lieu), ...(z.lieu ? {lieu: {v: t(z.lieu), a: pl(z.lieu)}} : {}), ...(z.plus ? {plus: z.plus.map(q => at(b, q[0], q[1], z.c))} : {})}))}, tb);
        };
        /** l'année d'un tableau : dans le titre au-dessus, dans la ligne juste avant, ou dans l'acte qui le contient → un champ, vide si le document ne la dit pas */
        const annee = b => { for (const q of [Bk[b.sect.at(-1)], Bk[b.i - 1], Bk[b.sect.at(-2)]]) { if (!q || q.t === 'tr' || q.i === H0) continue; const D = dates(q.text).filter(d => !d.y2); if (D.length === 1 || D.length && q.t === 'h') return {...f('an', 'Année', q, D[0].i, D[0].j, -1), v: String(D[0].y)}; } const F = b.act !== undefined && out[b.act]?.F.find(F => F.k === 'date'), D = F && dates(F.v)[0]; return D ? {...F, k: 'an', nom: 'Année', v: String(D.y)} : {k: 'an', nom: 'Année', raw: '', v: '', a: at(b, 0, 0, 0)}; };
        /** un tableau que l'app ne connaît pas : montré tel quel, c'est à la personne de dire quoi en faire */
        const aPartT = (tb, G) => { const R = tb.rows, h = tb.head, b = R[0], z = R[R.length - 1]; if (!b.tt || R.length < 2 || h.filter(Boolean).length < (h.length > 2 ? 2 : 1) || R.some(b => use.has(b.i)) || G?.k === 'envoi') return; add({s: 'tableau', ico: '▦', titre: Bk[b.sect.at(-1)]?.nom || h.filter(Boolean).join(' · '), F: [f('col', 'Colonnes', b, 0, 0, 0, h.map(c => c || '…').join(' · ')), f('n', SENS('Lignes', 'lines'), b, 0, 0, 0, String(R.length))], ou: [whole(b)], n0: R.length, refs: [], T: {lignes: R.map(b => b.i), tete: h}, L: {de: b.i, a: z.i, k: h.map(fold).join('|'), c: b.cells.length, sous: b.sect.at(-1) ?? -1}}); };
        /* ── les tableaux ── */ yield;
        const grand = o.grand || 80, big = new Set(), CH = chapitres(model), chDe = i => { let a = 0, z = CH.length - 1, r = -1; while (a <= z) { const m = a + z >> 1; if (CH[m].i <= i) { r = m; a = m + 1; } else z = m - 1; } return r; };
        /** une longue liste = une seule proposition, à ouvrir d'un bloc : son titre est celui qui couvre toutes ses lignes ; si le document annonce leur nombre, il est contrôlé */
        const liste = (R, h) => sur(R[0], () => {
            const z = R[R.length - 1], com = R[0].sect.filter(i => z.sect.includes(i) && (i !== H0 || R[0].sect.length < 2)).at(-1) ?? -1, x = {s: 'releve', ico: '🗂', titre: com >= 0 ? Bk[com].nom : h.filter(Boolean).join(' · ') || Bk[R[0].sect.at(-1)]?.nom || R[0].text.slice(0, 80), F: [], ou: [whole(R[0])], n0: R.length, refs: [], L: {de: R[0].i, a: z.i, k: h.map(fold).join('|'), c: R[0].cells.length, sous: com, ...(R[0].lst ? {lst: 1} : {})}}, P = new Map();
            for (const b of R) { use.add(b.i); big.add(b.i); const i = b.sect.find(i => i > com && !LETTRE.test(Bk[i].nom)); if (i !== undefined) P.set(i, (P.get(i) || 0) + 1); }
            x.F.push(f('col', 'Colonnes', R[0], 0, 0, 0, h.some(Boolean) ? h.map(c => c || '…').join(' · ') : String(h.length)), f('n', SENS('Lignes', 'lines'), R[0], 0, 0, 0, String(R.length)));
            const bout = /(?:^|[(,:;–—-]\s*)(\d{1,3}(?:[\s.]\d{3})+|\d+)\s+(?:autres\s+)?(?:lignes?|noms?|hommes?|femmes?|personnes?|entrées?|fiches?|actes?|individus?)\s*\)?\s*$/iu; /* « Atelier du Pont, 84 noms » */
            const dit = i => { const h = bout.exec(Bk[i].nom); if (h) return +h[1].replace(/\D/g, ''); for (let k = i + 1; k < i + 4 && Bk[k] && !/^(tr|h)$/.test(Bk[k].t); k++) { const m = /^(\d{1,3}(?:[\s.]\d{3})+|\d+)\s+(?:autres\s+)?(?:lignes?|noms?|hommes?|femmes?|personnes?|entrees?|fiches?|actes?|individus?)\b/.exec(fold(Bk[k].text)); if (m) return +m[1].replace(/\D/g, ''); } return 0; };
            if (P.size > 1) x.parts = [...P].map(([i, n]) => [Bk[i].nom, n, dit(i)]); add(x);
        });
        const LS = new Map(); for (const b of Bk) if (b.lst && b.t === 'tr') { const k = chDe(b.i) + '|' + b.cells.length + '|' + b.head.map(fold).join('|'); (LS.get(k) || LS.set(k, []).get(k)).push(b); }
        for (const R of LS.values()) if (R.length > grand) liste(R, R[0].head);
        const T = []; let t = null; for (const b of Bk) { if (big.has(b.i)) { t = null; continue; } if (b.t !== 'tr') { if (b.t !== 'cap') t = null; continue; } const k = b.head.map(fold).join('|'); if (!t || t.k !== k) T.push(t = {k, head: b.head, rows: []}); t.rows.push(b); }
        const merged = []; for (const x of T) { const y = merged.find(z => z.k === x.k && x.k.replace(/\|/g, '') && x.rows[0].page - z.rows[z.rows.length - 1].page < 2); y ? y.rows.push(...x.rows) : merged.push(x); }
        for (const m of merged) if (m.rows.length > grand) liste(m.rows, m.head);
        const suite = m => m.rows.length > 20 && out.some(x => x.s === 'releve' && chDe(x.L.de) >= 0 && chDe(x.L.de) === chDe(m.rows[0].i) && m.head.filter((h, i) => h && fold(h) === x.L.k.split('|')[i]).length > 1); // la même liste, continuée avec d'autres colonnes
        yield; for (const tb of merged) sur(tb.rows[0], () => {
            if (big.has(tb.rows[0].i)) return; if (suite(tb)) { liste(tb.rows, tb.head); return; }
            const h = tb.head, c = {q: hd(h, /^(question|champ|info|quoi|sujet)/), v: hd(h, /ce qu(?:e l)? on (?:peut (?:en )?dire|(?:en )?sait)|valeur|reponse/), d: hd(h, /degre|certitude|fiabilite/), p: hd(h, /preuve|source|reference/), date: hd(h, /^(date|dates|annee|quand)/), ev: hd(h, /evenement|fait|ce qui se passe|quoi/), g: hd(h, /graphie|^formes?$|orthographe|nom ecrit|ecrit ainsi/), age: hd(h, /^age/), doc: hd(h, /document|acte|registre/), cote: hd(h, /^cotes?\b/), act: hd(h, /action|demarche|a faire|que faire/), att: hd(h, /attend|ce qu elle peut donner|resultat|ce que je regarde/), pri: hd(h, /priorite|ordre/), faux: hd(h, /disait|affirmation|faux|erreur/), vrai: hd(h, /^c est|ce que disent|corrig/), nom: hd(h, /^(nom|noms|personne|homme|prenom)/), concl: hd(h, /conclusion/), quic: hd(h, Z.QUIC), lu: hd(h, Z.LU), res: hd(h, Z.RES), pc: hd(h, /^(pieces?|actes?|documents?)( |$)/)};
            const R = tb.rows, cx = (b, k) => k >= 0 && b.cells[k] ? b.cells[k].text : '', tout = (b, k) => f('', '', b, 0, cx(b, k).length, k), fc = (k, nom, b, col) => ({...tout(b, col), k, nom}); c.box = h.findIndex((z, k) => CASE.test(z) && R.every(b => CASE.test(cx(b, k))) && R.some(b => cx(b, k))); if (c.faux < 0) c.vrai = -1;
            const lire = (s, mk) => { for (const b of R) sur(b, () => { const x = mk(b); if (x) { use.add(b.i); add({s, ...x, refs: x.refs || []}); } }); };
            // un carnet de recherche : où, ce que j'ai lu, le résultat ; la réponse décide (« rien » : pas trouvé ; « trouvé » : déjà lu)
            if (c.res < 0 && c.lu >= 0) { const k = h.length - 1, n = R.filter(b => Z.NON.test(fold(cx(b, k)))).length; if (k !== c.lu && n * 2 > R.length) c.res = k; }
            const lieu0 = c.lu >= 0 && c.res >= 0 ? h.findIndex((z, k) => k !== c.lu && k !== c.res) : -1;
            const rep = (b, k, t) => { const z = Z.reponse(t); return {s: z.k === 'rien' ? 'vide' : 'lu', rep: z.k || 'vide', reste: z.reste, ico: z.k === 'rien' ? '🚫' : '📓'}; };
            const b0 = R[0], av = Bk[b0.i - 1]; let G = c.faux >= 0 && c.vrai >= 0 || c.quic >= 0 && c.date >= 0 || c.date >= 0 && c.g >= 0 ? null : Tb.genre(h, R, {titre: b0.sect.length ? Bk[b0.sect.at(-1)].nom : '', avant: av && /^(p|cap|li|q)$/.test(av.t) ? av.text : '', dessus: b0.sect.slice(0, -1).map(i => Bk[i].nom)});
            if (G?.k === 'gens' && !G.lien && !G.S.some(z => z && z.ty !== 'age') && (c.concl >= 0 || lieu0 >= 0 || c.cote >= 0 || c.act >= 0 || c.box >= 0 || c.quic >= 0 && homoSec(b0))) G = null; // un carnet de recherche, un plan d'action
            if (c.faux >= 0 && c.vrai >= 0) lire('corr', b => ({ico: '🩹', titre: cx(b, c.faux), F: [f('faux', 'Il disait', b, 0, cx(b, c.faux).length, c.faux), f('vrai', 'Il corrige', b, 0, cx(b, c.vrai).length, c.vrai)], ou: [whole(b, c.vrai), whole(b, c.faux)]}));
            else if (c.d >= 0 && c.q < 0 && c.v < 0 && G?.k === 'gens') for (const b of R) sur(b, () => ligneGens(b, G, h, tb, {sauf: [c.d, c.p], deg: degre(cx(b, c.d)), degTxt: cx(b, c.d), ...(c.p >= 0 && cx(b, c.p) ? {preuve: fc('preuve', 'Preuve citée', b, c.p), refs: ref(cx(b, c.p))} : {})}));
            else if (c.d >= 0 && (c.v >= 0 || c.q >= 0 || c.nom >= 0)) { let avant = null; lire('fait', b => {
                const qk = c.q >= 0 ? c.q : c.nom >= 0 ? c.nom : 0, dg = degre(cx(b, c.d)), rf = ref(cx(b, c.p)), F = [], v = c.v >= 0 ? [c.v] : h.map((_, k) => k).filter(k => k !== qk && k !== c.d && k !== c.p), suite = !cx(b, qk); if (suite && !(avant && c.q >= 0)) return null; if (!suite) avant = b; const Bq = suite ? avant : b, q = cx(Bq, qk), ty = typeOf(q), vie = !!ty && /mort|naissance|mariage/.test(ty[0]); // une première case vide : la question d'avant continue
                const x = {ico: ty?.[1] || '👤', ty: ty?.[0] || '', titre: q, pers: '', deg: dg, degTxt: cx(b, c.d), F, refs: rf, sous: Bk[b.sect.at(-1)]?.nom || ''};
                for (const k of v) if (cx(b, k)) { if (c.v < 0 && v.length > 1) { F.push(f('val' + k, h[k], b, 0, cx(b, k).length, k)); continue; } // une seule autre colonne, quel que soit son titre : c'est la réponse
                    const t = cx(b, k), z = Z.valeur(t, vie); F.push(f('valeur', q, b, z.v[0], z.v[1], k)); if (z.com) F.push({...f('com', 'Commentaire', b, z.com[0], z.com[1], k), ...(z.com[1] - z.com[0] > 70 ? {long: 1} : {})}); const l = Z.METIER.test(fold(q)) ? Z.listeDe(t, z.v[0], z.v[1]) : null; if (l) { x.ty = 'metier'; x.liste = l.map(g => ({v: t.slice(g.i, g.j), a: at(b, g.i, g.j, k), ...(g.date ? {date: t.slice(...g.date)} : {})})); } }
                const D = c.v >= 0 ? dates(cx(b, c.v)) : []; if (vie && D.length) F.push(f('date', 'Date', b, D[0].i, D[0].j, c.v));
                if (c.p >= 0 && cx(b, c.p)) F.push(f('preuve', 'Preuve citée', b, 0, cx(b, c.p).length, c.p));
                const pers = c.nom >= 0 && c.q < 0 ? cx(b, c.nom) : ''; if (pers) { const n = names(pers)[0]; F.unshift(f('qui', SENS('Nom', 'surname'), b, 0, pers.length, c.nom)); return {s: 'gens', cle: n?.nom ? cleNom(n) : fold(pers), ico: '👤', titre: pers, pers, deg: dg, degTxt: cx(b, c.d), F, ou: [whole(b, c.nom), ...v.filter(k => cx(b, k)).map(k => whole(b, k))], refs: rf}; }
                const hs = surDe(b); if (hs) x.sur = hs; return {...x, ou: [...v.filter(k => cx(b, k)).map(k => whole(b, k)), whole(Bq, qk)]}; }); }
            else if (c.quic >= 0 && c.nom >= 0 && c.date < 0 && homoSec(R[0])) lire('pas', b => cx(b, c.nom) && ({ico: '⛔', titre: cx(b, c.nom), F: [fc('nom', 'À ne pas confondre', b, c.nom), ...h.map((_, k) => k).filter(k => k !== c.nom && cx(b, k)).map(k => fc(k === c.quic ? 'quic' : 'n' + k, h[k] || 'Note', b, k))], ou: [whole(b, c.nom), whole(b, c.quic)], refs: ref(b.text)}));
            else if (c.date >= 0 && c.g >= 0) lire('nom', b => { if (!cx(b, c.g)) return null; const x = {ico: '✍️', titre: cx(b, c.g), F: [f('nom', 'Écrit ainsi', b, 0, cx(b, c.g).length, c.g), f('date', 'Date', b, 0, cx(b, c.date).length, c.date), ...(c.doc >= 0 && c.doc !== c.g ? [f('doc', 'Dans', b, 0, cx(b, c.doc).length, c.doc)] : []), ...(c.age >= 0 && cx(b, c.age) ? [fc('age', 'Âge dit', b, c.age)] : [])], ou: [whole(b, c.g), whole(b, c.date)], refs: ref(b.text)};
                if (c.quic >= 0) { const t = cx(b, c.quic), w = Z.mots(t), moi = w.some(z => L1.noms.has(z) || L1.pre.includes(z)) || /^(lui|elle|c est (?:lui|elle|bien))( |$)/.test(fold(t)); if (t) x.F.push(fc('quic', h[c.quic], b, c.quic)); if (/^(?:les |tous )(?:deux|trois)/.test(fold(t))) x.deux = 1; else if (t && !moi && !/^(?:inconnu|on ne sait|incertain|peut etre)/.test(fold(t))) x.pas = pas.find(p => Z.mots(p.nom).some(z => w.includes(z))) || {nom: t, cle: fold(t), ou: [whole(b, c.quic)]}; } return x; });
            else if (G?.k === 'gens') for (const b of R) sur(b, () => ligneGens(b, G, h, tb));
            else if (G?.k === 'menage') { // les gens d'un même foyer ; une colonne « Maison » ou « Ménage » en sépare plusieurs
                const M = []; let m = null; for (const b of R) { const k = G.feu >= 0 ? cx(b, G.feu).trim() : ''; if (!m || k && k !== m.k) M.push(m = {k, R: []}); m.R.push(b); }
                for (const m of M) sur(m.R[0], () => { const col = (b, k) => (k >= 0 && cx(b, k).trim() ? {v: cx(b, k), a: whole(b, k)} : null), dits = [G.nom, G.prenom, G.age, G.sit, G.metier, G.lieu, G.feu]; m.R.forEach(b => use.add(b.i));
                    add({s: 'menage', ico: '🏠', ty: 'recensement', titre: (Bk[b0.sect.at(-1)]?.nom || 'Ménage') + (M.length > 1 && m.k ? ' · ' + h[G.feu] + ' ' + m.k : ''), F: [annee(m.R[0])], ou: m.R.map(b => whole(b)), refs: ref(m.R.map(b => b.text).join(' ')), ...(m.R[0].act !== undefined ? {dansActe: m.R[0].act} : {}),
                        membres: m.R.map(b => ({b: b.i, nom: col(b, G.nom), prenom: col(b, G.prenom), age: col(b, G.age), situ: col(b, G.sit), metier: col(b, G.metier), lieu: col(b, G.lieu), plus: h.map((z, k) => k).filter(k => !dits.includes(k) && cx(b, k).trim()).map(k => ({nom: h[k], v: cx(b, k), a: whole(b, k)}))}))}); });
            } else if (G?.k === 'essai') sur(b0, () => { // des noms à essayer dans les recherches, chacun à cocher
                const E = []; for (const b of R) { use.add(b.i); const t = cx(b, G.nom), pour = G.pour >= 0 ? cx(b, G.pour) : ''; for (const m of t.matchAll(/[^,;/]+/g)) { const v = m[0].trim(); if (!v) continue; const i = m.index + m[0].indexOf(v); if (!E.some(e => fold(e.v) === fold(v))) E.push({v, a: at(b, i, i + v.length, G.nom), ...(pour ? {pour: {nom: h[G.pour], v: pour, a: whole(b, G.pour)}} : {}), plus: h.map((z, k) => k).filter(k => ![G.nom, G.pour, G.rang].includes(k) && cx(b, k).trim()).map(k => ({nom: h[k], v: cx(b, k)}))}); } }
                add({s: 'essai', ico: '🔤', titre: Bk[b0.sect.at(-1)]?.nom || h[G.nom], F: [], essais: E, ou: R.map(b => whole(b, G.nom)), refs: []}); });
            else if (G?.k === 'envoi') for (const b of R) { const q = cx(b, G.quand); if (q) ENV.push({b, k: G.quand, nom: h[G.quand], rang: ENV.length + 1, qui: fold(b.cells.filter((_, k) => k !== G.num && k !== G.quand).map(z => z.text).join(' ')), nums: (cx(b, G.num).match(/\d+/g) || []).map(Number)}); }
            else if (G?.k === 'noces') lire('date', b => { const a = cx(b, G.lui), e = cx(b, G.elle), n1 = names(a)[0], n2 = names(e)[0]; if (!a.trim() || !e.trim() || !cx(b, G.date)) return null; return {ico: '💍', ty: 'mariage', titre: [a, e].join(' × '), homme: n2 && estLui(n2) ? n2.raw : n1?.nom ? n1.raw : a.split(/[,(]/)[0].trim(), F: [fc('date', 'Date', b, G.date), fc('qui', h[G.lui], b, G.lui), fc('qui', h[G.elle], b, G.elle), ...h.map((_, k) => k).filter(k => ![G.lui, G.elle, G.date].includes(k) && cx(b, k)).map(k => fc('n' + k, h[k] || 'Note', b, k))], ou: [whole(b, G.lui), whole(b, G.elle), whole(b, G.date)], refs: ref(b.text), D: !!dates(cx(b, G.date))[0]}; });
            else if (G?.k === 'actes') lire('date', b => { const kq = G.nom >= 0 ? G.nom : G.prenom, q = [...new Set([G.prenom, G.nom])].filter(k => k >= 0).map(k => cx(b, k)).join(' ').trim(), n = names(q)[0], T = TYPES.find(t => t[0] === G.ty), V = h.map((_, k) => k).filter(k => ![G.nom, G.prenom, G.date].includes(k) && cx(b, k)); if (!q || !cx(b, G.date)) return null; return {ico: T[1], ty: G.ty, titre: [q, ...V.map(k => (h[k] ? h[k] + ' : ' : '') + cx(b, k))].join(' ; '), homme: n?.nom ? n.raw : q.split(/[,(]/)[0].trim(), F: [fc('date', 'Date', b, G.date), fc('qui', h[kq] || 'Qui', b, kq), ...V.map(k => fc('n' + k, h[k] || 'Note', b, k))], ou: [whole(b, kq), whole(b, G.date)], refs: ref(b.text), D: !!dates(cx(b, G.date))[0]}; });
            else if (c.date >= 0 && c.age >= 0 && c.ev < 0) lire('date', b => { // un âge n'est pas un événement : « âge déclaré », avec la date et l'acte où il est écrit
                if (!cx(b, c.age) || !cx(b, c.date)) return null; const t = cx(b, c.age), F = [f('date', 'Date', b, 0, cx(b, c.date).length, c.date), fc('age', 'Âge déclaré', b, c.age)]; if (c.nom >= 0 && cx(b, c.nom)) F.push(fc('qui', 'Qui', b, c.nom)); if (c.pc >= 0 && cx(b, c.pc)) F.push(fc('doc', 'Dans', b, c.pc)); h.forEach((z, k) => { if (![c.date, c.age, c.nom, c.pc].includes(k) && cx(b, k)) F.push(fc('n' + k, z || 'Note', b, k)); }); if (!/\d|ans|âge|age|mois|jours/i.test(t)) return null;
                return situe({ico: '🎂', ty: 'age', titre: t, ...(c.nom >= 0 && cx(b, c.nom) ? {homme: cx(b, c.nom)} : {}), F, ou: [whole(b, c.age), whole(b, c.date)], refs: ref(b.text)}, b, b.text); });
            else if (lieu0 >= 0) lire('vide', b => { if (!cx(b, c.lu) && !cx(b, c.res)) return null; const z = rep(b, c.res, cx(b, c.res)), k0 = cx(b, lieu0) ? lieu0 : c.lu; return {...z, titre: cx(b, k0), F: [fc('nom', h[lieu0] || 'Où', b, lieu0), fc('lu', h[c.lu], b, c.lu), fc('concl', h[c.res], b, c.res), ...h.map((_, k) => k).filter(k => ![lieu0, c.lu, c.res].includes(k) && cx(b, k)).map(k => fc('n' + k, h[k] || 'Note', b, k))].filter(F => F.raw), ou: [whole(b, c.res), whole(b, lieu0), whole(b, c.lu)], carnet: 1, refs: ref(b.text)}; });
            else if (c.date >= 0 && (c.ev >= 0 || c.doc >= 0)) lire('date', b => {
                const e = c.ev >= 0 ? c.ev : c.doc, tx = cx(b, e), D = dates(cx(b, c.date))[0] || (/^\d{4}$/.test(cx(b, c.date).trim()) ? {i: 0, j: 4} : null), ty = typeOf(tx); if (!tx || !cx(b, c.date)) return null; const F = [f('date', 'Date', b, 0, cx(b, c.date).length, c.date), f('ev', 'Ce qui se passe', b, 0, tx.length, e)];
                names(tx).slice(0, 3).forEach(n => F.push(f('qui', 'Qui', b, n.i, n.j, e))); if (c.p >= 0 && cx(b, c.p)) F.push(f('preuve', 'Preuve citée', b, 0, cx(b, c.p).length, c.p)); if (c.age >= 0 && cx(b, c.age)) F.push(f('age', 'Âge dit', b, 0, cx(b, c.age).length, c.age)); const hq = c.nom >= 0 && c.nom !== e ? cx(b, c.nom) : ''; if (hq) F.splice(2, 0, fc('qui', h[c.nom] || 'Qui', b, c.nom)); return situe({ico: ty?.[1] || '📅', ty: ty?.[0] || '', titre: tx, ...(hq ? {homme: hq} : {}), F, ou: [whole(b, e), whole(b, c.date)], refs: c.p >= 0 ? ref(cx(b, c.p)) : [], D: !!D}, b, tx); });
            else if (c.cote >= 0 || c.act >= 0 || c.box >= 0) { let dernier = ''; lire('piste', b => {
                const vus = h.map((_, k) => k).filter(k => k !== c.box && k !== c.pri && cx(b, k) && !CASE.test(cx(b, k))), dit = [c.act, hd(h, /^quoi/), hd(h, /cherche|intitule|objet|nature|contenu/)].find(k => k >= 0 && vus.includes(k)), k0 = dit ?? vus.find(k => k !== c.cote) ?? vus[0]; if (k0 === undefined) return null;
                const F = [{...fc('faire', c.act === k0 ? 'À faire' : h[k0] || 'À faire', b, k0)}]; if (c.cote >= 0 && c.cote !== k0 && cx(b, c.cote)) F.push(f('cote', 'Cote', b, 0, cx(b, c.cote).length, c.cote)); vus.filter(k => k !== k0 && k !== c.cote).forEach(k => F.push(f('n' + k, h[k] || 'Note', b, 0, cx(b, k).length, k))); if (c.pri >= 0 && cx(b, c.pri)) F.push(f('pri', h[c.pri], b, 0, cx(b, c.pri).length, c.pri));
                const idem = /^(?:idem|id\.?|ibidem|ibid\.?|la m[êe]me chose|["”〃—–-])$/i.test(cx(b, k0).trim()), titre = idem && dernier ? dernier : cx(b, k0); dernier = titre; const case1 = c.box >= 0 ? cx(b, c.box).trim() : '';
                return {ico: c.cote >= 0 && c.act < 0 && c.box < 0 ? '🏛' : '🧭', titre, ...(case1 ? {box: /[☑✓✔☒✗✘xX]/.test(case1) ? 2 : 1} : {}), F, ou: F.filter(x => x.k !== 'pri').map(x => x.a), refs: ref(b.text)}; }); }
            else if (c.concl >= 0 && c.nom >= 0) lire('vide', b => cx(b, c.nom) && ({...rep(b, c.concl, cx(b, c.concl)), titre: cx(b, c.nom), F: [f('nom', h[c.nom], b, 0, cx(b, c.nom).length, c.nom), f('concl', h[c.concl], b, 0, cx(b, c.concl).length, c.concl), ...h.map((_, k) => k).filter(k => k !== c.nom && k !== c.concl && cx(b, k)).map(k => fc('n' + k, h[k] || 'Note', b, k))], ou: [whole(b, c.concl), whole(b, c.nom)]}));
            aPartT(tb, G);
        });
        /* ── les fiches écrites ligne par ligne (« Né le : … », « Métier : … ») ── */
        for (const fi of sur(null, () => Tb.fiches(Bk)) || []) { const b = Bk[fi.L[0].b]; if (fi.L.some(z => use.has(z.b))) continue; sur(b, () => {
            const L = fi.L, faux = {cells: L.map(z => ({text: (z.c >= 0 ? Bk[z.b].cells[z.c].text : Bk[z.b].text).slice(...z.val)}))}, h = L.map(z => (z.labc !== undefined ? Bk[z.b].cells[z.labc].text : Bk[z.b].text).slice(...z.lab).trim()), k = t => L.findIndex(z => z.ty === t), g = {nom: k('tout') >= 0 ? k('tout') : k('nom'), prenom: k('tout') >= 0 ? -1 : k('prenom'), lien: '', vrai: -1, S: h.map((z, i) => (/^(?:nom|prenom|tout|note|enfants)$/.test(L[i].ty) ? null : Tb.sorte(z, [faux.cells[i].text])))};
            const pl = z => at(Bk[L[z.c].b], L[z.c].val[0] + z.i, L[z.c].val[0] + z.j, L[z.c].c), t = z => faux.cells[z.c].text.slice(z.i, z.j), fx = (z, k, nom) => z && {k, nom, raw: t(z), v: t(z), a: pl(z)}; let p = g.nom >= 0 || g.prenom >= 0 ? Tb.personne(faux, g, h) : null;
            if (!p) { const s = surDe(b), n = s && names(s.nom)[0]; p = Tb.personne({cells: [...faux.cells, {text: n?.raw || '?'}]}, {...g, nom: h.length, prenom: -1, S: [...g.S, null]}, [...h, '']) || {faits: [], aussi: []}; p.prenom = p.nom = p.qui = null; p.dit = n ? n.raw : String(o.qui || '').trim() || h[0]; if (!n) p.lui = 1; }
            L.forEach(z => use.add(z.b)); const X = {dit: p.dit, prenom: fx(p.prenom, 'prenom', 'Prénom'), nom: fx(p.nom, 'nom', SENS('Nom', 'surname')), qui: fx(p.qui, 'qui', SENS('Nom', 'surname')), ou: [p.nom ? pl(p.nom) : p.prenom ? pl(p.prenom) : whole(b, L[0].c)], refs: [], aussi: [], faits: p.faits.map(z => ({ty: z.ty, nom: z.nom, v: [t(z), ...(z.plus || []).map(q => faux.cells[z.c].text.slice(...q))].join(' ; '), a: z.i < z.j ? pl(z) : pl(z.lieu), ...(z.lieu ? {lieu: {v: t(z.lieu), a: pl(z.lieu)}} : {})}))};
            if (p.lui && o.qui) X.dit = L1.pre[0] || X.dit; if (!X.prenom && !X.nom && !X.qui) { const n = names(X.dit)[0]; X.prenom = n ? {k: 'prenom', nom: 'Prénom', raw: n.prenom, v: n.prenom, a: {...X.ou[0], j: X.ou[0].i}} : null; X.nom = n?.nom ? {k: 'nom', nom: SENS('Nom', 'surname'), raw: n.nom, v: n.nom, a: {...X.ou[0], j: X.ou[0].i}} : null; } quelquun(X);
        }); }
        /* ── ceux que le document dit de ne pas confondre avec elle, hors d'un tableau fait pour ça : une fois chacun, avec ce qui est écrit d'eux ── */
        const dejaPas = new Set(out.filter(x => x.s === 'pas').map(x => { const n = names(x.titre)[0]; return n?.nom ? cleNom(n) : fold(x.titre); }));
        for (const p of pas) if (!dejaPas.has(p.cle)) sur(Bk[p.ou[0].b], () => {
            const P = p.ou.map(a => a.j > a.i ? at(Bk[a.b], a.i, a.j, a.c) : whole(Bk[a.b], a.c)), a = P[0], b = Bk[a.b], t = a.c >= 0 ? b.cells[a.c].text : b.text, F = [{...f('nom', 'À ne pas confondre', b, a.i, a.j, a.c), v: p.nom}], z = p.ou.find(a => Bk[a.b].t !== 'h' && Bk[a.b].t !== 'tr');
            if (z) { const s = phrase(model, z), zb = Bk[z.b], i = zb.text.indexOf(s); if (i >= 0) F.push({...f('n0', 'Ce que dit le document', zb, i, i + s.length, -1), long: 1}); } else if (b.t === 'tr') b.cells.forEach((q, k) => { if (k !== a.c && q.text) F.push(f('n' + (k + 1), b.head[k] || 'Note', b, 0, q.text.length, k)); });
            else F.push({...f('n0', 'Ce que dit le document', b, 0, b.text.length, -1), long: 1}); add({s: 'pas', ico: '⛔', titre: p.nom, F, ou: P, refs: ref(t)});
        });
        /* ── les parties qui disent ce qu'on ne sait pas, ce qui n'a rien donné, ce qu'il faut faire, les lettres ── */
        const NOT = /^(ce que je n ai pas trouve|ce qui n a rien donne|recherches? sans resultat|pas trouve|cherche et pas trouve)/, Q = /^(ce que je ne sais pas|ce qu on ne sait pas|ce qui reste a trouver|questions? (ouvertes?|qui restent)|inconnu)/, FAIRE = /^(plan d action|a (?:faire|chercher|verifier)|(?:ce qui |ce qu il (?:me |te |nous )?)?reste a (?:faire|chercher|verifier)|pistes?(?: (?:de recherche|a suivre|ouvertes?))?$|recherches a faire|prochaines? (?:etapes?|recherches?)|etape \d|les \w+ demarches|ou chercher|demarches)/, NUMERO = /^(?:(?:chapitre|partie|section|annexe) )?(?:\d{1,3}(?: \d{1,2}){0,3}|[ivx]{2,5}|[b-z]) (?=[a-z])/; // « 22. Où chercher » : le numéro ne compte pas
        for (const b of Bk) {
            if (!(b.i & 255)) yield; if (b.t === 'h' || b.t === 'tr' || use.has(b.i) || b.act !== undefined) continue; sur(b, () => { const last = b.sect.length ? fold(Bk[b.sect.at(-1)].text).replace(NUMERO, '') : '';
            if (Q.test(last) && (b.t === 'li' || b.t === 'p')) { use.add(b.i); const k = /^[•\-–]\s*/.exec(b.text)?.[0].length || 0; add({s: 'question', ico: '❓', titre: b.text.slice(k), F: [f('q', 'La question', b, k, b.text.length, -1)], ou: [at(b, k, b.text.length)], refs: ref(b.text)}); }
            else if (NOT.test(last) && (b.t === 'li' || b.t === 'p') && b.text.length > 20) { use.add(b.i); const k = /^[•\-–]\s*/.exec(b.text)?.[0].length || 0; add({s: 'vide', ico: '🚫', titre: b.text.slice(k), F: [f('quoi', 'Cherché, pas trouvé', b, k, b.text.length, -1)], ou: [at(b, k, b.text.length)], refs: ref(b.text)}); }
            else if (FAIRE.test(last) && b.t === 'li' && b.text.length > 12) { use.add(b.i); const k = /^([•\-–☐]|\d{1,2}[.)])\s*/.exec(b.text)?.[0].length || 0; add({s: 'piste', ico: '🧭', titre: b.text.slice(k), ...(/^[☐□▢]/.test(b.text) ? {box: 1} : /^[☑✓✔☒]/.test(b.text) ? {box: 2} : {}), F: [f('faire', 'À faire', b, k, b.text.length, -1)], ou: [at(b, k, b.text.length)], refs: ref(b.text)}); } });
        }
        H.forEach((h, k) => sur(h, () => { if (!/^lettre \d+|^message pour|^courrier/.test(fold(h.text))) return; const next = H.slice(k + 1).find(x => x.lvl <= h.lvl), sec = Bk.slice(h.i + 1, next ? next.i : Bk.length).filter(b => b.t !== 'cap'); if (!sec.length) return; sec.forEach(b => use.add(b.i)); const nom = h.nom && h.text.startsWith(h.nom) ? h.nom : h.text; /* sans « nouveau V4 » collé au bout */ add({s: 'lettre', ico: '✉️', titre: nom, F: [f('titre', 'À qui', h, 0, nom.length, -1), {k: 'texte', nom: 'La lettre', raw: sec.map(b => b.text).join('\n'), v: sec.map(b => b.text).join('\n'), a: whole(sec[0]), long: 1, plus: sec.slice(1).map(b => whole(b))}], ou: [whole(h), whole(sec[0])], refs: []}); }));
        for (const x of out) if (x.s === 'gens' && !x.sexe && x.faits?.length) { const g = Tb.sexe(x.faits); if (g) x.sexe = g; }
        for (const x of out) if (x.s === 'lettre' && ENV.length) { const w = fold(x.titre), k = +(/^(?:lettre|courrier|message)(?: n(?:o|umero)?)? (\d+)/.exec(w) || [])[1], e = ENV.find(e => (k ? e.nums.includes(k) : e.qui.length > 5 && w.includes(e.qui))); if (e) { x.F.splice(1, 0, f('quand', e.nom, e.b, 0, e.b.cells[e.k].text.length, e.k)); x.rang = e.rang; use.add(e.b.i); } }
        for (const b of Bk) if ((b.t === 'li' || b.t === 'p') && !use.has(b.i) && b.sect.length && (SOURCES.test(fold(Bk[b.sect.at(-1)].nom)) && (b.t === 'li' || !/\b(?:je|j|tu|nous|vous|toi)\b/.test(fold(b.text))) || b.t === 'li' && b.sect.some(i => SOURCES.test(fold(Bk[i].nom)))) && b.text.length > 25 && b.text.length < 700) { use.add(b.i); const k = /^[•\-–]\s*/.exec(b.text)?.[0].length || 0; add({s: 'livre', ico: '📚', titre: b.text.slice(k), F: [f('livre', 'Référence', b, k, b.text.length, -1)], ou: [at(b, k, b.text.length)], refs: []}); }
        /* ── une ligne de généalogie : quelqu'un, et tout ce qu'elle en dit (les enfants d'une liste annoncée comme telle gardent leur lien) ── */
        const DITE = new Map(), puce = t => (/^\s*\d+\.\d/.test(t) ? 'h' : /^\s*(?:sosa\s*|n°\s*)?\d/i.test(t) ? 'n' : /^\s*[IVXLC]+\s?[.)–-]/.test(t) ? 'r' : /^\s*[a-z]\s?[.)]/i.test(t) ? 'l' : /^\s*[•▪*–—-]/.test(t) ? 'p' : ''); let filiation = null, dernier = null, marque = ''; const NUMS = new Map(), numero = t => /^\s*(?:n°\s*)?(\d+(?:\.\d+)*)(?=\s?[.)–—-]|\s)/i.exec(t)?.[1] || ''; const ANNONCE = /(?:^| )(?:enfants?|descendance|posterite)(?: |$)|(?:^| )(?:dont|d ou|sont nes|naissent|issus?)$/;
        for (const b of Bk) {
            if (!(b.i & 63)) yield; if (b.t === 'tr' || b.t === 'som' || b.t === 'q' || use.has(b.i) || b.act !== undefined) { filiation = null; continue; } const t = b.text;
            if (b.t === 'h' || t.length < 160 && (b.t !== 'li' || /[:：]\s*$/.test(t))) { const z = fold(t); filiation = ANNONCE.test(z) && (b.t === 'h' || /[:：]\s*$/.test(t) || z.split(' ').length < 9) && Tb.lienDe(z.replace(/^(?:dont|d ou|de cette union .*|de ce mariage .*)$/, 'enfants')) !== '' ? {de: names(t).filter(n => n.nom).slice(0, 2).map(n => n.raw), p: dernier} : b.t === 'h' || !filiation ? null : filiation; }
            if (filiation && !filiation.de.length && marque && puce(t) === marque) filiation = null; if (!/[°†‡×*+]|\d{4}/.test(t) || t.length > 1200) continue; sur(b, () => {
                const no = numero(t), pere = no.includes('.') ? NUMS.get(no.slice(0, no.lastIndexOf('.'))) : null, seul = (!!filiation || !!pere) && b.t !== 'h', v = Tb.vieDe(t, seul); if (!v || b.t === 'h' && v.faits.some(z => z.ty === 'note')) return; const fx = (L, k, nom) => L && f(k, nom, b, L[0], L[1], -1), lie = !!pere || seul && (b.t === 'li' || /^\s*(?:\d+|[a-z])\s?[.)°-]/i.test(t)); if (!v.nom && !lie) return;
                const de = lie ? pere ? [pere] : filiation.de.length ? filiation.de : filiation.p ? [filiation.p] : [] : null, x = quelquun({dit: v.dit, prenom: fx(v.prenom, 'prenom', 'Prénom'), nom: fx(v.nom, 'nom', SENS('Nom', 'surname')), ou: [at(b, 0, v.fin)], refs: ref(t), aussi: [], sexe: v.sexe, ...(lie ? {lien: 'child', de: de.some(d => estLui(names(d)[0] || {})) ? [] : de} : {}), faits: v.faits.map(z => ({ty: z.ty, nom: '', v: [t.slice(z.i, z.j), ...(z.plus || []).map(q => t.slice(...q))].join(' ; '), a: at(b, z.i, z.j), ...(z.plus ? {plus: z.plus.map(q => at(b, q[0], q[1]))} : {})}))});
                if (no) NUMS.set(no, v.dit); if (!lie) { dernier = v.dit; marque = puce(t); } DITE.set(b.i, v.fin); if (x && v.sexe && !x.sexe) x.sexe = v.sexe;
            });
        }
        /* ── les phrases du texte : une date et un événement, ou un renvoi de plus vers ce qui est déjà proposé ── */
        const key = (ty, D) => ty + '|' + D.iso, byKey = new Map(); out.forEach(x => { if (!x.ty) return; for (const F of x.F) if (F.k === 'date') for (const D of dates(F.raw)) if (D.d) byKey.set(key(x.ty, D), x); });
        for (const b of Bk) {
            if (!(b.i & 63)) yield; if (b.t === 'h' || b.t === 'tr' || b.t === 'som' || use.has(b.i)) continue;
            sur(b, () => { const S = []; let from = 0; const txt = b.text;
            for (const cut of [...txt.matchAll(/[.!?…](?:\s?»)?\s+(?=[A-ZÀ-ÖØ-Þ«•])/g)].map(z => z.index + z[0].length)) { if (/\b(M|Mme|St|Ste|janv|févr|avr|juil|sept|oct|nov|déc|im|p|vol|t|n°|env|dr|g|cf|art)\.\s+$/i.test(txt.slice(from, cut))) continue; S.push([from, cut]); from = cut; } S.push([from, txt.length]);
            for (const [i, j] of S) {
                if (i < (DITE.get(b.i) || 0)) continue; const s = txt.slice(i, j).trimEnd(), D = dates(s); if (!D.length || s.length < 14 || CONSIGNE.test(fold(s))) continue; const lieu = o.lieu && b.t !== 'q' && D.find(d => d.m), cp = couple(s, D), ty = cp ? cp.T || ['', '📅'] : lieu && ['lieu', '🏘']; if (!ty) continue; const d = ty[0] === 'lieu' ? lieu : cp.d, old = d.d && ty[0] ? byKey.get(key(ty[0], d)) : null, place = at(b, i, i + s.length);
                if (old) { if (old.ou.length < 12) old.ou.push(place); continue; } if (b.t === 'q' || b.t === 'cap' || o.phrases === false) continue; if (b.act !== undefined && !o.tout) continue;
                const pr = n => (cp?.h ? Math.min(Math.abs(n.j - cp.h.i), Math.abs(n.i - cp.h.j)) : 0) + (PROCHE.test(s.slice(Math.max(0, n.i - 40), n.i)) ? 500 : 0), N = names(s).map((n, k) => [n, pr(n), k]).sort((x, y) => x[1] - y[1] || x[2] - y[2]).map(z => z[0]), F = [f('phrase', 'La phrase', b, i, i + s.length, -1), f('date', 'Date', b, i + d.i, i + d.j, -1), ...N.slice(0, 2).map(n => f('qui', 'Qui', b, i + n.i, i + n.j, -1))], x = add({s: 'date', ico: ty[1], ty: ty[0], titre: s, F, ou: [place], refs: ref(s), phrase: 1, flou: cp?.flou ? 1 : 0, doute: PRUDENCE.exec(s)?.[0] || ''}); situe(x, b, s); if (d.d && ty[0]) byKey.set(key(ty[0], d), x);
                if (cp?.h && VIE.test(ty[0]) && D.length > 1) for (let z = [cp], c; z.length < 4 && (c = couple(s, D, z)); z.push(c)) { const u = Math.min(c.h.i, c.d.i), w = [...D.map(d => d.i), ...z.map(y => Math.min(y.h.i, y.d.i))].filter(k => k > Math.max(c.h.j, c.d.j)).sort((a, b) => a - b)[0] ?? s.length, m = Math.max(c.h.j, c.d.j), q0 = s.slice(m, w).search(/;|\.\s/), bt = s.slice(u, q0 < 0 ? w : m + q0).replace(/(?<![\s,;:(–—-])[\s,;:(–—-]+(?:(?:et|puis|il|elle|qui|est|née?|morte?|décédée?|mariée?|se marie|épouse)[\s,;:(–—-]*)*(?:(?:le|en|vers|à|au)\s*)?$/iu, ''), y = c.d.d ? byKey.get(key(c.T[0], c.d)) : null; if (y) { if (y.ou.length < 12) y.ou.push(place); continue; } const q = add({s: 'date', ico: c.T[1], ty: c.T[0], titre: bt, F: [f('phrase', 'La phrase', b, i, i + s.length, -1), f('date', 'Date', b, i + c.d.i, i + c.d.j, -1), ...x.F.filter(F => F.k === 'qui')], ou: [at(b, i + u, i + u + bt.length)], refs: ref(s), phrase: 1, flou: 0, doute: PRUDENCE.exec(bt)?.[0] || '', suite: x.id}); situe(q, b, s); if (c.d.d) byKey.set(key(c.T[0], c.d), q); }
            } });
        }
        /* ── « Mère : Anne Durand, couturière » : une ligne sur la personne du document qui nomme un proche → la carte de ce proche, avec son lien et ce que la ligne dit de lui (x.lie : la ligne n'a plus rien d'autre à dire) ── */
        const LIE = [[/^(?:son |nom du )?pere$/, 'parent', 1, 'M'], [/^(?:sa |nom de la )?mere$/, 'parent', 1, 'F'], [/^(?:ses )?parents$|^pere et mere$/, 'parent', 2], [/^(?:son )?(?:epoux|mari)$/, 'spouse', 1, 'M'], [/^(?:son |sa )?(?:epouse|femme)$/, 'spouse', 1, 'F'], [/^conjointe?$/, 'spouse', 1], [/^(?:mariages?|mariee?|noces|unions?)$/, 'spouse', 0], [/^(?:ses )?enfants?$/, 'child', 40], [/^(?:son |ses )?fils$/, 'child', 40, 'M'], [/^(?:sa |ses )?filles?$/, 'child', 40, 'F'], [/^(?:son |ses )?freres?$/, 'sibling', 40, 'M'], [/^(?:sa |ses )?soeurs?$/, 'sibling', 40, 'F'], [/^(?:ses )?freres et soeurs$|^fratrie$/, 'sibling', 40]];
        for (const x of out.filter(x => x.s === 'fait' && !x.pas && !/^(?:probable|hypothese|inconnu)$/.test(x.deg || ''))) {
            const V = x.F.find(F => F.k === 'valeur'), L = LIE.find(l => l[0].test(fold(x.titre))), b = V && Bk[V.a.b]; if (!L || !V?.v || !b) continue;
            sur(b, () => {
                const c = V.a.c, t = c >= 0 && b.cells ? b.cells[c].text : b.text, d = t.indexOf(V.v, Math.max(0, V.a.i - 1)), com = x.F.find(F => F.k === 'com' && F.v), suite = com && com.a?.b === V.a.b && com.a.c === c && com.a.i >= d + V.v.length ? com : null /* « Pierre Mazaud » + « meunier, né en 1802 » : la même phrase */, nm = L[2] ? '' : Tb.noces(V.v).nom, N = L[2] ? Tb.proches(t.slice(Math.max(0, d), suite ? suite.a.j : d + V.v.length), L[2]) : names(V.v).filter(n => n.nom && n.raw === nm).slice(0, 1).map(n => ({prenom: [0, n.prenom.length], nom: [n.raw.length - n.nom.length, n.raw.length], dit: n.raw, faits: [], de: n.i})); if (d < 0 || !N.length) return;
                const pr = x.F.find(F => F.k === 'preuve'); let tous = true; for (const p of N) {
                    const o = d + p.de, mot = z => t.slice(o + z[0], o + z[1]), pl = z => at(b, o + z[0], o + z[1], c), n = {prenom: mot(p.prenom), nom: mot(p.nom)}; if (estLui(n)) { tous = false; continue; } // le père porte parfois le nom de son fils : à toi de dire
                    if (out.some(y => y.s === 'gens' && y.lien === L[1] && !y.de?.length && y.F[0]?.k === 'prenom' && !y.F[1]?.v && quiEst().prenoms(y.F[0].v, n.prenom) === 2)) continue; // « Rose », déjà dans le tableau des enfants
                    const g = quelquun({dit: p.dit, prenom: f('prenom', 'Prénom', b, o + p.prenom[0], o + p.prenom[1], c), nom: f('nom', SENS('Nom', 'surname'), b, o + p.nom[0], o + p.nom[1], c), ou: [pl([p.prenom[0], p.nom[1]])], refs: x.refs || [], aussi: [], lien: L[1], de: [], ...(x.deg ? {deg: x.deg, degTxt: x.degTxt} : {}), ...(pr ? {preuve: pr} : {}),
                        faits: [...p.faits.map(z => ({ty: z.ty, nom: z.ty === 'note' ? 'Commentaire' : '', v: [mot([z.i, z.j]), ...(z.plus || []).map(mot)].join(' ; '), a: pl([z.i, z.j]), ...(z.plus ? {plus: z.plus.map(pl)} : {})})), ...(L[2] && com && !suite ? [{ty: 'note', nom: 'Commentaire', v: com.v, a: com.a}] : [])]}); if (g && (L[3] || p.sexe)) g.sexe ||= L[3] || p.sexe;
                }
                if (tous && L[2]) x.lie = 1;
            });
        }
        /* ── les gens que le document nomme (prénom et nom), sauf la personne du document et les auteurs des livres ── */
        const SURNOMS = new Set('pierre le grand,frederic le grand,alexandre le grand,catherine la grande,charles le chauve,charles le temeraire,charles le simple,louis le pieux,louis le begue,louis le debonnaire,louis le hutin,philippe le bel,pepin le bref,robert le pieux,guillaume le conquerant,soliman le magnifique,ivan le terrible'.split(',')), ROI = /(?<!\p{L})(?:rois?|reines?|empereur|imp[ée]ratrice|pape|tsar|tsarine|sultan|archiduc|archiduchesse|kaiser)\s+$/iu;
        const moi = o.qui ? cleNom(names(o.qui)[0] || {prenom: o.qui, nom: ''}) : '', estMoi = n => L1.pre.length > 0 && fold(n.prenom).split(' ')[0] === L1.pre[0] && Z.mots(n.nom).length > 0 && Z.mots(n.nom).every(w => L1.noms.has(w)), P = new Map(out.filter(x => x.s === 'gens').reverse().map(x => [x.cle, x])), autres = new Set(moi ? out.filter(x => x.s === 'nom' && !x.pas && !x.deux).flatMap(x => { const w = fold(x.titre).split(' ').filter(Boolean); return w.length === 1 ? [moi.split(' ')[0] + ' ' + w[0]] : w.length === 2 && w[0] === moi.split(' ')[0] ? [w.join(' ')] : []; }) : []);
        for (const b of Bk) {
            if (!(b.i & 63)) yield; if (b.t === 'som' || big.has(b.i) || b.sect.some(i => SOURCES.test(fold(Bk[i].nom)))) continue;
            sur(b, () => { for (const [c, t] of b.t === 'tr' ? b.cells.map((x, k) => [k, x.text]) : [[-1, b.text]]) for (const n of names(t)) {
                if (!n.nom || /^(roi|empereur)$/i.test(n.nom)) continue; const k = cleNom(n), roi = ROMAIN.test(n.nom) || /^i?er$/i.test(n.nom) || ROI.test(t.slice(Math.max(0, n.i - 16), n.i)) || SURNOMS.has(fold(n.raw)) && / l[ea] /.test(n.raw); if (k === moi || MOI.has(k) || (autres.has(k) || estMoi(n)) && !pas.some(p => p.cle === k)) continue; const z = P.get(k);
                if (z) { z.fois = (z.fois || 0) + 1; if (z.ou.length < 40 && !z.ou.some(p => p.b === b.i && p.c === c && p.i <= n.i && p.j >= n.j)) z.ou.push(at(b, n.i, n.j, c)); continue; }
                const x = add({s: 'gens', cle: k, ico: '👤', titre: n.raw, pers: n.raw, F: [f('prenom', 'Prénom', b, n.i, n.i + n.prenom.length, c), f('nom', SENS('Nom', 'surname'), b, n.j - n.nom.length, n.j, c)], ou: [at(b, n.i, n.j, c)], refs: [], fois: 1}); if (roi) x.roi = 1; if (pas.some(p => p.cle === k)) x.pas = pas.find(p => p.cle === k); P.set(k, x);
            } });
        }
        const NF = new Set(), PF = new Set(); for (const x of out) if (x.s === 'gens' && x.F[1]?.v) { NF.add(fold(x.F[1].v)); PF.add(fold(x.F[0].v).split(' ')[0]); } for (const x of out) if (x.faits && !x.lien && x.F[0]?.k === 'prenom' && x.F[0].v && x.F[1]?.k === 'nom' && !x.F[1].v) { const w = fold(x.F[0].v); if (NF.has(w) && !PF.has(w)) { const [p, n] = x.F; x.F[0] = {...p, raw: '', v: '', a: {...p.a, j: p.a.i}}; x.F[1] = {...n, raw: p.raw, v: p.v, a: p.a}; } }
        /* ── deux dates différentes pour la même chose ── */
        const g = new Map(); out.forEach(x => { if (!/^(mort|mariage|naissance)$/.test(x.ty) || x.s === 'corr') return; const w = fold(x.F.find(F => F.k === 'qui')?.raw || '').split(' ')[0]; const D = x.F.filter(F => F.k === 'date').flatMap(F => dates(F.raw)).find(d => d.d); if (!D) return; x.jour = D.iso; const k = x.ty + '|' + (w || '-'); (g.get(k) || g.set(k, []).get(k)).push(x); });
        for (const l of g.values()) for (const x of l) for (const y of l) if (x !== y && w1(x) && x.jour !== y.jour && Math.abs(Date.parse(x.jour) - Date.parse(y.jour)) < 40 * 864e5) (x.autre ||= []).push(y.id);
        /* ── les noms de famille que tu cherches : chaque phrase où l'un d'eux est écrit ── */
        yield; const vus = new Map(); for (const nom of [...new Set((o.noms || []).map(n => String(n).trim()).filter(n => fold(n).length > 2))]) for (const p of search(model, nom, 4000)) sur(Bk[p.b], () => {
            const b = Bk[p.b]; if (b.t === 'som') return; const t = p.c >= 0 ? b.cells[p.c].text : b.text, L = /\p{L}/u; if (L.test(t[p.i - 1] || '') || L.test(t[p.j] || '')) return; const row = p.c >= 0; let i = 0, j = (row ? b.text : t).length; if (!row && t.length > 420) { const s = phrase(model, p); i = Math.max(0, t.lastIndexOf(s, p.i)); j = i + s.length; while (j - i < 160 && j < t.length) { const e = /(?<![.!?…])[.!?…]+(?=\s|$)/.exec(t.slice(j + 1)); j = e ? j + 1 + e.index + e[0].length : t.length; } } const k = p.b + '|' + (row ? 'l' : i), z = vus.get(k); if (z) { if (!z.noms.includes(nom)) z.noms.push(nom); return; }
            const n = names(t).find(n => n.nom && n.i <= p.i && n.j >= p.j), x = add({s: 'fam', ico: '👪', titre: (row ? b.text : t).slice(i, j), noms: [nom], F: [f('qui', 'De qui ça parle', b, n ? n.i : p.i, n ? n.j : p.j, p.c), {...f('phrase', row ? 'Ce que dit la ligne' : 'Ce que dit le document', b, i, j, -1), long: 1}], ou: [at(b, i, j)], refs: []}); vus.set(k, x);
        });
        /* ── la même cote citée à plusieurs pages = une seule chose à faire, avec toutes ses pages (o.separes : celles que la personne a séparées) ── */
        const parCote = new Map(), seules = new Set(o.separes || []); if (o.memecote !== false) for (const x of out) { if (x.s !== 'piste') continue; const c = x.F.find(F => F.k === 'cote'), dites = t => (String(t || '').match(COTE_RE) || []).filter(z => cote(z)), autre = c || dites(x.titre).length ? [] : x.F.filter(F => !F.long && String(F.v || '').length < 90).flatMap(F => dites(F.v)) /* « Archives de Montval, 3 F 12 », dans la colonne « Où » */, k = cleCote(c ? c.v : autre.length === 1 ? autre[0] : dites(x.titre).join(' ')); if (k && /\d/.test(k)) { x.cc = k; if (!seules.has(k)) (parCote.get(k) || parCote.set(k, []).get(k)).push(x); } }
        for (const L of parCote.values()) if (L.length > 1) { const p = x => +(x.F.find(F => F.k === 'pri')?.v || 99) || 99, vague = x => (/^(?:idem|la meme chose|suite)\b/.test(fold(x.titre)) ? 1 : 0), [x, ...R] = [...L].sort((a, b) => vague(a) - vague(b) || (b.box ? 1 : 0) - (a.box ? 1 : 0) || p(a) - p(b) || b.F.length - a.F.length || a.id - b.id); x.groupe = R.sort((a, b) => a.page - b.page || a.id - b.id).map(z => z.id); for (const z of R) { z.dans = x.id; x.ou.push(z.ou[0]); } if (L.some(z => z.box === 2)) x.box = 2; }
        for (const x of out) { const b = Bk[x.ou[0].b], v = mention(model, b); x.ch = chDe(b.i); if (v) x.et = v; }
        out.chap = CH; out.acts = acts; out.pas = pas; out.formes = [...formes]; out.memes = sur(null, () => Tb.memes(Bk)) || []; out.soucis = [...mal].map(p => ({p, k: 'tri'})); return keys(out);
        function w1(x) { return x.F.some(F => F.k === 'qui'); }
    }

    /* ═════════ 5. rien d'inventé ═════════ */
    const flat = s => String(s ?? '').normalize('NFKC').replace(/[\u2010\u00ad]/g, '').replace(/[’‘]/g, "'").replace(/[“”«»"]/g, '').replace(/\s+/g, '').toLowerCase();
    /** le document replié une seule fois par façon de chercher : [{b, c, t, z (replié), map (place de chaque signe ; null : la même)}] */
    const COPIES = new WeakMap(), replier = {mots: new Map(), lettres: new Map()};
    function copie(model, quoi) {
        let K = COPIES.get(model); if (!K) COPIES.set(model, K = {}); if (K[quoi]) return K[quoi]; const tab = replier[quoi], de = quoi === 'mots' ? fold : flat, out = [];
        const car = ch => { let g = tab.get(ch); if (g === undefined) { g = /[\u0300-\u036f]/.test(ch) ? null : de(ch); tab.set(ch, g); } return g; };
        for (const b of model.blocks) for (const [c, t] of b.t === 'tr' ? b.cells.map((x, k) => [k, x.text]) : [[-1, b.text]]) {
            const map = []; let z = '', pareil = true; for (let i = 0; i < t.length; i++) { let g = car(t[i]); if (g === null) { pareil = false; continue; } if (!g && quoi === 'mots') g = !z || z.endsWith(' ') ? '' : ' '; if (g.length !== 1) pareil = false; for (let k = 0; k < g.length; k++) map.push(i); z += g; }
            if (z) out.push({b, c, t, z, map: pareil ? null : Uint32Array.from(map)});
        }
        return K[quoi] = out;
    }
    const place = (o, p, n) => (o.map ? [o.map[p], o.map[p + n - 1] + 1] : [p, p + n]);
    /** où une phrase est écrite dans le document (aux espaces, guillemets et coupures de ligne près) : [{b, c, i, j}] */
    function find(model, quote, max = 20) {
        const q = flat(quote), out = []; if (q.length < 3) return out;
        for (const o of copie(model, 'lettres')) { let p = o.z.indexOf(q); while (p >= 0) { const [i, j] = place(o, p, q.length); out.push({b: o.b.i, c: o.c, i, j}); if (out.length >= max) return out; p = o.z.indexOf(q, p + q.length); } }
        return out;
    }
    /** chercher un mot partout, sans regarder les accents : [{b, c, i, j, page, avant, mot, apres}] */
    function search(model, q, max = 60) {
        const w = fold(q), out = []; if (w.length < 2) return out; const pris = new Map(), W = mots(w), K = copie(model, 'mots');
        for (const o of K) { let p = o.z.indexOf(w); while (p >= 0) { const [i, j] = place(o, p, w.length), {b, t} = o; out.push({b: b.i, c: o.c, i, j, page: b.page, n: b.n, avant: (i > 46 ? '…' : '') + t.slice(Math.max(0, i - 46), i), mot: t.slice(i, j), apres: t.slice(j, j + 60) + (t.length > j + 60 ? '…' : '')}); if (W.length > 1) { if (!pris.has(b.i)) pris.set(b.i, []); pris.get(b.i).push([o.c, i, j]); } if (out.length >= max) return out; p = o.z.indexOf(w, p + w.length); } }
        if (W.length > 1) ensemble(model, K, W, pris, max, out); return out;
    }
    /** les mots d'une recherche, une fois chacun ; « de », « la »… ne comptent que s'il n'y a rien d'autre */
    const PETIT = /^(?:de|du|des|d|la|le|les|l|et|a|au|aux|en|un|une|son|sa|ses|dans|par|pour|sur|avec|the|of|and|in|der|die|das|und|von|el|los|las|y|il|di|del|della|e|da|do|dos)$/;
    function mots(w) { const T = [...new Set(w.split(' ').filter(Boolean))], G = T.filter(m => !PETIT.test(m)); return G.length ? G : T; }
    /** toutes les places d'un mot (son début suffit : « 18 » trouve « 1808 » ; une lettre ou un chiffre seul doit être entier) dans un texte replié */
    function places(z, m) { const L = []; let p = z.indexOf(m); while (p >= 0) { if ((!p || z[p - 1] === ' ') && (m.length > 1 || p + 1 === z.length || z[p + 1] === ' ')) L.push(p); p = z.indexOf(m, p + 1); } return L; }
    /** les phrases et les lignes qui contiennent tous les mots, dans n'importe quel ordre ; à défaut, les paragraphes : `out` reçoit {…, mots: [[i, j]…], loin: 1 (pas la même phrase)} */
    function ensemble(model, K, W, pris, max, out) {
        const loin = []; let a = 0;
        while (a < K.length && out.length < max) {
            const b = K[a].b; let e = a + 1; while (e < K.length && K[e].b === b) e++; const L = K.slice(a, e); a = e; if (!W.every(m => L.some(o => o.z.includes(m)))) continue;
            /* les places de chaque mot, comptées dans le texte entier de la ligne : ses cases y sont séparées par « · » */
            const de = c => { if (c < 0) return 0; let n = 0; for (let k = 0; k < c; k++) n += b.cells[k].text.length + 3; return n; }, P = W.map(m => L.flatMap(o => { const d = de(o.c); return places(o.z, m).map(p => place(o, p, m.length).map(x => x + d)); })); if (P.some(x => !x.length)) continue;
            const t = b.t === 'tr' ? b.cells.map(c => c.text).join(' · ') : b.text, deja = (i, j) => (pris.get(b.i) || []).some(([c, x, y]) => x + de(c) >= i && y + de(c) <= j), F = b.t === 'tr' ? [{i: 0, j: t.length}] : sens().phrases(t); let k = 0;
            for (const f of F) { const M = P.map(x => x.filter(([i, j]) => i >= f.i && j <= f.j)); if (M.some(x => !x.length)) continue; k++; if (!deja(f.i, f.j)) out.push(trouve(b, t, f, serre(M))); if (out.length >= max) break; }
            if (!k && !deja(0, t.length)) loin.push({...trouve(b, t, {i: 0, j: t.length}, serre(P)), loin: 1});
        }
        for (const x of loin) if (out.length < max) out.push(x);
    }
    /** une place par mot, les plus proches les unes des autres */
    function serre(M) { const [A, ...R] = M; let best = null; for (const a of A.slice(0, 40)) { const Z = [a, ...R.map(x => x.reduce((z, y) => (Math.abs(y[0] - a[0]) < Math.abs(z[0] - a[0]) ? y : z)))], n = Math.max(...Z.map(z => z[1])) - Math.min(...Z.map(z => z[0])); if (!best || n < best.n) best = {n, Z}; } return best.Z.sort((x, y) => x[0] - y[0]); }
    const trouve = (b, t, f, Z) => ({b: b.i, c: -1, i: f.i, j: f.j, page: b.page, n: b.n, mots: Z, avant: '', mot: t.slice(f.i, f.j), apres: '', ...extrait(t, f, Z)});
    /** ce qu'on montre d'une phrase longue : les mots, et un peu de texte autour de chacun ; bouts : [[texte, 1 si c'est un mot cherché]…] */
    function extrait(t, f, Z, large = 46) {
        const L = []; let p = f.i; const dit = (s, g) => { if (s) L.push([s, g]); };
        Z.forEach(([i, j], k) => { if (i < p) i = p; if (j <= i) return; const s = t.slice(p, i); dit(!k ? (s.length > large ? '…' + s.slice(-large) : s) : s.length > large * 1.5 ? s.slice(0, large * .7) + ' … ' + s.slice(-large * .7) : s, 0); dit(t.slice(i, j), 1); p = j; });
        const s = t.slice(p, f.j); dit(s.length > 60 ? s.slice(0, 60) + '…' : s, 0); return {bouts: L};
    }
    /** les mots d'une recherche qui n'a rien donné, un par un : [{mot, n}] (n = le nombre de fois, 0 s'il n'y est pas) */
    function seuls(model, q) { const K = copie(model, 'mots'); return mots(fold(q)).map(m => ({mot: m, n: K.reduce((n, o) => n + places(o.z, m).length, 0)})); }
    /** une clé par proposition, la même à chaque lecture du même document */
    function keys(items) { const n = new Map(); for (const x of items) { const k = x.s + '|' + fold(x.titre).slice(0, 70) + '|' + x.page, i = n.get(k) || 0; n.set(k, i + 1); x.key = k + (i ? '|' + i : ''); } return items; }
    /** la phrase qui contient une place (ou la case du tableau) */
    function phrase(model, a) { const b = model.blocks[a.b]; if (!b) return ''; const t = a.c >= 0 ? b.cells[a.c].text : b.text; if (a.c >= 0) return t; let i = a.i, j = a.j; while (i > 0 && !/[.!?…]\s$/.test(t.slice(Math.max(0, i - 2), i))) i--; while (j < t.length && !/[.!?…]/.test(t[j - 1])) j++; return t.slice(i, j).trim(); }
    /** une liste rendue par une IA : [{info, citation, page}] → chaque citation est retrouvée, ou refusée */
    function verify(model, list) { return (Array.isArray(list) ? list : []).slice(0, 5000).map(x => { const ou = find(model, x.citation || ''), v = String(x.info ?? ''), dit = ou.length ? model.blocks[ou[0].b] : null; return {...x, ou, ok: ou.length > 0, page: dit?.page || 0, pageOk: !x.page || !ou.length || ou.some(o => model.blocks[o.b].page === Number(x.page))}; }); }
    /** la valeur est-elle écrite telle quelle à sa place ? */
    const mot = (model, F) => { const b = model.blocks[F.a.b], t = F.a.c >= 0 ? b.cells[F.a.c].text : b.text; return flat(F.v) === flat(t.slice(F.a.i, F.a.j)) || F.long && flat(F.v).startsWith(flat(t.slice(F.a.i, F.a.j)).slice(0, 40)); };
    /** un rectangle d'une page remise droite → sa place sur la page telle qu'elle est (un texte écrit tourné) */
    const couche = z => (z.r === 1 ? {...z, x: z.W - z.y - z.h, y: z.x, w: z.h, h: z.w} : z.r === 2 ? {...z, x: z.W - z.x - z.w, y: z.H - z.y - z.h} : z.r === 3 ? {...z, x: z.y, y: z.H - z.x - z.w, w: z.h, h: z.w} : z);
    /** le coin en haut à gauche d'un morceau de texte sur sa page, et son angle : [x, y, degrés] */
    const coin = s => { const y = s.y - s.h * .84; return s.r === 1 ? [s.W - y, s.x, 90] : s.r === 2 ? [s.W - s.x, s.H - y, 180] : s.r === 3 ? [y, s.H - s.x, -90] : [s.x, y, 0]; };
    /** les rectangles d'une place, sur sa page : [{page, x, y, w, h}] (y = le haut) */
    function rects(model, a) {
        const b = model.blocks[a.b]; if (!b) return []; if (b.t === 'tr' && !(a.c >= 0)) { let o = 0; return b.cells.flatMap((c, k) => { const d = o; o += c.text.length + 3; return rects(model, {b: a.b, c: k, i: Math.max(0, a.i - d), j: Math.min(c.text.length, a.j - d)}); }); } const S = (a.c >= 0 ? b.cells[a.c] : b).segs || [], out = [];
        for (const s of S) { const i = Math.max(a.i, s.o), j = Math.min(a.j, s.o + s.s.length); if (j <= i) continue; const n = s.s.length || 1, x = s.x + s.w * (i - s.o) / n, w = s.w * (j - i) / n, l = out[out.length - 1]; if (l && Math.abs(l.b - s.y) < s.h * .4 && x - (l.x + l.w) < s.h * 1.6) { l.w = Math.max(l.w, x + w - l.x); continue; } out.push({page: s.page, x, y: s.y - s.h * .86, w, h: s.h * 1.14, b: s.y, ...(s.r ? {r: s.r, W: s.W, H: s.H} : {})}); }
        return out.map(couche);
    }

    /* ═════════ 6. le document en bref, et sa nouvelle version ═════════ */
    function about(model) {
        const B = model.blocks, h = B.filter(b => b.t === 'h'), first = B.filter(b => b.page < 2 || !b.page).slice(0, 12), all = first.map(b => b.text).join('\n'), v = /\bversion\s+(\d+(?:\.\d+)?)/i.exec(all), titre = h[0]?.nom || B[0]?.text || '', top = new Map();
        for (const b of B.slice(0, 1200)) for (const n of names(b.text)) if (n.nom) { const k = fold(n.raw); const z = top.get(k) || {n: 0, raw: n.raw}; z.n++; top.set(k, z); }
        const seul = /^(\p{Lu}[\p{L}’'-]+)\s+(?:(?:de|du|des|d’|d'|de la|le|la)\s?)?\p{Lu}[\p{L}’'-]+\s*(?:[,:(–—-]|$)/u.exec(titre); appris(model); if (seul && !/^(?:les?|la|une?|des|mes|nos|vos|ses|mon|ma|son|sa|notre|votre|leur|famille|histoire|genealogie|descendance|ascendance|dossier|enquete|rapport|arbre|monsieur|madame)$/.test(fold(seul[1]))) apprend(fold(seul[1]));                       // « Untel Unnom, vitrier » : le titre apprend un prénom rare
        const T = names(titre).filter(n => n.nom)[0], best = T ? T.raw : [...top.values()].sort((a, b) => b.n - a.n)[0]?.raw || ''; const D = dates(all).filter(d => d.y > 1990).pop();
        return {titre, version: v ? v[1] : '', date: D?.raw || '', qui: best, mots: B.reduce((s, b) => s + (b.text.match(/\S+/g) || []).length, 0), titres: h.length, vide: !B.length};
    }
    /** deux versions du même document : ce qui est nouveau, changé, retiré (app-document-lu-version.js) */
    let V0 = null; const versions = () => (V0 ||= (typeof module === 'object' && module.exports ? require('./app-document-lu-version.js') : (typeof window === 'undefined' ? globalThis : window).LCNDA_DOC_VERSION)({fold, dates, lignes}));
    const compare = (A, B, o) => versions().comparer(A, B, o), compareDoux = (A, B, o, pause) => doucement(versions().pas(A, B, o), pause);
    /** qui est qui : les noms cités, réunis par personne (app-document-lu-qui.js) */
    let Q0 = null; const quiEst = () => (Q0 ||= (typeof module === 'object' && module.exports ? require('./app-document-lu-qui.js') : (typeof window === 'undefined' ? globalThis : window).LCNDA_DOC_QUI)({fold, names, cleNom, PAREILS}));
    /** l'auteur écrit sur la page de titre : « Par Antoine Mazaud », « pour Rose Durand » */
    const signe = model => { const L = []; for (const b of model.blocks.slice(0, 24)) { if (b.page > 2) break; const t = b.text; for (const n of names(t)) if (n.nom && /(?<!\p{L})(?:par|pour|auteure?|autrice|r[ée]dig[ée]e? par|recherches? de|travail de|de la main de)\s*:?\s+(?:(?:M|Mme|Mlle|Monsieur|Madame)\.?\s+)?$/iu.test(t.slice(Math.max(0, n.i - 40), n.i))) L.push(n.raw); } return [...new Set(L)]; };
    return {signe, personnes: o => quiEst().faire(o), prenoms: (a, b) => quiEst().prenoms(a, b), proche: (a, b) => quiEst().proche(a, b), graphies: (t, nom) => quiEst().graphies(t, nom), LAB, TYPES, fold, fromPdf, fromPdfDoux, extractDoux, fromNodes, nodesOfText, nodesOfDoc, search, seuls, keys, phrase, cleNom, dates, couple, memeNom, parente, pourQui, autrePrenom, quiDe, sien, vie, names, refs, cote, typeOf, degre, extract, chapitres, mention, lignes, sousTitre, find, verify, mot, rects, coin, about, compare, compareDoux, ecart: (a, b, n) => versions().ecart(a, b, n), empreinte: s => versions().empreinte(s), noces: t => tabs().noces(t), enfant: t => tabs().enfant(t), emploi: t => tabs().emploi(t),
        /** « meunier, puis épicier » → [{v, date}], un par métier */
        metiers: t => { t = String(t || ''); return (sens().listeDe(t) || [{i: 0, j: t.length}]).map(g => ({v: t.slice(g.i, g.j).trim(), date: g.date ? t.slice(...g.date) : ''})).filter(g => g.v); }};
});
