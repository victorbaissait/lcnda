/* 📄 Un document : qui est qui (moteur, sans écran ; app-document-lu-core.js l'appelle, l'écran est heritage-document-lu-g.js).
 *
 *   faire(o)         les noms que le document cite, réunis par personne :
 *                    famille  ceux qu'il relie à la personne du document, ou que tes fiches connaissent ;
 *                    reunis   plusieurs écritures, une seule personne : le document l'écrit lui-même ;
 *                    doutes   ceux qui se ressemblent (sembl) : montrés, jamais réunis sans toi ;
 *                    pas      les homonymes de la personne du document ;
 *                    mis      mis à part : toi, l'auteur, les auteurs des livres, les rois ;
 *                    autres   tous les autres, les plus cités d'abord ;
 *                    tous     les personnes, une fois tes réponses prises en compte ; de : la clé d'un nom → sa personne ;
 *   prenoms(a, b)    2 le même ; 1 le même dans une autre langue, ou presque (« Rose » et « Rosa ») ; 0 non ;
 *   proche(a, b)     deux noms de famille écrits presque pareil (« Granval » et « Granwalle »).
 *
 * Deux noms ne font une personne que si le document le dit (« Nom dans l'acte · Son vrai nom »), ou si tu le dis. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make; else root.LCNDA_DOC_QUI = make; })(typeof window === 'undefined' ? globalThis : window, function (M) {
    'use strict';
    const {fold, names, cleNom, PAREILS} = M;
    /* ═════════ 1. deux noms qui se ressemblent ═════════ */
    const GROUPE = new Map(); PAREILS.forEach((l, i) => l.forEach(p => GROUPE.has(p) || GROUPE.set(p, i)));
    /** combien de lettres à changer pour passer d'un mot à l'autre (au-delà de max : max + 1) */
    function lettres(a, b, max) {
        if (Math.abs(a.length - b.length) > max) return max + 1; let L = Array.from({length: b.length + 1}, (_, j) => j);
        for (let i = 1; i <= a.length; i++) { const l = [i]; let min = i; for (let j = 1; j <= b.length; j++) { l[j] = Math.min(L[j] + 1, l[j - 1] + 1, L[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (l[j] < min) min = l[j]; } if (min > max) return max + 1; L = l; }
        return L[b.length];
    }
    /** à peu près comment un nom sonne, dans les langues d'Europe : « Delvaux » et « Delveau », « Vagner » et « Wagner » */
    const sons = new Map(), son = w => { let z = sons.get(w); if (z === undefined) { z = fold(w).replace(/^(?:(?:de|du|des|d|von|van|zu) )+/, '').replace(/ /g, '').replace(/ph/g, 'f').replace(/th/g, 't').replace(/tsch|tch|sch|cz|sz|sh|ch/g, 'x').replace(/ck|qu|q|c(?![eiy])/g, 'k').replace(/c|z|ss/g, 's').replace(/w/g, 'v').replace(/[yj]/g, 'i').replace(/eau|au/g, 'o').replace(/ou/g, 'u').replace(/[ae]i/g, 'e').replace(/h/g, '').replace(/(.)\1+/g, '$1'); const f = z.replace(/[estdx]+$/, ''); if (f.length > 2) z = f; sons.set(w, z); } return z; };
    const proche = (a, b) => { const x = son(a), y = son(b); if (!x || !y) return false; if (x === y) return true; const n = Math.min(x.length, y.length), max = n < 4 ? 0 : n < 7 ? 1 : n < 10 ? 2 : 3; return max > 0 && x[0] === y[0] && lettres(x, y, max) <= max; };
    const groupe = p => GROUPE.get(p) ?? 'p:' + son(p);
    const prenoms = (a, b) => { const A = fold(a).split(' ').filter(Boolean), B = fold(b).split(' ').filter(Boolean); return !A.length || !B.length ? 0 : A[0] === B[0] ? 2 : groupe(A[0]) === groupe(B[0]) ? 1 : 0; };

    /* ═════════ 2. les personnes ═════════ */
    const an = x => Number(/\b(1[0-9]{3}|20[0-9]{2})\b/.exec((x.faits || []).find(f => f.ty === 'naissance')?.v || '')?.[1]) || 0;
    const nom = x => (x.F[0]?.k === 'prenom' ? [x.F[0].v || '', x.F[1]?.k === 'nom' ? x.F[1].v || '' : ''] : (n => (n ? [n.prenom, n.nom] : ['', x.titre]))(names(x.titre)[0]));
    /** « Montredon (P.-C.), La route » ou « Paul Delvaux, Les moulins » : qui a écrit ce livre */
    const auteur = t => { const s = String(t || '').split(/[«“"]|\s[–—]\s|\.\s/)[0].slice(0, 110); return new Set(fold(s).split(' ').filter(w => w.length > 1)); };
    /** la phrase où une place se trouve, sans être coupée au milieu d'un mot : [texte, début, fin] */
    function phrase(b, a, max = 190) {
        const t = a.c >= 0 && b.cells ? b.cells[a.c].text : b.text; let i = 0, j = t.length; for (const m of t.matchAll(/[.!?…;]\s+(?=[\p{Lu}«•\d])/gu)) { const k = m.index + m[0].length; if (k <= a.i) i = k; else if (m.index + 1 >= a.j) { j = m.index + 1; break; } }
        if (j - i > max) { const d = Math.max(i, a.i - Math.round((max - (a.j - a.i)) / 2)), f = Math.min(j, d + max), x = d > i ? t.indexOf(' ', d) + 1 : d, y = f < j ? t.lastIndexOf(' ', f) : f; if (x <= a.i && y >= a.j) { i = x; j = y; } } return {t: t.slice(i, j).trim(), i, j, avant: i > 0, apres: j < t.length};
    }
    /** son lien, quand le document l'écrit à côté du nom, dans une ligne qui parle de la personne du document (ou après l'avoir nommée, elle seule) : « Paul Delvaux, son beau-frère » → [début, fin] dans le texte */
    const KIN = "(?:arrière-)?(?:grands?-|petits?-|petite-|grand-)?(?:frère|sœur|oncle|tante|père|mère|fils|fille)|(?:beaux?|belles?)-(?:frère|sœur|père|mère|fils|fille)|demi-(?:frère|sœur)|neveu|nièce|cousine?|gendre|bru|parrain|marraine|filleule?|épouse|époux|femme|mari|veuve", APRES = new RegExp(`^,?\\s+(?:(?:son|sa)\\s+(?:${KIN})|(?:${KIN})\\s+d(?:e\\s+|[’'])(?=\\p{Lu}))(?!\\p{L})`, 'iu'), AVANT = new RegExp(`(?<!\\p{L})(?:son|sa)\\s+(?:${KIN})\\s*,?\\s+$`, 'iu');
    const parent = (t, a, L, sien) => { const z = t.slice(a.j, a.j + 60), m = APRES.exec(z), v = AVANT.exec(t.slice(Math.max(0, a.i - 34), a.i)), seul = i => { const N = names(t.slice(0, i)); return (sien || N.some(L)) && !N.some(n => n.nom && !L(n)); }; if (m && /^,?\s+(?:son|sa)\s/i.test(m[0])) return seul(a.i) ? [a.i, a.j + m[0].length] : null; if (m) { const n = names(t.slice(a.j + m[0].length, a.j + m[0].length + 50))[0]; return n && n.i === 0 && L(n) ? [a.i, a.j + m[0].length + n.j] : null; } return v && seul(a.i - v[0].length) ? [a.i - v[0].trimStart().length, a.j] : null; };
    const FAM = /^(?:mari(?:age|e|ee)s?|noces|unions?|epou[sx]e?s?|conjointe?s?|mari|femme|peres?|meres?|parents?|enfants?|fils|filles?|freres?|soeurs?)(?: |$)/;
    const AUTRE = /(?<!\p{L})(?:[Hh]omonymes?|[Uu]n autre(?= \p{Lu}| homme)|[Uu]ne autre(?= \p{Lu}| femme| personne)|(?:du|le|au) même nom|[Nn]e pas (?:le |la |les )?confondre|deux hommes différents|deux personnes différentes)(?!\p{L})/u;

    /**
     * items : ce que extract() a trouvé ; memes, pas : out.memes, out.pas ; B : les paragraphes ;
     * lui : la personne du document ; auteurs : son auteur ; moi : la personne qui se sert de l'app ; proches : [{id, name, first, last, rel, year}] de la fiche déjà reliée ;
     * choix : {oui: [[a, b]…] réunis par toi, seul: [clé…] détachés par toi, non: ['a|b'…] deux personnes, pas: {clé: 1} c'est elle} ; mis : {clé: 1 mis à part | 0 remis}
     *
     * Une ligne : {cle, tete, noms, fois, x, faits, lien, dit: [{b, page}], fiche | peut, kin, garde, sembl: [{p, oui}], per: sa personne, tout compris}
     */
    function faire({items, memes = [], B = [], lui = '', auteurs = [], moi = [], proches = [], choix = {}, mis = {}, apart = true}) {
        const N = new Map(); for (const x of items) if (x.s === 'gens') { let c = x.cle, k = 2; while (N.has(c)) c = `${x.cle}#${k++}`; const [p, l] = nom(x); N.set(c, {cle: c, nom: x.titre, p, l, fois: x.fois || 1, x}); }
        // une écriture que le document ne donne que dans son tableau des noms : un nom de plus pour la même personne
        const cle = t => { const n = names(t).find(n => n.nom); return n ? cleNom(n) : fold(t); }, moiMeme = lui && cle(lui);
        for (const m of memes) { const K = m.noms.map(n => cle(n.nom)); if (!K.some(k => N.has(k)) || K.includes(moiMeme)) continue; m.noms.forEach((n, i) => { const z = N.has(K[i]) ? null : names(n.nom).find(z => z.nom); if (z) N.set(K[i], {cle: K[i], nom: n.nom, p: z.prenom, l: z.nom, fois: 1, seul: 1, x: {s: 'gens', cle: K[i], titre: n.nom, id: 1e9, F: [{k: 'prenom', v: z.prenom}, {k: 'nom', v: z.nom}], ou: [{b: n.b, c: n.c, i: n.i, j: n.j}], refs: [], fois: 1, vide: 1}}); }); }
        const arbre = K => { const P = new Map([...K].map(k => [k, k])), chef = k => { while (P.get(k) !== k) k = P.get(k); return k; }; return {chef, joint: (a, b) => { a = chef(a); b = chef(b); if (a !== b) P.set(b, a); }}; };
        const seul = new Set(choix.seul || []), tri = (a, b) => b.fois - a.fois || a.x.id - b.x.id;

        // 1. ce que le document écrit lui-même, sur une même ligne ; un nom que tu as détaché reste à part
        const dit = new Map(), hors = new Map(), A1 = arbre(N.keys()), estLui = new Set([moiMeme, ...Object.entries(choix.pas || {}).filter(e => e[1]).map(e => e[0])].filter(Boolean));
        for (const m of memes) { const K = [...new Set(m.noms.map(n => cle(n.nom)))].filter(k => N.has(k) || estLui.has(k)), L = K.filter(k => !seul.has(k)); if (K.some(k => estLui.has(k))) continue; for (const k of L) if (L.length > 1) { A1.joint(L[0], k); (dit.get(k) || dit.set(k, []).get(k)).push(m); } if (L.length) for (const k of K) if (seul.has(k)) (hors.get(k) || hors.set(k, new Set()).get(k)).add(L[0]); }
        const G = new Map(); for (const n of N.values()) { const k = A1.chef(n.cle); (G.get(k) || G.set(k, []).get(k)).push(n); }
        const L = [...G.values()].map(noms => {
            noms.sort((a, b) => (a.seul || 0) - (b.seul || 0) || (b.x.lien ? 1 : 0) - (a.x.lien ? 1 : 0) || (b.l ? 1 : 0) - (a.l ? 1 : 0) || tri(a, b)); const t = noms[0], m = noms.length > 1 ? [...new Set(noms.flatMap(n => dit.get(n.cle) || []))].sort((a, b) => a.b - b.b) : [];
            return {cle: t.cle, tete: t, noms, fois: noms.reduce((s, n) => s + n.fois, 0), x: t.x, lien: noms.find(n => n.x.lien)?.x || null, faits: noms.reduce((s, n) => s + (n.x.faits?.length || 0), 0), dit: m.map(z => ({b: z.b, page: z.page})).filter((z, i, L) => L.findIndex(y => y.page === z.page) === i), pas: noms.find(n => n.x.pas)?.x.pas || null, sembl: []};
        }), ou = new Map(); for (const p of L) for (const n of p.noms) ou.set(n.cle, p);
        const out = {famille: [], reunis: [], doutes: [], pas: [], mis: [], autres: [], tous: [], de: new Map()};

        // 2. mis à part : toi, l'auteur, les auteurs des livres, les rois ; jamais quelqu'un dont le document dit autre chose
        const LIV = items.filter(x => x.s === 'livre').map(x => auteur(x.titre)), est = (p, T) => T.some(t => { const n = names(t).find(n => n.nom); return !!n && prenoms(n.prenom, p.tete.p) === 2 && fold(n.nom) === fold(p.tete.l); });
        const livre = p => p.tete.l && LIV.some(S => fold(p.tete.l).split(' ').every(w => S.has(w)) && S.has(fold(p.tete.p).split(' ')[0])), reste = [];
        for (const p of L) {
            if (p.tete.seul) continue; // tu l'as détaché, et le document ne le dit nulle part ailleurs
            const v = mis[p.cle], k = v === 1 ? 'choix' : !apart || v === 0 || p.lien || p.faits || p.noms.length > 1 || p.pas ? '' : est(p, moi) ? 'toi' : est(p, auteurs) ? 'auteur' : p.x.roi ? 'roi' : livre(p) ? 'livre' : '';
            if (k) { p.mis = k; out.mis.push(p); } else if (p.pas || choix.pas?.[p.cle]) { p.elle = choix.pas?.[p.cle] ? 1 : 0; out.pas.push(p); } else reste.push(p);
        }

        // 3. la famille : ce que le document dit (« Enfant »…), puis ceux que la fiche connaît déjà sous le même prénom
        const pris = new Set(), entre = p => { if (!pris.has(p)) { pris.add(p); out.famille.push(p); } }, vaut = (p, r) => { let s = 0; for (const n of p.noms) { const f = prenoms(r.first || r.name, n.p); if (!f) continue; const y = an(n.x); if (r.year && y && Math.abs(r.year - y) > 3) return 0; const l = !n.l ? (n.x.lien ? 2 : 0) : fold(n.l) === fold(r.last) ? 3 : proche(n.l, r.last) ? 1 : 0; if (l) s = Math.max(s, l * 2 + (f === 2 ? 1 : 0)); } return s; };
        for (const p of reste) if (p.lien && !p.lien.de?.length) entre(p);
        for (const r of proches) {
            const [z] = reste.map(p => [p, vaut(p, r)]).filter(([p, s]) => s && !p.fiche && (!p.lien || !p.lien.de?.length && p.lien.lien === r.rel)).sort((a, b) => (b[0].lien ? 1 : 0) - (a[0].lien ? 1 : 0) || b[1] - a[1] || b[0].fois - a[0].fois); if (!z) continue;
            const [p, s] = z; if (s >= 5 || p.lien) p.fiche = r; else p.peut = r; p.rel = r.rel; entre(p);
        }
        for (const p of reste) if (p.lien) entre(p);
        const L0 = names(lui).find(n => n.nom) || names(lui)[0], cestLui = n => !!L0 && fold(n.prenom).split(' ')[0] === fold(L0.prenom).split(' ')[0] && (!n.nom || fold(n.nom) === fold(L0.nom) || proche(n.nom, L0.nom)), LIGNES = new Set(items.filter(x => x.s === 'fait').map(x => x.ou[0]?.b));
        // « Mariage : 9 juin 1846, avec Paul Delvaux », « Mère : Anne Durand » : une ligne qui parle de la personne du document
        for (const x of items) if (x.s === 'fait' && (/^(?:mariage|pere|mere|enfant)$/.test(x.ty || '') || FAM.test(fold(x.titre)))) for (const F of x.F) if (F.k === 'valeur' && F.v) for (const n of names(F.v)) { const p = n.nom && ou.get(cleNom(n)); if (!p || p.kin || p.mis || p.pas) continue; p.kin = {t: `${x.titre} : ${F.v}`.slice(0, 160), b: x.ou[0]?.b, page: B[x.ou[0]?.b]?.page}; entre(p); }
        if (L0) for (const p of reste) if (!p.kin) for (const n of p.noms) { if (p.kin || !n.l) break; for (const a of n.x.ou) { const b = B[a.b]; if (!b || b.t === 'h') continue; const t = a.c >= 0 && b.cells ? b.cells[a.c].text : b.text, k = parent(t, a, cestLui, LIGNES.has(a.b)); if (k) { p.kin = {t: t.slice(...k), b: a.b, page: b.page}; entre(p); break; } } }

        // 4. ceux qui se ressemblent : même prénom (ou le même dans une autre langue), nom presque pareil ; jamais deux lignes d'un même tableau, ni deux âges qui ne vont pas
        const libres = new Set([...reste.filter(p => !pris.has(p)), ...out.pas]), PR = new Map(), gr = n => groupe(fold(n.p).split(' ')[0]); for (const p of libres) for (const g of new Set(p.noms.map(gr))) (PR.get(g) || PR.set(g, []).get(g)).push(p);
        const memeTable = (a, b) => a.noms.some(n => n.x.tbs?.size && b.noms.some(m => [...n.x.tbs].some(t => m.x.tbs?.has(t)))), semblent = (p, q) => { if (p.x && memeTable(p, q)) return false; for (const n of p.noms) for (const m of q.noms) { if (!n.l || !m.l || !prenoms(n.p, m.p) || !(fold(n.l) === fold(m.l) || proche(n.l, m.l))) continue; const a = an(n.x), b = an(m.x); if (!a || !b || Math.abs(a - b) <= 12) return true; } return false; };
        const voisins = (p, noms = p.noms) => { const S = new Set(), q = {noms, x: p.x}; for (const n of noms) for (const z of PR.get(gr(n)) || []) if (z !== p && libres.has(z) && !S.has(z) && (!z.pas || p.pas) && semblent(q, z)) S.add(z); return [...S].sort(tri).slice(0, 8); };
        const montre = (p, V) => { p.sembl = V.map(q => ({p: q, oui: 0})); for (const q of V) libres.delete(q); };
        for (const p of out.famille) { // le nom de famille d'un enfant n'est pas toujours écrit : celui de sa fiche, sinon celui de la personne du document ; le même prénom d'abord, une autre langue seulement avec le même nom
            const r = p.fiche || p.peut, l = r?.last || (/^(?:child|sibling)$/.test(p.lien?.lien || '') ? L0?.nom : '') || '', noms = l && p.noms.every(n => !n.l) ? [{p: p.tete.p, l, x: p.x, cle: p.cle}] : p.noms;
            montre(p, voisins(p, noms).filter(z => !(r?.year && an(z.x) && Math.abs(r.year - an(z.x)) > 3) && z.noms.some(n => noms.some(m => prenoms(n.p, m.p) === 2 || fold(n.l) === fold(m.l)))));
        }
        out.pas.sort(tri); for (const p of out.pas) if (libres.has(p)) { libres.delete(p); montre(p, voisins(p).filter(z => z.pas)); } out.pas = out.pas.filter(p => !out.pas.some(q => q.sembl.some(z => z.p === p)));
        const otes = new Set([...hors.values()].flatMap(S => [...S])); for (const p of [...libres].filter(p => p.noms.length > 1 || p.noms.some(n => otes.has(n.cle))).sort(tri)) if (libres.has(p)) { libres.delete(p); montre(p, voisins(p)); out.reunis.push(p); }
        const non = new Set(choix.non || []), paire = (p, q) => p.noms.some(n => q.noms.some(m => non.has(n.cle + '|' + m.cle) || non.has(m.cle + '|' + n.cle)));
        for (const p of [...libres].sort(tri)) if (libres.has(p)) { libres.delete(p); montre(p, voisins(p)); (p.sembl.length ? out.doutes : out.autres).push(p); }
        for (const [k, S] of hors) for (const c of S) { const p = ou.get(c), q = ou.get(k); if (p !== q && !p.sembl.some(z => z.p === q)) p.sembl.push({p: q, oui: 0, hors: 1}); }

        // 5. ce que tu as réuni toi-même
        const rang = new Map(); [out.famille, out.reunis, out.doutes, out.pas, out.autres, out.mis].forEach((l, i) => l.forEach(p => rang.set(p, i))); const A2 = arbre(L.map(p => p.cle)), R = new Map();
        for (const [a, b] of choix.oui || []) if (ou.has(a) && ou.has(b)) A2.joint(ou.get(a).cle, ou.get(b).cle); for (const p of L) { const k = A2.chef(p.cle); (R.get(k) || R.set(k, []).get(k)).push(p); }
        for (const l of R.values()) {
            l.sort((a, b) => (rang.get(a) ?? 9) - (rang.get(b) ?? 9) || tri(a, b)); const p = l[0], noms = l.flatMap(q => q.noms), per = {cle: p.cle, tete: p.tete, x: p.x, noms, fois: noms.reduce((s, n) => s + n.fois, 0), lien: l.find(q => q.lien)?.lien || null, pas: p.pas, elle: p.elle, mis: p.mis, toi: l.length > 1 ? 1 : 0}; for (const q of l) q.per = per; if (!p.tete.seul) { out.tous.push(per); for (const n of noms) out.de.set(n.cle, per); }
            for (const q of l.slice(1)) { const z = p.sembl.find(z => z.p === q); if (z) z.oui = 1; else p.sembl.push({p: q, oui: 1}); for (const y of q.sembl) if (y.p !== p && !l.includes(y.p) && !p.sembl.some(z => z.p === y.p)) p.sembl.push(y); q.dans = p; }
        }
        for (const k of ['famille', 'reunis', 'doutes', 'pas', 'autres', 'mis']) out[k] = out[k].filter(p => !p.dans);
        for (const p of out.doutes) p.rep = p.sembl.some(z => z.oui) ? 'oui' : p.sembl.every(z => paire(p, z.p)) ? 'non' : '';
        out.autres.sort((a, b) => (b.faits ? 1 : 0) - (a.faits ? 1 : 0) || tri(a, b));

        // 6. ce que le document en dit : un homonyme annoncé, une phrase qui parle des deux
        for (const p of [...out.reunis, ...out.famille]) for (const n of p.noms) { if (p.garde) break; for (const a of n.x.ou) { const b = B[a.b]; if (!b || b.t === 'h') continue; const s = phrase(b, a, 220), m = AUTRE.exec(s.t); if (m && Math.abs(m.index - (a.i - s.i)) < 90) { p.garde = {...s, b: a.b, page: b.page}; break; } } }
        for (const p of out.doutes) { const Z = new Map(); for (const n of p.noms) for (const a of n.x.ou) if (!Z.has(a.b)) Z.set(a.b, a); for (const {p: q} of p.sembl) for (const n of q.noms) for (const a of n.x.ou) { const z = Z.get(a.b), b = B[a.b]; if (!z || !b || p.deux) continue; if (b.t === 'tr' && !b.lst) { p.deux = {t: b.cells.map(c => c.text).join(' · ').slice(0, 220), b: a.b, page: b.page}; continue; } const u = z.i < a.i ? {c: a.c, i: z.i, j: a.j} : {c: a.c, i: a.i, j: z.j}; if (z.c === a.c && u.j - u.i < 260) p.deux = {...phrase(b, u, 260), b: a.b, page: b.page}; } }
        return out;
    }
    /** les façons d'écrire un nom, dans une case : « Mazaud (deux fois), Mazeau » → deux ; « Léonard Mazaud, meunier » → une. nom : comment la personne s'appelle, pour reconnaître son nom de famille → [{first, last}] */
    function graphies(t, nom) {
        const moi = names(String(nom || '')).find(n => n.nom), ref = moi ? moi.nom : String(nom || '').trim().split(/\s+/).at(-1) || '', out = [], vus = new Set(), met = (first, last) => { const k = `${first}|${last}`.toLowerCase(); if (last && !vus.has(k)) { vus.add(k); out.push({first, last, pres: !ref || proche(last, ref)}); } };
        for (const part of String(t || '').replace(/\([^)]*\)/g, ' ').replace(/[«»"“”]/g, ' ').split(/[;,/]|\s(?:ou|puis|et)\s/)) {
            const w = part.replace(/\s+/g, ' ').trim(); if (!w) continue; const n = names(w)[0]; if (n && n.prenom && n.nom) { met(n.prenom, n.nom); continue; }
            const a = (/^\p{L}[\p{L}’'-]*/u.exec(w) || [''])[0]; if (a && (ref && proche(a, ref) || !out.length && w === a)) met('', a);
        }
        const L = out.some(g => g.pres) ? out.filter(g => g.pres) : out; return L.map(({first, last}) => ({first, last})); // « il déclare, Paul Delvaux témoigne » : le témoin n'est pas une façon d'écrire son nom
    }
    return {faire, prenoms, proche, son, phrase, graphies};
});
