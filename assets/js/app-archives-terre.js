/* LCNDA — 🗃 « Les archives qui parlent », les listes, la terre et les copies (sans navigateur) :
 * 10 les listes de chaque année · 13 une terre, de compte en compte · 15 les voisins d'une terre · 16 les hypothèques · 17 les adresses
 * du registre militaire · 24 les copies de l'acte perdu · 25 les registres de l'Église après 1792 · 26 les habitants de l'an IV.
 * Serveur (lecture seule : revues et questions) : lib/archives_terre.php. Essai : tests/test-archives-terre.js. */
(function (root) {
    'use strict';
    const K = root.LCNDA_ARCHIVES_PARLENT || (typeof require === 'function' ? require('./app-archives-parlent-core.js') : null); if (!K) return;
    const {T, C, plural, plat, date, arr} = K;
    const S = v => String(v ?? '').trim(), N = v => (v === '' || v == null ? 0 : Number(v) || 0), Y = y => ({y: String(y)});
    const txtLieu = c => S(c && typeof c === 'object' ? c.n : c);
    const lieuDe = ctx => (ctx.lieu?.id ? {id: ctx.lieu.id, n: ctx.lieu.n} : ctx.personne?.naissance?.lieu_id ? {id: ctx.personne.naissance.lieu_id, n: ctx.personne.naissance.lieu} : undefined);
    const famille = ctx => { const P = ctx.personne; return [P, ctx.conjoint, ctx.pere, ctx.mere, ...arr(P?.conjoints), ...arr(P?.enfants), ...arr(P?.fratrie), ...arr(P?.grands)].filter(Boolean); };
    /** la fiche de la famille qui porte ce nom écrit (nom et premier prénom), seulement s'il n'y en a qu'une */
    function trouver(ctx, ecrit) {
        const o = K.nom(ecrit); if (!o.first || !o.last) return null; const a = K.cle(o.last), b = K.cle(o.first).split(' ')[0];
        const l = famille(ctx).filter(m => (K.cle(m.last) === a && K.cle(m.first).split(' ')[0] === b) || (K.cle(m.last) === b && K.cle(m.first).split(' ')[0] === a));
        const ids = new Set(l.map(m => m.id || m.n)); return ids.size === 1 ? l[0] : null;
    }
    const nomRegistre = P => (P?.last ? `${String(P.last).toUpperCase()} ${P.first}`.trim() : '');
    const piste = (t, p) => ({a: 'piste', t, p});
    const exempleSimple = () => ({personne: {id: 0, first: 'Pierre', last: 'MAZAUD', gender: 'male'}, lieu: {id: 0, n: 'Villeneuve'}});

    /* ═════════ 10. les listes de chaque année ═════════ */
    const LISTES = {
        taille: ['La taille (impôt du roi)', 'L’impôt du roi, foyer par foyer.', 'livres', 1, 0],
        aff: ['L’affouage (bois de la commune)', 'Une part de bois par foyer de la commune.', '', 0, 0],
        garde: ['La garde nationale', 'Les hommes de 20 à 60 ans : jamais une veuve.', '', 0, 1],
        cens: ['Les électeurs', 'Les hommes qui paient assez d’impôt pour voter : jamais une veuve.', 'francs', 1, 1],
        capitation: ['La capitation', 'Un impôt du roi, par personne.', 'livres', 1, 0],
        vingtieme: ['Le vingtième', 'Un impôt du roi sur les revenus.', 'livres', 1, 0],
        patente: ['La patente', 'L’impôt des métiers : marchands, artisans.', 'francs', 1, 0],
    };
    function listeDe(v, R) {
        const k = S(v.liste), m = /^moi(\d+)$/.exec(k);
        if (m) { const x = arr(R?.mes_listes)[Number(m[1]) - 1]; if (x && S(x.nom)) return {k, t: S(x.nom), aide: '', unite: S(x.unite), somme: !!x.somme, hommes: !!x.hommes, moi: true}; }
        const d = LISTES[k] || LISTES.taille;
        return {k: LISTES[k] ? k : 'taille', t: T(d[0]), aide: T(d[1]), unite: d[2] ? T(d[2]) : '', somme: !!d[3], hommes: !!d[4]};
    }
    const motsDe = s => String(s || '').split(/[,;\n]/).map(plat).filter(Boolean);
    function lignesListe(v, R) {
        const L = listeDe(v, R), lire = x => { const t = plat(x); if (!t) return ''; const a = q => motsDe(R?.[q]).some(m => t.includes(m));
            return a('mots_raye') ? 'ray' : a('mots_her') ? 'her' : a('mots_veuve') ? 'veuve' : a('mots_absent') ? 'abs' : 'nom'; };
        return arr(v.annees).map((l, i) => ({...l, id: l.id || i + 1, an: N(l.an), dit: l.dit || lire(l.ecrit)}))
            .filter(l => l.an && l.dit).map(l => (L.hommes && (l.dit === 'veuve' || l.dit === 'her') ? {...l, dit: 'nom', faux: l.dit} : l)).sort((a, b) => a.an - b.an);
    }
    const DITS = {nom: 'son nom', veuve: '« la veuve »', her: '« les héritiers »', ray: 'rayé', abs: 'absent'};
    const nomListe = (v, ctx) => (S(v.nom) ? K.nomAffiche(K.nom(v.nom)) : ctx.nom);
    function ecrit(d, v, ctx) {
        const n = S(v.nom) || nomRegistre(ctx.personne) || '…', f = K.nom(n).last || n;
        return d === 'veuve' ? T('la veuve {nom}', {nom: f}) : d === 'her' ? T('les héritiers {nom}', {nom: f}) : d === 'ray' ? T('{nom}, rayé', {nom: n}) : d === 'abs' ? T('absent') : n;
    }
    const somme = (x, L) => `${K.nf(x.somme)} ${L.unite}`.trim();
    const rangTxt = x => (N(x.sur) ? T('Rang {r} sur {s} dans la liste.', {r: x.rang, s: x.sur}) : T('Rang {r} dans la liste.', {r: x.rang}));

    K.ajouter({
        cle: 'listes', n: 10, ico: '📜', titre: 'Les listes de chaque année', famille: 'listes',
        aide: 'Impôts, bois, garde nationale, électeurs : le jour où son nom change, il s’est passé quelque chose.',
        plus: 'un décès encadré à un an près, même sans registre de paroisse', moins: 'il faut lire la même page plusieurs années de suite',
        pour: ['personne'], annees: [1650, 1940], mots: 'taille capitation vingtième patente affouage garde nationale électeurs cens veuve héritiers impôt',
        champs: (v, ctx) => {
            const R = ctx.R || {}, L = listeDe(v, R), dits = L.hommes ? ['nom', 'ray', 'abs'] : ['nom', 'veuve', 'her', 'ray', 'abs'];
            const mes = arr(R.mes_listes).map((x, i) => [`moi${i + 1}`, S(x.nom)]).filter(x => x[1]);
            return [
                {k: 'liste', t: 'choix', l: 'Quelle liste ?', def: 'taille', choix: [...Object.entries(LISTES).map(([k, d]) => [k, d[0], d[1]]), ...mes], large: true},
                {k: 'nom', t: 'texte', l: 'Le nom cherché', ph: 'Ex. Mazaud Pierre', max: 80},
                {k: 'annees', t: 'lignes', l: 'Année après année', ajout: '＋ Une année', max: 60, large: true, def: [], neuf: w => { const y = arr(w.annees).map(l => N(l.an)).filter(Boolean); return {an: y.length ? Math.max(...y) + 1 : '', dit: ''}; }, cols: [
                    {k: 'an', t: 'annee', l: 'Année'},
                    {k: 'dit', t: 'choix', l: 'Qu’y lis-tu ?', vide: true, choix: [['', 'pas encore lu'], ...dits.map(d => [d, DITS[d]])]},
                    ...(L.somme && R.col_somme !== false ? [{k: 'somme', t: 'nombre', l: 'Somme', min: 0, unite: L.unite}] : []),
                    ...(R.col_rang ? [{k: 'rang', t: 'nombre', l: 'Son rang', min: 1}, {k: 'sur', t: 'nombre', l: 'Sur combien', min: 1}] : []),
                    ...(R.col_ecrit ? [{k: 'ecrit', t: 'texte', l: 'Comme écrit', ph: 'Ex. la veuve Mazaud', max: 120}] : []),
                ]},
            ];
        },
        exemple: () => ({liste: 'taille', nom: 'Mazaud Pierre', annees: [[1771, 'nom', 14], [1772, 'nom', 15], [1773, 'nom', 15], [1774, 'veuve', 9], [1775, 'veuve', 9], [1776, 'her', 7]].map(([an, dit, s]) => ({an, dit, somme: s}))}),
        exempleCtx: exempleSimple,
        remplir: ctx => (ctx.personne?.last ? {nom: nomRegistre(ctx.personne)} : {}),
        registre: (v, ctx) => {
            const R = ctx.R, L = listeDe(v, R), l = lignesListe(v, R), i = l.findIndex((x, j) => j && x.dit !== 'nom' && l[j - 1].dit === 'nom');
            const avecS = L.somme && l.some(x => N(x.somme)), rang = R.col_rang && l.some(x => N(x.rang));
            return {titre: L.t, cols: [[T('Année'), 70], [T('Nom inscrit'), 250], ...(avecS ? [[T('Somme'), 90]] : []), ...(rang ? [[T('Rang'), 90]] : [])],
                lignes: l.map(x => [String(x.an), x.ecrit || ecrit(x.dit, v, ctx), ...(avecS ? [!N(x.somme) || x.dit === 'abs' ? '—' : somme(x, L)] : []),
                    ...(rang ? [N(x.rang) ? (N(x.sur) ? T('{r} sur {s}', {r: x.rang, s: x.sur}) : String(x.rang)) : '—'] : [])]), hl: i};
        },
        dessin: (v, ctx) => {
            const R = ctx.R, L = listeDe(v, R), l = lignesListe(v, R); if (R.vue === 'tableau' || l.length < 2) return null;
            const s = l.filter(x => N(x.somme) && x.dit !== 'abs' && x.dit !== 'ray');
            if (L.somme && s.length > 1) return {forme: R.vue === 'courbe' ? 'courbe' : 'barres', titre: L.t, l: s.map(x => ({...(R.vue === 'courbe' ? {y: x.an} : {t: String(x.an)}), v: N(x.somme), vt: somme(x, L), s: x.dit === 'nom' ? 'sur' : 'prob'}))};
            return {forme: 'chemin', titre: L.t, l: l.slice(0, 30).map(x => ({y: x.an, t: ecrit(x.dit, v, ctx), s: x.dit === 'nom' ? 'sur' : x.dit === 'abs' || x.dit === 'ray' ? 'voir' : 'prob'}))};
        },
        lire(v, ctx) {
            const R = ctx.R, P = ctx.personne, L = listeDe(v, R), l = lignesListe(v, R), nom = nomListe(v, ctx), c = [], lieu = lieuDe(ctx), ici = ctx.lieu?.n || '';
            if (!l.length) return {conclusions: [C('voir', 'lire', T('Rien à lire encore'), T('Ajoute au moins deux années : pour chacune, ce que la liste écrit à son nom.'))], phrase: ''};
            const ny = P?.naissance?.y || 0, dy = P?.deces?.y || 0, a0 = l[0].an, z = l[l.length - 1].an, inscrits = l.filter(x => x.dit === 'nom'), i = l.findIndex((x, j) => j && x.dit !== 'nom' && l[j - 1].dit === 'nom');
            let phrase = '';
            if (L.hommes && P?.gender === 'female') c.push(C('att', 'femme', T('Cette liste ne nomme que des hommes'), T('Une femme n’y est pas inscrite : cherche son mari ou son père.')));
            for (const x of l.filter(x => x.faux).slice(0, 1)) c.push(C('att', 'veuve-homme', T('Une veuve sur cette liste ?'), T('Elle ne nomme que des hommes. Relis l’année {y}.', Y(x.an))));
            const doubles = l.filter((x, j) => j && l[j - 1].an === x.an); if (doubles.length) c.push(C('att', 'double', T('L’année {y} est écrite deux fois', Y(doubles[0].an)), T('Garde une seule ligne par année.')));
            if (ny && inscrits.some(x => x.an < ny + 14)) c.push(C('att', 'age', T('Trop jeune pour figurer sur la liste'), T('Sa fiche dit : naissance en {n}. Ce nom est sans doute celui d’un parent.', {n: String(ny)})));
            if (dy && inscrits.some(x => x.an > dy)) c.push(C('att', 'fiche', T('Un nom après sa mort ?'), T('Sa fiche dit : décès en {d}. Une liste peut garder un nom en retard, ou c’est un homonyme.', {d: String(dy)})));
            if (i > 0) {
                const x = l[i], a = l[i - 1].an, b = x.an, V = {a: String(a), b: String(b), n: b - a, nom, y: String(b)};
                const deces = [{a: 'evt', qui: 'moi', tag: 'DEAT', date: K.dateEntre(a, b), p: T('D’après la liste « {l} » : son nom y figure en {a}, plus en {b}.', {...V, l: L.t})},
                    {a: 'regarde', acte: 'death', y1: a, y2: b, lieu}, piste(T('Le décès de {nom}, entre {a} et {b}', V), ici ? T('Les registres des décès de {lieu}, de {a} à {b}.', {...V, lieu: ici}) : T('Les registres des décès de la commune, de {a} à {b}.', V)), {a: 'lire', cle: 'encadrer', v: {de: a, a: b}, t: T('Encadrer sa mort avec d’autres actes')}];
                if (x.dit === 'veuve' || x.dit === 'her') {
                    const relier = [];
                    if (R.relier) {
                        const conj = arr(P?.conjoints).find(m => m.id);
                        if (x.dit === 'veuve') relier.push(conj ? {a: 'note', qui: conj.id, p: T('Inscrite « {e} » sur la liste « {l} » en {y}.', {e: x.ecrit || ecrit('veuve', v, ctx), l: L.t, y: String(b)})}
                            : {a: 'personne', first: '', last: K.nom(S(v.nom) || nomRegistre(P)).last, gender: 'female', lien: 'spouse', de: 'moi', t: T('Créer la fiche de sa veuve')});
                        else relier.push({a: 'note', qui: 'moi', p: T('En {y}, la liste « {l} » inscrit « les héritiers » : rien n’est encore partagé.', {y: String(b), l: L.t})});
                    }
                    c.push(C(b - a <= 1 ? 'prob' : 'voir', 'mort', T('Mort entre {a} et {b}', V),
                        x.dit === 'veuve' ? T('C’est « la veuve » qui est inscrite en {b} : sa femme est en vie. Années de registre à lire : {n}, au lieu de toute une vie.', V) : T('Ses héritiers sont inscrits ensemble en {b} : rien n’est encore partagé.', V),
                        {preuve: `${b} : ${x.ecrit || ecrit(x.dit, v, ctx)}`, actions: [...deces, ...relier]}));
                    phrase = x.dit === 'veuve' ? T('{nom} est inscrit jusqu’en {a} ; en {b}, c’est sa veuve : il est mort entre les deux.', V) : T('{nom} figure jusqu’en {a} ; en {b}, ce sont ses héritiers : décès entre les deux.', V);
                } else {
                    const abs = x.dit === 'abs';
                    const p = abs ? (L.k === 'garde' ? T('Il a plus de 60 ans, ou il est parti, ou il est mort.') : L.k === 'cens' ? T('Mort, parti, ou il ne paie plus assez pour voter. Regarde si un fils apparaît à sa place.') : L.somme ? T('Décès, départ, ou plus assez d’argent pour payer ? Regarde si un fils apparaît à sa place.') : T('Décès, ou départ. Regarde si un fils apparaît à sa place.'))
                        : L.k === 'garde' ? T('Mort, parti, ou plus de 60 ans : la marge dit parfois pourquoi. Cherche d’abord sa mort cette année-là.') : L.k === 'cens' ? T('Mort, ou moins d’impôt qu’il n’en faut : une terre vendue ou donnée. La marge dit parfois pourquoi.') : T('Décès, ou départ : la marge dit parfois pourquoi. Cherche d’abord sa mort cette année-là.');
                    c.push(C('voir', 'mort', abs ? T('Le nom disparaît en {y}', V) : T('Nom rayé en {y}', V), p, {preuve: `${b} : ${x.ecrit || ecrit(x.dit, v, ctx)}`, actions: deces.slice(1)}));
                    phrase = abs ? T('Le nom de {nom} figure jusqu’en {a}, puis n’y est plus en {b}.', V) : T('Le nom de {nom} figure jusqu’en {a}, puis il est rayé en {b}.', V);
                }
            } else if (inscrits.length === l.length && l.length > 1) {
                const V = {a: String(a0), b: String(z), nom};
                c.push(C('prob', 'vie', T('En vie de {a} à {b}', V), T('Le nom est là à chaque fois : inutile de chercher sa mort avant {b}.', V), {preuve: `${a0}-${z}`, actions: [{a: 'fermer', t: T('Le décès de {nom} avant {b}', V), p: T('Sur la liste de {a} à {b}.', V), sauf: T('Sauf si un homonyme a pris sa place sur la liste.')}]}));
                phrase = T('{nom} figure sur la liste de {a} à {b}.', V);
            } else if (l.length === 1) {
                c.push(C('voir', 'vie', T('Une seule année'), T('Lis aussi les années suivantes : c’est le changement qui parle.')));
                if (inscrits.length) phrase = T('{nom} figure sur la liste en {y}.', {nom, y: String(a0)});
            } else c.push(C('voir', 'vie', inscrits.length ? T('Le changement n’est pas encore visible') : T('Son nom ne figure pas au début'), T('Remonte de quelques années : il manque le moment où tout change.'), {actions: [piste(T('La liste avant {y}', Y(a0)), T('Lis les années d’avant {y}, jusqu’à trouver son nom.', Y(a0)))]}));
            const h = l.findIndex((x, j) => j && x.dit === 'her' && l[j - 1].dit === 'veuve');
            if (h > 0) c.push(C('voir', 'veuve', T('La veuve n’est plus là en {y}', Y(l[h].an)), T('Morte ou remariée. Un partage est souvent signé peu après : table des partages, ou notaire.'), {actions: [piste(T('Le partage après {y}', Y(l[h - 1].an)), T('Table des partages du bureau, puis les notaires du canton.')), {a: 'lire', cle: 'tables', t: T('Lire les tables du bureau')}]}));
            const seuil = Number(R.seuil) || 0;
            if (seuil && L.somme && L.k !== 'cens') {
                let k = 0, max = 0; for (let j = 1; j < l.length; j++) { const p = N(l[j - 1].somme), q = N(l[j].somme); if (p && q && p - q > max && (p - q) / p * 100 >= seuil) { max = p - q; k = j; } }
                if (k) c.push(C('voir', 'baisse', T('L’impôt baisse en {y}', Y(l[k].an)), T('De {a} à {b} {u} : des terres vendues, données ou partagées.', {a: K.nf(l[k - 1].somme), b: K.nf(l[k].somme), u: L.unite}), {preuve: `${l[k - 1].an} : ${l[k - 1].somme} · ${l[k].an} : ${l[k].somme}`, actions: [piste(T('Une vente ou un partage vers {y}', Y(l[k].an)), T('Notaires et bureau de l’enregistrement, autour de {y}.', Y(l[k].an)))]}));
            }
            const rg = l.filter(x => N(x.rang));
            if (R.col_rang && rg.length) { const x = rg[rg.length - 1], faux = N(x.sur) && N(x.rang) > N(x.sur);
                c.push(C(faux ? 'att' : 'sur', 'rang', T('Son rang en {y}', Y(x.an)), faux ? T('Le rang dépasse le nombre de noms : relis la page.') : rangTxt(x), {actions: faux ? [] : [{a: 'note', p: T('Liste « {l} », {y} : rang {r}.', {l: L.t, y: String(x.an), r: x.rang})}]})); }
            const j = inscrits[0];
            if (L.k === 'garde' && j) c.push(C(j.an >= 1831 && j.an <= 1871 ? 'sur' : 'prob', 'ne', T('Né entre {a} et {b}', {a: String(j.an - 60), b: String(j.an - 20)}), T('La garde nationale appelait les hommes de 20 à 60 ans.'), {preuve: `${j.an} : ${ecrit('nom', v, ctx)}`, actions: [{a: 'evt', qui: 'moi', tag: 'BIRT', date: K.dateEntre(j.an - 60, j.an - 20), p: T('D’après la garde nationale de {y}.', Y(j.an))}]}));
            if (L.k === 'cens' && j) {
                const min = Number(R.cens_francs) || 200, age = Number(R.cens_age) || 25, bas = inscrits.find(x => N(x.somme) && N(x.somme) < min && x.an >= 1831 && x.an < 1848);
                if (j.an >= 1848) c.push(C('att', 'cens', T('Après 1848, le cens n’existe plus'), T('La liste ne dit plus rien de sa fortune : tous les hommes votent.')));
                else if (j.an < 1831) c.push(C('voir', 'cens', T('Un des plus riches du canton'), T('Avant 1831, il fallait 30 ans et 300 francs d’impôt par an pour voter.'), {preuve: `${j.an}`}));
                else if (bas) c.push(C('att', 'cens', T('Moins de {n} francs en {y} ?', {n: min, y: String(bas.an)}), T('Il n’aurait pas dû être inscrit : relis le chiffre.')));
                else c.push(C('sur', 'cens', T('Un des plus riches du canton'), T('À partir de 1831, il fallait {a} ans et au moins {n} francs d’impôt par an pour élire un député. Il est donc né en {y} ou avant.', {a: age, n: min, y: String(j.an - age)}), {preuve: `${j.an} : ${ecrit('nom', v, ctx)}`, actions: [{a: 'evt', qui: 'moi', tag: 'BIRT', date: K.dateAvant(j.an - age + 1), p: T('D’après la liste des électeurs de {y}.', Y(j.an))}]}));
            }
            if (L.k === 'aff' && j) c.push(C('sur', 'foyer', T('Un foyer à son nom'), T('Une part par foyer : la personne vit dans la commune, et plus chez ses parents.'), {preuve: `${j.an}`, actions: [{a: 'evt', qui: 'moi', tag: 'RESI', date: String(j.an), lieu, p: T('D’après la liste de l’affouage.')}]}));
            return {conclusions: c, phrase};
        },
        sources: [{t: 'Tes listes : archives de la commune, ou des Archives départementales', sur: true}, {t: 'Garde nationale : les hommes de 20 à 60 ans (loi de 1831)', sur: true}, {t: 'Charte de 1814, article 40 : 300 francs et 30 ans pour voter', url: 'https://archive.org/details/llaborationdel00simo', sur: true}, {t: 'Loi du 19 avril 1831 : 200 francs et 25 ans', url: 'https://fr.wikipedia.org/wiki/Suffrage_censitaire', sur: true}],
        deja: [{t: '🗃 Dépouillements', p: 'pour recopier la liste entière', aller: {liste: 'depouillements'}}, {t: '🪜 L’échelle du village', p: 'son rang d’après le métier, la signature, les biens', aller: {outil: 'tresors'}}],
        reglages: [
            {k: 'seuil', t: 'nombre', l: 'Alerte quand l’impôt baisse de', def: 20, min: 0, max: 90, unite: '%', aide: 'Un cinquième au départ. 0 : pas d’alerte.'},
            {k: 'vue', t: 'choix', l: 'Dessiner', def: 'barres', choix: [['barres', 'des barres', '✓ les baisses sautent aux yeux · ✗ pour les listes avec une somme'], ['courbe', 'la courbe', '✓ suit une longue série · ✗ il faut des sommes'], ['tableau', 'le tableau seul', '✓ tient en peu de place · ✗ rien à voir d’un coup']]},
            {k: 'col_somme', t: 'case', l: 'Colonne « Somme »', def: true},
            {k: 'col_rang', t: 'case', l: 'Noter son rang sur la page', def: false, aide: 'Par exemple : 9e sur 62.'},
            {k: 'col_ecrit', t: 'case', l: 'Colonne « Comme écrit »', def: false, aide: 'L’app reconnaît « la veuve », « les héritiers », « rayé ».'},
            {k: 'relier', t: 'case', l: 'Relier la veuve et les héritiers à leurs fiches', def: true},
            {k: 'mes_listes', t: 'lignes', l: 'Tes listes à toi', max: 12, ajout: '＋ Une liste', def: [], cols: [{k: 'nom', t: 'texte', l: 'Nom de la liste', ph: 'Ex. la corvée'}, {k: 'unite', t: 'texte', l: 'Monnaie ou unité'}, {k: 'somme', t: 'case', l: 'Avec une somme'}, {k: 'hommes', t: 'case', l: 'Des hommes seulement'}]},
            {k: 'mots_veuve', t: 'long', l: 'Les mots pour « la veuve »', av: true, def: 'veuve, vve'},
            {k: 'mots_her', t: 'long', l: 'Les mots pour « les héritiers »', av: true, def: 'héritier, héritiers, hoirs'},
            {k: 'mots_raye', t: 'long', l: 'Les mots pour « rayé »', av: true, def: 'rayé, radié, barré'},
            {k: 'mots_absent', t: 'long', l: 'Les mots pour « absent »', av: true, def: 'absent, néant'},
            {k: 'cens_francs', t: 'nombre', l: 'Impôt pour être électeur (1831-1848)', regle: true, def: 200, min: 1, max: 2000, unite: 'francs'},
            {k: 'cens_age', t: 'nombre', l: 'Âge pour être électeur (1831-1848)', regle: true, def: 25, min: 18, max: 40, unite: 'ans'},
        ],
        enplus: [
            {k: 'impots', i: '🧾', t: 'La capitation, le vingtième et la patente', faire: async () => ({titre: T('Trois autres listes d’impôt'), lignes: ['capitation', 'vingtieme', 'patente'].map(k => ({t: T(LISTES[k][0]), p: T(LISTES[k][1]), actions: [{a: 'moi', i: '📜', t: T('Lire cette liste'), faire: async (w, c, api) => api.valeurs({liste: k})}]}))})},
            {k: 'courbe', i: '📈', t: 'La courbe des sommes, et son rang dans la liste', faire: async (v, ctx) => {
                const L = listeDe(v, ctx.R), l = lignesListe(v, ctx.R).filter(x => N(x.somme) || N(x.rang)), s = l.filter(x => N(x.somme));
                return {titre: T('Les sommes et le rang, année après année'), vide: T('Aucune somme ni rang recopiés : ajoute-les, ou coche les colonnes dans les réglages.'),
                    dessin: s.length > 1 ? {forme: 'courbe', titre: L.t, l: s.map(x => ({y: x.an, v: N(x.somme), vt: somme(x, L)}))} : null,
                    lignes: l.map(x => ({t: String(x.an), p: [N(x.somme) ? somme(x, L) : '', N(x.rang) ? rangTxt(x) : ''].filter(Boolean).join(' · ')}))};
            }},
        ],
        revue: {t: 'Ceux dont la mort pourrait se lire dans ces listes', aide: 'Sans date de décès, avec une dernière année où ils sont en vie.'},
    });

    /* ═════════ 13. une terre, de compte en compte ═════════ */
    const colsComptes = sens => [
        {k: 'page', t: 'texte', l: 'Page (folio)', max: 20}, {k: 'nom', t: 'texte', l: 'Au nom de', max: 100},
        {k: 'an', t: 'annee', l: sens === 'remonter' ? 'Tiré de la page d’avant en' : 'Porté plus loin en'},
        {k: 'revenu', t: 'nombre', l: 'Revenu de la terre', min: 0, unite: 'francs'}, {k: 'parcelle', t: 'texte', l: 'Parcelle', max: 40}];
    /** les comptes du plus ancien au plus récent ; ans[i] = l'année du passage de l[i] à l[i+1] */
    function chaine(rows, sens) {
        let l = arr(rows).map((r, i) => ({...r, id: r.id || i + 1, nom: S(r.nom), page: S(r.page)})).filter(r => r.nom || r.page || r.an);
        if (sens === 'remonter') l = l.reverse();
        return {l, ans: l.slice(1).map((x, i) => N(sens === 'remonter' ? x.an : l[i].an))};
    }
    const famNom = s => K.cle(K.nom(s).last).split(' ')[0] || '';
    function passages(c, l, ans, R, ctx, pre) {
        const ecart = Math.max(0, N(R.ecart));
        ans.forEach((y, i) => {
            const a = l[i], b = l[i + 1], de = y - ecart, id = `${pre}${b.id}`, t = T('{y} : page {a} → {b}', {y: y ? String(y) : '?', a: a.page || '?', b: b.page || '?'});
            const V = {a: String(de), b: String(y), x: a.nom, z: b.nom}, w = y ? (ecart ? T('entre {a} et {b}', V) : T('en {y}', Y(y))) : T('à dater');
            const add = (deg, ph, act = []) => c.push(C(deg, id, t, ph, {preuve: `${a.nom || '?'} → ${b.nom || '?'}`, actions: act}));
            const cherche = (quoi, extra = []) => [piste(quoi, y ? T('Notaires et enregistrement, {w}. Au compte : {x}, puis {z}.', {...V, w}) : T('Trouve d’abord l’année du passage de {x} à {z}.', V)), ...(y ? [{a: 'regarde', acte: 'succession', y1: de, y2: y, lieu: lieuDe(ctx), q: a.nom}] : []), ...extra];
            if (!a.nom || !b.nom) return add('voir', T('Un des deux noms n’est pas encore lu : ouvre la page indiquée par « porté à ».'));
            const qa = trouver(ctx, a.nom), mort = qa && y && !qa.deces?.y && qa.id;
            if (K.nom(b.nom).veuve && !K.nom(a.nom).veuve) return add('prob', T('Une veuve prend la suite : son mari est mort, le plus souvent {w}.', {w}), cherche(T('Le décès de {x}, {w}', {...V, w}), [...(mort ? [{a: 'evt', qui: qa.id, tag: 'DEAT', date: K.dateEntre(de, y), p: T('Sa veuve prend le compte en {y}.', Y(y))}] : []), {a: 'lire', cle: 'declaration', t: T('Lire sa déclaration de succession')}]));
            if (K.cle(a.nom) === K.cle(b.nom)) return add('sur', T('Même personne : juste une nouvelle page, ou un nouveau registre.'));
            if (/ et /.test(b.nom) && famNom(a.nom) && K.cle(b.nom).split(' ').includes(famNom(a.nom))) return add('voir', T('Elle est maintenant à deux. Un achat, ou un partage, {w}.', {w}), cherche(T('L’achat ou le partage, {w}', {w})));
            if (famNom(a.nom) && famNom(a.nom) === famNom(b.nom)) return add('prob', T('Même nom de famille : un héritage ou une donation. Cherche la succession {w}.', {w}), cherche(T('La succession de {x}, {w}', {...V, w}), [{a: 'lire', cle: 'declaration', t: T('Lire la déclaration de succession')}]));
            add('voir', T('Autre nom : une vente, ou un gendre. Cherche la vente {w}, puis le mariage.', {w}), cherche(T('La vente de {x} à {z}, {w}', {...V, w}), [{a: 'lire', cle: 'hypotheques', v: {q: 't', qui: a.nom, an: y || ''}, t: T('Chercher la vente aux hypothèques')}]));
        });
    }
    const branches = v => {
        const p = chaine(v.comptes, v.sens), b = v.coupee ? chaine(v.branche, v.sens) : {l: [], ans: []}, apres = Math.min(Math.max(1, N(v.apres) || 1), Math.max(1, p.l.length));
        return {p, b, apres};
    };
    const forme13 = (v, ctx) => {
        const {p, b, apres} = branches(v), {l, ans} = p; if (l.length < 2) return null;
        const titre = T('La terre, de compte en compte');
        const une = (x, y, i) => ({t: x.nom || '?', p: x.page ? T('page {p}', {p: x.page}) : '', y: y || '', s: i ? 'prob' : 'sur'});
        if (ctx.R.forme === 'arbre') return {forme: 'arbre', titre, haut: une(l[0], '', 0),
            branches: b.l.length ? [l.slice(apres), b.l].filter(x => x.length).map((x, i) => ({t: i ? T('Second morceau') : T('Premier morceau'), enfants: x.map(z => une(z, '', 1))})) : [{...une(l[1], '', 1), enfants: l.slice(2).map(z => une(z, '', 1))}]};
        if (ctx.R.forme === 'frise' && ans.every((x, i) => x && (!i || x >= ans[i - 1])) && ans[ans.length - 1] - ans[0] < 390)
            return {forme: 'frise', titre, de: ans[0] - 3, a: ans[ans.length - 1] + 3, etat: an => (ans.filter(x => an >= x).length % 2 ? 'prob' : 'sur'), legende: {sur: l[0].nom || '?'}, reperes: ans.map((x, i) => ({y: x, t: l[i + 1].nom || '?'}))};
        return {forme: 'chemin', titre, l: [...l.map((x, i) => une(x, i ? ans[i - 1] : '', i)), ...b.l.map((x, i) => ({...une(x, i ? b.ans[i - 1] : ans[apres - 1], 1), t: T('Second morceau : {n}', {n: x.nom || '?'})}))]};
    };
    /** un acte d'héritage par passage, relié à la parcelle : c'est lui qui remplit « 🏠 Chaîne des propriétaires » */
    async function remplirChaine(v, ctx, api, parcelle) {
        const {l, ans} = chaine(v.comptes, v.sens), faits = [];
        const qui = n => { const m = trouver(ctx, n); return m?.id ? {id: m.id} : {txt: n}; }, cleDe = x => (x.id ? String(x.id) : `txt:${x.txt}`);
        const poser = async () => {
            faits.length = 0;
            for (let i = 0; i < ans.length; i++) {
                const a = l[i], b = l[i + 1]; if (!a.nom || !b.nom || K.cle(a.nom) === K.cle(b.nom)) continue;
                const de = qui(a.nom), vers = qui(b.nom), r = await api.post('save_succession', {kind: 'autre', title: T('Matrice du cadastre : de {a} à {b}', {a: a.nom, b: b.nom}), date_text: ans[i] ? String(ans[i]) : '',
                    people: [{...de, zone: 'main'}, {...vers, zone: 'primary'}], goods: [{kind: 'parcel', ref_id: parcelle.id, to: [cleDe(vers)]}], notes: T('D’après la matrice du cadastre, page {a} → page {b}. L’acte reste à trouver.', {a: a.page || '?', b: b.page || '?'})});
                if (r?.id) faits.push(r.id);
            }
        };
        const oter = async () => { for (const id of faits) await api.post('delete_succession', {id}); };
        await poser();
        if (!faits.length) return api.toast(T('Aucun passage d’un nom à un autre à ranger.'));
        api.undoToast(plural(faits.length, 'passage rangé dans la chaîne', 'passages rangés dans la chaîne'), {undo: oter, redo: poser});
    }
    const parcelles = async (api, ctx) => {
        const r = await api.get('cadastre_parcels', {}), ici = K.cle(ctx.lieu?.n);
        return [...arr(r?.items)].sort((a, b) => (K.cle(b.commune) === ici) - (K.cle(a.commune) === ici)).slice(0, 40);
    };
    const nomParcelle = p => [p.title, p.commune].filter(Boolean).join(' · ');

    K.ajouter({
        cle: 'comptes', n: 13, ico: '🗺', titre: 'Une terre, de compte en compte', famille: 'terre',
        aide: 'Dans la matrice du cadastre, la terre est « portée à » une autre page quand elle change de main.',
        plus: 'on sait quel acte chercher, et vers quelle année', moins: 'long pour une grande ferme : mieux vaut commencer par la maison',
        pour: ['terre', 'personne'], annees: [1807, 1975], mots: 'matrice cadastrale folio porté à tiré de parcelle maison propriétaire',
        champs: (v, ctx) => {
            const max = Math.max(2, Math.min(30, N(ctx.R?.max_comptes) || 6)), cols = colsComptes(v.sens || ctx.R?.sens || 'descendre');
            return [
                {k: 'sens', t: 'choix', l: 'Tu lis', def: ctx.R?.sens || 'descendre', choix: [['descendre', '« porté à » : tu descends le temps'], ['remonter', '« tiré de » : tu remontes le temps']]},
                {k: 'comptes', t: 'lignes', l: 'Les comptes, dans l’ordre où tu les lis', ajout: '＋ Un compte', max, large: true, def: [], cols},
                {k: 'maison', t: 'case', l: 'C’est une maison', plus: true},
                {k: 'coupee', t: 'case', l: 'La parcelle a été coupée en deux'},
                {k: 'apres', t: 'nombre', l: 'Coupée après le compte n°', min: 1, max, def: 1, si: w => !!w.coupee},
                {k: 'branche', t: 'lignes', l: 'Les comptes du second morceau', ajout: '＋ Un compte', max, large: true, def: [], cols, si: w => !!w.coupee},
            ];
        },
        exemple: () => ({sens: 'descendre', comptes: [{page: '87', nom: 'Mazaud Pierre', an: 1831}, {page: '142', nom: 'la veuve Mazaud', an: 1838}, {page: '203', nom: 'Mazaud Jean', an: 1849}, {page: '311', nom: 'Durand Louis'}]}),
        exempleCtx: exempleSimple,
        remplir: ctx => (ctx.personne?.last ? {comptes: [{nom: nomRegistre(ctx.personne)}]} : {}),
        registre: (v, ctx) => {
            const {p, b} = branches(v), titre = v.sens === 'remonter' ? T('Tiré de') : T('Porté à');
            const t = (x, nom) => ({titre: nom, cols: [[T('Compte'), 70], [T('Page'), 70], [T('Au nom de'), 220], [titre, 90]], lignes: (v.sens === 'remonter' ? [...x.l].reverse() : x.l).map((r, i) => [String(i + 1), r.page || '?', r.nom || '?', r.an ? String(r.an) : '—']), hl: 0});
            return [t(p, T('La matrice du cadastre')), ...(b.l.length ? [t(b, T('Second morceau'))] : [])];
        },
        dessin: forme13,
        lire(v, ctx) {
            const R = ctx.R, {p, b, apres} = branches(v), {l, ans} = p, c = [];
            if (l.length < 2) return {conclusions: [C('voir', 'lire', T('Il faut deux comptes'), T('Recopie la page, le nom et l’année « porté à », puis ouvre la page suivante.'))], phrase: ''};
            const y = ans.filter(Boolean);
            if (y.some((x, i) => i && x < y[i - 1])) c.push(C('att', 'ordre', T('Les années ne se suivent pas'), v.sens === 'remonter' ? T('En remontant, chaque année doit être plus ancienne que la précédente. Relis les pages.') : T('En descendant, chaque année doit être plus récente que la précédente. Relis les pages.')));
            if (y.some(x => x < 1807 || x > ctx.annee)) c.push(C('att', 'epoque', T('Une année hors du cadastre'), T('Ces matrices commencent sous Napoléon, à partir de 1807 environ. Relis les années.')));
            passages(c, l, ans, R, ctx, 'p');
            if (b.l.length) {
                c.push(C('voir', 'coupe', T('Deux chemins après le compte de {n}', {n: l[apres - 1]?.nom || '?'}), T('Suis les deux morceaux : chacun a son acte, souvent un partage.'), {actions: [piste(T('Le partage de la parcelle'), T('Cherche l’acte qui coupe la terre en deux, chez le notaire.'))]}));
                passages(c, [l[apres - 1], ...b.l], [ans[apres - 1] || N(l[apres - 1]?.an), ...b.ans], R, ctx, 'b');
            }
            if (v.maison && y.length) {
                const m = N(R.bati_an) || 1882, av = y.some(x => x < m), ap = y.some(x => x >= m);
                c.push(C('prob', 'maison', ap ? T('Depuis {y}, les maisons ont leur propre matrice', Y(m)) : T('Avant {y}, la maison est avec les terres', Y(m)), av && ap ? T('Avant cette date, la maison est dans la même matrice que les terres. Après, ouvre la matrice des maisons.') : ap ? T('Ouvre la matrice des propriétés bâties.') : T('Une seule matrice à suivre.')));
            }
            const noms = l.map(x => x.nom || '?'), d = y.length > 1 ? y[y.length - 1] - y[0] : 0;
            if (d > 0) c.push(C('sur', 'total', T('{n} comptes en {d} ans', {n: l.length, d}), T('De {a} à {b}, d’après la matrice.', {a: noms[0], b: noms[noms.length - 1]}), {actions: [{a: 'note', p: T('Matrice du cadastre : {l}.', {l: l.map((x, i) => (i && ans[i - 1] ? `${x.nom || '?'} (${ans[i - 1]})` : x.nom || '?')).join(' → ')})}]}));
            const suite = l.slice(1).map((x, i) => `${x.nom || '?'} (${ans[i] || '?'})`);
            return {conclusions: c, phrase: T('La terre passe de {a} à {b}.', {a: noms[0], b: suite.reduce((a, b) => T('{a}, puis à {b}', {a, b}))})};
        },
        sources: [{t: 'La matrice du cadastre de ta commune : Archives départementales, série P', url: 'https://fr.wikipedia.org/wiki/Archives_d%C3%A9partementales', sur: true}],
        deja: [{t: '🗺 Cadastre', p: 'la parcelle, son plan, ses propriétaires avec leurs dates', aller: {liste: 'cadastre'}}, {t: '🏠 Chaîne des propriétaires', p: 'remplie avec le bouton « ＋ En plus »', aller: {liste: 'successions'}}],
        reglages: [
            {k: 'ecart', t: 'nombre', l: 'Écart entre l’acte et la matrice', def: 2, min: 0, max: 10, unite: 'ans', regle: true, aide: 'Souvent un ou deux ans.'},
            {k: 'max_comptes', t: 'nombre', l: 'Nombre de comptes au plus', def: 6, min: 2, max: 30},
            {k: 'sens', t: 'choix', l: 'D’habitude, tu', def: 'descendre', choix: [['descendre', 'descends le temps (« porté à »)', '✓ part du premier propriétaire · ✗ il faut le connaître'], ['remonter', 'remontes le temps (« tiré de »)', '✓ part d’aujourd’hui · ✗ on lit à l’envers']]},
            {k: 'forme', t: 'choix', l: 'Dessiner le chemin', def: 'chemin', choix: [['chemin', 'en étapes', '✓ lisible même long · ✗ prend de la hauteur'], ['frise', 'en frise', '✓ on voit les durées · ✗ il faut toutes les années'], ['arbre', 'en arbre', '✓ montre la terre coupée en deux · ✗ large']]},
            {k: 'bati_an', t: 'nombre', l: 'Les maisons ont leur matrice à partir de', def: 1882, min: 1800, max: 1950, regle: true},
        ],
        enplus: [
            {k: 'chaine', i: '🏠', t: 'La chaîne remplit « 🏠 Chaîne des propriétaires »', faire: async (v, ctx, api) => ({titre: T('Dans quelle parcelle ?'), vide: T('Aucune parcelle dans ta liste : ajoute-la dans « 🗺 Cadastre ».'),
                lignes: (await parcelles(api, ctx)).map(p => ({t: nomParcelle(p), p: p.lieu_dit || '', actions: [{a: 'moi', i: '🏠', t: T('Ranger la chaîne ici'), faire: async (w, c, a) => remplirChaine(w, c, a, p)}]}))})},
            {k: 'revenu', i: '💰', t: 'Le revenu de la terre à chaque passage', faire: async v => {
                const avec = chaine(v.comptes, v.sens).l.filter(x => N(x.revenu));
                return {titre: T('Le revenu de la terre'), vide: T('Aucun revenu recopié : ajoute-le à chaque compte.'), lignes: avec.map((x, i) => { const av = avec[i - 1];
                    return {t: x.nom || '?', p: av && N(av.revenu) !== N(x.revenu) ? (N(x.revenu) > N(av.revenu) ? T('{v} francs : en hausse (bâti, défriché ou agrandi ?)', {v: K.nf(x.revenu)}) : T('{v} francs : en baisse (un morceau parti ?)', {v: K.nf(x.revenu)})) : T('{v} francs', {v: K.nf(x.revenu)})}; })};
            }},
            {k: 'dessin', i: '🎨', t: 'Le dessin de la chaîne, à redessiner', faire: async (v, ctx, api) => { const m = forme13(v, ctx); if (!m) return {titre: T('Le dessin de la chaîne'), vide: T('Il faut deux comptes pour dessiner.'), lignes: []}; await api.diagramme(m, T('La terre, de compte en compte')); }},
        ],
        revue: {t: 'Les propriétaires du cadastre à suivre dans la matrice', aide: 'Les personnes reliées à une parcelle.'},
    });

    /* ═════════ 15. les voisins d'une terre ═════════ */
    const COTES = [['n', 'Au nord'], ['o', 'Au couchant (ouest)'], ['e', 'Au levant (est)'], ['s', 'Au midi (sud)']];
    const nu = s => S(s).replace(/^(?:à\s+|les?\s+|la\s+|l[’'])?(?:h[ée]ritiers?|hoirs?|veuve|vve)\s+(?:de\s+feu\s+|de\s+|d[’']|du\s+)?/i, '').trim() || S(s);
    function sorte(t, R) {
        const p = plat(t); if (!p) return ''; const mot = l => motsDe(l).some(m => new RegExp(`(^|[^a-z])${m.replace(/[^a-z' -]/g, '')}(?![a-z])`).test(p));
        return mot(R.mots_veuve) ? 'v' : mot(R.mots_her) ? 'h' : mot(R.reperes) ? 'r' : 'p';
    }
    const terres = (v, ctx) => [{id: 1, a_qui: S(v.a_qui) || nomRegistre(ctx.personne), n: v.n, o: v.o, e: v.e, s: v.s}, ...arr(v.autres).map((x, i) => ({...x, id: i + 2}))].filter(x => COTES.some(([k]) => S(x[k])));
    const nomCote = k => T(COTES.find(c => c[0] === k)[1]);
    const planDe = (x, ctx) => {
        const R = ctx.R, f = k => { const t = S(x[k]), q = sorte(t, R); return {t: t || '?', p: nomCote(k), s: !t ? 'voir' : q === 'r' ? R.couleur || 'voir' : q === 'p' ? '' : 'sur'}; };
        const centre = {t: x.a_qui ? T('la terre de {n}', {n: x.a_qui}) : T('la terre'), s: 'moi'};
        return R.forme === 'cotes' ? {forme: 'cotes', titre: T('Le petit plan'), centre, gauche: {t: T('Nord et couchant'), l: [f('n'), f('o')]}, droite: {t: T('Levant et midi'), l: [f('e'), f('s')]}} : {forme: 'plan', titre: T('Le petit plan'), centre, nord: f('n'), ouest: f('o'), est: f('e'), sud: f('s')};
    };
    const contours = g => { const c = g?.type === 'MultiPolygon' ? arr(g.coordinates).map(x => arr(x)[0]) : g?.type === 'Polygon' ? [arr(g.coordinates)[0]] : []; return c.filter(r => arr(r).length > 2); };
    /** le contour de la parcelle, et les quatre voisins autour (le nord en haut) */
    function surParcelle(geom, v, titre) {
        const rings = contours(geom); if (!rings.length) return null;
        const all = rings.flat(), k = Math.cos(all[0][1] * Math.PI / 180), X = p => p[0] * k, xs = all.map(X), ys = all.map(p => p[1]);
        const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1e-6, h = Math.max(...ys) - y0 || 1e-6, ech = Math.min(220 / w, 220 / h);
        const px = p => 260 + (X(p) - x0 - w / 2) * ech, py = p => 210 - (p[1] - y0 - h / 2) * ech;
        return {forme: 'libre', titre, w: 520, h: 420, svg: ({pc, boite, texte, C: P}) => pc('parcelle', titre, rings.map(r => `<path d="M${r.map(p => `${px(p).toFixed(1)} ${py(p).toFixed(1)}`).join('L')}Z" fill="${P.clair}" stroke="${P.encre}" stroke-width="2"/>`).join('') + texte(260, 214, [titre], {gras: true}))
            + [['n', 180, 6, 160, 74], ['o', 2, 175, 130, 74], ['e', 388, 175, 130, 74], ['s', 180, 340, 160, 74]].map(([c, x, y, bw, bh]) => boite(x, y, bw, bh, {t: S(v[c]) || '?', p: nomCote(c), s: S(v[c]) ? '' : 'voir'}, c)).join('')};
    }

    K.ajouter({
        cle: 'voisins', n: 15, ico: '🌾', titre: 'Les voisins d’une terre', famille: 'terre',
        aide: 'Les vieux actes disent ce qu’il y a de chaque côté d’une terre. L’app en fait un petit plan.',
        plus: 'des décès et des parents trouvés là où personne ne regarde', moins: 'utile surtout avec plusieurs actes du même lieu',
        pour: ['terre', 'personne'], annees: [1400, 1900], mots: 'confronts voisins bise couchant levant midi septentrion terre pièce veuve hoirs',
        champs: (v, ctx) => [
            {k: 'n', t: 'texte', l: 'Au nord', ph: 'Ex. la veuve Lacombe', aide: S(ctx.R?.mots_n), max: 120},
            {k: 'o', t: 'texte', l: 'Au couchant (ouest)', aide: S(ctx.R?.mots_o), max: 120},
            {k: 'e', t: 'texte', l: 'Au levant (est)', aide: S(ctx.R?.mots_e), max: 120},
            {k: 's', t: 'texte', l: 'Au midi (sud)', aide: S(ctx.R?.mots_s), max: 120},
            {k: 'an', t: 'annee', l: 'Année de l’acte', min: 1400, max: 1900},
            {k: 'a_qui', t: 'texte', l: 'La terre de', max: 80},
            {k: 'lieu_dit', t: 'texte', l: 'Lieu-dit', max: 80, plus: true},
            {k: 'autres', t: 'lignes', l: 'Les autres terres du même lieu', ajout: '＋ Une terre', max: 8, large: true, def: [], plus: true, cols: [{k: 'a_qui', t: 'texte', l: 'La terre de'}, {k: 'n', t: 'texte', l: 'Au nord'}, {k: 'o', t: 'texte', l: 'Au couchant'}, {k: 'e', t: 'texte', l: 'Au levant'}, {k: 's', t: 'texte', l: 'Au midi'}]},
        ],
        exemple: () => ({n: 'la veuve Lacombe', o: 'le chemin du Mas', e: 'les héritiers Durand', s: 'Jean Valombre', an: 1788, a_qui: 'Pierre Mazaud', lieu_dit: 'Le Mas'}),
        exempleCtx: exempleSimple,
        remplir: ctx => (ctx.personne?.last ? {a_qui: ctx.personne.n} : {}),
        registre: (v, ctx) => ({titre: v.an ? T('L’acte de {y}', Y(v.an)) : T('L’acte'), cols: [[T('Côté'), 150], [T('Ce qui touche la terre'), 300]], lignes: COTES.map(([k]) => [nomCote(k), S(v[k]) || '—'])}),
        dessin: (v, ctx) => { const l = terres(v, ctx); return l.length ? l.map(x => planDe(x, ctx)) : null; },
        lire(v, ctx) {
            const R = ctx.R, an = N(v.an), c = [], l = terres(v, ctx);
            if (!l.length) return {conclusions: [C('voir', 'lire', T('Aucun côté recopié'), T('Recopie ce que l’acte dit au nord, au couchant, au levant et au midi.'))], phrase: ''};
            if (!an) c.push(C('att', 'an', T('Il manque l’année de l’acte'), T('Sans elle, un voisin ne date rien.')));
            let repere = false;
            for (const t of l) for (const [k] of COTES) {
                const s = S(t[k]), q = sorte(s, R); if (!q) continue; const nom = nu(s), id = t.id > 1 ? `v-${k}-${t.id}` : `v-${k}`, m = trouver(ctx, nom), V = {nom, y: an ? String(an) : '?'}, preuve = s;
                if (q === 'r') { repere = true; continue; }
                const garder = (titre, p) => (R.piste_voisin ? [piste(titre, p)] : []);
                if (q === 'v') {
                    const faux = m && an && m.deces?.y > an;
                    c.push(C(faux ? 'att' : an ? 'sur' : 'prob', id, T('Le mari de la veuve {nom} est mort', V), faux ? T('Mais la fiche de {n} dit : mort en {d}, après l’acte. Relis le nom.', {n: m.n, d: String(m.deces.y)}) : an ? T('Avant {y}. Un décès encadré, sans avoir cherché.', V) : T('Avant cet acte.'), {preuve, actions: [
                        ...(m?.id && m.gender === 'male' && !m.deces?.y && an ? [{a: 'evt', qui: m.id, tag: 'DEAT', date: K.dateAvant(an), p: T('Sa veuve est voisine en {y}.', V)}] : []),
                        ...garder(T('Le décès du mari de la veuve {nom}', V), an ? T('Registres des décès, avant {y}.', V) : T('Registres des décès de la commune.')), {a: 'lire', cle: 'declaration', t: T('Lire sa déclaration de succession')}]}));
                } else if (q === 'h') c.push(C('prob', id, T('Une succession {nom} pas encore partagée', V), an ? T('La mort est récente en {y}. Le partage doit suivre chez un notaire.', V) : T('La mort est récente. Le partage doit suivre chez un notaire.'), {preuve, actions: [...garder(T('Le partage entre les héritiers {nom}', V), an ? T('Notaires du canton, à partir de {y}.', V) : T('Notaires du canton.')), {a: 'lire', cle: 'tables', t: T('Lire les tables du bureau')}]}));
                else {
                    const mort = m && an && m.deces?.y && m.deces.y < an;
                    c.push(C(mort ? 'att' : 'voir', id, T('{nom} est voisin', V), mort ? T('Mais la fiche de {n} dit : décès en {d}. Un homonyme, un fils, ou des héritiers ?', {n: m.n, d: String(m.deces.y)}) : m ? T('{n} est dans ta famille : un héritage partagé, peut-être.', {n: m.n}) : T('Regarde si ce nom est déjà celui d’un parrain, d’un témoin ou d’un parent dans tes actes.'), {preuve, actions: garder(T('Qui est {nom}, voisin en {y} ?', V), T('Parrains, témoins et mariages : cherche ce nom dans tes actes.'))}));
                }
            }
            if (repere) c.push(C('voir', 'repere', T('Un repère sur le plan'), T('Avec un chemin ou un ruisseau, la terre se retrouve plus vite sur le plan du cadastre.'), {actions: [{a: 'aller', liste: 'cadastre', t: T('Ouvrir le cadastre')}]}));
            for (const a of l) for (const b of l) {
                const w = famNom(b.a_qui), cote = a !== b && w && COTES.find(([k]) => sorte(a[k], R) !== 'r' && K.cle(nu(a[k])).split(' ').includes(w));
                if (cote) c.push(C('prob', `touche-${a.id}-${b.id}`, T('La terre de {a} et celle de {b} se touchent', {a: a.a_qui || '?', b: b.a_qui}), T('Le même nom revient : tes deux actes parlent sans doute du même coin.'), {preuve: a[cote[0]]}));
            }
            const x = l[0], noms = COTES.map(([k]) => S(x[k])).filter(Boolean), qui = x.a_qui || ctx.nom;
            const V = {y: String(an || ''), qui, l: K.et(noms), lieu: S(v.lieu_dit)};
            const phrase = !an ? T('Autour de la terre de {qui} : {l}.', V) : V.lieu ? T('En {y}, au lieu-dit {lieu}, autour de la terre de {qui} : {l}.', V) : T('En {y}, autour de la terre de {qui} : {l}.', V);
            return {conclusions: c, phrase};
        },
        sources: [{t: 'L’acte lui-même : vente, partage, bail ou dénombrement', sur: true}],
        deja: [{t: '🗺 Cadastre', p: 'la parcelle et son plan', aller: {liste: 'cadastre'}}, {t: '🏘 Les voisins (au fil des recensements)', p: 'le diagramme des maisons d’à côté', aller: {outil: 'diagrammes'}}],
        reglages: [
            {k: 'mots_n', t: 'texte', l: 'Les mots d’ici pour le nord', def: 'bise, septentrion'}, {k: 'mots_o', t: 'texte', l: 'Les mots d’ici pour le couchant', def: 'soleil couchant, de nuit'},
            {k: 'mots_e', t: 'texte', l: 'Les mots d’ici pour le levant', def: 'soleil levant, orient, de jour'}, {k: 'mots_s', t: 'texte', l: 'Les mots d’ici pour le midi', def: 'midi, de vent'},
            {k: 'forme', t: 'choix', l: 'La forme du petit plan', def: 'plan', choix: [['plan', 'les quatre côtés autour', '✓ comme sur une carte · ✗ large'], ['cotes', 'deux colonnes', '✓ tient sur un téléphone · ✗ on lit moins les directions']]},
            {k: 'couleur', t: 'choix', l: 'La couleur des repères', def: 'voir', choix: [['voir', 'en pointillé'], ['prob', 'bleu clair'], ['sur', 'bleu']]},
            {k: 'piste_voisin', t: 'case', l: 'Proposer de garder un voisin comme piste', def: true},
            {k: 'carte', t: 'case', l: 'Proposer de placer le petit plan sur la carte, à la main', def: true},
            {k: 'reperes', t: 'long', l: 'Les mots qui désignent un repère', av: true, def: 'chemin, route, ruisseau, rivière, fossé, mur, bois, étang, rue, haie, pré commun'},
            {k: 'mots_veuve', t: 'long', l: 'Les mots pour « la veuve »', av: true, def: 'veuve, vve'},
            {k: 'mots_her', t: 'long', l: 'Les mots pour « les héritiers »', av: true, def: 'héritier, héritiers, hoirs'},
        ],
        enplus: [
            {k: 'recens', i: '🏘', t: 'La comparaison avec les voisins des recensements', faire: async (v, ctx, api) => {
                const noms = terres(v, ctx).flatMap(t => COTES.map(([k]) => t[k]).filter(s => S(s) && sorte(s, ctx.R) !== 'r').map(nu));
                const r = await api.demander('voisins_rec', {noms: [...new Set(noms)].slice(0, 20), lieu: ctx.lieu?.id || 0, an: N(v.an)});
                return {titre: T('Ces noms dans les recensements'), vide: T('Aucun de ces noms dans les recensements relevés.'), lignes: arr(r?.lignes).map(x => ({t: x.t, p: x.p, person_id: x.person_id || undefined, annee: x.annee}))};
            }},
            {k: 'plan', i: '🗺', t: 'Le petit plan posé sur la parcelle du cadastre', faire: async (v, ctx, api) => ({titre: T('Sur quelle parcelle ?'), vide: T('Aucune parcelle dans ta liste : ajoute-la dans « 🗺 Cadastre ».'),
                lignes: (await parcelles(api, ctx)).map(p => ({t: nomParcelle(p), p: p.lieu_dit || '', actions: [{a: 'moi', i: '🗺', t: T('Poser le plan dessus'), faire: async (w, c, a) => {
                    const g = await a.get('cadastre_parcel', {id: p.id}), m = surParcelle(g?.geometry || g?.item?.geometry || g?.parcel?.geometry, w, p.title);
                    if (!m) return a.toast(T('Cette parcelle n’a pas de contour : retrouve-la en ligne dans « 🗺 Cadastre ».'));
                    await a.diagramme(m, T('Le petit plan sur la parcelle'));
                }}]}))})},
            {k: 'carte', i: '📍', t: 'Placer le petit plan sur la carte, à la main', si: (v, ctx) => !!ctx.R.carte && COTES.some(([k]) => S(v[k])), faire: async (v, ctx, api) => {
                const lieu = await api.choisir('place', T('Où est cette terre ?')); if (!lieu?.id) return;
                const g = await api.get('cadastre_place', {id: lieu.id});
                if (g?.lat == null) return void api.toast(T('Ce lieu n’est pas placé sur la carte : place-le d’abord.'));
                const corps = {lieu_dit: S(v.lieu_dit) || lieu.n, commune_place_id: lieu.id, commune_name: g.name || lieu.n, lat: g.lat, lon: g.lon, source: 'manual',
                    notes: [v.an ? T('L’acte de {y}', Y(v.an)) : T('L’acte'), ...COTES.map(([k]) => `${nomCote(k)} : ${S(v[k]) || '—'}`)].join('\n')};
                let id = 0; const poser = async () => { id = (await api.post('save_cadastre_parcel', corps))?.id || 0; }; await poser();
                api.undoToast(T('Le terrain est posé sur la carte du cadastre.'), {undo: async () => api.post('delete_cadastre_parcel', {id}), redo: poser});
            }},
        ],
        revue: {t: 'Les propriétaires dont les actes peuvent nommer des voisins', aide: 'Les personnes reliées à une parcelle ou à un héritage de terre.'},
        outils: {surParcelle, sorte},
    });

    /* ═════════ 16. les hypothèques ═════════ */
    const etapes = (v, R) => {
        const t = v.q !== 'd', V = {v: S(v.vol) || '?', c: S(v.cas) || '?', tv: S(v.tv) || '?', tn: S(v.tn) || '?', nom: S(v.qui) || '?'};
        const l = [[S(R.nom_table) || T('La table des noms'), T('Cherche {nom}. Tu y lis un volume et une case.', V), T('volume {v}, case {c}', V)],
            [S(R.nom_rep) || T('Le répertoire'), T('Demande le volume {v} et va à la case {c}. Toute sa vie de propriétaire tient sur une page.', V), t ? T('transcription : volume {tv}, n° {tn}', V) : T('inscription : volume {tv}, n° {tn}', V)],
            [t ? S(R.nom_trans) || T('La transcription') : S(R.nom_inscr) || T('L’inscription'), T('Demande le volume {tv}, n° {tn}.', V), t ? T('la vente, recopiée en entier') : T('la dette, avec le prêteur')],
            [T('L’acte du notaire'), S(v.notaire) ? T('Chez {n}, à la date écrite.', {n: S(v.notaire)}) : T('Son nom et la date sont en tête.'), T('l’original, série E')]];
        return R.ordre === 'court' && S(v.vol) && S(v.cas) ? l.slice(1) : l;
    };
    const lignesCase = (v, R) => (R.toutes ? arr(v.autres).filter(x => S(x.tv) || S(x.tn)) : []);
    const demandes = (v, R) => {
        const une = (q, tv, tn) => T('{nom}, volume {v}, n° {n}', {nom: q !== 'd' ? S(R.nom_trans) || T('Transcription') : S(R.nom_inscr) || T('Inscription'), v: tv || '?', n: tn || '?'});
        return [T('{nom}, volume {v}, case {c}', {nom: S(R.nom_rep) || T('Répertoire'), v: S(v.vol) || '?', c: S(v.cas) || '?'}), une(v.q, S(v.tv), S(v.tn)), ...lignesCase(v, R).map(x => une(x.quoi || 't', S(x.tv), S(x.tn)))];
    };
    const enTete = (v, ctx) => { const b = txtLieu(v.bureau), s = S(ctx.R.serie) || 'Q'; return b ? T('Bureau des hypothèques de {b}, série {s}.', {b, s}) : T('Bureau des hypothèques, série {s}.', {s}); };
    const ficheHtml = (v, ctx) => {
        const e = K.esc, l = demandes(v, ctx.R), titre = T('Demande en salle de lecture');
        const corps = ctx.R.mise === 'tableau' ? `<table border="1" cellpadding="6"><tr><th>${e(T('N°'))}</th><th>${e(T('Je demande'))}</th><th>${e(T('Vu'))}</th></tr>${l.map((x, i) => `<tr><td>${i + 1}</td><td>${e(x)}</td><td></td></tr>`).join('')}</table>`
            : ctx.R.mise === 'grand' ? l.map((x, i) => `<div style="border:2px solid #000;padding:14px;margin:10px 0;font-size:20px">${i + 1}. ${e(x)}</div>`).join('') : `<ol>${l.map(x => `<li>${e(x)}</li>`).join('')}</ol>`;
        return {titre, html: `<h1>${e(titre)}</h1><p>${e(enTete(v, ctx))}</p>${S(v.qui) ? `<p>${e(T('Au nom de {nom}', {nom: S(v.qui)}))}</p>` : ''}${corps}`};
    };

    K.ajouter({
        cle: 'hypotheques', n: 16, ico: '🏦', titre: 'Les hypothèques, de registre en registre', famille: 'terre',
        aide: 'Trois registres avant d’arriver à la vente. L’app garde le chemin et écrit la demande.',
        plus: 'la vente recopiée en entier, même si le notaire est perdu', moins: 'des registres lourds, presque jamais en ligne',
        pour: ['personne', 'terre'], annees: [1799, 1955], mots: 'hypothèques transcription inscription répertoire case volume vente dette série Q',
        champs: (v, ctx) => [
            {k: 'q', t: 'choix', l: 'Ce que tu suis', def: 't', choix: [['t', 'Une vente (transcription)'], ['d', 'Une dette (inscription)']], large: true},
            {k: 'qui', t: 'texte', l: 'Le nom cherché', max: 80}, {k: 'an', t: 'annee', l: 'Année, à peu près', min: 1600, max: 1990},
            {k: 'vol', t: 'texte', l: 'Volume du répertoire', max: 12}, {k: 'cas', t: 'texte', l: 'Case', max: 12},
            {k: 'tv', t: 'texte', l: 'Volume de l’acte', max: 12}, {k: 'tn', t: 'texte', l: 'Numéro', max: 12},
            {k: 'autres', t: 'lignes', l: 'Les autres lignes de la case', ajout: '＋ Une ligne', max: 30, large: true, def: [], si: () => !!ctx.R?.toutes, cols: [{k: 'quoi', t: 'choix', l: 'Quoi', def: 't', choix: [['t', 'vente'], ['d', 'dette']]}, {k: 'tv', t: 'texte', l: 'Volume'}, {k: 'tn', t: 'texte', l: 'Numéro'}]},
            {k: 'bureau', t: 'commune', l: 'Bureau des hypothèques', plus: true}, {k: 'vendeur', t: 'texte', l: 'Vendeur ou emprunteur', plus: true, max: 100},
            {k: 'acheteur', t: 'texte', l: 'Acheteur ou prêteur', plus: true, max: 100}, {k: 'notaire', t: 'texte', l: 'Notaire', plus: true, max: 100}, {k: 'jour', t: 'date', l: 'Date de l’acte', plus: true},
        ],
        exemple: () => ({q: 't', qui: 'Mazaud Pierre', an: 1868, vol: '42', cas: '17', tv: '315', tn: '28', bureau: {id: 0, n: 'Villeneuve'}}),
        exempleCtx: exempleSimple,
        remplir: ctx => (ctx.personne?.last ? {qui: nomRegistre(ctx.personne)} : {}),
        registre: (v, ctx) => ({titre: T('Le chemin, registre après registre'), cols: [[T('Registre'), 150], [T('Ce que tu fais'), 300], [T('Tu trouves'), 180]], lignes: etapes(v, ctx.R)}),
        dessin: (v, ctx) => ({forme: 'chemin', titre: T('Le chemin, registre après registre'), l: etapes(v, ctx.R).map((x, i) => ({y: i + 1, t: x[0], p: x[2], s: /\?/.test(x[2]) ? 'voir' : 'sur'}))}),
        lire(v, ctx) {
            const R = ctx.R, t = v.q !== 'd', an = N(v.an) || K.an(v.jour), c = [], qui = S(v.qui) || ctx.nom, trans = Number(R.avant_an) || 1856, rep = S(v.vol) && S(v.cas), acte = S(v.tv) && S(v.tn);
            if (K.pasDate(v.jour)) c.push(C('att', 'date', T('Date illisible'), K.pasDate(v.jour)));
            if (an && an < 1799) c.push(C('att', 'epoque', T('Les hypothèques commencent vers 1799'), T('Avant, cherche le contrôle des actes et l’insinuation, à l’enregistrement.'), {actions: [{a: 'lire', cle: 'avant1791', t: T('Lire le bureau avant 1791')}]}));
            else if (t && an && an < trans && R.avant) c.push(C('att', 'avant', T('Avant {y}, la vente n’y est pas toujours', Y(trans)), T('La transcription n’était souvent pas obligatoire : si rien n’apparaît, cherche chez le notaire et à l’enregistrement.')));
            const P = ctx.personne; if (an && P?.naissance?.y && an < P.naissance.y) c.push(C('att', 'ne', T('Avant sa naissance ?'), T('Sa fiche dit : naissance en {n}. Cherche au nom de ses parents.', {n: String(P.naissance.y)})));
            const V = {qui, v: S(v.vol), c: S(v.cas), tv: S(v.tv), tn: S(v.tn), y: String(an || '')};
            if (!rep) c.push(C('voir', 'table', T('Commence par la table des noms'), T('Elle donne le volume du répertoire et la case. Recopie-les ici.'), {actions: [piste(T('La table des hypothèques au nom de {qui}', V), T('Archives départementales, série Q : la table des noms, puis le répertoire.'))]}));
            const lettre = () => T('Madame, Monsieur,\n\nPourriez-vous me communiquer les registres suivants ? {tete}\n{l}\n\nJe vous remercie.', {tete: enTete(v, ctx), l: demandes(v, R).map(x => `- ${x}`).join('\n')});
            if (rep) {
                c.push(C(acte ? 'sur' : 'voir', 'demande', acte ? T('La demande est prête') : T('Ouvre la case {c} du volume {v}', V), acte ? T('Demande le répertoire, puis le registre : la fiche est prête.') : T('La case donne le volume et le numéro de l’acte. Recopie-les ici.'), {preuve: T('volume {v}, case {c}', V), actions: [
                    K.courrier(() => ({aqui: T('Archives départementales'), objet: T('Hypothèques : {qui}', V), lettre: lettre()})),
                    piste(T('Les hypothèques de {qui}', V), `${enTete(v, ctx)} ${demandes(v, R).join(' ; ')}.`)]}));
                if (acte && t) { c.push(C('voir', 'histoire', T('L’histoire de la terre'), T('L’acte dit souvent comment le vendeur l’avait eue : deux ou trois propriétaires plus haut d’un coup.'))); c.push(C('sur', 'prix', T('Le prix et les noms'), T('Vendeur, acheteur, leurs femmes, leurs métiers, leurs adresses.'))); }
                if (acte && !t) { c.push(C('sur', 'emprunt', T('Un emprunt'), T('À qui, combien, jusqu’à quand, et avec quelle terre en garantie.'))); c.push(C('prob', 'dot', T('Peut-être une dot'), T('La femme mariée avait souvent une garantie sur les biens du mari : le contrat de mariage est cité.'), {actions: [{a: 'regarde', acte: 'contract', y1: an ? an - 30 : undefined, y2: an || undefined, lieu: lieuDe(ctx)}]})); }
            }
            if (lignesCase(v, R).length) c.push(C('voir', 'case', plural(lignesCase(v, R).length, 'autre acte dans la case', 'autres actes dans la case'), T('Ils sont dans la demande : chacun peut nommer un héritier ou un voisin.')));
            const phrase = rep && acte ? (t ? T('{qui} : répertoire volume {v}, case {c} ; transcription volume {tv}, n° {tn}.', V) : T('{qui} : répertoire volume {v}, case {c} ; inscription volume {tv}, n° {tn}.', V)) : rep ? T('{qui} : répertoire des hypothèques volume {v}, case {c}.', V) : '';
            return {conclusions: c, phrase};
        },
        sources: [{t: 'Les hypothèques : table des noms, répertoire, puis registres (série Q)', sur: true}, {t: 'Loi du 23 mars 1855, articles 1 et 10 : ventes à transcrire à partir du 1er janvier 1856', url: 'https://archive.org/details/nouveauxcodesfr00frangoog', sur: true}],
        deja: [{t: '🗺 Cadastre', p: 'la terre vendue ou mise en garantie', aller: {liste: 'cadastre'}}, {t: '📜 Héritages des ancêtres', p: 'reçoit l’acte trouvé', aller: {liste: 'successions'}}],
        reglages: [
            {k: 'nom_table', t: 'texte', l: 'La table des noms s’appelle chez toi', def: ''}, {k: 'nom_rep', t: 'texte', l: 'Le répertoire s’appelle chez toi', def: ''},
            {k: 'nom_trans', t: 'texte', l: 'La transcription s’appelle chez toi', def: ''}, {k: 'nom_inscr', t: 'texte', l: 'L’inscription s’appelle chez toi', def: ''},
            {k: 'serie', t: 'texte', l: 'La série', def: 'Q'},
            {k: 'ordre', t: 'choix', l: 'L’ordre des étapes', def: 'normal', choix: [['normal', 'depuis la table', '✓ rien n’est sauté · ✗ une étape de plus'], ['court', 'directement au répertoire', '✓ quand tu as déjà le volume et la case · ✗ la table peut donner d’autres cases']]},
            {k: 'toutes', t: 'case', l: 'Garder toutes les lignes de la case', def: false},
            {k: 'avant', t: 'case', l: 'Prévenir pour les ventes anciennes', def: true},
            {k: 'avant_an', t: 'nombre', l: 'Toutes les ventes y sont à partir de', def: 1856, min: 1799, max: 1900, regle: true},
            {k: 'mise', t: 'choix', l: 'La mise en page de la fiche', def: 'liste', choix: [['liste', 'une liste'], ['tableau', 'un tableau à cocher'], ['grand', 'de grandes cases']]},
            {k: 'sortie', t: 'choix', l: 'La fiche de demande', def: 'imprimer', choix: [['imprimer', 'à imprimer', '✓ à poser sur la table · ✗ il faut une imprimante'], ['telephone', 'à garder sur le téléphone', '✓ sans papier · ✗ un fichier à retrouver']]},
        ],
        enplus: [
            {k: 'fiche', i: '🖨', t: 'La fiche de demande à imprimer', faire: async (v, ctx, api) => {
                const f = ficheHtml(v, ctx);
                if (ctx.R.sortie === 'telephone') await api.exporter('fiche-hypotheques.csv', [[enTete(v, ctx)], [S(v.qui)], ...demandes(v, ctx.R).map(x => [x])]); else await api.imprimer(f.titre, f.html);
            }},
            {k: 'parcelles', i: '🗺', t: 'L’acte trouvé relié à ses parcelles', si: v => !!(S(v.tv) && S(v.tn)), faire: async (v, ctx, api) => ({titre: T('Quelle parcelle ?'), vide: T('Aucune parcelle dans ta liste : ajoute-la dans « 🗺 Cadastre ».'),
                lignes: (await parcelles(api, ctx)).map(p => ({t: nomParcelle(p), p: p.lieu_dit || '', actions: [{a: 'moi', i: '🔗', t: T('Relier l’acte à cette parcelle'), faire: async (w, c, a) => {
                    const qui = n => { const m = trouver(c, n); return m?.id ? {id: m.id} : {txt: n}; }, vend = S(w.vendeur) || S(w.qui), ach = S(w.acheteur), people = [];
                    if (vend) people.push({...qui(vend), zone: 'main'}); if (ach) people.push({...qui(ach), zone: 'primary'});
                    const corps = {kind: w.q === 'd' ? 'autre' : 'vente', title: w.q === 'd' ? T('Inscription aux hypothèques') : T('Vente transcrite aux hypothèques'), date_text: S(w.jour) || String(w.an || ''), notary_text: S(w.notaire), office_text: enTete(w, c),
                        cote: demandes(w, c.R).join(' ; '), people, goods: [{kind: 'parcel', ref_id: p.id}]};
                    let id = 0; const poser = async () => { id = (await a.post('save_succession', corps))?.id || 0; }; await poser();
                    a.undoToast(T('L’acte est relié à la parcelle.'), {undo: async () => a.post('delete_succession', {id}), redo: poser});
                }}]}))})},
        ],
        revue: {t: 'Les ventes et partages à chercher aux hypothèques', aide: 'Les héritages de terres ou de maisons notés dans ta base, à partir de 1799.'},
        outils: {ficheHtml, demandes},
    });

    /* ═════════ 17. les adresses du registre militaire ═════════ */
    const RECENS = K.RECENSEMENTS.filter(y => y >= 1866);
    function adresses(v, ctx) {
        const l = [...arr(v.adresses).map(x => ({...x, src: 'm'})), ...(ctx.R.livret ? arr(v.livret).map(x => ({...x, src: 'l'})) : [])];
        return l.map((x, i) => ({id: x.id || i + 1, an: N(x.an), com: txtLieu(x.com), cid: Number(x.com?.id) || 0, bureau: S(x.bureau), src: x.src})).filter(x => x.an && x.com).sort((a, b) => a.an - b.an);
    }
    function aVoir(v, ctx) {
        const l = adresses(v, ctx), R = ctx.R; if (!l.length) return [];
        const marge = N(R.marge), suite = N(R.suite), dy = ctx.personne?.deces?.y || 9999, veux = arr(R.recens).map(Number);
        return RECENS.filter(y => veux.includes(y) && y >= l[0].an - marge && y <= l[l.length - 1].an + suite && y <= dy).map(y => {
            const c = [...l].reverse().find(x => x.an <= y) || l[0], autres = l.filter(x => Math.abs(x.an - y) <= marge).map(x => x.com);
            const av = [...l].reverse().find(x => x.an < c.an); if (c.an === y && av) autres.push(av.com);
            const coms = [...new Map([...autres, c.com].map(n => [K.cle(n), n])).values()];
            return {y, coms, bouge: coms.length > 1};
        });
    }
    const carteModele = (pts, titre) => (pts.length ? {forme: 'libre', titre, w: 520, h: 400, svg: ({pc, texte, trait, C: P}) => {
        const k = Math.cos(pts[0].lat * Math.PI / 180), X = p => p.lon * k, xs = pts.map(X), ys = pts.map(p => p.lat), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, e = Math.min(360 / (w || 1e-6), 300 / (h || 1e-6));
        const px = p => 260 + (w ? (X(p) - x0 - w / 2) * e : 0), py = p => 200 - (h ? (p.lat - y0 - h / 2) * e : 0), par = new Map(); pts.forEach(p => par.set(p.n, [...(par.get(p.n) || []), p.y]));
        return pts.slice(1).map((p, i) => pc(`trajet-${i}`, T('Un trajet'), trait(px(pts[i]), py(pts[i]), px(p), py(p), {c: P.bleu}))).join('')
            + [...par].map(([n, l], i) => { const p = pts.find(z => z.n === n); return pc(`lieu-${i}`, n, `<circle cx="${px(p).toFixed(1)}" cy="${py(p).toFixed(1)}" r="6" fill="${P.bleu}" stroke="${P.encre}" stroke-width="2"/>` + texte(px(p), py(p) - 14, [[n, l.filter(Boolean).join(', ')].filter(Boolean).join(' · ')])); }).join('');
    }} : null);
    async function carte(api, lieux, titre) {
        const r = await api.demander('lieux_geo', {l: lieux.map(x => ({id: x.cid || 0, n: x.com}))}), pts = [], sans = [];
        lieux.forEach((x, i) => { const g = arr(r?.l)[i]; if (g && g.lat != null) pts.push({lat: g.lat, lon: g.lon, n: x.com, y: x.an}); else sans.push(x.com); });
        return {titre, dessin: carteModele(pts, titre), vide: T('Aucune de ces communes n’est placée : ajoute-la dans Lieux, avec sa position.'), lignes: [...new Set(sans)].map(n => ({t: n, p: T('Cette commune n’est pas placée sur la carte.')}))};
    }
    const resid = x => ({a: 'evt', qui: 'moi', tag: 'RESI', date: String(x.an), lieu: {id: x.cid, n: x.com}, p: x.src === 'l' ? T('D’après le livret d’ouvrier.') : T('D’après le registre matricule.')});

    K.ajouter({
        cle: 'adresses', n: 17, ico: '🪖', titre: 'Les adresses du registre militaire', famille: 'armee',
        aide: 'L’armée notait ses déménagements : voici la commune à ouvrir pour chaque recensement.',
        plus: 'plus besoin de deviner où il vivait', moins: 'seulement les hommes, de 1867 à 1940 environ',
        pour: ['personne'], sexe: 'male', annees: [1867, 1940], mots: 'matricule localités successives domicile recensement livret ouvrier recrutement',
        champs: (v, ctx) => [
            {k: 'adresses', t: 'lignes', l: 'Les adresses du registre', ajout: '＋ Une adresse', max: 40, large: true, def: [], cols: [{k: 'an', t: 'annee', l: 'Année'}, {k: 'com', t: 'commune', l: 'Commune'}, ...(ctx.R?.bureau ? [{k: 'bureau', t: 'texte', l: 'Bureau de recrutement'}] : [])]},
            {k: 'livret', t: 'lignes', l: 'Les villes du livret d’ouvrier', ajout: '＋ Une ville', max: 30, large: true, def: [], si: () => !!ctx.R?.livret, cols: [{k: 'an', t: 'annee', l: 'Année'}, {k: 'com', t: 'commune', l: 'Commune'}]},
        ],
        exemple: () => ({adresses: [{an: 1894, com: {id: 0, n: 'Villeneuve'}}, {an: 1901, com: {id: 0, n: 'La Vergne'}}, {an: 1908, com: {id: 0, n: 'Montval'}}]}),
        exempleCtx: () => ({personne: {id: 0, first: 'Pierre', last: 'MAZAUD', gender: 'male', naissance: {y: 1873}}}),
        remplir: ctx => ({adresses: arr(ctx.personne?.evts).filter(e => e.tag === 'RESI' && e.y >= 1867 && e.y <= 1945 && e.lieu).map(e => ({an: e.y, com: {id: 0, n: e.lieu}}))}),
        registre: (v, ctx) => {
            const l = adresses(v, ctx), w = aVoir(v, ctx);
            const a = {titre: T('Les adresses écrites'), cols: [[T('Année'), 80], [T('Commune où il habite'), 300]], lignes: l.map(x => [String(x.an), x.com]), hl: -1};
            return w.length ? [a, {titre: T('La commune à ouvrir'), cols: [[T('Recensement'), 110], [T('Commune'), 300]], lignes: w.map(x => [String(x.y), x.bouge ? T('{a} : il bouge à cette date', {a: K.ouBien(x.coms)}) : x.coms[0]]), hl: -1}] : a;
        },
        dessin: (v, ctx) => { const l = adresses(v, ctx); return ctx.R.vue === 'tableau' || l.length < 2 ? null : {forme: 'chemin', titre: T('Son chemin'), l: l.slice(0, 30).map(x => ({y: x.an, t: x.com, p: x.src === 'l' ? T('livret d’ouvrier') : '', s: 'sur'}))}; },
        lire(v, ctx) {
            const P = ctx.personne, R = ctx.R, l = adresses(v, ctx), c = [], nom = ctx.nom;
            if (P?.gender === 'female') c.push(C('att', 'femme', T('Ce registre ne concerne que les hommes'), T('Pour elle, cherche le registre de son mari, de son père ou d’un frère.')));
            if (!l.length) { c.push(C('att', 'rien', T('Aucune adresse écrite'), T('Recopie au moins une année et une commune.'))); return {conclusions: c, phrase: ''}; }
            const a = l[0], z = l[l.length - 1];
            if (a.an < 1867 || z.an > 1945) c.push(C('att', 'epoque', T('Une année hors de ce registre'), T('Ces adresses se notent à partir de 1867, jusqu’à 1940 environ. Relis les années.')));
            if (P?.naissance?.y && a.an < P.naissance.y + 17) c.push(C('att', 'age', T('Trop jeune pour ce registre'), T('Sa fiche dit : né en {n}. Relis l’année {y}, ou le nom.', {n: String(P.naissance.y), y: String(a.an)})));
            if (P?.deces?.y && z.an > P.deces.y) c.push(C('att', 'mort', T('Une adresse après sa mort ?'), T('Sa fiche dit : mort en {d}. Relis, ou c’est un homonyme.', {d: String(P.deces.y)})));
            const w = aVoir(v, ctx);
            if (w.length) c.push(C('voir', 'recens', plural(w.length, 'recensement à lire, sans deviner', 'recensements à lire, sans deviner'), new Set(l.map(x => K.cle(x.com))).size > 1 ? T('Tu verras sa femme et ses enfants arriver, maison après maison.') : T('Toujours la même commune : cherche la même maison.'), {preuve: w.map(x => x.y).join(', '), actions: w.slice(0, 11).map(x => piste(T('Recensement de {y} : {c}', {y: String(x.y), c: K.ouBien(x.coms)}), T('Cherche {nom} et sa famille, maison après maison.', {nom})))}));
            else c.push(C('voir', 'recens', T('Aucun recensement dans ces années'), T('Change les recensements ou la marge dans les réglages.')));
            const coms = [...new Map(l.map(x => [K.cle(x.com), x.com])).values()];
            c.push(coms.length > 1 ? C('voir', 'naiss', T('Des naissances à chercher ailleurs'), T('D’une adresse à l’autre, un enfant a pu naître à {l}.', {l: T('{a} ou {b}', {a: coms.slice(0, -1).join(', '), b: coms[coms.length - 1]})}), {actions: coms.slice(0, 8).map(n => piste(T('Des naissances à {c}', {c: n}), T('Les tables de naissance de {c}, pendant qu’il y habite.', {c: n})))})
                : C('prob', 'naiss', T('Les naissances au même endroit'), T('Ses enfants sont sans doute nés à {c}.', {c: coms[0]})));
            c.push(C('sur', 'resid', T('Ses résidences datées'), T('Chaque adresse dit où il habitait cette année-là.'), {actions: l.slice(0, 12).map(resid)}));
            const bur = [...new Set(l.map(x => x.bureau).filter(Boolean))];
            if (R.bureau && bur.length > 1) c.push(C('voir', 'bureau', T('Il change de bureau de recrutement'), T('Des pièces peuvent être dans les deux : {l}.', {l: K.et(bur)}), {actions: [piste(T('Son registre au second bureau'), T('Vérifie s’il y a une autre fiche au nom de {nom} à {b}.', {nom, b: bur[bur.length - 1]}))]}));
            const suite = l.filter((x, i) => !i || K.cle(x.com) !== K.cle(l[i - 1].com)).map(x => T('{c} en {y}', {c: x.com, y: String(x.an)}));
            return {conclusions: c, phrase: coms.length < 2 && l.length > 1 ? T('{nom} habite {c} de {a} à {b}, d’après le registre matricule.', {nom, c: coms[0], a: String(a.an), b: String(z.an)}) : T('{nom} habite {l}, d’après le registre matricule.', {nom, l: K.et(suite)})};
        },
        sources: [{t: 'Le registre matricule : la case des localités successives', sur: true}],
        deja: [{t: '🪖 Informations militaires', p: 'le registre matricule sur la fiche', aller: {bloc: 'military'}}, {t: '🧾 Recensements', p: 'les foyers relevés', aller: {bloc: 'census'}}, {t: '🪖 Guide de lecture du registre matricule', p: 'explique chaque ligne', aller: {outil: 'guide-matricule'}}],
        reglages: [
            {k: 'recens', t: 'cases', l: 'Les recensements proposés', def: RECENS.map(String), choix: RECENS.map(y => [String(y), String(y)])},
            {k: 'marge', t: 'nombre', l: 'Marge autour d’un déménagement', def: 0, min: 0, max: 5, unite: 'ans', aide: 'Proche d’un déménagement, les deux communes sont proposées.'},
            {k: 'suite', t: 'nombre', l: 'Continuer après la dernière adresse', def: 14, min: 0, max: 40, unite: 'ans'},
            {k: 'livret', t: 'case', l: 'Ajouter les villes du livret d’ouvrier', def: false},
            {k: 'bureau', t: 'case', l: 'Prévenir s’il change de bureau de recrutement', def: false},
            {k: 'vue', t: 'choix', l: 'Montrer', def: 'chemin', choix: [['chemin', 'son chemin et le tableau', '✓ on suit les années · ✗ prend de la place'], ['tableau', 'le tableau seul', '✓ tient en peu de place · ✗ rien à voir']]},
            {k: 'carte', t: 'case', l: 'Proposer le chemin sur la carte', def: true},
        ],
        enplus: [
            {k: 'carte', i: '🗺', t: 'Le chemin sur la carte, année par année', si: (v, ctx) => !!ctx.R.carte && adresses(v, ctx).length > 0, faire: async (v, ctx, api) => carte(api, adresses(v, ctx), T('Son chemin sur la carte'))},
            {k: 'resid', i: '🏠', t: 'Des événements « Résidence » proposés sur la fiche', faire: async (v, ctx) => ({titre: T('Ses résidences'), vide: T('Aucune adresse écrite'), lignes: adresses(v, ctx).map(x => ({t: T('{c} en {y}', {c: x.com, y: String(x.an)}), annee: x.an, actions: [resid(x)]}))})},
        ],
        revue: {t: 'Les hommes dont le registre matricule est à lire ou à exploiter', aide: 'Nés entre 1847 et 1920.'},
        outils: {aVoir, carteModele},
    });

    /* ═════════ 24. l'acte perdu a des copies ═════════ */
    // [acte, clé, titre, ce qu'on y trouve, à partir de, jusqu'à, sorte dans la liste des inventaires, hommes seulement]
    const COPIES = [
        ['naiss', 'n_double', 'Le double du registre', 'Un des deux exemplaires partait au district, puis au greffe : c’est souvent la collection du département.', 1792, 0, 'ec'],
        ['naiss', 'n_table', 'La table de l’année et la table des dix ans', 'Même sans l’acte, elles prouvent le nom et la date.', 1792, 0, 'td'],
        ['naiss', 'n_dossier', 'Le dossier de son mariage', 'La copie de son acte de naissance y était jointe.', 1804, 0, 'ec'],
        ['naiss', 'n_catho', 'Le registre de catholicité', 'Le baptême, gardé par la paroisse.', 1792, 0, 'rel'],
        ['naiss', 'n_matricule', 'Le registre matricule, si c’est un homme', 'Sa date et sa commune de naissance.', 1867, 0, 'mil', 1],
        ['naiss', 'n_deces', 'Son acte de décès ou celui de ses enfants', 'Un âge, parfois une commune.', 1792, 0, 'ec'],
        ['notaire', 'a_enreg', 'Le registre de l’enregistrement', 'Un résumé de l’acte, avec les noms et la somme.', 1791, 0, 'enr'],
        ['notaire', 'a_repert', 'Le répertoire du notaire', 'La liste de ses actes, jour après jour ; son double est au greffe (8 U).', 1791, 0, 'not'],
        ['notaire', 'a_controle', 'Le contrôle des actes', 'La même chose avant 1791, en série C.', 1693, 1791, 'enr'],
        ['notaire', 'a_insin', 'L’insinuation', 'Donations et testaments, recopiés.', 1703, 1791, 'enr'],
        ['notaire', 'a_invent', 'L’inventaire après décès de l’un ou de l’autre', 'Il cite les papiers de la maison.', 1600, 0, 'not'],
        ['notaire', 'a_proces', 'Le dossier d’un procès', 'On y joignait souvent l’acte.', 1600, 0, 'jus'],
        ['vente', 'v_hypo', 'Les hypothèques', 'La vente recopiée en entier, quand elle a été transcrite.', 1799, 0, 'hyp'],
        ['vente', 'v_enreg', 'Le registre de l’enregistrement', 'Un résumé : vendeur, acheteur, prix.', 1791, 0, 'enr'],
        ['vente', 'v_cadastre', 'La matrice du cadastre', 'La terre change de compte.', 1810, 0, 'cad'],
        ['vente', 'v_centieme', 'Le centième denier', 'Les biens qui changent de main, avant 1791.', 1703, 1791, 'enr'],
        ['vente', 'v_suivante', 'La vente suivante', 'Elle dit souvent d’où vient la terre.', 1600, 0, 'not'],
        ['vente', 'v_repert', 'Le répertoire du notaire', 'La date et le numéro de l’acte.', 1791, 0, 'not'],
    ];
    const ACTES24 = {naiss: ['Un acte de naissance', 'L’acte de naissance de {y}', 'birth'], notaire: ['Un acte de notaire', 'L’acte de notaire de {y}', 'contract'], vente: ['Une vente de terre', 'La vente de terre de {y}', 'succession']};
    function copies(v, ctx) {
        const R = ctx.R, q = ACTES24[v.q] ? v.q : 'naiss', an = N(v.an), femme = ctx.personne?.gender === 'female';
        const base = COPIES.filter(x => x[0] === q).map(([, k, t, p, de, a, sorte, h]) => ({k, t: T(t), p: T(p), de, a, sorte, h}));
        const miennes = arr(R.miennes).map((x, i) => ({k: `m_${i + 1}`, t: S(x.t), p: S(x.p), de: N(x.de), a: N(x.a), sorte: '', acte: x.acte})).filter(x => x.t && (!x.acte || x.acte === 'tous' || x.acte === q));
        const rang = arr(R.ordre).map(x => S(x.k));
        let l = [...base, ...miennes].filter(x => !arr(R.absentes).includes(x.k) && !(x.h && femme));
        if (rang.length) l.sort((a, b) => (rang.indexOf(a.k) + 1 || 99) - (rang.indexOf(b.k) + 1 || 99));
        l = l.map(x => ({...x, hors: an && x.de && an < x.de ? T('Pas avant {y}.', Y(x.de)) : an && x.a && an > x.a ? T('Plus après {y}.', Y(x.a)) : ''}));
        return {q, an, l, ok: l.filter(x => !x.hors), vu: arr(v.vu)};
    }
    const chargerInventaires = async () => { await root.LCNDA_LAZY?.load?.('regardeLa'); return root.LCNDA_EXT?.regardeUi?.load?.() || null; };
    /** les cotes de chaque copie, d'après la liste officielle : la commune d'abord, sinon le département */
    function cotes(X, v, ctx) {
        const d = copies(v, ctx), L = ctx.lieu || {};
        let ins = String(L.insee || ''), dep = ins ? ins.slice(0, ins.startsWith('97') ? 3 : 2) : /^(\d\d\d?|2[AB])$/.test(String(L.dep || '')) ? String(L.dep) : '';
        if (!dep && L.n) { const t = X.towns(L.n).filter(x => K.cle(x.name) === K.cle(L.n)); if (t.length === 1) { ins = t[0].ins; dep = t[0].dep; } }
        if (!dep) return {titre: T('Les cotes de chaque copie'), vide: T('Il faut la commune, ou au moins le département : ouvre cette lecture depuis un lieu.'), lignes: []};
        const lignes = d.ok.map(x => {
            const o = {k: [x.sorte], dep, from: d.an || 0, to: d.an || 0, limit: 3};
            let r = x.sorte && ins ? X.search({...o, ins}) : null; if (x.sorte && !r?.total) r = X.search(o);
            return {t: x.t, p: r?.rows?.length ? r.rows.map(z => T('{c} : {t}', {c: z.cote || '—', t: z.title})).join(' · ') : T('Rien dans la liste officielle pour ces années : demande aux archives.')};
        });
        return {titre: T('Les cotes de chaque copie'), texte: T('La liste dit quel registre ouvrir, pas si le nom y est.'), lignes};
    }

    K.ajouter({
        cle: 'copies', n: 24, ico: '🔁', titre: 'L’acte perdu a des copies', famille: 'actes',
        aide: 'Avant d’écrire « perdu », il reste des doubles. Coche ce que tu as déjà vu.',
        plus: 'on n’abandonne plus trop tôt', moins: 'les dates de début changent un peu d’un endroit à l’autre',
        pour: ['personne', 'lieu'], annees: [1600, 1945], mots: 'acte perdu double greffe tables dossier mariage répertoire enregistrement hypothèques brûlé lacune',
        champs: (v, ctx) => {
            const d = copies(v, {...ctx, R: ctx.R || {}});
            return [
                {k: 'q', t: 'choix', l: 'Quel acte manque ?', def: 'naiss', choix: Object.entries(ACTES24).map(([k, a]) => [k, a[0]]), large: true},
                {k: 'an', t: 'annee', l: 'Vers quelle année', min: 1500, max: 2000},
                {k: 'vu', t: 'cases', l: 'Ce que tu as déjà vu', def: [], large: true, choix: (ctx.R?.cacher ? d.ok : d.l).map(x => [x.k, x.t, x.hors || x.p])},
            ];
        },
        exemple: () => ({q: 'naiss', an: 1842, vu: ['n_double']}),
        exempleCtx: () => ({personne: {id: 0, first: 'Pierre', last: 'MAZAUD', gender: 'male'}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => (ctx.personne?.naissance?.y ? {q: 'naiss', an: ctx.personne.naissance.y} : {}),
        registre: (v, ctx) => { const d = copies(v, ctx); return {titre: T('Les copies possibles'), cols: [[T('Vu'), 50], [T('Où'), 300], [T('Quand'), 130]], lignes: (ctx.R.cacher ? d.ok : d.l).map(x => [d.vu.includes(x.k) && !x.hors ? '✓' : '', x.t, x.hors || '—'])}; },
        lire(v, ctx) {
            const R = ctx.R, d = copies(v, ctx), A = ACTES24[d.q], c = [];
            if (!d.an) return {conclusions: [C('att', 'an', T('Il manque l’année'), T('Elle dit quelles copies ont pu exister.'))], phrase: ''};
            if (!d.ok.length) return {conclusions: [C('att', 'aucune', T('Aucune copie pour cette année'), T('Relis l’année, ou ajoute une copie à toi dans les réglages.'))], phrase: ''};
            const vus = d.ok.filter(x => d.vu.includes(x.k)), reste = d.ok.filter(x => !d.vu.includes(x.k)), assez = N(R.assez), fini = !reste.length || (assez > 0 && vus.length >= assez), y = String(d.an);
            if (d.an > ctx.annee - 100 && d.q === 'naiss') c.push(C('att', 'recent', T('Une naissance récente'), T('Certains de ces registres ne sont pas encore ouverts au public.')));
            const acte = T(A[1], {y});
            if (!fini) {
                const n = reste[0], a = k => reste.some(x => x.k === k);
                c.push(C('voir', 'reste', plural(reste.length, 'endroit avant de le dire perdu', 'endroits avant de le dire perdu'), T('Le prochain : {t}. {p}', {t: n.t, p: n.p}), {actions: [
                    piste(T('{a} : chercher ailleurs', {a: acte}), reste.map(x => x.t).join(' ; ')), {a: 'regarde', acte: A[2], y1: d.an, y2: d.an, lieu: lieuDe(ctx)},
                    ...(a('v_hypo') ? [{a: 'lire', cle: 'hypotheques', v: {q: 't', an: d.an}, t: T('Suivre les hypothèques')}] : []),
                    ...(a('n_dossier') ? [{a: 'lire', cle: 'mariage', t: T('Lire le dossier du mariage')}] : []),
                    ...(a('n_catho') ? [{a: 'lire', cle: 'eglise', v: {an: d.an}, t: T('Chercher le baptême')}] : [])]}));
            } else c.push(C(reste.length ? 'prob' : 'sur', 'reste', reste.length ? T('Assez de copies vues') : T('Tout est vu'), reste.length ? T('Tu en as vu assez d’après tes réglages. Il en reste à voir : {l}.', {l: reste.map(x => x.t).join(' ; ')}) : T('Tu peux écrire « acte perdu », avec la liste de ce que tu as regardé.'), {actions: [{a: 'note', p: T('{a} : acte perdu. Vu : {l}.', {a: acte, l: vus.map(x => x.t).join(' ; ')})}]}));
            if (vus.length) c.push(C('sur', 'vus', T('{n} sur {t} déjà vus', {n: vus.length, t: d.ok.length}), T('Note chaque endroit : il ira dans « 🚫 Recherches sans résultat », avec la date.'), {actions: vus.slice(0, 12).map(x => ({a: 'vu', ou: x.t, y1: d.an, y2: d.an, p: T('{a} : rien trouvé.', {a: acte}), t: T('Noter « {t} »', {t: x.t})}))}));
            return {conclusions: c, phrase: !fini ? (reste.length > 1 ? T('{a} n’est pas trouvé ; il reste des copies à chercher : {n}.', {a: acte, n: reste.length}) : T('{a} n’est pas trouvé ; une copie possible reste à chercher.', {a: acte}))
                : reste.length ? T('{a} n’est pas trouvé ; copies déjà vues sans résultat : {n}.', {a: acte, n: vus.length}) : T('{a} est perdu : copies possibles regardées sans résultat : {n}.', {a: acte, n: vus.length})};
        },
        sources: [{t: 'Code civil de 1804, article 43', url: 'https://archive.org/details/10548846bsb', sur: true}, {t: 'Liste officielle des inventaires (3 Q, 4 Q, 8 U, 2 C)', url: 'https://www.data.gouv.fr/datasets/liste-des-inventaires-darchives-departementales-sur-francearchives', sur: true}],
        deja: [{t: '📚 Regarde là', p: 'donne la cote', aller: {bloc: 'regarde_la'}}, {t: '🚫 Recherches sans résultat', p: 'garde ce qui est vu', aller: {module: 'enquetes', onglet: 'enquetes'}}, {t: '🕳 Registres perdus', p: 'dans la Battue, commune par commune', aller: {module: 'enquetes', onglet: 'battues'}}],
        reglages: [
            {k: 'ordre', t: 'lignes', l: 'L’ordre des copies', max: 30, ajout: '＋ Mettre en tête', def: [], cols: [{k: 'k', t: 'choix', l: 'Copie', vide: true, choix: COPIES.map(x => [x[1], x[2]])}]},
            {k: 'miennes', t: 'lignes', l: 'Tes copies à toi', max: 20, ajout: '＋ Une copie', def: [], cols: [{k: 't', t: 'texte', l: 'Où', ph: 'Ex. les papiers de famille'}, {k: 'p', t: 'texte', l: 'Ce qu’on y trouve'}, {k: 'acte', t: 'choix', l: 'Pour', def: 'tous', choix: [['tous', 'tous les actes'], ...Object.entries(ACTES24).map(([k, a]) => [k, a[0]])]}, {k: 'de', t: 'annee', l: 'À partir de'}, {k: 'a', t: 'annee', l: 'Jusqu’à'}]},
            {k: 'absentes', t: 'cases', l: 'Ce qui n’existe pas dans ton département', def: [], choix: COPIES.map(x => [x[1], x[2]])},
            {k: 'cacher', t: 'case', l: 'Cacher ce qui n’existait pas cette année-là', def: false},
            {k: 'assez', t: 'nombre', l: 'Combien de copies suffisent pour conclure', def: 0, min: 0, max: 30, aide: '0 : toutes.'},
        ],
        enplus: [
            {k: 'cotes', i: '🏷', t: 'Les cotes de chaque copie, prises dans la liste officielle', faire: async (v, ctx, api) => { const X = await chargerInventaires(); if (!X) return void api.toast(T('La liste des inventaires n’est pas là.')); return cotes(X, v, ctx); }},
            {k: 'phrase', i: '📝', t: 'La phrase « acte perdu », avec la liste de ce qui est vu', faire: async (v, ctx) => {
                const d = copies(v, ctx), vus = d.ok.filter(x => d.vu.includes(x.k)), a = T(ACTES24[d.q][1], {y: String(d.an || '?')}), l = vus.map(x => x.t).join(' ; ');
                if (!vus.length) return {titre: T('La phrase « acte perdu »'), vide: T('Coche d’abord ce que tu as vu.'), lignes: []};
                const p = d.ok.length > vus.length ? T('{a} : pas encore perdu. Vu sans résultat : {l}.', {a, l}) : T('{a} : acte perdu. Vu : {l}.', {a, l});
                return {titre: T('La phrase « acte perdu »'), lignes: [{t: p, actions: [{a: 'note', p}]}]};
            }},
        ],
        revue: {t: 'Les actes notés introuvables', aide: 'D’après « 📚 Regarde là » : des copies restent à voir.'},
        outils: {copies, cotes},
    });

    /* ═════════ 25. les registres de l'Église après 1792 ═════════ */
    const CATHO = {'01': ['Ain', '111 J 1-1358', 1792, 1919], '13': ['Bouches-du-Rhône', '35 J', 1791, 1923], '30': ['Gard', '134 J 1-369', 1793, 1985], '33': ['Gironde', '13 J 1-887', 1792, 1915], '34': ['Hérault', '163 J 1-531', 1790, 1952],
        '37': ['Indre-et-Loire', '1 J 1521 et 1 J 1615', 1804, 1904, [[1804, 1840], [1883, 1904]]], '86': ['Vienne', '20 J 1-1232', 1792, 1899], '93': ['Seine-Saint-Denis', '', 1801, 1899]};
    const depDe = ctx => { const i = String(ctx.lieu?.insee || ''), d = i ? i.slice(0, 2) : String(ctx.lieu?.dep || '').padStart(2, '0'); return CATHO[d] ? d : /^\d/.test(d) && d !== '00' ? 'x' : ''; };
    const plagesCatho = c => c[4] || [[c[2], c[3]]];
    const annees25 = c => K.et(plagesCatho(c).map(([a, b]) => `${a}-${b}`));
    const trop25 = (v, ctx) => { const n = N(ctx.R.cent), y = N(v.an) || K.an(v.bapt) || ctx.personne?.naissance?.y || 0; return n > 0 && y > ctx.annee - n; };
    const parrains = v => [[S(v.parrain), S(v.lien_p), 'm'], [S(v.marraine), S(v.lien_m), 'f']].filter(x => x[0]);
    const roleDe = ([n, l, s]) => (s === 'm' ? T('Parrain : {n}', {n: [n, l].filter(Boolean).join(', ')}) : T('Marraine : {n}', {n: [n, l].filter(Boolean).join(', ')}));
    /** la fiche à proposer pour un parrain ou une marraine, quand le lien écrit dit où la mettre */
    function placeDe(ecritNom, lien, sexe, ctx) {
        const o = K.nom(ecritNom), l = plat(lien).replace(/^(son|sa) /, ''), base = {a: 'personne', first: o.first, last: o.last, gender: sexe === 'f' ? 'female' : 'male'};
        if (trouver(ctx, ecritNom) || !o.first) return null;
        if (/^grand.?(pere|mere)/.test(l)) return ctx.pere?.id ? {...base, lien: 'parent', de: ctx.pere.id} : null;
        if (/^(oncle|tante)/.test(l)) { const g = arr(ctx.personne?.grands).find(x => x.id && K.cle(x.last) === K.cle(o.last)); return g ? {...base, lien: 'child', de: g.id} : null; }
        if (/^(frere|soeur)/.test(l)) return ctx.pere?.id ? {...base, lien: 'child', de: ctx.pere.id} : null;
        return null;
    }

    K.ajouter({
        cle: 'eglise', n: 25, ico: '⛪', titre: 'Les registres de l’Église après 1792', famille: 'actes',
        aide: 'Les curés ont continué à écrire. On y trouve le parrain, la marraine et leur lien.',
        plus: 'un secours quand l’état civil a brûlé, et des parrains en plus', moins: 'huit départements seulement les nomment dans la liste',
        pour: ['personne', 'lieu'], annees: [1790, 1985], mots: 'catholicité baptême parrain marraine paroisse évêché diocèse curé',
        champs: (v, ctx) => [
            {k: 'dep', t: 'choix', l: 'Où ?', def: depDe(ctx) || 'x', choix: [...Object.entries(CATHO).map(([k, c]) => [k, c[0]]), ['x', 'un autre département']]},
            {k: 'an', t: 'annee', l: 'Année', min: 1700, max: 2025},
            {k: 'enfant', t: 'texte', l: 'Prénoms au baptême', max: 100}, {k: 'bapt', t: 'date', l: 'Date du baptême'}, {k: 'ne', t: 'date', l: 'Naissance à la mairie'},
            {k: 'nom_bapt', t: 'texte', l: 'Nom de famille au baptême', max: 60, plus: true},
            {k: 'parrain', t: 'texte', l: 'Parrain', max: 100}, {k: 'lien_p', t: 'texte', l: 'Lien du parrain', ph: 'Ex. son oncle', max: 60},
            {k: 'marraine', t: 'texte', l: 'Marraine', max: 100}, {k: 'lien_m', t: 'texte', l: 'Lien de la marraine', ph: 'Ex. sa grand-mère', max: 60},
        ],
        exemple: () => ({dep: '01', an: 1812, enfant: 'Marie', bapt: '12 mai 1812', ne: '11 mai 1812', parrain: 'Pierre Mazaud', lien_p: 'son oncle', marraine: 'Jeanne Lacombe', lien_m: 'sa grand-mère'}),
        exempleCtx: () => ({personne: {id: 0, first: 'Marie', last: 'LACOMBE', gender: 'female', naissance: {y: 1812, date: '11 mai 1812'}}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => { const n = ctx.personne?.naissance || {}; return {...(depDe(ctx) ? {dep: depDe(ctx)} : {}), ...(n.y ? {an: n.y, ne: n.date || ''} : {})}; },
        registre: (v, ctx) => (trop25(v, ctx) ? {titre: T('Le registre de la paroisse'), texte: '…'} : {titre: T('Le registre de la paroisse'), cols: [[T('Ce qu’il écrit'), 160], [T('Recopié'), 300]],
            lignes: [[T('Baptisé'), [S(v.enfant), S(v.nom_bapt)].filter(Boolean).join(' ') || '—'], [T('Date'), S(v.bapt) || String(v.an || '—')], [T('Parrain'), [S(v.parrain), S(v.lien_p)].filter(Boolean).join(', ') || '—'], [T('Marraine'), [S(v.marraine), S(v.lien_m)].filter(Boolean).join(', ') || '—']]}),
        lire(v, ctx) {
            const R = ctx.R, P = ctx.personne, x = CATHO[S(v.dep)], y = N(v.an) || K.an(v.bapt), c = [];
            if (trop25(v, ctx)) return {conclusions: [C('att', 'recent', T('Rien pour les naissances de moins de {n} ans', {n: N(R.cent)}), T('La lecture ne montre rien sur ces personnes.'))], phrase: ''};
            if (!y) return {conclusions: [C('att', 'an', T('Il manque l’année'), T('Les registres gardés ne couvrent pas toutes les années.'))], phrase: ''};
            if (y < 1790) c.push(C('att', 'avant', T('Avant 1792, c’est le registre ordinaire'), T('Le curé tenait alors les registres de baptême : ils sont avec l’état civil ancien.')));
            const ou = R.premier === 'paroisse' ? T('Commence par la paroisse, puis l’évêché et les Archives départementales.') : R.premier === 'eveche' ? T('Commence par l’évêché, puis la paroisse et les Archives départementales.') : T('Commence par les Archives départementales, puis la paroisse et l’évêché.');
            const ecrire = K.courrier(() => ({aqui: R.premier === 'paroisse' ? T('Paroisse') : R.premier === 'eveche' ? T('Évêché, archives du diocèse') : T('Archives départementales'), objet: T('Registre de catholicité de {y}', Y(y)), lettre: T('Madame, Monsieur,\n\nConservez-vous les registres de catholicité de {lieu} pour l’année {y} ? Je cherche le baptême de {nom}.\n\nJe vous remercie.', {lieu: ctx.lieu?.n || '…', y: String(y), nom: ctx.nom})}));
            const dedans = x && plagesCatho(x).some(([a, b]) => y >= a && y <= b);
            if (!x) c.push(C('voir', 'ou', T('Pas dans la liste officielle'), T('Demande aux Archives départementales (souvent en série J), puis à la paroisse ou à l’évêché.'), {actions: [ecrire]}));
            else if (!dedans) c.push(C('att', 'ou', T('{d} : pas pour {y}', {d: x[0], y: String(y)}), T('Les registres de la liste couvrent {a}. {o}', {a: annees25(x), o: ou}), {actions: [ecrire]}));
            else c.push(C('sur', 'ou', x[1] ? T('{d} : {c}', {d: x[0], c: x[1]}) : T('{d} : cote absente de la liste', {d: x[0]}), T('Registres de catholicité, {a}, d’après la liste officielle. {o}', {a: annees25(x), o: ou}), {preuve: x[1], actions: [piste(T('Le baptême de {nom}, {y}', {nom: ctx.nom, y: String(y)}), x[1] ? T('Archives départementales, {c}, année {y}.', {c: x[1], y: String(y)}) : T('Archives départementales, registres de catholicité, année {y}.', Y(y))), ecrire]}));
            const pm = parrains(v);
            if (pm.length) c.push(C('sur', 'parrains', pm.length > 1 ? T('Le parrain et la marraine') : pm[0][2] === 'm' ? T('Le parrain') : T('La marraine'), pm.some(z => z[1]) ? T('L’état civil ne les donne pas. Ici, le lien est écrit, et ils étaient en vie ce jour-là.') : T('L’état civil ne les donne pas. Ils sont nommés au baptême.'),
                {preuve: pm.map(z => [z[0], z[1]].filter(Boolean).join(', ')).join(' ; '), actions: [{a: 'evt', qui: 'moi', tag: 'BAPM', date: date(v.bapt) ? S(v.bapt) : String(y), lieu: lieuDe(ctx), p: pm.map(roleDe).join(' · ')}]}));
            const b = date(v.bapt), m = date(v.ne), comp = arr(R.comparer);
            for (const [k, s] of [['bapt', v.bapt], ['ne', v.ne]]) if (K.pasDate(s)) c.push(C('att', `date-${k}`, T('Date illisible'), K.pasDate(s)));
            if (comp.includes('date') && b && m) {
                const j = K.jours(m, b);
                if (j != null && j < 0) c.push(C('att', 'dates', T('Un baptême avant la naissance ?'), T('Le baptême précède la naissance : relis les deux dates, ou ce n’est pas le même enfant.')));
                else if (j != null && j <= 30) c.push(C('prob', 'dates', T('Le baptême suit la naissance'), plural(j, 'jour entre les deux.', 'jours entre les deux.')));
                else if (j != null) c.push(C('voir', 'dates', T('Un baptême tardif'), T('{n} jours après la naissance : un frère ou une sœur du même prénom ?', {n: j})));
                else if (b.y !== m.y) c.push(C('voir', 'dates', T('Deux années différentes'), T('Vérifie qu’il s’agit du même enfant.')));
            }
            const pr = K.cle(S(v.enfant)).split(' ')[0], fp = K.cle(P?.first).split(' ')[0];
            if (comp.includes('prenoms') && pr && fp && !K.cle(P.first).split(' ').includes(pr)) c.push(C('voir', 'prenoms', T('Un autre prénom au baptême'), T('La fiche dit {a}, le curé écrit {b} : le même enfant, ou un autre ?', {a: P.first, b: S(v.enfant)}), {actions: [{a: 'nom', qui: 'moi', last: P.last, first: S(v.enfant)}]}));
            if (comp.includes('orthographe') && S(v.nom_bapt) && P?.last && K.cle(v.nom_bapt) !== K.cle(P.last)) c.push(C('voir', 'ortho', T('Le nom est écrit autrement'), T('{a} sur la fiche, {b} au baptême.', {a: P.last, b: S(v.nom_bapt)}), {actions: [{a: 'nom', qui: 'moi', last: S(v.nom_bapt), first: P.first}]}));
            if (dedans) c.push(C('prob', 'secours', T('Une naissance de secours'), T('Si l’acte de la mairie a brûlé, le baptême donne le jour à un ou deux jours près.'), {actions: !P?.naissance?.date && date(v.bapt) ? [{a: 'evt', qui: 'moi', tag: 'BIRT', date: date(v.ne) ? S(v.ne) : K.dateVers(y), lieu: lieuDe(ctx), p: T('D’après le baptême.')}] : []}));
            if (R.mariages) c.push(C('voir', 'mariages', T('Les mariages à l’église, à côté'), T('Un mariage de parents peut être dans la paroisse voisine : « ＋ En plus » donne les communes proches.')));
            const V = {nom: ctx.nom, d: b ? K.dit(b) : String(y), p: S(v.parrain), m: S(v.marraine)};
            const phrase = !S(v.bapt) && !pm.length ? '' : V.p && V.m ? T('{nom} : baptême du {d} ; parrain {p}, marraine {m}.', V) : V.p ? T('{nom} : baptême du {d} ; parrain {p}.', V) : V.m ? T('{nom} : baptême du {d} ; marraine {m}.', V) : T('{nom} : baptême du {d}.', V);
            return {conclusions: c, phrase};
        },
        sources: [{t: 'Liste officielle des inventaires', url: 'https://www.data.gouv.fr/datasets/liste-des-inventaires-darchives-departementales-sur-francearchives', sur: true}],
        deja: [{t: '📮 Actes à demander', p: 'la lettre aux archives du diocèse', aller: {liste: 'courriers'}}],
        reglages: [
            {k: 'premier', t: 'choix', l: 'Où chercher en premier', def: 'dep', choix: [['dep', 'le département', '✓ une salle de lecture · ✗ pas toujours déposé'], ['paroisse', 'la paroisse', '✓ tout près · ✗ horaires courts'], ['eveche', 'l’évêché', '✓ garde souvent le double · ✗ réponse lente']]},
            {k: 'comparer', t: 'cases', l: 'Comparer le baptême et la naissance', def: ['date', 'prenoms', 'orthographe'], choix: [['date', 'la date'], ['prenoms', 'les prénoms'], ['orthographe', 'l’orthographe']]},
            {k: 'mariages', t: 'case', l: 'Repérer les mariages d’église des communes voisines', def: false},
            {k: 'km', t: 'nombre', l: 'Communes voisines : à moins de', def: 10, min: 1, max: 50, unite: 'km'},
            {k: 'cent', t: 'nombre', l: 'Rien pour les naissances de moins de', def: 100, min: 50, max: 150, unite: 'ans', regle: true},
        ],
        enplus: [
            {k: 'proposer', i: '👶', t: 'Le parrain et la marraine proposés sur l’arbre', si: (v, ctx) => !trop25(v, ctx), faire: async (v, ctx) => ({titre: T('Le parrain et la marraine'), vide: T('Recopie d’abord leurs noms.'),
                lignes: parrains(v).map(z => { const [n, l, s] = z, m = trouver(ctx, n), f = placeDe(n, l, s, ctx), role = roleDe(z);
                    return {t: role, p: m ? T('{n} est déjà dans ta famille.', {n: m.n}) : f ? T('D’après le lien écrit, voici où la fiche irait : vérifie avant.') : T('Le lien ne suffit pas pour placer la fiche : garde une note.'), person_id: m?.id || undefined, actions: [...(f ? [f] : []), {a: 'note', p: role}]}; })})},
            {k: 'voisines', i: '📍', t: 'Les communes voisines à regarder', si: (v, ctx) => !!ctx.R.mariages && !trop25(v, ctx), faire: async (v, ctx, api) => {
                const r = await api.demander('communes_voisines', {id: ctx.lieu?.id || 0, n: ctx.lieu?.n || '', km: ctx.R.km});
                return {titre: T('Les communes proches'), vide: T('Aucune commune proche trouvée dans tes lieux, ou le lieu n’est pas placé sur la carte.'), lignes: arr(r?.lignes).map(x => ({t: x.n, p: T('à {n} km', {n: x.km}), actions: [piste(T('Les mariages à l’église de {c}', {c: x.n}), T('Registres de catholicité de {c}, vers {y}.', {c: x.n, y: String(v.an || '?')}))]}))};
            }},
        ],
        revue: {t: 'Les naissances sans jour, là où la liste a des registres', aide: 'Huit départements, plus de cent ans.'},
        outils: {placeDe},
    });

    /* ═════════ 26. le tableau des habitants de l'an IV ═════════ */
    const habitants = v => arr(v.habitants).map((h, i) => ({...h, id: h.id || i + 1, nom: S(h.nom), age: N(h.age), arrive: N(h.arrive), de: txtLieu(h.de), deId: Number(h.de?.id) || 0})).filter(h => h.nom);
    const prenomNom = s => K.nomAffiche(K.nom(s)) || s;
    const annee4 = ctx => Number(ctx.R.annee) || 1795;

    K.ajouter({
        cle: 'an4', n: 26, ico: '🏘', titre: 'Le tableau des habitants de l’an IV', famille: 'listes',
        aide: 'Fin 1795, chaque commune devait lister ses habitants de plus de douze ans.',
        plus: 'dit d’où vient quelqu’un, et quand il est arrivé', moins: 'rarement gardé, et rarement nommé dans les inventaires',
        pour: ['lieu', 'personne'], annees: [1795, 1800], mots: 'an IV habitants tableau vendémiaire population âge métier arrivé commune',
        champs: (v, ctx) => {
            const k = arr(ctx.R?.cols);
            return [{k: 'habitants', t: 'lignes', l: 'Les lignes du tableau', ajout: '＋ Une personne', max: 80, large: true, def: [], cols: [
                {k: 'nom', t: 'texte', l: 'Nom', ph: 'Ex. Mazaud Pierre', max: 80}, {k: 'age', t: 'nombre', l: 'Âge', min: 0, max: 120, unite: 'ans'},
                ...(k.includes('metier') ? [{k: 'metier', t: 'texte', l: 'Métier'}] : []), ...(k.includes('logement') ? [{k: 'logement', t: 'texte', l: 'Logement'}] : []),
                ...(k.includes('arrive') ? [{k: 'arrive', t: 'annee', l: 'Ici depuis (vide : depuis la naissance)'}] : []), ...(k.includes('de') ? [{k: 'de', t: 'commune', l: 'Commune d’avant (si c’est écrit)'}] : []),
            ]},
            {k: 'autres', t: 'lignes', l: 'Une liste d’avant ou d’après', ajout: '＋ Un nom', max: 80, large: true, def: [], si: () => !!ctx.R?.listes, cols: [{k: 'nom', t: 'texte', l: 'Nom'}, {k: 'an', t: 'annee', l: 'Année de la liste'}]}];
        },
        exemple: () => ({habitants: [{nom: 'Mazaud Pierre', age: 47, metier: 'cultivateur', arrive: ''}, {nom: 'Durand Louis', age: 34, metier: 'tisserand', arrive: 1789, de: {id: 0, n: 'Montval'}}, {nom: 'Lacombe Marie', age: 19, metier: 'servante', arrive: 1793}]}),
        exempleCtx: () => ({lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => { const P = ctx.personne, y = P?.naissance?.y; return y && y <= 1783 && (!P.deces?.y || P.deces.y >= 1795) ? {habitants: [{nom: nomRegistre(P), age: (Number(ctx.R?.annee) || 1795) - y, metier: P.metier || ''}]} : {}; },
        registre: (v, ctx) => {
            const k = arr(ctx.R.cols), l = habitants(v);
            return {titre: T('Le tableau des habitants'), cols: [[T('Nom'), 150], [T('Âge'), 70], ...(k.includes('metier') ? [[T('Profession'), 130]] : []), ...(k.includes('logement') ? [[T('Logement'), 120]] : []), ...(k.includes('arrive') ? [[T('Entré dans la commune'), 150]] : [])],
                lignes: l.map(h => [h.nom, h.age ? T('{n} ans', {n: h.age}) : '?', ...(k.includes('metier') ? [S(h.metier) || '?'] : []), ...(k.includes('logement') ? [S(h.logement) || '—'] : []), ...(k.includes('arrive') ? [h.arrive ? T('en {y}', Y(h.arrive)) : T('de naissance')] : [])]), hl: -1};
        },
        lire(v, ctx) {
            const R = ctx.R, an = annee4(ctx), l = habitants(v), c = [], ici = ctx.lieu?.n || '';
            if (!l.length) return {conclusions: [C('voir', 'lire', T('Rien de recopié'), T('Recopie au moins un nom et son âge.'))], phrase: ''};
            const ages = l.filter(h => h.age);
            if (ages.length) c.push(C('prob', 'naiss', plural(ages.length, 'naissance approchée', 'naissances approchées'), T('{l}. Le tableau date de l’an IV, vers la fin de {y}.', {l: ages.map(h => T('{n} vers {y}', {n: prenomNom(h.nom), y: String(an - h.age)})).join(', '), y: String(an)}),
                {actions: ages.slice(0, 12).map(h => { const m = trouver(ctx, h.nom); return {a: 'evt', qui: m?.id || 0, n: prenomNom(h.nom), tag: 'BIRT', date: K.dateVers(an - h.age), p: T('Âge au tableau de l’an IV : {n}.', {n: h.age})}; })}));
            for (const h of l) {
                const m = trouver(ctx, h.nom), ny = m?.naissance?.y || 0, nom = prenomNom(h.nom), age = h.age && h.arrive ? h.age - (an - h.arrive) : null;
                if (ny && h.age && Math.abs(ny - (an - h.age)) > Number(R.ecart)) c.push(C('att', `age-${h.id}`, T('L’âge ne colle pas : {nom}', {nom}), T('Le tableau donne une naissance vers {a}, la fiche dit {b}. Un homonyme ?', {a: String(an - h.age), b: String(ny)})));
                if (m?.deces?.y && m.deces.y < an) c.push(C('att', `mort-${h.id}`, T('Déjà mort d’après la fiche : {nom}', {nom}), T('Sa fiche dit : décès en {d}. Un homonyme, sans doute.', {d: String(m.deces.y)})));
                if (!h.arrive) continue;
                if (h.arrive > an + 4 || (age != null && age < 0)) { c.push(C('att', `venu-${h.id}`, T('Une date d’arrivée impossible : {nom}', {nom}), T('L’arrivée tomberait avant la naissance, ou après le tableau. Relis les chiffres.'))); continue; }
                const actes = [];
                if (age != null && age >= 18 && R.mariages) actes.push({a: 'regarde', acte: 'marriage', y1: h.arrive - 1, y2: h.arrive + 1, lieu: lieuDe(ctx), q: h.nom});
                actes.push(h.de ? piste(T('La naissance de {nom} à {c}', {nom, c: h.de}), h.age ? T('Registres de {c}, vers {y}.', {c: h.de, y: String(an - h.age)}) : T('Registres de {c}.', {c: h.de})) : piste(T('D’où vient {nom} ?', {nom}), ici ? T('Les mariages et les actes de {c} autour de {y} : ils disent souvent la commune d’avant.', {c: ici, y: String(h.arrive)}) : T('Les actes de la commune autour de {y} : ils disent souvent la commune d’avant.', Y(h.arrive))));
                actes.push({a: 'evt', qui: m?.id || 0, n: nom, tag: 'RESI', date: String(h.arrive), lieu: lieuDe(ctx), p: T('Installation dans la commune, d’après le tableau de l’an IV.')});
                c.push(C('voir', `venu-${h.id}`, T('Vient d’ailleurs : {nom}', {nom}), age == null || age < 2 ? T('Ici depuis {y}. Cherche sa commune d’avant.', Y(h.arrive)) : age >= 18 ? T('Ici depuis ses {n} ans, en {y}. Cherche un mariage ici cette année-là, puis sa commune d’avant.', {y: String(h.arrive), n: age}) : T('Ici depuis ses {n} ans, en {y}. Cherche ses parents ou son maître, arrivés en même temps.', {y: String(h.arrive), n: age}), {preuve: h.de ? T('en {y}, de {c}', {y: String(h.arrive), c: h.de}) : T('en {y}', Y(h.arrive)), actions: actes}));
            }
            const min = Number(R.age_min) || 12;
            c.push(l.some(h => h.age && h.age < min) ? C('att', 'enfants', T('Un enfant de moins de {n} ans', {n: min}), T('La loi demandait seulement les plus de {n} ans : relis l’âge.', {n: min})) : C('voir', 'enfants', T('Les enfants n’y sont pas'), T('La loi demandait les habitants de plus de {n} ans. Ne conclus pas qu’il n’y avait pas d’enfant.', {n: min})));
            if (R.listes) for (const autre of [...new Set(arr(v.autres).map(x => N(x.an)).filter(Boolean))]) {
                const la = arr(v.autres).filter(x => N(x.an) === autre && S(x.nom)), la1 = new Set(la.map(x => K.cle(x.nom))), la2 = new Set(l.map(h => K.cle(h.nom)));
                const perdus = autre > an ? l.filter(h => !la1.has(K.cle(h.nom))).map(h => h.nom) : la.filter(x => !la2.has(K.cle(x.nom))).map(x => x.nom);
                if (la.length) c.push(C('voir', `liste-${autre}`, T('Comparé à la liste de {y}', Y(autre)), perdus.length ? T('Plus là ensuite : {l}. Départ, décès, ou nom écrit autrement ?', {l: perdus.join(', ')}) : T('Personne ne manque d’une liste à l’autre.'), {actions: perdus.length ? [piste(T('Ce que deviennent {l}', {l: K.court(perdus.join(', '), 80)}), T('Décès, mariages et départs entre {a} et {b}.', {a: String(Math.min(an, autre)), b: String(Math.max(an, autre))}))] : []}));
            }
            c.push(C('voir', 'ou', T('Où est ce tableau ?'), T('Un exemplaire à la commune, un au canton, un au département : série L, ou archives de la commune. Les inventaires le nomment rarement.'), {actions: [piste(T('Le tableau des habitants de l’an IV'), ici ? T('Archives de {c}, puis Archives départementales, série L.', {c: ici}) : T('Archives de la commune, puis Archives départementales, série L.')), K.courrier(() => ({aqui: T('Archives départementales'), objet: T('Tableau des habitants de l’an IV'), lettre: T('Madame, Monsieur,\n\nConservez-vous le tableau des habitants de {lieu} dressé en l’an IV (loi du 10 vendémiaire), et sous quelle cote ?\n\nJe vous remercie.', {lieu: ici || '…'})}))]}));
            const moi = ctx.personne?.id ? l.find(x => trouver(ctx, x.nom)?.id === ctx.personne.id) : null, h = moi || l[0], V = {nom: prenomNom(h.nom), n: h.age, y: String(h.arrive)};
            const phrase = !h.age ? T('En l’an IV, {nom} est au tableau des habitants.', V) : h.arrive ? T('En l’an IV, {nom} a {n} ans ; son arrivée dans la commune date de {y}.', V) : T('En l’an IV, {nom} a {n} ans et habite la commune depuis sa naissance.', V);
            return {conclusions: c, phrase};
        },
        sources: [{t: 'Loi du 10 vendémiaire an IV, titre II, article 1er', url: 'https://archive.org/details/collectioncompl08duvegoog', sur: true}],
        deja: [{t: '🗃 Dépouillements', p: 'pour recopier le tableau entier', aller: {liste: 'depouillements'}}, {t: '🗓️ Grille des recensements', p: 'qui commence en 1836', aller: {outil: 'diagrammes'}}],
        reglages: [
            {k: 'cols', t: 'cases', l: 'Les colonnes', def: ['metier', 'arrive', 'de'], choix: [['metier', 'métier'], ['logement', 'logement'], ['arrive', 'année d’arrivée'], ['de', 'commune d’avant']]},
            {k: 'annee', t: 'nombre', l: 'Année à compter', def: 1795, min: 1795, max: 1800, regle: true},
            {k: 'listes', t: 'case', l: 'Comparer avec les listes d’avant et d’après', def: false},
            {k: 'mariages', t: 'case', l: 'Chercher les nouveaux venus dans les mariages de la commune', def: true},
            {k: 'carte', t: 'case', l: 'Proposer la carte des communes d’où ils viennent', def: true},
            {k: 'ecart', t: 'nombre', l: 'Écart d’âge accepté avec la fiche', def: 3, min: 0, max: 15, unite: 'ans'},
            {k: 'age_min', t: 'nombre', l: 'Âge à partir duquel on est inscrit', def: 12, min: 0, max: 30, unite: 'ans', regle: true},
        ],
        enplus: [
            {k: 'suivre', i: '🧭', t: 'Les nouveaux venus suivis jusqu’à leur commune d’avant', faire: async (v, ctx) => ({titre: T('Les nouveaux venus'), vide: T('Personne n’est noté comme arrivé d’ailleurs.'),
                lignes: habitants(v).filter(h => h.arrive).map(h => ({t: prenomNom(h.nom), p: h.de ? T('en {y}, de {c}', {y: String(h.arrive), c: h.de}) : T('Ici depuis {y}. Cherche sa commune d’avant.', Y(h.arrive)), annee: h.arrive,
                    actions: [h.de ? piste(T('La naissance de {nom} à {c}', {nom: prenomNom(h.nom), c: h.de}), h.age ? T('Registres de {c}, vers {y}.', {c: h.de, y: String(annee4(ctx) - h.age)}) : T('Registres de {c}.', {c: h.de}))
                        : {a: 'regarde', acte: 'marriage', y1: h.arrive - 1, y2: h.arrive + 1, lieu: lieuDe(ctx), q: h.nom}]}))})},
            {k: 'base', i: '🔎', t: 'Ces noms ailleurs dans ta base', faire: async (v, ctx, api) => {
                const r = await api.demander('an4_listes', {noms: habitants(v).map(h => h.nom).slice(0, 80), lieu: ctx.lieu?.id || 0});
                return {titre: T('Ces noms ailleurs dans ta base'), vide: T('Aucun de ces noms entre 1760 et 1830 dans ta base.'), lignes: arr(r?.lignes).map(x => ({t: x.t, p: x.p, person_id: x.person_id || undefined, annee: x.annee}))};
            }},
            {k: 'carte', i: '🗺', t: 'Une carte des communes d’où ils viennent', si: (v, ctx) => !!ctx.R.carte && habitants(v).some(h => h.de), faire: async (v, ctx, api) => {
                const l = habitants(v).filter(h => h.de).map(h => ({com: h.de, cid: h.deId, an: h.arrive || ''}));
                const r = await carte(api, [...l, ...(ctx.lieu?.n ? [{com: ctx.lieu.n, cid: ctx.lieu.id || 0, an: ''}] : [])], T('D’où ils viennent'));
                if (r.dessin) r.texte = T('Les traits suivent l’ordre du tableau.'); return r;
            }},
        ],
        revue: {t: 'Ceux qui devraient être au tableau de l’an IV', aide: 'Nés au moins douze ans avant, et pas encore morts.'},
    });
})(typeof window !== 'undefined' ? window : globalThis);
