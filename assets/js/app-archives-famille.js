/* LCNDA — 🗃 « Les archives qui parlent » : ⚖️ la famille et la justice (idées 11 motif du tirage au sort, 12 conseil de famille, 14 dispense de parenté, 21 mariage, 22 témoins, 27 secours).
 * Des lectures ajoutées au registre (app-archives-parlent-core.js) ; sans navigateur : node tests/archives-essai.js. Serveur : lib/archives_famille.php.
 * Les faits : la page validée, le Code civil de 1804 (articles 37, 70 à 76, 166, 167, 388, 395, 407 à 410, 476 à 478) et le décret du 21 pluviôse an II. */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const K = root.LCNDA_ARCHIVES_PARLENT || (typeof require === 'function' ? require('./app-archives-parlent-core.js') : null); if (!K) return;
    const {T, C, plural, plat, cle, et, date, dit, an, selon, nf, court, arr} = K;
    const ARGENT = () => root.LCNDA_AUTREFOIS || (typeof require === 'function' ? require('./app-autrefois-engine.js') : null);
    const CODE = 'https://archive.org/details/10548846bsb';
    const INVENTAIRES = 'https://www.data.gouv.fr/datasets/liste-des-inventaires-darchives-departementales-sur-francearchives';
    const fam = n => K.nom(n).last.toUpperCase();
    const memeNom = (a, b) => !!cle(a) && cle(a) === cle(b);
    const prenomNom = m => (m ? [m.first, String(m.last || '').toUpperCase()].filter(Boolean).join(' ') : '');
    const idDe = m => (m?.id ? m.id : 0);
    const personneNeuve = (n, gender, de, lien) => { const o = K.nom(n); return {a: 'personne', first: o.first, last: o.last, gender, de, lien, n}; };

    /* ═════════ 11. 🎲 le motif au tirage au sort ═════════ */
    const MOTIFS = [['veuve', 'fils aîné de veuve'], ['orph', 'aîné d’orphelins'], ['serv', 'frère au service'], ['mort', 'frère mort au service'], ['deux', 'deux frères au même tirage'], ['sept', 'aîné de sept enfants'], ['vieux', 'père trop âgé ou aveugle'], ['taille', 'défaut de taille'], ['rempl', 's’est fait remplacer']];
    const SANTE = ['vieux', 'taille'];
    const ABREV = [['S.A.', 'service armé'], ['S.X. / S. aux.', 'service auxiliaire (non combattant)'], ['Aj.', 'ajourné (à revoir l’année suivante)'], ['Ex.', 'exempté'], ['Disp. art. 21', 'dispensé : aîné d’orphelins, fils de veuve, frère au service…'], ['Disp. art. 22', 'dispensé comme soutien de famille'], ['Inc.', 'incorporé']];
    const perso = R => arr(R?.motifs).filter(l => String(l?.m || '').trim()).slice(0, 12);
    const motifEcrit = (v, R) => { const m = MOTIFS.find(x => x[0] === v.motif); if (m) return T(m[1]); const p = perso(R)[Number(String(v.motif || '').slice(1))]; return /^x\d+$/.test(v.motif || '') && p ? p.m : ''; };

    K.ajouter({
        cle: 'motif', n: 11, ico: '🎲', titre: 'Le motif au tirage au sort', famille: 'armee',
        aide: 'À côté du numéro tiré, une petite phrase dit pourquoi il ne part pas. Elle parle surtout de sa famille.',
        plus: 'trois mots datent la mort d’un père ou révèlent un frère', moins: 'ces listes manquent dans certains départements',
        pour: ['personne'], sexe: 'male', annees: [1805, 1904], mots: 'conscrit classe exemption dispense soldat remplaçant tirage',
        champs: (v, ctx) => [
            {k: 'motif', t: 'choix', l: 'Le motif écrit', def: 'veuve', choix: [...MOTIFS, ...perso(ctx?.R).map((l, i) => [`x${i}`, l.m])]},
            {k: 'classe', t: 'annee', l: 'Classe', min: 1805, max: 1904, ph: 'Ex. 1832'},
            {k: 'numero', t: 'nombre', l: 'Numéro tiré', min: 1, max: 5000, plus: true},
            {k: 'taille', t: 'nombre', l: 'Taille écrite', min: 100, max: 230, unite: 'cm', plus: true},
            {k: 'frere', t: 'personne', l: 'Le frère, si tu le connais', si: x => ['serv', 'mort', 'deux'].includes(x.motif), plus: true},
            {k: 'prix', t: 'texte', l: 'Prix du remplaçant', ph: 'Ex. 1 200 francs', max: 60, si: x => x.motif === 'rempl', plus: true},
        ],
        exemple: () => ({motif: 'veuve', classe: 1832, numero: 87}),
        exempleCtx: () => ({personne: {id: 0, first: 'Pierre', last: 'DURAND', gender: 'male', naissance: {y: 1812}}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => { const y = ctx.personne?.naissance.y, c = y ? y + 20 : 0; return c >= 1805 && c <= 1904 ? {classe: c} : {}; },
        registre: (v, ctx) => { const c = v.classe; return {titre: c ? T('Tirage au sort, classe {c}', {c: String(c)}) : T('Tirage au sort'), cols: [[T('N°'), 62], [T('Nom'), 190], [SENS('Motif', 'reason'), 270]], lignes: [[v.numero === '' || v.numero == null ? '…' : String(v.numero), ctx.nom, `[[${motifEcrit(v, ctx.R) || '…'}]]`]], hl: 0}; },
        dessin: (v, ctx) => {
            const c = v.classe, P = ctx.personne; if (!c || c < 1805 || c > 1904) return null; const q = v.motif;
            const moi = {t: ctx.nom, p: T('né en {y}', {y: String(c - 20)}), s: 'moi'};
            const pere = q === 'veuve' || q === 'orph' ? {t: T('Son père'), p: T('mort avant {y}', {y: String(c + 2)}), s: 'mort'} : q === 'vieux' ? {t: T('Son père'), p: T('en vie, âgé ou aveugle'), s: 'prob'} : null;
            const mere = q === 'veuve' ? {t: T('Sa mère'), p: T('veuve, en vie'), s: 'sur'} : q === 'orph' ? {t: T('Sa mère'), p: T('morte avant {y}', {y: String(c + 2)}), s: 'mort'} : null;
            const frere = q === 'serv' ? {t: v.frere?.n || T('Un frère'), p: T('au service'), s: v.frere?.n ? 'sur' : 'voir'} : q === 'mort' ? {t: v.frere?.n || T('Un frère'), p: T('mort soldat'), s: 'mort'} : q === 'deux' ? {t: v.frere?.n || T('Un frère'), p: T('dans la même liste'), s: v.frere?.n ? 'sur' : 'voir'} : null;
            if (!pere && !frere) return null;
            return {forme: 'cotes', titre: T('Ce que le motif dit de sa famille'), centre: moi, gauche: {t: T('Ses parents'), l: pere ? [pere, ...(mere ? [mere] : [])] : [{t: prenomNom(ctx.pere) || T('Son père'), s: ctx.pere ? '' : 'voir'}, {t: prenomNom(ctx.mere) || T('Sa mère'), s: ctx.mere ? '' : 'voir'}]},
                droite: {t: T('Ses frères'), l: frere ? [frere] : arr(P?.fratrie).filter(f => f.gender === 'male').slice(0, 4).map(f => ({t: prenomNom(f)}))}};
        },
        lire(v, ctx) {
            const R = ctx.R, c = v.classe, P = ctx.personne, nom = ctx.nom, q = v.motif, l = [];
            if (!c) return {conclusions: [C('att', 'classe', T('Il manque la classe'), T('Écris l’année de la classe : elle date tout le reste.'))], phrase: ''};
            if (c < 1805 || c > 1904) return {conclusions: [C('att', 'classe', T('Cette classe est hors période'), T('Le tirage au sort de cette lecture va de la classe 1805 à la classe 1904. Relis l’année.'))], phrase: ''};
            if (P?.gender === 'female') return {conclusions: [C('att', 'sexe', T('Le tirage au sort ne concernait que les hommes'), T('Ouvre cette lecture depuis la fiche d’un homme.'))], phrase: ''};
            const y = String(c + 1), mort = K.dateAvant(c + 2), sur = T('« {name} »', {name: motifEcrit(v, R)}), veut = k => arr(R.ajouter).includes(k);
            const nait = P?.naissance.y, E = arr(R.ajouter);
            if (nait && Math.abs(nait - (c - 20)) > 1) l.push(C('att', 'age', T('Sa fiche dit : né en {a}', {a: String(nait)}), T('La classe {c} est celle des hommes nés en {b}. Relis la classe, ou vérifie sa naissance.', {c: String(c), b: String(c - 20)})));
            l.push(C('sur', 'naissance', T('Né en {y}', {y: String(c - 20)}), T('Classe {c} : l’année de ses 20 ans.', {c: String(c)}), {preuve: T('classe {c}', {c: String(c)}), actions: [...(nait || !veut('naissance') ? [] : [{a: 'evt', qui: 'moi', tag: 'BIRT', date: K.dateVers(c - 20), p: T('D’après la classe {c}.', {c: String(c)})}]), {a: 'regarde', acte: 'military', y1: c, y2: c + 1, lieu: ctx.lieu?.id ? ctx.lieu : undefined}]}));
            const pereDeces = ctx.pere?.deces.y || 0, mereDeces = ctx.mere?.deces.y || 0;
            const tardPere = pereDeces > c + 1, tardMere = mereDeces > c + 1;
            const decesPere = () => (pereDeces || !veut('pere') ? [] : [{a: 'evt', qui: 'pere', tag: 'DEAT', date: mort, n: T('le père de {nom}', {nom}), p: T('Au tirage de la classe {c} : « {m} ».', {c: String(c), m: motifEcrit(v, R)})}]);
            const pisteDeces = (t, p) => ({a: 'piste', t, p});
            if (q === 'veuve') {
                if (tardPere) l.push(C('att', 'pere', T('Sa fiche dit : père mort en {a}', {a: String(pereDeces)}), T('Or « veuve » le dit mort avant le tirage. Relis le motif, ou vérifie son décès.'), {preuve: sur}));
                else l.push(C('sur', 'pere', T('Son père est mort avant le tirage'), T('Avant la fin de {y}, le plus souvent. Et sa mère vit encore, sans s’être remariée.', {y}), {preuve: sur, actions: [...decesPere(), pisteDeces(T('Le décès du père de {nom}', {nom}), T('Tables des décès de la commune, avant la fin de {y}.', {y})), {a: 'regarde', acte: 'death', y1: c - 20, y2: c + 1, lieu: ctx.lieu?.id ? ctx.lieu : undefined}]}));
                if (mereDeces && mereDeces < c) l.push(C('att', 'mere', T('Sa fiche dit : mère morte en {a}', {a: String(mereDeces)}), T('Or « veuve » la dit en vie au tirage. Relis le motif, ou vérifie son décès.'), {preuve: sur}));
                l.push(C('prob', 'aine', T('Il est l’aîné des fils en vie'), T('Un fils plus âgé, dans ton arbre, était donc mort ou n’est pas de la même mère.'), {preuve: sur}));
                const grands = arr(P?.fratrie).filter(f => f.gender === 'male' && f.naissance.y && nait && f.naissance.y < nait && !(f.deces.y && f.deces.y <= c + 1));
                for (const f of grands.slice(0, 3)) l.push(C('att', `aine-${f.id || f.first}`, T('{n} est né avant lui', {n: prenomNom(f)}), T('Était-il mort en {y} ? Ou n’est-il pas de la même mère ?', {y}), {actions: [{a: 'question', t: T('Qui est l’aîné des fils ?'), p: T('{n} est né avant {m}, dit aîné de veuve.', {n: prenomNom(f), m: nom})}]}));
            } else if (q === 'orph') {
                if (tardPere || tardMere) l.push(C('att', 'pere', T('Sa fiche dit : un parent mort en {a}', {a: String(Math.max(pereDeces, mereDeces))}), T('Or « orphelins » dit les deux morts avant le tirage. Relis le motif, ou vérifie les décès.'), {preuve: sur}));
                else l.push(C('sur', 'pere', T('Père et mère sont morts'), T('Tous les deux avant la fin de {y}. Ta fourchette se ferme d’un coup pour deux personnes.', {y}), {preuve: sur, actions: [...decesPere(), ...(mereDeces || !veut('pere') ? [] : [{a: 'evt', qui: 'mere', tag: 'DEAT', date: mort, n: T('la mère de {nom}', {nom}), p: T('Au tirage de la classe {c} : « {m} ».', {c: String(c), m: motifEcrit(v, R)})}]), pisteDeces(T('Le décès des parents de {nom}', {nom}), T('Tables des décès de la commune, avant la fin de {y}.', {y}))]}));
                l.push(C('voir', 'cadets', T('Il a des frères ou sœurs plus jeunes'), T('« Aîné » le dit. Cherche la tutelle des petits à la justice de paix.'), {preuve: sur, actions: [{a: 'lire', cle: 'conseil', t: T('Lire le conseil de famille'), v: {}}, {a: 'piste', t: T('La tutelle des frères et sœurs de {nom}', {nom}), p: T('Justice de paix du canton : conseil de famille avant {y}.', {y})}]}));
            } else if (q === 'serv' || q === 'mort') {
                const m = Math.max(0, Number(R.marge) || 0), a = c - 20 - m, b = c - 20;
                const connus = arr(P?.fratrie).filter(f => f.gender === 'male' && f.naissance.y >= a && f.naissance.y <= b);
                const nomF = v.frere?.n || '';
                const fiche = veut('frere') && !v.frere?.id && ctx.pere?.id ? [{a: 'personne', first: K.nom(nomF).first, last: P?.last || ctx.pere.last, gender: 'male', birth: K.dateEntre(a, b), de: ctx.pere.id, lien: 'child', n: nomF || T('Un frère de {nom}', {nom})}] : [];
                if (q === 'serv') {
                    l.push(C('voir', 'frere', T('Un frère est soldat'), connus.length ? T('Né souvent entre {a} et {b}. Dans ton arbre : {l}.', {a: String(a), b: String(b), l: et(connus.map(prenomNom))}) : T('Né souvent entre {a} et {b}. Aucun frère de cet âge dans ton arbre ? Il en manque un.', {a: String(a), b: String(b)}), {preuve: sur, actions: [{a: 'piste', t: T('Le frère soldat de {nom}', {nom}), p: T('Registres matricules ou registres de l’armée, classes {a} à {b}.', {a: String(a + 20), b: String(b + 20)})}, ...(connus.length ? [] : fiche)]}));
                    l.push(C('voir', 'fiche', T('Sa fiche existe'), T('Même bureau, quelques classes plus tôt ou plus tard (série R). Il servait pour lui-même : un remplaçant ne donnait pas ce droit à son frère.'), {actions: [{a: 'regarde', acte: 'military', y1: a + 20, y2: c + m, lieu: ctx.lieu?.id ? ctx.lieu : undefined}]}));
                } else {
                    l.push(C('sur', 'frere', T('Un frère est mort soldat'), T('Avant la fin de {y}, souvent loin de chez lui. Sa mort a pu être recopiée dans sa commune des mois après.', {y}), {preuve: sur, actions: [{a: 'piste', t: T('Le frère de {nom} mort soldat', {nom}), p: T('Actes de décès transcrits dans sa commune, jusqu’à quelques années après {y}.', {y})}, ...(v.frere?.id && !ctx.gens?.[v.frere.id]?.deces.y && veut('frere') ? [{a: 'evt', qui: v.frere.id, tag: 'DEAT', date: mort, n: nomF, p: T('« Frère mort au service », classe {c}.', {c: String(c)})}] : fiche)]}));
                    l.push(C('voir', 'fiche', T('Où le chercher'), T('Registres de son régiment, au Service historique de la Défense.')));
                }
            } else if (q === 'deux') {
                const connus = arr(P?.fratrie).filter(f => f.gender === 'male' && f.naissance.y && Math.abs(f.naissance.y - (c - 20)) <= 1), nomF = v.frere?.n || '';
                l.push(C(nomF || connus.length ? 'sur' : 'voir', 'frere', T('Un frère est dans la même liste'), connus.length ? T('Des jumeaux, ou deux naissances très proches. Dans ton arbre : {l}.', {l: et(connus.map(prenomNom))}) : T('Des jumeaux, ou deux naissances très proches. Cherche l’autre naissance au même nom, le même jour, dans la même commune.'), {preuve: sur, actions: [{a: 'regarde', acte: 'birth', y1: c - 21, y2: c - 19, lieu: ctx.lieu?.id ? ctx.lieu : undefined}, ...(connus.length || v.frere?.id || !ctx.pere?.id || !veut('frere') ? [] : [{a: 'personne', first: K.nom(nomF).first, last: P?.last || ctx.pere.last, gender: 'male', birth: K.dateVers(c - 20), de: ctx.pere.id, lien: 'child', n: nomF || T('Un frère de {nom}', {nom})}])]}));
                l.push(C('prob', 'aine', T('Il est le plus âgé des deux'), T('La loi laissait partir le plus jeune et gardait l’aîné à la maison.'), {preuve: sur}));
            } else if (q === 'sept') {
                if (c < 1889) l.push(C('att', 'sept', T('Ce motif n’existe pas encore en {c}', {c: String(c)}), T('Il vient de la loi de 1889. Relis la classe, ou le motif.'), {preuve: sur}));
                else {
                    const a = arr(P?.fratrie).length + 1, manque = 7 - a;
                    l.push(C('sur', 'sept', T('Ses parents ont eu au moins sept enfants'), !P?.id && a < 2 ? T('Compte ceux de ton arbre : il en faut sept.') : manque > 0 ? T('Ton arbre en montre {n}. Il en manque : cherche entre les naissances connues.', {n: a}) : T('Ton arbre en montre {n} : cela va ensemble.', {n: a}), {preuve: sur, actions: manque > 0 ? [{a: 'piste', t: T('Les frères et sœurs de {nom}', {nom}), p: T('Sept enfants au moins, d’après le tirage de la classe {c} : tables des naissances de la commune.', {c: String(c)})}] : []}));
                    l.push(C('prob', 'aine', T('Il est l’aîné des fils'), T('Des sœurs peuvent être nées avant lui.'), {preuve: sur}));
                }
            } else if (q === 'vieux') {
                const ne = c + 1 - 69; l.push(C('prob', 'pere', T('Son père est né vers {y}, ou avant', {y: String(ne)}), T('Le plus souvent, il fallait que le père soit aveugle, ou dans sa 70e année : 69 ans passés. Il est donc en vie.'), {preuve: sur, actions: ctx.pere?.naissance.y || !veut('pere') ? [] : [{a: 'evt', qui: 'pere', tag: 'BIRT', date: K.dateAvant(ne + 1), n: T('le père de {nom}', {nom}), p: T('« Père trop âgé ou aveugle », classe {c}. À vérifier.', {c: String(c)})}]}));
                if (pereDeces && pereDeces <= c) l.push(C('att', 'fiche', T('Sa fiche dit : père mort en {a}', {a: String(pereDeces)}), T('Or ce motif le dit en vie au tirage. Relis le motif, ou vérifie son décès.')));
                l.push(C('voir', 'aide', T('Il aide ses parents'), T('Il est fils unique, ou l’aîné : regarde chez qui il vit au recensement.'), {actions: [{a: 'regarde', acte: 'census', y1: c, y2: c + 10, lieu: ctx.lieu?.id ? ctx.lieu : undefined}]}));
            } else if (q === 'taille') {
                const cm = v.taille === '' || v.taille == null ? '' : Number(v.taille);
                l.push(C('sur', 'taille', T('Rien sur la famille'), cm ? T('Mais sa taille est écrite : {n} cm. Elle va dans son signalement et dans le dessin des tailles.', {n: cm}) : T('Mais sa taille est écrite : elle va dans son signalement et dans le dessin des tailles.'), {preuve: sur}));
            } else if (q === 'rempl') {
                if (c > 1871) l.push(C('att', 'rempl', T('Remplacé après 1872 ?'), T('Le remplacement a été supprimé en 1872. Relis la date, ou le mot.'), {preuve: sur}));
                else {
                    l.push(C('prob', 'argent', T('La famille avait de l’argent'), T('Un remplaçant se payait cher. Le contrat est chez un notaire, avec le prix.'), {preuve: sur, actions: [{a: 'piste', t: T('Le contrat de remplacement de {nom}', {nom}), p: T('Chez les notaires du canton, en {y}.', {y})}]}));
                    l.push(C('voir', 'remplacant', T('Le nom du remplaçant'), T('Il est souvent écrit dans la même case. Un cousin, un voisin ?')));
                }
            } else {
                const i = Number(String(q).slice(1)), m = perso(R)[i];
                l.push(m && String(m.c || '').trim() ? C('prob', 'perso', T('Ton motif : {m}', {m: m.m}), String(m.c), {preuve: sur}) : C('voir', 'perso', T('Ton motif : {m}', {m: m?.m || ''}), T('Écris ce qu’il prouve dans les réglages de cette lecture.'), {preuve: sur}));
            }
            if (c >= 1873 && q !== 'rempl' && q !== 'taille') l.push(C('sur', 'mot', T('« Dispensé », plutôt qu’« exempté »'), T('À partir de cette époque, le registre change souvent de mot. Le motif veut dire la même chose.')));
            const numero = v.numero === '' || v.numero == null ? '' : Number(v.numero), cm = v.taille === '' || v.taille == null ? '' : Number(v.taille);
            const prive = R.sante === 'prive' && SANTE.includes(q);
            if (prive) l.push(C('voir', 'prive', T('Motif de santé : gardé pour toi'), T('Je ne propose pas de l’écrire sur sa fiche, et la phrase du rapport ne le dit pas.')));
            else if (E.includes('service') && (numero !== '' || cm !== '')) l.push(C('sur', 'garde', T('Le numéro et la taille, avec le motif'), T('Une ligne sur sa fiche les garde ensemble.'), {actions: [{a: 'evt', qui: 'moi', tag: 'MILI', date: String(c + 1), lieu: ctx.lieu?.id ? ctx.lieu : undefined, t: T('Tirage au sort, classe {c}', {c: String(c)}),
                p: [T('Motif : {m}.', {m: motifEcrit(v, R)}), numero !== '' ? T('Numéro tiré : {n}.', {n: String(numero)}) : '', cm !== '' ? T('Taille : {n} cm.', {n: String(cm)}) : ''].filter(Boolean).join(' ')}]}));
            const suite = {veuve: T('son père était déjà mort'), orph: T('ses deux parents étaient morts'), mort: T('un de ses frères est mort soldat'), serv: T('un de ses frères est soldat'), deux: T('un de ses frères est dans la même liste'), sept: c < 1889 ? '' : T('ses parents ont eu au moins sept enfants')}[q];
            let phrase = '';
            if (prive) phrase = T('{nom} appartient à la classe {c}.', {nom, c: String(c)});
            else if (q === 'rempl') phrase = c > 1871 ? '' : T('{nom}, classe {c}, s’est fait remplacer.', {nom, c: String(c)});
            else if (motifEcrit(v, R)) phrase = suite ? T('Au tirage de la classe {c}, {nom} est noté « {m} » : {s}.', {c: String(c), nom, m: motifEcrit(v, R), s: suite}) : T('Au tirage de la classe {c}, {nom} est noté « {m} ».', {c: String(c), nom, m: motifEcrit(v, R)});
            return {conclusions: l, phrase};
        },
        sources: [
            {t: 'Loi du 10 mars 1818 : tirage au sort', url: 'https://fr.wikipedia.org/wiki/Service_militaire_en_France#Loi_Gouvion-Saint-Cyr', sur: true},
            {t: 'Loi du 21 mars 1832, article 13 : qui était exempté', url: 'https://archive.org/details/bub_gb_0oBj3XWnmQgC', sur: true},
            {t: 'Loi du 15 juillet 1889, articles 21 et 22 : qui était dispensé', url: 'https://archive.org/details/nouveauxcodesfr00frangoog', sur: true},
            {t: 'Loi du 27 juillet 1872 : plus de remplaçant', url: 'https://fr.wikipedia.org/wiki/Service_militaire_en_France#Loi_Ernest_Courtot_de_Cissey', sur: true},
        ],
        deja: [
            {t: '🪖 Guide de lecture du registre matricule', p: 'explique chaque case et les abréviations', aller: {outil: 'guide-matricule'}},
            {t: '🕳 Années blanches', p: 'les années de tirage y sont déjà', aller: {bloc: 'annees_blanches'}},
            {t: '🪙 Convertisseur d’autrefois', p: 'le prix d’un remplaçant en euros d’aujourd’hui', aller: {outil: 'autrefois'}},
            {t: '🧍 Silhouettes des conscrits', p: 'le dessin des tailles', aller: {outil: 'silhouettes'}},
        ],
        reglages: [
            {k: 'motifs', t: 'lignes', l: 'Tes motifs et leur conclusion', def: [], max: 12, ajout: '＋ Un motif', cols: [{k: 'm', t: 'texte', l: SENS('Motif', 'reason'), max: 80}, {k: 'c', t: 'texte', l: 'Ce qu’il prouve', max: 240}]},
            {k: 'marge', t: 'nombre', l: 'Marge des années de naissance du frère', def: 8, min: 0, max: 20, unite: 'ans'},
            {k: 'ajouter', t: 'cases', l: 'Ce que l’app propose d’ajouter à l’arbre', def: ['naissance', 'pere', 'frere', 'service'], choix: [['naissance', 'la naissance', '✓ une année d’un coup · ✗ approchée'], ['pere', 'le décès ou la naissance des parents', '✓ encadre une date · ✗ le motif peut être faux'], ['frere', 'le frère soldat', '✓ un enfant retrouvé · ✗ son prénom reste à chercher'], ['service', 'le numéro tiré et la taille', '✓ gardés avec le motif · ✗ une ligne de plus sur la fiche']]},
            {k: 'sante', t: 'choix', l: 'Les motifs de santé', def: 'prive', choix: [['prive', 'gardés pour toi', '✓ rien n’est proposé sur la fiche · ✗ tu l’écris toi-même si tu veux'], ['montre', 'comme les autres', '✓ tout est gardé · ✗ les invités peuvent le lire sur la fiche']]},
        ],
        enplus: [
            {k: 'abrev', i: '🔤', t: 'Les abréviations du registre expliquées', faire: async () => ({titre: T('Les abréviations les plus courantes'), lignes: ABREV.map(([a, b]) => ({t: a, p: T(b)}))})},
            {k: 'prix', i: '🪙', t: 'Le prix du remplaçant, converti', si: v => v.motif === 'rempl', faire: async (v) => {
                const A = ARGENT(), s = String(v.prix || '').trim(), y = v.classe ? v.classe + 1 : 0, r = s && y && A ? A.readSum(s) : null, w = r?.ok ? A.worth(r, y) : null;
                if (!w) return {titre: T('Le prix du remplaçant'), vide: !s ? T('Écris le prix lu dans le contrat, dans « Plus de détails ».') : !y ? T('Il manque la classe.') : T('Je ne lis pas cette somme (exemple : 1 200 francs).')};
                return {titre: T('Le prix du remplaçant'), texte: T('{s} en {y} : {e} d’aujourd’hui. C’est un ordre de grandeur.', {s, y: String(y), e: A.euroText(w.euros)})};
            }},
        ],
        revue: {t: 'Les hommes dont le père est mort, ou sans date de décès, à l’âge du tirage', aide: 'Pour chacun, le motif écrit à côté de son numéro peut répondre.'},
    });

    /* ═════════ 12. ⚖️ le conseil de famille, trois et trois ═════════ */
    const LIENS = [['oncle', 'oncle'], ['gp', 'grand-père'], ['frere', 'frère majeur'], ['beau', 'beau-frère'], ['cousin', 'cousin'], ['ami', 'ami']];
    const liensPerso = R => arr(R?.liens).filter(l => String(l?.l || '').trim()).slice(0, 10);
    const nomLien = (k, R) => { const x = LIENS.find(a => a[0] === k); return x ? T(x[1]) : liensPerso(R)[Number(String(k).slice(1))]?.l || ''; };
    const membres = v => arr(v.six).map((m, i) => ({id: m.id || i + 1, n: String(m.nom || '').trim(), cote: m.cote === 'mere' ? 'mere' : 'pere', lien: m.lien || 'oncle'}));
    const tuteurDit = t => ({mere: T('leur mère'), pere: T('leur père'), oncle: T('un oncle'), gp: T('leur grand-père'), autre: T('une autre personne')}[t] || '');
    const nomsCote = (v, ctx) => [String(v.nom_p || ctx.personne?.last || '').toUpperCase(), String(v.nom_m || ctx.mere?.last || '').toUpperCase()];

    K.ajouter({
        cle: 'conseil', n: 12, ico: '⚖️', titre: 'Le conseil de famille, trois et trois', famille: 'justice',
        aide: 'Pour des enfants mineurs, le juge de paix réunit trois parents de chaque côté. L’app dit qui ils sont.',
        plus: 'jusqu’à six parents placés d’un coup, avec leurs mariages', moins: '« oncle » voulait parfois dire « grand-oncle »',
        pour: ['personne'], annees: [1791, 1964], mots: 'tutelle tuteur mineur orphelin juge de paix scellés émancipation',
        champs: (v, ctx) => [
            {k: 'an', t: 'annee', l: 'Année', min: 1791, max: 1964, ph: 'Ex. 1826'},
            {k: 'tut', t: 'choix', l: 'Qui est tuteur ?', vide: true, choix: [['mere', 'leur mère'], ['pere', 'leur père'], ['oncle', 'un oncle'], ['gp', 'leur grand-père'], ['autre', 'quelqu’un d’autre']]},
            {k: 'nom_p', t: 'texte', l: 'Nom de famille du côté du père', max: 60, ph: 'Ex. MAZAUD'},
            {k: 'nom_m', t: 'texte', l: 'Nom de naissance de la mère', max: 60, ph: 'Ex. LACOMBE'},
            {k: 'six', t: 'lignes', l: 'Les membres du conseil', ajout: '＋ Un membre', max: 14, large: true, neuf: x => ({cote: arr(x?.six).filter(m => m.cote === 'pere').length < 3 ? 'pere' : 'mere', lien: 'oncle'}), cols: [
                {k: 'nom', t: 'texte', l: 'Nom', ph: 'Ex. Mazaud Jean', max: 100},
                {k: 'cote', t: 'choix', l: 'Côté', def: 'pere', choix: [['pere', 'du père'], ['mere', 'de la mère']]},
                {k: 'lien', t: 'choix', l: 'Lien', def: 'oncle', choix: [...LIENS, ...liensPerso(ctx?.R).map((x, i) => [`x${i}`, x.l])]},
            ]},
        ],
        exemple: () => ({an: 1826, tut: 'mere', nom_p: 'MAZAUD', nom_m: 'LACOMBE', six: [['Mazaud Jean', 'pere', 'oncle'], ['Durand Louis', 'pere', 'oncle'], ['Valombre Antoine', 'pere', 'ami'], ['Lacombe Jean', 'mere', 'gp'], ['Lacombe Pierre', 'mere', 'oncle'], ['Lacombe François', 'mere', 'cousin']].map(([nom, cote, lien]) => ({nom, cote, lien}))}),
        exempleCtx: () => ({personne: {id: 0, first: 'Marie', last: 'MAZAUD', gender: 'female', naissance: {y: 1815}}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => {
            const P = ctx.personne, n = P?.naissance.y, mort = [ctx.pere, ctx.mere].filter(m => m?.deces.y && n && m.deces.y >= n && m.deces.y - n < 21).sort((a, b) => a.deces.y - b.deces.y)[0];
            const o = {}; if (mort && mort.deces.y >= 1791 && mort.deces.y <= 1964) { o.an = mort.deces.y; o.tut = mort === ctx.pere ? 'mere' : 'pere'; }
            if (P?.last) o.nom_p = P.last; if (ctx.mere?.last) o.nom_m = ctx.mere.last; return o;
        },
        registre: (v, ctx) => {
            const [p, m] = nomsCote(v, ctx), liste = c => membres(v).filter(x => x.cote === c).map(x => `${x.n || '?'}, [[${nomLien(x.lien, ctx.R)}]]`).join(' ; ') || '…';
            return {titre: T('Justice de paix : conseil de famille'), texte: T('L’an {y}, devant le juge de paix, pour les enfants mineurs de la famille {f}. Du côté du père : {a}. Du côté de la mère : {b}.', {y: v.an ? String(v.an) : '?', f: [p, m].filter(Boolean).join(' et ') || '?', a: liste('pere'), b: liste('mere')})};
        },
        dessin: (v, ctx) => {
            const L = membres(v); if (!L.length) return null; const [p, m] = nomsCote(v, ctx), etat = x => (x.lien === 'ami' ? 'voir' : x.lien === 'gp' ? 'sur' : 'prob');
            const cas = x => ({t: x.n || '?', p: nomLien(x.lien, ctx.R), s: etat(x)}), centre = {t: ctx.personne ? prenomNom(ctx.personne) : T('Les enfants mineurs'), p: v.an ? T('conseil de {y}', {y: String(v.an)}) : '', s: 'moi'};
            const tg = p ? T('Côté père ({n})', {n: p}) : T('Côté père'), td = m ? T('Côté mère ({n})', {n: m}) : T('Côté mère');
            if (ctx.R.dessin === 'cercle' && L.length <= 8) {
                const l = L; return {forme: 'libre', w: 520, h: 520, titre: T('Autour des enfants'), svg: ({boite, trait, pc}) => {
                    const pos = l.map((x, i) => { const a = -Math.PI / 2 + (i + .5) * 2 * Math.PI / l.length; return [260 - 180 * Math.sin(a + Math.PI / 2), 260 - 210 * Math.cos(a + Math.PI / 2)]; });
                    return pc('liens', T('Les traits'), pos.map(([x, y]) => trait(260, 260, x, y)).join('')) + boite(195, 225, 130, 70, centre, 'centre') + pos.map(([x, y], i) => boite(x - 62, y - 32, 124, 64, cas(l[i]), `membre-${i}`)).join('');
                }};
            }
            return {forme: 'cotes', titre: T('Trois et trois'), centre, gauche: {t: tg, l: L.filter(x => x.cote === 'pere').map(cas)}, droite: {t: td, l: L.filter(x => x.cote === 'mere').map(cas)}};
        },
        lire(v, ctx) {
            const R = ctx.R, y = v.an, L = membres(v).filter(x => x.n), [np, nm] = nomsCote(v, ctx), P = ctx.personne, l = [], nom = ctx.nom;
            if (!L.length) return {conclusions: [C('voir', 'membres', T('Recopie les membres du conseil'), T('Leur nom, leur côté et leur lien : chaque nom placé est un parent de plus.'))], phrase: ''};
            if (!y) l.push(C('att', 'an', T('Il manque l’année'), T('Écris l’année du conseil : elle date tout le reste.')));
            else if (y < 1791 || y > 1964) l.push(C('att', 'an', T('Cette année est hors période'), T('Le juge de paix et ses conseils de famille : de 1791 à 1964 dans cette lecture. Relis l’année.')));
            const ne = P?.naissance.y; if (y && ne && P?.enfants && !P.enfants.length && y - ne >= 21) l.push(C('att', 'age', T('À {n} ans, plus de conseil de famille', {n: y - ne}), T('Il était réuni pour un mineur, donc avant 21 ans. Relis l’année, ou pars d’un autre enfant.')));
            const yy = y || '', tut = v.tut;
            if (tut === 'mere') l.push(C(y ? 'sur' : 'voir', 'tuteur', T('La mère est tutrice'), y ? T('Le père est mort avant {y}. Elle vit, et elle a gardé ses enfants.', {y: String(yy)}) : T('Le père est mort. Elle vit, et elle a gardé ses enfants.'), {preuve: T('« leur mère, tutrice »'), actions: ctx.pere && !ctx.pere.deces.y && y ? [{a: 'evt', qui: 'pere', tag: 'DEAT', date: K.dateAvant(y + 1), p: T('Sa veuve est tutrice de leurs enfants en {y}.', {y: String(y)})}] : []}));
            else if (tut === 'pere') l.push(C(y ? 'sur' : 'voir', 'tuteur', T('Le père est tuteur'), y ? T('La mère est morte avant {y}. Il est en vie.', {y: String(yy)}) : T('La mère est morte. Il est en vie.'), {preuve: T('« leur père, tuteur »'), actions: ctx.mere && !ctx.mere.deces.y && y ? [{a: 'evt', qui: 'mere', tag: 'DEAT', date: K.dateAvant(y + 1), p: T('Son mari est tuteur de leurs enfants en {y}.', {y: String(y)})}] : []}));
            else if (tut) l.push(C('prob', 'tuteur', tut === 'gp' ? T('Le grand-père est tuteur') : tut === 'oncle' ? T('Un oncle est tuteur') : T('Le tuteur n’est ni le père ni la mère'), T('Les deux parents sont sans doute morts, ou la mère s’est remariée : cherche son second mariage.'), {actions: [{a: 'piste', t: T('Les décès des parents, ou le remariage de la mère'), p: y ? T('Tables des décès et des mariages, avant {y}.', {y: String(y)}) : T('Tables des décès et des mariages.')}]}));
            const tiers = [['pere', T('Côté père'), np], ['mere', T('Côté mère'), nm]];
            for (const x of L) {
                const fn = x.cote === 'pere' ? np : nm, meme = memeNom(fam(x.n), fn), N = x.n, id = `m-${x.id}`, o = K.nom(N), add = (deg, titre, ph, actions) => l.push(C(deg, id, titre, ph, {preuve: T('« {name} »', {name: `${N}, ${nomLien(x.lien, R)}`}), ...(actions ? {actions} : {})}));
                const grand = arr(P?.grands).find(g => g.cote === x.cote && g.gender === 'male' && memeNom(g.last, o.last));
                if (x.lien === 'oncle') {
                    if (!fn) add('voir', T('{n}, oncle', {n: N}), T('Écris le nom de famille de ce côté : je dirai s’il est le frère ou le mari d’une tante.'));
                    else if (meme) add('prob', x.cote === 'pere' ? T('{n} : frère du père', {n: N}) : T('{n} : frère de la mère', {n: N}), T('Un enfant de plus chez les grands-parents.'), [personneNeuve(N, 'male', idDe(grand), 'child')]);
                    else add('prob', x.cote === 'pere' ? T('{n} : sans doute le mari d’une sœur du père', {n: N}) : T('{n} : sans doute le mari d’une sœur de la mère', {n: N}), T('Voilà une tante mariée à un {f}.', {f: fam(N) || '?'}), [{a: 'piste', t: T('Le mariage de {n} avec une {f}', {n: N, f: fn}), p: y ? T('Tables des mariages, avant {y}.', {y: String(y)}) : T('Tables des mariages.')}]);
                } else if (x.lien === 'gp') add(y ? 'sur' : 'voir', y ? T('{n} : en vie en {y}', {n: N, y: String(y)}) : T('{n} : grand-père en vie', {n: N}), T('Sa mort est à chercher après.'), y ? [{a: 'piste', t: T('Le décès de {n}', {n: N}), p: T('Tables des décès, à partir de {y}.', {y: String(y)})}, ...(grand?.id && !grand.deces.y ? [{a: 'evt', qui: grand.id, tag: 'DEAT', date: K.dateApres(y), n: N, p: T('Membre du conseil de famille en {y}.', {y: String(y)})}] : [])] : undefined);
                else if (x.lien === 'frere') add(y ? 'sur' : 'voir', T('{n} : frère majeur', {n: N}), y ? T('Au moins 21 ans, donc né avant {a}.', {a: String(y - 20)}) : T('Au moins 21 ans ce jour-là.'), [personneNeuve(N, 'male', idDe(x.cote === 'pere' ? ctx.pere : ctx.mere), 'child')]);
                else if (x.lien === 'beau') add('prob', T('{n} : beau-frère des enfants', {n: N}), y ? T('Mari d’une sœur des enfants. Un mariage avant {y}.', {y: String(y)}) : T('Mari d’une sœur des enfants.'), [{a: 'piste', t: T('Le mariage de {n}', {n: N}), p: y ? T('Avec une fille de la famille, avant {y}.', {y: String(y)}) : T('Avec une fille de la famille.')}]);
                else if (x.lien === 'cousin') add('voir', meme ? T('{n} : cousin du même nom', {n: N}) : T('{n} : cousin', {n: N}), meme ? T('Même nom : il descend sans doute d’un frère d’un aïeul.') : T('Sans doute un cousin par les femmes. À relier.'));
                else if (x.lien === 'ami') add('sur', T('{n} : un ami, pas un parent', {n: N}), T('Il connaissait bien le père ou la mère des enfants.'));
                else { const m = liensPerso(R)[Number(x.lien.slice(1))]; add('voir', T('{n} : {l}', {n: N, l: m?.l || '?'}), m?.c || T('Écris ce que ce lien prouve dans les réglages.')); }
            }
            for (const [c, titre] of tiers) {
                const g = L.filter(x => x.cote === c), proches = g.filter(x => x.lien === 'frere' || x.lien === 'beau').length;
                if (g.length > 3 && g.length !== proches) l.push(C('att', `trop-${c}`, T('{t} : plus de trois', {t: titre}), T('La loi demandait trois par côté. Seuls les frères et les maris des sœurs pouvaient dépasser ce nombre. Relis les côtés.')));
                else if (g.length && g.length < 3) l.push(C('voir', `moins-${c}`, T('{t} : il en manque', {t: titre}), plural(3 - g.length, 'membre de ce côté n’est pas recopié.', 'membres de ce côté ne sont pas recopiés.')));
            }
            const amis = c => L.filter(x => x.cote === c && x.lien === 'ami').length, ap = amis('pere'), am = amis('mere'), D = Math.max(1, Number(R.distance) || 20);
            if (ap || am) l.push(C('prob', 'amis', ap && am ? T('Des amis des deux côtés') : ap ? plural(ap, 'ami du côté du père', 'amis du côté du père') : plural(am, 'ami du côté de la mère', 'amis du côté de la mère'),
                ap >= 3 || am >= 3 ? T('Plus aucun parent de ce côté : famille éteinte, ou partie loin.') : T('Il manquait des parents à moins de {n} kilomètres environ : le juge appelait alors des amis.', {n: D})));
            else if (L.length >= 6) l.push(C('prob', 'pres', T('Six parents trouvés près de là'), T('Les deux familles vivaient encore dans le pays.')));
            const couples = L.filter(x => x.lien === 'oncle' || x.lien === 'beau').length;
            if (couples) l.push(C('voir', 'couples', plural(couples, 'couple à ajouter ou à vérifier', 'couples à ajouter ou à vérifier'), T('Oncles, tantes et beaux-frères sortent d’un seul acte. L’app te les propose un par un.')));
            if (R.scelles) l.push(C('voir', 'scelles', T('Les scellés et l’inventaire'), T('La même mort a pu laisser des scellés chez le juge de paix et un inventaire chez un notaire.'), {actions: [{a: 'piste', t: T('Scellés et inventaire après le décès'), p: y ? T('Justice de paix du canton et notaires, vers {y}.', {y: String(y)}) : T('Justice de paix du canton et notaires.')}]}));
            if (R.chercher) l.push(C('voir', 'noms', T('Ces noms sont peut-être déjà chez toi'), T('Utilise « Les six noms cherchés dans toute ta base », plus bas.')));
            const phrase = y ? T('En {y}, le conseil de famille des enfants {f} réunit {l}.', {y: String(y), f: np || nom, l: et(L.map(x => T('{n} ({l})', {n: x.n, l: nomLien(x.lien, R)})))}) : '';
            return {conclusions: l, phrase};
        },
        sources: [
            {t: 'Code civil de 1804, articles 407 à 410 : la composition du conseil', url: CODE, sur: true},
            {t: 'Code civil de 1804, article 395 : la mère tutrice qui se remarie', url: CODE, sur: true},
            {t: 'Code civil de 1804, articles 476 à 478 : l’émancipation', url: CODE, sur: true},
        ],
        deja: [
            {t: '🛡️ Tutelle, conseil de famille', p: 'le champ de la fiche range les noms', aller: {bloc: 'guardian'}},
            {t: '🕯️ Les orphelins de la famille', p: 'chaque orphelin et qui l’a élevé', aller: {outil: 'orphelins'}},
        ],
        reglages: [
            {k: 'liens', t: 'lignes', l: 'Tes liens en plus', def: [], max: 10, ajout: '＋ Un lien', aide: 'Ex. parrain, voisin, second mari de la mère.', cols: [{k: 'l', t: 'texte', l: 'Lien', max: 40}, {k: 'c', t: 'texte', l: 'Ce qu’il prouve', max: 240}]},
            {k: 'chercher', t: 'case', l: 'Rappeler de chercher les six noms dans tes autres actes', def: true},
            {k: 'distance', t: 'nombre', l: 'Distance des parents convoqués', def: 20, min: 1, max: 200, unite: 'km', regle: true},
            {k: 'scelles', t: 'case', l: 'Ouvrir la piste des scellés et de l’inventaire', def: true},
            {k: 'dessin', t: 'choix', l: 'Le dessin', def: 'colonnes', choix: [['colonnes', 'en deux colonnes', '✓ les deux côtés se comparent · ✗ long avec beaucoup de noms'], ['cercle', 'en cercle', '✓ les enfants au milieu · ✗ en colonnes au-delà de huit noms']]},
        ],
        enplus: [
            {k: 'six', i: '🔍', t: 'Les six noms cherchés dans toute ta base', faire: async (v, ctx, api) => {
                const L = membres(v).filter(x => x.n); if (!L.length) return {titre: T('Les six noms'), vide: T('Recopie d’abord les noms.')};
                const r = await api.demander('six_noms', {noms: L.map(x => x.n)});
                return {titre: T('Les six noms dans ta base'), lignes: arr(r?.lignes).map(x => ({t: T('{a} → {b}', {a: x.cherche, b: x.nom}), p: x.dates, person_id: x.person_id, degre: 'voir'})), vide: T('Aucun de ces noms n’est dans ta base (personnes décédées).')};
            }},
            {k: 'photos', i: '📷', t: 'Les photos des six', faire: async (v, ctx, api) => {
                const L = membres(v).filter(x => x.n); if (!L.length) return {titre: T('Les photos des six'), vide: T('Recopie d’abord les noms.')};
                const r = await api.demander('six_noms', {noms: L.map(x => x.n)}), P = arr(r?.lignes).filter(x => x.photo).slice(0, 12);
                if (!P.length) return {titre: T('Les photos des six'), vide: T('Aucune de ces personnes n’a de portrait dans ta base.')};
                return {titre: T('Les photos des six'), dessin: {forme: 'libre', w: 520, h: Math.ceil(P.length / 4) * 170, titre: T('Les photos des six'), svg: ({texte, cadre, pc}) => P.map((x, i) => { const X = (i % 4) * 130 + 10, Y = Math.floor(i / 4) * 170;
                    return pc(`photo-${i}`, x.nom, cadre(X, Y, 110, 130) + `<image href="media/${encodeURIComponent(x.photo)}" x="${X + 2}" y="${Y + 2}" width="106" height="126" preserveAspectRatio="xMidYMid slice"/>` + texte(X + 55, Y + 148, [court(x.nom, 18)], {t: 12})); }).join('')}};
            }},
            {k: 'cercle', i: '🗺', t: 'Le dessin « trois et trois » en vrai diagramme', faire: async (v, ctx, api) => { const m = K.avoir('conseil').dessin(v, ctx); if (!m) return {titre: T('Trois et trois'), vide: T('Recopie d’abord les noms.')}; api.diagramme(m, T('Conseil de famille')); }},
            {k: 'suite', i: '💍', t: 'Le remariage de la mère et l’émancipation des enfants', faire: async (v, ctx, api) => {
                const r = ctx.personne?.id ? await api.demander('suite', {id: ctx.personne.id}) : null, y = v.an || 0, lignes = [];
                for (const u of arr(r?.remariages).filter(u => !y || !u.y || u.y >= y)) lignes.push({t: u.y ? T('Sa mère se remarie en {y} avec {n}', {y: String(u.y), n: u.nom}) : T('Sa mère se marie aussi avec {n}', {n: u.nom}), p: T('Tutrice, elle devait réunir le conseil de famille avant, sinon elle perdait la tutelle.'), person_id: u.id, degre: 'voir'});
                if (!lignes.length) lignes.push({t: T('Le remariage de la mère'), p: T('Tutrice, elle devait réunir le conseil de famille avant de se remarier : cherche ce second conseil et le mariage.'), degre: 'voir', actions: [{a: 'piste', t: T('Le remariage de la mère'), p: y ? T('Tables des mariages, à partir de {y}.', {y: String(y)}) : T('Tables des mariages.')}]});
                const n = ctx.personne?.naissance.y;
                if (n && r?.mariage && r.mariage - n < 21) lignes.push({t: T('Mariage avant 21 ans, en {y}', {y: String(r.mariage)}), p: T('Le mariage émancipait de plein droit.'), degre: 'sur'});
                lignes.push({t: T('L’émancipation'), p: n ? T('À partir de {a} par le père ou la mère, à partir de {b} par le conseil de famille pour un orphelin.', {a: String(n + 15), b: String(n + 18)}) : T('À partir de 15 ans par le père ou la mère, à partir de 18 ans par le conseil de famille pour un orphelin.'), degre: 'voir'});
                return {titre: T('Après le conseil'), lignes};
            }},
        ],
        revue: {t: 'Les enfants qui ont perdu leur père ou leur mère avant 21 ans', aide: 'Pour chacun, un conseil de famille est à chercher à la justice de paix.'},
    });

    /* ═════════ 14. ⛪ la dispense, à l'envers ═════════ */
    const DEGRES = [['2-2', 'second degré'], ['3-2', 'second au troisième degré'], ['3-3', 'troisième degré'], ['4-3', 'troisième au quatrième degré'], ['4-4', 'quatrième degré']];
    const AIEUX = ['', 'les parents', 'les grands-parents', 'les arrière-grands-parents', 'les arrière-arrière-grands-parents'];
    const HAUT = ['', 'parent', 'grand-parent', 'arrière-grand-parent'];
    const cotes = d => { const [a, b] = String(d || '2-2').split('-').map(Number); return [a, b]; };
    const nomDegre = d => T((DEGRES.find(x => x[0] === d) || DEGRES[0])[1]);
    const deux = v => [v.h || '', v.f || ''];
    function arbreDisp(v, ctx, deg) {
        const [a, b] = cotes(deg), R = ctx.R, g = Math.max(0, Math.min(Number(v.g) || 0, a - 1)), h = Math.max(0, Math.min(Number(v.d) || 0, b - 1)), vide = ['voir', 'prob', 'exclu'].includes(R.couleur) ? R.couleur : 'voir';
        const col = (n, k, nom) => { const l = []; for (let i = n - 1; i >= 1; i--) if (R.montrer !== 'trouver' || i > k) l.push({t: i <= k ? T('connu') : T('à trouver'), p: T(HAUT[i]), s: i <= k ? 'sur' : vide}); l.push({t: nom, s: 'moi'}); return l; };
        const [ph, pf] = deux(v), eux = [ph || T('Lui'), pf || T('Elle')];
        return {forme: 'echelle', titre: T('Jusqu’au couple commun : {d}', {d: nomDegre(deg)}), commun: {t: T('Le même couple'), p: a === b ? T('{x} des deux', {x: T(AIEUX[a])}) : T('{x} de {h}, {y} de {f}', {x: T(AIEUX[a]), h: eux[0], y: T(AIEUX[b]), f: eux[1]}), s: 'mort'}, gauche: col(a, g, eux[0]), droite: col(b, h, eux[1])};
    }

    K.ajouter({
        cle: 'dispense', n: 14, ico: '⛪', titre: 'La dispense, à l’envers', famille: 'actes',
        aide: 'L’acte dit « dispense du quatrième degré » : l’app dessine les deux branches jusqu’au couple commun.',
        plus: 'transforme trois mots en liste de cases à remplir', moins: 'le degré écrit était parfois faux',
        pour: ['couple', 'personne'], annees: [1579, 1974], mots: 'consanguinité parenté cousins mariage évêque degré affinité bans',
        champs: (v, ctx) => [
            {k: 'sorte', t: 'choix', l: 'L’acte parle de', def: 'parente', choix: [['parente', 'une parenté'], ['alliance', 'une alliance (beau-frère, belle-sœur)'], ['bans', 'une dispense de bans']]},
            {k: 'deg', t: 'choix', l: 'Le degré écrit', def: '4-4', choix: DEGRES, si: x => x.sorte !== 'bans'},
            {k: 'deg2', t: 'choix', l: 'Une deuxième parenté ?', vide: true, choix: DEGRES, si: x => !!ctx?.R?.double && x.sorte !== 'bans'},
            {k: 'h', t: 'texte', l: 'Le marié', max: 80, ph: 'Ex. Jean MAZAUD'},
            {k: 'f', t: 'texte', l: 'La mariée', max: 80, ph: 'Ex. Marie MAZAUD'},
            {k: 'an', t: 'annee', l: 'Année du mariage', min: 1500, max: 1974},
            {k: 'g', t: 'nombre', l: 'Générations connues de son côté à lui', min: 0, max: 3, def: 0, si: x => x.sorte !== 'bans'},
            {k: 'd', t: 'nombre', l: 'Générations connues de son côté à elle', min: 0, max: 3, def: 0, si: x => x.sorte !== 'bans'},
        ],
        exemple: () => ({sorte: 'parente', deg: '4-4', h: 'Jean MAZAUD', f: 'Marie MAZAUD', an: 1768, g: 2, d: 1}),
        exempleCtx: () => ({personne: {id: 0, first: 'Jean', last: 'MAZAUD', gender: 'male'}, conjoint: {first: 'Marie', last: 'MAZAUD', gender: 'female'}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => {
            const P = ctx.personne; if (!P) return {}; const x = ctx.conjoint || P.conjoints?.[0], lui = P.gender !== 'female', connu = (p, pere, mere, grands) => (arr(grands).length ? 2 : pere || mere ? 1 : 0);
            const moi = prenomNom(P), o = {}; o[lui ? 'h' : 'f'] = moi; if (x) o[lui ? 'f' : 'h'] = prenomNom(x); o[lui ? 'g' : 'd'] = connu(P, ctx.pere, ctx.mere, P.grands);
            const y = ctx.conjoint ? 0 : x?.union?.y; if (y) o.an = y; return o;
        },
        registre: (v, ctx) => {
            const [h, f] = deux(v), y = v.an ? String(v.an) : '?';
            const quoi = v.sorte === 'bans' ? T('dispense d’un ban') : v.sorte === 'alliance' ? T('dispense du {d} d’alliance', {d: nomDegre(v.deg)}) : (v.deg2 ? T('dispense du {d} de parenté, et du {e}', {d: nomDegre(v.deg), e: nomDegre(v.deg2)}) : T('dispense du {d} de parenté', {d: nomDegre(v.deg)}));
            return {titre: T('Acte de mariage de {y}', {y}), texte: T('Ont reçu la bénédiction nuptiale {h} et {f}, après [[{q}]].', {h: h || '…', f: f || '…', q: quoi})};
        },
        dessin: (v, ctx) => (v.sorte !== 'parente' ? null : [arbreDisp(v, ctx, v.deg), ...(ctx.R.double && v.deg2 ? [arbreDisp(v, ctx, v.deg2)] : [])]),
        lire(v, ctx) {
            const R = ctx.R, [h, f] = deux(v), l = [], y = v.an, qui = h && f ? T('{h} et {f}', {h, f}) : h || f || ctx.nom;
            if (y && (y < 1500 || y > 1974)) l.push(C('att', 'an', T('Cette année est hors période'), T('Relis l’année du mariage.')));
            if (v.sorte === 'bans') {
                l.push(C('sur', 'bans', T('Aucune parenté à chercher'), T('Une dispense de bans porte sur l’annonce du mariage, pas sur les époux.'), {preuve: T('« dispense de bans »')}));
                return {conclusions: l, phrase: y ? T('{q} se marient en {y} avec une dispense de bans.', {q: qui, y: String(y)}) : ''};
            }
            const [a, b] = cotes(v.deg);
            if (v.sorte === 'alliance') {
                l.push(C('voir', 'alliance', T('Une alliance, pas un même sang'), T('L’un des deux a déjà été marié, ou a un proche marié, dans la famille de l’autre. Cherche ce premier mariage.'), {preuve: T('« dispense d’alliance »'), actions: [{a: 'piste', t: T('Le premier mariage qui lie les deux familles'), p: y ? T('Les mariages des deux familles avant {y}.', {y: String(y)}) : T('Les mariages des deux familles.')}, ...(R.eveche ? [pisteEveche(y)] : [])]}));
                if (R.alliance) l.push(C('voir', 'parrains', T('Regarde aussi les parrains'), T('Les parrains des enfants de ce couple et du premier mariage disent souvent qui est parent de qui.'), {actions: [{a: 'lire', cle: 'temoins', t: T('Lire les témoins du mariage'), v: {}}]}));
                return {conclusions: l, phrase: y ? T('{q} se marient en {y} avec une dispense d’alliance.', {q: qui, y: String(y)}) : T('{q} se marient avec une dispense d’alliance.', {q: qui})};
            }
            const compte = R.compte, civil = a + b;
            l.push(C('prob', 'couple', a === b ? T('Ils ont en commun {x}', {x: T(AIEUX[a])}) : T('Leurs branches n’ont pas la même longueur'),
                a === b ? (compte === 'eglise' ? T('{n}e degré pour l’Église.', {n: a}) : compte === 'loi' ? T('{n}e degré pour la loi.', {n: civil}) : T('{n}e degré pour l’Église, {m}e pour la loi. L’app ne mélange pas les deux.', {n: a, m: civil}))
                    : compte === 'eglise' ? T('{a} générations d’un côté, {b} de l’autre.', {a: Math.min(a, b), b: Math.max(a, b)}) : T('{a} générations d’un côté, {b} de l’autre : {n}e degré pour la loi.', {a: Math.min(a, b), b: Math.max(a, b), n: civil}),
                {preuve: T('« dispense du {d} »', {d: nomDegre(v.deg)})}));
            const g = Math.max(0, Math.min(Number(v.g) || 0, a - 1)), d = Math.max(0, Math.min(Number(v.d) || 0, b - 1)), reste = a - 1 - g + b - 1 - d;
            const prem = arr(R.noms).map(x => String(x.n || '').trim().toUpperCase()).filter(Boolean), fh = fam(h), ff = fam(f); if (fh && fh === ff && !prem.includes(fh)) prem.unshift(fh);
            if (reste) l.push(C('voir', 'cases', plural(reste, 'case à trouver', 'cases à trouver'), [T('À cette hauteur, un côté a {a} couples d’ancêtres et l’autre {b}. Compare-les.', {a: 2 ** (a - 1), b: 2 ** (b - 1)}), prem.length ? T('Commence par les {n}.', {n: et(prem)}) : ''].filter(Boolean).join(' '),
                {actions: [{a: 'piste', t: T('Le couple commun de {q}', {q: qui}), p: T('Les parents, puis les grands-parents des deux époux, jusqu’au {d}.', {d: nomDegre(v.deg)})}]}));
            else l.push(C('sur', 'cases', T('Les deux branches sont complètes'), T('Compare les deux derniers couples : c’est le même, ou une fiche est fausse. « Comparer avec mon arbre » le fait, plus bas.')));
            if (R.double && v.deg2) l.push(C('voir', 'deux', T('Deux parentés à la fois'), T('Il y a deux couples communs à trouver : un dessin pour chacun.'), {preuve: T('« et du {d} »', {d: nomDegre(v.deg2)})}));
            if (R.eveche) l.push(C('voir', 'eveche', T('La demande de dispense'), T('Elle décrivait la parenté. Cherche aux archives de l’évêché, ou en série G pour avant la Révolution.'), {actions: [pisteEveche(y)]}));
            if (y >= 1789 && y <= 1862) l.push(C('voir', 'bb15', T('Les dispenses aux Archives nationales'), T('Pour les dispenses civiles de 1789 à 1862, regarde la série BB/15.'), {actions: [{a: 'piste', t: T('La dispense aux Archives nationales, BB/15'), p: T('Dossiers de dispenses de mariage, série BB/15, vers {y}.', {y: String(y)})}]}));
            const gens = a === b ? T('{n} générations plus haut', {n: a}) : T('{a} et {b} générations plus haut', {a: Math.min(a, b), b: Math.max(a, b)});
            return {conclusions: l, phrase: y ? T('{q} se marient en {y} avec une dispense : ils descendent d’un même couple, {g}.', {q: qui, y: String(y), g: gens}) : T('{q} se marient avec une dispense : ils descendent d’un même couple, {g}.', {q: qui, g: gens})};
        },
        sources: [{t: 'Code civil de 1804, article 738 : le degré de la loi', url: CODE, sur: true}, {t: 'Archives nationales, dispenses pour mariage (BB/15)', sur: true}],
        deja: [{t: '🔗 Fallait-il une dispense ?', p: 'fait le chemin inverse : deux fiches, et le degré', aller: {outil: 'dispense'}}],
        reglages: [
            {k: 'compte', t: 'choix', l: 'Compter comme', def: 'deux', choix: [['deux', 'les deux', '✓ rien n’est confondu · ✗ deux nombres à lire'], ['eglise', 'l’Église', '✓ comme sur l’acte · ✗ pas le compte de la loi'], ['loi', 'la loi', '✓ comme les successions · ✗ pas le mot de l’acte']]},
            {k: 'montrer', t: 'choix', l: 'Les branches montrées', def: 'toutes', choix: [['toutes', 'toutes les cases', '✓ on voit tout le chemin · ✗ dessin haut'], ['trouver', 'seulement à trouver', '✓ la liste de travail · ✗ le connu ne se voit plus']]},
            {k: 'noms', t: 'lignes', l: 'Noms à essayer en premier', def: [], max: 8, ajout: '＋ Un nom', cols: [{k: 'n', t: 'texte', l: 'Nom de famille', max: 60}]},
            {k: 'couleur', t: 'choix', l: 'Les cases à trouver', def: 'voir', choix: [['voir', 'en pointillé', '✓ se lit comme un trou · ✗ discret'], ['prob', 'en bleu clair', '✓ se voit de loin · ✗ ressemble à « probable »'], ['exclu', 'rayées', '✓ très visibles · ✗ chargé']]},
            {k: 'alliance', t: 'case', l: 'Montrer les dispenses pour une alliance et les parrains', def: true},
            {k: 'double', t: 'case', l: 'Deux parentés à la fois : deux dessins', def: true},
            {k: 'eveche', t: 'case', l: 'Préparer la recherche à l’évêché (série G)', def: true},
        ],
        enplus: [
            {k: 'comparer', i: '🌳', t: 'Comparer avec mon arbre', si: v => v.sorte === 'parente', faire: async (v, ctx, api) => {
                const [h, f] = deux(v), [a, b] = cotes(v.deg); if (!h || !f) return {titre: T('Mon arbre'), vide: T('Écris les deux noms.')};
                const r = await api.demander('branches', {h, f, a, b});
                if (!r?.h || !r?.f) return {titre: T('Mon arbre'), vide: T('Je ne trouve pas les deux époux dans ta base (personnes décédées).')};
                return {titre: T('Ce que ton arbre sait déjà'), lignes: [...arr(r.commun).map(x => ({t: T('En commun : {n}', {n: x.nom}), p: T('{a} générations au-dessus de lui, {b} au-dessus d’elle.', {a: x.a, b: x.b}), person_id: x.person_id, degre: x.a === a && x.b === b ? 'sur' : 'att'})),
                    {t: T('Ancêtres connus de {n}', {n: h}), p: T('{a} sur {b} au dernier étage.', {a: r.h.n, b: 2 ** a}), person_id: r.h.id, degre: 'voir'}, {t: T('Ancêtres connus de {n}', {n: f}), p: T('{a} sur {b} au dernier étage.', {a: r.f.n, b: 2 ** b}), person_id: r.f.id, degre: 'voir'}]};
            }},
        ],
        revue: {t: 'Les couples dont l’acte de mariage parle d’une dispense', aide: 'Avec ou sans le couple commun dans ton arbre.'},
    });
    function pisteEveche(y) { return {a: 'piste', t: T('La demande de dispense à l’évêché'), p: y ? T('Archives diocésaines ou série G, vers {y}.', {y: String(y)}) : T('Archives diocésaines ou série G.')}; }

    /* ═════════ 21. 💍 le dossier du mariage ═════════ */
    const PIECES = [['nais', 'Copie de son acte de naissance'], ['noto', 'Ou un acte de notoriété, s’il manque'], ['cons', 'Consentement des parents'], ['dec', 'Acte de décès de son père'], ['pub', 'Certificat de publication des bans']];
    const autres = R => arr(R?.pieces).filter(x => String(x?.p || '').trim()).slice(0, 10);
    const DEPARTS = 'Hautes-Pyrénées (2 E 5), Var (8 E), Seine-et-Marne (7 E), Rhône';
    function pieces(v, ctx) {
        const R = ctx.R || {}, A = autres(R), com = String(v.com || '').trim(), pubc = String(v.pubc || '').trim(), jour = String(v.jour || '').trim() || (v.an ? String(v.an) : ''), o = [];
        const vu = k => !!v[k];
        if (vu('nais') && !v.noto) o.push(['nais', T('Acte de naissance'), [ctx.nom, com, jour].filter(Boolean).join(', ')]);
        if (vu('noto')) o.push(['noto', T('Acte de notoriété'), T('sept témoins, devant le juge de paix')]);
        if (vu('cons')) o.push(['cons', T('Consentement'), String(v.qui || '').trim() || '?']);
        if (vu('dec')) o.push(['dec', T('Acte de décès'), [String(v.pere || '').trim() || T('son père'), String(v.pdate || '').trim()].filter(Boolean).join(', ')]);
        if (vu('pub')) o.push(['pub', T('Certificat de publication'), pubc ? T('commune de {c}, sans opposition', {c: pubc}) : '?']);
        A.forEach((x, i) => { if (vu(`x${i}`)) o.push([`x${i}`, x.p, String(x.c || '')]); });
        return o;
    }
    function lettreMariage(v, ctx) {
        const nom = ctx.nom, y = v.mar ? String(v.mar) : '?', lieu = ctx.lieu?.n || '?', cote = String(v.cote_d || ctx.src?.cote || '').trim();
        return T('Madame, Monsieur,\nJe cherche le dossier des pièces du mariage de {nom}, célébré à {lieu} en {y}. {cote}Ces pièces sont gardées avec le double du registre. Pourriez-vous me dire si ce dossier est conservé, et comment le consulter ou en recevoir une copie ?\nJe vous remercie.', {nom, lieu, y, cote: cote ? T('Cote : {c}.', {c: cote}) + ' ' : ''});
    }
    const courrierMariage = (v, ctx) => K.courrier(() => ({aqui: T('Archives départementales'), objet: T('Dossier du mariage de {nom}', {nom: ctx.nom}), lettre: lettreMariage(v, ctx)}));

    K.ajouter({
        cle: 'mariage', n: 21, ico: '💍', titre: 'Le dossier du mariage', famille: 'actes',
        aide: 'Les papiers donnés par les époux sont gardés avec le double du registre. Coche les pièces du dossier.',
        plus: 'la commune et le jour de naissance d’un coup, même pour qui venait de loin', moins: 'beaucoup de dossiers ont disparu, et peu sont en ligne',
        pour: ['personne', 'couple'], annees: [1804, 1920], mots: 'pièces annexes naissance notoriété consentement bans greffe',
        champs: (v, ctx) => [
            ...PIECES.map(([k, l]) => ({k, t: 'case', l})),
            ...autres(ctx?.R).map((x, i) => ({k: `x${i}`, t: 'case', l: x.p})),
            {k: 'com', t: 'texte', l: 'Commune de naissance écrite', max: 80, ph: 'Ex. La Vergne'},
            {k: 'jour', t: 'date', l: 'Jour de naissance écrit', ph: 'Ex. 3 mai 1802'},
            {k: 'an', t: 'annee', l: 'Ou son année de naissance', min: 1700, max: 1910},
            {k: 'mar', t: 'annee', l: 'Année du mariage', min: 1793, max: 1974},
            {k: 'qui', t: 'texte', l: 'Qui consent ?', max: 160, si: x => x.cons, ph: 'Ex. sa mère et son grand-père paternel'},
            {k: 'pere', t: 'texte', l: 'Nom du père', max: 80, si: x => x.dec},
            {k: 'pdate', t: 'date', l: 'Date de son décès', si: x => x.dec},
            {k: 'pubc', t: 'texte', l: 'Bans publiés à', max: 80, si: x => x.pub},
            {k: 'cote_d', t: 'texte', l: 'Cote du dossier', max: 60, plus: true},
        ],
        exemple: () => ({nais: true, noto: false, cons: true, dec: true, pub: true, com: 'La Vergne', jour: '3 mai 1802', an: 1802, mar: 1828, qui: 'sa mère et son grand-père paternel', pere: 'Louis LACOMBE', pdate: '9 mars 1819', pubc: 'Bourgneuf'}),
        exempleCtx: () => ({personne: {id: 0, first: 'Jean', last: 'LACOMBE', gender: 'male'}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => {
            const P = ctx.personne; if (!P) return {}; const o = {}, u = P.conjoints?.map(c => c.union.y).filter(y => y >= 1804).sort()[0]; if (u) o.mar = u;
            if (P.naissance.lieu) o.com = P.naissance.lieu; if (P.naissance.y) o.an = P.naissance.y; if (/^\d/.test(P.naissance.date) && /[a-zé]/i.test(P.naissance.date)) o.jour = P.naissance.date;
            const p = ctx.pere; if (p) { o.pere = prenomNom(p); if (p.deces.y && u && p.deces.y < u) { o.dec = true; o.pdate = p.deces.date; } } return o;
        },
        registre: (v, ctx) => { const P = pieces(v, ctx); return {titre: T('Le dossier du mariage de {nom}', {nom: ctx.nom}), cols: [[T('La pièce'), 190], [T('Ce qu’elle dit'), 350]], lignes: P.length ? P.map(p => [p[1], p[2]]) : [[T('(dossier vide)'), '']], hl: []}; },
        lire(v, ctx) {
            const R = ctx.R, nom = ctx.nom, P = ctx.personne, l = [], com = String(v.com || '').trim(), pubc = String(v.pubc || '').trim(), jour = String(v.jour || '').trim(), L = pieces(v, ctx);
            const d = date(jour), dj = d ? (d.d ? dit(d) : d.label || String(d.y)) : v.an ? String(v.an) : '', veut = k => arr(R.ajouter).includes(k), y = v.mar;
            const note = (t, p) => (R.ranger ? [{a: 'note', t, p}] : []);
            const depuis = Number(R.depuis) || 1804;
            if (y && y < depuis) l.push(C('att', 'periode', T('Avant {a}, pas de dossier attendu', {a: depuis}), T('Le mariage est en {y}. Relis l’année, ou change l’année de départ dans les réglages.', {y: String(y)})));
            if (jour && !d) l.push(C('att', 'jour', T('Je ne lis pas la date « {d} »', {d: jour}), K.pasDate(jour)));
            const ne = d?.y || v.an || 0;
            if (ne && y && (y - ne < 15 || y - ne > 90)) l.push(C('att', 'age', T('{n} ans au mariage : impossible ?', {n: y - ne}), T('Relis l’année de naissance ou celle du mariage.')));
            if (ne && P?.naissance.y && Math.abs(P.naissance.y - ne) > 1) l.push(C('att', 'fiche', T('Sa fiche dit : né en {a}', {a: String(P.naissance.y)}), T('Le dossier dit {b}. L’un des deux est à vérifier.', {b: String(ne)}), {actions: [{a: 'question', t: T('Deux années de naissance pour {nom}', {nom}), p: T('La fiche : {a}. Le dossier de mariage : {b}.', {a: String(P.naissance.y), b: String(ne)})}]}));
            const dateEvt = d ? jour : v.an ? String(v.an) : '';
            if (v.noto) {
                l.push(C('sur', 'naissance', T('Son acte de naissance n’a pas pu être fourni'), T('Sept témoins, parents ou non, disent ses noms, son métier, ses parents, son lieu et l’année de sa naissance, et pourquoi l’acte manque.'), {preuve: T('acte de notoriété'), actions: veut('naissance') && dateEvt && !P?.naissance.y ? [{a: 'evt', qui: 'moi', tag: 'BIRT', date: K.dateVers(d?.y || v.an), t: T('Naissance'), p: T('D’après un acte de notoriété.')}] : [{a: 'evt', qui: 'moi', tag: 'EVEN', date: y ? String(y) : '', t: T('Acte de notoriété'), p: T('Dossier du mariage de {nom}.', {nom})}]}));
                l.push(C('voir', 'raison', T('La raison est écrite'), T('Registre brûlé, perdu, ou commune trop loin : elle te dit s’il faut encore chercher.'), {actions: [{a: 'lire', cle: 'copies', t: T('L’acte perdu a des copies'), v: {}}]}));
                if (v.nais) l.push(C('att', 'deux', T('Acte de naissance et notoriété'), T('La notoriété remplace l’acte manquant. Vérifie que les deux sont bien là.')));
            } else if (v.nais) l.push(C('sur', 'naissance', com || dj ? T('{ne} {o}', {ne: selon(P, T('Né'), T('Née'), T('Né(e)')), o: [com ? T('à {c}', {c: com}) : '', dj ? (d?.d ? T('le {d}', {d: dj}) : T('en {y}', {y: dj})) : ''].filter(Boolean).join(', ')}) : T('La copie de son acte est là'),
                T('La copie de son acte est dans le dossier : la commune et le jour sont trouvés d’un coup.'), {preuve: T('copie de l’acte de naissance'), actions: [...(veut('naissance') && dateEvt ? [{a: 'evt', qui: 'moi', tag: 'BIRT', date: dateEvt, t: T('Naissance'), p: T('D’après la copie jointe au dossier de son mariage.')}] : []),
                    ...(com ? [{a: 'regarde', acte: 'birth', q: com, y1: ne || undefined, y2: ne || undefined}] : [])]}));
            if (v.cons) l.push(C('sur', 'consent', T('Ceux qui consentent sont en vie'), v.qui ? T('{q} : l’acte les nomme, avec leur métier, leur commune et leur degré de parenté.', {q: String(v.qui).trim()}) : T('L’acte nomme ceux qui consentent, avec leur métier, leur commune et leur degré de parenté.'), {preuve: T('acte de consentement'), actions: [...note(T('Consentement au mariage'), String(v.qui || '').trim() || T('Dossier du mariage de {nom}.', {nom})), {a: 'lire', cle: 'feu', t: T('Qui vit encore : « feu », présent, consentant'), v: {}}]}));
            if (v.dec) {
                const pd = date(v.pdate), pere = String(v.pere || '').trim() || prenomNom(ctx.pere) || T('son père');
                if (v.pdate && !pd) l.push(C('att', 'pdate', T('Je ne lis pas la date « {d} »', {d: v.pdate}), K.pasDate(v.pdate)));
                else if (pd && y && pd.y > y) l.push(C('att', 'pdate', T('Le père meurt après le mariage ?'), T('Un acte de décès du dossier est forcément plus ancien. Relis les deux années.')));
                l.push(C('sur', 'pere', T('Son père est mort avant'), pd ? T('La copie de l’acte de décès s’y trouve souvent. Ici : {n}, le {d}.', {n: pere, d: dit(pd)}) : T('La copie de l’acte de décès s’y trouve souvent.'), {preuve: T('acte de décès du père'), actions: veut('deces') && !ctx.pere?.deces.y && (pd || y) ? [{a: 'evt', qui: 'pere', tag: 'DEAT', date: pd ? String(v.pdate) : K.dateAvant(y + 1), n: pere, p: T('D’après le dossier du mariage de {nom}.', {nom})}] : note(T('Acte de décès du père'), pere)}));
            }
            if (v.pub) l.push(C('prob', 'domicile', pubc ? T('Un domicile à {c}', {c: pubc}) : T('Un autre domicile'), T('Les bans se publiaient dans chaque domicile. Pour se marier dans une commune, il fallait y habiter depuis six mois.'), {preuve: T('certificat de publication'), actions: pubc ? [...(veut('residence') && y ? [{a: 'evt', qui: 'moi', tag: 'RESI', date: String(y), t: T('Domicile'), p: T('Bans publiés à {c}.', {c: pubc})}] : []), {a: 'regarde', acte: 'census', q: pubc, y1: y || undefined, y2: y || undefined}] : []}));
            for (const p of L.filter(x => /^x\d+$/.test(x[0]))) l.push(C('voir', `plus-${p[0]}`, p[1], p[2] || T('Une pièce à toi.'), {actions: note(p[1], p[2] || T('Dossier du mariage de {nom}.', {nom}))}));
            if (!L.length) l.push(C('voir', 'vide', T('Coche une pièce'), T('Le dossier est rarement complet : chaque feuille compte.')));
            l.push(C('voir', 'ou', T('Où est ce dossier ?'), T('Avec le double du registre, au greffe du tribunal, puis aux Archives départementales. La liste officielle nomme quelques départements qui l’ont : {l}.', {l: DEPARTS}), {actions: [{a: 'piste', t: T('Le dossier du mariage de {nom}', {nom}), p: y ? T('Pièces annexes des mariages de {y}, aux Archives départementales.', {y: String(y)}) : T('Pièces annexes des mariages, aux Archives départementales.')}, ...(R.demande ? [courrierMariage(v, ctx)] : [])]}));
            let phrase = '';
            if (L.length) {
                const lieu = v.noto ? T('n’a pas pu fournir son acte de naissance') : v.nais && (com || dj) ? T('{ne} {o}', {ne: selon(P, T('est né'), T('est née'), T('est né(e)')), o: [com ? T('à {c}', {c: com}) : '', dj ? (d?.d ? T('le {d}', {d: dj}) : T('en {y}', {y: dj})) : ''].filter(Boolean).join(' ')}) : T('a réuni les pièces demandées');
                phrase = T('D’après le dossier de son mariage, {nom} {s}.', {nom, s: lieu});
                const pd = date(v.pdate); if (v.dec && pd) phrase += ' ' + T('Son père est mort le {d}.', {d: dit(pd)});
            }
            return {conclusions: l, phrase};
        },
        sources: [{t: 'Code civil de 1804, articles 40 à 82', url: CODE, sur: true}, {t: 'Liste officielle des inventaires d’archives départementales', url: INVENTAIRES, sur: true}],
        deja: [{t: '🔗 Actes jumeaux', p: 'bans et mariage rapprochés', aller: {outil: 'actes-jumeaux'}}, {t: '📄 L’évènement « Acte de notoriété » de la fiche', p: 'pour ranger un acte de notoriété', aller: {bloc: 'evenements'}}],
        reglages: [
            {k: 'pieces', t: 'lignes', l: 'Tes propres pièces', def: [], max: 10, ajout: '＋ Une pièce', aide: 'Ex. certificat militaire, permission, divorce.', cols: [{k: 'p', t: 'texte', l: 'La pièce', max: 60}, {k: 'c', t: 'texte', l: 'Ce qu’elle dit', max: 200}]},
            {k: 'ajouter', t: 'cases', l: 'Ce que l’app propose d’écrire', def: ['naissance', 'deces', 'residence'], choix: [['naissance', 'la naissance', '✓ le jour et la commune · ✗ à vérifier sur la copie'], ['deces', 'le décès du père', '✓ une date trouvée · ✗ à vérifier'], ['residence', 'l’autre domicile', '✓ une piste de recensement · ✗ parfois bref']]},
            {k: 'depuis', t: 'nombre', l: 'Année à partir de laquelle ton département garde ces dossiers', def: 1804, min: 1793, max: 1950, regle: true},
            {k: 'demande', t: 'case', l: 'Une demande toute prête, avec la cote du dossier', def: true},
            {k: 'ranger', t: 'case', l: 'Ranger chaque pièce comme une vraie source', def: true},
        ],
        enplus: [{k: 'demande', i: '✉️', t: 'La demande au service, déjà remplie', faire: async (v, ctx, api) => { await api.action(courrierMariage(v, ctx)); }}],
        revue: {t: 'Les mariages après 1804 dont un époux n’a pas d’acte de naissance', aide: 'Son dossier de mariage en contenait une copie, ou un acte de notoriété.'},
    });

    /* ═════════ 22. 👥 les témoins disent leur parenté ═════════ */
    const LIEN_T = [['op', 'oncle paternel'], ['om', 'oncle maternel'], ['fr', 'frère'], ['bf', 'beau-frère'], ['cg', 'cousin germain'], ['am', 'ni parent ni allié']];
    const motsT = R => arr(R?.mots).filter(x => String(x?.m || '').trim()).slice(0, 10);
    const choixT = R => [...LIEN_T, ...(R?.bretagne === false ? [] : [['ob', 'oncle à la mode de Bretagne']]), ...motsT(R).map((x, i) => [`x${i}`, x.m])];
    const nomT = (k, R) => { const x = choixT(R).find(a => a[0] === k); return x ? (/^x/.test(k) ? x[1] : T(x[1])) : ''; };
    const temoins = v => arr(v.tem).map((t, i) => ({id: t.id || i + 1, n: String(t.nom || '').trim(), l: t.lien || 'am', c: t.cote === 'epouse' ? 'epouse' : 'epoux'}));
    const ditLien = (t, R) => (t.l === 'am' ? nomT('am', R) : t.c === 'epouse' ? T('{l} de l’épouse', {l: nomT(t.l, R)}) : T('{l} de l’époux', {l: nomT(t.l, R)}));
    const epoux = v => [String(v.lui || '').trim(), String(v.elle || '').trim()];
    const cotesT = (v, ctx) => {
        const R = ctx.R, [h, f] = epoux(v), L = temoins(v).filter(t => t.n), cas = t => ({t: t.n, p: ditLien(t, R), s: t.l === 'fr' || t.l === 'cg' ? 'sur' : 'prob'}), g = L.filter(t => t.l !== 'am' && t.c === 'epoux'), d = L.filter(t => t.l !== 'am' && t.c === 'epouse');
        const vide = [{t: T('personne'), s: 'voir'}], am = L.filter(t => t.l === 'am').map(t => ({t: t.n, p: ditLien(t, R), s: 'voir'}));
        return {forme: 'cotes', titre: T('Autour des mariés'), centre: {t: [h, f].filter(Boolean).join(' & ') || T('Les mariés'), p: v.an ? String(v.an) : '', s: 'moi'},
            gauche: {t: h ? T('Côté {n}', {n: h}) : T('Côté de l’époux'), l: [...(g.length ? g.map(cas) : vide), ...am.filter((_, i) => i % 2 === 0)]}, droite: {t: f ? T('Côté {n}', {n: f}) : T('Côté de l’épouse'), l: [...(d.length ? d.map(cas) : vide), ...am.filter((_, i) => i % 2 === 1)]}};
    };

    K.ajouter({
        cle: 'temoins', n: 22, ico: '👥', titre: 'Les témoins disent leur parenté', famille: 'actes',
        aide: 'Depuis 1804, l’acte de mariage dit si les témoins sont parents ou alliés, de quel côté et à quel degré.',
        plus: 'des oncles, des frères et des cousins trouvés dans des actes que tu as déjà', moins: '« ni parent ni allié » était parfois écrit par habitude',
        pour: ['couple', 'personne'], annees: [1804, 1920], mots: 'témoin parenté alliance oncle frère cousin mariage',
        champs: (v, ctx) => [
            {k: 'lui', t: 'texte', l: 'L’époux', max: 80, ph: 'Ex. Jean MAZAUD'},
            {k: 'elle', t: 'texte', l: 'L’épouse', max: 80, ph: 'Ex. Anne DURAND'},
            {k: 'an', t: 'annee', l: 'Année du mariage', min: 1793, max: 1974},
            {k: 'tem', t: 'lignes', l: 'Les témoins', ajout: '＋ Un témoin', max: 8, large: true, neuf: () => ({lien: 'am', cote: 'epoux'}), cols: [
                {k: 'nom', t: 'texte', l: 'Témoin', max: 80, ph: 'Ex. Pierre LACOMBE'},
                {k: 'lien', t: 'choix', l: 'Il se dit', def: 'am', choix: choixT(ctx?.R)},
                {k: 'cote', t: 'choix', l: 'De', def: 'epoux', choix: [['epoux', 'l’époux'], ['epouse', 'l’épouse']], si: x => x.lien !== 'am'},
            ]},
        ],
        exemple: () => ({lui: 'Jean MAZAUD', elle: 'Anne DURAND', an: 1828, tem: [['Pierre LACOMBE', 'om', 'epoux'], ['Léonard MAZAUD', 'fr', 'epoux'], ['Louis VALOMBRE', 'bf', 'epouse'], ['Antoine DURAND', 'am', 'epoux']].map(([nom, lien, cote]) => ({nom, lien, cote}))}),
        exempleCtx: () => ({personne: {id: 0, first: 'Jean', last: 'MAZAUD', gender: 'male'}, conjoint: {first: 'Anne', last: 'DURAND', gender: 'female'}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => {
            const P = ctx.personne; if (!P) return {}; const x = ctx.conjoint || P.conjoints?.[0], lui = P.gender !== 'female', o = {[lui ? 'lui' : 'elle']: prenomNom(P)}; if (x) o[lui ? 'elle' : 'lui'] = prenomNom(x);
            const y = P.conjoints?.map(c => c.union.y).filter(y => y >= 1804)[0]; if (y) o.an = y; return o;
        },
        registre: (v, ctx) => {
            const [h, f] = epoux(v), L = temoins(v).filter(t => t.n).map(t => `${t.n}, [[${ditLien(t, ctx.R)}]]`).join(' ; ') || '…';
            return {titre: v.an ? T('Acte de mariage de {y}', {y: String(v.an)}) : T('Acte de mariage'), texte: T('Ont comparu {h} et {f}… en présence de {l}, témoins, qui ont signé avec nous.', {h: h || '…', f: f || '…', l: L})};
        },
        dessin: (v, ctx) => (ctx.R.dessin && temoins(v).some(t => t.n) ? cotesT(v, ctx) : null),
        lire(v, ctx) {
            const R = ctx.R, [h, f] = epoux(v), L = temoins(v).filter(t => t.n), l = [], y = v.an, fh = fam(h), ff = fam(f);
            if (!L.length) return {conclusions: [C('voir', 'vide', T('Recopie les témoins'), T('Leur nom et ce que l’acte dit d’eux : parent, allié, de quel côté.'))], phrase: ''};
            if (y && y < 1804) l.push(C('att', 'an', T('Avant 1804, rien ne l’imposait'), T('Le Code civil demande cette mention depuis 1804. Relis l’année.')));
            if (L.length > 4) l.push(C('att', 'nombre', T('Plus de quatre témoins'), T('L’acte civil de mariage en demandait quatre. Vérifie s’il s’agit de signatures en plus.')));
            const vus = new Set();
            for (const t of L) {
                const N = t.n, epx = t.c === 'epouse' ? f : h, fe = t.c === 'epouse' ? ff : fh, ft = fam(N), meme = !!fe && fe === ft, id = `t-${t.id}`, o = K.nom(N), P = ctx.personne;
                const add = (deg, titre, ph, actions) => l.push(C(deg, id, titre, ph, {preuve: T('« {name} »', {name: `${N}, ${ditLien(t, R)}`}), ...(actions ? {actions} : {})}));
                const fiche = (de, lien) => personneNeuve(N, 'male', de, lien);
                const estMoi = !!P && memeNom(P.n, epx);
                if (vus.has(cle(N))) add('att', T('{n} est noté deux fois', {n: N}), T('Deux témoins du même nom : père et fils, ou une ligne recopiée deux fois.'));
                vus.add(cle(N));
                if (t.l === 'om') add('prob', ft ? T('La mère {d} est peut-être née {f}', {d: deQui(epx, t.c), f: ft}) : T('{n}, oncle maternel', {n: N}), T('{n} est son frère, ou le mari d’une de ses sœurs. Regarde l’acte : le nom de la mère y est aussi.', {n: N}), [{a: 'question', t: T('La mère est-elle née {f} ?', {f: ft || '?'}), p: T('{n} est dit oncle maternel.', {n: N})}]);
                else if (t.l === 'op') add('prob', meme ? T('{n} : un frère du père', {n: N}) : T('{n} : sans doute le mari d’une tante', {n: N}), meme ? T('Même nom : une fiche à ajouter à la fratrie du père.') : T('Il ne porte pas le même nom : c’est sans doute le mari d’une sœur du père.'), meme ? [fiche(0, 'child')] : undefined);
                else if (t.l === 'fr') add('sur', t.c === 'epouse' ? T('{n}, un frère de l’épouse', {n: N}) : T('{n}, un frère de l’époux', {n: N}), T('Avec son âge, son métier et sa commune : la fratrie se complète.'), [fiche(estMoi && P.gender ? idDe(ctx.pere) : 0, 'child')]);
                else if (t.l === 'bf') add('prob', t.c === 'epouse' ? T('Une sœur de l’épouse a sans doute épousé {n}', {n: N}) : T('Une sœur de l’époux a sans doute épousé {n}', {n: N}), T('Ou bien il a un lien par son frère. Un second mariage à chercher avant celui-ci.'), [{a: 'piste', t: T('Le mariage de {n}', {n: N}), p: y ? T('Avec une sœur d’un des mariés, avant {y}.', {y: String(y)}) : T('Avec une sœur d’un des mariés.')}]);
                else if (t.l === 'cg') add('sur', T('{n} a les mêmes grands-parents', {n: N}), t.c === 'epouse' ? T('Un frère ou une sœur du père, ou de la mère, de l’épouse est son parent.') : T('Un frère ou une sœur du père, ou de la mère, de l’époux est son parent.'), [{a: 'piste', t: T('Les parents de {n}', {n: N}), p: T('Son père ou sa mère est frère ou sœur d’un parent des mariés.')}]);
                else if (t.l === 'ob') add('prob', T('{n}, oncle à la mode de Bretagne', {n: N}), T('En général un cousin germain du père ou de la mère : ses grands-parents sont des arrière-grands-parents de l’un des mariés.'));
                else if (t.l !== 'am') add('voir', T('{n} : {l}', {n: N, l: nomT(t.l, R)}), T('Ton mot : regarde quel parent il désigne.'));
            }
            const amis = L.filter(t => t.l === 'am');
            if (amis.length) l.push(C('voir', 'amis', T('Des amis, des voisins, des collègues'), T('{l} : le métier et l’adresse sont écrits. « Les témoins qui reviennent », plus bas, les cherche dans tes autres actes.', {l: et(amis.map(t => t.n))}), {actions: R.habitues ? [{a: 'note', t: T('Témoins sans parenté'), p: et(amis.map(t => t.n))}] : []}));
            const meme = L.filter(t => t.l === 'am' && fam(t.n) && (fam(t.n) === fh || fam(t.n) === ff));
            if (meme.length) l.push(C('voir', 'memes', T('Même nom qu’un des mariés'), T('{l} : « ni parent ni allié » était parfois écrit par habitude. À vérifier.', {l: et(meme.map(t => t.n))})));
            const par = L.filter(t => t.l !== 'am');
            const liste = et(par.map(t => (R.phrase === 'noms' ? t.n : T('{n} ({l})', {n: t.n, l: ditLien(t, R)})))), mar = h && f ? T('Au mariage de {h} et {f}', {h, f}) : T('À ce mariage');
            const phrase = !par.length ? T('{m}, aucun témoin ne se dit parent.', {m: mar}) : R.phrase === 'noms' ? (par.length > 1 ? T('{m}, des parents sont témoins : {l}.', {m: mar, l: liste}) : T('{m}, un parent est témoin : {l}.', {m: mar, l: liste})) : par.length > 1 ? T('{m}, {l} sont témoins.', {m: mar, l: liste}) : T('{m}, {l} est témoin.', {m: mar, l: liste});
            return {conclusions: l, phrase};
        },
        sources: [{t: 'Code civil de 1804, articles 75 et 76 : les témoins et leur parenté', url: CODE, sur: true}, {t: 'Code civil de 1804, article 37 : des témoins hommes de 21 ans au moins', url: CODE, sur: true}],
        deja: [{t: 'Parrains et témoins de tes actes', p: 'déjà notés sur chaque acte', aller: {outil: 'temoins'}}],
        reglages: [
            {k: 'bretagne', t: 'case', l: 'Reconnaître « oncle à la mode de Bretagne »', def: true},
            {k: 'mots', t: 'lignes', l: 'Tes mots à toi', def: [], max: 10, ajout: '＋ Un mot', cols: [{k: 'm', t: 'texte', l: 'Lien écrit', max: 50}]},
            {k: 'phrase', t: 'choix', l: 'La phrase', def: 'liens', choix: [['liens', 'avec le lien de chacun', '✓ tout est dit · ✗ longue'], ['noms', 'les noms seulement', '✓ courte · ✗ le lien reste sur la fiche de lecture']]},
            {k: 'habitues', t: 'case', l: 'Mettre de côté ceux qui reviennent dans plusieurs actes', def: true},
            {k: 'seuil', t: 'nombre', l: 'À partir de combien d’actes « il revient »', def: 2, min: 2, max: 10},
            {k: 'dessin', t: 'case', l: 'Le dessin des deux côtés', def: true},
        ],
        enplus: [
            {k: 'habitues', i: '🔁', t: 'Les témoins qui reviennent', faire: async (v, ctx, api) => {
                const L = temoins(v).filter(t => t.n); if (!L.length) return {titre: T('Les témoins qui reviennent'), vide: T('Recopie d’abord les noms.')};
                const r = await api.demander('temoins_ailleurs', {noms: L.map(t => t.n)}), s = Math.max(2, Number(ctx.R.seuil) || 2), l = arr(r?.lignes), h = l.filter(x => x.n >= s), autres = l.filter(x => x.n < s);
                return {titre: T('Les témoins dans tes autres actes'), lignes: [...(ctx.R.habitues ? h : []).map(x => ({t: x.nom, p: plural(x.n, 'acte, sans doute un habitué.', 'actes, sans doute un habitué.'), person_id: x.person_id, degre: 'voir'})), ...(ctx.R.habitues ? autres : l).map(x => ({t: x.nom, p: plural(x.n, 'acte.', 'actes.'), person_id: x.person_id, degre: 'voir'}))], vide: T('Aucun de ces témoins n’est noté ailleurs.')};
            }},
            {k: 'diagramme', i: '🗺', t: 'Un diagramme « autour des mariés »', faire: async (v, ctx, api) => { if (!temoins(v).some(t => t.n)) return {titre: T('Autour des mariés'), vide: T('Recopie d’abord les noms.')}; api.diagramme(cotesT(v, ctx), T('Autour des mariés')); }},
        ],
        revue: {t: 'Tous tes mariages avec des témoins, relus d’un coup', aide: 'Les témoins qui portent le nom d’un des mariés sont à vérifier.'},
    });
    function deQui(epx, c) { return epx ? T('de {nom}', {nom: epx}) : c === 'epouse' ? T('de l’épouse') : T('de l’époux'); }

    /* ═════════ 27. 🎖 l'argent versé aux familles des soldats ═════════ */
    const QUI27 = [['pere', 'Le père'], ['mere', 'La mère, veuve'], ['mere2', 'La mère, son mari vit'], ['femme', 'L’épouse'], ['gp', 'Un grand-père'], ['orph', 'Des frères et sœurs orphelins']];
    const sommes = R => ({jeune: Number(R.s_jeune) || 60, age: Number(R.s_age) || 100, gp: Number(R.s_gp) || 60, femme: Number(R.s_femme) || 100, enfant: Number(R.s_enfant) || 100, orph: Number(R.s_orph) || 100});
    const annuel = v => { const m = Number(v.som) || 0; return v.periode === 'trim' ? m * 4 : m; };
    const fois = (m, u) => (m > 0 && u > 0 && m % u === 0 ? m / u : 0);
    const benef = (v, ctx) => String(v.nom_b || '').trim() || ctx.nom;

    K.ajouter({
        cle: 'secours', n: 27, ico: '🎖', titre: 'L’argent versé aux familles des soldats', famille: 'armee',
        aide: 'En 1794, l’État paie les parents, l’épouse et les enfants des soldats. L’app lit la somme à l’envers.',
        plus: 'le nombre de fils partis, ou d’enfants en vie, dans une seule somme', moins: 'aucun inventaire de la liste ne nomme ces registres : il faut demander',
        pour: ['personne', 'lieu'], annees: [1793, 1800], mots: 'secours an II défenseurs de la patrie soldat révolution veuve orphelins',
        champs: (v, ctx) => [
            {k: 'q', t: 'choix', l: 'Qui touche l’argent ?', def: 'pere', choix: QUI27},
            {k: 'som', t: 'nombre', l: 'La somme écrite', min: 0, max: 5000, unite: 'livres'},
            {k: 'periode', t: 'choix', l: 'Payée', def: ctx?.R?.periode === 'trim' ? 'trim' : 'an', choix: [['an', 'par an'], ['trim', 'par trois mois']]},
            {k: 'nom_b', t: 'texte', l: 'Le nom écrit', max: 100, ph: 'Ex. Pierre MAZAUD'},
            {k: 'soldat', t: 'personne', l: 'Le soldat, si tu le connais', plus: true},
            {k: 'regiment', t: 'texte', l: 'Son régiment ou son bataillon', max: 120, plus: true},
        ],
        exemple: () => ({q: 'pere', som: 120, nom_b: 'Pierre MAZAUD'}),
        exempleCtx: () => ({personne: {id: 0, first: 'Pierre', last: 'MAZAUD', gender: 'male'}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => {
            const P = ctx.personne; if (!P) return {}; const f = P.gender === 'female', fils = arr(P.enfants).some(e => e.gender === 'male' && e.naissance.y >= 1754 && e.naissance.y <= 1778), mari = arr(P.conjoints).some(c => c.naissance.y >= 1754 && c.naissance.y <= 1778);
            const o = {nom_b: prenomNom(P)}; if (fils) o.q = f ? 'mere' : 'pere'; else if (f && mari) o.q = 'femme'; return o;
        },
        registre: (v, ctx) => ({titre: T('Secours aux familles des défenseurs de la patrie'), texte: T('À [[{n}]], {q}, {p} : [[{m} livres]].', {n: benef(v, ctx), q: T((QUI27.find(x => x[0] === v.q) || QUI27[0])[1]).toLowerCase(), p: v.periode === 'trim' ? T('par trois mois') : T('par an'), m: v.som === '' || v.som == null ? '…' : nf(v.som)})}),
        dessin: (v, ctx) => {
            const S = sommes(ctx.R), m = annuel(v), q = v.q, u = q === 'pere' || q === 'mere' || q === 'mere2' ? S.age : q === 'femme' ? S.enfant : q === 'orph' ? S.orph : S.gp; if (!m) return null;
            return {forme: 'barres', titre: T('La somme par an, et la part de chacun'), l: [{t: T('Écrit'), v: m, vt: T('{m} livres', {m: nf(m)}), s: 'moi'}, {t: T('Une part de la loi'), v: u, vt: T('{m} livres', {m: nf(u)}), s: 'prob'}]};
        },
        lire(v, ctx) {
            const R = ctx.R, S = sommes(R), m = annuel(v), q = v.q, l = [], nom = benef(v, ctx), ecrit = v.som === '' || v.som == null ? 0 : Number(v.som);
            if (!ecrit) return {conclusions: [C('att', 'somme', T('Il manque la somme'), T('Écris la somme lue sur la page : elle dit qui est dans la famille.'))], phrase: ''};
            const pre = T('« {m} livres »', {m: nf(ecrit)}), P = ctx.personne;
            const col = () => l.push(C('att', 'somme', T('Cette somme ne colle pas'), q === 'gp' ? T('La loi donnait {n} livres par an à chaque grand-parent.', {n: S.gp}) : q === 'femme' ? T('La loi donnait {a} livres à l’épouse, et {b} par enfant jusqu’à douze ans.', {a: S.femme, b: S.enfant}) : q === 'orph' ? T('La loi donnait {n} livres à chaque orphelin jusqu’à douze ans.', {n: S.orph}) : q === 'mere' ? T('La loi donnait {n} livres par fils à une veuve. Un paiement partiel, pour quelques mois ?', {n: S.age}) : T('La loi donnait {a} ou {b} livres par fils. Un paiement partiel, pour quelques mois ?', {a: S.jeune, b: S.age}), {preuve: pre}));
            if (v.periode === 'trim') l.push(C('sur', 'trim', T('{m} livres par an', {m: nf(m)}), T('Les secours se payaient d’avance, par trimestre : quatre fois la somme écrite.'), {preuve: pre}));
            if (q === 'pere' || q === 'mere' || q === 'mere2') {
                const a = fois(m, S.jeune), b = fois(m, S.age), fem = q !== 'pere', veuve = q === 'mere', pa = veuve ? 0 : a, degAge = pa && b ? 'prob' : 'sur';
                const fils = n => plural(n, 'fils au service', 'fils au service');
                const enfants = () => (R.regiment ? [{a: 'piste', t: T('Les fils soldats de {n}', {n: nom}), p: T('Les hommes de la commune au service en 1794.')}] : []);
                if (b) l.push(C(degAge, 'agee', veuve ? T('Veuve : {f}', {f: fils(b)}) : fem ? T('Plus de soixante ans ou infirme : {f}', {f: fils(b)}) : T('Plus de soixante ans, infirme ou veuf : {f}', {f: fils(b)}), veuve ? T('{n} livres par fils pour une veuve : son mari est mort.', {n: S.age}) : T('{n} livres par fils. S’il s’agit de l’âge, la naissance est avant 1734.', {n: S.age}), {preuve: pre, actions: enfants()}));
                if (pa) l.push(C(b ? 'prob' : 'sur', 'jeune', T('Moins de soixante ans : {f}', {f: fils(pa)}), fem ? T('{n} livres par fils. Née après 1734.', {n: S.jeune}) : T('{n} livres par fils. Né après 1734.', {n: S.jeune}), {preuve: pre, actions: enfants()}));
                if (pa && b) { const txt = T('Compte les fils partis : ils départagent les deux.'); if (R.deux) l.push(C('att', 'deux', T('Deux lectures possibles'), txt)); else l.pop(); }
                if (!pa && !b) col();
                const n = P?.naissance.y; if (n && !veuve) { if (pa && !b && n <= 1733) l.push(C('att', 'age', T('Sa fiche dit : né en {a}', {a: String(n)}), T('À plus de soixante ans, la loi donnait {n} livres par fils, pas {m}.', {n: S.age, m: S.jeune}))); }
                if (n && (pa || b) && n > 1765) l.push(C('att', 'age2', T('Sa fiche dit : né en {a}', {a: String(n)}), T('Trop jeune pour avoir un fils soldat en 1794. Est-ce la bonne personne ?')));
            } else if (q === 'femme') {
                const e = fois(m - S.femme, S.enfant), ok = m >= S.femme && (m - S.femme) % S.enfant === 0;
                if (!ok) col(); else l.push(C('sur', 'epouse', e ? plural(e, 'enfant à sa charge', 'enfants à sa charge') : T('Mariés, sans enfant de douze ans ou moins'), e ? T('{a} livres pour elle, {b} pour chaque enfant jusqu’à douze ans, ou hors d’état de travailler.', {a: S.femme, b: S.enfant}) : T('{a} livres pour elle seule.', {a: S.femme}), {preuve: pre, actions: [{a: 'piste', t: T('Le mariage de {n} avant 1794', {n: nom}), p: T('Il prouve le lien avec le soldat.')}, ...(e ? [{a: 'piste', t: T('Les enfants nés après 1781'), p: T('Naissances de la commune, de 1782 à 1794.')}] : [])]}));
            } else if (q === 'gp') { if (m === S.gp) l.push(C('sur', 'gp', T('Un grand-père vivant en 1794'), T('{n} livres, quel que soit le nombre de ses petits-fils partis.', {n: S.gp}), {preuve: pre, actions: P?.id && !P.deces.y && arr(R.ajouter).includes('vie') ? [{a: 'evt', qui: 'moi', tag: 'DEAT', date: K.dateApres(1793), p: T('Touche un secours en l’an II.')}] : []})); else col(); }
            else { const n = fois(m, S.orph); if (n) l.push(C('sur', 'orph', plural(n, 'orphelin secouru', 'orphelins secourus'), T('{m} livres chacun. Leurs père et mère sont morts, et un frère ou une sœur est au service.', {m: S.orph}), {preuve: pre, actions: [{a: 'lire', cle: 'conseil', t: T('Lire leur conseil de famille'), v: {}}]})); else col(); }
            if (l.some(x => ['agee', 'jeune', 'epouse', 'gp', 'orph'].includes(x.id))) l.push(C('sur', 'travail', T('La famille vivait du travail du soldat'), T('La loi ne secourait que les familles qui avaient besoin de lui pour vivre.')));
            const sol = v.soldat?.n || '';
            l.push(C('voir', 'soldat', sol ? T('Le soldat : {n}', {n: sol}) : T('Un soldat à chercher'), T('Celui pour qui on paie sert en 1794. La famille devait le prouver : cherche-le dans les registres de l’armée. Un remplaçant ne donnait pas droit à ce secours.'),
                {actions: [...(R.regiment ? [{a: 'piste', t: sol ? T('Le régiment de {n}', {n: sol}) : T('Le régiment du soldat'), p: v.regiment ? T('Registres de l’unité : {r}.', {r: v.regiment}) : T('Registres des bataillons de volontaires et des régiments, 1792 à 1794.')}] : []), ...(v.soldat?.id && v.regiment && arr(R.ajouter).includes('service') ? [{a: 'evt', qui: v.soldat.id, tag: 'MILI', date: '1794', t: T('Au service'), p: v.regiment, n: sol}] : [])]}));
            l.push(C('voir', 'ou', T('Où est cette liste ?'), T('Un registre par commune : ses archives, ou la série L du département. Aucun inventaire de la liste officielle ne la nomme : il faut demander.'), {actions: [K.courrier(() => ({aqui: T('Archives départementales'), objet: T('Secours aux familles des défenseurs de la patrie'), lettre: T('Madame, Monsieur,\nJe cherche les listes des secours payés en l’an II aux familles des défenseurs de la patrie pour la commune de {lieu}. Pourriez-vous me dire si elles sont conservées, et sous quelle cote ?\nJe vous remercie.', {lieu: ctx.lieu?.n || '?'})}))]}));
            const phrase = T('En l’an II, {n} touche {m} livres par an de secours, comme famille de soldat.', {n: nom, m: nf(m)});
            return {conclusions: l, phrase};
        },
        sources: [{t: 'Décret du 21 pluviôse an II, titre III : les sommes', url: 'https://archive.org/details/bulletinannotd05fran', sur: true}, {t: 'Décret du 4 mai 1793 : qui peut être secouru', url: 'https://archive.org/details/bulletinannotd04fran', sur: true}],
        deja: [{t: '🪖 Le parcours du soldat', p: 'ses unités et ses batailles', aller: {outil: 'parcours-soldat'}}, {t: '🪙 Convertisseur d’autrefois', p: 'ce que valaient ces livres', aller: {outil: 'autrefois'}}],
        reglages: [
            {k: 's_jeune', t: 'nombre', l: 'Par fils, parent de moins de 60 ans', def: 60, min: 1, max: 1000, unite: 'livres', regle: true},
            {k: 's_age', t: 'nombre', l: 'Par fils, parent âgé, infirme ou veuf', def: 100, min: 1, max: 1000, unite: 'livres', regle: true},
            {k: 's_gp', t: 'nombre', l: 'Par grand-parent', def: 60, min: 1, max: 1000, unite: 'livres', regle: true},
            {k: 's_femme', t: 'nombre', l: 'Pour l’épouse', def: 100, min: 1, max: 1000, unite: 'livres', regle: true},
            {k: 's_enfant', t: 'nombre', l: 'Par enfant jusqu’à douze ans', def: 100, min: 1, max: 1000, unite: 'livres', regle: true},
            {k: 's_orph', t: 'nombre', l: 'Par orphelin jusqu’à douze ans', def: 100, min: 1, max: 1000, unite: 'livres', regle: true},
            {k: 'periode', t: 'choix', l: 'La page de ta commune est payée', def: 'an', choix: [['an', 'par an', '✓ la somme de la loi telle quelle · ✗ à changer si la page est au trimestre'], ['trim', 'par trois mois', '✓ l’app multiplie par quatre · ✗ à changer pour une page à l’année']]},
            {k: 'ajouter', t: 'cases', l: 'Ce que l’app propose d’ajouter', def: ['service', 'vie'], choix: [['service', 'le service du soldat', '✓ son régiment sur sa fiche · ✗ à vérifier'], ['vie', 'un grand-père en vie en 1794', '✓ son décès est encadré · ✗ à vérifier']]},
            {k: 'deux', t: 'case', l: 'Garder deux lectures quand la somme va avec les deux', def: true},
            {k: 'regiment', t: 'case', l: 'Ouvrir la piste du régiment', def: true},
        ],
        enplus: [{k: 'soldat', i: '🪖', t: 'Le lien avec la fiche du soldat et son régiment', faire: async (v, ctx, api) => {
            let s = v.soldat; if (!s?.id) { const c = await api.choisir('person', T('Qui est le soldat ?')); if (!c?.id) return; await api.valeurs({soldat: c}); s = c; }
            return {titre: T('Le soldat'), lignes: [{t: s.n, p: v.regiment ? T('Régiment écrit : {r}.', {r: v.regiment}) : T('Écris son régiment dans « Plus de détails ».'), person_id: s.id, degre: 'voir', actions: v.regiment ? [{a: 'evt', qui: s.id, tag: 'MILI', date: '1794', t: T('Au service'), p: v.regiment, n: s.n}] : []}]};
        }}],
        revue: {t: 'Les hommes en âge de servir en 1794', aide: 'Si l’un d’eux servait, ses parents ou sa femme ont pu toucher ce secours.'},
    });
})(typeof window !== 'undefined' ? window : globalThis);
