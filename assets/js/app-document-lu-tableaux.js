/* 📄 Un document : les tableaux qui comptent, et les fiches écrites ligne par ligne (moteur, sans écran ; app-document-lu-core.js l'appelle au moment du tri).
 *
 *   genre(h, R, ctx)   à quoi sert un tableau, d'après ses titres de colonnes ET ses cases :
 *                      gens    une ligne = quelqu'un (« Enfant · Né le · Métier · Marié à ») et ce que le document en dit ;
 *                      menage  les gens d'un même foyer, un jour de recensement ;
 *                      essai   des noms à essayer dans les recherches ;
 *                      envoi   quand envoyer chaque lettre ;
 *                      noces   « Époux · Épouse · Date » : une ligne = un mariage ; actes : « Date · Nom », sous un titre qui dit la sorte d'acte ;
 *                      null    rien de connu : il est montré tel quel, et c'est à la personne de dire quoi en faire ;
 *   personne(b, g, h)  une ligne « gens » → son nom, et ce que chaque case dit de cette personne ;
 *   morceaux(t)        « tient l'auberge ; morte le 3 mai 1871 » → ses faits datés, chacun à sa place exacte ;
 *   vieDe(t)           « 2 – Pierre Mazaud, meunier, ° 12 mars 1802 Montval, x 1829 Anne Lacombe » → quelqu'un, et chacun de ses faits ;
 *   noces(t)           « Paul Delvaux, charron, 9 juin 1846 » → avec qui, quand ;
 *   fiches(blocs)      « Né le : … », « Métier : … » à la suite → la fiche de quelqu'un ;
 *   memes(blocs)       les noms que le document met sur la même ligne (« Nom dans l'acte · Son vrai nom »).
 *
 * Rien n'est inventé : chaque morceau rendu est une place exacte du texte ; ce qui n'est pas sûr reste une note, entière. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make; else root.LCNDA_DOC_TABLEAUX = make; })(typeof window === 'undefined' ? globalThis : window, function (M) {
    'use strict';
    const {fold, names, dates, typeOf, METIER, HOMO, QUIC} = M;
    const net = s => String(s ?? '').replace(/\s+/g, ' ').trim(), RIEN = /^[\s?—–\-./…*]*$|^(?:date |lieu )?(?:inconnue?s?|non (?:trouve|connu|su|dit|renseigne)e?s?|neant|aucune?|incertaine?s?)$/;
    const part = (L, f) => { const V = L.filter(Boolean); return V.length ? V.filter(f).length / V.length : 0; };

    /* ═════════ 1. ce que dit un titre de colonne ═════════ */
    const COL = {
        naissance: /^(?:nee?s?|ne e|naiss(?:ances?)?|(?:dates?|lieux?|jour|annees?) (?:et lieux? )?de (?:naissance|bapteme)|baptemes?|baptisee?s?)(?: |$)/,
        mort: /^(?:morte?s?|deces|decedee?s?|decede e|(?:dates?|lieux?|jour|annees?) (?:et lieux? )?(?:de |du )?(?:la )?(?:deces|mort|inhumation|sepulture)|inhumations?|inhumee?s?|sepultures?|enterree?s?|enterrements?)(?: |$)/,
        mariage: /^(?:mariee?s?|marie e|mariages?|noces|unions?|(?:dates?|lieux?) (?:du |de )?mariage|epouses?|epoux|conjointe?s?|femme|mari|avec qui)(?: |$)/,
        metier: METIER,
        domicile: /^(?:domiciles?|adresses?|residences?|demeures?|habite|habitation|(?:lieu|commune) de (?:residence|vie|domicile))(?: |$)/,
        age: /^ages?(?: |$)/,
        parents: /^(?:pere|mere|parents?|pere et mere|filiation|fils de|fille de|noms? (?:du pere|de la mere|des parents))(?: |$)/
    };
    const LIEUSEUL = /(?: a| lieu| ou| commune| paroisse)$|^(?:lieux?|communes?|paroisses?) /;
    /** la sorte de fait d'une colonne, si ses cases le confirment (« Mort à Valombre » au-dessus de noms : ce n'est pas une date de décès) */
    function sorte(h, C) {
        const z = fold(h), k = Object.keys(COL).find(k => COL[k].test(z)); if (!k) return null; const lieu = LIEUSEUL.test(z) && k !== 'metier' && k !== 'domicile' && k !== 'age' ? 1 : 0;
        if (/^(naissance|mort)$/.test(k) && !lieu && part(C, t => dates(t).length || RIEN.test(fold(t)) || RIEN.test(net(t))) < .5) return null; if (lieu && k !== 'mariage' && part(C, t => names(t).some(n => n.nom)) > .5) return null;
        if (k === 'age' && part(C, t => /\d/.test(t)) < .5) return null; if (k === 'mariage' && lieu && part(C, t => dates(t).length || names(t).some(n => n.nom)) > .4) return {ty: k}; return {ty: k, ...(lieu ? {lieu} : {})};
    }
    const PASNOM = /(?:pere|mere|parrain|marraine|commune|paroisse|lieu|ville|rue|village|regiment|registre|navire|bateau|famille|fonds|archives|depot|maison|notaire)(?: |$)/;
    const NOM = /^(?:noms?|nom complet|noms? (?:et )?prenoms?|prenoms? (?:et )?noms?|personnes?(?: .+)?|hommes?(?: .+)?|individus?|qui|soldats?|habitants?|occupants?|membres?(?: .+)?|noms? (?:ecrits?|lus?|dans .+|de famille|de naissance|d usage|de l .+|sur .+))$/, PRENOM = /^(?:prenoms?|petits? noms?)$/;
    const AUTRENOM = /^(?:(?:son |leur |le |les )?(?:vrais?|veritables?|autres?|anciens?|nouveaux?|nouvel) noms?(?: |$)|(?:son )?surnoms?$|alias|dite?$|en realite|identifie|noms? (?:sur|dans|exact|reel|actuel))/;
    const LIENS = [['child', /^(?:(?:ses|mes|leurs?|les|ces|l|un|une) )?(?:\w+ )?(?:enfants?|fils|filles?|garcons?|descendants directs)(?: |$)/], ['sibling', /^(?:(?:ses|mes|leurs|les) )?(?:\w+ )?(?:freres?|soeurs?|fratrie)(?: |$)/], ['spouse', /^(?:(?:ses|mes|les|son|sa) )?(?:conjointe?s?|epoux|epouses?|maris?|femmes?)$/], ['parent', /^(?:(?:ses|mes|les) )?(?:parents|pere et mere)$/]];
    /** « Enfant » en tête de colonne, « Ses enfants » au-dessus du tableau → le lien avec la personne du document */
    const lienDe = t => { const z = fold(t).replace(/^(?:\d+|[ivx]+) /, ''); return /(?:^| )(?:petits? enfants?|petites? filles?|petits? fils|beaux? enfants?|enfants? (?:trouves?|assistes?|soldats?|naturels? de la))(?: |$)/.test(z) ? '' : LIENS.find(l => l[1].test(z))?.[0] || ''; };

    /** « Rose Durand et Paul Lacombe », « Durand, Lacombe, Mazaud » : plusieurs personnes dans la même case (une parenthèse redit souvent le même nom : elle ne compte pas) */
    const sansPar = t => t.replace(/\([^()]*\)/g, z => ' '.repeat(z.length)), plusieurs = t => { const s = sansPar(t), N = names(s).filter(n => n.nom); return N.length > 1 && new Set(N.map(n => fold(n.nom))).size > 1 || N.length > 0 && /^\s*\p{Lu}[\p{L}’'-]*(?:\s*,\s*\p{Lu}[\p{L}’'-]*)*\s+et\s+\p{Lu}/u.test(s) || s.split(/\s*[,;]\s*|\s+et\s+/).filter(z => /^\p{Lu}[\p{L}’'-]*(?: \p{Lu}[\p{L}’'-]*)*\s*$/u.test(z)).length > 2; };
    /** une case qui a l'air d'un nom de personne */
    const nommee = t => { const s = net(t).split(/[,;(]/)[0]; return /^[«"“]?\s*\p{Lu}[\p{L}’'. -]*$/u.test(s) && s.split(' ').length < 7; };
    const SITU = /^(?:situations?|positions?|qualites?|liens?|parente|etat civil|etats?|roles?|place|rang|chef|rapport|fonction)(?: |$)/, FEU = /^(?:n |no |numeros? )?(?:de |du |d )?(?:menages?|maisons?|feux?|foyers?)$/;
    const CENS = /(?:^| )(?:recensements?|denombrements?|listes? nominatives?|etats? des ames|menages?|foyers?|sous le meme toit|a la maison|toute la famille|la famille en)(?: |$)/;
    const ESSAI = /(?:variantes?|orthographes?|graphies|ecritures possibles|facons d ecrire|noms? (?:a |qu il faut )(?:essayer|chercher|tester)|noms? possibles?|noms? proches?|noms? voisins?)(?: |$)/, FORME = /^(?:(?:noms?|formes?|variantes?|orthographes?|graphies?|ecritures?)(?: (?:a (?:essayer|chercher|tester)|possibles?|proches?|voisine?s?))?|a (?:essayer|chercher|tester))$/;
    const ENVOI = /^(?:quand|date|moment|ordre|envoyer|a envoyer)(?: |$)/, LETTRE = /^(?:lettres?|courriers?|messages?|n|no|numero)$/;
    const MARI = /^(?:epoux|mari|marie|homme|lui)$/, FEMME = /^(?:epouse|femme|mariee|elle)$/, QUAND = /^(?:dates?(?: .+)?|quand|jour|annees?|le)$/;
    const ACTE = [['naissance', /(?:^| )(?:naissances?|baptemes?|baptises)(?: |$)/], ['mariage', /(?:^| )(?:mariages?|noces|unions)(?: |$)/], ['mort', /(?:^| )(?:deces|morts|sepultures?|inhumations?|enterrements?)(?: |$)/]];

    /**
     * h : les titres de colonnes ; R : ses lignes ([{cells: [{text}]}]) ; ctx : {titre (celui juste au-dessus), avant (la ligne d'avant), dessus (les autres titres)}
     * → {k: 'gens'|'menage'|'essai'|'envoi'|'noces'|'actes', …les colonnes} ou null
     */
    function genre(h, R, ctx = {}) {
        const H = h.map(fold), n = H.length, col = k => R.map(b => b.cells[k]?.text || ''), C = H.map((_, k) => col(k)), T1 = fold(ctx.titre || ''), T2 = [ctx.titre, ctx.avant, ...(ctx.dessus || [])].map(z => fold(z || '')).join(' | '), trouve = (re, sauf = []) => H.findIndex((z, k) => !sauf.includes(k) && re.test(z));
        if (!H.some(Boolean) || n < 2 || !R.length) return null;
        // l'ordre d'envoi des lettres
        const le = trouve(LETTRE), qe = trouve(ENVOI); if (le >= 0 && qe >= 0 && le !== qe && /lettre|courrier/.test(H[le] + ' ' + T2) && part(C[le], t => /\d/.test(t)) > .6 && part(C[qe], t => t.length > 3) > .5) return {k: 'envoi', num: le, quand: qe};
        // des noms à essayer : des noms de famille, à la suite, sous un titre qui le dit
        const fo = trouve(FORME); if (fo >= 0 && ESSAI.test(T2 + ' ' + H[fo] + ' ') && trouve(QUAND) < 0 && part(C[fo], t => t.split(/\s*[,;/]\s*/).every(z => /^\p{Lu}[\p{L}’'-]*(?: \p{L}[\p{L}’'-]*){0,2}$/u.test(net(z)))) > .7) return {k: 'essai', nom: fo, rang: trouve(/^(?:rangs?|ordre|priorite|n|no)$/), pour: H.findIndex((z, k) => k !== fo && !/^(?:rangs?|ordre|priorite|n|no)$/.test(z) && z)};
        // « Époux · Épouse · Date »
        const eh = trouve(MARI), ef = trouve(FEMME), dt = trouve(QUAND); if (eh >= 0 && ef >= 0 && dt >= 0 && part(C[eh], nommee) > .6 && part(C[ef], nommee) > .6) return {k: 'noces', lui: eh, elle: ef, date: dt};
        let kn = H.findIndex(z => NOM.test(z) && !PASNOM.test(z)), kp = trouve(PRENOM), lien = ''; if (kp >= 0 && kn >= 0 && kn === kp) kn = -1;
        if (kn < 0) { const k = H.findIndex((z, k) => k < 2 && lienDe(z)); if (k >= 0 && !(k > 0 && kp < 0 && H[0] && !/^(?:rang|n|no|ordre)$/.test(H[0]))) { kn = k; lien = lienDe(H[k]); } }
        const kq = kn >= 0 ? kn : kp; if (kq < 0 || part(C[kq], nommee) < .7 || C[kq].filter(Boolean).length < R.length * .7) return null;
        const S = H.map((_, k) => (k === kn || k === kp ? null : sorte(h[k], C[k]))), dj = H.findIndex((z, k) => QUAND.test(z) && !S[k]), age = S.findIndex(s => s?.ty === 'age'), sit = H.findIndex((z, k) => k !== kq && !S[k] && SITU.test(z)), feu = trouve(FEU);
        if (!lien) lien = T1 && !H.some(z => QUIC.test(z)) ? lienDe(ctx.titre) : '';
        // un ménage recensé : des noms, des âges, et ce que chacun est dans la maison (ou un titre qui parle de recensement)
        if (age >= 0 && (sit >= 0 || CENS.test(T2)) && !S.some(s => /^(?:naissance|mort|mariage)$/.test(s?.ty || '') && !s.lieu) && (feu >= 0 || R.length < 16) && dj < 0) return {k: 'menage', nom: kn, prenom: kp, age, sit, metier: S.findIndex(s => s?.ty === 'metier'), lieu: S.findIndex(s => s?.ty === 'naissance'), feu};
        const vrai = H.findIndex((z, k) => k !== kq && AUTRENOM.test(z) && part(C[k], nommee) > .6), vital = S.filter(s => s && s.ty !== 'age').length, connus = part(C[kq], t => names(t).some(z => z.nom) && !plusieurs(t) && !/:/.test(t));
        // « Date · Nom · Père · Mère », sous « Baptêmes de … » : une ligne = un acte
        if (dj >= 0 && !lien) { const A = ACTE.find(a => a[1].test(T1)) || ACTE.find(a => a[1].test(H[dj])); return A && connus > .4 && !vital ? {k: 'actes', ty: A[0], nom: kn, prenom: kp, date: dj} : null; }
        if (lien || vital || connus >= .6 && kn >= 0) return {k: 'gens', nom: kn, prenom: kp, lien, vrai, S};
        return null;
    }

    /* ═════════ 2. les faits d'une ligne ═════════ */
    const NATIF = /^[«"“\s]*(?:(?:il|elle)\s+est\s+)?(?:nati(?:f|ve)|originaire|née?)\s+(?:de\s+(?:la\s+|l[’'])?|du\s+|des\s+|d[’']|à\s+(?:la\s+)?|aux?\s+|en\s+)(?=[«"“\s]*\p{L})/iu, CROIX = /^[^;]{2,48}?[\s,]\s*[†‡]\s*(?=\S)|^[†‡]/;
    const AVANT = '(?:(?:il|elle|qui)\\s+(?:est\\s+)?|est\\s+)?', FM = new RegExp(`^${AVANT}(?:morte?|décédée?|décède|meurt|mourut|inhumée?)(?!\\p{L})`, 'iu'), FN = new RegExp(`^${AVANT}(?:née?|naît|baptisée?)(?!\\p{L})`, 'iu'), FE = new RegExp(`^${AVANT}(?:(?:re)?mariée?|épouse|épousa|se\\s+(?:re)?marie)(?!\\p{L})`, 'iu');
    /** les morceaux d'une longue case qui disent un fait daté de CETTE personne : [{ty, i, j}] (« deux enfants morts jeunes », « pas morte ici avant 1851 » n'en sont pas) */
    /** « mort à trois jours », « morte en bas âge » : un décès, même sans date */
    const JEUNE = /^(?:(?:il|elle)\s+)?(?:est\s+)?(?:morte?|décédée?)\s+(?:jeune|enfant|(?:en|dès le)\s+(?:bas\s+âge|berceau)|à\s+(?:la\s+naissance|(?:\d{1,3}|\p{Ll}+(?:[- ]\p{Ll}+)?)\s+(?:heures?|jours?|semaines?|mois|ans?)))(?!\p{L})/iu;
    function morceaux(t) {
        const out = [], P = []; let a = 0, par = 0; for (let i = 0; i <= t.length; i++) { const c = t[i]; if (c === '(' || c === '«') par++; else if ((c === ')' || c === '»') && par) par--; if (i === t.length || !par && (c === ';' || c === '.' && /^\.\s+\p{Lu}/u.test(t.slice(i, i + 4)))) { P.push([a, i]); a = i + 1; } }
        for (let [i, j] of P) { while (i < j && /\s/.test(t[i])) i++; while (j > i && /[\s.]/.test(t[j - 1])) j--; const s = t.slice(i, j), nat = NATIF.exec(s); if (nat && !dates(s).length && !out.some(z => z.ty === 'naissance')) { const b = j - (/[\s»"”.]*$/.exec(s)[0].length), a = i + nat[0].length; if (b > a) { out.push({ty: 'naissance', i: a, j: a, lieu: [a, /«/.test(s.slice(nat[0].length)) ? j : b], deb: i, fin: j}); continue; } }
            if (JEUNE.test(s) && !dates(s).length && !out.some(z => z.ty === 'mort')) { out.push({ty: 'mort', i, j}); continue; }
            const ty = CROIX.test(s) ? 'mort' : FM.test(s) ? 'mort' : FN.test(s) ? 'naissance' : FE.test(s) ? 'mariage' : ''; if (!ty || ty !== 'mariage' && !dates(s).length || ty === 'mariage' && !names(s).some(n => n.nom) && !dates(s).length || out.some(z => z.ty === ty && ty !== 'mariage')) continue; out.push({ty, i, j}); }
        return out;
    }
    const NOMDIT = /\p{Lu}[\p{L}’'-]+(?:\s+(?:(?:de|du|des|la|le)\s+|d[’'])?\p{Lu}[\p{L}’'-]+)+/u, VIDE = /^[\s,;:.(–—-]+|(?<![\s,;:(–—-])[\s,;:(–—-]+$/g;
    /** un mariage écrit dans une case : {nom, date, place, reste} ; ce qui n'est pas écrit manque */
    function noces(t) {
        t = String(t || ''); const n = names(t).find(z => z.nom), m = n ? null : NOMDIT.exec(t), nom = n ? n.raw : m ? m[0] : '', o = {}, i = nom ? n?.i ?? m.index : -1; let lui = t.length; if (nom) { MARQ.lastIndex = i + nom.length; for (let k; (k = MARQ.exec(t));) if (SORTE(k) !== 'mariage') { lui = Math.min(lui, k.index); break; } const f = FILS.exec(t.slice(i + nom.length)); if (f) lui = Math.min(lui, i + nom.length + f.index); }
        const D = dates(t.slice(0, lui))[0] || (lui < t.length ? null : dates(t)[0]); if (nom) o.nom = nom; if (D) o.date = D.raw; if (!nom && !D) return o; const ote = [];
        const vb = /^\s*(?:[×†°]|[xX](?=\s))?\s*(?:\d+\s?[)°.]\s*)?(?:(?:il|elle)\s+)?(?:est\s+)?(?:(?:(?:re)?mari[ée]e?|épouse|épousa|se\s+(?:re)?marie|mar\.|unie?|mariage)(?!\p{L}))?/iu.exec(t); if (vb[0]) ote.push([0, vb[0].length]); if (nom) ote.push([i - (/(?:^|[\s,])(?:avec|à|et)\s+$/i.exec(t.slice(0, i))?.[0].length || 0), i + nom.length]); if (D) ote.push([D.i - (/(?:^|[\s,])(?:le|en)\s+$/i.exec(t.slice(0, D.i))?.[0].length || 0), D.j]);
        const L = /(?:^|[\s,])(?:à|au|aux)\s+(\p{Lu}[\p{L}’'-]*(?:[ -](?:(?:sur|sous|en|lès|les|le|la|de|du|des)[ -]|d[’']|l[’'])*\p{Lu}[\p{L}’'-]*)*)/gu; for (const z of t.slice(0, lui).matchAll(L)) { const p = z.index + z[0].length - z[1].length; if (i < 0 || p >= i + nom.length || p + z[1].length <= i) { o.place = z[1]; ote.push([z.index, z.index + z[0].length]); break; } }
        if (!o.place && D && i > D.j) { const m = t.slice(D.j, i), w = m.replace(/^[\s,]+/, '').replace(/(?<![\s,])[\s,]*(?:(?<!\p{L})avec\s*)?$/iu, '').replace(/^\(([^()]+)\)$/, '$1'); if (/^\p{Lu}[\p{L}’'-]+(?: [\p{L}’'-]+){0,4}(?:\s*\([^()]{2,30}\))?$/u.test(w) && !names(w).some(z => z.nom) && !M.pasLieu(w)) { o.place = w; const k = D.j + m.indexOf(w); ote.push([k, k + w.length]); } }
        let reste = ''; ote.sort((a, b) => a[0] - b[0]); let a = 0; for (const [x, y] of [...ote, [t.length, t.length]]) { if (x > a) reste += t.slice(a, x) + ' '; a = Math.max(a, y); } reste = reste.replace(/\s+/g, ' ').replace(/ (?=[,;.)])/g, '').replace(/,(?:\s*,)+/g, ',').replace(/\(\s*\)/g, '').replace(VIDE, '').trim(); if (!reste.includes('(')) reste = reste.replace(/\)$/, ''); if (o.place && RIEN.test(fold(o.place))) delete o.place; if (/\p{L}{2}|\d/u.test(reste) && !RIEN.test(fold(reste))) o.reste = reste; // « lieu inconnu » n'est ni un lieu, ni un détail
        if (lui < t.length) { const s = t.slice(lui), K = []; MARQ.lastIndex = 0; for (let k; (k = MARQ.exec(s));) K.push([SORTE(k), k.index]); K.forEach(([ty, d], k) => { const v = s.slice(d, K[k + 1]?.[1] ?? s.length).split(/[;)]/)[0].replace(VIDE, '').replace(/\s+et$/, ''); if (/^(?:naissance|mort)$/.test(ty) && !o[ty] && dates(v).length) o[ty] = v; }); } return o;
    }

    /** « une fille, Rose, née en 1851 » : un enfant de plus, écrit dans la case */
    const ENFANT = /(?<!\p{L})(?:(un fils|un garçon)|(une fille)|un enfant)\s*[,:]?\s+(?:nommée?\s+|prénommée?\s+|appelée?\s+)?(\p{Lu}\p{Ll}[\p{L}’'-]*(?: \p{Lu}\p{Ll}[\p{L}’'-]*){0,2})(?=\s*(?:[,;.(]|$|né|baptis|en |vers |le ))/u;
    const enfant = t => { const m = ENFANT.exec(t); if (!m || !names(m[3])[0] || names(m[3])[0].i) return null; const j = m.index + m[0].length, D = dates(t).find(d => d.i >= j && /^[\s,(]*(?:(?:née?|baptisée?)\s+)?(?:le |en |l[’']an )?$/i.test(t.slice(j, d.i))); return {i: m.index, j: D ? D.j : j, prenom: m[3], sexe: m[1] ? 'M' : m[2] ? 'F' : '', ...(D ? {ne: D.raw} : {})}; };
    const PRENOMSEUL = /^\p{Lu}[\p{L}’'-]*(?: \p{Lu}[\p{L}’'-]*){0,3}$/u, HAUT = /^\p{Lu}[\p{Lu}’'-]+(?: (?:(?:de|du|des|la|le) )*\p{Lu}[\p{Lu}’'-]+)*$/u;
    /** « DURAND Pierre », « Pierre Durand, meunier », « Pierre » → où sont écrits le prénom, le nom et le reste de la case : [i, j] */
    function ecrit(t, seul) {
        const c = t.search(/[,;(]/), s = (c < 0 ? t : t.slice(0, c)).replace(/[\s»"”]+$/, ''), i0 = /^[\s«"“]*/.exec(s)[0].length, o = {}, W = [...s.matchAll(/[^\s«»"“”]+/g)].map(m => [m.index, m.index + m[0].length, m[0]]); if (!W.length || /[:!?]/.test(s) || / et /.test(s)) return null;
        let R = t.slice(s.length).replace(/^[\s,;»"”–—-]+/, ''); if (/^\([^()]*\)[\s.;,]*$/.test(R)) R = R.slice(1);
        const n = names(s).find(z => z.nom), haut = W.filter(w => HAUT.test(w[2]) && w[2].length > 1);
        if (haut.length && haut.length < W.length) { const a = W.indexOf(haut[0]), b = W.indexOf(haut.at(-1)); if (a === 0) { o.nom = [W[0][0], W[b][1]]; o.prenom = [W[b + 1]?.[0] ?? W[b][1], s.length]; } else { o.prenom = [i0, W[a - 1][1]]; o.nom = [W[a][0], s.length]; } }
        else if (n && n.i - i0 < 2) { o.prenom = [n.i, n.i + n.prenom.length]; o.nom = [n.i + n.prenom.length + 1, s.length]; } else if (W.length === 1) o[seul || names(s)[0] ? 'prenom' : 'nom'] = [i0, s.length];
        else if (seul && PRENOMSEUL.test(s.trim()) && W.every(w => names(w[2])[0])) o.prenom = [i0, s.length]; else { const p = names(s).at(-1); if (p && !p.nom && p.i > i0 && p.j === s.length) { o.nom = [i0, s.slice(0, p.i).trimEnd().length]; o.prenom = [p.i, p.j]; } else if (W.length < 5 && W.every(w => /^\p{Lu}/u.test(w[2]) || /^(?:de|du|des|la|le|von|van|d[’'].+)$/i.test(w[2]))) { o.prenom = [i0, W.length > 2 && /^(?:de|du|des|la|le|von|van)$/i.test(W.at(-2)[2]) ? W.at(-3)[1] : W.at(-2)[1]]; o.nom = [s.slice(o.prenom[1]).search(/\S/) + o.prenom[1], s.length]; } else return null; }
        if (o.nom && o.nom[1] <= o.nom[0]) delete o.nom; if (o.prenom && o.prenom[1] <= o.prenom[0]) delete o.prenom; const f1 = t.trimEnd().replace(/[\s.;,]+$/, ''), a = t.length - R.length, fin = f1.length - (f1.endsWith(')') && !f1.slice(a).includes('(') ? 1 : 0); if (R && fin > a) o.reste = [a, fin]; return o;
    }
    /**
     * une ligne sur quelqu'un → {prenom, nom, dit (son nom, tel qu'écrit), faits: [{ty, nom (la colonne), c, i, j, lieu?: {c, i, j}, plus?: [[i, j]]}], aussi: [autres noms]} ; sauf : les colonnes déjà lues
     * ty : naissance, mort, mariage, metier, domicile, enfant, ou note (gardée entière, avec le titre de sa colonne)
     */
    function personne(b, g, h, sauf = []) {
        const t = k => (k >= 0 ? b.cells[k]?.text || '' : ''), kq = g.nom >= 0 ? g.nom : g.prenom, tq = t(kq); if (!tq.trim() || RIEN.test(fold(tq)) || RIEN.test(net(tq)) || !(g.vrai >= 0) && plusieurs(tq)) return null; const o = {faits: [], aussi: []}, z = (c, L) => ({c, i: L[0], j: L[1]}), note = (c, i, j, plus) => o.faits.push({ty: 'note', nom: /^\D{0,14}\d{1,3} (?:ans|mois|jours)\b/.test(t(c).slice(i, j)) ? 'Âge' : h[c] || '', c, i, j, ...(plus?.length ? {plus} : {})});
        if (g.nom >= 0 && g.prenom >= 0) { const c = tq.search(/[,;(]/), n = (c < 0 ? tq : tq.slice(0, c)).trimEnd().length, p = t(g.prenom), a = tq.slice(n).search(/[^\s,;(–—-]/); o.nom = z(g.nom, [0, n]); if (p.trim()) o.prenom = z(g.prenom, [0, p.trimEnd().length]); if (a >= 0) note(g.nom, n + a, tq.replace(/[\s).;,]+$/, '').length); }
        else { const e = ecrit(tq, !!g.lien || g.nom < 0); if (!e) o.qui = z(kq, [0, tq.trimEnd().length]); else { if (e.prenom) o.prenom = z(kq, e.prenom); if (e.nom) o.nom = z(kq, e.nom); if (e.reste) { const s = tq.slice(...e.reste); if (typeOf(s)?.[0] === 'metier' && !dates(s).length) o.faits.push({ty: 'metier', nom: '', c: kq, i: e.reste[0], j: e.reste[1]}); else if (!(g.vrai >= 0 && ecritures(tq, s))) note(kq, ...e.reste); } } }
        o.dit = [o.prenom, o.nom].filter(Boolean).map(z => t(z.c).slice(z.i, z.j)).join(' ') || t(o.qui?.c ?? kq).trim();
        b.cells.forEach((q, k) => {
            if (k === g.nom || k === g.prenom || sauf.includes(k) || /^\s*[A-Z]{1,2}\s?\d{1,3}(?:\s*(?:à|et|,|;|-|–)\s*[A-Z]{0,2}\s?\d{1,3})*\s*$/.test(q.text)) return; const s = q.text, fin = s.trimEnd().length; if (!fin || RIEN.test(fold(s)) || RIEN.test(net(s))) return; const S = g.S?.[k];
            if (k === g.vrai) { /* « Anne (Nannette) Durand » : le nom, sans ce qui est entre parenthèses */ const u = sansPar(s).split(/[;,]/)[0], e = ecrit(u.replace(/\s+/g, ' ').trim()), vu = new Set([fold(o.dit)]); if (e?.nom && e.prenom) { const v = u.replace(/\s+/g, ' ').trim(), n = [v.slice(...e.prenom), v.slice(...e.nom)].join(' '); if (!vu.has(fold(n))) { vu.add(fold(n)); o.aussi.push({nom: n, c: k, i: 0, j: u.trimEnd().length}); } } for (const n of names(s)) if (n.nom && !vu.has(fold(n.raw))) { vu.add(fold(n.raw)); o.aussi.push({nom: n.raw, c: k, i: n.i, j: n.j}); } if (!o.aussi.length) note(k, 0, fin); return; }
            const PM = S?.ty === 'parents' && nommee(s) ? /^(?:son )?pere$|^nom du pere$/.test(fold(h[k])) ? 'pere' : /^(?:sa )?mere$|^nom de la mere$/.test(fold(h[k])) ? 'mere' : '' : ''; if (PM) { o.faits.push({ty: PM, nom: h[k], c: k, i: 0, j: fin}); return; }
            if (S && S.ty !== 'age' && S.ty !== 'parents') {
                if (S.lieu) { const F = o.faits.find(f => f.ty === S.ty && !f.lieu); if (F) F.lieu = {c: k, i: 0, j: fin}; else o.faits.push({ty: S.ty, nom: h[k] || '', c: k, i: 0, j: 0, lieu: {c: k, i: 0, j: fin}}); return; }
                const F = o.faits.find(f => f.ty === S.ty && f.i === f.j && f.lieu); if (F) Object.assign(F, {nom: h[k] || '', c: k, i: 0, j: fin}); else o.faits.push({ty: S.ty, nom: h[k] || '', c: k, i: 0, j: fin}); return;
            }
            const M = S ? [] : morceaux(s), E = S ? null : enfant(s); if (E && !M.some(m => E.i < m.j && E.j > m.i)) M.push({ty: 'enfant', i: E.i, j: E.j}); M.sort((a, b) => a.i - b.i); for (const m of M) o.faits.push({ty: m.ty, nom: h[k] || '', c: k, i: m.i, j: m.j, ...(m.lieu ? {lieu: {c: k, i: m.lieu[0], j: m.lieu[1]}} : {})});
            const R = []; let a = 0; for (const m of [...M, {i: fin, j: fin}]) { let i = a, j = m.deb ?? m.i; while (i < j && /[\s;,.]/.test(s[i])) i++; while (j > i && /[\s;,]/.test(s[j - 1])) j--; if (/[\p{L}\d]/u.test(s.slice(i, j))) R.push([i, j]); a = m.fin ?? m.j; } if (R.length) note(k, ...R[0], R.slice(1));
        });
        return o;
    }

    /* ═════════ 3. les fiches écrites ligne par ligne ═════════ */
    const LAB = [['prenom', /^(?:prenoms?(?: usuels?)?)$/], ['nom', /^(?:noms?(?: de (?:famille|naissance|jeune fille))?|patronymes?)$/], ['tout', /^(?:noms? (?:et )?prenoms?|prenoms? (?:et )?noms?|nom complet|identite|personne)$/], ['enfants', /^(?:enfants?|descendance|ses enfants)$/],
        ...Object.entries(COL).map(([k, re]) => [k, re]), ['note', /^(?:sexe|surnoms?|dite?|religion|nationalite|taille|cheveux|yeux|teint|visage|front|nez|bouche|menton|signes? particuliers?|(?:numero |n )?matricule|classe|regiment|grade|campagnes?|blessures?|decorations?|citations?|instruction|niveau d instruction|signature|parrain|marraine|temoins?|notaire|testament|contrat(?: de mariage)?|fortune|langue|origines?|sources?|notes?|remarques?|observations?|divorce|veuvage|diplomes?|ecole|loisirs?|maladies?|cause du deces|service militaire|armee)$/]];
    /** « Né le » → naissance ; '' : ce mot n'est pas une case de fiche */
    const etiquette = t => { const z = fold(t); return z.length > 1 && z.length < 34 ? LAB.find(l => l[1].test(z))?.[0] || '' : ''; };
    const LIGNE = /^\s*(?:[•\-–▪*]\s*)?(\p{L}[^:;.!?«»]{0,40}?)\s*(?::|\.{3,}|…+)\s*(?=\S)/u;
    /** {lab: [i, j], val: [i, j], ty} d'une ligne « Métier : meunier », ou null */
    function ligne(t) { const m = LIGNE.exec(t); if (!m) return null; const ty = etiquette(m[1]); if (!ty) return null; const i = t.indexOf(m[1]), a = m.index + m[0].length, b = t.trimEnd().length; return b > a ? {lab: [i, i + m[1].length], val: [a, b], ty} : null; }
    /** chaque suite d'au moins trois lignes « étiquette : valeur » (ou un tableau à deux colonnes d'étiquettes) → [{L: [{b, c, lab, val, ty}], qui: {…}}] */
    function fiches(B) {
        const out = []; let f = null, trou = 0; const fin = () => { if (f && f.L.length > 2 && f.L.some(z => /^(?:nom|prenom|tout|naissance|mort|mariage)$/.test(z.ty)) && new Set(f.L.map(z => z.ty + z.txt)).size > 2) out.push(f); f = null; trou = 0; };
        for (const b of B) {
            let z = null; if (b.t === 'h') { fin(); continue; } if (b.t === 'som' || b.lst) { fin(); continue; }
            if (b.t === 'tr') { if (b.cells.length === 2 && b.cells[1].text.trim()) { const t = b.cells[0].text.replace(/\s*:\s*$/, ''), ty = etiquette(t); if (ty) z = {b: b.i, c: 1, lab: [0, t.length], labc: 0, val: [0, b.cells[1].text.length], ty, txt: fold(t)}; } } else { const l = ligne(b.text); if (l) z = {b: b.i, c: -1, ...l, txt: fold(b.text.slice(...l.lab))}; }
            if (!z) { if (f && ++trou > 1) fin(); continue; } if (f && (/^(?:nom|tout)$/.test(z.ty) && f.L.some(y => y.ty === z.ty) || f.L.at(-1).c !== z.c)) fin(); (f ||= {L: []}).L.push(z); trou = 0;
        }
        fin(); for (const g of out) { const v = k => { const z = g.L.find(y => y.ty === k); if (!z) return ''; const b = B[z.b]; return net((z.c >= 0 ? b.cells[z.c].text : b.text).slice(...z.val)); }; const t = v('tout'), n = v('nom'), p = v('prenom'); g.qui = t || [p, n].filter(Boolean).join(' '); g.prenom = p; g.nom = n; }
        return out;
    }

    /* ═════════ 4. une ligne de généalogie ═════════ */
    const NUMERO = /^\s*(?:[•▪*–—-]\s*)?(?:(?:(?:sosa\s*)?(?:n°\s*)?(?:\d+(?:[.-]\d+)+[.)]?\s+|(?:\d+|[IVXLC]{1,6}|[a-z])\s?[°.)\]:–—-]+\s*|\d+\s+)|\[\d+\]\s*)(?:[–—-]\s*)?)?(?:(?:M\.|MM\.|Mme|Mlle|Monsieur|Madame|Mademoiselle|Maître|Messire|Dame|Sieur)\s+)?/iu;
    /* les signes des généalogistes (° né, † mort, x marié) et les mots qui disent la même chose */
    const QD = '\\(?(?:\\d|(?:vers|ca|circa|v\\.|avant|après|env\\.|le|en|entre|dès)\\s|à\\s)', MARQ = new RegExp(`(?<![\\p{L}\\d°])(?:([°*])(?=\\s*(?:${QD}|\\p{Lu}))|([oO])(?=\\s+${QD})|([†‡])|(\\+)(?=\\s*${QD})|(×)|([xX])(?=\\s*(?:${QD}|avec\\s|\\p{Lu}))|(née?|naît|naquit|baptisée?|bapt\\.|ondoyée?|[nb]\\.(?=\\s*${QD}))(?!\\p{L})|(morte?|décédée?|décède|déc\\.|meurt|mourut|inhumée?|inh\\.|sép\\.|enterrée?|[ds]\\.(?=\\s*${QD}))(?!\\p{L})|((?:re)?mariée?|épouse|épousa|se\\s+(?:re)?marie|mar\\.|m\\.(?=\\s*${QD})|unie?(?=\\s+(?:à|avec)))(?!\\p{L}))`, 'gu');
    const SORTE = m => (m[1] || m[2] || m[7] ? 'naissance' : m[3] || m[4] || m[8] ? 'mort' : 'mariage'), GENRE = w => (/^(?:née|décédée|morte|baptisée|inhumée|enterrée|ondoyée|mariée|remariée|unie)$/i.test(w) ? 'F' : /^(?:né|décédé|mort|baptisé|inhumé|enterré|ondoyé|marié|remarié|uni)$/i.test(w) ? 'M' : '');
    const FINP = '(?<!(?<!\\p{L})(?:\\p{L}|St|Ste|janv|févr|fév|avr|juil|sept|oct|nov|déc|mar|bapt|inh|sép|env|dép|dépt|ca|v))\\.\\s+(?=[\\p{Lu}«°†‡×(+*•]|[xX]\\s)|\\n', FINS = new RegExp(FINP, 'gu'), COUPE = new RegExp(`;|${FINP}`, 'u'), NOMPROPRE = /^\p{Lu}[\p{L}’'-]+(?: (?:(?:de|du|des|la|le|von|van) |d[’'])*\p{Lu}[\p{L}’'-]+){1,4}$/u, PASQUELQU = /^(?:les?|la|une?|des|ce|cette|son|sa|ses|notre|leur|famille|branche|acte|registre|commune|paroisse|eglise|moulin|maison|chateau|domaine|ferme|hameau|village|rue|place|saint|sainte|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: |$)/;
    const VIEAN = /^[\s,]*\(?\s*(?:((?:ca |vers |v\. ?|avant |après )?1[0-9]\d\d|20[0-2]\d)|\?|\.{2,3}|…)?\s*[-–—/]\s*(?:((?:ca |vers |v\. ?|avant |après )?1[0-9]\d\d|20[0-2]\d)|\?|\.{2,3}|…)?\s*(?:\)|(?=[\s,;.]|$))/u, FILS = /(?<![\p{L}-]|(?:petits?|petites?|beaux?|belles?|arrière)\s)(fils|fille|enfant)\s+(?:(?:légitime|naturelle?|unique|aînée?|cadette?|posthume|jumeau|jumelle)\s+)*(?=de\s|du\s|d[’'])/iu;
    const EMPLOI = /^(?:(?:maître|ancien|ancienne|ouvrier|ouvrière|marchand|marchande|garçon|chef|aide|petit|petite)[ -])?(?!(?:célibataire|premi|derni|centenaire|volontaire|hériti|majeur|mineur|enfant|vivant|mourant|cadet|unique|sœur|soeur|entier|entière|légitime|posthume)(?:\p{L}|$))\p{Ll}[\p{Ll}-]*(?:eur|euse|teur|trice|ier|ière|iste|ron|ronne|and|ande|aire|ien|ienne|ger|gère|cher|chère|yer|yère|nier|man|tre|tier|gnon|ot|oir|esse|on|graphe|eux)s?(?: (?:de |du |des |en |à |au |aux |d[’']|sur )?[\p{Ll} ’'-]{2,24})?$|^(?:sage-femme|nourrice|concierge|garde|curé|vicaire|avocate?|médecin|marin|commis|clerc|employée?|apprentie?|valet|servante?|manœuvre|maréchal|étudiante?|gendarme|adjointe?|comptable|sacristain|bedeau)(?:[ -][\p{Ll} ’'-]{2,28})?$/u;
    /* « Rose Mazaud arrive à Montval vers 1843. Elle y épouse… » : une phrase, pas un nom */
    const PHRASE = /\d|\p{L}{3}[.!?]\s|(?<!\p{L})(?:il|elle|on|ils|elles|qui|que|y|à|au|aux|vers|en|dans|sur|sous|chez|avec|pour|par|est|était|fut|a|ont|se|puis|mais|donc|alors|aussi|où|quand|depuis)(?!\p{L})/iu;
    const LIEUAPRES = /^(?:aux?|à|en|près|paroisse|commune|hameau|canton|dépt|départ\p{L}*|province|pays|chez|rue|place|le|l[’']|la|vers|dans|et|lieu|sur|de|du|des|d[’']|son|sa|ses|leur|par)(?!\p{L})/iu;
    /**
     * « 2 – Pierre MAZAUD, meunier, né le 12 mars 1802 à Montval, † 3 mai 1871 Valombre, x 9 juin 1829 Anne LACOMBE » → {prenom, nom, dit, faits, sexe, fin (jusqu'où la phrase parle de cette personne)}, ou null
     * Il faut son nom au début, et au moins deux faits (un seul s'il est écrit avec un signe, ou « 1802-1871 ») ; les faits du conjoint restent dans le mariage. seul : un prénom suffit (une liste d'enfants) ; court : même sans aucune date (« Anne Durand, couturière »).
     */
    function vieDe(t, seul, court) {
        t = String(t || ''); const p0 = NUMERO.exec(t)?.[0].length || 0; if (!/^[«"“]?\p{Lu}/u.test(t.slice(p0))) return null; MARQ.lastIndex = p0; const m0 = MARQ.exec(t), v0 = /[,;(:]|(?<=\p{L}\.?)\s(?=1[0-9]\d\d\s*[-–—])|(?<=\p{L}{3})\.\s/u.exec(t.slice(p0)), finNom = Math.min(m0 ? m0.index : 1e9, v0 ? p0 + v0.index : 1e9, t.length), tete = t.slice(p0, finNom).trimEnd().replace(/(?:\s+(?:est|fut|a été|était))+$/iu, ''); if (tete.length > 60 || tete.length < 3 || PHRASE.test(tete)) return null;
        const N = names(tete), haut = /^\p{Lu}[\p{Lu}’'-]+(?:\s|$)/u.test(tete); if (!(N.some(n => n.nom && n.i < 2) || haut && N.length && N.length < 3 || m0 && finNom === m0.index - (t.slice(p0 + tete.length, m0.index).length ? 0 : 0) && NOMPROPRE.test(tete) && !PASQUELQU.test(fold(tete)) || v0 && m0 && /^[\s,(]*$/.test(t.slice(p0 + tete.length, m0.index)) && NOMPROPRE.test(tete) && !PASQUELQU.test(fold(tete)) || seul && N[0]?.i < 1 && !N[0].nom && N[0].j === tete.length)) return null; const e = ecrit(tete, seul); if (!e?.prenom && !e?.nom) return null;
        const pl = L => [p0 + L[0], p0 + L[1]], o = {faits: [], sexe: ''}; if (e.prenom) o.prenom = pl(e.prenom); if (e.nom) o.nom = pl(e.nom); o.dit = [o.prenom, o.nom].filter(Boolean).map(z => t.slice(...z)).join(' '); let a = p0 + tete.length, signe = 0;
        /* la phrase où la personne est nommée ; puis « Il épouse… », « † 3 mai 1871 » : on parle toujours d'elle */
        const P = [...t.matchAll(FINS)].filter(z => z.index >= a).map(z => [z.index, z.index + z[0].length]); let fin = t.length; for (const [i, j] of P) if (!/^(?:(?:il|elle)\s+(?:est\s+|se\s+|meurt|mourut|épous|décèd|naît|naquit)|[°†‡×(+*]|[xX]\s|(?:née?|mariée?|décédée?|morte?|baptisée?|inhumée?)\s)/iu.test(t.slice(j))) { fin = i; break; }
        const an = VIEAN.exec(t.slice(a, Math.min(fin, a + 48))); if (an && (an[1] || an[2])) { const z = (w, ty) => { if (!w) return; const i = a + an[0].indexOf(w, ty === 'mort' && an[1] ? an[0].indexOf(an[1]) + an[1].length : 0); o.faits.push({ty, i, j: i + w.length}); }; z(an[1], 'naissance'); z(an[2], 'mort'); a += an[0].length; signe = 1; }
        const K = []; let m; MARQ.lastIndex = a; while ((m = MARQ.exec(t)) && m.index < fin) { const av = t.slice(Math.max(0, m.index - 14), m.index); const deux = m[7] && /^\s+(?:et|ou)\s+(?:est\s+)?(?:morte?|décédée?)(?!\p{L})/iu.exec(t.slice(m.index + m[0].length)); if (deux) MARQ.lastIndex += deux[0].length; if ((m[7] || m[8] || m[9]) && /(?:(?<!\p{L})(?:son|sa|ses|leurs?|la|le|les|un|une|de|du|cette|cet|ce|mon|ton|enfants?|fils|filles?)|[ld][’'])\s*$/iu.test(av)) continue; K.push({i: m.index, w: m[0], ty: SORTE(m), signe: !(m[7] || m[8] || m[9]), sexe: GENRE(m[0]), ...(deux ? {deux: 1} : {})}); }
        const rogne = (i, j) => { for (;;) { while (j > i && /[\s,;.(–—-]/.test(t[j - 1])) j--; const u = /\s(?:et|puis|il|elle|qui|est|a été)$/i.exec(t.slice(i, j)); if (!u) return j; j -= u[0].length; } }, libre = [], sep = (i, j) => { let d = i; for (const z of t.slice(i, j).matchAll(/[,;()]|(?<=\p{L}{3})\.\s|\n/gu)) { libre.push([d, i + z.index]); d = i + z.index + z[0].length; } libre.push([d, j]); };
        /* fils de…, fille de… : le père, puis la mère */
        const parents = (i, j) => { const f = FILS.exec(t.slice(i, j)); if (!f) { sep(i, j); return; } sep(i, i + f.index); o.sexe ||= /fils/i.test(f[1]) ? 'M' : /fille/i.test(f[1]) ? 'F' : ''; const d = i + f.index + f[0].length, L = names(t.slice(d, j)), p = L[0] && /^(?:de\s+|du\s+|d[’'])(?:feue?s?\s+|défunte?s?\s+|\p{L}{1,9}\.?\s+)?$/iu.test(t.slice(d, d + L[0].i)) ? L[0] : null, q = p && L.slice(1).find(n => /(?<!\p{L})et\s+(?:de\s+|d[’'])?(?:feue?\s+|défunte?\s+)?$/iu.test(t.slice(d, d + n.i))); if (!p) { sep(i + f.index, j); return; } o.faits.push({ty: 'pere', i: d + p.i, j: d + p.j}); if (q) { const x = o.faits.at(-1), u = t.slice(d, d + q.i).replace(/[\s,]*(?<!\p{L})et\s+(?:de\s+|d[’'])?(?:feue?\s+|défunte?\s+)?$/iu, ''); x.j = Math.max(x.j, d + u.length); o.faits.push({ty: 'mere', i: d + q.i, j: d + q.j}); } sep(d + (q || p).j, j); };
        parents(a, K[0]?.i ?? fin); let ici = null, chaine = 0;
        K.forEach((k, n) => {
            const j0 = K[n + 1]?.i ?? fin; o.sexe ||= k.ty !== 'mariage' || !ici ? k.sexe : ''; const deja = o.faits.some(z => z.ty === k.ty && k.ty !== 'mariage') || ici === null && 0;
            if (ici?.nom && k.ty !== 'mariage') { const mien = !deja && (k.sexe && o.sexe ? k.sexe === o.sexe : k.ty === 'mort' && !chaine); if (mien) ici = null; else { chaine = 1; let j = j0; const u = COUPE.exec(t.slice(k.i, j0)); if (u) { j = k.i + u.index; sep(j, j0); } ici.j = rogne(k.i, j); return; } }
            if (deja) { sep(k.i, j0); return; }
            const s = t.slice(k.i, j0), pv = COUPE.exec(s); let j = k.i + (pv ? pv.index : s.length), par = 0; for (let i = k.i; i < j; i++) { if (t[i] === '(') par++; else if (t[i] === ')' && --par < 0) { j = i; break; } } if (k.ty !== 'mariage') { for (const z of t.slice(k.i, j).matchAll(/[,(]\s*(?=\p{Ll})/gu)) if (!LIEUAPRES.test(t.slice(k.i + z.index + z[0].length)) && dates(t.slice(k.i, k.i + z.index)).length) { j = k.i + z.index; break; } } const f = FILS.exec(t.slice(k.i, j)); if (f && k.ty !== 'mariage') j = k.i + f.index;
            const bout = j; j = rogne(k.i, j); const v = t.slice(k.i, j), D = dates(v), nm = k.ty === 'mariage' && names(v.slice(k.w.length)).some(n => n.nom || seul); if (!D.length && !nm && !(k.ty === 'mort' && k.signe && v.trim().length === 1)) { sep(k.i, j0); return; }
            const F = {ty: k.ty, i: k.i, j}; o.faits.push(F); if (k.deux) o.faits.push({ty: 'mort', i: k.i, j}); if (k.signe) signe = 1; if (k.ty === 'mariage') { ici = F; F.nom = nm; chaine = 0; } if (bout < j0) parents(bout, j0);
        });
        const n = o.faits.filter(z => /^(?:naissance|mort|mariage)$/.test(z.ty)).length; if (!court && (n + (o.faits.some(z => z.ty === 'pere') ? 1 : 0) < (signe || seul ? 1 : 2) || !n)) return null;
        /* ce qui reste : le métier juste après le nom, et le reste en note */
        const R = []; for (let [i, j] of libre) { while (i < j && /[\s,;:.)–—-]/.test(t[i])) i++; while (j > i && /[\s,;:.(–—-]/.test(t[j - 1])) j--; const w = /^(?:(?:et|puis|qui|il|elle|dont|est|était|fut|a été)(?:\s+|$))+/i.exec(t.slice(i, j)); if (w) i += w[0].length; const s = t.slice(i, j); if (!/\p{L}{2}|\d{2}/u.test(s)) continue; const ans = court && /^(1[0-9]\d\d|20[0-2]\d)\s*[-–—]\s*(1[0-9]\d\d|20[0-2]\d)$/.exec(s); if (ans && !o.faits.some(z => /^(?:naissance|mort)$/.test(z.ty))) { o.faits.push({ty: 'naissance', i, j: i + 4}, {ty: 'mort', i: j - 4, j}); continue; } if (EMPLOI.test(s) || typeOf(s)?.[0] === 'metier' && s.length < 40 && !dates(s).length) { const M = o.faits.find(z => z.ty === 'metier'); if (M) (M.plus ||= []).push([i, j]); else o.faits.push({ty: 'metier', i, j}); } else R.push([i, j]); }
        if (R.length) o.faits.push({ty: 'note', i: R[0][0], j: R[0][1], ...(R.length > 1 ? {plus: R.slice(1)} : {})}); for (const z of o.faits) delete z.nom; o.fin = fin; return o;
    }

    /** « Mère : Anne Durand, couturière », « Parents : Jean Mazaud, meunier, et Anne Durand » : les proches qu'une ligne nomme, chacun avec ce qu'elle en dit → ce que rend vieDe(), et de (où son nom commence) ; max : combien de personnes au plus ; [] : la ligne ne commence pas par un nom */
    const SUITE = /(?:[,;&•]|(?<!\p{L})(?:et|puis))\s*(?:de\s+|d[’'])?(?:feue?\s+)?$/u;
    function proches(t, max) {
        const N = names(t).filter(n => n.nom), out = []; if (!N.length || !/^[\s«"“]*(?:feue?\s+)?$/iu.test(t.slice(0, N[0].i))) return out; const G = N.filter((n, k) => !k || SUITE.test(t.slice(N[k - 1].j, n.i))).slice(0, max);
        G.forEach((n, k) => { let s = t.slice(n.i, G[k + 1]?.i ?? t.length); if (G[k + 1]) for (let m; (m = SUITE.exec(s)) && m[0].trim();) s = s.slice(0, m.index).trimEnd(); const v = vieDe(s, false, true), p = n.prenom.length, r = v && /[\p{L}\d][^]*[\p{L}\d»)]/u.exec(s.slice(v.fin)); if (r) { const z = [v.fin + r.index, v.fin + r.index + r[0].length], N1 = v.faits.find(f => f.ty === 'note'); if (N1) (N1.plus ||= []).push(z); else v.faits.push({ty: 'note', i: z[0], j: z[1]}); } /* la phrase d'après */ out.push(v?.prenom && v.nom ? {...v, de: n.i} : {prenom: [0, p], nom: [n.raw.length - n.nom.length, n.raw.length], dit: n.raw, faits: [], sexe: '', de: n.i}); }); return out;
    }

    /* ═════════ 5. les noms que le document met sur la même ligne ═════════ */
    const COUPLE = /(?:^| )(?:epoux|epouse|mari|femme|marie|mariee|conjointe?|pere|mere|parents?|enfants?|fils|fille|parrain|marraine|temoins?|avec|frere|soeur)(?: |$)/;
    /** ce qui sépare deux façons d'écrire un mot : 0 pareil, 1 rien de commun */
    function ecart(a, b) {
        if (a === b) return 0; const n = a.length, m = b.length; if (!n || !m) return 1; let P = Array.from({length: m + 1}, (_, k) => k);
        for (let i = 1; i <= n; i++) { const Q = [i]; for (let k = 1; k <= m; k++) Q[k] = Math.min(P[k] + 1, Q[k - 1] + 1, P[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); P = Q; } return P[m] / Math.max(n, m);
    }
    /** les noms d'une case, et les autres façons de les écrire : « Rose Granval, Grandvale », « Rose (Rosalie) Granval (elle signe Rosa Granvale) » → [{nom, i, j}] */
    function ecrits(t) {
        const T = []; let u = '', p = 0; for (const m of t.matchAll(/(?<=\p{Lu}[\p{L}’'-]+ )\([^()]{2,24}\) (?=\p{Lu})/gu)) { u += t.slice(p, m.index); T.push([u.length, m[0].length]); p = m.index + m[0].length; } u += t.slice(p);
        const ici = k => T.reduce((r, [o, n]) => (k >= o ? r + n : r), k), N = names(u).filter(z => z.nom), out = N.map(z => ({nom: z.raw, i: ici(z.i), j: ici(z.j - 1) + 1, k: z.i}));
        const F = N.map(z => fold(z.nom));
        for (const z of N) {
            const fin = N.find(y => y.i > z.i)?.i ?? u.length; let av = null;
            for (const m of u.slice(z.j, fin).matchAll(/\p{Lu}[\p{L}’'-]{2,}/gu)) {
                const i = z.j + m.index, w = fold(m[0]), pres = F.some(y => ecart(y, w) <= .4), suit = av && av.j + 1 === i && u[av.j] === ' '; if (pres && w !== fold(z.nom)) { F.push(w); const a = suit ? av.i : i; out.push({nom: suit ? u.slice(a, i + m[0].length) : z.prenom + ' ' + m[0], i: ici(a), j: ici(i + m[0].length - 1) + 1, k: a}); } av = {i, j: i + m[0].length};
            }
        }
        return out.sort((a, b) => a.k - b.k).filter((z, n, L) => L.findIndex(y => fold(y.nom) === fold(z.nom)) === n);
    }
    /** ce reste ne contient-il que d'autres façons d'écrire le nom de la case ? (« Granvale (deux fois), Grandvalle ») */
    const ecritures = (t, reste) => { const L = ecrits(t).map(z => fold(z.nom)), P = reste.replace(/\([^()]*\)/g, '').split(/[,;/]|(?<!\p{L})(?:et|ou|puis)(?!\p{L})/u).map(fold).filter(Boolean); return P.length > 0 && P.every(w => L.some(n => n === w || n.endsWith(' ' + w))); };
    /** « Rose Granval (Rosa Granwal, Grandvale) », « Paul Delvaux (dit Paul Delveau) » : un autre nom écrit juste après, entre parenthèses, et qui ressemble au premier ; « Paul Delvaux (frère de Jean Delvaux) » n'en est pas un */
    const AUSSI = /^(?:(?:dite?|alias|ou|aussi|parfois|écrite?|signe|signée?|devenue?|appelée?|nommée?|en fait|=|«)\s*)+/iu;
    function parentheses(t) {
        const out = []; for (const m of t.matchAll(/(?<=\p{L}) \(((?:«\s*)?(?:\p{Lu}|dit|alias|ou|aussi|parfois|écrit|sign|deven|appel|nomm|en fait|=)[^()]{2,90})\)/gu)) {
            const d = Math.max(0, m.index - 60), n = names(t.slice(d, m.index)).filter(z => z.nom).at(-1); if (!n || d + n.j !== m.index) continue; const o = m.index + 2, L = [{nom: n.raw, i: d + n.i, j: d + n.j}], F = [fold(n.nom)];
            for (const g of m[1].matchAll(/[^,;/]+/g)) {
                const v = g[0].replace(/^\s+/, ''), k = o + g.index + g[0].length - v.length, u = AUSSI.exec(v)?.[0].length || 0, w = v.slice(u), z = names(w)[0], p = f => F.some(y => ecart(y, f) <= .5 || y.length > 4 && f.slice(0, 4) === y.slice(0, 4));
                if (z?.nom && z.i === 0) { if (!M.prenoms(z.prenom, n.prenom) || !p(fold(z.nom))) break; F.push(fold(z.nom)); L.push({nom: z.raw, i: k + u, j: k + u + z.j}); } else { const s = /^\p{Lu}[\p{L}’'-]{2,}(?=[\s»]*$)/u.exec(w)?.[0]; if (!s || !p(fold(s))) break; F.push(fold(s)); L.push({nom: n.prenom + ' ' + s, i: k + u, j: k + u + s.length}); }
            }
            if (L.length > 1 && new Set(L.map(z => fold(z.nom))).size > 1) out.push(L);
        }
        return out;
    }
    /** « Nom dans les actes · Son vrai nom » : [{noms: [{nom, b, c, i, j}], b, page}] ; c'est ce que dit le document, jamais une fusion toute seule */
    function memes(B) {
        const out = []; let t = null; const T = []; for (const b of B) { if (b.t !== 'tr' || b.lst) { t = null; continue; } const k = b.head.join('|') + '#' + b.cells.length; if (!t || t.k !== k) T.push(t = {k, R: []}); t.R.push(b); }
        for (const {R} of T) {
            const H = R[0].head.map(fold), n = R[0].cells.length; if (n < 2 || n > 8 || H.some(z => QUIC.test(z) || /proche|ressembl|voisin|compar/.test(z)) || R[0].sect.some(i => HOMO.test(fold(B[i].text)))) continue;
            const N = H.map((z, k) => R.map(b => ecrits(b.cells[k]?.text || '').filter(m => m.i < 90))), G = H.map((z, k) => k).filter(k => !COUPLE.test(H[k]) && N[k].filter(l => l.length).length >= Math.max(2, R.length * .6)), dit = H.some(z => AUTRENOM.test(z)); if (G.length < 2 || G.length !== 2 && !dit) continue;
            R.forEach((b, r) => { const L = G.flatMap(k => N[k][r].map(m => ({nom: m.nom, b: b.i, c: k, i: m.i, j: m.j}))); if (new Set(L.map(z => fold(z.nom))).size > 1) out.push({noms: L, b: b.i, page: b.page}); });
        }
        for (const b of B) if (b.t !== 'som' && !b.lst && b.text.includes(' (')) (b.t === 'tr' ? b.cells.map((x, k) => [k, x.text]) : [[-1, b.text]]).forEach(([c, t]) => { if (t.includes(' (')) for (const L of parentheses(t)) out.push({noms: L.map(z => ({...z, b: b.i, c})), b: b.i, page: b.page}); });
        return out;
    }

    /** un homme ou une femme : seulement quand le document l'écrit (« morte le… », « marié avec… », « couturière ») ; sinon '' */
    const AUFEM = /^(?:(?:ancienne|petite|maîtresse)\s+)?\p{L}*(?:ière|euse|trice|[^m]ande|ante|onne|ouse)$/iu;
    const sexe = L => { for (const f of L) { const t = String(f.v || '').trim(), g = /^(?:naissance|mort|mariage)$/.test(f.ty) ? GENRE(/^\p{L}+/u.exec(t)?.[0] || '') : f.ty === 'metier' && AUFEM.test(t.split(/[\s,;(]/)[0]) ? 'F' : ''; if (g) return g; } return ''; };
    return {ecart, ecrits, sexe, emploi: t => EMPLOI.test(String(t || '').trim()), genre, sorte, lienDe, personne, morceaux, noces, enfant, etiquette, ligne, fiches, memes, nommee, vieDe, proches};
});
