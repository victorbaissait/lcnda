/* 📄 Un document : ce que veulent dire ses phrases et ses tableaux (moteur, sans écran ; il complète app-document-lu-core.js, qui le demande au moment du tri).
 *
 *   valeur(t)            « Sabotier, d'après son voisin » → la valeur d'un côté, le commentaire de l'autre ;
 *   listeDe(t)           « sabotier, passeur, puis garde champêtre » → chaque métier, à cocher un par un ;
 *   reponse(t)           ce que répond un carnet de recherche : rien · trouvé · autre chose (à relire) ;
 *   qui(...)             qui un titre, une ligne ou une phrase nomme : la personne du document, quelqu'un d'autre, personne ;
 *   homonymes(...)       ceux qu'il ne faut pas confondre avec elle, et où le document le dit ;
 *   actes(...)           un numéro (« P12 ») = un acte : tout ce que le document en dit, page après page.
 *
 * Rien n'est inventé : chaque morceau rendu est une place exacte du texte ; ce qui vient d'une phrase voisine est marqué « loin » et se vérifie. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make; else root.LCNDA_DOC_SENS = make; })(typeof window === 'undefined' ? globalThis : window, function (M) {
    'use strict';
    const {fold, names, dates, refs, typeOf, memeNom, cleNom} = M;
    const net = s => String(s ?? '').replace(/\s+/g, ' ').trim();

    /* ═════════ 1. une valeur, son commentaire ═════════ */
    const ABR = /(?:^|[\s(«[])(?:M|MM|Mme|Mlle|St|Ste|janv|févr|fév|avr|juil|sept|oct|nov|déc|im|p|pp|vol|t|n°|env|dr|g|cf|art|fol|f°|reg|arch|dép|min|chap|\p{Lu})\.$/iu;
    /** la fin de la première phrase (la place de son point), ou -1 ; un point après une abréviation ou une initiale n'en est pas une */
    function finPhrase(t, de = 0) { const re = /[.!?…](?:\s?»)?\s+(?=[\p{Lu}«“"([])/gu; re.lastIndex = de; let m; while ((m = re.exec(t))) if (!ABR.test(t.slice(0, m.index + 1))) return m.index; return -1; }
    const DEDANS = (t, i) => { const a = t.slice(0, i); return (a.match(/[([«]/g) || []).length > (a.match(/[)\]»]/g) || []).length; };
    /** après une virgule, ces mots continuent la valeur : un lieu, une date, une suite */
    const SUITE = /^(?:et|ou|puis|dite?|alias|née?|de|du|des|d[’']|la|le|les|l[’']|rue|place|chemin|route|quai|faubourg|hameau|lieu-dit|impasse|près|paroisse|commune|canton|cercle|district|départements?|province|comté|seigneurie|quartier|maison|n°|aux?|à|en|dans|chez|sur|sous|vers|après|avant|entre|veuve|veuf)(?!\p{L})/iu;
    const NOMBRE = /^\s*\d/;
    /** « a, b, c » : une suite de morceaux courts, sans verbe, est une liste : elle ne se coupe pas */
    const LISTE = t => { const P = t.split(/\s*,\s*/); return P.length > 2 && P.every(z => z && z.split(/\s+/).length < 5 && z.length < 34); };
    /** {v: [i, j], com: [i, j] | null} : deux morceaux exacts du texte. ev : c'est un événement (sa date et son lieu restent ensemble) */
    function valeur(t, ev = false) {
        t = String(t ?? ''); const n = t.replace(/\s+$/, '').length, d0 = t.length - t.trimStart().length, tout = {v: [d0, n], com: null}; if (n < 3) return tout;
        const C = [], p = finPhrase(t); if (p > 0) C.push([p, p + 1]);
        for (const m of t.matchAll(/\s*;\s+|\s+[—–]\s+/g)) if (!DEDANS(t, m.index)) { C.push([m.index, m.index + m[0].length]); break; }
        const par = /\s+\((?=[^)]*\)\s*[.;,]?\s*$)/.exec(t); if (par && !ev && par.index > 1) C.push([par.index, par.index + par[0].length - 1]);
        if (!ev) { const bout = Math.min(n, ...C.map(c => c[0])), dit = t.slice(0, bout); if (!LISTE(dit)) for (const m of dit.matchAll(/,\s+/g)) {
            if (DEDANS(t, m.index)) continue; const a = t.slice(d0, m.index), b = dit.slice(m.index + m[0].length); if (a.split(/\s+/).length > 6 || a.length > 48) break;
            if (/^\p{Ll}/u.test(b) && !SUITE.test(b) && !NOMBRE.test(b) && b.trim().split(/\s+/).length > 2) C.push([m.index, m.index + m[0].length]); break; } }
        C.sort((a, b) => a[0] - b[0]); const c = C[0]; if (!c || c[0] <= d0) return tout; let k = c[1]; while (k < n && /\s/.test(t[k])) k++; return k >= n ? {v: [d0, c[0]], com: null} : {v: [d0, c[0]], com: [k, n]};
    }
    const METIER = /^(?:s[eo]n? |ses )?(?:metiers?|professions?|occupations?|travail|emplois?|activites?|gagne pain)(?: |$)/;
    /** plusieurs métiers écrits à la suite → [{i, j, date?}], un par morceau ; null : un seul, ou une vraie phrase */
    function listeDe(t, i = 0, j = String(t ?? '').length) {
        t = String(t ?? ''); while (i < j && /\s/.test(t[i])) i++; const out = [], u = t.slice(i), re = /(?<!\s)\s*(?:,\s*(?:puis\s+|et\s+|enfin\s+|ensuite\s+)?|;\s*(?:puis\s+|ensuite\s+)?|(?<=\s)puis\s+|(?<=\s)et\s+(?=\p{Ll})|(?<=\s)ou\s+|→\s*|(?<=\s)\/\s+)/gu; let a = i, m; const pose = (x, y) => { while (x < y && /[\s«"]/.test(t[x])) x++; while (y > x && /[\s.»"]/.test(t[y - 1])) y--; if (y > x) out.push({i: x, j: y}); };
        while ((m = re.exec(u)) && i + m.index < j) { const k = i + m.index; if (DEDANS(t, k)) continue; pose(a, k); a = k + m[0].length; } pose(a, j);
        if (out.length < 2 || out.some(z => { const s = t.slice(z.i, z.j); return s.length > 60 || s.split(/\s+/).length > 7 || !/^\p{L}/u.test(s) || /(?<!\p{L})(?:est|sont|était|dit|il|elle|que|qui)(?!\p{L})/u.test(s); })) return null;
        for (const z of out) { const D = dates(t.slice(z.i, z.j))[0]; if (D) { z.date = [z.i + D.i, z.i + D.j]; const av = t.slice(z.i, z.i + D.i).trimEnd().replace(/(?<!\p{L})(?:en|le|vers|dès|depuis|jusqu.en|de)$/iu, '').replace(/(?<![\s,(])[\s,(]+$/u, ''); if (av.length > 2) z.j = z.i + av.length; } } return out;
    }

    /* ═════════ 2. les réponses d'un carnet de recherche ═════════ */
    const NON = /^(?:(?:non|rien|neant|aucune?s?|absente?s?|personne|introuvables?|manque|manquante?|zero|0)(?: |$)|pas (?:de |d |un |trouve|retrouve|vu|lu|cite|dans|present)|non (?:trouve|retrouve|vu|cite|present)|je n ai rien|sans resultat|n y est pas|ne s y trouve pas|il n y est)/, OUI = /^(?:oui|trouvee?s?|retrouvee?s?|tres probablement|c est (?:lui|elle|bien)|c est sur|surement|certain|present|vu (?:p|page|image|photo|vue)|la voici|le voici)(?: |$)/;
    /** « rien, sauf une voisine » · « trouvé : Rose » · « Une piste » → {k: 'rien' | 'oui' | 'autre' | '', reste : ce que la réponse ajoute} */
    function reponse(t) {
        const s = net(t), z = fold(s); if (!z) return {k: /^[—–\-0]+$/.test(s) && s ? 'rien' : '', reste: ''};
        const coupe = /[,;:.(]/.exec(s), reste = coupe ? net(s.slice(coupe.index + 1).replace(/\)$/, '')) : ''; if (OUI.test(z)) return {k: 'oui', reste}; if (!NON.test(z)) return {k: 'autre', reste: ''};
        return {k: 'rien', reste};
    }
    const LU = /^(?:ce que j ai (?:lu|cherche|vu|consulte)|ce qui a ete (?:lu|cherche|vu)|(?:deja )?(?:lu|cherche|consulte|depouille|vu)(?: |$)|registres? (?:lus?|consultes?)|recherche faite|periode (?:lue|cherchee))/, RES = /^(?:resultats?|reponses?|conclusions?|trouve|bilan|verdict|ce que (?:ca|cela) (?:donne|a donne)|issue)(?: |$)/, LIEUX = /^(?:ou|lieux?|registres?|communes?|fonds|listes?|depots?|sources?|archives|site|paroisses?|villes?|cotes?)(?: |$)/;

    /* ═════════ 3. de qui ça parle ═════════ */
    const ILS = /(?:^|[\s,;:(«])(?:ils?|elles?|lui|leurs?)(?!\p{L})|(?<!\p{L})(?:sa|son|ses)\s+\p{L}/iu, LIENS = /(?<!\p{L})(?:mère|père|fils|filles?|frères?|s(?:œ|oe)urs?|enfants?|femme|épouse|mari|époux|oncle|tante|neveux?|nièces?|cousine?s?|parents|gendre|bru|veuve|veuf|beau-\p{L}+|belle-\p{L}+)(?!\p{L})/iu;
    /** les mots d'un nom de famille, sans particule */
    const NOBLE = new Set('de du des la le les d l von van der den di da del'.split(' ')), mots = s => fold(s).split(' ').filter(w => w && !NOBLE.has(w));
    /** la personne du document : ses prénoms, son nom, et les façons de l'écrire qu'on connaît */
    function lui(qui, formes = []) {
        const n = names(qui)[0], tous = mots(qui), pre = n ? mots(n.prenom) : tous.slice(0, 1), nom = n && n.nom ? mots(n.nom) : tous.filter(w => !pre.includes(w)); const N = new Set(nom); for (const f of formes) for (const w of mots(f)) if (w.length > 2 && !pre.includes(w)) N.add(w);
        return {qui: net(qui), pre, nom, noms: N};
    }
    /** son nom n'est là que pour dire qui est l'autre : « la filleule de Paul », « du même hameau que Paul », « un cousin nommé Paul » */
    const TENU = new RegExp(`(?:${LIENS.source.replace(/^\(\?<!\\p\{L\}\)|\(\?!\\p\{L\}\)$/g, '')}|(?<!\\p{L})(?:camarades?|amie?s?|voisine?s?|coll[èe]gues?|compagnons?|parrain|marraine|filleule?s?|homonymes?|patronne?|employeurs?|ma[îi]tres?))\\s+(?:de\\s+|d[’'])$|(?<!\\p{L})(?:que\\s+|qu[’']|comme\\s+|(?:nommée?s?|appelée?s?|prénommée?s?|baptisée?s?|autres?)\\s+)$`, 'iu');
    /** les endroits où ce texte le nomme : [{i, seul: son prénom seul}] */
    const ouNomme = (t, L) => names(t).filter(n => n.nom ? memeNom(n.raw, L.qui) || L.pre.includes(fold(n.prenom).split(' ')[0]) && mots(n.nom).some(w => L.noms.has(w)) : L.pre.includes(fold(n.prenom)) && !/^\s*(?:(?:de|du|des|la|le|von|van|der)\s+|d[’'])*\p{Lu}/u.test(t.slice(n.j))).map(n => ({i: n.i, seul: !n.nom}));
    const tenu = (t, L) => { if (!L || !L.qui) return false; const N = ouNomme(t, L); return N.length > 0 && N.every(n => TENU.test(t.slice(0, n.i))); };
    /** il est nommé, mais comme témoin, parrain, oncle… : l'acte est celui d'un autre */
    const ROLE = /(?<!\p{L})(?:témoins?|parrain|marraine|déclarants?|comparants?|(?:grand-)?oncle|(?:grand-)?tante|cousine?|neveu|nièce|beau-\p{L}+|belle-\p{L}+)\s+$/iu, ROLE0 = /^\W*(?:\p{Lu}{1,2}\d{1,3}\W+)?(?:témoins?|parrain|marraine|déclarants?)(?!\p{L})/iu;
    const role = (t, L) => { if (!L || !L.qui) return false; const N = ouNomme(t, L); return N.length > 0 && (ROLE0.test(t) || N.every(n => ROLE.test(t.slice(0, n.i)))); };
    /** ce texte nomme-t-il la personne du document ? Son nom, une façon connue de l'écrire, ou son prénom seul (pas le prénom d'un autre) ; entier : son prénom seul ne suffit pas */
    function nomme(t, L, entier) {
        if (!L || !L.qui) return false; const O = ouNomme(t, L), N = names(t); if (O.some(n => (!entier || !n.seul) && !TENU.test(t.slice(0, n.i)))) return true; if (O.some(n => !n.seul)) return false;
        const w = fold(t).split(' '); if (L.nom.length && (' ' + w.join(' ') + ' ').includes(' ' + L.nom.join(' ') + ' ')) { const k = w.indexOf(L.nom[0]), av = w[k - 1] || ''; return !N.some(n => n.nom && mots(n.nom).includes(L.nom[0]) && !L.pre.includes(fold(n.prenom).split(' ')[0])) || L.pre.includes(av); }
        return false;
    }
    /** les personnes qu'un titre nomme (prénom et nom, ou prénom seul), sans doublon */
    const dansTitre = t => { const V = new Map(); for (const n of names(t)) { const k = n.nom ? cleNom(n) : fold(n.prenom); if (!V.has(k)) V.set(k, n); } return [...V.values()]; };

    /* ═════════ 4. les homonymes ═════════ */
    const HOMO = /(?:^| )(?:homonymes?|a ne pas confondre|ne pas confondre|ne pas les confondre|(?:les|ces) deux \p{L}+|memes? noms?|du meme nom)(?: |$)/u, ECART = /(?<!\p{L})(?:homonyme|(?:n[’']est|n[’']était) pas (?:lui|elle|le (?:nôtre|même))|un autre homme|une autre (?:femme|personne)|autre homme|à ne pas confondre|ne pas (?:le |la |les )?confondre|rien à voir avec)(?!\p{L})/iu, NIE = /n[’'](?:est|était) (?:donc |sans doute |peut-être )?pas (?:notre )?(?=\p{Lu})/u;
    const QUIC = /^(?:qui c est|c est qui|de qui (?:il s agit|ca parle)|lequel|laquelle|qui est ce|identification|c est)(?: |$)/;
    /** ceux que le document dit de ne pas confondre avec la personne : [{nom, cle, ou: [{b, c, i, j}], sec : le titre de la partie}] */
    function homonymes(model, L) {
        const Bk = model.blocks, P = new Map(); if (!L || !L.qui) return [];
        const meme = n => L.pre.includes(fold(n.prenom).split(' ')[0]), pose = (nom, b, c, i, j) => { const n = names(nom)[0], k = n?.nom ? cleNom(n) : fold(nom); if (!k || memeNom(nom, L.qui) || n?.nom && meme(n) && mots(n.nom).some(w => L.noms.has(w))) return; const x = P.get(k) || {nom: net(nom), cle: k, ou: [], sec: Bk[b.sect.at(-1)]?.text || ''}; if (!P.has(k)) P.set(k, x); if (x.ou.length < 12) x.ou.push({b: b.i, c, i, j}); };
        const tete = new Set(); let TT = null; const titres = () => TT ||= Bk.filter(z => z.t === 'h').flatMap(z => names(z.text)).filter(n => n.nom && meme(n)); // ceux de même prénom que les titres nomment
        for (const b of Bk) {
            const H = b.sect.map(i => Bk[i]).filter(h => HOMO.test(fold(h.text)));
            if (b.t === 'h') { const N = dansTitre(b.text).filter(n => n.nom); if ((H.length || HOMO.test(fold(b.text))) && N.length > 1 && N.some(n => memeNom(n.raw, L.qui) || meme(n) && mots(n.nom).some(w => L.noms.has(w)))) for (const n of N) if (meme(n)) pose(n.raw, b, -1, n.i, n.j); continue; }
            if (b.t === 'tr') {
                const h = b.head.map(fold), k = h.findIndex(z => QUIC.test(z)), kn = h.findIndex(z => /^(?:noms?|personnes?|hommes?|femmes?|qui)(?: |$)/.test(z)), cle = b.head.join('|');
                if (!tete.has(cle)) { tete.add(cle); const N = b.head.map(z => names(z)[0]).filter(n => n?.nom); if (N.length > 1 && N.some(n => memeNom(n.raw, L.qui))) for (const n of N) if (meme(n)) pose(n.raw, b, 0, 0, 0); }
                if (k >= 0) { const v = b.cells[k].text, w = mots(v); if (v && w.length && !w.some(z => L.noms.has(z) || L.pre.includes(z)) && !/^(?:les|tous) (?:deux|trois)|^(?:inconnu|\?|on ne sait)|^lui(?: |$)|^elle(?: |$)/.test(fold(v)) && /^\p{Lu}[\p{L}’'-]+$/u.test(v.trim()) && kn < 0) { const plein = titres().find(n => mots(n.nom).join(' ') === w.join(' '))?.raw; if (plein || H.length) pose(plein || v, b, k, 0, v.length); } }
                if (H.length && kn >= 0) { const N = names(b.cells[kn].text).filter(n => n.nom); if (N.length) pose(N[0].raw, b, kn, N[0].i, N[0].j); }
                continue;
            }
            if (NIE.test(b.text)) for (const s of phrases(b.text)) { const z = NIE.exec(s.t); if (!z) continue; const e = z.index + z[0].length, N = names(s.t).filter(n => n.nom), ap = N.find(n => n.i >= e && n.i <= e + 3), av = N.filter(n => n.j <= z.index).pop(); if (!ap || !av) continue; const q = memeNom(ap.raw, L.qui) ? av : memeNom(av.raw, L.qui) ? ap : null; if (q && meme(q)) pose(q.raw, b, -1, s.i + q.i, s.i + q.j); } // « Rose Grandvaux n’est pas Rose Grandval »
            if (ECART.test(b.text)) { let a = 0; for (const s of phrases(b.text)) { const z = ECART.exec(s.t); if (z) { const N = names(s.t).filter(n => n.nom), av = N.filter(n => n.i < z.index).pop() || N[0]; if (av && meme(av)) pose(av.raw, b, -1, s.i + av.i, s.i + av.j); } a = s.j; } }
        }
        return [...P.values()];
    }
    /** les phrases d'un paragraphe : [{i, j, t}] */
    function phrases(t) { const S = []; let a = 0; for (;;) { const p = finPhrase(t, a); if (p < 0) break; let j = p + 1; while (j < t.length && /[\s»]/.test(t[j])) j++; S.push({i: a, j: p + 1, t: t.slice(a, p + 1)}); a = j; } if (a < t.length) S.push({i: a, j: t.length, t: t.slice(a)}); return S; }

    /* ═════════ 5. un numéro = un acte ═════════ */
    const DEBUT = /^(?:(?:Pièce|Piece|Acte|Document|Doc\.?|N°)\s+)?([A-Z]{1,2})\s?(\d{1,3})((?:\s*(?:à|et|,|-|–)\s*(?:[A-Z]{1,2}\s?)?\d{1,3}(?!\d))*)\s*(?:[.:)]|\s[–—-](?=\s)|(?=\s\p{Lu}))\s*/u, IMAGE = /(?<!\p{L})(?:images?|im\.|vues?|photos?|folios?|f°)\s*n?°?\s*(\d+[a-z]*(?:\s?(?:dr\.|g\.|droite|gauche|recto|verso))?)(?:\s*(?:et|à|,)\s*\d+[a-z]*(?:\s?(?:dr\.|g\.|droite|gauche|recto|verso))?(?!\s*(?:\p{Ll}{3,}|\d)))*/iu, PIECE = /^(?:pieces?|actes?|documents?|numeros?|n|ref(?:erence)?s?)(?: |$)/;
    const suite = (l, a, m) => { const S = new Set([l + a]); for (const r of refs(l + a + m)) r.ids.forEach(x => S.add(x)); let p = +a; for (const z of m.matchAll(/(à|et|,|-|–)\s*(?:[A-Z]{1,2}\s?)?(\d{1,3})/g)) { const k = +z[2]; if (/[à–-]/.test(z[1]) && k > p && k - p < 60) for (let q = p; q <= k; q++) S.add(l + q); else S.add(l + k); p = k; } return [...S]; };
    /** « nouveau V2 », « complété V3 », la colonne « Version » : le numéro d'une version du document, pas d'une pièce */
    const VERSION = /(?:^| )(?:versions?|etiquettes?)(?: |$)/, DEVERSION = /(?<!\p{L})(?:nouveaux?|nouvelles?|complétée?s?|corrigée?s?|ajoutée?s?|modifiée?s?|revue?s?|versions?|depuis (?:la|le)|dans la|de la|en|la)\s+$/iu;
    /** la date écrite dans un titre ; l'année d'une cote (« 5 Q 1742 ») n'en est pas une */
    const dateDe = t => dates(t).find(D => D.m || D.d || !/(?:(?:^|[\s(])\d{0,3}\s?[A-Z]{1,3}|[/_-])\s?$/.test(t.slice(0, D.i)));
    const ACTES = new Set(['mort', 'mariage', 'naissance', 'recensement', 'notoriete', 'succession']), typeActe = t => { let a = null, at = 1e9; for (const T of M.TYPES) if (ACTES.has(T[0])) { const m = T[3].exec(t); if (m && m.index < at) { a = T; at = m.index; } } return a; };
    const SOURCE = /^(?:AD|AN|AM|SHD|BnF|Archives|Mairie|Juge de paix|\d{0,3}\s?[A-Z]{1,3}\s?\d{2,}|GR\s|[Ii]mages?\s|[Pp]hotos?\s|n°)/u;
    /** la cote écrite dans un morceau de texte : [i, j], ou null */
    const placeCote = t => { const c = M.cote(t); if (!c) return null; const i = t.indexOf(c); return i < 0 ? null : [i, i + c.length]; };
    /**
     * tous les actes numérotés : [{id, ids, titre: {b, c, i, j}, sec: [début, fin], F: {type, date, cote, image, source, texte}, cites: [{b, c, i, j}], qui: [noms]}]
     * chaque champ : {b, c, i, j, loin} ; loin = il vient d'ailleurs que de l'acte lui-même (une chronologie, une phrase voisine)
     */
    /** le texte d'un acte, recopié : entre guillemets, avec ses coupures entre crochets, ou écrit comme un acte ; et non ce que le document en pense */
    const copie = t => {
        const s = String(t).trim(); if (/^\[/.test(s)) return true; let n = 0; const nu = s.replace(/[«“][^»”]{1,2000}[»”]?/gu, m => { if (m.length > 9) n += m.length; return ' '; }); if (n > s.length * .6 || /\[(?:…|\.{2,})\]/u.test(nu)) return true;
        return /^(?:l[’'] ?an (?:mil|de gr|\d)|aujourd|ce ?jourd|par[- ]?devant|(?:\S+ ){0,3}(?:est|sont|ont|sont volontairement) compar|(?:du|les?|led\.?|ledit|dudit|cedit) [^.]{2,70}(?:mil|an|jour|mois|heures?|courant) )/iu.test(s) && /compar|devant nous|déclar|baptis|inhum|enterr|ondoy|épous|signé|témoin|requis/iu.test(s);
    };
    const TEXTE = /^(?:transcription|texte|copie|extrait|l acte (?:en entier|lui meme|dit)|ce que dit (?:l acte|le texte))/;
    /** les morceaux recopiés d'un acte : juste sous son titre, ou sous « Transcription » ; pas une citation au milieu de « Ce que cet acte prouve » */
    const copies = (Bk, b, sec) => { const la = b.t === 'h' ? b.i : b.sect.at(-1); return sec.filter(z => { if (z.t !== 'q' && z.t !== 'p' || z.text.length < 41) return false; const h = z.sect.at(-1); return h === la ? z.t === 'q' || copie(z.text) : h !== undefined && TEXTE.test(fold(Bk[h].text)); }); };
    /** rien de recopié, mais une légende qui le cite : « Table des décès : « Rose Grandval, 3 mai 1871 ». » → les mots entre guillemets */
    const legende = (b, sec) => { for (const z of sec.slice(0, 5)) if (z.t === 'cap' && z.sect.at(-1) === b.i) { const m = /«\s?([^«»]{18,600}?)\s?»/u.exec(z.text); if (m) { const i = m.index + m[0].indexOf(m[1]); return {b: z.i, c: -1, i, j: i + m[1].length}; } } return null; };
    function actes(model) {
        /** un numéro que le document cite sans le décrire : sa ligne de chronologie, ou la phrase qui en dit le plus */
        const cite = id => { const Z = dits.get(id).filter(z => z.n === 1), note = z => { const t = z.c >= 0 ? z.b.cells[z.c].text : z.b.text, ap = t.slice(z.j, z.j + 60); return (/^\s*:/.test(ap) ? 4 : 0) + (z.b.t === 'tr' && z.b.head.some(h => /evenement|fait|ce qui se passe/.test(fold(h))) ? 3 : 0) + (dateDe(t.slice(Math.max(0, z.i - 60), z.j + 60)) ? 2 : 0) + (placeCote(ap) ? 1 : 0); }, z = Z.sort((a, b) => note(b) - note(a) || a.b.i - b.b.i)[0], b = z.b;
            if (b.t === 'tr') { const k = b.head.findIndex((h, q) => q !== z.c && /evenement|fait|acte|ce qui se passe|quoi|homme|nom/.test(fold(h)) && b.cells[q]?.text); if (k >= 0) return {b, c: k, i: 0, j: b.cells[k].text.length, ids: [id], rang: 4}; }
            const t = z.c >= 0 ? b.cells[z.c].text : b.text, s = phrases(t).find(s => s.i <= z.i && s.j >= z.j) || {i: 0, j: t.length}; let i = s.i, j = s.j; const m = /^\s*:\s*/.exec(t.slice(z.j)); if (m) { i = z.j + m[0].length; const q = t.slice(i).search(/[.;,]?\s+[A-Z]{1,2}\d{1,3}\s?:\s/); j = Math.min(s.j, q > 0 ? i + q : s.j); const suit = t.slice(i, j); if (j - i < 4 || !typeActe(suit) && !names(suit).length) { i = s.i; j = s.j; } } return {b, c: z.c, i, j: Math.min(j, i + 240), ids: [id], rang: 4}; };
        const Bk = model.blocks, S = new Map(), dits = new Map(), cell = b => (b.t === 'tr' ? b.cells.map((c, k) => [k, c.text]) : [[-1, b.text]]), at = (b, c, i, j) => ({b: b.i, c, i, j});
        const defs = []; // où un acte est décrit : un titre, une ligne qui commence par son numéro, une ligne de tableau dont la colonne « Pièce » le donne
        for (const b of Bk) {
            if (b.t === 'som' || b.lst) continue;
            if (b.t === 'tr') { const k = b.head.findIndex(h => PIECE.test(fold(h))), kk = k >= 0 ? k : b.cells.findIndex((c, q) => /^[A-Z]{1,2}\s?\d{1,3}$/.test(c.text.trim()) && !/source|preuve|reference|version/.test(fold(b.head[q]))); if (kk < 0) continue; const m = /^([A-Z]{1,2})\s?(\d{1,3})((?:\s*(?:à|et|,|-|–)\s*(?:[A-Z]{1,2}\s?)?\d{1,3}(?!\d))*)$/.exec(b.cells[kk].text.trim()); if (m && b.head.some(h => h)) defs.push({b, c: kk, ids: suite(m[1], m[2], m[3]), l: m[1], rang: 2}); continue; }
            const m = DEBUT.exec(b.text); if (!m) continue; const ap = m[0].length, titre = b.text.slice(ap); if (titre && m[1] === 'V' && b.t !== 'h' && /(?<!\p{L})(?:versions?|étiquettes?|nouveautés?)(?!\p{L})/iu.test(titre.slice(0, 160)) && !dateDe(titre)) continue; /* « V2. Si tu as lu la version 1… » : une version, pas une pièce */ if (!titre || !/^[\p{Lu}«“"[(\d]/u.test(titre) && !(b.t === 'cap' && /:\s*$/.test(m[0]))) continue; const fin = finPhrase(b.text, ap), par = b.text.indexOf(' (', ap), autre = b.text.slice(ap).search(/[.;,]?\s+[A-Z]{1,2}\d{1,3}\s?:\s/), j = Math.min(...[fin, par > ap ? par : -1, autre > 0 ? ap + autre : -1, b.text.length].filter(z => z > 0));
            defs.push({b, c: -1, ids: suite(m[1], m[2], m[3]), l: m[1], i: ap, j, rang: b.t === 'h' ? 0 : SOURCE.test(titre) ? 3 : 1, seul: j >= b.text.length - 1 || b.t === 'h'});
        }
        for (const d of defs) { const s = S.get(d.l) || new Set(); d.ids.forEach(x => s.add(x)); S.set(d.l, s); }
        // une vraie série : des titres d'actes, ou des numéros que les tableaux citent en preuve (« B5 » sur un plan n'est pas une pièce)
        const preuves = new Map(); for (const b of Bk) if (b.t === 'tr') b.head.forEach((h, k) => { if (/source|preuve|reference|^pieces?( |$)|^actes?( |$)/.test(fold(h))) for (const r of refs(b.cells[k]?.text || '')) { const l = r.ids[0]?.replace(/\d+$/, ''); if (l) preuves.set(l, (preuves.get(l) || 0) + 1); } });
        const bon = new Set([...S].filter(([l, s]) => { const D = defs.filter(d => d.l === l && d.rang < 2); return s.size > 2 && (D.some(d => d.rang === 0) || (preuves.get(l) || 0) > 1 || D.filter(d => { const t = d.b.text.slice(d.i, d.j); return typeActe(t) || dateDe(t); }).length * 2 > D.length); }).map(x => x[0])); if (!bon.size) return [];
        for (const b of Bk) { if (b.t === 'som' || b.lst) continue; for (const [c, t] of cell(b)) { if (c >= 0 && VERSION.test(fold(b.head[c] || ''))) continue; for (const r of refs(t)) if (!DEVERSION.test(t.slice(0, r.i))) for (const id of r.ids) if (bon.has(id.replace(/\d+$/, ''))) (dits.get(id) || dits.set(id, []).get(id)).push({b, c, i: r.i, j: r.j, n: r.ids.length}); } }
        const out = [];
        const debuts = defs.filter(d => d.rang !== 2).map(d => d.b.i).sort((a, b) => a - b), apres = i => { const k = debuts.find(z => z > i); return k ?? Infinity; };
        const etiq = new Set(Bk.flatMap(b => (b.tags || []).map(t => 'V' + parseInt(t.v, 10)))), decrits = new Set(defs.filter(d => bon.has(d.l)).flatMap(d => d.ids)), ids = [...decrits, ...[...dits].filter(([id, z]) => !decrits.has(id) && z.some(q => q.n === 1)).map(z => z[0])].sort((a, b) => a.replace(/\d+/, '').localeCompare(b.replace(/\d+/, '')) || a.match(/\d+/)[0] - b.match(/\d+/)[0]);
        for (const id of ids) {
            const D = defs.filter(d => d.ids.includes(id)).sort((a, b) => a.ids.length - b.ids.length || a.rang - b.rang || a.b.i - b.b.i); if (!D.length) D.push(cite(id)); const d0 = D.find(d => d.rang < 2) || D.find(d => d.rang === 2) || D[0], F = {}, V = [], met = (k, b, c, i, j, loin) => { if (!F[k] && j > i) F[k] = {b: b.i, c, i, j, ...(loin ? {loin: 1} : {})}; };
            for (const d of D) {
                if (d.rang === 4) continue; const b = d.b, groupe = d.ids.length > 1;
                if (d.rang !== 2) {
                    const t = b.text.slice(d.i, d.j), T = typeActe(t); if (T) { const z = T[3].exec(t); met('type', b, -1, d.i + z.index, d.i + z.index + z[0].length); } const x = dateDe(t); if (x) met('date', b, -1, d.i + x.i, d.i + x.j); V.push(...names(t).map(n => n.raw));
                    const haut = b.t === 'h' ? Bk.findIndex((z, k) => k > b.i && z.t === 'h' && z.lvl <= b.lvl) : -1, fin = Math.min(haut < 0 ? Bk.length : haut, apres(b.i)), sec = Bk.slice(b.i + 1, d.seul ? Math.min(fin, b.i + 60) : b.i + 1).filter(z => b.t === 'h' || z.t !== 'h'); if (b.t !== 'h') { const h = sec.findIndex((z, k) => Bk[z.i].i !== b.i + 1 + k); if (h >= 0) sec.length = h; }
                    const par = d.rang === 3 ? null : /^\s*\(([^)]*)\)/.exec(b.text.slice(d.j)), dit = par && /\p{L}{2}.*\d/u.test(par[1]) && (M.cote(par[1]) || IMAGE.test(par[1])), src = d.rang === 3 ? [b, -1, d.i, Math.min(b.text.length, (z => z < 0 ? b.text.length : d.i + z)(b.text.slice(d.i).search(/[.;]?\s+[A-Z]{1,2}\d{1,3}\s?[:.]/)))] : dit ? [b, -1, d.j + par[0].indexOf('(') + 1, d.j + par[0].length - 1] : (z => z && [z, -1, 0, z.text.length])(sec.slice(0, 3).find(z => (z.t === 'cap' || z.t === 'p' && z.text.length < 260) && (M.cote(z.text) || IMAGE.test(z.text) || /(?<!\p{L})(?:Archives|Mairie|Juge de paix|registre|acte n)/iu.test(z.text))));
                    if (src && !groupe) { const s = src[0].text.slice(src[2], src[3]), c = placeCote(s), im = IMAGE.exec(s); met('source', src[0], -1, src[2], src[3]); if (c) met('cote', src[0], -1, src[2] + c[0], src[2] + c[1]); if (im) met('image', src[0], -1, src[2] + im.index, src[2] + im.index + im[0].length); }
                    else if (src) met('source', src[0], -1, src[2], src[3]);
                    if (!F.texte && !groupe) { const q = copies(Bk, b, sec), dc = q.length || b.t !== 'h' ? null : legende(b, sec); if (q.length) F.texte = {b: q[0].i, c: -1, i: 0, j: q[0].text.length, plus: q.slice(1).map(z => z.i), copie: 1}; else if (dc) F.texte = {...dc, plus: [], copie: 1}; else if (dit || b.t !== 'h' && !d.seul && d.rang < 2) { let i = dit ? d.j + par[0].length : d.j; while (i < b.text.length && /[\s.:]/.test(b.text[i])) i++; if (b.text.length - i > 60) F.texte = {b: b.i, c: -1, i, j: b.text.length, plus: [], copie: copie(b.text.slice(i))}; } else if (b.t !== 'h' && d.rang < 2) { const z = sec.find(z => (z.t === 'p' || z.t === 'q') && z.text.length > 60); if (z) F.texte = {b: z.i, c: -1, i: 0, j: z.text.length, plus: [], copie: copie(z.text)}; } }
                    if (!d.sec) d.sec = [b.i, sec.length ? sec[sec.length - 1].i + 1 : b.i + 1];
                } else { // une ligne de tableau : ce que dit chaque colonne
                    b.head.forEach((h, k) => { if (k === d.c) return; const v = b.cells[k]?.text || '', z = fold(h); if (!v) return; const x = dateDe(v), c = placeCote(v), im = IMAGE.exec(v), T = typeActe(h), Tv = /acte|evenement|quoi/.test(z) ? typeActe(v) : null; if (Tv) { const m = Tv[3].exec(v); met('type', b, k, m.index, m.index + m[0].length); }
                        if (x && (/^(?:date|le|mort|ne|nee|marie|deces|naissance|mariage|jour|acte)/.test(z))) { met('date', b, k, x.i, x.j); if (T && /^(?:mort|mariage|naissance)$/.test(T[0]) && !F.type) F.type = {b: b.i, c: k, i: x.i, j: x.j, T: T[0]}; }
                        if (c) met('cote', b, k, c[0], c[1]); if (im) met('image', b, k, im.index, im.index + im[0].length); if (/texte|transcription|ce que dit|extrait/.test(z) && v.length > 40 && !F.texte) F.texte = {b: b.i, c: k, i: 0, j: v.length, plus: [], copie: /texte|transcription|extrait/.test(z) || copie(v)}; if (/nom|homme|personne|qui/.test(z)) V.push(...names(v).map(n => n.raw)); });
                }
            }
            // ce qui manque encore : ailleurs dans le document (« 8 févr. 1821 · Vente de … · P3 », « P8 : 2 E 55, vue 41 »)
            const C = (dits.get(id) || []).filter(z => !D.some(d => d.b === z.b && d.rang !== 4)); let titre = d0.rang < 2 ? at(d0.b, -1, d0.i, d0.j) : null; // sans titre : la chronologie, puis la ligne de tableau, puis la ligne de source
            for (const z of C) {
                const b = z.b, t = z.c >= 0 ? b.cells[z.c].text : b.text, ap = t.slice(z.j), av = t.slice(0, z.i), bout = ap.search(/[();]|\s[A-Z]{1,2}\d{1,3}(?!\d)|\.\s/), s = /^\s*[:,(]/.test(ap) || /^,?\s*(?:im|image|n°)/i.test(ap) ? ap.slice(0, bout < 1 ? ap.length : bout + (ap[0] === '(' || /^\s\(/.test(ap) ? ap.length : 0)).slice(0, 120) : ''; const c = s && placeCote(s), im = s && IMAGE.exec(s), Ts = s && /^\s*:/.test(ap) ? typeActe(s) : null, ds = s && dateDe(s); if (Ts) { const m = Ts[3].exec(s); met('type', b, z.c, z.j + m.index, z.j + m.index + m[0].length); } if (ds) met('date', b, z.c, z.j + ds.i, z.j + ds.j);
                if (c) met('cote', b, z.c, z.j + c[0], z.j + c[1]); if (im) met('image', b, z.c, z.j + im.index, z.j + im.index + im[0].length);
                if (b.t === 'tr' && z.n === 1) { const kd = b.head.findIndex(h => /^(?:dates?|quand|jour|annee)/.test(fold(h))), ke = b.head.findIndex(h => /evenement|fait|acte|ce qui se passe/.test(fold(h))), dt = kd >= 0 && dateDe(b.cells[kd].text); if (dt) met('date', b, kd, dt.i, dt.j, 1); if (ke >= 0 && ke !== z.c) { const e = b.cells[ke].text, T = typeActe(e); if (T) { const m = T[3].exec(e); met('type', b, ke, m.index, m.index + m[0].length, 1); } if (!titre && e) titre = at(b, ke, 0, e.length); if (!V.length) V.push(...names(e).map(n => n.raw)); } }
                else if (b.t !== 'tr' && !F.date) { const o = av.lastIndexOf('('), dt = o >= 0 && !av.slice(o).includes(')') ? dates(av.slice(o))[0] : null; if (dt) met('date', b, -1, o + dt.i, o + dt.j, 1); }
            }
            if (d0.rang === 4 && etiq.has(id) && !F.date && !F.source && !F.cote && !F.image) continue; // « nouveau V2 » : la version du document, pas une pièce
            if (!titre && d0.rang > 2) titre = at(d0.b, d0.c, d0.i, d0.j); if (!titre) { const d = d0, dit = re => d.b.head.findIndex((h, q) => q !== d.c && re.test(fold(h)) && d.b.cells[q]?.text), k = [dit(/nom|homme|personne|quoi|objet/), (z => (z >= 0 && (typeActe(d.b.cells[z].text) || names(d.b.cells[z].text).length) ? z : -1))(dit(/acte/)), dit(/texte|transcription|extrait/), dit(/acte/)].find(z => z >= 0) ?? -1, q = k >= 0 ? k : d.b.cells.findIndex((c, q) => q !== d.c && c.text); titre = q >= 0 ? at(d.b, q, 0, d.b.cells[q].text.length) : at(d.b, d.c, 0, d.b.cells[d.c].text.length); }
            out.push({id, ids: d0.ids.length > 1 && D.length === 1 ? d0.ids : [id], groupe: d0.ids.length > 1, def: d0, sec: d0.rang < 2 && d0.sec || [d0.b.i, d0.b.i + 1], titre, F, defs: D, cites: C.map(z => ({b: z.b.i, c: z.c, i: z.i, j: z.j})), qui: [...new Map(V.map(v => [fold(v), v])).values()].slice(0, 12)});
        }
        return out;
    }

    return {valeur, listeDe, reponse, finPhrase, phrases, lui, nomme, tenu, role, dansTitre, homonymes, actes, METIER, LU, RES, LIEUX, QUIC, HOMO, ILS, LIENS, NON, mots, copies, legende};
});
